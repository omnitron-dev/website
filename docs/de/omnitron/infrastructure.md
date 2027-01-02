---
sidebar_position: 8
id: "de/omnitron/infrastructure"
slug: "/de/docs/omnitron/infrastructure"
title: "Infrastruktur"
description: "Deklarative Bereitstellung von Postgres / Redis / S3 / benutzerdefinierten Containern."
locale: "de"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "57c167dc2c131654"
---

# Infrastruktur {#infrastructure}

Omnitron behandelt Infrastruktur als **deklarative Abhängigkeiten Ihrer Apps**. Eine App deklariert, was sie benötigt (eine Postgres-Datenbank, eine Redis-Instanz, einen benutzerdefinierten Blockchain-Daemon – alles Mögliche). Der besitzende Stack stellt fehlende Services bereit, löst Verbindungsparameter auf und injiziert sie beim App-Start. Eine Node-Allokation oder ein extern verwalteter Stack verwendet explizite Verbindungseinstellungen, ohne eine weitere Kopie dieser Services bereitzustellen.

Nutzen Sie den [Topologie-Arbeitsbereich](./topology.md), um Platzierungen und Bindings zu inspizieren. Node-übergreifende Reparatur, ressourcenbewusste Platzierung und Datenwiederherstellung folgen dem [Control-Plane-Design](./resilient-control-plane.md); die Bereitstellung eines Containers allein implementiert diese Garantien nicht.

Verifiziert gegen `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — Orchestrator-Service
- `service-resolver.ts` — wählt den passenden Provider pro Stack
- `container-runtime.ts` — Docker-Provider
- `stack-infra-manager.ts` — Lifecycle pro Stack
- `server-registry.ts` — Registry für Bare-Metal-Verbindungen
- `config-normalizer.ts` — Schema-Validierung
- `host-ingress.service.ts` — gemeinsam genutzter Host-Ingress-Lifecycle
- `host-ingress-config.ts` — Host-Gateway-Konfiguration
- `infrastructure-gate.ts` — Readiness-Barriere (blockiert App-Start, bis Abhängigkeiten healthy sind)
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

Die Ökosystem-Ebene besagt: „Wir betreiben Postgres auf Port 5432 mit diesen Datenbanken“; die App-Ebene besagt: „Ich benötige Zugriff auf die Datenbank `main` mit diesen Umgebungsvariablen“. Der Resolver verknüpft beide miteinander.

## Zuständigkeit für die Infrastruktur {#infrastructure-ownership}

Die Abhängigkeits-Erkennung beantwortet, was eine Anwendung benötigt. Sie erteilt nicht jeder Node die Berechtigung, diese Abhängigkeit bereitzustellen oder ihre Migrationen auszuführen. Das Feld `infrastructureOwnership` eines Stacks deklariert diese Verantwortlichkeit:

| Modus | Verantwortlichkeit |
| --- | --- |
| `stack` (Standard) | Der Stack führt erkannte Anforderungen mit Infrastruktur-Deklarationen zusammen, stellt Services bereit und übernimmt deren Migrationen |
| `controller` | Eine generierte lokale Node-Allokation startet Anwendungen mithilfe von vom Controller bereitgestellten Verbindungseinstellungen; ihr `managedOrigin` identifiziert das Quellprojekt bzw. den Quell-Stack |
| `external` | Der Stack startet Anwendungen gegen explizit konfigurierte bestehende Services; ein externer Operator ist für Provisioning und Migrationen verantwortlich |

Generierte Allokationen enthalten beide Felder zusammen:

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

Der Controller bleibt für die Infrastruktur des Quell-Stacks verantwortlich. Ein Neustart seiner Node-Allokation darf Anwendungsanforderungen nicht als neue `sample/deployed`-Container uminterpretieren, Standard-Datenbank-/Redis-Endpunkte einsetzen oder Migrationen erneut ausführen. Die generierte Allokation behält die aufgelöste Anwendungskonfiguration und ihr explizites Quell-Binding bei. Dies steuert die Provisioning- und Migrationsphasen von Omnitron; anwendungseigene Startup-Hooks folgen weiterhin der eigenen Konfiguration der Anwendung und müssen dieselbe Zuständigkeitsrichtlinie einhalten.

Nicht-besitzende Modi gelten nur für lokale Anwendungs-Allokationen, nicht für den Remote-/Cluster-Stack des Controllers. Sie lehnen Infrastruktur-Deklarationen auf Stack-Ebene sowie `serviceOverrides` ab und ignorieren Ökosystem-Standards anderer Stacks; geben Sie Anwendungsverbindungen explizit an. Ein besitzender Stack kann dennoch externe Overrides pro Service verwenden, wenn nur einige Abhängigkeiten extern sind. Die Zuständigkeitsdiagnose unterscheidet diese Fälle von einem nicht verfügbaren Docker-Daemon. Die externe Readiness bleibt **unbekannt**, bis Endpunkt-Erreichbarkeit, Zugangsdaten und Schema durch geeignete Prüfungen verifiziert wurden; das Überspringen des Provisionings ist kein Beweis dafür, dass eine Datenbank bereit ist.

Eine Aktualisierung der Zuständigkeit kann veraltete In-Process-Monitore freigeben, wenn ein Stack nicht-besitzend wird. Sie stoppt oder entfernt keine Container, verändert keine Volumes und führt keine Migrationen aus. Eine Legacy-Allokation mit `managedOrigin`, aber ohne expliziten Zuständigkeitsmodus schlägt sicherheitshalber fehl (Fail-Closed), bis sie migriert wird. Eine ältere, ungebundene generierte Konfiguration lässt sich nicht anhand ihres Namens identifizieren; sie benötigt ein auditiertes Quell-Binding und eine kompatible Runtime. Der neue Generator korrigiert laufende Nodes nicht rückwirkend.

Ein Wartungsstopp mit `--keep-infrastructure` behält ebenfalls eine dauerhafte Aufbewahrungsrichtlinie bei. Der geprüfte Erhaltungsstart überprüft vorhandene native Ressourcen erneut, ohne Setup und Migrationen neu bereitzustellen oder erneut auszuführen. Einfache Starts und Autostart können diese Richtlinie nicht umgehen. Folgen Sie der [Prüfung für den Erhaltungsstart](./cli.md#restart-with-preserved-infrastructure), wenn Sie das beibehaltene Release wieder aufnehmen; wählen Sie eine separat geprüfte Reconciliation nur dann, wenn diese Änderungen beabsichtigt sind.

## Readiness umfasst das erforderliche Service-Setup {#readiness-includes-required-service-setup}

Ein laufender Container, ein erfolgreicher nativer Health-Check und ein abgeschlossenes Service-Setup sind separate Sachverhalte. Omnitron hält alle drei fest. Ein Preset mit `postProvision` muss erfolgreich abgeschlossen sein, bevor die Infrastruktur als bereit (ready) gilt. Die Erstellung von PostgreSQL-Datenbanken und erforderlichen Extensions sowie die Erstellung von MinIO-Buckets mit deaktiviertem anonymem Zugriff sind zwingende Setup-Schritte. Ein Teilerfolg erlaubt es dem Stack nicht, sich als bereit zu melden; die Diagnose identifiziert die fehlgeschlagene Deklaration.

Verwenden Sie `omnitron infra status --stack <project>/<stack>` oder `omnitron stack status <project> <stack>`, um den Setup-Status und den Grund anzuzeigen. Die Console zeigt dieselben Nachweise unter Containers und in der Stack-Infrastruktur an. Die Docker-Health-Spalte bleibt das Ergebnis der nativen Prüfung; dort kann `healthy` neben einem fehlgeschlagenen Setup stehen. `pending` bedeutet, dass das Setup noch nicht abgeschlossen ist, `ready` bestätigt den Abschluss für die beobachtete Container-Generation und `failed` enthält den Grund. Eine fehlende Setup-Beobachtung ist **nicht verifiziert**; ein älterer Daemon oder eine rein native Auflistung kann nicht beweisen, dass das Setup erfolgreich war. Wenn der lokale Daemon nicht verfügbar ist, kennzeichnet das unbeschränkte `infra status` rein native Daten entsprechend.

Ohne `--stack` deckt das Inventar diesen Rechner ab. Mit `--stack example/dev` löst der Controller das öffentliche Projekt und den Stack auf und wählt dann lokale Container anhand ihrer registrierten Ownership-Labels aus. Bei einem Remote- oder Cluster-Stack stammt die Antwort von dessen Nodes. Eine Node, die null Services meldet, wird separat von einer Node ausgewiesen, die ihr Inventar gar nicht gemeldet hat. Eine unvollständige Abdeckung pro Node liefert einen Exit-Code ungleich null und behält die Zeilen der antwortenden Nodes bei. Kann der Controller den angeforderten Stack nicht auflösen, meldet der Befehl den Fehler.

Ein fehlgeschlagenes Setup wird mit begrenztem Backoff wiederholt, solange der native Health-Status dies zulässt. Dadurch wird ein ansonsten gesunder Container nicht neu gestartet. Eine neue Container-Identität, eine neue Neustartzeit oder geänderte Setup-Deklarationen machen die vorherige Bestätigung ungültig. Bei einem Backend-Handoff bleiben die Beobachtungen erhalten; natives Polling kann ein fehlgeschlagenes Setup nicht löschen. Ein älteres Backend erzwingt diese neuen Setup-Diagnosen nach einem Rollback nicht.

Benutzerdefinierte Preset-Hooks müssen idempotent sein und bei jedem Fehlschlag eines erforderlichen Schritts eine Exception werfen. PostgreSQL-Extensions müssen im ausgewählten Image vorhanden sein. Wiederholungen des MinIO-Setups stellen `anonymous=none` selbst für einen Bucket wieder her, der von einer älteren Konfiguration erstellt wurde. Setup-Fehler nutzen Titan-Diagnosen und schwärzen bekannte Service-Zugangsdaten, bevor der Text gekürzt wird. Ein Infrastructure-Readiness-Ergebnis bestätigt weder Anwendungs-Schema-Migrationen noch externe Services oder die End-to-End-Gesundheit der Anwendung; dafür gibt es separate Prüfungen.

Der native Regressionstest `node test/runtime/preset-readiness.mjs dist` (aus `apps/omnitron` nach dem Build) erfordert zwischengespeicherte PostgreSQL- und MinIO-Preset-Images. Er erstellt ausschließlich private Container ohne Netzwerk und ohne veröffentlichte Ports, mit begrenztem CPU-/Speicherverbrauch und arbeitsspeicherbasierten Daten, und entfernt genau diese Container anschließend wieder.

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

- **Preset-Kurzschreibweise** — `{ preset: 'postgres', config?: {...} }`. Die Preset-Registry expandiert dies zu einem vollständigen `IServiceRequirement`.
- **Vollständige Anforderung** — direktes `IServiceRequirement`-Objekt für benutzerdefinierte Services.

### Integrierte Presets {#built-in-presets}

| Preset | Typ | Standard-Ports | Hinweise |
| ------ | --- | -------------- | -------- |
| `postgres` | Datenbank | `5432` | Konfigurierbare Extensions, Datenbanken, Version |
| `redis` | Cache | `6379` | Konfigurierbare Maxmemory-Policy |
| `minio` | Storage | `9000` (API), `9001` (Console) | Buckets, Quota, öffentlich/privat |
| `openresty` | Gateway | `8080` | Bindet `configDir` ein, Lua mit Hot-Reload |
| `tor` | Daemon | konfigurierbar | Unterstützung für Hidden Services |

Presets sind versioniert: Eine Erhöhung der omnitron-Version kann die Preset-Standards ändern, aber jedes Projekt pinnt seine eigene Ökosystem-Konfiguration.

### Legacy-Struktur {#legacy-shape}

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

Funktioniert aus Gründen der Abwärtskompatibilität weiterhin, aber die einheitliche `services: { ... }`-Map ist künftig die kanonische Form.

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

### Kurzschreibweise mit Booleans {#shorthand-booleans}

| Deklaration | Auswirkung |
| ----------- | ---------- |
| `"database": true` | Erstellt automatisch eine Datenbank für diese App im gemeinsam genutzten Postgres; injiziert `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Dialekt-Hinweis (die Preset-Architektur unterstützt Alternativen; derzeit wird nur `postgres` integriert ausgeliefert) |
| `"redis": true` | Weist automatisch einen Redis-DB-Index im gemeinsam genutzten Redis-Container zu; injiziert `REDIS_URL` |
| `"s3": true` | Standard-Bucket auf dem gemeinsam genutzten MinIO (erstellt aus dem mitgelieferten MinIO-Dockerfile, sofern nicht über `image` / `docker.image` gepinnt) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Benannter Bucket mit Quota |

