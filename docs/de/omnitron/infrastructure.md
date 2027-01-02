---
sidebar_position: 8
id: "de/omnitron/infrastructure"
slug: "/de/docs/omnitron/infrastructure"
title: "Infrastruktur"
description: "Deklarative Bereitstellung von Postgres / Redis / S3 / benutzerdefinierten Containern."
locale: "de"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "c25c763c21affd96"
---

# Infrastruktur {#infrastructure}

Omnitron behandelt Infrastruktur als **deklarative Abhängigkeiten Ihrer Apps**. Eine App deklariert, was sie benötigt (eine Postgres-Datenbank, eine Redis-Instanz, einen benutzerdefinierten Blockchain-Daemon oder etwas anderes). Der verantwortliche Stack stellt fehlende Services bereit, löst Verbindungsparameter auf und injiziert sie beim App-Start. Eine Node-Allokation oder ein extern verwalteter Stack verwendet explizite Verbindungseinstellungen, ohne eine weitere Kopie dieser Services bereitzustellen.

Nutzen Sie den [Topologie-Arbeitsbereich](./topology.md), um Platzierungen und Bindings zu prüfen. Knotenübergreifende Reparatur, ressourcenbewusste Platzierung und Datenwiederherstellung folgen dem [Control-Plane-Design](./resilient-control-plane.md); die bloße Bereitstellung eines Containers implementiert diese Garantien nicht.

Verifiziert anhand von `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — Orchestrierungs-Service
- `service-resolver.ts` — wählt den passenden Provider pro Stack aus
- `container-runtime.ts` — Docker-Provider
- `stack-infra-manager.ts` — Lebenszyklus pro Stack
- `server-registry.ts` — Registrierung für Bare-Metal-Verbindungen
- `config-normalizer.ts` — Schema-Validierung
- `host-ingress.service.ts` — Lebenszyklus des gemeinsam genutzten Host-Ingress
- `host-ingress-config.ts` — Konfiguration des Host-Gateways
- `infrastructure-gate.ts` — Bereitschaftsbarriere (blockiert den App-Start, bis Abhängigkeiten betriebsbereit sind)
- `phantom-endpoint-janitor.ts` — Bereinigung verwaister Auflösungen
- `presets/` — integrierte Presets (postgres, redis, minio, openresty, tor)
- `runtime/` — Runtime-Verträge der Provider
- `types.ts` — öffentliche Typen
:::

## Zwei Deklarationsebenen {#two-layers-of-declaration}

| Ebene | Was Sie deklarieren | Wo |
| ----- | ------------------- | -- |
| **Ökosystem** | Welche Services für das gesamte Projekt existieren | `omnitron.config.ts` → `infrastructure: { ... }` |
| **App** | Was diese spezifische App benötigt | `config/default.json` → `omnitron: { ... }` |

Die Ökosystem-Ebene besagt: „Wir betreiben Postgres auf Port 5432 mit diesen Datenbanken“; die App-Ebene besagt: „Ich benötige Zugriff auf die Datenbank `main` mit diesen Umgebungsvariablen“. Der Resolver verbindet beides miteinander.

## Infrastruktur-Eigentümerschaft {#infrastructure-ownership}

Die Abhängigkeitserkennung beantwortet, was eine Anwendung benötigt. Sie erteilt nicht jedem Knoten die Berechtigung, diese Abhängigkeit bereitzustellen oder ihre Migrationen auszuführen. Das Feld `infrastructureOwnership` eines Stacks deklariert diese Verantwortung:

| Modus | Verantwortung |
| --- | --- |
| `stack` (Standard) | Der Stack führt erkannte Anforderungen mit Infrastrukturdeklarationen zusammen, stellt Services bereit und verwaltet deren Migrationen |
| `controller` | Eine generierte lokale Node-Allokation startet Anwendungen mit vom Controller bereitgestellten Verbindungseinstellungen; ihr `managedOrigin` identifiziert das Quellprojekt bzw. den Quell-Stack |
| `external` | Der Stack startet Anwendungen gegen explizit konfigurierte bestehende Services; ein externer Betreiber verantwortet Bereitstellung und Migrationen |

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

Der Controller bleibt für die Infrastruktur des Quell-Stacks verantwortlich. Ein Neustart seiner Node-Allokation darf Anwendungsanforderungen nicht als neue `sample/deployed`-Container umdeuten, Standard-Datenbank-/Redis-Endpunkte einsetzen oder Migrationen erneut ausführen. Die generierte Allokation behält die aufgelöste Anwendungskonfiguration und ihr explizites Quell-Binding bei. Dies steuert die Bereitstellungs- und Migrationsphasen von Omnitron; anwendungseigene Start-Hooks folgen weiterhin der eigenen Konfiguration der Anwendung und müssen dieselbe Eigentümerschaftsrichtlinie beachten.

Nicht-eigentümende Modi gelten nur für lokale Anwendungsallokationen, nicht für den Remote-/Cluster-Stack des Controllers. Sie lehnen Infrastrukturdeklarationen auf Stack-Ebene und `serviceOverrides` ab und ignorieren Ökosystem-Standards anderer Stacks; geben Sie Anwendungsverbindungen explizit an. Ein eigentümender Stack kann weiterhin externe Overrides pro Service verwenden, wenn nur einige Abhängigkeiten extern sind. Eigentümerschaftsdiagnosen unterscheiden diese Fälle von einem nicht verfügbaren Docker-Daemon. Die externe Bereitschaft bleibt **unbekannt**, bis Erreichbarkeit des Endpunkts, Zugangsdaten und Schema durch geeignete Prüfungen verifiziert sind; das Überspringen der Bereitstellung ist kein Nachweis dafür, dass eine Datenbank bereit ist.

Eine Aktualisierung der Eigentümerschaft kann veraltete In-Process-Monitore freigeben, wenn ein Stack nicht mehr eigentümend ist. Sie stoppt oder entfernt keine Container, verändert keine Volumes und führt keine Migrationen aus. Eine Legacy-Allokation mit `managedOrigin`, aber ohne expliziten Eigentümerschaftsmodus schlägt sicherheitshalber fehl (fail-closed), bis sie migriert wird. Eine ältere, ungebundene generierte Konfiguration lässt sich nicht anhand ihres Namens identifizieren; sie benötigt ein geprüftes Quell-Binding und eine kompatible Runtime. Der neue Generator korrigiert laufende Knoten nicht rückwirkend.

Ein Wartungsstopp mit `--keep-infrastructure` bewahrt außerdem eine dauerhafte Erhaltungsrichtlinie (Preservation Policy) auf. Der geprüfte Erhaltungsstart überprüft bestehende native Ressourcen erneut, ohne sie bereitzustellen oder Setup und Migrationen erneut auszuführen. Einfache Starts und der Autostart können diese Richtlinie nicht umgehen. Folgen Sie der [Prüfung für den Erhaltungsstart](./cli.md#restart-with-preserved-infrastructure), wenn Sie das beibehaltene Release fortsetzen; wählen Sie eine separat geprüfte Reconciliation nur dann, wenn diese Änderungen beabsichtigt sind.

## Bereitschaft umfasst das erforderliche Service-Setup {#readiness-includes-required-service-setup}

Ein laufender Container, ein erfolgreicher nativer Health-Probe und ein abgeschlossenes Service-Setup sind getrennte Sachverhalte. Omnitron behält alle drei bei. Ein Preset mit `postProvision` muss erfolgreich abgeschlossen sein, bevor die Infrastruktur als bereit gilt. Die Erstellung von PostgreSQL-Datenbanken und erforderlichen Extensions sowie die Erstellung von MinIO-Buckets mit deaktiviertem anonymen Zugriff sind erforderliches Setup. Ein Teilerfolg erlaubt es dem Stack nicht, sich als bereit zu melden; die Diagnose identifiziert die fehlgeschlagene Deklaration.

Verwenden Sie `omnitron infra status --stack <project>/<stack>` oder `omnitron stack status <project> <stack>`, um den Setup-Status und den Grund anzuzeigen. Die Console zeigt dieselben Nachweise unter Containers und in der Stack-Infrastruktur. Die Spalte für den Docker-Health-Status bleibt das Ergebnis der nativen Probe; sie kann neben einem fehlgeschlagenen Setup `healthy` anzeigen. `pending` bedeutet, dass das Setup noch nicht abgeschlossen ist, `ready` bestätigt den Abschluss für die beobachtete Container-Generation und `failed` enthält den Grund. Eine fehlende Setup-Beobachtung gilt als **nicht verifiziert**; ein älterer Daemon oder eine rein native Auflistung kann den Erfolg des Setups nicht beweisen. Wenn der lokale Daemon nicht verfügbar ist, kennzeichnet der nicht eingeschränkte Aufruf von `infra status` rein native Daten entsprechend.

Ohne `--stack` deckt das Inventar diesen Rechner ab. Mit `--stack example/dev` löst der Controller das öffentliche Projekt und den Stack auf und wählt anschließend lokale Container anhand ihrer registrierten Eigentümerschafts-Labels aus. Bei einem Remote- oder Cluster-Stack stammt die Antwort von dessen Knoten. Ein Knoten, der null Services meldet, wird getrennt von einem Knoten ausgewiesen, der sein Inventar nicht gemeldet hat. Eine unvollständige Knotenabdeckung gibt einen Exit-Code ungleich null zurück und behält die Zeilen der antwortenden Knoten bei. Wenn der Controller den angeforderten Stack nicht auflösen kann, meldet der Befehl den Fehler.

Ein fehlgeschlagenes Setup wird mit begrenztem Backoff wiederholt, solange der native Health-Status dies zulässt. Dadurch wird ein ansonsten funktionsfähiger Container nicht neu gestartet. Eine neue Container-Identität, eine neue Neustartzeit oder geänderte Setup-Deklarationen machen die vorherige Bestätigung ungültig. Eine Backend-Übergabe behält die Beobachtungen bei; natives Polling kann ein fehlgeschlagenes Setup nicht löschen. Ein älteres Backend erzwingt diese neuen Setup-Diagnosen nach einem Rollback nicht.

Benutzerdefinierte Preset-Hooks müssen idempotent sein und bei jedem Fehlschlag eines erforderlichen Schritts eine Exception werfen. PostgreSQL-Extensions müssen im ausgewählten Image vorhanden sein. Wiederholungen des MinIO-Setups stellen `anonymous=none` selbst für einen Bucket wieder her, der durch eine ältere Konfiguration erstellt wurde. Setup-Fehler nutzen Titan-Diagnosen und schwärzen bekannte Service-Zugangsdaten, bevor der Text gekürzt wird. Ein Ergebnis zur Infrastruktur-Bereitschaft bestätigt weder Anwendungsschema-Migrationen noch externe Services oder die End-to-End-Funktionsfähigkeit der Anwendung; dafür gibt es separate Prüfungen.

Die native Regressionsprüfung `node test/runtime/preset-readiness.mjs dist` (aus `apps/omnitron` nach dem Build) setzt zwischengespeicherte PostgreSQL- und MinIO-Preset-Images voraus. Sie erstellt ausschließlich private Container ohne Netzwerk oder veröffentlichte Ports, mit begrenzter CPU/Speichernutzung und speicherbasierten Daten, und entfernt genau diese Container anschließend wieder.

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
| `postgres` | Datenbank | `5432` | Konfigurierbare Extensions, Datenbanken, Version |
| `redis` | Cache | `6379` | Konfigurierbare maxmemory-Richtlinie |
| `minio` | Speicher | `9000` (API), `9001` (Console) | Buckets, Kontingent (Quota), öffentlich/privat |
| `openresty` | Gateway | `8080` | Bindet `configDir` ein, Lua mit Hot-Reload |
| `tor` | Daemon | konfigurierbar | Unterstützung für Hidden Services |

Presets sind versioniert: Eine Erhöhung der Omnitron-Version kann Preset-Standardwerte ändern, doch jedes Projekt fixiert seine eigene Ökosystem-Konfiguration.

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

Funktioniert aus Gründen der Abwärtskompatibilität weiterhin, die vereinheitlichte Map `services: { ... }` ist jedoch künftig die kanonische Form.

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

Der Resolver führt dies mit der Deklaration auf Ökosystem-Ebene zusammen und erzeugt die Umgebungsvariablen-Injektion pro App.

### Boolesche Kurzschreibweisen {#shorthand-booleans}

| Deklaration | Wirkung |
| ----------- | ------- |
| `"database": true` | Erstellt automatisch eine Datenbank für diese App im gemeinsam genutzten Postgres; injiziert `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Dialekt-Hinweis (die Preset-Architektur unterstützt Alternativen; derzeit ist nur `postgres` integriert) |
| `"redis": true` | Weist automatisch einen Redis-DB-Index im gemeinsam genutzten Redis-Container zu; injiziert `REDIS_URL` |
| `"s3": true` | Standard-Bucket auf dem gemeinsam genutzten MinIO (erstellt aus dem mitgelieferten MinIO-Dockerfile, sofern nicht über `image` / `docker.image` fixiert) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Benannter Bucket mit Kontingent (Quota) |

