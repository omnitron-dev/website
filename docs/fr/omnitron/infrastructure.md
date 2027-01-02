---
sidebar_position: 8
id: "fr/omnitron/infrastructure"
slug: "/fr/docs/omnitron/infrastructure"
title: "L'infrastructure"
description: "Provisionnement déclaratif de conteneurs Postgres / Redis / S3 / personnalisés."
locale: "fr"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "c25c763c21affd96"
---

# L'infrastructure {#infrastructure}

Omnitron traite l'infrastructure comme des **dépendances déclaratives de
vos applications**. Une application déclare ce dont elle a besoin (une base de données Postgres,
une instance Redis, un démon blockchain personnalisé, tout autre service). La
pile propriétaire provisionne les services manquants, résout les paramètres de connexion et
les injecte au démarrage de l'application. Une allocation de nœud ou une pile gérée en externe utilise
des paramètres de connexion explicites sans provisionner une autre copie de ces services.

Utilisez l'[espace de travail de topologie](./topology.md) pour inspecter les placements et les liaisons.
La réparation inter-nœuds, le placement tenant compte des ressources et la récupération des données suivent la
[conception du plan de contrôle](./resilient-control-plane.md) ; le provisionnement d'un conteneur seul
n'implémente pas ces garanties.

Vérifié par rapport à `apps/omnitron/src/infrastructure/` :

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — service orchestrateur
- `service-resolver.ts` — choisit le fournisseur approprié par pile
- `container-runtime.ts` — fournisseur Docker
- `stack-infra-manager.ts` — cycle de vie par pile
- `server-registry.ts` — registre des connexions bare-metal
- `config-normalizer.ts` — validation de schéma
- `host-ingress.service.ts` — cycle de vie de l'ingress hôte partagé
- `host-ingress-config.ts` — configuration de la passerelle hôte
- `infrastructure-gate.ts` — barrière de disponibilité (bloque le démarrage de l'application tant que les dépendances ne sont pas saines)
- `phantom-endpoint-janitor.ts` — nettoyage des résolutions obsolètes
- `presets/` — préréglages intégrés (postgres, redis, minio, openresty, tor)
- `runtime/` — contrats d'exécution des fournisseurs
- `types.ts` — types publics
:::

## Deux couches de déclaration {#two-layers-of-declaration}

| Couche | Ce que vous déclarez | Emplacement |
| ----- | -------------------- | ----------- |
| **Écosystème** | Quels services existent pour l'ensemble du projet | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Application** | Ce dont cette application spécifique a besoin | `config/default.json` → `omnitron: { ... }` |

La couche écosystème indique « nous exécutons Postgres sur le port 5432 avec ces
bases de données » ; la couche application indique « j'ai besoin d'accéder à la base de données `main`
avec ces variables d'environnement ». Le résolveur relie les deux
ensemble.

## Propriété de l'infrastructure {#infrastructure-ownership}

La découverte des dépendances détermine ce dont une application a besoin. Elle n'accorde pas à chaque
nœud la permission de provisionner cette dépendance ni d'exécuter ses migrations. Le champ
`infrastructureOwnership` d'une pile déclare cette responsabilité :

| Mode | Responsabilité |
| --- | --- |
| `stack` (par défaut) | La pile fusionne les besoins découverts avec les déclarations d'infrastructure, provisionne les services et assume la responsabilité de leurs migrations |
| `controller` | Une allocation de nœud locale générée démarre les applications à l'aide des paramètres de connexion fournis par le contrôleur ; son champ `managedOrigin` identifie le projet/la pile source |
| `external` | La pile démarre les applications sur des services existants explicitement configurés ; un opérateur externe assume la responsabilité du provisionnement et des migrations |

Les allocations générées incluent les deux champs ensemble :

```typescript
stacks: {
  deployed: {
    type: 'local',
    apps: ['api'],
    infrastructureOwnership: 'controller',
    managedOrigin: { project: 'sample', stack: 'test' },
  },
}
```

Le contrôleur reste responsable de l'infrastructure de la pile source. Le redémarrage de
son allocation de nœud ne doit pas réinterpréter les besoins de l'application comme de nouveaux
conteneurs `sample/deployed`, substituer des points de terminaison de base de données/Redis par défaut ni réexécuter
les migrations. L'allocation générée conserve la configuration résolue de l'application
ainsi que sa liaison source explicite. Cela régit les étapes de provisionnement et de migration
d'Omnitron ; les hooks de démarrage appartenant à l'application suivent toujours la propre
configuration de l'application et doivent respecter la même politique de propriété.

Les modes sans propriété s'appliquent uniquement aux allocations d'applications locales, et non à la pile
distante/de cluster du contrôleur. Ils rejettent les déclarations d'infrastructure au niveau de la pile ainsi que
`serviceOverrides`, et ignorent les valeurs par défaut de l'écosystème appartenant à d'autres piles ;
fournissez les connexions des applications explicitement. Une pile propriétaire
peut toujours utiliser des surcharges externes par service lorsque seules certaines dépendances
sont externes. Les diagnostics de propriété distinguent ces cas d'un démon
Docker indisponible. La disponibilité externe reste **inconnue** tant que l'accessibilité du point de terminaison,
les identifiants et le schéma n'ont pas été vérifiés par des contrôles appropriés ; ignorer le provisionnement
ne prouve pas qu'une base de données est prête.

Une actualisation de la propriété peut libérer des moniteurs en processus obsolètes lorsqu'une pile devient
non-propriétaire. Elle n'arrête ni ne supprime de conteneurs, ne modifie pas de volumes et n'exécute pas de migrations.
Une allocation héritée avec `managedOrigin` mais sans mode de propriété explicite échoue
de manière sécurisée (fail closed) tant qu'elle n'est pas migrée. Une ancienne configuration générée non liée ne peut pas être identifiée
à partir de son nom ; elle nécessite une liaison source auditée et un runtime compatible. Le nouveau
générateur ne corrige pas rétroactivement les nœuds en cours d'exécution.

Un arrêt de maintenance avec `--keep-infrastructure` conserve également une politique de
préservation durable. Le démarrage avec préservation examiné revérifie les ressources natives
existantes sans provisionner ni réexécuter la configuration et les migrations. Les démarrages simples
et le démarrage automatique ne peuvent pas contourner cette politique. Suivez la [revue du démarrage avec préservation](./cli.md#restart-with-preserved-infrastructure)
lors de la reprise de la version conservée ; ne choisissez une réconciliation examinée séparément
que lorsque ces changements sont souhaités.

## La disponibilité inclut la configuration requise des services {#readiness-includes-required-service-setup}

Un conteneur en cours d'exécution, une sonde de santé native réussie et une configuration de service terminée
sont des faits distincts. Omnitron conserve ces trois éléments. Un préréglage avec `postProvision` doit
se terminer avec succès avant que l'infrastructure ne devienne prête. La création de la base de données PostgreSQL
et des extensions requises, ainsi que la création du bucket MinIO avec accès anonyme
désactivé, constituent une configuration requise. Un succès partiel ne permet pas à la pile de se déclarer
prête ; le diagnostic identifie la déclaration en échec.

Utilisez `omnitron infra status --stack <project>/<stack>` ou `omnitron stack status <project> <stack>`
pour consulter l'état et la raison de la configuration. Console affiche les mêmes éléments
dans Conteneurs et dans l'infrastructure de la pile. La colonne de santé Docker reste le résultat de la sonde
native ; elle peut afficher `healthy` à côté d'une configuration en échec. `pending` signifie que la configuration n'est
pas terminée, `ready` confirme son achèvement pour la génération de conteneur observée,
et `failed` en précise la raison. Une observation de configuration absente est **non vérifiée** ;
un ancien démon ou une liste purement native ne peut pas prouver que la configuration a réussi. Lorsque le
démon local est indisponible, la commande `infra status` sans portée étiquette les données purement natives.

Sans `--stack`, l'inventaire couvre cette machine. Avec `--stack example/dev`,
le contrôleur résout le projet public et la pile, puis sélectionne les conteneurs locaux
selon leurs étiquettes de propriété enregistrées. Pour une pile distante ou de cluster, la réponse
provient de ses nœuds. Un nœud qui signale zéro service est identifié séparément
d'un nœud qui n'a pas transmis son inventaire. Une couverture par nœud incomplète retourne
un code de sortie non nul et conserve les lignes des nœuds ayant répondu. Si le contrôleur
ne parvient pas à résoudre la pile demandée, la commande signale l'échec.

Une configuration en échec est réessayée avec un délai exponentiel borné tant que la santé native le permet. Cela
ne redémarre pas un conteneur autrement sain. Une nouvelle identité de conteneur, une heure de redémarrage
ou une modification des déclarations de configuration invalide la confirmation précédente. Le transfert du backend
préserve les observations ; l'interrogation native ne peut pas effacer une configuration en échec. Un
ancien backend n'applique pas ces nouveaux diagnostics de configuration après un retour arrière (rollback).

Les hooks de préréglages personnalisés doivent être idempotents et lever une exception en cas d'échec d'une étape requise.
Les extensions PostgreSQL doivent exister dans l'image sélectionnée. Les nouvelles tentatives de configuration MinIO rétablissent
`anonymous=none` même pour un bucket créé par une configuration plus ancienne. Les erreurs de configuration
utilisent les diagnostics Titan et masquent les identifiants de service connus avant de tronquer le texte.
Un résultat de disponibilité de l'infrastructure n'atteste pas des migrations de schéma applicatives,
des services externes ni de la santé de bout en bout de l'application ; ceux-ci disposent de vérifications distinctes.

La vérification native de non-régression `node test/runtime/preset-readiness.mjs dist` (depuis
`apps/omnitron` après compilation) nécessite les images de préréglages PostgreSQL et MinIO en cache.
Elle crée uniquement des conteneurs privés sans réseau ni ports publiés, avec un CPU/une mémoire
limités et des données en mémoire, puis supprime ces conteneurs exacts ensuite.

## Couche écosystème — `InfrastructureConfig` {#ecosystem-layer--infrastructureconfig}

```typescript
// omnitron.config.ts
export default defineEcosystem({
  // ...
  infrastructure: {
    services: {
      db:      { preset: 'postgres', config: { databases: { main: {}, ledger: {} } } },
      cache:   { preset: 'redis' },
      storage: { preset: 'minio', config: { buckets: ['uploads'] } },
      gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    },
  },
});
```

Deux formats pris en charge par entrée :

- **Abrégé de préréglage** — `{ preset: 'postgres', config?: {...} }`. Le
  registre des préréglages le développe en un `IServiceRequirement` complet.
- **Exigence complète** — objet `IServiceRequirement` direct pour
  les services personnalisés.

### Préréglages intégrés {#built-in-presets}

| Préréglage | Type | Ports par défaut | Notes |
| ------ | ---- | ------------- | ----- |
| `postgres` | base de données | `5432` | Extensions, bases de données et version configurables |
| `redis` | cache | `6379` | Politique maxmemory configurable |
| `minio` | stockage | `9000` (API), `9001` (console) | Buckets, quota, public/privé |
| `openresty` | passerelle | `8080` | Monte `configDir`, Lua rechargeable à chaud |
| `tor` | démon | configurable | Prise en charge des services cachés |

Les préréglages sont versionnés : la mise à jour de la version d'omnitron peut modifier
les valeurs par défaut des préréglages, mais chaque projet épingle sa propre configuration d'écosystème.

### Ancien format {#legacy-shape}

```typescript
infrastructure: {
  postgres:   { ... },
  redis:      { ... },
  minio:      { ... },
  gateway:    { ... },
  tor:        { ... },
  containers: { my-service: { ... } },
}
```

Fonctionne toujours pour la rétrocompatibilité, mais la table de correspondance unifiée
`services: { ... }` constitue désormais la forme canonique.

## Couche application — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

Dans le fichier `config/default.json` de chaque application :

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

Le résolveur fusionne ceci avec la déclaration au niveau de l'écosystème
et produit l'injection de variables d'environnement par application.

### Booléens abrégés {#shorthand-booleans}

| Déclaration | Effet |
| ----------- | ------ |
| `"database": true` | Crée automatiquement une base de données pour cette application dans le Postgres partagé ; injecte `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Indication de dialecte (l'architecture des préréglages prend en charge des alternatives ; seul `postgres` est fourni intégré aujourd'hui) |
| `"redis": true` | Attribue automatiquement un index de base de données Redis dans le conteneur Redis partagé ; injecte `REDIS_URL` |
| `"s3": true` | Bucket par défaut sur le MinIO partagé (construit à partir du Dockerfile MinIO fourni, sauf si épinglé via `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket nommé avec quota |

`database.dedicated` et `redis.dedicated` existent sur l'interface TypeScript pour une compatibilité future mais ne sont **pas lus** par le résolveur — chaque application d'une pile partage un seul conteneur PostgreSQL (bases de données distinctes) et un seul conteneur Redis (index de base de données distincts). Utilisez une pile distincte ou un hôte `serviceOverrides.external` explicite lorsqu'une application nécessite un serveur isolé.

### Infrastructure personnalisée {#custom-infrastructure}

Pour les applications nécessitant une infrastructure au-delà des préréglages, déclarez un
`IServiceRequirement` complet sous `infrastructure: { <name>: {...} }`.

## `IServiceRequirement` — le format universel {#iservicerequirement--the-universal-shape}

```typescript
interface IServiceRequirement {
  description?: string;
  type?: 'database' | 'cache' | 'daemon' | 'gateway' | 'storage' | 'sidecar' | 'tool';

  // Named ports this service exposes
  ports: Record<string, number>;

  // Env vars to inject INTO THE APP (not the service container)
  env: Record<string, string>;

  // Optional health check definition
  healthCheck?: IServiceHealthCheck;

  // Other services this service depends on
  dependsOn?: string[];

  // Secrets injected via ${secret:name} templates
  secrets?: Record<string, string | SecretRef>;

  // Docker provisioning (dev/test)
  docker?: IDockerServiceConfig;

  // Bare-metal provisioning (prod)
  bareMetal?: IBareMetalServiceConfig;

  version?:        string;
  networkMode?:    string;       // 'regtest' | 'testnet' | 'mainnet' | custom
  critical?:       boolean;      // default true; app blocks on this
  startupTimeout?: number;       // default 120 000
}
```

### Modèles de variables d'environnement {#env-variable-templating}

Les valeurs `env` prennent en charge trois variables de substitution :

| Modèle | Résolu en |
| -------- | ----------- |
| `${host}` | Nom d'hôte / IP résolu par le provisionneur |
| `${port:<name>}` | Port résolu pour le port nommé |
| `${secret:<name>}` | Valeur du secret déchiffrée à l'exécution |

Exemple :

```json
{
  "infrastructure": {
    "search": {
      "type": "daemon",
      "ports": { "http": 9200 },
      "env": {
        "SEARCH_URL":      "http://${host}:${port:http}",
        "SEARCH_API_KEY":  "${secret:searchApiKey}"
      },
      "docker": { "image": "elasticsearch:8.11.0" }
    }
  }
}
```

L'application reçoit littéralement `SEARCH_URL=http://localhost:9200` et
`SEARCH_API_KEY=<decrypted value>` au démarrage.

### Modes réseau {#network-modes}

`networkMode` permet à une seule déclaration de provisionner différemment selon
l'environnement :

```json
{
  "ledger-daemon": {
    "type": "daemon",
    "ports": { "rpc": 18443 },
    "env":   { "LEDGER_URL": "http://${host}:${port:rpc}" },
    "docker": {
      "variants": {
        "regtest": { "image": "ledger:latest", "command": ["--regtest"] },
        "testnet": { "image": "ledger:latest", "command": ["--testnet"] },
        "mainnet": { "image": "ledger:latest", "command": ["--mainnet"] }
      }
    }
  }
}
```

Définissez `networkMode` au niveau de la pile ou via une variable d'environnement ; le
résolveur sélectionne la variante correspondante. Lorsqu'une surcharge de pile bascule
`networkMode` sur un service qui déclare déjà un `networkMode` par défaut, une
variante déclarée pour le provisionneur actif (`docker` ou `bareMetal`) est
requise, et chaque champ de commande ou de modèle présent sur le bloc de base
(`command`/`entrypoint` pour Docker ; `unitTemplate`/`configTemplate`/`installCommand`
pour le bare-metal) doit être explicitement fourni par la variante ou la surcharge plutôt
que d'hériter silencieusement de la commande du réseau d'origine.

## Flux de provisionnement {#provisioning-flow}

```mermaid
sequenceDiagram
  participant A as App declaration
  participant E as Ecosystem config
  participant R as Resolver
  participant CR as Container runtime
  participant SR as Server registry
  participant G as Infrastructure gate
  participant App as App process

  A->>R: merge app + ecosystem declarations
  E->>R: stack-level overrides
  R->>R: pick provider per service (docker vs bare-metal)
  alt provider = docker
    R->>CR: provision container
    CR->>CR: pull image, create network, start container
    CR-->>R: ContainerState
  else provider = bare-metal
    R->>SR: connect to declared server
    SR-->>R: connection info
  end
  R->>R: build env map (resolve ${host} / ${port:name} / ${secret:name})
  R->>G: signal service ready
  G->>App: release start gate
  App->>App: receives env, connects to infrastructure
```

La **barrière d'infrastructure** (`infrastructure-gate.ts`) bloque le démarrage de
l'application jusqu'à ce que chaque service `critical: true` soit sain. Les services
non critiques sont gérés au mieux (best-effort).

## Surcharges au niveau de la stack {#stack-level-overrides}

```typescript
stacks: {
  dev: {
    type: 'local',
    serviceOverrides: {
      // All apps using 'search' connect to a dev cluster:
      search: { external: { host: '10.0.1.5', ports: { http: 9200 } } },
    },
  },
  prod: {
    type: 'cluster',
    serviceOverrides: {
      // Use specific image in prod:
      search: { docker: { image: 'elasticsearch:8.11.0-secured' } },
    },
  },
}
```

Structure de `IServiceOverride` :

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — désactive le provisionnement et pointe vers un serveur existant.
- `docker: { ... }` — surcharge la configuration Docker.
- `bareMetal: { ... }` — surcharge la configuration bare-metal.
- `startupTimeout?: number` — surcharge le délai maximal de disponibilité au démarrage (ms).
- `critical?: true` — promeut un service optionnel au rang de service requis pour cette stack ; une surcharge au niveau d'une application (`app/service`) ne peut pas assouplir un `critical: true` partagé.
- `internalProbeAuth?: 'basic' | 'digest'` — impose des [sondes de santé JSON-RPC bornées](#bounded-jsonrpc-probes) avec un volume `probe-netrc` dédié en lecture seule monté sur `/run/probe/health.netrc` (`boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'`, sans `jsonrpc.auth` en ligne). Les surcharges au niveau d'une application ne peuvent pas modifier un `internalProbeAuth` partagé.
- `disabled: true` — ignore entièrement ce service pour cette stack.

Les surcharges peuvent également être limitées à une application à l'aide de clés `<appName>/<serviceName>` :

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Fournisseur Docker {#docker-provider}

Docker est le fournisseur par défaut pour les stacks `dev` / `test`. Le fournisseur :

1. Récupère l'image (si elle n'est pas présente localement).
2. Crée le réseau du conteneur s'il est manquant.
3. Démarre le conteneur avec les ports, volumes et variables d'environnement déclarés.
4. Interroge le healthcheck Docker jusqu'à ce que le conteneur soit sain (ou jusqu'à `startupTimeout`).
5. Remonte `ContainerState` au résolveur.

Le cycle de vie des conteneurs est réconcilié — le fournisseur vérifie périodiquement que les services déclarés correspondent aux conteneurs en cours d'exécution. Les conteneurs qui ont dérivé sont redémarrés ; les conteneurs orphelins sont supprimés.

### `IDockerServiceConfig` {#idockerserviceconfig}

```typescript
interface IDockerNetworkConfig {
  name:      string;
  driver?:   string;
  subnet?:   string;
  gateway?:  string;
  internal?: true;     // stack-local isolated rootless bridge `omni-internal-<sha256>`
}

interface IDockerServiceConfig {
  image?:        string;                              // required unless `build` given
  build?:        { context: string; dockerfile?: string; args?: Record<string,string>; tag?: string };
  portMappings?: Record<string, number>;              // host-port overrides, keyed by port name
  publishPorts?: readonly string[];                   // explicit distinct named ports published on loopback (for internal networks)
  bindHost?:     string;                              // default '127.0.0.1'
  environment?:  Record<string, string>;              // env for the SERVICE container
  volumes?:      Record<string, string | IVolumeMount>; // name → mount path | full spec
  command?:      string[];
  entrypoint?:   string[];
  user?:         string;
  healthCheck?:  ContainerHealthCheck;
  resources?:    ResourceLimits;
  restart?:      string;                              // default 'unless-stopped' ('no' required/default for internal groups)
  shmSize?:      string;
  network?:      string | IDockerNetworkConfig;
  extraHosts?:   string[];                            // e.g. 'host.docker.internal:host-gateway' (forbidden on internal groups)
  labels?:       Record<string, string>;
  variants?:     Record<string, Partial<IDockerServiceConfig>>;   // for networkMode
}
```

Notez que `volumes` est une **table de correspondance** (`name → path | spec`), et non un tableau, et que les variables d'environnement du conteneur utilisent `environment` (et non `env`). Il n'existe aucun champ `privileged` / `capabilities`.

#### Groupes de services internes isolés {#isolated-internal-service-groups}

Définir `docker.network: { name: '<group>', internal: true }` inscrit un service dans un bridge Docker isolé propre à la stack, nommé `omni-internal-<sha256([project, stack, group])>`, avec des labels de propriété (`omnitron.network-group`, `omnitron.network-id`). Les réseaux ordinaires et les identifiants de réseau Docker abrégés ne sont pas autorisés à rejoindre un groupe interne. Les services internes appliquent un durcissement strict :

- **Aucun redémarrage non supervisé ni élévation de privilèges :** `restart` vaut par défaut et exige `'no'` (et le redémarrage non supervisé préservé sur code de sortie 255 est désactivé), `critical` ne peut pas valoir `false`, `extraHosts`, les montages `docker.sock`, les espaces de noms hôtes et les élévations de privilèges sont interdits, et les écouteurs publiés sont limités à la boucle locale (`127.0.0.1`).
- **Publication explicite des ports (`publishPorts`) :** restreint les écouteurs de boucle locale à une liste non vide de ports nommés distincts. Les modèles de variables d'environnement d'application `${port:<name>}` ne peuvent référencer que des ports publiés, les vérifications de santé des conteneurs continuent d'utiliser les ports internes des conteneurs, et les surcharges au niveau d'une application ne peuvent ni retirer ni étendre une liste `publishPorts` partagée.
- **Épinglage de volumes privés rootless :** les nouveaux volumes nommés ne sont alloués que sur un moteur Docker rootless local (`name=rootless`) à partir de répertoires `_data` vides, et enregistrent `omnitron.volume-owner`, un UUIDv4 neuf `omnitron.volume-creation`, ainsi qu'un reçu SHA-256 `omnitron.internal-volumes` transmis uniquement lors de recréations de prédécesseurs vérifiés.
- **Observation des workers :** le contrôleur propage `managedServiceGroups` aux allocations de nœuds, épingle les identités de conteneur, de processus et de point de terminaison avant le lancement, force les processus supervisés de cette application à `critical: true` et expose `RUNTIME_CONTEXT.observeInternalGroup(group)` (qui ne renvoie `workersReady: true` que lorsque tous les workers et leur release de lancement sont confirmés en ligne). Voir [Orchestrateur — observation des services internes](./orchestrator.md#internal-service-group-observation).

### Limites de ressources des conteneurs {#container-resource-limits}

`docker.resources` s'applique aux conteneurs de services et aux applications Docker via le même allocateur :

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Les tailles de mémoire utilisent les unités binaires de Docker. Une limite ou réservation de RAM positive doit être d'au moins 6 MiB ; une réservation ne peut pas dépasser une limite stricte non nulle. La réservation est une cible souple, pas un plafond strict. Une valeur de mémoire ou de CPU égale à zéro supprime cette limite ; cela ne configure pas le swap. Les valeurs de CPU doivent être finies, positives ou nulles et exactement représentables en nano-CPU. Une taille de mémoire partagée égale à zéro sélectionne la valeur par défaut de Docker. Lorsqu'il est présent, `docker.shmSize` au premier niveau surcharge `docker.resources.shmSize`.

La validation s'exécute avant la création des réseaux, des volumes ou des conteneurs. Après la création, Omnitron vérifie le `HostConfig` Docker réel, y compris les surcharges de quota CPU ; un simple label de spécification souhaitée ne suffit pas à prouver que les limites sont appliquées. Cette même observation participe à la réconciliation d'infrastructure et à l'adoption lors du transfert.

**Déploiements existants :** les versions précédentes pouvaient conserver des déclarations de ressources sans les transmettre à Docker. La réconciliation signale désormais ces conteneurs comme nécessitant une recréation, y compris pour les services avec état. Inspectez le plan, les volumes nommés, les épinglages d'images et les limites réelles avant une fenêtre de maintenance. Un transfert de backend doit rejeter une infrastructure non conforme au lieu de l'accepter silencieusement ; de nouveaux identifiants de conteneurs de remplacement sont attendus lorsqu'une recréation est requise. Les volumes nommés existants sont réutilisés, mais le remplacement du conteneur interrompt le service.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Les volumes nommés sont créés à la demande et survivent aux redémarrages de conteneurs. Les montages bind lisent les chemins de l'hôte tels quels.

## Fournisseur bare-metal {#bare-metal-provider}

Pour les stacks `prod` (ou partout où vous ne souhaitez pas utiliser Docker), déclarez des indications de provisionnement bare-metal. Elles indiquent à Omnitron comment installer, localiser et valider le service sur l'hôte cible :

```typescript
{
  type: 'database',
  ports: { tcp: 5432 },
  env: { DATABASE_URL: 'postgres://${secret:db_user}:${secret:db_pass}@${host}:${port:tcp}/main' },
  bareMetal: {
    systemdUnit:     'postgresql',
    dataDir:         '/var/lib/postgresql/data',
    validateCommand: 'pg_isready',
  },
  secrets: {
    db_user: { secret: 'db_user' },
    db_pass: { secret: 'db_pass' },
  },
}
```

Pour un hôte externe que vous ne gérez pas, privilégiez un `serviceOverride` de stack avec `external: { host, ports }` (voir ci-dessous) — cela désactive le provisionnement et se contente de raccorder la connexion.

### `IBareMetalServiceConfig` {#ibaremetalserviceconfig}

```typescript
interface IBareMetalServiceConfig {
  apt?:             { latest: string[]; repository?: string };
  binaryRelease?: {
    name:        string;
    version:     string;
    executables: string[];
    archives:    Record<string, { url: string; sha256: string; directory?: string }>;
  };
  installCommand?:  string;   // install the service executable
  systemdUnit?:     string;   // systemd service name
  configFile?:      string;   // config path on the target machine
  configTemplate?:  string;   // template (uses ${...} syntax)
  dataDir?:         string;   // data dir; omnitron ensures it exists
  user?:            string;   // user to run the service as
  bindAddress?:     string;   // bind address for remote/cluster stacks
  validateCommand?: string;   // check whether the service is installed
  variants?:        Record<string, Partial<IBareMetalServiceConfig>>; // per networkMode
}
```

Il n'y a pas de couche de découverte de services ici (pas de fournisseur `consul` / `k8s`) — la configuration bare-metal décrit l'installation et l'agencement sur disque. Les points de terminaison externes actifs sont raccordés via `serviceOverrides.external`.

### Suivi des paquets de l'hôte {#tracking-host-packages}

Déclarez les dépendances hôtes sous la variante bare-metal qui les consomme. Par exemple, un service utilisant un proxy Tor système peut suivre la version stable de la distribution hôte.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Le dépôt HTTPS optionnel sélectionne son canal binaire `<VERSION_CODENAME>/main`. Configurez-le sur le nœud avec une clé `Signed-By` dédiée. Sans dépôt, la politique APT de l'hôte sélectionne le candidat. Une dépendance systemd telle que `Requires=tor@default.service` ordonne les services mais n'impose aucune contrainte de version de paquet.

`omnitron infra inspect <project>/<stack>` lit les index locaux et signale les versions installées et candidates, les blocages de paquets et les incohérences de source. Les administrateurs peuvent consulter les mêmes éléments sous **Stacks → Diagnose → Inspect hosts** dans Console. Le provisionnement de stack actualise les listes de paquets dans un répertoire d'état APT privé non privilégié `0700` avant de résoudre les versions. L'aperçu liste toute nouvelle dépendance transitive. Le provisionnement vérifie de nouveau la sélection et refuse les suppressions, les rétrogradations, les modifications d'autres paquets installés ou tout changement de l'ensemble de dépendances. Les scripts des mainteneurs de paquets pouvant redémarrer des services, planifiez toute mise à niveau en direct dans une fenêtre de maintenance. Les vérifications de paquets s'exécutent lors de l'inspection et du provisionnement. Configurez une maintenance planifiée des correctifs sur l'hôte lorsque vous avez besoin de mises à jour entre deux déploiements.

Pour les services bare-metal distribués sous forme d'archives vérifiées plutôt que de paquets de distribution, déclarez `binaryRelease` (`name`, `version`, `executables`, ainsi que `archives[arch]` par architecture avec `url`, `sha256` et un `directory` optionnel). Le provisionnement vérifie l'empreinte de l'archive et extrait les exécutables sous `/opt/omnitron/binaries/<name>/<version>` à l'aide du vérificateur Python 3.9+ de l'hôte.

Le preset Docker `tor` dispose d'un cycle de vie de paquets distinct. Son point d'entrée Alpine 3.24 résout Tor depuis la branche stable au démarrage, y compris lorsque le conteneur dispose déjà d'un paquet installé. Les processus en cours conservent leurs binaires actuels jusqu'au redémarrage. Inspectez le proxy système et la passerelle onion indépendamment.

## État des conteneurs {#container-state}

Le service RPC `OmnitronInfra` expose :

```typescript
interface ContainerState {
  name:        string;
  image:       string;
  status:      'not_found' | 'created' | 'running' | 'paused' | 'restarting' | 'exited' | 'dead';
  containerId?: string;
  ports?:      Record<string, number>;
  health?:     'healthy' | 'unhealthy' | 'starting' | 'none';
  healthCheckDeclared?: boolean;
  healthCheck?: {
    completedAt:    string;
    exitCode:       number;
    startedAt?:     string;
    failingStreak?: number;
    retries?:       number;
    maxAgeMs?:      number;
  };
  startedAt?:  string;
  internalNetwork?: { group: string; id: string };
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` affichent ces informations.

L'état de santé correspond à une sonde Docker actuelle uniquement tant que le conteneur est en état `running`. Un conteneur arrêté, en pause ou en cours de redémarrage signale son état de cycle de vie et `health: none` ; la sonde enregistrée par Docker lors de son exécution précédente n'est pas réutilisée comme verdict actuel. `startedAt` et `healthCheck` (`{ completedAt, exitCode }`) ne sont renseignés dans `IStackInfraStatus['services'][name]` que lorsque le conteneur est `running`, que `exitCode` est un entier sûr et qu'une comparaison à la nanoseconde près confirme `completedAt >= startedAt` — les sondes provenant d'une incarnation antérieure du conteneur sont ignorées, même dans la même milliseconde. `healthCheck` est une métadonnée de diagnostic pour la dernière sonde native terminée (distincte du `health` agrégé, et elle peut se répéter d'une interrogation à l'autre tant qu'aucune nouvelle sonde ne s'est terminée). L'admission de préservation et `doctor` (`infra.health-probe`) imposent des sondes natives récentes : la chaîne agrégée `healthy` de Docker ne suffit plus si la dernière sonde terminée pour le couple `(containerId, startedAt)` courant est absente, obsolète (datant de plus de 60 secondes par défaut ou de `interval + timeout`) ou en échec (`exitCode !== 0` ou `failingStreak > 0`) ; la pré-vérification de préservation signale `probe-pending` lorsqu'une sonde obsolète ou en échec concerne une génération de conteneur inchangée par ailleurs saine (permettant à l'acceptation après démarrage d'attendre dans son délai d'observation) et bloque avec `probe-unverified` lorsque la preuve par sonde ne peut pas être établie. Les échecs de sortie, les arrêts OOM et leurs raisons restent disponibles dans `error`. Cette même lecture alimente la CLI, Console (**Not ready**) et la topologie.

Après un redémarrage local du démon Docker, les conteneurs conservés en mode `always`/`unless-stopped` qui se sont arrêtés avec le code `255` sont récupérés automatiquement lorsqu'un conteneur frère a redémarré dans les deux minutes, et une passerelle de checkout rechargée vérifie ses arborescences montées et ses octets Lua par rapport aux workers de remplacement (utilisez `omnitron stack revalidate --checkout-restart` ou `xec update revalidate` pour assurer la passerelle avec les backends plus anciens).

## Boucle de réconciliation {#reconcile-loop}

Un processus de réconciliation périodique s'exécute à l'intérieur du démon :

```mermaid
flowchart LR
  T((tick)) --> Read[Read declared services]
  Read --> List[List actual containers]
  List --> Diff[Diff declared vs actual]
  Diff --> Decide{action}
  Decide -- missing --> Create[Create + start]
  Decide -- stopped --> Start[Start it again]
  Decide -- changed-spec --> Recreate[Stop + remove + create]
  Decide -- unhealthy --> Confirm{Fresh failures + elapsed grace?}
  Confirm -- no --> Wait[Keep container and report reason]
  Confirm -- yes --> Delay{Recovery backoff elapsed?}
  Delay -- no --> Wait
  Delay -- yes --> Verify{Same incarnation still failing?}
  Verify -- no --> Wait
  Verify -- yes --> Rebuild[Remove + create under service lock]
  Decide -- restarting --> Yield[Yield to Docker]
  Decide -- ok --> NoOp[Skip]
  Create --> Update[Update state]
  Start --> Update
  Recreate --> Update
  Rebuild --> Update
```

Le processus de réconciliation s'exécute toutes les 30 s, ainsi qu'à la demande (`omnitron infra up` /
`infra down`).

### Application des déclarations modifiées {#applying-changed-declarations}

Après la relecture de la configuration d'un projet, le démarrage de sa pile arrêtée ou en échec résout à nouveau la déclaration d'infrastructure courante. Le gestionnaire local et le nœud récepteur appliquent ce plan via le même chemin de provisionnement. Un observateur existant est réutilisé ; sa première déclaration ne constitue pas un cache permanent. Le démarrage d'une pile déjà en cours d'exécution reste idempotent et ne déploie pas les modifications de configuration.

Une modification d'image, d'environnement, de montage, de commande ou de contrôle de santé natif passe par la réconciliation normale des spécifications. Seuls les conteneurs concernés sont recréés ; les services inchangés conservent leur identité native. Les volumes nommés restent en place. La modification de la configuration d'une base de données ou d'un bucket invalide son résultat de disponibilité précédent même si la spécification du conteneur est inchangée, et la configuration requise doit de nouveau réussir. Le remplacement d'un conteneur peut interrompre le service concerné : planifiez cette interruption et vérifiez la compatibilité des données et du schéma avant d'appliquer une déclaration modifiée.

Le candidat complet est résolu avant le remplacement de la définition précédente. Les balayages de santé antérieurs, la réconciliation native et le nettoyage des points de terminaison s'achèvent d'abord. Un provisionnement, un arrêt, un rafraîchissement de propriété ou un transfert de backend concurrents ne peuvent pas acquitter silencieusement une opération conflictuelle pour la même pile. Une nouvelle tentative en échec conserve l'observateur et l'état souhaité accepté à des fins de diagnostic et de relance. Une résolution invalide laisse la définition précédente intacte.

La suppression d'une déclaration libère son observateur ; elle ne supprime **pas** le conteneur ni ses données. Une suppression explicite nécessite toujours le parcours d'arrêt examiné habituel pour les ressources détenues par la pile. Le rafraîchissement de propriété réservé à la surveillance reste également distinct : il ne peut pas modifier la spécification d'un conteneur conservé.

Exécutez `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json` depuis `apps/omnitron` après la compilation pour tester la reconfiguration native, la relance idempotente et l'arrêt/démarrage examiné avec un volume sentinelle conservé. La fixture utilise deux conteneurs isolés issus de l'image `alpine:3.24` en cache, ne publie aucun port et ne supprime que ses propres conteneurs et son volume temporaire après vérification.

### Un conteneur que vous avez arrêté redémarre {#a-container-you-stopped-comes-back}

C'est le cas que les opérateurs rencontrent en premier, et il est facile de le confondre avec autre chose. **Un service déclaré qui n'est pas en cours d'exécution est redémarré en l'espace d'un cycle** — jusqu'à 30 secondes après son arrêt, `docker stop` semble annulé. Le démon journalise `Service not running — auto-restarting`.

Il est bon de le savoir avant d'essayer de reproduire une panne sur l'infrastructure : `docker stop sample-dev-redis` ne dure que jusqu'au prochain cycle de réconciliation, au lieu de maintenir le service arrêté. Le `RestartCount` propre au conteneur reste à `0` — ce n'est pas Docker qui l'a fait — tandis que `StartedAt` change, ce qui permet de le distinguer d'une politique de redémarrage Docker. Pour maintenir un service arrêté, arrêtez-le via `omnitron infra down` (ce qui constitue une intention déclarée, et non une dérive corrigée par le processus de réconciliation), ou exécutez un conteneur jetable que le démon ne gère pas.

### Quand il cesse d'essayer {#when-it-stops-trying}

Un redémarrage en échec passe en temporisation exponentielle : 30 secondes, doublant jusqu'à un plafond de 15 minutes. La récupération d'un conteneur en cours d'exécution **non sain** (`unhealthy`) utilise le même délai et comptabilise chaque tentative de recréation, y compris une création réussie dont le nouveau conteneur n'est pas devenu sain. L'état `starting`, un état de santé inconnu et un appel de création réussi ne valident pas la récupération. Un conteneur en cours d'exécution observé comme `healthy` (ou ne déclarant aucune sonde native), sans échec de configuration requise, réinitialise le délai. La temporisation reste visible dans le journal de diagnostic du démon.

La récupération d'un conteneur non sain requiert l'ensemble des conditions suivantes :

- Des sondes Docker terminées et en échec distinctes pour le même identifiant complet de conteneur et le même `StartedAt` ; la relecture d'un résultat mis en cache ne compte pas comme un nouvel échec.
- Au moins 60 secondes depuis la première observation valide de cette incarnation non saine, avec un nouvel échec à l'échéance ou après celle-ci.
- Une dernière sonde datant de moins de 60 secondes, non datée dans le futur ni avant le démarrage actuel du conteneur. Des preuves natives manquantes ou invalides laissent le conteneur en place et journalisent la raison de l'attente de récupération.
- Un délai de nouvelle tentative expiré et une inspection native fraîche immédiatement avant la suppression. Un conteneur rétabli, redémarré ou remplacé annule cette décision.

L'état `restarting` propre à Docker est laissé à sa politique de redémarrage native. La récupération automatique de santé et le provisionnement ordinaire utilisent le même verrou de mutation par conteneur, et tous deux se vident avant le transfert de la propriété de surveillance. Seul l'identifiant natif exact portant les étiquettes d'allocation Omnitron correspondantes peut être supprimé. La sortie de la commande de sonde est exclue de `healthCheck` ; les métadonnées ne contiennent que l'heure d'achèvement et le code de sortie, empêchant ainsi toute fuite de la sortie de commande via ce champ de diagnostic.

Le transfert de backend conserve les preuves d'échec natives et les délais de nouvelle tentative. L'importation d'un instantané plus ancien ouvre une nouvelle fenêtre de confirmation : les compteurs de sondage historiques ne peuvent pas prouver des échecs distincts. Un retour arrière vers un backend plus ancien restaure la politique de récupération de cette version ; il ne conserve pas les garanties de sécurité plus récentes.

Pour vérifier les horodatages réels des sondes Docker et le délai de grâce écoulé, exécutez `node test/runtime/native-health-recovery.mjs dist` depuis `apps/omnitron` après la compilation. Ce test utilise une image `alpine:3.24` en cache dans un conteneur jetable doté de 0,25 CPU, 32 MiB de mémoire, sans réseau, sans ports ni volumes. Il observe l'échec réel et la récupération pendant au moins 60 secondes, puis ne supprime que son propre conteneur.

## Nettoyeur de points de terminaison fantômes {#phantom-endpoint-janitor}

Les applications qui plantent ou sont supprimées laissent derrière elles des injections de variables d'environnement obsolètes dans le magasin d'état. Le nettoyeur de points de terminaison fantômes balaie ces résidus :

- Les points de terminaison référencés uniquement par des applications supprimées → marqués comme fantômes.
- Les points de terminaison fantômes plus anciens que la fenêtre de rétention sont supprimés du magasin d'état.
- Les conteneurs Docker sous-jacents ne sont pas supprimés sauf demande explicite (l'opérateur peut vouloir conserver les données).

## Secrets dans l'infrastructure {#secrets-in-infrastructure}

Déclarés via `secrets` par service :

```json
{
  "secrets": {
    "db_password": { "secret": "production_db_password" },
    "api_key":     { "secret": "search_api_key" }
  },
  "env": {
    "DB_PASS": "${secret:db_password}",
    "API_KEY": "${secret:api_key}"
  }
}
```

La chaîne précédant `:` est le nom logique utilisé dans les modèles ; `{ secret: 'X' }` désigne une clé dans le coffre de secrets chiffré du démon (`omnitron secret set X ...`). Les secrets sont résolus **au moment de l'injection** — jamais écrits sur disque.

## Contrôles de santé par service {#health-checks-per-service}

Un contrôle de santé est une paire discriminée unique `{ type, target }`, et non un ensemble de blocs de sondes imbriqués :

```typescript
interface IServiceHealthCheck {
  type:    'http' | 'tcp' | 'command' | 'jsonrpc';
  target:  string;        // http: URL path · tcp: port name · command: shell cmd · jsonrpc: method
  interval?:    string;   // default '30s'
  timeout?:     string;   // default '10s'
  retries?:     number;   // default 5
  startPeriod?: string;   // grace before first check; default '30s'
  jsonrpc?: {
    port: string;
    method: string;
    path?: string;
    auth?: { type?: 'digest' | 'basic'; user: string; password: string } | { type: 'cookie'; file: string };
    report?: string[];               // fields surfaced by `omnitron infra inspect`
    boundedProbe?: boolean;          // opt-in: exec curl budgeted inside Docker timeout
    requireResult?: boolean;         // requires boundedProbe + curl 8.4+ + jq
    resultProfile?: 'strict-v1';     // opt-in: process-group watchdog + streaming jq duplicate-field rejection
    probeNetrcFile?: string;         // absolute container path to read-only localhost netrc
    probeNetrcAuth?: 'basic' | 'digest';
  };
}
```

```json
{ "healthCheck": { "type": "command", "target": "pg_isready -U postgres", "interval": "5s", "retries": 10 } }
{ "healthCheck": { "type": "tcp",  "target": "tcp" } }
{ "healthCheck": { "type": "http", "target": "/healthz", "timeout": "10s" } }
```

Quatre types de sondes — `http`, `tcp`, `command` et `jsonrpc` (pour les démons JSON-RPC 2.0 et les nœuds RPC). La barrière d'infrastructure les utilise pour décider quand lever le blocage de démarrage pour les applications dépendantes.

### Sondes JSON-RPC bornées et comptes de sonde privés {#bounded-jsonrpc-probes}

Les contrôles de santé JSON-RPC conservent leur commande `CMD-SHELL` existante et leur `containerSpecHash`, sauf si vous activez `boundedProbe: true` (un `docker.healthCheck` explicite a toujours priorité). Activer ou désactiver `boundedProbe` modifie le contrôle de santé Docker immuable et nécessite un remplacement examiné du conteneur dans les deux sens (`--infrastructure preserve` refuse les divergences de spécification) :

- **Délais d'expiration budgétés et options `curl` sûres :** Requiert un `timeout >= 2ms` Docker externe (`'10s'` par défaut). Omnitron alloue au temps de transfert total 80 % du délai d'expiration Docker et au délai de connexion la moitié de celui-ci jusqu'à `2s` (min. `1ms` ; par exemple, `10s` → `2s` de connexion, `8s` `--max-time`), et exécute `curl -q -sf --globoff --noproxy '*'` (désactivant `.curlrc`, les proxys et le globbing d'URL). Sans `requireResult`, il remplace le shell externe par `exec curl ... --output /dev/null`.
- **Validation JSON-RPC 2.0 stricte (`requireResult: true`) :** Requiert `boundedProbe: true`, `curl` 8.4+ et `jq` à l'intérieur du conteneur. Plafonne la taille de la réponse à `--max-filesize 65536` (64 Kio) et vérifie un code de sortie curl `0`, un statut HTTP `200` et un unique objet JSON-RPC 2.0 (`jsonrpc == "2.0"`, `id == "health"`, aucun champ `error`, `has("result")`, `.result != null` — `false` et `0` sont valides — et des nombres finis). L'absence de `jq` fait échouer la sonde ; le corps de la réponse et les erreurs d'analyse sont rejetés afin que la sortie de la sonde ne puisse pas fuiter.
- **Profil de streaming strict (`resultProfile: 'strict-v1'`) :** Durcissement optionnel exigeant `boundedProbe: true`, `requireResult: true`, un `timeout >= 1s` Docker externe, `/bin/sh` POSIX, `curl` 8.4+, `jq` 1.7+ (`--stream`), `timeout` de GNU coreutils (signalisation par groupe de processus sans `--foreground`) et un processus `init` de conteneur qui récolte les descendants terminés. `curl` reçoit 70 % du délai d'expiration Docker (`--max-filesize 65536`), un chien de garde indépendant `LC_ALL=C timeout --signal=KILL` à 80 % termine l'ensemble du groupe de processus (y compris un analyseur `jq` bloqué), et `jq -ne --stream` rejette les champs d'enveloppe de premier niveau en double (y compris les graphies échappées et les valeurs d'objet disjointes), une profondeur d'imbrication `> 64` et les nombres non finis ou NaN avant que `jq` ne puisse les fusionner. L'omission de `resultProfile` préserve à l'octet près les commandes générées existantes.
- **Identifiants de sonde provisionnés depuis le coffre (`probeNetrcFile` / `probeNetrcAuth` / `internalProbeAuth`) :** Provisionnez ou effectuez la rotation des identifiants avec [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest), qui écrit `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` dans un répertoire `0700`). Montez le **répertoire parent** en lecture seule (`readonly: true`, jamais un montage direct sur le fichier, ce qui verrouille l'ancien inode lors des rotations atomiques) dans `docker.volumes`, puis définissez `probeNetrcFile: "<mountTarget>/health.netrc"`, `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true`, et omettez le champ `auth` en ligne. Sur les groupes de services isolés, définir la surcharge de pile `internalProbeAuth: 'basic' | 'digest'` impose automatiquement `boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'` ainsi qu'un volume dédié `probe-netrc` en lecture seule monté sur `/run/probe/health.netrc` (peuplé depuis l'inode local épinglé de `health.netrc` après la création du conteneur, sans écrire les identifiants dans les condensats ni les reçus ; `jsonrpc.auth` en ligne est interdit). Les démons authentifiés par cookie nécessitent une commande `command` ou un `docker.healthCheck` personnalisé.

## Intégration à la passerelle API {#api-gateway-integration}

Lorsque `gateway` est configuré (préréglage ou personnalisé), Omnitron matérialise une configuration OpenResty à partir de votre `configDir` et de tables de correspondance upstream générées automatiquement (produites par `gateway-render.ts` et `presets/gateway-openresty.ts`).

```mermaid
flowchart LR
  Apps[Per-app HTTP ports]
  Apps --> Upstream[Generated upstream map]
  ConfigDir[Operator-written nginx config<br/>references upstreams by name]
  Upstream --> Mount[Mount into OpenResty container]
  ConfigDir --> Mount
  Mount --> Gateway[OpenResty / Lua]
  Gateway --> Browser
```

Cela signifie que le processus de votre application peut changer de port sans que la configuration nginx écrite par l'opérateur ne change — la table de correspondance upstream générée pointe toujours vers l'emplacement courant. Définissez `GATEWAY_UPSTREAM_TRANSPORT=unix` lors du routage vers des sockets de domaine Unix locaux ; Omnitron n'ouvre des règles de pare-feu TCP conditionnelles sur l'hôte que lorsque des upstreams TCP l'exigent.

## Ingress public détenu par l'hôte {#host-owned-public-ingress}

Pour les hôtes Linux de production multi-locataires, `OmnitronInfra` détient un conteneur
OpenResty public indépendamment des stacks d'applications et des redémarrages du démon.
Il porte des labels dédiés `omnitron.host-ingress.*` et omet délibérément
les labels `omnitron.managed`, de projet et de stack afin que les suppressions de stack et la commande ordinaire
`infra down` ne le sélectionnent jamais. L'état et les instantanés privés immuables de certificats
résident dans `~/.omnitron/host-ingress` (à sauvegarder avec des permissions restrictives) ;
la publication utilise `--pull never` avec une image épinglée par son empreinte `@sha256:...`,
un verrou Linux `flock` et des limites de conteneur bornées (`1` worker, `1` CPU,
`256 MiB` de RAM, `64` PID, `64 MiB` de tmpfs).

Configurez l'hôte une seule fois (les paramètres sont immuables après la configuration ; l'écouteur de
contrôle se lie uniquement à `127.0.0.1`) :

```bash
omnitron --json infra ingress configure host.json
```

`host.json` spécifie `image` (`openresty/openresty@sha256:...`), `httpPort`,
`httpsPort`, `controlPort`, `certificateRoot` et `proxyPolicy`
(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }`
ou `{ "mode": "direct", "trustedCidrs": [] }`). Les hôtes HTTP inconnus et les
SNI TLS inconnus sont rejetés.

Les applications publient leurs routes via des générations compare-and-swap indexées par le
tuple propriétaire complet `(project, stack, app)` (`expectedGeneration: null` uniquement lors de
la première publication ; les upstreams sont restreints aux adresses littérales `127.0.0.1` ou
`::1` ; `maxBodyBytes` vaut par défaut `16 MiB`, dans les bornes `1–128 MiB`) :

| Commande | Effet |
| -------- | ----- |
| `omnitron --json infra ingress status` | État en lecture seule : `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Vérification d'admission en lecture seule (propriété, ports réservés, schéma, correspondance SAN/clé du certificat ; signale `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Préparation immuable + véritable `nginx -t` sans modifier `current` (`nativeConfigValidated: true`, renvoie `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Publication atomique par lien symbolique + acquittement de génération sur loopback (prend en charge `preparedOwnerRevision` et le `takeover` initial hérité) |
| `omnitron --json infra ingress remove <manifest>` | Supprimer un propriétaire `(project, stack, app)` tout en conservant les autres locataires intacts |
| `omnitron --json infra ingress restore <manifest>` | Restaurer un propriétaire vers `fromGeneration` sous la garde de `expectedGeneration` + `expectedOwnerRevision` sans affecter les autres locataires |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Annuler le transfert initial d'origine héritée de séquence 1 avant qu'un deuxième locataire ne rejoigne l'hôte |
| `omnitron --json infra ingress recover` | Terminer ou annuler un journal de publication ou de prise en charge interrompu après un plantage |

Pour placer un locataire en maintenance pendant un déploiement sans perturber les
autres locataires, conservez ses domaines, son TLS et ses `reservedPorts`, et remplacez ses
emplacements par `[{ "path": "/", "deny": 503 }]` (renvoie `503`, `Retry-After: 60`,
`Cache-Control: no-store`). Pour une migration initiale depuis une origine en réseau hôte
détenue par l'application, fournissez un descripteur `takeover` (`containerId`, `containerName`,
`expectedLabels` et sonde `certificateSha256` du certificat feuille DER épinglé) lors du premier
`validate`/`apply` ; `stack start --infrastructure preserve --dry-run` suit
le prédécesseur vérifié sous `retainedIngress`. Un `stack stop` complet peut désormais
achever la suppression du projet d'origine une fois ses routes retirées,
en vérifiant la génération de service ultérieure, le proxy hôte actif et l'identité du
prédécesseur retiré tout en bloquant la recréation automatique pendant un arrêt
incomplet. Voir [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-INGRESS.md).

## Racines de stockage et réservations par lots {#storage-roots-and-batch-reservations}

Les tâches de longue durée qui font croître des volumes locaux ou du stockage objet MinIO peuvent coordonner
la capacité via des réservations SQLite détenues par le contrôleur au lieu d'entrer en compétition pour l'espace
disque libre. Enregistrez les identités de système de fichiers locales à l'instance (`device` + `inode`)
pour les images de VM, le stockage sous-jacent et les répertoires temporaires avec
`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)`
(les valeurs initiales peuvent être initialisées via `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` et `OMNITRON_STORAGE_SCRATCH_ROOT`, persistées
sous `SavedDaemonConfig.storageRoots` et jamais exposées dans les paramètres RPC du démon).
Sur un démon maître géré dont les racines de stockage virtuel sont configurées, ces mêmes
racines activent également la [protection de réserve des métriques du contrôleur](./observability.md#metric-persistence-and-confirmation).

Trois sous-chemins publics exposent les utilitaires partagés d'admission, de budget et
de rattachement de workers de confiance :

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `readStorageHeadroom`,
  `storageTopology`, `storageSuccessor`, `StorageJournalFullError`, ainsi que les types
  `StorageHeadroom`, `StoragePeak`, `StoragePeakHeadroom`,
  `StorageDeclineGuard`, `StorageDeclineGuardRequest`, `StorageDeclineRelease`,
  `StorageUnapprovedDecline`, `StorageDeclineOptions`, `StorageRecoveryOptions`,
  `StorageJobKey`, `StorageRecovery`, `StorageObligation`) — réserve
  la croissance maximale sur les périphériques partagés, les limites par point de montage et les racines
  VM/backing/scratch (en tenant compte d'une croissance `2x` sur `minio-data`), soumet chaque lot sur la base
  d'une observation fraîche (`OmnitronInfra.observeStorage`, `storageStatus`,
  `guardStorageDecline`, `reserveStorage`, `submitStorage`, `settleStorage`)
  et conserve les tickets en cours entre les redémarrages du contrôleur. Passez
  `observedSettlement: true` sur `StorageBatch` pour exiger une égalité profonde exacte
  des tickets (`isDeepStrictEqual`) lors de `submitStorage`/`settleStorage`, une revérification
  complète de **chaque** blocage actif avant l'envoi (échouant si un blocage a
  été modifié pendant l'exécution de l'observation fraîche), ainsi qu'une observation fraîche post-écriture
  (`settleStorage({ ticket, outcome, snapshot })`) correspondant au propriétaire actuel
  et à la topologie avant de libérer la capacité (si un contrôleur hérité omet
  `observedSettlement: true` dans le bail renvoyé, `runStorageBatch` annule
  la réservation non soumise et renvoie `{ state: 'reconcile', batch }`
  au lieu de se rabattre sur une écriture non protégée). Appelez
  `readStorageHeadroom(authority, policy, observation)` (en passant éventuellement un
  4e argument `peak: StoragePeak`) pour calculer de manière passive la marge de référence vérifiée par le propriétaire
  (`StorageHeadroom`) ou la marge combinée pour le pic planifié
  (`StoragePeakHeadroom`, incluant `requiredBytes`, `deficitBytes` et
  `fitsPeak`) à l'aide exactement du même modèle de budget de pool que l'admission, sans
  actualiser l'inventaire ni réserver d'espace (`storageStatus({ ...scope, headroom: snapshotId })`
  lie `StorageStatus.headroom` à l'instantané conservé par le propriétaire et à la ligne de base des
  blocages actifs). Utilisez `storageTopology(snapshot)` et
  `storageSuccessor(previous, successor)` pour inspecter les clés de topologie et valider
  les époques d'exécution plus récentes lors des basculements d'instance. Les lots versionnés envoient `jobVersion`
  sur 64 caractères hexadécimaux et `withdrawalDigest` lors de `reserveStorage` (exigeant
  `snapshot.readyDecline === true` lorsque `withdrawalDigest` est défini) et vérifient
  `outstandingVersionDigest`, `withdrawalDigest` et `outstandingTopology` via
  `storageStatus` après `reserveStorage` et `submitStorage` avant de
  réclamer/exécuter ou de régler ; lorsque `withdrawalDigest` est défini, les refus de capacité
  (`paused_capacity`, y compris `insufficient` / `expired`), l'absence de
  `observedSettlement: true` sur le bail renvoyé ou l'expiration du ticket avant l'envoi
  conservent la réservation et renvoient `{ state: 'reconcile', batch }` jusqu'à ce que
  `declineReady` vérifie le retrait et fasse avancer la révision.
  Avant la préparation d'un redémarrage du runtime, un maintien de restauration ou un transfert de backend,
  `OmnitronDaemon` appelle `StorageAdmission.assertDrained()` et refuse le transfert
  tant qu'un blocage de stockage ou un garde de déclin actif reste non réglé. Après une réponse
  perdue, réconciliez via `OmnitronInfra.storageStatus` avant de régler ou de
  soumettre à nouveau.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`, `RuntimeCopyRefused`) — calcule la
  réserve par système de fichiers (1/64 de la capacité borné entre 1 et 8 GiB) et la marge d'écriture
  MinIO (plancher de 1 % plus 1 GiB pour les parties de taille inconnue ou `2x` pour les parties
  de taille connue), et expose `RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`)
  émis par `omnitron --json backend install` lorsque les vérifications de réserve refusent l'opération avant
  de créer une copie. La vue **Containers → Check space** de la Console et
  `omnitron doctor --volumes-only` lisent ces mêmes marges.
