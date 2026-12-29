---
sidebar_position: 5
id: "de/omnitron/orchestrator"
slug: "/de/docs/omnitron/orchestrator"
title: "Der Orchestrator"
description: "Die Start-Pipeline pro App – Bootstrap, Fork, Überwachung und Übergabe."
locale: "de"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "e9d493c3a569ace8"
---

# Der Orchestrator {#orchestrator}

Der Orchestrator ist die App-spezifische Start-Pipeline des Daemons. Der Daemon entscheidet, **wann** eine App gestartet wird; der Orchestrator kümmert sich um das **Wie** – er lokalisiert den Bootstrap, kompiliert bei Bedarf TypeScript, löst Abhängigkeiten auf, forkt die passenden Kindprozesse, verdrahtet die DI, bindet im Entwicklungsmodus einen File-Watcher ein, überwacht Abstürze und sorgt für ein sauberes Herunterfahren.

Verifiziert gegen `src/orchestrator/`:

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — Top-Level-Service
- `app-handle.ts` — Supervisor-Zustand pro App
- `bootstrap-loader.ts` — lokalisiert + lädt bootstrap.{js,ts}
- `bootstrap-process.ts` — Bootstrap-Einstiegspunkt pro App (Classic-Modus)
- `module-worker-process.ts` — Einstiegspunkt pro Prozess (Worker-Modus)
- `classic-launcher.ts` — Forken des Classic-Modus-Bootstraps
- `ts-compiler.ts` — JIT-TypeScript-Kompilierung
- `file-watcher.ts` — Hot-Reload im Dev-Modus
- `dependency-resolver.ts` — Startreihenfolge nach Topologie
- `service-router.ts` — RPC-Routing an Apps
- `process-janitor.ts` — Bereinigung verwaister Prozesse + Zombies
- `build-service.ts` — Produktions-Bundle / Tarball
:::

## Zwei Startmodi {#two-launch-modes}

Der Orchestrator unterstützt zwei unterschiedliche Startvarianten für Apps. Der Modus wird strikt anhand der `IEcosystemAppEntry`-Deklaration ausgewählt: Einträge mit `bootstrap` laufen im **Bootstrap- (Module-Worker-)Modus**, während Einträge mit `script` im **Classic-Modus** ausgeführt werden.

### Classic-Modus {#classic-mode}

Ein einzelner Kindprozess führt die `script`-Datei des Eintrags direkt in einer abgekoppelten Prozessgruppe aus. Dieser Einstiegspunkt ist dafür verantwortlich, jede `Application`, jedes `@Module` sowie die gesamte interne Subprozess-Verwaltung selbst zu erstellen.

| Merkmal                        | Verhalten                                          |
| ------------------------------ | -------------------------------------------------- |
| Forks                          | 1 pro App                                          |
| Speicher                       | Alle Titan-Module in einem Prozess                 |
| Startzeit                      | Höher – lädt alles auf einmal                      |
| Anwendungsfall                 | Legacy-Apps, monolithische Services                |
| Absturz-Semantik               | App-weit; der gesamte Prozess beendet sich, der Daemon startet ihn neu |

### Module-Worker-Modus (Standard für neue Apps) {#module-worker-mode-default-for-new-apps}

Ein Kindprozess pro in `defineSystem({processes: [...]})` deklariertem `IProcessEntry`. Jeder Kindprozess importiert **ausschließlich** die Moduldatei des jeweiligen Prozesses und führt `Application.create(module)` direkt aus.

| Merkmal                        | Verhalten                                                       |
| ------------------------------ | --------------------------------------------------------------- |
| Forks                          | N – einer pro `IProcessEntry` (× `instances`)                   |
| Speicher                       | Minimum pro Prozess – nur das, was das jeweilige Modul benötigt |
| Startzeit                      | Pro Prozess geringer; gesamt ähnlich, aber parallelisierbar     |
| Anwendungsfall                 | Moderne Multi-Prozess-Apps, Worker-Pools, Isolationsanforderungen |
| Absturz-Semantik               | Pro Prozess; der Daemon startet nur den ausgefallenen Prozess neu |

Setzen Sie `bootstrap` in `IEcosystemAppEntry` für den Module-Worker-Modus (`defineSystem` mit `processes: [...]`) oder `script` für den klassischen Einzelprozess-Modus.

