---
sidebar_position: 8
id: "de/omnitron/infrastructure"
slug: "/de/docs/omnitron/infrastructure"
title: "Infrastruktur"
description: "Deklarative Bereitstellung von Postgres, Redis, S3 und benutzerdefinierten Containern."
locale: "de"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "fa36922b8881d3ad"
---

# Infrastruktur {#infrastructure}

Omnitron behandelt Infrastruktur als **deklarative Abhängigkeiten Ihrer
Apps**. Eine App deklariert, was sie benötigt (eine Postgres-Datenbank,
eine Redis-Instanz, einen benutzerdefinierten Blockchain-Daemon, ganz gleich was). Der
besitzende Stack stellt fehlende Services bereit, löst Verbindungsparameter auf und
injiziert sie beim App-Start. Eine Node-Allokation oder ein extern verwalteter Stack nutzt
explizite Verbindungseinstellungen, ohne eine weitere Kopie dieser Services bereitzustellen.

Verwenden Sie den [Topologie-Arbeitsbereich](./topology.md), um Platzierungen und Bindungen zu prüfen.
Knotenübergreifende Reparatur, ressourcenbewusste Platzierung und Datenwiederherstellung folgen dem
[Control-Plane-Design](./resilient-control-plane.md); die bloße Bereitstellung eines Containers
implementiert diese Garantien nicht.

