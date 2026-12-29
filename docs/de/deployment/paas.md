---
sidebar_position: 4
id: "de/deployment/paas"
slug: "/de/docs/deployment/paas"
title: "PaaS-Plattformen (Fly.io / Railway / Render)"
description: "Vorkonfigurierte PaaS-Deployments für einen schnellen Produktivstart."
locale: "de"
canonicalId: "deployment/paas"
canonicalSha256: "2fcde1f43b020586"
---

# PaaS {#paas}

Wenn Ihnen schnelle Auslieferung wichtiger ist als volle Betriebskontrolle.
Nachfolgend werden drei beliebte Optionen vorgestellt. Alle folgen demselben Muster:

1. Pushen Sie Ihr Dockerfile.
2. Konfigurieren Sie Umgebungsvariablen / Secrets.
3. Stellen Sie verwaltetes Postgres + Redis vom selben Anbieter bereit.
4. Fertig.

## Fly.io {#flyio}

`fly.toml`:

```toml
app = "platform"
primary_region = "fra"

[build]
  dockerfile = "Dockerfile"

[env]
  NODE_ENV = "production"
  OMNITRON_HOME = "/var/lib/omnitron"   # persistent controller state

[mounts]
  source      = "omnitron_data"
  destination = "/var/lib/omnitron"

[http_service]
  internal_port = 3001                 # public app (Titan HTTP transport)
  force_https   = true
  auto_stop_machines  = false
  auto_start_machines = true
  min_machines_running = 1
  # The app transport serves /health (JSON {status:"online"}); use that for the
  # HTTP check below. There is no /healthz on this port — the daemon's /healthz
  # lives on port 9803, bound to loopback by default.
  [[http_service.checks]]
    method   = "GET"
    path     = "/health"
    interval = "15s"
    timeout  = "5s"

[[vm]]
  cpu_kind = "shared"
  cpus     = 2
  memory_mb = 2048
```

```bash
# Provision DB:
fly postgres create --name platform-pg --region fra
fly postgres attach platform-pg

# Provision Redis:
fly redis create --name platform-redis --region fra
fly redis attach platform-redis

# Secrets:
fly secrets set JWT_SECRET=$(openssl rand -hex 48)

# Deploy:
fly deploy
```

Fly injiziert die Umgebungsvariablen `DATABASE_URL` und `REDIS_URL` automatisch
aus den eingebundenen Ressourcen. Ein persistentes Volume bewahrt
`~/.omnitron/` über Deployments hinweg.

Für Multi-Region-Setups:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

Die Maschine jeder Region sieht das lokale Postgres/Redis (Fly
repliziert sie). Konfigurieren Sie für den Omnitron-Cluster-Modus eine PostgreSQL-autoritative
Koordination (`cluster.discovery: 'postgres'`, `clusterId`, `recipientId` und
`OMNITRON_CLUSTER_DATABASE_URL`, das auf den beschreibbaren Primary zeigt – das veraltete
`cluster.peers`-Voting wird nicht unterstützt; siehe [Cluster](../omnitron/cluster.md)).

## Railway {#railway}

`railway.json`:

```json
{
  "$schema": "https://railway.app/railway.schema.json",
  "build":   { "builder": "DOCKERFILE" },
  "deploy": {
    "startCommand":         "pnpm omnitron up --foreground",
    "healthcheckPath":      "/health",
    "healthcheckTimeout":   30,
    "restartPolicyType":    "ON_FAILURE",
    "restartPolicyMaxRetries": 10
  }
}
```

Railway prüft den veröffentlichten Port, daher muss `healthcheckPath` eine
Route auf dem HTTP-Transport der App ansprechen – das ist **`/health`** (JSON
`{"status":"online"}`), nicht `/healthz`. Die Route `/healthz` existiert nur
auf dem separaten Metrik-Port des Daemons (`9803`).

Ablauf:

1. Pushen Sie das Repository auf GitHub.
2. Führen Sie `railway up` aus oder verbinden Sie es über das Dashboard.
3. Fügen Sie Postgres + Redis über Railway-Templates hinzu (jeweils ein Klick).
4. Setzen Sie `JWT_SECRET` über das Dashboard.
5. Railway erkennt das Dockerfile automatisch und führt das Deployment aus.

Umgebungsvariablen (automatisch injiziert):

