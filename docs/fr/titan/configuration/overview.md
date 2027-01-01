---
sidebar_position: 1
id: "fr/titan/configuration/overview"
slug: "/fr/docs/titan/configuration/overview"
title: "Gestion de la configuration"
description: "Configuration en couches, validée et rechargeable à chaud pour les applications Titan."
locale: "fr"
canonicalId: "titan/configuration/overview"
canonicalSha256: "958386782e4de57f"
---

# Gestion de la configuration {#configuration}

`ConfigModule` est l'un des deux modules principaux chargés automatiquement avec chaque
application Titan (l'autre étant `LoggerModule`). Désactivez ce comportement avec
`disableCoreModules: true` si vous devez fournir les vôtres.

Voici le point d'entrée. Plus de détails dans :

- [Sources](./sources.md) — fichiers, env, argv, objets, sources distantes.
- [Validation](./validation.md) — configuration vérifiée par schéma au démarrage.
- [Rechargement à chaud](./hot-reload.md) — `ConfigWatcherService` et le rappel `onChange`.

## Le modèle mental {#the-mental-model}

La configuration fonctionne **en couches** : plusieurs sources fusionnent en un seul
objet typé. Les sources ultérieures remplacent les précédentes. Le tout est éventuellement
validé par un schéma Zod.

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

`ConfigModule.forRoot` accepte également `defaults` (raccourci pour les valeurs par défaut en ligne),
`cache: { enabled, ttl }`, `global` et `environment`. Pour une configuration asynchrone, utilisez
`ConfigModule.forRootAsync({ useFactory, inject?, imports?, global? })`, et
pour les sous-arbres typés par fonctionnalité, utilisez `ConfigModule.forFeature(name, schema)`.

## Lire la configuration {#reading-config}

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

`get<T>(path, default?)` renvoie la valeur au chemin pointé en utilisant le
paramètre générique `<T>` fourni par l'appelant (elle n'est **pas** typée automatiquement à partir du
schéma Zod défini au niveau du module). Utilisez `getTyped<T>(schema, path?)` (ou
`ConfigModule.forFeature(name, schema)`) lorsque vous souhaitez appliquer la validation Zod,
les types de retour inférés et les valeurs `.default()` / `.prefault()` de Zod.

### Via les décorateurs {#through-decorators}

```typescript
import { Service } from '@omnitron-dev/titan';
import { ConfigService, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  constructor(@InjectConfig() private readonly config: ConfigService) {}
}
```

`@InjectConfig()` de `@omnitron-dev/titan/module/config` est un décorateur de paramètre
raccourci pour `@Inject(CONFIG_SERVICE_TOKEN)` — il injecte l'**instance de `ConfigService`**,
et non un objet de configuration brut. (Remarque :
`@omnitron-dev/titan/decorators` exporte un décorateur `@InjectConfig(path)` distinct
adossé au store de configuration interne de Nexus.)

:::warning{title="Décorateurs de configuration uniquement basés sur les métadonnées dans `v0.4.46`"}
`@Config`, `@ConfigSchema`, `@Configuration`, `@ConfigWatch`,
`@ConfigDefaults` et `@ConfigProvider` (un décorateur de méthode) issus de
`@omnitron-dev/titan/module/config` sont des stubs uniquement basés sur les métadonnées dans `v0.4.46` et
ne sont **pas** reliés à `ConfigModule`, `ConfigService` ou à l'injection de dépendances Nexus (`@Config`
lit `this.__configService`, que rien ne définit, il s'évalue donc toujours à
`undefined`). Injectez toujours `ConfigService` via `@Inject(CONFIG_SERVICE_TOKEN)`
(ou `@InjectConfig()`) et abonnez-vous aux changements avec `config.onChange(...)`.
:::

## Pourquoi valider au démarrage {#why-validate-at-boot}

Disposer d'un schéma typé pour votre configuration signifie :

- **Une erreur de configuration fait échouer le démarrage**, et non le premier appel
  qui a besoin de la mauvaise valeur.
- **Des lectures typées de sous-arbres** — `config.getTyped(CacheConfigSchema, 'cache')`
  et `ConfigModule.forFeature('cache', CacheConfigSchema)` renvoient le
  type Zod inféré avec les valeurs par défaut appliquées.
- **La documentation vit dans le schéma** — les lecteurs savent quelle configuration
  l'application accepte en lisant le schéma Zod.

## Quand utiliser quelle approche {#when-to-use-what}

| Approche | Quand l'utiliser |
| -------- | ---------------- |
| `ConfigService.get(path, default?)` | Lire des clés individuelles ou des chemins de clés dynamiques |
| `ConfigService.getTyped(schema, path?)` | Lectures validées et typées de sous-arbres avec valeurs par défaut Zod appliquées |
| `ConfigModule.forFeature(name, schema)` | Fournir une tranche de configuration fonctionnelle validée à un module |
| Constantes de compilation | Valeurs définies à la compilation qui ne varient pas selon l'environnement |

Pour les valeurs qui changent selon l'environnement, utilisez **toujours** la configuration —
coder en dur `localhost:5432` dans le code vous lie à un seul déploiement.

## Pour aller plus loin {#read-on}

- [Sources](./sources.md) — chaque type de source et ce qu'il accepte.
- [Validation](./validation.md) — modèles de schémas et gestion des
  erreurs.
- [Rechargement à chaud](./hot-reload.md) — `ConfigWatcherService` et le
  rappel `ConfigService.onChange()`.
