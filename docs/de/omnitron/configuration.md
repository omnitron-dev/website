---
sidebar_position: 7
id: "de/omnitron/configuration"
slug: "/de/docs/omnitron/configuration"
title: "Konfiguration"
description: "Jedes Feld von omnitron.config.ts, defineEcosystem() und defineSystem()."
locale: "de"
canonicalId: "omnitron/configuration"
canonicalSha256: "d5285bb2ba1846db"
---

# Konfiguration {#configuration}

Ein Repository ist ein [Projekt mit vielen Stacks](./projects.md). Verwenden Sie die
Root-Konfiguration für gemeinsame Anwendungsdefinitionen; weitere Konfigurationen
können benannte Stacks beisteuern, ohne zusätzliche Projekte anzulegen.

Omnitron wird über zwei Dateien gesteuert:

| Datei | Zweck | Importe |
| ----- | ----- | ------- |
| `omnitron.config.ts` (Repo-Root) | **Ecosystem** — welche Apps existieren, Stacks, Infrastruktur | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (pro App) | **System** — welche Prozesse die App ausführt | `defineSystem({ ... })` |

Das Ecosystem exportiert Daten oder eine Factory als `default`; der Bootstrap exportiert
seine Systemdefinition. Der Ecosystem-Loader prüft das ausgewählte Projektverzeichnis
auf `omnitron.config.ts`, danach `.js`, danach `.mjs`. Eine explizite Datei lässt sich
mit `loadEcosystemConfigFile` auswählen. Der Daemon liest beim Start den Bootstrap
jeder App.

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

Supervisor, Monitoring und Logging verwenden ihre Standardwerte, wenn ihre Konfigurationsabschnitte weggelassen werden.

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
muss dennoch einen Bootstrap, ein Script oder eine exakte Release-Referenz deklarieren.
Build-Eingaben und importierte Registrierungen nehmen an der [Source-Admission](./releases.md) teil.

Jeder Lesevorgang wertet die eigentliche Datei und ihren vollständigen nativen
Import-Graphen in einem neuen, kurzlebigen Prozess aus. Die Änderung eines transitiven
Imports wird beim nächsten Neuladen wirksam; es bleibt kein ESM- oder CommonJS-Cache
aus einer früheren Auswahl erhalten. TypeScript, `import.meta.url`, `createRequire`,
das aufrufende Arbeitsverzeichnis und die aktuelle Umgebung behalten ihre normale
Bedeutung. Relative App-Pfade werden anschließend am Konfigurationsverzeichnis
verankert; ein explizites absolutes `cwd` bleibt erhalten.

