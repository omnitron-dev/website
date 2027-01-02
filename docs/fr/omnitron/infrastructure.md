---
sidebar_position: 8
id: "fr/omnitron/infrastructure"
slug: "/fr/docs/omnitron/infrastructure"
title: "Gestion de l'infrastructure"
description: "Provisionnement déclaratif de conteneurs Postgres, Redis, S3 et personnalisés."
locale: "fr"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "57c167dc2c131654"
---

# Infrastructure {#infrastructure}

Omnitron traite l'infrastructure comme des **dépendances déclaratives de
vos applications**. Une application déclare ce dont elle a besoin (une base de données Postgres,
une instance Redis, un démon blockchain personnalisé, n'importe quoi). La
stack propriétaire provisionne les services manquants, résout les paramètres de connexion et
les injecte au démarrage de l'application. Une allocation de nœud ou une stack gérée en externe utilise
des paramètres de connexion explicites sans provisionner une autre copie de ces services.

Utilisez l'[espace de travail de topologie](./topology.md) pour inspecter les placements et les liaisons.
La réparation inter-nœuds, le placement tenant compte des ressources et la récupération des données suivent la
[conception du plan de contrôle](./resilient-control-plane.md) ; le seul provisionnement d'un conteneur
n'implémente pas ces garanties.

Vérifié par rapport à `apps/omnitron/src/infrastructure/` :

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — service orchestrateur
- `service-resolver.ts` — choisit le bon fournisseur par stack
- `container-runtime.ts` — fournisseur Docker
- `stack-infra-manager.ts` — cycle de vie par stack
- `server-registry.ts` — registre de connexions bare-metal
- `config-normalizer.ts` — validation de schéma
- `host-ingress.service.ts` — cycle de vie de l'ingress hôte partagé
- `host-ingress-config.ts` — configuration de la passerelle hôte
- `infrastructure-gate.ts` — barrière de disponibilité (bloque le démarrage de l'application jusqu'à ce que les dépendances soient saines)
- `phantom-endpoint-janitor.ts` — nettoyage des résolutions obsolètes
- `presets/` — préréglages intégrés (postgres, redis, minio, openresty, tor)
- `runtime/` — contrats d'exécution des fournisseurs
- `types.ts` — types publics
:::

## Deux niveaux de déclaration {#two-layers-of-declaration}

| Niveau | Ce que vous déclarez | Où |
| ------ | -------------------- | -- |
| **Écosystème** | Les services qui existent pour l'ensemble du projet | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Application** | Ce dont cette application spécifique a besoin | `config/default.json` → `omnitron: { ... }` |

La couche écosystème indique « nous exécutons Postgres sur le port 5432 avec ces
bases de données » ; la couche application indique « j'ai besoin d'accéder à la base de données `main`
avec ces variables d'environnement ». Le résolveur relie les deux.

## Propriété de l'infrastructure {#infrastructure-ownership}

La découverte des dépendances indique ce dont une application a besoin. Elle n'accorde pas à chaque
nœud la permission de provisionner cette dépendance ni d'exécuter ses migrations. Le champ
`infrastructureOwnership` d'une stack déclare cette responsabilité :

| Mode | Responsabilité |
| --- | --- |
| `stack` (par défaut) | La stack fusionne les exigences découvertes avec les déclarations d'infrastructure, provisionne les services et gère leurs migrations |
| `controller` | Une allocation de nœud locale générée démarre les applications à l'aide des paramètres de connexion fournis par le contrôleur ; son `managedOrigin` identifie le projet/la stack source |
| `external` | La stack démarre les applications sur des services existants configurés explicitement ; un opérateur externe gère le provisionnement et les migrations |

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

Le contrôleur reste responsable de l'infrastructure de la stack source. Le redémarrage de
son allocation de nœud ne doit pas réinterpréter les exigences applicatives comme de nouveaux
conteneurs `sample/deployed`, substituer des points de terminaison de base de données/Redis par défaut ni réexécuter
les migrations. L'allocation générée conserve la configuration applicative résolue
et sa liaison source explicite. Cela régit les étapes de provisionnement et de migration
d'Omnitron ; les hooks de démarrage appartenant à l'application suivent toujours la propre
configuration de l'application et doivent respecter la même politique de propriété.

Les modes sans propriété ne s'appliquent qu'aux allocations d'applications locales, et non à la stack
distante ou de cluster du contrôleur. Ils rejettent les déclarations d'infrastructure au niveau de la stack et
`serviceOverrides`, et ignorent les valeurs par défaut de l'écosystème appartenant à d'autres stacks ;
fournissez explicitement les connexions applicatives. Une stack propriétaire
peut toujours utiliser des surcharges externes par service lorsque seules certaines dépendances
sont externes. Les diagnostics de propriété distinguent ces cas d'un démon Docker
indisponible. La disponibilité externe reste **inconnue** tant que l'accessibilité du point de terminaison,
les identifiants et le schéma ne sont pas vérifiés par des contrôles appropriés ; ignorer le provisionnement
ne prouve pas qu'une base de données est prête.

Une actualisation de la propriété peut libérer des moniteurs en processus obsolètes lorsqu'une stack cesse d'être
propriétaire. Elle n'arrête ni ne supprime les conteneurs, ne modifie pas les volumes et n'exécute pas les migrations.
Une ancienne allocation comportant `managedOrigin` mais aucun mode de propriété explicite échoue
par défaut (fail-closed) jusqu'à sa migration. Une ancienne configuration générée non liée ne peut pas être identifiée
à partir de son nom ; elle nécessite une liaison source auditée et un runtime compatible. Le nouveau
générateur ne corrige pas rétroactivement les nœuds en cours d'exécution.

Un arrêt de maintenance avec `--keep-infrastructure` conserve également une politique durable de
préservation. Le démarrage avec préservation examiné revérifie les ressources natives existantes
sans provisionner ni réexécuter la configuration et les migrations. Les démarrages simples
et le démarrage automatique ne peuvent pas contourner cette politique. Suivez la [revue de démarrage avec préservation](./cli.md#restart-with-preserved-infrastructure)
lors de la reprise de la version conservée ; ne choisissez une réconciliation examinée séparément
que lorsque ces modifications sont voulues.

## La disponibilité inclut la configuration requise des services {#readiness-includes-required-service-setup}

Un conteneur en cours d'exécution, une sonde de santé native réussie et une configuration de service terminée
sont des faits distincts. Omnitron conserve les trois. Un préréglage doté de `postProvision` doit
se terminer avec succès avant que l'infrastructure ne devienne prête. La création de bases de données PostgreSQL
et les extensions requises, ainsi que la création de buckets MinIO avec l'accès anonyme
désactivé, sont des étapes de configuration requises. Un succès partiel ne permet pas à la stack de se signaler
prête ; le diagnostic identifie la déclaration en échec.

Utilisez `omnitron infra status --stack <project>/<stack>` ou `omnitron stack status
<project> <stack>` pour consulter l'état de la configuration et sa raison. Console affiche les mêmes éléments
dans Containers et dans l'infrastructure de la stack. La colonne de santé Docker reste le résultat de la sonde
native ; elle peut afficher `healthy` à côté d'une configuration en échec. `pending` signifie que la configuration n'est
pas terminée, `ready` confirme l'achèvement pour la génération de conteneur observée,
et `failed` inclut sa raison. Une observation de configuration absente n'est **pas vérifiée** ;
un démon plus ancien ou une liste uniquement native ne peut pas prouver que la configuration a réussi. Lorsque le
démon local est indisponible, `infra status` sans portée étiquette les données uniquement natives.

Sans `--stack`, l'inventaire couvre cette machine. Avec `--stack example/dev`,
le contrôleur résout le projet et la stack publics, puis sélectionne les conteneurs locaux
à l'aide de leurs étiquettes de propriété enregistrées. Pour une stack distante ou en cluster, la réponse
provient de ses nœuds. Un nœud qui signale zéro service est identifié séparément
d'un nœud qui n'a pas transmis son inventaire. Une couverture incomplète par nœud renvoie
un code de sortie non nul et conserve les lignes des nœuds ayant répondu. Si le contrôleur
ne peut pas résoudre la stack demandée, la commande signale l'échec.

Une configuration en échec est relancée avec un délai exponentiel borné tant que la santé native le permet. Cela
ne redémarre pas un conteneur autrement sain. Une nouvelle identité de conteneur, une heure de redémarrage
ou des déclarations de configuration modifiées invalident la confirmation précédente. La passation du backend
préserve les observations ; l'interrogation native ne peut pas effacer une configuration en échec. Un
backend plus ancien n'applique pas ces nouveaux diagnostics de configuration après un retour arrière.

Les hooks de préréglage personnalisés doivent être idempotents et lever une exception en cas d'échec d'une étape requise.
Les extensions PostgreSQL doivent exister dans l'image sélectionnée. Les nouvelles tentatives de configuration MinIO rétablissent
`anonymous=none` même pour un bucket créé par une configuration plus ancienne. Les erreurs de configuration
utilisent les diagnostics Titan et masquent les identifiants de service connus avant de tronquer le texte.
Un résultat de disponibilité d'infrastructure n'atteste pas des migrations de schéma applicatives,
des services externes ni de la santé applicative de bout en bout ; ceux-ci disposent de vérifications distinctes.

Le test de régression natif `node test/runtime/preset-readiness.mjs dist` (depuis
`apps/omnitron` après compilation) nécessite les images de préréglage PostgreSQL et MinIO en cache.
Il crée uniquement des conteneurs privés sans réseau ni ports publiés, avec un CPU/une mémoire bornés
et des données stockées en mémoire, puis supprime exactement ces conteneurs par la suite.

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

Deux formes prises en charge par entrée :

- **Raccourci de préréglage** — `{ preset: 'postgres', config?: {...} }`. Le
  registre de préréglages le développe en un `IServiceRequirement` complet.
- **Exigence complète** — objet `IServiceRequirement` direct pour
  les services personnalisés.

### Préréglages intégrés {#built-in-presets}

| Préréglage | Type | Ports par défaut | Notes |
| ---------- | ---- | ---------------- | ----- |
| `postgres` | base de données | `5432` | Extensions, bases de données et version configurables |
| `redis` | cache | `6379` | Politique maxmemory configurable |
| `minio` | stockage | `9000` (API), `9001` (console) | Buckets, quota, public/privé |
| `openresty` | passerelle | `8080` | Monte `configDir`, Lua rechargeable à chaud |
| `tor` | démon | configurable | Prise en charge des services cachés |

Les préréglages sont versionnés : monter la version d'omnitron peut modifier
les valeurs par défaut des préréglages, mais chaque projet épingle sa propre configuration d'écosystème.

### Format historique {#legacy-shape}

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

Le résolveur fusionne cela avec la déclaration au niveau de l'écosystème
et produit l'injection de variables d'environnement par application.

### Raccourcis booléens {#shorthand-booleans}

| Déclaration | Effet |
| ----------- | ----- |
| `"database": true` | Crée automatiquement une base de données pour cette application dans le Postgres partagé ; injecte `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Indication de dialecte (l'architecture de préréglages prend en charge d'autres options ; seul `postgres` est intégré aujourd'hui) |
| `"redis": true` | Attribue automatiquement un index de base Redis dans le conteneur Redis partagé ; injecte `REDIS_URL` |
| `"s3": true` | Bucket par défaut sur le MinIO partagé (construit depuis le Dockerfile MinIO fourni sauf si épinglé via `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket nommé avec quota |

`database.dedicated` et `redis.dedicated` existent sur l'interface TypeScript pour une compatibilité future mais **ne sont pas lus** par le résolveur — chaque application d'une stack partage un conteneur PostgreSQL (bases de données distinctes) et un conteneur Redis (index de base distincts). Utilisez une stack distincte ou un hôte `serviceOverrides.external` explicite lorsqu'une application nécessite un serveur isolé.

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

### Gabarits de variables d'environnement {#env-variable-templating}

Les valeurs `env` prennent en charge trois espaces réservés de gabarit :

| Gabarit | Résolu en |
| ------- | --------- |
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

Définissez `networkMode` au niveau de la stack ou via une variable d'environnement ; le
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

La **barrière d'infrastructure** (`infrastructure-gate.ts`) bloque le démarrage de
l'application jusqu'à ce que chaque service `critical: true` soit sain. Les services
non critiques sont traités au mieux (best-effort).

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

Format de `IServiceOverride` :

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — désactive le provisionnement, pointe vers un
  serveur existant.
- `docker: { ... }` — surcharge la configuration Docker.
- `bareMetal: { ... }` — surcharge la configuration bare-metal.
- `startupTimeout?: number` — surcharge le délai maximal de disponibilité au démarrage (ms).
- `disabled: true` — ignore entièrement ce service pour cette stack.

Les surcharges peuvent également être limitées à une application à l'aide de clés
`<appName>/<serviceName>` :

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Fournisseur Docker {#docker-provider}

Docker est le fournisseur par défaut pour les stacks `dev` / `test`. Le fournisseur :

1. Télécharge l'image (si elle n'est pas présente localement).
2. Crée le réseau de conteneurs s'il est absent.
3. Démarre le conteneur avec les ports / volumes / variables d'environnement déclarés.
4. Interroge le healthcheck de Docker jusqu'à ce qu'il soit sain (ou jusqu'à `startupTimeout`).
5. Remonte `ContainerState` au résolveur.

Le cycle de vie des conteneurs est réconcilié : le fournisseur vérifie périodiquement que les services déclarés correspondent aux conteneurs en cours d'exécution. Les conteneurs qui ont dérivé sont redémarrés ; les conteneurs orphelins sont supprimés.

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

Notez que `volumes` est une **map** (`name → path | spec`), et non un tableau, et que l'environnement du conteneur est défini via `environment` (et non `env`). Il n'y a pas de champ `privileged` / `capabilities`.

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

Les tailles de mémoire utilisent les unités binaires de Docker. Une limite ou une réservation de RAM positive doit être d'au moins 6 Mio ; une réservation ne peut pas dépasser une limite stricte non nulle. La réservation est une cible souple, et non un plafond strict. Une valeur nulle pour la mémoire ou le CPU supprime cette limite ; cela ne configure pas le swap. Les valeurs de CPU doivent être finies, positives ou nulles, et exactement représentables en nano-CPU. Une taille de mémoire partagée nulle sélectionne la valeur par défaut de Docker. Lorsqu'elle est présente, la propriété de premier niveau `docker.shmSize` remplace `docker.resources.shmSize`.

La validation s'exécute avant la création des réseaux, des volumes ou des conteneurs. Après la création, Omnitron vérifie le `HostConfig` Docker réel, y compris les surcharges de quota CPU ; une simple étiquette de spécification souhaitée ne prouve pas à elle seule que les limites sont appliquées. Cette même observation participe à la réconciliation de l'infrastructure et à l'adoption lors d'un transfert de relais.

**Déploiements existants :** les versions antérieures pouvaient conserver des déclarations de ressources sans les transmettre à Docker. La réconciliation signale désormais ces conteneurs comme nécessitant une recréation, y compris pour les services avec état. Inspectez le plan, les volumes nommés, les épinglages d'images et les limites réelles avant une fenêtre de maintenance. Un transfert de backend doit rejeter une infrastructure discordante au lieu de l'accepter silencieusement ; des identifiants de conteneurs de remplacement sont attendus lorsqu'une recréation est nécessaire. Les volumes nommés existants sont réutilisés, mais le remplacement du conteneur interrompt le service.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Les volumes nommés sont créés à la demande et survivent aux redémarrages des conteneurs. Les montages bind lisent directement les chemins de l'hôte tels quels.

## Fournisseur bare-metal {#bare-metal-provider}

Pour les stacks `prod` (ou partout où vous ne souhaitez pas utiliser Docker), déclarez des indications de provisionnement bare-metal. Celles-ci indiquent à Omnitron comment installer, localiser et valider le service sur l'hôte cible :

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

Pour un hôte externe que vous ne gérez pas, privilégiez un `serviceOverride` de stack avec `external: { host, ports }` (voir ci-dessous) : cela désactive le provisionnement et se contente de raccorder la connexion.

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

Il n'y a pas de couche de découverte de services ici (aucun fournisseur `consul` / `k8s`) : la configuration bare-metal décrit l'installation et l'agencement sur disque. Les points de terminaison externes actifs sont raccordés via `serviceOverrides.external`.

### Suivi des paquets hôtes {#tracking-host-packages}

Déclarez les dépendances hôtes sous la variante bare-metal qui les consomme. Par exemple, un service qui utilise un proxy Tor système peut suivre la version stable de la distribution hôte.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Le dépôt HTTPS optionnel sélectionne son canal binaire `<VERSION_CODENAME>/main`. Configurez-le sur le nœud avec une clé `Signed-By` dédiée. Sans dépôt, la politique APT de l'hôte sélectionne le candidat. Une dépendance systemd telle que `Requires=tor@default.service` ordonne les services et n'impose aucune contrainte de version de paquet.

`omnitron infra inspect <project>/<stack>` lit les index locaux et signale les versions installées et candidates, les paquets figés (`holds`) ainsi que les incohérences de sources. Les administrateurs peuvent consulter les mêmes éléments sous **Stacks → Diagnose → Inspect hosts** dans Console. Le provisionnement de stack actualise les listes de paquets dans un répertoire d'état APT privé non privilégié en `0700` avant de résoudre les versions. L'aperçu répertorie toute nouvelle dépendance transitive. Le provisionnement vérifie de nouveau la sélection et refuse les suppressions, les rétrogradations, les modifications d'autres paquets installés ou tout changement de l'ensemble de dépendances. Les scripts des mainteneurs de paquets pouvant redémarrer des services, examinez toute mise à niveau à chaud dans une fenêtre de maintenance. Les vérifications de paquets s'exécutent lors de l'inspection et du provisionnement. Configurez une maintenance planifiée des correctifs sur l'hôte si vous avez besoin de mises à jour entre les déploiements.

Pour les services bare-metal fournis sous forme d'archives vérifiées plutôt que de paquets de distribution, déclarez `binaryRelease` (`name`, `version`, `executables`, et `archives[arch]` par architecture avec `url`, `sha256` et un `directory` optionnel). Le provisionnement vérifie l'empreinte de l'archive et extrait les exécutables sous `/opt/omnitron/binaries/<name>/<version>` à l'aide du vérificateur Python 3.9+ de l'hôte.

Le préréglage Docker `tor` possède un cycle de vie de paquet distinct. Son point d'entrée Alpine 3.24 résout Tor depuis la branche stable au démarrage, y compris lorsque le conteneur dispose déjà d'un paquet installé. Les processus en cours d'exécution conservent leurs binaires actuels jusqu'à leur redémarrage. Inspectez le proxy système et la passerelle onion indépendamment.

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
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` affichent ces informations.

L'état de santé correspond à une sonde Docker actuelle uniquement tant que le conteneur est `running`. Un conteneur arrêté, en pause ou en cours de redémarrage signale son statut de cycle de vie et `health: none` ; la sonde enregistrée par Docker lors de son exécution précédente n'est pas réutilisée comme verdict actuel. `startedAt` et `healthCheck` (`{ completedAt, exitCode }`) ne sont renseignés sur `IStackInfraStatus['services'][name]` que lorsque le conteneur est `running`, que `exitCode` est un entier sûr, et que la comparaison à la nanoseconde près confirme `completedAt >= startedAt` — les sondes provenant d'une incarnation antérieure du conteneur sont ignorées, même dans la même milliseconde. `healthCheck` constitue des métadonnées de diagnostic pour la dernière sonde native terminée (distincte de l'état agrégé `health`, et elle peut se répéter d'une interrogation à l'autre tant qu'aucune nouvelle sonde ne s'est terminée). L'admission de préservation et `doctor` (`infra.health-probe`) exigent des sondes natives récentes : la chaîne agrégée `healthy` de Docker ne suffit plus si la dernière sonde terminée pour le couple `(containerId, startedAt)` actuel est absente, périmée (plus ancienne que 60 secondes par défaut ou `interval + timeout`) ou en échec (`exitCode !== 0` ou `failingStreak > 0`) ; la vérification préalable à la préservation bloque alors avec `probe-unverified`. Les échecs à la sortie, les arrêts pour dépassement de mémoire (OOM kill) et leurs motifs restent disponibles dans `error`. Cette même lecture alimente la CLI, Console (**Not ready**) et la topologie.

Après un redémarrage du démon Docker local, les conteneurs conservés avec une politique `always`/`unless-stopped` qui se sont arrêtés avec le code `255` sont automatiquement récupérés lorsqu'un conteneur frère a redémarré dans un délai de deux minutes, et une passerelle checkout rechargée vérifie ses arborescences montées et ses octets Lua par rapport aux workers de remplacement (utilisez `omnitron stack revalidate --checkout-restart` ou `xec update revalidate` pour assurer la transition des anciens backends).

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

Après avoir relu la configuration d'un projet, le démarrage de sa pile arrêtée ou
en échec résout de nouveau la déclaration d'infrastructure actuelle. Le gestionnaire
local et le nœud récepteur appliquent ce plan via le même chemin de provisionnement.
Un observateur existant est réutilisé ; sa première déclaration ne constitue pas un
cache permanent. Le démarrage d'une pile déjà en cours d'exécution reste idempotent
et ne déploie pas les modifications de configuration.

Une modification d'image, d'environnement, de montage, de commande ou de contrôle de
santé natif passe par une réconciliation normale des spécifications. Seuls les
conteneurs concernés sont recréés ; les services inchangés conservent leurs identités
natives. Les volumes nommés restent en place. La modification de la configuration
d'une base de données ou d'un bucket invalide son résultat de disponibilité précédent
même si la spécification du conteneur est inchangée, et la configuration requise doit
de nouveau réussir. Le remplacement d'un conteneur peut interrompre le service
concerné : planifiez cette interruption et vérifiez la compatibilité des données et
des schémas avant d'appliquer une déclaration modifiée.

Le candidat complet est résolu avant de remplacer la définition précédente. Les
balayages de santé antérieurs, la réconciliation native et le nettoyage des points de
terminaison se drainent d'abord. Un provisionnement, un arrêt, une actualisation de
propriété ou un transfert de backend concurrent ne peut pas acquitter silencieusement
une opération conflictuelle pour la même pile. Une nouvelle tentative ayant échoué
conserve l'observateur et l'état souhaité accepté pour le diagnostic et les
tentatives ultérieures. Une résolution invalide laisse la définition précédente intacte.

La suppression d'une déclaration libère son observateur ; elle ne supprime **pas** ce
conteneur ni ses données. La suppression explicite nécessite toujours le chemin d'arrêt
examiné habituel pour les ressources appartenant à la pile. L'actualisation de
propriété dédiée uniquement à la surveillance reste également distincte : elle ne peut
pas modifier la spécification d'un conteneur conservé.

Exécutez `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
depuis `apps/omnitron` après la compilation pour tester la reconfiguration native, la
nouvelle tentative idempotente et l'arrêt/démarrage examiné avec un volume sentinelle
conservé. Le montage de test utilise deux conteneurs isolés issus de l'image
`alpine:3.24` en cache, ne publie aucun port et ne supprime que ses propres conteneurs
et son volume temporaire après vérification.

### Un conteneur que vous avez arrêté redémarre {#a-container-you-stopped-comes-back}

C'est le cas de figure que les opérateurs rencontrent en premier et qu'il est facile
de confondre avec autre chose. **Un service déclaré qui n'est pas en cours
d'exécution est redémarré dans un intervalle d'un tick** — jusqu'à 30 secondes après
que vous l'avez arrêté, `docker stop` semble avoir été annulé. Le démon journalise
`Service not running — auto-restarting`.

Il est bon de le savoir avant d'essayer de reproduire une panne sur l'infrastructure :
`docker stop sample-dev-redis` ne dure que jusqu'au prochain tick de réconciliation,
plutôt que de maintenir le service arrêté. Le `RestartCount` propre au conteneur reste
à `0` — ce n'est pas Docker qui l'a fait — tandis que `StartedAt` change, ce qui
permet de distinguer ce comportement d'une politique de redémarrage Docker. Pour
maintenir un service arrêté, arrêtez-le via `omnitron infra down` (ce qui constitue une
intention déclarée, et non une dérive corrigée par le réconciliateur), ou exécutez
un conteneur jetable que le démon ne gère pas.

### Quand il cesse d'essayer {#when-it-stops-trying}

Un redémarrage ayant échoué entre en temporisation exponentielle : 30 secondes,
doublant jusqu'à un plafond de 15 minutes. La récupération d'un conteneur en cours
d'exécution **non sain** utilise le même délai et comptabilise chaque tentative de
recréation, y compris une création réussie dont le nouveau conteneur n'est pas encore
devenu sain. L'état `starting`, un état de santé inconnu et un appel de création réussi
ne valident pas la récupération. Un conteneur en cours d'exécution observé comme
`healthy` (ou ne déclarant aucune sonde native), sans échec de configuration requise,
réinitialise le délai. La temporisation reste visible dans le journal de diagnostic
du démon.

La récupération d'un conteneur non sain exige l'ensemble des conditions suivantes :

- Différentes sondes Docker terminées en échec pour le même identifiant complet de
  conteneur et le même `StartedAt` ; la relecture d'un même résultat en cache ne
  compte pas comme un nouvel échec.
- Au moins 60 secondes écoulées depuis la première observation valide de cette
  incarnation non saine, avec un nouvel échec survenu à l'échéance ou après celle-ci.
- Une dernière sonde datant de 60 secondes au maximum, ni datée dans le futur ni
  antérieure au démarrage actuel du conteneur. Des preuves natives manquantes ou
  invalides laissent le conteneur en place et journalisent la raison pour laquelle
  la récupération attend.
- Un délai de nouvelle tentative expiré et une inspection native fraîche immédiatement
  avant la suppression. Un conteneur rétabli, redémarré ou remplacé annule cette
  décision.

L'état `restarting` propre à Docker est laissé à sa politique de redémarrage native.
La récupération automatique de santé et le provisionnement ordinaire utilisent le même
verrou de mutation par conteneur, et tous deux se drainent avant que la propriété de
la surveillance ne soit transférée. Seul l'identifiant natif exact portant les labels
d'allocation Omnitron correspondants peut être supprimé. La sortie de la commande de
sonde est exclue de `healthCheck` ; les métadonnées ne contiennent que l'heure
d'achèvement et le code de sortie, afin que la sortie de la commande ne puisse pas
fuiter par ce champ de diagnostic.

Le transfert de backend conserve les preuves d'échec natives et les délais de nouvelle
tentative. L'importation d'un instantané plus ancien ouvre une nouvelle fenêtre de
confirmation : les compteurs de sondage historiques ne peuvent pas prouver des échecs
distincts. Un retour arrière vers un backend plus ancien restaure la politique de
récupération de cette version ; il ne conserve pas les garanties de sécurité plus
récentes.

Pour vérifier les horodatages réels des sondes Docker et le délai de grâce écoulé,
exécutez `node test/runtime/native-health-recovery.mjs dist` depuis `apps/omnitron`
après la compilation. Ce test utilise une image `alpine:3.24` en cache dans un
conteneur jetable doté de 0,25 CPU et 32 Mio de mémoire, sans réseau, ports ni
volumes. Il observe l'échec réel et la récupération pendant au moins 60 secondes, puis
supprime uniquement son propre conteneur.

## Nettoyeur de points de terminaison fantômes {#phantom-endpoint-janitor}

Les applications qui plantent ou sont supprimées laissent derrière elles des
injections d'environnement obsolètes dans le magasin d'état. Le nettoyeur de fantômes
balaie ces éléments :

- Les points de terminaison référencés uniquement par des applications supprimées →
  marqués comme fantômes.
- Les points de terminaison fantômes plus anciens que la fenêtre de rétention sont
  supprimés du magasin d'état.
- Les conteneurs Docker sous-jacents ne sont pas supprimés sauf demande explicite
  (l'opérateur peut souhaiter conserver les données).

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

La chaîne avant `:` est le nom logique utilisé dans les modèles ; `{ secret: 'X' }`
fait référence à une clé dans le magasin de secrets chiffré du démon
(`omnitron secret set X ...`). Les secrets sont résolus **au moment de l'injection**
— jamais écrits sur disque.

## Contrôles de santé par service {#health-checks-per-service}

Un contrôle de santé est une simple paire discriminée `{ type, target }`, et non un
ensemble de blocs de sonde imbriqués :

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

Quatre types de sondes — `http`, `tcp`, `command` et `jsonrpc` (pour les démons
JSON-RPC 2.0 et les nœuds RPC). La barrière d'infrastructure s'en sert pour décider
quand lever le blocage de démarrage des applications dépendantes.

### Sondes JSON-RPC bornées et comptes de sonde privés {#bounded-jsonrpc-probes}

Les contrôles de santé JSON-RPC conservent leur commande `CMD-SHELL` et leur
`containerSpecHash` existants, sauf si vous activez `boundedProbe: true` (un
`docker.healthCheck` explicite a toujours priorité). L'activation ou la désactivation
de `boundedProbe` modifie le contrôle de santé Docker immuable et nécessite un
remplacement examiné du conteneur dans les deux sens (`--infrastructure preserve`
refuse les discordances de spécification) :

- **Délais d'expiration budgétés et options `curl` sûres :** Nécessite un
  `timeout >= 2ms` Docker externe (`'10s'` par défaut). Omnitron alloue au temps total
  de transfert 80 % du délai d'expiration Docker et au délai de connexion la moitié de
  cette valeur jusqu'à `2s` (min `1ms` ; par exemple, `10s` → `2s` pour la connexion,
  `8s` pour `--max-time`) et exécute `curl -q -sf --globoff --noproxy '*'`
  (désactivant `.curlrc`, les proxys et le globbing d'URL). Sans `requireResult`, le
  shell externe est remplacé par `exec curl ... --output /dev/null`.
- **Validation JSON-RPC 2.0 stricte (`requireResult: true`) :** Nécessite
  `boundedProbe: true`, `curl` 8.4+ et `jq` à l'intérieur du conteneur. Plafonne la
  taille de la réponse à `--max-filesize 65536` (64 Kio) et vérifie un code de sortie
  curl `0`, un statut HTTP `200`, ainsi qu'un unique objet JSON-RPC 2.0
  (`jsonrpc == "2.0"`, `id == "health"`, aucun champ `error`, `has("result")`,
  `.result != null` — `false` et `0` sont valides — et nombres finis). L'absence de
  `jq` fait échouer la sonde ; le corps de la réponse et les erreurs d'analyse sont
  ignorés afin que la sortie de la sonde ne puisse pas fuiter.
- **Identifiants de sonde provisionnés depuis le coffre (`probeNetrcFile` / `probeNetrcAuth`) :**
  Provisionnez ou renouvelez les identifiants avec
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  qui écrit `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` dans un
  répertoire `0700`). Montez le **répertoire parent** en lecture seule (`readonly: true`,
  jamais un montage direct sur le fichier, qui épinglerait l'ancien inode lors des
  rotations atomiques) dans `docker.volumes`, puis définissez
  `probeNetrcFile: "<mountTarget>/health.netrc"`, `probeNetrcAuth: "basic" | "digest"`,
  `boundedProbe: true`, et omettez `auth` en ligne. Les démons authentifiés par
  cookie nécessitent un `command` personnalisé ou un `docker.healthCheck`.

## Intégration de la passerelle API {#api-gateway-integration}

Lorsque `gateway` est configuré (préréglage ou personnalisé), Omnitron matérialise
une configuration OpenResty à partir de votre `configDir` ainsi que des cartes de
serveurs amont générées automatiquement (rendues par `gateway-render.ts` et
`presets/gateway-openresty.ts`).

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

Cela signifie que le processus de votre application peut changer de port sans que la
configuration nginx rédigée par l'opérateur ne change — la carte des serveurs amont
générée pointe toujours vers l'emplacement actuel. Définissez
`GATEWAY_UPSTREAM_TRANSPORT=unix` lors du routage vers des sockets de domaine Unix
locaux ; Omnitron n'ouvre des règles de pare-feu TCP conditionnelles sur l'hôte que
lorsque des serveurs amont TCP les exigent.

## Entrée publique gérée par l'hôte {#host-owned-public-ingress}

Pour les hôtes Linux de production multi-locataires, `OmnitronInfra` gère un conteneur OpenResty public indépendamment des piles applicatives et des redémarrages du démon. Il porte des labels dédiés `omnitron.host-ingress.*` et omet délibérément `omnitron.managed`, ainsi que les labels de projet et de pile, afin que les démontages de pile et un `infra down` ordinaire ne le sélectionnent jamais. L'état et les instantanés privés immuables de certificats résident dans `~/.omnitron/host-ingress` (sauvegardez-le avec des permissions restrictives) ; la publication utilise `--pull never` sur une image épinglée par empreinte `@sha256:...`, un verrou Linux `flock` et des limites de conteneur bornées (`1` worker, `1` CPU, `256 MiB` de RAM, `64` PID, `64 MiB` de tmpfs).

Configurez l'hôte une seule fois (les paramètres sont immuables après configuration ; l'écouteur de contrôle se lie uniquement à `127.0.0.1`) :

```bash
omnitron --json infra ingress configure host.json
```

`host.json` spécifie `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` et `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` ou `{ "mode": "direct", "trustedCidrs": [] }`). Les hôtes HTTP inconnus et les SNI TLS inconnus sont rejetés.

Les applications publient leurs routes via des générations de type compare-and-swap indexées par le tuple complet du propriétaire `(project, stack, app)` (`expectedGeneration: null` uniquement lors de la première publication ; les upstreams sont restreints aux adresses littérales `127.0.0.1` ou `::1` ; `maxBodyBytes` vaut par défaut `16 MiB` avec des bornes de `1–128 MiB`) :

| Commande | Effet |
| -------- | ----- |
| `omnitron --json infra ingress status` | État en lecture seule : `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Contrôle d'admission en lecture seule (propriété, ports réservés, schéma, correspondance SAN/clé du certificat ; signale `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Préparation immuable + véritable `nginx -t` sans modifier `current` (`nativeConfigValidated: true`, retourne `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Publication atomique par lien symbolique + acquittement de génération sur la boucle locale (prend en charge `preparedOwnerRevision` et le `takeover` initial hérité) |
| `omnitron --json infra ingress remove <manifest>` | Supprime un propriétaire `(project, stack, app)` tout en conservant les autres locataires intacts |
| `omnitron --json infra ingress restore <manifest>` | Restaure un propriétaire vers `fromGeneration`, protégé par `expectedGeneration` + `expectedOwnerRevision` sans affecter les autres locataires |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Annule le transfert initial de séquence 1 depuis une origine héritée avant qu'un second locataire ne rejoigne |
| `omnitron --json infra ingress recover` | Termine ou annule un journal de publication ou de transfert interrompu après un plantage |

Pour placer un locataire en maintenance lors d'un déploiement sans perturber les autres locataires, conservez ses domaines, son TLS et ses `reservedPorts` et remplacez ses emplacements par `[{ "path": "/", "deny": 503 }]` (renvoie `503`, `Retry-After: 60`, `Cache-Control: no-store`). Pour la migration initiale depuis une origine gérée par l'application en réseau hôte, fournissez un descripteur `takeover` (`containerId`, `containerName`, `expectedLabels` et sonde DER feuille épinglée `certificateSha256`) lors du premier `validate`/`apply` ; `stack start --infrastructure preserve --dry-run` suit le prédécesseur vérifié sous `retainedIngress`. Un `stack stop` complet peut désormais achever la suppression du projet d'origine après le retrait de ses routes, en vérifiant la génération de service ultérieure, le proxy hôte actif et l'identité du prédécesseur retiré tout en bloquant la recréation automatique lors d'un arrêt incomplet. Consultez [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-INGRESS.md).

## Racines de stockage et réservations par lots {#storage-roots-and-batch-reservations}

Les tâches de longue durée qui font croître des volumes locaux ou le stockage objet MinIO peuvent coordonner la capacité via des réservations SQLite gérées par le contrôleur au lieu de se disputer l'espace disque disponible. Enregistrez les identités de systèmes de fichiers locales à l'instance (`device` + `inode`) pour les images de VM, le stockage sous-jacent et les répertoires temporaires avec `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` (les valeurs initiales peuvent être amorcées via `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` et `OMNITRON_STORAGE_SCRATCH_ROOT`, persistées sous `SavedDaemonConfig.storageRoots` et jamais exposées dans les paramètres RPC du démon). Sur un démon maître géré avec des racines de stockage virtuelles configurées, ces mêmes racines activent également la [protection des réserves de métriques du contrôleur](./observability.md#metric-persistence-and-confirmation).

Deux sous-chemins publics exposent les assistants partagés d'admission et de budget :

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError`, ainsi que les types
  `StorageDeclineOptions`, `StorageRecoveryOptions`, `StorageJobKey`,
  `StorageRecovery`) — réserve la croissance maximale à travers les périphériques partagés, les limites par point de montage et les racines VM/sous-jacent/temporaire (en tenant compte d'une croissance `2x` sur `minio-data`), soumet chaque lot par rapport à une observation fraîche (`OmnitronInfra.observeStorage`, `reserveStorage`, `submitStorage`, `settleStorage`) et conserve les tickets en suspens entre les redémarrages du contrôleur. Passez `observedSettlement: true` sur `StorageBatch` pour exiger une égalité exacte du ticket lors de `submitStorage`/`settleStorage` et une nouvelle observation post-écriture (`settleStorage({ ticket, outcome, snapshot })`) correspondant au propriétaire et à la topologie courants avant de libérer la capacité (si un contrôleur hérité omet `observedSettlement: true` sur le bail retourné, `runStorageBatch` annule la réservation non soumise et renvoie `{ state: 'reconcile', batch }` au lieu de se replier sur une écriture non protégée). Les lots versionnés envoient `jobVersion` sur 64 caractères hexadécimaux et `withdrawalDigest` lors de `reserveStorage` (exigeant `snapshot.readyDecline === true` lorsque `withdrawalDigest` est défini) et vérifient `outstandingVersionDigest`, `withdrawalDigest` et `outstandingTopology` via `storageStatus` après `reserveStorage` et `submitStorage` avant de revendiquer/exécuter ou de régler. Avant la préparation d'un redémarrage d'exécution, la mise en attente de restauration ou le transfert du backend, `OmnitronDaemon` appelle `StorageAdmission.assertDrained()` et refuse le transfert tant qu'une retenue de stockage reste non réglée. Après une réponse perdue, réconciliez via `OmnitronInfra.storageStatus` avant de régler ou de soumettre à nouveau.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`) — calcule la réserve par système de fichiers (1/64 de la capacité bornée à 1–8 GiB) et la marge d'écriture MinIO (plancher de 1 % plus 1 GiB pour les parties de taille inconnue ou `2x` pour les parties de taille connue). **Containers → Check space** dans la Console et `omnitron doctor --volumes-only` lisent ces mêmes marges.

### Tâches de stockage de confiance et journal local borné {#trusted-storage-jobs}

Pour les ordonnanceurs de confiance qui doivent survivre aux plantages des workers sans exécuter en double ni libérer prématurément la capacité réservée, associez `openStorageJournal` à `bindStorageJob` (voir [storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/docs/storage-jobs.md)) :

- **Épinglage de politique (`StorageJobPolicy`)** : épingle `project`, `stack`, `job`, `expectedOwner`, jusqu'à `32` destinations `(service, role)` uniques (`role` parmi `'postgres-data' | 'postgres-wal' | 'minio-data'`, `containerId` sur 64 caractères hexadécimaux, `startedAt`, `mount` absolu, `maxBytes` positif) et `maxScratchBytes` en option. Tout épinglage `'postgres-data'` exige un épinglage `'postgres-wal'` correspondant pour le même `service` (et inversement).
- **Invariants d'exécution et de système de fichiers (`openStorageJournal`)** : charge `node:sqlite` paresseusement et exige **POSIX + `node:sqlite` avec `enableDefensive` et `StatementSync.prototype.iterate`** (référence testée : **Node.js 24.13.0**). Le chemin du journal doit être un chemin canonique sans lien symbolique à l'intérieur d'un répertoire `0700` appartenant à `process.getuid()`, avec un fichier à lien unique `0600` (`umask 077` recommandé) et une clé `integrityKey` stable de 32 octets stockée hors de SQLite (mise à zéro lors de `close()`). Passez `create: true` **une seule fois** lors du provisionnement et omettez-le lors des démarrages ordinaires. Toutes les métadonnées et tous les enregistrements par emplacement sont complétés à largeur fixe et scellés par HMAC-SHA256 afin que les mises à jour terminales n'agrandissent jamais la base de données à pleine capacité et qu'aucun identifiant métier, propriétaire, point de montage ou condensat en clair n'apparaisse sur le disque.
- **Capacité bornée (`StorageJournalFullError`)** : `maxEntries` vaut par défaut `1024` identifiants sur toute la durée de vie (y compris les entrées réglées et restaurées). `store.capacity()` signale `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }` — à `maxEntries = 1024`, `maxDatabaseBytes` vaut `8.25 MiB` (`(maxEntries + 32) * 8192`), `settlementReserveBytes` vaut `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`) et `quotaBytes` vaut `25.75 MiB`. L'épuisement du budget d'identifiants ou du quota du système de fichiers lève `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`, `reason: 'limit' | 'storage'`).
- **Exécution, retrait et reprise cloisonnée** : appelez `store.approve(approval)` uniquement pour une opération autorisée jamais vue auparavant, persistez le `StorageJobKey` retourné et exécutez `jobs.run(key.id)`. `run(id)` utilise `observedSettlement: true`, vérifie le propriétaire courant, la version de tâche persistée, la preuve de retrait et la topologie de stockage avant l'exécution, et renvoie `{ state: 'reconcile', batch }` pour tout résultat incertain. Après un redémarrage, rouvrez le journal sans `create: true`, vérifiez `store.matchesApproval(reconstructed, savedKey)` et appelez `jobs.reconcile(savedKey.id)` — `reconcile` ne réserve, ne soumet ni n'exécute jamais de nouveau travail et n'appelle jamais `approve()`.
  - **`store.declineReady(options: StorageDeclineOptions)`** : fait passer atomiquement une entrée `'ready'` non revendiquée à `'withdrawn'` (`StorageJobEntry['state']`), soumet `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })` et ne renvoie `true` qu'après avoir confirmé que le contrôleur a enregistré `declined` à `revision + 1` sans reçu d'application (`StorageJobJournal.withdrawalDigest?` fournit le condensat de preuve). Un acquittement manquant laisse l'obligation ouverte.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`** : règlement d'urgence à tentative unique pour une tâche versionnée, soumise, expirée et prouvée validée après la perte inattendue d'un propriétaire sous une autorisation d'exécution `successor` strictement plus récente (époque plus élevée et condensat de politique racine identique). Exige que `readFence(key)` renvoie un `StorageRecovery` (`outcome: 'committed'`, `successor`, `fenceDigest` sur 64 caractères hexadécimaux), deux observations fraîches après expiration du ticket sous `successor`, une topologie de stockage inchangée, et enregistre un plancher durable `minimumEpoch` dans le registre.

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

