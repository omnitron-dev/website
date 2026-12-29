---
sidebar_position: 5
id: "fr/omnitron/orchestrator"
slug: "/fr/docs/omnitron/orchestrator"
title: "Orchestrateur"
description: "Le pipeline de lancement par application — amorçage, fork, surveillance et passage de relais."
locale: "fr"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "e9d493c3a569ace8"
---

# Orchestrateur {#orchestrator}

L'orchestrateur est le pipeline de lancement par application du démon. Le
démon décide **quand** démarrer une application ; l'orchestrateur gère le
**comment** : localiser le fichier d'amorçage (bootstrap), compiler TypeScript si nécessaire,
résoudre les dépendances, forker le ou les bons processus enfants, câbler l'injection de dépendances (DI),
attacher un observateur de fichiers en développement, superviser les plantages et arrêter
l'application proprement.

Vérifié par rapport à `src/orchestrator/` :

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — service de haut niveau
- `app-handle.ts` — état de supervision par application
- `bootstrap-loader.ts` — localise et charge `bootstrap.{js,ts}`
- `bootstrap-process.ts` — point d'entrée d'amorçage par application (classique)
- `module-worker-process.ts` — point d'entrée par processus (mode worker)
- `classic-launcher.ts` — fork l'amorçage en mode classique
- `ts-compiler.ts` — compilation TypeScript JIT
- `file-watcher.ts` — rechargement à chaud en développement
- `dependency-resolver.ts` — ordonnancement du démarrage par topologie
- `service-router.ts` — routage RPC vers les applications
- `process-janitor.ts` — récupération des processus orphelins et zombies
- `build-service.ts` — bundle de production / archive tar
:::

## Deux modes de lancement {#two-launch-modes}

L'orchestrateur prend en charge deux formes distinctes de lancement d'application. Le mode est sélectionné
strictement à partir de la déclaration `IEcosystemAppEntry` : les entrées définissant `bootstrap`
s'exécutent en **mode bootstrap (module-worker)**, tandis que les entrées définissant `script` s'exécutent en
**mode classique**.

### Mode classique {#classic-mode}

Un seul processus enfant exécute directement le fichier `script` de l'entrée dans un groupe
de processus détaché. Ce point d'entrée est responsable de la création de chaque
`Application`, de chaque `@Module` et de toute gestion interne de
sous-processus.

| Caractéristique                | Comportement                                                           |
| ------------------------------ | ---------------------------------------------------------------------- |
| Forks                          | 1 par application                                                      |
| Mémoire                        | Tous les modules Titan dans un seul processus                          |
| Temps de démarrage             | Plus élevé — charge tout d'un coup                                     |
| Cas d'usage                    | Applications héritées, services de style monolithique                  |
| Sémantique en cas de plantage  | À l'échelle de l'application ; tout le processus meurt, le démon le redémarre |

### Mode module-worker (par défaut pour les nouvelles applications) {#module-worker-mode-default-for-new-apps}

Un processus enfant par `IProcessEntry` déclaré dans
`defineSystem({processes: [...]})`. Chaque enfant importe **uniquement**
le fichier de module de ce processus et exécute directement `Application.create(module)`.

| Caractéristique                | Comportement                                                                    |
| ------------------------------ | ------------------------------------------------------------------------------- |
| Forks                          | N — un par `IProcessEntry` (× `instances`)                                      |
| Mémoire                        | Minimale par processus — uniquement ce que ce module utilise                    |
| Temps de démarrage             | Plus faible par processus ; le total peut être similaire mais parallélisable    |
| Cas d'usage                    | Applications multi-processus modernes, pools de workers, besoins d'isolation    |
| Sémantique en cas de plantage  | Par processus ; le démon redémarre uniquement le processus défaillant           |

Définissez `bootstrap` sur `IEcosystemAppEntry` pour le mode module-worker (`defineSystem`
avec `processes: [...]`), ou `script` pour le mode classique à processus unique.

## Descripteur d'application {#app-handle}

`AppHandle` est l'enregistrement de supervision par application conservé dans
l'orchestrateur. Il contient :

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

Il existe un `AppHandle` par application. Le descripteur survit aux redémarrages ; la
référence `childProcess` / `supervisor` est remplacée à chaque
relance.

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

La poignée de main de disponibilité (ready handshake) est obligatoire : le démon ne considère
pas une application comme « en cours d'exécution » tant qu'au moins un enfant n'a pas signalé qu'il est prêt.

