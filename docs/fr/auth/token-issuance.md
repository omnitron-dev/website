---
sidebar_position: 8
id: "fr/auth/token-issuance"
slug: "/fr/docs/auth/token-issuance"
title: "Émission des jetons et transports"
description: "Choisissez comment un jeton signé parvient à un client Netron et comment le serveur le vérifie lors des requêtes suivantes."
locale: "fr"
canonicalId: "auth/token-issuance"
canonicalSha256: "1402fbfac8db168c"
---

# Émission des jetons et transports {#token-issuance-transports}

La destination des jetons après une connexion réussie relève d'une décision de
**transport**, et non du service. Le même gestionnaire `signin` fonctionne que
les jetons transitent dans le corps de la réponse pour que le client les stocke,
ou dans des cookies `HttpOnly` auxquels le client n'a jamais accès.

Le code du service indique *ce qu'il faut* émettre ; l'instance `ITokenTransport`
configurée décide *comment* cela parvient au client.

```typescript
import { issueTokens, clearTokens, readRequestCookie } from '@omnitron-dev/titan/netron/auth';
```

## Émission {#issuing}

```typescript
@Public()
async signin(dto: SigninDto) {
  const { user, accessToken, refreshToken } = await this.svc.signin(dto);
  issueTokens({ access: accessToken, refresh: refreshToken });
  return { user, accessToken, refreshToken };
}
```

Retournez les jetons dans le corps de la réponse comme écrit ci-dessus, même en
mode cookie. **Le mode cookie les retire du corps avant la sérialisation** ; le
mode bearer laisse le corps intact. Écrire le gestionnaire une seule fois pour
les deux modes est tout l'intérêt de cette approche : un gestionnaire qui les
omet ne peut pas basculer en mode bearer, et un gestionnaire qui omet
`issueTokens` ne peut pas basculer en mode cookie.

`issueTokens` est idempotent : le dernier appel au sein d'une requête l'emporte.

## Effacement {#clearing}

```typescript
@Public()
async signout() {
  await this.svc.revokeSession(...);
  clearTokens();
}
```

Le mode cookie émet `Max-Age=0` pour chaque cookie enregistré. Le mode bearer ne
fait rien — le client efface son propre stockage.

## Relecture d'un cookie {#reading-a-cookie-back}

`readRequestCookie(name)` lit l'**en-tête `Cookie` de la requête courante** et
retourne `null` lorsque l'en-tête, ou ce cookie spécifique, est absent. C'est le
seul moyen pris en charge permettant au code du service d'accéder à une valeur
que le client n'a jamais placée dans le corps de la requête :

```typescript
const refresh = request.refreshToken ?? readRequestCookie('omni_refresh');
```

Cet ordre de repli est délibéré. Une valeur explicite dans le corps l'emporte
afin que le même gestionnaire serve un client bearer ; le cookie répond pour
un client en mode cookie dont le corps ne transporte rien.

## Comment le contexte est trouvé {#how-the-context-is-found}

Les deux fonctions utilitaires s'appuient sur `AsyncLocalStorage` pour accéder
aux métadonnées de la requête courante, de sorte qu'une méthode `@Public` n'a
**pas** besoin d'accepter un argument de contexte du framework. Le transport
HTTP ouvre ce cadre autour de chaque invocation de gestionnaire.

En dehors d'un tel cadre — par exemple un test unitaire appelant directement la
fonction utilitaire, ou un middleware détenant son propre contexte — passez le
contexte explicitement :

```typescript
issueTokens(ctx, { access, refresh });   // ctx: Pick<NetronMiddlewareContext, 'metadata'>
clearTokens(ctx);
```

Appeler l'une ou l'autre sans cadre ambiant ni contexte explicite **lève une
exception** qui indique les deux solutions possibles. Elles ne restent pas
silencieusement sans effet, ce qui, pour une déconnexion, laisserait ouverte une
session que l'utilisateur croit fermée.

## Les transports {#the-transports}

