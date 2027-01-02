---
sidebar_position: 1
id: "fr/titan/configuration/overview"
slug: "/fr/docs/titan/configuration/overview"
title: "Gestion de la configuration"
description: "Configuration en couches, validée et rechargeable à chaud pour les applications Titan."
locale: "fr"
canonicalId: "titan/configuration/overview"
canonicalSha256: "3a4e9c654f12c5be"
---

# Gestion de la configuration {#configuration}

`ConfigModule` fait partie des services principaux chargés automatiquement avec chaque
application Titan (aux côtés de `LoggerModule` et du singleton `Netron` `NETRON_TOKEN`).
Désactivez-le avec `disableCoreModules: true` si vous devez fournir le vôtre.

Cette page constitue le point d'entrée. Retrouvez plus de détails dans :

- [Sources](./sources.md) — fichiers, env, argv, objets et sources distantes.
- [Validation](./validation.md) — vérification de la configuration par schéma au démarrage.
- [Rechargement à chaud](./hot-reload.md) — `ConfigWatcherService` et le callback `onChange`.

## Le modèle mental {#the-mental-model}

La configuration fonctionne **en couches** : plusieurs sources fusionnent en un seul
objet typé. Les sources suivantes remplacent les précédentes. L'ensemble peut
optionnellement être validé par un schéma Zod.

```typescript
import { ConfigModule } from '@omnitron-dev/titan/module/config';

@Module({
  imports: [
    ConfigModule.forRoot({
      schema: AppConfigSchema,
      sources: [
        { type: 'file', path: 'config/default.yaml' },
        { type: 'env',  prefix: 'APP_' },
      ],
      validateOnStartup: true,
      watchForChanges:   true,
    }),
  ],
})
class AppModule {}
```

`ConfigModule.forRoot` accepte également `defaults` (raccourci pour des valeurs par défaut en ligne),
`cache: { enabled, ttl }`, `global` et `environment`. Pour une initialisation asynchrone, utilisez
`ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })`, et
pour des sous-arbres fonctionnels typés, utilisez `ConfigModule.forFeature(name, schema)`.

> **Trois points d'attention concernant `ConfigModule` dans la version `v0.4.51` :**
> - `defaults` est **ignoré dès lors que `sources` est également fourni** — si vous passez
>   `sources`, placez plutôt `{ type: 'object', data: defaults }` en premier dans `sources`.
> - `ConfigModule.forRootAsync({ imports })` n'attache **pas** `imports` au
>   `DynamicModule` retourné — importez les modules requis par `inject` directement dans
>   votre module racine ou fonctionnel.
> - `ConfigModule.forFeature(name, schema)` enregistre son fournisseur de fabrique
>   asynchrone validé sous `createToken(\`Config:${name}\`)` (depuis
>   `@omnitron-dev/titan/nexus`) ; injectez donc ce jeton pour recevoir la tranche typée.

## Lecture de la configuration {#reading-config}

### Via `ConfigService` {#through-configservice}

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { ConfigService, CONFIG_SERVICE_TOKEN } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

  @Public()
  async findById(id: string) {
    const ttl = this.config.get<number>('cache.ttlMs', 60_000);
    // For schema-validated, default-populated reads, use getTyped():
    const cache = this.config.getTyped(CacheConfigSchema, 'cache');
    // …
  }
}
```

`get<T>(path, default?)` retourne la valeur au chemin pointé en utilisant le type
générique `<T>` fourni par l'appelant (elle n'est **pas** automatiquement typée à partir du
schéma Zod défini au niveau du module). Utilisez `getTyped<T>(schema, path?)` (ou
`ConfigModule.forFeature(name, schema)`) lorsque vous souhaitez la validation Zod,
des types de retour inférés et l'application des valeurs `.default()` / `.prefault()` de Zod.

### Via les décorateurs {#through-decorators}

```typescript
import { Service } from '@omnitron-dev/titan';
import { ConfigService, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@InjectConfig() private readonly config: ConfigService) {}
}
```

`@InjectConfig()` issu de `@omnitron-dev/titan/module/config` est un décorateur de
paramètre raccourci pour `@Inject(CONFIG_SERVICE_TOKEN)` — il injecte
**l'instance de `ConfigService`**, et non un objet de configuration brut. (Remarque :
`@omnitron-dev/titan/decorators` exporte un décorateur `@InjectConfig(path)` distinct
reposant sur le magasin de configuration interne de Nexus.)

:::warning{title="Décorateurs de configuration à métadonnées uniquement dans `v0.4.51`"}
`@Config`, `@ConfigSchema`, `@Configuration`, `@ConfigWatch`,
`@ConfigDefaults` et `@ConfigProvider` (un décorateur de méthode) issus de
`@omnitron-dev/titan/module/config` sont des ébauches à métadonnées uniquement dans la version `v0.4.51` et
ne sont **pas** reliés à `ConfigModule`, `ConfigService` ni à l'injection de dépendances Nexus (`@Config`
lit `this.__configService`, que rien ne définit, si bien qu'il s'évalue toujours à
`undefined`). Injectez toujours `ConfigService` via `@Inject(CONFIG_SERVICE_TOKEN)`
(ou `@InjectConfig()`) et abonnez-vous aux changements avec `config.onChange(...)`.
:::

## Pourquoi valider au démarrage {#why-validate-at-boot}

Disposer d'un schéma typé pour votre configuration signifie :

- **Une erreur de configuration échoue dès le démarrage**, et non lors du premier appel
  qui utilise la valeur incorrecte.
- **Lectures de sous-arbres typées** — `config.getTyped(CacheConfigSchema, 'cache')`
  et `ConfigModule.forFeature('cache', CacheConfigSchema)` retournent le type
  Zod inféré avec les valeurs par défaut appliquées.
- **La documentation vit dans le schéma** — les lecteurs savent quelle configuration
  l'application accepte simplement en lisant le schéma Zod.

## Quand utiliser quelle approche {#when-to-use-what}

| Approche | Quand l'utiliser |
| -------- | ---------------- |
| `ConfigService.get(path, default?)` | Lecture de clés individuelles ou de chemins de clés dynamiques |
| `ConfigService.getTyped(schema, path?)` | Lectures de sous-arbres typées et validées avec application des valeurs par défaut Zod |
| `ConfigModule.forFeature(name, schema)` | Fourniture d'une tranche de configuration fonctionnelle validée à un module |
| Constantes de compilation | Valeurs définies à la compilation qui ne varient pas selon l'environnement |

Pour les valeurs qui varient selon l'environnement, utilisez **toujours** la configuration —
coder en dur `localhost:5432` dans le code vous fige sur un seul déploiement.

## Pour aller plus loin {#read-on}

- [Sources](./sources.md) — chaque type de source et ce qu'il accepte.
- [Validation](./validation.md) — modèles de schémas et gestion
  des erreurs.
- [Rechargement à chaud](./hot-reload.md) — `ConfigWatcherService` et le
  callback `ConfigService.onChange()`.
