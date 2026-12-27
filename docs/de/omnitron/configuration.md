---
sidebar_position: 7
id: "de/omnitron/configuration"
slug: "/de/docs/omnitron/configuration"
title: "Konfiguration"
description: "Jedes Feld von omnitron.config.ts, defineEcosystem() und defineSystem()."
locale: "de"
canonicalId: "omnitron/configuration"
canonicalSha256: "d550fb0ea68e9e97"
---

# Konfiguration {#configuration}

Ein Repository entspricht einem [Projekt mit vielen Stacks](./projects.md). Verwenden Sie die Root-Konfiguration für gemeinsam genutzte Anwendungsdefinitionen; zusätzliche Konfigurationen können benannte Stacks beisteuern, ohne weitere Projekte anzulegen.

Omnitron wird über zwei Dateien gesteuert:

| Datei | Zweck | Importe |
| ----- | ----- | ------- |
| `omnitron.config.ts` (Repository-Root) | **Ecosystem** — welche Apps existieren, Stacks, Infrastruktur | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (pro App) | **System** — welche Prozesse die App ausführt | `defineSystem({ ... })` |

Das Ecosystem exportiert Daten oder eine Factory als `default`; die Bootstrap-Datei exportiert ihre Systemdefinition. Der Ecosystem-Loader prüft das ausgewählte Projektverzeichnis auf `omnitron.config.ts`, danach auf `.js` und anschließend auf `.mjs`. Mit `loadEcosystemConfigFile` lässt sich eine explizite Datei auswählen. Der Daemon liest beim Start die Bootstrap-Datei jeder App ein.

Verifiziert gegen `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts, define-system.ts, defaults.ts).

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

Supervisor, Monitoring und Logging verwenden ihre Standardwerte, wenn ihre jeweiligen Konfigurationsabschnitte ausgelassen werden.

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

`runtime` ist die Standardphase. Der reguläre Release-Builder übergibt `release`; er muss das Token aus dem Beispiel nicht auslesen. Die ausgewählte Anwendung des Beispiels muss dennoch eine Bootstrap-Datei, ein Skript oder eine exakte Release-Referenz deklarieren. Build-Eingaben und importierte Registrierungen nehmen an der [Quellcode-Zulassung](./releases.md) teil.

Jeder Lesevorgang wertet die eigentliche Datei und ihren vollständigen nativen Import-Graphen in einem neuen, kurzlebigen Prozess aus. Änderungen an einem transitiven Import greifen beim nächsten Neuladen; es bleibt kein ESM- oder CommonJS-Cache aus einer früheren Auswahl erhalten. TypeScript, `import.meta.url`, `createRequire`, das aufrufende Arbeitsverzeichnis und die aktuelle Umgebung behalten ihre normale Bedeutung. Relative App-Pfade werden anschließend am Konfigurationsverzeichnis verankert; ein explizites absolutes `cwd` bleibt erhalten.

Die Factory gibt einfache deklarative Objekte, Arrays und endliche primitive Werte zurück. Optionale `undefined`-Werte bleiben erhalten. Funktionen im Ergebnis, Accessors, Klasseninstanzen, Zyklen, Symbols und `bigint`-Werte werden abgelehnt, anstatt stillschweigend entfernt oder umgewandelt zu werden. Platzieren Sie ausführbare Lifecycle-Hooks in `defineSystem`, nicht im Ergebnis des Ecosystems. Eine Factory darf keine Services starten und sich nicht darauf verlassen, die `process.env` des Controllers zu verändern: ihr Prozess wird nach dem Einlesen beendet. Konfiguration bleibt vertrauenswürdiger ausführbarer Code mit Dateisystem- und Netzwerkzugriff; diese Isolation steuert Aktualität und Lebensdauer, nicht Berechtigungen.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` beträgt standardmäßig 60 Sekunden und akzeptiert einen positiven Wert bis zu zehn Minuten. Definitions- und Ecosystem-Lesevorgänge nutzen denselben Kindprozess-Lifecycle: Der Aufrufer wartet auf das Ergebnis und das Beenden des Prozesses, ein Zeitlimit beendet den Reader, und ein Verbindungsabbruch des Elternprozesses beendet einen ausstehenden asynchronen Lesevorgang. Die Ausgabe ist privat und auf 1 MiB begrenzt; die zurückgegebenen Daten sind auf 16 MiB begrenzt. Fehler behalten eine begrenzte, von Zugangsdaten bereinigte Begründung und Ursache. Import-Ausgaben verunreinigen das CLI-JSON nicht.

