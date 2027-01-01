---
sidebar_position: 8
id: "de/omnitron/infrastructure"
slug: "/de/docs/omnitron/infrastructure"
title: "Infrastruktur"
description: "Deklarative Bereitstellung von Postgres / Redis / S3 / benutzerdefinierten Containern."
locale: "de"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "34ff68b3955845f2"
---

# Infrastruktur {#infrastructure}

Omnitron behandelt Infrastruktur als **deklarative Abhängigkeiten
Ihrer Apps**. Eine App deklariert, was sie benötigt (eine Postgres-Datenbank,
eine Redis-Instanz, einen benutzerdefinierten Blockchain-Daemon oder Ähnliches). Der
verantwortliche Stack stellt fehlende Dienste bereit, löst Verbindungsparameter auf und
übergibt sie beim App-Start. Eine Node-Allokation oder ein extern verwalteter Stack nutzt
explizite Verbindungseinstellungen, ohne eine weitere Kopie dieser Dienste bereitzustellen.

Nutzen Sie den [Topologie-Arbeitsbereich](./topology.md), um Platzierungen und Bindings zu prüfen.
Node-übergreifende Reparatur, ressourcenbewusste Platzierung und Datenwiederherstellung folgen dem
[Control-Plane-Design](./resilient-control-plane.md); das bloße Bereitstellen eines Containers
setzt diese Garantien noch nicht um.

