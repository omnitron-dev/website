---
sidebar_position: 2
id: "fr/titan/application/lifecycle"
slug: "/fr/docs/titan/application/lifecycle"
title: "Cycle de vie"
description: "OnInit, OnStart, OnStop, OnDestroy — quand chaque hook se déclenche, dans quel ordre et quoi y placer."
locale: "fr"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "b5ea167e2bb3a0c1"
---

# Cycle de vie {#lifecycle}

Chaque fournisseur dans le conteneur a la possibilité de participer au
cycle de vie de l'application. Quatre interfaces de hooks, déclenchées
dans l'ordre des dépendances, avec des contrats typés.

## Les quatre hooks {#the-four-hooks}

| Interface     | Méthode           | Se déclenche quand                                                                   |
| ------------- | ----------------- | ------------------------------------------------------------------------------------ |
| `OnInit`      | `onInit()`        | Après que le conteneur a résolu le fournisseur ; avant `onStart`                     |
| `OnStart`     | `onStart()`       | Après la fin de tous les `onInit` ; une fois que l'application passe à l'état d'exécution |
| `OnStop`      | `onStop()`        | Lors de l'exécution de `app.stop()` ; ordre **inverse** des dépendances              |
| `OnDestroy`   | `onDestroy()`     | Phase de nettoyage finale ; après `onStop`                                           |

Le diagramme ci-dessous montre les phases des hooks par rapport à l'axe
public `ApplicationState` (`created → starting → started → stopping →
stopped`, plus `failed`). `onInit` s'exécute pendant la transition
`starting` (principalement lors de l'initialisation immédiate — voir
[Amorçage](./bootstrap.md)) :

```mermaid
stateDiagram-v2
  [*] --> Created: Application.create()
  Created --> Starting: app.start()
  Starting --> Started: onInit then onStart (dep order)
  Started --> Stopping: app.stop() | signal
  Stopping --> Stopped: onStop (reverse) + onDestroy
  Stopped --> [*]
  Starting --> Failed: hook throws
  Started --> Failed: uncaught
  Failed --> [*]
```

```typescript
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';
```

N'implémentez que ceux dont vous avez besoin. Un fournisseur sans aucun
hook convient parfaitement : il est construit et utilisé, et aucun code de
cycle de vie ne s'exécute pour lui.

## Quand utiliser chaque hook {#when-to-use-which}

- **`onInit`** — tâches produisant un état dont dépendent les
  *consommateurs de votre constructeur*. Préchauffage du cache, validation
  de schéma, précompilation de décodeur. S'exécute avant que tout service
  dépendant de vous ne puisse terminer *son* `onInit`.
- **`onStart`** — tâches ouvrant des ressources externes ou démarrant une
  activité en arrière-plan. Pool de connexions à la base de données,
  client Redis, enregistrement de tâches planifiées, observateur de
  fichiers.
- **`onStop`** — fermer ce que `onStart` a ouvert. Drainer les tâches en
  cours. Annuler les minuteurs.
- **`onDestroy`** — nettoyage final. Vider les tampons (*flush*). Écrire
  le dernier état sur disque. **Ne démarrez aucune nouvelle tâche ici.**

## Signatures des hooks {#hook-signatures}

```typescript
import { Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';

@Service({ name: 'Users', version: '1.0.0' })
export class UsersService
  implements OnInit, OnStart, OnStop, OnDestroy
{
  async onInit(): Promise<void> {
    await this.cache.warm();
  }

  async onStart(): Promise<void> {
    await this.db.connect();
  }

  async onStop(): Promise<void> {
    await this.db.disconnect();
  }

  async onDestroy(): Promise<void> {
    await this.metricsBuffer.flush();
  }
}
```

Les quatre méthodes peuvent être `async`. Le framework attend chacune
d'elles. Leurs signatures sont `() => void | Promise<void>`.

## Hooks marqués par décorateurs {#decorator-marked-hooks}

Les équivalents sous forme de décorateurs pour `OnInit` et `OnDestroy`
sont `@PostConstruct` et `@PreDestroy` :