### Felder auf oberster Ebene — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Feld             | Typ                                                        | Erforderlich | Standardwert                                   |
| ---------------- | ---------------------------------------------------------- | :----------: | ---------------------------------------------- |
| `project`        | `string`                                                   |              | —                                              |
| `apps`           | `IEcosystemAppEntry[]`                                     |      ✓       | —                                              |
| `stacks`         | `Record<StackName, IStackConfig>`                          |              | —                                              |
| `infrastructure` | `InfrastructureConfig`                                     |              | —                                              |
| `gateway`        | `{ port?, configDir?, image? }`                            |              | Port `8080`, Image `openresty/openresty:alpine`|
| `supervision`    | `{ strategy, maxRestarts, window, backoff }`               |      ✓       | one_for_one / 5 / 60 000 ms / expo             |
| `monitoring`     | `{ healthCheck, metrics }`                                 |      ✓       | 15 s / 5 s                                     |
| `logging`        | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |      ✓       | info / 50 MB / 10 / true / 14 Tage             |

`StackName` ist `'dev' | 'test' | 'staging' | 'prod' | string`.

### `IEcosystemAppEntry` {#iecosystemappentry}

Jeder Eintrag in `apps[]`:

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy;
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  readiness?:     AppReadinessConfig;
}
```

| Feld            | Zweck                                                                                |
| --------------- | ------------------------------------------------------------------------------------ |
| `name`          | Eindeutige App-ID — wird von jedem CLI-Befehl verwendet                              |
| `bootstrap`     | Pfad zur Quell- oder kompilierten Bootstrap-Datei, relativ zu `cwd` oder absolut     |
| `script`        | Pfad zu einer klassischen `main.ts` (Legacy-Einzelprozess-Apps)                      |
| `enabled`       | `false` überspringt die App bei `startAll`                                           |
| `critical`      | Ein Absturz über `maxRestarts` hinaus fährt den **Daemon** herunter                  |
| `dependsOn`     | Wartet vor dem Start dieser App, bis die genannten Apps als gesund gemeldet werden   |
| `env`           | App-spezifische Umgebungsvariablen, die über die Prozessumgebung gelegt werden       |
| `cwd`           | Basis für relative Pfade; wird automatisch auf das Konfigurationsverzeichnis gesetzt |
| `restartPolicy` | App-spezifische Überschreibung von `supervision` des Ecosystems                      |
| `startupTimeout`| Maximale ms für den Ready-Handshake, bevor der Start als fehlgeschlagen gilt         |
| `watch`         | Dateiüberwachung im Dev-Modus: String = Verzeichnis; vollständige Konfiguration; oder `false` |

Ein Ecosystem-Eintrag beschreibt eine Anwendung. Deklarieren Sie Replikatanzahlen in den einzelnen `defineSystem`-Prozesseinträgen mit `processes[].instances`; ein klassischer `script`-Eintrag startet einen Prozess. Es gibt keine anwendungsweite `instances`-Überschreibung. Ein Multiplikator ungleich eins in einer bestehenden Konfiguration wird vor Lifecycle-Änderungen abgelehnt, anstatt stillschweigend weniger Prozesse als angefordert zu starten. Die Skalierung von Pools zur Laufzeit erfolgt über `omnitron scale <app> <count> --process <pool>` und schreibt die deklarierte Topologie nicht um.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` enthält 1–16 eindeutig benannte Prüfungen. `intervalMs` (1–300 Sekunden, Standardwert 5 Sekunden) begrenzt die Wiederverwendung von Ergebnissen; `timeoutMs` (100 ms–10 Sekunden, Standardwert 3 Sekunden) begrenzt jede HTTP-Prüfung. HTTP-Probes deklarieren `url`, einen optionalen erfolgreichen `expectedStatus` und ein optionales `expect` mit 1–16 exakten skalaren JSON-Feldern. Eine Heartbeat-Probe pro klassischer Anwendung deklariert `file` relativ zu `cwd` und `maxAgeMs` (1 Sekunde–24 Stunden). Fassen Sie mehrere fachliche Prüfungen in diesem Bericht zusammen. Bootstrap-Anwendungen melden abgeschlossene Arbeit über `hooks.onHealthCheck`. Siehe [Beispiele für Readiness und Heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Der Dateisystem-Watcher vergleicht vollständige Pfadsegmente: `['test']` schließt ein Testverzeichnis aus; `['test/**']` ist kein Glob und trifft auf kein Segment zu. Die Standardwerte umfassen `node_modules`, `dist`, `.git` und Testverzeichnisse. Änderungen an Bootstrap-Quellen nutzen den Import-Graphen des Compilers einschließlich Workspace-Bibliotheken. Informationen zu beiden Watcher-Modi finden Sie im [Entwicklungsrezept](./recipes.md).

Watch ist eine Anwendungsrichtlinie innerhalb eines gemeinsam genutzten Owners. Installierte Releases sind sowohl von Watchern als auch von der Quellcode-Kompilierung ausgeschlossen, selbst wenn andere Anwendungen den Entwicklungsmodus nutzen. Ihr `releaseRoot` markiert die installierte Ausführungsgrenze; Startquittungen und Integritätsprüfungen authentifizieren deren Dateien weiterhin. Fügen Sie `releaseRoot` keinem Quelleintrag hinzu, um die Release-Zulassung zu umgehen.

`watch: false` unterdrückt automatisches Neukompilieren und Neustarten für einen Quelleintrag; ein expliziter Neustart kompiliert dennoch dessen aktuelle TypeScript-Quellen. Das Deaktivieren von Watch wartet auf die Freigabe des Watchers und bricht eingereihte automatische Neustarts ab. Das erneute Aktivieren gleicht Änderungen ab, die vorgenommen wurden, während Watch deaktiviert war, ohne dass eine weitere Bearbeitung erforderlich ist.

Wenn eine Anwendung explizit neu definiert wird, während ein Neustart sie bereits stoppt, wird die frühere Neustartanforderung abgebrochen – einschließlich einer identischen Neudefinition. Die Anwendung bleibt mit ihrer aktuellen Definition gestoppt; prüfen Sie sie und starten Sie sie explizit. Das alleinige Deaktivieren des globalen Watch lässt einen bereits zugelassenen Neustart abschließen, wenn die Definition der Anwendung unverändert ist.

Das Stoppen und Fortsetzen eines installierten Stacks behält dessen verifiziertes Release unabhängig von dieser Watch-Richtlinie bei. Diese Garantien erfordern einen aktualisierten Execution-Owner; das Aktualisieren allein des Controllers kann den bereits in einem älteren Owner geladenen Watcher nicht ändern.

### `IStackConfig` {#istackconfig}

Ein Stack grenzt eine Umgebung innerhalb eines Projekts ab. Boot und automatische Wiederherstellung lassen aktivierte Stacks unabhängig voneinander zu: Die lokale Docker-Verfügbarkeit blockiert weder Remote-Anbindungen noch Stacks mit externer Infrastruktur. Provisioning-Fehler bleiben an den betroffenen Stack gebunden, der mit seinem eigenen exponentiellen Backoff von einer bis fünfzehn Minuten erneut versucht wird. Laufende und beeinträchtigte Stacks bleiben unter Anwendungs-Supervision; die Wiederherstellung startet sie nicht pauschal neu.

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  type:               'local' | 'remote' | 'cluster';
  watch?:             boolean;
  nodes?:             IStackNode[];
  infrastructure?:    Partial<InfrastructureConfig>;
  settings?:          IStackSettings;
  apps?:              string[] | 'all';
  portRange?:         { start: number; end: number };
  serviceOverrides?:  Record<string, IServiceOverride>;
}
```

| Feld                      | Wirkung                                                                                             |
| ------------------------- | --------------------------------------------------------------------------------------------------- |
| `type`                    | `local` — einzelner Host; `remote` — einzelner Remote-Host; `cluster` — mehrere Nodes               |
| `infrastructureOwnership` | `stack` (Standardwert) besitzt Provisioning/Migrationen; `controller` ist eine generierte, nicht-besitzende Node-Zuweisung; `external` nutzt explizit konfigurierte bestehende Services |
| `managedOrigin`           | Erforderliche Quell-Projekt-/Stack-Bindung für `controller`-Zuweisungen; wird niemals aus dem Basisnamen eines Projekts abgeleitet |
| `watch`                   | Standardmäßig `true` für verwaltete Quell-Apps; bei Bedarf explizit deaktivieren                    |
| `nodes`                   | Für `remote`/`cluster`: Liste der beteiligten `IStackNode`-Einträge                                 |
| `infrastructure`          | Stack-spezifische Überschreibung von `infrastructure` des Ecosystems                                |
| `settings`                | Container-Präfix, Port-Offsets, Umgebungsvariablen, Log-Level                                       |
| `apps`                    | `'all'` oder explizite Liste — welche Ecosystem-Apps in diesem Stack laufen                         |
| `portRange`               | Automatische Port-Zuweisung für Stack-Services innerhalb dieses Bereichs                            |
| `serviceOverrides`        | Service-spezifische Überschreibung deklarierter Infrastruktur (Verweis auf externen Host usw.)       |

Nicht-besitzende Modi gelten nur für lokale Anwendungszuweisungen. Sie behalten explizite Verbindungseinstellungen der Anwendung bei, lehnen Infrastrukturdeklarationen auf Stack-Ebene sowie `serviceOverrides` ab und ignorieren Infrastruktur-Standardwerte des Ecosystems, die zu anderen Stacks gehören können. Die Anforderungsermittlung berechtigt einen Node nicht dazu, Ersatz-Services anzulegen oder deren Migrationen auszuführen. Siehe [Infrastruktur-Eigentümerschaft](./infrastructure.md#infrastructure-ownership).

### `IStackNode` {#istacknode}

```typescript
interface IStackNode {
  host:   string;
  port?:  number;                                  // daemon port; default 9700
  role:   'app' | 'database' | 'cache' | 'gateway' | 'worker' | 'master';
  apps?:  string[];                                // default 'all'
  ssh?:   { user?; privateKey?; port? };
  label?: string;
}
```

Jeder Remote-Node führt seinen eigenen Omnitron-Daemon aus (typischerweise als **Slave**). Der Master-Daemon koordiniert die Zustandsreplikation über den `OmnitronSync`-Service.

### `IStackSettings` {#istacksettings}

```typescript
interface IStackSettings {
  redisDbOffset?:    number;   // stack gets non-overlapping Redis DB range
  containerPrefix?: string;    // default `${project}-${stack}`
  env?:             Record<string, string>;
  logLevel?:        'fatal'|'error'|'warn'|'info'|'debug'|'trace';
  portOffsets?:     { postgres?, redis?, minio? };
}
```

Port-Offsets ermöglichen es Ihnen, `dev`- und `staging`-Stacks parallel auf demselben Host zu betreiben:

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

| Strategie       | Verhalten                                                                   |
| --------------- | --------------------------------------------------------------------------- |
| `one_for_one`   | Nur die abgestürzte App neu starten; andere laufen weiter                   |
| `one_for_all`   | Alle Apps neu starten, wenn eine abstürzt (atomarer Stack-Neustart)         |
| `rest_for_one`  | Die abgestürzte App + jede danach gestartete App neu starten (Kaskaden-Fix) |

Standardwerte: `one_for_one` / `5` Neustarts / `60 000` ms Zeitfenster / exponentielles Backoff `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
}
```

| Feld                      | Wirkung                                                                                 |
| ------------------------- | --------------------------------------------------------------------------------------- |
| `healthCheck.interval`    | Wie oft Probes ausgeführt werden (Standard 15 s)                                        |
| `healthCheck.timeout`     | Zeitlimit pro Probe (Standard 5 s)                                                      |
| `metrics.interval`        | Abtastintervall (Standard 5 s)                                                          |
| `metrics.historyMaxAge`   | Dauer der persistenten Historie (standardmäßig `7d`); Titan validiert die Dauer        |
| `metrics.retention`       | Veraltete numerische Einstellung; steuert nicht den persistenten Store                  |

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

`maxSize` und `maxFiles` begrenzen die rotierten **Dateien** auf der Festplatte.
`databaseRetentionDays` begrenzt die **Tabelle** — ein anderer Speicher mit einem anderen Fehlerbild, und bis zu ihrer Einführung hatte die Tabelle überhaupt keine Obergrenze: Der Entwicklungs-Host erreichte 13 GB an `logs`. Zwei Wochen sind lang genug, um einen Vorfall vom Wochenende zu untersuchen, und kurz genug, damit die Tabelle nicht länger das Größte auf der Festplatte ist.

Die Aufbewahrungsrichtlinie (Retention) löscht Zeilen; sie verkleinert nicht die Datei. Postgres behält die freigegebenen Seiten innerhalb der Tabelle und verwendet sie wieder, sodass eine Tabelle, die einmal groß war, auf der Festplatte groß bleibt — `doctor` meldet dies gesondert als `db.bloated` und weist Sie an, den Speicherplatz mit `VACUUM FULL` oder `pg_repack` zurückzugewinnen. Eine `logs`-Tabelle, die weit größer ist als ihre aktive Zeilenanzahl, bedeutet, dass die Retention funktioniert und der Speicherplatz lediglich nicht freigegeben wird.

Der Daemon schaltet die Retention **aus**, wenn der Schlüssel in der empfangenen Konfiguration fehlt — ein falsch gewählter Standardwert im Collector würde sonst eine Historie löschen, um deren Löschung niemand gebeten hat. Auf regulärem Weg geladene Konfigurationen enthalten den obigen Standardwert; eine von Hand zusammengestellte nicht.

App-spezifische Überschreibungen befinden sich in `IAppDefinition.observability.logging` (siehe `defineSystem` weiter unten).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Wenn konfiguriert, provisioniert Omnitron einen OpenResty/Lua-Gateway-Container pro Stack — Reverse-Proxy, Wartungsmodus (gesteuert über Redis), Rate-Limiting und künftig ein PoW-Captcha.

## `defineSystem(definition)` — App-spezifische `bootstrap.ts` {#definesystemdefinition--per-app-bootstrapts}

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

### Top-Level-Felder — `IAppDefinition` {#top-level-fields--iappdefinition}

| Feld             | Typ                                                                                                                                 | Erforderlich |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- | :----------: |
| `name`           | `string`                                                                                                                            |      ✓       |
| `version`        | `string`                                                                                                                            |      ✓       |
| `processes`      | `IProcessEntry[]` — muss ≥ 1 enthalten                                                                                              |      ✓       |
| `requires`       | `IAppRequirements` *(veraltet; verwenden Sie `omnitronConfig.infrastructure` in `config/default.json`)*                            |              |
| `auth`           | Auth-Manager / JWT-Konfiguration auf App-Ebene                                                                                      |              |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |              |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                       |              |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |              |
| `omnitronConfig` | `OmnitronAppConfig` — deklarative Infrastruktur (Datenbank, Redis, S3, benutzerdefinierte Services)                                |              |
| `env`            | `Record<string, string>`                                                                                                            |              |
| `cwd`            | `string`                                                                                                                            |              |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |              |

### `IProcessEntry` — das Herzstück von `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Jeder Eintrag wird zu genau einem Fork (oder einem Pool aus N Forks bei `instances > 1`).