Geprüft anhand von `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — Orchestrierungsdienst
- `service-resolver.ts` — wählt den passenden Provider pro Stack aus
- `container-runtime.ts` — Docker-Provider
- `stack-infra-manager.ts` — Lebenszyklus pro Stack
- `server-registry.ts` — Bare-Metal-Verbindungsregister
- `config-normalizer.ts` — Schemavalidierung
- `host-ingress.service.ts` — gemeinsamer Host-Ingress-Lebenszyklus
- `host-ingress-config.ts` — Host-Gateway-Konfiguration
- `infrastructure-gate.ts` — Bereitschaftsschranke (blockiert den App-Start, bis Abhängigkeiten gesund sind)
- `phantom-endpoint-janitor.ts` — bereinigt verwaiste Auflösungen
- `presets/` — integrierte Presets (postgres, redis, minio, openresty, tor)
- `runtime/` — Provider-Runtime-Verträge
- `types.ts` — öffentliche Typen
:::

## Zwei Deklarationsebenen {#two-layers-of-declaration}

| Ebene | Was Sie deklarieren | Wo |
| ----- | ------------------- | -- |
| **Ökosystem** | Welche Dienste für das gesamte Projekt existieren | `omnitron.config.ts` → `infrastructure: { ... }` |
| **App** | Was diese spezifische App benötigt | `config/default.json` → `omnitron: { ... }` |

Die Ökosystem-Ebene besagt: „Wir betreiben Postgres auf Port 5432 mit diesen
Datenbanken“; die App-Ebene besagt: „Ich benötige Zugriff auf die Datenbank
`main` mit diesen Umgebungsvariablen“. Der Resolver verbindet beide
miteinander.

## Infrastruktur-Zuständigkeit {#infrastructure-ownership}

Die Abhängigkeitserkennung beantwortet, was eine Anwendung benötigt. Sie erteilt nicht
jedem Node die Berechtigung, diese Abhängigkeit bereitzustellen oder ihre Migrationen
auszuführen. Das Feld `infrastructureOwnership` eines Stacks deklariert diese Verantwortung:

| Modus | Verantwortung |
| --- | --- |
| `stack` (Standard) | Der Stack führt erkannte Anforderungen mit Infrastruktur-Deklarationen zusammen, stellt Dienste bereit und verantwortet deren Migrationen |
| `controller` | Eine generierte lokale Node-Allokation startet Anwendungen mit vom Controller gelieferten Verbindungseinstellungen; ihr `managedOrigin` identifiziert das Quellprojekt und den Quell-Stack |
| `external` | Der Stack startet Anwendungen gegen explizit konfigurierte bestehende Dienste; ein externer Betreiber verantwortet Bereitstellung und Migrationen |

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

Der Controller bleibt für die Infrastruktur des Quell-Stacks verantwortlich. Ein Neustart
seiner Node-Allokation darf Anwendungsanforderungen nicht als neue
`sample/deployed`-Container uminterpretieren, Standard-Datenbank-/Redis-Endpunkte einsetzen oder
Migrationen erneut ausführen. Die generierte Allokation behält die aufgelöste Anwendungskonfiguration
und ihr explizites Quell-Binding bei. Dies steuert die Bereitstellungs- und Migrationsphasen
von Omnitron; anwendungseigene Startup-Hooks folgen weiterhin der eigenen Konfiguration der
Anwendung und müssen dieselbe Zuständigkeitsrichtlinie einhalten.

Nicht verantwortliche Modi gelten nur für lokale Anwendungsallokationen, nicht für den
Remote-/Cluster-Stack des Controllers. Sie weisen Infrastruktur-Deklarationen auf Stack-Ebene
und `serviceOverrides` zurück und ignorieren Ökosystem-Standardwerte anderer Stacks;
geben Sie Anwendungsverbindungen explizit an. Ein verantwortlicher
Stack kann weiterhin externe Overrides pro Dienst verwenden, wenn nur einzelne Abhängigkeiten
extern sind. Die Zuständigkeitsdiagnose unterscheidet diese Fälle von einem nicht verfügbaren
Docker-Daemon. Die externe Bereitschaft bleibt **unbekannt**, bis Endpunkterreichbarkeit,
Zugangsdaten und Schema durch geeignete Prüfungen verifiziert wurden; das Überspringen der
Bereitstellung ist kein Nachweis dafür, dass eine Datenbank bereit ist.

Eine Aktualisierung der Zuständigkeit kann veraltete In-Process-Monitore freigeben, wenn ein Stack
seine Zuständigkeit verliert. Sie stoppt oder entfernt keine Container, verändert keine Volumes und
führt keine Migrationen aus. Eine Legacy-Allokation mit `managedOrigin`, aber ohne expliziten
Zuständigkeitsmodus, schlägt bis zur Migration sicherheitshalber fehl (Fail-Closed). Eine ältere,
nicht gebundene generierte Konfiguration lässt sich nicht anhand ihres Namens identifizieren; sie
benötigt ein geprüftes Quell-Binding und eine kompatible Runtime. Der neue Generator korrigiert
laufende Nodes nicht rückwirkend.

Ein Wartungsstopp mit `--keep-infrastructure` behält außerdem eine dauerhafte
Erhaltungsrichtlinie bei. Der geprüfte Erhaltungsstart prüft bestehende native
Ressourcen erneut, ohne Bereitstellung, Einrichtung oder Migrationen erneut auszuführen.
Einfache Starts und Autostart können diese Richtlinie nicht außer Kraft setzen. Folgen Sie der
[Prüfung für den Erhaltungsstart](./cli.md#restart-with-preserved-infrastructure),
wenn Sie das beibehaltene Release wieder aufnehmen; wählen Sie eine separat geprüfte
Abgleichung (Reconciliation) nur dann, wenn diese Änderungen beabsichtigt sind.

## Bereitschaft umfasst die erforderliche Diensteinrichtung {#readiness-includes-required-service-setup}

Ein laufender Container, ein erfolgreicher nativer Health-Check und eine abgeschlossene
Diensteinrichtung sind getrennte Sachverhalte. Omnitron speichert alle drei. Ein Preset mit
`postProvision` muss erfolgreich abgeschlossen sein, bevor die Infrastruktur als bereit gilt.
Die Erstellung von PostgreSQL-Datenbanken und erforderlichen Erweiterungen sowie die Erstellung
von MinIO-Buckets mit deaktiviertem anonymem Zugriff sind zwingende Einrichtungsschritte. Ein
Teilerfolg erlaubt es dem Stack nicht, sich als bereit zu melden; die Diagnose benennt die
fehlgeschlagene Deklaration.

Verwenden Sie `omnitron infra status --stack <project>/<stack>` oder `omnitron stack status
<project> <stack>`, um den Einrichtungsstatus und den Grund einzusehen. Die Console zeigt
dieselben Nachweise unter Container und Stack-Infrastruktur an. Die Docker-Health-Spalte zeigt
weiterhin das Ergebnis des nativen Checks; dort kann `healthy` neben einer fehlgeschlagenen
Einrichtung stehen. `pending` bedeutet, dass die Einrichtung noch nicht abgeschlossen ist,
`ready` bestätigt den Abschluss für die beobachtete Container-Generation, und `failed` enthält
den Grund. Eine fehlende Einrichtungsbeobachtung gilt als **nicht verifiziert**; ein älterer
Daemon oder eine rein native Auflistung kann den Erfolg der Einrichtung nicht beweisen. Wenn der
lokale Daemon nicht verfügbar ist, kennzeichnet das ohne Bereichsangabe aufgerufene `infra status`
rein native Daten.

Ohne `--stack` umfasst die Bestandsliste diesen Rechner. Mit `--stack example/dev`
löst der Controller das öffentliche Projekt und den Stack auf und wählt anschließend lokale
Container anhand ihrer registrierten Zuständigkeits-Labels aus. Bei einem Remote- oder
Cluster-Stack stammt die Antwort von dessen Nodes. Ein Node, der null Dienste meldet, wird
getrennt von einem Node ausgewiesen, der seinen Bestand nicht gemeldet hat. Eine unvollständige
Abdeckung pro Node liefert einen Exit-Code ungleich null und behält die Zeilen antwortender Nodes
bei. Kann der Controller den angeforderten Stack nicht auflösen, meldet der Befehl den Fehler.

Eine fehlgeschlagene Einrichtung wird mit begrenztem Backoff erneut versucht, solange der native
Health-Status dies zulässt. Dabei wird ein ansonsten gesunder Container nicht neu gestartet. Eine
neue Container-Identität, eine neue Neustartzeit oder geänderte Einrichtungsdeklarationen machen
die vorherige Bestätigung ungültig. Eine Backend-Übergabe behält die Beobachtungen bei; natives
Polling kann eine fehlgeschlagene Einrichtung nicht überschreiben. Ein älteres Backend erzwingt
diese neuen Einrichtungsdiagnosen nach einem Rollback nicht.

Benutzerdefinierte Preset-Hooks müssen idempotent sein und bei jedem Fehlschlag eines
erforderlichen Schritts einen Fehler werfen. PostgreSQL-Erweiterungen müssen im gewählten Image
vorhanden sein. Wiederholungsversuche der MinIO-Einrichtung stellen `anonymous=none` selbst für
einen Bucket wieder her, der von einer älteren Konfiguration erstellt wurde. Einrichtungsfehler
nutzen Titan-Diagnosen und schwärzen bekannte Dienst-Zugangsdaten, bevor der Text gekürzt wird.
Ein Bereitschaftsergebnis der Infrastruktur bestätigt weder Anwendungs-Schemamigrationen noch
externe Dienste oder die Ende-zu-Ende-Gesundheit der Anwendung; dafür gibt es getrennte Prüfungen.

Die native Regressionsprüfung `node test/runtime/preset-readiness.mjs dist` (aus
`apps/omnitron` nach dem Build) setzt lokal zwischengespeicherte PostgreSQL- und
MinIO-Preset-Images voraus. Sie erstellt ausschließlich private Container ohne Netzwerk oder
veröffentlichte Ports, mit begrenzter CPU-/Speicherzuteilung und speicherbasierten Daten, und
entfernt genau diese Container anschließend wieder.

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

- **Preset-Kurzschreibweise** — `{ preset: 'postgres', config?: {...} }`. Das
  Preset-Register erweitert sie zu einem vollständigen `IServiceRequirement`.
- **Vollständige Anforderung** — direktes `IServiceRequirement`-Objekt für
  benutzerdefinierte Dienste.

### Integrierte Presets {#built-in-presets}

| Preset | Typ | Standard-Ports | Hinweise |
| ------ | --- | -------------- | -------- |
| `postgres` | Datenbank | `5432` | Konfigurierbare Erweiterungen, Datenbanken, Version |
| `redis` | Cache | `6379` | Konfigurierbare maxmemory-Richtlinie |
| `minio` | Speicher | `9000` (API), `9001` (Console) | Buckets, Kontingent, öffentlich/privat |
| `openresty` | Gateway | `8080` | Mountet `configDir`, per Hot-Reload nachladbares Lua |
| `tor` | Daemon | konfigurierbar | Unterstützung für Hidden Services |

Presets sind versioniert: Ein Anheben der Omnitron-Version kann
Preset-Standardwerte ändern, aber jedes Projekt pinnt seine eigene Ökosystem-Konfiguration.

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

Funktioniert weiterhin aus Gründen der Abwärtskompatibilität, die einheitliche
Map `services: { ... }` ist jedoch künftig die kanonische Form.

## App-Ebene — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

In der Datei `config/default.json` jeder App:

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
und erzeugt die Umgebungsvariablen-Injektion pro App.

### Boolesche Kurzschreibweisen {#shorthand-booleans}

| Deklaration | Wirkung |
| ----------- | ------- |
| `"database": true` | Erstellt automatisch eine Datenbank für diese App im gemeinsamen Postgres; übergibt `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Dialekt-Hinweis (die Preset-Architektur unterstützt Alternativen; derzeit wird nur `postgres` integriert ausgeliefert) |
| `"redis": true` | Weist automatisch einen Redis-DB-Index im gemeinsamen Redis-Container zu; übergibt `REDIS_URL` |
| `"s3": true` | Standard-Bucket auf dem gemeinsamen MinIO (gebaut aus dem mitgelieferten MinIO-Dockerfile, sofern nicht über `image` / `docker.image` gepinnt) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Benannter Bucket mit Kontingent |

`database.dedicated` und `redis.dedicated` existieren auf dem TypeScript-Interface für künftige Kompatibilität, werden vom Resolver aber **nicht ausgewertet** — jede App in einem Stack teilt sich einen PostgreSQL-Container (getrennte Datenbanken) und einen Redis-Container (getrennte DB-Indizes). Verwenden Sie einen separaten Stack oder einen expliziten `serviceOverrides.external`-Host, wenn eine App einen isolierten Server benötigt.

