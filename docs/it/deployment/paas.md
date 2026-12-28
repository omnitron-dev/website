---
sidebar_position: 4
id: "it/deployment/paas"
slug: "/it/docs/deployment/paas"
title: "Piattaforme PaaS (Fly.io / Railway / Render)"
description: "Deploy su PaaS preconfigurati per arrivare rapidamente in produzione."
locale: "it"
canonicalId: "deployment/paas"
canonicalSha256: "4b05caee3b53e204"
---

# Piattaforme PaaS {#paas}

Per quando preferisci la velocità di rilascio al controllo operativo.
Di seguito sono trattate tre opzioni diffuse. Tutte condividono la stessa impostazione di base:

1. Esegui il push del tuo Dockerfile.
2. Configura variabili d'ambiente e segreti.
3. Effettua il provisioning di Postgres + Redis gestiti dallo stesso provider.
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

Fly inietta automaticamente le variabili d'ambiente `DATABASE_URL` e `REDIS_URL` dalle
risorse collegate. Il volume persistente preserva
`~/.omnitron/` tra un deploy e l'altro.

Per configurazioni multi-region:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

La macchina di ogni region vede il Postgres/Redis locale (Fly
li replica). Per la modalità cluster di Omnitron, imposta `cluster.peers`
sui nomi DNS interni di Fly.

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

Railway esegue il probe sulla porta pubblicata, quindi `healthcheckPath` deve puntare
a una route sul trasporto HTTP dell'app — ovvero **`/health`** (JSON
`{"status":"online"}`), non `/healthz`. La route `/healthz` esiste
solo sulla porta separata delle metriche del daemon (`9803`).

Flusso di lavoro:

1. Esegui il push del repository su GitHub.
2. Esegui `railway up` oppure connetti tramite dashboard.
3. Aggiungi Postgres + Redis dai template di Railway (un clic ciascuno).
4. Imposta `JWT_SECRET` tramite la dashboard.
5. Railway rileva automaticamente il Dockerfile ed esegue il deploy.

Variabili d'ambiente (iniettate automaticamente):

- `DATABASE_URL` — dal servizio Postgres collegato
- `REDIS_URL` — dal servizio Redis collegato
- `PORT` — assegnata da Railway. Omnitron non legge `PORT`; ogni
  processo dichiara una porta esplicita nel proprio `transports.http.port`
  (ad es. `3001`). Fissa la porta pubblicata su quel valore, oppure imposta la
  porta nella configurazione del processo tramite un template che legge una variabile d'ambiente definita da te.

Per i volumi persistenti (stato di Omnitron), aggiungi un Volume nella
dashboard, montalo in `/var/lib/omnitron` e imposta `OMNITRON_HOME` sullo
stesso percorso affinché il daemon scriva il proprio stato direttamente in quel volume.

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

Render gestisce il resto. `generateValue: true` genera un segreto JWT
al primo deploy.

## Pattern comuni tra i PaaS {#common-patterns-across-paas}

### Comando di avvio {#boot-command}

Sempre:

```bash
pnpm omnitron up --foreground
```

`--foreground` mantiene Node collegato in primo piano in modo che il supervisore PaaS veda un
processo attivo; il daemon assume la gestione dei segnali.

### Percorso di health check {#health-check-path}

