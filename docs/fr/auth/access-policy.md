---
id: "fr/auth/access-policy"
slug: "/fr/docs/auth/access-policy"
title: "Politique d'accès partagée"
description: "Des rôles et des permissions légers et portables, partagés entre les émetteurs, les serveurs et les interfaces."
locale: "fr"
canonicalId: "auth/access-policy"
canonicalSha256: "d0a2dde153e8d4b2"
---

# Politique d'accès partagée {#shared-access-policy}

`@omnitron-dev/access` est le cœur de politique implémenté et sans dépendances. Il
s'exécute dans les navigateurs, les serveurs et les workers. Utilisez votre propre
vocabulaire de rôles et votre catalogue de permissions, ou importez le préréglage
de plateforme optionnel. L'authentification, la persistance, la propriété des
ressources et l'infrastructure restent des choix distincts.

Installez-le depuis le [registre de paquets Omnitron](../getting-started/package-registry.md) :

```bash
pnpm add @omnitron-dev/access
```

## Choisissez exactement ce dont vous avez besoin {#choose-exactly-what-you-need}

| Point d'entrée | Contenu |
| --- | --- |
| `@omnitron-dev/access` | Fabrique de rôles et primitives de permission |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`, `RoleDefinition`, `RoleHierarchy` |
| `@omnitron-dev/access/permissions` | Correspondance, vérifications compilées, assistants de catalogue et types |
| `@omnitron-dev/access/platform` | Préréglage optionnel `user` → `superadmin` |
| `@omnitron-dev/access/session-policy` | `evaluateSessionPolicy`, `SessionPolicy`, `SessionFacts`, `SessionPolicyDecision` |
| `@omnitron-dev/titan-auth/access` | Façade de compatibilité pour le cœur et le préréglage de plateforme |

Le paquet fournit de l'ESM et des déclarations avec `sideEffects: false`. Il
n'importe aucun module natif Node, aucune bibliothèque JWT, aucun conteneur Titan,
ni React ni client réseau. Les imports ciblés et un import nommé depuis la racine
prennent tous deux en charge le tree shaking. L'import des assistants de
permission ne construit pas la hiérarchie de la plateforme.

## Définir une politique de rôles {#define-a-role-policy}

```ts
import { createRoleHierarchy } from '@omnitron-dev/access/roles';

export const rolePolicy = createRoleHierarchy({
  reader: { level: 0 },
  author: { level: 10, inherits: ['reader'] },
  reviewer: { level: 20, inherits: ['reader'] },
  editor: { level: 30, inherits: ['author', 'reviewer'] },
  owner: { level: 40, inherits: ['editor'], assignable: false },
});

rolePolicy.expandRoles('reviewer'); // ['reader', 'reviewer']
rolePolicy.canSeeRole(['editor'], 'editor'); // true: visible peers
rolePolicy.canModerateRole(['editor'], 'editor'); // false: strictly higher rank required
rolePolicy.assignableRolesFor(['owner'], ['reader', 'editor', 'owner']);
// ['reader', 'editor']; nonassignable roles stay out of selection lists
```

Le rang et l'héritage répondent à des questions différentes. `level` ordonne la
visibilité, la modération et l'attribution. `inherits` ajoute explicitement des
capacités. Un relecteur a un rang plus élevé qu'un auteur, mais n'hérite pas de
la capacité de rédaction. Les rôles de recherche et de client de rang égal
peuvent rester indépendants. L'héritage doit être acyclique ; les parents
inconnus, les rangs invalides et les définitions vides échouent lors de la
construction.

Les définitions sont copiées et les expansions sont précalculées. Les tableaux
retournés ne peuvent pas modifier la politique. Des applications indépendantes
peuvent réutiliser des noms de rôles sans configuration globale ni état partagé.

| Opération | Contrat |
| --- | --- |
| `rolePriority(role)` | Rang connu ; `-1` si inconnu, null ou undefined |
| `effectiveLevel(roles)` | Rang reconnu le plus élevé ; `-1` lorsqu'aucun n'existe |
| `canSeeRole(actorRoles, targetRole)` | Cible connue de rang inférieur ou égal à celui de l'acteur |
| `canModerateRole(actorRoles, targetRole)` | Cible connue de rang strictement inférieur à celui de l'acteur |
| `visibleRolesFor(actorRoles, candidates)` | Filtre les candidats selon la visibilité |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | Candidats connus et attribuables dans la limite du rang ; exclut le rôle actuel fourni |
| `expandRoles(role)` / `expandRoleSet(roles)` | Expansion d'héritage stable et dédupliquée |
| `priorities` | Table de correspondance figée et sans prototype pour les adaptateurs tels que la génération SQL |

Les rôles inconnus ne deviennent jamais des cibles de visibilité, de modération
ou d'attribution. L'expansion préserve les revendications inconnues pour les
applications ayant des rôles indépendants ; préserver une chaîne n'établit pas
son autorité. Authentifiez le principal avant d'invoquer la politique et validez
les droits persistés par rapport à votre catalogue.

## Partager un catalogue de permissions {#share-a-permission-catalog}

```ts
import {
  definePermission, isValidPermissionKey, createPermissionChecker, resolvePermissions,
} from '@omnitron-dev/access/permissions';

