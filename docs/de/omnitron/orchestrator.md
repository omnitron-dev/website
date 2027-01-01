---
sidebar_position: 5
id: "de/omnitron/orchestrator"
slug: "/de/docs/omnitron/orchestrator"
title: "Der Orchestrator"
description: "Die Start-Pipeline pro App – Bootstrap, Fork, Überwachung und Übergabe."
locale: "de"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "08c870760fea48af"
---

# Der Orchestrator {#orchestrator}

Der Orchestrator ist die Start-Pipeline des Daemons für jede App. Der Daemon
entscheidet, **wann** eine App gestartet wird; der Orchestrator kümmert sich um
das **Wie** – den Bootstrap lokalisieren, bei Bedarf TypeScript kompilieren,
Abhängigkeiten auflösen, die passenden Kindprozesse forken, DI verdrahten, im
Entwicklungsmodus einen Datei-Watcher anhängen, Abstürze überwachen und alles
sauber herunterfahren.

Verifiziert gegen `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — Top-Level-Service
- `app-handle.ts` — Supervisor-Zustand pro App
- `bootstrap-loader.ts` — lokalisiert und lädt bootstrap.{js,ts}
- `bootstrap-process.ts` — Bootstrap-Einstiegspunkt pro App (Classic-Modus)
- `module-worker-process.ts` — Einstiegspunkt pro Prozess (Worker-Modus)
- `classic-launcher.ts` — forkt den Bootstrap im Classic-Modus
- `ts-compiler.ts` — JIT-TypeScript-Kompilierung
- `file-watcher.ts` — Hot-Reload im Entwicklungsmodus
- `dependency-resolver.ts` — Startreihenfolge nach Topologie
- `service-router.ts` — RPC-Routing zu Apps
- `process-janitor.ts` — Bereinigung verwaister und Zombie-Prozesse
- `build-service.ts` — Produktions-Bundle / Tarball
:::

## Zwei Startmodi {#two-launch-modes}

Der Orchestrator unterstützt zwei unterschiedliche Startformen für Apps. Der
Modus wird strikt anhand der `IEcosystemAppEntry`-Deklaration gewählt: Einträge,
die `bootstrap` setzen, laufen im **Bootstrap-Modus (Module-Worker)**, während
Einträge, die `script` setzen, im **Classic-Modus** laufen.

### Classic-Modus {#classic-mode}

Ein einzelner Kindprozess führt die `script`-Datei des Eintrags direkt in einer
losgelösten Prozessgruppe aus. Dieser Einstiegspunkt ist dafür verantwortlich,
jede `Application`, jedes `@Module` sowie jegliche interne Subprozess-Verwaltung
zu erstellen.

| Merkmal                        | Verhalten                                                                   |
| ------------------------------ | --------------------------------------------------------------------------- |
| Forks                          | 1 pro App                                                                   |
| Arbeitsspeicher                | Alle Titan-Module in einem Prozess                                          |
| Startzeit                      | Höher – lädt alles auf einmal                                               |
| Anwendungsfall                 | Legacy-Apps, monolithische Services                                         |
| Absturzsemantik                | App-weit; der gesamte Prozess beendet sich, der Daemon startet ihn neu      |

### Module-Worker-Modus (Standard für neue Apps) {#module-worker-mode-default-for-new-apps}

Ein Kindprozess pro `IProcessEntry`, der in
`defineSystem({processes: [...]})` deklariert ist. Jeder Kindprozess importiert
**ausschließlich** die Moduldatei dieses Prozesses und führt
`Application.create(module)` direkt aus.

| Merkmal                        | Verhalten                                                                   |
| ------------------------------ | --------------------------------------------------------------------------- |
| Forks                          | N – einer pro `IProcessEntry` (× `instances`)                               |
| Arbeitsspeicher                | Minimum pro Prozess – nur das, was dieses Modul benötigt                    |
| Startzeit                      | Geringer pro Prozess; insgesamt ähnlich, aber parallelisierbar              |
| Anwendungsfall                 | Moderne Multi-Prozess-Apps, Worker-Pools, Isolationsanforderungen           |
| Absturzsemantik                | Pro Prozess; der Daemon startet nur den ausgefallenen Prozess neu           |

Setzen Sie `bootstrap` auf `IEcosystemAppEntry` für den Module-Worker-Modus
(`defineSystem` mit `processes: [...]`) oder `script` für den klassischen
Einzelprozess-Modus.

## App-Handle {#app-handle}

`AppHandle` ist der Supervisor-Datensatz pro App, der im Orchestrator
vorgehalten wird. Er enthält:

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

Ein `AppHandle` pro App. Das Handle überdauert Neustarts; die Referenz auf
`childProcess` / `supervisor` wird bei jedem erneuten Start ersetzt.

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

Der Ready-Handshake ist verpflichtend – der Daemon betrachtet eine App erst dann
als „laufend“, wenn mindestens ein Kindprozess Bereitschaft meldet.

## Bootstrap-Loader — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Lädt den expliziten `bootstrapPath`, der unter `IEcosystemAppEntry.bootstrap`
deklariert ist. Wenn `bootstrapPath` in der Produktion auf `/src/<rel>.ts`
verweist und die zugehörige Build-Ausgabe `/dist/<rel>.js` existiert, verknüpft
`bootstrap-loader.ts` automatisch auf diese kompilierte Datei
(`toCompiledPath()`); nicht deklarierte Dateien wie `<cwd>/dist/bootstrap.js`
oder `<cwd>/src/bootstrap.ts` werden nicht automatisch erkannt.

Handelt es sich bei der aufgelösten Datei um TypeScript, wird sie durch den
eingebetteten TS-Compiler geleitet. Ist es bereits kompiliertes JS, wird sie
direkt per `import` geladen.

## TS-Compiler — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Der Deklarations-Reader kompiliert TypeScript-Bootstrap-Definitionen mit esbuild,
sodass reines Node die aktuelle Topologie vor dem Start der Worker inspizieren
kann. Deklarationslesevorgänge, Worker-Builds und überwachte Rebuilds teilen
sich `runtime-package-resolution.ts`:

- TypeScript-Workspace-Abhängigkeiten werden mitsamt ihren relativen Importen,
  Decorators und Konstruktor-Parameter-Properties kompiliert. Reine
  ESM-Paketexporte funktionieren.
- Kompilierte SDK- und Registry-Pakete bleiben extern und bewahren ihre
  installierten Modul- und DI-Identitäten. Jeder Import behält die aus seinem
  ursprünglichen Paket gewählte Abhängigkeit bei, einschließlich einer privaten
  Abhängigkeitsversion einer Bibliothek.
- Externe Pfade sind relativ zum **physischen Ausgabeverzeichnis**. Ein
  registriertes Projekt kann ein Verzeichnis-Symlink sein; Node löst diesen
  Symlink beim Importieren der Ausgabe auf. Die Verwendung der lexikalischen
  Tiefe würde einen ungültigen Abhängigkeitspfad erzeugen. ESM-Pfade bewahren
  zudem Leerzeichen, `#` und `%` durch URL-Kodierung.

