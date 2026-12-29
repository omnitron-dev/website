---
sidebar_position: 2
id: "fr/titan/application/lifecycle"
slug: "/fr/docs/titan/application/lifecycle"
title: "Cycle de vie"
description: "OnInit, OnStart, OnStop, OnDestroy — quand chacun se déclenche, dans quel ordre et quoi y placer."
locale: "fr"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "a667f3c504f9638b"
---

# Cycle de vie {#lifecycle}

Les fournisseurs et les modules participent au cycle de vie de l'application via
des contrats de hooks distincts :

- **Fournisseurs (`@Injectable()` / `@Service()`)** — Nexus DI invoque
  `onInit()` / `initialize()` / `@PostConstruct` lors de l'initialisation et
  `onDestroy()` / `dispose()` / `@PreDestroy` lors de la destruction (si un fournisseur
  définit à la fois `dispose()` et `onDestroy()`, **seule `dispose()` est exécutée**).
  Nexus DI n'invoque **pas** `onStart()` ni `onStop()` sur les fournisseurs.
- **Modules (`@Module` / `IModule`) et `Application`** — Titan invoque
  `onRegister(app)`, `onStart(app)` et `onStop(app)` sur les classes `@Module`
  enregistrées, ainsi que les fonctions de rappel enregistrées via `app.onStart()` et `app.onStop()`.

## Les quatre hooks {#the-four-hooks}

| Interface / Hook | Méthode | Propriétaire | Se déclenche quand |
| ---------------- | ------- | ------------ | ------------------ |
| `OnInit` | `onInit()` / `initialize()` | Fournisseurs (`@Injectable` / `@Service`) | Après la résolution du fournisseur par le conteneur ; avant `onStart` des modules |
| `IModule` (`OnStart`) | `onStart(app)` | Classes `@Module` et `app.onStart()` | Après le `onInit` des fournisseurs en initialisation immédiate ; une fois que l'application passe à l'état démarré (`onRegister(app)` s'exécute plus tôt lors de l'enregistrement) |
| `IModule` (`OnStop`) | `onStop(app)` | Classes `@Module` et `app.onStop()` | Lors de l'exécution de `app.stop()` ; dans l'ordre **inverse** des dépendances de modules |
| `OnDestroy` | `onDestroy()` / `dispose()` | Fournisseurs (`@Injectable` / `@Service`) | Phase finale de libération du conteneur DI ; après `onStop` |