Die Factory gibt einfache deklarative Objekte, Arrays und endliche primitive Werte
zurück. Optionale `undefined`-Werte bleiben erhalten. Funktionen innerhalb des
Ergebnisses, Accessoren, Klasseninstanzen, Zyklen, Symbols und BigInt-Werte werden
abgelehnt, statt stillschweigend entfernt oder konvertiert zu werden. Platzieren Sie
ausführbare Lifecycle-Hooks in `defineSystem`, nicht im Ergebnis des Ecosystems. Eine
Factory darf keine Dienste starten und sich nicht darauf verlassen, die `process.env`
des Controllers zu verändern: Ihr Prozess wird nach dem Lesevorgang beendet. Die
Konfiguration bleibt vertrauenswürdiger ausführbarer Code mit Dateisystem- und
Netzwerkzugriff; diese Isolation steuert Aktualität und Lebensdauer, nicht Berechtigungen.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` beträgt standardmäßig 60 Sekunden und akzeptiert einen
positiven Wert bis zu zehn Minuten. Definitions- und Ecosystem-Lesevorgänge nutzen
denselben Kindprozess-Lebenszyklus: Der Aufrufer wartet auf Ergebnis und Prozessende,
eine Deadline beendet den Reader und eine Trennung des Elternprozesses beendet einen
ausstehenden asynchronen Lesevorgang. Die Ausgabe ist privat und auf 1 MiB begrenzt;
die zurückgegebenen Daten sind auf 16 MiB begrenzt. Fehler behalten eine begrenzte,
von Zugangsdaten bereinigte Begründung und Ursache bei. Import-Ausgaben verunreinigen
das CLI-JSON nicht.

### Top-Level-Felder — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Feld           | Typ                                                        | Erforderlich | Standard                             |
| -------------- | ---------------------------------------------------------- | :----------: | ------------------------------------ |
| `project`      | `string`                                                   |              | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |      ✓       | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |              | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |              | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |              | Port `8080`, Image `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |      ✓       | one_for_one / 5 / 60 000 ms / expo  |
| `monitoring`   | `{ healthCheck, metrics }`                                 |      ✓       | 15 s / 5 s                           |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |      ✓       | info / 50 MB / 10 / true / 14 Tage   |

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
  readiness?:     AppReadinessConfig;
}
```

| Feld            | Zweck                                                                     |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | Eindeutige App-ID — wird von jedem CLI-Befehl verwendet                  |
| `bootstrap`     | Quell- oder kompilierter Bootstrap-Pfad, relativ zu `cwd` oder absolut    |
| `script`        | Pfad zu einer klassischen `main.ts` (Legacy-Single-Process-Apps)          |
| `enabled`       | `false` überspringt die App bei `startAll`                                |
| `critical`      | Ein Absturz über `maxRestarts` hinaus fährt den **Daemon** herunter       |
| `dependsOn`     | Wartet, bis diese Apps als gesund gemeldet werden, bevor diese gestartet wird |
| `env`           | App-spezifische Umgebungsvariablen, über Prozess-Env zusammengeführt      |
| `cwd`           | Basis für relative Pfade; wird automatisch auf das Konfigurationsverzeichnis gesetzt |
| `restartPolicy` | App-spezifische Überschreibung von `supervision` im Ecosystem (einschließlich `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) zum Importieren eines verifizierten Producer-Release-Artefakts |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Kompilierter Einstiegspunkt, Request-only-Verifizierungseinstiegspunkt und installiertes Boundary-Root für Release-basierte Apps |
| `startupTimeout`| Maximale ms für den Ready-Handshake, bevor er als fehlgeschlagen gilt (Standards: `60_000` ms für Bootstrap-Kindprozesse, `30_000` ms für klassische `script`-Apps) |
| `watch`         | Dateiüberwachung im Dev-Modus: String=Verzeichnis; vollständige Konfiguration; oder `false` |