export const catalog = [
  definePermission('workspace.documents.read', 'workspace', 'documents', 'content',
    'Read documents', 'Read documents in the current workspace'),
  definePermission('workspace.documents.edit', 'workspace', 'documents', 'content',
    'Edit documents', 'Change documents in the current workspace', 'high'),
];

isValidPermissionKey('workspace.documents.*', catalog); // true
const allows = createPermissionChecker(['workspace.documents.*'], 'explicit');
allows('workspace.documents.edit'); // true
resolvePermissions(['workspace.documents.*'], catalog, 'explicit');
// ['workspace.documents.read', 'workspace.documents.edit']
```

`PermissionDefinition<Scope>` préserve le vocabulaire de portée d'une
application. `domain`, `category`, `label`, `description` et `risk` servent aux
interfaces d'administration ; ils ne modifient pas la correspondance. Restreignez
le catalogue à la portée pertinente avant de valider un nouveau droit. `*` est
accepté par le validateur, contrôlez donc séparément qui peut le déléguer.

## Choisir explicitement la sémantique de correspondance {#select-matching-semantics-explicitly}

| Droit accordé → requis | `explicit` | `hierarchical` (par défaut) |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true, compatibilité de transport | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → toute clé | true | true |

Les points définissent la hiérarchie ; les deux-points sont des caractères
littéraux. Il n'y a pas de langage général de glob ou d'expressions régulières.
Seuls un `*` complet et un suffixe `.*` ont une signification de joker.
Privilégiez des clés concrètes validées et non vides dans le catalogue d'une
application.

`permissionGrants` compare un seul droit. `hasPermission` parcourt une liste à
la recherche d'une clé requise. `createPermissionChecker` capture un instantané
des droits une seule fois, utilise une recherche exacte par Set et sonde les
frontières de points de la clé requise. Les vérifications répétées ne parcourent
donc pas tous les droits. Reconstruisez le vérificateur après avoir modifié le
principal ou les droits ; ne conservez pas de vérificateur global entre les
requêtes.

`hasAllPermissions` et `hasAnyPermission` compilent une seule fois par appel. Des
exigences vides satisfont la condition « toutes » (all-of) et échouent pour
« au moins une » (any-of). `resolvePermissions` retourne les clés effectives
reconnues dans l'ordre du catalogue. `expandWildcards` est un assistant de
compatibilité : il développe les jokers mais conserve tels quels les droits
concrets, y compris ceux qui ne sont pas enregistrés.

## Composer l'authentification et l'application des règles {#compose-authentication-and-enforcement}

- Avec des sessions opaques, chargez le compte et les droits depuis votre
  adaptateur de session, puis évaluez la politique pure. JWT et Titan Auth sont
  inutiles.
- Avec le [préréglage shared-session](../titan/modules/shared-session.md), passez
  `roleExpander: rolePolicy.expandRoleSet`. Utilisez la même définition lors de
  l'émission et de la vérification des jetons. Conservez l'émetteur, l'espace de
  noms de session et la politique de révocation dans l'adaptateur
  d'authentification.
- Avec le garde `@Auth` de Netron, la correspondance des permissions reste
  **explicite**. Ses assistants existants délèguent désormais à ce cœur sans
  modifier ce contrat de transport.
- Dans une interface utilisateur, utilisez le même catalogue et le même
  comparateur pour décider quelles actions afficher. Chaque mutation nécessite
  toujours une décision côté serveur fondée sur l'autorité actuelle.

Avant d'attribuer un rôle, vérifiez que l'acteur peut modérer le rôle actuel de
la cible, validez le rôle demandé par rapport aux choix autorisés et appliquez
les règles d'auto-modification et de locataire (tenant). Les choix d'une liste
déroulante ne constituent pas à eux seuls un contrôle d'accès. Pour le filtrage
SQL, rejetez les rangs cibles inconnus avant de comparer les niveaux :
`-1 <= 3` seul exposerait à tort des rôles inconnus. En cas d'échec de recherche
de politique, refusez l'accès ; une liste d'exclusion vide équivaut à un droit
sans restriction.

Les identités de service sont distinctes du rang des rôles humains. Une
revendication nommée `service_role` n'authentifie pas à elle seule une machine et
ne contourne pas la politique de ressources. Seule une frontière
d'authentification de confiance peut établir cette identité.

## Évaluer les contraintes de politique de session {#evaluate-session-policy}

Utilisez `@omnitron-dev/access/session-policy` pour appliquer des contraintes
indépendantes du transport et du stockage sur une session déjà authentifiée :

```typescript
import {
  evaluateSessionPolicy,
  type SessionPolicy,
  type SessionFacts,
} from '@omnitron-dev/access/session-policy';

