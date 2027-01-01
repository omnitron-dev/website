---
sidebar_position: 2
id: "fr/titan/concepts/architecture"
slug: "/fr/docs/titan/concepts/architecture"
title: "L'architecture"
description: "Sous-systèmes, frontières et responsabilités de chaque composant à l'exécution."
locale: "fr"
canonicalId: "titan/concepts/architecture"
canonicalSha256: "69e1df91671c893a"
---

# Architecture {#architecture}

Titan est un orchestrateur articulé autour de neuf sous-systèmes spécialisés. Chaque sous-système possède une responsabilité unique, un point d'entrée unique et un contrat typé avec les autres. Comprendre ces frontières rend le framework nettement plus simple à appréhender.

## Les neuf sous-systèmes {#the-nine-subsystems}

```mermaid
flowchart TB
  Client[Client / CLI / Console]

  subgraph App["Application Kernel"]
    direction TB
    Bootstrap["Bootstrap<br/>(create + start)"]
    Lifecycle["Lifecycle State Machine"]
    EventBus["Event Bus"]
    ModuleRegistry["Module Registry"]
    ConfigStore["Config Store"]
    HealthAggregator["Health Aggregator"]
    ShutdownCoord["Shutdown Coordinator"]
    ProcessHost["Process Host<br/>(signals, exit)"]
    ServiceExposer["Service Exposer<br/>(Netron binding)"]
  end

  subgraph DI["Nexus DI Container"]
    Providers[Providers]
    Scopes[Scopes]
    Middleware[DI Middleware]
  end

  subgraph Netron["Netron RPC"]
    Services["@Service classes"]
    Transports[Transports]
    NetMiddleware[RPC Middleware]
  end

  Client --> Transports
  Bootstrap --> ModuleRegistry --> DI
  Lifecycle --> ModuleRegistry
  ServiceExposer --> Netron
  DI --> Services
  Transports --> NetMiddleware --> Services
```

Chaque bloc du diagramme correspond à un type réel doté d'une interface publique documentée. Aucun d'entre eux ne connaît les autres autrement que par les contrats déclarés dans `src/types/`.

## Responsabilités des sous-systèmes {#subsystem-responsibilities}

### Amorçage (`Application.create`, `.start`, `.stop`) {#bootstrap-applicationcreate-start-stop}

La couche d'amorçage constitue le point d'entrée unique. Elle effectue trois opérations, et rien d'autre :

