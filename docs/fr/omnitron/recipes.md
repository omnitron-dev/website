---
sidebar_position: 13
id: "fr/omnitron/recipes"
slug: "/fr/docs/omnitron/recipes"
title: "Recettes"
description: "Solutions étape par étape pour les architectures multiprocessus courantes."
locale: "fr"
canonicalId: "omnitron/recipes"
canonicalSha256: "46bd29a56229bd24"
---

# Recettes {#recipes}

Modèles prêts à copier et à adapter pour les configurations opérationnelles qui reviennent régulièrement en production. Chaque recette présente la topologie, la structure `defineSystem` qui la matérialise et les points de vigilance à connaître.

Les noms d'exemples sont génériques tout au long du document : remplacez-les par ce qui correspond à votre domaine.

## 1. Convergence basée sur les flux (ingestion → agrégation → exposition) {#1-stream-based-fan-in-ingest--aggregate--serve}

**Quand l'utiliser :** données temps réel provenant de nombreuses sources externes (WebSockets de places de marché, capteurs IoT, API partenaires) nécessitant une agrégation avant le stockage et la diffusion.

### Topologie {#topology}

```mermaid
flowchart LR
  Ext1[Exchange A WS] -->|tick| C
  Ext2[Exchange B WS] -->|tick| C
  Ext3[Exchange C WS] -->|tick| C

  subgraph App["App: market"]
    C[collector<br/>process]
    SA[stream-aggregator<br/>process]
    O1[ohlcv-aggregator #1]
    O2[ohlcv-aggregator #2]
    H[http<br/>process]
  end

  C -- Redis stream XADD --> RS[(Redis Stream:<br/>raw.ticks)]
  RS -- XREADGROUP --> SA
  SA -- VWAP + write --> DB[(Postgres)]
  SA -- publish --> Cache[(Redis cache)]

  H -- @Cron triggers --> O1
  H -- @Cron triggers --> O2
  O1 -- candle compute --> DB
  O2 -- candle compute --> DB

  Browser -- REST/RPC --> H
  H -- read --> DB
  H -- read --> Cache
```

Quatre `IProcessEntry`, chacun ayant un rôle distinct :

- **`collector`** — un unique processus maintient toutes les connexions WS externes et publie les ticks bruts dans un stream Redis. Instance unique (vous ne souhaitez pas que N pods ouvrent chacun le même WS vers la place de marché).
- **`stream-aggregator`** — consomme le stream, calcule le VWAP / les agrégats par symbole, puis écrit dans Postgres + cache. Une instance unique avec un groupe de consommateurs vous permet de passer à l'échelle horizontalement par la suite en ajoutant d'autres instances.
- **`ohlcv-aggregator`** — génération de chandeliers gourmande en CPU (5m / 1h / 1d). Pool de N workers avec équilibrage de charge P2C.
- **`http`** — API publique en lecture + déclencheurs `@Cron` qui distribuent le travail au pool ohlcv via `topology.access`.

### `defineSystem` {#definesystem}

```typescript
export default defineSystem({
  name: 'market',
  version: '1.0.0',
  processes: [
    {
      name: 'http',
      module: './app.module.js',
      transports: { http: { port: 3003, host: '0.0.0.0', cors: true } },
      topology: { access: ['OhlcvAggregatorWorker'] },   // ← consume sibling
      hooks: { afterCreate: wireAuth },
    },
    {
      name: 'collector',
      module: './workers/collector.module.js',
      health: { enabled: true, interval: 15_000, timeout: 10_000 },
    },
    {
      name: 'stream-aggregator',
      module: './workers/stream-aggregator.module.js',
      health: { enabled: true, interval: 15_000, timeout: 5_000 },
    },
    {
      name: 'ohlcv-aggregator',
      module: './workers/ohlcv-aggregator.module.js',
      instances: 2,
      health: { enabled: true, interval: 30_000, timeout: 5_000 },
      topology: { expose: true },                        // ← exposed for siblings
    },
  ],
  shutdown: { timeout: 15_000, drainConnections: true },
});
```

