---
id: "fr/auth/access-policy"
slug: "/fr/docs/auth/access-policy"
title: "Politique d'accès partagée"
description: "Rôles et permissions légers et portables, partagés entre émetteurs, serveurs et interfaces."
locale: "fr"
canonicalId: "auth/access-policy"
canonicalSha256: "0fe572dc00beb837"
---

# Politique d'accès partagée {#shared-access-policy}

`@omnitron-dev/access` constitue le noyau de politique implémenté et sans dépendance. Il s'exécute dans les navigateurs, les serveurs et les workers. Utilisez votre propre vocabulaire de rôles et catalogue de permissions, ou importez le préréglage optionnel de la plateforme. L'authentification, la persistance, la propriété des ressources et l'infrastructure restent des choix distincts.

Ce guide suit l'espace de travail source actuel. Pour une version du registre incluant le paquet, installez-le normalement :

```bash
pnpm add @omnitron-dev/access
```

Avant cette publication, compilez-le et empaquetez-le depuis l'espace de travail du framework, puis ajoutez l'archive résultante à votre application et commitez son fichier de verrouillage :

```bash
pnpm --filter @omnitron-dev/access build
pnpm --filter @omnitron-dev/access pack --pack-destination /tmp/access-package
# In the consuming application:
mkdir -p vendor
cp /tmp/access-package/omnitron-dev-access-0.3.1.tgz vendor/
pnpm add ./vendor/omnitron-dev-access-0.3.1.tgz
```

Pour un environnement reproductible, copiez l'archive dans le répertoire `vendor/` de l'application et utilisez une dépendance relative `file:vendor/...tgz`. L'espace de travail du framework et la version installée depuis le registre peuvent différer ; vérifiez les `exports` du paquet installé avant d'adopter un nouveau point d'entrée.

## Choisissez exactement ce dont vous avez besoin {#choose-exactly-what-you-need}

| Point d'entrée | Contenu |
| --- | --- |
| `@omnitron-dev/access` | Fabrique de rôles et primitives de permissions |
| `@omnitron-dev/access/roles` | `createRoleHierarchy`, `RoleDefinition`, `RoleHierarchy` |
| `@omnitron-dev/access/permissions` | Correspondance, vérifications compilées, assistants de catalogue et types |
| `@omnitron-dev/access/platform` | Préréglage optionnel de `user` → `superadmin` |
| `@omnitron-dev/titan-auth/access` | Façade de compatibilité pour le noyau et le préréglage de la plateforme |

Le paquet fournit des modules ESM et des déclarations avec `sideEffects: false`. Il n'importe aucun module intégré de Node, ni bibliothèque JWT, ni conteneur Titan, ni React, ni client réseau. Les imports ciblés tout comme un import nommé depuis la racine prennent en charge le tree shaking. L'importation des assistants de permissions ne construit pas la hiérarchie de la plateforme.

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

Le rang et l'héritage répondent à des questions différentes. `level` ordonne la visibilité, la modération et l'attribution. `inherits` ajoute explicitement des capacités. Un relecteur possède un rang supérieur à celui d'un auteur, mais n'hérite pas de la capacité d'écriture. Des rôles de recherche et de client de rang égal peuvent rester indépendants. L'héritage doit être acyclique ; les parents inconnus, les rangs invalides et les définitions vides échouent lors de la construction.

Les définitions sont copiées et les expansions sont précalculées. Les tableaux retournés ne peuvent pas modifier la politique. Des applications indépendantes peuvent réutiliser des noms de rôles sans configuration globale ni état partagé.

| Opération | Contrat |
| --- | --- |
| `rolePriority(role)` | Rang connu ; `-1` pour un rôle inconnu, null ou undefined |
| `effectiveLevel(roles)` | Rang reconnu le plus élevé ; `-1` s'il n'en existe aucun |
| `canSeeRole(actorRoles, targetRole)` | Cible connue de rang inférieur ou égal à celui de l'acteur |
| `canModerateRole(actorRoles, targetRole)` | Cible connue de rang strictement inférieur à celui de l'acteur |
| `visibleRolesFor(actorRoles, candidates)` | Filtre les candidats selon la visibilité |
| `assignableRolesFor(actorRoles, candidates, currentRole?)` | Candidats connus et attribuables dans la limite du rang ; exclut le rôle actuel fourni |
| `expandRoles(role)` / `expandRoleSet(roles)` | Expansion d'héritage stable et dédupliquée |
| `priorities` | Table de correspondance figée et sans prototype pour les adaptateurs tels que la génération SQL |

Les rôles inconnus ne deviennent jamais des cibles de visibilité, de modération ou d'attribution. L'expansion préserve les revendications inconnues pour les applications dotées de rôles indépendants ; préserver une chaîne ne lui confère aucune autorité. Authentifiez le principal avant d'invoquer la politique et validez les autorisations persistées par rapport à votre catalogue.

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

`PermissionDefinition<Scope>` préserve le vocabulaire de portée d'une application. `domain`, `category`, `label`, `description` et `risk` prennent en charge les interfaces d'administration ; ils ne modifient pas la correspondance. Restreignez le catalogue à la portée pertinente avant de valider une nouvelle autorisation. `*` est accepté par le validateur ; contrôlez donc séparément qui est autorisé à le déléguer.

## Sélectionner explicitement la sémantique de correspondance {#select-matching-semantics-explicitly}

| Autorisation → requise | `explicit` | `hierarchical` (par défaut) |
| --- | --- | --- |
| `documents.read` → `documents.read` | true | true |
| `documents` → `documents.read` | false | true |
| `documents.*` → `documents.read` | true | true |
| `documents.*` → `documents` | false | false |
| `documents.*` → `documents.` | true, compatibilité de transport | false |
| `document` → `documents.read` | false | false |
| `research` → `research:read` | false | false |
| `*` → toute clé | true | true |