### Benutzerdefinierte Infrastruktur {#custom-infrastructure}

Für Apps, die Infrastruktur über die Presets hinaus benötigen, deklarieren Sie ein
vollständiges `IServiceRequirement`-Objekt unter `infrastructure: { <name>: {...} }`.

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

### Platzhalter in Umgebungsvariablen {#env-variable-templating}

Die `env`-Werte unterstützen drei Template-Platzhalter:

| Vorlage | Löst auf zu |
| ------- | ----------- |
| `${host}` | Vom Provisioner aufgelöster Hostname / aufgelöste IP |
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

Die App erhält beim Start wörtlich `SEARCH_URL=http://localhost:9200` und
`SEARCH_API_KEY=<decrypted value>`.

### Netzwerkmodi {#network-modes}

`networkMode` erlaubt es, eine einzelne Deklaration je nach Umgebung unterschiedlich
bereitzustellen:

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

Die **Infrastrukturschranke** (`infrastructure-gate.ts`) blockiert den
App-Start, bis jeder Dienst mit `critical: true` gesund ist. Nicht-kritische
Dienste laufen nach dem Best-Effort-Prinzip.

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

Struktur von `IServiceOverride`:

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — deaktiviert die Bereitstellung und verweist auf einen
  bestehenden Server.
- `docker: { ... }` — überschreibt die Docker-Konfiguration.
- `bareMetal: { ... }` — überschreibt die Bare-Metal-Konfiguration.
- `startupTimeout?: number` — überschreibt das Zeitlimit für die Startbereitschaft (ms).
- `disabled: true` — überspringt diesen Dienst für diesen Stack vollständig.

Overrides können mithilfe von `<appName>/<serviceName>`-Schlüsseln auch auf eine
einzelne App eingegrenzt werden:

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
3. Startet den Container mit den deklarierten Ports, Volumes und Umgebungsvariablen.
4. Fragt den Healthcheck von Docker ab, bis der Container gesund ist (oder `startupTimeout` erreicht wird).
5. Meldet `ContainerState` an den Resolver.

Der Container-Lebenszyklus wird abgeglichen — der Provider prüft regelmäßig,
ob die deklarierten Dienste mit den laufenden Containern übereinstimmen. Abgewichene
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
und die Umgebungsvariablen des Containers über `environment` (nicht `env`) angegeben werden.
Es gibt kein Feld `privileged` oder `capabilities`.

### Ressourcenlimits für Container {#container-resource-limits}

`docker.resources` gilt über denselben Allocator sowohl für Service-Container als auch für
Docker-Anwendungen:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Speichergrößen verwenden die binären Einheiten von Docker. Ein positives RAM-Limit oder
eine positive Reservierung muss mindestens 6 MiB betragen; eine Reservierung darf ein
hartes Limit ungleich null nicht überschreiten. Die Reservierung ist ein weiches Ziel,
keine harte Obergrenze. Ein Wert von null für Speicher oder CPU hebt das jeweilige Limit
auf; Swap wird dadurch nicht konfiguriert. CPU-Werte müssen endlich, nicht negativ und
in Nano-CPUs exakt darstellbar sein. Eine Shared-Memory-Größe von null wählt den
Standardwert von Docker. `docker.shmSize` auf oberster Ebene überschreibt
`docker.resources.shmSize`, sofern vorhanden.

Die Validierung läuft vor dem Erstellen von Netzwerken, Volumes oder Containern. Nach der
Erstellung prüft Omnitron die tatsächliche Docker-`HostConfig`, einschließlich
CPU-Quota-Überschreibungen; ein Label mit der gewünschten Spezifikation allein ist kein
Nachweis dafür, dass die Limits durchgesetzt werden. Dieselbe Beobachtung fließt in den
Infrastrukturabgleich und die Übernahme beim Handoff ein.

**Bestehende Deployments:** Frühere Versionen konnten Ressourcendeklarationen
beibehalten, ohne sie an Docker weiterzugeben. Der Abgleich meldet solche Container nun
als neu zu erstellen, einschließlich zustandsbehafteter Dienste. Prüfen Sie den Plan,
benannte Volumes, Image-Pins und die tatsächlichen Limits vor einem Wartungsfenster. Ein
Backend-Handoff muss nicht übereinstimmende Infrastruktur ablehnen, statt sie
stillschweigend zu akzeptieren; neue Container-IDs sind zu erwarten, wenn eine
Neuerstellung erforderlich ist. Bestehende benannte Volumes werden wiederverwendet, der
Austausch des Containers unterbricht jedoch den Dienst.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Benannte Volumes werden bei Bedarf erstellt und überdauern
Container-Neustarts. Bind-Mounts lesen direkt aus den angegebenen Host-Pfaden.

## Bare-Metal-Provider {#bare-metal-provider}

Für `prod`-Stacks (oder überall dort, wo Sie kein Docker möchten) deklarieren Sie
Bereitstellungshinweise für Bare-Metal. Diese teilen Omnitron mit, wie der Dienst
auf dem Zielhost installiert, lokalisiert und validiert wird:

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

Für einen externen Host, den Sie nicht selbst verwalten, bevorzugen Sie ein
Stack-`serviceOverride` mit `external: { host, ports }` (siehe unten) —
das deaktiviert die Bereitstellung und richtet lediglich die Verbindung ein.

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

Es gibt hier keine Service-Discovery-Schicht (keinen `consul`- oder `k8s`-Provider) —
die Bare-Metal-Konfiguration beschreibt die Installation und das Layout auf dem Datenträger.
Produktive externe Endpunkte werden über `serviceOverrides.external` angebunden.

### Host-Pakete nachverfolgen {#tracking-host-packages}

Deklarieren Sie Host-Abhängigkeiten unter der Bare-Metal-Variante, die sie nutzt. Ein Dienst, der einen System-Tor-Proxy verwendet, kann beispielsweise das stabile Release für die Host-Distribution nachverfolgen.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Das optionale HTTPS-Repository wählt seinen Binärkanal `<VERSION_CODENAME>/main`. Konfigurieren Sie es auf dem Knoten mit einem bereichsgebundenen `Signed-By`-Schlüssel. Ohne Repository wählt die APT-Richtlinie des Hosts den Kandidaten. Eine systemd-Abhängigkeit wie `Requires=tor@default.service` legt die Startreihenfolge der Dienste fest und enthält keine Paketversionsbeschränkung.

`omnitron infra inspect <project>/<stack>` liest lokale Indizes und meldet installierte Versionen und Kandidatenversionen, gesperrte Pakete (Holds) sowie Abweichungen bei den Quellen. Administratoren können dieselben Nachweise in der Console unter **Stacks → Diagnose → Inspect hosts** einsehen. Die Stack-Bereitstellung aktualisiert die Paketlisten vor dem Auflösen der Versionen in einem nicht privilegierten, privaten APT-Zustandsverzeichnis mit den Rechten `0700`. Die Vorschau listet alle neuen transitiven Abhängigkeiten auf. Bei der Bereitstellung wird die Auswahl erneut geprüft; Entfernungen, Downgrades, Änderungen an anderen installierten Paketen oder eine geänderte Abhängigkeitsmenge werden abgelehnt. Paket-Maintainer-Skripte können Dienste neu starten — prüfen Sie ein Live-Upgrade daher in einem Wartungsfenster. Paketprüfungen laufen bei der Inspektion und bei der Bereitstellung. Konfigurieren Sie auf dem Host eine geplante Patch-Wartung, wenn Sie Aktualisierungen zwischen Deployments benötigen.

