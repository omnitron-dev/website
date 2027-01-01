---
sidebar_position: 8
id: "de/omnitron/infrastructure"
slug: "/de/docs/omnitron/infrastructure"
title: "Infrastruktur"
description: "Deklarative Bereitstellung von Postgres / Redis / S3 / benutzerdefinierten Containern."
locale: "de"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "91d608ed3c01e882"
---

# Infrastruktur {#infrastructure}

Omnitron behandelt Infrastruktur als **deklarative Abhängigkeiten Ihrer Apps**. Eine App deklariert, was sie benötigt (eine Postgres-Datenbank, eine Redis-Instanz, einen benutzerdefinierten Blockchain-Daemon – beliebiges). Der besitzende Stack stellt fehlende Services bereit, löst Verbindungsparameter auf und injiziert sie beim App-Start. Eine Node-Allokation oder ein extern verwalteter Stack verwendet explizite Verbindungseinstellungen, ohne eine weitere Kopie dieser Services bereitzustellen.

Nutzen Sie den [Topologie-Workspace](./topology.md), um Platzierungen und Bindings zu inspizieren. Node-übergreifende Reparatur, ressourcenbewusste Platzierung und Datenwiederherstellung folgen dem [Control-Plane-Design](./resilient-control-plane.md); die Bereitstellung eines Containers allein setzt diese Garantien nicht um.