Qualifizieren Sie einen Entwicklungs-Stack über seinen registrierten Pfad –
einschließlich eventueller Symlinks – und nicht nur über den physischen
Checkout. Prüfen Sie einen ersten Start, eine Bearbeitung einer gemeinsam
genutzten Bibliothek, die einen überwachten Rebuild auslöst, sowie einen
erneuten manuellen Neustart nach dem Deaktivieren von Watch. Damit wird dieselbe
Kompilierungsrichtlinie geprüft, die auch der residente Owner verwendet.

> Dieses Modul ist `@deprecated` – es wurde durch `BuildService` abgelöst, der
> jeden Einstiegspunkt vorab bündelt. Es bleibt für den Fallback des
> Bootstrap-Loaders und die Kompatibilität mit dem Classic-Launcher erhalten.

| Verhalten                                  | Wann                                                                                                                                   |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| Frische Kompilierung                       | Kaltstart; Cache-Miss (anhand der Quell-mtime)                                                                                         |
| Zwischengespeicherte Ausgabe wiederverwendet | Quell-`mtime` seit der letzten Kompilierung unverändert                                                                                |
| Kompilierungsfehler                        | Werden geworfen – an den Aufrufer weitergereicht                                                                                       |
| Source-Maps                                | Nicht ausgegeben (`sourcemap: false`)                                                                                                  |
| Ausgabeort                                 | Neben der Quelle als `<name>.omnitron-compiled.mjs` (per gitignore ausgeschlossen), im Daemon-Pfad nach dem Import per Unlink entfernt – kein globales Cache-Verzeichnis |