Les applications s'arrêtent dans l'ordre inverse de `dependsOn` (`defineSystem().shutdown.priority` n'est actuellement pas utilisé par `stopAll()`), tandis que les processus à l'intérieur de cette application drainent leurs connexions et pools actifs avant de quitter.

### Pourquoi les streams Redis (et non pub/sub) ? {#why-redis-streams-not-pubsub}

- **Durabilité** — XADD persiste les messages ; les abonnés peuvent se déconnecter et reprendre à partir du dernier identifiant acquitté.
- **Groupes de consommateurs** — plusieurs pods agrégateurs peuvent se répartir la charge avec une garantie de livraison *at-least-once*.
- **Rejeu** — déboguez en relançant un agrégateur à partir d'un identifiant de stream antérieur.

Le pub/sub fonctionne en *fire-and-forget* — parfait pour l'invalidation de cache, inadapté pour des données brutes que vous ne pouvez pas vous permettre de perdre.

### Points de vigilance {#gotchas}

- **Processus collecteur unique.** Si vous passez le collecteur à `instances: 2`, les deux contacteront la même place de marché — vous déclencherez les limites de débit ou obtiendrez des ticks en double.
- **Accumulation dans le stream.** Si l'agrégateur prend du retard, XADD finit par échouer ou le stream grossit sans limite. Surveillez la longueur du stream (`XLEN`) et définissez un plafond de troncature `MAXLEN ~` côté producteur.
- **Conflits d'identifiants de groupe de consommateurs lors des redémarrages progressifs.** Utilisez des identifiants de consommateur stables afin que le rééquilibrage soit propre. Omnitron injecte `OMNITRON_APP_NAME` (ainsi que `OMNITRON_PROJECT` / `OMNITRON_STACK` en mode stack) dans chaque processus géré — dérivez l'identifiant du consommateur à partir de ces variables plutôt que d'une valeur aléatoire générée à chaque démarrage. (Il n'existe pas de variable `OMNITRON_INSTANCE_ID` par instance ; les instances d'un pool ne sont pas adressables individuellement via l'environnement, ce qui est une raison supplémentaire de garder ici les consommateurs de stream en instance unique.)

## 2. Pool de workers CPU-intensifs avec équilibrage P2C {#2-cpu-bound-worker-pool-with-p2c-balancing}

**Quand l'utiliser :** chemins de requête nécessitant un traitement CPU coûteux (transformations d'images, transcodage vidéo, génération de preuves ZK, inférence ML, agrégation de chandeliers).

### Topologie {#topology-1}

```mermaid
flowchart LR
  HTTP[http process<br/>request thread]
  HTTP -- queryInterface<br/>'topology:Worker' --> Pool
  subgraph Pool["Worker pool"]
    W1[worker #1]
    W2[worker #2]
    W3[worker #3]
  end
  Pool -- power-of-two-choices<br/>pick least-busy of 2 random --> Selected
  Selected --> Compute[CPU work]
  Compute --> HTTP
```

### `defineSystem` {#definesystem-1}

```typescript
processes: [
  {
    name: 'http',
    module: './app.module.js',
    transports: { http: { port: 3000 } },
    topology: { access: ['ImageTransformWorker'] },
  },
  {
    name: 'image-transform',
    module: './workers/image-transform.module.js',
    instances: 4,                          // 4 forks — one CPU core each
    health: { enabled: true, interval: 30_000, timeout: 5_000 },
    topology: { expose: true },            // exposed to siblings
    // Optional autoscaling — pool resizes between 4 and 8:
    scaling: { strategy: 'auto', maxInstances: 8, targetCPU: 70 },
  },
]
```

L'équilibreur de charge de l'orchestrateur utilise l'algorithme **power-of-two-choices** : il choisit 2 workers au hasard et distribue la tâche au moins chargé des deux. Peu coûteux à calculer, équilibrage quasi optimal — surpasse le round-robin en cas de charge asymétrique.

### Appeler le pool {#calling-the-pool}

```typescript
import { createToken } from '@omnitron-dev/titan/nexus';

const TRANSFORM_POOL_TOKEN = createToken<ImageTransformWorker>('topology:ImageTransformWorker');

@Injectable()
class ImageService {
  constructor(@Inject(TRANSFORM_POOL_TOKEN) private readonly pool: ImageTransformWorker) {}

  async transform(buffer: Buffer, opts: TransformOptions) {
    return this.pool.transform(buffer, opts);   // dispatches to least-busy
  }
}
```

### Points de vigilance {#gotchas-1}

