---
sidebar_position: 2
id: "fr/titan/application/lifecycle"
slug: "/fr/docs/titan/application/lifecycle"
title: "Cycle de vie"
description: "OnInit, OnStart, OnStop, OnDestroy — quand chacun se déclenche, dans quel ordre et quoi y placer."
locale: "fr"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "ef98fa978c99b539"
---

# Cycle de vie {#lifecycle}

Les fournisseurs et les modules participent au cycle de vie de l'application via des contrats de hooks distincts :

- **Fournisseurs (`@Injectable()` / `@Service()`)** — Nexus DI invoque
  `onInit()` / `initialize()` / `@PostConstruct` lors de l'initialisation et
  `onDestroy()` / `dispose()` / `@PreDestroy` lors de l'arrêt (si un fournisseur
  définit à la fois `dispose()` et `onDestroy()`, **seul `dispose()` est exécuté**).
  Nexus DI n'invoque **pas** `onStart()` ni `onStop()` sur les fournisseurs.
- **Modules (`@Module` / `IModule`) et `Application`** — Titan invoque
  `onRegister(app)`, `onStart(app)` et `onStop(app)` sur les classes `@Module`
  enregistrées, ainsi que les callbacks enregistrés via `app.onStart()` et `app.onStop()`.

## Les quatre hooks {#the-four-hooks}

| Interface / Hook | Méthode | Propriétaire | Déclenchement |
| ---------------- | ------- | ------------ | ------------- |
| `OnInit` | `onInit()` / `initialize()` | Fournisseurs (`@Injectable` / `@Service`) | Après la résolution du fournisseur par le conteneur (les singletons hâtifs s'exécutent pendant `Application.create()`) ; avant `onStart` des modules |
| `IModule` (`OnStart`) | `onStart(app)` | Classes `@Module` & `app.onStart()` | Séquentiellement dans l'ordre des dépendances des modules pendant `app.start()` (`onRegister(app)` s'exécute pendant `app.start()` juste avant `onStart(app)` de chaque module) |
| `OnDestroy` | `onDestroy()` / `dispose()` | Fournisseurs (`@Injectable` / `@Service`) | Pendant `app.stop()` **avant** `onStop` / `onDestroy` des modules (afin que les fournisseurs puissent se drainer pendant que les pools détenus par les modules restent ouverts) |
| `IModule` (`OnStop`) | `onStop(app)` | Classes `@Module` & `app.onStop()` | Pendant `app.stop()` **après** la libération des fournisseurs (`destroyInstances()`), séquentiellement dans l'ordre **inverse** des dépendances des modules, suivi de l'arrêt de Netron et du nettoyage |

Le diagramme ci-dessous présente les phases des hooks par rapport à l'axe public
`ApplicationState` (`created → starting → started → stopping →
stopped`, ainsi que `failed`). Les `onInit` des fournisseurs hâtifs s'exécutent pendant
`Application.create()` (toute initialisation restante étant effectuée pendant `start()`), et
pendant `stop()`, Titan exécute les hooks `app.onStop` → les tâches d'arrêt → `onDestroy` / `dispose`
des fournisseurs → `onStop` / `onDestroy` des modules → l'arrêt de Netron →
le nettoyage :

```mermaid
stateDiagram-v2
  [*] --> Created: Application.create() (eager onInit)
  Created --> Starting: app.start()
  Starting --> Started: module onStart (dep order) + app.onStart
  Started --> Stopping: app.stop() | signal
  Stopping --> Stopped: app.onStop → provider onDestroy → module onStop (reverse)
  Stopped --> [*]
  Starting --> Failed: hook throws
  Started --> Failed: uncaught
  Failed --> [*]
```

```typescript
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';
```

N'implémentez que ceux dont vous avez besoin. Un fournisseur sans aucun hook convient parfaitement :
il est construit et utilisé, sans qu'aucun code de cycle de vie ne soit exécuté pour lui.

## Quand utiliser chaque hook {#when-to-use-which}

- **`onInit` (fournisseur)** — travail produisant l'état dont dépendent les
  *consommateurs de votre constructeur*. Préchauffage de cache, validation de schéma,
  précompilation de décodeur. S'exécute avant qu'un fournisseur qui dépend de vous puisse
  terminer *son* propre `onInit`.
- **`onStart` (`@Module` / `app.onStart`)** — travail qui ouvre des ressources externes
  ou démarre une activité en arrière-plan une fois le câblage DI terminé.
  Pool de connexions à la base de données, client Redis, enregistrement de tâches planifiées,
  observateur de fichiers.
- **`onStop` (`@Module` / `app.onStop`)** — fermer ce que `onStart` a ouvert.
  Drainer les traitements en cours. Annuler les temporisateurs.
- **`onDestroy` / `dispose` (fournisseur)** — nettoyage final des ressources lors de la
  destruction du conteneur. Vider les tampons, fermer les handles. **Ne démarrez aucun nouveau traitement ici.**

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

Toutes les méthodes de hook peuvent être `async`. Le framework attend la résolution de chacune d'elles. Les hooks des fournisseurs ne prennent
aucun argument ; les hooks `onRegister` / `onStart` / `onStop` des modules reçoivent
l'instance `IApplication`.

