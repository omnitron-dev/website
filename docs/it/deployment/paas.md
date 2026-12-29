---
sidebar_position: 4
id: "it/deployment/paas"
slug: "/it/docs/deployment/paas"
title: "Piattaforme PaaS (Fly.io / Railway / Render)"
description: "Deploy PaaS preconfigurati per arrivare rapidamente in produzione."
locale: "it"
canonicalId: "deployment/paas"
canonicalSha256: "2fcde1f43b020586"
---

# PaaS {#paas}

Quando preferisci la velocità di rilascio al controllo operativo.
Di seguito sono illustrate tre opzioni popolari, tutte basate sullo stesso schema:

1. Effettua il push del tuo Dockerfile.
2. Configura le variabili d'ambiente / i secret.
3. Esegui il provisioning di Postgres + Redis gestiti dallo stesso provider.
4. Fatto.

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

Fly inietta automaticamente le variabili d'ambiente `DATABASE_URL` e `REDIS_URL` dalle risorse collegate. Il volume persistente preserva `~/.omnitron/` tra un deploy e l'altro.

Per configurazioni multi-region:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

La macchina di ogni region vede il Postgres/Redis locale (è Fly a replicarli). Per la modalità cluster di Omnitron, configura il coordinamento autorevole tramite PostgreSQL (`cluster.discovery: 'postgres'`, `clusterId`, `recipientId` e `OMNITRON_CLUSTER_DATABASE_URL` che punta al nodo primario scrivibile — il meccanismo legacy di voto `cluster.peers` non è supportato; consulta [Cluster](../omnitron/cluster.md)).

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

Railway interroga la porta esposta, quindi `healthcheckPath` deve puntare a una route sul trasporto HTTP dell'app, ovvero **`/health`** (JSON `{"status":"online"}`), non `/healthz`. La route `/healthz` esiste solo sulla porta separata delle metriche del demone (`9803`).

Flusso di lavoro:

1. Effettua il push del repository su GitHub.
2. Esegui `railway up` oppure collega il repository tramite dashboard.
3. Aggiungi Postgres + Redis dai template di Railway (un clic ciascuno).
4. Imposta `JWT_SECRET` tramite la dashboard.
5. Railway rileva automaticamente il Dockerfile ed esegue il deploy.

Variabili d'ambiente (iniettate automaticamente):

- `DATABASE_URL` — dal Postgres collegato
- `REDIS_URL` — dal Redis collegato
- `PORT` — assegnata da Railway. Omnitron non legge `PORT`; ogni processo dichiara una porta esplicita nel proprio `transports.http.port` (es. `3001`). Fissa la porta esposta su quel valore oppure inseriscila tramite template nella configurazione del processo a partire da una variabile d'ambiente impostata manualmente.

Per i volumi persistenti (stato di Omnitron), aggiungi un Volume nella dashboard, montalo su `/var/lib/omnitron` e imposta `OMNITRON_HOME` sullo stesso percorso in modo che il demone scriva il proprio stato direttamente in quel volume.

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

Render si occupa del resto. `generateValue: true` genera un secret JWT al primo deploy.

## Pattern comuni tra i PaaS {#common-patterns-across-paas}

### Comando di avvio {#boot-command}

Sempre:

```bash
pnpm omnitron up --foreground
```

`--foreground` mantiene Node collegato in primo piano in modo che il supervisore del PaaS veda un processo in esecuzione; il demone si fa carico della gestione dei segnali.

### Percorso di health check {#health-check-path}

