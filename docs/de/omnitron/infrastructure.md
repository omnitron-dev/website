---
sidebar_position: 8
id: "de/omnitron/infrastructure"
slug: "/de/docs/omnitron/infrastructure"
title: "Infrastruktur"
description: "Deklarative Bereitstellung von Postgres / Redis / S3 / benutzerdefinierten Containern."
locale: "de"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "fec84a35bf44ed9e"
---

# Infrastruktur {#infrastructure}

Omnitron behandelt Infrastruktur als **deklarative Abhängigkeiten
Ihrer Apps**. Eine App deklariert, was sie benötigt (eine Postgres-Datenbank,
eine Redis-Instanz, einen benutzerdefinierten Blockchain-Daemon oder beliebige andere Services). Der
zuständige Stack stellt fehlende Services bereit, löst Verbindungsparameter auf und
injiziert sie beim App-Start. Eine Node-Zuweisung oder ein extern verwalteter Stack verwendet
explizite Verbindungseinstellungen, ohne eine weitere Kopie dieser Services bereitzustellen.

Nutzen Sie den [Topologie-Arbeitsbereich](./topology.md), um Platzierungen und Bindings zu prüfen.
Node-übergreifende Reparatur, ressourcenbewusste Platzierung und Datenwiederherstellung folgen dem
[Control-Plane-Design](./resilient-control-plane.md); die reine Bereitstellung eines Containers
implementiert diese Garantien nicht.

Verifiziert gegen `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — Orchestrator-Service
- `service-resolver.ts` — wählt den richtigen Provider pro Stack aus
- `container-runtime.ts` — Docker-Provider
- `stack-infra-manager.ts` — Lebenszyklus pro Stack
- `server-registry.ts` — Bare-Metal-Verbindungsregistry
- `config-normalizer.ts` — Schemavalidierung
- `host-ingress.service.ts` — Lebenszyklus des gemeinsamen Host-Ingress
- `host-ingress-config.ts` — Konfiguration des Host-Gateways
- `infrastructure-gate.ts` — Bereitschaftsbarriere (blockiert den App-Start, bis Abhängigkeiten gesund sind)
- `phantom-endpoint-janitor.ts` — tote Auflösungen bereinigen
- `presets/` — integrierte Presets (postgres, redis, minio, openresty, tor)
- `runtime/` — Provider-Runtime-Verträge
- `types.ts` — öffentliche Typen
:::

## Zwei Deklarationsebenen {#two-layers-of-declaration}

| Ebene | Was Sie deklarieren | Wo |
| ----- | ------------------- | -- |
| **Ökosystem** | Welche Services für das gesamte Projekt existieren | `omnitron.config.ts` → `infrastructure: { ... }` |
| **App** | Was diese konkrete App benötigt | `config/default.json` → `omnitron: { ... }` |

Die Ökosystem-Ebene besagt: „Wir betreiben Postgres auf Port 5432 mit diesen
Datenbanken“; die App-Ebene besagt: „Ich benötige Zugriff auf die Datenbank
`main` mit diesen Umgebungsvariablen“. Der Resolver verbindet beides
miteinander.

## Infrastruktur-Zuständigkeit {#infrastructure-ownership}

Die Erkennung von Abhängigkeiten beantwortet, was eine Anwendung benötigt. Sie erteilt nicht jedem
Node die Erlaubnis, diese Abhängigkeit bereitzustellen oder ihre Migrationen auszuführen. Das Feld
`infrastructureOwnership` eines Stacks deklariert diese Verantwortung:

| Modus | Verantwortung |
| ----- | ------------- |
| `stack` (Standard) | Der Stack führt erkannte Anforderungen mit Infrastrukturdeklarationen zusammen, stellt Services bereit und ist für deren Migrationen zuständig |
| `controller` | Eine generierte lokale Node-Zuweisung startet Anwendungen mit vom Controller gelieferten Verbindungseinstellungen; ihr `managedOrigin` identifiziert das Quellprojekt bzw. den Quell-Stack |
| `external` | Der Stack startet Anwendungen gegen explizit konfigurierte bestehende Services; ein externer Betreiber ist für Bereitstellung und Migrationen zuständig |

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

Der Controller bleibt für die Infrastruktur des Quell-Stacks verantwortlich. Ein Neustart
seiner Node-Zuweisung darf Anwendungsanforderungen nicht als neue
`sample/deployed`-Container neu interpretieren, keine Standard-Datenbank- oder Redis-Endpunkte einsetzen
und keine Migrationen erneut ausführen. Die generierte Zuweisung behält die aufgelöste
Anwendungskonfiguration und ihr explizites Quell-Binding bei. Dies steuert die Bereitstellungs- und
Migrationsphasen von Omnitron; anwendungseigene Start-Hooks folgen weiterhin der eigenen
Konfiguration der Anwendung und müssen dieselbe Zuständigkeitsrichtlinie beachten.

Modi ohne eigene Zuständigkeit gelten nur für lokale Anwendungszuweisungen, nicht für den
Remote- oder Cluster-Stack des Controllers. Sie lehnen Infrastrukturdeklarationen auf Stack-Ebene
und `serviceOverrides` ab und ignorieren Ökosystem-Standardwerte anderer Stacks;
stellen Sie Anwendungsverbindungen explizit bereit. Ein zuständiger
Stack kann weiterhin dienstspezifische externe Overrides verwenden, wenn nur einzelne Abhängigkeiten
extern sind. Zuständigkeitsdiagnosen unterscheiden diese Fälle von einem nicht verfügbaren
Docker-Daemon. Die externe Bereitschaft bleibt **unbekannt**, bis Endpunkt-Erreichbarkeit,
Zugangsdaten und Schema durch geeignete Prüfungen verifiziert sind; das Überspringen der
Bereitstellung ist kein Nachweis dafür, dass eine Datenbank bereit ist.

Eine Aktualisierung der Zuständigkeit kann veraltete prozessinterne Monitore freigeben, wenn ein
Stack die Zuständigkeit abgibt. Dabei werden weder Container gestoppt oder entfernt noch Volumes
verändert oder Migrationen ausgeführt. Eine ältere Zuweisung mit `managedOrigin`, aber ohne
expliziten Zuständigkeitsmodus schlägt sicherheitshalber fehl (Fail-Closed), bis sie migriert wurde.
Eine ältere ungebundene generierte Konfiguration lässt sich nicht anhand ihres Namens identifizieren;
sie benötigt ein geprüftes Quell-Binding und eine kompatible Runtime. Der neue
Generator korrigiert laufende Nodes nicht rückwirkend.

Ein Wartungsstopp mit `--keep-infrastructure` behält außerdem eine dauerhafte
Erhaltungsrichtlinie bei. Der geprüfte Start mit erhaltener Infrastruktur überprüft bestehende
native Ressourcen erneut, ohne sie bereitzustellen oder Setup und Migrationen erneut auszuführen.
Normale Starts und der Autostart können diese Richtlinie nicht umgehen. Folgen Sie der
[Prüfung beim Start mit erhaltener Infrastruktur](./cli.md#restart-with-preserved-infrastructure),
wenn Sie das beibehaltene Release wieder aufnehmen; wählen Sie einen separat geprüften
Abgleich (Reconciliation) nur dann, wenn diese Änderungen beabsichtigt sind.

## Bereitschaft umfasst das erforderliche Service-Setup {#readiness-includes-required-service-setup}

Ein laufender Container, eine erfolgreiche native Health-Probe und ein abgeschlossenes
Service-Setup sind drei getrennte Sachverhalte. Omnitron behält alle drei bei. Ein Preset mit
`postProvision` muss erfolgreich abgeschlossen werden, bevor die Infrastruktur als bereit gilt.
Die Erstellung von PostgreSQL-Datenbanken und erforderlichen Erweiterungen sowie die Erstellung von
MinIO-Buckets mit deaktiviertem anonymen Zugriff sind erforderliches Setup. Ein Teilerfolg erlaubt
dem Stack nicht, sich als bereit zu melden; die Diagnose identifiziert die fehlgeschlagene Deklaration.

Nutzen Sie `omnitron infra status --stack <project>/<stack>` oder `omnitron stack status
<project> <stack>`, um den Setup-Status und die Begründung anzuzeigen. Die Console zeigt dieselben
Nachweise unter „Container“ und in der Stack-Infrastruktur an. Die Docker-Health-Spalte zeigt weiterhin
das Ergebnis der nativen Probe; dort kann `healthy` neben einem fehlgeschlagenen Setup stehen.
`pending` bedeutet, dass das Setup noch nicht abgeschlossen ist, `ready` bestätigt den Abschluss für
die beobachtete Container-Generation, und `failed` enthält die Begründung. Eine fehlende
Setup-Beobachtung gilt als **nicht verifiziert**; ein älterer Daemon oder eine rein native Auflistung
kann den Erfolg des Setups nicht nachweisen. Wenn der lokale Daemon nicht verfügbar ist, kennzeichnet
ein nicht eingegrenztes `infra status` rein native Daten entsprechend.

Ohne `--stack` deckt das Inventar diesen Rechner ab. Mit `--stack example/dev` löst der Controller
das öffentliche Projekt und den Stack auf und wählt dann lokale Container anhand ihrer registrierten
Zuständigkeitslabels aus. Bei einem Remote- oder Cluster-Stack kommt die Antwort von dessen Nodes.
Ein Node, der null Services meldet, wird getrennt von einem Node ausgewiesen, der sein Inventar
nicht gemeldet hat. Eine unvollständige Node-Abdeckung liefert einen Exit-Code ungleich null zurück
und behält die Zeilen antwortender Nodes bei. Kann der Controller den angeforderten Stack nicht
auflösen, meldet der Befehl den Fehler.

Ein fehlgeschlagenes Setup wird mit begrenztem Backoff erneut versucht, solange die native Health
dies zulässt. Ein ansonsten gesunder Container wird dabei nicht neu gestartet. Eine neue
Container-Identität, ein neuer Neustartzeitpunkt oder geänderte Setup-Deklarationen machen die vorherige
Bestätigung ungültig. Eine Backend-Übergabe behält Beobachtungen bei; natives Polling kann ein
fehlgeschlagenes Setup nicht überschreiben. Ein älteres Backend erzwingt diese neuen Setup-Diagnosen
nach einem Rollback nicht.

Benutzerdefinierte Preset-Hooks müssen idempotent sein und bei jedem Fehlschlag eines erforderlichen
Schritts einen Fehler werfen. PostgreSQL-Erweiterungen müssen im ausgewählten Image vorhanden sein.
Wiederholungsversuche des MinIO-Setups stellen `anonymous=none` auch für einen Bucket wieder her, der
durch eine ältere Konfiguration erstellt wurde. Setup-Fehler nutzen Titan-Diagnosen und schwärzen
bekannte Service-Zugangsdaten, bevor der Text gekürzt wird. Ein Ergebnis zur
Infrastrukturbereitschaft bestätigt weder Anwendungsschema-Migrationen noch externe Services oder die
End-to-End-Gesundheit der Anwendung; dafür gibt es separate Prüfungen.

Die native Regressionsprüfung `node test/runtime/preset-readiness.mjs dist` (aus
`apps/omnitron` nach dem Build) erfordert zwischengespeicherte PostgreSQL- und MinIO-Preset-Images.
Sie erstellt ausschließlich private Container ohne Netzwerk und ohne veröffentlichte Ports, mit begrenzter
CPU und begrenztem Speicher sowie speicherbasierten Daten, und entfernt genau diese Container anschließend.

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
  Preset-Registry erweitert dies zu einem vollständigen `IServiceRequirement`.
- **Vollständige Anforderung** — direktes `IServiceRequirement`-Objekt für
  benutzerdefinierte Services.

### Integrierte Presets {#built-in-presets}

| Preset | Typ | Standard-Ports | Hinweise |
| ------ | --- | -------------- | -------- |
| `postgres` | Datenbank | `5432` | Konfigurierbare Erweiterungen, Datenbanken, Version |
| `redis` | Cache | `6379` | Konfigurierbare maxmemory-Richtlinie |
| `minio` | Speicher | `9000` (API), `9001` (Console) | Buckets, Kontingent, öffentlich/privat |
| `openresty` | Gateway | `8080` | Bindet `configDir` ein, Lua per Hot-Reload aktualisierbar |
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

Funktioniert aus Gründen der Abwärtskompatibilität weiterhin, die einheitliche
`services: { ... }`-Map ist jedoch künftig die kanonische Form.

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

### Boolesche Kurzformen {#shorthand-booleans}

| Deklaration | Auswirkung |
| ----------- | ---------- |
| `"database": true` | Erstellt automatisch eine Datenbank für diese App im gemeinsamen Postgres; injiziert `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Dialekt-Hinweis (die Preset-Architektur unterstützt Alternativen; derzeit wird nur `postgres` integriert ausgeliefert) |
| `"redis": true` | Weist automatisch einen Redis-DB-Index im gemeinsamen Redis-Container zu; injiziert `REDIS_URL` |
| `"s3": true` | Standard-Bucket im gemeinsamen MinIO (gebaut aus dem mitgelieferten MinIO-Dockerfile, sofern nicht über `image` / `docker.image` festgelegt) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Benannter Bucket mit Kontingent |