`database.dedicated` und `redis.dedicated` existieren im TypeScript-Interface für zukünftige Kompatibilität, werden aber vom Resolver **nicht gelesen** — jede App in einem Stack teilt sich einen PostgreSQL-Container (getrennte Datenbanken) und einen Redis-Container (getrennte DB-Indizes). Verwenden Sie einen separaten Stack oder einen expliziten `serviceOverrides.external`-Host, wenn eine App einen isolierten Server benötigt.

### Benutzerdefinierte Infrastruktur {#custom-infrastructure}

Für Apps, die Infrastruktur über die Presets hinaus benötigen, deklarieren Sie ein vollständiges `IServiceRequirement` unter `infrastructure: { <name>: {...} }`.

## `IServiceRequirement` — die universelle Struktur {#iservicerequirement--the-universal-shape}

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

| Template | Wird aufgelöst zu |
| -------- | ----------------- |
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

Die App erhält beim Start ein literales `SEARCH_URL=http://localhost:9200` und `SEARCH_API_KEY=<decrypted value>`.

### Netzwerkmodi {#network-modes}

Mit `networkMode` lässt sich eine einzige Deklaration je nach Umgebung unterschiedlich provisionieren:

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

Legen Sie `networkMode` auf Stack-Ebene oder über eine Umgebungsvariable fest; der Resolver wählt die passende Variante aus.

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

