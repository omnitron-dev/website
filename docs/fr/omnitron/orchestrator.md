---
sidebar_position: 5
id: "fr/omnitron/orchestrator"
slug: "/fr/docs/omnitron/orchestrator"
title: "Orchestrateur"
description: "Le pipeline de lancement par application — amorçage, fork, surveillance et transfert."
locale: "fr"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "08c870760fea48af"
---

# Orchestrateur {#orchestrator}

L'orchestrateur constitue le pipeline de lancement par application du démon. Le
démon décide **quand** démarrer une application ; l'orchestrateur gère le
**comment** — localiser le bootstrap, compiler TypeScript si nécessaire,
résoudre les dépendances, forker le(s) bon(s) processus enfant(s), câbler l'injection
de dépendances (DI), attacher un observateur de fichiers en développement, superviser
les plantages et arrêter proprement.

Vérifié par rapport à `src/orchestrator/` :

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — service de premier niveau
- `app-handle.ts` — état du superviseur par application
- `bootstrap-loader.ts` — localise et charge bootstrap.{js,ts}
- `bootstrap-process.ts` — point d'entrée de bootstrap par application (classique)
- `module-worker-process.ts` — point d'entrée par processus (mode worker)
- `classic-launcher.ts` — fork du bootstrap en mode classique
- `ts-compiler.ts` — compilation TypeScript JIT
- `file-watcher.ts` — rechargement à chaud en développement
- `dependency-resolver.ts` — ordre de démarrage selon la topologie
- `service-router.ts` — routage RPC vers les applications
- `process-janitor.ts` — nettoyage des processus orphelins et zombies
- `build-service.ts` — bundle / archive de production
:::

## Deux modes de lancement {#two-launch-modes}

L'orchestrateur prend en charge deux formes distinctes de lancement d'application.
Le mode est sélectionné strictement à partir de la déclaration `IEcosystemAppEntry` :
les entrées définissant `bootstrap` s'exécutent en **mode bootstrap (module-worker)**,
tandis que les entrées définissant `script` s'exécutent en **mode classique**.

### Mode classique {#classic-mode}

Un unique processus enfant exécute directement le fichier `script` de l'entrée
dans un groupe de processus détaché. Ce point d'entrée est responsable de la
création de chaque `Application`, de chaque `@Module` et de toute gestion interne
de sous-processus.

| Caractéristique                | Comportement                                                                       |
| ------------------------------ | ---------------------------------------------------------------------------------- |
| Forks                          | 1 par application                                                                  |
| Mémoire                        | Tous les modules Titan dans un seul processus                                      |
| Temps de démarrage             | Plus élevé — charge tout                                                           |
| Cas d'usage                    | Applications existantes, services de style monolithique                            |
| Sémantique de plantage         | À l'échelle de l'application ; tout le processus s'arrête, le démon le redémarre   |

### Mode module-worker (par défaut pour les nouvelles applications) {#module-worker-mode-default-for-new-apps}

Un processus enfant par `IProcessEntry` déclaré dans
`defineSystem({processes: [...]})`. Chaque enfant importe **uniquement**
le fichier de module de ce processus et exécute directement
`Application.create(module)`.

| Caractéristique                | Comportement                                                                            |
| ------------------------------ | --------------------------------------------------------------------------------------- |
| Forks                          | N — un par `IProcessEntry` (× `instances`)                                              |
| Mémoire                        | Minimum par processus — uniquement ce que ce module utilise                             |
| Temps de démarrage             | Plus faible par processus ; le total peut être similaire mais parallélisable            |
| Cas d'usage                    | Applications multi-processus modernes, pools de workers, exigences d'isolation          |
| Sémantique de plantage         | Par processus ; le démon redémarre uniquement le processus défaillant                   |

Définissez `bootstrap` sur `IEcosystemAppEntry` pour le mode module-worker
(`defineSystem` avec `processes: [...]`), ou `script` pour le mode classique à
processus unique.

## Descripteur d'application {#app-handle}

`AppHandle` est l'enregistrement de supervision par application conservé au sein
de l'orchestrateur. Il contient :

