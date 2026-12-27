---
sidebar_position: 13
id: "fr/omnitron/recipes"
slug: "/fr/docs/omnitron/recipes"
title: "Recettes"
description: "Solutions étape par étape pour les modèles multi-processus courants."
locale: "fr"
canonicalId: "omnitron/recipes"
canonicalSha256: "fd7e9ee1228310f4"
---

# Recettes {#recipes}

Modèles prêts à copier et adapter pour les architectures opérationnelles qui
reviennent régulièrement en production. Chaque recette présente la topologie, la
structure `defineSystem` qui la matérialise et les pièges
à connaître.

Les noms d'exemples utilisés tout au long du guide sont génériques : remplacez-les par ceux qui correspondent à votre
domaine.

## 1. Fan-in basé sur les streams (ingestion → agrégation → exposition) {#1-stream-based-fan-in-ingest--aggregate--serve}

**Quand l'utiliser :** flux de données en temps réel provenant de nombreuses sources
externes (WebSockets de places de marché, capteurs IoT, API partenaires) ;
nécessite une agrégation avant le stockage et l'exposition.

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

- **`collector`** — un seul processus maintient toutes les connexions WS externes
  et publie les ticks bruts dans un stream Redis. Instance unique
  (vous ne voulez pas que N pods ouvrent chacun le même WS vers la place de marché).
- **`stream-aggregator`** — consomme le stream, calcule les VWAP et les
  agrégats par symbole, puis écrit dans Postgres + cache. Une instance
  unique avec un groupe de consommateurs vous permet de passer à l'échelle
  horizontalement plus tard en ajoutant d'autres instances.
- **`ohlcv-aggregator`** — génération de chandeliers gourmande en CPU
  (5m / 1h / 1d). Pool de N workers avec équilibrage de charge P2C.
