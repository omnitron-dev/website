---
sidebar_position: 8
id: "de/omnitron/infrastructure"
slug: "/de/docs/omnitron/infrastructure"
title: "Infrastruktur"
description: "Deklarative Bereitstellung von Postgres / Redis / S3 / benutzerdefinierten Containern."
locale: "de"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "e0cf3009a85e6383"
---

# Infrastruktur {#infrastructure}

Omnitron behandelt Infrastruktur als **deklarative Abhängigkeiten Ihrer Apps**. Eine App deklariert, was sie benötigt (eine Postgres-Datenbank, eine Redis-Instanz, einen benutzerdefinierten Blockchain-Daemon – beliebiges). Der besitzende Stack stellt fehlende Services bereit, löst Verbindungsparameter auf und injiziert sie beim App-Start. Eine Node-Zuweisung oder ein extern verwalteter Stack nutzt explizite Verbindungseinstellungen, ohne eine weitere Kopie dieser Services bereitzustellen.

Verwenden Sie den [Topologie-Arbeitsbereich](./topology.md), um Platzierungen und Bindungen zu prüfen. Node-übergreifende Reparatur, ressourcenbewusste Platzierung und Datenwiederherstellung folgen dem [Control-Plane-Design](./resilient-control-plane.md); das bloße Bereitstellen eines Containers implementiert diese Garantien nicht.