- **Les workers doivent être sans état entre les appels.** La répartition dans le pool choisit n'importe quel worker — si une requête conserve un état en mémoire du worker pour la requête suivante, vous aurez des incohérences.
- **Démarrage lourd par worker.** N forks signifient N copies de chaque module en processus — Sharp / Tensorflow / etc. consomment de la RAM proportionnellement. Dimensionnez correctement `instances`.
- **`topology.access` est obligatoire.** Sans cela, `queryInterface` sur le service worker ne renvoie rien — le processus http bascule silencieusement sur un traitement en processus et vous vous demandez pourquoi le pool reste inactif.

## 3. Travail déclenché par un planificateur et distribué à un pool {#3-scheduler-triggered-work-dispatched-to-a-pool}

**Quand l'utiliser :** tâches CPU périodiques (génération nocturne de chandeliers, consolidation de rapports, préchauffage du cache).

### Topologie {#topology-2}

Le planificateur s'exécute dans le processus http (ou tout processus toujours actif) ; il distribue le travail à un pool voisin via `topology`.

```typescript
// In the http process (which holds the scheduler):
import { Cron, CronExpression } from '@omnitron-dev/titan-scheduler';

@Service('market@1.0.0')
class MarketService {
  constructor(@Inject(OHLCV_POOL_TOKEN) private readonly pool: OhlcvWorker) {}

  @Cron(CronExpression.EVERY_5_MINUTES)              // every 5 minutes
  async rebuild5MinCandles() {
    const symbols = await this.getActiveSymbols();
    await Promise.all(symbols.map(s => this.pool.rebuildCandle(s, '5m')));
  }

  @Cron(CronExpression.EVERY_HOUR)                   // hourly
  async rebuild1HourCandles() {
    /* ... */
  }
}
```

`@Cron` et `CronExpression` sont importés depuis `@omnitron-dev/titan-scheduler` (un paquet distinct des décorateurs principaux de `@omnitron-dev/titan`). `CronExpression` est une union typée de planifications prédéfinies standard à 5 et 6 champs (telles que `CronExpression.EVERY_5_MINUTES` et `CronExpression.EVERY_HOUR`).

Modèle : **les processus toujours actifs portent la planification ; les pools exécutent le travail.** Cela préserve la réactivité de la boucle d'événements http (elle ne fait que distribuer) et isole le pool du trafic des requêtes.

### Point de vigilance — `instances > 1` sur l'hôte du planificateur {#gotcha--instances--1-on-the-scheduler-host}

Si le processus http s'exécute lui-même sous forme de pool (`instances: 4`), le `@Cron` se déclenche 4 fois à chaque échéance. Deux options :

- Exécuter le planificateur dans un processus dédié à instance unique, ou
- Utiliser `titan-scheduler.persistence` avec un verrou distribué afin qu'une seule instance se déclenche par échéance.

## 4. Application temps réel WebSocket aux côtés du RPC HTTP {#4-websocket-realtime-app-alongside-http-rpc}

**Quand l'utiliser :** toute application qui sert à la fois du RPC requête/réponse et du push temps réel (messagerie instantanée, notifications, tableaux de bord).

### `defineSystem` {#definesystem-2}

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  critical: true,
  transports: {
    http: {
      port: 3005, host: '0.0.0.0', cors: true,
      requestTimeout:    120_000,
      keepAliveTimeout:   65_000,
      headersTimeout:     70_000,
    },
    websocket: {
      port: 3006, host: '0.0.0.0', path: '/ws',
      keepAlive: { interval: 30_000, timeout: 10_000 },
    },
  },
  hooks: { afterCreate: wireAuth },
}],
```

Un seul processus dessert les deux transports ; les clients peuvent utiliser celui qui correspond à leur modèle de session. La passerelle route `/api/realtime/` vers `:3005` et `/ws/` vers `:3006`.

### Extrait de configuration de la passerelle {#gateway-snippet}

```nginx
upstream realtime_backend { server ${UPSTREAM_REALTIME_HOST}:${UPSTREAM_REALTIME_PORT}; }
upstream realtime_ws      { server ${UPSTREAM_REALTIME_WS_HOST}:${UPSTREAM_REALTIME_WS_PORT}; }

location /api/realtime/ {
  proxy_pass http://realtime_backend;
}

