---
sidebar_position: 8
id: "fr/titan/recipes/oauth-callback"
slug: "/fr/docs/titan/recipes/oauth-callback"
title: "Callback OAuth"
description: "Frontières applicatives pour l'état OAuth et les sessions autour des primitives d'authentification Titan."
locale: "fr"
canonicalId: "titan/recipes/oauth-callback"
canonicalSha256: "c2f59dd45203e8f3"
---

# Callback OAuth {#oauth-callback}

Titan fournit des briques de vérification JWT, de jetons de ressource signés, de limitation de débit et de stockage. Il n'implémente pas un client OAuth complet ni un magasin d'état OAuth à usage unique. Cette page décrit les frontières applicatives nécessaires autour de ces primitives ; le simple import des modules ne suffit pas à établir un flux de connexion fonctionnel ou protégé contre le rejeu.

## Structure {#shape}

- Générez un état aléatoire et un vérificateur PKCE ; n'envoyez que le défi dans la requête d'autorisation.
- Liez l'état au navigateur ou à la session d'origine et consommez-le de manière atomique avec une vérification d'expiration.
- Échangez le code auprès du fournisseur configuré ; validez le jeton d'identité par rapport aux clés et aux revendications de ce fournisseur.
- Créez la session locale via l'autorité de session de l'application et la politique de cookies choisie.

`titan-cache` ne dispose pas d'API atomique de comparaison et consommation. Des appels `get` et `delete` séparés peuvent entrer en concurrence critique et ne lient pas la requête à un navigateur. Un jeton de ressource signé possède une expiration et un identifiant unique, mais aucun magasin intégré pour une consommation à usage unique.

## Architecture {#architecture}

```mermaid
sequenceDiagram
  participant Browser
  participant App
  participant State as Application state store
  participant IDP as Identity provider
  Browser->>App: start login
  App->>State: save state + browser binding + verifier + expiry
  App-->>Browser: provider redirect with state and challenge
  Browser->>IDP: authenticate
  IDP-->>Browser: authorization callback
  Browser->>App: code, state and browser session
  App->>State: atomically validate binding/expiry and consume
  State-->>App: verifier or rejected state
  App->>IDP: exchange code with verifier
  IDP-->>App: provider tokens
  App->>App: verify identity and create local session
  App-->>Browser: session cookie and redirect
```

## Configuration {#setup}

Configurez un vérificateur JWT pour l'algorithme réel, l'URL JWKS, l'émetteur et l'audience du fournisseur. Un secret symétrique de session locale ne constitue pas la clé de vérification du fournisseur externe. Ne réutilisez pas une même configuration de vérificateur pour des émetteurs ou des audiences sans rapport.

L'application fournit également un magasin d'état de référence avec consommation atomique, les routes/cookies HTTP, la configuration du fournisseur, l'échange de jetons et la création de session locale. Persistez l'état dans un stockage partagé lorsque les callbacks peuvent atteindre une autre réplique. Un cache LRU peut évincer l'état et n'offre aucune garantie de consommation inter-répliques.

Appliquez la limitation de débit aux véritables gestionnaires HTTP/RPC. L'enregistrement de `TitanRateLimitModule` seul ne protège pas un point de terminaison non instrumenté.

## Implémentation {#implementation}

La génération PKCE relève du code applicatif utilisant les primitives cryptographiques de Node :

```typescript
import { createHash, randomBytes } from 'node:crypto';

export function createAuthorizationAttempt() {
  const state = randomBytes(32).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { state, verifier, challenge };
}
```

Ce qui suit est un **contrat détenu par l'application**, et non un export de Titan :

```typescript
interface OAuthStateStore {
  save(attempt: {
    state: string;
    browserBinding: string;
    verifier: string;
    expiresAt: number;
  }): Promise<void>;
  // One storage operation: verify browser binding and expiry, then consume.
  // Exactly one competing caller may receive a verifier.
  consume(state: string, browserBinding: string): Promise<string | null>;
}
```

Implémentez et testez cette opération atomique dans la base de données choisie ou via un script Redis. Le callback rejette un résultat manquant avant l'échange de jetons. Ni un `get` suivi d'un `delete`, ni `createSignedToken` n'implémentent ce contrat.

Après l'échange, vérifiez le jeton d'identité du fournisseur et les revendications spécifiques à l'application avant d'émettre une session locale. `JWTService.createSignedToken` signe une charge utile de ressource (`resourceId`, `resourcePath`, `operation`, `transform` optionnel) ; ce n'est pas une API générale de connexion ou d'émission de session. Si une application choisit un lien d'amorçage, elle doit en outre stocker et consommer de manière atomique son autorisation à usage unique. Une expiration courte ne suffit pas à elle seule à empêcher la réutilisation.

## Notes d'intégration inter-modules {#cross-module-wiring-notes}

| Aspect | Frontière |
| --- | --- |
| État et PKCE | Génération applicative, liaison au navigateur, expiration partagée et consommation atomique |
| JWT du fournisseur | `JWTService.verify` avec les clés, l'émetteur et l'audience propres au fournisseur ; le comportement complet du client OAuth reste du code applicatif |
| Mise en cache de l'état | Le TTL du cache et `get`/`delete` n'établissent pas un usage unique |
| Jeton de ressource signé | Signature et expiration, pas de création de session ni de prévention contre le rejeu |
| Limitation de débit | À appliquer aux véritables gestionnaires d'amorçage et de callback |
| Session | L'autorité applicative valide l'identité et crée/révoque sa session |
| Jetons de rafraîchissement | À conserver dans le magasin côté serveur protégé de l'application |

## Liste de contrôle pour la production {#production-checklist}

- Testez les callbacks concurrents : un seul doit pouvoir consommer le même état lié au navigateur.
- Rejetez un état expiré ainsi qu'un callback provenant d'un autre navigateur ou d'une autre session d'origine.
- Vérifiez le jeton d'identité du fournisseur choisi avant de créer la session locale.
- Conservez l'URI de redirection et les points de terminaison du fournisseur dans une configuration applicative de confiance.
- Vérifiez le routage des callbacks et le stockage de l'état entre les répliques et lors des redémarrages.
- Si vous utilisez des autorisations d'amorçage, testez la consommation atomique et le rejet du rejeu séparément de la vérification de signature.

## Voir aussi {#see-also}

- [`titan-auth`](../modules/auth.mdx) — JWT et URL signées
- [`titan-cache`](../modules/cache.mdx) — stockage d'état
- [`titan-ratelimit`](../modules/ratelimit.mdx) — protection des deux points de terminaison
- [Pile de service API](./api-service.md) — ce qui s'exécute une fois l'utilisateur authentifié