- **`@omnitron-dev/omnitron/storage-bootstrap`** (`startStorageBootstrap`,
  `StorageBootstrapOptions<Approval>`, `StorageExecutor<Approval>`) — lance un
  **nouveau** `BootstrapProcess` installé mono-instance dédié au sein du
  processus propriétaire de confiance et rattache un `StorageExecutor` à réclamation unique à
  l'instance Titan installée sans rejoindre un worker existant ni découvrir
  d'exécuteurs depuis les exports de worker ou la configuration. Valide un objet d'options strict à 9 clés
  (`bootstrapPath` en tant qu'entrée active d'origine, `processName`, `definitionName`
  optionnel lorsqu'un alias de release diffère de `defineSystem().name`,
  constructeur `root` exact, `InstalledRuntimeContext` vérifié en direct avec
  `entry.mode === 'bootstrap'`, `executor` à réclamation unique, `approval` non-nullish,
  `recoveryId` optionnel et une vérification de vivacité/bail `current()` invoquée à chaque
  frontière de démarrage). Rejette le mode veille (standby), `requestOnly`, `activation: 'after-ready'`,
  `portOffset`, `bundledModulePath`, les pools multi-instances ou un hook `afterCreate`
  manquant. Exécute `executor.prepareAttachment(app, root, approval,
  recoveryId)` avant `afterCreate(app, ModuleClass)`, invoque toujours `cancel()`
  dans `finally` et attend `attached` lorsque `{ staged: true }`, ne garde l'exécuteur
  ouvert qu'après confirmation de `attached === true`, et garantit une fermeture idempotente
  unique en cas de refus, d'échec ou de `shutdown()`.

