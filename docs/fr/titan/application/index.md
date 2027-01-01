---
sidebar_position: 1
id: "fr/titan/application/index"
slug: "/fr/docs/titan/application"
title: "L'application"
description: "Le noyau d'exécution de Titan : ce qu'il possède, ce qu'il expose et comment l'utiliser."
locale: "fr"
canonicalId: "titan/application/index"
canonicalSha256: "6248245b1035aa24"
---

# L'application {#application}

L'objet `Application` constitue le noyau d'exécution. Il détient le conteneur,
le cycle de vie, le registre de modules et le bus d'événements. Chaque processus
Titan en possède exactement un.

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
| `Application.create()`  | Fabrique statique **asynchrone** ; enregistre les modules et les modules principaux, puis retourne une application configurée (non démarrée) |
| `createApp`             | Appel synchrone `new Application(options)` — encapsule uniquement le constructeur ; n'enregistre **pas** les modules ni les modules principaux (ceux-ci s'exécutent paresseusement lors de `start()`) |
| `createAndStartApp()`   | Amorçage en un seul appel : `createApp` + `app.use(...)` par module + `app.start()` |
| `startApp`              | Appel synchrone `createApp` + `await app.start()`        |
| `IApplication`          | Interface publique                                       |
| `IApplicationOptions`   | Options du constructeur                                  |
| `ApplicationToken`      | Jeton DI permettant d'injecter l'application dans un fournisseur |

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

Trois étapes se succèdent, dans l'ordre :

1. `Application.create` construit le conteneur, enregistre `AppModule`
   et résout `CalculatorService` (portée singleton par défaut).
2. `app.start()` exécute les phases du cycle de vie pour chaque fournisseur.
3. L'application est **en cours d'exécution**. Les appels à `CalculatorService.add`
   sont acheminés via le conteneur.

> **La couche réseau ne fait pas partie du noyau.** Le cœur de Titan ne lie
> pas de transports HTTP, WebSocket, TCP ou Unix par lui-même. Les transports
> Netron sont câblés via des modules dédiés (ou via votre propre configuration
> de fournisseur qui instancie `Netron` et enregistre un transport). Consultez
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
  scanPaths:     ['./modules', './src/modules'],
  excludePaths:  [],
});
```

Tous les champs sont optionnels. Le framework choisit des valeurs par défaut
sensées — un appel sans argument retourne une application utilisable (bien que vide).

## Modules principaux {#core-modules}

Lorsque `disableCoreModules` vaut `false` (valeur par défaut), le framework
charge automatiquement trois services principaux :

- `ConfigModule` — configuration typée avec des sources fichier/env/objet/argv.
  Voir [Configuration](../configuration/overview.md).
- `LoggerModule` — journalisation structurée basée sur pino. Voir
  [Journalisation](../logging/overview.md).
- `Netron` (`NETRON_TOKEN`) — une instance singleton Netron RPC configurée à
  partir de `config.netron`. Voir [Netron RPC](../netron.md).

Passez `disableCoreModules: true` si vous fournissez votre propre configuration,
votre journalisation et vos liaisons Netron.

## L'application en tant que participant DI {#the-application-as-a-di-participant}

L'application s'enregistre elle-même dans le conteneur sous le jeton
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

La plupart des services ne doivent pas dépendre directement de `IApplication` —
dépendre du service spécifique dont vous avez besoin (`LoggerService`, `ConfigService`)
est préférable. N'utilisez `ApplicationToken` que lorsque vous avez besoin du
noyau lui-même (contrôle du cycle de vie, abonnement aux événements, métriques d'exécution).

## Ce que le noyau expose {#what-the-kernel-exposes}

Consultez la documentation de référence propre à chaque fonctionnalité :

| Fonctionnalité        | Page                                                  |
| --------------------- | ----------------------------------------------------- |
| Amorçage              | [Amorçage](./bootstrap.md)                            |
| Hooks de cycle de vie | [Cycle de vie](./lifecycle.md)                        |
| Arrêt propre          | [Arrêt](./shutdown.md)                                |
| Santé                 | [Santé](./health.md)                                  |
| Événements            | [Événements](./events.md)                             |

## Conventions {#conventions}

- **Une seule Application par processus.** Un second appel à `Application.create()`
  dans le même processus est pris en charge mais rarement utile — le conteneur,
  le cycle de vie et le registre Netron ont tous une portée liée au processus.
- **`await` au niveau supérieur.** `Application.create` et `start` sont asynchrones.
  Utilisez toujours `await` avec eux au niveau supérieur.
- **Ne capturez pas toutes les erreurs.** Un échec dans `start()` doit faire planter
  le processus. Un superviseur (orchestrateur Omnitron, systemd, K8s) le redémarre.
  Capturer l'erreur et continuer laisse tourner un processus à moitié initialisé —
  précisément l'état que Titan est conçu pour éviter.

→ Référence : [Application Omnitron](../../omnitron/overview.md)
