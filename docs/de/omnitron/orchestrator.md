---
sidebar_position: 5
id: "de/omnitron/orchestrator"
slug: "/de/docs/omnitron/orchestrator"
title: "Orchestrierung"
description: "Die Startpipeline pro App — Bootstrap, Fork, Watch und Hand-off."
locale: "de"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "616b8d8d033c30ca"
---

# Orchestrierung {#orchestrator}

Der Orchestrator ist die Startpipeline des Daemons pro App. Der
Daemon entscheidet, **wann** eine App gestartet wird; der Orchestrator
kümmert sich um das **Wie** — er ermittelt die Bootstrap-Datei, kompiliert
bei Bedarf TypeScript, löst Abhängigkeiten auf, forkt die passenden
Kindprozesse, verdrahtet die DI, hängt im Dev-Modus einen File-Watcher
an, überwacht Abstürze und fährt sauber herunter.

Verifiziert anhand von `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — Top-Level-Service
- `app-handle.ts` — Supervisor-Zustand pro App
- `bootstrap-loader.ts` — ermittelt + lädt bootstrap.{js,ts}
- `bootstrap-process.ts` — Bootstrap-Einstiegspunkt pro App (Classic-Modus)
- `module-worker-process.ts` — Einstiegspunkt pro Prozess (Worker-Modus)
- `classic-launcher.ts` — Forken des Classic-Mode-Bootstraps
- `ts-compiler.ts` — JIT-TypeScript-Kompilierung
- `file-watcher.ts` — Hot Reload im Dev-Modus
- `dependency-resolver.ts` — Startreihenfolge nach Topologie
- `service-router.ts` — RPC-Routing zu Apps
- `process-janitor.ts` — Bereinigung von verwaisten Prozessen und Zombies
- `build-service.ts` — Produktions-Bundle / Tarball
:::

## Zwei Startmodi {#two-launch-modes}

Der Orchestrator unterstützt zwei unterschiedliche App-Startvarianten. Der
Modus wird strikt anhand der `IEcosystemAppEntry`-Deklaration gewählt:
Einträge mit `bootstrap` laufen im **Bootstrap-Modus (Module-Worker-Modus)**,
während Einträge mit `script` im **Classic-Modus** laufen.

### Classic-Modus {#classic-mode}

Ein einzelner Kindprozess führt die `script`-Datei des Eintrags direkt
in einer abgekoppelten Prozessgruppe aus. Dieser Einstiegspunkt ist dafür
verantwortlich, jede `Application`, jedes `@Module` sowie jede interne
Subprozess-Verwaltung selbst zu erstellen.

| Eigenschaft                    | Verhalten                                                               |
| ------------------------------ | ----------------------------------------------------------------------- |
| Forks                          | 1 pro App                                                               |
| Speicher                       | Alle Titan-Module in einem Prozess                                      |
| Startzeit                      | Höher — lädt alles                                                      |
| Anwendungsfall                 | Legacy-Apps, monolithische Services                                     |
| Absturzsemantik                | App-weit; der gesamte Prozess beendet sich, der Daemon startet ihn neu  |

### Module-Worker-Modus (Standard für neue Apps) {#module-worker-mode-default-for-new-apps}

Ein Kindprozess pro `IProcessEntry`, der in
`defineSystem({processes: [...]})` deklariert ist. Jeder Kindprozess
importiert **ausschließlich** die Moduldatei dieses Prozesses und führt
direkt `Application.create(module)` aus.

| Eigenschaft                    | Verhalten                                                                    |
| ------------------------------ | ---------------------------------------------------------------------------- |
| Forks                          | N — einer pro `IProcessEntry` (× `instances`)                                |
| Speicher                       | Minimum pro Prozess — nur das, was dieses Modul verwendet                    |
| Startzeit                      | Geringer pro Prozess; insgesamt möglicherweise ähnlich, aber parallelisierbar |
| Anwendungsfall                 | Moderne Multi-Prozess-Apps, Worker-Pools, Isolationsanforderungen            |
| Absturzsemantik                | Pro Prozess; der Daemon startet nur den ausgefallenen Prozess neu            |

Setzen Sie `bootstrap` in `IEcosystemAppEntry` für den Module-Worker-Modus
(`defineSystem` mit `processes: [...]`) oder `script` für den klassischen
Einzelprozess-Modus.

## App-Handle {#app-handle}

`AppHandle` ist der pro App geführte Supervisor-Datensatz im
Orchestrator. Er enthält:

```typescript
class AppHandle {
  get entry():         IEcosystemAppEntry; // updated via redefine()
  readonly mode:       'classic' | 'bootstrap';
  get name():          string;             // entry.name
  // Classic mode only — raw ChildProcess
  childProcess:        ChildProcess | null;
  // Bootstrap mode — PM ProcessSupervisor + per-process workers
  supervisor:          ProcessSupervisor | null;
  // Restart accounting (classic crash-restart cooldown timers live on OrchestratorService.coolDownTimers)
  restarts:            number;
  // Persisted to the daemon state store
  status: 'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
}
```

Ein `AppHandle` pro App. Das Handle überdauert Neustarts; die Referenz
auf `childProcess` / `supervisor` wird bei jedem Neustart ersetzt.

## Startpipeline {#launch-pipeline}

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
    Orch->>CL: fork entry.script (detached group)
    CL-->>Child: spawn
    Child->>Child: run script
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

Der Ready-Handshake ist obligatorisch — der Daemon betrachtet eine App erst
dann als „laufend“, wenn mindestens ein Kindprozess seine Bereitschaft meldet.

## Bootstrap-Loader — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Lädt den explizit in `IEcosystemAppEntry.bootstrap` deklarierten
`bootstrapPath`. Wenn `bootstrapPath` in der Produktion auf `/src/<rel>.ts`
verweist und das entsprechende Build-Ergebnis `/dist/<rel>.js` existiert,
bildet `bootstrap-loader.ts` automatisch auf diese kompilierte Datei ab
(`toCompiledPath()`); nicht deklarierte Dateien `<cwd>/dist/bootstrap.js`
oder `<cwd>/src/bootstrap.ts` werden nicht automatisch erkannt.

Handelt es sich bei der aufgelösten Datei um TypeScript, wird sie über den
eingebetteten TS-Compiler geleitet. Ist es bereits kompiliertes JS, wird
sie direkt per `import` geladen.

## TS-Compiler — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Der Declaration-Reader kompiliert TypeScript-Bootstrap-Definitionen mit
esbuild, sodass reines Node die aktuelle Topologie vor dem Starten der
Worker prüfen kann. Declaration-Reads, Worker-Builds und überwachte
Rebuilds teilen sich `runtime-package-resolution.ts`:

- TypeScript-Workspace-Abhängigkeiten werden mit ihren relativen Imports,
  Dekoratoren und Konstruktor-Parameter-Properties kompiliert. Reine
  ESM-Package-Exports funktionieren.
- Kompilierte SDK- und Registry-Pakete bleiben extern und behalten ihre
  installierte Modul- und DI-Identität. Jeder Import behält die aus seinem
  ursprünglichen Paket ausgewählte Abhängigkeit bei, einschließlich der
  privaten Abhängigkeitsversion einer Bibliothek.
- Externe Pfade sind relativ zum **physischen Ausgabeverzeichnis**. Ein
  registriertes Projekt kann ein Verzeichnis-Symlink sein; Node löst
  diesen Symlink beim Importieren der Ausgabe auf. Die Verwendung der
  lexikalischen Tiefe würde zu einem ungültigen Abhängigkeitspfad führen.
  ESM-Pfade bewahren zudem Leerzeichen, `#` und `%` durch URL-Codierung.