- **`http`** — API publique en lecture + déclencheurs `@Cron` qui distribuent
  le travail au pool ohlcv via `topology.access`.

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
  shutdown: { priority: 20, timeout: 15_000, drainConnections: true },
});
```

Le drainage s'effectue dans l'ordre inverse des dépendances : http cesse d'accepter
les requêtes en premier, puis ohlcv termine les chandeliers en cours, puis les
agrégateurs vident le stream, et enfin collector ferme les connexions WS.

### Pourquoi des streams Redis (et non du pub/sub) ? {#why-redis-streams-not-pubsub}

- **Durabilité** — XADD persiste les données ; les abonnés peuvent se déconnecter et
  reprendre à partir du dernier identifiant acquitté.
- **Groupes de consommateurs** — plusieurs pods agrégateurs peuvent se répartir le travail
  avec une garantie de livraison au moins une fois (*at-least-once*).
- **Rejeu** — déboguez en relançant un agrégateur à partir d'un identifiant
  de stream antérieur.

Le pub/sub fonctionne en *fire-and-forget* — très bien pour l'invalidation de cache, inadapté
pour des données brutes que vous ne pouvez pas vous permettre de perdre.

### Pièges à éviter {#gotchas}

- **Processus collector unique.** Si vous passez collector à `instances: 2`,
  les deux se connecteront à la même place de marché — vous atteindrez les limites
  de débit ou recevrez des ticks en double.
- **Accumulation dans le stream.** Si l'agrégateur prend du retard, XADD finit par
  échouer ou le stream croît sans limite. Surveillez la longueur du stream
  (`XLEN`) et configurez un plafond de troncature `MAXLEN ~` côté producteur.
- **Conflits d'identifiants de groupe de consommateurs lors d'un redémarrage progressif (*rolling restart*).** Utilisez des
  identifiants de consommateur stables afin que le rééquilibrage soit propre. Omnitron injecte
  `OMNITRON_APP_NAME` (ainsi que `OMNITRON_PROJECT` / `OMNITRON_STACK`
  en mode stack) dans chaque processus géré — dérivez l'identifiant du consommateur
  à partir de ces variables plutôt que d'une valeur aléatoire générée au démarrage. (Il n'existe pas
  de variable `OMNITRON_INSTANCE_ID` par instance ; les instances d'un pool ne sont pas
  adressables individuellement via l'environnement, ce qui constitue une raison supplémentaire de
  conserver ici les consommateurs de stream en instance unique.)

## 2. Pool de workers intensifs en CPU avec équilibrage P2C {#2-cpu-bound-worker-pool-with-p2c-balancing}

**Quand l'utiliser :** chemins de requêtes nécessitant un traitement CPU coûteux
(transformations d'images, transcodage vidéo, génération de preuves ZK,
inférence ML, agrégation de chandeliers).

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

L'équilibreur de charge de l'orchestrateur utilise l'algorithme **power-of-two-choices** (P2C) :
il choisit 2 workers au hasard et envoie la tâche au moins chargé. Peu coûteux à
calculer, équilibrage quasi optimal — surpasse le round-robin sous charge
asymétrique.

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

### Pièges à éviter {#gotchas-1}

- **Les workers doivent être sans état entre les appels.** La répartition du pool
  sélectionne n'importe quel worker — si une requête stocke un état en mémoire du worker
  pour la requête suivante, votre comportement sera incohérent.
- **Démarrage lourd par worker.** N forks impliquent N copies de chaque
  module chargé en processus — Sharp, TensorFlow, etc. consomment de la RAM
  proportionnellement. Dimensionnez `instances` avec justesse.
- **`topology.access` est obligatoire.** Sans cela, `queryInterface`
  sur le service worker ne renvoie rien — le processus http
  bascule silencieusement sur un traitement en processus et vous vous demandez pourquoi
  le pool reste inactif.

## 3. Tâches planifiées distribuées vers un pool {#3-scheduler-triggered-work-dispatched-to-a-pool}

**Quand l'utiliser :** tâches CPU périodiques (génération nocturne de chandeliers,
consolidation de rapports, préchauffage de cache).

### Topologie {#topology-2}

Le planificateur s'exécute dans le processus http (ou dans tout processus toujours
actif) ; il distribue le travail à un pool voisin via `topology`.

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

`@Cron` est importé depuis `@omnitron-dev/titan-scheduler` (un
paquet distinct des décorateurs principaux de `@omnitron-dev/titan`).
La syntaxe à 6 champs présentée ici inclut un champ initial pour les secondes ;
la syntaxe standard à 5 champs fonctionne également.

Modèle : **les processus toujours actifs portent la planification ; les pools exécutent
le travail.** Cela maintient la boucle d'événements http réactive (elle se contente de
distribuer) et isole le pool du trafic des requêtes.

### Piège à éviter — `instances > 1` sur l'hôte du planificateur {#gotcha--instances--1-on-the-scheduler-host}

Si le processus http s'exécute lui-même sous forme de pool (`instances: 4`), le
`@Cron` se déclenche 4 fois par tick. Deux options :

- Exécutez le planificateur dans un processus dédié à instance unique, ou
- Utilisez `titan-scheduler.persistence` avec un verrou distribué afin qu'une
  seule instance se déclenche par tick.

## 4. Application WebSocket temps réel aux côtés d'un RPC HTTP {#4-websocket-realtime-app-alongside-http-rpc}

**Quand l'utiliser :** toute application qui sert à la fois du RPC requête/réponse
et du push en direct (chat, notifications, tableaux de bord).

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

Un même processus sert les deux transports ; les clients utilisent celui qui
convient le mieux à leur modèle de session. La passerelle route `/api/realtime/`
vers `:3005` et `/ws/` vers `:3006`.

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

`proxy_read_timeout 7d` permet aux connexions de longue durée de survivre à
l'inactivité au niveau de la passerelle.

### Pièges à éviter {#gotchas-2}

- **L'authentification sur WS** s'exécute uniquement lors de la **requête de mise à niveau (*upgrade*)**. Fermer
  et rouvrir le WS après une rotation de jeton est le modèle le plus sûr —
  n'essayez pas de réauthentifier une socket déjà ouverte.
- **Sessions persistantes (*sticky sessions*)** lors de la mise à l'échelle de realtime sur plusieurs pods.
  Utilisez soit un équilibreur de charge *sticky*, soit un routage par hachage de l'identifiant utilisateur.
- **Ne partagez pas les ports `realtime` et `http` entre plusieurs pods.** Le trafic WS
  doit aboutir sur le pod qui détient la socket de l'utilisateur.

## 5. Pipeline de dépôt / règlement en plusieurs étapes {#5-multi-step-deposit--settlement-pipeline}

**Quand l'utiliser :** workflows qui s'étendent sur plusieurs processus ou
systèmes externes (traitement des paiements, étapes de chaîne logistique,
pipelines ML multi-étapes).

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
shutdown: { priority: 15, timeout: 10_000, drainConnections: true },
```

