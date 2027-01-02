---
sidebar_position: 8
id: "de/omnitron/infrastructure"
slug: "/de/docs/omnitron/infrastructure"
title: "Infrastruktur"
description: "Deklarative Bereitstellung von Postgres-, Redis-, S3- und benutzerdefinierten Containern."
locale: "de"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "541cad14af49de83"
---

# Infrastruktur {#infrastructure}

Omnitron behandelt Infrastruktur als **deklarative Abhängigkeiten Ihrer
Apps**. Eine App deklariert, was sie benötigt (eine Postgres-Datenbank,
eine Redis-Instanz, einen benutzerdefinierten Blockchain-Daemon oder beliebig andere Dienste). Der
besitzende Stack stellt fehlende Services bereit, löst Verbindungsparameter auf und
injiziert sie beim App-Start. Eine Node-Allokation oder ein extern verwalteter Stack verwendet
explizite Verbindungseinstellungen, ohne eine weitere Kopie dieser Services bereitzustellen.

Verwenden Sie den [Topologie-Arbeitsbereich](./topology.md), um Platzierungen und Bindungen zu prüfen.
Node-übergreifende Reparatur, ressourcenbewusste Platzierung und Datenwiederherstellung folgen dem
[Control-Plane-Design](./resilient-control-plane.md); das bloße Bereitstellen eines Containers
implementiert diese Garantien nicht.

Verifiziert gegen `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — Orchestrator-Service
- `service-resolver.ts` — wählt den passenden Provider pro Stack
- `container-runtime.ts` — Docker-Provider
- `stack-infra-manager.ts` — Lifecycle pro Stack
- `server-registry.ts` — Registry für Bare-Metal-Verbindungen
- `config-normalizer.ts` — Schema-Validierung
- `host-ingress.service.ts` — gemeinsamer Host-Ingress-Lifecycle
- `host-ingress-config.ts` — Host-Gateway-Konfiguration
- `infrastructure-gate.ts` — Readiness-Barriere (blockiert den App-Start, bis Abhängigkeiten healthy sind)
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

Die Ökosystem-Ebene besagt: „Wir betreiben Postgres auf Port 5432 mit diesen
Datenbanken“; die App-Ebene besagt: „Ich benötige Zugriff auf die Datenbank `main`
mit diesen Umgebungsvariablen“. Der Resolver verdrahtet beide
miteinander.

## Infrastruktur-Eigentümerschaft {#infrastructure-ownership}

Die Abhängigkeits-Erkennung beantwortet, was eine Anwendung benötigt. Sie erteilt jedoch nicht jedem
Node die Berechtigung, diese Abhängigkeit bereitzustellen oder deren Migrationen auszuführen. Das Feld
`infrastructureOwnership` eines Stacks deklariert diese Zuständigkeit:

| Modus | Zuständigkeit |
| ----- | ------------- |
| `stack` (Standard) | Der Stack führt erkannte Anforderungen mit Infrastruktur-Deklarationen zusammen, stellt Services bereit und übernimmt deren Migrationen |
| `controller` | Eine generierte lokale Node-Allokation startet Anwendungen mit vom Controller bereitgestellten Verbindungseinstellungen; ihr `managedOrigin` identifiziert das Quellprojekt bzw. den Quell-Stack |
| `external` | Der Stack startet Anwendungen gegen explizit konfigurierte bestehende Services; ein externer Betreiber ist für Provisioning und Migrationen zuständig |

Generierte Allokationen enthalten beide Felder gemeinsam:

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

Der Controller bleibt für die Infrastruktur des Quell-Stacks verantwortlich. Ein Neustart
seiner Node-Allokation darf Anwendungsanforderungen nicht als neue
`sample/deployed`-Container neu interpretieren, Standard-Datenbank-/Redis-Endpunkte einsetzen oder
Migrationen erneut ausführen. Die generierte Allokation behält die aufgelöste Anwendungskonfiguration
und ihre explizite Quellbindung bei. Dies regelt die Provisioning- und Migrationsphasen von Omnitron;
anwendungseigene Startup-Hooks folgen weiterhin der eigenen Konfiguration der Anwendung
und müssen dieselbe Eigentümerschafts-Policy einhalten.

Nicht-besitzende Modi gelten nur für lokale Anwendungsallokationen, nicht für den
Remote-/Cluster-Stack des Controllers. Sie lehnen Infrastruktur-Deklarationen auf Stack-Ebene sowie
`serviceOverrides` ab und ignorieren Ökosystem-Defaults anderer Stacks;
geben Sie Anwendungsverbindungen explizit an. Ein besitzender
Stack kann dennoch externe Überschreibungen pro Service verwenden, wenn nur einige Abhängigkeiten
extern sind. Die Eigentümerschafts-Diagnose unterscheidet diese Fälle von einem nicht verfügbaren
Docker-Daemon. Die externe Readiness bleibt **unbekannt**, bis Endpunkt-Erreichbarkeit,
Zugangsdaten und Schema durch geeignete Prüfungen verifiziert sind; das Überspringen des Provisionings
ist kein Beweis dafür, dass eine Datenbank bereit ist.

Eine Aktualisierung der Eigentümerschaft kann veraltete In-Process-Monitore freigeben, wenn ein Stack
nicht-besitzend wird. Sie stoppt oder entfernt keine Container, verändert keine Volumes und führt keine Migrationen aus.
Eine Legacy-Allokation mit `managedOrigin`, aber ohne expliziten Eigentümerschafts-Modus schlägt
Fail-Closed fehl, bis sie migriert wird. Eine ältere, nicht gebundene generierte Konfiguration lässt sich nicht anhand
ihres Namens identifizieren; sie benötigt eine auditierte Quellbindung und eine kompatible Runtime. Der neue
Generator korrigiert laufende Nodes nicht rückwirkend.

Ein Wartungsstopp mit `--keep-infrastructure` behält zudem eine dauerhafte
Aufbewahrungs-Policy (Preservation Policy) bei. Der geprüfte Preservation-Start prüft bestehende native
Ressourcen erneut, ohne Setup und Migrationen bereitzustellen oder erneut auszuführen. Einfache Starts
und Autostart können diese Policy nicht umgehen. Folgen Sie dem [Preservation-Start-Review](./cli.md#restart-with-preserved-infrastructure),
wenn Sie das beibehaltene Release wieder aufnehmen; wählen Sie eine separat geprüfte Reconciliation
nur dann, wenn diese Änderungen beabsichtigt sind.

## Readiness umfasst das erforderliche Service-Setup {#readiness-includes-required-service-setup}

Ein laufender Container, ein erfolgreicher nativer Health-Probe und ein abgeschlossenes Service-Setup
sind getrennte Sachverhalte. Omnitron speichert alle drei. Ein Preset mit `postProvision` muss
erfolgreich abgeschlossen werden, bevor die Infrastruktur als bereit gilt. Die Erstellung von PostgreSQL-Datenbanken
und erforderlichen Erweiterungen sowie die Erstellung von MinIO-Buckets mit deaktiviertem anonymen Zugriff
sind zwingende Setup-Schritte. Ein Teilerfolg erlaubt es dem Stack nicht, den Status
`ready` zu melden; die Diagnose identifiziert die fehlgeschlagene Deklaration.

Verwenden Sie `omnitron infra status --stack <project>/<stack>` oder `omnitron stack status
<project> <stack>`, um den Setup-Status und die Ursache anzuzeigen. Die Console zeigt dieselben Nachweise
unter Containers und Stack-Infrastruktur an. Die Docker-Health-Spalte bleibt das native
Probe-Ergebnis; sie kann `healthy` anzeigen, während daneben ein Setup fehlgeschlagen ist. `pending` bedeutet, dass das Setup noch
nicht abgeschlossen ist, `ready` bestätigt den Abschluss für die beobachtete Container-Generation
und `failed` enthält den Grund. Eine fehlende Setup-Beobachtung ist **nicht verifiziert**;
ein älterer Daemon oder eine rein native Auflistung kann den Erfolg des Setups nicht beweisen. Wenn der
lokale Daemon nicht verfügbar ist, kennzeichnet der unbeschränkte Befehl `infra status` rein native Daten entsprechend.

Ohne `--stack` deckt das Inventar diese Maschine ab. Mit `--stack example/dev`
löst der Controller das öffentliche Projekt und den Stack auf und wählt anschließend lokale Container
anhand ihrer registrierten Eigentümerschafts-Labels aus. Bei einem Remote- oder Cluster-Stack stammt die Antwort
von seinen Nodes. Ein Node, der null Services meldet, wird getrennt von einem Node ausgewiesen,
der sein Inventar gar nicht gemeldet hat. Eine unvollständige Abdeckung pro Node liefert
einen Exit-Code ungleich null und behält die Zeilen der antwortenden Nodes bei. Kann der Controller
den angeforderten Stack nicht auflösen, meldet der Befehl den Fehler.

Ein fehlgeschlagenes Setup wird mit begrenztem Backoff wiederholt, solange der native Health-Status dies zulässt. Dies
startet einen ansonsten gesunden Container nicht neu. Eine neue Container-Identität, eine neue Startzeit
oder geänderte Setup-Deklarationen machen die vorherige Bestätigung ungültig. Ein Backend-Handoff
bewahrt Beobachtungen; natives Polling kann ein fehlgeschlagenes Setup nicht löschen. Ein
älteres Backend erzwingt diese neuen Setup-Diagnosen nach einem Rollback nicht.

Benutzerdefinierte Preset-Hooks müssen idempotent sein und bei jedem Fehler eines erforderlichen Schritts eine Exception werfen.
PostgreSQL-Erweiterungen müssen im ausgewählten Image vorhanden sein. Wiederholungen des MinIO-Setups stellen
`anonymous=none` selbst für einen Bucket wieder her, der durch eine ältere Konfiguration erstellt wurde. Setup-Fehler
verwenden Titan-Diagnosen und schwärzen bekannte Service-Zugangsdaten, bevor der Text gekürzt wird.
Ein Infrastruktur-Readiness-Ergebnis bescheinigt keine Anwendungsschema-Migrationen,
externen Services oder die End-to-End-Anwendungsgesundheit; dafür gibt es separate Prüfungen.

Der native Regressionstest `node test/runtime/preset-readiness.mjs dist` (aus
`apps/omnitron` nach dem Build) erfordert zwischengespeicherte PostgreSQL- und MinIO-Preset-Images.
Er erstellt ausschließlich private Container ohne Netzwerk oder veröffentlichte Ports, mit begrenzter
CPU/Arbeitsspeicher und arbeitsspeicherbasierten Daten und entfernt genau diese Container anschließend wieder.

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

- **Preset-Kurzform** — `{ preset: 'postgres', config?: {...} }`. Die
  Preset-Registry expandiert dies zu einem vollständigen `IServiceRequirement`.
- **Vollständige Anforderung** — direktes `IServiceRequirement`-Objekt für
  benutzerdefinierte Services.

### Integrierte Presets {#built-in-presets}

| Preset | Typ | Standard-Ports | Hinweise |
| ------ | --- | -------------- | -------- |
| `postgres` | Datenbank | `5432` | Konfigurierbare Erweiterungen, Datenbanken, Version |
| `redis` | Cache | `6379` | Konfigurierbare Maxmemory-Policy |
| `minio` | Storage | `9000` (API), `9001` (Console) | Buckets, Kontingent, öffentlich/privat |
| `openresty` | Gateway | `8080` | Bindet `configDir` ein, Lua mit Hot-Reload |
| `tor` | Daemon | konfigurierbar | Unterstützung für Hidden Services |

Presets sind versioniert: Eine Erhöhung der Omnitron-Version kann
Preset-Standardwerte ändern, aber jedes Projekt fixiert seine eigene Ökosystem-Konfiguration.

### Legacy-Format {#legacy-shape}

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

Funktioniert aus Gründen der Abwärtskompatibilität weiterhin, jedoch ist die vereinheitlichte
`services: { ... }`-Map künftig die kanonische Form.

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

Der Resolver führt dies mit der Deklaration auf Ökosystem-Ebene zusammen
und erzeugt die Env-Injektion pro App.

### Kurzschreibweisen (Booleans) {#shorthand-booleans}

| Deklaration | Wirkung |
| ----------- | ------- |
| `"database": true` | Erstellt automatisch eine Datenbank für diese App im gemeinsamen Postgres; injiziert `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Dialekt-Hinweis (die Preset-Architektur unterstützt Alternativen; heute wird nur `postgres` integriert ausgeliefert) |
| `"redis": true` | Weist automatisch einen Redis-DB-Index im gemeinsamen Redis-Container zu; injiziert `REDIS_URL` |
| `"s3": true` | Standard-Bucket auf dem gemeinsamen MinIO (gebaut aus dem mitgelieferten MinIO-Dockerfile, sofern nicht über `image` / `docker.image` fixiert) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Benannter Bucket mit Kontingent |