Lors de la migration d'une pile hors d'une infrastructure héritée gérée par l'hôte (`postgres`, `minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`) s'exécute sur la socket Unix locale en tant que protocole de dépositaire explicite utilisant le scellement bilatéral Ed25519 + X25519 ECDH-ES/A256GCM :

| Commande | Effet |
| -------- | ----- |
| `omnitron retained-bindings identity` | Affiche l'identité de clé publique du dépositaire pour le scellement bilatéral |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Approuve un ticket de liaison héritée examiné par rapport au condensat exact de sa déclaration |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Scelle ou applique une capsule de liaison approuvée vers un nouveau fichier de sortie |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Révoque un ticket de liaison précédemment approuvé |

## Surface CLI {#cli-surface}

| Commande | Effet |
| -------- | ----- |
| `omnitron infra up` | Provisionne toute l'infrastructure |
| `omnitron infra down` | Arrête et supprime les conteneurs autonomes gérés par leur ID Docker observé. Leurs volumes sont conservés. L'option obsolète `--volumes` renvoie une erreur. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventaire de l'hôte local ou conteneurs observés et configuration de la pile sélectionnée |
| `omnitron infra logs [service] [-f] [-n N]` | Suit les journaux des conteneurs |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Ouvre le shell PostgreSQL de la pile locale ou exécute une requête SQL ponctuelle. La commande renvoie le code de sortie du client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Ouvre le shell Redis de la pile locale ou exécute une commande Redis dans la base de données sélectionnée. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Examine, exécute ou inspecte les migrations d'une pile enregistrée (y compris les migrations de version locales préparées avec `--release --ledger`) ou exécute les scripts de migration autonomes de l'espace de travail dans l'ordre des dépendances. Voir [Migrations de base de données](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Recrée les conteneurs autonomes gérés et réutilise leurs volumes existants. |