### Tâches de stockage de confiance et journal local borné {#trusted-storage-jobs}

Pour les ordonnanceurs de confiance devant survivre aux pannes de workers sans double exécution
ni libération prématurée de la capacité réservée, associez `openStorageJournal` à
`bindStorageJob` (voir
[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/docs/storage-jobs.md)) :

- **Épinglage de politique (`StorageJobPolicy`) et vérification préalable de couverture (`doctor --storage-job`)** :
  épingle `project`, `stack`, `job`, `expectedOwner`, jusqu'à `32` destinations
  `(service, role)` uniques (`role` parmi `'postgres-data' | 'postgres-wal' |
  'minio-data'`, `containerId` hexadécimal sur 64 caractères, `startedAt`, chemin absolu `mount`, `maxBytes`
  positif), ainsi que `maxScratchBytes` optionnel. Tout épinglage `'postgres-data'` requiert
  un épinglage `'postgres-wal'` correspondant pour le même `service` (et réciproquement). Exécutez
  `omnitron --json doctor --storage-job <policy.json>` (`<= 128 KiB`, appartenant à
  l'appelant, sans liens symboliques ni droits d'écriture groupe/autres ; mutuellement exclusif avec
  `--compare-volumes`) pour vérifier la couverture de la politique via un seul appel
  `OmnitronInfra.observeStorage()` sans réserver d'espace ni envoyer d'écritures
  (`data.jobCoverage` avec des indices ordinaux de destination commençant à 1, `'scratch'`,
  `writeVerified: false`, et le constat `infra.storage-job` en cas de couverture incomplète).
