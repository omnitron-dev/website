---
sidebar_position: 2
id: "fr/titan/recipes/api-service"
slug: "/fr/docs/titan/recipes/api-service"
title: "Pile de service API"
description: "Composez une infrastructure API avec des frontières explicites d'authentification, de mise en cache, de santé et d'instrumentation."
locale: "fr"
canonicalId: "titan/recipes/api-service"
canonicalSha256: "c99eacfb70c5a8b5"
---

# Pile de service API {#api-service-stack}

Cette recette compose des fournisseurs pour une application API. L'importation des modules n'expose pas de serveur HTTP, n'autorise pas les requêtes et n'instrumente pas chaque méthode. L'application doit connecter ces fournisseurs à ses chemins de service et de transport.

## Structure {#shape}

| Exigence | Frontière d'implémentation |
| --- | --- |
| Authentification | Configurez l'authentification Netron et l'autorisation de l'application ; `titan-auth` fournit les primitives de vérification |
| Base de données | Fournissez une connexion, un schéma et une politique de dépôt |
| Cache | Commencez avec un cache local ; le L2 partagé nécessite un `IL2CacheAdapter` |
| Limites de débit | Vérifiez une clé dérivée de l'identité vérifiée de l'appelant ; le stockage partagé doit être effectivement connecté |
| Santé | Enregistrez les indicateurs de dépendance et exposez explicitement toutes les routes de sonde HTTP |
| Métriques | Enregistrez les observations de l'application et choisissez le stockage d'historique ; la sortie texte optionnelle est séparée |

## Architecture {#architecture}

```mermaid
flowchart LR
  Client[Client] --> Boundary[Configured Netron authentication]
  Boundary --> API[Application authorization and service methods]
  API --> Limit[RateLimitService]
  API --> Cache[Local cache]
  API --> DB[DatabaseManager and repositories]
  API --> Metrics[MetricsService]
  Limit --> Redis[(Configured Redis client)]
  DB --> PG[(PostgreSQL)]
  Metrics --> History[(Selected metric history store)]
  Probe[Application HTTP probe route] --> Health[HealthService indicators]
```

L'application implémente les flèches allant du traitement des requêtes vers la limitation de débit, le cache et les métriques. Configurez les indicateurs de santé pour les dépendances requises par la politique de disponibilité (readiness) ; l'importation des modules n'enregistre pas automatiquement chaque dépendance.

## `AppModule` {#appmodule}

Cette configuration de fournisseurs suppose que PostgreSQL et Redis sont disponibles. Elle utilise un cache en mémoire et un historique de métriques en mémoire afin que leur durée de vie soit explicite.

```typescript
import { Module } from '@omnitron-dev/titan';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';
import { TitanRedisModule } from '@omnitron-dev/titan-redis';
import { TitanDatabaseModule } from '@omnitron-dev/titan-database';
import { TitanCacheModule } from '@omnitron-dev/titan-cache';
import { TitanRateLimitModule } from '@omnitron-dev/titan-ratelimit';
import { TitanHealthModule } from '@omnitron-dev/titan-health';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    LoggerModule.forRoot({ level: 'info', redact: ['password', 'token'] }),
    TitanRedisModule.forRoot({
      config: { host: 'localhost', port: 6379, db: 0 },
    }),
    TitanDatabaseModule.forRoot({
      connection: {
        dialect: 'postgres',
        connection: process.env.DATABASE_URL!,
      },
    }),
    TitanCacheModule.forRoot({ maxSize: 5_000, defaultTtl: 60, evictionPolicy: 'lru' }),
    TitanRateLimitModule.forRoot({
      storageType: 'redis',
      strategy: 'sliding-window',
      defaultLimit: 100,
      defaultWindowMs: 60_000,
    }),
    TitanHealthModule.forRoot({
      enableMemoryIndicator: true,
      enableEventLoopIndicator: true,
      timeout: 3_000,
    }),
    TitanMetricsModule.forRoot({
      appName: 'my-api',
      collection: { process: true, system: false, interval: 10_000 },
      storage: { type: 'memory', batchSize: 500, flushInterval: 10_000 },
    }),
  ],
})
export class AppModule {}
```

Validez la configuration requise avant le démarrage. Enregistrez les fournisseurs de services de l'application et configurez son [authentification Netron](../netron/authentication.md) avant d'exposer un écouteur. Consultez [auth](../modules/auth.mdx) pour la configuration de la vérification ; l'importation de ce module seul n'authentifie pas les appels Netron.