Lorsque plusieurs piles possèdent le même service sur un même hôte, sélectionnez explicitement la pile propriétaire. La CLI fait correspondre les libellés du projet et de la pile et ouvre le conteneur inspecté par son ID. L'absence d'une base de données d'application ciblée met fin à la commande par une erreur. Pour une pile distante, ouvrez un terminal sur son nœud et exécutez-y la commande.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Référence complète : [CLI / Infrastructure](./cli.md#infrastructure).

## Modes de défaillance {#failure-modes}

| Symptôme | Cause | Correction |
| -------- | ----- | ---------- |
| Application bloquée sur « waiting for infrastructure » | Service critique défaillant ou expiré | `omnitron infra status` pour vérifier ; augmentez `startupTimeout` |
| `omnitron infra up` signale une collision de ports | Deux piles se disputent le même port | Utilisez `portOffsets` dans les paramètres de la pile |
| Le réconciliateur recrée sans cesse un conteneur | L'image a changé mais le cache est périmé | `docker pull` ou `omnitron infra reset` |
| Variables d'environnement fantômes dans l'application | Ancienne déclaration de service non nettoyée | Le nettoyeur fantôme s'en charge automatiquement ; relancez après la fenêtre de rétention |
| Le contrôle d'intégrité réussit mais l'application ne peut pas se connecter | Pare-feu réseau / incompatibilité de réseau Docker | Vérifiez que le conteneur est sur le bon réseau ; consultez `omnitron infra logs <service>` |

