---
sidebar_position: 7
id: "fr/omnitron/configuration"
slug: "/fr/docs/omnitron/configuration"
title: "Configuration d'Omnitron"
description: "Tous les champs de omnitron.config.ts, defineEcosystem() et defineSystem()."
locale: "fr"
canonicalId: "omnitron/configuration"
canonicalSha256: "1ccc3c62490236fa"
---

# Configuration {#configuration}

Un dépôt correspond à un [projet comportant plusieurs piles](./projects.md). Utilisez la configuration racine pour les définitions d'applications partagées ; des configurations supplémentaires peuvent contribuer des piles nommées sans créer de projets supplémentaires.

Omnitron est piloté par deux fichiers :

| Fichier | Rôle | Importations |
| ------- | ---- | ------------ |
| `omnitron.config.ts` (racine du dépôt) | **Écosystème** — applications existantes, piles, infrastructure | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (par application) | **Système** — processus exécutés par l'application | `defineSystem({ ... })` |

L'écosystème exporte des données ou une fabrique via `default` ; le bootstrap exporte sa définition système. Le chargeur d'écosystème recherche dans le répertoire du projet sélectionné `omnitron.config.ts`, puis `.js`, puis `.mjs`. Un fichier explicite peut être sélectionné avec `loadEcosystemConfigFile`. Le démon lit le bootstrap de chaque application au lancement.

Vérifié par rapport à `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts, define-system.ts, defaults.ts).

## `defineEcosystem(config)` — `omnitron.config.ts` {#defineecosystemconfig--omnitronconfigts}

```typescript
import { fileURLToPath } from 'node:url';
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  project: 'my-monorepo',
  apps: [{
    name: 'api',
    cwd: fileURLToPath(new URL('./apps/api/', import.meta.url)),
    bootstrap: fileURLToPath(new URL('./apps/api/dist/bootstrap.js', import.meta.url)),
  }],
});
```

Le superviseur, la surveillance et la journalisation utilisent leurs valeurs par défaut lorsque leurs sections de configuration sont omises.

### Fabriques et lectures à neuf de la configuration {#factories-and-fresh-configuration-reads}

Une fabrique asynchrone peut séparer les entrées de build des secrets d'exécution :

```typescript
import { readFile } from 'node:fs/promises';
import { defineEcosystem } from '@omnitron-dev/omnitron';
import type { EcosystemPhase } from '@omnitron-dev/omnitron/config';
import { selectedApplication } from './selected-registration.js';

export default async ({ phase }: { phase: EcosystemPhase }) => defineEcosystem({
  apps: [{
    name: 'api',
    ...selectedApplication,
    ...(phase === 'runtime' && {
      env: { API_TOKEN: (await readFile(new URL('./.local/api-token', import.meta.url), 'utf8')).trim() },
    }),
  }],
});
```

`runtime` est la phase par défaut. Le constructeur de release standard fournit `release` ; il n'a pas besoin de lire le jeton de l'exemple. L'application sélectionnée dans l'exemple doit toujours déclarer un bootstrap, un script ou une référence de release exacte. Les entrées de build et les enregistrements importés participent à [l'admission des sources](./releases.md).

Chaque lecture évalue le fichier réel et l'ensemble de son graphe d'importation natif dans un nouveau processus éphémère. La modification d'une importation transitive prend effet dès le rechargement suivant ; aucun cache ESM ou CommonJS n'est conservé d'une sélection antérieure. TypeScript, `import.meta.url`, `createRequire`, le répertoire de travail appelant et l'environnement courant conservent leur signification habituelle. Les chemins d'application relatifs sont ensuite ancrés au répertoire de configuration ; un `cwd` absolu explicite est conservé.

La fabrique retourne des objets déclaratifs simples, des tableaux et des valeurs primitives finies. Les valeurs `undefined` optionnelles sont préservées. Les fonctions dans le résultat, les accesseurs, les instances de classe, les cycles, les symboles et les valeurs bigint sont refusés plutôt que silencieusement supprimés ou convertis. Placez les hooks de cycle de vie exécutables dans `defineSystem`, et non dans le résultat de l'écosystème. Une fabrique ne doit pas démarrer de services ni compter sur une modification du `process.env` du contrôleur : son processus se termine après la lecture. La configuration reste du code exécutable de confiance ayant accès au système de fichiers et au réseau ; cette isolation contrôle la fraîcheur et la durée de vie, pas les permissions.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` vaut par défaut 60 secondes et accepte une valeur positive allant jusqu'à dix minutes. Les lectures de définitions et d'écosystèmes utilisent le même cycle de vie enfant : l'appelant attend le résultat et la fin du processus, un délai maximal tue le lecteur, et la déconnexion du parent met fin à une lecture asynchrone en attente. La sortie est privée et limitée à 1 Mio ; les données retournées sont limitées à 16 Mio. Les échecs conservent une raison et une cause bornées, dont les identifiants ont été caviardés. La sortie des importations ne contamine pas le JSON de la CLI.

### Champs de premier niveau — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Champ          | Type                                                       | Requis   | Par défaut                           |
| -------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
| `project`      | `string`                                                   |          | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |    ✓     | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |          | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |          | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |          | port `8080`, image `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |          | one_for_one / 5 / 60 000 ms / expo (optionnel dans `defineEcosystem`, renseigné sur `IEcosystemConfig` résolu) |
| `monitoring`   | `{ healthCheck, metrics }`                                 |          | 15 s / 5 s (optionnel dans `defineEcosystem`, renseigné sur `IEcosystemConfig` résolu) |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |          | info / 50 Mo / 10 / true / 14 jours (optionnel dans `defineEcosystem`, renseigné sur `IEcosystemConfig` résolu) |

`StackName` vaut `'dev' | 'test' | 'staging' | 'prod' | string`.

### `IEcosystemAppEntry` {#iecosystemappentry}

Chaque entrée dans `apps[]` :

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  releaseFrom?:   ReleaseArtifactReference; // { readonly release: string; readonly manifestSha256: string; readonly app: string }
  releaseEntry?:  string;      // compiled entry path inside an installed release artifact
  requestOnlyEntry?: string;   // compiled request-only entry for shifted-port migration verification
  releaseRoot?:   string;      // physical root directory marking an installed release boundary
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy; // supports afterExhaustion: 'manual' | 'retry'
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  staticCheckoutFiles?: string[]; // exact cwd-relative tracked static browser assets on classic watch:false apps eligible for sdk reattest
  readiness?:     AppReadinessConfig;
  internalServices?: InternalServicePlan; // owner-generated internal-group launch pins; forbidden in project input
}
```

