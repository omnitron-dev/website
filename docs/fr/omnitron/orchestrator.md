---
sidebar_position: 5
id: "fr/omnitron/orchestrator"
slug: "/fr/docs/omnitron/orchestrator"
title: "Orchestrateur"
description: "Le pipeline de lancement par application — bootstrap, fork, surveillance et transfert."
locale: "fr"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "663ff1f555d764bb"
---

# Orchestrateur {#orchestrator}

L'orchestrateur est le pipeline de lancement par application du démon. Le
démon décide **quand** démarrer une application ; l'orchestrateur gère le
**comment** — localiser le bootstrap, compiler TypeScript si nécessaire,
résoudre les dépendances, forker le ou les bons processus enfants, câbler
l'injection de dépendances (DI), attacher un observateur de fichiers en
développement, superviser les crashs et arrêter l'ensemble proprement.

Vérifié par rapport à `src/orchestrator/` :

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — service de plus haut niveau
- `app-handle.ts` — état du superviseur par application
- `bootstrap-loader.ts` — localise + charge bootstrap.{js,ts}
- `bootstrap-process.ts` — point d'entrée de bootstrap par application (classique)
- `module-worker-process.ts` — point d'entrée par processus (mode worker)
- `classic-launcher.ts` — fork du bootstrap en mode classique
- `ts-compiler.ts` — compilation TypeScript JIT
- `file-watcher.ts` — rechargement à chaud en dev
- `dependency-resolver.ts` — ordre de démarrage selon la topologie
- `service-router.ts` — routage RPC vers les applications
- `process-janitor.ts` — nettoyage des processus orphelins et zombies
- `build-service.ts` — bundle de production / archive tarball
:::

## Deux modes de lancement {#two-launch-modes}

L'orchestrateur prend en charge deux formes distinctes de lancement
d'application. Le mode est déterminé par la structure de `defineSystem(...)`
de l'application et les exports de `bootstrap.{js,ts}`.

### Mode classique {#classic-mode}

Un unique processus enfant exécute de bout en bout le fichier
`bootstrap.{js,ts}` de l'application. Le bootstrap est responsable de la
création de chaque `Application`, de chaque `@Module` et de toute gestion
interne de sous-processus.

| Caractéristique      | Comportement                                                               |
| -------------------- | -------------------------------------------------------------------------- |
| Forks                | 1 par application                                                          |
| Mémoire              | Tous les modules Titan dans un seul processus                              |
| Temps de démarrage   | Plus élevé — charge l'intégralité                                          |
| Cas d'usage          | Applications existantes, services de style monolithique                    |
| Sémantique de crash  | À l'échelle de l'application ; tout le bootstrap meurt, le démon le relance |

### Mode module-worker (par défaut pour les nouvelles applications) {#module-worker-mode-default-for-new-apps}

Un processus enfant par `IProcessEntry` déclaré dans
`defineSystem({processes: [...]})`. Chaque processus enfant importe **uniquement**
le fichier de module de ce processus et exécute directement
`Application.create(module)`.

| Caractéristique      | Comportement                                                                                  |
| -------------------- | --------------------------------------------------------------------------------------------- |
| Forks                | N — un par `IProcessEntry` (× `instances`)                                                    |
| Mémoire              | Minimum par processus — uniquement ce que ce module utilise                                   |
| Temps de démarrage   | Plus faible par processus ; le total peut être similaire mais parallélisable                  |
| Cas d'usage          | Applications multiprocessus modernes, pools de workers, besoins d'isolation                   |
| Sémantique de crash  | Par processus ; le démon relance uniquement le processus défaillant                           |

L'orchestrateur sélectionne automatiquement le mode selon que le bootstrap
exporte un résultat `defineSystem()` contenant `processes: [...]` (mode
module-worker) ou un module d'application unique classique (mode classique).

## Handle d'application {#app-handle}

`AppHandle` est l'enregistrement de supervision par application conservé au
sein de l'orchestrateur. Il contient :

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

Il existe un `AppHandle` par application. Le handle survit aux
redémarrages ; la référence `childProcess` / `supervisor` est remplacée à
chaque relance.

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
    Orch->>CL: fork bootstrap-process.js
    CL-->>Child: spawn
    Child->>Child: import(bootstrap)
    Child->>Child: run app
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

Le handshake de disponibilité (*ready*) est obligatoire — le démon ne
considère pas une application comme « en cours d'exécution » tant qu'au moins
un processus enfant n'a pas signalé qu'il est prêt.

