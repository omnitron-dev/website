---
sidebar_position: 4
id: "it/deployment/paas"
slug: "/it/docs/deployment/paas"
title: "Piattaforme PaaS (Fly.io / Railway / Render)"
description: "Deploy PaaS preconfigurati per andare in produzione rapidamente."
locale: "it"
canonicalId: "deployment/paas"
canonicalSha256: "256b0bace93c7371"
---

# PaaS {#paas}

Ideale quando si privilegia la rapidità di rilascio rispetto al controllo operativo.
Di seguito sono analizzate tre opzioni diffuse, tutte basate sullo stesso schema:

1. Esegui il push del tuo Dockerfile.
2. Configura le variabili d'ambiente e i secret.
3. Effettua il provisioning di Postgres e Redis gestiti dallo stesso provider.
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
  # lives on port 9803, which is loopback-only (127.0.0.1) in v0.4.51.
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

Fly inietta automaticamente le variabili d'ambiente `DATABASE_URL` e `REDIS_URL` dalle
risorse collegate. Il volume persistente preserva
`~/.omnitron/` tra un deploy e l'altro.

Per configurazioni multi-region:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

Le macchine di ciascuna region vedono il Postgres/Redis locale (Fly
li replica). Per la modalità cluster di Omnitron, configura il coordinamento
autorevole basato su PostgreSQL (`cluster.discovery: 'postgres'`, `clusterId`, `recipientId` e
`OMNITRON_CLUSTER_DATABASE_URL` che punta al nodo primario scrivibile — il meccanismo legacy
di voting tramite `cluster.peers` non è supportato; consulta [Cluster](../omnitron/cluster.md)).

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

Railway interroga la porta pubblicata, quindi `healthcheckPath` deve puntare
a una route sul trasporto HTTP dell'app, ovvero **`/health`** (JSON
`{"status":"online"}`), non `/healthz`. La route `/healthz` esiste
soltanto sulla porta separata delle metriche del daemon (`9803`).

Flusso di lavoro:

1. Esegui il push del repository su GitHub.
2. Esegui `railway up` oppure collega il repository tramite dashboard.
3. Aggiungi Postgres + Redis dai template di Railway (un clic ciascuno).
4. Imposta `JWT_SECRET` e `OMNITRON_DATABASE_URL` (usando la stringa di connessione del Postgres collegato) tramite la dashboard.
5. Railway rileva automaticamente il Dockerfile ed esegue il deploy.

Variabili d'ambiente (iniettate automaticamente):

- `DATABASE_URL` — dal Postgres collegato
- `REDIS_URL` — dal Redis collegato
- `PORT` — assegnata da Railway. Omnitron non legge `PORT`; ciascun
  processo dichiara una porta esplicita nel proprio `transports.http.port`
  (es. `3001`). Fissa la porta pubblicata su quel valore, oppure inserisci la
  porta tramite template nella configurazione del processo a partire da una variabile d'ambiente impostata manualmente.

Per i volumi persistenti (stato di Omnitron), aggiungi un Volume nella
dashboard, montalo su `/var/lib/omnitron` e imposta `OMNITRON_HOME` allo
stesso percorso in modo che il daemon scriva il proprio stato direttamente in quel volume.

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

Render gestisce tutto il resto. `generateValue: true` genera un secret JWT
al primo deploy.

## Pattern comuni tra le piattaforme PaaS {#common-patterns-across-paas}

### Comando di avvio {#boot-command}

Usa sempre:

```bash
pnpm omnitron up --foreground --master --no-infra
```

`--foreground` mantiene Node collegato al processo principale in modo che il supervisore PaaS veda un
processo attivo e il daemon gestisca i segnali di sistema; `--master`
evita l'uscita al primo avvio in assenza di TTY su un volume `OMNITRON_HOME` appena creato;
`--no-infra` salta il provisioning locale di Docker quando sono collegati Postgres gestito
(fornito tramite `OMNITRON_DATABASE_URL`) e Redis.

### Percorso di health check {#health-check-path}