## Abhängigkeitsauflösung — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Liest den Topologiegraphen, der sich aus den `topology`-Deklarationen
(`expose` / `access`) der einzelnen Prozesse ergibt. Berechnet eine
Startreihenfolge, sodass **Provider** vor **Consumern** starten:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

Ein Prozess, der `topology: { access: ['SomeService'] }` deklariert, wartet,
bis der Prozess bereit ist, der `topology: { expose: true }` für `SomeService`
deklariert. Zyklen werden beim Start erkannt und als Konfigurationsfehler
gemeldet.

## Service-Router — `service-router.ts` {#service-router--service-routerts}

Leitet RPC-Aufrufe zwischen dem Orchestrator und den einzelnen App-Prozessen
weiter. Wenn `exec({name, service, method, args})` vom Daemon eintrifft, führt
der Router Folgendes aus:

1. Sucht das `AppHandle` anhand des App-Namens.
2. Findet den Prozess innerhalb der App, der den angeforderten Service hostet
   (über die ermittelte Service-Map).
3. Leitet den Aufruf als Proxy über den Netron-Transport dieses Prozesses weiter.
4. Gibt das Ergebnis zurück.

Im Pool-Modus (`instances > 1`) verteilt der Router über `execute()` des
PM-Pools, der die Last mithilfe einer Power-of-Two-Choices-Richtlinie (P2C) auf
die Instanzen verteilt.

## Datei-Watcher — `file-watcher.ts` {#file-watcher--file-watcherts}

Im Entwicklungsmodus (oder wenn `watch` für eine App aktiviert ist) betreibt der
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
  Import-Graph wird präzise von `BuildService` (esbuild `context.watch`)
  überwacht, der genau weiß, welche Dateien zum Bundle beitragen – der
  zusätzliche Betrieb von `fs.watch` auf demselben Verzeichnisbaum erzeugte
  doppelte, zeitversetzte Neustart-Auslöser (eine Hauptursache für
  Neustart-Stürme im Entwicklungsmodus).
- **Classic- / Nicht-Bootstrap-Apps** erhalten den `fs.watch`-Watcher, der bei
  einer Änderung entprellt und anschließend `restartApp` aufruft.
- Ein fehlendes Watch-Verzeichnis wird auf dem Level **error** protokolliert
  (andernfalls wäre Hot-Reload stillschweigend defekt), nicht als warn.
- **Compile-before-stop und Watch-Vorfälle:** Bevor die laufende Generation
  gestoppt wird, bereitet der Execution-Owner alle Prozess-Bundles vor (oder
  kompiliert klassisches TypeScript bzw. führt bei klassischem JavaScript eine
  Node-Syntaxprüfung durch). Ein fehlgeschlagener Build lässt die bedienende PID
  und die Watch-Registrierung intakt, erfasst ein strukturiertes
  `SourceWatchReading` (`build.state`, `attempt`, `accepted` und ein bereinigtes
  `issue`, das über `omnitron watch status` und die Console angezeigt wird) und
  entfernt eigene temporäre kompilierte Einstiegspunkte beim Beenden des
  Kindprozesses.

