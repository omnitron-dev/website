---
sidebar_position: 2
id: "fr/titan/decorators/lifecycle"
slug: "/fr/docs/titan/decorators/lifecycle"
title: "Décorateurs de cycle de vie"
description: "PostConstruct, PreDestroy — et quand privilégier les interfaces."
locale: "fr"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "0e22b7c69adee179"
---

# Décorateurs de cycle de vie {#lifecycle-decorators}

Les tâches de cycle de vie peuvent être déclarées de deux façons : en implémentant les interfaces `OnInit` / `OnStart` / `OnStop` / `OnDestroy`, ou en décorant des méthodes avec `@PostConstruct` / `@PreDestroy`.

Le framework les traite à l'identique. Choisissez selon votre intention.

## `@PostConstruct()` {#postconstruct}

S'exécute après que le conteneur a construit l'instance, durant la phase `onInit` ordonnée selon les dépendances. Équivalent à l'implémentation de `OnInit.onInit()`.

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

Plusieurs méthodes `@PostConstruct` sur une même classe s'exécutent dans leur ordre de déclaration.

## `@PreDestroy()` {#predestroy}

S'exécute lors de l'arrêt, durant la phase `onDestroy`. Équivalent à l'implémentation de `OnDestroy.onDestroy()`.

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

Plusieurs méthodes `@PreDestroy` sur une même classe s'exécutent dans leur ordre de déclaration. (C'est l'ordre de libération *entre les instances et les modules* qui est inversé — les dépendants sont détruits avant leurs dépendances — et non les différentes méthodes `@PreDestroy` au sein d'une même classe.)

## Quand privilégier la forme par interface {#when-to-prefer-the-interface-form}

La forme par interface (`implements OnInit`) est recommandée pour :

- **Un travail de cycle de vie à responsabilité unique** — une méthode par phase, avec une signature garantie par le système de types.
- **L'API publique** — la classe déclare sa participation au cycle de vie dans sa signature de type, ce qui la rend explicite pour les lecteurs.
- **La prise en charge par les outils** — les IDE et le framework peuvent détecter l'interface et proposer une meilleure autocomplétion ou des corrections rapides.

```typescript
import { Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService implements OnInit, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onDestroy() { await this.queue.drain(); }
}
```

## Quand privilégier les décorateurs {#when-to-prefer-decorators}

La forme par décorateur est utile lorsque :

- **Plusieurs méthodes de cycle de vie de même nature** — vous souhaitez que deux actions se produisent lors de `onInit`, séparées pour plus de lisibilité :

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Modèles de mixin** — une classe de base souhaite intégrer un comportement de cycle de vie sans contraindre ses sous-classes à implémenter une interface.

## Correspondance avec les phases de cycle de vie {#mapping-to-lifecycle-phases}

| Décorateur        | Interface équivalente   | Phase       |
| ----------------- | ----------------------- | ----------- |
| `@PostConstruct`  | `OnInit.onInit()`       | `onInit`    |
| —                 | `OnStart.onStart()`     | `onStart`   |
| —                 | `OnStop.onStop()`       | `onStop`    |
| `@PreDestroy`     | `OnDestroy.onDestroy()` | `onDestroy` |

Il n'existe pas d'équivalent par décorateur pour `onStart` / `onStop`, car la distinction entre `onInit`/`onStart` et `onStop`/`onDestroy` est sémantiquement importante — le framework vous incite à choisir par phase, et l'interface impose ce choix.

Pour les tâches `onStart` / `onStop`, implémentez l'interface.

## Anti-modèles {#anti-patterns}

- **Mélanger décorateurs et interfaces sur une même classe.** Pour la phase d'initialisation, les deux ne sont *pas* additifs : si une classe possède une méthode `@PostConstruct`, le conteneur exécute ces décorateurs et **ignore** `onInit()`. Ne comptez pas sur l'exécution des deux — choisissez un seul style par classe.
- **Placer des décorateurs de cycle de vie sur des méthodes privées.** Cela fonctionne, mais l'intention manque de clarté. Le travail de cycle de vie fait partie du contrat public de la classe, même si la méthode est privée.
- **Exécuter du travail de cycle de vie dans des méthodes ordinaires.** Appeler `await this.warmCache()` depuis un constructeur ou depuis un `setImmediate` différé contourne les garanties d'ordonnancement du framework. Utilisez le hook approprié.
