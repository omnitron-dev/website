---
sidebar_position: 14
id: "fr/omnitron/auth-rbac"
slug: "/fr/docs/omnitron/auth-rbac"
title: "Authentification et RBAC"
description: "Authentification, sessions, JWT, rôles RBAC, propagation du contexte RLS."
locale: "fr"
canonicalId: "omnitron/auth-rbac"
canonicalSha256: "9f4e583474f9634e"
---

# Authentification et RBAC {#auth-rbac}

:::info
Cette page couvre la surface d'authentification **orientée opérateur**
(CLI, application web, MCP, service-à-service). Pour les primitives
d'autorisation indépendantes du framework (grammaire de permissions,
dérogations par utilisateur, conditions ABAC, passerelle RLS, piste
d'audit), commencez par [Authentification et autorisation](../auth/index.md).
:::

Omnitron authentifie les opérateurs humains et les identités machine sur le plan de contrôle. [Accès à la Console](./access.md) documente le flux de gestion des comptes implémenté, partagé entre l'application web et la CLI. Les exemples concernant l'identité des utilisateurs finaux ci-dessous sont des modèles d'intégration applicative ; il ne s'agit pas de méthodes de connexion supplémentaires à la Console.

## Trois surfaces d'identité {#three-identity-surfaces}

| Surface | Source de confiance | Flux d'authentification |
| ------- | ------------------- | ----------------------- |
| CLI locale | Permission de fichier au niveau du système d'exploitation (socket Unix `0o600`) | Administrateur implicite — aucun JWT requis |
| Application web / CLI distante | JWT émis par `OmnitronAuth.signIn` | Pair authentifié par jeton ; autorité courante vérifiée à chaque invocation |
| Service-à-service (cluster, flotte, synchronisation) | Secret de signature spécifique au nœud, atteint via la connexion SSH enregistrée | JWT `service_role` à durée de vie courte sur un pair authentifié |

Les applications de votre écosystème ajoutent une **quatrième** surface — les utilisateurs
finaux qui s'authentifient auprès de l'une de vos applications. Le modèle
recommandé (utilisé par la référence de production) est le suivant :

| Votre surface | Source de confiance | Flux d'authentification |
| ------------- | ------------------- | ----------------------- |
| Appels HTTP / WS des utilisateurs finaux | JWT émis par *votre* application d'identité | Même JWT vérifié par chaque application de la distribution |

## Trois rôles RBAC {#three-rbac-roles}

| Rôle | Hérite de | Ce qu'il permet de faire |
| ---- | --------- | ------------------------ |
| `viewer` | — | Lecture seule : list / inspect / status / metrics / health / logs |
| `operator` | `viewer` | Viewer + cycle de vie : start / stop / restart / reload / scale |
| `admin` | `operator`, `viewer` | Operator + exécution arbitraire, SSH, automatisation, shutdown / reloadConfig / secrets / setMetricsEnabled |

L'ingestion de réplication et les accusés de réception de la boîte d'envoi (outbox) exigent une autorité d'administrateur ou de service. Les opérateurs peuvent inspecter les diagnostics, mais ne peuvent ni falsifier les preuves de persistance ni libérer les enregistrements en file d'attente.

Les méthodes déclarent des listes de rôles explicites via `VIEWER_ROLES`, `OPERATOR_ROLES` et `ADMIN_ROLES`. La hiérarchie partagée dans `@omnitron-dev/access/roles` prend également en charge les vérifications en direct du principal aux frontières du compte et du terminal. Les rôles inconnus ne reçoivent aucune attribution implicite.

La validation des jetons humains sur le nœud maître lit le rôle courant du compte depuis PostgreSQL. Une ancienne revendication de rôle dans un JWT ne peut pas conserver un rôle rétrogradé. `OmnitronAccess.describe()` dérive le catalogue de l'interface utilisateur à partir des décorateurs des services en cours d'exécution et des règles d'autorisation Titan. Voir [comportement de révocation](./access.md#change-roles-and-revoke-sessions).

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

