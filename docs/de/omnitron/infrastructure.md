---
sidebar_position: 8
id: "de/omnitron/infrastructure"
slug: "/de/docs/omnitron/infrastructure"
title: "Infrastruktur"
description: "Deklarative Bereitstellung von Postgres-, Redis-, S3- und benutzerdefinierten Containern."
locale: "de"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "e480dc93dd20f4b7"
---

# Infrastruktur {#infrastructure}

Omnitron behandelt Infrastruktur als **deklarative Abhängigkeiten Ihrer Apps**. Eine App deklariert, was sie benötigt (eine Postgres-Datenbank, eine Redis-Instanz, einen benutzerdefinierten Blockchain-Daemon oder Beliebiges). Der besitzende Stack stellt fehlende Services bereit, löst Verbindungsparameter auf und injiziert sie beim App-Start. Eine Node-Zuweisung oder ein extern verwalteter Stack verwendet explizite Verbindungseinstellungen, ohne eine weitere Kopie dieser Services bereitzustellen.

Verwenden Sie den [Topologie-Arbeitsbereich](./topology.md), um Platzierungen und Bindungen zu prüfen. Node-übergreifende Reparatur, ressourcenbewusste Platzierung und Datenwiederherstellung folgen dem [Control-Plane-Design](./resilient-control-plane.md); das Bereitstellen eines Containers allein implementiert diese Garantien nicht.