Das Standard-Debounce beträgt **300 ms** und lässt sich pro App über die
`watch`-Konfiguration überschreiben; Speichervorgänge von Editoren erzeugen oft
mehrere Ereignisse, sodass der Watcher eine Ereignisspitze zu einem einzigen
Neustart pro Zeitfenster zusammenfasst.

## Classic-Launcher — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Forkt `entry.script` direkt in einer losgelösten Prozessgruppe (kompiliert `.ts`
über esbuild mit einem `tsx`-Fallback) und wartet auf Bereitschaft. Verwaltet:

- stdio-Piping zur Protokollerfassung.
- Signalweiterleitung (`SIGTERM` → Kindprozess).
- Absturzerkennung durch Beobachtung des Exit-Codes sowie Bereinigung eigener
  temporärer kompilierter Einstiegspunkte beim Beenden des Kindprozesses (vom
  Datei-Watcher ignoriert).
- Backoff-Timer pro App für Neustarts nach Abstürzen.

## Module-Worker-Einstiegspunkt — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

Die generische `@Process`-kompatible Klasse, die die PM-Worker-Runtime für jeden
modulbasierten Topologie-Eintrag instanziiert (einmal pro `IProcessEntry`). Der
Orchestrator verdrahtet diese über einen `ProcessSupervisor` des PM, statt diese
Datei direkt zu forken. Jeder Worker:

1. Erhält seinen `bootstrapPath` + `processName` über
   `init(bootstrapPath, processName)`.
2. Lädt die Bootstrap-Definition, um den passenden `IProcessEntry` zu finden.
3. Importiert die `module`-Datei des Prozesses.
4. Ermittelt den mit `@Service` dekorierten Provider in den Metadaten des Moduls.
5. Erstellt eine `Application` in Titan mit dem Modul des Eintrags.
6. Führt den Lebenszyklus aus (`onInit` → `onStart`; wenn
   `activation: 'after-ready'` deklariert ist, liefert
   `hooks.prepare(app, signal)` eine `PreparedOperation`, und der Owner prüft
   alle Worker und Probes, bevor `claim` und anschließend erneut vor `activate`
   aufgerufen wird, wobei vorbereitete Arbeit vor dem Verwerfen des Providers
   geleert wird).
7. Stellt die Methoden des Service über Netron-RPC bereit und meldet
   Bereitschaft.

Eine zentrale Invariante: Der Kindprozess importiert die **einzelne Moduldatei**,
die in `IProcessEntry.module` deklariert ist – nicht den gesamten Bootstrap –,
sodass eine App mit 10 Prozessen 10 disjunkte Teilmengen des Codes lädt.

## Titan-Identität und Pfade installierter Anwendungen {#titan-identity-and-installed-application-paths}

Die Anwendung und ihr Bootstrap-Adapter müssen auf dieselbe physische Titan-Installation auflösen. Zwei Kopien derselben Version exportieren unterschiedliche `Container`-Klassen. Wenn Dependency Injection eine Identitätsabweichung meldet, prüfen Sie beide Pfade in der Startdiagnose und stellen Sie die eingefrorene Installation der Anwendung wieder her.

Sowohl gekoppelte als auch residente Daemons lösen den Adapter aus den aktuellen Abhängigkeiten der Anwendung auf. Ein neuer Reader wird einmal pro Anwendungsgeneration ausgeführt, sodass Einzelprozesse und Pool-Worker den gewählten Adapter gemeinsam nutzen. Ein beschädigter Adapter oder eine abweichende Titan-Installation verhindert den Start. Wenn nur Titan installiert ist, kann die Anwendung einen Owner-Adapter verwenden, der auf dasselbe Titan auflöst.