## Hooks déclarés par décorateur {#decorator-marked-hooks}

Les décorateurs équivalents à `OnInit` et `OnDestroy` sont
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
est équivalent à `OnDestroy.onDestroy()` (rappelez-vous : si un fournisseur définit
`dispose()`, Nexus DI appelle `dispose()` au lieu de `onDestroy()`). Pour les phases de
démarrage et d'arrêt des modules, implémentez `onStart(app)` / `onStop(app)` sur votre classe `@Module`
(ou enregistrez `app.onStart()` / `app.onStop()`) — il n'existe pas d'équivalent par
décorateur, et `onStart` / `onStop` sur les fournisseurs `@Injectable()` ou `@Service()`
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
| `onInit` (fournisseurs) | Ordre topologique des dépendances (`A`, puis `B` et `D` après `A`, puis `C` après `B`) |
| `onStart` (modules) | Ordre topologique **séquentiel** des modules (`A`, puis `B`, `D`, `C`) |
| `onDestroy` / `dispose` (fournisseurs) | S'exécute **avant** `onStop` des modules afin que les fournisseurs en cours de drainage puissent encore utiliser les pools détenus par les modules |
| `onStop` / `onDestroy` (modules) | Ordre topologique inverse **séquentiel** des modules (`C`, `D`, `B`, puis `A`) |

**Garantie.** Le `onInit` de votre fournisseur ne sera pas appelé tant que chaque fournisseur
dont dépend votre constructeur n'aura pas terminé son `onInit`. Lors de l'arrêt, les fournisseurs
DI sont libérés avant que les modules n'exécutent `onStop` dans l'ordre inverse des dépendances,
et les hooks des modules s'exécutent séquentiellement (sans jamais entrer en concurrence avec des modules frères).

## Sémantique en cas d'échec {#failure-semantics}

- **Échec dans `onInit` ou `onStart`** — un fournisseur singleton hâtif dont
  `onInit` lève une exception pendant `eagerlyInitialize()` de `Application.create()` rejette
  immédiatement `Application.create()` (tandis que les éventuels hooks restants balayés par
  `container.initialize()` à la fin de `start()` interceptent et journalisent les erreurs sans
  interrompre le démarrage). Un échec dans `onStart` d'un module ou de l'application interrompt le démarrage : les modules
  ayant déjà terminé `onStart` sont annulés via leur `onStop`
  dans l'ordre inverse, le conteneur est libéré, l'application passe à l'état
  `Failed` et `start()` est rejeté avec l'erreur d'origine (les erreurs de module
  sont encapsulées avec le nom du module et la phase ayant échoué).
- **Échec dans `onStop`** — lors d'un arrêt gracieux (comportement par défaut), les échecs de
  `onStop` des modules sont journalisés et l'arrêt se poursuit afin qu'un module défaillant ne
  laisse pas orphelines les ressources détenues par d'autres modules. L'appel à `app.stop({ graceful: false })`
  (sans `force: true`) relance les erreurs de `onStop` des modules.
- **Échec dans `onDestroy`** — identique à `onStop` gracieux. Quoi qu'il en soit, l'arrêt par
  phases dispose d'un délai maximal strict ; voir
  [Arrêt](./shutdown.md).

## Hooks de cycle de vie au niveau de l'application {#application-level-lifecycle-hooks}

L'interface `IApplication` expose également des méthodes d'enregistrement
simples pour des hooks ponctuels (non liés à un fournisseur) :

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Ces hooks sont utiles pour une configuration au niveau de l'application qui n'appartient à
aucun module en particulier (par exemple, la liaison d'un SDK tiers).

## Anti-patterns {#anti-patterns}

- **Boucles d'attente active dans les hooks de cycle de vie.** Si vous vous surprenez à écrire
  `while (!this.ready) await sleep(100)`, vous inversez la
  dépendance. Faites en sorte que ce qui produit cet état prêt soit une dépendance
  de ce fournisseur ; le framework se chargera de l'ordonnancement pour vous.
- **État inter-fournisseurs dans `onInit`.** Lire l'état d'un autre fournisseur
  pendant `onInit` constitue un comportement indéfini — l'autre fournisseur
  n'a peut-être pas encore terminé son propre `onInit`. Utilisez `onStart` pour accéder à
  un état inter-fournisseurs si vous y êtes obligé.
- **Lever une exception pour des conditions réessayables.** Une erreur levée interrompt
  le démarrage. Si une base de données est brièvement indisponible au lancement, vous devez
  faire en sorte que `onStart` réessaie avec un délai progressif (utilisez l'assistant `computeBackoff`
  dans `@omnitron-dev/titan/utils`), et non faire planter le processus.
- **Coordination d'arrêt autonome.** Lorsque vous exécutez des workers en dehors d'`Application`,
  utilisez directement `LifecycleController` depuis `@omnitron-dev/titan/lifecycle` — voir
  [Arrêt gracieux](./shutdown.md#standalone-lifecycle-controller).
- **Oublier `onStop`.** Tout ce que vous avez ouvert dans `onStart` doit être
  fermé dans `onStop`. Le framework ne peut pas libérer les descripteurs de fichiers,
  les sockets ou les handles de temporisateurs à votre place.
