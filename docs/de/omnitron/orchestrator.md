---
sidebar_position: 5
id: "de/omnitron/orchestrator"
slug: "/de/docs/omnitron/orchestrator"
title: "Der Orchestrator"
description: "Die Start-Pipeline pro App – Bootstrap, Fork, Watch und Übergabe."
locale: "de"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "663ff1f555d764bb"
---

# Der Orchestrator {#orchestrator}

Der Orchestrator ist die Start-Pipeline des Daemons pro App. Der
Daemon entscheidet, **wann** eine App gestartet wird; der Orchestrator
kümmert sich um das **Wie** – er lokalisiert den Bootstrap, kompiliert bei
Bedarf TypeScript, löst Abhängigkeiten auf, forkt die passenden
Kindprozesse, verdrahtet die DI, hängt im Entwicklungsmodus einen
File-Watcher an, überwacht Abstürze und fährt alles sauber herunter.

Verifiziert anhand von `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — Top-Level-Service
- `app-handle.ts` — Supervisor-Zustand pro App
- `bootstrap-loader.ts` — lokalisiert und lädt bootstrap.{js,ts}
- `bootstrap-process.ts` — Bootstrap-Einstiegspunkt pro App (Classic)
- `module-worker-process.ts` — Einstiegspunkt pro Prozess (Worker-Modus)
- `classic-launcher.ts` — Fork des Classic-Mode-Bootstraps
- `ts-compiler.ts` — JIT-TypeScript-Kompilierung
- `file-watcher.ts` — Hot-Reload im Entwicklungsmodus
- `dependency-resolver.ts` — Startreihenfolge nach Topologie
- `service-router.ts` — RPC-Routing zu Apps
- `process-janitor.ts` — Bereinigung von verwaisten Prozessen und Zombies
- `build-service.ts` — Produktions-Bundle / Tarball
:::

## Zwei Startmodi {#two-launch-modes}

Der Orchestrator unterstützt zwei unterschiedliche App-Startformen. Der
Modus wird durch die Struktur von `defineSystem(...)` der App sowie die
Exporte von `bootstrap.{js,ts}` bestimmt.

### Classic-Modus {#classic-mode}

Ein einzelner Kindprozess führt die `bootstrap.{js,ts}` der App
durchgängig aus. Der Bootstrap ist für die Erstellung jeder `Application`,
jedes `@Module` sowie für die gesamte interne Subprozess-Verwaltung
verantwortlich.

| Merkmal                        | Verhalten                                                     |
| ------------------------------ | ------------------------------------------------------------- |
| Forks                          | 1 pro App                                                     |
| Arbeitsspeicher                | Alle Titan-Module in einem Prozess                            |
| Startzeit                      | Höher – lädt alles                                            |
| Anwendungsfall                 | Legacy-Apps, monolithische Services                           |
| Absturz-Semantik               | App-weit; der gesamte Bootstrap stürzt ab, Daemon startet neu |

### Module-Worker-Modus (Standard für neue Apps) {#module-worker-mode-default-for-new-apps}

Ein Kindprozess pro `IProcessEntry`, der in
`defineSystem({processes: [...]})` deklariert ist. Jeder Kindprozess
importiert **ausschließlich** die Moduldatei dieses Prozesses und führt
`Application.create(module)` direkt aus.

| Merkmal                        | Verhalten                                                            |
| ------------------------------ | -------------------------------------------------------------------- |
| Forks                          | N – einer pro `IProcessEntry` (× `instances`)                        |
| Arbeitsspeicher                | Minimum pro Prozess – nur das, was das jeweilige Modul verwendet     |
| Startzeit                      | Geringer pro Prozess; insgesamt ähnlich, aber parallelisierbar       |
| Anwendungsfall                 | Moderne Multi-Prozess-Apps, Worker-Pools, Isolationsanforderungen    |
| Absturz-Semantik               | Pro Prozess; der Daemon startet nur den fehlgeschlagenen Prozess neu |

Der Orchestrator wählt den Modus automatisch anhand der Frage aus, ob der
Bootstrap ein `defineSystem()`-Ergebnis mit `processes: [...]`
(Module-Worker-Modus) oder ein klassisches Single-App-Modul
(Classic-Modus) exportiert.

## App-Handle {#app-handle}

`AppHandle` ist der pro App geführte Supervisor-Datensatz im
Orchestrator. Er enthält:

```typescript
class AppHandle {
  readonly entry:      IEcosystemAppEntry;
  readonly mode:       'classic' | 'bootstrap';
  get name():          string;        // entry.name
  // Classic mode only — raw ChildProcess
  childProcess:        ChildProcess | null;
  // Bootstrap mode — PM ProcessSupervisor + per-process workers
  supervisor:          ProcessSupervisor | null;
  // Timer for classic-mode crash restart backoff (cleared on explicit stop)
  crashRestartTimer:   ReturnType<typeof setTimeout> | null;
  // Restart accounting
  restarts:            number;
  // Persisted to the daemon state store
  status: 'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
}
```

Pro App gibt es ein `AppHandle`. Das Handle überdauert Neustarts; die
Referenz auf `childProcess` / `supervisor` wird bei jedem erneuten Start
ersetzt.

## Start-Pipeline {#launch-pipeline}

```mermaid
sequenceDiagram
  participant D as Daemon
  participant Orch as Orchestrator
  participant BL as BootstrapLoader
  participant TSC as TS compiler
  participant DR as DepResolver
  participant CL as Launcher
  participant Child as Child process

  D->>Orch: launch(name)
  Orch->>BL: locate bootstrap path
  alt bootstrap is TypeScript (dev)
    BL->>TSC: compile to ESM
    TSC-->>BL: compiled artefact path
  end
  BL->>BL: import(bootstrap)
  BL-->>Orch: { mode, definition }
  alt mode = bootstrap (module-worker)
    Orch->>DR: resolve startup order
    DR-->>Orch: ordered processes
    loop per process
      Orch->>CL: fork module-worker-process.js
      CL-->>Child: spawn
      Child->>Child: init({bootstrapPath, processName})
      Child->>Child: Application.create(module)
      Child->>Child: onInit → onStart
      Child-->>Orch: ready handshake
    end
  else mode = classic
    Orch->>CL: fork bootstrap-process.js
    CL-->>Child: spawn
    Child->>Child: import(bootstrap)
    Child->>Child: run app
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