Verifiziert gegen `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — Orchestrator-Service
- `service-resolver.ts` — wählt den passenden Provider pro Stack aus
- `container-runtime.ts` — Docker-Provider
- `stack-infra-manager.ts` — Lebenszyklus pro Stack
- `server-registry.ts` — Registry für Bare-Metal-Verbindungen
- `config-normalizer.ts` — Schema-Validierung
- `host-ingress.service.ts` — Lebenszyklus des gemeinsamen Host-Ingress
- `host-ingress-config.ts` — Host-Gateway-Konfiguration
- `infrastructure-gate.ts` — Readiness-Barriere (blockiert App-Start, bis Abhängigkeiten healthy sind)
- `phantom-endpoint-janitor.ts` — Bereinigung toter Auflösungen
- `presets/` — integrierte Presets (postgres, redis, minio, openresty, tor)
- `runtime/` — Provider-Runtime-Verträge
- `types.ts` — öffentliche Typen
:::

## Zwei Deklarationsebenen {#two-layers-of-declaration}

| Ebene | Was Sie deklarieren | Wo |
| ----- | -------------------- | -- |
| **Ökosystem** | Welche Services für das gesamte Projekt existieren | `omnitron.config.ts` → `infrastructure: { ... }` |
| **App** | Was diese spezifische App benötigt | `config/default.json` → `omnitron: { ... }` |

Die Ökosystem-Ebene besagt: „Wir betreiben Postgres auf Port 5432 mit diesen Datenbanken“; die App-Ebene besagt: „Ich benötige Zugriff auf die Datenbank `main` mit diesen Umgebungsvariablen“. Der Resolver verknüpft beide miteinander.

## Infrastruktur-Eigentümerschaft {#infrastructure-ownership}

Die Erkennung von Abhängigkeiten beantwortet die Frage, was eine Anwendung benötigt. Sie erteilt jedoch nicht jedem Node die Berechtigung, diese Abhängigkeit bereitzustellen oder ihre Migrationen auszuführen. Das Feld `infrastructureOwnership` eines Stacks deklariert diese Zuständigkeit:

| Modus | Zuständigkeit |
| --- | --- |
| `stack` (Standard) | Der Stack führt erkannte Anforderungen mit Infrastruktur-Deklarationen zusammen, stellt Services bereit und ist für deren Migrationen verantwortlich |
| `controller` | Eine generierte lokale Node-Zuweisung startet Anwendungen mit vom Controller bereitgestellten Verbindungseinstellungen; ihr `managedOrigin` identifiziert das Quellprojekt bzw. den Quell-Stack |
| `external` | Der Stack startet Anwendungen gegen explizit konfigurierte bestehende Services; ein externer Betreiber ist für Bereitstellung und Migrationen verantwortlich |

Generierte Zuweisungen enthalten beide Felder zusammen:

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

Der Controller bleibt für die Infrastruktur des Quell-Stacks verantwortlich. Ein Neustart seiner Node-Zuweisung darf Anwendungsanforderungen nicht als neue `sample/deployed`-Container neu interpretieren, Standard-Datenbank-/Redis-Endpunkte ersetzen oder Migrationen erneut ausführen. Die generierte Zuweisung behält die aufgelöste Anwendungskonfiguration und ihre explizite Quellbindung bei. Dies steuert die Bereitstellungs- und Migrationsphasen von Omnitron; anwendungseigene Start-Hooks folgen weiterhin der eigenen Konfiguration der Anwendung und müssen dieselbe Eigentümerschaftsrichtlinie einhalten.

Nicht besitzende Modi gelten nur für lokale Anwendungszuweisungen, nicht für den Remote-/Cluster-Stack des Controllers. Sie lehnen Infrastruktur-Deklarationen auf Stack-Ebene sowie `serviceOverrides` ab und ignorieren Ökosystem-Standardwerte, die zu anderen Stacks gehören; geben Sie Anwendungsverbindungen explizit an. Ein besitzender Stack kann dennoch externe Overrides pro Service verwenden, wenn nur einige Abhängigkeiten extern sind. Die Eigentümerschaftsdiagnose unterscheidet diese Fälle von einem nicht verfügbaren Docker-Daemon. Die externe Readiness bleibt **unbekannt**, bis Endpunkt-Erreichbarkeit, Zugangsdaten und Schema durch geeignete Prüfungen verifiziert wurden; das Überspringen der Bereitstellung ist kein Nachweis dafür, dass eine Datenbank bereit ist.

Eine Aktualisierung der Eigentümerschaft kann veraltete In-Process-Monitore freigeben, wenn ein Stack nicht mehr besitzend ist. Sie stoppt oder entfernt keine Container, ändert keine Volumes und führt keine Migrationen aus. Eine Legacy-Zuweisung mit `managedOrigin`, aber ohne expliziten Eigentümerschaftsmodus, schlägt sicher fehl (Fail-Closed), bis sie migriert wurde. Eine ältere, nicht gebundene generierte Konfiguration lässt sich nicht anhand ihres Namens identifizieren; sie benötigt eine geprüfte Quellbindung und eine kompatible Runtime. Der neue Generator korrigiert laufende Nodes nicht rückwirkend.

Ein Wartungsstopp mit `--keep-infrastructure` behält zudem eine dauerhafte Aufbewahrungsrichtlinie bei. Der geprüfte Aufbewahrungsstart prüft bestehende native Ressourcen erneut, ohne sie bereitzustellen oder Setup und Migrationen erneut auszuführen. Einfache Starts und Autostart können diese Richtlinie nicht umgehen. Folgen Sie der [Prüfung des Aufbewahrungsstarts](./cli.md#restart-with-preserved-infrastructure), wenn Sie das beibehaltene Release fortsetzen; wählen Sie einen separat geprüften Abgleich nur dann, wenn diese Änderungen beabsichtigt sind.

## Readiness umfasst das erforderliche Service-Setup {#readiness-includes-required-service-setup}

Ein laufender Container, eine erfolgreiche native Health-Probe und ein abgeschlossenes Service-Setup sind getrennte Sachverhalte. Omnitron speichert alle drei. Ein Preset mit `postProvision` muss erfolgreich abgeschlossen sein, bevor die Infrastruktur als bereit gilt. Die Erstellung der PostgreSQL-Datenbank und erforderlicher Erweiterungen sowie die Erstellung des MinIO-Buckets mit deaktiviertem anonymen Zugriff sind erforderliche Setup-Schritte. Ein Teilerfolg erlaubt es dem Stack nicht, sich als bereit zu melden; die Diagnose identifiziert die fehlgeschlagene Deklaration.

Verwenden Sie `omnitron infra status --stack <project>/<stack>` oder `omnitron stack status <project> <stack>`, um den Setup-Status und den Grund anzuzeigen. Console zeigt dieselben Nachweise unter Containers und in der Stack-Infrastruktur. Die Spalte für die Docker-Health bleibt das Ergebnis der nativen Probe; sie kann `healthy` neben einem fehlgeschlagenen Setup anzeigen. `pending` bedeutet, dass das Setup noch nicht abgeschlossen ist, `ready` bestätigt den Abschluss für die beobachtete Container-Generation und `failed` enthält den Grund. Eine fehlende Setup-Beobachtung ist **nicht verifiziert**; ein älterer Daemon oder eine rein native Auflistung kann den Erfolg des Setups nicht beweisen. Wenn der lokale Daemon nicht verfügbar ist, kennzeichnet der unbereichsbezogene Befehl `infra status` rein native Daten.

Ohne `--stack` deckt das Inventar diese Maschine ab. Mit `--stack example/dev` löst der Controller das öffentliche Projekt und den Stack auf und wählt dann lokale Container anhand ihrer registrierten Eigentümerschafts-Labels aus. Bei einem Remote- oder Cluster-Stack stammt die Antwort von dessen Nodes. Ein Node, der null Services meldet, wird getrennt von einem Node ausgewiesen, der sein Inventar nicht gemeldet hat. Eine unvollständige Node-Abdeckung gibt einen Exit-Code ungleich null zurück und behält die Zeilen der antwortenden Nodes bei. Wenn der Controller den angeforderten Stack nicht auflösen kann, meldet der Befehl den Fehler.

Ein fehlgeschlagenes Setup wird mit begrenztem Backoff wiederholt, solange die native Health dies zulässt. Dadurch wird ein ansonsten gesunder Container nicht neu gestartet. Eine neue Container-Identität, Neustartzeit oder geänderte Setup-Deklarationen machen die vorherige Bestätigung ungültig. Eine Backend-Übergabe behält Beobachtungen bei; natives Polling kann ein fehlgeschlagenes Setup nicht löschen. Ein älteres Backend erzwingt diese neuen Setup-Diagnosen nach einem Rollback nicht.

Benutzerdefinierte Preset-Hooks müssen idempotent sein und bei jedem Fehler eines erforderlichen Schritts eine Exception werfen. PostgreSQL-Erweiterungen müssen im ausgewählten Image vorhanden sein. Wiederholungen des MinIO-Setups stellen `anonymous=none` selbst für einen Bucket wieder her, der von einer älteren Konfiguration erstellt wurde. Setup-Fehler verwenden Titan-Diagnosen und schwärzen bekannte Service-Zugangsdaten, bevor der Text gekürzt wird. Ein Ergebnis zur Infrastruktur-Readiness bestätigt keine Anwendungsschema-Migrationen, externen Services oder Ende-zu-Ende-Anwendungs-Health; dafür gibt es separate Prüfungen.

Der native Regressionstest `node test/runtime/preset-readiness.mjs dist` (aus `apps/omnitron` nach dem Build) erfordert zwischengespeicherte PostgreSQL- und MinIO-Preset-Images. Er erstellt nur private Container ohne Netzwerk oder veröffentlichte Ports, mit begrenzter CPU/Arbeitsspeicher-Zuweisung sowie speicherbasierten Daten und entfernt genau diese Container anschließend wieder.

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

Zwei Formen werden pro Eintrag unterstützt:

- **Preset-Kurzschreibweise** — `{ preset: 'postgres', config?: {...} }`. Die Preset-Registry erweitert dies zu einem vollständigen `IServiceRequirement`.
- **Vollständige Anforderung** — direktes `IServiceRequirement`-Objekt für benutzerdefinierte Services.

### Integrierte Presets {#built-in-presets}

| Preset | Typ | Standard-Ports | Hinweise |
| ------ | --- | -------------- | -------- |
| `postgres` | database | `5432` | Konfigurierbare Erweiterungen, Datenbanken, Version |
| `redis` | cache | `6379` | Konfigurierbare maxmemory-Policy |
| `minio` | storage | `9000` (API), `9001` (Console) | Buckets, Kontingent, öffentlich/privat |
| `openresty` | gateway | `8080` | Bindet `configDir` ein, Hot-Reload-fähiges Lua |
| `tor` | daemon | konfigurierbar | Unterstützung für Hidden Services |

Presets sind versioniert: Ein Anheben der Omnitron-Version kann Preset-Standardwerte ändern, aber jedes Projekt fixiert seine eigene Ökosystem-Konfiguration.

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

Funktioniert weiterhin aus Gründen der Abwärtskompatibilität, aber die vereinheitlichte `services: { ... }`-Map ist künftig die kanonische Form.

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

### Boolesche Kurzschreibweisen {#shorthand-booleans}

| Deklaration | Auswirkung |
| ----------- | ---------- |
| `"database": true` | Erstellt automatisch eine Datenbank für diese App im gemeinsamen Postgres; injiziert `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Dialekt-Hinweis (die Preset-Architektur unterstützt Alternativen; derzeit wird nur `postgres` integriert ausgeliefert) |
| `"redis": true` | Weist automatisch einen Redis-DB-Index im gemeinsamen Redis-Container zu; injiziert `REDIS_URL` |
| `"s3": true` | Standard-Bucket auf dem gemeinsamen MinIO (erstellt aus dem mitgelieferten MinIO-Dockerfile, sofern nicht über `image` / `docker.image` fixiert) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Benannter Bucket mit Kontingent |

