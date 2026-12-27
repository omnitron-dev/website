---
sidebar_position: 4
id: "de/deployment/paas"
slug: "/de/docs/deployment/paas"
title: "PaaS-Plattformen (Fly.io / Railway / Render)"
description: "PaaS-Deployments mit klaren Vorgaben für einen schnellen Produktiveinsatz."
locale: "de"
canonicalId: "deployment/paas"
canonicalSha256: "0af23db4f55f026d"
---

# PaaS {#paas}

Wenn Ihnen schnelle Auslieferung wichtiger ist als volle betriebliche Kontrolle. Im Folgenden stellen wir drei beliebte Optionen vor. Alle folgen demselben Grundprinzip:

1. Pushen Sie Ihr Dockerfile.
2. Konfigurieren Sie Umgebungsvariablen / Secrets.
3. Stellen Sie verwaltetes Postgres + Redis beim selben Anbieter bereit.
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

Fly injiziert die Umgebungsvariablen `DATABASE_URL` und `REDIS_URL` automatisch aus den verknüpften Ressourcen. Ein persistentes Volume bewahrt `~/.omnitron/` über Deployments hinweg.

Für Multi-Region-Setups:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

Die Instanz jeder Region greift auf das lokale Postgres/Redis zu (Fly repliziert diese). Für den Cluster-Modus von Omnitron setzen Sie `cluster.peers` auf die internen Fly-DNS-Namen.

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

Railway prüft den veröffentlichten Port, daher muss `healthcheckPath` eine Route auf dem HTTP-Transport der App ansprechen — das ist **`/health`** (JSON `{"status":"online"}`), nicht `/healthz`. Die Route `/healthz` existiert nur auf dem separaten Metrik-Port des Daemons (`9803`).

Ablauf:

1. Pushen Sie das Repository nach GitHub.
2. Führen Sie `railway up` aus oder verknüpfen Sie das Repo über das Dashboard.
3. Fügen Sie Postgres + Redis über die Railway-Vorlagen hinzu (jeweils ein Klick).
4. Setzen Sie `JWT_SECRET` über das Dashboard.
5. Railway erkennt das Dockerfile automatisch und führt das Deployment aus.

Umgebungsvariablen (automatisch injiziert):

- `DATABASE_URL` — vom verknüpften Postgres
- `REDIS_URL` — vom verknüpften Redis
- `PORT` — von Railway zugewiesen. Omnitron liest `PORT` nicht; jeder Prozess deklariert einen expliziten Port in seinem `transports.http.port` (z. B. `3001`). Legen Sie den veröffentlichten Port darauf fest oder übernehmen Sie den Port über eine selbst gesetzte Umgebungsvariable als Template in die Prozesskonfiguration.

Für persistente Volumes (Omnitron-Status) fügen Sie im Dashboard ein Volume hinzu, binden es unter `/var/lib/omnitron` ein und setzen `HOME` auf denselben Pfad, damit der Daemon seinen `~/.omnitron`-Status dort ablegt.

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
      - { key: HOME, value: /var/lib/omnitron }   # daemon state → $HOME/.omnitron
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

## Gemeinsame Muster über alle PaaS hinweg {#common-patterns-across-paas}

### Startbefehl {#boot-command}

Immer:

```bash
pnpm omnitron up --foreground
```

Durch `--foreground` bleibt Node im Vordergrund gebunden, sodass der PaaS-Supervisor einen laufenden Prozess erkennt; der Daemon übernimmt die Signalverarbeitung.

### Health-Check-Pfad {#health-check-path}