Verifiziert anhand von `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — Orchestrator-Service
- `service-resolver.ts` — wählt den passenden Provider pro Stack
- `container-runtime.ts` — Docker-Provider
- `stack-infra-manager.ts` — Lebenszyklus pro Stack
- `server-registry.ts` — Verbindungs-Registry für Bare-Metal
- `config-normalizer.ts` — Schemavalidierung
- `host-ingress.service.ts` — Lebenszyklus für gemeinsam genutztes Host-Ingress
- `host-ingress-config.ts` — Host-Gateway-Konfiguration
- `infrastructure-gate.ts` — Readiness-Barriere (blockiert den App-Start, bis Abhängigkeiten healthy sind)
- `phantom-endpoint-janitor.ts` — Bereinigung toter Auflösungen
- `presets/` — integrierte Presets (postgres, redis, minio, openresty, tor)
- `runtime/` — Provider-Runtime-Verträge
- `types.ts` — öffentliche Typen
:::

## Zwei Deklarationsebenen {#two-layers-of-declaration}

| Ebene | Was Sie deklarieren | Wo |
| ----- | ------------------- | -- |
| **Ökosystem** | Welche Services für das gesamte Projekt existieren | `omnitron.config.ts` → `infrastructure: { ... }` |
| **App** | Was diese spezifische App benötigt | `config/default.json` → `omnitron: { ... }` |

Die Ökosystem-Ebene sagt „wir betreiben Postgres auf Port 5432 mit diesen Datenbanken“; die App-Ebene sagt „ich benötige Zugriff auf die Datenbank `main` mit diesen Umgebungsvariablen“. Der Resolver verbindet beides miteinander.

## Infrastruktur-Eigentümerschaft {#infrastructure-ownership}

Die Abhängigkeits-Erkennung beantwortet, was eine Anwendung benötigt. Sie erteilt nicht jedem Node die Erlaubnis, diese Abhängigkeit bereitzustellen oder deren Migrationen auszuführen. Das Feld `infrastructureOwnership` eines Stacks deklariert diese Verantwortung:

| Modus | Verantwortung |
| --- | --- |
| `stack` (Standard) | Der Stack führt erkannte Anforderungen mit Infrastruktur-Deklarationen zusammen, stellt Services bereit und besitzt deren Migrationen |
| `controller` | Eine generierte lokale Node-Allokation startet Anwendungen mithilfe von vom Controller bereitgestellten Verbindungseinstellungen; ihr `managedOrigin` identifiziert das Quell-Projekt bzw. den Quell-Stack |
| `external` | Der Stack startet Anwendungen gegen explizit konfigurierte bestehende Services; ein externer Betreiber besitzt Bereitstellung und Migrationen |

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

Der Controller bleibt für die Infrastruktur des Quell-Stacks verantwortlich. Ein Neustart seiner Node-Allokation darf Anwendungsanforderungen nicht als neue `sample/deployed`-Container neu interpretieren, Standard-Datenbank-/Redis-Endpunkte einsetzen oder Migrationen erneut ausführen. Die generierte Allokation behält die aufgelöste Anwendungskonfiguration und ihr explizites Quell-Binding bei. Dies steuert die Bereitstellungs- und Migrationsphasen von Omnitron; anwendungseigene Start-Hooks folgen weiterhin der eigenen Konfiguration der Anwendung und müssen dieselbe Eigentümerschafts-Richtlinie einhalten.

Nicht-besitzende Modi gelten nur für lokale Anwendungs-Allokationen, nicht für den Remote-/Cluster-Stack des Controllers. Sie lehnen Infrastruktur-Deklarationen auf Stack-Ebene sowie `serviceOverrides` ab und ignorieren Ökosystem-Standards, die zu anderen Stacks gehören; geben Sie Anwendungsverbindungen explizit an. Ein besitzender Stack kann dennoch pro Service externe Overrides verwenden, wenn nur einige Abhängigkeiten extern sind. Die Eigentümerschafts-Diagnose unterscheidet diese Fälle von einem nicht verfügbaren Docker-Daemon. Die externe Readiness bleibt **unbekannt**, bis Erreichbarkeit des Endpunkts, Zugangsdaten und Schema durch geeignete Prüfungen verifiziert wurden; das Überspringen der Bereitstellung ist kein Beweis dafür, dass eine Datenbank bereit ist.

Eine Aktualisierung der Eigentümerschaft kann veraltete In-Process-Monitore freigeben, wenn ein Stack nicht-besitzend wird. Sie stoppt oder entfernt keine Container, verändert keine Volumes und führt keine Migrationen aus. Eine Legacy-Allokation mit `managedOrigin`, aber ohne expliziten Eigentümerschafts-Modus schlägt fail-closed fehl, bis sie migriert wird. Eine ältere, ungebundene generierte Konfiguration lässt sich nicht anhand ihres Namens identifizieren; sie benötigt ein auditiertes Quell-Binding und eine kompatible Runtime. Der neue Generator korrigiert laufende Nodes nicht rückwirkend.

Ein Wartungsstopp mit `--keep-infrastructure` behält ebenfalls eine dauerhafte Aufbewahrungsrichtlinie (Preservation Policy) bei. Der geprüfte Preservation-Start überprüft bestehende native Ressourcen erneut, ohne sie bereitzustellen oder Setup und Migrationen erneut auszuführen. Einfache Starts und Autostart können diese Richtlinie nicht umgehen. Folgen Sie dem [Preservation-Start-Review](./cli.md#restart-with-preserved-infrastructure), wenn Sie das beibehaltene Release fortsetzen; wählen Sie eine separat geprüfte Abgleichung (Reconciliation) nur dann, wenn diese Änderungen beabsichtigt sind.

## Readiness umfasst erforderliches Service-Setup {#readiness-includes-required-service-setup}

Ein laufender Container, ein erfolgreicher nativer Health-Probe und ein abgeschlossenes Service-Setup sind getrennte Fakten. Omnitron speichert alle drei. Ein Preset mit `postProvision` muss erfolgreich abgeschlossen werden, bevor die Infrastruktur als bereit gilt. Die Erstellung von PostgreSQL-Datenbanken und erforderlichen Erweiterungen sowie die Erstellung von MinIO-Buckets mit deaktiviertem anonymem Zugriff sind erforderliche Setup-Schritte. Ein Teilerfolg erlaubt es dem Stack nicht, sich als bereit zu melden; die Diagnose identifiziert die fehlgeschlagene Deklaration.

Verwenden Sie `omnitron infra status --stack <project>/<stack>` oder `omnitron stack status <project> <stack>`, um den Setup-Status und den Grund anzuzeigen. Die Console zeigt dieselben Nachweise unter Containers und Stack-Infrastruktur an. Die Docker-Health-Spalte bleibt das Ergebnis des nativen Probes; sie kann neben einem fehlgeschlagenen Setup `healthy` anzeigen. `pending` bedeutet, dass das Setup noch nicht abgeschlossen ist, `ready` bestätigt den Abschluss für die beobachtete Container-Generation, und `failed` enthält den Grund. Eine fehlende Setup-Beobachtung ist **nicht verifiziert**; ein älterer Daemon oder eine rein native Auflistung kann nicht belegen, dass das Setup erfolgreich war. Wenn der lokale Daemon nicht verfügbar ist, kennzeichnet ein bereichsloses `infra status` rein native Daten.

Ohne `--stack` deckt das Inventar diese Maschine ab. Mit `--stack example/dev` löst der Controller das öffentliche Projekt und den Stack auf und wählt dann lokale Container anhand ihrer registrierten Eigentümerschafts-Labels aus. Bei einem Remote- oder Cluster-Stack stammt die Antwort von dessen Nodes. Ein Node, der null Services meldet, wird getrennt von einem Node ausgewiesen, der sein Inventar nicht gemeldet hat. Eine unvollständige Abdeckung pro Node liefert einen Exit-Code ungleich null und behält die Zeilen antwortender Nodes bei. Wenn der Controller den angeforderten Stack nicht auflösen kann, meldet der Befehl den Fehler.

Ein fehlgeschlagenes Setup wird mit begrenztem Backoff wiederholt, solange der native Health-Status dies zulässt. Dadurch wird ein ansonsten gesunder Container nicht neu gestartet. Eine neue Container-Identität, eine Neustartzeit oder geänderte Setup-Deklarationen machen die vorherige Bestätigung ungültig. Eine Backend-Übergabe behält Beobachtungen bei; natives Polling kann ein fehlgeschlagenes Setup nicht löschen. Ein älteres Backend erzwingt diese neuen Setup-Diagnosen nach einem Rollback nicht.

Benutzerdefinierte Preset-Hooks müssen idempotent sein und bei jedem Fehler eines erforderlichen Schritts eine Exception werfen. PostgreSQL-Erweiterungen müssen im ausgewählten Image vorhanden sein. MinIO-Setup-Wiederholungen stellen `anonymous=none` selbst für einen Bucket wieder her, der von einer älteren Konfiguration erstellt wurde. Setup-Fehler verwenden Titan-Diagnosen und schwärzen bekannte Service-Zugangsdaten, bevor der Text gekürzt wird. Ein Infrastruktur-Readiness-Ergebnis bescheinigt weder Anwendungsschema-Migrationen noch externe Services oder die End-to-End-Anwendungsgesundheit; dafür gibt es separate Prüfungen.

Die native Regressionsprüfung `node test/runtime/preset-readiness.mjs dist` (aus `apps/omnitron` nach dem Build) erfordert zwischengespeicherte PostgreSQL- und MinIO-Preset-Images. Sie erstellt ausschließlich private Container ohne Netzwerk oder veröffentlichte Ports, mit begrenzter CPU/Memory-Zuteilung und speicherbasierten Daten, und entfernt genau diese Container anschließend wieder.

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

- **Preset-Kurzschreibweise** — `{ preset: 'postgres', config?: {...} }`. Die Preset-Registry erweitert dies zu einem vollständigen `IServiceRequirement`.
- **Vollständige Anforderung** — direktes `IServiceRequirement`-Objekt für benutzerdefinierte Services.

### Integrierte Presets {#built-in-presets}

| Preset | Typ | Standard-Ports | Hinweise |
| ------ | --- | -------------- | -------- |
| `postgres` | Datenbank | `5432` | Konfigurierbare Erweiterungen, Datenbanken, Version |
| `redis` | Cache | `6379` | Konfigurierbare Maxmemory-Policy |
| `minio` | Storage | `9000` (API), `9001` (Console) | Buckets, Quota, öffentlich/privat |
| `openresty` | Gateway | `8080` | Bindet `configDir` ein, Hot-Reload-fähiges Lua |
| `tor` | Daemon | konfigurierbar | Unterstützung für Hidden Services |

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

Funktioniert aus Gründen der Abwärtskompatibilität weiterhin, aber die vereinheitlichte `services: { ... }`-Map ist künftig die kanonische Form.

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
| `"database": { "dialect": "mysql" }` | Dialekt-Hinweis (die Preset-Architektur unterstützt Alternativen; heute ist nur `postgres` integriert) |
| `"redis": true` | Weist automatisch einen Redis-DB-Index im gemeinsam genutzten Redis-Container zu; injiziert `REDIS_URL` |
| `"s3": true` | Standard-Bucket auf dem gemeinsam genutzten MinIO (erstellt aus dem mitgelieferten MinIO-Dockerfile, sofern nicht über `image` / `docker.image` fixiert) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Benannter Bucket mit Quota |

`database.dedicated` und `redis.dedicated` existieren für zukünftige Kompatibilität auf dem TypeScript-Interface, werden aber vom Resolver **nicht gelesen** — jede App in einem Stack teilt sich einen PostgreSQL-Container (getrennte Datenbanken) und einen Redis-Container (getrennte DB-Indizes). Verwenden Sie einen separaten Stack oder einen expliziten `serviceOverrides.external`-Host, wenn eine App einen isolierten Server benötigt.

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

### Netzwerk-Modi {#network-modes}

`networkMode` ermöglicht es einer einzelnen Deklaration, je nach Umgebung unterschiedlich bereitzustellen:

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

Das **Infrastruktur-Gate** (`infrastructure-gate.ts`) blockiert den App-Start, bis jeder `critical: true`-Service healthy ist. Nicht-kritische Services arbeiten nach dem Best-Effort-Prinzip.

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

Form von `IServiceOverride`:

- `external: { host, ports }` — Bereitstellung deaktivieren, auf einen bestehenden Server verweisen.
- `docker: { ... }` — Docker-Konfiguration überschreiben.
- `bareMetal: { ... }` — Bare-Metal-Konfiguration überschreiben.
- `disabled: true` — diesen Service für diesen Stack vollständig überspringen.

Overrides können auch über `<appName>/<serviceName>`-Schlüssel auf App-Ebene eingegrenzt werden:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker-Provider {#docker-provider}

Docker ist der Standard für `dev`- / `test`-Stacks. Der Provider:

1. Lädt das Image herunter (falls es nicht lokal vorliegt).
2. Erstellt das Container-Netzwerk, falls es fehlt.
3. Startet den Container mit den deklarierten Ports / Volumes / Umgebungsvariablen.
4. Fragt den Healthcheck von Docker ab, bis der Zustand gesund ist (oder `startupTimeout` erreicht wird).
5. Meldet `ContainerState` an den Resolver.

Der Lebenszyklus von Containern wird abgeglichen – der Provider prüft regelmäßig, ob die deklarierten Services den laufenden Containern entsprechen. Abweichende Container werden neu gestartet; verwaiste Container werden entfernt.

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

Beachten Sie, dass `volumes` eine **Map** (`name → path | spec`) und kein Array ist und die Container-Umgebungsvariablen unter `environment` (nicht `env`) konfiguriert werden. Es gibt kein Feld `privileged` / `capabilities`.

### Container-Ressourcenlimits {#container-resource-limits}

`docker.resources` gilt für Service-Container und Docker-Anwendungen über denselben Allocator:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Speichergrößen verwenden die binären Einheiten von Docker. Ein positives RAM-Limit oder eine positive Reservierung muss mindestens 6 MiB betragen; eine Reservierung darf ein von null verschiedenes hartes Limit nicht überschreiten. Die Reservierung ist ein weiches Ziel und keine harte Obergrenze. Ein Wert von null für Speicher oder CPU hebt das jeweilige Limit auf; Swap wird dadurch nicht konfiguriert. CPU-Werte müssen endlich, nichtnegativ und exakt in Nano-CPUs darstellbar sein. Eine Shared-Memory-Größe von null wählt den Standardwert von Docker. Ein auf oberster Ebene angegebenes `docker.shmSize` überschreibt, sofern vorhanden, `docker.resources.shmSize`.

Die Validierung erfolgt vor dem Erstellen von Netzwerken, Volumes oder Containern. Nach der Erstellung prüft Omnitron die tatsächliche Docker-`HostConfig`, einschließlich CPU-Quota-Überschreibungen; ein Label mit der gewünschten Spezifikation allein ist kein Nachweis dafür, dass die Limits durchgesetzt werden. Dieselbe Beobachtung fließt in den Infrastrukturabgleich und die Übernahme bei einem Handoff ein.

**Bestehende Deployments:** Frühere Versionen konnten Ressourcendeklarationen beibehalten, ohne sie an Docker weiterzugeben. Der Abgleich meldet solche Container nun als neu zu erstellen, einschließlich zustandsbehafteter (stateful) Services. Prüfen Sie vor einem Wartungsfenster den Plan, benannte Volumes, Image-Pins und tatsächliche Limits. Ein Backend-Handoff muss nicht übereinstimmende Infrastruktur ablehnen, statt sie stillschweigend zu akzeptieren; wenn eine Neuerstellung erforderlich ist, sind neue Container-IDs zu erwarten. Bestehende benannte Volumes werden wiederverwendet, der Austausch des Containers unterbricht jedoch den Service.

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

Für `prod`-Stacks (oder überall dort, wo Sie kein Docker möchten) deklarieren Sie Bare-Metal-Bereitstellungshinweise (Provisioning-Hints). Diese teilen Omnitron mit, wie der Service auf dem Ziel-Host installiert, lokalisiert und validiert wird:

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

Für einen externen Host, den Sie nicht selbst verwalten, sollten Sie ein `serviceOverride` auf Stack-Ebene mit `external: { host, ports }` (siehe unten) bevorzugen – dadurch wird die Bereitstellung deaktiviert und lediglich die Verbindung hergestellt.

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

Es gibt hier keine Service-Discovery-Schicht (keinen `consul`- oder `k8s`-Provider) – die Bare-Metal-Konfiguration beschreibt Installation und Layout auf dem Datenträger. Aktive externe Endpunkte werden über `serviceOverrides.external` angebunden.

### Host-Pakete verfolgen {#tracking-host-packages}

Deklarieren Sie Host-Abhängigkeiten unter der Bare-Metal-Variante, die sie nutzt. Ein Service, der beispielsweise einen System-Tor-Proxy verwendet, kann das Stable-Release für die Host-Distribution verfolgen.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Das optionale HTTPS-Repository wählt seinen Binärkanal `<VERSION_CODENAME>/main` aus. Konfigurieren Sie es auf dem Node mit einem eingeschränkten `Signed-By`-Schlüssel. Ohne Repository wählt die APT-Policy des Hosts den Kandidaten aus. Eine systemd-Abhängigkeit wie `Requires=tor@default.service` legt die Reihenfolge der Services fest und enthält keine Paketversionsbeschränkung.

`omnitron infra inspect <project>/<stack>` liest lokale Indizes aus und meldet installierte Versionen sowie Kandidatenversionen, Paket-Holds und Quellenabweichungen. Administratoren können dieselben Nachweise in der Console unter **Stacks → Diagnose → Inspect hosts** einsehen. Die Stack-Bereitstellung aktualisiert Paketlisten vor der Versionsauflösung in einem unprivilegierten, privaten `0700`-APT-Statusverzeichnis. Die Vorschau listet alle neuen transitiven Abhängigkeiten auf. Die Bereitstellung prüft die Auswahl erneut und verweigert Entfernungen, Downgrades, Änderungen an anderen installierten Paketen oder eine geänderte Abhängigkeitsmenge. Paket-Maintainer-Skripte können Services neu starten; prüfen Sie daher ein Live-Upgrade in einem Wartungsfenster. Paketprüfungen laufen bei der Inspektion und bei der Bereitstellung. Konfigurieren Sie eine geplante Patch-Wartung auf dem Host, wenn Sie Aktualisierungen zwischen Deployments benötigen.

Für Bare-Metal-Services, die als verifizierte Archive statt als Distributionspakete ausgeliefert werden, deklarieren Sie `binaryRelease` (`name`, `version`, `executables` sowie pro Architektur `archives[arch]` mit `url`, `sha256` und optionalem `directory`). Die Bereitstellung prüft den Archiv-Digest und entpackt ausführbare Dateien mithilfe des Python-3.9+-Verifizierers des Hosts nach `/opt/omnitron/binaries/<name>/<version>`.

Das Docker-Preset `tor` hat einen eigenen Paket-Lebenszyklus. Sein Alpine-3.24-Entrypoint löst Tor beim Start aus dem Stable-Branch auf – auch dann, wenn im Container bereits ein Paket installiert ist. Laufende Prozesse behalten ihre aktuellen Binärdateien bis zum Neustart. Prüfen Sie den System-Proxy und das Onion-Gateway unabhängig voneinander.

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

Der Gesundheitszustand (`health`) gilt nur dann als aktueller Docker-Probe, solange der Container `running` ist. Ein gestoppter, pausierter oder neu startender Container meldet seinen Lebenszyklusstatus sowie `health: none`; ein von Docker gespeicherter Probe aus dem vorherigen Lauf wird nicht als aktuelles Ergebnis wiederverwendet. `startedAt` und `healthCheck` (`{ completedAt, exitCode }`) werden auf `IStackInfraStatus['services'][name]` nur dann befüllt, wenn der Container `running` ist, `exitCode` eine sichere Ganzzahl ist und ein Vergleich mit Nanosekunden-Präzision bestätigt, dass `completedAt >= startedAt` gilt – Probes aus einer früheren Container-Inkarnation werden selbst innerhalb derselben Millisekunde verworfen. `healthCheck` sind Diagnose-Metadaten für den zuletzt abgeschlossenen nativen Probe (zu unterscheiden vom aggregierten `health`-Wert; er kann sich über mehrere Abfragen hinweg wiederholen, solange kein neuerer Probe abgeschlossen wurde). Die Erhaltungszulassung (Preservation Admission) und `doctor` (`infra.health-probe`) erzwingen aktuelle native Probes: Der aggregierte `healthy`-String von Docker reicht nicht mehr aus, wenn der zuletzt abgeschlossene Probe für das aktuelle Paar `(containerId, startedAt)` fehlt, veraltet ist (standardmäßig älter als 60 Sekunden oder `interval + timeout`) oder fehlgeschlagen ist (`exitCode !== 0` oder `failingStreak > 0`); der Preservation-Preflight blockiert dann mit `probe-unverified`. Exit-Fehler, OOM-Kills und deren Gründe bleiben in `error` verfügbar. Derselbe Messwert speist CLI, Console (**Not ready**) und Topologie.

Nach einem Neustart des lokalen Docker-Daemons werden beibehaltene `always`/`unless-stopped`-Container, die mit Code `255` beendet wurden, automatisch wiederhergestellt, wenn ein Geschwister-Container innerhalb von zwei Minuten neu gestartet wurde, und ein neu geladenes Checkout-Gateway prüft seine eingehängten Verzeichnisbäume und Lua-Bytes gegen Ersatz-Worker (verwenden Sie `omnitron stack revalidate --checkout-restart` oder `xec update revalidate`, um ältere Backends zu überbrücken).

## Reconcile-Loop {#reconcile-loop}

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

Nach dem erneuten Einlesen der Projektkonfiguration wird beim Starten eines
gestoppten oder fehlgeschlagenen Stacks die aktuelle Infrastruktur-Deklaration
wieder aufgelöst. Der lokale Manager und der empfangende Node wenden diesen
Plan über denselben Provisionierungspfad an. Ein vorhandener Observer wird
wiederverwendet; seine erste Deklaration dient nicht als dauerhafter Cache.
Das Starten eines bereits laufenden Stacks bleibt idempotent und spielt keine
Konfigurationsänderungen aus.

Ein geändertes Image, eine geänderte Umgebung, ein geänderter Mount, ein
geänderter Befehl oder ein nativer Health-Check durchläuft den regulären
Spezifikationsabgleich. Nur betroffene Container werden neu erstellt;
unveränderte Services behalten ihre nativen Identitäten. Benannte Volumes
bleiben erhalten. Eine Änderung am Datenbank- oder Bucket-Setup macht das
vorherige Readiness-Ergebnis selbst dann ungültig, wenn die
Container-Spezifikation unverändert bleibt, und das erforderliche Setup muss
erneut erfolgreich durchlaufen. Der Austausch eines Containers kann den
betroffenen Service unterbrechen: Planen Sie diese Unterbrechung ein und prüfen
Sie die Daten- und Schema-Kompatibilität, bevor Sie eine geänderte Deklaration
anwenden.

Der vollständige Kandidat wird aufgelöst, bevor er die vorherige Definition
ersetzt. Frühere Health-Sweeps, nativer Abgleich und Endpunkt-Bereinigung
laufen zuerst aus. Gleichzeitige Provisionierung, ein Stopp, ein
Ownership-Refresh oder ein Backend-Handoff können keine widersprüchliche
Operation für denselben Stack stillschweigend bestätigen. Bei einem
fehlgeschlagenen Wiederholungsversuch bleiben der Observer und der akzeptierte
Sollzustand für Diagnose und erneute Versuche erhalten. Eine ungültige
Auflösung lässt die vorherige Definition unangetastet.

Das Entfernen einer Deklaration gibt deren Observer frei; der Container oder
seine Daten werden dabei **nicht** gelöscht. Für eine explizite Entfernung ist
weiterhin der reguläre, geprüfte Stopp-Pfad für die zum Stack gehörenden
Ressourcen erforderlich. Ein reiner Monitoring-Ownership-Refresh bleibt
ebenfalls getrennt: Er kann die Spezifikation eines beibehaltenen Containers
nicht verändern.

Führen Sie nach dem Build `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
aus `apps/omnitron` aus, um die native Neukonfiguration, idempotente
Wiederholungsversuche sowie den geprüften Stopp/Start mit einem beibehaltenen
Volume-Sentinel zu testen. Die Test-Fixture verwendet zwei isolierte Container
aus dem zwischengespeicherten Image `alpine:3.24`, veröffentlicht keine Ports
und entfernt nach der Verifizierung ausschließlich ihre eigenen Container und
das temporäre Volume.