Das **Infrastructure Gate** (`infrastructure-gate.ts`) blockiert den App-Start, bis jeder Service mit `critical: true` healthy ist. Nicht-kritische Services werden nach dem Best-Effort-Prinzip behandelt.

## Stack-weite Overrides {#stack-level-overrides}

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

Struktur von `IServiceOverride`:

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — deaktiviert das Provisioning und verweist auf einen bestehenden Server.
- `docker: { ... }` — überschreibt die Docker-Konfiguration.
- `bareMetal: { ... }` — überschreibt die Bare-Metal-Konfiguration.
- `startupTimeout?: number` — überschreibt das Timeout für die Start-Readiness (ms).
- `disabled: true` — überspringt diesen Service für diesen Stack vollständig.

Overrides können mithilfe von `<appName>/<serviceName>`-Schlüsseln auch auf App-Ebene eingegrenzt werden:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker-Provider {#docker-provider}

Docker ist der Standard für `dev`- / `test`-Stacks. Der Provider:

1. Lädt das Image herunter (falls nicht lokal vorhanden).
2. Erstellt das Container-Netzwerk, falls es fehlt.
3. Startet den Container mit den deklarierten Ports / Volumes / Umgebungsvariablen.
4. Pollt den Docker-Healthcheck, bis der Container „healthy“ ist (oder `startupTimeout` abläuft).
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

### Container-Ressourcenlimits {#container-resource-limits}

`docker.resources` gilt über denselben Allokator sowohl für Service-Container als auch für Docker-Anwendungen:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Speichergrößen verwenden die Binäreinheiten von Docker. Ein positives RAM-Limit oder eine Reservierung muss mindestens 6 MiB betragen; eine Reservierung darf ein hartes Limit ungleich null nicht überschreiten. Die Reservierung ist ein weiches Ziel (Soft Target), keine harte Obergrenze. Ein Wert von null für Arbeitsspeicher oder CPU hebt das jeweilige Limit auf; Swap wird dadurch nicht konfiguriert. CPU-Werte müssen endlich, nicht-negativ und exakt in Nano-CPUs darstellbar sein. Eine Shared-Memory-Größe von null wählt den Standardwert von Docker. Ein auf oberster Ebene gesetztes `docker.shmSize` überschreibt `docker.resources.shmSize`.

Die Validierung erfolgt vor dem Erstellen von Netzwerken, Volumes oder Containern. Nach der Erstellung prüft Omnitron die tatsächliche Docker-`HostConfig`, einschließlich CPU-Quota-Überschreibungen; ein Desired-Spec-Label allein ist kein Nachweis dafür, dass die Limits durchgesetzt werden. Dieselbe Beobachtung fließt in die Infrastruktur-Reconciliation und die Handoff-Übernahme ein.

**Bestehende Deployments:** Frühere Versionen konnten Ressourcendeklarationen beibehalten, ohne sie an Docker weiterzugeben. Die Reconciliation meldet solche Container nun als neu zu erstellen, einschließlich zustandsbehafteter (stateful) Services. Prüfen Sie vor einem Wartungsfenster den Plan, die benannten Volumes, die Image-Pins und die tatsächlichen Limits. Ein Backend-Handoff muss eine nicht übereinstimmende Infrastruktur ablehnen, anstatt sie stillschweigend zu akzeptieren; neue Container-IDs sind zu erwarten, wenn eine Neuerstellung erforderlich ist. Bestehende benannte Volumes werden wiederverwendet, der Austausch des Containers unterbricht jedoch den Service.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Benannte Volumes werden bei Bedarf erstellt und überdauern Container-Neustarts. Bind-Mounts lesen Host-Pfade unverändert.

## Bare-Metal-Provider {#bare-metal-provider}

Deklarieren Sie für `prod`-Stacks (oder überall dort, wo Sie kein Docker möchten) Bare-Metal-Provisioning-Hinweise. Diese teilen Omnitron mit, wie der Service auf dem Ziel-Host installiert, lokalisiert und validiert wird:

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

Für einen externen Host, den Sie nicht selbst verwalten, sollten Sie stattdessen ein Stack-`serviceOverride` mit `external: { host, ports }` (siehe unten) verwenden – dadurch wird das Provisioning deaktiviert und lediglich die Verbindung hergestellt.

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

Hier gibt es keinen Service-Discovery-Layer (keinen `consul`- oder `k8s`-Provider) – die Bare-Metal-Konfiguration beschreibt die Installation sowie das Layout auf dem Datenträger. Aktive externe Endpunkte werden über `serviceOverrides.external` angebunden.

### Host-Pakete verfolgen {#tracking-host-packages}

Deklarieren Sie Host-Abhängigkeiten unter der Bare-Metal-Variante, die sie verwendet. Beispielsweise kann ein Service, der einen System-Tor-Proxy nutzt, das stabile Release der Host-Distribution verfolgen.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Das optionale HTTPS-Repository wählt seinen `<VERSION_CODENAME>/main`-Binärkanal aus. Konfigurieren Sie es auf dem Node mit einem bereichsbezogenen `Signed-By`-Schlüssel. Ohne Repository wählt die APT-Policy des Hosts den Kandidaten aus. Eine systemd-Abhängigkeit wie `Requires=tor@default.service` regelt die Startreihenfolge von Services und enthält keine Paketversionsbeschränkung.

`omnitron infra inspect <project>/<stack>` liest lokale Paketindizes und meldet installierte und verfügbare Kandidatenversionen, Paket-Holds sowie Quellenabweichungen. Administratoren können dieselben Nachweise in der Console unter **Stacks → Diagnose → Inspect hosts** einsehen. Das Stack-Provisioning aktualisiert Paketlisten in einem unprivilegierten privaten `0700`-APT-Statusverzeichnis, bevor Versionen aufgelöst werden. Die Vorschau listet alle neuen transitiven Abhängigkeiten auf. Das Provisioning prüft die Auswahl erneut und verweigert Entfernungen, Downgrades, Änderungen an anderen installierten Paketen oder eine veränderte Abhängigkeitsmenge. Maintainer-Skripte von Paketen können Services neu starten; prüfen Sie ein Live-Upgrade daher in einem Wartungsfenster. Paketprüfungen laufen bei der Inspektion und beim Provisioning. Konfigurieren Sie eine geplante Patch-Wartung auf dem Host, wenn Sie Updates zwischen Deployments benötigen.

Für Bare-Metal-Services, die als verifizierte Archive statt als Distributionspakete ausgeliefert werden, deklarieren Sie `binaryRelease` (`name`, `version`, `executables` sowie pro Architektur `archives[arch]` mit `url`, `sha256` und optionalem `directory`). Das Provisioning verifiziert den Archiv-Digest und entpackt ausführbare Dateien unter `/opt/omnitron/binaries/<name>/<version>` mithilfe des Python-3.9+-Verifizierers des Hosts.

Das Docker-Preset `tor` hat einen separaten Paket-Lebenszyklus. Sein Alpine-3.24-Entrypoint löst Tor beim Start aus dem stabilen Zweig auf, auch wenn im Container bereits ein Paket installiert ist. Laufende Prozesse behalten ihre aktuellen Binärdateien bis zum Neustart. Inspizieren Sie den System-Proxy und das Onion-Gateway unabhängig voneinander.

## Container-Status {#container-state}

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

Health ist nur dann ein aktueller Docker-Probe, solange der Container `running` ist. Ein gestoppter, pausierter oder neu startender Container meldet seinen Lebenszyklusstatus und `health: none`; der gespeicherte Probe von Docker aus dem vorherigen Lauf wird nicht als aktuelles Ergebnis wiederverwendet. `startedAt` und `healthCheck` (`{ completedAt, exitCode }`) werden auf `IStackInfraStatus['services'][name]` nur dann befüllt, wenn der Container `running` ist, `exitCode` ein sicherer Integer ist und ein Vergleich mit Nanosekunden-Präzision bestätigt, dass `completedAt >= startedAt` gilt – Probes aus einer früheren Container-Inkarnation werden selbst innerhalb derselben Millisekunde verworfen. `healthCheck` sind Diagnose-Metadaten für den zuletzt abgeschlossenen nativen Probe (getrennt vom aggregierten `health`, und sie können sich über mehrere Abfragen hinweg wiederholen, solange kein neuerer Probe abgeschlossen wurde). Preservation-Admission und `doctor` (`infra.health-probe`) erzwingen frische native Probes: Der aggregierte `healthy`-String von Docker reicht nicht mehr aus, wenn der zuletzt abgeschlossene Probe für das aktuelle `(containerId, startedAt)` fehlt, veraltet ist (standardmäßig älter als 60 Sekunden oder `interval + timeout`) oder fehlgeschlagen ist (`exitCode !== 0` oder `failingStreak > 0`); der Preservation-Preflight blockiert mit `probe-unverified`. Exit-Fehler, OOM-Kills und ihre Ursachen bleiben in `error` verfügbar. Dieselbe Auswertung speist CLI, Console (**Not ready**) und Topologie.

Nach einem Neustart des lokalen Docker-Daemons werden beibehaltene `always`-/`unless-stopped`-Container, die mit dem Exit-Code `255` beendet wurden, automatisch wiederhergestellt, wenn ein Geschwister-Container innerhalb von zwei Minuten neu gestartet wurde, und ein neu geladenes Checkout-Gateway überprüft seine gemounteten Verzeichnisbäume und Lua-Bytes gegen Ersatz-Worker (verwenden Sie `omnitron stack revalidate --checkout-restart` oder `xec update revalidate`, um ältere Backends zu überbrücken).

## Reconcile-Schleife {#reconcile-loop}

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

Nach dem erneuten Einlesen der Projektkonfiguration löst das Starten eines
gestoppten oder fehlgeschlagenen Stacks die aktuelle Infrastrukturdeklaration
erneut auf. Der lokale Manager und der empfangende Node wenden diesen Plan über
denselben Provisionierungspfad an. Ein vorhandener Observer wird wiederverwendet;
seine erste Deklaration dient nicht als dauerhafter Cache. Das Starten eines
bereits laufenden Stacks bleibt idempotent und spielt keine Konfigurationsänderungen
aus.

Ein geändertes Image, Environment, Mount, Command oder ein geänderter nativer
Health-Check durchläuft den regulären Spezifikationsabgleich. Nur betroffene
Container werden neu erstellt; unveränderte Services behalten ihre nativen
Identitäten. Benannte Volumes bleiben erhalten. Eine Änderung am Datenbank- oder
Bucket-Setup macht das vorherige Readiness-Ergebnis ungültig, selbst wenn die
Container-Spezifikation unverändert bleibt, und das erforderliche Setup muss
erneut erfolgreich durchlaufen. Ein Container-Austausch kann den betroffenen
Service unterbrechen: Planen Sie diese Unterbrechung ein und prüfen Sie die
Daten- und Schema-Kompatibilität, bevor Sie eine geänderte Deklaration anwenden.

Der vollständige Kandidat wird aufgelöst, bevor die vorherige Definition ersetzt
wird. Frühere Health-Sweeps, nativer Abgleich und Endpoint-Bereinigung laufen
zuerst leer. Gleichzeitige Provisionierung, Stopps, Ownership-Aktualisierungen
oder Backend-Übergaben können eine widersprüchliche Operation für denselben Stack
nicht stillschweigend bestätigen. Ein fehlgeschlagener Wiederholungsversuch
behält den Observer und den akzeptierten Sollzustand für Diagnose und erneute
Versuche bei. Eine ungültige Auflösung lässt die vorherige Definition intakt.

Das Entfernen einer Deklaration gibt deren Observer frei; es löscht **nicht**
den Container oder seine Daten. Eine explizite Entfernung erfordert weiterhin
den regulären geprüften Stop-Pfad für die vom Stack verwalteten Ressourcen. Eine
reine Monitoring-Ownership-Aktualisierung bleibt ebenfalls getrennt: Sie kann
die Spezifikation eines beibehaltenen Containers nicht ändern.

Führen Sie nach dem Build `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
aus `apps/omnitron` aus, um native Rekonfiguration, idempotente Wiederholung
und geprüften Stop/Start mit einem beibehaltenen Volume-Sentinel zu testen. Das
Test-Fixture verwendet zwei isolierte Container aus dem zwischengespeicherten
`alpine:3.24`, gibt keine Ports frei und entfernt nach der Verifizierung nur
seine eigenen Container und das temporäre Volume.

### Ein von Ihnen gestoppter Container kehrt zurück {#a-container-you-stopped-comes-back}

Dies ist der Ablaufzweig, auf den Betreiber zuerst stoßen und der leicht mit
etwas anderem verwechselt wird. **Ein deklarierter Service, der nicht läuft,
wird innerhalb eines Ticks wieder gestartet** — bis zu 30 Sekunden nachdem Sie
ihn gestoppt haben, wirkt `docker stop` wie rückgängig gemacht. Der Daemon
protokolliert `Service not running — auto-restarting`.

Dies sollten Sie wissen, bevor Sie versuchen, einen Ausfall gegen die
Infrastruktur zu reproduzieren: `docker stop sample-dev-redis` hält nur bis zum
nächsten Reconcile-Tick an, anstatt den Service dauerhaft unten zu halten. Der
eigene `RestartCount` des Containers bleibt `0` — Docker war es nicht — während
sich `StartedAt` verschiebt; daran unterscheiden Sie dies von einer
Docker-Restart-Policy. Um einen Service dauerhaft angehalten zu lassen, stoppen
Sie ihn über `omnitron infra down` (was eine deklarierte Absicht ist und kein
Drift, den der Reconciler korrigiert), oder betreiben Sie einen Wegwerf-Container,
den der Daemon nicht verwaltet.

### Wann die Versuche eingestellt werden {#when-it-stops-trying}

Ein fehlgeschlagener Neustart geht in ein exponentielles Backoff über:
30 Sekunden, mit Verdopplung bis zu einer Obergrenze von 15 Minuten. Die
Wiederherstellung eines laufenden **unhealthy** Containers nutzt dieselbe
Verzögerung und zählt jeden Neuerstellungsversuch, einschließlich einer
erfolgreichen Erstellung, deren neuer Container nicht healthy geworden ist.
`starting`, unbekannter Health-Zustand und ein erfolgreicher Create-Aufruf gelten
nicht als Wiederherstellung. Ein laufender Container, der als `healthy`
beobachtet wird (oder keine native Probe deklariert) und bei dem kein
erforderliches Setup fehlgeschlagen ist, setzt die Verzögerung zurück. Das
Backoff bleibt im Diagnoseprotokoll des Daemons sichtbar.

Die Wiederherstellung bei Zustand unhealthy erfordert sämtliche der folgenden
Bedingungen:

- Unterschiedliche abgeschlossene, fehlgeschlagene Docker-Probes für dieselbe
  vollständige Container-ID und denselben `StartedAt`-Wert; das erneute Einlesen
  eines zwischengespeicherten Ergebnisses zählt nicht als weiterer Fehlschlag.
- Mindestens 60 Sekunden seit der ersten gültigen Beobachtung dieser Inkarnation
  als unhealthy, mit einem neuen Fehlschlag zum oder nach dem Fristzeitpunkt.
- Eine letzte Probe, die nicht älter als 60 Sekunden ist und weder in der
  Zukunft noch vor dem aktuellen Container-Start liegt. Fehlende oder ungültige
  native Nachweise belassen den Container an Ort und Stelle und protokollieren,
  warum die Wiederherstellung wartet.
- Eine abgelaufene Wiederholungsverzögerung sowie eine frische native Inspektion
  unmittelbar vor der Entfernung. Ein wiederhergestellter, neu gestarteter oder
  ersetzter Container hebt diese Entscheidung auf.

Dockers eigener Zustand `restarting` wird seiner nativen Restart-Policy
überlassen. Automatische Health-Wiederherstellung und reguläre Provisionierung
nutzen dasselbe Mutations-Lock pro Container, und beide laufen leer, bevor die
Monitoring-Ownership übergeben wird. Nur die exakte native ID mit passenden
Omnitron-Zuweisungs-Labels kann entfernt werden. Die Ausgabe von Probe-Befehlen
wird aus `healthCheck` ausgeschlossen; die Metadaten enthalten ausschließlich
Abschlusszeitpunkt und Exit-Code, sodass über dieses Diagnosefeld keine
Befehlsausgabe nach außen dringen kann.

Bei einer Backend-Übergabe bleiben native Fehlernachweise und
Wiederholungsverzögerungen erhalten. Der Import eines älteren Snapshots startet
ein neues Bestätigungsfenster: Historische Poll-Zähler können keine
unterschiedlichen Fehlschläge belegen. Ein Rollback auf ein älteres Backend
stellt die Recovery-Policy jener Version wieder her; die neueren
Sicherheitsgarantien bleiben dabei nicht erhalten.

Um die realen Probe-Zeitstempel von Docker und die verstrichene Schonfrist zu
verifizieren, führen Sie nach dem Build `node test/runtime/native-health-recovery.mjs dist`
aus `apps/omnitron` aus. Der Test verwendet ein zwischengespeichertes
`alpine:3.24`-Image in einem Wegwerf-Container mit 0,25 CPU, 32 MiB
Arbeitsspeicher sowie ohne Netzwerk, Ports oder Volumes. Er beobachtet den
tatsächlichen Fehlschlag und die Wiederherstellung mindestens 60 Sekunden lang und
entfernt anschließend nur seinen eigenen Container.

## Phantom-Endpoint-Janitor {#phantom-endpoint-janitor}

Apps, die abstürzen oder entfernt werden, hinterlassen veraltete Env-Injektionen
im State-Store. Der Phantom-Janitor bereinigt diese:

- Endpoints, die nur noch von entfernten Apps referenziert werden → als
  Phantom markiert.
- Phantom-Endpoints, die älter als das Aufbewahrungsfenster sind, werden aus
  dem State-Store entfernt.
- Zugrundeliegende Docker-Container werden nicht entfernt, sofern dies nicht
  ausdrücklich angefordert wird (Betreiber möchten möglicherweise die Daten
  behalten).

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

Der String vor `:` ist der logische Name, der in Templates verwendet wird;
`{ secret: 'X' }` verweist auf einen Schlüssel im verschlüsselten Secret-Store
des Daemons (`omnitron secret set X ...`). Secrets werden **erst zum
Injektionszeitpunkt** aufgelöst — und niemals auf die Festplatte geschrieben.

## Health-Checks pro Service {#health-checks-per-service}

Ein Health-Check ist ein einzelnes diskriminiertes `{ type, target }`-Paar und
keine Reihe verschachtelter Probe-Blöcke:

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
JSON-RPC-2.0-Daemons und RPC-Nodes). Das Infrastructure-Gate nutzt diese, um
zu entscheiden, wann das Start-Gate für abhängige Apps freigegeben wird.

### Begrenzte JSON-RPC-Probes und private Probe-Konten {#bounded-jsonrpc-probes}

JSON-RPC-Health-Checks behalten ihren bestehenden `CMD-SHELL`-Befehl und
`containerSpecHash`, sofern Sie sich nicht explizit für `boundedProbe: true`
entscheiden (ein explizites `docker.healthCheck` hat immer Vorrang). Das
Umschalten von `boundedProbe` ändert den unveränderlichen Docker-Health-Check
und erfordert in beiden Richtungen einen geprüften Container-Austausch
(`--infrastructure preserve` lehnt Spezifikationsabweichungen ab):

- **Budgetierte Timeouts & sichere `curl`-Flags:** Erfordert einen äußeren
  Docker-`timeout >= 2ms` (Standard `'10s'`). Omnitron budgetiert die gesamte
  Übertragungszeit auf 80 % des Docker-Timeouts und das Connect-Timeout auf die
  Hälfte davon bis maximal `2s` (mindestens `1ms`; z. B. `10s` → `2s` Connect,
  `8s` `--max-time`) und führt `curl -q -sf --globoff --noproxy '*'` aus
  (deaktiviert `.curlrc`, Proxys und URL-Globbing). Ohne `requireResult` ersetzt
  es die äußere Shell durch `exec curl ... --output /dev/null`.
- **Strikte JSON-RPC-2.0-Validierung (`requireResult: true`):** Erfordert
  `boundedProbe: true`, `curl` 8.4+ und `jq` im Container. Begrenzt die
  Antwortgröße über `--max-filesize 65536` (64 KiB) und prüft curl-Exit-Code
  `0`, HTTP `200` sowie ein einzelnes JSON-RPC-2.0-Objekt (`jsonrpc == "2.0"`,
  `id == "health"`, kein `error`-Feld, `has("result")`, `.result != null` —
  `false` und `0` sind gültig — sowie endliche Zahlen). Fehlendes `jq` lässt die
  Probe fehlschlagen; Antwortrumpf und Parse-Fehler werden verworfen, damit
  keine Probe-Ausgabe nach außen dringen kann.
- **Über den Vault provisionierte Probe-Zugangsdaten (`probeNetrcFile` / `probeNetrcAuth`):**
  Provisionieren oder rotieren Sie Zugangsdaten mit
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  wodurch `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` in einem
  `0700`-Verzeichnis) geschrieben wird. Mounten Sie das **übergeordnete
  Verzeichnis** schreibgeschützt (`readonly: true`, niemals ein direktes
  Datei-Bind, da dies den alten Inode über atomare Rotationen hinweg fixiert) in
  `docker.volumes`, setzen Sie anschließend
  `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true` und lassen Sie
  Inline-`auth` weg. Cookie-authentifizierte Daemons erfordern ein
  benutzerdefiniertes `command` oder `docker.healthCheck`.

## API-Gateway-Integration {#api-gateway-integration}

Wenn `gateway` konfiguriert ist (Preset oder benutzerdefiniert), materialisiert
Omnitron eine OpenResty-Konfiguration aus Ihrem `configDir` zusammen mit
automatisch generierten Upstream-Maps (gerendert von `gateway-render.ts` und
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

Das bedeutet, dass Ihr App-Prozess den Port wechseln kann, ohne dass sich die
vom Betreiber geschriebene nginx-Konfiguration ändert — die generierte
Upstream-Map verweist stets auf den aktuellen Standort. Setzen Sie
`GATEWAY_UPSTREAM_TRANSPORT=unix`, wenn Sie an lokale Unix-Domain-Sockets
routen; Omnitron öffnet bedingte Host-TCP-Firewallregeln nur dann, wenn
TCP-Upstreams diese erfordern.

## Host-eigener öffentlicher Ingress {#host-owned-public-ingress}

Für mandantenfähige Produktions-Linux-Hosts betreibt `OmnitronInfra` einen
öffentlichen OpenResty-Container unabhängig von Applikations-Stacks und
Daemon-Neustarts. Er trägt dedizierte `omnitron.host-ingress.*`-Labels und
lässt `omnitron.managed`, Projekt- und Stack-Labels bewusst weg, sodass
Stack-Teardowns und ein reguläres `infra down` ihn niemals auswählen. Zustand
und private unveränderliche Zertifikats-Snapshots liegen in
`~/.omnitron/host-ingress` (mit restriktiven Berechtigungen sichern); die
Veröffentlichung nutzt `--pull never` gegen ein über `@sha256:...`-Digest
gepinntes Image, ein Linux-`flock`-Lock sowie begrenzte Container-Limits (`1`
Worker, `1` CPU, `256 MiB` RAM, `64` PIDs, `64 MiB` tmpfs).

Konfigurieren Sie den Host einmalig (Einstellungen sind nach der Konfiguration
unveränderlich; der Control-Listener bindet ausschließlich an `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` legt `image` (`openresty/openresty@sha256:...`), `httpPort`,
`httpsPort`, `controlPort`, `certificateRoot` und `proxyPolicy` fest
(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }`
oder `{ "mode": "direct", "trustedCidrs": [] }`). Unbekannte HTTP-Hosts und
unbekannte TLS-SNI werden abgewiesen.