## App-Handle {#app-handle}

`AppHandle` ist der App-spezifische Supervisor-Datensatz, der im Orchestrator vorgehalten wird. Er enthält:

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

Pro App gibt es ein `AppHandle`. Das Handle überdauert Neustarts; die Referenz auf `childProcess` / `supervisor` wird bei jedem Neustart ersetzt.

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

Der Ready-Handshake ist zwingend erforderlich – der Daemon betrachtet eine App erst dann als „running“ (laufend), wenn mindestens ein Kindprozess seine Bereitschaft meldet.

## Bootstrap-Loader — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Lädt den explizit in `IEcosystemAppEntry.bootstrap` deklarierten `bootstrapPath`. Wenn `bootstrapPath` in der Produktion auf `/src/<rel>.ts` verweist und das entsprechende Build-Ergebnis `/dist/<rel>.js` existiert, verknüpft `bootstrap-loader.ts` automatisch auf diese kompilierte Datei (`toCompiledPath()`); nicht deklarierte Dateien unter `<cwd>/dist/bootstrap.js` oder `<cwd>/src/bootstrap.ts` werden nicht automatisch ermittelt.

Handelt es sich bei der aufgelösten Datei um TypeScript, wird sie über den eingebetteten TS-Compiler geleitet. Ist sie bereits kompiliertes JS, wird sie direkt per `import` geladen.

## TS-Compiler — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Der Deklarations-Reader kompiliert TypeScript-Bootstrap-Definitionen mit esbuild, sodass reines Node die aktuelle Topologie prüfen kann, bevor Worker gestartet werden. Deklarationslesevorgänge, Worker-Builds und überwachte Rebuilds nutzen gemeinsam `runtime-package-resolution.ts`:

- TypeScript-Workspace-Abhängigkeiten werden mitsamt ihren relativen Imports, Dekoratoren und Konstruktor-Parameter-Properties kompiliert. Reine ESM-Paketexporte funktionieren dabei.
- Kompilierte SDK- und Registry-Pakete bleiben extern, wodurch ihre installierten Modul- und DI-Identitäten erhalten bleiben. Jeder Import behält die aus seinem ursprünglichen Paket gewählte Abhängigkeit bei, einschließlich der privaten Abhängigkeitsversion einer Bibliothek.
- Externe Pfade beziehen sich auf das **physische Ausgabeverzeichnis**. Ein registriertes Projekt kann ein Verzeichnis-Symlink sein; Node löst diesen Symlink beim Importieren der Ausgabe auf. Die Verwendung seiner lexikalischen Tiefe würde einen ungültigen Abhängigkeitspfad erzeugen. ESM-Pfade bewahren zudem Leerzeichen, `#` und `%` durch URL-Codierung.

Qualifizieren Sie einen Entwicklungs-Stack über seinen registrierten Pfad – einschließlich eventueller Symlinks – und nicht nur über den physischen Checkout. Überprüfen Sie einen Erststart, eine Änderung an einer gemeinsam genutzten Bibliothek, die einen überwachten Rebuild auslöst, sowie einen sauberen manuellen Neustart nach dem Deaktivieren des Watch-Modus. Dies prüft dieselbe Kompilierungsrichtlinie, die auch der residente Owner verwendet.

> Dieses Modul ist `@deprecated` – es wurde durch `BuildService` abgelöst, das jeden Einstiegspunkt vorab bündelt. Es bleibt als Fallback für den Bootstrap-Loader und zur Kompatibilität mit dem Classic-Launcher erhalten.

| Verhalten                          | Wann                                          |
| ---------------------------------- | --------------------------------------------- |
| Frische Kompilierung               | Kaltstart; Cache-Miss (anhand der Quell-mtime) |
| Zwischengespeicherte Ausgabe wiederverwendet | Quell-`mtime` seit der letzten Kompilierung unverändert |
| Kompilierungsfehler                | Werden geworfen – an den Aufrufer weitergereicht |
| Source-Maps                        | Werden nicht ausgegeben (`sourcemap: false`)  |
| Ausgabeort                         | Neben der Quelldatei als `<name>.omnitron-compiled.mjs` (gitignored), im Daemon-Pfad nach dem Import per Unlink entfernt – kein globales Cache-Verzeichnis |

