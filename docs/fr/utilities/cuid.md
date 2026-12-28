---
sidebar_position: 3
id: "fr/utilities/cuid"
slug: "/fr/docs/utilities/cuid"
title: "Identifiants uniques cuid"
description: "Identifiants uniques résistants aux collisions et compatibles avec les URL pour les systèmes distribués."
locale: "fr"
canonicalId: "utilities/cuid"
canonicalSha256: "25cf93fce29bdeb8"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Générateur d'identifiants uniques rapide et résistant aux collisions. Compatibles avec les URL, opaques et non triés, ces identifiants conviennent aux systèmes distribués nécessitant une génération sans coordination.

Vérifié par rapport à `packages/cuid/src/`.

## API {#api}

```typescript
import { cuid, isCuid, createOptimizedCuid } from '@omnitron-dev/cuid';

const id = cuid();             // e.g. 'k3j7v0a8z4m1qp9x'
isCuid(id);                    // true

// Custom-length / pre-seeded factory:
const makeId = createOptimizedCuid({ length: 24 });
const longId = makeId();
```

- `cuid()` — génère un identifiant (16 caractères par défaut).
- `isCuid(id)` — vérification de validité peu coûteuse (premier caractère `a-z`, reste `[a-z0-9]`, longueur de 2 à 32 caractères).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — retourne une fermeture (*closure*) générant des identifiants avec une longueur, une empreinte ou une graine de compteur personnalisée.

## Propriétés {#properties}

| Propriété | Valeur |
| --------- | ------ |
| Longueur | 16 caractères (par défaut ; configurable via `createOptimizedCuid`) |
| Alphabet | `[a-z0-9]` (compatible avec les URL, insensible à la casse) |
| Horodaté | Oui — `Date.now()` et un compteur par processus alimentent le hachage, mais la sortie est une empreinte SHA3-512, et **non** un préfixe temporel littéral |
| Résistant aux collisions | Hachage de l'horodatage + sel par appel + compteur monotone + empreinte par processus |
| Prévisible | Non — résultat d'un hachage salé |
| Vitesse | ~3 M d'identifiants/s sur les processeurs modernes |

## Format {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

Le premier caractère est une lettre `a–z` aléatoire ; le reste est un condensat SHA3-512 en base 36 calculé à partir de l'horodatage, d'un sel par appel, d'un compteur monotone et d'une empreinte par processus. Il n'y a **aucune** sous-chaîne littérale d'horodatage ou de compteur que vous puissiez extraire par analyse — les identifiants ne sont absolument pas triés.

## Quand utiliser cuid {#when-to-use-cuid}

- **Clés primaires distribuées** — générez-les côté client et envoyez-les au serveur, sans aller-retour de coordination.
- **Identifiants publics** — suffisamment courts pour les URL et suffisamment opaques pour ne pas divulguer d'informations sur l'ordre ou la volumétrie.
- **Identifiants opaques sans coordination** — générez-les n'importe où sans allocateur central et sans révéler le nombre de lignes ni l'ordre d'insertion.

## Quand NE PAS utiliser cuid {#when-not-to-use-cuid}

- **Aléa cryptographique** — cuid est résistant aux collisions, mais n'est pas cryptographiquement aléatoire. Pour les jetons de session ou les clés d'API, utilisez `crypto.randomBytes`.
- **Clés triables chronologiquement par ordre lexicographique** — la sortie est un hachage salé, et non un préfixe temporel triable. Un tri par cuid ne donne **pas** l'ordre chronologique. Utilisez un schéma de type snowflake ou ULID si vous en avez besoin.
- **Identifiants numériques** — cuid produit une chaîne de caractères. Si vous avez besoin de clés primaires entières, utilisez un schéma de type snowflake.

## Exemples {#examples}

### Générer des identifiants pour des entités {#generate-ids-for-entities}

```typescript
import { cuid } from '@omnitron-dev/cuid';

interface User {
  id:    string;
  email: string;
  // ...
}

const user: User = {
  id:    cuid(),
  email: 'a@b.c',
};
```

### Identifiants de requête {#request-ids}

```typescript
const requestId = cuid();
logger.info({ requestId }, 'incoming request');
```

### Clés d'idempotence {#idempotency-keys}

```typescript
async function chargeOnce(amount: number) {
  const idempotencyKey = cuid();
  return paymentProvider.charge({ amount, idempotencyKey });
}
```

Le client génère une clé et réessaie avec la même clé en cas d'erreur réseau — le serveur déduplique la requête.

### Valeur par défaut en base de données {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

La plupart des dépôts utilisent cuid par défaut pour les colonnes d'identifiants ; vous n'avez presque jamais besoin de les générer manuellement lors des insertions.

## Performances {#performance}

| Scénario | Débit |
| -------- | ----- |
| Processeur moderne monothread | ~3 M d'identifiants/s |
| Dans une boucle critique (sans E/S) | ~5 M+ d'identifiants/s |
| Multi-processus (réinitialisation du compteur par processus) | linéaire, sans contention |

Le générateur est sans état du point de vue de l'appelant — aucune contention de verrou entre les appels.

## Utilisation dans la pile technique {#where-its-used-in-the-stack}

- **`titan-database`** — valeur par défaut pour les clés primaires des dépôts.
- **Omnitron** — identifiants internes de requête, de processus et d'exécution.
- **`titan-pm`** — identifiants des pools de *workers*.
- **`titan-events`** — identifiants de message.

## Voir aussi {#see-also}

- [common](./common.md) — utilitaire associé (prédicats, promesses, …)
- [titan-database](../titan/modules/database.mdx) — principal cas d'utilisation de cuid
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) — alternative cryptographique lorsque la résistance aux collisions ne suffit pas