`database.dedicated` und `redis.dedicated` existieren auf dem TypeScript-Interface für zukünftige Kompatibilität, werden aber vom Resolver **nicht gelesen** — jede App in einem Stack teilt sich einen PostgreSQL-Container (getrennte Datenbanken) und einen Redis-Container (getrennte DB-Indizes). Verwenden Sie einen separaten Stack oder einen expliziten `serviceOverrides.external`-Host, wenn eine App einen isolierten Server benötigt.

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

### Templating für Umgebungsvariablen {#env-variable-templating}

Die `env`-Werte unterstützen drei Template-Platzhalter:

| Template | Löst auf zu |
| -------- | ----------- |
| `${host}` | Vom Provisioner aufgelöster Hostname / IP |
| `${port:<name>}` | Aufgelöster Port für den benannten Port |
| `${secret:<name>}` | Zur Laufzeit entschlüsselter Secret-Wert |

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

Die App erhält beim Start wörtlich `SEARCH_URL=http://localhost:9200` und `SEARCH_API_KEY=<decrypted value>`.

### Netzwerkmodi {#network-modes}

`networkMode` ermöglicht es einer Deklaration, je nach Umgebung unterschiedlich bereitzustellen:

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

Setzen Sie `networkMode` auf Stack-Ebene oder über eine Umgebungsvariable; der Resolver wählt die passende Variante aus.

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

Das **Infrastruktur-Gate** (`infrastructure-gate.ts`) blockiert den App-Start, bis jeder Service mit `critical: true` healthy ist. Nicht-kritische Services laufen nach dem Best-Effort-Prinzip.

## Overrides auf Stack-Ebene {#stack-level-overrides}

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

`IServiceOverride`-Form:

- `external: { host, ports }` — Bereitstellung deaktivieren und auf einen bestehenden Server verweisen.
- `docker: { ... }` — die Docker-Konfiguration überschreiben.
- `bareMetal: { ... }` — die Bare-Metal-Konfiguration überschreiben.
- `disabled: true` — diesen Service für diesen Stack vollständig überspringen.

