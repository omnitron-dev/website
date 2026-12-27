---
sidebar_position: 8
id: "de/omnitron/infrastructure"
slug: "/de/docs/omnitron/infrastructure"
title: "Infrastruktur"
description: "Deklarative Bereitstellung von Postgres / Redis / S3 / benutzerdefinierten Containern."
locale: "de"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "17cb9103432824e6"
---

# Infrastruktur {#infrastructure}

Omnitron behandelt Infrastruktur als **deklarative Abhängigkeiten Ihrer
Apps**. Eine App deklariert, was sie benötigt (eine Postgres-Datenbank,
eine Redis-Instanz, einen benutzerdefinierten Blockchain-Daemon – alles Beliebige).
Der besitzende Stack stellt fehlende Services bereit, löst Verbindungsparameter
auf und injiziert sie beim App-Start. Eine Node-Zuweisung oder ein extern
verwalteter Stack verwendet explizite Verbindungseinstellungen, ohne eine weitere
Kopie dieser Services bereitzustellen.

Verwenden Sie den [Topologie-Arbeitsbereich](./topology.md), um Platzierungen
und Bindings zu prüfen. Node-übergreifende Reparatur, ressourcenbewusste
Platzierung und Datenwiederherstellung folgen dem [Control-Plane-Design](./resilient-control-plane.md);
die bloße Bereitstellung eines Containers implementiert diese Garantien nicht.