## Pratiques à éviter {#anti-patterns}

- **Coder `DATABASE_URL` en dur dans le code de l'application.** Tout l'intérêt
  du sous-système est de l'injecter. Lisez `process.env.DATABASE_URL`.
- **Omettre `critical: true` sur les services essentiels.** Sans cela,
  l'application démarre avant que la base de données ne soit prête et plante
  brutalement. La valeur par défaut est `true` ; conservez-la.
- **Partager une instance `redis` entre dev et staging sans décalages de base
  de données.** Les espaces de clés entrent en collision. Utilisez `portOffsets`
  et `redisDbOffset`.
- **Utiliser la réinitialisation de conteneur pour vider une base de données.** La réinitialisation conserve les volumes nommés. Utilisez la procédure de maintenance validée propre à la base de données pour modifier son contenu.
- **Intégrer des secrets en clair dans les modèles d'environnement.** Utilisez
  le modèle `${secret:X}` ; le démon procède au déchiffrement au moment de l'injection.
- **Contourner le résolveur pour écrire un fichier Docker Compose à la main.**
  Les écarts par rapport à `omnitron.config.ts` provoquent une instabilité du réconciliateur.

## Préparation avant le provisionnement {#readiness-before-provisioning}

Utilisez `omnitron stack diagnose <project> <stack>` ou **Stacks → Diagnose** avant
de démarrer un environnement. Il s'agit d'une observation, et non d'une exécution à blanc
des hooks d'application. Cette commande résout le plan d'infrastructure local à l'aide
du même résolveur que le provisionnement, sans réserver de ports ni enregistrer de nouveau propriétaire.

Les exigences de base de données et de bucket déduites automatiquement sont conservées
malgré les remplacements explicites de port ou d'identifiants. Des déclarations contradictoires
pour un même conteneur entraînent le rejet du plan au lieu de retenir silencieusement
la spécification de la première application. Un préréglage de service invalide fait échouer
la résolution plutôt que de se rabattre sur un autre plan hérité. Voir
[Rapports de préparation de la Console](./console.md#stacks) pour la couverture et
[Codes de sortie de la CLI](./cli.md#stack-management) pour l'automatisation.

## Voir aussi {#see-also}

- [Configuration](./configuration.md) — où réside `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Référence des services](./services-reference.md) — méthodes de `OmnitronInfra`
- [Architecture](./architecture.md#infrastructure-subsystem) — comment cela s'intègre
