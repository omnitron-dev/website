---
sidebar_position: 7
id: "fr/omnitron/configuration"
slug: "/fr/docs/omnitron/configuration"
title: "Configuration d'Omnitron"
description: "Chaque champ de omnitron.config.ts, defineEcosystem() et defineSystem()."
locale: "fr"
canonicalId: "omnitron/configuration"
canonicalSha256: "d550fb0ea68e9e97"
---

# Configuration {#configuration}

Un dépôt correspond à un [projet comportant plusieurs stacks](./projects.md). Utilisez la
configuration racine pour les définitions d'applications partagées ; des configurations
supplémentaires peuvent ajouter des stacks nommées sans créer de projets supplémentaires.

Omnitron s'appuie sur deux fichiers :

| Fichier | Rôle | Importations |
| ------- | ---- | ------------ |
| `omnitron.config.ts` (racine du dépôt) | **Écosystème** — applications existantes, stacks, infrastructure | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (par application) | **Système** — processus exécutés par l'application | `defineSystem({ ... })` |

L'écosystème exporte des données ou une fabrique en tant qu'export `default` ; le bootstrap exporte sa
définition système. Le chargeur d'écosystème recherche dans le répertoire du projet sélectionné
`omnitron.config.ts`, puis `.js`, puis `.mjs`. Un fichier explicite peut être sélectionné avec
`loadEcosystemConfigFile`. Le démon lit le bootstrap de chaque application au lancement.

Vérifié par rapport à `apps/omnitron/src/config/` (types.ts, define-ecosystem.ts,
define-system.ts, defaults.ts).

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

### Fabriques et lectures fraîches de configuration {#factories-and-fresh-configuration-reads}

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