Verifiziert gegen `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — Orchestrator-Service
- `service-resolver.ts` — wählt den passenden Provider pro Stack
- `container-runtime.ts` — Docker-Provider
- `stack-infra-manager.ts` — Lebenszyklus pro Stack
- `server-registry.ts` — Verbindungs-Registry für Bare-Metal
- `config-normalizer.ts` — Schema-Validierung
- `host-ingress.service.ts` — Lebenszyklus des gemeinsamen Host-Ingress
- `host-ingress-config.ts` — Host-Gateway-Konfiguration
- `infrastructure-gate.ts` — Bereitschaftsbarriere (blockiert den App-Start, bis Abhängigkeiten gesund sind)
- `phantom-endpoint-janitor.ts` — Bereinigung ungültiger Auflösungen
- `presets/` — integrierte Presets (postgres, redis, minio, openresty, tor)
- `runtime/` — Runtime-Verträge der Provider
- `types.ts` — öffentliche Typen
:::

## Zwei Deklarationsebenen {#two-layers-of-declaration}

| Ebene | Was Sie deklarieren | Wo |
| ----- | ---------------- | ----- |
| **Ökosystem** | Welche Services für das gesamte Projekt existieren | `omnitron.config.ts` → `infrastructure: { ... }` |
| **App** | Was diese spezifische App benötigt | `config/default.json` → `omnitron: { ... }` |

Die Ökosystem-Ebene besagt: „Wir betreiben Postgres auf Port 5432 mit diesen
Datenbanken“; die App-Ebene besagt: „Ich benötige Zugriff auf die Datenbank `main`
mit diesen Umgebungsvariablen“. Der Resolver verbindet beide Ebenen
miteinander.

## Zuständigkeit für die Infrastruktur {#infrastructure-ownership}

Die Abhängigkeits-Erkennung beantwortet, was eine Anwendung benötigt. Sie erteilt jedoch nicht jedem
Node die Berechtigung, diese Abhängigkeit bereitzustellen oder deren Migrationen auszuführen. Das Feld
`infrastructureOwnership` eines Stacks deklariert diese Zuständigkeit:

| Modus | Zuständigkeit |
| --- | --- |
| `stack` (Standard) | Der Stack führt erkannte Anforderungen mit Infrastruktur-Deklarationen zusammen, stellt Services bereit und ist für deren Migrationen zuständig |
| `controller` | Eine generierte lokale Node-Allokation startet Anwendungen mit vom Controller gelieferten Verbindungseinstellungen; ihr `managedOrigin` identifiziert das Quellprojekt bzw. den Quell-Stack |
| `external` | Der Stack startet Anwendungen gegen explizit konfigurierte bestehende Services; ein externer Betreiber ist für Bereitstellung und Migrationen zuständig |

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

Der Controller bleibt für die Infrastruktur des Quell-Stacks zuständig. Ein Neustart
seiner Node-Allokation darf Anwendungsanforderungen nicht als neue
`sample/deployed`-Container neu interpretieren, Standard-Datenbank-/Redis-Endpunkte einsetzen oder
Migrationen erneut ausführen. Die generierte Allokation behält die aufgelöste Anwendungskonfiguration
und ihre explizite Quellbindung bei. Dies steuert Omnitrons Bereitstellungs- und Migrationsphasen;
anwendungseigene Start-Hooks folgen weiterhin der eigenen Konfiguration der Anwendung
und müssen dieselbe Zuständigkeitsrichtlinie einhalten.

Nicht-besitzende Modi gelten nur für lokale Anwendungsallokationen, nicht für den
Remote-/Cluster-Stack des Controllers. Sie lehnen Infrastruktur-Deklarationen auf Stack-Ebene sowie
`serviceOverrides` ab und ignorieren Ökosystem-Standardwerte, die zu anderen Stacks gehören;
geben Sie Anwendungsverbindungen explizit an. Ein besitzender
Stack kann weiterhin externe Überschreibungen pro Service verwenden, wenn nur einige Abhängigkeiten
extern sind. Die Zuständigkeitsdiagnose unterscheidet diese Fälle von einem nicht verfügbaren
Docker-Daemon. Die externe Bereitschaft bleibt **unbekannt**, bis Endpunkterreichbarkeit,
Zugangsdaten und Schema durch geeignete Prüfungen verifiziert sind; das Überspringen der Bereitstellung
ist kein Beweis dafür, dass eine Datenbank bereit ist.

Eine Aktualisierung der Zuständigkeit kann veraltete In-Process-Monitore freigeben, wenn ein Stack
nicht mehr besitzend ist. Sie stoppt oder entfernt keine Container, verändert keine Volumes und führt keine Migrationen aus.
Eine Legacy-Allokation mit `managedOrigin`, aber ohne expliziten Zuständigkeitsmodus schlägt
sicherheitsgerichtet fehl (fail closed), bis sie migriert wird. Eine ältere, ungebundene generierte Konfiguration lässt sich nicht anhand
ihres Namens identifizieren; sie benötigt eine geprüfte Quellbindung und eine kompatible Runtime. Der neue
Generator korrigiert laufende Nodes nicht rückwirkend.

Ein Wartungsstopp mit `--keep-infrastructure` behält zudem eine dauerhafte
Aufbewahrungsrichtlinie bei. Der geprüfte Aufbewahrungsstart prüft bestehende native
Ressourcen erneut, ohne eine Bereitstellung vorzunehmen oder Einrichtung und Migrationen erneut auszuführen. Einfache Starts
und Autostart können diese Richtlinie nicht umgehen. Befolgen Sie die [Prüfung des Aufbewahrungsstarts](./cli.md#restart-with-preserved-infrastructure),
wenn Sie das beibehaltene Release fortsetzen; wählen Sie eine separat geprüfte Abstimmung (Reconciliation)
nur dann, wenn diese Änderungen beabsichtigt sind.

## Bereitschaft umfasst die erforderliche Service-Einrichtung {#readiness-includes-required-service-setup}

Ein laufender Container, ein erfolgreicher nativer Health-Check und eine abgeschlossene Service-Einrichtung
sind drei getrennte Sachverhalte. Omnitron behält alle drei im Blick. Ein Preset mit `postProvision` muss
erfolgreich abgeschlossen werden, bevor die Infrastruktur als bereit gilt. Das Anlegen von PostgreSQL-Datenbanken
und erforderlichen Erweiterungen sowie das Erstellen von MinIO-Buckets mit deaktiviertem anonymen Zugriff
sind verpflichtende Einrichtungsschritte. Ein Teilerfolg berechtigt den Stack nicht dazu, sich als
bereit zu melden; die Diagnose identifiziert die fehlgeschlagene Deklaration.

Verwenden Sie `omnitron infra status --stack <project>/<stack>` oder `omnitron stack status
<project> <stack>`, um den Einrichtungsstatus und dessen Grund einzusehen. Die Console zeigt denselben Nachweis
unter Containers und in der Stack-Infrastruktur an. Die Docker-Health-Spalte zeigt weiterhin das Ergebnis
des nativen Checks; dort kann `healthy` neben einer fehlgeschlagenen Einrichtung stehen. `pending` bedeutet, dass die Einrichtung
noch nicht abgeschlossen ist, `ready` bestätigt den Abschluss für die beobachtete Container-Generation
und `failed` nennt den Grund. Eine fehlende Einrichtungsbeobachtung ist **nicht verifiziert**;
ein älterer Daemon oder eine rein native Auflistung kann den Erfolg der Einrichtung nicht belegen. Wenn der
lokale Daemon nicht verfügbar ist, kennzeichnet der unbeschränkte Befehl `infra status` rein native Daten.

Ohne `--stack` erfasst das Inventar diese Maschine. Mit `--stack example/dev`
löst der Controller das öffentliche Projekt und den Stack auf und wählt dann lokale Container
anhand ihrer registrierten Zuständigkeits-Labels aus. Bei einem Remote- oder Cluster-Stack stammt die Antwort
von dessen Nodes. Ein Node, der null Services meldet, wird getrennt von einem Node ausgewiesen,
der sein Inventar gar nicht gemeldet hat. Eine unvollständige Abdeckung pro Node liefert
einen Exit-Code ungleich null und behält die Zeilen der antwortenden Nodes bei. Wenn der Controller
den angeforderten Stack nicht auflösen kann, meldet der Befehl den Fehler.

Eine fehlgeschlagene Einrichtung wird mit begrenztem Backoff wiederholt, solange die native Gesundheit dies zulässt. Dadurch
wird ein ansonsten gesunder Container nicht neu gestartet. Eine neue Container-Identität, eine neue Neustartzeit
oder geänderte Einrichtungsdeklarationen machen die vorherige Bestätigung ungültig. Eine Backend-Übergabe
bewahrt Beobachtungen; natives Polling kann eine fehlgeschlagene Einrichtung nicht löschen. Ein
älteres Backend erzwingt diese neuen Einrichtungsdiagnosen nach einem Rollback nicht.

Benutzerdefinierte Preset-Hooks müssen idempotent sein und bei jedem Fehler eines erforderlichen Schritts eine Exception werfen.
PostgreSQL-Erweiterungen müssen im ausgewählten Image vorhanden sein. Wiederholungsversuche der MinIO-Einrichtung stellen
`anonymous=none` auch für einen Bucket wieder her, der von einer älteren Konfiguration erstellt wurde. Einrichtungsfehler
nutzen Titan-Diagnosen und schwärzen bekannte Service-Zugangsdaten, bevor der Text gekürzt wird.
Ein Infrastruktur-Bereitschaftsergebnis bescheinigt keine Anwendungsschema-Migrationen,
externen Services oder End-to-End-Anwendungsgesundheit; dafür gibt es eigene Prüfungen.

Die native Regressionsprüfung `node test/runtime/preset-readiness.mjs dist` (aus
`apps/omnitron` nach dem Build) erfordert zwischengespeicherte PostgreSQL- und MinIO-Preset-Images.
Sie erstellt ausschließlich private Container ohne Netzwerk oder veröffentlichte Ports, mit begrenzter
CPU/Speicher-Zuweisung und arbeitsspeicherbasierten Daten und entfernt genau diese Container anschließend wieder.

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
  Preset-Registry expandiert dies zu einer vollständigen `IServiceRequirement`.
- **Vollständige Anforderung** — direktes `IServiceRequirement`-Objekt für
  benutzerdefinierte Services.

### Integrierte Presets {#built-in-presets}

| Preset | Typ | Standard-Ports | Hinweise |
| ------ | ---- | ------------- | ----- |
| `postgres` | Datenbank | `5432` | Konfigurierbare Erweiterungen, Datenbanken, Version |
| `redis` | Cache | `6379` | Konfigurierbare Maxmemory-Policy |
| `minio` | Speicher | `9000` (API), `9001` (Console) | Buckets, Quota, öffentlich/privat |
| `openresty` | Gateway | `8080` | Bindet `configDir` ein, Hot-Reload für Lua |
| `tor` | Daemon | konfigurierbar | Unterstützung für Hidden Services |

Presets sind versioniert: Eine Erhöhung der Omnitron-Version kann die
Preset-Standardwerte ändern, aber jedes Projekt fixiert seine eigene Ökosystem-Konfiguration.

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

Funktioniert aus Gründen der Abwärtskompatibilität weiterhin, aber die vereinheitlichte
`services: { ... }`-Map ist künftig die kanonische Form.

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

### Kurzform-Booleans {#shorthand-booleans}

| Deklaration | Wirkung |
| ----------- | ------ |
| `"database": true` | Erstellt automatisch eine Datenbank für diese App im gemeinsamen Postgres; injiziert `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Dialekt-Hinweis (die Preset-Architektur unterstützt Alternativen; derzeit ist nur `postgres` integriert) |
| `"redis": true` | Weist automatisch einen Redis-DB-Index im gemeinsamen Redis-Container zu; injiziert `REDIS_URL` |
| `"s3": true` | Standard-Bucket auf dem gemeinsamen MinIO (erstellt aus dem mitgelieferten MinIO-Dockerfile, sofern nicht über `image` / `docker.image` fixiert) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Benannter Bucket mit Quota |

