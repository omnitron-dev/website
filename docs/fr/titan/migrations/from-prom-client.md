---
sidebar_position: 4
id: "fr/titan/migrations/from-prom-client"
slug: "/fr/docs/titan/migrations/from-prom-client"
title: "Migrer depuis prom-client"
description: "Remplacer prom-client par titan-metrics."
locale: "fr"
canonicalId: "titan/migrations/from-prom-client"
canonicalSha256: "db60f09de1f44c62"
---

# Migrer depuis prom-client {#from-prom-client}

Ce guide s'adresse aux applications qui utilisent déjà `prom-client` et souhaitent adopter l'instrumentation in-process et le stockage de séries temporelles de Titan. `titan-metrics` dispose de son propre registre ; ce n'est ni un wrapper autour de `prom-client`, ni une implémentation de substitution directe de son API. L'exposition au format texte est facultative. Vérifiez les noms des métriques, les unités, les bornes des buckets, les labels et la sémantique des compteurs avant de modifier un tableau de bord existant.

## En un coup d'œil {#at-a-glance}

| `prom-client`                             | `titan-metrics`                                |
| ----------------------------------------- | ---------------------------------------------- |
| `new Registry()`                          | `MetricsService` (singleton fourni par l'injection de dépendances) |
| `new Counter({ name, help, labelNames })` | `metrics.recordTyped('counter', name, labels, 1)` |
| `new Gauge(...)`                          | `metrics.recordTyped('gauge', name, labels, v)` |
| `new Histogram({ buckets })`              | `metrics.recordTyped('histogram', name, labels, v)` |
| `register.metrics()`                      | `metrics.getPrometheusText()`                  |
| `collectDefaultMetrics()`                 | `collection: { process: true }` (jeu de métriques différent) |
| Registre personnalisé par application     | `appName` du collecteur ; labels `app` explicites sur les échantillons personnalisés |
| (aucun stockage intégré)                  | En mémoire par défaut ; adaptateur SQL + connexion + schéma pour la persistance |
| (nettoyage manuel)                        | `retention: { maxAge: '7d' }` (automatique)    |
| (route d'exposition manuelle)             | Route HTTP de l'application ; Netron RPC est un protocole différent |

## Exemple concret comparatif {#a-side-by-side-concrete-example}

Supposons que vous instrumentiez actuellement un gestionnaire HTTP comme ceci :

```typescript
// prom-client
import { Counter, Histogram, register, collectDefaultMetrics }
  from 'prom-client';

collectDefaultMetrics();

const httpRequests = new Counter({
  name: 'http_requests_total',
  help: 'HTTP requests',
  labelNames: ['route', 'status'],
});

const httpDuration = new Histogram({
  name: 'http_request_duration_ms',
  help: 'HTTP latency (ms)',
  labelNames: ['route'],
  buckets:    [5, 25, 100, 500, 2500],
});

app.post('/orders', async (req, res) => {
  const end = httpDuration.startTimer({ route: '/orders' });
  try {
    const order = await orders.create(req.body);
    res.json(order);
    httpRequests.inc({ route: '/orders', status: '200' });
  } catch (e) {
    httpRequests.inc({ route: '/orders', status: '500' });
    throw e;
  } finally { end(); }
});

app.get('/metrics', async (_req, res) => {
  res.type(register.contentType).end(await register.metrics());
});
```

L'exemple Titan enregistre un compteur explicite. Pour mesurer la durée d'une méthode, utilisez `recordTyped('histogram', ...)` autour de l'opération dont vous souhaitez mesurer le temps d'exécution :

```typescript
// titan-metrics
import { Module, Service, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { TitanMetricsModule, MetricsService, METRICS_SERVICE_TOKEN }
  from '@omnitron-dev/titan-metrics';

@Service('orders@1.0.0')
class OrdersService {
  constructor(
    @Inject(METRICS_SERVICE_TOKEN) private readonly metrics: MetricsService,
  ) {}

  @Public()
  async create(input: CreateOrder) {
    const order = await this.repo.create(input);
    // Custom metrics use recordTyped — there is no counter/histogram
    // option on @Metrics.
    this.metrics.recordTyped('counter', 'orders_processed_total', { app: 'orders-api', status: 'ok' }, 1);
    return order;
  }
}

@Module({
  imports: [
    TitanMetricsModule.forRoot({
      appName:    'orders-api',
      collection: { enabled: true, process: true, system: false },
      storage:    { type: 'memory' },
    }),
  ],
  providers: [OrdersService],
})
class AppModule {}
```

:::note
`@Metrics()` n'enregistre des métriques qu'une fois l'instance liée au `MetricsService` via `attachMetricsService(instance, service)` — `forRoot()` ne le fait pas automatiquement. L'approche impérative avec `recordTyped` (en utilisant le service injecté) fonctionne sans câblage supplémentaire.
:::

Si vous avez besoin du texte Prometheus brut :

```typescript
const text = await metrics.getPrometheusText();
// Serve from any HTTP route, or expose via the RPC service.
```

## Migration étape par étape {#step-by-step-migration}

### 1. Installer le module tout en conservant `prom-client` pour le moment {#1-install-the-module-keep-prom-client-for-now}

```bash
pnpm add @omnitron-dev/titan-metrics
```

Ne désinstallez pas encore `prom-client` — vous le supprimerez en dernier.

### 2. Démarrer le module {#2-boot-the-module}

```typescript
TitanMetricsModule.forRoot({
  appName:    'my-service',
  collection: { enabled: true, process: true, system: false },
  storage:    { type: 'memory' },  // try sqlite/postgres later
})
```

`collection.process: true` remplace `collectDefaultMetrics()` — RSS, heap, CPU, temps d'activité. (La latence de la boucle d'événements n'est pas intégrée ; enregistrez vous-même une jauge si vous en avez besoin.)

### 3. Migrer une métrique à la fois {#3-migrate-one-metric-at-a-time}

Pour chaque compteur, jauge ou histogramme existant, écrivez l'équivalent Titan :

```typescript
// Before
const userCreated = new Counter({
  name: 'users_created_total',
  help: 'Users created',
  labelNames: ['source'],
});
userCreated.inc({ source: 'web' });

// After
metrics.recordTyped('counter', 'users_created_total', { app: 'my-service', source: 'web' }, 1);
```

`recordTyped` est l'API canonique : elle alimente à la fois le registre Prometheus et la file d'historique en un seul appel. L'historique devient interrogeable après le vidage (flush) ; les labels `app` personnalisés doivent être explicites. L'historique des compteurs contient les observations fournies, et non la valeur cumulée du registre.

### 4. Migrer la route d'exposition {#4-migrate-the-exposition-route}

```typescript
// Before
app.get('/metrics', async (_req, res) => {
  res.type(register.contentType).end(await register.metrics());
});

// After (HTTP)
app.get('/metrics', async (_req, res) => {
  res.type('text/plain; version=0.0.4').end(await metrics.getPrometheusText());
});

// After (via Netron RPC — what the Omnitron console reads)
// MetricsRpcService (Netron service name 'OmnitronMetrics') is NOT
// auto-registered by the module — expose it yourself, constructing it
// with the injected MetricsService.
```

### 5. Supprimer `prom-client` {#5-drop-prom-client}

Une fois tous les `Counter`, `Gauge` et `Histogram` supprimés :

```bash
pnpm remove prom-client
```

## Conventions de nommage {#naming-conventions}

`prom-client` utilise le format `snake_case`. **`titan-metrics` ne normalise pas les noms de métriques** — `getPrometheusText()` émet le nom exactement tel que vous l'avez enregistré. Les noms de métriques Prometheus ne peuvent contenir que les caractères `[a-zA-Z0-9_:]` ; un nom avec des points comme `users.created.total` serait donc émis tel quel et produirait une exposition **invalide**.

Utilisez le format `snake_case` au niveau de l'appel :

| Ce que vous enregistrez   | Exposition Prometheus       |
| ------------------------ | --------------------------- |
| `users_created_total`    | `users_created_total`       |
| `http_request_duration`  | `http_request_duration`     |
| `orders_processed_total` | `orders_processed_total`    |

Les collecteurs intégrés suivent déjà cette convention (`rpc_requests_total`, `heap_used_bytes`, …) ; respectez-la afin que vos métriques personnalisées soient collectées proprement.

## Labels {#labels}

Même recommandation qu'avec `prom-client` : maintenez une faible cardinalité des labels.

- **À privilégier :** `tier`, `region`, `status`, `route`, `version`.
- **À éviter :** `userId`, `requestId`, `email` — chaque valeur crée une nouvelle série temporelle.

`titan-metrics` acceptera sans problème des labels à forte cardinalité et votre backend de stockage se remplira rapidement. La discipline doit donc s'appliquer au niveau des sites d'appel.

## Histogrammes {#histograms}

`prom-client` vous permet de définir des buckets par histogramme. `titan-metrics` applique à la place un seul jeu de buckets **à l'échelle du registre** : `recordTyped('histogram', …)` enregistre les valeurs dans les buckets configurés du registre (un jeu par défaut, sauf si le registre est construit avec un tableau `buckets` personnalisé) — il n'existe pas d'argument de bucket par appel.

Cinq à dix buckets suffisent généralement. Chaque bucket correspond à une série temporelle distincte : définir trop de buckets a donc un coût réel.

## Métriques par défaut {#default-metrics}

| `prom-client`                         | `titan-metrics`                            |
| ------------------------------------- | ------------------------------------------ |
| `collectDefaultMetrics()`             | `collection: { process: true }`            |
| `collectDefaultMetrics({ register })` | (le registre est géré par le module ; rien à passer) |
| heap / RSS / CPU / uptime             | Inclus via `collection.process` ; échantillonnage à `collection.interval` (5 s par défaut). La latence de la boucle d'événements, le GC et les descripteurs de fichiers ne sont pas intégrés. |

## Persistance — ce que `prom-client` ne fait pas {#persistence--the-bit-prom-client-doesnt-do}

`titan-metrics` vide les échantillons vers le backend de stockage selon une cadence configurable via `storage.flushInterval` (`5_000` ms par défaut). Cela permet d'exécuter des requêtes directement depuis votre application :

```typescript
const series = await metrics.querySeries({
  names:    ['orders_process_ms'],   // array; filter by metric name(s)
  from:     Date.now() - 3_600_000,
  to:       Date.now(),
  interval: '1m',                    // bucket size as a duration string
});
```

Cas d'usage :

- **Console opérateur** sans Prometheus.
- **Logique d'auto-dégradation** qui lit ses propres métriques.
- **Historique SQL partagé** en fournissant un `PostgresMetricsStorage` avec une connexion Kysely et un schéma gérés par l'application. `storage.type` n'est pas une URL ni un paramètre de réplication automatique de flotte.

Le backend `'memory'` est borné et volatile. Il consomme tout de même du CPU et de la mémoire ; sa limite en anneau ne borne pas la cardinalité des labels du registre indépendant.

## Ce qui change {#whats-different}

- **Registre et historique distincts.** L'injection de dépendances fournit un service pour le module ; les appelants peuvent également construire des instances `MetricsRegistry` indépendantes. `appName` ne crée pas d'espace de noms de registre ni ne réétiquette les échantillons personnalisés.
- **`recordTyped` au lieu de constructeurs typés.** Moins verbeux et avec moins d'objets prédéclarés, mais vous perdez la garantie à la compilation que le jeu de labels correspond à la déclaration.
- **Le décorateur `@Metrics()`** instrumente automatiquement une méthode Netron avec le jeu fixe `rpc_requests_total` / `rpc_request_duration_seconds` / `rpc_errors_total`. Il n'accepte qu'une chaîne de label de méthode facultative et nécessite `attachMetricsService`. Il écrit uniquement les métriques du registre, pas l'historique. `collection.rpc: true` n'installe pas ce décorateur ni de middleware.

## Voir aussi {#see-also}

- [`titan-metrics`](../modules/metrics.mdx) — référence complète
- [Bonnes pratiques / Observabilité](../best-practices/observability.md)
- [`titan-telemetry-relay`](../modules/telemetry-relay.mdx) — transfert différé (store-and-forward) pour les déploiements hors ligne ou en périphérie (edge)
