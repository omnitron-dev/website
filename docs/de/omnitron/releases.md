---
id: "de/omnitron/releases"
slug: "/de/docs/omnitron/releases"
title: "Releases und Verifizierung"
description: "Aus festgeschriebenen Projekt- und Runtime-Commits bauen, Artefakte verifizieren, auf einem Stack attestieren und einen Wiederherstellungspfad bewahren."
locale: "de"
canonicalId: "omnitron/releases"
canonicalSha256: "d2c0f743769c5519"
---

# Releases und Verifizierung {#releases-and-verification}

`omnitron release` trennt das Bauen eines Artefakts von dessen Deployment. Ein Release
erfasst den **Projekt-Commit** und den **Omnitron-Commit**, die zum Bauen seiner
Anwendungen verwendet wurden. Der Build läuft in sauberen Klonen und speichert seine Gates,
Artefakte und das Manifest.

## Lokale SDK-Entwicklung und Registry-Deployments {#local-sdk-development-and-registry-deployments}

[Konfigurieren Sie die Registry](../getting-started/package-registry.md#project) für Ihren Workspace. Geben Sie dem Build-Runner einen separaten Lesezugang. Überprüfen Sie vor dem Erstellen eines Releases, ob die festgeschriebenen Versionen verfügbar sind.

Committen Sie exakte Plattformversionen in Ihrem pnpm-Katalog und der resultierenden
Registry-Lockfile. Bei einem lokalen Framework-Checkout bereitet `omnitron sdk init` einen kleinen
pnpm-Hook für das Consumer-Repository vor. Committen Sie diesen Hook und die aktualisierte Lockfile.
Stoppen Sie Anwendungen im Arbeitsbaum, bevor Sie deren installierte Abhängigkeiten wechseln.
Aus dem Consumer-Workspace heraus:

```sh
omnitron sdk dev /work/framework --stack dev
```

Der Befehl baut die ausgewählten Pakete und verifiziert deren physische Auflösung
über alle Workspace-Importer hinweg. Ein privates Profil unter `.omnitron/dev-sdk` stellt
normalen Installationen, Testbefehlen und IDEs die lokalen Overrides und das pnpm-Lock bereit.
Lassen Sie den Befehl laufen, während Sie die Plattform bearbeiten. Er überwacht Quelländerungen,
wartet auf erfolgreiche Builds und aktualisiert anschließend betroffene laufende Anwendungen,
deren Watch-Richtlinie im benannten lokalen Stack aktiviert ist. Ein Vite-Frontend kann die
gebauten Module der ausgewählten Pakete über seinen normalen HMR-Pfad ausliefern. Lassen Sie `--stack`
weg, um das Neuladen der Anwendungen selbst zu steuern. Verwenden Sie `--no-watch`, um das Profil
separat zu installieren. Fahren Sie mit `omnitron sdk dev --stack dev` fort. Die gespeicherte Auswahl bleibt bestehen,
aber der Watcher ist ein Vordergrundprozess: Er beendet sich, sobald der Befehl beendet wird.

Eine Änderung der Auswahl sichert zunächst die aktuelle Abhängigkeitsinstallation und die
Build-Ausgaben in `OMNITRON_DEV_CACHE`. Diese Wiederherstellungskopie ist von
Anwendungsdatenbank-Backups getrennt: Sie ermöglicht es `sdk recover`, exakt die
vorherigen SDK-Bytes ohne erneuten Build oder eine weitere Abhängigkeitsauflösung wiederherzustellen. Platzieren Sie den
Cache auf einem Entwicklungslaufwerk mit ausreichend Speicherplatz für die gemeldeten gesicherten Bytes.
Ein expliziter einmaliger Rebuild oder ein geprüfter Start sichert ebenfalls eine Wiederherstellungskopie,
wenn die Auswahl bereits aktiv ist. Ein Turbo-Cache-Treffer kann dennoch Dateien
im Ausgabeverzeichnis ersetzen.

Ab Omnitron 0.4.13 nennt jede SDK-Fortschrittszeile die nächste Phase und
gibt neben der insgesamt verstrichenen Zeit die Dauer der abgeschlossenen Phase an.
Die Inventarisierung misst die ausgewählten Dateien. Die Sicherung kopiert sie und prüft die
Kopien. Die Verifizierung prüft die Originaldateien erneut und speichert den Wiederherstellungsnachweis.
Die gemeldete MiB-Anzahl umfasst Abhängigkeiten und generierte Ausgaben.

Dateilesevorgänge, Eingabeprüfungen, Beleg-Hashing, Archivverifizierung und unabhängige
Kopiervorgänge laufen mit begrenzter Nebenläufigkeit (parallele Kopien von Geschwisterbäumen über gemeinsame
Lanes, abbrechbares Worker-Thread-Hashing für nichttriviale Verzeichnisbäume sowie ein gemeinsames
Dateideskriptor-Budget bei der Verifizierung installierter Framework-Archive). Fortschrittszeilen
melden abgeschlossene reguläre Dateien, symbolische Links und logische MiB während `retain` höchstens
alle 2 Sekunden und einmalig bei `verify` (wobei logische Bytes einschließlich verworfener
Cache-Kandidaten und geklonter Dateien erfasst werden, nicht die physische Datenträgernutzung). Der Nachweis protokolliert Inhalte, Dateimodi und symbolische Links in deterministischer
Reihenfolge. Schlägt das Kopieren fehl, werden alle aktiven Schreibvorgänge beendet, bevor das private Staging-Verzeichnis
entfernt wird. Die Wiederherstellung lehnt fremde Änderungen oder einen unterbrochenen Schreibvorgang ab,
dessen Urheberschaft nicht festgestellt werden kann. Stoppen Sie Quell-Consumer vor der Wiederherstellung; ein
Timeout ist kein Beweis dafür, dass ein alter Schreibprozess beendet wurde.

Bestätigen Sie bei einem absichtlich gestoppten Arbeitsbaum-Stack zunächst, dass beim letzten
Stopp die Infrastruktur erhalten blieb. Holen Sie für diesen gestoppten Zustand eine frische Startprüfung ein
und übergeben Sie deren Digest dann an den SDK-Watcher:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Der Watcher baut das SDK und fordert für diesen Stopp einen Start an. Die ersten
bestätigten Anwendungsgenerationen legen die SDK-Belege fest. Geht die Antwort
verloren, prüfen Sie den gemeldeten Zustand, bevor Sie es erneut versuchen. Anwendungen, die
ihr eigenes HMR verwalten (`watch: false`), werden separat gemeldet. Fügen Sie `--no-watch` für
einen einzelnen geprüften Start hinzu.

`omnitron --json sdk status` meldet den aktiven Ursprung und die Anzahl verifizierter Importe.
Fügen Sie `--stack dev` hinzu, um vorhandene Belege gegen die aktuellen Generationen des Owners
zu prüfen, einschließlich Ketten akzeptierter `local-sync`-Runtime-Updates, die
über die schreibgeschützte `registrySdk`-Basislinie verifiziert werden, welche während der geprüften lokalen
Runtime-Vorbereitung aufgezeichnet wurde (diese löst eine verknüpfte `registeredPath`-Grenze zu ihrem
physischen `root` auf und verändert niemals Installationsbelege oder autorisiert eine
SDK-Auswahl bzw. -Wiederherstellung).
Nachdem Sie die Anwendungen gestoppt haben, die das Dev-SDK verwenden, wählen Sie den Befehl, der zur Distribution in der Projekt-Lockfile passt.

| Projektdistribution | Rückkehr aus der Entwicklung | Verifizierung |
| --- | --- | --- |
| npm-Pakete | `omnitron sdk registry` | Installierte Versionen und SHA-512 stimmen mit der eingefrorenen Registry-Lockfile überein. |
| Committete SDK-Archive | `omnitron sdk vendored` | Archiv-Git-Blobs, Lockfile-Hashes, installierte Paketdateien und transitive Framework-Abhängigkeiten stimmen überein. |

Setzen Sie `omnitron.release.frameworkInput` im Root-Paketmanifest auf `"registry"` oder `"vendored"`, um diese Eingabe für Release-Builds vorzuschreiben. Geben Sie für ein Vendored-Release die vollständige Framework-Revision mit `--omni-commit` sowie das Quell-Repository zur Reproduktion an. Der Builder prüft die Archive, bevor er das Projekt installiert. Verwenden Sie `omnitron sdk recover`, wenn ein Distributionswechsel unterbrochen wurde.

## Ein Artefakt neu bauen {#rebuilding-an-artifact}

Ein gezielter Build löst dieselben Stack-Namen auf wie der Daemon. Er liest
`omnitron.stacks.json` aus dem registrierten Verzeichnis im sauberen Checkout und
wendet anschließend Deklarationen aus der Ecosystem-Datei an, wobei diese bei
Namenskollisionen Vorrang haben. Die Artefaktauswahl, Datenbankmigrationsprogramme und statische
Gateway-Dateien verwenden diese aufgelöste Zuordnung. Eine ungültige Stack-Datei stoppt den Build.

Registrieren Sie das Verzeichnis, das die Ecosystem-Konfiguration enthält. Der Builder
klont das gesamte Repository am ausgewählten Commit und liest diese Konfiguration
von ihrem registrierten Pfad. Von dort aus sucht er bis zum Repository-Root nach der nächstgelegenen
committeten `pnpm-lock.yaml`. Das Verzeichnis dieser Lockfile ist für die
Abhängigkeitsinstallation, Workspace-Builds und Gates zuständig. Eine verschachtelte Konfiguration kann
sich die Monorepo-Lockfile teilen. Das Manifest erfasst seinen relativen Pfad in
`project.directory`.

Deklarieren Sie `@omnitron-dev/titan` als Runtime-Abhängigkeit jeder Bootstrap-Anwendung.
Während des Packagings löst der Builder dessen öffentlichen Einstiegspunkt
innerhalb des installierten Anwendungsgraphen auf. Eine Titan-Abhängigkeit, die nur von einem
übergeordneten Workspace bereitgestellt wird, lässt diese Prüfung fehlschlagen, bevor ein Archiv geschrieben wird.

Bauen Sie aus sauberen Projekt- und Framework-Commits mit den eingecheckten Lockfiles und
deren festgeschriebenem Paketmanager. Der Build-Zeitstempel in einem sauberen Framework-Paket ist
die Commit-Zeit; der Release-Datensatz erfasst, wann der Build tatsächlich ausgeführt wurde. Ein Quellexport
ohne Git-Metadaten kann `SOURCE_DATE_EPOCH` in ganzen Unix-Sekunden
für den Build-Zeitstempel angeben. Die CI vergleicht die SHA-256-Summen zweier unabhängig kompilierter und
gepackter Archive und verifiziert, dass eine Änderung von Dateiinhalten oder Ausführungsberechtigungen
den Hash ändert.

Gleiche Archiv-Hashes identifizieren ausgelieferte Bytes. Sie identifizieren für sich genommen
keinen laufenden Prozess und beweisen auch nicht, dass für macOS gebaute native Abhängigkeiten unter
Linux laufen. Verwenden Sie bei der Prüfung eines Stacks den Startbeleg und die Runtime des Zielsystems.

### Build-Speicher wählen {#choose-build-storage}

Der native Builder, der Release-Katalog, die Artefaktinspektion und das Pruning verwenden
dasselbe `OMNITRON_RELEASES_DIR`. Ohne diese Variable liegen Releases in
`$OMNITRON_HOME/releases` (Standard: `~/.omnitron/releases`). Setzen Sie diese Variable
sowohl in der Umgebung des Controllers als auch in der der CLI, um Quell-Checkouts,
installierte Build-Abhängigkeiten, Protokolle und Artefakte auf einem dedizierten Datenträger abzulegen.

Erstellen Sie die Verzeichnisse zuerst auf einem eingehängten Build-Datenträger. Zum Beispiel:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Das Release-Verzeichnis muss absolut sein und bereits existieren. Ein nicht verfügbarer Datenträger
lässt den Vorgang fehlschlagen; Omnitron erstellt keinen Ersatz-Mount-Pfad und weicht nicht
auf den Systemdatenträger aus. Temporäre Build-Ausgaben verwenden ein eindeutiges privates Verzeichnis
unter dem temporären Stammverzeichnis des Betriebssystems (`TMPDIR` unter macOS/Linux, `TEMP`/`TMP` unter Windows).
Jeder Kindprozess erhält dieses private Verzeichnis; ein regulärer Abschluss, ein Fehler sowie ein
Abbruch entfernen es. Ein abrupter Abbruch des Build-Prozesses kann
temporäre Daten zurücklassen. Halten Sie den Pfad des temporären Stammverzeichnisses kurz, wenn Tests Unix-Sockets
erstellen. `--keep-source` behält Quell-Checkouts bei, jedoch keine temporären Dateien.

Die Wahl des Speichers liegt beim Host. Umgebungsvariablen-Overrides pro Build können
diese Pfade nicht ändern. Eine Änderung des Verzeichnisses migriert keinen bestehenden Katalog:
Bewahren Sie dessen Artefakte und Registrierungen und stimmen Sie jede Verlagerung mit
aktiven Builds und Deployments ab. Ein laufender Controller muss dieselbe
Einstellung über seine normale, geprüfte Aktivierung erhalten.

### Eine separate Arbeitskopie qualifizieren {#qualify-a-separate-working-copy}

Installieren Sie Abhängigkeiten in jedem Checkout mit der vom Projekt festgeschriebenen Node-Zielversion
und pnpm-Version. Behalten Sie `verifyDepsBeforeRun: error` bei. Ein Symlink auf das gesamte
`node_modules`-Verzeichnis eines anderen Checkouts verwendet auch den Workspace-Zustand und die Links
jenes Checkouts wieder; übereinstimmende Lockfiles allein machen es noch nicht zur Installation dieses Checkouts.
Teilen Sie stattdessen den [Content-Addressable Store](https://pnpm.io/symlinked-node-modules-structure)
des Paketmanagers. Führen Sie auf einem frischen Checkout die deklarierten Prüfungen des Projekts wie gewohnt aus:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Verwenden Sie `--offline` für die Installation, wenn der Store bereits jedes benötigte
Paket enthält. Ein fehlendes Paket ist eine fehlgeschlagene Voraussetzung. Lassen Sie die Lockfile, die
Archiv-Integritätsprüfungen und die erlaubten Build-Skripte unangetastet. Das direkte Ausführen einer zugrunde liegenden
Test-Binärdatei kann bei der Fehlerdiagnose helfen, beweist jedoch nicht, dass der normale
Einstiegspunkt des Paketmanagers erfolgreich war. Native Abhängigkeiten müssen zur gewählten
Node-Version, zum Betriebssystem und zur Architektur passen.

Prüfungen der Arbeitskopie decken die Dateien ab, die während dieses Laufs vorhanden sind. Committen Sie für ein Release
den vorgesehenen Quellcode und verwenden Sie den vorhandenen Builder. Er erstellt frische Klone,
installiert aus der eingefrorenen Lockfile und erfasst die deklarierten Gates und Artefakte.
Geben Sie für Vendored-Framework-Archive deren vollständige Quellrevision und ein lokales
Repository an, das diese enthält; der Builder reproduziert und verifiziert deren Bytes.
Die Reproduktion führt das deklarierte `pnpm run build` des Frameworks einschließlich aller
begleitenden Generierungs- und Deklarationsschritte aus, wobei Turbo-Cache-Lesezugriffe deaktiviert sind. Sie
ersetzt dies nicht durch eine Teilliste von Aufgaben. Das Ergebnis muss mit dem SHA-512 jedes committeten
Archivs übereinstimmen, bevor die Anwendungsinstallation oder Gates ausgeführt werden.
Ein lokales Git-Repository ist eine unterstützte Quelle und erfordert keinen Push.

Aktuelle SDK-Paket-Builds lösen den Compiler aus der Workspace-Lockfile auf. Halten Sie für
ein historisches SDK die von dieser Revision benötigten Build-Werkzeuge im `PATH` des isolierten
Builders bereit. Wenn seine Build-Skripte `npx` aufrufen, binden Sie die mit der
festgeschriebenen Node.js-Distribution mitgelieferte npm-CLI ein. Führen Sie den deklarierten Build des Pakets im
selben Image, mit demselben `PATH` und derselben Netzwerkrichtlinie aus, bevor Sie das vollständige
Release qualifizieren. Der Beleg für den vollständigen Build identifiziert die resultierenden Artefakte.

Ein isoliertes Controller-Verzeichnis hält Qualifizierungsregistrierungen und -ausgaben aus der Registry
eines laufenden Controllers heraus. Erstellen Sie für den Versuch ein frisches Verzeichnis,
lassen Sie dessen Daemon gestoppt und verwenden Sie für beide Befehle dasselbe Verzeichnis:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registrieren Sie das Verzeichnis, das `omnitron.config.ts` enthält und in einem Monorepo
verschachtelt sein kann. Deklarieren Sie Gates über `omnitron.release.gates` in der `package.json` des Workspaces
oder über dessen vorhandene `scripts/gates.mjs` (die ein regulärer Git-Blob
im festgeschriebenen Commit sein muss), niemals über beides. Das optionale
`omnitron.release.gateTimeoutMinutes` ordnet den deklarierten Namen in `omnitron.release.gates`
Fristen in ganzen Minuten zu (`1..1440`, Standard `120` Minuten, erfasst in
jedem `GateOutcome.timeoutMs`). Der Builder verifiziert Gate-Namen,
Timeouts und Skriptkörper in `package.json` — sowie das Vorhandensein und den Typ von `scripts/gates.mjs` — gegen den
festgeschriebenen Git-Commit nach der Installation und vor **jedem** Gate-Skript, sodass
Lifecycle-Hooks die Gate-Richtlinie nach dem Checkout nicht verändern können. Ist keines von beiden vorhanden,
verzeichnet das Manifest `not-run`; ein Artefakt ist kein Beleg dafür, dass Tests bestanden wurden.
`OMNITRON_HOME` isoliert den Controller-Zustand, nicht aber Testdatenbanken, Anwendungsports
oder externe Dienste. Konfigurieren Sie diese für die Prüfungen des Projekts separat.

### Auflösungssemantik des Paketmanagers beibehalten {#keep-package-manager-resolution-semantics}

Ein geprüftes Release behält den Produktions-Abhängigkeitsgraphen bei, der aus
seinem eingefrorenen Lockfile installiert wurde. Die Build-Wiederverwendung hasht
die effektiven pnpm-Override-Regeln, deren Reihenfolge sowie den Inhalt lokaler
Override-Archive. Versionsqualifizierte Dateien, Aliase, elternspezifische
Selektoren und Entfernungen von Abhängigkeiten fließen daher in dieselbe
Build-Identität ein, ohne in die Regeln eines anderen Paketmanagers umgewandelt
zu werden. Eine Änderung der Archivbytes unter demselben Pfad macht die
Wiederverwendung ungültig; ein identischer Checkout unter einem anderen
temporären Pfad hingegen nicht. Lokale Override-Archive müssen innerhalb des
ausgewählten Workspace bleiben und ihre verifizierten Bytes beibehalten.

Ein per npm installierbares Source-Bundle ist ein anderes Ausgabeformat. Die darin
unterstützten Override-Formen sind enger gefasst. Insbesondere zielt
`parent>child` bei pnpm auf ein unmittelbares Kindpaket ab, während ein
verschachteltes npm-Override auch tiefere Nachkommen betrifft. Omnitron lehnt
eine nicht unterstützte Konvertierung ab, anstatt ihre Wirkung auszuweiten.
Versionsqualifizierte lokale Archive erfordern ebenfalls den Pfad des geprüften
Releases:

```bash
omnitron release build <project>
```

Dadurch wird der verifizierte installierte Graph für das ausgewählte Ziel
verpackt. Quell-, Lockfile-, Archiv- oder Runtime-Zulassungsprüfungen werden
dadurch nicht gelockert. Weitere Details finden Sie in der nativen
[pnpm-Override-Semantik](https://pnpm.io/settings/dependency-resolution#overrides)
und der [npm-Bundle-Override-Semantik](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Repository-Identität von Zugangsdaten trennen {#keep-repository-identity-separate-from-credentials}

Repository-Adressen werden in der CLI, in der Console und in exportierten
Manifesten zu öffentlichen Build-Herkunftsdaten. Verwenden Sie zur
Authentifizierung einen Git-Credential-Helper oder einen SSH-Agenten.
Release-Builds lehnen Remote-URLs, die HTTP-Benutzerinformationen, Passwörter,
Query-Parameter oder Fragmente enthalten, ab, bevor diese Adressen geklont oder
aufgezeichnet werden. Reguläre SSH-Benutzernamen und lokale Repository-Pfade
bleiben weiterhin unterstützt.

Ein bestehendes unsicheres oder fehlerhaftes Manifest wird mit einem sicheren
Ablehnungsgrund als **ungültiges Manifest** gemeldet; es wird nicht als
unvollständiger Build dargestellt. Der Katalog hält seine Roh-Metadaten zurück,
einschließlich eingebetteter Producer-Manifeste. Die Zulassungsprüfung
kontrolliert dieselben Identitäten, ohne ihre festgepinnten Bytes zu verändern.
Stellen Sie ein verifiziertes Originalmanifest wieder her oder erstellen Sie ein
neues Release mit einem Remote ohne Zugangsdaten; das Bearbeiten eines
ausgewählten Manifests macht dessen Digest ungültig.

### Unabhängige Projektoperationen {#independent-project-operations}

Ein Projektteam kann einen Controller-Build über die CLI oder über **Releases → Build** in der Console einreichen. Beide senden die Anfrage an denselben Netron-Dienst. Die zurückgegebene Job-ID identifiziert den Vorgang clientübergreifend. Wenn der Client geschlossen wird, bleibt der Job unter der Aufsicht des Controllers.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Führen Sie `omnitron --json release preflight` aus, um installierte Werkzeuge, Build-Slots und die Veröffentlichungsunterstützung zu prüfen. Der Build-Dialog der Console liest dieselben Fähigkeiten aus und berücksichtigt ältere Controller mit einem exklusiven Builder. Verschiedene Projekte können gleichzeitig bauen. Eine doppelte Einreichung wird unter Angabe der bestehenden Job-ID abgelehnt. Verwenden Sie diese ID, um den Job zu verfolgen oder abzubrechen. Der Controller startet standardmäßig bis zu zwei Builds, oder einen auf einem Builder mit nur einer CPU. Legen Sie `releaseBuildConcurrency` in der Instanzkonfiguration entsprechend der CPU-, Arbeitsspeicher-, Festplatten- und Testdienstkapazität fest. Weitere Projekte warten in der Reihenfolge ihrer Einreichung. Das Abbrechen eines in der Warteschlange stehenden Jobs entfernt diesen vor der Installation oder Ausführung. Jeder laufende Job verfügt über ein eigenes Quellverzeichnis, eigene Logs, eigene Prozessgruppen und ein eigenes Abbruchsignal.

Wartende und laufende Jobs erscheinen in der Ansicht **Releases** des Projekts. Der globale Workspace zeigt aktive Jobs projektübergreifend an. Operatoren können einen Job abbrechen. Betrachter können seinen Fortschritt einsehen. Umgebungs-Overrides erfordern Administratorzugriff. Der Jobverlauf speichert die Namen der Umgebungsvariablen und lässt deren Werte weg. Nach einem Neustart des Controllers stellt ein abschließendes Manifest das Ergebnis wieder her. Ein unvollständiger Job wird als unterbrochen gekennzeichnet und steht zur Prüfung bereit. Reichen Sie einen neuen Job ein, um ihn erneut auszuführen.

#### Ein qualifiziertes Release deployen {#deploy-a-qualified-release}

Führen Sie den Build auf einer Maschine aus, die dem Ausführungsziel entspricht, einschließlich der Node-Binärdatei, ABI und libc. Der Vordergrund-Einstiegspunkt `release build` unterstützt isolierte CI-Builder ohne laufenden Controller. Ein konfigurierter, gemeinsam genutzter S3-kompatibler Release-Store überträgt qualifizierte Releases zwischen einem Builder und einem Controller. Der Index wird erst veröffentlicht, nachdem alle Bytes eingetroffen sind. Aktuelle Writer adressieren jede Payload per SHA-256 und committen einen Format-2-Index über ein bedingtes S3-PUT. Gleichzeitige Publisher mit unterschiedlichen Builds unter derselben ID können die erfolgreiche Payload nicht überschreiben. Gleichzeitige Messungen desselben Builds werden mit dem aktuellen Index zusammengeführt. Reader verifizieren jede Payload und das Manifest, bevor sie das Release installieren.

Aktualisieren Sie die Controller, die in einen gemeinsamen Store veröffentlichen oder daraus abrufen, bevor Sie Format-2-Schreibvorgänge aktivieren. Aktuelle Reader akzeptieren auch Format 1. Ein unveränderter Legacy-Index bleibt im Format 1. Das Aktualisieren seines Inhalts oder das Auslösen einer Reparatur veröffentlicht einen verifizierten Format-2-Snapshot. Bereits installierte Anwendungen verwenden ihre lokale Auswahl. Der S3-Endpunkt muss bedingte PUTs und starke ETags unterstützen.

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

**Releases → Build a release** bietet **Publish verified build to shared store** an, wenn der Controller ein konfiguriertes Ziel meldet. Beide Clients reichen denselben Job ein. Die Veröffentlichung beginnt, nachdem alle Gates bestanden wurden und die angeforderten Artefakte gebaut sind. Die abschließende Quittung enthält die SHA-256-Prüfsumme des Index. Wenn ein Controller die Antwort verliert, prüfen Sie den Job und verwenden Sie `release push <id>`, um den abgeschlossenen Build abzugleichen. Ein isolierter Builder kann weiterhin einen Vordergrund-Build ausführen und sein geprüftes Verzeichnis von einer konfigurierten Maschine aus mit `release push` veröffentlichen.

**Releases → Deploy** und der Release-Dialog des Stacks akzeptieren eine Katalogauswahl oder eine exakte Release-ID. Die erste Prüfung erfolgt schreibgeschützt. **Fetch and verify** überträgt ein fehlendes Release in den Controller-Katalog und wiederholt die Ziel-Zulassungsprüfung. Die Vorbereitung stellt zudem die installierten Archive für einen lokalen Stack bereit. Operatoren auf verschiedenen Stacks, die dasselbe fehlende Release anfordern, teilen sich den Download. Ein unvollständiges lokales Verzeichnis bleibt zur Untersuchung erhalten. Ein explizites `stack start --release` kann das Release selbst aus dem konfigurierten Store abrufen. Die automatische Wiederaufnahme verwendet die installierte Auswahl.

Während eines Starts zeigen die interaktive CLI und die Console laufende Node- und Anwendungsbeobachtungen für das ausgewählte Projekt, den Stack und das Release an. Der Dialog kann den Stack öffnen, während die Ausführung weiterläuft. Eine abgeschlossene Übertragung oder ein nicht verfügbarer Fortschritts-Feed schließt den Start noch nicht ab. Prüfen Sie nach dem Deployment die Startquittungen und die Anwendungsbereitschaft. Ein Rollback verwendet das vorherige verifizierte Release über dieselben Zulassungs- und Startoperationen. Prüfen Sie die Datenbankkompatibilität und bewahren Sie einen stackspezifischen Wiederherstellungspunkt auf, wenn eine Migration persistierte Daten ändert.

Build-Slots und Deployment-Leases schützen unterschiedliche Ressourcen. Auf disjunkten Nodes deployen Projekte unabhängig voneinander. Unveränderliche Deployments warten bis zu fünf Minuten auf einen identifizierten Writer auf einem gemeinsam genutzten Node. Legen Sie `settings.deploymentLeaseWaitSeconds` in der Stack-Deklaration auf einen Wert zwischen 0 und 1800 fest. Null meldet Konflikte sofort. `stack progress` und die Deployment-Ansicht der Console zeigen den belegten Node und den Stack an, der ihn hält. Andere bereits erworbene Nodes werden während des Wartens freigegeben. Nach einem Konflikt geht der ersten Änderung eine erneute Zulassungsprüfung voraus. Ein ungelöster Remote-Befehl erfordert eine Untersuchung. Alle Ziel-Nodes müssen erreichbar sein, um ihre Leases für ein unveränderliches Deployment zu erwerben.

Das Control-Plane-Design beschreibt die Eigentumsgrenzen und Fehlerszenarien für gemeinsam genutzte Hosts. [Audit und Design für Multi-Projekt-Deployments](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Migrationsherkunft prüfen {#inspect-migration-provenance}

Ein Anwendungsartefakt verzeichnet sein zugehöriges Git-Paket in
`artifacts[].packageSource`. Die Map `migrations` identifiziert getrackte
Migrationsdateien; `migrationPrograms` identifiziert die explizit deklarierten
Einstiegsmodule, einschließlich Registries, deren Dateinamen nicht `migrations`
enthalten.

Jeder deklarierte Eintrag erfasst den Quellpfad, den Git-Blob und die
SHA-256-Prüfsumme sowie den kompilierten Pfad und die SHA-256-Prüfsumme aus der
tatsächlich gepackten Closure. Der Builder verwendet dieselbe
Datenbankeigentümerschaft und dieselben Stack-Overrides wie beim Deployment. Mit
`--for <stack>` erfasst er die Deklarationen dieses Stacks. Ohne ausgewählten
Stack kombiniert er die konfigurierten Stacks und lehnt widersprüchliche
Bindungen ab. Er verifiziert physische Dateien und committete Quellbytes, ohne
Anwendungs- oder Migrationscode auszuführen.

Die Programmherkunft beweist nicht, welche Migrationen in einer Datenbank
ausgeführt wurden, und inventarisiert auch nicht jede importierte Quelldatei.
Eine Registry kann sich beim Hinzufügen einer Migration ändern; ihr
Fingerabdruck ist von der unveränderlichen Migrationsdatei-Map getrennt. Der
gemeinsame Kysera-Runner bleibt dafür verantwortlich, angewendete
Migrationsinhalte mit dem Datenbankverlauf abzugleichen. Importierte Anwendungen
behalten die Aufzeichnungen des Producers bei. Fehlende Aufzeichnungen in einem
älteren Artefakt bedeuten **unbekannt**, und eine leere Migrationsdatei-Map
beweist nicht das Fehlen von Migrationsprogrammen.

### Ein Archiv prüfen, ohne es auszuführen {#inspect-an-archive-without-running-it}

Verwenden Sie den öffentlichen Einstiegspunkt
`@omnitron-dev/omnitron/release-archive`, wenn Tools kompilierte Module, native
Binärdateien oder statische Assets offline prüfen müssen:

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
seinen ursprünglichen Producer und sein Ziel, die verifizierte Closure sowie die
Größe und den SHA-256-Hash jeder angeforderten Datei. Der Standard-Store kann
mit `releasesRoot` überschrieben werden.

Die Prüfung verwendet das Laden von Releases, die begrenzte Extraktion und die
vollständige Closure-Verifizierung wieder. Sie akzeptiert ein Ziel, das sich von
der Prüfungsmaschine unterscheidet, und importiert niemals Anwendungscode,
startet keinen Owner und zeichnet keine Installation auf. Angeforderte Dateien
müssen physische reguläre Archiveinträge sein. Das Hashing erfolgt gestreamt;
`includeContents` aktiviert optional Inhalte bis höchstens 4 MiB pro Datei und
16 MiB pro Anfrage. Zusätzlich zum Start-Einstiegspunkt können bis zu 64 Dateien
angefordert werden. Private temporäre Kopien werden sowohl bei Erfolg als auch
bei Fehlschlag entfernt. Die bestehenden Ressourcenlimits des Vollbaum-Prüfers
gelten weiterhin.

Dies belegt die Integrität gegenüber dem vertrauenswürdigen Manifest, nicht
jedoch eine Deployment-Berechtigung, bestandene Release-Gates, das
Anwendungsverhalten oder die Migrationssicherheit. Ein Legacy-Archiv ohne
aufgezeichneten kompilierten Start-Einstiegspunkt, Closure oder Ziel wird
abgelehnt. Der gemeinsame Loader verifiziert alle Archive im ausgewählten Release,
sodass ein fehlendes oder beschädigtes Geschwisterartefakt ebenfalls zur
Ablehnung der Prüfung führt.

### Ausführungsziel abgleichen {#match-the-execution-target}

Ein geprüftes Anwendungsarchiv enthält den kompilierten Code, die Produktionsabhängigkeiten,
installierte optionale Pakete und aufgelöste Peer-Abhängigkeiten. Erstellen Sie es mit dem Zielbetriebssystem,
der Zielarchitektur, dem Ziel-Node-Binary und der Ziel-libc. `omnitron release show <release>` und
**Releases → Built with** zeigen das Ziel an. Ältere Manifeste zeigen *Target not
recorded* an. Die JSON-Ausgabe enthält außerdem den Digest des ausführbaren Node-Programms.

Die Anwendung besitzt ihr vollständiges SDK und ihren Bootstrap-Adapter. Lokale und Remote-Installationen
bewahren denselben archivierten Abhängigkeitsgraphen: Paket-Bytes, Peer-Abhängigkeiten,
optionale Abhängigkeiten und Modulidentitäten bleiben die vom Build zugelassenen.
Ein unabhängig aktualisierter Owner stellt die Prozessüberwachung und das exakte ausführbare
Node-Programm bereit; er ersetzt nicht die Titan- oder Omnitron-Pakete der Anwendung.
Der Commit des Anwendungs-SDKs und der Owner-Commit sind getrennte Identitäten und können voneinander abweichen.

Beide Pfade verwenden dieselbe begrenzte Archivextraktion und Closure-Verifizierung.
Vor der Ausführung prüfen sie Archiv-Digest und -Größe, den kompilierten Starteinstiegspunkt,
den privaten Paketgraphen, die vollständige Payload, das Ziel sowie die zulässigen Node-Optionen. Die geprüfte
Auslieferung läuft offline ab, ohne Abhängigkeiten zu installieren oder den Graphen neu zu binden.
Bei einer Abweichung wird der Vorgang unter Angabe der Ursache abgelehnt; erstellen Sie das Archiv für das erforderliche Ziel neu
oder korrigieren Sie die deklarierte Eingabe, anstatt ein installiertes Archiv zu verändern.

Die Remote-Zulassung und die geprüfte Auslieferung verwenden dieselbe authentifizierte native
Owner-Probe. Sie verifiziert den registrierten Supervisor, den aktiven Prozess, die versiegelte Runtime und
das private residente Netron-Ausführungsprotokoll 1. Die Probe misst das Ziel mit
dem tatsächlichen ausführbaren Node-Programm des Owners, unabhängig vom Controller und der SSH-Login-Shell.
Die Zulassung vergleicht Plattform, Architektur, Node-Version, native ABI,
SHA-256 des ausführbaren Programms und libc mit dem Erzeuger jedes Artefakts. Ein übereinstimmender
Framework-Commit kann diesen Nachweis nicht ersetzen; unterschiedliche Framework-Commits sind zulässig.

Das empfangende Backend stellt den Extraktor aus seiner attestierten Runtime bereit; der
Owner liefert das Execution-Binding. Owner-ID, PID und Controller-Epoche werden
vor der Auslieferung, Registrierung und dem Start geprüft.
Ein unbekanntes Protokoll, ein gekoppelter Daemon oder eine geänderte Berechtigung lehnen den Vorgang ab.
Diese Prüfungen wahren die bestehenden Rollen- und Empfänger-Fencing-Anforderungen;
sie stellen keine knotenübergreifende Transaktion dar. Ein älterer Owner kann das eigene
kompatible SDK seiner Anwendung ausführen, ohne neuere Launch-Receipt-Funktionen zu beanspruchen.

Die optionale Einstellung `NODE_OPTIONS=--max-old-space-size=<MiB>` muss mit dem
im Archiv aufgezeichneten Wert übereinstimmen. Zusätzliche Modulpfade, Loader und Preloads können
nicht attestiert werden. Nach dem Start verifiziert der Owner den Anwendungseinstiegspunkt, die Runtime und
den installierten Dateibaum. Das Launch Receipt ermöglicht es CLI und Console, zwischen der Auslieferungshistorie
und dem Release zu unterscheiden, das ein Prozess tatsächlich ausführt.

### Remote-Start nach einer verlorenen Antwort auswerten {#remote-start-evidence}

Eine unterbrochene Verbindung lässt zwei getrennte Fragen offen: Hat der empfangende Knoten die Anwendung gestartet? Kann der Controller bestätigen, welches Release ausgeführt wird? Prüfen Sie das Launch Receipt des Empfängers, die Anzahl der aktiven Anwendungen und den Anwendungszustand, bevor Sie einen Start wiederholen.

Der Controller kann die bereichsbezogene Diagnose des Empfängers lesen, nachdem eine SSH-Antwort verloren gegangen ist. Sie unterscheidet zwischen einem ausstehenden Ergebnis, einer Zeitüberschreitung, einer verlorenen Daemon-Verbindung und einer geänderten Konfiguration. Ein teilweiser Start kann die Anzahl der aktiven Anwendungen enthalten. Die rohe CLI-Ausgabe verbleibt auf dem empfangenden Knoten.

Die Provisionierung kann bis zu zwei Minuten warten, wenn die einzigen noch ausstehenden Prüfungen die ersten Docker-Health-Probes sind. Sie prüft dieselben Container-Identitäten und das vollständige Provisionierungsergebnis vor der Anwendungsinstallation.

### Einen lokalen Stack fixieren {#pin-a-local-stack}

Ein lokaler Stack kann seinen Anwendungscode getrennt vom Entwickler-Checkout halten.
Sein ausgewähltes Release identifiziert das Archiv und das Manifest, die für zukünftige Starts verwendet werden.
Die Konfiguration des registrierten Projekts liefert weiterhin die Arbeitsverzeichnisse,
die Umgebung, die Speicherorte für Daten und die Infrastruktur. Ein Stack, für den noch nie
ein Release ausgewählt wurde, startet weiterhin aus seinem Working Tree.

Die Zulassung vergleicht die Quelleingaben der Konfiguration mit dem Release-Commit.
Relative Importe dürfen auf benachbarte Konfigurationen oder gemeinsam genutzte Dateien überall im
selben Repository zugreifen; diese Dateien und ausgelieferte Konfigurationsverzeichnisse nehmen
an der Prüfung teil. Sowohl ein verwendeter symbolischer Link als auch sein aufgelöstes Ziel werden einbezogen:
Das alleinige Ändern des Links kann nicht stillschweigend eine andere Konfiguration mit aktuell identischen
Bytes auswählen. Jeder verwendete Link muss getrackt sein, einschließlich Links in Verzeichnispfaden;
sein aufgelöstes Ziel muss innerhalb desselben Repositories bleiben und darf keine ignorierte
Quelleingabe sein. Dieselben Regeln gelten für Links, die von ausgelieferten Konfigurationsdateien verwendet werden.
Nicht getrackte oder ausbrechende Links, ignorierte Ziele, importierter Code außerhalb des Repositories
sowie Quellcode innerhalb eines Git-Submoduls ohne eigenes verifiziertes Binding führen zur Ablehnung der Zulassung.

Ein Fehler bei der Eingabeinventarisierung stoppt die Vorbereitung; die Menge der geprüften Dateien wird dadurch
nicht stillschweigend verkleinert. Gewöhnliche ignorierte Laufzeitdateien, wie etwa maschinenlokale Secrets,
die explizit von der Konfiguration gelesen werden, bleiben Laufzeiteingaben, deren Bytes nicht
gegen den Release-Commit verifiziert werden. Diese Ausnahme macht weder ignorierten importierten Code noch
das ignorierte Ziel eines verwendeten Symlinks zulässig. Ein Source Receipt attestiert nicht jede
externe Datei oder jeden externen Dienst, den vertrauenswürdiger Konfigurationscode lesen kann.

1. Erstellen Sie das Projekt-Release für das lokale Ausführungsziel. Jede Anwendung
   benötigt einen paketierten Einstiegspunkt und einen vollständigen Produktionsabhängigkeitsgraphen. Bootstrap-Apps
   müssen ihren eigenen kompatiblen Titan- und Omnitron-Adapter auflösen. Standardmäßig
   ist der paketierte Bootstrap `dist/bootstrap.js`. Setzen Sie `releaseEntry` der App,
   um eine andere kompilierte JavaScript-Datei innerhalb ihres Pakets auszuwählen.
2. Führen Sie `omnitron --json stack prepare-release <project> <stack> <release>` aus.
   Die Vorbereitung verifiziert die Archive und legt sie in einem privaten Verzeichnis ab.
   Sie kann ausgeführt werden, während der Stack Traffic bedient. Eine erfolgreiche Vorbereitung kann
   `prepared: true`, `ok: false`, `state: "requires-stop"` melden. Die Dateien
   sind bereit, aber aktive Anwendungen verwenden noch den vorherigen Code.
   Bei einem unabhängig betriebenen lokalen Stack bedeutet `declarations: "refresh-required"`,
   dass der Controller Deklarationen von genau diesem Kandidaten benötigt, bevor
   er die Beibehaltung prüfen kann. Ein Administrator führt
   `omnitron topology refresh <project> <stack> --release <release>` aus, während das
   aktuelle Deployment läuft. Prüfen Sie etwaige Erfassungsfehler pro Anwendung.
   Prüfen Sie die Zulassung erneut und führen Sie `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` aus, um die tatsächlichen Ressourcen vor
   der Planung des Stopps zu überprüfen. Eine Platzierung, die einen Stopp erfordert, meldet weiterhin diesen Zustand.
3. Notieren Sie die aktuelle Auswahl aus `omnitron --json stack status <project> <stack>`
   und vereinbaren Sie ein Wartungsfenster für die Anwendung. Um Datenbanken und andere
   Stack-Container weiterlaufen zu lassen, prüfen Sie
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` und
   führen Sie denselben Modus anschließend mit `--review <digest>` aus. Dadurch werden die Anwendungen gestoppt,
   die automatische Wiederaufnahme deaktiviert sowie die Infrastruktur-Eigentümerschaft und das
   ausgewählte Release beibehalten. Bestätigen Sie jedes Stop-Receipt, bevor Sie fortfahren. Lassen Sie
   `--keep-infrastructure` nur weg, wenn der geprüfte Plan das Entfernen von Containern vorsieht.
   Halten Sie das vorherige Release oder den Working Tree für die Wiederherstellung bereit.
4. Führen Sie `omnitron stack start <project> <stack> --release <release>` aus. Verifizieren Sie
   die Anwendungsbereitschaft und quellenspezifische Health Checks. Ein einfacher nachfolgender
   Start, einschließlich einer Controller-Wiederherstellung, wählt dasselbe Manifest aus. Ein Neuladen
   des Projekts behält den physischen Release-Eintrag bei.

Der Controller speichert die ausgewählte ID und den SHA-256-Hash des Manifests in SQLite. Der Owner
hält die Anwendungen im Fencing-Zustand, während sich ihre Definitionen ändern. Wenn der Owner während
des Wechsels eine Bestätigung verliert, überprüfen Sie den Stack, bevor Sie einen expliziten
Start zum Abschluss des Vorgangs auslösen. Geänderte oder fehlende Release-Inhalte blockieren den Start.

Bevor Sie die Wiederherstellung nach einem Controller-Absturz testen, prüfen Sie, ob
`execution.recovery.status` für die neue Generation `ready` lautet. Das Stoppen oder
Starten einer Anwendung macht das vorherige Zertifikat ungültig. Ein Absturz vor
dem nächsten Zertifikat führt dazu, dass der residente Owner seine Anwendungen weiterhin bedient und
der Supervisor auf den Abgleich wartet. Siehe [Wiederherstellung nach einem
Backend-Absturz](./backend-handoff.md#recovery-after-a-backend-crash).

Für ein Rollback bestätigen Sie, dass die betroffenen Anwendungen gestoppt wurden, und führen denselben
Startbefehl mit der vorherigen Release-ID aus. Wenn die ursprüngliche Quelle der
Working Tree war, verwenden Sie `omnitron stack start <project> <stack> --working-tree`.
Diese Wahl wirkt sich auf spätere Neustarts aus. Datenbankmigrationen, externe Schreibvorgänge und
Ereignisse, die während der Ausfallzeit eingetroffen sind, benötigen einen eigenen Kompatibilitäts- und
Wiederherstellungsplan. Ein Code-Rollback stellt diese Daten nicht wieder her.

Eine lokale Fixierung erfordert einen verbundenen unabhängigen Execution Owner unter macOS oder Linux
sowie den zur Build-Zeit aufgezeichneten Digest des ausführbaren Node-Programms. Eine Zuweisung, die einem anderen Controller gehört,
bezieht ihr Release von jenem Controller. Ein lokales Gateway, das ein veränderliches
statisches Verzeichnis aus dem Working Tree ausliefert, kann diese Release-Auswahl nicht nutzen. Eine Anwendung,
die auf ein Skript oder einen Symlink außerhalb des Archivs angewiesen ist, muss diese Abhängigkeit paketieren,
bevor sie fixiert werden kann.

### Anwendungen eines lokalen Stacks ändern {#changing-a-local-stacks-applications}

Verwenden Sie dieselbe Release-Vorbereitung, denselben geprüften Stopp und denselben expliziten Start, wenn einem lokalen Stack Anwendungen hinzugefügt oder daraus entfernt werden. Ein nicht gepinnter Entwicklungs-Stack verwendet denselben Owner-Vertrag mit seiner registrierten Konfiguration. Der Owner muss `stoppedStackReconciliation@1` ankündigen. Der CLI-Befehl `stack prepare-release` und die Release-Zulassung in der Console zeigen an, welche beibehaltenen Registrierungen ausgemustert werden. Ein älterer Owner meldet das erforderliche Owner-Upgrade, bevor sich das ausgewählte Release ändert.

1. Bewahren Sie die vorherige Konfiguration, das vorherige Release und den Datenwiederherstellungsplan auf. Bereiten Sie die neue Konfiguration und das neue Release vor, einschließlich vollständiger Producer-Archive für alle importierten Anwendungen. Der Skript-Hash eines gemeinsam genutzten Workers allein pinnt nicht das von ihm importierte SDK.
2. Prüfen und schließen Sie einen Stopp des **gesamten alten Stacks** ab. Sein beibehaltener Bestand umfasst auch Anwendungen, die bereits aus der Zielkonfiguration entfernt wurden. Verwenden Sie `--keep-infrastructure`, wenn seine Datenbanken und anderen Container erhalten bleiben müssen.
3. Starten Sie das neue Release explizit. Der Owner überprüft die exakten gestoppten Generationen, gibt veraltete Source-Watches frei, aktualisiert beibehaltene Definitionen und mustert Registrierungen außerhalb des Zielgraphen aus. Anschließend lässt er den normalen, nach Abhängigkeiten geordneten Start zu. Protokolle, Artefakte und Infrastruktur bleiben erhalten.
4. Überprüfen Sie das beobachtete Release und den Zustand jeder Anwendung. Untersuchen Sie nach einer Unterbrechung des Controllers den tatsächlichen Owner-Zustand und wiederholen Sie den ausgewählten Start explizit. Eine Kaltwiederherstellung liest dieselbe SQLite-Auswahl. Bootvorgang und automatische Wiederaufnahme entfernen niemals eigenständig beibehaltene Anwendungen.

Für ein Rollback stoppen Sie den aktuellen Stack, stellen die vorherige Konfiguration wieder her und wählen explizit das vorherige Release aus. Zuvor ausgemusterte Registrierungen werden aus diesen ursprünglichen versiegelten Artefakten erstellt. Ein veralteter Plan, ein unbestätigtes Prozessende, eine unvollständige Operation oder ein fehlgeschlagener dauerhafter Schreibvorgang blockiert den Übergang; dies wird nicht als erfolgreiche Entfernung behandelt.

Ein separater Entwicklungs-Stack kann dann HMR bereitstellen, während ein Stack für gemeinsam genutzte Dienste seinen versiegelten Producer-Graphen beibehält. Das Aufteilen eines bestehenden gemischten Stacks erfordert weiterhin einen geprüften Stopp aller zu diesem alten Stack gehörenden Anwendungen. Dies bietet weder einen dauerhaften öffentlichen Stopp pro Anwendung noch eine Quellenauswahl pro Anwendung und macht einen Wechsel des gesamten Stacks nicht sicher, ohne die betroffenen gemeinsam genutzten Dienste zu prüfen.

### Entwicklungsmodus und ein ausgewähltes Release {#development-mode-and-a-selected-release}

Ein lokaler Stack kann entweder seinen registrierten Arbeitsbaum oder ein ausgewähltes Release ausführen. Ein lokaler Host, ein als `cwd` verwendeter Projekt-Checkout und `watch: true` bedeuten nicht automatisch, dass der laufende Code aus diesem Checkout stammt. Prüfen Sie die beobachtete Release-Identität und den Einstiegspunkt jeder Anwendung. Ein paketierter statischer Webserver führt kein Vite aus und bietet kein HMR; das Bearbeiten des Checkouts kann diesen Server nicht aktualisieren.

Die aktuelle persistente Auswahl gilt für den **gesamten Stack**. `stack start --working-tree` ändert spätere Starts für alle seine Anwendungen und erfordert einen geprüften Stopp dieses Stacks. `project reread` behält ein ausgewähltes Release bei. Derzeit gibt es keinen dauerhaften Wechsel pro Anwendung zwischen Arbeitsbaum- und Release-Code. Ersetzen Sie keine installierte Payload und definieren Sie keinen Owner-Eintrag privat um, um einen solchen Wechsel zu simulieren: Das umgeht die Auswahl und kann bei einer Wiederherstellung verloren gehen.

Ein zuverlässiger Übergang pro Anwendung erfordert dieselbe persistierte Quellenauswahl beim Start, beim erneuten Einlesen und in der Diagnose sowie einen auf die ausgewählten Anwendungen begrenzten Owner-Übergang. Er muss andere Prozessidentitäten bewahren, eine Unterbrechung des Controllers überstehen und die vorherige Quelle für ein Rollback beibehalten. Solange dieser Vertrag nicht implementiert und qualifiziert ist, darf ein Stack, der gemeinsam genutzte wissenschaftliche Dienste oder Produktionsdienste enthält, nicht als Frontend-Korrektur in den Entwicklungsmodus umgeschaltet werden.

### Eine Anwendung aus einem anderen Projekt verwenden {#use-an-application-from-another-project}

Ein Consumer kann eine Anwendung aus einem unabhängig erstellten Producer-Release pinnen. Das Producer-Release muss bereits im Release-Store des Controllers vorhanden sein. Rufen Sie seine ID und den exakten `manifestSha256`-Wert mit `omnitron --json release show <release-id>` ab; die Console zeigt denselben Digest unter **Releases → Built with → Manifest SHA-256** an. Tragen Sie beide Werte in der Consumer-Konfiguration ein:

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

Erstellen Sie den Consumer über den regulären Befehl `omnitron release build`. Dieser prüft die Producer-Gates, Archivgröße und -Digest, den eingefrorenen Einstiegspunkt, die Paketquelle und das Ausführungsziel. Ein altes Archiv ohne diese Datensätze kann nicht importiert werden. Ein Consumer-Alias ändert den Anwendungsnamen in seinem Stack; er baut das Archiv nicht neu und ersetzt auch nicht das SDK des Producers. Der Consumer trägt die exakten Bytes des Producer-Manifests sowie dessen Archiv, sodass er eigenständig bleibt, falls das eigenständige Producer-Release später aus dem Store entfernt wird. Verschachtelte Importe bewahren jede Producer-Referenz und ihre unabhängigen Gate-Ergebnisse.

Klappen Sie unter **Releases → Artifacts** die Quelle einer Anwendung auf, um deren Producer-Repository und -Commit, SDK-Commit, Ziel und Manifest-Kette einzusehen. CLI-Text und JSON zeigen dieselbe Herkunft pro Anwendung. Die Quellfelder auf oberster Ebene des Consumers beschreiben weiterhin dessen eigenen Build. Dies sind aufgezeichnete Build-Eingaben; aktuelle Startbeobachtungen verbleiben unter **Deployment state**.

Importierte Anwendungen verwenden derzeit eine verifizierte **lokale** Release-Installation. Bereiten Sie das Consumer-Release wie oben beschrieben vor und wählen Sie es aus. Die Node-Programmdatei, die ABI und die Plattform des Producers müssen zum lokalen Execution-Owner passen, und sein eigener Adapter sowie seine Abhängigkeiten müssen im Archiv verbleiben. Sein Standard-Arbeitsverzeichnis ist das installierte Paket. Ein explizites `cwd` kann externe veränderliche Daten angeben, darf jedoch keinen Runtime-Code und keine Abhängigkeiten aus einem Entwicklungs-Checkout wieder einführen. Ein `releaseFrom`-Eintrag kann nicht zusätzlich `bootstrap`, `script`, `releaseEntry`, `releaseRoot` überschreiben oder einen Watcher aktivieren.

Die Vorbereitung überprüft Code, ohne den Producer-Bootstrap auszuführen. Voraussetzungen und Topologiedetails bleiben unbekannt, bis seine Deklaration über den normalen Anwendungslebenszyklus verfügbar ist; ein unaufgelöster Import wird explizit gemeldet. Beim Ersetzen eines ausgewählten Releases vergleichen Migrationsprüfungen das tatsächliche Producer-Paket und seine vorhandenen Migrationsdateien. Eine fehlende vorherige Herkunft oder geänderte angewandte Migrationen blockieren das Update.

Ein Remote-Deployment einer importierten Anwendung wird vor der Bereitstellung oder Änderungen an der Registrierung abgelehnt. Dafür sind vom Producer erfasste Deployment-Deklarationen und ein kompatibler Remote-Owner erforderlich; ein lokaler Import gewährt diese Fähigkeiten nicht. Ältere lokale Owner können das verifizierte Paket ausführen, melden dabei aber keinen Startbeleg. Das ausgewählte Release und die geprüften Dateien bleiben nützliche Nachweise, werden jedoch jeweils nicht als bestätigte aktuelle Prozessidentität dargestellt.

### Ein Release-Artefakt in einem lokalen Docker-Dienst einbinden {#mount-a-release-artifact-in-a-local-docker-service}

Verwenden Sie `infrastructure.artifactVolumes`, wenn ein Dienst wie ein Gateway Dateien benötigt, die in einem Anwendungsartefakt ausgeliefert werden. Beispielsweise kann ein Gateway das Verzeichnis `dist/public` einer gepinnten Anwendung namens `web` ausliefern:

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

Deklarieren Sie `web` unter `apps`. Setzen Sie `enabled: false`, wenn das Gateway dessen Dateien ausliefert und der Stack keinen Webprozess starten soll. Der Release-Builder bindet das referenzierte Artefakt ein, prüft die Mount-Deklaration und zeichnet alle deklarierten Migrationsprogramme auf. Das Erstellen des ersten Consumer-Releases erfordert weder einen laufenden Stack noch eine vorhandene Consumer-Installation.

Bereiten Sie vor dem Starten des Stacks das Consumer-Release vor und wählen Sie es aus. Omnitron überprüft die installierte Payload und bindet ihr Verzeichnis schreibgeschützt unter `target` ein. Die Stack-Diagnose in CLI und Console nennt die Anwendung, den Dienst und das Ziel, die noch auf eine Auswahl warten. Die Topologie kann den deklarierten Dienst bereits anzeigen, bevor sein Artefakt installiert ist.

### Die Herkunft der ausgeführten Anwendung auslesen {#read-the-executing-applications-origin}

Eine paketierte Anwendung kann den öffentlichen Einstiegspunkt `@omnitron-dev/omnitron/runtime` verwenden, um ihre dauerhafte Ausgabe mit den für ihren Start zugelassenen Bytes zu verknüpfen. Der normale Omnitron-Bootstrap stellt `RUNTIME_CONTEXT` über die Dependency Injection von Titan bereit, bevor Eager-Provider initialisiert werden. Dadurch entsteht keine Abhängigkeit von Omnitron in Titan selbst.

`InstalledRuntimeContext` besitzt zwei explizite Zustände:

| Zustand | Bedeutung | Anwendungsverhalten |
| --- | --- | --- |
| `verified` | Der kompilierte Einstiegspunkt, die installierte Payload, das SDK-Binding, die Node-Programmdatei und die erlaubten Optionen stimmen mit dem privaten Installationsbeleg überein. | Die Producer- und Consumer-Identität zusammen mit neuen Ausgaben protokollieren. |
| `unavailable` | Entwicklungsumgebung oder eine Legacy-Installation besitzt keinen kompatiblen Herkunftsvertrag. | Unbekannte Herkunft melden oder eine Operation ablehnen, die sie erfordert. |

Fehlerhafte Metadaten, eine geänderte Payload oder eine nicht übereinstimmende Runtime lösen `RuntimeOriginVerificationError` aus. Diese Fehler werden niemals zu einem nicht verfügbaren Kontext. Verifizierte Bootstrap-Kindprozesse müssen kompilierte Module aus derselben geprüften Installation laden. Die Entwicklung im Arbeitsbaum behält ihren regulären Ladepfad bei.

Der verifizierte Kontext enthält `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` und `observedAt`. Importierte Artefakte behalten Release, Manifest, Archiv, Projekt-Commit und SDK-Commit des ursprünglichen Producers bei. Der Consumer zeichnet das ausgewählte Release und den Anwendungsalias getrennt auf. Lokale Vorbereitung und Remote-Belegerstellung verwenden dieselbe Herkunftszuordnung. Wenn ein kompatibler Owner ein Consumer-Binding verifiziert, gruppieren CLI und Console seine Anwendungen unter diesem ausgewählten Release und behalten jeden ursprünglichen Producer in den aufgeklappten Nachweisen bei. Unterschiedliche Producer innerhalb eines Consumer-Releases werden daher nicht fälschlicherweise als widersprüchliche Deployments interpretiert. Fehlende oder fehlerhafte Consumer-Nachweise werden niemals zu einer bestätigten Auswahl; Legacy-Startbelege behalten ihre ursprüngliche Bedeutung.
Remote-Importe unterliegen weiterhin den oben beschriebenen Deployment-Einschränkungen.

`ownerAttestation` ist explizit `null`: Die Überprüfung der Payload beim Start ist weder ein Startbeleg des Prozess-Owners noch eine fortlaufende Überprüfung des laufenden Arbeitsspeichers. Ein älterer Owner kann die Anwendung ausführen, während ihre Startidentität ungemeldet bleibt. Das Anwendungs-SDK kann keine nicht unterstützten Owner-Fähigkeiten hinzufügen.

Rufen Sie für ein eigenständiges kompiliertes Skript `verifyInstalledRuntime(new URL(import.meta.url))` auf, bevor Sie mit der Arbeit beginnen. Dies überprüft den tatsächlichen Skript-Einstiegspunkt; Umgebungsvariablen, der Git-HEAD eines Quell-Checkouts und eine Paketversion sind kein Ersatz dafür. Browser-DTOs können `ArtifactIdentity`, `assertArtifactIdentity` und `parseArtifactIdentity` aus `@omnitron-dev/omnitron/runtime/identity` verwenden, ohne Dateisystem- oder Prozess-APIs zu importieren. Das Parsen validiert die sechs Identitätsfelder; es lässt kein Artefakt zu und beweist nicht, dass ein Aufrufer wahrheitsgemäße Metadaten übergeben hat.

Bei einem Datensammler sollten Sie eine Ingestion-Sitzung mit diesem Kontext festschreiben, bevor Sie einen externen Stream öffnen, und diese Sitzungsidentität während der nachgelagerten Verarbeitung beibehalten. Versehen Sie historische Zeilen oder Nachrichten eines anderen Producers nicht mit der Runtime des aktuellen Aggregators. Halten Sie fehlende historische Nachweise explizit fest.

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

`releaseFileHashes` lehnt Symlinks ab. Der Archiv-Writer unterstützt außerdem interne relative Links für Abhängigkeitsgraphen, sortiert Einträge, erhält Ausführungsbits und entfernt Dateisystem-Zeitstempel. Eine exklusive Erstellung schützt ein bestehendes Release, wenn zwei Builder gleichzeitig fertig werden.

## Erstellen und prüfen {#build-and-inspect}

Registrieren Sie das Projekt und committen Sie seine `pnpm-lock.yaml`. Der
ausgewählte Projekt-Commit bestimmt, wie der Controller das Framework bezieht.

- **Paket-Registry.** Deklarieren Sie `@omnitron-dev/omnitron` in einem
  Workspace-Importer. Der Controller löst die Registry-Konfiguration des
  Projekts auf, prüft die Originalarchive gegen die SHA-512-Digests der
  Lockdatei, verifiziert ihren gemeinsamen Quell-Commit und prüft die
  installierten Paketdateien. Ein paralleler Omnitron-Checkout ist nicht
  erforderlich. Archive müssen ein vollständiges `gitHead` enthalten; ältere
  Pakete ohne diesen Nachweis können ihren Framework-Commit nicht belegen.
  Registry-Zugangsdaten gehören in die Konfiguration des Paketmanagers, nicht
  in das Release-Manifest.
- **Committete Framework-Archive.** Ein Workspace kann lokale
  Framework-Tarballs in Git fixieren. Geben Sie den exakten Quell-Commit mit
  `--omni-commit <sha>` an. Der Release-Builder erstellt diesen Commit
  unabhängig aus der ausgewählten Quelle, vergleicht die Paketinhalte mit den
  Archiven, prüft ihre SHA-512-Digests aus der Lockdatei und verifiziert die
  installierten Paketdateien. Weder ein Hosting-Anbieter noch ein Branch-Name
  sind zwingend erforderlich. Ein vom nutzenden Projekt geschriebenes Manifest
  kann die Paketherkunft für sich allein nicht belegen.
- **Verknüpfter Checkout.** Verweisen Sie für die Framework-Entwicklung mit
  Workspace-Links auf einen einzelnen Omnitron-Checkout. Der Controller erstellt
  die verknüpften Pakete aus dessen sauberem Klon. Das Mischen von verknüpften
  Framework-Paketen und Registry-Paketen lässt den Build fehlschlagen.

### Build-Ergebnis lesen {#read-the-build-result}

Ein aufbewahrtes Manifest bedeutet, dass das Packaging abgeschlossen wurde; es
bedeutet nicht, dass das Release seine Prüfungen bestanden hat. CLI und Console
interpretieren dieselben aufgezeichneten Gate- und Artefaktergebnisse.
`release build` beendet sich nur dann mit **0**, wenn jede aufgezeichnete
Prüfung bestanden wurde und kein Artefakt fehlgeschlagen ist, mit **1** bei
einer fehlgeschlagenen Prüfung oder einem fehlgeschlagenen Artefakt und mit
**2**, wenn Prüfungen fehlen oder nicht abgeschlossen sind (einschließlich
`--skip-gates`, Timeouts und abgebrochener Prüfungen). Ein Fehlschlag hat
Vorrang vor nicht abgeschlossenen Prüfungen. Signale und frühere
Build-Ausnahmen behalten ihre regulären Exit-Codes ungleich null.

Die Console markiert einen nicht erfolgreichen Build als fehlgeschlagen, zeigt
den konkreten Gate- oder Artefaktgrund an und bewahrt Release-ID, Manifest, Logs
sowie Einzelergebnisse für die Diagnose auf. Erfolgreiche Build-Prüfungen
autorisieren noch kein Deployment: Ziel-, Quellen-, Runtime-, Rollen- und
Lebenszyklus-Zulassung laufen bei der Auswahl des Releases weiterhin durch.

### SDK-Quelle wählen {#choose-an-sdk-source}

Repository-Speicherort und Vertrauen sind getrennte Belange. Omnitron nutzt Git
statt der API eines Hosting-Anbieters, um die Quellhistorie zu prüfen. GitHub,
GitLab, private Server, Mirrors und lokale Repositories verwenden denselben
Vertrag. Das Repository des offiziellen Pakets ist ein durch seine Metadaten
vorgegebener Standardwert, keine Plattformanforderung.

Hinterlegen Sie Projektstandards neben den bestehenden Release-Gates in der
`package.json` des Workspaces:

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
gehört; ein vollständiges `refs/tags/...` verlangt, dass er diesem Tag
entspricht. Das Weglassen impliziert nicht `main`. Die Konfiguration wird aus
dem ausgewählten Projekt-Commit gelesen. Die Auswahl folgt einer festen
Reihenfolge: ein Build-Override, das committete `omnitron.framework` und
anschließend die Repository-Metadaten des im Lockfile fixierten
Framework-Pakets. Ältere Pakete ohne Repository-Metadaten verwenden das im
Builder-Paket deklarierte Repository. Die verknüpfte Entwicklung nutzt ihren
verknüpften Checkout, sofern keine explizite Quelle ausgewählt wird. Eine
ungültige explizite Konfiguration schlägt fehl, anstatt stillschweigend eine
andere Quelle zu wählen.

Ein gezielter Override pro Build ersetzt diese Auswahl:

Über die Console oder RPC erfordert die Auswahl eines anderen SDK-Repositorys
oder die Angabe eines nicht leeren Umgebungs-Overrides eine aktuelle
Administrator-Sitzung sowie einen dauerhaften Audit-Intent, bevor der Build
startet. Quellskripte und Umgebungseinstellungen für Git, Paketmanager oder
Interpreter können Code als OS-Benutzer des Controllers ausführen. Das Audit
protokolliert die Namen der Umgebungsvariablen, niemals deren Werte. Ein leeres
Umgebungsobjekt stellt keinen Override dar. Operatoren können registrierte
Projekte weiterhin mit den committeten Quelleinstellungen und der vorhandenen
Controller-Umgebung bauen. Die lokale CLI arbeitet mit den bestehenden
Zugriffsrechten des aufrufenden OS-Benutzers; die Umgebungsvalidierung gilt
weiterhin.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrationen und Browser-Formulare können dieselbe Anfrage mit der reinen
Funktion `parseFrameworkSource` aus `@omnitron-dev/omnitron/release-source`
validieren. Sie gibt den `FrameworkSource`-Vertrag zurück und weist unbekannte
Felder, mehrdeutige Refs sowie Zugangsdaten zurück; sie ruft keinen Code ab
und erteilt keine Build-Berechtigung.

Der Build-Dialog der Console stellt dieselben Optionen unter **SDK-Quelle**
bereit. Reguläre Builds benötigen keine zusätzlichen Felder. CLI und Console
melden im Build-Fortschritt das ausgewählte Repository, die Ref und den exakten
Commit. Overrides werden zusammen mit der Build-Anfrage aufgezeichnet, und das
resultierende Manifest speichert das aufgelöste Repository, den exakten Commit
sowie jede erforderliche Ref. Die Console deaktiviert Overrides ohne aktuellen
Administrator-Zugriff oder wenn ein älterer Controller keine Unterstützung
meldet; solche Controller behalten ihr bisheriges Quellenauswahl-Verhalten bei.
Zugangsdaten müssen im SSH-Agenten oder Credential-Helper von Git bleiben; URLs
mit Passwörtern oder HTTP-Tokens werden abgewiesen, bevor die Anfrage
protokolliert wird.

Registry-Downloads verwenden die eigene Konfiguration, Authentifizierung und den
HTTP-Client von pnpm. Der saubere ausgewählte Workspace liefert
`pnpm-workspace.yaml` und `.npmrc`; die Benutzerkonfiguration liefert
Zugangsdaten, einschließlich benutzerspezifischer `tokenHelper`-Befehle.
Scope-Registries, TLS- und Proxy-Optionen folgen derselben Rangfolge wie die
Frozen-Installation. Die Download-Verifizierung führt niemals Paket-Lifecycle-
oder `.pnpmfile`-Hooks aus. Die ursprünglichen komprimierten Bytes müssen mit
dem committeten SHA-512 übereinstimmen, bevor ihr Inhalt die Paketidentität
belegen kann.

Führen Sie den Controller in einer regulären Umgebung ohne
Git-Repository-/Objekt-Umleitungen wie `GIT_DIR` oder `GIT_OBJECT_DIRECTORY`
aus. Die Quellverifizierung lehnt diese Overrides ab, da sie verändern können,
welches Repository geprüft wird. Der Release-Executor erbt umgebende
Umgebungsschlüssel. Eine interne Registry-Anfrage, die das Entfernen eines
Schlüssels erfordert, wird vor dem Start eines Workers abgewiesen; eine
Teilumgebung wird nicht als isolierte Prozessumgebung behandelt.
Git-Credential-Helper und SSH-Konfiguration bleiben verfügbar.

### Aus lokalen Quellen erstellen {#build-from-local-sources}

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

Der Builder erstellt dennoch saubere Klone, führt die Frozen-Installation sowie
die deklarierten Gates aus und verifiziert die Archivinhalte. Vorbereitete
Abhängigkeiten oder eine erreichbare Registry sind erforderlich; die Wahl von
lokalem Git macht fehlende Pakete nicht verfügbar. Bereiten Sie für einen
vollständig offline ausgeführten Build diese Abhängigkeiten sowie sämtliche
Gate-Fixtures vorab vor.

Die Quellenveröffentlichung ist eine separate Beobachtung zur Build-Zeit. Ein
lokales Repository kann eine gültige Build-Eingabe sein, ohne remote
veröffentlicht worden zu sein. Ein Netzwerkfehler oder eine nicht verfügbare
Abstammung gilt als **unverifiziert** („unverified“), nicht als Beleg dafür,
dass ein Commit unveröffentlicht ist. Zwischengespeicherte
Remote-Tracking-Branches allein belegen keine Veröffentlichung. Die Richtlinie
`release.requireOnRemote` des Stacks entscheidet, ob eine bestätigte
Remote-Veröffentlichung für das Deployment erforderlich ist. Wenn sie
weggelassen wird oder `false` ist, ist die Veröffentlichung keine Voraussetzung;
ein Release muss dennoch jede andere Anforderung erfüllen. Ein explizites `true`
bleibt durchgesetzt, auch für importierte Producer. Quellen-Overrides
überspringen weder Gates noch Prüfsummenprüfungen oder diese Richtlinie. Diese
Zustände geben niemals an, wo eine Anwendung läuft. Die Offline-Nutzung setzt
außerdem voraus, dass die ausgewählten Quellen, Abhängigkeiten und deklarierten
Gates in dieser Umgebung verfügbar sind.

In der Console weisen **Releases → Erstellt mit** und der CLI-Befehl
`omnitron release show` die Framework-Quelle und die Paketanzahl aus. Verwenden
Sie `--json` in der CLI, um die aufgezeichneten npm-Versionen und
Integritäts-Digests zu prüfen. Auf einem Remote-Stack erfordert ein
Registry-Release einen verifizierten Execution-Owner und ein kompatibles
Node-Target. Sein Anwendungs-SDK bleibt exakt der vom Producer identifizierte
gepackte Graph; es muss nicht denselben SDK-Commit wie der Owner teilen. Ein
Backend-Upgrade allein kann einen älteren Owner für die Anwendungen zuständig
lassen.

Die Release-Zulassung beschafft native Nachweise über dieselben registrierten
SSH-Zugangsdaten, Host-Verifizierung und den privaten Netron-Endpunkt wie die
Installation. Sie leitet die Kompatibilität nicht aus der öffentlichen
Daemon-Version ab und verlangt nicht, dass eine Anwendung das SDK des
Controllers verwendet. Die aktuelle Remote-Probe für verwaltete Owner
unterstützt Linux-systemd-Installationen; eine lokale Installation verifiziert
ihren residenten Owner und die native ausführbare Datei auf dem lokalen Host.
Ein geänderter Owner oder eine geänderte Controller-Berechtigung macht den
Nachweis ungültig. Ein nicht verfügbarer Owner, ein unvollständiges Target oder
ein gekoppelter Daemon führt zu einer Ablehnung vor jeder Migration oder jedem
Anwendungsneustart. Beheben Sie den genannten Zustand und wiederholen Sie die
Release-Prüfung; das Ändern eines Build-Stempels stellt keine Kompatibilität
her.

Fixieren Sie `--project-commit`, um einen Build zu reproduzieren. Bei
verknüpften Quellen wählt `--omni-commit` eine Revision aus. Bei
Registry-Paketen prüft es den exakten Commit, der bereits durch deren Archive
fixiert ist.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` schließt das statische Bundle für die Gateway-Umgebung dieses
Stacks ein. Das Deployment behält die von laufenden und gestoppten Gateways
eingehängten Build-Verzeichnisse bei, einschließlich älterer Gateways, die einen
Build direkt einhängen. Ein fehlender `current-<project>-<stack>`-Link
identifiziert keinen anderen Build: Der ursprüngliche Mount bleibt vor der
Aufbewahrungsbereinigung geschützt. Bestehende Browser-Tabs behalten den Zugriff
auf ihre inhaltsgehashten Assets, wenn ein neuerer Build veröffentlicht wird.

`--keep-source` behält die Build-Klone nach erfolgreichem Abschluss bei.
`--skip-gates` protokolliert die Gates als nicht ausgeführt; es erzeugt kein
verifiziertes Release, das für einen Stack geeignet ist, der diese Gates
erfordert.

Um die bestehenden Prüfungen des Workspaces als Release-Gates auszuführen,
deklarieren Sie deren Skriptnamen in der `package.json` des Workspaces. Setzen
Sie beispielsweise `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`,
wenn beide Skripte existieren. Jedes Skript läuft der Reihe nach über
`pnpm run` mit einer Frist pro Gate (`1..1440` ganze Minuten; nicht
aufgeführte Gates verwenden standardmäßig `120` Minuten, und jedes `GateOutcome`
zeichnet `timeoutMs` auf). Unbekannte Gate-Namen oder Timeouts außerhalb des
gültigen Bereichs lassen sowohl Vorschau als auch Build fehlschlagen, und der
Builder verifiziert vor jedem Gate erneut die in Git fixierte Gate-Richtlinie
und die Skriptinhalte. Ein fehlgeschlagenes oder unterbrochenes Skript belässt
jedes nachfolgende Gate als `not-run` markiert. Verwenden Sie eine
Gate-Definition pro Workspace. Ein Projekt, das sowohl diese Liste (oder
`gateTimeoutMinutes`) als auch `scripts/gates.mjs` bereitstellt, scheitert bei
der Validierung.

Lesen Sie vor dem Deployment die Gate-Ergebnisse und die Artefaktliste. Das
Manifest beschreibt, was erstellt wurde; das Audit-Protokoll des Daemons
beschreibt, welches Release ein Stack übernommen hat.

## Verstehen, was gebaut wurde und was läuft {#understand-what-is-built-and-what-is-running}

Ein Projekt besitzt mehrere Stacks. Ein Release ist ein gespeicherter Build, der auf mehreren Stacks deployt werden kann; das Bauen oder Herunterladen startet noch keine Anwendungen. Halten Sie diese Beobachtungen auseinander:

| Nachweis | Was er belegt |
| --- | --- |
| Release-Manifest | Quell-Commits, Build-Gates und paketierte Artefakte |
| Aktuelles Stack-Inventar | Beobachteter Prozesszustand, Anwendungsanzahl und Erreichbarkeit der Nodes |
| Letztes aufgezeichnetes Deployment | Der neueste `stack.start`-Audit-Eintrag für diesen Stack |
| Attestierung | Was Probes gemessen haben, auf welchem Stack und zu welchem Zeitpunkt |
| Git-Publikations-Snapshot | Das zum Build-Zeitpunkt aufgezeichnete Ergebnis der Quellcode-Veröffentlichung; neue Builds fragen das deklarierte Origin ab |

Wählen Sie in der Console das Projekt aus und öffnen Sie **Releases**. **Deployment state** listet seine Stacks, die Platzierung, die Anzahl laufender/konfigurierter Anwendungen sowie das letzte aufgezeichnete Deployment auf. Dieselbe Ansicht erscheint in den Release- und Stack-Details. Stack- und Release-Links verbinden diese Ansichten. Die Artefaktliste zählt den Speicher auf dem Controller innerhalb des ausgewählten Projektfilters. Sie ist keine Zählung aktiver Deployments. **High host load** zeichnet auf, wenn der Fünf-Minuten-Load-Average eines Build-Hosts beim Abschluss der Prüfungen über der Anzahl seiner CPU-Kerne lag; Gate-Ergebnisse bleiben davon getrennt.

Beispielsweise beschreiben `dev: stopped, Apps 0/6` und `test: running, Apps 6/6` zwei konfigurierte Stacks, bei denen nur der Remote-Stack läuft. Ein historisches Release neben `test` beweist nicht, dass diese Prozesse nach späteren Updates weiterhin diesen Build verwenden. Aktualisierte Owner melden verifizierte Startbelege (Launch Receipts): Die Release-ID, der ursprüngliche Manifest-SHA-256, der Artefakt-SHA-256, die Launch-ID und der Verifizierungszeitpunkt werden mit jeder Prozessbeobachtung mitgeführt. Die Console zeigt **Launch release verified** nur an, wenn jede beobachtete laufende Anwendung vollständige, konsistente Startnachweise besitzt. Fehlende Peers, Legacy-Owner, widersprüchliche Manifeste und gemischte Releases bleiben explizit sichtbar. Ein Beleg identifiziert das beim Start zugelassene Artefakt; er inspiziert nicht kontinuierlich Code, der bereits in den Arbeitsspeicher geladen wurde. Leiten Sie die Startidentität niemals aus dem letzten Audit-Eintrag, einem Verzeichnisnamen oder einer Build-Cache-Markierung ab. Ein nicht erreichbarer Node oder eine fehlgeschlagene Inventaranfrage bleibt unbekannt, nicht gestoppt oder leer. Launch Receipts vertrauen dem Node, seinem Prozess-Owner und dem lokalen Dateisystem; sie sind keine signierten Remote-Attestierungen gegen einen kompromittierten Host oder einen anderen Prozess mit denselben Rechten des Betriebssystembenutzers.

Der Owner meldet außerdem die aktuelle `generation` der Anwendung, unabhängig von der `launchId` ihres Belegs. Der gemeinsame Reader verlangt, dass diese übereinstimmen, wenn der Owner eine Generation liefert. Dies umfasst Thread-Worker, Prozess-Pools und reine Worker-Anwendungen ohne einzelne Haupt-PID; `pid: null` bedeutet nicht, dass eine solche Anwendung gestoppt wurde. Der Austausch eines Child-Prozesses macht den aktuellen Beleg ungültig. Bei installierten Anwendungen wiederholt ein automatischer Austausch vor dem Spawnen die ursprüngliche Verifizierung der ausführbaren Datei und der Loader-Umgebung. Sobald sich die Mitgliedschaft stabilisiert hat, prüft der Owner das installierte Release erneut und bestätigt genau die aktiven Supervisor-Child-Prozesse und Pool-Worker, die während dieser gesamten Prüfung beobachtet wurden. Eine geänderte Datei, eine fehlgeschlagene Zulassung, ein fehlender Worker oder ein gleichzeitiger Stopp belässt den Grund explizit auf **unreported**. Normales Worker-Recycling kann daher wieder einen verifizierten Beleg erlangen, ohne die gesamte Anwendung neu zu starten. Eine teilweise abgeschlossene Größenänderung (Resize) kann die tatsächlichen Mitglieder bestätigen; Bereitschaft (Readiness) und die angeforderte Worker-Anzahl bleiben getrennte Beobachtungen.

Eine veraltete oder fehlerhafte Generation lässt sich durch eine positive PID nicht retten. Ältere Owner ohne Generation behalten ihre PID-basierte Auswertung bei; Anwendungen ohne Haupt-PID bleiben **unreported**, bis ein aktualisierter Owner ihren Start beobachten kann. Ein Backend-Update allein kann diesen fehlenden Nachweis nicht nachträglich erzeugen. Bei verteilten Stacks trägt jedes physische Replikat seine eigene Generation und seinen eigenen Beleg; eine aggregierte Zeile ersetzt niemals ein nicht verfügbares Replikat.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Dieser schreibgeschützte Befehl nutzt dasselbe Modell wie die Console. Exit-Code `0` bedeutet, dass die verfügbaren Beobachtungen den Bericht auflösen; `2` bedeutet unvollständige Nachweise, einschließlich eines nicht gemeldeten aktuellen Releases oder nicht verfügbarer Historie bzw. Inventardaten; `1` bedeutet einen Befehlsfehler. JSON trennt `inventory`, `history` und pro Stack `runningRelease`. Das ältere `list`- und `show`-JSON behält `deployedOn` aus Kompatibilitätsgründen bei und kennzeichnet dessen Bedeutung mit `deploymentEvidence: "audit-history"`.

Wenn Startnachweise fehlen oder sich eine Installation möglicherweise geändert hat, verwenden Sie **Inspect installed files** in der Deployment-state-Zeile des Stacks oder `--inspect-installed` in der CLI. Dies ist eine explizite, schreibgeschützte Operation, die Viewern zur Verfügung steht; sie läuft niemals während des Status-Pollings und startet Anwendungen niemals neu. Der Node bindet seinen Lesevorgang an frische Owner-Beobachtungen des Prozesses, der Startzeit und des Einstiegspunkts und hasht anschließend vorgehaltene Archive sowie das aktuelle Bootstrap. Der Controller gleicht SHA-256 **und Byteanzahl** des Archivs mit jedem passenden Projektmanifest ab.

Das Ergebnis trennt ein vorgehaltenes Basis-Release von installierten Modifikationen. Ein geändertes Bootstrap oder ein abweichend gemeldeter Framework-Build gilt als **modified**. Wiederverwendete Artefakte können zu mehreren Releases passen: Alle Kandidaten bleiben als mehrdeutig sichtbar. Ein übereinstimmendes Bootstrap ist nur eine teilweise Installationsprüfung; andere Dateien und der geladene Arbeitsspeicher wurden damit nicht nachgewiesen. Festplattenbeobachtungen erzeugen niemals Launch Receipts. Fehlende Archive, nicht unterstützte Node-Backends, nicht verfügbare Build-Stempel, Katalogfehler und Änderungen während der Inspektion bleiben explizit sichtbar, statt zu einem falschen Treffer zu werden. JSON fügt eine separate `installed`-Sammlung hinzu, ohne `runningRelease` zu verändern; Modifikationen, Mehrdeutigkeit oder eine unvollständige Inspektion liefern ebenfalls Exit-Code `2`.

Die Inspektion ist begrenzt: ein Scan pro Node, höchstens 32 Anwendungs-Handles, acht Archive pro Installation, 512 MiB pro Archiv und 2 GiB Archiveingabe pro Node. Archiv-Subprozesse haben ein Zeitlimit von zehn Sekunden und eine begrenzte Ausgabe; die Festplattenarbeit des Nodes hat ein Zeitlimit von 45 Sekunden. Ein Stack inspiziert höchstens 16 Nodes mit vier gleichzeitigen Anfragen und meldet alle Nodes, die aufgrund des Zeitbudgets ausgeschlossen wurden. Größere Installationen oder fehlende Quellen erfordern eine separate Integritätsuntersuchung. Vom Viewer werden keine Dateipfade, Umgebungsvariablen oder Archivinhalte akzeptiert.

Das neutrale Label **History: test** bedeutet ein aufgezeichnetes Deployment. **Git: publication recorded** bedeutet, dass das Manifest ein positives Ergebnis der Quellcode-Veröffentlichung aufgezeichnet hat. **Git: unpublished source** bedeutet, dass es ein negatives Ergebnis aufgezeichnet hat, einschließlich einer explizit lokalen Quelle. **Git: unverified** bedeutet, dass der Builder die Veröffentlichung nicht feststellen konnte. Diese Labels beschreiben Quellcode-Nachweise, nicht die Ausführung auf Localhost, den Upload-Status im Artefaktspeicher oder die aktuelle Verfügbarkeit eines Git-Servers.

Neue Builds fragen die aktuellen Branches und Tags des deklarierten Origins ab. Gecachte Remote-Refs allein können eine Veröffentlichung nicht belegen. Ältere Manifeste behalten die schwächere Remote-Tracking-Beobachtung ihres Builders bei; ein Upgrade der Console stärkt oder überschreibt diese Belege nicht. Bauen Sie neu, um die neue Beobachtung zu erhalten. Die bestehende Stack-Policy `requireOnRemote` wertet weiterhin das aufgezeichnete Ergebnis aus, sodass ein Upgrade fixierte Releases oder ein Rollback nicht stillschweigend ungültig macht.

Importierte Konfigurationen behalten ihren Runtime-Namespace. Der Deployment-Status verknüpft diesen Namespace mit dem kanonischen Projekt/Stack und wählt den neuesten Eintrag. Widersprüchliche Einträge oder ungültige Zeitstempel bleiben explizite Unsicherheit; eine zusätzliche Projektregistrierung ist nicht erforderlich.

Der browserfähige Einstiegspunkt `@omnitron-dev/omnitron/release-reading` exportiert `readReleaseDeploymentState`, `stackDeploymentHistory` und `readSourcePublication` für andere Clients. Er setzt die bestehenden Stack- und Audit-APIs zusammen, ohne etwas zu provisionieren, zu starten, zu stoppen oder zu deployen.

## Abhängigkeitsidentität {#dependency-identity}

Führen Sie für die lokale SDK-Entwicklung `omnitron sdk init` aus, um den verwalteten pnpm-Hook zu installieren oder zu aktualisieren. Relative `file:`- und `link:`-Overrides werden im Entwicklungsprofil aus dem Consumer-Workspace aufgelöst, einschließlich transitiver Abhängigkeiten. Verwenden Sie `omnitron sdk registry` für veröffentlichte Pakete oder `omnitron sdk vendored` für eingecheckte Archive.

Das lokale Bundle enthält Workspace-Pakete und lokale `file:`-Archiv-Overrides. Es fragt pnpm nach den effektiven Overrides, validiert den Paketnamen jedes Archivs und zeichnet dessen Version und SHA-256 in `BUNDLE.json` auf. Das Ziel installiert genau dieselben Bytes. Ein fehlendes Archiv oder ein Archiv außerhalb seines Quell-Workspaces lässt den Build fehlschlagen, anstatt stillschweigend das veröffentlichte Paket auszuwählen. Die Kopie wird vor Abschluss des Bundles erneut verifiziert; eine Änderung eines Archivs während des Packens lässt den Build fehlschlagen. Archivinhalte, Auflösungs-Konfiguration und Lockfiles fließen ebenfalls in den Anwendungs-Build-Cache ein, einschließlich Ersetzungen mit identischer Version.

Direkte Abhängigkeiten und optionale Abhängigkeiten verwenden dasselbe Override wie transitive Consumer. Registry-Versions-Overrides bleiben ebenfalls erhalten. Plattformspezifische Binärdateien werden auf dem Ziel installiert; ein macOS-`node_modules`-Baum wird niemals nach Linux kopiert. Aktualisieren Sie nach der Veröffentlichung einer Abhängigkeit auf npm deren Version und Lockfile, entfernen Sie ihr lokales Archiv-Override und verifizieren Sie vor dem Deployment eine saubere Installation.

### Eine Abhängigkeit aus der Registry verifizieren {#promoting-a-dependency-from-npm}

Vergleichen Sie bei einem koordinierten Xec- oder Kysera-Release jede exakte Version mit dem gespeicherten SHA-512 des Publishers. Ein akzeptierter Upload, ein Distributions-Tag und ein herunterladbarer Tarball können zu unterschiedlichen Zeiten sichtbar werden. Laden Sie nach Paketname und exakter Version aus einem frischen Cache herunter, um denselben Index wie bei einer Installation zu prüfen. Wenn dieser Lesevorgang `ETARGET` zurückgibt, nachdem npm den Upload akzeptiert hat, bewahren Sie den ursprünglichen Beleg auf und wiederholen Sie den Lesevorgang, während sich der Registry-Index aktualisiert.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.10'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Vergleichen Sie den SHA-512 der heruntergeladenen Bytes sowohl mit der Registry-Integrität als auch mit dem Vorbereitungsbeleg. Sobald das gesamte Paketbündel übereinstimmt, aktualisieren Sie die Manifeste und das Lockfile gemeinsam. Halten Sie jede Ausnahme für das Mindestveröffentlichungsalter (Minimum-Release-Age) auf eine exakte, verifizierte Paketversion beschränkt. Führen Sie zwei Builds aus getrennten sauberen Checkouts mit derselben Node-Programmdatei, pnpm-Version und demselben Ziel aus. Vergleichen Sie die Runtime, Anwendungsarchive und statischen Assets und testen Sie anschließend die Zulassung der resultierenden Archive gegen die Ziel-Runtime. Live-Release-Registrierungen verweisen weiterhin auf ihre ursprünglichen Digests.

### Eine Remote-Übertragung verfolgen {#following-a-remote-transfer}

Öffnen Sie **Deployments** im Projekt-Workspace oder führen Sie `omnitron --json stack progress <project> [stack]` aus. Jeder Start eines Remote-Stacks weist der Provisionierung und Auslieferung über seine Nodes hinweg eine Operations-ID zu. Klappen Sie **Transfer details** auf, um diese ID, den Zeitstempel oder das ausgewählte Release zu kopieren. Zwei Stacks, die sich einen Host und einen Anwendungsnamen teilen, haben getrennte Beobachtungen. Der neueste Bericht für jeden Stack, Node und jede Anwendung wird im Speicher des Controllers gehalten. Ein früherer Controller kann Berichte ohne Workspace-Identität liefern. Die Console hält diese hinter einem expliziten Steuerelement. Verwenden Sie **Audit** für aufgezeichnete Starts und **Releases** für Nachweise darüber, welches Artefakt ein Prozess geladen hat.

## Verlinkte Quellcode-Checkouts validieren {#validate-linked-source-checkouts}

Entwicklungsanwendungen können sich einen benachbarten Omnitron-Checkout teilen. Der Release-Builder reproduziert dieses relative Layout mit sauberen Klonen fixierter Commits. Anwendungs-Tooling kann dieselbe Validierung über den reinen Node-Einstiegspunkt `@omnitron-dev/omnitron/source-layout` nutzen:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Der Planer lehnt mehrere externe Quellwurzeln, Ziele außerhalb des Workspaces und Layouts ab, die aus dem isolierten Build-Verzeichnis ausbrechen. Das Tooling muss außerdem prüfen, ob die installierten Links und Paketmanifeste existieren. Veröffentlichte Abhängigkeiten benötigen kein Sibling-Checkout-Layout. Ersetzen Sie diese Validierung nicht durch eine zulässige Anzahl von Links: Das Hinzufügen eines Framework-Moduls ändert nichts daran, ob ein Layout reproduzierbar ist.

## Das bereitgestellte System verifizieren {#verify-the-deployed-system}

Eine Attestierung protokolliert, was Probes für ein Release auf einem benannten Stack gemessen haben.
Ein erfolgreicher Build allein belegt noch nicht, dass die bereitgestellte Anwendung funktioniert.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` stellt die eigenen Probes des Releases auf dem Node des Stacks bereit und führt sie
unter dessen Deployment-Lease aus. Das Projekt liefert die Implementierung seiner Probes selbst.
Der Daemon zeichnet die Ergebnisse sowie die Herkunft der Probe-Quellen auf.

Um stattdessen ein bereits erfasstes Ergebnis einzureichen:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Verwenden Sie genau einen Eingabemodus: `--on-node` oder `--from`. Der Daemon prüft die Aktualität
der Attestierung anhand der Deployment-Historie. Ein aufgezeichneter Probe-Fehlschlag bleibt ein
Fehlschlag; durch das Speichern wird das Ergebnis nicht zu einem bestandenen Gate.

## Ein Release zwischen Maschinen verschieben {#move-a-release-between-machines}

Konfigurieren Sie `releaseStore` in der Daemon-Konfiguration und bewahren Sie die zugehörigen Zugangsdaten
im Vault auf. Die Übertragungsbefehle nutzen den Artifact Store:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Ein Pull prüft das empfangene Release, bevor es lokal verfügbar gemacht wird.
`--root <dir>` ändert das lokale Release-Stammverzeichnis. `push --repair` schreibt Objekte neu,
wenn ein Store als beschädigt erkannt wurde; dies ist ein expliziter Reparaturvorgang.

### Privates S3 auf einem Build-Node {#private-s3-on-a-build-node}

Ein einzelner S3-Bucket kann Builder auf verschiedenen Maschinen bedienen. Verwenden Sie dessen HTTPS-Endpunkt, wenn die Builder ihn direkt erreichen können. Bei einem an Loopback gebundenen MinIO-Dienst konfigurieren Sie den Builder auf dem Storage-Host mit seinem lokalen Endpunkt. Auf anderen Buildern fügen Sie in der Daemon-Konfiguration eine SSH-Route zu demselben Bucket hinzu. Omnitron öffnet mithilfe von Xec für jede Übertragung einen privaten Forwarding-Socket. CLI, Build-Jobs und Console verwenden dieselbe Konfiguration.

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

Das SSH-Servicekonto benötigt lediglich lokales Forwarding auf die angegebene numerische Loopback-Adresse und den Port. Beschränken Sie dessen Schlüssel auf dieses Ziel. Lassen Sie Shell-Sitzungen, Agent-Forwarding, PTYs und Remote-Forwarding deaktiviert. Ein verschlüsselter privater Schlüssel kann in `ssh.passphrase` einen Vault-Eintrag angeben. Überprüfen Sie vor dem Aktivieren der Route den SSH-Server-Fingerprint über die Node-Registrierung oder einen anderen vertrauenswürdigen Kanal. Der S3-Schlüssel steuert den Zugriff unabhängig davon. Beschränken Sie schreibende Zugriffe auf die Objekte des jeweiligen Projekts und gewähren Sie lesenden Clients nur den Zugriff, der zum Abrufen verifizierter Releases erforderlich ist.

Führen Sie `omnitron release preflight` aus oder öffnen Sie **Releases → Build a release**, um das konfigurierte Ziel anzuzeigen. Diese Prüfung liest die Konfiguration aus. Bestätigen Sie die tatsächliche Zustellung, indem Sie ein geprüftes Release veröffentlichen, es auf einem anderen Host per Pull abrufen und die Index-SHA-256-Prüfsumme vergleichen. Eine geschlossene SSH-Route bricht die Übertragung ab. Durch Wiederholen des Vorgangs wird der S3-Index geprüft. Loopback-Endpunkte auf verschiedenen Maschinen sprechen getrennte Dienste an, sofern die Route nicht konfiguriert ist. Aktualisieren Sie alle beteiligten Clients, bevor Sie die optionale SSH-Konfiguration einführen oder Format-2-Indizes in einen gemeinsamen Bucket schreiben.

Stellen Sie für einen gemeinsam genutzten Store unabhängige Schreib-Zugangsdaten für das Präfix jedes Projekts sowie schreibgeschützte Zugangsdaten für dessen Konsumenten aus. Gewähren Sie Schreibern bedingtes PUT und GET auf ihre Projektobjekte. Belassen Sie die administrative Identität auf dem Storage-Host. Validieren Sie den Zugriff mit einem synthetischen Release, bevor Sie ein Produktivprofil zuweisen. Ein lesender Client muss beim Schreiben scheitern, ein Builder darf nicht in das Präfix eines anderen Projekts schreiben können, und ein anonymes GET auf einen bekannten Index muss fehlschlagen. Vergleichen Sie den tatsächlichen Index-Digest und die Archiv-Bytes nach einem Pull auf jedem beteiligten Host sowie nach einer unterbrochenen Übertragung.

Ein reines Forwarding-OpenSSH-Konto kann `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` und `MaxSessions 0` verwenden. Deaktivieren Sie für dieses Konto Unix-Socket- und Reverse-Forwarding, Agent-Forwarding, X11 sowie die Zuweisung von PTYs. Stellen Sie pro Node einen eigenen Schlüssel aus und machen Sie die autorisierten öffentlichen Schlüssel für das Konto lesbar. Überprüfen Sie die wirksame `sshd -T -C`-Richtlinie und testen Sie ein erlaubtes sowie ein abgelehntes Ziel. Bewahren Sie SSH-Zugangsdaten und S3-Zugangsdaten in den jeweiligen Node-Vaults auf.

Prüfen Sie sowohl die Sicherheitsunterstützung des S3-Servers als auch dessen Kompatibilität mit bedingten Schreibvorgängen (Conditional Writes). Das archivierte MinIO-Community-Image vom September 2025 akzeptiert unter den im Sicherheitshinweis des Anbieters dokumentierten Bedingungen gefälschte Schreibvorgänge mit unsigniertem Trailer. Ein isolierter Bucket und ein privates Netzwerk verifizieren keine Request-Signatur. [MinIO-Sicherheitshinweis](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Wiederherstellbare Artefakte aufbewahren {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Ohne `--yes` meldet prune, was entfernt werden würde. Ein ausgeführtes Bereinigen schützt
Releases, die in den neuesten Deployment-Einträgen genannt sind. Wenn diese Historie nicht verfügbar ist
oder ein aufgezeichnetes Release keine Identität besitzt, verweigert das normale Bereinigen die Ausführung. Dieser
Schutz attestiert nicht die aktuelle Prozessidentität; bewahren Sie Wiederherstellungsartefakte
explizit auf und untersuchen Sie Out-of-Band-Deployments vor dem Löschen.

Das Aufbewahren eines Artefakts ist nur ein Teil der Wiederherstellung. Eine frühere Anwendung
muss weiterhin mit dem aktuellen Schema kompatibel sein. Siehe
[Produktionsreife](../deployment/production-readiness.md).

## Integration von Projekt-Tools {#project-tool-integration}

Anwendungsspezifische Probes und Konto-Tools gehören in das Anwendungs-Repository.
Omnitron stellt Node-Transport, Deployment-Koordination und Container-Adressen bereit.

Die Container-Umgebung verwendet `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` und `<PROJECT>_GATEWAY_CONTAINER`. Der Namensraum
leitet sich vom registrierten Projektnamen ab, in Großbuchstaben umgewandelt und mit Unterstrichen
anstelle von Satzzeichen. Die Werte nutzen das tatsächliche Container-Präfix des Stacks. Ein Projekt
namens `sample` erhält daher `SAMPLE_PG_CONTAINER`, selbst wenn seine
Container ein benutzerdefiniertes Präfix verwenden.

Dieser Vertrag ermöglicht es einer privaten Anwendung, als Integrationstestumgebung zu dienen,
ohne dass ihre Identität Teil des Frameworks wird.

Operator-seitige TypeScript-Tools können `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` und
`StackInfrastructureManager` aus `@omnitron-dev/omnitron/operations` importieren.
Dies ist ein Server-/CLI-Einstiegspunkt: Halten Sie ihn aus Browser-Bundles fern und lassen Sie den
Daemon die Transport-Zugangsdaten in seinem Vault aufbewahren. Die regulären CLI- und Console-Pipelines
bleiben die Schnittstelle zum Ausführen und Nachverfolgen von Deployments.

### Deployment-Beleg verifizieren {#deployment-target}

Eine Pipeline kann nach dem Bereitstellen eines Builds erfolgreich enden. Um festzustellen, ob sie
auch die vorgesehene Anwendung aktiviert hat, prüfen Sie das gespeicherte Ziel und den
Ausführungsbeleg getrennt. Die Hilfsfunktionen in
`@omnitron-dev/omnitron/deployment-target` beantworten drei Fragen.

| Frage | Prüfung |
| --- | --- |
| Ist dies die vorgesehene Route? | `registeredDeploymentTarget` liest `OMNITRON_DEPLOYMENT_TARGET` aus einem einzelnen, bedingungslosen Xec-Schritt ohne Wiederholungen oder Abhängigkeiten. Das Ziel bindet Projekt, Stack, Node-ID, Operator-Commit, Revision und Artefakt-Digest. Der Node muss zum Schritt passen. |
| War dies die geprüfte Anfrage? | `matchesDeploymentRequest` vergleicht die Run- und Pipeline-IDs, die erwartete Definitionsrevision, das Ziel und den optionalen Review-Digest. Ein parametrisierter Run kann sich nicht qualifizieren. |
| Wurde eine Aktivierung gemeldet? | `deploymentConfirmed` erfordert den Erfolg des Runs und des einzelnen Xec-Schritts, den Exit-Code null sowie eine abschließende JSON-Zeile, die ausschließlich `status: "confirmed"` und das passende `deployment` enthält. |

Verwenden Sie `checkedDeploymentCatalog` für die ersten beiden Ergebnisse einer bereichsbezogenen (scoped) Erkennung.
Dadurch werden nicht zugehörige Zeilen älterer Controller abgelehnt, die den Scope ignorieren.
Eine gespeicherte Route gewährt keine Autorisierung. Für den aktuellen Prozessstatus folgen Sie
dem Abschnitt [das laufende Release](#understand-what-is-built-and-what-is-running).

## Befehlsreferenz {#command-reference}

| Befehl | Zweck |
| --- | --- |
| `omnitron release build <project>` | Angepinnte Projekt- und Runtime-Commits bauen |
| `omnitron release list` | Controller-Artefakte und aufgezeichnete Deployment-Historie auflisten |
| `omnitron release status <project>` | Stack-Platzierung, Prozessstatus und separate Deployment-Historie beobachten |
| `omnitron release show <id>` | Commits, Gates und Artefakte inspizieren |
| `omnitron release attest <id>` | Probe-Ergebnisse für einen Stack aufzeichnen |
| `omnitron release push <id>` | In den konfigurierten Artifact Store hochladen |
| `omnitron release pull <id>` | Ein gespeichertes Release abrufen und verifizieren |
| `omnitron release prune` | Aufbewahrungsbereinigung in der Vorschau anzeigen oder anwenden |

Verwenden Sie `--help` bei einem Befehl, um dessen vollständigen Optionsumfang anzuzeigen.

## Vorbereiten, ohne das laufende Release zu beschädigen {#prepare-without-damaging-the-running-release}

Die Remote-Anwendungsinstallation verwendet ein separates Verzeichnis, das über Paketversion und Artefakt-Digest identifiziert wird. Eine erneute Installation einer Paketversion löscht das aktuell ausgeführte Verzeichnis nicht. Eine fehlgeschlagene Übertragung, Archivvalidierung oder Zielprüfung lässt bestehende Anwendungsdateien unverändert. Geprüfte Releases installieren bei Ankunft niemals Pakete. Der explizite Legacy-Entwicklungs-Bundle-Pfad verfügt über separate Installations- und Engine-Prüfungen; er dient nicht als Fallback für ein abgelehntes geprüftes Release.

Die Installationsquittung protokolliert das unveränderte Anwendungs-SDK und die Nutzdaten, die Producer- und Consumer-Identitäten, das exakte Ausführungsziel sowie die physische Owner-Bindung. Die Wiederverwendung der Quittung eines anderen Owners wird selbst dann abgelehnt, wenn die SDK-Bytes übereinstimmen. Bei der Vorbereitung wird kein Anwendungsmodul ausgewertet. Ein installierter Eintrag muss seine Quittungsprüfung vor der Bootstrap-Introspektion oder Skriptausführung bestehen; eine fehlende oder veränderte Quittung kann ihn nicht stillschweigend in eine Entwicklungs-App umwandeln.

Auf jedem Node müssen alle ausgewählten Artefakte erfolgreich installiert und migriert werden, bevor neue Boot-Definitionen veröffentlicht werden. Schlägt eine Vorbereitung fehl, wird kein Kandidat auf diesem Node aktiviert. Frühere erfolgreiche Migrationen wurden möglicherweise bereits festgeschrieben: Dies ist keine Transaktion über mehrere Anwendungsdatenbanken hinweg. Verwenden Sie abwärtskompatible Schemaänderungen und verifizierte Datenbank-Backups.

Die Veröffentlichung behält Definitionen von Anwendungen außerhalb des ausgewählten Deployments bei, aktualisiert die Release-Pfade des expliziten Host-Upgrade-Vertrags unter Beibehaltung seiner Hooks und schreibt private Boot-Dateien über eine atomare Dateiersetzung. Ein privater Registrierungs-Snapshot auf dem Node unterstützt die Wiederherstellung der vorherigen Konfiguration nach einer fehlgeschlagenen Veröffentlichung oder Registrierung. Eine Mehrdatei-Veröffentlichung kann unterbrochen werden; der Host-Upgrade-Preflight lehnt eine inkonsistente Konfiguration ab. Die Wiederherstellung der Konfiguration beweist für sich allein nicht, dass laufende Prozesse zurückgerollt wurden; prüfen Sie den Anwendungszustand und das Deployment-Ergebnis.

### Vorauslaufend zum aktiven Checkout bauen {#published-source}

Angenommen, ein sauberer registrierter Checkout muss auf Revision A bleiben, während sein veröffentlichter Branch bereits für Revision B bereit ist. Hinterlegen Sie für einen `xec update stack-auto`-Vorgang ein `publishedSource`-Objekt unter `builder` in einer separaten privaten Policy. Es nimmt genau drei Felder entgegen.

| Feld | Erforderlicher Nachweis |
| --- | --- |
| `localCommit` | Vollständiger SHA von A. Der ausgecheckte Branch, seine lokale Branch-Ref und HEAD müssen übereinstimmen. |
| `commit` | Vollständiger SHA von B, einem anderen von A abstammenden Commit. Die lokale Remote-Tracking-Ref und der vom Remote angekündigte Branch müssen beide auf B verweisen. |
| `remoteSha256` | Kleingeschriebener SHA-256 der genehmigten Fetch-URL ohne abschließenden Zeilenumbruch. Das Remote muss über eine Fetch-URL und eine identische Push-URL verfügen. |

Der Issuer erstellt einen sauberen Snapshot aus der verifizierten Tracking-Ref und lässt den registrierten Checkout samt seinen Abhängigkeiten unangetastet. Eine Änderung an einer der Revisionen oder am Remote vor dem Versand blockiert das Update. Behalten Sie dieselbe Policy für Review, Vorbereitung, Aktivierung und Abgleich nach einer verlorenen Antwort bei. Eine spätere Branch-Änderung kann Ihnen nicht verraten, ob ein versendeter Vorgang ausgeführt wurde. Prüfen Sie dessen Quittung, bevor Sie eine weitere Entscheidung treffen.

Dieser Modus schließt `--watch` aus. Lassen Sie `publishedSource` weg, um dem lokalen Branch zu folgen. Prüfen Sie bei einem Backend-Handoff etwaige
[Quittungen historischer Mounts](./backend-handoff.md#historical-mounts) gesondert.

### Selektive Tests, Issuer-Builds und Offline-Bundles {#selective-tests-and-issuer-builds}

- **Vorschau und Ausführung selektiver Tests:** Zeigen Sie vor dem Start eines Builds eine Vorschau der Test-Gates an, die bei einer gepinnten Revision ausgeführt würden:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (die Übergabe des zurückgegebenen `--test-scope <digest>` bindet den Build exakt an diese Auswahl; beachten Sie, dass flache Klone ohne `--test-base`-Historie keine betroffene Menge nachweisen können). Projekte, die selektive Gates implementieren, stellen `scripts/gates.mjs --only=...` bereit. Stacks, die Producer-Artefakte importieren, können zudem `release.requiredProducerGates` in `StackReleaseRequirements` erzwingen.
- **Issuer-Builds und Offline-Registry-Bundles:** Delegieren Sie den Release-Build mit `omnitron release build ... --issuer <node-id> --run-id <uuid>` an einen registrierten Issuer-Node (oder prüfen Sie den Build-Plan mit `omnitron release plan-build ... --capture-for --workflow --issuer ...`). Stellen Sie für Linux-x64-Issuer-Builds ohne Live-Registry-Zugriff über `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` einen verifizierten Offline-Mirror bereit.
- **Offline-Web-Subtree- und native `sourceStamp`-Verifizierung:**
  `inspectReleaseArtifact` verifiziert sowohl `subtree: { directory, manifestSha256, artifactSha256 }` für statische Web-Builds als auch `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }` (`outputsSha256`) für native Artefakte.
- **Übernahme eines gevendorten SDKs und Rollback-Vorbereitung:** Vendorn Sie eine saubere Omnitron-Revision mit `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` und übernehmen Sie diese über `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`. Bevor Sie einen Consumer-Stack auf ein neues Registry-SDK-Release umstellen, bereiten Sie dessen Rollback-Snapshot mit `omnitron sdk registry --prepare <candidate> --previous <checkout> --check` vor.

### Unveränderliche Pools für statische Assets {#immutable-static-asset-pools}

Um `ChunkLoadError`-Fehler zu vermeiden, wenn Benutzer Tabs über Frontend-Deployments hinweg geöffnet halten, bewahren Sie frühere gehashte Assets im unveränderlichen Asset-Pool des Hosts unter `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` auf:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json
```

Jede Anfrage deklariert den `(project, stack, app)`-Owner sowie ein vollständiges Verzeichnis-SHA-256-Manifest. Die Veröffentlichung lehnt URL-Kollisionen mit abweichenden Bytes ab, schreibt ein dauerhaftes ausstehendes Manifest für die Crash-Recovery fort und liefert bei fehlenden Assets echte `404`-Antworten mit `Cache-Control: no-store` aus (niemals ein SPA-HTML-Fallback). Serverseitige Deployment-Skripte können `RemoteDeployer.carryPreviousBuildForward` (Owner-bezogen), `immutableAssetsRoot(owner)` und `publishLocalAssets` aus `@omnitron-dev/omnitron/operations` verwenden.

### Ein Gateway bereitlegen, während die alte Website Traffic bedient {#prepare-gateway}

Fordern Sie bei einem direkten Gateway das Staging während der **ersten** Files-Auslieferung an. Halten Sie von einem gebauten Controller-Checkout mit einer geprüften Anwendungs-Policy aus bei der Vorbereitung an, um das Ergebnis vor dem Umschalten zu inspizieren.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Die Vorbereitung verifiziert den Kandidaten-Verzeichnisbaum, während die ursprüngliche Website live bleibt. Eine bestehende Vorbereitung behält ihre ursprünglichen Eingaben bei. Bei der Aktivierung prüft der `preserve`-Übergang die laufende Infrastruktur sowie die geprüften Quell- und Zielbäume. Eine Rückkehr prüft zusätzlich die ausgewählte Generation.

Wenn das Release ein bestehendes OpenResty-Modul ändert, müssen beide Peers `--stage-gateway-lua` unterstützen. Geben Sie es bei der ersten Vorbereitung zusammen mit `--stage-direct-gateway` an. Im gemounteten Baum darf sich nur eine reguläre `lua/<name>.lua`-Datei mit dem Modus `0644` ändern. Das Verzeichnis muss im selben Gateway-Container schreibgeschützt gemountet bleiben.

Während des beibehaltenen Stopps verifiziert der Empfänger die gemounteten Bytes, testet die Konfiguration und erlaubt nach erfolgreicher Validierung genau einen Reload. Dabei müssen stabile Ersatz-Worker unter demselben Master beobachtet werden. Fehlt eine Antwort oder weichen Worker ab, behalten Sie beide Builds, den Stopp-Datensatz und das Empfänger-Journal. Gleichen Sie den Vorgang ab, bevor Sie eine weitere Aktion ausführen. Wiederholen Sie den Reload nicht.

Wird ein direkter Gateway-Upload vor der Veröffentlichung abgelehnt, beendet sich die empfangende CLI mit `GATEWAY_UPLOAD_REFUSED` und bewahrt das Empfänger-Journal auf, ohne den Live-Selektor oder laufende Anwendungen zu verändern. Sowohl der Controller als auch die empfangende CLI können einen einzelnen rein statischen Wiederholungsversuch prüfen:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Lassen Sie `--stage-direct-gateway` und `--stage-gateway-lua` bei Prüfung und Wiederholungsversuch weg; Xec stellt die ursprünglichen Staging-Eingaben aus dem Vorbereitungs-Journal wieder her. Die Prüfung verifiziert die ursprüngliche Anfrage, beide installierten Anwendungsbäume auf dem Empfänger, den Live-Selektor sowie den Ablehnungsnachweis (Protokoll 1 prüft den einzelnen unberührten abgelehnten Upload hinsichtlich Archivgröße und SHA-256; Protokoll 2 verifiziert das typisierte Ablehnungssiegel). Beim Wiederholungsversuch wird ausschließlich der statische Verzeichnisbaum bereitgestellt, ohne Anwendungen neu zu installieren, den Selektor umzuschalten oder das Gateway neu zu laden.

Für einen lokalen Working-Tree-Stack mit erhaltenen Containern siehe
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway), um eine lokale `lua/*.lua`-Änderung anhand von Git-Commits und live gemounteten Dateien zu prüfen und zu attestieren. Prüfen Sie nach einem Kaltstart auf einem deaktivierten lokalen Stack ohne aktiven Infrastruktur-Monitor zunächst die erhaltenen Container mit `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (was `coldGateway: true` markiert und ein explizites `--review <digest>` erfordert, um `retainedGatewaySha256` aufzuzeichnen), und führen Sie anschließend `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>` aus. Die Bestätigung des kalten Gateways lässt Anwendungen gestoppt (`savedStart: null`, `launch: "separate-review-required"`) und autorisiert weder einen Start noch ein SDK-Update, ein Backup oder eine Datenbankmigration.

`omnitron fleet publish-assets` bewahrt unveränderliche öffentliche Assets gesondert auf. Wählen Sie eine Node-ID oder `--local` und übergeben Sie `--request` mit dem Owner sowie gepinnten Quellinventaren. Die Quittung weist hinzugefügte und wiederverwendete Dateien aus. So bleiben alte gehashte Chunks für Browser über eine Umschaltung hinweg verfügbar.

Das Deployment-Protokoll nutzt versteckte Empfängerbefehle, die unter dem registrierten Dienstkonto mit privaten `0600`-Archivdeskriptoren (`O_CREAT|O_EXCL|O_NOFOLLOW`, 512-MiB-Limit) und Deskriptor-Identitätsprüfungen vor der Veröffentlichung ausgeführt werden: `omnitron fleet verify-published` verifiziert beide installierten Anwendungsbäume sowie den Owner-Nachweis, `omnitron fleet probe-static` prüft das Dienstkonto und das private Lock-Verzeichnis, `omnitron fleet receive-static` streamt und validiert das Archiv über stdin, `omnitron fleet review-static` inspiziert Ablehnungsnachweise schreibgeschützt, `omnitron fleet select-static` prüft oder schaltet den direkten Selektor um und `omnitron fleet gateway-operation` verarbeitet eine genehmigte Veröffentlichung. Führen Sie den geprüften Deployment-Workflow aus, statt diese Worker manuell aufzurufen. Siehe die
[Host-Upgrade-Anleitung](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-UPGRADES.md).

Für additive PostgreSQL-Migrationen, die das Bereitlegen eines kompatiblen Same-SDK-Rückkehr-Releases (`xec recovery-handlers`), die Verifizierung historischer Registry-Migrationsprogramme (`reviewRegistryCliRelease`) und die Koordinierung eines registrierten PostgreSQL-Data-Owners (`xec migrate-release`) erfordern, siehe
[Geprüfte additive PostgreSQL-Migrationen](./migrations.md#reviewed-additive-postgres-migrations).

### Den nächsten Daemon-Start verifizieren {#verify-daemon-startup}

Vor einem kontrollierten Daemon-Upgrade vergleicht Omnitron das aktive Serving-Inventar mit der Konfiguration, die ein neu gestarteter Daemon von der Festplatte laden würde. Fehlende Anwendungen oder veraltete Release-Pfade lassen den Preflight fehlschlagen, bevor der Daemon gestoppt wird. Das tatsächliche Node-Executable eines geforkten Daemons wird erfasst und für den kontrollierten Neustart wiederverwendet, ohne den globalen Node-Link des Hosts zu verändern. Systemd-Upgrades bewahren die erfasste Runtime-Bindung der Unit. Anwendungsspezifische Health-Checks müssen nach der Wiederherstellung bestanden werden.

Neue Nodes ohne Runtime verwenden standardmäßig Node 22.23.4. Bestehende Runtimes werden durch ein Deployment nicht global ersetzt. Prüfen Sie die Engine-Kompatibilität der Anwendung und verwenden Sie eine explizit abgegrenzte Runtime- oder Supervisor-Konfiguration, wenn Sie einen Host aktualisieren, auf dem weitere Software läuft.