location /ws/ {
  proxy_pass http://realtime_ws;
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection "upgrade";
  proxy_read_timeout 7d;
}
```

`proxy_read_timeout 7d` permet aux connexions longue durée de survivre aux périodes d'inactivité de la passerelle.

### Points de vigilance {#gotchas-2}

- **L'authentification sur WS** ne s'exécute que lors de la **requête d'upgrade**. Fermer et rouvrir le WS après une rotation de jeton est le modèle le plus sûr — n'essayez pas de réauthentifier un socket actif.
- **Sessions persistantes (sticky sessions)** lors de la mise à l'échelle du temps réel sur plusieurs pods. Utilisez soit un répartiteur de charge persistant, soit un routage par hachage de l'identifiant utilisateur.
- **Ne partagez pas les ports `realtime` et `http` entre les pods.** Le trafic WS doit aboutir sur le pod qui détient le socket de l'utilisateur.

## 5. Pipeline de dépôt / règlement en plusieurs étapes {#5-multi-step-deposit--settlement-pipeline}

**Quand l'utiliser :** flux de travail qui s'étendent sur plusieurs processus / systèmes externes (traitement des paiements, étapes de chaîne logistique, pipelines ML multi-étapes).

### Topologie {#topology-3}

```mermaid
flowchart LR
  External[External daemon] -->|polled| Worker
  subgraph App["App: ledger"]
    HTTP[http process<br/>RPC + scheduler]
    Worker[deposit-worker<br/>process]
  end
  Worker -- ACID transaction --> DB[(Postgres)]
  Worker -- enqueue notification --> Q[(Redis queue)]
  Q --> NotifyWorker[notification consumer]
```

### `defineSystem` {#definesystem-3}

```typescript
processes: [
  {
    name: 'http',
    module: './app.module.js',
    critical: true,
    transports: { http: { port: 3004 } },
    hooks: {
      afterCreate: async (app) => {
        await wireAuth(app);
        // Eager-load wallet providers so first request doesn't pay cold start:
        await app.container.resolveAsync(WALLET_PROVIDER_A);
        await app.container.resolveAsync(WALLET_PROVIDER_B);
        // Hot-reload runtime settings (commission rate, escrow days):
        const settings = await app.container.resolveAsync(RUNTIME_SETTINGS);
        await settings.loadAndApply();
      },
    },
  },
  {
    name: 'deposit-worker',
    module: './workers/deposit-worker.module.js',
    critical: false,
    startupTimeout: 120_000,         // wallet RPC warm-up takes time
    health: { enabled: true, interval: 30_000 },
  },
],
shutdown: { timeout: 10_000, drainConnections: true },
```

Le worker est configuré avec `critical: false` — son absence ne marque pas l'application comme plantée/défaillante et ne déclenche pas d'escalade sur son superviseur. Les dépôts en échec remontent via les métriques et sont réessayés lors de l'interrogation suivante.

### Pourquoi un processus worker distinct ? {#why-a-separate-worker-process}

- **Isolation des plantages.** Une entrée mempool défectueuse tue le worker, pas la surface http ; les redémarrages après plantage rétablissent `deposit-worker` individuellement sans redémarrer `http`.
- **Observabilité indépendante.** Les journaux du worker peuvent être filtrés séparément ; les métriques sont étiquetées par worker.
- **Rechargement progressif de l'application.** `omnitron reload ledger` fait tourner chaque processus enfant séquentiellement via `ProcessSupervisor` (notez que `omnitron restart <app>` cible une application enregistrée de niveau supérieur telle que `ledger`, et non un nom de sous-processus individuel).

## 6. Stockage objet avec transformations d'images {#6-object-storage-with-image-transforms}

**Quand l'utiliser :** tout service qui sert des médias téléversés par les utilisateurs et applique des transformations à la demande (redimensionnement, conversion de format, filigrane).

### Topologie {#topology-4}

```mermaid
flowchart LR
  Browser -->|GET /render/image/...| HTTP
  subgraph App["App: media"]
    HTTP[http process<br/>3002]
    TW[transform-worker pool<br/>3 instances]
  end
  HTTP -- objectService.get --> S3[(S3-compatible)]
  HTTP -- topology dispatch --> TW
  TW -- Sharp pipeline --> CDN[(transform cache)]
  CDN --> Browser
