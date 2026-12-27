---
id: "fr/reference/protocol"
slug: "/fr/docs/reference/protocol"
title: "Protocole et primitives HTTP"
description: "Contrats de transmission et mécanismes HTTP partagés utilisés par le serveur et les clients navigateur."
locale: "fr"
canonicalId: "reference/protocol"
canonicalSha256: "f1cf1144d9b74335"
---

# Protocole et primitives HTTP {#protocol-and-http-primitives}

Deux paquets regroupent les définitions partagées par Titan et le client
navigateur. La plupart des applications utilisent les API de plus haut
niveau du [serveur](../titan/netron.md) et du
[client](../frontend/netron/browser.md). Ces paquets sont utiles lorsque
vous concevez un adaptateur, inspectez le contrat réseau ou diagnostiquez
un problème de compatibilité.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Famille d'exports | Rôle |
| --- | --- |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Génération d'identifiants et limite sur le fil |
| `Definition`, `Reference` | Définitions de services et références distantes |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Types partagés de description de services |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Construction de paquets, codes d'opération et types de flux |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA` | Taxonomie d'erreurs partagée entre les deux extrémités |
| `TitanError`, `AggregateError`, `ErrorPool` | Erreurs structurées |
| `createError`, `ensureError`, `isErrorCode` | Construction et raffinement d'erreurs |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Classification pour les appelants et les transports |
| `getErrorName`, `getDefaultMessage` | Noms stables et descriptions par défaut |

Ce paquet n'a aucune dépendance d'exécution. Il va au-delà d'un simple
ensemble de constantes numériques : les définitions de services, la
structure des paquets et la hiérarchie d'erreurs sont également
partagées. Consultez l'[index des API](./api-index.mdx) pour connaître
les exports exacts de l'arborescence source actuelle.

Un paquet compatible n'établit pas l'authentification et ne valide pas
une charge utile métier. Maintenez ces responsabilités aux limites
documentées. N'attribuez pas de signification privée à un code
d'opération existant ; les deux pairs doivent s'accorder sur toute
extension du protocole.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Export | Responsabilité |
| --- | --- |
| `HttpCacheManager` | Mécanismes partagés de cache HTTP |
| `RetryManager` | Tentatives de relance et comportement de disjoncteur |
| `QueryBuilder` | Configuration des requêtes |
| `ConfigurableProxy` | Configuration fluide de requêtes autour d'un exécuteur |
| `IHttpRequestExecutor` | Contrat d'adaptateur pour exécuter une requête configurée |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Types de requêtes partagés par les adaptateurs |
| `HttpCoreLogger` | Contrat minimal de journalisation |

Les types associés incluent `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` et `QueryOptions`.
Ce point d'entrée n'exporte pas de `RequestBatcher`.

Privilégiez l'[interface HTTP du client navigateur](../frontend/netron/browser.md),
sauf si vous implémentez un exécuteur. Définissez clairement la
responsabilité de l'invalidation du cache, de l'annulation et de la
libération des ressources. Ne relancez une requête ayant des effets de
bord que lorsque le contrat d'idempotence de l'opération le permet.

## Mettez à niveau le serveur et le client de manière maîtrisée {#upgrade-server-and-client-deliberately}

Figez les dépendances applicatives et conservez le fichier de verrouillage
(lockfile). Compilez avec le contrat cible, puis testez un appel réel
ainsi qu'un aller-retour d'erreur. Les clients déjà déployés n'acquièrent
pas automatiquement le nouveau contrat lorsque le serveur est recompilé.
Consultez [compatibilité](./compatibility.md) et
[sérialisation](../titan/netron/serialization.md).
