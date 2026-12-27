---
sidebar_position: 1
id: "fr/titan/configuration/overview"
slug: "/fr/docs/titan/configuration/overview"
title: "Vue d'ensemble de la configuration"
description: "Configuration en couches, validée et rechargeable à chaud pour les applications Titan."
locale: "fr"
canonicalId: "titan/configuration/overview"
canonicalSha256: "c0bf5c65f3708429"
---

# Configuration {#configuration}

`ConfigModule` est l'un des deux modules principaux chargés automatiquement
avec chaque application Titan (l'autre étant `LoggerModule`).
Désactivez-les avec `disableCoreModules: true` si vous devez fournir les
vôtres.

Ceci est le point d'entrée. Détails dans :

- [Sources](./sources.md) — fichiers, variables d'environnement, argv, objets, sources distantes.
- [Validation](./validation.md) — configuration vérifiée par schéma au démarrage.
- [Rechargement à chaud](./hot-reload.md) — `ConfigWatcherService` et le rappel `onChange`.

## Le modèle mental {#the-mental-model}

La configuration est **en couches** : plusieurs sources fusionnent en un
unique objet typé. Les sources ultérieures remplacent les précédentes.
Elle peut être validée par un schéma Zod.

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
    // …
  }
}
```

`get<T>(path, default?)` renvoie la valeur typée située au chemin pointé.
La valeur par défaut est renvoyée si la clé est absente.

### Via les décorateurs {#through-decorators}

```typescript
import { Config, InjectConfig } from '@omnitron-dev/titan/module/config';

@Service({ name: 'Users' })
class UsersService {
  @Config('cache.ttlMs', 60_000)
  private readonly cacheTtl!: number;

  @InjectConfig()
  private readonly fullConfig!: AppConfig;
}
```

`@Config(path, default?)` injecte une valeur spécifique. `@InjectConfig()`
injecte l'objet de configuration complet.

Décorateurs de configuration supplémentaires :

| Décorateur                 | Effet                                                                                 |
| -------------------------- | ------------------------------------------------------------------------------------- |
| `@ConfigSchema(schema)`    | Schéma Zod au niveau de la classe pour le sous-arbre de configuration de cette classe |
| `@Configuration(prefix?)`  | Lie une classe à un préfixe de configuration (remplit automatiquement les champs)     |
| `@ConfigWatch(path)`       | Exécute la méthode lorsque le chemin surveillé change                                 |
| `@ConfigDefaults({...})`   | Fournit des valeurs par défaut au niveau de la classe                                 |
| `@ConfigProvider(name)`    | Marque une classe comme fournisseur de configuration personnalisé                     |

## Pourquoi valider au démarrage {#why-validate-at-boot}

Un schéma typé pour votre configuration garantit :

- **Une erreur de configuration échoue dès le démarrage**, et non lors
  du premier appel ayant besoin de la valeur incorrecte.
- **La sûreté de typage dans le code** — `config.get('database.url')`
  renvoie le type défini par le schéma, et non `string | undefined`.
- **La documentation vit dans le schéma** — les lecteurs savent exactement
  quelle configuration l'application accepte en lisant le schéma Zod.

## Quand utiliser quelle approche {#when-to-use-what}

| Approche                   | Quand l'utiliser                                                            |
| -------------------------- | --------------------------------------------------------------------------- |
| `ConfigService.get(path)`  | Lecture de plusieurs clés indépendantes ; chemins de clés dynamiques        |
| `@Config(path, default?)`  | Une classe n'a besoin que d'une ou deux valeurs précises                    |
| `@Configuration(prefix)`   | Une classe représente une *vue typée* d'un sous-arbre de configuration      |
| Constantes de compilation  | Valeurs définies à la compilation qui ne varient pas selon l'environnement  |

Pour les valeurs qui changent selon l'environnement, utilisez **toujours**
la configuration — écrire `localhost:5432` en dur dans le code vous fige
sur un seul déploiement.

## Pour aller plus loin {#read-on}

- [Sources](./sources.md) — chaque type de source et ce qu'il accepte.
- [Validation](./validation.md) — modèles de schémas et gestion des
  erreurs.
- [Rechargement à chaud](./hot-reload.md) — `ConfigWatcherService` et
  le rappel `ConfigService.onChange()`.