Verifiziert anhand von `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — Orchestrator-Service
- `service-resolver.ts` — wählt den passenden Provider pro Stack
- `container-runtime.ts` — Docker-Provider
- `stack-infra-manager.ts` — Lebenszyklus pro Stack
- `server-registry.ts` — Bare-Metal-Verbindungsregistry
- `config-normalizer.ts` — Schemavalidierung
- `host-ingress.service.ts` — Lebenszyklus des gemeinsamen Host-Ingress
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
Datenbanken“; die App-Ebene besagt: „Ich benötige Zugriff auf die Datenbank
`main` mit diesen Umgebungsvariablen“. Der Resolver verknüpft beides miteinander.

## Infrastruktur-Zuständigkeit {#infrastructure-ownership}

Die Erkennung von Abhängigkeiten beantwortet, was eine Anwendung benötigt. Sie
erteilt nicht jedem Node die Berechtigung, diese Abhängigkeit bereitzustellen
oder ihre Migrationen auszuführen. Das Feld `infrastructureOwnership` eines
Stacks deklariert diese Zuständigkeit:

| Modus | Zuständigkeit |
| --- | --- |
| `stack` (Standard) | Der Stack führt erkannte Anforderungen mit Infrastrukturdeklarationen zusammen, stellt Services bereit und verantwortet deren Migrationen |
| `controller` | Eine generierte lokale Node-Zuweisung startet Anwendungen mit vom Controller bereitgestellten Verbindungseinstellungen; ihr `managedOrigin` identifiziert das Quellprojekt bzw. den Quell-Stack |
| `external` | Der Stack startet Anwendungen gegen explizit konfigurierte bestehende Services; ein externer Betreiber verantwortet Bereitstellung und Migrationen |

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

Der Controller bleibt für die Infrastruktur des Quell-Stacks verantwortlich. Ein
Neustart seiner Node-Zuweisung darf Anwendungsanforderungen nicht als neue
`sample/deployed`-Container neu interpretieren, Standard-Datenbank-/Redis-Endpunkte
einsetzen oder Migrationen erneut ausführen. Die generierte Zuweisung behält die
aufgelöste Anwendungskonfiguration sowie ihr explizites Source-Binding bei. Dies
regelt die Bereitstellungs- und Migrationsphasen von Omnitron; anwendungseigene
Startup-Hooks folgen weiterhin der eigenen Konfiguration der Anwendung und müssen
dieselbe Zuständigkeitsrichtlinie einhalten.

Nicht-besitzende Modi gelten nur für lokale Anwendungszuweisungen, nicht für den
Remote-/Cluster-Stack des Controllers. Sie lehnen Infrastrukturdeklarationen auf
Stack-Ebene und `serviceOverrides` ab und ignorieren Ökosystem-Standards anderer
Stacks; geben Sie Anwendungsverbindungen explizit an. Ein besitzender Stack kann
dennoch externe Overrides pro Service verwenden, wenn nur einige Abhängigkeiten
extern sind. Die Zuständigkeitsdiagnose unterscheidet diese Fälle von einem nicht
verfügbaren Docker-Daemon. Die externe Readiness bleibt **unbekannt**, bis
Endpunkterreichbarkeit, Zugangsdaten und Schema durch geeignete Prüfungen
verifiziert sind; das Überspringen der Bereitstellung ist kein Nachweis dafür,
dass eine Datenbank bereit ist.

Eine Aktualisierung der Zuständigkeit kann veraltete In-Process-Monitore freigeben,
wenn ein Stack nicht-besitzend wird. Sie stoppt oder entfernt keine Container,
verändert keine Volumes und führt keine Migrationen aus. Eine Legacy-Zuweisung
mit `managedOrigin`, aber ohne expliziten Zuständigkeitsmodus schlägt sicher
fehl (fail-closed), bis sie migriert wurde. Eine ältere, ungebundene generierte
Konfiguration lässt sich nicht anhand ihres Namens identifizieren; sie benötigt
ein auditiertes Source-Binding und eine kompatible Runtime. Der neue Generator
korrigiert laufende Nodes nicht rückwirkend.

Ein Wartungsstopp mit `--keep-infrastructure` behält außerdem eine dauerhafte
Erhaltungsrichtlinie bei. Der geprüfte Erhaltungsstart überprüft bestehende native
Ressourcen erneut, ohne sie bereitzustellen oder Setup und Migrationen erneut
auszuführen. Einfache Starts und Autostart können diese Richtlinie nicht umgehen.
Folgen Sie der [Prüfung des Erhaltungsstarts](./cli.md#restart-with-preserved-infrastructure),
wenn Sie das beibehaltene Release fortsetzen; wählen Sie eine separat geprüfte
Abstimmung nur dann, wenn diese Änderungen beabsichtigt sind.

## Readiness umfasst erforderliches Service-Setup {#readiness-includes-required-service-setup}

Ein laufender Container, eine erfolgreiche native Health-Probe und ein
abgeschlossenes Service-Setup sind getrennte Sachverhalte. Omnitron speichert alle
drei. Ein Preset mit `postProvision` muss erfolgreich abgeschlossen werden, bevor
die Infrastruktur als bereit gilt. Die Erstellung von PostgreSQL-Datenbanken samt
erforderlichen Erweiterungen sowie die Erstellung von MinIO-Buckets mit
deaktiviertem anonymem Zugriff sind zwingendes Setup. Ein Teilerfolg erlaubt es
dem Stack nicht, sich als bereit zu melden; die Diagnose benennt die
fehlgeschlagene Deklaration.

Verwenden Sie `omnitron infra status --stack <project>/<stack>` oder `omnitron stack status
<project> <stack>`, um den Setup-Status und dessen Grund einzusehen. Die Console
zeigt dieselben Nachweise unter Containers und Stack-Infrastruktur an. Die
Docker-Health-Spalte bleibt das Ergebnis der nativen Probe; sie kann neben einem
fehlgeschlagenen Setup `healthy` anzeigen. `pending` bedeutet, dass das Setup noch
nicht abgeschlossen ist, `ready` bestätigt den Abschluss für die beobachtete
Container-Generation, und `failed` enthält den jeweiligen Grund. Eine fehlende
Setup-Beobachtung ist **nicht verifiziert**; ein älterer Daemon oder eine rein
native Auflistung kann nicht belegen, dass das Setup erfolgreich war. Wenn der
lokale Daemon nicht verfügbar ist, kennzeichnet das unbeschränkte `infra status`
rein native Daten.

Ohne `--stack` erfasst das Inventar diese Maschine. Mit `--stack example/dev`
löst der Controller das öffentliche Projekt und den Stack auf und wählt dann
lokale Container anhand ihrer registrierten Zuständigkeits-Labels aus. Bei einem
Remote- oder Cluster-Stack stammt die Antwort von dessen Nodes. Ein Node, der
null Services meldet, wird getrennt von einem Node ausgewiesen, der sein Inventar
nicht gemeldet hat. Eine unvollständige Abdeckung pro Node liefert einen Exit-Code
ungleich null und behält die Zeilen der antwortenden Nodes bei. Wenn der
Controller den angeforderten Stack nicht auflösen kann, meldet der Befehl den
Fehler.

Ein fehlgeschlagenes Setup wird mit begrenztem Backoff erneut versucht, solange
der native Health-Status dies zulässt. Dadurch wird ein ansonsten gesunder
Container nicht neu gestartet. Eine neue Container-Identität, eine neue
Neustartzeit oder geänderte Setup-Deklarationen machen die vorherige Bestätigung
ungültig. Ein Backend-Handoff bewahrt die Beobachtungen; natives Polling kann ein
fehlgeschlagenes Setup nicht löschen. Ein älteres Backend erzwingt diese neuen
Setup-Diagnosen nach einem Rollback nicht.

Benutzerdefinierte Preset-Hooks müssen idempotent sein und bei jedem Fehler eines
erforderlichen Schritts eine Exception werfen. PostgreSQL-Erweiterungen müssen im
gewählten Image vorhanden sein. MinIO-Setup-Wiederholungsversuche stellen
`anonymous=none` selbst für einen Bucket wieder her, der von einer älteren
Konfiguration erstellt wurde. Setup-Fehler verwenden Titan-Diagnosen und schwärzen
bekannte Service-Zugangsdaten, bevor der Text gekürzt wird. Ein Ergebnis zur
Infrastruktur-Readiness bescheinigt weder Anwendungs-Schemamigrationen noch
externe Services oder die End-to-End-Anwendungsgesundheit; dafür gibt es separate
Prüfungen.

Die native Regressionsprüfung `node test/runtime/preset-readiness.mjs dist` (nach
dem Build aus `apps/omnitron` ausgeführt) erfordert zwischengespeicherte
PostgreSQL- und MinIO-Preset-Images. Sie erstellt ausschließlich private Container
ohne Netzwerk oder veröffentlichte Ports, mit begrenzter CPU/Arbeitsspeicher und
arbeitsspeichergestützten Daten, und entfernt genau diese Container anschließend
wieder.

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
| `redis` | Cache | `6379` | Konfigurierbare `maxmemory`-Richtlinie |
| `minio` | Storage | `9000` (API), `9001` (Console) | Buckets, Kontingent, öffentlich/privat |
| `openresty` | Gateway | `8080` | Bindet `configDir` ein, Hot-Reload-fähiges Lua |
| `tor` | Daemon | konfigurierbar | Unterstützung für Hidden Services |

Presets sind versioniert: Ein Hochstufen der Omnitron-Version kann
Preset-Standardwerte ändern, aber jedes Projekt fixiert seine eigene
Ökosystem-Konfiguration.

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

Funktioniert weiterhin aus Gründen der Abwärtskompatibilität, aber die
vereinheitlichte `services: { ... }`-Map ist künftig die kanonische Form.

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

Der Resolver führt dies mit der Deklaration auf Ökosystem-Ebene zusammen und
erzeugt die Env-Injektion pro App.

### Boolesche Kurzformen {#shorthand-booleans}

| Deklaration | Auswirkung |
| ----------- | ---------- |
| `"database": true` | Erstellt automatisch eine Datenbank für diese App im gemeinsamen Postgres; injiziert `DATABASE_URL` |
| `"database": { "dedicated": true }` | Stellt einen dedizierten Postgres-Container bereit |
| `"database": { "dialect": "mysql" }` | Dialekt-Hinweis (die Preset-Architektur unterstützt Alternativen; heute ist nur `postgres` integriert) |
| `"redis": true` | Weist automatisch einen Redis-DB-Index zu; injiziert `REDIS_URL` |
| `"redis": { "dedicated": true }` | Dedizierter Redis-Container |
| `"s3": true` | Standard-Bucket auf dem gemeinsamen MinIO |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Benannter Bucket mit Kontingent |

### Benutzerdefinierte Infrastruktur {#custom-infrastructure}

Für Apps, die Infrastruktur über die Presets hinaus benötigen, deklarieren Sie ein
vollständiges `IServiceRequirement` unter `infrastructure: { <name>: {...} }`.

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

Die App erhält beim Start wörtlich `SEARCH_URL=http://localhost:9200` und
`SEARCH_API_KEY=<decrypted value>`.