```typescript
class AppHandle {
  readonly entry:      IEcosystemAppEntry;
  readonly mode:       'classic' | 'bootstrap';
  get name():          string;        // entry.name
  // Classic mode only — raw ChildProcess
  childProcess:        ChildProcess | null;
  // Bootstrap mode — PM ProcessSupervisor + per-process workers
  supervisor:          ProcessSupervisor | null;
  // Timer for classic-mode crash restart backoff (cleared on explicit stop)
  crashRestartTimer:   ReturnType<typeof setTimeout> | null;
  // Restart accounting
  restarts:            number;
  // Persisted to the daemon state store
  status: 'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
}
```

Un `AppHandle` par application. Le descripteur survit aux redémarrages ; la
référence `childProcess` / `supervisor` est remplacée à chaque relance.

## Pipeline de lancement {#launch-pipeline}

```mermaid
sequenceDiagram
  participant D as Daemon
  participant Orch as Orchestrator
  participant BL as BootstrapLoader
  participant TSC as TS compiler
  participant DR as DepResolver
  participant CL as Launcher
  participant Child as Child process

  D->>Orch: launch(name)
  Orch->>BL: locate bootstrap path
  alt bootstrap is TypeScript (dev)
    BL->>TSC: compile to ESM
    TSC-->>BL: compiled artefact path
  end
  BL->>BL: import(bootstrap)
  BL-->>Orch: { mode, definition }
  alt mode = bootstrap (module-worker)
    Orch->>DR: resolve startup order
    DR-->>Orch: ordered processes
    loop per process
      Orch->>CL: fork module-worker-process.js
      CL-->>Child: spawn
      Child->>Child: init({bootstrapPath, processName})
      Child->>Child: Application.create(module)
      Child->>Child: onInit → onStart
      Child-->>Orch: ready handshake
    end
  else mode = classic
    Orch->>CL: fork entry.script (detached group)
    CL-->>Child: spawn
    Child->>Child: run script
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

L'échange de disponibilité (handshake) est obligatoire — le démon ne considère pas
une application comme « en cours d'exécution » tant qu'au moins un enfant n'a pas
signalé qu'il est prêt.

## Chargeur de bootstrap — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Charge le `bootstrapPath` explicite déclaré sur `IEcosystemAppEntry.bootstrap`.
En production, lorsque `bootstrapPath` pointe vers `/src/<rel>.ts` et que le fichier
compilé correspondant `/dist/<rel>.js` existe, `bootstrap-loader.ts` bascule
automatiquement vers ce fichier compilé (`toCompiledPath()`) ; il ne découvre pas
automatiquement des fichiers `<cwd>/dist/bootstrap.js` ou `<cwd>/src/bootstrap.ts`
non déclarés.

Lorsque le fichier résolu est en TypeScript, il passe par le compilateur TS
embarqué. Lorsqu'il s'agit déjà de JS compilé, il effectue directement un `import`.

## Compilateur TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Le lecteur de déclarations compile les définitions bootstrap TypeScript avec
esbuild afin que Node standard puisse inspecter une topologie fraîche avant de
démarrer les workers. Les lectures de déclarations, les builds de workers et les
recompilations surveillées partagent `runtime-package-resolution.ts` :

- Les dépendances TypeScript du workspace sont compilées avec leurs imports
  relatifs, leurs décorateurs et leurs propriétés de paramètres de constructeur.
  Les exports de paquets uniquement ESM fonctionnent.
- Les SDK compilés et les paquets du registre restent externes, préservant leurs
  identités de module et de DI installées. Chaque import conserve la dépendance
  sélectionnée depuis son paquet d'origine, y compris la version de dépendance
  privée d'une bibliothèque.
- Les chemins externes sont relatifs au **répertoire de sortie physique**. Un projet
  enregistré peut être un lien symbolique de répertoire ; Node résout ce lien
  symbolique lors de l'importation de la sortie. Utiliser sa profondeur lexicale
  produirait un chemin de dépendance invalide. Les chemins ESM préservent également
  les espaces, `#` et `%` via l'encodage URL.

Qualifiez une pile de développement via son chemin enregistré, y compris tout
lien symbolique, et pas uniquement via le répertoire de travail physique. Vérifiez
un lancement initial, une modification de bibliothèque partagée qui déclenche une
recompilation surveillée, ainsi qu'un nouveau redémarrage manuel après avoir
désactivé la surveillance. Cela valide la même politique de compilation que celle
utilisée par le propriétaire résident.

