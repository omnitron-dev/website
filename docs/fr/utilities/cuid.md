---
sidebar_position: 3
id: "fr/utilities/cuid"
slug: "/fr/docs/utilities/cuid"
title: "Identifiants uniques cuid"
description: "Identifiants uniques résistants aux collisions et sûrs pour les URL dans les systèmes distribués."
locale: "fr"
canonicalId: "utilities/cuid"
canonicalSha256: "7a3d8289f3574e9e"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Générateur d'identifiants uniques rapide et résistant aux collisions. Sûrs pour
les URL, opaques et non triés, ces identifiants conviennent aux systèmes distribués
qui nécessitent une génération d'identifiants sans coordination.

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
- `isCuid(id)` — vérification de validité peu coûteuse (premier caractère `a-z`, le reste `[a-z0-9]`, longueur de 2 à 32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — retourne une
  fermeture générant des identifiants avec une longueur, une empreinte ou une graine de
  compteur personnalisées. Conservez `length` dans l'intervalle `2..32` si les identifiants
  générés doivent être validés avec `isCuid()` (les valeurs supérieures à `32` dépassent
  la longueur maximale acceptée par `isCuid()`).

## Propriétés {#properties}

| Propriété | Valeur |
| --------- | ------ |
| Longueur | 16 caractères (par défaut ; configurable via `createOptimizedCuid`) |
| Alphabet | `[a-z0-9]` (sûr pour les URL, insensible à la casse) |
| Initialisé par le temps | Oui — `Date.now()` + un compteur par processus alimentent le hachage, mais la sortie est un condensat SHA3-512, et **non** un préfixe temporel littéral |
| Résistant aux collisions | Hachage de l'horodatage + sel par appel + compteur monotone + empreinte par processus |
| Prévisible | Non — sortie issue d'un hachage salé |
| Vitesse | ~3 M d'identifiants/s sur des processeurs modernes |

## Format {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

Le premier caractère est une lettre aléatoire `a–z` ; le reste est un condensat
SHA3-512 en base 36 calculé à partir de l'horodatage, d'un sel par appel, d'un compteur
monotone et d'une empreinte par processus. Il n'existe **aucune** sous-chaîne littérale
d'horodatage ou de compteur que vous puissiez extraire — les identifiants ne sont
absolument pas triés.

## Quand utiliser cuid {#when-to-use-cuid}

- **Clés primaires distribuées** — générez-les côté client, envoyez-les au
  serveur, sans aller-retour de coordination.
- **Identifiants publics** — suffisamment courts pour les URL, suffisamment opaques
  pour ne pas divulguer d'informations sur l'ordre ou le volume.
- **Identifiants opaques et sans coordination** — générez-les n'importe où sans
  allocateur central et sans révéler le nombre de lignes ou l'ordre d'insertion.

## Quand NE PAS utiliser cuid {#when-not-to-use-cuid}

- **Aléatoire cryptographique** — cuid est résistant aux collisions, mais
  n'est pas cryptographiquement aléatoire. Pour les jetons de session ou les clés d'API,
  utilisez `crypto.randomBytes`.
- **Clés triables lexicalement par date** — la sortie est un hachage salé, et non
  un préfixe temporel triable. Trier par cuid ne donne **pas** l'ordre
  chronologique. Utilisez un schéma snowflake ou ULID si vous en avez besoin.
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
// Application-generated URL-safe string primary key (not built into titan-database)
await db.insertInto('share_links').values({
  id:    cuid(),
  email: 'ada@example.com',
}).execute();
```

`@omnitron-dev/titan-database` ne dépend pas de `@omnitron-dev/cuid` — son assistant
intégré pour les identifiants de base de données est PostgreSQL `UUID_V7_DEFAULT`
(`uuid_v7()`), associé à `generateUuidV7()` de `@omnitron-dev/titan/utils`.
Générez explicitement des valeurs `cuid()` dans le code applicatif lorsque vous souhaitez
des identifiants textuels courts et sûrs pour les URL.

## Performances {#performance}

| Scénario | Débit |
| -------- | ----- |
| Processeur moderne monothread | ~3 M d'identifiants/s |
| Dans une boucle critique (sans E/S) | ~5 M+ d'identifiants/s |
| Inter-processus (réinitialisation du compteur par processus) | linéaire, sans contention |

Le générateur est sans état du point de vue de l'appelant — aucune
contention de verrou entre les appels.

## Utilisation dans la stack {#where-its-used-in-the-stack}

- **`@omnitron-dev/netron-browser`** — identifiants de corrélation et de requête
  côté client (consommateur interne du paquet dans `v0.4.51`).
- **Code applicatif** — identifiants sûrs pour les URL et faciles à partager (plus
  courts qu'un UUID de 36 caractères). Les paquets serveur Titan/Omnitron utilisent
  `generateUuidV7()` de `@omnitron-dev/titan/utils` ou les UUID de `node:crypto` pour
  les lignes stockées et les identifiants internes plutôt que de dépendre de `@omnitron-dev/cuid`.

## Voir aussi {#see-also}

- [common](./common.md) — utilitaire connexe (prédicats, promesses, …)
- [titan-database](../titan/modules/database.mdx) — clés primaires de base de données (utilise `UUID_V7_DEFAULT` / `generateUuidV7()`)
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  alternative cryptographique lorsque la résistance aux collisions ne suffit pas