## Dependency-Resolver — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Liest den Topologie-Graphen aus, der sich aus den `topology`-Deklarationen (`expose` / `access`) jedes Prozesses ergibt. Berechnet eine Startreihenfolge, sodass **Provider** vor **Consumern** starten:

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

Ein Prozess, der `topology: { access: ['SomeService'] }` deklariert, wartet, bis der Prozess mit `topology: { expose: true }` für `SomeService` seine Bereitschaft meldet. Zyklen werden erkannt und beim Start als Konfigurationsfehler gemeldet.

## Service-Router — `service-router.ts` {#service-router--service-routerts}

Routet RPC-Aufrufe zwischen dem Orchestrator und einzelnen App-Prozessen. Wenn ein `exec({name, service, method, args})`-Aufruf des Daemons eintrifft, geht der Router wie folgt vor:

1. Er schlägt das `AppHandle` anhand des App-Namens nach.
2. Er ermittelt den Prozess innerhalb der App, der den angeforderten Service bereitstellt (über die ermittelte Service-Map).
3. Er leitet den Aufruf als Proxy über den Netron-Transport dieses Prozesses weiter.
4. Er gibt das Ergebnis zurück.

Im Pool-Modus (`instances > 1`) verteilt der Router den Aufruf über die `execute()`-Methode des PM-Pools, die ein Load-Balancing über die Instanzen mittels einer Power-of-Two-Choices-Richtlinie (P2C) durchführt.

## File-Watcher — `file-watcher.ts` {#file-watcher--file-watcherts}

Im Dev-Modus (oder wenn `watch` für eine App aktiviert ist) betreibt der Orchestrator einen App-spezifischen `FileWatcher`, der auf Nodes nativem `fs.watch({ recursive: true })` basiert (nicht auf chokidar). Bei einer Dateiänderung:

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Heuristiken:

- **Apps im Bootstrap-Modus überspringen `fs.watch` vollständig.** Ihr Import-Graph wird präzise von `BuildService` (esbuild `context.watch`) überwacht, das exakt weiß, welche Dateien zum Bundle beitragen – ein zusätzlicher `fs.watch` auf demselben Verzeichnisbaum führte zu doppelten, zeitversetzten Neustart-Auslösern (eine Hauptursache für Neustart-Stürme im Dev-Modus).
- **Classic- / Nicht-Bootstrap-Apps** erhalten den `fs.watch`-Watcher, der bei einer Änderung zunächst entprellt (Debouncing) und dann `restartApp` aufruft.
- Ein fehlendes Watch-Verzeichnis wird auf dem Level **error** protokolliert (da Hot-Reload sonst stillschweigend defekt wäre), nicht als warn.

Das Standard-Debounce-Intervall beträgt **300 ms** und lässt sich pro App über die `watch`-Konfiguration überschreiben; Speichervorgänge von Editoren erzeugen oft mehrere Ereignisse, sodass der Watcher eine ganze Serie zu einem einzigen Neustart pro Zeitfenster zusammenfasst.

## Classic-Launcher — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Forkt `entry.script` direkt in einer abgekoppelten Prozessgruppe (kompiliert `.ts` über esbuild mit einem `tsx`-Fallback) und wartet auf die Betriebsbereitschaft. Verwaltet:

- stdio-Piping für die Protokollsammlung.
- Signalweiterleitung (`SIGTERM` → Kindprozess).
- Absturzerkennung über die Überwachung des Exit-Codes.
- Einen App-spezifischen Backoff-Timer für Neustarts nach Abstürzen.

## Module-Worker-Einstiegspunkt — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

Die generische `@Process`-kompatible Klasse, die die PM-Worker-Runtime für jeden modulbasierten Topologie-Eintrag (einen pro `IProcessEntry`) instanziiert. Der Orchestrator verdrahtet diese über einen PM-`ProcessSupervisor`, statt diese Datei direkt zu forken. Jeder Worker:

1. Empfängt seinen `bootstrapPath` + `processName` über `init(bootstrapPath, processName)`.
2. Lädt die Bootstrap-Definition, um den passenden `IProcessEntry` zu finden.
3. Importiert die `module`-Datei des Prozesses.
4. Ermittelt den mit `@Service` dekorierten Provider in den Metadaten des Moduls.
5. Erstellt eine Titan-`Application` mit dem Modul des Eintrags.
6. Durchläuft den Lebenszyklus (`onInit` → `onStart`).
7. Stellt die Methoden des Services über Netron-RPC bereit und meldet seine Bereitschaft.