### Ein von Ihnen gestoppter Container startet wieder {#a-container-you-stopped-comes-back}

Das ist der Fall, dem Operator zuerst begegnen und den man leicht mit etwas
anderem verwechselt. **Ein deklarierter Service, der nicht läuft, wird
innerhalb eines Ticks wieder gestartet** — bis zu 30 Sekunden nachdem Sie ihn
gestoppt haben, wirkt `docker stop` wie rückgängig gemacht. Der Daemon
protokolliert `Service not running — auto-restarting`.

Das sollten Sie wissen, bevor Sie versuchen, einen Ausfall in der Infrastruktur
nachzustellen: `docker stop sample-dev-redis` hält nur bis zum nächsten
Reconciliation-Tick an, anstatt den Service dauerhaft unten zu halten. Der
eigene `RestartCount` des Containers bleibt `0` — Docker war nicht der
Auslöser —, während sich `StartedAt` verschiebt. Daran erkennen Sie den
Unterschied zu einer Docker-Restart-Policy. Um einen Service dauerhaft
anzuhalten, stoppen Sie ihn über `omnitron infra down` (was eine deklarierte
Absicht ist und kein Drift, den der Reconciler korrigiert), oder starten Sie
einen Wegwerf-Container, den der Daemon nicht verwaltet.

