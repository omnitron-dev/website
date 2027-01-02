---
sidebar_position: 7
id: "de/omnitron/configuration"
slug: "/de/docs/omnitron/configuration"
title: "Konfiguration"
description: "Jedes Feld von omnitron.config.ts, defineEcosystem() und defineSystem()."
locale: "de"
canonicalId: "omnitron/configuration"
canonicalSha256: "1ccc3c62490236fa"
---

# Konfiguration {#configuration}

Ein Repository ist ein [Projekt mit vielen Stacks](./projects.md). Verwenden Sie die
Root-Konfiguration für gemeinsame Anwendungsdefinitionen; zusätzliche Konfigurationen
können benannte Stacks beisteuern, ohne weitere Projekte anzulegen.

Omnitron wird über zwei Dateien gesteuert:

| Datei | Zweck | Importiert |
| ----- | ----- | ---------- |
| `omnitron.config.ts` (Repo-Root) | **Ecosystem** — welche Apps existieren, Stacks, Infrastruktur | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (pro App) | **System** — welche Prozesse die App ausführt | `defineSystem({ ... })` |

Das Ecosystem exportiert Daten oder eine Factory als `default`; das Bootstrap exportiert seine
Systemdefinition. Der Ecosystem-Loader prüft das ausgewählte Projektverzeichnis auf
`omnitron.config.ts`, dann `.js` und dann `.mjs`. Eine explizite Datei kann über
`loadEcosystemConfigFile` ausgewählt werden. Der Daemon liest beim Start das Bootstrap jeder App ein.

Verifiziert gegen `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts,
define-system.ts, defaults.ts).

## `defineEcosystem(config)` — `omnitron.config.ts` {#defineecosystemconfig--omnitronconfigts}

```typescript
import { fileURLToPath } from 'node:url';
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  project: 'my-monorepo',
  apps: [{
    name: 'api',
    cwd: fileURLToPath(new URL('./apps/api/', import.meta.url)),
    bootstrap: fileURLToPath(new URL('./apps/api/dist/bootstrap.js', import.meta.url)),
  }],
});
```

Supervisor, Monitoring und Logging verwenden ihre Standardwerte, wenn die jeweiligen Konfigurationsabschnitte weggelassen werden.

### Factories und frische Konfigurationslesevorgänge {#factories-and-fresh-configuration-reads}

Eine asynchrone Factory kann Build-Eingaben von Runtime-Secrets trennen:

```typescript
import { readFile } from 'node:fs/promises';
import { defineEcosystem } from '@omnitron-dev/omnitron';
import type { EcosystemPhase } from '@omnitron-dev/omnitron/config';
import { selectedApplication } from './selected-registration.js';

export default async ({ phase }: { phase: EcosystemPhase }) => defineEcosystem({
  apps: [{
    name: 'api',
    ...selectedApplication,
    ...(phase === 'runtime' && {
      env: { API_TOKEN: (await readFile(new URL('./.local/api-token', import.meta.url), 'utf8')).trim() },
    }),
  }],
});
```

`runtime` ist die Standardphase. Der reguläre Release-Builder übergibt `release`;
er muss das Token aus dem Beispiel nicht lesen. Die im Beispiel ausgewählte Anwendung
muss dennoch ein Bootstrap, ein Skript oder eine exakte Release-Referenz deklarieren. Build-Eingaben
und importierte Registrierungen nehmen an der [Quell-Zulassung](./releases.md) teil.

Jeder Lesevorgang wertet die tatsächliche Datei und ihren vollständigen nativen Import-Graphen in einem neuen,
kurzlebigen Prozess aus. Eine Änderung an einem transitiven Import wird beim nächsten Reload wirksam;
es gibt keinen beibehaltenen ESM- oder CommonJS-Cache aus einer früheren Auswahl. TypeScript,
`import.meta.url`, `createRequire`, das aufrufende Arbeitsverzeichnis und die aktuelle
Umgebung behalten ihre normale Bedeutung. Relative App-Pfade werden anschließend
am Konfigurationsverzeichnis verankert; ein explizites absolutes `cwd` wird beibehalten.

Die Factory gibt einfache deklarative Objekte, Arrays und endliche primitive Werte zurück.
Optionale `undefined`-Werte bleiben erhalten. Funktionen im Ergebnis, Accessoren,
Klasseninstanzen, Zyklen, Symbols und BigInt-Werte werden abgelehnt, anstatt stillschweigend
entfernt oder umgewandelt zu werden. Platzieren Sie ausführbare Lifecycle-Hooks in `defineSystem`, nicht im
Ecosystem-Ergebnis. Eine Factory darf keine Dienste starten und sich nicht darauf verlassen, die
`process.env` des Controllers zu ändern: Ihr Prozess wird nach dem Lesen beendet. Konfiguration bleibt
vertrauenswürdiger ausführbarer Code mit Dateisystem- und Netzwerkzugriff; diese Isolation steuert
Aktualität und Lebensdauer, nicht Berechtigungen.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` ist standardmäßig auf 60 Sekunden eingestellt und akzeptiert einen positiven Wert
von bis zu zehn Minuten. Definitions- und Ecosystem-Lesevorgänge verwenden denselben Child-Lifecycle:
Der Aufrufer wartet auf das Ergebnis und das Prozessende, eine Deadline beendet den Reader und ein
Verbindungsabbruch des Parent-Prozesses beendet einen ausstehenden asynchronen Lesevorgang. Die Ausgabe ist privat und
auf 1 MiB begrenzt; die zurückgegebenen Daten sind auf 16 MiB begrenzt. Fehler behalten einen begrenzten,
von Zugangsdaten bereinigten Grund und eine Ursache bei. Import-Ausgaben verunreinigen das CLI-JSON nicht.

