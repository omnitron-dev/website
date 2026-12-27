---
sidebar_position: 1
id: "fr/titan/modules-system/defining-modules"
slug: "/fr/docs/titan/modules-system/defining-modules"
title: "Définition des modules"
description: "L'unité de composition dans Titan — ce qu'est un module, comment il se compose et comment bien le concevoir."
locale: "fr"
canonicalId: "titan/modules-system/defining-modules"
canonicalSha256: "3d04a36975e5d779"
---

# Définition des modules {#defining-modules}

Un module est l'unité de composition dans Titan. Il s'agit d'une classe
dotée d'un décorateur `@Module` qui déclare trois ensembles :

- **`providers`** — ce que ce module *fournit* au conteneur.
- **`imports`** — ce dont ce module *dépend* en provenance d'autres modules.
- **`exports`** — ce que ce module *expose* aux modules qui l'importent.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

C'est toute l'interface de la plupart des modules.

## La règle de visibilité {#the-visibility-rule}

Un fournisseur est visible par :

1. **Les autres fournisseurs du même module** — toujours.
2. **Les fournisseurs des modules qui importent ce module** — uniquement
   si le fournisseur figure dans `exports`.

Un fournisseur présent dans `providers` mais absent de `exports` est
**privé au module**. Il peut être injecté par les services de ce module,
mais un autre module qui importe celui-ci ne peut pas le voir.

```typescript
@Module({
  providers: [
    UsersService,         // exported below — public
    UsersRepository,      // not exported — private to this module
    UsersValidator,       // not exported — private
  ],
  exports: [UsersService],
})
export class UsersModule {}
```

C'est la même règle d'encapsulation que vous offrent les modules dans
tout système modulaire. Servez-vous-en. Un module qui exporte tout est
plus difficile à refactoriser qu'un module qui n'exporte que son
interface publique.

## La règle de composition {#the-composition-rule}

`imports` est transitif dans un seul sens : si `A` importe `B`, alors
`A` peut utiliser les exports de `B`. En revanche, il n'est **pas**
transitif à travers les niveaux — si `A` importe `B` et que `B` importe
`C`, alors `A` ne voit pas automatiquement les exports de `C`, à moins
que `B` ne les réexporte.

```typescript
@Module({
  imports: [LoggerModule, ConfigModule],
  exports: [LoggerModule],   // re-export so importers of MyModule see LoggerModule too
})
export class MyModule {}
```

Réexportez lorsque vous souhaitez *intégrer* une dépendance dans votre
contrat public. Sinon, les modules importateurs doivent importer
directement ce dont ils ont besoin.

## Un exemple complet {#a-complete-example}

```typescript
import { Module, Service, Injectable, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { LoggerModule, type LoggerService } from '@omnitron-dev/titan/module/logger';
import { ConfigModule, type ConfigService } from '@omnitron-dev/titan/module/config';

@Injectable()
class UsersRepository {
  constructor(private readonly config: ConfigService) {}
  async findById(id: string) { /* … */ }
}

@Service('users@1.0.0')
class UsersService {
  constructor(
    private readonly repo: UsersRepository,
    private readonly logger: LoggerService,
  ) {}

  @Public()
  async findById(id: string) {
    this.logger.info('findById', { id });
    return this.repo.findById(id);
  }
}

@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

Lisez la structure de haut en bas :

- `UsersRepository` est privé au module. Il reçoit un `ConfigService`
  injecté (visible car nous avons importé `ConfigModule`).
- `UsersService` est exporté. Il dépend de `UsersRepository` (même
  module) et de `LoggerService` (importé).
- `UsersModule` exporte `UsersService` afin que d'autres modules qui
  importent `UsersModule` puissent l'injecter.

## Le module racine {#the-root-module}

Un module est particulier : celui que vous passez à `Application.create`.
C'est la **racine**. Les `imports` transitifs du module racine forment
l'ensemble du conteneur.

Un module racine n'a généralement aucun fournisseur qui lui soit propre —
il se contente de composer les autres :

```typescript
@Module({
  imports: [
    AuthModule.forRoot({ jwt: { secret: env.JWT_SECRET } }),
    DatabaseModule.forRoot({ url: env.DATABASE_URL }),
    UsersModule,
    OrdersModule,
    PaymentsModule,
  ],
})
export class AppModule {}

const app = await Application.create(AppModule);
```

C'est une convention forte. Elle signifie que le module racine est le
« manifeste » de votre application — ouvrez `AppModule` et vous voyez de
quoi l'application est constituée.

## Modules statiques et modules dynamiques {#static-vs-dynamic-modules}

L'exemple ci-dessus est un **module statique** — sa structure est fixe
et déclarée au moment de la définition de la classe. La plupart des
modules de votre base de code seront statiques.

Un **module dynamique** est créé par une méthode statique `forRoot()` /
`forFeature()` qui renvoie un `DynamicModule`. Les modules dynamiques
acceptent une configuration :

```typescript
DatabaseModule.forRoot({ url: env.DATABASE_URL, dialect: 'postgres' })
```

Consultez [Modules dynamiques](./dynamic-modules.md) pour plus de détails.

## Identité d'un module {#module-identity}

Les modules sont identifiés par **référence de classe**, et non par nom.
Importer deux fois la même classe de module est sans effet ; le
framework déduplique. Importer deux classes *différentes* qui exportent
toutes deux la même classe de fournisseur constitue un conflit — le
conteneur lèvera une erreur claire au moment de l'enregistrement.

Cela signifie que vous ne pouvez pas avoir deux `UsersModule` dans la
même application. Si vous souhaitez composer deux services sans lien
entre eux qui gèrent tous deux des « utilisateurs », donnez des noms
différents aux modules.

## Bien concevoir {#designing-well}

Quelques règles empiriques qui portent leurs fruits à mesure que la base
de code grandit :

### Un module par contexte borné {#one-module-per-bounded-context}

Regroupez les services selon le concept métier qu'ils servent, et non
selon la couche technique. `UsersModule` contient `UsersService`,
`UsersRepository` et `UsersValidator`. Il ne contient **pas**
`EmailService`, même si le module utilisateurs envoie des e-mails de
bienvenue — cela va dans `NotificationsModule`, que `UsersModule`
importe.

Un module qui dépasse 5 à 10 fournisseurs correspond généralement à deux
modules déguisés en un seul. Scindez-le.

### Gardez `exports` minimal {#keep-exports-minimal}

Si un fournisseur n'a pas besoin d'être visible en dehors du module, ne
l'exportez pas. Des surfaces d'export plus réduites sont plus faciles à
refactoriser.

### Évitez les imports circulaires {#avoid-circular-imports}

Si `A` importe `B` et que `B` importe `A`, les deux modules doivent être
restructurés. Le framework le détectera au démarrage et lèvera une
erreur indiquant clairement le chemin du cycle. Solutions courantes :

- Extraire un troisième module dont `A` et `B` dépendent tous deux.
- Utiliser une interface partagée dans un module distinct que tous deux
  implémentent.

Consultez [Dépendances circulaires](../di/circular-dependencies.md).

### Regroupez les modules d'infrastructure associés avec `forRoot` {#bundle-related-infra-modules-with-forroot}

`AuthModule.forRoot({ jwt: { … } })` vaut mieux que de demander à chaque
appelant de câbler lui-même `JwtSigner` et `JwtVerifier`. Fournissez un
point d'entrée de haut niveau qui compose les fournisseurs de bas niveau.