`database.dedicated` und `redis.dedicated` existieren aus Gründen zukünftiger Kompatibilität auf
der TypeScript-Schnittstelle, werden vom Resolver jedoch **nicht gelesen** — jede App in einem
Stack teilt sich einen PostgreSQL-Container (getrennte Datenbanken) und einen Redis-Container
(getrennte DB-Indizes). Verwenden Sie einen separaten Stack oder einen expliziten
`serviceOverrides.external`-Host, wenn eine App einen isolierten Server benötigt.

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

### Vorlagen für Umgebungsvariablen {#env-variable-templating}

Die `env`-Werte unterstützen drei Platzhalter:

| Platzhalter | Wird aufgelöst zu |
| ----------- | ----------------- |
| `${host}` | Vom Provisioner aufgelöster Hostname / IP-Adresse |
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

Die App erhält beim Start die wörtlichen Werte `SEARCH_URL=http://localhost:9200` und
`SEARCH_API_KEY=<decrypted value>`.

### Netzwerkmodi {#network-modes}

Mit `networkMode` lässt sich eine einzelne Deklaration je nach Umgebung unterschiedlich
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
Resolver wählt die passende Variante aus. Wenn ein Stack-Override `networkMode` für einen Service
umschaltet, der bereits einen Standardwert für `networkMode` deklariert, ist eine deklarierte
Variante für den aktiven Provisioner (`docker` oder `bareMetal`) erforderlich, und jedes Befehls-
oder Vorlagenfeld im Basisblock (`command`/`entrypoint` für Docker;
`unitTemplate`/`configTemplate`/`installCommand` für Bare-Metal) muss explizit von der Variante
oder dem Override angegeben werden, anstatt stillschweigend den Befehl des ursprünglichen Netzwerks
zu erben.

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
bis jeder Service mit `critical: true` gesund ist. Nicht kritische
Services werden nach dem Best-Effort-Prinzip behandelt.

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
  bestehenden Server.