Per un controllo sulla **porta esposta dell'app**, usa `/health` — il trasporto HTTP di Titan restituisce `200` `{"status":"online"}` su tale endpoint. L'endpoint in stile Prometheus `/healthz` (semplice `200 ok`) è disponibile solo sulla **porta delle metriche del demone** (`9803`); puntalo con un controllo specifico per porta (`[checks]` su Fly) se il tuo PaaS lo consente. Né `/readyz` né una route HTTP di readiness esistono in modo predefinito — consulta la [nota su k8s](./kubernetes.md#per-app-deployment) per aggiungerne una tramite `customRoutes`.

### Volume persistente {#persistent-volume}

Monta un volume ad esempio su `/var/lib/omnitron` e imposta `OMNITRON_HOME` sullo stesso percorso in modo che lo stato del demone (PID, stato SQLite, archivio dei secret) persista senza dover riutilizzare la directory `HOME` di login. Senza un volume, ogni deploy avvia un demone nuovo — accettabile per carichi di lavoro stateless, ma comporta la perdita della cronologia di uptime e dei secret al riavvio.

### Secret {#secrets}

Sempre tramite il secret manager del PaaS. Mai in `omnitron.config.ts` o `config/default.json`.

### Migrazioni del database {#database-migrations}

La maggior parte dei PaaS supporta un comando di "pre-deploy" o "release":

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

Usa il comando standalone `omnitron migrate up --config <file>` per i comandi di release containerizzati senza un demone attivo. Viene eseguito una volta per deploy, prima che la nuova immagine riceva traffico.

### Scalabilità {#scaling}

| PaaS | Come |
| ---- | ---- |
| Fly | `fly scale count N --region X` |
| Railway | Cursore nella dashboard (repliche) |
| Render | Basato sul piano; auto-scaling sui piani a pagamento |

Lo scaling del PaaS è **orizzontale** (più pod). Lo scaling a livello di Omnitron (pool di worker all'interno di un pod) si configura **per processo** in `defineSystem` — imposta `instances` su un processo e aggiungi un blocco `scaling` (`{ strategy, maxInstances, targetCPU, ... }`). Non esiste un blocco `scaling` a livello di app.

### Log {#logs}

Ogni PaaS aggrega lo stdout dei container. Per la produzione:

- **Fly** — `fly logs` per il live tail; invia a Datadog/Logtail.
- **Railway** — Live tail dalla dashboard; webhook verso un aggregatore di log esterno.
- **Render** — Live tail dalla dashboard; streaming dei log verso S3/SIEM.

Imposta `logging.level` su `'info'` in produzione; usa `'debug'` solo per indagini limitate nel tempo.

## Più app su un singolo servizio PaaS {#multi-app-on-one-paas-service}

Un singolo demone Omnitron può supervisionare più app Titan all'interno di un unico container. Configuralo in `omnitron.config.ts`:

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

Successivamente esponi le porte per ciascuna app tramite la configurazione multi-porta del PaaS (Fly) o tramite più servizi (Railway).

Il deploy in un singolo container è più economico ma riduce l'isolamento — tutte le app condividono le risorse del container.

## Limitazioni dei PaaS {#paas-limitations}

- **Natura effimera del filesystem** — senza volumi espliciti, `~/.omnitron/` viene azzerato a ogni deploy. I volumi sono obbligatori per la produzione.
- **Hosting PostgreSQL** — il Postgres gestito su ogni PaaS è adeguato per centinaia di req/s. Per dati su scala TB, passa a AWS RDS / GCP Cloud SQL.
- **Limiti di calcolo** — i livelli di fatturazione PaaS limitano CPU / RAM. I carichi di lavoro pesanti li superano rapidamente.
- **Modalità cluster** — i pattern cluster + fleet di Omnitron presuppongono demoni longevi con indirizzi noti. I PaaS spesso ripianificano i container su host diversi. Usa invece un demone a nodo singolo per region con Postgres / Redis gestiti.

Per un controllo maggiore, consulta [Kubernetes](./kubernetes.md) o [Docker Compose su VM](./docker.md).

## Stima indicativa dei costi {#cost-rough-order}

Indicativamente al mese per un piccolo ambiente di produzione:

| PaaS | Calcolo + DB + Redis | Totale |
| ---- | -------------------- | ------ |
| Fly | CPU condivisa, 2 GB + DB piccolo + Redis piccolo | $30–60 |
| Railway | piano starter + DB + Redis | $20–50 |
| Render | piano standard + DB + Redis | $50–100 |

I numeri variano ampiamente in base al traffico. I PaaS danno il meglio nella fascia $0–$300/mese; oltre tale soglia, Kubernetes diventa competitivo sui costi.

## Vedi anche {#see-also}

- [Docker Compose](./docker.md) — alternativa su singolo host
- [Kubernetes](./kubernetes.md) — quando il PaaS non basta più
- [Bare-metal](./bare-metal.md) — opzione su server proprietario
- [Configurazione](./../omnitron/configuration.md)
