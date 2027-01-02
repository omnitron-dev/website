---
sidebar_position: 14
id: "fr/omnitron/auth-rbac"
slug: "/fr/docs/omnitron/auth-rbac"
title: "Authentification et RBAC"
description: "Authentification, sessions, JWT, rôles RBAC et propagation du contexte RLS."
locale: "fr"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "aa713a3b1988f117"
---

# Authentification et RBAC {#auth-rbac}

:::info
Cette page couvre la surface d'authentification **orientée opérateur**
(CLI, application web, MCP, service à service). Pour les primitives
d'autorisation indépendantes du framework (grammaire des permissions,
dérogations par utilisateur, conditions ABAC, pont RLS, piste
d'audit), commencez par [Authentification et autorisation](../auth/index.md).
:::

Omnitron authentifie les opérateurs humains et les identités machine sur le plan de contrôle. [Accès à la Console](./access.md) documente le flux de gestion de comptes implémenté, partagé par l'application web et la CLI. Les exemples ci-dessous concernant l'identité des utilisateurs finaux sont des modèles d'intégration applicative ; ce ne sont pas des méthodes de connexion supplémentaires à la Console.

## Trois surfaces d'identité {#three-identity-surfaces}

| Surface | Source de confiance | Flux d'authentification |
| ------- | ------------------- | ----------------------- |
| CLI locale | Permission de fichier au niveau de l'OS (socket Unix `0o600`) | Administrateur implicite — aucun JWT requis |
| Application web / CLI distante | JWT émis par `OmnitronAuth.signIn` | Pair authentifié par jeton ; autorité courante vérifiée à chaque invocation |
| Service à service (cluster, flotte, synchronisation) | Secret de signature propre au nœud atteint via la connexion SSH enregistrée | JWT `service_role` à courte durée de vie sur un pair authentifié |

Les applications de votre écosystème ajoutent une **quatrième** surface — les utilisateurs finaux
qui s'authentifient auprès de l'une de vos applications. Le modèle
recommandé (utilisé par la référence de production) est :

| Votre surface | Source de confiance | Flux d'authentification |
| ------------- | ------------------- | ----------------------- |
| Appels HTTP / WS d'utilisateurs finaux | JWT émis par *votre* application d'identité | Même JWT vérifié par chaque application de la diffusion en éventail |

## Trois rôles RBAC {#three-rbac-roles}

| Rôle | Hérite de | Ce qu'ils peuvent faire |
| ---- | --------- | ----------------------- |
| `viewer` | — | Lecture seule : list / inspect / status / metrics / health / logs |
| `operator` | `viewer` | Viewer + cycle de vie : start / stop / restart / reload / scale |
| `admin` | `operator`, `viewer` | Operator + exécution arbitraire, SSH, automatisation, shutdown / reloadConfig / secrets / setMetricsEnabled |

L'ingestion de réplication et les acquittements de la boîte d'envoi (outbox) nécessitent une autorité d'administrateur ou
de service. Les opérateurs peuvent inspecter les diagnostics, mais ne peuvent pas falsifier de preuves de persistance
ni libérer des enregistrements en file d'attente.

Les méthodes déclarent des listes explicites de rôles via `VIEWER_ROLES`, `OPERATOR_ROLES` et `ADMIN_ROLES`. La hiérarchie partagée dans `@omnitron-dev/access/roles` prend également en charge les vérifications de principal en direct aux limites des comptes et des terminaux. Les rôles inconnus ne reçoivent aucune autorisation implicite.

La validation des jetons humains sur le nœud maître lit le rôle actuel du compte depuis PostgreSQL. Une ancienne revendication de rôle dans un JWT ne peut pas préserver un rôle rétrogradé. `OmnitronAccess.describe()` dérive le catalogue d'interface utilisateur des décorateurs des services en cours d'exécution et des règles d'autorisation Titan. Voir [le comportement de révocation](./access.md#change-roles-and-revoke-sessions).

