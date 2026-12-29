---
sidebar_position: 2
id: "fr/titan/configuration/sources"
slug: "/fr/docs/titan/configuration/sources"
title: "Sources de configuration"
description: "Fichiers, variables d'environnement, argv, objets, sources distantes — toutes les façons d'injecter de la configuration."
locale: "fr"
canonicalId: "titan/configuration/sources"
canonicalSha256: "660e7aa43c8e084f"
---

# Sources de configuration {#configuration-sources}

Une source produit un objet de configuration partiel. Plusieurs sources sont fusionnées ;
l'union résultante correspond à ce que voit votre application.

Les structures ci-dessous correspondent à l'union `ConfigSource` réelle issue de
`@omnitron-dev/titan/module/config` :

```typescript
type ConfigSource =
  | IFileConfigSource
  | IEnvironmentConfigSource
  | IArgvConfigSource
  | IObjectConfigSource
  | IRemoteConfigSource;
```

## Cinq types de sources intégrés {#five-built-in-source-types}

### Fichier — JSON / YAML / TOML / INI / .env {#file--json--yaml--toml--ini--env}

```typescript
{
  type:     'file',
  path:     'config/default.yaml',
  format?:  'json' | 'yaml' | 'toml' | 'ini' | 'env',  // auto-detected if omitted
  encoding?: 'utf8',
  transform?: (data) => data,
  optional?: false,
}
```

Lit un fichier au démarrage. Le format est détecté automatiquement à partir de l'extension si
`format` n'est pas spécifié.

> Le type `format` accepte `'toml' | 'ini'`, mais le
> `ConfigLoaderService` actuel n'analyse que `json`, `yaml`, `env` et
> `properties` — passer `toml`/`ini` lève une exception au moment du
> chargement. Utilisez l'un des formats pris en charge en attendant la
> prise en charge par le chargeur.

#### Ce que `optional` tolère {#what-optional-forgives}

`optional: true` signifie que le fichier peut être ABSENT. Cela ne signifie pas que le fichier
peut être INCORRECT.

Un chemin manquant renvoie `{}` et le démarrage se poursuit, ce qui est tout l'intérêt de cette
option — par exemple un fichier `config/local.yaml` ignoré par Git et absent sur la plupart des machines. En revanche,
un fichier qui EXISTE mais ne peut pas être utilisé — contenu impossible à analyser, `format`
non pris en charge, chemin illisible — lève une exception, que `optional` soit défini ou non.

La limite est tracée là où le chargeur la trace déjà : la vérification d'existence. Une
faute de frappe dans un fichier YAML optionnel était auparavant ignorée tout aussi facilement qu'un fichier manquant,
si bien que l'application démarrait avec les valeurs par défaut sans rien indiquer du fait que le fichier qu'elle
devait lire avait été ignoré. C'est précisément le type d'erreur qu'`optional` ne peut pas se permettre,
car l'opérateur qui a rédigé le fichier pense qu'il est bien appliqué.

Les deux cas sont distingués directement dans le code — le chargeur marque l'erreur `malformed`
— plutôt qu'en analysant le texte d'un message, de sorte que ce comportement reste inchangé si la
formulation évolue.

### Variables d'environnement {#environment-variables}

```typescript
{
  type:      'env',
  prefix?:   'APP_',
  separator?: '__',                                   // for nested paths
  transform?: 'lowercase' | 'uppercase' | 'camelCase' | (key, value) => any,
}
```

Les variables d'environnement correspondant à `prefix` deviennent des clés de configuration. `APP_DATABASE__URL`
devient `database.url` lorsque `separator: '__'`.

### Argv {#argv}

```typescript
{
  type:    'argv',
  prefix?: '--app-',
}
```

Lit les options de ligne de commande.

### Objet en ligne {#inline-object}

```typescript
{
  type: 'object',
  data: { port: 3000, debug: true },
}
```

Notez `data` (et non `value`). Il s'agit d'un objet littéral, utile pour les valeurs par défaut
qui ne justifient pas un fichier dédié.

### HTTP distant {#remote-http}

```typescript
{
  type:    'remote',
  url:     'https://config.internal/my-app',
  headers?: { Authorization: 'Bearer …' },
  timeout?: 5_000,
  retry?:   3,
}
```

Récupère la configuration une fois par appel à `load()` / `reload()` (il n'effectue **pas** d'interrogation
périodique). `ConfigLoaderService.loadRemote()` utilise par défaut `timeout: 5_000`
ms et `retry: 3` tentatives avec un délai exponentiel de 200 ms à 2 s + gigue (jitter) sur
les codes `5xx`, `408`, `429`, `AbortError` et les erreurs réseau transitoires.

## Ordre des sources {#source-ordering}

```mermaid
flowchart LR
  S1[file: default.yaml] --> Merge[deep merge]
  S2[file: local.yaml] --> Merge
  S3[env: APP_*] --> Merge
  S4[argv: --app-*] --> Merge
  Merge --> Validate{schema?}
  Validate -- valid --> Ready[(loaded config)]
  Validate -- invalid --> Throw[/throw TitanError BAD_REQUEST/]
```

Les sources sont fusionnées dans l'ordre indiqué (fusion en profondeur — la dernière l'emporte pour
chaque clé feuille) :

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

Vous pouvez également attribuer une `priority` explicite sur l'interface de base `IConfigSource`
lorsque l'ordre naturel n'est pas pratique.

## Organisation conventionnelle des sources {#conventional-source-layout}

Un modèle courant :

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [
    { type: 'file', path: 'config/default.yaml' },
    { type: 'file', path: 'config/local.yaml', optional: true },
    { type: 'env',  prefix: 'APP_' },
  ],
})
```

- `default.yaml` — suivi dans Git, valeurs par défaut saines.
- `local.yaml` — ignoré par Git, surcharges locales du développeur.
- Variables d'environnement `APP_*` — secrets de production, paramètres d'infrastructure dynamiques.

Les fichiers spécifiques à un environnement (`production.yaml`, etc.) peuvent être chargés
en ajoutant une source supplémentaire dont le `path` est calculé au démarrage à partir de
la détection d'environnement de votre application.

## Sources personnalisées {#custom-sources}

Fournissez votre propre chargeur en étendant `ConfigLoaderService` ou en
implémentant `IConfigSource` accompagné d'un adaptateur d'enregistrement. Tous deux sont exportés depuis
`@omnitron-dev/titan/module/config`.

## Anti-modèles {#anti-patterns}

- **Des secrets dans des fichiers commités dans Git.** `config/default.yaml`
  ne doit pas contenir de secrets de production. Utilisez des variables d'environnement ou un gestionnaire
  de secrets.
- **Des chemins de configuration dynamiques issus d'entrées utilisateur.** Cela constitue une vulnérabilité d'injection
  de configuration. N'utilisez que des chemins statiques ou des valeurs provenant de sources de confiance.
- **Une grosse configuration monolithique.** Un fichier `default.yaml` de 500 lignes est difficile à
  appréhender. Découpez-le en fichiers par domaine et chargez-les
  individuellement.
