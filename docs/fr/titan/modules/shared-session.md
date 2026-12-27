---
id: "fr/titan/modules/shared-session"
slug: "/fr/docs/titan/modules/shared-session"
title: "Authentification par session partagée"
description: "Autorité de session en temps réel, révocation et attribution cohérente des droits entre backends."
locale: "fr"
canonicalId: "titan/modules/shared-session"
canonicalSha256: "6b51b71515d38799"
---

# Authentification par session partagée {#shared-session-authentication}

`createSharedSessionAuthManager` vérifie les JWT via `IJWTService` et associe
les identifiants humains à une session active. L'application gère la connexion,
la persistance, le vocabulaire des rôles et la création de session. Titan gère
la validation des revendications et l'application au niveau du transport.
[Access](../../auth/access-policy.md) fournit les règles de politique pures.

## Autorité canonique {#canonical-authority}

Utilisez ce mode lorsque la requête suivante doit refléter les modifications
validées sur les sessions, les comptes ou les permissions des rôles. Retournez
la session et les droits à partir d'un instantané cohérent ; ne reconstruisez pas
l'autorité à partir d'un tableau de permissions JWT mis en cache.

```ts
import { createSharedSessionAuthManager, type SessionAuthorityLookup }
  from '@omnitron-dev/titan-auth/preset/shared-session';

// Application adapter: one database snapshot, including account status,
// current role grants and any session-specific conditions.
declare const lookup: SessionAuthorityLookup;

const auth = createSharedSessionAuthManager({
  logger,
  jwtService,
  expectedIssuer: 'my-platform',
  sessionAuthority: lookup,
  roleExpander: applicationRoles.expandRoleSet,
});
app.netron.configureAuth(auth);
```

`sessionAuthority(sessionId, userId)` retourne `undefined` pour un principal
absent ou révoqué, ou un enregistrement contenant `userId`, `expiresAt`,
`isRevoked`, `roles` et `permissions`. Il peut inclure `activeRefreshTokenId`.
La suspension de compte, la preuve MFA et les conditions de rôle relèvent de
cette recherche gérée par l'application. Le préréglage valide la réponse et
refuse toute incohérence entre le sujet et le propriétaire. Les rôles et
permissions actuels remplacent les revendications JWT correspondantes.

Une défaillance de base de données ou RPC retourne un code 503 ; elle ne
devient jamais une requête authentifiée ni une fausse indication que
l'utilisateur s'est déconnecté. Les sessions manquantes, expirées ou révoquées
sont rejetées avec un code 401. Gardez les jetons et le matériel de signature
hors des journaux.

## Backends coopérants {#cooperating-backends}

`SessionAuthorityService` de
`@omnitron-dev/titan-auth/preset/session-authority` adapte la recherche à Netron :

```ts
await app.netron.peer.exposeService(new SessionAuthorityService(lookup));
```

`SessionAuthority.resolve({ sessionId, userId })` requiert **à la fois**
`service_role` et `sessions.resolve`. Il retourne un instantané minimal
d'autorité, sans identifiants porteurs. Un consommateur fournit un callback
`sessionAuthority` qui appelle ce service via son client Netron authentifié.
Configurez des délais bornés et libérez ce client avec l'application. Ne vous
rabattez pas sur des droits obsolètes lorsque le propriétaire est indisponible.

Déployez le point de terminaison propriétaire avant les consommateurs. Pour la
haute disponibilité, prévoyez des instances propriétaires redondantes et une
politique de basculement de base de données appropriée. La recherche est en
lecture seule ; les tentatives de réessai doivent rester bornées. Ce contrat
évite de dupliquer le schéma de compte ou le moteur de permissions dans chaque
backend.

## Mode de compatibilité avec le registre {#registry-compatibility-mode}

Vous pouvez également fournir `sessionRedis`, avec `get(key)` et une fonction
optionnelle `sessionLookup(sessionId)` en cas d'absence dans le registre ou de
panne. La recherche retourne `userId`, `expiresAt`, `isRevoked` et
éventuellement `activeRefreshTokenId`. Un succès sur un registre sain ne
consulte pas le mécanisme de repli.

Le préréglage **n'écrit jamais dans Redis**. Une écriture inconditionnelle en
cache après une recherche peut ressusciter une session révoquée simultanément.
Ne restaurez les entrées que via un adaptateur sérialisé avec la révocation. Le
mode registre n'est à jour qu'à la hauteur de ce protocole de mise à jour ;
utilisez le mode canonique pour une application immédiate de l'état validé.

## Identifiants et expiration {#credentials-and-expiry}

Les jetons humains exigent des revendications `sub` et `sid` sous forme de
chaînes bornées ainsi qu'un entier `exp` fini et non expiré. Une session humaine
revendiquant `service_role` est rejetée. Les jetons de service omettent `sid`
et doivent être émis via un flux d'identifiants de service contrôlé
séparément. L'héritage de rôles ne peut pas promouvoir un humain à ce niveau.

Netron revalide les pairs persistants adossés à des jetons avant les appels,
les accès aux propriétés et les tâches principales. Le contexte vérifié est lié
à l'invocation, y compris pour les accesseurs et mutateurs de propriétés.
L'expiration du jeton borne les entrées du cache d'authentification. Une
invocation déjà admise conserve son instantané ; les écritures sensibles doivent
également vérifier la propriété et l'autorité actuelle sous les verrous de leur
transaction.

| Option | Signification |
| --- | --- |
| `expectedIssuer` | Vaut `omnitron` par défaut ; `null` désactive explicitement la vérification de l'émetteur |
| `sessionAuthority` | Session active et droits à chaque validation ; contourne le mode registre |
| `sessionKeyPrefix` | Espace de noms du registre ; vaut `omni:session:` par défaut |
| `cacheTtl` | Obsolète ; ce préréglage ne met jamais en cache les résultats d'authentification |
| `cnfHmacSecret` | Vérifie la confirmation d'un jeton d'accès par rapport à l'ID du jeton d'actualisation actif |
| `roleExpander` | Hiérarchie de rôles applicative optionnelle |

La vérification de signature peut être mise en cache par `IJWTService` ;
l'autorité en temps réel est une décision distincte. Lorsque `cnf.fp` est
présent en mode canonique avec un secret configuré, un ID de jeton
d'actualisation actif manquant ou modifié rejette l'identifiant. Les valeurs de
registre héritées sans ID de jeton d'actualisation ne peuvent pas offrir cette
garantie. L'émetteur et le vérificateur doivent s'accorder sur le secret de
liaison et le protocole de rotation.

## Conditions de session {#session-conditions}

`evaluateSessionPolicy` de `@omnitron-dev/access/session-policy` fournit un
évaluateur pur pour `requireMfa`, la durée absolue `maxSessionDuration` en
minutes et `timeWindows` avec les fuseaux horaires IANA. Fournissez l'heure
initiale de création de la session et la preuve persistée d'une MFA complétée.
L'inscription seule ne suffit pas. Évaluez ces conditions à chaque requête
protégée et à chaque renouvellement ; le renouvellement d'un jeton ne doit pas
réinitialiser l'ancienneté de la session. Les conditions inconnues ou mal
formées échouent par défaut de manière restrictive.

Consultez la [configuration JWT](./auth.mdx), l'[authentification RPC](../netron/authentication.md)
et l'[émission de jetons](../../auth/token-issuance.md) pour le cycle de vie environnant.