Verifiziert gegen `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — Orchestrator-Service
- `service-resolver.ts` — wählt den passenden Provider pro Stack
- `container-runtime.ts` — Docker-Provider
- `stack-infra-manager.ts` — Lebenszyklus pro Stack
- `server-registry.ts` — Verbindungsregistry für Bare-Metal
- `config-normalizer.ts` — Schemavalidierung
- `host-ingress.service.ts` — Lebenszyklus für gemeinsamen Host-Ingress
- `host-ingress-config.ts` — Host-Gateway-Konfiguration
- `infrastructure-gate.ts` — Bereitschaftsbarriere (blockiert den App-Start, bis Abhängigkeiten gesund sind)
- `phantom-endpoint-janitor.ts` — bereinigt verwaiste Auflösungen
- `presets/` — integrierte Presets (postgres, redis, minio, openresty, tor)
- `runtime/` — Provider-Runtime-Verträge
- `types.ts` — öffentliche Typen
:::

## Zwei Deklarationsebenen {#two-layers-of-declaration}

| Ebene | Was Sie deklarieren | Wo |
| ----- | ------------------- | -- |
| **Ökosystem** | Welche Services für das gesamte Projekt existieren | `omnitron.config.ts` → `infrastructure: { ... }` |
| **App** | Was diese spezifische App benötigt | `config/default.json` → `omnitron: { ... }` |

Die Ökosystem-Ebene besagt: „Wir betreiben Postgres auf Port 5432 mit diesen Datenbanken“; die App-Ebene besagt: „Ich benötige Zugriff auf die Datenbank `main` mit diesen Umgebungsvariablen“. Der Resolver verknüpft beides miteinander.

## Infrastruktur-Eigentümerschaft {#infrastructure-ownership}

Die Erkennung von Abhängigkeiten beantwortet, was eine Anwendung benötigt. Sie erteilt nicht jedem Node die Berechtigung, diese Abhängigkeit bereitzustellen oder deren Migrationen auszuführen. Das Feld `infrastructureOwnership` eines Stacks deklariert diese Zuständigkeit:

| Modus | Zuständigkeit |
| --- | --- |
| `stack` (Standard) | Der Stack führt erkannte Anforderungen mit Infrastrukturdeklarationen zusammen, stellt Services bereit und besitzt deren Migrationen |
| `controller` | Eine generierte lokale Node-Zuweisung startet Anwendungen mit vom Controller gelieferten Verbindungseinstellungen; ihr `managedOrigin` identifiziert das Quellprojekt bzw. den Quell-Stack |
| `external` | Der Stack startet Anwendungen gegen explizit konfigurierte bestehende Services; ein externer Betreiber besitzt Bereitstellung und Migrationen |

Generierte Zuweisungen enthalten beide Felder gemeinsam:

```typescript
stacks: {
  deployed: {
    type: 'local',
    apps: ['api'],
    infrastructureOwnership: 'controller',
    managedOrigin: { project: 'sample', stack: 'test' },
  },
}
```

Der Controller bleibt für die Infrastruktur des Quell-Stacks verantwortlich. Ein Neustart seiner Node-Zuweisung darf Anwendungsanforderungen nicht als neue `sample/deployed`-Container neu interpretieren, Standard-Datenbank-/Redis-Endpunkte einsetzen oder Migrationen erneut ausführen. Die generierte Zuweisung behält die aufgelöste Anwendungskonfiguration und ihre explizite Quellbindung bei. Dies regelt die Bereitstellungs- und Migrationsphasen von Omnitron; anwendungseigene Start-Hooks folgen weiterhin der eigenen Konfiguration der Anwendung und müssen dieselbe Eigentümerschaftsrichtlinie einhalten.

Nicht-besitzende Modi gelten nur für lokale Anwendungszuweisungen, nicht für den Remote-/Cluster-Stack des Controllers. Sie lehnen Infrastrukturdeklarationen auf Stack-Ebene und `serviceOverrides` ab und ignorieren Ökosystem-Standardwerte, die zu anderen Stacks gehören; geben Sie Anwendungsverbindungen explizit an. Ein besitzender Stack kann weiterhin dienstspezifische externe Überschreibungen verwenden, wenn nur einige Abhängigkeiten extern sind. Die Eigentümerschaftsdiagnose unterscheidet diese Fälle von einem nicht verfügbaren Docker-Daemon. Die externe Bereitschaft bleibt **unbekannt**, bis Erreichbarkeit des Endpunkts, Zugangsdaten und Schema durch geeignete Prüfungen verifiziert wurden; das Überspringen der Bereitstellung ist kein Beweis dafür, dass eine Datenbank bereit ist.

Eine Aktualisierung der Eigentümerschaft kann veraltete In-Process-Monitore freigeben, wenn ein Stack nicht-besitzend wird. Sie stoppt oder entfernt keine Container, verändert keine Volumes und führt keine Migrationen aus. Eine Legacy-Zuweisung mit `managedOrigin`, aber ohne expliziten Eigentümerschaftsmodus schlägt fehl (fail-closed), bis sie migriert wird. Eine ältere, ungebundene generierte Konfiguration lässt sich nicht anhand ihres Namens identifizieren; sie benötigt eine geprüfte Quellbindung und eine kompatible Runtime. Der neue Generator korrigiert laufende Nodes nicht rückwirkend.

Ein Wartungsstopp mit `--keep-infrastructure` behält ebenfalls eine dauerhafte Aufbewahrungsrichtlinie (Preservation Policy) bei. Der geprüfte Preservation-Start prüft bestehende native Ressourcen erneut, ohne sie bereitzustellen oder Setup und Migrationen erneut auszuführen. Einfache Starts und Autostart können diese Richtlinie nicht umgehen. Befolgen Sie die [Prüfung für den Preservation-Start](./cli.md#restart-with-preserved-infrastructure), wenn Sie das beibehaltene Release fortsetzen; wählen Sie eine separat geprüfte Abstimmung (Reconciliation) nur dann, wenn diese Änderungen beabsichtigt sind.

## Bereitschaft umfasst das erforderliche Service-Setup {#readiness-includes-required-service-setup}

Ein laufender Container, eine erfolgreiche native Health-Probe und ein abgeschlossenes Service-Setup sind getrennte Sachverhalte. Omnitron erfasst alle drei. Ein Preset mit `postProvision` muss erfolgreich abgeschlossen sein, bevor die Infrastruktur bereit wird. Die Erstellung von PostgreSQL-Datenbanken und erforderlichen Erweiterungen sowie die Erstellung von MinIO-Buckets mit deaktiviertem anonymen Zugriff sind zwingende Setup-Schritte. Ein Teilerfolg erlaubt es dem Stack nicht, sich als bereit zu melden; die Diagnose benennt die fehlgeschlagene Deklaration.

Verwenden Sie `omnitron infra status --stack <project>/<stack>` oder `omnitron stack status <project> <stack>`, um den Setup-Status und den Grund anzuzeigen. Die Console zeigt denselben Nachweis unter „Containers“ und in der Stack-Infrastruktur an. Die Docker-Health-Spalte bleibt das native Probe-Ergebnis; sie kann `healthy` neben einem fehlgeschlagenen Setup anzeigen. `pending` bedeutet, dass das Setup noch nicht abgeschlossen ist, `ready` bestätigt den Abschluss für die beobachtete Container-Generation, und `failed` enthält den zugehörigen Grund. Eine fehlende Setup-Beobachtung ist **nicht verifiziert**; ein älterer Daemon oder eine rein native Auflistung kann den Erfolg des Setups nicht belegen. Wenn der lokale Daemon nicht verfügbar ist, kennzeichnet `infra status` ohne Scope rein native Daten.

Ohne `--stack` deckt das Inventar diese Maschine ab. Mit `--stack example/dev` löst der Controller das öffentliche Projekt und den Stack auf und wählt dann lokale Container anhand ihrer registrierten Eigentümerschafts-Labels aus. Bei einem Remote- oder Cluster-Stack stammt die Antwort von dessen Nodes. Ein Node, der null Services meldet, wird getrennt von einem Node ausgewiesen, der sein Inventar nicht gemeldet hat. Eine unvollständige Node-Abdeckung liefert einen Exit-Code ungleich null und behält die Zeilen der antwortenden Nodes bei. Kann der Controller den angeforderten Stack nicht auflösen, meldet der Befehl den Fehler.

Ein fehlgeschlagenes Setup wird mit begrenztem Backoff erneut versucht, solange die native Health dies zulässt. Dadurch wird ein ansonsten gesunder Container nicht neu gestartet. Eine neue Container-Identität, eine neue Neustartzeit oder geänderte Setup-Deklarationen machen die vorherige Bestätigung ungültig. Eine Backend-Übergabe behält Beobachtungen bei; natives Polling kann ein fehlgeschlagenes Setup nicht löschen. Ein älteres Backend erzwingt diese neuen Setup-Diagnosen nach einem Rollback nicht.

Benutzerdefinierte Preset-Hooks müssen idempotent sein und bei jedem Fehlschlag eines erforderlichen Schritts eine Ausnahme werfen. PostgreSQL-Erweiterungen müssen im ausgewählten Image vorhanden sein. MinIO-Setup-Wiederholungen stellen `anonymous=none` selbst für einen Bucket wieder her, der von einer älteren Konfiguration erstellt wurde. Setup-Fehler nutzen Titan-Diagnosen und schwärzen bekannte Service-Zugangsdaten vor der Textbegrenzung. Ein Ergebnis zur Infrastruktur-Bereitschaft bescheinigt weder Anwendungs-Schema-Migrationen noch externe Services oder die End-to-End-Anwendungsgesundheit; dafür gibt es eigene Prüfungen.

Die native Regressionsprüfung `node test/runtime/preset-readiness.mjs dist` (aus `apps/omnitron` nach dem Build) erfordert zwischengespeicherte PostgreSQL- und MinIO-Preset-Images. Sie erstellt ausschließlich private Container ohne Netzwerk oder veröffentlichte Ports, mit begrenzter CPU/Speicher-Zuweisung und speicherbasierten Daten, und entfernt genau diese Container anschließend wieder.

## Ökosystem-Ebene — `InfrastructureConfig` {#ecosystem-layer--infrastructureconfig}

```typescript
// omnitron.config.ts
export default defineEcosystem({
  // ...
  infrastructure: {
    services: {
      db:      { preset: 'postgres', config: { databases: { main: {}, ledger: {} } } },
      cache:   { preset: 'redis' },
      storage: { preset: 'minio', config: { buckets: ['uploads'] } },
      gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    },
  },
});
```

Pro Eintrag werden zwei Formen unterstützt:

- **Preset-Kurzform** — `{ preset: 'postgres', config?: {...} }`. Die Preset-Registry erweitert dies zu einem vollständigen `IServiceRequirement`.
- **Vollständige Anforderung** — direktes `IServiceRequirement`-Objekt für benutzerdefinierte Services.

### Integrierte Presets {#built-in-presets}

| Preset | Typ | Standard-Ports | Hinweise |
| ------ | --- | -------------- | -------- |
| `postgres` | Datenbank | `5432` | Konfigurierbare Erweiterungen, Datenbanken, Version |
| `redis` | Cache | `6379` | Konfigurierbare `maxmemory`-Richtlinie |
| `minio` | Storage | `9000` (API), `9001` (Console) | Buckets, Quota, öffentlich/privat |
| `openresty` | Gateway | `8080` | Bindet `configDir` ein, Lua mit Hot-Reload |
| `tor` | Daemon | konfigurierbar | Unterstützung für Hidden Services |

Presets sind versioniert: Eine Erhöhung der Omnitron-Version kann die Preset-Standardwerte ändern, jedes Projekt fixiert jedoch seine eigene Ökosystem-Konfiguration.

### Legacy-Form {#legacy-shape}

```typescript
infrastructure: {
  postgres:   { ... },
  redis:      { ... },
  minio:      { ... },
  gateway:    { ... },
  tor:        { ... },
  containers: { my-service: { ... } },
}
```

Funktioniert aus Gründen der Abwärtskompatibilität weiterhin, die vereinheitlichte `services: { ... }`-Map ist jedoch künftig die kanonische Form.

## App-Ebene — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

In der `config/default.json` jeder App:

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

Der Resolver führt dies mit der Deklaration auf Ökosystem-Ebene zusammen und erzeugt die Env-Injektion pro App.

### Kurzform-Booleans {#shorthand-booleans}

| Deklaration | Auswirkung |
| ----------- | ---------- |
| `"database": true` | Erstellt automatisch eine Datenbank für diese App im gemeinsamen Postgres; injiziert `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Dialekt-Hinweis (die Preset-Architektur unterstützt Alternativen; derzeit wird nur `postgres` integriert ausgeliefert) |
| `"redis": true` | Weist automatisch einen Redis-DB-Index im gemeinsamen Redis-Container zu; injiziert `REDIS_URL` |
| `"s3": true` | Standard-Bucket auf dem gemeinsamen MinIO (gebaut aus dem mitgelieferten MinIO-Dockerfile, sofern nicht über `image` / `docker.image` fixiert) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Benannter Bucket mit Quota |

`database.dedicated` und `redis.dedicated` existieren aus Gründen der zukünftigen Kompatibilität auf dem TypeScript-Interface, werden vom Resolver aber **nicht gelesen** — jede App in einem Stack teilt sich einen PostgreSQL-Container (getrennte Datenbanken) und einen Redis-Container (getrennte DB-Indizes). Verwenden Sie einen separaten Stack oder einen expliziten `serviceOverrides.external`-Host, wenn eine App einen isolierten Server benötigt.

### Benutzerdefinierte Infrastruktur {#custom-infrastructure}

Für Apps, die Infrastruktur über die Presets hinaus benötigen, deklarieren Sie ein vollständiges `IServiceRequirement` unter `infrastructure: { <name>: {...} }`.

## `IServiceRequirement` — die universelle Form {#iservicerequirement--the-universal-shape}