## Chargeur d'amorçage — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Charge le chemin explicite `bootstrapPath` déclaré sur `IEcosystemAppEntry.bootstrap`.
En production, lorsque `bootstrapPath` pointe vers `/src/<rel>.ts` et que la sortie de build
correspondante `/dist/<rel>.js` existe, `bootstrap-loader.ts` bascule automatiquement vers ce
fichier compilé (`toCompiledPath()`) ; il ne découvre pas automatiquement les fichiers
non déclarés `<cwd>/dist/bootstrap.js` ou `<cwd>/src/bootstrap.ts`.

Lorsque le fichier résolu est en TypeScript, il passe par le compilateur
TS intégré. Lorsqu'il s'agit déjà de JS compilé, il l'importe directement via `import`.

## Compilateur TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Le lecteur de déclarations compile les définitions d'amorçage TypeScript avec esbuild afin que
Node standard puisse inspecter une topologie fraîche avant de démarrer les workers. Les lectures de déclarations,
les builds de workers et les reconstructions surveillées partagent `runtime-package-resolution.ts` :

- Les dépendances TypeScript du workspace sont compilées avec leurs imports relatifs,
  leurs décorateurs et leurs propriétés de paramètres de constructeur. Les exports de paquets uniquement ESM fonctionnent.
- Les paquets compilés du SDK et du registre restent externes, préservant ainsi leurs identités
  de module et de DI installées. Chaque import conserve la dépendance sélectionnée depuis son
  paquet d'origine, y compris la version de dépendance privée d'une bibliothèque.
- Les chemins externes sont relatifs au **répertoire de sortie physique**. Un projet enregistré
  peut être un lien symbolique de répertoire ; Node résout ce lien symbolique lors de l'import
  de la sortie. Utiliser sa profondeur lexicale produirait un chemin de dépendance invalide.
  Les chemins ESM préservent également les espaces, `#` et `%` grâce à l'encodage d'URL.

Qualifiez une pile de développement via son chemin enregistré, y compris tout lien symbolique,
et pas uniquement via le checkout physique. Vérifiez un lancement initial, une modification de bibliothèque partagée
déclenchant une reconstruction surveillée, ainsi qu'un nouveau redémarrage manuel après avoir désactivé
la surveillance. Cela permet de vérifier la même politique de compilation que celle utilisée par le propriétaire résident.

> Ce module est `@deprecated` — remplacé par `BuildService`,
> qui pré-bundle chaque point d'entrée. Il est conservé pour la solution de repli
> de `bootstrap-loader` et la compatibilité avec `classic-launcher`.

| Comportement                       | Quand                                                                  |
| ---------------------------------- | ---------------------------------------------------------------------- |
| Compilation fraîche                | Démarrage à froid ; défaut de cache (selon le `mtime` source)          |
| Sortie en cache réutilisée         | Le `mtime` source est inchangé depuis la dernière compilation          |
| Erreurs de compilation             | Levées — remontées à l'appelant                                        |
| Source maps                        | Non émises (`sourcemap: false`)                                        |
| Emplacement de sortie              | À côté de la source sous `<name>.omnitron-compiled.mjs` (ignoré par git), supprimé (`unlink`) après import dans le chemin du démon — aucun répertoire de cache global |

## Résolveur de dépendances — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Lit le graphe de topologie induit par les déclarations `topology` de chaque processus
(`expose` / `access`). Calcule un ordre de démarrage de sorte
que les **fournisseurs** démarrent avant les **consommateurs** :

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

Route les appels RPC entre l'orchestrateur et les différents processus
applicatifs. Lorsque la commande `exec({name, service, method, args})` du démon
arrive, le routeur :

1. Recherche l'`AppHandle` par nom d'application.
2. Trouve le processus au sein de l'application qui héberge le service
   demandé (via la table des services découverts).
3. Relaie l'appel via le transport Netron de ce processus.
4. Retourne le résultat.

En mode pool (`instances > 1`), le routeur distribue les appels via
la méthode `execute()` du pool PM, qui répartit la charge entre les instances
selon une politique P2C (*power-of-two-choices*).

## Surveillance de fichiers — `file-watcher.ts` {#file-watcher--file-watcherts}