## Chargeur de bootstrap — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

Localise et charge le module de bootstrap de l'application. Ordre de résolution :

1. Chemin explicite issu de `IEcosystemAppEntry.bootstrap`.
2. `<cwd>/dist/bootstrap.js` (builds de production).
3. `<cwd>/src/bootstrap.ts` (mode dev — requiert le compilateur TS).

Lorsque la source est en TypeScript, elle passe par le compilateur TS
embarqué. Lorsque la source est déjà en JS compilé, elle est directement
chargée via `import`.

## Compilateur TS — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

Le lecteur de déclarations compile les définitions de bootstrap TypeScript
avec esbuild afin que Node standard puisse inspecter une topologie fraîche
avant de démarrer les workers. Les lectures de déclarations, les builds de
workers et les reconstructions surveillées partagent `runtime-package-resolution.ts` :

- Les dépendances TypeScript du workspace sont compilées avec leurs imports
  relatifs, décorateurs et propriétés de paramètres de constructeur. Les exports
  de paquets exclusivement ESM fonctionnent.
- Les paquets compilés du SDK et du registre restent externes, préservant leurs
  identités de module et de DI installées. Chaque import conserve la dépendance
  sélectionnée depuis son paquet d'origine, y compris la version de dépendance
  privée d'une bibliothèque.
- Les chemins externes sont relatifs au **répertoire de sortie physique**. Un
  projet enregistré peut être un lien symbolique de répertoire ; Node résout ce
  lien symbolique lors de l'import de la sortie. Utiliser sa profondeur
  lexicale produirait un chemin de dépendance invalide. Les chemins ESM
  préservent également les espaces, `#` et `%` via l'encodage d'URL.

Qualifiez une pile de développement via son chemin enregistré, y compris tout
lien symbolique, et pas uniquement via le checkout physique. Vérifiez un
lancement initial, une modification d'une bibliothèque partagée qui déclenche
une reconstruction surveillée, ainsi qu'un redémarrage manuel à neuf après
désactivation de la surveillance. Cela contrôle la même politique de
compilation que celle utilisée par le propriétaire résident.

> Ce module est `@deprecated` — remplacé par `BuildService`, qui pré-bundle
> chaque point d'entrée. Il est conservé en secours pour le `bootstrap-loader`
> et pour la compatibilité du lanceur classique.

| Comportement                  | Quand                                                                                                           |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Compilation à neuf            | Démarrage à froid ; défaut de cache (selon le `mtime` source)                                                   |
| Sortie en cache réutilisée    | Le `mtime` source est inchangé depuis la dernière compilation                                                   |
| Erreurs de compilation        | Levées — remontées à l'appelant                                                                                 |
| Source maps                   | Non émises (`sourcemap: false`)                                                                                 |
| Emplacement de sortie         | À côté de la source sous `<name>.omnitron-compiled.mjs` (ignoré par git), supprimé (`unlink`) après import dans le chemin du démon — aucun répertoire de cache global |

## Résolveur de dépendances — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

Lit le graphe de topologie induit par les déclarations `topology` (`expose` /
`access`) de chaque processus. Calcule un ordre de démarrage tel que les
**fournisseurs** démarrent avant les **consommateurs** :

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

Un processus déclarant `topology: { access: ['SomeService'] }` attend que le
processus déclarant `topology: { expose: true }` sur `SomeService` soit prêt.
Les cycles sont détectés et signalés comme des erreurs de configuration au
démarrage.

## Routeur de services — `service-router.ts` {#service-router--service-routerts}

Achemine les appels RPC entre l'orchestrateur et les différents processus
applicatifs. Lorsque l'appel `exec({name, service, method, args})` du démon
arrive, le routeur :

1. Recherche l'`AppHandle` par nom d'application.
2. Trouve le processus au sein de l'application qui héberge le service demandé
   (via la carte des services découverts).
3. Relaie l'appel via le transport Netron de ce processus.
4. Renvoie le résultat.

En mode pool (`instances > 1`), le routeur répartit via la méthode `execute()`
du pool PM, qui équilibre la charge entre les instances selon une politique
*power-of-two-choices* (P2C).

## Observateur de fichiers — `file-watcher.ts` {#file-watcher--file-watcherts}

En mode dev (ou lorsque l'option `watch` d'une application est activée),
l'orchestrateur exécute un `FileWatcher` par application reposant sur l'API
native `fs.watch({ recursive: true })` de Node (et non chokidar). Lors d'une
modification de fichier :

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

