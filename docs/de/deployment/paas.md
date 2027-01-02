---
sidebar_position: 4
id: "de/deployment/paas"
slug: "/de/docs/deployment/paas"
title: "PaaS-Anbieter (Fly.io / Railway / Render)"
description: "Vorkonfigurierte PaaS-Deployments für einen schnellen Produktiveinsatz."
locale: "de"
canonicalId: "deployment/paas"
canonicalSha256: "b33c6d03c1609d54"
---

# PaaS {#paas}

Wenn Ihnen Auslieferungsgeschwindigkeit wichtiger ist als operative Kontrolle.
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
  # lives on port 9803, which is loopback-only (127.0.0.1) in v0.4.48.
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

# Secrets (also set OMNITRON_DATABASE_URL to the attached Postgres URL for master boot):
fly secrets set JWT_SECRET=$(openssl rand -hex 48) OMNITRON_DATABASE_URL="<postgres-url>"

# Deploy:
fly deploy
```

Fly injiziert die Umgebungsvariablen `DATABASE_URL` und `REDIS_URL` automatisch aus den angebundenen Ressourcen. Ein persistentes Volume erhält `~/.omnitron/` über Deployments hinweg.

Für Multi-Region-Deployments:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

Die Maschine jeder Region greift auf das lokale Postgres/Redis zu (Fly repliziert diese). Konfigurieren Sie für den Omnitron-Cluster-Modus eine PostgreSQL-autoritative Koordination (`cluster.discovery: 'postgres'`, `clusterId`, `recipientId` sowie `OMNITRON_CLUSTER_DATABASE_URL` mit Verweis auf den beschreibbaren Primary — die veraltete `cluster.peers`-Abstimmung wird nicht unterstützt; siehe [Cluster](../omnitron/cluster.md)).

## Railway {#railway}

`railway.json`:

```json
{
  "$schema": "https://railway.app/railway.schema.json",
  "build":   { "builder": "DOCKERFILE" },
  "deploy": {
    "startCommand":         "pnpm omnitron up --foreground --master --no-infra",
    "healthcheckPath":      "/health",
    "healthcheckTimeout":   30,
    "restartPolicyType":    "ON_FAILURE",
    "restartPolicyMaxRetries": 10
  }
}
```

Railway prüft den veröffentlichten Port, daher muss `healthcheckPath` eine Route auf dem HTTP-Transport der App ansprechen — das ist **`/health`** (JSON `{"status":"online"}`), nicht `/healthz`. Die Route `/healthz` existiert nur auf dem separaten Metrik-Port des Daemons (`9803`).

Ablauf:

1. Pushen Sie das Repository zu GitHub.
2. Führen Sie `railway up` aus oder verbinden Sie es über das Dashboard.
3. Fügen Sie Postgres + Redis aus den Railway-Templates hinzu (jeweils ein Klick).
4. Setzen Sie `JWT_SECRET` und `OMNITRON_DATABASE_URL` (mit dem Connection-String des verknüpften Postgres) über das Dashboard.
5. Railway erkennt das Dockerfile automatisch und führt das Deployment aus.

Umgebungsvariablen (automatisch injiziert):

- `DATABASE_URL` — vom verknüpften Postgres
- `REDIS_URL` — vom verknüpften Redis
- `PORT` — von Railway zugewiesen. Omnitron liest `PORT` nicht aus; jeder Prozess deklariert einen expliziten Port in seinem `transports.http.port` (z. B. `3001`). Fixieren Sie den veröffentlichten Port auf diesen Wert oder fügen Sie den Port per Template aus einer selbst gesetzten Umgebungsvariable in die Prozesskonfiguration ein.

Für persistente Volumes (Omnitron-Zustand) fügen Sie im Dashboard ein Volume hinzu, mounten es unter `/var/lib/omnitron` und setzen `OMNITRON_HOME` auf denselben Pfad, damit der Daemon seinen Zustand direkt in dieses Volume schreibt.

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
      - { fromDatabase: { name: platform-pg, property: connectionString }, key: OMNITRON_DATABASE_URL }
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

Render übernimmt den Rest. `generateValue: true` erzeugt beim ersten Deployment ein JWT-Secret.

## Gängige Muster über alle PaaS-Plattformen hinweg {#common-patterns-across-paas}

### Startbefehl {#boot-command}

Immer:

```bash
pnpm omnitron up --foreground --master --no-infra
```

`--foreground` hält Node im Vordergrund angehängt, sodass der PaaS-Supervisor einen laufenden Prozess sieht und der Daemon die Signalbehandlung übernimmt; `--master` verhindert beim ersten Start auf einem frischen `OMNITRON_HOME`-Volume einen Abbruch ohne TTY; `--no-infra` überspringt die lokale Docker-Bereitstellung, wenn verwaltetes Postgres (bereitgestellt über `OMNITRON_DATABASE_URL`) und Redis angebunden sind.

### Health-Check-Pfad {#health-check-path}

Verwenden Sie für eine Prüfung gegen den **veröffentlichten App-Port** `/health` — der Titan-HTTP-Transport gibt dort `200` `{"status":"online"}` zurück. Das Prometheus-kompatible `/healthz` (einfaches `200 ok`) befindet sich nur auf dem **Metrik-Port des Daemons** (`9803`), der in `v0.4.48` fest auf Loopback (`127.0.0.1`) gebunden und daher für externe PaaS-Portprüfungen nicht erreichbar ist — zielen Sie immer auf die `/health`-Route der App. Weder `/readyz` noch eine HTTP-Readiness-Route sind standardmäßig vorhanden — siehe den [Kubernetes-Hinweis](./kubernetes.md#per-app-deployment), um eine solche über `customRoutes` hinzuzufügen.

### Persistentes Volume {#persistent-volume}

Mounten Sie ein Volume z. B. unter `/var/lib/omnitron` und setzen Sie `OMNITRON_HOME` auf denselben Pfad, damit der Zustand des Daemons (PID, SQLite-Status, Secrets-Store) erhalten bleibt, ohne das Login-`HOME` zweckzuentfremden. Ohne dieses Volume startet jedes Deployment einen frischen Daemon — für zustandslose Workloads in Ordnung, verliert jedoch bei einem Neustart die Uptime-Historie sowie Secrets.

### Secrets {#secrets}

Immer über den Secret-Manager der PaaS-Plattform. Niemals in `omnitron.config.ts` oder `config/default.json`.

### Datenbankmigrationen {#database-migrations}

Die meisten PaaS-Plattformen unterstützen einen „Pre-Deploy“- oder „Release“-Befehl:

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

Verwenden Sie das eigenständige `omnitron migrate up --config <file>` für containerisierte Release-Befehle ohne Daemon. Es läuft einmal pro Deployment, bevor das neue Image Traffic erhält.

### Skalierung {#scaling}

| PaaS | Methode |
| ---- | ------- |
| Fly | `fly scale count N --region X` |
| Railway | Regler im Dashboard (Replikate) |
| Render | Tarifabhängig; Auto-Scaling in kostenpflichtigen Tarifen |

Die PaaS-Skalierung erfolgt **horizontal** (mehr Pods). Die Skalierung auf Omnitron-Ebene (Worker-Pools innerhalb eines Pods) wird **pro Prozess** in `defineSystem` konfiguriert — setzen Sie `instances` für einen Prozess und fügen Sie ihm einen `scaling`-Block hinzu (`{ strategy, maxInstances, targetCPU, ... }`). Es gibt keinen `scaling`-Block auf App-Ebene.

### Logs {#logs}

Jede PaaS-Plattform aggregiert den Container-stdout. Für die Produktion:

- **Fly** — `fly logs` für Live-Logs; Weiterleitung an Datadog/Logtail.
- **Railway** — Live-Ansicht im Dashboard; Webhook an einen externen Log-Aggregator.
- **Render** — Live-Ansicht im Dashboard; Log-Streams an S3/SIEM.

Setzen Sie `logging.level` in der Produktion auf `'info'`; `'debug'` nur für zeitlich begrenzte Untersuchungen.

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

Geben Sie anschließend die Ports für jede App über die PaaS-Multi-Port-Konfiguration (Fly) oder mehrere Dienste (Railway) frei.

Ein Single-Container-Deployment ist günstiger, verliert jedoch an Isolation — alle Apps teilen sich die Ressourcen des Containers.

## Einschränkungen von PaaS {#paas-limitations}

- **Flüchtiges Dateisystem** — ohne explizite Volumes wird `~/.omnitron/` bei jedem Deployment zurückgesetzt. Für die Produktion sind Volumes zwingend erforderlich.
- **PostgreSQL-Hosting** — verwaltetes Postgres der jeweiligen PaaS-Plattform reicht für Hunderte Anfragen/s aus. Bei Datenmengen im Terabyte-Bereich sollten Sie auf AWS RDS / GCP Cloud SQL wechseln.
- **Rechenlimits** — PaaS-Abrechnungsstufen begrenzen CPU / RAM. Rechenintensive Workloads wachsen darüber hinaus.
- **Cluster-Modus** — die Cluster- und Fleet-Muster von Omnitron setzen langlebige Daemons mit bekannten Adressen voraus. PaaS-Plattformen verschieben Container häufig auf andere Hosts. Verwenden Sie stattdessen einen Single-Node-Daemon pro Region mit verwaltetem Postgres / Redis.

Für mehr Kontrolle siehe [Kubernetes](./kubernetes.md) oder [Docker Compose auf einer VM](./docker.md).

## Grobe Kostenübersicht {#cost-rough-order}

Ungefähre monatliche Kosten für ein kleines Produktiv-Setup:

| PaaS | Compute + DB + Redis | Gesamt |
| ---- | -------------------- | ------ |
| Fly | Shared CPU, 2 GB + kleine DB + kleines Redis | 30–60 $ |
| Railway | Starter-Tarif + DB + Redis | 20–50 $ |
| Render | Standard-Tarif + DB + Redis | 50–100 $ |

Die Beträge variieren je nach Traffic erheblich. PaaS überzeugt im Bereich von 0–300 $/Monat; darüber hinaus holt Kubernetes bei den Kosten auf.

## Siehe auch {#see-also}

- [Docker Compose](./docker.md) — Single-Host-Alternative
- [Kubernetes](./kubernetes.md) — wenn Sie über PaaS hinauswachsen
- [Bare-Metal](./bare-metal.md) — Option für eigene Server
- [Konfiguration](./../omnitron/configuration.md)