La fabrique de limitation de débit utilise le service Redis par défaut. Si elle ne parvient pas à obtenir un client, sa fabrique peut se replier sur la mémoire ; vérifiez donc le stockage sélectionné dans l'application en cours d'exécution. Les noms Redis n'assignent pas implicitement de clients aux autres modules. Ajoutez la persistance SQL des métriques à l'aide du [contrat d'adaptateur de stockage](../modules/metrics.mdx#storage-and-commit-boundaries).

## Un `@Service` typique {#a-typical-service}

Un service peut créer ce lecteur une seule fois et l'appeler après l'autorisation et la limitation de débit. L'appelant fournit le cache, le fournisseur de métriques et la recherche dans le dépôt ; cet utilitaire relève du code applicatif, et non d'un export Titan.

```typescript
import { createCacheGetOrSet, type ICache } from '@omnitron-dev/titan-cache';
import type { IMetricsService } from '@omnitron-dev/titan-metrics';

export function createCachedReader<T>(
  cache: ICache<T>,
  metrics: IMetricsService,
  load: (id: string) => Promise<T>,
) {
  const getOrSet = createCacheGetOrSet(cache);
  return async (id: string): Promise<T> => {
    const started = performance.now();
    const labels = { app: 'my-api', operation: 'read' };
    try {
      return await getOrSet(`record:${id}`, () => load(id), { ttl: 60 });
    } finally {
      metrics.recordTyped('histogram', 'api_read_duration_seconds', labels,
        (performance.now() - started) / 1000);
    }
  };
}
```

Pour les résultats dépendant du locataire (tenant), incluez le locataire vérifié dans la clé et appliquez la politique d'accès du dépôt avant de renvoyer les données. Ne mettez pas en cache un résultat sous une clé partagée par des appelants ayant une visibilité différente. Invalidez les clés affectées après une écriture réussie. L'utilitaire ne fusionne les chargements concurrents qu'au sein de cette instance d'utilitaire ; ce n'est ni une transaction distribuée ni un registre d'idempotence.

`recordTyped` met à jour le registre et place un échantillon d'historique en file d'attente. `@Metrics` nécessite en revanche `attachMetricsService(instance, service)` et ne met à jour que le registre. Aucun des deux chemins n'est installé automatiquement par `collection.rpc`.

## Notes de câblage inter-modules {#cross-module-wiring-notes}

| Sujet | Câblage requis |
| --- | --- |
| Cache partagé | Implémentez/fournissez `IL2CacheAdapter` ; un client `ioredis` brut ne satisfait pas le contrat d'adaptateur de cache |
| Santé de la base de données | Fournissez `execute`, `raw` ou `query` via un adaptateur ; un objet Kysely ne peut pas être passé directement |
| Santé de Redis | Passez explicitement le client sélectionné à l'indicateur |
| Révocation JWT | L'expiration du cache de vérification ne constitue pas une révocation de jeton ; implémentez séparément la politique de révocation/session requise |
| Décorateur d'authentification de méthode | `@RequireAuth` nécessite `__authMiddleware__` et un argument de type requête contenant des en-têtes ; des arguments RPC arbitraires ne fournissent pas ce contexte |
| Décorateur de limitation de débit | Résout `__rateLimitService__` ou le service configuré ambiant ; un service absent autorise l'appel. Utilisez une identité vérifiée pour la clé |
| Points de terminaison de santé | `HealthService` fournit les résultats ; les routes de l'application choisissent le statut HTTP, l'accès et la politique de vivacité/disponibilité (liveness/readiness) |
| Nettoyage | Arrêtez les producteurs et attendez la persistance ; invoquez explicitement le nettoyage exigé par le [contrat de cycle de vie](../modules/lifecycle-reference.mdx) |

## Liste de contrôle pour la production {#production-checklist}

- Vérifiez le chemin client authentifié et le rejet des opérations non autorisées.
- Testez les défauts de cache (cache misses), les écritures, l'invalidation et la séparation des locataires à travers le service.
- Vérifiez les limites de débit entre les instances de l'application en utilisant le véritable backend partagé.
- Enregistrez et testez les indicateurs de santé des dépendances ; ne déterminez pas la disponibilité à partir des seuls contrôles en mémoire.
- Enregistrez, videz (flush) et interrogez une métrique connue ; l'historique en mémoire disparaît au redémarrage.
- Testez l'arrêt et la reprise en utilisant les propriétaires de stockage et de connexion sélectionnés.

Il n'existe aucun écouteur HTTP intégré `/metrics`, `/healthz` ou `/readyz` dans ces modules. Exposez et sécurisez les routes dont le déploiement a réellement besoin.

## Voir aussi {#see-also}

- [Flotte de workers](./worker-fleet.md) — lorsque la charge de travail repose sur des tâches asynchrones plutôt que sur des gestionnaires de requêtes
- [Pile d'observabilité](./observability-stack.md) — au-delà des métriques : traces + telemetry-relay pour l'acheminement inter-pods
- [SaaS multi-locataire](./multi-tenant-saas.md) — étend cette pile avec l'isolation des locataires pilotée par RLS