`database.dedicated` und `redis.dedicated` existieren aus Gründen der Zukunftskompatibilität auf dem TypeScript-Interface, werden aber vom Resolver **nicht ausgewertet** — jede App in einem Stack teilt sich einen PostgreSQL-Container (getrennte Datenbanken) und einen Redis-Container (getrennte DB-Indizes). Verwenden Sie einen separaten Stack oder einen expliziten `serviceOverrides.external`-Host, wenn eine App einen isolierten Server benötigt.

### Benutzerdefinierte Infrastruktur {#custom-infrastructure}

Für Apps, die Infrastruktur über die Presets hinaus benötigen, deklarieren Sie ein
vollständiges `IServiceRequirement` unter `infrastructure: { <name>: {...} }`.

## `IServiceRequirement` — das universelle Format {#iservicerequirement--the-universal-shape}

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
| `${secret:<name>}` | Entschlüsselter Secret-Wert zur Runtime |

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

Die App erhält beim Start ein wörtliches `SEARCH_URL=http://localhost:9200` und
`SEARCH_API_KEY=<decrypted value>`.

### Netzwerkmodi {#network-modes}

Mit `networkMode` kann eine Deklaration je nach Umgebung unterschiedlich
bereitstellen:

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

Setzen Sie `networkMode` auf Stack-Ebene oder über eine Umgebungsvariable; der
Resolver wählt die passende Variante aus.

## Provisioning-Ablauf {#provisioning-flow}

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

Das **Infrastruktur-Gate** (`infrastructure-gate.ts`) blockiert den App-Start,
bis jeder Service mit `critical: true` healthy ist. Nicht-kritische
Services erfolgen nach dem Best-Effort-Prinzip.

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

Format von `IServiceOverride`:

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — Provisioning deaktivieren, auf einen
  bestehenden Server verweisen.
- `docker: { ... }` — die Docker-Konfiguration überschreiben.
- `bareMetal: { ... }` — die Bare-Metal-Konfiguration überschreiben.
- `startupTimeout?: number` — Frist für Startup-Readiness überschreiben (ms).
- `disabled: true` — diesen Service für diesen Stack vollständig überspringen.

Überschreibungen können mithilfe von `<appName>/<serviceName>`-Schlüsseln auch
App-bezogen festgelegt werden:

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
4. Fragt den Docker-Healthcheck wiederholt ab, bis der Zustand gesund ist (oder `startupTimeout` erreicht wird).
5. Meldet `ContainerState` an den Resolver.

Der Container-Lebenszyklus wird abgeglichen – der Provider überprüft
regelmäßig, ob die deklarierten Services mit den laufenden Containern übereinstimmen. Abgewichene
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

Beachten Sie, dass `volumes` eine **Map** (`name → path | spec`) und kein Array ist,
und dass die Container-Umgebungsvariablen unter `environment` (nicht `env`) angegeben werden. Es gibt kein
Feld `privileged` / `capabilities`.

### Container-Ressourcenlimits {#container-resource-limits}

`docker.resources` gilt für Service-Container und Docker-Anwendungen über
denselben Allocator:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Speichergrößen verwenden die Binäreinheiten von Docker. Ein positives RAM-Limit oder eine Reservierung
muss mindestens 6 MiB betragen; eine Reservierung darf ein hartes Limit ungleich null nicht überschreiten. Die
Reservierung ist ein weicher Zielwert, keine harte Obergrenze. Ein Speicher- oder CPU-Wert von null hebt das jeweilige
Limit auf; es konfiguriert keinen Swap. CPU-Werte müssen endlich, nicht negativ und
exakt in Nano-CPUs darstellbar sein. Eine Shared-Memory-Größe von null wählt den
Docker-Standard. Ein Top-Level-`docker.shmSize` überschreibt, sofern vorhanden,
`docker.resources.shmSize`.