Per un controllo sulla **porta pubblicata dell'app**, usa `/health` —
il trasporto HTTP di Titan restituisce `200` `{"status":"online"}`
su quel percorso. `/healthz` in stile Prometheus (risposta semplice `200 ok`) esiste
solo sulla **porta delle metriche del daemon** (`9803`); usala con un controllo
che supporti la porta (su Fly `[checks]`) se il tuo PaaS lo consente.
Né `/readyz` né una route HTTP di readiness sono disponibili di
default — consulta [la nota su k8s](./kubernetes.md#per-app-deployment) per
aggiungerne una tramite `customRoutes`.

### Volume persistente {#persistent-volume}

Monta un volume ad es. in `/var/lib/omnitron` e imposta `OMNITRON_HOME` sullo
stesso percorso così che lo stato del daemon (PID, stato SQLite,
archivio dei segreti) persista senza riutilizzare la `HOME` di login. Senza di esso, ogni
deploy avvia un daemon nuovo — accettabile per workload stateless, ma fa perdere la cronologia di uptime e
i segreti al riavvio.

### Segreti {#secrets}

Sempre tramite il gestore dei segreti del PaaS. Mai in `omnitron.config.ts`
o `config/default.json`.

### Migrazioni del database {#database-migrations}

La maggior parte dei PaaS supporta un comando di "pre-deploy" o "release":

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

Usa il comando autonomo `omnitron migrate up --config <file>` per i comandi di release
containerizzati senza daemon. Viene eseguito una volta per deploy, prima che la nuova immagine riceva
traffico.

### Scalabilità {#scaling}

| PaaS | Modalità |
| ---- | -------- |
| Fly | `fly scale count N --region X` |
| Railway | Slider nella dashboard (repliche) |
| Render | Basato sul piano; auto-scaling sui piani a pagamento |

Lo scaling dei PaaS è **orizzontale** (più pod). Lo scaling a livello di
Omnitron (pool di worker all'interno di un pod) viene configurato **per processo**
in `defineSystem` — imposta `instances` su un processo e assegnagli un
blocco `scaling` (`{ strategy, maxInstances, targetCPU, ... }`).
Non esiste un blocco `scaling` a livello di app.

### Log {#logs}

Ogni PaaS aggrega lo stdout del container. Per la produzione:

- **Fly** — `fly logs` per il tail in tempo reale; invia a Datadog/Logtail.
- **Railway** — tail in tempo reale da dashboard; webhook verso un aggregatore
  di log esterno.
- **Render** — tail in tempo reale da dashboard; streaming dei log verso S3/SIEM.

Imposta `logging.level` su `'info'` in produzione; `'debug'` solo
per analisi circoscritte nel tempo.

## Multi-app su un unico servizio PaaS {#multi-app-on-one-paas-service}

Un singolo daemon Omnitron può supervisionare più app Titan in
un unico container. Configura in `omnitron.config.ts`:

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

Poi esponi le porte per ciascuna app tramite la configurazione multi-porta del PaaS (Fly) o
tramite più servizi (Railway).

Il deploy in un singolo container è più economico ma perde isolamento —
tutte le app condividono le risorse del container.

## Limitazioni dei PaaS {#paas-limitations}

- **Effimerità del filesystem** — senza volumi espliciti,
  `~/.omnitron/` viene azzerato a ogni deploy. I volumi sono obbligatori
  in produzione.
- **Hosting PostgreSQL** — il Postgres gestito su ciascun PaaS è
  adeguato per centinaia di req/s. Per dati su scala TB, passa ad AWS RDS
  o GCP Cloud SQL.
- **Limiti di calcolo** — i piani tariffari dei PaaS limitano CPU e RAM. I workload
  pesanti li superano rapidamente.
- **Modalità cluster** — i pattern cluster e fleet di Omnitron presuppongono
  daemon longevi con indirizzi noti. I PaaS spesso
  riprogrammamo i container su host diversi. Usa invece un daemon a nodo singolo
  per region con Postgres e Redis gestiti.

Per un maggiore controllo, consulta [Kubernetes](./kubernetes.md) o
[Docker Compose su una VM](./docker.md).

## Ordine di grandezza dei costi {#cost-rough-order}

Indicativamente al mese per una piccola configurazione di produzione:

| PaaS | Compute + DB + Redis | Totale |
| ---- | ---------------------- | ------ |
| Fly | CPU condivisa, 2 GB + DB piccolo + Redis piccolo | $30–60 |
| Railway | piano starter + DB + Redis | $20–50 |
| Render | piano standard + DB + Redis | $50–100 |

Le cifre variano molto in base al traffico. I PaaS danno il meglio nella fascia
$0–$300/mese; oltre quella soglia, Kubernetes diventa competitivo sui costi.

## Vedi anche {#see-also}

- [Docker Compose](./docker.md) — alternativa su singolo host
- [Kubernetes](./kubernetes.md) — quando il PaaS non basta più
- [Bare-metal](./bare-metal.md) — opzione su server proprio
- [Configurazione](./../omnitron/configuration.md)