`database.dedicated` und `redis.dedicated` existieren im TypeScript-Interface für zukünftige Kompatibilität, werden vom Resolver jedoch **nicht gelesen** — jede App in einem Stack teilt sich einen PostgreSQL-Container (getrennte Datenbanken) und einen Redis-Container (getrennte DB-Indizes). Verwenden Sie einen separaten Stack oder einen expliziten `serviceOverrides.external`-Host, wenn eine App einen isolierten Server benötigt.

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

### Vorlagen für Umgebungsvariablen {#env-variable-templating}

Die `env`-Werte unterstützen drei Platzhalter für Vorlagen:

| Vorlage | Löst auf zu |
| ------- | ----------- |
| `${host}` | Vom Provisioner aufgelöster Hostname bzw. IP-Adresse |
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

Die App erhält beim Start die literalen Werte `SEARCH_URL=http://localhost:9200` und `SEARCH_API_KEY=<decrypted value>`.

### Netzwerkmodi {#network-modes}

Mit `networkMode` lässt sich eine einzelne Deklaration je nach Umgebung unterschiedlich bereitstellen:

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

Legen Sie `networkMode` auf Stack-Ebene oder über eine Umgebungsvariable fest; der Resolver wählt die passende Variante aus. Wenn ein Stack-Override `networkMode` bei einem Service umschaltet, der bereits einen Standardwert für `networkMode` deklariert, ist eine deklarierte Variante für den aktiven Provisioner (`docker` oder `bareMetal`) erforderlich, und jedes im Basisblock vorhandene Befehls- oder Vorlagenfeld (`command`/`entrypoint` für Docker; `unitTemplate`/`configTemplate`/`installCommand` für Bare-Metal) muss explizit durch die Variante oder den Override angegeben werden, anstatt stillschweigend den Befehl des ursprünglichen Netzwerks zu übernehmen.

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

Das **Infrastruktur-Gate** (`infrastructure-gate.ts`) blockiert den App-Start, bis jeder Service mit `critical: true` betriebsbereit (healthy) ist. Nicht-kritische Services arbeiten nach dem Best-Effort-Prinzip.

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

Aufbau von `IServiceOverride`:

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — deaktiviert die Bereitstellung und verweist auf einen
  vorhandenen Server.