Ein Ecosystem-Eintrag beschreibt genau eine Anwendung. Deklarieren Sie die
Replikat-Anzahl auf den einzelnen `defineSystem`-Prozesseinträgen mit
`processes[].instances`; ein klassischer `script`-Eintrag startet einen Prozess.
Es gibt keine anwendungsweite `instances`-Überschreibung. Ein Multiplikator ungleich
eins in einer bestehenden Konfiguration wird vor Lifecycle-Änderungen abgelehnt,
anstatt stillschweigend weniger Prozesse als angefordert zu starten. Eine Anpassung
der Pool-Größe zur Laufzeit erfolgt über `omnitron scale <app> <count> --process <pool>`
und schreibt die deklarierte Topologie nicht um.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` enthält 1–16 eindeutig benannte Prüfungen. `intervalMs` (1–300 Sekunden,
Standard 5 Sekunden) begrenzt die Wiederverwendung von Ergebnissen; `timeoutMs`
(100 ms–10 Sekunden, Standard 3 Sekunden) begrenzt jede HTTP-Prüfung. HTTP-Probes
deklarieren `url`, optional ein erfolgreiches `expectedStatus` und optional `expect`
mit 1–16 exakten skalaren JSON-Feldern. Eine Heartbeat-Probe pro klassischer
Anwendung deklariert `file` relativ zu `cwd` und `maxAgeMs` (1 Sekunde–24 Stunden).
Kombinieren Sie mehrere fachliche Prüfungen in diesem Bericht. Bootstrap-Anwendungen
melden abgeschlossene Arbeit über `hooks.onHealthCheck`. Siehe
[Beispiele für Readiness und Heartbeats](./diagnostics.md#classic-services-and-completed-work).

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
Testverzeichnis aus; `['test/**']` ist kein Glob und passt auf kein Segment.
Zu den Standardwerten gehören `node_modules`, `dist`, `.git` und Testverzeichnisse.
Änderungen an Bootstrap-Quellen nutzen den Import-Graphen des Compilers einschließlich
Workspace-Bibliotheken. Siehe das [Entwicklungsrezept](./recipes.md) für beide
Watcher-Modi.

Watch ist eine Anwendungsrichtlinie innerhalb eines gemeinsamen Owners. Installierte
Releases sind sowohl von Watchern als auch von der Quellkompilierung ausgeschlossen,
selbst wenn andere Anwendungen den Entwicklungsmodus verwenden. Ihr `releaseRoot`
markiert die installierte Ausführungsgrenze; Startbelege und Integritätsprüfungen
authentifizieren ihre Dateien weiterhin. Fügen Sie `releaseRoot` keinem Quelleintrag
hinzu, um die Release-Admission zu umgehen.

`watch: false` unterdrückt das automatische Neuerstellen und Neustarten für einen
Quelleintrag; ein expliziter Neustart kompiliert dennoch dessen aktuelle
TypeScript-Quellen. Das Deaktivieren von Watch wartet auf das Freigeben des Watchers
und bricht eingereihte automatische Neustarts ab. Das Aktivieren gleicht Änderungen ab,
die vorgenommen wurden, während Watch deaktiviert war, ohne dass eine weitere
Bearbeitung erforderlich ist.

Wenn eine Anwendung explizit neu definiert wird, während ein Neustart sie bereits
stoppt, wird die frühere Neustartanforderung abgebrochen, einschließlich einer
identischen Neudefinition. Die Anwendung bleibt mit ihrer aktuellen Definition
gestoppt; prüfen Sie sie und starten Sie sie explizit. Das bloße Deaktivieren des
globalen Watch lässt einen bereits zugelassenen Neustart abschließen, wenn die
Definition der Anwendung unverändert ist.

Das Stoppen und Fortsetzen eines installierten Stacks behält sein verifiziertes
Release unabhängig von dieser Watch-Richtlinie bei. Diese Garantien erfordern einen
aktualisierten Execution-Owner; eine Aktualisierung nur des Controllers kann den
bereits in einem älteren Owner geladenen Watcher nicht ändern.

### `IStackConfig` {#istackconfig}

Ein Stack grenzt eine Umgebung innerhalb eines Projekts ab. Start und automatische
Wiederherstellung lassen aktivierte Stacks unabhängig voneinander zu: Eine lokale
Docker-Verfügbarkeit blockiert weder Remote-Attachments noch Stacks, die externe
Infrastruktur nutzen. Bereitstellungsfehler bleiben an den betroffenen Stack gebunden,
der einen erneuten Versuch mit eigenem exponentiellem Backoff von einer bis fünfzehn
Minuten unternimmt. Laufende und beeinträchtigte Stacks bleiben unter Anwendungs-Supervision;
die Wiederherstellung startet sie nicht pauschal neu.

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  installedHandoff?:   ManagedHandoff;
  type:               'local' | 'remote' | 'cluster';
  watch?:             boolean;
  nodes?:             IStackNode[];
  infrastructure?:    Partial<InfrastructureConfig>;
  settings?:          IStackSettings;
  apps?:              string[] | 'all';
  portRange?:         { start: number; end: number };
  serviceOverrides?:  Record<string, IServiceOverride>;
  release?:           StackReleaseRequirements;
}
```