Le worker est configuré avec `critical: false` — son absence ne fait pas tomber le
démon. Les dépôts en échec remontent via les métriques et sont réessayés lors de
l'interrogation suivante.

### Pourquoi un processus worker distinct ? {#why-a-separate-worker-process}

- **Isolation des pannes.** Une entrée invalide dans le mempool tue le worker,
  pas la surface http.
- **Observabilité indépendante.** Les journaux du worker peuvent être filtrés
  séparément ; les métriques sont étiquetées par worker.
- **Liberté de redémarrage.** `omnitron restart deposit-worker` redémarre
  le worker sans interrompre l'API.

## 6. Stockage objet avec transformations d'images {#6-object-storage-with-image-transforms}

**Quand l'utiliser :** tout service qui diffuse des médias téléversés par les
utilisateurs et applique des transformations à la demande (redimensionnement, conversion de format,
filigranage).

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

- **Les routes personnalisées peuvent contourner l'authentification RPC.** L'exemple ci-dessus
  appelle explicitement `assertAccess('read')`. Ne l'omettez pas —
  l'histoire regorge de routes « d'aperçu public » qui ont exposé
  des données privées.
- **`maxRequestSize: '10gb'`** est l'un des rares endroits où les valeurs par défaut
  de Node sont irréalistes. Définissez-le explicitement.
- **Diffusez la réponse en flux (*stream*).** Ne mettez pas en tampon les images transformées en
  mémoire ; redirigez directement vers `Response.body`.

## 7. Isolation des données par locataire via RLS {#7-per-tenant-data-isolation-via-rls}

**Quand l'utiliser :** SaaS multi-tenant où une seule instance Postgres
héberge les données de nombreux locataires et où l'application garantit
l'isolation.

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

Chaque backend de votre *fan-out* utilise le **même** wrapper
d'invocation — la politique s'applique ainsi de manière uniforme, que l'appel
provienne de http, d'un WebSocket ou d'une communication inter-services.

### Contourner la RLS pour les opérations d'administration {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` est volontairement visible — il ressort clairement dans les diffs
de revue de code. Recherchez-le lors de vos audits.

## 8. Mode maintenance rechargeable à chaud {#8-hot-reloadable-maintenance-mode}

**Quand l'utiliser :** interruption planifiée, réponse d'urgence ou
dégradation gracieuse.

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