Applikationen veröffentlichen Routen über Compare-and-Swap-Generationen, die
über das vollständige `(project, stack, app)`-Owner-Tupel geschlüsselt sind
(`expectedGeneration: null` nur bei der ersten Veröffentlichung; Upstreams sind
auf die Literale `127.0.0.1` oder `::1` beschränkt; `maxBodyBytes` beträgt
standardmäßig `16 MiB` mit Grenzen von `1–128 MiB`):

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron --json infra ingress status` | Schreibgeschützter Status: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Schreibgeschützte Zulassungsprüfung (Eigentümerschaft, reservierte Ports, Schema, Zertifikat-SAN/Schlüssel-Übereinstimmung; meldet `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Unveränderliches Staging + echtes `nginx -t` ohne Veränderung von `current` (`nativeConfigValidated: true`, gibt `ownerRevision` zurück) |
| `omnitron --json infra ingress apply <manifest>` | Atomare Symlink-Veröffentlichung + Loopback-Generationsbestätigung (unterstützt `preparedOwnerRevision` und initiales Legacy-`takeover`) |
| `omnitron --json infra ingress remove <manifest>` | Einen `(project, stack, app)`-Owner entfernen und andere Mandanten intakt lassen |
| `omnitron --json infra ingress restore <manifest>` | Einen Owner auf `fromGeneration` zurücksetzen, abgesichert durch `expectedGeneration` + `expectedOwnerRevision`, ohne andere Mandanten zu beeinträchtigen |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Die initiale Legacy-Origin-Übergabe mit Sequenz 1 zurückrollen, bevor ein zweiter Mandant beitritt |
| `omnitron --json infra ingress recover` | Ein unterbrochenes Veröffentlichungs- oder Takeover-Journal nach einem Absturz abschließen oder zurückrollen |