Le diagramme ci-dessous présente les phases des hooks par rapport à l'axe public
`ApplicationState` (`created → starting → started → stopping →
stopped`, ainsi que `failed`). `onInit` s'exécute pendant la transition
`starting` (principalement lors de l'initialisation immédiate — voir [Amorçage](./bootstrap.md)) :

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

N'implémentez que ceux dont vous avez besoin. Un fournisseur sans aucun hook convient tout à fait —
il est instancié et utilisé ; aucun code de cycle de vie n'est exécuté pour lui.

## Quand utiliser lequel {#when-to-use-which}

- **`onInit` (fournisseur)** — travail produisant un état dont dépendent *les consommateurs
  de votre constructeur*. Préchauffage de cache, validation de schéma, précompilation
  de décodeur. S'exécute avant que tout fournisseur dépendant de vous ne puisse
  terminer *son* `onInit`.
- **`onStart` (`@Module` / `app.onStart`)** — travail ouvrant des ressources externes
  ou démarrant une activité en arrière-plan une fois le câblage DI terminé.
  Pool de connexions à la base de données, client redis, enregistrement de tâches planifiées,
  observateur de fichiers.
- **`onStop` (`@Module` / `app.onStop`)** — fermer ce que `onStart` a ouvert.
  Drainer les tâches en cours. Annuler les temporisateurs.
- **`onDestroy` / `dispose` (fournisseur)** — nettoyage final des ressources lors de
  la libération du conteneur. Vider les tampons, fermer les descripteurs. **Ne démarrez aucun nouveau travail ici.**

## Signatures des hooks {#hook-signatures}

Les fournisseurs implémentent `onInit()` / `onDestroy()` (ou `@PostConstruct` /
`@PreDestroy`) :

```typescript
import { Module, Service } from '@omnitron-dev/titan';
import type { IApplication, OnInit, OnDestroy } from '@omnitron-dev/titan/application';
import type { IModule } from '@omnitron-dev/titan/nexus';

@Service({ name: 'Users', version: '1.0.0' })
export class UsersService implements OnInit, OnDestroy {
  async onInit(): Promise<void> {
    await this.cache.warm();
  }

  async onDestroy(): Promise<void> {
    await this.metricsBuffer.flush();
  }
}

@Module({ providers: [UsersService] })
export class UsersModule implements IModule {
  readonly name = 'UsersModule';

  async onRegister(_app: IApplication): Promise<void> {
    // optional pre-start module registration hook
  }

  async onStart(_app: IApplication): Promise<void> {
    await this.db.connect();
  }

  async onStop(_app: IApplication): Promise<void> {
    await this.db.disconnect();
  }
}
```

Toutes les méthodes de hook peuvent être `async`. Le framework attend chacune d'elles. Les hooks de fournisseur ne prennent
aucun argument ; les hooks de module `onRegister` / `onStart` / `onStop` reçoivent l'instance
`IApplication`.

## Hooks annotés par décorateur {#decorator-marked-hooks}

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

`@PostConstruct` équivaut à `OnInit.onInit()` ; `@PreDestroy`
équivaut à `OnDestroy.onDestroy()` (n'oubliez pas : si un fournisseur définit
`dispose()`, Nexus DI appelle `dispose()` à la place de `onDestroy()`). Pour les phases de démarrage et d'arrêt
des modules, implémentez `onStart(app)` / `onStop(app)` sur votre classe `@Module`
(ou enregistrez `app.onStart()` / `app.onStop()`) — il n'existe pas d'équivalent sous forme
de décorateur, et `onStart` / `onStop` sur les fournisseurs `@Injectable()` ou `@Service()`
ne sont pas invoqués par Nexus DI.

## Garanties d'ordre des dépendances {#dependency-order-guarantees}

Soit :

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

L'ordre du cycle de vie est le suivant :

| Phase | Ordre |
| ----- | ----- |
| `onInit` | `A`, puis `B` et `D` en parallèle, puis `C` |
| `onStart` | Identique à `onInit` |
| `onStop` | `C`, puis `B` et `D` en parallèle, puis `A` |
| `onDestroy` | Ordre inverse ; coordination par phases — voir [Arrêt](./shutdown.md) |

**Garantie.** Votre `onInit` ne sera pas appelé tant que chaque fournisseur
dont dépend votre constructeur n'aura pas terminé son `onInit`. Votre `onStop` sera
appelé avant que le `onStop` de tout fournisseur dont dépend votre constructeur ne soit
appelé.

## Sémantique d'échec {#failure-semantics}

- **Échec dans `onInit` ou `onStart`** — le démarrage est interrompu. Les modules
  ayant déjà terminé `onStart` sont annulés via leur `onStop`
  dans l'ordre inverse, le conteneur est libéré, l'application passe à l'état
  `Failed`, et `start()` rejette avec l'erreur d'origine (les échecs de module
  sont encapsulés avec le nom du module et la phase qui a échoué).
- **Échec dans `onStop`** — l'arrêt se poursuit. L'échec est
  journalisé avec le nom du fournisseur défaillant ; le `onStop` du fournisseur suivant
  s'exécute. Un `onStop` en échec ne doit pas laisser orphelines des ressources détenues
  par d'autres fournisseurs.
- **Échec dans `onDestroy`** — identique à `onStop`. L'arrêt par phases
  dispose de toute façon d'un délai maximal strict ; voir
  [Arrêt](./shutdown.md).

## Hooks de cycle de vie au niveau de l'application {#application-level-lifecycle-hooks}

L'interface `IApplication` expose également des méthodes d'enregistrement simples
pour les hooks ad hoc (non liés à un fournisseur) :

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Elles sont utiles pour une configuration au niveau de l'application qui n'appartient à aucun
module particulier (par exemple, la liaison d'un SDK tiers).

## Anti-patrons {#anti-patterns}

- **Boucles d'attente (`sleep`) dans les hooks de cycle de vie.** Si vous vous retrouvez à écrire
  `while (!this.ready) await sleep(100)`, vous inversez la
  dépendance. Faites en sorte que l'élément produisant la disponibilité soit une dépendance
  de ce fournisseur ; le framework se chargera du séquencement pour vous.
- **État inter-fournisseurs dans `onInit`.** Lire l'état d'un autre fournisseur
  pendant `onInit` constitue un comportement indéfini — l'autre fournisseur
  peut ne pas avoir encore terminé son propre `onInit`. Utilisez `onStart` pour
  l'état inter-fournisseurs si vous y êtes obligé.
- **Lever une exception pour des conditions réessayables.** Une erreur levée interrompt
  le démarrage. Si une base de données est brièvement indisponible au démarrage, vous souhaitez
  que `onStart` réessaie avec un délai d'attente progressif (utilisez l'utilitaire `computeBackoff`
  dans `@omnitron-dev/titan/utils`), et non que le processus plante.
- **Coordination d'arrêt autonome.** Lorsque vous exécutez des workers en dehors de `Application`,
  utilisez directement `LifecycleController` depuis `@omnitron-dev/titan/lifecycle` — voir
  [Arrêt propre](./shutdown.md#standalone-lifecycle-controller).
- **Oublier `onStop`.** Tout ce que vous avez ouvert dans `onStart` doit être
  fermé dans `onStop`. Le framework ne peut pas libérer les descripteurs de fichiers,
  les sockets ou les descripteurs de temporisateurs à votre place.