Der Ready-Handshake ist verpflichtend – der Daemon betrachtet eine App
erst dann als „laufend“, wenn mindestens ein Kindprozess seine
Bereitschaft gemeldet hat.

## Bootstrap-Loader — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Lokalisiert und lädt das Bootstrap-Modul der App. Auflösungsreihenfolge:

1. Expliziter Pfad aus `IEcosystemAppEntry.bootstrap`.
2. `<cwd>/dist/bootstrap.js` (Produktions-Builds).
3. `<cwd>/src/bootstrap.ts` (Entwicklungsmodus – erfordert TS-Compiler).

Handelt es sich bei der Quelle um TypeScript, wird sie über den
eingebetteten TS-Compiler geleitet. Ist die Quelle bereits kompiliertes
JS, wird sie direkt über `import` geladen.

## TS-Compiler — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Der Deklarations-Reader kompiliert TypeScript-Bootstrap-Definitionen mit
esbuild, sodass reines Node die aktuelle Topologie vor dem Start der
Worker prüfen kann. Deklarationslesevorgänge, Worker-Builds und
überwachte Rebuilds nutzen gemeinsam `runtime-package-resolution.ts`:

- TypeScript-Workspace-Abhängigkeiten werden mitsamt ihren relativen
  Importen, Dekoratoren und Konstruktor-Parameter-Properties kompiliert.
  Reine ESM-Paket-Exporte funktionieren.
- Kompilierte SDK- und Registry-Pakete bleiben extern, wodurch ihre
  installierten Modul- und DI-Identitäten erhalten bleiben. Jeder Import
  behält die aus seinem ursprünglichen Paket ausgewählte Abhängigkeit bei,
  einschließlich der privaten Abhängigkeitsversion einer Bibliothek.
- Externe Pfade sind relativ zum **physischen Ausgabeverzeichnis**. Ein
  registriertes Projekt kann ein Verzeichnis-Symlink sein; Node löst diesen
  Symlink beim Import der Ausgabe auf. Die Verwendung der lexikalischen
  Tiefe würde einen ungültigen Abhängigkeitspfad erzeugen. ESM-Pfade
  bewahren zudem Leerzeichen, `#` und `%` durch URL-Kodierung.

Qualifizieren Sie einen Entwicklungs-Stack über seinen registrierten
Pfad – einschließlich eventueller Symlinks – und nicht nur über den
physischen Checkout. Überprüfen Sie einen Initialstart, eine Bearbeitung
einer gemeinsam genutzten Bibliothek, die einen überwachten Rebuild
auslöst, sowie einen frischen manuellen Neustart nach dem Deaktivieren
des Watchers. Dies prüft dieselbe Kompilierungsrichtlinie, die auch der
residente Owner verwendet.