> Ce module est `@deprecated` — remplacé par `BuildService`,
> qui pré-bundle chaque point d'entrée. Il est conservé pour le
> repli du chargeur de bootstrap et la compatibilité avec le lanceur classique.

| Comportement                   | Quand                                                                                                                                   |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| Compilation à neuf             | Démarrage à froid ; défaut de cache (selon le mtime source)                                                                             |
| Sortie en cache réutilisée     | `mtime` source inchangé depuis la dernière compilation                                                                                  |
| Erreurs de compilation         | Levées — remontées à l'appelant                                                                                                         |
| Source maps                    | Non émises (`sourcemap: false`)                                                                                                         |
| Emplacement de sortie          | À côté de la source sous forme `<name>.omnitron-compiled.mjs` (ignoré par Git), supprimé après import dans le chemin du démon — aucun répertoire de cache global |

## Résolveur de dépendances — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Lit le graphe de topologie induit par les déclarations `topology` de chaque
processus (`expose` / `access`). Calcule un ordre de démarrage de sorte que les
**fournisseurs** démarrent avant les **consommateurs** :

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

Un processus déclarant `topology: { access: ['SomeService'] }`
attend que le processus déclarant `topology: { expose: true }` sur
`SomeService` soit prêt. Les cycles sont détectés et signalés comme
erreurs de configuration au démarrage.

## Routeur de services — `service-router.ts` {#service-router--service-routerts}

Route les appels RPC entre l'orchestrateur et les processus individuels de
l'application. Lorsque l'appel `exec({name, service, method, args})` du démon
arrive, le routeur :

1. Recherche le `AppHandle` par nom d'application.
2. Trouve le processus au sein de l'application qui héberge le service demandé
   (via la carte des services découverts).
3. Relaie l'appel via le transport Netron de ce processus.
4. Retourne le résultat.

Pour le mode pool (`instances > 1`), le routeur répartit les appels via
`execute()` du pool PM, qui équilibre la charge entre les instances selon
une politique de choix de puissance deux (P2C).

## Observateur de fichiers — `file-watcher.ts` {#file-watcher--file-watcherts}

En mode développement (ou lorsque `watch` est activé pour une application),
l'orchestrateur exécute un `FileWatcher` par application reposant sur la fonction
native de Node `fs.watch({ recursive: true })` (et non chokidar). Lors d'une
modification de fichier :

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Heuristiques :

- **Les applications en mode bootstrap ignorent complètement `fs.watch`.** Leur
  graphe d'importation est surveillé avec précision par `BuildService` (`context.watch`
  d'esbuild), qui sait exactement quels fichiers contribuent au bundle — exécuter
  `fs.watch` sur la même arborescence en plus de cela produisait des déclenchements
  de redémarrage dupliqués et décalés (une cause majeure des tempêtes de redémarrages
  en mode dev).
- **Les applications classiques / hors bootstrap** utilisent l'observateur `fs.watch`,
  qui applique un anti-rebond (debounce) lors d'un changement puis appelle `restartApp`.
- Un répertoire surveillé manquant est journalisé au niveau **error** (le rechargement
  à chaud est sinon silencieusement cassé), et non warn.
- **Compilation avant arrêt et incidents de surveillance :** avant d'arrêter la
  génération en service, le propriétaire d'exécution prépare tous les bundles de
  processus (ou compile le TypeScript classique / exécute une vérification syntaxique
  Node sur le JavaScript classique). Un échec de build laisse intact le PID en
  service ainsi que l'enregistrement de surveillance, enregistre un
  `SourceWatchReading` structuré (`build.state`, `attempt`, `accepted`, et `issue`
  assaini exposés par `omnitron watch status` et la Console), et supprime les points
  d'entrée compilés temporaires détenus à la sortie de l'enfant.

L'anti-rebond par défaut est de **300 ms**, configurable par application via la
configuration `watch` ; les enregistrements d'éditeur produisent souvent plusieurs
événements, l'observateur regroupe donc une rafale en un seul redémarrage par fenêtre.

