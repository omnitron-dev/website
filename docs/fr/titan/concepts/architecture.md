---
sidebar_position: 2
id: "fr/titan/concepts/architecture"
slug: "/fr/docs/titan/concepts/architecture"
title: "L'architecture"
description: "Sous-systèmes, frontières et répartition des responsabilités à l'exécution."
locale: "fr"
canonicalId: "titan/concepts/architecture"
canonicalSha256: "bace854d1d59d58c"
---

# Architecture {#architecture}

Titan est un orchestrateur qui s'appuie sur neuf sous-systèmes ciblés. Chaque sous-système possède une responsabilité unique, un point d'entrée unique et un contrat typé avec les autres. Comprendre ces frontières facilite grandement le raisonnement autour du framework.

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

Chaque bloc du diagramme correspond à un véritable type doté d'une interface publique documentée. Aucun d'eux ne connaît les autres autrement que par les contrats déclarés dans `src/types/`.

## Responsabilités des sous-systèmes {#subsystem-responsibilities}

### Amorçage (`Application.create`, `.start`, `.stop`) {#bootstrap-applicationcreate-start-stop}

La couche d'amorçage constitue le point d'entrée unique. Elle effectue trois opérations, et rien d'autre :

1. Elle construit le **Conteneur** (voir l'injection de dépendances ci-dessous).
2. Elle résout et instancie le **Registre des modules** (voir la section Modules ci-dessous).
3. Elle passe le relais à la machine à états du **Cycle de vie**.

Une fois l'amorçage terminé, l'objet `Application` agit comme une façade : il conserve des références vers les autres sous-systèmes et expose leurs capacités via une surface publique restreinte (`use`, `resolve`, `on`, `emit`, `config`).

→ Référence : [Amorçage de l'application](../application/bootstrap.md)

### Machine à états du cycle de vie {#lifecycle-state-machine}

Elle pilote les transitions entre états (`created → starting → started → stopping → stopped`) et déclenche les hooks dans **l'ordre des dépendances** à chaque transition. Elle gère les délais d'expiration, les règles de parallélisme et la garantie d'arrêt forcé.

États. La propriété publique `app.state` expose l'énumération **`ApplicationState`** — six valeurs représentant l'axe principal des transitions du noyau :

| `ApplicationState` | Signification                                                              |
| ------------------ | -------------------------------------------------------------------------- |
| `created`          | Conteneur construit, aucun hook n'a encore été déclenché                   |
| `starting`         | Séquence de démarrage en cours (hooks `onStart` + démarrage des modules)   |
| `started`          | Démarrage terminé ; les surfaces de service sont actives                   |
| `stopping`         | Séquence d'arrêt en cours (ordre inverse des dépendances)                  |
| `stopped`          | Arrêt terminé                                                              |
| `failed`           | Une phase a levé une exception ; l'application est dans un état corrompu   |

Une autre énumération, plus fine, **`LifecycleState`** (`created`, `initializing`, `initialized`, `starting`, `running`, `stopping`, `stopped`, `shuttingDown`, `error`), est exposée via `getProcessMetrics().state` à des fins de diagnostic. Ne confondez pas les deux : `app.state` correspond à `ApplicationState`.

→ Référence : [Cycle de vie](../application/lifecycle.md), [Arrêt](../application/shutdown.md)

### Bus d'événements {#event-bus}

Il diffuse les événements du framework (`module:registered`, `config:changed`, `lifecycle:phase`, `shutdown:complete`, etc.) aux abonnés enregistrés via `app.on(event, handler)`. Les noms d'événements proviennent de l'énumération `ApplicationEvent` ; consultez [Événements de l'application](../application/events.md) pour obtenir la liste complète et la charge utile associée à chacun d'eux.

→ Référence : [Événements de l'application](../application/events.md)

### Registre des modules {#module-registry}

Il connaît chaque module chargé dans l'application, calcule le graphe de dépendances entre les modules, détecte les importations circulaires et pilote l'initialisation ordonnée.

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

### Store de configuration {#config-store}

Une source de configuration typée, en couches et rechargeable à chaud. Plusieurs sources sont fusionnées selon une sémantique de fusion profonde ; pour chaque clé, la dernière source l'emporte. Des validateurs sont appliqués par source ou globalement.

→ Référence : [Configuration](../configuration/overview.md)

### Agrégateur de santé {#health-aggregator}

Il agrège les sondes de santé provenant des indicateurs enregistrés (base de données, redis, espace disque, indicateurs personnalisés). Il expose un statut unique `IHealthStatus` (`healthy | degraded | unhealthy`) accompagné du détail par indicateur. Il est utilisé par `/healthz`, les répartiteurs de charge et l'orchestrateur Omnitron.

→ Référence : [Santé](../application/health.md)

### Coordinateur d'arrêt {#shutdown-coordinator}

Il assure un arrêt gracieux par phases. Les tâches déclarent une priorité, un délai d'expiration et un indicateur critique ; la priorité est répartie dans l'une des trois phases (`pre-stop → stop-runtime → dispose`). Le coordinateur exécute chaque phase jusqu'à son terme (ou jusqu'à expiration du délai), puis passe à la suivante. Un arrêt forcé intervient après la dernière phase.

→ Référence : [Arrêt](../application/shutdown.md)

### Hôte de processus {#process-host}

Il intercepte les signaux du système d'exploitation (`SIGTERM`, `SIGINT`, `SIGHUP`), met en place les gestionnaires d'exceptions non capturées et de rejets de promesses non gérés, et expose les métriques d'exécution (`uptime`, `memoryUsage`, `cpuUsage`, `pid`). Désactivez-le avec `disableGracefulShutdown: true` si vous intégrez Titan dans un processus plus large.

### Exposeur de services {#service-exposer}

Il assure la passerelle entre le conteneur d'injection de dépendances et Netron. Lorsqu'un fournisseur annoté avec `@Service` est résolu, l'exposeur de services l'enregistre auprès du `LocalPeer` Netron actif afin que ses méthodes `@Public` deviennent appelables sur le réseau.

→ Référence : [Services Netron](../netron/services.md)

## Les deux couches RPC {#the-two-rpc-layers}

Netron comporte deux couches de middleware qu'il est facile de confondre :

- **Middleware DI** — enveloppe la **résolution du conteneur**. Il s'exécute au moment de la construction. Il sert aux préoccupations transversales liées au graphe d'objets (journalisation de l'instanciation, nouvelle tentative en cas d'échec de construction, mise en cache des instances résolues).
- **Middleware RPC** — enveloppe les **appels Netron**. Il s'exécute à chaque appel. Il sert aux préoccupations transversales liées au transport réseau (authentification, limitation de débit, traçage, ajustements de sérialisation).

Elles sont indépendantes. Une application typique n'en utilise aucune, une seule ou les deux selon ses besoins.

→ Référence : [Middleware DI](../di/middleware.md), [Middleware RPC](../netron/middleware.md)

## Où se trouve chaque élément {#what-lives-where}

| Domaine                                  | Sous-chemin                                    |
| ---------------------------------------- | ---------------------------------------------- |
| Application + cycle de vie               | `@omnitron-dev/titan/application`              |
| Interfaces du cycle de vie               | `@omnitron-dev/titan/lifecycle`                |
| Conteneur DI (Nexus)                     | `@omnitron-dev/titan/nexus`                    |
| Décorateurs                              | `@omnitron-dev/titan/decorators`               |
| Validation                               | `@omnitron-dev/titan/validation`               |
| Erreurs                                  | `@omnitron-dev/titan/errors`                   |
| Netron RPC                               | `@omnitron-dev/titan/netron`                   |
| Transports (sous-chemins de netron)      | `…/netron/transport/{http,websocket,tcp,unix}` |
| Authentification (sous-chemin de netron) | `…/netron/auth`                                |
| Multi-backend                            | `…/netron/multi-backend`                       |
| Module de configuration                  | `@omnitron-dev/titan/module/config`            |
| Module de journalisation                 | `@omnitron-dev/titan/module/logger`            |
| Traçage                                  | `@omnitron-dev/titan/tracing`                  |
| Utilitaires de résilience                | `@omnitron-dev/titan/utils`                    |

Ces sous-chemins sont stables. La racine (sans sous-chemin) réexporte une surface volontairement réduite — les décorateurs DI, `Application`, `startApp`/`createApp`, les jetons — et **rien** d'autre. `@Public`, `@Validate`, `@Timeout`, `@RateLimit` et `@Cache` figurent parmi les dix-huit décorateurs disponibles uniquement depuis `@omnitron-dev/titan/decorators` ; `OnStart`/`OnStop` proviennent de `@omnitron-dev/titan/application`. Privilégiez d'abord le sous-chemin : c'est là que réside réellement le symbole, et cela permet de garder un bundle plus léger.

## Frontières entre les sous-systèmes {#boundaries-between-subsystems}

Ces frontières ne sont pas de simples schémas d'architecture — ce sont des règles concrètes que le framework fait respecter :

- **Le noyau Application ne possède jamais d'état métier.** Il détient les métadonnées relatives aux modules, aux fournisseurs et au cycle de vie. L'état métier vit dans vos services, détenus par le conteneur.
- **Le conteneur ne connaît jamais Netron.** Les services annotés avec `@Service` sont également enregistrés auprès de Netron, mais le conteneur les traite comme des fournisseurs ordinaires.
- **Netron ne connaît jamais votre logique métier.** Il répartit les appels vers des méthodes. Ces méthodes sont écrites en TypeScript standard ; elles n'ont pas conscience d'être appelées à travers le réseau.
- **Les modules ne s'appellent jamais directement entre eux.** Les modules importent et exportent des *fournisseurs*. Ce sont les fournisseurs qui sont injectés. Une instance de module est un descripteur passif, et non un objet adressable.

C'est grâce à ces frontières que Titan se teste proprement : vous pouvez remplacer n'importe quel sous-système de manière isolée. Vous pouvez simuler le conteneur, démarrer sans Netron, ou lier un transport factice pour effectuer des tests de bout en bout sans sockets.