- `DATABASE_URL` – vom verknüpften Postgres
- `REDIS_URL` – vom verknüpften Redis
- `PORT` – von Railway zugewiesen. Omnitron liest `PORT` nicht ein; jeder
  Prozess deklariert einen expliziten Port in seinem `transports.http.port`
  (z. B. `3001`). Binden Sie den veröffentlichten Port daran oder übergeben Sie den
  Port über eine selbst gesetzte Umgebungsvariable als Template in die Prozesskonfiguration.

Für persistente Volumes (Omnitron-Zustand) fügen Sie im Dashboard ein
Volume hinzu, hängen es unter `/var/lib/omnitron` ein und setzen `OMNITRON_HOME` auf
denselben Pfad, sodass der Daemon seinen Zustand direkt in dieses Volume schreibt.

## Render {#render}

`render.yaml`:

```yaml
services:
  - type: web
    name: platform
    runtime: docker
    dockerfilePath: ./Dockerfile
    plan: standard
    region: oregon
    autoDeploy: true
    healthCheckPath: /health          # app transport route; /healthz is daemon-only (port 9803)
    envVars:
      - { key: NODE_ENV, value: production }
      - { key: OMNITRON_HOME, value: /var/lib/omnitron }   # persistent controller state directory
      - { key: JWT_SECRET, generateValue: true }
      - { fromDatabase: { name: platform-pg, property: connectionString }, key: DATABASE_URL }
      - { fromService:  { name: platform-redis, type: redis, property: connectionString }, key: REDIS_URL }
    disk:
      name: omnitron-state
      mountPath: /var/lib/omnitron
      sizeGB: 5

databases:
  - name: platform-pg
    plan: standard
    region: oregon

  - type: redis
    name: platform-redis
    plan: standard
    region: oregon
```

```bash
# Or just connect the repo via the dashboard — render.yaml is auto-detected.
```

Render kümmert sich um den Rest. `generateValue: true` erzeugt beim
ersten Deployment automatisch ein JWT-Secret.

## Gemeinsame Muster über PaaS-Plattformen hinweg {#common-patterns-across-paas}

### Startbefehl {#boot-command}

Immer:

```bash
pnpm omnitron up --foreground
```

`--foreground` hält Node im Vordergrund angehängt, sodass der PaaS-Supervisor einen
laufenden Prozess sieht; der Daemon übernimmt das Signal-Handling.

### Health-Check-Pfad {#health-check-path}

