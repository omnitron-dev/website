---
sidebar_position: 4
id: "fr/deployment/paas"
slug: "/fr/docs/deployment/paas"
title: "Plateformes PaaS (Fly.io / Railway / Render)"
description: "Déploiements PaaS clé en main pour une mise en production rapide."
locale: "fr"
canonicalId: "deployment/paas"
canonicalSha256: "0af23db4f55f026d"
---

# Plateformes PaaS {#paas}

À privilégier lorsque vous recherchez la rapidité de mise en production plutôt que le contrôle opérationnel.
Trois options populaires sont présentées ci-dessous. Toutes suivent le même schéma :

1. Poussez votre Dockerfile.
2. Configurez les variables d'environnement et les secrets.
3. Provisionnez des services Postgres + Redis managés auprès du même fournisseur.
4. C'est prêt.

## Fly.io {#flyio}

`fly.toml` :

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

Fly injecte automatiquement les variables d'environnement `DATABASE_URL` et `REDIS_URL` à partir des ressources associées. Un volume persistant conserve `~/.omnitron/` d'un déploiement à l'autre.

Pour le multi-région :

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

La machine de chaque région accède aux instances locales de Postgres et Redis (Fly assure leur réplication). Pour le mode cluster d'Omnitron, définissez `cluster.peers` avec les noms DNS internes de Fly.

## Railway {#railway}

`railway.json` :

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

Railway sonde le port publié ; `healthcheckPath` doit donc pointer vers une route exposée par le transport HTTP de l'application — il s'agit de **`/health`** (JSON `{"status":"online"}`), et non `/healthz`. La route `/healthz` n'existe que sur le port de métriques distinct du démon (`9803`).

Flux de travail :

1. Poussez le dépôt sur GitHub.
2. Exécutez `railway up` ou connectez le dépôt depuis le tableau de bord.
3. Ajoutez Postgres et Redis depuis les modèles Railway (en un clic chacun).
4. Définissez `JWT_SECRET` depuis le tableau de bord.
5. Railway détecte automatiquement le Dockerfile et lance le déploiement.

Variables d'environnement (injectées automatiquement) :

- `DATABASE_URL` — fournie par l'instance Postgres liée
- `REDIS_URL` — fournie par l'instance Redis liée
- `PORT` — attribué par Railway. Omnitron ne lit pas `PORT` ; chaque processus déclare un port explicite dans `transports.http.port` (par ex. `3001`). Fixez le port publié sur cette valeur, ou injectez le port dans la configuration du processus à partir d'une variable d'environnement que vous définissez vous-même.

Pour les volumes persistants (état d'Omnitron), ajoutez un Volume dans le tableau de bord, montez-le sur `/var/lib/omnitron` et définissez `HOME` sur ce même chemin afin que le démon y écrive son état `~/.omnitron`.

## Render {#render}

`render.yaml` :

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

Render s'occupe du reste. `generateValue: true` génère un secret JWT lors du premier déploiement.

## Modèles courants sur les plateformes PaaS {#common-patterns-across-paas}

### Commande de démarrage {#boot-command}

Toujours :

```bash
pnpm omnitron up --foreground
```

`--foreground` maintient Node attaché au premier plan afin que le superviseur PaaS voie un processus actif ; le démon prend ensuite en charge la gestion des signaux.

### Chemin de vérification d'état {#health-check-path}

Pour une vérification sur le **port publié de l'application**, utilisez `/health` — le transport HTTP de Titan y renvoie `200` `{"status":"online"}`. La route `/healthz` de style Prometheus (texte brut `200 ok`) n'est exposée que sur le **port de métriques du démon** (`9803`) ; ciblez-la avec une vérification prenant en charge le port (`[checks]` sur Fly) si votre PaaS le permet. Ni `/readyz` ni aucune route HTTP de disponibilité (`readiness`) n'existent par défaut — consultez la [note Kubernetes](./kubernetes.md#per-app-deployment) pour en ajouter une via `customRoutes`.

### Volume persistant {#persistent-volume}

Montez un volume, par exemple sur `/var/lib/omnitron`, et définissez `HOME` sur le même chemin afin que le répertoire `~/.omnitron` du démon (PID, état SQLite, magasin de secrets) soit conservé. Sans cela, chaque déploiement repart d'un démon vierge — ce qui convient aux charges sans état, mais entraîne la perte de l'historique de disponibilité et des secrets au redémarrage.

### Secrets {#secrets}

Passez toujours par le gestionnaire de secrets du PaaS. Ne les placez jamais dans `omnitron.config.ts` ou `config/default.json`.

### Migrations de base de données {#database-migrations}

La plupart des PaaS prennent en charge une commande de « pre-deploy » ou de « release » :

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron infra migrate"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

Elle s'exécute une fois par déploiement, avant que la nouvelle image ne reçoive du trafic.

### Mise à l'échelle {#scaling}

| PaaS | Méthode |
| ---- | ------- |
| Fly | `fly scale count N --region X` |
| Railway | Curseur du tableau de bord (réplicas) |
| Render | Selon le forfait ; mise à l'échelle automatique sur les forfaits payants |

La mise à l'échelle du PaaS est **horizontale** (davantage de pods). La mise à l'échelle au niveau d'Omnitron (pools de workers au sein d'un pod) se configure **par processus** dans `defineSystem` — définissez `instances` sur un processus et ajoutez-lui un bloc `scaling` (`{ strategy, maxInstances, targetCPU, ... }`). Il n'existe pas de bloc `scaling` au niveau de l'application.