### Felder auf oberster Ebene — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Feld           | Typ                                                        | Erforderlich | Standard                             |
| -------------- | ---------------------------------------------------------- | :----------: | ------------------------------------ |
| `project`      | `string`                                                   |              | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |      ✓       | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |              | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |              | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |              | Port `8080`, Image `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |              | one_for_one / 5 / 60 000 ms / expo (optional in `defineEcosystem`, im aufgelösten `IEcosystemConfig` befüllt) |
| `monitoring`   | `{ healthCheck, metrics }`                                 |              | 15 s / 5 s (optional in `defineEcosystem`, im aufgelösten `IEcosystemConfig` befüllt) |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |              | info / 50 MB / 10 / true / 14 Tage (optional in `defineEcosystem`, im aufgelösten `IEcosystemConfig` befüllt) |

`StackName` ist `'dev' | 'test' | 'staging' | 'prod' | string`.

### `IEcosystemAppEntry` {#iecosystemappentry}

Jeder Eintrag in `apps[]`:

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  releaseFrom?:   ReleaseArtifactReference; // { readonly release: string; readonly manifestSha256: string; readonly app: string }
  releaseEntry?:  string;      // compiled entry path inside an installed release artifact
  requestOnlyEntry?: string;   // compiled request-only entry for shifted-port migration verification
  releaseRoot?:   string;      // physical root directory marking an installed release boundary
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy; // supports afterExhaustion: 'manual' | 'retry'
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  staticCheckoutFiles?: string[]; // exact cwd-relative tracked static browser assets on classic watch:false apps eligible for sdk reattest
  readiness?:     AppReadinessConfig;
  internalServices?: InternalServicePlan; // owner-generated internal-group launch pins; forbidden in project input
}
```

| Feld            | Zweck                                                                     |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | Eindeutige App-ID — wird von jedem CLI-Befehl verwendet                   |
| `bootstrap`     | Quell- oder kompilierter Bootstrap-Pfad, relativ zu `cwd` oder absolut    |
| `script`        | Pfad zu einer klassischen `main.ts` (Legacy-Single-Process-Apps)          |
| `enabled`       | `false` überspringt die App bei `startAll`                                |
| `critical`      | Ein Absturz über `maxRestarts` hinaus fährt den **Daemon** herunter       |
| `dependsOn`     | Wartet, bis diese Apps „healthy“ melden, bevor diese App gestartet wird   |
| `env`           | App-spezifische Umgebungsvariablen, die über die Prozessumgebung zusammengeführt werden |
| `cwd`           | Basis für relative Pfade; wird automatisch auf das Verzeichnis der Konfiguration gesetzt |
| `restartPolicy` | App-spezifische Überschreibung von `supervision` im Ecosystem (einschließlich `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`), das ein verifiziertes Producer-Release-Artefakt importiert |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Kompilierter Einstiegspunkt, Einstiegspunkt für reine Request-Verifizierung und installierter Boundary-Root für Release-basierte Apps |
| `startupTimeout`| Maximale ms für den Ready-Handshake, bevor er als fehlgeschlagen gilt (Standard: `60_000` ms für Bootstrap-Children, `30_000` ms für klassische `script`-Apps) |
| `watch`         | Dateiüberwachung im Dev-Modus: String=Verzeichnis; vollständige Konfiguration; oder `false` |
| `staticCheckoutFiles` | Exakte, relativ zu cwd getrackte statische Browser-Assets (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) bei klassischen `watch: false`-Apps, die für ein reines Checkout-`omnitron sdk reattest` infrage kommen |
| `internalServices` | Vom Owner generierter `InternalServicePlan`, der gepinnte Container- und Endpunkt-Metadaten für isolierte Netzwerke für installierte Worker enthält; wird abgelehnt, wenn er in der Projektkonfiguration angegeben wird |

Ein Ecosystem-Eintrag beschreibt eine Anwendung. Deklarieren Sie Replikat-Anzahlen in den
einzelnen `defineSystem`-Prozesseinträgen mit `processes[].instances`; ein klassischer
`script`-Eintrag startet einen Prozess. Es gibt keine anwendungsweite Überschreibung für `instances`.
Ein Multiplikator ungleich eins in einer bestehenden Konfiguration wird vor Lifecycle-Änderungen abgelehnt,
anstatt stillschweigend weniger Prozesse als angefordert zu starten.
Die Größenanpassung von Runtime-Pools verwendet `omnitron scale <app> <count> --process <pool>` und
schreibt die deklarierte Topologie nicht um.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` enthält 1–16 eindeutig benannte Prüfungen. `intervalMs` (1–300 Sekunden,
Standardwert 5 Sekunden) begrenzt die Wiederverwendung von Ergebnissen; `timeoutMs`
(100 ms–10 Sekunden, Standardwert 3 Sekunden) begrenzt jede HTTP-Prüfung. HTTP-Probes
deklarieren `url`, einen optionalen erfolgreichen `expectedStatus` sowie ein optionales
`expect` mit 1–16 exakten JSON-Skalarfeldern. Eine Heartbeat-Probe pro klassischer
Anwendung deklariert `file` relativ zu `cwd` und `maxAgeMs` (1 Sekunde–24 Stunden).
Kombinieren Sie mehrere Fachprüfungen in diesem Bericht. Bootstrap-Anwendungen melden
abgeschlossene Arbeit über `hooks.onHealthCheck`.
Siehe [Beispiele für Readiness und Heartbeats](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Der Dateisystem-Watcher vergleicht ganze Pfadsegmente: `['test']` schließt ein
`test`-Verzeichnis aus; `['test/**']` ist kein Glob-Muster und trifft auf kein
Segment zu. Zu den Standardwerten gehören `node_modules`, `dist`, `.git` und
Testverzeichnisse. Änderungen an Bootstrap-Quellen nutzen den Import-Graphen des
Compilers, einschließlich Workspace-Bibliotheken. Weitere Informationen zu beiden
Watcher-Modi finden Sie im [Entwicklungsrezept](./recipes.md).

Watch ist eine Anwendungsrichtlinie innerhalb eines gemeinsamen Owners. Installierte
Releases sind sowohl vom Watcher als auch von der Quellkompilierung ausgeschlossen,
selbst wenn andere Anwendungen den Entwicklungsmodus nutzen. Ihr `releaseRoot` markiert
die installierte Ausführungsgrenze; Startbelege und Integritätsprüfungen authentifizieren
weiterhin dessen Dateien. Fügen Sie einem Quelleintrag kein `releaseRoot` hinzu, um
die Release-Zulassung zu umgehen.

`watch: false` unterdrückt das automatische Neu-Erstellen und Neustarten für einen
Quelleintrag; ein expliziter Neustart kompiliert jedoch weiterhin die aktuellen
TypeScript-Quellen. Das Deaktivieren von Watch wartet auf die Freigabe des Watchers
und bricht in der Warteschlange befindliche automatische Neustarts ab. Durch das
Aktivieren werden Änderungen abgeglichen, die während der Deaktivierung vorgenommen
wurden, ohne dass eine weitere Bearbeitung erforderlich ist.

Wenn eine Anwendung explizit neu definiert wird, während ein Neustart sie bereits
stoppt, wird die frühere Neustartanforderung abgebrochen – einschließlich bei einer
identischen Neudefinition. Die Anwendung bleibt mit ihrer aktuellen Definition gestoppt;
prüfen Sie sie und starten Sie sie explizit. Das alleinige Deaktivieren des globalen
Watch lässt einen bereits zugelassenen Neustart abschließen, wenn die Definition der
Anwendung unverändert ist.

Das Stoppen und Fortsetzen eines installierten Stacks behält sein verifiziertes Release
unabhängig von dieser Watch-Richtlinie bei. Diese Garantien erfordern einen aktualisierten
Execution-Owner; eine Aktualisierung nur des Controllers kann den bereits in einem
älteren Owner geladenen Watcher nicht ändern.

### `IStackConfig` {#istackconfig}

Ein Stack grenzt eine Umgebung innerhalb eines Projekts ab. Bootvorgänge und
automatische Wiederherstellung lassen aktivierte Stacks unabhängig voneinander zu:
Die lokale Docker-Verfügbarkeit blockiert weder Remote-Anbindungen noch Stacks, die
externe Infrastruktur nutzen. Provisioning-Fehler bleiben an den betroffenen Stack
gebunden, der es mit eigenem exponentiellen Backoff von einer bis fünfzehn Minuten
erneut versucht. Laufende und beeinträchtigte Stacks bleiben unter der
Anwendungs-Supervision; die Wiederherstellung startet sie nicht pauschal komplett neu.

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  managedServiceGroups?: ReadonlyArray<{ app: string; service: string; group: string }>; // controller-generated allocation metadata for isolated internal groups
  installedHandoff?:   ManagedHandoff;
  type:               'local' | 'remote' | 'cluster';
  watch?:             boolean;
  nodes?:             IStackNode[];
  infrastructure?:    Partial<InfrastructureConfig>;
  settings?:          IStackSettings;
  apps?:              string[] | 'all';
  portRange?:         { start: number; end: number };
  serviceOverrides?:  Record<string, IServiceOverride>;
  capacity?:          StackCapacity; // opt-in shared traffic & replica reserve budget
  release?:           StackReleaseRequirements;
}
```

