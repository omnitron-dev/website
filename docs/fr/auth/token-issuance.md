---
sidebar_position: 8
id: "fr/auth/token-issuance"
slug: "/fr/docs/auth/token-issuance"
title: "Émission de jetons et transports"
description: "Choisissez comment un jeton signé atteint un client Netron et comment le serveur le vérifie lors des requêtes suivantes."
locale: "fr"
canonicalId: "auth/token-issuance"
canonicalSha256: "0ee3ed5b01221e26"
---

# Émission de jetons et transports {#token-issuance-transports}

La destination des jetons après une connexion réussie relève d'une décision de **transport**, et non du service. Le même gestionnaire `signin` fonctionne que les jetons voyagent dans le corps de la réponse pour que le client les stocke, ou dans des cookies `HttpOnly` que le client ne voit jamais.

Le code du service indique *quoi* émettre ; le `ITokenTransport` configuré décide *comment* cela atteint le client.

```typescript
import {
  issueTokens,
  clearTokens,
  issueCookie,
  clearCookie,
  readRequestCookie,
  readRequestOrigin,
  createCsrfMiddleware,
  createOriginMiddleware,
} from '@omnitron-dev/titan/netron/auth';
```

Pour les configurations d'application utilisant `@omnitron-dev/titan-auth`, le paquet exporte également `createOmniCookieTransport` et `createOmniCompositeCookieBearer` (qui échouent immédiatement si `secure: false` est configuré en production et appliquent automatiquement le préfixe `__Host-` — `__Host-omni_access` / `__Host-omni_refresh` — en mode production HTTPS limité à l'hôte). Utilisez `issueCookie` et `clearCookie` pour les cookies auxiliaires sans jeton, et `readRequestOrigin` pour inspecter l'origine de la requête entrante à l'intérieur des gestionnaires.

## Émission {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Renvoyez les jetons dans le corps de la réponse comme écrit ci-dessus, même en mode cookie. **Le mode cookie les retire du corps avant la sérialisation** ; le mode bearer laisse le corps intact. Écrire le gestionnaire une seule fois pour les deux modes est précisément l'objectif : un gestionnaire qui les omet ne peut pas basculer vers le mode bearer, et un gestionnaire qui omet `issueTokens` ne peut pas basculer vers les cookies.

`issueTokens` est idempotent : le dernier appel au sein d'une requête l'emporte.

## Suppression {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Le mode cookie émet `Max-Age=0` pour chaque cookie enregistré. Le mode bearer est sans effet : le client vide son propre stockage.

## Relire un cookie {#reading-a-cookie-back}

`readRequestCookie(name)` lit depuis **l'en-tête `Cookie` de la requête en cours** et renvoie `null` lorsque l'en-tête, ou ce cookie, est absent. C'est le seul moyen pris en charge pour que le code du service accède à une valeur que le client n'a jamais placée dans le corps :

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Cet ordre de repli est délibéré. Une valeur explicite dans le corps l'emporte afin que le même gestionnaire puisse servir un client bearer ; le cookie répond pour un client en mode cookie dont le corps ne transporte rien.

## Comment le contexte est résolu {#how-the-context-is-found}

Les deux utilitaires utilisent `AsyncLocalStorage` pour accéder aux métadonnées de la requête en cours, de sorte qu'une méthode `@Public` n'a **pas** besoin d'accepter un argument de contexte du framework. Le transport HTTP ouvre ce cadre autour de chaque invocation de gestionnaire.

En dehors d'un tel cadre — un test unitaire appelant directement l'utilitaire, ou un middleware détenant son propre contexte — passez le contexte explicitement :

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Appeler l'un ou l'autre sans cadre ambiant ni contexte explicite **lève une erreur** en indiquant les deux solutions possibles. Il ne reste pas silencieux sans rien faire, ce qui, pour une déconnexion, signifierait une session que l'utilisateur croit fermée.

## Les transports {#the-transports}

`Netron.tokenTransport` utilise `BearerTokenTransport` par défaut.