- **Invariants d'exécution et de système de fichiers (`openStorageJournal`)** : charge
  `node:sqlite` à la demande et requiert **POSIX + `node:sqlite` avec
  `enableDefensive` et `StatementSync.prototype.iterate`** (version de référence testée :
  **Node.js 24.13.0**). Le chemin du journal doit être un chemin canonique sans lien symbolique
  dans un répertoire `0700` appartenant à `process.getuid()`, avec un fichier `0600`
  à lien unique (`umask 077` recommandé) et une clé `integrityKey` stable de 32 octets
  stockée hors de SQLite (mise à zéro lors de `close()`). Passez
  `create: true` **une seule fois** lors du provisionnement et omettez-le lors des démarrages ordinaires.
  Toutes les métadonnées et tous les enregistrements par emplacement ont un remplissage à largeur fixe et sont
  scellés par HMAC-SHA256 afin que les mises à jour terminales n'augmentent jamais la taille de la base de données à pleine capacité et qu'aucun
  identifiant métier, propriétaire, point de montage ou condensat en clair n'apparaisse sur le disque.
- **Capacité bornée (`StorageJournalFullError`)** : `maxEntries` vaut par défaut
  `1024` identifiants sur la durée de vie (y compris les entrées réglées et annulées).
  `store.capacity()` renvoie `{ limit, used, remaining, maxDatabaseBytes,
  settlementReserveBytes, quotaBytes }` — avec `maxEntries = 1024`,
  `maxDatabaseBytes` vaut `8.25 MiB` (`(maxEntries + 32) * 8192`),
  `settlementReserveBytes` vaut `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`) et
  `quotaBytes` vaut `25.75 MiB`. L'épuisement du budget d'identifiants ou du quota du système de fichiers
  lève `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`,
  `reason: 'limit' | 'storage'`).