`database.dedicated` und `redis.dedicated` existieren im TypeScript-Interface für zukünftige Kompatibilität, werden aber vom Resolver **nicht ausgewertet** — jede App in einem Stack teilt sich einen PostgreSQL-Container (getrennte Datenbanken) und einen Redis-Container (getrennte DB-Indizes). Verwenden Sie einen separaten Stack oder einen expliziten `serviceOverrides.external`-Host, wenn eine App einen isolierten Server benötigt.

### Benutzerdefinierte Infrastruktur {#custom-infrastructure}

Für Apps, die Infrastruktur über die Presets hinaus benötigen, deklarieren Sie eine
vollständige `IServiceRequirement` unter `infrastructure: { <name>: {...} }`.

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

Die App erhält beim Start ein buchstäbliches `SEARCH_URL=http://localhost:9200` und
`SEARCH_API_KEY=<decrypted value>`.

### Netzwerkmodi {#network-modes}

Mit `networkMode` lässt sich eine Deklaration pro Umgebung unterschiedlich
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

Legen Sie `networkMode` auf Stack-Ebene oder über eine Umgebungsvariable fest; der
Resolver wählt die passende Variante aus.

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

Das **Infrastruktur-Gate** (`infrastructure-gate.ts`) blockiert den App-Start,
bis jeder Service mit `critical: true` gesund ist. Nicht-kritische
Services arbeiten nach dem Best-Effort-Prinzip.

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

Struktur von `IServiceOverride`:

- `external: { host, ports }` — Bereitstellung deaktivieren, auf einen
  bestehenden Server verweisen.
- `docker: { ... }` — die Docker-Konfiguration überschreiben.
- `bareMetal: { ... }` — die Bare-Metal-Konfiguration überschreiben.
- `disabled: true` — diesen Service für diesen Stack vollständig überspringen.

Überschreibungen können mithilfe von `<appName>/<serviceName>`-Schlüsseln
auch auf App-Ebene eingegrenzt werden:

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
4. Fragt den Healthcheck von Docker zyklisch ab, bis der Zustand `healthy` erreicht ist (oder bis `startupTimeout`).
5. Meldet `ContainerState` an den Resolver.

Der Lebenszyklus der Container wird abgeglichen – der Provider prüft
periodisch, ob die deklarierten Services mit den laufenden Containern übereinstimmen.
Abgewichene Container werden neu gestartet; verwaiste Container werden entfernt.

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
und die Container-Umgebungsvariablen unter `environment` (nicht `env`) konfiguriert werden. Es gibt kein Feld
`privileged` oder `capabilities`.

### Container-Ressourcenlimits {#container-resource-limits}

`docker.resources` gilt für Service-Container und Docker-Anwendungen über
denselben Allokator:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Speichergrößen verwenden die binären Einheiten von Docker. Ein positives RAM-Limit oder eine positive Reservierung
muss mindestens 6 MiB betragen; eine Reservierung darf ein hartes Limit ungleich null nicht überschreiten. Die
Reservierung ist ein weiches Ziel (Soft Target), keine harte Obergrenze. Ein Wert von null für Arbeitsspeicher oder CPU entfernt das entsprechende
Limit; dadurch wird kein Swap konfiguriert. CPU-Werte müssen endlich, nichtnegativ und
exakt in Nano-CPUs darstellbar sein. Eine Shared-Memory-Größe von null wählt den Standardwert von
Docker. Ein auf oberster Ebene gesetztes `docker.shmSize` überschreibt
`docker.resources.shmSize`, sofern vorhanden.

Die Validierung erfolgt vor dem Erstellen von Netzwerken, Volumes oder Containern. Nach der Erstellung
prüft Omnitron die tatsächliche Docker-`HostConfig`, einschließlich etwaiger Überschreibungen der CPU-Quote;
ein Desired-Spec-Label allein ist noch kein Beleg dafür, dass die Limits durchgesetzt werden. Dieselbe
Beobachtung fließt in den Infrastruktur-Abgleich (Reconciliation) und die Übernahme bei einem Handoff ein.