En mode développement (ou lorsque le `watch` d'une application est activé),
l'orchestrateur exécute un `FileWatcher` par application basé sur la fonction native de Node
`fs.watch({ recursive: true })` (et non chokidar). Lors d'une modification de fichier :

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Heuristiques :

- **Les applications en mode bootstrap ignorent complètement `fs.watch`.** Leur graphe
  d'import est surveillé avec précision par `BuildService` (`context.watch` d'esbuild),
  qui sait exactement quels fichiers contribuent au bundle — exécuter `fs.watch`
  sur la même arborescence en plus de cela produisait des déclenchements de redémarrage
  en double et décalés (l'une des principales causes des tempêtes de redémarrages en mode dev).
- **Les applications classiques / non-bootstrap** utilisent l'observateur `fs.watch`,
  qui effectue un anti-rebond (debounce) lors d'un changement puis appelle `restartApp`.
- Un répertoire de surveillance manquant est journalisé au niveau **error** (le rechargement
  à chaud est autrement silencieusement cassé), et non warn.

L'anti-rebond par défaut est de **300 ms**, surchargeable par application via la
configuration `watch` ; les sauvegardes d'éditeur produisent souvent plusieurs événements,
l'observateur regroupe donc une rafale en un seul redémarrage par fenêtre.

## Lanceur classique — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Forke `entry.script` directement dans un groupe de processus détaché (en compilant `.ts` via
esbuild avec un repli sur `tsx`) et attend que l'application soit prête. Gère :

- La redirection des flux stdio pour la collecte des journaux.
- La transmission des signaux (`SIGTERM` → enfant).
- La détection des plantages par observation du code de sortie.
- Le temporisateur de backoff de redémarrage après plantage par application.

## Point d'entrée module-worker — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

La classe générique compatible `@Process` que le runtime de workers du PM
instancie pour chaque entrée de topologie basée sur un module (une par
`IProcessEntry`). L'orchestrateur les câble via un `ProcessSupervisor` du PM
plutôt que de forker ce fichier directement. Chaque worker :

1. Reçoit son `bootstrapPath` + `processName` via
   `init(bootstrapPath, processName)`.
2. Charge la définition d'amorçage pour trouver l'`IProcessEntry`
   correspondant.
3. Importe le fichier `module` du processus.
4. Découvre le fournisseur décoré avec `@Service` dans les métadonnées
   du module.
5. Crée une `Application` Titan avec le module de l'entrée.
6. Exécute le cycle de vie (`onInit` → `onStart`).
7. Expose les méthodes du service via Netron RPC et signale qu'il est
   prêt.

Un invariant clé : l'enfant importe le **seul fichier de module**
déclaré dans `IProcessEntry.module` — et non l'intégralité du bootstrap —
de sorte qu'une application comptant 10 processus charge 10 sous-ensembles de code disjoints.

## Identité Titan et chemins d'application installés {#titan-identity-and-installed-application-paths}

L'application et son adaptateur d'amorçage doivent résoudre la même installation physique de Titan. Deux copies d'une même version exportent des classes `Container` différentes. Si l'injection de dépendances signale une discordance d'identité, vérifiez les deux chemins dans le diagnostic de démarrage et restaurez l'installation figée de l'application.

Les daemons couplés comme les daemons résidents résolvent l'adaptateur à partir des dépendances actuelles de l'application. Un lecteur neuf s'exécute une fois par génération d'application, de sorte que les processus uniques et les workers de pool partagent l'adaptateur choisi. Un adaptateur endommagé ou une installation Titan différente empêche le lancement. Lorsque seul Titan est installé, l'application peut utiliser un adaptateur propriétaire qui résout ce même Titan.

Le mode couplé accepte également un amorçage simple sans aucun paquet de framework installé ni déclaré. Dans ce cas, le daemon fournit son propre adaptateur.

Ce comportement est annoncé en tant que capacité propriétaire `applicationRuntimeResolution: 1`, signalée dans `execution.ownerCapabilities` par `omnitron status --json` et l'API d'état du daemon partagé. Les propriétaires plus anciens peuvent conserver les résolutions de paquets Node d'un redémarrage d'application à l'autre. Le remplacement de `node_modules` sous le même chemin d'amorçage absolu peut alors lancer l'adaptateur précédent sur la nouvelle application. La mise à jour du seul backend ne met pas à jour le résolveur du propriétaire. Restaurez le SDK applicatif cohérent précédent ou préparez une transition qualifiée du propriétaire avec une mise en pause de l'application et un retour arrière.