### Netzwerkmodi {#network-modes}

Mit `networkMode` lässt sich eine einzige Deklaration je nach Umgebung
unterschiedlich bereitstellen:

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
bis jeder Service mit `critical: true` healthy ist. Nicht-kritische Services
erfolgen nach dem Best-Effort-Prinzip.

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

- `external: { host, ports }` — Bereitstellung deaktivieren und auf einen
  bestehenden Server verweisen.
- `docker: { ... }` — die Docker-Konfiguration überschreiben.
- `bareMetal: { ... }` — die Bare-Metal-Konfiguration überschreiben.
- `disabled: true` — diesen Service für diesen Stack vollständig überspringen.

Overrides können mit `<appName>/<serviceName>`-Schlüsseln auch auf eine App
beschränkt werden:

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
3. Startet den Container mit den deklarierten Ports / Volumes / Env-Variablen.
4. Fragt den Healthcheck von Docker ab, bis der Zustand `healthy` erreicht ist (oder `startupTimeout` abläuft).
5. Meldet `ContainerState` an den Resolver.

Der Container-Lebenszyklus wird abgeglichen (Reconciliation) – der Provider prüft regelmäßig, ob die deklarierten Services den laufenden Containern entsprechen. Abgewichene Container werden neu gestartet; verwaiste Container werden entfernt.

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

