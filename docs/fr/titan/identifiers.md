---
sidebar_position: 6
id: "fr/titan/identifiers"
slug: "/fr/docs/titan/identifiers"
title: "Identifiants"
description: "Quel générateur d'identifiants choisir, et pourquoi le générateur par défaut est ordonné chronologiquement."
locale: "fr"
canonicalId: "titan/identifiers"
canonicalSha256: "37700843c917e017"
---

# Identifiants {#identifiers}

`@omnitron-dev/titan/utils` fournit huit générateurs d'identifiants. Ils se distinguent par leurs garanties, et ces différences comptent particulièrement dès que l'identifiant sert de clé en base de données.

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — le choix par défaut pour les lignes stockées {#generateuuidv7--the-default-for-stored-rows}

Un UUIDv7 conforme à la RFC 9562 : un horodatage sur 48 bits en millisecondes, une version sur 4 bits, un compteur sur 12 bits, une variante sur 2 bits et 62 bits aléatoires (128 bits au total). Deux propriétés en découlent, et toutes deux sont précieuses.

**Il se trie par date de création en tant que chaîne.** `01a07bd1-66a7-7c7a-…` — les premiers chiffres hexadécimaux correspondent à l'horodatage, si bien que l'ordre lexicographique coïncide avec l'ordre chronologique. Un arbre B indexé sur cette valeur ajoute les entrées d'un même côté plutôt que d'écrire dans des pages aléatoires : c'est toute la différence entre une page feuille chaude et un index fragmenté. Une clé primaire en UUIDv4 renonce sans raison à cette localité.

**Il est monotone au sein d'un même processus.** Dans la même milliseconde, le compteur s'incrémente (4 096 valeurs par ms). En cas de dépassement du compteur, l'horodatage avance d'une unité au lieu de se répéter : l'ordre reste donc garanti même lors d'une rafale plus rapide que l'horloge.

Mesuré, pas déduit : 20 000 appels consécutifs sortent déjà triés, sans aucun doublon.

L'aléa provient de `node:crypto`, puisé dans un réservoir de 640 octets rechargé environ tous les 64 identifiants, si bien qu'une rafale ne coûte qu'un seul appel système au lieu de soixante-quatre.

`generateUuid()` est un alias de cette fonction. Préférez le nom explicite : pour la plupart des développeurs, `Uuid` seul évoque « v4 », alors que la version fait tout l'intérêt ici.

## Les autres générateurs {#the-rest}

| Fonction                     | Format                         | Usage                                                                                     |
| ---------------------------- | ------------------------------ | ----------------------------------------------------------------------------------------- |
| `generateResolutionId()`     | `res_` + 32 hex (issu d'un v7) | une résolution d'injection de dépendances — également ordonnée chronologiquement          |
| `generateConnectionId()`     | `conn_` + 16 hex               | une connexion de transport                                                                |
| `generateTraceId()`          | 32 hex                         | trace-id W3C Trace Context                                                                |
| `generateSpanId()`           | 16 hex                         | span-id W3C Trace Context                                                                 |
| `generateLockValue()`        | 32 hex                         | le jeton d'isolation (fencing value) d'un verrou distribué                                |
| `generatePrefixedId(prefix)` | `<prefix>_` + 16 hex           | tout autre cas nécessitant une étiquette lisible                                          |

Les longueurs des identifiants de trace et de span ne relèvent pas d'un choix stylistique : la spécification W3C Trace Context les fixe à 16 et 8 octets, si bien qu'une valeur de toute autre longueur est rejetée par l'ensemble des consommateurs de l'en-tête.

`generateLockValue()` est volontairement aléatoire plutôt qu'ordonné dans le temps. La valeur d'un verrou est comparée par égalité lors de sa libération : l'objectif est que personne ne puisse la deviner ou la reconstruire, et un ordre prévisible inviterait précisément à essayer.

## Lequel choisir {#choosing}

Utilisez `generateUuidV7()` pour tout ce qui finit dans une table. Utilisez un identifiant hexadécimal préfixé pour ce qui vit en mémoire ou dans une ligne de journal, là où un lecteur humain gagne à identifier d'emblée la nature de l'objet. Réservez les assistants de trace et de span à leur protocole respectif.

Pour des identifiants adaptés aux URL et plus courts qu'un UUID — un lien de partage, un identifiant public — consultez
[`@omnitron-dev/cuid`](../utilities/cuid.md) : 16 caractères en base 36 contre 36 pour un UUID, sans tirets à échapper ni à perdre lors d'un double-clic.

Ce à quoi vous renoncez, c'est au tri chronologique, et il vaut la peine d'être précis sur la raison. `cuid()` injecte `Date.now()` (accompagné d'un sel, d'un compteur et d'une empreinte de l'hôte) dans SHA3-512, puis émet une lettre initiale aléatoire suivie d'une tranche en base 36 de ce condensat : aucune sous-chaîne d'horodatage n'est intégrée dans l'identifiant, si bien que des identifiants consécutifs ne se trient pas chronologiquement. Mesure à l'appui : 5 000 identifiants à la suite sortent non triés, là où 20 000 UUIDv7 sortent déjà triés.

Vous renoncez également au *format* : une colonne `uuid` dans Postgres et tous les outils qui reconnaissent cette structure.

En résumé : cuid lorsque l'identifiant est lu ou saisi par une personne, `generateUuidV7()` lorsqu'il sert de clé.