### Wann der Reconciler aufhört, es weiter zu versuchen {#when-it-stops-trying}

Ein fehlgeschlagener Neustart geht in ein exponentielles Backoff über: 30
Sekunden, jeweils verdoppelt bis zu einer Obergrenze von 15 Minuten. Die
Wiederherstellung eines laufenden Containers im Zustand **unhealthy** nutzt
dieselbe Verzögerung und zählt jeden Neuerstellungsversuch mit, einschließlich
einer erfolgreichen Erstellung, deren neuer Container nicht healthy geworden
ist. `starting`, ein unbekannter Health-Status und ein erfolgreicher
Create-Aufruf gelten nicht als Wiederherstellung. Ein laufender Container, der
als `healthy` beobachtet wird (oder keine native Probe deklariert) und bei dem
kein erforderliches Setup fehlgeschlagen ist, setzt die Verzögerung zurück. Das
Backoff bleibt im Diagnoseprotokoll des Daemons sichtbar.

Die Wiederherstellung bei Zustand unhealthy erfordert alle folgenden
Bedingungen:

- Unterschiedliche abgeschlossene, fehlgeschlagene Docker-Probes für dieselbe
  vollständige Container-ID und dasselbe `StartedAt`; das erneute Lesen eines
  zwischengespeicherten Ergebnisses zählt nicht als weiterer Fehlschlag.