Pour une mise à jour du SDK de développement, mettez en pause uniquement les observateurs de sources et les applications concernés, effectuez l'installation normale des dépendances figées, puis redémarrez ces applications via Omnitron pour reconstruire leurs points d'entrée. Préservez les sélections d'observateurs des autres projets. Vérifiez la disponibilité avant de restaurer la sélection d'origine. La qualification doit tester la mise à niveau et le retour arrière sous un même propriétaire résident ; un import réussi depuis un shell neuf ne couvre pas son historique de résolution en cache.

Pour une application installée, conservez chaque révision de code et ses dépendances dans un répertoire physique distinct. Préservez l'enregistrement du projet et ses chemins d'état. Vérifiez le nouveau lancement via le propriétaire existant, répétez le démarrage habituel de l'application et testez le retour à l'installation précédente. Vérifiez les commandes de tâches séparément lorsqu'une tâche planifiée lance son propre interpréteur. Une stack de développement locale ordinaire s'exécute sur son arbre de travail.

## Nettoyeur de processus — `process-janitor.ts` {#process-janitor--process-janitorts}

Balayage en arrière-plan qui récupère :

- **Les orphelins** — processus enfants dont le `AppHandle` n'existe
  plus (par exemple, le daemon a été tué en plein démarrage).
- **Les zombies** — enfants terminés dont le code de sortie n'a pas
  encore été collecté.

S'exécute périodiquement ; jamais assez agressif pour tuer des enfants
légitimes. L'existence du nettoyeur garantit qu'un redémarrage du daemon
ne laisse pas de fuite de PID enfants orphelins.

## Service de build — `build-service.ts` {#build-service--build-servicets}

Pré-empaquette chaque point d'entrée de processus (via esbuild) dans le
répertoire `.omnitron-build/` de l'application afin que le daemon importe
un unique fichier `bootstrap.js` compilé au lieu de recompiler les sources
à chaque lancement. Il s'agit du chemin d'empaquetage à l'exécution ; il
pilote également l'observateur du graphe d'imports esbuild utilisé pour le
rechargement à chaud en mode bootstrap.

> L'**archive tar** de déploiement pour `omnitron deploy build <app>`
> suit un chemin distinct : elle passe par `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), qui exécute le `pnpm build` de
> l'application, résout les dépendances du workspace et écrit
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`. La CLI
> affiche le chemin de l'artefact, la version, la taille et la somme de
> contrôle.

## Sémantique du rechargement {#reload-semantics}

`omnitron reload <app>` déclenche un rechargement progressif lorsque celui-ci est pris en charge :

- En **mode module-worker** : `ProcessSupervisor.restartChild()` redémarre
  séquentiellement chaque processus enfant déclaré. Les pools multi-instances
  (`instances > 1`) drainent les workers tout en amenant les remplaçants à
  l'état prêt ; les enfants mono-instance s'arrêtent et redémarrent avec
  une brève interruption.
- En **mode classique** (ou pour toute application sans superviseur) : se
  rabat directement sur `restartApp(name)` (arrêt puis démarrage — sans
  fork côte à côte).

(Omettre `<app>` dans `omnitron reload` appelle `restartAll()`.)

## Contrôle de la surveillance (API opérateur) {#watch-control-operator-api}

Le service `OmnitronDaemon` expose :

| Méthode                                   | Effet                                                |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | Démarre la surveillance des applications listées (toutes si omis) → `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | Arrête tous les observateurs de fichiers             |
| `getWatchStatus()`                        | `{ enabled, watching, reason?, apps: WatchedApplication[] }` où chaque entrée porte `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | Inspecte, suspend ou reprend la surveillance des sources par application avec reçus |

La CLI expose ces fonctionnalités implicitement via le drapeau `--no-watch`
sur `omnitron up` — à l'exécution, vous pouvez basculer sans redémarrer.

## Observabilité par application {#per-app-observability}

Chaque application lancée remonte :

- **Les journaux stdio** → ingérés par le service de collecte de journaux du daemon.
- **Les métriques de processus** sont échantillonnées par le daemon. Les échantillons des workers atteignent le contrôleur via la boîte d'envoi de réplication authentifiée.
- **Les sondes de santé** → interrogées par l'ordonnanceur de santé du daemon.
- **Prêt / arrêt** → échange IPC sur le canal fork.

L'orchestrateur instrumente chaque fork de sorte que ces signaux soient
automatiques — les applications n'ont rien à câbler explicitement au-delà
du chargement des modules `titan-health` / `titan-metrics`.