### Journaux {#logs}

Chaque PaaS agrège la sortie standard (`stdout`) des conteneurs. Pour la production :

- **Fly** — `fly logs` pour le suivi en direct ; transférez vers Datadog/Logtail.
- **Railway** — suivi en direct dans le tableau de bord ; webhook vers un agrégateur de journaux externe.
- **Render** — suivi en direct dans le tableau de bord ; flux de journaux vers S3/SIEM.

Définissez `logging.level` sur `'info'` en production ; utilisez `'debug'` uniquement pour des investigations limitées dans le temps.

## Plusieurs applications sur un même service PaaS {#multi-app-on-one-paas-service}

Un seul démon Omnitron peut superviser plusieurs applications Titan dans un même conteneur. Configurez cela dans `omnitron.config.ts` :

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

Exposez ensuite les ports de chaque application via la configuration multi-port du PaaS (Fly) ou plusieurs services (Railway).

Le déploiement dans un conteneur unique est moins coûteux, mais réduit l'isolation — toutes les applications partagent les ressources du conteneur.

## Limites des PaaS {#paas-limitations}

- **Système de fichiers éphémère** — sans volumes explicites, `~/.omnitron/` est réinitialisé à chaque déploiement. Les volumes sont indispensables en production.
- **Hébergement PostgreSQL** — les instances Postgres managées de chaque PaaS conviennent jusqu'à quelques centaines de req/s. Pour des volumes de données de l'ordre du téraoctet, passez à AWS RDS ou GCP Cloud SQL.
- **Limites de calcul** — les paliers tarifaires des PaaS plafonnent le CPU et la RAM. Les charges de travail intensives finissent par les dépasser.
- **Mode cluster** — les modèles cluster et flotte d'Omnitron supposent des démons durables dotés d'adresses connues. Les PaaS replanifient souvent les conteneurs sur des hôtes différents. Utilisez plutôt un démon mono-nœud par région avec des services Postgres et Redis managés.

Pour plus de contrôle, consultez [Kubernetes](./kubernetes.md) ou [Docker Compose sur une VM](./docker.md).

## Ordre de grandeur des coûts {#cost-rough-order}

Coût mensuel approximatif pour une petite configuration de production :

| PaaS | Calcul + BDD + Redis | Total |
| ---- | -------------------- | ----- |
| Fly | CPU partagé, 2 Go + petite BDD + petit Redis | 30–60 $ |
| Railway | Palier de démarrage + BDD + Redis | 20–50 $ |
| Render | Forfait standard + BDD + Redis | 50–100 $ |

Ces montants varient fortement selon le trafic. Les PaaS excellent dans la tranche de 0 à 300 $/mois ; au-delà, Kubernetes devient plus compétitif.

## Voir aussi {#see-also}

- [Docker Compose](./docker.md) — alternative mono-hôte
- [Kubernetes](./kubernetes.md) — lorsque le PaaS ne suffit plus
- [Bare-metal](./bare-metal.md) — option sur serveur dédié
- [Configuration](./../omnitron/configuration.md)