> Dieses Modul ist `@deprecated` – es wurde durch `BuildService`
> abgelöst, der jeden Einstiegspunkt vorab bündelt. Es bleibt als Fallback
> für den Bootstrap-Loader und zur Kompatibilität mit dem Classic-Launcher
> erhalten.

| Verhalten                                    | Wann                                                                                                                                             |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Frische Kompilierung                         | Kaltstart; Cache-Miss (anhand der `mtime` der Quelle)                                                                                            |
| Zwischengespeicherte Ausgabe wiederverwendet | `mtime` der Quelle seit der letzten Kompilierung unverändert                                                                                     |
| Kompilierungsfehler                          | Werden geworfen – an den Aufrufer durchgereicht                                                                                                  |
| Source-Maps                                  | Werden nicht ausgegeben (`sourcemap: false`)                                                                                                     |
| Ausgabeort                                   | Neben der Quelle als `<name>.omnitron-compiled.mjs` (von Git ignoriert), im Daemon-Pfad nach dem Import gelöscht – kein globales Cache-Verzeichnis |

## Dependency-Resolver — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Liest den Topologiegraphen, der sich aus den `topology`-Deklarationen
(`expose` / `access`) jedes Prozesses ergibt. Berechnet eine
Startreihenfolge, sodass **Provider** vor **Consumern** gestartet werden:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

Ein Prozess, der `topology: { access: ['SomeService'] }` deklariert,
wartet darauf, dass der Prozess, der `topology: { expose: true }` für
`SomeService` deklariert, bereit ist. Zyklen werden erkannt und beim Start
als Konfigurationsfehler gemeldet.

## Service-Router — `service-router.ts` {#service-router--service-routerts}

Leitet RPC-Aufrufe zwischen dem Orchestrator und den einzelnen
App-Prozessen weiter. Wenn `exec({name, service, method, args})` vom
Daemon eintrifft, führt der Router folgende Schritte aus:

1. Sucht das `AppHandle` anhand des App-Namens.
2. Ermittelt den Prozess innerhalb der App, der den angeforderten Service
   hostet (über die erkannte Service-Map).
3. Leitet den Aufruf über den Netron-Transport dieses Prozesses weiter.
4. Gibt das Ergebnis zurück.

Im Pool-Modus (`instances > 1`) verteilt der Router die Aufrufe über
`execute()` des PM-Pools, was die Last anhand einer
Power-of-Two-Choices-(P2C-)Richtlinie auf die Instanzen verteilt.

## File-Watcher — `file-watcher.ts` {#file-watcher--file-watcherts}

Im Entwicklungsmodus (oder wenn `watch` für eine App aktiviert ist)
betreibt der Orchestrator pro App einen `FileWatcher`, der auf Nodes
nativem `fs.watch({ recursive: true })` (nicht chokidar) basiert. Bei
einer Dateiänderung:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Heuristiken:

- **Apps im Bootstrap-Modus überspringen `fs.watch` vollständig.** Ihr
  Import-Graph wird präzise von `BuildService` (esbuild `context.watch`)
  überwacht, der genau weiß, welche Dateien zum Bundle beitragen – ein
  zusätzliches Ausführen von `fs.watch` auf demselben Verzeichnisbaum
  führte zu doppelten, zeitversetzten Neustart-Auslösern (eine
  Hauptursache für Neustart-Stürme im Entwicklungsmodus).
- **Classic- / Nicht-Bootstrap-Apps** erhalten den `fs.watch`-Watcher,
  der bei einer Änderung ein Debouncing durchführt und anschließend
  `restartApp` aufruft.
- Ein fehlendes Watch-Verzeichnis wird auf dem Level **error**
  protokolliert (andernfalls wäre Hot-Reload stillschweigend defekt),
  nicht als warn.

Das Standard-Debounce beträgt **300 ms** und lässt sich pro App über die
`watch`-Konfiguration überschreiben; Speichervorgänge von Editoren
erzeugen häufig mehrere Ereignisse, sodass der Watcher eine Häufung auf
einen einzigen Neustart pro Zeitfenster zusammenfasst.

## Classic-Launcher — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Forkt `bootstrap-process.js` (einen schlanken Wrapper) und wartet auf den
Ready-Handshake. Verwaltet:

- stdio-Piping für die Log-Erfassung.
- Signalweiterleitung (`SIGTERM` → Kindprozess).
- Absturzerkennung durch Beobachtung des Exit-Codes.
- Backoff-Timer für Neustarts nach Abstürzen pro App.

## Module-Worker-Einstiegspunkt — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

Die generische, mit `@Process` kompatible Klasse, die die
PM-Worker-Runtime für jeden modulbasierten Topologie-Eintrag (einen pro
`IProcessEntry`) instanziiert. Der Orchestrator verdrahtet diese über
einen PM-`ProcessSupervisor`, anstatt diese Datei direkt zu forken.
Jeder Worker:

1. Erhält seinen `bootstrapPath` + `processName` über
   `init(bootstrapPath, processName)`.
2. Lädt die Bootstrap-Definition, um den passenden `IProcessEntry` zu
   finden.
3. Importiert die `module`-Datei des Prozesses.
4. Ermittelt den mit `@Service` dekorierten Provider in den Metadaten
   des Moduls.
5. Erstellt eine Titan-`Application` mit dem Modul des Eintrags.
6. Durchläuft den Lebenszyklus (`onInit` → `onStart`).
7. Stellt die Methoden des Services über Netron-RPC bereit und meldet
   seine Bereitschaft.

Eine zentrale Invariante: Der Kindprozess importiert **ausschließlich die
einzelne Moduldatei**, die in `IProcessEntry.module` deklariert ist –
nicht den gesamten Bootstrap –, sodass eine App mit 10 Prozessen 10
disjunkte Teilmengen an Code lädt.

## Titan-Identität und Pfade installierter Anwendungen {#titan-identity-and-installed-application-paths}

Die Anwendung und ihr Bootstrap-Adapter müssen dieselbe physische Titan-Installation auflösen. Zwei Kopien derselben Version exportieren unterschiedliche `Container`-Klassen. Meldet die Dependency Injection einen Identitätskonflikt, prüfen Sie beide Pfade in der Startdiagnose und stellen Sie die eingefrorene Installation der Anwendung wieder her.

Sowohl gekoppelte als auch residente Daemons lösen den Adapter aus den aktuellen Abhängigkeiten der Anwendung auf. Ein neuer Reader läuft einmal pro Anwendungsgeneration, sodass Einzelprozesse und Pool-Worker denselben ausgewählten Adapter nutzen. Ein beschädigter Adapter oder eine abweichende Titan-Installation verhindert den Start. Ist nur Titan installiert, kann die Anwendung einen Owner-Adapter verwenden, der genau dieses Titan auflöst.

Der gekoppelte Modus akzeptiert auch einen einfachen Bootstrap ohne installiertes oder deklariertes Framework-Paket. In diesem Fall stellt der Daemon seinen eigenen Adapter bereit.

Dieses Verhalten wird als Owner-Capability `applicationRuntimeResolution: 1` ausgewiesen und von `omnitron status --json` sowie der gemeinsamen Daemon-Status-API in `execution.ownerCapabilities` gemeldet. Ältere Owner können Node-Paketauflösungen über Anwendungsneustarts hinweg beibehalten. Das Ersetzen von `node_modules` unter demselben absoluten Bootstrap-Pfad kann dann den bisherigen Adapter gegen die neue Anwendung starten. Eine alleinige Aktualisierung des Backends aktualisiert den Resolver des Owners nicht. Stellen Sie das vorherige kohärente Anwendungs-SDK wieder her oder bereiten Sie einen qualifizierten Owner-Übergang mit einer Anwendungspause und einem Rollback vor.

Pausieren Sie für ein Entwicklungs-SDK-Update nur die betroffenen Source-Watcher und Anwendungen, führen Sie die reguläre eingefrorene Abhängigkeitsinstallation durch und starten Sie diese Anwendungen anschließend über Omnitron neu, um ihre Einstiegspunkte neu zu erstellen. Behalten Sie die Watcher-Auswahl anderer Projekte bei. Prüfen Sie die Bereitschaft, bevor Sie die ursprüngliche Auswahl wiederherstellen. Die Qualifizierung muss Upgrade und Rollback unter demselben residenten Owner durchlaufen; ein erfolgreicher Import aus einer frischen Shell deckt dessen zwischengespeicherte Auflösungshistorie nicht ab.