```typescript
interface IProcessEntry {
  name:            string;
  module:          string;     // path to the @Module file
  critical?:       boolean;
  instances?:      number;     // > 1 = PM pool with load balancing
  topology?:       { expose?: boolean; access?: string[] };
  transports?:     { http?: IHttpTransportConfig; websocket?: IWebSocketTransportConfig };
  auth?:           IAppDefinition['auth'] | false;
  health?:         { enabled?, interval?, timeout?, retries? };
  startupTimeout?: number;     // default 30_000
  scaling?:        { strategy?, maxInstances?, targetCPU?, targetMemory?, queueThreshold?, cooldownPeriod? };
  restartPolicy?:  IRestartPolicy;
  env?:            Record<string, string>;
  customRoutes?:   Array<{ method, pattern, handler }>;
  hooks?:          /* same shape as IAppDefinition.hooks */;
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

- `expose: true` — Omnitron erkennt `@Service`-Metadaten aus diesem Prozess automatisch und registriert einen Proxy im privaten Netron-Kontext der Anwendung. Pools verwenden ein Load-Balancing-Dispatch; Singletons folgen ihrem aktuellen Kindprozess.
- `access: [...]` — Liste der Netron-Servicenamen, die dieser Prozess benötigt. Bootstrap injiziert Proxies unter `createToken('topology:{ServiceName}')` in die DI.

Servicenamen werden innerhalb eines Anwendungsstarts aufgelöst. Identische Namen in einem anderen Projekt oder Stack sind unabhängig; doppelte Provider innerhalb einer Anwendung lassen den Start fehlschlagen. Siehe [Anwendungs-Service-Isolation](./topology.md#application-service-isolation).

`access` deklariert injizierte Geschwister-Proxies. Prozesse innerhalb einer Anwendung teilen sich deren privaten Service-Namespace. Es schafft weder eine OS-Isolation noch eine Autorisierung pro Methode zwischen diesen Geschwisterprozessen.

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

Setzen Sie `transports.http.port` oder `.websocket.port`, um Netron über diese Protokolle aus diesem spezifischen Prozess heraus bereitzustellen.

#### Skalierung (Pool-Modus, `instances > 1`) {#scaling-pool-mode-instances--1}

```typescript
scaling: {
  strategy:        'auto' | 'fixed',
  maxInstances:    10,
  targetCPU:       70,         // % per instance
  targetMemory:    80,         // % heap
  queueThreshold:  100,        // pending RPC calls before scale-up
  cooldownPeriod:  60_000,
}
```

Die Strategie `auto` verwendet den `titan-pm`-Autoscaler — der Orchestrator fügt Worker basierend auf den Zielwerten hinzu oder entfernt sie. `fixed` behält die deklarierte Anzahl an `instances` unabhängig von der Last bei.

#### Prozessspezifische Authentifizierung {#per-process-auth}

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

`auth: false` deaktiviert sie explizit; bei Auslassung wird die Authentifizierung der App geerbt.

### `OmnitronAppConfig` — deklarative Infrastruktur (App-spezifische `config/default.json`) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

Befindet sich in `config/default.json` unter dem Schlüssel `omnitron` (nicht in `bootstrap.ts`):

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

| Feld              | Typ                                                                       |
| ----------------- | ------------------------------------------------------------------------- |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }`                 |
| `redis`           | `boolean \| { prefix?, dedicated? }`                                      |
| `s3`              | `boolean \| { bucket?, quota? }`                                          |
| `services`        | `{ discovery?, notifications?, quotes? }`                                 |
| `infrastructure`  | `Record<string, IServiceRequirement>` — benutzerdefinierte Container      |