Overrides können über Schlüssel der Form `<appName>/<serviceName>` auch auf App-Ebene eingegrenzt werden:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker-Provider {#docker-provider}

Docker ist der Standard für `dev`- / `test`-Stacks. Der Provider:

1. Lädt das Image (falls nicht lokal vorhanden).
2. Erstellt das Container-Netzwerk, falls es fehlt.
3. Startet den Container mit den deklarierten Ports / Volumes / Umgebungsvariablen.
4. Fragt den Healthcheck von Docker ab, bis der Container healthy ist (oder bis `startupTimeout` abläuft).
5. Meldet `ContainerState` an den Resolver.

Der Container-Lebenszyklus wird abgeglichen (reconciled) – der Provider überprüft regelmäßig, ob die deklarierten Services mit den laufenden Containern übereinstimmen. Abgewichene Container werden neu gestartet; verwaiste Container werden entfernt.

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

Beachten Sie, dass `volumes` eine **Map** (`name → path | spec`) und kein Array ist, und die Container-Umgebungsvariablen über `environment` (nicht `env`) konfiguriert werden. Ein Feld `privileged` oder `capabilities` gibt es nicht.

### Ressourcenlimits für Container {#container-resource-limits}

`docker.resources` gilt über denselben Allokator für Service-Container und Docker-Anwendungen:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Speichergrößen verwenden die binären Einheiten von Docker. Ein positives RAM-Limit oder eine Reservierung muss mindestens 6 MiB betragen; eine Reservierung darf ein hartes Limit ungleich null nicht überschreiten. Die Reservierung ist ein weiches Ziel, keine harte Obergrenze. Ein Wert von null für Speicher oder CPU hebt das jeweilige Limit auf; Swap wird dadurch nicht konfiguriert. CPU-Werte müssen endlich, nicht negativ und exakt in Nano-CPUs darstellbar sein. Eine Shared-Memory-Größe von null wählt den Standardwert von Docker. Ein auf oberster Ebene gesetztes `docker.shmSize` überschreibt gegebenenfalls `docker.resources.shmSize`.

Die Validierung erfolgt vor dem Erstellen von Netzwerken, Volumes oder Containern. Nach der Erstellung prüft Omnitron die tatsächliche Docker-`HostConfig`, einschließlich etwaiger Überschreibungen der CPU-Quota; ein Label mit der gewünschten Spezifikation allein ist kein Beleg dafür, dass die Limits auch durchgesetzt werden. Dieselbe Beobachtung fließt in den Infrastruktur-Abgleich (Reconciliation) und die Übernahme bei einem Handoff ein.

**Bestehende Deployments:** Frühere Versionen konnten Ressourcendeklarationen beibehalten, ohne sie an Docker weiterzugeben. Der Abgleich meldet solche Container nun als neu zu erstellen, einschließlich zustandsbehafteter Services. Prüfen Sie vor einem Wartungsfenster den Plan, die benannten Volumes, die Image-Pins und die tatsächlichen Limits. Ein Backend-Handoff muss nicht übereinstimmende Infrastruktur ablehnen, statt sie stillschweigend zu akzeptieren; wenn eine Neuerstellung erforderlich ist, sind neue Container-IDs für die Ersatzcontainer zu erwarten. Bestehende benannte Volumes werden wiederverwendet, der Austausch des Containers unterbricht jedoch den Service.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Benannte Volumes werden bei Bedarf erstellt und überdauern Container-Neustarts. Bind-Mounts lesen unverändert direkt von Host-Pfaden.

## Bare-Metal-Provider {#bare-metal-provider}

Deklarieren Sie für `prod`-Stacks (oder überall dort, wo Sie kein Docker möchten) Provisioning-Hinweise für Bare-Metal. Diese teilen Omnitron mit, wie der Service auf dem Ziel-Host installiert, lokalisiert und validiert wird:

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

Für einen externen Host, den Sie nicht selbst verwalten, sollten Sie stattdessen ein Stack-`serviceOverride` mit `external: { host, ports }` (siehe unten) verwenden – dies deaktiviert das Provisioning und stellt lediglich die Verbindung her.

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

Es gibt hier keine Service-Discovery-Schicht (keinen `consul`- / `k8s`-Provider) – die Bare-Metal-Konfiguration beschreibt ausschließlich Installation und Verzeichnislayout auf der Festplatte. Produktive externe Endpoints werden über `serviceOverrides.external` angebunden.

### Host-Pakete verfolgen {#tracking-host-packages}

Deklarieren Sie Host-Abhängigkeiten unter der Bare-Metal-Variante, die sie benötigt. Beispielsweise kann ein Service, der einen System-Tor-Proxy nutzt, das Stable-Release für die Host-Distribution verfolgen.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Das optionale HTTPS-Repository wählt seinen Binärkanal `<VERSION_CODENAME>/main` aus. Konfigurieren Sie es auf dem Node mit einem bereichsbezogenen `Signed-By`-Schlüssel. Ohne Repository wählt die APT-Policy des Hosts den Installationskandidaten aus. Eine systemd-Abhängigkeit wie `Requires=tor@default.service` legt lediglich die Reihenfolge der Services fest und enthält keine Paketversionsbeschränkung.

`omnitron infra inspect <project>/<stack>` liest lokale Paketindizes aus und meldet installierte sowie verfügbare Kandidatenversionen, Paket-Holds und Abweichungen bei den Paketquellen. Administratoren können dieselben Nachweise in der Console unter **Stacks → Diagnose → Inspect hosts** einsehen. Das Stack-Provisioning aktualisiert die Paketlisten vor der Versionsauflösung in einem unprivilegierten, privaten APT-Statusverzeichnis mit den Rechten `0700`. Die Vorschau listet alle neuen transitiven Abhängigkeiten auf. Das Provisioning prüft die Auswahl erneut und lehnt Entfernungen, Downgrades, Änderungen an anderen installierten Paketen oder eine geänderte Abhängigkeitsmenge ab. Paket-Maintainer-Skripte können Services neu starten; prüfen Sie ein Live-Upgrade daher in einem Wartungsfenster. Paketprüfungen laufen bei der Inspektion und beim Provisioning. Konfigurieren Sie eine geplante Patch-Wartung auf dem Host, wenn Sie Updates zwischen Deployments benötigen.

Für Bare-Metal-Services, die als verifizierte Archive statt als Distributionspakete ausgeliefert werden, deklarieren Sie `binaryRelease` (`name`, `version`, `executables` sowie pro Architektur `archives[arch]` mit `url`, `sha256` und optional `directory`). Das Provisioning verifiziert den Digest des Archivs und entpackt die ausführbaren Dateien unter `/opt/omnitron/binaries/<name>/<version>` mithilfe des Python-3.9+-Verifizierers auf dem Host.

Das Docker-Preset `tor` hat einen separaten Paket-Lebenszyklus. Sein Alpine-3.24-Entrypoint löst Tor beim Start aus dem Stable-Branch auf, auch dann, wenn im Container bereits ein Paket installiert ist. Laufende Prozesse behalten ihre aktuellen Binärdateien bis zum Neustart. Überprüfen Sie den System-Proxy und das Onion-Gateway unabhängig voneinander.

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
  healthCheck?: { completedAt: string; exitCode: number };
  startedAt?:  string;
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` geben diese Informationen aus.

Der Health-Wert ist nur solange eine aktuelle Docker-Probe, wie der Container den Status `running` hat. Ein gestoppter, pausierter oder neu startender Container meldet seinen Lebenszyklusstatus und `health: none`; die von Docker gespeicherte Probe aus dem vorherigen Lauf wird nicht als aktuelles Ergebnis wiederverwendet. Exit-Fehler, OOM-Kills und deren Gründe bleiben in `error` verfügbar. Derselbe Wert speist CLI, Console und Topologie.

## Abgleichsschleife (Reconcile-Loop) {#reconcile-loop}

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

Der Reconciler läuft alle 30 s sowie bei Bedarf (`omnitron infra up` / `infra down`).

### Geänderte Deklarationen anwenden {#applying-changed-declarations}

Nach dem erneuten Einlesen der Konfiguration eines Projekts löst das Starten seines gestoppten oder fehlgeschlagenen Stacks die aktuelle Infrastruktur-Deklaration erneut auf. Der lokale Manager und der empfangende Node wenden diesen Plan über denselben Provisioning-Pfad an. Ein vorhandener Observer wird wiederverwendet; seine erste Deklaration ist kein permanenter Cache. Das Starten eines bereits laufenden Stacks bleibt idempotent und spielt keine Konfigurationsänderungen aus.

Ein geändertes Image, eine geänderte Umgebung, ein geänderter Mount, ein geänderter Befehl oder ein geänderter nativer Healthcheck durchläuft den regulären Spezifikationsabgleich. Nur betroffene Container werden neu erstellt; unveränderte Services behalten ihre nativen Identitäten. Benannte Volumes bleiben erhalten. Eine Änderung am Datenbank- oder Bucket-Setup macht das vorherige Readiness-Ergebnis ungültig, selbst wenn die Container-Spezifikation unverändert bleibt, und das erforderliche Setup muss erneut erfolgreich durchlaufen. Der Austausch eines Containers kann den betroffenen Service unterbrechen: Planen Sie diese Unterbrechung ein und prüfen Sie die Daten- und Schema-Kompatibilität, bevor Sie eine geänderte Deklaration anwenden.

Der vollständige Kandidat wird aufgelöst, bevor die vorherige Definition ersetzt wird. Zuvor laufen frühere Health-Sweeps, nativer Abgleich und Endpoint-Bereinigung vollständig aus. Gleichzeitiges Provisioning, Stoppen, eine Aktualisierung der Eigentümerschaft (Ownership-Refresh) oder ein Backend-Handoff können keinen widersprüchlichen Vorgang für denselben Stack stillschweigend bestätigen. Ein fehlgeschlagener Wiederholungsversuch behält den Observer und den akzeptierten Zielzustand zur Diagnose und für einen erneuten Versuch bei. Eine ungültige Auflösung lässt die vorherige Definition unangetastet.

Das Entfernen einer Deklaration gibt deren Observer frei; es löscht jedoch **nicht** den Container oder seine Daten. Eine explizite Entfernung erfordert weiterhin den regulären geprüften Stop-Pfad für die vom Stack besessenen Ressourcen. Auch eine reine Überwachungs-Aktualisierung der Eigentümerschaft bleibt getrennt: Sie kann die Spezifikation eines beibehaltenen Containers nicht ändern.

Führen Sie nach dem Build `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json` aus dem Verzeichnis `apps/omnitron` aus, um native Rekonfiguration, idempotente Wiederholungsversuche und geprüftes Stoppen/Starten mit einem beibehaltenen Volume-Sentinel zu testen. Die Testumgebung nutzt zwei isolierte Container aus dem gecachten `alpine:3.24`-Image, veröffentlicht keine Ports und entfernt nach der Verifizierung ausschließlich ihre eigenen Container und das temporäre Volume.

### Ein gestoppter Container kommt wieder zurück {#a-container-you-stopped-comes-back}

Diesen Ablauf erleben Betreiber meist zuerst, und er lässt sich leicht mit etwas anderem verwechseln. **Ein deklarierter Service, der nicht läuft, wird innerhalb eines Ticks wieder gestartet** – bis zu 30 Sekunden nachdem Sie ihn gestoppt haben, wirkt `docker stop` wie rückgängig gemacht. Der Daemon protokolliert `Service not running — auto-restarting`.

Das sollten Sie wissen, bevor Sie versuchen, einen Ausfall gegen die Infrastruktur zu reproduzieren: `docker stop sample-dev-redis` hält nur bis zum nächsten Abgleichs-Tick an, statt den Service dauerhaft unten zu halten. Der eigene `RestartCount` des Containers bleibt bei `0` – Docker hat den Neustart nicht ausgelöst –, während sich `StartedAt` verschiebt; daran unterscheiden Sie dies von einer Docker-Restart-Policy. Um einen Service unten zu halten, stoppen Sie ihn über `omnitron infra down` (was eine deklarierte Absicht ist und keine Abweichung, die der Reconciler korrigiert), oder starten Sie einen Wegwerf-Container, den der Daemon nicht verwaltet.

### Wann der Reconciler aufhört, es weiter zu versuchen {#when-it-stops-trying}

Ein fehlgeschlagener Neustart geht in einen exponentiellen Backoff über: 30 Sekunden, mit Verdopplung bis zu einer Obergrenze von 15 Minuten. Die Wiederherstellung eines laufenden **unhealthy** Containers nutzt dieselbe Verzögerung und zählt jeden Neuerstellungsversuch, einschließlich einer erfolgreichen Erstellung, deren neuer Container nicht healthy geworden ist. `starting`, ein unbekannter Health-Status und ein erfolgreicher Create-Aufruf gelten nicht als Wiederherstellung. Ein laufender Container, der als `healthy` beobachtet wird (oder keine native Probe deklariert) und kein fehlgeschlagenes erforderliches Setup aufweist, setzt die Verzögerung zurück. Der Backoff bleibt im Diagnose-Log des Daemons sichtbar.

Die Wiederherstellung bei einem Unhealthy-Status erfordert alle folgenden Bedingungen:

- Unterschiedliche abgeschlossene, fehlgeschlagene Docker-Probes für dieselbe vollständige Container-ID und dasselbe `StartedAt`; das erneute Lesen eines zwischengespeicherten Ergebnisses zählt nicht als weiterer Fehlschlag.
- Mindestens 60 Sekunden seit der ersten gültigen Beobachtung dieser Unhealthy-Inkarnation, mit einem neuen Fehlschlag zum oder nach dem Ablauf der Frist.
- Eine letzte Probe, die nicht älter als 60 Sekunden ist und weder in der Zukunft noch vor dem aktuellen Containerstart liegt. Fehlende oder ungültige native Nachweise belassen den Container an Ort und Stelle und protokollieren, warum die Wiederherstellung wartet.
- Eine abgelaufene Wiederholungsverzögerung und eine frische native Inspektion unmittelbar vor der Entfernung. Ein wiederhergestellter, neu gestarteter oder ersetzter Container hebt diese Entscheidung auf.

Der eigene Docker-Status `restarting` wird seiner nativen Restart-Policy überlassen. Automatische Health-Wiederherstellung und reguläres Provisioning nutzen dieselbe Mutationssperre pro Container, und beide laufen vollständig aus, bevor die Überwachungs-Eigentümerschaft übergeben wird. Nur die exakte native ID mit passenden Omnitron-Allokationslabels darf entfernt werden. Die Ausgabe des Probe-Befehls ist aus `healthCheck` ausgeschlossen; die Metadaten enthalten ausschließlich Abschlusszeitpunkt und Exit-Code, sodass keine Befehlsausgabe über dieses Diagnosefeld nach außen dringen kann.

Ein Backend-Handoff behält native Fehlernachweise und Wiederholungsverzögerungen bei. Das Importieren eines älteren Snapshots startet ein neues Bestätigungsfenster: Historische Poll-Zähler können keine unterschiedlichen Fehlschläge belegen. Ein Rollback auf ein älteres Backend stellt die Wiederherstellungs-Policy dieser Version wieder her; die neueren Sicherheitsgarantien bleiben dabei nicht erhalten.

Um die tatsächlichen Probe-Zeitstempel von Docker und die abgelaufene Kulanzzeit zu verifizieren, führen Sie nach dem Build `node test/runtime/native-health-recovery.mjs dist` aus dem Verzeichnis `apps/omnitron` aus. Der Test verwendet ein gecachtes `alpine:3.24`-Image in einem Wegwerf-Container mit 0,25 CPU, 32 MiB Speicher sowie ohne Netzwerk, Ports oder Volumes. Er beobachtet den tatsächlichen Ausfall und die Wiederherstellung mindestens 60 Sekunden lang und entfernt anschließend ausschließlich seinen eigenen Container.

## Phantom-Endpoint-Janitor {#phantom-endpoint-janitor}

Abgestürzte oder entfernte Apps hinterlassen veraltete Umgebungsvariablen-Injektionen im State-Store. Der Phantom-Janitor räumt diese auf:

- Endpoints, die nur noch von entfernten Apps referenziert werden → als Phantom markiert.
- Phantom-Endpoints, die älter als das Aufbewahrungsfenster sind, werden aus dem State-Store gelöscht.
- Zugrunde liegende Docker-Container werden nicht entfernt, sofern dies nicht ausdrücklich angefordert wird (Betreiber möchten Daten möglicherweise behalten).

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

Die Zeichenkette vor `:` ist der logische Name, der in Templates verwendet wird; `{ secret: 'X' }` verweist auf einen Schlüssel im verschlüsselten Secret-Store des Daemons (`omnitron secret set X ...`). Secrets werden **zur Injektionszeit** aufgelöst – und niemals auf die Festplatte geschrieben.

## Health-Checks pro Service {#health-checks-per-service}

Ein Health-Check ist ein einzelnes diskriminiertes `{ type, target }`-Paar
und kein Satz verschachtelter Probe-Blöcke:

```typescript
interface IServiceHealthCheck {
  type:    'http' | 'tcp' | 'command' | 'jsonrpc';
  target:  string;        // http: URL path · tcp: port name · command: shell cmd · jsonrpc: method
  interval?:    string;   // default '30s'
  timeout?:     string;   // default '10s'
  retries?:     number;   // default 5
  startPeriod?: string;   // grace before first check; default '30s'
  jsonrpc?: { port: string; method: string; path?: string; auth?: {...} };
}
```

```json
{ "healthCheck": { "type": "command", "target": "pg_isready -U postgres", "interval": "5s", "retries": 10 } }
{ "healthCheck": { "type": "tcp",  "target": "tcp" } }
{ "healthCheck": { "type": "http", "target": "/healthz", "timeout": "10s" } }
```

Es gibt vier Probe-Typen – `http`, `tcp`, `command` und `jsonrpc` (letzterer
für Blockchain-Daemons). Das Infrastruktur-Gate nutzt diese, um zu
entscheiden, wann das Start-Gate für abhängige Apps freigegeben wird.

## API-Gateway-Integration {#api-gateway-integration}

Wenn `gateway` konfiguriert ist (Preset oder benutzerdefiniert),
erzeugt Omnitron eine OpenResty-Konfiguration aus Ihrem `configDir` sowie
automatisch generierten Upstream-Maps. Dafür ist `gateway-generator.ts` zuständig.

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

Das bedeutet, dass Ihr App-Prozess den Port wechseln kann, ohne dass sich die
vom Operator geschriebene nginx-Konfiguration ändert – die generierte Upstream-Map
verweist immer auf den aktuellen Zielort. Setzen Sie `GATEWAY_UPSTREAM_TRANSPORT=unix`,
wenn Sie an lokale Unix-Domain-Sockets routen; Omnitron öffnet bedingte
Host-TCP-Firewallregeln nur dann, wenn TCP-Upstreams sie erfordern.

## Host-verwalteter öffentlicher Ingress {#host-owned-public-ingress}

Bei mandantenfähigen Linux-Produktionshosts verwaltet `OmnitronInfra` einen öffentlichen
OpenResty-Container unabhängig von Anwendungs-Stacks und Daemon-Neustarts.
Er trägt dedizierte `omnitron.host-ingress.*`-Labels und verzichtet bewusst auf
`omnitron.managed`-, Projekt- und Stack-Labels, damit Stack-Abbauten und gewöhnliche
`infra down`-Aufrufe ihn niemals erfassen. Zustand und private unveränderliche
Zertifikats-Snapshots liegen in `~/.omnitron/host-ingress` (sichern Sie dieses Verzeichnis
mit restriktiven Berechtigungen); die Veröffentlichung nutzt `--pull never` gegen ein über
den `@sha256:...`-Digest fixiertes Image, eine Linux-`flock`-Sperre sowie begrenzte
Container-Ressourcen (`1` Worker, `1` CPU, `256 MiB` RAM, `64` PIDs, `64 MiB` tmpfs).

Konfigurieren Sie den Host einmalig (Einstellungen sind nach der Konfiguration unveränderlich;
der Control-Listener bindet ausschließlich an `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` legt `image` (`openresty/openresty@sha256:...`), `httpPort`,
`httpsPort`, `controlPort`, `certificateRoot` und `proxyPolicy`
(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }`
oder `{ "mode": "direct", "trustedCidrs": [] }`) fest. Unbekannte HTTP-Hosts und
unbekannte TLS-SNI-Namen werden abgewiesen.