**Bestehende Deployments:** Frühere Versionen konnten Ressourcendeklarationen beibehalten,
ohne sie an Docker weiterzugeben. Der Abgleich meldet solche Container nun als
neu zu erstellen, einschließlich zustandsbehafteter (stateful) Services. Prüfen Sie vor einem Wartungsfenster den Plan, die benannten
Volumes, die Image-Pins und die tatsächlichen Limits. Ein Backend-Handoff
muss nicht übereinstimmende Infrastruktur ablehnen, anstatt sie stillschweigend zu akzeptieren;
neue Container-IDs sind zu erwarten, wenn eine Neuerstellung erforderlich ist. Bestehende
benannte Volumes werden wiederverwendet, der Austausch des Containers unterbricht den Service jedoch.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Benannte Volumes werden bei Bedarf erstellt und überdauern Container-Neustarts.
Bind-Mounts lesen direkt aus den angegebenen Host-Pfaden.

## Bare-Metal-Provider {#bare-metal-provider}

Deklarieren Sie für `prod`-Stacks (oder überall dort, wo Sie kein Docker möchten)
Bare-Metal-Bereitstellungshinweise. Diese teilen Omnitron mit, wie der Service
auf dem Zielhost installiert, gefunden und validiert wird:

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

Für einen externen Host, den Sie nicht selbst verwalten, empfiehlt sich ein Stack-`serviceOverride`
mit `external: { host, ports }` (siehe unten) –
dadurch wird die Bereitstellung deaktiviert und lediglich die Verbindung verdrahtet.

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

Hier gibt es keine Service-Discovery-Schicht (keinen `consul`- / `k8s`-Provider)
– die Bare-Metal-Konfiguration beschreibt die Installation und das Layout auf dem Datenträger.
Produktive externe Endpunkte werden über `serviceOverrides.external` verdrahtet.

### Host-Pakete nachverfolgen {#tracking-host-packages}

Deklarieren Sie Host-Abhängigkeiten unter der Bare-Metal-Variante, die sie nutzt. Beispielsweise kann ein Service, der einen System-Tor-Proxy verwendet, das stabile Release für die Host-Distribution verfolgen.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Das optionale HTTPS-Repository wählt seinen Binärkanal `<VERSION_CODENAME>/main`. Konfigurieren Sie es auf dem Node mit einem bereichsbezogenen `Signed-By`-Schlüssel. Ohne ein Repository wählt die APT-Policy des Hosts den Paketkandidaten aus. Eine systemd-Abhängigkeit wie `Requires=tor@default.service` legt die Startreihenfolge der Services fest und enthält keine Einschränkung der Paketversion.

`omnitron infra inspect <project>/<stack>` liest lokale Paketindizes und meldet installierte sowie verfügbare Kandidatenversionen, Paket-Holds und Abweichungen bei den Paketquellen. Administratoren können dieselben Nachweise in Console unter **Stacks → Diagnose → Inspect hosts** einsehen. Die Stack-Bereitstellung aktualisiert die Paketlisten in einem unprivilegierten, privaten APT-Statusverzeichnis mit Berechtigung `0700`, bevor Versionen aufgelöst werden. Die Vorschau listet alle neuen transitiven Abhängigkeiten auf. Die Bereitstellung prüft die Auswahl erneut und lehnt Entfernungen, Downgrades, Änderungen an anderen installierten Paketen oder eine veränderte Abhängigkeitsmenge ab. Maintainer-Skripte von Paketen können Services neu starten; prüfen Sie ein Live-Upgrade daher in einem Wartungsfenster. Paketprüfungen laufen bei der Inspektion und der Bereitstellung. Konfigurieren Sie auf dem Host eine geplante Patch-Wartung, wenn Sie Aktualisierungen zwischen Deployments benötigen.

Für Bare-Metal-Services, die als verifizierte Archive statt als Distributionspakete ausgeliefert werden, deklarieren Sie `binaryRelease` (`name`, `version`, `executables` sowie pro Architektur `archives[arch]` mit `url`, `sha256` und optional `directory`). Die Bereitstellung überprüft den Digest des Archivs und entpackt ausführbare Dateien unter `/opt/omnitron/binaries/<name>/<version>` mithilfe des Python-3.9+-Verifizierers auf dem Host.

Das Docker-Preset `tor` besitzt einen eigenen Paketlebenszyklus. Sein Alpine-3.24-Entrypoint löst Tor beim Start aus dem Stable-Zweig auf, auch wenn im Container bereits ein Paket installiert ist. Laufende Prozesse behalten ihre aktuellen Binärdateien bis zum Neustart bei. Prüfen Sie den System-Proxy und das Onion-Gateway unabhängig voneinander.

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

Der Gesundheitsstatus (`health`) ist nur dann eine aktuelle Docker-Prüfung (Probe), solange der Container sich im Zustand `running` befindet. Ein gestoppter,
pausierter oder neu startender Container meldet seinen Lebenszyklusstatus und `health: none`;
eine von Docker gespeicherte Prüfung aus einem früheren Lauf wird nicht als aktuelles Ergebnis wiederverwendet.
`startedAt` und `healthCheck` (`{ completedAt, exitCode }`) werden auf
`IStackInfraStatus['services'][name]` nur dann befüllt, wenn der Container `running` ist,
`exitCode` eine sichere Ganzzahl ist und ein Vergleich mit Nanosekunden-Präzision bestätigt,
dass `completedAt >= startedAt` gilt – Prüfungen aus einer früheren Container-Inkarnation werden
selbst innerhalb derselben Millisekunde verworfen. `healthCheck` enthält Diagnose-Metadaten
für die zuletzt abgeschlossene native Prüfung (zu unterscheiden vom aggregierten `health`-Status; sie kann
über mehrere Abfragen hinweg unverändert bleiben, solange keine neuere Prüfung abgeschlossen wurde).
Exit-Fehler, OOM-Kills und deren Ursachen bleiben unter `error` verfügbar. Derselbe
Messwert speist CLI, Console und die Topologie.

## Abgleichsschleife {#reconcile-loop}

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