Per un controllo sulla **porta pubblicata dell'app**, usa `/health` —
il trasporto HTTP di Titan restituisce `200` `{"status":"online"}`
a quell'endpoint. L'endpoint `/healthz` in stile Prometheus (semplice `200 ok`) risiede
solo sulla **porta delle metriche del daemon** (`9803`), che nella versione `v0.4.51` è impostata in modo fisso
su loopback (`127.0.0.1`) e risulta quindi irraggiungibile dai
controlli esterni sulle porte della PaaS — punta sempre alla route `/health` dell'app.
Né `/readyz` né una route HTTP di readiness esistono in modo
predefinito — consulta la [nota su k8s](./kubernetes.md#per-app-deployment) per
aggiungerne una tramite `customRoutes`.

### Volume persistente {#persistent-volume}

Monta un volume ad esempio su `/var/lib/omnitron` e imposta `OMNITRON_HOME` sullo
stesso percorso affinché lo stato del daemon (PID, stato SQLite,
archivio dei secret) persista senza riutilizzare la `HOME` di login. Senza di esso, ogni
deploy avvia un daemon pulito — adatto a workload stateless, ma fa perdere cronologia dell'uptime e
secret al riavvio.

### Secret {#secrets}

Gestiscili sempre tramite il secret manager della PaaS. Mai all'interno di `omnitron.config.ts`
o `config/default.json`.

### Migrazioni del database {#database-migrations}

La maggior parte delle PaaS supporta un comando "pre-deploy" o "release":

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

Usa il comando standalone `omnitron migrate up --config <file>` per i comandi di release
containerizzati senza daemon. Viene eseguito una volta per ogni deploy, prima che la nuova immagine riceva
traffico.

### Scalabilità {#scaling}

| PaaS | Modalità |
| ---- | -------- |
| Fly | `fly scale count N --region X` |
| Railway | Slider nella dashboard (repliche) |
| Render | Basata sul piano; auto-scaling sui piani a pagamento |

Lo scaling a livello di PaaS è **orizzontale** (più pod). Lo scaling a livello
di Omnitron (pool di worker all'interno di un pod) viene configurato **per singolo processo**
in `defineSystem` — imposta `instances` su un processo e assegnagli un
blocco `scaling` (`{ strategy, maxInstances, targetCPU, ... }`).
Non esiste un blocco `scaling` a livello di app.

### Log {#logs}

Ogni PaaS aggrega lo stdout del container. Per la produzione:

- **Fly** — `fly logs` per il live tail; invio verso Datadog/Logtail.
- **Railway** — Live tail dalla dashboard; webhook verso un aggregatore di log
  esterno.
- **Render** — Live tail dalla dashboard; stream dei log verso S3/SIEM.

Imposta `logging.level` su `'info'` in produzione; usa `'debug'` solo
per indagini limitate nel tempo.

## Più app su un unico servizio PaaS {#multi-app-on-one-paas-service}

Un singolo daemon Omnitron può supervisionare più app Titan all'interno di
un unico container. Configuralo in `omnitron.config.ts`:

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

Quindi esponi le porte per ciascuna app tramite la configurazione multi-porta della PaaS (Fly) oppure
tramite più servizi (Railway).

Il deploy in un singolo container è più economico ma riduce l'isolamento —
tutte le app condividono le risorse del container.

## Limitazioni delle PaaS {#paas-limitations}

- **Effimerità del filesystem** — senza volumi espliciti,
  `~/.omnitron/` viene azzerata a ogni deploy. I volumi sono obbligatori
  in produzione.
- **Hosting PostgreSQL** — il Postgres gestito su ciascuna PaaS è
  adeguato per centinaia di req/s. Per volumi di dati su scala TB, passa ad AWS RDS
  o GCP Cloud SQL.
- **Limiti di calcolo** — i livelli di tariffazione PaaS pongono un tetto a CPU e RAM. Carichi
  pesanti superano rapidamente questi limiti.
- **Modalità cluster** — i pattern cluster e fleet di Omnitron presuppongono
  daemon longevi con indirizzi noti. Le PaaS spesso
  riprogrammano i container su host diversi. Utilizza invece un daemon a nodo singolo
  per ogni region con Postgres / Redis gestiti.

Per un maggiore controllo, consulta [Kubernetes](./kubernetes.md) o
[Docker Compose su una VM](./docker.md).

## Ordine di grandezza dei costi {#cost-rough-order}

Indicativamente al mese per un piccolo ambiente di produzione:

| PaaS | Compute + DB + Redis | Totale |
| ---- | -------------------- | ------ |
| Fly | CPU condivisa, 2 GB + DB piccolo + Redis piccolo | $30–60 |
| Railway | piano starter + DB + Redis | $20–50 |
| Render | piano standard + DB + Redis | $50–100 |

Le cifre variano ampiamente in base al traffico. Le PaaS danno il meglio nella fascia
$0–$300/mese; oltre questa soglia, Kubernetes diventa competitivo sui costi.

## Vedi anche {#see-also}

- [Docker Compose](./docker.md) — alternativa su singolo host
- [Kubernetes](./kubernetes.md) — quando una PaaS non basta più
- [Bare-metal](./bare-metal.md) — opzione su server dedicati
- [Configurazione](./../omnitron/configuration.md)