Halten Sie bei einer installierten Anwendung jede Code-Revision und ihre Abhängigkeiten in einem eigenen physischen Verzeichnis. Bewahren Sie die Registrierungs- und Zustandspfade des Projekts. Verifizieren Sie den neuen Start über den bestehenden Owner, wiederholen Sie den regulären Anwendungsstart und testen Sie die Rückkehr zur vorherigen Installation. Prüfen Sie Job-Befehle gesondert, wenn ein geplanter Job seinen eigenen Interpreter startet. Ein regulärer lokaler Entwicklungs-Stack läuft aus seinem Arbeitsverzeichnis.

## Process Janitor — `process-janitor.ts` {#process-janitor--process-janitorts}

Hintergrundbereinigung, die Folgendes aufräumt:

- **Verwaiste Prozesse (Orphans)** — Kindprozesse, deren `AppHandle` nicht mehr existiert (z. B. wenn der Daemon mitten beim Spawn beendet wurde).
- **Zombies** — beendete Kindprozesse, deren Exit-Status noch nicht eingesammelt wurde.

Läuft periodisch und geht niemals so aggressiv vor, dass legitime Kindprozesse beendet werden. Durch den Janitor hinterlässt ein Daemon-Neustart kein Leak verwaister Kind-PIDs.

## Build-Service — `build-service.ts` {#build-service--build-servicets}

Bündelt jeden Prozess-Einstiegspunkt (über esbuild) vorab in das Verzeichnis `.omnitron-build/` der App, sodass der Daemon eine einzelne kompilierte `bootstrap.js` importiert, anstatt den Quellcode bei jedem Start neu zu kompilieren. Dies ist der Runtime-Bundling-Pfad; er steuert außerdem den esbuild-Import-Graph-Watcher für das Hot-Reloading im Bootstrap-Modus.

> Das Deployment-**Tarball** für `omnitron deploy build <app>` folgt einem separaten Pfad: Es läuft über `ArtifactBuilder` (`src/project/artifact-builder.ts`), der das `pnpm build` der App ausführt, Workspace-Abhängigkeiten auflöst und `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz` schreibt. Die CLI meldet den Artefaktpfad, die Version, die Größe und die Prüfsumme.

## Reload-Semantik {#reload-semantics}

`omnitron reload <app>` löst einen **kontrollierten (graceful)** Neustart aus:

- Im **Module-Worker-Modus**: Worker werden nacheinander neu gestartet; die Pool-Größe bleibt durchgehend erhalten; kein Request-Verlust.
- Im **Classic-Modus**: Ein neuer Bootstrap wird parallel geforkt; der alte erhält das Signal zum Leerlaufen (`SIGTERM`), und der neue übernimmt, sobald er Bereitschaft meldet.

Ein Reload unterscheidet sich von einem Restart: Ein Restart stoppt zuerst alles, was zu einer Ausfallzeit führt; ein Reload hält die Kapazität durchgehend online.

## Watch-Steuerung (Operator-API) {#watch-control-operator-api}

Der Service `OmnitronDaemon` stellt Folgendes bereit:

| Methode                                   | Wirkung                                                                  |
| ----------------------------------------- | ------------------------------------------------------------------------ |
| `enableWatch({apps?})`                    | Startet die Überwachung der angegebenen Apps (alle, falls weggelassen)   |
| `disableWatch()`                          | Stoppt alle Datei-Watcher                                                |
| `getWatchStatus()`                        | `{ enabled, apps: [{name, directory}] }`                                 |

Die CLI macht dies implizit über das Flag `--no-watch` bei `omnitron up` zugänglich — zur Laufzeit können Sie dies ohne Neustart umschalten.

## Observability pro App {#per-app-observability}

Jede gestartete App meldet:

- **stdio-Logs** → werden vom Log-Collector-Service des Daemons erfasst.
- **Prozessmetriken** werden vom Daemon gesampelt. Worker-Samples erreichen den Controller über die authentifizierte Replikations-Outbox.
- **Health-Probes** → werden vom Health-Scheduler des Daemons abgerufen.
- **Ready / Shutdown** → IPC-Handshake auf dem Fork-Kanal.

Der Orchestrator instrumentiert jeden Fork, sodass diese Signale automatisch erfasst werden — Apps müssen außer dem Laden der Module `titan-health` / `titan-metrics` nichts explizit verdrahten.

## Fehlerwiederherstellung {#failure-recovery}

