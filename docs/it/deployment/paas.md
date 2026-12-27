---
sidebar_position: 4
id: "it/deployment/paas"
slug: "/it/docs/deployment/paas"
title: "Piattaforme PaaS (Fly.io / Railway / Render)"
description: "Deploy su PaaS preconfigurati per arrivare rapidamente in produzione."
locale: "it"
canonicalId: "deployment/paas"
canonicalSha256: "0af23db4f55f026d"
---

# PaaS {#paas}

Quando si privilegia la velocità di rilascio rispetto al controllo operativo. Di seguito sono illustrate tre opzioni diffuse. Tutte seguono lo stesso schema:

1. Effettua il push del Dockerfile.
2. Configura le variabili d'ambiente e i secret.
3. Esegui il provisioning di Postgres e Redis gestiti dallo stesso provider.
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

Per configurazioni multi-regione:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

La macchina di ciascuna regione vede le istanze locali di Postgres/Redis (replicate da Fly). Per la modalità cluster di Omnitron, imposta `cluster.peers` sui nomi DNS interni di Fly.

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

Railway effettua i probe sulla porta esposta, quindi `healthcheckPath` deve puntare a una route sul trasporto HTTP dell'applicazione, ovvero **`/health`** (JSON `{"status":"online"}`), non `/healthz`. La route `/healthz` esiste solo sulla porta separata dedicata alle metriche del daemon (`9803`).

Flusso di lavoro:

1. Effettua il push del repository su GitHub.
2. Esegui `railway up` oppure collegalo tramite la dashboard.
3. Aggiungi Postgres e Redis dai template di Railway (un clic ciascuno).
4. Imposta `JWT_SECRET` tramite la dashboard.
5. Railway rileva automaticamente il Dockerfile ed esegue il deploy.

Variabili d'ambiente (iniettate automaticamente):

- `DATABASE_URL` — dall'istanza Postgres collegata
- `REDIS_URL` — dall'istanza Redis collegata
- `PORT` — assegnata da Railway. Omnitron non legge `PORT`; ciascun processo dichiara una porta esplicita nel proprio `transports.http.port` (ad es. `3001`). Fissa la porta esposta su quel valore oppure inserisci la porta nella configurazione del processo tramite template a partire da una variabile d'ambiente impostata manualmente.

Per i volumi persistenti (stato di Omnitron), aggiungi un Volume nella dashboard, montalo in `/var/lib/omnitron` e imposta `HOME` sullo stesso percorso in modo che il daemon vi salvi il proprio stato `~/.omnitron`.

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

Render gestisce tutto il resto. `generateValue: true` genera un secret JWT al primo deploy.

## Pattern comuni tra le PaaS {#common-patterns-across-paas}

### Comando di avvio {#boot-command}

Sempre:

```bash
pnpm omnitron up --foreground
```

`--foreground` mantiene Node collegato in primo piano affinché il supervisor della PaaS rilevi un processo in esecuzione; il daemon assume il controllo della gestione dei segnali.

### Percorso per l'health check {#health-check-path}

