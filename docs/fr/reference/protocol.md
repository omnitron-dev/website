---
id: "fr/reference/protocol"
slug: "/fr/docs/reference/protocol"
title: "Protocole et primitives HTTP"
description: "Contrats de transmission et mécanismes HTTP partagés utilisés par le serveur et les clients navigateur."
locale: "fr"
canonicalId: "reference/protocol"
canonicalSha256: "5058269f56c5825e"
---

# Protocole et primitives HTTP {#protocol-and-http-primitives}

Deux paquets regroupent les définitions partagées par Titan et le client navigateur.
La plupart des applications utilisent les API de plus haut niveau côté
[serveur](../titan/netron.md) et côté [client](../frontend/netron/browser.md).
Ces paquets sont utiles lorsque vous concevez un adaptateur, inspectez le contrat
réseau ou diagnostiquez un problème de compatibilité.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Famille d'exports | Rôle |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Contrats de service typés servant de source de vérité unique, partagés entre `@Service(...)`, `netron-browser` et `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Génération d'identifiants et sa limite sur le réseau |
| `Definition`, `Reference` | Définitions de services et références distantes |
| `ServiceContract`, `ServiceMetadata`, `ServiceMetadataWithContract`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Types partagés de description de service |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Construction de paquets, codes d'opération et types de flux |
| `CORE_TASK_*` (`CORE_TASK_EMIT`, `CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EXPOSE_SERVICE`, `CORE_TASK_UNEXPOSE_SERVICE`, `CORE_TASK_UNREF_SERVICE`, `CORE_TASK_AUTHENTICATE`, `CORE_TASK_QUERY_INTERFACE`, `CORE_TASK_INVALIDATE_CACHE`) | Noms explicites de tâches réseau partagés entre les pairs Titan et navigateur afin que les builds minifiés conservent les noms de routage |
| `RemoteSubscriptions` | Coordinateur partagé d'abonnements par connexion utilisé par `RemotePeer` de Titan et `WebSocketPeer` du navigateur : regroupe les écouteurs concurrents sur un seul `subscribe` distant, acquitte les paquets `emit` entrants qui arrivent avant l'acceptation et met en file jusqu'à `1000` événements en attente (`maxQueued`) pour une relecture ordonnée, supprime les événements en file en cas de refus, achemine les erreurs de relecture vers `onReplayError`, et efface/rejette les opérations en attente lors de la déconnexion |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Taxonomie d'erreurs, décodage des réponses d'erreur HTTP et assistants de délai `Retry-After` partagés par les deux extrémités |
| `TitanError`, `AggregateError`, `ErrorPool` | Échecs structurés (`TitanError.responseStatus` conserve le statut brut de transport HTTP séparément de `httpStatus` mappé, et est exclu des enveloppes RPC sur le réseau) |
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

Le paquet n'a aucune dépendance d'exécution. Il est bien plus qu'un ensemble de
constantes numériques : les définitions de services, les formats de paquets et
la hiérarchie d'erreurs sont également partagés. Consultez l'[index des API](./api-index.mdx)
pour connaître les exports exacts de l'arborescence source actuelle.

Un paquet compatible n'établit pas l'authentification et ne valide pas une
charge utile métier. Maintenez ces préoccupations à leurs frontières documentées.
N'attribuez pas de signification privée à un code d'opération existant ; les deux
pairs doivent s'accorder sur toute extension du protocole.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Export | Responsabilité |
| --- | --- |
| `HttpCacheManager` | Mécanique partagée du cache HTTP : `scope` de génération renouvelé lors de `clear()`, fusion single-flight `getShared()` respectant la politique avec garde de vivacité `canContinue`, `captureEntry()`, éviction dans l'ordre d'écriture selon `maxEntries` + `maxSizeBytes` (en contournant les entrées individuelles surdimensionnées), et détachement lors d'une invalidation en cours |
| `RetryManager` | Nouvelles tentatives et disjoncteur à fenêtre glissante : exige `idempotent: true` pour HTTP `429` ainsi que pour `408`, `5xx`, les réinitialisations et les expirations de délai (en respectant `retryDelayFloorMs` jusqu'à `maxDelay` et `2_147_483_647` ms), valide les bornes de temporisateur avec `RangeError`, isole les exceptions d'observateur et cloisonne les sondes semi-ouvertes |
| `QueryBuilder` | Configuration fluide de requêtes : capture un instantané des options et clone `methodInput` pour les nouvelles tentatives ou les actualisations `.background(interval)`, rejette l'association `.optimistic()` + `.background()`, restreint `.dedupe(intentId)` à transport/cache-scope/service/méthode/intent/optimistic (sans jamais dédupliquer les écritures optimistes uniquement par clé de cache), et applique `.invalidateOn(tags)` en cas de succès |
| `ConfigurableProxy` | Configuration fluide de requêtes autour d'un exécuteur |
| `IHttpRequestExecutor` | Contrat d'adaptateur pour exécuter une requête configurée |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Types de requêtes partagés entre les adaptateurs |
| `HttpCoreLogger` | Contrat minimal de journalisation |

Les types compagnons incluent `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` et `QueryOptions` (notez que
`QueryOptions.customMiddleware` est déclaré sur le type mais n'est pas implémenté
à l'exécution dans `v0.4.46`).
Ce point d'entrée n'exporte pas de `RequestBatcher`.

Privilégiez l'[interface HTTP du client navigateur](../frontend/netron/browser.md),
sauf si vous implémentez un exécuteur. Définissez clairement la responsabilité de
l'invalidation du cache, de l'annulation et de la libération des ressources. Ne
retentez une requête à effets de bord que lorsque le contrat d'idempotence de
l'opération le permet.

## Mettez à niveau le serveur et le client de manière délibérée {#upgrade-server-and-client-deliberately}

Figez les dépendances applicatives et conservez le fichier de verrouillage. Compilez
par rapport au contrat visé, puis exécutez un appel réel et un aller-retour
d'erreur. Les clients déjà déployés n'acquièrent pas un nouveau contrat lorsque
le serveur est reconstruit. Consultez [compatibilité](./compatibility.md) et
[sérialisation](../titan/netron/serialization.md).