Für Bare-Metal-Dienste, die als verifizierte Archive statt als Distributionspakete ausgeliefert werden, deklarieren Sie `binaryRelease` (`name`, `version`, `executables` sowie architekturabhängige `archives[arch]` mit `url`, `sha256` und optionalem `directory`). Die Bereitstellung prüft den Digest des Archivs und entpackt die ausführbaren Dateien mit dem Python-3.9+-Prüfprogramm des Hosts nach `/opt/omnitron/binaries/<name>/<version>`.

Das Docker-Preset `tor` hat einen eigenen Paketlebenszyklus. Sein Alpine-3.24-Entrypoint löst Tor beim Start aus dem stabilen Zweig auf, auch dann, wenn im Container bereits ein Paket installiert ist. Laufende Prozesse behalten ihre aktuellen Binärdateien bis zum Neustart. Prüfen Sie den System-Proxy und das Onion-Gateway unabhängig voneinander.

## Container-Zustand {#container-state}

Der RPC-Dienst `OmnitronInfra` stellt Folgendes bereit:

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

Der Gesundheitsstatus ist nur dann eine aktuelle Docker-Probe, wenn der Container den Zustand `running` hat.
Ein gestoppter, pausierter oder neu startender Container meldet seinen Lebenszyklusstatus und `health: none`;
die von Docker gespeicherte Probe aus dem vorherigen Lauf wird nicht als aktuelles Ergebnis wiederverwendet.
`startedAt` und `healthCheck` (`{ completedAt, exitCode }`) werden in
`IStackInfraStatus['services'][name]` nur befüllt, wenn der Container `running` ist,
`exitCode` eine sichere Ganzzahl ist und ein nanosekundengenauer Vergleich bestätigt, dass
`completedAt >= startedAt` gilt — Proben aus einer früheren Container-Instanz werden
selbst innerhalb derselben Millisekunde verworfen. `healthCheck` enthält Diagnose-Metadaten
für die zuletzt abgeschlossene native Probe (getrennt vom aggregierten `health`, und die Werte
können sich über mehrere Abfragen hinweg wiederholen, solange keine neuere Probe abgeschlossen wurde).
Die Zulassung zur Bestandssicherung (Preservation) und `doctor` (`infra.health-probe`) erzwingen
frische native Proben: Der aggregierte Docker-String `healthy` reicht nicht mehr aus, wenn die
zuletzt abgeschlossene Probe für das aktuelle Paar `(containerId, startedAt)` fehlt, veraltet ist
(standardmäßig älter als 60 Sekunden oder `interval + timeout`) oder fehlgeschlagen ist
(`exitCode !== 0` oder `failingStreak > 0`); die Vorabprüfung der Bestandssicherung blockiert
in diesem Fall mit `probe-unverified`.
Exit-Fehler, OOM-Kills und deren Gründe bleiben in `error` verfügbar. Derselbe Messwert speist
CLI, Console (**Not ready**) und Topologie.

Nach einem lokalen Neustart des Docker-Daemons werden beibehaltene `always`/`unless-stopped`-Container,
die mit Code `255` beendet wurden, automatisch wiederhergestellt, wenn ein Geschwister-Container
innerhalb von zwei Minuten neu gestartet wurde. Ein neu geladenes Checkout-Gateway prüft zudem
seine eingebundenen Verzeichnisbäume und Lua-Bytes gegen Ersatz-Worker (verwenden Sie
`omnitron stack revalidate --checkout-restart` oder `xec update revalidate`, um ältere Backends
zu überbrücken).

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

Nach dem erneuten Einlesen der Konfiguration eines Projekts löst das Starten
eines gestoppten oder fehlgeschlagenen Stacks die aktuelle
Infrastrukturdeklaration erneut auf. Der lokale Manager und der empfangende Node
wenden diesen Plan über denselben Provisionierungspfad an. Ein vorhandener
Observer wird wiederverwendet; seine erste Deklaration ist kein dauerhafter
Cache. Das Starten eines bereits laufenden Stacks bleibt idempotent und spielt
keine Konfigurationsänderungen aus.

Ein geändertes Image, eine geänderte Umgebung, ein geänderter Mount, Befehl
oder nativer Health Check durchläuft den normalen Spezifikationsabgleich. Nur
betroffene Container werden neu erstellt; unveränderte Dienste behalten ihre
nativen Identitäten. Benannte Volumes bleiben erhalten. Eine Änderung an der
Datenbank- oder Bucket-Einrichtung macht deren vorheriges Readiness-Ergebnis
ungültig, selbst wenn die Container-Spezifikation unverändert ist, und die
erforderliche Einrichtung muss erneut erfolgreich durchlaufen. Der Austausch
eines Containers kann den betroffenen Dienst unterbrechen: Planen Sie diese
Unterbrechung ein und prüfen Sie die Daten- und Schemakompatibilität, bevor
Sie eine geänderte Deklaration anwenden.

Der vollständige Kandidat wird aufgelöst, bevor die vorherige Definition
ersetzt wird. Frühere Health-Sweeps, nativer Abgleich und Endpoint-Bereinigung
laufen zuerst aus. Gleichzeitige Provisionierung, Stopp, Ownership-Aktualisierung
oder Backend-Übergabe können eine widersprüchliche Operation für denselben Stack
nicht stillschweigend bestätigen. Ein fehlgeschlagener Wiederholungsversuch
behält den Observer und den akzeptierten Sollzustand für Diagnose und erneuten
Versuch bei. Eine ungültige Auflösung lässt die vorherige Definition unberührt.

Das Entfernen einer Deklaration gibt ihren Observer frei; es löscht diesen
Container und seine Daten **nicht**. Für eine explizite Entfernung ist weiterhin
der reguläre, geprüfte Stop-Pfad für die vom Stack verwalteten Ressourcen
erforderlich. Die reine Monitoring-Aktualisierung der Ownership bleibt ebenfalls
getrennt: Sie kann die Spezifikation eines beibehaltenen Containers nicht ändern.