```typescript
import { Service, PostConstruct, PreDestroy } from '@omnitron-dev/titan';

@Service({ name: 'Users' })
export class UsersService {
  @PostConstruct()
  async warm() { /* runs once, after construction */ }

  @PreDestroy()
  async drain() { /* runs once, during destruction */ }
}
```

`@PostConstruct` est équivalent à `OnInit.onInit()` ; `@PreDestroy` est
équivalent à `OnDestroy.onDestroy()`. Pour `OnStart` et `OnStop`,
implémentez la forme par interface — il n'existe pas d'équivalents en
décorateurs, ce qui est délibéré (la frontière démarrage/arrêt est
sémantiquement distincte et l'interface impose ce choix).

## Garanties d'ordre des dépendances {#dependency-order-guarantees}

Soit :

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

L'ordre du cycle de vie est le suivant :

| Phase       | Ordre                                                                 |
| ----------- | --------------------------------------------------------------------- |
| `onInit`    | `A`, puis `B` et `D` en parallèle, puis `C`                           |
| `onStart`   | Identique à `onInit`                                                  |
| `onStop`    | `C`, puis `B` et `D` en parallèle, puis `A`                           |
| `onDestroy` | Ordre inverse ; coordination par phases — voir [Arrêt](./shutdown.md) |

**Garantie.** Votre méthode `onInit` ne sera pas appelée tant que chaque
fournisseur dont dépend votre constructeur n'aura pas terminé son
`onInit`. Votre méthode `onStop` sera appelée avant que tout fournisseur
dont dépend votre constructeur ne voie son `onStop` appelé.

## Sémantique en cas d'échec {#failure-semantics}

- **Échec dans `onInit` ou `onStart`** — le démarrage est interrompu. Les
  modules ayant déjà terminé `onStart` sont annulés via leur `onStop` dans
  l'ordre inverse, le conteneur est libéré, l'application passe à l'état
  `Failed` et `start()` rejette avec l'erreur d'origine (les échecs de
  modules sont encapsulés avec le nom du module et la phase qui a échoué).
- **Échec dans `onStop`** — l'arrêt se poursuit. L'échec est journalisé
  avec le nom du fournisseur défaillant ; le `onStop` du fournisseur
  suivant s'exécute. Un échec de `onStop` ne doit pas laisser à l'abandon
  les ressources détenues par d'autres fournisseurs.
- **Échec dans `onDestroy`** — identique à `onStop`. L'arrêt par phases
  dispose de toute façon d'un délai d'expiration strict ; voir
  [Arrêt](./shutdown.md).

## Hooks de cycle de vie au niveau de l'application {#application-level-lifecycle-hooks}

L'interface `IApplication` expose également des méthodes
d'enregistrement simples pour des hooks ponctuels (non liés à un
fournisseur) :

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Ils sont utiles pour une configuration au niveau de l'application qui
n'appartient à aucun module en particulier (par exemple, la liaison d'un
SDK tiers).

## Anti-patrons {#anti-patterns}

- **Boucles d'attente active (*sleep loops*) dans les hooks de cycle de vie.**
  Si vous vous surprenez à écrire `while (!this.ready) await sleep(100)`,
  vous inversez la dépendance. Faites en sorte que l'élément qui produit
  cet état prêt soit une dépendance de ce fournisseur ; le framework le
  séquencera pour vous.
- **État inter-fournisseurs dans `onInit`.** Lire l'état d'un autre
  fournisseur pendant `onInit` constitue un comportement indéfini —
  l'autre fournisseur peut ne pas avoir encore terminé son propre
  `onInit`. Utilisez `onStart` pour l'état inter-fournisseurs si
  nécessaire.
- **Lever une exception pour des conditions pouvant être réessayées.** Une
  erreur levée interrompt le démarrage. Si une base de données est
  brièvement indisponible au lancement, il est préférable que `onStart`
  réessaie avec un délai progressif (*backoff*) (utilisez l'assistant
  `computeBackoff` dans `utils/backoff`), plutôt que de faire planter le
  processus.
- **Oublier `onStop`.** Tout ce que vous avez ouvert dans `onStart` doit
  être fermé dans `onStop`. Le framework ne peut pas libérer les
  descripteurs de fichiers, les sockets ou les handles de minuteurs à
  votre place.