- Mindestens 60 Sekunden seit der ersten gültigen Beobachtung dieser ungesunden
  Inkarnation, mit einem neuen Fehlschlag bei oder nach Ablauf dieser Frist.
- Eine letzte Probe, die nicht älter als 60 Sekunden ist und weder in der
  Zukunft noch vor dem aktuellen Container-Start liegt. Fehlende oder ungültige
  native Nachweise belassen den Container an Ort und Stelle und protokollieren,
  warum die Wiederherstellung wartet.
- Eine abgelaufene Wiederholungsverzögerung und eine frische native Inspektion
  unmittelbar vor der Entfernung. Ein wiederhergestellter, neu gestarteter oder
  ersetzter Container bricht diese Entscheidung ab.

Dockers eigener Zustand `restarting` wird der nativen Restart-Policy überlassen.
Automatische Health-Wiederherstellung und reguläre Provisionierung verwenden
dieselbe Mutationssperre pro Container, und beide laufen aus, bevor die
Monitoring-Ownership übergeben wird. Es kann ausschließlich die exakte native ID
mit passenden Omnitron-Zuweisungslabels entfernt werden. Die Ausgabe des
Probe-Befehls ist aus `healthCheck` ausgeschlossen; die Metadaten enthalten nur
Abschlusszeitpunkt und Exit-Code, sodass keine Befehlsausgabe über dieses
Diagnosefeld nach außen dringen kann.

Beim Backend-Handoff bleiben native Fehlernachweise und
Wiederholungsverzögerungen erhalten. Der Import eines älteren Snapshots startet
ein neues Bestätigungsfenster: Historische Poll-Zähler können keine
eigenständigen Fehlschläge belegen. Ein Rollback auf ein älteres Backend stellt
die Wiederherstellungsrichtlinie jener Version wieder her; die neueren
Sicherheitsgarantien bleiben dabei nicht erhalten.

Um die realen Probe-Zeitstempel von Docker und die verstrichene Schonfrist zu
überprüfen, führen Sie nach dem Build
`node test/runtime/native-health-recovery.mjs dist` aus `apps/omnitron` aus.
Der Test verwendet ein zwischengespeichertes `alpine:3.24`-Image in einem
Wegwerf-Container mit 0,25 CPU, 32 MiB Arbeitsspeicher sowie ohne Netzwerk,
Ports oder Volumes. Er beobachtet reale Fehlschläge und die Wiederherstellung
mindestens 60 Sekunden lang und entfernt anschließend ausschließlich seinen
eigenen Container.

## Bereinigung von Phantom-Endpunkten {#phantom-endpoint-janitor}

Apps, die abstürzen oder entfernt werden, hinterlassen veraltete
Umgebungsvariablen-Injektionen im State-Store. Der Phantom-Janitor bereinigt
diese:

- Endpunkte, die nur noch von entfernten Apps referenziert werden → werden als
  Phantom markiert.
- Phantom-Endpunkte, die älter als das Aufbewahrungsfenster sind, werden aus
  dem State-Store entfernt.
- Zugrunde liegende Docker-Container werden nur entfernt, wenn dies ausdrücklich
  angefordert wird (möglicherweise möchte der Operator die Daten behalten).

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

Die Zeichenkette vor `:` ist der logische Name, der in Templates verwendet wird;
`{ secret: 'X' }` verweist auf einen Schlüssel im verschlüsselten Secret-Store
des Daemons (`omnitron secret set X ...`). Secrets werden **erst zum Zeitpunkt
der Injektion** aufgelöst — und niemals auf die Festplatte geschrieben.

## Health-Checks pro Service {#health-checks-per-service}

Ein Health-Check ist ein einzelnes diskriminiertes `{ type, target }`-Paar und
keine Menge verschachtelter Probe-Blöcke:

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

Vier Probe-Typen — `http`, `tcp`, `command` und `jsonrpc` (für
JSON-RPC-2.0-Daemons und RPC-Nodes). Das Infrastruktur-Gate nutzt diese, um zu
entscheiden, wann das Start-Gate für abhängige Apps freigegeben wird.

### Begrenzte JSON-RPC-Probes und private Probe-Konten {#bounded-jsonrpc-probes}

JSON-RPC-Health-Checks behalten ihren bestehenden `CMD-SHELL`-Befehl und
`containerSpecHash` bei, sofern Sie nicht `boundedProbe: true` aktivieren (ein
explizites `docker.healthCheck` hat stets Vorrang). Das Umschalten von
`boundedProbe` verändert den unveränderlichen Docker-Health-Check und
erfordert in beide Richtungen einen geprüften Containeraustausch
(`--infrastructure preserve` lehnt Spezifikationsabweichungen ab):

- **Budgetierte Timeouts & sichere `curl`-Flags:** Erfordert ein äußeres
  Docker-`timeout >= 2ms` (Standard `'10s'`). Omnitron budgetiert die gesamte
  Übertragungszeit auf 80 % des Docker-Timeouts und das Verbindungs-Timeout auf
  die Hälfte davon bis maximal `2s` (mind. `1ms`; z. B. `10s` → `2s` Connect,
  `8s` `--max-time`) und führt `curl -q -sf --globoff --noproxy '*'` aus
  (deaktiviert `.curlrc`, Proxys und URL-Globbing). Ohne `requireResult` ersetzt
  es die äußere Shell durch `exec curl ... --output /dev/null`.