Beachten Sie, dass `volumes` eine **Map** (`name → path | spec`) und kein Array ist, und dass die Container-Umgebungsvariablen über `environment` (nicht `env`) konfiguriert werden. Es gibt kein `privileged`- / `capabilities`-Feld.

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

Speichergrößen verwenden die Binäreinheiten von Docker. Ein positives RAM-Limit oder eine Reservierung muss mindestens 6 MiB betragen; eine Reservierung darf ein hartes Limit ungleich null nicht überschreiten. Die Reservierung ist ein weiches Ziel, keine harte Obergrenze. Null bei Speicher oder CPU hebt das jeweilige Limit auf; dadurch wird kein Swap konfiguriert. CPU-Werte müssen endlich, nicht negativ und exakt in Nano-CPUs darstellbar sein. Eine Shared-Memory-Größe von null wählt den Standardwert von Docker. Ein Top-Level-`docker.shmSize` überschreibt, sofern vorhanden, `docker.resources.shmSize`.

Die Validierung läuft vor dem Erstellen von Netzwerken, Volumes oder Containern. Nach der Erstellung prüft Omnitron die tatsächliche Docker-`HostConfig`, einschließlich CPU-Quota-Overrides; ein Desired-Spec-Label allein ist kein Beleg dafür, dass die Limits durchgesetzt werden. Dieselbe Beobachtung fließt in den Infrastrukturabgleich und die Handoff-Übernahme ein.

**Bestehende Deployments:** Frühere Versionen konnten Ressourcendeklarationen beibehalten, ohne sie an Docker weiterzugeben. Der Abgleich meldet diese Container nun als neu zu erstellen, einschließlich zustandsbehafteter Services (Stateful Services). Prüfen Sie den Plan, benannte Volumes, Image-Pins und tatsächliche Limits vor einem Wartungsfenster. Ein Backend-Handoff muss nicht übereinstimmende Infrastruktur ablehnen, statt sie stillschweigend zu akzeptieren; Ersatz-Container-IDs sind zu erwarten, wenn eine Neuerstellung erforderlich ist. Bestehende benannte Volumes werden wiederverwendet, aber der Container-Austausch unterbricht den Service.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Benannte Volumes werden bei Bedarf erstellt und überdauern Container-Neustarts. Bind-Mounts lesen unverändert von Host-Pfaden.

## Bare-Metal-Provider {#bare-metal-provider}

Für `prod`-Stacks (oder überall dort, wo Sie kein Docker möchten) deklarieren Sie Bare-Metal-Provisioning-Hinweise. Diese teilen Omnitron mit, wie der Service auf dem Zielhost installiert, lokalisiert und validiert wird:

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

Für einen externen Host, den Sie nicht verwalten, sollten Sie ein Stack-`serviceOverride` mit `external: { host, ports }` bevorzugen (siehe unten) – das deaktiviert das Provisioning und verdrahtet lediglich die Verbindung.

### `IBareMetalServiceConfig` {#ibaremetalserviceconfig}