- `docker: { ... }` — überschreibt die Docker-Konfiguration.
- `bareMetal: { ... }` — überschreibt die Bare-Metal-Konfiguration.
- `startupTimeout?: number` — überschreibt die Frist für die Startbereitschaft (ms).
- `critical?: true` — stuft einen optionalen Dienst für diesen Stack als erforderlich hoch; eine App-spezifische Überschreibung (`app/service`) kann ein gemeinsam genutztes `critical: true` nicht abschwächen.
- `internalProbeAuth?: 'basic' | 'digest'` — erzwingt [begrenzte JSON-RPC-Health-Probes](#bounded-jsonrpc-probes) mit einem dedizierten, schreibgeschützten `probe-netrc`-Volume unter `/run/probe/health.netrc` (`boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'`, kein Inline-`jsonrpc.auth`). App-spezifische Überschreibungen können ein gemeinsam genutztes `internalProbeAuth` nicht ändern.
- `disabled: true` — überspringt diesen Dienst für diesen Stack vollständig.

Überschreibungen können über Schlüssel im Format `<appName>/<serviceName>` auch
auf eine einzelne App begrenzt werden:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker-Provider {#docker-provider}

Docker ist die Standardeinstellung für `dev`- / `test`-Stacks. Der Provider führt folgende Schritte aus:

1. Er lädt das Image herunter (falls es nicht lokal vorhanden ist).
2. Er erstellt das Container-Netzwerk, falls es fehlt.
3. Er startet den Container mit den deklarierten Ports / Volumes / Umgebungsvariablen.
4. Er fragt den Docker-Healthcheck ab, bis der Container gesund ist (oder `startupTimeout` abläuft).
5. Er meldet `ContainerState` an den Resolver.

Der Container-Lebenszyklus wird abgeglichen — der Provider prüft regelmäßig,
ob die deklarierten Dienste mit den laufenden Containern übereinstimmen. Container mit
Abweichungen werden neu gestartet; verwaiste Container werden entfernt.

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
und die Container-Umgebungsvariablen unter `environment` (nicht `env`) konfiguriert werden. Ein Feld
`privileged` oder `capabilities` gibt es nicht.

#### Isolierte interne Dienstgruppen {#isolated-internal-service-groups}

Durch Setzen von `docker.network: { name: '<group>', internal: true }` wird ein Dienst
in eine Stack-lokale, isolierte Docker-Bridge namens
`omni-internal-<sha256([project, stack, group])>` mit Eigentümer-Labels
(`omnitron.network-group`, `omnitron.network-id`) aufgenommen. Reguläre Netzwerke und
abgekürzte Docker-Netzwerk-IDs dürfen einer internen Gruppe nicht beitreten und werden abgewiesen.
Interne Dienste erzwingen eine strikte Härtung:

- **Keine unbeaufsichtigten Neustarts oder Rechteerweiterungen:** `restart` hat den Standardwert
  `'no'` und erfordert diesen Wert (der beibehaltene unbeaufsichtigte Neustart bei Exit-Code 255 ist ebenfalls deaktiviert),
  `critical` darf nicht `false` sein, `extraHosts`, `docker.sock`-Mounts, Host-Namespaces
  sowie Rechteerweiterungen sind verboten, und veröffentlichte Listener
  sind ausschließlich an Loopback (`127.0.0.1`) gebunden.
- **Explizite Port-Veröffentlichung (`publishPorts`):** beschränkt Loopback-Listener auf
  eine nicht-leere Liste eindeutiger benannter Ports. Env-Vorlagen von Anwendungen
  (`${port:<name>}`) dürfen nur veröffentlichte Ports referenzieren, Container-Healthchecks
  verwenden weiterhin die internen Container-Ports, und App-spezifische Überschreibungen können eine
  gemeinsam genutzte `publishPorts`-Liste weder kürzen noch erweitern.
- **Bindung privater Volumes im Rootless-Modus:** neue benannte Volumes werden nur auf einer
  lokalen Rootless-Docker-Engine (`name=rootless`) aus leeren `_data`-Verzeichnissen angelegt und
  zeichnen `omnitron.volume-owner`, eine neue UUIDv4 `omnitron.volume-creation` sowie
  einen SHA-256-Nachweis `omnitron.internal-volumes` auf, der nur über
  verifizierte Neuerstellungen von Vorgängern hinweg übernommen wird.
- **Worker-Beobachtung:** Der Controller gibt `managedServiceGroups` an
  Node-Zuweisungen weiter, pinnt Container-, Prozess- und Endpoint-Identitäten vor dem Start,
  setzt überwachte Prozesse in dieser App zwingend auf `critical: true` und stellt
  `RUNTIME_CONTEXT.observeInternalGroup(group)` bereit (gibt `workersReady: true`
  nur zurück, wenn alle Worker und ihr Start-Release als online bestätigt wurden). Siehe
  [Orchestrator — Beobachtung interner Dienste](./orchestrator.md#internal-service-group-observation).

### Ressourcenlimits für Container {#container-resource-limits}

`docker.resources` gilt für Dienst-Container und Docker-Anwendungen über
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
Reservierung ist ein weiches Ziel und keine harte Obergrenze. Ein Wert von null für Speicher oder CPU hebt das
jeweilige Limit auf; er konfiguriert keinen Swap. CPU-Werte müssen endlich, nicht negativ und
exakt in Nano-CPUs darstellbar sein. Eine Shared-Memory-Größe von null wählt den Standardwert
von Docker. Ein gesetztes `docker.shmSize` auf oberster Ebene überschreibt
`docker.resources.shmSize`.

Die Validierung erfolgt vor dem Erstellen von Netzwerken, Volumes oder Containern. Nach der Erstellung
prüft Omnitron die tatsächliche `HostConfig` von Docker, einschließlich etwaiger Überschreibungen des CPU-Kontingents;
ein Label für den Sollzustand allein beweist nicht, dass die Limits durchgesetzt werden. Dieselbe
Beobachtung fließt in den Infrastrukturabgleich und die Handoff-Übernahme ein.

**Bestehende Deployments:** Frühere Versionen konnten Ressourcendeklarationen beibehalten,
ohne sie an Docker weiterzugeben. Der Abgleich meldet solche Container nun als
neu zu erstellen, einschließlich zustandsbehafteter Dienste. Prüfen Sie vor einem Wartungsfenster
den Plan, benannte Volumes, gepinnte Images und die tatsächlichen Limits. Ein Backend-Handoff
muss nicht übereinstimmende Infrastruktur ablehnen, statt sie stillschweigend zu akzeptieren;
geänderte Container-IDs sind bei einer erforderlichen Neuerstellung zu erwarten. Bestehende
benannte Volumes werden weiterverwendet, der Austausch des Containers unterbricht jedoch den Dienst.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Benannte Volumes werden bei Bedarf erstellt und überdauern
Container-Neustarts. Bind-Mounts lesen unverändert von den Host-Pfaden.

## Bare-Metal-Provider {#bare-metal-provider}

Deklarieren Sie für `prod`-Stacks (oder überall dort, wo Sie kein Docker einsetzen möchten)
Hinweise zur Bare-Metal-Bereitstellung. Diese legen fest, wie Omnitron den Dienst
auf dem Zielhost installiert, auffindet und validiert:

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

Für einen externen Host, den Sie nicht selbst verwalten, sollten Sie bevorzugt ein
`serviceOverride` auf Stack-Ebene mit `external: { host, ports }` verwenden (siehe unten) —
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

Hier gibt es keine Service-Discovery-Schicht (keinen `consul`- oder `k8s`-Provider) —
die Bare-Metal-Konfiguration beschreibt die Installation und das Layout auf der Festplatte.
Externe Live-Endpoints werden über `serviceOverrides.external` angebunden.

### Host-Pakete nachverfolgen {#tracking-host-packages}

Deklarieren Sie Host-Abhängigkeiten unter der Bare-Metal-Variante, die sie nutzt. Ein Dienst, der beispielsweise einen systemweiten Tor-Proxy verwendet, kann das stabile Release für die Distribution des Hosts nachverfolgen.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Das optionale HTTPS-Repository wählt seinen Binärkanal `<VERSION_CODENAME>/main`. Konfigurieren Sie es auf dem Node mit einem bereichsbeschränkten `Signed-By`-Schlüssel. Ohne Repository wählt die APT-Richtlinie des Hosts den Kandidaten aus. Eine systemd-Abhängigkeit wie `Requires=tor@default.service` legt lediglich die Startreihenfolge von Diensten fest und enthält keine Paketversionsbeschränkung.

`omnitron infra inspect <project>/<stack>` liest lokale Indizes aus und meldet installierte Versionen sowie Kandidatenversionen, zurückgehaltene Pakete (Holds) und Abweichungen bei Paketquellen. Administratoren können dieselben Nachweise in der Console unter **Stacks → Diagnose → Inspect hosts** einsehen. Bei der Stack-Bereitstellung werden Paketlisten in einem unprivilegierten, privaten APT-Statusverzeichnis mit Rechten `0700` aktualisiert, bevor Versionen aufgelöst werden. Die Vorschau listet alle neuen transitiven Abhängigkeiten auf. Die Bereitstellung prüft die Auswahl erneut und lehnt Entfernungen, Downgrades, Änderungen an anderen installierten Paketen sowie eine veränderte Abhängigkeitsmenge ab. Maintainer-Skripte von Paketen können Dienste neu starten; prüfen Sie daher ein Live-Upgrade im Rahmen eines Wartungsfensters. Paketprüfungen erfolgen bei der Inspektion und bei der Bereitstellung. Richten Sie eine geplante Patch-Wartung auf dem Host ein, wenn Sie Aktualisierungen zwischen Deployments benötigen.

Für Bare-Metal-Dienste, die als verifizierte Archive statt als Distributionspakete ausgeliefert werden, deklarieren Sie `binaryRelease` (`name`, `version`, `executables` sowie architekturspezifisch `archives[arch]` mit `url`, `sha256` und optional `directory`). Die Bereitstellung verifiziert den Archiv-Digest und entpackt ausführbare Dateien mithilfe des Python-3.9+-Prüfprogramms des Hosts unter `/opt/omnitron/binaries/<name>/<version>`.

Das Docker-Preset `tor` besitzt einen eigenen Paketlebenszyklus. Sein Alpine-3.24-Entrypoint löst Tor beim Start aus dem stabilen Zweig auf, auch wenn im Container bereits ein Paket installiert ist. Laufende Prozesse behalten ihre aktuellen Binärdateien bis zu einem Neustart. Prüfen Sie den System-Proxy und das Onion-Gateway unabhängig voneinander.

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
  internalNetwork?: { group: string; id: string };
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` und `omnitron infra ps` geben diese Daten aus.

Der Gesundheitsstatus stammt nur dann aus einer aktuellen Docker-Probe, solange sich der Container im Zustand `running` befindet. Ein gestoppter,
pausierter oder neu startender Container meldet seinen Lebenszyklusstatus sowie `health: none`;
die gespeicherte Docker-Probe eines vorherigen Laufs wird nicht als aktuelles Ergebnis wiederverwendet.
`startedAt` und `healthCheck` (`{ completedAt, exitCode }`) werden auf
`IStackInfraStatus['services'][name]` nur dann befüllt, wenn der Container den Zustand `running` hat,
`exitCode` eine sichere Ganzzahl ist und ein Vergleich mit Nanosekundengenauigkeit
`completedAt >= startedAt` bestätigt — Probes einer früheren Container-Instanz werden
selbst innerhalb derselben Millisekunde verworfen. `healthCheck` liefert Diagnose-Metadaten
für die zuletzt abgeschlossene native Probe (getrennt vom aggregierten Wert `health`; der Wert
kann sich über mehrere Abfragen hinweg wiederholen, solange keine neuere Probe abgeschlossen wurde). Die
Preservation-Zulassung und `doctor` (`infra.health-probe`) erzwingen frische native Probes:
Der aggregierte Docker-Status `healthy` reicht nicht mehr aus, wenn die zuletzt abgeschlossene
Probe für das aktuelle Paar `(containerId, startedAt)` fehlt, veraltet ist (standardmäßig älter als
60 Sekunden oder `interval + timeout`) oder fehlgeschlagen ist (`exitCode !== 0` oder
`failingStreak > 0`). Der Preservation-Preflight meldet `probe-pending`, wenn eine veraltete
oder fehlgeschlagene Probe auf einer ansonsten gesunden, unveränderten Container-Generation vorliegt
(sodass die Abnahme nach dem Start innerhalb ihrer Beobachtungsfrist warten kann), und
blockiert mit `probe-unverified`, wenn kein Nachweis durch eine Probe erbracht werden kann.
Exit-Fehler, OOM-Kills und ihre Ursachen bleiben in `error` verfügbar. Dieselbe
Messung speist CLI, Console (**Not ready**) und Topologie.

Nach einem Neustart des lokalen Docker-Daemons werden beibehaltene `always`-/`unless-stopped`-Container,
die mit Code `255` beendet wurden, automatisch wiederhergestellt, sofern ein Geschwister-Container
innerhalb von zwei Minuten neu gestartet wurde. Ein neu geladenes Checkout-Gateway prüft seine
eingehängten Verzeichnisbäume und Lua-Bytes gegen Ersatz-Worker (verwenden Sie `omnitron stack revalidate --checkout-restart`
oder `xec update revalidate`, um ältere Backends zu überbrücken).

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
denselben Bereitstellungspfad an. Ein vorhandener Observer wird
wiederverwendet; seine erste Deklaration ist kein dauerhafter Cache. Das Starten
eines bereits laufenden Stacks bleibt idempotent und spielt keine
Konfigurationsänderungen aus.

Ein geändertes Image, Environment, Mount, Command oder ein geänderter nativer
Health-Check durchläuft den normalen Abgleich der Spezifikation. Nur betroffene
Container werden neu erstellt; unveränderte Services behalten ihre nativen
Identitäten. Benannte Volumes bleiben erhalten. Eine Änderung an der Datenbank-
oder Bucket-Einrichtung macht das vorherige Readiness-Ergebnis ungültig, selbst
wenn die Containerspezifikation unverändert ist, und die erforderliche
Einrichtung muss erneut erfolgreich durchlaufen. Der Austausch eines Containers
kann den betroffenen Service unterbrechen: Planen Sie diese Unterbrechung ein
und prüfen Sie die Daten- und Schemakompatibilität, bevor Sie eine geänderte
Deklaration anwenden.

Der vollständige Kandidat wird aufgelöst, bevor die vorherige Definition
ersetzt wird. Frühere Health-Sweeps, native Abgleichläufe und
Endpoint-Bereinigungen laufen zuerst vollständig aus. Gleichzeitige
Bereitstellungen, Stoppvorgänge, Aktualisierungen der Eigentümerschaft oder
Backend-Übergaben können keinen widersprüchlichen Vorgang für denselben Stack
stillschweigend bestätigen. Ein fehlgeschlagener Wiederholungsversuch behält
den Observer und den akzeptierten Sollzustand zur Diagnose und für weitere
Versuche bei. Eine ungültige Auflösung lässt die vorherige Definition
unverändert.

Das Entfernen einer Deklaration gibt ihren Observer frei; es löscht **nicht**
diesen Container oder dessen Daten. Eine explizite Entfernung erfordert
weiterhin den üblichen geprüften Stopppfad für die Ressourcen, die dem Stack
gehören. Eine reine Aktualisierung der Monitoring-Eigentümerschaft bleibt
ebenfalls getrennt: Sie kann die Spezifikation eines beibehaltenen Containers
nicht ändern.

Führen Sie nach dem Build
`node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
aus `apps/omnitron` aus, um native Neukonfiguration, idempotente
Wiederholungsversuche und geprüfte Stopp-/Startvorgänge mit einem erhaltenen
Volume-Sentinel zu testen. Das Fixture verwendet zwei isolierte Container aus
dem zwischengespeicherten Image `alpine:3.24`, veröffentlicht keine Ports und
entfernt nach der Prüfung nur seine eigenen Container und das temporäre Volume.

### Ein gestoppter Container kommt zurück {#a-container-you-stopped-comes-back}

Das ist der Pfad, dem Betreiber zuerst begegnen, und er lässt sich leicht mit
etwas anderem verwechseln. **Ein deklarierter Service, der nicht läuft, wird
innerhalb eines Ticks erneut gestartet** — bis zu 30 Sekunden nach dem Stopp
wirkt `docker stop` wie rückgängig gemacht. Der Daemon protokolliert
`Service not running — auto-restarting`.

Das sollten Sie wissen, bevor Sie einen Ausfall gegen die Infrastruktur
reproduzieren: `docker stop sample-dev-redis` hält nur bis zum nächsten
Reconcile-Tick vor und lässt den Service nicht dauerhaft unten. Der eigene
`RestartCount` des Containers bleibt `0` — Docker war es nicht —, während sich
`StartedAt` ändert; daran unterscheiden Sie das Verhalten von einer
Docker-Restart-Policy. Um einen Service dauerhaft anzuhalten, stoppen Sie ihn
über `omnitron infra down` (das ist eine deklarierte Absicht und keine Drift,
die der Reconciler korrigiert), oder betreiben Sie einen Wegwerf-Container, den
der Daemon nicht verwaltet.

### Wann er es aufgibt {#when-it-stops-trying}

Ein fehlgeschlagener Neustart geht in ein exponentielles Backoff über: 30
Sekunden, jeweils verdoppelt bis zu einer Obergrenze von 15 Minuten. Die
Wiederherstellung eines laufenden **unhealthy**-Containers nutzt dieselbe
Verzögerung und zählt jeden Neuerstellungsversuch, einschließlich einer
erfolgreichen Erstellung, deren neuer Container nicht gesund geworden ist.
`starting`, ein unbekannter Health-Status und ein erfolgreicher Create-Aufruf
gelten nicht als Wiederherstellung. Ein laufender Container, der als `healthy`
beobachtet wird (oder keine native Probe deklariert) und keine fehlgeschlagene
erforderliche Einrichtung aufweist, setzt die Verzögerung zurück. Das Backoff
bleibt im Diagnoseprotokoll des Daemons sichtbar.

Die Wiederherstellung bei unhealthy-Status setzt alle folgenden Bedingungen
voraus:

- Unterschiedliche abgeschlossene, fehlgeschlagene Docker-Probes für dieselbe
  vollständige Container-ID und dasselbe `StartedAt`; das erneute Einlesen
  eines zwischengespeicherten Ergebnisses zählt nicht als weiterer Fehler.
- Mindestens 60 Sekunden seit der ersten gültigen Beobachtung dieser
  unhealthy-Instanz, mit einem neuen Fehler zum oder nach Ablauf dieser Frist.
- Eine letzte Probe, die nicht älter als 60 Sekunden ist und weder in der
  Zukunft noch vor dem aktuellen Containerstart datiert ist. Fehlende oder
  ungültige native Nachweise lassen den Container unangetastet und
  protokollieren, warum die Wiederherstellung wartet.
- Eine abgelaufene Wiederholungsverzögerung und eine frische native Inspektion
  unmittelbar vor dem Entfernen. Ein erholter, neu gestarteter oder ersetzter
  Container hebt diese Entscheidung auf.

Dockers eigener Zustand `restarting` wird der nativen Restart-Policy überlassen.
Automatische Health-Wiederherstellung und normale Bereitstellung verwenden
dasselbe containerbezogene Mutations-Lock, und beide laufen vollständig aus,
bevor die Monitoring-Eigentümerschaft übergeben wird. Nur die exakte native ID
mit passenden Omnitron-Zuweisungslabels darf entfernt werden. Die Befehlsausgabe
der Probe ist von `healthCheck` ausgeschlossen; die Metadaten enthalten nur
Abschlusszeitpunkt und Exit-Code, sodass über dieses Diagnosefeld keine
Befehlsausgabe austreten kann.

Bei einer Backend-Übergabe bleiben native Fehlernachweise und
Wiederholungsverzögerungen erhalten. Der Import eines älteren Snapshots startet
ein neues Bestätigungsfenster: historische Abfragezähler können keine
unterschiedlichen Fehler belegen. Ein Rollback auf ein älteres Backend stellt
die Wiederherstellungsrichtlinie dieser Version wieder her; die neueren
Sicherheitsgarantien bleiben dabei nicht erhalten.

Um Dockers echte Probe-Zeitstempel und die verstrichene Schonfrist zu prüfen,
führen Sie nach dem Build `node test/runtime/native-health-recovery.mjs dist`
aus `apps/omnitron` aus. Der Test nutzt ein zwischengespeichertes Image
`alpine:3.24` in einem einzelnen Einweg-Container mit 0,25 CPU, 32 MiB
Arbeitsspeicher und ohne Netzwerk, Ports oder Volumes. Er beobachtet
tatsächliche Fehler und die Wiederherstellung mindestens 60 Sekunden lang und
entfernt anschließend nur seinen eigenen Container.

## Bereinigung verwaister Endpoints (Phantom-Janitor) {#phantom-endpoint-janitor}

Abgestürzte oder entfernte Apps hinterlassen veraltete
Umgebungsvariablen-Injektionen im State-Store. Der Phantom-Janitor räumt diese
auf:

- Endpoints, die nur noch von entfernten Apps referenziert werden → werden als
  Phantom markiert.
- Phantom-Endpoints, die älter als das Aufbewahrungsfenster sind, werden aus dem
  State-Store entfernt.
- Zugrunde liegende Docker-Container werden nur entfernt, wenn dies ausdrücklich
  angefordert wird (Betreiber möchten die Daten unter Umständen behalten).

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

Der String vor `:` ist der logische Name für Templates; `{ secret: 'X' }`
verweist auf einen Schlüssel im verschlüsselten Secret-Store des Daemons
(`omnitron secret set X ...`). Secrets werden **zum Injektionszeitpunkt**
aufgelöst — nie auf die Festplatte geschrieben.

## Health-Checks pro Service {#health-checks-per-service}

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
`containerSpecHash` bei, sofern Sie nicht explizit `boundedProbe: true`
aktivieren (ein explizites `docker.healthCheck` hat immer Vorrang). Das
Umschalten von `boundedProbe` ändert den unveränderlichen Docker-Health-Check
und erfordert in beide Richtungen einen geprüften Containeraustausch
(`--infrastructure preserve` weist Spezifikationsunterschiede ab):

- **Budgetierte Timeouts & sichere `curl`-Flags:** Erfordert ein äußeres
  Docker-Timeout (`timeout >= 2ms`, Standard `'10s'`). Omnitron budgetiert die
  gesamte Übertragungszeit auf 80 % des Docker-Timeouts und das
  Verbindungs-Timeout auf die Hälfte davon, höchstens jedoch `2s` (mindestens
  `1ms`; z. B. `10s` → `2s` Connect, `8s` `--max-time`), und führt
  `curl -q -sf --globoff --noproxy '*'` aus (deaktiviert `.curlrc`, Proxys und
  URL-Globbing). Ohne `requireResult` wird die äußere Shell durch
  `exec curl ... --output /dev/null` ersetzt.
- **Strikte JSON-RPC-2.0-Validierung (`requireResult: true`):** Erfordert
  `boundedProbe: true`, `curl` 8.4+ und `jq` im Container. Begrenzt die
  Antwortgröße auf `--max-filesize 65536` (64 KiB) und prüft curl-Exit-Code
  `0`, HTTP `200` sowie ein einzelnes JSON-RPC-2.0-Objekt (`jsonrpc == "2.0"`,
  `id == "health"`, kein `error`-Feld, `has("result")`, `.result != null` —
  `false` und `0` sind gültig — und endliche Zahlen). Fehlt `jq`, schlägt die
  Probe fehl; Antwortkörper und Parse-Fehler werden verworfen, damit keine
  Probe-Ausgabe austreten kann.
- **Striktes Streaming-Profil (`resultProfile: 'strict-v1'`):** Optionale
  Härtung mit den Voraussetzungen `boundedProbe: true`, `requireResult: true`,
  äußeres Docker-Timeout (`timeout >= 1s`), POSIX `/bin/sh`, `curl` 8.4+, `jq`
  1.7+ (`--stream`), GNU-Coreutils-`timeout` (Prozessgruppensignalisierung ohne
  `--foreground`) und ein Container-Init, das beendete Kindprozesse abräumt.
  `curl` erhält 70 % des Docker-Timeouts (`--max-filesize 65536`), ein
  unabhängiger Watchdog mit `LC_ALL=C timeout --signal=KILL` bei 80 % beendet
  die gesamte Prozessgruppe (einschließlich eines hängenden `jq`-Parsers), und
  `jq -ne --stream` weist doppelte Top-Level-Envelope-Felder (einschließlich
  escapeter Schreibweisen und disjunkter Objektwerte), Verschachtelungstiefen
  `> 64` sowie nicht-endliche Zahlen/NaN ab, bevor `jq` sie zusammenfassen kann.
  Wird `resultProfile` weggelassen, bleiben bestehende generierte Befehle
  Byte für Byte unverändert.
- **Aus dem Vault bereitgestellte Probe-Zugangsdaten (`probeNetrcFile` / `probeNetrcAuth` / `internalProbeAuth`):**
  Stellen Sie Zugangsdaten über
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest)
  bereit oder rotieren Sie sie damit; der Befehl schreibt
  `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` in einem
  `0700`-Verzeichnis). Mounten Sie das **übergeordnete Verzeichnis**
  schreibgeschützt (`readonly: true`, niemals ein direkter Datei-Bind-Mount, da
  dieser bei atomaren Rotationen den alten Inode festhält) in `docker.volumes`,
  setzen Sie dann `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true` und lassen Sie
  inline `auth` weg. Bei isolierten Servicegruppen erzwingt das Setzen der
  Stack-Überschreibung `internalProbeAuth: 'basic' | 'digest'` automatisch
  `boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'`
  sowie ein eigenes schreibgeschütztes `probe-netrc`-Volume unter
  `/run/probe/health.netrc` (nach der Containererstellung aus dem fixierten
  lokalen `health.netrc`-Inode befüllt, ohne Zugangsdaten in Digests oder
  Quittungen zu schreiben; inline `jsonrpc.auth` ist verboten). Daemons mit
  Cookie-Authentifizierung erfordern ein eigenes `command` oder
  `docker.healthCheck`.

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

Das bedeutet, Ihr App-Prozess kann den Port wechseln, ohne dass sich die vom
Betreiber gepflegte nginx-Konfiguration ändert — die generierte Upstream-Map
verweist stets auf den aktuellen Zielort. Setzen Sie
`GATEWAY_UPSTREAM_TRANSPORT=unix`, wenn Sie an lokale Unix-Domain-Sockets
weiterleiten; Omnitron öffnet bedingte Host-TCP-Firewallregeln nur dann, wenn
TCP-Upstreams sie erfordern.

## Host-eigener öffentlicher Ingress {#host-owned-public-ingress}

Auf mandantenfähigen Linux-Produktionshosts verwaltet `OmnitronInfra` einen einzelnen öffentlichen
OpenResty-Container unabhängig von Anwendungs-Stacks und Daemon-Neustarts.
Er trägt dedizierte `omnitron.host-ingress.*`-Labels und lässt bewusst
`omnitron.managed` sowie Projekt- und Stack-Labels weg, damit Stack-Abbauten und ein reguläres
`infra down` ihn niemals erfassen. Zustand und private, unveränderliche Zertifikat-Snapshots
liegen unter `~/.omnitron/host-ingress` (mit restriktiven Berechtigungen sichern);
die Veröffentlichung verwendet `--pull never` gegen ein über einen `@sha256:...`-Digest fixiertes Image,
eine Linux-`flock`-Sperre sowie begrenzte Container-Limits (`1` Worker, `1` CPU,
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
TLS-SNI werden abgelehnt.

Anwendungen veröffentlichen Routen über Compare-and-Swap-Generationen mit dem vollständigen
Eigentümer-Tupel `(project, stack, app)` als Schlüssel (`expectedGeneration: null` nur bei
der ersten Veröffentlichung; Upstreams sind auf die literalen Adressen `127.0.0.1` oder
`::1` beschränkt; `maxBodyBytes` hat den Standardwert `16 MiB` im Bereich von `1–128 MiB`):

| Befehl | Wirkung |
| ------ | ------- |
| `omnitron --json infra ingress status` | Schreibgeschützter Status: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Schreibgeschützte Zulassungsprüfung (Eigentümerschaft, reservierte Ports, Schema, Übereinstimmung von Zertifikats-SAN/Schlüssel; meldet `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Unveränderliches Staging + echtes `nginx -t`, ohne `current` zu verändern (`nativeConfigValidated: true`, liefert `ownerRevision` zurück) |
| `omnitron --json infra ingress apply <manifest>` | Atomare Symlink-Veröffentlichung + Loopback-Generationsbestätigung (unterstützt `preparedOwnerRevision` und initiales Legacy-`takeover`) |
| `omnitron --json infra ingress remove <manifest>` | Entfernt einen einzelnen `(project, stack, app)`-Eigentümer und lässt andere Mandanten unberührt |
| `omnitron --json infra ingress restore <manifest>` | Setzt einen einzelnen Eigentümer auf `fromGeneration` zurück, abgesichert durch `expectedGeneration` + `expectedOwnerRevision`, ohne andere Mandanten zu beeinträchtigen |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Macht die initiale Legacy-Origin-Übergabe mit Sequenz 1 rückgängig, bevor ein zweiter Mandant hinzukommt |
| `omnitron --json infra ingress recover` | Schließt ein unterbrochenes Veröffentlichungs- oder Übernahme-Journal nach einem Absturz ab oder setzt es zurück |

Um einen einzelnen Mandanten während eines Deployments in den Wartungsmodus zu versetzen, ohne
andere Mandanten zu stören, behalten Sie dessen Domains, TLS und `reservedPorts` bei
und ersetzen seine Locations durch `[{ "path": "/", "deny": 503 }]` (liefert `503`, `Retry-After: 60`,
`Cache-Control: no-store`). Für die initiale Migration von einem anwendungseigenen Host-Network-Origin
übergeben Sie beim ersten `validate`/`apply` einen `takeover`-Deskriptor (`containerId`, `containerName`,
`expectedLabels` und eine fixierte Leaf-DER-`certificateSha256`-Prüfung);
`stack start --infrastructure preserve --dry-run` verfolgt den verifizierten Vorgänger
unter `retainedIngress`. Ein vollständiges `stack stop` kann das ursprüngliche Projekt nun
vollständig entfernen, nachdem dessen Routen zurückgezogen wurden, indem es die spätere
ausliefernde Generation, den aktiven Host-Proxy und die Identität des ausgemusterten Vorgängers
überprüft und gleichzeitig eine automatische Neuerstellung während eines unvollständigen
Stopps blockiert. Siehe [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-INGRESS.md).

## Storage-Roots und Batch-Reservierungen {#storage-roots-and-batch-reservations}

Langlebige Jobs, die lokale Volumes oder MinIO-Objektspeicher vergrößern, können
Kapazität über Controller-eigene SQLite-Reservierungen koordinieren, statt um freien
Speicherplatz zu konkurrieren. Speichern Sie die instanzlokalen Dateisystem-Identitäten (`device` + `inode`)
für VM-Images, Backing-Storage und Scratch-Verzeichnisse mit
`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)`
(Initialwerte können über `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` und `OMNITRON_STORAGE_SCRATCH_ROOT` vorbelegt werden; sie werden
unter `SavedDaemonConfig.storageRoots` persistiert und niemals in RPC-Daemon-Einstellungen offengelegt).
Auf einem verwalteten Master-Daemon mit konfigurierten virtuellen Storage-Roots aktivieren dieselben
Roots außerdem den [Reserveschutz für Controller-Metriken](./observability.md#metric-persistence-and-confirmation).

Drei öffentliche Unterpfade stellen die gemeinsamen Hilfsfunktionen für Zulassung, Budgetierung und
das Anhängen vertrauenswürdiger Worker bereit:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `readStorageHeadroom`,
  `storageTopology`, `storageSuccessor`, `storageRecoveryDigest`,
  `StorageJournalFullError` sowie die Typen
  `StorageHeadroom`, `StoragePeak`, `StoragePeakHeadroom`,
  `StorageDeclineGuard`, `StorageDeclineGuardRequest`, `StorageDeclineRelease`,
  `StorageUnapprovedDecline`, `StorageDeclineOptions`, `StorageRecoveryOptions`,
  `StorageRecoveryPermit`, `StorageRecoveryReceipt`, `StorageRecoveryGuardRequest`,
  `StorageCommitReceipt`, `StorageCommitReadOptions`,
  `StorageJobKey`, `StorageRecovery`, `StorageObligation`) — reserviert
  Spitzenwachstum über gemeinsame Geräte, Mount-spezifische Limits sowie VM-/Backing-/Scratch-Roots
  (unter Berücksichtigung von `2x`-Wachstum auf `minio-data`), reicht jeden Batch gegen
  eine frische Beobachtung ein (`OmnitronInfra.observeStorage`, `storageStatus`,
  `guardStorageDecline`, `guardStorageRecovery`, `readStorageRecovery`,
  `reserveStorage`, `submitStorage`, `settleStorage`,
  `acknowledgeStorageCommit`)
  und behält offene Tickets über Controller-Neustarts hinweg bei. Übergeben Sie
  `observedSettlement: true` an `StorageBatch`, um exakte tiefe Ticket-Gleichheit
  (`isDeepStrictEqual`) bei `submitStorage`/`settleStorage`, eine vollständige
  erneute Prüfung **jeder** aktiven Sperre vor dem Dispatch (mit Fehler, falls sich eine Sperre
  während der frischen Beobachtung geändert hat) sowie eine frische Beobachtung nach dem Schreiben
  (`settleStorage({ ticket, outcome, snapshot })`) passend zum aktuellen Eigentümer
  und zur aktuellen Topologie vor der Kapazitätsfreigabe zu erzwingen (lässt ein Legacy-Controller
  `observedSettlement: true` im zurückgegebenen Lease weg, storniert `runStorageBatch`
  die nicht eingereichte Reservierung und liefert `{ state: 'reconcile', batch }` zurück,
  statt auf einen ungeschützten Schreibvorgang zurückzufallen). Rufen Sie
  `readStorageHeadroom(authority, policy, observation)` auf (optional mit einem
  4. Argument `peak: StoragePeak`), um passiven, eigentümergeprüften Basis-Headroom
  (`StorageHeadroom`) oder kombinierten geplanten Spitzen-Headroom
  (`StoragePeakHeadroom`, einschließlich `requiredBytes`, `deficitBytes` und
  `fitsPeak`) exakt mit demselben Pool-Budgetmodell wie die Zulassung zu berechnen, ohne
  das Inventar zu aktualisieren oder Speicherplatz zu reservieren (`storageStatus({ ...scope, headroom: snapshotId })`
  bindet `StorageStatus.headroom` an den vom Eigentümer vorgehaltenen Snapshot und die aktuelle
  Sperr-Basislinie). Verwenden Sie `storageTopology(snapshot)` und
  `storageSuccessor(previous, successor)`, um Topologie-Schlüssel zu prüfen und
  neuere Ausführungsepochen über Instanzwechsel hinweg zu validieren. Versionierte Batches senden 64-stellige Hex-Werte für
  `jobVersion` und `withdrawalDigest` an `reserveStorage` (wobei
  `snapshot.readyDecline === true` erforderlich ist, wenn `withdrawalDigest` gesetzt ist) und überprüfen
  `outstandingVersionDigest`, `withdrawalDigest` und `outstandingTopology` über
  `storageStatus` sowohl nach `reserveStorage` als auch nach `submitStorage`, bevor sie
  übernehmen/ausführen oder abrechnen; ist `withdrawalDigest` gesetzt, behalten Kapazitätsablehnungen
  (`paused_capacity` einschließlich `insufficient` / `expired`), ein fehlendes
  `observedSettlement: true` im zurückgegebenen Lease oder ein Ticket-Ablauf vor dem Dispatch
  die Reservierung bei und liefern `{ state: 'reconcile', batch }` zurück, bis
  `declineReady` den Rückzug verifiziert und die Revision erhöht.
  Vor der Runtime-Neustartvorbereitung, einem Rollback-Hold oder einer Backend-Übergabe
  ruft `OmnitronDaemon` `StorageAdmission.assertDrained()` auf und lehnt die Übergabe ab,
  solange noch eine Storage-Sperre, ein aktiver Decline- oder Recovery-Guard oder eine unbestätigte
  `retainCommit`-Abrechnung (`commits.pending`) offen ist. Nach einer verlorenen
  Antwort gleichen Sie den Zustand über `OmnitronInfra.storageStatus` ab, bevor Sie erneut
  abrechnen oder einreichen.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`, `RuntimeCopyRefused`) — berechnet die
  Reserve pro Dateisystem (1/64 der Kapazität, begrenzt auf 1–8 GiB) sowie den MinIO-Schreib-Headroom
  (1-%-Untergrenze plus 1 GiB für Teile unbekannter Größe oder `2x` für Teile bekannter
  Größe) und stellt `RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`) bereit,
  das von `omnitron --json backend install` ausgegeben wird, wenn Reserveprüfungen noch vor
  dem Erstellen einer Kopie ablehnen. In der Console unter **Containers → Check space** sowie in
  `omnitron doctor --volumes-only` werden dieselben Margen ausgelesen.
