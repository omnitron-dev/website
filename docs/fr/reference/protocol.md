---
id: "fr/reference/protocol"
slug: "/fr/docs/reference/protocol"
title: "Primitives de protocole et HTTP"
description: "Contrats réseau partagés et mécanismes HTTP utilisés par le serveur et les clients navigateur."
locale: "fr"
canonicalId: "reference/protocol"
canonicalSha256: "7cc203fda4d30f8c"
---

# Primitives de protocole et HTTP {#protocol-and-http-primitives}

Deux paquets regroupent des définitions partagées entre Titan et le client
navigateur. La plupart des applications utilisent les API de plus haut niveau du
[serveur](../titan/netron.md) et du [client](../frontend/netron/browser.md).
Ces paquets deviennent utiles lorsque vous implémentez un adaptateur,
inspectez le contrat réseau ou diagnostiquez un problème de compatibilité.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Famille d'exports | Rôle |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Contrats de service typés servant de source unique de vérité, partagés entre `@Service(...)`, `netron-browser` et `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Génération d'identifiants et leur limite sur le réseau |
| `Definition`, `Reference` | Définitions de services et références distantes |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Types partagés de description de service |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Construction de paquets, codes d'opération et types de flux |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError` | Taxonomie des erreurs et décodage des réponses d'erreur HTTP partagés par les deux extrémités |
| `TitanError`, `AggregateError`, `ErrorPool` | Échecs structurés |
| `createError`, `ensureError`, `isErrorCode` | Construction et affinage de type d'erreurs |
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

Ce paquet n'a aucune dépendance d'exécution. Il est plus qu'un ensemble de
constantes numériques : les définitions de services, la structure des paquets
et la hiérarchie d'erreurs sont également partagées. Consultez l'[index des API](./api-index.mdx)
pour connaître les exports exacts dans l'arborescence source actuelle.

Un paquet compatible n'établit pas d'authentification et ne valide pas une
charge utile métier. Maintenez ces préoccupations à leurs frontières documentées.
N'attribuez pas de significations privées à un code d'opération existant ; les
deux pairs doivent s'accorder sur toute extension du protocole.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Export | Responsabilité |
| --- | --- |
| `HttpCacheManager` | Mécanismes partagés de cache HTTP |
| `RetryManager` | Comportement de nouvelle tentative et de disjoncteur |
| `QueryBuilder` | Configuration des requêtes |
| `ConfigurableProxy` | Configuration fluide de requêtes autour d'un exécuteur |
| `IHttpRequestExecutor` | Contrat d'adaptateur pour exécuter une requête configurée |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Types de requêtes partagés par les adaptateurs |
| `HttpCoreLogger` | Contrat minimal de journalisation |

Les types complémentaires incluent `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` et `QueryOptions`.
Ce point d'entrée n'exporte pas de `RequestBatcher`.

Privilégiez l'[interface HTTP du client navigateur](../frontend/netron/browser.md),
sauf si vous implémentez un exécuteur. Définissez la responsabilité de
l'invalidation du cache, de l'annulation et de la libération des ressources.
Ne réessayez une requête à effets de bord que si le contrat d'idempotence de
l'opération l'autorise.

## Mettre à niveau le serveur et le client de manière délibérée {#upgrade-server-and-client-deliberately}

Figez les dépendances de l'application et conservez le fichier de verrouillage.
Compilez par rapport au contrat visé, puis exécutez un appel réel ainsi qu'un
aller-retour d'erreur. Les clients déjà déployés n'acquièrent pas automatiquement
un nouveau contrat lorsque le serveur est recompilé. Voir [compatibilité](./compatibility.md)
et [sérialisation](../titan/netron/serialization.md).