```typescript
interface IBareMetalServiceConfig {
  apt?:             { latest: string[]; repository?: string };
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

Es gibt hier keine Service-Discovery-Schicht (keinen `consul`- / `k8s`-Provider) – die Bare-Metal-Konfiguration beschreibt Installation + Layout auf der Festplatte. Produktive externe Endpunkte werden über `serviceOverrides.external` verdrahtet.

### Host-Pakete verfolgen {#tracking-host-packages}

Deklarieren Sie Host-Abhängigkeiten unter der Bare-Metal-Variante, die sie nutzt. Beispielsweise kann ein Service, der einen System-Tor-Proxy verwendet, das stabile Release für die Host-Distribution verfolgen.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Das optionale HTTPS-Repository wählt seinen `<VERSION_CODENAME>/main`-Binärkanal aus. Konfigurieren Sie es auf dem Node mit einem bereichsbezogenen `Signed-By`-Schlüssel. Ohne Repository wählt die APT-Policy des Hosts den Kandidaten aus. Eine systemd-Abhängigkeit wie `Requires=tor@default.service` legt die Startreihenfolge der Services fest und enthält keine Paketversionsbeschränkung.

`omnitron infra inspect <project>/<stack>` liest lokale Indizes und meldet installierte Versionen und Kandidatenversionen, Paket-Holds sowie Quellenabweichungen. Administratoren können dieselben Nachweise unter **Stacks → Diagnose → Inspect hosts** in Console einsehen. Das Stack-Provisioning aktualisiert die Indizes, bevor Versionen aufgelöst werden. Die Vorschau listet alle neuen transitiven Abhängigkeiten auf. Das Provisioning prüft die Auswahl erneut und lehnt Entfernungen, Downgrades, Änderungen an anderen installierten Paketen oder eine geänderte Abhängigkeitsmenge ab. Paket-Maintainer-Skripte können Services neu starten; prüfen Sie ein Live-Upgrade daher in einem Wartungsfenster. Paketprüfungen laufen bei Inspektion und Provisioning. Konfigurieren Sie geplante Patch-Wartungen auf dem Host, wenn Sie Updates zwischen Deployments benötigen.

Das Docker-Preset `tor` hat einen eigenen Paket-Lebenszyklus. Sein Alpine-3.24-Entrypoint löst Tor beim Start aus dem `stable`-Branch auf, auch wenn im Container bereits ein Paket installiert ist. Laufende Prozesse behalten ihre aktuellen Binaries bis zu einem Neustart. Prüfen Sie den System-Proxy und das Onion-Gateway unabhängig voneinander.

## Container-Zustand {#container-state}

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

`omnitron infra status` / `omnitron infra ps` geben dies aus.

`health` ist nur dann eine aktuelle Docker-Probe, solange der Container `running` ist. Ein gestoppter, pausierter oder neu startender Container meldet seinen Lebenszyklusstatus und `health: none`; die von Docker gespeicherte Probe aus dem vorherigen Lauf wird nicht als aktuelles Urteil wiederverwendet. Exit-Fehler, OOM-Kills und deren Gründe bleiben in `error` verfügbar. Dieselbe Auswertung speist CLI, Console und Topologie.

## Abgleichschleife {#reconcile-loop}

Ein periodischer Reconciler läuft innerhalb des Daemons:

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

Nach dem erneuten Einlesen der Konfiguration eines Projekts löst das Starten seines gestoppten oder fehlgeschlagenen Stacks die aktuelle Infrastrukturdeklaration erneut auf. Der lokale Manager und der empfangende Node wenden diesen Plan über denselben Provisioning-Pfad an. Ein vorhandener Observer wird wiederverwendet; seine erste Deklaration ist kein permanenter Cache. Das Starten eines bereits laufenden Stacks bleibt idempotent und deployt keine Konfigurationsänderungen.

Ein geändertes Image, Environment, ein geänderter Mount, Command oder nativer Healthcheck durchläuft den normalen Spezifikationsabgleich. Nur betroffene Container werden neu erstellt; unveränderte Services behalten ihre nativen Identitäten. Benannte Volumes bleiben erhalten. Eine Änderung des Datenbank- oder Bucket-Setups macht das vorherige Readiness-Ergebnis ungültig, selbst wenn die Container-Spezifikation unverändert ist, und das erforderliche Setup muss erneut erfolgreich durchlaufen werden. Ein Container-Austausch kann den betroffenen Service unterbrechen: Planen Sie diese Unterbrechung ein und prüfen Sie die Daten-/Schemakompatibilität, bevor Sie eine geänderte Deklaration anwenden.

Der vollständige Kandidat wird aufgelöst, bevor die vorherige Definition ersetzt wird. Frühere Health-Sweeps, native Reconciliation und Endpoint-Bereinigung laufen zuerst aus. Gleichzeitiges Provisioning, Stoppen, Ownership-Refresh oder Backend-Handoff können eine widersprüchliche Operation für denselben Stack nicht stillschweigend bestätigen. Ein fehlgeschlagener Wiederholungsversuch behält den Observer und den akzeptierten gewünschten Zustand zur Diagnose und erneuten Ausführung bei. Eine ungültige Auflösung lässt die vorherige Definition intakt.

Das Entfernen einer Deklaration gibt ihren Observer frei; es löscht **nicht** diesen Container oder seine Daten. Eine explizite Entfernung erfordert weiterhin den regulären geprüften Stop-Pfad für die Ressourcen im Besitz des Stacks. Ein reiner Monitoring-Ownership-Refresh bleibt ebenfalls getrennt: Er kann die Spezifikation eines beibehaltenen Containers nicht ändern.

Führen Sie nach dem Build `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json` aus `apps/omnitron` aus, um native Rekonfiguration, idempotenten Retry und geprüften Stop/Start mit einem beibehaltenen Volume-Sentinel zu testen. Die Fixture verwendet zwei isolierte Container aus dem gecachten `alpine:3.24`, veröffentlicht keine Ports und entfernt nach der Verifizierung nur ihre eigenen Container und das temporäre Volume.

### Ein gestoppter Container startet wieder {#a-container-you-stopped-comes-back}

Das ist der Fall, auf den Operatoren zuerst stoßen und der leicht mit etwas anderem verwechselt wird. **Ein deklarierter Service, der nicht läuft, wird innerhalb eines Ticks erneut gestartet** – bis zu 30 Sekunden, nachdem Sie ihn gestoppt haben, wirkt `docker stop` wie rückgängig gemacht. Der Daemon protokolliert `Service not running — auto-restarting`.

Das sollten Sie wissen, bevor Sie versuchen, einen Ausfall gegen die Infrastruktur zu reproduzieren: `docker stop sample-dev-redis` hält nur bis zum nächsten Reconciliation-Tick vor, anstatt den Service dauerhaft unten zu halten. Der eigene `RestartCount` des Containers bleibt `0` – Docker hat es nicht getan –, während sich `StartedAt` verschiebt; daran unterscheiden Sie dieses Verhalten von einer Docker-Restart-Policy. Um einen Service angehalten zu lassen, stoppen Sie ihn über `omnitron infra down` (was eine deklarierte Absicht ist und keine Abweichung, die der Reconciler korrigiert), oder starten Sie einen Wegwerf-Container, den der Daemon nicht verwaltet.

### Wann er aufhört es zu versuchen {#when-it-stops-trying}

Ein fehlgeschlagener Neustart geht in ein exponentielles Backoff über: 30 Sekunden, jeweils verdoppelt bis zu einer Obergrenze von 15 Minuten. Die Wiederherstellung eines laufenden **unhealthy** Containers verwendet dieselbe Verzögerung und zählt jeden Neuerstellungsversuch, einschließlich einer erfolgreichen Erstellung, deren neuer Container noch nicht `healthy` geworden ist. `starting`, ein unbekannter Health-Zustand und ein erfolgreicher Create-Aufruf begründen keine Wiederherstellung. Ein laufender Container, der als `healthy` beobachtet wird (oder keine native Probe deklariert) und kein fehlgeschlagenes erforderliches Setup aufweist, setzt die Verzögerung zurück. Das Backoff bleibt im Diagnose-Log des Daemons sichtbar.

Die Wiederherstellung im `unhealthy`-Zustand erfordert alles Folgende:

- Verschiedene abgeschlossene, fehlgeschlagene Docker-Probes für dieselbe vollständige Container-ID und denselben `StartedAt`-Wert; das erneute Lesen eines gecachten Ergebnisses zählt nicht als weiterer Fehlschlag.
- Mindestens 60 Sekunden seit der ersten gültigen Beobachtung dieser `unhealthy`-Inkarnation, mit einem neuen Fehlschlag zum oder nach dem Fristablauf.
- Eine letzte Probe, die nicht älter als 60 Sekunden ist und nicht in der Zukunft oder vor dem aktuellen Container-Start datiert ist. Fehlende oder ungültige native Nachweise belassen den Container an Ort und Stelle und protokollieren, warum die Wiederherstellung wartet.
- Eine abgelaufene Retry-Verzögerung und eine frische native Inspektion unmittelbar vor der Entfernung. Ein wiederhergestellter, neu gestarteter oder ersetzter Container bricht diese Entscheidung ab.

Dockers eigener Zustand `restarting` wird seiner nativen Restart-Policy überlassen. Automatische Health-Wiederherstellung und reguläres Provisioning verwenden denselben Mutations-Lock pro Container, und beide laufen aus, bevor die Monitoring-Eigentümerschaft übergeben wird. Nur die exakte native ID mit übereinstimmenden Omnitron-Allokations-Labels darf entfernt werden. Die Ausgabe des Probe-Befehls ist von `healthCheck` ausgeschlossen; die Metadaten enthalten nur Abschlusszeit und Exit-Code, sodass Befehlsausgaben nicht über dieses Diagnosefeld nach außen dringen können.

Ein Backend-Handoff behält native Fehlernachweise und Retry-Verzögerungen bei. Der Import eines älteren Snapshots startet ein neues Bestätigungsfenster: Historische Poll-Zähler können keine unterschiedlichen Fehlschläge belegen. Ein Rollback auf ein älteres Backend stellt die Wiederherstellungs-Policy dieser Version wieder her; die neueren Sicherheitsgarantien bleiben dabei nicht erhalten.

Um die echten Probe-Zeitstempel von Docker und die abgelaufene Schonfrist zu verifizieren, führen Sie nach dem Build `node test/runtime/native-health-recovery.mjs dist` aus `apps/omnitron` aus. Der Test verwendet ein gecachtes `alpine:3.24`-Image in einem Wegwerf-Container mit 0,25 CPU, 32 MiB Arbeitsspeicher, ohne Netzwerk, Ports oder Volumes. Er beobachtet tatsächliche Fehlschläge und Wiederherstellung mindestens 60 Sekunden lang und entfernt danach nur seinen eigenen Container.

## Phantom-Endpoint-Janitor {#phantom-endpoint-janitor}

Apps, die abstürzen oder entfernt werden, hinterlassen veraltete Env-Injektionen im State-Store. Der Phantom-Janitor räumt diese auf:

- Endpunkte, auf die nur noch entfernte Apps verweisen → als Phantom markiert.
- Phantom-Endpunkte, die älter als das Aufbewahrungsfenster sind, werden aus dem State-Store entfernt.
- Zugrunde liegende Docker-Container werden nicht entfernt, sofern dies nicht ausdrücklich angefordert wird (Operatoren möchten Daten unter Umständen behalten).

## Secrets in der Infrastruktur {#secrets-in-infrastructure}

Über `secrets` pro Service deklariert:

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

## Healthchecks pro Service {#health-checks-per-service}

Ein Healthcheck ist ein einzelnes diskriminiertes `{ type, target }`-Paar und keine Menge verschachtelter Probe-Blöcke:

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

Vier Probe-Typen – `http`, `tcp`, `command` und `jsonrpc` (letzterer für Blockchain-Daemons). Das Infrastruktur-Gate nutzt diese, um zu entscheiden, wann das Start-Gate für abhängige Apps freigegeben wird.

## API-Gateway-Integration {#api-gateway-integration}

Wenn `gateway` konfiguriert ist (als Preset oder benutzerdefiniert), erstellt Omnitron eine OpenResty-Konfiguration aus Ihrem `configDir` sowie automatisch generierten Upstream-Maps. Dies übernimmt `gateway-generator.ts`.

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

Das bedeutet, dass Ihr App-Prozess den Port wechseln kann, ohne dass sich die vom Operator verfasste Nginx-Konfiguration ändert – die generierte Upstream-Map verweist immer auf den aktuellen Standort.

## CLI-Oberfläche {#cli-surface}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron infra up` | Die gesamte Infrastruktur bereitstellen |
| `omnitron infra down` | Eigene Standalone-Container anhand ihrer beobachteten Docker-IDs stoppen und entfernen. Ihre Volumes bleiben erhalten. Das veraltete Flag `--volumes` gibt einen Fehler zurück. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Lokales Host-Inventar oder die beobachteten Container und das Setup des ausgewählten Stacks |
| `omnitron infra logs [service] [-f] [-n N]` | Container-Logs fortlaufend anzeigen |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Die PostgreSQL-Shell des lokalen Stacks öffnen oder SQL einmalig ausführen. Der Befehl gibt den Exit-Status des Clients zurück. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Die Redis-Shell des lokalen Stacks öffnen oder einen Redis-Befehl in der ausgewählten Datenbank ausführen. |
| `omnitron infra migrate [app] [--dry-run]` | Migrationsskripte der Workspace-Pakete in Abhängigkeitsreihenfolge auflösen und ausführen. Verwenden Sie `--dry-run`, um die Pakete zu inspizieren. |
| `omnitron infra reset --yes` | Eigene Standalone-Container neu erstellen und ihre bestehenden Volumes wiederverwenden. |