| Transport   | `usesCookies` | `extract` lit         | `issue` écrit                       |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer`    | `false`       | l'en-tête `Authorization`  | rien — le corps transporte les jetons |
| `cookie`    | `true`        | l'en-tête `Cookie`     | `Set-Cookie`, et retire les jetons du corps |
| `composite` | `true` (lorsqu'un membre utilise les cookies) | cookie ou bearer par requête | sélectionne **un seul** canal par requête via `isBrowserRequest(req)` : les requêtes de navigateur (`Origin` ou `Sec-Fetch-Site` présent, ou `req === undefined`) reçoivent uniquement un cookie `Set-Cookie` avec le corps vidé des jetons ; les clients hors navigateur (CLI, mobile, serveur à serveur) reçoivent uniquement le corps bearer sans aucun cookie |

`usesCookies` n'est pas décoratif : **deux middlewares s'y fient** — `createCsrfMiddleware` (vérification CSRF par double soumission) et `createOriginMiddleware` (vérification de la liste d'origines autorisées). Tous deux passent leur tour lorsqu'il vaut `false`, partant du principe qu'un client bearer n'attache rien automatiquement et ne peut donc pas être forcé d'agir par une page hostile. Un transport qui véhiculerait des cookies sans le déclarer désactiverait donc silencieusement ces deux protections.

`CompositeTokenTransport` est conçu pour servir **les navigateurs via des cookies et les clients hors navigateur (CLI, mobile, services) via bearer sur le même point de terminaison** — et non pour migrer une page navigateur existante utilisant bearer (les requêtes de navigateur empruntent toujours la branche cookie et voient les jetons retirés du corps de la réponse). Il signale `usesCookies: true` dès qu'un membre utilise des cookies afin que les protections CSRF et d'origine restent actives.

## Le CSRF comporte deux volets, tous deux facultatifs {#csrf-is-two-pieces-and-both-are-optional}

Le mode cookie n'active pas la protection CSRF à lui seul. Deux éléments doivent être configurés, et chacun est absent par défaut :

1. un gestionnaire `csrf` sur `CookieTokenTransport`, qui permet à `issue()` d'émettre un cookie CSRF (lisible par le JS client, contrairement aux cookies d'authentification) à chaque connexion et rafraîchissement, et de le supprimer lors de la déconnexion ;
2. `createCsrfMiddleware(...)` installé sur le serveur, qui impose la double soumission sur les RPC protégés.

| `csrf` du transport | middleware | résultat |
| --- | --- | --- |
| défini | installé | protégé |
| défini | absent | un cookie CSRF que personne ne vérifie |
| absent | installé | **toute requête authentifiée par cookie est rejetée** — aucun cookie n'est jamais émis pour la soumission, donc la vérification échoue systématiquement |
| absent | absent | **aucune protection CSRF**, et rien ne le signale |

La troisième ligne échoue bruyamment et immédiatement, ce qui est souhaitable. La quatrième est celle à surveiller : un déploiement en mode cookie dépourvu des deux éléments fonctionne parfaitement jusqu'à ce que quelqu'un dirige une page hostile vers lui.

Les décisions propres du middleware suivent une approche « fail-closed » (fermée par défaut), avec deux détails de configuration que vous devez relier explicitement :

1. **Faites correspondre `accessCookieName` en production :** `createCsrfMiddleware` utilise par défaut `'omni_access'` pour `accessCookieName`, alors que `createOmniCookieTransport()` préfixe le cookie en `'__Host-omni_access'` en mode production HTTPS limité à l'hôte. Si `accessCookieName` ne correspond pas au cookie effectivement défini par votre transport, `hasAccessCookie` est évalué à `false` et le middleware traite chaque requête comme dépourvue de cookie — **contournant silencieusement le CSRF sur chaque requête**. Passez toujours le nom exact du cookie d'accès de votre transport à `createCsrfMiddleware({ accessCookieName, ... })`.
2. **Déclarez `exempt` explicitement :** `exempt` vaut `[]` par défaut (aucune méthode n'est exemptée par défaut). Listez explicitement les méthodes non authentifiées émettant des cookies (telles que la connexion, le rafraîchissement et la déconnexion) si elles doivent accepter des requêtes avant qu'un cookie CSRF n'existe.

Une requête dont l'objet `Request` est manquant reçoit un ensemble d'en-têtes vide plutôt qu'un contournement ; l'échec de la vérification lève `FORBIDDEN` et journalise `auth.csrf_violation` avec l'origine et sans aucun octet du jeton. Le contrôle n'ignore que les transports bearer, les méthodes explicitement marquées `exempt` et les requêtes arrivant sans cookie d'accès correspondant (appelants bearer ou anonymes).

## Ce que chaque mode suppose du client {#what-each-mode-assumes-of-the-client}

Le mode cookie signifie que le navigateur détient des identifiants que le JavaScript ne peut pas lire — aucun jeton dans `localStorage` à dérober, et aucun jeton à joindre manuellement par l'application. En contrepartie, la requête nécessite une protection CSRF, car le navigateur joint désormais les identifiants de lui-même.

Le mode bearer opère le compromis inverse : le client est responsable du stockage et de l'envoi de l'en-tête, et aucune vérification CSRF n'est requise car rien n'est joint automatiquement.
