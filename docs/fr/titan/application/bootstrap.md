---
sidebar_position: 1
id: "fr/titan/application/bootstrap"
slug: "/fr/docs/titan/application/bootstrap"
title: "Amorçage"
description: "Comment Application.create et start s'exécutent réellement."
locale: "fr"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "e0ab2ddf1214640a"
---

# Amorçage {#bootstrap}

L'amorçage fait le lien entre « j'ai une classe » et « j'ai un
service en cours d'exécution ». Trois étapes, dans cet ordre.

```mermaid
sequenceDiagram
  participant Code as Your code
  participant App as Application
  participant Cont as Container
  participant Mods as Modules
  participant Prov as Providers
  participant Net as Netron / Transports

  Code->>App: Application.create({ modules: [AppModule] })
  App->>Cont: new Container()
  App->>Mods: register core + AppModule + transitive imports
  Mods->>Cont: register providers
  Cont->>Cont: analyse graph, detect cycles
  App->>Prov: eagerly init singletons
  App-->>Code: Application (state: Created)

  Code->>App: app.start()
  App->>Prov: onInit (dep order)
  App->>Prov: onStart (dep order)
  App->>Net: bind transports (if configured)
  App-->>Code: state: Started
```

## Étape 1 — `Application.create(...)` {#step-1--applicationcreate}

Deux surcharges :

```typescript
// Form 1: module-first.
Application.create(AppModule, options?)

// Form 2: options-only — matches the canonical README example.
Application.create({ modules: [AppModule], ...otherOptions })
```

Fonctions utilitaires associées :

```typescript
import { createApp, createAndStartApp } from '@omnitron-dev/titan';

createApp           // sync new Application(options) — constructor only;
                    // core/extra modules register lazily on start()
createAndStartApp   // create + start in one call (see Step 2)
```

> **`createApp` n'est pas `Application.create`.** La racine du paquet tout comme
> `@omnitron-dev/titan/application` exportent la même fine enveloppe synchrone `createApp`
> autour du constructeur (`new Application(options)`). Elle n'enregistre **pas**
> de module principal, ni de modules centraux, et ne lance pas l'auto-découverte — ces opérations ont lieu
> dans la fabrique asynchrone `Application.create` (ou paresseusement pendant `start()`).
> Utilisez `Application.create({ modules: [...] })` lorsque vous souhaitez l'ensemble du câblage
> dès le départ.

Ce qui se passe à l'intérieur de `create` :

1. **Instance d'application** — `new Application(options)` construit
   l'instance avec son conteneur, sa machine à états de cycle de vie, son registre
   de modules et son coordinateur d'arrêt.
2. **Enregistrement du module principal** — si vous avez passé une classe de module en
   premier argument, elle est enregistrée.
3. **Services centraux** — sauf si `disableCoreModules: true`,
   `ConfigModule`, `LoggerModule`, **ainsi qu'** une instance singleton `Netron`
   (`NETRON_TOKEN`, configurée à partir de `config.netron`) sont enregistrés.
4. **Auto-découverte** — si `autoDiscovery: true` ou si `scanPaths` est
   défini, les modules sont découverts depuis le système de fichiers (désactivé par défaut).
5. **Modules supplémentaires** — tout élément dans `options.modules` est
   enregistré ensuite ; tout élément dans `options.imports` est importé par
   jeton.
6. **Fournisseurs au niveau racine** — si `options.providers` est défini, chaque
   tuple `[token, providerDef]` est enregistré directement dans le conteneur
   (sans `{ override: true }`, donc toute collision avec un jeton de module existant
   lève une erreur `DuplicateRegistrationError`).