```

### Route personnalisée aux côtés du RPC {#custom-route-alongside-rpc}

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  transports: {
    http: {
      port: 3002,
      requestTimeout: 300_000,             // big uploads
      maxRequestSize: '10gb',
    },
  },
  topology: { access: ['ImageTransformWorker'] },
  customRoutes: [{
    method: 'GET',
    pattern: '/render/image/*',
    handler: async (req: Request): Promise<Response | null> => {
      const url = new URL(req.url);
      if (!url.pathname.startsWith('/render/image/')) return null;

      const { bucketId, objectName } = parsePath(url.pathname);
      const opts = transformService.parseTransformOptions(url.searchParams);

      // SAME auth gate as the RPC path — no auth bypass.
      const bucket = await bucketService.get('default', bucketId);
      if (!bucket.public) {
        const token = extractBearer(req);
        if (!token) return new Response('Unauthorized', { status: 401 });
        const authCtx = await jwtService.verify(token);
        await bucketService.assertAccess(bucket, authCtx, 'read');
      }

      const out = await transformService.render(bucketId, objectName, opts);
      return new Response(out.stream, {
        headers: {
          'content-type':   out.mime,
          'cache-control':  'public, max-age=31536000, immutable',
          'etag':           out.etag,
        },
      });
    },
  }],
}]
```

### Points de vigilance {#gotchas-3}

- **Les routes personnalisées peuvent contourner l'authentification RPC.** L'exemple ci-dessus appelle explicitement `assertAccess('read')`. Ne l'omettez pas — l'histoire est remplie de routes « d'aperçu public » qui ont exposé des données privées.
- **`maxRequestSize: '10gb'`** est l'un des rares endroits où les valeurs par défaut de Node sont irréalistes. Définissez-la explicitement.
- **Streamez la réponse.** Ne mettez pas en mémoire tampon les images transformées ; redirigez directement le flux vers `Response.body`.

## 7. Isolation des données par locataire via RLS {#7-per-tenant-data-isolation-via-rls}

**Quand l'utiliser :** SaaS multi-locataire où une seule instance Postgres stocke les données de nombreux locataires et où l'application garantit l'isolation.

### Modèle {#pattern}

```typescript
import { defineRLSSchema, filter } from '@kysera/rls';   // re-exported by @omnitron-dev/titan-database

// 1. Define the policy — policies are factory functions (filter / allow / validate),
//    and a filter returns a column-value object, not a raw sql`` fragment:
const schema = defineRLSSchema({
  users: {
    policies: [
      filter('read', ctx => ({ tenant_id: ctx.auth.tenantId })),
    ],
  },
});

// 2. Wire the RLS context wrapper
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),   // sets tenantId in AsyncLocalStorage
},

// 3. Repositories pick it up automatically. Inject the Kysely connection
//    directly with @InjectConnection() (DatabaseManager has no `.connection`
//    getter — it exposes `await db.getConnection()`):
@Injectable()
class UserRepository {
  constructor(@InjectConnection() private db: Kysely<Database>) {}

  async findAll() {
    return this.db.selectFrom('users').selectAll().execute();
    // Kysera RLS plugin auto-adds `WHERE tenant_id = $current_tenant`
  }
}
```

Chaque backend de votre architecture en éventail utilise le **même** wrapper d'invocation — la politique s'applique ainsi de manière uniforme, que l'appel provienne d'HTTP, de WebSocket ou d'une communication de service à service.

### Contourner la RLS pour les opérations d'administration {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` est volontairement visible — il ressort clairement dans les diffs de revue de code. Recherchez-le lors de vos audits.

## 8. Mode maintenance rechargeable à chaud {#8-hot-reloadable-maintenance-mode}

**Quand l'utiliser :** interruption planifiée, réponse à un incident ou dégradation gracieuse.

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