- **Strikte JSON-RPC-2.0-Validierung (`requireResult: true`):** Erfordert
  `boundedProbe: true`, `curl` 8.4+ und `jq` im Container. Begrenzt die
  Antwortgröße auf `--max-filesize 65536` (64 KiB) und prüft auf curl-Exit-Code
  `0`, HTTP `200` sowie ein einzelnes JSON-RPC-2.0-Objekt (`jsonrpc == "2.0"`,
  `id == "health"`, kein `error`-Feld, `has("result")`, `.result != null` —
  `false` und `0` sind gültig — sowie endliche Zahlen). Fehlt `jq`, schlägt die
  Probe fehl; Antwort-Body und Parse-Fehler werden verworfen, sodass keine
  Probe-Ausgabe nach außen dringen kann.
- **Über den Vault bereitgestellte Probe-Zugangsdaten (`probeNetrcFile` / `probeNetrcAuth`):**
  Stellen Sie Zugangsdaten mit
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest)
  bereit oder rotieren Sie sie; der Befehl schreibt
  `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` in einem
  `0700`-Verzeichnis). Mounten Sie das **übergeordnete Verzeichnis**
  schreibgeschützt (`readonly: true`, niemals ein direktes Datei-Bind-Mount, da
  dieses bei atomaren Rotationen an den alten Inode gebunden bleibt) in
  `docker.volumes`, setzen Sie anschließend
  `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true` und lassen Sie
  inline `auth` weg. Cookie-authentifizierte Daemons erfordern ein
  benutzerdefiniertes `command` oder `docker.healthCheck`.

## API-Gateway-Integration {#api-gateway-integration}

Wenn `gateway` konfiguriert ist (Preset oder benutzerdefiniert), materialisiert
Omnitron eine OpenResty-Konfiguration aus Ihrem `configDir` sowie automatisch
generierten Upstream-Maps. Dafür ist `gateway-generator.ts` zuständig.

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

Das bedeutet, Ihr App-Prozess kann den Port wechseln, ohne dass sich die vom
Operator geschriebene nginx-Konfiguration ändert — die generierte Upstream-Map
verweist stets auf den aktuellen Zielort. Setzen Sie
`GATEWAY_UPSTREAM_TRANSPORT=unix`, wenn Sie an lokale Unix-Domain-Sockets
routen; Omnitron öffnet bedingte Host-TCP-Firewall-Regeln nur dann, wenn
TCP-Upstreams diese erfordern.

## Host-eigener öffentlicher Ingress {#host-owned-public-ingress}

Bei mandantenfähigen Linux-Produktionshosts verwaltet `OmnitronInfra` einen einzelnen öffentlichen OpenResty-Container unabhängig von Anwendungs-Stacks und Daemon-Neustarts. Er trägt dedizierte `omnitron.host-ingress.*`-Labels und lässt `omnitron.managed`-, Projekt- und Stack-Labels bewusst weg, damit Stack-Abbauten und reguläre `infra down`-Befehle ihn niemals erfassen. Zustand und private unveränderliche Zertifikats-Snapshots liegen in `~/.omnitron/host-ingress` (mit restriktiven Berechtigungen sichern); die Veröffentlichung verwendet `--pull never` gegen ein per `@sha256:...`-Digest fixiertes Image, ein Linux-`flock`-Lock sowie begrenzte Container-Limits (`1` Worker, `1` CPU, `256 MiB` RAM, `64` PIDs, `64 MiB` tmpfs).

