---
sidebar_position: 2
id: "fr/titan/recipes/api-service"
slug: "/fr/docs/titan/recipes/api-service"
title: "Pile de services API"
description: "Composez votre infrastructure d'API avec des limites explicites pour l'authentification, la mise en cache, l'état de santé et l'instrumentation."
locale: "fr"
canonicalId: "titan/recipes/api-service"
canonicalSha256: "b357f04172e32e06"
---

# Pile de services API {#api-service-stack}

Cette recette compose les fournisseurs d'une application API. L'importation des modules
n'expose pas de serveur HTTP, n'autorise pas les requêtes et n'instrumente pas chaque méthode.
L'application doit connecter ces fournisseurs à ses chemins de service et de transport.

## Structure {#shape}

| Exigence | Périmètre d'implémentation |
| --- | --- |
| Authentification | Configurez l'authentification Netron et l'autorisation applicative ; `titan-auth` fournit les primitives de vérification |
| Base de données | Fournissez une connexion, un schéma et une politique de dépôt |
| Cache | Commencez avec un cache local ; un cache L2 partagé nécessite un `IL2CacheAdapter` |
| Limitation de débit | Vérifiez une clé dérivée de l'identité vérifiée de l'appelant ; le stockage partagé doit être effectivement connecté |
| État de santé | Enregistrez les indicateurs de dépendances et exposez explicitement toute route de sonde HTTP |
| Métriques | Enregistrez les observations applicatives et choisissez le stockage d'historique ; la sortie texte optionnelle est distincte |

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

L'application implémente les flèches allant du traitement des requêtes vers la limitation de débit,
le cache et les métriques. Configurez les indicateurs de santé pour les dépendances requises par
la politique de disponibilité (*readiness*) ; l'importation des modules n'enregistre pas automatiquement chaque dépendance.

## `AppModule` {#appmodule}

Cette configuration de fournisseurs suppose que PostgreSQL et Redis sont disponibles. Elle utilise
un cache et un historique de métriques en mémoire afin que leur durée de vie soit explicite.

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

Validez la configuration requise avant le démarrage. Enregistrez les fournisseurs de services
de l'application et configurez son [authentification Netron](../netron/authentication.md)
avant d'exposer un écouteur. Consultez [auth](../modules/auth.mdx) pour la configuration de la
vérification ; l'importation seule de ce module n'authentifie pas les appels Netron.

La fabrique de limitation de débit utilise le service Redis par défaut lorsque `storageType: 'redis'`
est configuré. Si aucun client Redis Titan par défaut n'est enregistré, la fabrique lève une exception
(elle ne bascule **pas** vers la mémoire) ; enregistrez donc `TitanRedisModule` avant
d'utiliser la limitation de débit adossée à Redis. Les noms Redis n'assignent pas implicitement de clients
aux autres modules. Ajoutez la persistance SQL des métriques à l'aide du [contrat d'adaptateur de stockage](../modules/metrics.mdx#storage-and-commit-boundaries).

## Un `@Service` typique {#a-typical-service}

Un service peut créer ce lecteur une seule fois et l'appeler après l'autorisation et la limitation
de débit. L'appelant fournit le cache, le fournisseur de métriques et la recherche dans le dépôt ;
cet utilitaire relève du code applicatif et non d'un export Titan.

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

Pour les résultats dépendant du locataire, incluez le locataire vérifié dans la clé et appliquez
la politique d'accès du dépôt avant de renvoyer des données. Ne mettez pas un résultat en cache sous
une clé partagée par des appelants disposant d'une visibilité différente. Invalidez les clés concernées après
une écriture réussie. L'utilitaire ne fusionne les chargements concurrents qu'au sein de cette instance
d'utilitaire ; il ne s'agit ni d'une transaction distribuée ni d'un registre d'idempotence.

`recordTyped` met à jour le registre et met un échantillon d'historique en file d'attente. À l'inverse, `@Metrics`
nécessite `attachMetricsService(instance, service)` et ne met à jour que le registre.
Aucun de ces deux chemins n'est installé automatiquement par `collection.rpc`.

## Notes de câblage inter-modules {#cross-module-wiring-notes}

| Aspect | Câblage requis |
| --- | --- |
| Cache partagé | Implémentez ou fournissez `IL2CacheAdapter` ; un client `ioredis` brut ne satisfait pas le contrat d'adaptateur de cache |
| Santé de la base de données | Fournissez `execute`, `raw` ou `query` via un adaptateur ; un objet Kysely ne peut pas être passé directement |
| Santé de Redis | Passez explicitement le client sélectionné à l'indicateur |
| Révocation JWT | L'expiration du cache de vérification n'équivaut pas à une révocation de jeton ; implémentez séparément la politique de révocation et de session requise |
| Décorateur d'authentification de méthode | `@RequireAuth` nécessite `__authMiddleware__` et un argument de type requête contenant des en-têtes ; des arguments RPC arbitraires ne fournissent pas ce contexte |
| Décorateur de limitation de débit | Résout `__rateLimitService__` ou le service ambiant configuré ; l'absence de service autorise l'appel. Utilisez une identité vérifiée pour la clé |
| Points de terminaison de santé | `HealthService` fournit les résultats ; les routes applicatives choisissent le statut HTTP, l'accès et la politique de vivacité/disponibilité (*liveness*/*readiness*) |
| Nettoyage | Arrêtez les producteurs et attendez la persistance ; invoquez explicitement le nettoyage exigé par le [contrat de cycle de vie](../modules/lifecycle-reference.mdx) |

## Liste de vérification en production {#production-checklist}

- Vérifiez le chemin client authentifié et le rejet des opérations non autorisées.
- Testez les défauts de cache, les écritures, l'invalidation et la séparation des locataires via le service.
- Vérifiez les limites de débit entre les instances d'application en utilisant le véritable backend partagé.
- Enregistrez et testez les indicateurs de santé des dépendances ; ne déterminez pas la disponibilité uniquement à partir de vérifications en mémoire.
- Enregistrez, videz (*flush*) et interrogez une métrique connue ; l'historique en mémoire disparaît au redémarrage.
- Testez l'arrêt et la reprise avec les responsables de stockage et de connexion sélectionnés.

Ces modules n'intègrent aucun écouteur HTTP `/metrics`, `/healthz` ou `/readyz`.
Exposez et sécurisez les routes dont le déploiement a réellement besoin.

## Voir aussi {#see-also}

- [Flotte de workers](./worker-fleet.md) — lorsque la charge de travail repose sur des
  tâches asynchrones plutôt que sur des gestionnaires de requêtes
- [Pile d'observabilité](./observability-stack.md) — au-delà des métriques :
  traces et telemetry-relay pour l'envoi inter-pods
- [SaaS multi-locataire](./multi-tenant-saas.md) — étend cette pile
  avec une isolation des locataires pilotée par RLS