- **`@omnitron-dev/omnitron/storage-bootstrap`** (`startStorageBootstrap`,
  `StorageBootstrapOptions<Approval>`, `StorageExecutor<Approval>`) — startet einen
  **neuen**, dedizierten, installierten Einzelinstanz-`BootstrapProcess` innerhalb des
  vertrauenswürdigen Eigentümerprozesses und hängt einen Single-Claim-`StorageExecutor` an die
  installierte Titan-Instanz an, ohne einem bestehenden Worker beizutreten oder
  Executors aus Worker-Exports oder der Konfiguration zu ermitteln. Validiert ein striktes Optionsobjekt
  mit 9 Schlüsseln (`bootstrapPath` als ursprünglicher aktiver Einstiegspunkt, `processName`, optionales
  `definitionName`, wenn sich ein Release-Alias von `defineSystem().name` unterscheidet,
  den exakten `root`-Konstruktor, einen live verifizierten `InstalledRuntimeContext` mit
  `entry.mode === 'bootstrap'`, den Single-Claim-`executor`, ein gesetztes `approval` (ungleich null/undefined),
  eine optionale `recoveryId` sowie eine `current()`-Liveness-/Lease-Prüfung, die an jeder
  Startgrenze aufgerufen wird). Lehnt Standby, `requestOnly`, `activation: 'after-ready'`,
  `portOffset`, `bundledModulePath`, Multi-Instanz-Pools sowie einen fehlenden
  `afterCreate`-Hook ab. Führt `executor.prepareAttachment(app, root, approval, recoveryId)`
  vor `afterCreate(app, ModuleClass)` aus, ruft `cancel()` immer
  in `finally` auf und wartet auf `attached`, wenn `{ staged: true }` zurückgegeben wird, hält den Executor
  nur bei bestätigtem `attached === true` offen und garantiert einen idempotenten Teardown
  mit einmaligem Schließen bei Ablehnung, Fehler oder `shutdown()`.