Qualifizieren Sie einen Entwicklungs-Stack über seinen registrierten Pfad —
einschließlich etwaiger Symlinks — und nicht nur über den physischen
Checkout. Überprüfen Sie einen initialen Start, eine Änderung an einer
gemeinsam genutzten Bibliothek, die einen überwachten Rebuild auslöst,
sowie einen frischen manuellen Neustart nach dem Deaktivieren von Watch.
Dies prüft dieselbe Kompilierungsrichtlinie, die auch vom residenten Owner
verwendet wird.

| Verhalten                          | Wann                                                                                     |
| ---------------------------------- | ---------------------------------------------------------------------------------------- |
| Frische Kompilierung               | Bei jedem `compileBootstrap`-Aufruf (kein mtime-Cache und keine Wiederverwendung über Starts hinweg) |
| Kompilierungsfehler                | Werden ausgelöst — an den Aufrufer durchgereicht                                         |
| Source Maps                        | Extern (`sourcemap: 'external'`), wenn `onInputs` übergeben wird; andernfalls `false`    |
| Ausgabeort                         | Neben der Quelldatei als exklusive `0o600`-Dotfile `.${name}.<uuid>.omnitron-compiled.mjs` (von Git ignoriert), wird beim Release / Prozessende entfernt — kein globales Cache-Verzeichnis |