Anwendungen veröffentlichen Routen über Compare-and-Swap-Generationen, die über das
vollständige Eigentümer-Tupel `(project, stack, app)` adressiert werden (`expectedGeneration: null` nur
bei der ersten Veröffentlichung; Upstreams sind auf literales `127.0.0.1` oder
`::1` beschränkt; `maxBodyBytes` hat standardmäßig `16 MiB` im Bereich von `1–128 MiB`):

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron --json infra ingress status` | Schreibgeschützter Status: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Schreibgeschützte Zulassungsprüfung (Eigentümerschaft, reservierte Ports, Schema, Zertifikat-SAN/Schlüssel-Übereinstimmung; meldet `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Unveränderliches Staging + echtes `nginx -t` ohne Veränderung von `current` (`nativeConfigValidated: true`, gibt `ownerRevision` zurück) |
| `omnitron --json infra ingress apply <manifest>` | Atomare Symlink-Veröffentlichung + Loopback-Generationsbestätigung (unterstützt `preparedOwnerRevision` und initiales Legacy-`takeover`) |
| `omnitron --json infra ingress remove <manifest>` | Entfernt einen `(project, stack, app)`-Eigentümer, während andere Mandanten unberührt bleiben |
| `omnitron --json infra ingress restore <manifest>` | Setzt einen Eigentümer auf `fromGeneration` zurück, abgesichert durch `expectedGeneration` + `expectedOwnerRevision`, ohne andere Mandanten zu beeinträchtigen |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Macht die initiale Übergabe des Legacy-Origins in Sequenz 1 rückgängig, bevor ein zweiter Mandant hinzukommt |
| `omnitron --json infra ingress recover` | Schließt ein unterbrochenes Veröffentlichungs- oder Übernahme-Journal nach einem Absturz ab oder macht es rückgängig |