| Champ           | Rôle                                                                      |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | Identifiant unique de l'application — utilisé par chaque commande CLI     |
| `bootstrap`     | Chemin du bootstrap source ou compilé, relatif à `cwd` ou absolu          |
| `script`        | Chemin vers un `main.ts` classique (anciennes applications mono-processus) |
| `enabled`       | `false` ignore l'application lors de `startAll`                           |
| `critical`      | Un plantage au-delà de `maxRestarts` arrête le **démon**                  |
| `dependsOn`     | Attend que ces applications se déclarent saines avant de démarrer celle-ci |
| `env`           | Variables d'environnement de l'application fusionnées par-dessus l'environnement du processus |
| `cwd`           | Base pour les chemins relatifs ; automatiquement fixé au répertoire de la configuration |
| `restartPolicy` | Surcharge par application de la `supervision` de l'écosystème (y compris `afterExhaustion: 'manual' \| 'retry'`) |
| `releaseFrom`   | `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) important un artefact de release producteur vérifié |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Point d'entrée compilé, entrée de vérification par requête uniquement et racine de périmètre installée pour les applications basées sur une release |
| `startupTimeout`| Durée maximale en ms pour la poignée de main de disponibilité avant d'être considérée comme échouée (par défaut : `60_000` ms pour les enfants bootstrap, `30_000` ms pour les applications `script` classiques) |
| `watch`         | Surveillance de fichiers en mode développement : chaîne = répertoire ; configuration complète ; ou `false` |
| `staticCheckoutFiles` | Actifs statiques navigateur suivis exacts relatifs à `cwd` (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) sur les applications classiques avec `watch: false` éligibles à `omnitron sdk reattest` sur checkout uniquement |
| `internalServices` | `InternalServicePlan` généré par le propriétaire transportant les métadonnées épinglées de conteneur et de point de terminaison sur réseau isolé pour les workers installés ; rejeté s'il est fourni dans la configuration du projet |

Une entrée d'écosystème décrit une seule application. Déclarez le nombre de réplicas sur les entrées individuelles de processus de `defineSystem` avec `processes[].instances` ; une entrée `script` classique démarre un seul processus. Il n'existe pas de surcharge `instances` à l'échelle de l'application. Un multiplicateur différent de l'unité dans une configuration existante est rejeté avant les changements de cycle de vie au lieu de démarrer silencieusement moins de processus que demandé. Le redimensionnement d'un pool à l'exécution utilise `omnitron scale <app> <count> --process <pool>` et ne réécrit pas la topologie déclarée.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` contient de 1 à 16 vérifications portant des noms uniques. `intervalMs` (de 1 à 300 secondes, 5 secondes par défaut) borne la réutilisation des résultats ; `timeoutMs` (de 100 ms à 10 secondes, 3 secondes par défaut) borne chaque vérification HTTP. Les sondes HTTP déclarent `url`, un `expectedStatus` optionnel en cas de succès et un `expect` optionnel comprenant de 1 à 16 champs scalaires JSON exacts. Une sonde de battement de cœur (heartbeat) par application classique déclare `file` relatif à `cwd` et `maxAgeMs` (de 1 seconde à 24 heures). Regroupez plusieurs vérifications métier dans ce rapport. Les applications bootstrap signalent le travail accompli via `hooks.onHealthCheck`. Consultez les [exemples de disponibilité et de heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Le watcher du système de fichiers compare des segments de chemin entiers : `['test']` exclut un répertoire `test` ; `['test/**']` n'est pas un glob et ne correspond à aucun segment. Les valeurs par défaut incluent `node_modules`, `dist`, `.git` et les répertoires de test. Les modifications de sources bootstrap s'appuient sur le graphe d'imports du compilateur, y compris les bibliothèques du workspace. Consultez la [recette de développement](./recipes.md) pour les deux modes de watcher.

La surveillance (`watch`) est une politique d'application au sein d'un propriétaire partagé. Les releases installées sont exclues à la fois des watchers et de la compilation des sources, même lorsque d'autres applications utilisent le mode développement. Leur `releaseRoot` délimite le périmètre d'exécution installé ; les reçus de lancement et les contrôles d'intégrité continuent d'authentifier ses fichiers. N'ajoutez pas `releaseRoot` à une entrée source pour contourner l'admission de release.

`watch: false` supprime la recompilation et le redémarrage automatiques pour une entrée source ; un redémarrage explicite compile tout de même ses sources TypeScript actuelles. La désactivation du watch attend la libération du watcher et annule les redémarrages automatiques en file d'attente. Sa réactivation réconcilie les modifications effectuées pendant qu'il était désactivé, sans nécessiter une autre modification.

Si une application est explicitement redéfinie alors qu'un redémarrage est déjà en train de l'arrêter, la demande de redémarrage précédente est annulée, y compris lors d'une redéfinition identique. L'application reste arrêtée avec sa définition actuelle ; inspectez-la et démarrez-la explicitement. La seule désactivation du watch global laisse un redémarrage déjà admis se terminer lorsque la définition de l'application est inchangée.

L'arrêt et la reprise d'une stack installée conservent sa release vérifiée indépendamment de cette politique de surveillance. Ces garanties nécessitent un propriétaire d'exécution à jour ; la mise à jour du contrôleur seul ne peut pas modifier le watcher déjà chargé dans un propriétaire plus ancien.

### `IStackConfig` {#istackconfig}

Une stack délimite un environnement au sein d'un projet. Le démarrage et la récupération automatique admettent les stacks activées indépendamment : la disponibilité locale de Docker ne bloque ni l'attachement distant ni les stacks utilisant une infrastructure externe. Les échecs de provisionnement restent attachés à la stack concernée, qui réessaie selon son propre backoff exponentiel d'une à quinze minutes. Les stacks en cours d'exécution et dégradées restent sous supervision applicative ; la récupération ne les redémarre pas en bloc.

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  managedServiceGroups?: ReadonlyArray<{ app: string; service: string; group: string }>; // controller-generated allocation metadata for isolated internal groups
  installedHandoff?:   ManagedHandoff;
  type:               'local' | 'remote' | 'cluster';
  watch?:             boolean;
  nodes?:             IStackNode[];
  infrastructure?:    Partial<InfrastructureConfig>;
  settings?:          IStackSettings;
  apps?:              string[] | 'all';
  portRange?:         { start: number; end: number };
  serviceOverrides?:  Record<string, IServiceOverride>;
  capacity?:          StackCapacity; // opt-in shared traffic & replica reserve budget
  release?:           StackReleaseRequirements;
}
```

| Champ             | Effet                                                                               |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — un seul hôte ; `remote` — un seul hôte distant ; `cluster` — multi-nœuds |
| `infrastructureOwnership` | `stack` (par défaut) possède le provisionnement et les migrations ; `controller` est une allocation de nœud générée non-propriétaire ; `external` utilise des services existants explicitement configurés |
| `managedOrigin`   | Liaison projet/stack source requise pour les allocations `controller` ; jamais déduite d'un nom de base de projet |
| `managedServiceGroups` | Liaisons `{ app, service, group }` générées par le contrôleur et propagées aux allocations de nœuds pour les [groupes de services internes isolés](./infrastructure.md#isolated-internal-service-groups) |
| `watch`           | `true` par défaut pour les applications sources gérées ; à désactiver explicitement si nécessaire |
| `nodes`           | Pour `remote`/`cluster` : liste des participants `IStackNode`                       |
| `infrastructure`  | Surcharge par stack de l'`infrastructure` de l'écosystème                         |
| `settings`        | Préfixe de conteneur, décalages de ports, environnement, niveau de journalisation   |
| `apps`            | `'all'` ou liste explicite — quelles applications de l'écosystème s'exécutent dans cette stack |
| `portRange`       | Alloue automatiquement les ports des services de la stack dans cette plage          |
| `serviceOverrides`| Surcharge par service de l'infrastructure déclarée (`external`, `docker`, `bareMetal`, `startupTimeout`, `critical: true`, `internalProbeAuth: 'basic' \| 'digest'`, `disabled`) |
| `capacity`        | `StackCapacity` optionnelle (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, `monthlyCostPerHost` optionnel) utilisée par `omnitron topology capacity` et l'admission de pause lors des déploiements progressifs |
| `release`         | `StackReleaseRequirements` : `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`| Pointeurs d'installation de release vérifiés locaux au destinataire (jamais fournis via le RPC de transfert) |

Les modes non-propriétaires s'appliquent uniquement aux allocations d'applications locales. Ils conservent les paramètres de connexion explicites des applications, rejettent les déclarations d'infrastructure au niveau de la stack ainsi que `serviceOverrides`, et ignorent les valeurs par défaut d'infrastructure de l'écosystème pouvant appartenir à d'autres stacks. La découverte des prérequis n'autorise pas un nœud à créer des services de remplacement ni à exécuter leurs migrations. Consultez la section [propriété de l'infrastructure](./infrastructure.md#infrastructure-ownership).

### `IStackNode` {#istacknode}

```typescript
interface IStackNode {
  nodeId?: string;                                 // registered node ID; required for clustered lifecycle effects
  host:    string;
  port?:   number;                                 // daemon port; default 9700
  role:    'app' | 'database' | 'cache' | 'gateway' | 'worker' | 'master';
  apps?:   string[];                               // default 'all'
  ssh?:    { user?; privateKey?; port? };
  label?:  string;
}
```

Chaque nœud distant exécute son propre daemon omnitron (généralement en tant qu'**esclave**). Le daemon maître coordonne la réplication d'état via le service `OmnitronSync`.

### `IStackSettings` {#istacksettings}

```typescript
type StackEnvValue = string | { readonly secret: string };