Eine zentrale Invariante: Der Kindprozess importiert ausschließlich die **einzelne Moduldatei**, die in `IProcessEntry.module` deklariert ist – nicht den gesamten Bootstrap –, sodass eine App mit 10 Prozessen 10 disjunkte Teilmengen an Code lädt.

## Titan-Identität und Pfade installierter Anwendungen {#titan-identity-and-installed-application-paths}

Die Anwendung und ihr Bootstrap-Adapter müssen auf dieselbe physische Titan-Installation auflösen. Zwei Kopien derselben Version exportieren unterschiedliche `Container`-Klassen. Wenn die Dependency Injection eine Identitätsabweichung meldet, prüfen Sie beide Pfade in der Startdiagnose und stellen Sie die eingefrorene Installation der Anwendung wieder her.

Sowohl gekoppelte als auch residente Daemons lösen den Adapter aus den aktuellen Abhängigkeiten der Anwendung auf. Ein frischer Reader läuft einmal pro Anwendungsgeneration, sodass Einzelprozesse und Pool-Worker denselben gewählten Adapter teilen. Ein beschädigter Adapter oder eine abweichende Titan-Installation verhindert den Start. Wenn nur Titan installiert ist, kann die Anwendung einen Owner-Adapter verwenden, der auf genau dieses Titan auflöst.

Der gekoppelte Modus akzeptiert auch ein einfaches Bootstrap, bei dem keines der Framework-Pakete installiert oder deklariert ist. In diesem Fall stellt der Daemon seinen eigenen Adapter bereit.

Dieses Verhalten wird als Owner-Capability `applicationRuntimeResolution: 1` angekündigt und von `omnitron status --json` sowie der gemeinsamen Daemon-Status-API in `execution.ownerCapabilities` gemeldet. Ältere Owner können Node-Paketauflösungen über Anwendungsneustarts hinweg beibehalten. Das Ersetzen von `node_modules` unter demselben absoluten Bootstrap-Pfad kann dann den vorherigen Adapter gegen die neue Anwendung starten. Ein alleiniges Update des Backends aktualisiert den Resolver des Owners nicht. Stellen Sie das vorherige kohärente Anwendungs-SDK wieder her oder bereiten Sie einen qualifizierten Owner-Übergang mit Anwendungspause und Rollback vor.

Pausieren Sie bei einem Entwicklungs-SDK-Update nur die betroffenen Source-Watcher und Anwendungen, führen Sie die reguläre eingefrorene Abhängigkeitsinstallation durch und starten Sie diese Anwendungen anschließend über Omnitron neu, um ihre Einstiegspunkte neu zu erstellen. Behalten Sie die Watcher-Auswahl anderer Projekte bei. Prüfen Sie die Bereitschaft, bevor Sie die ursprüngliche Auswahl wiederherstellen. Die Qualifizierung muss Upgrade und Rollback unter einem residenten Owner durchspielen; ein erfolgreicher Import aus einer frischen Shell deckt dessen zwischengespeicherte Auflösungshistorie nicht ab.

Halten Sie bei einer installierten Anwendung jede Code-Revision und ihre Abhängigkeiten in einem eigenen physischen Verzeichnis. Bewahren Sie die Registrierungs- und Zustandspfade des Projekts. Verifizieren Sie den neuen Start über den bestehenden Owner, wiederholen Sie den regulären Anwendungsstart und testen Sie die Rückkehr zur vorherigen Installation. Prüfen Sie Job-Befehle separat, wenn ein geplanter Job seinen eigenen Interpreter startet. Ein regulärer lokaler Entwicklungs-Stack führt seinen Arbeitsbaum aus.

## Process Janitor — `process-janitor.ts` {#process-janitor--process-janitorts}

Hintergrundbereinigung, die Folgendes einsammelt:

- **Orphans** — Kindprozesse, deren `AppHandle` nicht mehr
  existiert (z. B. wenn der Daemon mitten beim Spawn beendet wurde).
- **Zombies** — beendete Kindprozesse, deren Exit-Status noch nicht
  abgeholt wurde.

