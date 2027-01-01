---
sidebar_position: 1
id: "fr/titan/netron"
slug: "/fr/docs/titan/netron"
title: "RPC Netron"
description: "Un plan RPC indépendant du transport — la même surface de service sur HTTP, WebSocket, TCP et Unix."
locale: "fr"
canonicalId: "titan/netron"
canonicalSha256: "2c1ba40b81d4213b"
---

# RPC Netron {#netron-rpc}

Netron est le plan RPC fourni par Titan. Il ne fait qu'une seule chose :
prendre une classe TypeScript, exposer ses méthodes sur le réseau et
répartir les appels entrants vers ces méthodes. Le format de transport
binaire est msgpack ; le contrat est l'interface TypeScript.

Cette page constitue le point d'entrée de Netron. Les mécanismes détaillés
sont couverts dans :

| Page                                              | Sujet                                                                |
| ------------------------------------------------- | -------------------------------------------------------------------- |
| [Services](./netron/services.md)                  | Définition des classes `@Service`, descripteurs et pairs             |
| [Transports](./netron/transports.md)              | HTTP / WebSocket / TCP / Unix — quand choisir lequel                 |
| [Middleware](./netron/middleware.md)              | Enveloppe par appel (authentification, limitation de débit, traçage) |
| [Authentification](./netron/authentication.md)    | Identité, revendications, politiques                                 |
| [Streaming](./netron/streaming.md)                | Méthodes `AsyncIterable`, contre-pression                            |
| [Multi-backend](./netron/multi-backend.md)        | Client → plusieurs serveurs, basculement, équilibrage de charge      |
| [Sérialisation](./netron/serialization.md)        | Format réseau, msgpack, codecs personnalisés                         |

## Visite rapide {#the-short-tour}

Côté serveur — définissez le service, puis associez un serveur de
transport sur l'instance `Netron` en cours d'exécution :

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

Côté client — connectez-vous pour obtenir un `RemotePeer`, puis résolvez
un proxy typé :

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

Voilà l'essentiel de l'API. Le versionnement, le routage, la sérialisation
et le mappage des erreurs s'exécutent en arrière-plan (pour la propagation
des traces distribuées, câblez explicitement `@omnitron-dev/titan/tracing`
dans les middlewares et les appelants sortants).

> Le client côté navigateur est un paquet distinct
> (`@omnitron-dev/netron-browser`) disposant de sa propre API de connexion ;
> cette page couvre l'environnement d'exécution `@omnitron-dev/titan/netron`
> côté serveur.

## Ce qu'est Netron {#what-netron-is}

Quelques éléments précis, chacun avec un périmètre délibéré :

- **Un système de descripteurs de service.** `@Service` enregistre un
  contrat typé ; les clients le résolvent par nom et par version.
- **Une abstraction de transport.** Quatre transports intégrés, partageant
  tous la même surface de service ; extensible pour des transports
  personnalisés.
- **Un pipeline de middleware (transport HTTP).** Enveloppe par appel pour
  les préoccupations transversales — authentification, limitation de débit,
  traçage, journalisation. Les transports persistants (WS/TCP/Unix)
  appliquent l'authentification en ligne lors du dispatch plutôt que via
  le pipeline.
- **Un framework de politiques d'authentification.** L'authentification et
  l'autorisation sont des préoccupations distinctes avec des politiques
  composables via `BuiltInPolicies` (`requireRole`, `requireAnyRole`,
  `requirePermission`, …).
- **Un client multi-backend.** Un seul client peut router vers plusieurs
  serveurs avec basculement sensible à l'état de santé, disjoncteur et
  règles de routage par service.
- **Une primitive de streaming.** `NetronReadableStream` /
  `NetronWritableStream` (flux Node en mode objet via `readable-stream`)
  transportent des données de longue durée sur WebSocket / TCP / Unix. Une
  méthode génératrice `async *` est automatiquement encapsulée dans un flux
  pour les appelants distants.

## Ce que Netron n'est pas {#what-netron-is-not}

- **Pas un maillage de services.** La découverte, le mTLS et le contrôle
  du trafic à l'échelle du cluster sont hors périmètre. Utilisez un
  véritable mesh (Linkerd, Istio, Consul Connect) pour cela.
- **Pas une file d'attente.** Les appels Netron suivent le modèle
  requête/réponse ; la réponse peut être un flux. Pour des traitements
  découplés, utilisez [`titan-events`](./modules/events) ou
  [`titan-notifications`](./modules/notifications).
- **Pas un langage de schéma.** L'interface TypeScript constitue le
  schéma. Aucun fichier `.proto`, aucun YAML OpenAPI.

## Caractéristiques de performance {#performance-characteristics}

Coût par appel sur une connexion préchauffée (HTTP/1.1, localhost,
sans middleware) :

| Opération                           | Coût approximatif |
| ----------------------------------- | ----------------- |
| Encodage msgpack (petite charge)    | 5–10 µs           |
| Recherche du descripteur de service | <1 µs             |
| Validation (schéma typique)         | 1–5 µs            |
| Invocation de méthode (votre code)  | variable          |
| Décodage msgpack                    | 5–10 µs           |
| Encapsulation HTTP                  | 50–200 µs         |

Pour un débit soutenu, utilisez WebSocket (sans coût d'encapsulation HTTP
par appel) ou TCP. Pour des clients éphémères à trafic en rafales, HTTP
convient parfaitement et fonctionne à travers n'importe quel proxy inverse.
