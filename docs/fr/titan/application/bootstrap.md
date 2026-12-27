---
sidebar_position: 1
id: "fr/titan/application/bootstrap"
slug: "/fr/docs/titan/application/bootstrap"
title: "Amorçage"
description: "Comment s'exécutent réellement Application.create et start."
locale: "fr"
canonicalId: "titan/application/bootstrap"
canonicalSha256: "0fa8ebb009e6c831"
---

# Amorçage {#bootstrap}

L'amorçage fait le pont entre « j'ai une classe » et « j'ai un service en cours d'exécution ». Trois étapes, dans cet ordre.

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

Assistants associés :

```typescript
import { createApp, createAndStartApp } from '@omnitron-dev/titan';

createApp           // sync new Application(options) — constructor only;
                    // core/extra modules register lazily on start()
createAndStartApp   // create + start in one call (see Step 2)
```

> **`createApp` n'est pas `Application.create`.** La fonction `createApp` exportée depuis la racine du paquet est un simple wrapper synchrone autour du constructeur (`new Application(options)`). Elle n'enregistre **pas** de module principal ni de modules cœur, et n'exécute pas l'auto-découverte — tout cela se produit dans la fabrique asynchrone `Application.create` (ou paresseusement pendant `start()`). Utilisez `Application.create({ modules: [...] })` lorsque vous souhaitez disposer du câblage complet dès le départ. (Il existe une autre fonction `createApp` dans la Simple API de `@omnitron-dev/titan/application` qui *est* liée à `Application.create`, mais l'export du barrel racine est bien la version synchrone.)

Ce qui se passe à l'intérieur de `create` :

1. **Instance d'application** — `new Application(options)` construit l'instance avec son conteneur, sa machine à états de cycle de vie, son registre de modules et son coordinateur d'arrêt.
2. **Enregistrement du module principal** — si vous avez passé une classe de module comme premier argument, elle est enregistrée.
3. **Modules cœur** — sauf si `disableCoreModules: true`, `ConfigModule` et `LoggerModule` sont enregistrés.
4. **Auto-découverte** — si `autoDiscovery: true` ou `scanPaths` est défini, les modules sont découverts depuis le système de fichiers (désactivé par défaut).
5. **Modules supplémentaires** — tout ce qui figure dans `options.modules` est enregistré ensuite ; tout ce qui figure dans `options.imports` est importé par jeton.
6. **Fournisseurs au niveau racine** — si `options.providers` est défini, un module racine synthétique les encapsule et enregistre chacun d'eux dans le conteneur.
7. **Initialisation anticipée des singletons** — `container.eagerlyInitialize()` s'exécute afin que les dépendances inter-modules puissent être résolues lorsque les hooks de cycle de vie se déclenchent.

Une fois que `create` a retourné, le conteneur est entièrement câblé mais **aucun hook de cycle de vie ne s'est encore déclenché**. L'état est `Created`.

## Étape 2 — `app.start()` {#step-2--appstart}

```typescript
await app.start();
```

Ce qui se passe, dans l'ordre :

1. **Transition d'état** — `Created → Starting`. La machine à états de cycle de vie prend le relais.
2. **Phase `onInit`** — chaque fournisseur qui implémente `OnInit` (ou possède une méthode `@PostConstruct`) s'exécute dans **l'ordre des dépendances**.
3. **Phase `onStart`** — chaque fournisseur qui implémente `OnStart` s'exécute dans l'ordre des dépendances. C'est là que la plupart des modules ouvrent leurs connexions externes.
4. **Transition d'état** — `Starting → Started`.

Une fois `start` résolu, chaque fournisseur a vu ses méthodes `onInit` et `onStart` appelées. L'application est **active**.

> **Note d'implémentation.** Les phases ci-dessus constituent le *contrat* garanti par le framework, et non une correspondance littérale 1:1 de l'ordre d'appel à l'intérieur de `_doStart`. En pratique, le conteneur Nexus déclenche la plupart des hooks `onInit` / `@PostConstruct` des fournisseurs pendant l'initialisation anticipée des singletons exécutée dans `Application.create` (ainsi qu'un balayage final `container.initialize()` en fin de `start`), tandis que les hooks `onStart` des modules s'exécutent pendant `start`. Ce sur quoi vous pouvez compter : le `onInit` d'un fournisseur se termine avant son propre `onStart`, et les deux respectent l'ordre des dépendances. Ne dépendez pas de l'entrelacement temporel absolu des phases de fournisseurs sans relation entre eux.

Un échec dans n'importe quelle phase interrompt le démarrage, annule les modules ayant atteint `onStart` (dans l'ordre inverse) via leur `onStop`, libère le conteneur, passe à l'état `Failed` et rejette avec l'erreur d'origine.

## Étape 3 — exécution {#step-3--running}

Entre `start` et `stop`, l'application ne fait presque rien d'elle-même. Le noyau attend et écoute :

- Un appel à `stop()`.
- Un signal OS lié (`SIGTERM`, `SIGINT`, `SIGHUP`).
- Une exception non interceptée ou une promesse rejetée non gérée (configurable).

Lorsque l'un de ces événements se produit, le noyau passe à `Stopping` et exécute le coordinateur d'arrêt (voir [Arrêt](./shutdown.md)).

## Variantes utiles {#useful-variants}

### `createAndStartApp` — lorsque vous voulez les deux appels ensemble {#createandstartapp--when-you-want-both-calls-together}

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

La fonction appelle `createApp(...)`, enregistre les éventuels modules de la liste via `app.use()`, puis attend `app.start()`. Utilisez-la lorsque vous n'avez pas besoin de l'état intermédiaire `Created`.

### `titan()` — le point d'entrée le plus simple {#titan--the-simplest-entry-point}

La Simple API dans `@omnitron-dev/titan/application` (réexportée en tant qu'export par défaut du paquet) encapsule tout :

```typescript
import titan from '@omnitron-dev/titan/application';

// Either a module…
const app = await titan(AppModule);

// …or a bare config, which builds the module for you:
const appFromConfig = await titan({ port: 3000, redis: 'localhost:6379' });
```

Valeurs par défaut intelligentes : journalisation lisible en développement, JSON en production, arrêt gracieux activé, chemins de scan définis. Utilisez-la pour les prototypes et les petites applications ; pour les piles de production, utilisez explicitement `Application.create` afin que la configuration reste visible.

## Diagnostics d'amorçage {#bootstrap-diagnostics}

Définissez `debug: true` ou `logging: { level: 'debug' }` pour voir chaque phase dans les journaux structurés. Recherchez les champs `phase` et `provider` pour tracer l'ordre du cycle de vie.

## Anti-patrons {#anti-patterns}

- **Appeler `start` deux fois.** C'est une opération sans effet après le premier démarrage réussi, mais compter sur l'idempotence masque des bogues.
- **Journaliser depuis les constructeurs.** Les constructeurs s'exécutent pendant la résolution du conteneur, avant que `LoggerModule` n'ait complètement démarré. Utilisez plutôt `onInit` ou `onStart`.
- **Ouvrir des connexions dans les constructeurs.** Les constructeurs doivent rester légers. Ouvrez les ressources coûteuses dans `onStart`.
- **Intercepter les erreurs de `start` et continuer.** Un `start` en échec laisse l'application dans l'état `Failed`. Relancez l'erreur et laissez le superviseur redémarrer le processus.