`runtime` est la phase par défaut. Le générateur de releases standard fournit `release` ;
il n'a pas besoin de lire le jeton de l'exemple. L'application sélectionnée dans l'exemple
doit tout de même déclarer un bootstrap, un script ou une référence de release exacte. Les entrées de build
et les enregistrements importés participent à [l'admission des sources](./releases.md).

Chaque lecture évalue le fichier réel et l'ensemble de son graphe d'importation natif dans un nouveau
processus éphémère. La modification d'une importation transitive prend effet dès le rechargement suivant ;
aucun cache ESM ou CommonJS n'est conservé d'une sélection antérieure. TypeScript,
`import.meta.url`, `createRequire`, le répertoire de travail appelant et l'environnement
actuel conservent leur signification habituelle. Les chemins d'application relatifs sont ensuite
ancrés au répertoire de configuration ; un `cwd` absolu explicite est conservé.

La fabrique renvoie des objets déclaratifs simples, des tableaux et des valeurs primitives finies.
Les valeurs `undefined` optionnelles sont préservées. Les fonctions à l'intérieur du résultat, les accesseurs,
les instances de classe, les cycles, les symboles et les valeurs bigint sont refusés plutôt que silencieusement
supprimés ou convertis. Placez les hooks de cycle de vie exécutables dans `defineSystem`, et non dans le
résultat de l'écosystème. Une fabrique ne doit pas démarrer de services ni compter sur la modification de
`process.env` du contrôleur : son processus se termine après la lecture. La configuration reste
du code exécutable de confiance ayant accès au système de fichiers et au réseau ; cette isolation contrôle
la fraîcheur et la durée de vie, et non les permissions.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` vaut par défaut 60 secondes et accepte une valeur positive
allant jusqu'à dix minutes. Les lectures de définition et d'écosystème utilisent le même cycle de vie enfant :
l'appelant attend le résultat et la fin du processus, une échéance interrompt le lecteur, et la
déconnexion du parent met fin à une lecture asynchrone en attente. La sortie est privée et
limitée à 1 MiB ; les données renvoyées sont limitées à 16 MiB. Les échecs conservent un motif et une cause
bornés dont les identifiants sensibles sont masqués. La sortie d'importation ne contamine pas le JSON de la CLI.

### Champs de premier niveau — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Champ          | Type                                                       | Requis   | Par défaut                           |
| -------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
| `project`      | `string`                                                   |          | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |    ✓     | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |          | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |          | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |          | port `8080`, image `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |    ✓     | one_for_one / 5 / 60 000 ms / expo  |
| `monitoring`   | `{ healthCheck, metrics }`                                 |    ✓     | 15 s / 5 s                           |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |    ✓     | info / 50 Mo / 10 / true / 14 jours  |

`StackName` correspond à `'dev' | 'test' | 'staging' | 'prod' | string`.

### `IEcosystemAppEntry` {#iecosystemappentry}

Chaque entrée dans `apps[]` :

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy;
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  readiness?:     AppReadinessConfig;
}
```

| Champ           | Rôle                                                                      |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | Identifiant unique de l'application — utilisé par chaque commande CLI     |
| `bootstrap`     | Chemin source ou compilé du bootstrap, relatif à `cwd` ou absolu          |
| `script`        | Chemin vers un `main.ts` classique (anciennes applications mono-processus) |
| `enabled`       | `false` ignore l'application lors de `startAll`                           |
| `critical`      | Un plantage dépassant `maxRestarts` arrête le **démon**                   |
| `dependsOn`     | Attend que ces applications se déclarent saines avant de démarrer celle-ci |
| `env`           | Variables d'environnement de l'application fusionnées par-dessus l'environnement du processus |
| `cwd`           | Base pour les chemins relatifs ; définie automatiquement sur le répertoire de la configuration |
| `restartPolicy` | Surcharge par application de `supervision` de l'écosystème                |
| `startupTimeout`| Délai maximal en ms pour le handshake de disponibilité avant d'être considéré comme en échec |
| `watch`         | Surveillance de fichiers en mode dev : chaîne = répertoire ; configuration complète ; ou `false` |

Une entrée d'écosystème décrit une application. Déclarez le nombre de réplicas sur les
entrées de processus individuelles de `defineSystem` via `processes[].instances` ; une entrée
`script` classique démarre un seul processus. Il n'existe pas de surcharge `instances`
à l'échelle de l'application. Un multiplicateur différent de 1 dans une configuration existante est rejeté avant
tout changement de cycle de vie, au lieu de démarrer silencieusement moins de processus que demandé.
Le redimensionnement d'un pool à l'exécution utilise `omnitron scale <app> <count> --process <pool>` et ne
réécrit pas la topologie déclarée.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` contient de 1 à 16 vérifications nommées de manière unique. `intervalMs` (1 à 300 secondes,
5 secondes par défaut) borne la réutilisation des résultats ; `timeoutMs` (100 ms à 10 secondes,
3 secondes par défaut) borne chaque vérification HTTP. Les sondes HTTP déclarent `url`, un
`expectedStatus` de succès optionnel et un `expect` optionnel contenant de 1 à 16 champs scalaires JSON exacts.
Une sonde de battement de cœur (heartbeat) par application classique déclare `file` relatif à `cwd`
et `maxAgeMs` (1 seconde à 24 heures). Regroupez plusieurs vérifications métier dans ce rapport.
Les applications bootstrap signalent le travail accompli via `hooks.onHealthCheck`.
Consultez les [exemples de disponibilité et de heartbeat](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Le moniteur du système de fichiers compare des segments de chemin entiers : `['test']` exclut un
répertoire de test ; `['test/**']` n'est pas un glob et ne correspond à aucun segment. Les exclusions par défaut incluent
`node_modules`, `dist`, `.git` et les répertoires de test. Les modifications des sources bootstrap utilisent
le graphe d'importation du compilateur, y compris les bibliothèques du workspace. Consultez la
[recette de développement](./recipes.md) pour les deux modes de surveillance.

La surveillance (`watch`) est une politique d'application au sein d'un propriétaire d'exécution partagé. Les releases installées sont
exclues à la fois des moniteurs et de la compilation des sources, même lorsque d'autres applications
utilisent le mode développement. Leur `releaseRoot` marque la limite d'exécution installée ;
les reçus de lancement et les contrôles d'intégrité authentifient toujours ses fichiers. N'ajoutez pas
`releaseRoot` à une entrée source pour contourner l'admission des releases.

`watch: false` supprime la recompilation et le redémarrage automatiques pour une entrée source ;
un redémarrage explicite compile tout de même ses sources TypeScript actuelles. La désactivation de la surveillance
attend la libération du moniteur et annule les redémarrages automatiques en file d'attente. Son activation
réconcilie les modifications effectuées pendant sa désactivation, sans nécessiter une nouvelle édition.

Si une application est explicitement redéfinie alors qu'un redémarrage est déjà en train de l'arrêter,
la demande de redémarrage précédente est annulée, y compris en cas de redéfinition identique.
L'application reste arrêtée avec sa définition actuelle ; inspectez-la et démarrez-la
explicitement. La seule désactivation de la surveillance globale laisse un redémarrage déjà admis
se terminer lorsque la définition de l'application est inchangée.

L'arrêt et la reprise d'une stack installée conservent sa release vérifiée indépendamment
de cette politique de surveillance. Ces garanties nécessitent un propriétaire d'exécution à jour ; la mise à jour
du seul contrôleur ne peut pas modifier le moniteur déjà chargé dans un propriétaire plus ancien.

### `IStackConfig` {#istackconfig}

Une stack délimite un environnement au sein d'un projet. Le démarrage et la reprise automatique
admettent les stacks activées indépendamment : la disponibilité locale de Docker ne bloque pas
le rattachement distant ni les stacks utilisant une infrastructure externe. Les échecs de provisionnement
restent rattachés à la stack concernée, qui réessaie avec son propre délai exponentiel
d'une à quinze minutes. Les stacks en cours d'exécution ou dégradées restent sous
supervision applicative ; la reprise ne les redémarre pas en bloc.

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  type:               'local' | 'remote' | 'cluster';
  watch?:             boolean;
  nodes?:             IStackNode[];
  infrastructure?:    Partial<InfrastructureConfig>;
  settings?:          IStackSettings;
  apps?:              string[] | 'all';
  portRange?:         { start: number; end: number };
  serviceOverrides?:  Record<string, IServiceOverride>;
}
```

| Champ             | Effet                                                                               |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — hôte unique ; `remote` — hôte distant unique ; `cluster` — multi-nœuds    |
| `infrastructureOwnership` | `stack` (par défaut) gère le provisionnement et les migrations ; `controller` est une allocation de nœud générée non-propriétaire ; `external` utilise des services existants configurés explicitement |
| `managedOrigin`   | Liaison projet/stack source requise pour les allocations `controller` ; jamais déduite du nom de base d'un projet |
| `watch`           | `true` par défaut pour les applications sources gérées ; désactivez-le explicitement si nécessaire |
| `nodes`           | Pour `remote`/`cluster` : liste des participants `IStackNode`                       |
| `infrastructure`  | Surcharge par stack de `infrastructure` de l'écosystème                             |
| `settings`        | Préfixe de conteneur, décalages de port, environnement, niveau de journalisation    |
| `apps`            | `'all'` ou liste explicite — applications de l'écosystème exécutées dans cette stack |
| `portRange`       | Alloue automatiquement les ports des services de la stack dans cette plage          |
| `serviceOverrides`| Surcharge par service de l'infrastructure déclarée (pointer vers un hôte externe, etc.) |

Les modes non-propriétaires s'appliquent uniquement aux allocations d'applications locales. Ils conservent les paramètres de connexion explicites des applications, rejettent les déclarations d'infrastructure au niveau de la stack ainsi que `serviceOverrides`, et ignorent les valeurs d'infrastructure par défaut de l'écosystème susceptibles d'appartenir à d'autres stacks. La découverte des prérequis n'autorise pas un nœud à créer des services de remplacement ni à exécuter leurs migrations. Consultez [la propriété de l'infrastructure](./infrastructure.md#infrastructure-ownership).

### `IStackNode` {#istacknode}

```typescript
interface IStackNode {
  host:   string;
  port?:  number;                                  // daemon port; default 9700
  role:   'app' | 'database' | 'cache' | 'gateway' | 'worker' | 'master';
  apps?:  string[];                                // default 'all'
  ssh?:   { user?; privateKey?; port? };
  label?: string;
}
```

Chaque nœud distant exécute son propre démon omnitron (généralement en tant que
**slave**). Le démon maître coordonne la réplication d'état via le service
`OmnitronSync`.

### `IStackSettings` {#istacksettings}

```typescript
interface IStackSettings {
  redisDbOffset?:    number;   // stack gets non-overlapping Redis DB range
  containerPrefix?: string;    // default `${project}-${stack}`
  env?:             Record<string, string>;
  logLevel?:        'fatal'|'error'|'warn'|'info'|'debug'|'trace';
  portOffsets?:     { postgres?, redis?, minio? };
}
```

Les décalages de port vous permettent d'exécuter les piles `dev` et `staging`
côte à côte sur le même hôte :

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

| Stratégie       | Comportement                                                                                       |
| --------------- | -------------------------------------------------------------------------------------------------- |
| `one_for_one`   | Redémarrer uniquement l'application plantée ; les autres continuent                                |
| `one_for_all`   | Redémarrer toutes les applications lorsqu'une plante (redémarrage atomique de la pile)             |
| `rest_for_one`  | Redémarrer l'application plantée + chaque application démarrée après elle (correction en cascade) |

Valeurs par défaut : `one_for_one` / `5` redémarrages / fenêtre de `60 000` ms /
backoff exponentiel `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
}
```

| Champ                     | Effet                                                                                     |
| ------------------------- | ----------------------------------------------------------------------------------------- |
| `healthCheck.interval`    | Fréquence d'exécution des sondes (15 s par défaut)                                        |
| `healthCheck.timeout`     | Délai maximal par sonde (5 s par défaut)                                                  |
| `metrics.interval`        | Cadence d'échantillonnage (5 s par défaut)                                                |
| `metrics.historyMaxAge`   | Durée de conservation de l'historique persistant (`7d` par défaut) ; Titan valide la durée |
| `metrics.retention`       | Ancien paramètre numérique ; ne contrôle pas le stockage persistant                       |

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
`databaseRetentionDays` borne la **table** — un espace de stockage différent avec
un mode de défaillance différent, et avant son existence, la table n'avait aucune
limite : l'hôte de développement a atteint 13 Go de `logs`. Deux semaines représentent
une durée suffisamment longue pour enquêter sur un incident du week-end et suffisamment
courte pour que la table cesse d'être l'élément le plus volumineux sur le disque.

La rétention supprime des lignes ; elle ne réduit pas la taille du fichier. Postgres
conserve les pages libérées à l'intérieur de la table et les réutilise, de sorte
qu'une table ayant été volumineuse reste volumineuse sur le disque — `doctor` le
signale séparément sous le nom `db.bloated` et vous indique de récupérer cet espace
avec `VACUUM FULL` ou `pg_repack`. Une table `logs` bien plus grande que son nombre
de lignes actives signifie que la rétention fonctionne et que l'espace n'est tout
simplement pas restitué.

Le démon **désactive** la rétention lorsque la clé est absente de la configuration
qu'il reçoit — un choix par défaut erroné à l'intérieur du collecteur supprimerait
un historique que personne n'a demandé à effacer. Les configurations chargées de
manière standard incluent la valeur par défaut ci-dessus ; une configuration assemblée
à la main ne l'inclut pas.

Les surcharges par application résident dans `IAppDefinition.observability.logging`
(voir `defineSystem` ci-dessous).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Lorsqu'elle est configurée, Omnitron provisionne un conteneur de passerelle
OpenResty/Lua par pile — proxy inverse, mode maintenance (piloté depuis Redis),
limitation de débit, futur captcha PoW.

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

| Champ            | Type                                                                                                                                | Requis   |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- | :------: |
| `name`           | `string`                                                                                                                            |    ✓     |
| `version`        | `string`                                                                                                                            |    ✓     |
| `processes`      | `IProcessEntry[]` — doit en contenir ≥ 1                                                                                            |    ✓     |
| `requires`       | `IAppRequirements` *(obsolète ; utilisez `omnitronConfig.infrastructure` dans `config/default.json`)*                             |          |
| `auth`           | Gestionnaire d'authentification / configuration JWT au niveau de l'application                                                      |          |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |          |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                       |          |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |          |
| `omnitronConfig` | `OmnitronAppConfig` — infrastructure déclarative (base de données, redis, s3, services personnalisés)                              |          |
| `env`            | `Record<string, string>`                                                                                                            |          |
| `cwd`            | `string`                                                                                                                            |          |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |          |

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
  auth?:           IAppDefinition['auth'] | false;
  health?:         { enabled?, interval?, timeout?, retries? };
  startupTimeout?: number;     // default 30_000
  scaling?:        { strategy?, maxInstances?, targetCPU?, targetMemory?, queueThreshold?, cooldownPeriod? };
  restartPolicy?:  IRestartPolicy;
  env?:            Record<string, string>;
  customRoutes?:   Array<{ method, pattern, handler }>;
  hooks?:          /* same shape as IAppDefinition.hooks */;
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
  l'application. Les pools utilisent une répartition avec équilibrage de charge ;
  les singletons suivent leur processus enfant courant.
- `access: [...]` — liste des noms de services Netron dont ce processus a
  besoin. Bootstrap injecte les proxys dans la DI sous
  `createToken('topology:{ServiceName}')`.

Les noms de services sont résolus au sein d'un même lancement d'application. Des
noms identiques dans un autre projet ou une autre pile sont indépendants ; des
fournisseurs en double au sein d'une même application font échouer le démarrage.
Voir [isolation des services d'application](./topology.md#application-service-isolation).

`access` déclare des proxys frères injectés. Les processus d'une même application
partagent son espace de noms de services privé. Cela ne crée ni isolation au niveau
du système d'exploitation ni autorisation par méthode entre ces processus frères.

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

Définissez `transports.http.port` ou `.websocket.port` pour exposer Netron
sur ces protocoles depuis ce processus spécifique.

#### Mise à l'échelle (mode pool, `instances > 1`) {#scaling-pool-mode-instances--1}

```typescript
scaling: {
  strategy:        'auto' | 'fixed',
  maxInstances:    10,
  targetCPU:       70,         // % per instance
  targetMemory:    80,         // % heap
  queueThreshold:  100,        // pending RPC calls before scale-up
  cooldownPeriod:  60_000,
}
```

La stratégie `auto` utilise l'autoscaler `titan-pm` — l'orchestrateur ajoute ou
retire des workers en fonction des cibles. `fixed` maintient le nombre déclaré
d'`instances` quelle que soit la charge.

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

`auth: false` la désactive explicitement ; son omission hérite de
l'authentification de l'application.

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

| Champ             | Type                                                          |
| ----------------- | ------------------------------------------------------------- |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }`     |
| `redis`           | `boolean \| { prefix?, dedicated? }`                          |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, quotes? }`                     |
| `infrastructure`  | `Record<string, IServiceRequirement>` — conteneurs personnalisés |

`services` active des capacités partagées que le démon câble pour vous plutôt
qu'une infrastructure qu'il provisionne :

| Indicateur | Ce qu'il câble |
| ---------- | -------------- |
| `discovery` | Enregistre l'application auprès de la découverte de services |
| `notifications` | Connecte l'application à la base de données Redis des notifications |
| `quotes` | Injecte `quotesRedis` — hôte, port, mot de passe et **l'index de base de données Redis propre à l'application quotes** — afin que cette application puisse lire les données de prix à la source au lieu d'interroger quotes via RPC |

`quotes` mérite d'être connu : il est conçu pour fonctionner entre applications,
l'index de base de données est alloué par le démon plutôt que saisi par vos soins,
et rien d'autre ne donne à une application une connexion vers le Redis d'une autre
application.

Omnitron lit ces paramètres, provisionne l'infrastructure manquante et injecte
les variables d'environnement résolues (`DATABASE_URL`, `REDIS_URL`, `SEARCH_URL`)
dans l'application au démarrage. L'application ne code jamais en dur les adresses
d'infrastructure.

→ Référence complète : [Infrastructure](./infrastructure.md).

### Hooks de cycle de vie {#lifecycle-hooks}

Les `hooks` au niveau de l'application et au niveau du processus partagent la même structure :

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any) => Promise<void>;
  beforeStart?:  (app: any) => Promise<void>;
  afterStart?:   (app: any) => Promise<void>;
  beforeStop?:   (app: any) => Promise<void>;
  afterStop?:    () => Promise<void>;
  onHealthCheck?: (app: any) => Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks?: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; message?: string }>;
  }>;
}
```