- **Exécution, retrait et reprise cloisonnée** : appelez `store.approve(approval)`
  uniquement pour une opération autorisée encore jamais vue, persistez le
  `StorageJobKey` renvoyé et exécutez `jobs.run(key.id)`. `run(id)` utilise
  `observedSettlement: true`, vérifie le propriétaire actuel, la version persistée de la tâche,
  la preuve de retrait et la topologie de stockage avant l'exécution, et renvoie
  `{ state: 'reconcile', batch }` pour tout résultat incertain. Après un redémarrage,
  rouvrez le journal sans `create: true`, vérifiez
  `store.matchesApproval(reconstructed, savedKey)` et appelez
  `jobs.reconcile(savedKey.id)` — `reconcile` ne réserve, ne soumet ni
  n'exécute jamais de nouveau travail et n'appelle jamais `approve()`.
  - **`StorageApproval.evidence` et consultation en lecture seule des obligations/réclamations** : joignez
    `evidence: { proofSha256, review }` optionnel (tous deux en SHA-256 hexadécimal sur 64 caractères minuscules)
    pour lier les approbations au schéma `'storage-job/2'` (`+192` octets d'emplacement réservés,
    requis à l'identique dans `matchesApproval` ; les approbations héritées restent en
    `'storage-job/1'`). Utilisez `store.readObligation(id, authority)` (`authority` :
    `storageStatus` + `observeStorage`) pour inspecter une `StorageObligation` avec preuve
    non résolue (y compris les réservations expirées mais toujours en suspens) sans
    émettre, réclamer, soumettre ni régler, et `store.readClaim(key,
    approval)` pour obtenir un instantané local `{ deadlineMs, dispatched }` même après la
    clôture du ticket par le propriétaire (l'expiration n'efface jamais une réclamation, et aucune des deux valeurs
    ne prouve la validation applicative).
  - **Gardes de refus avant approbation (`OmnitronInfra.guardStorageDecline` et `TrustedJournal.declineUnapproved`) :**
    lors du rejet d'un candidat avant la validation de `approve()`, acquérez une
    exclusion d'espace de noms durable via `guardStorageDecline` (`StorageDeclineGuard`,
    lié à `attemptId`, `guardId`, `owner`, `revision`, `versionDigest`,
    `topology` et `guardBinding` SHA-256), bloquant `reserve`, `submit`,
    `declineReady` et le transfert de propriétaire jusqu'à sa libération avec
    `result: 'declined-unapproved' | 'approval-won'` et `receiptDigest` (ou
    sa récupération sous `recovery: { successor, fenceDigest }`). Dans le journal
    local, `store.unapprovedKey(input)`, `store.declineUnapproved(input)`
    (écrivant l'état terminal `'storage-job/declined-unapproved/1'` dans le même emplacement
    du journal pour concurrencer atomiquement `approve()`) et
    `store.readUnapprovedDecline(input)` enregistrent et confirment les refus avant
    approbation en cas de réponses perdues.
  - **`store.declineReady(options: StorageDeclineOptions)`** : fait passer
    atomiquement une entrée `'ready'` non réclamée à `'withdrawn'` (`StorageJobEntry['state']`),
    vérifie `storageStatus({ ...scope, declineId })` (`declineCheck: { id, released, sampledAfterMs }`),
    exige que le champ `measuredAt` de l'observation de retrait soit strictement supérieur
    à `sampledAfterMs` (horloge du propriétaire), lie tout garde `approval-won` antérieur
    via `release?: Readonly<StorageDeclineRelease>`, soumet
    `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })`
    et renvoie `true` uniquement après avoir confirmé que le contrôleur a enregistré `declined`
    à `revision + 1` sans reçu applicatif (`StorageJobJournal.withdrawalDigest?`
    fournit le condensat de preuve). Un accusé de réception manquant maintient l'obligation ouverte.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`** : règlement d'urgence
    à tentative unique pour une tâche versionnée soumise, expirée et dont la validation est
    prouvée après une perte inattendue de propriétaire sous un droit d'exécution
    `successor` strictement plus récent (époque supérieure et condensat de politique racine identique).
    Requiert que `readFence(key)` renvoie un `StorageRecovery`
    (`outcome: 'committed'`, `successor`, `fenceDigest` hexadécimal sur 64 caractères), deux
    observations fraîches après l'expiration du ticket sous `successor`, une topologie de stockage
    inchangée, et enregistre un plancher durable `minimumEpoch` dans le registre.