### Vertrauenswürdige Storage-Jobs und begrenztes lokales Journal {#trusted-storage-jobs}

Für vertrauenswürdige Scheduler, die Worker-Abstürze überstehen müssen, ohne
Vorgänge doppelt auszuführen oder reservierte Kapazität vorzeitig freizugeben,
kombinieren Sie `openStorageJournal` mit `bindStorageJob` (siehe
[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/docs/storage-jobs.md)):

- **Policy-Pinning (`StorageJobPolicy`) und Abdeckungs-Preflight (`doctor --storage-job`)**:
  pinnt `project`, `stack`, `job`, `expectedOwner`, bis zu `32` eindeutige
  `(service, role)`-Ziele (`role` aus `'postgres-data' | 'postgres-wal' | 'minio-data'`,
  64-stellige Hex-`containerId`, `startedAt`, absoluter `mount`, positives
  `maxBytes`) sowie optional `maxScratchBytes`. Jedes `'postgres-data'`-Pin
  erfordert ein passendes `'postgres-wal'`-Pin für denselben `service` (und
  umgekehrt). Führen Sie `omnitron --json doctor --storage-job <policy.json>` aus
  (`<= 128 KiB`, im Besitz des Aufrufers, keine Links und keine Schreibrechte
  für Gruppe oder Welt; schließt `--compare-volumes` gegenseitig aus), um die
  Policy-Abdeckung anhand eines einzelnen `OmnitronInfra.observeStorage()`-Aufrufs
  zu prüfen, ohne Speicherplatz zu reservieren oder Schreibvorgänge abzusetzen
  (`data.jobCoverage` mit 1-basierten Ziel-Ordinalzahlen, `'scratch'`,
  `writeVerified: false` und dem Befund `infra.storage-job` bei unvollständiger
  Abdeckung).
