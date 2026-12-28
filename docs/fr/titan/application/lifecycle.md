---
sidebar_position: 2
id: "fr/titan/application/lifecycle"
slug: "/fr/docs/titan/application/lifecycle"
title: "Cycle de vie"
description: "OnInit, OnStart, OnStop, OnDestroy — quand chaque hook s'exécute, dans quel ordre et quoi y placer."
locale: "fr"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "c0e808edbfef529f"
---

# Cycle de vie {#lifecycle}

Chaque fournisseur (*provider*) du conteneur a la possibilité de participer au
cycle de vie de l'application. Quatre interfaces de hook sont déclenchées dans
l'ordre des dépendances, avec des contrats typés.

## Les quatre hooks {#the-four-hooks}

| Interface     | Méthode           | Se déclenche quand                                                            |
| ------------- | ----------------- | ----------------------------------------------------------------------------- |
| `OnInit`      | `onInit()`        | Après que le conteneur a résolu le fournisseur ; avant `onStart`              |
| `OnStart`     | `onStart()`       | Après l'exécution de tous les `onInit` ; une fois que l'application passe à l'état actif |
| `OnStop`      | `onStop()`        | Lorsque `app.stop()` s'exécute ; dans l'ordre **inverse** des dépendances     |
| `OnDestroy`   | `onDestroy()`     | Phase de nettoyage finale ; après `onStop`                                    |

Le diagramme ci-dessous présente les phases des hooks par rapport à l'axe public
`ApplicationState` (`created → starting → started → stopping →
stopped`, ainsi que `failed`). `onInit` s'exécute pendant la transition
`starting` (principalement lors de l'initialisation anticipée — voir [Amorçage](./bootstrap.md)) :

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

N'implémentez que ceux dont vous avez besoin. Un fournisseur sans aucun hook convient
parfaitement : il est construit et utilisé normalement, sans exécution de code de cycle de vie.

## Quand utiliser chaque hook {#when-to-use-which}

- **`onInit`** — tâches produisant un état dont dépendent *les consommateurs de votre
  constructeur*. Préchauffage de cache, validation de schéma, précompilation de
  décodeurs. S'exécute avant que tout service dépendant de vous ne puisse terminer
  *son* propre `onInit`.
- **`onStart`** — tâches ouvrant des ressources externes ou démarrant une activité
  en arrière-plan. Pool de connexions à la base de données, client Redis,
  enregistrement de tâches planifiées, observateur de fichiers (*file watcher*).
- **`onStop`** — fermer ce que `onStart` a ouvert. Drainer les tâches en cours
  d'exécution. Annuler les minuteurs (*timers*).
- **`onDestroy`** — nettoyage final. Vider les tampons (*buffers*). Écrire le dernier
  état sur disque. **Ne démarrez aucun nouveau traitement ici.**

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

Les quatre méthodes peuvent être `async`. Le framework attend la résolution de chacune.
Leurs signatures sont `() => void | Promise<void>`.

## Hooks basés sur des décorateurs {#decorator-marked-hooks}

Les équivalents sous forme de décorateurs de `OnInit` et `OnDestroy` sont
`@PostConstruct` et `@PreDestroy` :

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

`@PostConstruct` est équivalent à `OnInit.onInit()` ; `@PreDestroy`
est équivalent à `OnDestroy.onDestroy()`. Pour `OnStart` et `OnStop`,
implémentez la forme par interface — il n'existe pas d'équivalent en décorateur,
ce qui est délibéré (la frontière démarrage/arrêt est sémantiquement distincte et
l'interface impose ce choix).

## Garanties liées à l'ordre des dépendances {#dependency-order-guarantees}

Soit la configuration suivante :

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

**Garantie.** Votre méthode `onInit` ne sera pas appelée tant que chaque fournisseur
dont dépend votre constructeur n'aura pas terminé son `onInit`. Votre méthode `onStop`
sera appelée avant que `onStop` ne soit appelé sur l'un des fournisseurs dont dépend
votre constructeur.

## Sémantique en cas d'échec {#failure-semantics}

- **Échec dans `onInit` ou `onStart`** — le démarrage est interrompu. Les modules
  ayant déjà terminé `onStart` sont annulés via leur `onStop` dans l'ordre inverse,
  le conteneur est libéré, l'application passe à l'état `Failed` et `start()` rejette
  avec l'erreur d'origine (les échecs de module sont encapsulés avec le nom du module
  et la phase ayant échoué).
- **Échec dans `onStop`** — l'arrêt se poursuit. L'échec est journalisé avec le nom
  du fournisseur défaillant ; la méthode `onStop` du fournisseur suivant s'exécute.
  Un échec de `onStop` ne doit pas bloquer la libération des ressources détenues par
  d'autres fournisseurs.
- **Échec dans `onDestroy`** — identique à `onStop`. Quoi qu'il en soit, l'arrêt par
  phases dispose d'un délai d'expiration strict ; voir [Arrêt](./shutdown.md).

## Hooks de cycle de vie au niveau de l'application {#application-level-lifecycle-hooks}

L'interface `IApplication` expose également des méthodes d'enregistrement simples
pour des hooks ponctuels (non liés à un fournisseur) :

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Elles sont utiles pour une configuration au niveau de l'application qui n'appartient
à aucun module particulier (par exemple, la liaison d'un SDK tiers).

## Pratiques à éviter {#anti-patterns}

- **Boucles d'attente active dans les hooks de cycle de vie.** Si vous vous surprenez
  à écrire `while (!this.ready) await sleep(100)`, vous inversez la dépendance. Faites
  en sorte que ce qui produit cet état prêt soit une dépendance de ce fournisseur ; le
  framework se chargera de l'ordonnancer pour vous.
- **Accès à l'état d'un autre fournisseur dans `onInit`.** Lire l'état d'un autre
  fournisseur pendant `onInit` constitue un comportement indéfini — l'autre fournisseur
  n'a peut-être pas encore terminé son propre `onInit`. Utilisez `onStart` pour accéder
  à un état inter-fournisseurs si vous y êtes contraint.
- **Lever une exception pour des conditions réessayables.** Une erreur levée interrompt
  le démarrage. Si une base de données est brièvement indisponible au démarrage, il est
  préférable que `onStart` réessaie avec un délai exponentiel (utilisez l'utilitaire
  `computeBackoff` dans `@omnitron-dev/titan/utils`) plutôt que de faire planter le
  processus.
- **Coordination autonome de l'arrêt.** Lorsque vous exécutez des workers en dehors
  de `Application`, utilisez directement `LifecycleController` depuis
  `@omnitron-dev/titan/lifecycle` — voir
  [Arrêt progressif](./shutdown.md#standalone-lifecycle-controller).
- **Oublier `onStop`.** Tout ce que vous avez ouvert dans `onStart` doit être fermé
  dans `onStop`. Le framework ne peut pas libérer les descripteurs de fichiers, les
  sockets ni les gestionnaires de minuteurs à votre place.