## Lanceur classique — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Forke `entry.script` directement dans un groupe de processus détaché (en compilant
`.ts` via esbuild avec un repli sur `tsx`) et attend qu'il soit prêt. Il gère :

- Le chaînage stdio pour la collecte des journaux.
- La transmission des signaux (`SIGTERM` → enfant).
- La détection des plantages via l'observation du code de sortie et le nettoyage des points d'entrée compilés temporaires détenus à la sortie de l'enfant (ignorés par l'observateur de fichiers).
- Un temporisateur de backoff de redémarrage après plantage par application.

## Point d'entrée module-worker — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

La classe générique compatible `@Process` que le runtime de workers PM instancie
pour chaque entrée de topologie basée sur les modules (une par `IProcessEntry`).
L'orchestrateur les câble via un `ProcessSupervisor` PM plutôt que de forker
ce fichier directement. Chaque worker :

1. Reçoit son `bootstrapPath` + `processName` via
   `init(bootstrapPath, processName)`.
2. Charge la définition de bootstrap pour trouver le
   `IProcessEntry` correspondant.
3. Importe le fichier `module` du processus.
4. Découvre le fournisseur décoré avec `@Service` dans les
   métadonnées du module.
5. Crée une `Application` Titan avec le module de l'entrée.
6. Exécute le cycle de vie (`onInit` → `onStart` ; lorsque `activation: 'after-ready'` est déclaré,
   `hooks.prepare(app, signal)` retourne une `PreparedOperation`, et le propriétaire vérifie
   tous les workers et les sondes avant d'appeler `claim` puis de nouveau avant `activate`, en drainant
   le travail préparé avant la libération du fournisseur).
7. Expose les méthodes du service via Netron RPC et signale qu'il
   est prêt.

Un invariant clé : l'enfant importe le **seul fichier de module**
déclaré dans `IProcessEntry.module` — et non l'intégralité du bootstrap —
de sorte qu'une application avec 10 processus charge 10 sous-ensembles de code disjoints.

## Identité Titan et chemins d'application installés {#titan-identity-and-installed-application-paths}

L'application et son adaptateur d'amorçage doivent résoudre la même installation physique de Titan. Deux copies d'une même version exportent des classes `Container` différentes. Si l'injection de dépendances signale une incompatibilité d'identité, vérifiez les deux chemins dans le diagnostic de démarrage et restaurez l'installation figée de l'application.

Les démons couplés comme les démons résidents résolvent l'adaptateur à partir des dépendances actuelles de l'application. Un nouveau lecteur s'exécute une fois par génération d'application, de sorte que les processus uniques et les workers de pool partagent l'adaptateur choisi. Un adaptateur endommagé ou une installation Titan différente empêche le lancement. Lorsque seul Titan est installé, l'application peut utiliser un adaptateur du propriétaire qui résout ce même Titan.

Le mode couplé accepte également un amorçage brut sans aucun paquet du framework installé ni déclaré. Dans ce cas, le démon fournit son propre adaptateur.

Ce comportement est annoncé via la capacité du propriétaire `applicationRuntimeResolution: 1`, signalée dans `execution.ownerCapabilities` par `omnitron status --json` et l'API d'état partagée du démon. Les propriétaires plus anciens peuvent conserver les résolutions de paquets Node d'un redémarrage d'application à l'autre. Le remplacement de `node_modules` sous le même chemin d'amorçage absolu peut alors lancer l'adaptateur précédent sur la nouvelle application. La mise à jour du backend seul ne met pas à jour le résolveur du propriétaire. Restaurez le SDK applicatif cohérent précédent ou préparez une transition qualifiée du propriétaire avec une mise en pause de l'application et un retour arrière.

Pour une mise à jour du SDK en développement, mettez en pause uniquement les observateurs de sources et les applications concernés, effectuez l'installation figée normale des dépendances, puis redémarrez ces applications via Omnitron pour reconstruire leurs points d'entrée. Préservez les sélections d'observateurs des autres projets. Vérifiez la disponibilité avant de restaurer la sélection d'origine. La qualification doit tester la mise à niveau et le retour arrière sous un même propriétaire résident ; un import réussi depuis un nouveau shell ne couvre pas son historique de résolution mis en cache.