- **Runtime- und Dateisystem-Invarianten (`openStorageJournal`)**: lädt
  `node:sqlite` verzögert (lazy) und erfordert **POSIX + `node:sqlite` mit
  `enableDefensive` und `StatementSync.prototype.iterate`** (getestete Baseline:
  **Node.js 24.13.0**). Der Journal-Pfad muss ein Symlink-freier kanonischer Pfad
  in einem `0700`-Verzeichnis im Besitz von `process.getuid()` sein, mit einer
  `0600`-Datei mit nur einem Hardlink (`umask 077` empfohlen) und einem stabilen
  32-Byte-`integrityKey`, der außerhalb von SQLite gespeichert wird (wird bei
  `close()` mit Nullen überschrieben). Übergeben Sie `create: true` **einmalig**
  bei der Bereitstellung und lassen Sie es bei regulären Starts weg. Sämtliche
  Metadaten und Slot-Datensätze sind auf feste Breite aufgefüllt und mit
  HMAC-SHA256 versiegelt, sodass terminale Aktualisierungen die Datenbank an der
  Kapazitätsgrenze niemals vergrößern und keine Geschäfts-IDs, Besitzer, Mounts
  oder Hashes im Klartext auf dem Datenträger erscheinen.
- **Begrenzte Kapazität (`StorageJournalFullError`)**: `maxEntries` hat den
  Standardwert `1024` Lebenszeit-IDs (einschließlich abgewickelter und
  zurückgerollter Einträge). `store.capacity()` meldet
  `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }`
  — bei `maxEntries = 1024` beträgt `maxDatabaseBytes` `8.25 MiB`
  (`(maxEntries + 32) * 8192`), `settlementReserveBytes` `17.5 MiB`
  (`2 * maxDatabaseBytes + 1 MiB`) und `quotaBytes` `25.75 MiB`. Wenn das
  ID-Budget oder das Dateisystem-Kontingent erschöpft ist, wird
  `StorageJournalFullError` ausgelöst (`code: 'STORAGE_JOURNAL_FULL'`,
  `reason: 'limit' | 'storage'`).