Heuristiques :

- **Les applications en mode bootstrap ignorent totalement `fs.watch`.** Leur
  graphe d'imports est surveillé avec précision par `BuildService` (esbuild
  `context.watch`), qui sait exactement quels fichiers contribuent au bundle —
  exécuter `fs.watch` sur la même arborescence par-dessus produisait des
  déclenchements de redémarrage en double et décalés dans le temps (une cause
  majeure des tempêtes de redémarrages en mode dev).
- **Les applications classiques / non-bootstrap** utilisent l'observateur
  `fs.watch`, qui, lors d'un changement, applique un anti-rebond (*debounce*)
  puis appelle `restartApp`.
- Un répertoire surveillé manquant est journalisé au niveau **error** (sinon le
  rechargement à chaud est silencieusement cassé), et non warn.

L'anti-rebond par défaut est de **300 ms**, surchargeable par application via
la configuration `watch` ; les enregistrements d'éditeur produisent souvent
plusieurs événements, de sorte que l'observateur regroupe une rafale en un
seul redémarrage par fenêtre.

## Lanceur classique — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

Forke `bootstrap-process.js` (un wrapper léger) et attend le handshake de
disponibilité. Gère :

- la redirection de `stdio` pour la collecte des journaux ;
- la transmission des signaux (`SIGTERM` → enfant) ;
- la détection des crashs via l'observation du code de sortie ;
- un temporisateur de backoff de redémarrage sur crash par application.

## Point d'entrée module-worker — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

La classe générique compatible `@Process` que le runtime worker PM instancie
pour chaque entrée de topologie basée sur un module (une par `IProcessEntry`).
L'orchestrateur les câble via un `ProcessSupervisor` PM plutôt que de forker
directement ce fichier. Chaque worker :

1. Reçoit son `bootstrapPath` + `processName` via
   `init(bootstrapPath, processName)`.
2. Charge la définition de bootstrap pour trouver l'`IProcessEntry`
   correspondante.
3. Importe le fichier `module` du processus.
4. Découvre le fournisseur décoré par `@Service` dans les métadonnées du
   module.
5. Crée une `Application` Titan avec le module de l'entrée.
6. Exécute le cycle de vie (`onInit` → `onStart`).
7. Expose les méthodes du service via Netron RPC et signale qu'il est prêt.

Un invariant clé : l'enfant importe **l'unique fichier de module** déclaré dans
`IProcessEntry.module` — et non l'intégralité du bootstrap — de sorte qu'une
application comportant 10 processus charge 10 sous-ensembles de code disjoints.

## Identité Titan et chemins des applications installées {#titan-identity-and-installed-application-paths}

L'application et son adaptateur de bootstrap doivent résoudre la même
installation physique de Titan. Deux copies de la même version exportent des
classes `Container` différentes. Si l'injection de dépendances signale une
incohérence d'identité, vérifiez les deux chemins dans le diagnostic de
démarrage et restaurez l'installation figée de l'application.

Les démons couplés comme les démons résidents résolvent l'adaptateur à partir
des dépendances actuelles de l'application. Un lecteur neuf s'exécute une fois
par génération d'application, de sorte que les processus uniques et les
workers de pool partagent l'adaptateur choisi. Un adaptateur endommagé ou une
installation Titan différente empêche le lancement. Lorsque seul Titan est
installé, l'application peut utiliser un adaptateur propriétaire qui résout ce
même Titan.

Le mode couplé accepte également un bootstrap simple sans aucun paquet de
framework installé ni déclaré. Dans ce cas, le démon fournit son propre
adaptateur.

Ce comportement est annoncé comme la capacité propriétaire
`applicationRuntimeResolution: 1`, signalée dans `execution.ownerCapabilities`
par `omnitron status --json` et l'API partagée de statut du démon. Les
propriétaires plus anciens peuvent conserver les résolutions de paquets Node
d'un redémarrage d'application à l'autre. Remplacer `node_modules` sous le
même chemin de bootstrap absolu peut alors lancer l'ancien adaptateur contre la
nouvelle application. Mettre uniquement le backend à jour ne met pas à jour le
résolveur du propriétaire. Restaurez le SDK d'application cohérent précédent ou
préparez une transition qualifiée du propriétaire avec mise en pause de
l'application et retour en arrière (*rollback*).

