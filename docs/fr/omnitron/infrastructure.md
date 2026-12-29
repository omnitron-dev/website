---
sidebar_position: 8
id: "fr/omnitron/infrastructure"
slug: "/fr/docs/omnitron/infrastructure"
title: "L'infrastructure"
description: "Provisionnement déclaratif de Postgres / Redis / S3 / conteneurs personnalisés."
locale: "fr"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "fa36922b8881d3ad"
---

# L'infrastructure {#infrastructure}

Omnitron traite l'infrastructure comme des **dépendances déclaratives de
vos applications**. Une application déclare ce dont elle a besoin (une base de données Postgres,
une instance Redis, un démon blockchain personnalisé, n'importe quoi). La pile
propriétaire provisionne les services manquants, résout les paramètres de connexion et
les injecte au démarrage de l'application. Une allocation de nœud ou une pile gérée en externe
utilise des paramètres de connexion explicites sans provisionner une autre copie de ces services.

Utilisez l'[espace de travail de topologie](./topology.md) pour inspecter les placements et les liaisons.
La réparation inter-nœuds, le placement tenant compte des ressources et la récupération des données suivent la
[conception du plan de contrôle](./resilient-control-plane.md) ; le simple provisionnement d'un conteneur
n'apporte pas ces garanties.

Vérifié par rapport à `apps/omnitron/src/infrastructure/` :

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — service orchestrateur
- `service-resolver.ts` — choisit le fournisseur adapté par pile
- `container-runtime.ts` — fournisseur Docker
- `stack-infra-manager.ts` — cycle de vie par pile
- `server-registry.ts` — registre de connexions bare-metal
- `config-normalizer.ts` — validation de schéma
- `host-ingress.service.ts` — cycle de vie de l'ingress hôte partagé
- `host-ingress-config.ts` — configuration de la passerelle hôte
- `infrastructure-gate.ts` — barrière de disponibilité (bloque le démarrage de l'application tant que les dépendances ne sont pas saines)
- `phantom-endpoint-janitor.ts` — nettoyage des résolutions mortes
- `presets/` — préréglages intégrés (postgres, redis, minio, openresty, tor)
- `runtime/` — contrats d'exécution des fournisseurs
- `types.ts` — types publics
:::

## Deux couches de déclaration {#two-layers-of-declaration}

| Couche | Ce que vous déclarez | Emplacement |
| ----- | ---------------- | ----- |
| **Écosystème** | Les services qui existent pour l'ensemble du projet | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Application** | Ce dont cette application spécifique a besoin | `config/default.json` → `omnitron: { ... }` |

La couche écosystème indique « nous exécutons Postgres sur le port 5432 avec ces
bases de données » ; la couche application indique « j'ai besoin d'accéder à la base de données
`main` avec ces variables d'environnement ». Le résolveur relie les deux.

## Propriété de l'infrastructure {#infrastructure-ownership}

La découverte des dépendances détermine ce dont une application a besoin. Elle n'autorise pas chaque
nœud à provisionner cette dépendance ni à exécuter ses migrations. La propriété
`infrastructureOwnership` d'une pile déclare cette responsabilité :

| Mode | Responsabilité |
| --- | --- |
| `stack` (par défaut) | La pile fusionne les besoins découverts avec les déclarations d'infrastructure, provisionne les services et assure leurs migrations |
| `controller` | Une allocation de nœud locale générée démarre les applications à l'aide des paramètres de connexion fournis par le contrôleur ; son champ `managedOrigin` identifie le projet et la pile d'origine |
| `external` | La pile démarre les applications sur des services existants explicitement configurés ; un opérateur externe assure le provisionnement et les migrations |

Les allocations générées incluent les deux champs conjointement :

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

Le contrôleur reste responsable de l'infrastructure de la pile source. Le redémarrage
de son allocation de nœud ne doit pas réinterpréter les besoins de l'application comme de nouveaux
conteneurs `sample/deployed`, substituer des points de terminaison de base de données ou Redis par défaut,
ni réexécuter les migrations. L'allocation générée conserve la configuration résolue de l'application
ainsi que sa liaison source explicite. Cela régit les étapes de provisionnement et de migration
d'Omnitron ; les hooks de démarrage propres à l'application continuent de suivre la configuration
de l'application elle-même et doivent respecter la même politique de propriété.

Les modes sans propriété s'appliquent uniquement aux allocations d'applications locales, et non à la pile
distante ou de cluster du contrôleur. Ils rejettent les déclarations d'infrastructure au niveau de la pile ainsi que
`serviceOverrides`, et ignorent les valeurs par défaut de l'écosystème appartenant à d'autres piles ;
fournissez explicitement les connexions de l'application. Une pile propriétaire
peut tout de même utiliser des surcharges externes par service lorsque seules certaines dépendances
sont externes. Les diagnostics de propriété distinguent ces cas d'un démon
Docker indisponible. L'état de préparation externe reste **inconnu** tant que l'accessibilité du point de terminaison,
les identifiants et le schéma ne sont pas vérifiés par des contrôles appropriés ; ignorer le provisionnement
ne prouve pas qu'une base de données est prête.

Une actualisation de propriété peut libérer les moniteurs internes obsolètes lorsqu'une pile devient
non propriétaire. Elle n'arrête ni ne supprime les conteneurs, ne modifie pas les volumes et n'exécute pas de migrations.
Une allocation héritée comportant `managedOrigin` mais sans mode de propriété explicite échoue
de manière sécurisée (*fail-closed*) jusqu'à sa migration. Une ancienne configuration générée non liée ne peut pas être identifiée
à partir de son nom ; elle nécessite une liaison source auditée et un environnement d'exécution compatible. Le nouveau
générateur ne corrige pas rétroactivement les nœuds en cours d'exécution.

Un arrêt de maintenance avec `--keep-infrastructure` conserve également une politique de
préservation durable. Le démarrage avec préservation validé revérifie les ressources natives
existantes sans provisionner ni réexécuter l'initialisation et les migrations. Les démarrages simples
et le démarrage automatique ne peuvent pas contourner cette politique. Suivez la [revue de démarrage avec préservation](./cli.md#restart-with-preserved-infrastructure)
lors de la reprise de la version conservée ; choisissez une réconciliation examinée séparément
uniquement lorsque ces modifications sont intentionnelles.

## L'état de préparation inclut la configuration requise des services {#readiness-includes-required-service-setup}

Un conteneur en cours d'exécution, une sonde de santé native réussie et une configuration de service terminée
sont trois faits distincts. Omnitron conserve ces trois éléments. Un préréglage doté de `postProvision` doit
se terminer avec succès avant que l'infrastructure ne devienne prête. La création de la base de données
PostgreSQL et des extensions requises, ainsi que la création de buckets MinIO avec l'accès anonyme
désactivé, font partie de la configuration requise. Un succès partiel ne permet pas à la pile de se déclarer
prête ; le diagnostic identifie la déclaration en échec.

Utilisez `omnitron infra status --stack <project>/<stack>` ou `omnitron stack status
<project> <stack>` pour consulter l'état de la configuration et sa raison. Console affiche les mêmes informations
dans Conteneurs et dans l'infrastructure de la pile. La colonne de santé Docker reste le résultat de la sonde
native ; elle peut afficher `healthy` à côté d'une configuration en échec. `pending` signifie que la configuration
n'est pas terminée, `ready` confirme son achèvement pour la génération de conteneur observée,
et `failed` inclut sa raison. Une observation de configuration absente est **non vérifiée** ;
un démon plus ancien ou un listage purement natif ne peut pas prouver que la configuration a réussi. Lorsque le
démon local est indisponible, la commande `infra status` sans portée signale les données purement natives.

Sans `--stack`, l'inventaire couvre cette machine. Avec `--stack example/dev`,
le contrôleur résout le projet et la pile publics, puis sélectionne les conteneurs locaux
selon leurs étiquettes de propriété enregistrées. Pour une pile distante ou de cluster, la réponse
provient de ses nœuds. Un nœud qui signale zéro service est identifié distinctement
d'un nœud qui n'a pas transmis son inventaire. Une couverture incomplète par nœud renvoie
un code de sortie non nul et conserve les lignes des nœuds qui ont répondu. Si le contrôleur
ne parvient pas à résoudre la pile demandée, la commande signale l'échec.

Une configuration en échec est relancée avec un délai d'attente borné (*backoff*) tant que l'état de santé natif le permet. Cela
ne redémarre pas un conteneur par ailleurs sain. Une nouvelle identité de conteneur, une nouvelle heure de redémarrage
ou des déclarations de configuration modifiées invalident la confirmation précédente. Le transfert du backend
préserve les observations ; l'interrogation native ne peut pas effacer une configuration en échec. Un
backend plus ancien n'applique pas ces nouveaux diagnostics de configuration après une restauration (*rollback*).

Les hooks de préréglages personnalisés doivent être idempotents et lever une erreur en cas d'échec de toute étape requise.
Les extensions PostgreSQL doivent exister dans l'image sélectionnée. Les nouvelles tentatives de configuration MinIO restaurent
`anonymous=none` même pour un bucket créé par une configuration antérieure. Les erreurs de configuration
utilisent les diagnostics Titan et masquent les identifiants de service connus avant de tronquer le texte.
Un résultat de préparation de l'infrastructure n'atteste pas des migrations de schéma de l'application,
des services externes ni de la santé de bout en bout de l'application ; ceux-ci disposent de vérifications distinctes.

Le contrôle de régression natif `node test/runtime/preset-readiness.mjs dist` (depuis
`apps/omnitron` après compilation) nécessite les images de préréglage PostgreSQL et MinIO en cache.
Il crée uniquement des conteneurs privés sans réseau ni ports publiés, avec CPU/mémoire
bornés et données stockées en mémoire, puis supprime exactement ces conteneurs par la suite.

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

Deux formes sont prises en charge par entrée :

- **Raccourci de préréglage** — `{ preset: 'postgres', config?: {...} }`. Le
  registre de préréglages le développe en un objet `IServiceRequirement` complet.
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

Les préréglages sont versionnés : une montée de version d'omnitron peut modifier
les valeurs par défaut des préréglages, mais chaque projet épingle sa propre configuration d'écosystème.

### Format hérité {#legacy-shape}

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

Fonctionne toujours pour la rétrocompatibilité, mais la table unifiée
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
et produit l'injection des variables d'environnement par application.

### Booléens raccourcis {#shorthand-booleans}

| Déclaration | Effet |
| ----------- | ----- |
| `"database": true` | Crée automatiquement une base de données pour cette application dans le Postgres partagé ; injecte `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Indication de dialecte (l'architecture de préréglages prend en charge des alternatives ; seul `postgres` est intégré aujourd'hui) |
| `"redis": true` | Attribue automatiquement un index de base de données Redis dans le conteneur Redis partagé ; injecte `REDIS_URL` |
| `"s3": true` | Bucket par défaut sur le MinIO partagé (construit à partir du Dockerfile MinIO fourni, sauf si épinglé via `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket nommé avec quota |

`database.dedicated` et `redis.dedicated` existent sur l'interface TypeScript pour une compatibilité future, mais ne sont **pas lus** par le résolveur — chaque application d'une pile partage un unique conteneur PostgreSQL (bases de données séparées) et un unique conteneur Redis (index de base de données séparés). Utilisez une pile distincte ou un hôte explicite `serviceOverrides.external` lorsqu'une application nécessite un serveur isolé.

### Infrastructure personnalisée {#custom-infrastructure}

Pour les applications qui nécessitent une infrastructure allant au-delà des préréglages, déclarez un
objet `IServiceRequirement` complet sous `infrastructure: { <name>: {...} }`.

## `IServiceRequirement` — la forme universelle {#iservicerequirement--the-universal-shape}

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

Les valeurs de `env` prennent en charge trois emplacements de modèle :

| Modèle | Résolu en |
| -------- | ----------- |
| `${host}` | Nom d'hôte / IP résolu par le provisionneur |
| `${port:<name>}` | Port résolu pour le port nommé |
| `${secret:<name>}` | Valeur du secret déchiffrée au moment de l'exécution |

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

`networkMode` permet à une même déclaration de provisionner différemment selon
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
résolveur choisit la variante correspondante.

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

La **barrière d'infrastructure** (`infrastructure-gate.ts`) bloque le démarrage de l'application
tant que chaque service `critical: true` n'est pas sain. Les services non critiques
sont gérés au mieux (*best-effort*).

## Surcharges au niveau de la pile {#stack-level-overrides}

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

Forme de `IServiceOverride` :

- `external: { host, ports }` — désactive le provisionnement, pointe vers un
  serveur existant.
- `docker: { ... }` — surcharge la configuration Docker.
- `bareMetal: { ... }` — surcharge la configuration bare-metal.
- `disabled: true` — ignore entièrement ce service pour cette pile.

Les surcharges peuvent également être limitées à une application à l'aide des clés `<appName>/<serviceName>` :

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Fournisseur Docker {#docker-provider}

Docker est le fournisseur par défaut pour les piles `dev` / `test`. Le fournisseur :

1. Récupère l'image (si elle n'est pas présente localement).
2. Crée le réseau de conteneurs s'il est manquant.
3. Démarre le conteneur avec les ports / volumes / variables d'environnement déclarés.
4. Interroge le healthcheck Docker jusqu'à ce qu'il soit sain (ou jusqu'à `startupTimeout`).
5. Rapporte `ContainerState` au résolveur.

Le cycle de vie des conteneurs est réconcilié — le fournisseur vérifie
périodiquement que les services déclarés correspondent aux conteneurs en cours d'exécution. Les conteneurs qui ont dérivé
sont redémarrés ; les conteneurs orphelins sont supprimés.

### `IDockerServiceConfig` {#idockerserviceconfig}

```typescript
interface IDockerServiceConfig {
  image?:        string;                              // required unless `build` given
  build?:        { context: string; dockerfile?: string; args?: Record<string,string>; tag?: string };
  portMappings?: Record<string, number>;              // host-port overrides, keyed by port name
  bindHost?:     string;                              // default '127.0.0.1'
  environment?:  Record<string, string>;              // env for the SERVICE container
  volumes?:      Record<string, string | IVolumeMount>; // name → mount path | full spec
  command?:      string[];
  entrypoint?:   string[];
  user?:         string;
  healthCheck?:  ContainerHealthCheck;
  resources?:    ResourceLimits;
  restart?:      string;                              // default 'unless-stopped'
  shmSize?:      string;
  network?:      string | IDockerNetworkConfig;
  extraHosts?:   string[];                            // e.g. 'host.docker.internal:host-gateway'
  labels?:       Record<string, string>;
  variants?:     Record<string, Partial<IDockerServiceConfig>>;   // for networkMode
}
```

Notez que `volumes` est une **table de correspondance** (`name → path | spec`), et non un tableau,
et que l'environnement du conteneur est `environment` (et non `env`). Il n'y a pas de champ
`privileged` / `capabilities`.

### Limites de ressources des conteneurs {#container-resource-limits}

`docker.resources` s'applique aux conteneurs de services et aux applications Docker via
le même allocateur :

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Les tailles de mémoire utilisent les unités binaires de Docker. Une limite ou une réservation de RAM positive
doit être d'au moins 6 MiB ; une réservation ne peut pas dépasser une limite stricte non nulle. La
réservation est une cible souple, et non un plafond strict. Une mémoire ou un CPU nul supprime cette
limite ; cela ne configure pas le swap. Les valeurs de CPU doivent être finies, positives ou nulles et
exactement représentables en nano-CPU. Une taille de mémoire partagée nulle sélectionne la valeur par défaut
de Docker. Le paramètre de premier niveau `docker.shmSize`, lorsqu'il est présent, remplace
`docker.resources.shmSize`.

La validation s'exécute avant la création des réseaux, volumes ou conteneurs. Après la création,
Omnitron vérifie le `HostConfig` Docker réel, y compris les surcharges de quota CPU ;
une étiquette de spécification souhaitée ne prouve pas à elle seule que les limites sont appliquées. La même
observation participe à la réconciliation d'infrastructure et à l'adoption lors d'un transfert.

**Déploiements existants :** les versions antérieures pouvaient conserver des déclarations de ressources
sans les transmettre à Docker. La réconciliation signale désormais ces conteneurs comme
nécessitant une recréation, y compris les services à état. Inspectez le plan, les volumes
nommés, les épinglages d'images et les limites réelles avant une fenêtre de maintenance. Un transfert
de backend doit rejeter une infrastructure incompatible au lieu de l'accepter silencieusement ;
des identifiants de conteneurs de remplacement sont attendus lorsqu'une recréation est nécessaire. Les volumes
nommés existants sont réutilisés, mais le remplacement du conteneur interrompt le service.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Les volumes nommés sont créés à la demande et survivent aux redémarrages
de conteneurs. Les montages bind lisent les chemins de l'hôte tels quels.

## Fournisseur bare-metal {#bare-metal-provider}

Pour les piles `prod` (ou partout où vous ne souhaitez pas Docker), déclarez
des indications de provisionnement bare-metal. Elles indiquent à Omnitron comment
installer / localiser / valider le service sur l'hôte cible :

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

Pour un hôte externe que vous ne gérez pas, privilégiez un `serviceOverride` de pile
avec `external: { host, ports }` (voir ci-dessous) —
cela désactive le provisionnement et se contente de raccorder la connexion.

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

Il n'y a pas de couche de découverte de services ici (aucun fournisseur `consul` / `k8s`) —
la configuration bare-metal décrit l'installation et l'agencement sur disque.
Les points de terminaison externes actifs sont raccordés via `serviceOverrides.external`.

### Suivi des paquets hôtes {#tracking-host-packages}

Déclarez les dépendances hôtes sous la variante bare-metal qui les consomme. Par exemple, un service qui utilise un proxy Tor système peut suivre la version stable pour la distribution de l'hôte.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Le dépôt HTTPS facultatif sélectionne son canal binaire `<VERSION_CODENAME>/main`. Configurez-le sur le nœud avec une clé `Signed-By` à portée limitée. Sans dépôt, la politique APT de l'hôte sélectionne le candidat. Une dépendance systemd telle que `Requires=tor@default.service` ordonne les services et ne porte aucune contrainte de version de paquet.

`omnitron infra inspect <project>/<stack>` lit les index locaux et signale les versions installées et candidates, les blocages de paquets (`holds`) et les divergences de sources. Les administrateurs peuvent consulter les mêmes éléments sous **Stacks → Diagnose → Inspect hosts** dans la Console. Le provisionnement de pile actualise les listes de paquets dans un répertoire d'état APT privé non privilégié `0700` avant de résoudre les versions. L'aperçu répertorie toutes les nouvelles dépendances transitives. Le provisionnement vérifie à nouveau la sélection et refuse les suppressions, les rétrogradations, les modifications d'autres paquets installés ou un ensemble de dépendances modifié. Les scripts de maintenance des paquets peuvent redémarrer des services ; examinez donc une mise à niveau en direct dans une fenêtre de maintenance. Les vérifications de paquets s'exécutent lors de l'inspection et du provisionnement. Configurez une maintenance planifiée des correctifs sur l'hôte lorsque vous avez besoin de mises à jour entre les déploiements.

Pour les services bare-metal livrés sous forme d'archives vérifiées plutôt que de paquets de distribution, déclarez `binaryRelease` (`name`, `version`, `executables`, et `archives[arch]` par architecture avec `url`, `sha256` et `directory` facultatif). Le provisionnement vérifie le condensat de l'archive et extrait les exécutables sous `/opt/omnitron/binaries/<name>/<version>` à l'aide du vérificateur Python 3.9+ de l'hôte.

Le préréglage Docker `tor` possède un cycle de vie de paquets distinct. Son point d'entrée Alpine 3.24 résout Tor à partir de la branche stable au démarrage, y compris lorsque le conteneur dispose déjà d'un paquet installé. Les processus en cours d'exécution conservent leurs binaires actuels jusqu'à leur redémarrage. Inspectez le proxy système et la passerelle onion indépendamment.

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
  healthCheck?: { completedAt: string; exitCode: number };
  startedAt?:  string;
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` affichent ces informations.

L'état de santé est une sonde Docker actuelle uniquement tant que le conteneur est `running`. Un conteneur arrêté,
en pause ou en cours de redémarrage rapporte son statut de cycle de vie et `health: none` ;
la sonde enregistrée par Docker lors de son exécution précédente n'est pas réutilisée comme verdict actuel.
`startedAt` et `healthCheck` (`{ completedAt, exitCode }`) ne sont renseignés sur
`IStackInfraStatus['services'][name]` que lorsque le conteneur est `running`,
que `exitCode` est un entier sûr et qu'une comparaison à la nanoseconde confirme
`completedAt >= startedAt` — les sondes provenant d'une incarnation antérieure du conteneur sont
ignorées, même au sein de la même milliseconde. `healthCheck` est une métadonnée de diagnostic
pour la dernière sonde native terminée (distincte du `health` agrégé, et elle
peut se répéter d'une interrogation à l'autre tant qu'aucune nouvelle sonde ne s'est terminée).
Les échecs de sortie, les arrêts OOM et leurs raisons restent disponibles dans `error`. Cette même
lecture alimente la CLI, la Console et la topologie.

## Boucle de réconciliation {#reconcile-loop}

Un réconciliateur périodique s'exécute à l'intérieur du démon :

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

Le réconciliateur s'exécute toutes les 30 s, ainsi qu'à la demande (`omnitron infra up` /
`infra down`).

### Application des déclarations modifiées {#applying-changed-declarations}

Après relecture de la configuration d'un projet, le démarrage de sa pile arrêtée ou en échec
résout à nouveau la déclaration d'infrastructure actuelle. Le gestionnaire local et
le nœud récepteur appliquent ce plan via le même chemin de provisionnement. Un observateur
existant est réutilisé ; sa première déclaration n'est pas un cache permanent. Le démarrage d'une
pile déjà en cours d'exécution reste idempotent et ne déploie pas les changements de configuration.

Une modification d'image, d'environnement, de montage, de commande ou de contrôle de santé natif passe par
la réconciliation de spécification normale. Seuls les conteneurs concernés sont recréés ;
les services inchangés conservent leurs identités natives. Les volumes nommés restent en place.
La modification de la configuration d'une base de données ou d'un bucket invalide son résultat de disponibilité précédent, même
si la spécification du conteneur est inchangée, et la configuration requise doit réussir à nouveau.
Le remplacement d'un conteneur peut interrompre le service concerné : planifiez cette interruption
et vérifiez la compatibilité des données et du schéma avant d'appliquer une déclaration modifiée.

Le candidat complet est résolu avant de remplacer la définition précédente.
Les balayages de santé antérieurs, la réconciliation native et le nettoyage des points de terminaison se drainent d'abord.
Un provisionnement concurrent, un arrêt, une actualisation de propriété ou un transfert de backend ne peuvent pas
acquitter silencieusement une opération conflictuelle pour la même pile. Une nouvelle tentative échouée conserve
l'observateur et l'état souhaité accepté pour diagnostic et relance. Une résolution invalide
laisse la définition précédente intacte.

La suppression d'une déclaration libère son observateur ; elle ne supprime **pas** ce
conteneur ni ses données. La suppression explicite nécessite toujours le chemin d'arrêt examiné habituel
pour les ressources détenues par la pile. L'actualisation de propriété dédiée uniquement à la surveillance reste également
séparée : elle ne peut pas modifier la spécification d'un conteneur conservé.

Exécutez `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
depuis `apps/omnitron` après compilation pour exercer la reconfiguration native, la nouvelle tentative
idempotente et l'arrêt/démarrage examiné avec une sentinelle de volume conservée. Le jeu de test utilise
deux conteneurs isolés issus de `alpine:3.24` en cache, ne publie aucun port et ne supprime
que ses propres conteneurs et son volume temporaire après vérification.

### Un conteneur que vous avez arrêté revient {#a-container-you-stopped-comes-back}

C'est la situation que les opérateurs rencontrent en premier et qu'il est facile de confondre avec
autre chose. **Un service déclaré qui n'est pas en cours d'exécution est redémarré
en un battement** — jusqu'à 30 secondes après que vous l'avez arrêté, `docker stop`
semble annulé. Le démon journalise `Service not running — auto-restarting`.

Il est bon de le savoir avant d'essayer de reproduire une panne sur
l'infrastructure : `docker stop sample-dev-redis` ne dure que jusqu'au prochain
battement de réconciliation, au lieu de maintenir le service arrêté. Le propre `RestartCount` du conteneur
reste à `0` — ce n'est pas Docker qui l'a fait — tandis que `StartedAt` change, ce qui vous permet de
distinguer cela d'une politique de redémarrage Docker. Pour maintenir un service arrêté, arrêtez-le
via `omnitron infra down` (qui est une intention déclarée, et non une dérive que le
réconciliateur corrige), ou exécutez un conteneur jetable que le démon ne gère pas.

### Quand il cesse d'essayer {#when-it-stops-trying}

Un échec de redémarrage déclenche un délai exponentiel : 30 secondes, doublant jusqu'à un plafond
de 15 minutes. La récupération d'un conteneur en cours d'exécution **non sain** (`unhealthy`) utilise le même délai
et compte chaque tentative de recréation, y compris une création réussie dont le nouveau
conteneur n'est pas devenu sain. `starting`, un état de santé inconnu et un appel de création réussi
n'établissent pas la récupération. Un conteneur en cours d'exécution observé comme `healthy`
(ou ne déclarant aucune sonde native), sans configuration requise en échec, réinitialise le délai.
Le délai d'attente reste visible dans le journal de diagnostic du démon.

La récupération d'un conteneur non sain exige toutes les conditions suivantes :

- Des sondes Docker différentes, terminées et en échec pour le même identifiant complet de conteneur et
  `StartedAt` ; la relecture d'un résultat mis en cache ne compte pas comme un autre échec.
- Au moins 60 secondes depuis la première observation valide de cette incarnation non saine,
  avec un nouvel échec à l'échéance ou après celle-ci.
- Une dernière sonde datant d'au plus 60 secondes, non datée dans le futur ni avant le
  démarrage actuel du conteneur. Des preuves natives manquantes ou invalides laissent le
  conteneur en place et journalisent la raison pour laquelle la récupération attend.
- Un délai de nouvelle tentative expiré et une inspection native fraîche immédiatement avant
  la suppression. Un conteneur rétabli, redémarré ou remplacé annule cette décision.

L'état `restarting` propre à Docker est laissé à sa politique de redémarrage native. La récupération automatique
de santé et le provisionnement ordinaire utilisent le même verrou de mutation par conteneur,
et tous deux se drainent avant que la propriété de surveillance ne soit transférée. Seul l'identifiant
natif exact portant les étiquettes d'allocation Omnitron correspondantes peut être supprimé. La sortie de commande de la sonde
est exclue de `healthCheck` ; les métadonnées ne contiennent que l'heure d'achèvement
et le code de sortie, afin qu'aucune sortie de commande ne puisse fuiter via ce champ de diagnostic.

Le transfert de backend conserve les preuves d'échec natives et les délais de nouvelle tentative. L'importation d'un
instantané plus ancien démarre une nouvelle fenêtre de confirmation : les compteurs d'interrogations historiques ne peuvent pas
prouver des échecs distincts. Un retour arrière vers un backend plus ancien restaure la politique de récupération
de cette version ; il ne conserve pas les garanties de sécurité plus récentes.

Pour vérifier les véritables horodatages de sonde de Docker et le délai de grâce écoulé, exécutez
`node test/runtime/native-health-recovery.mjs dist` depuis `apps/omnitron` après
compilation. Il utilise une image `alpine:3.24` en cache dans un seul conteneur jetable avec
0,25 CPU, 32 MiB de mémoire, sans réseau, ports ni volumes. Il observe l'échec réel
et la récupération pendant au moins 60 secondes, puis ne supprime que son propre conteneur.

## Nettoyeur de points de terminaison fantômes {#phantom-endpoint-janitor}

Les applications qui plantent ou sont supprimées laissent derrière elles des
injections de variables d'environnement obsolètes dans le magasin d'état. Le
nettoyeur fantôme les balaie :

- Les points de terminaison référencés uniquement par des applications
  supprimées → marqués comme fantômes.
- Les points de terminaison fantômes plus anciens que la fenêtre de rétention
  sont supprimés du magasin d'état.
- Les conteneurs Docker sous-jacents ne sont pas supprimés sauf demande
  explicite (l'opérateur peut souhaiter conserver les données).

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

La chaîne avant `:` est le nom logique utilisé dans les modèles ;
`{ secret: 'X' }` fait référence à une clé dans le magasin de secrets chiffré
du démon (`omnitron secret set X ...`). Les secrets sont résolus **au moment
de l'injection** — jamais écrits sur disque.

## Vérifications d'état par service {#health-checks-per-service}

Une vérification d'état est une paire discriminée unique `{ type, target }`,
et non un ensemble de blocs de sonde imbriqués :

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
    auth?: { user: string; password: string };
    boundedProbe?: boolean;          // opt-in: exec curl budgeted inside Docker timeout
    requireResult?: boolean;         // requires boundedProbe + curl 8.4+ + jq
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

Quatre types de sonde — `http`, `tcp`, `command` et `jsonrpc` (pour les démons
JSON-RPC 2.0 et les nœuds RPC). Le verrou d'infrastructure les utilise pour
décider quand libérer le verrou de démarrage des applications dépendantes.

### Sondes JSON-RPC bornées et comptes de sonde privés {#bounded-jsonrpc-probes}

Les vérifications d'état JSON-RPC conservent leur commande `CMD-SHELL` et leur
`containerSpecHash` existants, sauf si vous activez `boundedProbe: true` (un
`docker.healthCheck` explicite a toujours la priorité). L'activation ou la
désactivation de `boundedProbe` modifie la vérification d'état Docker immuable
et nécessite un remplacement de conteneur validé dans les deux sens
(`--infrastructure preserve` refuse les divergences de spécification) :

- **Délais budgétés et options `curl` sûres :** Nécessite un `timeout` Docker
  externe `>= 2ms` (`'10s'` par défaut). Omnitron budgète le temps de transfert
  total à 80 % du délai Docker et le délai de connexion à la moitié de celui-ci
  jusqu'à `2s` (min. `1ms` ; par ex. `10s` → `2s` de connexion, `8s`
  `--max-time`) et exécute `curl -q -sf --globoff --noproxy '*'` (désactivant
  `.curlrc`, les proxys et le globbing d'URL). Sans `requireResult`, il
  remplace le shell externe par `exec curl ... --output /dev/null`.
- **Validation JSON-RPC 2.0 stricte (`requireResult: true`) :** Nécessite
  `boundedProbe: true`, `curl` 8.4+ et `jq` dans le conteneur. Plafonne la
  taille de réponse à `--max-filesize 65536` (64 Kio) et vérifie un code de
  sortie curl `0`, un statut HTTP `200`, ainsi qu'un unique objet JSON-RPC 2.0
  (`jsonrpc == "2.0"`, `id == "health"`, aucun champ `error`, `has("result")`,
  `.result != null` — `false` et `0` sont valides — et des nombres finis).
  L'absence de `jq` fait échouer la sonde ; le corps et les erreurs d'analyse
  sont ignorés afin que la sortie de la sonde ne puisse pas fuiter.
- **Identifiants de sonde approvisionnés depuis le coffre (`probeNetrcFile` / `probeNetrcAuth`) :**
  Approvisionnez ou renouvelez les identifiants avec
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  qui écrit `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` dans un
  répertoire `0700`). Montez le **répertoire parent** en lecture seule
  (`readonly: true`, jamais un montage direct de fichier, qui fige l'ancien
  inode lors des rotations atomiques) dans `docker.volumes`, puis définissez
  `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true`, et omettez `auth`
  en ligne. Les démons authentifiés par cookie nécessitent une commande
  `command` ou un `docker.healthCheck` personnalisé.

## Intégration de la passerelle API {#api-gateway-integration}

Lorsque `gateway` est configuré (prédéfini ou personnalisé), Omnitron
matérialise une configuration OpenResty à partir de votre `configDir` et des
tables de routage upstream générées automatiquement. C'est
`gateway-generator.ts` qui s'en charge.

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

Cela signifie que le processus de votre application peut changer de port sans
modifier la configuration nginx rédigée par l'opérateur — la table upstream
générée pointe toujours vers l'emplacement actuel. Définissez
`GATEWAY_UPSTREAM_TRANSPORT=unix` lors du routage vers des sockets de domaine
Unix locaux ; Omnitron n'ouvre de règles de pare-feu TCP conditionnelles sur
l'hôte que lorsque des upstreams TCP les nécessitent.

## Ingress public géré par l'hôte {#host-owned-public-ingress}

Pour les hôtes Linux de production multi-locataires, `OmnitronInfra` possède un
conteneur OpenResty public indépendamment des piles applicatives et des
redémarrages du démon. Il porte des labels dédiés `omnitron.host-ingress.*` et
omet délibérément les labels `omnitron.managed`, de projet et de pile afin que
les démontages de pile et les `infra down` ordinaires ne le sélectionnent
jamais. L'état et les instantanés immuables de certificats privés résident dans
`~/.omnitron/host-ingress` (à sauvegarder avec des permissions restrictives) ;
la publication utilise `--pull never` sur une image épinglée par condensat
`@sha256:...`, un verrou Linux `flock` et des limites de conteneur bornées
(`1` worker, `1` CPU, `256 Mio` de RAM, `64` PID, `64 Mio` de tmpfs).

Configurez l'hôte une seule fois (les paramètres sont immuables après
configuration ; l'écouteur de contrôle se lie uniquement à `127.0.0.1`) :

```bash
omnitron --json infra ingress configure host.json
```

`host.json` spécifie `image` (`openresty/openresty@sha256:...`), `httpPort`,
`httpsPort`, `controlPort`, `certificateRoot` et `proxyPolicy`
(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }`
ou `{ "mode": "direct", "trustedCidrs": [] }`). Les hôtes HTTP inconnus et les
SNI TLS inconnus sont rejetés.

Les applications publient des routes via des générations compare-and-swap
indexées par le triplet propriétaire complet `(project, stack, app)`
(`expectedGeneration: null` uniquement lors de la première publication ; les
upstreams sont restreints aux littéraux `127.0.0.1` ou `::1` ; `maxBodyBytes`
vaut `16 Mio` par défaut dans des bornes de `1–128 Mio`) :

| Commande | Effet |
| -------- | ----- |
| `omnitron --json infra ingress status` | Statut en lecture seule : `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Vérification d'admission en lecture seule (propriété, ports réservés, schéma, correspondance SAN/clé du certificat ; rapporte `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Préparation immuable + véritable `nginx -t` sans modifier `current` (`nativeConfigValidated: true`, retourne `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Publication atomique par lien symbolique + acquittement de génération sur loopback (prend en charge `preparedOwnerRevision` et le `takeover` initial hérité) |
| `omnitron --json infra ingress remove <manifest>` | Supprime un propriétaire `(project, stack, app)` tout en conservant les autres locataires intacts |
| `omnitron --json infra ingress restore <manifest>` | Restaure un propriétaire vers `fromGeneration` sous garde de `expectedGeneration` + `expectedOwnerRevision` sans affecter les autres locataires |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Annule la bascule initiale de séquence 1 d'une origine héritée avant qu'un deuxième locataire ne rejoigne |
| `omnitron --json infra ingress recover` | Termine ou annule un journal de publication ou de prise en charge interrompu après un plantage |

Pour placer un locataire en maintenance pendant un déploiement sans perturber
les autres locataires, préservez ses domaines, son TLS et ses `reservedPorts`,
et remplacez ses emplacements par `[{ "path": "/", "deny": 503 }]` (renvoie
`503`, `Retry-After: 60`, `Cache-Control: no-store`). Pour la migration initiale
depuis une origine en réseau hôte détenue par l'application, fournissez un
descripteur `takeover` (`containerId`, `containerName`, `expectedLabels` et
sonde de certificat feuille DER épinglée `certificateSha256`) lors du premier
`validate`/`apply` ; `stack start --infrastructure preserve --dry-run` suit le
prédécesseur vérifié sous `retainedIngress`. Voir
[HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-INGRESS.md).

## Liaisons d'infrastructure conservées {#retained-infrastructure-bindings}

Lors de la migration d'une pile hors d'une infrastructure héritée gérée par
l'hôte (`postgres`, `minio`, `nominatim`), `OmnitronRetainedBindings`
(`omnitron retained-bindings`) s'exécute sur le socket Unix local comme un
protocole de dépositaire explicite utilisant un scellement bilatéral
Ed25519 + X25519 ECDH-ES/A256GCM :

| Commande | Effet |
| -------- | ----- |
| `omnitron retained-bindings identity` | Affiche l'identité de clé publique du dépositaire pour le scellement bilatéral |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Approuve un ticket de liaison héritée examiné par rapport au condensat exact de sa déclaration |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Scelle ou applique une capsule de liaison approuvée vers un nouveau fichier de sortie |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Révoque un ticket de liaison précédemment approuvé |

## Interface CLI {#cli-surface}

| Commande | Effet |
| -------- | ----- |
| `omnitron infra up` | Approvisionne toute l'infrastructure |
| `omnitron infra down` | Arrête et supprime les conteneurs autonomes gérés par leurs identifiants Docker observés. Leurs volumes sont conservés. L'option héritée `--volumes` renvoie une erreur. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventaire local de l'hôte ou conteneurs observés et configuration de la pile sélectionnée |
| `omnitron infra logs [service] [-f] [-n N]` | Suit les journaux du conteneur |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Ouvre le shell PostgreSQL de la pile locale ou exécute une requête SQL une fois. La commande renvoie le code de sortie du client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Ouvre le shell Redis de la pile locale ou exécute une commande Redis dans la base de données sélectionnée. |
| `omnitron infra migrate [app] [--dry-run]` | Résout et exécute les scripts de migration des paquets de l'espace de travail dans l'ordre des dépendances. Utilisez `--dry-run` pour inspecter les paquets. |
| `omnitron infra reset --yes` | Recrée les conteneurs autonomes gérés et réutilise leurs volumes existants. |

Lorsque plusieurs piles disposent du même service sur un même hôte,
sélectionnez explicitement la pile propriétaire. La CLI associe les labels de
projet et de pile et ouvre le conteneur inspecté par son identifiant. Une base
de données d'application ciblée manquante termine la commande sur une erreur.
Pour une pile distante, ouvrez un terminal sur son nœud et exécutez-y la
commande.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Référence complète : [CLI / Infrastructure](./cli.md#infrastructure).

## Modes de défaillance {#failure-modes}

| Symptôme | Cause | Correctif |
| -------- | ----- | --------- |
| Application bloquée sur « waiting for infrastructure » | Service critique défaillant ou en dépassement de délai | `omnitron infra status` pour vérifier ; augmentez `startupTimeout` |
| `omnitron infra up` signale une collision de port | Deux piles se disputent le même port | Utilisez `portOffsets` dans les paramètres de la pile |
| Le réconciliateur recrée sans cesse un conteneur | L'image a changé mais le cache est obsolète | `docker pull` ou `omnitron infra reset` |
| Variables d'environnement fantômes dans l'application | Ancienne déclaration de service non nettoyée | Le nettoyeur fantôme gère cela automatiquement ; réexécutez après la fenêtre de rétention |
| La vérification d'état réussit mais l'application ne peut pas se connecter | Pare-feu réseau / incompatibilité de réseau Docker | Vérifiez que le conteneur est sur le bon réseau ; consultez `omnitron infra logs <service>` |

## Anti-modèles {#anti-patterns}

- **Coder en dur `DATABASE_URL` dans le code de l'application.** Tout l'intérêt
  du sous-système est de l'injecter. Lisez `process.env.DATABASE_URL`.
- **Omettre `critical: true` sur les services essentiels.** Sans cela,
  l'application démarre avant que la base de données ne soit prête et plante
  brutalement. La valeur par défaut est `true` ; laissez-la.
- **Partager une instance `redis` entre dev et staging sans décalages de base.**
  Les espaces de clés entrent en collision. Utilisez `portOffsets` et
  `redisDbOffset`.
- **Utiliser la réinitialisation de conteneur pour vider une base de données.**
  La réinitialisation conserve les volumes nommés. Utilisez la procédure de
  maintenance validée propre à la base de données pour modifier son contenu.
- **Intégrer des secrets en littéraux dans les modèles de variables
  d'environnement.** Utilisez le modèle `${secret:X}` ; le démon déchiffre au
  moment de l'injection.
- **Contourner le résolveur pour écrire un fichier Docker Compose à la main.**
  Les dérives par rapport à `omnitron.config.ts` provoquent des recréations en
  boucle du réconciliateur.

## État de préparation avant le provisionnement {#readiness-before-provisioning}

Utilisez `omnitron stack diagnose <project> <stack>` ou **Stacks → Diagnose** avant de
démarrer un environnement. Il s'agit d'une observation, et non d'une exécution à blanc
des hooks applicatifs. Cette commande résout le plan d'infrastructure local à l'aide du même
résolveur que le provisionnement, sans réserver de ports ni enregistrer de nouveau propriétaire.

Les exigences de base de données et de bucket inférées automatiquement sont conservées même en cas de
surcharge explicite du port ou des identifiants. Des déclarations conflictuelles pour un même conteneur
entraînent le rejet du plan au lieu de retenir silencieusement la spécification de la première application.
Un préréglage de service invalide fait échouer la résolution plutôt que de se rabattre sur un autre
plan hérité. Consultez les [rapports de préparation de la Console](./console.md#stacks) pour en connaître la couverture et
les [codes de sortie de la CLI](./cli.md#stack-management) pour l'automatisation.

## Voir aussi {#see-also}

- [Configuration](./configuration.md) — où réside `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Référence des services](./services-reference.md) — méthodes de `OmnitronInfra`
- [Architecture](./architecture.md#infrastructure-subsystem) — où cela s'intègre
