---
sidebar_position: 2
id: "fr/titan/decorators/lifecycle"
slug: "/fr/docs/titan/decorators/lifecycle"
title: "Décorateurs de cycle de vie"
description: "PostConstruct, PreDestroy — et quand privilégier les interfaces."
locale: "fr"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "4af71983f1b328a7"
---

# Décorateurs de cycle de vie {#lifecycle-decorators}

Les tâches de cycle de vie peuvent être déclarées de deux manières : en
implémentant les interfaces `OnInit` / `OnDestroy` (exportées depuis
`@omnitron-dev/titan` et `@omnitron-dev/titan/application`) et `OnStart` /
`OnStop` (exportées depuis `@omnitron-dev/titan/application`, et non depuis
le point d'entrée racine), ou en décorant des méthodes avec
`@PostConstruct` / `@PreDestroy`.

Le framework les traite de manière identique. Choisissez selon votre intention.

## `@PostConstruct()` {#postconstruct}

S'exécute après que le conteneur a construit l'instance, lors de la phase
`onInit` ordonnée selon les dépendances. Équivaut à implémenter
`OnInit.onInit()`.

```typescript
import { Service, PostConstruct } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService {
  @PostConstruct()
  async warm() {
    await this.cache.warm();
  }
}
```

Plusieurs méthodes `@PostConstruct` sur une même classe s'exécutent dans
leur ordre de déclaration.

## `@PreDestroy()` {#predestroy}

S'exécute lors de l'arrêt, pendant la phase `onDestroy`. Équivaut à
implémenter `OnDestroy.onDestroy()`.

```typescript
import { Service, PreDestroy } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService {
  @PreDestroy()
  async drain() {
    await this.queue.drain();
  }
}
```

Plusieurs méthodes `@PreDestroy` sur une même classe s'exécutent dans
leur ordre de déclaration. (C'est l'ordre de libération *entre
instances/modules* qui est inversé — les dépendants sont détruits avant
leurs dépendances — et non les différentes méthodes `@PreDestroy` au sein
d'une même classe.)

## Quand privilégier la forme par interface {#when-to-prefer-the-interface-form}

La forme par interface (`implements OnInit`) est recommandée pour :

- **Une logique de cycle de vie unique** — une méthode par phase, avec une
  signature imposée par le système de types.
- **API publique** — la classe déclare sa participation au cycle de vie
  dans sa signature de type, ce qui la rend explicite pour les lecteurs.
- **Prise en charge par les outils** — les IDE et le framework peuvent
  détecter l'interface et proposer une meilleure autocomplétion ainsi que
  des corrections rapides.

```typescript
import { Module, Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';
import type { IApplication } from '@omnitron-dev/titan/application';
import type { IModule } from '@omnitron-dev/titan/nexus';

// Providers run OnInit / OnDestroy (or @PostConstruct / @PreDestroy):
@Service('users@1.0.0')
class UsersService implements OnInit, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onDestroy() { await this.queue.drain(); }
}

// Modules (and app.onStart / app.onStop) run onStart / onStop:
@Module({ providers: [UsersService] })
class UsersModule implements IModule {
  readonly name = 'UsersModule';
  async onStart(_app: IApplication) { /* open listeners or background loops */ }
  async onStop(_app: IApplication)  { /* stop accepting work */ }
}
```

> **Les fournisseurs n'exécutent pas `onStart` / `onStop` :** Nexus DI
> n'invoque que `onInit()` / `initialize()` / `@PostConstruct` et
> `dispose()` / `onDestroy()` / `@PreDestroy` sur les fournisseurs `@Service`
> et `@Injectable`. Placez `onStart` / `onStop` sur les classes `@Module`
> (`IModule`) ou enregistrez-les via `app.onStart()` / `app.onStop()`.

## Quand privilégier les décorateurs {#when-to-prefer-decorators}

La forme par décorateur est utile lorsque :

- **Plusieurs méthodes de cycle de vie de même nature** — vous souhaitez
  exécuter deux actions distinctes lors de `onInit`, séparées pour plus
  de lisibilité :

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Modèles de mixins** — une classe de base souhaite disposer d'un
  comportement de cycle de vie sans obliger les sous-classes à implémenter
  une interface.

## Correspondance avec les phases du cycle de vie {#mapping-to-lifecycle-phases}

| Décorateur        | Interface équivalente | Propriétaire | Phase |
| ----------------- | --------------------- | ------------ | ----- |
| `@PostConstruct`  | `OnInit.onInit()`     | Fournisseurs (`@Injectable` / `@Service`) | `onInit` |
| —                 | `IModule.onStart(app)` / `app.onStart()` | Classes `@Module` & `Application` | `onStart` |
| —                 | `IModule.onStop(app)` / `app.onStop()`   | Classes `@Module` & `Application` | `onStop` |
| `@PreDestroy`     | `OnDestroy.onDestroy()` / `dispose()`    | Fournisseurs (`@Injectable` / `@Service`) | `onDestroy` |

Il n'existe pas de décorateur équivalent pour `onStart` / `onStop`, car ces
hooks appartiennent aux classes `@Module` (`IModule`) et à `Application`
(`app.onStart` / `app.onStop`), et non aux fournisseurs DI individuels.
Implémentez `IModule` sur la classe du module ou enregistrez des hooks
`app.onStart()` / `app.onStop()`.

## Anti-patrons {#anti-patterns}

- **Mélanger décorateurs et interfaces sur une même classe.** Pour la
  phase d'initialisation, les deux ne sont *pas* cumulatifs : si une classe
  possède au moins une méthode `@PostConstruct`, le conteneur exécute ces
  méthodes et **ignore** `onInit()`. Ne comptez pas sur l'exécution des
  deux — choisissez un seul style par classe.
- **Décorateurs de cycle de vie sur des méthodes privées.** Ils
  fonctionnent — mais l'intention manque de clarté. Le comportement lié au
  cycle de vie fait partie du contrat public de la classe, même si la
  méthode est privée.
- **Logique de cycle de vie dans des méthodes classiques.** Appeler
  `await this.warmCache()` depuis un constructeur ou depuis un
  `setImmediate` différé contourne les garanties d'ordonnancement du
  framework. Utilisez le hook approprié.