interface IStackSettings {
  redisDbOffset?:              number;   // stack gets non-overlapping Redis DB range
  containerPrefix?:            string;   // default `${project}-${stack}`
  env?:                        Record<string, StackEnvValue>;
  appEnv?:                     Record<string, Record<string, StackEnvValue>>; // per-app env/secret overrides
  logLevel?:                   'fatal'|'error'|'warn'|'info'|'debug'|'trace';
  portOffsets?:                { postgres?, redis?, minio? };
  deploymentLeaseWaitSeconds?: number;
  maintenance?:                { noticeSeconds?: number; etaSeconds?: number; disabled?: boolean };
}
```

Les décalages de ports vous permettent d'exécuter côte à côte les stacks `dev` et `staging` sur le même hôte :

```typescript
stacks: {
  dev:     { type: 'local', settings: { redisDbOffset: 0,  portOffsets: { postgres: 0,  redis: 0,  minio: 0 } } },
  staging: { type: 'local', settings: { redisDbOffset: 5,  portOffsets: { postgres: 10, redis: 10, minio: 10 } } },
}
```

### `supervision` — politique de redémarrage {#supervision--restart-policy}

```typescript
supervision: {
  strategy:     'one_for_one' | 'one_for_all' | 'rest_for_one';
  maxRestarts:  number;
  window:       number;            // ms
  backoff:      IBackoffOptions;   // from titan-pm
}
```

| Stratégie       | Comportement                                                                       |
| --------------- | ---------------------------------------------------------------------------------- |
| `one_for_one`   | Redémarre uniquement l'application qui a planté ; les autres continuent            |
| `one_for_all`   | Redémarre toutes les applications lorsqu'une d'elles plante (redémarrage atomique de la stack) |
| `rest_for_one`  | Redémarre l'application qui a planté + toutes celles démarrées après elle (réparation en cascade) |

Valeurs par défaut : `one_for_one` / `5` redémarrages / fenêtre de `60 000` ms /
backoff exponentiel `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| Champ                     | Effet                                           |
| ------------------------- | ----------------------------------------------- |
| `healthCheck.interval`    | Fréquence d'exécution des sondes (15 s par défaut) |
| `healthCheck.timeout`     | Délai limite par sonde (5 s par défaut)         |
| `metrics.interval`        | Cadence d'échantillonnage (5 s par défaut)      |
| `metrics.historyMaxAge`   | Durée de l'historique persistant (`7d` par défaut) ; Titan valide la durée. Sur les maîtres gérés dotés de `storageRoots` virtuels, `ControllerMetricsStorage` protège les réserves de l'hôte et adapte la cadence d'archivage ([observabilité](./observability.md#virtual-host-reserve-protection)) |
| `metrics.retention`       | Ancien paramètre numérique ; ne contrôle pas le stockage persistant |
| `alertSink`               | Cible de livraison Netron optionnelle `{ app, service, method, host? }` pour les alertes du daemon |