Nach dem erneuten Einlesen einer Projektkonfiguration löst das Starten eines gestoppten oder fehlgeschlagenen Stacks
die aktuelle Infrastrukturdeklaration erneut auf. Der lokale Manager und der
empfangende Node wenden diesen Plan über denselben Bereitstellungspfad an. Ein vorhandener
Observer wird wiederverwendet; seine erste Deklaration dient nicht als dauerhafter Cache. Das Starten eines
bereits laufenden Stacks bleibt idempotent und rollt keine Konfigurationsänderungen aus.

Ein geändertes Image, eine geänderte Umgebung, ein geänderter Mount, ein geänderter Befehl oder ein geänderter nativer Health-Check durchläuft
den regulären Spezifikationsabgleich. Nur betroffene Container werden neu erstellt;
unveränderte Services behalten ihre nativen Identitäten. Benannte Volumes bleiben erhalten.
Das Ändern des Datenbank- oder Bucket-Setups macht dessen vorheriges Readiness-Ergebnis ungültig, selbst
wenn die Container-Spezifikation unverändert bleibt, und das erforderliche Setup muss erneut erfolgreich durchlaufen.
Der Austausch von Containern kann den betroffenen Service unterbrechen: Planen Sie diese Unterbrechung ein
und prüfen Sie die Daten- und Schema-Kompatibilität, bevor Sie eine geänderte Deklaration anwenden.

Der vollständige Kandidat wird aufgelöst, bevor die vorherige Definition ersetzt wird.
Frühere Health-Sweeps, nativer Abgleich und die Endpunkt-Bereinigung laufen zuerst leer.
Gleichzeitige Bereitstellungs-, Stopp-, Ownership-Aktualisierungs- oder Backend-Handoff-Vorgänge können
keine widersprüchliche Operation für denselben Stack stillschweigend bestätigen. Ein fehlgeschlagener Wiederholungsversuch behält den
Observer und den akzeptierten Soll-Zustand für Diagnose und Wiederholung bei. Eine ungültige Auflösung
lässt die vorherige Definition unverändert.

Das Entfernen einer Deklaration gibt deren Observer frei; es löscht **nicht** den betreffenden
Container oder dessen Daten. Eine explizite Entfernung erfordert weiterhin den regulären geprüften Stopp-Pfad
für die vom Stack verwalteten Ressourcen. Eine reine Monitoring-Ownership-Aktualisierung bleibt ebenfalls
getrennt: Sie kann die Spezifikation eines beibehaltenen Containers nicht verändern.