## Dependency-Resolver — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Liest den Topologie-Graphen aus, der durch die `topology`-Deklarationen
(`expose` / `access`) jedes Prozesses vorgegeben wird. Berechnet eine
Startreihenfolge, sodass **Provider** vor **Consumern** starten:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

Ein Prozess, der `topology: { access: ['SomeService'] }` deklariert,
wartet darauf, dass der Prozess, der `topology: { expose: true }` für
`SomeService` deklariert, bereit ist. Zyklen werden erkannt und beim
Start als Konfigurationsfehler gemeldet.

## Service-Router — `service-router.ts` {#service-router--service-routerts}

Routet RPC-Aufrufe zwischen dem Orchestrator und einzelnen
App-Prozessen. Wenn `exec({name, service, method, args})` vom Daemon
eintrifft, geht der Router wie folgt vor:

1. Sucht das `AppHandle` anhand des App-Namens.
2. Findet den Prozess innerhalb der App, der den angeforderten Service
   hostet (über die ermittelte Service-Map).
3. Leitet den Aufruf als Proxy über den Netron-Transport dieses Prozesses
   weiter.
4. Gibt das Ergebnis zurück.

Im Pool-Modus (`instances > 1`) leitet der Router über `execute()` des
PM-Pools weiter, was die Last mithilfe einer
Power-of-Two-Choices-Strategie (P2C) auf die Instanzen verteilt.

## File-Watcher — `file-watcher.ts` {#file-watcher--file-watcherts}

Im Dev-Modus (oder wenn `watch` für eine App aktiviert ist) betreibt der
Orchestrator pro App einen `FileWatcher`, der auf Nodes nativem
`fs.watch({ recursive: true })` basiert (nicht auf chokidar). Bei einer
Dateiänderung:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Heuristiken:

- **Apps im Bootstrap-Modus überspringen `fs.watch` vollständig.** Ihr
  Import-Graph wird präzise durch `BuildService` (esbuild
  `context.watch`) überwacht, der genau weiß, welche Dateien zum Bundle
  beitragen — `fs.watch` zusätzlich auf demselben Verzeichnisbaum
  auszuführen, erzeugte doppelte, zeitversetzte Neustart-Trigger (eine
  Hauptursache für Neustart-Stürme im Dev-Modus).
- **Classic- / Nicht-Bootstrap-Apps** erhalten den `fs.watch`-Watcher,
  der bei einer Änderung nach einem Debounce `restartApp` aufruft.
- Ein fehlendes Watch-Verzeichnis wird auf Ebene **error** protokolliert
  (Hot Reload ist sonst stillschweigend defekt), nicht als warn.
- **Compile-before-stop & Watch-Vorfälle:** Vor dem Stoppen der laufenden
  Generation bereitet der Execution-Owner alle Prozess-Bundles vor (oder
  kompiliert Classic-TypeScript bzw. führt eine Node-Syntaxprüfung für
  Classic-JavaScript durch). Ein fehlgeschlagener Build lässt die laufende
  PID und die Watch-Registrierung intakt, zeichnet ein strukturiertes
  `SourceWatchReading` auf (`build.state`, `attempt`, `accepted` und
  bereinigtes `issue`, das von `omnitron watch status` und der Console
  angezeigt wird) und entfernt eigene temporäre kompilierte
  Einstiegspunkte beim Beenden des Kindprozesses.

Der Standard-Debounce beträgt **300 ms** und lässt sich pro App über die
`watch`-Konfiguration überschreiben; beim Speichern im Editor entstehen
oft mehrere Ereignisse, sodass der Watcher einen Burst zu einem einzigen
Neustart pro Zeitfenster zusammenfasst.

## Classic-Launcher — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Forkt `entry.script` direkt in einer abgekoppelten Prozessgruppe
(kompiliert `.ts` über esbuild mit einem `tsx`-Fallback) und wartet auf
Bereitschaft. Verwaltet:

- stdio-Piping für die Log-Erfassung.
- Signal-Weiterleitung (`SIGTERM` → Kindprozess).
- Absturzerkennung durch Beobachtung des Exit-Codes sowie Bereinigung
  eigener temporärer kompilierter Einstiegspunkte beim Beenden des
  Kindprozesses (wird vom File-Watcher ignoriert; Cooldown-Backoff-Timer
  für Classic-Absturz-Neustarts werden von
  `OrchestratorService.coolDownTimers` verwaltet).

## Module-Worker-Einstiegspunkt — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

Die generische `@Process`-kompatible Klasse, die die PM-Worker-Runtime
für jeden modulbasierten Topologie-Eintrag instanziiert (eine pro
`IProcessEntry`). Der Orchestrator verdrahtet diese über einen
PM-`ProcessSupervisor`, statt diese Datei direkt zu forken. Jeder Worker:

1. Erhält seinen `bootstrapPath` + `processName` über
   `init(bootstrapPath, processName)`.
2. Lädt die Bootstrap-Definition, um den passenden `IProcessEntry` zu
   finden.
3. Importiert die `module`-Datei des Prozesses.
4. Ermittelt den mit `@Service` dekorierten Provider in den Metadaten
   des Moduls.
5. Erstellt eine Titan-`Application` mit dem Modul des Eintrags.
6. Durchläuft den Lebenszyklus (`onInit` → `onStart`; wenn
   `activation: 'after-ready'` deklariert ist, liefert
   `hooks.prepare(app, signal)` eine `PreparedOperation`, und der Owner
   verifiziert alle Worker und Probes vor dem Aufruf von `claim` sowie
   erneut vor `activate`, wobei vorbereitete Arbeit vor der Freigabe des
   Providers geleert wird).
7. Stellt die Methoden des Services über Netron-RPC bereit und meldet
   Bereitschaft.

Eine zentrale Invariante: Der Kindprozess importiert die **einzelne
Moduldatei**, die in `IProcessEntry.module` deklariert ist — nicht das
gesamte Bootstrap —, sodass eine App mit 10 Prozessen 10 disjunkte
Code-Teilmengen lädt.

## Beobachtung interner Servicegruppen {#internal-service-group-observation}