Pour une mise à jour de SDK en développement, mettez uniquement en pause les
observateurs de sources et applications concernés, effectuez l'installation
normale des dépendances figées, puis redémarrez ces applications via Omnitron
pour reconstruire leurs points d'entrée. Préservez les sélections d'observateurs
des autres projets. Vérifiez la disponibilité avant de restaurer la sélection
d'origine. La qualification doit exercer la mise à niveau et le rollback sous
un même propriétaire résident ; un import réussi depuis un shell neuf ne couvre
pas son historique de résolution mis en cache.

Pour une application installée, conservez chaque révision de code et ses
dépendances dans un répertoire physique distinct. Préservez les chemins
d'enregistrement et d'état du projet. Vérifiez le nouveau lancement via le
propriétaire existant, répétez le démarrage habituel de l'application et testez
le retour vers l'installation précédente. Vérifiez séparément les commandes de
tâches (*jobs*) lorsqu'une tâche planifiée lance son propre interpréteur. Une
pile de développement locale ordinaire s'exécute directement sur son
arborescence de travail.

## Nettoyeur de processus — `process-janitor.ts` {#process-janitor--process-janitorts}

Balayage en arrière-plan qui récupère :

- **Orphelins** — processus enfants dont le `AppHandle` n'existe plus
  (par ex. si le démon a été tué en plein démarrage).
- **Zombies** — processus enfants terminés dont le code de sortie n'a pas été
  collecté.

S'exécute périodiquement ; jamais assez agressif pour tuer des enfants
légitimes. L'existence de ce nettoyeur signifie qu'un redémarrage du démon
ne laisse aucune fuite de PID enfants orphelins.

## Service de build — `build-service.ts` {#build-service--build-servicets}

Pré-assemble chaque point d'entrée de processus (via esbuild) dans le
répertoire `.omnitron-build/` de l'application afin que le démon importe un unique
fichier `bootstrap.js` compilé au lieu de recompiler les sources à chaque lancement.
Il s'agit du chemin d'assemblage à l'exécution ; il pilote également l'observateur de graphe d'importations esbuild
utilisé pour le rechargement à chaud en mode bootstrap.

> L'**archive tar** de déploiement pour `omnitron deploy build <app>` suit
> un chemin distinct : elle passe par `ArtifactBuilder`
> (`src/project/artifact-builder.ts`), qui exécute le `pnpm build` de
> l'application, résout les dépendances du workspace et écrit
> `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`. La
> CLI indique le chemin de l'artefact, la version, la taille et la somme de contrôle.

## Sémantique du rechargement {#reload-semantics}

`omnitron reload <app>` déclenche un redémarrage **gracieux** :

- En **mode module-worker** : les workers sont recyclés un par un ; la taille
  du pool est maintenue tout au long de l'opération ; aucune perte de requête.
- En **mode classique** : un nouveau bootstrap est forké en parallèle ;
  l'ancien reçoit un signal de drainage (`SIGTERM`), et le nouveau prend
  le relais dès qu'il se déclare prêt.

Le rechargement diffère du redémarrage : un redémarrage arrête tout d'abord,
entraînant une fenêtre d'indisponibilité ; le rechargement maintient la capacité en ligne
de bout en bout.

## Contrôle de la surveillance (API opérateur) {#watch-control-operator-api}

Le service `OmnitronDaemon` expose :

| Méthode                                   | Effet                                                             |
| ----------------------------------------- | ----------------------------------------------------------------- |
| `enableWatch({apps?})`                    | Démarre la surveillance des applications listées (toutes si omis) |
| `disableWatch()`                          | Arrête tous les observateurs de fichiers                          |
| `getWatchStatus()`                        | `{ enabled, apps: [{name, directory}] }`                          |

La CLI expose ces fonctions implicitement via l'option `--no-watch`
sur `omnitron up` — à l'exécution, vous pouvez basculer sans redémarrer.

## Observabilité par application {#per-app-observability}

Chaque application lancée remonte :

- **Journaux stdio** → ingérés par le service de collecte de journaux du démon.
- Les **métriques de processus** sont échantillonnées par le démon. Les échantillons des workers atteignent le contrôleur via l'outbox de réplication authentifiée.
- **Sondes de santé** → interrogées par le planificateur de santé du démon.
- **Prêt / arrêt** → échange IPC (handshake) sur le canal de fork.

L'orchestrateur instrumente chaque fork afin que ces signaux soient
automatiques — les applications n'ont rien à câbler explicitement au-delà
du chargement des modules `titan-health` / `titan-metrics`.

