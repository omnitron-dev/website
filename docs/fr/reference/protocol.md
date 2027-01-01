---
id: "fr/reference/protocol"
slug: "/fr/docs/reference/protocol"
title: "Protocole et primitives HTTP"
description: "Contrats réseau et mécanismes HTTP partagés utilisés par le serveur et les clients navigateur."
locale: "fr"
canonicalId: "reference/protocol"
canonicalSha256: "1bb7f4f1c3ab49e9"
---

# Protocole et primitives HTTP {#protocol-and-http-primitives}

Deux paquets regroupent les définitions partagées par Titan et le client navigateur.
La plupart des applications utilisent les API de plus haut niveau côté
[serveur](../titan/netron.md) et côté [client](../frontend/netron/browser.md).
Ces paquets deviennent essentiels pour concevoir un adaptateur, inspecter le
contrat réseau ou diagnostiquer des problèmes de compatibilité.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Famille d'exports | Rôle |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Contrats de service typés faisant office de source unique de vérité, partagés entre `@Service(...)`, `netron-browser` et `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Génération d'identifiants et sa limite sur le réseau |
| `Definition`, `Reference` | Définitions de services et références distantes |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Types partagés de description de services |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Construction de paquets, codes d'opération et types de flux |
| `CORE_TASK_*` (`CORE_TASK_EMIT`, `CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EXPOSE_SERVICE`, `CORE_TASK_UNEXPOSE_SERVICE`, `CORE_TASK_UNREF_SERVICE`, `CORE_TASK_AUTHENTICATE`, `CORE_TASK_QUERY_INTERFACE`, `CORE_TASK_INVALIDATE_CACHE`) | Noms explicites de tâches réseau partagés entre Titan et les pairs navigateur afin que les builds minifiés préservent les noms de routage |
| `RemoteSubscriptions` | Coordinateur d'abonnements partagé par connexion, utilisé par `RemotePeer` côté Titan et `WebSocketPeer` côté navigateur : fusionne les écouteurs concurrents sur un unique `subscribe` distant, acquitte les paquets `emit` entrants qui arrivent avant l'acceptation et met en file d'attente jusqu'à `1000` événements en attente (`maxQueued`) pour une relecture ordonnée, supprime les événements en file en cas de refus, achemine les erreurs de relecture vers `onReplayError`, et vide/rejette les opérations en attente à la déconnexion |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Taxonomie des erreurs, décodage des réponses d'erreur HTTP et utilitaires de délai `Retry-After` partagés par les deux extrémités |
| `TitanError`, `AggregateError`, `ErrorPool` | Échecs structurés (`TitanError.responseStatus` conserve le statut brut du transport HTTP séparément du `httpStatus` mappé, exclu des enveloppes réseau RPC) |
| `createError`, `ensureError`, `isErrorCode` | Construction et affinage d'erreurs |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Classification pour les appelants et les transports |
| `getErrorName`, `getDefaultMessage` | Noms stables et descriptions de repli |

```typescript
import {
  ServiceDescriptor,
  Packet,
  createPacket,
  TYPE_CALL,
  decodeHttpError,
} from '@omnitron-dev/netron-protocol';

interface Catalog {
  read(id: string): Promise<string>;
}

export const CatalogDesc = ServiceDescriptor.of<Catalog>('Catalog', '1.0.0');
export const callPacket = createPacket(
  Packet.nextId(),
  1, // PacketImpulse: 1 = request, 0 = response
  TYPE_CALL,
  { service: CatalogDesc.qualifiedName },
);
export const decoded = decodeHttpError(404, { code: 404, message: 'Not found' });
```

Ce paquet ne comporte aucune dépendance d'exécution. Il ne se limite pas à un ensemble
de constantes numériques : les définitions de services, les structures de paquets et la
hiérarchie d'erreurs sont également partagées. Consultez l'[index de l'API](./api-index.mdx)
pour connaître les exports exacts de l'arborescence source actuelle.

Un paquet compatible n'établit pas l'authentification et ne valide pas une
charge utile métier. Maintenez ces responsabilités à leurs frontières documentées.
N'attribuez pas de significations privées à un code d'opération existant ; les deux pairs
doivent s'accorder sur toute extension du protocole.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Export | Responsabilité |
| --- | --- |
| `HttpCacheManager` | Mécanismes partagés de cache HTTP : `scope` de génération renouvelé lors de `clear()`, fusion single-flight selon la politique de `getShared()` avec un garde de vivacité `canContinue`, `captureEntry()`, éviction par ordre d'écriture via `maxEntries` + `maxSizeBytes` (en contournant les entrées individuelles surdimensionnées), et détachement lors d'une invalidation en cours |
| `RetryManager` | Nouvelles tentatives et disjoncteur à fenêtre glissante : exige `idempotent: true` pour HTTP `429` ainsi que pour `408`, `5xx`, les réinitialisations et les expirations de délai (en respectant `retryDelayFloorMs` jusqu'à `maxDelay` et `2_147_483_647` ms), valide les bornes de minuteur avec `RangeError`, isole les exceptions des observateurs et cloisonne les sondes semi-ouvertes |
| `QueryBuilder` | Configuration fluide des requêtes : prend un instantané des options et clone `methodInput` pour les nouvelles tentatives ou les rafraîchissements `.background(interval)`, rejette `.optimistic()` + `.background()`, restreint `.dedupe(intentId)` au tuple transport/portée de cache/service/méthode/intention/optimiste (sans jamais dédupliquer les écritures optimistes par la seule clé de cache), et applique `.invalidateOn(tags)` en cas de succès |
| `ConfigurableProxy` | Configuration fluide des requêtes autour d'un exécuteur |
| `IHttpRequestExecutor` | Contrat d'adaptateur pour exécuter une requête configurée |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Types de requêtes partagés par les adaptateurs |
| `HttpCoreLogger` | Contrat minimal de journalisation |

Les types associés incluent `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` et `QueryOptions`.
Ce point d'entrée n'exporte pas de `RequestBatcher`.

Privilégiez l'[interface HTTP du client navigateur](../frontend/netron/browser.md)
à moins d'implémenter un exécuteur. Définissez clairement la responsabilité pour l'invalidation
du cache, l'annulation et la libération des ressources. Ne retentez une requête à effet de bord
que lorsque le contrat d'idempotence de l'opération le permet.

## Mettre à niveau délibérément le serveur et le client {#upgrade-server-and-client-deliberately}

Épinglez les dépendances de l'application et préservez le fichier de verrouillage. Compilez
par rapport au contrat visé, puis testez un appel réel ainsi qu'un aller-retour d'erreur.
Les clients déjà déployés n'acquièrent pas automatiquement un nouveau contrat lorsque le serveur
est reconstruit. Voir [compatibilité](./compatibility.md) et
[sérialisation](../titan/netron/serialization.md).