## Reprise après défaillance {#failure-recovery}

| Symptôme                           | Réponse de l'orchestrateur                                     |
| ---------------------------------- | -------------------------------------------------------------- |
| L'enfant quitte avec un code non nul | Applique la politique de redémarrage ; backoff ; persiste `restarts++` |
| L'enfant expire lors de l'échange de disponibilité | Traite comme un échec de démarrage ; backoff ; réessaie jusqu'à `maxRestarts` |
| Discordance d'identité de conteneur | Remonte l'erreur ; marque l'application `crashed` ; pas de nouvelle tentative automatique |
| Erreur de compilation TS           | Remonte l'erreur ; en mode dev, l'observateur réessaiera à l'enregistrement suivant |
| Module bootstrap introuvable       | Marque `crashed` ; remonte l'erreur du chargeur                |
| Le nettoyeur trouve un orphelin    | Envoie `SIGKILL` à l'orphelin ; journalise                     |

## Anti-modèles {#anti-patterns}

- **Un unique énorme bootstrap avec de nombreux `@Module` en mode classique.**
  Charge tout dans un seul processus. Préférez le mode module-worker avec
  un processus par préoccupation.
- **Modifier directement la base d'état du daemon pour supprimer une application plantée.**
  Utilisez `omnitron stop project/stack/app` pour agir sur l'application concernée.
- **Observateur de fichiers en production.** Gaspille du CPU et risque de
  recharger à chaud la production par erreur lors d'une poussée de
  configuration. Les écosystèmes de production doivent définir `watch: false`
  sur l'entrée de la stack ou de l'application (ou démarrer le daemon avec
  `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1`).
- **Déclarations de topologie cycliques.** Le résolveur de dépendances
  détecte les cycles et refuse de démarrer. Refactorisez pour briser le
  cycle (souvent : introduisez un module d'interface partagé que les deux
  côtés importent).
- **Mélanger le mode classique et le mode worker dans une même application.**
  Choisissez-en un. L'orchestrateur peut exécuter les deux modes côte à côte,
  mais uniquement entre applications différentes — au sein d'une application,
  le mode est global.

## Acquittements d'arrêt {#stop-acknowledgements}

Une application n'est marquée `stopped` qu'après que son superviseur, son
groupe de processus classique et ses pools de topologie ont confirmé leur
terminaison. Les pools en échec conservent leurs handles pour la reprise.
Le lanceur classique utilise l'assistant de terminaison de processus de Titan ;
un signal envoyé ou une attente expirée ne peut pas devenir un arrêt réussi.

Le démontage de l'infrastructure signale les conteneurs en échec et conserve
la propriété de la stack ainsi que les réservations de ports jusqu'à ce que
la suppression réussisse. L'adaptateur Docker Xec résout un nom vers un ID de
conteneur immuable et vérifie son absence après suppression. Un nom remplacé,
un daemon indisponible ou une requête refusée constitue un échec explicite.

L'adaptateur Docker Xec préserve le délai de grâce d'arrêt demandé et laisse
du temps pour l'acquittement de transport. Si l'échéance expire, le résultat
est inconnu. Inspectez le conteneur par son ID d'origine avant de réessayer
ou d'escalader.

Le retrait des services RPC fait partie de l'acquittement. Un retrait en
échec conserve son routeur pour une nouvelle tentative tandis que la
terminaison du processus se poursuit. Les pools détruits rejettent les
lancements tardifs en arrière-plan ; la destruction est définitive.

Le propriétaire stocke une barrière SQLite à durabilité `FULL` par
projet/stack. Elle lie l'arrêt à des générations de handles exactes et à
une identité d'opération. La reprise automatique ne peut pas annuler un
arrêt délibéré. Consultez [les arrêts de stack confirmés](./projects.md#confirmed-stack-stops)
pour les reçus du contrôleur/des nœuds, les prérequis de déploiement et les
limites d'allocation restantes.

## Voir aussi {#see-also}

- [Daemon](./daemon.md) — ce qui invoque l'orchestrateur
- [Architecture](./architecture.md) — où s'intègre l'orchestrateur
- [titan-pm](../titan/modules/pm.mdx) — le gestionnaire de processus sur
  lequel s'appuie l'orchestrateur
- [Référence des services](./services-reference.md) — `OmnitronDaemon.exec`
  passe par le routeur de services
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
