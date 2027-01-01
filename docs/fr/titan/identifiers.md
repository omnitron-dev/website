---
sidebar_position: 6
id: "fr/titan/identifiers"
slug: "/fr/docs/titan/identifiers"
title: "Identifiants"
description: "Quel générateur d'identifiants choisir, et pourquoi la valeur par défaut est ordonnée chronologiquement."
locale: "fr"
canonicalId: "titan/identifiers"
canonicalSha256: "6bdf5d9e12963497"
---

# Identifiants {#identifiers}

`@omnitron-dev/titan/utils` fournit huit générateurs d'identifiants. Ils diffèrent par leurs garanties, et ces différences comptent surtout lorsque l'identifiant devient une clé de base de données.

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — la valeur par défaut pour les lignes stockées {#generateuuidv7--the-default-for-stored-rows}

Un UUIDv7 conforme à la RFC 9562 : un horodatage en millisecondes sur 48 bits, une version sur 4 bits, un compteur sur 12 bits, une variante sur 2 bits et 62 bits d'aléa (128 bits au total). Deux propriétés en découlent, et toutes deux méritent d'être retenues.

**Il se trie par heure de création en tant que chaîne de caractères.** `01a07bd1-66a7-7c7a-…` — les premiers chiffres hexadécimaux représentent l'horodatage, donc l'ordre lexicographique correspond à l'ordre chronologique. Un arbre B indexé sur cette valeur ajoute les entrées d'un seul côté au lieu d'écrire dans des pages aléatoires, ce qui fait toute la différence entre une page feuille chaude et un index fragmenté. Une clé primaire en UUIDv4 renonce à cette localité sans aucune contrepartie.

**Il est monotone au sein d'un processus.** Dans une même milliseconde, le compteur s'incrémente (4096 par ms). En cas de dépassement du compteur, l'horodatage avance d'une unité au lieu de se répéter — ainsi, l'ordre est préservé même lors d'une rafale plus rapide que l'horloge.

Mesuré, et non déduit : 20 000 appels consécutifs ressortent déjà triés, sans aucun doublon.

L'aléa provient de `node:crypto`, puisé dans un tampon de 640 octets rempli à nouveau environ tous les 64 identifiants ; une rafale ne coûte ainsi qu'un seul appel système au lieu de soixante-quatre.

`generateUuid()` est un alias de cette fonction. Préférez le nom explicite — `Uuid` seul évoque « v4 » pour la plupart des développeurs, alors que la version fait tout l'intérêt de cette fonction.

## Les autres {#the-rest}

| Fonction                     | Format                         | Usage                                                    |
| ---------------------------- | ------------------------------ | -------------------------------------------------------- |
| `generateResolutionId()`     | `res_` + 32 hex (issu d'un v7) | une résolution DI — également ordonnée chronologiquement |
| `generateConnectionId()`     | `conn_` + 16 hex               | une connexion de transport                               |
| `generateTraceId()`          | 32 hex                         | trace-id W3C Trace Context                               |
| `generateSpanId()`           | 16 hex                         | span-id W3C Trace Context                                |
| `generateLockValue()`        | 32 hex                         | la valeur de garde d'un verrou distribué                 |
| `generatePrefixedId(prefix)` | `<prefix>_` + 16 hex           | tout autre élément nécessitant une étiquette lisible     |

Les tailles des identifiants de trace et de span ne sont pas un choix stylistique : W3C Trace Context les fixe à 16 et 8 octets, de sorte qu'une valeur de toute autre longueur est rejetée par chaque consommateur de l'en-tête.

`generateLockValue()` est volontairement aléatoire plutôt qu'ordonné dans le temps. La valeur d'un verrou est comparée par égalité lors de la libération — l'objectif est que personne ne puisse la deviner ni la reconstituer, et un ordre chronologique inviterait justement à essayer.

## Choisir {#choosing}

Utilisez `generateUuidV7()` pour tout ce qui est enregistré dans une table. Utilisez un identifiant hexadécimal préfixé pour les éléments qui vivent en mémoire ou dans une ligne de journal, là où une lecture humaine gagne à identifier de quel type d'objet il s'agit. N'utilisez les assistants de trace et de span que pour leur protocole respectif.

Pour des identifiants compatibles avec les URL et plus courts qu'un UUID — un lien de partage, un identifiant public — consultez [`@omnitron-dev/cuid`](../utilities/cuid.md) : 16 caractères en base36 contre 36 pour un UUID, sans tirets à échapper ni à perdre lors d'un double-clic.

Ce à quoi vous renoncez, c'est à l'ordre chronologique, et il vaut la peine d'être précis sur la raison. Un cuid intègre *bien* un horodatage en base36 — mais derrière une lettre initiale aléatoire, de sorte que des identifiants consécutifs ne se trient pas chronologiquement. Mesuré : 5 000 à la suite ressortent non triés, alors que 20 000 UUIDv7 ressortent déjà triés.

Vous renoncez également au *format* : une colonne `uuid` dans Postgres, ainsi que tous les outils qui reconnaissent cette structure.

En résumé : cuid lorsque l'identifiant est lu ou saisi par une personne, `generateUuidV7()` lorsqu'il sert de clé.