Les points définissent la hiérarchie ; les deux-points sont des caractères littéraux. Il n'existe ni langage glob général ni expression régulière. Seuls un `*` complet et un suffixe `.*` ont une valeur de joker. Privilégiez des clés concrètes validées et non vides dans le catalogue d'une application.

`permissionGrants` compare une seule autorisation. `hasPermission` parcourt une liste pour rechercher une clé requise. `createPermissionChecker` effectue un instantané des autorisations une seule fois, utilise une recherche exacte par Set et explore les délimitations par points de la clé requise. Les vérifications répétées ne parcourent donc pas chaque autorisation. Reconstruisez le vérificateur après toute modification du principal ou des autorisations ; ne conservez pas un vérificateur global d'une requête à l'autre.

`hasAllPermissions` et `hasAnyPermission` compilent une fois par appel. Des exigences vides satisfont la condition « toutes » et échouent à la condition « au moins une ». `resolvePermissions` retourne les clés effectives reconnues dans l'ordre du catalogue. `expandWildcards` est un assistant de compatibilité : il développe les jokers tout en conservant telles quelles les autorisations concrètes, y compris celles qui ne sont pas enregistrées.

## Composer l'authentification et l'application des règles {#compose-authentication-and-enforcement}

- Avec des sessions opaques, chargez le compte et les autorisations depuis votre adaptateur de session, puis évaluez la politique pure. JWT et Titan Auth ne sont pas nécessaires.
- Avec le [préréglage de session partagée](../titan/modules/shared-session.md), passez `roleExpander: rolePolicy.expandRoleSet`. Utilisez la même définition lors de l'émission et de la vérification des jetons. Conservez l'émetteur, l'espace de noms de session et la politique de révocation dans l'adaptateur d'authentification.
- Avec la garde `@Auth` de Netron, la correspondance des permissions reste **explicite**. Ses assistants existants délèguent désormais à ce noyau sans modifier ce contrat de transport.
- Dans une interface utilisateur, utilisez le même catalogue et le même comparateur pour décider quelles actions afficher. Chaque mutation nécessite toujours une décision côté serveur par rapport à l'autorité actuelle.

Avant d'attribuer un rôle, vérifiez que l'acteur est autorisé à modérer le rôle actuel de la cible, validez le rôle demandé par rapport aux choix autorisés et appliquez les règles d'auto-modification et de locataire. Les choix d'une liste déroulante ne constituent pas à eux seuls un contrôle d'accès. Pour le filtrage SQL, rejetez les rangs cibles inconnus avant de comparer les niveaux : `-1 <= 3` seul exposerait à tort les rôles inconnus. En cas d'échec de consultation de la politique, refusez l'accès ; une liste d'exclusion vide équivaut à une autorisation sans restriction.

Les identités de service sont distinctes du rang des rôles humains. Une revendication nommée `service_role` n'authentifie pas à elle seule une machine et ne contourne pas la politique de ressources. Seule une frontière d'authentification de confiance peut établir cette identité.

## Préréglage optionnel de la plateforme et migration {#optional-platform-preset-and-migration}

Le préréglage exporte `PLATFORM_ROLES`, `PlatformRole`, `ROLE_PRIORITY`, `rolePriority`, `effectiveLevel`, `canSeeUserWithRole`, `canModerateUserWithRole`, `visibleRolesFor`, `assignableRolesFor`, `expandRoles` et `expandRoleSet`.

Ses rangs sont `user: 0`, `moderator: 1`, `security: 2`, `admin: 3`, `superadmin: 4`. Le rôle security hérite uniquement du rôle user ; admin combine modération et sécurité. L'ancienne revendication `boss` se développe en `user` pour des raisons de compatibilité, mais ne dispose ni d'un rang indépendant ni de la possibilité d'être attribuée. Les revendications inconnues traversent l'expansion sans devenir des rôles de plateforme attribuables.

Les imports `titan-auth/access` existants restent pris en charge. Toute nouvelle politique partagée entre interface utilisateur et serveur doit importer `access/permissions` et directement soit `access/roles`, soit `access/platform`. Le durcissement notable est que les rôles cibles inconnus sont refusés. Les rôles de plateforme valides existants et les motifs de permissions conservent leur comportement. Veillez à maintenir intentionnellement le mode explicite de Netron et le mode hiérarchique de l'application lors de la migration.

## Vérification et budget de compilation {#verification-and-build-budget}

Exécutez `pnpm --filter @omnitron-dev/access test` et `pnpm --filter @omnitron-dev/access check:bundle` dans l'espace de travail source. La vérification de bundle compile des modules ESM pour navigateur, rejette les modules d'exécution externes ainsi que les préréglages de rôles indésirables, et impose un budget de 8 Kio minifié par point d'entrée testé. Avec esbuild 0.28.2, la fixture du vérificateur de permissions pèse 328 octets minifiés / 242 octets gzip ; la fixture de la fabrique de rôles pèse 1 651 / 797 octets. Il s'agit de fixtures isolées, et non de tailles de bundles d'application ou de mesures de latence.

La suite de régression couvre les hiérarchies indépendantes, les cycles, les noms ressemblant à des prototypes, les rôles inconnus, les instantanés immuables et la concordance exhaustive entre la correspondance compilée et la correspondance sur une seule autorisation dans les deux modes. Les tests consommateurs doivent également couvrir la propriété des locataires, la révocation des jetons/sessions et l'application des règles en base de données.