`Netron.tokenTransport` utilise `BearerTokenTransport` par défaut.

| Transport   | `usesCookies`              | `extract` lit             | `issue` écrit                               |
| ----------- | -------------------------- | ------------------------- | ------------------------------------------- |
| `bearer`    | `false`                    | l'en-tête `Authorization` | rien — le corps transporte les jetons       |
| `cookie`    | `true`                     | l'en-tête `Cookie`        | `Set-Cookie`, et retire les jetons du corps |
| `composite` | si l'un des deux l'utilise | les deux, dans l'ordre    | délègue                                     |

`usesCookies` n'est pas décoratif : **deux middlewares en dépendent** — la
vérification CSRF par double soumission et la vérification de l'origine. Tous
deux s'abstiennent lorsqu'il vaut false, au motif qu'un client bearer n'attache
rien automatiquement et ne peut donc pas être amené à agir par une page
malveillante. Un transport qui véhiculerait des cookies sans le déclarer
désactiverait donc silencieusement ces deux protections.

`composite` existe pour les migrations : accepter les deux modes pendant que les
clients migrent, puis en retirer un. Il indique `usesCookies` à true dès qu'un
de ses membres le fait, afin que la vérification CSRF reste active pendant toute
la période de transition plutôt que seulement pour la moitié qui en a besoin.

## La protection CSRF repose sur deux éléments, tous deux optionnels {#csrf-is-two-pieces-and-both-are-optional}

Le mode cookie n'active pas la protection CSRF à lui seul. Deux éléments doivent
être configurés, et chacun est absent par défaut :

1. un gestionnaire `csrf` sur `CookieTokenTransport`, qui fait en sorte que
   `issue()` émette un cookie CSRF (lisible par le JavaScript client,
   contrairement aux cookies d'authentification) à chaque connexion et
   rafraîchissement, et l'efface à la déconnexion ;
2. `createCsrfMiddleware(...)` installé sur le serveur, qui impose la double
   soumission sur les RPC protégées.

| `csrf` du transport | middleware | résultat |
| --- | --- | --- |
| configuré | installé | protégé |
| configuré | absent | un cookie CSRF que personne ne vérifie |
| absent | installé | **toute requête authentifiée par cookie est rejetée** — aucun cookie n'est jamais émis pour être soumis, la vérification échoue donc systématiquement |
| absent | absent | **aucune protection CSRF**, et rien ne le signale |

La troisième ligne échoue bruyamment et immédiatement, ce qui est le bon
comportement. La quatrième est celle à surveiller : un déploiement en mode
cookie dépourvu des deux éléments fonctionne parfaitement jusqu'à ce que
quelqu'un pointe une page malveillante vers lui.

Les décisions propres du middleware sont toutes de type *fail-closed* (refus par
défaut). Une requête dont l'objet `Request` est manquant reçoit un ensemble
d'en-têtes vide plutôt qu'un contournement ; un échec de vérification lève
`FORBIDDEN` et journalise `auth.csrf_violation` avec l'origine, mais sans aucun
octet du jeton. Le middleware ne passe son tour que lorsque le mécanisme CSRF ne
peut pas s'appliquer : les transports bearer, la liste d'exemption (connexion,
rafraîchissement, déconnexion — les appels qui n'ont pas encore de cookie) et
les requêtes arrivant sans aucun cookie d'accès, qui sont soit bearer soit
anonymes.

## Ce que chaque mode suppose du client {#what-each-mode-assumes-of-the-client}

Le mode cookie signifie que le navigateur détient des identifiants que le
JavaScript ne peut pas lire : aucun jeton à dérober dans `localStorage`, et
aucun jeton que l'application doive joindre manuellement. En contrepartie, la
requête nécessite une protection CSRF, car le navigateur joint désormais les
identifiants de lui-même.

Le mode bearer représente le compromis inverse : le client est responsable du
stockage et de l'envoi de l'en-tête, et aucune vérification CSRF n'est requise
car rien n'est joint automatiquement.