Der gekoppelte Modus akzeptiert auch ein einfaches Bootstrap ohne installiertes oder deklariertes Framework-Paket. In diesem Fall stellt der Daemon seinen eigenen Adapter bereit.

Dieses Verhalten wird als Owner-Capability `applicationRuntimeResolution: 1` angekündigt und von `omnitron status --json` sowie der gemeinsamen Daemon-Status-API in `execution.ownerCapabilities` gemeldet. Ältere Owner können Node-Paketauflösungen über Anwendungsneustarts hinweg beibehalten. Das Ersetzen von `node_modules` unter demselben absoluten Bootstrap-Pfad kann dann den vorherigen Adapter gegen die neue Anwendung starten. Eine alleinige Aktualisierung des Backends aktualisiert nicht den Resolver des Owners. Stellen Sie das vorherige kohärente Anwendungs-SDK wieder her oder bereiten Sie einen qualifizierten Owner-Übergang mit Anwendungspause und Rollback vor.

Pausieren Sie bei einem Entwicklungs-SDK-Update nur die betroffenen Source-Watcher und Anwendungen, führen Sie die reguläre eingefrorene Abhängigkeitsinstallation durch und starten Sie diese Anwendungen anschließend über Omnitron neu, um ihre Einstiegspunkte neu zu erstellen. Behalten Sie die Watcher-Auswahl anderer Projekte bei. Überprüfen Sie die Bereitschaft (Readiness), bevor Sie die ursprüngliche Auswahl wiederherstellen. Die Qualifizierung muss Upgrade und Rollback unter einem residenten Owner durchlaufen; ein erfolgreicher Import aus einer neuen Shell deckt dessen zwischengespeicherte Auflösungshistorie nicht ab.

Halten Sie bei einer installierten Anwendung jede Code-Revision und ihre Abhängigkeiten in einem eigenen physischen Verzeichnis. Bewahren Sie die Registrierungs- und Zustandspfade des Projekts. Verifizieren Sie den neuen Start über den bestehenden Owner, wiederholen Sie den regulären Anwendungsstart und testen Sie die Rückkehr zur vorherigen Installation. Prüfen Sie Job-Befehle separat, wenn ein geplanter Job seinen eigenen Interpreter startet. Ein regulärer lokaler Entwicklungs-Stack führt seinen Working Tree aus.

## Process Janitor — `process-janitor.ts` {#process-janitor--process-janitorts}

Hintergrundbereinigung, die Folgendes aufräumt:

- **Orphans** (verwaiste Prozesse) – Kindprozesse, deren `AppHandle` nicht mehr
  existiert (z. B. wenn der Daemon während des Spawns beendet wurde).
- **Zombies** – beendete Kindprozesse, deren Exit-Status noch nicht
  eingesammelt wurde.

Läuft periodisch und ist niemals so aggressiv, dass legitime
Kindprozesse beendet würden. Durch den Janitor hinterlässt ein
Daemon-Neustart keine verwaisten Kind-PIDs.

## Build-Service — `build-service.ts` {#build-service--build-servicets}

Bündelt jeden Prozess-Einstiegspunkt (über esbuild) vorab in das
Verzeichnis `.omnitron-build/` der Anwendung, sodass der Daemon eine einzelne
kompilierte `bootstrap.js` importiert, anstatt den Quellcode bei jedem Start neu zu kompilieren.
Dies ist der Runtime-Bundling-Pfad; er steuert auch den esbuild-Import-Graph-Watcher,
der für Hot-Reload im Bootstrap-Modus verwendet wird.

> Das Deployment-**Tarball** für `omnitron deploy build <app>` nutzt
> einen separaten Pfad: Es läuft über `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), der `pnpm build` der Anwendung
> ausführt, Workspace-Abhängigkeiten auflöst und
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz` schreibt. Die
> CLI meldet Artefaktpfad, Version, Größe und Prüfsumme.