Die Validierung erfolgt vor dem Erstellen von Netzwerken, Volumes oder Containern. Nach der Erstellung
prüft Omnitron die tatsächliche Docker-`HostConfig`, einschließlich CPU-Quota-Überschreibungen;
ein Desired-Spec-Label allein ist kein Beleg dafür, dass die Limits durchgesetzt werden. Dieselbe
Beobachtung fließt in die Infrastruktur-Abstimmung (Reconciliation) und die Übernahme bei einem Handoff ein.

**Bestehende Deployments:** Frühere Versionen konnten Ressourcendeklarationen beibehalten,
ohne sie an Docker weiterzugeben. Die Abstimmung meldet diese Container nun als
neu zu erstellen, einschließlich zustandsbehafteter (stateful) Services. Prüfen Sie den Plan, benannte
Volumes, Image-Pins und tatsächliche Limits vor einem Wartungsfenster. Ein Backend-
Handoff muss nicht übereinstimmende Infrastruktur ablehnen, statt sie stillschweigend zu akzeptieren;
Ersatz-Container-IDs sind zu erwarten, wenn eine Neuerstellung erforderlich ist. Bestehende
benannte Volumes werden wiederverwendet, aber der Austausch des Containers unterbricht den Service.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Benannte Volumes werden bei Bedarf erstellt und überdauern
Container-Neustarts. Bind-Mounts lesen direkt und unverändert von Host-Pfaden.

## Bare-Metal-Provider {#bare-metal-provider}

Deklarieren Sie für `prod`-Stacks (oder überall dort, wo Sie kein Docker möchten)
Bare-Metal-Provisioning-Hinweise. Diese teilen Omnitron mit, wie
der Service auf dem Zielhost installiert, lokalisiert und validiert wird:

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

Für einen externen Host, den Sie nicht selbst verwalten, sollten Sie ein Stack-
`serviceOverride` mit `external: { host, ports }` (siehe unten) bevorzugen –
das deaktiviert das Provisioning und stellt lediglich die Verbindung her.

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

Es gibt hier keine Service-Discovery-Schicht (keinen `consul`- / `k8s`-
Provider) – die Bare-Metal-Konfiguration beschreibt Installation + Layout auf der Festplatte.
Aktive externe Endpunkte werden über `serviceOverrides.external` angebunden.

### Host-Pakete verfolgen {#tracking-host-packages}

Deklarieren Sie Host-Abhängigkeiten unter der Bare-Metal-Variante, die sie nutzt. Ein Service, der beispielsweise einen System-Tor-Proxy verwendet, kann das stabile Release für die Host-Distribution verfolgen.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Das optionale HTTPS-Repository wählt seinen Binärkanal `<VERSION_CODENAME>/main`. Konfigurieren Sie es auf dem Node mit einem bereichsbezogenen `Signed-By`-Schlüssel. Ohne Repository wählt die APT-Policy des Hosts den Kandidaten aus. Eine systemd-Abhängigkeit wie `Requires=tor@default.service` legt die Startreihenfolge der Services fest und enthält keine Einschränkung der Paketversion.

`omnitron infra inspect <project>/<stack>` liest lokale Paketindizes und meldet installierte und verfügbare Kandidatenversionen, Paket-Holds sowie Quellenabweichungen. Administratoren können dieselben Nachweise unter **Stacks → Diagnose → Inspect hosts** in der Console einsehen. Das Stack-Provisioning aktualisiert Paketlisten in einem unprivilegierten, privaten `0700`-APT-Statusverzeichnis, bevor Versionen aufgelöst werden. Die Vorschau listet alle neuen transitiven Abhängigkeiten auf. Beim Provisioning wird die Auswahl erneut geprüft; Entfernungen, Downgrades, Änderungen an anderen installierten Paketen oder eine veränderte Abhängigkeitsmenge werden abgelehnt. Paket-Maintainer-Skripte können Services neu starten – prüfen Sie ein Live-Upgrade daher in einem Wartungsfenster. Paketprüfungen laufen bei Inspektion und Provisioning. Konfigurieren Sie eine geplante Patch-Wartung auf dem Host, wenn Sie Aktualisierungen zwischen Deployments benötigen.

Für Bare-Metal-Services, die als verifizierte Archive statt als Distributionspakete ausgeliefert werden, deklarieren Sie `binaryRelease` (`name`, `version`, `executables` sowie pro Architektur `archives[arch]` mit `url`, `sha256` und optional `directory`). Das Provisioning verifiziert den Archiv-Digest und entpackt ausführbare Dateien mithilfe des Python-3.9+-Verifiers des Hosts unter `/opt/omnitron/binaries/<name>/<version>`.

Das Docker-Preset `tor` besitzt einen eigenen Paket-Lebenszyklus. Sein Alpine-3.24-Entrypoint löst Tor beim Start aus dem stabilen Zweig auf – auch dann, wenn im Container bereits ein Paket installiert ist. Laufende Prozesse behalten ihre aktuellen Binärdateien bis zu einem Neustart. Inspizieren Sie den System-Proxy und das Onion-Gateway unabhängig voneinander.

## Container-Status {#container-state}

Der `OmnitronInfra`-RPC-Service stellt Folgendes bereit:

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

`omnitron infra status` / `omnitron infra ps` geben diese Daten aus.

Der Health-Status ist nur dann eine aktuelle Docker-Probe, solange der Container `running` ist. Ein gestoppter,
pausierter oder neu startender Container meldet seinen Lebenszyklusstatus und `health: none`;
eine von Docker aus dem vorherigen Lauf gespeicherte Probe wird nicht als aktuelles Ergebnis wiederverwendet.
`startedAt` und `healthCheck` (`{ completedAt, exitCode }`) werden auf
`IStackInfraStatus['services'][name]` nur dann befüllt, wenn der Container `running` ist,
`exitCode` ein sicherer Integer ist und ein Vergleich mit Nanosekunden-Präzision bestätigt,
dass `completedAt >= startedAt` gilt – Probes aus einer früheren Container-Inkarnation werden
selbst innerhalb derselben Millisekunde verworfen. `healthCheck` sind Diagnose-Metadaten
für die zuletzt abgeschlossene native Probe (unterschieden vom aggregierten `health`-Wert, und sie
können sich über Abfragen hinweg wiederholen, solange keine neuere Probe abgeschlossen wurde). Die Preservation-
Admission und `doctor` (`infra.health-probe`) erzwingen frische native Probes:
Der aggregierte `healthy`-String von Docker reicht nicht mehr aus, wenn die letzte abgeschlossene
Probe für das aktuelle `(containerId, startedAt)` fehlt, veraltet ist (standardmäßig älter als
60 Sekunden oder `interval + timeout`) oder fehlgeschlagen ist (`exitCode !== 0` oder
`failingStreak > 0`); der Preservation-Preflight meldet `probe-pending`, wenn eine veraltete
oder fehlgeschlagene Probe auf einer ansonsten gesunden, unveränderten Container-Generation liegt
(sodass die Post-Start-Abnahme innerhalb ihrer Beobachtungsfrist warten kann), und
blockiert mit `probe-unverified`, wenn kein Probe-Nachweis erbracht werden kann.
Exit-Fehler, OOM-Kills und deren Gründe bleiben in `error` verfügbar. Derselbe
Messwert speist CLI, Console (**Not ready**) und die Topologie.

Nach einem Neustart des lokalen Docker-Daemons werden beibehaltene `always`-/`unless-stopped`-Container,
die mit Exit-Code `255` beendet wurden, automatisch wiederhergestellt, wenn ein Geschwister-Container
innerhalb von zwei Minuten neu gestartet wurde. Zudem prüft ein neu geladenes Checkout-Gateway seine gemounteten
Dateibäume und Lua-Bytes gegen Ersatz-Worker (verwenden Sie `omnitron stack revalidate --checkout-restart`
oder `xec update revalidate`, um ältere Backends zu überbrücken).

## Reconcile-Schleife {#reconcile-loop}

Ein periodischer Reconciler läuft im Daemon:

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