Les hooks au niveau du processus surchargent ceux au niveau de l'application. Utilisez
`beforeStart` pour les vérifications d'intégrité du schéma, `afterStart` pour le
préchargement du cache et `onHealthCheck` pour exposer des vérifications personnalisées
à la sonde de santé. Retournez des `checks` nommés avec des valeurs `message`
exploitables : les champs arbitraires tels que `details` ne font pas partie du contrat
de santé du processus. Le démon préserve les noms et les messages des vérifications pour
le CLI comme pour la Console. Voir [préparation du domaine](./diagnostics.md#domain-readiness).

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

Les routes personnalisées côtoient les services exposés par Netron sur le même
transport HTTP.

## Configuration du démon — `IDaemonConfig` (hors configuration projet) {#daemon-config--idaemonconfig-not-project-config}

La propre configuration du démon — chemins, ports, rôle, cluster, secrets,
moniteur de santé — ne figure **pas** dans `omnitron.config.ts`. Les valeurs par défaut
sont intégrées (voir [Démon / valeurs par défaut de configuration](./daemon.md#daemon-configuration)).
Enregistrez la politique d'instance prise en charge dans `~/.omnitron/config.json` (ou dans le répertoire
`OMNITRON_HOME` sélectionné). Les options CLI et les variables d'environnement ne remplacent que les paramètres
qu'elles exposent explicitement. Il s'agit de paramètres de démarrage, et non de mutations à chaud.

```typescript
interface IDaemonConfig {
  socketPath:  string;     // ~/.omnitron/daemon.sock
  port:        number;     // TCP, default 9700
  host:        string;     // bind address; default 127.0.0.1
  httpPort:    number;     // default 9800
  pidFile:     string;     // ~/.omnitron/daemon.pid
  stateFile:   string;     // ~/.omnitron/state.json
  logDir:      string;     // ~/.omnitron/logs
  role:        'master' | 'slave';
  master?:     { host: string; port: number };
  sync?:       ISyncConfig;
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
}
```

### Politique de sauvegarde de base de données {#database-backup-policy}

Fusionnez ce champ dans le fichier `config.json` existant du démon, en conservant ses autres
paramètres ainsi que les permissions privées du fichier :

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

La valeur est un entier positif en millisecondes, au maximum `86400000` (24 heures).
Son omission sélectionne 30 minutes. Le même budget couvre chaque export ou restauration
PostgreSQL locale ou Docker, y compris les flux, la compression et la publication durable
du fichier. Des valeurs invalides refusent le démarrage avant que le RPC et les planifications de sauvegarde
ne deviennent disponibles. Les transferts d'objets S3 et les archives Tor n'utilisent pas ce paramètre.

Chargez une politique modifiée via un redémarrage planifié ou un
[remplacement de backend](./backend-handoff.md) validé. Consultez la valeur effective de
`databaseTimeoutMs` et la dernière passe planifiée avec
`omnitron backup schedules --json`. L'échéance inclut le temps passé à écrire une
archive en cours de croissance. À expiration, le diagnostic signale la phase et le nombre d'octets d'archive
traités. Pour un export gzip, ce compteur correspond aux octets compressés. PostgreSQL signale
séparément la progression du transfert non compressé. Vérifiez que le stockage dispose de suffisamment d'espace pour
l'archive complète lorsque vous augmentez ce budget. Le SQL appliqué avant l'expiration d'une restauration
peut rester dans la base de données. Voir [sauvegarde et restauration](./cli.md#backups).

#### Exclure des bases de données locales des exports planifiés {#scheduled-database-exclusions}

La version source 0.4.13 ajoute `backups.scheduledDatabaseExclusions` au fichier
`config.json` du démon. Définissez-le comme une liste de cibles exactes
`project/stack/database`. Une entrée nommant `project/stack` couvre chaque
base de données PostgreSQL de cette pile sur cet hôte. Par exemple, un développeur peut
exclure un cache reproductible et un environnement temporaire tandis que la planification horaire
existante continue de protéger les autres bases de données.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Une liste omise ou vide inclut chaque base de données éligible. Le démon applique
la politique au démarrage aux passes planifiées `all`, `full` et mono-base.
Les sauvegardes du plan de contrôle, de l'état du démon et des autres ressources conservent leur périmètre normal.
Après un redémarrage validé ou un remplacement de backend, `omnitron backup schedules --json`
affiche les exclusions chargées, les bases de données accessibles qu'elles couvrent et les exclusions
enregistrées par chaque passe. La sauvegarde et la restauration manuelles utilisent toujours l'origine enregistrée de la base de données.
La rotation planifiée conserve les archives appartenant à une base de données exclue. Elle
préserve également les archives plus anciennes lorsque leur origine enregistrée pourrait correspondre à une exclusion.
Les autres bases de données conservent leur rotation normale.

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
}
```

### `AggregatedMetricsDto`, `AggregatedHealthDto`, `LogEntryDto`, `AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

Définis dans `src/config/types.ts` — reportez-vous à ce fichier pour les structures exactes des
champs. La CLI et l'application web les consomment directement via le
`DaemonClient` typé.

## Validation {#validation}

`defineSystem()` valide de manière synchrone lors du chargement du module :

| Vérification                                  | Lève l'erreur                                   |
| --------------------------------------------- | ----------------------------------------------- |
| `name` manquant ou non-chaîne                 | `DefineSystemError`                             |
| `processes` vide                              | `DefineSystemError('At least one process must be defined')` |
| Processus sans `name`                         | `DefineSystemError('Every process must have a name')` |
| Processus sans `module`                       | `DefineSystemError('Process X must have a module path')` |
| Nom de processus en double                    | `DefineSystemError('Duplicate process name X')` |
| Port HTTP non entier entre 1 et 65535         | `DefineSystemError('Process X has invalid HTTP port N')` |
| Port WebSocket non entier entre 1 et 65535    | `DefineSystemError('Process X has invalid WebSocket port N')` |

Les configurations invalides échouent lors de `import('bootstrap.js')` — le démon
remonte l'erreur et marque l'application comme `errored`.

## Comportement du chargeur {#loader-behaviour}

`loader.ts` détecte automatiquement `omnitron.config.ts` en remontant depuis le CWD
lors de l'exécution de la CLI. Ordre de résolution :

1. Option explicite `--config <path>` sur `omnitron up`.
2. `omnitron.config.ts` dans le CWD.
3. `omnitron.config.ts` en remontant les répertoires parents jusqu'à la racine du système de fichiers.

`cwd` sur `IEcosystemAppEntry` est automatiquement défini sur le répertoire de
la configuration qui a déclaré l'application — les chemins relatifs à l'intérieur de l'entrée
d'application sont résolus par rapport à la racine du projet, et non par rapport au répertoire
de travail du démon. Une surcharge manuelle est rarement nécessaire.

## Arborescence recommandée {#recommended-layout}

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

## Anti-patrons {#anti-patterns}

- **Mettre des secrets dans `omnitron.config.ts`.** Ce fichier est
  versionné. Utilisez `omnitron secret set` et lisez-les via `process.env`
  dans l'application.
- **Mélanger `bootstrap` et `script` sur la même application.** Choisissez l'un ou l'autre :
  `bootstrap` pour le nouveau code, `script` uniquement pour les applications classiques
  héritées.
- **Coder en dur les numéros de port entre les piles.** Utilisez `portOffsets` afin que
  dev / staging puissent coexister sur un même hôte.
- **`instances > 1` sans `topology.expose`.** Les workers du pool
  sont invisibles pour leurs pairs sans `expose`. Ajoutez-le ou
  supprimez le pool.
- **`critical: true` partout.** Dans ce cas, n'importe quel plantage fait tomber le
  démon. Réservez `critical` à l'unique application dont l'absence
  invalide réellement le déploiement.
- **Modifier manuellement `config/default.json` pour ajouter une infrastructure**
  au lieu d'utiliser `OmnitronAppConfig`. Le schéma est
  validé — l'approche déclarative est la bonne voie.

## Politique SSH interactive {#interactive-ssh-policy}

`daemon.terminal` accepte `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` et `disconnectTimeoutMs`. Voir le [tableau et exemple de politique SSH](./terminal.md#session-lifetime-and-limits). Il s'agit d'une politique de démarrage appliquée par le démon, indépendante des paramètres du navigateur.


## Exports d'espace de travail de fichiers {#file-workspace-exports}

`files` dans `~/.omnitron/config.json` configure l'accès aux fichiers par les administrateurs sur chaque nœud ; il ne s'agit pas d'un paramètre d'écosystème de projet. Son omission expose le système de fichiers `/` dans les limites des permissions OS du démon. Définissez `enabled: false` ou `roots: []` pour désactiver les exports. Un tableau `roots` explicite remplace la valeur par défaut par des entrées `{ id, label, path, readOnly? }`. Voir [Espace de travail de fichiers](./files.md#configure-access-per-node) pour des exemples et limites de configuration.

## Voir aussi {#see-also}

- [Architecture](./architecture.md) — ce que pilotent ces configurations
- [Démon](./daemon.md) — configuration propre et cycle de vie
- [Orchestrateur](./orchestrator.md) — ce que devient `defineSystem`
  au lancement
- [Infrastructure](./infrastructure.md) — exploration détaillée d'`OmnitronAppConfig`
- [CLI](./cli.md) — commandes qui lisent cette configuration
