---
sidebar_position: 4
id: "de/deployment/paas"
slug: "/de/docs/deployment/paas"
title: "PaaS-Plattformen (Fly.io / Railway / Render)"
description: "Standardisierte PaaS-Deployments für eine schnelle Produktivsetzung."
locale: "de"
canonicalId: "deployment/paas"
canonicalSha256: "4b05caee3b53e204"
---

# PaaS {#paas}

Wenn Sie Bereitstellungsgeschwindigkeit höher gewichten als operative Kontrolle, ist PaaS die richtige Wahl. Nachfolgend werden drei beliebte Optionen vorgestellt. Alle folgen demselben Muster:

1. Dockerfile pushen.
2. Umgebungsvariablen / Secrets konfigurieren.
3. Verwaltetes Postgres und Redis beim selben Anbieter bereitstellen.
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

Fly injiziert die Umgebungsvariablen `DATABASE_URL` und `REDIS_URL` automatisch aus den angebundenen Ressourcen. Ein persistentes Volume bewahrt `~/.omnitron/` über Deployments hinweg auf.

Für Multi-Region-Setups:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

Die Machine jeder Region greift auf die lokale Postgres-/Redis-Instanz zu (Fly repliziert diese). Setzen Sie für den Cluster-Modus von Omnitron `cluster.peers` auf die internen DNS-Namen von Fly.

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

Railway prüft den veröffentlichten Port, daher muss `healthcheckPath` eine Route auf dem HTTP-Transport der App ansprechen – das ist **`/health`** (JSON `{"status":"online"}`), nicht `/healthz`. Die Route `/healthz` existiert nur auf dem separaten Metrik-Port des Daemons (`9803`).

Workflow:

1. Repository auf GitHub pushen.
2. `railway up` ausführen oder über das Dashboard verbinden.
3. Postgres und Redis über die Railway-Vorlagen hinzufügen (jeweils ein Klick).
4. `JWT_SECRET` über das Dashboard setzen.
5. Railway erkennt das Dockerfile automatisch und führt das Deployment aus.

Umgebungsvariablen (automatisch injiziert):

- `DATABASE_URL` — vom verknüpften Postgres
- `REDIS_URL` — vom verknüpften Redis
- `PORT` — von Railway zugewiesen. Omnitron liest `PORT` nicht; jeder Prozess deklariert einen expliziten Port in seinem `transports.http.port` (z. B. `3001`). Binden Sie den veröffentlichten Port darauf oder fügen Sie den Port per Template aus einer selbst gesetzten Umgebungsvariable in die Prozesskonfiguration ein.

Für persistente Volumes (Omnitron-Status) fügen Sie im Dashboard ein Volume hinzu, binden es unter `/var/lib/omnitron` ein und setzen `OMNITRON_HOME` auf denselben Pfad, damit der Daemon seinen Status direkt in dieses Volume schreibt.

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

Render übernimmt den Rest. `generateValue: true` erzeugt beim ersten Deployment automatisch ein JWT-Secret.

## Gängige Muster bei PaaS-Anbietern {#common-patterns-across-paas}

### Startbefehl {#boot-command}

Immer:

```bash
pnpm omnitron up --foreground
```

`--foreground` hält Node im Vordergrund, sodass der PaaS-Supervisor einen laufenden Prozess sieht; der Daemon übernimmt die Signalbehandlung.

### Health-Check-Pfad {#health-check-path}

