---
sidebar_position: 3
id: "fr/utilities/cuid"
slug: "/fr/docs/utilities/cuid"
title: "Identifiants uniques cuid"
description: "Identifiants uniques sûrs pour les URL et résistants aux collisions pour les systèmes distribués."
locale: "fr"
canonicalId: "utilities/cuid"
canonicalSha256: "1486b7ec5b2b02b3"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Générateur d'identifiants uniques rapide et résistant aux collisions.
Sûr pour les URL, opaque et non trié, il est adapté aux systèmes distribués
où une génération d'identifiants sans coordination est requise.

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
- `isCuid(id)` — vérification de validité peu coûteuse (premier caractère `a-z`, reste `[a-z0-9]`, longueur de 2 à 32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — retourne une
  fermeture (*closure*) générant des identifiants avec une longueur, une empreinte ou une graine de compteur personnalisées.
  Maintenez `length` dans l'intervalle `2..32` si les identifiants générés sont destinés à être validés avec `isCuid()`
  (les valeurs supérieures à `32` dépassent la longueur maximale acceptée par `isCuid()`).

## Propriétés {#properties}

| Propriété | Valeur |
| --------- | ------ |
| Longueur | 16 caractères (par défaut ; configurable via `createOptimizedCuid`) |
| Alphabet | `[a-z0-9]` (sûr pour les URL, insensible à la casse) |
| Initialisé par le temps | Oui — `Date.now()` et un compteur par processus alimentent le hachage, mais la sortie est une empreinte SHA3-512, et **non** un préfixe temporel littéral |
| Résistant aux collisions | Hachage de l'horodatage + sel par appel + compteur monotone + empreinte par processus |
| Prévisible | Non — sortie issue d'un hachage salé |
| Vitesse | ~3 M d'identifiants/s sur les CPU modernes |

## Format {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

Le premier caractère est une lettre aléatoire `a–z` ; le reste est une empreinte
SHA3-512 en base 36 calculée à partir de l'horodatage, d'un sel par appel, d'un compteur monotone
et d'une empreinte par processus. Il n'y a **aucune** sous-chaîne littérale de temps ou de compteur
que vous puissiez extraire — les identifiants sont totalement non triés.

## Quand utiliser cuid {#when-to-use-cuid}

- **Clés primaires distribuées** — générez côté client, envoyez au serveur,
  sans aller-retour de coordination.
- **Identifiants exposés publiquement** — suffisamment courts pour les URL, suffisamment opaques
  pour ne pas divulguer d'informations sur l'ordre ou la volumétrie.
- **Identifiants opaques sans coordination** — générez partout
  sans allocateur central et sans exposer le nombre de lignes ni
  l'ordre d'insertion.

## Quand NE PAS utiliser cuid {#when-not-to-use-cuid}

- **Aléa cryptographique** — cuid est résistant aux collisions, mais
  n'est pas cryptographiquement aléatoire. Pour les jetons de session ou les clés API,
  utilisez `crypto.randomBytes`.
- **Clés triables chronologiquement par ordre lexical** — la sortie est un hachage salé,
  et non un préfixe temporel triable. Trier par cuid ne donne **pas**
  l'ordre chronologique. Utilisez un schéma de type snowflake/ULID si vous en avez besoin.
- **Identifiants numériques** — cuid est une chaîne de caractères. Si vous avez besoin
  de clés primaires entières, utilisez un schéma de type snowflake.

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

Le client génère une clé et réessaie en cas d'erreur réseau en utilisant
la même clé — le serveur déduplique.

### Valeur par défaut en base de données {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

La plupart des dépôts (*repositories*) utilisent cuid par défaut pour les colonnes d'identifiants ; vous n'avez presque jamais
à les générer manuellement lors des insertions.

## Performances {#performance}

| Scénario | Débit |
| -------- | ----- |
| Monofil sur CPU moderne | ~3 M d'identifiants/s |
| En boucle critique (sans E/S) | ~5 M+ d'identifiants/s |
| Inter-processus (compteur réinitialisé par processus) | linéaire, sans contention |

Le générateur est sans état du point de vue de l'appelant — aucune
contention de verrou entre les appels.

## Où il est utilisé dans la pile {#where-its-used-in-the-stack}

- **`titan-database`** — valeur par défaut pour les clés primaires des dépôts.
- **Omnitron** — identifiants internes de requêtes, de processus et d'exécutions.
- **`titan-pm`** — identifiants de pools de workers.
- **`titan-events`** — identifiants de messages.

## Voir aussi {#see-also}

- [common](./common.md) — utilitaire connexe (prédicats, promesses, …)
- [titan-database](../titan/modules/database.mdx) — cas d'usage principal de cuid
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  alternative cryptographique lorsque la résistance aux collisions ne suffit pas