Um einen Mandanten während eines Deployments in den Wartungsmodus zu versetzen,
ohne andere Mandanten zu stören, behalten Sie dessen Domains, TLS und
`reservedPorts` bei und ersetzen seine Locations durch
`[{ "path": "/", "deny": 503 }]` (liefert `503`, `Retry-After: 60`,
`Cache-Control: no-store`). Für die initiale Migration von einem
App-eigenen Host-Network-Origin übergeben Sie beim ersten `validate`/`apply`
einen `takeover`-Deskriptor (`containerId`, `containerName`, `expectedLabels`
und gepinnten Leaf-DER-`certificateSha256`-Probe);
`stack start --infrastructure preserve --dry-run` verfolgt den verifizierten
Vorgänger unter `retainedIngress`. Ein vollständiges `stack stop` kann das
Entfernen des ursprünglichen Projekts nun abschließen, nachdem dessen Routen
zurückgezogen wurden, indem es die spätere aktive Serving-Generation, den
aktiven Host-Proxy und die abgelöste Vorgänger-Identität verifiziert und
gleichzeitig eine automatische Neuerstellung während eines unvollständigen Stopps
blockiert. Siehe [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-INGRESS.md).

## Storage-Roots und Batch-Reservierungen {#storage-roots-and-batch-reservations}