Per un controllo sulla **porta esposta dell'app**, usa `/health` — il trasporto HTTP di Titan restituisce `200` `{"status":"online"}` su tale endpoint. L'endpoint in stile Prometheus `/healthz` (`200 ok` in testo semplice) è disponibile solo sulla **porta delle metriche del daemon** (`9803`); usalo con un controllo specifico per porta (`[checks]` di Fly) se la tua PaaS lo consente. Né `/readyz` né una route HTTP di readiness sono disponibili out of the box — consulta la [nota per Kubernetes](./kubernetes.md#per-app-deployment) per aggiungerne una tramite `customRoutes`.

### Volume persistente {#persistent-volume}

Monta un volume, ad esempio, in `/var/lib/omnitron` e imposta `HOME` sullo stesso percorso in modo che `~/.omnitron` del daemon (PID, stato SQLite, archivio dei secret) persista. Senza di esso, ogni deploy avvia un daemon nuovo da zero — accettabile per carichi stateless, ma comporta la perdita della cronologia di uptime e dei secret al riavvio.

### Secret {#secrets}

Sempre tramite il secret manager della PaaS. Mai in `omnitron.config.ts` o `config/default.json`.

### Migrazioni del database {#database-migrations}

La maggior parte delle PaaS supporta un comando di "pre-deploy" o "release":

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron infra migrate"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

Viene eseguito una volta per deploy, prima che la nuova immagine riceva traffico.

### Scalabilità {#scaling}

| PaaS | Come |
| ---- | ---- |
| Fly | `fly scale count N --region X` |
| Railway | Cursore nella dashboard (repliche) |
| Render | Basato sul piano; auto-scaling sui piani a pagamento |

Lo scaling a livello di PaaS è **orizzontale** (più pod). Lo scaling a livello di Omnitron (pool di worker all'interno di un pod) viene configurato **per singolo processo** in `defineSystem` — imposta `instances` su un processo e assegnagli un blocco `scaling` (`{ strategy, maxInstances, targetCPU, ... }`). Non esiste un blocco `scaling` a livello di applicazione.

### Log {#logs}

Ciascuna PaaS aggrega lo stdout dei container. Per la produzione:

- **Fly** — `fly logs` per il live tail; invia a Datadog/Logtail.
- **Railway** — live tail dalla dashboard; webhook verso un aggregatore di log esterno.
- **Render** — live tail dalla dashboard; flussi di log verso S3/SIEM.

Imposta `logging.level` su `'info'` in produzione; usa `'debug'` solo per indagini circoscritte nel tempo.

## Più app su un unico servizio PaaS {#multi-app-on-one-paas-service}

Un singolo daemon Omnitron può supervisionare più app Titan in un unico container. Configuralo in `omnitron.config.ts`:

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

Esponi quindi le porte per ciascuna app tramite la configurazione multi-porta della PaaS (Fly) o tramite più servizi (Railway).

Il deploy in un singolo container è più economico ma sacrifica l'isolamento: tutte le app condividono le risorse del container.

## Limitazioni delle PaaS {#paas-limitations}

- **Effimerità del filesystem** — senza volumi espliciti, `~/.omnitron/` viene azzerato ad ogni deploy. I volumi sono obbligatori in produzione.
- **Hosting PostgreSQL** — il Postgres gestito su ciascuna PaaS è adeguato fino a centinaia di req/s. Per volumi di dati su scala di TB, passa ad AWS RDS / GCP Cloud SQL.
- **Limiti di calcolo** — i piani tariffari delle PaaS impongono tetti a CPU e RAM. I carichi di lavoro intensivi li superano rapidamente.
- **Modalità cluster** — i pattern cluster e fleet di Omnitron presuppongono daemon longevi con indirizzi noti. Le PaaS spesso ripianificano i container su host diversi. Usa invece un daemon a nodo singolo per regione con Postgres e Redis gestiti.

Per un maggiore controllo, consulta [Kubernetes](./kubernetes.md) o [Docker Compose su una VM](./docker.md).

## Ordine di grandezza dei costi {#cost-rough-order}

Costi indicativi mensili per una piccola configurazione di produzione:

| PaaS | Compute + DB + Redis | Totale |
| ---- | -------------------- | ------ |
| Fly | CPU condivisa, 2 GB + DB small + Redis small | $30–60 |
| Railway | piano starter + DB + Redis | $20–50 |
| Render | piano standard + DB + Redis | $50–100 |

Le cifre variano notevolmente in base al traffico. Le PaaS danno il meglio nella fascia $0–$300/mese; oltre tale soglia, Kubernetes diventa competitivo sui costi.

## Vedi anche {#see-also}

- [Docker Compose](./docker.md) — alternativa su singolo host
- [Kubernetes](./kubernetes.md) — quando la PaaS non basta più
- [Bare-metal](./bare-metal.md) — opzione su server proprietario
- [Configurazione](./../omnitron/configuration.md)
