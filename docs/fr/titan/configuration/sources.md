---
sidebar_position: 2
id: "fr/titan/configuration/sources"
slug: "/fr/docs/titan/configuration/sources"
title: "Sources de configuration"
description: "Fichiers, variables d’environnement, argv, objets, sources distantes — toutes les façons d’injecter votre configuration."
locale: "fr"
canonicalId: "titan/configuration/sources"
canonicalSha256: "3d8f8abe5159fac7"
---

# Sources de configuration {#configuration-sources}

Une source produit un objet de configuration partiel. Plusieurs sources fusionnent ;
c’est leur union que votre application voit.

Les formes ci-dessous correspondent à l’union `ConfigSource` réelle issue de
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

Lit un fichier au démarrage. Le format est automatiquement détecté à partir de
l’extension si `format` n’est pas spécifié.

> Le type `format` accepte `'toml' | 'ini'`, mais le `ConfigLoaderService`
> actuel n’analyse que `json`, `yaml`, `env` et `properties` — passer `toml`
> ou `ini` lève une exception au chargement. Utilisez l’un des formats pris
> en charge en attendant l’ajout de ce support dans le chargeur.

#### Ce que tolère `optional` {#what-optional-forgives}

`optional: true` signifie que le fichier peut être ABSENT. Cela ne signifie pas
que le fichier peut être ERRONÉ.

Un chemin manquant renvoie `{}` et le démarrage se poursuit, ce qui est tout
l’intérêt de l’option — par exemple un fichier `config/local.yaml` ignoré par
Git dont la plupart des machines ne disposent pas. Mais un fichier qui EXISTE et
ne peut pas être utilisé — contenu inanalysable, `format` non pris en charge,
chemin illisible — lève une erreur, que `optional` soit défini ou non.

La limite est tracée là où le chargeur la trace déjà : la vérification
d’existence. Auparavant, une faute de frappe dans un fichier YAML optionnel était
ignorée tout aussi facilement qu’un fichier manquant, si bien que l’application
démarrait avec les valeurs par défaut sans rien indiquer que le fichier qu’on lui
avait demandé de lire avait été ignoré. C’est précisément le type de défaillance
que `optional` peut le moins se permettre, car l’opérateur qui a écrit le fichier
pense qu’il est actif.

Les deux cas sont distingués dans le code — le chargeur marque l’erreur comme
`malformed` — plutôt que par correspondance sur le texte d’un message, de sorte
que ce comportement ne change pas si la formulation évolue.

### Variables d’environnement {#environment-variables}

```typescript
{
  type:      'env',
  prefix?:   'APP_',
  separator?: '__',                                   // for nested paths
  transform?: 'lowercase' | 'uppercase' | 'camelCase' | (key, value) => any,
}
```

Les variables d’environnement correspondant à `prefix` deviennent des clés de
configuration. `APP_DATABASE__URL` devient `database.url` lorsque
`separator: '__'`.

### Argv {#argv}

```typescript
{
  type:    'argv',
  prefix?: '--app-',
}
```

Lit les options de la ligne de commande.

### Objet en ligne {#inline-object}

```typescript
{
  type: 'object',
  data: { port: 3000, debug: true },
}
```

Notez la propriété `data` (et non `value`). Il s’agit d’un objet littéral, utile
pour des valeurs par défaut qui ne justifient pas un fichier dédié.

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

Récupère la configuration depuis une URL. La fréquence de rafraîchissement
périodique dépend de l’implémentation ; consultez le code source de
`ConfigLoaderService` pour connaître le comportement actuel.

## Ordre des sources {#source-ordering}

```mermaid
flowchart LR
  S1[file: default.yaml] --> Merge[deep merge]
  S2[file: local.yaml] --> Merge
  S3[env: APP_*] --> Merge
  S4[argv: --app-*] --> Merge
  Merge --> Validate{schema?}
  Validate -- valid --> Frozen[(frozen config)]
  Validate -- invalid --> Throw[/throw TitanError BAD_REQUEST/]
```

Les sources fusionnent dans l’ordre où elles sont listées (fusion profonde — la
source la plus récente l’emporte pour chaque clé feuille) :

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

Vous pouvez également attribuer une propriété `priority` explicite sur l’interface
de base `IConfigSource` lorsque l’ordre naturel s’avère peu pratique.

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

- `default.yaml` — versionné dans Git, valeurs par défaut saines.
- `local.yaml` — ignoré par Git, surcharges locales du développeur.
- Variables d’environnement `APP_*` — secrets de production, paramètres d’infrastructure dynamiques.

Les fichiers spécifiques à un environnement (`production.yaml`, etc.) peuvent
être chargés en ajoutant une source supplémentaire dont le `path` est calculé
au démarrage à partir de la détection d’environnement de votre application.

## Sources personnalisées {#custom-sources}

Fournissez votre propre chargeur en étendant `ConfigLoaderService` ou en
implémentant `IConfigSource` accompagné d’une couche d’enregistrement.
L’interface de source et le chargeur se trouvent dans
`@omnitron-dev/titan/module/config/config-loader.service.ts`.

## Anti-patrons {#anti-patterns}

- **Secrets dans des fichiers versionnés sous Git.** `config/default.yaml`
  ne doit pas contenir de secrets de production. Utilisez des variables
  d’environnement ou un gestionnaire de secrets.
- **Chemins de configuration dynamiques issus d’entrées utilisateur.** Cela
  constitue une vulnérabilité d’injection de configuration. N’utilisez que des
  chemins statiques ou des valeurs provenant de sources de confiance.
- **Configuration monolithique volumineuse.** Un fichier `default.yaml` de
  500 lignes est difficile à appréhender. Découpez-le en fichiers par domaine et
  chargez-les individuellement.
