---
sidebar_position: 8
id: "fr/auth/token-issuance"
slug: "/fr/docs/auth/token-issuance"
title: "Émission des jetons et transports"
description: "Choisissez comment un jeton signé parvient à un client Netron et comment le serveur le vérifie lors des requêtes suivantes."
locale: "fr"
canonicalId: "auth/token-issuance"
canonicalSha256: "e2772e10970507c0"
---

# Émission des jetons et transports {#token-issuance-transports}

La destination des jetons après une connexion réussie relève d'une décision de
**transport**, et non de service. Le même gestionnaire `signin` fonctionne que
les jetons transitent dans le corps de la réponse pour que le client les stocke,
ou dans des cookies `HttpOnly` que le client ne voit jamais.

Le code de service indique *quoi* émettre ; le `ITokenTransport` configuré
décide *comment* cela parvient au client.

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

Pour les configurations d'application utilisant `@omnitron-dev/titan-auth`, le
paquet exporte également `createOmniCookieTransport` et
`createOmniCompositeCookieBearer`, chacun retournant
`{ transport, csrf, accessCookieName }` (en échouant immédiatement si
`secure: false` est configuré en production et en appliquant automatiquement le
préfixe `__Host-` — `__Host-omni_access` / `__Host-omni_refresh` — en mode
production HTTPS réservé à l'hôte). Utilisez `issueCookie` et `clearCookie`
pour les cookies auxiliaires sans jeton, ainsi que `readRequestOrigin` pour
inspecter l'origine de la requête entrante dans les gestionnaires.

## Émission {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Retournez les jetons dans le corps de la réponse comme indiqué ci-dessus, même en
mode cookie. **Le mode cookie les retire du corps avant la sérialisation** ; le
mode bearer laisse le corps intact. Écrire le gestionnaire une seule fois pour
les deux modes est précisément l'objectif : un gestionnaire qui les omet ne
peut pas basculer vers le mode bearer, et un gestionnaire qui omet `issueTokens`
ne peut pas basculer vers les cookies.

`issueTokens` est idempotent : le dernier appel dans une requête l'emporte.

## Suppression {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Le mode cookie émet `Max-Age=0` pour chaque cookie enregistré. Le mode bearer
n'effectue aucune opération — le client vide son propre stockage.

## Lecture d'un cookie {#reading-a-cookie-back}

`readRequestCookie(name)` lit l'**en-tête `Cookie` de la requête courante** et
retourne `null` lorsque l'en-tête ou ce cookie est absent. C'est la seule
manière prise en charge pour que le code de service voie une valeur que le
client n'a jamais placée dans le corps :

```typescript
// Note: when using `createOmniCookieTransport()` in HTTPS host-only production
// mode, cookies are prefixed `__Host-omni_refresh` / `__Host-omni_access`.
const refresh =
  request.refreshToken ??
  readRequestCookie('__Host-omni_refresh') ??
  readRequestCookie('omni_refresh');
```

Cet ordre de repli est délibéré. Une valeur explicite dans le corps l'emporte
afin que le même gestionnaire serve un client bearer ; le cookie répond pour un
client en mode cookie dont le corps ne transporte rien.

## Comment le contexte est résolu {#how-the-context-is-found}

Les deux utilitaires utilisent `AsyncLocalStorage` pour accéder aux métadonnées
de la requête courante, de sorte qu'une méthode `@Public` n'a **pas** besoin
d'accepter un argument de contexte du framework. Le transport HTTP ouvre ce
cadre autour de chaque invocation de gestionnaire.

En dehors d'un tel cadre — un test unitaire appelant directement l'utilitaire,
ou un middleware détenant son propre contexte — passez le contexte
explicitement :

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Appeler l'un ou l'autre sans cadre ambiant ni contexte explicite **lève une
exception** en indiquant les deux solutions possibles. Il ne reste pas
silencieusement sans effet, ce qui, pour une déconnexion, laisserait ouverte une
session que l'utilisateur croit fermée.

## Les transports {#the-transports}

`Netron.tokenTransport` utilise par défaut `BearerTokenTransport`.

| Transport   | `usesCookies` | `extract` lit           | `issue` écrit                        |
| ----------- | ------------- | ----------------------- | ------------------------------------ |
| `bearer`    | `false`       | l'en-tête `Authorization` | rien — le corps transporte les jetons |
| `cookie`    | `true`        | l'en-tête `Cookie`      | `Set-Cookie`, et retire les jetons du corps |
| `composite` | `true` (lorsqu'un membre utilise des cookies) | cookie ou bearer selon la requête | sélectionne **un seul** canal par requête via `isBrowserRequest(req)` : les requêtes navigateur (`Origin` ou `Sec-Fetch-Site` présent, ou `req === undefined`) reçoivent uniquement le `Set-Cookie` du cookie avec le corps vidé des jetons ; les clients hors navigateur (CLI, mobile, serveur à serveur) reçoivent uniquement le corps bearer sans cookies |

`usesCookies` n'est pas décoratif : **deux middlewares s'appuient dessus** —
`createCsrfMiddleware` (vérification CSRF par double soumission) et
`createOriginMiddleware` (vérification de la liste d'origines autorisées). Tous
deux s'ignorent lorsqu'il vaut `false`, partant du principe qu'un client bearer
n'attache rien automatiquement et ne peut donc pas être forcé à agir par une
page malveillante. Un transport qui acheminerait des cookies sans le déclarer
désactiverait donc silencieusement ces deux protections.

`CompositeTokenTransport` sert à desservir **des navigateurs via cookies et des
clients hors navigateur (CLI, mobile, services) via bearer sur le même point de
terminaison** — et non à migrer une page navigateur existante en mode bearer (les
requêtes navigateur prennent toujours la branche cookie et voient leurs jetons
retirés du corps de réponse). Il indique `usesCookies: true` dès qu'un membre
utilise des cookies afin que les protections CSRF et d'origine restent actives.

## La protection CSRF repose sur deux éléments, tous deux optionnels {#csrf-is-two-pieces-and-both-are-optional}

Le mode cookie n'active pas la protection CSRF à lui seul. Deux éléments doivent
être configurés, et chacun est absent par défaut :

1. un gestionnaire `csrf` sur `CookieTokenTransport`, qui fait en sorte que
   `issue()` émette un cookie CSRF (lisible par le JS client, contrairement aux
   cookies d'authentification) à chaque connexion et rafraîchissement, et le
   supprime à la déconnexion ;
2. `createCsrfMiddleware(...)` installé sur le serveur, qui impose la double
   soumission sur les RPC protégés.

| `csrf` du transport | middleware | résultat |
| --- | --- | --- |
| défini | installé | protégé |
| défini | absent | un cookie CSRF que personne ne vérifie |
| absent | installé | **toute requête authentifiée par cookie est rejetée** — aucun cookie n'est jamais émis pour être soumis, la vérification échoue donc toujours |
| absent | absent | **aucune protection CSRF**, et rien ne le signale |

La troisième ligne échoue bruyamment et immédiatement, ce qui est le bon
comportement. La quatrième est celle à surveiller : un déploiement en mode
cookie sans aucun des deux éléments fonctionne parfaitement jusqu'à ce que
quelqu'un dirige une page malveillante vers lui.

Les décisions propres au middleware échouent par défaut (fail-closed), avec deux
détails de configuration que vous devez relier explicitement :

1. **Faire correspondre `accessCookieName` en production (pour le middleware CSRF
   comme pour le middleware Origin) :** `createCsrfMiddleware` et
   `createOriginMiddleware` utilisent tous deux `'omni_access'` par défaut pour
   `accessCookieName`, tandis que `createOmniCookieTransport()` et
   `createOmniCompositeCookieBearer()` préfixent le cookie en
   `'__Host-omni_access'` en mode production HTTPS réservé à l'hôte. Si
   `accessCookieName` ne correspond pas au cookie que votre transport définit
   réellement, les deux middlewares traitent chaque requête comme dépourvue de
   cookie — **contournant silencieusement à la fois la vérification CSRF et
   celle d'Origin**. Déstructurez toujours
   `{ transport, csrf, accessCookieName }` depuis la fabrique et transmettez le
   même `accessCookieName` aux deux middlewares :

   ```typescript
   import { createOmniCookieTransport } from '@omnitron-dev/titan-auth';
   import { createCsrfMiddleware, createOriginMiddleware } from '@omnitron-dev/titan/netron/auth';

   const { transport, csrf, accessCookieName } = createOmniCookieTransport({
     secure: true,
   });

   const csrfMiddleware = createCsrfMiddleware({
     csrf: csrf!,
     accessCookieName,
     exempt: ['auth@1.0.0.signin', 'auth@1.0.0.refresh'],
   });
   const originMiddleware = createOriginMiddleware({
     allowedOrigins: ['https://app.example.com'],
     accessCookieName,
     exempt: ['auth@1.0.0.signin'],
   });
   ```

   `createOriginMiddleware` accepte `OriginMiddlewareOptions` :
   `allowedOrigins: true | string[]`, `exempt?: string[]`,
   `accessCookieName?: string` (`'omni_access'` par défaut) et
   `alwaysEnforce?: boolean` ; il échoue de manière fermée lorsque `Origin` est
   manquant sur des requêtes navigateur authentifiées par cookie.
2. **Déclarer `exempt` explicitement :** `exempt` vaut `[]` par défaut (aucune
   méthode n'est exemptée par défaut). Listez explicitement les méthodes non
   authentifiées qui émettent des cookies (telles que la connexion, le
   rafraîchissement et la déconnexion) si elles doivent accepter des requêtes
   avant qu'un cookie CSRF n'existe.

Une requête dont l'objet `Request` est manquant reçoit un ensemble d'en-têtes
vide plutôt qu'un contournement ; un échec de vérification lève `FORBIDDEN` et
journalise `auth.csrf_violation` avec l'origine et sans aucun octet de jeton.
Il n'ignore que les transports bearer, les méthodes explicitement listées dans
`exempt` et les requêtes arrivant sans cookie d'accès correspondant (appelants
bearer ou anonymes).

## Ce que chaque mode suppose du client {#what-each-mode-assumes-of-the-client}

Le mode cookie signifie que le navigateur détient des identifiants que le
JavaScript ne peut pas lire — aucun jeton à voler dans `localStorage`, et aucun
jeton à joindre manuellement par l'application. En contrepartie, la requête
nécessite une protection CSRF, car le navigateur joint désormais automatiquement
les identifiants.

Le mode bearer représente le compromis inverse : le client est responsable du
stockage et de l'envoi de l'en-tête, et aucune vérification CSRF n'est requise
puisque rien n'est joint automatiquement.
