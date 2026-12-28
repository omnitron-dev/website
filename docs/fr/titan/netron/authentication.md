---
sidebar_position: 4
id: "fr/titan/netron/authentication"
slug: "/fr/docs/titan/netron/authentication"
title: "Authentification"
description: "AuthenticationManager, AuthorizationManager, BuiltInPolicies et AuthConfig."
locale: "fr"
canonicalId: "titan/netron/authentication"
canonicalSha256: "afb248ee5b81d2e0"
---

# Authentification {#authentication}

:::info
Cette page constitue la référence de la couche Netron pour `AuthConfig`,
PolicyEngine et la bibliothèque `BuiltInPolicies`. Pour une vue d'ensemble
complète de la surface d'autorisation (grammaire des permissions, surcharges
par utilisateur, passerelle RLS, audit), commencez par
[Authentification et autorisation](../../auth/index.md). Pour les décorateurs
de façade de plus haut niveau qui se compilent vers la forme
`@Auth({policies})` ci-dessous, consultez [Permissions →
Portées](../../auth/permissions.md#scopes).
:::

Netron sépare l'**authentification** (qui est l'appelant ?) de
l'**autorisation** (cet appelant est-il autorisé à effectuer cette action ?).
Deux gestionnaires, un moteur de politiques partagé et des politiques composables.

Chemin d'importation :

```typescript
import {
  AuthenticationManager,
  AuthorizationManager,
  PolicyEngine,
  BuiltInPolicies,
} from '@omnitron-dev/titan/netron/auth';
```

## Les deux gestionnaires {#the-two-managers}

| Gestionnaire             | Rôle                                                        |
| ------------------------ | ----------------------------------------------------------- |
| `AuthenticationManager`  | Valider les identifiants, produire un contexte d'authentification |
| `AuthorizationManager`   | Évaluer les politiques par rapport au contexte d'authentification |

```mermaid
flowchart LR
  Req[Incoming RPC call]
  Req --> Authn[AuthenticationManager<br/>validate JWT / token]
  Authn -->|valid| Ctx[AuthContext<br/>userId, roles, scopes]
  Authn -->|invalid| F1[TitanError<br/>UNAUTHORIZED / 401]
  Ctx --> Authz[AuthorizationManager<br/>evaluate policies]
  Authz -->|allowed| Method[Method body]
  Authz -->|denied| F2[TitanError<br/>FORBIDDEN / 403]
```

Au démarrage de l'application, transmettez les gestionnaires d'authentification et d'autorisation à `netron.configureAuth`. Le [tutoriel sur les sessions](../../tutorial/03-auth.md#wire-the-module) connecte le préréglage de session partagée à PostgreSQL et attache les deux gestionnaires avant le démarrage de l'écoute HTTP.

## Une décision d'invocation unique sur tous les transports {#one-invocation-decision-across-transports}

HTTP et les transports Netron persistants utilisent la même décision d'autorisation :
les ACL de service enregistrées, puis les exigences déclarées de la méthode, puis
l'option éventuelle `authDefaultDeny`. L'absence d'un gestionnaire d'authentification
ou d'autorisation ne désactive jamais une méthode explicitement protégée. Configurez
les fournisseurs d'identité et de politiques requis ; les requêtes ne disposant pas
d'une autorité suffisante sont refusées avant l'exécution de la méthode.

Avec `authDefaultDeny: true`, une méthode publiée nécessite une ACL ou une déclaration
d'autorisation explicite. Un simple `@Public()` correspond à une exposition, pas à une
permission. Déclarez explicitement tout accès anonyme intentionnel. Une instance de
service indisponible ou des métadonnées d'autorisation manquantes produisent une erreur
de service indisponible plutôt que de contourner les vérifications. Le pipeline HTTP
requiert le logger du pair lors de la configuration afin que les échecs de vérification
suivent le chemin de diagnostic normal.

La sélection du service s'effectue avant l'autorisation. L'identité exacte du service
publié est utilisée pour l'évaluation des ACL et des politiques, y compris pour les
appels HTTP par lots. La sélection d'une version n'évalue jamais les permissions d'une
autre version.

## Transfert via une passerelle {#forwarding-through-a-gateway}

Publier une `Interface` distante sur un autre point de terminaison Netron crée une
frontière de délégation. Enregistrez une ACL `AuthorizationManager` pour le service
ou la méthode transférée au niveau de cette passerelle. Netron vérifie l'appelant
entrant réel par rapport à cette ACL avant le transfert ; les identifiants en amont
de la passerelle n'accordent pas d'accès à ses clients. Les ACL manquantes entraînent
le refus de la requête, y compris pour les requêtes anonymes et les exemptions
d'authentification HTTP. La révocation d'une ACL s'applique aux appels ultérieurs et
aux opérations sur les propriétés des connexions existantes.