Nach dem erneuten Einlesen der Projektkonfiguration löst das Starten eines
gestoppten oder fehlgeschlagenen Stacks die aktuelle Infrastrukturdeklaration
erneut auf. Der lokale Manager und der empfangende Node wenden diesen Plan über
denselben Bereitstellungspfad an. Ein vorhandener Observer wird wiederverwendet;
seine erste Deklaration ist kein permanenter Cache. Das Starten eines bereits
laufenden Stacks bleibt idempotent und wendet keine Konfigurationsänderungen an.

Ein geändertes Image, eine geänderte Umgebung, ein geänderter Mount, ein
geänderter Befehl oder ein geänderter nativer Health-Check durchläuft den
normalen Spezifikationsabgleich. Nur betroffene Container werden neu erstellt;
unveränderte Services behalten ihre nativen Identitäten. Benannte Volumes
bleiben bestehen. Eine Änderung am Datenbank- oder Bucket-Setup macht das
vorherige Readiness-Ergebnis ungültig, selbst wenn die Container-Spezifikation
unverändert bleibt, und das erforderliche Setup muss erneut erfolgreich
abgeschlossen werden. Der Austausch eines Containers kann den betroffenen Service
unterbrechen: Planen Sie diese Unterbrechung ein und prüfen Sie die Daten- und
Schemakompatibilität, bevor Sie eine geänderte Deklaration anwenden.

Der vollständige Kandidat wird aufgelöst, bevor die vorherige Definition ersetzt
wird. Frühere Health-Sweeps, der native Abgleich und die Endpunktbereinigung
laufen zuerst leer. Gleichzeitige Bereitstellung, Stopp,
Ownership-Aktualisierung oder Backend-Übergabe können einen widersprüchlichen
Vorgang für denselben Stack nicht stillschweigend bestätigen. Bei einem
fehlgeschlagenen Wiederholungsversuch bleiben der Observer sowie der akzeptierte
Sollzustand für Diagnose und erneuten Versuch erhalten. Eine ungültige
Auflösung lässt die vorherige Definition unberührt.

Das Entfernen einer Deklaration gibt deren Observer frei; es löscht **weder**
den Container noch dessen Daten. Für das explizite Entfernen ist weiterhin der
reguläre, überprüfte Stopp-Pfad für die zum Stack gehörenden Ressourcen
erforderlich. Eine reine Monitoring-Ownership-Aktualisierung bleibt ebenfalls
getrennt: Sie kann die Spezifikation eines beibehaltenen Containers nicht
ändern.