Führen Sie nach dem Build
`node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
aus `apps/omnitron` aus, um native Rekonfiguration, idempotente
Wiederholungsversuche und geprüftes Stoppen/Starten mit einem beibehaltenen
Volume-Sentinel zu testen. Das Fixture nutzt zwei isolierte Container aus dem
zwischengespeicherten Image `alpine:3.24`, veröffentlicht keine Ports und
entfernt nach der Prüfung ausschließlich seine eigenen Container und das
temporäre Volume.

### Ein gestoppter Container kommt zurück {#a-container-you-stopped-comes-back}

Das ist der Fall, auf den Betreiber zuerst stoßen — und er lässt sich leicht
für etwas anderes halten. **Ein deklarierter Dienst, der nicht läuft, wird
innerhalb eines Ticks neu gestartet** — bis zu 30 Sekunden nach dem Stoppen
wirkt `docker stop` wie rückgängig gemacht. Der Daemon protokolliert
`Service not running — auto-restarting`.

Das sollten Sie wissen, bevor Sie versuchen, einen Ausfall der Infrastruktur
zu reproduzieren: `docker stop sample-dev-redis` hält nur bis zum nächsten
Reconcile-Tick an, statt den Dienst dauerhaft unten zu halten. Der eigene
`RestartCount` des Containers bleibt `0` (Docker war es nicht), während sich
`StartedAt` verschiebt. Daran unterscheiden Sie dieses Verhalten von einer
Docker-Neustartrichtlinie. Um einen Dienst dauerhaft gestoppt zu halten,
stoppen Sie ihn über `omnitron infra down` (das ist eine deklarierte Absicht
und keine Abweichung, die der Reconciler korrigiert), oder starten Sie einen
Wegwerf-Container, den der Daemon nicht verwaltet.

### Wann die Versuche eingestellt werden {#when-it-stops-trying}

Ein fehlgeschlagener Neustart löst ein exponentielles Backoff aus: 30 Sekunden,
mit jeder Verdopplung bis zu einer Obergrenze von 15 Minuten. Die
Wiederherstellung eines laufenden Containers im Zustand **unhealthy** nutzt
dieselbe Verzögerung und zählt jeden Neuerstellungsversuch mit, einschließlich
einer erfolgreichen Erstellung, deren neuer Container noch nicht gesund
geworden ist. `starting`, ein unbekannter Health-Status und ein erfolgreicher
Create-Aufruf gelten nicht als Wiederherstellung. Ein laufender Container, der
als `healthy` beobachtet wird (oder keine native Probe deklariert) und keine
fehlgeschlagene erforderliche Einrichtung aufweist, setzt die Verzögerung
zurück. Das Backoff bleibt im Diagnoseprotokoll des Daemons sichtbar.

Die Wiederherstellung bei einem ungesunden Container erfordert sämtliche der
folgenden Bedingungen:

- Unterschiedliche abgeschlossene, fehlgeschlagene Docker-Probes für dieselbe
  vollständige Container-ID und denselben `StartedAt`-Wert; das erneute Lesen
  eines zwischengespeicherten Ergebnisses zählt nicht als weiterer Fehlschlag.
- Mindestens 60 Sekunden seit der ersten gültigen Beobachtung dieser ungesunden
  Container-Inkarnation, mit einem neuen Fehlschlag frühestens zum Ablauf der
  Frist.
- Eine letzte Probe, die nicht älter als 60 Sekunden ist und weder in der
  Zukunft noch vor dem aktuellen Containerstart liegt. Fehlende oder ungültige
  native Nachweise belassen den Container an Ort und Stelle und protokollieren,
  warum die Wiederherstellung wartet.
- Eine abgelaufene Wiederholungsverzögerung und eine frische native Inspektion
  unmittelbar vor dem Entfernen. Ein wiederhergestellter, neu gestarteter oder
  ersetzter Container bricht diese Entscheidung ab.

Dockers eigener Zustand `restarting` bleibt seiner nativen Neustartrichtlinie
überlassen. Die automatische Health-Wiederherstellung und die reguläre
Provisionierung verwenden dieselbe Mutationssperre pro Container, und beide
laufen aus, bevor die Monitoring-Ownership übergeben wird. Entfernt werden darf
nur die exakte native ID mit passenden Omnitron-Zuweisungslabels. Die Ausgabe
von Probe-Befehlen wird aus `healthCheck` ausgeschlossen; die Metadaten
enthalten ausschließlich Abschlusszeitpunkt und Exit-Code, sodass über dieses
Diagnosefeld keine Befehlsausgabe abfließen kann.

Die Backend-Übergabe übernimmt native Fehlernachweise und
Wiederholungsverzögerungen. Der Import eines älteren Snapshots startet ein
neues Bestätigungsfenster: Historische Abfragezähler können keine
unterschiedlichen Fehlschläge belegen. Ein Rollback auf ein älteres Backend
stellt die Wiederherstellungsrichtlinie jener Version wieder her; die neueren
Sicherheitsgarantien bleiben dabei nicht erhalten.

Um die tatsächlichen Probe-Zeitstempel und die verstrichene Schonfrist von
Docker zu prüfen, führen Sie nach dem Build
`node test/runtime/native-health-recovery.mjs dist` aus `apps/omnitron` aus. Der
Test verwendet ein zwischengespeichertes Image `alpine:3.24` in einem
einzelnen Wegwerf-Container mit 0,25 CPU, 32 MiB Arbeitsspeicher und ohne
Netzwerk, Ports oder Volumes. Er beobachtet tatsächliche Fehlschläge und
Wiederherstellung mindestens 60 Sekunden lang und entfernt anschließend nur
seinen eigenen Container.

## Phantom-Endpoint-Bereinigung {#phantom-endpoint-janitor}

Abgestürzte oder entfernte Apps hinterlassen veraltete
Umgebungsvariablen-Injektionen im State Store. Die Bereinigungsroutine
(Phantom-Janitor) räumt diese auf:

- Endpoints, auf die nur noch entfernte Apps verweisen → als Phantom markiert.
- Phantom-Endpoints, die älter als das Aufbewahrungsfenster sind, werden aus
  dem State Store entfernt.
- Zugrunde liegende Docker-Container werden nicht entfernt, sofern dies nicht
  ausdrücklich angefordert wird (Betreiber möchten die Daten möglicherweise
  behalten).

## Secrets in der Infrastruktur {#secrets-in-infrastructure}

Werden pro Dienst über `secrets` deklariert:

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

Die Zeichenkette vor `:` ist der logische Name, der in Vorlagen verwendet wird;
`{ secret: 'X' }` verweist auf einen Schlüssel im verschlüsselten Secret Store
des Daemons (`omnitron secret set X ...`). Secrets werden **zum Zeitpunkt der
Injektion** aufgelöst — und niemals auf die Festplatte geschrieben.

## Health Checks pro Dienst {#health-checks-per-service}

Ein Health Check ist ein einzelnes diskriminiertes `{ type, target }`-Paar und
keine Gruppe verschachtelter Probe-Blöcke:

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

Vier Probe-Typen — `http`, `tcp`, `command` und `jsonrpc` (für JSON-RPC-2.0-Daemons
und RPC-Nodes). Das Infrastruktur-Gate nutzt sie, um zu entscheiden, wann das
Start-Gate für abhängige Apps freigegeben wird.

### Begrenzte JSON-RPC-Probes und private Probe-Konten {#bounded-jsonrpc-probes}

JSON-RPC-Health-Checks behalten ihren bestehenden `CMD-SHELL`-Befehl und
`containerSpecHash` bei, sofern Sie nicht `boundedProbe: true` aktivieren (ein
explizites `docker.healthCheck` hat immer Vorrang). Das Umschalten von
`boundedProbe` ändert den unveränderlichen Docker-Health-Check und erfordert in
beide Richtungen einen geprüften Container-Austausch (`--infrastructure preserve`
lehnt Spezifikationsabweichungen ab):

- **Budgetierte Timeouts und sichere `curl`-Flags:** Erfordert ein äußeres
  Docker-`timeout >= 2ms` (Standard `'10s'`). Omnitron budgetiert die gesamte
  Übertragungszeit auf 80 % des Docker-Timeouts und das Verbindungs-Timeout auf
  die Hälfte davon bis maximal `2s` (min. `1ms`; z. B. `10s` → `2s`
  Verbindungs-Timeout, `8s` `--max-time`) und führt
  `curl -q -sf --globoff --noproxy '*'` aus (deaktiviert `.curlrc`, Proxys und
  URL-Globbing). Ohne `requireResult` wird die äußere Shell durch
  `exec curl ... --output /dev/null` ersetzt.
- **Strikte JSON-RPC-2.0-Validierung (`requireResult: true`):** Erfordert
  `boundedProbe: true`, `curl` 8.4+ und `jq` im Container. Begrenzt die
  Antwortgröße auf `--max-filesize 65536` (64 KiB) und prüft curl-Exit-Code `0`,
  HTTP `200` sowie ein einzelnes JSON-RPC-2.0-Objekt (`jsonrpc == "2.0"`,
  `id == "health"`, kein Feld `error`, `has("result")`, `.result != null` —
  `false` und `0` sind gültig — sowie endliche Zahlen). Fehlt `jq`, schlägt die
  Probe fehl; Antwortkörper und Parse-Fehler werden verworfen, damit keine
  Probe-Ausgabe abfließen kann.
- **Über den Vault bereitgestellte Probe-Zugangsdaten (`probeNetrcFile` / `probeNetrcAuth`):**
  Stellen Sie Zugangsdaten über
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest)
  bereit oder rotieren Sie sie; der Befehl schreibt
  `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` in einem
  `0700`-Verzeichnis). Mounten Sie das **übergeordnete Verzeichnis**
  schreibgeschützt (`readonly: true`, niemals als direkten Datei-Bind-Mount, da
  dieser über atomare Rotationen hinweg den alten Inode festhält) in
  `docker.volumes`, setzen Sie anschließend
  `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"` sowie `boundedProbe: true`, und lassen
  Sie inline gesetztes `auth` weg. Cookie-authentifizierte Daemons erfordern ein
  benutzerdefiniertes `command` oder `docker.healthCheck`.