Um einen Mandanten während eines Deployments in den Wartungsmodus zu versetzen,
ohne andere Mandanten zu stören, behalten Sie dessen Domains, TLS und `reservedPorts` bei
und ersetzen seine Locations durch `[{ "path": "/", "deny": 503 }]` (liefert `503`, `Retry-After: 60`,
`Cache-Control: no-store`). Geben Sie für die erstmalige Migration von einem anwendungsverwalteten
Host-Netzwerk-Origin einen `takeover`-Deskriptor (`containerId`, `containerName`,
`expectedLabels` sowie die fixierte Leaf-DER-`certificateSha256`-Probe) beim ersten
`validate`/`apply` an; `stack start --infrastructure preserve --dry-run` erfasst
den verifizierten Vorgänger unter `retainedIngress`. Siehe
[HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/HOST-INGRESS.md).

## Beibehaltene Infrastruktur-Bindings {#retained-infrastructure-bindings}

Bei der Migration eines Stacks weg von älterer host-verwalteter Infrastruktur (`postgres`,
`minio`, `nominatim`) läuft `OmnitronRetainedBindings` (`omnitron retained-bindings`)
über den lokalen Unix-Socket als explizites Custodian-Protokoll mit bilateraler
Ed25519 + X25519 ECDH-ES/A256GCM-Versiegelung:

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron retained-bindings identity` | Gibt die öffentliche Schlüssel-Identität des Custodians für die bilaterale Versiegelung aus |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Genehmigt ein geprüftes Legacy-Binding-Ticket anhand seines exakten Deklarations-Digests |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Versiegelt oder wendet ein genehmigtes Binding-Capsule auf eine neue Ausgabedatei an |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Widerruft ein zuvor genehmigtes Binding-Ticket |

## CLI-Oberfläche {#cli-surface}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron infra up` | Stellt die gesamte Infrastruktur bereit |
| `omnitron infra down` | Stoppt und entfernt verwaltete Standalone-Container anhand ihrer beobachteten Docker-IDs. Ihre Volumes bleiben erhalten. Das Legacy-Flag `--volumes` gibt einen Fehler zurück. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Lokales Host-Inventar oder die beobachteten Container und das Setup des ausgewählten Stacks |
| `omnitron infra logs [service] [-f] [-n N]` | Verfolgt Container-Logs |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Öffnet die PostgreSQL-Shell des lokalen Stacks oder führt einmalig SQL aus. Der Befehl gibt den Exit-Status des Clients zurück. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Öffnet die Redis-Shell des lokalen Stacks oder führt einen Redis-Befehl in der ausgewählten Datenbank aus. |
| `omnitron infra migrate [app] [--dry-run]` | Löst Migrationsskripte der Workspace-Packages in Abhängigkeitsreihenfolge auf und führt sie aus. Nutzen Sie `--dry-run`, um die Packages zu prüfen. |
| `omnitron infra reset --yes` | Erstellt verwaltete Standalone-Container neu und verwendet ihre vorhandenen Volumes wieder. |

