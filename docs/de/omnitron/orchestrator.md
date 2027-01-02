---
sidebar_position: 5
id: "de/omnitron/orchestrator"
slug: "/de/docs/omnitron/orchestrator"
title: "Der Orchestrator"
description: "Die Start-Pipeline pro App – Bootstrap, Fork, Watch und Übergabe."
locale: "de"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "9d558d7902eb47d5"
---

# Der Orchestrator {#orchestrator}

Der Orchestrator ist die Start-Pipeline des Daemons für jede einzelne App. Der Daemon entscheidet, **wann** eine App gestartet wird; der Orchestrator übernimmt das **Wie** – er lokalisiert den Bootstrap, kompiliert bei Bedarf TypeScript, löst Abhängigkeiten auf, forkt die passenden Kindprozesse, verdrahtet die DI, hängt im Entwicklungsmodus einen File-Watcher ein, überwacht Abstürze und fährt sauber herunter.

Verifiziert gegen `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — Top-Level-Service
- `app-handle.ts` — Supervisor-Zustand pro App
- `bootstrap-loader.ts` — lokalisiert und lädt bootstrap.{js,ts}
- `bootstrap-process.ts` — Bootstrap-Einstiegspunkt pro App (Classic-Modus)
- `module-worker-process.ts` — Einstiegspunkt pro Prozess (Worker-Modus)
- `classic-launcher.ts` — Fork des Bootstraps im Classic-Modus
- `ts-compiler.ts` — JIT-TypeScript-Kompilierung
- `file-watcher.ts` — Hot-Reload im Entwicklungsmodus
- `dependency-resolver.ts` — Startreihenfolge gemäß Topologie
- `service-router.ts` — RPC-Routing zu Apps
- `process-janitor.ts` — Bereinigung verwaister Prozesse und Zombies
- `build-service.ts` — Produktions-Bundle / Tarball
:::

## Zwei Startmodi {#two-launch-modes}

Der Orchestrator unterstützt zwei unterschiedliche App-Startformen. Der Modus wird strikt anhand der Deklaration `IEcosystemAppEntry` gewählt: Einträge mit `bootstrap` laufen im **Bootstrap-Modus (Module-Worker)**, während Einträge mit `script` im **Classic-Modus** laufen.

### Classic-Modus {#classic-mode}

Ein einzelner Kindprozess führt die `script`-Datei des Eintrags direkt in einer abgekoppelten Prozessgruppe aus. Dieser Einstiegspunkt ist dafür verantwortlich, jede `Application`, jedes `@Module` sowie jegliche interne Subprozess-Verwaltung selbst zu erstellen.

| Merkmal                        | Verhalten                                                              |
| ------------------------------ | ---------------------------------------------------------------------- |
| Forks                          | 1 pro App                                                              |
| Speicher                       | Alle Titan-Module in einem Prozess                                     |
| Startzeit                      | Höher – lädt alles auf einmal                                          |
| Anwendungsfall                 | Legacy-Apps, monolithische Services                                    |
| Absturzsemantik                | App-weit; der gesamte Prozess beendet sich, der Daemon startet ihn neu |

### Module-Worker-Modus (Standard für neue Apps) {#module-worker-mode-default-for-new-apps}

Ein Kindprozess pro `IProcessEntry`, das in `defineSystem({processes: [...]})` deklariert ist. Jeder Kindprozess importiert **ausschließlich** die Moduldatei dieses Prozesses und führt direkt `Application.create(module)` aus.

| Merkmal                        | Verhalten                                                                 |
| ------------------------------ | ------------------------------------------------------------------------- |
| Forks                          | N – einer pro `IProcessEntry` (× `instances`)                             |
| Speicher                       | Minimum pro Prozess – nur das, was das jeweilige Modul verwendet          |
| Startzeit                      | Geringer pro Prozess; gesamt ähnlich, aber parallelisierbar               |
| Anwendungsfall                 | Moderne Multi-Prozess-Apps, Worker-Pools, Isolationsanforderungen         |
| Absturzsemantik                | Pro Prozess; der Daemon startet nur den ausgefallenen Prozess neu         |

Setzen Sie `bootstrap` auf `IEcosystemAppEntry` für den Module-Worker-Modus (`defineSystem` mit `processes: [...]`) oder `script` für den klassischen Einzelprozess-Modus.

## App-Handle {#app-handle}

`AppHandle` ist der pro App geführte Supervisor-Datensatz im Orchestrator. Er enthält:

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

Ein `AppHandle` pro App. Das Handle überdauert Neustarts; die Referenz auf `childProcess` / `supervisor` wird bei jedem Neustart ersetzt.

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
    Orch->>CL: fork entry.script (detached group)
    CL-->>Child: spawn
    Child->>Child: run script
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

Der Ready-Handshake ist obligatorisch – der Daemon betrachtet eine App erst dann als „laufend“, wenn mindestens ein Kindprozess seine Bereitschaft meldet.

## Bootstrap-Loader – `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Lädt den expliziten `bootstrapPath`, der auf `IEcosystemAppEntry.bootstrap` deklariert ist. In der Produktion ordnet `bootstrap-loader.ts`, wenn `bootstrapPath` auf `/src/<rel>.ts` verweist und das zugehörige Build-Artefakt `/dist/<rel>.js` existiert, diesen Pfad automatisch der kompilierten Datei zu (`toCompiledPath()`); nicht deklarierte Dateien wie `<cwd>/dist/bootstrap.js` oder `<cwd>/src/bootstrap.ts` werden nicht automatisch ermittelt.