```ts
import { createHash } from 'node:crypto';
import {
  bindStorageJob,
  openStorageJournal,
  StorageJournalFullError,
  type StorageApproval,
  type StorageJobKey,
  type StorageJobPolicy,
  type StorageJobReceipt,
} from '@omnitron-dev/omnitron/storage-batch';
import type { IOmnitronInfraService } from '@omnitron-dev/omnitron/dto/services';

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

export async function runApprovedStorageJob(
  infra: IOmnitronInfraService,
  policy: StorageJobPolicy,
  integrityKey: Uint8Array,
  executeOnce: (key: Readonly<StorageJobKey>, expiresAt: string) => Promise<void>,
  readReceipt: (key: Readonly<StorageJobKey>) => Promise<StorageJobReceipt | undefined>,
) {
  const store = openStorageJournal({
    file: '/var/lib/scheduler/storage-journal.sqlite',
    integrityKey,
    policy,
    maxEntries: 1024,
    execute: executeOnce,
    readReceipt,
  });

  try {
    const jobs = bindStorageJob(infra, policy, store.journal);
    const approval: StorageApproval = {
      id: 'page-0042',
      revision: 0,
      subjectHash: sha256('svc:catalog-sync'),
      sourceHash: sha256('snapshot-2027-01-01'),
      cursorHash: sha256('cursor-0041'),
      intentHash: sha256('sync-pages:42'),
      scratchBytes: 16 * 1024 * 1024,
      volumes: policy.destinations.map(({ maxBytes, ...pin }) => ({
        ...pin,
        bytes: Math.min(maxBytes, 64 * 1024 * 1024),
      })),
    };

    const key = store.approve(approval);
    const result = await jobs.run(key.id);
    return result.state === 'reconcile'
      ? await jobs.reconcile(key.id)
      : result;
  } catch (error) {
    if (error instanceof StorageJournalFullError) {
      throw new Error(`Storage journal full (${error.reason})`, { cause: error });
    }
    throw error;
  } finally {
    store.close();
  }
}
```