Pour les fenêtres de maintenance gérées par la stack, utilisez la commande intégrée de maintenance de stack (ou publiez `[{ "path": "/", "deny": 503 }]` via [l'entrée publique gérée par l'hôte](./infrastructure.md#host-owned-public-ingress) afin de bloquer un locataire sans affecter les autres) :

```bash
# Built-in stack maintenance window
omnitron stack maintenance my-project prod on --minutes 15
omnitron stack maintenance my-project prod off

# Or flip a custom gateway Lua Redis flag directly
redis-cli SET platform:maintenance 1
redis-cli DEL platform:maintenance
```

Aucun redémarrage de démon, aucune reconfiguration du répartiteur de charge, basculement instantané.

## 9. Console opérateur routée via Onion {#9-onion-routed-operator-console}

**Quand l'utiliser :** surfaces d'exploitation sensibles (application web d'administration, tableaux de bord d'incidents) qui ne doivent pas être exposées via un DNS / TLS public.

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
},
```

`omnitron tor` affiche les adresses `.onion` une fois que le conteneur tor a terminé son amorçage (généralement en 30 à 90 s). Les clés résident dans un volume persistant ; la même adresse est conservée après un redémarrage.

Défense en profondeur — cela ne remplace pas le RBAC, mais retire totalement la surface d'exploitation des scans publics.

## 10. Maillage de processus intra-applicatif via topology {#10-cross-app-service-mesh-via-topology}

**Quand l'utiliser :** découper une application en processus spécialisés (par exemple, une passerelle HTTP et un pool de workers mis à l'échelle) qui appellent mutuellement leurs services Netron sans URL ni ports configurés manuellement.

```typescript
// apps/trading/src/bootstrap.ts — one defineSystem({ ... })
processes: [
  // Worker pool exposes PriceFeed inside this application's private Netron bus:
  {
    name: 'market-worker',
    module: './market.module.js',
    instances: 2,
    topology: { expose: true },
  },
  // Sibling HTTP process receives a load-balanced proxy via DI:
  {
    name: 'http',
    module: './http.module.js',
    transports: { http: { port: 3000 } },
    topology: { access: ['PriceFeed'] },
  },
]
```

En coulisses, Omnitron crée un espace de noms Netron privé et un socket Unix (`rpc.sock`) pour ce lancement d'application. Le processus `http` reçoit un proxy à répartition de charge injecté via DI sous `createToken('topology:PriceFeed')`.

:::note{title="Frontière de l'application"}
`topology.expose` et `topology.access` ne se résolvent qu'**au sein d'un même lancement d'application** (`ApplicationTopology` isole le bus de chaque application — voir [isolation des services applicatifs](./topology.md#application-service-isolation)). Pour appeler un service hébergé par une *autre* application, connectez-vous explicitement à son point de terminaison Netron HTTP/WebSocket configuré (`netron.connect(...)`) ou partagez des données via l'infrastructure.
:::

## 11. Base de données par application avec infrastructure partagée {#11-per-app-database-with-shared-infrastructure}

**Quand l'utiliser :** applications nécessitant une isolation des données sans prolifération d'infrastructure.

```jsonc
// apps/ledger/config/default.json
{
  "omnitron": {
    "database": true,        // ← shared Postgres, dedicated database
    "redis":    true,
    "services": { "notifications": true }
  }
}

// apps/media/config/default.json
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "s3":       true
  }
}
```

Omnitron détecte les deux déclarations `database: true`, provisionne un seul conteneur Postgres, y crée une base `ledger` et une base `media`, et injecte dans chaque application une variable `DATABASE_URL` contenant le bon nom de base de données.

Chaque application lit sa variable `DATABASE_URL` depuis l'environnement et ignore l'existence de l'autre. Les sauvegardes peuvent cibler une base sans toucher à l'autre.

## 12. Rechargement à chaud en développement avec dépendances de workspace partagées {#12-dev-hot-reload-with-shared-workspace-deps}

**Quand l'utiliser :** un monorepo dont les applications et les bibliothèques partagées sont développées
ensemble à partir des sources.

Utilisez des points d'entrée sources, avec des chemins relatifs à la configuration du projet :

```typescript
// omnitron.config.ts
export default {
  project: 'media-platform',
  apps: [{ name: 'media', bootstrap: './apps/media/src/bootstrap.ts' }],
};
```

Dans `omnitron.stacks.json` :

```json
{ "dev": { "type": "local", "apps": "all", "watch": true } }
```

```bash
omnitron stack diagnose media-platform dev
omnitron stack start media-platform dev --working-tree
```

Le compilateur d'amorçage et le bundler d'application doivent utiliser la même
politique de résolution de paquets. Les points d'entrée TypeScript du workspace
appartiennent au graphe d'imports compilé, y compris leurs imports relatifs et
leurs décorateurs. Les paquets compilés et les modules natifs de Node restent
externes. Esbuild observe alors les modifications apportées aux sources du
workspace importées et recompile l'application concernée ; aucun second watcher
de bibliothèque n'est nécessaire pour les paquets qui exportent leurs sources.

Une bibliothèque partagée conserve la propriété de ses dépendances. Si elle
importe un paquet compilé déclaré uniquement dans cette bibliothèque, le build
d'exécution doit conserver cette résolution et cette version exactes. Les
applications ne doivent pas dupliquer ces dépendances uniquement pour permettre
le chargement d'un point d'entrée de développement empaqueté. Les builds locaux
générés se déplacent avec l'installation du workspace ; les archives de release
utilisent leur fermeture transitive de dépendances vérifiée de manière indépendante.

Les applications d'amorçage utilisent ce graphe d'imports. `watch.directory`, `watch.include`
et `watch.ignore` configurent le watcher du système de fichiers pour les
applications basées sur des commandes ; y ajouter des répertoires n'étend pas
le graphe d'imports d'une application d'amorçage. Un paquet exportant uniquement
`dist` est une dépendance compilée : modifier son répertoire `src` non importé
ne peut pas déclencher automatiquement la recompilation d'un consommateur.

Avant de valider une configuration de développement, modifiez une bibliothèque
partagée dans une fixture isolée et vérifiez à la fois une nouvelle lecture de
définition et une recompilation de l'application. Un build de release réussi à
lui seul ne vérifie pas ce chemin source. Un propriétaire résident plus ancien
peut encore utiliser un compilateur de définitions incompatible après une mise à
jour du backend. Inspectez `omnitron backend status` et qualifiez le chemin
source de ce propriétaire ; ne le remplacez que par une transition revue qui
préserve les autres charges de travail.

## 13. Déploiement à deux bases de données par stack {#13-two-database-deploy-per-stack}

**Quand l'utiliser :** exécuter les environnements dev et staging sur le même hôte sans
collisions.

```typescript
stacks: {
  dev: {
    type: 'local',
    settings: {
      redisDbOffset:  0,
      portOffsets:    { postgres: 0,  redis: 0,  minio: 0  },
      containerPrefix: 'platform-dev',
    },
  },
  staging: {
    type: 'local',
    settings: {
      redisDbOffset:  5,
      portOffsets:    { postgres: 10, redis: 10, minio: 10 },
      containerPrefix: 'platform-staging',
    },
  },
}
```

Les deux stacks s'exécutent côte à côte. `omnitron stack start <project> dev`
démarre la stack dev ; même chose pour staging. Elles ne partagent aucun état.

## 14. Récepteur de webhooks en parallèle de RPC {#14-webhook-receiver-alongside-rpc}

**Quand l'utiliser :** s'intégrer à des services tiers qui poussent des
événements (prestataires de paiement, plateformes Git, notifications SaaS).

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  customRoutes: [{
    method: 'POST',
    pattern: '/webhooks/payments',
    handler: async (req: Request): Promise<Response> => {
      // 1. Verify signature
      const body = await req.text();
      const sig  = req.headers.get('x-signature');
      if (!verifySignature(body, sig)) return new Response('unauthorized', { status: 401 });

      // 2. Idempotency
      const id = JSON.parse(body).id;
      if (await redis.exists(`webhook:processed:${id}`)) {
        return new Response('already processed', { status: 200 });
      }
      await redis.setex(`webhook:processed:${id}`, 86_400, '1');

      // 3. Hand off to a worker (no inline DB writes here)
      await queueClient.publish('payment.event', body);
      return new Response('ok', { status: 200 });
    },
  }],
}]
```

Modèle : **accuser réception rapidement, traiter de manière asynchrone.** Les
émetteurs de webhooks tiers expirent rapidement (souvent 5 s) ; répondre `200 OK`
en quelques millisecondes vous évite d'entrer dans leur file de réessais.

## Voir aussi {#see-also}

- [Bonnes pratiques](./best-practices.md) — modèles récurrents dans
  toutes les recettes
- [Configuration](./configuration.md) — chaque option utilisée ici
- [Infrastructure](./infrastructure.md) — provisionnement déclaratif
- [Orchestrateur](./orchestrator.md) — comment l'orchestrateur exécute tout cela