- `docker: { ... }` — überschreibt die Docker-Konfiguration.
- `bareMetal: { ... }` — überschreibt die Bare-Metal-Konfiguration.
- `startupTimeout?: number` — überschreibt die Frist für die Startbereitschaft (ms).
- `critical?: true` — stuft einen optionalen Dienst für diesen Stack als erforderlich hoch; eine App-spezifische Überschreibung (`app/service`) kann ein gemeinsam genutztes `critical: true` nicht abschwächen.
- `internalProbeAuth?: 'basic' | 'digest'` — erzwingt [begrenzte JSON-RPC-Health-Probes](#bounded-jsonrpc-probes) mit einem dedizierten, schreibgeschützten `probe-netrc`-Volume unter `/run/probe/health.netrc` (`boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'`, kein Inline-`jsonrpc.auth`). App-spezifische Überschreibungen können ein gemeinsam genutztes `internalProbeAuth` nicht ändern.
- `disabled: true` — überspringt diesen Dienst für diesen Stack vollständig.

Überschreibungen können über Schlüssel im Format `<appName>/<serviceName>` auch auf eine bestimmte App begrenzt werden:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker-Provider {#docker-provider}

Docker ist der Standard für `dev`- / `test`-Stacks. Der Provider:

1. lädt das Image herunter (falls es lokal nicht vorhanden ist),
2. erstellt das Container-Netzwerk, falls es fehlt,
3. startet den Container mit den deklarierten Ports, Volumes und Umgebungsvariablen,
4. fragt den Docker-Healthcheck zyklisch ab, bis der Dienst gesund ist (oder bis `startupTimeout` abläuft),
5. meldet `ContainerState` an den Resolver.

Der Container-Lebenszyklus wird abgeglichen — der Provider prüft regelmäßig,
ob die deklarierten Dienste mit den laufenden Containern übereinstimmen. Abgewichene
Container werden neu gestartet; verwaiste Container werden entfernt.

### `IDockerServiceConfig` {#idockerserviceconfig}

```typescript
interface IDockerNetworkConfig {
  name:      string;
  driver?:   string;
  subnet?:   string;
  gateway?:  string;
  internal?: true;     // stack-local isolated rootless bridge `omni-internal-<sha256>`
}

interface IDockerServiceConfig {
  image?:        string;                              // required unless `build` given
  build?:        { context: string; dockerfile?: string; args?: Record<string,string>; tag?: string };
  portMappings?: Record<string, number>;              // host-port overrides, keyed by port name
  publishPorts?: readonly string[];                   // explicit distinct named ports published on loopback (for internal networks)
  bindHost?:     string;                              // default '127.0.0.1'
  environment?:  Record<string, string>;              // env for the SERVICE container
  volumes?:      Record<string, string | IVolumeMount>; // name → mount path | full spec
  command?:      string[];
  entrypoint?:   string[];
  user?:         string;
  healthCheck?:  ContainerHealthCheck;
  resources?:    ResourceLimits;
  restart?:      string;                              // default 'unless-stopped' ('no' required/default for internal groups)
  shmSize?:      string;
  network?:      string | IDockerNetworkConfig;
  extraHosts?:   string[];                            // e.g. 'host.docker.internal:host-gateway' (forbidden on internal groups)
  labels?:       Record<string, string>;
  variants?:     Record<string, Partial<IDockerServiceConfig>>;   // for networkMode
}
```

Beachten Sie, dass `volumes` eine **Map** (`name → path | spec`) und kein Array ist
und dass Container-Umgebungsvariablen über `environment` (nicht `env`) konfiguriert werden. Es gibt kein
Feld `privileged` / `capabilities`.

#### Isolierte interne Dienstgruppen {#isolated-internal-service-groups}

Mit `docker.network: { name: '<group>', internal: true }` wird ein Dienst
in eine Stack-lokale, isolierte Docker-Bridge namens
`omni-internal-<sha256([project, stack, group])>` mit Eigentümer-Labels
(`omnitron.network-group`, `omnitron.network-id`) aufgenommen. Gewöhnliche Netzwerke und
abgekürzte Docker-Netzwerk-IDs werden beim Beitritt zu einer internen Gruppe abgelehnt.
Interne Dienste erzwingen eine strikte Härtung:

- **Keine unbeaufsichtigten Neustarts oder Rechteausweitungen:** `restart` ist standardmäßig
  `'no'` und erfordert diesen Wert (und der beibehaltene unbeaufsichtigte Exit-255-Neustart ist deaktiviert),
  `critical` darf nicht `false` sein, `extraHosts`, `docker.sock`-Mounts, Host-Namespaces
  und Rechteausweitungen sind verboten, und veröffentlichte Listener
  sind ausschließlich an das Loopback-Interface (`127.0.0.1`) gebunden.
- **Explizite Port-Veröffentlichung (`publishPorts`):** beschränkt Loopback-Listener auf
  eine nicht leere Liste eindeutiger benannter Ports. Umgebungsvariablen-Vorlagen von Anwendungen
  `${port:<name>}` dürfen nur veröffentlichte Ports referenzieren, Container-Healthchecks
  verwenden weiterhin interne Container-Ports, und App-spezifische Überschreibungen können eine
  gemeinsam genutzte `publishPorts`-Liste weder kürzen noch erweitern.
- **Rootless-Pinning privater Volumes:** neue benannte Volumes werden nur auf einer
  lokalen Rootless-Docker-Engine (`name=rootless`) aus leeren `_data`-Verzeichnissen angelegt
  und erfassen `omnitron.volume-owner`, eine neue UUIDv4 `omnitron.volume-creation` sowie
  einen SHA-256-Nachweis `omnitron.internal-volumes`, der nur über
  verifizierte Neuerstellungen des Vorgängers hinweg übernommen wird.
- **Worker-Beobachtung:** der Controller propagiert `managedServiceGroups` an
  Node-Zuweisungen, fixiert Container-, Prozess- und Endpunkt-Identitäten vor dem Start,
  setzt überwachte Prozesse in dieser App zwingend auf `critical: true` und stellt
  `RUNTIME_CONTEXT.observeInternalGroup(group)` bereit (gibt `workersReady: true`
  nur zurück, wenn alle Worker und ihr Start-Release bestätigt online sind). Siehe
  [Orchestrator — Beobachtung interner Dienste](./orchestrator.md#internal-service-group-observation).

### Ressourcenlimits für Container {#container-resource-limits}

`docker.resources` gilt über denselben Allocator sowohl für Dienst-Container als auch für Docker-Anwendungen:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Speichergrößen verwenden die binären Einheiten von Docker. Ein positives RAM-Limit oder eine Reservierung
muss mindestens 6 MiB betragen; eine Reservierung darf ein hartes Limit ungleich null nicht überschreiten. Die
Reservierung ist ein weiches Ziel, keine harte Obergrenze. Ein Wert von null für Speicher oder CPU entfernt dieses
Limit; Swap wird dadurch nicht konfiguriert. CPU-Werte müssen endlich, nicht negativ und
in Nano-CPUs exakt darstellbar sein. Ein Wert von null für Shared Memory wählt den Standardwert
von Docker. Ein `docker.shmSize` auf oberster Ebene überschreibt, sofern vorhanden,
`docker.resources.shmSize`.

Die Validierung erfolgt vor dem Erstellen von Netzwerken, Volumes oder Containern. Nach der Erstellung
prüft Omnitron die tatsächliche Docker-`HostConfig`, einschließlich Überschreibungen der CPU-Quota;
ein Label für die Soll-Spezifikation allein ist kein Beweis dafür, dass die Limits durchgesetzt werden. Dieselbe
Beobachtung fließt in den Infrastrukturabgleich und die Handoff-Übernahme ein.

**Bestehende Deployments:** Frühere Versionen konnten Ressourcendeklarationen beibehalten,
ohne sie an Docker zu übergeben. Der Abgleich meldet solche Container nun als
neu zu erstellen, einschließlich zustandsbehafteter Dienste. Prüfen Sie den Plan, benannte
Volumes, Image-Pins und die tatsächlichen Limits vor einem Wartungsfenster. Ein Backend-Handoff
muss abweichende Infrastruktur ablehnen, anstatt sie stillschweigend zu akzeptieren;
Ersatz-Container-IDs sind zu erwarten, wenn eine Neuerstellung erforderlich ist. Bestehende
benannte Volumes werden wiederverwendet, der Austausch des Containers unterbricht jedoch den Dienst.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Benannte Volumes werden bei Bedarf erstellt und überdauern
Container-Neustarts. Bind-Mounts lesen unverändert aus den angegebenen Host-Pfaden.

## Bare-Metal-Provider {#bare-metal-provider}

Deklarieren Sie für `prod`-Stacks (oder überall dort, wo Sie kein Docker verwenden möchten)
Hinweise für die Bare-Metal-Bereitstellung. Diese teilen Omnitron mit, wie der Dienst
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

Verwenden Sie für einen externen Host, den Sie nicht selbst verwalten, vorzugsweise ein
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

Es gibt hier keine Service-Discovery-Schicht (keinen `consul`- / `k8s`-Provider) —
die Bare-Metal-Konfiguration beschreibt die Installation und das Layout auf der Festplatte.
Aktive externe Endpunkte werden über `serviceOverrides.external` angebunden.

### Nachverfolgung von Host-Paketen {#tracking-host-packages}

Deklarieren Sie Host-Abhängigkeiten in der Bare-Metal-Variante, die sie nutzt. Ein Dienst, der beispielsweise einen System-Tor-Proxy verwendet, kann das stabile Release für die Distribution des Hosts nachverfolgen.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Das optionale HTTPS-Repository wählt dessen Binärkanal `<VERSION_CODENAME>/main` aus. Konfigurieren Sie es auf dem Node mit einem bereichsgebundenen `Signed-By`-Schlüssel. Ohne Repository wählt die APT-Policy des Hosts den Kandidaten aus. Eine systemd-Abhängigkeit wie `Requires=tor@default.service` regelt die Reihenfolge von Diensten und enthält keine Paketversionsbeschränkung.

`omnitron infra inspect <project>/<stack>` liest lokale Indizes und meldet installierte Versionen sowie Kandidatenversionen, zurückgehaltene Pakete (Holds) und Quellenabweichungen. Administratoren finden dieselben Nachweise in der Console unter **Stacks → Diagnose → Inspect hosts**. Die Stack-Bereitstellung aktualisiert die Paketlisten in einem unprivilegierten, privaten `0700`-APT-Statusverzeichnis, bevor Versionen aufgelöst werden. Die Vorschau listet alle neuen transitiven Abhängigkeiten auf. Die Bereitstellung prüft die Auswahl erneut und lehnt Entfernungen, Downgrades, Änderungen an anderen installierten Paketen oder eine geänderte Abhängigkeitsmenge ab. Maintainer-Skripte von Paketen können Dienste neu starten; prüfen Sie ein Live-Upgrade daher im Rahmen eines Wartungsfensters. Paketprüfungen laufen bei Inspektion und Bereitstellung. Konfigurieren Sie eine geplante Patch-Wartung auf dem Host, wenn Sie zwischen Deployments Aktualisierungen benötigen.

Deklarieren Sie für Bare-Metal-Dienste, die als verifizierte Archive statt als Distributionspakete ausgeliefert werden, `binaryRelease` (`name`, `version`, `executables` sowie architekturbezogenes `archives[arch]` mit `url`, `sha256` und optional `directory`). Die Bereitstellung prüft den Archiv-Digest und entpackt ausführbare Dateien mithilfe des Python-3.9+-Verifizierers auf dem Host nach `/opt/omnitron/binaries/<name>/<version>`.

Das Docker-Preset `tor` verfügt über einen eigenen Paketlebenszyklus. Sein Alpine-3.24-Entrypoint löst Tor beim Start aus dem stabilen Zweig auf, auch dann, wenn im Container bereits ein Paket installiert ist. Laufende Prozesse behalten ihre aktuellen Binärdateien bis zum Neustart bei. Prüfen Sie den System-Proxy und das Onion-Gateway unabhängig voneinander.

## Container-Status {#container-state}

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
  internalNetwork?: { group: string; id: string };
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` geben diese Daten aus.

Der Gesundheitsstatus entspricht nur dann einer aktuellen Docker-Probe, solange der Container den Status `running` hat. Ein gestoppter,
pausierter oder neu startender Container meldet seinen Lebenszyklusstatus und `health: none`;
die von Docker gespeicherte Probe aus einem früheren Lauf wird nicht als aktuelles Urteil wiederverwendet.
`startedAt` und `healthCheck` (`{ completedAt, exitCode }`) werden in
`IStackInfraStatus['services'][name]` nur dann befüllt, wenn der Container den Status `running` hat,
`exitCode` eine sichere Ganzzahl ist und ein Vergleich mit Nanosekunden-Präzision bestätigt,
dass `completedAt >= startedAt` gilt — Probes aus einer früheren Container-Instanz werden
selbst innerhalb derselben Millisekunde verworfen. `healthCheck` enthält Diagnose-Metadaten
für die zuletzt abgeschlossene native Probe (getrennt vom aggregierten `health`, und die Werte
können sich über mehrere Abfragen hinweg wiederholen, solange keine neuere Probe abgeschlossen wurde). Die
Erhaltungszulassung (Preservation Admission) und `doctor` (`infra.health-probe`) erzwingen aktuelle native Probes:
Die aggregierte Docker-Zeichenkette `healthy` reicht nicht mehr aus, wenn die zuletzt abgeschlossene
Probe für das aktuelle Paar `(containerId, startedAt)` fehlt, veraltet ist (standardmäßig älter als
60 Sekunden oder `interval + timeout`) oder fehlgeschlagen ist (`exitCode !== 0` oder
`failingStreak > 0`). Der Preservation-Preflight meldet `probe-pending`, wenn eine veraltete
oder fehlgeschlagene Probe bei einer ansonsten gesunden, unveränderten Container-Generation vorliegt
(sodass die Abnahme nach dem Start innerhalb ihrer Beobachtungsfrist warten kann), und
blockiert mit `probe-unverified`, wenn kein Nachweis für die Probe erbracht werden kann.
Fehlerhafte Beendigungen, OOM-Kills und deren Gründe bleiben in `error` verfügbar. Derselbe
Messwert speist CLI, Console (**Not ready**) und Topologie.

Nach einem Neustart des lokalen Docker-Daemons werden beibehaltene `always`-/`unless-stopped`-Container,
die mit Code `255` beendet wurden, automatisch wiederhergestellt, wenn ein Geschwister-Container innerhalb
von zwei Minuten neu gestartet wurde; ein neu geladenes Checkout-Gateway prüft zudem seine eingehängten
Verzeichnisbäume und Lua-Bytes gegen Ersatz-Worker (verwenden Sie `omnitron stack revalidate --checkout-restart`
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

Nach dem erneuten Einlesen der Konfiguration eines Projekts löst der Start des
gestoppten oder fehlgeschlagenen Stacks die aktuelle Infrastrukturdeklaration
erneut auf. Der lokale Manager und der empfangende Node wenden diesen Plan über
denselben Provisioning-Pfad an. Ein vorhandener Observer wird weiterverwendet;
seine erste Deklaration ist kein dauerhafter Cache. Das Starten eines bereits
laufenden Stacks bleibt idempotent und spielt keine Konfigurationsänderungen aus.

Geänderte Angaben für Image, Umgebung, Mount, Befehl oder nativen Health Check
durchlaufen den normalen Spezifikationsabgleich. Nur betroffene Container werden
neu erstellt; unveränderte Services behalten ihre nativen Identitäten. Benannte
Volumes bleiben bestehen. Wenn das Datenbank- oder Bucket-Setup geändert wird,
wird das vorherige Bereitschaftsergebnis verworfen, selbst wenn die
Container-Spezifikation unverändert ist, und das erforderliche Setup muss
erneut erfolgreich abgeschlossen werden. Der Austausch eines Containers kann den
betroffenen Service unterbrechen: Planen Sie diese Unterbrechung ein und prüfen
Sie die Daten- und Schemakompatibilität, bevor Sie eine geänderte Deklaration
anwenden.

Der vollständige Kandidat wird aufgelöst, bevor die vorherige Definition ersetzt
wird. Frühere Health-Durchläufe, nativer Abgleich und Endpoint-Bereinigung
laufen zuerst vollständig aus. Gleichzeitiges Provisioning, Stoppen,
Aktualisierung der Eigentümerschaft oder Backend-Übergabe können einen
konfligierenden Vorgang für denselben Stack nicht stillschweigend bestätigen.
Ein fehlgeschlagener Wiederholungsversuch behält den Observer und den
akzeptierten Zielzustand zur Diagnose und für weitere Versuche bei. Eine
ungültige Auflösung lässt die vorherige Definition unverändert.

Das Entfernen einer Deklaration gibt ihren Observer frei; der zugehörige
Container und seine Daten werden dadurch **nicht** gelöscht. Ein explizites
Entfernen erfordert weiterhin den regulären, geprüften Stopp-Pfad für die
Ressourcen im Besitz des Stacks. Die reine Aktualisierung der
Monitoring-Eigentümerschaft bleibt ebenfalls getrennt: Sie kann die
Spezifikation eines beibehaltenen Containers nicht ändern.

Führen Sie nach dem Build `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
im Verzeichnis `apps/omnitron` aus, um den nativen Neuabgleich, idempotente
Wiederholungsversuche und das geprüfte Stoppen/Starten mit einem
beibehaltenen Volume-Sentinel zu testen. Das Fixture verwendet zwei isolierte
Container aus dem gecachten Image `alpine:3.24`, veröffentlicht keine Ports und
entfernt nach der Prüfung nur die eigenen Container und das temporäre Volume.

### Ein gestoppter Container startet wieder {#a-container-you-stopped-comes-back}

Das ist der Fall, auf den Betreiber zuerst stoßen – und man verwechselt ihn
leicht mit etwas anderem. **Ein deklarierter Service, der nicht läuft, wird
innerhalb eines Ticks wieder gestartet** – bis zu 30 Sekunden nachdem Sie ihn
gestoppt haben, wirkt `docker stop` rückgängig gemacht. Der Daemon protokolliert
`Service not running — auto-restarting`.

Das sollten Sie wissen, bevor Sie versuchen, einen Ausfall an der Infrastruktur
zu reproduzieren: `docker stop sample-dev-redis` hält nur bis zum nächsten
Abgleich-Tick an, statt den Service dauerhaft unten zu halten. Die eigene
`RestartCount`-Angabe des Containers bleibt auf `0` – Docker hat ihn nicht neu
gestartet –, während sich `StartedAt` ändert. Daran unterscheiden Sie dieses
Verhalten von einer Docker-Neustartrichtlinie. Um einen Service angehalten zu
lassen, stoppen Sie ihn über `omnitron infra down` (das ist eine deklarierte
Absicht und keine Abweichung, die der Reconciler korrigiert), oder betreiben
Sie einen Wegwerf-Container, den der Daemon nicht verwaltet.

### Wann die Versuche eingestellt werden {#when-it-stops-trying}

Ein fehlgeschlagener Neustart geht in ein exponentielles Backoff über: 30
Sekunden, jeweils verdoppelt bis zu einer Obergrenze von 15 Minuten. Die
Wiederherstellung eines laufenden Containers im Zustand **unhealthy** verwendet
dieselbe Verzögerung und zählt jeden Neuerstellungsversuch, einschließlich
einer erfolgreichen Erstellung, deren neuer Container noch nicht gesund ist.
`starting`, ein unbekannter Gesundheitszustand und ein erfolgreicher
Erstellungsaufruf belegen keine Wiederherstellung. Ein laufender Container, der
als `healthy` beobachtet wird (oder keinen nativen Probe-Befehl deklariert),
ohne fehlgeschlagenes Pflicht-Setup, setzt die Verzögerung zurück. Das Backoff
bleibt im Diagnoseprotokoll des Daemons sichtbar.

Die Wiederherstellung eines Containers im Zustand **unhealthy** erfordert alle
folgenden Bedingungen:

- Unterschiedliche abgeschlossene, fehlgeschlagene Docker-Probes für dieselbe
  vollständige Container-ID und denselben `StartedAt`-Wert; das erneute Lesen
  eines einzelnen zwischengespeicherten Ergebnisses zählt nicht als weiterer
  Fehlschlag.
- Mindestens 60 Sekunden seit der ersten gültigen Beobachtung dieser
  fehlerhaften Instanz, mit einem neuen Fehlschlag zum oder nach dem Ablauf der
  Frist.
- Eine letzte Probe, die nicht älter als 60 Sekunden ist und weder in der
  Zukunft noch vor dem aktuellen Container-Start liegt. Fehlende oder ungültige
  native Nachweise lassen den Container stehen und protokollieren, warum die
  Wiederherstellung wartet.
- Eine abgelaufene Wiederholungsverzögerung sowie eine frische native Prüfung
  unmittelbar vor dem Entfernen. Ein wiederhergestellter, neu gestarteter oder
  ersetzter Container bricht diese Entscheidung ab.

Der Docker-eigene Zustand `restarting` wird seiner nativen Neustartrichtlinie
überlassen. Die automatische Wiederherstellung nach Gesundheitsprüfungen und das
reguläre Provisioning verwenden dieselbe Sperre für Änderungen pro Container,
und beide laufen vollständig aus, bevor die Monitoring-Eigentümerschaft
übergeben wird. Nur die exakte native ID mit passenden
Omnitron-Zuweisungslabels darf entfernt werden. Die Befehlsausgabe der Probe
wird aus `healthCheck` ausgeschlossen; die Metadaten enthalten ausschließlich
Abschlusszeitpunkt und Exit-Code, sodass über dieses Diagnosefeld keine
Befehlsausgabe austreten kann.

Eine Backend-Übergabe übernimmt die nativen Fehlernachweise und
Wiederholungsverzögerungen. Der Import eines älteren Snapshots startet ein neues
Bestätigungsfenster: Historische Abfragezähler können keine getrennten
Fehlschläge belegen. Ein Rollback auf ein älteres Backend stellt die
Wiederherstellungsrichtlinie dieser Version wieder her; die neueren
Sicherheitsgarantien bleiben dabei nicht erhalten.

Um die echten Probe-Zeitstempel und die verstrichene Schonfrist von Docker zu
überprüfen, führen Sie nach dem Build
`node test/runtime/native-health-recovery.mjs dist` im Verzeichnis
`apps/omnitron` aus. Der Test verwendet ein gecachtes Image `alpine:3.24` in
einem einzelnen Wegwerf-Container mit 0,25 CPU, 32 MiB Arbeitsspeicher sowie
ohne Netzwerk, Ports oder Volumes. Er beobachtet tatsächliche Fehlschläge und
die Wiederherstellung mindestens 60 Sekunden lang und entfernt anschließend nur
seinen eigenen Container.

## Phantom-Endpoint-Bereinigung {#phantom-endpoint-janitor}

Apps, die abstürzen oder entfernt werden, hinterlassen veraltete
Umgebungsinjektionen im Zustandsspeicher. Der Phantom-Janitor räumt diese auf:

- Endpoints, auf die nur noch entfernte Apps verweisen → als Phantom markiert.
- Phantom-Endpoints, die älter als das Aufbewahrungsfenster sind, werden aus
  dem Zustandsspeicher entfernt.
- Zugrunde liegende Docker-Container werden nur entfernt, wenn dies explizit
  angefordert wird (Betreiber möchten Daten möglicherweise aufbewahren).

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
Secret-Speicher des Daemons (`omnitron secret set X ...`). Secrets werden
**zur Injektionszeit** aufgelöst – niemals auf die Festplatte geschrieben.

## Health Checks pro Service {#health-checks-per-service}

Ein Health Check ist ein einzelnes diskriminiertes `{ type, target }`-Paar,
kein Satz verschachtelter Probe-Blöcke:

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

Vier Probe-Typen – `http`, `tcp`, `command` und `jsonrpc` (für
JSON-RPC-2.0-Daemons und RPC-Nodes). Das Infrastruktur-Gate nutzt diese, um zu
entscheiden, wann das Start-Gate für abhängige Apps freigegeben wird.

### Begrenzte JSON-RPC-Probes und private Probe-Konten {#bounded-jsonrpc-probes}

JSON-RPC-Health-Checks behalten ihren bestehenden `CMD-SHELL`-Befehl und
`containerSpecHash` bei, sofern Sie nicht explizit `boundedProbe: true`
aktivieren (ein explizites `docker.healthCheck` hat stets Vorrang). Das
Umschalten von `boundedProbe` ändert den unveränderlichen Docker-Health-Check
und erfordert in beiden Richtungen einen geprüften Containeraustausch
(`--infrastructure preserve` lehnt Abweichungen der Spezifikation ab):

- **Budgetierte Timeouts und sichere `curl`-Flags:** Erfordert einen äußeren
  Docker-Wert `timeout >= 2ms` (Standard `'10s'`). Omnitron budgetiert die
  gesamte Übertragungszeit auf 80 % des Docker-Timeouts und das
  Verbindungs-Timeout auf die Hälfte davon bis maximal `2s` (min. `1ms`; z. B.
  `10s` → `2s` Verbindungsaufbau, `8s` `--max-time`) und führt
  `curl -q -sf --globoff --noproxy '*'` aus (deaktiviert `.curlrc`, Proxys und
  URL-Globbing). Ohne `requireResult` ersetzt es die äußere Shell durch
  `exec curl ... --output /dev/null`.
- **Strikte JSON-RPC-2.0-Validierung (`requireResult: true`):** Erfordert
  `boundedProbe: true`, `curl` 8.4+ und `jq` im Container. Begrenzt die
  Antwortgröße auf `--max-filesize 65536` (64 KiB) und prüft den curl-Exit-Code
  `0`, HTTP `200` sowie ein einzelnes JSON-RPC-2.0-Objekt (`jsonrpc == "2.0"`,
  `id == "health"`, kein Feld `error`, `has("result")`, `.result != null` –
  `false` und `0` sind gültig – und endliche Zahlen). Fehlt `jq`, schlägt die
  Probe fehl; Antwortkörper und Parserfehler werden verworfen, damit keine
  Probe-Ausgabe austreten kann.
- **Striktes Streaming-Profil (`resultProfile: 'strict-v1'`):** Optionale
  Härtung, die `boundedProbe: true`, `requireResult: true`, ein äußeres
  Docker-`timeout >= 1s`, ein POSIX-`/bin/sh`, `curl` 8.4+, `jq` 1.7+
  (`--stream`), GNU-coreutils-`timeout` (Prozessgruppen-Signalisierung ohne
  `--foreground`) und einen Container-Init erfordert, der beendete
  Kindprozesse abräumt. `curl` erhält 70 % des Docker-Timeouts
  (`--max-filesize 65536`), ein unabhängiger
  `LC_ALL=C timeout --signal=KILL`-Watchdog bei 80 % beendet die gesamte
  Prozessgruppe (einschließlich eines hängenden `jq`-Parsers), und
  `jq -ne --stream` lehnt doppelte Envelope-Felder auf oberster Ebene
  (einschließlich maskierter Schreibweisen und disjunkter Objektwerte),
  Verschachtelungstiefen `> 64` sowie nicht-endliche oder NaN-Zahlen ab, bevor
  `jq` sie zusammenfassen kann. Wenn `resultProfile` weggelassen wird, bleiben
  bestehende generierte Befehle Byte für Byte unverändert.
- **Über den Vault bereitgestellte Probe-Zugangsdaten (`probeNetrcFile` / `probeNetrcAuth` / `internalProbeAuth`):**
  Stellen Sie Zugangsdaten über
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest)
  bereit oder rotieren Sie sie; dieser Befehl schreibt
  `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` in einem
  `0700`-Verzeichnis). Mounten Sie das **übergeordnete Verzeichnis** schreibgeschützt
  (`readonly: true`, niemals als direkte Datei-Bindung, da diese bei atomaren
  Rotationen den alten Inode festhält) in `docker.volumes`, setzen Sie
  anschließend `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"` sowie `boundedProbe: true` und lassen Sie
  das Inline-Feld `auth` weg. Bei isolierten Servicegruppen erzwingt die
  Stack-Überschreibung `internalProbeAuth: 'basic' | 'digest'` automatisch
  `boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'`
  sowie ein dediziertes, schreibgeschütztes `probe-netrc`-Volume unter
  `/run/probe/health.netrc` (befüllt aus dem fixierten lokalen
  `health.netrc`-Inode nach der Container-Erstellung, ohne Zugangsdaten in
  Digests oder Receipts zu schreiben; Inline-`jsonrpc.auth` ist verboten).
  Cookie-authentifizierte Daemons erfordern einen benutzerdefinierten
  `command`- oder `docker.healthCheck`-Eintrag.

## API-Gateway-Integration {#api-gateway-integration}

Wenn `gateway` konfiguriert ist (Preset oder benutzerdefiniert), erzeugt
Omnitron eine OpenResty-Konfiguration aus Ihrem `configDir` und automatisch
generierten Upstream-Maps (gerendert von `gateway-render.ts` und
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

Das bedeutet, dass Ihr App-Prozess den Port wechseln kann, ohne dass die vom
Betreiber geschriebene nginx-Konfiguration geändert werden muss – die generierte
Upstream-Map zeigt stets auf die aktuelle Adresse. Setzen Sie
`GATEWAY_UPSTREAM_TRANSPORT=unix`, wenn Sie an lokale Unix-Domain-Sockets
weiterleiten; Omnitron öffnet bedingte TCP-Firewallregeln auf dem Host nur
dann, wenn TCP-Upstreams sie erfordern.

## Host-verwalteter öffentlicher Ingress {#host-owned-public-ingress}

Für mandantenfähige produktive Linux-Hosts verwaltet `OmnitronInfra` einen
einzelnen öffentlichen OpenResty-Container unabhängig von Anwendungs-Stacks und
Daemon-Neustarts. Er trägt eigene `omnitron.host-ingress.*`-Labels und lässt
`omnitron.managed` sowie Projekt- und Stack-Labels bewusst weg, damit
Stack-Abbauten und ein reguläres `infra down` ihn niemals auswählen. Zustand und
private, unveränderliche Zertifikat-Snapshots liegen in
`~/.omnitron/host-ingress` (mit restriktiven Berechtigungen sichern); die
Veröffentlichung nutzt `--pull never` gegen ein per `@sha256:...`-Digest
fixiertes Image, ein Linux-`flock`-Lock sowie begrenzte Container-Limits (`1`
Worker, `1` CPU, `256 MiB` RAM, `64` PIDs, `64 MiB` tmpfs).

Konfigurieren Sie den Host einmalig (die Einstellungen sind nach der
Konfiguration unveränderlich; der Control-Listener bindet sich ausschließlich an
`127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` definiert `image` (`openresty/openresty@sha256:...`), `httpPort`,
`httpsPort`, `controlPort`, `certificateRoot` und `proxyPolicy`
(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }`
oder `{ "mode": "direct", "trustedCidrs": [] }`). Unbekannte HTTP-Hosts und
unbekanntes TLS-SNI werden abgelehnt.

Anwendungen veröffentlichen Routen über Compare-and-Swap-Generationen, die über
das vollständige Eigentümer-Tupel `(project, stack, app)` geschlüsselt sind
(`expectedGeneration: null` nur bei der ersten Veröffentlichung; Upstreams sind
auf das Literal `127.0.0.1` oder `::1` beschränkt; `maxBodyBytes` ist
standardmäßig auf `16 MiB` gesetzt, mit Grenzen von `1–128 MiB`):

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron --json infra ingress status` | Schreibgeschützter Status: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Schreibgeschützte Zulassungsprüfung (Eigentümerschaft, reservierte Ports, Schema, Übereinstimmung von Zertifikats-SAN und Schlüssel; meldet `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Unveränderliches Staging und echtes `nginx -t`, ohne `current` zu verändern (`nativeConfigValidated: true`, gibt `ownerRevision` zurück) |
| `omnitron --json infra ingress apply <manifest>` | Atomare Symlink-Veröffentlichung und Loopback-Bestätigung der Generation (unterstützt `preparedOwnerRevision` sowie initiales Legacy-`takeover`) |
| `omnitron --json infra ingress remove <manifest>` | Entfernt einen Eigentümer `(project, stack, app)` und lässt andere Mandanten unberührt |
| `omnitron --json infra ingress restore <manifest>` | Setzt einen Eigentümer abgesichert durch `expectedGeneration` und `expectedOwnerRevision` auf `fromGeneration` zurück, ohne andere Mandanten zu beeinträchtigen |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Macht die initiale Legacy-Origin-Übergabe der Sequenz 1 rückgängig, bevor ein zweiter Mandant beitritt |
| `omnitron --json infra ingress recover` | Schließt ein unterbrochenes Veröffentlichungs- oder Takeover-Journal nach einem Absturz ab oder rollt es zurück |

Um einen einzelnen Mandanten während eines Deployments in den Wartungsmodus zu
versetzen, ohne andere Mandanten zu beeinträchtigen, behalten Sie dessen
Domains, TLS und `reservedPorts` bei und ersetzen seine Locations durch
`[{ "path": "/", "deny": 503 }]` (liefert `503`, `Retry-After: 60`,
`Cache-Control: no-store`). Für die initiale Migration von einem
anwendungseigenen Host-Network-Origin übergeben Sie beim ersten
`validate`/`apply` einen `takeover`-Deskriptor (`containerId`, `containerName`,
`expectedLabels` und eine auf das Leaf-DER fixierte `certificateSha256`-Prüfung);
`stack start --infrastructure preserve --dry-run` erfasst den verifizierten
Vorgänger unter `retainedIngress`. Ein vollständiges `stack stop` kann das
ursprüngliche Projekt nun fertig entfernen, nachdem seine Routen zurückgezogen
wurden, indem es die spätere aktive Generation, den aktiven Host-Proxy und die
Identität des stillgelegten Vorgängers prüft und gleichzeitig eine automatische
Neuerstellung während eines unvollständigen Stopps blockiert. Siehe
[HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-INGRESS.md).

## Storage-Wurzelverzeichnisse und Batch-Reservierungen {#storage-roots-and-batch-reservations}

Lang laufende Jobs, die lokale Volumes oder MinIO-Objektspeicher vergrößern,
können Kapazitäten über Controller-verwaltete SQLite-Reservierungen
koordinieren, statt um freien Speicherplatz zu konkurrieren. Speichern Sie die
instanzlokalen Dateisystem-Identitäten (`device` + `inode`) für VM-Images,
Backing-Speicher und Scratch-Verzeichnisse mit
`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)`
(Initialwerte lassen sich über `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` und `OMNITRON_STORAGE_SCRATCH_ROOT` vorgeben; sie
werden unter `SavedDaemonConfig.storageRoots` persistiert und niemals in
RPC-Daemon-Einstellungen offengelegt). Auf einem verwalteten Master-Daemon mit
konfigurierten virtuellen Storage-Wurzelverzeichnissen aktivieren dieselben
Wurzelverzeichnisse außerdem den
[Reserveschutz für Controller-Metriken](./observability.md#metric-persistence-and-confirmation).

Drei öffentliche Subpfade stellen die gemeinsamen Hilfsfunktionen für Zulassung,
Budgetierung und die Anbindung vertrauenswürdiger Worker bereit:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `readStorageHeadroom`,
  `storageTopology`, `storageSuccessor`, `StorageJournalFullError`, sowie die
  Typen `StorageHeadroom`, `StoragePeak`, `StoragePeakHeadroom`,
  `StorageDeclineGuard`, `StorageDeclineGuardRequest`, `StorageDeclineRelease`,
  `StorageUnapprovedDecline`, `StorageDeclineOptions`, `StorageRecoveryOptions`,
  `StorageJobKey`, `StorageRecovery`, `StorageObligation`) — reserviert
  Spitzenwachstum über gemeinsam genutzte Geräte, Mount-spezifische Limits und
  VM-/Backing-/Scratch-Wurzelverzeichnisse (unter Berücksichtigung von
  `2x`-Wachstum auf `minio-data`), übermittelt jeden Batch gegen eine aktuelle
  Beobachtung (`OmnitronInfra.observeStorage`, `storageStatus`,
  `guardStorageDecline`, `reserveStorage`, `submitStorage`, `settleStorage`) und
  bewahrt offene Tickets über Controller-Neustarts hinweg auf. Übergeben Sie
  `observedSettlement: true` in `StorageBatch`, um exakte tiefe
  Ticket-Gleichheit (`isDeepStrictEqual`) bei `submitStorage`/`settleStorage`,
  eine vollständige erneute Prüfung **jeder** aktiven Sperre vor der Übergabe
  (mit Fehlerabbruch, falls sich eine Sperre während der laufenden
  Beobachtung geändert hat) sowie eine frische Beobachtung nach dem
  Schreibvorgang (`settleStorage({ ticket, outcome, snapshot })`) passend zum
  aktuellen Eigentümer und zur aktuellen Topologie zu erzwingen, bevor Kapazität
  freigegeben wird (lässt ein Legacy-Controller `observedSettlement: true` im
  zurückgegebenen Lease weg, bricht `runStorageBatch` die nicht übermittelte
  Reservierung ab und gibt `{ state: 'reconcile', batch }` zurück, statt auf
  einen ungeschützten Schreibvorgang zurückzufallen). Rufen Sie
  `readStorageHeadroom(authority, policy, observation)` auf (optional mit einem
  4. Argument `peak: StoragePeak`), um die passive, eigentümergeprüfte
  Basis-Reserve (`StorageHeadroom`) oder die kombinierte Reserve für die
  geplante Spitze (`StoragePeakHeadroom`, einschließlich `requiredBytes`,
  `deficitBytes` und `fitsPeak`) mit exakt demselben Pool-Budgetmodell wie bei
  der Zulassung zu berechnen, ohne das Inventar zu aktualisieren oder Platz zu
  reservieren (`storageStatus({ ...scope, headroom: snapshotId })` bindet
  `StorageStatus.headroom` an den vom Eigentümer vorgehaltenen Snapshot und die
  aktuelle Sperren-Basislinie). Nutzen Sie `storageTopology(snapshot)` und
  `storageSuccessor(previous, successor)`, um Topologieschlüssel zu inspizieren
  und neuere Ausführungsepochen über Instanzwechsel hinweg zu validieren.
  Versionierte Batches senden 64-stellige Hex-Werte `jobVersion` und
  `withdrawalDigest` an `reserveStorage` (wobei `snapshot.readyDecline === true`
  erforderlich ist, wenn `withdrawalDigest` gesetzt ist) und verifizieren
  `outstandingVersionDigest`, `withdrawalDigest` und `outstandingTopology`
  sowohl nach `reserveStorage` als auch nach `submitStorage` über
  `storageStatus`, bevor sie beanspruchen/ausführen oder abrechnen; ist
  `withdrawalDigest` gesetzt, behalten Kapazitätsablehnungen (`paused_capacity`,
  einschließlich `insufficient` / `expired`), ein fehlendes
  `observedSettlement: true` im zurückgegebenen Lease oder der Ablauf des
  Tickets vor der Übergabe die Reservierung bei und geben
  `{ state: 'reconcile', batch }` zurück, bis `declineReady` den Rückzug
  bestätigt und die Revision fortschreibt. Vor der Vorbereitung eines
  Runtime-Neustarts, vor einem Rollback-Hold oder einer Backend-Übergabe ruft
  `OmnitronDaemon` `StorageAdmission.assertDrained()` auf und lehnt die
  Übergabe ab, solange eine Storage-Sperre oder ein aktiver Ablehnungsschutz
  noch nicht abgerechnet ist. Nach einer verlorenen Antwort gleichen Sie den
  Zustand über `OmnitronInfra.storageStatus` ab, bevor Sie erneut abrechnen
  oder übermitteln.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`, `RuntimeCopyRefused`) — berechnet die
  Reserve pro Dateisystem (1/64 der Kapazität, begrenzt auf 1–8 GiB) sowie den
  MinIO-Schreibpuffer (1 % Untergrenze zuzüglich 1 GiB für Teile unbekannter
  Größe oder `2x` für Teile bekannter Größe) und exportiert `RuntimeCopyRefused`
  (`kind: 'runtime-copy-refused'`), das von `omnitron --json backend install`
  ausgegeben wird, wenn Reserveprüfungen vor dem Erstellen einer Kopie
  ablehnen. In der Console lesen **Container → Speicherplatz prüfen** und
  `omnitron doctor --volumes-only` dieselben Spannen.
- **`@omnitron-dev/omnitron/storage-bootstrap`** (`startStorageBootstrap`,
  `StorageBootstrapOptions<Approval>`, `StorageExecutor<Approval>`) — startet
  einen **neuen**, dedizierten installierten `BootstrapProcess` als
  Einzelinstanz innerhalb des vertrauenswürdigen Eigentümerprozesses und bindet
  einen Single-Claim-`StorageExecutor` an die installierte Titan-Instanz an,
  ohne einem bestehenden Worker beizutreten oder Executoren aus Worker-Exporten
  oder der Konfiguration zu ermitteln. Validiert ein striktes Optionsobjekt mit
  9 Schlüsseln (`bootstrapPath` als ursprünglicher aktiver Einstiegspunkt,
  `processName`, optional `definitionName`, wenn ein Release-Alias von
  `defineSystem().name` abweicht, exakter `root`-Konstruktor, live verifizierter
  `InstalledRuntimeContext` mit `entry.mode === 'bootstrap'`,
  Single-Claim-`executor`, ein `approval` ungleich `null`/`undefined`, optional
  `recoveryId` sowie eine `current()`-Liveness-/Lease-Prüfung, die an jeder
  Startgrenze aufgerufen wird). Lehnt Standby, `requestOnly`,
  `activation: 'after-ready'`, `portOffset`, `bundledModulePath`,
  Multi-Instanz-Pools oder einen fehlenden `afterCreate`-Hook ab. Führt
  `executor.prepareAttachment(app, root, approval, recoveryId)` vor
  `afterCreate(app, ModuleClass)` aus, ruft in `finally` immer `cancel()` auf
  und wartet bei `{ staged: true }` auf `attached`, hält den Executor nur bei
  bestätigtem `attached === true` offen und garantiert einen idempotenten,
  einmalig schließenden Abbau bei Ablehnung, Fehler oder `shutdown()`.

### Vertrauenswürdige Speicherjobs und begrenztes lokales Journal {#trusted-storage-jobs}

Für vertrauenswürdige Scheduler, die Worker-Abstürze ohne doppelte Ausführung
oder vorzeitige Freigabe reservierter Kapazität überstehen müssen, kombinieren Sie
`openStorageJournal` mit `bindStorageJob` (siehe
[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/docs/storage-jobs.md)):

- **Policy-Pinning (`StorageJobPolicy`) & Abdeckungs-Preflight (`doctor --storage-job`)**:
  Fixiert `project`, `stack`, `job`, `expectedOwner`, bis zu `32` eindeutige
  `(service, role)`-Ziele (`role` in `'postgres-data' | 'postgres-wal' |
  'minio-data'`, 64-stellige hexadezimale `containerId`, `startedAt`, absoluter
  `mount`, positiver `maxBytes`-Wert) sowie optional `maxScratchBytes`. Jeder
  `'postgres-data'`-Pin erfordert einen passenden `'postgres-wal'`-Pin für
  denselben `service` (und umgekehrt). Führen Sie
  `omnitron --json doctor --storage-job <policy.json>` aus (`<= 128 KiB`, im
  Besitz des Aufrufers, keine Links oder Gruppen-/Welt-Schreibrechte; schließt
  `--compare-volumes` gegenseitig aus), um die Policy-Abdeckung gegen einen
  einzigen `OmnitronInfra.observeStorage()`-Aufruf zu prüfen, ohne Speicherplatz
  zu reservieren oder Schreibvorgänge auszulösen (`data.jobCoverage` mit
  1-basierten Ziel-Ordinalzahlen, `'scratch'`, `writeVerified: false` und dem
  Befund `infra.storage-job` bei unvollständiger Abdeckung).
- **Runtime- und Dateisystem-Invarianten (`openStorageJournal`)**: Lädt
  `node:sqlite` verzögert (lazy) und setzt **POSIX + `node:sqlite` mit
  `enableDefensive` und `StatementSync.prototype.iterate`** voraus (getestete
  Basisversion: **Node.js 24.13.0**). Der Journal-Pfad muss ein symlinkfreier
  kanonischer Pfad innerhalb eines `0700`-Verzeichnisses im Besitz von
  `process.getuid()` sein, mit einer `0600`-Datei mit genau einem Link
  (`umask 077` empfohlen) und einem stabilen `integrityKey` mit 32 Byte, der
  außerhalb von SQLite gespeichert wird (wird bei `close()` genullt). Übergeben
  Sie `create: true` **einmalig** während des Provisionings und lassen Sie es
  bei regulären Starts weg. Alle Metadaten und Slot-Einträge werden auf eine
  feste Breite aufgefüllt und mit HMAC-SHA256 versiegelt, sodass abschließende
  Aktualisierungen die Datenbank bei voller Kapazität niemals vergrößern und
  keine Klartext-Geschäfts-IDs, Owner, Mounts oder Hashes auf der Festplatte
  erscheinen.
- **Begrenzte Kapazität (`StorageJournalFullError`)**: `maxEntries` beträgt
  standardmäßig `1024` Lebenszeit-IDs (einschließlich abgeschlossener und
  zurückgerollter Einträge). `store.capacity()` meldet `{ limit, used, remaining, maxDatabaseBytes,
  settlementReserveBytes, quotaBytes }` — bei `maxEntries = 1024` beträgt
  `maxDatabaseBytes` `8.25 MiB` (`(maxEntries + 32) * 8192`),
  `settlementReserveBytes` `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`) und
  `quotaBytes` `25.75 MiB`. Eine Erschöpfung des ID-Budgets oder des
  Dateisystemkontingents wirft `StorageJournalFullError`
  (`code: 'STORAGE_JOURNAL_FULL'`, `reason: 'limit' | 'storage'`).
- **Ausführung, Rücknahme und abgesicherte Wiederherstellung (fenced recovery)**:
  Rufen Sie `store.approve(approval)` nur für eine noch unbekannte, autorisierte
  Operation auf, persistieren Sie den zurückgegebenen `StorageJobKey` und führen
  Sie `jobs.run(key.id)` aus. `run(id)` verwendet `observedSettlement: true`,
  prüft vor der Ausführung den aktuellen Owner, die persistierte Job-Version, den
  Rücknahmenachweis und die Speichertopologie und gibt bei jedem unklaren Ausgang
  `{ state: 'reconcile', batch }` zurück. Öffnen Sie das Journal nach einem
  Neustart erneut ohne `create: true`, prüfen Sie
  `store.matchesApproval(reconstructed, savedKey)` und rufen Sie
  `jobs.reconcile(savedKey.id)` auf — `reconcile` reserviert, übermittelt oder
  führt niemals neue Arbeit aus und ruft niemals `approve()` auf.
  - **`StorageApproval.evidence` & schreibgeschützte Verpflichtungs-/Claim-Abfrage**:
    Fügen Sie optional `evidence: { proofSha256, review }` (beide als
    64-stellige kleingeschriebene Hex-SHA-256-Werte) hinzu, um Genehmigungen an
    das Schema `'storage-job/2'` zu binden (`+192` reservierte Slot-Bytes, muss
    in `matchesApproval` exakt übereinstimmen; ältere Genehmigungen verbleiben
    auf `'storage-job/1'`). Verwenden Sie `store.readObligation(id, authority)`
    (`authority`: `storageStatus` + `observeStorage`), um eine ungelöste, mit
    Nachweis versehene `StorageObligation` (einschließlich abgelaufener, aber
    noch offener Reservierungen) einzusehen, ohne Vorgänge auszustellen, zu
    beanspruchen, zu übermitteln oder abzuschließen, sowie `store.readClaim(key,
    approval)` für einen lokalen `{ deadlineMs, dispatched }`-Snapshot, selbst
    nachdem der Owner das Ticket geschlossen hat (Ablauf löscht niemals einen
    Claim, und keiner der beiden Werte beweist einen Commit in der Anwendung).
  - **Ablehnungs-Guards vor der Genehmigung (`OmnitronInfra.guardStorageDecline` & `TrustedJournal.declineUnapproved`):**
    Wenn ein Kandidat abgelehnt wird, bevor `approve()` festgeschrieben ist,
    erwerben Sie über `guardStorageDecline` einen dauerhaften
    Namespace-Ausschluss (`StorageDeclineGuard`, gebunden an `attemptId`,
    `guardId`, `owner`, `revision`, `versionDigest`, `topology` und
    `guardBinding` (SHA-256)), der `reserve`, `submit`, `declineReady` und die
    Owner-Übergabe blockiert, bis er mit
    `result: 'declined-unapproved' | 'approval-won'` und `receiptDigest`
    freigegeben (oder unter `recovery: { successor, fenceDigest }` zurückgeholt)
    wird. Im lokalen Journal zeichnen `store.unapprovedKey(input)`,
    `store.declineUnapproved(input)` (schreibt das finale
    `'storage-job/declined-unapproved/1'` in denselben Journal-Slot, um atomar
    gegen `approve()` zu konkurrieren) und `store.readUnapprovedDecline(input)`
    Ablehnungen vor der Genehmigung auch bei verlorenen Antworten auf und
    bestätigen sie.
  - **`store.declineReady(options: StorageDeclineOptions)`**: Überführt einen
    nicht beanspruchten `'ready'`-Eintrag atomar in `'withdrawn'`
    (`StorageJobEntry['state']`), prüft
    `storageStatus({ ...scope, declineId })`
    (`declineCheck: { id, released, sampledAfterMs }`), erfordert, dass das
    `measuredAt` der Rücknahmebeobachtung strikt größer als `sampledAfterMs`
    (Owner-Uhr) ist, bindet jeden vorherigen `approval-won`-Guard über
    `release?: Readonly<StorageDeclineRelease>`, übermittelt
    `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })`
    und gibt `true` erst zurück, nachdem bestätigt wurde, dass der Controller
    `declined` bei `revision + 1` ohne Anwendungsbeleg aufgezeichnet hat
    (`StorageJobJournal.withdrawalDigest?` liefert den Nachweis-Digest). Eine
    fehlende Bestätigung hält die Verpflichtung offen.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**:
    Notfall-Einzelversuchsabschluss für einen nachweislich festgeschriebenen,
    abgelaufenen, übermittelten und versionierten Job nach einem unerwarteten
    Owner-Verlust unter einer strikt neueren `successor`-Ausführungsfreigabe
    (höhere Epoche und identischer Root-Policy-Digest). Erfordert
    `readFence(key)`, das eine `StorageRecovery` zurückgibt
    (`outcome: 'committed'`, `successor`, 64-stelliger hexadezimaler
    `fenceDigest`), zwei frische Beobachtungen nach Ablauf des Tickets unter
    `successor` sowie eine unveränderte Speichertopologie, und zeichnet eine
    dauerhafte `minimumEpoch`-Untergrenze im Ledger auf.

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

Bei der Migration eines Stacks weg von älterer, hosteigener Infrastruktur
(`postgres`, `minio`, `nominatim`) läuft `OmnitronRetainedBindings`
(`omnitron retained-bindings`) über den lokalen Unix-Socket als explizites
Custodian-Protokoll mit bilateraler Ed25519 + X25519 ECDH-ES/A256GCM-Versiegelung:

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron retained-bindings identity` | Die öffentliche Schlüsselidentität des Custodians für die bilaterale Versiegelung ausgeben |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Ein geprüftes Legacy-Binding-Ticket anhand seines exakten Deklarations-Digests genehmigen |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Eine genehmigte Binding-Kapsel versiegeln oder auf eine neue Ausgabedatei anwenden |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Ein zuvor genehmigtes Binding-Ticket widerrufen |

## CLI-Oberfläche {#cli-surface}

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron infra up` | Die gesamte Infrastruktur bereitstellen |
| `omnitron infra down` | Eigene Standalone-Container anhand ihrer beobachteten Docker-IDs stoppen und entfernen. Ihre Volumes bleiben erhalten. Das ältere Flag `--volumes` gibt einen Fehler zurück. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Lokales Host-Inventar oder die beobachteten Container und die Einrichtung des ausgewählten Stacks |
| `omnitron infra logs [service] [-f] [-n N]` | Container-Logs fortlaufend anzeigen |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Die PostgreSQL-Shell des lokalen Stacks öffnen oder SQL einmalig ausführen. Der Befehl gibt den Exit-Status des Clients zurück. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Die Redis-Shell des lokalen Stacks öffnen oder einen Redis-Befehl in der ausgewählten Datenbank ausführen. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Migrationen für einen registrierten Stack prüfen, ausführen oder inspizieren (einschließlich vorbereiteter lokaler Release-Migrationen mit `--release --ledger`) oder eigenständige Workspace-Migrationsskripte in Abhängigkeitsreihenfolge ausführen. Siehe [Datenbankmigrationen](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Eigene Standalone-Container neu erstellen und ihre vorhandenen Volumes wiederverwenden. |

Wenn mehrere Stacks auf einem Host denselben Dienst haben, wählen Sie den besitzenden Stack explizit aus. Die CLI gleicht die Projekt- und Stack-Labels ab und öffnet den inspizierten Container anhand seiner ID. Fehlt die zugeordnete Anwendungsdatenbank, endet der Befehl mit einem Fehler. Öffnen Sie für einen Remote-Stack ein Terminal auf dessen Node und führen Sie den Befehl dort aus.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Vollständige Referenz: [CLI / Infrastruktur](./cli.md#infrastructure).

## Fehlerbilder {#failure-modes}

| Symptom | Ursache | Behebung |
| ------- | ------- | -------- |
| App hängt bei „waiting for infrastructure“ | Kritischer Dienst nicht gesund (unhealthy) oder Timeout | Mit `omnitron infra status` prüfen; `startupTimeout` erhöhen |
| `omnitron infra up` meldet eine Port-Kollision | Zwei Stacks konkurrieren um denselben Port | `portOffsets` in den Stack-Einstellungen verwenden |
| Reconciler erstellt einen Container wiederholt neu | Image geändert, aber Cache veraltet | `docker pull` oder `omnitron infra reset` |
| Phantom-Env-Variablen in der App | Alte Dienstdeklaration nicht bereinigt | Der Phantom-Janitor erledigt das automatisch; nach dem Aufbewahrungsfenster erneut ausführen |
| Health-Check ist erfolgreich, aber die App kann sich nicht verbinden | Netzwerk-Firewall / falsches Docker-Netzwerk | Prüfen, ob der Container im richtigen Netzwerk liegt; `omnitron infra logs <service>` kontrollieren |

## Anti-Patterns {#anti-patterns}

- **`DATABASE_URL` fest im Anwendungscode hinterlegen.** Der gesamte Zweck
  dieses Subsystems besteht darin, sie zu injizieren. Lesen Sie
  `process.env.DATABASE_URL`.
- **`critical: true` bei unverzichtbaren Diensten weglassen.** Ohne diese
  Einstellung startet die App, bevor die Datenbank bereit ist, und stürzt hart
  ab. Der Standardwert ist `true`; belassen Sie ihn dabei.
- **Eine `redis`-Instanz ohne DB-Offsets zwischen Entwicklung und Staging
  teilen.** Keyspaces kollidieren. Verwenden Sie `portOffsets` und
  `redisDbOffset`.
- **Einen Container-Reset zum Leeren einer Datenbank verwenden.** Ein Reset
  behält benannte Volumes bei. Nutzen Sie das geprüfte Wartungsverfahren der
  Datenbank selbst, um ihren Inhalt zu ändern.
- **Secrets als Literale in Env-Vorlagen einbetten.** Verwenden Sie die
  Vorlage `${secret:X}`; der Daemon entschlüsselt sie zum Zeitpunkt der
  Injektion.
- **Manuell Compose-Dateien für Docker anlegen, statt den Resolver zu nutzen.**
  Abweichungen von `omnitron.config.ts` führen zu Thrashing im Reconciler.

## Bereitschaftsprüfung vor dem Provisioning {#readiness-before-provisioning}

Verwenden Sie `omnitron stack diagnose <project> <stack>` oder
**Stacks → Diagnose**, bevor Sie eine Umgebung starten. Dabei handelt es sich
um eine Beobachtung und nicht um einen Probelauf (Dry-Run) von
Anwendungs-Hooks. Der lokale Infrastrukturplan wird mit demselben Resolver wie
beim Provisioning aufgelöst, ohne Ports zu reservieren oder einen neuen Owner
zu registrieren.

Automatisch abgeleitete Datenbank- und Bucket-Anforderungen bleiben auch bei
expliziten Port- oder Zugangsdaten-Überschreibungen erhalten. Bei
widersprüchlichen Deklarationen für denselben Container wird der Plan
abgelehnt, anstatt stillschweigend die Spezifikation der ersten Anwendung zu
wählen. Ein ungültiges Dienst-Preset lässt die Auflösung fehlschlagen, anstatt
auf einen anderen Legacy-Plan zurückzufallen. Siehe [Bereitschaftsberichte in der Console](./console.md#stacks)
für den Prüfumfang und [CLI-Exit-Codes](./cli.md#stack-management) für die
Automatisierung.

## Siehe auch {#see-also}

- [Konfiguration](./configuration.md) — hier befindet sich `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Dienst-Referenz](./services-reference.md) — Methoden von `OmnitronInfra`
- [Architektur](./architecture.md#infrastructure-subsystem) — Einordnung in das Gesamtsystem
