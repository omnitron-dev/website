---
id: "de/omnitron/releases"
slug: "/de/docs/omnitron/releases"
title: "Releases und Verifizierung"
description: "Aus fixierten Projekt- und Runtime-Commits bauen, Artefakte verifizieren, auf einem Stack attestieren und einen Wiederherstellungspfad vorhalten."
locale: "de"
canonicalId: "omnitron/releases"
canonicalSha256: "a9e2452d7b24d583"
---

# Releases und Verifizierung {#releases-and-verification}

`omnitron release` trennt das Bauen eines Artefakts von dessen Deployment. Ein Release
erfasst den **Projekt-Commit** und den **Omnitron-Commit**, die zum Bauen seiner
Anwendungen verwendet wurden. Der Build läuft in sauberen Klonen und speichert seine Gates, Artefakte
und das Manifest.

## Lokale SDK-Entwicklung und Registry-Deployments {#local-sdk-development-and-registry-deployments}

[Konfigurieren Sie die Registry](../getting-started/package-registry.md#project) für Ihren Workspace. Geben Sie dem Build-Runner einen separaten Lesezugang. Stellen Sie sicher, dass die fixierten Versionen verfügbar sind, bevor Sie ein Release erstellen.

Committen Sie exakte Plattformversionen in Ihrem pnpm-Katalog und das resultierende
Registry-Lockfile. Bei einem lokalen Framework-Checkout bereitet `omnitron sdk init` einen kleinen
pnpm-Hook für das Consumer-Repository vor. Committen Sie diesen Hook und das aktualisierte Lockfile.
Stoppen Sie Anwendungen im Arbeitsbaum, bevor Sie deren installierte Abhängigkeiten wechseln.
Aus dem Consumer-Workspace heraus:

```sh
omnitron sdk dev /work/framework --stack dev
```

Der Befehl baut die ausgewählten Pakete und überprüft deren physische Auflösung
über Workspace-Importer hinweg. Ein privates Profil unter `.omnitron/dev-sdk` stellt
die lokalen Overrides und das pnpm-Lock für normale Installationen, Testbefehle und IDEs bereit.
Lassen Sie den Befehl laufen, während Sie die Plattform bearbeiten. Er überwacht Quellcodeänderungen,
wartet auf erfolgreiche Builds und aktualisiert anschließend betroffene laufende Anwendungen, deren
Watch-Policy im benannten lokalen Stack aktiviert ist. Ein Vite-Frontend kann die
gebauten Module der ausgewählten Pakete über seinen normalen HMR-Pfad ausliefern. Lassen Sie `--stack` weg,
um das Neuladen der Anwendung selbst zu steuern. Verwenden Sie `--no-watch`, um das Profil
separat zu installieren. Setzen Sie die Ausführung mit `omnitron sdk dev --stack dev` fort. Die gespeicherte Auswahl bleibt erhalten,
aber der Watcher ist ein Vordergrundprozess: Er endet, sobald dieser Befehl beendet wird.

Eine Änderung der Auswahl sichert zunächst die aktuelle Abhängigkeitsinstallation und
Build-Ausgaben in `OMNITRON_DEV_CACHE`. Diese Wiederherstellungskopie ist von
Anwendungsdatenbank-Backups getrennt: Sie ermöglicht es `sdk recover`, exakt die
vorherigen SDK-Bytes ohne erneuten Build oder eine weitere Abhängigkeitsauflösung wiederherzustellen. Legen Sie den
Cache auf ein Entwicklungsvolumen mit ausreichend Speicherplatz für die gemeldeten gesicherten Bytes.
Ein expliziter einmaliger Rebuild oder ein geprüfter Start behält ebenfalls eine Wiederherstellungskopie bei,
wenn die Auswahl bereits aktiv ist. Ein Turbo-Cache-Treffer kann dennoch Dateien
im Ausgabeverzeichnis ersetzen.

Ab Omnitron 0.4.13 nennt jede SDK-Fortschrittszeile die nächste Phase und
gibt die Dauer der abgeschlossenen Phase zusammen mit der gesamten verstrichenen Zeit an.
Die Inventarisierung misst die ausgewählten Dateien. Die Sicherung kopiert sie und prüft die
Kopien. Die Verifizierung prüft die Originaldateien erneut und speichert den Wiederherstellungsnachweis.
Die gemeldete MiB-Zahl umfasst Abhängigkeiten und generierte Ausgaben.

Dateilesevorgänge, Eingabeprüfungen und unabhängige Kopien laufen mit begrenzter Nebenläufigkeit.
Der Nachweis erfasst Inhalt, Berechtigungen und symbolische Links in deterministischer Reihenfolge.
Falls das Kopieren fehlschlägt, beenden alle aktiven Schreibprozesse ihre Arbeit, bevor das private Staging-Verzeichnis
entfernt wird. Die Wiederherstellung lehnt fremde
Bearbeitungen oder einen unterbrochenen Schreibvorgang ab, dessen Eigentümerschaft nicht festgestellt werden kann. Stoppen Sie Quellcode-Consumer
vor der Wiederherstellung; ein Timeout ist kein Beweis dafür, dass ein alter Schreibprozess gestoppt wurde.

Für einen absichtlich gestoppten Arbeitsbaum-Stack bestätigen Sie zunächst, dass beim letzten
Stopp die Infrastruktur beibehalten wurde. Holen Sie ein neues Start-Review für diesen gestoppten
Zustand ein und übergeben Sie dessen Digest dann an den SDK-Watcher:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Der Watcher baut das SDK und fordert einen Start für diesen Stopp an. Die ersten
bestätigten Anwendungsgenerationen legen die SDK-Quittungen fest. Wenn die Antwort
verloren geht, prüfen Sie den gemeldeten Zustand, bevor Sie es erneut versuchen. Anwendungen, die
ihr eigenes HMR verwalten (`watch: false`), werden separat gemeldet. Fügen Sie `--no-watch` für
einen einzelnen geprüften Start hinzu.

`omnitron --json sdk status` meldet die aktive Quelle und die Anzahl verifizierter Importe.
Fügen Sie `--stack dev` hinzu, um bestehende Quittungen gegen die aktuellen
Generationen des Owners zu prüfen.
Nachdem Sie die Anwendungen gestoppt haben, die das Dev-SDK verwenden, wählen Sie den Befehl, der zur Distribution im Projekt-Lockfile passt.

| Projektdistribution | Rückkehr aus der Entwicklung | Verifizierung |
| --- | --- | --- |
| npm-Pakete | `omnitron sdk registry` | Installierte Versionen und SHA-512 stimmen mit dem eingefrorenen Registry-Lockfile überein. |
| Committete SDK-Archive | `omnitron sdk vendored` | Archiv-Git-Blobs, Lockfile-Hashes, installierte Paketdateien und transitive Framework-Abhängigkeiten stimmen überein. |

Setzen Sie `omnitron.release.frameworkInput` im Root-Paketmanifest auf `"registry"` oder `"vendored"`, um diese Eingabe für Release-Builds vorzuschreiben. Geben Sie für ein Vendored-Release die vollständige Framework-Revision mit `--omni-commit` sowie das Quell-Repository zur Reproduktion an. Der Builder prüft die Archive, bevor er das Projekt installiert. Verwenden Sie `omnitron sdk recover`, wenn ein Distributionswechsel unterbrochen wurde.

## Ein Artefakt neu bauen {#rebuilding-an-artifact}

Ein gezielter Build löst dieselben Stack-Namen auf wie der Daemon. Er liest
`omnitron.stacks.json` aus dem registrierten Verzeichnis im sauberen Checkout
und wendet anschließend Deklarationen aus der Ecosystem-Datei an, wobei diese bei Namenskollisionen Vorrang haben. Artefaktauswahl, Datenbankmigrationsprogramme und statische Gateway-Dateien
verwenden diese aufgelöste Zuordnung. Eine ungültige Stack-Datei stoppt den Build.

Registrieren Sie das Verzeichnis, das die Ecosystem-Konfiguration enthält. Der Builder
klont das gesamte Repository am ausgewählten Commit und liest diese Konfiguration
von ihrem registrierten Pfad. Von dort ausgehend sucht er das nächstgelegene committete
`pnpm-lock.yaml` bis hinauf zum Repository-Stammverzeichnis. Das Verzeichnis dieses Lockfiles ist für
Abhängigkeitsinstallation, Workspace-Builds und Gates zuständig. Eine verschachtelte Konfiguration kann
das Monorepo-Lockfile mitnutzen. Das Manifest erfasst seinen relativen Pfad in
`project.directory`.

Deklarieren Sie `@omnitron-dev/titan` als Runtime-Abhängigkeit jeder Bootstrap-Anwendung.
Während der Paketierung löst der Builder den öffentlichen Einstiegspunkt
innerhalb des installierten Anwendungsgraphen auf. Eine Titan-Abhängigkeit, die nur über einen
übergeordneten Workspace bereitgestellt wird, lässt diese Prüfung fehlschlagen, bevor ein Archiv geschrieben wird.

Bauen Sie aus sauberen Projekt- und Framework-Commits mit den eingecheckten Lockfiles und
ihrem fixierten Paketmanager. Der Build-Zeitstempel in einem sauberen Framework-Paket ist
die Commit-Zeit; der Release-Datensatz hält fest, wann der Build tatsächlich lief. Ein Quellcode-Export
ohne Git-Metadaten kann `SOURCE_DATE_EPOCH` in ganzen Unix-Sekunden
für den Build-Zeitstempel liefern. CI vergleicht den SHA-256-Hash zweier unabhängig kompilierter und
gepackter Archive und verifiziert, dass eine Änderung von Dateiinhalten oder Ausführungsrechten
den Hash verändert.

Gleiche Archiv-Hashes identifizieren ausgelieferte Bytes. Sie identifizieren für sich allein noch keinen
laufenden Prozess und beweisen nicht, dass native Abhängigkeiten, die für macOS gebaut wurden, auf
Linux laufen. Verwenden Sie die Startquittung und die Runtime des Zielsystems, wenn Sie einen Stack prüfen.

### Build-Speicher wählen {#choose-build-storage}

Der native Builder, der Release-Katalog, die Artefaktinspektion und die Bereinigung verwenden dasselbe
`OMNITRON_RELEASES_DIR`. Ohne diese Variable liegen Releases in
`$OMNITRON_HOME/releases` (Standard: `~/.omnitron/releases`). Setzen Sie diese Variable in
der Umgebung sowohl des Controllers als auch der CLI, um Quellcode-Checkouts,
installierte Build-Abhängigkeiten, Protokolle und Artefakte auf einem dedizierten Datenträger abzulegen.

Erstellen Sie die Verzeichnisse zuerst auf einem eingehängten Build-Datenträger. Zum Beispiel:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Das Release-Verzeichnis muss absolut sein und bereits existieren. Ein nicht verfügbarer Datenträger
lässt den Vorgang fehlschlagen; Omnitron erstellt keinen Ersatz-Einhängepunkt und weicht nicht
auf den Systemdatenträger aus. Temporäre Build-Ausgaben verwenden ein eindeutiges privates Verzeichnis
unter dem temporären Stammverzeichnis des Betriebssystems (`TMPDIR` unter macOS/Linux, `TEMP`/`TMP` unter Windows).
Jeder Kindprozess erhält dieses private Verzeichnis; regulärer Abschluss, Fehlschlag und
Abbruch entfernen es. Ein abruptes Beenden des Build-Prozesses kann
temporäre Daten zurücklassen. Halten Sie den Pfad zum temporären Stammverzeichnis kurz, wenn Tests Unix-Sockets
erstellen. `--keep-source` behält Quellcode-Checkouts bei, jedoch keine temporären Dateien.

Die Speicherauswahl gehört zum Host. Umgebungsvariablen-Overrides pro Build können
diese Pfade nicht ändern. Eine Änderung des Verzeichnisses migriert keinen bestehenden Katalog:
Bewahren Sie dessen Artefakte und Registrierungen auf und stimmen Sie jede Verlagerung mit
aktiven Builds und Deployments ab. Ein laufender Controller muss dieselbe
Einstellung über seine normale, geprüfte Aktivierung erhalten.

### Eine separate Arbeitskopie qualifizieren {#qualify-a-separate-working-copy}

Installieren Sie Abhängigkeiten in jedem Checkout mit dem Node-Ziel und der pnpm-Version,
die vom Projekt fixiert sind. Behalten Sie `verifyDepsBeforeRun: error` bei. Ein Symlink auf das gesamte
`node_modules` eines anderen Checkouts verwendet auch den Workspace-Zustand und die Links dieses Checkouts weiter;
übereinstimmende Lockfiles allein machen es nicht zur Installation dieses Checkouts.
Teilen Sie stattdessen den [inhaltsadressierbaren Store](https://pnpm.io/symlinked-node-modules-structure) des Paketmanagers.
Führen Sie auf einem frischen Checkout die deklarierten Prüfungen des Projekts normal aus:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Verwenden Sie `--offline` für die Installation, wenn der Store bereits jedes erforderliche
Paket enthält. Ein fehlendes Paket ist eine fehlgeschlagene Voraussetzung. Lassen Sie das Lockfile, die
Archiv-Integritätsprüfungen und erlaubte Build-Skripte unverändert. Das direkte Ausführen einer zugrunde liegenden Test-Binärdatei
kann bei der Fehlerdiagnose helfen, beweist aber nicht, dass der normale
Paketmanager-Einstiegspunkt erfolgreich durchlaufen wurde. Native Abhängigkeiten müssen zum ausgewählten
Node, Betriebssystem und zur Architektur passen.

Prüfungen der Arbeitskopie decken die während dieses Laufs vorhandenen Dateien ab. Für ein Release
committen Sie den vorgesehenen Quellcode und verwenden den vorhandenen Builder. Er erstellt frische Klone,
installiert aus dem eingefrorenen Lockfile und erfasst die deklarierten Gates und Artefakte.
Für gevendorte Framework-Archive geben Sie deren vollständige Quellcode-Revision und ein lokales
Repository an, das sie enthält; der Builder reproduziert und verifiziert deren Bytes.
Die Reproduktion führt das deklarierte `pnpm run build` des Frameworks aus, einschließlich aller
unterstützenden Generierungs- und Deklarationsschritte, mit deaktivierten Turbo-Cache-Lesezugriffen. Sie
ersetzt dies nicht durch eine Teilliste von Tasks. Das Ergebnis muss mit dem SHA-512 jedes committeten
Archivs übereinstimmen, bevor die Anwendungsinstallation oder Gates laufen.
Ein lokales Git-Repository ist eine unterstützte Quelle und erfordert keinen Push.

Aktuelle SDK-Paket-Builds lösen den Compiler aus dem Workspace-Lockfile auf. Für
ein historisches SDK halten Sie die von dieser Revision benötigten Build-Werkzeuge im `PATH` des isolierten
Builders bereit. Wenn dessen Build-Skripte `npx` aufrufen, schließen Sie die mit der fixierten Node.js-Distribution
gebündelte npm-CLI ein. Führen Sie den deklarierten Build des Pakets im
selben Image, mit demselben `PATH` und derselben Netzwerkrichtlinie aus, bevor Sie das vollständige
Release qualifizieren. Die Quittung für den vollständigen Build identifiziert die resultierenden Artefakte.

Ein isoliertes Controller-Verzeichnis hält Qualifizierungsregistrierungen und -ausgaben aus
der Registrierung eines laufenden Controllers heraus. Erstellen Sie ein neues Verzeichnis für den Versuch,
lassen Sie dessen Daemon gestoppt und verwenden Sie dasselbe Verzeichnis für beide Befehle:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registrieren Sie das Verzeichnis, das `omnitron.config.ts` enthält; es kann in einem
Monorepo verschachtelt sein. Deklarieren Sie Gates über `omnitron.release.gates` in der
`package.json` des Workspace oder über dessen bestehendes `scripts/gates.mjs`, niemals über beides. Ohne eines von beiden
erfasst das Manifest `not-run`; ein Artefakt ist kein Beleg dafür, dass Tests bestanden wurden.
`OMNITRON_HOME` isoliert den Controller-Zustand, nicht aber Testdatenbanken, Anwendungsports
oder externe Dienste. Konfigurieren Sie diese separat für die Prüfungen des Projekts.

### Auflösungssemantik des Paketmanagers beibehalten {#keep-package-manager-resolution-semantics}

Ein geprüftes Release bewahrt den Produktions-Abhängigkeitsgraphen, der aus seiner
eingefrorenen Lockdatei installiert wurde. Die Build-Wiederverwendung hasht die effektiven pnpm-Override-Regeln,
deren Reihenfolge sowie die Inhalte lokaler Override-Archive. Versionsqualifizierte Dateien, Aliase,
Parent-spezifische Selektoren und das Entfernen von Abhängigkeiten fließen daher in
dieselbe Build-Identität ein, ohne in die Regeln eines anderen Paketmanagers konvertiert zu werden.
Das Ändern von Archiv-Bytes unter demselben Pfad macht die Wiederverwendung ungültig; ein identischer Checkout
unter einem anderen temporären Pfad hingegen nicht. Lokale Override-Archive müssen innerhalb des
ausgewählten Workspace verbleiben und ihre verifizierten Bytes beibehalten.

Ein mit npm installierbares Quell-Bundle ist ein anderes Ausgabeformat. Seine unterstützten Override-Formen
sind enger gefasst. Insbesondere zielt `parent>child` in pnpm auf eine direkte
Unterabhängigkeit ab, während ein verschachteltes npm-Override auch tiefere Nachkommen betrifft. Omnitron
lehnt eine nicht unterstützte Konvertierung ab, anstatt deren Wirkung auszuweiten.
Versionsqualifizierte lokale Archive erfordern ebenfalls den Pfad des geprüften Releases:

```bash
omnitron release build <project>
```

Dies paketiert den verifizierten installierten Graphen für das ausgewählte Ziel. Es lockert weder
Quell-, Lockdatei-, Archiv- noch Runtime-Zulassungsprüfungen. Siehe die native
[pnpm-Override-Semantik](https://pnpm.io/settings/dependency-resolution#overrides)
und die [npm-Bundle-Override-Semantik](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Repository-Identität von Zugangsdaten trennen {#keep-repository-identity-separate-from-credentials}

Repository-Adressen werden in der CLI, in der Console und in exportierten Manifesten zu öffentlicher Build-Provenienz.
Verwenden Sie für die Authentifizierung einen Git Credential Helper oder einen SSH-Agenten. Release-Builds
lehnen Remote-URLs, die HTTP-Benutzerinformationen, Passwörter, Abfrageparameter
oder Fragmente enthalten, bereits vor dem Klonen oder Aufzeichnen dieser Adressen ab. Reguläre
SSH-Benutzernamen und lokale Repository-Pfade bleiben weiterhin unterstützt.

Ein vorhandenes unsicheres oder fehlerhaftes Manifest wird als **invalid manifest** („ungültiges Manifest“)
mit einem sicheren Ablehnungsgrund gemeldet; es wird nicht als unfertiger Build dargestellt. Der
Katalog hält dessen Rohmetadaten einschließlich eingebetteter Producer-Manifeste zurück.
Die Zulassungsprüfung kontrolliert dieselben Identitäten, ohne ihre festgelegten Bytes zu verändern. Stellen Sie
ein verifiziertes Originalmanifest wieder her oder erstellen Sie ein neues Release mit einem Remote ohne Zugangsdaten;
das Bearbeiten eines ausgewählten Manifests macht dessen Digest ungültig.

### Unabhängige Projektvorgänge {#independent-project-operations}

Ein Projektteam kann einen Controller-Build über die CLI oder unter **Releases → Build** in der Console einreichen. Beide übermitteln an denselben Netron-Dienst. Die zurückgegebene Job-ID identifiziert den Vorgang clientübergreifend. Wenn Sie den Client schließen, verbleibt der Job unter der Aufsicht des Controllers.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Führen Sie `omnitron --json release preflight` aus, um installierte Tools, Build-Slots und die Veröffentlichungsunterstützung zu prüfen. Der Build-Dialog der Console liest dieselben Fähigkeiten aus und berücksichtigt ältere Controller mit nur einem exklusiven Builder. Verschiedene Projekte können gleichzeitig bauen. Eine doppelte Einreichung wird unter Angabe der bestehenden Job-ID abgelehnt. Verwenden Sie diese ID, um den Job zu verfolgen oder abzubrechen. Standardmäßig startet der Controller bis zu zwei Builds gleichzeitig oder einen auf einem Einzel-CPU-Builder. Setzen Sie `releaseBuildConcurrency` in der Instanzkonfiguration passend zur CPU-, Arbeitsspeicher-, Festplatten- und Testdienst-Kapazität. Weitere Projekte warten in der Reihenfolge ihrer Einreichung. Das Abbrechen eines eingereihten Jobs entfernt ihn vor der Installation oder Ausführung. Jeder laufende Job verfügt über ein eigenes Quellverzeichnis, eigene Logs, eigene Prozessgruppen und ein eigenes Abbruchsignal.

Eingereihte und laufende Jobs erscheinen in der Ansicht **Releases** des Projekts. Der globale Workspace zeigt aktive Jobs projektübergreifend an. Operatoren können einen einzelnen Job abbrechen. Betrachter können seinen Fortschritt einsehen. Umgebungs-Overrides erfordern Administratorzugriff. Der Job-Verlauf speichert Umgebungsnamen und lässt deren Werte aus. Nach einem Neustart des Controllers stellt ein abschließendes Manifest das Ergebnis wieder her. Ein unvollständiger Job wird als unterbrochen gekennzeichnet und steht zur Prüfung bereit. Verwenden Sie eine neue Einreichung, um ihn erneut auszuführen.

#### Qualifiziertes Release bereitstellen {#deploy-a-qualified-release}

Bauen Sie auf einem Rechner, der dem Ausführungsziel entspricht, einschließlich Node-Executable, ABI und libc. Der Vordergrund-Einstiegspunkt `release build` unterstützt isolierte CI-Builder ohne laufenden Controller. Ein konfigurierter, gemeinsam genutzter S3-kompatibler Release-Store überträgt qualifizierte Releases zwischen einem Builder und einem Controller. Der Index wird erst veröffentlicht, nachdem alle Bytes eingetroffen sind. Aktuelle Schreiber adressieren jede Nutzlast über SHA-256 und schreiben einen Index im Format 2 mittels eines bedingten S3-PUT. Gleichzeitige Publisher mit unterschiedlichen Builds unter derselben ID können die gewinnende Nutzlast nicht überschreiben. Gleichzeitige Messungen desselben Builds werden mit dem aktuellen Index zusammengeführt. Leser verifizieren jede Nutzlast und das Manifest, bevor sie das Release installieren.

Aktualisieren Sie die Controller, die in einen gemeinsamen Store veröffentlichen oder daraus abrufen, bevor Sie Schreibvorgänge im Format 2 aktivieren. Aktuelle Leser akzeptieren auch Format 1. Ein unveränderter Legacy-Index bleibt im Format 1. Das Aktualisieren seines Inhalts oder das Ausführen einer Reparatur veröffentlicht einen verifizierten Snapshot im Format 2. Bereits installierte Anwendungen verwenden ihre lokale Auswahl. Der S3-Endpunkt muss bedingte PUTs und starke ETags unterstützen.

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

**Releases → Build a release** bietet **Publish verified build to shared store** an, wenn der Controller ein konfiguriertes Ziel meldet. Beide Clients reichen denselben Job ein. Die Veröffentlichung beginnt, nachdem alle Gates bestanden wurden und die angeforderten Artefakte gebaut sind. Die Abschlussquittung enthält den SHA-256-Hash des Index. Falls ein Controller die Antwort verliert, prüfen Sie den Job und verwenden Sie `release push <id>`, um den abgeschlossenen Build abzugleichen. Ein isolierter Builder kann weiterhin einen Build im Vordergrund ausführen und sein geprüftes Verzeichnis mit `release push` von einem konfigurierten Rechner aus veröffentlichen.

**Releases → Deploy** und der Release-Dialog des Stacks akzeptieren eine Katalogauswahl oder eine exakte Release-ID. Die initiale Prüfung erfolgt schreibgeschützt. **Fetch and verify** überträgt ein fehlendes Release in den Controller-Katalog und wiederholt die Ziel-Zulassungsprüfung. Die Vorbereitung stellt zudem die installierten Archive für einen lokalen Stack bereit (Staging). Operatoren verschiedener Stacks, die dasselbe fehlende Release anfordern, teilen sich den Download. Ein unvollständiges lokales Verzeichnis bleibt für die Untersuchung erhalten. Ein explizites `stack start --release` kann selbst aus dem konfigurierten Store abrufen. Die automatische Wiederaufnahme verwendet die installierte Auswahl.

Während eines Starts zeigen die interaktive CLI und die Console laufende Node- und Anwendungsbeobachtungen für das ausgewählte Projekt, den Stack und das Release an. Der Dialog kann den Stack öffnen, während die Ausführung fortgesetzt wird. Eine abgeschlossene Übertragung oder ein nicht verfügbarer Fortschritts-Feed schließt den Start nicht ab. Prüfen Sie nach dem Deployment die Startquittungen und die Anwendungsbereitschaft. Ein Rollback verwendet das vorherige verifizierte Release über dieselben Zulassungs- und Startvorgänge. Prüfen Sie die Datenbankkompatibilität und bewahren Sie einen Stack-spezifischen Wiederherstellungspunkt auf, wenn eine Migration persistierte Daten ändert.

Build-Slots und Deployment-Leases schützen unterschiedliche Ressourcen. Auf disjunkten Nodes werden Projekte unabhängig voneinander bereitgestellt. Unveränderliche Deployments warten bis zu fünf Minuten auf einen identifizierten Schreiber auf einem gemeinsam genutzten Node. Setzen Sie `settings.deploymentLeaseWaitSeconds` in der Stack-Deklaration auf einen Wert von 0 bis 1800. Null meldet Konflikte sofort. `stack progress` und die Deployment-Ansicht der Console zeigen den belegten Node und den Stack an, der ihn hält. Andere erworbene Nodes werden während des Wartens freigegeben. Nach einem Konflikt geht der ersten Änderung eine erneute Zulassungsprüfung voraus. Ein ungelöster Remote-Befehl erfordert eine Überprüfung. Alle Ziel-Nodes müssen erreichbar sein, um ihre Leases für ein unveränderliches Deployment zu erwerben.

Das Design der Control Plane beschreibt die Eigentumsgrenzen und Fehlerszenarien für gemeinsam genutzte Hosts. [Audit und Design für projektübergreifende Deployments](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Migrations-Provenienz prüfen {#inspect-migration-provenance}

Ein Anwendungsartefakt erfasst sein zugehöriges Git-Paket in
`artifacts[].packageSource`. Die Map `migrations` identifiziert verfolgte Migrationsdateien;
`migrationPrograms` identifiziert die explizit deklarierten Einstiegsmodule,
einschließlich Registries, deren Dateinamen kein `migrations` enthalten.

Jeder deklarierte Eintrag erfasst den Quellpfad, den Git-Blob und den SHA-256-Hash sowie den
kompilierten Pfad und den SHA-256-Hash aus der tatsächlich gepackten Closure. Der Builder verwendet
dieselbe Datenbank-Eigentümerschaft und dieselben Stack-Overrides wie beim Deployment. Mit `--for <stack>`
erfasst er die Deklarationen dieses Stacks. Ohne ausgewählten Stack kombiniert er die
konfigurierten Stacks und lehnt widersprüchliche Bindungen ab. Er verifiziert physische Dateien
und committete Quell-Bytes, ohne Anwendungs- oder Migrationscode auszuführen.

Die Programm-Provenienz beweist weder, welche Migrationen in einer Datenbank ausgeführt wurden, noch
inventarisiert sie jede importierte Quelldatei. Eine Registry kann sich beim Hinzufügen einer
Migration ändern; ihr Fingerabdruck ist von der unveränderlichen Migrationsdatei-Map getrennt.
Der gemeinsame Kysera-Runner bleibt dafür verantwortlich, angewendete Migrationsinhalte
mit dem Datenbankverlauf abzugleichen. Importierte Anwendungen behalten die Aufzeichnungen des
Producers bei. Fehlende Aufzeichnungen in einem älteren Artefakt bedeuten **unbekannt** (**unknown**), und eine leere
Migrationsdatei-Map beweist nicht das Fehlen von Migrationsprogrammen.

### Ein Archiv prüfen, ohne es auszuführen {#inspect-an-archive-without-running-it}

Verwenden Sie den öffentlichen Einstiegspunkt `@omnitron-dev/omnitron/release-archive`, wenn Tooling
kompilierte Module, native Binärdateien oder statische Assets offline untersuchen muss:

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
vom untersuchten Store. Das Ergebnis enthält das Consumer-Artefakt, dessen ursprünglichen
Producer und das Ziel, die verifizierte Closure sowie Größe und SHA-256-Hash jeder angeforderten Datei.
Der Standard-Store kann über `releasesRoot` überschrieben werden.

Die Inspektion verwendet das Laden des Releases, die begrenzte Extraktion und die vollständige
Closure-Verifizierung erneut. Sie akzeptiert ein Ziel, das sich vom Inspektionsrechner unterscheidet, und
importiert niemals Anwendungscode, startet keinen Owner und zeichnet keine Installation auf.
Angeforderte Dateien müssen physische reguläre Mitglieder sein. Das Hashing erfolgt per Streaming;
`includeContents` aktiviert optional Inhalte bis zu maximal 4 MiB pro Datei und 16 MiB pro Anfrage.
Zusätzlich zum Start-Einstiegspunkt können bis zu 64 Dateien angefordert werden. Private
temporäre Arbeitskopien werden sowohl bei Erfolg als auch bei Fehlschlag entfernt. Die bestehenden
Ressourcenbegrenzungen des Verzeichnistree-Prüfers gelten weiterhin.

Dies weist die Integrität gegenüber dem vertrauenswürdigen Manifest nach – nicht jedoch Deployment-Berechtigungen,
bestandene Release-Gates, das Anwendungsverhalten oder die Migrationssicherheit. Ein Legacy-Archiv
ohne aufgezeichneten kompilierten Start-Einstiegspunkt, ohne Closure oder ohne Ziel wird abgelehnt. Der gemeinsame
Loader verifiziert alle Archive im ausgewählten Release, sodass ein fehlendes oder beschädigtes
Geschwister-Artefakt die Inspektion ebenfalls ablehnt.

### Ausführungsziel abgleichen {#match-the-execution-target}

Ein geprüftes Anwendungsarchiv enthält seinen kompilierten Code, Produktionsabhängigkeiten,
installierte optionale Pakete sowie aufgelöste Peer-Abhängigkeiten. Erstellen Sie es mit dem Zielbetriebssystem,
der Zielarchitektur, dem Node-Binary und der libc. `omnitron release show <release>` und
**Releases → Built with** zeigen das Ziel an. Ältere Manifeste zeigen *Target not
recorded* an. Die JSON-Ausgabe enthält außerdem den Digest des Node-Executables.

Die Anwendung besitzt ihr vollständiges SDK und ihren Bootstrap-Adapter selbst. Sowohl die lokale als auch die
Remote-Installation bewahren denselben archivierten Abhängigkeitsgraphen: Paket-Bytes, Peers,
optionale Abhängigkeiten und Modulidentitäten bleiben genau diejenigen, die durch den Build zugelassen wurden.
Ein unabhängig aktualisierter Owner stellt die Prozessüberwachung und das exakte Node-Executable
bereit; er ersetzt nicht die Titan- oder Omnitron-Pakete der Anwendung.
Der SDK-Commit der Anwendung und der Owner-Commit sind getrennte Identitäten und dürfen voneinander abweichen.

Beide Pfade verwenden dieselbe begrenzte Archiv-Extraktion und Closure-Verifizierung.
Vor der Ausführung prüfen sie Archiv-Digest und -Größe, den kompilierten Start-Einstiegspunkt,
den privaten Paketgraphen, die vollständige Payload, das Ziel und die zulässigen Node-Optionen. Die geprüfte
Auslieferung läuft offline ab, ohne Abhängigkeiten zu installieren oder den Graphen neu zu binden.
Bei einer Abweichung wird der Vorgang unter Angabe der Ursache abgelehnt; erstellen Sie den Build für das erforderliche Ziel neu
oder korrigieren Sie die deklarierte Eingabe, anstatt ein installiertes Archiv zu verändern.

Remote-Zulassung und geprüfte Auslieferung nutzen dieselbe authentifizierte native Owner-Probe.
Sie verifiziert den registrierten Supervisor, den laufenden Prozess, die versiegelte Runtime sowie das
private residente Netron-Ausführungsprotokoll 1. Die Probe ermittelt das Ziel mit
dem tatsächlichen Node-Executable des Owners, unabhängig vom Controller und der SSH-Login-Shell.
Die Zulassung vergleicht Plattform, Architektur, Node-Version, native ABI,
Executable-SHA-256 und libc gegen den Erzeuger jedes Artefakts. Ein übereinstimmender Framework-Commit
kann diesen Nachweis nicht ersetzen; unterschiedliche Framework-Commits sind zulässig.

Das empfangende Backend stellt den Extraktor aus seiner attestierten Runtime bereit; der
Owner liefert das Execution-Binding. Owner-ID, PID und Controller-Epoche werden
vor Auslieferung, Registrierung und Start geprüft.
Ein unbekanntes Protokoll, ein gekoppelter Daemon oder eine geänderte Berechtigung lehnen den Vorgang ab.
Diese Prüfungen wahren die bestehenden Rollen- und Recipient-Fencing-Anforderungen;
sie bilden keine knotenübergreifende Transaktion. Ein älterer Owner kann das eigene
kompatible SDK seiner Anwendung ausführen, ohne neuere Launch-Receipt-Funktionen zu beanspruchen.

Die optionale Einstellung `NODE_OPTIONS=--max-old-space-size=<MiB>` muss mit dem
im Archiv aufgezeichneten Wert übereinstimmen. Zusätzliche Modulpfade, Loader und Preloads können nicht
attestiert werden. Nach dem Start verifiziert der Owner den Anwendungseinstiegspunkt, die Runtime und
den installierten Dateibaum. Das Launch-Receipt ermöglicht es CLI und Console, den Auslieferungsverlauf
von dem Release zu unterscheiden, das ein Prozess tatsächlich ausführt.

### Remote-Start nach verlorener Antwort interpretieren {#remote-start-evidence}

Eine unterbrochene Verbindung lässt zwei getrennte Fragen offen: Hat der empfangende Knoten die Anwendung gestartet? Kann der Controller bestätigen, welches Release läuft? Prüfen Sie das Launch-Receipt des Empfängers, die Anzahl der aktiven Anwendungen und den Anwendungszustand, bevor Sie einen Start wiederholen.

**Verfügbar ab 0.4.16.** Der Controller kann nach dem Verlust einer SSH-Antwort die bereichsbezogene Diagnose des Empfängers auslesen. Er unterscheidet zwischen einem ausstehenden Ergebnis, einem Timeout, einer verlorenen Daemon-Verbindung und einer geänderten Konfiguration. Ein Teilstart kann die Anzahl der aktiven Anwendungen enthalten. Die rohe CLI-Ausgabe verbleibt auf dem empfangenden Knoten. [Implementierung](https://github.com/omnitron-dev/omni/commit/bc75156d7ab224a21a0b126370b38d207a3a7e07)

In derselben Quellrevision kann das Provisioning bis zu zwei Minuten warten, wenn die einzigen noch nicht abgeschlossenen Prüfungen die ersten Docker-Health-Probes sind. Es prüft vor der Anwendungsinstallation dieselben Container-Identitäten und das vollständige Provisioning-Ergebnis. [Provisioning-Änderung](https://github.com/omnitron-dev/omni/commit/f7966e3b)

### Lokalen Stack fixieren {#pin-a-local-stack}

Ein lokaler Stack kann seinen Anwendungscode getrennt vom Entwickler-Checkout halten.
Sein ausgewähltes Release bestimmt das Archiv und das Manifest, die für künftige Starts verwendet werden.
Die Konfiguration des registrierten Projekts liefert weiterhin die Arbeitsverzeichnisse,
die Umgebung, die Datenpfade und die Infrastruktur. Ein Stack, für den noch nie
ein Release ausgewählt wurde, startet weiterhin aus seinem Working Tree.

Die Zulassung vergleicht die Quelleingaben der Konfiguration mit dem Release-Commit.
Relative Importe dürfen auf benachbarte Konfigurationen oder gemeinsam genutzte Dateien an beliebiger Stelle im
selben Repository verweisen; diese Dateien sowie ausgelieferte Konfigurationsverzeichnisse fließen
in die Prüfung ein. Ein verwendeter symbolischer Link und sein aufgelöstes Ziel werden beide einbezogen:
Das alleinige Ändern des Links kann nicht stillschweigend eine andere Konfiguration mit aktuell
identischen Bytes auswählen. Jeder verwendete Link muss getrackt sein, einschließlich Links in Verzeichnispfaden;
sein aufgelöstes Ziel muss innerhalb desselben Repositories bleiben und darf keine ignorierte
Quelleingabe sein. Dieselben Regeln gelten für Links, die von ausgelieferten Konfigurationsdateien genutzt werden.
Nicht getrackte oder ausbrechende Links, ignorierte Ziele, importierter Code außerhalb des Repositories
sowie Quellen innerhalb eines Git-Submoduls ohne eigenes verifiziertes Binding führen zur Ablehnung der Zulassung.

Ein Fehler bei der Eingabe-Inventarisierung stoppt die Vorbereitung; er verkleinert nicht stillschweigend die Menge der
geprüften Dateien. Gewöhnliche ignorierte Runtime-Dateien, etwa maschinenlokale Secrets, die explizit
durch die Konfiguration eingelesen werden, bleiben Runtime-Eingaben, deren Bytes nicht gegen den Release-Commit
verifiziert werden. Diese Ausnahme macht weder ignorierten importierten Code noch
das ignorierte Ziel eines verwendeten Symlinks zulässig. Ein Source-Receipt attestiert nicht jede
externe Datei oder jeden externen Dienst, den vertrauenswürdiger Konfigurationscode lesen kann.

1. Erstellen Sie das Projekt-Release für das lokale Ausführungsziel. Jede Anwendung
   benötigt einen gepackten Einstiegspunkt und einen vollständigen Produktionsabhängigkeitsgraphen. Bootstrap-Apps
   müssen ihren eigenen kompatiblen Titan- und Omnitron-Adapter auflösen. Standardmäßig
   ist der gepackte Bootstrap `dist/bootstrap.js`. Setzen Sie `releaseEntry` der App,
   um eine andere kompilierte JavaScript-Datei innerhalb ihres Pakets auszuwählen.
2. Führen Sie `omnitron --json stack prepare-release <project> <stack> <release>` aus.
   Die Vorbereitung verifiziert die Archive und legt sie in einem privaten Verzeichnis ab.
   Sie kann ausgeführt werden, während der Stack Traffic bedient. Eine erfolgreiche Vorbereitung kann
   `prepared: true`, `ok: false`, `state: "requires-stop"` melden. Die Dateien
   sind bereit, aber aktive Anwendungen verwenden noch den bisherigen Code.
   Bei einem unabhängig betriebenen lokalen Stack bedeutet `declarations: "refresh-required"`,
   dass der Controller Deklarationen dieses konkreten Kandidaten benötigt, bevor
   er die Erhaltung prüfen kann. Ein Administrator führt
   `omnitron topology refresh <project> <stack> --release <release>` aus, während das
   aktuelle Deployment läuft. Prüfen Sie etwaige Erfassungsfehler pro Anwendung.
   Prüfen Sie die Zulassung erneut und führen Sie `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` aus, um die tatsächlichen Ressourcen zu überprüfen, bevor
   Sie den Stopp einplanen. Ein Placement, das einen Stopp erfordert, meldet weiterhin diesen Zustand.
3. Notieren Sie die aktuelle Auswahl aus `omnitron --json stack status <project> <stack>`
   und vereinbaren Sie ein Wartungsfenster für die Anwendung. Um Datenbanken und andere
   Stack-Container weiterlaufen zu lassen, prüfen Sie
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` und
   führen Sie denselben Modus anschließend mit `--review <digest>` aus. Dadurch werden die Anwendungen gestoppt,
   die automatische Wiederaufnahme deaktiviert sowie die Infrastruktur-Inhaberschaft und das
   ausgewählte Release beibehalten. Bestätigen Sie jedes Stop-Receipt, bevor Sie fortfahren. Lassen Sie
   `--keep-infrastructure` nur dann weg, wenn der geprüfte Plan das Entfernen von Containern vorsieht.
   Halten Sie das vorherige Release oder den Working Tree für eine Wiederherstellung verfügbar.
4. Führen Sie `omnitron stack start <project> <stack> --release <release>` aus. Verifizieren Sie
   die Einsatzbereitschaft der Anwendungen und quellspezifische Health-Checks. Ein einfacher nachfolgender
   Start, einschließlich einer Controller-Wiederherstellung, wählt dasselbe Manifest aus. Projekt-Reloads
   bewahren den physischen Release-Eintrag.

Der Controller speichert die ausgewählte ID und den Manifest-SHA-256 in SQLite. Der Owner
hält die Anwendungen im Fencing-Zustand, während sich ihre Definitionen ändern. Verliert der Owner
während des Wechsels eine Bestätigung, prüfen Sie den Stack, bevor Sie einen expliziten
Start zum Abschluss des Vorgangs absetzen. Geänderte oder fehlende Release-Inhalte blockieren den Start.

Prüfen Sie vor dem Testen der Controller-Crash-Recovery, dass
`execution.recovery.status` für die neue Generation `ready` meldet. Das Stoppen oder
Starten einer Anwendung macht das vorherige Zertifikat ungültig. Bei einem Absturz vor
dem nächsten Zertifikat bedient der residente Owner weiterhin seine Anwendungen, während
der Supervisor auf die Abstimmung wartet. Siehe [Wiederherstellung nach einem Backend-Absturz](./backend-handoff.md#recovery-after-a-backend-crash).

Für ein Rollback vergewissern Sie sich, dass die betroffenen Anwendungen gestoppt sind, und führen denselben
Startbefehl mit der vorherigen Release-ID aus. War die ursprüngliche Quelle der
Working Tree, verwenden Sie `omnitron stack start <project> <stack> --working-tree`.
Diese Wahl wirkt sich auf spätere Neustarts aus. Datenbankmigrationen, externe Schreibvorgänge und
Ereignisse, die während der Ausfallzeit eingetroffen sind, benötigen einen eigenen Kompatibilitäts- und Wiederherstellungsplan.
Ein Code-Rollback stellt diese Daten nicht wieder her.

Eine lokale Fixierung erfordert einen verbundenen, unabhängigen Execution-Owner unter macOS oder Linux
sowie den zum Build-Zeitpunkt aufgezeichneten Digest des Node-Executables. Eine Zuweisung im Besitz eines anderen Controllers
bezieht ihr Release von diesem Controller. Ein lokales Gateway, das ein veränderliches
statisches Verzeichnis aus dem Working Tree ausliefert, kann diese Release-Auswahl nicht nutzen. Eine Anwendung,
die auf ein Skript oder einen Symlink außerhalb des Archivs angewiesen ist, muss diese Abhängigkeit paketieren,
bevor sie fixiert werden kann.

### Anwendungen eines lokalen Stacks ändern {#changing-a-local-stacks-applications}

Verwenden Sie dieselbe Release-Vorbereitung, denselben geprüften Stopp und denselben expliziten Start, wenn ein lokaler Stack Anwendungen hinzufügt oder entfernt. Ein nicht gepinnter Development-Stack nutzt denselben Owner-Vertrag mit seiner registrierten Konfiguration. Der Owner muss `stoppedStackReconciliation@1` ankündigen. Der CLI-Befehl `stack prepare-release` und die Release-Admission in Console zeigen an, welche beibehaltenen Registrierungen stillgelegt werden. Ein älterer Owner meldet das erforderliche Owner-Upgrade, bevor sich das ausgewählte Release ändert.

1. Bewahren Sie die vorherige Konfiguration, das vorherige Release und den Datenwiederherstellungsplan auf. Bereiten Sie die neue Konfiguration und das neue Release vor, einschließlich vollständiger Producer-Archive für alle importierten Anwendungen. Der Script-Hash eines gemeinsam genutzten Workers allein pinnt nicht das von ihm importierte SDK.
2. Prüfen und vollziehen Sie einen Stopp des **gesamten alten Stacks**. Sein beibehaltenes Inventar umfasst auch Anwendungen, die bereits aus der Zielkonfiguration entfernt wurden. Verwenden Sie `--keep-infrastructure`, wenn seine Datenbanken und anderen Container erhalten bleiben müssen.
3. Starten Sie das neue Release explizit. Der Owner überprüft die exakten gestoppten Generationen, beendet veraltete Source-Watches, aktualisiert beibehaltene Definitionen und legt Registrierungen außerhalb des Zielgraphen still. Anschließend lässt er den regulären, nach Abhängigkeiten geordneten Start zu. Logs, Artefakte und Infrastruktur bleiben erhalten.
4. Überprüfen Sie das beobachtete Release und den Health-Status jeder Anwendung. Prüfen Sie nach einer Unterbrechung des Controllers den tatsächlichen Owner-Zustand und wiederholen Sie den ausgewählten Start explizit. Die Cold Recovery liest dieselbe SQLite-Auswahl. Boot-Vorgänge und automatische Wiederaufnahmen entfernen beibehaltene Anwendungen niemals selbstständig.

Für ein Rollback stoppen Sie den aktuellen Stack, stellen die vorherige Konfiguration wieder her und wählen explizit dessen vorheriges Release aus. Zuvor stillgelegte Registrierungen werden aus diesen ursprünglichen versiegelten Artefakten neu erstellt. Ein veralteter Plan, ein unbestätigtes Prozessende, eine unvollständige Operation oder ein fehlgeschlagener dauerhafter Schreibvorgang blockiert den Übergang; dies wird nicht als erfolgreiche Entfernung gewertet.

Ein separater Development-Stack kann dann HMR bereitstellen, während ein Shared-Services-Stack seinen versiegelten Producer-Graphen beibehält. Das Aufteilen eines bestehenden gemischten Stacks erfordert weiterhin einen geprüften Stopp aller Anwendungen, die zu diesem alten Stack gehören. Dies bietet keinen dauerhaften öffentlichen Stopp und keine Source-Auswahl pro Anwendung und macht einen Wechsel des gesamten Stacks nicht sicher, ohne die betroffenen Shared Services zu prüfen.

### Entwicklungsmodus und ein ausgewähltes Release {#development-mode-and-a-selected-release}

Ein lokaler Stack kann entweder seinen registrierten Working Tree oder ein ausgewähltes Release ausführen. Ein lokaler Host, ein als `cwd` verwendeter Projekt-Checkout und `watch: true` bedeuten nicht automatisch, dass der laufende Code aus diesem Checkout stammt. Prüfen Sie bei jeder Anwendung die beobachtete Release-Identität und den Entry-Point. Ein paketierter statischer Webserver führt weder Vite aus noch stellt er HMR bereit; Änderungen am Checkout können diesen Server nicht aktualisieren.

Die aktuelle persistente Auswahl gilt für den **gesamten Stack**. `stack start --working-tree` ändert spätere Starts für alle seine Anwendungen und erfordert einen geprüften Stopp dieses Stacks. `project reread` behält ein ausgewähltes Release bei. Derzeit gibt es keinen dauerhaften Wechsel pro Anwendung zwischen Working-Tree- und Release-Code. Ersetzen Sie niemals eine installierte Payload und definieren Sie keinen Owner-Eintrag privat neu, um dies zu simulieren: Das umgeht die Auswahl und kann bei einer Wiederherstellung verloren gehen.

Ein zuverlässiger Übergang pro Anwendung erfordert dieselbe persistierte Source-Auswahl bei Start, Reread und Diagnose sowie einen Owner-Übergang, der auf die ausgewählten Anwendungen beschränkt ist. Er muss die Identitäten anderer Prozesse bewahren, eine Unterbrechung des Controllers überstehen und die vorherige Quelle für ein Rollback aufbewahren. Solange dieser Vertrag nicht implementiert und qualifiziert ist, darf ein Stack mit gemeinsam genutzten wissenschaftlichen oder produktiven Diensten nicht als Frontend-Fix in den Entwicklungsmodus geschaltet werden.

### Eine Anwendung aus einem anderen Projekt verwenden {#use-an-application-from-another-project}

Ein Consumer kann eine Anwendung aus einem unabhängig erstellten Producer-Release pinnen. Das Producer-Release muss bereits im Release-Store des Controllers vorhanden sein. Sie erhalten seine ID und den exakten `manifestSha256`-Wert mit `omnitron --json release show <release-id>`; Console zeigt denselben Digest unter **Releases → Built with → Manifest SHA-256** an. Tragen Sie beide Werte in die Consumer-Konfiguration ein:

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

Erstellen Sie den Consumer über den regulären Befehl `omnitron release build`. Dieser prüft die Producer-Gates, Archivgröße und Digest, den eingefrorenen Entry, die Paketquelle und das Ausführungsziel. Ein altes Archiv ohne diese Einträge kann nicht importiert werden. Ein Consumer-Alias ändert den Anwendungsnamen in seinem Stack; es baut das Archiv nicht neu und ersetzt auch nicht das SDK des Producers. Der Consumer enthält die exakten Manifest-Bytes des Producers sowie dessen Archiv und bleibt somit eigenständig, selbst wenn das eigenständige Producer-Release später aus dem Store entfernt wird. Verschachtelte Importe bewahren jede Producer-Referenz und ihre unabhängigen Gate-Ergebnisse.

Unter **Releases → Artifacts** können Sie die Quelle einer Anwendung aufklappen, um ihr Producer-Repository und ihren Commit, den SDK-Commit, das Ziel und die Manifest-Kette einzusehen. Die Text- und JSON-Ausgabe der CLI zeigt dieselbe Herkunft pro Anwendung. Die Top-Level-Quellfelder des Consumers beschreiben weiterhin seinen eigenen Build. Dies sind aufgezeichnete Build-Eingaben; aktuelle Startbeobachtungen verbleiben im **Deployment state**.

Importierte Anwendungen nutzen derzeit eine verifizierte **lokale** Release-Installation. Bereiten Sie das Consumer-Release wie oben beschrieben vor und wählen Sie es aus. Die Node-Executable, ABI und Plattform des Producers müssen zum lokalen Execution Owner passen, und sein eigener Adapter sowie seine Abhängigkeiten müssen im Archiv verbleiben. Das Standard-Arbeitsverzeichnis ist das installierte Paket. Ein explizites `cwd` kann externe veränderliche Daten angeben, darf jedoch keinen Runtime-Code oder Abhängigkeiten aus einem Development-Checkout wieder einführen. Ein `releaseFrom`-Eintrag darf nicht zusätzlich `bootstrap`, `script`, `releaseEntry`, `releaseRoot` überschreiben oder einen Watcher aktivieren.

Die Vorbereitung verifiziert den Code, ohne den Producer-Bootstrap auszuführen. Voraussetzungen und Topologie-Details bleiben unbekannt, bis seine Deklaration über den normalen Anwendungslebenszyklus verfügbar ist; ein unaufgelöster Import wird explizit gemeldet. Beim Ersetzen eines ausgewählten Releases vergleichen Migrationsprüfungen das tatsächliche Producer-Paket und dessen vorhandene Migrationsdateien. Eine fehlende vorherige Herkunft (Provenance) oder geänderte angewendete Migrationen blockieren das Update.

Ein Remote-Deployment einer importierten Anwendung wird vor Änderungen an Provisionierung oder Registrierung abgelehnt. Dafür sind vom Producer erfasste Deployment-Deklarationen und ein kompatibler Remote-Owner erforderlich; ein lokaler Import verleiht diese Fähigkeiten nicht. Ältere lokale Owner können das verifizierte Paket zwar ausführen, melden aber möglicherweise kein Launch-Receipt. Das ausgewählte Release und geprüfte Dateien bleiben nützliche Nachweise, werden aber jeweils nicht als bestätigte aktuelle Prozessidentität dargestellt.

### Ein Release-Artefakt in einen lokalen Docker-Dienst einbinden {#mount-a-release-artifact-in-a-local-docker-service}

Verwenden Sie `infrastructure.artifactVolumes`, wenn ein Dienst wie beispielsweise ein Gateway Dateien benötigt, die in einem Anwendungsartefakt ausgeliefert werden. Ein Gateway kann zum Beispiel das Verzeichnis `dist/public` einer gepinnten Anwendung namens `web` bereitstellen:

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

Deklarieren Sie `web` unter `apps`. Setzen Sie `enabled: false`, wenn das Gateway dessen Dateien ausliefert und der Stack keinen Web-Prozess starten soll. Der Release-Builder bindet das referenzierte Artefakt ein, prüft die Mount-Deklaration und erfasst alle deklarierten Migrationsprogramme. Für die Erstellung des ersten Consumer-Releases ist weder ein laufender Stack noch eine bestehende Consumer-Installation erforderlich.

Bereiten Sie vor dem Starten des Stacks das Consumer-Release vor und wählen Sie es aus. Omnitron verifiziert die installierte Payload und bindet deren Verzeichnis schreibgeschützt unter `target` ein. Die Stack-Diagnose in CLI und Console nennt die Anwendung, den Dienst und das Ziel, die noch auf eine Auswahl warten. Die Topologie kann den deklarierten Dienst bereits anzeigen, bevor sein Artefakt installiert ist.

### Die Herkunft der ausgeführten Anwendung auslesen {#read-the-executing-applications-origin}

Eine paketierte Anwendung kann den öffentlichen Einstiegspunkt `@omnitron-dev/omnitron/runtime` verwenden, um ihre dauerhafte Ausgabe mit den für ihren Start zugelassenen Bytes zu verknüpfen. Der reguläre Omnitron-Bootstrap stellt `RUNTIME_CONTEXT` über die Dependency Injection von Titan bereit, bevor Eager-Provider initialisiert werden. Dadurch entsteht keine Abhängigkeit von Titan zu Omnitron selbst.

`InstalledRuntimeContext` kennt zwei explizite Zustände:

| Zustand | Bedeutung | Anwendungsverhalten |
| --- | --- | --- |
| `verified` | Der kompilierte Entry, die installierte Payload, das SDK-Binding, die Node-Executable und die erlaubten Optionen stimmen mit dem privaten Installations-Receipt überein. | Zeichnen Sie die Producer- und Consumer-Identität zusammen mit neuen Ausgaben auf. |
| `unavailable` | Die Entwicklungsumgebung oder eine Legacy-Installation verfügt über keinen kompatiblen Herkunftsvertrag. | Melden Sie eine unbekannte Herkunft oder lehnen Sie eine Operation ab, die diese erfordert. |

Fehlerhafte Metadaten, eine veränderte Payload oder eine nicht übereinstimmende Runtime lösen einen `RuntimeOriginVerificationError` aus. Solche Fehler führen niemals zu einem `unavailable`-Kontext. Verifizierte Bootstrap-Kindprozesse müssen kompilierte Module aus derselben geprüften Installation laden. Die Entwicklung im Working Tree behält ihren regulären Ladepfad bei.

Der verifizierte Kontext enthält `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` und `observedAt`. Importierte Artefakte behalten das Release, das Manifest, das Archiv, den Projekt-Commit und den SDK-Commit des ursprünglichen Producers bei. Der Consumer erfasst das ausgewählte Release und den Anwendungsalias separat. Die lokale Vorbereitung und die Remote-Receipt-Generierung nutzen dasselbe Herkunfts-Mapping. Wenn ein kompatibler Owner ein Consumer-Binding verifiziert, gruppieren CLI und Console seine Anwendungen unter diesem ausgewählten Release und behalten jeden ursprünglichen Producer in den erweiterten Nachweisen bei. Unterschiedliche Producer innerhalb eines Consumer-Releases werden daher nicht fälschlicherweise als widersprüchliche Deployments interpretiert. Fehlende oder fehlerhafte Consumer-Nachweise werden niemals zu einer bestätigten Auswahl; Legacy-Launch-Receipts behalten ihre ursprüngliche Bedeutung.
Remote-Importe unterliegen weiterhin den oben beschriebenen Deployment-Einschränkungen.

`ownerAttestation` ist explizit `null`: Die Überprüfung der Payload beim Start ist weder ein Process-Owner-Launch-Receipt noch eine fortlaufende Verifizierung des laufenden Speichers. Ein älterer Owner kann die Anwendung ausführen, während ihre Startidentität ungemeldet bleibt. Das Anwendungs-SDK kann keine nicht unterstützten Owner-Fähigkeiten hinzufügen.

Rufen Sie bei einem eigenständigen kompilierten Skript vor Beginn der Arbeit `verifyInstalledRuntime(new URL(import.meta.url))` auf. Dies verifiziert den tatsächlichen Script-Entry; Umgebungsvariablen, der Git-HEAD eines Source-Checkouts und eine Paketversion sind kein Ersatz dafür. Browser-DTOs können `ArtifactIdentity`, `assertArtifactIdentity` und `parseArtifactIdentity` aus `@omnitron-dev/omnitron/runtime/identity` verwenden, ohne Dateisystem- oder Prozess-APIs zu importieren. Das Parsing validiert die sechs Identitätsfelder; es lässt kein Artefakt zu und beweist nicht, dass ein Aufrufer wahrheitsgemäße Metadaten übergeben hat.

Bei einem Data Collector sollten Sie eine Ingestion-Session mit diesem Kontext festschreiben, bevor Sie einen externen Stream öffnen, und diese Session-Identität über die nachgelagerte Verarbeitung hinweg beibehalten. Versehen Sie historische Datensätze oder Nachrichten eines anderen Producers nicht nachträglich mit der Runtime des aktuellen Aggregators. Halten Sie fehlende historische Nachweise explizit fest.

### Ein projektspezifisches Release paketieren {#package-a-project-specific-release}

Verwenden Sie den Headless-Einstiegspunkt `@omnitron-dev/omnitron/release-archive`, wenn ein Projekt ein eigenes signiertes Manifest oder native Artefakte hinzufügt. Befüllen Sie ein frisches Staging-Verzeichnis mit freigegebenen Dateien und erzeugen Sie anschließend die Hashes, bevor Sie Ihr Manifest hinzufügen.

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

## Bauen und prüfen {#build-and-inspect}

Registrieren Sie das Projekt und committen Sie die `pnpm-lock.yaml`. Der ausgewählte Projekt-Commit bestimmt, wie der Controller das Framework bezieht.

- **Paket-Registry.** Deklarieren Sie `@omnitron-dev/omnitron` in einem Workspace-Importer.
  Der Controller löst die Registry-Konfiguration des Projekts auf, prüft die Originalarchive
  anhand der SHA-512-Digests des Lockfiles, verifiziert ihren gemeinsamen Source-Commit
  und überprüft die installierten Paketdateien. Ein benachbarter Omnitron-Checkout ist
  nicht erforderlich. Archive müssen einen vollständigen `gitHead` enthalten; ältere Pakete ohne
  diesen Nachweis können ihren Framework-Commit nicht belegen. Registry-Zugangsdaten
  gehören in die Konfiguration des Paketmanagers, nicht in das Release-Manifest.
- **Eingecheckte Framework-Archive.** Ein Workspace kann lokale Framework-Tarballs
  in Git pinnen. Geben Sie den exakten Source-Commit mit `--omni-commit <sha>` an.
  Der Release-Builder baut diesen Commit eigenständig aus der ausgewählten Quelle,
  vergleicht die Paketinhalte mit den Archiven, prüft die SHA-512-Digests im Lockfile
  und verifiziert die installierten Paketdateien. Weder ein Hosting-Anbieter noch ein Branch-Name
  ist zwingend erforderlich. Ein vom konsumierenden Projekt geschriebenes Manifest kann die
  Paketherkunft allein nicht belegen.
- **Verknüpfter Checkout.** Für die Framework-Entwicklung richten Sie die Workspace-Links auf einen
  einzelnen Omnitron-Checkout aus. Der Controller baut die verknüpften Pakete aus dessen
  sauberem Klon. Das Mischen von verknüpften und Registry-Framework-Paketen lässt den Build fehlschlagen.

### Das Build-Ergebnis auslesen {#read-the-build-result}

Ein gespeichertes Manifest bedeutet, dass die Paketierung abgeschlossen wurde; es bedeutet nicht, dass das Release seine
Prüfungen bestanden hat. CLI und Console interpretieren dieselben aufgezeichneten Gate- und Artefakt-Ergebnisse.
`release build` endet nur dann mit dem Exit-Code **0**, wenn jede aufgezeichnete Prüfung bestanden wurde und kein Artefakt
fehlgeschlagen ist, mit **1** bei einer fehlgeschlagenen Prüfung oder einem fehlgeschlagenen Artefakt und mit **2**, wenn Prüfungen fehlen oder
unvollständig sind (einschließlich `--skip-gates`, Timeouts und abgebrochener Prüfungen). Ein Fehlschlag hat
Vorrang vor unvollständigen Prüfungen. Signale und frühere Build-Ausnahmen behalten
ihre regulären Exit-Codes ungleich null.

Die Console markiert einen nicht erfolgreichen Build als fehlgeschlagen, zeigt den konkreten Gate- oder
Artefaktgrund an und bewahrt dessen Release-ID, Manifest, Logs und Einzelergebnisse
für die Diagnose auf. Erfolgreiche Build-Prüfungen autorisieren noch kein Deployment: Ziel-,
Quell-, Runtime-, Rollen- und Lifecycle-Zulassung laufen weiterhin, wenn das Release ausgewählt wird.

### Eine SDK-Quelle wählen {#choose-an-sdk-source}

Repository-Speicherort und Vertrauen sind getrennte Belange. Omnitron nutzt Git statt
der API eines Hosting-Anbieters, um die Quellhistorie zu prüfen. GitHub, GitLab, private
Server, Mirrors und lokale Repositories verwenden denselben Vertrag. Das Repository des offiziellen
Pakets ist ein durch seine Metadaten bereitgestellter Standardwert, keine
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
`refs/heads/...` erfordert, dass der exakte Commit zu diesem Branch gehört; ein vollständiges
`refs/tags/...` erfordert, dass er diesem Tag entspricht. Das Weglassen impliziert nicht `main`.
Die Konfiguration wird aus dem ausgewählten Projekt-Commit gelesen. Die Auswahl folgt einer festen
Reihenfolge: ein Build-Override, das committete `omnitron.framework` und danach die Repository-Metadaten
des im Lockfile fixierten Framework-Pakets. Ältere Pakete ohne Repository-Metadaten
verwenden das im Builder-Paket deklarierte Repository. Verknüpfte Entwicklung nutzt
ihren verknüpften Checkout, sofern keine explizite Quelle ausgewählt wird. Eine ungültige explizite
Konfiguration schlägt fehl, anstatt stillschweigend eine andere Quelle auszuwählen.

Ein gezielter Override pro Build ersetzt diese Auswahl:

Über die Console oder RPC erfordern die Auswahl eines anderen SDK-Repositories oder die Angabe eines
nicht leeren Umgebungs-Overrides eine aktive Administrator-Sitzung sowie eine
dauerhafte Audit-Absicht, bevor der Build startet. Quellskripte und Umgebungseinstellungen
für Git, Paketmanager oder Interpreter können Code als OS-Benutzer des
Controllers ausführen. Das Audit protokolliert die Namen der Umgebungsvariablen, niemals deren
Werte. Ein leeres Umgebungsobjekt stellt keinen Override dar.
Operatoren können registrierte Projekte weiterhin mit committeten Quelleinstellungen
und der bestehenden Controller-Umgebung bauen. Die lokale CLI arbeitet mit den vorhandenen
Zugriffsrechten des aufrufenden OS-Benutzers; die Umgebungsvalidierung gilt dennoch.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrationen und Browser-Formulare können dieselbe Anfrage mit der reinen Funktion
`parseFrameworkSource` aus `@omnitron-dev/omnitron/release-source` validieren.
Sie gibt den `FrameworkSource`-Vertrag zurück und weist unbekannte Felder, mehrdeutige
Refs sowie Zugangsdaten ab; sie ruft keinen Code ab und erteilt keine Build-Berechtigung.

Der Build-Dialog der Console bietet dieselben Optionen unter **SDK source**. Reguläre
Builds benötigen keine zusätzlichen Felder. CLI und Console melden das ausgewählte Repository, das Ref
und den exakten Commit im Build-Fortschritt. Overrides werden zusammen mit der Build-Anfrage aufgezeichnet, und
das resultierende Manifest bewahrt das aufgelöste Repository, den exakten Commit sowie jedes
erforderliche Ref. Die Console deaktiviert Overrides ohne aktiven Administratorzugriff oder
wenn ein älterer Controller keine Unterstützung meldet; diese Controller behalten ihr
bisheriges Verhalten zur Quellenauswahl bei.
Zugangsdaten müssen im SSH-Agenten oder Credential-Helper von Git verbleiben; URLs mit
Passwörtern oder HTTP-Tokens werden abgewiesen, bevor die Anfrage protokolliert wird.

Registry-Downloads verwenden pnpms eigene Konfiguration, Authentifizierung und den eigenen HTTP-Client.
Der saubere ausgewählte Workspace liefert `pnpm-workspace.yaml` und `.npmrc`; die Benutzerkonfiguration
stellt Zugangsdaten bereit, einschließlich benutzerspezifischer `tokenHelper`-Befehle.
Scope-Registries, TLS- und Proxy-Optionen folgen derselben Rangfolge wie die Frozen-Installation.
Die Download-Verifizierung führt niemals Paket-Lifecycle- oder `.pnpmfile`-Hooks aus.
Die ursprünglichen komprimierten Bytes müssen mit dem committeten SHA-512 übereinstimmen, bevor ihr
Inhalt die Paketidentität belegen kann.

Betreiben Sie den Controller in einer regulären Umgebung ohne Git-Repository- oder
Objektumleitungen wie `GIT_DIR` oder `GIT_OBJECT_DIRECTORY`. Die Quellenverifizierung lehnt
diese Overrides ab, da sie verändern können, welches Repository geprüft wird. Der
Release-Executor erbt die umgebenden Umgebungsschlüssel. Eine interne Registry-Anfrage,
die das Entfernen eines Schlüssels erfordert, wird vor dem Start eines Workers abgewiesen; eine unvollständige
Umgebung wird nicht als isolierte Prozessumgebung behandelt. Git-Credential-Helper
und SSH-Konfiguration bleiben verfügbar.

### Aus lokalen Quellen bauen {#build-from-local-sources}

Der lokale Git-Checkout des registrierten Projekts liefert den ausgewählten Commit; ein
erreichbarer Projekt-Hosting-Dienst ist nicht erforderlich, um diese lokalen Eingaben zu klonen.
Verwenden Sie ein lokales SDK-Repository explizit, wenn sein Commit nur auf der
Build-Maschine verfügbar ist:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Der Builder erstellt weiterhin saubere Klone, führt die Frozen-Installation sowie die deklarierten
Gates aus und verifiziert die Archivinhalte. Vorbereitete Abhängigkeiten oder eine erreichbare
Registry sind erforderlich; die Wahl von lokalem Git macht fehlende Pakete nicht verfügbar.
Für einen vollständig offline durchgeführten Build bereiten Sie diese Abhängigkeiten und alle Gate-Fixtures zuerst vor.

Die Veröffentlichung der Quellen ist eine separate Beobachtung zur Build-Zeit. Ein lokales Repository
kann eine gültige Build-Eingabe sein, ohne remote veröffentlicht worden zu sein. Ein Netzwerkfehler
oder eine nicht verfügbare Abstammung gilt als **nicht verifiziert**, nicht als Beleg dafür, dass ein Commit
unveröffentlicht ist. Zwischengespeicherte Remote-Tracking-Branches allein belegen keine Veröffentlichung.
Die Policy `release.requireOnRemote` des Stacks entscheidet, ob eine bestätigte Remote-Veröffentlichung
für das Deployment erforderlich ist. Wenn sie weggelassen wird oder `false` ist, ist die Veröffentlichung
keine Voraussetzung; ein Release muss dennoch jede andere Anforderung erfüllen.
Ein explizites `true` bleibt durchgesetzt, auch für importierte Producer. Source-Overrides
überspringen weder Gates noch Prüfsummenkontrollen oder diese Policy. Diese Zustände zeigen niemals an, wo eine Anwendung
läuft. Die Offline-Nutzung setzt außerdem voraus, dass die ausgewählten Quellen, Abhängigkeiten
und deklarierten Gates in dieser Umgebung verfügbar sind.

In der Console weisen **Releases → Built with** und der CLI-Befehl `omnitron release show`
die Framework-Quelle und die Paketanzahl aus. Verwenden Sie `--json` in der CLI, um
die aufgezeichneten npm-Versionen und Integritäts-Digests einzusehen. Auf einem Remote-Stack erfordert ein
Registry-Release einen verifizierten Execution-Owner und ein kompatibles Node-Target.
Sein Anwendungs-SDK bleibt exakt der vom Producer identifizierte gepackte Graph;
es muss nicht denselben SDK-Commit wie der Owner teilen. Ein Backend-Upgrade allein kann
einen älteren Owner weiterhin für die Anwendungen verantwortlich lassen.

Die Release-Zulassung beschafft native Nachweise über dieselben registrierten SSH-Zugangsdaten,
Host-Verifizierung und denselben privaten Netron-Endpunkt wie die Installation. Sie
leitet die Kompatibilität nicht aus der öffentlichen Daemon-Version ab und verlangt nicht, dass eine
Anwendung das SDK des Controllers verwendet. Die aktuelle Remote-Probe für verwaltete Owner
unterstützt Linux-systemd-Installationen; die lokale Installation verifiziert ihren residenten
Owner und die native ausführbare Datei auf dem lokalen Host. Ein geänderter Owner oder Controller-Grant
macht den Nachweis ungültig. Ein nicht verfügbarer Owner, ein unvollständiges Target oder ein gekoppelter
Daemon führt vor jeder Migration oder jedem Anwendungsneustart zu einer Ablehnung. Beheben Sie
die angegebene Bedingung und wiederholen Sie die Release-Prüfung; das Ändern eines Build-Stempels
stellt keine Kompatibilität her.

Fixieren Sie `--project-commit`, um einen Build zu reproduzieren. Bei verknüpften Quellen
wählt `--omni-commit` eine Revision aus. Bei Registry-Paketen prüft es den exakten
Commit, der bereits durch deren Archive festgelegt ist.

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
Zugriff auf ihre inhaltsgehashten Assets, wenn ein neuerer Build veröffentlicht wird.

`--keep-source` behält die Build-Klone nach erfolgreichem Abschluss bei. `--skip-gates` protokolliert
die Gates als nicht ausgeführt; es erzeugt kein verifiziertes Release, das für einen
Stack geeignet ist, der diese Gates voraussetzt.

Um die bestehenden Prüfungen des Workspaces als Release-Gates auszuführen, deklarieren Sie deren Skriptnamen
in der `package.json` des Workspaces. Setzen Sie beispielsweise
`"omnitron": {"release": {"gates": ["typecheck", "test"]}}`, wenn beide Skripte
existieren. Jedes wird der Reihe nach über `pnpm run` ausgeführt. Ein fehlgeschlagenes oder unterbrochenes Skript
hinterlässt jedes nachfolgende Gate mit der Markierung `not-run`. Verwenden Sie eine Gate-Definition pro Workspace.
Ein Projekt, das sowohl diese Liste als auch `scripts/gates.mjs` bereitstellt, schlägt bei der Validierung fehl.

Lesen Sie die Gate-Ergebnisse und die Artefaktliste vor dem Deployment. Das Manifest
beschreibt, was gebaut wurde; der Audit-Trail des Daemons beschreibt, welches Release
ein Stack übernommen hat.

## Verstehen, was gebaut wurde und was läuft {#understand-what-is-built-and-what-is-running}

Ein Projekt besitzt mehrere Stacks. Ein Release ist ein gespeicherter Build, der
auf mehreren Stacks bereitgestellt werden kann; durch das Bauen oder Herunterladen
werden noch keine Anwendungen gestartet. Halten Sie diese Beobachtungen auseinander:

| Nachweis | Was er belegt |
| --- | --- |
| Release-Manifest | Quell-Commits, Build-Gates und paketierte Artefakte |
| Aktuelles Stack-Inventar | Beobachteter Prozessstatus, Anwendungsanzahlen und Node-Erreichbarkeit |
| Letztes erfasstes Deployment | Der neueste `stack.start`-Audit-Eintrag für diesen Stack |
| Attestierung | Was Probes auf welchem Stack und zu welchem Zeitpunkt gemessen haben |
| Git-Veröffentlichungs-Snapshot | Das erfasste Ergebnis der Quellenveröffentlichung zum Build-Zeitpunkt; neue Builds fragen das deklarierte Origin ab |

Wählen Sie in der Console das Projekt aus und öffnen Sie **Releases**. **Deployment-Status**
listet die zugehörigen Stacks, deren Platzierung, die Anzahl laufender/konfigurierter
Anwendungen sowie das letzte erfasste Deployment auf. Dieselbe Ansicht erscheint in den
Release- und Stack-Details. Stack- und Release-Links verknüpfen diese Ansichten miteinander.
Die Artefaktliste zählt den Speicherverbrauch auf dem Controller innerhalb des gewählten
Projektfilters. Sie ist keine Zählung aktiver Deployments. **Hohe Host-Auslastung**
protokolliert, wenn der Fünf-Minuten-Load-Average eines Build-Hosts nach Abschluss der
Prüfungen über der Anzahl seiner CPU-Kerne lag; Gate-Ergebnisse bleiben davon getrennt.

Beispielsweise beschreiben `dev: stopped, Apps 0/6` und `test: running, Apps 6/6`
zwei konfigurierte Stacks, bei denen nur der Remote-Stack läuft. Ein historisches
Release neben `test` beweist nicht, dass diese Prozesse nach späteren Updates
noch denselben Build verwenden. Aktualisierte Owner melden verifizierte Startbelege:
Die Release-ID, der ursprüngliche Manifest-SHA-256, der Artefakt-SHA-256, die Start-ID
und der Verifizierungszeitpunkt werden mit jeder Prozessbeobachtung mitgeführt. Die
Console zeigt **Start-Release verifiziert** nur dann an, wenn jede beobachtete laufende
Anwendung über vollständige, konsistente Startnachweise verfügt. Fehlende Peers,
Legacy-Owner, widersprüchliche Manifeste und gemischte Releases bleiben explizit sichtbar.
Ein Beleg identifiziert das beim Start zugelassene Artefakt; er inspiziert nicht
fortlaufend bereits in den Speicher geladenen Code. Leiten Sie die Startidentität niemals
aus dem letzten Audit-Eintrag, einem Verzeichnisnamen oder einem Build-Cache-Marker ab.
Ein nicht erreichbarer Node oder eine fehlgeschlagene Inventaranfrage bleibt unbekannt
und gilt nicht als gestoppt oder leer. Startbelege vertrauen dem Node, seinem
Prozess-Owner und dem lokalen Dateisystem; sie sind keine signierten Remote-Attestierungen
gegen einen kompromittierten Host oder einen anderen Prozess mit denselben
OS-Benutzerrechten.

Der Owner meldet zudem die aktuelle `generation` der Anwendung, unabhängig von
der `launchId` ihres Belegs. Der gemeinsame Reader verlangt, dass diese
übereinstimmen, wenn der Owner eine Generation liefert. Dies umfasst Thread-Worker,
Prozess-Pools und reine Worker-Anwendungen ohne einzelne Haupt-PID; `pid: null`
bedeutet nicht, dass eine solche Anwendung gestoppt wurde. Der Austausch eines
Kindprozesses macht den aktuellen Beleg ungültig. Bei installierten Anwendungen
wiederholt der automatische Austausch vor dem Spawnen die ursprüngliche Überprüfung
der ausführbaren Datei und der Loader-Umgebung. Sobald sich die Zugehörigkeit
stabilisiert hat, prüft der Owner das installierte Release erneut und bestätigt
genau die aktiven Supervisor-Kindprozesse und Pool-Worker, die während dieser
gesamten Prüfung beobachtet wurden. Eine geänderte Datei, eine fehlgeschlagene
Zulassung, ein fehlender Worker oder ein gleichzeitiger Stopp belässt den Grund
explizit als **ungemeldet**. Ein normales Worker-Recycling kann daher wieder einen
verifizierten Beleg erhalten, ohne die gesamte Anwendung neu zu starten. Eine
teilweise abgeschlossene Größenänderung kann die tatsächlichen Mitglieder bestätigen;
Bereitschaft und angeforderte Worker-Anzahl bleiben getrennte Beobachtungen.

Eine veraltete oder fehlerhafte Generation lässt sich nicht durch eine positive PID
retten. Ältere Owner ohne Generation behalten ihre PID-basierte Auswertung bei;
Anwendungen ohne Haupt-PID bleiben **ungemeldet**, bis ein aktualisierter Owner
ihren Start beobachten kann. Ein Backend-Update allein kann diesen fehlenden
Nachweis nicht erfinden. Bei verteilten Stacks trägt jede physische Replik ihre
eigene Generation und ihren eigenen Beleg; eine aggregierte Zeile ersetzt niemals
eine nicht verfügbare Replik.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Dieser schreibgeschützte Befehl nutzt dasselbe Modell wie die Console. Exit-Code `0`
bedeutet, dass die verfügbaren Beobachtungen den Bericht vollständig auflösen; `2`
steht für unvollständige Nachweise, einschließlich eines ungemeldeten aktuellen
Releases oder nicht verfügbarem Verlauf bzw. Inventar; `1` bedeutet einen
Befehlsfehler. Die JSON-Ausgabe trennt `inventory`, `history` und `runningRelease`
pro Stack. Die älteren JSON-Formate von `list` und `show` behalten `deployedOn`
aus Kompatibilitätsgründen bei und kennzeichnen dessen Bedeutung mit
`deploymentEvidence: "audit-history"`.

Wenn Startnachweise fehlen oder sich eine Installation möglicherweise geändert hat,
verwenden Sie **Installierte Dateien prüfen** in der Deployment-Status-Zeile des Stacks
oder `--inspect-installed` in der CLI. Dies ist eine explizite, schreibgeschützte
Operation, die Viewern zur Verfügung steht; sie läuft niemals während des
Status-Pollings und startet niemals Anwendungen neu. Der Node bindet seinen
Lesevorgang an frische Owner-Beobachtungen von Prozess, Startzeit und Einstiegspunkt
und hasht anschließend die vorgehaltenen Archive sowie den aktuellen Bootstrap. Der
Controller gleicht den SHA-256-Hash **und die Byte-Anzahl** des Archivs mit jedem
passenden Projektmanifest ab.

Das Ergebnis trennt ein vorgehaltenes Basis-Release von installierten Änderungen. Ein
geänderter Bootstrap oder ein abweichender gemeldeter Framework-Build gilt als
**modifiziert**. Wiederverwendete Artefakte können zu mehreren Releases passen: Alle
Kandidaten bleiben als mehrdeutig sichtbar. Ein übereinstimmender Bootstrap ist nur
eine Teilprüfung der Installation; andere Dateien und der geladene Arbeitsspeicher
wurden damit nicht nachgewiesen. Beobachtungen auf dem Datenträger erzeugen niemals
Startbelege. Fehlende Archive, nicht unterstützte Node-Backends, nicht verfügbare
Build-Stempel, Katalogfehler sowie Änderungen während der Prüfung bleiben explizit
sichtbar, statt zu einem falschen Treffer zu führen. Die JSON-Ausgabe ergänzt eine
separate `installed`-Sammlung, ohne `runningRelease` zu verändern; Modifikationen,
Mehrdeutigkeit oder eine unvollständige Prüfung enden ebenfalls mit Exit-Code `2`.

Die Prüfung ist begrenzt: ein Scan pro Node, höchstens 32 Anwendungs-Handles, acht
Archive pro Installation, 512 MiB pro Archiv und 2 GiB Archiveingabe pro Node.
Archiv-Subprozesse haben eine Frist von zehn Sekunden und eine begrenzte Ausgabe;
die Datenträgerarbeit des Nodes hat eine Frist von 45 Sekunden. Ein Stack prüft
höchstens 16 Nodes mit vier gleichzeitigen Anfragen und meldet alle Nodes, die
aufgrund des Zeitbudgets ausgeschlossen wurden. Größere Installationen oder fehlende
Quellen erfordern eine separate Integritätsuntersuchung. Vom Viewer werden keine
Dateipfade, Umgebungsvariablen oder Archivinhalte entgegengenommen.

Die neutrale Bezeichnung **Verlauf: test** steht für ein erfasstes Deployment.
**Git: Veröffentlichung erfasst** bedeutet, dass das Manifest ein positives Ergebnis
der Quellenveröffentlichung protokolliert hat. **Git: unveröffentlichte Quelle**
bedeutet, dass ein negatives Ergebnis protokolliert wurde, einschließlich einer
explizit lokalen Quelle. **Git: unverifiziert** bedeutet, dass der Builder keine
Veröffentlichung feststellen konnte. Diese Bezeichnungen beschreiben
Quellennachweise – nicht die Ausführung auf Localhost, den Upload-Status im
Artefaktspeicher oder die aktuelle Verfügbarkeit eines Git-Servers.

Neue Builds fragen die aktuellen Branches und Tags des deklarierten Origins ab.
Zwischengespeicherte Remote-Refs allein können eine Veröffentlichung nicht belegen.
Ältere Manifeste behalten die schwächere Remote-Tracking-Beobachtung bei, die ihr
Builder vorgenommen hat; ein Upgrade der Console stärkt diese Belege nicht und
schreibt sie auch nicht um. Führen Sie einen Rebuild durch, um die neue Beobachtung
zu erhalten. Die bestehende Stack-Policy `requireOnRemote` wertet weiterhin das
erfasste Ergebnis aus, damit ein Upgrade gepinnte Releases oder ein Rollback nicht
stillschweigend ungültig macht.

Importierte Konfigurationen behalten ihren Runtime-Namespace bei. Der
Deployment-Status verknüpft diesen Namespace mit dem kanonischen Projekt/Stack und
wählt den neuesten Eintrag aus. Widersprüchliche Einträge oder ungültige
Zeitstempel bleiben als explizite Unsicherheit bestehen; eine zusätzliche
Projektregistrierung ist nicht erforderlich.

Der browser-sichere Einstiegspunkt `@omnitron-dev/omnitron/release-reading`
exportiert `readReleaseDeploymentState`, `stackDeploymentHistory` und
`readSourcePublication` für andere Clients. Er setzt die bestehenden Stack- und
Audit-APIs zusammen, ohne etwas zu provisionieren, zu starten, zu stoppen oder
bereitzustellen.

## Abhängigkeitsidentität {#dependency-identity}

Führen Sie für die lokale SDK-Entwicklung `omnitron sdk init` aus, um den verwalteten pnpm-Hook zu installieren oder zu aktualisieren. Relative `file:`- und `link:`-Overrides werden im Entwicklungsprofil vom Consumer-Workspace aus aufgelöst, einschließlich transitiver Abhängigkeiten. Verwenden Sie `omnitron sdk registry` für veröffentlichte Pakete oder `omnitron sdk vendored` für eingecheckte Archive.

Das lokale Bundle enthält Workspace-Pakete und lokale `file:`-Archiv-Overrides. Es
fragt pnpm nach den effektiven Overrides, validiert den Paketnamen jedes Archivs und
zeichnet dessen Version sowie den SHA-256-Hash in `BUNDLE.json` auf. Am Zielort
werden genau dieselben Bytes installiert. Ein fehlendes Archiv oder ein Archiv
außerhalb seines Quell-Workspaces lässt den Build fehlschlagen, anstatt
stillschweigend das veröffentlichte Paket auszuwählen. Die Kopie wird vor
Fertigstellung des Bundles erneut verifiziert; wird ein Archiv während des Packens
verändert, schlägt der Build fehl. Archivinhalte, Auflösungskonfiguration und
Lockfiles fließen ebenfalls in den Anwendungs-Build-Cache ein, einschließlich
Ersetzungen mit identischer Version.

Direkte Abhängigkeiten und optionale Abhängigkeiten verwenden dasselbe Override wie
transitive Consumer. Auch Registry-Versions-Overrides bleiben erhalten.
Plattformspezifische Binärdateien werden am Zielort installiert; ein
macOS-`node_modules`-Verzeichnisbaum wird niemals auf Linux kopiert. Aktualisieren
Sie nach der Veröffentlichung einer Abhängigkeit auf npm deren Version und das
Lockfile, entfernen Sie das lokale Archiv-Override und prüfen Sie vor dem Deployment
eine saubere Neuinstallation.

### Abhängigkeit aus der Registry verifizieren {#promoting-a-dependency-from-npm}

Vergleichen Sie bei einem koordinierten Xec- oder Kysera-Release jede exakte Version
mit dem gespeicherten SHA-512 des Publishers. Ein akzeptierter Upload, ein
Distribution-Tag und ein herunterladbarer Tarball können zu unterschiedlichen
Zeitpunkten sichtbar werden. Laden Sie anhand des Paketnamens und der exakten
Version aus einem frischen Cache herunter, um denselben Index wie bei einer
Installation zu nutzen. Falls dieser Lesevorgang nach der Annahme des Uploads durch
npm `ETARGET` zurückgibt, bewahren Sie den ursprünglichen Beleg auf und wiederholen
Sie den Lesevorgang, während sich der Registry-Index aktualisiert.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Vergleichen Sie den SHA-512 der heruntergeladenen Bytes sowohl mit der
Registry-Integrität als auch mit dem Vorbereitungsbeleg. Sobald der gesamte Batch
übereinstimmt, aktualisieren Sie die Manifeste und das Lockfile gemeinsam.
Begrenzen Sie jede Ausnahme vom Mindestalter eines Releases auf eine exakte,
verifizierte Paketversion. Führen Sie zwei Builds aus getrennten, sauberen
Checkouts mit derselben Node-Binärdatei, pnpm-Version und demselben Zielsystem aus.
Vergleichen Sie die Runtime, die Anwendungsarchive und die statischen Assets und
testen Sie anschließend die Zulassung der resultierenden Archive gegen die
Ziel-Runtime. Aktive Release-Registrierungen verweisen weiterhin auf ihre
ursprünglichen Digests.

### Eine Remote-Übertragung verfolgen {#following-a-remote-transfer}

Öffnen Sie **Deployments** im Projekt-Workspace oder führen Sie
`omnitron --json stack progress <project> [stack]` aus. Jeder Start eines
Remote-Stacks weist der Provisionierung und Auslieferung über seine Nodes hinweg
eine Operations-ID zu. Klappen Sie **Übertragungsdetails** auf, um diese ID, den
Zeitstempel oder das ausgewählte Release zu kopieren. Zwei Stacks, die sich einen
Host und einen Anwendungsnamen teilen, erhalten getrennte Beobachtungen. Der jeweils
neueste Bericht für jeden Stack, jeden Node und jede Anwendung wird im
Arbeitsspeicher des Controllers vorgehalten. Ein älterer Controller liefert unter
Umständen Berichte ohne Workspace-Identität. Die Console hält diese hinter einem
expliziten Steuerelement verborgen. Nutzen Sie **Audit** für erfasste Starts und
**Releases** für den Nachweis, welches Artefakt ein Prozess geladen hat.

## Verlinkte Quell-Checkouts validieren {#validate-linked-source-checkouts}

Entwicklungsanwendungen können sich einen benachbarten Omnitron-Checkout teilen.
Der Release-Builder reproduziert dieses relative Layout mit sauberen Klonen
gepinnter Commits. Anwendungs-Tooling kann dieselbe Validierung über den reinen
Node-Einstiegspunkt `@omnitron-dev/omnitron/source-layout` nutzen:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Der Planer lehnt mehrere externe Quellwurzeln, Ziele außerhalb des Workspaces sowie
Layouts ab, die aus dem isolierten Build-Verzeichnis ausbrechen. Das Tooling muss
außerdem prüfen, ob die installierten Links und Paketmanifeste existieren.
Veröffentlichte Abhängigkeiten benötigen kein Layout mit benachbartem Checkout.
Ersetzen Sie diese Validierung nicht durch eine zulässige Anzahl an Links: Das
Hinzufügen eines Framework-Moduls ändert nichts daran, ob ein Layout reproduzierbar
ist.

## Das bereitgestellte System verifizieren {#verify-the-deployed-system}

Eine Attestierung protokolliert, welche Messwerte Probes für ein Release auf einem benannten Stack ermittelt haben.
Ein erfolgreicher Build allein belegt noch nicht, dass die bereitgestellte Anwendung funktioniert.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` stellt die release-eigenen Probes auf dem Node des Stacks bereit und führt sie
unter dessen Deployment-Lease aus. Das Projekt liefert die eigene Probe-Implementierung.
Der Daemon protokolliert die Ergebnisse sowie die Herkunft der Probe-Quellen.

Um stattdessen ein bereits erfasstes Ergebnis zu übermitteln:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Verwenden Sie genau einen Eingabemodus: `--on-node` oder `--from`. Der Daemon prüft die Aktualität
der Attestierung anhand der Deployment-Historie. Ein protokolliertes Probe-Fehlschlagen bleibt ein
Fehlschlagen; durch das Speichern des Ergebnisses wird daraus kein bestandenes Gate.

## Ein Release zwischen Maschinen verschieben {#move-a-release-between-machines}

Konfigurieren Sie `releaseStore` in der Daemon-Konfiguration und hinterlegen Sie die zugehörigen Zugangsdaten
im Vault. Die Transferbefehle verwenden den Artifact Store:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Ein Pull prüft das empfangene Release, bevor es lokal verfügbar gemacht wird.
`--root <dir>` ändert das lokale Release-Stammverzeichnis. `push --repair` schreibt Objekte neu,
wenn ein Store als beschädigt erkannt wurde; es handelt sich um eine explizite Reparaturoperation.

### Privates S3 auf einem Build-Node {#private-s3-on-a-build-node}

Ein einzelner S3-Bucket kann Builder auf verschiedenen Maschinen bedienen. Verwenden Sie dessen HTTPS-Endpunkt, wenn die Builder ihn direkt erreichen können. Für einen an Loopback gebundenen MinIO-Dienst konfigurieren Sie den Builder auf dem Storage-Host mit seinem lokalen Endpunkt. Auf anderen Buildern fügen Sie in der Daemon-Konfiguration eine SSH-Route zum selben Bucket hinzu. Omnitron verwendet Xec, um für jeden Transfer einen privaten Forwarding-Socket zu öffnen. CLI, Build-Jobs und Console nutzen dieselbe Konfiguration.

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

Das SSH-Dienstkonto benötigt lediglich lokales Forwarding zur deklarierten numerischen Loopback-Adresse und dem angegebenen Port. Beschränken Sie dessen Schlüssel auf dieses Ziel. Lassen Sie Shell-Sitzungen, Agent-Forwarding, PTYs und Remote-Forwarding deaktiviert. Ein verschlüsselter privater Schlüssel kann in `ssh.passphrase` einen Vault-Eintrag referenzieren. Überprüfen Sie vor dem Aktivieren der Route den SSH-Server-Fingerprint über die Node-Registrierung oder einen anderen vertrauenswürdigen Kanal. Der S3-Schlüssel steuert den Zugriff unabhängig davon. Beschränken Sie ein Schreibkonto auf die Objekte seines Projekts und gewähren Sie Lesekonten nur den Zugriff, der zum Abrufen verifizierter Releases erforderlich ist.

Führen Sie `omnitron release preflight` aus oder öffnen Sie **Releases → Build a release**, um das konfigurierte Ziel einzusehen. Diese Prüfung liest lediglich die Konfiguration aus. Bestätigen Sie die tatsächliche Zustellung, indem Sie ein geprüftes Release veröffentlichen, es auf einem anderen Host abrufen und die SHA-256-Prüfsumme des Index vergleichen. Eine geschlossene SSH-Route bricht den Transfer ab. Eine Wiederholung des Vorgangs prüft den S3-Index. Loopback-Endpunkte auf verschiedenen Maschinen sprechen getrennte Dienste an, sofern die Route nicht konfiguriert ist. Aktualisieren Sie alle beteiligten Clients, bevor Sie die optionale SSH-Konfiguration einführen oder Format-2-Indizes in einen gemeinsam genutzten Bucket schreiben.

Stellen Sie für einen gemeinsam genutzten Store unabhängige Schreib-Zugangsdaten für das Präfix jedes Projekts sowie schreibgeschützte Zugangsdaten für dessen Konsumenten aus. Gewähren Sie Schreibkonten bedingte PUT- und GET-Rechte auf ihre Projektobjekte. Belassen Sie die administrative Identität auf dem Storage-Host. Validieren Sie den Zugriff mit einem synthetischen Release, bevor Sie ein Produktivprofil zuweisen. Ein Lesekonto muss beim Schreiben scheitern, ein Builder muss beim Schreiben in das Präfix eines anderen Projekts scheitern und ein anonymer GET-Aufruf eines bekannten Index muss fehlschlagen. Vergleichen Sie den tatsächlichen Index-Digest und die Archiv-Bytes nach einem Pull auf jedem beteiligten Host sowie nach einem unterbrochenen Transfer.

Ein reines OpenSSH-Forwarding-Konto kann `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` und `MaxSessions 0` verwenden. Deaktivieren Sie Unix-Socket- und Reverse-Forwarding, Agent-Forwarding, X11 sowie die PTY-Zuweisung für dieses Konto. Stellen Sie pro Node einen eigenen Schlüssel aus und machen Sie die autorisierten öffentlichen Schlüssel für das Konto lesbar. Überprüfen Sie die effektive `sshd -T -C`-Richtlinie und testen Sie sowohl ein zulässiges als auch ein abgelehntes Ziel. Bewahren Sie SSH-Zugangsdaten und S3-Zugangsdaten in den jeweiligen Node-Vaults auf.

Prüfen Sie sowohl den Sicherheits-Support des S3-Servers als auch dessen Kompatibilität mit bedingten Schreibvorgängen (Conditional Writes). Das archivierte MinIO-Community-Image vom September 2025 akzeptiert unter den im Herstellerhinweis dokumentierten Bedingungen gefälschte Schreibvorgänge mit unsigniertem Trailer. Ein isolierter Bucket und ein privates Netzwerk überprüfen keine Request-Signatur. [MinIO-Sicherheitshinweis](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Wiederherstellbare Artefakte aufbewahren {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Ohne `--yes` meldet Prune, was entfernt werden würde. Ein angewandtes Pruning schützt
Releases, die in den neuesten Deployment-Einträgen genannt sind. Wenn diese Historie nicht verfügbar ist
oder ein erfasstes Release keine Identität besitzt, verweigert das normale angewandte Pruning die Ausführung. Dieser
Schutz attestiert nicht die aktuelle Prozessidentität; bewahren Sie Wiederherstellungsartefakte
explizit auf und untersuchen Sie Out-of-Band-Deployments vor dem Löschen.

Die Aufbewahrung eines Artefakts ist nur ein Teil der Wiederherstellung. Eine frühere Anwendung
muss weiterhin mit dem aktuellen Schema kompatibel sein. Siehe
[Produktionsreife](../deployment/production-readiness.md).

## Integration von Projekt-Tools {#project-tool-integration}

Anwendungsspezifische Probes und Konto-Tools gehören in das Anwendungs-Repository.
Omnitron stellt den Node-Transport, die Deployment-Koordination und
die Container-Adressen bereit.

Die Container-Umgebung verwendet `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` und `<PROJECT>_GATEWAY_CONTAINER`. Der Namespace
leitet sich vom registrierten Projektnamen ab, in Großbuchstaben und mit Unterstrichen anstelle von
Satzzeichen. Die Werte verwenden das tatsächliche Container-Präfix des Stacks. Ein Projekt
namens `sample` erhält daher `SAMPLE_PG_CONTAINER`, selbst wenn seine
Container ein benutzerdefiniertes Präfix verwenden.

Dieser Vertrag ermöglicht es, dass eine private Anwendung als Integrationstestumgebung dient,
ohne ihre Identität zu einem Teil des Frameworks zu machen.

Operator-seitige TypeScript-Tools können `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` und
`StackInfrastructureManager` aus `@omnitron-dev/omnitron/operations` importieren.
Dies ist ein Server-/CLI-Einstiegspunkt: Halten Sie ihn aus Browser-Bundles heraus und überlassen Sie es dem
Daemon, die Transport-Zugangsdaten in seinem Vault aufzubewahren. Die regulären CLI- und Console-Pipelines
bleiben die Schnittstelle zum Ausführen und Verfolgen von Deployments.

### Einen Deployment-Beleg verifizieren {#deployment-target}

Eine Pipeline kann nach dem Bereitstellen eines Builds erfolgreich abgeschlossen werden. Um festzustellen, ob sie
auch die beabsichtigte Anwendung aktiviert hat, prüfen Sie das gespeicherte Ziel und den
Ausführungsbeleg separat. Die Hilfsfunktionen in
`@omnitron-dev/omnitron/deployment-target` beantworten drei Fragen.

| Frage | Prüfung |
| --- | --- |
| Handelt es sich um die vorgesehene Route? | `registeredDeploymentTarget` liest `OMNITRON_DEPLOYMENT_TARGET` aus einem einzelnen, unbedingten Xec-Schritt ohne Wiederholungsversuche oder Abhängigkeiten. Das Ziel bindet Projekt, Stack, Node-ID, Operator-Commit, Revision und Artefakt-Digest. Der Node muss mit dem Schritt übereinstimmen. |
| War dies die geprüfte Anfrage? | `matchesDeploymentRequest` vergleicht die Run- und Pipeline-IDs, die erwartete Definitionsrevision, das Ziel sowie den optionalen Review-Digest. Ein parametrisierter Run kann sich nicht qualifizieren. |
| Wurde die Aktivierung gemeldet? | `deploymentConfirmed` erfordert den Erfolg des Runs und des einzelnen Xec-Schritts, den Exit-Code null sowie eine abschließende JSON-Zeile, die ausschließlich `status: "confirmed"` und das passende `deployment` enthält. |

Verwenden Sie `checkedDeploymentCatalog` auf den ersten beiden Ergebnissen der bereichsbezogenen Erkennung (Scoped Discovery).
Sie weist nicht zugehörige Zeilen von älteren Controllern zurück, die den Scope ignorieren.
Eine gespeicherte Route verleiht keine Berechtigung. Für den aktuellen Prozessstatus folgen Sie
[dem laufenden Release](#understand-what-is-built-and-what-is-running).

## Befehlsreferenz {#command-reference}

| Befehl | Zweck |
| --- | --- |
| `omnitron release build <project>` | Angeheftete Projekt- und Runtime-Commits bauen |
| `omnitron release list` | Controller-Artefakte und erfasste Deployment-Historie auflisten |
| `omnitron release status <project>` | Stack-Platzierung, Prozessstatus und separate Deployment-Historie einsehen |
| `omnitron release show <id>` | Commits, Gates und Artefakte inspizieren |
| `omnitron release attest <id>` | Probe-Ergebnisse für einen Stack protokollieren |
| `omnitron release push <id>` | In den konfigurierten Artifact Store hochladen |
| `omnitron release pull <id>` | Gespeichertes Release abrufen und verifizieren |
| `omnitron release prune` | Aufbewahrungsvorschau anzeigen oder Bereinigung anwenden |

Verwenden Sie `--help` bei einem Befehl, um den vollständigen Optionsumfang anzuzeigen.

## Vorbereiten, ohne das laufende Release zu beschädigen {#prepare-without-damaging-the-running-release}

Die Remote-Anwendungsinstallation verwendet ein separates Verzeichnis, das durch Paketversion und Artefakt-Digest eindeutig bestimmt ist. Eine erneute Installation einer Paketversion leert das aktuell laufende Verzeichnis nicht. Bei einer fehlgeschlagenen Übertragung, Archivvalidierung oder Zielprüfung bleiben vorhandene Anwendungsdateien unverändert erhalten. Geprüfte Releases installieren Pakete niemals unmittelbar bei der Ankunft. Der explizite Legacy-Entwicklungs-Bundle-Pfad verfügt über separate Installations- und Engine-Prüfungen; er dient nicht als Fallback für ein abgelehntes geprüftes Release.

Der Installationsbeleg (Receipt) erfasst das unveränderte Anwendungs-SDK sowie die Payload, die Producer- und Consumer-Identitäten, das exakte Ausführungsziel und die physische Owner-Bindung. Die Wiederverwendung des Belegs eines anderen Owners wird abgelehnt, selbst wenn die SDK-Bytes übereinstimmen. Bei der Vorbereitung wird kein Anwendungsmodul ausgewertet. Ein installierter Eintrag muss seine Belegprüfung vor der Bootstrap-Introspektion oder Skriptausführung bestehen; ein fehlender oder veränderter Beleg kann ihn nicht stillschweigend in eine Entwicklungs-App umwandeln.

Für jeden Node müssen alle ausgewählten Artefakte erfolgreich installiert und migriert werden, bevor neue Boot-Definitionen veröffentlicht werden. Schlägt eine Vorbereitung fehl, wird auf diesem Node kein Kandidat aktiviert. Zuvor erfolgreiche Migrationen wurden möglicherweise bereits festgeschrieben (committed): Dies ist keine Transaktion über Anwendungsdatenbanken hinweg. Verwenden Sie abwärtskompatible Schemaänderungen und verifizierte Datenbank-Backups.

Bei der Veröffentlichung bleiben Definitionen von Anwendungen außerhalb des ausgewählten Deployments erhalten, die Release-Pfade des expliziten Host-Upgrade-Vertrags werden unter Beibehaltung seiner Hooks aktualisiert, und private Boot-Dateien werden durch atomares Ersetzen von Dateien geschrieben. Ein privater Registrierungs-Snapshot auf dem Node unterstützt die Wiederherstellung der vorherigen Konfiguration nach einem Veröffentlichungs- oder Registrierungsfehler. Eine Veröffentlichung mehrerer Dateien kann unterbrochen werden; der Host-Upgrade-Preflight lehnt inkonsistente Konfigurationen ab. Die Wiederherstellung der Konfiguration allein beweist nicht, dass laufende Prozesse zurückgesetzt wurden; prüfen Sie den Zustand der Anwendung und das Ergebnis des Deployments.

### Dem laufenden Checkout voraus bauen {#published-source}

Angenommen, ein sauberer registrierter Checkout muss auf Revision A bleiben, während sein veröffentlichter Branch bereits für Revision B bereit ist. Hinterlegen Sie für einen einzelnen `xec update stack-auto`-Vorgang ein `publishedSource`-Objekt unter `builder` in einer separaten privaten Policy. Es umfasst genau drei Felder.

| Feld | Erforderlicher Nachweis |
| --- | --- |
| `localCommit` | Vollständige SHA von A. Der ausgecheckte Branch, seine lokale Branch-Ref und HEAD müssen übereinstimmen. |
| `commit` | Vollständige SHA von B, einem anderen Commit, der von A abstammt. Die lokale Remote-Tracking-Ref und der vom Remote gemeldete Branch müssen beide auf B verweisen. |
| `remoteSha256` | Klein geschriebener SHA-256-Hash der freigegebenen Fetch-URL ohne abschließenden Zeilenumbruch. Das Remote muss genau eine Fetch-URL und eine identische Push-URL haben. |

Der Aussteller erstellt einen sauberen Snapshot aus der verifizierten Tracking-Ref und belässt den registrierten Checkout samt seiner Abhängigkeiten unverändert. Eine Änderung an einer der beiden Revisionen oder am Remote vor dem Versand blockiert das Update. Verwenden Sie dieselbe Policy für Prüfung, Vorbereitung, Aktivierung und den Abgleich nach einer verlorenen Antwort. Eine spätere Branch-Änderung gibt keine Auskunft darüber, ob ein abgesendeter Vorgang ausgeführt wurde. Prüfen Sie seinen Beleg, bevor Sie eine weitere Entscheidung treffen.

Dieser Modus schließt `--watch` aus. Lassen Sie `publishedSource` weg, um dem lokalen Branch zu folgen. Prüfen Sie bei einer Backend-Übergabe gesondert alle [historischen Mount-Belege](./backend-handoff.md#historical-mounts).

### Ein Gateway stagen, während die alte Site Traffic bedient {#prepare-gateway}

Fordern Sie für ein direktes Gateway das Staging während der **ersten** Files-Auslieferung an. Halten Sie von einem gebauten Controller-Checkout mit einer geprüften Anwendungs-Policy aus bei der Vorbereitung an, um das Ergebnis vor dem Umschalten zu inspizieren.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Die Vorbereitung verifiziert den Kandidatenbaum, während die ursprüngliche Site weiterhin live bleibt. Eine bestehende Vorbereitung behält ihre ursprünglichen Eingaben. Bei der Aktivierung prüft der `preserve`-Übergang die laufende Infrastruktur sowie die geprüften Quell- und Zielbäume. Eine Rückkehr prüft außerdem die ausgewählte Generation.

Wenn das Release genau ein bestehendes OpenResty-Modul ändert, müssen beide Peers `--stage-gateway-lua` unterstützen. Geben Sie diese Option bei der ersten Vorbereitung zusammen mit `--stage-direct-gateway` an. Im eingehängten Verzeichnisbaum darf sich nur eine reguläre Datei `lua/<name>.lua` mit dem Modus `0644` ändern. Das Verzeichnis muss in demselben Gateway-Container weiterhin schreibgeschützt (read-only) eingehängt bleiben.

Während des beibehaltenen Halts verifiziert der Empfänger die eingehängten Bytes, testet die Konfiguration und erlaubt nach der Validierung genau ein Reload. Er muss stabile Ersatz-Worker unter demselben Master-Prozess beobachten. Fehlt eine Antwort oder weichen Worker ab, behalten Sie beide Builds, den Halt-Datensatz und das Empfänger-Journal bei. Gleichen Sie den Vorgang vor jeder weiteren Aktion ab. Wiederholen Sie das Reload nicht.

Wird ein direkter Gateway-Upload vor der Veröffentlichung abgelehnt, beendet sich die empfangende CLI mit `GATEWAY_UPLOAD_REFUSED` und bewahrt das Empfänger-Journal auf, ohne den Live-Selektor oder laufende Anwendungen zu verändern. Sowohl der Controller als auch die empfangende CLI können einen einzelnen rein statischen Wiederholungsversuch prüfen:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Lassen Sie `--stage-direct-gateway` und `--stage-gateway-lua` bei Prüfung und Wiederholungsversuch weg; Xec stellt die ursprünglichen Staging-Eingaben aus dem Vorbereitungs-Journal wieder her. Die Prüfung verifiziert die ursprüngliche Anfrage, beide installierten Anwendungsbäume auf dem Empfänger, den Live-Selektor und den Ablehnungsnachweis (Protokoll 1 prüft den einzelnen unberührten abgelehnten Upload auf Übereinstimmung von Archivgröße und SHA-256; Protokoll 2 verifiziert das typisierte Ablehnungssiegel). Ein Wiederholungsversuch stellt nur den statischen Verzeichnisbaum im Staging bereit, ohne Anwendungen neu zu installieren, den Selektor umzuschalten oder das Gateway neu zu laden.

Für einen lokalen Arbeitsbaum-Stack mit beibehaltenen Containern finden Sie unter [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) Informationen zum Prüfen und Attestieren einer einzelnen lokalen `lua/*.lua`-Änderung gegen Git-Commits und live eingehängte Dateien.

`omnitron fleet publish-assets` bewahrt unveränderliche öffentliche Assets gesondert auf. Wählen Sie eine Node-ID oder `--local` und übergeben Sie `--request` mit dem Owner und den fixierten Quell-Inventaren. Der Beleg meldet hinzugefügte und wiederverwendete Dateien. Dadurch bleiben alte gehashte Chunks für Browser über eine Umschaltung hinweg verfügbar.

Das Deployment-Protokoll verwendet versteckte Empfängerbefehle, die unter dem registrierten Service-Account mit privaten `0600`-Archivdeskriptoren (`O_CREAT|O_EXCL|O_NOFOLLOW`, 512-MiB-Limit) und Deskriptor-Identitätsprüfungen vor der Veröffentlichung ausgeführt werden: `omnitron fleet verify-published` verifiziert beide installierten Anwendungsbäume und den Owner-Nachweis, `omnitron fleet probe-static` prüft den Service-Account und das private Lock-Verzeichnis, `omnitron fleet receive-static` streamt und validiert das Archiv über stdin, `omnitron fleet review-static` inspiziert Ablehnungsnachweise schreibgeschützt, `omnitron fleet select-static` prüft oder schaltet den direkten Selektor um, und `omnitron fleet gateway-operation` übernimmt eine genehmigte Veröffentlichung. Führen Sie den geprüften Deployment-Workflow aus, anstatt diese Worker manuell aufzurufen. Siehe die [Anleitung für Host-Upgrades](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/HOST-UPGRADES.md).

### Den nächsten Daemon-Start verifizieren {#verify-daemon-startup}

Vor einem kontrollierten Daemon-Upgrade vergleicht Omnitron das aktiv bediente Inventar mit der Konfiguration, die ein neu gestarteter Daemon von der Festplatte laden würde. Fehlende Anwendungen oder veraltete Release-Pfade lassen den Preflight fehlschlagen, bevor der Daemon gestoppt wird. Das tatsächliche Node-Executable eines geforkten Daemons wird erfasst und für den kontrollierten Neustart wiederverwendet, ohne den globalen Node-Link des Hosts zu verändern. Systemd-Upgrades bewahren die erfasste Runtime-Bindung der Unit. Anwendungsspezifische Health-Checks müssen nach der Wiederherstellung bestanden werden.

Neue Nodes ohne Runtime verwenden standardmäßig Node 22.23.4. Vorhandene Runtimes werden durch ein Deployment nicht global ersetzt. Prüfen Sie die Engine-Kompatibilität der Anwendung und verwenden Sie eine explizit abgegrenzte Runtime- oder Supervisor-Konfiguration, wenn Sie einen Host aktualisieren, auf dem weitere Software läuft.