→ Voir [Surface Daemon / RPC](./daemon.md#rpc-surface--omnitrondaemon-service)
pour la carte complète des rôles méthode par méthode.

## JWT partagé entre applications en distribution {#shared-jwt-across-fan-out-apps}

Un propriétaire d'identité unique émet les jetons utilisateur ; chaque backend vérifie leur signature
et demande au propriétaire la session et les attributions courantes. La validité de la signature seule
n'établit pas l'autorité courante. Gardez les identifiants humains et de service sous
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

Utilisez le [préréglage de session partagée](../titan/modules/shared-session.md) fourni
et fournissez un adaptateur `sessionAuthority(sessionId, userId)` géré par l'application.
Le propriétaire lit directement sa base de données ; les autres backends appellent le service protégé
`SessionAuthority`. Partagez le câblage d'amorçage dans un seul paquet du workspace,
tout en conservant les définitions de politiques dans la couche Access compatible navigateur.

Le mode de compatibilité du registre prend en charge `sessionRedis` et `sessionLookup`, mais
ne restaure jamais les entrées du cache automatiquement. La restauration du cache et la révocation
doivent partager un protocole de sérialisation. Un succès dans Redis ne prouve pas qu'une révocation
ou une modification de permission plus récente en base de données a été propagée.

## Autorité applicative sans moteurs de politiques dupliqués {#application-authority-without-duplicate-policy-engines}

Gardez trois responsabilités séparées :

- **Access** évalue les clés de permission, la hiérarchie des rôles système et les politiques de session.
- **Titan / Titan Auth** valident les identifiants, résolvent l'autorité courante, isolent
  le contexte d'invocation et appliquent l'admission par transport et par méthode.
- **L'application** possède ses enregistrements de compte, d'attribution et de ressource. Son
  adaptateur canonique lit un instantané cohérent de la base de données et utilise les prédicats
  partagés ; les contrôles CLI et navigateur consomment cette autorité.

Un rôle de permission applicatif réutilisable doit référencer une définition, et non copier
ses attributions dans chaque compte. Gardez le rang système séparé de ces définitions :
renommer un rôle personnalisé ne doit pas créer d'identité de service ni de niveau administratif.
Faites l'union des attributions applicables, mais exigez **toutes** les politiques de session applicables. Les définitions
attribuées manquantes doivent refuser l'accès plutôt que de supprimer silencieusement les restrictions.

Sérialisez les modifications d'attribution sensibles avec l'acteur courant, la cible et les définitions
de rôles. Vérifiez le plafond de délégation et validez l'enregistrement d'audit dans la
même [transaction de base de données Titan](../titan/modules/database.mdx). Un formulaire doit
transporter la version ou les attributions qu'il a modifiées, afin que les modifications concurrentes renvoient un
conflit plutôt que d'écraser le travail d'un autre administrateur.

La rotation des jetons de rafraîchissement, la prolongation de session et l'émission des jetons d'accès appartiennent également
à une même transaction. Un échec de signature ou du magasin d'autorité doit préserver le
jeton de rafraîchissement présenté. Les dépôts rejoignent le contexte transactionnel de Titan,
qui délègue le comportement de transaction et de point de sauvegarde à Kysera ; ils ne doivent pas démarrer une
transaction indépendante au sein de l'opération. Mettez à jour les caches de compatibilité après
validation (commit), et gardez-les en dehors des décisions d'autorisation.

Il s'agit d'exigences d'intégration applicative. Le préréglage de session partagée ne
crée pas le schéma d'attribution de rôles, le magasin de jetons de rafraîchissement ni l'éditeur d'une application.

## Activer une mise à jour d'autorisation {#activate-an-authorization-update}

Traitez le contrôleur, le propriétaire d'exécution résident et les environnements d'exécution applicatifs comme des
artefacts distincts. Un transfert (handoff) backend réussi met à jour le contrôleur ; il ne
remplace pas le code déjà chargé par le propriétaire ni par une application. Inspectez chaque
artefact avant de déclarer un déploiement de sécurité terminé. Le redémarrage du propriétaire
nécessite une fenêtre de maintenance applicative ; ne déduisez pas une mise à niveau sans interruption du propriétaire
à partir de `handoffSupported`.

Pour une autorité de session partagée, appliquez d'abord les modifications de schéma additives compatibles,
puis mettez à jour l'autorité, ses consommateurs et l'interface de gestion des comptes. Configurez
explicitement le point de terminaison de l'autorité. Donnez aux clients Netron simultanés des identités
de routage uniques ; une étiquette de diagnostic partagée n'est pas une identité. Avant de démarrer
un artefact, vérifiez que son adaptateur d'amorçage et l'application résolvent le même
runtime Titan.

Comparez `omnitron access show --json` avec **Access** dans la Console, mais tenez compte de
leurs identités : le socket local réservé au propriétaire accorde une autorité administrative
locale, tandis que le navigateur possède le rôle du compte connecté. Vérifiez un `viewer`
et un `operator` via le véritable transport de jetons, y compris des appels directs à des
méthodes refusées. Masquer un élément de navigation seul ne constitue pas une vérification de permission. Changez
le rôle du compte de test pendant qu'il est connecté et vérifiez la révocation de session ; supprimez
le compte temporaire et ses sessions après la vérification.

Conservez les colonnes additives lors d'un retour arrière du code. Une fois que de nouvelles attributions de permissions ou
restrictions de session sont utilisées, un artefact plus ancien qui les ignore n'est pas une cible
de retour arrière sûre, même s'il peut lire le schéma. Vérifiez à la fois la compatibilité des données et
la sémantique d'autorisation avant de le restaurer.

## Cache de jetons {#token-cache}

Le préréglage de session partagée et le démon Omnitron désactivent la mise en cache des résultats
d'authentification. La vérification de signature peut être mise en cache indépendamment. Netron revalide les
pairs persistants authentifiés par jeton avant chaque invocation, de sorte qu'un changement de rôle en direct
atteint la barrière de méthode sans reconnexion. L'expiration borne également les résultats mis en cache
lorsqu'une autre application active explicitement la mise en cache.

Les échecs du magasin d'autorité restent des erreurs 503. Ils ne permettent pas d'autorisation périmée.
Les opérations en cours conservent le contexte avec lequel elles ont été admises ; les mutations critiques
doivent en outre utiliser des vérifications de propriété et d'autorité au niveau transactionnel.

## Liaison de jeton via `cnf.fp` {#token-binding-via-cnffp}

L'authentification JWT standard présente une faiblesse : un jeton à durée de vie courte volé
fonctionne jusqu'à son expiration. **`cnf.fp` lie le JWT à une chaîne de
rafraîchissement** — si la chaîne effectue une rotation ou est révoquée, le JWT devient
invalide immédiatement, même avant son expiration.

Comment cela fonctionne :

1. L'application d'identité émet un jeton de rafraîchissement et enregistre son identifiant `rtid`.
2. Lors de l'émission du JWT d'accès, elle inscrit
   `cnf.fp = HMAC(secret, rtid)` dans les revendications du JWT.
3. Chaque backend, après avoir vérifié la signature et la session, effectue également :
   a. La recherche de l'identifiant de jeton de rafraîchissement **actuellement actif** pour la session
      à partir de l'instantané canonique d'autorité.
   b. Le calcul de `HMAC(secret, currentRtid)`.
   c. Si `cnf.fp` ne correspond pas → rejet avec une erreur 401.

Résultat : si la chaîne de rafraîchissement effectue une rotation (utilisateur connecté ailleurs)
ou est révoquée (utilisateur ayant changé son mot de passe), le JWT cesse immédiatement de
fonctionner sans attendre `exp`.

```typescript
createJwtAuthManager({
  // ...
  cnfHmacSecret: process.env.JWT_SECRET,  // typically the same JWT signing key
});
```

Le secret HMAC est par convention identique à la clé de signature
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

Les jetons de rafraîchissement sont **à usage unique** — utiliser `rtid_N` l'invalide
et produit `rtid_N+1`. La réutilisation d'un ancien jeton de rafraîchissement constitue un
signal fort de vol de jeton.

## Vérification JWT multi-clés (rotation sans interruption) {#multi-key-jwt-verification-rotation-without-downtime}

```typescript
JwtModule.forRoot({
  algorithm: 'HS256',
  jwtSecret: 'current-key',                  // legacy / fallback
  verificationKeys: {
    'k2025-01': 'older-key-still-valid',
    'k2025-04': 'current-key',
    'k2025-07': 'next-key',
  },
});
```

Lors de l'émission, définissez `kid: 'k2025-04'` dans l'en-tête JWT. Les vérificateurs
sélectionnent la clé correspondante via `kid`. Effectuez la rotation ainsi :

1. Ajoutez la nouvelle clé sous un nouveau `kid`.
2. Commencez à signer avec le nouveau `kid` (partout — déploiement coordonné).
3. Attendez que tous les jetons de l'ancienne clé expirent (`exp`).
4. Supprimez l'ancienne clé de `verificationKeys`.

Aucune interruption de service, aucune déconnexion forcée.

## Propagation du contexte RLS {#rls-context-propagation}

Le gestionnaire d'authentification Netron renseigne `authContext` dans les métadonnées
d'invocation ; le **wrapper d'invocation** mappe cela vers une portée RLS kysera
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

Une invocation authentifiée installe son contexte RLS pour la durée de l'appel. Les dépôts configurés avec le plugin RLS Kysera lisent ce contexte. Ce wrapper transmet les appels dépourvus de contexte d'authentification aux méthodes publiques et aux politiques de base de données de l'application.

:::note{title="Un seul wrapper, deux endroits où il s'applique"}
`transport/http/server.ts` l'applique par requête. Chaque transport par
socket — WebSocket, TCP, Unix — distribue via
`remote-peer.ts`, qui l'applique par invocation sur la branche `CALL`
et construit une table de métadonnées de même forme, afin qu'un wrapper
écrit pour HTTP fonctionne sans modification.

Jusqu'à récemment, seule la moitié HTTP existait, et un appel arrivant
via WebSocket s'exécutait **sans contexte RLS**. Cela échouait de manière fermée
plutôt qu'ouverte — kysera donne à `SELECT` un prédicat impossible
et ne laisse `UPDATE` / `DELETE` toucher aucune ligne — si bien que cela se manifestait comme une
page temps réel simplement vide, ce qui explique pourquoi cela a duré : la
mauvaise réponse ressemblait à une absence de données plutôt qu'à une erreur.
:::

## Modèles de hiérarchie de rôles pour le RBAC des utilisateurs finaux {#role-hierarchy-patterns-for-end-user-rbac}

Pour le système de rôles propre à votre application (distinct des
rôles d'opérateur ci-dessus), déclarez une hiérarchie et laissez les fonctions
de la bibliothèque gérer la précédence :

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

Hiérarchie centralisée = aucune vérification ad hoc par fonctionnalité. La visibilité par
niveaux (résultats de recherche, vues de profil) et la modération par niveaux
(qui peut bannir qui) se composent à partir de ces primitives.

## Points de terminaison anonymes et de service à service {#anonymous-and-service-to-service-endpoints}

Trois formes d'authentification par méthode :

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

Le chemin du maître vers le nœud est implémenté dans `cluster/mesh-link.ts` et `cluster/slave-connector.ts`. Il utilise la connexion SSH enregistrée du nœud pour obtenir son secret de signature, émet un JWT HS256 avec l'émetteur `omnitron` et le rôle `service_role` (durée de vie par défaut de cinq minutes), puis authentifie le pair persistant. Chaque RPC doit explicitement autoriser cette identité. `CONTROL_PLANE_ROLES` et `CONTROL_PLANE_READ_ROLES` rendent cette distinction réutilisable.

L'identité machine se situe en dehors de la hiérarchie des rôles humains. Elle ne confère ni l'administration de comptes ni l'accès SSH interactif. Ne créez pas de compte humain avec `service_role`, ne réutilisez pas une session Console comme justificatif d'identité machine et ne déduisez pas un accès machine à partir du rang d'un rôle.

## Modèle de clé API (pour les intégrations sans interface) {#api-key-pattern-for-headless-integrations}

Pour les agents de CI, les intégrations partenaires ou les clients scriptés qui ne doivent pas passer par une connexion interactive :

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

Les clés API embarquent leur propre liste de portées — plus restreinte que les rôles JWT — si bien qu'une clé compromise n'ouvre que les accès que vous lui avez accordés.

## Second facteur TOTP / WebAuthn {#totp--webauthn-second-factor}

Pour les utilisateurs humains (en particulier les administrateurs), exigez un second facteur lors de la connexion :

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

WebAuthn et les clés d'accès (passkeys) offrent une sécurité supérieure, avec une structure de flux identique.

Console ne dispose actuellement d'aucun flux d'enrôlement ou de vérification MFA. Les champs stockés `totpEnabled` / `pgpEnabled` n'en implémentent aucun. `requiresMfa` n'est pas une option RPC Titan appliquée. Un futur contrôle par second facteur devra vérifier la preuve côté serveur, la lier à la session en cours et l'appliquer dans le chemin d'autorisation partagé avant qu'une interface utilisateur puisse le proposer.

## Récupérer un compte appairé en tant que propriétaire de l'installation {#installation-owner-recovery}

*Protocole v1 (Omnitron 0.4.17+).* Un propriétaire d'installation préalablement enrôlé peut remplacer le mot de passe d'un compte appairé dans une application participante après avoir perdu l'accès à celle-ci. Contrairement aux changements de mot de passe ordinaires, un rôle de démon ou un socket Unix local ne suffit pas à établir cette identité.

### Mise en service d'une installation {#commissioning-owner-recovery}

1. **Créer la clé d'accès (passkey) du propriétaire :** ouvrez `/auth/owner-recovery/enroll` sur l'origine HTTPS de Console pour créer une clé d'accès ES256 avec vérification de l'utilisateur et exportez `id`, `publicKey` (SPKI PEM) et `userHandle`. Conservez la clé de mise en service Ed25519 hors ligne sur l'hôte de provisionnement.
2. **Signer le manifeste hors ligne :** définissez des identifiants immuables d'installation, de propriétaire et de sujet, des générations positives, les origines HTTPS exactes, les clés publiques du contrôleur et du destinataire, le descripteur de clé d'accès exporté et `enrollmentTokenHash` (empreinte SHA-256 en minuscules d'un jeton d'enrôlement aléatoire de 32 octets en base64url remis en privé au propriétaire) :

   ```bash
   omnitron access sign-owner-recovery manifest.json \
     --key-file offline-key.pem \
     --output signed-manifest.json
   ```

3. **Provisionner deux stockages indépendants :** créez deux fichiers ordinaires vides en `0600` appartenant au démon (`databasePath` et `continuityPath`) dans des répertoires `0700` distincts, dotés de politiques de sauvegarde et de restauration indépendantes. SQLite utilise un super-journal de retour arrière couvrant les deux fichiers afin de détecter toute restauration d'instantané sur un seul des stockages.
4. **Configurer le contrôleur :** écrivez un fichier JSON d'autorité en `0600` appartenant au démon contenant `commissioningPublicKey`, `signingPrivateKey` (PKCS#8 PEM), `databasePath`, `continuityPath` et `commission` (le manifeste signé), puis définissez `ownerRecovery.authorityFile` dans le fichier `~/.omnitron/config.json` du maître. Les esclaves n'exposent jamais le service d'autorité.
5. **Appairer tant que la session est active :** le propriétaire lance l'appairage depuis sa session applicative active, soumet le jeton d'enrôlement dans Console et vérifie la clé d'accès. `OmnitronOwnerRecovery.enroll` renvoie une seule fois **8 codes de récupération hors ligne à usage unique de 128 bits** — conservez-les séparément de l'authentificateur. L'autorité limite les examens en attente à `64` et restreint les tentatives de code hors ligne à `8` par tranche de 5 minutes.

### Protocole de récupération à l'exécution en cinq étapes {#owner-recovery-runtime-protocol}

1. **Démarrage :** le backend de l'application appelle `OmnitronOwnerRecovery@1.0.0.begin` via Netron authentifié, en liant un condensat d'intention et un délai limite de 5 minutes à une session navigateur privée temporaire.
2. **Approbation :** sur l'origine HTTPS enrôlée du contrôleur (`/auth/owner-recovery`), le propriétaire vérifie l'assertion WebAuthn et soumet un code hors ligne à `approve`, ce qui consomme atomiquement le code et acquiert le verrou sur le sujet.
3. **Retour :** le contrôleur délivre une continuation éphémère à usage unique uniquement au navigateur ayant fourni la preuve, lequel renvoie une requête vers le rappel HTTPS enregistré de l'application avec la vérification de session du même navigateur.
4. **Réclamation et application :** le propriétaire saisit le nouveau mot de passe sur l'origine de l'application ; l'application appelle `claim` pour obtenir une autorisation cloisonnée par domaine et exécute `ApplicationOwnerRecovery@1.replaceOwnPassword`, mettant à jour le vérificateur de mot de passe, faisant avancer l'époque de révocation des sessions et écrivant un reçu signé en une seule transaction.
5. **Acquittement / réconciliation :** l'application remet le reçu signé à `OmnitronOwnerRecovery.acknowledge`. En cas de perte de réponse après `claim`, `OmnitronOwnerRecovery.status` et `cancel` renvoient des autorisations signées `receipt-query` / `fence` que l'application exécute auprès de son propre service `ApplicationOwnerRecovery@1` (`cancel` ne ferme que les opérations non réclamées ; une nouvelle tentative ne peut pas réémettre d'autorité à partir du seul identifiant d'opération).

[Intégration applicative](../titan/modules/auth.mdx#owner-recovery-protocol) · [Protocole de mise en service et de récupération](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/OWNER-ACCESS-RECOVERY.md)

## Authentification dans les WebSockets {#auth-in-websockets}

L'authentification WebSocket (WS) est vérifiée uniquement lors de la **requête de mise à niveau (upgrade)** :

```typescript
ws.on('upgrade', async (req) => {
  const token = extractBearer(req) ?? extractCookieToken(req);
  if (!token) return ws.reject(401);
  const authCtx = await authManager.verify(token);
  ws.context = authCtx;
});
```

Après la mise à niveau, Netron conserve le justificatif d'identité en privé et revalide son autorité avant chaque invocation. Les rôles modifiés parviennent jusqu'au contrôle de méthode ; les justificatifs révoqués ou expirés sont refusés. Les justificatifs d'authentification ne sont jamais exposés dans le contexte sérialisé.

Pour la rotation des jetons pendant qu'un socket est ouvert : le client reçoit une notification `token.expiring-soon`, rafraîchit le jeton via HTTP et reconnecte le WebSocket. L'application peut également utiliser une tâche d'authentification explicitement activée ; les applications reposant uniquement sur des cookies HTTP doivent conserver leur flux de rafraîchissement existant.

## Stockage d'exécution privé {#private-runtime-storage}

Sur les systèmes POSIX, les répertoires d'exécution sont verrouillés en `0700` et les fichiers d'état, de sauvegarde et de journal en `0600`. Le verrouillage ouvre la cible sans suivre un lien symbolique terminal, vérifie son type et son propriétaire, modifie les permissions sur ce fichier ouvert et contrôle le résultat. Les fichiers partagés par lien matériel et les propriétaires incompatibles sont refusés. Un échec de modification des permissions constitue un échec d'opération, et non une sauvegarde réussie non sécurisée.

Le fichier principal doit exister. L'absence des fichiers compagnons SQLite optionnels `-wal`/`-shm` est tolérée ; les autres erreurs d'accès sont propagées. N'utilisez pas de liens symboliques comme substituts aux fichiers d'exécution privés. Ces vérifications sont spécifiques à POSIX ; les déploiements Windows nécessitent une politique ACL équivalente réservée au propriétaire. Elles ne transforment pas un répertoire parent accessible en écriture en bac à sable contre un processus local privilégié.

## Journalisation d'audit {#audit-logging}

Le démon enregistre les événements du plan de contrôle via `AuditService`. Les champs transportés actuels sont `action`, `resourceType`, `resourceId` et `details` ; l'identité de l'acteur provient du contexte de la requête. Consultez les événements via la page **Audit** de Console ou la commande `omnitron audit`.

La création de compte, les changements de rôle et la révocation de session écrivent leurs lignes d'audit dans la même transaction PostgreSQL que la mutation. Un échec d'audit entraîne leur annulation. Le SSH interactif exige une écriture d'audit réussie avant toute modification de confiance d'hôte ou ouverture de session ; la journalisation de fin de cycle de vie se fait au mieux. De nombreux chemins opérationnels plus anciens utilisent encore un audit au mieux afin de préserver la disponibilité. Ces garanties diffèrent et ne doivent pas être présentées comme une politique universelle d'audit à échec bloquant (fail-closed).

Les jetons, mots de passe, clés SSH, commandes et transcriptions de terminal sont exclus des nouveaux détails d'audit de compte et de terminal. La piste en base de données ne constitue pas une archive externe infalsifiable ; les déploiements exigeant cette propriété nécessitent un collecteur d'audit contrôlé séparément.

## Anti-patrons {#anti-patterns}

- **Vérification d'authentification plus faible dans des routes HTTP personnalisées que sur la surface RPC.** Appelez toujours le même prédicat d'accès (`assertAccess`, `requireRole`) depuis les deux chemins.
- **Jetons dans les URL.** Ils apparaissent dans les journaux de proxy, l'historique du navigateur et les en-têtes referer. Utilisez toujours `Authorization: Bearer`.
- **Absence de `cnf.fp` sur les opérations sensibles.** Un JWT de 15 minutes convient aux API de lecture ; pour les actions destructrices, privilégiez la liaison de jeton (token-binding) afin que la rotation invalide immédiatement le jeton.
- **Contournement de la RLS pour les services « internes ».** Les appelants internes transportent leur propre AuthContext ; même les propres requêtes de l'application d'identité bénéficient de la RLS comme défense en profondeur.
- **Clés API sans portées.** Une clé API dépourvue de portées est un justificatif à pleins pouvoirs déguisé. Exigez toujours une liste de portées.
- **Une seule clé pour tout.** Séparez les clés par intégration afin que la rotation et la révocation restent granulaires.
- **Journalisation des jetons.** Même au niveau debug, des JWT dans les journaux permettent à quiconque y a accès d'usurper l'identité des utilisateurs. En cas d'échec, journalisez `kid` + `code`, jamais le jeton complet.
- **`allowAnonymous: true` sur un point de terminaison mutant.** Soyez explicite ; l'auto-découverte en lecture seule est acceptable, mais tout ce qui modifie l'état doit exiger une authentification.

## Voir aussi {#see-also}

- [Démon / Flux d'authentification](./daemon.md#auth-flow) — l'authentification propre au démon
- [Accès Console](./access.md) — gestion des comptes et permissions effectives
- [Espace de travail SSH](./terminal.md) — terminaux épinglés et propriété
- [Référence des services](./services-reference.md) — `OmnitronAuth`, `OmnitronAccess` et méthodes de terminal
- [Bonnes pratiques / Authentification partagée](./best-practices.md#shared-authentication-across-apps)
- [`titan-auth`](../titan/modules/auth.mdx) — référence du module JWT
- [`titan-database`](../titan/modules/database.mdx) — plugin RLS