Wenn eine installierte Bootstrap-Anwendung von einer
[isolierten internen Servicegruppe](./infrastructure.md#isolated-internal-service-groups)
(`docker.network: { name, internal: true }`) abhängt, propagiert der Controller
`managedServiceGroups` in die Node-Allokation und der Execution Owner
hängt vor dem Starten der Worker ein vom Owner generiertes `internalServices` (`InternalServicePlan`) an
(wird abgelehnt, wenn es direkt in der Projekteingabe deklariert wird):

- **Pinning und erzwungene Kritikalität:** Vor dem Starten der Worker pinnt
  der Owner die Container, Rootless-Volumes, den Probe-Befehl und die
  Loopback-Endpunkte jeder internen Gruppe und erzwingt für jeden überwachten Prozess in dieser Anwendung
  `critical: true`. Dasselbe Pinning wird vor `activation: 'after-ready'`
  `claim` und `activate` erneut geprüft.
- **Owner-gebundene Worker-IPC (`RUNTIME_CONTEXT.observeInternalGroup`):**
  Verifizierte installierte Worker erhalten
  `observeInternalGroup(group): Promise<RuntimeInternalGroupObservation>` auf
  `InstalledRuntimeContext` (`@omnitron-dev/omnitron/runtime`), gestützt durch
  eine reservierte Parent-Child-IPC (`omnitron:observe-internal-services`, maximal eine
  laufende Anfrage gleichzeitig pro Worker, 12-Sekunden-Timeout, Abbruch beim Herunterfahren,
  strikt auf den besitzenden Fork beschränkt).
- **Bestätigte Peer-Bereitschaft (`workersReady`):** `workersReady` ist nur dann `true`,
  wenn der anfragende Worker, jeder Geschwister-Worker über alle Prozess-Pools hinweg
  sowie deren verifiziertes Launch-Release sowohl vor als auch nach der
  Überprüfung der internen Gruppe als online bestätigt wurden. Dadurch können Worker Hintergrundaufgaben zurückhalten, bis
  die gesamte Generation aktiv ist. Owner, die diesen Vertrag unterstützen, kündigen
  `internalServiceObservation: 1` in `execution.ownerCapabilities` an.

## Titan-Identität und Pfade installierter Anwendungen {#titan-identity-and-installed-application-paths}

Die Anwendung und ihr Bootstrap-Adapter müssen auf dieselbe physische Titan-Installation auflösen. Zwei Kopien derselben Version exportieren unterschiedliche `Container`-Klassen. Wenn die Dependency Injection eine Identitätsabweichung meldet, prüfen Sie beide Pfade in der Startdiagnose und stellen Sie die eingefrorene Installation der Anwendung wieder her.

Sowohl gekoppelte als auch residente Daemons lösen den Adapter aus den aktuellen Abhängigkeiten der Anwendung auf. Ein frischer Reader läuft einmal pro Anwendungsgeneration, sodass Einzelprozesse und Pool-Worker denselben gewählten Adapter teilen. Ein beschädigter Adapter oder eine andere Titan-Installation verhindert den Start. Wenn nur Titan installiert ist, kann die Anwendung einen Owner-Adapter verwenden, der auf dasselbe Titan auflöst.

Der gekoppelte Modus akzeptiert auch ein einfaches Bootstrap ohne installiertes oder deklariertes Framework-Paket. In diesem Fall stellt der Daemon seinen eigenen Adapter bereit.

Dieses Verhalten wird als Owner-Fähigkeit `applicationRuntimeResolution: 1` angekündigt und von `omnitron status --json` sowie der gemeinsamen Daemon-Status-API in `execution.ownerCapabilities` gemeldet. Ältere Owner können Node-Paketauflösungen über Anwendungsneustarts hinweg beibehalten. Das Ersetzen von `node_modules` unter demselben absoluten Bootstrap-Pfad kann dann den vorherigen Adapter gegen die neue Anwendung starten. Eine alleinige Aktualisierung des Backends aktualisiert den Resolver des Owners nicht. Stellen Sie das vorherige kohärente Anwendungs-SDK wieder her oder bereiten Sie einen qualifizierten Owner-Übergang mit einer Anwendungspause und einem Rollback vor.

Pausieren Sie bei einer Aktualisierung des Entwicklungs-SDKs nur die betroffenen Source-Watcher und Anwendungen, führen Sie die reguläre eingefrorene Abhängigkeitsinstallation durch und starten Sie diese Anwendungen anschließend über Omnitron neu, um ihre Einstiegspunkte neu zu erstellen. Behalten Sie die Watcher-Auswahl anderer Projekte bei. Verifizieren Sie die Bereitschaft, bevor Sie die ursprüngliche Auswahl wiederherstellen. Die Qualifizierung muss Upgrade und Rollback unter einem einzigen residenten Owner durchlaufen; ein erfolgreicher Import aus einer frischen Shell deckt dessen zwischengespeicherte Auflösungshistorie nicht ab.

Bewahren Sie bei einer installierten Anwendung jede Code-Revision und ihre Abhängigkeiten in einem eigenen physischen Verzeichnis auf. Behalten Sie die Registrierungs- und Zustandspfade des Projekts bei. Verifizieren Sie den neuen Start über den bestehenden Owner, wiederholen Sie den regulären Anwendungsstart und testen Sie die Rückkehr zur vorherigen Installation. Prüfen Sie Job-Befehle separat, wenn ein geplanter Job seinen eigenen Interpreter startet. Ein regulärer lokaler Entwicklungs-Stack führt seinen Arbeitsbaum aus.

## Process Janitor — `process-janitor.ts` {#process-janitor--process-janitorts}

Hintergrund-Sweep, der Folgendes bereinigt:

- **Orphans** — Kindprozesse, deren `AppHandle` nicht mehr
  existiert (z. B. weil der Daemon mitten im Spawn beendet wurde).
- **Zombies** — beendete Kindprozesse, deren Exit-Status noch nicht
  eingesammelt wurde.

Läuft periodisch; niemals so aggressiv, dass legitime
Kindprozesse beendet würden. Die Existenz des Janitors stellt sicher, dass ein Daemon-Neustart
kein Leck verwaister Kind-PIDs hinterlässt.

## Build-Service — `build-service.ts` {#build-service--build-servicets}

Bündelt jeden Prozess-Einstiegspunkt vorab (über esbuild) in das
Verzeichnis `.omnitron-build/` der Anwendung, sodass der Daemon eine einzelne
kompilierte `bootstrap.js` importiert, anstatt den Quellcode bei jedem Start neu zu kompilieren.
Dies ist der Runtime-Bundling-Pfad; er steuert außerdem den esbuild-Import-Graph-Watcher,
der für Hot Reload im Bootstrap-Modus verwendet wird.

> Der Deployment-**Tarball** für `omnitron deploy build <app>` folgt
> einem separaten Pfad: Er läuft über `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), der `pnpm build` der Anwendung ausführt,
> Workspace-Abhängigkeiten auflöst und
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz` schreibt. Die
> CLI meldet den Artefaktpfad, die Version, die Größe und die Prüfsumme.

## Reload-Semantik {#reload-semantics}

`omnitron reload <app>` löst, sofern unterstützt, ein Rolling Reload aus:

- Im **Module-Worker-Modus**: `ProcessSupervisor.restartChild()` startet jeden
  deklarierten Kindprozess sequenziell neu und **stoppt beim ersten Fehler eines Kindprozesses,
  bei einer Identitätsänderung oder beim 30-Sekunden-Health-Timeout**, anstatt mit den nachfolgenden
  Kindprozessen fortzufahren. Multi-Instanz-Pools (`instances > 1`)
  lassen bestehende Worker auslaufen (Drain), während Ersatz-Worker bereitgestellt werden; Einzelinstanz-Kindprozesse stoppen
  und starten mit einer kurzen Unterbrechung neu.
- Im **Classic-Modus** (oder bei jeder App ohne Supervisor): fällt direkt auf
  `restartApp(name)` zurück (Stopp, dann Start — kein paralleler Fork).

(Das Weglassen von `<app>` bei `omnitron reload` ruft `restartAll()` auf.)

## Watch-Steuerung (Operator-API) {#watch-control-operator-api}

Der `OmnitronDaemon`-Service stellt Folgendes bereit:

| Methode                                                           | Auswirkung                                                                                                                           |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `enableWatch({apps?})`                                            | Überwachung der angegebenen Apps starten (alle, wenn weggelassen) → `{ watching: WatchedApplication[] }`                            |
| `disableWatch()`                                                  | Alle Datei-Watcher stoppen                                                                                                           |
| `getWatchStatus()`                                                | `{ enabled, watching, reason?, apps: WatchedApplication[] }`, wobei jeder Eintrag `{ name, directory, generation, definitionRevision }` trägt |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Quellcode-Überwachung pro App mit Quittungen inspizieren, pausieren oder fortsetzen                                                  |

Die CLI stellt diese Funktionen implizit über das Flag `--no-watch`
bei `omnitron up` bereit — zur Laufzeit können Sie ohne Neustart umschalten.

## Observability pro App {#per-app-observability}

Jede gestartete App meldet:

- **stdio-Logs** → werden vom Log-Collector-Service des Daemons erfasst.
- **Prozessmetriken** werden vom Daemon abgetastet. Worker-Samples erreichen den Controller über die authentifizierte Replikations-Outbox.
- **Health-Probes** → werden vom Health-Scheduler des Daemons abgerufen.
- **Ready / Shutdown** → IPC-Handshake über den Fork-Kanal.

Der Orchestrator instrumentiert jeden Fork, sodass diese Signale
automatisch erfasst werden — Apps müssen abgesehen vom
Laden der Module `titan-health` / `titan-metrics` nichts explizit verdrahten.

## Fehlerbehebung und Wiederherstellung {#failure-recovery}

| Symptom                                          | Reaktion des Orchestrators                                                              |
| ------------------------------------------------ | --------------------------------------------------------------------------------------- |
| Kindprozess beendet sich mit Exit-Code ungleich null | Neustartrichtlinie anwenden; Backoff; `restarts++` persistieren                         |
| Timeout des Kindprozesses beim Ready-Handshake   | Als Startfehler behandeln; Backoff; bis zu `maxRestarts` wiederholen                    |
| Abweichung der Container-Identität               | Fehler melden; App als `crashed` markieren; kein automatischer Wiederholungsversuch     |
| TS-Kompilierungsfehler                           | Fehler melden; im Dev-Modus versucht der Watcher beim nächsten Speichern erneut         |
| Bootstrap-Modul nicht gefunden                   | Als `crashed` markieren; Fehler vom Loader melden                                       |
| Janitor findet verwaisten Prozess (Orphan)       | `SIGKILL` an den Orphan senden; protokollieren                                          |

## Anti-Patterns {#anti-patterns}

- **Ein einziges riesiges Bootstrap mit vielen `@Module`s im Classic-Modus.**
  Lädt alles in einen einzigen Prozess. Bevorzugen Sie den Module-Worker-Modus mit
  einem Prozess pro Aufgabenbereich.
- **Manuelles Manipulieren der Daemon-Zustandsdatenbank, um eine abgestürzte App zu entfernen.** Verwenden Sie
  `omnitron stop project/stack/app`, um die betroffene Anwendung anzusprechen.
- **Datei-Watcher in der Produktion.** Verschwendet CPU-Zeit und birgt das Risiko
  eines versehentlichen Hot-Reloads in der Produktion bei einem Konfigurations-Push. Produktionsökosysteme
  sollten `watch: false` am Stack- oder App-Eintrag setzen
  (oder den Daemon mit `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1` starten).
- **Zyklische Topologie-Deklarationen.** Der Abhängigkeits-Resolver
  erkennt Zyklen und verweigert den Start. Strukturieren Sie um, um den
  Zyklus aufzubrechen (häufig: ein gemeinsames Interface-Modul einführen, das beide
  Seiten importieren).
- **Mischen von Classic- und Worker-Modus in einer App.** Entscheiden Sie sich für einen Modus. Der
  Orchestrator kann beide Modi nebeneinander ausführen, jedoch nur über verschiedene
  Apps hinweg — innerhalb einer App gilt der Modus global.

## Stopp-Bestätigungen {#stop-acknowledgements}

Eine Anwendung wird erst dann als `stopped` markiert, wenn ihr Supervisor, ihre Classic-Prozessgruppe
und ihre Topologie-Pools die Beendigung bestätigen. Fehlgeschlagene Pools behalten ihre Handles zur
Wiederherstellung. Der Classic-Launcher verwendet Titans Hilfsfunktion zur Prozessbeendigung; ein gesendetes
Signal oder eine abgelaufene Wartezeit kann nicht als erfolgreicher Stopp gewertet werden.

Der Infrastruktur-Abbau meldet fehlgeschlagene Container und behält die Stack-Eigentümerschaft sowie
Port-Reservierungen bei, bis die Entfernung erfolgreich ist. Der Xec-Docker-Adapter löst einen Namen
in eine unveränderliche Container-ID auf und prüft nach der Entfernung deren Abwesenheit. Ein ersetzter Name,
ein nicht verfügbarer Daemon oder eine abgelehnte Anfrage stellt einen expliziten Fehler dar.

Der Xec-Docker-Adapter wahrt die angeforderte Stopp-Schonfrist (Grace Period) und gewährt
Zeit für die Transport-Bestätigung. Läuft die Frist ab, ist das Ergebnis
unbekannt. Prüfen Sie den Container anhand seiner ursprünglichen ID, bevor Sie es erneut versuchen oder
eskalieren.

Der Widerruf von RPC-Services ist Teil der Bestätigung. Ein fehlgeschlagener Widerruf behält
seinen Router für einen erneuten Versuch bei, während die Prozessbeendigung weiterhin läuft. Zerstörte Pools lehnen
verspätete Hintergrund-Spawns ab; die Zerstörung ist endgültig.

Der Owner speichert ein SQLite-Fence mit FULL-Durability pro Projekt/Stack. Es bindet den Stopp
an exakte Handle-Generationen und eine Operationsidentität. Eine automatische Wiederaufnahme kann
einen bewussten Stopp nicht aufheben. Siehe [bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops)
für Controller-/Node-Quittungen, Rollout-Voraussetzungen und verbleibende Allokationslimits.

## Siehe auch {#see-also}

- [Daemon](./daemon.md) — was den Orchestrator aufruft
- [Architektur](./architecture.md) — wo sich der Orchestrator einfügt
- [titan-pm](../titan/modules/pm.mdx) — der Prozessmanager, auf dem der
  Orchestrator aufbaut
- [Service-Referenz](./services-reference.md) — `OmnitronDaemon.exec`
  routet über den Service-Router
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