Führen Sie nach dem Build `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
aus `apps/omnitron` aus, um die native Neukonfiguration, idempotente Wiederholungsversuche
und den geprüften Stopp/Start mit einem beibehaltenen Volume-Sentinel zu testen. Das Fixture verwendet
zwei isolierte Container aus dem zwischengespeicherten Image `alpine:3.24`, veröffentlicht keine Ports und entfernt
nach der Verifizierung ausschließlich seine eigenen Container und sein temporäres Volume.

### Ein gestoppter Container startet wieder {#a-container-you-stopped-comes-back}

Dies ist der Fall, dem Betreiber zuerst begegnen und der leicht mit
etwas anderem verwechselt wird. **Ein deklarierter Service, der nicht läuft, wird innerhalb
eines Ticks wieder gestartet** – bis zu 30 Sekunden nach dem Stoppen sieht es so aus, als wäre `docker stop`
rückgängig gemacht worden. Der Daemon protokolliert `Service not running — auto-restarting`.

Das sollten Sie wissen, bevor Sie versuchen, einen Ausfall gegen die Infrastruktur
zu reproduzieren: `docker stop sample-dev-redis` hält nur bis zum nächsten
Abgleichs-Tick an und hält den Service nicht dauerhaft unten. Der eigene `RestartCount` des Containers
bleibt bei `0` – Docker war es nicht –, während sich `StartedAt` verschiebt; daran können Sie
dies von einer Docker-Neustart-Policy unterscheiden. Um einen Service dauerhaft unten zu halten, stoppen Sie ihn
über `omnitron infra down` (was eine deklarierte Absicht ist und keine Abweichung, die der
Reconciler korrigiert), oder starten Sie einen Wegwerf-Container, den der Daemon nicht verwaltet.

### Wann die Versuche eingestellt werden {#when-it-stops-trying}

Ein fehlgeschlagener Neustart geht in ein exponentielles Backoff über: 30 Sekunden, mit Verdopplung bis zu einer Obergrenze
von 15 Minuten. Die Wiederherstellung eines laufenden **unhealthy**-Containers nutzt dieselbe Verzögerung
und zählt jeden Neuerstellungsversuch, einschließlich einer erfolgreichen Erstellung, deren neuer
Container nicht `healthy` geworden ist. `starting`, ein unbekannter Gesundheitszustand und ein erfolgreicher
Create-Aufruf begründen noch keine Wiederherstellung. Ein laufender Container, der als `healthy` beobachtet wird
(oder keine native Prüfung deklariert) und kein fehlgeschlagenes erforderliches Setup aufweist, setzt die Verzögerung zurück.
Das Backoff bleibt im Diagnose-Log des Daemons sichtbar.

Eine Wiederherstellung bei Zustand `unhealthy` erfordert alle folgenden Bedingungen:

- Unterschiedliche abgeschlossene, fehlgeschlagene Docker-Prüfungen für dieselbe vollständige Container-ID und
  dasselbe `StartedAt`; das erneute Lesen eines zwischengespeicherten Ergebnisses zählt nicht als weiterer Fehlschlag.
- Mindestens 60 Sekunden seit der ersten gültigen Beobachtung dieser `unhealthy`-Inkarnation,
  mit einem neuen Fehlschlag zu diesem Zeitpunkt oder danach.
- Eine letzte Prüfung, die nicht älter als 60 Sekunden ist und weder in der Zukunft noch vor dem
  aktuellen Container-Start datiert ist. Fehlende oder ungültige native Nachweise belassen den
  Container an Ort und Stelle und protokollieren, warum die Wiederherstellung wartet.
- Eine abgelaufene Wiederholungsverzögerung und eine frische native Inspektion unmittelbar vor
  dem Entfernen. Ein wiederhergestellter, neu gestarteter oder ersetzter Container hebt diese Entscheidung auf.

Der eigene `restarting`-Zustand von Docker bleibt seiner nativen Neustart-Policy überlassen. Automatische
Health-Wiederherstellung und reguläre Bereitstellung verwenden dieselbe Mutationssperre pro Container,
und beide laufen leer, bevor die Monitoring-Ownership übergeben wird. Nur die exakte
native ID mit passenden Omnitron-Allokations-Labels darf entfernt werden. Die Ausgabe des Prüfungsbefehls
ist von `healthCheck` ausgeschlossen; die Metadaten enthalten nur Abschlusszeitpunkt
und Exit-Code, sodass keine Befehlsausgabe über dieses Diagnosefeld nach außen dringen kann.

Ein Backend-Handoff behält native Fehlernachweise und Wiederholungsverzögerungen bei. Der Import eines
älteren Snapshots startet ein neues Bestätigungsfenster: Historische Abfragezähler können
keine unterschiedlichen Fehlschläge belegen. Ein Rollback auf ein älteres Backend stellt die Wiederherstellungs-Policy
dieser Version wieder her; es behält die neueren Sicherheitsgarantien nicht bei.

Um die echten Probe-Zeitstempel von Docker und die verstrichene Kulanzzeit zu überprüfen, führen Sie nach dem Build
`node test/runtime/native-health-recovery.mjs dist` aus `apps/omnitron` aus.
Der Test verwendet ein zwischengespeichertes `alpine:3.24`-Image in einem Wegwerf-Container mit
0,25 CPU, 32 MiB Arbeitsspeicher, ohne Netzwerk, Ports oder Volumes. Er beobachtet tatsächliche Fehlschläge
und die Wiederherstellung für mindestens 60 Sekunden und entfernt anschließend ausschließlich seinen eigenen Container.

## Phantom-Endpunkt-Janitor {#phantom-endpoint-janitor}

Apps, die abstürzen oder entfernt werden, hinterlassen veraltete Env-Injektionen
im State Store. Der Phantom-Janitor bereinigt diese:

- Endpunkte, auf die nur noch entfernte Apps verweisen → werden als Phantom markiert.
- Phantom-Endpunkte, die älter als das Aufbewahrungsfenster sind, werden aus
  dem State Store entfernt.
- Zugrunde liegende Docker-Container werden nicht entfernt, sofern dies nicht
  ausdrücklich angefordert wird (möglicherweise möchte der Betreiber die Daten behalten).

## Secrets in der Infrastruktur {#secrets-in-infrastructure}

Die Deklaration erfolgt über `secrets` pro Service:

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
`{ secret: 'X' }` verweist auf einen Schlüssel im verschlüsselten
Secret Store des Daemons (`omnitron secret set X ...`). Secrets werden
**zur Injektionszeit** aufgelöst — und niemals auf die Festplatte geschrieben.

## Health-Checks pro Service {#health-checks-per-service}

Ein Health-Check ist ein einzelnes diskriminiertes `{ type, target }`-Paar
und keine Menge verschachtelter Probe-Blöcke:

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

Es gibt vier Probe-Typen — `http`, `tcp`, `command` und `jsonrpc` (für JSON-RPC-2.0-Daemons
und RPC-Nodes). Das Infrastructure Gate nutzt diese, um zu entscheiden, wann
das Start-Gate für abhängige Apps freigegeben wird.

### Begrenzte JSON-RPC-Probes und private Probe-Accounts {#bounded-jsonrpc-probes}

JSON-RPC-Health-Checks behalten ihren bestehenden `CMD-SHELL`-Befehl und
ihren `containerSpecHash`, sofern Sie nicht `boundedProbe: true` aktivieren (ein explizites
`docker.healthCheck` hat immer Vorrang). Das Umschalten von `boundedProbe` ändert
den unveränderlichen Docker-Health-Check und erfordert in beiden Richtungen eine
geprüfte Container-Ersetzung (`--infrastructure preserve` lehnt Spec-Abweichungen ab):

- **Budgetierte Timeouts & sichere `curl`-Flags:** Erfordert einen äußeren Docker-`timeout >= 2ms`
  (Standard `'10s'`). Omnitron budgetiert die gesamte Übertragungszeit auf 80 % des Docker-Timeouts
  und das Connect-Timeout auf die Hälfte davon bis maximal `2s` (mindestens `1ms`; z. B. `10s`
  → `2s` Connect, `8s` `--max-time`) und führt `curl -q -sf --globoff --noproxy '*'` aus
  (deaktiviert `.curlrc`, Proxys und URL-Globbing). Ohne `requireResult` ersetzt es
  die äußere Shell durch `exec curl ... --output /dev/null`.
- **Strikte JSON-RPC-2.0-Validierung (`requireResult: true`):** Erfordert
  `boundedProbe: true`, `curl` 8.4+ und `jq` im Container. Begrenzt die Antwortgröße
  über `--max-filesize 65536` (64 KiB) und prüft curl-Exit `0`, HTTP `200`
  sowie ein einzelnes JSON-RPC-2.0-Objekt (`jsonrpc == "2.0"`, `id == "health"`, kein
  `error`-Feld, `has("result")`, `.result != null` — `false` und `0` sind gültig —
  und endliche Zahlen). Fehlt `jq`, schlägt die Probe fehl; Body- und Parse-Fehler werden
  verworfen, damit keine Probe-Ausgabe nach außen dringen kann.
- **Über den Vault bereitgestellte Probe-Zugangsdaten (`probeNetrcFile` / `probeNetrcAuth`):**
  Stellen Sie Zugangsdaten mit
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest)
  bereit oder rotieren Sie sie; dies schreibt `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` in einem
  `0700`-Verzeichnis). Mounten Sie das **übergeordnete Verzeichnis** schreibgeschützt (`readonly: true`,
  niemals als direkten Datei-Bind, da dieser den alten Inode bei atomaren Rotationen festhält) in
  `docker.volumes`, setzen Sie dann `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true` und lassen Sie Inline-`auth` weg.
  Daemons mit Cookie-Authentifizierung erfordern ein benutzerdefiniertes `command` oder `docker.healthCheck`.

## API-Gateway-Integration {#api-gateway-integration}

Wenn `gateway` konfiguriert ist (als Preset oder benutzerdefiniert), materialisiert
Omnitron eine OpenResty-Konfiguration aus Ihrem `configDir` sowie
automatisch generierte Upstream-Maps. Dafür ist `gateway-generator.ts` zuständig.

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

Das bedeutet, dass Ihr App-Prozess auf einen anderen Port wechseln kann, ohne dass
sich die vom Betreiber geschriebene nginx-Konfiguration ändert — die generierte Upstream-Map
verweist immer auf das aktuelle Ziel. Setzen Sie `GATEWAY_UPSTREAM_TRANSPORT=unix`,
wenn Sie an lokale Unix-Domain-Sockets routen; Omnitron öffnet bedingte
Host-TCP-Firewall-Regeln nur dann, wenn TCP-Upstreams dies erfordern.

## Host-eigener öffentlicher Ingress {#host-owned-public-ingress}

Auf mandantenfähigen Linux-Produktionshosts betreibt `OmnitronInfra` einen öffentlichen
OpenResty-Container unabhängig von Anwendungs-Stacks und Daemon-Neustarts.
Er trägt dedizierte `omnitron.host-ingress.*`-Labels und verzichtet bewusst auf
`omnitron.managed`-, Projekt- und Stack-Labels, sodass Stack-Teardowns und ein reguläres
`infra down` ihn niemals auswählen. Zustand und private unveränderliche Zertifikats-Snapshots
liegen in `~/.omnitron/host-ingress` (sichern Sie dieses Verzeichnis mit restriktiven Berechtigungen);
die Veröffentlichung nutzt `--pull never` mit einem über `@sha256:...`-Digest fixierten Image,
ein Linux-`flock`-Lock sowie begrenzte Container-Limits (`1` Worker, `1` CPU,
`256 MiB` RAM, `64` PIDs, `64 MiB` tmpfs).

Konfigurieren Sie den Host einmalig (die Einstellungen sind nach der Konfiguration unveränderlich; der
Control-Listener bindet ausschließlich an `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` legt `image` (`openresty/openresty@sha256:...`), `httpPort`,
`httpsPort`, `controlPort`, `certificateRoot` und `proxyPolicy` fest
(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }`
oder `{ "mode": "direct", "trustedCidrs": [] }`). Unbekannte HTTP-Hosts und unbekannte
TLS-SNI werden abgewiesen.

