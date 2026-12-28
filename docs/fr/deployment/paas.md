---
sidebar_position: 4
id: "fr/deployment/paas"
slug: "/fr/docs/deployment/paas"
title: "Plateformes PaaS (Fly.io / Railway / Render)"
description: "Déploiements PaaS prêts à l'emploi pour une mise en production rapide."
locale: "fr"
canonicalId: "deployment/paas"
canonicalSha256: "4b05caee3b53e204"
---

# Plateformes PaaS {#paas}

Pour privilégier la rapidité de mise en production plutôt que le contrôle opérationnel.
Trois options populaires sont présentées ci-dessous. Toutes suivent le même schéma :

1. Poussez votre Dockerfile.
2. Configurez les variables d'environnement / secrets.
3. Provisionnez des instances managées Postgres + Redis chez le même fournisseur.
4. C'est terminé.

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

Fly injecte automatiquement les variables d'environnement `DATABASE_URL` et `REDIS_URL` à partir
des ressources attachées. Le volume persistant conserve
`~/.omnitron/` d'un déploiement à l'autre.

Pour le mode multi-région :

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

La machine de chaque région accède aux instances Postgres/Redis locales (Fly
les réplique). Pour le mode cluster d'Omnitron, définissez `cluster.peers`
avec les noms DNS internes de Fly.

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

Railway sonde le port publié ; `healthcheckPath` doit donc cibler
une route du transport HTTP de l'application — il s'agit de **`/health`** (JSON
`{"status":"online"}`), et non de `/healthz`. La route `/healthz` n'existe
que sur le port de métriques distinct du démon (`9803`).

Procédure :

1. Poussez le dépôt sur GitHub.
2. Exécutez `railway up` ou connectez le dépôt depuis le tableau de bord.
3. Ajoutez Postgres + Redis depuis les modèles Railway (en un clic chacun).
4. Définissez `JWT_SECRET` via le tableau de bord.
5. Railway détecte automatiquement le Dockerfile et déploie.

Variables d'environnement (injectées automatiquement) :

- `DATABASE_URL` — fournie par l'instance Postgres liée
- `REDIS_URL` — fournie par l'instance Redis liée
- `PORT` — attribué par Railway. Omnitron ne lit pas `PORT` ; chaque
  processus déclare un port explicite dans son `transports.http.port`
  (par ex. `3001`). Fixez le port publié sur cette valeur, ou injectez le
  port dans la configuration du processus à partir d'une variable d'environnement que vous définissez vous-même.

Pour les volumes persistants (état d'Omnitron), ajoutez un volume dans le
tableau de bord, montez-le sur `/var/lib/omnitron` et définissez `OMNITRON_HOME` sur le
même chemin afin que le démon écrive son état directement dans ce volume.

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

Render s'occupe du reste. `generateValue: true` génère un secret
JWT lors du premier déploiement.

## Pratiques communes aux PaaS {#common-patterns-across-paas}

### Commande de démarrage {#boot-command}

Toujours :

```bash
pnpm omnitron up --foreground
```

`--foreground` maintient Node attaché afin que le superviseur PaaS voie un
processus actif ; le démon prend en charge la gestion des signaux.

### Chemin de contrôle de santé {#health-check-path}

Pour un contrôle sur le **port publié de l'application**, utilisez `/health` —
le transport HTTP de Titan y renvoie `200` `{"status":"online"}`.
La route `/healthz` au format Prometheus (simple `200 ok`) n'existe
que sur le **port de métriques du démon** (`9803`) ; ciblez-la avec un
contrôle prenant en charge le port (Fly `[checks]`) si votre PaaS le permet.
Ni `/readyz` ni aucune route HTTP de disponibilité n'existent par
défaut — consultez la [note Kubernetes](./kubernetes.md#per-app-deployment) pour
en ajouter une via `customRoutes`.

### Volume persistant {#persistent-volume}

Montez un volume, par exemple sur `/var/lib/omnitron`, et définissez `OMNITRON_HOME` sur
ce même chemin afin que l'état du démon (PID, état SQLite,
coffre de secrets) persiste sans détourner le répertoire `HOME` de connexion. Sans cela, chaque
déploiement repart d'un démon vierge — ce qui convient aux charges sans état, mais entraîne la perte de l'historique de disponibilité et des
secrets au redémarrage.

### Secrets {#secrets}

Passez toujours par le gestionnaire de secrets du PaaS. Jamais dans `omnitron.config.ts`
ni dans `config/default.json`.

### Migrations de base de données {#database-migrations}

La plupart des PaaS prennent en charge une commande de « pre-deploy » ou de « release » :

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

Utilisez la commande autonome `omnitron migrate up --config <file>` pour les commandes de release
conteneurisées sans démon. Elle s'exécute une fois par déploiement, avant que la nouvelle image ne reçoive du
trafic.

### Mise à l'échelle {#scaling}

| PaaS | Méthode |
| ---- | --- |
| Fly | `fly scale count N --region X` |
| Railway | Curseur dans le tableau de bord (réplicas) |
| Render | Selon le forfait ; mise à l'échelle automatique sur les offres payantes |

La mise à l'échelle du PaaS est **horizontale** (davantage de pods). La mise à l'échelle
au niveau d'Omnitron (pools de workers au sein d'un pod) est configurée **par processus**
dans `defineSystem` — définissez `instances` sur un processus et ajoutez-lui un
bloc `scaling` (`{ strategy, maxInstances, targetCPU, ... }`).
Il n'existe pas de bloc `scaling` au niveau de l'application.