Führen Sie nach dem Build `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
aus `apps/omnitron` aus, um native Neukonfiguration, idempotente Wiederholung
und überprüften Stopp/Start mit einem beibehaltenen Volume-Sentinel zu testen.
Die Testumgebung verwendet zwei isolierte Container aus dem zwischengespeicherten
Image `alpine:3.24`, veröffentlicht keine Ports und entfernt nach der
Überprüfung ausschließlich ihre eigenen Container sowie das temporäre Volume.

### Ein von Ihnen gestoppter Container startet erneut {#a-container-you-stopped-comes-back}

Dies ist der Fall, dem Betreiber zuerst begegnen und der leicht mit etwas
anderem verwechselt werden kann. **Ein deklarierter Service, der nicht läuft,
wird innerhalb eines Ticks erneut gestartet** — bis zu 30 Sekunden nachdem Sie
ihn gestoppt haben, wirkt `docker stop` wie rückgängig gemacht. Der Daemon
protokolliert `Service not running — auto-restarting`.

Dies sollten Sie wissen, bevor Sie versuchen, einen Ausfall gegen die
Infrastruktur zu reproduzieren: `docker stop sample-dev-redis` hält nur bis zum
nächsten Reconcile-Tick an, anstatt den Service dauerhaft unten zu halten. Der
eigene `RestartCount` des Containers bleibt auf `0` — Docker hat ihn nicht neu
gestartet —, während sich `StartedAt` verschiebt. Daran unterscheiden Sie dies
von einer Docker-Restart-Policy. Um einen Service dauerhaft anzuhalten, stoppen
Sie ihn über `omnitron infra down` (was eine deklarierte Absicht ist und kein
Drift, den der Reconciler korrigiert), oder starten Sie einen Wegwerf-Container,
den der Daemon nicht verwaltet.

### Wann weitere Versuche ausgesetzt werden {#when-it-stops-trying}

Ein fehlgeschlagener Neustart geht in ein exponentielles Backoff über:
30 Sekunden, jeweils verdoppelt bis zu einer Obergrenze von 15 Minuten. Die
Wiederherstellung eines laufenden Containers im Zustand **unhealthy** verwendet
dieselbe Verzögerung und zählt jeden Neuerstellungsversuch mit, einschließlich
einer erfolgreichen Erstellung, deren neuer Container noch nicht healthy
geworden ist. `starting`, ein unbekannter Health-Zustand sowie ein
erfolgreicher Create-Aufruf begründen keine Wiederherstellung. Ein laufender
Container, der als `healthy` beobachtet wird (oder keine native Probe
deklariert) und bei dem kein erforderliches Setup fehlgeschlagen ist, setzt die
Verzögerung zurück. Das Backoff bleibt im Diagnose-Log des Daemons sichtbar.

Die Wiederherstellung bei Zustand unhealthy erfordert alle der folgenden
Bedingungen:

- Unterschiedliche abgeschlossene, fehlgeschlagene Docker-Probes für dieselbe
  vollständige Container-ID und dasselbe `StartedAt`; das erneute Auslesen eines
  zwischengespeicherten Ergebnisses zählt nicht als weiterer Fehlschlag.
- Mindestens 60 Sekunden seit der ersten gültigen Beobachtung dieser als
  unhealthy erkannten Inkarnation, mit einem neuen Fehlschlag zum oder nach dem
  Fristablauf.
- Eine letzte Probe, die nicht älter als 60 Sekunden ist und weder in der
  Zukunft noch vor dem aktuellen Container-Start liegt. Fehlende oder ungültige
  native Nachweise belassen den Container unverändert und protokollieren, warum
  die Wiederherstellung wartet.
- Eine abgelaufene Wiederholungsverzögerung sowie eine frische native Inspektion
  unmittelbar vor dem Entfernen. Ein wiederhergestellter, neu gestarteter oder
  ersetzter Container hebt diese Entscheidung auf.

Dockers eigener Zustand `restarting` wird seiner nativen Restart-Policy
überlassen. Automatische Health-Wiederherstellung und reguläre Bereitstellung
verwenden denselben Mutations-Lock pro Container, und beide laufen leer, bevor
die Monitoring-Ownership übergeben wird. Es kann ausschließlich die exakte native
ID mit passenden Omnitron-Zuweisungs-Labels entfernt werden. Die Befehlsausgabe
der Probe wird aus `healthCheck` ausgeschlossen; die Metadaten enthalten nur
Abschlusszeitpunkt und Exit-Code, sodass keine Befehlsausgabe über dieses
Diagnosefeld nach außen dringen kann.

Eine Backend-Übergabe behält native Fehlernachweise und
Wiederholungsverzögerungen bei. Der Import eines älteren Snapshots startet ein
neues Bestätigungsfenster: historische Abfragezähler können keine
eigenständigen Fehlschläge belegen. Ein Rollback auf ein älteres Backend stellt
die Wiederherstellungsrichtlinie jener Version wieder her; die neueren
Sicherheitsgarantien bleiben dabei nicht erhalten.

Um Dockers tatsächliche Probe-Zeitstempel und die abgelaufene Schonfrist zu
überprüfen, führen Sie nach dem Build `node test/runtime/native-health-recovery.mjs dist`
aus `apps/omnitron` aus. Der Test verwendet ein zwischengespeichertes Image
`alpine:3.24` in einem Einweg-Container mit 0,25 CPU, 32 MiB Arbeitsspeicher
sowie ohne Netzwerk, Ports oder Volumes. Er beobachtet tatsächliche Fehlschläge
und Wiederherstellung mindestens 60 Sekunden lang und entfernt anschließend
ausschließlich seinen eigenen Container.

## Janitor für Phantom-Endpunkte {#phantom-endpoint-janitor}

Abgestürzte oder entfernte Apps hinterlassen veraltete
Umgebungsvariablen-Injektionen im State-Store. Der Phantom-Janitor bereinigt
diese:

- Endpunkte, die nur noch von entfernten Apps referenziert werden → als Phantom
  markiert.
- Phantom-Endpunkte, die älter als das Aufbewahrungsfenster sind, werden aus dem
  State-Store entfernt.
- Zugrunde liegende Docker-Container werden nur entfernt, wenn dies explizit
  angefordert wird (Betreiber möchten Daten möglicherweise behalten).

## Secrets in der Infrastruktur {#secrets-in-infrastructure}

Deklariert über `secrets` pro Service:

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
Secret-Store des Daemons (`omnitron secret set X ...`). Secrets werden **zum
Zeitpunkt der Injektion** aufgelöst — niemals auf den Datenträger geschrieben.

## Health-Checks pro Service {#health-checks-per-service}

Ein Health-Check ist ein einzelnes diskriminiertes `{ type, target }`-Paar,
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
    auth?: { type?: 'digest' | 'basic'; user: string; password: string } | { type: 'cookie'; file: string };
    report?: string[];               // fields surfaced by `omnitron infra inspect`
    boundedProbe?: boolean;          // opt-in: exec curl budgeted inside Docker timeout
    requireResult?: boolean;         // requires boundedProbe + curl 8.4+ + jq
    resultProfile?: 'strict-v1';     // opt-in: process-group watchdog + streaming jq duplicate-field rejection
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

Vier Probe-Typen — `http`, `tcp`, `command` und `jsonrpc` (für
JSON-RPC-2.0-Daemons und RPC-Nodes). Das Infrastruktur-Gate nutzt diese, um zu
entscheiden, wann das Start-Gate für abhängige Apps freigegeben wird.

### Begrenzte JSON-RPC-Probes und private Probe-Konten {#bounded-jsonrpc-probes}

JSON-RPC-Health-Checks behalten ihren bestehenden `CMD-SHELL`-Befehl und
`containerSpecHash`, sofern Sie nicht `boundedProbe: true` aktivieren (ein
explizites `docker.healthCheck` hat immer Vorrang). Das Umschalten von
`boundedProbe` ändert den unveränderlichen Docker-Health-Check und erfordert in
beiden Richtungen einen überprüften Container-Austausch
(`--infrastructure preserve` lehnt Spezifikationsabweichungen ab):

- **Budgetierte Timeouts & sichere `curl`-Flags:** Erfordert ein äußeres
  Docker-`timeout >= 2ms` (Standard `'10s'`). Omnitron budgetiert die gesamte
  Übertragungszeit auf 80 % des Docker-Timeouts und das Connect-Timeout auf die
  Hälfte davon bis maximal `2s` (mind. `1ms`; z. B. `10s` → `2s` Connect, `8s`
  `--max-time`) und führt `curl -q -sf --globoff --noproxy '*'` aus (deaktiviert
  `.curlrc`, Proxies und URL-Globbing). Ohne `requireResult` ersetzt es die
  äußere Shell durch `exec curl ... --output /dev/null`.
- **Strikte JSON-RPC-2.0-Validierung (`requireResult: true`):** Erfordert
  `boundedProbe: true`, `curl` 8.4+ und `jq` im Container. Begrenzt die
  Antwortgröße über `--max-filesize 65536` (64 KiB) und prüft curl-Exit-Code
  `0`, HTTP `200` sowie ein einzelnes JSON-RPC-2.0-Objekt (`jsonrpc == "2.0"`,
  `id == "health"`, kein `error`-Feld, `has("result")`, `.result != null` —
  `false` und `0` sind gültig — sowie endliche Zahlen). Fehlt `jq`, schlägt die
  Probe fehl; Body und Parse-Fehler werden verworfen, damit keine Probe-Ausgabe
  nach außen dringen kann.
- **Striktes Streaming-Profil (`resultProfile: 'strict-v1'`):** Optionale
  Härtung, die `boundedProbe: true`, `requireResult: true`, äußeres
  Docker-`timeout >= 1s`, POSIX `/bin/sh`, `curl` 8.4+, `jq` 1.7+ (`--stream`),
  GNU coreutils `timeout` (Prozessgruppen-Signalisierung ohne `--foreground`)
  sowie ein Container-Init erfordert, das beendete Kindprozesse abräumt. `curl`
  erhält 70 % des Docker-Timeouts (`--max-filesize 65536`), ein unabhängiger
  `LC_ALL=C timeout --signal=KILL`-Watchdog bei 80 % beendet die gesamte
  Prozessgruppe (einschließlich eines hängenden `jq`-Parsers), und
  `jq -ne --stream` lehnt doppelte Top-Level-Envelope-Felder (einschließlich
  maskierter Schreibweisen und disjunkter Objektwerte), eine
  Verschachtelungstiefe `> 64` sowie nicht-endliche/NaN-Zahlen ab, bevor `jq`
  sie zusammenfassen kann. Das Weglassen von `resultProfile` erhält bestehende
  generierte Befehle Byte für Byte.
- **Über den Vault bereitgestellte Probe-Zugangsdaten (`probeNetrcFile` / `probeNetrcAuth`):**
  Stellen Sie Zugangsdaten über
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest)
  bereit oder rotieren Sie sie; der Befehl schreibt
  `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` in einem
  `0700`-Verzeichnis). Mounten Sie das **übergeordnete Verzeichnis**
  schreibgeschützt (`readonly: true`, niemals ein direkter Datei-Bind-Mount, da
  dieser über atomare Rotationen hinweg die alte Inode fixiert) in
  `docker.volumes`, setzen Sie dann `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true` und lassen Sie
  Inline-`auth` weg. Cookie-authentifizierte Daemons erfordern ein
  benutzerdefiniertes `command` oder `docker.healthCheck`.

## API-Gateway-Integration {#api-gateway-integration}

Wenn `gateway` konfiguriert ist (Preset oder benutzerdefiniert), materialisiert
Omnitron eine OpenResty-Konfiguration aus Ihrem `configDir` sowie automatisch
generierten Upstream-Maps (gerendert durch `gateway-render.ts` und
`presets/gateway-openresty.ts`).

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

Das bedeutet, dass Ihr App-Prozess auf andere Ports wechseln kann, ohne dass
sich die vom Betreiber geschriebene nginx-Konfiguration ändert — die generierte
Upstream-Map verweist stets auf den aktuellen Zielort. Setzen Sie
`GATEWAY_UPSTREAM_TRANSPORT=unix`, wenn Sie an lokale Unix-Domain-Sockets
weiterleiten; Omnitron öffnet bedingte Host-TCP-Firewallregeln nur dann, wenn
TCP-Upstreams diese erfordern.

## Host-eigener öffentlicher Ingress {#host-owned-public-ingress}

Für mandantenfähige Linux-Produktionshosts verwaltet `OmnitronInfra` einen einzelnen öffentlichen OpenResty-Container unabhängig von Anwendungs-Stacks und Daemon-Neustarts. Er trägt dedizierte `omnitron.host-ingress.*`-Labels und lässt `omnitron.managed` sowie Projekt- und Stack-Labels bewusst weg, sodass Stack-Teardowns und ein reguläres `infra down` ihn niemals erfassen. Zustand und private unveränderliche Zertifikats-Snapshots liegen in `~/.omnitron/host-ingress` (mit restriktiven Berechtigungen sichern); die Veröffentlichung verwendet `--pull never` gegen ein über einen `@sha256:...`-Digest fixiertes Image, eine Linux-`flock`-Sperre sowie begrenzte Container-Limits (`1` Worker, `1` CPU, `256 MiB` RAM, `64` PIDs, `64 MiB` tmpfs).

Konfigurieren Sie den Host einmalig (Einstellungen sind nach der Konfiguration unveränderlich; der Control-Listener bindet ausschließlich an `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` legt `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` und `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` oder `{ "mode": "direct", "trustedCidrs": [] }`) fest. Unbekannte HTTP-Hosts und unbekannte TLS-SNI werden abgelehnt.

Anwendungen veröffentlichen Routen über Compare-and-Swap-Generationen, die über das vollständige `(project, stack, app)`-Eigentümertupel geschlüsselt sind (`expectedGeneration: null` nur bei der ersten Veröffentlichung; Upstreams sind auf literales `127.0.0.1` oder `::1` beschränkt; `maxBodyBytes` ist standardmäßig `16 MiB` mit Grenzen von `1–128 MiB`):

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron --json infra ingress status` | Schreibgeschützter Status: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Schreibgeschützte Zulassungsprüfung (Eigentümerschaft, reservierte Ports, Schema, Übereinstimmung von Zertifikats-SAN/Schlüssel; meldet `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Unveränderliches Staging + echtes `nginx -t` ohne Veränderung von `current` (`nativeConfigValidated: true`, gibt `ownerRevision` zurück) |
| `omnitron --json infra ingress apply <manifest>` | Atomare Symlink-Veröffentlichung + Loopback-Generationsbestätigung (unterstützt `preparedOwnerRevision` und initiales Legacy-`takeover`) |
| `omnitron --json infra ingress remove <manifest>` | Entfernt einen `(project, stack, app)`-Eigentümer, während andere Mandanten unberührt bleiben |
| `omnitron --json infra ingress restore <manifest>` | Setzt einen Eigentümer abgesichert durch `expectedGeneration` + `expectedOwnerRevision` auf `fromGeneration` zurück, ohne andere Mandanten zu beeinträchtigen |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Macht die initiale Legacy-Origin-Übergabe mit Sequenz 1 rückgängig, bevor ein zweiter Mandant hinzukommt |
| `omnitron --json infra ingress recover` | Schließt ein unterbrochenes Veröffentlichungs- oder Übernahme-Journal nach einem Absturz ab oder rollt es zurück |

Um einen Mandanten während eines Deployments in den Wartungsmodus zu versetzen, ohne andere Mandanten zu stören, behalten Sie dessen Domains, TLS und `reservedPorts` bei und ersetzen seine Locations durch `[{ "path": "/", "deny": 503 }]` (liefert `503`, `Retry-After: 60`, `Cache-Control: no-store`). Für die initiale Migration von einem anwendungseigenen Host-Netzwerk-Origin geben Sie beim ersten `validate`/`apply` einen `takeover`-Deskriptor (`containerId`, `containerName`, `expectedLabels` und fixierte Leaf-DER-Prüfung `certificateSha256`) an; `stack start --infrastructure preserve --dry-run` verfolgt den verifizierten Vorgänger unter `retainedIngress`. Ein vollständiges `stack stop` kann das ursprüngliche Projekt nun vollständig entfernen, nachdem dessen Routen zurückgezogen wurden, wobei es die neuere aktive Generation, den aktiven Host-Proxy und die abgelöste Vorgängeridentität verifiziert und gleichzeitig eine automatische Neuerstellung während eines unvollständigen Stopps blockiert. Siehe [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-INGRESS.md).

## Storage-Roots und Batch-Reservierungen {#storage-roots-and-batch-reservations}

Langläufige Jobs, die lokale Volumes oder MinIO-Object-Storage vergrößern, können Kapazitäten über Controller-eigene SQLite-Reservierungen koordinieren, statt um freien Speicherplatz zu konkurrieren. Speichern Sie die instanzlokalen Dateisystem-Identitäten (`device` + `inode`) für VM-Images, Backing-Storage und Scratch-Verzeichnisse mit `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` (Anfangswerte können über `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` und `OMNITRON_STORAGE_SCRATCH_ROOT` vorbelegt werden; sie werden unter `SavedDaemonConfig.storageRoots` persistiert und niemals in den RPC-Daemon-Einstellungen offengelegt). Auf einem verwalteten Master-Daemon mit konfigurierten virtuellen Storage-Roots aktivieren dieselben Roots auch den [Reserve-Schutz für Controller-Metriken](./observability.md#metric-persistence-and-confirmation).

Drei öffentliche Subpaths stellen die gemeinsamen Hilfsfunktionen für Admission, Budgetierung und die Anbindung vertrauenswürdiger Worker bereit:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError` sowie die Typen
  `StorageDeclineOptions`, `StorageRecoveryOptions`, `StorageJobKey`,
  `StorageRecovery`, `StorageObligation`) — reserviert das Spitzenwachstum über
  gemeinsam genutzte Geräte, Pro-Mount-Limits und VM-/Backing-/Scratch-Roots hinweg
  (unter Berücksichtigung des `2x`-Wachstums bei `minio-data`), übermittelt jeden Batch
  auf Basis einer aktuellen Beobachtung (`OmnitronInfra.observeStorage`, `reserveStorage`,
  `submitStorage`, `settleStorage`) und behält ausstehende Tickets über
  Controller-Neustarts hinweg bei. Übergeben Sie `observedSettlement: true` auf `StorageBatch`,
  um eine exakte Ticket-Übereinstimmung bei `submitStorage`/`settleStorage` sowie eine aktuelle
  Beobachtung nach dem Schreibvorgang (`settleStorage({ ticket, outcome, snapshot })`)
  zu erzwingen, die zum aktuellen Owner und zur aktuellen Topologie passt, bevor Kapazität
  freigegeben wird (wenn ein Legacy-Controller `observedSettlement: true` auf dem
  zurückgegebenen Lease weglässt, bricht `runStorageBatch` die noch nicht übermittelte
  Reservierung ab und gibt `{ state: 'reconcile', batch }` zurück, anstatt auf einen
  ungeschützten Schreibvorgang zurückzufallen). Versionierte Batches senden `jobVersion`
  und `withdrawalDigest` im 64-Zeichen-Hex-Format bei `reserveStorage` (wobei
  `snapshot.readyDecline === true` erforderlich ist, wenn `withdrawalDigest` gesetzt ist)
  und prüfen `outstandingVersionDigest`, `withdrawalDigest` sowie `outstandingTopology`
  über `storageStatus` sowohl nach `reserveStorage` als auch nach `submitStorage`, bevor
  sie beansprucht/ausgeführt oder abgeschlossen werden; ist `withdrawalDigest` gesetzt,
  behalten Kapazitätsablehnungen (`paused_capacity` einschließlich `insufficient` /
  `expired`), ein fehlendes `observedSettlement: true` auf dem zurückgegebenen Lease oder
  der Ablauf eines Tickets vor dem Dispatch die Reservierung bei und geben
  `{ state: 'reconcile', batch }` zurück, bis `declineReady` den Widerruf bestätigt und
  die Revision hochzählt.
  Vor der Vorbereitung eines Runtime-Neustarts, einem Rollback-Hold oder einer
  Backend-Übergabe ruft `OmnitronDaemon` die Methode `StorageAdmission.assertDrained()`
  auf und verweigert die Übergabe, solange noch irgendein Storage-Hold nicht abgeschlossen
  ist. Nach einer verlorenen Antwort führen Sie vor dem erneuten Abschließen oder
  Übermitteln einen Abgleich über `OmnitronInfra.storageStatus` durch.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`, `RuntimeCopyRefused`) — berechnet die
  Reserve pro Dateisystem (1/64 der Kapazität, begrenzt auf 1–8 GiB) sowie den
  MinIO-Schreib-Headroom (1 % Untergrenze plus 1 GiB für Parts unbekannter Größe bzw.
  `2x` für Parts bekannter Größe) und stellt `RuntimeCopyRefused`
  (`kind: 'runtime-copy-refused'`) bereit, das von `omnitron --json backend install`
  ausgegeben wird, wenn die Reserveprüfungen vor dem Erstellen einer Kopie ablehnen.
  Console **Containers → Check space** und `omnitron doctor --volumes-only` lesen
  dieselben Margen aus.
- **`@omnitron-dev/omnitron/storage-bootstrap`** (`startStorageBootstrap`,
  `StorageBootstrapOptions<Approval>`, `StorageExecutor<Approval>`) — startet einen
  **neuen**, dedizierten, installierten Einzelinstanz-`BootstrapProcess` innerhalb des
  vertrauenswürdigen Owner-Prozesses und bindet genau einen Single-Claim-`StorageExecutor`
  an die installierte Titan-Instanz, ohne einem bestehenden Worker beizutreten oder
  Executors aus Worker-Exports oder der Konfiguration zu ermitteln. Validiert ein striktes
  Optionsobjekt mit 9 Schlüsseln (`bootstrapPath` als ursprünglicher aktiver Einstiegspunkt,
  `processName`, optional `definitionName`, falls ein Release-Alias von
  `defineSystem().name` abweicht, den exakten `root`-Konstruktor, einen live verifizierten
  `InstalledRuntimeContext` mit `entry.mode === 'bootstrap'`, einen Single-Claim-`executor`,
  ein nicht-nullisches `approval`, eine optionale `recoveryId` sowie eine
  `current()`-Liveness-/Lease-Prüfung, die an jeder Startgrenze aufgerufen wird). Lehnt
  Standby, `requestOnly`, `activation: 'after-ready'`, `portOffset`, `bundledModulePath`,
  Multi-Instanz-Pools oder einen fehlenden `afterCreate`-Hook ab. Führt
  `executor.prepareAttachment(app, root, approval, recoveryId)` vor
  `afterCreate(app, ModuleClass)` aus, ruft im `finally`-Block stets `cancel()` auf und
  wartet auf `attached`, wenn `{ staged: true }` gilt, hält den Executor nur bei
  bestätigtem `attached === true` offen und garantiert bei Ablehnung, Fehler oder
  `shutdown()` einen idempotenten einmaligen Teardown.

### Vertrauenswürdige Storage-Jobs und begrenztes lokales Journal {#trusted-storage-jobs}

Für vertrauenswürdige Scheduler, die Worker-Abstürze überstehen müssen, ohne Vorgänge
doppelt auszuführen oder reservierte Kapazität vorzeitig freizugeben, kombinieren Sie
`openStorageJournal` mit `bindStorageJob` (siehe
[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/docs/storage-jobs.md)):

- **Policy-Pinning (`StorageJobPolicy`) & Coverage-Preflight (`doctor --storage-job`)**:
  pinnt `project`, `stack`, `job`, `expectedOwner`, bis zu `32` eindeutige
  `(service, role)`-Ziele (`role` aus `'postgres-data' | 'postgres-wal' |
  'minio-data'`, 64-Zeichen-Hex-`containerId`, `startedAt`, absolutes `mount`,
  positives `maxBytes`) sowie optional `maxScratchBytes`. Jeder `'postgres-data'`-Pin
  erfordert einen passenden `'postgres-wal'`-Pin für denselben `service` (und umgekehrt).
  Führen Sie `omnitron --json doctor --storage-job <policy.json>` (`<= 128 KiB`, im Besitz
  des Aufrufers, keine Links oder Schreibrechte für Gruppe/Welt; schließt sich gegenseitig
  mit `--compare-volumes` aus) aus, um die Policy-Abdeckung anhand eines einzigen
  `OmnitronInfra.observeStorage()`-Aufrufs zu überprüfen, ohne Speicherplatz zu
  reservieren oder Schreibvorgänge zu senden (`data.jobCoverage` mit 1-basierten
  Ziel-Ordinalzahlen, `'scratch'`, `writeVerified: false` sowie dem Befund
  `infra.storage-job` bei unvollständiger Abdeckung).
- **Runtime- und Dateisystem-Invarianten (`openStorageJournal`)**: lädt
  `node:sqlite` lazy und erfordert **POSIX + `node:sqlite` mit
  `enableDefensive` und `StatementSync.prototype.iterate`** (getestete Baseline:
  **Node.js 24.13.0**). Der Journal-Pfad muss ein symlinkfreier kanonischer Pfad
  innerhalb eines `0700`-Verzeichnisses im Besitz von `process.getuid()` sein, mit
  einer `0600`-Single-Link-Datei (`umask 077` empfohlen) und einem stabilen 32-Byte-`integrityKey`,
  der außerhalb von SQLite gespeichert wird (wird bei `close()` genullt). Übergeben Sie
  `create: true` **einmalig** während der Bereitstellung und lassen Sie es bei regulären
  Starts weg. Alle Metadaten und Pro-Slot-Datensätze werden auf feste Breite gepolstert
  und mit HMAC-SHA256 versiegelt, sodass abschließende Aktualisierungen die Datenbank bei
  voller Auslastung niemals vergrößern und keine Klartext-Business-IDs, Owner, Mounts
  oder Hashes auf der Festplatte erscheinen.
- **Begrenzte Kapazität (`StorageJournalFullError`)**: `maxEntries` ist standardmäßig
  auf `1024` Lebenszeit-IDs eingestellt (einschließlich abgeschlossener und zurückgerollter
  Einträge). `store.capacity()` meldet `{ limit, used, remaining, maxDatabaseBytes,
  settlementReserveBytes, quotaBytes }` — bei `maxEntries = 1024` beträgt
  `maxDatabaseBytes` `8.25 MiB` (`(maxEntries + 32) * 8192`),
  `settlementReserveBytes` `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`) und
  `quotaBytes` `25.75 MiB`. Das Ausschöpfen des ID-Budgets oder des Dateisystem-Kontingents
  löst `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`,
  `reason: 'limit' | 'storage'`) aus.
- **Ausführung, Widerruf und abgesicherte Wiederherstellung**: Rufen Sie
  `store.approve(approval)` nur für einen zuvor ungesehenen, autorisierten Vorgang auf,
  persistieren Sie den zurückgegebenen `StorageJobKey` und führen Sie `jobs.run(key.id)`
  aus. `run(id)` verwendet `observedSettlement: true`, überprüft vor der Ausführung den
  aktuellen Owner, die persistierte Job-Version, den Widerrufsnachweis und die
  Storage-Topologie und gibt bei jedem unsicheren Ausgang `{ state: 'reconcile', batch }`
  zurück. Öffnen Sie das Journal nach einem Neustart wieder ohne `create: true`, prüfen
  Sie `store.matchesApproval(reconstructed, savedKey)` und rufen Sie
  `jobs.reconcile(savedKey.id)` auf — `reconcile` reserviert, übermittelt oder führt
  niemals neue Arbeit aus und ruft niemals `approve()` auf.
  - **`StorageApproval.evidence` & schreibgeschützter Obligation-/Claim-Lookup**: Hängen
    Sie optional `evidence: { proofSha256, review }` (beide als kleingeschriebener
    64-Zeichen-Hex-SHA-256) an, um Genehmigungen an das Schema `'storage-job/2'` zu
    binden (`+192` reservierte Slot-Bytes, die wortgleich in `matchesApproval` erforderlich
    sind; Legacy-Genehmigungen bleiben bei `'storage-job/1'`). Verwenden Sie
    `store.readObligation(id, authority)` (`authority`: `storageStatus` + `observeStorage`),
    um eine ungelöste, belegte `StorageObligation` (einschließlich abgelaufener, aber noch
    ausstehender Reservierungen) einzusehen, ohne etwas auszustellen, zu beanspruchen, zu
    übermitteln oder abzuschließen, sowie `store.readClaim(key, approval)` für einen lokalen
    `{ deadlineMs, dispatched }`-Snapshot, selbst nachdem der Owner das Ticket geschlossen
    hat (Ablauf löscht niemals einen Claim, und keiner der beiden Werte beweist einen
    Anwendungs-Commit).
  - **`store.declineReady(options: StorageDeclineOptions)`**: überführt einen nicht
    beanspruchten `'ready'`-Eintrag atomar in `'withdrawn'` (`StorageJobEntry['state']`),
    übermittelt `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })`
    und gibt erst dann `true` zurück, nachdem bestätigt wurde, dass der Controller `declined`
    bei `revision + 1` ohne Anwendungsbeleg aufgezeichnet hat
    (`StorageJobJournal.withdrawalDigest?` liefert den Nachweis-Digest). Eine fehlende
    Bestätigung hält die Obligation offen.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**:
    Notfall-Einzelversuch-Abschluss für einen nachweislich committeten, abgelaufenen,
    übermittelten, versionierten Job nach einem unerwarteten Owner-Verlust unter einem
    strikt neueren `successor`-Ausführungs-Grant (höhere Epoche und identischer
    Root-Policy-Digest). Erfordert, dass `readFence(key)` ein `StorageRecovery`
    (`outcome: 'committed'`, `successor`, 64-Zeichen-Hex-`fenceDigest`), zwei aktuelle
    Beobachtungen nach Ticketablauf unter `successor` sowie eine unveränderte
    Storage-Topologie zurückgibt, und zeichnet eine dauerhafte `minimumEpoch`-Untergrenze
    im Ledger auf.

```ts
import { createHash } from 'node:crypto';
import {
  bindStorageJob,
  openStorageJournal,
  StorageJournalFullError,
  type StorageApproval,
  type StorageJobKey,
  type StorageJobPolicy,
  type StorageJobReceipt,
} from '@omnitron-dev/omnitron/storage-batch';
import type { IOmnitronInfraService } from '@omnitron-dev/omnitron/dto/services';

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

