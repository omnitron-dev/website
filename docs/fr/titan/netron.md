---
sidebar_position: 1
id: "fr/titan/netron"
slug: "/fr/docs/titan/netron"
title: "RPC Netron"
description: "Un plan RPC indépendant du transport — la même surface de service sur HTTP, WebSocket, TCP et Unix."
locale: "fr"
canonicalId: "titan/netron"
canonicalSha256: "e7f0a9b5c103a74f"
---

# RPC Netron {#netron-rpc}

Netron est le plan RPC fourni avec Titan. Il remplit une fonction précise : prendre une classe TypeScript, exposer ses méthodes sur le réseau et acheminer les appels entrants vers ces méthodes. Les transports persistants par paquets (WebSocket, TCP, Unix) utilisent le format binaire msgpack tandis que HTTP utilise JSON ; le contrat repose sur l'interface TypeScript.

Cette page constitue le point d'entrée de Netron. Les mécanismes détaillés sont répartis dans les pages suivantes :

| Page                                           | Sujet                                                                      |
| ---------------------------------------------- | -------------------------------------------------------------------------- |
| [Services](./netron/services.md)               | Définition des classes `@Service`, descripteurs et pairs                   |
| [Transports](./netron/transports.md)           | HTTP / WebSocket / TCP / Unix — quel transport choisir                     |
| [Middleware](./netron/middleware.md)           | Encapsulation par appel (authentification, limitation de débit, traçage)   |
| [Authentification](./netron/authentication.md) | Identité, revendications et politiques                                     |
| [Streaming](./netron/streaming.md)             | Méthodes AsyncIterable et contre-pression                                  |
| [Multi-backend](./netron/multi-backend.md)     | Client → plusieurs serveurs, basculement et équilibrage de charge          |
| [Sérialisation](./netron/serialization.md)     | Format réseau, msgpack et codecs personnalisés                             |

## Tour d'horizon rapide {#the-short-tour}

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

Voilà l'essentiel de la surface d'API. Le versionnement, le routage, la sérialisation et la correspondance des erreurs s'effectuent en arrière-plan (pour la propagation du traçage distribué, câblez explicitement `@omnitron-dev/titan/tracing` dans les middlewares et les appelants sortants).

> Le client navigateur est un paquet distinct (`@omnitron-dev/netron-browser`) disposant de sa propre API de connexion ; cette page couvre le runtime côté serveur `@omnitron-dev/titan/netron`.

## Ce qu'est Netron {#what-netron-is}

Netron regroupe plusieurs briques précises, chacune dotée d'un périmètre délibérément ciblé :

- **Un système de descripteurs de services.** `@Service` enregistre un contrat typé ; les clients le résolvent par nom et par version.
- **Une abstraction de transport.** Quatre transports sont intégrés, partageant tous la même surface de service ; l'architecture est extensible pour des transports personnalisés.
- **Un pipeline de middlewares (transport HTTP).** Encapsulation par appel pour les préoccupations transversales : authentification, limitation de débit, traçage, journalisation. Les transports persistants (WS/TCP/Unix) appliquent l'authentification directement lors de la distribution plutôt que via le pipeline.
- **Un cadre de politiques d'authentification.** L'authentification et l'autorisation sont des préoccupations distinctes avec des politiques composables via `BuiltInPolicies` (`requireRole`, `requireAnyRole`, `requirePermission`, …).
- **Un client multi-backend.** Un même client peut router vers plusieurs serveurs avec basculement tenant compte de l'état de santé, disjoncteur et règles de routage par service.
- **Une primitive de streaming.** `NetronReadableStream` / `NetronWritableStream` (des flux Node en mode objet via `readable-stream`) transportent des données de longue durée sur WebSocket / TCP / Unix. Une méthode génératrice `async *` est automatiquement encapsulée dans un flux pour les appelants distants.

## Ce que Netron n'est pas {#what-netron-is-not}

- **Pas un maillage de services (service mesh).** La découverte, le mTLS et la régulation du trafic à l'échelle d'un cluster ne sont pas couverts. Utilisez un véritable maillage (Linkerd, Istio, Consul Connect) pour cela.
- **Pas une file d'attente.** Les appels Netron suivent un modèle requête/réponse ; la réponse peut toutefois être un flux. Pour des traitements découplés, utilisez [`titan-events`](./modules/events) ou [`titan-notifications`](./modules/notifications).
- **Pas un langage de schéma.** L'interface TypeScript fait office de schéma. Aucun fichier `.proto`, aucun YAML OpenAPI.

## Caractéristiques de performance {#performance-characteristics}

Coût par appel sur une connexion déjà établie (HTTP/1.1 avec JSON, localhost, sans middleware — l'encodage/décodage binaire msgpack sur WebSocket/TCP/Unix prend environ 5–10 µs) :

| Opération                           | Coût approximatif |
| ----------------------------------- | ----------------- |
| Encodage JSON (petite charge utile) | 5–15 µs           |
| Recherche de descripteur de service | <1 µs             |
| Validation (schéma typique)         | 1–5 µs            |
| Invocation de méthode (votre code)  | variable          |
| Décodage JSON                       | 5–15 µs           |
| Cadrage HTTP                        | 50–200 µs         |

Pour un débit soutenu, privilégiez WebSocket (sans coût de cadrage HTTP par appel) ou TCP. Pour des clients éphémères à trafic sporadique, HTTP convient parfaitement et traverse n'importe quel proxy inverse.
