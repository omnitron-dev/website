---
id: "de/omnitron/releases"
slug: "/de/docs/omnitron/releases"
title: "Releases und Verifizierung"
description: "Erstellen Sie Builds aus fixierten Projekt- und Runtime-Commits, verifizieren Sie Artefakte, attestieren Sie auf einem Stack und behalten Sie einen Wiederherstellungspfad."
locale: "de"
canonicalId: "omnitron/releases"
canonicalSha256: "2c9bfb708dd27015"
---

# Releases und Verifizierung {#releases-and-verification}

`omnitron release` trennt das Erstellen eines Artefakts von dessen Deployment. Ein Release
erfasst den **Projekt-Commit** und den **Omnitron-Commit**, die zum Erstellen seiner
Anwendungen verwendet wurden. Der Build läuft in sauberen Klonen und speichert seine Gates, Artefakte
und sein Manifest.

## Lokale SDK-Entwicklung und Registry-Deployments {#local-sdk-development-and-registry-deployments}

[Konfigurieren Sie die Registry](../getting-started/package-registry.md#project) für Ihren Workspace. Geben Sie dem Build-Runner einen separaten Lesezugriff. Verifizieren Sie, dass die fixierten Versionen verfügbar sind, bevor Sie ein Release erstellen.

Committen Sie exakte Plattformversionen in Ihrem pnpm-Katalog und dem resultierenden Registry-Lockfile.
Bei einem lokalen Framework-Checkout bereitet `omnitron sdk init` einen kleinen
pnpm-Hook für das Consumer-Repository vor. Committen Sie diesen Hook und sein aktualisiertes Lockfile.
Stoppen Sie Anwendungen im Arbeitsbaum, bevor Sie deren installierte Abhängigkeiten wechseln.
Aus dem Consumer-Workspace:

```sh
omnitron sdk dev /work/framework --stack dev
```

Der Befehl erstellt die ausgewählten Pakete und verifiziert deren physische Auflösung
über alle Workspace-Importer hinweg. Ein privates Profil unter `.omnitron/dev-sdk` stellt
regulären Installationen, Testbefehlen und IDEs die lokalen Overrides und den pnpm-Lock bereit.
Lassen Sie den Befehl laufen, während Sie die Plattform bearbeiten. Er überwacht Quelländerungen,
wartet auf erfolgreiche Builds und aktualisiert anschließend betroffene laufende Anwendungen, deren
Watch-Richtlinie im benannten lokalen Stack aktiviert ist. Ein Vite-Frontend kann die
erstellten Module der ausgewählten Pakete über seinen normalen HMR-Pfad ausliefern. Lassen Sie `--stack` weg,
um den Anwendungs-Reload selbst zu steuern. Verwenden Sie `--no-watch`, um das Profil
separat zu installieren. Fahren Sie mit `omnitron sdk dev --stack dev` fort. Die gespeicherte Auswahl bleibt erhalten,
aber der Watcher ist ein Vordergrundprozess: Er stoppt, wenn dieser Befehl beendet wird.

Eine Änderung der Auswahl sichert zunächst die aktuelle Abhängigkeitsinstallation und die
Build-Ausgaben in `OMNITRON_DEV_CACHE`. Diese Wiederherstellungskopie ist von
Anwendungsdatenbank-Backups getrennt: Sie ermöglicht es `sdk recover`, exakt die
vorherigen SDK-Bytes ohne erneuten Build oder eine weitere Abhängigkeitsauflösung wiederherzustellen. Legen Sie den
Cache auf ein Entwicklungs-Volume mit ausreichend Speicherplatz für die gemeldeten gesicherten Bytes.
Ein expliziter einmaliger Rebuild oder ein geprüfter Start sichert ebenfalls eine Wiederherstellungskopie,
wenn die Auswahl bereits aktiv ist. Ein Turbo-Cache-Treffer kann dennoch Dateien
im Ausgabeverzeichnis ersetzen.

Ab Omnitron 0.4.13 benennt jede SDK-Fortschrittszeile die nächste Phase und
gibt die Dauer der abgeschlossenen Phase zusammen mit der insgesamt verstrichenen Zeit an.
Die Inventarisierung misst die ausgewählten Dateien. Die Sicherung kopiert sie und prüft die
Kopien. Die Verifizierung prüft die Originaldateien erneut und speichert den Wiederherstellungsnachweis.
Die gemeldete MiB-Angabe umfasst Abhängigkeiten und generierte Ausgaben.

Dateilesevorgänge, Eingabeprüfungen und unabhängige Kopiervorgänge laufen mit begrenzter Parallelität.
Der Nachweis erfasst Inhalt, Dateimodi und symbolische Links in deterministischer Reihenfolge.
Schlägt das Kopieren fehl, werden alle aktiven Schreibvorgänge beendet, bevor das private Staging-Verzeichnis
entfernt wird. Die Wiederherstellung lehnt fremde Änderungen
oder einen unterbrochenen Schreibvorgang ab, dessen Urheberschaft nicht festgestellt werden kann. Stoppen Sie Quell-Consumer
vor der Wiederherstellung; ein Timeout ist kein Beweis dafür, dass ein alter Schreibprozess gestoppt wurde.

Bestätigen Sie bei einem absichtlich gestoppten Working-Tree-Stack zunächst, dass beim letzten
Stopp die Infrastruktur erhalten geblieben ist. Holen Sie ein aktuelles Start-Review für diesen gestoppten
Zustand ein und übergeben Sie dessen Digest dann an den SDK-Watcher:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Der Watcher erstellt das SDK und fordert einen Start für diesen Stopp an. Die ersten
bestätigten Anwendungsgenerationen etablieren die SDK-Belege. Geht die Antwort
verloren, prüfen Sie den gemeldeten Zustand, bevor Sie es erneut versuchen. Anwendungen, die
ihr eigenes HMR verwalten (`watch: false`), werden separat gemeldet. Fügen Sie `--no-watch` für
einen einzelnen geprüften Start hinzu.

`omnitron --json sdk status` meldet die aktive Quelle und die Anzahl verifizierter Imports.
Fügen Sie `--stack dev` hinzu, um vorhandene Belege gegen die aktuellen
Generationen des Owners zu prüfen.
Nachdem Sie die Anwendungen gestoppt haben, die das Dev-SDK verwenden, wählen Sie den Befehl, der zur Distribution im Projekt-Lockfile passt.

| Projektdistribution | Rückkehr aus der Entwicklung | Verifizierung |
| --- | --- | --- |
| npm-Pakete | `omnitron sdk registry` | Installierte Versionen und SHA-512 stimmen mit dem eingefrorenen Registry-Lockfile überein. |
| Committete SDK-Archive | `omnitron sdk vendored` | Git-Blobs der Archive, Lockfile-Hashes, installierte Paketdateien und transitive Framework-Abhängigkeiten stimmen überein. |

Setzen Sie `omnitron.release.frameworkInput` im Root-Paketmanifest auf `"registry"` oder `"vendored"`, um diese Eingabe für Release-Builds vorzuschreiben. Geben Sie bei einem vendored Release die vollständige Framework-Revision mit `--omni-commit` und das Quell-Repository für die Reproduktion an. Der Builder prüft die Archive, bevor er das Projekt installiert. Verwenden Sie `omnitron sdk recover`, falls ein Distributionswechsel unterbrochen wurde.

## Ein Artefakt neu erstellen {#rebuilding-an-artifact}

Ein zielgerichteter Build löst dieselben Stack-Namen auf wie der Daemon. Er liest
`omnitron.stacks.json` aus dem registrierten Verzeichnis im sauberen Checkout
und wendet anschließend Deklarationen aus der Ecosystem-Datei mit Vorrang bei
Namenskollisionen an. Die Artefaktauswahl, Datenbankmigrationsprogramme und statische
Gateway-Dateien verwenden diese aufgelöste Zuordnung. Eine ungültige Stack-Datei stoppt den Build.

Registrieren Sie das Verzeichnis, das die Ecosystem-Konfiguration enthält. Der Builder
klont das gesamte Repository am ausgewählten Commit und liest diese Konfiguration
von ihrem registrierten Pfad. Ausgehend davon sucht er das nächste committete
`pnpm-lock.yaml` bis hinauf zum Repository-Root. Das Verzeichnis dieses Lockfiles steuert
Abhängigkeitsinstallation, Workspace-Builds und Gates. Eine verschachtelte Konfiguration kann
das Monorepo-Lockfile gemeinsam nutzen. Das Manifest erfasst seinen relativen Pfad in
`project.directory`.

Deklarieren Sie `@omnitron-dev/titan` als Runtime-Abhängigkeit jeder Bootstrap-Anwendung.
Während des Packagings löst der Builder dessen öffentlichen Einstiegspunkt
innerhalb des installierten Anwendungsgraphen auf. Eine Titan-Abhängigkeit, die nur von einem
übergeordneten Workspace bereitgestellt wird, lässt diese Prüfung fehlschlagen, bevor ein Archiv geschrieben wird.

Erstellen Sie Builds aus sauberen Projekt- und Framework-Commits mit den eingecheckten Lockfiles und
deren fixiertem Paketmanager. Der Build-Zeitstempel in einem sauberen Framework-Paket ist
die Commit-Zeit; der Release-Datensatz erfasst, wann der Build tatsächlich gelaufen ist. Ein Quellexport
ohne Git-Metadaten kann `SOURCE_DATE_EPOCH` in ganzen Unix-Sekunden
für den Build-Zeitstempel bereitstellen. Die CI vergleicht den SHA-256 zweier unabhängig kompilierter und
gepackter Archive und verifiziert, dass eine Änderung von Dateiinhalten oder Ausführungsrechten
den Hash ändert.

Gleiche Archiv-Hashes identifizieren ausgelieferte Bytes. Sie identifizieren für sich genommen noch keinen
laufenden Prozess und beweisen auch nicht, dass native Abhängigkeiten, die für macOS erstellt wurden, unter
Linux laufen. Verwenden Sie bei der Prüfung eines Stacks den Startbeleg und die Runtime des Zielsystems.

### Build-Speicher wählen {#choose-build-storage}

Der native Builder, der Release-Katalog, die Artefaktinspektion und das Pruning verwenden
dasselbe `OMNITRON_RELEASES_DIR`. Ohne diese Variable liegen Releases in
`$OMNITRON_HOME/releases` (Standard: `~/.omnitron/releases`). Setzen Sie diese Variable sowohl
in der Umgebung des Controllers als auch der CLI, um Quell-Checkouts,
installierte Build-Abhängigkeiten, Protokolle und Artefakte auf einem dedizierten Datenträger abzulegen.

Erstellen Sie die Verzeichnisse zuerst auf einem eingehängten Build-Datenträger. Zum Beispiel:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Das Release-Verzeichnis muss absolut sein und bereits existieren. Ein nicht verfügbarer Datenträger
lässt den Vorgang fehlschlagen; Omnitron erstellt keinen Ersatz-Mountpfad und fällt nicht auf
das Systemlaufwerk zurück. Temporäre Build-Ausgaben nutzen ein eindeutiges privates Verzeichnis
unter dem temporären Root des Betriebssystems (`TMPDIR` unter macOS/Linux, `TEMP`/`TMP` unter Windows).
Jeder Kindprozess erhält dieses private Verzeichnis; regulärer Abschluss, Fehler und
Abbruch entfernen es. Ein abrupter Abbruch des Build-Prozesses kann
temporäre Daten zurücklassen. Halten Sie den temporären Root-Pfad kurz, wenn Tests Unix-Sockets
anlegen. `--keep-source` behält Quell-Checkouts, aber keine temporären Dateien.

Die Speicherwahl liegt beim Host. Build-spezifische Umgebungs-Overrides können
diese Pfade nicht ändern. Eine Änderung des Verzeichnisses migriert keinen bestehenden Katalog:
Bewahren Sie dessen Artefakte und Registrierungen auf und stimmen Sie jede Verlagerung mit
aktiven Builds und Deployments ab. Ein laufender Controller muss dieselbe
Einstellung über seine reguläre, geprüfte Aktivierung erhalten.

### Eine separate Arbeitskopie qualifizieren {#qualify-a-separate-working-copy}

Installieren Sie Abhängigkeiten in jedem Checkout mit dem Node-Ziel und der pnpm-Version,
die vom Projekt fixiert sind. Behalten Sie `verifyDepsBeforeRun: error` bei. Ein Symlink auf das gesamte
`node_modules`-Verzeichnis eines anderen Checkouts verwendet auch den Workspace-Zustand und die Links jenes Checkouts weiter;
übereinstimmende Lockfiles allein machen es noch nicht zur Installation dieses Checkouts.
Teilen Sie stattdessen den [inhaltsadressierbaren Store](https://pnpm.io/symlinked-node-modules-structure) des Paketmanagers.
Führen Sie bei einem frischen Checkout die deklarierten Prüfungen des Projekts regulär aus:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Verwenden Sie `--offline` für die Installation, wenn der Store bereits jedes benötigte
Paket enthält. Ein fehlendes Paket ist eine nicht erfüllte Voraussetzung. Halten Sie das Lockfile, die
Integritätsprüfungen für Archive und erlaubte Build-Skripte intakt. Das direkte Ausführen einer zugrunde liegenden
Test-Binärdatei kann bei der Fehlerdiagnose helfen, beweist aber nicht, dass der reguläre
Einstiegspunkt des Paketmanagers erfolgreich war. Native Abhängigkeiten müssen zur ausgewählten
Node-Version, zum Betriebssystem und zur Architektur passen.

Prüfungen der Arbeitskopie decken die während dieses Laufs vorhandenen Dateien ab. Committen Sie für ein Release
den vorgesehenen Quellcode und verwenden Sie den vorhandenen Builder. Er erstellt frische Klone,
installiert aus dem eingefrorenen Lockfile und erfasst die deklarierten Gates und Artefakte.
Geben Sie bei vendored Framework-Archiven deren vollständige Quellrevision und ein lokales
Repository an, das sie enthält; der Builder reproduziert und verifiziert deren Bytes.
Die Reproduktion führt das vom Framework deklarierte `pnpm run build` einschließlich aller
Hilfsschritte zur Generierung/Deklaration mit deaktivierten Turbo-Cache-Lesezugriffen aus. Sie
ersetzt dies nicht durch eine Teilliste von Tasks. Das Ergebnis muss vor der Anwendungsinstallation oder dem Ausführen von Gates mit dem
SHA-512 jedes committeten Archivs übereinstimmen.
Ein lokales Git-Repository ist eine unterstützte Quelle und erfordert keinen Push.

Aktuelle SDK-Paket-Builds lösen den Compiler aus dem Workspace-Lockfile auf. Halten Sie bei
einem historischen SDK die für jene Revision erforderlichen Build-Tools im `PATH` des isolierten
Builders bereit. Wenn dessen Build-Skripte `npx` aufrufen, binden Sie die mit
der fixierten Node.js-Distribution mitgelieferte npm-CLI ein. Führen Sie den deklarierten Build des Pakets im
selben Image, mit demselben `PATH` und derselben Netzwerkrichtlinie aus, bevor Sie das vollständige
Release qualifizieren. Der Beleg für den vollständigen Build identifiziert die resultierenden Artefakte.

Ein isoliertes Controller-Verzeichnis hält Qualifizierungsregistrierungen und Ausgaben aus der
Registry eines laufenden Controllers fern. Erstellen Sie für den Versuch ein frisches Verzeichnis,
lassen Sie dessen Daemon gestoppt und verwenden Sie für beide Befehle dasselbe Verzeichnis:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registrieren Sie das Verzeichnis, das `omnitron.config.ts` enthält; dieses kann in einem
Monorepo verschachtelt sein. Deklarieren Sie Gates über `omnitron.release.gates` in der
`package.json` des Workspaces oder dessen vorhandener `scripts/gates.mjs`, niemals über beides. Fehlt beides,
erfasst das Manifest `not-run`; ein Artefakt ist kein Beleg dafür, dass Tests bestanden wurden.
`OMNITRON_HOME` isoliert den Controller-Zustand, nicht aber Testdatenbanken, Anwendungsports
oder externe Dienste. Konfigurieren Sie diese separat für die Prüfungen des Projekts.

### Auflösungssemantik des Paketmanagers beibehalten {#keep-package-manager-resolution-semantics}

Ein geprüftes Release bewahrt den produktiven Abhängigkeitsgraphen, der aus seinem
eingefrorenen Lockfile installiert wurde. Die Build-Wiederverwendung hasht die
effektiven pnpm-Override-Regeln, deren Reihenfolge sowie die Inhalte lokaler
Override-Archive. Versionsqualifizierte Dateien, Aliase, elternspezifische
Selektoren und entfernte Abhängigkeiten fließen daher in dieselbe Build-Identität
ein, ohne in die Regeln eines anderen Paketmanagers konvertiert zu werden. Eine
Änderung der Archiv-Bytes unter demselben Pfad macht die Wiederverwendung ungültig;
ein identischer Checkout unter einem anderen temporären Pfad hingegen nicht. Lokale
Override-Archive müssen innerhalb des ausgewählten Workspace verbleiben und ihre
verifizierten Bytes behalten.

Ein mit npm installierbares Source-Bundle ist ein anderes Ausgabeformat. Die darin
unterstützten Override-Formen sind stärker eingeschränkt. Insbesondere zielt
`parent>child` bei pnpm auf ein direktes Kindpaket ab, während ein verschachteltes
npm-Override auch tiefere Nachfolger betrifft. Omnitron lehnt eine nicht unterstützte
Konvertierung ab, statt deren Wirkung auszuweiten. Versionsqualifizierte lokale
Archive erfordern ebenfalls den Pfad über das geprüfte Release:

```bash
omnitron release build <project>
```

Dadurch wird der verifizierte installierte Graph für das ausgewählte Ziel paketiert.
Quell-, Lockfile-, Archiv- oder Runtime-Zulassungsprüfungen werden dabei nicht gelockert.
Siehe die nativen
[pnpm-Override-Semantiken](https://pnpm.io/settings/dependency-resolution#overrides)
und [npm-Bundle-Override-Semantiken](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Repository-Identität von Zugangsdaten trennen {#keep-repository-identity-separate-from-credentials}

Repository-Adressen werden in der CLI, in Console und in exportierten Manifesten
zu öffentlicher Build-Provenienz. Verwenden Sie für die Authentifizierung einen
Git-Credential-Helper oder einen SSH-Agent. Release-Builds lehnen Remote-URLs ab,
die HTTP-Benutzerinformationen, Passwörter, Query-Parameter oder Fragmente enthalten,
noch bevor diese Adressen geklont oder aufgezeichnet werden. Reguläre SSH-Benutzernamen
und lokale Repository-Pfade bleiben weiterhin unterstützt.

Ein bestehendes unsicheres oder fehlerhaftes Manifest wird als **invalid manifest**
mit einem sicheren Ablehnungsgrund gemeldet; es wird nicht als unvollendeter Build
dargestellt. Der Katalog hält dessen Roh-Metadaten einschließlich eingebetteter
Producer-Manifeste zurück. Die Zulassungsprüfung kontrolliert dieselben Identitäten,
ohne deren festgeschriebene Bytes zu verändern. Stellen Sie ein verifiziertes
Originalmanifest wieder her oder erstellen Sie ein neues Release mit einem
zugangsdatenfreien Remote; das Bearbeiten eines ausgewählten Manifests macht dessen
Digest ungültig.

### Unabhängige Projektabläufe {#independent-project-operations}

Ein Projektteam kann einen Controller-Build über die CLI oder in Console unter **Releases → Build** einreichen. Beide übermitteln den Auftrag an denselben Netron-Dienst. Die zurückgegebene Job-ID identifiziert die Aufgabe clientübergreifend. Wenn der Client geschlossen wird, bleibt der Job unter der Aufsicht des Controllers.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Führen Sie `omnitron --json release preflight` aus, um installierte Werkzeuge, Build-Slots und Publikationsunterstützung zu prüfen. Der Build-Dialog in Console liest dieselben Fähigkeiten aus und berücksichtigt ältere Controller mit einem einzelnen exklusiven Builder. Verschiedene Projekte können gleichzeitig gebaut werden. Eine doppelte Einreichung wird unter Angabe der bestehenden Job-ID abgelehnt. Verwenden Sie diese ID, um den Job zu verfolgen oder abzubrechen. Standardmäßig startet der Controller bis zu zwei Builds gleichzeitig bzw. einen auf einem Einzel-CPU-Builder. Setzen Sie `releaseBuildConcurrency` in der Instanzkonfiguration passend zur CPU-, Arbeitsspeicher-, Datenträger- und Testdienstkapazität. Weitere Projekte warten in der Reihenfolge ihrer Einreichung. Das Abbrechen eines eingereihten Jobs entfernt diesen vor der Installation oder Ausführung. Jeder laufende Job verfügt über ein eigenes Quellverzeichnis, eigene Logs, eigene Prozessgruppen und ein eigenes Abbruchsignal.

Eingereihte und laufende Jobs erscheinen in der Ansicht **Releases** des Projekts. Der globale Workspace zeigt aktive Jobs projektübergreifend an. Operatoren können einen Job abbrechen. Betrachter können dessen Fortschritt einsehen. Umgebungs-Overrides erfordern Administratorzugriff. Die Job-Historie speichert die Namen von Umgebungsvariablen und lässt deren Werte weg. Nach einem Neustart des Controllers stellt ein finales Manifest das Ergebnis wieder her. Ein unvollständiger Job wird als unterbrochen gekennzeichnet und steht zur Prüfung bereit. Verwenden Sie für einen erneuten Versuch eine neue Einreichung.

#### Ein qualifiziertes Release deployen {#deploy-a-qualified-release}

Bauen Sie auf einer Maschine, die dem Ausführungsziel entspricht, einschließlich Node-Executable, ABI und libc. Der Vordergrund-Einstiegspunkt `release build` unterstützt isolierte CI-Builder ohne funktionsfähigen Controller. Ein konfigurierter, gemeinsam genutzter S3-kompatibler Release-Store überträgt qualifizierte Releases zwischen einem Builder und einem Controller. Der Index wird veröffentlicht, nachdem alle Bytes eingetroffen sind. Aktuelle Writer adressieren jede Payload per SHA-256 und schreiben einen Format-2-Index über ein bedingtes S3-PUT. Gleichzeitige Publisher mit unterschiedlichen Builds unter derselben ID können die gewinnende Payload nicht überschreiben. Gleichzeitige Messungen desselben Builds werden mit dem aktuellen Index zusammengeführt. Reader verifizieren jede Payload und das Manifest, bevor sie das Release installieren.

Aktualisieren Sie die Controller, die in einen gemeinsamen Store veröffentlichen oder daraus abrufen, bevor Sie Format-2-Schreibvorgänge aktivieren. Aktuelle Reader akzeptieren auch Format 1. Ein unveränderter Legacy-Index bleibt im Format 1. Das Aktualisieren seines Inhalts oder das Ausführen einer Reparatur veröffentlicht einen verifizierten Format-2-Snapshot. Bereits installierte Anwendungen verwenden ihre lokale Auswahl. Der S3-Endpunkt muss bedingte PUTs und starke ETags unterstützen.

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

**Releases → Build a release** bietet **Publish verified build to shared store** an, wenn der Controller ein konfiguriertes Ziel meldet. Beide Clients reichen denselben Job ein. Die Veröffentlichung beginnt, nachdem alle Gates bestanden sind und die angeforderten Artefakte gebaut wurden. Die abschließende Quittung enthält die SHA-256-Prüfsumme des Index. Falls ein Controller die Antwort verliert, prüfen Sie den Job und verwenden Sie `release push <id>`, um den abgeschlossenen Build abzugleichen. Ein isolierter Builder kann weiterhin einen Vordergrund-Build ausführen und sein geprüftes Verzeichnis mit `release push` von einer konfigurierten Maschine aus veröffentlichen.

**Releases → Deploy** und der Release-Dialog des Stacks akzeptieren eine Katalogauswahl oder eine exakte Release-ID. Die erste Prüfung erfolgt schreibgeschützt. **Fetch and verify** überträgt ein fehlendes Release in den Controller-Katalog und wiederholt die Zielzulassungsprüfung. Die Vorbereitung stellt außerdem die installierten Archive für einen lokalen Stack bereit. Operatoren auf verschiedenen Stacks, die dasselbe fehlende Release anfordern, teilen sich den Download. Ein unvollständiges lokales Verzeichnis bleibt zur Untersuchung erhalten. Ein explizites `stack start --release` kann selbst aus dem konfigurierten Store abrufen. Die automatische Wiederaufnahme nutzt die installierte Auswahl.

Während eines Starts zeigen die interaktive CLI und Console sich ändernde Node- und Anwendungsbeobachtungen für das ausgewählte Projekt, den Stack und das Release an. Der Dialog kann den Stack öffnen, während die Ausführung weiterläuft. Eine abgeschlossene Übertragung oder ein nicht verfügbarer Fortschritts-Feed schließt den Start nicht ab. Prüfen Sie nach dem Deployment die Startquittungen und die Bereitschaft der Anwendung. Ein Rollback verwendet das vorherige verifizierte Release über dieselben Zulassungs- und Startvorgänge. Prüfen Sie die Datenbankkompatibilität und bewahren Sie einen stackspezifischen Wiederherstellungspunkt auf, wenn eine Migration persistierte Daten ändert.

Build-Slots und Deployment-Leases schützen unterschiedliche Ressourcen. Auf disjunkten Nodes deployen Projekte unabhängig voneinander. Unveränderliche Deployments warten bis zu fünf Minuten auf einen identifizierten Writer auf einem gemeinsam genutzten Node. Setzen Sie `settings.deploymentLeaseWaitSeconds` in der Stack-Deklaration auf einen Wert zwischen 0 und 1800. Null meldet Konflikte sofort. `stack progress` und die Deployment-Ansicht in Console zeigen den belegten Node sowie den Stack an, der ihn hält. Andere erworbene Nodes werden während des Wartens freigegeben. Nach einem Konflikt geht der ersten Mutation eine erneute Zulassungsprüfung voraus. Ein nicht abgeschlossener Remote-Befehl erfordert eine Untersuchung. Für ein unveränderliches Deployment müssen alle Ziel-Nodes erreichbar sein, um deren Leases zu erwerben.

Das Control-Plane-Design beschreibt die Zuständigkeitsgrenzen und Fehlerszenarien für gemeinsam genutzte Hosts. [Audit und Design für projektübergreifendes Deployment](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Migrationsprovenienz prüfen {#inspect-migration-provenance}

Ein Anwendungsartefakt erfasst sein besitzendes Git-Paket in
`artifacts[].packageSource`. Die Map `migrations` identifiziert verfolgte
Migrationsdateien; `migrationPrograms` identifiziert die explizit deklarierten
Einstiegsmodule, einschließlich Registries, deren Dateinamen kein `migrations`
enthalten.

Jeder deklarierte Eintrag erfasst den Quellpfad, Git-Blob und SHA-256 sowie den
kompilierten Pfad und SHA-256 aus der tatsächlich gepackten Closure. Der Builder
verwendet dieselbe Datenbankzuständigkeit und dieselben Stack-Overrides wie beim
Deployment. Mit `--for <stack>` erfasst er die Deklarationen dieses Stacks. Ohne
ausgewählten Stack kombiniert er die konfigurierten Stacks und lehnt
widersprüchliche Bindungen ab. Er verifiziert physische Dateien und committete
Quell-Bytes, ohne Anwendungs- oder Migrationscode auszuführen.

Die Programmprovenienz beweist weder, welche Migrationen in einer Datenbank
ausgeführt wurden, noch inventarisiert sie jede importierte Quelldatei. Eine
Registry kann sich beim Hinzufügen einer Migration ändern; ihr Fingerabdruck ist
von der unveränderlichen Migrationsdatei-Map getrennt. Der gemeinsame Kysera-Runner
bleibt dafür verantwortlich, ausgeführte Migrationsinhalte mit der
Datenbankhistorie abzugleichen. Importierte Anwendungen behalten die
Aufzeichnungen des Producers. Fehlende Aufzeichnungen in einem älteren Artefakt
bedeuten **unknown**, und eine leere Migrationsdatei-Map beweist nicht das
Fehlen von Migrationsprogrammen.

### Ein Archiv prüfen, ohne es auszuführen {#inspect-an-archive-without-running-it}

Verwenden Sie den öffentlichen Einstiegspunkt `@omnitron-dev/omnitron/release-archive`,
wenn Werkzeuge kompilierte Module, native Binärdateien oder statische Assets
offline untersuchen müssen:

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
vom untersuchten Store. Das Ergebnis enthält das Consumer-Artefakt, dessen
ursprünglichen Producer und sein ursprüngliches Ziel, die verifizierte Closure
sowie Größe und SHA-256 jeder angeforderten Datei. Der Standard-Store kann mit
`releasesRoot` überschrieben werden.

Die Prüfung verwendet das Laden von Releases, die begrenzte Extraktion und die
vollständige Closure-Verifizierung wieder. Sie akzeptiert ein Ziel, das sich von
der Prüfmaschine unterscheidet, und importiert niemals Anwendungscode, startet
keinen Owner und protokolliert keine Installation. Angeforderte Dateien müssen
physische reguläre Elemente sein. Das Hashing erfolgt gestreamt; `includeContents`
aktiviert das Einlesen von höchstens 4 MiB pro Datei und 16 MiB pro Anfrage.
Zusätzlich zum Start-Einstiegspunkt sind bis zu 64 angeforderte Dateien zulässig.
Private Arbeitskopien werden sowohl bei Erfolg als auch bei einem Fehler entfernt.
Die Ressourcenlimits des bestehenden Full-Tree-Verifiers gelten weiterhin.

Dies beweist die Integrität gegenüber dem vertrauenswürdigen Manifest, jedoch
nicht die Deployment-Berechtigung, bestandene Release-Gates, das
Anwendungsverhalten oder die Migrationssicherheit. Ein Legacy-Archiv ohne
aufgezeichneten kompilierten Start, ohne Closure oder ohne Ziel wird abgelehnt.
Der gemeinsame Loader verifiziert alle Archive im ausgewählten Release, sodass
ein fehlendes oder beschädigtes Geschwisterartefakt ebenfalls die Prüfung ablehnt.

### Ausführungsziel abgleichen {#match-the-execution-target}

Ein geprüftes Anwendungsarchiv enthält den kompilierten Code, Produktionsabhängigkeiten,
installierte optionale Pakete und aufgelöste Peer-Abhängigkeiten. Erstellen Sie es
mit dem Zielbetriebssystem, der Zielarchitektur, dem Node-Binary und der libc.
`omnitron release show <release>` und **Releases → Built with** zeigen das Ziel an.
Ältere Manifeste zeigen *Target not recorded* an. Die JSON-Ausgabe enthält außerdem
den Digest der ausführbaren Node-Datei.

Die Anwendung besitzt ihr vollständiges SDK und ihren Bootstrap-Adapter selbst. Sowohl
bei der lokalen als auch bei der Remote-Installation bleibt derselbe archivierte
Abhängigkeitsgraph erhalten: Paket-Bytes, Peer-Abhängigkeiten, optionale Abhängigkeiten
und Modulidentitäten bleiben genau jene, die durch den Build zugelassen wurden. Ein
unabhängig aktualisierter Owner stellt die Prozessüberwachung und exakt die jeweilige
ausführbare Node-Datei bereit; er ersetzt nicht die Titan- oder Omnitron-Pakete der
Anwendung. Der SDK-Commit der Anwendung und der Owner-Commit sind getrennte
Identitäten und können voneinander abweichen.

Beide Pfade nutzen dieselbe begrenzte Archivextraktion und Closure-Prüfung. Vor der
Ausführung prüfen sie den Archiv-Digest und die Archivgröße, den kompilierten
Start-Einstiegspunkt, den privaten Paketgraphen, die vollständige Payload, das Ziel
und die zulässigen Node-Optionen. Die geprüfte Auslieferung erfolgt offline, ohne
Abhängigkeiten zu installieren oder den Graphen neu zu binden. Bei einer Abweichung
wird der Vorgang unter Angabe der Ursache abgelehnt; erstellen Sie das Archiv für das
erforderliche Ziel neu oder korrigieren Sie die deklarierten Eingaben, statt ein
installiertes Archiv zu verändern.

Die Remote-Zulassung und die geprüfte Auslieferung verwenden dieselbe authentifizierte
native Owner-Probe. Sie überprüft den registrierten Supervisor, den laufenden Prozess,
die versiegelte Runtime und das private residente Netron-Ausführungsprotokoll 1. Die
Probe misst das Ziel mit der tatsächlichen ausführbaren Node-Datei des Owners,
unabhängig vom Controller und der SSH-Login-Shell. Bei der Zulassung werden
Plattform, Architektur, Node-Version, native ABI, SHA-256 der ausführbaren Datei und
libc mit dem jeweiligen Erzeuger jedes Artefakts abgeglichen. Ein übereinstimmender
Framework-Commit kann diesen Nachweis nicht ersetzen; unterschiedliche
Framework-Commits sind zulässig.

Das empfangende Backend stellt den Extraktor aus seiner attestierten Runtime bereit;
der Owner liefert das Execution-Binding. Owner-ID, PID und Controller-Epoche werden
vor der Auslieferung, Registrierung und dem Start geprüft. Ein unbekanntes Protokoll,
ein gekoppelter Daemon oder eine geänderte Berechtigung (Grant) lehnt den Vorgang ab.
Diese Prüfungen wahren die bestehenden Anforderungen an Rollen und Empfänger-Fencing;
es handelt sich dabei nicht um eine knotenübergreifende Transaktion. Ein älterer Owner
kann das eigene kompatible SDK seiner Anwendung ausführen, ohne neuere
Launch-Receipt-Funktionen zu beanspruchen.

Die optionale Einstellung `NODE_OPTIONS=--max-old-space-size=<MiB>` muss mit dem
im Archiv hinterlegten Wert übereinstimmen. Zusätzliche Modulpfade, Loader und
Preloads können nicht attestiert werden. Nach dem Start überprüft der Owner den
Anwendungseinstiegspunkt, die Runtime und den installierten Dateibaum. Das
Launch-Receipt ermöglicht es CLI und Console, zwischen der Auslieferungshistorie und
dem Release zu unterscheiden, das ein Prozess tatsächlich ausführt.

### Einen Remote-Start nach verlorener Antwort interpretieren {#remote-start-evidence}

Eine unterbrochene Verbindung lässt zwei getrennte Fragen offen: Hat der empfangende Knoten die Anwendung gestartet? Kann der Controller bestätigen, welches Release ausgeführt wird? Prüfen Sie das Launch-Receipt des Empfängers, die Anzahl der aktiven (Online-)Anwendungen und den Anwendungszustand (Health), bevor Sie einen Start wiederholen.

Der Controller kann die bereichsbezogene Diagnose des Empfängers auslesen, nachdem eine SSH-Antwort verloren gegangen ist. Dabei wird zwischen einem ausstehenden Ergebnis, einer Zeitüberschreitung, einer verlorenen Daemon-Verbindung und einer geänderten Konfiguration unterschieden. Ein Teilstart kann die Anzahl der aktiven Anwendungen enthalten. Die rohe CLI-Ausgabe verbleibt auf dem empfangenden Knoten.

Die Bereitstellung (Provisioning) kann bis zu zwei Minuten warten, wenn die einzigen noch ausstehenden Prüfungen die ersten Docker-Health-Probes sind. Sie überprüft dieselben Container-Identitäten sowie das vollständige Provisioning-Ergebnis vor der Anwendungsinstallation.

### Einen lokalen Stack pinnen {#pin-a-local-stack}

Ein lokaler Stack kann seinen Anwendungscode getrennt vom Entwickler-Checkout halten.
Sein ausgewähltes Release identifiziert das Archiv und das Manifest, die für zukünftige
Starts verwendet werden. Die Konfiguration des registrierten Projekts liefert weiterhin
die Arbeitsverzeichnisse, die Umgebung, die Datenpfade und die Infrastruktur. Ein
Stack, für den noch nie ein Release ausgewählt wurde, startet weiterhin aus seinem
Arbeitsbaum (Working Tree).

Bei der Zulassung werden die Quelleingaben der Konfiguration mit dem Release-Commit
abgeglichen. Relative Importe können Geschwisterkonfigurationen oder gemeinsam
genutzte Dateien an beliebiger Stelle innerhalb desselben Repositorys referenzieren;
diese Dateien sowie ausgelieferte Konfigurationsverzeichnisse nehmen an der Prüfung
teil. Sowohl ein verwendeter symbolischer Link als auch sein aufgelöstes Ziel werden
einbezogen: Das alleinige Ändern des Links kann nicht stillschweigend eine andere
Konfiguration mit aktuell identischen Bytes auswählen. Jeder verwendete Link muss
getrackt sein, einschließlich Links in Verzeichnispfaden; sein aufgelöstes Ziel muss
innerhalb desselben Repositorys bleiben und darf keine ignorierte Quelleingabe sein.
Dieselben Regeln gelten für Links, die von ausgelieferten Konfigurationsdateien
verwendet werden. Nicht getrackte oder aus dem Repository hinausweisende Links,
ignorierte Ziele, importierter Code außerhalb des Repositorys sowie Quellen innerhalb
eines Git-Submoduls ohne eigene verifizierte Bindung führen zur Ablehnung der Zulassung.

Ein Fehler bei der Eingabeinventarisierung bricht die Vorbereitung ab; die Menge der
geprüften Dateien wird dadurch nicht stillschweigend verkleinert. Gewöhnliche
ignorierte Laufzeitdateien, etwa maschinenlokale Secrets, die explizit von der
Konfiguration eingelesen werden, bleiben Laufzeiteingaben, deren Bytes nicht gegen
den Release-Commit geprüft werden. Diese Ausnahme macht weder ignorierten importierten
Code noch das ignorierte Ziel eines verwendeten Symlinks zulässig. Ein Source-Receipt
attestiert nicht jede externe Datei oder jeden externen Dienst, den
vertrauenswürdiger Konfigurationscode lesen kann.

1. Erstellen Sie das Projekt-Release für das lokale Ausführungsziel. Jede Anwendung
   benötigt einen gepackten Einstiegspunkt und einen vollständigen
   Produktionsabhängigkeitsgraphen. Bootstrap-Apps müssen ihren eigenen kompatiblen
   Titan- und Omnitron-Adapter auflösen. Standardmäßig ist der gepackte Bootstrap
   `dist/bootstrap.js`. Setzen Sie `releaseEntry` der App, um eine andere kompilierte
   JavaScript-Datei innerhalb ihres Pakets auszuwählen.
2. Führen Sie `omnitron --json stack prepare-release <project> <stack> <release>` aus.
   Die Vorbereitung überprüft die Archive und stellt sie in einem privaten Verzeichnis
   bereit (Staging). Dies kann geschehen, während der Stack bereits Datenverkehr
   bedient. Eine erfolgreiche Vorbereitung kann `prepared: true`, `ok: false`,
   `state: "requires-stop"` melden. Die Dateien sind bereit, aber aktive Anwendungen
   verwenden noch den vorherigen Code. Bei einem lokalen Stack mit unabhängigem Owner
   bedeutet `declarations: "refresh-required"`, dass der Controller Deklarationen von
   genau diesem Kandidaten benötigt, bevor er die Beibehaltung prüfen kann. Ein
   Administrator führt `omnitron topology refresh <project> <stack> --release <release>`
   aus, während das aktuelle Deployment läuft. Prüfen Sie eventuelle Erfassungsfehler
   pro Anwendung. Prüfen Sie die Zulassung erneut und führen Sie
   `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`
   aus, um die tatsächlichen Ressourcen zu überprüfen, bevor Sie den Stopp einplanen.
   Eine Platzierung, die einen Stopp erfordert, meldet diesen Zustand weiterhin.
3. Notieren Sie die aktuelle Auswahl aus `omnitron --json stack status <project> <stack>`
   und stimmen Sie ein Wartungsfenster für die Anwendung ab. Um Datenbanken und andere
   Stack-Container weiterlaufen zu lassen, prüfen Sie
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` und führen
   Sie denselben Modus anschließend mit `--review <digest>` aus. Dadurch werden die
   Anwendungen gestoppt, die automatische Wiederaufnahme deaktiviert sowie die
   Infrastruktur-Eigentümerschaft und das ausgewählte Release beibehalten. Bestätigen
   Sie jedes Stopp-Receipt, bevor Sie fortfahren. Lassen Sie `--keep-infrastructure`
   nur weg, wenn der geprüfte Plan das Entfernen von Containern vorsieht. Halten Sie
   das vorherige Release oder den Arbeitsbaum für eine Wiederherstellung verfügbar.
4. Führen Sie `omnitron stack start <project> <stack> --release <release>` aus.
   Überprüfen Sie die Betriebsbereitschaft der Anwendung und die quellspezifischen
   Health-Checks. Ein anschließender einfacher Start, einschließlich der
   Controller-Wiederherstellung, wählt dasselbe Manifest aus. Bei einem Neuladen des
   Projekts bleibt der physische Release-Eintrag erhalten.

Der Controller speichert die ausgewählte ID und den Manifest-SHA-256 in SQLite. Der
Owner hält die Anwendungen im Fencing-Zustand, während sich ihre Definitionen ändern.
Verliert der Owner während des Wechsels eine Bestätigung, prüfen Sie den Stack, bevor
Sie einen expliziten Start zum Abschluss des Vorgangs auslösen. Geänderte oder fehlende
Release-Inhalte blockieren den Start.

Bevor Sie die Absturzwiederherstellung (Crash Recovery) des Controllers testen, prüfen
Sie, ob `execution.recovery.status` für die neue Generation `ready` lautet. Das Stoppen
oder Starten einer Anwendung macht das vorherige Zertifikat ungültig. Bei einem Absturz
vor dem nächsten Zertifikat bedient der residente Owner weiterhin seine Anwendungen,
während der Supervisor auf den Abgleich (Reconciliation) wartet. Siehe
[Wiederherstellung nach einem Backend-Absturz](./backend-handoff.md#recovery-after-a-backend-crash).

Für ein Rollback stellen Sie sicher, dass die betroffenen Anwendungen gestoppt sind,
und führen denselben Startbefehl mit der vorherigen Release-ID aus. War die
ursprüngliche Quelle der Arbeitsbaum, verwenden Sie
`omnitron stack start <project> <stack> --working-tree`. Diese Auswahl wirkt sich auf
spätere Neustarts aus. Datenbankmigrationen, externe Schreibvorgänge und Ereignisse,
die während der Ausfallzeit eingetroffen sind, erfordern einen eigenen
Kompatibilitäts- und Wiederherstellungsplan. Ein Code-Rollback stellt diese Daten
nicht wieder her.

Ein lokales Pinning erfordert einen verbundenen unabhängigen Execution-Owner unter
macOS oder Linux sowie den zum Build-Zeitpunkt erfassten Digest der ausführbaren
Node-Datei. Eine Allokation im Besitz eines anderen Controllers bezieht ihr Release
von diesem Controller. Ein lokales Gateway, das ein veränderliches statisches
Verzeichnis aus dem Arbeitsbaum ausliefert, kann diese Release-Auswahl nicht nutzen.
Eine Anwendung, die auf ein Skript oder einen Symlink außerhalb des Archivs angewiesen
ist, muss diese Abhängigkeit zunächst paketieren, bevor sie gepinnt werden kann.

### Anwendungen eines lokalen Stacks ändern {#changing-a-local-stacks-applications}

Verwenden Sie dieselbe Release-Vorbereitung, denselben geprüften Stopp und denselben expliziten Start, wenn ein lokaler Stack Anwendungen hinzufügt oder entfernt. Ein nicht fixierter Entwicklungs-Stack nutzt denselben Owner-Vertrag mit seiner registrierten Konfiguration. Der Owner muss `stoppedStackReconciliation@1` bereitstellen. Die CLI `stack prepare-release` und die Release-Zulassung in der Console zeigen an, welche beibehaltenen Registrierungen stillgelegt werden. Ein älterer Owner meldet das erforderliche Owner-Upgrade, bevor sich das ausgewählte Release ändert.

1. Bewahren Sie die vorherige Konfiguration, das Release und den Datenwiederherstellungsplan auf. Bereiten Sie die neue Konfiguration und das neue Release vor, einschließlich vollständiger Producer-Archive für alle importierten Anwendungen. Der Skript-Hash eines gemeinsam genutzten Workers allein fixiert nicht das SDK, das er importiert.
2. Prüfen und vollziehen Sie einen Stopp des **gesamten alten Stacks**. Sein beibehaltener Bestand umfasst auch Anwendungen, die bereits aus der Zielkonfiguration entfernt wurden. Verwenden Sie `--keep-infrastructure`, wenn die zugehörigen Datenbanken und andere Container erhalten bleiben müssen.
3. Starten Sie das neue Release explizit. Der Owner verifiziert die exakten gestoppten Generationen, gibt veraltete Source-Watches frei, aktualisiert beibehaltene Definitionen und legt Registrierungen außerhalb des Zielgraphen still. Anschließend lässt er den normalen, nach Abhängigkeiten geordneten Startvorgang zu. Logs, Artefakte und Infrastruktur bleiben erhalten.
4. Überprüfen Sie das beobachtete Release und den Zustand jeder Anwendung. Nach einer Controller-Unterbrechung inspizieren Sie den tatsächlichen Owner-Zustand und wiederholen den ausgewählten Start explizit. Eine Kaltwiederherstellung liest dieselbe SQLite-Auswahl. Boot und automatische Wiederaufnahme entfernen niemals eigenständig beibehaltene Anwendungen.

Für ein Rollback stoppen Sie den aktuellen Stack, stellen die vorherige Konfiguration wieder her und wählen explizit dessen vorheriges Release aus. Zuvor stillgelegte Registrierungen werden aus diesen ursprünglichen versiegelten Artefakten neu erstellt. Ein veralteter Plan, ein unbestätigtes Prozessende, eine unvollständige Operation oder ein fehlgeschlagener dauerhafter Schreibvorgang blockiert den Übergang; dies wird nicht als erfolgreiche Entfernung gewertet.

Ein separater Entwicklungs-Stack kann dann HMR bereitstellen, während ein Stack für gemeinsam genutzte Dienste seinen versiegelten Producer-Graphen beibehält. Das Aufteilen eines bestehenden gemischten Stacks erfordert weiterhin einen geprüften Stopp aller Anwendungen, die zu diesem alten Stack gehören. Dies bietet keinen dauerhaften öffentlichen anwendungsspezifischen Stopp oder eine anwendungsspezifische Quellenauswahl und macht einen Wechsel des gesamten Stacks nicht sicher, ohne die betroffenen gemeinsam genutzten Dienste zu prüfen.

### Entwicklungsmodus und ein ausgewähltes Release {#development-mode-and-a-selected-release}

Ein lokaler Stack kann entweder seinen registrierten Working Tree oder ein ausgewähltes Release ausführen. Ein lokaler Host, ein als `cwd` verwendeter Projekt-Checkout und `watch: true` bedeuten nicht, dass der laufende Code aus diesem Checkout stammt. Prüfen Sie die beobachtete Release-Identität und den Einstiegspunkt jeder Anwendung. Ein paketierter statischer Webserver führt kein Vite aus und bietet kein HMR; das Bearbeiten des Checkouts kann diesen Server nicht aktualisieren.

Die aktuelle dauerhafte Auswahl gilt für den **gesamten Stack**.
`stack start --working-tree` ändert spätere Starts für alle seine Anwendungen und erfordert einen geprüften Stopp dieses Stacks. `project reread` behält ein ausgewähltes Release bei. Derzeit gibt es keinen dauerhaften Wechsel pro Anwendung zwischen Working-Tree- und Release-Code. Ersetzen Sie keine installierte Payload und definieren Sie keinen Owner-Eintrag privat neu, um einen solchen Wechsel zu simulieren: Das umgeht die Auswahl und kann bei einer Wiederherstellung verloren gehen.

Ein zuverlässiger anwendungsspezifischer Übergang erfordert dieselbe persistierte Quellenauswahl bei Start, Reread und Diagnose zusammen mit einem Owner-Übergang, der auf die ausgewählten Anwendungen beschränkt ist. Er muss andere Prozessidentitäten bewahren, eine Controller-Unterbrechung überstehen und die vorherige Quelle für ein Rollback beibehalten. Solange dieser Vertrag nicht implementiert und qualifiziert ist, darf ein Stack mit gemeinsam genutzten wissenschaftlichen oder produktiven Diensten nicht als Frontend-Fix in den Entwicklungsmodus umgeschaltet werden.

### Eine Anwendung aus einem anderen Projekt verwenden {#use-an-application-from-another-project}

Ein Consumer kann eine Anwendung aus einem unabhängig erstellten Producer-Release fixieren. Das Producer-Release muss bereits im Release-Store des Controllers vorhanden sein. Ermitteln Sie dessen ID und exakten `manifestSha256` mit `omnitron --json release show <release-id>`; die Console zeigt denselben Digest unter **Releases → Built with → Manifest SHA-256** an. Hinterlegen Sie beide Werte in der Consumer-Konfiguration:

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

Erstellen Sie den Consumer über den regulären Befehl `omnitron release build`. Dieser prüft die Producer-Gates, Archivgröße und Digest, den eingefrorenen Einstiegspunkt, die Paketquelle und das Ausführungsziel. Ein altes Archiv ohne diese Einträge kann nicht importiert werden. Ein Consumer-Alias ändert den Anwendungsnamen in seinem Stack; es baut das Archiv nicht neu und ersetzt auch nicht das SDK des Producers. Der Consumer trägt die exakten Manifest-Bytes des Producers sowie dessen Archiv mit sich, sodass er eigenständig bleibt, falls das alleinstehende Producer-Release später aus dem Store entfernt wird. Verschachtelte Importe bewahren jede Producer-Referenz und ihre unabhängigen Gate-Ergebnisse.

Erweitern Sie unter **Releases → Artifacts** die Quelle einer Anwendung, um das Producer-Repository und dessen Commit, den SDK-Commit, das Target und die Manifest-Kette einzusehen. CLI-Text und JSON zeigen dieselbe anwendungsspezifische Herkunft an. Die Top-Level-Quellfelder des Consumers beschreiben weiterhin seinen eigenen Build. Dies sind aufgezeichnete Build-Eingaben; aktuelle Startbeobachtungen verbleiben im **Deployment state**.

Importierte Anwendungen nutzen derzeit eine verifizierte **lokale** Release-Installation. Bereiten Sie das Consumer-Release wie oben beschrieben vor und wählen Sie es aus. Die Node-Ausführungsdatei, ABI und Plattform des Producers müssen zum lokalen Execution Owner passen, und sein eigener Adapter sowie seine Abhängigkeiten müssen im Archiv verbleiben. Sein Standard-Arbeitsverzeichnis ist das installierte Paket. Ein explizites `cwd` kann externe veränderliche Daten angeben, darf jedoch keinen Runtime-Code oder Abhängigkeiten aus einem Entwicklungs-Checkout wieder einführen. Ein `releaseFrom`-Eintrag darf nicht zusätzlich `bootstrap`, `script`, `releaseEntry` oder `releaseRoot` überschreiben oder einen Watcher aktivieren.

Die Vorbereitung verifiziert Code, ohne den Producer-Bootstrap auszuführen. Voraussetzungen und Topologiedetails bleiben unbekannt, bis seine Deklaration über den normalen Anwendungslebenszyklus verfügbar ist; ein unaufgelöster Import wird explizit gemeldet. Beim Ersetzen eines ausgewählten Releases vergleichen Migrationsprüfungen das tatsächliche Producer-Paket und seine vorhandenen Migrationsdateien. Fehlende frühere Herkunftsdaten oder geänderte angewandte Migrationen blockieren das Update.

Ein Remote-Deployment einer importierten Anwendung wird vor Provisioning- oder Registrierungsänderungen abgelehnt. Es benötigt vom Producer erfasste Deployment-Deklarationen und einen kompatiblen Remote-Owner; ein lokaler Import gewährt diese Fähigkeiten nicht. Ältere lokale Owner können das verifizierte Paket ausführen, melden jedoch keine Startbestätigung. Das ausgewählte Release und die inspizierten Dateien bleiben nützliche Nachweise, werden aber jeweils nicht als bestätigte aktuelle Prozessidentität dargestellt.

### Ein Release-Artefakt in einen lokalen Docker-Dienst einbinden {#mount-a-release-artifact-in-a-local-docker-service}

Verwenden Sie `infrastructure.artifactVolumes`, wenn ein Dienst wie ein Gateway Dateien benötigt, die in einem Anwendungsartefakt ausgeliefert werden. Beispielsweise kann ein Gateway das Verzeichnis `dist/public` einer fixierten Anwendung namens `web` ausliefern:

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

Deklarieren Sie `web` unter `apps`. Setzen Sie `enabled: false`, wenn das Gateway deren Dateien ausliefert und der Stack keinen Web-Prozess starten soll. Der Release-Builder bindet das referenzierte Artefakt ein, prüft die Mount-Deklaration und erfasst alle deklarierten Migrationsprogramme. Für den Bau des ersten Consumer-Releases ist kein laufender Stack und keine bestehende Consumer-Installation erforderlich.

Bereiten Sie vor dem Start des Stacks das Consumer-Release vor und wählen Sie es aus. Omnitron verifiziert die installierte Payload und hängt deren Verzeichnis schreibgeschützt unter `target` ein. Die Stack-Diagnose in CLI und Console benennt die Anwendung, den Dienst und das Target, die noch auf ihre Auswahl warten. Die Topologie kann den deklarierten Dienst bereits anzeigen, bevor sein Artefakt installiert ist.

### Herkunft der ausführenden Anwendung auslesen {#read-the-executing-applications-origin}

Eine paketierte Anwendung kann den öffentlichen Einstiegspunkt `@omnitron-dev/omnitron/runtime` verwenden, um ihre dauerhafte Ausgabe mit den für ihren Start zugelassenen Bytes zu verknüpfen. Der normale Omnitron-Bootstrap stellt `RUNTIME_CONTEXT` über Titan Dependency Injection bereit, bevor Eager-Provider initialisiert werden. Dadurch wird Titan selbst keine Abhängigkeit auf Omnitron hinzugefügt.

`InstalledRuntimeContext` hat zwei explizite Zustände:

| Zustand | Bedeutung | Anwendungsverhalten |
| --- | --- | --- |
| `verified` | Der kompilierte Einstiegspunkt, die installierte Payload, das SDK-Binding, die Node-Ausführungsdatei und die zulässigen Optionen stimmen mit der privaten Installationsbestätigung überein. | Die Producer- und Consumer-Identität zusammen mit der neuen Ausgabe aufzeichnen. |
| `unavailable` | Die Entwicklungsumgebung oder eine Legacy-Installation verfügt über keinen kompatiblen Herkunftsvertrag. | Unbekannte Herkunft melden oder eine Operation ablehnen, die diese erfordert. |

Fehlerhafte Metadaten, eine veränderte Payload oder eine nicht passende Runtime lösen einen `RuntimeOriginVerificationError` aus. Diese Fehler werden niemals zu einem Zustand `unavailable`. Verifizierte Bootstrap-Kindprozesse müssen kompilierte Module aus derselben geprüften Installation laden. Die Entwicklung im Working Tree behält ihren gewöhnlichen Ladepfad bei.

Der verifizierte Kontext enthält `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` und `observedAt`. Importierte Artefakte behalten Release, Manifest, Archiv, Projekt-Commit und SDK-Commit des ursprünglichen Producers bei. Der Consumer erfasst das ausgewählte Release und den Anwendungs-Alias separat. Die lokale Vorbereitung und die Remote-Bestätigungserzeugung verwenden dieselbe Herkunftszuordnung. Wenn ein kompatibler Owner ein Consumer-Binding verifiziert, gruppieren CLI und Console dessen Anwendungen unter diesem ausgewählten Release und behalten jeden ursprünglichen Producer in den erweiterten Nachweisen bei. Unterschiedliche Producer innerhalb eines Consumer-Releases werden daher nicht fälschlicherweise für widersprüchliche Deployments gehalten. Fehlende oder fehlerhafte Consumer-Nachweise werden niemals zu einer bestätigten Auswahl; Legacy-Startbestätigungen behalten ihre ursprüngliche Bedeutung.
Remote-Importe unterliegen weiterhin den oben beschriebenen Deployment-Einschränkungen.

`ownerAttestation` ist explizit `null`: Die Verifizierung der Start-Payload ist weder eine Prozess-Owner-Startbestätigung noch eine fortlaufende Verifizierung des laufenden Speichers. Ein älterer Owner kann die Anwendung ausführen, während ihre Startidentität ungemeldet bleibt. Das Anwendungs-SDK kann keine nicht unterstützten Owner-Fähigkeiten hinzufügen.

Rufen Sie bei einem eigenständigen kompilierten Skript `verifyInstalledRuntime(new URL(import.meta.url))` auf, bevor Sie mit der Arbeit beginnen. Dies verifiziert den tatsächlichen Skript-Einstiegspunkt; Umgebungsvariablen, der Git-HEAD eines Quell-Checkouts und eine Paketversion sind kein Ersatz dafür.
Browser-DTOs können `ArtifactIdentity`, `assertArtifactIdentity` und `parseArtifactIdentity` aus `@omnitron-dev/omnitron/runtime/identity` verwenden, ohne Dateisystem- oder Prozess-APIs zu importieren. Das Parsing validiert die sechs Identitätsfelder; es lässt kein Artefakt zu und beweist nicht, dass ein Aufrufer wahrheitsgemäße Metadaten geliefert hat.

Bei einem Datensammler schließen Sie eine Ingestion-Sitzung mit diesem Kontext ab, bevor Sie einen externen Stream öffnen, und bewahren Sie diese Sitzungsidentität über die nachgelagerte Verarbeitung hinweg auf. Versehen Sie historische Zeilen oder Nachrichten eines anderen Producers nicht nachträglich mit dem Etikett der aktuellen Aggregator-Runtime. Halten Sie fehlende historische Nachweise explizit fest.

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

`releaseFileHashes` lehnt Symlinks ab. Der Archiv-Writer unterstützt außerdem interne relative Verknüpfungen für Abhängigkeitsgraphen, sortiert Einträge, bewahrt Ausführungsbits und entfernt Dateisystem-Zeitstempel. Die exklusive Erstellung schützt ein bestehendes Release, wenn zwei Builder gleichzeitig fertig werden.

## Erstellen und prüfen {#build-and-inspect}

Registrieren Sie das Projekt und committen Sie dessen `pnpm-lock.yaml`. Der ausgewählte Projekt-Commit bestimmt, wie der Controller das Framework bezieht.

- **Paket-Registry.** Deklarieren Sie `@omnitron-dev/omnitron` in einem Workspace-Importer.
  Der Controller löst die Registry-Konfiguration des Projekts auf, gleicht die
  Originalarchive mit den SHA-512-Digests des Lockfiles ab, verifiziert deren
  gemeinsamen Quell-Commit und prüft die installierten Paketdateien. Ein benachbarter
  Omnitron-Checkout ist nicht erforderlich. Archive müssen ein vollständiges `gitHead`
  enthalten; ältere Pakete ohne diesen Nachweis können ihren Framework-Commit nicht
  belegen. Registry-Zugangsdaten gehören in die Konfiguration des Paketmanagers,
  nicht in das Release-Manifest.
- **Committete Framework-Archive.** Ein Workspace kann lokale Framework-Tarballs
  in Git pinnen. Geben Sie den exakten Quell-Commit mit `--omni-commit <sha>` an.
  Der Release-Builder erstellt diesen Commit unabhängig aus der ausgewählten Quelle,
  vergleicht die Paketinhalte mit den Archiven, prüft deren Lockfile-SHA-512-Digests
  und verifiziert die installierten Paketdateien. Weder ein Hosting-Anbieter noch ein
  Branch-Name ist zwingend erforderlich. Ein vom konsumierenden Projekt geschriebenes
  Manifest kann die Paketherkunft nicht allein nachweisen.
- **Verlinkter Checkout.** Richten Sie für die Framework-Entwicklung Workspace-Links
  auf einen einzelnen Omnitron-Checkout aus. Der Controller erstellt die verlinkten
  Pakete aus seinem sauberen Klon. Das Mischen verlinkter Framework-Pakete und
  Registry-Framework-Pakete führt zum Fehlschlagen des Builds.

### Build-Ergebnis lesen {#read-the-build-result}

Ein gespeichertes Manifest bedeutet, dass die Paketierung abgeschlossen wurde; es
bedeutet nicht, dass das Release seine Prüfungen bestanden hat. CLI und Console
interpretieren dieselben aufgezeichneten Gate- und Artefakt-Ergebnisse.
`release build` beendet sich nur dann mit **0**, wenn jede aufgezeichnete Prüfung
bestanden wurde und kein Artefakt fehlgeschlagen ist, mit **1** bei einer
fehlgeschlagenen Prüfung oder einem fehlgeschlagenen Artefakt und mit **2**, wenn
Prüfungen fehlen oder nicht abgeschlossen wurden (einschließlich `--skip-gates`,
Timeouts und abgebrochener Prüfungen). Ein Fehlschlag hat Vorrang vor nicht
abgeschlossenen Prüfungen. Signale und frühere Build-Ausnahmen behalten ihre
üblichen Exit-Codes ungleich null.

Die Console markiert einen nicht erfolgreichen Build als fehlgeschlagen, zeigt den
konkreten Gate- oder Artefakt-Grund an und bewahrt Release-ID, Manifest, Logs sowie
Einzelergebnisse zur Diagnose auf. Erfolgreiche Build-Prüfungen autorisieren noch
kein Deployment: Bei der Auswahl des Releases werden weiterhin Ziel-, Quell-,
Runtime-, Rollen- und Lifecycle-Zulassungsprüfungen ausgeführt.

### SDK-Quelle auswählen {#choose-an-sdk-source}

Repository-Speicherort und Vertrauen sind getrennte Aspekte. Omnitron verwendet Git
anstelle der API eines Hosting-Anbieters, um die Quellhistorie zu prüfen. GitHub,
GitLab, private Server, Mirrors und lokale Repositories nutzen denselben Vertrag.
Das Repository des offiziellen Pakets ist ein durch dessen Metadaten vorgegebener
Standardwert, keine Plattformanforderung.

Bewahren Sie die Projektstandards neben den bestehenden Release-Gates in der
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
vollständiges `refs/heads/...` verlangt, dass der exakte Commit zu diesem Branch
gehört; ein vollständiges `refs/tags/...` verlangt, dass er diesem Tag entspricht.
Das Weglassen impliziert nicht `main`. Die Konfiguration wird aus dem ausgewählten
Projekt-Commit gelesen. Die Auswahl folgt einer festen Reihenfolge: ein Build-Override,
committetes `omnitron.framework` und danach die Repository-Metadaten des im Lockfile
fixierten Framework-Pakets. Legacy-Pakete ohne Repository-Metadaten verwenden das im
Builder-Paket deklarierte Repository. Verlinkte Entwicklung nutzt ihren verlinkten
Checkout, sofern keine explizite Quelle ausgewählt wird. Eine ungültige explizite
Konfiguration schlägt fehl, statt stillschweigend eine andere Quelle zu wählen.

Ein gezieltes Override pro Build ersetzt diese Auswahl:

Über Console oder RPC erfordert die Auswahl eines anderen SDK-Repositories oder die
Angabe eines nicht leeren Umgebungs-Overrides eine aktuelle Administrator-Sitzung und
einen dauerhaften Audit-Eintrag, bevor der Build startet. Quellskripte und
Umgebungseinstellungen für Git, Paketmanager oder Interpreter können Code als
Betriebssystem-Benutzer des Controllers ausführen. Das Audit protokolliert die Namen
der Umgebungsvariablen, niemals deren Werte. Ein leeres Umgebungsobjekt stellt kein
Override dar. Operatoren können registrierte Projekte weiterhin mit den committeten
Quelleinstellungen und der bestehenden Controller-Umgebung bauen. Die lokale CLI
arbeitet mit den bestehenden Zugriffsrechten des aufrufenden Betriebssystem-Benutzers;
die Umgebungsvalidierung gilt weiterhin.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrationen und Browser-Formulare können dieselbe Anfrage mit der reinen Funktion
`parseFrameworkSource` aus `@omnitron-dev/omnitron/release-source` validieren. Sie
gibt den `FrameworkSource`-Vertrag zurück und weist unbekannte Felder, mehrdeutige
Refs sowie Zugangsdaten zurück; sie ruft keinen Code ab und erteilt keine
Build-Berechtigung.

Der Build-Dialog der Console stellt dieselben Optionen unter **SDK source** bereit.
Reguläre Builds benötigen keine zusätzlichen Felder. CLI und Console melden das
ausgewählte Repository, den Ref und den exakten Commit im Build-Fortschritt. Overrides
werden zusammen mit der Build-Anfrage aufgezeichnet, und das resultierende Manifest
hält das aufgelöste Repository, den exakten Commit sowie jeden erforderlichen Ref
fest. Die Console deaktiviert Overrides ohne aktuellen Administratorzugriff oder
wenn ein älterer Controller keine Unterstützung meldet; solche Controller behalten
ihr bisheriges Verhalten zur Quellenauswahl bei.
Zugangsdaten müssen im SSH-Agent oder Credential-Helper von Git bleiben; URLs mit
Passwörtern oder HTTP-Tokens werden zurückgewiesen, bevor die Anfrage protokolliert
wird.

Registry-Downloads nutzen die eigene Konfiguration, Authentifizierung und den eigenen
HTTP-Client von pnpm. Der saubere ausgewählte Workspace liefert `pnpm-workspace.yaml`
und `.npmrc`; die Benutzerkonfiguration liefert Zugangsdaten einschließlich
benutzerspezifischer `tokenHelper`-Befehle. Scope-Registries, TLS- und Proxy-Optionen
folgen derselben Rangfolge wie die Frozen-Installation. Die Download-Verifizierung
führt niemals Paket-Lifecycle- oder `.pnpmfile`-Hooks aus. Die ursprünglichen
komprimierten Bytes müssen mit dem committeten SHA-512 übereinstimmen, bevor ihr
Inhalt die Paketidentität feststellen darf.

Betreiben Sie den Controller in einer regulären Umgebung ohne Git-Repository- oder
Git-Objekt-Umleitungen wie `GIT_DIR` oder `GIT_OBJECT_DIRECTORY`. Die
Quellenverifizierung lehnt diese Overrides ab, da sie verändern können, welches
Repository geprüft wird. Der Release-Executor erbt vorhandene Umgebungsschlüssel.
Eine interne Registry-Anfrage, die das Entfernen eines Schlüssels erfordert, wird
abgelehnt, bevor ein Worker gestartet wird; eine Teilumgebung wird nicht als
isolierte Prozessumgebung behandelt. Git-Credential-Helper und SSH-Konfiguration
bleiben verfügbar.

### Aus lokalen Quellen erstellen {#build-from-local-sources}

Der lokale Git-Checkout des registrierten Projekts liefert den ausgewählten Commit;
ein erreichbarer Projekt-Hosting-Dienst ist nicht erforderlich, um diese lokalen
Eingaben zu klonen. Verwenden Sie ein lokales SDK-Repository explizit, wenn dessen
Commit nur auf der Build-Maschine verfügbar ist:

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
vollständigen Offline-Build diese Abhängigkeiten und alle Gate-Fixtures zuerst vor.

Die Quellenveröffentlichung ist eine separate Beobachtung zur Build-Zeit. Ein lokales
Repository kann eine gültige Build-Eingabe sein, ohne remote veröffentlicht zu sein.
Ein Netzwerkfehler oder eine nicht verfügbare Commit-Historie gilt als **unverified**,
nicht als Nachweis, dass ein Commit unveröffentlicht ist. Zwischengespeicherte
Remote-Tracking-Branches allein belegen keine Veröffentlichung. Die Richtlinie
`release.requireOnRemote` des Stacks entscheidet, ob für das Deployment eine
bestätigte Remote-Veröffentlichung erforderlich ist. Ist sie weggelassen oder
`false`, ist die Veröffentlichung keine Voraussetzung; ein Release muss dennoch
jede andere Anforderung erfüllen. Ein explizites `true` bleibt durchgesetzt, auch
für importierte Producer. Quellen-Overrides überspringen weder Gates noch
Prüfsummenkontrollen oder diese Richtlinie. Diese Zustände zeigen niemals an, wo
eine Anwendung läuft. Die Offline-Nutzung setzt außerdem voraus, dass die ausgewählten
Quellen, Abhängigkeiten und deklarierten Gates in dieser Umgebung verfügbar sind.

In der Console weisen **Releases → Built with** und der CLI-Befehl
`omnitron release show` die Framework-Quelle und die Paketanzahl aus. Verwenden Sie
in der CLI `--json`, um die aufgezeichneten npm-Versionen und Integritäts-Digests
zu prüfen. Auf einem Remote-Stack erfordert ein Registry-Release einen verifizierten
Execution-Owner und ein kompatibles Node-Ziel. Sein Anwendungs-SDK bleibt exakt der
vom Producer identifizierte gepackte Abhängigkeitsgraph; es muss nicht denselben
SDK-Commit wie der Owner teilen. Ein Backend-Upgrade allein kann einen älteren
Owner für die Anwendungen verantwortlich belassen.

Die Release-Zulassung beschafft native Nachweise über dieselben registrierten
SSH-Zugangsdaten, dieselbe Host-Verifizierung und denselben privaten Netron-Endpunkt
wie die Installation. Sie leitet die Kompatibilität nicht aus der öffentlichen
Daemon-Version ab und verlangt auch nicht, dass eine Anwendung das SDK des
Controllers verwendet. Die aktuelle Remote-Prüfung für verwaltete Owner unterstützt
Linux-systemd-Installationen; eine lokale Installation verifiziert ihren residenten
Owner und die native ausführbare Datei auf dem lokalen Host. Ein geänderter Owner
oder Controller-Grant macht den Nachweis ungültig. Ein nicht verfügbarer Owner, ein
unvollständiges Ziel oder ein gekoppelter Daemon führt vor jeder Migration und jedem
Anwendungsneustart zu einer Ablehnung. Beheben Sie den angegebenen Zustand und
wiederholen Sie die Release-Prüfung; das Ändern eines Build-Stempels stellt keine
Kompatibilität her.

Fixieren Sie `--project-commit`, um einen Build zu reproduzieren. Bei verlinkten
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

`--for <stack>` bindet das statische Bundle für die Gateway-Umgebung dieses Stacks
ein. Das Deployment behält die von laufenden und gestoppten Gateways eingehängten
Build-Verzeichnisse bei, einschließlich älterer Gateways, die einen Build direkt
einhängen. Ein fehlender Link `current-<project>-<stack>` identifiziert keinen
anderen Build: Der ursprüngliche Mount bleibt vor der Aufbewahrungsbereinigung
geschützt. Bestehende Browser-Tabs behalten den Zugriff auf ihre über Content-Hash
adressierten Assets, wenn ein neuerer Build veröffentlicht wird.

`--keep-source` behält die Build-Klone nach erfolgreichem Abschluss bei.
`--skip-gates` verzeichnet die Gates als nicht ausgeführt; dadurch entsteht kein
verifiziertes Release, das für einen Stack geeignet wäre, der diese Gates erfordert.

Um die bestehenden Prüfungen des Workspaces als Release-Gates auszuführen,
deklarieren Sie deren Skriptnamen in der `package.json` des Workspaces. Setzen Sie
beispielsweise `"omnitron": {"release": {"gates": ["typecheck", "test"]}}`, wenn
beide Skripte vorhanden sind. Jedes Skript wird der Reihe nach über `pnpm run`
ausgeführt. Ein fehlgeschlagenes oder unterbrochenes Skript lässt jedes nachfolgende
Gate als `not-run` markiert zurück. Verwenden Sie eine Gate-Definition pro Workspace.
Ein Projekt, das sowohl diese Liste als auch `scripts/gates.mjs` bereitstellt,
besteht die Validierung nicht.

Lesen Sie vor dem Deployment die Gate-Ergebnisse und die Artefaktliste. Das Manifest
beschreibt, was gebaut wurde; der Audit-Trail des Daemons beschreibt, welches
Release ein Stack übernommen hat.

## Verstehen, was gebaut wurde und was läuft {#understand-what-is-built-and-what-is-running}

Ein Projekt besitzt mehrere Stacks. Ein Release ist ein gespeicherter Build, der auf mehreren Stacks bereitgestellt werden kann; durch das Erstellen oder Herunterladen werden noch keine Anwendungen gestartet. Halten Sie diese Beobachtungen getrennt:

| Nachweis | Was er belegt |
| --- | --- |
| Release-Manifest | Quell-Commits, Build-Gates und paketierte Artefakte |
| Aktuelles Stack-Inventar | Beobachteter Prozessstatus, Anwendungsanzahl und Erreichbarkeit der Nodes |
| Letztes aufgezeichnetes Deployment | Der letzte `stack.start`-Audit-Datensatz für diesen Stack |
| Attestierung | Was Probes auf welchem Stack und zu welchem Zeitpunkt gemessen haben |
| Git-Veröffentlichungs-Snapshot | Das zum Build-Zeitpunkt aufgezeichnete Ergebnis der Quell-Veröffentlichung; neue Builds fragen das deklarierte Origin ab |

Wählen Sie in der Console das Projekt aus und öffnen Sie **Releases**. **Deployment-Status** listet die Stacks des Projekts, das Placement, die Anzahl der laufenden/konfigurierten Anwendungen sowie das letzte aufgezeichnete Deployment auf. Dieselbe Ansicht erscheint in den Release- und Stack-Details. Stack- und Release-Links verbinden diese Ansichten miteinander. Die Artefaktliste zählt den Speicher auf dem Controller innerhalb des ausgewählten Projektfilters. Sie gibt nicht die Anzahl aktiver Deployments an. **Hohe Host-Last** verzeichnet einen Fünf-Minuten-Load-Average eines Build-Hosts oberhalb der Anzahl seiner CPU-Kerne zum Zeitpunkt des Abschlusses der Prüfungen; Gate-Ergebnisse bleiben davon getrennt.

Beispielsweise beschreiben `dev: stopped, Apps 0/6` und `test: running, Apps 6/6` zwei konfigurierte Stacks, bei denen nur der Remote-Stack läuft. Ein historisches Release neben `test` beweist nicht, dass diese Prozesse nach späteren Updates weiterhin diesen Build verwenden. Aktualisierte Owner melden verifizierte Launch-Receipts: Die Release-ID, der ursprüngliche Manifest-SHA-256, der Artefakt-SHA-256, die Launch-ID und der Verifizierungszeitpunkt werden mit jeder Prozessbeobachtung mitgeführt. Die Console zeigt **Launch-Release verifiziert** nur dann an, wenn jede beobachtete laufende Anwendung über vollständige, konsistente Launch-Nachweise verfügt. Fehlende Peers, veraltete Owner, widersprüchliche Manifeste und gemischte Releases bleiben explizit sichtbar. Ein Receipt identifiziert das beim Launch zugelassene Artefakt; es prüft nicht fortlaufend bereits in den Speicher geladenen Code. Leiten Sie die Launch-Identität niemals aus dem letzten Audit-Datensatz, einem Verzeichnisnamen oder einem Build-Cache-Marker ab. Ein nicht erreichbarer Node oder eine fehlgeschlagene Inventaranfrage bleibt unbekannt – nicht gestoppt oder leer. Launch-Receipts vertrauen dem Node, seinem Prozess-Owner und dem lokalen Dateisystem; sie sind keine signierten Remote-Attestierungen gegen einen kompromittierten Host oder einen anderen Prozess mit denselben OS-Benutzerrechten.

Der Owner meldet außerdem die aktuelle `generation` der Anwendung, unabhängig von der `launchId` ihres Receipts. Der gemeinsame Reader verlangt, dass diese übereinstimmen, wenn der Owner eine Generation liefert. Dies umfasst Thread-Worker, Prozess-Pools und reine Worker-Anwendungen, die keine einzelne Haupt-PID haben; `pid: null` bedeutet nicht, dass eine solche Anwendung gestoppt wurde. Der Austausch eines Child-Prozesses macht das aktuelle Receipt ungültig. Bei installierten Anwendungen wiederholt der automatische Austausch vor dem Spawning die ursprüngliche Prüfung der ausführbaren Datei und der Loader-Umgebung. Sobald sich die Mitgliedschaft stabilisiert hat, prüft der Owner das installierte Release erneut und bestätigt ausschließlich die exakten, aktiven Supervisor-Children und Pool-Worker, die während dieser gesamten Prüfung beobachtet wurden. Eine geänderte Datei, eine fehlgeschlagene Zulassung, ein fehlender Worker oder ein gleichzeitiges Stoppen belässt den Grund explizit auf **nicht gemeldet**. Normales Worker-Recycling kann daher wieder ein verifiziertes Receipt erlangen, ohne dass die gesamte Anwendung neu gestartet werden muss. Ein teilweise abgeschlossenes Resizing kann die tatsächlichen Mitglieder bestätigen; Readiness und die angeforderte Worker-Anzahl bleiben getrennte Beobachtungen.

Eine veraltete oder fehlerhafte Generation lässt sich nicht durch eine positive PID retten. Ältere Owner ohne Generation behalten ihre PID-basierte Erfassung bei; Anwendungen ohne Haupt-PID bleiben **nicht gemeldet**, bis ein aktualisierter Owner ihren Launch beobachten kann. Ein Backend-Update allein kann diesen fehlenden Nachweis nicht nachträglich erzeugen. Bei verteilten Stacks trägt jedes physische Replikat seine eigene Generation und sein eigenes Receipt; eine aggregierte Zeile ersetzt niemals ein nicht verfügbares Replikat.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Dieser schreibgeschützte Befehl verwendet dasselbe Modell wie die Console. Exit-Code `0` bedeutet, dass die verfügbaren Beobachtungen den Bericht auflösen; `2` bedeutet unvollständige Nachweise, einschließlich eines nicht gemeldeten aktuellen Releases oder einer nicht verfügbaren Historie bzw. eines nicht verfügbaren Inventars; `1` bedeutet einen Befehlsfehler. JSON trennt `inventory`, `history` und das stackbezogene `runningRelease`. Das ältere `list`- und `show`-JSON behält `deployedOn` aus Kompatibilitätsgründen bei und kennzeichnet dessen Bedeutung mit `deploymentEvidence: "audit-history"`.

Wenn Launch-Nachweise fehlen oder sich eine Installation möglicherweise geändert hat, verwenden Sie **Installierte Dateien prüfen** in der Deployment-Status-Zeile des Stacks oder `--inspect-installed` in der CLI. Dies ist eine explizite, schreibgeschützte Operation, die Viewern zur Verfügung steht; sie läuft niemals während des Status-Pollings und startet niemals Anwendungen neu. Der Node bindet seinen Lesevorgang an aktuelle Owner-Beobachtungen des Prozesses, der Startzeit und des Einstiegspunkts und hasht anschließend die aufbewahrten Archive sowie den aktuellen Bootstrap. Der Controller gleicht den SHA-256 **und die Byteanzahl** des Archivs mit jedem passenden Projektmanifest ab.

Das Ergebnis trennt ein aufbewahrtes Basis-Release von installierten Modifikationen. Ein geänderter Bootstrap oder ein anderer gemeldeter Framework-Build gilt als **modifiziert**. Wiederverwendete Artefakte können zu mehreren Releases passen: Alle Kandidaten bleiben als mehrdeutig sichtbar. Ein passender Bootstrap ist nur eine Teilprüfung der Installation; andere Dateien und der geladene Speicher sind damit nicht nachgewiesen. Datenträgerbeobachtungen erzeugen niemals Launch-Receipts. Fehlende Archive, nicht unterstützte Node-Backends, nicht verfügbare Build-Stempel, Katalogfehler und Änderungen während der Prüfung bleiben explizit sichtbar, statt zu einem falschen Treffer zu werden. JSON fügt eine separate `installed`-Sammlung hinzu, ohne `runningRelease` zu verändern; Modifikationen, Mehrdeutigkeit oder eine unvollständige Prüfung führen ebenfalls zum Exit-Code `2`.

Die Prüfung ist begrenzt: ein Scan pro Node, höchstens 32 Anwendungs-Handles, acht Archive pro Installation, 512 MiB pro Archiv und 2 GiB Archiveingabe pro Node. Archiv-Unterprozesse haben ein Zeitlimit von zehn Sekunden und eine begrenzte Ausgabe; die Datenträgerarbeit des Nodes hat ein Zeitlimit von 45 Sekunden. Ein Stack prüft höchstens 16 Nodes mit vier gleichzeitigen Anfragen und meldet alle Nodes, die aufgrund des Zeitbudgets ausgeschlossen wurden. Größere Installationen oder fehlende Quellen erfordern eine separate Integritätsuntersuchung. Vom Viewer werden keine Dateipfade, Umgebungsvariablen oder Archivinhalte akzeptiert.

Die neutrale Kennzeichnung **Historie: test** steht für ein aufgezeichnetes Deployment. **Git: Veröffentlichung erfasst** bedeutet, dass das Manifest ein positives Ergebnis der Quell-Veröffentlichung verzeichnet hat. **Git: unveröffentlichte Quelle** bedeutet, dass ein negatives Ergebnis aufgezeichnet wurde, einschließlich einer explizit lokalen Quelle. **Git: unverifiziert** bedeutet, dass der Builder die Veröffentlichung nicht feststellen konnte. Diese Kennzeichnungen beschreiben Quellnachweise, nicht die Ausführung auf localhost, den Upload-Status im Artefaktspeicher oder die aktuelle Verfügbarkeit eines Git-Servers.

Neue Builds fragen die aktuellen Branches und Tags des deklarierten Origins ab. Zwischengespeicherte Remote-Refs allein können keine Veröffentlichung belegen. Ältere Manifeste behalten die schwächere Remote-Tracking-Beobachtung ihres Builders bei; ein Upgrade der Console stärkt oder überschreibt diese Receipts nicht. Führen Sie einen Rebuild durch, um die neue Beobachtung zu erhalten. Die bestehende Stack-Richtlinie `requireOnRemote` wertet weiterhin das aufgezeichnete Ergebnis aus, sodass ein Upgrade angeheftete Releases oder ein Rollback nicht stillschweigend ungültig macht.

Importierte Konfigurationen behalten ihren Runtime-Namespace bei. Der Deployment-Status verknüpft diesen Namespace mit dem kanonischen Projekt/Stack und wählt den neuesten Datensatz aus. Widersprüchliche Datensätze oder ungültige Zeitstempel bleiben explizite Unsicherheit; es ist keine zusätzliche Projektregistrierung erforderlich.

Der browser-sichere Einstiegspunkt `@omnitron-dev/omnitron/release-reading` exportiert `readReleaseDeploymentState`, `stackDeploymentHistory` und `readSourcePublication` für andere Clients. Er setzt die bestehenden Stack- und Audit-APIs zusammen, ohne etwas bereitzustellen, zu starten, zu stoppen oder zu deployen.

## Abhängigkeitsidentität {#dependency-identity}

Führen Sie für die lokale SDK-Entwicklung `omnitron sdk init` aus, um den verwalteten pnpm-Hook zu installieren oder zu aktualisieren. Relative `file:`- und `link:`-Overrides werden im Entwicklungsprofil aus dem Consumer-Workspace aufgelöst, einschließlich transitiver Abhängigkeiten. Verwenden Sie `omnitron sdk registry` für veröffentlichte Pakete oder `omnitron sdk vendored` für eingecheckte Archive.

Das lokale Bundle enthält Workspace-Pakete und lokale `file:`-Archiv-Overrides. Es fragt pnpm nach den effektiven Overrides, validiert den Paketnamen jedes Archivs und zeichnet dessen Version sowie den SHA-256 in `BUNDLE.json` auf. Das Ziel installiert genau dieselben Bytes. Ein fehlendes Archiv oder ein Archiv außerhalb seines Quell-Workspace lässt den Build fehlschlagen, anstatt stillschweigend das veröffentlichte Paket auszuwählen. Die Kopie wird vor Abschluss des Bundles erneut verifiziert; eine Änderung eines Archivs während des Packens lässt den Build fehlschlagen. Archivinhalte, Auflösungs-Konfiguration und Lockfiles fließen ebenfalls in den Anwendungs-Build-Cache ein, einschließlich Ersetzungen mit derselben Version.

Direkte Abhängigkeiten und optionale Abhängigkeiten verwenden dasselbe Override wie transitive Consumer. Registry-Versions-Overrides bleiben ebenfalls erhalten. Plattformspezifische Binärdateien werden auf dem Ziel installiert; ein macOS-`node_modules`-Baum wird niemals nach Linux kopiert. Aktualisieren Sie nach der Veröffentlichung einer Abhängigkeit auf npm deren Version und Lockfile, entfernen Sie das lokale Archiv-Override und verifizieren Sie eine saubere Installation vor dem Deployment.

### Eine Abhängigkeit aus der Registry verifizieren {#promoting-a-dependency-from-npm}

Vergleichen Sie bei einem koordinierten Xec- oder Kysera-Release jede exakte Version mit dem gespeicherten SHA-512 des Publishers. Ein akzeptierter Upload, ein Distribution-Tag und ein herunterladbarer Tarball können zu unterschiedlichen Zeitpunkten sichtbar werden. Laden Sie nach Paketname und exakter Version aus einem frischen Cache herunter, um denselben Index wie bei einer Installation zu verwenden. Wenn dieser Lesevorgang `ETARGET` zurückgibt, nachdem npm den Upload akzeptiert hat, behalten Sie das ursprüngliche Receipt bei und wiederholen Sie den Lesevorgang, während sich der Registry-Index aktualisiert.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Vergleichen Sie den SHA-512 der heruntergeladenen Bytes sowohl mit der Registry-Integrität als auch mit dem Vorbereitungs-Receipt. Sobald der gesamte Batch übereinstimmt, aktualisieren Sie die Manifeste und das Lockfile gemeinsam. Halten Sie jede Ausnahme vom Mindest-Release-Alter auf eine exakte, verifizierte Paketversion beschränkt. Führen Sie zwei Builds aus separaten sauberen Checkouts mit derselben Node-Programmdatei, pnpm-Version und demselben Ziel aus. Vergleichen Sie die Runtime, Anwendungsarchive und statischen Assets und testen Sie anschließend die Zulassung der resultierenden Archive gegen die Ziel-Runtime. Aktive Release-Registrierungen verweisen weiterhin auf ihre ursprünglichen Digests.

### Einen Remote-Transfer verfolgen {#following-a-remote-transfer}

Öffnen Sie **Deployments** im Projekt-Workspace oder führen Sie `omnitron --json stack progress <project> [stack]` aus. Jeder Remote-Stack-Start weist der Bereitstellung und Auslieferung über seine Nodes hinweg eine Operations-ID zu. Erweitern Sie **Transferdetails**, um diese ID, den Zeitstempel oder das ausgewählte Release zu kopieren. Zwei Stacks, die sich einen Host und einen Anwendungsnamen teilen, haben getrennte Beobachtungen. Der jeweils neueste Bericht für jeden Stack, Node und jede Anwendung wird im Controller-Speicher vorgehalten. Ein früherer Controller kann Berichte ohne Workspace-Identität liefern. Die Console hält diese hinter einem expliziten Bedienelement. Verwenden Sie **Audit** für aufgezeichnete Starts und **Releases** für Nachweise darüber, welches Artefakt ein Prozess geladen hat.

## Verknüpfte Quell-Checkouts validieren {#validate-linked-source-checkouts}

Entwicklungsanwendungen können sich einen benachbarten Omnitron-Checkout teilen. Der Release-Builder reproduziert dieses relative Layout mit sauberen Klonen angehefteter Commits. Anwendungs-Tooling kann dieselbe Validierung über den reinen Node-Einstiegspunkt `@omnitron-dev/omnitron/source-layout` nutzen:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Der Planer lehnt mehrere externe Quell-Roots, Nicht-Workspace-Ziele und Layouts ab, die aus dem isolierten Build-Verzeichnis ausbrechen. Das Tooling muss außerdem prüfen, dass die installierten Links und Paketmanifeste existieren. Veröffentlichte Abhängigkeiten benötigen kein Layout mit benachbartem Checkout. Ersetzen Sie diese Validierung nicht durch eine zulässige Anzahl von Links: Das Hinzufügen eines Framework-Moduls ändert nichts daran, ob ein Layout reproduzierbar ist.

## Das bereitgestellte System verifizieren {#verify-the-deployed-system}

Eine Attestierung protokolliert, was Probes über ein Release auf einem benannten Stack gemessen haben.
Ein erfolgreicher Build allein belegt noch nicht, dass die bereitgestellte Anwendung funktioniert.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` stellt die eigenen Probes des Releases auf dem Node des Stacks bereit und führt sie
unter dessen Deployment-Lease aus. Das Projekt liefert die Implementierung der Probes.
Der Daemon protokolliert die Ergebnisse sowie die Herkunft der Probe-Quellen.

Um stattdessen ein bereits erfasstes Ergebnis zu übermitteln:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Verwenden Sie einen Eingabemodus: `--on-node` oder `--from`. Der Daemon prüft die Aktualität
der Attestierung anhand der Deployment-Historie. Ein protokolliertes Fehlschlagen einer Probe
bleibt ein Fehler; das Speichern des Ergebnisses macht daraus kein bestandenes Gate.

## Ein Release zwischen Maschinen übertragen {#move-a-release-between-machines}

Konfigurieren Sie `releaseStore` in der Daemon-Konfiguration und bewahren Sie die zugehörigen
Zugangsdaten im Vault auf. Die Übertragungsbefehle verwenden den Artifact Store:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Ein Pull prüft das empfangene Release, bevor es lokal verfügbar gemacht wird.
`--root <dir>` ändert das lokale Release-Stammverzeichnis. `push --repair` schreibt Objekte neu,
wenn ein Store als beschädigt erkannt wurde; dabei handelt es sich um einen expliziten Reparaturvorgang.

### Privates S3 auf einem Build-Node {#private-s3-on-a-build-node}

Ein einziger S3-Bucket kann Builder auf verschiedenen Maschinen bedienen. Verwenden Sie dessen HTTPS-Endpunkt, wenn die Builder ihn direkt erreichen können. Für einen an Loopback gebundenen MinIO-Dienst konfigurieren Sie den Builder auf dem Storage-Host mit seinem lokalen Endpunkt. Auf anderen Buildern fügen Sie in der Daemon-Konfiguration eine SSH-Route zu demselben Bucket hinzu. Omnitron verwendet Xec, um für jede Übertragung einen privaten Weiterleitungs-Socket zu öffnen. CLI, Build-Jobs und Console nutzen dieselbe Konfiguration.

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

Das SSH-Dienstkonto benötigt lediglich eine lokale Weiterleitung an die deklarierte numerische Loopback-Adresse und den entsprechenden Port. Beschränken Sie seinen Schlüssel auf dieses Ziel. Lassen Sie Shell-Sitzungen, Agent-Forwarding, PTYs und Remote-Forwarding deaktiviert. Ein verschlüsselter privater Schlüssel kann einen Vault-Eintrag in `ssh.passphrase` angeben. Bevor Sie die Route aktivieren, verifizieren Sie den Fingerabdruck des SSH-Servers über die Node-Registrierung oder einen anderen vertrauenswürdigen Kanal. Der S3-Schlüssel steuert den Zugriff unabhängig davon. Begrenzen Sie einen Writer auf die Objekte seines Projekts und gewähren Sie Readern nur den Zugriff, der zum Abrufen verifizierter Releases erforderlich ist.

Führen Sie `omnitron release preflight` aus oder öffnen Sie **Releases → Build a release**, um das konfigurierte Ziel anzuzeigen. Diese Prüfung liest die Konfiguration aus. Bestätigen Sie die tatsächliche Auslieferung, indem Sie ein geprüftes Release veröffentlichen, es auf einem anderen Host per Pull abrufen und den SHA-256-Wert des Index vergleichen. Eine geschlossene SSH-Route bricht die Übertragung ab. Durch Wiederholen des Vorgangs wird der S3-Index geprüft. Loopback-Endpunkte auf verschiedenen Maschinen sprechen getrennte Dienste an, sofern die Route nicht konfiguriert ist. Aktualisieren Sie alle beteiligten Clients, bevor Sie die optionale SSH-Konfiguration einführen oder Format-2-Indizes in einen gemeinsam genutzten Bucket schreiben.

Stellen Sie für einen gemeinsam genutzten Store unabhängige Writer-Zugangsdaten für das Präfix jedes Projekts und schreibgeschützte Zugangsdaten für dessen Consumer aus. Gewähren Sie Writern bedingtes PUT und GET auf ihre Projektobjekte. Belassen Sie die administrative Identität auf dem Storage-Host. Validieren Sie den Zugriff mit einem synthetischen Release, bevor Sie ein Arbeitsprofil zuweisen. Ein Reader muss beim Schreiben scheitern, ein Builder muss beim Schreiben in das Präfix eines anderen Projekts scheitern und ein anonymes GET auf einen bekannten Index muss fehlschlagen. Vergleichen Sie den tatsächlichen Index-Digest und die Archiv-Bytes nach einem Pull auf jedem beteiligten Host sowie nach einer unterbrochenen Übertragung.

Ein reines OpenSSH-Weiterleitungskonto kann `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` und `MaxSessions 0` verwenden. Deaktivieren Sie Unix-Socket- und Reverse-Forwarding, Agent-Forwarding, X11 sowie PTY-Zuweisung für dieses Konto. Stellen Sie pro Node einen eigenen Schlüssel aus und machen Sie die autorisierten öffentlichen Schlüssel für das Konto lesbar. Überprüfen Sie die wirksame `sshd -T -C`-Richtlinie und testen Sie ein zulässiges sowie ein abgelehntes Ziel. Bewahren Sie SSH-Zugangsdaten und S3-Zugangsdaten in den jeweiligen Node-Vaults auf.

Prüfen Sie sowohl den Sicherheits-Support des S3-Servers als auch dessen Kompatibilität mit bedingten Schreibvorgängen. Das archivierte MinIO-Community-Image vom September 2025 akzeptiert unter den im Sicherheitshinweis des Anbieters dokumentierten Bedingungen gefälschte Schreibvorgänge mit unsigniertem Trailer. Ein isolierter Bucket und ein privates Netzwerk verifizieren keine Anfragesignatur. [MinIO-Sicherheitshinweis](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Wiederherstellbare Artefakte aufbewahren {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Ohne `--yes` meldet prune, was entfernt werden würde. Ein ausgeführtes Pruning schützt
Releases, die in den neuesten Deployment-Einträgen genannt werden. Wenn diese Historie nicht verfügbar ist
oder ein protokolliertes Release keine Identität besitzt, verweigert normales ausgeführtes Pruning die Ausführung. Dieser
Schutz attestiert nicht die aktuelle Prozessidentität; bewahren Sie Wiederherstellungsartefakte
explizit auf und untersuchen Sie Out-of-Band-Deployments vor dem Löschen.

Die Aufbewahrung eines Artefakts ist nur ein Teil der Wiederherstellung. Eine frühere Anwendung
muss weiterhin mit dem aktuellen Schema kompatibel sein. Siehe
[Produktionsreife](../deployment/production-readiness.md).

## Integration von Projekt-Tools {#project-tool-integration}

Anwendungsspezifische Probes und Konto-Tools gehören in das Repository der Anwendung.
Omnitron stellt den Node-Transport, die Deployment-Koordination und
die Container-Adressen bereit.

Die Container-Umgebung verwendet `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` und `<PROJECT>_GATEWAY_CONTAINER`. Der Namespace
stammt vom registrierten Projektnamen in Großbuchstaben, wobei Satzzeichen durch
Unterstriche ersetzt werden. Die Werte verwenden das tatsächliche Container-Präfix des Stacks. Ein Projekt
namens `sample` erhält daher `SAMPLE_PG_CONTAINER`, selbst wenn seine
Container ein benutzerdefiniertes Präfix verwenden.

Dieser Vertrag ermöglicht es einer privaten Anwendung, als Integrationstestumgebung zu dienen,
ohne dass ihre Identität Teil des Frameworks wird.

Operator-seitige TypeScript-Tools können `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` und
`StackInfrastructureManager` aus `@omnitron-dev/omnitron/operations` importieren.
Dies ist ein Server-/CLI-Einstiegspunkt: Halten Sie ihn aus Browser-Bundles fern und lassen Sie den
Daemon die Transport-Zugangsdaten in seinem Vault aufbewahren. Die reguläre CLI und die
Console-Pipelines bleiben die Schnittstelle zum Ausführen und Nachverfolgen von Deployments.

### Einen Deployment-Nachweis verifizieren {#deployment-target}

Eine Pipeline kann nach dem Bereitstellen eines Builds erfolgreich abgeschlossen werden. Um festzustellen, ob sie
auch die vorgesehene Anwendung aktiviert hat, prüfen Sie das gespeicherte Ziel und den
Ausführungsnachweis getrennt. Die Hilfsfunktionen in
`@omnitron-dev/omnitron/deployment-target` beantworten drei Fragen.

| Frage | Prüfung |
| --- | --- |
| Ist dies die vorgesehene Route? | `registeredDeploymentTarget` liest `OMNITRON_DEPLOYMENT_TARGET` aus einem einzelnen unbedingten Xec-Schritt ohne Wiederholungen oder Abhängigkeiten. Das Ziel bindet Projekt, Stack, Node-ID, Operator-Commit, Revision und Artefakt-Digest. Der Node muss zum Schritt passen. |
| War dies die geprüfte Anfrage? | `matchesDeploymentRequest` vergleicht die Run- und Pipeline-IDs, die erwartete Definitionsrevision, das Ziel und den optionalen Review-Digest. Ein parametrisierter Lauf kann sich nicht qualifizieren. |
| Wurde eine Aktivierung gemeldet? | `deploymentConfirmed` erfordert den Erfolg für den Lauf und den einzelnen Xec-Schritt, den Exit-Code null sowie eine abschließende JSON-Zeile, die ausschließlich `status: "confirmed"` und das passende `deployment` enthält. |

Verwenden Sie `checkedDeploymentCatalog` für die ersten beiden Ergebnisse einer bereichsbezogenen Discovery.
Es lehnt nicht zugehörige Zeilen älterer Controller ab, die den Scope ignorieren.
Eine gespeicherte Route gewährt keine Autorisierung. Für den aktuellen Prozessstatus folgen Sie
[dem laufenden Release](#understand-what-is-built-and-what-is-running).

## Befehlsreferenz {#command-reference}

| Befehl | Zweck |
| --- | --- |
| `omnitron release build <project>` | Gepinnte Projekt- und Runtime-Commits bauen |
| `omnitron release list` | Controller-Artefakte und protokollierte Deployment-Historie auflisten |
| `omnitron release status <project>` | Stack-Platzierung, Prozessstatus und separate Deployment-Historie beobachten |
| `omnitron release show <id>` | Commits, Gates und Artefakte inspizieren |
| `omnitron release attest <id>` | Probe-Ergebnisse für einen Stack protokollieren |
| `omnitron release push <id>` | In den konfigurierten Artifact Store hochladen |
| `omnitron release pull <id>` | Ein gespeichertes Release abrufen und verifizieren |
| `omnitron release prune` | Aufbewahrungsvorschau anzeigen oder anwenden |

Verwenden Sie `--help` bei einem Befehl, um den vollständigen Optionssatz anzuzeigen.

## Vorbereitung ohne Beschädigung des laufenden Releases {#prepare-without-damaging-the-running-release}

Die Remote-Anwendungsinstallation verwendet ein separates Verzeichnis, das über die Paketversion und den Artefakt-Digest identifiziert wird. Eine erneute Installation einer Paketversion leert nicht das aktuell laufende Verzeichnis. Eine fehlgeschlagene Übertragung, Archivvalidierung oder Zielprüfung belässt bestehende Anwendungsdateien unverändert an Ort und Stelle. Geprüfte Releases installieren Pakete niemals unmittelbar bei der Ankunft. Der explizite Legacy-Entwicklungs-Bundle-Pfad verfügt über eigene Installations- und Engine-Prüfungen; er dient nicht als Fallback für ein abgelehntes geprüftes Release.

Die Installationsquittung protokolliert das unveränderte Anwendungs-SDK und die Payload, die Producer- und Consumer-Identitäten, das exakte Ausführungsziel sowie die physische Owner-Bindung. Die Wiederverwendung der Quittung eines anderen Owners wird abgelehnt, selbst wenn dessen SDK-Bytes übereinstimmen. Die Vorbereitung wertet kein Anwendungsmodul aus. Ein installierter Eintrag muss seine Quittungsprüfung vor der Bootstrap-Introspektion oder der Skriptausführung bestehen; eine fehlende oder geänderte Quittung kann ihn nicht stillschweigend in eine Entwicklungs-App umwandeln.

Auf jedem Node müssen alle ausgewählten Artefakte erfolgreich installiert und migriert werden, bevor neue Boot-Definitionen veröffentlicht werden. Schlägt eine Vorbereitung fehl, wird kein Kandidat auf diesem Node aktiviert. Frühere erfolgreiche Migrationen wurden möglicherweise bereits committet: Es handelt sich hierbei nicht um eine Transaktion über Anwendungsdatenbanken hinweg. Verwenden Sie abwärtskompatible Schemaänderungen und verifizierte Datenbank-Backups.

Die Veröffentlichung behält Definitionen von Anwendungen außerhalb des ausgewählten Deployments bei, aktualisiert die Release-Pfade des expliziten Host-Upgrade-Vertrags unter Beibehaltung seiner Hooks und schreibt private Boot-Dateien mittels atomarer Dateiersetzung. Ein privater On-Node-Registrierungs-Snapshot unterstützt die Wiederherstellung der vorherigen Konfiguration nach einem Veröffentlichungs- oder Registrierungsfehler. Eine Mehrdatei-Veröffentlichung kann unterbrochen werden; der Host-Upgrade-Preflight lehnt eine inkonsistente Konfiguration ab. Die Wiederherstellung der Konfiguration beweist für sich genommen nicht, dass laufende Prozesse zurückgesetzt wurden; prüfen Sie den Anwendungszustand und das Deployment-Ergebnis.

### Vorab-Build gegenüber dem laufenden Checkout {#published-source}

Angenommen, ein sauberer registrierter Checkout muss auf Revision A bleiben, während sein veröffentlichter Branch bereits für Revision B bereit ist. Hinterlegen Sie für eine `xec update stack-auto`-Operation ein `publishedSource`-Objekt unter `builder` in einer separaten privaten Policy. Es nimmt genau drei Felder entgegen.

| Feld | Erforderlicher Nachweis |
| --- | --- |
| `localCommit` | Vollständiger SHA von A. Der ausgecheckte Branch, seine lokale Branch-Ref und HEAD müssen übereinstimmen. |
| `commit` | Vollständiger SHA von B, einem anderen Commit, der von A abstammt. Die lokale Remote-Tracking-Ref und der vom Remote angekündigte Branch müssen beide auf B zeigen. |
| `remoteSha256` | Kleingeschriebener SHA-256-Hash der genehmigten Fetch-URL ohne abschließenden Zeilenumbruch. Das Remote muss genau eine Fetch-URL und eine identische Push-URL haben. |

Der Aussteller erstellt einen sauberen Snapshot aus der verifizierten Tracking-Ref und belässt den registrierten Checkout samt seinen Abhängigkeiten unverändert. Eine Änderung an einer der beiden Revisionen oder am Remote vor dem Versand blockiert das Update. Behalten Sie dieselbe Policy für Prüfung, Vorbereitung, Aktivierung und Abgleich nach einer verlorenen Antwort bei. Eine spätere Branch-Änderung gibt keinen Aufschluss darüber, ob eine versendete Operation ausgeführt wurde. Prüfen Sie deren Quittung, bevor Sie eine weitere Entscheidung treffen.

Dieser Modus schließt `--watch` aus. Lassen Sie `publishedSource` weg, um dem lokalen Branch zu folgen. Prüfen Sie bei einer Backend-Übergabe gesondert alle [historischen Mount-Quittungen](./backend-handoff.md#historical-mounts).

### Gateway stagen, während die alte Website Traffic bedient {#prepare-gateway}

Fordern Sie bei einem direkten Gateway das Staging während der **ersten** Files-Auslieferung an. Halten Sie ausgehend von einem gebauten Controller-Checkout mit einer geprüften Anwendungs-Policy bei der Vorbereitung an, um das Ergebnis vor dem Umschalten zu inspizieren.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Die Vorbereitung verifiziert den Kandidaten-Baum, während die ursprüngliche Website live bleibt. Eine bestehende Vorbereitung behält ihre ursprünglichen Eingaben bei. Bei der Aktivierung prüft der `preserve`-Übergang die laufende Infrastruktur sowie die geprüften Quell- und Zielbäume. Eine Rückkehr prüft zusätzlich die ausgewählte Generation.

Wenn das Release ein bestehendes OpenResty-Modul ändert, müssen beide Peers `--stage-gateway-lua` unterstützen. Geben Sie diese Option bei der ersten Vorbereitung zusammen mit `--stage-direct-gateway` an. Im eingehängten Baum darf sich nur eine reguläre `lua/<name>.lua`-Datei mit dem Modus `0644` ändern. Das Verzeichnis muss im selben Gateway-Container schreibgeschützt eingehängt bleiben.

Während des gehaltenen Halts verifiziert der Empfänger die eingehängten Bytes, testet die Konfiguration und erlaubt nach erfolgreicher Validierung genau einen Reload. Dabei muss er stabile Ersatz-Worker unter demselben Master beobachten. Fehlt eine Antwort oder weichen Worker ab, behalten Sie beide Builds, den Stopp-Datensatz und das Empfänger-Journal bei. Gleichen Sie die Operation vor jeder weiteren Aktion ab. Wiederholen Sie den Reload nicht.

Wird ein direkter Gateway-Upload vor der Veröffentlichung abgelehnt, beendet sich die empfangende CLI mit `GATEWAY_UPLOAD_REFUSED` und bewahrt das Empfänger-Journal auf, ohne den Live-Selektor oder laufende Anwendungen zu verändern. Sowohl der Controller als auch die empfangende CLI können einen einzelnen rein statischen Wiederholungsversuch prüfen:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Lassen Sie `--stage-direct-gateway` und `--stage-gateway-lua` bei Prüfung und Wiederholung weg; Xec stellt die ursprünglichen Staging-Eingaben aus dem Vorbereitungs-Journal wieder her. Die Prüfung verifiziert die ursprüngliche Anfrage, beide installierten Anwendungsbäume auf dem Empfänger, den Live-Selektor sowie die Ablehnungsnachweise (Protokoll 1 prüft den einzelnen unberührten abgelehnten Upload anhand von Archivgröße und SHA-256; Protokoll 2 verifiziert das typisierte Ablehnungssiegel). Ein erneuter Versuch stagt ausschließlich den statischen Baum, ohne Anwendungen neu zu installieren, den Selektor umzuschalten oder das Gateway neu zu laden.

Für einen lokalen Working-Tree-Stack mit beibehaltenen Containern finden Sie unter [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) Informationen zum Prüfen und Testieren einer einzelnen lokalen `lua/*.lua`-Änderung gegen Git-Commits und live eingehängte Dateien.

`omnitron fleet publish-assets` bewahrt unveränderliche öffentliche Assets separat auf. Wählen Sie eine Node-ID oder `--local` und übergeben Sie `--request` mit dem Owner und den fixierten Quell-Inventaren. Die Quittung weist hinzugefügte und wiederverwendete Dateien aus. So bleiben alte gehashte Chunks für Browser über eine Umschaltung hinweg verfügbar.

Das Deployment-Protokoll nutzt versteckte Empfängerbefehle, die unter dem registrierten Service-Konto mit privaten `0600`-Archivdeskriptoren (`O_CREAT|O_EXCL|O_NOFOLLOW`, 512-MiB-Limit) und Prüfungen der Deskriptor-Identität vor der Veröffentlichung ausgeführt werden: `omnitron fleet verify-published` verifiziert beide installierten Anwendungsbäume und die Owner-Nachweise, `omnitron fleet probe-static` prüft das Service-Konto und das private Lock-Verzeichnis, `omnitron fleet receive-static` streamt und validiert das Archiv über stdin, `omnitron fleet review-static` untersucht Ablehnungsnachweise schreibgeschützt, `omnitron fleet select-static` prüft oder schaltet den direkten Selektor um, und `omnitron fleet gateway-operation` führt eine genehmigte Veröffentlichung aus. Führen Sie den geprüften Deployment-Workflow aus, statt diese Worker manuell aufzurufen. Siehe den [Leitfaden für Host-Upgrades](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/HOST-UPGRADES.md).

### Nächsten Daemon-Start verifizieren {#verify-daemon-startup}

Vor einem kontrollierten Daemon-Upgrade vergleicht Omnitron das aktive Inventar mit der Konfiguration, die ein frisch gestarteter Daemon von der Festplatte laden würde. Fehlende Anwendungen oder veraltete Release-Pfade lassen den Preflight fehlschlagen, bevor der Daemon gestoppt wird. Das tatsächliche Node-Executable eines geforkten Daemons wird erfasst und für den kontrollierten Neustart wiederverwendet, ohne den globalen Node-Link des Hosts zu verändern. Systemd-Upgrades bewahren die erfasste Runtime-Bindung der Unit. Anwendungsspezifische Health-Checks müssen nach der Wiederherstellung bestanden werden.

Neue Nodes ohne Runtime verwenden standardmäßig Node 22.23.4. Bestehende Runtimes werden durch ein Deployment nicht global ersetzt. Prüfen Sie die Engine-Kompatibilität der Anwendung und verwenden Sie eine explizit abgegrenzte Runtime- oder Supervisor-Konfiguration, wenn Sie einen Host aktualisieren, auf dem weitere Software läuft.