## Liaisons d'infrastructure conservées {#retained-infrastructure-bindings}

Lors de la migration d'une pile hors d'une infrastructure héritée gérée par l'hôte (`postgres`,
`minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`)
s'exécute sur le socket Unix local en tant que protocole de dépositaire explicite utilisant
un scellement bilatéral Ed25519 + X25519 ECDH-ES/A256GCM :

| Commande | Effet |
| ------- | ------ |
| `omnitron retained-bindings identity` | Afficher l'identité de clé publique du dépositaire pour le scellement bilatéral |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Approuver un ticket de liaison héritée examiné par rapport au condensat exact de sa déclaration |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Sceller ou appliquer une capsule de liaison approuvée vers un nouveau fichier de sortie |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Révoquer un ticket de liaison précédemment approuvé |

## Surface CLI {#cli-surface}

| Commande | Effet |
| ------- | ------ |
| `omnitron infra up` | Provisionner toute l'infrastructure |
| `omnitron infra down` | Arrêter et supprimer les conteneurs autonomes possédés selon leurs identifiants Docker observés. Leurs volumes sont conservés. L'option héritée `--volumes` renvoie une erreur. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventaire local de l'hôte ou conteneurs observés et configuration de la pile sélectionnée |
| `omnitron infra logs [service] [-f] [-n N]` | Suivre les journaux d'un conteneur |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Ouvrir le shell PostgreSQL de la pile locale ou exécuter du SQL en une fois. La commande renvoie le code de sortie du client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Ouvrir le shell Redis de la pile locale ou exécuter une commande Redis dans la base de données sélectionnée. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Examiner, exécuter ou inspecter les migrations d'une pile enregistrée (y compris les migrations de release locales préparées avec `--release --ledger`) ou exécuter les scripts de migration autonomes de l'espace de travail dans l'ordre des dépendances. Voir [Migrations de base de données](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Recréer les conteneurs autonomes possédés et réutiliser leurs volumes existants. |

Lorsque plusieurs piles disposent du même service sur un même hôte, sélectionnez explicitement la pile propriétaire. La CLI fait correspondre les libellés de projet et de pile et ouvre le conteneur inspecté par son identifiant. Une base de données applicative manquante dans la portée demandée termine la commande par une erreur. Pour une pile distante, ouvrez un terminal sur son nœud et exécutez-y la commande.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Référence complète : [CLI / Infrastructure](./cli.md#infrastructure).

## Modes de défaillance {#failure-modes}

| Symptôme | Cause | Correctif |
| ------- | ----- | --- |
| Application bloquée sur « waiting for infrastructure » | Service critique défaillant ou en dépassement de délai | Vérifier avec `omnitron infra status` ; augmenter `startupTimeout` |
| `omnitron infra up` signale un conflit de port | Deux piles se disputent le même port | Utiliser `portOffsets` dans les paramètres de la pile |
| Le réconciliateur recrée sans cesse un conteneur | L'image a changé mais le cache est obsolète | `docker pull` ou `omnitron infra reset` |
| Variables d'environnement fantômes dans l'application | Ancienne déclaration de service non nettoyée | Le nettoyeur fantôme gère cela automatiquement ; relancez après la fenêtre de rétention |
| Le contrôle de santé réussit mais l'application ne peut pas se connecter | Pare-feu réseau / discordance de réseau Docker | Vérifiez que le conteneur est sur le bon réseau ; consultez `omnitron infra logs <service>` |

## Anti-patrons {#anti-patterns}

- **Coder `DATABASE_URL` en dur dans le code applicatif.** Tout l'intérêt du
  sous-système est de l'injecter. Lisez `process.env.DATABASE_URL`.
- **Omettre `critical: true` sur les services essentiels.** Sans cela,
  l'application démarre avant que la base de données ne soit prête et plante
  brutalement. La valeur par défaut est `true` ; laissez-la telle quelle.
- **Partager une instance `redis` entre dev et staging sans décalages de base
  de données.** Les espaces de clés entrent en collision. Utilisez `portOffsets` et
  `redisDbOffset`.
- **Utiliser la réinitialisation de conteneur pour vider une base de données.** La réinitialisation conserve les volumes nommés. Utilisez la procédure de maintenance examinée propre à la base de données pour modifier son contenu.
- **Intégrer des secrets en littéraux dans les modèles d'environnement.** Utilisez le
  modèle `${secret:X}` ; le démon déchiffre au moment de l'injection.
- **Contourner le résolveur pour écrire un Docker Compose à la main.**
  Les dérives par rapport à `omnitron.config.ts` provoquent un emballement du réconciliateur.

## État de préparation avant le provisionnement {#readiness-before-provisioning}

Utilisez `omnitron stack diagnose <project> <stack>` ou **Stacks → Diagnose** avant de
démarrer un environnement. Il s'agit d'une observation, et non d'une exécution à blanc des
hooks applicatifs. Elle résout le plan d'infrastructure local à l'aide du même
résolveur que le provisionnement, sans réserver de ports ni enregistrer de nouveau propriétaire.

Les exigences de base de données et de bucket déduites automatiquement survivent aux remplacements explicites de port
ou d'identifiants. Les déclarations conflictuelles pour un même conteneur refusent
le plan au lieu de choisir silencieusement la spécification de la première application.
Un préréglage de service invalide fait échouer la résolution plutôt que de se rabattre sur un autre
plan hérité. Voir [Rapports de préparation de la Console](./console.md#stacks) pour la couverture et
[Codes de sortie CLI](./cli.md#stack-management) pour l'automatisation.

## Voir aussi {#see-also}

- [Configuration](./configuration.md) — où réside `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Référence des services](./services-reference.md) — méthodes de `OmnitronInfra`
- [Architecture](./architecture.md#infrastructure-subsystem) — où cela s'inscrit