export async function runApprovedStorageJob(
  infra: IOmnitronInfraService,
  policy: StorageJobPolicy,
  integrityKey: Uint8Array,
  executeOnce: (key: Readonly<StorageJobKey>, expiresAt: string) => Promise<void>,
  readReceipt: (key: Readonly<StorageJobKey>) => Promise<StorageJobReceipt | undefined>,
) {
  const store = openStorageJournal({
    file: '/var/lib/scheduler/storage-journal.sqlite',
    integrityKey,
    policy,
    maxEntries: 1024,
    execute: executeOnce,
    readReceipt,
  });

  try {
    const jobs = bindStorageJob(infra, policy, store.journal);
    const approval: StorageApproval = {
      id: 'page-0042',
      revision: 0,
      subjectHash: sha256('svc:catalog-sync'),
      sourceHash: sha256('snapshot-2027-01-01'),
      cursorHash: sha256('cursor-0041'),
      intentHash: sha256('sync-pages:42'),
      scratchBytes: 16 * 1024 * 1024,
      volumes: policy.destinations.map(({ maxBytes, ...pin }) => ({
        ...pin,
        bytes: Math.min(maxBytes, 64 * 1024 * 1024),
      })),
    };

    const key = store.approve(approval);
    const result = await jobs.run(key.id);
    return result.state === 'reconcile'
      ? await jobs.reconcile(key.id)
      : result;
  } catch (error) {
    if (error instanceof StorageJournalFullError) {
      throw new Error(`Storage journal full (${error.reason})`, { cause: error });
    }
    throw error;
  } finally {
    store.close();
  }
}
```

## Beibehaltene Infrastruktur-Bindings {#retained-infrastructure-bindings}

Bei der Migration eines Stacks weg von älterer hosteigener Infrastruktur (`postgres`,
`minio`, `nominatim`) läuft `OmnitronRetainedBindings` (`omnitron retained-bindings`)
über den lokalen Unix-Socket als explizites Custodian-Protokoll mit bilateraler
Ed25519- + X25519-ECDH-ES/A256GCM-Versiegelung:

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron retained-bindings identity` | Öffentlichen Custodian-Schlüssel (Identität) für die bilaterale Versiegelung ausgeben |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Ein geprüftes Legacy-Binding-Ticket gegen seinen exakten Deklarations-Digest genehmigen |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Eine genehmigte Binding-Kapsel versiegeln oder auf eine neue Ausgabedatei anwenden |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Ein zuvor genehmigtes Binding-Ticket widerrufen |

