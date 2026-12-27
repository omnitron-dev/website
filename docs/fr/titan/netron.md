---
sidebar_position: 1
id: "fr/titan/netron"
slug: "/fr/docs/titan/netron"
title: "RPC Netron"
description: "Un plan RPC indépendant du transport — la même surface de service sur HTTP, WebSocket, TCP et Unix."
locale: "fr"
canonicalId: "titan/netron"
canonicalSha256: "927e8164ab2fcdba"
---

# RPC Netron {#netron-rpc}

Netron est le plan RPC fourni avec Titan. Il remplit une fonction précise : prendre une classe TypeScript, exposer ses méthodes sur le réseau et distribuer les appels entrants vers ces méthodes. Le format filaire repose sur msgpack binaire ; le contrat est défini par l'interface TypeScript.

Cette page constitue le point d'entrée de Netron. Les mécanismes détaillés sont décrits dans :

| Page                                              | Sujet                                                      |
| ------------------------------------------------- | ---------------------------------------------------------- |
| [Services](./netron/services.md)                  | Définition des classes `@Service`, descripteurs, pairs     |
| [Transports](./netron/transports.md)              | HTTP / WebSocket / TCP / Unix — quand choisir lequel       |
| [Middlewares](./netron/middleware.md)             | Encapsulation par appel (auth, limitation de débit, traçage) |
| [Authentification](./netron/authentication.md)    | Identité, revendications (claims), politiques              |
| [Streaming](./netron/streaming.md)                | Méthodes AsyncIterable, contre-pression                    |
| [Multi-backend](./netron/multi-backend.md)        | Client → plusieurs serveurs, basculement, répartition de charge |
| [Sérialisation](./netron/serialization.md)        | Format filaire, msgpack, codecs personnalisés              |

## Aperçu rapide {#the-short-tour}

Côté serveur — définissez le service, puis liez un serveur de transport sur l'instance `Netron` en cours d'exécution :

```typescript
import { Service, Public } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

@Service('users@1.0.0')
class UsersService {
  @Public() async findById(id: string): Promise<User | null> { /* … */ }
}

const app = await Application.create(AppModule);
app.netron!.registerTransport('http', () => new HttpTransport());
app.netron!.registerTransportServer('http', { name: 'api', options: { host: '127.0.0.1', port: 3000 } });
await app.start();
```

Côté client — connectez-vous pour obtenir un `RemotePeer`, puis résolvez un proxy typé :

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

Telle est la surface d'API principale. Le versionnement, le routage, la sérialisation, la correspondance des erreurs et la propagation des traces s'effectuent en arrière-plan.

> Le client côté navigateur est un paquet distinct
> (`@omnitron-dev/netron-browser`) doté de sa propre API de connexion ; cette
> page couvre le runtime serveur `@omnitron-dev/titan/netron`.

## Ce qu'est Netron {#what-netron-is}

Quelques éléments précis, chacun doté d'un périmètre délibéré :

- **Un système de descripteurs de services.** `@Service` enregistre un
  contrat typé ; les clients le résolvent par son nom et sa version.
- **Une abstraction de transport.** Quatre transports intégrés, partageant tous
  la même surface de service ; extensible pour des transports personnalisés.
- **Un pipeline de middlewares (transport HTTP).** Encapsulation par appel pour
  les préoccupations transversales — authentification, limitation de débit,
  traçage, journalisation. Les transports persistants (WS/TCP/Unix) appliquent
  l'authentification directement lors de la distribution plutôt que via le
  pipeline.
- **Un cadre de politiques d'authentification.** L'authentification et
  l'autorisation sont des préoccupations distinctes, avec des politiques
  composables via `BuiltInPolicies` (`requireRole`, `requireAnyRole`,
  `requirePermission`, …).
- **Un client multi-backend.** Un seul client peut acheminer les appels vers
  plusieurs serveurs avec basculement tenant compte de l'état de santé,
  disjoncteur et règles de routage par service.
- **Une primitive de streaming.** `NetronReadableStream` /
  `NetronWritableStream` (Node Web Streams) transportent des données longue
  durée sur WebSocket / TCP / Unix. Une méthode génératrice `async *` est
  automatiquement encapsulée en flux pour les appelants distants.

## Ce que Netron n'est pas {#what-netron-is-not}

- **Pas un maillage de services (service mesh).** La découverte, le mTLS et le
  contrôle du trafic à l'échelle du cluster sortent de son périmètre. Utilisez
  un véritable service mesh (Linkerd, Istio, Consul Connect) pour cela.
- **Pas une file d'attente.** Les appels Netron suivent un modèle
  requête/réponse ; la réponse peut être un flux. Pour des traitements
  découplés, utilisez [`titan-events`](./modules/events) ou
  [`titan-notifications`](./modules/notifications).
- **Pas un langage de schéma.** L'interface TypeScript fait office de schéma.
  Aucun fichier `.proto`, aucun YAML OpenAPI.

## Caractéristiques de performance {#performance-characteristics}

Coût par appel sur une connexion déjà établie (HTTP/1.1, localhost,
sans middleware) :

| Opération                                | Coût approximatif |
| ---------------------------------------- | ----------------- |
| Encodage msgpack (petite charge utile)   | 5–10 µs           |
| Recherche du descripteur de service      | <1 µs             |
| Validation (schéma typique)              | 1–5 µs            |
| Invocation de la méthode (votre code)    | variable          |
| Décodage msgpack                         | 5–10 µs           |
| Encapsulation HTTP (framing)             | 50–200 µs         |

Pour un débit soutenu, utilisez WebSocket (sans coût de framing HTTP par
appel) ou TCP. Pour des clients éphémères fonctionnant par rafales, HTTP convient
parfaitement et traverse n'importe quel proxy inverse.