Anwendungen veröffentlichen Routen über Compare-and-Swap-Generationen, die durch das
vollständige Owner-Tupel `(project, stack, app)` indiziert sind (`expectedGeneration: null` nur bei
der ersten Veröffentlichung; Upstreams sind auf die Literale `127.0.0.1` oder
`::1` beschränkt; `maxBodyBytes` beträgt standardmäßig `16 MiB` mit Grenzen von `1–128 MiB`):

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron --json infra ingress status` | Schreibgeschützter Status: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Schreibgeschützte Zulassungsprüfung (Ownership, reservierte Ports, Schema, Übereinstimmung von Zertifikat-SAN und Schlüssel; meldet `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Unveränderliches Staging + echtes `nginx -t` ohne Veränderung von `current` (`nativeConfigValidated: true`, gibt `ownerRevision` zurück) |
| `omnitron --json infra ingress apply <manifest>` | Atomare Symlink-Veröffentlichung + Loopback-Generierungsbestätigung (unterstützt `preparedOwnerRevision` und initiales Legacy-`takeover`) |
| `omnitron --json infra ingress remove <manifest>` | Entfernt einen `(project, stack, app)`-Owner, während andere Mandanten unberührt bleiben |
| `omnitron --json infra ingress restore <manifest>` | Setzt einen Owner auf `fromGeneration` zurück, abgesichert durch `expectedGeneration` + `expectedOwnerRevision`, ohne andere Mandanten zu beeinträchtigen |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Macht die initiale Legacy-Origin-Übergabe mit Sequenz 1 rückgängig, bevor ein zweiter Mandant beitritt |
| `omnitron --json infra ingress recover` | Schließt ein unterbrochenes Veröffentlichungs- oder Takeover-Journal nach einem Absturz ab oder rollt es zurück |

Um einen Mandanten während eines Deployments in den Wartungsmodus zu versetzen, ohne
andere Mandanten zu stören, behalten Sie seine Domains, TLS und `reservedPorts` bei und ersetzen seine
Locations durch `[{ "path": "/", "deny": 503 }]` (liefert `503`, `Retry-After: 60`,
`Cache-Control: no-store`). Für die initiale Migration von einem App-eigenen Host-Netzwerk-Origin
geben Sie beim ersten `validate`/`apply` einen `takeover`-Deskriptor (`containerId`, `containerName`,
`expectedLabels` und eine Probe des fixierten Leaf-DER-`certificateSha256`) an;
`stack start --infrastructure preserve --dry-run` erfasst den verifizierten Vorgänger
unter `retainedIngress`. Siehe
[HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-INGRESS.md).

## Beibehaltene Infrastruktur-Bindings {#retained-infrastructure-bindings}