### Journaux {#logs}

Chaque PaaS agrège la sortie standard des conteneurs. Pour la production :

- **Fly** — `fly logs` pour le suivi en direct ; envoi vers Datadog/Logtail.
- **Railway** — Suivi en direct depuis le tableau de bord ; webhook vers un agrégateur
  de journaux externe.
- **Render** — Suivi en direct depuis le tableau de bord ; flux de journaux vers S3/SIEM.

Définissez `logging.level` sur `'info'` en production ; utilisez `'debug'` uniquement
pour des investigations limitées dans le temps.

## Multi-application sur un même service PaaS {#multi-app-on-one-paas-service}

Un seul démon Omnitron peut superviser plusieurs applications Titan dans
un même conteneur. Configurez cela dans `omnitron.config.ts` :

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

Exposez ensuite les ports de chacune via la configuration multi-port du PaaS (Fly) ou
plusieurs services (Railway).

Le déploiement dans un conteneur unique est moins coûteux, mais réduit l'isolation —
toutes les applications partagent les ressources du conteneur.

## Limites des PaaS {#paas-limitations}

- **Caractère éphémère du système de fichiers** — sans volumes explicites,
  `~/.omnitron/` est réinitialisé à chaque déploiement. Les volumes sont obligatoires
  en production.
- **Hébergement PostgreSQL** — le service Postgres managé de chaque PaaS
  convient pour des centaines de req/s. Pour des volumes de données à l'échelle du To, migrez vers AWS RDS
  / GCP Cloud SQL.
- **Limites de calcul** — les paliers tarifaires des PaaS plafonnent le CPU / la RAM. Les charges
  lourdes finissent par les dépasser.
- **Mode cluster** — les architectures cluster + flotte d'Omnitron supposent
  des démons à longue durée de vie dotés d'adresses connues. Les PaaS replanifient souvent
  les conteneurs sur différents hôtes. Utilisez plutôt un démon à nœud unique
  par région avec des instances managées Postgres / Redis.

Pour plus de contrôle, consultez [Kubernetes](./kubernetes.md) ou
[Docker Compose sur une VM](./docker.md).

## Ordre de grandeur des coûts {#cost-rough-order}

Coût approximatif par mois pour une petite configuration de production :

| PaaS | Calcul + BDD + Redis | Total |
| ---- | ---------------------- | ----- |
| Fly | CPU partagé, 2 Go + petite BDD + petit Redis | 30–60 $ |
| Railway | palier Starter + BDD + Redis | 20–50 $ |
| Render | forfait Standard + BDD + Redis | 50–100 $ |

Les montants varient fortement selon le trafic. Les PaaS excellent dans la tranche de 0 à 300 $/mois ;
au-delà, Kubernetes devient plus compétitif en termes de coûts.

## Voir aussi {#see-also}

- [Docker Compose](./docker.md) — alternative sur hôte unique
- [Kubernetes](./kubernetes.md) — lorsque les PaaS ne suffisent plus
- [Serveur dédié (Bare-metal)](./bare-metal.md) — option sur vos propres serveurs
- [Configuration](./../omnitron/configuration.md)