Wenn mehrere Stacks denselben Service auf einem Host betreiben, wählen Sie den besitzenden Stack explizit aus. Die CLI gleicht die Projekt- und Stack-Labels ab und öffnet den inspizierten Container anhand seiner ID. Eine fehlende zugehörige Anwendungsdatenbank beendet den Befehl mit einem Fehler. Für einen Remote-Stack öffnen Sie ein Terminal auf dessen Node und führen den Befehl dort aus.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Vollständige Referenz: [CLI / Infrastruktur](./cli.md#infrastructure).

## Fehlerbilder {#failure-modes}

| Symptom | Ursache | Behebung |
| ------- | ------- | -------- |
| App hängt bei „waiting for infrastructure“ fest | Kritischer Service nicht healthy oder Timeout überschritten | Mit `omnitron infra status` prüfen; `startupTimeout` erhöhen |
| `omnitron infra up` meldet Port-Kollision | Zwei Stacks konkurrieren um denselben Port | `portOffsets` in den Stack-Einstellungen verwenden |
| Reconciler erstellt einen Container wiederholt neu | Image geändert, aber Cache veraltet | `docker pull` oder `omnitron infra reset` |
| Verwaiste Umgebungsvariablen in der App | Alte Service-Deklaration nicht bereinigt | Der Phantom-Janitor bereinigt dies automatisch; nach dem Aufbewahrungszeitraum erneut ausführen |
| Health-Check erfolgreich, aber App kann keine Verbindung herstellen | Netzwerk-Firewall / falsches Docker-Netzwerk | Prüfen, ob der Container im richtigen Netzwerk ist; `omnitron infra logs <service>` kontrollieren |

## Anti-Patterns {#anti-patterns}

- **`DATABASE_URL` fest im App-Code hinterlegen.** Der eigentliche Zweck des Subsystems besteht darin, sie zu injizieren. Lesen Sie `process.env.DATABASE_URL`.
- **`critical: true` bei essenziellen Services weglassen.** Ohne diese Einstellung startet die App, bevor die Datenbank bereit ist, und stürzt hart ab. Der Standardwert ist `true`; belassen Sie ihn dabei.
- **Eine `redis`-Instanz zwischen Dev und Staging ohne DB-Offsets teilen.** Die Keyspaces kollidieren. Verwenden Sie `portOffsets` und `redisDbOffset`.
- **Container-Reset zum Leeren einer Datenbank verwenden.** Ein Reset behält benannte Volumes bei. Verwenden Sie das jeweilige geprüfte Wartungsverfahren der Datenbank, um deren Inhalte zu ändern.
- **Secrets als Literale in Env-Templates einbetten.** Verwenden Sie das Template `${secret:X}`; der Daemon entschlüsselt es zum Zeitpunkt der Injektion.
- **Manuelles Verfassen von Compose-Dateien für Docker am Resolver vorbei.** Abweichungen von `omnitron.config.ts` führen zu Reconciler-Thrashing.

## Bereitschaftsprüfung vor der Bereitstellung {#readiness-before-provisioning}

Verwenden Sie `omnitron stack diagnose <project> <stack>` oder **Stacks → Diagnose**, bevor Sie eine Umgebung starten. Dabei handelt es sich um eine reine Beobachtung, nicht um einen Dry-Run von Anwendungs-Hooks. Der lokale Infrastrukturplan wird mit demselben Resolver wie bei der Bereitstellung aufgelöst, ohne Ports zu reservieren oder einen neuen Eigentümer zu registrieren.

Automatisch abgeleitete Datenbank- und Bucket-Anforderungen bleiben auch bei expliziten Port- oder Zugangsdaten-Überschreibungen erhalten. Widersprüchliche Deklarationen für denselben Container führen zur Ablehnung des Plans, statt stillschweigend die Spezifikation der ersten Anwendung zu wählen. Ein ungültiges Service-Preset lässt die Auflösung fehlschlagen, anstatt auf einen anderen Legacy-Plan zurückzufallen. Siehe [Bereitschaftsberichte in der Console](./console.md#stacks) für Details zur Abdeckung und [CLI-Exit-Codes](./cli.md#stack-management) für die Automatisierung.

## Siehe auch {#see-also}

- [Konfiguration](./configuration.md) — wo `infrastructure: { ... }` definiert wird
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Service-Referenz](./services-reference.md) — Methoden von `OmnitronInfra`
- [Architektur](./architecture.md#infrastructure-subsystem) — wie sich dies einfügt