Läuft periodisch; niemals so aggressiv, dass legitime Kindprozesse
beendet werden. Durch den Janitor hinterlässt ein Daemon-Neustart
kein Leck verwaister Kind-PIDs.

## Build-Service — `build-service.ts` {#build-service--build-servicets}

Bündelt jeden Prozesseinstiegspunkt vorab (via esbuild) in das
Verzeichnis `.omnitron-build/` der App, sodass der Daemon eine einzelne
kompilierte `bootstrap.js` importiert, anstatt den Quellcode bei jedem Start
neu zu kompilieren. Dies ist der Runtime-Bundling-Pfad; er steuert auch den
esbuild-Importgraph-Watcher, der für das Hot Reload im Bootstrap-Modus verwendet wird.

> Das Deployment-**Tarball** für `omnitron deploy build <app>` ist
> ein separater Pfad: Es läuft über den `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), der `pnpm build` der App ausführt,
> Workspace-Abhängigkeiten auflöst und
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz` schreibt. Die
> CLI meldet Artefaktpfad, Version, Größe und Prüfsumme.

## Reload-Semantik {#reload-semantics}

`omnitron reload <app>` löst ein Rolling Reload aus, sofern unterstützt:

- Im **Module-Worker-Modus**: `ProcessSupervisor.restartChild()` startet jeden
  deklarierten Kindprozess sequenziell neu. Multi-Instanz-Pools (`instances > 1`)
  leiten Worker geordnet aus, während Ersatzprozesse bereitgestellt werden;
  Einzelinstanz-Kindprozesse stoppen und starten mit einer kurzen Unterbrechung neu.
- Im **Classic-Modus** (oder bei jeder App ohne Supervisor): Fällt direkt auf
  `restartApp(name)` zurück (Stopp und anschließender Start — kein paralleler Fork).

(Das Weglassen von `<app>` bei `omnitron reload` ruft `restartAll()` auf.)

## Watch-Steuerung (Operator-API) {#watch-control-operator-api}

Der Service `OmnitronDaemon` stellt Folgendes bereit:

| Methode                                   | Auswirkung                                            |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | Überwachung der angegebenen Apps starten (alle, falls weggelassen) → `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | Alle Datei-Watcher stoppen                            |
| `getWatchStatus()`                        | `{ enabled, watching, reason?, apps: WatchedApplication[] }`, wobei jeder Eintrag `{ name, directory, generation, definitionRevision }` enthält |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Quellüberwachung pro App mit Quittungen inspizieren, pausieren oder fortsetzen |

Die CLI stellt dies implizit über das Flag `--no-watch` bei
`omnitron up` bereit — zur Laufzeit können Sie ohne Neustart umschalten.

## Observability pro App {#per-app-observability}

Jede gestartete App meldet:

- **stdio-Logs** → werden vom Log-Collector-Service des Daemons erfasst.
- **Prozessmetriken** werden vom Daemon erfasst. Worker-Messwerte erreichen den Controller über die authentifizierte Replikations-Outbox.
- **Health-Probes** → werden vom Health-Scheduler des Daemons abgerufen.
- **Ready / Shutdown** → IPC-Handshake auf dem Fork-Kanal.

Der Orchestrator instrumentiert jeden Fork, sodass diese Signale
automatisch erfolgen — Apps müssen über das Laden der Module
`titan-health` / `titan-metrics` hinaus nichts explizit verdrahten.

## Fehlerwiederherstellung {#failure-recovery}

| Symptom                            | Reaktion des Orchestrators                                     |
| ---------------------------------- | -------------------------------------------------------------- |
| Kindprozess endet mit Exit-Code ungleich null | Neustartrichtlinie anwenden; Backoff; `restarts++` persistieren |
| Timeout des Kindprozesses beim Ready-Handshake | Als Startfehler behandeln; Backoff; bis zu `maxRestarts` erneut versuchen |
| Container-Identitätsabweichung     | Fehler melden; App als `crashed` markieren; kein automatischer Neustart |
| TS-Kompilierungsfehler             | Fehler melden; im Dev-Modus versucht der Watcher beim nächsten Speichern erneut zu kompilieren |
| Bootstrap-Modul nicht gefunden     | Als `crashed` markieren; Fehler des Loaders melden             |
| Janitor findet verwaisten Prozess (Orphan) | Verwaisten Prozess per `SIGKILL` beenden; protokollieren |

## Anti-Patterns {#anti-patterns}

- **Ein einzelnes riesiges Bootstrap mit vielen `@Module`s im Classic-Modus.**
  Lädt alles in einem einzigen Prozess. Bevorzugen Sie den Module-Worker-Modus mit
  einem Prozess pro Zuständigkeitsbereich.
- **Eingriffe in die Zustandsdatenbank des Daemons, um eine abgestürzte App zu entfernen.** Verwenden Sie
  `omnitron stop project/stack/app`, um die betroffene Anwendung anzusprechen.
- **Datei-Watcher in der Produktion.** Verschwendet CPU und birgt das Risiko,
  bei einem Konfigurations-Push versehentlich ein Hot Reload in der Produktion auszulösen. Produktions-Ökosysteme
  sollten im Stack- oder App-Eintrag `watch: false` setzen
  (oder den Daemon mit `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1` starten).
- **Zyklische Topologie-Deklarationen.** Der Abhängigkeits-Resolver
  erkennt Zyklen und verweigert den Start. Strukturieren Sie den Code um, um den
  Zyklus aufzubrechen (häufig durch Einführung eines gemeinsamen Schnittstellenmoduls, das beide
  Seiten importieren).
- **Mischung von Classic- und Worker-Modus in einer App.** Entscheiden Sie sich für einen Modus. Der
  Orchestrator kann beide Modi nebeneinander ausführen, jedoch nur über verschiedene
  Apps hinweg — innerhalb einer App gilt der Modus global.

## Stopp-Bestätigungen {#stop-acknowledgements}

Eine Anwendung wird erst dann als `stopped` markiert, wenn ihr Supervisor, ihre klassische Prozessgruppe
und ihre Topologie-Pools die Beendigung bestätigt haben. Fehlgeschlagene Pools behalten ihre Handles zur
Wiederherstellung. Der klassische Launcher verwendet den Prozessbeendigungs-Helfer von Titan; ein gesendetes
Signal oder eine abgelaufene Wartezeit kann nicht als erfolgreicher Stopp gewertet werden.

Der Infrastruktur-Abbau meldet fehlgeschlagene Container und behält die Stack-Eigentümerschaft sowie
Port-Reservierungen bei, bis die Entfernung erfolgreich ist. Der Xec-Docker-Adapter löst einen Namen
auf eine unveränderliche Container-ID auf und prüft nach der Entfernung auf Abwesenheit. Ein ersetzter Name,
ein nicht verfügbarer Daemon oder eine abgelehnte Anfrage stellt einen expliziten Fehler dar.

Der Xec-Docker-Adapter bewahrt die angeforderte Stopp-Schonfrist und räumt
Zeit für die Transportbestätigung ein. Wenn die Frist abläuft, ist das Ergebnis
unbekannt. Prüfen Sie den Container anhand seiner ursprünglichen ID, bevor Sie es erneut versuchen oder
eskalieren.

Die Abmeldung des RPC-Services ist Teil der Bestätigung. Eine fehlgeschlagene Abmeldung behält
ihren Router für einen erneuten Versuch bei, während die Prozessbeendigung weiterhin läuft. Zerstörte Pools weisen
verspätete Hintergrund-Spawns ab; die Zerstörung ist endgültig.

Der Owner speichert pro Projekt/Stack einen SQLite-Fence mit FULL-Durability. Er bindet den Stopp
an exakte Handle-Generationen und eine Operationsidentität. Eine automatische Wiederaufnahme kann
einen absichtlichen Stopp nicht aufheben. Siehe [bestätigte Stack-Stopps](./projects.md#confirmed-stack-stops)
für Controller-/Node-Quittungen, Rollout-Voraussetzungen und verbleibende Allokationslimits.

## Siehe auch {#see-also}

- [Daemon](./daemon.md) — was den Orchestrator aufruft
- [Architektur](./architecture.md) — wo der Orchestrator eingeordnet ist
- [titan-pm](../titan/modules/pm.mdx) — der Prozess-Manager, auf dem der
  Orchestrator aufbaut
- [Services-Referenz](./services-reference.md) — `OmnitronDaemon.exec`
  leitet über den Service-Router weiter
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
