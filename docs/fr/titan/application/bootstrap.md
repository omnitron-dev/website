---
sidebar_position: 1
id: "fr/titan/application/bootstrap"
slug: "/fr/docs/titan/application/bootstrap"
title: "Amorçage"
description: "Comment Application.create et start s'exécutent réellement."
locale: "fr"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "03a8dc7481c1acf4"
---

# Amorçage {#bootstrap}

L'amorçage fait le lien entre « j'ai une classe » et « j'ai un service
en cours d'exécution ». Trois étapes, dans cet ordre.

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

> **`createApp` n'est pas `Application.create`.** La racine du paquet
> et `@omnitron-dev/titan/application` exportent tous deux le même
> wrapper synchrone léger `createApp` autour du constructeur
> (`new Application(options)`). Il n'enregistre **pas** de module
> principal, ni de modules centraux, et ne lance pas l'auto-découverte —
> ces opérations se déroulent dans la fabrique asynchrone
> `Application.create` (ou de manière différée lors de `start()`).
> Utilisez `Application.create({ modules: [...] })` lorsque vous
> souhaitez obtenir l'assemblage complet dès le départ.

Ce qui se passe dans `create` :

1. **Instance d'application** — `new Application(options)` construit
   l'instance avec son conteneur, sa machine à états de cycle de vie,
   son registre de modules et son coordinateur d'arrêt.
2. **Enregistrement du module principal** — si vous avez passé une
   classe de module comme premier argument, elle est enregistrée.
3. **Services centraux** — sauf si `disableCoreModules: true`,
   `ConfigModule`, `LoggerModule` **et** une instance singleton de
   `Netron` (`NETRON_TOKEN`, configurée à partir de `config.netron`)
   sont enregistrés.
4. **Auto-découverte** — si `autoDiscovery: true` ou `scanPaths` est
   défini, les modules sont découverts depuis le système de fichiers
   (désactivé par défaut).
5. **Modules supplémentaires** — tout élément dans `options.modules` est
   enregistré ensuite ; tout élément dans `options.imports` est importé
   par jeton.
6. **Fournisseurs au niveau racine** — si `options.providers` est défini,
   chaque tuple `[token, providerDef]` est enregistré directement dans le
   conteneur (sans `{ override: true }`, donc toute collision avec un
   jeton de module existant lève `DuplicateRegistrationError`).
7. **Initialisation anticipée des singletons** —
   `container.eagerlyInitialize()` s'exécute et résout les singletons
   anticipés (en exécutant leurs hooks `@PostConstruct` / `onInit()` à
   ce stade précis — si le `onInit()` d'un fournisseur anticipé lève une
   erreur, `Application.create()` échoue avant même que `app.start()` ne
   soit atteint).

Une fois que `create` retourne, le conteneur est câblé et les
fournisseurs anticipés sont initialisés, tandis que les hooks `onStart`
des modules ne se sont pas encore déclenchés. L'état est `Created`.

## Étape 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Ce qui se passe, dans l'ordre :

1. **Transition d'état** — `Created → Starting`. La machine à états de
   cycle de vie prend le relais.
2. **Phase `onInit` (fournisseurs)** — chaque fournisseur qui implémente
   `OnInit` (ou possède une méthode `@PostConstruct`) s'exécute dans
   **l'ordre des dépendances**.