Langlaufende Jobs, die lokale Volumes oder MinIO-Object-Storage vergrößern,
können Kapazität über Controller-eigene SQLite-Reservierungen koordinieren,
statt um freien Speicherplatz zu konkurrieren. Speichern Sie die
instanzlokalen Dateisystem-Identitäten (`device` + `inode`) für VM-Images,
Backing-Storage und Scratch-Verzeichnisse mit
`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)`
(Initialwerte können über `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` und `OMNITRON_STORAGE_SCRATCH_ROOT` vorbelegt
werden, werden unter `SavedDaemonConfig.storageRoots` persistiert und niemals
in RPC-Daemon-Einstellungen offengelegt). Auf einem verwalteten Master-Daemon
mit konfigurierten virtuellen Storage-Roots aktivieren dieselben Roots auch den
[Reserveschutz für Controller-Metriken](./observability.md#metric-persistence-and-confirmation).

Zwei öffentliche Subpaths stellen die gemeinsamen Zulassungs- und Budget-Helfer
bereit:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError`, sowie die
  Typen `StorageDeclineOptions`, `StorageRecoveryOptions`, `StorageJobKey`,
  `StorageRecovery`) — reserviert Spitzenwachstum über gemeinsame Devices,
  Pro-Mount-Limits und VM-/Backing-/Scratch-Roots (unter Berücksichtigung von
  `2x`-Wachstum bei `minio-data`), übermittelt jeden Batch gegen eine frische
  Beobachtung (`OmnitronInfra.observeStorage`, `reserveStorage`, `submitStorage`,
  `settleStorage`) und behält ausstehende Tickets über Controller-Neustarts
  hinweg bei. Übergeben Sie `observedSettlement: true` an `StorageBatch`, um
  exakte Ticket-Gleichheit bei `submitStorage`/`settleStorage` sowie eine frische
  Post-Write-Beobachtung (`settleStorage({ ticket, outcome, snapshot })`)
  passend zum aktuellen Owner und zur aktuellen Topologie zu verlangen, bevor
  Kapazität freigegeben wird (wenn ein Legacy-Controller `observedSettlement: true`
  auf dem zurückgegebenen Lease weglässt, bricht `runStorageBatch` die nicht
  übermittelte Reservierung ab und gibt `{ state: 'reconcile', batch }` zurück,
  statt auf einen ungeschützten Schreibvorgang zurückzufallen). Versionierte
  Batches senden ein 64-Hex-`jobVersion` und `withdrawalDigest` bei
  `reserveStorage` (erfordert `snapshot.readyDecline === true`, wenn
  `withdrawalDigest` gesetzt ist) und verifizieren `outstandingVersionDigest`,
  `withdrawalDigest` und `outstandingTopology` über `storageStatus` sowohl nach
  `reserveStorage` als auch nach `submitStorage`, bevor sie beanspruchen/ausführen
  oder abrechnen. Vor der Vorbereitung eines Runtime-Neustarts, eines
  Rollback-Holds oder einer Backend-Übergabe ruft `OmnitronDaemon`
  `StorageAdmission.assertDrained()` auf und verweigert die Übergabe, solange
  noch ein Storage-Hold nicht abgerechnet ist. Nach einer verlorenen Antwort
  gleichen Sie über `OmnitronInfra.storageStatus` ab, bevor Sie erneut
  abrechnen oder übermitteln.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`) — berechnet die Reserve pro Dateisystem
  (1/64 der Kapazität, begrenzt auf 1–8 GiB) sowie den MinIO-Schreib-Headroom
  (1 % Untergrenze plus 1 GiB für Teile unbekannter Größe oder `2x` für Teile
  bekannter Größe). In der Console lesen **Containers → Check space** und
  `omnitron doctor --volumes-only` genau diese Margen aus.

