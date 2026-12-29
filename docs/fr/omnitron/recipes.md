---
sidebar_position: 13
id: "fr/omnitron/recipes"
slug: "/fr/docs/omnitron/recipes"
title: "Recettes"
description: "Solutions étape par étape pour les modèles multi-processus courants."
locale: "fr"
canonicalId: "omnitron/recipes"
canonicalSha256: "859339e7ecc5329c"
---

# Recettes {#recipes}

Modèles prêts à copier et adapter pour les architectures opérationnelles qui reviennent régulièrement en production. Chaque recette présente la topologie, la structure `defineSystem` qui la matérialise et les pièges à connaître.

Des noms d'exemple génériques sont utilisés tout au long du document : remplacez-les par ce qui correspond à votre domaine.

## 1. Convergence par flux (ingestion → agrégation → diffusion) {#1-stream-based-fan-in-ingest--aggregate--serve}

**Quand l'utiliser :** données en temps réel provenant de nombreuses sources externes (WebSockets d'exchanges, capteurs IoT, API partenaires) nécessitant une agrégation avant le stockage et la diffusion.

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

- **`collector`** — un seul processus maintient toutes les connexions WS externes et publie les ticks bruts dans un flux Redis. Instance unique (vous ne voulez pas que N pods ouvrent chacun le même WS d'exchange).
- **`stream-aggregator`** — consomme le flux, calcule le VWAP et les agrégats par symbole, puis écrit dans Postgres et le cache. Une instance unique avec un groupe de consommateurs vous permet de passer à l'échelle horizontalement par la suite en ajoutant d'autres instances.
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

Les applications s'arrêtent dans l'ordre inverse de `dependsOn` (`defineSystem().shutdown.priority` n'est actuellement pas utilisé par `stopAll()`), tandis que les processus à l'intérieur de cette application drainent leurs connexions actives et leurs pools avant de se terminer.

### Pourquoi des flux Redis (et non pub/sub) ? {#why-redis-streams-not-pubsub}

- **Durabilité** — `XADD` persiste les messages ; les abonnés peuvent se déconnecter et reprendre à partir du dernier identifiant acquitté.
- **Groupes de consommateurs** — plusieurs pods d'agrégation peuvent se répartir le travail avec une garantie de livraison au moins une fois.
- **Rejeu** — déboguez en relançant un agrégateur à partir d'un identifiant de flux antérieur.

Le modèle pub/sub est de type « fire-and-forget » : adapté à l'invalidation de cache, mais inadapté aux données brutes que vous ne pouvez pas vous permettre de perdre.

### Pièges à éviter {#gotchas}

- **Processus collecteur unique.** Si vous passez `collector` à `instances: 2`, les deux processus se connecteront au même exchange : vous déclencherez soit des limites de débit, soit des ticks en double.
- **Accumulation dans le flux.** Si l'agrégateur prend du retard, `XADD` finit par échouer ou le flux croît sans limite. Surveillez la longueur du flux (`XLEN`) et définissez un plafond d'élagage `MAXLEN ~` côté producteur.
- **Conflits d'identifiants de groupe de consommateurs lors d'un redémarrage progressif.** Utilisez des identifiants de consommateur stables afin que le rééquilibrage soit propre. Omnitron injecte `OMNITRON_APP_NAME` (ainsi que `OMNITRON_PROJECT` / `OMNITRON_STACK` en mode stack) dans chaque processus géré — dérivez l'identifiant du consommateur à partir de ces variables plutôt que d'une valeur aléatoire à chaque démarrage. (Il n'existe pas de variable `OMNITRON_INSTANCE_ID` par instance ; les instances d'un pool ne sont pas adressables individuellement via l'environnement, ce qui est une raison supplémentaire de garder ici les consommateurs de flux en instance unique.)

## 2. Pool de workers limité par le CPU avec équilibrage P2C {#2-cpu-bound-worker-pool-with-p2c-balancing}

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

L'équilibreur de charge de l'orchestrateur utilise l'algorithme **power-of-two-choices** : il choisit 2 workers au hasard et envoie la requête au moins chargé des deux. Peu coûteux à calculer et quasi optimal en répartition, il surpasse le round-robin lorsque la charge est asymétrique.

### Appel du pool {#calling-the-pool}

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

### Pièges à éviter {#gotchas-1}

- **Les workers doivent être sans état d'un appel à l'autre.** La répartition du pool choisit n'importe quel worker : si une requête stocke un état dans la mémoire du worker pour la requête suivante, votre comportement deviendra incohérent.
- **Démarrage lourd par worker.** N forks signifient N copies de chaque module en mémoire — Sharp, TensorFlow, etc. consomment de la RAM proportionnellement. Dimensionnez `instances` avec justesse.
- **`topology.access` est obligatoire.** Sans lui, `queryInterface` sur le service worker ne renvoie rien : le processus http bascule silencieusement vers un traitement en local et vous vous demandez pourquoi le pool reste inactif.

## 3. Tâches déclenchées par planificateur et distribuées à un pool {#3-scheduler-triggered-work-dispatched-to-a-pool}

**Quand l'utiliser :** tâches CPU périodiques (génération nocturne de chandeliers, consolidation de rapports, préchauffage de cache).

### Topologie {#topology-2}

Le planificateur s'exécute dans le processus http (ou tout autre processus toujours actif) ; il distribue le travail à un pool frère via `topology`.

```typescript
// In the http process (which holds the scheduler):
@Service('market@1.0.0')
class MarketService {
  constructor(@Inject(OHLCV_POOL_TOKEN) private readonly pool: OhlcvWorker) {}

  @Cron('0 */5 * * * *')                            // every 5 minutes
  async rebuild5MinCandles() {
    const symbols = await this.getActiveSymbols();
    await Promise.all(symbols.map(s => this.pool.rebuildCandle(s, '5m')));
  }

  @Cron('0 0 * * * *')                              // hourly
  async rebuild1HourCandles() {
    /* ... */
  }
}
```

`@Cron` est importé depuis `@omnitron-dev/titan-scheduler` (un paquet distinct des décorateurs principaux de `@omnitron-dev/titan`). La forme à 6 champs illustrée ici inclut un champ initial pour les secondes ; la forme standard à 5 champs fonctionne également.

Principe : **les processus toujours actifs portent la planification ; les pools exécutent le travail.** Cela préserve la réactivité de la boucle d'événements http (qui ne fait que dispatcher) et isole le pool du trafic des requêtes.

### Piège — `instances > 1` sur l'hôte du planificateur {#gotcha--instances--1-on-the-scheduler-host}

Si le processus http s'exécute lui-même comme un pool (`instances: 4`), le `@Cron` se déclenche 4× par échéance. Deux solutions :

- Exécuter le planificateur dans un processus dédié en instance unique, ou
- Utiliser `titan-scheduler.persistence` avec un verrou distribué afin qu'une seule instance se déclenche par échéance.

## 4. Application WebSocket temps réel aux côtés d'un RPC HTTP {#4-websocket-realtime-app-alongside-http-rpc}

**Quand l'utiliser :** toute application qui sert à la fois du RPC requête/réponse et du push en direct (chat, notifications, tableaux de bord).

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

Un seul processus sert les deux transports ; les clients utilisent celui qui convient le mieux à leur modèle de session. La passerelle route `/api/realtime/` vers `:3005` et `/ws/` vers `:3006`.

### Extrait de configuration de passerelle {#gateway-snippet}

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

`proxy_read_timeout 7d` permet aux connexions longue durée de survivre à l'inactivité côté passerelle.

### Pièges à éviter {#gotchas-2}

- **L'authentification sur WS** ne s'exécute que lors de la **requête d'upgrade**. Fermer puis rouvrir le WS après une rotation de jeton est le modèle le plus sûr — n'essayez pas de réauthentifier une socket active.
- **Session persistante (sticky session)** lors de la mise à l'échelle du temps réel sur plusieurs pods. Utilisez soit un équilibreur de charge sticky, soit un routage par hachage de l'identifiant utilisateur.
- **Ne partagez pas les ports `realtime` et `http` entre les pods.** La connexion WS doit impérativement arriver sur le pod qui détient la socket de l'utilisateur.

## 5. Pipeline de dépôt / règlement en plusieurs étapes {#5-multi-step-deposit--settlement-pipeline}

**Quand l'utiliser :** workflows couvrant plusieurs processus ou systèmes externes (traitement des paiements, étapes de chaîne logistique, pipelines ML multi-étapes).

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

Le worker a `critical: false` — son absence ne fait pas tomber le démon. Les dépôts en échec remontent via les métriques et sont réessayés à l'interrogation suivante.

### Pourquoi un processus worker séparé ? {#why-a-separate-worker-process}

- **Isolation des pannes.** Une entrée de mempool défectueuse tue le worker, pas la surface http ; les redémarrages après plantage relancent `deposit-worker` individuellement sans redémarrer `http`.
- **Observabilité indépendante.** Les journaux du worker peuvent être filtrés séparément et les métriques sont étiquetées par worker.
- **Rechargement progressif de l'application.** `omnitron reload ledger` redémarre chaque processus enfant séquentiellement via `ProcessSupervisor` (notez que `omnitron restart <app>` cible une application enregistrée de premier niveau telle que `ledger`, et non le nom d'un sous-processus individuel).

## 6. Stockage objet avec transformations d'images {#6-object-storage-with-image-transforms}

**Quand l'utiliser :** tout service qui sert des médias téléversés par les utilisateurs et applique des transformations à la demande (redimensionnement, conversion de format, tatouage numérique).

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

### Pièges à éviter {#gotchas-3}

- **Les routes personnalisées peuvent contourner l'authentification RPC.** L'exemple ci-dessus appelle explicitement `assertAccess('read')`. Ne l'omettez jamais : l'histoire regorge de routes « d'aperçu public » qui ont exposé des données privées.
- **`maxRequestSize: '10gb'`** est l'un des rares endroits où les valeurs par défaut de Node sont irréalistes. Définissez-le explicitement.
- **Diffusez la réponse en streaming.** Ne mettez pas les images transformées en mémoire tampon ; redirigez directement le flux vers `Response.body`.

## 7. Isolation des données par locataire via RLS {#7-per-tenant-data-isolation-via-rls}

**Quand l'utiliser :** SaaS multi-locataires où une seule instance Postgres stocke les données de nombreux locataires et où l'application garantit l'isolation.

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

Chaque backend de votre architecture distribuée utilise le **même** wrapper d'invocation : la politique s'applique ainsi de manière uniforme, que l'appel provienne d'http, de WebSocket ou d'un appel de service à service.

### Contournement du RLS pour les opérations d'administration {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` est volontairement visible : il ressort clairement dans les diffs de revue de code. Recherchez-le lors de vos audits.

## 8. Mode maintenance rechargeable à chaud {#8-hot-reloadable-maintenance-mode}

**Quand l'utiliser :** interruption planifiée, intervention d'urgence ou dégradation gracieuse.

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

Pour les fenêtres de maintenance gérées par stack, utilisez la commande de maintenance de stack intégrée (ou publiez `[{ "path": "/", "deny": 503 }]` via [entrée publique gérée par l'hôte](./infrastructure.md#host-owned-public-ingress) afin d'isoler un locataire sans affecter les autres) :

```bash
# Built-in stack maintenance window
omnitron stack maintenance my-project prod on --minutes 15
omnitron stack maintenance my-project prod off

# Or flip a custom gateway Lua Redis flag directly
redis-cli SET platform:maintenance 1
redis-cli DEL platform:maintenance
```

Aucun redémarrage du démon, aucune reconfiguration de l'équilibreur de charge : basculement instantané.

## 9. Console d'opérateur routée en Onion {#9-onion-routed-operator-console}

**Quand l'utiliser :** surfaces d'exploitation sensibles (application web d'administration, tableaux de bord d'incidents) qui ne doivent pas disposer de DNS public ni de TLS public.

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

`omnitron tor` affiche les adresses `.onion` une fois que le conteneur tor a démarré (généralement 30 à 90 s). Les clés résident dans un volume persistant ; la même adresse est conservée après un redémarrage.

Défense en profondeur : cela ne remplace pas le RBAC, mais retire entièrement la surface d'exploitation des scans publics.

## 10. Maillage de processus intra-applicatif via topology {#10-cross-app-service-mesh-via-topology}

**Quand l'utiliser :** découper une application en processus spécialisés (par exemple une passerelle HTTP et un pool de workers mis à l'échelle) qui appellent mutuellement leurs services Netron sans URL ni ports manuels.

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

En arrière-plan, Omnitron crée un espace de noms Netron privé et un socket Unix (`rpc.sock`) pour ce lancement d'application. Le processus `http` reçoit un proxy à charge équilibrée injecté via l'injection de dépendances sous `createToken('topology:PriceFeed')`.

:::note{title="Frontière d'application"}
`topology.expose` et `topology.access` ne se résolvent qu'**au sein d'un même lancement d'application** (`ApplicationTopology` isole le bus de chaque application — voir [isolation des services applicatifs](./topology.md#application-service-isolation)). Pour appeler un service hébergé par une *autre* application, connectez-vous explicitement à son point de terminaison Netron HTTP/WebSocket configuré (`netron.connect(...)`) ou partagez les données via l'infrastructure.
:::

## 11. Base de données par application avec infrastructure partagée {#11-per-app-database-with-shared-infrastructure}

**Quand l'utiliser :** applications nécessitant une isolation des données sans multiplication de l'infrastructure.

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

Omnitron détecte les deux déclarations `database: true`, provisionne un seul conteneur Postgres, y crée une base de données `ledger` et une base de données `media`, puis injecte dans chaque application une variable `DATABASE_URL` contenant le nom de base approprié.

Chaque application lit son `DATABASE_URL` depuis son environnement et ignore l'existence de l'autre. Les sauvegardes peuvent cibler une base de données sans toucher à l'autre.

## 12. Rechargement à chaud en développement avec des dépendances de workspace partagées {#12-dev-hot-reload-with-shared-workspace-deps}

**Quand l'utiliser :** un monorepo dont les applications et les bibliothèques partagées sont développées ensemble à partir des sources.

Utilisez des points d'entrée source, avec des chemins relatifs à la configuration du projet :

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

Le compilateur d'amorçage et le bundler d'application doivent utiliser la même politique de résolution de paquets. Les points d'entrée TypeScript du workspace appartiennent au graphe d'importation compilé, y compris leurs importations relatives et leurs décorateurs. Les paquets compilés et les modules intégrés de Node restent externes. Esbuild observe alors les modifications apportées aux sources importées du workspace et recompile l'application concernée ; aucun second observateur de bibliothèque n'est nécessaire pour les paquets exportant leurs sources.

Une bibliothèque partagée conserve la propriété de ses dépendances. Si elle importe un paquet compilé déclaré uniquement dans cette bibliothèque, le build d'exécution doit conserver exactement cette résolution et cette version. Les applications ne doivent pas répéter ces dépendances simplement pour permettre le chargement d'un point d'entrée de développement empaqueté. Les builds locaux générés évoluent avec l'installation du workspace ; les archives de release utilisent leur fermeture de dépendances vérifiée indépendamment.

Les applications d'amorçage utilisent ce graphe d'importation. `watch.directory`, `watch.include` et `watch.ignore` configurent l'observateur du système de fichiers pour les applications basées sur des commandes ; y ajouter des répertoires n'étend pas le graphe d'importation d'une application d'amorçage. Un paquet n'exportant que `dist` est une dépendance compilée : modifier son répertoire `src` non importé ne peut pas recompiler automatiquement un consommateur.

Avant de valider une configuration de développement, modifiez une bibliothèque partagée dans une fixture isolée et vérifiez à la fois une lecture fraîche de la définition et une recompilation de l'application. Un build de release réussi ne suffit pas à vérifier ce chemin source. Un propriétaire résident plus ancien peut encore utiliser un compilateur de définitions incompatible après une mise à niveau du backend. Inspectez `omnitron backend status` et qualifiez le chemin source de ce propriétaire ; ne le remplacez que par une transition validée qui préserve les autres charges de travail.

## 13. Déploiement avec deux bases de données par stack {#13-two-database-deploy-per-stack}

**Quand l'utiliser :** exécuter dev + staging sur le même hôte sans collisions.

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

Les deux stacks fonctionnent côte à côte. `omnitron stack start <project> dev` lance le stack dev ; il en va de même pour staging. Ils ne partagent aucun état.

## 14. Récepteur de webhooks aux côtés du RPC {#14-webhook-receiver-alongside-rpc}

**Quand l'utiliser :** intégrer des services tiers qui poussent des événements (fournisseurs de paiement, plateformes Git, notifications SaaS).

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

Modèle : **accuser réception rapidement, traiter de manière asynchrone.** Les émetteurs de webhooks tiers expirent rapidement (souvent en 5 s) ; répondre `200 OK` en quelques millisecondes vous évite de figurer sur leur liste de nouvelles tentatives.

## Voir aussi {#see-also}

- [Bonnes pratiques](./best-practices.md) — modèles récurrents dans toutes les recettes
- [Configuration](./configuration.md) — chaque option utilisée ici
- [Infrastructure](./infrastructure.md) — approvisionnement déclaratif
- [Orchestrateur](./orchestrator.md) — comment l'orchestrateur exécute tout cela