Wenn mehrere Stacks denselben Service auf einem Host betreiben, wählen Sie den besitzenden Stack explizit aus. Die CLI gleicht die Projekt- und Stack-Labels ab und öffnet den inspizierten Container anhand seiner ID. Eine fehlende zugewiesene Anwendungsdatenbank beendet den Befehl mit einem Fehler. Öffnen Sie für einen Remote-Stack ein Terminal auf dem jeweiligen Node und führen Sie den Befehl dort aus.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Vollständige Referenz: [CLI / Infrastruktur](./cli.md#infrastructure).

## Fehlerbilder {#failure-modes}

| Symptom | Ursache | Behebung |
| ------- | ------- | -------- |
| App hängt bei „waiting for infrastructure“ | Kritischer Service ist nicht gesund oder läuft in ein Timeout | Mit `omnitron infra status` prüfen; `startupTimeout` erhöhen |
| `omnitron infra up` meldet Port-Kollision | Zwei Stacks konkurrieren um denselben Port | `portOffsets` in den Stack-Einstellungen verwenden |
| Reconciler erstellt einen Container fortlaufend neu | Image hat sich geändert, aber Cache ist veraltet | `docker pull` oder `omnitron infra reset` ausführen |
| Phantom-Umgebungsvariablen in der App | Alte Service-Deklaration wurde nicht bereinigt | Der Phantom-Janitor erledigt dies automatisch; nach dem Aufbewahrungszeitraum erneut ausführen |
| Health-Check erfolgreich, aber App kann keine Verbindung herstellen | Netzwerk-Firewall / Docker-Netzwerk stimmt nicht überein | Prüfen, ob der Container im richtigen Netzwerk ist; `omnitron infra logs <service>` prüfen |

## Anti-Patterns {#anti-patterns}

- **Hardcodieren von `DATABASE_URL` im App-Code.** Der gesamte Zweck
  des Subsystems besteht darin, sie zu injizieren. Lesen Sie `process.env.DATABASE_URL`.
- **Weglassen von `critical: true` bei essenziellen Services.** Ohne diese Angabe
  startet die App, bevor die Datenbank bereit ist, und stürzt
  hart ab. Der Standardwert ist `true`; belassen Sie ihn dabei.
- **Gemeinsame Nutzung einer `redis`-Instanz zwischen Dev und Staging ohne DB-Offsets.**
  Keyspaces kollidieren. Verwenden Sie `portOffsets` und
  `redisDbOffset`.
- **Verwendung eines Container-Resets zum Leeren einer Datenbank.** Ein Reset behält benannte Volumes bei. Nutzen Sie das geprüfte Wartungsverfahren der jeweiligen Datenbank, um deren Inhalte zu ändern.
- **Einbetten von Secrets in Env-Templates als Literale.** Verwenden Sie das
  Template `${secret:X}`; der Daemon entschlüsselt bei der Injektion.
- **Manuelles Erstellen von Docker-Compose-Dateien am Resolver vorbei.**
  Abweichungen von `omnitron.config.ts` führen zu Reconciler-Thrashing.

## Bereitschaftsprüfung vor der Bereitstellung {#readiness-before-provisioning}

Verwenden Sie `omnitron stack diagnose <project> <stack>` oder **Stacks → Diagnose**, bevor
Sie eine Umgebung starten. Dies ist eine reine Beobachtung und kein Dry-Run-Durchlauf von
Anwendungs-Hooks. Dabei wird der lokale Infrastrukturplan mit demselben Resolver wie bei
der Bereitstellung aufgelöst, ohne Ports zu reservieren oder einen neuen Eigentümer zu registrieren.

Automatisch abgeleitete Datenbank- und Bucket-Anforderungen bleiben auch bei expliziten Port-
oder Zugangsdaten-Überschreibungen erhalten. Widersprüchliche Deklarationen für denselben
Container lehnen den Plan ab, statt stillschweigend die Spezifikation der ersten Anwendung
zu wählen. Ein ungültiges Service-Preset lässt die Auflösung fehlschlagen, anstatt auf einen
anderen Legacy-Plan zurückzufallen. Informationen zur Abdeckung finden Sie unter [Console-Bereitschaftsberichte](./console.md#stacks) und
für die Automatisierung unter [CLI-Exit-Codes](./cli.md#stack-management).

## Siehe auch {#see-also}

- [Konfiguration](./configuration.md) — wo `infrastructure: { ... }` definiert ist
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Services-Referenz](./services-reference.md) — `OmnitronInfra`-Methoden
- [Architektur](./architecture.md#infrastructure-subsystem) — wo sich dies einfügt