| Feld              | Auswirkung                                                                          |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — einzelner Host; `remote` — einzelner Remote-Host; `cluster` — Multi-Node  |
| `infrastructureOwnership` | `stack` (Standard) besitzt Provisioning/Migrationen; `controller` ist eine generierte, nicht besitzende Node-Zuweisung; `external` verwendet explizit konfigurierte bestehende Dienste |
| `managedOrigin`   | Erforderliche Quellprojekt-/Stack-Bindung für `controller`-Zuweisungen; wird niemals aus einem Projekt-Basisnamen abgeleitet |
| `managedServiceGroups` | Vom Controller generierte `{ app, service, group }`-Bindungen, die an Node-Zuweisungen für [isolierte interne Dienstgruppen](./infrastructure.md#isolated-internal-service-groups) propagiert werden |
| `watch`           | Standard `true` für verwaltete Quellanwendungen; bei Bedarf explizit deaktivieren   |
| `nodes`           | Für `remote`/`cluster`: Liste der `IStackNode`-Teilnehmer                           |
| `infrastructure`  | Stack-spezifische Überschreibung der Ecosystem-`infrastructure`                     |
| `settings`        | Container-Präfix, Port-Offsets, Umgebungsvariablen, Log-Level                       |
| `apps`            | `'all'` oder explizite Liste — welche Ecosystem-Anwendungen in diesem Stack laufen  |
| `portRange`       | Ports für Stack-Dienste innerhalb dieses Bereichs automatisch zuweisen              |
| `serviceOverrides`| Dienstspezifische Überschreibung der deklarierten Infrastruktur (`external`, `docker`, `bareMetal`, `startupTimeout`, `critical: true`, `internalProbeAuth: 'basic' \| 'digest'`, `disabled`) |
| `capacity`        | Opt-in `StackCapacity` (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, optional `monthlyCostPerHost`), verwendet von `omnitron topology capacity` und der Zulassung für Rolling-Deployment-Pausen |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`| Empfängerlokale Zeiger auf verifizierte Release-Installationen (werden niemals über Handoff-RPC übermittelt) |

Nicht besitzende Modi gelten nur für lokale Anwendungszuweisungen. Sie behalten explizite
Verbindungseinstellungen der Anwendung bei, lehnen Infrastrukturdeklarationen auf
Stack-Ebene sowie `serviceOverrides` ab und ignorieren Ecosystem-Infrastrukturstandards,
die möglicherweise zu anderen Stacks gehören. Die Anforderungsermittlung berechtigt
einen Node nicht dazu, Ersatzdienste zu erstellen oder deren Migrationen auszuführen.
Siehe [Infrastruktur-Eigentümerschaft](./infrastructure.md#infrastructure-ownership).

### `IStackNode` {#istacknode}

```typescript
interface IStackNode {
  nodeId?: string;                                 // registered node ID; required for clustered lifecycle effects
  host:    string;
  port?:   number;                                 // daemon port; default 9700
  role:    'app' | 'database' | 'cache' | 'gateway' | 'worker' | 'master';
  apps?:   string[];                               // default 'all'
  ssh?:    { user?; privateKey?; port? };
  label?:  string;
}
```

Jeder Remote-Node betreibt seinen eigenen Omnitron-Daemon (typischerweise als
**Slave**). Der Master-Daemon koordiniert die Zustandsreplikation über den
Dienst `OmnitronSync`.

### `IStackSettings` {#istacksettings}

```typescript
type StackEnvValue = string | { readonly secret: string };

interface IStackSettings {
  redisDbOffset?:              number;   // stack gets non-overlapping Redis DB range
  containerPrefix?:            string;   // default `${project}-${stack}`
  env?:                        Record<string, StackEnvValue>;
  appEnv?:                     Record<string, Record<string, StackEnvValue>>; // per-app env/secret overrides
  logLevel?:                   'fatal'|'error'|'warn'|'info'|'debug'|'trace';
  portOffsets?:                { postgres?, redis?, minio? };
  deploymentLeaseWaitSeconds?: number;
  maintenance?:                { noticeSeconds?: number; etaSeconds?: number; disabled?: boolean };
}
```

Mit Port-Offsets können Sie `dev`- und `staging`-Stacks nebeneinander auf demselben
Host ausführen:

```typescript
stacks: {
  dev:     { type: 'local', settings: { redisDbOffset: 0,  portOffsets: { postgres: 0,  redis: 0,  minio: 0 } } },
  staging: { type: 'local', settings: { redisDbOffset: 5,  portOffsets: { postgres: 10, redis: 10, minio: 10 } } },
}
```

### `supervision` — Neustart-Richtlinie {#supervision--restart-policy}

```typescript
supervision: {
  strategy:     'one_for_one' | 'one_for_all' | 'rest_for_one';
  maxRestarts:  number;
  window:       number;            // ms
  backoff:      IBackoffOptions;   // from titan-pm
}
```

| Strategie       | Verhalten                                                                                     |
| --------------- | --------------------------------------------------------------------------------------------- |
| `one_for_one`   | Nur die abgestürzte Anwendung neu starten; andere laufen weiter                               |
| `one_for_all`   | Alle Anwendungen neu starten, wenn eine abstürzt (atomarer Stack-Neustart)                    |
| `rest_for_one`  | Die abgestürzte Anwendung + jede danach gestartete Anwendung neu starten (Kaskadenkorrektur)  |

Standardwerte: `one_for_one` / `5` Neustarts / `60 000` ms Zeitfenster /
exponentieller Backoff `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| Feld                      | Auswirkung                                      |
| ------------------------- | ----------------------------------------------- |
| `healthCheck.interval`    | Wie oft Probes ausgeführt werden (Standard: 15 s) |
| `healthCheck.timeout`     | Zeitlimit pro Probe (Standard: 5 s)             |
| `metrics.interval`        | Abtastintervall (Standard: 5 s)                 |
| `metrics.historyMaxAge`   | Aufbewahrungsdauer der persistenten Historie (standardmäßig `7d`); Titan validiert die Dauer. Auf verwalteten Mastern mit virtuellen `storageRoots` schützt `ControllerMetricsStorage` die Host-Reserven und passt die Archivierungsfrequenz an ([Observability](./observability.md#virtual-host-reserve-protection)) |
| `metrics.retention`       | Veraltete numerische Einstellung; steuert nicht den persistenten Speicher |
| `alertSink`               | Optionales Netron-Zustellziel `{ app, service, method, host? }` für Daemon-Alarme |

### `logging` {#logging}

```typescript
logging: {
  level:    'info',            // fatal | error | warn | info | debug | trace
  maxSize:  '50mb',            // per-app file size threshold
  maxFiles: 10,                // rotated files to keep
  compress: true,              // gzip rotated files
  databaseRetentionDays: 14,   // age limit for rows in the `logs` table
}
```

`maxSize` und `maxFiles` begrenzen die rotierten **Dateien** auf dem Datenträger.
`databaseRetentionDays` begrenzt die **Tabelle** – ein anderer Speicher mit einem
anderen Fehlermodus, und bis es diese Einstellung gab, hatte die Tabelle überhaupt
keine Begrenzung: Der Entwicklungshost erreichte 13 GB an `logs`. Zwei Wochen sind
lang genug, um einen Vorfall vom Wochenende zu untersuchen, und kurz genug, damit
die Tabelle nicht mehr das größte Objekt auf dem Datenträger bleibt.

Die Aufbewahrung löscht Zeilen; sie verkleinert die Datei nicht. Postgres behält
die freigegebenen Seiten innerhalb der Tabelle und verwendet sie wieder, sodass eine
Tabelle, die einmal groß war, auf dem Datenträger groß bleibt – `doctor` meldet dies
separat als `db.bloated` und weist Sie an, den Speicherplatz mit `VACUUM FULL` oder
`pg_repack` zurückzugewinnen. Eine `logs`-Tabelle, die deutlich größer als ihre aktive
Zeilenanzahl ist, bedeutet, dass die Aufbewahrung funktioniert und der Speicherplatz
einfach nicht zurückgegeben wird.

Der Daemon schaltet die Aufbewahrung **aus**, wenn der Schlüssel in der empfangenen
Konfiguration fehlt – ein falsch gewählter Standardwert innerhalb des Collectors würde
Historie löschen, um deren Löschung niemand gebeten hat. Auf reguläre Weise geladene
Konfigurationen enthalten den obigen Standardwert; von Hand zusammengestellte hingegen nicht.

Anwendungsspezifische Überschreibungen befinden sich in `IAppDefinition.observability.logging`
(siehe `defineSystem` weiter unten).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Wenn konfiguriert, stellt Omnitron pro Stack einen OpenResty/Lua-Gateway-Container
bereit – Reverse Proxy, Wartungsmodus (gesteuert über Redis), Rate Limiting und
zukünftig PoW-Captcha.

## `defineSystem(definition)` — `bootstrap.ts` pro App {#definesystemdefinition--per-app-bootstrapts}

```typescript
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './modules/http.module.js',
      transports: { http: { port: 3000 } },
      health:     { enabled: true },
    },
    {
      name:   'worker',
      module: './modules/worker.module.js',
      instances: 3,
      scaling: { strategy: 'auto', maxInstances: 10, targetCPU: 70 },
    },
  ],
  observability: { metrics: true, logging: { level: 'info' } },
});
```

### Felder auf oberster Ebene — `IAppDefinition` {#top-level-fields--iappdefinition}

| Feld             | Typ                                                                                                                                      | Erforderlich |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | :----------: |
| `name`           | `string`                                                                                                                                 |      ✓       |
| `version`        | `string`                                                                                                                                 |      ✓       |
| `processes`      | `IProcessEntry[]` — muss ≥ 1 enthalten                                                                                                   |      ✓       |
| `requires`       | `IAppRequirements` *(veraltet; verwenden Sie `omnitronConfig.infrastructure` in `config/default.json`)*                                  |              |
| `auth`           | Auth-Manager / JWT-Konfiguration auf App-Ebene                                                                                           |              |
| `config`         | `{ sources?, envPrefix? }`                                                                                                               |              |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                             |              |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                                   |              |
| `omnitronConfig` | `OmnitronAppConfig` — deklarative Infrastruktur (Datenbank, Redis, S3, benutzerdefinierte Dienste)                                       |              |
| `env`            | `Record<string, string>`                                                                                                                 |              |
| `cwd`            | `string`                                                                                                                                 |              |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                       |              |

### `IProcessEntry` — das Herzstück von `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Jeder Eintrag wird zu genau einem Fork (oder einem Pool aus N Forks bei
`instances > 1`).

```typescript
interface IProcessEntry {
  name:            string;
  module:          string;     // path to the @Module file
  critical?:       boolean;
  instances?:      number;     // > 1 = PM pool with load balancing
  topology?:       { expose?: boolean; access?: string[] };
  transports?:     { http?: IHttpTransportConfig; websocket?: IWebSocketTransportConfig };
  rateLimit?:      ProcessRateLimit; // shared HTTP + WS TransportRequestLimiter per worker
  auth?:           IAppDefinition['auth'] | false;
  health?:         { enabled?, interval?, timeout?, retries? };
  startupTimeout?: number;     // default 60_000 for bootstrap children (30_000 for classic script apps)
  scaling?:        { strategy?, maxInstances?, targetCPU?, targetMemory?, queueThreshold?, cooldownPeriod? };
  restartPolicy?:  IRestartPolicy;
  env?:            Record<string, string>;
  customRoutes?:   Array<{ method, pattern, handler }>;
  activation?:     'after-ready'; // defers activation via hooks.prepare until all workers & probes pass (single-instance only)
  hooks?:          /* same shape as IAppDefinition.hooks, plus prepare?: (app, signal) => Promise<PreparedOperation> */;
  observability?:  { metrics?, logging? };
}
```

#### Topologie — prozessübergreifendes Service-Mesh {#topology--cross-process-service-mesh}

```typescript
processes: [
  // Worker exposes its @Service to other processes:
  { name: 'aggregator', module: './aggregator.module.js',
    topology: { expose: true } },

  // Consumer injects proxies to specific sibling services:
  { name: 'gateway', module: './gateway.module.js',
    topology: { access: ['AggregatorService'] } },
]
```

- `expose: true` — Omnitron erkennt `@Service`-Metadaten aus diesem
  Prozess automatisch und registriert einen Proxy im privaten
  Netron-Kontext der Anwendung. Pools nutzen Lastverteilung (Load-Balanced
  Dispatch); Singletons folgen ihrem aktuellen Kindprozess.
- `access: [...]` — Liste der Netron-Dienstnamen, die dieser Prozess
  benötigt. Bootstrap injiziert Proxys unter
  `createToken('topology:{ServiceName}')` in die DI.

Dienstnamen werden innerhalb eines Anwendungsstarts aufgelöst. Identische Namen
in einem anderen Projekt oder Stack sind unabhängig; doppelte Provider
innerhalb derselben Anwendung lassen den Start fehlschlagen. Siehe
[Dienstisolation in Anwendungen](./topology.md#application-service-isolation).

`access` deklariert injizierte Geschwister-Proxys. Prozesse innerhalb einer
Anwendung teilen sich ihren privaten Dienst-Namespace. Dies schafft keine
OS-Isolation und keine Autorisierung pro Methode zwischen diesen
Geschwisterprozessen.

#### Transporte {#transports}

```typescript
interface IHttpTransportConfig {
  port: number;
  host?: string;
  cors?: any;
  // ...
}

interface IWebSocketTransportConfig {
  port: number;
  host?: string;
  path?: string;
  // ...
}
```

Setzen Sie `transports.http.port` oder `.websocket.port`, um Netron
über diese Protokolle von genau diesem Prozess aus bereitzustellen.

#### Skalierung (Pool-Modus, `instances > 1`) {#scaling-pool-mode-instances--1}

```typescript
scaling: {
  strategy:        'auto' | 'fixed',
  maxInstances:    10,         // default: instances * 4
  targetCPU:       70,         // default: 70 (% per instance)
  targetMemory:    80,         // default: 80 (% heap)
  queueThreshold:  100,        // default: 10 pending RPC calls before scale-up
  cooldownPeriod:  60_000,     // default: 30_000 ms
}
```

Die Strategie `auto` verwendet den `titan-pm`-Autoscaler — der Orchestrator
fügt Worker anhand der Zielwerte hinzu oder entfernt sie (Standardwerte bei
Weglassen: `maxInstances: instances * 4`, `targetCPU: 70`, `targetMemory: 80`,
`queueThreshold: 10` und `cooldownPeriod: 30_000`). `fixed` hält die deklarierte
Anzahl an `instances` unabhängig von der Last konstant.

#### Authentifizierung pro Prozess {#per-process-auth}

```typescript
processes: [
  // Inherit app-level auth:
  { name: 'http', module: './http.js' },

  // Override:
  { name: 'metrics', module: './metrics.js', auth: false },  // explicitly no auth
  { name: 'admin',   module: './admin.js',
    auth: { jwt: { enabled: true, tokenCacheTtl: 60 } } },
]
```

`auth: false` deaktiviert sie explizit; wird sie weggelassen, wird die
Authentifizierung der App geerbt.

### `OmnitronAppConfig` — deklarative Infrastruktur (`config/default.json` pro App) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

Liegt in `config/default.json` unter dem Schlüssel `omnitron` (nicht in
`bootstrap.ts`):

```json
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "s3":       { "bucket": "uploads", "quota": "10gb" },
    "services": {
      "discovery":     true,
      "notifications": true
    },
    "infrastructure": {
      "search": {
        "type": "daemon",
        "ports": { "http": 9200 },
        "env":   { "SEARCH_URL": "http://${host}:${port:http}" },
        "docker": { "image": "elasticsearch:8.11.0" }
      }
    }
  }
}
```

| Feld             | Typ                                                                                                                                                                    |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `database`       | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` wird nicht ausgewertet; jede App erhält eine eigene Datenbank im gemeinsam genutzten PostgreSQL-Container des Stacks) |
| `redis`          | `boolean \| { prefix?, dedicated? }` (`dedicated` wird nicht ausgewertet; jede App teilt sich den Redis-Container des Stacks mit einem zugewiesenen DB-Index)        |
| `s3`             | `boolean \| { bucket?, quota? }`                                                                                                                                       |
| `services`       | `{ discovery?, notifications?, pricing? }`                                                                                                                             |
| `infrastructure` | `Record<string, IServiceRequirement>` — benutzerdefinierte Container                                                                                                   |

`services` aktiviert gemeinsam genutzte Funktionen, die der Daemon für Sie
verdrahtet, statt Infrastruktur zu provisionieren:

| Flag            | Was verdrahtet wird                                                                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `discovery`     | Registriert die App bei der Service Discovery                                                                                                                |
| `notifications` | Verbindet die App mit der Notifications-Redis-Datenbank                                                                                                      |
| `pricing`       | Injiziert `pricingRedis` — Host, Port, Passwort und den **eigenen Redis-Datenbankindex der Pricing-App** — damit diese App Preisdaten direkt an der Quelle lesen kann, statt sie per RPC abzufragen |

Bei `pricing` lohnt es sich zu wissen, dass es existiert: Es ist von Grund auf
App-übergreifend konzipiert, der Datenbankindex wird vom Daemon zugewiesen statt
von Ihnen eingetragen, und nichts anderes verschafft einer App eine Verbindung
zum Redis einer anderen App.

Omnitron liest diese Angaben ein, provisioniert fehlende Infrastruktur und
injiziert beim Start die aufgelösten Umgebungsvariablen (`DATABASE_URL`,
`REDIS_URL`, `SEARCH_URL`) in die App. Die App codiert niemals
Infrastruktur-Adressen fest ein.

→ Vollständige Referenz: [Infrastruktur](./infrastructure.md).

### Lifecycle-Hooks {#lifecycle-hooks}

`hooks` auf App- und Prozessebene haben dieselbe Struktur:

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any, RootModule?: ModuleConstructor) => Promise<void>;
  beforeStart?:  (app: any) => Promise<void>;
  prepare?:      (app: any, signal: AbortSignal) => Promise<PreparedOperation>; // required when activation: 'after-ready'
  afterStart?:   (app: any) => Promise<void>;
  beforeStop?:   (app: any) => Promise<void>;
  afterStop?:    () => Promise<void>;
  onHealthCheck?: (app: any) => Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks?: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; message?: string }>;
  }>;
}
```

Hooks auf Prozessebene überschreiben jene auf App-Ebene. Bei Klassenmodul-Einträgen
(einschließlich benannter Exporte) erhält `afterCreate(app, RootModule)` exakt den
geladenen `ModuleConstructor`, der an `Application.create` übergeben wurde, sodass
Worker-lokale Bindungen und
[`@omnitron-dev/omnitron/storage-bootstrap`](./infrastructure.md#storage-roots-and-batch-reservations)
dieselbe Klassenidentität ohne Double-Bundle-Abweichungen teilen (bei Factory-
oder Namespace-Fallbacks nicht vorhanden; bestehende einargumentige
`afterCreate(app)`-Hooks bleiben kompatibel). Verwenden Sie `beforeStart` für
Schema-Plausibilitätsprüfungen, `prepare` (mit `activation: 'after-ready'` bei
Single-Instance-Prozessen anstelle von `afterStart`), um die Aktivierung von
der verifizierten Bereitschaft von Workern und Probes abhängig zu machen (sobald
ein Prozess `activation` deklariert, wird der Standardwert für
`shutdown.timeout` auf `15_000` ms / `PREPARED_SHUTDOWN_MS` gesetzt),
`afterStart` für das Vorwärmen des Caches und `onHealthCheck`, um
benutzerdefinierte Prüfungen an den Health-Probe weiterzugeben. Installierte
Bootstrap-Worker, die einer isolierten Dienstgruppe zugewiesen sind, erhalten
zudem `observeInternalGroup?: (group: string) => Promise<RuntimeInternalGroupObservation>`
auf dem verifizierten `InstalledRuntimeContext` (`RUNTIME_CONTEXT` aus
`@omnitron-dev/omnitron/runtime`), was den angehefteten Dienststatus sowie
`workersReady: boolean` zurückgibt, sodass Hintergrundjobs auf bestätigte
Peer-Worker warten können. Geben Sie benannte `checks` mit aussagekräftigen
`message`-Werten zurück: Beliebige Felder wie `details` sind nicht Teil des
Prozess-Health-Vertrags. Der Daemon bewahrt Check-Namen und -Meldungen sowohl
für das CLI als auch für die Console. Siehe
[Domain-Bereitschaft](./diagnostics.md#domain-readiness).

### Benutzerdefinierte Routen {#custom-routes}

```typescript
processes: [{
  name: 'http',
  module: './http.module.js',
  transports: { http: { port: 3000 } },
  customRoutes: [
    { method: 'GET', pattern: '/healthz',
      handler: async () => new Response('ok', { status: 200 }) },
    { method: 'POST', pattern: '/webhooks/github',
      handler: async (req) => handleGithub(req) },
  ],
}]
```

Benutzerdefinierte Routen laufen neben den über Netron bereitgestellten
Diensten auf demselben HTTP-Transport.

## Daemon-Konfiguration — `IDaemonConfig` (nicht Projektkonfiguration) {#daemon-config--idaemonconfig-not-project-config}

Die eigene Konfiguration des Daemons — Pfade, Ports, Rolle, Cluster, Secrets,
Health-Monitor — befindet sich **nicht** in `omnitron.config.ts`. Standardwerte
sind fest eincompiliert (siehe
[Daemon / Konfigurationsstandards](./daemon.md#daemon-configuration)).
Persistieren Sie unterstützte Instanzrichtlinien in `~/.omnitron/config.json`
(oder im gewählten `OMNITRON_HOME`). CLI-Flags und Umgebungsvariablen
überschreiben nur die Einstellungen, die sie ausdrücklich bereitstellen. Dies
sind Starteinstellungen, keine Live-Mutationen.

```typescript
interface IDaemonConfig {
  socketPath:  string;     // ~/.omnitron/daemon.sock
  port:        number;     // TCP, default 9700
  host:        string;     // bind address; effectiveBindHost() defaults to 127.0.0.1 on master, 0.0.0.0 on slave when omitted
  advertiseHost?: string;  // advertised cluster host when different from bind address
  httpPort:    number;     // default 9800
  consoleBindHost?: string; // bind address for Console HTTP/WS listener
  pidFile:     string;     // ~/.omnitron/daemon.pid
  stateFile:   string;     // ~/.omnitron/state.json (legacy import path; live state is data/daemon-state.db)
  logDir:      string;     // ~/.omnitron/logs
  role:        'master' | 'slave';
  master?:     { host: string; port: number };
  sync?:       ISyncConfig;
  cluster?:    { enabled, discovery?: 'postgres' | 'redis' | 'static', clusterId?, recipientId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  wsMaxPayload?: number;   // max inbound WebSocket frame size in bytes (default 8 MiB)
  ownerRecovery?: { authorityFile: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] }; // legacy alias
  releaseBuildConcurrency?: number;
  executionHost?:    { enabled: boolean; directory?: string }; // resident execution owner toggle and state dir
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean; protectedPaths?: string[] }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? }; // intervalMs defaults to 60 000 ms in DEFAULT_DAEMON_CONFIG
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

Drei weitere Einstellungen auf Instanzebene werden in `SavedDaemonConfig`
(`~/.omnitron/config.json`) statt direkt auf `IDaemonConfig` gespeichert:
`webapp?: boolean` (ob der Console-Server automatisch gestartet werden soll),
`releaseStore?: ReleaseStoreConfig` (S3-kompatibler Artefaktspeicher
`{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`)
und `storageRoots?: StorageRootPolicy` (instanzlokale Dateisystem-Identitäten,
die über `omnitron storage roots` gespeichert werden, initial über
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` und
`OMNITRON_STORAGE_SCRATCH_ROOT` vorbelegt werden können, niemals in
RPC-sichtbare Daemon-Einstellungen zusammengeführt werden und bei Konfiguration
im virtuellen Modus auch
[`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection)
auf verwalteten Mastern aktivieren).

### Richtlinie für Datenbank-Backups {#database-backup-policy}

Fügen Sie dieses Feld in die bestehende `config.json` des Daemons ein und
behalten Sie dabei deren übrige Einstellungen sowie private Dateiberechtigungen
bei:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Der Wert ist eine positive Ganzzahl in Millisekunden, höchstens `86400000`
(24 Stunden). Bei Weglassen werden 30 Minuten gewählt. Dasselbe Zeitbudget gilt
für jeden lokalen oder Docker-PostgreSQL-Dump sowie jede Wiederherstellung,
einschließlich Streams, Kompression und dauerhafter Dateiveröffentlichung.
Ungültige Werte verhindern den Start, bevor Backup-RPC und Zeitpläne verfügbar
werden. S3-Objektübertragungen und Tor-Archive verwenden diese Einstellung nicht.

Laden Sie eine geänderte Richtlinie über einen geplanten Neustart oder eine
geprüfte [Backend-Ersetzung](./backend-handoff.md). Lesen Sie den wirksamen Wert
`databaseTimeoutMs` und den letzten geplanten Durchlauf mit
`omnitron backup schedules --json` aus. Das Zeitlimit umfasst auch die Zeit für
das Schreiben eines wachsenden Archivs. Bei Ablauf meldet die Diagnose die
Phase sowie die verarbeiteten Archiv-Bytes. Bei einem gzip-Dump entspricht diese
Zahl den komprimierten Bytes. PostgreSQL meldet den unkomprimierten
Übertragungsfortschritt separat. Stellen Sie sicher, dass der Speicherplatz für
das gesamte Archiv ausreicht, wenn Sie das Budget erhöhen. SQL-Anweisungen, die
vor Ablauf des Zeitlimits einer Wiederherstellung angewendet wurden, können in
der Datenbank verbleiben. Siehe [Backup und Wiederherstellung](./cli.md#backups).

#### Lokale Datenbanken von geplanten Dumps ausschließen {#scheduled-database-exclusions}

Ab Version 0.4.13 fügt der Quellcode `backups.scheduledDatabaseExclusions` zur
`config.json` des Daemons hinzu. Setzen Sie es auf eine Liste exakter
`project/stack/database`-Ziele. Ein Eintrag mit dem Namen `project/stack` deckt
jede PostgreSQL-Datenbank in diesem Stack auf diesem Host ab. So kann
beispielsweise ein Entwickler einen reproduzierbaren Cache und eine
Scratch-Umgebung ausschließen, während der bestehende stündliche Zeitplan
weiterhin die übrigen Datenbanken schützt.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Eine weggelassene oder leere Liste schließt jede infrage kommende Datenbank ein.
Der Daemon wendet die Richtlinie beim Start auf geplante `all`-, `full`- und
Einzeldatenbank-Durchläufe an. Backups der Control-Plane, des Daemon-Zustands
und weiterer Ressourcen behalten ihren normalen Umfang. Nach einem geprüften
Neustart oder einer Backend-Ersetzung zeigt `omnitron backup schedules --json`
die geladenen Ausschlüsse, die dadurch abgedeckten erreichbaren Datenbanken
sowie die von jedem Durchlauf protokollierten Ausschlüsse an. Manuelle Backups
und Wiederherstellungen verwenden weiterhin den protokollierten Datenbankursprung.
Die geplante Rotation behält Archive, die zu einer ausgeschlossenen Datenbank
gehören. Sie bewahrt auch ältere Archive auf, wenn deren protokollierter
Ursprung auf einen Ausschluss passen könnte. Andere Datenbanken behalten ihre
normale Rotation bei.

## Runtime-DTOs (über RPC zurückgegeben) {#runtime-dtos-returned-by-rpc}

Diese Strukturen erscheinen in der JSON-Ausgabe von `omnitron status` sowie in
den Daten der Webanwendung.

### `ProcessInfoDto` {#processinfodto}

```typescript
interface ProcessInfoDto {
  name:       string;
  pid:        number | null;
  status:     'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
  cpu:        number;
  memory:     number;
  uptime:     number;
  restarts:   number;
  instances:  number;
  port:       number | null;
  mode:       'classic' | 'bootstrap';
  critical:   boolean;
  workspace?: RuntimeStackScope | null; // { project: string; stack: string } | null
  release?:   unknown;
  generation?: string;
  watch?:      SourceWatchReading;   // build state, attempt, accepted & sanitized issue
  processes?: SubProcessInfoDto[];   // bootstrap mode
}
```

### `DaemonStatusDto` {#daemonstatusdto}

```typescript
interface DaemonStatusDto {
  version:      string;
  pid:          number;
  uptime:       number;
  apps:         ProcessInfoDto[];
  totalCpu:     number;
  totalMemory:  number;
  daemonMemory?: number;
  appsMemory?:   number;
  execution?:   unknown;
  build?:       unknown;
}
```

### `AggregatedMetricsDto`, `AggregatedHealthDto`, `LogEntryDto`, `AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

Definiert in `src/config/types.ts` — dort finden Sie die genauen
Feldstrukturen (`AggregatedHealthDto.apps[name]` enthält außerdem das optionale Feld `observedAt`). Die CLI und die Webanwendung verwenden diese direkt über den
typisierten `DaemonClient`.

## Validierung {#validation}

`defineSystem()` validiert synchron beim Laden des Moduls mithilfe von `validateProcessTopology`
(ebenfalls exportiert aus `@omnitron-dev/omnitron` und `@omnitron-dev/omnitron/config`):

| Prüfung                                         | Wirft                                           |
| --------------------------------------------- | ----------------------------------------------- |
| `name` fehlt oder ist kein String             | `DefineSystemError`                             |
| `processes` leer                              | `DefineSystemError('At least one process must be defined')` |
| Nicht-einfache (non-plain) oder nicht-aufzählbare Prozessdeskriptoren | `DefineSystemError` (`validateProcessTopology`) |
| Prozess ohne `name`                           | `DefineSystemError('Every process must have a name')` |
| Prozess ohne `module`                         | `DefineSystemError('Process X must have a module path')` |
| Doppelter Prozessname                         | `DefineSystemError('Duplicate process name X')` |
| HTTP-Port keine Ganzzahl zwischen 1 und 65535 | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket-Port keine Ganzzahl zwischen 1 und 65535 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| Fester HTTP-/WS-Port mit `instances > 1` oder überlappenden Bind-Adressen (`0.0.0.0`, `[::]`, kanonisiertes IPv6) | `DefineSystemError` (`validateProcessTopology`) |
| Ungültige Auto-Scaling-Grenzen (muss `2 <= instances <= maxInstances` erfüllen) | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` mit `instances > 1`, fehlendem `hooks.prepare` oder kombiniert mit `afterStart` | `DefineSystemError` (`validateProcessTopology`) |
| `rateLimit` bei einem Prozess ohne HTTP-/WS-Port oder mit nicht serialisierbarer Policy | `DefineSystemError` (`validateRateLimits`) |

Ungültige Konfigurationen schlagen bei `import('bootstrap.js')` fehl — der Daemon
gibt den Fehler weiter und markiert die App als `errored`.

## Verhalten des Loaders {#loader-behaviour}

`loadEcosystemConfig(cwd)` in `loader.ts` prüft `omnitron.config.ts`,
`omnitron.config.js` und `omnitron.config.mjs` **direkt in `cwd`** — es
durchläuft keine übergeordneten Verzeichnisse. Beim Ausführen von `omnitron up` prüft die Auflösung:

1. Explizites `--config <path>`.
2. Explizites `--project <name>` in der Projekt-Registry.
3. Registriertes Projekt, das zu `cwd` passt (`omnitron.config.ts` direkt in `cwd`).
4. Erstes registriertes Projekt, danach `loadEcosystemConfig(cwd)`.

Benutzerdefinierte Stacks, die in `omnitron.stacks.json` im Projektverzeichnis gespeichert sind, werden
unter den Deklarationen aus `omnitron.config.ts` zusammengeführt (`config.stacks` hat bei Namenskollisionen
Vorrang). `@omnitron-dev/omnitron/config` exportiert außerdem
`createOmnitronConfigSchema(z)` (Zod-Validator für den `omnitron`-Block in
`config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`,
`DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` und `DAEMON_SERVICE_ID`.

`cwd` auf `IEcosystemAppEntry` wird automatisch auf das Verzeichnis der
Konfiguration gesetzt, die die App deklariert hat — relative Pfade innerhalb des App-Eintrags
werden gegen das Projekt-Stammverzeichnis aufgelöst, nicht gegen das Arbeitsverzeichnis
des Daemons. Ein manuelles Überschreiben ist selten erforderlich.

## Empfohlene Verzeichnisstruktur {#recommended-layout}

:::filetree{title="my-monorepo/"}
- `omnitron.config.ts` — defineEcosystem({...})
- `apps/`
  - `api/`
    - `src/bootstrap.ts` — defineSystem({...})
    - `src/modules/http.module.ts`
    - `src/modules/worker.module.ts`
    - `config/default.json` — OmnitronAppConfig
    - `dist/bootstrap.js` — kompiliertes Artefakt
  - `ingest/`
- `infra/`
  - `nginx/` — Gateway-Konfigurationen (referenziert über ecosystem.gateway)
- `package.json`
:::

## Anti-Patterns {#anti-patterns}

- **Geheimnisse (Secrets) in `omnitron.config.ts` ablegen.** Die Datei wird
  committet. Verwenden Sie `omnitron secret set` und lesen Sie die Werte innerhalb der App
  über `process.env` aus.
- **`bootstrap` und `script` bei derselben App mischen.** Wählen Sie eine Variante:
  `bootstrap` für neuen Code, `script` nur für klassische
  Legacy-Apps.
- **Portnummern über Stacks hinweg fest kodieren.** Verwenden Sie `portOffsets`, damit
  Dev- und Staging-Umgebungen auf einem Host koexistieren können.
- **`instances > 1` ohne `topology.expose`.** Pool-Worker sind
  für Geschwisterprozesse ohne `expose` unsichtbar. Fügen Sie es hinzu oder
  verzichten Sie auf den Pool.
- **Überall `critical: true` setzen.** Dann markiert jede erschöpfte Neustart-Schleife die
  App als `crashed` und eskaliert an ihren Supervisor (wodurch Geschwister-Kindprozesse unter
  `one_for_all` / `rest_for_one` beendet werden, ohne den Daemon oder unabhängige
  Apps zu stoppen). Reservieren Sie `critical` für Prozesse oder Apps, deren Ausfall den
  Stack tatsächlich unbrauchbar macht.
- **`config/default.json` manuell bearbeiten, um Infrastruktur hinzuzufügen**,
  anstatt `OmnitronAppConfig` zu verwenden. Das Schema wird
  validiert — der deklarative Weg ist der richtige.

## Richtlinie für interaktives SSH {#interactive-ssh-policy}

`IDaemonConfig.terminal` akzeptiert `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` und `disconnectTimeoutMs`, wenn ein Daemon programmatisch erstellt oder gestartet wird (`DaemonStartOptions`). Dies wird nicht aus `omnitron.config.ts` gelesen. Siehe die [Tabelle der SSH-Richtlinien und Standardwerte](./terminal.md#session-lifetime-and-limits).


## Exporte des Datei-Workspace {#file-workspace-exports}

`files` in `~/.omnitron/config.json` konfiguriert den Administrator-Dateizugriff pro Node; es ist keine Einstellung des Projekt-Ökosystems. Bei Weglassen wird das Dateisystem `/` im Rahmen der Betriebssystem-Berechtigungen des Daemons freigegeben. Setzen Sie `enabled: false` oder `roots: []`, um Exporte zu deaktivieren. Ein explizites `roots`-Array ersetzt den Standard durch `{ id, label, path, readOnly?, protectedPaths? }`-Einträge (bis zu 128 Root-relative geschützte Pfade pro Root). Siehe [Datei-Workspace](./files.md#configure-access-per-node) für Konfigurationsbeispiele und Grenzen.

## Siehe auch {#see-also}

- [Architektur](./architecture.md) — was diese Konfigurationen steuern
- [Daemon](./daemon.md) — eigene Konfiguration und Lebenszyklus
- [Orchestrator](./orchestrator.md) — was beim Start aus `defineSystem` wird
- [Infrastruktur](./infrastructure.md) — `OmnitronAppConfig` im Detail
- [CLI](./cli.md) — Befehle, die diese Konfiguration lesen