Le service en amont applique toujours ses propres gardes. Les définitions portent des
restrictions de transport, et non des politiques d'autorisation exécutables ; la
passerelle doit donc déclarer sa propre politique de délégation. Les appels locaux
de confiance via une interface conservent leur contrat en processus. Privilégiez des
octrois de droits ciblés par méthode et des versions de service explicites.

## Contexte d'authentification {#auth-context}

Chaque appel authentifié transporte un contexte d'authentification contenant :

```typescript
{
  userId:       string;
  roles:        string[];
  permissions:  string[];
  scopes?:      string[];                // optional
  token?:       { /* … */ };             // optional, integration extras
  metadata?:    Record<string, any>;     // optional
}
```

C'est sur ce contexte que s'appuient les politiques `AuthConfig`. (`userId`, `roles`
et `permissions` sont obligatoires ; `scopes` est facultatif.)

## `@Auth(config)` — configurer une méthode {#authconfig--configuring-a-method}

`AuthConfig` (depuis `@omnitron-dev/titan/decorators`) :

```typescript
interface AuthConfig {
  roles?:        string[];     // ANY role grants access
  permissions?:  string[];     // ALL required
  scopes?:       string[];     // ALL OAuth2 scopes required
  policies?:     string[] | { all: string[] } | { any: string[] } | PolicyExpression;
  allowAnonymous?: boolean;
  inherit?:      boolean;      // inherit class-level policies
  override?:     boolean;      // override class-level policies
}
```

Utilisation :

```typescript
import { Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* … */ }

  @Public()
  @Auth({ roles: ['admin'] })
  async deleteAll() { /* … */ }

  @Public()
  @Auth({ allowAnonymous: true })          // explicit anonymous
  async ping() { /* … */ }

  @Public()
  @Auth({ policies: { any: ['policy:admin', 'policy:resource-owner'] } })
  async modifyResource(id: string) { /* … */ }
}
```

La même configuration est également acceptée en ligne via `@Public` :

```typescript
@Public({ auth: { scopes: ['orders:read'] } })
async list() { /* … */ }
```

Choisissez un style unique par projet.

## `BuiltInPolicies` — définitions de politiques réutilisables {#builtinpolicies--reusable-policy-definitions}

L'espace de noms `BuiltInPolicies` produit des définitions de politiques que vous
pouvez enregistrer auprès du moteur de politiques :

```typescript
import { BuiltInPolicies } from '@omnitron-dev/titan/netron/auth';

const policies = [
  BuiltInPolicies.requireRole('admin'),
  BuiltInPolicies.requireAnyRole(['admin', 'support']),
  BuiltInPolicies.requireAllRoles(['user', 'verified']),
  BuiltInPolicies.requirePermission('users:read'),
  // …~18 helpers in the source: requireAnyPermission, requireScope,
  // requireResourceOwner, requireIP, requireRateLimit, …
];

// Register them with the engine:
policyEngine.registerPolicies(policies);   // array form; single: registerPolicy(p)
```

Référencez-les par leur nom dans `AuthConfig` :

```typescript
@Auth({ policies: ['role:admin'] })
async deleteAll() { /* … */ }
```

Le nom de la politique suit la convention illustrée dans l'assistant
(`role:admin`, `role:any:admin,support`, etc.) — l'enregistrement
définit le nom selon la logique de l'assistant.

## Politiques personnalisées {#custom-policies}

Une politique est une `PolicyDefinition` :

```typescript
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

const IsResourceOwner: PolicyDefinition = {
  name:        'resource:owner',
  description: 'Caller must own the resource referenced by the first argument',
  evaluate: async (context) => {
    const resourceId = context.method?.args?.[0];      // method args live here
    const userId = context.auth?.userId;
    if (!userId || typeof resourceId !== 'string') return { allowed: false, reason: 'Missing identity or resource' };
    const resource = await ordersRepo.findById(resourceId);
    const allowed = resource?.userId === userId;
    return {
      allowed,
      reason: allowed ? 'Owner' : 'Not owner',
    };
  },
};

policyEngine.registerPolicies([IsResourceOwner]);

class Orders {
  @Public()
  @Auth({ policies: ['resource:owner'] })
  async getOrder(orderId: string) { return ordersRepo.findById(orderId); }
}
```