`services` aktiviert gemeinsam genutzte Fähigkeiten, die der Daemon für Sie verdrahtet, anstatt Infrastruktur zu provisionieren:

| Flag | Was verdrahtet wird |
| ---- | ------------------- |
| `discovery` | Registriert die App bei der Service Discovery |
| `notifications` | Verbindet die App mit der Redis-Datenbank für Benachrichtigungen |
| `quotes` | Injiziert `quotesRedis` — Host, Port, Passwort und den **eigenen Redis-Datenbankindex der Quotes-App** —, sodass diese App Preisdaten direkt an der Quelle lesen kann, anstatt sie über RPC bei Quotes abzufragen |

`quotes` sollte man besonders kennen: Es ist konzeptionell App-übergreifend angelegt, der Datenbankindex wird vom Daemon zugewiesen, statt von Ihnen festgelegt zu werden, und nichts anderes verschafft einer App eine Verbindung in das Redis einer anderen App.

Omnitron liest diese Angaben aus, provisioniert fehlende Infrastruktur und injiziert aufgelöste Umgebungsvariablen (`DATABASE_URL`, `REDIS_URL`, `SEARCH_URL`) beim Start in die App. Die App kodiert Infrastrukturadressen niemals fest ein.

→ Vollständige Referenz: [Infrastruktur](./infrastructure.md).