```typescript
// From the daemon RPC service:
@Public({ auth: { roles: CONTROL_PLANE_READ_ROLES } }) // ['admin','operator','viewer','service_role']
async list(): Promise<ProcessInfoDto[]> { /* ... */ }

@Public({ auth: { roles: OPERATOR_ROLES } }) // ['admin','operator']
async startApp(...) { /* ... */ }

@Public({ auth: { roles: ADMIN_ROLES } })    // ['admin']
async shutdown(...) { /* ... */ }

@Public({ auth: { allowAnonymous: true } })  // no token required
async ping() { /* ... */ }
```

→ Voir [Surface démon / RPC](./daemon.md#rpc-surface--omnitrondaemon-service)
pour la correspondance complète des rôles méthode par méthode.

## JWT partagé entre applications en éventail {#shared-jwt-across-fan-out-apps}

Un propriétaire d'identité émet les jetons utilisateur ; chaque backend vérifie leur signature
et demande au propriétaire la session et les autorisations actuelles. La validité de la signature seule
n'établit pas l'autorité actuelle. Gardez les identifiants humains et de service sous
le contrôle explicite de l'émetteur, et isolez les clés de signature par frontière de confiance.

```mermaid
sequenceDiagram
  participant U as User
  participant App as Application backend
  participant Auth as Session authority
  participant DB as Canonical database
  U->>App: Request with access token
  App->>App: Verify signature, issuer and expiry
  App->>Auth: Authenticated session and subject lookup
  Auth->>DB: One consistent session, account and grants snapshot
  DB-->>Auth: Current authority
  Auth-->>App: Live session and permissions
  App->>App: Enforce role, permission and resource policy
  App-->>U: Response
```

## Modèle de fabrique d'authentification partagée {#shared-auth-factory-pattern}

Utilisez le [préréglage shared-session](../titan/modules/shared-session.md) fourni
et fournissez un adaptateur `sessionAuthority(sessionId, userId)` appartenant à l'application.
Le propriétaire lit directement sa base de données ; les autres backends appellent le service protégé
`SessionAuthority`. Partagez le câblage d'amorçage dans un seul paquet de l'espace de travail,
tout en conservant les définitions de politiques dans la couche Access compatible navigateur.

Le mode de compatibilité du registre prend en charge `sessionRedis` et `sessionLookup`, mais
ne restaure jamais automatiquement les entrées de cache. La restauration du cache et la révocation
doivent partager un protocole de sérialisation. Un succès dans Redis ne prouve pas qu'une révocation
ou une modification de permission plus récente en base de données a été propagée.

## Autorité applicative sans moteurs de politiques dupliqués {#application-authority-without-duplicate-policy-engines}

Gardez trois responsabilités séparées :

- **Access** évalue les clés de permission, la hiérarchie des rôles système et les politiques de session.
- **Titan / Titan Auth** valident les justificatifs d'identité, résolvent l'autorité actuelle, isolent
  le contexte d'invocation et appliquent l'admission au niveau du transport et des méthodes.
- **L'application** possède ses enregistrements de comptes, d'attributions et de ressources. Son
  adaptateur canonique lit un instantané cohérent de la base de données et utilise les prédicats
  partagés ; les contrôles CLI et navigateur consomment cette autorité.

Un rôle de permission applicative réutilisable doit référencer une définition, et non copier
ses autorisations dans chaque compte. Gardez le rang système séparé de ces définitions :
renommer un rôle personnalisé ne doit pas créer d'identité de service ni de niveau administratif.
Faites l'union des autorisations applicables, mais exigez **toutes** les politiques de session applicables. Les définitions
attribuées manquantes doivent refuser l'accès plutôt que de supprimer silencieusement les restrictions.

Sérialisez les modifications d'attribution sensibles avec l'acteur courant, la cible et les définitions
de rôles. Vérifiez le plafond de délégation et validez l'enregistrement d'audit dans la
même [transaction de base de données Titan](../titan/modules/database.mdx). Un formulaire doit
transporter la version ou les attributions qu'il a modifiées, afin que les modifications concurrentes renvoient un
conflit plutôt que d'écraser le travail d'un autre administrateur.

La rotation des jetons de rafraîchissement, la prolongation de session et l'émission de jetons d'accès appartiennent également
à une même transaction. Une défaillance de signature ou du magasin d'autorités doit préserver le
justificatif de rafraîchissement présenté. Les dépôts rejoignent le contexte de transaction de Titan,
qui délègue le comportement des transactions et des points de sauvegarde à Kysera ; ils ne doivent pas démarrer une
transaction indépendante à l'intérieur de l'opération. Mettez à jour les caches de compatibilité après
la validation (commit), et tenez-les à l'écart des décisions d'autorisation.

Ce sont des exigences d'intégration applicative. Le préréglage shared-session ne
crée pas le schéma d'attribution des rôles, le magasin de jetons de rafraîchissement ni l'éditeur d'une application.

## Activer une mise à jour d'autorisation {#activate-an-authorization-update}

Traitez le contrôleur, le propriétaire d'exécution résident et les environnements d'exécution applicatifs comme
des artefacts distincts. Un transfert de backend réussi met à jour le contrôleur ; il ne
remplace pas le code déjà chargé par le propriétaire ou par une application. Inspectez chaque
artefact avant de déclarer un déploiement de sécurité terminé. Le redémarrage du propriétaire
nécessite une fenêtre de maintenance applicative ; ne déduisez pas une mise à niveau sans pause du propriétaire
à partir de `handoffSupported`.

Pour une autorité de session partagée, appliquez d'abord les modifications de schéma additives compatibles,
puis mettez à jour l'autorité, ses consommateurs et l'interface de gestion des comptes. Configurez
explicitement le point de terminaison de l'autorité. Donnez aux clients Netron simultanés des identités de
routage uniques ; une étiquette de diagnostic partagée n'est pas une identité. Avant de démarrer
un artefact, vérifiez que son adaptateur d'amorçage et son application résolvent le même
runtime Titan.

Comparez `omnitron access show --json` avec **Access** dans la Console, mais tenez compte de
leurs identités : le socket local réservé au propriétaire accorde une autorité administrative
locale, tandis que le navigateur dispose du rôle du compte connecté. Vérifiez un viewer
et un opérateur via le véritable transport par jeton, y compris avec des appels directs aux
méthodes refusées. Masquer un élément de navigation seul n'est pas une vérification de permission. Changez
le rôle du compte de test pendant qu'il est connecté et vérifiez la révocation de session ; supprimez
le compte temporaire et ses sessions après la vérification.

Conservez les colonnes additives pendant un retour arrière (rollback) de code. Une fois que de nouvelles attributions de permissions ou
restrictions de session sont utilisées, un artefact plus ancien qui les ignore n'est pas une cible de retour arrière
sûre même s'il peut lire le schéma. Vérifiez à la fois la compatibilité des données et
la sémantique d'autorisation avant de le restaurer.

## Cache des jetons {#token-cache}

Le préréglage shared-session et le démon Omnitron désactivent la mise en cache des résultats
d'authentification. La vérification de signature peut être mise en cache indépendamment. Netron revalide les
pairs persistants authentifiés par jeton avant chaque invocation, de sorte qu'un changement de rôle en direct
atteint le contrôle d'accès de la méthode sans reconnexion. L'expiration borne également les résultats mis en cache
lorsqu'une autre application active explicitement la mise en cache.

Les défaillances du magasin d'autorités restent des erreurs 503. Elles n'autorisent pas d'autorisation obsolète.
Les opérations en cours conservent le contexte avec lequel elles ont été admises ; les mutations
critiques doivent en outre utiliser des vérifications de propriété et d'autorité au niveau transactionnel.

## Liaison de jeton via `cnf.fp` {#token-binding-via-cnffp}

L'authentification JWT standard présente une faiblesse : un jeton à courte durée de vie volé
fonctionne jusqu'à son expiration. **`cnf.fp` lie le JWT à une chaîne de
rafraîchissement** — si la chaîne subit une rotation ou une révocation, le JWT devient
immédiatement invalide avant même son expiration.

Comment cela fonctionne :

1. L'application d'identité émet un jeton de rafraîchissement et enregistre son identifiant `rtid`.
2. Lors de la génération du JWT d'accès, elle inscrit
   `cnf.fp = HMAC(secret, rtid)` dans les revendications du JWT.
3. Chaque backend, après avoir vérifié la signature et la session, effectue également les étapes suivantes :
   a. Il recherche l'identifiant du jeton de rafraîchissement **actuellement actif** de la session
      dans l'instantané canonique de l'autorité.
   b. Il calcule `HMAC(secret, currentRtid)`.
   c. Si `cnf.fp` ne correspond pas → il rejette avec une erreur 401.

Résultat : si la chaîne de rafraîchissement subit une rotation (l'utilisateur s'est connecté ailleurs)
ou une révocation (l'utilisateur a changé de mot de passe), le JWT cesse immédiatement de
fonctionner sans attendre `exp`.

```typescript
import { createSharedSessionAuthManager } from '@omnitron-dev/titan-auth/preset/shared-session';

const authManager = createSharedSessionAuthManager({
  logger,
  jwtService,
  sessionAuthority,
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

Le secret HMAC est par convention le même que la clé de signature
JWT — une seule surface de rotation gérée par le mécanisme `kid`.

## Rotation des jetons de rafraîchissement {#refresh-token-rotation}

```mermaid
sequenceDiagram
  participant Client
  participant Auth as identity app

  Client->>Auth: POST /sign-in
  Auth-->>Client: { access: JWT(short), refresh: rtid_1 }
  Note over Client: rtid_1 stored in HttpOnly cookie

  loop access expires
    Client->>Auth: POST /refresh (rtid_1)
    Auth->>Auth: mark rtid_1 used<br/>create rtid_2
    Auth-->>Client: { access: JWT(cnf.fp = HMAC(rtid_2)), refresh: rtid_2 }
    Note over Client: rtid_1 now used<br/>only rtid_2 is presentable
  end

  Note over Client: token stolen and used after refresh
  Note over Auth: stolen JWT carries cnf.fp(rtid_1)<br/>session's<br/>currently-active is rtid_2 → mismatch → 401
```

Les jetons de rafraîchissement sont **à usage unique** — l'utilisation de `rtid_N` l'invalide
et produit `rtid_N+1`. La réutilisation d'un ancien jeton de rafraîchissement est un
signal fort de vol de jeton.

## Vérification JWT multi-clés (rotation sans interruption de service) {#multi-key-jwt-verification-rotation-without-downtime}

```typescript
import { TitanAuthModule } from '@omnitron-dev/titan-auth';

TitanAuthModule.forRoot({
  algorithm: 'HS256',
  jwtSecret: 'current-key',                  // legacy / fallback
  verificationKeys: {
    'k2025-01': 'older-key-still-valid',
    'k2025-04': 'current-key',
    'k2025-07': 'next-key',
  },
});
```

Lors de l'émission, définissez `kid: 'k2025-04'` dans l'en-tête du JWT. Les vérificateurs
sélectionnent la clé correspondante selon `kid`. Effectuez la rotation en suivant ces étapes :

1. Ajoutez la nouvelle clé sous un nouvel identifiant `kid`.
2. Commencez à signer avec le nouveau `kid` (partout — déploiement coordonné).
3. Attendez que tous les jetons signés avec l'ancienne clé expirent (`exp`).
4. Supprimez l'ancienne clé de `verificationKeys`.

Aucune interruption de service, aucune déconnexion forcée.

## Propagation du contexte RLS {#rls-context-propagation}

Le gestionnaire d'authentification Netron renseigne `authContext` dans les métadonnées
d'invocation ; le **wrapper d'invocation** le transpose dans une portée RLS kysera
afin que les politiques Postgres voient les bonnes variables de session.

```typescript
// Shared wrapper:
import { mapAuthToRLSContext } from '@omnitron-dev/titan/netron/auth';
import { rlsContext }          from '@omnitron-dev/titan-database/rls';

export function createRlsInvocationWrapper() {
  return async (metadata: Map<string, unknown>, fn: () => Promise<unknown>) => {
    const authCtx = metadata.get('authContext') as AuthContext | undefined;
    if (authCtx) {
      const rlsCtx = mapAuthToRLSContext(authCtx);
      return rlsContext.runAsync(rlsCtx, fn);
    }
    return fn();
  };
}

// Supply this object as the auth option in the application's Netron configuration.
const auth = {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),
};
```

Une invocation authentifiée installe son contexte RLS pour toute la durée de l'appel. Les dépôts configurés avec le plugin RLS Kysera lisent ce contexte. Ce wrapper laisse passer les appels dépourvus de contexte d'authentification vers les méthodes publiques et les politiques de base de données de l'application.

:::note{title="Un seul wrapper, deux endroits où il s'applique"}
`transport/http/server.ts` l'applique par requête. Chaque transport par
socket — WebSocket, TCP, Unix — distribue via
`remote-peer.ts`, qui l'applique par invocation sur la branche `CALL`
et construit une table de métadonnées de même forme, de sorte qu'un wrapper
écrit pour HTTP fonctionne sans modification.

Jusqu'à récemment, seule la moitié HTTP existait, et un appel arrivant
via WebSocket s'exécutait **sans aucun contexte RLS**. Cela échouait de manière sûre (fail-closed)
plutôt qu'ouverte — kysera donne à `SELECT` un prédicat impossible
et laisse `UPDATE` / `DELETE` ne toucher aucune ligne — si bien que cela se manifestait comme une
page temps réel simplement vide, ce qui explique pourquoi le problème a duré : la
mauvaise réponse ressemblait à une absence de données plutôt qu'à une erreur.
:::

## Modèles de hiérarchie des rôles pour le RBAC des utilisateurs finaux {#role-hierarchy-patterns-for-end-user-rbac}

Pour le système de rôles propre à votre application (distinct des
rôles d'opérateur ci-dessus), déclarez une hiérarchie et laissez les fonctions de la bibliothèque
gérer la préséance :

```typescript
// packages/auth-utils/src/role-hierarchy.ts
export const ROLE_PRIORITY = {
  guest:     0,
  user:      10,
  contributor: 20,
  moderator: 50,
  admin:     100,
} as const;

export type RoleName = keyof typeof ROLE_PRIORITY;

export function effectiveLevel(roles: readonly RoleName[]): number {
  return Math.max(0, ...roles.map(r => ROLE_PRIORITY[r] ?? 0));
}

export function canModerateUserWithRole(
  actor: readonly RoleName[],
  target: readonly RoleName[],
): boolean {
  return effectiveLevel(actor) > effectiveLevel(target);
}

export function visibleRolesFor(viewerRoles: readonly RoleName[]): RoleName[] {
  const cap = effectiveLevel(viewerRoles);
  return (Object.keys(ROLE_PRIORITY) as RoleName[]).filter(r => ROLE_PRIORITY[r] <= cap);
}
```

Hiérarchie centralisée = aucune vérification ponctuelle par fonctionnalité. La visibilité
à plusieurs niveaux (résultats de recherche, vues de profil) et la modération à plusieurs niveaux
(qui peut bannir qui) se composent à partir de ces primitives.

## Endpoints anonymes et de service à service {#anonymous-and-service-to-service-endpoints}

Trois modèles d'authentification par méthode :

```typescript
// 1. Public — anyone with socket access
@Public({ auth: { allowAnonymous: true } })
async ping() { /* ... */ }

// 2. Authenticated user — any logged-in user
@Public({ auth: { roles: ['user', 'admin'] } })
async getProfile() { /* ... */ }

// 3. Recipient protocol — authenticated machine only
@Public({ auth: { roles: ['service_role'] } })
async prepareNodeStackStop(data: NodeStackStopRequest) { /* ... */ }
```

Le chemin maître vers nœud est implémenté dans `cluster/mesh-link.ts` et `cluster/slave-connector.ts`. Il utilise la connexion SSH enregistrée du nœud pour obtenir le secret de signature de ce nœud, émet un JWT HS256 avec l'émetteur `omnitron` et le rôle `service_role` (durée de vie par défaut de cinq minutes), puis authentifie le pair persistant. Chaque RPC doit explicitement autoriser cette identité. `CONTROL_PLANE_ROLES` et `CONTROL_PLANE_READ_ROLES` rendent cette distinction réutilisable.

L'identité machine se situe en dehors de la hiérarchie des rôles humains. Elle ne donne accès ni à l'administration des comptes ni au SSH interactif. Ne créez pas de compte humain avec `service_role`, ne réutilisez pas une session Console comme identifiant machine et ne déduisez pas d'accès machine à partir d'un rang de rôle.

## Modèle de clé API (pour les intégrations sans interface) {#api-key-pattern-for-headless-integrations}

Pour les agents CI, les intégrations partenaires ou les clients scriptés qui ne doivent pas passer par une connexion interactive :

```typescript
// In your identity app:
async createApiKey(userId: string, scopes: string[], expiresAt?: Date) {
  const apiKey = `pk_${crypto.randomBytes(32).toString('base64url')}`;
  const hash   = await argon2.hash(apiKey);
  await db.insertInto('api_keys').values({ userId, hash, scopes, expiresAt }).execute();
  return apiKey;     // returned ONCE; not stored in plaintext anywhere
}

async verifyApiKey(presented: string): Promise<AuthContext | null> {
  // Look up by prefix (first 8 chars) for fast filter
  const candidates = await db.selectFrom('api_keys')
    .where('hashPrefix', '=', presented.slice(3, 11))
    .selectAll().execute();
  for (const row of candidates) {
    if (await argon2.verify(row.hash, presented)) {
      return buildAuthContext(row.userId, row.scopes);
    }
  }
  return null;
}
```

Ensuite, dans votre gestionnaire d'authentification, acceptez soit un JWT, soit une clé API :

```typescript
if (token.startsWith('pk_')) return verifyApiKey(token);
return verifyJwt(token);
```

Les clés API portent leur propre liste de scopes — plus restreinte que les rôles JWT — de sorte qu'une clé compromise n'ouvre que les portes que vous lui avez accordées.

## Second facteur TOTP / WebAuthn {#totp--webauthn-second-factor}

Pour les utilisateurs humains (en particulier les administrateurs), exigez un second facteur à la connexion :

```typescript
async signIn({ email, password, totpCode }) {
  const user = await this.users.verifyPassword(email, password);
  if (!user) throw Errors.unauthorized('invalid credentials');

  if (user.totpEnabled) {
    if (!totpCode) return { requires2fa: true };
    const ok = await verifyTotp(user.totpSecret, totpCode, /* window */ 1);
    if (!ok) throw Errors.unauthorized('invalid 2FA code');
  }

  return this.createSession(user);
}
```

WebAuthn / les clés d'accès (passkeys) sont plus robustes ; la forme du flux est identique.

Console ne dispose actuellement d'aucun flux d'enrôlement ni de vérification MFA. Les champs stockés `totpEnabled` / `pgpEnabled` n'en implémentent aucun. `requiresMfa` n'est pas une option RPC Titan appliquée. Une future barrière de second facteur devra vérifier la preuve côté serveur, la lier à la session courante et l'appliquer dans le chemin d'autorisation partagé avant qu'une interface utilisateur puisse la proposer.

## Récupérer un compte appairé en tant que propriétaire de l'installation {#installation-owner-recovery}

*Protocole v1 (Omnitron 0.4.17+).* Un propriétaire d'installation préalablement enrôlé peut remplacer le mot de passe d'un compte appairé dans une application participante après avoir perdu l'accès à l'application. Contrairement aux changements de mot de passe ordinaires, un rôle de démon ou un socket Unix local ne suffit pas à établir cette identité.

### Mise en service d'une installation {#commissioning-owner-recovery}

1. **Créez la passkey du propriétaire :** ouvrez `/auth/owner-recovery/enroll` sur l'origine HTTPS de Console pour créer une passkey ES256 à vérification utilisateur et exportez `id`, `publicKey` (SPKI PEM) et `userHandle`. Conservez la clé de mise en service Ed25519 hors ligne sur l'hôte de provisionnement.
2. **Signez le manifeste hors ligne :** définissez les identifiants immuables d'installation/propriétaire/sujet, les générations positives, les origines HTTPS exactes, les clés publiques du contrôleur et du destinataire, le descripteur de passkey exporté et `enrollmentTokenHash` (SHA-256 en minuscules d'un jeton d'enrôlement aléatoire base64url de 32 octets remis en privé au propriétaire) :

   ```bash
   omnitron access sign-owner-recovery manifest.json \
     --key-file offline-key.pem \
     --output signed-manifest.json
   ```

3. **Provisionnez deux stockages indépendants :** créez deux fichiers réguliers vides en `0600` appartenant au démon (`databasePath` et `continuityPath`) dans des répertoires `0700` distincts avec des politiques de sauvegarde/restauration indépendantes. SQLite utilise un super-journal de rollback sur les deux fichiers pour détecter le rollback par instantané d'un seul stockage.
4. **Configurez le contrôleur :** écrivez un JSON d'autorité en `0600` appartenant au démon contenant `commissioningPublicKey`, `signingPrivateKey` (PKCS#8 PEM), `databasePath`, `continuityPath` et `commission` (le manifeste signé), puis définissez `ownerRecovery.authorityFile` dans `~/.omnitron/config.json` du maître. Les esclaves n'exposent jamais le service d'autorité.
5. **Appairez tant que vous êtes connecté :** le propriétaire démarre l'appairage depuis sa session applicative active, soumet le jeton d'enrôlement sur Console et vérifie la passkey. `OmnitronOwnerRecovery.enroll` retourne **8 codes de récupération hors ligne 128 bits à usage unique** une seule fois — conservez-les séparément de l'authentificateur. L'autorité limite les révisions en attente à `64` et plafonne les tentatives de code hors ligne à `8` toutes les 5 minutes.

### Protocole de récupération à l'exécution en cinq étapes {#owner-recovery-runtime-protocol}

1. **Initialisation :** le backend de l'application appelle `OmnitronOwnerRecovery@1.0.0.begin` via Netron authentifié, liant un condensat d'intention et une échéance de 5 minutes à une session navigateur privée temporaire.
2. **Approbation :** sur l'origine HTTPS enrôlée du contrôleur (`/auth/owner-recovery`), le propriétaire vérifie l'assertion WebAuthn et soumet un code hors ligne à `approve`, ce qui consomme atomiquement le code et acquiert le verrou sur le sujet.
3. **Retour :** le contrôleur délivre une continuation éphémère à usage unique uniquement au navigateur ayant fourni la preuve, qui la renvoie vers le callback HTTPS enregistré de l'application avec sa vérification de session dans le même navigateur.
4. **Réclamation et application :** le propriétaire saisit le nouveau mot de passe sur l'origine de l'application ; l'application appelle `claim` pour obtenir une autorisation à séparation de domaine et exécute `ApplicationOwnerRecovery@1.replaceOwnPassword`, mettant à jour le vérifieur de mot de passe, incrémentant l'époque de révocation de session et écrivant un reçu signé en une seule transaction.
5. **Acquittement / réconciliation :** l'application transmet le reçu signé à `OmnitronOwnerRecovery.acknowledge`. Si une réponse est perdue après `claim`, `OmnitronOwnerRecovery.status` et `cancel` retournent des autorisations signées `receipt-query` / `fence` que l'application exécute auprès de son propre service `ApplicationOwnerRecovery@1` (`cancel` ferme uniquement les opérations non réclamées ; réessayer ne peut pas réémettre d'autorité à partir d'un seul ID d'opération).

[Intégration applicative](../titan/modules/auth.mdx#owner-recovery-protocol) · [Protocole de mise en service et de récupération](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## Authentification dans les WebSockets {#auth-in-websockets}

L'authentification WS est vérifiée uniquement sur la **requête de mise à niveau (upgrade)** :

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

Après la mise à niveau, Netron conserve l'identifiant en privé et revalide son autorité avant chaque invocation. Les rôles modifiés atteignent le contrôle d'accès de la méthode ; les identifiants révoqués ou expirés sont refusés. Les identifiants d'authentification ne sont jamais exposés dans le contexte sérialisé.

Pour la rotation de jeton pendant qu'un socket est ouvert : le client reçoit une notification push `token.expiring-soon`, rafraîchit le jeton via HTTP et reconnecte le WS. L'application peut également utiliser une tâche d'authentification explicitement activée ; les applications reposant uniquement sur des cookies HTTP doivent conserver leur flux de rafraîchissement habituel.

## Stockage privé à l'exécution {#private-runtime-storage}

Sur les systèmes POSIX, les répertoires d'exécution sont verrouillés en `0700` et les fichiers d'état, de sauvegarde et de journal en `0600`. Le verrouillage ouvre la cible sans suivre de lien symbolique final, vérifie son type et son propriétaire, modifie les permissions sur ce fichier ouvert et vérifie le résultat. Les fichiers liés en dur partagés et les propriétaires incompatibles sont refusés. Un échec de modification des permissions constitue un échec de l'opération, et non une sauvegarde non sécurisée réussie.

Le fichier principal doit exister. L'absence des fichiers compagnons optionnels SQLite `-wal`/`-shm` est tolérée ; les autres erreurs d'accès sont propagées. N'utilisez pas de liens symboliques pour remplacer les fichiers privés d'exécution. Ces vérifications sont spécifiques à POSIX ; les déploiements Windows nécessitent une politique ACL équivalente réservée au propriétaire. Elles ne transforment pas un répertoire parent accessible en écriture en bac à sable contre un processus local privilégié.

## Journalisation d'audit {#audit-logging}

Le démon enregistre les événements du plan de contrôle via `AuditService`. Les champs réseau actuels sont `action`, `resourceType`, `resourceId` et `details` ; l'identité de l'acteur provient du contexte de requête. Consultez les événements depuis la page **Audit** de Console ou avec `omnitron audit`.

La création de compte, les changements de rôle et la révocation de session écrivent leurs lignes d'audit dans la même transaction PostgreSQL que la mutation. Un échec d'audit annule la transaction. Le SSH interactif exige une écriture d'audit réussie avant toute modification de confiance d'hôte ou ouverture de session ; l'enregistrement de fin de cycle de vie s'effectue au mieux (best effort). De nombreux chemins opérationnels plus anciens utilisent encore un audit au mieux afin de préserver la disponibilité. Ces garanties diffèrent et ne doivent pas être présentées comme une politique d'audit universelle à échec bloquant (fail-closed).

Les jetons, mots de passe, clés SSH, commandes et transcriptions de terminal sont exclus des nouveaux détails d'audit de compte et de terminal. La piste en base de données ne constitue pas une archive externe infalsifiable ; les déploiements exigeant cette propriété nécessitent un puits d'audit contrôlé séparément.

## Anti-modèles {#anti-patterns}

- **Vérification d'authentification dans des routes HTTP personnalisées plus faible que la surface RPC.** Appelez toujours le même prédicat d'accès (`assertAccess`, `requireRole`) depuis les deux chemins.
- **Jetons dans les URL.** Ils apparaissent dans les journaux de proxy, l'historique du navigateur et les en-têtes referer. Utilisez toujours `Authorization: Bearer`.
- **Absence de `cnf.fp` sur les opérations sensibles.** Un JWT de 15 min convient pour les API de lecture ; pour les actions destructrices, privilégiez la liaison de jeton (token-binding) afin que la rotation invalide immédiatement le jeton.
- **Contournement du RLS pour les services « internes ».** Les appelants internes portent leur propre AuthContext ; même les propres requêtes de l'application d'identité bénéficient du RLS comme défense en profondeur.
- **Clés API sans scopes.** Une clé API sans scope est un identifiant à pleins pouvoirs déguisé. Exigez toujours une liste de scopes.
- **Une seule clé pour tout.** Séparez les clés par intégration afin que la rotation et la révocation soient granulaires.
- **Journalisation des jetons.** Même au niveau debug, des JWT dans les journaux permettent à quiconque y a accès d'usurper l'identité d'utilisateurs. Journalisez `kid` + `code` en cas d'échec, jamais le jeton complet.
- **`allowAnonymous: true` sur un endpoint de mutation.** Soyez explicite ; la découverte automatique en lecture seule est acceptable, mais tout ce qui modifie l'état doit exiger une authentification.

## Voir aussi {#see-also}

- [Démon / Flux d'authentification](./daemon.md#auth-flow) — la propre authentification du démon
- [Accès Console](./access.md) — gestion des comptes et permissions effectives
- [Espace de travail SSH](./terminal.md) — terminaux épinglés et propriété
- [Référence des services](./services-reference.md) — `OmnitronAuth`, `OmnitronAccess` et méthodes de terminal
- [Bonnes pratiques / Authentification partagée](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — référence du module JWT
- [`titan-database`](../titan/modules/database.mdx) — plugin RLS
