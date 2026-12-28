---
id: "de/omnitron/releases"
slug: "/de/docs/omnitron/releases"
title: "Releases und Verifizierung"
description: "Erstellen Sie Builds aus gepinnten Projekt- und Runtime-Commits, verifizieren Sie Artefakte, attestieren Sie diese auf einem Stack und halten Sie einen Wiederherstellungspfad bereit."
locale: "de"
canonicalId: "omnitron/releases"
canonicalSha256: "27bfe82204c9fa07"
---

# Releases und Verifizierung {#releases-and-verification}

`omnitron release` trennt das Erstellen eines Artefakts von dessen Deployment. Ein Release
erfasst den **Projekt-Commit** und den **Omnitron-Commit**, die zum Erstellen seiner
Anwendungen verwendet wurden. Der Build läuft in sauberen Klonen und speichert seine Gates,
Artefakte und das Manifest.

## Lokale SDK-Entwicklung und Registry-Deployments {#local-sdk-development-and-registry-deployments}

[Konfigurieren Sie die Registry](../getting-started/package-registry.md#project) für Ihren Workspace. Geben Sie dem Build-Runner einen separaten Reader. Verifizieren Sie vor dem Erstellen eines Releases, dass die gepinnten Versionen verfügbar sind.

Committen Sie exakte Plattformversionen in Ihrem pnpm-Katalog und das resultierende
Registry-Lockfile. Bei einem lokalen Framework-Checkout bereitet `omnitron sdk init` einen kleinen
pnpm-Hook für das Consumer-Repository vor. Committen Sie diesen Hook und das aktualisierte Lockfile.
Stoppen Sie Anwendungen im Arbeitsbaum, bevor Sie deren installierte Abhängigkeiten wechseln.
Aus dem Consumer-Workspace heraus:

```sh
omnitron sdk dev /work/framework --stack dev
```

Der Befehl erstellt die ausgewählten Pakete und verifiziert deren physische Auflösung
über alle Workspace-Importer hinweg. Ein privates Profil unter `.omnitron/dev-sdk` stellt
regulären Installationen, Testbefehlen und IDEs die lokalen Overrides und den pnpm-Lock bereit.
Lassen Sie den Befehl laufen, während Sie die Plattform bearbeiten. Er überwacht Quellcodeänderungen,
wartet auf erfolgreiche Builds und aktualisiert anschließend betroffene Online-Anwendungen, deren
Watch-Policy im benannten lokalen Stack aktiviert ist. Ein Vite-Frontend kann die gebauten Module
der ausgewählten Pakete über seinen normalen HMR-Pfad ausliefern. Lassen Sie `--stack` weg,
um das Neuladen der Anwendungen selbst zu steuern. Verwenden Sie `--no-watch`, um das Profil
separat zu installieren. Setzen Sie den Vorgang mit `omnitron sdk dev --stack dev` fort. Die gespeicherte Auswahl bleibt erhalten,
aber der Watcher ist ein Vordergrundprozess: Er endet, sobald dieser Befehl beendet wird.

Eine Änderung der Auswahl sichert zunächst die aktuelle Abhängigkeitsinstallation und
die Build-Ausgaben in `OMNITRON_DEV_CACHE`. Diese Wiederherstellungskopie ist von
Datenbank-Backups der Anwendung getrennt: Sie ermöglicht es `sdk recover`, die exakt
vorherigen SDK-Bytes ohne erneuten Build oder eine weitere Abhängigkeitsauflösung wiederherzustellen. Legen Sie den
Cache auf ein Entwicklungs-Volume mit ausreichend Speicherplatz für die gemeldeten gesicherten Bytes.
Ein expliziter einmaliger Rebuild oder ein geprüfter Start sichert ebenfalls eine Wiederherstellungskopie,
wenn die Auswahl bereits aktiv ist. Ein Turbo-Cache-Treffer kann dennoch Dateien
im Ausgabeverzeichnis ersetzen.

Ab Omnitron 0.4.13 nennt jede SDK-Fortschrittszeile die nächste Phase und
gibt neben der insgesamt verstrichenen Zeit die Dauer der abgeschlossenen Phase an.
Die Inventarisierung misst die ausgewählten Dateien. Die Sicherung kopiert sie und prüft die
Kopien. Die Verifizierung prüft die Originaldateien erneut und speichert den Wiederherstellungsnachweis.
Die gemeldete MiB-Angabe umfasst Abhängigkeiten und generierte Ausgaben.

Dateilesevorgänge, Eingabeprüfungen und unabhängige Kopien laufen mit begrenzter Nebenläufigkeit ab.
Der Nachweis erfasst Inhalt, Dateimodi und symbolische Links in deterministischer Reihenfolge.
Schlägt das Kopieren fehl, werden alle aktiven Schreibvorgänge beendet, bevor das private Staging-Verzeichnis
entfernt wird. Die Wiederherstellung lehnt fremde Änderungen
oder einen unterbrochenen Schreibvorgang ab, dessen Eigentümerschaft nicht festgestellt werden kann. Stoppen Sie Quell-Consumer
vor der Wiederherstellung; ein Timeout ist kein Beweis dafür, dass ein alter Writer gestoppt wurde.

Bestätigen Sie bei einem absichtlich gestoppten Arbeitsbaum-Stack zunächst, dass beim letzten
Stopp die Infrastruktur erhalten geblieben ist. Holen Sie ein frisches Start-Review für diesen gestoppten
Zustand ein und übergeben Sie dessen Digest anschließend an den SDK-Watcher:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Der Watcher erstellt das SDK und fordert einen Start für diesen Stopp an. Die ersten
bestätigten Anwendungsgenerationen etablieren die SDK-Belege. Falls die Antwort verloren
geht, prüfen Sie den gemeldeten Zustand, bevor Sie es erneut versuchen. Anwendungen, die
ihr eigenes HMR verwalten (`watch: false`), werden separat gemeldet. Fügen Sie `--no-watch` für
einen einzelnen geprüften Start hinzu.

`omnitron --json sdk status` meldet den aktiven Ursprung und die Anzahl verifizierter Imports.
Fügen Sie `--stack dev` hinzu, um vorhandene Belege gegen die aktuellen Generationen des
Owners zu prüfen.
Nachdem Sie die Anwendungen gestoppt haben, die das Dev-SDK verwenden, wählen Sie den Befehl, der zur Distribution im Projekt-Lockfile passt.

| Projekt-Distribution | Rückkehr aus der Entwicklung | Verifizierung |
| --- | --- | --- |
| npm-Pakete | `omnitron sdk registry` | Installierte Versionen und SHA-512 stimmen mit dem eingefrorenen Registry-Lockfile überein. |
| Committete SDK-Archive | `omnitron sdk vendored` | Archiv-Git-Blobs, Lockfile-Hashes, installierte Paketdateien und transitive Framework-Abhängigkeiten stimmen überein. |

Setzen Sie `omnitron.release.frameworkInput` im Root-Paketmanifest auf `"registry"` oder `"vendored"`, um diese Eingabe für Release-Builds vorzuschreiben. Geben Sie bei einem Vendored-Release die vollständige Framework-Revision mit `--omni-commit` sowie das Quell-Repository für die Reproduktion an. Der Builder prüft die Archive vor der Installation des Projekts. Verwenden Sie `omnitron sdk recover`, wenn ein Distributionswechsel unterbrochen wurde.

## Ein Artefakt neu erstellen {#rebuilding-an-artifact}

Ein gezielter Build löst dieselben Stack-Namen wie der Daemon auf. Er liest
`omnitron.stacks.json` aus dem registrierten Verzeichnis im sauberen Checkout
und wendet anschließend Deklarationen aus der Ecosystem-Datei mit Vorrang bei
Namenskollisionen an. Die Artefaktauswahl, Datenbankmigrationsprogramme und statische Gateway-Dateien
verwenden diese aufgelöste Zuordnung. Eine ungültige Stack-Datei stoppt den Build.

Registrieren Sie das Verzeichnis, das die Ecosystem-Konfiguration enthält. Der Builder
klont das gesamte Repository am ausgewählten Commit und liest diese Konfiguration
aus ihrem registrierten Pfad. Von dort aus sucht er aufwärts bis zum Repository-Root
nach der nächstgelegenen committeten `pnpm-lock.yaml`. Das Verzeichnis dieses Lockfiles steuert
die Abhängigkeitsinstallation, Workspace-Builds und Gates. Eine verschachtelte Konfiguration kann
das Monorepo-Lockfile mitbenutzen. Das Manifest erfasst ihren relativen Pfad in
`project.directory`.

Deklarieren Sie `@omnitron-dev/titan` als Runtime-Abhängigkeit jeder Bootstrap-Anwendung.
Während des Packagings löst der Builder dessen öffentlichen Einstiegspunkt
innerhalb des installierten Anwendungsgraphen auf. Eine Titan-Abhängigkeit, die nur von einem
übergeordneten Workspace bereitgestellt wird, lässt diese Prüfung fehlschlagen, bevor ein Archiv geschrieben wird.

Erstellen Sie Builds aus sauberen Projekt- und Framework-Commits mit den eingecheckten Lockfiles und
dem darin gepinnten Paketmanager. Der Build-Zeitstempel in einem sauberen Framework-Paket ist
die Commit-Zeit; der Release-Datensatz erfasst, wann der Build tatsächlich gelaufen ist. Ein Quell-Export
ohne Git-Metadaten kann `SOURCE_DATE_EPOCH` in ganzen Unix-Sekunden
für den Build-Zeitstempel bereitstellen. Die CI vergleicht die SHA-256-Prüfsummen zweier unabhängig kompilierter und
gepackter Archive und verifiziert, dass eine Änderung von Dateiinhalten oder Ausführungsrechten
den Hash verändert.

Gleiche Archiv-Hashes identifizieren ausgelieferte Bytes. Sie identifizieren für sich genommen noch keinen
laufenden Prozess und beweisen auch nicht, dass für macOS gebaute native Abhängigkeiten unter
Linux laufen. Verwenden Sie bei der Prüfung eines Stacks den Startbeleg und die Runtime des Zielsystems.

### Build-Speicher wählen {#choose-build-storage}

Der native Builder, der Release-Katalog, die Artefaktinspektion und das Pruning verwenden
dasselbe `OMNITRON_RELEASES_DIR`. Ohne diese Variable liegen Releases in
`$OMNITRON_HOME/releases` (Standard: `~/.omnitron/releases`). Setzen Sie diese Variable
sowohl in der Umgebung des Controllers als auch der CLI, um Quell-Checkouts,
installierte Build-Abhängigkeiten, Logs und Artefakte auf einem dedizierten Datenträger abzulegen.

Erstellen Sie die Verzeichnisse zuerst auf einem eingehängten Build-Datenträger. Zum Beispiel:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Das Release-Verzeichnis muss absolut angegeben sein und bereits existieren. Ein nicht verfügbarer Datenträger
lässt den Vorgang fehlschlagen; Omnitron legt keinen Ersatz-Einhängepfad an und weicht nicht
auf die Systemplatte aus. Temporäre Build-Ausgaben nutzen ein eindeutiges privates Verzeichnis
unter dem temporären Stammverzeichnis des Betriebssystems (`TMPDIR` unter macOS/Linux, `TEMP`/`TMP` unter Windows).
Jeder Kindprozess erhält dieses private Verzeichnis; regulärer Abschluss, Fehlschlag und
Abbruch entfernen es. Ein abrupter Abbruch des Build-Prozesses kann
temporäre Daten zurücklassen. Halten Sie den Pfad zum temporären Stammverzeichnis kurz, wenn Tests Unix-Sockets
erstellen. `--keep-source` behält Quell-Checkouts bei, jedoch keine temporären Dateien.

Die Speicherauswahl ist Sache des Hosts. Umgebungsvariablen-Overrides pro Build können
diese Pfade nicht ändern. Eine Änderung des Verzeichnisses migriert keinen bestehenden Katalog:
Bewahren Sie dessen Artefakte und Registrierungen auf und stimmen Sie jede Verlagerung mit
aktiven Builds und Deployments ab. Ein laufender Controller muss dieselbe
Einstellung über seine normale, geprüfte Aktivierung erhalten.

### Eine separate Arbeitskopie qualifizieren {#qualify-a-separate-working-copy}

Installieren Sie Abhängigkeiten in jedem Checkout mit dem vom Projekt gepinnten Node-Ziel und der gepinnten
pnpm-Version. Belassen Sie `verifyDepsBeforeRun: error`. Ein Symlink auf das gesamte
`node_modules`-Verzeichnis eines anderen Checkouts verwendet auch dessen Workspace-Zustand und
Links weiter; übereinstimmende Lockfiles allein machen es nicht zur Installation dieses Checkouts.
Teilen Sie stattdessen den [inhaltsadressierbaren Store](https://pnpm.io/symlinked-node-modules-structure)
des Paketmanagers. Führen Sie auf einem frischen Checkout die deklarierten Prüfungen des Projekts regulär aus:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Verwenden Sie `--offline` für die Installation, wenn der Store bereits jedes benötigte
Paket enthält. Ein fehlendes Paket ist eine nicht erfüllte Voraussetzung. Belassen Sie das Lockfile, die
Archiv-Integritätsprüfungen und die erlaubten Build-Skripte unverändert. Das direkte Ausführen einer zugrunde liegenden
Test-Binary kann bei der Fehlerdiagnose helfen, beweist jedoch nicht, dass der reguläre
Einstiegspunkt des Paketmanagers bestanden wurde. Native Abhängigkeiten müssen zum ausgewählten
Node, Betriebssystem und zur Architektur passen.

Prüfungen auf der Arbeitskopie decken die während dieses Laufs vorhandenen Dateien ab. Für ein Release
committen Sie den vorgesehenen Quellcode und verwenden den vorhandenen Builder. Dieser erstellt frische Klone,
installiert aus dem eingefrorenen Lockfile und erfasst die deklarierten Gates und Artefakte.
Geben Sie bei Vendored-Framework-Archiven deren vollständige Quellrevision und ein lokales
Repository an, das sie enthält; der Builder reproduziert und verifiziert deren Bytes.
Die Reproduktion führt das deklarierte `pnpm run build` des Frameworks – einschließlich aller
zusätzlichen Generierungs- und Deklarationsschritte – bei deaktivierten Turbo-Cache-Lesevorgängen aus. Sie
ersetzt dies nicht durch eine Teilliste von Tasks. Das Ergebnis muss mit der
SHA-512-Prüfsumme jedes committeten Archivs übereinstimmen, bevor die Anwendungsinstallation oder Gates laufen.
Ein lokales Git-Repository ist eine unterstützte Quelle und erfordert keinen Push.

Aktuelle SDK-Paket-Builds lösen den Compiler aus dem Workspace-Lockfile auf. Halten Sie bei
einem historischen SDK die für diese Revision erforderlichen Build-Werkzeuge im `PATH` des isolierten
Builders bereit. Wenn dessen Build-Skripte `npx` aufrufen, binden Sie die mit der gepinnten
Node.js-Distribution mitgelieferte npm-CLI ein. Führen Sie den deklarierten Build des Pakets im
selben Image mit demselben `PATH` und derselben Netzwerk-Policy aus, bevor Sie das vollständige
Release qualifizieren. Der Beleg des vollständigen Builds identifiziert die resultierenden Artefakte.

Ein isoliertes Controller-Verzeichnis hält Qualifizierungsregistrierungen und Ausgaben aus
der Registry eines laufenden Controllers fern. Legen Sie für den Versuch ein neues Verzeichnis an,
lassen Sie dessen Daemon gestoppt und verwenden Sie für beide Befehle dasselbe Verzeichnis:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registrieren Sie das Verzeichnis, das `omnitron.config.ts` enthält; es kann in einem
Monorepo verschachtelt sein. Deklarieren Sie Gates über `omnitron.release.gates` in der
`package.json` des Workspace oder über dessen bestehende `scripts/gates.mjs`, niemals über beide gleichzeitig. Ist keines von beiden vorhanden,
erfasst das Manifest `not-run`; ein Artefakt ist kein Beleg dafür, dass Tests bestanden wurden.
`OMNITRON_HOME` isoliert den Controller-Zustand, nicht jedoch Testdatenbanken, Anwendungsports
oder externe Dienste. Konfigurieren Sie diese separat für die Prüfungen des Projekts.

### Paketmanager-Auflösungssemantik beibehalten {#keep-package-manager-resolution-semantics}

Ein geprüftes Release behält den Produktions-Abhängigkeitsgraphen bei, der aus
seinem unveränderlichen Lockfile installiert wurde. Die Build-Wiederverwendung
hasht die wirksamen pnpm-Override-Regeln, deren Reihenfolge sowie die Inhalte
lokaler Override-Archive. Versionsqualifizierte Dateien, Aliase,
übergeordnete Selektoren (Parent-Selektoren) und entfernte Abhängigkeiten fließen
daher in dieselbe Build-Identität ein, ohne in die Regeln eines anderen
Paketmanagers umgewandelt zu werden. Eine Änderung der Archiv-Bytes unter
demselben Pfad macht die Wiederverwendung ungültig; ein identischer Checkout
unter einem anderen temporären Pfad hingegen nicht. Lokale Override-Archive
müssen innerhalb des ausgewählten Workspace verbleiben und ihre verifizierten
Bytes beibehalten.

Ein mit npm installierbares Source-Bundle ist eine andere Ausgabeform. Die dort
unterstützten Override-Formen sind enger gefasst. Insbesondere zielt `parent>child`
bei pnpm nur auf ein direktes Kindpaket ab, während ein verschachteltes
npm-Override auch tiefere untergeordnete Abhängigkeiten betrifft. Omnitron lehnt
eine nicht unterstützte Konvertierung ab, anstatt deren Wirkung auszuweiten.
Versionsqualifizierte lokale Archive erfordern zudem den geprüften Release-Pfad:

```bash
omnitron release build <project>
```

Dies paketiert den verifizierten installierten Graphen für das ausgewählte Ziel.
Die Zulassungsprüfungen für Quellen, Lockfile, Archive oder Runtime werden dadurch
nicht gelockert. Weitere Informationen finden Sie in der nativen
[pnpm-Override-Semantik](https://pnpm.io/settings/dependency-resolution#overrides)
und der [npm-Bundle-Override-Semantik](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Repository-Identität von Zugangsdaten trennen {#keep-repository-identity-separate-from-credentials}

Repository-Adressen werden zu öffentlicher Build-Provenienz in der CLI, der
Console und in exportierten Manifesten. Verwenden Sie zur Authentifizierung einen
Git Credential Helper oder einen SSH-Agent. Release-Builds lehnen Remote-URLs mit
HTTP-Benutzerinformationen, Passwörtern, Query-Parametern oder Fragmenten ab,
bevor diese Adressen geklont oder aufgezeichnet werden. Gewöhnliche
SSH-Benutzernamen und lokale Repository-Pfade bleiben weiterhin unterstützt.

Ein bestehendes unsicheres oder fehlerhaft formatiertes Manifest wird als
**invalid manifest** (ungültiges Manifest) mit einem sicheren Ablehnungsgrund
gemeldet; es wird nicht als unvollendeter Build dargestellt. Der Katalog hält
seine Roh-Metadaten zurück, einschließlich eingebetteter Producer-Manifeste.
Die Zulassungsprüfung kontrolliert dieselben Identitäten, ohne deren fixierte
Bytes zu verändern. Stellen Sie ein verifiziertes Originalmanifest wieder her
oder erstellen Sie ein neues Release mit einem Remote ohne Zugangsdaten; das
Bearbeiten eines ausgewählten Manifests macht dessen Digest ungültig.

### Unabhängige Projektvorgänge {#independent-project-operations}

Ein Projektteam kann einen Controller-Build über die CLI oder in der Console unter **Releases → Build** einreichen. Beide übermitteln den Auftrag an denselben Netron-Dienst. Die zurückgegebene Job-ID identifiziert den Vorgang clientübergreifend. Wenn Sie den Client schließen, bleibt der Job unter Aufsicht des Controllers.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Führen Sie `omnitron --json release preflight` aus, um installierte Werkzeuge, Build-Slots und die Veröffentlichungsunterstützung zu prüfen. Der Build-Dialog der Console liest dieselben Fähigkeiten aus und berücksichtigt ältere Controller mit nur einem exklusiven Builder. Verschiedene Projekte können gleichzeitig Builds ausführen. Eine doppelte Einreichung wird unter Angabe der bestehenden Job-ID abgelehnt. Verwenden Sie diese ID, um den Job zu verfolgen oder abzubrechen. Standardmäßig startet der Controller bis zu zwei Builds gleichzeitig, auf einem Einzel-CPU-Builder jedoch nur einen. Legen Sie `releaseBuildConcurrency` in der Instanzkonfiguration passend zu CPU-, Arbeitsspeicher-, Festplatten- und Test-Service-Kapazitäten fest. Weitere Projekte warten in der Reihenfolge ihrer Einreichung. Durch das Abbrechen eines eingereihten Jobs wird dieser vor der Installation oder Ausführung entfernt. Jeder laufende Job verfügt über ein eigenes Quellverzeichnis, eigene Protokolle, Prozessgruppen und ein eigenes Abbruchsignal.

Eingereihte und laufende Jobs erscheinen in der Ansicht **Releases** des Projekts. Der globale Workspace zeigt aktive Jobs projektübergreifend an. Operators können einen Job abbrechen. Viewers können den Fortschritt einsehen. Umgebungs-Overrides erfordern Administratorzugriff. Der Job-Verlauf speichert die Namen der Umgebungsvariablen, lässt deren Werte jedoch aus. Nach einem Neustart des Controllers stellt ein finales Manifest das Ergebnis wieder her. Ein unvollständiger Job wird als unterbrochen gekennzeichnet und steht zur Prüfung bereit. Starten Sie für einen erneuten Versuch eine neue Einreichung.

#### Qualifiziertes Release deployen {#deploy-a-qualified-release}

Erstellen Sie den Build auf einer Maschine, die dem Ausführungsziel entspricht – einschließlich der Node-Programmdatei, der ABI und der libc. Der Vordergrund-Einstiegspunkt `release build` unterstützt isolierte CI-Builder ohne funktionsfähigen Controller. Ein konfigurierter, gemeinsam genutzter S3-kompatibler Release-Store überträgt qualifizierte Releases zwischen einem Builder und einem Controller. Der Index wird veröffentlicht, nachdem alle Bytes eingetroffen sind. Aktuelle Writer adressieren jede Payload per SHA-256 und schreiben einen Format-2-Index über ein bedingtes S3-PUT fest. Gleichzeitig aktive Publisher mit unterschiedlichen Builds unter derselben ID können die maßgebliche Payload nicht überschreiben. Gleichzeitige Messungen desselben Builds werden mit dem aktuellen Index zusammengeführt. Reader verifizieren jede Payload sowie das Manifest, bevor sie das Release installieren.

Aktualisieren Sie die Controller, die in einen gemeinsamen Store veröffentlichen oder daraus abrufen, bevor Sie Schreibvorgänge im Format 2 aktivieren. Aktuelle Reader akzeptieren ebenfalls Format 1. Ein unveränderter Legacy-Index verbleibt im Format 1. Das Aktualisieren seines Inhalts oder das Auslösen einer Reparatur veröffentlicht einen verifizierten Format-2-Snapshot. Bereits installierte Anwendungen verwenden ihre lokale Auswahl. Der S3-Endpunkt muss bedingte PUTs und starke ETags unterstützen.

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

**Releases → Build a release** bietet die Option **Publish verified build to shared store**, wenn der Controller ein konfiguriertes Ziel bereitstellt. Beide Clients reichen denselben Job ein. Die Veröffentlichung beginnt, nachdem alle Gates bestanden wurden und die angeforderten Artefakte erstellt sind. Der Abschlussbeleg enthält den SHA-256 des Index. Wenn ein Controller die Antwort verliert, prüfen Sie den Job und verwenden Sie `release push <id>`, um den abgeschlossenen Build abzugleichen. Ein isolierter Builder kann weiterhin einen Build im Vordergrund ausführen und sein geprüftes Verzeichnis von einer konfigurierten Maschine aus mit `release push` veröffentlichen.

**Releases → Deploy** und der Release-Dialog des Stacks akzeptieren eine Katalogauswahl oder eine exakte Release-ID. Die erste Prüfung erfolgt schreibgeschützt. **Fetch and verify** überträgt ein fehlendes Release in den Controller-Katalog und wiederholt die Ziel-Zulassungsprüfung. Die Vorbereitung stellt außerdem die installierten Archive für einen lokalen Stack bereit (Staging). Operators verschiedener Stacks, die dasselbe fehlende Release anfordern, teilen sich den Download. Ein unvollständiges lokales Verzeichnis bleibt zur Untersuchung erhalten. Ein explizites `stack start --release` kann selbst aus dem konfigurierten Store abrufen. Die automatische Wiederaufnahme verwendet die installierte Auswahl.

Während eines Starts zeigen die interaktive CLI und die Console laufende Beobachtungen der Nodes und Anwendungen für das ausgewählte Projekt, den Stack und das Release an. Der Dialog kann den Stack öffnen, während die Ausführung weiterläuft. Eine abgeschlossene Übertragung oder ein nicht verfügbarer Fortschritts-Feed schließt den Start noch nicht ab. Prüfen Sie nach dem Deployment die Startbelege und die Anwendungsbereitschaft. Ein Rollback verwendet das vorherige verifizierte Release über dieselben Zulassungs- und Startvorgänge. Überprüfen Sie die Datenbankkompatibilität und bewahren Sie einen stack-spezifischen Wiederherstellungspunkt auf, wenn eine Migration persistierte Daten ändert.

Build-Slots und Deployment-Leases schützen unterschiedliche Ressourcen. Auf disjunkten Nodes deployen Projekte unabhängig voneinander. Unveränderliche Deployments warten bis zu fünf Minuten auf einen identifizierten Schreibvorgang auf einem gemeinsam genutzten Node. Legen Sie `settings.deploymentLeaseWaitSeconds` in der Stack-Deklaration auf einen Wert zwischen 0 und 1800 fest. Null meldet einen Ressourcenkonflikt sofort. `stack progress` und die Deployment-Ansicht der Console zeigen den belegten Node sowie den Stack an, der das Lease hält. Andere bereits belegte Nodes werden während des Wartens freigegeben. Nach einem Konflikt geht der ersten Änderung eine erneute Zulassungsprüfung voraus. Ein nicht abgeschlossener Remote-Befehl erfordert eine Überprüfung. Alle Ziel-Nodes müssen erreichbar sein, um ihre Leases für ein unveränderliches Deployment zu erlangen.

Das Control-Plane-Design beschreibt die Zuständigkeitsgrenzen und Fehlerszenarien für gemeinsam genutzte Hosts. [Multi-Project-Deployment-Audit und -Design](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Migrationsprovenienz prüfen {#inspect-migration-provenance}

Ein Anwendungsartefakt erfasst sein zugehöriges Git-Paket in
`artifacts[].packageSource`. Die Map `migrations` identifiziert verfolgte
Migrationsdateien; `migrationPrograms` identifiziert die explizit deklarierten
Einstiegsmodule, einschließlich Registries, deren Dateinamen `migrations` nicht
enthalten.

Jeder deklarierte Eintrag erfasst den Quellpfad, das Git-Blob und den SHA-256
sowie den kompilierten Pfad und den SHA-256 aus der tatsächlich gepackten
Closure. Der Builder verwendet dieselbe Datenbank-Zuständigkeit und dieselben
Stack-Overrides wie beim Deployment. Mit `--for <stack>` zeichnet er die
Deklarationen dieses Stacks auf. Ohne ausgewählten Stack kombiniert er die
konfigurierten Stacks und lehnt widersprüchliche Bindungen ab. Er verifiziert
physische Dateien und committete Quell-Bytes, ohne Anwendungs- oder
Migrationscode auszuführen.

Die Programm-Provenienz beweist weder, welche Migrationen in einer Datenbank
ausgeführt wurden, noch inventarisiert sie jede importierte Quelldatei. Eine
Registry kann sich beim Hinzufügen einer Migration ändern; ihr Fingerabdruck ist
von der unveränderlichen Migrationsdatei-Map getrennt. Der gemeinsame
Kysera-Runner bleibt dafür verantwortlich, angewendete Migrationsinhalte mit
der Datenbankhistorie abzugleichen. Importierte Anwendungen behalten die
Aufzeichnungen des Producers bei. Fehlende Aufzeichnungen in einem älteren
Artefakt bedeuten **unknown** (unbekannt), und eine leere Migrationsdatei-Map
beweist nicht das Fehlen von Migrationsprogrammen.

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
unabhängig vom untersuchten Store. Das Ergebnis umfasst das Consumer-Artefakt,
dessen ursprünglichen Producer und das Ziel, die verifizierte Closure sowie die
Größe und den SHA-256 jeder angeforderten Datei. Der Standard-Store kann mit
`releasesRoot` überschrieben werden.

Die Prüfung verwendet das Laden des Releases, die begrenzte Extraktion und die
vollständige Closure-Verifizierung wieder. Sie akzeptiert ein Ziel, das von der
Prüfmaschine abweicht, und importiert niemals Anwendungscode, startet keinen
Owner und erfasst keine Installation. Angeforderte Dateien müssen physische
reguläre Archivmitglieder sein. Das Hashing erfolgt per Streaming;
`includeContents` aktiviert die Inhaltsausgabe für höchstens 4 MiB pro Datei und
16 MiB pro Anfrage. Zusätzlich zum Start-Einstiegspunkt können bis zu 64 Dateien
angefordert werden. Private temporäre Arbeitskopien werden sowohl bei Erfolg als
auch bei Fehlschlag entfernt. Die bestehenden Ressourcenlimits des
Full-Tree-Verifiers gelten weiterhin.

Dies belegt die Integrität gegenüber dem vertrauenswürdigen Manifest, nicht
jedoch Deployment-Berechtigungen, bestandene Release-Gates, das
Anwendungsverhalten oder die Migrationssicherheit. Ein Legacy-Archiv ohne
aufgezeichneten kompilierten Start-Einstiegspunkt, ohne Closure oder ohne Ziel
wird abgelehnt. Der gemeinsame Loader verifiziert alle Archive im ausgewählten
Release, sodass ein fehlendes oder beschädigtes Geschwister-Artefakt ebenfalls
zur Ablehnung der Prüfung führt.

### Ausführungsziel abgleichen {#match-the-execution-target}

Ein geprüftes Anwendungsarchiv enthält den kompilierten Code, die Produktionsabhängigkeiten, installierte optionale Pakete sowie aufgelöste Peer-Abhängigkeiten. Erstellen Sie es mit dem Zielbetriebssystem, der Zielarchitektur, der Node-Binärdatei und der passenden libc. `omnitron release show <release>` und **Releases → Built with** zeigen das Ziel an. Ältere Manifeste zeigen *Target not recorded* an. Die JSON-Ausgabe enthält zudem den Digest der ausführbaren Node-Datei.

Die Anwendung besitzt ihr vollständiges SDK und ihren eigenen Bootstrap-Adapter. Sowohl die lokale als auch die Remote-Installation bewahren denselben archivierten Abhängigkeitsgraphen: Paket-Bytes, Peer-Abhängigkeiten, optionale Abhängigkeiten und Modulidentitäten bleiben exakt jene, die beim Build zugelassen wurden. Ein unabhängig aktualisierter Owner stellt die Prozessüberwachung und die exakte ausführbare Node-Datei bereit; er ersetzt nicht die Titan- oder Omnitron-Pakete der Anwendung. Der SDK-Commit der Anwendung und der Owner-Commit sind getrennte Identitäten und dürfen voneinander abweichen.

Beide Pfade verwenden dieselbe begrenzte Archivextraktion und Closure-Verifizierung. Vor der Ausführung prüfen sie den Archiv-Digest und die Größe, den kompilierten Start-Einstiegspunkt, den privaten Paketgraphen, die vollständige Nutzlast, das Ziel sowie die zulässigen Node-Optionen. Die geprüfte Auslieferung läuft offline ab, ohne Abhängigkeiten zu installieren oder den Graphen neu zu binden. Bei einer Abweichung wird der Vorgang unter Angabe der Ursache abgelehnt; erstellen Sie das Archiv für das erforderliche Ziel neu oder korrigieren Sie die deklarierte Eingabe, statt ein installiertes Archiv zu verändern.

Die Remote-Zulassung und die geprüfte Auslieferung nutzen dieselbe authentifizierte native Owner-Probe. Sie verifiziert den registrierten Supervisor, den laufenden Prozess, die versiegelte Runtime sowie das private residente Ausführungsprotokoll 1 von Netron. Die Probe ermittelt die Zieldaten direkt mit der tatsächlichen ausführbaren Node-Datei des Owners, unabhängig vom Controller und der SSH-Login-Shell. Bei der Zulassung werden Plattform, Architektur, Node-Version, native ABI, SHA-256 der ausführbaren Datei und libc mit dem jeweiligen Ersteller jedes Artefakts abgeglichen. Ein übereinstimmender Framework-Commit kann diesen Nachweis nicht ersetzen; unterschiedliche Framework-Commits sind zulässig.

Das empfangende Backend stellt den Extraktor aus seiner attestierten Runtime bereit; der Owner liefert das Ausführungs-Binding. Owner-ID, PID und Controller-Epoche werden vor der Auslieferung, Registrierung und dem Start geprüft. Ein unbekanntes Protokoll, ein gekoppelter Daemon oder eine geänderte Berechtigung führen zur Ablehnung des Vorgangs. Diese Prüfungen wahren die bestehenden Anforderungen an Rollen und Empfänger-Fencing; sie stellen keine knotenübergreifende Transaktion dar. Ein älterer Owner kann das eigene kompatible SDK seiner Anwendung ausführen, ohne neuere Launch-Receipt-Funktionen zu beanspruchen.

Die optionale Einstellung `NODE_OPTIONS=--max-old-space-size=<MiB>` muss mit dem im Archiv hinterlegten Wert übereinstimmen. Zusätzliche Modulpfade, Loader und Preloads können nicht attestiert werden. Nach dem Start verifiziert der Owner den Einstiegspunkt der Anwendung, die Runtime und den installierten Dateibaum. Anhand des Launch-Receipts können CLI und Console zwischen der Auslieferungshistorie und dem tatsächlich von einem Prozess ausgeführten Release unterscheiden.

### Remote-Start nach einer verlorenen Antwort auswerten {#remote-start-evidence}

Eine unterbrochene Verbindung lässt zwei getrennte Fragen offen: Hat der empfangende Knoten die Anwendung gestartet? Kann der Controller bestätigen, welches Release ausgeführt wird? Prüfen Sie das Launch-Receipt des Empfängers, die Anzahl der aktiven Anwendungen und den Anwendungszustand, bevor Sie einen Start wiederholen.

Der Controller kann nach dem Verlust einer SSH-Antwort die bereichsbezogene Diagnose des Empfängers auslesen. Dabei unterscheidet er zwischen einem ausstehenden Ergebnis, einer Zeitüberschreitung, einer verlorenen Daemon-Verbindung und einer geänderten Konfiguration. Ein Teilstart kann die Anzahl der aktiven Anwendungen enthalten. Die rohe CLI-Ausgabe verbleibt auf dem empfangenden Knoten.

Die Bereitstellung kann bis zu zwei Minuten warten, wenn die einzigen noch nicht abgeschlossenen Prüfungen die ersten Docker-Health-Probes sind. Sie überprüft vor der Installation der Anwendung dieselben Container-Identitäten und das vollständige Bereitstellungsergebnis.

### Lokalen Stack pinnen {#pin-a-local-stack}

Ein lokaler Stack kann seinen Anwendungscode getrennt vom Entwickler-Checkout vorhalten. Das ausgewählte Release bestimmt das Archiv und das Manifest, die für künftige Starts verwendet werden. Die Konfiguration des registrierten Projekts liefert weiterhin Arbeitsverzeichnisse, Umgebung, Datenpfade und Infrastruktur. Ein Stack, für den noch nie ein Release ausgewählt wurde, startet weiterhin aus seinem Arbeitsbaum.

Bei der Zulassung werden die Quelleingaben der Konfiguration mit dem Release-Commit verglichen. Relative Importe dürfen benachbarte Konfigurationen oder gemeinsam genutzte Dateien an beliebiger Stelle im selben Repository erreichen; diese Dateien und ausgelieferten Konfigurationsverzeichnisse werden in die Prüfung einbezogen. Ein verwendeter symbolischer Link und sein aufgelöstes Ziel nehmen beide daran teil: Eine alleinige Änderung des Links kann nicht stillschweigend eine andere Konfiguration mit aktuell identischen Bytes auswählen. Jeder verwendete Link muss getrackt sein, einschließlich Links in Verzeichnispfaden; sein aufgelöstes Ziel muss innerhalb desselben Repositories bleiben und darf keine ignorierte Quelleingabe sein. Dieselben Regeln gelten für Links, die von ausgelieferten Konfigurationsdateien verwendet werden. Nicht getrackte oder ausbrechende Links, ignorierte Ziele, importierter Code außerhalb des Repositories sowie Quellcode in einem Git-Submodul ohne eigenes verifiziertes Binding führen zur Ablehnung der Zulassung.

Ein Fehler bei der Eingabeinventarisierung bricht die Vorbereitung ab; er verkleinert nicht stillschweigend die Menge der geprüften Dateien. Gewöhnliche ignorierte Laufzeitdateien, etwa maschinenlokale Secrets, die explizit von der Konfiguration eingelesen werden, bleiben Laufzeiteingaben, deren Bytes nicht gegen den Release-Commit verifiziert werden. Diese Ausnahme macht weder ignorierten importierten Code noch das ignorierte Ziel eines verwendeten Symlinks zulässig. Ein Source-Receipt attestiert nicht jede externe Datei oder jeden externen Dienst, den vertrauenswürdiger Konfigurationscode lesen kann.

1. Erstellen Sie das Projekt-Release für das lokale Ausführungsziel. Jede Anwendung benötigt einen paketierten Einstiegspunkt und einen vollständigen Produktionsabhängigkeitsgraphen. Bootstrap-Apps müssen ihren eigenen kompatiblen Titan- und Omnitron-Adapter auflösen. Standardmäßig ist der gepackte Bootstrap `dist/bootstrap.js`. Setzen Sie `releaseEntry` der App, um eine andere kompilierte JavaScript-Datei innerhalb ihres Pakets auszuwählen.
2. Führen Sie `omnitron --json stack prepare-release <project> <stack> <release>` aus. Die Vorbereitung verifiziert die Archive und stellt sie in einem privaten Verzeichnis bereit. Dies kann erfolgen, während der Stack Datenverkehr bedient. Eine erfolgreiche Vorbereitung kann `prepared: true`, `ok: false`, `state: "requires-stop"` melden. Die Dateien sind bereit, doch aktive Anwendungen verwenden noch den bisherigen Code. Bei einem lokal geführten Stack mit eigenständigem Owner bedeutet `declarations: "refresh-required"`, dass der Controller Deklarationen dieses konkreten Kandidaten benötigt, bevor er die Beibehaltung der Infrastruktur prüfen kann. Ein Administrator führt `omnitron topology refresh <project> <stack> --release <release>` aus, während das aktuelle Deployment läuft. Prüfen Sie etwaige Erfassungsfehler pro Anwendung. Überprüfen Sie die Zulassung erneut und führen Sie `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` aus, um die tatsächlichen Ressourcen zu sichten, bevor Sie den Stopp einplanen. Eine Platzierung, die einen Stopp erfordert, meldet weiterhin diesen Zustand.
3. Notieren Sie die aktuelle Auswahl aus `omnitron --json stack status <project> <stack>` und stimmen Sie ein Wartungsfenster für die Anwendung ab. Um Datenbanken und andere Stack-Container weiterlaufen zu lassen, prüfen Sie `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` und führen Sie denselben Modus anschließend mit `--review <digest>` aus. Dadurch werden die Anwendungen gestoppt, die automatische Wiederaufnahme deaktiviert sowie die Infrastruktur-Eigentümerschaft und das ausgewählte Release beibehalten. Bestätigen Sie vor dem Fortfahren jedes Stopp-Receipt. Lassen Sie `--keep-infrastructure` nur dann weg, wenn der geprüfte Plan das Entfernen von Containern vorsieht. Halten Sie das vorherige Release oder den Arbeitsbaum für eine Wiederherstellung bereit.
4. Führen Sie `omnitron stack start <project> <stack> --release <release>` aus. Überprüfen Sie die Anwendungsbereitschaft sowie die quellspezifischen Health-Checks. Ein anschließender regulärer Start, einschließlich einer Controller-Wiederherstellung, wählt dasselbe Manifest aus. Ein Neuladen des Projekts bewahrt den physischen Release-Eintrag.

Der Controller speichert die ausgewählte ID und die SHA-256-Prüfsumme des Manifests in SQLite. Der Owner hält die Anwendungen im Fencing, während sich ihre Definitionen ändern. Verliert der Owner während des Wechsels eine Bestätigung, prüfen Sie den Stack, bevor Sie einen expliziten Start zum Abschluss des Vorgangs absetzen. Geänderte oder fehlende Release-Inhalte blockieren den Start.

Prüfen Sie vor dem Testen der Controller-Absturzwiederherstellung, dass `execution.recovery.status` für die neue Generation auf `ready` steht. Das Stoppen oder Starten einer Anwendung macht das vorherige Zertifikat ungültig. Bei einem Absturz vor dem nächsten Zertifikat bedient der residente Owner weiterhin seine Anwendungen, während der Supervisor auf den Abgleich wartet. Siehe [Wiederherstellung nach einem Backend-Absturz](./backend-handoff.md#recovery-after-a-backend-crash).

Für ein Rollback vergewissern Sie sich, dass die betroffenen Anwendungen gestoppt wurden, und führen denselben Startbefehl mit der vorherigen Release-ID aus. War die ursprüngliche Quelle der Arbeitsbaum, verwenden Sie `omnitron stack start <project> <stack> --working-tree`. Diese Wahl wirkt sich auf spätere Neustarts aus. Datenbankmigrationen, externe Schreibvorgänge und Ereignisse, die während der Ausfallzeit eingetroffen sind, benötigen einen eigenen Kompatibilitäts- und Wiederherstellungsplan. Ein Code-Rollback stellt diese Daten nicht wieder her.

Ein lokales Pinning erfordert einen verbundenen eigenständigen Execution-Owner unter macOS oder Linux sowie den zur Build-Zeit aufgezeichneten Digest der ausführbaren Node-Datei. Eine Zuordnung im Besitz eines anderen Controllers bezieht ihr Release von jenem Controller. Ein lokales Gateway, das ein veränderliches statisches Verzeichnis aus dem Arbeitsbaum ausliefert, kann diese Release-Auswahl nicht nutzen. Eine Anwendung, die auf ein Skript oder einen Symlink außerhalb des Archivs angewiesen ist, muss diese Abhängigkeit zunächst paketieren, bevor sie gepinnt werden kann.

### Anwendungen eines lokalen Stacks ändern {#changing-a-local-stacks-applications}

Verwenden Sie dieselbe Release-Vorbereitung, denselben geprüften Stopp und denselben expliziten Start, wenn ein lokaler Stack Anwendungen hinzufügt oder entfernt. Ein nicht gepinnter Entwicklungs-Stack nutzt denselben Owner-Vertrag mit seiner registrierten Konfiguration. Der Owner muss `stoppedStackReconciliation@1` ankündigen. Die CLI `stack prepare-release` und die Release-Zulassung in der Console zeigen an, welche beibehaltenen Registrierungen außer Dienst gestellt werden. Ein älterer Owner meldet das erforderliche Owner-Upgrade, bevor sich das ausgewählte Release ändert.

1. Bewahren Sie die vorherige Konfiguration, das vorherige Release und den Datenwiederherstellungsplan auf. Bereiten Sie die neue Konfiguration und das neue Release vor, einschließlich vollständiger Producer-Archive für alle importierten Anwendungen. Der Skript-Hash eines gemeinsamen Workers allein pinnt nicht das von ihm importierte SDK.
2. Prüfen Sie den Stopp des **gesamten alten Stacks** und führen Sie ihn vollständig durch. Sein beibehaltener Bestand umfasst auch Anwendungen, die bereits aus der Zielkonfiguration entfernt wurden. Verwenden Sie `--keep-infrastructure`, wenn seine Datenbanken und andere Container erhalten bleiben müssen.
3. Starten Sie das neue Release explizit. Der Owner verifiziert die exakten gestoppten Generationen, beendet veraltete Source-Watches, aktualisiert beibehaltene Definitionen und stellt Registrierungen außerhalb des Zielgraphen außer Dienst. Anschließend lässt er den normalen Start in Abhängigkeitsreihenfolge zu. Logs, Artefakte und Infrastruktur bleiben erhalten.
4. Überprüfen Sie das beobachtete Release und den Zustand (Health) jeder Anwendung. Prüfen Sie nach einer Unterbrechung des Controllers den tatsächlichen Owner-Zustand und wiederholen Sie den ausgewählten Start explizit. Die Kaltwiederherstellung liest dieselbe SQLite-Auswahl. Bootvorgang und automatische Wiederaufnahme entfernen beibehaltene Anwendungen niemals eigenständig.

Für ein Rollback stoppen Sie den aktuellen Stack, stellen die vorherige Konfiguration wieder her und wählen explizit dessen vorheriges Release aus. Zuvor außer Dienst gestellte Registrierungen werden aus diesen ursprünglichen versiegelten Artefakten wieder erstellt. Ein veralteter Plan, eine unbestätigte Prozessbeendigung, ein unvollständiger Vorgang oder ein fehlgeschlagener dauerhafter Schreibvorgang blockiert den Übergang; er wird nicht als erfolgreiche Entfernung gewertet.

Ein separater Entwicklungs-Stack kann dann HMR bereitstellen, während ein Stack für gemeinsam genutzte Dienste seinen versiegelten Producer-Graphen beibehält. Das Aufteilen eines bestehenden gemischten Stacks erfordert weiterhin einen geprüften Stopp aller Anwendungen, die zu diesem alten Stack gehören. Dies bietet keinen dauerhaften öffentlichen Stopp oder eine Quellenauswahl pro Anwendung und macht einen Wechsel des gesamten Stacks nicht sicher, ohne die betroffenen gemeinsam genutzten Dienste zu prüfen.

### Entwicklungsmodus und ausgewähltes Release {#development-mode-and-a-selected-release}

Ein lokaler Stack kann entweder seinen registrierten Arbeitsbaum (Working Tree) oder ein ausgewähltes Release ausführen. Ein lokaler Host, ein als `cwd` verwendeter Projekt-Checkout und `watch: true` bedeuten nicht automatisch, dass der laufende Code aus diesem Checkout stammt. Prüfen Sie die beobachtete Release-Identität und den Einstiegspunkt jeder Anwendung. Ein paketierter statischer Webserver führt kein Vite aus und bietet kein HMR; Änderungen am Checkout können diesen Server nicht aktualisieren.

Die aktuelle persistente Auswahl gilt für den **gesamten Stack**. `stack start --working-tree` ändert spätere Starts für alle seine Anwendungen und erfordert einen geprüften Stopp dieses Stacks. `project reread` behält ein ausgewähltes Release bei. Derzeit gibt es keinen dauerhaften Wechsel pro Anwendung zwischen Working-Tree- und Release-Code. Ersetzen Sie keine installierte Payload und definieren Sie keinen Owner-Eintrag privat um, um einen solchen Wechsel zu simulieren: Dies umgeht die Auswahl und kann bei einer Wiederherstellung verloren gehen.

Ein zuverlässiger Übergang pro Anwendung erfordert dieselbe persistierte Quellenauswahl bei Start, Reread und Diagnose zusammen mit einem auf die ausgewählten Anwendungen begrenzten Owner-Übergang. Er muss andere Prozessidentitäten bewahren, eine Unterbrechung des Controllers überstehen und die vorherige Quelle für ein Rollback beibehalten. Bis dieser Vertrag implementiert und qualifiziert ist, darf ein Stack, der gemeinsam genutzte wissenschaftliche oder Produktionsdienste enthält, nicht als Frontend-Workaround in den Entwicklungsmodus umgeschaltet werden.

### Eine Anwendung aus einem anderen Projekt verwenden {#use-an-application-from-another-project}

Ein Consumer kann eine Anwendung aus einem unabhängig erstellten Producer-Release pinnen. Das Producer-Release muss bereits im Release-Store des Controllers vorhanden sein. Ermitteln Sie dessen ID und den exakten `manifestSha256`-Wert mit `omnitron --json release show <release-id>`; die Console zeigt denselben Digest unter **Releases → Built with → Manifest SHA-256** an. Tragen Sie beide Werte in die Consumer-Konfiguration ein:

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

Erstellen Sie den Consumer über den regulären Befehl `omnitron release build`. Dieser prüft die Producer-Gates, Archivgröße und -Digest, den eingefrorenen Einstiegspunkt, die Paketquelle und das Ausführungsziel. Ein altes Archiv ohne diese Einträge kann nicht importiert werden. Ein Consumer-Alias ändert den Anwendungsnamen in seinem Stack; er erstellt das Archiv nicht neu und ersetzt auch nicht das SDK des Producers. Der Consumer enthält die exakten Bytes des Producer-Manifests sowie dessen Archiv, sodass er eigenständig bleibt, falls das eigenständige Producer-Release später aus dem Store entfernt wird. Verschachtelte Importe bewahren jede Producer-Referenz und ihre unabhängigen Gate-Ergebnisse.

Klappen Sie unter **Releases → Artifacts** die Quelle einer Anwendung auf, um deren Producer-Repository und -Commit, SDK-Commit, Ziel und Manifest-Kette einzusehen. CLI-Textausgabe und JSON zeigen dieselbe Herkunft pro Anwendung. Die Quellfelder auf oberster Ebene des Consumers beschreiben weiterhin seinen eigenen Build. Dies sind aufgezeichnete Build-Eingaben; aktuelle Startbeobachtungen verbleiben unter **Deployment state**.

Importierte Anwendungen verwenden derzeit eine verifizierte **lokale** Release-Installation. Bereiten Sie das Consumer-Release wie oben beschrieben vor und wählen Sie es aus. Die Node-Programmdatei, die ABI und die Plattform des Producers müssen zum lokalen Execution-Owner passen, und sein eigener Adapter sowie seine Abhängigkeiten müssen im Archiv verbleiben. Sein Standard-Arbeitsverzeichnis ist das installierte Paket. Ein explizites `cwd` kann externe veränderliche Daten benennen, darf jedoch keinen Runtime-Code und keine Abhängigkeiten aus einem Entwicklungs-Checkout wieder einführen. Ein `releaseFrom`-Eintrag darf nicht zusätzlich `bootstrap`, `script`, `releaseEntry`, `releaseRoot` überschreiben oder einen Watcher aktivieren.

Die Vorbereitung verifiziert den Code, ohne den Bootstrap des Producers auszuführen. Voraussetzungen und Topologie-Details bleiben unbekannt, bis seine Deklaration über den normalen Anwendungslebenszyklus verfügbar ist; ein nicht aufgelöster Import wird explizit gemeldet. Beim Ersetzen eines ausgewählten Releases vergleichen Migrationsprüfungen das tatsächliche Producer-Paket und seine vorhandenen Migrationsdateien. Eine fehlende vorherige Herkunft (Provenance) oder geänderte angewendete Migrationen blockieren das Update.

Ein Remote-Deployment einer importierten Anwendung wird abgelehnt, bevor Provisioning- oder Registrierungsänderungen vorgenommen werden. Es erfordert vom Producer erfasste Deployment-Deklarationen und einen kompatiblen Remote-Owner; ein lokaler Import gewährt diese Fähigkeiten nicht. Ältere lokale Owner können das verifizierte Paket ausführen, ohne eine Startquittung zu melden. Das ausgewählte Release und die geprüften Dateien bleiben nützliche Nachweise, aber keines von beiden wird als bestätigte aktuelle Prozessidentität dargestellt.

### Ein Release-Artefakt in einem lokalen Docker-Dienst einbinden {#mount-a-release-artifact-in-a-local-docker-service}

Verwenden Sie `infrastructure.artifactVolumes`, wenn ein Dienst wie beispielsweise ein Gateway Dateien benötigt, die in einem Anwendungsartefakt ausgeliefert werden. Ein Gateway kann etwa das Verzeichnis `dist/public` einer gepinnten Anwendung namens `web` ausliefern:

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

Deklarieren Sie `web` unter `apps`. Setzen Sie `enabled: false`, wenn das Gateway seine Dateien ausliefert und der Stack keinen Web-Prozess starten soll. Der Release-Builder bindet das referenzierte Artefakt ein, prüft die Mount-Deklaration und zeichnet alle deklarierten Migrationsprogramme auf. Das Erstellen des ersten Consumer-Releases erfordert weder einen laufenden Stack noch eine bestehende Consumer-Installation.

Bereiten Sie vor dem Starten des Stacks das Consumer-Release vor und wählen Sie es aus. Omnitron verifiziert die installierte Payload und bindet deren Verzeichnis schreibgeschützt unter `target` ein. Die Stack-Diagnose in CLI und Console benennt Anwendung, Dienst und Ziel, die noch auf die Auswahl warten. Die Topologie kann den deklarierten Dienst bereits anzeigen, bevor sein Artefakt installiert ist.

### Herkunft der ausgeführten Anwendung auslesen {#read-the-executing-applications-origin}

Eine paketierte Anwendung kann den öffentlichen Einstiegspunkt `@omnitron-dev/omnitron/runtime` verwenden, um ihre dauerhafte Ausgabe den für ihren Start zugelassenen Bytes zuzuordnen. Der reguläre Omnitron-Bootstrap stellt `RUNTIME_CONTEXT` über Titan Dependency Injection bereit, bevor Eager-Provider initialisiert werden. Dadurch entsteht keine Abhängigkeit von Titan selbst zu Omnitron.

`InstalledRuntimeContext` besitzt zwei explizite Zustände:

| Zustand | Bedeutung | Anwendungsverhalten |
| --- | --- | --- |
| `verified` | Der kompilierte Einstiegspunkt, die installierte Payload, das SDK-Binding, die Node-Programmdatei und die zulässigen Optionen stimmen mit der privaten Installationsquittung überein. | Producer- und Consumer-Identität zusammen mit neuen Ausgaben protokollieren. |
| `unavailable` | Die Entwicklungsumgebung oder eine Legacy-Installation besitzt keinen kompatiblen Herkunftsvertrag. | Unbekannte Herkunft melden oder einen Vorgang ablehnen, der diese erfordert. |

Fehlerhafte Metadaten, eine veränderte Payload oder eine nicht übereinstimmende Runtime lösen `RuntimeOriginVerificationError` aus. Diese Fehler werden niemals zu einem nicht verfügbaren Kontext. Verifizierte Bootstrap-Kindprozesse müssen kompilierte Module aus derselben geprüften Installation laden. Die Entwicklung im Working Tree behält ihren regulären Ladepfad bei.

Der verifizierte Kontext enthält `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` und `observedAt`. Importierte Artefakte behalten das Release, das Manifest, das Archiv, den Projekt-Commit und den SDK-Commit des ursprünglichen Producers bei. Der Consumer erfasst das ausgewählte Release und den Anwendungs-Alias separat. Lokale Vorbereitung und Remote-Quittungserstellung verwenden dieselbe Herkunftszuordnung. Wenn ein kompatibler Owner ein Consumer-Binding verifiziert, gruppieren CLI und Console dessen Anwendungen unter diesem ausgewählten Release und behalten jeden ursprünglichen Producer in den aufgeklappten Nachweisen bei. Unterschiedliche Producer innerhalb eines Consumer-Releases werden daher nicht fälschlicherweise als widersprüchliche Deployments interpretiert. Fehlende oder fehlerhafte Consumer-Nachweise werden niemals zu einer bestätigten Auswahl; Legacy-Startquittungen behalten ihre ursprüngliche Bedeutung.
Remote-Importe unterliegen weiterhin den oben beschriebenen Deployment-Einschränkungen.

`ownerAttestation` ist explizit `null`: Die Payload-Verifizierung beim Start ist weder eine Startquittung des Process-Owners noch eine kontinuierliche Überprüfung des laufenden Arbeitsspeichers. Ein älterer Owner kann die Anwendung ausführen, während ihre Startidentität ungemeldet bleibt. Das Anwendungs-SDK kann keine nicht unterstützten Owner-Fähigkeiten hinzufügen.

Rufen Sie bei einem eigenständigen kompilierten Skript `verifyInstalledRuntime(new URL(import.meta.url))` auf, bevor Sie mit der Arbeit beginnen. Dies verifiziert den tatsächlichen Skript-Einstiegspunkt; Umgebungsvariablen, der Git-HEAD eines Quellcode-Checkouts und eine Paketversion sind kein Ersatz dafür. Browser-DTOs können `ArtifactIdentity`, `assertArtifactIdentity` und `parseArtifactIdentity` aus `@omnitron-dev/omnitron/runtime/identity` verwenden, ohne Dateisystem- oder Prozess-APIs zu importieren. Das Parsen validiert die sechs Identitätsfelder; es lässt kein Artefakt zu und beweist nicht, dass ein Aufrufer wahrheitsgemäße Metadaten geliefert hat.

Bei einem Datensammler (Data Collector) sollten Sie eine Ingestionssitzung mit diesem Kontext festschreiben, bevor Sie einen externen Stream öffnen, und diese Sitzungsidentität durch die nachgelagerte Verarbeitung hindurch beibehalten. Versehen Sie historische Zeilen oder Nachrichten eines anderen Producers nicht nachträglich mit der Runtime des aktuellen Aggregators. Halten Sie fehlende historische Nachweise explizit fest.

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

`releaseFileHashes` lehnt Symlinks ab. Der Archiv-Writer unterstützt außerdem interne relative Links für Abhängigkeitsgraphen, sortiert Einträge, bewahrt Ausführungsbits (Executable Bits) auf und entfernt Dateisystem-Zeitstempel. Eine exklusive Erstellung schützt ein bestehendes Release, wenn zwei Builder gleichzeitig fertig werden.

## Erstellen und inspizieren {#build-and-inspect}

Registrieren Sie das Projekt und committen Sie dessen `pnpm-lock.yaml`. Der ausgewählte
Projekt-Commit bestimmt, wie der Controller das Framework bezieht.

- **Paket-Registry.** Deklarieren Sie `@omnitron-dev/omnitron` in einem Workspace-Importer.
  Der Controller löst die Registry-Konfiguration des Projekts auf, prüft die
  Originalarchive gegen die SHA-512-Digests des Lockfiles, verifiziert ihren gemeinsamen
  Quell-Commit und prüft die installierten Paketdateien. Ein benachbarter Omnitron-Checkout
  ist nicht erforderlich. Archive müssen einen vollständigen `gitHead` enthalten; ältere
  Pakete ohne diesen Nachweis können ihren Framework-Commit nicht belegen.
  Registry-Zugangsdaten gehören in die Konfiguration des Paketmanagers, nicht in das
  Release-Manifest.
- **Committete Framework-Archive.** Ein Workspace kann lokale Framework-Tarballs in Git
  pinnen. Geben Sie den exakten Quell-Commit mit `--omni-commit <sha>` an.
  Der Release-Builder erstellt diesen Commit unabhängig aus der ausgewählten Quelle,
  vergleicht die Paketinhalte mit den Archiven, prüft deren Lockfile-SHA-512-Digests
  und verifiziert die installierten Paketdateien. Es ist weder ein Hosting-Anbieter noch
  ein Branch-Name zwingend erforderlich. Ein vom konsumierenden Projekt geschriebenes
  Manifest kann die Paketherkunft nicht allein nachweisen.
- **Verknüpfter Checkout.** Richten Sie für die Framework-Entwicklung die Workspace-Links
  auf einen einzelnen Omnitron-Checkout aus. Der Controller erstellt die verknüpften Pakete
  aus dessen sauberem Klon. Das Mischen von verknüpften und Registry-Framework-Paketen führt
  zum Fehlschlagen des Builds.

### Build-Ergebnis lesen {#read-the-build-result}

Ein aufbewahrtes Manifest bedeutet, dass die Paketierung abgeschlossen wurde; es bedeutet
nicht, dass das Release seine Prüfungen bestanden hat. CLI und Console interpretieren
dieselben aufgezeichneten Gate- und Artefakt-Ergebnisse. `release build` beendet sich nur
dann mit **0**, wenn jede aufgezeichnete Prüfung bestanden wurde und kein Artefakt
fehlgeschlagen ist, mit **1** bei einer fehlgeschlagenen Prüfung oder einem fehlgeschlagenen
Artefakt und mit **2**, wenn Prüfungen fehlen oder nicht abgeschlossen wurden
(einschließlich `--skip-gates`, Timeouts und abgebrochener Prüfungen). Ein Fehler hat
Vorrang vor nicht abgeschlossenen Prüfungen. Signale und frühere Build-Ausnahmen behalten
ihre regulären Exit-Codes ungleich null.

Console markiert einen nicht erfolgreichen Build als fehlgeschlagen, zeigt den spezifischen
Gate- oder Artefakt-Grund an und bewahrt Release-ID, Manifest, Protokolle sowie
Einzelergebnisse für die Diagnose auf. Erfolgreiche Build-Prüfungen autorisieren kein
Deployment: Ziel-, Quellen-, Runtime-, Rollen- und Lifecycle-Zulassung laufen bei der
Auswahl des Releases weiterhin durch.

### SDK-Quelle auswählen {#choose-an-sdk-source}

Repository-Speicherort und Vertrauen sind getrennte Belange. Omnitron verwendet Git statt
der API eines Hosting-Anbieters, um die Quellhistorie zu inspizieren. GitHub, GitLab,
private Server, Mirrors und lokale Repositories nutzen denselben Vertrag. Das Repository
des offiziellen Pakets ist ein durch dessen Metadaten vorgegebener Standardwert, keine
Plattformanforderung.

Legen Sie die Projektstandards neben den bestehenden Release-Gates in der `package.json`
des Workspaces ab:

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
`refs/heads/...` setzt voraus, dass der exakte Commit zu diesem Branch gehört; ein
vollständiges `refs/tags/...` setzt voraus, dass er mit diesem Tag übereinstimmt. Das
Weglassen impliziert nicht `main`. Die Konfiguration wird aus dem ausgewählten
Projekt-Commit gelesen. Die Auswahl folgt einer festen Reihenfolge: ein Build-Override,
das committete `omnitron.framework` und anschließend die Repository-Metadaten des im
Lockfile fixierten Framework-Pakets. Ältere Pakete ohne Repository-Metadaten verwenden das
im Builder-Paket deklarierte Repository. Die verknüpfte Entwicklung nutzt ihren verknüpften
Checkout, sofern keine explizite Quelle ausgewählt wird. Eine ungültige explizite
Konfiguration schlägt fehl, statt stillschweigend eine andere Quelle auszuwählen.

Ein gezielter Override pro Build ersetzt diese Auswahl:

Über Console oder RPC erfordert die Auswahl eines anderen SDK-Repositories oder das
Übergeben eines nicht leeren Umgebungs-Overrides eine aktuelle Administrator-Sitzung sowie
eine dauerhafte Audit-Absicht, bevor der Build startet. Quellskripte und
Umgebungseinstellungen für Git, Paketmanager oder Interpreter können Code als OS-Benutzer
des Controllers ausführen. Das Audit protokolliert die Namen der Umgebungsvariablen,
niemals deren Werte. Ein leeres Umgebungsobjekt stellt keinen Override dar. Operatoren
können registrierte Projekte weiterhin mit committeten Quelleinstellungen und der
bestehenden Controller-Umgebung erstellen. Die lokale CLI arbeitet mit den bestehenden
Berechtigungen des aufrufenden OS-Benutzers; die Umgebungsvalidierung gilt weiterhin.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrationen und Browser-Formulare können dieselbe Anfrage mit der reinen Funktion
`parseFrameworkSource` aus `@omnitron-dev/omnitron/release-source` validieren. Sie gibt
den `FrameworkSource`-Vertrag zurück und weist unbekannte Felder, mehrdeutige Refs sowie
Zugangsdaten zurück; sie ruft keinen Code ab und erteilt keine Build-Berechtigung.

Der Build-Dialog in Console stellt dieselben Optionen unter **SDK-Quelle** bereit.
Reguläre Builds benötigen keine zusätzlichen Felder. CLI und Console melden das
ausgewählte Repository, den Ref und den exakten Commit im Build-Fortschritt. Overrides
werden zusammen mit der Build-Anfrage aufgezeichnet, und das resultierende Manifest
bewahrt das aufgelöste Repository, den exakten Commit sowie jeden erforderlichen Ref auf.
Console deaktiviert Overrides ohne aktuellen Administrator-Zugriff oder wenn ein älterer
Controller keine Unterstützung dafür meldet; solche Controller behalten ihr bisheriges
Quellenauswahlverhalten bei.
Zugangsdaten müssen im SSH-Agenten oder Credential-Helper von Git verbleiben; URLs mit
Passwörtern oder HTTP-Tokens werden zurückgewiesen, bevor die Anfrage protokolliert wird.

Registry-Downloads verwenden die eigene Konfiguration, Authentifizierung und den eigenen
HTTP-Client von pnpm. Der saubere ausgewählte Workspace liefert `pnpm-workspace.yaml` und
`.npmrc`; die Benutzerkonfiguration liefert Zugangsdaten, einschließlich benutzerspezifischer
`tokenHelper`-Befehle. Scope-Registries, TLS- und Proxy-Optionen folgen derselben Rangfolge
wie beim Frozen-Install. Die Download-Verifizierung führt niemals Paket-Lifecycle- oder
`.pnpmfile`-Hooks aus. Die ursprünglichen komprimierten Bytes müssen mit dem committeten
SHA-512 übereinstimmen, bevor ihr Inhalt eine Paketidentität begründen kann.

Betreiben Sie den Controller in einer regulären Umgebung ohne Git-Repository- oder
Objekt-Umleitungen wie `GIT_DIR` oder `GIT_OBJECT_DIRECTORY`. Die Quellenverifizierung
weist diese Overrides zurück, da sie verändern können, welches Repository inspiziert wird.
Der Release-Executor erbt umgebende Umgebungsschlüssel. Eine interne Registry-Anfrage,
die das Entfernen eines Schlüssels erfordert, wird vor dem Start eines Workers
zurückgewiesen; eine partielle Umgebung wird nicht als isolierte Prozessumgebung
behandelt. Git-Credential-Helper und SSH-Konfiguration bleiben verfügbar.

### Aus lokalen Quellen erstellen {#build-from-local-sources}

Der lokale Git-Checkout des registrierten Projekts liefert dessen ausgewählten Commit; ein
erreichbarer Projekt-Hosting-Dienst ist nicht erforderlich, um diese lokalen Eingaben zu
klonen. Verwenden Sie explizit ein lokales SDK-Repository, wenn dessen Commit nur auf der
Build-Maschine verfügbar ist:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Der Builder erstellt weiterhin saubere Klone, führt den Frozen-Install sowie die
deklarierten Gates aus und verifiziert die Archivinhalte. Vorbereitete Abhängigkeiten oder
eine erreichbare Registry sind erforderlich; die Wahl von lokalem Git macht fehlende Pakete
nicht verfügbar. Für einen vollständig offline ausgeführten Build bereiten Sie diese
Abhängigkeiten und alle Gate-Fixtures zuerst vor.

Die Veröffentlichung der Quellen ist eine separate Beobachtung zur Build-Zeit. Ein lokales
Repository kann eine gültige Build-Eingabe sein, ohne remote veröffentlicht zu sein. Ein
Netzwerkfehler oder eine nicht verfügbare Historie gilt als **unbestätigt**, nicht als
Beleg dafür, dass ein Commit unveröffentlicht ist. Zwischengespeicherte
Remote-Tracking-Branches allein weisen keine Veröffentlichung nach. Die Richtlinie
`release.requireOnRemote` des Stacks entscheidet, ob eine bestätigte Remote-Veröffentlichung
für das Deployment erforderlich ist. Wenn sie weggelassen wird oder `false` ist, ist eine
Veröffentlichung keine Voraussetzung; ein Release muss dennoch jede andere Anforderung
erfüllen. Ein explizites `true` bleibt durchgesetzt, auch für importierte Producer.
Quellen-Overrides überspringen weder Gates noch Prüfsummenprüfungen oder diese Richtlinie.
Diese Zustände geben niemals an, wo eine Anwendung läuft. Die Offline-Nutzung setzt
außerdem voraus, dass die ausgewählten Quellen, Abhängigkeiten und deklarierten Gates in
dieser Umgebung verfügbar sind.

In Console identifizieren **Releases → Erstellt mit** und der CLI-Befehl
`omnitron release show` die Framework-Quelle und die Paketanzahl. Verwenden Sie `--json`
in der CLI, um die aufgezeichneten npm-Versionen und Integritäts-Digests zu inspizieren.
Auf einem Remote-Stack erfordert ein Registry-Release einen verifizierten Execution-Owner
und ein kompatibles Node-Target. Sein Anwendungs-SDK bleibt der exakte gepackte Graph, der
vom Producer identifiziert wurde; es muss nicht denselben SDK-Commit wie der Owner teilen.
Ein Backend-Upgrade allein kann einen älteren Owner für die Anwendungen verantwortlich
belassen.

Die Release-Zulassung bezieht native Nachweise über dieselben registrierten
SSH-Zugangsdaten, dieselbe Host-Verifizierung und denselben privaten Netron-Endpunkt wie
die Installation. Sie leitet die Kompatibilität nicht aus der öffentlichen Daemon-Version
ab und verlangt nicht, dass eine Anwendung das SDK des Controllers verwendet. Die aktuelle
Remote-Prüfung für Managed-Owner unterstützt Linux-systemd-Installationen; eine lokale
Installation verifiziert ihren residenten Owner und die native ausführbare Datei auf dem
lokalen Host. Ein geänderter Owner oder Controller-Grant macht den Nachweis ungültig. Ein
nicht verfügbarer Owner, ein unvollständiges Target oder ein gekoppelter Daemon führt zu
einer Ablehnung vor jeder Migration oder jedem Anwendungsneustart. Beheben Sie die
genannte Bedingung und wiederholen Sie die Release-Prüfung; das Ändern eines Build-Stempels
stellt keine Kompatibilität her.

Fixieren Sie `--project-commit`, um einen Build zu reproduzieren. Bei verknüpften Quellen
wählt `--omni-commit` eine Revision aus. Bei Registry-Paketen prüft es den exakten Commit,
der bereits durch deren Archive fixiert ist.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` schließt das statische Bundle für die Gateway-Umgebung dieses Stacks ein.
Das Deployment behält die Build-Verzeichnisse bei, die von laufenden und gestoppten
Gateways eingehängt sind, einschließlich älterer Gateways, die einen Build direkt einhängen.
Ein fehlender `current-<project>-<stack>`-Link identifiziert keinen anderen Build: Der
ursprüngliche Mount bleibt vor der Aufbewahrungsbereinigung geschützt. Bestehende
Browser-Tabs behalten den Zugriff auf ihre inhaltsgehashten Assets, wenn ein neuerer Build
veröffentlicht wird.

`--keep-source` bewahrt die Build-Klone nach erfolgreichem Abschluss auf. `--skip-gates`
zeichnet die Gates als nicht ausgeführt auf; es erzeugt kein verifiziertes Release, das für
einen Stack geeignet ist, der diese Gates erfordert.

Um die bestehenden Prüfungen des Workspaces als Release-Gates auszuführen, deklarieren Sie
deren Skriptnamen in der `package.json` des Workspaces. Setzen Sie beispielsweise
`"omnitron": {"release": {"gates": ["typecheck", "test"]}}`, wenn beide Skripte existieren.
Jedes wird der Reihe nach über `pnpm run` ausgeführt. Ein fehlgeschlagenes oder
unterbrochenes Skript lässt jedes nachfolgende Gate als `not-run` markiert zurück.
Verwenden Sie genau eine Gate-Definition pro Workspace. Ein Projekt, das sowohl diese Liste
als auch `scripts/gates.mjs` bereitstellt, schlägt bei der Validierung fehl.

Lesen Sie die Gate-Ergebnisse und die Artefaktliste vor dem Deployment. Das Manifest
beschreibt, was gebaut wurde; der Audit-Trail des Daemons beschreibt, welches Release ein
Stack übernommen hat.

## Verstehen, was gebaut wurde und was läuft {#understand-what-is-built-and-what-is-running}

Ein Projekt besitzt mehrere Stacks. Ein Release ist ein gespeicherter Build, der
auf mehreren Stacks bereitgestellt werden kann; das Bauen oder Herunterladen
startet noch keine Anwendungen. Halten Sie diese Beobachtungen getrennt:

| Nachweis | Was er belegt |
| --- | --- |
| Release-Manifest | Quell-Commits, Build-Gates und paketierte Artefakte |
| Aktuelles Stack-Inventar | Beobachteter Prozessstatus, Anwendungsanzahl und Erreichbarkeit der Nodes |
| Letztes aufgezeichnetes Deployment | Der neueste `stack.start`-Audit-Eintrag für diesen Stack |
| Attestierung | Was Probes gemessen haben, auf welchem Stack und zu welchem Zeitpunkt |
| Git-Veröffentlichungs-Snapshot | Das zur Build-Zeit aufgezeichnete Ergebnis der Quellveröffentlichung; neue Builds fragen das deklarierte Origin ab |

Wählen Sie in der Console das Projekt aus und öffnen Sie **Releases**.
**Deployment-Status** listet die zugehörigen Stacks, die Platzierung, die
Anzahl laufender/konfigurierter Anwendungen sowie das letzte aufgezeichnete
Deployment auf. Dieselbe Ansicht erscheint in den Release- und Stack-Details.
Stack- und Release-Links verbinden diese Ansichten miteinander. Die Artefaktliste
zählt den Speicherbedarf auf dem Controller innerhalb des ausgewählten
Projektfilters. Sie gibt nicht die Anzahl aktiver Deployments an. **Hohe
Host-Auslastung** erfasst, dass der 5-Minuten-Load-Average eines Build-Hosts
beim Abschluss der Prüfungen über der Anzahl seiner CPU-Kerne lag;
Gate-Ergebnisse bleiben davon getrennt.

Beispielsweise beschreiben `dev: stopped, Apps 0/6` und `test: running, Apps 6/6`
zwei konfigurierte Stacks, bei denen nur der Remote-Stack läuft. Ein historisches
Release neben `test` beweist nicht, dass diese Prozesse nach späteren Updates
weiterhin diesen Build verwenden. Aktualisierte Owner melden verifizierte
Start-Belege: Release-ID, ursprünglicher Manifest-SHA-256, Artefakt-SHA-256,
Launch-ID und Verifizierungszeitpunkt werden bei jeder Prozessbeobachtung
mitgeführt. Die Console zeigt **Launch-Release verifiziert** nur dann an, wenn
jede beobachtete laufende Anwendung über vollständige, konsistente Start-Nachweise
verfügt. Fehlende Peers, ältere Owner, widersprüchliche Manifeste und gemischte
Releases bleiben explizit sichtbar. Ein Beleg identifiziert das beim Start
zugelassene Artefakt; bereits in den Arbeitsspeicher geladener Code wird dadurch
nicht fortlaufend überprüft. Leiten Sie die Start-Identität niemals aus dem
letzten Audit-Eintrag, einem Verzeichnisnamen oder einem Build-Cache-Marker ab.
Ein nicht erreichbarer Node oder eine fehlgeschlagene Inventar-Anfrage bleibt
unbekannt – nicht gestoppt oder leer. Start-Belege vertrauen dem Node, seinem
Prozess-Owner und dem lokalen Dateisystem; sie sind keine signierten
Remote-Attestierungen gegen einen kompromittierten Host oder einen anderen
Prozess mit denselben Rechten des Betriebssystem-Benutzers.

Der Owner meldet außerdem die aktuelle `generation` der Anwendung, unabhängig von
der `launchId` ihres Belegs. Der gemeinsame Reader verlangt deren Übereinstimmung,
wenn der Owner eine Generation liefert. Dies umfasst Thread-Worker, Prozess-Pools
und reine Worker-Anwendungen ohne einzelne Haupt-PID; `pid: null` bedeutet
nicht, dass eine solche Anwendung gestoppt wurde. Der Austausch eines
Kindprozesses macht den aktuellen Beleg ungültig. Bei installierten Anwendungen
wiederholt der automatische Austausch vor dem Spawnen die ursprüngliche
Verifizierung der ausführbaren Datei und der Loader-Umgebung. Sobald sich die
Zugehörigkeit stabilisiert hat, prüft der Owner das installierte Release erneut
und bestätigt ausschließlich die exakten, aktiven Supervisor-Kindprozesse und
Pool-Worker, die während dieser gesamten Prüfung beobachtet wurden. Eine
geänderte Datei, eine fehlgeschlagene Zulassung, ein fehlender Worker oder ein
gleichzeitiger Stopp belässt die Ursache ausdrücklich als **nicht gemeldet**.
Normales Worker-Recycling kann daher wieder einen verifizierten Beleg erhalten,
ohne dass die gesamte Anwendung neu gestartet werden muss. Ein teilweise
abgeschlossenes Resize kann die tatsächlichen Mitglieder bestätigen; Readiness
und die angeforderte Worker-Anzahl bleiben getrennte Beobachtungen.

Eine veraltete oder fehlerhafte Generation lässt sich durch eine positive PID
nicht retten. Ältere Owner ohne Generation behalten ihre PID-basierte
Auswertung bei; Anwendungen ohne Haupt-PID bleiben **nicht gemeldet**, bis ein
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
Exit-Code `0` bedeutet, dass die verfügbaren Beobachtungen den Bericht
vollständig auflösen; `2` bedeutet unvollständige Nachweise, einschließlich eines
nicht gemeldeten aktuellen Releases oder nicht verfügbarer Historie bzw. eines
nicht verfügbaren Inventars; `1` bedeutet einen Befehlsfehler. JSON trennt
`inventory`, `history` und `runningRelease` pro Stack. Die älteren `list`- und
`show`-JSON-Ausgaben behalten `deployedOn` aus Kompatibilitätsgründen bei und
kennzeichnen dessen Bedeutung mit `deploymentEvidence: "audit-history"`.

Wenn Start-Nachweise fehlen oder sich eine Installation möglicherweise geändert
hat, verwenden Sie **Installierte Dateien prüfen** in der Zeile des
Deployment-Status des Stacks oder `--inspect-installed` in der CLI. Dies ist eine
explizite, schreibgeschützte Operation, die Viewern zur Verfügung steht; sie
läuft niemals während des Status-Pollings und startet niemals Anwendungen neu.
Der Node bindet seinen Lesevorgang an aktuelle Owner-Beobachtungen des
Prozesses, der Startzeit und des Einstiegspunkts und berechnet anschließend die
Hashes der vorgehaltenen Archive sowie des aktuellen Bootstraps. Der Controller
gleicht Archiv-SHA-256 **und Byte-Anzahl** mit jedem passenden Projekt-Manifest
ab.

Das Ergebnis trennt ein vorgehaltenes Basis-Release von installierten
Änderungen. Ein geänderter Bootstrap oder ein abweichend gemeldeter
Framework-Build gilt als **modifiziert**. Wiederverwendete Artefakte können zu
mehreren Releases passen: Alle Kandidaten bleiben als mehrdeutig sichtbar. Ein
passender Bootstrap ist nur eine Teilprüfung der Installation; andere Dateien und
der geladene Arbeitsspeicher sind damit nicht nachgewiesen. Festplattenbeobachtungen
erzeugen niemals Start-Belege. Fehlende Archive, nicht unterstützte Node-Backends,
nicht verfügbare Build-Stempel, Katalogfehler und Änderungen während der Prüfung
bleiben explizit sichtbar, statt zu einem falschen Treffer zu führen. JSON fügt
eine separate `installed`-Collection hinzu, ohne `runningRelease` zu verändern;
Änderungen, Mehrdeutigkeiten oder eine unvollständige Prüfung führen ebenfalls
zum Exit-Code `2`.

Die Prüfung ist begrenzt: ein Scan pro Node, maximal 32 Anwendungs-Handles, acht
Archive pro Installation, 512 MiB pro Archiv und 2 GiB Archiveingabe pro Node.
Archiv-Unterprozesse haben ein Zeitlimit von zehn Sekunden und eine begrenzte
Ausgabe; die Festplattenarbeit des Nodes hat ein Zeitlimit von 45 Sekunden. Ein
Stack prüft maximal 16 Nodes mit vier gleichzeitigen Anfragen und meldet alle
Nodes, die aufgrund des Zeitbudgets ausgeschlossen wurden. Größere Installationen
oder fehlende Quellen erfordern eine separate Integritätsuntersuchung. Vom Viewer
werden keine Dateipfade, Umgebungsvariablen oder Archivinhalte entgegengenommen.

Die neutrale Kennzeichnung **Verlauf: test** steht für ein aufgezeichnetes
Deployment. **Git: Veröffentlichung aufgezeichnet** bedeutet, dass das Manifest
ein positives Ergebnis der Quellveröffentlichung aufgezeichnet hat. **Git:
unveröffentlichte Quelle** bedeutet, dass ein negatives Ergebnis aufgezeichnet
wurde, einschließlich einer ausdrücklich lokalen Quelle. **Git: nicht
verifiziert** bedeutet, dass der Builder die Veröffentlichung nicht feststellen
konnte. Diese Kennzeichnungen beschreiben Quellnachweise – nicht die Ausführung
auf Localhost, den Upload-Status im Artefakt-Store oder die aktuelle
Verfügbarkeit eines Git-Servers.

Neue Builds fragen die aktuellen Branches und Tags des deklarierten Origin ab.
Zwischengespeicherte Remote-Refs allein können eine Veröffentlichung nicht belegen.
Ältere Manifeste behalten die schwächere Remote-Tracking-Beobachtung ihres
Builders bei; ein Upgrade der Console stärkt oder überschreibt diese Belege
nicht. Führen Sie einen Rebuild durch, um die neue Beobachtung zu erhalten. Die
bestehende Stack-Richtlinie `requireOnRemote` wertet weiterhin das
aufgezeichnete Ergebnis aus, sodass ein Upgrade angepinnte Releases oder ein
Rollback nicht stillschweigend ungültig macht.

Importierte Konfigurationen behalten ihren Runtime-Namespace bei. Der
Deployment-Status verknüpft diesen Namespace mit dem kanonischen Projekt/Stack
und wählt den neuesten Eintrag aus. Widersprüchliche Einträge oder ungültige
Zeitstempel bleiben explizite Unsicherheiten; eine zusätzliche
Projektregistrierung ist nicht erforderlich.

Der browser-sichere Einstiegspunkt `@omnitron-dev/omnitron/release-reading`
exportiert `readReleaseDeploymentState`, `stackDeploymentHistory` und
`readSourcePublication` für andere Clients. Er kombiniert die bestehenden Stack-
und Audit-APIs, ohne etwas zu provisionieren, zu starten, zu stoppen oder
bereitzustellen.

## Abhängigkeitsidentität {#dependency-identity}

Führen Sie für die lokale SDK-Entwicklung `omnitron sdk init` aus, um den verwalteten pnpm-Hook zu installieren oder zu aktualisieren. Relative `file:`- und `link:`-Overrides werden im Entwicklungsprofil ausgehend vom Consumer-Workspace aufgelöst, einschließlich transitiver Abhängigkeiten. Verwenden Sie `omnitron sdk registry` für veröffentlichte Pakete oder `omnitron sdk vendored` für eingecheckte Archive.

Das lokale Bundle enthält Workspace-Pakete und lokale `file:`-Archiv-Overrides.
Es fragt pnpm nach den effektiven Overrides, validiert den Paketnamen jedes
Archivs und zeichnet dessen Version sowie SHA-256 in `BUNDLE.json` auf. Das Ziel
installiert genau diese Bytes. Ein fehlendes Archiv oder ein Archiv außerhalb
seines Quell-Workspaces lässt den Build fehlschlagen, statt stillschweigend das
veröffentlichte Paket auszuwählen. Die Kopie wird vor Abschluss des Bundles erneut
verifiziert; wird ein Archiv während des Packens verändert, schlägt der Build
fehl. Archivinhalte, Auflösungskonfiguration und Lockfiles fließen ebenfalls in
den Anwendungs-Build-Cache ein, einschließlich Ersetzungen mit gleicher Version.

Direkte Abhängigkeiten und optionale Abhängigkeiten verwenden dasselbe Override
wie transitive Consumer. Auch Registry-Versions-Overrides bleiben erhalten.
Plattformspezifische Binaries werden auf dem Zielsystem installiert; ein
macOS-`node_modules`-Verzeichnisbaum wird niemals nach Linux kopiert. Nach der
Veröffentlichung einer Abhängigkeit auf npm aktualisieren Sie deren Version und
Lockfile, entfernen deren lokales Archiv-Override und verifizieren vor dem
Deployment eine saubere Installation.

### Abhängigkeit aus der Registry verifizieren {#promoting-a-dependency-from-npm}

Vergleichen Sie bei einem koordinierten Xec- oder Kysera-Release jede exakte
Version mit dem gespeicherten SHA-512 des Publishers. Ein akzeptierter Upload,
ein Distribution-Tag und ein herunterladbarer Tarball können zu unterschiedlichen
Zeitpunkten sichtbar werden. Laden Sie nach Paketname und exakter Version aus
einem frischen Cache herunter, um denselben Index wie bei einer Installation zu
nutzen. Falls dieser Lesevorgang nach der Annahme des Uploads durch npm `ETARGET`
zurückgibt, behalten Sie den ursprünglichen Beleg bei und wiederholen Sie den
Lesevorgang, sobald sich der Registry-Index aktualisiert.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.10'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Vergleichen Sie den SHA-512 der heruntergeladenen Bytes sowohl mit der
Registry-Integrität als auch mit dem Vorbereitungsbeleg. Sobald der gesamte
Batch übereinstimmt, aktualisieren Sie die Manifeste und das Lockfile gemeinsam.
Beschränken Sie jede Ausnahme für das Mindestalter von Releases auf eine exakte,
verifizierte Paketversion. Führen Sie zwei Builds aus separaten sauberen Checkouts
mit derselben Node-Programmdatei, pnpm-Version und demselben Ziel durch.
Vergleichen Sie die Runtime, die Anwendungsarchive und die statischen Assets und
testen Sie anschließend die Zulassung der resultierenden Archive gegen die
Ziel-Runtime. Live-Release-Registrierungen verweisen weiterhin auf ihre
ursprünglichen Digests.

### Remote-Übertragung verfolgen {#following-a-remote-transfer}

Öffnen Sie **Deployments** im Projekt-Workspace oder führen Sie
`omnitron --json stack progress <project> [stack]` aus. Jeder Remote-Stack-Start
weist der Provisionierung und Auslieferung über seine Nodes hinweg eine
gemeinsame Operations-ID zu. Klappen Sie **Übertragungsdetails** auf, um diese
ID, den Zeitstempel oder das ausgewählte Release zu kopieren. Zwei Stacks, die
sich einen Host und einen Anwendungsnamen teilen, besitzen getrennte
Beobachtungen. Der neueste Bericht für jeden Stack, jeden Node und jede
Anwendung wird im Controller-Speicher vorgehalten. Ein älterer Controller liefert
unter Umständen Berichte ohne Workspace-Identität. Die Console hält diese hinter
einem expliziten Steuerelement verborgen. Nutzen Sie **Audit** für
aufgezeichnete Starts und **Releases** für den Nachweis, welches Artefakt ein
Prozess geladen hat.

## Verknüpfte Quell-Checkouts validieren {#validate-linked-source-checkouts}

Entwicklungsanwendungen können sich einen benachbarten Omnitron-Checkout teilen.
Der Release-Builder reproduziert dieses relative Layout mit sauberen Clones
angepinnter Commits. Anwendungs-Tooling kann dieselbe Validierung über den
reinen Node-Einstiegspunkt `@omnitron-dev/omnitron/source-layout` verwenden:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Der Planner lehnt mehrere externe Quell-Roots, Nicht-Workspace-Ziele und Layouts
ab, die aus dem isolierten Build-Verzeichnis ausbrechen. Das Tooling muss
außerdem prüfen, dass die installierten Links und Paket-Manifeste existieren.
Veröffentlichte Abhängigkeiten benötigen kein Layout mit benachbarten Checkouts.
Ersetzen Sie diese Validierung nicht durch eine zulässige Anzahl an Links: Das
Hinzufügen eines Framework-Moduls ändert nichts daran, ob ein Layout
reproduzierbar ist.

## Das bereitgestellte System verifizieren {#verify-the-deployed-system}

Eine Attestierung protokolliert, was Probes über ein Release auf einem benannten Stack gemessen haben.
Ein erfolgreicher Build allein belegt noch nicht, dass die bereitgestellte Anwendung funktioniert.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` stellt die eigenen Probes des Releases auf dem Node des Stacks bereit und führt sie
unter dessen Deployment-Lease aus. Das Projekt liefert seine Probe-Implementierung.
Der Daemon zeichnet die Ergebnisse und die Herkunft der Probe-Quellen auf.

Um stattdessen ein bereits erfasstes Ergebnis zu übermitteln:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Verwenden Sie genau einen Eingabemodus: `--on-node` oder `--from`. Der Daemon prüft die Aktualität der
Attestierung anhand der Deployment-Historie. Ein protokolliertes Fehlschlagen einer Probe bleibt ein
Fehlschlag; durch das Speichern des Ergebnisses wird daraus kein bestandenes Gate.

## Ein Release zwischen Rechnern übertragen {#move-a-release-between-machines}

Konfigurieren Sie `releaseStore` in der Daemon-Konfiguration und bewahren Sie die zugehörigen Zugangsdaten
im Vault auf. Die Übertragungsbefehle nutzen den Artifact-Store:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Ein Pull prüft das empfangene Release, bevor es lokal verfügbar gemacht wird.
`--root <dir>` ändert das lokale Release-Stammverzeichnis. `push --repair` schreibt Objekte neu,
wenn ein Store als beschädigt erkannt wurde; es handelt sich um eine explizite Reparaturoperation.

### Privates S3 auf einem Build-Node {#private-s3-on-a-build-node}

Ein einzelner S3-Bucket kann Builder auf verschiedenen Rechnern bedienen. Verwenden Sie dessen HTTPS-Endpunkt, wenn die Builder ihn direkt erreichen können. Für einen an das Loopback-Interface gebundenen MinIO-Dienst konfigurieren Sie den Builder auf dem Storage-Host mit seinem lokalen Endpunkt. Auf anderen Buildern fügen Sie in der Daemon-Konfiguration eine SSH-Route zu demselben Bucket hinzu. Omnitron nutzt Xec, um für jede Übertragung einen privaten Weiterleitungs-Socket zu öffnen. CLI, Build-Jobs und Console verwenden dieselbe Konfiguration.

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

Das SSH-Dienstkonto benötigt lediglich eine lokale Weiterleitung zur deklarierten numerischen Loopback-Adresse und dem angegebenen Port. Beschränken Sie seinen Schlüssel auf dieses Ziel. Lassen Sie Shell-Sitzungen, Agent-Forwarding, PTYs und Remote-Forwarding deaktiviert. Ein verschlüsselter privater Schlüssel kann einen Vault-Eintrag in `ssh.passphrase` angeben. Bevor Sie die Route aktivieren, verifizieren Sie den SSH-Server-Fingerprint über die Node-Registrierung oder einen anderen vertrauenswürdigen Kanal. Der S3-Schlüssel steuert den Zugriff unabhängig davon. Beschränken Sie Schreibberechtigte auf die Objekte ihres jeweiligen Projekts und gewähren Sie Leseberechtigten nur den Zugriff, der zum Abrufen verifizierter Releases erforderlich ist.

Führen Sie `omnitron release preflight` aus oder öffnen Sie **Releases → Build a release**, um das konfigurierte Ziel anzuzeigen. Diese Prüfung liest die Konfiguration aus. Bestätigen Sie die tatsächliche Zustellung, indem Sie ein geprüftes Release veröffentlichen, es auf einem anderen Host abrufen und den SHA-256-Hash des Index vergleichen. Eine geschlossene SSH-Route bricht die Übertragung ab. Durch Wiederholen des Vorgangs wird der S3-Index überprüft. Loopback-Endpunkte auf verschiedenen Rechnern adressieren getrennte Dienste, sofern die Route nicht konfiguriert ist. Aktualisieren Sie alle beteiligten Clients, bevor Sie die optionale SSH-Konfiguration einführen oder Format-2-Indizes in einen gemeinsam genutzten Bucket schreiben.

Stellen Sie für einen gemeinsam genutzten Store unabhängige Schreib-Zugangsdaten für das Präfix jedes Projekts und Nur-Lese-Zugangsdaten für dessen Konsumenten aus. Gewähren Sie Schreibberechtigten bedingtes PUT und GET auf ihre Projektobjekte. Belassen Sie die administrative Identität auf dem Storage-Host. Validieren Sie den Zugriff mit einem synthetischen Release, bevor Sie ein Arbeitsprofil zuweisen. Ein Schreibversuch durch einen Leser muss fehlschlagen, ebenso ein Schreibversuch eines Builders in das Präfix eines anderen Projekts sowie ein anonymes GET eines bekannten Index. Vergleichen Sie den tatsächlichen Index-Digest und die Archiv-Bytes nach einem Pull auf jedem beteiligten Host sowie nach einer unterbrochenen Übertragung.

Ein reines Weiterleitungs-Konto für OpenSSH kann `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` und `MaxSessions 0` verwenden. Deaktivieren Sie für dieses Konto die Weiterleitung von Unix-Sockets, Reverse-Forwarding, Agent-Forwarding, X11 sowie die PTY-Zuweisung. Geben Sie pro Node einen eigenen Schlüssel aus und stellen Sie sicher, dass die autorisierten öffentlichen Schlüssel für das Konto lesbar sind. Überprüfen Sie die effektive `sshd -T -C`-Policy und testen Sie sowohl ein erlaubtes als auch ein abgelehntes Ziel. Bewahren Sie SSH-Zugangsdaten und S3-Zugangsdaten jeweils in den Vaults der entsprechenden Nodes auf.

Prüfen Sie sowohl die Sicherheitsunterstützung des S3-Servers als auch seine Kompatibilität mit bedingten Schreibvorgängen (Conditional Writes). Das archivierte MinIO-Community-Image vom September 2025 akzeptiert unter den im Hersteller-Hinweis dokumentierten Bedingungen gefälschte Schreibvorgänge ohne signierten Trailer. Ein isolierter Bucket und ein privates Netzwerk verifizieren keine Request-Signatur. [MinIO-Sicherheitshinweis](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Wiederherstellbare Artefakte aufbewahren {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Ohne `--yes` meldet `prune`, was entfernt werden würde. Ein ausgeführtes Pruning schützt
Releases, die in den neuesten Deployment-Einträgen genannt sind. Wenn diese Historie nicht verfügbar ist
oder ein protokolliertes Release keine Identität hat, verweigert das normale ausgeführte Pruning den Vorgang. Dieser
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
stammt vom registrierten Projektnamen in Großbuchstaben, wobei Satzzeichen durch Unterstriche
ersetzt werden. Die Werte verwenden das tatsächliche Container-Präfix des Stacks. Ein Projekt
namens `sample` erhält daher `SAMPLE_PG_CONTAINER`, selbst wenn seine
Container ein benutzerdefiniertes Präfix verwenden.

Dieser Vertrag ermöglicht es einer privaten Anwendung, als Integrationstest-Umgebung zu dienen,
ohne dass ihre Identität Teil des Frameworks wird.

Operator-seitige TypeScript-Tools können `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` und
`StackInfrastructureManager` aus `@omnitron-dev/omnitron/operations` importieren.
Dies ist ein Server-/CLI-Einstiegspunkt: Halten Sie ihn aus Browser-Bundles fern und überlassen Sie es dem
Daemon, Transport-Zugangsdaten in seinem Vault aufzubewahren. Die reguläre CLI und die Console-Pipelines
bleiben die Schnittstelle zum Ausführen und Nachverfolgen von Deployments.

### Eine Deployment-Quittung verifizieren {#deployment-target}

Eine Pipeline kann nach dem Bereitstellen eines Builds erfolgreich enden. Um festzustellen, ob sie
auch die beabsichtigte Anwendung aktiviert hat, prüfen Sie das gespeicherte Ziel und die
Ausführungsquittung getrennt. Die Hilfsfunktionen in
`@omnitron-dev/omnitron/deployment-target` beantworten drei Fragen.

| Frage | Prüfung |
| --- | --- |
| Ist dies die beabsichtigte Route? | `registeredDeploymentTarget` liest `OMNITRON_DEPLOYMENT_TARGET` aus einem einzelnen bedingungslosen Xec-Schritt ohne Wiederholungen oder Abhängigkeiten. Das Ziel bindet Projekt, Stack, Node-ID, Operator-Commit, Revision und Artefakt-Digest. Der Node muss mit dem Schritt übereinstimmen. |
| War dies die geprüfte Anfrage? | `matchesDeploymentRequest` vergleicht die Run- und Pipeline-IDs, die erwartete Definitions-Revision, das Ziel und den optionalen Review-Digest. Ein parametrisierter Lauf kann sich nicht qualifizieren. |
| Wurde die Aktivierung gemeldet? | `deploymentConfirmed` erfordert den Erfolg des Laufs und des einzelnen Xec-Schritts, den Exit-Code null sowie eine abschließende JSON-Zeile, die nur `status: "confirmed"` und das passende `deployment` enthält. |

Verwenden Sie `checkedDeploymentCatalog` für die ersten beiden Ergebnisse der bereichsbezogenen Erkennung.
Sie lehnt nicht zugehörige Zeilen älterer Controller ab, die den Scope ignorieren.
Eine gespeicherte Route verleiht keine Berechtigung. Für den aktuellen Prozesszustand folgen Sie
[dem laufenden Release](#understand-what-is-built-and-what-is-running).

## Befehlsreferenz {#command-reference}

| Befehl | Zweck |
| --- | --- |
| `omnitron release build <project>` | Festgelegte Projekt- und Runtime-Commits bauen |
| `omnitron release list` | Controller-Artefakte und protokollierte Deployment-Historie auflisten |
| `omnitron release status <project>` | Stack-Platzierung, Prozesszustand und separate Deployment-Historie einsehen |
| `omnitron release show <id>` | Commits, Gates und Artefakte inspizieren |
| `omnitron release attest <id>` | Probe-Ergebnisse für einen Stack protokollieren |
| `omnitron release push <id>` | In den konfigurierten Artifact-Store hochladen |
| `omnitron release pull <id>` | Ein gespeichertes Release abrufen und verifizieren |
| `omnitron release prune` | Aufbewahrungsrichtlinie als Vorschau anzeigen oder anwenden |

Verwenden Sie `--help` bei einem Befehl, um dessen vollständigen Optionssatz anzuzeigen.

## Vorbereiten, ohne das laufende Release zu beschädigen {#prepare-without-damaging-the-running-release}

Die Remote-Anwendungsinstallation verwendet ein separates Verzeichnis, das über die Paketversion und den Artifact-Digest identifiziert wird. Eine erneute Installation einer Paketversion leert das aktuell laufende Verzeichnis nicht. Eine fehlgeschlagene Übertragung, Archivvalidierung oder Zielprüfung belässt bestehende Anwendungsdateien an Ort und Stelle. Geprüfte Releases installieren bei Ankunft niemals Pakete. Der explizite Legacy-Pfad für Entwicklungs-Bundles verfügt über separate Installations- und Engine-Prüfungen; er ist kein Fallback für ein abgelehntes geprüftes Release.

Die Installationsquittung zeichnet das unveränderte Anwendungs-SDK und die Nutzdaten (Payload), Producer- und Consumer-Identitäten, das genaue Ausführungsziel sowie die physische Owner-Bindung auf. Die Wiederverwendung der Quittung eines anderen Owners wird abgelehnt, selbst wenn deren SDK-Bytes übereinstimmen. Die Vorbereitung wertet kein Anwendungsmodul aus. Ein installierter Eintrag muss seine Quittungsprüfung vor der Bootstrap-Introspektion oder Skriptausführung bestehen; eine fehlende oder veränderte Quittung kann ihn nicht stillschweigend in eine Entwicklungs-App umwandeln.

Für jeden Node müssen alle ausgewählten Artifacts erfolgreich installiert und migriert werden, bevor neue Boot-Definitionen veröffentlicht werden. Schlägt eine Vorbereitung fehl, wird kein Kandidat auf diesem Node aktiviert. Zuvor erfolgreiche Migrationen wurden möglicherweise bereits festgeschrieben (committed): Dies ist keine Transaktion über Anwendungsdatenbanken hinweg. Verwenden Sie abwärtskompatible Schemaänderungen und verifizierte Datenbank-Backups.

Die Veröffentlichung bewahrt Definitionen von Anwendungen außerhalb des ausgewählten Deployments, aktualisiert die Release-Pfade des expliziten Host-Upgrade-Vertrags unter Beibehaltung seiner Hooks und schreibt private Boot-Dateien mittels atomarer Dateiersetzung. Ein privater Registrierungs-Snapshot auf dem Node unterstützt die Wiederherstellung der vorherigen Konfiguration nach einem Veröffentlichungs- oder Registrierungsfehler. Eine Veröffentlichung mit mehreren Dateien kann unterbrochen werden; der Host-Upgrade-Preflight lehnt inkonsistente Konfigurationen ab. Die Wiederherstellung der Konfiguration beweist für sich genommen noch nicht, dass laufende Prozesse zurückgerollt wurden; prüfen Sie den Anwendungszustand (Health) und das Deployment-Ergebnis.

### Vor dem laufenden Checkout bauen {#published-source}

Angenommen, ein sauberer registrierter Checkout muss auf Revision A bleiben, während sein veröffentlichter Branch für Revision B bereit ist. Platzieren Sie für einen einzelnen `xec update stack-auto`-Vorgang ein `publishedSource`-Objekt unter `builder` in einer separaten privaten Policy. Es nimmt genau drei Felder entgegen.

| Feld | Erforderlicher Nachweis |
| --- | --- |
| `localCommit` | Vollständiger SHA von A. Der ausgecheckte Branch, seine lokale Branch-Ref und HEAD müssen übereinstimmen. |
| `commit` | Vollständiger SHA von B, ein anderer Commit, der von A abstammt. Die lokale Remote-Tracking-Ref und der vom Remote gemeldete Branch müssen beide auf B zeigen. |
| `remoteSha256` | Kleinbuchstaben-SHA-256 der genehmigten Fetch-URL ohne abschließenden Zeilenumbruch. Der Remote muss genau eine Fetch-URL und eine identische Push-URL haben. |

Der Issuer baut einen sauberen Snapshot aus der verifizierten Tracking-Ref und lässt den registrierten Checkout sowie seine Abhängigkeiten unverändert. Eine Änderung an einer der Revisionen oder am Remote vor dem Versand blockiert das Update. Behalten Sie dieselbe Policy für Review, Vorbereitung, Aktivierung und Abgleich (Reconciliation) nach einer verlorenen Antwort bei. Eine spätere Branch-Änderung kann Ihnen nicht sagen, ob eine versendete Operation gelaufen ist. Prüfen Sie deren Quittung, bevor Sie eine weitere Entscheidung treffen.

Dieser Modus schließt `--watch` aus. Lassen Sie `publishedSource` weg, um dem lokalen Branch zu folgen. Bei einem Backend-Handoff prüfen Sie separat alle [Quittungen historischer Mounts](./backend-handoff.md#historical-mounts).

### Selektive Tests, Issuer-Builds und Offline-Bundles {#selective-tests-and-issuer-builds}

- **Vorschau und Ausführung selektiver Tests:** Sehen Sie vor dem Start in der Vorschau, welche Test-Gates ein Build bei einer fixierten Revision ausführen würde:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (Die Übergabe des zurückgegebenen `--test-scope <digest>` bindet den Build an genau diese Auswahl; beachten Sie, dass flache Klone ohne `--test-base`-Verlauf keine betroffene Menge nachweisen können). Projekte, die selektive Gates implementieren, stellen `scripts/gates.mjs --only=...` bereit. Stacks, die Producer-Artifacts importieren, können außerdem `release.requiredProducerGates` in `StackReleaseRequirements` erzwingen.
- **Issuer-Builds und Offline-Registry-Bundles:** Delegieren Sie das Erstellen von Releases an einen registrierten Issuer-Node mit `omnitron release build ... --issuer <node-id> --run-id <uuid>` (oder prüfen Sie den Build-Plan mit `omnitron release plan-build ... --capture-for --workflow --issuer ...`). Stellen Sie für Linux-x64-Issuer-Builds ohne Live-Registry-Zugriff einen verifizierten Offline-Mirror über `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` bereit.
- **Offline-Web-Subtree- und native `sourceStamp`-Verifizierung:** `inspectReleaseArtifact` verifiziert sowohl `subtree: { directory, manifestSha256, artifactSha256 }` für statische Web-Builds als auch `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }` (`outputsSha256`) für native Artifacts.
- **Übernahme von Vendored SDKs und Rollback-Vorbereitung:** Übernehmen Sie eine saubere Omnitron-Revision als Vendored SDK mit `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` und binden Sie sie über `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` ein. Bevor Sie einen Consumer-Stack auf ein neues Registry-SDK-Release umstellen, bereiten Sie dessen Rollback-Snapshot mit `omnitron sdk registry --prepare <candidate> --previous <checkout> --check` vor.

### Unveränderliche statische Asset-Pools {#immutable-static-asset-pools}

Um `ChunkLoadError` zu vermeiden, wenn Benutzer über Frontend-Deployments hinweg geöffnete Tabs behalten, bewahren Sie frühere gehashte Assets im unveränderlichen Asset-Pool des Hosts unter `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` auf:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json
```

Jede Anfrage deklariert den `(project, stack, app)`-Owner und ein SHA-256-Manifest über das gesamte Verzeichnis. Die Veröffentlichung lehnt URL-Kollisionen mit unterschiedlichen Bytes ab, zeichnet ein dauerhaftes ausstehendes Manifest für die Absturzwiederherstellung auf und liefert für nicht vorhandene Assets echte `404`-Antworten mit `Cache-Control: no-store` aus (niemals ein SPA-HTML-Fallback). Serverseitige Deployment-Skripte können `RemoteDeployer.carryPreviousBuildForward` (Owner-bezogen), `immutableAssetsRoot(owner)` und `publishLocalAssets` aus `@omnitron-dev/omnitron/operations` verwenden.

### Ein Gateway stagen, während die alte Website Traffic bedient {#prepare-gateway}

Fordern Sie für ein direktes Gateway das Staging während der **ersten** Files-Auslieferung an. Halten Sie von einem gebauten Controller-Checkout mit einer geprüften Anwendungs-Policy bei der Vorbereitung an, um das Ergebnis vor dem Umschalten zu inspizieren.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Die Vorbereitung verifiziert den Kandidatenbaum, während die ursprüngliche Website live bleibt. Eine bestehende Vorbereitung behält ihre ursprünglichen Eingaben bei. Bei der Aktivierung prüft der `preserve`-Übergang die laufende Infrastruktur sowie die geprüften Quell- und Zielbäume. Eine Rückkehr prüft zudem die ausgewählte Generation.

Wenn das Release ein bestehendes OpenResty-Modul ändert, müssen beide Peers `--stage-gateway-lua` unterstützen. Geben Sie es bei der ersten Vorbereitung zusammen mit `--stage-direct-gateway` an. Im gemounteten Verzeichnisbaum darf sich nur eine reguläre Datei `lua/<name>.lua` mit Modus `0644` ändern. Das Verzeichnis muss schreibgeschützt im selben Gateway-Container gemountet bleiben.

Während des beibehaltenen Stopps verifiziert der Empfänger die gemounteten Bytes, testet die Konfiguration und erlaubt nach der Validierung genau ein Neuladen (Reload). Er muss stabile Ersatz-Worker unter demselben Master beobachten. Wenn eine Antwort fehlt oder Worker abdriften, behalten Sie beide Builds, den Stopp-Datensatz und das Empfänger-Journal. Gleichen Sie den Vorgang vor einer weiteren Aktion ab. Wiederholen Sie das Neuladen nicht.

Wird ein direkter Gateway-Upload vor der Veröffentlichung abgelehnt, beendet sich die empfangende CLI mit `GATEWAY_UPLOAD_REFUSED` und bewahrt das Empfänger-Journal, ohne den Live-Selektor oder laufende Anwendungen zu verändern. Sowohl der Controller als auch die empfangende CLI können einen einzelnen rein statischen Wiederholungsversuch prüfen:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Lassen Sie `--stage-direct-gateway` und `--stage-gateway-lua` bei Prüfung und Wiederholungsversuch weg; Xec stellt die ursprünglichen Staging-Eingaben aus dem Vorbereitungs-Journal wieder her. Die Prüfung verifiziert die ursprüngliche Anfrage, beide installierten Anwendungsbäume auf dem Empfänger, den Live-Selektor und den Ablehnungsnachweis (Protokoll 1 prüft den einzelnen unberührten abgelehnten Upload hinsichtlich Archivgröße und SHA-256; Protokoll 2 verifiziert das typisierte Ablehnungssiegel). Der Wiederholungsversuch stagt nur den statischen Verzeichnisbaum, ohne Anwendungen neu zu installieren, den Selektor umzuschalten oder das Gateway neu zu laden.

Für einen lokalen Arbeitsverzeichnis-Stack mit beibehaltenen Containern siehe [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway), um eine lokale `lua/*.lua`-Änderung gegen Git-Commits und live gemountete Dateien zu prüfen und zu attestieren. Nach einem Kaltstart auf einem deaktivierten lokalen Stack ohne aktiven Infrastruktur-Monitor prüfen Sie zuerst die beibehaltenen Container mit `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (was `coldGateway: true` markiert und ein explizites `--review <digest>` zur Aufzeichnung von `retainedGatewaySha256` erfordert), und führen Sie dann `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>` aus. Die Bestätigung des kalten Gateways belässt Anwendungen gestoppt (`savedStart: null`, `launch: "separate-review-required"`) und autorisiert keinen Start, kein SDK-Update, kein Backup und keine Datenbankmigration.

`omnitron fleet publish-assets` bewahrt unveränderliche öffentliche Assets separat auf. Wählen Sie eine Node-ID oder `--local` und übergeben Sie `--request` mit dem Owner und den fixierten Quell-Inventaren. Die Quittung meldet hinzugefügte und wiederverwendete Dateien. So bleiben alte gehashte Chunks für Browser über eine Umschaltung hinweg verfügbar.

Das Deployment-Protokoll verwendet versteckte Empfängerbefehle, die unter dem registrierten Servicekonto mit privaten `0600`-Archivdeskriptoren (`O_CREAT|O_EXCL|O_NOFOLLOW`, 512-MiB-Limit) und Deskriptor-Identitätsprüfungen vor der Veröffentlichung ausgeführt werden: `omnitron fleet verify-published` verifiziert beide installierten Anwendungsbäume und den Owner-Nachweis, `omnitron fleet probe-static` prüft das Servicekonto und das private Lock-Verzeichnis, `omnitron fleet receive-static` streamt und validiert das Archiv über stdin, `omnitron fleet review-static` inspiziert den Ablehnungsnachweis schreibgeschützt, `omnitron fleet select-static` prüft oder schaltet den direkten Selektor um und `omnitron fleet gateway-operation` verarbeitet eine genehmigte Veröffentlichung. Führen Sie den geprüften Deployment-Workflow aus, anstatt diese Worker manuell aufzurufen. Siehe den [Leitfaden für Host-Upgrades](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/HOST-UPGRADES.md).

Für additive PostgreSQL-Migrationen, die das Staging eines kompatiblen Same-SDK-Rückkehr-Releases (`xec recovery-handlers`), die Verifizierung historischer Registry-Migrationsprogramme (`reviewRegistryCliRelease`) und die Koordination eines registrierten PostgreSQL-Data-Owners (`xec migrate-release`) erfordern, siehe [Geprüfte additive PostgreSQL-Migrationen](./migrations.md#reviewed-additive-postgres-migrations).

### Den nächsten Daemon-Start verifizieren {#verify-daemon-startup}

Vor einem kontrollierten Daemon-Upgrade vergleicht Omnitron das ausliefernde Inventar mit der Konfiguration, die ein frisch gestarteter Daemon von der Festplatte laden würde. Fehlende Anwendungen oder veraltete Release-Pfade lassen den Preflight fehlschlagen, bevor der Daemon gestoppt wird. Die tatsächliche Node-Programmdatei eines geforkten Daemons wird erfasst und für den kontrollierten Neustart wiederverwendet, ohne den globalen Node-Link des Hosts zu ändern. Systemd-Upgrades bewahren die erfasste Runtime-Bindung der Unit. Anwendungsspezifische Health-Checks müssen nach der Wiederherstellung bestanden werden.

Neue Nodes ohne Runtime verwenden standardmäßig Node 22.23.4. Bestehende Runtimes werden durch ein Deployment nicht global ersetzt. Prüfen Sie die Engine-Kompatibilität der Anwendung und verwenden Sie eine explizit eingegrenzte Runtime- oder Supervisor-Konfiguration, wenn Sie einen Host aktualisieren, auf dem weitere Software läuft.
