---
id: "de/omnitron/releases"
slug: "/de/docs/omnitron/releases"
title: "Releases und Verifizierung"
description: "Aus fixierten Projekt- und Runtime-Commits bauen, Artefakte verifizieren, auf einem Stack attestieren und einen Wiederherstellungspfad bewahren."
locale: "de"
canonicalId: "omnitron/releases"
canonicalSha256: "5f0f087436352d88"
---

# Releases und Verifizierung {#releases-and-verification}

`omnitron release` trennt den Build eines Artefakts von dessen Deployment. Ein Release protokolliert den **Projekt-Commit** und den **Omnitron-Commit**, die zum Bauen seiner Anwendungen verwendet wurden. Der Build läuft in sauberen Klonen und speichert seine Gates, Artefakte und sein Manifest.

## Lokale SDK-Entwicklung und Registry-Deployments {#local-sdk-development-and-registry-deployments}

[Konfigurieren Sie die Registry](../getting-started/package-registry.md#project) für Ihren Workspace. Geben Sie dem Build-Runner einen separaten Lesezugriff. Vergewissern Sie sich vor dem Erstellen eines Releases, dass die fixierten Versionen verfügbar sind.

Committen Sie exakte Plattformversionen in Ihrem pnpm-Katalog und das resultierende Registry-Lockfile. Bei einem lokalen Framework-Checkout bereitet `omnitron sdk init` einen kleinen pnpm-Hook für das Consumer-Repository vor. Committen Sie diesen Hook und das aktualisierte Lockfile. Stoppen Sie Anwendungen im Arbeitsverzeichnis, bevor Sie deren installierte Abhängigkeiten wechseln. Aus dem Consumer-Workspace heraus:

```sh
omnitron sdk dev /work/framework --stack dev
```

Der Befehl baut die ausgewählten Pakete und verifiziert deren physische Auflösung über alle Workspace-Importer hinweg. Ein privates Profil unter `.omnitron/dev-sdk` stellt normalen Installationen, Testbefehlen und IDEs die lokalen Overrides und das pnpm-Lock zur Verfügung. Lassen Sie den Befehl laufen, während Sie die Plattform bearbeiten. Er überwacht Quellcode-Änderungen, wartet auf erfolgreiche Builds und aktualisiert anschließend betroffene laufende Anwendungen, deren Watch-Policy im benannten lokalen Stack aktiviert ist. Ein Vite-Frontend kann die gebauten Module der ausgewählten Pakete über seinen normalen HMR-Pfad ausliefern. Lassen Sie `--stack` weg, um das Neuladen von Anwendungen selbst zu steuern. Verwenden Sie `--no-watch`, um das Profil separat zu installieren. Fahren Sie mit `omnitron sdk dev --stack dev` fort. Die gespeicherte Auswahl bleibt erhalten, der Watcher ist jedoch ein Vordergrundprozess: Er endet, sobald der Befehl beendet wird.

Eine Änderung der Auswahl sichert zunächst die aktuelle Abhängigkeitsinstallation und die Build-Ausgaben in `OMNITRON_DEV_CACHE`. Diese Wiederherstellungskopie ist von Backups der Anwendungsdatenbank getrennt: Sie ermöglicht es `sdk recover`, die exakt vorherigen SDK-Bytes ohne erneuten Build oder eine erneute Abhängigkeitsauflösung wiederherzustellen. Legen Sie den Cache auf einem Entwicklungsvolume mit ausreichend Speicherplatz für die gemeldeten gesicherten Bytes ab. Auch ein expliziter einmaliger Rebuild oder ein geprüfter Start legt eine Wiederherstellungskopie an, wenn die Auswahl bereits aktiv ist. Ein Turbo-Cache-Treffer kann dennoch Dateien im Ausgabeverzeichnis ersetzen.

Ab Omnitron 0.4.13 nennt jede SDK-Fortschrittszeile die nächste Phase und gibt die Dauer der abgeschlossenen Phase zusammen mit der insgesamt verstrichenen Zeit an. Die Inventarisierung misst die ausgewählten Dateien. Die Sicherung kopiert sie und prüft die Kopien. Die Verifizierung prüft die Originaldateien erneut und speichert den Wiederherstellungsnachweis. Die gemeldete MiB-Angabe umfasst Abhängigkeiten und generierte Ausgaben.

Dateilesevorgänge, Eingabeprüfungen und unabhängige Kopiervorgänge laufen mit begrenzter Nebenläufigkeit ab. Der Nachweis erfasst Inhalte, Dateimodi und symbolische Links in deterministischer Reihenfolge. Schlägt das Kopieren fehl, beenden zunächst alle aktiven Schreibprozesse ihre Arbeit, bevor das private Staging-Verzeichnis entfernt wird. Die Wiederherstellung verweigert fremde Änderungen oder einen unterbrochenen Schreibvorgang, dessen Urheberschaft nicht festgestellt werden kann. Stoppen Sie Quell-Consumer vor der Wiederherstellung; ein Timeout ist kein Nachweis dafür, dass ein alter Schreibprozess beendet wurde.

Bestätigen Sie bei einem absichtlich gestoppten Stack im Arbeitsverzeichnis zunächst, dass beim letzten Stopp die Infrastruktur erhalten blieb. Holen Sie für diesen gestoppten Zustand eine neue Start-Prüfung (Review) ein und übergeben Sie deren Digest an den SDK-Watcher:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Der Watcher baut das SDK und fordert einen Start für diesen Stopp an. Die ersten bestätigten Anwendungsgenerationen begründen die SDK-Belege (Receipts). Geht die Antwort verloren, prüfen Sie den gemeldeten Zustand, bevor Sie es erneut versuchen. Anwendungen, die ihr eigenes HMR verwalten (`watch: false`), werden gesondert gemeldet. Fügen Sie `--no-watch` für einen einzelnen geprüften Start hinzu.

`omnitron --json sdk status` meldet den aktiven Ursprung und die Anzahl der verifizierten Importe. Fügen Sie `--stack dev` hinzu, um vorhandene Receipts gegen die aktuellen Generationen des Owners zu prüfen.
Nachdem Sie die Anwendungen gestoppt haben, die das Dev-SDK verwenden, wählen Sie den Befehl passend zur Distribution im Projekt-Lockfile.

| Projektdistribution | Rückkehr aus der Entwicklung | Verifizierung |
| --- | --- | --- |
| npm-Pakete | `omnitron sdk registry` | Installierte Versionen und SHA-512 stimmen mit dem eingefrorenen Registry-Lockfile überein. |
| Committete SDK-Archive | `omnitron sdk vendored` | Git-Blobs der Archive, Lockfile-Hashes, installierte Paketdateien und transitive Framework-Abhängigkeiten stimmen überein. |

Setzen Sie `omnitron.release.frameworkInput` im Root-Paketmanifest auf `"registry"` oder `"vendored"`, um diese Eingabe für Release-Builds vorzuschreiben. Geben Sie für ein Vendored-Release die vollständige Framework-Revision über `--omni-commit` sowie das Quell-Repository für die Reproduktion an. Der Builder prüft die Archive, bevor er das Projekt installiert. Verwenden Sie `omnitron sdk recover`, falls ein Distributionswechsel unterbrochen wurde.

## Ein Artefakt neu bauen {#rebuilding-an-artifact}

Ein gezielter Build löst dieselben Stack-Namen auf wie der Daemon. Er liest `omnitron.stacks.json` aus dem registrierten Verzeichnis im sauberen Checkout und wendet dann Deklarationen aus der Ecosystem-Datei an, die bei Namenskollisionen Vorrang haben. Artefaktauswahl, Datenbankmigrationsprogramme und statische Gateway-Dateien nutzen diese aufgelöste Zuordnung. Eine ungültige Stack-Datei bricht den Build ab.

Registrieren Sie das Verzeichnis, das die Ecosystem-Konfiguration enthält. Der Builder klont das gesamte Repository am ausgewählten Commit und liest diese Konfiguration von ihrem registrierten Pfad. Von dort ausgehend sucht er bis zum Repository-Stammverzeichnis nach der nächstgelegenen committeten `pnpm-lock.yaml`. Das Verzeichnis dieses Lockfiles ist für die Abhängigkeitsinstallation, Workspace-Builds und Gates zuständig. Eine verschachtelte Konfiguration kann das Monorepo-Lockfile mitbenutzen. Das Manifest hält ihren relativen Pfad in `project.directory` fest.

Deklarieren Sie `@omnitron-dev/titan` als Runtime-Abhängigkeit jeder Bootstrap-Anwendung. Während der Paketierung löst der Builder seinen öffentlichen Einstiegspunkt innerhalb des installierten Anwendungsgraphen auf. Eine Titan-Abhängigkeit, die nur von einem übergeordneten Workspace bereitgestellt wird, lässt diese Prüfung fehlschlagen, bevor ein Archiv geschrieben wird.

Bauen Sie aus sauberen Projekt- und Framework-Commits mit den eingecheckten Lockfiles und dem darin fixierten Paketmanager. Der Build-Zeitstempel in einem sauberen Framework-Paket entspricht der Commit-Zeit; das Release-Protokoll hält fest, wann der Build tatsächlich lief. Ein Quellcode-Export ohne Git-Metadaten kann `SOURCE_DATE_EPOCH` in ganzen Unix-Sekunden für den Build-Zeitstempel bereitstellen. Die CI vergleicht die SHA-256-Prüfsummen zweier unabhängig kompilierter und gepackter Archive und stellt sicher, dass eine Änderung von Dateiinhalten oder Ausführungsrechten den Hash verändert.

Identische Archiv-Hashes identifizieren ausgelieferte Bytes. Sie identifizieren für sich genommen keinen laufenden Prozess und beweisen auch nicht, dass für macOS gebaute native Abhängigkeiten unter Linux laufen. Nutzen Sie beim Prüfen eines Stacks den Startbeleg (Launch Receipt) und die Runtime des Zielsystems.

### Build-Speicher wählen {#choose-build-storage}

Der native Builder, der Release-Katalog, die Artefaktinspektion und die Bereinigung (Pruning) verwenden dasselbe `OMNITRON_RELEASES_DIR`. Ohne diese Variable liegen Releases unter `$OMNITRON_HOME/releases` (Standard: `~/.omnitron/releases`). Setzen Sie diese Variable sowohl in der Umgebung des Controllers als auch der CLI, um Quellcode-Checkouts, installierte Build-Abhängigkeiten, Protokolle und Artefakte auf einem dedizierten Datenträger abzulegen.

Erstellen Sie die Verzeichnisse zunächst auf einem eingehängten Build-Datenträger. Zum Beispiel:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Das Release-Verzeichnis muss absolut sein und bereits existieren. Ein nicht verfügbarer Datenträger lässt den Vorgang fehlschlagen; Omnitron legt keinen Ersatz-Mountpfad an und weicht nicht auf das Systemlaufwerk aus. Temporäre Build-Ausgaben verwenden ein eindeutiges privates Verzeichnis unter dem temporären Wurzelverzeichnis des Betriebssystems (`TMPDIR` unter macOS/Linux, `TEMP`/`TMP` unter Windows). Jeder Kindprozess erhält dieses private Verzeichnis; ein regulärer Abschluss, ein Fehler oder ein Abbruch entfernen es. Ein abrupter Abbruch des Build-Prozesses kann temporäre Daten zurücklassen. Halten Sie den Pfad des temporären Wurzelverzeichnisses kurz, wenn Tests Unix-Sockets anlegen. `--keep-source` behält Quellcode-Checkouts bei, jedoch keine temporären Dateien.

Die Speicherauswahl gehört zum Host. Umgebungsvariablen pro Build können diese Pfade nicht überschreiben. Eine Änderung des Verzeichnisses migriert keinen bestehenden Katalog: Bewahren Sie dessen Artefakte und Registrierungen und stimmen Sie jede Verlagerung mit aktiven Builds und Deployments ab. Ein laufender Controller muss dieselbe Einstellung über seine reguläre, geprüfte Aktivierung erhalten.

### Eine separate Arbeitskopie qualifizieren {#qualify-a-separate-working-copy}

Installieren Sie Abhängigkeiten in jedem Checkout mit dem vom Projekt fixierten Node-Ziel und der fixierten pnpm-Version. Behalten Sie `verifyDepsBeforeRun: error` bei. Ein Symlink auf das gesamte `node_modules`-Verzeichnis eines anderen Checkouts verwendet auch dessen Workspace-Zustand und Links weiter; übereinstimmende Lockfiles allein machen es nicht zur Installation dieses Checkouts. Teilen Sie stattdessen den [inhaltsadressierten Store](https://pnpm.io/symlinked-node-modules-structure) des Paketmanagers. Führen Sie auf einem frischen Checkout die deklarierten Prüfungen des Projekts wie gewohnt aus:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Verwenden Sie `--offline` für die Installation, wenn der Store bereits jedes benötigte Paket enthält. Ein fehlendes Paket gilt als nicht erfüllte Voraussetzung. Belassen Sie das Lockfile, die Archiv-Integritätsprüfungen und die zulässigen Build-Skripte unverändert. Das direkte Ausführen einer zugrunde liegenden Test-Binärdatei kann bei der Fehlerdiagnose helfen, beweist jedoch nicht, dass der reguläre Einstiegspunkt des Paketmanagers erfolgreich durchlaufen wurde. Native Abhängigkeiten müssen zum gewählten Node, Betriebssystem und zur Architektur passen.

Prüfungen der Arbeitskopie decken die Dateien ab, die während dieses Laufs vorhanden sind. Committen Sie für ein Release den gewünschten Quellcode und nutzen Sie den vorhandenen Builder. Er legt frische Klone an, installiert aus dem eingefrorenen Lockfile und protokolliert die deklarierten Gates und Artefakte. Geben Sie für als Vendored-Pakete abgelegte Framework-Archive deren vollständige Quell-Revision sowie ein lokales Repository an, das diese enthält; der Builder reproduziert und verifiziert deren Bytes. Die Reproduktion führt das deklarierte `pnpm run build` des Frameworks aus – einschließlich sämtlicher Hilfsschritte zur Generierung und Deklarationserstellung – bei deaktivierten Turbo-Cache-Lesezugriffen. Sie ersetzt dies nicht durch eine Teilliste von Tasks. Das Ergebnis muss mit der SHA-512-Prüfsumme jedes committeten Archivs übereinstimmen, bevor die Anwendungsinstallation oder Gates ausgeführt werden. Ein lokales Git-Repository ist eine unterstützte Quelle und erfordert keinen Push.

Aktuelle SDK-Paket-Builds lösen den Compiler über das Workspace-Lockfile auf. Halten Sie bei einem älteren SDK die von dieser Revision benötigten Build-Werkzeuge im `PATH` des isolierten Builders bereit. Wenn dessen Build-Skripte `npx` aufrufen, binden Sie die mit der fixierten Node.js-Distribution mitgelieferte npm-CLI mit ein. Führen Sie den deklarierten Build des Pakets im selben Image, mit demselben `PATH` und derselben Netzwerkrichtlinie aus, bevor Sie das vollständige Release qualifizieren. Der Beleg (Receipt) für den vollständigen Build identifiziert die resultierenden Artefakte.

Ein isoliertes Controller-Verzeichnis hält Qualifizierungsregistrierungen und -ausgaben aus der Registry eines laufenden Controllers heraus. Legen Sie für den Versuch ein frisches Verzeichnis an, lassen Sie dessen Daemon gestoppt und verwenden Sie dasselbe Verzeichnis für beide Befehle:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Registrieren Sie das Verzeichnis, das `omnitron.config.ts` enthält; dieses kann in einem Monorepo verschachtelt liegen. Deklarieren Sie Gates entweder über `omnitron.release.gates` in der `package.json` des Workspaces oder über dessen vorhandene `scripts/gates.mjs`, niemals über beide. Ohne eines von beiden vermerkt das Manifest `not-run`; ein Artefakt ist kein Beleg dafür, dass Tests bestanden wurden. `OMNITRON_HOME` isoliert den Controller-Zustand, jedoch keine Testdatenbanken, Anwendungs-Ports oder externen Dienste. Konfigurieren Sie diese separat für die Prüfungen des Projekts.

### Auflösungssemantik des Paketmanagers beibehalten {#keep-package-manager-resolution-semantics}

Ein geprüfter Release bewahrt den aus dem eingefrorenen Lockfile installierten
Produktions-Abhängigkeitsgraphen. Die Build-Wiederverwendung hasht die wirksamen
pnpm-Override-Regeln, deren Reihenfolge sowie die Inhalte lokaler
Override-Archive. Versionsqualifizierte Dateien, Aliase, Parent-spezifische
Selektoren und Entfernungen von Abhängigkeiten fließen daher in dieselbe
Build-Identität ein, ohne in die Regeln eines anderen Paketmanagers umgewandelt
zu werden. Eine Änderung der Archiv-Bytes unter demselben Pfad macht die
Wiederverwendung ungültig; ein identischer Checkout unter einem anderen
temporären Pfad hingegen nicht. Lokale Override-Archive müssen innerhalb des
ausgewählten Workspace verbleiben und ihre verifizierten Bytes beibehalten.

Ein mit npm installierbares Source-Bundle ist ein anderes Ausgabeformat. Die
darin unterstützten Override-Formen sind enger gefasst. Insbesondere zielt
`parent>child` bei pnpm auf ein unmittelbares Kindpaket ab, während ein
verschachteltes npm-Override auch tiefere Nachkommen beeinflusst. Omnitron lehnt
eine nicht unterstützte Konvertierung ab, statt deren Wirkung auszuweiten.
Versionsqualifizierte lokale Archive erfordern ebenfalls den Pfad des geprüften
Releases:

```bash
omnitron release build <project>
```

Damit wird der verifizierte installierte Graph für das ausgewählte Ziel
verpackt. Quell-, Lockfile-, Archiv- oder Runtime-Zulassungsprüfungen werden
dadurch nicht gelockert. Weitere Details finden Sie in der nativen
[pnpm-Override-Semantik](https://pnpm.io/settings/dependency-resolution#overrides)
und der [npm-Bundle-Override-Semantik](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Repository-Identität von Zugangsdaten trennen {#keep-repository-identity-separate-from-credentials}

Repository-Adressen werden in der CLI, in der Console und in exportierten
Manifesten zur öffentlichen Build-Provenienz. Verwenden Sie für die
Authentifizierung einen Git-Credential-Helper oder einen SSH-Agenten.
Release-Builds lehnen Remote-URLs mit HTTP-Benutzerinformationen, Passwörtern,
Query-Parametern oder Fragmenten ab, bevor diese Adressen geklont oder
aufgezeichnet werden. Reguläre SSH-Benutzernamen und lokale Repository-Pfade
werden weiterhin unterstützt.

Ein bereits vorhandenes unsicheres oder fehlerhaftes Manifest wird als
**ungültiges Manifest** mit einem sicheren Ablehnungsgrund gemeldet; es wird
nicht als unfertiger Build dargestellt. Der Katalog hält dessen Roh-Metadaten
zurück, einschließlich eingebetteter Producer-Manifeste. Die Zulassung prüft
dieselben Identitäten, ohne ihre gepinnten Bytes zu verändern. Stellen Sie ein
verifiziertes Originalmanifest wieder her oder erstellen Sie einen neuen Release
mit einem Remote ohne Zugangsdaten; das Bearbeiten eines ausgewählten Manifests
macht dessen Digest ungültig.

### Unabhängige Projektvorgänge {#independent-project-operations}

Ein Projektteam kann einen Controller-Build über die CLI oder über **Releases → Build** in der Console anstoßen. Beide übermitteln den Auftrag an denselben Netron-Service. Die zurückgegebene Job-ID identifiziert den Vorgang clientübergreifend. Wenn der Client geschlossen wird, bleibt der Job unter der Aufsicht des Controllers.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Führen Sie `omnitron --json release preflight` aus, um installierte Werkzeuge, Build-Slots und die Veröffentlichungsunterstützung zu prüfen. Der Build-Dialog der Console liest dieselben Fähigkeiten aus und berücksichtigt ältere Controller mit einem einzigen exklusiven Builder. Verschiedene Projekte können gleichzeitig bauen. Eine doppelte Übermittlung wird unter Angabe der bestehenden Job-ID abgelehnt. Verwenden Sie diese ID, um den Job zu verfolgen oder abzubrechen. Der Controller startet standardmäßig bis zu zwei Builds, bzw. einen auf einem Einzel-CPU-Builder. Passen Sie `releaseBuildConcurrency` in der Instanzkonfiguration an die Kapazität von CPU, Arbeitsspeicher, Festplatte und Testdiensten an. Weitere Projekte warten in der Reihenfolge ihrer Übermittlung. Das Abbrechen eines eingereihten Jobs entfernt diesen vor der Installation oder Ausführung. Jeder laufende Job verfügt über ein eigenes Quellverzeichnis, eigene Logs, eigene Prozessgruppen und ein eigenes Abbruchsignal.

Eingereihte und laufende Jobs erscheinen in der Ansicht **Releases** des Projekts. Der globale Workspace zeigt aktive Jobs projektübergreifend an. Operatoren können einen Job abbrechen. Betrachter können seinen Fortschritt einsehen. Umgebungs-Overrides erfordern Administratorzugriff. Der Job-Verlauf speichert die Namen der Umgebungsvariablen und lässt deren Werte weg. Nach einem Neustart des Controllers stellt ein abschließendes Manifest das Ergebnis wieder her. Ein unvollständiger Job wird als unterbrochen gekennzeichnet und steht zur Prüfung bereit. Starten Sie eine neue Übermittlung, um ihn erneut auszuführen.

#### Qualifizierten Release deployen {#deploy-a-qualified-release}

Erstellen Sie den Build auf einer Maschine, die dem Ausführungsziel entspricht – einschließlich Node-Executable, ABI und libc. Der Vordergrund-Einstiegspunkt `release build` unterstützt isolierte CI-Builder ohne laufenden Controller. Ein konfigurierter, gemeinsam genutzter S3-kompatibler Release-Store überträgt qualifizierte Releases zwischen einem Builder und einem Controller. Der Index wird veröffentlicht, nachdem alle Bytes eingetroffen sind. Aktuelle Writer adressieren jede Payload über SHA-256 und schreiben einen Format-2-Index mittels eines bedingten S3-PUT. Gleichzeitige Publisher mit unterschiedlichen Builds unter derselben ID können die gewinnende Payload nicht überschreiben. Gleichzeitige Messungen desselben Builds werden mit dem aktuellen Index zusammengeführt. Reader verifizieren vor der Installation des Releases jede Payload sowie das Manifest.

Aktualisieren Sie die Controller, die in einen gemeinsamen Store veröffentlichen oder daraus abrufen, bevor Sie Format-2-Schreibvorgänge aktivieren. Aktuelle Reader akzeptieren auch Format 1. Ein unveränderter Bestandsindex bleibt im Format 1. Wenn dessen Inhalt aktualisiert oder eine Reparatur ausgelöst wird, wird ein verifizierter Format-2-Snapshot veröffentlicht. Bereits installierte Anwendungen verwenden ihre lokale Auswahl. Der S3-Endpunkt muss bedingte PUTs und starke ETags unterstützen.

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

**Releases → Build a release** bietet die Option **Publish verified build to shared store**, wenn der Controller ein konfiguriertes Ziel meldet. Beide Clients übermitteln denselben Job. Die Veröffentlichung beginnt, nachdem alle Prüfschranken bestanden sind und die angeforderten Artefakte gebaut wurden. Die abschließende Quittung enthält die SHA-256-Prüfsumme des Index. Wenn ein Controller die Antwort verliert, prüfen Sie den Job und verwenden Sie `release push <id>`, um den abgeschlossenen Build abzugleichen. Ein isolierter Builder kann weiterhin einen Vordergrund-Build ausführen und sein geprüftes Verzeichnis von einer konfigurierten Maschine aus mit `release push` veröffentlichen.

**Releases → Deploy** sowie der Release-Dialog des Stacks akzeptieren eine Katalogauswahl oder eine exakte Release-ID. Die initiale Prüfung erfolgt schreibgeschützt. **Fetch and verify** überträgt einen fehlenden Release in den Controller-Katalog und wiederholt die Ziel-Zulassung. Die Vorbereitung stellt zudem die installierten Archive für einen lokalen Stack bereit. Operatoren auf verschiedenen Stacks, die denselben fehlenden Release anfordern, teilen sich den Download. Ein unvollständiges lokales Verzeichnis bleibt zur Untersuchung erhalten. Ein explizites `stack start --release` kann selbst aus dem konfigurierten Store abrufen. Die automatische Wiederaufnahme verwendet die installierte Auswahl.

Während eines Starts zeigen die interaktive CLI und die Console laufende Node- und Anwendungsbeobachtungen für das ausgewählte Projekt, den Stack und den Release an. Der Dialog kann den Stack öffnen, während die Ausführung weiterläuft. Eine abgeschlossene Übertragung oder ein nicht verfügbarer Fortschritts-Feed schließt den Start noch nicht ab. Prüfen Sie nach dem Deployment die Startquittungen und die Bereitschaft der Anwendung. Ein Rollback verwendet den vorherigen verifizierten Release über dieselben Zulassungs- und Startvorgänge. Prüfen Sie die Datenbankkompatibilität und bewahren Sie einen Stack-spezifischen Wiederherstellungspunkt auf, wenn eine Migration persistierte Daten verändert.

Build-Slots und Deployment-Leases schützen unterschiedliche Ressourcen. Auf disjunkten Nodes deployen Projekte unabhängig voneinander. Unveränderliche Deployments warten bis zu fünf Minuten auf einen identifizierten Writer auf einem gemeinsam genutzten Node. Setzen Sie `settings.deploymentLeaseWaitSeconds` in der Stack-Deklaration auf einen Wert zwischen 0 und 1800. Null meldet Konflikte sofort. `stack progress` und die Deployment-Ansicht der Console zeigen den belegten Node sowie den Stack, der ihn hält. Andere erworbene Nodes werden während des Wartens freigegeben. Nach einem Konflikt geht der ersten Mutation eine erneute Zulassungsprüfung voraus. Ein ungelöster Remote-Befehl erfordert eine Überprüfung. Alle Ziel-Nodes müssen erreichbar sein, um ihre Leases für ein unveränderliches Deployment zu erwerben.

Das Control-Plane-Design beschreibt die Eigentumsgrenzen und Fehlerszenarien für gemeinsam genutzte Hosts. [Audit und Design von Multi-Projekt-Deployments](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Migrations-Provenienz prüfen {#inspect-migration-provenance}

Ein Anwendungsartefakt speichert sein besitzendes Git-Paket in
`artifacts[].packageSource`. Die Map `migrations` identifiziert nachverfolgte
Migrationsdateien; `migrationPrograms` identifiziert die explizit deklarierten
Einstiegsmodule, einschließlich Registries, deren Dateinamen `migrations` nicht
enthalten.

Jeder deklarierte Eintrag erfasst den Quellpfad, den Git-Blob und SHA-256 sowie
den kompilierten Pfad und SHA-256 aus dem tatsächlich gepackten Closure. Der
Builder verwendet dieselbe Datenbank-Eigentümerschaft und dieselben
Stack-Overrides wie das Deployment. Mit `--for <stack>` erfasst er die
Deklarationen dieses Stacks. Ohne ausgewählten Stack kombiniert er die
konfigurierten Stacks und lehnt widersprüchliche Bindings ab. Er verifiziert
physische Dateien und committete Quell-Bytes, ohne Anwendungs- oder
Migrationscode auszuführen.

Die Programm-Provenienz beweist nicht, welche Migrationen in einer Datenbank
ausgeführt wurden, und inventarisiert auch nicht jede importierte Quelldatei.
Eine Registry kann sich beim Hinzufügen einer Migration ändern; ihr
Fingerabdruck ist von der unveränderlichen Map der Migrationsdateien getrennt.
Der gemeinsam genutzte Kysera-Runner bleibt dafür verantwortlich, angewendete
Migrationsinhalte mit dem Datenbankverlauf abzugleichen. Importierte
Anwendungen behalten die Aufzeichnungen des Producers bei. Fehlende
Aufzeichnungen in einem älteren Artefakt bedeuten **unbekannt**, und eine leere
Map von Migrationsdateien beweist nicht das Fehlen von Migrationsprogrammen.

### Archiv prüfen, ohne es auszuführen {#inspect-an-archive-without-running-it}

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

Beziehen Sie `trustedManifestSha256` unabhängig vom geprüften Store aus der
gesichteten Release-Auswahl. Das Ergebnis enthält das Consumer-Artefakt, dessen
ursprünglichen Producer und das Ziel, das verifizierte Closure sowie Größe und
SHA-256 jeder angeforderten Datei. Der Standard-Store kann mit `releasesRoot`
überschrieben werden.

Die Prüfung nutzt das Laden von Releases, die begrenzte Extraktion und die
vollständige Closure-Verifizierung wieder. Sie akzeptiert ein Ziel, das sich von
der Prüfmaschine unterscheidet, und importiert niemals Anwendungscode, startet
keinen Owner und protokolliert keine Installation. Angeforderte Dateien müssen
physische reguläre Archivelemente sein. Das Hashing erfolgt gestreamt;
`includeContents` erlaubt optional maximal 4 MiB pro Datei und 16 MiB pro
Anfrage. Zusätzlich zum Start-Einstiegspunkt dürfen bis zu 64 Dateien
angefordert werden. Private Arbeitskopien werden sowohl bei Erfolg als auch bei
Fehlern entfernt. Die Ressourcenlimits des bestehenden Full-Tree-Verifiers
gelten weiterhin.

Dies belegt die Integrität gegenüber dem vertrauenswürdigen Manifest, nicht
jedoch die Deployment-Berechtigung, bestandene Release-Gates, das
Anwendungsverhalten oder die Migrationssicherheit. Ein Bestandsarchiv ohne
aufgezeichneten kompilierten Start-Einstiegspunkt, ohne Closure oder ohne Ziel
wird abgelehnt. Der gemeinsam genutzte Loader verifiziert alle Archive im
ausgewählten Release, sodass ein fehlendes oder beschädigtes
Geschwister-Artefakt die Prüfung ebenfalls ablehnt.

### Ausführungsziel abgleichen {#match-the-execution-target}

Ein geprüftes Anwendungsarchiv enthält den kompilierten Code, die Produktionsabhängigkeiten,
installierte optionale Pakete und aufgelöste Peer-Dependencies. Erstellen Sie es für das
Zielbetriebssystem, die Architektur, das Node-Binary und die libc. `omnitron release show <release>`
und **Releases → Built with** zeigen das Ziel an. Ältere Manifeste zeigen *Target not
recorded* an. Die JSON-Ausgabe enthält zudem den Digest der ausführbaren Node-Datei.

Die Anwendung besitzt ihr vollständiges SDK und ihren Bootstrap-Adapter selbst. Lokale und
Remote-Installationen bewahren denselben archivierten Abhängigkeitsgraphen: Paketbytes,
Peer-Dependencies, optionale Abhängigkeiten und Modulidentitäten bleiben genau so erhalten,
wie sie vom Build zugelassen wurden. Ein unabhängig aktualisierter Owner stellt die
Prozessüberwachung und die exakte ausführbare Node-Datei bereit; er ersetzt nicht die
Titan- oder Omnitron-Pakete der Anwendung. Der SDK-Commit der Anwendung und der
Owner-Commit sind getrennte Identitäten und können voneinander abweichen.

Beide Pfade verwenden dieselbe begrenzte Archiv-Extraktion und Closure-Verifizierung.
Vor der Ausführung prüfen sie Archiv-Digest und -Größe, den kompilierten Start-Einstiegspunkt,
den privaten Paketgraphen, die vollständige Payload, das Ziel und die zulässigen Node-Optionen.
Eine geprüfte Auslieferung läuft offline, ohne Abhängigkeiten zu installieren oder den Graphen
neu zu binden. Bei einer Nichtübereinstimmung wird der Vorgang unter Angabe der Ursache
abgelehnt; erstellen Sie das Archiv für das erforderliche Ziel neu oder korrigieren Sie die
deklarierte Eingabe, statt ein installiertes Archiv zu verändern.

Remote-Zulassung und geprüfte Auslieferung nutzen dieselbe authentifizierte native
Owner-Probe. Sie verifiziert den registrierten Supervisor, den laufenden Prozess, die
versiegelte Runtime und das private residente Netron-Ausführungsprotokoll 1. Die Probe
misst das Ziel mit der tatsächlichen ausführbaren Node-Datei des Owners, unabhängig vom
Controller und von der SSH-Login-Shell. Die Zulassung vergleicht Plattform, Architektur,
Node-Version, native ABI, SHA-256 der ausführbaren Datei und libc mit dem Erzeuger jedes
Artefakts. Ein übereinstimmender Framework-Commit kann diesen Nachweis nicht ersetzen;
unterschiedliche Framework-Commits sind zulässig.

Das empfangende Backend stellt den Extraktor aus seiner attestierten Runtime bereit; der
Owner liefert das Ausführungs-Binding. Owner-ID, PID und Controller-Epoche werden vor
Auslieferung, Registrierung und Start geprüft.
Ein unbekanntes Protokoll, ein gekoppelter Daemon oder ein geänderter Grant lehnt den Vorgang ab.
Diese Prüfungen wahren die bestehenden Anforderungen an Rollen und Empfänger-Fencing;
sie stellen keine knotenübergreifende Transaktion dar. Ein älterer Owner kann das eigene
kompatible SDK seiner Anwendung ausführen, ohne neuere Launch-Receipt-Funktionen zu beanspruchen.

Die optionale Einstellung `NODE_OPTIONS=--max-old-space-size=<MiB>` muss mit dem im Archiv
hinterlegten Wert übereinstimmen. Zusätzliche Modulpfade, Loader und Preloads können nicht
attestiert werden. Nach dem Start verifiziert der Owner den Anwendungseinstiegspunkt, die
Runtime und den installierten Dateibaum. Das Launch-Receipt ermöglicht es CLI und Console,
die Auslieferungshistorie von dem Release zu unterscheiden, das ein Prozess tatsächlich ausführt.

### Einen Remote-Start nach verlorener Antwort interpretieren {#remote-start-evidence}

Eine unterbrochene Verbindung lässt zwei getrennte Fragen offen: Hat der empfangende Node die Anwendung gestartet? Kann der Controller bestätigen, welches Release läuft? Prüfen Sie das Launch-Receipt des Empfängers, die Anzahl der Online-Anwendungen und die Anwendungsgesundheit, bevor Sie einen Start wiederholen.

Der Controller kann nach dem Verlust einer SSH-Antwort die bereichsbezogene Diagnose des Empfängers auslesen. Sie unterscheidet zwischen einem ausstehenden Ergebnis, einem Timeout, einer verlorenen Daemon-Verbindung und einer geänderten Konfiguration. Ein teilweiser Start kann die Anzahl der Online-Anwendungen enthalten. Die rohe CLI-Ausgabe verbleibt auf dem empfangenden Node.

Das Provisioning kann bis zu zwei Minuten warten, wenn die einzigen noch nicht abgeschlossenen Prüfungen die ersten Docker-Health-Probes sind. Es überprüft dieselben Container-Identitäten und das vollständige Provisioning-Ergebnis vor der Anwendungsinstallation.

### Einen lokalen Stack anheften {#pin-a-local-stack}

Ein lokaler Stack kann seinen Anwendungscode getrennt vom Entwickler-Checkout halten.
Sein ausgewähltes Release bestimmt das Archiv und das Manifest, die für zukünftige Starts
verwendet werden. Die Konfiguration des registrierten Projekts liefert weiterhin die
Arbeitsverzeichnisse, die Umgebung, die Speicherorte für Daten und die Infrastruktur. Ein
Stack, für den noch nie ein Release ausgewählt wurde, startet weiterhin aus seinem Arbeitsbaum.

Die Zulassung vergleicht die Quelleingaben der Konfiguration mit dem Release-Commit.
Relative Importe können Geschwisterkonfigurationen oder gemeinsam genutzte Dateien überall
im selben Repository erreichen; diese Dateien und ausgelieferten Konfigurationsverzeichnisse
nehmen an der Prüfung teil. Ein verwendeter symbolischer Link und sein aufgelöstes Ziel nehmen
beide teil: Eine bloße Änderung des Links kann nicht unbemerkt eine andere Konfiguration mit
aktuell identischen Bytes auswählen. Jeder verwendete Link muss getrackt sein, einschließlich
Links in Verzeichnispfaden; sein aufgelöstes Ziel muss innerhalb desselben Repositories bleiben
und darf keine ignorierte Quelleingabe sein. Dieselben Regeln gelten für Links, die von
ausgelieferten Konfigurationsdateien verwendet werden. Nicht getrackte oder ausbrechende Links,
ignorierte Ziele, importierter Code außerhalb des Repositories sowie Quellcode innerhalb eines
Git-Submoduls ohne eigenes verifiziertes Binding führen zur Ablehnung der Zulassung.

Ein Fehler im Eingabeinventar stoppt die Vorbereitung; die Menge der geprüften Dateien wird
dabei nicht stillschweigend verkleinert. Gewöhnliche ignorierte Laufzeitdateien, wie etwa
maschinenlokale Secrets, die explizit von der Konfiguration gelesen werden, bleiben
Laufzeiteingaben, deren Bytes nicht gegen den Release-Commit verifiziert werden. Diese Ausnahme
macht weder ignorierten importierten Code noch das ignorierte Ziel eines verwendeten Symlinks
zulässig. Ein Source-Receipt attestiert nicht jede externe Datei oder jeden Dienst, die
vertrauenswürdiger Konfigurationscode lesen kann.

1. Erstellen Sie das Projekt-Release für das lokale Ausführungsziel. Jede Anwendung
   benötigt einen paketierten Einstiegspunkt und einen vollständigen
   Produktionsabhängigkeitsgraphen. Bootstrap-Anwendungen müssen ihren eigenen kompatiblen
   Titan- und Omnitron-Adapter auflösen. Standardmäßig ist der gepackte Bootstrap
   `dist/bootstrap.js`. Setzen Sie `releaseEntry` der App, um eine andere kompilierte
   JavaScript-Datei innerhalb ihres Pakets auszuwählen.
2. Führen Sie `omnitron --json stack prepare-release <project> <stack> <release>` aus.
   Die Vorbereitung verifiziert die Archive und legt sie in einem privaten Verzeichnis ab.
   Sie kann laufen, während der Stack Traffic bedient. Eine erfolgreiche Vorbereitung kann
   `prepared: true`, `ok: false`, `state: "requires-stop"` melden. Die Dateien sind bereit,
   aber aktive Anwendungen verwenden noch den vorherigen Code.
   Bei einem unabhängig betriebenen lokalen Stack bedeutet `declarations: "refresh-required"`,
   dass der Controller Deklarationen von diesem spezifischen Kandidaten benötigt, bevor er
   die Bewahrung prüfen kann. Ein Administrator führt
   `omnitron topology refresh <project> <stack> --release <release>` aus, während das
   aktuelle Deployment läuft. Prüfen Sie etwaige Erfassungsfehler pro Anwendung.
   Prüfen Sie die Zulassung erneut und führen Sie `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` aus, um die tatsächlichen Ressourcen vor der
   Planung des Stopps zu überprüfen. Eine Platzierung, die einen Stopp erfordert, meldet
   weiterhin diesen Zustand.
3. Notieren Sie die aktuelle Auswahl aus `omnitron --json stack status <project> <stack>`
   und vereinbaren Sie ein Wartungsfenster für die Anwendung. Um Datenbanken und andere
   Stack-Container weiterlaufen zu lassen, prüfen Sie
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` und führen Sie
   denselben Modus anschließend mit `--review <digest>` aus. Dadurch werden die Anwendungen
   gestoppt, die automatische Wiederaufnahme deaktiviert sowie die Infrastruktur-Eigentümerschaft
   und das ausgewählte Release beibehalten. Bestätigen Sie jedes Stop-Receipt, bevor Sie
   fortfahren. Lassen Sie `--keep-infrastructure` nur dann weg, wenn der geprüfte Plan das
   Entfernen von Containern vorsieht. Halten Sie das vorherige Release oder den Arbeitsbaum
   für eine Wiederherstellung verfügbar.
4. Führen Sie `omnitron stack start <project> <stack> --release <release>` aus. Überprüfen
   Sie die Anwendungsbereitschaft und quellenspezifische Health-Checks. Ein einfacher
   nachfolgender Start, einschließlich einer Controller-Wiederherstellung, wählt dasselbe
   Manifest aus. Projekt-Reloads bewahren den physischen Release-Eintrag.

Der Controller speichert die ausgewählte ID und den Manifest-SHA-256 in SQLite. Der Owner
hält die Anwendungen im Fencing, während sich ihre Definitionen ändern. Verliert der Owner
während des Wechsels eine Bestätigung, inspizieren Sie den Stack, bevor Sie einen expliziten
Start zum Abschluss des Vorgangs auslösen. Geänderte oder fehlende Release-Inhalte blockieren den Start.

Bevor Sie die Controller-Crash-Wiederherstellung testen, prüfen Sie, ob
`execution.recovery.status` für die neue Generation `ready` lautet. Das Stoppen oder Starten
einer Anwendung macht das vorherige Zertifikat ungültig. Ein Absturz vor dem nächsten
Zertifikat lässt den residenten Owner seine Anwendungen weiter bedienen, während der Supervisor
auf die Abstimmung wartet. Siehe [Wiederherstellung nach einem
Backend-Absturz](./backend-handoff.md#recovery-after-a-backend-crash).

Für ein Rollback vergewissern Sie sich, dass die betroffenen Anwendungen gestoppt sind, und
führen denselben Startbefehl mit der vorherigen Release-ID aus. War die ursprüngliche Quelle
der Arbeitsbaum, verwenden Sie `omnitron stack start <project> <stack> --working-tree`.
Diese Wahl wirkt sich auf spätere Neustarts aus. Datenbankmigrationen, externe Schreibvorgänge
und Ereignisse, die während der Ausfallzeit eingetroffen sind, benötigen einen eigenen
Kompatibilitäts- und Wiederherstellungsplan. Ein Code-Rollback stellt diese Daten nicht wieder her.

Ein lokales Pinning erfordert einen verbundenen unabhängigen Execution-Owner unter macOS
oder Linux sowie den zur Build-Zeit aufgezeichneten Digest der ausführbaren Node-Datei. Eine
Allokation, die einem anderen Controller gehört, bezieht ihr Release von diesem Controller.
Ein lokales Gateway, das ein veränderliches statisches Verzeichnis aus dem Arbeitsbaum
ausliefert, kann diese Release-Auswahl nicht nutzen. Eine Anwendung, die auf ein Skript oder
einen Symlink außerhalb des Archivs angewiesen ist, muss diese Abhängigkeit paketieren, bevor
sie angeheftet werden kann.

### Anwendungen eines lokalen Stacks ändern {#changing-a-local-stacks-applications}

Verwenden Sie dieselbe Release-Vorbereitung, denselben geprüften Stopp und denselben expliziten Start, wenn in einem lokalen Stack Anwendungen hinzugefügt oder entfernt werden. Ein nicht angepinnter Entwicklungs-Stack nutzt denselben Owner-Vertrag mit seiner registrierten Konfiguration. Der Owner muss `stoppedStackReconciliation@1` ankündigen. Die CLI `stack prepare-release` und die Release-Zulassung der Console zeigen an, welche beibehaltenen Registrierungen stillgelegt werden. Ein älterer Owner meldet das erforderliche Owner-Upgrade, bevor sich das ausgewählte Release ändert.

1. Bewahren Sie die vorherige Konfiguration, das vorherige Release und den Plan zur Datenwiederherstellung auf. Bereiten Sie die neue Konfiguration und das neue Release vor, einschließlich vollständiger Producer-Archive für alle importierten Anwendungen. Der Skript-Hash eines gemeinsam genutzten Workers allein pinnt nicht das von ihm importierte SDK.
2. Prüfen Sie den Stopp des **gesamten alten Stacks** und führen Sie ihn vollständig durch. Sein beibehaltenes Inventar umfasst auch Anwendungen, die bereits aus der Zielkonfiguration entfernt wurden. Verwenden Sie `--keep-infrastructure`, wenn die zugehörigen Datenbanken und anderen Container erhalten bleiben sollen.
3. Starten Sie das neue Release explizit. Der Owner verifiziert die exakten gestoppten Generationen, verwirft veraltete Source-Watches, aktualisiert beibehaltene Definitionen und legt Registrierungen außerhalb des Zielgraphen still. Anschließend lässt er den regulären, nach Abhängigkeiten geordneten Start zu. Logs, Artefakte und Infrastruktur bleiben erhalten.
4. Überprüfen Sie das beobachtete Release und den Zustand jeder Anwendung. Untersuchen Sie nach einer Unterbrechung des Controllers den tatsächlichen Owner-Zustand und wiederholen Sie den ausgewählten Start explizit. Eine Kaltwiederherstellung liest dieselbe SQLite-Auswahl. Boot-Vorgänge und automatische Wiederaufnahmen entfernen beibehaltene Anwendungen niemals eigenständig.

Für ein Rollback stoppen Sie den aktuellen Stack, stellen die vorherige Konfiguration wieder her und wählen explizit deren vorheriges Release aus. Zuvor stillgelegte Registrierungen werden aus diesen ursprünglichen versiegelten Artefakten neu erstellt. Ein veralteter Plan, ein unbestätigtes Prozessende, ein unvollständiger Vorgang oder ein fehlgeschlagener dauerhafter Schreibvorgang blockiert den Übergang; dies wird nicht als erfolgreiche Entfernung gewertet.

Ein separater Entwicklungs-Stack kann dann HMR bereitstellen, während ein Stack für gemeinsam genutzte Dienste seinen versiegelten Producer-Graphen beibehält. Das Aufteilen eines bestehenden gemischten Stacks erfordert weiterhin einen geprüften Stopp aller zu diesem alten Stack gehörenden Anwendungen. Dies bietet weder einen persistenten öffentlichen Stopp noch eine Quellauswahl pro Anwendung und macht einen Wechsel des gesamten Stacks nicht sicher, ohne die betroffenen gemeinsam genutzten Dienste zu prüfen.

### Entwicklungsmodus und ein ausgewähltes Release {#development-mode-and-a-selected-release}

Ein lokaler Stack kann entweder seinen registrierten Arbeitsbaum (Working Tree) oder ein ausgewähltes Release ausführen. Ein lokaler Host, ein als `cwd` verwendeter Projekt-Checkout und `watch: true` bedeuten nicht automatisch, dass der laufende Code aus diesem Checkout stammt. Prüfen Sie die beobachtete Release-Identität und den Einstiegspunkt jeder Anwendung. Ein paketierter statischer Webserver führt kein Vite aus und bietet kein HMR; das Bearbeiten des Checkouts kann diesen Server nicht aktualisieren.

Die aktuelle persistente Auswahl gilt für den **gesamten Stack**. `stack start --working-tree` ändert spätere Starts für alle seine Anwendungen und erfordert einen geprüften Stopp dieses Stacks. `project reread` behält ein ausgewähltes Release bei. Derzeit gibt es keinen dauerhaften Wechsel pro Anwendung zwischen Working-Tree- und Release-Code. Ersetzen Sie keine installierte Payload und definieren Sie keinen Owner-Eintrag privat neu, um einen solchen Wechsel zu simulieren: Das umgeht die Auswahl und kann bei einer Wiederherstellung verloren gehen.

Ein zuverlässiger Übergang pro Anwendung erfordert dieselbe persistierte Quellauswahl bei Start, Reread und Diagnose zusammen mit einem auf die ausgewählten Anwendungen begrenzten Owner-Übergang. Er muss andere Prozessidentitäten bewahren, eine Unterbrechung des Controllers überstehen und die vorherige Quelle für ein Rollback beibehalten. Bis dieser Vertrag implementiert und qualifiziert ist, darf ein Stack mit gemeinsam genutzten wissenschaftlichen oder produktiven Diensten nicht als Frontend-Fix in den Entwicklungsmodus geschaltet werden.

### Eine Anwendung aus einem anderen Projekt verwenden {#use-an-application-from-another-project}

Ein Consumer kann eine Anwendung aus einem unabhängig erstellten Producer-Release anpinnen. Das Producer-Release muss bereits im Release-Store des Controllers vorhanden sein. Ermitteln Sie dessen ID und den exakten `manifestSha256` mit `omnitron --json release show <release-id>`; die Console zeigt denselben Digest unter **Releases → Built with → Manifest SHA-256** an. Hinterlegen Sie beide Werte in der Consumer-Konfiguration:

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

Erstellen Sie den Consumer über den regulären Befehl `omnitron release build`. Dieser prüft die Producer-Gates, die Archivgröße und den Digest, den eingefrorenen Einstiegspunkt, die Paketquelle und das Ausführungsziel. Ein altes Archiv ohne diese Datensätze kann nicht importiert werden. Ein Consumer-Alias ändert den Anwendungsnamen in seinem Stack; er baut das Archiv nicht neu und ersetzt auch nicht das SDK des Producers. Der Consumer enthält die exakten Manifest-Bytes des Producers sowie dessen Archiv und bleibt daher eigenständig, falls das eigenständige Producer-Release später aus dem Store entfernt wird. Verschachtelte Importe bewahren jede Producer-Referenz sowie deren unabhängige Gate-Ergebnisse.

Klappen Sie unter **Releases → Artifacts** die Quelle einer Anwendung auf, um Producer-Repository und -Commit, SDK-Commit, Ziel und Manifest-Kette einzusehen. CLI-Textausgabe und JSON zeigen dieselbe Herkunft pro Anwendung. Die Quellfelder auf oberster Ebene des Consumers beschreiben weiterhin seinen eigenen Build. Dies sind aufgezeichnete Build-Eingaben; aktuelle Startbeobachtungen verbleiben unter **Deployment state**.

Importierte Anwendungen verwenden derzeit die verifizierte **lokale** Release-Installation. Bereiten Sie das Consumer-Release wie oben beschrieben vor und wählen Sie es aus. Die Node-Programmdatei, die ABI und die Plattform des Producers müssen zum lokalen Execution Owner passen, und der eigene Adapter sowie die Abhängigkeiten müssen im Archiv verbleiben. Das Standard-Arbeitsverzeichnis ist das installierte Paket. Ein explizites `cwd` darf auf externe veränderliche Daten verweisen, darf jedoch keinen Runtime-Code oder Abhängigkeiten aus einem Entwicklungs-Checkout wieder einführen. Ein `releaseFrom`-Eintrag darf nicht zusätzlich `bootstrap`, `script`, `releaseEntry` oder `releaseRoot` überschreiben oder einen Watcher aktivieren.

Die Vorbereitung verifiziert den Code, ohne den Producer-Bootstrap auszuführen. Details zu Voraussetzungen und Topologie bleiben unbekannt, bis die Deklaration über den regulären Anwendungslebenszyklus verfügbar ist; ein nicht aufgelöster Import wird explizit gemeldet. Beim Ersetzen eines ausgewählten Releases vergleichen Migrationsprüfungen das tatsächliche Producer-Paket und seine vorhandenen Migrationsdateien. Eine fehlende vorherige Herkunft oder geänderte bereits angewendete Migrationen blockieren das Update.

Das Remote-Deployment einer importierten Anwendung wird abgelehnt, bevor Provisioning- oder Registrierungsänderungen erfolgen. Es erfordert vom Producer erfasste Deployment-Deklarationen und einen kompatiblen Remote-Owner; ein lokaler Import gewährt diese Fähigkeiten nicht. Ältere lokale Owner können das verifizierte Paket ausführen, ohne eine Startbestätigung (Launch Receipt) zu melden. Das ausgewählte Release und die geprüften Dateien bleiben nützliche Nachweise, aber keines von beiden wird als bestätigte aktuelle Prozessidentität dargestellt.

### Ein Release-Artefakt in einem lokalen Docker-Dienst einbinden {#mount-a-release-artifact-in-a-local-docker-service}

Verwenden Sie `infrastructure.artifactVolumes`, wenn ein Dienst wie ein Gateway Dateien benötigt, die in einem Anwendungsartefakt ausgeliefert werden. Beispielsweise kann ein Gateway das Verzeichnis `dist/public` einer angepinnten Anwendung namens `web` ausliefern:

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

Bereiten Sie vor dem Starten des Stacks das Consumer-Release vor und wählen Sie es aus. Omnitron verifiziert die installierte Payload und bindet deren Verzeichnis schreibgeschützt unter `target` ein. Die Stack-Diagnose in CLI und Console benennt die Anwendung, den Dienst und das Ziel, die noch auf eine Auswahl warten. Die Topologie kann den deklarierten Dienst bereits anzeigen, bevor sein Artefakt installiert ist.

### Die Herkunft der ausgeführten Anwendung auslesen {#read-the-executing-applications-origin}

Eine paketierte Anwendung kann den öffentlichen Einstiegspunkt `@omnitron-dev/omnitron/runtime` verwenden, um ihre dauerhafte Ausgabe den für ihren Start zugelassenen Bytes zuzuordnen. Der reguläre Omnitron-Bootstrap stellt `RUNTIME_CONTEXT` über die Dependency Injection von Titan bereit, bevor Eager-Provider initialisiert werden. Dadurch entsteht keine Abhängigkeit von Omnitron in Titan selbst.

`InstalledRuntimeContext` besitzt zwei explizite Zustände:

| Zustand | Bedeutung | Verhalten der Anwendung |
| --- | --- | --- |
| `verified` | Der kompilierte Einstiegspunkt, die installierte Payload, das SDK-Binding, die Node-Programmdatei und die zulässigen Optionen stimmen mit der privaten Installationsbestätigung überein. | Die Producer- und Consumer-Identität zusammen mit neuer Ausgabe aufzeichnen. |
| `unavailable` | Die Entwicklungsumgebung oder eine Legacy-Installation besitzt keinen kompatiblen Herkunftsvertrag. | Unbekannte Herkunft melden oder einen Vorgang ablehnen, der diese erfordert. |

Fehlerhafte Metadaten, eine geänderte Payload oder eine nicht passende Runtime lösen `RuntimeOriginVerificationError` aus. Diese Fehler werden niemals zu einem nicht verfügbaren Kontext. Verifizierte Bootstrap-Kindprozesse müssen kompilierte Module aus derselben geprüften Installation laden. Die Entwicklung im Working Tree behält ihren regulären Ladepfad bei.

Der verifizierte Kontext enthält `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` und `observedAt`. Importierte Artefakte behalten Release, Manifest, Archiv, Projekt-Commit und SDK-Commit des ursprünglichen Producers bei. Der Consumer erfasst das ausgewählte Release und den Anwendungsalias separat. Lokale Vorbereitung und Remote-Bestätigungserzeugung verwenden dieselbe Herkunftszuordnung. Wenn ein kompatibler Owner ein Consumer-Binding verifiziert, gruppieren CLI und Console seine Anwendungen unter diesem ausgewählten Release und behalten jeden ursprünglichen Producer in den aufgeklappten Nachweisen bei. Unterschiedliche Producer innerhalb eines Consumer-Releases werden daher nicht fälschlicherweise als widersprüchliche Deployments interpretiert. Fehlende oder fehlerhafte Consumer-Nachweise werden niemals zu einer bestätigten Auswahl; Legacy-Startbestätigungen behalten ihre ursprüngliche Bedeutung.
Remote-Importe unterliegen weiterhin den oben beschriebenen Deployment-Einschränkungen.

`ownerAttestation` ist explizit `null`: Die Überprüfung der Payload beim Start ist weder eine Startbestätigung durch den Prozess-Owner noch eine fortlaufende Verifizierung des laufenden Arbeitsspeichers. Ein älterer Owner kann die Anwendung ausführen, während ihre Startidentität ungemeldet bleibt. Das Anwendungs-SDK kann keine nicht unterstützten Owner-Fähigkeiten hinzufügen.

Rufen Sie für ein eigenständiges kompiliertes Skript `verifyInstalledRuntime(new URL(import.meta.url))` auf, bevor die Arbeit beginnt. Dies verifiziert den tatsächlichen Skript-Einstiegspunkt; Umgebungsvariablen, der Git-HEAD eines Quellcode-Checkouts und eine Paketversion sind kein Ersatz dafür. Browser-DTOs können `ArtifactIdentity`, `assertArtifactIdentity` und `parseArtifactIdentity` aus `@omnitron-dev/omnitron/runtime/identity` verwenden, ohne Dateisystem- oder Prozess-APIs zu importieren. Das Parsen validiert die sechs Identitätsfelder; es lässt weder ein Artefakt zu noch beweist es, dass ein Aufrufer wahrheitsgemäße Metadaten geliefert hat.

Schreiben Sie bei einem Datensammler (Data Collector) eine Ingestions-Sitzung mit diesem Kontext fest, bevor Sie einen externen Stream öffnen, und bewahren Sie diese Sitzungsidentität während der nachgelagerten Verarbeitung auf. Etikettieren Sie historische Zeilen oder Nachrichten eines anderen Producers nicht mit der Runtime des aktuellen Aggregators um. Halten Sie fehlende historische Nachweise explizit fest.

### Ein projektspezifisches Release paketieren {#package-a-project-specific-release}

Verwenden Sie den Headless-Einstiegspunkt `@omnitron-dev/omnitron/release-archive`, wenn ein Projekt ein eigenes signiertes Manifest oder native Artefakte hinzufügt. Befüllen Sie ein neues Staging-Verzeichnis mit freigegebenen Dateien und erzeugen Sie anschließend die Hashes, bevor Sie Ihr Manifest hinzufügen.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` lehnt Symlinks ab. Der Archiv-Writer unterstützt außerdem interne relative Links für Abhängigkeitsgraphen, sortiert Einträge, bewahrt Ausführungsbits und entfernt Dateisystem-Zeitstempel. Die exklusive Erstellung schützt ein bestehendes Release, wenn zwei Builder gleichzeitig fertig werden.

## Erstellen und inspizieren {#build-and-inspect}

Registrieren Sie das Projekt und committen Sie seine `pnpm-lock.yaml`. Der ausgewählte Projekt-Commit bestimmt, wie der Controller das Framework bezieht.

- **Paket-Registry.** Deklarieren Sie `@omnitron-dev/omnitron` in einem Workspace-Importer.
  Der Controller löst die Registry-Konfiguration des Projekts auf, gleicht die
  Originalarchive mit den SHA-512-Digests des Lockfiles ab, verifiziert ihren
  gemeinsamen Quell-Commit und prüft die installierten Paketdateien. Ein paralleler
  Omnitron-Checkout ist nicht erforderlich. Archive müssen ein vollständiges
  `gitHead` enthalten; ältere Pakete ohne diesen Nachweis können ihren
  Framework-Commit nicht belegen. Registry-Zugangsdaten gehören in die Konfiguration
  des Paketmanagers, nicht in das Release-Manifest.
- **Committete Framework-Archive.** Ein Workspace kann lokale Framework-Tarballs
  in Git pinnen. Geben Sie den exakten Quell-Commit mit `--omni-commit <sha>` an.
  Der Release-Builder baut diesen Commit unabhängig aus der ausgewählten Quelle,
  vergleicht die Paketinhalte mit den Archiven, prüft deren SHA-512-Digests im
  Lockfile und verifiziert die installierten Paketdateien. Weder ein Hosting-Anbieter
  noch ein Branch-Name ist zwingend erforderlich. Ein vom nutzenden Projekt
  geschriebenes Manifest kann die Paketherkunft nicht allein nachweisen.
- **Verknüpfter Checkout.** Verweisen Sie für die Framework-Entwicklung Workspace-Links
  auf einen einzigen Omnitron-Checkout. Der Controller baut die verknüpften Pakete aus
  seinem sauberen Klon. Das Mischen von verknüpften und Registry-Framework-Paketen
  lässt den Build fehlschlagen.

### Build-Ergebnis lesen {#read-the-build-result}

Ein gespeichertes Manifest bedeutet, dass die Paketierung abgeschlossen wurde; es
bedeutet nicht, dass das Release seine Prüfungen bestanden hat. CLI und Console
interpretieren dieselben aufgezeichneten Gate- und Artefakt-Ergebnisse.
`release build` beendet sich nur dann mit **0**, wenn jede aufgezeichnete Prüfung
bestanden wurde und kein Artefakt fehlgeschlagen ist, mit **1** bei einer
fehlgeschlagenen Prüfung oder einem fehlgeschlagenen Artefakt und mit **2**, wenn
Prüfungen fehlen oder nicht abgeschlossen sind (einschließlich `--skip-gates`, Timeouts
und abgebrochener Prüfungen). Ein Fehlschlag hat Vorrang vor nicht abgeschlossenen
Prüfungen. Signale und frühere Build-Ausnahmen behalten ihre regulären
Exit-Codes ungleich null.

Die Console markiert einen nicht erfolgreichen Build als fehlgeschlagen, zeigt den
konkreten Gate- oder Artefakt-Grund an und behält Release-ID, Manifest, Logs und
Einzelergebnisse zur Diagnose. Erfolgreiche Build-Prüfungen autorisieren noch kein
Deployment: Ziel-, Quellen-, Runtime-, Rollen- und Lifecycle-Zulassung laufen bei
der Auswahl des Releases weiterhin ab.

### SDK-Quelle wählen {#choose-an-sdk-source}

Repository-Standort und Vertrauen sind getrennte Belange. Omnitron nutzt Git statt
der API eines Hosting-Anbieters, um die Quellhistorie zu prüfen. GitHub, GitLab,
private Server, Mirrors und lokale Repositories verwenden denselben Vertrag. Das
Repository des offiziellen Pakets ist ein durch seine Metadaten vorgegebener
Standardwert, keine Plattformanforderung.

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
schließlich die Repository-Metadaten des im Lockfile fixierten Framework-Pakets.
Ältere Pakete ohne Repository-Metadaten verwenden das deklarierte Repository des
Builder-Pakets. Die verknüpfte Entwicklung nutzt ihren verknüpften Checkout,
sofern keine explizite Quelle ausgewählt wird. Eine ungültige explizite
Konfiguration schlägt fehl, statt stillschweigend eine andere Quelle zu wählen.

Ein gezielter Override pro Build ersetzt diese Auswahl:

Über die Console oder RPC erfordert die Auswahl eines anderen SDK-Repositorys oder
die Angabe eines nicht leeren Umgebungs-Overrides vor dem Start des Builds eine
aktuelle Administrator-Sitzung und einen dauerhaften Audit-Eintrag. Quellskripte
und Umgebungseinstellungen für Git, Paketmanager oder Interpreter können Code als
OS-Benutzer des Controllers ausführen. Das Audit protokolliert die Namen der
Umgebungsvariablen, niemals deren Werte. Ein leeres Umgebungsobjekt stellt keinen
Override dar. Operatoren können registrierte Projekte weiterhin mit den
committeten Quelleneinstellungen und der bestehenden Controller-Umgebung bauen.
Die lokale CLI arbeitet mit den vorhandenen Zugriffsrechten des aufrufenden
OS-Benutzers; die Umgebungsvalidierung gilt dennoch.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integrationen und Browser-Formulare können dieselbe Anfrage mit der reinen Funktion
`parseFrameworkSource` aus `@omnitron-dev/omnitron/release-source` validieren.
Sie gibt den `FrameworkSource`-Vertrag zurück und lehnt unbekannte Felder,
mehrdeutige Refs sowie Zugangsdaten ab; sie lädt keinen Code herunter und erteilt
keine Build-Berechtigung.

Der Build-Dialog der Console stellt dieselben Optionen unter **SDK source** bereit.
Reguläre Builds benötigen keine zusätzlichen Felder. CLI und Console melden das
ausgewählte Repository, den Ref und den exakten Commit im Build-Fortschritt.
Overrides werden zusammen mit der Build-Anfrage aufgezeichnet, und das
resultierende Manifest speichert das aufgelöste Repository, den exakten Commit
sowie jeden erforderlichen Ref. Die Console deaktiviert Overrides ohne aktuellen
Administratorzugriff oder wenn ein älterer Controller keine Unterstützung meldet;
diese Controller behalten ihr bisheriges Verhalten bei der Quellenauswahl.
Zugangsdaten müssen im SSH-Agenten oder Credential-Helper von Git bleiben; URLs
mit Passwörtern oder HTTP-Tokens werden abgelehnt, bevor die Anfrage protokolliert
wird.

Registry-Downloads verwenden pnpms eigene Konfiguration, Authentifizierung und
HTTP-Client. Der saubere ausgewählte Workspace liefert `pnpm-workspace.yaml` und
`.npmrc`; die Benutzerkonfiguration liefert Zugangsdaten, einschließlich
benutzerspezifischer `tokenHelper`-Befehle. Scope-Registries, TLS- und
Proxy-Optionen folgen derselben Rangfolge wie beim Frozen Install. Die
Download-Verifizierung führt niemals Paket-Lifecycle- oder `.pnpmfile`-Hooks
aus. Die komprimierten Original-Bytes müssen mit dem committeten SHA-512
übereinstimmen, bevor ihr Inhalt die Paketidentität feststellen kann.

Betreiben Sie den Controller in einer regulären Umgebung ohne
Git-Repository-/Objekt-Umleitungen wie `GIT_DIR` oder `GIT_OBJECT_DIRECTORY`.
Die Quellenverifizierung lehnt diese Overrides ab, da sie verändern können,
welches Repository geprüft wird. Der Release-Executor erbt vorhandene
Umgebungsvariablen. Eine interne Registry-Anfrage, die das Entfernen eines
Schlüssels erfordert, wird abgelehnt, bevor ein Worker gestartet wird; eine
Teilumgebung wird nicht als isolierte Prozessumgebung behandelt.
Git-Credential-Helper und SSH-Konfiguration bleiben verfügbar.

### Aus lokalen Quellen bauen {#build-from-local-sources}

Der lokale Git-Checkout des registrierten Projekts liefert den ausgewählten
Commit; ein erreichbarer Projekt-Hosting-Dienst ist nicht erforderlich, um diese
lokalen Eingaben zu klonen. Verwenden Sie ein lokales SDK-Repository explizit,
wenn dessen Commit nur auf der Build-Maschine verfügbar ist:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Der Builder erstellt weiterhin saubere Klone, führt den Frozen Install und die
deklarierten Gates aus und verifiziert die Archivinhalte. Vorbereitete
Abhängigkeiten oder eine erreichbare Registry sind erforderlich; die Wahl von
lokalem Git macht fehlende Pakete nicht verfügbar. Bereiten Sie für einen
vollständigen Offline-Build diese Abhängigkeiten und alle Gate-Fixtures zuerst vor.

Die Quellenveröffentlichung ist eine separate Beobachtung zur Build-Zeit. Ein
lokales Repository kann eine gültige Build-Eingabe sein, ohne remote
veröffentlicht zu sein. Ein Netzwerkfehler oder eine nicht verfügbare
Abstammungshistorie gilt als **unbestätigt** (**unverified**), nicht als Beleg
dafür, dass ein Commit unveröffentlicht ist. Zwischengespeicherte
Remote-Tracking-Branches allein belegen keine Veröffentlichung. Die Richtlinie
`release.requireOnRemote` des Stacks entscheidet, ob eine bestätigte
Remote-Veröffentlichung für das Deployment erforderlich ist. Wenn sie weggelassen
wird oder `false` ist, ist eine Veröffentlichung keine Voraussetzung; ein Release
muss dennoch jede andere Anforderung erfüllen. Ein explizites `true` bleibt
durchgesetzt, einschließlich für importierte Producer. Quellen-Overrides
überspringen weder Gates noch Prüfsummenkontrollen oder diese Richtlinie. Diese
Zustände geben niemals an, wo eine Anwendung läuft. Die Offline-Nutzung setzt
zudem voraus, dass die ausgewählten Quellen, Abhängigkeiten und deklarierten Gates
in dieser Umgebung verfügbar sind.

In der Console zeigen **Releases → Built with** und der CLI-Befehl
`omnitron release show` die Framework-Quelle und die Paketanzahl an. Verwenden
Sie `--json` in der CLI, um die aufgezeichneten npm-Versionen und
Integritäts-Digests einzusehen. Auf einem Remote-Stack erfordert ein
Registry-Release einen verifizierten Execution-Owner und ein kompatibles
Node-Ziel. Sein Anwendungs-SDK bleibt exakt der gepackte Abhängigkeitsgraph, der
vom Producer identifiziert wurde; es muss nicht denselben SDK-Commit wie der
Owner teilen. Ein Backend-Upgrade allein kann einen älteren Owner für die
Anwendungen verantwortlich lassen.

Die Release-Zulassung beschafft native Nachweise über dieselben registrierten
SSH-Zugangsdaten, Host-Verifizierung und den privaten Netron-Endpunkt wie die
Installation. Sie leitet die Kompatibilität nicht aus der öffentlichen
Daemon-Version ab und verlangt nicht, dass eine Anwendung das SDK des Controllers
verwendet. Die aktuelle Remote-Prüfung für verwaltete Owner unterstützt
Linux-systemd-Installationen; eine lokale Installation verifiziert ihren
ansässigen Owner und das native Executable auf dem lokalen Host. Ein geänderter
Owner oder Controller-Grant macht den Nachweis ungültig. Ein nicht verfügbarer
Owner, ein unvollständiges Ziel oder ein gekoppelter Daemon führt zu einer
Ablehnung vor jeder Migration oder jedem Anwendungsneustart. Beheben Sie den
genannten Zustand und wiederholen Sie die Release-Prüfung; das Ändern eines
Build-Zeitstempels stellt keine Kompatibilität her.

Fixieren Sie `--project-commit`, um einen Build zu reproduzieren. Bei
verknüpften Quellen wählt `--omni-commit` eine Revision aus. Bei Registry-Paketen
prüft es den exakten Commit, der bereits durch deren Archive fixiert ist.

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
und gestoppten Gateways eingehängt sind, einschließlich älterer Gateways, die
einen Build direkt einhängen. Ein fehlender `current-<project>-<stack>`-Link
identifiziert keinen anderen Build: Der ursprüngliche Mount bleibt vor der
Aufbewahrungsbereinigung geschützt. Bestehende Browser-Tabs behalten den Zugriff
auf ihre inhaltsgehashten Assets, wenn ein neuerer Build veröffentlicht wird.

`--keep-source` behält die Build-Klone nach erfolgreichem Abschluss bei.
`--skip-gates` zeichnet die Gates als nicht ausgeführt auf; es erzeugt kein
verifiziertes Release, das für einen Stack geeignet ist, der diese Gates erfordert.

Um die bestehenden Prüfungen des Workspaces als Release-Gates auszuführen,
deklarieren Sie deren Skriptnamen in der `package.json` des Workspaces. Setzen
Sie beispielsweise `"omnitron": {"release": {"gates": ["typecheck", "test"]}}`,
wenn beide Skripte existieren. Jedes wird der Reihe nach über `pnpm run`
ausgeführt. Ein fehlgeschlagenes oder unterbrochenes Skript belässt jedes
nachfolgende Gate mit dem Status `not-run`. Verwenden Sie genau eine
Gate-Definition pro Workspace. Ein Projekt, das sowohl diese Liste als auch
`scripts/gates.mjs` bereitstellt, besteht die Validierung nicht.

Lesen Sie die Gate-Ergebnisse und die Artefaktliste vor dem Deployment. Das
Manifest beschreibt, was gebaut wurde; der Audit-Trail des Daemons beschreibt,
welches Release ein Stack übernommen hat.

## Verstehen, was gebaut wurde und was ausgeführt wird {#understand-what-is-built-and-what-is-running}

Ein Projekt besitzt mehrere Stacks. Ein Release ist ein gespeicherter Build, der
auf mehreren Stacks bereitgestellt werden kann; das Erstellen oder Herunterladen
startet noch keine Anwendungen. Halten Sie diese Beobachtungen auseinander:

| Nachweis | Was er belegt |
| --- | --- |
| Release-Manifest | Source-Commits, Build-Gates und paketierte Artefakte |
| Aktuelles Stack-Inventar | Beobachteter Prozesszustand, Anwendungsanzahl und Erreichbarkeit der Nodes |
| Letztes aufgezeichnetes Deployment | Der neueste `stack.start`-Audit-Eintrag für diesen Stack |
| Attestation | Was Probes gemessen haben, auf welchem Stack und zu welchem Zeitpunkt |
| Git-Veröffentlichungs-Snapshot | Das zum Build-Zeitpunkt aufgezeichnete Ergebnis der Source-Veröffentlichung; neue Builds fragen das deklarierte Origin ab |

Wählen Sie in der Console das Projekt aus und öffnen Sie **Releases**. **Deployment state**
listet die zugehörigen Stacks, deren Platzierung, die Anzahl laufender/konfigurierter
Anwendungen sowie das letzte aufgezeichnete Deployment auf. Dieselbe Ansicht erscheint
in den Release- und Stack-Details. Stack- und Release-Links verbinden diese Ansichten.
Die Artefaktliste zählt den Speicherplatz auf dem Controller innerhalb des
ausgewählten Projektfilters. Sie ist keine Zählung aktiver Deployments.
**High host load** verzeichnet, wenn die durchschnittliche Fünf-Minuten-Last eines
Build-Hosts beim Abschluss der Prüfungen über der Anzahl seiner CPU-Kerne lag;
Gate-Ergebnisse bleiben davon getrennt.

Beispielsweise beschreiben `dev: stopped, Apps 0/6` und `test: running, Apps 6/6`
zwei konfigurierte Stacks, bei denen nur der Remote-Stack läuft. Ein historisches
Release neben `test` beweist nicht, dass diese Prozesse nach späteren Updates
noch denselben Build verwenden. Aktualisierte Owner melden verifizierte Startbelege:
Die Release-ID, der ursprüngliche Manifest-SHA-256, der Artefakt-SHA-256, die
Launch-ID und der Verifizierungszeitpunkt werden mit jeder Prozessbeobachtung
mitgeführt. Die Console zeigt **Launch release verified** nur dann an, wenn jede
beobachtete laufende Anwendung über vollständige, konsistente Startnachweise verfügt.
Fehlende Peers, ältere Owner, widersprüchliche Manifeste und gemischte Releases
bleiben explizit sichtbar. Ein Beleg identifiziert das beim Start zugelassene
Artefakt; er inspiziert nicht fortlaufend bereits in den Arbeitsspeicher geladenen
Code. Leiten Sie die Startidentität niemals aus dem letzten Audit-Eintrag, einem
Verzeichnisnamen oder einem Build-Cache-Marker ab. Ein nicht erreichbarer Node
oder eine fehlgeschlagene Inventarabfrage bleibt unbekannt, nicht gestoppt oder
leer. Startbelege vertrauen dem Node, seinem Prozess-Owner und dem lokalen
Dateisystem; sie sind keine signierten Remote-Attestations gegen einen
kompromittierten Host oder einen anderen Prozess mit denselben OS-Benutzerrechten.

Der Owner meldet außerdem die aktuelle `generation` der Anwendung, unabhängig
von der `launchId` ihres Belegs. Der gemeinsame Reader verlangt, dass diese
übereinstimmen, wenn der Owner eine Generation liefert. Dies umfasst Thread-Worker,
Prozess-Pools und reine Worker-Anwendungen ohne einzelne Haupt-PID; `pid: null`
bedeutet nicht, dass eine solche Anwendung gestoppt wurde. Der Austausch eines
Kindprozesses macht den aktuellen Beleg ungültig. Bei installierten Anwendungen
wiederholt der automatische Austausch vor dem Spawnen die ursprüngliche
Verifizierung der ausführbaren Datei und der Loader-Umgebung. Sobald sich die
Zugehörigkeit stabilisiert hat, prüft der Owner das installierte Release erneut
und bestätigt ausschließlich genau die aktiven Supervisor-Kindprozesse und
Pool-Worker, die während dieser gesamten Prüfung beobachtet wurden. Eine geänderte
Datei, eine fehlgeschlagene Zulassung, ein fehlender Worker oder ein gleichzeitiger
Stopp belässt den Grund explizit auf **unreported**. Normales Worker-Recycling
kann daher wieder einen verifizierten Beleg erlangen, ohne die gesamte Anwendung
neu zu starten. Eine teilweise abgeschlossene Größenänderung kann die tatsächlichen
Mitglieder bestätigen; Readiness und die angeforderte Worker-Anzahl bleiben
getrennte Beobachtungen.

Eine veraltete oder fehlerhafte Generation lässt sich durch eine positive PID
nicht retten. Ältere Owner ohne Generation behalten ihre PID-basierte Auswertung;
Anwendungen ohne Haupt-PID bleiben **unreported**, bis ein aktualisierter Owner
ihren Start beobachten kann. Ein Backend-Update allein kann diesen fehlenden
Nachweis nicht erfinden. Bei verteilten Stacks trägt jede physische Replik ihre
eigene Generation und ihren eigenen Beleg; eine aggregierte Zeile ersetzt niemals
eine nicht verfügbare Replik.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Dieser schreibgeschützte Befehl verwendet dasselbe Modell wie die Console. Exit-Code
`0` bedeutet, dass die verfügbaren Beobachtungen den Bericht vollständig auflösen;
`2` steht für unvollständige Nachweise, einschließlich eines nicht gemeldeten
aktuellen Releases oder nicht verfügbarer Historie/Inventardaten; `1` bedeutet einen
Befehlsfehler. Das JSON trennt `inventory`, `history` und `runningRelease` pro
Stack. Die älteren `list`- und `show`-JSON-Ausgaben behalten `deployedOn` aus
Kompatibilitätsgründen bei und kennzeichnen dessen Bedeutung mit
`deploymentEvidence: "audit-history"`.

Wenn Startnachweise fehlen oder sich eine Installation möglicherweise geändert
hat, verwenden Sie **Inspect installed files** in der Deployment-state-Zeile des
Stacks oder `--inspect-installed` in der CLI. Dies ist eine explizite,
schreibgeschützte Operation, die Viewern zur Verfügung steht; sie läuft niemals
während des Status-Pollings und startet keine Anwendungen neu. Der Node bindet
seinen Lesevorgang an frische Owner-Beobachtungen des Prozesses, der Startzeit
und des Einstiegspunkts und bildet anschließend die Hashes der aufbewahrten Archive
sowie des aktuellen Bootstraps. Der Controller gleicht SHA-256 **und Byte-Anzahl**
des Archivs mit jedem passenden Projektmanifest ab.

Das Ergebnis trennt ein aufbewahrtes Basis-Release von installierten Änderungen.
Ein geänderter Bootstrap oder ein abweichend gemeldeter Framework-Build gilt als
**modified**. Wiederverwendete Artefakte können zu mehreren Releases passen: Alle
Kandidaten bleiben als mehrdeutig sichtbar. Ein übereinstimmender Bootstrap ist
nur eine teilweise Installationsprüfung; andere Dateien und der geladene
Arbeitsspeicher sind damit nicht nachgewiesen. Festplattenbeobachtungen erzeugen
niemals Startbelege. Fehlende Archive, nicht unterstützte Node-Backends, nicht
verfügbare Build-Stempel, Katalogfehler und Änderungen während der Inspektion
bleiben explizit sichtbar, statt zu einem falschen Treffer zu werden. Das JSON
ergänzt eine separate `installed`-Collection, ohne `runningRelease` zu verändern;
Änderungen, Mehrdeutigkeit oder eine unvollständige Inspektion enden ebenfalls
mit Exit-Code `2`.

Die Inspektion ist begrenzt: ein Scan pro Node, höchstens 32 Anwendungs-Handles,
acht Archive pro Installation, 512 MiB pro Archiv und 2 GiB Archiv-Eingabedaten
pro Node. Archiv-Subprozesse haben eine Frist von zehn Sekunden und begrenzte
Ausgabe; die Festplattenarbeit des Nodes hat eine Frist von 45 Sekunden. Ein
Stack inspiziert höchstens 16 Nodes mit vier gleichzeitigen Anfragen und meldet
alle Nodes, die durch das Zeitbudget ausgeschlossen wurden. Größere Installationen
oder fehlende Quellen erfordern eine separate Integritätsuntersuchung. Vom Viewer
werden keine Dateipfade, Umgebungsvariablen oder Archivinhalte entgegengenommen.

Die neutrale Kennzeichnung **History: test** bedeutet ein aufgezeichnetes
Deployment. **Git: publication recorded** bedeutet, dass das Manifest ein
positives Ergebnis der Source-Veröffentlichung verzeichnet hat. **Git: unpublished
source** bedeutet, dass ein negatives Ergebnis aufgezeichnet wurde, einschließlich
einer explizit lokalen Quelle. **Git: unverified** bedeutet, dass der Builder die
Veröffentlichung nicht feststellen konnte. Diese Kennzeichnungen beschreiben
Source-Nachweise, nicht die Ausführung auf localhost, den Upload-Status im
Artefakt-Store oder die aktuelle Verfügbarkeit eines Git-Servers.

Neue Builds fragen die aktuellen Branches und Tags des deklarierten Origin ab.
Zwischengespeicherte Remote-Refs allein können eine Veröffentlichung nicht belegen.
Ältere Manifeste behalten die schwächere Remote-Tracking-Beobachtung bei, die
von ihrem Builder erstellt wurde; ein Upgrade der Console verstärkt diese Belege
nicht und schreibt sie nicht um. Führen Sie einen erneuten Build durch, um die
neue Beobachtung zu erhalten. Die bestehende Stack-Policy `requireOnRemote` wertet
weiterhin das aufgezeichnete Ergebnis aus, sodass ein Upgrade angeheftete
Releases oder ein Rollback nicht stillschweigend ungültig macht.

Importierte Konfigurationen behalten ihren Runtime-Namespace bei. Der
Deployment-Status verknüpft diesen Namespace mit dem kanonischen Projekt/Stack und
wählt den neuesten Eintrag. Widersprüchliche Einträge oder ungültige Zeitstempel
bleiben explizite Unsicherheit; es ist keine zusätzliche Projektregistrierung
erforderlich.

Der browsersichere Einstiegspunkt `@omnitron-dev/omnitron/release-reading` exportiert
`readReleaseDeploymentState`, `stackDeploymentHistory` und `readSourcePublication`
für andere Clients. Er kombiniert die bestehenden Stack- und Audit-APIs, ohne
etwas bereitzustellen, zu starten, zu stoppen oder auszurollen.

## Identität von Abhängigkeiten {#dependency-identity}

Für die lokale SDK-Entwicklung führen Sie `omnitron sdk init` aus, um den verwalteten pnpm-Hook zu installieren oder zu aktualisieren. Relative `file:`- und `link:`-Overrides werden im Entwicklungsprofil vom Consumer-Workspace aus aufgelöst, einschließlich transitiver Abhängigkeiten. Verwenden Sie `omnitron sdk registry` für veröffentlichte Pakete oder `omnitron sdk vendored` für eingecheckte Archive.

Das lokale Bundle enthält Workspace-Pakete und lokale `file:`-Archiv-Overrides.
Es fragt pnpm nach den effektiven Overrides, validiert den Paketnamen jedes
Archivs und zeichnet dessen Version sowie SHA-256 in `BUNDLE.json` auf. Das
Zielsystem installiert genau diese Bytes. Ein fehlendes Archiv oder ein Archiv
außerhalb seines Source-Workspaces lässt den Build fehlschlagen, statt
stillschweigend das veröffentlichte Paket auszuwählen. Die Kopie wird vor Abschluss
des Bundles erneut verifiziert; wird ein Archiv während des Packens verändert,
schlägt der Build fehl. Archivinhalte, Auflösungskonfiguration und Lockfiles
fließen ebenfalls in den Anwendungs-Build-Cache ein, einschließlich Ersetzungen
mit derselben Version.

Direkte Abhängigkeiten und optionale Abhängigkeiten verwenden dasselbe Override wie
transitive Consumer. Registry-Versions-Overrides bleiben ebenfalls erhalten.
Plattformspezifische Binärdateien werden auf dem Zielsystem installiert; ein
macOS-`node_modules`-Verzeichnisbaum wird niemals auf Linux kopiert. Nach der
Veröffentlichung einer Abhängigkeit auf npm aktualisieren Sie deren Version und
das Lockfile, entfernen ihr lokales Archiv-Override und verifizieren vor dem
Deployment eine saubere Neuinstallation.

### Eine Abhängigkeit aus der Registry verifizieren {#promoting-a-dependency-from-npm}

Vergleichen Sie bei einem koordinierten Xec- oder Kysera-Release jede exakte
Version mit dem gespeicherten SHA-512 des Publishers. Ein akzeptierter Upload, ein
Distribution-Tag und ein herunterladbares Tarball können zu unterschiedlichen
Zeitpunkten sichtbar werden. Laden Sie anhand des Paketnamens und der exakten
Version aus einem frischen Cache herunter, um denselben Index wie bei einer
Installation zu prüfen. Wenn dieser Lesevorgang `ETARGET` zurückgibt, nachdem npm
den Upload akzeptiert hat, bewahren Sie den ursprünglichen Beleg auf und
wiederholen Sie den Lesevorgang, während sich der Registry-Index aktualisiert.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.10'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Vergleichen Sie den SHA-512 der heruntergeladenen Bytes sowohl mit der
Registry-Integrität als auch mit dem Vorbereitungsbeleg. Sobald der gesamte Batch
übereinstimmt, aktualisieren Sie die Manifeste und das Lockfile gemeinsam.
Beschränken Sie jede Minimum-Release-Age-Ausnahme auf eine exakte, verifizierte
Paketversion. Führen Sie zwei Builds aus getrennten, sauberen Checkouts mit
derselben Node-Programmdatei, derselben pnpm-Version und demselben Ziel durch.
Vergleichen Sie die Runtime, die Anwendungsarchive und die statischen Assets und
testen Sie anschließend die Zulassung der entstandenen Archive gegen die
Ziel-Runtime. Aktive Release-Registrierungen verweisen weiterhin auf ihre
ursprünglichen Digests.

### Eine Remote-Übertragung verfolgen {#following-a-remote-transfer}

Öffnen Sie **Deployments** im Projekt-Workspace oder führen Sie
`omnitron --json stack progress <project> [stack]` aus. Jeder Remote-Stack-Start
weist der Bereitstellung und Auslieferung über seine Nodes hinweg eine
Operations-ID zu. Klappen Sie **Transfer details** auf, um diese ID, den
Zeitstempel oder das ausgewählte Release zu kopieren. Zwei Stacks, die sich einen
Host und einen Anwendungsnamen teilen, haben getrennte Beobachtungen. Der neueste
Bericht für jeden Stack, jeden Node und jede Anwendung wird im Arbeitsspeicher des
Controllers vorgehalten. Ein früherer Controller liefert möglicherweise Berichte
ohne Workspace-Identität. Die Console hält diese hinter einem expliziten
Steuerelement zurück. Verwenden Sie **Audit** für aufgezeichnete Starts und
**Releases** für Nachweise darüber, welches Artefakt ein Prozess geladen hat.

## Verknüpfte Source-Checkouts validieren {#validate-linked-source-checkouts}

Entwicklungsanwendungen können sich ein benachbartes Omnitron-Checkout teilen.
Der Release-Builder reproduziert dieses relative Layout mit sauberen Klonen
angehefteter Commits. Anwendungs-Tooling kann dieselbe Validierung über den
ausschließlich für Node gedachten Einstiegspunkt
`@omnitron-dev/omnitron/source-layout` nutzen:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Der Planner lehnt mehrere externe Source-Roots, Ziele außerhalb des Workspaces
und Layouts ab, die aus dem isolierten Build-Verzeichnis ausbrechen. Das Tooling
muss außerdem prüfen, ob die installierten Links und Paketmanifeste existieren.
Veröffentlichte Abhängigkeiten benötigen kein benachbartes Checkout-Layout.
Ersetzen Sie diese Validierung nicht durch eine erlaubte Anzahl von Links: Das
Hinzufügen eines Framework-Moduls ändert nichts daran, ob ein Layout
reproduzierbar ist.

## Das bereitgestellte System verifizieren {#verify-the-deployed-system}

Eine Attestierung zeichnet auf, was Probes über ein Release auf einem benannten Stack gemessen haben.
Ein erfolgreicher Build allein belegt noch nicht, dass die bereitgestellte Anwendung funktioniert.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` stellt die eigenen Probes des Releases auf dem Node des Stacks bereit und führt sie
unter dessen Deployment-Lease aus. Das Projekt stellt seine Probe-Implementierung bereit.
Der Daemon zeichnet die Ergebnisse sowie die Herkunft der Probe-Quellen auf.

Um stattdessen ein bereits erfasstes Ergebnis zu übermitteln:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Verwenden Sie einen Eingabemodus: `--on-node` oder `--from`. Der Daemon prüft die Aktualität
der Attestierung anhand des Deployment-Verlaufs. Ein aufgezeichneter Probe-Fehlschlag bleibt ein
Fehlschlag; durch das Speichern des Ergebnisses wird er nicht zu einem bestandenen Gate.

## Ein Release zwischen Maschinen übertragen {#move-a-release-between-machines}

Konfigurieren Sie `releaseStore` in der Daemon-Konfiguration und bewahren Sie die zugehörigen Zugangsdaten
im Vault auf. Die Übertragungsbefehle verwenden den Artifact Store:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Ein Pull prüft das empfangene Release, bevor es lokal verfügbar gemacht wird.
`--root <dir>` ändert das lokale Release-Stammverzeichnis. `push --repair` schreibt Objekte
neu, wenn ein Store als beschädigt erkannt wurde; es handelt sich um einen expliziten Reparaturvorgang.

### Privates S3 auf einem Build-Node {#private-s3-on-a-build-node}

Ein einzelner S3-Bucket kann Builder auf verschiedenen Maschinen bedienen. Verwenden Sie dessen HTTPS-Endpunkt, wenn die Builder ihn direkt erreichen können. Bei einem an das Loopback-Interface gebundenen MinIO-Dienst konfigurieren Sie den Builder auf dem Storage-Host mit dessen lokalem Endpunkt. Auf anderen Buildern fügen Sie in der Daemon-Konfiguration eine SSH-Route zu demselben Bucket hinzu. Omnitron verwendet Xec, um für jede Übertragung einen privaten Weiterleitungs-Socket zu öffnen. CLI, Build-Jobs und Console nutzen dieselbe Konfiguration.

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

Das SSH-Dienstkonto benötigt lediglich eine lokale Weiterleitung zur deklarierten numerischen Loopback-Adresse und zum angegebenen Port. Beschränken Sie seinen Schlüssel auf dieses Ziel. Lassen Sie Shell-Sitzungen, Agent-Forwarding, PTYs und Remote-Forwarding deaktiviert. Ein verschlüsselter privater Schlüssel kann in `ssh.passphrase` auf einen Vault-Eintrag verweisen. Überprüfen Sie vor dem Aktivieren der Route den Fingerabdruck des SSH-Servers über die Node-Registrierung oder einen anderen vertrauenswürdigen Kanal. Der S3-Schlüssel steuert den Zugriff unabhängig davon. Beschränken Sie einen Writer auf die Objekte seines Projekts und gewähren Sie Readern nur den Zugriff, der zum Abrufen verifizierter Releases erforderlich ist.

Führen Sie `omnitron release preflight` aus oder öffnen Sie **Releases → Build a release**, um das konfigurierte Ziel einzusehen. Diese Prüfung liest die Konfiguration aus. Bestätigen Sie die tatsächliche Zustellung, indem Sie ein geprüftes Release veröffentlichen, es auf einem anderen Host per Pull abrufen und den SHA-256-Wert des Index vergleichen. Eine geschlossene SSH-Route bricht die Übertragung ab. Ein Wiederholen des Vorgangs prüft den S3-Index. Loopback-Endpunkte auf verschiedenen Maschinen sprechen getrennte Dienste an, sofern die Route nicht konfiguriert ist. Aktualisieren Sie alle beteiligten Clients, bevor Sie die optionale SSH-Konfiguration einführen oder Format-2-Indizes in einen gemeinsam genutzten Bucket schreiben.

Stellen Sie für einen gemeinsam genutzten Store unabhängige Writer-Zugangsdaten für das Präfix jedes Projekts sowie schreibgeschützte Zugangsdaten für dessen Consumer aus. Gewähren Sie Writern bedingtes PUT und GET auf ihre Projektobjekte. Belassen Sie die administrative Identität auf dem Storage-Host. Validieren Sie den Zugriff mit einem synthetischen Release, bevor Sie ein Arbeitsprofil zuweisen. Ein Reader darf nicht schreiben können, ein Builder darf nicht in das Präfix eines anderen Projekts schreiben können, und ein anonymes GET auf einen bekannten Index muss fehlschlagen. Vergleichen Sie den tatsächlichen Index-Digest und die Archiv-Bytes nach einem Pull auf jedem beteiligten Host sowie nach einer unterbrochenen Übertragung.

Ein reines Weiterleitungs-Konto für OpenSSH kann `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` und `MaxSessions 0` verwenden. Deaktivieren Sie für dieses Konto Unix-Socket- und Reverse-Forwarding, Agent-Forwarding, X11 und PTY-Zuweisung. Stellen Sie pro Node einen eigenen Schlüssel aus und machen Sie die autorisierten öffentlichen Schlüssel für das Konto lesbar. Überprüfen Sie die effektive `sshd -T -C`-Richtlinie und testen Sie ein erlaubtes sowie ein abgelehntes Ziel. Bewahren Sie SSH-Zugangsdaten und S3-Zugangsdaten in den jeweiligen Node-Vaults auf.

Prüfen Sie sowohl die Sicherheitsunterstützung des S3-Servers als auch seine Kompatibilität mit bedingten Schreibvorgängen. Das archivierte MinIO-Community-Image vom September 2025 akzeptiert gefälschte Unsigned-Trailer-Schreibvorgänge unter den im Herstellerhinweis dokumentierten Bedingungen. Ein isolierter Bucket und ein privates Netzwerk verifizieren keine Request-Signatur. [MinIO-Sicherheitshinweis](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Wiederherstellbare Artefakte aufbewahren {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Ohne `--yes` meldet prune, was entfernt werden würde. Ein ausgeführtes Pruning schützt
Releases, die in den neuesten Deployment-Einträgen genannt sind. Ist dieser Verlauf nicht verfügbar
oder besitzt ein aufgezeichnetes Release keine Identität, verweigert das reguläre ausgeführte Pruning die Ausführung. Dieser
Schutz attestiert nicht die aktuelle Prozessidentität; bewahren Sie Wiederherstellungsartefakte
explizit auf und untersuchen Sie Out-of-Band-Deployments vor dem Löschen.

Das Aufbewahren eines Artefakts ist nur ein Teil der Wiederherstellung. Eine frühere Anwendung
muss weiterhin mit dem aktuellen Schema kompatibel sein. Siehe
[Produktionsreife](../deployment/production-readiness.md).

## Integration von Projekt-Tools {#project-tool-integration}

Anwendungsspezifische Probes und Konto-Tools gehören in das Repository der Anwendung.
Omnitron stellt Node-Transport, Deployment-Koordination und
Container-Adressen bereit.

Die Container-Umgebung verwendet `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` und `<PROJECT>_GATEWAY_CONTAINER`. Der Namespace
ergibt sich aus dem registrierten Projektnamen in Großbuchstaben, wobei Satzzeichen
durch Unterstriche ersetzt werden. Die Werte verwenden das tatsächliche Container-Präfix des Stacks. Ein Projekt
namens `sample` erhält daher `SAMPLE_PG_CONTAINER`, selbst wenn seine
Container ein benutzerdefiniertes Präfix verwenden.

Dieser Vertrag ermöglicht es, dass eine private Anwendung als Integrationstestumgebung dient,
ohne dass ihre Identität Teil des Frameworks wird.

Operatorseitige TypeScript-Tools können `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` und
`StackInfrastructureManager` aus `@omnitron-dev/omnitron/operations` importieren.
Dies ist ein Server-/CLI-Einstiegspunkt: Halten Sie ihn aus Browser-Bundles heraus und lassen Sie den
Daemon die Transport-Zugangsdaten in seinem Vault verwahren. Die regulären CLI- und Console-Pipelines
bleiben die Schnittstelle zum Ausführen und Verfolgen von Deployments.

### Deployment-Beleg verifizieren {#deployment-target}

Eine Pipeline kann nach dem Bereitstellen eines Builds erfolgreich abgeschlossen werden. Um festzustellen, ob sie
auch die beabsichtigte Anwendung aktiviert hat, prüfen Sie das gespeicherte Ziel und den
Ausführungsbeleg getrennt. Die Hilfsfunktionen in
`@omnitron-dev/omnitron/deployment-target` beantworten drei Fragen.

| Frage | Prüfung |
| --- | --- |
| Ist dies die beabsichtigte Route? | `registeredDeploymentTarget` liest `OMNITRON_DEPLOYMENT_TARGET` aus einem einzelnen bedingungslosen Xec-Schritt ohne Wiederholungen oder Abhängigkeiten. Das Ziel bindet Projekt, Stack, Node-ID, Operator-Commit, Revision und Artefakt-Digest. Der Node muss mit dem Schritt übereinstimmen. |
| War dies die geprüfte Anfrage? | `matchesDeploymentRequest` vergleicht die Run- und Pipeline-IDs, die erwartete Definitionsrevision, das Ziel und den optionalen Review-Digest. Ein parametrisierter Lauf kann sich nicht qualifizieren. |
| Wurde eine Aktivierung gemeldet? | `deploymentConfirmed` erfordert den Erfolg des Laufs sowie des einzelnen Xec-Schritts, den Exit-Code null und eine abschließende JSON-Zeile, die ausschließlich `status: "confirmed"` und das passende `deployment` enthält. |

Verwenden Sie `checkedDeploymentCatalog` für die ersten beiden Ergebnisse einer bereichsbezogenen Erkennung.
Es lehnt nicht zugehörige Zeilen älterer Controller ab, die den Bereich ignorieren.
Eine gespeicherte Route gewährt keine Berechtigung. Für den aktuellen Prozesszustand folgen Sie
[dem laufenden Release](#understand-what-is-built-and-what-is-running).

## Befehlsreferenz {#command-reference}

| Befehl | Zweck |
| --- | --- |
| `omnitron release build <project>` | Fixierte Projekt- und Runtime-Commits bauen |
| `omnitron release list` | Controller-Artefakte und aufgezeichneten Deployment-Verlauf auflisten |
| `omnitron release status <project>` | Stack-Platzierung, Prozesszustand und getrennten Deployment-Verlauf beobachten |
| `omnitron release show <id>` | Commits, Gates und Artefakte inspizieren |
| `omnitron release attest <id>` | Probe-Ergebnisse für einen Stack aufzeichnen |
| `omnitron release push <id>` | In den konfigurierten Artifact Store hochladen |
| `omnitron release pull <id>` | Ein gespeichertes Release abrufen und verifizieren |
| `omnitron release prune` | Aufbewahrungsvorschau anzeigen oder Aufbewahrung anwenden |

Verwenden Sie `--help` bei einem Befehl, um dessen vollständigen Optionsumfang anzuzeigen.

## Vorbereitung ohne Beeinträchtigung des laufenden Releases {#prepare-without-damaging-the-running-release}

Die Remote-Anwendungsinstallation verwendet ein separates Verzeichnis, das durch Paketversion und Artifact-Digest identifiziert wird. Eine Neuinstallation einer Paketversion löscht nicht das aktuell laufende Verzeichnis. Eine fehlgeschlagene Übertragung, Archivvalidierung oder Zielprüfung belässt bestehende Anwendungsdateien an Ort und Stelle. Geprüfte Releases installieren bei Ankunft niemals Pakete. Der explizite Legacy-Entwicklungs-Bundle-Pfad verfügt über separate Installations- und Engine-Prüfungen; er ist kein Fallback für ein abgelehntes geprüftes Release.

Der Installationsbeleg protokolliert das unveränderte Anwendungs-SDK und die Nutzdaten, die Producer- und Consumer-Identitäten, das exakte Ausführungsziel sowie die physische Owner-Bindung. Die Wiederverwendung des Belegs eines anderen Owners wird selbst dann abgelehnt, wenn dessen SDK-Bytes übereinstimmen. Die Vorbereitung wertet kein Anwendungsmodul aus. Ein installierter Eintrag muss seine Belegprüfung bestehen, bevor eine Bootstrap-Introspektion oder Skriptausführung erfolgt; ein fehlender oder modifizierter Beleg kann ihn nicht stillschweigend in eine Entwicklungs-App umwandeln.

Für jeden Node müssen alle ausgewählten Artefakte erfolgreich installiert und migriert sein, bevor neue Boot-Definitionen veröffentlicht werden. Schlägt eine Vorbereitung fehl, wird kein Kandidat auf diesem Node aktiviert. Frühere erfolgreiche Migrationen wurden möglicherweise bereits festgeschrieben: Dies ist keine Transaktion über Anwendungsdatenbanken hinweg. Verwenden Sie abwärtskompatible Schema-Änderungen und verifizierte Datenbank-Backups.

Die Veröffentlichung bewahrt Definitionen von Anwendungen außerhalb des ausgewählten Deployments, aktualisiert die Release-Pfade des expliziten Host-Upgrade-Vertrags unter Beibehaltung seiner Hooks und schreibt private Boot-Dateien durch atomares Ersetzen von Dateien. Ein privater Registrierungs-Snapshot auf dem Node unterstützt die Wiederherstellung der vorherigen Konfiguration nach einem Veröffentlichungs- oder Registrierungsfehler. Eine Veröffentlichung mehrerer Dateien kann unterbrochen werden; der Host-Upgrade-Preflight lehnt eine inkonsistente Konfiguration ab. Die Wiederherstellung der Konfiguration beweist für sich genommen noch nicht, dass laufende Prozesse zurückgerollt wurden; prüfen Sie den Anwendungszustand und das Deployment-Ergebnis.

### Vorab-Build vor dem laufenden Checkout {#published-source}

Angenommen, ein sauberer registrierter Checkout muss auf Revision A bleiben, während sein veröffentlichter Branch für Revision B bereit ist. Für eine `xec update stack-auto`-Operation legen Sie ein `publishedSource`-Objekt unter `builder` in einer separaten privaten Richtlinie ab. Es akzeptiert genau drei Felder.

| Feld | Erforderlicher Nachweis |
| --- | --- |
| `localCommit` | Vollständiger SHA von A. Der ausgecheckte Branch, seine lokale Branch-Ref und HEAD müssen übereinstimmen. |
| `commit` | Vollständiger SHA von B, ein anderer Commit, der von A abstammt. Die lokale Remote-Tracking-Ref und der vom Remote beworbene Branch müssen beide auf B zeigen. |
| `remoteSha256` | Kleingeschriebener SHA-256 der genehmigten Fetch-URL, ohne abschließenden Zeilenumbruch. Der Remote muss eine Fetch-URL und eine identische Push-URL haben. |

Der Issuer erstellt einen sauberen Snapshot aus der verifizierten Tracking-Ref und lässt den registrierten Checkout sowie seine Abhängigkeiten unverändert. Eine Änderung an einer der beiden Revisionen oder am Remote vor dem Versand blockiert das Update. Behalten Sie dieselbe Richtlinie für Prüfung, Vorbereitung, Aktivierung und Abgleich nach einer verlorenen Antwort bei. Eine spätere Branch-Änderung gibt keine Auskunft darüber, ob eine versendete Operation ausgeführt wurde. Prüfen Sie deren Beleg, bevor Sie eine weitere Entscheidung treffen.

Dieser Modus schließt `--watch` aus. Lassen Sie `publishedSource` weg, um dem lokalen Branch zu folgen. Für einen Backend-Handoff verifizieren Sie separat alle [historischen Mount-Belege](./backend-handoff.md#historical-mounts).

### Selektive Tests, Issuer-Builds und Offline-Bundles {#selective-tests-and-issuer-builds}

- **Vorschau und Ausführung selektiver Tests:** Zeigen Sie vor dem Start in einer Vorschau an, welche Test-Gates ein Build bei einer fixierten Revision ausführen würde:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (die Übergabe des zurückgegebenen `--test-scope <digest>` bindet den Build an genau diese Auswahl; beachten Sie, dass flache Clones ohne `--test-base`-Historie keine betroffene Menge nachweisen können). Projekte, die selektive Gates implementieren, stellen `scripts/gates.mjs --only=...` bereit. Stacks, die Producer-Artefakte importieren, können zudem `release.requiredProducerGates` in `StackReleaseRequirements` erzwingen.
- **Issuer-Builds und Offline-Registry-Bundles:** Delegieren Sie die Release-Erstellung an einen registrierten Issuer-Node mit `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (oder inspizieren Sie den Build-Plan mit `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Für Linux-x64-Issuer-Builds ohne Live-Registry-Zugriff stellen Sie einen verifizierten Offline-Mirror über `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` bereit.
- **Offline-Web-Subtree- und native `sourceStamp`-Verifizierung:**
  `inspectReleaseArtifact` verifiziert sowohl `subtree: { directory, manifestSha256, artifactSha256 }`
  für statische Web-Builds als auch `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) für native Artefakte.
- **Vendored-SDK-Übernahme und Rollback-Vorbereitung:** Überführen Sie eine saubere Omnitron-Revision
  mit `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` in das Vendor-Verzeichnis
  und übernehmen Sie sie über `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Bevor Sie einen Consumer-Stack auf ein neues Registry-SDK-Release umstellen, bereiten Sie dessen
  Rollback-Snapshot mit `omnitron sdk registry --prepare <candidate> --previous <checkout> --check` vor.

### Unveränderliche Static-Asset-Pools {#immutable-static-asset-pools}

Um `ChunkLoadError` zu vermeiden, wenn Benutzer über Frontend-Deployments hinweg geöffnete Tabs behalten, bewahren Sie frühere gehashte Assets im unveränderlichen Asset-Pool des Hosts unter
`/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` auf:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json
```

Jede Anfrage deklariert den `(project, stack, app)`-Owner und ein SHA-256-Manifest des gesamten Verzeichnisses. Die Veröffentlichung lehnt URL-Kollisionen mit unterschiedlichen Bytes ab, zeichnet ein dauerhaftes ausstehendes Manifest für die Wiederherstellung nach Abstürzen auf und liefert echte `404`-Antworten mit `Cache-Control: no-store` für nicht vorhandene Assets aus (niemals ein SPA-HTML-Fallback). Serverseitige Deployment-Skripte können `RemoteDeployer.carryPreviousBuildForward` (Owner-bezogen), `immutableAssetsRoot(owner)` und `publishLocalAssets` aus `@omnitron-dev/omnitron/operations` verwenden.

### Ein Gateway stagen, während die alte Website Traffic bedient {#prepare-gateway}

Fordern Sie für ein direktes Gateway das Staging während der **ersten** Files-Auslieferung an. Stoppen Sie von einem gebauten Controller-Checkout mit einer geprüften Anwendungsrichtlinie bei der Vorbereitung, um das Ergebnis vor dem Umschalten zu prüfen.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Die Vorbereitung verifiziert den Kandidatenbaum, während die ursprüngliche Website live bleibt. Eine bestehende Vorbereitung behält ihre ursprünglichen Eingaben bei. Bei der Aktivierung prüft der `preserve`-Übergang die laufende Infrastruktur sowie die geprüften Quell- und Zielbäume. Eine Rückkehr prüft außerdem die ausgewählte Generation.

Wenn das Release ein bestehendes OpenResty-Modul ändert, müssen beide Peers `--stage-gateway-lua` unterstützen. Fügen Sie es bei der ersten Vorbereitung zusammen mit `--stage-direct-gateway` hinzu. Es darf sich nur eine reguläre `lua/<name>.lua`-Datei mit dem Modus `0644` im eingehängten Baum ändern. Das Verzeichnis muss im selben Gateway-Container schreibgeschützt eingehängt bleiben.

Während des gehaltenen Stopps verifiziert der Empfänger die eingehängten Bytes, testet die Konfiguration und erlaubt nach der Validierung einen einzigen Reload. Er muss stabile Ersatz-Worker unter demselben Master beobachten. Wenn eine Antwort fehlt oder Worker abweichen, behalten Sie beide Builds, den Stopp-Eintrag und das Empfänger-Journal. Gleichen Sie die Operation vor einer weiteren Aktion ab. Wiederholen Sie den Reload nicht.

Wird ein direkter Gateway-Upload vor der Veröffentlichung abgelehnt, beendet sich die empfangende CLI mit `GATEWAY_UPLOAD_REFUSED` und bewahrt das Empfänger-Journal auf, ohne den Live-Selektor oder laufende Anwendungen zu verändern. Sowohl der Controller als auch die empfangende CLI können einen einzelnen rein statischen Wiederholungsversuch prüfen:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Lassen Sie `--stage-direct-gateway` und `--stage-gateway-lua` bei Prüfung und Wiederholung weg; Xec stellt die ursprünglichen Staging-Eingaben aus dem Vorbereitungs-Journal wieder her. Die Prüfung verifiziert die ursprüngliche Anfrage, beide installierten Anwendungsbäume auf dem Empfänger, den Live-Selektor und den Ablehnungsnachweis (Protokoll 1 prüft den einzelnen unberührten abgelehnten Upload auf Übereinstimmung von Archivgröße und SHA-256; Protokoll 2 verifiziert das typisierte Ablehnungssiegel). Eine Wiederholung stagt nur den statischen Baum, ohne Anwendungen neu zu installieren, den Selektor umzuschalten oder das Gateway neu zu laden.

Für einen lokalen Working-Tree-Stack mit erhaltenen Containern siehe [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway), um eine lokale `lua/*.lua`-Änderung anhand von Git-Commits und live eingehängten Dateien zu prüfen und zu attestieren.

`omnitron fleet publish-assets` bewahrt separat unveränderliche öffentliche Assets auf. Wählen Sie eine Node-ID oder `--local` und geben Sie `--request` mit dem Owner und den fixierten Quell-Inventaren an. Der Beleg meldet hinzugefügte und wiederverwendete Dateien. So bleiben alte gehashte Chunks für Browser über ein Umschalten hinweg verfügbar.

Das Deployment-Protokoll verwendet versteckte Empfängerbefehle, die als registriertes Dienstkonto mit privaten `0600`-Archiv-Deskriptoren (`O_CREAT|O_EXCL|O_NOFOLLOW`, 512 MiB-Limit) und Deskriptor-Identitätsprüfungen vor der Veröffentlichung ausgeführt werden:
`omnitron fleet verify-published` verifiziert beide installierten Anwendungsbäume und den Owner-Nachweis, `omnitron fleet probe-static` prüft das Dienstkonto und das private Sperrverzeichnis, `omnitron fleet receive-static` streamt und validiert das Archiv über stdin, `omnitron fleet review-static` inspiziert den Ablehnungsnachweis schreibgeschützt, `omnitron fleet select-static` prüft oder schaltet den direkten Selektor um, und `omnitron fleet gateway-operation` wickelt eine genehmigte Veröffentlichung ab. Führen Sie den geprüften Deployment-Workflow aus, anstatt diese Worker manuell aufzurufen. Siehe den [Host-Upgrade-Leitfaden](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/HOST-UPGRADES.md).

Für additive PostgreSQL-Migrationen, die das Staging eines kompatiblen Same-SDK-Rückkehr-Releases (`xec recovery-handlers`), die Verifizierung historischer Registry-Migrationsprogramme (`reviewRegistryCliRelease`) und die Koordination eines registrierten PostgreSQL-Daten-Owners (`xec migrate-release`) erfordern, siehe [Geprüfte additive PostgreSQL-Migrationen](./migrations.md#reviewed-additive-postgres-migrations).

### Den nächsten Daemon-Start verifizieren {#verify-daemon-startup}

Vor einem kontrollierten Daemon-Upgrade vergleicht Omnitron das ausliefernde Inventar mit der Konfiguration, die ein neuer Daemon von der Festplatte laden würde. Fehlende Anwendungen oder veraltete Release-Pfade lassen den Preflight fehlschlagen, bevor der Daemon gestoppt wird. Das tatsächliche Node-Executable eines geforkten Daemons wird erfasst und für den kontrollierten Neustart wiederverwendet, ohne den globalen Node-Link des Hosts zu verändern. Systemd-Upgrades bewahren die erfasste Runtime-Bindung der Unit. Anwendungsspezifische Health-Checks müssen nach der Wiederherstellung bestehen.

Neue Nodes ohne Runtime verwenden standardmäßig Node 22.23.4. Bestehende Runtimes werden durch ein Deployment nicht global ersetzt. Prüfen Sie die Engine-Kompatibilität der Anwendung und verwenden Sie eine explizit abgegrenzte Runtime- oder Supervisor-Konfiguration, wenn Sie einen Host upgraden, auf dem andere Software läuft.
