---
sidebar_position: 3
id: "fr/titan/configuration/validation"
slug: "/fr/docs/titan/configuration/validation"
title: "Validation de la configuration"
description: "Configuration vérifiée par schéma — échouez au démarrage, pas à 3 heures du matin."
locale: "fr"
canonicalId: "titan/configuration/validation"
canonicalSha256: "f3e5405c5cfb8e15"
---

# Validation de la configuration {#configuration-validation}

Un schéma typé pour votre configuration est le gain de fiabilité le plus économique que vous puissiez obtenir. Une erreur de configuration devient un échec au démarrage plutôt qu'un plantage en exécution des heures plus tard.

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

Dans Zod 4, `.default(v)` est une valeur par défaut de **sortie** : lorsque la clé est absente, `v` est renvoyée telle quelle, sans être analysée. Ainsi, `z.object({ tier: …default('memory') }).default({})` produit `{}` — les valeurs par défaut internes ne s'exécutent jamais, et `config.cache.tier` vaut `undefined` alors que le schéma laisse penser que c'est impossible. TypeScript le rejette (la valeur par défaut doit satisfaire le type de sortie), ce qu'il vaut mieux ne pas contourner par une assertion de type.

`.prefault({})` est la valeur par défaut d'**entrée** : la valeur est analysée, donc les valeurs par défaut internes s'appliquent et vous obtenez `{ tier: 'memory', ttlMs: 60000 }`. Écrire l'objet en entier — `.default({ tier: 'memory', ttlMs: 60_000 })` — fonctionne également, au prix de déclarer chaque valeur par défaut deux fois.
:::

Branchez-le. **`validateOnStartup` est requis** — il n'a pas de valeur par défaut, donc un schéma seul n'est analysé par rien et une configuration invalide se charge en silence :

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## Ce qui se passe au démarrage {#what-happens-at-boot}

1. Les sources se chargent et fusionnent dans un objet de configuration candidat.
2. Lorsque `validateOnStartup: true` et `schema` sont tous deux définis, `ConfigService.onInit()` valide la configuration fusionnée par rapport au schéma (remarque : `ConfigValidatorService` exécute `schema.parse(config)` pour vérifier la validité et rejette la copie analysée — il ne gèle **pas** `this.config` et ne réécrit **pas** les valeurs `.default()` / `.prefault({})` de Zod dans le stockage brut de `ConfigService`).
3. En cas de succès : la configuration chargée est exposée via `ConfigService` (utilisez `config.getTyped(AppConfigSchema)` ou `ConfigModule.forFeature(name, schema)` pour obtenir l'objet analysé par Zod avec les valeurs par défaut du schéma appliquées).
4. En cas d'échec : `ConfigService.onInit()` lève `Errors.badRequest('Configuration validation failed', { errors })`, ce qui remonte sous la forme d'une `TitanError` avec le code `BAD_REQUEST`. Il n'existe pas de classe `ConfigValidationError`.

Chaque champ invalide est reporté dans `details.errors`, avec une entrée par problème Zod :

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

`path` correspond au chemin du problème Zod joint par `.`, de sorte qu'un champ imbriqué s'écrit `database.url`. Servez-vous-en pour échouer rapidement en CI : une configuration qui ne passe pas la validation en local ne la passera pas non plus en production.

Cela ne s'exécute que lorsque `validateOnStartup` et `schema` sont tous deux définis, comme ci-dessus.

## Valeurs par défaut {#defaults}

Les valeurs par défaut au niveau du schéma (`z.number().default(60_000)`) s'appliquent lors de la lecture via `config.getTyped(schema, path?)` ou `ConfigModule.forFeature(name, schema)` (la validation au démarrage seule ne réécrit pas les valeurs par défaut Zod dans les lectures brutes `config.get(...)` — passez un argument de repli à `config.get(path, fallback)` ou utilisez `ConfigModule.forRoot({ defaults })` pour les lectures brutes). C'est le bon endroit pour les « valeurs par défaut raisonnables pour le développement » :

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

Ne placez pas les valeurs par défaut de production ici — elles doivent provenir de `production.yaml` afin d'être explicites.

## Coercition {#coercion}

`@omnitron-dev/titan/validation` réexporte Zod standard (`export { z } from 'zod'`) sans wrapper de coercition personnalisé. À la place, `ConfigLoaderService.parseEnvValue()` pré-analyse les chaînes de variables d'environnement en booléens (`true` / `false`), entiers/flottants, `null` et tableaux/objets JSON — ainsi, un champ `z.number()` ou `z.boolean()` reçoit la primitive analysée depuis une source `env`. Les dates ne sont **pas** analysées automatiquement par `parseEnvValue()` (elles restent des chaînes, sauf si votre schéma utilise `z.coerce.date()`).

## Validation par section {#per-section-validation}

Vous pouvez valider uniquement une tranche de la configuration sans charger l'intégralité du schéma :

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` analyse la valeur à `path` (ou toute la configuration lorsque `path` est omis) et lève une exception si elle ne correspond pas.

Pratique dans les modules dynamiques dont les options constituent un sous-arbre de la configuration globale.

## Types marqués pour plus de sûreté {#branded-types-for-safety}

Pour les valeurs qui ne doivent jamais être interconverties par accident (par exemple des URL par rapport à de simples chaînes), utilisez `.brand` de Zod :

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

`DatabaseUrl` et `string` sont désormais des types distincts ; vous ne pouvez pas passer une simple chaîne là où un `DatabaseUrl` est attendu. Cela détecte dès le typage les bogues du genre « j'ai oublié de lire la bonne clé de configuration ».

## Anti-patrons {#anti-patterns}

- **`z.unknown()` partout.** Cela annule tout l'intérêt. Utilisez des types précis ; si une valeur peut prendre plusieurs formes, utilisez une union.
- **Valider dans le code plutôt que dans le schéma.** Une vérification à l'exécution dans `onInit` convient pour les invariants dérivés de l'état (le schéma de base de données correspond à mon code), mais pas pour la structure de la configuration — c'est précisément le rôle du schéma.
- **Optionnel contre valeur par défaut pour les valeurs de production.** Utilisez des valeurs par défaut pour le confort en développement. Les valeurs de production doivent être requises afin que l'absence de l'une d'elles fasse échouer le démarrage.