Handelt es sich bei der aufgelösten Datei um TypeScript, wird sie über den eingebetteten TS-Compiler geleitet. Ist es bereits kompiliertes JS, wird sie direkt über `import` geladen.

## TS-Compiler – `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Der Deklarations-Reader kompiliert TypeScript-Bootstrap-Definitionen mit esbuild, sodass reines Node die aktuelle Topologie vor dem Starten der Worker inspizieren kann. Deklarationslesevorgänge, Worker-Builds und überwachte Rebuilds nutzen gemeinsam `runtime-package-resolution.ts`:

- TypeScript-Workspace-Abhängigkeiten werden mitsamt ihren relativen Imports, Dekoratoren und Konstruktor-Parameter-Properties kompiliert. Reine ESM-Paket-Exports funktionieren.
- Kompilierte SDK- und Registry-Pakete bleiben extern, wodurch ihre installierten Modul- und DI-Identitäten erhalten bleiben. Jeder Import behält die aus seinem ursprünglichen Paket ausgewählte Abhängigkeit bei, einschließlich einer privaten Abhängigkeitsversion einer Bibliothek.
- Externe Pfade sind relativ zum **physischen Ausgabeverzeichnis**. Ein registriertes Projekt kann ein Verzeichnis-Symlink sein; Node löst diesen Symlink beim Importieren der Ausgabe auf. Die Verwendung der lexikalischen Pfadtiefe würde zu einem ungültigen Abhängigkeitspfad führen. ESM-Pfade bewahren zudem Leerzeichen, `#` und `%` durch URL-Kodierung.

Qualifizieren Sie einen Entwicklungs-Stack über seinen registrierten Pfad – einschließlich eventueller Symlinks – und nicht nur über den physischen Checkout. Prüfen Sie einen Erststart, eine Änderung in einer gemeinsam genutzten Bibliothek, die einen überwachten Rebuild auslöst, sowie einen erneuten manuellen Neustart nach Deaktivierung von Watch. Damit überprüfen Sie dieselbe Kompilierungsrichtlinie, die auch der residente Owner verwendet.

| Verhalten                          | Wann                                                                                                     |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Frische Kompilierung               | Bei jedem Aufruf von `compileBootstrap` (kein mtime-Cache und keine Wiederverwendung über Starts hinweg) |
| Kompilierungsfehler                | Werden geworfen – direkt an den Aufrufer weitergegeben                                                   |
| Source Maps                        | Extern (`sourcemap: 'external'`), wenn `onInputs` übergeben wird; sonst `false`                          |
| Ausgabeort                         | Neben der Quelldatei als exklusives `0o600`-Dotfile `.${name}.<uuid>.omnitron-compiled.mjs` (von Git ignoriert), wird bei Freigabe / Prozessende entfernt – kein globales Cache-Verzeichnis |

## Dependency-Resolver – `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Liest den Topologiegraphen ein, der sich aus den `topology`-Deklarationen (`expose` / `access`) jedes Prozesses ergibt. Berechnet eine Startreihenfolge, sodass **Provider** vor **Consumern** starten:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

Ein Prozess, der `topology: { access: ['SomeService'] }` deklariert, wartet darauf, dass der Prozess, der `topology: { expose: true }` für `SomeService` deklariert, bereit ist. Zyklen werden beim Start erkannt und als Konfigurationsfehler gemeldet.