Für eine Prüfung gegen den **veröffentlichten App-Port** verwenden Sie `/health` –
der Titan-HTTP-Transport gibt dort `200` `{"status":"online"}` zurück.
Der Prometheus-konforme Endpunkt `/healthz` (einfaches `200 ok`) existiert
nur auf dem **Metrik-Port des Daemons** (`9803`); sprechen Sie ihn mit einem
port-fähigen Check (Fly `[checks]`) an, sofern Ihr PaaS dies erlaubt.
Weder `/readyz` noch eine HTTP-Readiness-Route sind standardmäßig enthalten –
siehe den [Kubernetes-Hinweis](./kubernetes.md#per-app-deployment) zum
Hinzufügen über `customRoutes`.

### Persistentes Volume {#persistent-volume}

Hängen Sie ein Volume z. B. unter `/var/lib/omnitron` ein und setzen Sie `OMNITRON_HOME` auf
denselben Pfad, damit der Zustand des Daemons (PID, SQLite-Zustand,
Secrets Store) erhalten bleibt, ohne das Login-`HOME` umzuwidmen. Ohne dieses Volume ist jedes
Deployment ein frischer Daemon – für zustandslose Workloads in Ordnung, verliert jedoch bei einem Neustart die Uptime-Historie und
Secrets.

### Secrets {#secrets}

Immer über den Secret-Manager des PaaS. Niemals in `omnitron.config.ts`
oder `config/default.json`.

### Datenbankmigrationen {#database-migrations}

Die meisten PaaS-Anbieter unterstützen einen „Pre-Deploy“- oder „Release“-Befehl:

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

Verwenden Sie das eigenständige `omnitron migrate up --config <file>` für containerisierte Release-
Befehle ohne Daemon. Wird einmal pro Deployment ausgeführt, bevor das neue Image
Traffic annimmt.

### Skalierung {#scaling}

| PaaS | Wie |
| ---- | --- |
| Fly | `fly scale count N --region X` |
| Railway | Schieberegler im Dashboard (Replicas) |
| Render | Tarifbasiert; Auto-Scaling in kostenpflichtigen Tarifen |

Die PaaS-Skalierung erfolgt **horizontal** (mehr Pods). Skalierung auf Omnitron-Ebene
(Worker-Pools innerhalb eines Pods) wird **pro Prozess**
in `defineSystem` konfiguriert – setzen Sie `instances` bei einem Prozess und geben Sie ihm einen
`scaling`-Block (`{ strategy, maxInstances, targetCPU, ... }`).
Auf App-Ebene gibt es keinen `scaling`-Block.

### Logs {#logs}

Jede PaaS-Plattform aggregiert den stdout-Stream der Container. Für den Produktivbetrieb:

- **Fly** – `fly logs` für Live-Tail; Weiterleitung an Datadog/Logtail.
- **Railway** – Live-Tail im Dashboard; Webhook zu einem externen Log-
  Aggregator.
- **Render** – Live-Tail im Dashboard; Log-Streams nach S3/SIEM.

Setzen Sie `logging.level` in Produktion auf `'info'`; `'debug'` nur
für zeitlich begrenzte Untersuchungen.

## Mehrere Apps auf einem PaaS-Dienst {#multi-app-on-one-paas-service}

Ein einzelner Omnitron-Daemon kann mehrere Titan-Apps in
einem Container überwachen. Konfiguration in `omnitron.config.ts`:

```typescript
export default defineEcosystem({
  apps: [
    { name: 'api',    bootstrap: './apps/api/dist/bootstrap.js' },
    { name: 'worker', bootstrap: './apps/worker/dist/bootstrap.js' },
    { name: 'ws',     bootstrap: './apps/ws/dist/bootstrap.js' },
  ],
  // ...
});
```

Geben Sie anschließend die Ports für jede App über die PaaS-Multi-Port-Konfiguration (Fly) oder
mehrere Dienste (Railway) frei.

Ein Single-Container-Deployment ist günstiger, verliert jedoch an Isolation –
alle Apps teilen sich die Ressourcen des Containers.

## Einschränkungen von PaaS {#paas-limitations}

- **Flüchtiges Dateisystem** – ohne explizite Volumes wird
  `~/.omnitron/` bei jedem Deployment zurückgesetzt. Volumes sind für den
  Produktivbetrieb zwingend erforderlich.
- **PostgreSQL-Hosting** – verwaltetes Postgres der jeweiligen PaaS-Anbieter
  reicht für Hunderte Requests/s aus. Bei Datenmengen im TB-Bereich sollten Sie auf AWS RDS
  / GCP Cloud SQL wechseln.
- **Rechenleistungs-Limits** – PaaS-Tarife begrenzen CPU / RAM. Rechenintensive
  Workloads wachsen darüber hinaus.
- **Cluster-Modus** – die Cluster- und Fleet-Muster von Omnitron setzen
  langlebige Daemons mit bekannten Adressen voraus. PaaS-Plattformen verschieben
  Container häufig auf andere Hosts. Verwenden Sie stattdessen pro Region einen
  Single-Node-Daemon mit verwaltetem Postgres / Redis.

Für mehr Kontrolle siehe [Kubernetes](./kubernetes.md) oder
[Docker Compose auf einer VM](./docker.md).

## Grobe Kostenabschätzung {#cost-rough-order}

Ungefähre monatliche Kosten für ein kleines Produktiv-Setup:

| PaaS | Compute + DB + Redis | Gesamt |
| ---- | ---------------------- | ------ |
| Fly | Shared CPU, 2 GB + kleine DB + kleines Redis | 30–60 $ |
| Railway | Starter-Tarif + DB + Redis | 20–50 $ |
| Render | Standard-Tarif + DB + Redis | 50–100 $ |

Die Zahlen variieren je nach Traffic stark. PaaS spielt seine Stärken im Bereich von 0–300 $/Monat
aus; darüber hinaus holt Kubernetes bei den Kosten auf.

## Siehe auch {#see-also}

- [Docker Compose](./docker.md) – Single-Host-Alternative
- [Kubernetes](./kubernetes.md) – wenn Sie aus PaaS herauswachsen
- [Bare-Metal](./bare-metal.md) – Option für eigene Server
- [Konfiguration](./../omnitron/configuration.md)