### Vertrauenswürdige Storage-Jobs und begrenztes lokales Journal {#trusted-storage-jobs}

Für vertrauenswürdige Scheduler, die Worker-Abstürze ohne doppelte Ausführung
oder vorzeitige Freigabe reservierter Kapazität überstehen müssen, kombinieren
Sie `openStorageJournal` mit `bindStorageJob` (siehe
[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/docs/storage-jobs.md)):

- **Policy-Pinning (`StorageJobPolicy`)**: pinnt `project`, `stack`, `job`,
  `expectedOwner`, bis zu `32` eindeutige `(service, role)`-Ziele (`role` in
  `'postgres-data' | 'postgres-wal' | 'minio-data'`, 64-Hex-`containerId`,
  `startedAt`, absoluter `mount`, positives `maxBytes`) und optionales
  `maxScratchBytes`. Jeder `'postgres-data'`-Pin erfordert einen passenden
  `'postgres-wal'`-Pin für denselben `service` (und umgekehrt).
- **Runtime- und Dateisystem-Invarianten (`openStorageJournal`)**: lädt
  `node:sqlite` lazy und erfordert **POSIX + `node:sqlite` mit `enableDefensive`
  und `StatementSync.prototype.iterate`** (getestete Baseline: **Node.js
  24.13.0**). Der Journal-Pfad muss ein symlink-freier kanonischer Pfad in
  einem `0700`-Verzeichnis im Besitz von `process.getuid()` sein, mit einer
  `0600`-Single-Link-Datei (`umask 077` empfohlen) und einem stabilen 32-Byte-`integrityKey`,
  der außerhalb von SQLite gespeichert wird (bei `close()` genullt). Übergeben
  Sie `create: true` **einmalig** während der Bereitstellung und lassen Sie es
  bei regulären Starts weg. Alle Metadaten und Pro-Slot-Datensätze sind auf
  feste Breite gepaddet und mit HMAC-SHA256 versiegelt, sodass terminale Updates
  die Datenbank bei voller Kapazität niemals vergrößern und keine Klartext-Business-IDs,
  Owner, Mounts oder Hashes auf der Festplatte erscheinen.
- **Begrenzte Kapazität (`StorageJournalFullError`)**: `maxEntries` beträgt
  standardmäßig `1024` Lifetime-IDs (einschließlich abgerechneter und
  zurückgerollter Einträge). `store.capacity()` meldet `{ limit, used,
  remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }` — bei
  `maxEntries = 1024` beträgt `maxDatabaseBytes` `8.25 MiB`
  (`(maxEntries + 32) * 8192`), `settlementReserveBytes` beträgt `17.5 MiB`
  (`2 * maxDatabaseBytes + 1 MiB`) und `quotaBytes` beträgt `25.75 MiB`. Das
  Ausschöpfen des ID-Budgets oder des Dateisystem-Quotas wirft
  `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`,
  `reason: 'limit' | 'storage'`).
- **Ausführung, Rückzug und Fenced Recovery**: Rufen Sie
  `store.approve(approval)` nur für eine zuvor ungesehene autorisierte Operation
  auf, persistieren Sie den zurückgegebenen `StorageJobKey` und führen Sie
  `jobs.run(key.id)` aus. `run(id)` verwendet `observedSettlement: true`,
  verifiziert vor der Ausführung den aktuellen Owner, die persistierte
  Job-Version, den Rückzugsnachweis und die Storage-Topologie und gibt bei
  jedem unsicheren Ergebnis `{ state: 'reconcile', batch }` zurück. Öffnen Sie
  das Journal nach einem Neustart erneut ohne `create: true`, verifizieren Sie
  `store.matchesApproval(reconstructed, savedKey)` und rufen Sie
  `jobs.reconcile(savedKey.id)` auf — `reconcile` reserviert, übermittelt oder
  führt niemals neue Arbeit aus und ruft niemals `approve()` auf.
  - **`store.declineReady(options: StorageDeclineOptions)`**: überführt einen
    nicht beanspruchten `'ready'`-Eintrag atomar in `'withdrawn'`
    (`StorageJobEntry['state']`), übermittelt
    `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })`
    und gibt erst `true` zurück, nachdem bestätigt wurde, dass der Controller
    `declined` bei `revision + 1` ohne Applikations-Quittung aufgezeichnet hat
    (`StorageJobJournal.withdrawalDigest?` liefert den Proof-Digest). Eine
    fehlende Bestätigung hält die Verpflichtung offen.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**: Notfall-Einmalversuch
    zur Abrechnung eines nachweislich committeten, abgelaufenen, übermittelten,
    versionierten Jobs nach einem unerwarteten Owner-Verlust unter einem strikt
    neueren `successor`-Ausführungs-Grant (höhere Epoche und identischer
    Root-Policy-Digest). Erfordert `readFence(key)` mit Rückgabe eines
    `StorageRecovery` (`outcome: 'committed'`, `successor`, 64-Hex-`fenceDigest`),
    zwei frische Beobachtungen nach Ticket-Ablauf unter `successor`,
    unveränderte Storage-Topologie und zeichnet eine dauerhafte
    `minimumEpoch`-Untergrenze im Ledger auf.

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

