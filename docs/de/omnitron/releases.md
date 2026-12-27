---
id: "de/omnitron/releases"
slug: "/de/docs/omnitron/releases"
title: "Releases und Verifizierung"
description: "Aus gepinnten Projekt- und Runtime-Commits bauen, Artefakte verifizieren, auf einem Stack attestieren und einen Wiederherstellungspfad vorhalten."
locale: "de"
canonicalId: "omnitron/releases"
canonicalSha256: "833598c43be96c95"
---

# Releases und Verifizierung {#releases-and-verification}

`omnitron release` trennt das Bauen eines Artefakts von dessen Deployment. Ein Release
erfasst den **Projekt-Commit** und den **Omnitron-Commit**, mit denen seine
Anwendungen gebaut wurden. Der Build läuft in sauberen Klonen und speichert seine Gates, Artefakte
und das Manifest.

## Lokale SDK-Entwicklung und Registry-Deployments {#local-sdk-development-and-registry-deployments}

[Konfigurieren Sie die Registry](../getting-started/package-registry.md#project) für Ihren Workspace. Geben Sie dem Build-Runner einen separaten Reader. Verifizieren Sie vor dem Erstellen eines Releases, dass die gepinnten Versionen verfügbar sind.

Committen Sie exakte Plattformversionen in Ihrem pnpm-Katalog und das resultierende
Registry-Lockfile. Mit einem lokalen Framework-Checkout bereitet `omnitron sdk init` einen kleinen
pnpm-Hook für das Consumer-Repository vor. Committen Sie diesen Hook und das aktualisierte Lockfile.
Stoppen Sie Anwendungen aus dem Arbeitsbaum, bevor Sie deren installierte Abhängigkeiten wechseln.
Aus dem Consumer-Workspace heraus:

```sh
omnitron sdk dev /work/framework --stack dev
```

Der Befehl baut die ausgewählten Pakete und verifiziert deren physische Auflösung
über alle Workspace-Importer hinweg. Ein privates Profil unter `.omnitron/dev-sdk` stellt
die lokalen Overrides und den pnpm-Lock für reguläre Installationen, Testbefehle und IDEs bereit.
Lassen Sie den Befehl laufen, während Sie die Plattform bearbeiten. Er überwacht Quelländerungen,
wartet auf erfolgreiche Builds und aktualisiert anschließend betroffene laufende Anwendungen, deren
Watch-Policy im benannten lokalen Stack aktiviert ist. Ein Vite-Frontend kann die
gebauten Module der ausgewählten Pakete über seinen normalen HMR-Pfad ausliefern. Lassen Sie `--stack` weg,
um das Neuladen der Anwendungen selbst zu steuern. Verwenden Sie `--no-watch`, um das Profil
separat zu installieren. Setzen Sie die Arbeit mit `omnitron sdk dev --stack dev` fort. Die gespeicherte Auswahl bleibt erhalten,
aber der Watcher ist ein Vordergrundprozess: Er stoppt, sobald dieser Befehl beendet wird.

Eine Änderung der Auswahl sichert zunächst die aktuelle Abhängigkeitsinstallation und
Build-Ausgaben in `OMNITRON_DEV_CACHE`. Diese Wiederherstellungskopie ist getrennt von
Datenbank-Backups der Anwendung: Sie ermöglicht es `sdk recover`, exakt die
vorherigen SDK-Bytes ohne erneuten Build oder eine weitere Abhängigkeitsauflösung wiederherzustellen. Legen Sie den
Cache auf ein Entwicklungs-Volume mit ausreichend Speicherplatz für die gemeldeten gesicherten Bytes.
Ein expliziter einmaliger Rebuild oder ein geprüfter Start sichert ebenfalls eine Wiederherstellungskopie,
wenn die Auswahl bereits aktiv ist. Ein Turbo-Cache-Treffer kann dennoch Dateien
im Ausgabeverzeichnis ersetzen.

Ab Omnitron 0.4.13 nennt jede SDK-Fortschrittszeile die nächste Phase und
gibt die Dauer der abgeschlossenen Phase zusammen mit der insgesamt verstrichenen Zeit an.
Die Inventarisierung misst die ausgewählten Dateien. Die Sicherung kopiert sie und prüft die
Kopien. Die Verifizierung prüft die Originaldateien erneut und speichert den Wiederherstellungsnachweis.
Die gemeldete MiB-Zahl umfasst Abhängigkeiten und generierte Ausgaben.

Dateilesevorgänge, Eingabeprüfungen und unabhängige Kopiervorgänge laufen mit begrenzter Parallelität.
Der Nachweis erfasst Inhalt, Dateimodi und symbolische Links in deterministischer Reihenfolge.
Schlägt das Kopieren fehl, werden alle aktiven Schreibvorgänge beendet, bevor das private Staging-Verzeichnis
entfernt wird. Die Wiederherstellung lehnt fremde
Änderungen oder einen unterbrochenen Schreibvorgang ab, dessen Urheberschaft nicht festgestellt werden kann. Stoppen Sie
Quell-Consumer vor der Wiederherstellung; ein Timeout ist kein Beweis dafür, dass ein alter Schreibprozess gestoppt wurde.

Für einen absichtlich gestoppten Arbeitsbaum-Stack bestätigen Sie zunächst, dass beim letzten
Stopp die Infrastruktur beibehalten wurde. Holen Sie ein frisches Start-Review für diesen gestoppten
Zustand ein und übergeben Sie dessen Digest anschließend an den SDK-Watcher:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Der Watcher baut das SDK und fordert genau einen Start für diesen Stopp an. Die ersten
bestätigten Anwendungsgenerationen begründen die SDK-Belege. Geht die Antwort
verloren, prüfen Sie den gemeldeten Zustand, bevor Sie es erneut versuchen. Anwendungen, die
ihr eigenes HMR verwalten (`watch: false`), werden separat gemeldet. Fügen Sie `--no-watch` hinzu für
einen einzelnen geprüften Start.

`omnitron --json sdk status` meldet den aktiven Ursprung und die Anzahl verifizierter Imports.
Fügen Sie `--stack dev` hinzu, um bestehende Belege gegen die aktuellen Generationen
des Owners zu prüfen.
Nachdem Sie die Anwendungen gestoppt haben, die das Dev-SDK verwenden, wählen Sie den Befehl, der zur Distribution im Projekt-Lockfile passt.

| Projektdistribution | Rückkehr aus der Entwicklung | Verifizierung |
| --- | --- | --- |
| npm-Pakete | `omnitron sdk registry` | Installierte Versionen und SHA-512 stimmen mit dem eingefrorenen Registry-Lockfile überein. |
| Committete SDK-Archive | `omnitron sdk vendored` | Git-Blobs der Archive, Lockfile-Hashes, installierte Paketdateien und transitive Framework-Abhängigkeiten stimmen überein. |

Setzen Sie `omnitron.release.frameworkInput` im Root-Paketmanifest auf `"registry"` oder `"vendored"`, um diese Eingabe für Release-Builds vorzuschreiben. Geben Sie für ein Vendored-Release die vollständige Framework-Revision mit `--omni-commit` und das Quell-Repository für die Reproduktion an. Der Builder prüft die Archive, bevor er das Projekt installiert. Verwenden Sie `omnitron sdk recover`, wenn ein Distributionswechsel unterbrochen wurde.

## Ein Artefakt neu bauen {#rebuilding-an-artifact}

Ein gezielter Build löst dieselben Stack-Namen auf wie der Daemon. Er liest
`omnitron.stacks.json` aus dem registrierten Verzeichnis im sauberen Checkout
und wendet dann Deklarationen aus der Ecosystem-Datei mit Vorrang bei Namenskollisionen an.
Artefaktauswahl, Datenbankmigrationsprogramme und statische Gateway-Dateien
verwenden diese aufgelöste Zuordnung. Eine ungültige Stack-Datei stoppt den Build.

Registrieren Sie das Verzeichnis, das die Ecosystem-Konfiguration enthält. Der Builder
klont das gesamte Repository am ausgewählten Commit und liest diese Konfiguration
von ihrem registrierten Pfad. Von dort ausgehend sucht er bis zum Repository-Root nach der nächstgelegenen committeten
`pnpm-lock.yaml`. Das Verzeichnis dieses Lockfiles ist verantwortlich für
Abhängigkeitsinstallation, Workspace-Builds und Gates. Eine verschachtelte Konfiguration kann
das Monorepo-Lockfile gemeinsam nutzen. Das Manifest erfasst seinen relativen Pfad in
`project.directory`.

Deklarieren Sie `@omnitron-dev/titan` als Runtime-Abhängigkeit jeder Bootstrap-Anwendung.
Beim Paketieren löst der Builder deren öffentlichen Einstiegspunkt
innerhalb des installierten Anwendungsgraphen auf. Eine Titan-Abhängigkeit, die nur von einem
übergeordneten Workspace bereitgestellt wird, lässt diese Prüfung fehlschlagen, bevor ein Archiv geschrieben wird.

Bauen Sie aus sauberen Projekt- und Framework-Commits mit den eingecheckten Lockfiles und
ihrem gepinnten Paketmanager. Der Build-Zeitstempel in einem sauberen Framework-Paket ist
die Commit-Zeit; der Release-Eintrag hält fest, wann der Build tatsächlich lief. Ein Quellexport
ohne Git-Metadaten kann `SOURCE_DATE_EPOCH` in ganzen Unix-Sekunden
für den Build-Zeitstempel bereitstellen. Die CI vergleicht die SHA-256-Prüfsummen zweier unabhängig kompilierter und
gepackter Archive und verifiziert, dass eine Änderung von Dateiinhalten oder Ausführungsrechten
den Hash ändert.

Gleiche Archiv-Hashes identifizieren ausgelieferte Bytes. Sie identifizieren für sich genommen weder
einen laufenden Prozess noch beweisen sie, dass für macOS gebaute native Abhängigkeiten unter
Linux laufen. Verwenden Sie den Startbeleg und die Runtime des Ziels, wenn Sie einen Stack prüfen.

### Build-Speicher auswählen {#choose-build-storage}

Der native Builder, der Release-Katalog, die Artefaktinspektion und das Pruning verwenden dasselbe
`OMNITRON_RELEASES_DIR`. Ohne diese Variable liegen Releases in
`$OMNITRON_HOME/releases` (Standard: `~/.omnitron/releases`). Setzen Sie diese Variable sowohl in
der Umgebung des Controllers als auch der CLI, um Quell-Checkouts,
installierte Build-Abhängigkeiten, Logs und Artefakte auf ein dediziertes Laufwerk zu legen.

Erstellen Sie die Verzeichnisse zuerst auf einem eingehängten Build-Laufwerk. Zum Beispiel:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Das Release-Verzeichnis muss absolut sein und bereits existieren. Ein nicht verfügbares Laufwerk
lässt den Vorgang fehlschlagen; Omnitron erstellt keinen Ersatz-Mount-Pfad und weicht nicht
auf das Systemlaufwerk aus. Temporäre Build-Ausgaben verwenden ein eindeutiges privates Verzeichnis
unterhalb des temporären OS-Basisverzeichnisses (`TMPDIR` unter macOS/Linux, `TEMP`/`TMP` unter Windows).
Jeder Kindprozess erhält dieses private Verzeichnis; regulärer Abschluss, Fehlschlag und
Abbruch entfernen es. Ein abrupter Abbruch des Build-Prozesses kann
temporäre Daten zurücklassen. Halten Sie den Pfad des temporären Basisverzeichnisses kurz, wenn Tests Unix-Sockets
erstellen. `--keep-source` behält Quell-Checkouts, jedoch keine temporären Dateien.

Die Speicherauswahl obliegt dem Host. Build-spezifische Umgebungs-Overrides können
diese Pfade nicht ändern. Eine Änderung des Verzeichnisses migriert keinen bestehenden Katalog:
Bewahren Sie dessen Artefakte und Registrierungen auf und stimmen Sie jede Verlagerung mit
aktiven Builds und Deployments ab. Ein laufender Controller muss dieselbe
Einstellung über seine reguläre, geprüfte Aktivierung erhalten.

### Eine separate Arbeitskopie qualifizieren {#qualify-a-separate-working-copy}

Installieren Sie Abhängigkeiten in jedem Checkout mit dem vom Projekt gepinnten Node-Ziel
und der gepinnten pnpm-Version. Behalten Sie `verifyDepsBeforeRun: error` bei. Ein Symlink auf das gesamte
`node_modules` eines anderen Checkouts übernimmt auch den Workspace-Zustand und die Links dieses Checkouts;
übereinstimmende Lockfiles allein machen es nicht zur Installation dieses Checkouts.
Teilen Sie stattdessen den [inhaltsadressierbaren Store](https://pnpm.io/symlinked-node-modules-structure) des Paketmanagers.
Führen Sie auf einem frischen Checkout die deklarierten Prüfungen des Projekts regulär aus:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Verwenden Sie `--offline` für die Installation, wenn der Store bereits jedes benötigte
Paket enthält. Ein fehlendes Paket ist eine nicht erfüllte Voraussetzung. Belassen Sie das Lockfile, die
Archiv-Integritätsprüfungen und die erlaubten Build-Skripte unverändert. Das direkte Ausführen einer zugrunde liegenden
Test-Binärdatei kann bei der Fehlerdiagnose helfen, beweist aber nicht, dass der reguläre
Einstiegspunkt des Paketmanagers bestanden wurde. Native Abhängigkeiten müssen zu der gewählten
Node-Version, dem Betriebssystem und der Architektur passen.

Arbeitskopie-Prüfungen decken die während dieses Laufs vorhandenen Dateien ab. Für ein Release
committen Sie den vorgesehenen Quellcode und verwenden den vorhandenen Builder. Er erstellt frische Klone,
installiert aus dem eingefrorenen Lockfile und erfasst die deklarierten Gates und Artefakte.
Für gevendorte Framework-Archive geben Sie deren vollständige Quellrevision und ein lokales
Repository an, das diese enthält; der Builder reproduziert und verifiziert deren Bytes.
Die Reproduktion führt das deklarierte `pnpm run build` des Frameworks aus, einschließlich aller
unterstützenden Generierungs-/Deklarationsschritte, mit deaktivierten Turbo-Cache-Lesezugriffen. Es ersetzt dies
nicht durch eine unvollständige Liste von Tasks. Das Ergebnis muss mit dem SHA-512 jedes committeten
Archivs übereinstimmen, bevor die Anwendungsinstallation oder Gates laufen.
Ein lokales Git-Repository ist eine unterstützte Quelle und erfordert keinen Push.

Aktuelle SDK-Paket-Builds lösen den Compiler aus dem Workspace-Lockfile auf. Halten Sie für
ein historisches SDK die von dieser Revision benötigten Build-Werkzeuge im `PATH` des isolierten
Builders bereit. Falls seine Build-Skripte `npx` aufrufen, binden Sie die mit der
gepinnten Node.js-Distribution mitgelieferte npm-CLI ein. Führen Sie den deklarierten Build des Pakets im
selben Image mit demselben `PATH` und derselben Netzwerkrichtlinie aus, bevor Sie das vollständige
Release qualifizieren. Der Beleg des vollständigen Builds identifiziert die resultierenden Artefakte.

Ein isoliertes Controller-Verzeichnis hält Qualifizierungsregistrierungen und Ausgaben aus
der Registry eines laufenden Controllers heraus. Erstellen Sie ein frisches Verzeichnis für den Versuch,
lassen Sie dessen Daemon gestoppt und verwenden Sie dasselbe Verzeichnis für beide Befehle:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registrieren Sie das Verzeichnis, das `omnitron.config.ts` enthält; dieses kann in einem
Monorepo verschachtelt sein. Deklarieren Sie Gates über `omnitron.release.gates` in der `package.json` des
Workspaces oder über dessen vorhandene `scripts/gates.mjs`, niemals über beide. Fehlt beides,
erfasst das Manifest `not-run`; ein Artefakt ist kein Beweis dafür, dass Tests bestanden wurden.
`OMNITRON_HOME` isoliert den Controller-Zustand, nicht jedoch Testdatenbanken, Anwendungsports
oder externe Dienste. Konfigurieren Sie diese für die Prüfungen des Projekts separat.

### Auflösungssemantik des Paketmanagers beibehalten {#keep-package-manager-resolution-semantics}

Ein geprüftes Release bewahrt den aus dem eingefrorenen Lockfile installierten Produktionsabhängigkeitsgraphen. Die Build-Wiederverwendung hasht die wirksamen pnpm-Override-Regeln, deren Reihenfolge sowie die Inhalte lokaler Override-Archive. Versionsqualifizierte Dateien, Aliase, übergeordnete Selektoren und Abhängigkeitsentfernungen fließen daher in dieselbe Build-Identität ein, ohne in die Regeln eines anderen Paketmanagers konvertiert zu werden. Werden Archivbytes unter demselben Pfad geändert, wird die Wiederverwendung ungültig; ein identischer Checkout unter einem anderen temporären Pfad hingegen nicht. Lokale Override-Archive müssen innerhalb des ausgewählten Workspace bleiben und ihre verifizierten Bytes behalten.

Ein per npm installierbares Quell-Bundle ist ein anderes Ausgabeformat. Dessen unterstützte Override-Formen sind enger gefasst. Insbesondere zielt `parent>child` in pnpm auf eine direkte Unterabhängigkeit ab, während ein verschachteltes npm-Override auch tiefere Nachkommen betrifft. Omnitron lehnt eine nicht unterstützte Konvertierung ab, anstatt deren Wirkung auszuweiten. Versionsqualifizierte lokale Archive erfordern zudem den geprüften Release-Pfad:

```bash
omnitron release build <project>
```

Dies paketiert den verifizierten installierten Graphen für das ausgewählte Ziel. Es lockert weder Quell-, Lockfile-, Archiv- noch Runtime-Zulassungsprüfungen. Siehe die native [pnpm-Override-Semantik](https://pnpm.io/settings/dependency-resolution#overrides) und die [npm-Bundle-Override-Semantik](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Repository-Identität von Zugangsdaten trennen {#keep-repository-identity-separate-from-credentials}

Repository-Adressen werden in der CLI, in Console und in exportierten Manifesten zur öffentlichen Build-Provenienz. Verwenden Sie zur Authentifizierung einen Git-Credential-Helper oder einen SSH-Agenten. Release-Builds weisen Remote-URLs, die HTTP-Benutzerinformationen, Passwörter, Abfrageparameter oder Fragmente enthalten, zurück, bevor diese Adressen geklont oder aufgezeichnet werden. Gewöhnliche SSH-Benutzernamen und lokale Repository-Pfade bleiben weiterhin unterstützt.

Ein vorhandenes unsicheres oder fehlerhaft formatiertes Manifest wird als **invalid manifest** mit einem sicheren Ablehnungsgrund gemeldet; es wird nicht als unfertiger Build dargestellt. Der Katalog hält dessen Rohmetadaten einschließlich eingebetteter Producer-Manifeste zurück. Die Zulassungsprüfung kontrolliert dieselben Identitäten, ohne ihre festgepinnten Bytes zu verändern. Stellen Sie ein verifiziertes Originalmanifest wieder her oder erstellen Sie ein neues Release mit einem Remote ohne Zugangsdaten; das Bearbeiten eines ausgewählten Manifests macht dessen Digest ungültig.

### Unabhängige Projektvorgänge {#independent-project-operations}

Ein Projektteam kann einen Controller-Build über die CLI oder über **Releases → Build** in Console einreichen. Beide übermitteln an denselben Netron-Dienst. Die zurückgegebene Job-ID identifiziert den Vorgang clientübergreifend. Wenn der Client geschlossen wird, bleibt der Job unter der Aufsicht des Controllers.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Führen Sie `omnitron --json release preflight` aus, um installierte Tools, Build-Slots und Publikationsunterstützung zu prüfen. Der Build-Dialog in Console liest dieselben Fähigkeiten aus und berücksichtigt ältere Controller mit einem exklusiven Builder. Verschiedene Projekte können gleichzeitig bauen. Eine doppelte Einreichung wird unter Angabe der vorhandenen Job-ID abgelehnt. Verwenden Sie diese ID, um den Job zu verfolgen oder abzubrechen. Standardmäßig startet der Controller bis zu zwei Builds oder einen Build auf einem Einzel-CPU-Builder. Setzen Sie `releaseBuildConcurrency` in der Instanzkonfiguration passend zur CPU-, Arbeitsspeicher-, Datenträger- und Testdienst-Kapazität. Weitere Projekte warten in der Reihenfolge ihrer Einreichung. Das Abbrechen eines in der Warteschlange stehenden Jobs entfernt diesen vor der Installation oder Ausführung. Jeder laufende Job verfügt über ein eigenes Quellverzeichnis, eigene Protokolle, Prozessgruppen und ein eigenes Abbruchsignal.

Eingereihte und laufende Jobs erscheinen in der Ansicht **Releases** des Projekts. Der globale Workspace zeigt aktive Jobs projektübergreifend an. Operatoren können einzelne Jobs abbrechen. Betrachter können den Fortschritt einsehen. Umgebungs-Overrides erfordern Administratorzugriff. Der Job-Verlauf speichert Umgebungsnamen, lässt jedoch deren Werte weg. Nach einem Neustart des Controllers stellt ein abschließendes Manifest das Ergebnis wieder her. Ein unvollständiger Job wird als unterbrochen gekennzeichnet und steht zur Prüfung bereit. Nutzen Sie eine neue Einreichung, um ihn erneut auszuführen.

#### Qualifiziertes Release bereitstellen {#deploy-a-qualified-release}

Erstellen Sie den Build auf einer Maschine, die dem Ausführungsziel entspricht – einschließlich der Node-Binärdatei, der ABI und der libc. Der Vordergrund-Einstiegspunkt `release build` unterstützt isolierte CI-Builder ohne funktionsfähigen Controller. Ein konfigurierter, gemeinsam genutzter S3-kompatibler Release-Store überträgt qualifizierte Releases zwischen einem Builder und einem Controller. Der Index wird veröffentlicht, nachdem alle Bytes eingetroffen sind. Aktuelle Schreiber adressieren jede Payload per SHA-256 und schreiben einen Format-2-Index über ein bedingtes S3-PUT fest. Gleichzeitige Publisher mit unterschiedlichen Builds unter derselben ID können die siegreiche Payload nicht überschreiben. Gleichzeitige Messungen desselben Builds werden mit dem aktuellen Index zusammengeführt. Leser verifizieren jede Payload und das Manifest, bevor sie das Release installieren.

Aktualisieren Sie die Controller, die in einen gemeinsamen Store veröffentlichen oder daraus abrufen, bevor Sie Format-2-Schreibvorgänge aktivieren. Aktuelle Leser akzeptieren ebenfalls Format 1. Ein unveränderter Legacy-Index verbleibt im Format 1. Das Aktualisieren seines Inhalts oder das Ausführen einer Reparatur veröffentlicht einen verifizierten Format-2-Snapshot. Bereits installierte Anwendungen nutzen ihre lokale Auswahl. Der S3-Endpunkt muss bedingte PUTs und starke ETags unterstützen.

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

**Releases → Build a release** bietet **Publish verified build to shared store** an, wenn der Controller ein konfiguriertes Ziel meldet. Beide Clients reichen denselben Job ein. Die Veröffentlichung startet, nachdem alle Gates bestanden wurden und die angeforderten Artefakte gebaut sind. Die abschließende Quittung enthält die SHA-256-Prüfsumme des Index. Falls ein Controller die Antwort verliert, prüfen Sie den Job und verwenden Sie `release push <id>`, um den abgeschlossenen Build abzugleichen. Ein isolierter Builder kann weiterhin einen Vordergrund-Build ausführen und sein geprüftes Verzeichnis von einer konfigurierten Maschine aus mit `release push` veröffentlichen.

**Releases → Deploy** und der Release-Dialog des Stacks akzeptieren eine Katalogauswahl oder eine exakte Release-ID. Die anfängliche Prüfung ist schreibgeschützt. **Fetch and verify** überträgt ein fehlendes Release in den Controller-Katalog und wiederholt die Zielzulassung. Die Vorbereitung stellt außerdem die installierten Archive für einen lokalen Stack bereit. Operatoren auf unterschiedlichen Stacks, die dasselbe fehlende Release anfordern, teilen sich den Download. Ein unvollständiges lokales Verzeichnis bleibt zur Untersuchung erhalten. Ein explizites `stack start --release` kann selbst aus dem konfigurierten Store abrufen. Die automatische Wiederaufnahme nutzt die installierte Auswahl.

Während eines Starts zeigen die interaktive CLI und Console sich ändernde Node- und Anwendungsbeobachtungen für das ausgewählte Projekt, den Stack und das Release an. Der Dialog kann den Stack öffnen, während die Ausführung weiterläuft. Eine abgeschlossene Übertragung oder ein nicht verfügbarer Fortschritts-Feed schließt den Start noch nicht ab. Prüfen Sie nach dem Deployment die Startquittungen und die Anwendungsbereitschaft. Ein Rollback verwendet das vorherige verifizierte Release über dieselben Zulassungs- und Startvorgänge. Prüfen Sie die Datenbankkompatibilität und bewahren Sie einen Stack-spezifischen Wiederherstellungspunkt auf, wenn eine Migration persistierte Daten ändert.

Build-Slots und Deployment-Leases schützen unterschiedliche Ressourcen. Auf disjunkten Nodes deployen Projekte unabhängig voneinander. Unveränderliche Deployments warten bis zu fünf Minuten auf einen identifizierten Schreiber auf einem gemeinsam genutzten Node. Setzen Sie `settings.deploymentLeaseWaitSeconds` in der Stack-Deklaration auf einen Wert von 0 bis 1800. Null meldet Konflikte sofort. `stack progress` und die Deployment-Ansicht in Console zeigen den belegten Node sowie den Stack an, der ihn hält. Andere erworbene Nodes werden während des Wartens freigegeben. Nach einem Konflikt geht der ersten Mutation eine erneute Zulassungsprüfung voraus. Ein ungelöster Remote-Befehl erfordert eine Überprüfung. Für ein unveränderliches Deployment müssen alle Ziel-Nodes erreichbar sein, um ihre Leases zu erwerben.

Das Design der Control Plane beschreibt die Eigentumsgrenzen und Fehlerszenarien für gemeinsam genutzte Hosts. [Audit und Design für projektübergreifende Deployments](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Migrationsprovenienz prüfen {#inspect-migration-provenance}

Ein Anwendungsartefakt erfasst sein zugehöriges Git-Paket in `artifacts[].packageSource`. Die Zuordnung `migrations` identifiziert nachverfolgte Migrationsdateien; `migrationPrograms` identifiziert die explizit deklarierten Einstiegsmodule, einschließlich Registries, deren Dateinamen `migrations` nicht enthalten.

Jeder deklarierte Eintrag erfasst den Quellpfad, den Git-Blob und die SHA-256-Prüfsumme sowie den kompilierten Pfad und die SHA-256-Prüfsumme aus der tatsächlich gepackten Closure. Der Builder verwendet dieselbe Datenbankzuordnung und dieselben Stack-Overrides wie das Deployment. Mit `--for <stack>` zeichnet er die Deklarationen dieses Stacks auf. Ohne ausgewählten Stack kombiniert er die konfigurierten Stacks und lehnt widersprüchliche Bindungen ab. Er verifiziert physische Dateien und festgeschriebene Quellbytes, ohne Anwendungs- oder Migrationscode auszuführen.

Die Programm-Provenienz beweist weder, welche Migrationen in einer Datenbank ausgeführt wurden, noch inventarisiert sie jede importierte Quelldatei. Eine Registry kann sich beim Hinzufügen einer Migration ändern; ihr Fingerabdruck ist von der unveränderlichen Migrationsdatei-Zuordnung getrennt. Der gemeinsame Kysera-Runner bleibt für den Vergleich angewendeter Migrationsinhalte mit der Datenbankhistorie verantwortlich. Importierte Anwendungen behalten die Aufzeichnungen des Producers bei. Fehlende Aufzeichnungen in einem älteren Artefakt bedeuten **unbekannt**, und eine leere Migrationsdatei-Zuordnung beweist nicht das Fehlen von Migrationsprogrammen.

### Archiv ohne Ausführung prüfen {#inspect-an-archive-without-running-it}

Verwenden Sie den öffentlichen Einstiegspunkt `@omnitron-dev/omnitron/release-archive`, wenn Tooling kompilierte Module, native Binärdateien oder statische Assets offline prüfen muss:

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

Beziehen Sie `trustedManifestSha256` aus der geprüften Release-Auswahl, unabhängig vom untersuchten Store. Das Ergebnis umfasst das Consumer-Artefakt, seinen ursprünglichen Producer und sein Ziel, die verifizierte Closure sowie Größe und SHA-256-Prüfsumme jeder angeforderten Datei. Der Standard-Store kann mit `releasesRoot` überschrieben werden.

Die Prüfung verwendet das Laden von Releases, die begrenzte Extraktion und die vollständige Closure-Verifizierung erneut. Sie akzeptiert ein Ziel, das sich von der Prüfmaschine unterscheidet, importiert niemals Anwendungscode, startet keinen Owner und zeichnet keine Installation auf. Angeforderte Dateien müssen physische reguläre Elemente sein. Das Hashing erfolgt per Streaming; `includeContents` aktiviert optional höchstens 4 MiB pro Datei und 16 MiB pro Anfrage. Zusätzlich zum Start-Einstiegspunkt können bis zu 64 Dateien angefordert werden. Private Scratch-Kopien werden sowohl bei Erfolg als auch bei Fehlschlag entfernt. Die bestehenden Ressourcenlimits des Vollbaum-Prüfers gelten weiterhin.

Dies weist die Integrität gegenüber dem vertrauenswürdigen Manifest nach – nicht jedoch Deployment-Berechtigungen, bestandene Release-Gates, das Anwendungsverhalten oder die Migrationssicherheit. Ein Legacy-Archiv ohne aufgezeichneten kompilierten Start, ohne Closure oder ohne Ziel wird abgelehnt. Der gemeinsame Loader verifiziert alle Archive im ausgewählten Release, sodass ein fehlendes oder beschädigtes Geschwister-Artefakt ebenfalls zur Ablehnung der Prüfung führt.

### Ausführungsziel abgleichen {#match-the-execution-target}

Ein geprüftes Anwendungsarchiv enthält den kompilierten Code, die Produktionsabhängigkeiten,
installierte optionale Pakete sowie aufgelöste Peer-Abhängigkeiten. Erstellen Sie es mit dem
Zielbetriebssystem, der Zielarchitektur, der Node-Binärdatei und der libc. `omnitron release show <release>`
und **Releases → Built with** zeigen das Ziel an. Ältere Manifeste zeigen *Target not
recorded* an. Die JSON-Ausgabe enthält außerdem den Digest der ausführbaren Node-Datei.

Die Anwendung besitzt ihr vollständiges SDK und ihren Bootstrap-Adapter. Sowohl die lokale als
auch die Remote-Installation bewahren denselben archivierten Abhängigkeitsgraphen: Paket-Bytes,
Peer-Abhängigkeiten, optionale Abhängigkeiten und Modulidentitäten bleiben genau jene, die durch
den Build zugelassen wurden. Ein unabhängig aktualisierter Owner stellt die Prozessüberwachung
und die exakte ausführbare Node-Datei bereit; er ersetzt nicht die Titan- oder Omnitron-Pakete
der Anwendung. Der SDK-Commit der Anwendung und der Owner-Commit sind getrennte Identitäten
und können voneinander abweichen.

Beide Pfade nutzen dieselbe begrenzte Archivextraktion und Closure-Verifizierung.
Vor der Ausführung überprüfen sie den Archiv-Digest und die Archivgröße, den kompilierten
Start-Einstiegspunkt, den privaten Paketgraphen, die vollständige Payload, das Ziel sowie die
zulässigen Node-Optionen. Die geprüfte Auslieferung läuft offline ab, ohne Abhängigkeiten zu
installieren oder den Graphen neu zu binden. Bei einer Abweichung wird der Vorgang unter
Angabe der Ursache abgelehnt; erstellen Sie das Build für das erforderliche Ziel neu oder
korrigieren Sie die deklarierte Eingabe, anstatt ein installiertes Archiv zu verändern.

Die Remote-Zulassung und die geprüfte Auslieferung verwenden dieselbe authentifizierte native
Owner-Probe. Sie überprüft den registrierten Supervisor, den laufenden Prozess, die versiegelte
Runtime und das private residente Netron-Ausführungsprotokoll 1. Die Probe misst das Ziel
mit der tatsächlichen ausführbaren Node-Datei des Owners, unabhängig vom Controller und der
SSH-Login-Shell. Bei der Zulassung werden Plattform, Architektur, Node-Version, native ABI,
SHA-256 der ausführbaren Datei und libc mit dem Erzeuger jedes Artefakts verglichen. Ein
übereinstimmender Framework-Commit kann diesen Nachweis nicht ersetzen; unterschiedliche
Framework-Commits sind zulässig.

Das empfangende Backend stellt den Extraktor aus seiner attestierten Runtime bereit; der
Owner stellt die Ausführungsbindung bereit. Owner-ID, PID und Controller-Epoche werden vor der
Auslieferung, Registrierung und dem Start geprüft. Ein unbekanntes Protokoll, ein gekoppelter
Daemon oder eine geänderte Berechtigung lehnen den Vorgang ab. Diese Prüfungen wahren die
bestehenden Anforderungen an Rollen und Empfänger-Fencing; sie stellen keine knotenübergreifende
Transaktion dar. Ein älterer Owner kann das eigene kompatible SDK seiner Anwendung ausführen,
ohne neuere Startbeleg-Funktionen zu beanspruchen.

Die optionale Einstellung `NODE_OPTIONS=--max-old-space-size=<MiB>` muss mit dem im Archiv
aufgezeichneten Wert übereinstimmen. Zusätzliche Modulpfade, Loader und Preloads können nicht
attestiert werden. Nach dem Start überprüft der Owner den Einstiegspunkt der Anwendung, die
Runtime und den installierten Dateibaum. Anhand des Startbelegs können CLI und Console zwischen
der Auslieferungshistorie und dem Release unterscheiden, das ein Prozess tatsächlich ausführt.

### Remote-Start nach verlorener Antwort interpretieren {#remote-start-evidence}

Eine unterbrochene Verbindung lässt zwei getrennte Fragen offen. Hat der empfangende Knoten die Anwendung gestartet? Kann der Controller bestätigen, welches Release läuft? Prüfen Sie den Startbeleg des Empfängers, die Anzahl der aktiven Anwendungen und den Anwendungszustand, bevor Sie einen Start wiederholen.

Der Controller kann nach dem Verlust einer SSH-Antwort die bereichsbezogene Diagnose des Empfängers auslesen. Sie unterscheidet zwischen einem ausstehenden Ergebnis, einem Timeout, einer verlorenen Daemon-Verbindung und einer geänderten Konfiguration. Ein Teilstart kann die Anzahl der aktiven Anwendungen enthalten. Die rohe CLI-Ausgabe verbleibt auf dem empfangenden Knoten.

Die Bereitstellung kann bis zu zwei Minuten warten, wenn die einzigen noch nicht abgeschlossenen Prüfungen die ersten Docker-Health-Probes sind. Sie überprüft dieselben Container-Identitäten und das vollständige Bereitstellungsergebnis vor der Anwendungsinstallation.

### Lokalen Stack fixieren {#pin-a-local-stack}

Ein lokaler Stack kann seinen Anwendungscode getrennt vom Entwickler-Checkout halten.
Das ausgewählte Release identifiziert das Archiv und das Manifest, die für zukünftige Starts
verwendet werden. Die Konfiguration des registrierten Projekts liefert weiterhin die
Arbeitsverzeichnisse, die Umgebung, die Datenspeicherorte und die Infrastruktur. Ein Stack,
für den noch nie ein Release ausgewählt wurde, startet weiterhin aus seinem Arbeitsbaum.

Die Zulassung vergleicht die Quelleingaben der Konfiguration mit dem Release-Commit.
Relative Importe können Geschwisterkonfigurationen oder gemeinsam genutzte Dateien überall im
selben Repository erreichen; diese Dateien und ausgelieferten Konfigurationsverzeichnisse werden
in die Prüfung einbezogen. Ein verwendeter symbolischer Link und sein aufgelöstes Ziel nehmen
beide teil: Eine alleinige Änderung des Links kann nicht stillschweigend eine andere Konfiguration
mit aktuell identischen Bytes auswählen. Jeder verwendete Link muss getrackt sein, einschließlich
Links in Verzeichnispfaden; sein aufgelöstes Ziel muss innerhalb desselben Repositorys bleiben
und darf keine ignorierte Quelleingabe sein. Dieselben Regeln gelten für Links, die von
ausgelieferten Konfigurationsdateien verwendet werden. Nicht getrackte oder ausbrechende Links,
ignorierte Ziele, importierter Code außerhalb des Repositorys sowie Quellcode innerhalb eines
Git-Submoduls ohne eigene verifizierte Bindung führen zur Ablehnung der Zulassung.

Ein Fehler bei der Eingabeinventur stoppt die Vorbereitung; die Menge der geprüften Dateien
wird dadurch nicht stillschweigend reduziert. Gewöhnliche ignorierte Runtime-Dateien, wie etwa
maschinenlokale Secrets, die explizit von der Konfiguration gelesen werden, bleiben Runtime-Eingaben,
deren Bytes nicht gegen den Release-Commit verifiziert werden. Diese Ausnahme macht weder
ignorierten importierten Code noch das ignorierte Ziel eines verwendeten Symlinks zulässig.
Ein Quellbeleg attestiert nicht jede externe Datei oder jeden Dienst, den vertrauenswürdiger
Konfigurationscode lesen kann.

1. Erstellen Sie das Projekt-Release für das lokale Ausführungsziel. Jede Anwendung
   benötigt einen paketierten Einstiegspunkt und einen vollständigen
   Produktionsabhängigkeitsgraphen. Bootstrap-Apps müssen ihren eigenen kompatiblen
   Titan- und Omnitron-Adapter auflösen. Standardmäßig ist der paketierte Bootstrap
   `dist/bootstrap.js`. Setzen Sie `releaseEntry` der App, um eine andere kompilierte
   JavaScript-Datei innerhalb ihres Pakets auszuwählen.
2. Führen Sie `omnitron --json stack prepare-release <project> <stack> <release>` aus.
   Die Vorbereitung verifiziert die Archive und legt sie in einem privaten Verzeichnis ab.
   Sie kann ausgeführt werden, während der Stack Datenverkehr bedient. Eine erfolgreiche
   Vorbereitung kann `prepared: true`, `ok: false`, `state: "requires-stop"` melden. Die
   Dateien sind bereit, aber aktive Anwendungen nutzen noch den vorherigen Code.
   Bei einem lokal mit eigenständigem Owner betriebenen Stack bedeutet
   `declarations: "refresh-required"`, dass der Controller Deklarationen dieses konkreten
   Kandidaten benötigt, bevor er die Beibehaltung prüfen kann. Ein Administrator führt
   `omnitron topology refresh <project> <stack> --release <release>` aus, während das
   aktuelle Deployment läuft. Prüfen Sie eventuelle Erfassungsfehler pro Anwendung.
   Überprüfen Sie die Zulassung erneut und führen Sie
   `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`
   aus, um die tatsächlichen Ressourcen vor der Planung des Stopps zu prüfen. Eine
   Platzierung, die einen Stopp erfordert, meldet weiterhin diesen Zustand.
3. Notieren Sie die aktuelle Auswahl aus `omnitron --json stack status <project> <stack>`
   und vereinbaren Sie ein Wartungsfenster für die Anwendung. Um Datenbanken und andere
   Stack-Container weiterlaufen zu lassen, prüfen Sie
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` und führen
   Sie denselben Modus anschließend mit `--review <digest>` aus. Dadurch werden die
   Anwendungen gestoppt, die automatische Wiederaufnahme deaktiviert und die
   Infrastruktur-Eigentümerschaft sowie das ausgewählte Release beibehalten. Bestätigen Sie
   jeden Stoppbeleg, bevor Sie fortfahren. Lassen Sie `--keep-infrastructure` nur dann weg,
   wenn der geprüfte Plan das Entfernen von Containern vorsieht. Halten Sie das vorherige
   Release oder den Arbeitsbaum für eine Wiederherstellung bereit.
4. Führen Sie `omnitron stack start <project> <stack> --release <release>` aus.
   Überprüfen Sie die Anwendungsbereitschaft und die quellspezifischen Health-Checks. Ein
   einfacher nachfolgender Start, einschließlich einer Controller-Wiederherstellung, wählt
   dasselbe Manifest aus. Projekt-Reloads bewahren den physischen Release-Eintrag.

Der Controller speichert die ausgewählte ID und den Manifest-SHA-256 in SQLite. Der Owner
hält die Anwendungen im Fencing, während sich ihre Definitionen ändern. Verliert der Owner
während der Umschaltung eine Bestätigung, prüfen Sie den Stack, bevor Sie einen expliziten
Start zum Abschluss des Vorgangs auslösen. Geänderte oder fehlende Release-Inhalte
blockieren den Start.

Bevor Sie die Absturzwiederherstellung des Controllers testen, prüfen Sie, ob
`execution.recovery.status` für die neue Generation `ready` lautet. Das Stoppen oder
Starten einer Anwendung macht das vorherige Zertifikat ungültig. Bei einem Absturz vor dem
nächsten Zertifikat bedient der residente Owner weiterhin seine Anwendungen und der
Supervisor wartet auf den Abgleich. Siehe [Wiederherstellung nach einem
Backend-Absturz](./backend-handoff.md#recovery-after-a-backend-crash).

Für ein Rollback vergewissern Sie sich, dass die betroffenen Anwendungen gestoppt sind, und
führen denselben Startbefehl mit der vorherigen Release-ID aus. War die ursprüngliche Quelle
der Arbeitsbaum, verwenden Sie `omnitron stack start <project> <stack> --working-tree`.
Diese Wahl wirkt sich auf spätere Neustarts aus. Datenbankmigrationen, externe Schreibvorgänge
und während der Ausfallzeit eingetroffene Ereignisse erfordern einen eigenen Kompatibilitäts-
und Wiederherstellungsplan. Ein Code-Rollback stellt diese Daten nicht wieder her.

Eine lokale Fixierung erfordert einen verbundenen eigenständigen Execution-Owner unter macOS
oder Linux sowie den zum Build-Zeitpunkt aufgezeichneten Digest der ausführbaren Node-Datei.
Eine Zuweisung, die einem anderen Controller gehört, übernimmt ihr Release von diesem Controller.
Ein lokales Gateway, das ein veränderliches statisches Verzeichnis aus dem Arbeitsbaum ausliefert,
kann diese Release-Auswahl nicht nutzen. Eine Anwendung, die auf ein Skript oder einen Symlink
außerhalb des Archivs angewiesen ist, muss diese Abhängigkeit paketieren, bevor sie fixiert
werden kann.

### Anwendungen eines lokalen Stacks ändern {#changing-a-local-stacks-applications}

Verwenden Sie dieselbe Release-Vorbereitung, denselben geprüften Stopp und denselben expliziten Start, wenn ein lokaler Stack Anwendungen hinzufügt oder entfernt. Ein nicht gepinnter Entwicklungs-Stack nutzt denselben Owner-Vertrag mit seiner registrierten Konfiguration. Der Owner muss `stoppedStackReconciliation@1` ankündigen. Die CLI `stack prepare-release` und die Release-Zulassung der Console zeigen an, welche beibehaltenen Registrierungen außer Betrieb genommen werden. Ein älterer Owner meldet das erforderliche Owner-Upgrade, bevor sich das ausgewählte Release ändert.

1. Bewahren Sie die vorherige Konfiguration, das vorherige Release und den Datenwiederherstellungsplan auf. Bereiten Sie die neue Konfiguration und das neue Release vor, einschließlich vollständiger Producer-Archive für alle importierten Anwendungen. Der Script-Hash eines gemeinsam genutzten Workers allein pinnt noch nicht das von ihm importierte SDK.
2. Prüfen und vollziehen Sie einen Stopp des **gesamten alten Stacks**. Sein beibehaltener Bestand umfasst auch Anwendungen, die bereits aus der Zielkonfiguration entfernt wurden. Verwenden Sie `--keep-infrastructure`, wenn die zugehörigen Datenbanken und anderen Container erhalten bleiben müssen.
3. Starten Sie das neue Release explizit. Der Owner überprüft die exakten gestoppten Generationen, beendet veraltete Source-Watches, aktualisiert beibehaltene Definitionen und nimmt Registrierungen außerhalb des Zielgraphen außer Betrieb. Anschließend lässt er den regulären, nach Abhängigkeiten geordneten Start zu. Logs, Artefakte und Infrastruktur bleiben erhalten.
4. Überprüfen Sie das beobachtete Release und den Zustand (Health) jeder Anwendung. Untersuchen Sie nach einer Unterbrechung des Controllers den tatsächlichen Owner-Zustand und wiederholen Sie den ausgewählten Start explizit. Die Kaltwiederherstellung (Cold Recovery) liest dieselbe SQLite-Auswahl. Boot-Vorgänge und automatisches Fortsetzen entfernen beibehaltene Anwendungen niemals eigenständig.

Für ein Rollback stoppen Sie den aktuellen Stack, stellen die vorherige Konfiguration wieder her und wählen explizit das vorherige Release aus. Zuvor außer Betrieb genommene Registrierungen werden aus diesen ursprünglichen versiegelten Artefakten neu erstellt. Ein veralteter Plan, ein unbestätigtes Prozessende, ein unvollständiger Vorgang oder ein fehlgeschlagener dauerhafter Schreibvorgang blockieren den Übergang; dies wird nicht als erfolgreiche Entfernung gewertet.

Ein separater Entwicklungs-Stack kann dann HMR bereitstellen, während ein Stack für gemeinsam genutzte Dienste seinen versiegelten Producer-Graphen beibehält. Das Aufteilen eines bestehenden gemischten Stacks erfordert weiterhin einen geprüften Stopp aller zu diesem alten Stack gehörenden Anwendungen. Dies bietet weder einen dauerhaften öffentlichen Stopp noch eine Quellenauswahl pro Anwendung und macht einen Wechsel des gesamten Stacks ohne Prüfung der betroffenen gemeinsam genutzten Dienste nicht sicher.

### Entwicklungsmodus und ein ausgewähltes Release {#development-mode-and-a-selected-release}

Ein lokaler Stack kann entweder seinen registrierten Arbeitsbaum (Working Tree) oder ein ausgewähltes Release ausführen. Ein lokaler Host, ein als `cwd` verwendeter Projekt-Checkout und `watch: true` bedeuten nicht automatisch, dass der laufende Code aus diesem Checkout stammt. Prüfen Sie die beobachtete Release-Identität und den Einstiegspunkt jeder Anwendung. Ein paketierter statischer Webserver führt kein Vite aus und bietet kein HMR; das Bearbeiten des Checkouts kann diesen Server nicht aktualisieren.

Die aktuelle persistente Auswahl gilt für den **gesamten Stack**. `stack start --working-tree` ändert spätere Starts für alle seine Anwendungen und erfordert einen geprüften Stopp dieses Stacks. `project reread` behält ein ausgewähltes Release bei. Derzeit gibt es keinen dauerhaften Umschalter pro Anwendung zwischen Working-Tree- und Release-Code. Ersetzen Sie keine installierte Payload und definieren Sie keinen Owner-Eintrag privat neu, um einen solchen zu simulieren: Das umgeht die Auswahl und kann bei der Wiederherstellung verloren gehen.

Ein zuverlässiger Übergang pro Anwendung erfordert dieselbe persistierte Quellenauswahl bei Start, Reread und Diagnose zusammen mit einem auf die ausgewählten Anwendungen begrenzten Owner-Übergang. Er muss andere Prozessidentitäten bewahren, eine Controller-Unterbrechung überstehen und die vorherige Quelle für ein Rollback beibehalten. Bis dieser Vertrag implementiert und qualifiziert ist, darf ein Stack, der gemeinsam genutzte wissenschaftliche oder produktive Dienste enthält, nicht als Frontend-Workaround in den Entwicklungsmodus umgeschaltet werden.

### Eine Anwendung aus einem anderen Projekt verwenden {#use-an-application-from-another-project}

Ein Consumer kann eine einzelne Anwendung aus einem unabhängig erstellten Producer-Release pinnen. Das Producer-Release muss bereits im Release-Store des Controllers vorhanden sein. Rufen Sie dessen ID und den exakten `manifestSha256` über `omnitron --json release show <release-id>` ab; die Console zeigt denselben Digest unter **Releases → Built with → Manifest SHA-256** an. Tragen Sie beide Werte in der Consumer-Konfiguration ein:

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

Erstellen Sie den Consumer mit dem regulären Befehl `omnitron release build`. Dieser prüft die Producer-Gates, die Archivgröße und den Digest, den eingefrorenen Einstiegspunkt, die Paketquelle sowie das Ausführungsziel. Ein altes Archiv ohne diese Einträge kann nicht importiert werden. Ein Consumer-Alias ändert den Anwendungsnamen in seinem Stack; es erstellt das Archiv nicht neu und ersetzt auch nicht das SDK des Producers. Der Consumer führt die exakten Bytes des Producer-Manifests sowie dessen Archiv mit sich und bleibt daher eigenständig, falls das separate Producer-Release später aus dem Store entfernt wird. Verschachtelte Importe bewahren jede Producer-Referenz und deren unabhängige Gate-Ergebnisse.

Klappen Sie unter **Releases → Artifacts** die Quelle einer Anwendung auf, um deren Producer-Repository und -Commit, SDK-Commit, Ziel und Manifest-Kette einzusehen. Die Text- und JSON-Ausgabe der CLI zeigen dieselbe Herkunft pro Anwendung. Die obersten Quellfelder des Consumers beschreiben weiterhin seinen eigenen Build. Dies sind aufgezeichnete Build-Eingaben; aktuelle Startbeobachtungen verbleiben unter **Deployment state**.

Importierte Anwendungen nutzen derzeit eine verifizierte **lokale** Release-Installation. Bereiten Sie das Consumer-Release wie oben beschrieben vor und wählen Sie es aus. Die Node-Ausführungsdatei, die ABI und die Plattform des Producers müssen zum lokalen Execution Owner passen, und der eigene Adapter sowie die Abhängigkeiten müssen innerhalb des Archivs verbleiben. Das Standard-Arbeitsverzeichnis ist das installierte Paket. Ein explizites `cwd` kann externe veränderliche Daten angeben, darf jedoch keinen Runtime-Code oder Abhängigkeiten aus einem Entwicklungs-Checkout wieder einführen. Ein `releaseFrom`-Eintrag darf nicht zusätzlich `bootstrap`, `script`, `releaseEntry` oder `releaseRoot` überschreiben oder einen Watcher aktivieren.

Die Vorbereitung überprüft den Code, ohne den Bootstrap des Producers auszuführen. Voraussetzungen und Topologie-Details bleiben unbekannt, bis seine Deklaration über den regulären Anwendungslebenszyklus verfügbar ist; ein nicht aufgelöster Import wird explizit gemeldet. Beim Ersetzen eines ausgewählten Releases vergleichen Migrationsprüfungen das tatsächliche Producer-Paket und seine vorhandenen Migrationsdateien. Eine fehlende vorherige Herkunftsangabe oder geänderte bereits angewendete Migrationen blockieren das Update.

Ein Remote-Deployment einer importierten Anwendung wird vor Änderungen an Provisionierung oder Registrierung abgelehnt. Dafür sind vom Producer erfasste Deployment-Deklarationen und ein kompatibler Remote-Owner erforderlich; ein lokaler Import verleiht diese Fähigkeiten nicht. Ältere lokale Owner können das verifizierte Paket zwar ausführen, melden dabei aber keine Startquittung (Launch Receipt). Das ausgewählte Release und die geprüften Dateien bleiben nützliche Nachweise, aber keines von beiden wird als bestätigte aktuelle Prozessidentität dargestellt.

### Ein Release-Artefakt in einem lokalen Docker-Dienst einbinden {#mount-a-release-artifact-in-a-local-docker-service}

Verwenden Sie `infrastructure.artifactVolumes`, wenn ein Dienst wie beispielsweise ein Gateway Dateien benötigt, die in einem Anwendungsartefakt ausgeliefert werden. So kann ein Gateway zum Beispiel das Verzeichnis `dist/public` einer gepinnten Anwendung namens `web` ausliefern:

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

Deklarieren Sie `web` unter `apps`. Setzen Sie `enabled: false`, wenn das Gateway dessen Dateien ausliefert und der Stack keinen Web-Prozess starten soll. Der Release-Builder bindet das referenzierte Artefakt ein, prüft die Mount-Deklaration und zeichnet alle deklarierten Migrationsprogramme auf. Das Erstellen des ersten Consumer-Releases erfordert weder einen laufenden Stack noch eine bestehende Consumer-Installation.

Bereiten Sie vor dem Start des Stacks das Consumer-Release vor und wählen Sie es aus. Omnitron überprüft die installierte Payload und bindet deren Verzeichnis schreibgeschützt unter `target` ein. Die Stack-Diagnose in CLI und Console benennt Anwendung, Dienst und Ziel (Target), die noch auf eine Auswahl warten. Die Topologie kann den deklarierten Dienst bereits anzeigen, bevor sein Artefakt installiert ist.

### Die Herkunft der ausgeführten Anwendung auslesen {#read-the-executing-applications-origin}

Eine paketierte Anwendung kann den öffentlichen Einstiegspunkt `@omnitron-dev/omnitron/runtime` verwenden, um ihre dauerhafte Ausgabe mit den für ihren Start zugelassenen Bytes zu verknüpfen. Der reguläre Omnitron-Bootstrap stellt `RUNTIME_CONTEXT` über die Dependency Injection von Titan bereit, bevor Eager-Provider initialisiert werden. Dadurch entsteht für Titan selbst keine Abhängigkeit von Omnitron.

`InstalledRuntimeContext` hat zwei explizite Zustände:

| Zustand | Bedeutung | Anwendungsverhalten |
| --- | --- | --- |
| `verified` | Der kompilierte Einstiegspunkt, die installierte Payload, das SDK-Binding, die Node-Ausführungsdatei und die zulässigen Optionen stimmen mit der privaten Installationsquittung überein. | Die Producer- und Consumer-Identität zusammen mit der neuen Ausgabe aufzeichnen. |
| `unavailable` | Die Entwicklungsumgebung oder eine Legacy-Installation besitzt keinen kompatiblen Herkunftsvertrag. | Unbekannte Herkunft melden oder einen Vorgang ablehnen, der diese erfordert. |

Fehlerhafte Metadaten, eine veränderte Payload oder eine nicht übereinstimmende Runtime lösen `RuntimeOriginVerificationError` aus. Diese Fehler werden niemals zu einem Kontext im Zustand `unavailable`. Verifizierte Bootstrap-Kindprozesse müssen kompilierte Module aus derselben geprüften Installation laden. Die Entwicklung im Working Tree behält ihren regulären Ladepfad bei.

Der verifizierte Kontext enthält `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` und `observedAt`. Importierte Artefakte behalten Release, Manifest, Archiv, Projekt-Commit und SDK-Commit des ursprünglichen Producers bei. Der Consumer zeichnet das ausgewählte Release und den Anwendungs-Alias getrennt auf. Die lokale Vorbereitung und die Erstellung von Remote-Quittungen verwenden dieselbe Herkunftszuordnung. Wenn ein kompatibler Owner ein Consumer-Binding verifiziert, gruppieren CLI und Console dessen Anwendungen unter diesem ausgewählten Release und behalten jeden ursprünglichen Producer in den aufgeklappten Nachweisen bei. Unterschiedliche Producer innerhalb eines Consumer-Releases werden daher nicht fälschlicherweise als widersprüchliche Deployments interpretiert. Fehlende oder fehlerhafte Consumer-Nachweise werden niemals zu einer bestätigten Auswahl; Legacy-Startquittungen behalten ihre ursprüngliche Bedeutung.
Remote-Importe unterliegen weiterhin den oben beschriebenen Deployment-Einschränkungen.

`ownerAttestation` ist explizit `null`: Die Payload-Verifizierung beim Start ist weder eine Startquittung des Process Owners noch eine fortlaufende Überprüfung des laufenden Speichers. Ein älterer Owner kann die Anwendung ausführen, während ihre Startidentität ungemeldet bleibt. Das Anwendungs-SDK kann keine nicht unterstützten Owner-Fähigkeiten hinzufügen.

Rufen Sie bei einem eigenständigen kompilierten Skript `verifyInstalledRuntime(new URL(import.meta.url))` auf, bevor Sie mit der Arbeit beginnen. Dies verifiziert den tatsächlichen Skript-Einstiegspunkt; Umgebungsvariablen, der Git HEAD eines Source-Checkouts und eine Paketversion sind kein Ersatz dafür. Browser-DTOs können `ArtifactIdentity`, `assertArtifactIdentity` und `parseArtifactIdentity` aus `@omnitron-dev/omnitron/runtime/identity` verwenden, ohne Dateisystem- oder Prozess-APIs zu importieren. Das Parsen validiert die sechs Identitätsfelder; es lässt kein Artefakt zu und beweist nicht, dass ein Aufrufer wahrheitsgemäße Metadaten übermittelt hat.

Bestätigen Sie bei einem Data Collector eine Ingestion-Sitzung mit diesem Kontext, bevor Sie einen externen Stream öffnen, und bewahren Sie diese Sitzungsidentität über die nachgelagerte Verarbeitung hinweg. Versehen Sie historische Zeilen oder Nachrichten eines anderen Producers nicht nachträglich mit der Runtime des aktuellen Aggregators. Halten Sie fehlende historische Nachweise explizit fest.

### Ein projektspezifisches Release paketieren {#package-a-project-specific-release}

Verwenden Sie den Headless-Einstiegspunkt `@omnitron-dev/omnitron/release-archive`, wenn ein Projekt ein eigenes signiertes Manifest oder native Artefakte hinzufügt. Befüllen Sie ein neues Staging-Verzeichnis mit freigegebenen Dateien und erzeugen Sie dann die Hashes, bevor Sie Ihr Manifest hinzufügen.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` lehnt Symlinks ab. Der Archiv-Writer unterstützt außerdem interne relative Links für Abhängigkeitsgraphen, sortiert Einträge, erhält Ausführungsbits und entfernt Dateisystem-Zeitstempel. Eine exklusive Erstellung schützt ein bestehendes Release, wenn zwei Builder gleichzeitig fertig werden.

## Erstellen und prüfen {#build-and-inspect}

Registrieren Sie das Projekt und committen Sie seine `pnpm-lock.yaml`. Der ausgewählte Projekt-Commit bestimmt, wie der Controller das Framework bezieht.

- **Paket-Registry.** Deklarieren Sie `@omnitron-dev/omnitron` in einem Workspace-Importer.
  Der Controller löst die Registry-Konfiguration des Projekts auf, gleicht die
  Originalarchive mit den SHA-512-Digests des Lockfiles ab, verifiziert ihren
  gemeinsamen Quell-Commit und prüft die installierten Paketdateien. Ein paralleler
  Omnitron-Checkout ist nicht erforderlich. Archive müssen einen vollständigen
  `gitHead` enthalten; ältere Pakete ohne diesen Nachweis können ihren
  Framework-Commit nicht belegen. Registry-Zugangsdaten gehören in die Konfiguration
  des Paketmanagers, nicht in das Release-Manifest.
- **Committete Framework-Archive.** Ein Workspace kann lokale Framework-Tarballs
  in Git fixieren. Geben Sie den exakten Quell-Commit mit `--omni-commit <sha>` an.
  Der Release-Builder erstellt diesen Commit unabhängig aus der ausgewählten Quelle,
  vergleicht die Paketinhalte mit den Archiven, prüft deren SHA-512-Digests im
  Lockfile und verifiziert die installierten Paketdateien. Weder ein Hosting-Anbieter
  noch ein Branch-Name ist zwingend erforderlich. Ein vom nutzenden Projekt
  geschriebenes Manifest kann die Paketherkunft nicht allein nachweisen.
- **Verknüpfter Checkout.** Verweisen Sie für die Framework-Entwicklung Workspace-Links
  auf einen einzelnen Omnitron-Checkout. Der Controller erstellt die verknüpften
  Pakete aus dessen sauberem Klon. Das Mischen von verknüpften und aus der Registry
  bezogenen Framework-Paketen lässt den Build fehlschlagen.

### Build-Ergebnis lesen {#read-the-build-result}

Ein aufbewahrtes Manifest bedeutet, dass die Paketierung abgeschlossen wurde; es
bedeutet nicht, dass das Release seine Prüfungen bestanden hat. CLI und Console
interpretieren dieselben aufgezeichneten Gate- und Artefakt-Ergebnisse.
`release build` beendet sich nur dann mit **0**, wenn jede aufgezeichnete Prüfung
bestanden wurde und kein Artefakt fehlgeschlagen ist, mit **1** bei einer
fehlgeschlagenen Prüfung oder einem fehlgeschlagenen Artefakt und mit **2**, wenn
Prüfungen fehlen oder nicht abgeschlossen sind (einschließlich `--skip-gates`,
Timeouts und abgebrochener Prüfungen). Ein Fehlschlag hat Vorrang vor nicht
abgeschlossenen Prüfungen. Signale und frühere Build-Ausnahmen behalten ihre
üblichen Exit-Codes ungleich null.

Console markiert einen nicht erfolgreichen Build als fehlgeschlagen, zeigt den
konkreten Gate- oder Artefakt-Grund an und behält die Release-ID, das Manifest, die
Logs sowie die Einzelergebnisse zur Diagnose auf. Erfolgreiche Build-Prüfungen
autorisieren noch kein Deployment: Ziel-, Quell-, Runtime-, Rollen- und
Lifecycle-Zulassungsprüfungen laufen bei der Auswahl des Releases weiterhin ab.

### SDK-Quelle wählen {#choose-an-sdk-source}

Repository-Speicherort und Vertrauen sind getrennte Belange. Omnitron nutzt Git
statt der API eines Hosting-Anbieters, um die Quellhistorie zu untersuchen. GitHub,
GitLab, private Server, Mirrors und lokale Repositories verwenden denselben Vertrag.
Das Repository des offiziellen Pakets ist ein durch seine Metadaten vorgegebener
Standardwert, keine Plattformanforderung.

Halten Sie Projektstandards neben den bestehenden Release-Gates in der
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

`repository` wählt die tatsächliche SDK-Quelle aus. `ref` ist optional: Ein
vollständiges `refs/heads/...` erfordert, dass der exakte Commit zu diesem Branch
gehört; ein vollständiges `refs/tags/...` erfordert, dass er diesem Tag entspricht.
Das Weglassen impliziert nicht `main`. Die Konfiguration wird aus dem ausgewählten
Projekt-Commit gelesen. Die Auswahl folgt einer festen Reihenfolge: eine
Build-Überschreibung, committetes `omnitron.framework`, dann die Repository-Metadaten
des im Lockfile fixierten Framework-Pakets. Ältere Pakete ohne Repository-Metadaten
verwenden das deklarierte Repository des Builder-Pakets. Die verknüpfte Entwicklung
nutzt ihren verknüpften Checkout, sofern keine explizite Quelle ausgewählt wird.
Eine ungültige explizite Konfiguration schlägt fehl, anstatt stillschweigend eine
andere Quelle auszuwählen.

Eine bewusste Überschreibung pro Build ersetzt diese Auswahl:

Über Console oder RPC erfordert die Auswahl eines anderen SDK-Repositories oder die
Angabe einer nicht leeren Umgebungsüberschreibung eine aktuelle Administrator-Sitzung
und eine dauerhafte Audit-Absichtserklärung, bevor der Build startet. Quellskripte
und Umgebungseinstellungen für Git, Paketmanager oder Interpreter können Code als
OS-Benutzer des Controllers ausführen. Das Audit zeichnet Namen von
Umgebungsvariablen auf, niemals deren Werte. Ein leeres Umgebungsobjekt stellt keine
Überschreibung dar. Operatoren können registrierte Projekte weiterhin mit den
committeten Quelleinstellungen und der bestehenden Controller-Umgebung erstellen.
Die lokale CLI arbeitet mit den bestehenden Zugriffsrechten des aufrufenden
OS-Benutzers; die Umgebungsvalidierung gilt weiterhin.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrationen und Browser-Formulare können dieselbe Anfrage mit der reinen Funktion
`parseFrameworkSource` aus `@omnitron-dev/omnitron/release-source` validieren.
Sie gibt den `FrameworkSource`-Vertrag zurück und weist unbekannte Felder,
mehrdeutige Refs sowie Zugangsdaten zurück; sie ruft keinen Code ab und erteilt
keine Build-Berechtigung.

Der Build-Dialog in Console stellt dieselben Optionen unter **SDK source** bereit.
Gewöhnliche Builds benötigen keine zusätzlichen Felder. CLI und Console melden das
ausgewählte Repository, den Ref und den exakten Commit im Build-Fortschritt.
Überschreibungen werden mit der Build-Anfrage aufgezeichnet, und das resultierende
Manifest hält das aufgelöste Repository, den exakten Commit sowie jeden
erforderlichen Ref fest. Console deaktiviert Überschreibungen ohne aktuellen
Administratorzugriff oder wenn ein älterer Controller keine Unterstützung meldet;
solche Controller behalten ihr bisheriges Verhalten bei der Quellenauswahl bei.
Zugangsdaten müssen im SSH-Agenten oder Credential-Helper von Git bleiben; URLs mit
Passwörtern oder HTTP-Tokens werden zurückgewiesen, bevor die Anfrage protokolliert
wird.

Registry-Downloads nutzen die eigene Konfiguration, Authentifizierung und den
HTTP-Client von pnpm. Der saubere ausgewählte Workspace stellt `pnpm-workspace.yaml`
und `.npmrc` bereit; die Benutzerkonfiguration liefert Zugangsdaten, einschließlich
benutzerspezifischer `tokenHelper`-Befehle. Scope-Registries, TLS- und
Proxy-Optionen folgen derselben Rangfolge wie bei der Frozen-Installation. Die
Download-Verifizierung führt niemals Paket-Lifecycle- oder `.pnpmfile`-Hooks aus.
Die ursprünglichen komprimierten Bytes müssen mit dem committeten SHA-512
übereinstimmen, bevor ihr Inhalt eine Paketidentität begründen kann.

Führen Sie den Controller in einer gewöhnlichen Umgebung ohne
Git-Repository-/Objekt-Umleitungen wie `GIT_DIR` oder `GIT_OBJECT_DIRECTORY` aus.
Die Quellverifizierung lehnt diese Überschreibungen ab, da sie verändern können,
welches Repository untersucht wird. Der Release-Executor erbt Umgebungsschlüssel der
laufenden Umgebung. Eine interne Registry-Anfrage, die das Entfernen eines
Schlüssels erfordert, wird vor dem Start eines Workers abgelehnt; eine
Teilumgebung wird nicht als isolierte Prozessumgebung behandelt.
Git-Credential-Helper und die SSH-Konfiguration bleiben verfügbar.

### Aus lokalen Quellen erstellen {#build-from-local-sources}

Der lokale Git-Checkout des registrierten Projekts liefert dessen ausgewählten
Commit; ein erreichbarer Projekt-Hosting-Dienst ist nicht erforderlich, um diese
lokalen Eingaben zu klonen. Verwenden Sie explizit ein lokales SDK-Repository, wenn
dessen Commit nur auf der Build-Maschine verfügbar ist:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Der Builder erstellt weiterhin saubere Klone, führt die Frozen-Installation sowie
die deklarierten Gates aus und verifiziert die Archivinhalte. Vorbereitete
Abhängigkeiten oder eine erreichbare Registry sind erforderlich; die Wahl von
lokalem Git macht fehlende Pakete nicht verfügbar. Bereiten Sie für einen
vollständig offline durchgeführten Build diese Abhängigkeiten und sämtliche
Gate-Fixtures zuerst vor.

Die Quellveröffentlichung ist eine separate Beobachtung zum Build-Zeitpunkt. Ein
lokales Repository kann eine gültige Build-Eingabe sein, ohne auf einem Remote
veröffentlicht zu sein. Ein Netzwerkfehler oder eine nicht verfügbare
Commit-Abstammung gilt als **nicht verifiziert** und nicht als Beweis dafür, dass
ein Commit unveröffentlicht ist. Zwischengespeicherte Remote-Tracking-Branches
allein belegen keine Veröffentlichung. Die Richtlinie `release.requireOnRemote` des
Stacks entscheidet, ob eine bestätigte Remote-Veröffentlichung für das Deployment
erforderlich ist. Wenn sie weggelassen wird oder `false` ist, ist die
Veröffentlichung keine Voraussetzung; ein Release muss dennoch jede andere
Anforderung erfüllen. Ein explizites `true` wird weiterhin durchgesetzt, auch bei
importierten Producern. Quellüberschreibungen überspringen weder Gates noch
Prüfsummenprüfungen oder diese Richtlinie. Diese Zustände geben niemals an, wo eine
Anwendung läuft. Die Offline-Nutzung erfordert außerdem, dass die ausgewählten
Quellen, Abhängigkeiten und deklarierten Gates in dieser Umgebung verfügbar sind.

In Console zeigen **Releases → Built with** und der CLI-Befehl `omnitron release show`
die Framework-Quelle und die Paketanzahl an. Verwenden Sie `--json` in der CLI, um
die aufgezeichneten npm-Versionen und Integritäts-Digests einzusehen. Auf einem
Remote-Stack erfordert ein Registry-Release einen verifizierten Execution-Owner und
ein kompatibles Node-Ziel. Das Anwendungs-SDK bleibt der exakte gepackte
Abhängigkeitsgraph, der vom Producer identifiziert wurde; es muss nicht denselben
SDK-Commit wie der Owner teilen. Ein Backend-Upgrade allein kann dazu führen, dass
ein älterer Owner weiterhin für die Anwendungen zuständig bleibt.

Die Release-Zulassung beschafft native Nachweise über dieselben registrierten
SSH-Zugangsdaten, dieselbe Host-Verifizierung und denselben privaten
Netron-Endpunkt wie bei der Installation. Sie leitet die Kompatibilität nicht aus
der öffentlichen Daemon-Version ab und verlangt nicht, dass eine Anwendung das SDK
des Controllers verwendet. Die aktuelle Prüfung für entfernte Managed-Owner
unterstützt Linux-systemd-Installationen; bei einer lokalen Installation werden der
residente Owner und die native ausführbare Datei auf dem lokalen Host verifiziert.
Ein geänderter Owner oder Controller-Grant macht den Nachweis ungültig. Ein nicht
verfügbarer Owner, ein unvollständiges Ziel oder ein gekoppelter Daemon führt zu
einer Ablehnung vor jeder Migration oder jedem Anwendungsneustart. Beheben Sie den
genannten Zustand und wiederholen Sie die Release-Prüfung; das Ändern eines
Build-Stempels stellt keine Kompatibilität her.

Fixieren Sie `--project-commit`, um einen Build zu reproduzieren. Bei verknüpften
Quellen wählt `--omni-commit` eine Revision aus. Bei Registry-Paketen prüft es den
exakten Commit, der bereits durch deren Archive festgelegt ist.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` schließt das statische Bundle für die Gateway-Umgebung dieses Stacks
ein. Das Deployment behält die Build-Verzeichnisse bei, die von laufenden und
gestoppten Gateways eingebunden sind, einschließlich älterer Gateways, die einen
Build direkt einbinden. Ein fehlender `current-<project>-<stack>`-Link verweist
nicht auf einen anderen Build: Der ursprüngliche Mount bleibt vor der
Aufbewahrungsbereinigung geschützt. Bestehende Browser-Tabs behalten den Zugriff auf
ihre inhaltsgehashten Assets, wenn ein neuerer Build veröffentlicht wird.

`--keep-source` behält die Build-Klone nach erfolgreichem Abschluss bei.
`--skip-gates` vermerkt die Gates als nicht ausgeführt; dadurch entsteht kein
verifiziertes Release, das für einen Stack geeignet ist, der diese Gates erfordert.

Um die bestehenden Prüfungen des Workspaces als Release-Gates auszuführen,
deklarieren Sie deren Skriptnamen in der `package.json` des Workspaces. Setzen Sie
beispielsweise `"omnitron": {"release": {"gates": ["typecheck", "test"]}}`, sofern
beide Skripte existieren. Jedes Skript wird der Reihe nach über `pnpm run`
ausgeführt. Ein fehlgeschlagenes oder unterbrochenes Skript belässt jedes
nachfolgende Gate im Status `not-run`. Verwenden Sie pro Workspace genau eine
Gate-Definition. Ein Projekt, das sowohl diese Liste als auch `scripts/gates.mjs`
bereitstellt, scheitert an der Validierung.

Prüfen Sie vor dem Deployment die Gate-Ergebnisse und die Artefaktliste. Das
Manifest beschreibt, was erstellt wurde; das Audit-Protokoll des Daemons beschreibt,
welches Release ein Stack übernommen hat.

## Verstehen, was gebaut wurde und was ausgeführt wird {#understand-what-is-built-and-what-is-running}

Ein Projekt besitzt mehrere Stacks. Ein Release ist ein gespeicherter Build, der
auf mehreren Stacks bereitgestellt werden kann; durch das Erstellen oder Herunterladen
werden noch keine Anwendungen gestartet. Halten Sie diese Beobachtungen getrennt:

| Nachweis | Was er belegt |
| --- | --- |
| Release-Manifest | Quell-Commits, Build-Gates und paketierte Artefakte |
| Aktuelles Stack-Inventar | Beobachteter Prozessstatus, Anwendungsanzahl und Node-Erreichbarkeit |
| Letztes protokolliertes Deployment | Der neueste `stack.start`-Audit-Eintrag für diesen Stack |
| Attestierung | Was Sonden gemessen haben, auf welchem Stack und zu welchem Zeitpunkt |
| Git-Veröffentlichungs-Snapshot | Das zum Build-Zeitpunkt protokollierte Ergebnis der Quell-Veröffentlichung; neue Builds fragen das deklarierte Origin ab |

Wählen Sie in der Console das Projekt aus und öffnen Sie **Releases**. **Deployment-Status** listet
dessen Stacks, Platzierung, laufende/konfigurierte Anwendungsanzahlen und das letzte protokollierte
Deployment auf. Dieselbe Ansicht erscheint in den Release- und Stack-Details. Stack- und Release-Links
verbinden diese Ansichten. Die Artefaktliste zählt den Speicher auf dem Controller
innerhalb des ausgewählten Projektfilters. Sie ist keine Zählung aktiver Deployments.
**Hohe Host-Auslastung** protokolliert eine Fünf-Minuten-Durchschnittslast eines Build-Hosts oberhalb seiner
CPU-Kernanzahl bei Abschluss der Prüfungen; Gate-Ergebnisse bleiben separat.

Beispielsweise beschreiben `dev: stopped, Apps 0/6` und `test: running, Apps 6/6` zwei
konfigurierte Stacks, bei denen nur der Remote-Stack läuft. Ein historisches Release neben
`test` beweist nicht, dass diese Prozesse nach späteren Updates noch denselben Build verwenden.
Aktualisierte Owner melden verifizierte Start-Belege: Die Release-ID, der ursprüngliche Manifest-SHA-256,
der Artefakt-SHA-256, die Start-ID und der Verifizierungszeitpunkt werden mit jeder Prozessbeobachtung
übertragen. Die Console zeigt **Start-Release verifiziert** nur dann an, wenn jede beobachtete
laufende Anwendung über vollständige, konsistente Startnachweise verfügt. Fehlende Peers,
Legacy-Owner, widersprüchliche Manifeste und gemischte Releases bleiben explizit sichtbar. Ein Beleg
identifiziert das beim Start zugelassene Artefakt; er inspiziert nicht fortlaufend bereits in den
Speicher geladenen Code. Leiten Sie die Start-Identität niemals aus dem letzten Audit-Eintrag,
einem Verzeichnisnamen oder einem Build-Cache-Marker ab. Ein nicht erreichbarer Node oder eine fehlgeschlagene
Inventaranfrage bleibt unbekannt, nicht gestoppt oder leer. Start-Belege vertrauen dem Node,
seinem Prozess-Owner und dem lokalen Dateisystem; sie sind keine signierten Remote-Attestierungen
gegen einen kompromittierten Host oder einen anderen Prozess mit denselben OS-Benutzerrechten.

Der Owner meldet außerdem die aktuelle `generation` der Anwendung, unabhängig von
der `launchId` ihres Belegs. Der gemeinsam genutzte Reader verlangt deren Übereinstimmung, wenn der
Owner eine Generation liefert. Dies umfasst Thread-Worker, Prozess-Pools und
reine Worker-Anwendungen, die keine einzelne Haupt-PID haben; `pid: null` bedeutet nicht,
dass eine solche Anwendung gestoppt wurde. Ein Kind-Austausch macht den aktuellen Beleg ungültig.
Bei installierten Anwendungen wiederholt der automatische Austausch vor dem Spawnen die ursprüngliche
Prüfung von ausführbarer Datei und Loader-Umgebung. Sobald sich die Mitgliedschaft stabilisiert hat,
prüft der Owner das installierte Release erneut und bestätigt nur genau die aktiven
Supervisor-Kindprozesse und Pool-Worker, die während dieser gesamten Prüfung beobachtet wurden. Eine geänderte
Datei, eine fehlgeschlagene Zulassung, ein fehlender Worker oder ein gleichzeitiger Stopp belässt den Grund
explizit auf **nicht gemeldet**. Normales Worker-Recycling kann daher ohne Neustart der gesamten Anwendung
wieder einen verifizierten Beleg erlangen. Ein teilweise abgeschlossenes Resizing
kann die tatsächlichen Mitglieder bestätigen; Bereitschaft und die angeforderte Worker-Anzahl bleiben
getrennte Beobachtungen.

Eine veraltete oder fehlerhafte Generation kann nicht durch eine positive PID gerettet werden. Ältere
Owner ohne Generation behalten ihre PID-basierte Auslesung bei; Anwendungen ohne
Haupt-PID bleiben **nicht gemeldet**, bis ein aktualisierter Owner ihren Start beobachten kann.
Ein Backend-Update allein kann diesen fehlenden Nachweis nicht erfinden. Bei verteilten
Stacks trägt jedes physische Replikat seine eigene Generation und seinen eigenen Beleg; eine aggregierte
Zeile ersetzt niemals ein nicht verfügbares Replikat.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Dieser schreibgeschützte Befehl verwendet dasselbe Modell wie die Console. Exit-Code `0` bedeutet, dass die verfügbaren
Beobachtungen den Bericht auflösen; `2` bedeutet unvollständige Nachweise, einschließlich eines
nicht gemeldeten aktuellen Releases oder nicht verfügbaren Verlaufs bzw. Inventars; `1` bedeutet einen
Befehlsfehler. JSON trennt `inventory`, `history` und das `runningRelease` pro Stack.
Das ältere JSON von `list` und `show` behält `deployedOn` aus Kompatibilitätsgründen bei und kennzeichnet
dessen Bedeutung mit `deploymentEvidence: "audit-history"`.

Wenn Startnachweise fehlen oder sich eine Installation möglicherweise geändert hat, verwenden Sie **Installierte
Dateien prüfen** in der Deployment-Status-Zeile des Stacks oder `--inspect-installed` in
der CLI. Dies ist ein expliziter, schreibgeschützter Vorgang, der auch Viewern zur Verfügung steht; er läuft niemals
während des Status-Pollings und startet niemals Anwendungen neu. Der Node bindet seinen
Lesevorgang an frische Owner-Beobachtungen des Prozesses, der Startzeit und des Einstiegspunkts
und hasht anschließend aufbewahrte Archive sowie den aktuellen Bootstrap. Der Controller gleicht
Archiv-SHA-256 **und Byte-Anzahl** mit jedem passenden Projekt-Manifest ab.

Das Ergebnis trennt ein aufbewahrtes Basis-Release von installierten Modifikationen. Ein
geänderter Bootstrap oder ein abweichender gemeldeter Framework-Build ist **modifiziert**. Wiederverwendete
Artefakte können zu mehreren Releases passen: Alle Kandidaten bleiben als mehrdeutig sichtbar.
Ein passender Bootstrap ist nur eine partielle Installationsprüfung; andere Dateien und geladener
Speicher wurden nicht nachgewiesen. Datenträgerbeobachtungen erzeugen niemals Start-Belege.
Fehlende Archive, nicht unterstützte Node-Backends, nicht verfügbare Build-Stempel, Katalogfehler
und Änderungen während der Inspektion bleiben explizit, statt zu einem
falschen Treffer zu werden. JSON fügt eine separate `installed`-Sammlung hinzu, ohne
`runningRelease` zu verändern; Modifikationen, Mehrdeutigkeiten oder unvollständige Inspektionen beenden ebenfalls mit `2`.

Die Inspektion ist begrenzt: ein Scan pro Node, höchstens 32 Anwendungs-Handles, acht
Archive pro Installation, 512 MiB pro Archiv und 2 GiB Archiveingabe pro Node.
Archiv-Subprozesse haben Zehn-Sekunden-Fristen und eine begrenzte Ausgabe; die Datenträgerarbeit
des Nodes hat eine Frist von 45 Sekunden. Ein Stack inspiziert höchstens 16 Nodes mit vier
gleichzeitigen Anfragen und meldet alle durch das Zeitbudget ausgeschlossenen Nodes. Größere
Installationen oder fehlende Quellen erfordern eine separate Integritätsuntersuchung. Vom Viewer
werden keine Dateipfade, Umgebungsvariablen oder Archivinhalte entgegengenommen.

Das neutrale Label **Verlauf: test** bedeutet ein protokolliertes Deployment. **Git:
Veröffentlichung protokolliert** bedeutet, dass das Manifest ein positives Ergebnis der Quell-Veröffentlichung
aufgezeichnet hat. **Git: unveröffentlichte Quelle** bedeutet, dass ein negatives Ergebnis protokolliert wurde, einschließlich
einer explizit lokalen Quelle. **Git: nicht verifiziert** bedeutet, dass der Builder keine
Veröffentlichung feststellen konnte. Diese Labels beschreiben Quellnachweise, nicht die Ausführung auf
localhost, den Upload-Status im Artefakt-Store oder die aktuelle Verfügbarkeit eines Git-Servers.

Neue Builds fragen die aktuellen Branches und Tags des deklarierten Origins ab. Zwischengespeicherte Remote-Refs
allein können keine Veröffentlichung belegen. Ältere Manifeste behalten die schwächere
Remote-Tracking-Beobachtung ihres Builders bei; ein Upgrade der Console
verstärkt diese Belege nicht und schreibt sie nicht um. Erstellen Sie einen neuen Build, um die neue Beobachtung zu erhalten.
Die bestehende Stack-Policy `requireOnRemote` wertet weiterhin das protokollierte
Ergebnis aus, sodass ein Upgrade fixierte Releases oder Rollbacks nicht stillschweigend ungültig macht.

Importierte Konfigurationen behalten ihren Runtime-Namespace bei. Der Deployment-Status verknüpft
diesen Namespace mit dem kanonischen Projekt/Stack und wählt den neuesten Eintrag.
Widersprüchliche Einträge oder ungültige Zeitstempel bleiben explizite Unsicherheit; es ist keine zusätzliche
Projektregistrierung erforderlich.

Der browser-sichere Einstiegspunkt `@omnitron-dev/omnitron/release-reading` exportiert
`readReleaseDeploymentState`, `stackDeploymentHistory` und
`readSourcePublication` für andere Clients. Er setzt auf den bestehenden Stack- und
Audit-APIs auf, ohne etwas bereitzustellen, zu starten, zu stoppen oder zu deployen.

## Abhängigkeitsidentität {#dependency-identity}

Führen Sie für die lokale SDK-Entwicklung `omnitron sdk init` aus, um den verwalteten pnpm-Hook zu installieren oder zu aktualisieren. Relative `file:`- und `link:`-Overrides werden im Entwicklungsprofil aus dem Consumer-Workspace aufgelöst, einschließlich transitiver Abhängigkeiten. Verwenden Sie `omnitron sdk registry` für veröffentlichte Pakete oder `omnitron sdk vendored` für eingecheckte Archive.

Das lokale Bundle enthält Workspace-Pakete und lokale `file:`-Archiv-Overrides.
Es fragt pnpm nach den effektiven Overrides, validiert den Paketnamen jedes Archivs
und speichert dessen Version und SHA-256 in `BUNDLE.json`. Das Ziel installiert
exakt dieselben Bytes. Ein fehlendes Archiv oder ein Archiv außerhalb seines Quell-Workspaces
lässt den Build fehlschlagen, statt stillschweigend das veröffentlichte Paket auszuwählen. Die Kopie wird
erneut verifiziert, bevor das Bundle abgeschlossen wird; das Ändern eines Archivs während des Packens
lässt den Build fehlschlagen. Archivinhalte, Auflösungskonfiguration und Lockfiles fließen ebenfalls
in den Anwendungs-Build-Cache ein, einschließlich Ersetzungen bei gleicher Version.

Direkte Abhängigkeiten und optionale Abhängigkeiten verwenden dasselbe Override wie transitive
Consumer. Registry-Versions-Overrides bleiben ebenfalls erhalten. Plattformspezifische Binärdateien
werden auf dem Ziel installiert; ein macOS-`node_modules`-Baum wird niemals nach
Linux kopiert. Aktualisieren Sie nach der Veröffentlichung einer Abhängigkeit auf npm deren Version und Lockfile,
entfernen Sie deren lokales Archiv-Override und verifizieren Sie vor dem Deployment eine saubere Installation.

### Eine Abhängigkeit aus der Registry verifizieren {#promoting-a-dependency-from-npm}

Vergleichen Sie bei einem koordinierten Xec- oder Kysera-Release jede exakte Version mit dem
gespeicherten SHA-512 des Publishers. Ein akzeptierter Upload, ein Distribution-Tag und ein
herunterladbarer Tarball können zu unterschiedlichen Zeiten sichtbar werden. Laden Sie nach Paketname
und exakter Version aus einem frischen Cache herunter, um denselben Index wie bei einer
Installation zu prüfen. Falls dieser Lesevorgang `ETARGET` zurückgibt, nachdem npm den Upload akzeptiert hat,
bewahren Sie den ursprünglichen Beleg auf und wiederholen Sie den Lesevorgang, während sich der Registry-Index aktualisiert.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Vergleichen Sie den SHA-512 der heruntergeladenen Bytes sowohl mit der Registry-Integrität
als auch mit dem Vorbereitungsbeleg. Sobald der gesamte Batch übereinstimmt, aktualisieren Sie
die Manifeste und das Lockfile gemeinsam. Begrenzen Sie jede `minimum-release-age`-Ausnahme
auf eine exakte, verifizierte Paketversion. Führen Sie zwei Builds aus getrennten
sauberen Checkouts mit derselben Node-Ausführungsdatei, pnpm-Version und demselben Ziel aus.
Vergleichen Sie die Runtime, die Anwendungsarchive und die statischen Assets und testen Sie anschließend
die Zulassung der resultierenden Archive gegen die Ziel-Runtime. Aktive Release-Registrierungen
verweisen weiterhin auf ihre ursprünglichen Digests.

### Eine Remote-Übertragung verfolgen {#following-a-remote-transfer}

Öffnen Sie **Deployments** im Projekt-Workspace oder führen Sie
`omnitron --json stack progress <project> [stack]` aus. Jeder Remote-Stack-Start
weist dem Provisioning und der Auslieferung über seine Nodes hinweg eine Operations-ID zu.
Klappen Sie **Übertragungsdetails** auf, um diese ID, den Zeitstempel oder das ausgewählte Release zu kopieren.
Zwei Stacks, die sich einen Host und einen Anwendungsnamen teilen, haben getrennte Beobachtungen.
Der neueste Bericht für jeden Stack, jeden Node und jede Anwendung wird im Controller-Speicher
gehalten. Ein früherer Controller kann Berichte ohne Workspace-Identität liefern.
Die Console hält diese hinter einem expliziten Steuerelement. Verwenden Sie **Audit** für protokollierte
Starts und **Releases** für Nachweise darüber, welches Artefakt ein Prozess geladen hat.

## Verknüpfte Quell-Checkouts validieren {#validate-linked-source-checkouts}

Entwicklungsanwendungen können einen benachbarten Omnitron-Checkout gemeinsam nutzen. Der Release-Builder
reproduziert dieses relative Layout mit sauberen Klonen fixierter Commits.
Anwendungs-Tooling kann dieselbe Validierung über den reinen Node-Einstiegspunkt
`@omnitron-dev/omnitron/source-layout` nutzen:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Der Planer lehnt mehrere externe Quell-Roots, Nicht-Workspace-Ziele und
Layouts ab, die das isolierte Build-Verzeichnis verlassen. Das Tooling muss außerdem prüfen, dass die
installierten Links und Paket-Manifeste existieren. Veröffentlichte Abhängigkeiten benötigen kein
benachbartes Checkout-Layout. Ersetzen Sie diese Validierung nicht durch eine zulässige Anzahl von
Links: Das Hinzufügen eines Framework-Moduls ändert nichts daran, ob ein Layout reproduzierbar ist.

## Bereitgestelltes System verifizieren {#verify-the-deployed-system}

Eine Attestierung protokolliert, was Probes über ein Release auf einem benannten Stack gemessen haben. Ein erfolgreicher Build allein beweist noch nicht, dass die bereitgestellte Anwendung funktioniert.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` stellt die eigenen Probes des Releases auf dem Node des Stacks bereit und führt sie unter dessen Deployment-Lease aus. Das Projekt liefert die jeweilige Probe-Implementierung. Der Daemon protokolliert die Ergebnisse sowie die Herkunft der Probe-Quellen.

Um stattdessen ein bereits erfasstes Ergebnis zu übermitteln:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Verwenden Sie genau einen Eingabemodus: `--on-node` oder `--from`. Der Daemon prüft die Aktualität der Attestierung anhand der Deployment-Historie. Ein protokolliertes Probe-Fehlschlagen bleibt ein Fehlschlag; durch das Speichern des Ergebnisses wird daraus kein bestandenes Gate.

## Ein Release zwischen Maschinen übertragen {#move-a-release-between-machines}

Konfigurieren Sie `releaseStore` in der Daemon-Konfiguration und hinterlegen Sie die zugehörigen Zugangsdaten im Vault. Die Übertragungsbefehle nutzen den Artifact Store:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Ein Pull prüft das empfangene Release, bevor es lokal verfügbar gemacht wird. `--root <dir>` ändert das lokale Release-Stammverzeichnis. `push --repair` schreibt Objekte neu, wenn ein Store als beschädigt erkannt wurde; dies ist eine explizite Reparaturoperation.

### Privates S3 auf einem Build-Node {#private-s3-on-a-build-node}

Ein einzelner S3-Bucket kann Builder auf verschiedenen Maschinen bedienen. Nutzen Sie dessen HTTPS-Endpunkt, wenn die Builder ihn direkt erreichen können. Bei einem an Loopback gebundenen MinIO-Dienst konfigurieren Sie den Builder auf dem Storage-Host mit seinem lokalen Endpunkt. Auf anderen Buildern fügen Sie in der Daemon-Konfiguration eine SSH-Route zu demselben Bucket hinzu. Omnitron verwendet Xec, um für jede Übertragung einen privaten Weiterleitungs-Socket zu öffnen. CLI, Build-Jobs und Console greifen auf dieselbe Konfiguration zurück.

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

Das SSH-Dienstkonto benötigt lediglich eine lokale Weiterleitung zur deklarierten numerischen Loopback-Adresse und zum angegebenen Port. Beschränken Sie seinen Schlüssel auf dieses Ziel. Lassen Sie Shell-Sitzungen, Agent-Forwarding, PTYs und Remote-Forwarding deaktiviert. Ein verschlüsselter privater Schlüssel kann einen Vault-Eintrag in `ssh.passphrase` angeben. Bevor Sie die Route aktivieren, verifizieren Sie den Fingerabdruck des SSH-Servers über die Node-Registrierung oder einen anderen vertrauenswürdigen Kanal. Der S3-Schlüssel steuert den Zugriff unabhängig davon. Beschränken Sie einen Writer auf die Objekte seines Projekts und gewähren Sie Readern nur den Zugriff, der zum Abrufen verifizierter Releases erforderlich ist.

Führen Sie `omnitron release preflight` aus oder öffnen Sie **Releases → Build a release**, um das konfigurierte Ziel einzusehen. Diese Prüfung liest die Konfiguration aus. Bestätigen Sie die tatsächliche Zustellung, indem Sie ein geprüftes Release veröffentlichen, es auf einem anderen Host abrufen und die Index-SHA-256 vergleichen. Eine geschlossene SSH-Route bricht die Übertragung ab. Durch Wiederholen des Vorgangs wird der S3-Index überprüft. Loopback-Endpunkte auf verschiedenen Maschinen sprechen getrennte Dienste an, sofern die Route nicht konfiguriert ist. Aktualisieren Sie alle beteiligten Clients, bevor Sie die optionale SSH-Konfiguration einführen oder Format-2-Indizes in einen gemeinsamen Bucket schreiben.

Stellen Sie für einen gemeinsam genutzten Store unabhängige Writer-Zugangsdaten für das Präfix jedes Projekts sowie schreibgeschützte Zugangsdaten für dessen Consumer aus. Gewähren Sie Writern bedingtes PUT und GET auf ihre Projektobjekte. Belassen Sie die administrative Identität auf dem Storage-Host. Validieren Sie den Zugriff mit einem synthetischen Release, bevor Sie ein produktives Profil zuweisen. Ein Schreibversuch eines Readers muss fehlschlagen, ein Builder darf nicht in das Präfix eines anderen Projekts schreiben können und ein anonymes GET eines bekannten Index muss fehlschlagen. Vergleichen Sie den tatsächlichen Index-Digest und die Archiv-Bytes nach einem Pull auf jedem beteiligten Host sowie nach einer unterbrochenen Übertragung.

Ein reines OpenSSH-Weiterleitungskonto kann `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` und `MaxSessions 0` verwenden. Deaktivieren Sie Unix-Socket- und Reverse-Forwarding, Agent-Forwarding, X11- und PTY-Zuweisung für dieses Konto. Stellen Sie pro Node einen eigenen Schlüssel aus und machen Sie die autorisierten öffentlichen Schlüssel für das Konto lesbar. Bestätigen Sie die effektive `sshd -T -C`-Richtlinie und testen Sie ein erlaubtes sowie ein abgelehntes Ziel. Bewahren Sie SSH-Zugangsdaten und S3-Zugangsdaten in den jeweiligen Node-Vaults auf.

Prüfen Sie sowohl den Sicherheits-Support des S3-Servers als auch dessen Kompatibilität mit bedingten Schreibvorgängen. Das archivierte MinIO-Community-Image vom September 2025 akzeptiert unter den im Herstellerhinweis dokumentierten Bedingungen gefälschte Schreibvorgänge mit unsigniertem Trailer. Ein isolierter Bucket und ein privates Netzwerk ersetzen keine Verifizierung der Request-Signatur. [MinIO-Sicherheitshinweis](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Wiederherstellbare Artefakte aufbewahren {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Ohne `--yes` meldet prune, welche Elemente entfernt würden. Ein ausgeführtes Pruning schützt Releases, die in den neuesten Deployment-Einträgen genannt sind. Wenn diese Historie nicht verfügbar ist oder ein protokolliertes Release keine Identität besitzt, verweigert das reguläre Pruning die Ausführung. Dieser Schutz attestiert nicht die aktuelle Prozessidentität; bewahren Sie Wiederherstellungsartefakte explizit auf und untersuchen Sie Out-of-Band-Deployments vor dem Löschen.

Die Aufbewahrung eines Artefakts ist nur ein Teil der Wiederherstellung. Eine frühere Anwendung muss weiterhin mit dem aktuellen Schema kompatibel sein. Siehe [Produktionsbereitschaft](../deployment/production-readiness.md).

## Integration von Projekt-Tools {#project-tool-integration}

Anwendungsspezifische Probes und Account-Tools gehören in das Anwendungs-Repository. Omnitron stellt den Node-Transport, die Deployment-Koordination und die Container-Adressen bereit.

Die Container-Umgebung verwendet `<PROJECT>_PG_CONTAINER`, `<PROJECT>_REDIS_CONTAINER` und `<PROJECT>_GATEWAY_CONTAINER`. Der Namespace leitet sich vom registrierten Projektnamen in Großbuchstaben ab, wobei Satzzeichen durch Unterstriche ersetzt werden. Die Werte verwenden das tatsächliche Container-Präfix des Stacks. Ein Projekt namens `sample` erhält daher `SAMPLE_PG_CONTAINER`, selbst wenn seine Container ein benutzerdefiniertes Präfix nutzen.

Dieser Vertrag ermöglicht es, dass eine private Anwendung als Integrationstestumgebung dient, ohne ihre Identität zum Bestandteil des Frameworks zu machen.

Operator-seitige TypeScript-Tools können `createDaemonClient`, `ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` und `StackInfrastructureManager` aus `@omnitron-dev/omnitron/operations` importieren. Dies ist ein Server-/CLI-Einstiegspunkt: Halten Sie ihn aus Browser-Bundles heraus und überlassen Sie es dem Daemon, die Transport-Zugangsdaten in seinem Vault zu verwahren. Die regulären CLI- und Console-Pipelines bleiben die Schnittstelle zum Ausführen und Verfolgen von Deployments.

### Deployment-Quittung verifizieren {#deployment-target}

Eine Pipeline kann erfolgreich abgeschlossen werden, nachdem ein Build bereitgestellt (gestaged) wurde. Um festzustellen, ob sie auch die vorgesehene Anwendung aktiviert hat, prüfen Sie das gespeicherte Ziel und die Ausführungsquittung getrennt voneinander. Die Hilfsfunktionen in `@omnitron-dev/omnitron/deployment-target` beantworten drei Fragen.

| Frage | Prüfung |
| --- | --- |
| Handelt es sich um die vorgesehene Route? | `registeredDeploymentTarget` liest `OMNITRON_DEPLOYMENT_TARGET` aus einem einzelnen, bedingungslosen Xec-Schritt ohne Wiederholungsversuche oder Abhängigkeiten. Das Ziel bindet Projekt, Stack, Node-ID, Operator-Commit, Revision und Artefakt-Digest. Der Node muss mit dem Schritt übereinstimmen. |
| War dies die geprüfte Anfrage? | `matchesDeploymentRequest` vergleicht die Run- und Pipeline-IDs, die erwartete Definitionsrevision, das Ziel und den optionalen Review-Digest. Ein parametrisierter Run kann sich nicht qualifizieren. |
| Wurde die Aktivierung gemeldet? | `deploymentConfirmed` setzt den Erfolg des Runs und des einzelnen Xec-Schritts, den Exit-Code null sowie eine abschließende JSON-Zeile voraus, die ausschließlich `status: "confirmed"` und das passende `deployment` enthält. |

Verwenden Sie `checkedDeploymentCatalog` für die ersten beiden Ergebnisse der bereichsbezogenen Erkennung (Scoped Discovery). Sie lehnt unbeteiligte Zeilen älterer Controller ab, die den Scope ignorieren. Eine gespeicherte Route verleiht keine Berechtigung. Informationen zum aktuellen Prozesszustand finden Sie unter [das laufende Release](#understand-what-is-built-and-what-is-running).

## Befehlsreferenz {#command-reference}

| Befehl | Zweck |
| --- | --- |
| `omnitron release build <project>` | Fixierte Projekt- und Runtime-Commits bauen |
| `omnitron release list` | Controller-Artefakte und protokollierte Deployment-Historie auflisten |
| `omnitron release status <project>` | Stack-Platzierung, Prozesszustand und getrennte Deployment-Historie einsehen |
| `omnitron release show <id>` | Commits, Gates und Artefakte inspizieren |
| `omnitron release attest <id>` | Probe-Ergebnisse für einen Stack protokollieren |
| `omnitron release push <id>` | In den konfigurierten Artifact Store hochladen |
| `omnitron release pull <id>` | Ein gespeichertes Release abrufen und verifizieren |
| `omnitron release prune` | Aufbewahrungsregeln in der Vorschau anzeigen oder anwenden |

Verwenden Sie `--help` bei einem Befehl, um den vollständigen Optionsumfang anzuzeigen.

## Vorbereiten, ohne das laufende Release zu beschädigen {#prepare-without-damaging-the-running-release}

Die Remote-Anwendungsinstallation verwendet ein separates Verzeichnis, das durch die Paketversion und den Artifact-Digest identifiziert wird. Die Neuinstallation einer Paketversion löscht nicht das aktuell laufende Verzeichnis. Eine fehlgeschlagene Übertragung, Archivvalidierung oder Zielprüfung lässt bestehende Anwendungsdateien unverändert. Geprüfte Releases installieren niemals Pakete bei Ankunft. Der explizite Legacy-Pfad für Entwicklungs-Bundles verfügt über eigene Installations- und Engine-Prüfungen; er dient nicht als Fallback für ein abgelehntes geprüftes Release.

Der Installationsbeleg (Receipt) protokolliert das unveränderte Anwendungs-SDK und die Payload, die Producer- und Consumer-Identitäten, das exakte Ausführungsziel sowie die physische Owner-Bindung. Die Wiederverwendung des Belegs eines anderen Owners wird selbst dann verweigert, wenn die SDK-Bytes übereinstimmen. Die Vorbereitung wertet kein Anwendungsmodul aus. Ein installierter Eintrag muss seine Belegprüfung vor der Bootstrap-Introspektion oder Skriptausführung bestehen; ein fehlender oder veränderter Beleg kann ihn nicht stillschweigend in eine Entwicklungs-App verwandeln.

Auf jedem Node müssen alle ausgewählten Artifacts erfolgreich installiert und migriert werden, bevor neue Boot-Definitionen veröffentlicht werden. Schlägt eine Vorbereitung fehl, wird kein Kandidat auf diesem Node aktiviert. Zuvor erfolgreiche Migrationen wurden möglicherweise bereits festgeschrieben (committed): Dies ist keine Transaktion über Anwendungsdatenbanken hinweg. Verwenden Sie abwärtskompatible Schemaänderungen und verifizierte Datenbank-Backups.

Die Veröffentlichung bewahrt Definitionen von Anwendungen außerhalb des ausgewählten Deployments, aktualisiert die Release-Pfade des expliziten Host-Upgrade-Vertrags unter Beibehaltung seiner Hooks und schreibt private Boot-Dateien über atomare Dateiersetzung (atomic file replacement). Ein privater Registrierungs-Snapshot auf dem Node unterstützt die Wiederherstellung der vorherigen Konfiguration nach einer fehlgeschlagenen Veröffentlichung oder Registrierung. Eine Mehrdatei-Veröffentlichung kann unterbrochen werden; der Host-Upgrade-Preflight verweigert eine inkonsistente Konfiguration. Die Wiederherstellung der Konfiguration beweist für sich allein nicht, dass laufende Prozesse zurückgesetzt wurden; überprüfen Sie den Anwendungszustand und das Deployment-Ergebnis.

### Vor dem laufenden Checkout bauen {#published-source}

Angenommen, ein sauberer registrierter Checkout muss auf Revision A bleiben, während sein veröffentlichter Branch bereits für Revision B bereit ist. Platzieren Sie für einen `xec update stack-auto`-Vorgang ein `publishedSource`-Objekt unter `builder` in einer separaten privaten Policy. Es akzeptiert genau drei Felder.

| Feld | Erforderlicher Nachweis |
| --- | --- |
| `localCommit` | Vollständiger SHA von A. Der ausgecheckte Branch, seine lokale Branch-Ref und HEAD müssen übereinstimmen. |
| `commit` | Vollständiger SHA von B, ein anderer Commit, der von A abstammt. Sowohl die lokale Remote-Tracking-Ref als auch der vom Remote angekündigte Branch müssen auf B zeigen. |
| `remoteSha256` | SHA-256 in Kleinbuchstaben der genehmigten Fetch-URL, ohne abschließenden Zeilenumbruch. Das Remote muss über genau eine Fetch-URL und eine identische Push-URL verfügen. |

Der Aussteller erstellt einen sauberen Snapshot aus der verifizierten Tracking-Ref und belässt den registrierten Checkout sowie seine Abhängigkeiten unverändert. Eine Änderung an einer der Revisionen oder am Remote vor dem Versand blockiert das Update. Behalten Sie dieselbe Policy für Prüfung, Vorbereitung, Aktivierung und Abgleich (Reconciliation) nach einer verlorenen Antwort bei. Eine spätere Branch-Änderung gibt keinen Aufschluss darüber, ob ein versendeter Vorgang ausgeführt wurde. Prüfen Sie den zugehörigen Beleg, bevor Sie eine weitere Entscheidung treffen.

Dieser Modus schließt `--watch` aus. Lassen Sie `publishedSource` weg, um dem lokalen Branch zu folgen. Prüfen Sie bei einer Backend-Übergabe gesondert alle [historischen Mount-Belege](./backend-handoff.md#historical-mounts).

### Ein Gateway stagen, während die alte Website Traffic bedient {#prepare-gateway}

Fordern Sie für ein direktes Gateway das Staging während der **ersten** Files-Auslieferung an. Halten Sie ausgehend von einem gebauten Controller-Checkout mit einer geprüften Anwendungs-Policy bei der Vorbereitung an, um das Ergebnis vor dem Umschalten zu überprüfen.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Die Vorbereitung verifiziert den Kandidatenbaum, während die ursprüngliche Website weiterhin live bleibt. Eine bestehende Vorbereitung behält ihre ursprünglichen Eingaben bei. Bei der Aktivierung prüft der `preserve`-Übergang die laufende Infrastruktur sowie die geprüften Quell- und Zielbäume. Eine Rückkehr prüft außerdem die ausgewählte Generation.

Wenn das Release ein bestehendes OpenResty-Modul ändert, müssen beide Peers `--stage-gateway-lua` unterstützen. Geben Sie diese Option bei der ersten Vorbereitung zusammen mit `--stage-direct-gateway` an. Im eingehängten Verzeichnisbaum darf sich nur eine reguläre `lua/<name>.lua`-Datei mit dem Modus `0644` ändern. Das Verzeichnis muss in demselben Gateway-Container weiterhin schreibgeschützt (read-only) eingehängt bleiben.

Während des beibehaltenen Halts verifiziert der Empfänger die eingehängten Bytes, testet die Konfiguration und erlaubt nach erfolgreicher Validierung genau einen Reload. Er muss stabile Ersatz-Worker unter demselben Master beobachten. Fehlt eine Antwort oder driften Worker ab, behalten Sie beide Builds, das Stopp-Protokoll und das Empfänger-Journal bei. Gleichen Sie den Vorgang vor jeder weiteren Aktion ab. Wiederholen Sie den Reload nicht.

Wird ein direkter Gateway-Upload vor der Veröffentlichung abgelehnt, beendet sich die empfangende CLI mit `GATEWAY_UPLOAD_REFUSED` und bewahrt das Empfänger-Journal auf, ohne den Live-Selektor oder laufende Anwendungen zu verändern. Sowohl der Controller als auch die empfangende CLI können einen einzelnen rein statischen Wiederholungsversuch prüfen:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Lassen Sie `--stage-direct-gateway` und `--stage-gateway-lua` bei der Prüfung und beim Wiederholungsversuch weg; Xec stellt die ursprünglichen Staging-Eingaben aus dem Vorbereitungs-Journal wieder her. Die Prüfung verifiziert die ursprüngliche Anfrage, beide installierten Anwendungsbäume auf dem Empfänger, den Live-Selektor sowie den Ablehnungsnachweis (Protokoll 1 prüft den einzelnen unberührten abgelehnten Upload hinsichtlich Archivgröße und SHA-256; Protokoll 2 verifiziert das typisierte Ablehnungssiegel). Der Wiederholungsversuch stagt ausschließlich den statischen Baum, ohne Anwendungen neu zu installieren, den Selektor umzuschalten oder das Gateway neu zu laden.

Für einen lokalen Arbeitsverzeichnis-Stack mit beibehaltenen Containern finden Sie unter [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) Informationen zum Prüfen und Attestieren einer lokalen `lua/*.lua`-Änderung anhand von Git-Commits und live eingehängten Dateien.

`omnitron fleet publish-assets` bewahrt unveränderliche öffentliche Assets separat auf. Wählen Sie eine Node-ID oder `--local` und übergeben Sie `--request` mit dem Owner sowie den gepinnten Quell-Inventaren. Der Beleg meldet hinzugefügte und wiederverwendete Dateien. Dadurch bleiben alte gehashte Chunks über einen Umschaltvorgang hinweg für Browser verfügbar.

Das Deployment-Protokoll verwendet versteckte Empfängerbefehle, die unter dem registrierten Servicekonto mit privaten `0600`-Archivdeskriptoren (`O_CREAT|O_EXCL|O_NOFOLLOW`, 512 MiB-Limit) und Prüfungen der Deskriptor-Identität vor der Veröffentlichung ausgeführt werden: `omnitron fleet verify-published` verifiziert beide installierten Anwendungsbäume und Owner-Nachweise, `omnitron fleet probe-static` prüft das Servicekonto und das private Lock-Verzeichnis, `omnitron fleet receive-static` streamt und validiert das Archiv über stdin, `omnitron fleet review-static` untersucht Ablehnungsnachweise schreibgeschützt, `omnitron fleet select-static` prüft oder schaltet den direkten Selektor um und `omnitron fleet gateway-operation` führt eine genehmigte Veröffentlichung aus. Führen Sie den geprüften Deployment-Workflow aus, statt diese Worker manuell aufzurufen. Weitere Informationen finden Sie im [Host-Upgrade-Leitfaden](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/HOST-UPGRADES.md).

Informationen zu additiven PostgreSQL-Migrationen, die das Staging eines kompatiblen Rückkehr-Releases mit demselben SDK (`xec recovery-handlers`), die Verifizierung historischer Registry-Migrationsprogramme (`reviewRegistryCliRelease`) und die Koordination eines registrierten PostgreSQL-Data-Owners (`xec migrate-release`) erfordern, finden Sie unter [Geprüfte additive PostgreSQL-Migrationen](./migrations.md#reviewed-additive-postgres-migrations).

### Den nächsten Daemon-Start verifizieren {#verify-daemon-startup}

Vor einem kontrollierten Daemon-Upgrade vergleicht Omnitron das ausliefernde Inventar mit der Konfiguration, die ein frisch gestarteter Daemon von der Festplatte laden würde. Fehlende Anwendungen oder veraltete Release-Pfade lassen den Preflight fehlschlagen, bevor der Daemon gestoppt wird. Die tatsächliche Node-Programmdatei eines geforkten Daemons wird erfasst und für den kontrollierten Neustart wiederverwendet, ohne den globalen Node-Link des Hosts zu ändern. Systemd-Upgrades bewahren die Runtime-Bindung der erfassten Unit. Anwendungsspezifische Health-Checks müssen nach der Wiederherstellung bestanden werden.

Neue Nodes ohne Runtime verwenden standardmäßig Node 22.23.4. Bestehende Runtimes werden durch ein Deployment nicht global ersetzt. Prüfen Sie die Engine-Kompatibilität der Anwendung und verwenden Sie eine explizit abgegrenzte Runtime- oder Supervisor-Konfiguration, wenn Sie einen Host aktualisieren, auf dem weitere Software läuft.
