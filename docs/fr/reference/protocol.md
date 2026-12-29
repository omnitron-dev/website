---
id: "fr/reference/protocol"
slug: "/fr/docs/reference/protocol"
title: "Protocole et primitives HTTP"
description: "Contrats réseau partagés et mécanismes HTTP utilisés par le serveur et les clients navigateur."
locale: "fr"
canonicalId: "reference/protocol"
canonicalSha256: "037e958a378e5b0c"
---

# Protocole et primitives HTTP {#protocol-and-http-primitives}

Deux paquets regroupent les définitions partagées par Titan et le client navigateur.
La plupart des applications utilisent les API de plus haut niveau pour le
[serveur](../titan/netron.md) et le [client](../frontend/netron/browser.md).
Ces paquets sont utiles lorsque vous développez un adaptateur, inspectez le contrat
réseau ou diagnostiquez un problème de compatibilité.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Famille d'exports | Rôle |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Contrats de service typés servant de source unique de vérité, partagés entre `@Service(...)`, `netron-browser` et `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Génération d'identifiants et sa limite réseau |
| `Definition`, `Reference` | Définitions de services et références distantes |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Types partagés de description de services |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Construction de paquets, codes d'opération et types de flux |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Taxonomie d'erreurs, décodage des réponses d'erreur HTTP et utilitaires de délai `Retry-After` partagés par les deux extrémités |
| `TitanError`, `AggregateError`, `ErrorPool` | Erreurs structurées (`TitanError.responseStatus` conserve le statut de transport HTTP brut séparément du champ mappé `httpStatus`, exclu des enveloppes réseau RPC) |
| `createError`, `ensureError`, `isErrorCode` | Construction d'erreurs et affinement de type |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Classification pour les appelants et les transports |
| `getErrorName`, `getDefaultMessage` | Noms stables et descriptions par défaut |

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

Ce paquet ne comporte aucune dépendance d'exécution. Il ne se limite pas à un ensemble de
constantes numériques : les définitions de services, la structure des paquets et la hiérarchie
d'erreurs sont également partagées. Consultez l'[index des API](./api-index.mdx) pour connaître
les exports exacts dans l'arborescence source actuelle.

Un paquet compatible n'établit pas l'authentification et ne valide pas une charge utile
métier. Maintenez ces responsabilités à leurs frontières documentées.
N'attribuez pas de signification privée à un code d'opération existant ; les deux pairs
doivent s'accorder sur toute extension du protocole.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Export | Responsabilité |
| --- | --- |
| `HttpCacheManager` | Mécanique partagée du cache HTTP : `scope` de génération renouvelé lors de `clear()`, coalescence en vol unique respectant la politique via `getShared()` avec une garde de vivacité `canContinue`, `captureEntry()`, éviction par ordre d'écriture selon `maxEntries` + `maxSizeBytes` (en contournant les entrées uniques dépassant la taille maximale) et détachement lors d'une invalidation en cours de vol |
| `RetryManager` | Nouvelles tentatives et disjoncteur à fenêtre glissante : exige `idempotent: true` pour les codes HTTP `429` ainsi que `408`, `5xx`, les réinitialisations et les expirations de délai (en respectant `retryDelayFloorMs` jusqu'à `maxDelay` et `2_147_483_647` ms), valide les bornes de temporisation avec `RangeError`, isole les exceptions des observateurs et protège les sondes semi-ouvertes |
| `QueryBuilder` | Configuration fluide de requêtes : capture un instantané des options et clone `methodInput` pour les nouvelles tentatives ou les rafraîchissements `.background(interval)`, rejette la combinaison `.optimistic()` + `.background()`, délimite `.dedupe(intentId)` par transport/portée de cache/service/méthode/intention/optimiste (sans jamais dédupliquer les écritures optimistes uniquement par clé de cache) et applique `.invalidateOn(tags)` en cas de succès |
| `ConfigurableProxy` | Configuration fluide de requêtes autour d'un exécuteur |
| `IHttpRequestExecutor` | Contrat d'adaptateur pour exécuter une requête configurée |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Types de requête partagés par les adaptateurs |
| `HttpCoreLogger` | Contrat minimal de journalisation |

Les types associés incluent `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` et `QueryOptions`.
Ce point d'entrée n'exporte pas de `RequestBatcher`.

Privilégiez l'[interface HTTP du client navigateur](../frontend/netron/browser.md),
sauf si vous implémentez un exécuteur. Définissez clairement les responsabilités en matière
d'invalidation du cache, d'annulation et de libération des ressources. Ne relancez une
requête à effets de bord que lorsque le contrat d'idempotence de l'opération le permet.

## Mettre à niveau le serveur et le client de manière délibérée {#upgrade-server-and-client-deliberately}

Figez les dépendances de l'application et conservez le fichier de verrouillage. Compilez avec
le contrat prévu, puis testez un appel réel ainsi qu'un aller-retour d'erreur.
Les clients déjà déployés n'acquièrent pas automatiquement un nouveau contrat lorsque le serveur
est reconstruit. Consultez [compatibilité](./compatibility.md) et
[sérialisation](../titan/netron/serialization.md).