### `logging` {#logging}

```typescript
logging: {
  level:    'info',            // fatal | error | warn | info | debug | trace
  maxSize:  '50mb',            // per-app file size threshold
  maxFiles: 10,                // rotated files to keep
  compress: true,              // gzip rotated files
  databaseRetentionDays: 14,   // age limit for rows in the `logs` table
}
```

`maxSize` et `maxFiles` bornent les **fichiers** soumis à rotation sur le disque.
`databaseRetentionDays` borne la **table** — un autre magasin avec un autre mode de défaillance, et avant son existence, la table n'avait aucune limite : l'hôte de développement a atteint 13 Go de `logs`. Deux semaines suffisent pour enquêter sur un incident survenu le week-end tout en étant assez courtes pour que la table cesse d'être l'élément le plus volumineux sur le disque.

La rétention supprime les lignes ; elle ne réduit pas la taille du fichier. Postgres conserve les pages libérées à l'intérieur de la table et les réutilise, de sorte qu'une table ayant été volumineuse reste volumineuse sur le disque — `doctor` le signale séparément sous le code `db.bloated` et vous indique de récupérer cet espace avec `VACUUM FULL` ou `pg_repack`. Une table `logs` nettement plus grande que son nombre de lignes actives signifie que la rétention fonctionne et que l'espace n'est simplement pas restitué au système.

Le daemon **désactive** la rétention lorsque la clé est absente de la configuration qu'il reçoit — une mauvaise valeur par défaut choisie à l'intérieur du collecteur supprimerait un historique que personne n'a demandé d'effacer. Les configurations chargées normalement comportent la valeur par défaut ci-dessus ; une configuration assemblée à la main ne la comporte pas.

Les surcharges par application se trouvent dans `IAppDefinition.observability.logging`
(voir `defineSystem` ci-dessous).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Lorsqu'elle est configurée, Omnitron provisionne un conteneur de passerelle OpenResty/Lua par stack — proxy inverse, mode maintenance (piloté depuis Redis), limitation de débit, futur captcha PoW.

## `defineSystem(definition)` — `bootstrap.ts` par application {#definesystemdefinition--per-app-bootstrapts}

```typescript
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './modules/http.module.js',
      transports: { http: { port: 3000 } },
      health:     { enabled: true },
    },
    {
      name:   'worker',
      module: './modules/worker.module.js',
      instances: 3,
      scaling: { strategy: 'auto', maxInstances: 10, targetCPU: 70 },
    },
  ],
  observability: { metrics: true, logging: { level: 'info' } },
});
```

### Champs de premier niveau — `IAppDefinition` {#top-level-fields--iappdefinition}

| Champ            | Type                                                                                                                                   | Requis |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------- | :----: |
| `name`           | `string`                                                                                                                               |   ✓    |
| `version`        | `string`                                                                                                                               |   ✓    |
| `processes`      | `IProcessEntry[]` — doit en contenir ≥ 1                                                                                               |   ✓    |
| `requires`       | `IAppRequirements` *(obsolète ; utilisez `omnitronConfig.infrastructure` dans `config/default.json`)*                                  |        |
| `auth`           | Configuration du gestionnaire d'authentification / JWT au niveau de l'application                                                      |        |
| `config`         | `{ sources?, envPrefix? }`                                                                                                             |        |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                           |        |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                                 |        |
| `omnitronConfig` | `OmnitronAppConfig` — infrastructure déclarative (base de données, Redis, S3, services personnalisés)                                  |        |
| `env`            | `Record<string, string>`                                                                                                               |        |
| `cwd`            | `string`                                                                                                                               |        |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                     |        |

### `IProcessEntry` — le cœur de `defineSystem` {#iprocessentry--the-heart-of-definesystem}

Chaque entrée devient exactement un fork (ou un pool de N forks lorsque
`instances > 1`).