## Reload-Semantik {#reload-semantics}

`omnitron reload <app>` löst ein Rolling Reload aus, sofern unterstützt:

- Im **Module-Worker-Modus**: `ProcessSupervisor.restartChild()` startet jeden
  deklarierten Kindprozess sequenziell neu und **bricht beim ersten Kindfehler,
  einer Identitätsänderung oder einem 30-Sekunden-Health-Timeout ab**, anstatt mit
  nachfolgenden Kindprozessen fortzufahren. Multi-Instanz-Pools (`instances > 1`)
  leeren (drain) Worker, während Ersatzinstanzen bereitgestellt werden; Einzelinstanz-Kindprozesse
  stoppen und starten mit einer kurzen Unterbrechung neu.
- Im **Classic-Modus** (oder bei jeder Anwendung ohne Supervisor): greift direkt auf
  `restartApp(name)` zurück (Stopp und anschließender Start – kein paralleler Fork).

(Wird `<app>` bei `omnitron reload` weggelassen, wird `restartAll()` aufgerufen.)

## Watch-Steuerung (Operator-API) {#watch-control-operator-api}

Der Service `OmnitronDaemon` stellt Folgendes bereit:

| Methode                                   | Wirkung                                               |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | Überwachung der aufgelisteten Anwendungen starten (alle, falls weggelassen) → `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | Alle Datei-Watcher stoppen                            |
| `getWatchStatus()`                        | `{ enabled, watching, reason?, apps: WatchedApplication[] }`, wobei jeder Eintrag `{ name, directory, generation, definitionRevision }` enthält |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Quellüberwachung pro Anwendung mit Quittungen (Receipts) inspizieren, pausieren oder fortsetzen |

Die CLI bildet dies implizit über das Flag `--no-watch`
bei `omnitron up` ab – zur Laufzeit können Sie ohne Neustart umschalten.

## Observability pro Anwendung {#per-app-observability}

Jede gestartete Anwendung meldet:

- **stdio-Logs** → werden vom Log-Collector-Service des Daemons erfasst.
- **Prozessmetriken** werden vom Daemon gesampelt. Worker-Samples erreichen den Controller über die authentifizierte Replikations-Outbox.
- **Health-Probes** → werden vom Health-Scheduler des Daemons abgefragt.
- **Ready / Shutdown** → IPC-Handshake auf dem Fork-Kanal.

Der Orchestrator instrumentiert jeden Fork, sodass diese Signale
automatisch erfasst werden – Anwendungen müssen über das Laden der Module
`titan-health` / `titan-metrics` hinaus nichts explizit verdrahten.

## Fehlerwiederherstellung {#failure-recovery}

| Symptom                            | Reaktion des Orchestrators                                     |
| ---------------------------------- | -------------------------------------------------------------- |
| Kindprozess endet mit Exit-Code ungleich null | Neustartrichtlinie anwenden; Backoff; `restarts++` persistieren |
| Timeout des Kindprozesses beim Ready-Handshake | Als Startfehler behandeln; Backoff; bis zu `maxRestarts` erneut versuchen |
| Container-Identitätsabweichung     | Fehler melden; Anwendung als `crashed` markieren; kein automatischer Wiederholungsversuch |
| TS-Kompilierungsfehler             | Fehler melden; im Dev-Modus versucht der Watcher es beim nächsten Speichern erneut |
| Bootstrap-Modul nicht gefunden     | Als `crashed` markieren; Fehler des Loaders melden             |
| Janitor findet verwaisten Prozess  | Verwaisten Prozess per `SIGKILL` beenden; protokollieren       |

## Anti-Patterns {#anti-patterns}

- **Einzelnes riesiges Bootstrap mit vielen `@Module`s im Classic-Modus.**
  Lädt alles in einem einzigen Prozess. Bevorzugen Sie den Module-Worker-Modus mit
  einem Prozess pro Aufgabenbereich.
- **Manuelle Eingriffe in die Zustands-DB des Daemons, um eine abgestürzte Anwendung zu entfernen.** Verwenden Sie
  `omnitron stop project/stack/app`, um die betroffene Anwendung zu adressieren.
- **Datei-Watcher in der Produktion.** Verschwendet CPU und birgt das Risiko
  eines versehentlichen Hot-Reloads in der Produktion bei einem Konfigurations-Push. Produktionsökosysteme
  sollten `watch: false` beim Stack- oder Anwendungseintrag setzen
  (oder den Daemon mit `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1` starten).
- **Zyklische Topologie-Deklarationen.** Der Dependency-Resolver
  erkennt Zyklen und verweigert den Start. Strukturieren Sie den Code um, um den
  Zyklus aufzubrechen (häufig durch Einführung eines gemeinsamen Interface-Moduls, das beide
  Seiten importieren).
- **Mischen von Classic- und Worker-Modus in einer Anwendung.** Entscheiden Sie sich für einen Modus. Der
  Orchestrator kann beide Modi nebeneinander ausführen, jedoch nur anwendungsübergreifend –
  innerhalb einer Anwendung gilt der Modus global.

## Stopp-Bestätigungen {#stop-acknowledgements}

Eine Anwendung wird erst dann als `stopped` markiert, wenn ihr Supervisor, ihre Classic-Prozessgruppe
und ihre Topologie-Pools die Beendigung bestätigen. Fehlgeschlagene Pools behalten ihre Handles für
die Wiederherstellung. Der Classic-Launcher verwendet den Prozessbeendigungs-Helper von Titan; ein gesendetes
Signal oder eine abgelaufene Wartezeit kann nicht als erfolgreicher Stopp gewertet werden.

Der Infrastruktur-Teardown meldet fehlgeschlagene Container und behält die Stack-Eigentümerschaft sowie
Port-Reservierungen bei, bis das Entfernen erfolgreich war. Der Xec-Docker-Adapter löst einen Namen
auf eine unveränderliche Container-ID auf und prüft nach dem Entfernen auf deren Abwesenheit. Ein ersetzter Name,
ein nicht verfügbarer Daemon oder eine abgelehnte Anfrage gilt als expliziter Fehler.

Der Xec-Docker-Adapter wahrt die angeforderte Stop-Grace-Period und räumt
Zeit für die Transportbestätigung ein. Läuft die Frist ab, ist das Ergebnis
unbekannt. Prüfen Sie den Container anhand seiner ursprünglichen ID, bevor Sie einen erneuten Versuch starten oder
eskalieren.

Die Abmeldung von RPC-Services ist Teil der Bestätigung. Bei fehlgeschlagener Abmeldung bleibt
der Router für einen erneuten Versuch erhalten, während die Prozessbeendigung weiterläuft. Zerstörte Pools lehnen
späte Hintergrund-Spawns ab; die Zerstörung ist endgültig.

Der Owner speichert pro Projekt/Stack einen SQLite-Fence mit FULL-Durability. Dieser bindet den Stopp
an exakte Handle-Generationen und eine Operationsidentität. Eine automatische Wiederaufnahme kann
einen gezielten Stopp nicht aufheben. Siehe [bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops)
für Controller-/Node-Quittungen, Rollout-Voraussetzungen und verbleibende Allokationslimits.

## Siehe auch {#see-also}

- [Daemon](./daemon.md) – was den Orchestrator aufruft
- [Architektur](./architecture.md) – wo sich der Orchestrator einfügt
- [titan-pm](../titan/modules/pm.mdx) – der Prozessmanager, auf dem der
  Orchestrator aufbaut
- [Service-Referenz](./services-reference.md) – `OmnitronDaemon.exec`
  leitet über den Service-Router weiter
- [CLI](./cli.md) – `start`, `stop`, `reload`, `restart`, `scale`