- **Ausführung, Rückzug und abgesicherte Wiederherstellung (fenced recovery)**:
  rufen Sie `store.approve(approval)` nur für eine zuvor unbekannte,
  autorisierte Operation auf, persistieren Sie den zurückgegebenen
  `StorageJobKey` und führen Sie `jobs.run(key.id)` aus. `run(id)` verwendet
  `observedSettlement: true`, prüft vor der Ausführung den aktuellen Besitzer,
  die persistierte Job-Version, den Rückzugsnachweis und die Storage-Topologie
  und gibt bei jedem unklaren Ergebnis `{ state: 'reconcile', batch }` zurück.
  Öffnen Sie das Journal nach einem Neustart erneut ohne `create: true`, prüfen
  Sie `store.matchesApproval(reconstructed, savedKey)` und rufen Sie
  `jobs.reconcile(savedKey.id)` auf — `reconcile` reserviert oder übermittelt
  niemals neue Arbeit, führt sie niemals aus und ruft niemals `approve()` auf.
  - **`StorageApproval.evidence` und schreibgeschützte Verpflichtungs-/Claim-Abfrage**:
    hängen Sie optional `evidence: { proofSha256, review }` an (beide als
    64-stelliger Kleinbuchstaben-Hex-SHA-256), um Genehmigungen an das Schema
    `'storage-job/2'` zu binden (`+192` reservierte Slot-Bytes, in
    `matchesApproval` wörtlich erforderlich; Legacy-Genehmigungen bleiben bei
    `'storage-job/1'`). Verwenden Sie `store.readObligation(id, authority)`
    (`authority`: `storageStatus` + `observeStorage`), um eine offene, mit
    Nachweis versehene `StorageObligation` (einschließlich abgelaufener, aber
    noch ausstehender Reservierungen) zu prüfen, ohne etwas auszustellen, zu
    beanspruchen, zu übermitteln oder abzuwickeln, sowie
    `store.readClaim(key, approval)` für einen lokalen
    `{ deadlineMs, dispatched }`-Snapshot, selbst nachdem der Besitzer das
    Ticket geschlossen hat (ein Ablauf löscht einen Claim niemals, und keiner
    der beiden Werte beweist einen Anwendungs-Commit).
  - **Ablehnungssperren vor der Genehmigung (`OmnitronInfra.guardStorageDecline` und `TrustedJournal.declineUnapproved`):**
    Wenn Sie einen Kandidaten ablehnen, bevor `approve()` festgeschrieben ist,
    erwerben Sie über `guardStorageDecline` eine dauerhafte Namespace-Exklusion
    (`StorageDeclineGuard`, gebunden an `attemptId`, `guardId`, `owner`,
    `revision`, `versionDigest`, `topology` und den SHA-256-Wert
    `guardBinding`). Diese blockiert `reserve`, `submit`, `declineReady` und
    die Besitzerübergabe, bis sie mit
    `result: 'declined-unapproved' | 'approval-won'` und `receiptDigest`
    freigegeben (oder unter `recovery: { successor, fenceDigest }` zurückgeholt)
    wird. Im lokalen Journal zeichnen `store.unapprovedKey(input)`,
    `store.declineUnapproved(input)` (schreibt das terminale
    `'storage-job/declined-unapproved/1'` in denselben Journal-Slot, um atomar
    mit `approve()` zu konkurrieren) und `store.readUnapprovedDecline(input)`
    Ablehnungen vor der Genehmigung auch über verlorene Antworten hinweg auf
    und bestätigen sie.
  - **`store.declineReady(options: StorageDeclineOptions)`**: überführt einen
    nicht beanspruchten `'ready'`-Eintrag atomar in `'withdrawn'`
    (`StorageJobEntry['state']`), prüft
    `storageStatus({ ...scope, declineId })`
    (`declineCheck: { id, released, sampledAfterMs }`), erfordert, dass das
    `measuredAt` der Rückzugsbeobachtung strikt größer als `sampledAfterMs` ist
    (Besitzeruhr), bindet eine eventuelle vorherige `approval-won`-Sperre über
    `release?: Readonly<StorageDeclineRelease>`, übermittelt
    `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })`
    und gibt erst dann `true` zurück, wenn bestätigt wurde, dass der Controller
    `declined` bei `revision + 1` ohne Anwendungsbeleg aufgezeichnet hat
    (`StorageJobJournal.withdrawalDigest?` liefert den Nachweis-Digest). Eine
    fehlende Bestätigung hält die Verpflichtung offen.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)` und exklusive Zuweisung von Wiederherstellungssitzungen (`guardStorageRecovery` / `readStorageRecovery`)**:
    Notfall-Einmal-Abwicklung für einen nachweislich committeten, abgelaufenen,
    übermittelten und versionierten Job nach einem unerwarteten Besitzerverlust
    unter einer strikt neueren `successor`-Ausführungsberechtigung (höhere Epoche
    und identischer Root-Policy-Digest). Erfordert, dass `readFence(key)` eine
    `StorageRecovery` zurückgibt (`outcome: 'committed'`, `successor`,
    64-stelliger Hex-`fenceDigest` sowie `permitDigest`, wenn eine
    Wiederherstellungssitzung zugewiesen wurde), zwei frische Beobachtungen
    nach Ticketablauf unter `successor` sowie eine unveränderte
    Storage-Topologie, und schreibt eine dauerhafte `minimumEpoch`-Untergrenze
    in das Ledger. Wenn die empfangende Sitzung während der Wiederherstellung
    erstellt wird, persistieren Sie eine neue UUIDv4 und die vollständige
    `StorageRecoveryPermit` (einschließlich Kleinbuchstaben-SHA-256
    `effectDigest` und `sessionDigest` in voller Präzision), bevor Sie
    `OmnitronInfra.guardStorageRecovery({ action: 'acquire', permit })`
    aufrufen. Bestätigen Sie `state: 'assigned'` und
    `storageRecoveryDigest(permit)` über `readStorageRecovery(permit)`, binden
    Sie `permitDigest` in `readFence(key)` und übergeben Sie `permit` an
    `store.recoverCommitted` (erfordert eine Beobachtung strikt nach
    `recoveryAcquiredMs`). Bestätigen Sie `state: 'settled'`, persistieren Sie
    dies beim Empfänger und geben Sie die Sperre anschließend mit
    `{ action: 'release', permit, recovery, snapshot }` anhand einer frischen
    Beobachtung nach der Abwicklung frei, bis `readStorageRecovery(permit)`
    `state: 'released'` meldet. Solange eine Wiederherstellungssperre aktiv ist,
    bleiben Zulassung, Ablehnungssperren, `declineReady` (`declineCheck` wird
    zurückgehalten) und Besitzerübergabe blockiert, und gleichzeitige
    Wiederherstellungs-Leser bleiben passiv.
  - **Aufbewahrte Commit-Belege (`retainCommit: true`, `store.readCommitted`, `acknowledgeStorageCommit`)**:
    Aktivieren Sie diese Option bei einem **neuen** Journal, indem Sie
    `retainCommit: true` sowohl in `StorageJobPolicy` als auch in
    `openStorageJournal` setzen (ändert das Policy-Siegel und die Job-Version;
    erfordert `snapshot.commitReceipts === true` sowie `StorageApproval.evidence`
    mit `proofSha256` + `review`). Der Controller reserviert 1 von **256**
    gemeinsam genutzten Commit-Slots über laufende aufbewahrte Reservierungen
    (retained holds) und unbestätigte Abwicklungen hinweg (`paused_capacity` mit
    `reason: 'busy'`, `resource: 'commit limit'`, wenn voll, ohne Verdrängung;
    Rollback oder Abbruch gibt den Slot frei, während ein regulärer Commit ihn
    atomar durch den Abwicklungs-Digest ersetzt und `assertDrained()` bis zur
    Bestätigung blockiert). Selbst nachdem ein späterer Batch gestartet ist oder
    nach einem Besitzerabsturz (mit expliziter `successor`-Berechtigung) führt
    `store.readCommitted({ key, approval, authority, successor? })` zwei passive
    `storageStatus`-Prüfungen mit exaktem Schlüssel (ohne die letzte
    Kapazitätsmessung zu verändern) sowie zwei unabhängige
    `readReceipt`-Prüfungen aus und gibt
    `{ key, outcome: 'committed', settledRevision, successor?, proofSha256, review }`
    zurück. Schließen Sie zuerst die lokale Anwendungstransaktion mit einem
    Commit ab und rufen Sie dann `authority.acknowledgeStorageCommit(receipt)`
    seriell auf (wiederholen Sie nach einer verlorenen Antwort nur das letzte
    exakte ACK pro Scope).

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

Wenn Sie einen Stack von älterer, hosteigener Infrastruktur (`postgres`,
`minio`, `nominatim`) migrieren, läuft `OmnitronRetainedBindings`
(`omnitron retained-bindings`) über den lokalen Unix-Socket als explizites
Treuhänderprotokoll (Custodian-Protokoll) mit bilateraler Versiegelung mit
Ed25519 + X25519 ECDH-ES/A256GCM:

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron retained-bindings identity` | Gibt die öffentliche Schlüsselidentität des Treuhänders für die bilaterale Versiegelung aus |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Genehmigt ein geprüftes Legacy-Binding-Ticket anhand seines exakten Deklarations-Digests |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Versiegelt eine genehmigte Binding-Kapsel oder wendet sie auf eine neue Ausgabedatei an |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Widerruft ein zuvor genehmigtes Binding-Ticket |