Le bloc Lua de la passerelle (voir [Bonnes pratiques](./best-practices.md#reverse-proxy-with-maintenance-mode-flag-in-redis))
lit un indicateur Redis à chaque requête, mis en cache pendant 1 s. Basculez cet
indicateur depuis n'importe quelle surface opérateur — CLI, application web ou directement via
`redis-cli`.

```bash
# Enable maintenance
redis-cli SET platform:maintenance 1
# Disable
redis-cli DEL platform:maintenance
```

Aucun redémarrage du démon, aucune reconfiguration de l'équilibreur de charge, bascule instantanée.

## 9. Console opérateur routée en oignon {#9-onion-routed-operator-console}

**Quand l'utiliser :** surfaces opérateur sensibles (application web d'administration,
tableaux de bord d'incidents) qui ne doivent pas disposer de DNS public ni de TLS public.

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

`omnitron tor` affiche les adresses `.onion` une fois que le conteneur tor
a démarré (généralement en 30 à 90 s). Les clés résident dans un
volume persistant ; la même adresse est conservée après un redémarrage.

Une défense en profondeur — cela ne remplace pas le RBAC, mais retire
entièrement la surface opérateur de l'analyse publique.

## 10. Maillage de services inter-applications via la topologie {#10-cross-app-service-mesh-via-topology}

**Quand l'utiliser :** applications qui doivent appeler directement des services d'autres
applications, et pas seulement via une infrastructure partagée (base de données,
file d'attente).

```typescript
// app: ledger
processes: [{
  name: 'http',
  module: './app.module.js',
  topology: { access: ['PriceFeed'] },        // ← from a different app
  // ...
}]

// app: market — exposes PriceFeed
processes: [{
  name: 'http',
  module: './app.module.js',
  topology: { expose: true },                  // ledger can now resolve it
}]
```

En coulisses, Omnitron enregistre `PriceFeed` sur le bus Netron du
démon lorsque `market` démarre. Le processus `http` de ledger reçoit un
proxy à répartition de charge injecté par DI sous
`createToken('topology:PriceFeed')`.

Aucune URL, aucun code de découverte de services, aucun DNS — purement déclaratif.

## 11. Base de données par application avec infrastructure partagée {#11-per-app-database-with-shared-infrastructure}

**Quand l'utiliser :** applications qui ont besoin d'une isolation des données sans
multiplication de l'infrastructure.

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

Omnitron détecte les deux déclarations `database: true`, provisionne
un seul conteneur Postgres, y crée une base de données `ledger` et une base de données
`media`, et injecte pour chaque application une variable `DATABASE_URL` contenant le
bon nom de base de données.

Chaque application lit sa variable `DATABASE_URL` depuis l'environnement et ignore
totalement l'existence de l'autre. Les sauvegardes peuvent cibler une base de données sans toucher
à l'autre.

## 12. Rechargement à chaud en développement avec des dépendances partagées du workspace {#12-dev-hot-reload-with-shared-workspace-deps}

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

Le compilateur de bootstrap et le bundler d'application doivent utiliser la même politique de résolution des paquets. Les points d'entrée TypeScript du workspace appartiennent au graphe d'importation compilé, y compris leurs importations relatives et leurs décorateurs. Les paquets compilés et les modules intégrés de Node restent externes. Esbuild observe ensuite les modifications apportées aux sources importées du workspace et recompile l'application concernée ; aucun second observateur de bibliothèque n'est nécessaire pour les paquets exportant leurs sources.

Une bibliothèque partagée conserve la propriété de ses dépendances. Si elle importe un paquet compilé déclaré uniquement dans cette bibliothèque, le build d'exécution doit conserver cette résolution et cette version exactes. Les applications ne doivent pas répéter ces dépendances simplement pour permettre le chargement d'un point d'entrée de développement empaqueté. Les builds locaux générés évoluent avec l'installation du workspace ; les archives de release utilisent leur fermeture de dépendances vérifiée indépendamment.

Les applications bootstrap utilisent ce graphe d'importation. `watch.directory`, `watch.include` et `watch.ignore` configurent l'observateur du système de fichiers pour les applications basées sur des commandes ; y ajouter des répertoires n'étend pas le graphe d'importation d'une application bootstrap. Un paquet n'exportant que `dist` est une dépendance compilée : modifier son répertoire `src` non importé ne peut pas recompiler automatiquement un consommateur.

Avant de valider une configuration de développement, modifiez une bibliothèque partagée dans un environnement de test isolé et vérifiez à la fois une nouvelle lecture de définition et une recompilation de l'application. Un build de release réussi ne suffit pas à vérifier ce chemin source. Un propriétaire résident plus ancien peut encore utiliser un compilateur de définitions incompatible après une mise à niveau du backend. Inspectez `omnitron backend status` et qualifiez le chemin source de ce propriétaire ; remplacez-le uniquement via une transition contrôlée qui préserve les autres charges de travail.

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

Les deux stacks s'exécutent côte à côte. `omnitron stack start <project> dev` lance la stack dev ; il en va de même pour staging. Elles ne partagent aucun état.

## 14. Récepteur de webhooks en parallèle du RPC {#14-webhook-receiver-alongside-rpc}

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

Modèle : **accuser réception rapidement, traiter en asynchrone.** Les émetteurs de webhooks tiers ont des délais d'expiration stricts (souvent 5 s) ; répondre `200 OK` en quelques millisecondes vous évite d'entrer dans leur file de réessai.

## Voir aussi {#see-also}

- [Bonnes pratiques](./best-practices.md) — modèles récurrents dans toutes les recettes
- [Configuration](./configuration.md) — chaque option utilisée ici
- [Infrastructure](./infrastructure.md) — provisionnement déclaratif
- [Orchestrateur](./orchestrator.md) — comment l'orchestrateur exécute tout cela