## API-Gateway-Integration {#api-gateway-integration}

Wenn `gateway` konfiguriert ist (Preset oder benutzerdefiniert), erzeugt
Omnitron eine OpenResty-Konfiguration aus Ihrem `configDir` sowie automatisch
generierte Upstream-Maps (gerendert von `gateway-render.ts` und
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

So kann Ihr App-Prozess den Port wechseln, ohne dass sich die vom Betreiber
gepflegte nginx-Konfiguration ändert — die generierte Upstream-Map verweist
stets auf die aktuelle Adresse. Setzen Sie `GATEWAY_UPSTREAM_TRANSPORT=unix`,
wenn Sie an lokale Unix-Domain-Sockets weiterleiten; Omnitron öffnet bedingte
Host-TCP-Firewallregeln nur dann, wenn TCP-Upstreams sie benötigen.

## Host-eigener öffentlicher Ingress {#host-owned-public-ingress}

Auf mandantenfähigen Produktions-Linux-Hosts besitzt `OmnitronInfra` einen
öffentlichen OpenResty-Container unabhängig von Anwendungs-Stacks und
Daemon-Neustarts. Er trägt dedizierte `omnitron.host-ingress.*`-Labels und lässt
`omnitron.managed`-, Projekt- und Stack-Labels bewusst weg, sodass
Stack-Abbauten und ein reguläres `infra down` ihn niemals auswählen. Zustand und
private, unveränderliche Zertifikats-Snapshots liegen in
`~/.omnitron/host-ingress` (mit restriktiven Berechtigungen sichern); die
Veröffentlichung nutzt `--pull never` gegen ein über `@sha256:...`-Digest
fixiertes Image, eine Linux-`flock`-Sperre und begrenzte Container-Limits (`1`
Worker, `1` CPU, `256 MiB` RAM, `64` PIDs, `64 MiB` tmpfs).

Konfigurieren Sie den Host einmalig (die Einstellungen sind nach der
Konfiguration unveränderlich; der Control-Listener bindet ausschließlich an
`127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` legt `image` (`openresty/openresty@sha256:...`), `httpPort`,
`httpsPort`, `controlPort`, `certificateRoot` und `proxyPolicy` fest
(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }`
oder `{ "mode": "direct", "trustedCidrs": [] }`). Unbekannte HTTP-Hosts und
unbekannte TLS-SNI werden abgelehnt.

Anwendungen veröffentlichen Routen über Compare-and-Swap-Generationen mit dem
vollständigen Eigentümer-Tupel `(project, stack, app)` als Schlüssel
(`expectedGeneration: null` nur bei der ersten Veröffentlichung; Upstreams sind
auf die Literale `127.0.0.1` oder `::1` beschränkt; `maxBodyBytes` ist
standardmäßig `16 MiB` in den Grenzen `1–128 MiB`):

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron --json infra ingress status` | Schreibgeschützter Status: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Schreibgeschützte Zulassungsprüfung (Eigentümerschaft, reservierte Ports, Schema, Übereinstimmung von Zertifikats-SAN und Schlüssel; meldet `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Unveränderliches Staging + echtes `nginx -t`, ohne `current` zu verändern (`nativeConfigValidated: true`, gibt `ownerRevision` zurück) |
| `omnitron --json infra ingress apply <manifest>` | Atomare Symlink-Veröffentlichung + Loopback-Generationsbestätigung (unterstützt `preparedOwnerRevision` und das initiale Legacy-`takeover`) |
| `omnitron --json infra ingress remove <manifest>` | Einen `(project, stack, app)`-Eigentümer entfernen und alle anderen Mandanten unberührt lassen |
| `omnitron --json infra ingress restore <manifest>` | Einen Eigentümer abgesichert durch `expectedGeneration` + `expectedOwnerRevision` auf `fromGeneration` zurückrollen, ohne andere Mandanten zu beeinträchtigen |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Die initiale Legacy-Origin-Übergabe mit Sequenz 1 zurückrollen, bevor ein zweiter Mandant hinzukommt |
| `omnitron --json infra ingress recover` | Ein unterbrochenes Veröffentlichungs- oder Übernahmejournal nach einem Absturz abschließen oder zurückrollen |

Um einen Mandanten während eines Deployments in den Wartungsmodus zu versetzen,
ohne andere Mandanten zu beeinträchtigen, behalten Sie dessen Domains, TLS und
`reservedPorts` bei und ersetzen seine Locations durch
`[{ "path": "/", "deny": 503 }]` (liefert `503`, `Retry-After: 60`,
`Cache-Control: no-store`). Für die initiale Migration von einem
anwendungseigenen Host-Netzwerk-Origin geben Sie beim ersten `validate`/`apply`
einen `takeover`-Deskriptor an (`containerId`, `containerName`,
`expectedLabels` und eine fixierte Leaf-DER-`certificateSha256`-Probe);
`stack start --infrastructure preserve --dry-run` führt den verifizierten
Vorgänger unter `retainedIngress` auf. Ein vollständiges `stack stop` kann das
Entfernen des ursprünglichen Projekts nun abschließen, nachdem dessen Routen
zurückgezogen wurden; dabei werden die spätere ausliefernde Generation, der
aktive Host-Proxy und die außer Dienst gestellte Vorgängeridentität überprüft,
während eine automatische Neuerstellung während eines unvollständigen Stopps
blockiert wird. Siehe
[HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-INGRESS.md).

## Speicherwurzeln und Batch-Reservierungen {#storage-roots-and-batch-reservations}

Langlebige Jobs, die lokale Volumes oder MinIO-Objektspeicher vergrößern, können
Kapazitäten über Controller-eigene SQLite-Reservierungen koordinieren, statt um
freien Speicherplatz zu konkurrieren. Speichern Sie die instanzlokalen
Dateisystemidentitäten (`device` + `inode`) für VM-Images, Backing-Storage und
Scratch-Verzeichnisse mit
`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)`
(Startwerte können über `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` und `OMNITRON_STORAGE_SCRATCH_ROOT` vorgegeben
werden; sie werden unter `SavedDaemonConfig.storageRoots` persistiert und
niemals in RPC-Daemon-Einstellungen offengelegt). Auf einem verwalteten
Master-Daemon mit konfigurierten virtuellen Speicherwurzeln aktivieren dieselben
Wurzeln außerdem den
[Reserveschutz für Controller-Metriken](./observability.md#metric-persistence-and-confirmation).

Zwei öffentliche Unterpfade stellen die gemeinsamen Zulassungs- und Budget-Helfer
bereit:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError`) — reserviert
  das Spitzenwachstum über gemeinsam genutzte Geräte, Mount-Limits sowie
  VM-, Backing- und Scratch-Wurzeln hinweg (unter Berücksichtigung von `2x`
  Wachstum auf `minio-data`), reicht jeden Batch gegen eine aktuelle Beobachtung
  ein (`OmnitronInfra.observeStorage`, `reserveStorage`, `submitStorage`,
  `settleStorage`) und bewahrt offene Tickets über Controller-Neustarts hinweg
  auf. Übergeben Sie `observedSettlement: true` auf `StorageBatch`, um exakte
  Ticket-Gleichheit bei `submitStorage`/`settleStorage` sowie eine frische
  Beobachtung nach dem Schreibvorgang
  (`settleStorage({ ticket, outcome, snapshot })`) zu verlangen, die zum
  aktuellen Eigentümer und zur aktuellen Topologie passt, bevor Kapazität
  freigegeben wird (lässt ein Legacy-Controller `observedSettlement: true` auf
  der zurückgegebenen Lease weg, storniert `runStorageBatch` die nicht
  eingereichte Reservierung und gibt `{ state: 'reconcile', batch }` zurück,
  statt auf einen ungeschützten Schreibvorgang zurückzufallen). Nach einer
  verlorenen Antwort gleichen Sie den Zustand über `OmnitronInfra.storageStatus`
  ab, bevor Sie erneut abrechnen oder einreichen.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`) — berechnet die Reserve pro Dateisystem
  (1/64 der Kapazität, begrenzt auf 1–8 GiB) und den MinIO-Schreibspielraum
  (1 % Untergrenze plus 1 GiB für Teile unbekannter Größe bzw. `2x` für Teile
  bekannter Größe). Die Console unter **Container → Speicherplatz prüfen** und
  `omnitron doctor --volumes-only` lesen dieselben Sicherheitsmargen.

### Vertrauenswürdige Storage-Jobs und begrenztes lokales Journal {#trusted-storage-jobs}

Für vertrauenswürdige Scheduler, die Worker-Abstürze überstehen müssen, ohne
Arbeit doppelt auszuführen oder reservierte Kapazität vorzeitig freizugeben,
kombinieren Sie `openStorageJournal` mit `bindStorageJob` (siehe
[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/docs/storage-jobs.md)):

- **Richtlinien-Fixierung (`StorageJobPolicy`)**: fixiert `project`, `stack`,
  `job`, `expectedOwner`, bis zu `32` eindeutige `(service, role)`-Ziele (`role`
  in `'postgres-data' | 'postgres-wal' | 'minio-data'`, 64-stellige hexadezimale
  `containerId`, `startedAt`, absolutes `mount`, positives `maxBytes`) sowie
  optional `maxScratchBytes`. Jede `'postgres-data'`-Fixierung erfordert eine
  passende `'postgres-wal'`-Fixierung für denselben `service` (und umgekehrt).
- **Runtime- und Dateisystem-Invarianten (`openStorageJournal`)**: lädt
  `node:sqlite` verzögert (lazy) und setzt **POSIX + `node:sqlite` mit
  `enableDefensive` und `StatementSync.prototype.iterate`** voraus (getestete
  Basis: **Node.js 24.13.0**). Der Journal-Pfad muss ein symlinkfreier,
  kanonischer Pfad innerhalb eines `0700`-Verzeichnisses im Besitz von
  `process.getuid()` sein, mit einer `0600`-Datei mit nur einem Hardlink
  (`umask 077` empfohlen) und einem stabilen, außerhalb von SQLite gespeicherten
  32-Byte-`integrityKey` (wird bei `close()` genullt). Übergeben Sie
  `create: true` **einmalig** während der Bereitstellung und lassen Sie es bei
  regulären Starts weg. Alle Metadaten und Slot-Datensätze sind auf feste Breite
  aufgefüllt und mit HMAC-SHA256 versiegelt, sodass abschließende
  Aktualisierungen die Datenbank bei erreichter Kapazitätsgrenze niemals
  vergrößern und keine fachlichen Klartext-IDs, Eigentümer, Mounts oder Hashes
  auf dem Datenträger erscheinen.
- **Begrenzte Kapazität (`StorageJournalFullError`)**: `maxEntries` beträgt
  standardmäßig `1024` Lebenszeit-IDs (einschließlich abgerechneter und
  zurückgerollter Einträge). `store.capacity()` meldet `{ limit, used,
  remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }` — bei
  `maxEntries = 1024` beträgt `maxDatabaseBytes` `8.25 MiB`
  (`(maxEntries + 32) * 8192`), `settlementReserveBytes` `17.5 MiB`
  (`2 * maxDatabaseBytes + 1 MiB`) und `quotaBytes` `25.75 MiB`. Ist das
  ID-Budget oder die Dateisystem-Quota erschöpft, wird `StorageJournalFullError`
  geworfen (`code: 'STORAGE_JOURNAL_FULL'`, `reason: 'limit' | 'storage'`).
- **Ausführung vs. Wiederherstellung**: Rufen Sie `store.approve(approval)` nur
  für eine zuvor unbekannte, autorisierte Operation auf, persistieren Sie den
  zurückgegebenen `StorageJobKey` und führen Sie `jobs.run(key.id)` aus.
  `run(id)` nutzt `observedSettlement: true`, prüft den aktuellen Eigentümer und
  die Quittung, bevor der einzige dauerhafte Abrechnungsanspruch verbraucht wird
  (und erhält die Abrechnungsberechtigung, falls der Zugriff während des letzten
  Quittungslesens abläuft), und gibt bei jedem unsicheren Ergebnis
  `{ state: 'reconcile', batch }` zurück. Nach einem Neustart öffnen Sie das
  Journal erneut ohne `create: true`, prüfen
  `store.matchesApproval(reconstructed, savedKey)` und rufen
  `jobs.reconcile(savedKey.id)` auf — `reconcile` reserviert niemals, reicht
  niemals neue Arbeit ein oder führt sie aus und ruft niemals `approve()` auf.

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

## Beibehaltene Infrastruktur-Bindungen {#retained-infrastructure-bindings}

Bei der Migration eines Stacks weg von Host-eigener Legacy-Infrastruktur
(`postgres`, `minio`, `nominatim`) läuft `OmnitronRetainedBindings`
(`omnitron retained-bindings`) über den lokalen Unix-Socket als explizites
Treuhänder-Protokoll mit bilateraler Versiegelung per Ed25519 + X25519
ECDH-ES/A256GCM:

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron retained-bindings identity` | Gibt die öffentliche Schlüsselidentität des Treuhänders für die bilaterale Versiegelung aus |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Genehmigt ein geprüftes Legacy-Bindungsticket anhand seines exakten Deklarations-Digests |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Versiegelt eine genehmigte Bindungskapsel oder wendet sie auf eine neue Ausgabedatei an |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Widerruft ein zuvor genehmigtes Bindungsticket |

## CLI-Oberfläche {#cli-surface}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron infra up` | Die gesamte Infrastruktur bereitstellen |
| `omnitron infra down` | Eigene Standalone-Container anhand ihrer beobachteten Docker-IDs stoppen und entfernen. Ihre Volumes bleiben erhalten. Das Legacy-Flag `--volumes` gibt einen Fehler zurück. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Lokales Host-Inventar oder beobachtete Container und Einrichtung des ausgewählten Stacks |
| `omnitron infra logs [service] [-f] [-n N]` | Container-Logs fortlaufend anzeigen |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Die PostgreSQL-Shell des lokalen Stacks öffnen oder SQL einmalig ausführen. Der Befehl gibt den Exit-Status des Clients zurück. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Die Redis-Shell des lokalen Stacks öffnen oder einen Redis-Befehl in der ausgewählten Datenbank ausführen. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Migrationen für einen registrierten Stack prüfen, ausführen oder inspizieren (einschließlich vorbereiteter lokaler Release-Migrationen mit `--release --ledger`) oder eigenständige Workspace-Migrationsskripte in Abhängigkeitsreihenfolge ausführen. Siehe [Datenbankmigrationen](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Eigene Standalone-Container neu erstellen und ihre vorhandenen Volumes wiederverwenden. |

Wenn mehrere Stacks auf demselben Host denselben Dienst betreiben, wählen Sie den besitzenden Stack explizit aus. Die CLI gleicht die Projekt- und Stack-Labels ab und öffnet den inspizierten Container anhand seiner ID. Eine fehlende zugeordnete Anwendungsdatenbank beendet den Befehl mit einem Fehler. Für einen entfernten Stack öffnen Sie ein Terminal auf seinem Knoten und führen den Befehl dort aus.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Vollständige Referenz: [CLI / Infrastruktur](./cli.md#infrastructure).

## Fehlerbilder {#failure-modes}

| Symptom | Ursache | Lösung |
| ------- | ------- | ------ |
| App hängt bei „waiting for infrastructure“ | Kritischer Dienst ist fehlerhaft (unhealthy) oder läuft in ein Timeout | Mit `omnitron infra status` prüfen; `startupTimeout` erhöhen |
| `omnitron infra up` meldet eine Portkollision | Zwei Stacks konkurrieren um denselben Port | `portOffsets` in den Stack-Einstellungen verwenden |
| Reconciler erstellt einen Container fortlaufend neu | Image hat sich geändert, aber der Cache ist veraltet | `docker pull` oder `omnitron infra reset` ausführen |
| Phantom-Umgebungsvariablen in der App | Alte Dienstdeklaration wurde nicht bereinigt | Der Phantom-Janitor bereinigt dies automatisch; nach Ablauf des Aufbewahrungsfensters erneut ausführen |
| Health-Check ist erfolgreich, aber die App kann keine Verbindung herstellen | Netzwerk-Firewall oder falsches Docker-Netzwerk | Prüfen Sie, ob der Container im richtigen Netzwerk liegt; kontrollieren Sie `omnitron infra logs <service>` |

## Anti-Patterns {#anti-patterns}

- **`DATABASE_URL` direkt im App-Code fest hinterlegen.** Der gesamte Sinn
  des Subsystems besteht darin, diese Variable zu injizieren. Lesen Sie `process.env.DATABASE_URL` aus.
- **`critical: true` bei essenziellen Diensten weglassen.** Ohne diese Einstellung
  startet die App, bevor die Datenbank bereit ist, und stürzt
  hart ab. Der Standardwert ist `true`; belassen Sie es dabei.
- **Eine `redis`-Instanz ohne DB-Offsets zwischen Dev und Staging teilen.**
  Die Keyspaces kollidieren. Verwenden Sie `portOffsets` und
  `redisDbOffset`.
- **Container-Reset zum Leeren einer Datenbank verwenden.** Ein Reset behält benannte Volumes bei. Nutzen Sie das geprüfte Wartungsverfahren der jeweiligen Datenbank, um deren Inhalte zu ändern.
- **Secrets als Literale in Env-Templates einbetten.** Verwenden Sie das
  Template `${secret:X}`; der Daemon entschlüsselt den Wert bei der Injektion.
- **Docker Compose manuell schreiben, statt die Auflösung dem Resolver zu überlassen.**
  Abweichungen von `omnitron.config.ts` führen zu Reconciler-Thrashing.

## Bereitschaftsprüfung vor der Bereitstellung {#readiness-before-provisioning}

Führen Sie `omnitron stack diagnose <project> <stack>` aus oder öffnen Sie **Stacks → Diagnose**, bevor
Sie eine Umgebung starten. Dabei handelt es sich um eine reine Beobachtung, keine Dry-Run-Ausführung von
Anwendungs-Hooks. Der Befehl löst den lokalen Infrastrukturplan über denselben
Resolver auf wie die Bereitstellung, ohne Ports zu reservieren oder einen neuen Eigentümer zu registrieren.

Automatisch abgeleitete Datenbank- und Bucket-Anforderungen bleiben auch bei expliziten Port-
oder Zugangsdaten-Überschreibungen erhalten. Bei widersprüchlichen Deklarationen für denselben Container
wird der Plan abgelehnt, anstatt stillschweigend die Spezifikation der ersten Anwendung zu wählen.
Ein ungültiges Service-Preset lässt die Auflösung fehlschlagen, statt auf einen anderen
Legacy-Plan zurückzufallen. Informationen zur Abdeckung finden Sie unter [Bereitschaftsberichte in der Console](./console.md#stacks) und
für die Automatisierung unter [CLI-Exit-Codes](./cli.md#stack-management).

## Siehe auch {#see-also}

- [Konfiguration](./configuration.md) — wo `infrastructure: { ... }` definiert wird
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Services-Referenz](./services-reference.md) — Methoden von `OmnitronInfra`
- [Architektur](./architecture.md#infrastructure-subsystem) — Einordnung in die Gesamtarchitektur
