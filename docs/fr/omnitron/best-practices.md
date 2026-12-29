---
sidebar_position: 12
id: "fr/omnitron/best-practices"
slug: "/fr/docs/omnitron/best-practices"
title: "Bonnes pratiques en production"
description: "Modèles éprouvés dans de véritables déploiements Omnitron multi-applications."
locale: "fr"
canonicalId: "omnitron/best-practices"
canonicalSha256: "980d72cb0fcf4412"
---

# Bonnes pratiques en production {#production-best-practices}

Un écosystème Omnitron multi-applications fonctionnel est très différent d'un simple `defineSystem` de type « hello-world ». Cette page rassemble les modèles qui émergent lorsque vous exécutez plusieurs applications ensemble : authentification partagée, démarrage ordonné, infrastructure personnalisée, ordre d'arrêt gracieux, intégration de passerelle et la demi-douzaine de décisions pratiques qui font la différence entre « ça démarre » et « ça reste en ligne ».

Chaque exemple utilise des noms génériques (`auth`, `ledger`, `media`, `realtime`, `analytics`). Remplacez-les par les noms adaptés à votre domaine.

## Le fan-out à cinq applications {#the-five-app-fan-out}

Une forme de production courante : **une application détient l'identité** ; **N applications spécialisées lui délèguent l'authentification** via un JWT partagé. Chaque application spécialisée possède son propre plan de données (base de données, file d'attente, démon blockchain, stockage objet, websockets), mais fait confiance au service d'authentification central.

```mermaid
flowchart LR
  Client[Browser / mobile]
  Gateway[OpenResty<br/>gateway]
  Auth[App: auth<br/>identity, sessions, RBAC]
  Ledger[App: ledger<br/>payments + bookkeeping]
  Media[App: media<br/>object storage + transforms]
  Realtime[App: realtime<br/>websockets + presence]
  Analytics[App: analytics<br/>market data + aggregates]
  Redis[(Redis<br/>session registry)]
  PG[(Postgres<br/>per-app schemas)]

  Client --> Gateway
  Gateway --> Auth
  Gateway --> Ledger
  Gateway --> Media
  Gateway --> Realtime
  Gateway --> Analytics

  Auth -- writes sessions --> Redis
  Ledger -- reads sessions --> Redis
  Media -- reads sessions --> Redis
  Realtime -- reads sessions --> Redis
  Analytics -- reads sessions --> Redis

  Auth --> PG
  Ledger --> PG
  Media --> PG
  Realtime --> PG
  Analytics --> PG
```

Propriétés de cette architecture :

- **Une seule clé de signature**, un seul format de JWT : `auth` émet, toutes les autres vérifient.
- **La révocation de session est instantanée** car chaque backend vérifie le registre de sessions Redis à chaque appel.
- **Chaque application spécialisée monte en charge indépendamment** : seule `media` a besoin de plus de CPU lors des pics de téléversement.
- **L'application `auth` est marquée `critical: true`** ; les autres ne le sont généralement pas.

Un fichier `omnitron.config.ts` minimal pour cette architecture :

```typescript
export default defineEcosystem({
  project: 'platform',
  infrastructure: {
    services: {
      gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    },
    // postgres / redis / minio are auto-provisioned from app requirements
  },
  apps: [
    { name: 'auth',      bootstrap: './apps/auth/dist/bootstrap.js',      critical: true,
      watch: { directory: './apps/auth' } },
    { name: 'media',     bootstrap: './apps/media/dist/bootstrap.js',     dependsOn: ['auth'],
      startupTimeout: 90_000,  watch: { directory: './apps/media' } },
    { name: 'analytics', bootstrap: './apps/analytics/dist/bootstrap.js',
      watch: { directory: './apps/analytics' } },
    { name: 'ledger',    bootstrap: './apps/ledger/dist/bootstrap.js',    dependsOn: ['auth'],
      startupTimeout: 120_000, watch: { directory: './apps/ledger' } },
    { name: 'realtime',  bootstrap: './apps/realtime/dist/bootstrap.js',  dependsOn: ['auth'],
      watch: { directory: './apps/realtime' } },
  ],
  supervision: {
    strategy: 'one_for_one',
    maxRestarts: 5,
    window: 60_000,
    backoff: { type: 'exponential', initial: 1_000, max: 30_000, factor: 2 },
  },
  monitoring: { healthCheck: { interval: 15_000, timeout: 5_000 },
                metrics: { interval: 5_000, retention: 3_600 } },
  logging:    { level: 'info', maxSize: '50mb', maxFiles: 10, compress: true },
});
```

## Authentification partagée entre applications {#shared-authentication-across-apps}

Utilisez le [préréglage shared-session](../titan/modules/shared-session.md) plutôt que d'implémenter la validation des jetons, des sessions et des rôles dans chaque bootstrap. Un adaptateur d'espace de travail partagé câble l'émetteur de l'application, la hiérarchie des rôles et l'autorité de session canonique. L'autorité possède le schéma des comptes et lit les autorisations actuelles dans un instantané de base de données unique et cohérent. Les autres backends l'appellent via Netron avec un identifiant de service restreint à `sessions.resolve`.

```ts
import { createSharedSessionAuthManager }
  from '@omnitron-dev/titan-auth/preset/shared-session';
import { withAuthRLSContext, type AuthContext }
  from '@omnitron-dev/titan/netron/auth';

app.netron.configureAuth(createSharedSessionAuthManager({
  logger, jwtService,
  expectedIssuer: 'my-platform',
  sessionAuthority: lookupCurrentSessionAndGrants,
  roleExpander: applicationRoles.expandRoleSet,
}));

// Pass to the application's invocationWrapper option.
const invocationWrapper = (metadata: Map<string, unknown>, fn: () => Promise<unknown>) => {
  const auth = metadata.get('authContext') as AuthContext | undefined;
  // Anonymous calls receive an empty frame instead of inheriting outer authority.
  return withAuthRLSContext(auth ?? { userId: '', roles: [], permissions: [] }, fn);
};
```

Configurez des délais d'expiration et un nettoyage du cycle de vie pour le client d'autorité. Déployez son point de terminaison avant les consommateurs et prévoyez des instances redondantes pour la haute disponibilité. Une recherche auprès de l'autorité qui échoue refuse le trafic protégé avec un code 503 ; les autorisations mises en cache ne doivent pas transformer une panne en contournement de permissions. Les caches de signature restent indépendants des vérifications de session en direct.

### Liaison de jeton (`cnf.fp`) {#token-binding-cnffp}

Avec `cnfHmacSecret`, un jeton d'accès peut être lié à l'ID du jeton de rafraîchissement actif. L'adaptateur canonique renvoie cet ID depuis le même instantané que la session. Lorsqu'il disparaît ou change, la confirmation précédente est refusée. Le mode de compatibilité de registre ne peut pas fournir cette garantie pour les entrées héritées dépourvues d'ID de jeton de rafraîchissement, et le préréglage ne réécrit jamais lui-même les entrées du registre.

## Démarrage ordonné avec `dependsOn` {#ordered-startup-with-dependson}

Applications spécialisées qui ont besoin que l'application `auth` soit chaude avant de démarrer :

```typescript
apps: [
  { name: 'auth',     bootstrap: './apps/auth/dist/bootstrap.js',     critical: true },
  { name: 'media',    bootstrap: './apps/media/dist/bootstrap.js',    dependsOn: ['auth'] },
  { name: 'ledger',   bootstrap: './apps/ledger/dist/bootstrap.js',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/dist/bootstrap.js', dependsOn: ['auth'] },
]
```

L'orchestrateur attend que toutes les applications listées dans `dependsOn[]` se déclarent saines avant de démarrer l'application dépendante. L'arrêt inverse automatiquement cet ordre.

## Ajuster `startupTimeout` par application {#tuning-startuptimeout-per-app}

Les processus enfants en mode bootstrap ont par défaut un délai de démarrage de 60 s (`60_000` ms) (les applications `script` classiques ont par défaut 30 s / `30_000` ms). Les applications qui initialisent des ressources lourdes ont besoin de plus :

| Profil d'application | `startupTimeout` typique |
| -------------------- | ----------------------- |
| Service HTTP simple | 60 000 (défaut bootstrap ; 30 000 classique) |
| Préchauffage du processeur d'images + connexion S3 | 90 000 |
| Vérification de connexion RPC du portefeuille blockchain + amorçage | 120 000 |
| Préchauffage du fournisseur de cryptographie matérielle | 300 000 |

Définissez cette valeur par application dans `IEcosystemAppEntry.startupTimeout`. Si une application atteint le délai imparti sans se signaler prête, le superviseur le comptabilise comme un échec de démarrage et applique la politique de redémarrage.

## Processus worker au sein d'une application {#worker-processes-within-an-app}

`defineSystem` vous permet de répartir des workers en tant que processus distincts au sein de la même application :

```typescript
export default defineSystem({
  name: 'media',
  version: '1.0.0',
  processes: [
    {
      name: 'http',
      module: './app.module.js',
      critical: true,
      transports: { http: { port: 3002 } },
      topology: { access: ['ImageTransformWorker'] },   // ← consumes sibling
    },
    {
      name: 'image-transform',
      module: './workers/image-transform.module.js',
      critical: false,            // worker pool — don't kill the app if it dies
      startupTimeout: 30_000,
      health: { enabled: true, interval: 30_000 },
      topology: { expose: true }, // ← exposes ImageTransformWorker @Service
    },
    {
      name: 'thumbnail-generator',
      module: './workers/thumbnail.module.js',
      critical: false,
      health: { enabled: false }, // burst worker — no need for health probe
    },
  ],
});
```

Le modèle :
- Le processus **http** expose l'API publique ; il ne bloque jamais la boucle d'événements avec des tâches intensives en CPU.
- Le processus **image-transform** expose `ImageTransformWorker` via `@Service` ; `http` le consomme via `topology.access`.
- Le processus **thumbnail-generator** s'exécute comme un worker « fire-and-forget » : criticité faible, sans surcharge de sonde de santé.

Résultat : le travail intensif en CPU s'effectue hors de la boucle d'événements des requêtes ; les redémarrages du pool de workers ne font pas tomber la surface HTTP.

## Priorité d'arrêt {#shutdown-priority}

Lorsque le démon arrête les applications (`stopAll()`), l'ordre d'arrêt est régi uniquement par le graphe inversé de `dependsOn` (`resolveShutdownOrder`) : une application qui *dépend* d'une autre s'arrête **en premier**. (`IAppDefinition.shutdown.priority` est accepté et défini par défaut par `defineSystem()`, mais n'est pas lu par `stopAll()`.) Déclarez `dependsOn` dans `omnitron.config.ts` pour contrôler l'ordre de drainage, et conservez `shutdown.timeout` / `shutdown.drainConnections` sur `defineSystem` pour le drainage gracieux par application :

```typescript
// omnitron.config.ts — declare dependencies so shutdown reverses them:
// realtime depends on ledger → ledger depends on auth → shutdown order: realtime → ledger → auth
apps: [
  { name: 'auth',     bootstrap: './apps/auth/src/bootstrap.ts' },
  { name: 'ledger',   bootstrap: './apps/ledger/src/bootstrap.ts',   dependsOn: ['auth'] },
  { name: 'realtime', bootstrap: './apps/realtime/src/bootstrap.ts', dependsOn: ['ledger'] },
],
```

Heuristique : une application qui *dépend* d'une autre la déclare dans `dependsOn` afin qu'elle démarre **après** et s'arrête **avant** sa dépendance.

## Infrastructure personnalisée avec des variantes `networkMode` {#custom-infrastructure-with-networkmode-variants}

Lorsqu'une application a besoin d'un service que les préréglages ne couvrent pas (un moteur de recherche, un démon blockchain, un courtier de files d'attente personnalisé), déclarez-le dans le fichier `config/default.json` de l'application sous `omnitron.infrastructure` :

```jsonc
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "infrastructure": {
      "search": {
        "description": "Search engine for full-text indexing",
        "type": "daemon",
        "version": ">=8.10.0",
        "networkMode": "single-node",
        "ports": { "http": 9200, "transport": 9300 },
        "env": {
          "SEARCH_URL":      "http://${host}:${port:http}",
          "SEARCH_API_KEY":  "${secret:search_api_key}"
        },
        "secrets": {
          "search_api_key": { "secret": "search_api_key" }
        },
        "healthCheck": {
          "type": "command",
          "target": "curl -sf http://localhost:9200/_cluster/health",
          "interval": "30s", "timeout": "10s", "retries": 5, "startPeriod": "60s"
        },
        "startupTimeout": 120000,
        "docker": {
          "image": "elasticsearch:8.11.0",
          "environment": { "discovery.type": "single-node" },
          "resources": { "memory": "1G" },
          "variants": {
            "cluster": {
              "environment": { "cluster.name": "platform-search" },
              "resources":   { "memory": "4G", "memoryReservation": "2G" }
            }
          }
        },
        "bareMetal": {
          "systemdUnit": "elasticsearch",
          "dataDir": "/var/lib/elasticsearch",
          "user": "elasticsearch",
          "validateCommand": "elasticsearch --version"
        }
      }
    }
  }
}
```

Ce que cela apporte :
- Les piles de développement / test reçoivent automatiquement le conteneur Docker.
- Les piles de production pointent vers le service bare-metal via le bloc `bareMetal` + la surcharge par pile.
- L'application reçoit littéralement `SEARCH_URL=http://localhost:9200` et `SEARCH_API_KEY=<decrypted>` au démarrage.
- `networkMode: 'cluster'` bascule la configuration Docker lorsqu'une pile le déclare.

## Redis : un seul client, plusieurs bases de données logiques {#redis-one-client-many-logical-databases}

Évitez d'exécuter plusieurs conteneurs Redis. Une seule instance avec des clients nommés par domaine fonctionnel :

```typescript
// In your app:
const redisManager = await app.container.resolveAsync(REDIS_MANAGER);
const sessionRedis = redisManager.getClient('sessions');     // DB 0
const cacheRedis   = redisManager.getClient('cache');        // DB 1
const queueRedis   = redisManager.getClient('queue');        // DB 2
const ratelimitRedis = redisManager.getClient('ratelimit');  // DB 3
const locksRedis   = redisManager.getClient('locks');        // DB 4
```

Configurez les bases de données par client dans la configuration de l'application :

```jsonc
{
  "redis": {
    "clients": {
      "sessions":  { "db": 0 },
      "cache":     { "db": 1 },
      "queue":     { "db": 2 },
      "ratelimit": { "db": 3 },
      "locks":     { "db": 4 }
    }
  }
}
```

`sessions` est intentionnellement partagée entre tous les backends de l'architecture fan-out : chaque application lit dans la base 0 pour valider les sessions.

→ La répartition recommandée des bases est également documentée dans [la carte des modules titan-redis](../titan/modules/module-map.mdx#where-redis-sits).

## Réglage du transport HTTP par application {#per-app-http-transport-tuning}

Ajustement du transport HTTP par processus selon le cas d'usage :

```typescript
// Auth — short connections, fast turnaround
transports: { http: {
  port: 3001, host: '0.0.0.0', cors: true,
  requestTimeout: 30_000, keepAliveTimeout: 65_000, headersTimeout: 60_000,
}}

// Media — big uploads, long sessions
transports: { http: {
  port: 3002, host: '0.0.0.0', cors: true,
  requestTimeout: 300_000, keepAliveTimeout: 65_000, headersTimeout: 60_000,
  maxRequestSize: '10gb',
}}

// Realtime — HTTP for RPC + WebSocket for live
transports: {
  http:      { port: 3005, host: '0.0.0.0', cors: true,
               requestTimeout: 120_000, keepAliveTimeout: 65_000, headersTimeout: 70_000 },
  websocket: { port: 3006, host: '0.0.0.0', path: '/ws',
               keepAlive: { interval: 30_000, timeout: 10_000 } },
}
```

Headers-timeout > keep-alive-timeout > request-timeout est l'ordre habituel ; les définir tous explicitement est plus fiable que de s'en remettre aux valeurs par défaut de Node.

## Routes HTTP personnalisées aux côtés de RPC {#custom-http-routes-alongside-rpc}

Colocalisez les points de terminaison non-RPC (service d'objets, streaming de fichiers, transformations d'images, webhooks) avec la surface RPC :

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  transports: { http: { port: 3002, host: '0.0.0.0' } },
  customRoutes: [
    {
      method: 'GET',
      pattern: '/render/image/*',
      handler: async (req: Request): Promise<Response | null> => {
        const url = new URL(req.url);
        if (!url.pathname.startsWith('/render/image/')) return null;
        // Resolve bucket from path; verify auth; transform; serve.
        // Use the SAME services available via Netron (objectService, transformService)
        // so policy is identical across the RPC + REST surfaces.
        // ...
      },
    },
    {
      method: 'POST',
      pattern: '/webhooks/payment-provider',
      handler: async (req) => verifyAndRoute(req),
    },
  ],
}]
```

**Piège de sécurité** : si votre route personnalisée contourne une vérification que la surface RPC impose, vous créez deux niveaux d'accès. La route ci-dessus doit appeler la même barrière `assertAccess('read')` que celle utilisée par le chemin RPC. Ne sautez pas l'authentification dans les routes personnalisées simplement parce que la couche RPC « s'en charge habituellement ».

## Paramètres d'exécution rechargeables à chaud {#hot-reloadable-runtime-settings}

Pour les paramètres qui doivent changer sans redémarrage (taux de commission, drapeaux de fonctionnalités, règles métier), stockez-les en base de données et chargez-les au démarrage :

```typescript
hooks: {
  afterCreate: async (app) => {
    // ... auth wiring above ...

    // Apply persisted runtime settings
    const settingsService = await app.container.resolveAsync(RUNTIME_SETTINGS_SERVICE_TOKEN);
    if (settingsService && typeof settingsService.loadAndApply === 'function') {
      await settingsService.loadAndApply();
    }
  },
}
```

Une méthode RPC d'administration distincte appelle `setAndReload(key, value)` pour effectuer la mise à jour à l'exécution ; les abonnés dans le même processus sont notifiés via `titan-events`.

Ce modèle est destiné aux **paramètres de logique métier**, pas aux chaînes de connexion : celles-ci continuent d'appartenir à la configuration statique.

## Chargement anticipé des services lourds {#eager-loading-heavy-services}

Certains services (clients RPC blockchain, fournisseurs de chiffrement, chargeurs de modèles de machine learning) mettent plusieurs secondes à s'initialiser. Une résolution paresseuse signifie que la première requête après le démarrage reste bloquée en les attendant. Chargez-les de manière anticipée dans `afterCreate` :

```typescript
hooks: {
  afterCreate: async (app) => {
    // ... auth wiring ...

    // Eagerly resolve to fire @PostConstruct initializers
    try {
      logger.info('eagerly resolving wallet providers');
      await app.container.resolveAsync(WALLET_PROVIDER_A_TOKEN);
      await app.container.resolveAsync(WALLET_PROVIDER_B_TOKEN);
      logger.info('wallet providers warm');
    } catch (err) {
      logger.warn({ err }, 'could not eagerly resolve wallet providers');
    }
  },
}
```

Sans cela, le superviseur signale l'application comme « prête », mais la première requête utilisateur paie tout de même le coût du démarrage à froid sur un chemin critique.

## Reverse-proxy avec drapeau de mode maintenance dans Redis {#reverse-proxy-with-maintenance-mode-flag-in-redis}

Une passerelle placée devant chaque application et pouvant être basculée en mode maintenance sans redémarrage :

```nginx
# infra/nginx/nginx.conf
worker_processes auto;

env REDIS_HOST;
env REDIS_PORT;
env REDIS_PASSWORD;

http {
  lua_package_path "/etc/nginx/lua/?.lua;;";
  lua_shared_dict maintenance_cache 1m;

  upstream auth_backend     { server ${UPSTREAM_AUTH_HOST}:${UPSTREAM_AUTH_PORT}; }
  upstream media_backend    { server ${UPSTREAM_MEDIA_HOST}:${UPSTREAM_MEDIA_PORT}; }
  upstream ledger_backend   { server ${UPSTREAM_LEDGER_HOST}:${UPSTREAM_LEDGER_PORT}; }
  upstream realtime_backend { server ${UPSTREAM_REALTIME_HOST}:${UPSTREAM_REALTIME_PORT}; }
  upstream realtime_ws      { server ${UPSTREAM_REALTIME_WS_HOST}:${UPSTREAM_REALTIME_WS_PORT}; }

  server {
    listen 80;
    access_by_lua_file /etc/nginx/lua/maintenance_check.lua;

    location /api/auth/     { proxy_pass http://auth_backend; }
    location /api/media/    { proxy_pass http://media_backend; }
    location /api/ledger/   { proxy_pass http://ledger_backend; }
    location /api/realtime/ { proxy_pass http://realtime_backend; }
    location /ws/           {
      proxy_pass http://realtime_ws;
      proxy_http_version 1.1;
      proxy_set_header Upgrade $http_upgrade;
      proxy_set_header Connection "upgrade";
    }
  }
}
```

`maintenance_check.lua` lit un drapeau dans Redis et sert `maintenance.html` s'il est activé. Les opérateurs basculent le drapeau en une seule commande Redis : pas de redémarrage du démon, pas de changement DNS, pas de reconfiguration du répartiteur de charge.

```lua
-- infra/nginx/lua/maintenance_check.lua
local cache = ngx.shared.maintenance_cache
local cached = cache:get("flag")
if cached == nil then
  local redis = require("resty.redis")
  local r = redis:new()
  r:set_timeout(50)
  if r:connect(os.getenv("REDIS_HOST"), os.getenv("REDIS_PORT")) == 1 then
    if os.getenv("REDIS_PASSWORD") then r:auth(os.getenv("REDIS_PASSWORD")) end
    local v = r:get("platform:maintenance")
    cached = (v == "1") and "1" or "0"
    cache:set("flag", cached, 1)   -- 1s TTL; minimal Redis chatter
  else
    cached = "0"   -- fail-open
  end
end
if cached == "1" then
  ngx.status = 503
  ngx.header.content_type = "text/html"
  ngx.say(io.open("/etc/nginx/maintenance.html"):read("*all"))
  ngx.exit(503)
end
```

Configurez la passerelle OpenResty comme préréglage sous `infrastructure.services` :

```typescript
infrastructure: {
  services: {
    gateway: {
      preset: 'openresty',
      config: { configDir: './infra/nginx' },
      ports:  { http: 8080 },
    },
  },
}
```

## Service caché Tor pour la console opérateur {#tor-hidden-service-for-operator-console}

Pour les surfaces opérateur sensibles (l'application web, un portail d'administration), exposez-les via une adresse `.onion` : pas de DNS, pas de SNI, pas de terminaison TLS publique à gérer :

```typescript
infrastructure: {
  services: {
    gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    tor: {
      preset: 'tor',
      config: {
        hiddenServices: [
          { name: 'webapp', virtualPort: 80, target: 'host.docker.internal:9800' },
          { name: 'admin',  virtualPort: 80, target: 'host.docker.internal:8080' },
        ],
      },
    },
  },
}
```

Les adresses `.onion` sont dérivées de clés stockées dans un volume persistant. Affichez-les après le bootstrap avec `omnitron tor`.

C'est une commodité du plan de contrôle pour les équipes distribuées, pas un substitut à un RBAC approprié. Défense en profondeur.

## Propagation du contexte RLS {#rls-context-propagation}

Chaque application de l'architecture fan-out dispose du même wrapper d'authentification :

```typescript
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
}
```

Le wrapper associe le `authContext` de Netron à une portée RLS kysera avant chaque invocation ; les politiques au niveau des lignes dans la base de données voient les bonnes variables de session `app.user_id` / `app.is_system` / `app.tenant_id`.

Même l'application `auth` utilise ce wrapper : ses propres requêtes sur `user_sessions` / `refresh_tokens` bénéficient tout autant du RLS.

## Configuration par application avec surcharge par variables d'environnement {#per-app-config-with-env-override}

Un modèle à deux sources fonctionne pour presque toutes les applications :

```typescript
config: {
  sources: [
    { type: 'file', path: 'apps/media/config/default.json', optional: true },
    { type: 'env',  prefix: 'MEDIA_' },
  ],
  envPrefix: 'MEDIA_',
}
```

Dans `config/default.json` : valeurs par défaut, règles métier, déclarations d'infrastructure déclaratives. Les variables d'environnement prennent le dessus : utilisées pour les secrets, les bascules par environnement et toute valeur qui ne doit pas apparaître dans les fichiers versionnés.

Le préfixe compte : `MEDIA_` pour `media`, `LEDGER_` pour `ledger`, etc. Cela évite les collisions de variables d'environnement entre applications.

## Politiques de redémarrage — soyez parcimonieux avec `critical` {#restart-policies--be-sparing-with-critical}

`critical: true` signifie « tuer tout le démon si cette application plante au-delà de `maxRestarts` ». Réservez-le à la **seule** application dont l'absence rend toutes les autres inutilisables :

```typescript
apps: [
  { name: 'auth',     bootstrap: '...', critical: true  },  // without auth, nothing works
  { name: 'media',    bootstrap: '...', critical: false },  // media down → uploads broken, rest OK
  { name: 'ledger',   bootstrap: '...', critical: false },
  { name: 'realtime', bootstrap: '...', critical: false },
  { name: 'analytics',bootstrap: '...', critical: false },
]
```

Si vous marquez tout comme critique, le moindre bogue met tout le démon à terre — y compris les applications qui fonctionnaient parfaitement.

## Workers : `critical: false` + réglage des vérifications de santé {#workers-critical-false--health-check-tuning}

Les sous-processus worker (`captcha-generator`, `notification-worker`, `deposit-worker`) ont des besoins différents en matière de vérification de santé :

| Type de worker | `critical` | `health.enabled` | Raison |
| -------------- | :--------: | :--------------: | ------ |
| Rafale / fire-and-forget | `false` | `false` | Aucune surface externe à sonder ; le redémarrage par le superviseur suffit |
| Consommateur régulier (worker de file) | `false` | `true` (60 s) | Détecter les blocages silencieux ; redémarrer en cas d'échec |
| Pipeline critique (dépôts, règlements) | `false` | `true` (30 s) | Sondes plus rapprochées ; reprise plus rapide |

Les sondes de santé par worker s'exécutent à l'intérieur du processus worker : définissez `health.enabled: false` pour les workers dépourvus d'un signal de santé fiable afin d'économiser le coût des sondes.

## Base de surveillance et de supervision {#monitoring--supervision-baseline}

Le même bloc de supervision convient à environ 90 % des déploiements :

```typescript
supervision: {
  strategy:    'one_for_one',
  maxRestarts: 5,
  window:      60_000,
  backoff:     { type: 'exponential', initial: 1_000, max: 30_000, factor: 2 },
},
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000,  retention: 3_600 },
},
logging: {
  level:    'info',
  maxSize:  '50mb',
  maxFiles: 10,
  compress: true,
},
```

Ajustez à partir de là :
- **`maxRestarts: 5 / 60s`** convient dans la plupart des cas. Augmentez pour les charges plus instables, réduisez pour un développement sujet aux plantages.
- **`backoff.max: 30_000`** plafonne le délai de redémarrage à 30 s : au-delà, attendre plus longtemps n'aide plus (le problème sous-jacent n'est pas transitoire).
- **`healthCheck.interval: 15_000`** : toutes les 15 s. Réduisez si vous avez besoin d'un basculement plus rapide ; le coût réside principalement dans la surcharge RPC.
- **`logging.maxSize: '50mb' × maxFiles: 10`** = 500 Mo de rétention de journaux par application. Ajustez selon votre budget disque.

## Mode développement sans surprises {#dev-mode-without-surprises}

Pour obtenir des journaux détaillés en développement local, définissez `stacks.dev.settings.logLevel`
dans `omnitron.config.ts` (ou `observability: { logging: { level: 'debug' } }`
dans le bloc `defineSystem` d'une application — il n'existe pas de bloc `dev: { logLevel, sourceMaps }`
dans `IAppDefinition` ni dans `IEcosystemAppEntry`) :

```typescript
// omnitron.config.ts
stacks: {
  dev: {
    type: 'local',
    settings: { logLevel: 'debug' },
  },
},
```

au niveau de l'application — pris en compte par `omnitron up` (qui active par défaut
la surveillance des fichiers pour les stacks de développement ; passez `--no-watch` pour la désactiver). Ajoutez également
`watch: { directory: './apps/X' }` par application au niveau de l'écosystème
pour le HMR.

Ne surveillez ni `node_modules`, ni `dist`, ni aucun répertoire de sortie de tests
— les exclusions par défaut de l'observateur de fichiers couvrent les cas courants, mais
étendez `watch.ignore` si nécessaire.

## Ce que cela donne à l'échelle {#what-this-looks-like-at-scale}

Cinq applications + une passerelle + Postgres + Redis + un stockage compatible S3 +
un démon blockchain personnalisé = environ 12 processus supervisés
sur un seul nœud. L'empreinte du démon reste inférieure à
~50 Mo ; chaque application ajoute ~50 à 150 Mo selon ce qu'elle
charge. Mémoire opérateur :

| Budget mémoire | Ce qui s'exécute |
| -------------- | ---------------- |
| 1 Go | Démon + 3 à 4 applications légères (VM de développement) |
| 4 Go | Démon + 5 applications + Postgres + Redis (machine de développement mono-nœud) |
| 8 Go | Tout ce qui précède + stockage compatible S3 + démons blockchain |
| 16 Go+ | Banc de test mono-nœud proche de la production |

CPU : chaque application reste proche de zéro au repos ; les pics suivent la charge. Le
plus gros consommateur de CPU est généralement la passerelle (Lua + nginx) sous
un trafic élevé.

## Quand cette architecture en éventail est inadaptée {#when-this-fan-out-shape-is-wrong}

- **Un seul locataire, une seule responsabilité.** Ne découpez pas pour le plaisir de
  découper ; une seule application avec plusieurs processus `IProcessEntry` est
  souvent plus propre.
- **Aucun domaine d'identité partagé.** Si le domaine d'authentification diffère
  réellement d'un service à l'autre, séparez complètement (démons / bases de données /
  instances Redis distincts).
- **Exigence d'isolation stricte.** Si « les données du locataire A ne doivent
  jamais côtoyer celles du locataire B » est une exigence de conformité,
  des déploiements par locataire peuvent être préférables à un déploiement partagé.
- **Vous avez besoin d'un déploiement à froid < 100 ms.** Le démarrage multi-applications prend plus de temps.
  Un binaire unique peut l'emporter.

## Voir aussi {#see-also}

- [Configuration](./configuration.md) — chaque champ utilisé ci-dessus
- [Infrastructure](./infrastructure.md) — présentation approfondie de `OmnitronAppConfig` et `IServiceRequirement`
- [Cluster + Flotte](./cluster.md) — lorsque vous dépassez les limites d'un seul nœud
- [Observabilité](./observability.md) — les fondamentaux de la supervision
- [Architecture](./architecture.md) — la place de chaque composant