### Lifecycle-Hooks {#lifecycle-hooks}

`hooks` auf App- und Prozessebene haben dieselbe Struktur:

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any) => Promise<void>;
  beforeStart?:  (app: any) => Promise<void>;
  afterStart?:   (app: any) => Promise<void>;
  beforeStop?:   (app: any) => Promise<void>;
  afterStop?:    () => Promise<void>;
  onHealthCheck?: (app: any) => Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks?: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; message?: string }>;
  }>;
}
```

Hooks auf Prozessebene überschreiben die auf App-Ebene. Verwenden Sie `beforeStart` für Schema-Plausibilitätsprüfungen, `afterStart` zum Aufwärmen von Caches und `onHealthCheck`, um benutzerdefinierte Prüfungen an die Health-Probe zu melden. Geben Sie benannte `checks` mit umsetzbaren `message`-Werten zurück: Beliebige Felder wie `details` sind nicht Teil des Process-Health-Contracts. Der Daemon bewahrt Check-Namen und Meldungen sowohl für das CLI als auch für die Console. Siehe [Domain-Bereitschaft](./diagnostics.md#domain-readiness).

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

Benutzerdefinierte Routen laufen neben den über Netron bereitgestellten Services auf demselben HTTP-Transport.

## Daemon-Konfiguration — `IDaemonConfig` (keine Projektkonfiguration) {#daemon-config--idaemonconfig-not-project-config}

Die eigene Konfiguration des Daemons — Pfade, Ports, Rolle, Cluster, Secrets,
Health-Monitor — befindet sich **nicht** in `omnitron.config.ts`. Standardwerte
sind fest einprogrammiert (siehe [Daemon / Konfigurations-Standardwerte](./daemon.md#daemon-configuration)).
Speichern Sie unterstützte Instanzrichtlinien dauerhaft in `~/.omnitron/config.json` (oder im ausgewählten
`OMNITRON_HOME`). CLI-Flags und Umgebungsvariablen überschreiben nur die Einstellungen,
die sie explizit bereitstellen. Dabei handelt es sich um Starteinstellungen, nicht um Live-Mutationen.

```typescript
interface IDaemonConfig {
  socketPath:  string;     // ~/.omnitron/daemon.sock
  port:        number;     // TCP, default 9700
  host:        string;     // bind address; default 127.0.0.1
  httpPort:    number;     // default 9800
  pidFile:     string;     // ~/.omnitron/daemon.pid
  stateFile:   string;     // ~/.omnitron/state.json
  logDir:      string;     // ~/.omnitron/logs
  role:        'master' | 'slave';
  master?:     { host: string; port: number };
  sync?:       ISyncConfig;
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
}
```

### Richtlinie für Datenbank-Backups {#database-backup-policy}

Fügen Sie dieses Feld in die bestehende `config.json` des Daemons ein und behalten Sie dabei die übrigen
Einstellungen sowie die privaten Dateiberechtigungen bei:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Der Wert ist eine positive Ganzzahl in Millisekunden, höchstens `86400000` (24 Stunden).
Bei Auslassung werden 30 Minuten gewählt. Dasselbe Zeitbudget gilt für jeden lokalen oder Docker-basierten
PostgreSQL-Dump und jede Wiederherstellung, einschließlich Streams, Komprimierung und dauerhafter
Dateiveröffentlichung. Ungültige Werte verhindern den Start, bevor Backup-RPC und Zeitpläne
verfügbar werden. S3-Objektübertragungen und Tor-Archive verwenden diese Einstellung nicht.

Laden Sie eine geänderte Richtlinie über einen geplanten Neustart oder einen geprüften
[Backend-Austausch](./backend-handoff.md). Lesen Sie das effektive
`databaseTimeoutMs` und den letzten geplanten Durchlauf mit
`omnitron backup schedules --json` aus. Das Zeitlimit umfasst auch die Zeit für das Schreiben eines
wachsenden Archivs. Bei Ablauf meldet die Diagnose die Phase und die verarbeiteten Archiv-Bytes.
Bei einem gzip-Dump entspricht dieser Zähler den komprimierten Bytes. PostgreSQL meldet
den unkomprimierten Übertragungsfortschritt separat. Stellen Sie sicher, dass der Speicherplatz für
das gesamte Archiv ausreicht, wenn Sie das Zeitbudget erhöhen. SQL-Anweisungen, die vor dem Ablauf
einer Wiederherstellung ausgeführt wurden, können in der Datenbank verbleiben. Siehe [Backup und Wiederherstellung](./cli.md#backups).

#### Lokale Datenbanken von geplanten Dumps ausschließen {#scheduled-database-exclusions}

Die Version 0.4.13 fügt `backups.scheduledDatabaseExclusions` zur
`config.json` des Daemons hinzu. Setzen Sie den Wert auf eine Liste exakter
`project/stack/database`-Ziele. Ein Eintrag, der `project/stack` benennt, deckt jede
PostgreSQL-Datenbank in diesem Stack auf diesem Host ab. Beispielsweise kann ein Entwickler
einen reproduzierbaren Cache und eine Scratch-Umgebung ausschließen, während der bestehende stündliche
Zeitplan weiterhin die übrigen Datenbanken schützt.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Eine ausgelassene oder leere Liste schließt jede infrage kommende Datenbank ein. Der Daemon wendet
die Richtlinie beim Start auf geplante `all`-, `full`- und Einzeldatenbank-Durchläufe an.
Control-Plane-, Daemon-State- und andere Ressourcen-Backups behalten ihren normalen Umfang bei.
Nach einem geprüften Neustart oder Backend-Austausch zeigt `omnitron backup schedules --json`
die geladenen Ausschlüsse, die von ihnen abgedeckten erreichbaren Datenbanken sowie die von
jedem Durchlauf protokollierten Ausschlüsse an. Manuelle Backups und Wiederherstellungen verwenden weiterhin den protokollierten Datenbank-Ursprung.
Die geplante Rotation behält Archive, die zu einer ausgeschlossenen Datenbank gehören. Sie
bewahrt zudem ältere Archive auf, wenn deren protokollierter Ursprung einem Ausschluss entsprechen könnte.
Andere Datenbanken behalten ihre normale Rotation bei.

## Runtime-DTOs (über RPC zurückgegeben) {#runtime-dtos-returned-by-rpc}

Diese Strukturen erscheinen in der JSON-Ausgabe von `omnitron status` und in den
Webapp-Daten.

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
}
```