Le contexte transmis à `evaluate` est un `ExecutionContext`
(`{ auth?, service?, method?: { name, args }, resource?, environment?, request? }`).
Notez qu'il n'y a **pas** de `context.args` (utilisez `context.method?.args`) et
**pas** de hook d'injection de dépendances sur le contexte — capturez par fermeture
les dépendances dont votre politique a besoin. À l'intérieur de toute méthode de
service `@Public()`, lisez l'authentification vérifiée et les métadonnées de requête
de l'invocation courante via `getCurrentInvocationContext()` depuis `@omnitron-dev/titan/netron`.

## Journalisation d'audit, sessions, vérification d'origine et authentification WebSocket {#audit-sessions-origin-and-ws-auth}

Au-delà du moteur de politiques, `@omnitron-dev/titan/netron/auth` et
`@omnitron-dev/titan/netron/transport/websocket` exportent des briques de sécurité
complémentaires :

| Export | Point d'entrée | Rôle |
| --- | --- | --- |
| `AuditLogger` / `FileAuditAdapter` / `MemoryAuditAdapter` | `@omnitron-dev/titan/netron/auth` | Journalisation d'audit structurée auth/RPC avec cibles fichier ou en mémoire |
| `SessionManager` | `@omnitron-dev/titan/netron/auth` | Suivi de session côté serveur et vérifications de révocation |
| `createOriginMiddleware` / `readRequestOrigin` | `@omnitron-dev/titan/netron/auth` | Vérification exacte de `Origin` pour les requêtes navigateur authentifiées par cookie |
| `createCompositeCookieBearer` / `CompositeTokenTransport` | `@omnitron-dev/titan/netron/auth` | Acceptation des cookies HTTP-only ou des jetons `Authorization: Bearer` |
| `WebSocketAuthHandler` / `createWebSocketAuthHandler` | `@omnitron-dev/titan/netron/transport/websocket` | Authentification des négociations de mise à niveau et revalidation des identifiants WS par invocation |

## Niveau classe vs niveau méthode {#class-level-vs-method-level}

Les deux fonctionnent ; le niveau méthode l'emporte sur le niveau classe pour cette méthode :

```typescript
@Service('orders@1.0.0')
@Auth({ scopes: ['orders:*'] })                     // class-level default
class OrdersService {
  @Public()                                          // inherits class-level
  async list() { /* … */ }

  @Public()
  @Auth({ allowAnonymous: true })                    // override
  async listPublic() { /* … */ }

  @Public()
  @Auth({ roles: ['admin'] })                        // override
  async deleteAll() { /* … */ }
}
```

Utilisez les indicateurs `inherit` / `override` dans `AuthConfig` pour contrôler
la sémantique de combinaison dans les cas nécessitant une granularité fine.

## Installer l'autorité HTTP avant l'écoute {#install-http-authority-before-listening}

Configurez l'authentification native et la sécurité des cookies avant de démarrer
le transport HTTP. N'accédez pas au pipeline de middleware privé d'un transport
depuis un hook `afterStart` : le socket peut déjà accepter des requêtes à ce stade.

```typescript
import { CookieTokenTransport, CsrfManager } from '@omnitron-dev/titan/netron/auth';

const csrf = new CsrfManager({
  headerName: 'X-CSRF-Token',
  cookie: { name: 'app_csrf', path: '/', secure: true, sameSite: 'Lax' },
});
netron.configureAuth(authenticationManager, authorizationManager, {
  tokenTransport: new CookieTokenTransport({
    accessCookie: { name: 'app_session', path: '/', httpOnly: true, secure: true, sameSite: 'Lax' },
    csrf,
  }),
  httpSecurity: {
    authenticateEndpoint: 'disabled', // Auth.login owns the application's sign-in flow
    origin: { allowedOrigins: ['https://app.example'], alwaysEnforce: true },
    csrf: { csrf, accessCookieName: 'app_session', exempt: ['Auth.login'] },
  },
});
```

Le serveur HTTP installe ces barrières lors de la liaison du pair, avant `listen`,
pour les invocations simples comme par lots. La configuration de la sécurité HTTP
après le démarrage du transport est rejetée. Exempter une connexion initiale de la
protection CSRF double soumission ne l'exempte pas du contrôle `Origin`.

`httpSecurity.authenticateEndpoint` contrôle le point de terminaison intégré
`/netron/authenticate`. Il vaut `'enabled'` par défaut pour les clients existants.
Les applications disposant de leur propre service de connexion natif doivent le
définir à `'disabled'` : la route intégrée renvoie alors 404 sans exécuter le
fournisseur d'identifiants ni renvoyer de contexte d'authentification. Lorsqu'il
est activé, il applique la politique `Origin` configurée même lorsqu'aucun cookie
n'est envoyé. La liste d'exemptions CSRF RPC n'exempte pas ce point de terminaison
de la validation `Origin`.