```typescript
interface IServiceRequirement {
  description?: string;
  type?: 'database' | 'cache' | 'daemon' | 'gateway' | 'storage' | 'sidecar' | 'tool';

  // Named ports this service exposes
  ports: Record<string, number>;

  // Env vars to inject INTO THE APP (not the service container)
  env: Record<string, string>;

  // Optional health check definition
  healthCheck?: IServiceHealthCheck;

  // Other services this service depends on
  dependsOn?: string[];

  // Secrets injected via ${secret:name} templates
  secrets?: Record<string, string | SecretRef>;

  // Docker provisioning (dev/test)
  docker?: IDockerServiceConfig;

  // Bare-metal provisioning (prod)
  bareMetal?: IBareMetalServiceConfig;

  version?:        string;
  networkMode?:    string;       // 'regtest' | 'testnet' | 'mainnet' | custom
  critical?:       boolean;      // default true; app blocks on this
  startupTimeout?: number;       // default 120 000
}
```

### Templating von Umgebungsvariablen {#env-variable-templating}

Die `env`-Werte unterstützen drei Template-Platzhalter:

| Template | Löst auf zu |
| -------- | ----------- |
| `${host}` | Vom Provisioner aufgelöster Hostname / IP |
| `${port:<name>}` | Aufgelöster Port für den benannten Port |
| `${secret:<name>}` | Entschlüsselter Secret-Wert zur Laufzeit |

Beispiel:

```json
{
  "infrastructure": {
    "search": {
      "type": "daemon",
      "ports": { "http": 9200 },
      "env": {
        "SEARCH_URL":      "http://${host}:${port:http}",
        "SEARCH_API_KEY":  "${secret:searchApiKey}"
      },
      "docker": { "image": "elasticsearch:8.11.0" }
    }
  }
}
```

Die App erhält beim Start ein buchstäbliches `SEARCH_URL=http://localhost:9200` und `SEARCH_API_KEY=<decrypted value>`.

### Netzwerkmodi {#network-modes}

`networkMode` ermöglicht es, dass eine Deklaration je nach Umgebung unterschiedlich bereitgestellt wird:

```json
{
  "ledger-daemon": {
    "type": "daemon",
    "ports": { "rpc": 18443 },
    "env":   { "LEDGER_URL": "http://${host}:${port:rpc}" },
    "docker": {
      "variants": {
        "regtest": { "image": "ledger:latest", "command": ["--regtest"] },
        "testnet": { "image": "ledger:latest", "command": ["--testnet"] },
        "mainnet": { "image": "ledger:latest", "command": ["--mainnet"] }
      }
    }
  }
}
```

Setzen Sie `networkMode` auf Stack-Ebene oder über eine Umgebungsvariable; der Resolver wählt die passende Variante.

## Bereitstellungsablauf {#provisioning-flow}

```mermaid
sequenceDiagram
  participant A as App declaration
  participant E as Ecosystem config
  participant R as Resolver
  participant CR as Container runtime
  participant SR as Server registry
  participant G as Infrastructure gate
  participant App as App process

  A->>R: merge app + ecosystem declarations
  E->>R: stack-level overrides
  R->>R: pick provider per service (docker vs bare-metal)
  alt provider = docker
    R->>CR: provision container
    CR->>CR: pull image, create network, start container
    CR-->>R: ContainerState
  else provider = bare-metal
    R->>SR: connect to declared server
    SR-->>R: connection info
  end
  R->>R: build env map (resolve ${host} / ${port:name} / ${secret:name})
  R->>G: signal service ready
  G->>App: release start gate
  App->>App: receives env, connects to infrastructure
```

Das **Infrastruktur-Gate** (`infrastructure-gate.ts`) blockiert den App-Start, bis jeder Service mit `critical: true` gesund ist. Nicht-kritische Services erfolgen nach dem Best-Effort-Prinzip.

## Überschreibungen auf Stack-Ebene {#stack-level-overrides}

```typescript
stacks: {
  dev: {
    type: 'local',
    serviceOverrides: {
      // All apps using 'search' connect to a dev cluster:
      search: { external: { host: '10.0.1.5', ports: { http: 9200 } } },
    },
  },
  prod: {
    type: 'cluster',
    serviceOverrides: {
      // Use specific image in prod:
      search: { docker: { image: 'elasticsearch:8.11.0-secured' } },
    },
  },
}
```

Form von `IServiceOverride`:

- `external: { host, ports }` — Bereitstellung deaktivieren, auf einen bestehenden Server verweisen.
- `docker: { ... }` — Docker-Konfiguration überschreiben.
- `bareMetal: { ... }` — Bare-Metal-Konfiguration überschreiben.
- `disabled: true` — diesen Service für diesen Stack vollständig überspringen.