Konfigurieren Sie den Host einmalig (die Einstellungen sind nach der Konfiguration unveränderlich; der Control-Listener bindet ausschließlich an `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` legt `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` sowie `proxyPolicy` fest (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` oder `{ "mode": "direct", "trustedCidrs": [] }`). Unbekannte HTTP-Hosts und unbekannte TLS-SNI-Anfragen werden abgewiesen.

Anwendungen veröffentlichen Routen über Compare-and-Swap-Generationen, die durch das vollständige Eigentümer-Tupel `(project, stack, app)` geschlüsselt sind (`expectedGeneration: null` nur bei der ersten Veröffentlichung; Upstreams sind auf literale `127.0.0.1`- oder `::1`-Adressen beschränkt; `maxBodyBytes` beträgt standardmäßig `16 MiB` bei zulässigen Grenzen von `1–128 MiB`):

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron --json infra ingress status` | Schreibgeschützter Status: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Schreibgeschützte Zulassungsprüfung (Eigentümerschaft, reservierte Ports, Schema, Übereinstimmung von Zertifikats-SAN/Schlüssel; meldet `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Unveränderliches Staging + echtes `nginx -t`, ohne `current` zu verändern (`nativeConfigValidated: true`, gibt `ownerRevision` zurück) |
| `omnitron --json infra ingress apply <manifest>` | Atomare Symlink-Veröffentlichung + Loopback-Generationsbestätigung (unterstützt `preparedOwnerRevision` und initiales Legacy-`takeover`) |
| `omnitron --json infra ingress remove <manifest>` | Einen `(project, stack, app)`-Eigentümer entfernen, während andere Mandanten intakt bleiben |
| `omnitron --json infra ingress restore <manifest>` | Einen Eigentümer auf `fromGeneration` zurücksetzen, abgesichert durch `expectedGeneration` + `expectedOwnerRevision`, ohne andere Mandanten zu beeinträchtigen |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Die initiale Legacy-Origin-Übergabe mit Sequenz 1 zurückrollen, bevor ein zweiter Mandant beitritt |
| `omnitron --json infra ingress recover` | Ein nach einem Absturz unterbrochenes Veröffentlichungs- oder Takeover-Journal abschließen oder zurückrollen |

Um einen Mandanten während eines Deployments in den Wartungsmodus zu versetzen, ohne andere Mandanten zu beeinträchtigen, behalten Sie dessen Domains, TLS und `reservedPorts` bei und ersetzen seine Locations durch `[{ "path": "/", "deny": 503 }]` (liefert `503`, `Retry-After: 60`, `Cache-Control: no-store`). Für die initiale Migration von einem app-eigenen Host-Netzwerk-Origin geben Sie beim ersten `validate`/`apply` einen `takeover`-Deskriptor (`containerId`, `containerName`, `expectedLabels` und eine fixierte Leaf-DER-`certificateSha256`-Prüfung) an; `stack start --infrastructure preserve --dry-run` verfolgt den verifizierten Vorgänger unter `retainedIngress`. Ein vollständiges `stack stop` kann das ursprüngliche Projekt nun nach dem Entzug seiner Routen abschließend entfernen, wobei es die spätere aktive Serving-Generation, den aktiven Host-Proxy und die abgelöste Vorgängeridentität verifiziert und eine automatische Neuerstellung während eines unvollständigen Stopps blockiert. Siehe [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-INGRESS.md).

## Storage-Roots und Batch-Reservierungen {#storage-roots-and-batch-reservations}

Langlaufende Jobs, die lokale Volumes oder MinIO-Objektspeicher vergrößern, können Kapazitäten über vom Controller verwaltete SQLite-Reservierungen koordinieren, anstatt um freien Speicherplatz zu konkurrieren. Speichern Sie die instanzlokalen Dateisystem-Identitäten (`device` + `inode`) für VM-Images, Backing-Storage und Scratch-Verzeichnisse mit `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` (Initialwerte können über `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` und `OMNITRON_STORAGE_SCRATCH_ROOT` vorbelegt werden; sie werden unter `SavedDaemonConfig.storageRoots` persistiert und niemals in den RPC-Daemon-Einstellungen offengelegt). Auf einem verwalteten Master-Daemon mit konfigurierten virtuellen Storage-Roots aktivieren genau diese Roots auch den [Reserveschutz für Controller-Metriken](./observability.md#metric-persistence-and-confirmation).

Zwei öffentliche Subpaths stellen die gemeinsamen Zulassungs- und Budget-Hilfsfunktionen bereit:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`, `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError`) — reserviert Spitzenwachstum über gemeinsam genutzte Geräte, Mount-spezifische Limits sowie VM-, Backing- und Scratch-Roots hinweg (unter Berücksichtigung eines `2x`-Wachstums bei `minio-data`), reicht jeden Batch gegen eine aktuelle Beobachtung ein (`OmnitronInfra.observeStorage`, `reserveStorage`, `submitStorage`, `settleStorage`) und bewahrt ausstehende Tickets über Controller-Neustarts hinweg auf. Übergeben Sie `observedSettlement: true` in `StorageBatch`, um eine exakte Ticket-Gleichheit bei `submitStorage`/`settleStorage` sowie eine frische Nach-Schreib-Beobachtung (`settleStorage({ ticket, outcome, snapshot })`) zu erzwingen, die zum aktuellen Eigentümer und zur Topologie passt, bevor Kapazität freigegeben wird (falls ein Legacy-Controller `observedSettlement: true` im zurückgegebenen Lease weglässt, bricht `runStorageBatch` die nicht eingereichte Reservierung ab und gibt `{ state: 'reconcile', batch }` zurück, anstatt auf einen ungeschützten Schreibvorgang zurückzufallen). Nach einer verlorenen Antwort gleichen Sie den Zustand über `OmnitronInfra.storageStatus` ab, bevor Sie erneut abrechnen oder einreichen.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`, `minioHeadroom`, `storageMargin`) — berechnet die Reserve pro Dateisystem (1/64 der Kapazität, begrenzt auf 1–8 GiB) sowie den MinIO-Schreibspielraum (1 % Untergrenze plus 1 GiB für Teile unbekannter Größe bzw. `2x` für Teile bekannter Größe). In der Console lesen **Containers → Check space** und `omnitron doctor --volumes-only` dieselben Margen aus.

### Vertrauenswürdige Storage-Jobs und begrenztes lokales Journal {#trusted-storage-jobs}

Für vertrauenswürdige Scheduler, die Worker-Abstürze überstehen müssen, ohne Vorgänge doppelt auszuführen oder reservierte Kapazität vorzeitig freizugeben, kombinieren Sie `openStorageJournal` mit `bindStorageJob` (siehe [storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/docs/storage-jobs.md)):

- **Policy-Fixierung (`StorageJobPolicy`)**: Fixiert `project`, `stack`, `job`, `expectedOwner`, bis zu `32` eindeutige `(service, role)`-Ziele (`role` aus `'postgres-data' | 'postgres-wal' | 'minio-data'`, 64-stellige Hex-`containerId`, `startedAt`, absoluter `mount`, positives `maxBytes`) sowie optional `maxScratchBytes`. Jede `'postgres-data'`-Fixierung erfordert eine passende `'postgres-wal'`-Fixierung für denselben `service` (und umgekehrt).
- **Runtime- und Dateisystem-Invarianten (`openStorageJournal`)**: Lädt `node:sqlite` lazy und erfordert **POSIX + `node:sqlite` mit `enableDefensive` und `StatementSync.prototype.iterate`** (getestete Basislinie: **Node.js 24.13.0**). Der Journal-Pfad muss ein symlink-freier kanonischer Pfad in einem `0700`-Verzeichnis im Besitz von `process.getuid()` sein, mit einer `0600`-Datei mit genau einem Link (`umask 077` empfohlen) und einem stabilen 32-Byte-`integrityKey`, der außerhalb von SQLite gespeichert wird (und bei `close()` genullt wird). Übergeben Sie `create: true` **einmalig** während der Bereitstellung und lassen Sie es bei regulären Starts weg. Alle Metadaten und Slot-Einträge sind mit fester Breite gepaddet und mittels HMAC-SHA256 versiegelt, sodass abschließende Aktualisierungen die Datenbank bei voller Auslastung niemals vergrößern und keine Klartext-Geschäfts-IDs, Eigentümer, Mounts oder Hashes auf der Festplatte erscheinen.
- **Begrenzte Kapazität (`StorageJournalFullError`)**: `maxEntries` beträgt standardmäßig `1024` Lebenszeit-IDs (einschließlich abgerechneter und zurückgerollter Einträge). `store.capacity()` meldet `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }` — bei `maxEntries = 1024` beträgt `maxDatabaseBytes` `8.25 MiB` (`(maxEntries + 32) * 8192`), `settlementReserveBytes` beträgt `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`) und `quotaBytes` beträgt `25.75 MiB`. Das Ausschöpfen des ID-Budgets oder des Dateisystem-Kontingents wirft `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`, `reason: 'limit' | 'storage'`).
- **Ausführung versus Wiederherstellung**: Rufen Sie `store.approve(approval)` nur für eine zuvor noch nicht gesehene autorisierte Operation auf, persistieren Sie den zurückgegebenen `StorageJobKey` und führen Sie `jobs.run(key.id)` aus. `run(id)` verwendet `observedSettlement: true`, verifiziert den aktuellen Eigentümer und den Beleg, bevor der einzelne dauerhafte Abrechnungsanspruch verbraucht wird (wobei die Abrechnungsberechtigung erhalten bleibt, falls der Zugriff während des abschließenden Lesens des Belegs abläuft), und gibt bei jedem unsicheren Ergebnis `{ state: 'reconcile', batch }` zurück. Öffnen Sie das Journal nach einem Neustart erneut ohne `create: true`, prüfen Sie `store.matchesApproval(reconstructed, savedKey)` und rufen Sie `jobs.reconcile(savedKey.id)` auf — `reconcile` reserviert, übermittelt oder führt niemals neue Arbeit aus und ruft niemals `approve()` auf.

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

Bei der Migration eines Stacks weg von einer host-eigenen Legacy-Infrastruktur (`postgres`, `minio`, `nominatim`) läuft `OmnitronRetainedBindings` (`omnitron retained-bindings`) über den lokalen Unix-Socket als explizites Custodian-Protokoll mit bilateraler Ed25519- + X25519-ECDH-ES/A256GCM-Versiegelung:

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron retained-bindings identity` | Gibt die öffentliche Custodian-Schlüsselidentität für die bilaterale Versiegelung aus |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Genehmigt ein geprüftes Legacy-Binding-Ticket anhand seines exakten Deklarations-Digests |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Versiegelt oder wendet eine genehmigte Binding-Kapsel in eine neue Ausgabedatei an |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Widerruft ein zuvor genehmigtes Binding-Ticket |

## CLI-Oberfläche {#cli-surface}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron infra up` | Die gesamte Infrastruktur bereitstellen |
| `omnitron infra down` | Eigene Standalone-Container anhand ihrer beobachteten Docker-IDs stoppen und entfernen. Ihre Volumes bleiben erhalten. Das veraltete Flag `--volumes` gibt einen Fehler zurück. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventar des lokalen Hosts oder beobachtete Container und Einrichtung des ausgewählten Stacks |
| `omnitron infra logs [service] [-f] [-n N]` | Container-Logs fortlaufend verfolgen |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Die PostgreSQL-Shell des lokalen Stacks öffnen oder SQL einmalig ausführen. Der Befehl gibt den Exit-Status des Clients zurück. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Die Redis-Shell des lokalen Stacks öffnen oder einen Redis-Befehl in der ausgewählten Datenbank ausführen. |
| `omnitron infra migrate [app] [--dry-run]` | Migrationsskripte der Workspace-Pakete in Abhängigkeitsreihenfolge auflösen und ausführen. Verwenden Sie `--dry-run`, um die Pakete zu inspizieren. |
| `omnitron infra reset --yes` | Eigene Standalone-Container neu erstellen und ihre bestehenden Volumes wiederverwenden. |

Wenn mehrere Stacks denselben Service auf einem Host betreiben, wählen Sie den besitzenden Stack explizit aus. Die CLI gleicht die Projekt- und Stack-Labels ab und öffnet den inspizierten Container anhand seiner ID. Eine fehlende zugeordnete Anwendungsdatenbank beendet den Befehl mit einem Fehler. Öffnen Sie bei einem Remote-Stack ein Terminal auf dessen Node und führen Sie den Befehl dort aus.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Vollständige Referenz: [CLI / Infrastruktur](./cli.md#infrastructure).

## Fehlerbilder {#failure-modes}

| Symptom | Ursache | Behebung |
| ------- | ------- | -------- |
| App hängt bei „waiting for infrastructure“ | Kritischer Dienst fehlerhaft oder Zeitüberschreitung | Mit `omnitron infra status` prüfen; `startupTimeout` erhöhen |
| `omnitron infra up` meldet Portkonflikt | Zwei Stacks konkurrieren um denselben Port | `portOffsets` in den Stack-Einstellungen verwenden |
| Reconciler erstellt einen Container immer wieder neu | Image geändert, aber Cache veraltet | `docker pull` oder `omnitron infra reset` ausführen |
| Phantom-Umgebungsvariablen in der App | Alte Dienstdeklaration nicht bereinigt | Der Phantom-Janitor erledigt dies automatisch; nach Ablauf des Aufbewahrungsfensters erneut ausführen |
| Health-Check erfolgreich, aber App kann keine Verbindung herstellen | Netzwerk-Firewall / falsches Docker-Netzwerk | Sicherstellen, dass sich der Container im richtigen Netzwerk befindet; `omnitron infra logs <service>` prüfen |

## Anti-Patterns {#anti-patterns}

- **Festes Einkodieren von `DATABASE_URL` im App-Code.** Der eigentliche Zweck des
  Subsystems besteht darin, diese Variable zu injizieren. Lesen Sie `process.env.DATABASE_URL` aus.
- **Weglassen von `critical: true` bei essenziellen Diensten.** Ohne diese Angabe
  startet die App, bevor die Datenbank bereit ist, und stürzt abrupt ab. Der Standardwert
  ist `true`; belassen Sie es dabei.
- **Gemeinsame Nutzung einer `redis`-Instanz für Dev und Staging ohne DB-Offsets.**
  Dadurch kollidieren die Keyspaces. Verwenden Sie `portOffsets` und
  `redisDbOffset`.
- **Verwenden eines Container-Resets zum Leeren einer Datenbank.** Ein Reset behält benannte Volumes bei. Nutzen Sie das jeweilige geprüfte Wartungsverfahren der Datenbank, um deren Inhalte zu ändern.
- **Einbetten von Secrets als Klartext-Literale in Env-Templates.** Verwenden Sie das
  `${secret:X}`-Template; der Daemon entschlüsselt den Wert zum Zeitpunkt der Injektion.
- **Umgehen des Resolvers durch manuelles Schreiben von Docker Compose.**
  Abweichungen von `omnitron.config.ts` führen zu Reconciler-Thrashing.

## Bereitschaftsprüfung vor dem Provisioning {#readiness-before-provisioning}

Verwenden Sie `omnitron stack diagnose <project> <stack>` oder **Stacks → Diagnose**,
bevor Sie eine Umgebung starten. Dabei handelt es sich um eine reine Inspektion und nicht
um einen Probelauf (Dry-Run) von Anwendungs-Hooks. Der lokale Infrastrukturplan wird mit
demselben Resolver wie beim Provisioning aufgelöst, ohne Ports zu reservieren oder einen
neuen Owner zu registrieren.

Automatisch abgeleitete Datenbank- und Bucket-Anforderungen bleiben auch bei expliziten
Port- oder Zugangsdaten-Overrides erhalten. Widersprüchliche Deklarationen für denselben
Container führen zur Ablehnung des Plans, anstatt stillschweigend die Spezifikation der
ersten Anwendung zu wählen. Ein ungültiges Dienst-Preset lässt die Auflösung fehlschlagen,
statt auf einen anderen Legacy-Plan zurückzufallen. Weitere Informationen zur Abdeckung
finden Sie unter [Bereitschaftsberichte in der Console](./console.md#stacks) und zur
Automatisierung unter [CLI-Exit-Codes](./cli.md#stack-management).

## Siehe auch {#see-also}

- [Konfiguration](./configuration.md) — hier befindet sich `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Dienste-Referenz](./services-reference.md) — Methoden von `OmnitronInfra`
- [Architektur](./architecture.md#infrastructure-subsystem) — Einordnung in die Gesamtarchitektur