7. **Initialisation immédiate des singletons** — `container.eagerlyInitialize()` s'exécute
   et résout les singletons immédiats (exécutant leurs hooks `@PostConstruct` / `onInit()`
   à ce stade — si l'appel `onInit()` d'un fournisseur immédiat lève une erreur,
   `Application.create()` échoue lui-même avant d'atteindre `app.start()`).

Une fois que `create` retourne, le conteneur est câblé et les fournisseurs immédiats sont
initialisés, tandis que les hooks `onStart` des modules ne se sont pas encore déclenchés. L'état est
`Created`.

## Étape 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Ce qui se passe, dans l'ordre :

1. **Transition d'état** — `Created → Starting`. La machine à états de cycle de vie
   prend le relais.
2. **Phase `onInit` (fournisseurs)** — les fournisseurs singletons immédiats ont déjà exécuté
   `onInit` / `@PostConstruct` en mode fail-fast dans **l'ordre des dépendances** lors de
   `eagerlyInitialize()` de `Application.create()` ; à la fin de `start()`,
   `container.initialize()` parcourt tous les hooks restants non initialisés
   de manière concurrente via `Promise.all` (en interceptant et journalisant les erreurs de hooks sans
   interrompre le démarrage).
3. **Phase `onStart` (modules et hooks de l'application)** — chaque classe `@Module` enregistrée
   implémentant `onStart(app)` s'exécute dans l'ordre des dépendances de modules, suivie
   des rappels `app.onStart()`. (Nexus DI n'appelle **pas** `onStart()` sur
   les fournisseurs individuels `@Injectable()` / `@Service()` — voir
   [Cycle de vie](./lifecycle.md).)
4. **Transition d'état** — `Starting → Started`.

Une fois que `start` est résolu, les fournisseurs ont exécuté `onInit` et les modules ont exécuté
`onStart`. L'application est **opérationnelle**.

> **Note d'implémentation.** Les hooks `onInit` / `@PostConstruct` des fournisseurs, exécutés
> en mode fail-fast et dans l'ordre des dépendances, s'exécutent pendant `eagerlyInitialize()` de `Application.create()`,
> tandis que le balayage `container.initialize()` à la fin de `start()` invoque
> tous les hooks restants non initialisés de manière concurrente via `Promise.all` et journalise
> les erreurs sans interrompre le démarrage. Les hooks `onStart(app)` des modules s'exécutent séquentiellement
> dans l'ordre des dépendances pendant `start()`. Ce sur quoi vous pouvez compter : les singletons
> immédiats terminent `onInit` dans l'ordre des dépendances avant qu'aucun `onStart` de module
> ne s'exécute. Ne dépendez pas de l'entrelacement temporel absolu des phases de fournisseurs
> non liés entre eux.

Un échec dans n'importe quelle phase interrompt le démarrage, annule les modules qui ont
atteint `onStart` (dans l'ordre inverse) via leur méthode `onStop`, libère le
conteneur, passe à l'état `Failed` et rejette la promesse avec l'erreur
d'origine.

## Étape 3 — exécution {#step-3--running}

Entre `start` et `stop`, l'application ne fait presque rien
par elle-même. Le noyau attend, à l'écoute de :

- Un appel à `stop()`.
- Un signal OS lié (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Une exception non interceptée ou un rejet de promesse non géré (configurable).

Lorsque l'un de ces événements se déclenche, le noyau passe à `Stopping` et
exécute le coordinateur d'arrêt (voir [Arrêt](./shutdown.md)).

## Variantes utiles {#useful-variants}

### `createAndStartApp` — lorsque vous souhaitez effectuer les deux appels ensemble {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [new AppModule()], // IModule instances; for @Module classes/dynamic modules use Application.create({ modules: [AppModule] })
});
```

Signature (issue du code source réel) :

```typescript
createAndStartApp(options?: {
  name?:    string;
  version?: string;
  config?:  any;
  modules?: IModule[];
}): Promise<IApplication>;
```

La fonction appelle `createApp(...)`, enregistre chaque instance `IModule` de la
liste via `app.use()`, puis attend `app.start()`. Passez ici des objets `IModule`
instanciés (et non des constructeurs de classes) ; pour les classes décorées par `@Module` ou
les modules dynamiques (`forRoot()`), utilisez `Application.create({ modules: [AppModule] })`
suivi de `await app.start()`. Utilisez `createAndStartApp` lorsque vous disposez d'instances `IModule`
et que vous n'avez pas besoin de l'état intermédiaire `Created`.

### `titan()` — le point d'entrée le plus simple {#titan--the-simplest-entry-point}

La Simple API dans `@omnitron-dev/titan/application` (l'export par défaut de
`@omnitron-dev/titan/application` ; la racine du paquet `@omnitron-dev/titan` n'a
pas d'export par défaut) englobe le tout :

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or shortcut options (normalizes port/redis/db and starts with modules: [] and autoDiscovery: true):
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Valeurs par défaut intelligentes : journalisation formatée en dev, JSON en prod, arrêt
gracieux activé, chemins de balayage définis. Utilisez-la pour les prototypes et les petites applications ;
pour les piles de production, utilisez explicitement `Application.create` afin que la
configuration soit visible.

## Diagnostics d'amorçage {#bootstrap-diagnostics}

Définissez `debug: true` ou `logging: { level: 'debug' }` pour voir chaque phase
dans le journal structuré. Recherchez les champs `phase` et `provider` pour
suivre l'ordre du cycle de vie.

## Anti-patrons {#anti-patterns}

- **Appeler `start` deux fois.** Une fois que `app.state === 'started'`, un second
  appel à `app.start()` lève une erreur `Conflict` (`409` —
  `'Application is already started or starting'`) ; seuls les appels concurrents effectués alors que
  l'application est encore dans l'état `Starting` fusionnent sur la promesse de démarrage en cours.
- **Journaliser depuis les constructeurs.** Les constructeurs s'exécutent pendant la résolution
  du conteneur, avant que `LoggerModule` n'ait complètement démarré. Utilisez plutôt `onInit`
  ou `onStart`.
- **Ouvrir des connexions dans les constructeurs.** Les constructeurs doivent rester
  légers. Ouvrez les ressources coûteuses dans `onStart`.
- **Intercepter les erreurs de `start` et continuer.** Un échec de `start`
  laisse l'application dans l'état `Failed`. Relancez l'erreur et laissez le superviseur
  redémarrer le processus.