Pour une application installée, conservez chaque révision de code et ses dépendances dans un répertoire physique distinct. Préservez les chemins d'enregistrement et d'état du projet. Vérifiez le nouveau lancement via le propriétaire existant, répétez le démarrage ordinaire de l'application et testez le retour à l'installation précédente. Vérifiez séparément les commandes de tâches lorsqu'une tâche planifiée lance son propre interpréteur. Une pile de développement locale ordinaire exécute son arbre de travail.

## Nettoyeur de processus — `process-janitor.ts` {#process-janitor--process-janitorts}

Balayage en arrière-plan qui récupère :

- **Orphelins** — les processus enfants dont le `AppHandle` n'existe plus (par exemple, si le démon a été tué en plein lancement).
- **Zombies** — les enfants terminés dont le statut de sortie n'a pas encore été collecté.

Il s'exécute périodiquement et n'est jamais assez agressif pour tuer des enfants légitimes. L'existence du nettoyeur garantit qu'un redémarrage du démon ne laisse aucune fuite de PID enfants orphelins.

## Service de build — `build-service.ts` {#build-service--build-servicets}

Pré-empactète chaque point d'entrée de processus (via esbuild) dans le répertoire `.omnitron-build/` de l'application afin que le démon importe un unique `bootstrap.js` compilé au lieu de recompiler les sources à chaque lancement. Il s'agit du chemin de regroupement à l'exécution ; il pilote également l'observateur du graphe d'imports esbuild utilisé pour le rechargement à chaud en mode amorçage.

> L'**archive tar** de déploiement pour `omnitron deploy build <app>` suit un chemin distinct : elle passe par `ArtifactBuilder` (`src/project/artifact-builder.ts`), qui exécute le `pnpm build` de l'application, résout les dépendances du workspace et écrit `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`. La CLI signale le chemin, la version, la taille et la somme de contrôle de l'artefact.

## Sémantique de rechargement {#reload-semantics}

`omnitron reload <app>` déclenche un rechargement progressif lorsque cela est pris en charge :

- En **mode module-worker** : `ProcessSupervisor.restartChild()` redémarre séquentiellement chaque processus enfant déclaré, en **s'arrêtant au premier échec d'enfant, changement d'identité ou dépassement du délai de santé de 30 secondes** plutôt que de passer aux enfants suivants. Les pools multi-instances (`instances > 1`) drainent les workers tout en préparant leurs remplaçants ; les enfants mono-instance s'arrêtent et redémarrent avec une brève interruption.
- En **mode classique** (ou pour toute application sans superviseur) : bascule directement vers `restartApp(name)` (arrêt puis démarrage — sans fork côte à côte).

(Omettre `<app>` dans `omnitron reload` appelle `restartAll()`.)

## Contrôle de surveillance (API opérateur) {#watch-control-operator-api}

Le service `OmnitronDaemon` expose :

| Méthode                                   | Effet                                                 |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | Démarre la surveillance des applications listées (toutes si omis) → `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | Arrête tous les observateurs de fichiers              |
| `getWatchStatus()`                        | `{ enabled, watching, reason?, apps: WatchedApplication[] }` où chaque entrée porte `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Inspecte, suspend ou reprend la surveillance des sources par application avec des reçus |

La CLI expose implicitement ces opérations via l'option `--no-watch` sur `omnitron up` — à l'exécution, vous pouvez basculer ce comportement sans redémarrage.

## Observabilité par application {#per-app-observability}

Chaque application lancée remonte :

- **Journaux stdio** → ingérés par le service de collecte de journaux du démon.
- **Métriques de processus** échantillonnées par le démon. Les échantillons des workers atteignent le contrôleur via la boîte d'envoi de réplication authentifiée.
- **Sondes de santé** → interrogées par le planificateur de santé du démon.
- **Prêt / arrêt** → négociation IPC sur le canal fork.

L'orchestrateur instrumente chaque fork pour que ces signaux soient automatiques — les applications n'ont rien à câbler explicitement au-delà du chargement des modules `titan-health` / `titan-metrics`.

## Récupération après défaillance {#failure-recovery}