Für eine Prüfung gegen den **veröffentlichten App-Port** verwenden Sie `/health` — der Titan-HTTP-Transport liefert dort `200` `{"status":"online"}` zurück. Das Prometheus-kompatible `/healthz` (einfaches `200 ok`) existiert ausschließlich auf dem **Metrik-Port des Daemons** (`9803`); sprechen Sie diesen über einen portfähigen Check (Fly `[checks]`) an, sofern Ihr PaaS dies unterstützt. Weder `/readyz` noch eine HTTP-Readiness-Route sind standardmäßig vorhanden — siehe den [Kubernetes-Hinweis](./kubernetes.md#per-app-deployment), um eine solche über `customRoutes` hinzuzufügen.

### Persistentes Volume {#persistent-volume}

Binden Sie ein Volume z. B. unter `/var/lib/omnitron` ein und setzen Sie `HOME` auf denselben Pfad, damit das `~/.omnitron`-Verzeichnis des Daemons (PID, SQLite-Status, Secrets-Store) erhalten bleibt. Ohne Volume startet jedes Deployment mit einem frischen Daemon — für zustandslose Workloads in Ordnung, verliert jedoch Uptime-Verlauf und Secrets beim Neustart.

### Secrets {#secrets}

Immer über den Secret Manager des jeweiligen PaaS. Niemals in `omnitron.config.ts` oder `config/default.json`.

### Datenbankmigrationen {#database-migrations}

Die meisten PaaS unterstützen einen „Pre-Deploy“- oder „Release“-Befehl:

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron infra migrate"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

Wird einmal pro Deployment ausgeführt, bevor das neue Image Datenverkehr annimmt.

### Skalierung {#scaling}

| PaaS | Wie |
| ---- | --- |
| Fly | `fly scale count N --region X` |
| Railway | Dashboard-Schieberegler (Replikate) |
| Render | Tarifbasiert; Auto-Scaling in kostenpflichtigen Tarifen |

Die PaaS-Skalierung erfolgt **horizontal** (mehrere Pods). Die Skalierung auf Omnitron-Ebene (Worker-Pools innerhalb eines Pods) wird **pro Prozess** in `defineSystem` konfiguriert — setzen Sie `instances` für einen Prozess und fügen Sie ihm einen `scaling`-Block (`{ strategy, maxInstances, targetCPU, ... }`) hinzu. Auf App-Ebene gibt es keinen `scaling`-Block.

### Logs {#logs}

Jedes PaaS sammelt die Standardausgabe (`stdout`) der Container ein. Für den Produktivbetrieb:

- **Fly** — `fly logs` für Live-Logs; Weiterleitung an Datadog/Logtail.
- **Railway** — Live-Logs im Dashboard; Webhook an einen externen Log-Aggregator.
- **Render** — Live-Logs im Dashboard; Log-Streams an S3/SIEM.

Setzen Sie `logging.level` im Produktivbetrieb auf `'info'`; nutzen Sie `'debug'` nur für zeitlich begrenzte Untersuchungen.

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

Geben Sie anschließend die Ports für jede App über die Multi-Port-Konfiguration des PaaS (Fly) oder über mehrere Dienste (Railway) frei.

Ein Deployment in einem einzigen Container ist günstiger, verliert jedoch die Isolation — alle Apps teilen sich die Ressourcen des Containers.

## Einschränkungen von PaaS {#paas-limitations}

- **Flüchtiges Dateisystem** — ohne explizite Volumes wird `~/.omnitron/` bei jedem Deployment zurückgesetzt. Volumes sind für den Produktivbetrieb zwingend erforderlich.
- **PostgreSQL-Hosting** — verwaltetes Postgres der jeweiligen PaaS reicht für Hunderte Anfragen pro Sekunde aus. Bei Datenmengen im Terabyte-Bereich sollten Sie auf AWS RDS oder GCP Cloud SQL wechseln.
- **Compute-Limits** — PaaS-Abrechnungsstufen begrenzen CPU und RAM. Rechenintensive Workloads stoßen hier an Grenzen.
- **Cluster-Modus** — die Cluster- und Fleet-Muster von Omnitron setzen langlebige Daemons mit bekannten Adressen voraus. PaaS verschiebt Container häufig auf andere Hosts. Nutzen Sie stattdessen pro Region einen Single-Node-Daemon mit verwaltetem Postgres / Redis.

Für mehr Kontrolle siehe [Kubernetes](./kubernetes.md) oder [Docker Compose auf einer VM](./docker.md).

## Grobe Kostenschätzung {#cost-rough-order}

Ungefähre monatliche Kosten für ein kleines Produktiv-Setup:

| PaaS | Compute + DB + Redis | Gesamt |
| ---- | ---------------------- | ------ |
| Fly | Shared CPU, 2 GB + kleine DB + kleines Redis | 30–60 $ |
| Railway | Starter-Tarif + DB + Redis | 20–50 $ |
| Render | Standard-Tarif + DB + Redis | 50–100 $ |

Die Beträge variieren je nach Traffic stark. PaaS spielt seine Stärken im Bereich von 0–300 $/Monat aus; darüber hinaus holt Kubernetes bei den Kosten auf.

## Siehe auch {#see-also}

- [Docker Compose](./docker.md) — Single-Host-Alternative
- [Kubernetes](./kubernetes.md) — wenn Sie über PaaS hinauswachsen
- [Bare-Metal](./bare-metal.md) — Option für eigene Server
- [Konfiguration](./../omnitron/configuration.md)