Für eine Prüfung gegen den **veröffentlichten App-Port** verwenden Sie `/health` — der Titan-HTTP-Transport gibt dort `200` `{"status":"online"}` zurück. Der Prometheus-Endpunkt `/healthz` (einfaches `200 ok`) existiert ausschließlich auf dem **Metrik-Port des Daemons** (`9803`); sprechen Sie ihn mit einer portbewussten Prüfung (bei Fly `[checks]`) an, sofern Ihr PaaS-Anbieter dies unterstützt. Weder `/readyz` noch eine HTTP-Readiness-Route sind standardmäßig vorhanden — lesen Sie den [Kubernetes-Hinweis](./kubernetes.md#per-app-deployment) dazu, wie Sie eine solche Route über `customRoutes` hinzufügen.

### Persistentes Volume {#persistent-volume}

Binden Sie ein Volume z. B. unter `/var/lib/omnitron` ein und setzen Sie `OMNITRON_HOME` auf denselben Pfad, damit der Status des Daemons (PID, SQLite-Status, Secrets-Store) erhalten bleibt, ohne das Login-`HOME` umfunktionieren zu müssen. Ohne Volume startet jedes Deployment einen frischen Daemon — für zustandslose Workloads unproblematisch, führt jedoch bei jedem Neustart zum Verlust der Uptime-Historie und der Secrets.

### Secrets {#secrets}

Immer über den Secret-Manager des PaaS-Anbieters verwalten. Niemals in `omnitron.config.ts` oder `config/default.json` hinterlegen.

### Datenbankmigrationen {#database-migrations}

Die meisten PaaS-Anbieter unterstützen einen „Pre-Deploy“- oder „Release“-Befehl:

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

Verwenden Sie eigenständiges `omnitron migrate up --config <file>` für containerisierte Release-Befehle ohne Daemon. Wird einmal pro Deployment ausgeführt, bevor das neue Image Traffic erhält.

### Skalierung {#scaling}

| PaaS | Vorgehensweise |
| ---- | -------------- |
| Fly | `fly scale count N --region X` |
| Railway | Schieberegler im Dashboard (Replikate) |
| Render | Tarifbasiert; Auto-Scaling in kostenpflichtigen Tarifen |

PaaS-Skalierung erfolgt **horizontal** (mehr Pods). Die Skalierung auf Omnitron-Ebene (Worker-Pools innerhalb eines Pods) wird **pro Prozess** in `defineSystem` konfiguriert — setzen Sie `instances` für einen Prozess und fügen Sie ihm einen `scaling`-Block hinzu (`{ strategy, maxInstances, targetCPU, ... }`). Es gibt keinen `scaling`-Block auf App-Ebene.

### Logs {#logs}

Jeder PaaS-Anbieter aggregiert den Container-stdout. Für den Produktivbetrieb:

- **Fly** — `fly logs` für Live-Tail; Weiterleitung an Datadog/Logtail.
- **Railway** — Live-Tail im Dashboard; Webhook an externen Log-Aggregator.
- **Render** — Live-Tail im Dashboard; Log-Streams an S3/SIEM.

Setzen Sie `logging.level` in der Produktion auf `'info'`; `'debug'` nur für zeitlich begrenzte Fehleranalysen.

## Mehrere Apps auf einem PaaS-Dienst {#multi-app-on-one-paas-service}

Ein einzelner Omnitron-Daemon kann mehrere Titan-Apps in einem Container überwachen. Konfigurieren Sie dies in `omnitron.config.ts`:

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

Geben Sie anschließend die Ports für jede App über die Multi-Port-Konfiguration des PaaS (Fly) oder über mehrere Services (Railway) frei.

Ein Single-Container-Deployment ist günstiger, verzichtet aber auf Isolation — alle Apps teilen sich die Ressourcen des Containers.

## Einschränkungen von PaaS {#paas-limitations}

- **Flüchtiges Dateisystem** — ohne explizite Volumes wird `~/.omnitron/` bei jedem Deployment zurückgesetzt. Für den Produktivbetrieb sind Volumes zwingend erforderlich.
- **PostgreSQL-Hosting** — verwaltetes Postgres bei den jeweiligen PaaS-Anbietern reicht für einige hundert Anfragen pro Sekunde aus. Bei Datenmengen im Terabyte-Bereich sollten Sie auf AWS RDS oder GCP Cloud SQL wechseln.
- **Rechenleistungsgrenzen** — PaaS-Tarife begrenzen CPU und RAM. Rechenintensive Workloads stoßen hier schnell an ihre Grenzen.
- **Cluster-Modus** — die Cluster- und Fleet-Muster von Omnitron setzen langlebige Daemons mit bekannten Adressen voraus. PaaS-Plattformen verschieben Container häufig auf andere Hosts. Nutzen Sie stattdessen einen Single-Node-Daemon pro Region mit verwaltetem Postgres / Redis.

Für mehr Kontrolle lesen Sie [Kubernetes](./kubernetes.md) oder [Docker Compose auf einer VM](./docker.md).

## Grobe Kostenschätzung {#cost-rough-order}

Ungefähre monatliche Kosten für ein kleines Produktiv-Setup:

| PaaS | Compute + DB + Redis | Gesamt |
| ---- | -------------------- | ------ |
| Fly | Shared CPU, 2 GB + kleine DB + kleines Redis | 30–60 $ |
| Railway | Starter-Tarif + DB + Redis | 20–50 $ |
| Render | Standard-Tarif + DB + Redis | 50–100 $ |

Die Beträge variieren stark je nach Traffic. PaaS spielt seine Stärken im Bereich von 0–300 $/Monat aus; darüber hinaus holt Kubernetes bei den Kosten auf.

## Siehe auch {#see-also}

- [Docker Compose](./docker.md) — Single-Host-Alternative
- [Kubernetes](./kubernetes.md) — wenn Sie aus PaaS herauswachsen
- [Bare-Metal](./bare-metal.md) — Option für eigene Server
- [Konfiguration](./../omnitron/configuration.md)