Le transport HTTP Node rejette les corps de requête déclarés ou diffusés en continu
dépassant `maxRequestSize` avec le code HTTP 413 avant d'invoquer un service. Le
rejet ne doit pas s'échapper du rappel de requête Node ni arrêter le serveur. Une
déconnexion du client annule également un flux de réponse en attente, y compris
lorsque la réponse devient prête après la fermeture de la connexion.

Le vérificateur d'identifiants peut résoudre une session opaque auprès d'une base
de données ; un JWT n'est pas obligatoire. Désactivez le cache des jetons
d'authentification si la révocation d'un rôle ou d'une session doit prendre effet
dès la requête suivante et qu'il n'existe aucun protocole explicite d'invalidation
du cache. Les transitions d'état sensibles doivent revérifier la propriété de la
session dans la même transaction que celle qui modifie l'identifiant.

`issueTokens` et `clearTokens` publient les cookies via la portée de requête native.
N'acceptez jamais de métadonnées d'émission de jetons ou d'`authContext` provenant
d'un client. Le transport HTTP reconstruit l'autorité à partir de l'identifiant
vérifié. Un service utilisant `withAuthRLSContext` peut lire la portée serveur
courante via `getCurrentRLSAuthContext()` ; les invocations anonymes doivent
recevoir leur propre portée vide plutôt que d'hériter d'un acteur englobant.

## Échec de vérification contre défaillance du service {#verification-failure-versus-service-failure}

Un identifiant rejeté et un vérificateur d'identifiants indisponible ont des
significations différentes. Renvoyez le résultat normal d'identifiant invalide
pour un jeton que le vérificateur a vérifié avec succès et refusé. Levez
`AuthenticationUnavailableError` en cas de défaillance d'une base de données,
d'un fournisseur d'identité ou d'une infrastructure de vérification équivalente.
Le délai d'expiration de l'authentification native utilise le même résultat
d'indisponibilité.

```typescript
import { AuthenticationUnavailableError } from '@omnitron-dev/titan/netron/auth';

async function validateToken(token: string) {
  let session;
  try { session = await sessions.resolve(token); }
  catch (cause) {
    throw new AuthenticationUnavailableError(cause instanceof Error ? cause : undefined);
  }
  if (!session) throw new Error('invalid_session');
  return session.authContext;
}
```

Un vérificateur indisponible renvoie un code HTTP 503 avec le code d'erreur stable
`authentication_unavailable` ; il n'exécute pas de gestionnaire anonyme et
n'efface pas les cookies. Cette distinction est préservée pour les requêtes
unitaires ainsi que pour les lots séquentiels et parallèles. Elle permet à un
éditeur de conserver son brouillon lors d'une panne sans accorder d'autorité à
partir d'une identité mise en cache dans le navigateur. La réponse publique omet
l'erreur sous-jacente de la base de données ou du fournisseur.

## Sémantique des échecs {#failure-semantics}

Le chemin d'application de Netron lève une simple erreur `TitanError` portant un
**code** d'erreur (et non les sous-classes `AuthError`/`PermissionError`) :

| Échec                              | Erreur levée                                 | Code / Statut                |
| ---------------------------------- | -------------------------------------------- | ---------------------------- |
| Aucun identifiant                  | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Jeton invalide                     | `TitanError`                                 | `UNAUTHORIZED` / 401         |
| Authentifié mais politique refusée | `TitanError`                                 | `FORBIDDEN` / 403            |

Faites la distinction sur le **code**, et non sur la classe — par exemple
`err.code === ErrorCode.UNAUTHORIZED` contre `ErrorCode.FORBIDDEN` (ou le statut
HTTP 401/403). Les classes `AuthError` / `PermissionError` existent bien dans le
module d'erreurs (toutes deux étendent `HttpError` qui étend `TitanError`), mais
la couche d'authentification ne les instancie pas ; `instanceof AuthError` ne
correspondra donc pas à une erreur d'authentification levée.

## Anti-patrons {#anti-patterns}

- **Vérifications d'authentification dans le corps des méthodes.** Cela contourne
  le cadre de politiques. Utilisez `@Auth(...)`. Les vérifications en ligne
  dupliquent la politique et finissent par diverger du reste de la base de code.
- **Super-portée unique (`'admin'`).** Un modèle de portées plat s'effondre à
  mesure que le système grandit. Préférez des portées hiérarchiques (`orders:*`,
  `orders:read`, `orders:write`) afin de pouvoir appliquer le principe du moindre privilège.
- **L'authentification comme unique vérification.** L'authentification indique *qui*
  peut appeler. Elle n'indique ni *si l'entrée est valide*, ni *si la ressource est
  dans le bon état*. Combinez-la avec `@Validate` et des vérifications métier.