## Reprise sur défaillance {#failure-recovery}

| Symptôme                                      | Réponse de l'orchestrateur                                                       |
| --------------------------------------------- | -------------------------------------------------------------------------------- |
| L'enfant se termine avec un code non nul      | Applique la politique de redémarrage ; backoff ; persiste `restarts++`           |
| L'enfant expire lors du handshake prêt        | Traite comme un échec de démarrage ; backoff ; réessaie jusqu'à `maxRestarts`    |
| Incohérence d'identité du conteneur           | Remonte l'erreur ; marque l'application `crashed` ; pas de réessai automatique   |
| Erreur de compilation TS                      | Remonte l'erreur ; en mode dev, l'observateur réessaiera à la sauvegarde suivante|
| Module bootstrap introuvable                  | Marque `crashed` ; remonte l'erreur depuis le chargeur                           |
| Le nettoyeur trouve un orphelin               | Envoie `SIGKILL` à l'orphelin ; journalise                                       |

## Anti-patterns {#anti-patterns}

- **Un seul énorme bootstrap avec de nombreux `@Module` en mode classique.**
  Charge tout dans un unique processus. Préférez le mode module-worker avec
  un processus par responsabilité.
- **Modifier directement la base d'état du démon pour supprimer une application en échec.** Utilisez
  `omnitron stop project/stack/app` pour cibler l'application concernée.
- **Observateur de fichiers en production.** Gaspille du CPU et risque
  de recharger accidentellement la production à chaud lors d'un déploiement de configuration. Les écosystèmes
  de production doivent définir `watch.enabled: false`.
- **Déclarations de topologie cycliques.** Le résolveur de dépendances
  détecte les cycles et refuse de démarrer. Refactorisez pour briser le
  cycle (souvent : introduisez un module d'interface partagé que les deux
  côtés importent).
- **Mélanger le mode classique et le mode worker dans une même application.** Choisissez-en un. L'orchestrateur
  peut exécuter les deux modes côte à côte, mais uniquement d'une application
  à l'autre — au sein d'une même application, le mode est global.

## Acquittements d'arrêt {#stop-acknowledgements}

Une application n'est marquée `stopped` qu'après que son superviseur, son groupe de processus
classique et ses pools de topologie ont confirmé leur terminaison. Les pools en échec conservent leurs handles pour
la reprise. Le lanceur classique utilise l'assistant de terminaison de processus de Titan ; un signal
envoyé ou une attente expirée ne peut pas devenir un arrêt réussi.

Le démantèlement de l'infrastructure signale les conteneurs en échec et conserve la propriété du stack ainsi que
les réservations de ports jusqu'à ce que la suppression réussisse. L'adaptateur Docker de Xec résout un nom
vers un ID de conteneur immuable et vérifie son absence après la suppression. Un nom remplacé,
un démon indisponible ou une requête refusée constitue un échec explicite.

L'adaptateur Docker de Xec préserve le délai de grâce d'arrêt demandé et laisse
le temps nécessaire à l'acquittement du transport. Si l'échéance expire, le résultat est
inconnu. Inspectez le conteneur par son ID d'origine avant de réessayer ou
d'escalader.

Le retrait du service RPC fait partie de l'acquittement. Un retrait échoué conserve
son routeur pour réessayer tandis que la terminaison du processus se poursuit. Les pools détruits rejettent
les créations tardives en arrière-plan ; la destruction est définitive.

Le propriétaire stocke une barrière SQLite de durabilité FULL par projet/stack. Elle lie l'arrêt
aux générations exactes de handles et à une identité d'opération. Une reprise automatique ne peut pas
effacer un arrêt délibéré. Voir [arrêts de stack confirmés](./projects.md#confirmed-stack-stops)
pour les reçus contrôleur/nœud, les prérequis de déploiement et les limites d'allocation restantes.

## Voir aussi {#see-also}

- [Daemon](./daemon.md) — ce qui invoque l'orchestrateur
- [Architecture](./architecture.md) — où s'intègre l'orchestrateur
- [titan-pm](../titan/modules/pm.mdx) — le gestionnaire de processus sur lequel
  l'orchestrateur s'appuie
- [Référence des services](./services-reference.md) — `OmnitronDaemon.exec`
  passe par le routeur de services
- [CLI](./cli.md) — `start`, `stop`, `reload`, `restart`, `scale`