## CLI-Oberfläche {#cli-surface}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron infra up` | Gesamte Infrastruktur bereitstellen |
| `omnitron infra down` | Eigene eigenständige Container anhand ihrer erkannten Docker-IDs stoppen und entfernen. Deren Volumes bleiben erhalten. Das veraltete Flag `--volumes` gibt einen Fehler zurück. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Lokales Host-Inventar oder die erkannten Container und das Setup des ausgewählten Stacks |
| `omnitron infra logs [service] [-f] [-n N]` | Container-Logs fortlaufend anzeigen |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Die PostgreSQL-Shell des lokalen Stacks öffnen oder SQL einmalig ausführen. Der Befehl gibt den Exit-Status des Clients zurück. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Die Redis-Shell des lokalen Stacks öffnen oder einen Redis-Befehl in der ausgewählten Datenbank ausführen. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Migrationen für einen registrierten Stack prüfen, ausführen oder inspizieren (einschließlich vorbereiteter lokaler Release-Migrationen mit `--release --ledger`) oder eigenständige Workspace-Migrationsskripte in Abhängigkeitsreihenfolge ausführen. Siehe [Datenbankmigrationen](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Eigene eigenständige Container neu erstellen und ihre vorhandenen Volumes wiederverwenden. |

Wenn mehrere Stacks denselben Service auf einem Host betreiben, wählen Sie den besitzenden Stack explizit aus. Die CLI gleicht die Projekt- und Stack-Labels ab und öffnet den inspizierten Container anhand seiner ID. Eine fehlende zugeordnete Anwendungsdatenbank beendet den Befehl mit einem Fehler. Öffnen Sie für einen Remote-Stack ein Terminal auf dessen Node und führen Sie den Befehl dort aus.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Vollständige Referenz: [CLI / Infrastruktur](./cli.md#infrastructure).

## Fehlerbilder {#failure-modes}

| Symptom | Ursache | Behebung |
| ------- | ----- | --- |
| App hängt bei „waiting for infrastructure“ fest | Kritischer Service nicht healthy oder Timeout erreicht | Mit `omnitron infra status` prüfen; `startupTimeout` erhöhen |
| `omnitron infra up` meldet Port-Kollision | Zwei Stacks konkurrieren um denselben Port | `portOffsets` in den Stack-Einstellungen verwenden |
| Reconciler erstellt einen Container immer wieder neu | Image geändert, aber Cache veraltet | `docker pull` oder `omnitron infra reset` |
| Verwaiste Umgebungsvariablen in der App | Alte Service-Deklaration nicht bereinigt | Der Phantom-Janitor bereinigt dies automatisch; nach dem Aufbewahrungsfenster erneut ausführen |
| Health-Check erfolgreich, aber App kann keine Verbindung herstellen | Netzwerk-Firewall / falsches Docker-Netzwerk | Prüfen, ob sich der Container im richtigen Netzwerk befindet; `omnitron infra logs <service>` kontrollieren |

## Anti-Patterns {#anti-patterns}

- **Hardcoding von `DATABASE_URL` im App-Code.** Der gesamte Zweck des Subsystems besteht darin, diese Variable zu injizieren. Lesen Sie `process.env.DATABASE_URL` aus.
- **Weglassen von `critical: true` bei essenziellen Services.** Ohne diese Einstellung startet die App, bevor die Datenbank bereit ist, und stürzt sofort ab. Der Standardwert ist `true`; belassen Sie ihn dabei.
- **Gemeinsame Nutzung einer `redis`-Instanz zwischen Dev und Staging ohne DB-Offsets.** Die Keyspaces kollidieren. Verwenden Sie `portOffsets` und `redisDbOffset`.
- **Verwenden eines Container-Resets zum Leeren einer Datenbank.** Ein Reset behält benannte Volumes bei. Nutzen Sie das geprüfte Wartungsverfahren der jeweiligen Datenbank, um deren Inhalte zu ändern.
- **Einbetten von Secrets als Literale in Umgebungsvorlagen.** Verwenden Sie das `${secret:X}`-Template; der Daemon entschlüsselt den Wert zum Zeitpunkt der Injektion.
- **Umgehen des Resolvers durch manuelles Schreiben von Docker Compose.** Abweichungen von `omnitron.config.ts` führen dazu, dass der Reconciler ständig nachregelt.

## Bereitschaftsprüfung vor der Bereitstellung {#readiness-before-provisioning}

Verwenden Sie `omnitron stack diagnose <project> <stack>` oder **Stacks → Diagnose**, bevor Sie eine Umgebung starten. Dabei handelt es sich um eine reine Prüfung, nicht um einen Dry-Run von Anwendungs-Hooks. Sie löst den lokalen Infrastrukturplan mit demselben Resolver wie bei der Bereitstellung auf, ohne Ports zu reservieren oder einen neuen Eigentümer zu registrieren.

Automatisch abgeleitete Datenbank- und Bucket-Anforderungen bleiben auch bei expliziten Port- oder Zugangsdaten-Überschreibungen erhalten. Widersprüchliche Deklarationen für denselben Container lehnen den Plan ab, anstatt stillschweigend die Spezifikation der ersten Anwendung zu wählen. Ein ungültiges Service-Preset lässt die Auflösung fehlschlagen, anstatt auf einen anderen Legacy-Plan zurückzufallen. Siehe [Console-Bereitschaftsberichte](./console.md#stacks) zur Abdeckung und [CLI-Exit-Codes](./cli.md#stack-management) für die Automatisierung.

## Siehe auch {#see-also}

- [Konfiguration](./configuration.md) — hier befindet sich `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Services-Referenz](./services-reference.md) — `OmnitronInfra`-Methoden
- [Architektur](./architecture.md#infrastructure-subsystem) — Einordnung in die Gesamtarchitektur