Bei der Migration eines Stacks weg von Legacy-Host-eigener Infrastruktur
(`postgres`, `minio`, `nominatim`) läuft `OmnitronRetainedBindings`
(`omnitron retained-bindings`) über den lokalen Unix-Socket als explizites
Custodian-Protokoll mit bilateraler Ed25519 + X25519 ECDH-ES/A256GCM-Versiegelung:

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron retained-bindings identity` | Die Custodian-Public-Key-Identität für die bilaterale Versiegelung ausgeben |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Ein geprüftes Legacy-Binding-Ticket gegen seinen exakten Deklarations-Digest genehmigen |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Eine genehmigte Binding-Capsule versiegeln oder auf eine neue Ausgabedatei anwenden |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Ein zuvor genehmigtes Binding-Ticket widerrufen |

## CLI-Oberfläche {#cli-surface}

| Befehl | Auswirkung |
| ------- | ------ |
| `omnitron infra up` | Gesamte Infrastruktur bereitstellen |
| `omnitron infra down` | Eigene Standalone-Container anhand ihrer beobachteten Docker-IDs stoppen und entfernen. Ihre Volumes bleiben erhalten. Das veraltete Flag `--volumes` gibt einen Fehler zurück. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Lokales Host-Inventar oder die beobachteten Container und die Einrichtung des ausgewählten Stacks |
| `omnitron infra logs [service] [-f] [-n N]` | Container-Logs fortlaufend ausgeben |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Die PostgreSQL-Shell des lokalen Stacks öffnen oder einmalig SQL ausführen. Der Befehl gibt den Exit-Status des Clients zurück. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Die Redis-Shell des lokalen Stacks öffnen oder einen Redis-Befehl in der ausgewählten Datenbank ausführen. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Migrationen für einen registrierten Stack prüfen, ausführen oder inspizieren (einschließlich vorbereiteter lokaler Release-Migrationen mit `--release --ledger`) oder Standalone-Workspace-Migrationsskripte in Abhängigkeitsreihenfolge ausführen. Siehe [Datenbankmigrationen](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Eigene Standalone-Container neu erstellen und ihre vorhandenen Volumes wiederverwenden. |

Wenn mehrere Stacks denselben Service auf einem Host betreiben, wählen Sie den besitzenden Stack explizit aus. Die CLI gleicht die Projekt- und Stack-Labels ab und öffnet den inspizierten Container anhand seiner ID. Eine fehlende anwendungsbezogene Datenbank beendet den Befehl mit einem Fehler. Öffnen Sie für einen Remote-Stack ein Terminal auf dessen Node und führen Sie den Befehl dort aus.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Vollständige Referenz: [CLI / Infrastruktur](./cli.md#infrastructure).

## Fehlerbilder {#failure-modes}

| Symptom | Ursache | Behebung |
| ------- | ----- | --- |
| App hängt bei „waiting for infrastructure“ fest | Kritischer Service ist nicht healthy oder läuft in einen Timeout | Mit `omnitron infra status` prüfen; `startupTimeout` erhöhen |
| `omnitron infra up` meldet eine Port-Kollision | Zwei Stacks konkurrieren um denselben Port | `portOffsets` in den Stack-Einstellungen verwenden |
| Reconciler erstellt einen Container immer wieder neu | Image wurde geändert, aber der Cache ist veraltet | `docker pull` oder `omnitron infra reset` ausführen |
| Phantom-Umgebungsvariablen in der App | Alte Service-Deklaration wurde nicht bereinigt | Der Phantom-Janitor übernimmt dies automatisch; nach dem Aufbewahrungsfenster erneut ausführen |
| Health-Check erfolgreich, aber die App kann keine Verbindung herstellen | Netzwerk-Firewall / Docker-Netzwerk stimmt nicht überein | Prüfen, ob sich der Container im richtigen Netzwerk befindet; `omnitron infra logs <service>` überprüfen |

## Anti-Patterns {#anti-patterns}

- **Festes Einprogrammieren von `DATABASE_URL` im App-Code.** Der eigentliche Zweck des Subsystems besteht darin, sie zu injizieren. Lesen Sie `process.env.DATABASE_URL` aus.
- **Weglassen von `critical: true` bei essenziellen Services.** Ohne diese Einstellung startet die App, bevor die Datenbank bereit ist, und stürzt hart ab. Der Standardwert ist `true`; belassen Sie ihn dabei.
- **Gemeinsame Nutzung einer `redis`-Instanz zwischen Dev und Staging ohne DB-Offsets.** Die Keyspaces kollidieren. Verwenden Sie `portOffsets` und `redisDbOffset`.
- **Verwendung eines Container-Resets zum Leeren einer Datenbank.** Ein Reset behält benannte Volumes bei. Nutzen Sie das geprüfte Wartungsverfahren der jeweiligen Datenbank, um deren Inhalte zu ändern.
- **Einbetten von Secrets als Literale in Env-Templates.** Verwenden Sie das Template `${secret:X}`; der Daemon entschlüsselt es zum Zeitpunkt der Injektion.
- **Umgehen des Resolvers durch manuelles Schreiben von Docker Compose.** Abweichungen von `omnitron.config.ts` führen zu Reconciler-Thrashing.

## Bereitschaftsprüfung vor dem Provisioning {#readiness-before-provisioning}

Verwenden Sie `omnitron stack diagnose <project> <stack>` oder **Stacks → Diagnose**, bevor Sie eine Umgebung starten. Dabei handelt es sich um eine Beobachtung, nicht um einen Dry-Run von Anwendungs-Hooks. Der Befehl löst den lokalen Infrastrukturplan mit demselben Resolver wie beim Provisioning auf, ohne Ports zu reservieren oder einen neuen Eigentümer zu registrieren.

Automatisch abgeleitete Datenbank- und Bucket-Anforderungen bleiben bei expliziten Port- oder Credential-Überschreibungen erhalten. Widersprüchliche Deklarationen für denselben Container lehnen den Plan ab, anstatt stillschweigend die Spezifikation der ersten Anwendung zu wählen. Ein ungültiges Service-Preset lässt die Auflösung fehlschlagen, anstatt auf einen anderen Legacy-Plan zurückzufallen. Siehe [Console-Bereitschaftsberichte](./console.md#stacks) für die Abdeckung und [CLI-Exit-Codes](./cli.md#stack-management) für die Automatisierung.

## Siehe auch {#see-also}

- [Konfiguration](./configuration.md) — wo `infrastructure: { ... }` definiert ist
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Services-Referenz](./services-reference.md) — `OmnitronInfra`-Methoden
- [Architektur](./architecture.md#infrastructure-subsystem) — wo sich dies einfügt