| Symptom                                        | Reaktion des Orchestrators                                                       |
| ---------------------------------------------- | -------------------------------------------------------------------------------- |
| Kindprozess endet mit Exit-Code ungleich 0     | Neustart-Richtlinie anwenden; Backoff; `restarts++` persistieren                 |
| Timeout beim Ready-Handshake des Kindprozesses | Als Startfehler behandeln; Backoff; bis zu `maxRestarts` erneut versuchen        |
| Abweichende Container-Identität                | Fehler melden; App als `crashed` markieren; kein automatischer Neuversuch        |
| TS-Kompilierungsfehler                         | Fehler melden; im Dev-Modus versucht der Watcher es beim nächsten Speichern erneut |
| Bootstrap-Modul nicht gefunden                 | Als `crashed` markieren; Fehler des Loaders melden                               |
| Janitor findet verwaisten Prozess              | Verwaisten Prozess mit `SIGKILL` beenden; protokollieren                         |

## Anti-Patterns {#anti-patterns}

- **Ein einziger riesiger Bootstrap mit vielen `@Module`s im Classic-Modus.** Lädt alles in einem Prozess. Bevorzugen Sie den Module-Worker-Modus mit einem Prozess pro Aufgabenbereich.
- **Manuelles Eingreifen in die Daemon-State-DB, um eine abgestürzte App zu entfernen.** Verwenden Sie `omnitron stop project/stack/app`, um die betroffene Anwendung zu adressieren.
- **Datei-Watcher in der Produktion.** Verschwendet CPU und birgt das Risiko eines versehentlichen Hot-Reloads in der Produktion bei einem Konfigurations-Push. Produktions-Ökosysteme sollten `watch.enabled: false` setzen.
- **Zyklische Topologie-Deklarationen.** Der Dependency-Resolver erkennt Zyklen und verweigert den Start. Refaktorieren Sie, um den Zyklus aufzubrechen (häufig durch Einführung eines gemeinsamen Interface-Moduls, das beide Seiten importieren).
- **Mischen von Classic- und Worker-Modus innerhalb einer App.** Entscheiden Sie sich für einen Modus. Der Orchestrator kann beide Modi parallel ausführen, jedoch nur über verschiedene Apps hinweg — innerhalb einer App gilt der Modus global.

## Stopp-Bestätigungen {#stop-acknowledgements}

Eine Anwendung wird erst dann als `stopped` markiert, nachdem ihr Supervisor, ihre Classic-Prozessgruppe und ihre Topologie-Pools die Beendigung bestätigt haben. Fehlgeschlagene Pools behalten ihre Handles zur Wiederherstellung. Der Classic-Launcher nutzt Titans Hilfsfunktion zur Prozessbeendigung; ein gesendetes Signal oder eine abgelaufene Wartezeit kann nicht als erfolgreicher Stopp gewertet werden.

Der Infrastruktur-Teardown meldet fehlgeschlagene Container und behält die Stack-Eigentümerschaft sowie Port-Reservierungen bei, bis das Entfernen erfolgreich war. Der Xec-Docker-Adapter löst einen Namen in eine unveränderliche Container-ID auf und prüft nach dem Entfernen dessen Abwesenheit. Ein ersetzter Name, ein nicht verfügbarer Daemon oder eine abgelehnte Anfrage stellt einen expliziten Fehler dar.

Der Xec-Docker-Adapter wahrt die angeforderte Stopp-Schonfrist (Grace Period) und räumt Zeit für die Transportbestätigung ein. Läuft die Frist ab, ist das Ergebnis unbekannt. Untersuchen Sie den Container anhand seiner ursprünglichen ID, bevor Sie einen erneuten Versuch starten oder eskalieren.

Das Zurückziehen von RPC-Services ist Teil der Bestätigung. Ein fehlgeschlagenes Zurückziehen behält seinen Router für einen erneuten Versuch bei, während die Prozessbeendigung weiterhin läuft. Zerstörte Pools weisen verspätete Hintergrund-Spawns ab; die Zerstörung ist endgültig.

Der Owner speichert pro Projekt/Stack einen SQLite-Fence mit FULL-Durability. Er bindet den Stopp an exakte Handle-Generationen und eine Operations-Identität. Eine automatische Wiederaufnahme kann einen gezielten Stopp nicht aufheben. Siehe [bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops) für Controller-/Node-Quittungen, Rollout-Voraussetzungen und verbleibende Allokationslimits.

## Siehe auch {#see-also}

- [Daemon](./daemon.md) — was den Orchestrator aufruft
- [Architektur](./architecture.md) — wo sich der Orchestrator einordnet
- [titan-pm](../titan/modules/pm.mdx) — der Prozess-Manager, auf dem der Orchestrator aufbaut
- [Service-Referenz](./services-reference.md) — `OmnitronDaemon.exec` routet über den Service-Router
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