### `AggregatedMetricsDto`, `AggregatedHealthDto`, `LogEntryDto`, `AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

Definiert in `src/config/types.ts` — schlagen Sie dort die exakten Feldstrukturen
nach. Das CLI und die Webapp nutzen sie direkt über den
typisierten `DaemonClient`.

## Validierung {#validation}

`defineSystem()` validiert synchron beim Laden des Moduls:

| Prüfung                                       | Wirft                                           |
| --------------------------------------------- | ----------------------------------------------- |
| `name` fehlt oder ist kein String             | `DefineSystemError`                             |
| `processes` leer                              | `DefineSystemError('At least one process must be defined')` |
| Prozess ohne `name`                           | `DefineSystemError('Every process must have a name')` |
| Prozess ohne `module`                         | `DefineSystemError('Process X must have a module path')` |
| Doppelter Prozessname                         | `DefineSystemError('Duplicate process name X')` |
| HTTP-Port keine Ganzzahl 1–65535              | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket-Port keine Ganzzahl 1–65535         | `DefineSystemError('Process X has invalid WebSocket port N')` |

Ungültige Konfigurationen schlagen bei `import('bootstrap.js')` fehl — der Daemon
meldet den Fehler und markiert die App als `errored`.

## Verhalten des Loaders {#loader-behaviour}

