---
sidebar_position: 1
id: "fr/titan/application/index"
slug: "/fr/docs/titan/application"
title: "L'application"
description: "Le noyau d'application Titan — ce qu'il gère, ce qu'il expose et comment l'utiliser."
locale: "fr"
canonicalId: "titan/application/index"
canonicalSha256: "0525581f3f9ee997"
---

# L'application {#application}

L'objet `Application` est le noyau d'exécution. Il gère le conteneur,
le cycle de vie, le registre des modules et le bus d'événements. Chaque
processus Titan en possède exactement un.

## Surface publique {#public-surface}

```typescript
import {
  Application,
  createApp,
  createAndStartApp,
  startApp,
  ApplicationToken,
  type IApplication,
  type IApplicationOptions,
} from '@omnitron-dev/titan';
```

| Symbole                 | Rôle                                                     |
| ----------------------- | -------------------------------------------------------- |
| `Application`           | La classe orchestratrice                                 |
| `Application.create()`  | Fabrique statique **asynchrone** ; enregistre les modules et les modules principaux, et renvoie une application configurée (non démarrée) |
| `createApp`             | `new Application(options)` synchrone — encapsule uniquement le constructeur ; n'enregistre **pas** les modules ni les modules principaux (ceux-ci s'exécutent de manière paresseuse lors de `start()`) |
| `createAndStartApp()`   | Amorçage en un seul appel : `createApp` + `app.use(...)` par module + `app.start()` |
| `startApp`              | `createApp` synchrone + `await app.start()`              |
| `IApplication`          | Interface publique                                       |
| `IApplicationOptions`   | Options du constructeur                                  |
| `ApplicationToken`      | Jeton DI pour injecter l'application dans un fournisseur |

## L'application minimale {#the-minimal-app}

```typescript
import { Application, Module, Injectable, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';

@Injectable()
@Service({ name: 'Calculator' })
class CalculatorService {
  @Public()
  add(a: number, b: number): number {
    return a + b;
  }
}

@Module({
  providers: [CalculatorService],
})
class AppModule {}

const app = await Application.create({ modules: [AppModule] });
await app.start();
```

Trois étapes s'enchaînent dans l'ordre :

1. `Application.create` construit le conteneur, enregistre `AppModule`
   et résout `CalculatorService` (portée singleton par défaut).
2. `app.start()` exécute les phases du cycle de vie pour chaque fournisseur.
3. L'application est **en cours d'exécution**. Les appels à `CalculatorService.add`
   sont acheminés via le conteneur.

> **La couche réseau ne fait pas partie du noyau.** Le cœur de Titan ne lie pas
> de transports HTTP/WebSocket/TCP/Unix par lui-même. Les transports Netron sont
> raccordés via des modules dédiés (ou via votre propre configuration de fournisseur
> qui instancie `Netron` et enregistre un transport). Consultez
> [Netron RPC](../netron.md) pour les modèles de liaison de transport.

## `Application.create` — deux surcharges {#applicationcreate--two-overloads}

```typescript
// Form 1: module-first.
static create(module: ModuleInput, options?: IApplicationOptions): Promise<Application>;

// Form 2: options-only (matches the canonical README example).
static create(options?: CreateOptions): Promise<Application>;
```

`CreateOptions` étend `IApplicationOptions` avec le câblage des modules :

```typescript
const app = await Application.create({
  // From IApplicationOptions
  name:    'my-api',
  version: '2.3.1',
  container: undefined,
  config:    undefined,
  debug:     false,
  logging:   { level: 'info' },
  gracefulShutdownTimeout: 30_000,
  processHandlers:         true,
  disableGracefulShutdown: false,
  disableCoreModules:      false,

  // Module wiring
  modules:    [AppModule],
  imports:    [],            // module tokens to import without registering classes
  providers:  [],            // [token, providerDef][] tuples for root-level providers

  // Auto-discovery (off by default)
  autoDiscovery: false,
  scanPaths:     ['./src/modules', './dist/modules', './lib/modules'], // default in Application.create(); titan() uses ['./modules', './src/modules']
  excludePaths:  [],
});
```

Tous les champs sont facultatifs. Le framework choisit des valeurs par défaut
cohérentes — un appel sans arguments renvoie une application utilisable (bien que vide).

## Modules principaux {#core-modules}

Lorsque `disableCoreModules` vaut `false` (valeur par défaut), le framework
charge automatiquement trois services principaux :

- `ConfigModule` — configuration typée avec des sources fichier/env/objet/argv.
  Voir [Configuration](../configuration/overview.md).
- `LoggerModule` — journalisation structurée basée sur pino. Voir
  [Journalisation](../logging/overview.md).
- `Netron` (`NETRON_TOKEN`) — une instance Netron RPC singleton configurée à
  partir de `config.netron`. Voir [Netron RPC](../netron.md).

Passez `disableCoreModules: true` si vous fournissez vos propres liaisons
de configuration, de journalisation et Netron.

## L'application en tant que participant DI {#the-application-as-a-di-participant}

L'application s'enregistre elle-même dans le conteneur sous
`ApplicationToken`. Injectez-la là où vous avez besoin d'accéder à son API
publique :

```typescript
import { ApplicationToken, type IApplication, Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';

@Service({ name: 'AdminService' })
export class AdminService {
  constructor(@Inject(ApplicationToken) private readonly app: IApplication) {}

  @Public()
  state() { return this.app.state; }

  @Public()
  uptime() { return this.app.uptime; }
}
```

La plupart des services ne devraient pas dépendre directement de `IApplication` —
dépendez plutôt du service spécifique dont vous avez besoin (`LoggerService`,
`ConfigService`). N'utilisez `ApplicationToken` que lorsque vous avez besoin du
noyau lui-même (contrôle du cycle de vie, abonnement aux événements, métriques
d'exécution).

## Ce que le noyau expose {#what-the-kernel-exposes}

Consultez la documentation de référence de chaque fonctionnalité :

| Fonctionnalité        | Page                                                  |
| --------------------- | ----------------------------------------------------- |
| Amorçage              | [Amorçage](./bootstrap.md)                            |
| Hooks de cycle de vie | [Cycle de vie](./lifecycle.md)                        |
| Arrêt gracieux        | [Arrêt](./shutdown.md)                                |
| Santé                 | [Santé](./health.md)                                  |
| Événements            | [Événements](./events.md)                             |

## Conventions {#conventions}

- **Une seule Application par processus.** Une seconde instance via
  `Application.create()` dans le même processus est prise en charge mais
  rarement utile — le conteneur, le cycle de vie et le registre Netron ont
  tous une portée limitée au processus.
- **`await` au niveau supérieur.** `Application.create` et `start` sont
  asynchrones. Attendez-les toujours avec `await` au niveau supérieur.
- **Ne capturez pas toutes les erreurs.** Une défaillance dans `start()` doit
  provoquer l'arrêt brutal du processus. Un superviseur (orchestrateur Omnitron,
  systemd, K8s) le redémarrera. Capturer l'erreur et poursuivre laisse un
  processus à moitié initialisé en cours d'exécution — précisément l'état que
  Titan est conçu pour éviter.

→ Référence : [Application Omnitron](../../omnitron/overview.md)