3. **Phase `onStart` (modules et hooks d'application)** — chaque classe
   `@Module` enregistrée implémentant `onStart(app)` s'exécute dans
   l'ordre de dépendance des modules, suivie des callbacks
   `app.onStart()`. (Nexus DI n'appelle **pas** `onStart()` sur les
   fournisseurs `@Injectable()` / `@Service()` individuels — voir
   [Cycle de vie](./lifecycle.md).)
4. **Transition d'état** — `Starting → Started`.

Une fois que `start` se résout, les fournisseurs ont exécuté `onInit` et
les modules ont exécuté `onStart`. L'application est **en ligne**.

> **Note d'implémentation.** Les phases ci-dessus constituent le
> *contrat* garanti par le framework, et non une correspondance
> littérale 1:1 de l'ordre d'appel dans `_doStart`. En pratique, le
> conteneur Nexus déclenche la plupart des hooks `onInit` /
> `@PostConstruct` des fournisseurs lors de l'initialisation anticipée
> des singletons exécutée dans `Application.create` (ainsi qu'un dernier
> passage `container.initialize()` à la fin de `start`), tandis que les
> hooks `onStart` des modules s'exécutent pendant `start`. Ce sur quoi
> vous pouvez compter : le `onInit` d'un fournisseur se termine avant
> son propre `onStart`, et les deux respectent l'ordre des dépendances.
> Ne dépendez pas de l'entrelacement temporel absolu des phases de
> fournisseurs sans lien entre eux.

Un échec à n'importe quelle phase interrompt le démarrage, annule les
modules qui ont atteint `onStart` (dans l'ordre inverse) via leur
`onStop`, libère le conteneur, passe à l'état `Failed` et rejette la
promesse avec l'erreur d'origine.

## Étape 3 — exécution {#step-3--running}

Entre `start` et `stop`, l'application ne fait presque rien par
elle-même. Le noyau attend, à l'écoute de :

- Un appel à `stop()`.
- Un signal système lié (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Une exception non interceptée ou un rejet de promesse non géré
  (configurable).

Lorsque l'un de ces événements se produit, le noyau passe à l'état
`Stopping` et exécute le coordinateur d'arrêt (voir
[Arrêt](./shutdown.md)).

## Variantes utiles {#useful-variants}

### `createAndStartApp` — pour enchaîner les deux appels {#createandstartapp--when-you-want-both-calls-together}

```typescript
import { createAndStartApp } from '@omnitron-dev/titan';

const app = await createAndStartApp({
  name:    'my-app',
  version: '1.0.0',
  modules: [AppModule],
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

La fonction appelle `createApp(...)`, enregistre tous les modules de la
liste via `app.use()`, puis attend `app.start()`. Utilisez-la lorsque
vous n'avez pas besoin de l'état intermédiaire `Created`.

### `titan()` — le point d'entrée le plus simple {#titan--the-simplest-entry-point}

L'API Simple dans `@omnitron-dev/titan/application` (l'export par défaut
de `@omnitron-dev/titan/application` ; la racine du paquet
`@omnitron-dev/titan` n'a pas d'export par défaut) encapsule le tout :

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Valeurs par défaut intelligentes : journalisation lisible en
développement, JSON en production, arrêt gracieux activé, chemins
d'analyse configurés. À utiliser pour les prototypes et les petites
applications ; pour les piles de production, utilisez
`Application.create` explicitement afin que la configuration reste
visible.

## Diagnostics d'amorçage {#bootstrap-diagnostics}

Définissez `debug: true` ou `logging: { level: 'debug' }` pour voir
chaque phase dans le journal structuré. Recherchez les champs `phase` et
`provider` pour tracer l'ordre du cycle de vie.

## Anti-patrons {#anti-patterns}

- **Appeler `start` deux fois.** Une fois `app.state === 'started'`, un
  second appel à `app.start()` lève `Conflict` (`409` —
  `'Application is already started or starting'`) ; seuls les appels
  concurrents tant que l'application est encore dans l'état `Starting`
  se regroupent sur la promesse de démarrage en cours.
- **Journaliser depuis les constructeurs.** Les constructeurs
  s'exécutent pendant la résolution du conteneur, avant que
  `LoggerModule` n'ait complètement démarré. Utilisez plutôt `onInit`
  ou `onStart`.
- **Ouvrir des connexions dans les constructeurs.** Les constructeurs
  doivent rester légers. Ouvrez les ressources coûteuses dans `onStart`.
- **Intercepter les erreurs de `start` et continuer.** Un `start` en
  échec laisse l'application dans l'état `Failed`. Relancez l'erreur et
  laissez le superviseur redémarrer le processus.
