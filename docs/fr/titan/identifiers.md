---
sidebar_position: 6
id: "fr/titan/identifiers"
slug: "/fr/docs/titan/identifiers"
title: "Identifiants"
description: "Quel générateur d'identifiants choisir, et pourquoi le générateur par défaut suit l'ordre chronologique."
locale: "fr"
canonicalId: "titan/identifiers"
canonicalSha256: "a6d40fd7ca7ac7f2"
---

# Identifiants {#identifiers}

`@omnitron-dev/titan/utils` fournit huit générateurs d'identifiants. Ils diffèrent par les garanties qu'ils offrent, et ces différences comptent particulièrement lorsque l'identifiant devient une clé de base de données.

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — le choix par défaut pour les lignes stockées {#generateuuidv7--the-default-for-stored-rows}

Un UUIDv7 conforme à la RFC 9562 : un horodatage en millisecondes sur 48 bits, suivi d'un compteur sur 12 bits, puis de 74 bits aléatoires. Deux propriétés en découlent, et toutes deux sont précieuses.

**Il se trie par date de création en tant que chaîne de caractères.** `01a07bd1-66a7-7c7a-…` — les premiers caractères hexadécimaux correspondent à l'horodatage, si bien que l'ordre lexicographique coïncide avec l'ordre chronologique. Un arbre B (B-tree) indexé sur cet identifiant ajoute les entrées d'un seul côté au lieu d'écrire dans des pages aléatoires, ce qui fait la différence entre une page feuille chaude et un index dispersé. Une clé primaire UUIDv4 renonce à cette localité sans aucune contrepartie.

**Il est monotone au sein d'un processus.** Dans la même milliseconde, le compteur s'incrémente (4 096 par ms). En cas de dépassement du compteur, l'horodatage avance d'une unité au lieu de se répéter — l'ordre est donc préservé même lors d'une rafale plus rapide que l'horloge.

Mesuré, et non déduit : 20 000 appels consécutifs produisent des valeurs déjà triées, sans aucun doublon.

L'aléa provient de `node:crypto`, puisé dans un pool de 640 octets rechargé environ tous les 64 identifiants, de sorte qu'une rafale ne coûte qu'un seul appel système au lieu de soixante-quatre.

`generateUuid()` est un alias de cette fonction. Préférez le nom explicite : pour la plupart des gens, `Uuid` seul évoque « v4 », alors que la version fait toute la différence.

## Les autres générateurs {#the-rest}

| Fonction                    | Format                         | Usage                                                                        |
| --------------------------- | ------------------------------ | ---------------------------------------------------------------------------- |
| `generateResolutionId()`    | `res_` + 32 hex (issu d'un v7) | une résolution d'injection de dépendances — également ordonnée dans le temps |
| `generateConnectionId()`    | `conn_` + 16 hex               | une connexion de transport                                                   |
| `generateTraceId()`         | 32 hex                         | trace-id W3C Trace Context                                                   |
| `generateSpanId()`          | 16 hex                         | span-id W3C Trace Context                                                    |
| `generateLockValue()`       | 32 hex                         | la valeur de protection (*fencing*) d'un verrou distribué                    |
| `generatePrefixedId(prefix)`| `<prefix>_` + 16 hex           | tout autre élément nécessitant une étiquette lisible                         |

Les longueurs des identifiants de trace et de span ne sont pas un choix stylistique : la spécification W3C Trace Context les fixe à 16 et 8 octets, si bien qu'une valeur de toute autre longueur est rejetée par chaque consommateur de l'en-tête.

`generateLockValue()` est volontairement aléatoire plutôt qu'ordonné dans le temps. Une valeur de verrou est comparée par égalité lors de la libération : l'objectif est que personne ne puisse la deviner ou la reconstruire, et un ordre chronologique serait une invitation à essayer.

## Comment choisir {#choosing}

Utilisez `generateUuidV7()` pour tout ce qui est enregistré dans une table. Utilisez un identifiant hexadécimal préfixé pour ce qui vit en mémoire ou dans une ligne de journal, là où un lecteur humain gagne à identifier immédiatement la nature de l'élément. N'utilisez les fonctions utilitaires de trace et de span que pour leur protocole respectif.

Pour des identifiants compatibles avec les URL et plus courts qu'un UUID — un lien de partage, un identifiant public — consultez [`@omnitron-dev/cuid`](../utilities/cuid.md) : 16 caractères en base 36 contre 36 pour un UUID, sans tirets à échapper ni risque de sélection partielle lors d'un double-clic.

Ce à quoi vous renoncez, c'est à l'ordre chronologique, et il vaut la peine d'être précis sur la raison. Un cuid intègre *bien* un horodatage en base 36 — mais précédé d'une lettre initiale aléatoire, si bien que des identifiants consécutifs ne se trient pas chronologiquement. Mesuré : 5 000 appels d'affilée donnent un résultat non trié, alors que 20 000 UUIDv7 sortent déjà triés.

Vous renoncez également au *format* : une colonne `uuid` dans Postgres, ainsi qu'à tous les outils qui reconnaissent cette structure.

En résumé : utilisez cuid lorsque l'identifiant est lu ou saisi par une personne, et `generateUuidV7()` lorsqu'il sert de clé.