`loader.ts` erkennt `omnitron.config.ts` automatisch vom CWD aufwärts,
wenn das CLI ausgeführt wird. Auflösungsreihenfolge:

1. Explizites `--config <path>` bei `omnitron up`.
2. `omnitron.config.ts` im CWD.
3. `omnitron.config.ts` beim Durchlaufen der übergeordneten Verzeichnisse bis zum Dateisystem-Root.

`cwd` auf `IEcosystemAppEntry` wird automatisch auf das Verzeichnis der
Konfiguration gesetzt, die die App deklariert hat — relative Pfade innerhalb des App-Eintrags
werden relativ zum Projektstamm aufgelöst, nicht zum Arbeitsverzeichnis
des Daemons. Eine manuelle Überschreibung ist selten erforderlich.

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
  - `nginx/` — Gateway-Konfigurationen (referenziert durch ecosystem.gateway)
- `package.json`
:::

## Anti-Patterns {#anti-patterns}

- **Secrets in `omnitron.config.ts` ablegen.** Die Datei wird
  committet. Verwenden Sie `omnitron secret set` und lesen Sie sie über `process.env`
  innerhalb der App aus.
- **`bootstrap` und `script` bei derselben App mischen.** Entscheiden Sie sich für eines:
  `bootstrap` für neuen Code, `script` nur für klassische Legacy-Apps.