1. Elle construit le **conteneur** (voir l'injection de dépendances ci-dessous).
2. Elle résout et instancie le **registre de modules** (voir Modules ci-dessous).
3. Elle transfère le contrôle à la machine à états du **cycle de vie**.

Une fois l'amorçage terminé, l'objet `Application` agit comme une façade : il conserve les références vers les autres sous-systèmes et expose leurs capacités via une surface publique réduite (`use`, `resolve`, `on`, `emit`, `config`).

→ Référence : [Amorçage de l'application](../application/bootstrap.md)

### Machine à états du cycle de vie {#lifecycle-state-machine}

Pilote les transitions entre les états (`created → starting → started →
stopping → stopped`) et déclenche les hooks dans **l'ordre des dépendances** à chaque transition. Gère les délais d'expiration, les règles de parallélisme et la garantie d'arrêt forcé.

États. La propriété publique `app.state` expose l'énumération **`ApplicationState`** — six valeurs constituant l'axe principal des transitions du noyau :

| `ApplicationState` | Signification                                                                |
| ------------------ | ---------------------------------------------------------------------------- |
| `created`          | Conteneur construit, aucun hook n'a encore été déclenché                     |
| `starting`         | Séquence de démarrage en cours (hooks `onStart` + démarrage des modules)     |
| `started`          | Démarrage terminé ; les surfaces de service sont actives                     |
| `stopping`         | Séquence d'arrêt en cours (ordre inverse des dépendances)                    |
| `stopped`          | Arrêt terminé                                                                |
| `failed`           | Une phase a levé une exception ; l'application est dans un état corrompu     |

Une autre énumération, plus fine, **`LifecycleState`** (`created`, `initializing`, `initialized`, `starting`, `running`, `stopping`, `stopped`, `shuttingDown`, `error`), est exposée via `getProcessMetrics().state` à des fins de diagnostic. Ne confondez pas les deux : `app.state` correspond à `ApplicationState`.

→ Référence : [Cycle de vie](../application/lifecycle.md), [Arrêt](../application/shutdown.md)

### Bus d'événements {#event-bus}

Diffuse les événements du framework (`module:registered`, `config:changed`, `lifecycle:phase`, `shutdown:complete`, etc.) aux abonnés enregistrés via `app.on(event, handler)`. Les noms d'événements proviennent de l'énumération `ApplicationEvent` ; consultez [Événements de l'application](../application/events.md) pour obtenir la liste complète et le contenu de la charge utile associée à chacun.

→ Référence : [Événements de l'application](../application/events.md)

### Registre de modules {#module-registry}

Connaît chaque module chargé dans l'application. Calcule le graphe de dépendances entre les modules. Détecte les importations circulaires. Pilote l'initialisation ordonnée.

Un module est un descripteur statique ou dynamique :

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ Référence : [Modules](../modules-system/defining-modules.md), [Modules dynamiques](../modules-system/dynamic-modules.md)

### Magasin de configuration {#config-store}

Une source de configuration typée, hiérarchisée en couches et rechargeable à chaud. Plusieurs sources sont fusionnées selon une sémantique de fusion en profondeur ; la dernière source l'emporte pour chaque clé. Des validateurs s'appliquent par source ou globalement.

→ Référence : [Configuration](../configuration/overview.md)

### Agrégateur d'état de santé {#health-aggregator}

Agrège les sondes de santé provenant des indicateurs enregistrés (base de données, Redis, espace disque, indicateurs personnalisés). Expose un état unique `IHealthStatus` (`healthy | degraded | unhealthy`) ainsi que le détail par indicateur. Utilisé par `/healthz`, les répartiteurs de charge et l'orchestrateur Omnitron.

→ Référence : [État de santé](../application/health.md)

### Coordinateur d'arrêt {#shutdown-coordinator}

Arrêt progressif par phases. Les tâches déclarent une priorité, un délai d'expiration et un indicateur de criticité ; la priorité est répartie dans l'une des trois phases (`pre-stop → stop-runtime → dispose`). Si l'échéance d'une phase ou d'une tâche expire, `LifecycleController` interrompt immédiatement l'arrêt avec une erreur `LifecycleTimeoutError` plutôt que de passer aux phases suivantes, tandis que le chien de garde global impose une sortie forcée.

→ Référence : [Arrêt](../application/shutdown.md)

### Hôte de processus {#process-host}

Intercepte les signaux du système d'exploitation (`SIGTERM`, `SIGINT`, `SIGHUP`), configure les gestionnaires d'exceptions non capturées et de promesses rejetées non gérées, et expose les métriques d'exécution (`uptime`, `memoryUsage`, `cpuUsage`, `pid`). Désactivez la capture des signaux système et des erreurs fatales avec `processHandlers: false` si vous intégrez Titan dans un processus plus large ou un harnais de test (`disableGracefulShutdown: true` est distinct et se contente d'ignorer l'enregistrement des tâches d'arrêt par défaut).

### Expositeur de services {#service-exposer}

Le pont entre le conteneur d'injection de dépendances et Netron. Lorsqu'un fournisseur annoté avec `@Service` est résolu, l'expositeur de services l'enregistre auprès du `LocalPeer` Netron en cours d'exécution afin que ses méthodes `@Public` puissent être appelées sur le réseau.

→ Référence : [Services Netron](../netron/services.md)

## Les deux couches RPC {#the-two-rpc-layers}

Netron comporte deux couches de middleware qu'il est facile de confondre :

- **Middleware DI** — enveloppe la **résolution du conteneur**. S'exécute au moment de la construction. Utilisé pour les préoccupations transversales liées au graphe d'objets (journalisation de l'instanciation, nouvelle tentative en cas d'échec de construction, mise en cache des instances résolues).
- **Middleware RPC** — enveloppe les **appels Netron**. S'exécute à chaque appel. Utilisé pour les préoccupations transversales liées au transport réseau (authentification, limitation de débit, traçage, ajustements de sérialisation).

Elles sont indépendantes. Une application typique n'utilise aucune des deux, l'une des deux ou les deux selon ses besoins.

→ Référence : [Middleware DI](../di/middleware.md), [Middleware RPC](../netron/middleware.md)

## Où se trouve chaque élément {#what-lives-where}

| Domaine                             | Sous-chemin                               |
| ----------------------------------- | ----------------------------------------- |
| Application + hooks de cycle de vie (`OnInit`, `OnStart`, `OnStop`, `OnDestroy`) | `@omnitron-dev/titan/application` |
| Arrêt progressif et contrôle des tâches préparées (`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `PreparedWork`) | `@omnitron-dev/titan/lifecycle` |
| Interfaces fondamentales partagées (`ILifecycle`, `IApplication`, `IApplicationOptions`) | `@omnitron-dev/titan/types` |
| Conteneur DI (Nexus)                | `@omnitron-dev/titan/nexus`               |
| Décorateurs                         | `@omnitron-dev/titan/decorators`          |
| Validation                          | `@omnitron-dev/titan/validation`          |
| Erreurs                             | `@omnitron-dev/titan/errors`              |
| RPC Netron                          | `@omnitron-dev/titan/netron`              |
| Transports (sous-chemins sous netron) | `…/netron/transport/{http,websocket,tcp,unix}` |
| Authentification (sous-chemin sous netron) | `…/netron/auth`                     |
| Multi-backend                       | `…/netron/multi-backend`                  |
| Module de configuration             | `@omnitron-dev/titan/module/config`       |
| Module de journalisation            | `@omnitron-dev/titan/module/logger`       |
| Module RLS et gardes                | `@omnitron-dev/titan/module/rls`          |
| Diagnostics                         | `@omnitron-dev/titan/diagnostics`         |
| Traçage                             | `@omnitron-dev/titan/tracing`             |
| Utilitaires de résilience et d'exécution | `@omnitron-dev/titan/utils`          |

Ces sous-chemins sont stables. La racine (sans sous-chemin) réexporte une surface volontairement restreinte — les décorateurs DI, `Application`, `startApp`/`createApp`, les jetons — et **pas** le reste. `@Public`, `@Validate`, `@Timeout`, `@RateLimit` et `@Cache` figurent parmi les dix-huit décorateurs disponibles uniquement depuis `@omnitron-dev/titan/decorators` ; `OnStart`/`OnStop` proviennent de `@omnitron-dev/titan/application`. Privilégiez d'abord le sous-chemin : c'est là que réside réellement le symbole, et cela permet de garder le bundle plus léger.

## Frontières entre les sous-systèmes {#boundaries-between-subsystems}

Ces frontières ne sont pas de simples schémas d'architecture : ce sont des règles concrètes que le framework fait respecter :

- **Le noyau Application ne détient jamais d'état métier.** Il gère les métadonnées relatives aux modules, aux fournisseurs et au cycle de vie. L'état métier réside dans vos services, gérés par le conteneur.
- **Le conteneur n'a jamais connaissance de Netron.** Les services annotés avec `@Service` sont également enregistrés auprès de Netron, mais le conteneur les traite comme des fournisseurs ordinaires.
- **Netron n'a jamais connaissance de votre logique métier.** Il répartit les appels vers des méthodes. Ces méthodes sont écrites en TypeScript standard ; elles ignorent qu'elles sont appelées à distance sur le réseau.
- **Les modules ne s'appellent jamais directement entre eux.** Les modules importent et exportent des *fournisseurs*. Ce sont les fournisseurs qui sont injectés. Une instance de module est un descripteur passif, et non un objet adressable.

C'est grâce à ces frontières que Titan se teste proprement : vous pouvez remplacer n'importe quel sous-système de manière isolée. Vous pouvez simuler le conteneur. Vous pouvez démarrer sans Netron. Vous pouvez associer un faux transport pour réaliser des tests de bout en bout sans sockets.