const policy: SessionPolicy = {
  requireMfa: true,
  maxSessionDuration: 480, // absolute age in minutes; token refresh does not reset it
  timeWindows: [
    { days: [1, 2, 3, 4, 5], startHour: 8, endHour: 20, timezone: 'UTC' },
  ],
};

const facts: SessionFacts = {
  hasMfa: true,
  createdAt: Date.now() - 60_000,
};

const decision = evaluateSessionPolicy(policy, facts);
// { allowed: true } or { allowed: false, reason: 'invalid_policy' | 'mfa_required' | 'session_expired' | 'outside_time_window' }
```

`evaluateSessionPolicy` échoue par défaut (fail closed) sur les clés inconnues,
les durées invalides, les plages horaires mal formées (jusqu'à 64 plages, noms
de fuseaux horaires IANA valides) ou les horodatages `createdAt` futurs. Les
plages nocturnes (`startHour > endHour`) s'étendent de `startHour` chaque jour
listé jusqu'à `endHour` le jour suivant dans le fuseau horaire de cette plage.
Passer `null` autorise explicitement la session sans contraintes
supplémentaires.

## Préréglage de plateforme optionnel et migration {#optional-platform-preset-and-migration}

Le préréglage exporte `PLATFORM_ROLES`, `PlatformRole`, `ROLE_PRIORITY`,
`rolePriority`, `effectiveLevel`, `canSeeUserWithRole`,
`canModerateUserWithRole`, `visibleRolesFor`, `assignableRolesFor`,
`expandRoles` et `expandRoleSet`.

Ses rangs sont `user: 0`, `moderator: 1`, `security: 2`, `admin: 3`,
`superadmin: 4`. Le rôle security hérite uniquement de user ; admin combine la
modération et la sécurité. La revendication obsolète `boss` s'étend vers `user`
pour des raisons de compatibilité, mais ne dispose d'aucun rang indépendant ni
de capacité d'attribution. Les revendications inconnues traversent l'expansion
sans devenir des rôles de plateforme attribuables.

Les imports `titan-auth/access` existants restent pris en charge. Les nouvelles
politiques partagées entre interface utilisateur et serveur doivent importer
directement `access/permissions` et soit `access/roles`, soit `access/platform`.
Le durcissement notable est que les rôles cibles inconnus sont refusés. Les
rôles de plateforme valides et les motifs de permission existants conservent leur
comportement. Maintenez délibérément le mode explicite de Netron et le mode
hiérarchique de l'application lors de la migration.

## Vérification et budget de build {#verification-and-build-budget}

Exécutez `pnpm --filter @omnitron-dev/access test` et
`pnpm --filter @omnitron-dev/access check:bundle` dans l'espace de travail
source. La vérification de bundle compile l'ESM navigateur, rejette les modules
d'exécution externes ainsi que les préréglages de rôles indésirables, et impose
un budget de 8 Kio minifiés par entrée testée. Avec esbuild 0.28.2, la fixture
du vérificateur de permissions pèse 328 octets minifiés / 242 octets en gzip ;
la fixture de la fabrique de rôles pèse 1 651 / 797 octets. Il s'agit de
fixtures isolées, et non de tailles de bundle d'application ni de mesures de
latence.

La suite de régression couvre les hiérarchies indépendantes, les cycles, les
noms en forme de prototype, les rôles inconnus, les instantanés immuables et la
concordance exhaustive entre la correspondance compilée et la correspondance sur
un droit unique dans les deux modes. Les tests consommateurs doivent également
couvrir la propriété par locataire (tenant), la révocation des jetons/sessions et
l'application côté base de données.