```typescript
interface IProcessEntry {
  name:            string;
  module:          string;     // path to the @Module file
  critical?:       boolean;
  instances?:      number;     // > 1 = PM pool with load balancing
  topology?:       { expose?: boolean; access?: string[] };
  transports?:     { http?: IHttpTransportConfig; websocket?: IWebSocketTransportConfig };
  rateLimit?:      ProcessRateLimit; // shared HTTP + WS TransportRequestLimiter per worker
  auth?:           IAppDefinition['auth'] | false;
  health?:         { enabled?, interval?, timeout?, retries? };
  startupTimeout?: number;     // default 60_000 for bootstrap children (30_000 for classic script apps)
  scaling?:        { strategy?, maxInstances?, targetCPU?, targetMemory?, queueThreshold?, cooldownPeriod? };
  restartPolicy?:  IRestartPolicy;
  env?:            Record<string, string>;
  customRoutes?:   Array<{ method, pattern, handler }>;
  activation?:     'after-ready'; // defers activation via hooks.prepare until all workers & probes pass (single-instance only)
  hooks?:          /* same shape as IAppDefinition.hooks, plus prepare?: (app, signal) => Promise<PreparedOperation> */;
  observability?:  { metrics?, logging? };
}
```

#### Topologie — maillage de services inter-processus {#topology--cross-process-service-mesh}

```typescript
processes: [
  // Worker exposes its @Service to other processes:
  { name: 'aggregator', module: './aggregator.module.js',
    topology: { expose: true } },

  // Consumer injects proxies to specific sibling services:
  { name: 'gateway', module: './gateway.module.js',
    topology: { access: ['AggregatorService'] } },
]
```

- `expose: true` — Omnitron découvre automatiquement les métadonnées `@Service`
  de ce processus et enregistre un proxy dans le contexte Netron privé de
  l'application. Les pools utilisent une répartition de charge ; les singletons
  suivent leur processus enfant courant.
- `access: [...]` — liste des noms de services Netron dont ce processus a
  besoin. Le bootstrap injecte les proxies dans l'injection de dépendances sous
  `createToken('topology:{ServiceName}')`.