## Service-Router – `service-router.ts` {#service-router--service-routerts}

Leitet RPC-Aufrufe zwischen dem Orchestrator und den einzelnen App-Prozessen weiter. Trifft `exec({name, service, method, args})` vom Daemon ein, führt der Router folgende Schritte aus:

1. Er sucht das `AppHandle` anhand des App-Namens heraus.
2. Er findet den Prozess innerhalb der App, der den angeforderten Service hostet (über die ermittelte Service-Map).
3. Er leitet den Aufruf als Proxy über den Netron-Transport dieses Prozesses weiter.
4. Er gibt das Ergebnis zurück.

Im Pool-Modus (`instances > 1`) verteilt der Router über `execute()` des PM-Pools, der die Last mithilfe einer Power-of-Two-Choices-Strategie (P2C) auf die Instanzen verteilt.

## File-Watcher – `file-watcher.ts` {#file-watcher--file-watcherts}

Im Entwicklungsmodus (oder wenn `watch` für eine App aktiviert ist) betreibt der Orchestrator pro App einen `FileWatcher` auf Basis von Nodes nativem `fs.watch({ recursive: true })` (nicht chokidar). Bei einer Dateiänderung:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Heuristiken:

- **Apps im Bootstrap-Modus überspringen `fs.watch` vollständig.** Ihr Import-Graph wird präzise von `BuildService` (esbuild `context.watch`) überwacht, der genau weiß, welche Dateien zum Bundle beitragen – würde `fs.watch` zusätzlich auf demselben Verzeichnisbaum laufen, entstünden doppelte, zeitlich versetzte Neustart-Trigger (eine Hauptursache für Neustart-Stürme im Entwicklungsmodus).
- **Classic- / Nicht-Bootstrap-Apps** erhalten den `fs.watch`-Watcher, der bei einer Änderung ein Debouncing durchführt und dann `restartApp` aufruft.
- Ein fehlendes Watch-Verzeichnis wird auf Stufe **error** protokolliert (Hot-Reload wäre sonst stillschweigend defekt), nicht auf warn.
- **Compile-before-stop & Watch-Vorfälle:** Vor dem Stoppen der aktuell bedienenden Generation bereitet der Execution-Owner alle Prozess-Bundles vor (oder kompiliert klassisches TypeScript bzw. führt eine Node-Syntaxprüfung auf klassischem JavaScript aus). Ein fehlgeschlagener Build lässt die bedienende PID und die Watch-Registrierung intakt, zeichnet ein strukturiertes `SourceWatchReading` auf (`build.state`, `attempt`, `accepted` sowie bereinigtes `issue`, sichtbar über `omnitron watch status` und die Console) und entfernt eigene temporäre kompilierte Einstiegspunkte beim Beenden des Kindprozesses.

Das Standard-Debounce beträgt **300 ms** und lässt sich pro App über die `watch`-Konfiguration überschreiben; Speichervorgänge in Editoren erzeugen oft mehrere Ereignisse, sodass der Watcher eine Häufung auf einen einzigen Neustart pro Zeitfenster zusammenfasst.

## Classic-Launcher – `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Forkt `entry.script` direkt in einer abgekoppelten Prozessgruppe (wobei `.ts` über esbuild mit einem `tsx`-Fallback kompiliert wird) und wartet auf Bereitschaft. Verwaltet:

- stdio-Piping für die Log-Erfassung.
- Signalweiterleitung (`SIGTERM` → Kindprozess).
- Absturzerkennung durch Beobachtung des Exit-Codes sowie Bereinigung eigener temporärer kompilierter Einstiegspunkte beim Beenden des Kindprozesses (vom File-Watcher ignoriert; Cooldown-Backoff-Timer für Classic-Absturz-Neustarts werden von `OrchestratorService.coolDownTimers` verwaltet).

## Module-Worker-Einstiegspunkt – `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

Die generische `@Process`-kompatible Klasse, die die PM-Worker-Runtime für jeden modulbasierten Topologieeintrag instanziiert (eine pro `IProcessEntry`). Der Orchestrator verdrahtet diese über einen `ProcessSupervisor` des PM, anstatt diese Datei direkt zu forken. Jeder Worker:

1. Empfängt seinen `bootstrapPath` + `processName` über `init(bootstrapPath, processName)`.
2. Lädt die Bootstrap-Definition, um den passenden `IProcessEntry` zu finden.
3. Importiert die `module`-Datei des Prozesses.
4. Ermittelt den mit `@Service` dekorierten Provider in den Metadaten des Moduls.
5. Erstellt eine `Application` von Titan mit dem Modul des Eintrags.
6. Durchläuft den Lebenszyklus (`onInit` → `onStart`; ist `activation: 'after-ready'` deklariert, gibt `hooks.prepare(app, signal)` eine `PreparedOperation` zurück, und der Owner prüft alle Worker und Probes vor dem Aufruf von `claim` sowie erneut vor `activate` und lässt vorbereitete Arbeit vor der Freigabe des Providers auslaufen).
7. Stellt die Methoden des Services über Netron-RPC bereit und meldet Bereitschaft.

Eine zentrale Invariante: Der Kindprozess importiert die **einzelne Moduldatei**, die in `IProcessEntry.module` deklariert ist – nicht den gesamten Bootstrap –, sodass eine App mit 10 Prozessen 10 disjunkte Code-Teilmengen lädt.

## Titan-Identität und Pfade installierter Anwendungen {#titan-identity-and-installed-application-paths}

Die Anwendung und ihr Bootstrap-Adapter müssen dieselbe physische Titan-Installation auflösen. Zwei Kopien derselben Version exportieren unterschiedliche `Container`-Klassen. Wenn die Dependency Injection eine Identitätsabweichung meldet, prüfen Sie beide Pfade in der Startdiagnose und stellen Sie die eingefrorene Installation der Anwendung wieder her.

Sowohl gekoppelte als auch residente Daemons lösen den Adapter aus den aktuellen Abhängigkeiten der Anwendung auf. Ein neuer Reader läuft einmal pro Anwendungsgeneration, sodass Einzelprozesse und Pool-Worker denselben gewählten Adapter teilen. Ein beschädigter Adapter oder eine abweichende Titan-Installation verhindert den Start. Wenn nur Titan installiert ist, kann die Anwendung einen Owner-Adapter verwenden, der genau dieses Titan auflöst.

Der gekoppelte Modus akzeptiert auch ein einfaches Bootstrap, bei dem keines der Framework-Pakete installiert oder deklariert ist. In diesem Fall stellt der Daemon seinen eigenen Adapter bereit.

Dieses Verhalten wird als Owner-Capability `applicationRuntimeResolution: 1` angekündigt und von `omnitron status --json` sowie der gemeinsamen Daemon-Status-API in `execution.ownerCapabilities` gemeldet. Ältere Owner können Node-Paketauflösungen über Anwendungsneustarts hinweg beibehalten. Das Ersetzen von `node_modules` unter demselben absoluten Bootstrap-Pfad kann dann den vorherigen Adapter gegen die neue Anwendung starten. Eine Aktualisierung nur des Backends aktualisiert nicht den Resolver des Owners. Stellen Sie das vorherige kohärente Anwendungs-SDK wieder her oder bereiten Sie einen qualifizierten Owner-Übergang mit Anwendungspause und Rollback vor.

Pausieren Sie für ein Entwicklungs-SDK-Update nur die betroffenen Source-Watcher und Anwendungen, führen Sie die reguläre eingefrorene Abhängigkeitsinstallation durch und starten Sie diese Anwendungen anschließend über Omnitron neu, um ihre Entry-Points neu zu erstellen. Behalten Sie die Watcher-Auswahl anderer Projekte bei. Überprüfen Sie die Bereitschaft, bevor Sie die ursprüngliche Auswahl wiederherstellen. Die Qualifizierung muss Upgrade und Rollback unter einem residenten Owner durchlaufen; ein erfolgreicher Import aus einer neuen Shell deckt dessen zwischengespeicherte Auflösungshistorie nicht ab.

Halten Sie bei einer installierten Anwendung jede Code-Revision und ihre Abhängigkeiten in einem eigenen physischen Verzeichnis. Bewahren Sie die Registrierungs- und Zustandspfade des Projekts. Überprüfen Sie den neuen Start über den bestehenden Owner, wiederholen Sie den regulären Anwendungsstart und testen Sie die Rückkehr zur vorherigen Installation. Prüfen Sie Job-Befehle separat, wenn ein geplanter Job seinen eigenen Interpreter startet. Ein regulärer lokaler Entwicklungs-Stack läuft aus seinem Arbeitsverzeichnis.

## Process Janitor — `process-janitor.ts` {#process-janitor--process-janitorts}

Hintergrundbereinigung, die Folgendes aufräumt:

- **Verwaiste Prozesse (Orphans)** — Kindprozesse, deren `AppHandle` nicht mehr
  existiert (z. B. wenn der Daemon mitten im Spawn beendet wurde).
- **Zombies** — beendete Kindprozesse, deren Exit-Status noch nicht
  eingesammelt wurde.

Läuft periodisch und ist niemals so aggressiv, dass legitime
Kindprozesse beendet werden. Durch den Janitor hinterlässt ein Daemon-Neustart
keine verwaisten Kind-PIDs als Leak.

## Build-Service — `build-service.ts` {#build-service--build-servicets}

Bündelt jeden Prozess-Entry-Point (über esbuild) vorab in das
`.omnitron-build/`-Verzeichnis der Anwendung, sodass der Daemon eine einzelne
kompilierte `bootstrap.js` importiert, anstatt den Quellcode bei jedem Start neu zu kompilieren.
Dies ist der Runtime-Bundling-Pfad; er steuert außerdem den esbuild-Import-Graph-Watcher
für das Hot Reload im Bootstrap-Modus.

> Das Deployment-**Tarball** für `omnitron deploy build <app>` nutzt
> einen separaten Pfad: Es läuft über `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), der `pnpm build` der Anwendung
> ausführt, Workspace-Abhängigkeiten auflöst und
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz` schreibt. Die
> CLI meldet den Artefaktpfad, die Version, die Größe und die Prüfsumme.

## Reload-Semantik {#reload-semantics}

`omnitron reload <app>` löst ein Rolling Reload aus, sofern unterstützt:

- Im **Module-Worker-Modus**: `ProcessSupervisor.restartChild()` startet jeden
  deklarierten Kindprozess sequenziell neu und **bricht beim ersten Fehler eines Kindprozesses,
  bei einer Identitätsänderung oder nach einem 30-Sekunden-Health-Timeout ab**, statt mit den
  nachfolgenden Kindprozessen fortzufahren. Multi-Instanz-Pools (`instances > 1`)
  lassen Worker auslaufen, während Ersatzinstanzen bereitgestellt werden; Einzelinstanz-Kindprozesse stoppen
  und starten mit einer kurzen Unterbrechung neu.
- Im **Classic-Modus** (oder bei jeder App ohne Supervisor): fällt direkt auf
  `restartApp(name)` zurück (Stopp, dann Start — kein paralleler Fork).

(Das Weglassen von `<app>` bei `omnitron reload` ruft `restartAll()` auf.)

## Watch-Steuerung (Operator-API) {#watch-control-operator-api}

Der Service `OmnitronDaemon` stellt Folgendes bereit:

| Methode                                   | Wirkung                                               |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | Überwachung der angegebenen Apps starten (alle, wenn weggelassen) → `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | Alle Datei-Watcher stoppen                            |
| `getWatchStatus()`                        | `{ enabled, watching, reason?, apps: WatchedApplication[] }`, wobei jeder Eintrag `{ name, directory, generation, definitionRevision }` enthält |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Source-Watching pro App mit Quittungen inspizieren, pausieren oder fortsetzen |

Die CLI stellt dies implizit über das Flag `--no-watch`
bei `omnitron up` bereit — zur Runtime können Sie dies ohne Neustart umschalten.

## Observability pro App {#per-app-observability}

Jede gestartete App meldet:

- **stdio-Logs** → werden vom Log-Collector-Service des Daemons erfasst.
- **Prozessmetriken** werden vom Daemon gesampelt. Worker-Samples erreichen den Controller über die authentifizierte Replikations-Outbox.
- **Health-Probes** → werden vom Health-Scheduler des Daemons abgerufen.
- **Ready / Shutdown** → IPC-Handshake auf dem Fork-Kanal.

Der Orchestrator instrumentiert jeden Fork, sodass diese Signale
automatisch erfasst werden — Apps müssen nichts explizit verdrahten,
außer die Module `titan-health` / `titan-metrics` zu laden.

## Fehlerbehebung und Wiederherstellung {#failure-recovery}

| Symptom                            | Reaktion des Orchestrators                                     |
| ---------------------------------- | -------------------------------------------------------------- |
| Kindprozess endet mit Exit-Code ungleich null | Neustartrichtlinie anwenden; Backoff; `restarts++` persistieren |
| Timeout beim Ready-Handshake des Kindprozesses | Als Startfehler behandeln; Backoff; bis zu `maxRestarts` erneut versuchen |
| Container-Identitätsabweichung     | Fehler melden; App als `crashed` markieren; kein automatischer Wiederholungsversuch |
| TS-Kompilierungsfehler             | Fehler melden; im Dev-Modus versucht der Watcher beim nächsten Speichern erneut |
| Bootstrap-Modul nicht gefunden     | Als `crashed` markieren; Fehler vom Loader melden              |
| Janitor findet verwaisten Prozess  | `SIGKILL` an den verwaisten Prozess senden; protokollieren     |

## Anti-Patterns {#anti-patterns}

- **Ein einziges riesiges Bootstrap mit vielen `@Module`s im Classic-Modus.**
  Lädt alles in einem Prozess. Bevorzugen Sie den Module-Worker-Modus mit
  einem Prozess pro Zuständigkeit.
- **Manuelles Eingreifen in die Daemon-State-DB, um eine abgestürzte App zu entfernen.** Verwenden Sie
  `omnitron stop project/stack/app`, um die betroffene Anwendung zu adressieren.
- **Datei-Watcher in der Produktion.** Verschwendet CPU und birgt das Risiko
  eines versehentlichen Hot-Reloads in Produktion bei einem Konfigurations-Push. Produktions-Ökosysteme
  sollten `watch: false` am Stack- oder App-Eintrag setzen
  (oder den Daemon mit `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1` starten).
- **Zyklische Topologie-Deklarationen.** Der Dependency-Resolver
  erkennt Zyklen und verweigert den Start. Refaktorieren Sie, um den Zyklus
  aufzubrechen (häufig: ein gemeinsames Schnittstellenmodul einführen, das beide
  Seiten importieren).
- **Mischen von Classic- und Worker-Modus in einer App.** Entscheiden Sie sich für einen Modus. Der
  Orchestrator kann beide Modi nebeneinander ausführen, jedoch nur app-übergreifend —
  innerhalb einer App gilt der Modus global.

## Stopp-Bestätigungen {#stop-acknowledgements}

Eine Anwendung wird erst als `stopped` markiert, nachdem ihr Supervisor, ihre klassische Prozessgruppe
und ihre Topologie-Pools die Beendigung bestätigt haben. Fehlgeschlagene Pools behalten ihre Handles zur
Wiederherstellung. Der klassische Launcher verwendet den Prozessbeendigungs-Helper von Titan; ein gesendetes
Signal oder eine abgelaufene Wartezeit darf nicht als erfolgreicher Stopp gewertet werden.

Der Infrastruktur-Teardown meldet fehlgeschlagene Container und behält die Stack-Eigentümerschaft sowie
Port-Reservierungen bei, bis das Entfernen erfolgreich war. Der Xec-Docker-Adapter löst einen Namen
zu einer unveränderlichen Container-ID auf und prüft nach dem Entfernen auf Abwesenheit. Ein ersetzter Name,
ein nicht verfügbarer Daemon oder eine abgelehnte Anfrage ist ein expliziter Fehler.

Der Xec-Docker-Adapter wahrt die angeforderte Stop-Karenzzeit und lässt
Zeit für die Transport-Bestätigung. Läuft die Frist ab, ist das Ergebnis
unbekannt. Prüfen Sie den Container anhand seiner ursprünglichen ID, bevor Sie es erneut versuchen oder
eskalieren.

Der Rückzug des RPC-Service ist Teil der Bestätigung. Ein fehlgeschlagener Rückzug behält
seinen Router für einen erneuten Versuch bei, während die Prozessbeendigung weiterläuft. Zerstörte Pools lehnen
späte Hintergrund-Spawns ab; die Zerstörung ist endgültig.

Der Owner speichert pro Projekt/Stack einen SQLite-Fence mit FULL-Durability. Er bindet den Stopp
an exakte Handle-Generationen und eine Operationsidentität. Eine automatische Wiederaufnahme kann
einen absichtlichen Stopp nicht aufheben. Siehe [bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops)
für Controller-/Node-Quittungen, Rollout-Voraussetzungen und verbleibende Allokationslimits.

## Siehe auch {#see-also}

- [Daemon](./daemon.md) — was den Orchestrator aufruft
- [Architektur](./architecture.md) — wo sich der Orchestrator einfügt
- [titan-pm](../titan/modules/pm.mdx) — der Prozessmanager, auf dem der
  Orchestrator aufbaut
- [Service-Referenz](./services-reference.md) — `OmnitronDaemon.exec`
  routet über den Service-Router
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