## CLI-Oberfläche {#cli-surface}

| Befehl | Wirkung |
| ------- | ------ |
| `omnitron infra up` | Stellt die gesamte Infrastruktur bereit |
| `omnitron infra down` | Stoppt und entfernt eigene Standalone-Container anhand ihrer beobachteten Docker-IDs. Ihre Volumes bleiben erhalten. Das Legacy-Flag `--volumes` gibt einen Fehler zurück. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Lokales Host-Inventar oder beobachtete Container und Einrichtung des ausgewählten Stacks |
| `omnitron infra logs [service] [-f] [-n N]` | Zeigt Container-Logs laufend an (Tail) |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Öffnet die PostgreSQL-Shell des lokalen Stacks oder führt einmalig SQL aus. Der Befehl gibt den Exit-Status des Clients zurück. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Öffnet die Redis-Shell des lokalen Stacks oder führt einen Redis-Befehl in der ausgewählten Datenbank aus. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Führt Migrationen für einen registrierten Stack aus, prüft oder inspiziert sie (einschließlich vorbereiteter lokaler Release-Migrationen mit `--release --ledger`) oder führt eigenständige Workspace-Migrationsskripte in Abhängigkeitsreihenfolge aus. Siehe [Datenbankmigrationen](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Erstellt eigene Standalone-Container neu und verwendet ihre vorhandenen Volumes wieder. |

Wenn mehrere Stacks denselben Service auf einem Host betreiben, wählen Sie den besitzenden Stack explizit aus. Die CLI gleicht die Projekt- und Stack-Labels ab und öffnet den inspizierten Container anhand seiner ID. Eine fehlende Anwendungsdatenbank im angegebenen Scope beendet den Befehl mit einem Fehler. Für einen Remote-Stack öffnen Sie ein Terminal auf dessen Node und führen den Befehl dort aus.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Vollständige Referenz: [CLI / Infrastruktur](./cli.md#infrastructure).

## Fehlerbilder {#failure-modes}

| Symptom | Ursache | Lösung |
| ------- | ----- | --- |
| App hängt im Status „waiting for infrastructure“ | Kritischer Dienst ist nicht einsatzbereit (unhealthy) oder läuft in ein Timeout | Mit `omnitron infra status` prüfen; `startupTimeout` erhöhen |
| `omnitron infra up` meldet eine Portkollision | Zwei Stacks konkurrieren um denselben Port | `portOffsets` in den Stack-Einstellungen verwenden |
| Reconciler erstellt einen Container fortlaufend neu | Image wurde geändert, aber der Cache ist veraltet | `docker pull` oder `omnitron infra reset` |
| Verwaiste Umgebungsvariablen (Phantom-Env-Vars) in der App | Alte Dienstdeklaration wurde nicht bereinigt | Der Phantom-Janitor bereinigt dies automatisch; nach Ablauf des Aufbewahrungszeitraums erneut ausführen |
| Health-Check erfolgreich, aber die App kann keine Verbindung herstellen | Netzwerk-Firewall / falsches Docker-Netzwerk | Sicherstellen, dass der Container im richtigen Netzwerk liegt; `omnitron infra logs <service>` prüfen |

## Anti-Patterns {#anti-patterns}

- **Festes Eincodieren von `DATABASE_URL` im App-Code.** Der eigentliche Zweck
  des Subsystems besteht darin, diese Variable zu injizieren. Lesen Sie
  `process.env.DATABASE_URL`.
- **Verzicht auf `critical: true` bei essenziellen Diensten.** Ohne diese Angabe
  startet die App, bevor die Datenbank bereit ist, und stürzt hart ab. Der
  Standardwert ist `true`; belassen Sie ihn dabei.
- **Gemeinsame Nutzung einer `redis`-Instanz zwischen Entwicklung und Staging ohne
  DB-Offsets.** Die Keyspaces kollidieren. Verwenden Sie `portOffsets` und
  `redisDbOffset`.
- **Verwendung eines Container-Resets zum Leeren einer Datenbank.** Ein Reset behält benannte Volumes bei. Verwenden Sie das geprüfte Wartungsverfahren der jeweiligen Datenbank, um deren Inhalte zu ändern.
- **Einbetten von Secrets als Literale in Umgebungsvorlagen.** Verwenden Sie die
  Vorlage `${secret:X}`; der Daemon entschlüsselt den Wert erst zum Zeitpunkt der
  Injektion.
- **Manuelles Verfassen von Docker Compose am Resolver vorbei.**
  Diskrepanzen gegenüber `omnitron.config.ts` führen zu Reconciler-Thrashing.

## Bereitschaftsprüfung vor der Bereitstellung {#readiness-before-provisioning}

Verwenden Sie `omnitron stack diagnose <project> <stack>` oder **Stacks → Diagnose**,
bevor Sie eine Umgebung starten. Dabei handelt es sich um eine reine Beobachtung
und nicht um eine Testausführung (Dry-Run) von Anwendungs-Hooks. Der lokale
Infrastrukturplan wird mit demselben Resolver wie bei der Bereitstellung aufgelöst,
ohne Ports zu reservieren oder einen neuen Eigentümer zu registrieren.

Automatisch abgeleitete Datenbank- und Bucket-Anforderungen bleiben auch bei
expliziten Port- oder Zugangsdaten-Überschreibungen erhalten. Widersprüchliche
Deklarationen für denselben Container lehnen den Plan ab, anstatt stillschweigend
die Spezifikation der ersten Anwendung zu wählen. Ein ungültiges Dienst-Preset
lässt die Auflösung fehlschlagen, statt auf einen anderen Legacy-Plan
zurückzufallen. Informationen zur Abdeckung finden Sie unter
[Bereitschaftsberichte in der Console](./console.md#stacks) sowie zu den
[CLI-Exit-Codes](./cli.md#stack-management) für die Automatisierung.

## Siehe auch {#see-also}

- [Konfiguration](./configuration.md) — hier befindet sich `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Dienst-Referenz](./services-reference.md) — Methoden von `OmnitronInfra`
- [Architektur](./architecture.md#infrastructure-subsystem) — Einordnung im Gesamtsystem