Überschreibungen können mithilfe von `<appName>/<serviceName>`-Schlüsseln auch auf App-Ebene eingegrenzt werden:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker-Provider {#docker-provider}

Docker ist der Standard für `dev`- / `test`-Stacks. Der Provider:

1. Lädt das Image herunter (falls es nicht lokal vorhanden ist).
2. Erstellt das Container-Netzwerk, falls es fehlt.
3. Startet den Container mit den deklarierten Ports / Volumes / Umgebungsvariablen.
4. Fragt den Healthcheck von Docker ab, bis der Container healthy ist (oder `startupTimeout` erreicht wird).
5. Meldet `ContainerState` an den Resolver.

Der Container-Lebenszyklus wird abgeglichen — der Provider überprüft regelmäßig,
ob deklarierte Services den laufenden Containern entsprechen. Abgewichene
Container werden neu gestartet; verwaiste werden entfernt.

### `IDockerServiceConfig` {#idockerserviceconfig}

```typescript
interface IDockerServiceConfig {
  image?:        string;                              // required unless `build` given
  build?:        { context: string; dockerfile?: string; args?: Record<string,string>; tag?: string };
  portMappings?: Record<string, number>;              // host-port overrides, keyed by port name
  bindHost?:     string;                              // default '127.0.0.1'
  environment?:  Record<string, string>;              // env for the SERVICE container
  volumes?:      Record<string, string | IVolumeMount>; // name → mount path | full spec
  command?:      string[];
  entrypoint?:   string[];
  user?:         string;
  healthCheck?:  ContainerHealthCheck;
  resources?:    ResourceLimits;
  restart?:      string;                              // default 'unless-stopped'
  shmSize?:      string;
  network?:      string | IDockerNetworkConfig;
  extraHosts?:   string[];                            // e.g. 'host.docker.internal:host-gateway'
  labels?:       Record<string, string>;
  variants?:     Record<string, Partial<IDockerServiceConfig>>;   // for networkMode
}
```

Beachten Sie, dass `volumes` eine **Map** (`name → path | spec`) und kein Array ist
und die Container-Umgebungsvariablen unter `environment` (nicht `env`) stehen. Es gibt kein
`privileged`- oder `capabilities`-Feld.

### Container-Ressourcenlimits {#container-resource-limits}

`docker.resources` gilt über denselben Allokator für Service-Container und
Docker-Anwendungen:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Speichergrößen verwenden die Binäreinheiten von Docker. Ein positives RAM-Limit oder eine positive Reservierung
muss mindestens 6 MiB betragen; eine Reservierung darf ein hartes Limit ungleich null nicht überschreiten. Die
Reservierung ist ein weiches Ziel, keine harte Obergrenze. Ein Wert von null für Speicher oder CPU entfernt das entsprechende
Limit; dadurch wird kein Swap konfiguriert. CPU-Werte müssen endlich, nicht negativ und
exakt in Nano-CPUs darstellbar sein. Eine Shared-Memory-Größe von null wählt den Docker-Standard.
Wenn `docker.shmSize` auf oberster Ebene vorhanden ist, überschreibt es
`docker.resources.shmSize`.

Die Validierung erfolgt vor dem Erstellen von Netzwerken, Volumes oder Containern. Nach der Erstellung
prüft Omnitron die tatsächliche Docker-`HostConfig`, einschließlich CPU-Quota-Überschreibungen;
ein Desired-Spec-Label allein ist kein Beweis dafür, dass die Limits durchgesetzt werden. Dieselbe
Beobachtung fließt in den Infrastruktur-Abgleich und die Handoff-Übernahme ein.

**Bestehende Deployments:** Frühere Versionen konnten Ressourcendeklarationen beibehalten,
ohne sie an Docker weiterzugeben. Der Abgleich meldet solche Container nun als
neu zu erstellen, einschließlich zustandsbehafteter (stateful) Services. Prüfen Sie den Plan, benannte
Volumes, Image-Pins und die tatsächlichen Limits vor einem Wartungsfenster. Ein Backend-Handoff
muss nicht übereinstimmende Infrastruktur ablehnen, statt sie stillschweigend zu akzeptieren;
Ersatz-Container-IDs sind zu erwarten, wenn eine Neuerstellung erforderlich ist. Bestehende
benannte Volumes werden wiederverwendet, der Austausch des Containers unterbricht jedoch den Service.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Benannte Volumes werden bei Bedarf erstellt und überdauern
Container-Neustarts. Bind-Mounts lesen unverändert aus Host-Pfaden.

## Bare-Metal-Provider {#bare-metal-provider}

Für `prod`-Stacks (oder überall dort, wo Sie kein Docker möchten) deklarieren Sie
Bare-Metal-Provisioning-Hinweise. Diese teilen Omnitron mit, wie der Service
auf dem Ziel-Host installiert, gefunden und validiert wird:

```typescript
{
  type: 'database',
  ports: { tcp: 5432 },
  env: { DATABASE_URL: 'postgres://${secret:db_user}:${secret:db_pass}@${host}:${port:tcp}/main' },
  bareMetal: {
    systemdUnit:     'postgresql',
    dataDir:         '/var/lib/postgresql/data',
    validateCommand: 'pg_isready',
  },
  secrets: {
    db_user: { secret: 'db_user' },
    db_pass: { secret: 'db_pass' },
  },
}
```

Für einen externen Host, den Sie nicht selbst verwalten, sollten Sie ein Stack-`serviceOverride`
mit `external: { host, ports }` (siehe unten) bevorzugen —
dadurch wird das Provisioning deaktiviert und lediglich die Verbindung verdrahtet.

### `IBareMetalServiceConfig` {#ibaremetalserviceconfig}

```typescript
interface IBareMetalServiceConfig {
  apt?:             { latest: string[]; repository?: string };
  binaryRelease?: {
    name:        string;
    version:     string;
    executables: string[];
    archives:    Record<string, { url: string; sha256: string; directory?: string }>;
  };
  installCommand?:  string;   // install the service executable
  systemdUnit?:     string;   // systemd service name
  configFile?:      string;   // config path on the target machine
  configTemplate?:  string;   // template (uses ${...} syntax)
  dataDir?:         string;   // data dir; omnitron ensures it exists
  user?:            string;   // user to run the service as
  bindAddress?:     string;   // bind address for remote/cluster stacks
  validateCommand?: string;   // check whether the service is installed
  variants?:        Record<string, Partial<IBareMetalServiceConfig>>; // per networkMode
}
```

Es gibt hier keine Service-Discovery-Schicht (keinen `consul`- / `k8s`-Provider) —
die Bare-Metal-Konfiguration beschreibt Installation und Verzeichnisstruktur auf dem Datenträger.
Aktive externe Endpunkte werden über `serviceOverrides.external` verdrahtet.

### Host-Pakete nachverfolgen {#tracking-host-packages}

Deklarieren Sie Host-Abhängigkeiten unter der Bare-Metal-Variante, die sie verwendet. Beispielsweise kann ein Service, der einen System-Tor-Proxy nutzt, das stabile Release der Host-Distribution verfolgen.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Das optionale HTTPS-Repository wählt seinen Binärkanal `<VERSION_CODENAME>/main`. Konfigurieren Sie es auf dem Node mit einem bereichsbezogenen `Signed-By`-Schlüssel. Ohne Repository wählt die APT-Policy des Hosts den Kandidaten aus. Eine systemd-Abhängigkeit wie `Requires=tor@default.service` legt die Startreihenfolge von Services fest und enthält keine Paketversionsbeschränkung.

`omnitron infra inspect <project>/<stack>` liest lokale Paketindizes und meldet installierte Versionen sowie Kandidatenversionen, gesperrte Pakete (Package Holds) und Quellenabweichungen. Administratoren können dieselben Nachweise unter **Stacks → Diagnose → Inspect hosts** in der Console einsehen. Das Stack-Provisioning aktualisiert Paketlisten in einem unprivilegierten, privaten `0700`-APT-Zustandsverzeichnis, bevor Versionen aufgelöst werden. Die Vorschau listet alle neuen transitiven Abhängigkeiten auf. Beim Provisioning wird die Auswahl erneut geprüft; Entfernungen, Downgrades, Änderungen an anderen installierten Paketen oder eine geänderte Abhängigkeitsmenge werden abgelehnt. Paketbetreuer-Skripte können Services neu starten – prüfen Sie ein Live-Upgrade daher in einem Wartungsfenster. Paketprüfungen laufen bei Inspektion und Provisioning. Konfigurieren Sie geplante Patch-Wartungen auf dem Host, wenn Sie Updates zwischen Deployments benötigen.

Für Bare-Metal-Services, die als verifizierte Archive statt als Distributionspakete ausgeliefert werden, deklarieren Sie `binaryRelease` (`name`, `version`, `executables` sowie pro Architektur `archives[arch]` mit `url`, `sha256` und optional `directory`). Das Provisioning überprüft den Archiv-Digest und entpackt ausführbare Dateien unter `/opt/omnitron/binaries/<name>/<version>` mithilfe des Python-3.9+-Verifizierers auf dem Host.

Das Docker-Preset `tor` besitzt einen eigenen Paket-Lebenszyklus. Sein Alpine-3.24-Entrypoint löst Tor beim Start aus dem Stable-Zweig auf, auch wenn im Container bereits ein Paket installiert ist. Laufende Prozesse behalten ihre aktuellen Binärdateien bis zu einem Neustart. Prüfen Sie den System-Proxy und das Onion-Gateway unabhängig voneinander.

## Container-Zustand {#container-state}

Der RPC-Service `OmnitronInfra` stellt Folgendes bereit:

```typescript
interface ContainerState {
  name:        string;
  image:       string;
  status:      'not_found' | 'created' | 'running' | 'paused' | 'restarting' | 'exited' | 'dead';
  containerId?: string;
  ports?:      Record<string, number>;
  health?:     'healthy' | 'unhealthy' | 'starting' | 'none';
  healthCheckDeclared?: boolean;
  healthCheck?: {
    completedAt:    string;
    exitCode:       number;
    startedAt?:     string;
    failingStreak?: number;
    retries?:       number;
    maxAgeMs?:      number;
  };
  startedAt?:  string;
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` geben dies aus.

Der Gesundheitsstatus (Health) entspricht nur dann einer aktuellen Docker-Probe, solange der Container `running` ist. Ein gestoppter,
pausierter oder neu startender Container meldet seinen Lebenszyklus-Status und `health: none`;
die gespeicherte Docker-Probe aus dem vorherigen Lauf wird nicht als aktuelles Ergebnis wiederverwendet.
`startedAt` und `healthCheck` (`{ completedAt, exitCode }`) werden auf
`IStackInfraStatus['services'][name]` nur dann befüllt, wenn der Container `running` ist,
`exitCode` eine sichere Ganzzahl (Safe Integer) ist und ein Vergleich mit Nanosekunden-Präzision bestätigt,
dass `completedAt >= startedAt` gilt — Probes aus einer früheren Container-Inkarnation werden
selbst innerhalb derselben Millisekunde verworfen. `healthCheck` enthält Diagnose-Metadaten
für die zuletzt abgeschlossene native Probe (getrennt vom aggregierten `health`-Wert, und sie
kann sich über Abfragen hinweg wiederholen, solange keine neuere Probe abgeschlossen wurde). Die
Preservation-Zulassung und `doctor` (`infra.health-probe`) erzwingen frische native Probes:
Dockers aggregierter String `healthy` reicht nicht mehr aus, wenn die zuletzt abgeschlossene
Probe für das aktuelle `(containerId, startedAt)` fehlt, veraltet ist (standardmäßig älter als
60 Sekunden bzw. `interval + timeout`) oder fehlgeschlagen ist (`exitCode !== 0` oder
`failingStreak > 0`); der Preservation-Preflight blockiert dann mit `probe-unverified`.
Exit-Fehler, OOM-Kills und deren Ursachen bleiben in `error` verfügbar. Derselbe
Messwert speist CLI, Console (**Not ready**) und Topologie.

Nach einem Neustart des lokalen Docker-Daemons werden beibehaltene `always`-/`unless-stopped`-Container,
die mit Exit-Code `255` beendet wurden, automatisch wiederhergestellt, wenn ein Geschwister-Container
innerhalb von zwei Minuten neu gestartet wurde. Ein neu geladenes Checkout-Gateway überprüft zudem seine
gemounteten Verzeichnisbäume und Lua-Bytes gegen Ersatz-Worker (verwenden Sie `omnitron stack revalidate --checkout-restart`
oder `xec update revalidate`, um ältere Backends zu überbrücken).

## Abgleichschleife {#reconcile-loop}

Im Daemon läuft ein periodischer Reconciler:

```mermaid
flowchart LR
  T((tick)) --> Read[Read declared services]
  Read --> List[List actual containers]
  List --> Diff[Diff declared vs actual]
  Diff --> Decide{action}
  Decide -- missing --> Create[Create + start]
  Decide -- stopped --> Start[Start it again]
  Decide -- changed-spec --> Recreate[Stop + remove + create]
  Decide -- unhealthy --> Confirm{Fresh failures + elapsed grace?}
  Confirm -- no --> Wait[Keep container and report reason]
  Confirm -- yes --> Delay{Recovery backoff elapsed?}
  Delay -- no --> Wait
  Delay -- yes --> Verify{Same incarnation still failing?}
  Verify -- no --> Wait
  Verify -- yes --> Rebuild[Remove + create under service lock]
  Decide -- restarting --> Yield[Yield to Docker]
  Decide -- ok --> NoOp[Skip]
  Create --> Update[Update state]
  Start --> Update
  Recreate --> Update
  Rebuild --> Update
```

Der Reconciler läuft alle 30 s sowie bei Bedarf (`omnitron infra up` /
`infra down`).

### Geänderte Deklarationen anwenden {#applying-changed-declarations}

Nach dem erneuten Einlesen der Konfiguration eines Projekts löst das Starten
seines gestoppten oder fehlgeschlagenen Stacks die aktuelle Infrastrukturdeklaration
erneut auf. Der lokale Manager und der empfangende Node wenden diesen Plan über
denselben Bereitstellungspfad an. Ein vorhandener Observer wird wiederverwendet;
seine erste Deklaration ist kein dauerhafter Cache. Das Starten eines bereits
laufenden Stacks bleibt idempotent und spielt keine Konfigurationsänderungen aus.

Ein geändertes Image, Environment, Mount, ein geänderter Befehl oder ein
nativer Health-Check durchläuft den normalen Spezifikationsabgleich. Nur
betroffene Container werden neu erstellt; unveränderte Dienste behalten ihre
nativen Identitäten. Benannte Volumes bleiben bestehen. Eine Änderung am
Datenbank- oder Bucket-Setup macht das vorherige Readiness-Ergebnis ungültig,
selbst wenn die Container-Spezifikation unverändert ist, und ein erforderliches
Setup muss erneut erfolgreich abgeschlossen werden. Der Austausch eines
Containers kann den betroffenen Dienst unterbrechen: Planen Sie diese
Unterbrechung ein und prüfen Sie die Daten- und Schemakompatibilität, bevor Sie
eine geänderte Deklaration anwenden.

Der vollständige Kandidat wird aufgelöst, bevor die vorherige Definition ersetzt
wird. Zuvor laufen laufende Health-Sweeps, der native Abgleich und die
Endpunkt-Bereinigung geordnet aus. Gleichzeitige Bereitstellung, Stopps,
Ownership-Aktualisierungen oder Backend-Übergaben können einen widersprüchlichen
Vorgang für denselben Stack nicht stillschweigend bestätigen. Ein
fehlgeschlagener Wiederholungsversuch behält den Observer und den akzeptierten
Sollzustand für Diagnose und erneute Ausführung bei. Eine ungültige Auflösung
lässt die vorherige Definition intakt.

Das Entfernen einer Deklaration gibt deren Observer frei; es löscht jedoch
**nicht** den Container oder seine Daten. Für eine explizite Entfernung ist
weiterhin der reguläre, geprüfte Stop-Pfad für die Ressourcen erforderlich, die
zum Stack gehören. Eine reine Monitoring-Ownership-Aktualisierung bleibt
ebenfalls getrennt: Sie kann die Spezifikation eines beibehaltenen Containers
nicht ändern.

Führen Sie nach dem Build `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
aus `apps/omnitron` heraus aus, um die native Neukonfiguration, idempotente
Wiederholungsversuche sowie den geprüften Stopp/Start mit einem beibehaltenen
Volume-Sentinel zu testen. Die Testumgebung nutzt zwei isolierte Container aus
dem gecachten `alpine:3.24`, veröffentlicht keine Ports und entfernt nach der
Verifizierung ausschließlich ihre eigenen Container und das temporäre Volume.

### Ein gestoppter Container startet wieder {#a-container-you-stopped-comes-back}

Diesen Ablauf lernen Betreiber meist als Erstes kennen, und er lässt sich leicht
mit etwas anderem verwechseln. **Ein deklarierter Dienst, der nicht läuft, wird
innerhalb eines Ticks neu gestartet** – bis zu 30 Sekunden nachdem Sie ihn
gestoppt haben, wirkt `docker stop` wie rückgängig gemacht. Der Daemon
protokolliert `Service not running — auto-restarting`.

Das sollten Sie wissen, bevor Sie versuchen, einen Ausfall in der Infrastruktur
zu reproduzieren: `docker stop sample-dev-redis` hält nur bis zum nächsten
Abgleich-Tick an, statt den Dienst dauerhaft unten zu halten. Der eigene
`RestartCount` des Containers bleibt auf `0` – Docker hat ihn nicht neu gestartet –,
während sich `StartedAt` ändert; genau daran unterscheiden Sie dieses Verhalten
von einer Docker-Restart-Policy. Um einen Dienst dauerhaft anzuhalten, stoppen
Sie ihn über `omnitron infra down` (was eine deklarierte Absicht ist und keine
Abweichung, die der Reconciler korrigiert), oder betreiben Sie einen
Wegwerf-Container, den der Daemon nicht verwaltet.

### Wann keine weiteren Versuche mehr erfolgen {#when-it-stops-trying}

Ein fehlgeschlagener Neustart geht in ein exponentielles Backoff über: 30 Sekunden,
die sich bis zu einer Obergrenze von 15 Minuten verdoppeln. Die Wiederherstellung
eines laufenden **unhealthy** Containers nutzt dieselbe Verzögerung und zählt
jeden Neuerstellungsversuch, einschließlich einer erfolgreichen Erstellung, deren
neuer Container noch nicht `healthy` geworden ist. `starting`, ein unbekannter
Health-Zustand und ein erfolgreicher Create-Aufruf gelten nicht als erfolgreiche
Wiederherstellung. Ein laufender Container, der als `healthy` beobachtet wird
(oder keine native Probe deklariert) und bei dem kein erforderliches Setup
fehlgeschlagen ist, setzt die Verzögerung zurück. Das Backoff bleibt im
Diagnoseprotokoll des Daemons sichtbar.

Die Wiederherstellung bei Zustand `unhealthy` setzt alle folgenden Punkte voraus:

- Unterschiedliche abgeschlossene, fehlgeschlagene Docker-Probes für dieselbe
  vollständige Container-ID und dasselbe `StartedAt`; das erneute Lesen eines
  gecachten Ergebnisses zählt nicht als weiterer Fehlschlag.
- Mindestens 60 Sekunden seit der ersten gültigen Beobachtung dieser als
  unhealthy eingestuften Inkarnation, mit einem neuen Fehlschlag zum oder nach
  dem Fristende.
- Eine letzte Probe, die nicht älter als 60 Sekunden ist und weder in der Zukunft
  noch vor dem aktuellen Container-Start liegt. Fehlende oder ungültige native
  Nachweise lassen den Container bestehen und protokollieren, warum die
  Wiederherstellung wartet.
- Eine abgelaufene Wiederholungsverzögerung sowie eine frische native Inspektion
  unmittelbar vor dem Entfernen. Ein erholter, neu gestarteter oder ersetzter
  Container hebt diese Entscheidung auf.

Dockers eigener Zustand `restarting` bleibt dessen nativer Restart-Policy
überlassen. Die automatische Health-Wiederherstellung und die reguläre
Bereitstellung verwenden denselben Mutations-Lock pro Container, und beide laufen
geordnet aus, bevor die Monitoring-Ownership übergeben wird. Nur die exakte
native ID mit passenden Omnitron-Zuweisungs-Labels kann entfernt werden. Die
Ausgabe des Probe-Befehls wird aus `healthCheck` ausgeschlossen; die Metadaten
enthalten lediglich Abschlusszeitpunkt und Exit-Code, sodass über dieses
Diagnosefeld keine Befehlsausgabe nach außen dringen kann.

Bei einer Backend-Übergabe bleiben native Fehlernachweise und
Wiederholungsverzögerungen erhalten. Der Import eines älteren Snapshots startet
ein neues Bestätigungsfenster: Historische Poll-Zähler können keine
eigenständigen Fehlschläge belegen. Ein Rollback auf ein älteres Backend stellt
die Wiederherstellungsrichtlinie jener Version wieder her; die neueren
Sicherheitsgarantien bleiben dabei nicht erhalten.

Um die echten Probe-Zeitstempel von Docker und die abgelaufene Schonfrist zu
überprüfen, führen Sie nach dem Build `node test/runtime/native-health-recovery.mjs dist`
aus `apps/omnitron` heraus aus. Der Test verwendet ein gecachtes `alpine:3.24`-Image
in einem Wegwerf-Container mit 0,25 CPU, 32 MiB Arbeitsspeicher sowie ohne
Netzwerk, Ports oder Volumes. Er beobachtet tatsächliche Fehlschläge und die
Wiederherstellung mindestens 60 Sekunden lang und entfernt anschließend
ausschließlich seinen eigenen Container.

## Janitor für Phantom-Endpunkte {#phantom-endpoint-janitor}

Abgestürzte oder entfernte Apps hinterlassen veraltete
Umgebungsvariablen-Injektionen im State-Store. Der Phantom-Janitor bereinigt
diese:

- Endpunkte, die nur noch von entfernten Apps referenziert werden → als Phantom
  markiert.
- Phantom-Endpunkte, die älter als das Aufbewahrungsfenster sind, werden aus dem
  State-Store entfernt.
- Zugrunde liegende Docker-Container werden nicht entfernt, sofern dies nicht
  explizit angefordert wird (Betreiber möchten Daten möglicherweise aufbewahren).

## Secrets in der Infrastruktur {#secrets-in-infrastructure}

Deklariert über `secrets` pro Dienst:

```json
{
  "secrets": {
    "db_password": { "secret": "production_db_password" },
    "api_key":     { "secret": "search_api_key" }
  },
  "env": {
    "DB_PASS": "${secret:db_password}",
    "API_KEY": "${secret:api_key}"
  }
}
```

Die Zeichenkette vor `:` ist der logische Name, der in Templates verwendet
wird; `{ secret: 'X' }` verweist auf einen Schlüssel im verschlüsselten
Secret-Store des Daemons (`omnitron secret set X ...`). Secrets werden
**zum Zeitpunkt der Injektion** aufgelöst – und niemals auf den Datenträger
geschrieben.

## Health-Checks pro Dienst {#health-checks-per-service}

Ein Health-Check ist ein einzelnes diskriminiertes `{ type, target }`-Paar und
keine Sammlung verschachtelter Probe-Blöcke:

```typescript
interface IServiceHealthCheck {
  type:    'http' | 'tcp' | 'command' | 'jsonrpc';
  target:  string;        // http: URL path · tcp: port name · command: shell cmd · jsonrpc: method
  interval?:    string;   // default '30s'
  timeout?:     string;   // default '10s'
  retries?:     number;   // default 5
  startPeriod?: string;   // grace before first check; default '30s'
  jsonrpc?: {
    port: string;
    method: string;
    path?: string;
    auth?: { user: string; password: string };
    boundedProbe?: boolean;          // opt-in: exec curl budgeted inside Docker timeout
    requireResult?: boolean;         // requires boundedProbe + curl 8.4+ + jq
    probeNetrcFile?: string;         // absolute container path to read-only localhost netrc
    probeNetrcAuth?: 'basic' | 'digest';
  };
}
```

```json
{ "healthCheck": { "type": "command", "target": "pg_isready -U postgres", "interval": "5s", "retries": 10 } }
{ "healthCheck": { "type": "tcp",  "target": "tcp" } }
{ "healthCheck": { "type": "http", "target": "/healthz", "timeout": "10s" } }
```

Es gibt vier Probe-Typen – `http`, `tcp`, `command` und `jsonrpc` (für
JSON-RPC-2.0-Daemons und RPC-Nodes). Das Infrastruktur-Gate nutzt diese, um zu
entscheiden, wann das Start-Gate für abhängige Apps freigegeben wird.

### Begrenzte JSON-RPC-Probes und private Probe-Konten {#bounded-jsonrpc-probes}

JSON-RPC-Health-Checks behalten ihren bestehenden `CMD-SHELL`-Befehl und
`containerSpecHash`, sofern Sie sich nicht für `boundedProbe: true` entscheiden
(ein explizites `docker.healthCheck` hat immer Vorrang). Das Umschalten von
`boundedProbe` ändert den unveränderlichen Docker-Health-Check und erfordert in
beide Richtungen einen geprüften Container-Austausch (`--infrastructure preserve`
lehnt Spezifikationsabweichungen ab):

- **Budgetierte Timeouts & sichere `curl`-Flags:** Erfordert ein äußeres
  Docker-`timeout >= 2ms` (Standard `'10s'`). Omnitron budgetiert die gesamte
  Übertragungszeit auf 80 % des Docker-Timeouts und das Connect-Timeout auf die
  Hälfte davon bis maximal `2s` (mindestens `1ms`; z. B. `10s` → `2s` Connect,
  `8s` `--max-time`) und führt `curl -q -sf --globoff --noproxy '*'` aus (wobei
  `.curlrc`, Proxies und URL-Globbing deaktiviert werden). Ohne `requireResult`
  wird die äußere Shell durch `exec curl ... --output /dev/null` ersetzt.
- **Strikte JSON-RPC-2.0-Validierung (`requireResult: true`):** Erfordert
  `boundedProbe: true`, `curl` 8.4+ und `jq` im Container. Begrenzt die
  Antwortgröße auf `--max-filesize 65536` (64 KiB) und prüft den curl-Exit-Code
  `0`, HTTP `200` sowie ein einzelnes JSON-RPC-2.0-Objekt (`jsonrpc == "2.0"`,
  `id == "health"`, kein `error`-Feld, `has("result")`, `.result != null` –
  `false` und `0` sind gültig – sowie endliche Zahlen). Fehlt `jq`, schlägt die
  Probe fehl; Antworttext und Parse-Fehler werden verworfen, damit keine
  Probe-Ausgaben nach außen gelangen können.
- **Aus dem Vault bereitgestellte Probe-Zugangsdaten (`probeNetrcFile` / `probeNetrcAuth`):**
  Stellen Sie Zugangsdaten mit
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest)
  bereit oder rotieren Sie sie, wodurch `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`
  (`0600` in einem `0700`-Verzeichnis) geschrieben wird. Binden Sie das
  **übergeordnete Verzeichnis** schreibgeschützt (`readonly: true`, niemals ein
  direktes File-Bind, da dies bei atomaren Rotationen die alte Inode fixiert) in
  `docker.volumes` ein, setzen Sie anschließend
  `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true`, und lassen Sie
  Inline-`auth` weg. Daemons mit Cookie-Authentifizierung erfordern ein
  benutzerdefiniertes `command` oder `docker.healthCheck`.

## API-Gateway-Integration {#api-gateway-integration}

Wenn `gateway` konfiguriert ist (Preset oder benutzerdefiniert), erzeugt
Omnitron eine OpenResty-Konfiguration aus Ihrem `configDir` sowie automatisch
generierten Upstream-Maps. Dafür sorgt `gateway-generator.ts`.

```mermaid
flowchart LR
  Apps[Per-app HTTP ports]
  Apps --> Upstream[Generated upstream map]
  ConfigDir[Operator-written nginx config<br/>references upstreams by name]
  Upstream --> Mount[Mount into OpenResty container]
  ConfigDir --> Mount
  Mount --> Gateway[OpenResty / Lua]
  Gateway --> Browser
```

Das bedeutet, dass Ihr App-Prozess auf einen anderen Port wechseln kann, ohne
dass sich die vom Betreiber geschriebene nginx-Konfiguration ändert – die
generierte Upstream-Map verweist immer auf das aktuelle Ziel. Setzen Sie
`GATEWAY_UPSTREAM_TRANSPORT=unix`, wenn Sie an lokale Unix-Domain-Sockets
weiterleiten; Omnitron öffnet bedingte Host-TCP-Firewallregeln nur dann, wenn
TCP-Upstreams diese erfordern.

## Host-verwalteter öffentlicher Ingress {#host-owned-public-ingress}

Auf mandantenfähigen Linux-Produktionshosts verwaltet `OmnitronInfra` einen einzelnen öffentlichen OpenResty-Container unabhängig von Anwendungs-Stacks und Daemon-Neustarts. Er trägt dedizierte `omnitron.host-ingress.*`-Labels und lässt bewusst `omnitron.managed` sowie Projekt- und Stack-Labels weg, sodass er beim Stack-Abbau oder einem regulären `infra down` niemals ausgewählt wird. Zustand und private unveränderliche Zertifikats-Snapshots liegen in `~/.omnitron/host-ingress` (mit restriktiven Berechtigungen sichern); die Veröffentlichung verwendet `--pull never` gegen ein per `@sha256:...`-Digest fixiertes Image, eine Linux-`flock`-Sperre sowie begrenzte Container-Limits (`1` Worker, `1` CPU, `256 MiB` RAM, `64` PIDs, `64 MiB` tmpfs).

Konfigurieren Sie den Host einmalig (die Einstellungen sind nach der Konfiguration unveränderlich; der Control-Listener bindet ausschließlich an `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` gibt `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` und `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` oder `{ "mode": "direct", "trustedCidrs": [] }`) an. Unbekannte HTTP-Hosts und unbekannte TLS-SNI-Namen werden abgewiesen.

Anwendungen veröffentlichen Routen über Compare-and-Swap-Generationen, die durch das vollständige Eigentümer-Tupel `(project, stack, app)` geschlüsselt sind (`expectedGeneration: null` nur bei der ersten Veröffentlichung; Upstreams sind auf die Literale `127.0.0.1` oder `::1` beschränkt; `maxBodyBytes` ist standardmäßig auf `16 MiB` innerhalb der Grenzen `1–128 MiB` festgelegt):

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron --json infra ingress status` | Schreibgeschützter Status: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Schreibgeschützte Zulassungsprüfung (Eigentümerschaft, reservierte Ports, Schema, Übereinstimmung von Zertifikat-SAN und Schlüssel; meldet `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Unveränderliches Staging + echtes `nginx -t`, ohne `current` zu verändern (`nativeConfigValidated: true`, gibt `ownerRevision` zurück) |
| `omnitron --json infra ingress apply <manifest>` | Atomare Symlink-Veröffentlichung + Loopback-Generationsbestätigung (unterstützt `preparedOwnerRevision` und das initiale Legacy-`takeover`) |
| `omnitron --json infra ingress remove <manifest>` | Entfernt einen `(project, stack, app)`-Eigentümer und lässt andere Mandanten unberührt |
| `omnitron --json infra ingress restore <manifest>` | Setzt einen Eigentümer auf `fromGeneration` zurück, abgesichert durch `expectedGeneration` + `expectedOwnerRevision`, ohne andere Mandanten zu beeinträchtigen |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Macht die initiale Übergabe des Legacy-Origins mit Sequenz 1 rückgängig, bevor ein zweiter Mandant beitritt |
| `omnitron --json infra ingress recover` | Schließt ein unterbrochenes Veröffentlichungs- oder Takeover-Journal nach einem Absturz ab oder macht es rückgängig |

Um einen Mandanten während eines Deployments in den Wartungsmodus zu versetzen, ohne andere Mandanten zu stören, behalten Sie dessen Domains, TLS und `reservedPorts` bei und ersetzen seine Locations durch `[{ "path": "/", "deny": 503 }]` (liefert `503`, `Retry-After: 60`, `Cache-Control: no-store`). Für die initiale Migration von einem anwendungseigenen Host-Network-Origin geben Sie beim ersten `validate`/`apply` einen `takeover`-Deskriptor (`containerId`, `containerName`, `expectedLabels` und eine angeheftete Leaf-DER-`certificateSha256`-Probe) an; `stack start --infrastructure preserve --dry-run` verfolgt den verifizierten Vorgänger unter `retainedIngress`. Ein vollständiges `stack stop` kann das ursprüngliche Projekt nun endgültig entfernen, nachdem seine Routen zurückgezogen wurden, wobei die spätere bedienende Generation, der aktive Host-Proxy und die abgelöste Vorgängeridentität verifiziert und eine automatische Neuerstellung während eines unvollständigen Stopps blockiert werden. Siehe [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/HOST-INGRESS.md).

## Storage-Roots und Batch-Reservierungen {#storage-roots-and-batch-reservations}

Langlaufende Jobs, die lokale Volumes oder MinIO-Object-Storage vergrößern, können Kapazitäten über Controller-verwaltete SQLite-Reservierungen koordinieren, statt um freien Speicherplatz zu konkurrieren. Speichern Sie die instanzlokalen Dateisystemidentitäten (`device` + `inode`) für VM-Images, Backing-Storage und Scratch-Verzeichnisse mit `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` (Initialwerte können über `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` und `OMNITRON_STORAGE_SCRATCH_ROOT` vorgegeben werden; sie werden unter `SavedDaemonConfig.storageRoots` persistiert und niemals in den RPC-Daemon-Einstellungen offengelegt).

Zwei öffentliche Subpaths stellen die gemeinsamen Zulassungs- und Budget-Hilfsfunktionen bereit:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`) — reserviert das Spitzenwachstum über gemeinsam genutzte Geräte, Per-Mount-Limits und VM-/Backing-/Scratch-Roots (unter Berücksichtigung von `2x`-Wachstum bei `minio-data`), übermittelt jeden Batch auf Basis einer aktuellen Beobachtung (`OmnitronInfra.observeStorage`, `reserveStorage`, `submitStorage`, `settleStorage`) und bewahrt offene Tickets über Controller-Neustarts hinweg auf. Nach einer verlorenen Antwort gleichen Sie über `OmnitronInfra.storageStatus` ab, bevor Sie erneut abrechnen oder übermitteln.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`, `minioHeadroom`, `storageMargin`) — berechnet die Reserve pro Dateisystem (1/64 der Kapazität, begrenzt auf 1–8 GiB) sowie den MinIO-Schreibpuffer (1 % Untergrenze plus 1 GiB für Teile unbekannter Größe oder `2x` für Teile bekannter Größe). In der Console lesen **Container → Speicherplatz prüfen** und `omnitron doctor --volumes-only` dieselben Reserven aus.

## Beibehaltene Infrastruktur-Bindings {#retained-infrastructure-bindings}

Bei der Migration eines Stacks weg von älterer host-verwalteter Infrastruktur (`postgres`, `minio`, `nominatim`) läuft `OmnitronRetainedBindings` (`omnitron retained-bindings`) über den lokalen Unix-Socket als explizites Custodian-Protokoll mit bilateraler Ed25519- + X25519-ECDH-ES/A256GCM-Versiegelung:

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron retained-bindings identity` | Gibt die öffentliche Schlüsselidentität des Custodians für die bilaterale Versiegelung aus |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Genehmigt ein geprüftes Legacy-Binding-Ticket anhand seines exakten Deklarations-Digests |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Versiegelt eine genehmigte Binding-Kapsel oder wendet sie auf eine neue Ausgabedatei an |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Widerruft ein zuvor genehmigtes Binding-Ticket |

## CLI-Oberfläche {#cli-surface}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron infra up` | Gesamte Infrastruktur bereitstellen |
| `omnitron infra down` | Eigene Standalone-Container anhand ihrer beobachteten Docker-IDs stoppen und entfernen. Ihre Volumes bleiben erhalten. Das veraltete Flag `--volumes` gibt einen Fehler zurück. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Lokales Host-Inventar oder die beobachteten Container und das Setup des ausgewählten Stacks |
| `omnitron infra logs [service] [-f] [-n N]` | Container-Logs fortlaufend verfolgen |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Die PostgreSQL-Shell des lokalen Stacks öffnen oder SQL einmalig ausführen. Der Befehl gibt den Exit-Status des Clients zurück. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Die Redis-Shell des lokalen Stacks öffnen oder einen Redis-Befehl in der ausgewählten Datenbank ausführen. |
| `omnitron infra migrate [app] [--dry-run]` | Migrationsskripte von Workspace-Paketen in Abhängigkeitsreihenfolge auflösen und ausführen. Verwenden Sie `--dry-run`, um die Pakete zu inspizieren. |
| `omnitron infra reset --yes` | Eigene Standalone-Container neu erstellen und ihre vorhandenen Volumes wiederverwenden. |

Wenn mehrere Stacks denselben Service auf einem Host betreiben, wählen Sie den zugehörigen Stack explizit aus. Die CLI gleicht die Projekt- und Stack-Labels ab und öffnet den inspizierten Container anhand seiner ID. Eine fehlende zugeordnete Anwendungsdatenbank beendet den Befehl mit einem Fehler. Für einen Remote-Stack öffnen Sie ein Terminal auf dessen Node und führen den Befehl dort aus.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Vollständige Referenz: [CLI / Infrastruktur](./cli.md#infrastructure).

## Fehlerbilder {#failure-modes}

| Symptom | Ursache | Behebung |
| ------- | ------- | -------- |
| App hängt bei „waiting for infrastructure“ | Kritischer Service ist fehlerhaft (`unhealthy`) oder läuft in ein Timeout | Mit `omnitron infra status` prüfen; `startupTimeout` erhöhen |
| `omnitron infra up` meldet eine Port-Kollision | Zwei Stacks konkurrieren um denselben Port | `portOffsets` in den Stack-Einstellungen verwenden |
| Reconciler erstellt einen Container immer wieder neu | Image wurde geändert, aber Cache ist veraltet | `docker pull` oder `omnitron infra reset` ausführen |
| Phantom-Umgebungsvariablen in der App | Alte Service-Deklaration wurde nicht bereinigt | Der Phantom-Janitor übernimmt dies automatisch; nach dem Aufbewahrungsfenster erneut ausführen |
| Health-Check erfolgreich, aber App kann keine Verbindung herstellen | Netzwerk-Firewall oder falsches Docker-Netzwerk | Prüfen, ob der Container im richtigen Netzwerk ist; `omnitron infra logs <service>` prüfen |

## Anti-Patterns {#anti-patterns}

- **Hardcoding von `DATABASE_URL` im App-Code.** Der eigentliche Zweck des Subsystems besteht darin, sie zu injizieren. Lesen Sie `process.env.DATABASE_URL` aus.
- **Weglassen von `critical: true` bei essenziellen Services.** Ohne diese Option startet die App, bevor die Datenbank bereit ist, und stürzt hart ab. Der Standardwert ist `true`; belassen Sie ihn dabei.
- **Gemeinsame Nutzung einer `redis`-Instanz zwischen Dev und Staging ohne DB-Offsets.** Keyspaces kollidieren. Verwenden Sie `portOffsets` und `redisDbOffset`.
- **Verwenden eines Container-Resets zum Leeren einer Datenbank.** Ein Reset behält benannte Volumes bei. Nutzen Sie das geprüfte Wartungsverfahren der jeweiligen Datenbank, um deren Inhalt zu ändern.
- **Einbetten von Secrets als Literale in Env-Templates.** Verwenden Sie das `${secret:X}`-Template; der Daemon entschlüsselt sie zum Zeitpunkt der Injektion.
- **Umgehen des Resolvers durch manuelles Schreiben von Docker-Compose-Dateien.** Abweichungen von `omnitron.config.ts` führen zu Reconciler-Thrashing.

## Bereitschaft vor der Bereitstellung {#readiness-before-provisioning}

Verwenden Sie `omnitron stack diagnose <project> <stack>` oder **Stacks → Diagnose**, bevor Sie eine Umgebung starten. Dies ist eine Beobachtung und keine Dry-Run-Ausführung von Anwendungs-Hooks. Dabei wird der lokale Infrastrukturplan mit demselben Resolver wie bei der Bereitstellung aufgelöst, ohne Ports zu reservieren oder einen neuen Eigentümer zu registrieren.

Automatisch abgeleitete Datenbank- und Bucket-Anforderungen bleiben auch bei expliziten Port- oder Zugangsdaten-Überschreibungen erhalten. Widersprüchliche Deklarationen für denselben Container weisen den Plan ab, statt stillschweigend die Spezifikation der ersten Anwendung zu wählen. Ein ungültiges Service-Preset lässt die Auflösung fehlschlagen, anstatt auf einen anderen Legacy-Plan zurückzufallen. Siehe [Console-Bereitschaftsberichte](./console.md#stacks) für Details zur Abdeckung und [CLI-Exit-Codes](./cli.md#stack-management) für die Automatisierung.

## Siehe auch {#see-also}

- [Konfiguration](./configuration.md) — wo `infrastructure: { ... }` definiert ist
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Services-Referenz](./services-reference.md) — `OmnitronInfra`-Methoden
- [Architektur](./architecture.md#infrastructure-subsystem) — wo sich dies einfügt