Bei der Migration eines Stacks weg von alter Host-eigener Infrastruktur (`postgres`,
`minio`, `nominatim`) läuft `OmnitronRetainedBindings` (`omnitron retained-bindings`)
über den lokalen Unix-Socket als explizites Custodian-Protokoll mit
bilateraler Ed25519- + X25519-ECDH-ES/A256GCM-Versiegelung:

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron retained-bindings identity` | Gibt die Public-Key-Identität des Custodians für die bilaterale Versiegelung aus |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Genehmigt ein geprüftes Legacy-Binding-Ticket anhand seines exakten Deklarations-Digests |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Versiegelt eine genehmigte Binding-Kapsel oder wendet sie auf eine neue Ausgabedatei an |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Widerruft ein zuvor genehmigtes Binding-Ticket |

## CLI-Oberfläche {#cli-surface}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron infra up` | Gesamte Infrastruktur bereitstellen |
| `omnitron infra down` | Verwaltete Standalone-Container anhand ihrer beobachteten Docker-IDs stoppen und entfernen. Ihre Volumes bleiben erhalten. Das veraltete Flag `--volumes` liefert einen Fehler. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Lokales Host-Inventar oder die beobachteten Container und die Einrichtung des ausgewählten Stacks |
| `omnitron infra logs [service] [-f] [-n N]` | Container-Logs fortlaufend anzeigen |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Die PostgreSQL-Shell des lokalen Stacks öffnen oder SQL einmalig ausführen. Der Befehl gibt den Exit-Status des Clients zurück. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Die Redis-Shell des lokalen Stacks öffnen oder einen Redis-Befehl in der ausgewählten Datenbank ausführen. |
| `omnitron infra migrate [app] [--dry-run]` | Migrations-Skripte von Workspace-Paketen in Abhängigkeitsreihenfolge auflösen und ausführen. Verwenden Sie `--dry-run`, um die Pakete zu prüfen. |
| `omnitron infra reset --yes` | Verwaltete Standalone-Container neu erstellen und ihre bestehenden Volumes wiederverwenden. |

Wenn mehrere Stacks denselben Service auf einem Host betreiben, wählen Sie den besitzenden Stack explizit aus. Die CLI gleicht die Projekt- und Stack-Labels ab und öffnet den inspizierten Container anhand seiner ID. Eine fehlende zugehörige Anwendungsdatenbank beendet den Befehl mit einem Fehler. Öffnen Sie für einen Remote-Stack ein Terminal auf dem entsprechenden Node und führen Sie den Befehl dort aus.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Vollständige Referenz: [CLI / Infrastruktur](./cli.md#infrastructure).

## Fehlerbilder {#failure-modes}

| Symptom | Ursache | Lösung |
| ------- | ------- | ------ |
| App hängt bei „waiting for infrastructure“ | Kritischer Service ist ungesund oder läuft ins Timeout | Mit `omnitron infra status` prüfen; `startupTimeout` erhöhen |
| `omnitron infra up` meldet Port-Kollision | Zwei Stacks konkurrieren um denselben Port | `portOffsets` in den Stack-Einstellungen verwenden |
| Reconciler erstellt einen Container fortlaufend neu | Image wurde geändert, aber Cache ist veraltet | `docker pull` oder `omnitron infra reset` ausführen |
| Phantom-Umgebungsvariablen in der App | Alte Service-Deklaration nicht bereinigt | Der Phantom-Janitor erledigt dies automatisch; nach Ablauf des Aufbewahrungsfensters erneut ausführen |
| Health-Check ist erfolgreich, aber App kann keine Verbindung herstellen | Netzwerk-Firewall / Docker-Netzwerk stimmt nicht überein | Prüfen, ob sich der Container im richtigen Netzwerk befindet; `omnitron infra logs <service>` prüfen |

## Anti-Patterns {#anti-patterns}

- **`DATABASE_URL` im App-Code hartcodieren.** Der eigentliche Zweck
  des Subsystems besteht darin, sie zu injizieren. Lesen Sie `process.env.DATABASE_URL`.
- **`critical: true` bei essenziellen Services weglassen.** Ohne diese Einstellung
  startet die App, bevor die Datenbank bereit ist, und stürzt hart
  ab. Der Standardwert ist `true`; belassen Sie ihn dabei.
- **Eine `redis`-Instanz zwischen Dev und Staging ohne DB-Offsets teilen.**
  Die Keyspaces kollidieren. Verwenden Sie `portOffsets` und
  `redisDbOffset`.
- **Einen Container-Reset zum Leeren einer Datenbank verwenden.** Ein Reset behält benannte Volumes bei. Nutzen Sie das geprüfte Wartungsverfahren der jeweiligen Datenbank, um deren Inhalt zu ändern.
- **Secrets als Literale in Env-Templates einbetten.** Verwenden Sie das
  `${secret:X}`-Template; der Daemon entschlüsselt es zur Injektionszeit.
- **Docker-Compose-Dateien manuell statt über den Resolver erstellen.**
  Abweichungen von `omnitron.config.ts` verursachen Reconciler-Thrashing.

## Bereitschaftsprüfung vor dem Provisioning {#readiness-before-provisioning}

Führen Sie `omnitron stack diagnose <project> <stack>` aus oder nutzen Sie **Stacks → Diagnose**,
bevor Sie eine Umgebung starten. Dabei handelt es sich um eine reine Analyse, nicht um eine
Dry-Run-Ausführung von Anwendungs-Hooks. Sie löst den lokalen Infrastrukturplan mit demselben
Resolver auf wie das Provisioning, ohne Ports zu reservieren oder einen neuen Eigentümer zu registrieren.

Automatisch abgeleitete Datenbank- und Bucket-Anforderungen bleiben auch bei expliziten Port-
oder Zugangsdaten-Überschreibungen erhalten. Widersprüchliche Deklarationen für denselben Container
führen zur Ablehnung des Plans, anstatt stillschweigend die Spezifikation der ersten Anwendung zu wählen.
Ein ungültiges Service-Preset lässt die Auflösung fehlschlagen, anstatt auf einen anderen Legacy-Plan
zurückzufallen. Weitere Informationen zur Abdeckung finden Sie unter
[Bereitschaftsberichte in der Console](./console.md#stacks) sowie zu den
[CLI-Exit-Codes](./cli.md#stack-management) für die Automatisierung.

## Siehe auch {#see-also}

- [Konfiguration](./configuration.md) — hier ist `infrastructure: { ... }` definiert
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Services-Referenz](./services-reference.md) — Methoden von `OmnitronInfra`
- [Architektur](./architecture.md#infrastructure-subsystem) — Einordnung in das Gesamtsystem