| Symptôme                           | Réponse de l'orchestrateur                                     |
| ---------------------------------- | -------------------------------------------------------------- |
| L'enfant se termine avec un code non nul | Appliquer la politique de redémarrage ; temporisation ; persister `restarts++` |
| Délai dépassé sur la négociation de disponibilité de l'enfant | Traiter comme un échec de démarrage ; temporisation ; réessayer jusqu'à `maxRestarts` |
| Incompatibilité d'identité du conteneur | Faire remonter l'erreur ; marquer l'application `crashed` ; aucune nouvelle tentative automatique |
| Erreur de compilation TS           | Faire remonter l'erreur ; en mode dev, l'observateur réessaiera à l'enregistrement suivant |
| Module d'amorçage introuvable      | Marquer `crashed` ; faire remonter l'erreur du chargeur        |
| Le nettoyeur trouve un orphelin    | Envoyer `SIGKILL` à l'orphelin ; journaliser                   |

## Anti-modèles {#anti-patterns}

- **Un unique amorçage massif avec de nombreux `@Module` en mode classique.** Charge tout dans un seul processus. Préférez le mode module-worker avec un processus par domaine fonctionnel.
- **Modifier directement la base d'état du démon pour supprimer une application plantée.** Utilisez `omnitron stop project/stack/app` pour agir sur l'application concernée.
- **Observateur de fichiers en production.** Consomme du CPU inutilement et risque de recharger à chaud la production par accident lors d'une poussée de configuration. Les écosystèmes de production doivent définir `watch: false` sur la pile ou l'entrée d'application (ou démarrer le démon avec `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1`).
- **Déclarations de topologie cycliques.** Le résolveur de dépendances détecte les cycles et refuse de démarrer. Refactorisez pour rompre le cycle (souvent en introduisant un module d'interface partagé que les deux côtés importent).
- **Mélanger le mode classique et le mode worker dans une même application.** Choisissez-en un seul. L'orchestrateur peut exécuter les deux modes côte à côte, mais uniquement d'une application à l'autre — au sein d'une même application, le mode est global.

## Acquittements d'arrêt {#stop-acknowledgements}

Une application n'est marquée `stopped` qu'après confirmation de l'arrêt par son superviseur, son groupe de processus classique et ses pools de topologie. Les pools en échec conservent leurs handles pour la récupération. Le lanceur classique utilise l'utilitaire de terminaison de processus de Titan ; un signal envoyé ou une attente expirée ne peut pas devenir un arrêt réussi.

Le démontage de l'infrastructure signale les conteneurs en échec et conserve la propriété de la pile ainsi que les réservations de ports jusqu'à ce que la suppression réussisse. L'adaptateur Docker Xec résout un nom vers un ID de conteneur immuable et vérifie son absence après suppression. Un nom remplacé, un démon indisponible ou une requête refusée constitue un échec explicite.

L'adaptateur Docker Xec préserve le délai de grâce d'arrêt demandé et laisse le temps nécessaire à l'acquittement du transport. Si l'échéance expire, le résultat est inconnu. Inspectez le conteneur via son ID d'origine avant de réessayer ou d'escalader.

Le retrait du service RPC fait partie de l'acquittement. Un retrait en échec conserve son routeur pour une nouvelle tentative tandis que la terminaison du processus se poursuit. Les pools détruits rejettent les lancements tardifs en arrière-plan ; la destruction est définitive.

Le propriétaire stocke une barrière SQLite à durabilité FULL par projet/pile. Elle lie l'arrêt aux générations exactes de handles et à une identité d'opération. La reprise automatique ne peut pas annuler un arrêt délibéré. Consultez [arrêts de pile confirmés](./projects.md#confirmed-stack-stops) pour les reçus du contrôleur et des nœuds, les prérequis de déploiement et les limites d'allocation restantes.

## Voir aussi {#see-also}

- [Démon](./daemon.md) — ce qui invoque l'orchestrateur
- [Architecture](./architecture.md) — où s'inscrit l'orchestrateur
- [titan-pm](../titan/modules/pm.mdx) — le gestionnaire de processus sur lequel s'appuie l'orchestrateur
- [Référence des services](./services-reference.md) — `OmnitronDaemon.exec` passe par le routeur de services
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