| Feld              | Wirkung                                                                             |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — einzelner Host; `remote` — einzelner Remote-Host; `cluster` — Multi-Node  |
| `infrastructureOwnership` | `stack` (Standard) besitzt Provisionierung/Migrationen; `controller` ist eine generierte Node-Allokation ohne Eigentümerschaft; `external` verwendet explizit konfigurierte bestehende Dienste |
| `managedOrigin`   | Erforderliche Quell-Projekt-/Stack-Bindung für `controller`-Allokationen; wird niemals aus dem Basisnamen eines Projekts abgeleitet |
| `watch`           | Standardmäßig `true` für verwaltete Quell-Apps; bei Bedarf explizit deaktivieren    |
| `nodes`           | Für `remote`/`cluster`: Liste der beteiligten `IStackNode`-Einträge                 |
| `infrastructure`  | Stack-spezifische Überschreibung von `infrastructure` im Ecosystem                  |
| `settings`        | Container-Präfix, Port-Offsets, Env, Log-Level                                      |
| `apps`            | `'all'` oder explizite Liste — welche Ecosystem-Apps in diesem Stack laufen         |
| `portRange`       | Automatische Zuweisung von Ports für Stack-Dienste innerhalb dieses Bereichs        |
| `serviceOverrides`| Dienstspezifische Überschreibung der deklarierten Infrastruktur (Verweis auf externen Host usw.) |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`| Empfängerlokale Zeiger auf verifizierte Release-Installationen (werden niemals über Handoff-RPC übergeben) |

Modi ohne Eigentümerschaft gelten nur für lokale Anwendungsallokationen. Sie behalten explizite Anwendungsverbindungseinstellungen bei, lehnen Infrastrukturdeklarationen auf Stack-Ebene und `serviceOverrides` ab und ignorieren Ecosystem-Infrastrukturstandards, die zu anderen Stacks gehören können. Die Anforderungsermittlung berechtigt einen Node nicht dazu, Ersatzdienste zu erstellen oder deren Migrationen auszuführen. Siehe [Infrastruktur-Eigentümerschaft](./infrastructure.md#infrastructure-ownership).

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

Jeder Remote-Node führt seinen eigenen Omnitron-Daemon aus (typischerweise als
**Slave**). Der Master-Daemon koordiniert die Zustandsreplikation über den
`OmnitronSync`-Service.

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

Mit Port-Offsets können Sie `dev`- und `staging`-Stacks parallel auf
demselben Host ausführen:

```typescript
stacks: {
  dev:     { type: 'local', settings: { redisDbOffset: 0,  portOffsets: { postgres: 0,  redis: 0,  minio: 0 } } },
  staging: { type: 'local', settings: { redisDbOffset: 5,  portOffsets: { postgres: 10, redis: 10, minio: 10 } } },
}
```

### `supervision` — Neustartrichtlinie {#supervision--restart-policy}

```typescript
supervision: {
  strategy:     'one_for_one' | 'one_for_all' | 'rest_for_one';
  maxRestarts:  number;
  window:       number;            // ms
  backoff:      IBackoffOptions;   // from titan-pm
}
```

| Strategie       | Verhalten                                                                            |
| --------------- | ------------------------------------------------------------------------------------ |
| `one_for_one`   | Nur die abgestürzte App neu starten; andere laufen weiter                            |
| `one_for_all`   | Alle Apps neu starten, wenn eine abstürzt (atomarer Stack-Neustart)                  |
| `rest_for_one`  | Die abgestürzte App sowie jede danach gestartete App neu starten (Kaskaden-Behebung) |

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

| Feld                      | Auswirkung                                                                                   |
| ------------------------- | -------------------------------------------------------------------------------------------- |
| `healthCheck.interval`    | Wie häufig Probes ausgeführt werden (Standard: 15 s)                                         |
| `healthCheck.timeout`     | Zeitlimit pro Probe (Standard: 5 s)                                                          |
| `metrics.interval`        | Abtastintervall (Standard: 5 s)                                                              |
| `metrics.historyMaxAge`   | Aufbewahrungsdauer der persistenten Historie (standardmäßig `7d`); Titan validiert die Dauer |
| `metrics.retention`       | Veraltete numerische Einstellung; steuert nicht den persistenten Store                       |
| `alertSink`               | Optionales Netron-Zustellziel `{ app, service, method, host? }` für Daemon-Alerts            |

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
`databaseRetentionDays` begrenzt die **Tabelle** – ein anderer Speicher mit
einem anderen Fehlermodus, und bis zu seiner Einführung hatte die Tabelle überhaupt
keine Begrenzung: Der Entwicklungs-Host erreichte 13 GB an `logs`. Zwei Wochen
sind lang genug, um einen Vorfall vom Wochenende zu untersuchen, und kurz genug,
damit die Tabelle nicht mehr das größte Objekt auf dem Datenträger ist.

Die Aufbewahrungsrichtlinie löscht Zeilen; sie verkleinert nicht die Datei. Postgres
behält die freigegebenen Seiten innerhalb der Tabelle und verwendet sie wieder, sodass
eine Tabelle, die einmal groß war, auf dem Datenträger groß bleibt – `doctor` meldet
dies separat als `db.bloated` und weist Sie darauf hin, den Speicherplatz mit
`VACUUM FULL` oder `pg_repack` zurückzugewinnen. Eine `logs`-Tabelle, die wesentlich
größer ist als ihre aktuelle Zeilenanzahl, bedeutet, dass die Aufbewahrung funktioniert
und der Speicherplatz lediglich nicht zurückgegeben wird.

Der Daemon schaltet die Aufbewahrung **aus**, wenn der Schlüssel in der empfangenen
Konfiguration fehlt – ein falsch gewählter Standardwert innerhalb des Collectors
würde Historie löschen, deren Löschung niemand angefordert hat. Auf normalem Weg
geladene Konfigurationen enthalten den obigen Standardwert; eine manuell
zusammengestellte Konfiguration hingegen nicht.

App-spezifische Überschreibungen befinden sich in `IAppDefinition.observability.logging`
(siehe `defineSystem` weiter unten).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Bei entsprechender Konfiguration stellt Omnitron pro Stack einen
OpenResty/Lua-Gateway-Container bereit – Reverse-Proxy, Wartungsmodus (gesteuert
über Redis), Rate-Limiting, künftiges PoW-Captcha.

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
| `requires`       | `IAppRequirements` *(veraltet; verwenden Sie `omnitronConfig.infrastructure` in `config/default.json`)*                             |              |
| `auth`           | App-weiter Auth-Manager / JWT-Konfiguration                                                                                         |              |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |              |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                       |              |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |              |
| `omnitronConfig` | `OmnitronAppConfig` — deklarative Infrastruktur (Datenbank, Redis, S3, benutzerdefinierte Services)                                 |              |
| `env`            | `Record<string, string>`                                                                                                            |              |
| `cwd`            | `string`                                                                                                                            |              |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |              |

### `IProcessEntry` — das Herzstück von `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Jeder Eintrag wird zu genau einem Fork (oder einem Pool aus N Forks, wenn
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

- `expose: true` — Omnitron erkennt `@Service`-Metadaten
  aus diesem Prozess automatisch und registriert einen Proxy im privaten
  Netron-Kontext der Anwendung. Pools verwenden ein Load-Balancing-Dispatch;
  Singletons folgen ihrem aktuellen Child-Prozess.
- `access: [...]` — Liste der Netron-Service-Namen, die dieser Prozess
  benötigt. Bootstrap injiziert Proxys unter
  `createToken('topology:{ServiceName}')` in die DI.

Service-Namen werden innerhalb eines Anwendungsstarts aufgelöst. Identische Namen in
einem anderen Projekt oder Stack sind unabhängig; doppelte Provider innerhalb einer
Anwendung lassen den Start fehlschlagen. Siehe [Anwendungs-Service-Isolation](./topology.md#application-service-isolation).

`access` deklariert injizierte Geschwister-Proxys. Prozesse innerhalb einer Anwendung
teilen sich deren privaten Service-Namespace. Es schafft weder eine OS-Isolation noch
eine Autorisierung pro Methode zwischen diesen Geschwisterprozessen.

#### Transports {#transports}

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
über diese Protokolle aus diesem spezifischen Prozess heraus bereitzustellen.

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

Die Strategie `auto` nutzt den Autoscaler von `titan-pm` – der Orchestrator
fügt Worker basierend auf den Zielwerten hinzu oder entfernt sie. `fixed` behält
unabhängig von der Last die deklarierte Anzahl an `instances` bei.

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

`auth: false` deaktiviert explizit; wird das Feld weggelassen, wird die
Authentifizierung der App geerbt.

### `OmnitronAppConfig` — deklarative Infrastruktur (App-spezifische `config/default.json`) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

Befindet sich in `config/default.json` unter dem Schlüssel `omnitron` (nicht in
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

| Feld             | Typ                                                           |
| ---------------- | ------------------------------------------------------------- |
| `database`       | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` wird nicht gelesen; jede App erhält ihre eigene Datenbank im gemeinsamen PostgreSQL-Container des Stacks) |
| `redis`          | `boolean \| { prefix?, dedicated? }` (`dedicated` wird nicht gelesen; jede App teilt sich den Redis-Container des Stacks mit einem zugewiesenen DB-Index) |
| `s3`             | `boolean \| { bucket?, quota? }`                              |
| `services`       | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure` | `Record<string, IServiceRequirement>` — benutzerdefinierte Container |

`services` aktiviert gemeinsam genutzte Funktionen, die der Daemon für Sie verdrahtet,
anstatt Infrastruktur bereitzustellen:

| Flag | Was verdrahtet wird |
| ---- | ------------------- |
| `discovery` | Registriert die App bei der Service Discovery |
| `notifications` | Verbindet die App mit der Redis-Datenbank für Benachrichtigungen |
| `pricing` | Injiziert `pricingRedis` — Host, Port, Passwort und den **eigenen Redis-Datenbankindex der Pricing-App** —, sodass diese App Preisdaten direkt an der Quelle lesen kann, anstatt sie über RPC abzufragen |

Dass es `pricing` gibt, sollten Sie wissen: Es ist konstruktionsbedingt
App-übergreifend, der Datenbankindex wird vom Daemon zugewiesen und nicht von Ihnen
eingetragen, und nichts anderes verschafft einer App eine Verbindung zum Redis einer
anderen App.

Omnitron liest diese Angaben aus, stellt fehlende Infrastruktur bereit und
injiziert aufgelöste Umgebungsvariablen (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) beim Start in die App. Die App kodiert niemals
Infrastrukturadressen fest ein.

→ Vollständige Referenz: [Infrastruktur](./infrastructure.md).

### Lifecycle-Hooks {#lifecycle-hooks}

Die `hooks` auf App- und Prozessebene haben dieselbe Struktur:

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

Hooks auf Prozessebene überschreiben Hooks auf App-Ebene. Verwenden Sie `beforeStart`
für Schema-Plausibilitätsprüfungen, `afterStart` zum Vorwärmen des Caches und
`onHealthCheck`, um benutzerdefinierte Prüfungen an die Health-Probe zu melden. Geben
Sie benannte `checks` mit aussagekräftigen `message`-Werten zurück: Beliebige Felder
wie `details` sind nicht Teil des Process-Health-Vertrags. Der Daemon bewahrt
Check-Namen und Nachrichten sowohl für die CLI als auch für die Console auf. Siehe
[Domain-Readiness](./diagnostics.md#domain-readiness).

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

Benutzerdefinierte Routen laufen neben den über Netron bereitgestellten Services auf
demselben HTTP-Transport.

## Daemon-Konfiguration — `IDaemonConfig` (keine Projektkonfiguration) {#daemon-config--idaemonconfig-not-project-config}

Die eigene Konfiguration des Daemons — Pfade, Ports, Rolle, Cluster, Secrets,
Health-Monitor — befindet sich **nicht** in `omnitron.config.ts`. Standardwerte
sind fest eingebaut (siehe [Daemon / Konfigurationsstandards](./daemon.md#daemon-configuration)).
Speichern Sie unterstützte Instanzrichtlinien dauerhaft in `~/.omnitron/config.json` (oder im ausgewählten
`OMNITRON_HOME`). CLI-Flags und Umgebungsvariablen überschreiben nur die Einstellungen,
die sie explizit bereitstellen. Dies sind Starteinstellungen, keine Live-Mutationen.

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
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, recipientId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  wsMaxPayload?: number;   // max inbound WebSocket frame size in bytes (default 8 MiB)
  ownerRecovery?: { authorityFile: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? }; // legacy alias
  releaseBuildConcurrency?: number;
  executionHost?:    { enabled: boolean; directory?: string }; // resident execution owner toggle and state dir
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

Zwei zusätzliche Einstellungen auf Instanzebene werden in `SavedDaemonConfig`
(`~/.omnitron/config.json`) statt direkt auf `IDaemonConfig` gespeichert: `webapp?: boolean`
(ob der Console-Server automatisch gestartet werden soll) und `releaseStore?: ReleaseStoreConfig`
(S3-kompatibler Artefaktspeicher `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`).

### Richtlinie für Datenbank-Backups {#database-backup-policy}

Führen Sie dieses Feld in die bestehende `config.json` des Daemons ein und behalten Sie dabei die übrigen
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
Dateibereitstellung. Ungültige Werte verhindern den Start, bevor Backup-RPC und Zeitpläne verfügbar
werden. S3-Objektübertragungen und Tor-Archive verwenden diese Einstellung nicht.

Laden Sie eine geänderte Richtlinie über einen geplanten Neustart oder eine überprüfte
[Backend-Ersetzung](./backend-handoff.md). Lesen Sie den effektiven Wert von
`databaseTimeoutMs` und den letzten geplanten Durchlauf mit
`omnitron backup schedules --json` aus. Die Frist umfasst die Zeit für das Schreiben eines
wachsenden Archivs. Bei Ablauf meldet die Diagnose die Phase und die verarbeiteten Archiv-Bytes.
Bei einem gzip-Dump gibt dieser Zähler die komprimierten Bytes an. PostgreSQL meldet den
unkomprimierten Übertragungsfortschritt separat. Vergewissern Sie sich, dass der Speicherplatz für
das gesamte Archiv ausreicht, wenn Sie das Zeitbudget erhöhen. SQL, das vor dem Ablauf einer
Wiederherstellung angewendet wurde, kann in der Datenbank verbleiben. Siehe [Backup und Wiederherstellung](./cli.md#backups).

#### Lokale Datenbanken von geplanten Dumps ausschließen {#scheduled-database-exclusions}

Der Quellcode ab Version 0.4.13 ergänzt `backups.scheduledDatabaseExclusions` in der
`config.json` des Daemons. Setzen Sie diesen Wert auf eine Liste exakter
`project/stack/database`-Ziele. Ein Eintrag mit `project/stack` deckt jede
PostgreSQL-Datenbank in diesem Stack auf diesem Host ab. Beispielsweise kann ein Entwickler
einen reproduzierbaren Cache und eine Scratch-Umgebung ausschließen, während der bestehende stündliche
Zeitplan die übrigen Datenbanken weiterhin schützt.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Eine ausgelassene oder leere Liste schließt jede infrage kommende Datenbank ein. Der Daemon wendet
die Richtlinie beim Start auf geplante `all`-, `full`- und Einzeldatenbank-Durchläufe an.
Control-Plane-, Daemon-State- und andere Ressourcen-Backups behalten ihren normalen Umfang.
Nach einem überprüften Neustart oder einer Backend-Ersetzung zeigt `omnitron backup schedules --json`
die geladenen Ausschlüsse, die dadurch abgedeckten erreichbaren Datenbanken sowie die bei jedem Durchlauf
protokollierten Ausschlüsse an. Manuelles Backup und manuelle Wiederherstellung verwenden weiterhin die protokollierte
Datenbankherkunft. Die geplante Rotation behält Archive bei, die zu einer ausgeschlossenen Datenbank gehören. Sie
bewahrt auch ältere Archive auf, wenn deren protokollierte Herkunft einem Ausschluss entsprechen könnte.
Andere Datenbanken behalten ihre normale Rotation bei.

## Runtime-DTOs (über RPC zurückgegeben) {#runtime-dtos-returned-by-rpc}

Diese Strukturen erscheinen in der JSON-Ausgabe von `omnitron status` und in
den Webapp-Daten.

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
  workspace?: string;
  release?:   unknown;
  generation?: string;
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

Definiert in `src/config/types.ts` — dort finden Sie die exakten Feldstrukturen.
Die CLI und die Webapp verwenden sie direkt über den typisierten `DaemonClient`.

## Validierung {#validation}

`defineSystem()` validiert synchron beim Laden des Moduls:

| Prüfung | Wirft |
| --- | --- |
| `name` fehlt oder ist kein String | `DefineSystemError` |
| `processes` leer | `DefineSystemError('At least one process must be defined')` |
| Prozess ohne `name` | `DefineSystemError('Every process must have a name')` |
| Prozess ohne `module` | `DefineSystemError('Process X must have a module path')` |
| Doppelter Prozessname | `DefineSystemError('Duplicate process name X')` |
| HTTP-Port keine Ganzzahl 1–65535 | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket-Port keine Ganzzahl 1–65535 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| `rateLimit` bei einem Prozess ohne HTTP/WS-Port oder nicht-serialisierbare Richtlinie | `DefineSystemError` (`validateRateLimits`) |

Ungültige Konfigurationen schlagen bei `import('bootstrap.js')` fehl — der Daemon
meldet den Fehler und markiert die App als `errored`.

## Loader-Verhalten {#loader-behaviour}

`loadEcosystemConfig(cwd)` in `loader.ts` prüft `omnitron.config.ts`,
`omnitron.config.js` und `omnitron.config.mjs` **direkt innerhalb von `cwd`** — es
durchläuft keine übergeordneten Verzeichnisse. Beim Ausführen von `omnitron up` prüft die Auflösung:

1. Explizites `--config <path>`.
2. Explizites `--project <name>` in der Projekt-Registry.
3. Registriertes Projekt, das zu `cwd` passt (`omnitron.config.ts` direkt in `cwd`).
4. Erstes registriertes Projekt, dann `loadEcosystemConfig(cwd)`.

Benutzerdefinierte Stacks, die in `omnitron.stacks.json` im Projektverzeichnis gespeichert sind, werden
unter Deklarationen aus `omnitron.config.ts` zusammengeführt (`config.stacks` hat bei Namenskollisionen
Vorrang). `@omnitron-dev/omnitron/config` exportiert außerdem
`createOmnitronConfigSchema(z)` (Zod-Validator für den `omnitron`-Block in
`config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`,
`DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` und `DAEMON_SERVICE_ID`.

`cwd` auf `IEcosystemAppEntry` wird automatisch auf das Verzeichnis der
Konfiguration gesetzt, die die App deklariert hat — relative Pfade innerhalb des
App-Eintrags werden relativ zum Projektstamm aufgelöst, nicht zum Arbeitsverzeichnis
des Daemons. Eine manuelle Überschreibung ist nur selten erforderlich.

## Empfohlenes Layout {#recommended-layout}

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
  - `nginx/` — Gateway-Konfigurationen (referenziert von ecosystem.gateway)
- `package.json`
:::

## Anti-Patterns {#anti-patterns}

- **Secrets in `omnitron.config.ts` ablegen.** Die Datei wird
  eingecheckt. Verwenden Sie `omnitron secret set` und lesen Sie sie innerhalb der
  App über `process.env` aus.
- **`bootstrap` und `script` bei derselben App mischen.** Wählen Sie eines von beiden:
  `bootstrap` für neuen Code, `script` nur für klassische
  Legacy-Apps.
- **Portnummern über Stacks hinweg hartcodieren.** Verwenden Sie `portOffsets`, damit
  Dev und Staging auf einem Host koexistieren können.
- **`instances > 1` ohne `topology.expose`.** Pool-Worker
  sind ohne `expose` für Geschwisterprozesse unsichtbar. Fügen Sie es hinzu oder
  verzichten Sie auf den Pool.
- **`critical: true` überall setzen.** Dann bringt jeder Absturz den
  Daemon zu Fall. Reservieren Sie `critical` für die eine App, deren Ausfall
  das Deployment tatsächlich ungültig macht.
- **`config/default.json` manuell bearbeiten, um Infrastruktur hinzuzufügen**,
  anstatt `OmnitronAppConfig` zu verwenden. Das Schema wird
  validiert — der deklarative Weg ist der richtige.

## Richtlinie für interaktives SSH {#interactive-ssh-policy}

`IDaemonConfig.terminal` akzeptiert `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` und `disconnectTimeoutMs`, wenn ein Daemon programmatisch konstruiert oder gestartet wird (`DaemonStartOptions`). Diese Werte werden nicht aus `omnitron.config.ts` gelesen. Siehe die [Tabelle zur SSH-Richtlinie und Standardwerte](./terminal.md#session-lifetime-and-limits).


## Datei-Workspace-Exporte {#file-workspace-exports}

`files` in `~/.omnitron/config.json` konfiguriert den Administrator-Dateizugriff pro Node; es ist keine Projekt-Ecosystem-Einstellung. Bei Auslassung wird das Dateisystem `/` innerhalb der Betriebssystem-Berechtigungen des Daemons freigegeben. Setzen Sie `enabled: false` oder `roots: []`, um Exporte zu deaktivieren. Ein explizites `roots`-Array ersetzt den Standard durch `{ id, label, path, readOnly? }`\-Einträge. Siehe [Datei-Workspace](./files.md#configure-access-per-node) für Konfigurationsbeispiele und Grenzen.

## Siehe auch {#see-also}

- [Architektur](./architecture.md) — was diese Konfigurationen steuern
- [Daemon](./daemon.md) — eigene Konfiguration und Lebenszyklus
- [Orchestrator](./orchestrator.md) — wozu `defineSystem` beim
  Start wird
- [Infrastruktur](./infrastructure.md) — detaillierter Überblick zu `OmnitronAppConfig`
- [CLI](./cli.md) — Befehle, die diese Konfiguration lesen
