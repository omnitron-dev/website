---
sidebar_position: 3
id: "fr/titan/configuration/validation"
slug: "/fr/docs/titan/configuration/validation"
title: "Validation de la configuration"
description: "Configuration vérifiée par schéma : plantez au démarrage, pas à 3 heures du matin."
locale: "fr"
canonicalId: "titan/configuration/validation"
canonicalSha256: "aa5b9356a2622c13"
---

# Validation de la configuration {#configuration-validation}

Un schéma typé pour votre configuration est le gain de fiabilité le plus
économique que vous puissiez obtenir. Une erreur de configuration devient
un échec au démarrage plutôt qu'un plantage à l'exécution des heures plus tard.

## Définir un schéma {#defining-a-schema}

```typescript
import { z } from '@omnitron-dev/titan/validation';

export const AppConfigSchema = z.object({
  port:        z.number().int().min(1).max(65535),
  environment: z.enum(['development', 'staging', 'production']),
  database: z.object({
    url:  z.string().url(),
    pool: z.object({
      min: z.number().int().nonnegative().default(2),
      max: z.number().int().positive().default(20),
    }),
  }),
  cache: z.object({
    tier:  z.enum(['memory', 'redis']).default('memory'),
    ttlMs: z.number().int().positive().default(60_000),
  }).prefault({}),
  features: z.object({
    enableBilling: z.boolean().default(false),
  }).prefault({}),
});

export type AppConfig = z.infer<typeof AppConfigSchema>;
```

:::warning{title=".default({}) sur un objet imbriqué ignore les valeurs par défaut internes"}

Dans zod 4, `.default(v)` est une valeur par défaut de **sortie** : lorsque la
clé est absente, `v` est retourné tel quel, sans être analysé. Ainsi,
`z.object({ tier: …default('memory') }).default({})` produit `{}` — les
valeurs par défaut internes ne s'exécutent jamais et `config.cache.tier` vaut
`undefined`, alors que le schéma laisse entendre que ce n'est pas possible.
TypeScript le rejette (la valeur par défaut doit satisfaire le type de
sortie), ce qu'il vaut mieux ne pas contourner par un cast.

`.prefault({})` est la valeur par défaut d'**entrée** : la valeur est
analysée, donc les valeurs par défaut internes s'appliquent et vous obtenez
`{ tier: 'memory', ttlMs: 60000 }`. Écrire l'objet complet explicitement —
`.default({ tier: 'memory', ttlMs:
60_000 })` — fonctionne aussi, au prix de déclarer chaque valeur par défaut
en double.
:::

Branchez-le. **`validateOnStartup` est requis** — il n'a pas de valeur par
défaut, donc un schéma seul n'est analysé par rien et une configuration invalide
se charge en silence :

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## Que se passe-t-il au démarrage {#what-happens-at-boot}

1. Les sources se chargent et fusionnent en un objet de configuration candidat.
2. Le candidat est analysé par rapport au schéma.
3. En cas de succès : le résultat typé est figé et exposé via
   `ConfigService`.
4. En cas d'échec : `ConfigService.initialize()` lève
   `Errors.badRequest('Configuration validation failed', { errors })`, qui
   remonte sous forme de `TitanError` avec le code `BAD_REQUEST`. Il n'existe
   pas de classe `ConfigValidationError`.

Chaque champ invalide est remonté dans `details.errors`, avec une entrée par
problème Zod :

```typescript
try {
  await app.start();
} catch (err) {
  if (err instanceof TitanError && err.code === ErrorCode.BAD_REQUEST) {
    // [{ path, message, expected, received }, …]
    console.error(err.details.errors);
  }
}
```

```
[
  { path: 'port',          message: 'Expected number, received string', expected: 'number', received: 'string' },
  { path: 'database.url',  message: 'Required',                          expected: 'string', received: 'undefined' },
  { path: 'cache.tier',    message: "Invalid enum value. Expected 'memory' | 'redis', received 'redos'" }
]
```

`path` correspond au chemin du problème Zod joint par `.`, donc un champ
imbriqué s'écrit `database.url`. Utilisez ceci pour échouer rapidement en CI :
une configuration qui ne passe pas la validation en local ne passera pas non
plus en production.

Cela ne s'exécute que lorsque `validateOnStartup` et `schema` sont tous deux
définis, comme ci-dessus.

## Valeurs par défaut {#defaults}

Les valeurs par défaut au niveau du schéma (`z.number().default(60_000)`)
s'appliquent lorsqu'aucune source ne fournit la valeur. C'est le bon endroit
pour les « valeurs par défaut raisonnables pour le développement » :

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

Ne mettez pas de valeurs par défaut de production ici — elles doivent provenir
de `production.yaml` afin d'être explicites.

## Coercition {#coercion}

`@omnitron-dev/titan/validation` expose Zod avec la coercition activée pour
les sources issues de variables d'environnement. Un champ `z.number()` peut
lire sa valeur depuis la chaîne `"3000"` et la convertir. Il en va de même pour
les booléens et les dates.

Pour une analyse plus stricte (la source doit fournir le bon type), utilisez
`z.number().strict()`, etc.

## Validation par section {#per-section-validation}

Vous pouvez valider uniquement une tranche de la configuration sans charger
l'ensemble du schéma :

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` analyse la valeur située à `path` (ou toute la
configuration lorsque `path` est omis) et lève une erreur si elle ne
correspond pas.

C'est utile dans les modules dynamiques dont les options constituent un
sous-arbre de la configuration globale.

## Types marqués pour la sûreté {#branded-types-for-safety}

Pour les valeurs qui ne doivent jamais être interverties par erreur (par ex.
des URL par rapport à de simples chaînes), utilisez `.brand` de Zod :

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

`DatabaseUrl` et `string` sont désormais des types distincts ; vous ne pouvez
pas passer une simple chaîne là où un `DatabaseUrl` est attendu. Cela détecte
au niveau des types les bogues du type « j'ai oublié de lire la bonne clé de
configuration ».

## Anti-modèles {#anti-patterns}

- **`z.unknown()` partout.** Annule tout l'intérêt. Utilisez des types précis ;
  si une valeur peut prendre plusieurs formes, utilisez une union.
- **Valider dans le code plutôt que dans le schéma.** Une vérification à
  l'exécution dans `onInit` convient pour les invariants dérivés de l'état
  (le schéma de la base de données correspond à mon code), mais pas pour la
  structure de la configuration — c'est le rôle du schéma.
- **Optionnel plutôt que valeur par défaut pour les valeurs de production.**
  Utilisez les valeurs par défaut pour le confort en développement. Les valeurs
  de production doivent être requises afin qu'une valeur manquante fasse échouer
  le démarrage.