Les noms de services sont résolus au sein d'un même lancement d'application. Des
noms identiques dans un autre projet ou une autre stack sont indépendants ; les
fournisseurs en double au sein d'une même application font échouer le
démarrage. Voir [isolation des services d'application](./topology.md#application-service-isolation).

`access` déclare les proxies frères injectés. Les processus d'une même
application partagent son espace de noms de services privé. Cela ne crée ni
isolation au niveau du système d'exploitation ni autorisation par méthode entre
ces processus frères.

#### Transports {#transports}

```typescript
interface IHttpTransportConfig {
  port: number;
  host?: string;
  cors?: any;
  // ...
}

interface IWebSocketTransportConfig {
  port: number;
  host?: string;
  path?: string;
  // ...
}
```

Définissez `transports.http.port` ou `.websocket.port` pour exposer Netron sur
ces protocoles depuis ce processus spécifique.

#### Mise à l'échelle (mode pool, `instances > 1`) {#scaling-pool-mode-instances--1}

```typescript
scaling: {
  strategy:        'auto' | 'fixed',
  maxInstances:    10,         // default: instances * 4
  targetCPU:       70,         // default: 70 (% per instance)
  targetMemory:    80,         // default: 80 (% heap)
  queueThreshold:  100,        // default: 10 pending RPC calls before scale-up
  cooldownPeriod:  60_000,     // default: 30_000 ms
}
```

La stratégie `auto` utilise l'autoscaler `titan-pm` — l'orchestrateur ajoute ou
retire des workers en fonction des cibles (avec par défaut
`maxInstances: instances * 4`, `targetCPU: 70`, `targetMemory: 80`,
`queueThreshold: 10` et `cooldownPeriod: 30_000` en cas d'omission). `fixed`
conserve le nombre déclaré d'`instances` quelle que soit la charge.

#### Authentification par processus {#per-process-auth}

```typescript
processes: [
  // Inherit app-level auth:
  { name: 'http', module: './http.js' },

  // Override:
  { name: 'metrics', module: './metrics.js', auth: false },  // explicitly no auth
  { name: 'admin',   module: './admin.js',
    auth: { jwt: { enabled: true, tokenCacheTtl: 60 } } },
]
```

`auth: false` la désactive explicitement ; en cas d'omission, l'authentification
de l'application est héritée.

### `OmnitronAppConfig` — infrastructure déclarative (`config/default.json` par application) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

Réside dans `config/default.json` sous la clé `omnitron` (et non dans
`bootstrap.ts`) :

```json
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "s3":       { "bucket": "uploads", "quota": "10gb" },
    "services": {
      "discovery":     true,
      "notifications": true
    },
    "infrastructure": {
      "search": {
        "type": "daemon",
        "ports": { "http": 9200 },
        "env":   { "SEARCH_URL": "http://${host}:${port:http}" },
        "docker": { "image": "elasticsearch:8.11.0" }
      }
    }
  }
}
```

| Champ            | Type                                                                                                                                                                   |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `database`       | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` n'est pas lu ; chaque application reçoit sa propre base de données dans le conteneur PostgreSQL partagé de la stack) |
| `redis`          | `boolean \| { prefix?, dedicated? }` (`dedicated` n'est pas lu ; chaque application partage le conteneur Redis de la stack avec un index de base de données attribué) |
| `s3`             | `boolean \| { bucket?, quota? }`                                                                                                                                       |
| `services`       | `{ discovery?, notifications?, pricing? }`                                                                                                                             |
| `infrastructure` | `Record<string, IServiceRequirement>` — conteneurs personnalisés                                                                                                       |

`services` active des capacités partagées que le démon câble pour vous plutôt
qu'une infrastructure qu'il provisionne :

| Option | Ce qu'elle câble |
| ------ | ---------------- |
| `discovery` | Enregistre l'application auprès de la découverte de services |
| `notifications` | Connecte l'application à la base de données Redis des notifications |
| `pricing` | Injecte `pricingRedis` — hôte, port, mot de passe et **l'index de base de données Redis propre à l'application de tarification** — afin que cette application puisse lire les données de prix à la source au lieu de les demander par RPC |

`pricing` mérite particulièrement d'être connu : il est conçu dès le départ
pour fonctionner entre applications, l'index de base de données est alloué par
le démon plutôt que saisi par vous, et rien d'autre ne donne à une application
une connexion vers le Redis d'une autre application.

Omnitron lit ces paramètres, provisionne l'infrastructure manquante et injecte
les variables d'environnement résolues (`DATABASE_URL`, `REDIS_URL`,
`SEARCH_URL`) dans l'application au démarrage. L'application ne code jamais
d'adresses d'infrastructure en dur.

→ Référence complète : [Infrastructure](./infrastructure.md).

### Hooks de cycle de vie {#lifecycle-hooks}

Les `hooks` au niveau de l'application et au niveau du processus partagent la
même structure :

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any, RootModule?: ModuleConstructor) => Promise<void>;
  beforeStart?:  (app: any) => Promise<void>;
  prepare?:      (app: any, signal: AbortSignal) => Promise<PreparedOperation>; // required when activation: 'after-ready'
  afterStart?:   (app: any) => Promise<void>;
  beforeStop?:   (app: any) => Promise<void>;
  afterStop?:    () => Promise<void>;
  onHealthCheck?: (app: any) => Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks?: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; message?: string }>;
  }>;
}
```

Les hooks au niveau du processus remplacent ceux au niveau de l'application.
Pour les entrées de module sous forme de classe (y compris les exports nommés),
`afterCreate(app, RootModule)` reçoit exactement le `ModuleConstructor` chargé
passé à `Application.create` afin que les liaisons locales au worker et
[`@omnitron-dev/omnitron/storage-bootstrap`](./infrastructure.md#storage-roots-and-batch-reservations)
partagent l'identité de classe sans incompatibilité due à un double bundling
(absent pour les solutions de repli de type fabrique ou espace de noms ; les
hooks existants `afterCreate(app)` à un seul argument restent compatibles).
Utilisez `beforeStart` pour les vérifications de cohérence du schéma, `prepare`
(avec `activation: 'after-ready'` sur les processus à instance unique, à la
place de `afterStart`) pour conditionner l'activation à la disponibilité
vérifiée des workers et des sondes (lorsqu'un processus déclare `activation`,
la valeur par défaut de `shutdown.timeout` devient `15_000` ms /
`PREPARED_SHUTDOWN_MS`), `afterStart` pour le préchauffage du cache, et
`onHealthCheck` pour exposer des vérifications personnalisées à la sonde de
santé. Les workers bootstrap installés assignés à un groupe de services isolé
reçoivent également
`observeInternalGroup?: (group: string) => Promise<RuntimeInternalGroupObservation>`
sur le `InstalledRuntimeContext` vérifié (`RUNTIME_CONTEXT` provenant de
`@omnitron-dev/omnitron/runtime`), renvoyant l'état du service épinglé et
`workersReady: boolean` afin que les tâches en arrière-plan puissent attendre la
confirmation des workers pairs. Renvoyez des `checks` nommés avec des valeurs
`message` exploitables : les champs arbitraires tels que `details` ne font pas
partie du contrat de santé du processus. Le démon conserve les noms de
vérification et les messages pour la CLI comme pour la Console. Voir
[disponibilité du domaine](./diagnostics.md#domain-readiness).

### Routes personnalisées {#custom-routes}

```typescript
processes: [{
  name: 'http',
  module: './http.module.js',
  transports: { http: { port: 3000 } },
  customRoutes: [
    { method: 'GET', pattern: '/healthz',
      handler: async () => new Response('ok', { status: 200 }) },
    { method: 'POST', pattern: '/webhooks/github',
      handler: async (req) => handleGithub(req) },
  ],
}]
```

Les routes personnalisées coexistent avec les services exposés par Netron sur
le même transport HTTP.

## Configuration du démon — `IDaemonConfig` (hors configuration de projet) {#daemon-config--idaemonconfig-not-project-config}

La configuration propre du démon — chemins, ports, rôle, cluster, secrets,
moniteur de santé — ne se trouve **pas** dans `omnitron.config.ts`. Les valeurs
par défaut sont intégrées (voir
[Démon / valeurs par défaut de configuration](./daemon.md#daemon-configuration)).
Conservez la politique d'instance prise en charge dans `~/.omnitron/config.json`
(ou dans le répertoire `OMNITRON_HOME` sélectionné). Les options CLI et les
variables d'environnement ne remplacent que les paramètres qu'elles exposent
explicitement. Il s'agit de paramètres de démarrage, et non de mutations à chaud.

```typescript
interface IDaemonConfig {
  socketPath:  string;     // ~/.omnitron/daemon.sock
  port:        number;     // TCP, default 9700
  host:        string;     // bind address; effectiveBindHost() defaults to 127.0.0.1 on master, 0.0.0.0 on slave when omitted
  advertiseHost?: string;  // advertised cluster host when different from bind address
  httpPort:    number;     // default 9800
  consoleBindHost?: string; // bind address for Console HTTP/WS listener
  pidFile:     string;     // ~/.omnitron/daemon.pid
  stateFile:   string;     // ~/.omnitron/state.json (legacy import path; live state is data/daemon-state.db)
  logDir:      string;     // ~/.omnitron/logs
  role:        'master' | 'slave';
  master?:     { host: string; port: number };
  sync?:       ISyncConfig;
  cluster?:    { enabled, discovery?: 'postgres' | 'redis' | 'static', clusterId?, recipientId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  wsMaxPayload?: number;   // max inbound WebSocket frame size in bytes (default 8 MiB)
  ownerRecovery?: { authorityFile: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] }; // legacy alias
  releaseBuildConcurrency?: number;
  executionHost?:    { enabled: boolean; directory?: string }; // resident execution owner toggle and state dir
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean; protectedPaths?: string[] }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? }; // intervalMs defaults to 60 000 ms in DEFAULT_DAEMON_CONFIG
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

Trois paramètres supplémentaires au niveau de l'instance sont stockés dans
`SavedDaemonConfig` (`~/.omnitron/config.json`) plutôt que sur `IDaemonConfig`
lui-même : `webapp?: boolean` (indiquant s'il faut démarrer automatiquement le
serveur de la Console), `releaseStore?: ReleaseStoreConfig` (dépôt d'artefacts
compatible S3
`{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`),
et `storageRoots?: StorageRootPolicy` (identités de systèmes de fichiers
locales à l'instance enregistrées par `omnitron storage roots`, initialisables
via `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` et
`OMNITRON_STORAGE_SCRATCH_ROOT`, jamais fusionnées dans les paramètres du démon
visibles par RPC, et activant également
[`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection)
sur les maîtres gérés lorsqu'elles sont configurées en mode virtuel).

### Politique de sauvegarde des bases de données {#database-backup-policy}

Fusionnez ce champ dans le fichier `config.json` existant du démon, en
conservant ses autres paramètres et les permissions privées du fichier :

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

La valeur est un entier positif en millisecondes, d'au plus `86400000` (24
heures). En cas d'omission, la valeur retenue est 30 minutes. Le même budget
couvre chaque dump et restauration PostgreSQL local ou Docker, y compris les
flux, la compression et la publication durable du fichier. Les valeurs
invalides empêchent le démarrage avant que les RPC et planifications de
sauvegarde ne deviennent disponibles. Les transferts d'objets S3 et les archives
Tor n'utilisent pas ce paramètre.

Chargez une politique modifiée via un redémarrage planifié ou un
[remplacement de backend](./backend-handoff.md) examiné. Consultez la valeur
effective de `databaseTimeoutMs` et la dernière passe planifiée avec
`omnitron backup schedules --json`. L'échéance inclut le temps consacré à
l'écriture d'une archive en cours de croissance. À l'expiration, le diagnostic
signale la phase et le nombre d'octets d'archive traités. Pour un dump gzip, ce
décompte correspond aux octets compressés. PostgreSQL rapporte séparément la
progression du transfert non compressé. Vérifiez que le stockage dispose
d'assez d'espace pour l'ensemble de l'archive lorsque vous augmentez ce budget.
Le SQL appliqué avant l'expiration d'une restauration peut subsister dans la
base de données. Voir [sauvegarde et restauration](./cli.md#backups).

#### Exclure des bases de données locales des dumps planifiés {#scheduled-database-exclusions}

La source 0.4.13 ajoute `backups.scheduledDatabaseExclusions` au fichier
`config.json` du démon. Définissez-le comme une liste de cibles exactes
`project/stack/database`. Une entrée nommant `project/stack` couvre chaque base
de données PostgreSQL de cette stack sur cet hôte. Par exemple, un développeur
peut exclure un cache reproductible et un environnement de travail temporaire
pendant que la planification horaire existante continue de protéger les autres
bases de données.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Une liste omise ou vide inclut chaque base de données éligible. Le démon applique
la politique au démarrage aux passes planifiées `all`, `full` et mono-base. Les
sauvegardes du plan de contrôle, de l'état du démon et des autres ressources
conservent leur portée normale. Après un redémarrage examiné ou un remplacement
de backend, `omnitron backup schedules --json` affiche les exclusions chargées,
les bases de données accessibles qu'elles couvrent et les exclusions
enregistrées par chaque passe. La sauvegarde et la restauration manuelles
utilisent toujours l'origine enregistrée de la base de données. La rotation
planifiée conserve les archives appartenant à une base de données exclue. Elle
préserve également les archives plus anciennes lorsque leur origine enregistrée
pourrait correspondre à une exclusion. Les autres bases de données conservent
leur rotation normale.

## DTO d'exécution (renvoyés par RPC) {#runtime-dtos-returned-by-rpc}

Ces structures apparaissent dans la sortie JSON de `omnitron status` et dans
les données de l'application web.

### `ProcessInfoDto` {#processinfodto}

```typescript
interface ProcessInfoDto {
  name:       string;
  pid:        number | null;
  status:     'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
  cpu:        number;
  memory:     number;
  uptime:     number;
  restarts:   number;
  instances:  number;
  port:       number | null;
  mode:       'classic' | 'bootstrap';
  critical:   boolean;
  workspace?: RuntimeStackScope | null; // { project: string; stack: string } | null
  release?:   unknown;
  generation?: string;
  watch?:      SourceWatchReading;   // build state, attempt, accepted & sanitized issue
  processes?: SubProcessInfoDto[];   // bootstrap mode
}
```

### `DaemonStatusDto` {#daemonstatusdto}

```typescript
interface DaemonStatusDto {
  version:      string;
  pid:          number;
  uptime:       number;
  apps:         ProcessInfoDto[];
  totalCpu:     number;
  totalMemory:  number;
  daemonMemory?: number;
  appsMemory?:   number;
  execution?:   unknown;
  build?:       unknown;
}
```

### `AggregatedMetricsDto`, `AggregatedHealthDto`, `LogEntryDto`, `AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

Définis dans `src/config/types.ts` — reportez-vous à ce fichier pour connaître la structure exacte des
champs (`AggregatedHealthDto.apps[name]` inclut également `observedAt` en option). La CLI et l'application web les consomment directement via le
client typé `DaemonClient`.

## Validation {#validation}

`defineSystem()` valide de manière synchrone lors du chargement du module à l'aide de `validateProcessTopology`
(également exportée depuis `@omnitron-dev/omnitron` et `@omnitron-dev/omnitron/config`) :

| Vérification                                  | Exception levée                                 |
| --------------------------------------------- | ----------------------------------------------- |
| `name` manquant ou qui n'est pas une chaîne de caractères | `DefineSystemError`                             |
| `processes` vide                              | `DefineSystemError('At least one process must be defined')` |
| Descripteurs de processus non simples ou non énumérables | `DefineSystemError` (`validateProcessTopology`) |
| Processus sans `name`                         | `DefineSystemError('Every process must have a name')` |
| Processus sans `module`                       | `DefineSystemError('Process X must have a module path')` |
| Nom de processus en double                    | `DefineSystemError('Duplicate process name X')` |
| Port HTTP qui n'est pas un entier entre 1 et 65535 | `DefineSystemError('Process X has invalid HTTP port N')` |
| Port WebSocket qui n'est pas un entier entre 1 et 65535 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| Port HTTP/WS fixe avec `instances > 1` ou adresses de liaison qui se chevauchent (`0.0.0.0`, `[::]`, IPv6 canonisée) | `DefineSystemError` (`validateProcessTopology`) |
| Bornes d'auto-dimensionnement invalides (doivent satisfaire `2 <= instances <= maxInstances`) | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` avec `instances > 1`, `hooks.prepare` manquant ou combiné avec `afterStart` | `DefineSystemError` (`validateProcessTopology`) |
| `rateLimit` sur un processus sans port HTTP/WS ou politique non sérialisable | `DefineSystemError` (`validateRateLimits`) |

Les configurations invalides échouent lors de `import('bootstrap.js')` — le démon
remonte l'erreur et marque l'application comme `errored`.

## Comportement du chargeur {#loader-behaviour}

`loadEcosystemConfig(cwd)` dans `loader.ts` recherche `omnitron.config.ts`,
`omnitron.config.js` et `omnitron.config.mjs` **directement dans `cwd`** — il
ne remonte pas dans les répertoires parents. Lors de l'exécution de `omnitron up`, la résolution vérifie dans l'ordre :

1. `--config <path>` explicite.
2. `--project <name>` explicite dans le registre de projets.
3. Un projet enregistré correspondant à `cwd` (`omnitron.config.ts` directement dans `cwd`).
4. Le premier projet enregistré, puis `loadEcosystemConfig(cwd)`.

Les piles définies par l'utilisateur et enregistrées dans `omnitron.stacks.json` dans le répertoire du projet sont
fusionnées sous les déclarations de `omnitron.config.ts` (`config.stacks` a la
priorité en cas de collision de noms). `@omnitron-dev/omnitron/config` exporte également
`createOmnitronConfigSchema(z)` (validateur Zod pour le bloc `omnitron` dans
`config/default.json`), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`,
`DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` et `DAEMON_SERVICE_ID`.

`cwd` sur `IEcosystemAppEntry` est automatiquement défini sur le répertoire de
la configuration qui a déclaré l'application — les chemins relatifs à l'intérieur de l'entrée de l'application
sont résolus par rapport à la racine du projet, et non au répertoire de travail du
démon. Une surcharge manuelle est rarement nécessaire.

## Structure recommandée {#recommended-layout}

:::filetree{title="my-monorepo/"}
- `omnitron.config.ts` — defineEcosystem({...})
- `apps/`
  - `api/`
    - `src/bootstrap.ts` — defineSystem({...})
    - `src/modules/http.module.ts`
    - `src/modules/worker.module.ts`
    - `config/default.json` — OmnitronAppConfig
    - `dist/bootstrap.js` — artefact compilé
  - `ingest/`
- `infra/`
  - `nginx/` — configurations de passerelle (référencées par ecosystem.gateway)
- `package.json`
:::

## Anti-patterns {#anti-patterns}

- **Placer des secrets dans `omnitron.config.ts`.** Ce fichier est
  versionné. Utilisez `omnitron secret set` et lisez-les via `process.env`
  dans l'application.
- **Mélanger `bootstrap` et `script` sur la même application.** Choisissez l'un ou l'autre :
  `bootstrap` pour le nouveau code, `script` uniquement pour les applications classiques
  existantes.
- **Coder en dur les numéros de port entre les piles.** Utilisez `portOffsets` afin que
  les environnements de dev et de staging puissent coexister sur un même hôte.
- **`instances > 1` sans `topology.expose`.** Les workers du pool
  sont invisibles pour leurs pairs sans `expose`. Ajoutez-le ou
  supprimez le pool.
- **`critical: true` partout.** Dans ce cas, toute boucle de redémarrage épuisée marque
  l'application comme `crashed` et remonte l'erreur à son superviseur (retirant les enfants frères sous
  `one_for_all` / `rest_for_one`, sans arrêter le démon ni les applications non
  liées). Réservez `critical` aux processus ou applications dont l'absence
  invalide véritablement la pile.
- **Modifier manuellement `config/default.json` pour ajouter de l'infrastructure**
  au lieu d'utiliser `OmnitronAppConfig`. Le schéma est
  validé — l'approche déclarative est la bonne.

## Politique SSH interactive {#interactive-ssh-policy}

`IDaemonConfig.terminal` accepte `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` et `disconnectTimeoutMs` lors de la construction ou du démarrage d'un démon par programme (`DaemonStartOptions`). Il n'est pas lu depuis `omnitron.config.ts`. Consultez le [tableau de politique SSH et les valeurs par défaut](./terminal.md#session-lifetime-and-limits).


## Exports d'espace de travail de fichiers {#file-workspace-exports}

`files` dans `~/.omnitron/config.json` configure l'accès aux fichiers par l'administrateur pour chaque nœud ; il ne s'agit pas d'un paramètre d'écosystème de projet. Son omission expose le système de fichiers `/` dans les limites des permissions OS du démon. Définissez `enabled: false` ou `roots: []` pour désactiver les exports. Un tableau `roots` explicite remplace la configuration par défaut par des entrées `{ id, label, path, readOnly?, protectedPaths? }` (jusqu'à 128 chemins protégés relatifs à la racine par racine). Consultez [Espace de travail de fichiers](./files.md#configure-access-per-node) pour des exemples de configuration et les limites.

## Voir aussi {#see-also}

- [Architecture](./architecture.md) — ce que ces configurations pilotent
- [Démon](./daemon.md) — sa propre configuration et son cycle de vie
- [Orchestrateur](./orchestrator.md) — ce que devient `defineSystem`
  au lancement
- [Infrastructure](./infrastructure.md) — étude approfondie d'`OmnitronAppConfig`
- [CLI](./cli.md) — commandes qui lisent cette configuration