- **Portnummern über Stacks hinweg hart codieren.** Verwenden Sie `portOffsets`, damit
  Dev / Staging auf demselben Host koexistieren können.
- **`instances > 1` ohne `topology.expose`.** Pool-Worker
  sind ohne `expose` für Geschwisterprozesse unsichtbar. Fügen Sie es hinzu oder
  entfernen Sie den Pool.
- **`critical: true` überall setzen.** Dann bringt jeder Absturz den
  Daemon zu Fall. Reservieren Sie `critical` für die eine App, deren Ausfall
  das Deployment tatsächlich unbrauchbar macht.
- **`config/default.json` manuell bearbeiten, um Infrastruktur hinzuzufügen**,
  anstatt `OmnitronAppConfig` zu verwenden. Das Schema wird
  validiert — der deklarative Weg ist der richtige.

## Richtlinie für interaktives SSH {#interactive-ssh-policy}

`daemon.terminal` akzeptiert `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` und `disconnectTimeoutMs`. Siehe die [SSH-Richtlinientabelle und das Beispiel](./terminal.md#session-lifetime-and-limits). Dies ist eine vom Daemon durchgesetzte Startrichtlinie, unabhängig von Browser-Einstellungen.


## Exporte des Datei-Workspace {#file-workspace-exports}

`files` in `~/.omnitron/config.json` konfiguriert den Administrator-Dateizugriff pro Node; es ist keine Einstellung für das Projekt-Ökosystem. Bei Auslassung wird das `/`-Dateisystem im Rahmen der OS-Berechtigungen des Daemons freigegeben. Setzen Sie `enabled: false` oder `roots: []`, um Exporte zu deaktivieren. Ein explizites `roots`-Array ersetzt den Standard durch `{ id, label, path, readOnly? }`-Einträge. Siehe [Datei-Workspace](./files.md#configure-access-per-node) für Konfigurationsbeispiele und Grenzen.

## Siehe auch {#see-also}

- [Architektur](./architecture.md) — was diese Konfigurationen steuern
- [Daemon](./daemon.md) — eigene Konfiguration und Lebenszyklus
- [Orchestrator](./orchestrator.md) — was aus `defineSystem`
  beim Start wird
- [Infrastruktur](./infrastructure.md) — detaillierter Einblick in `OmnitronAppConfig`
- [CLI](./cli.md) — Befehle, die diese Konfiguration lesen
