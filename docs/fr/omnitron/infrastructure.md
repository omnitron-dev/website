---
sidebar_position: 8
id: "fr/omnitron/infrastructure"
slug: "/fr/docs/omnitron/infrastructure"
title: "L'infrastructure"
description: "Provisionnement déclaratif de Postgres / Redis / S3 / conteneurs personnalisés."
locale: "fr"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "91d608ed3c01e882"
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
[conception du plan de contrôle](./resilient-control-plane.md) ; provisionner un conteneur seul
n'implémente pas ces garanties.

Vérifié par rapport à `apps/omnitron/src/infrastructure/` :

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — service orchestrateur
- `service-resolver.ts` — sélectionne le fournisseur adapté par stack
- `container-runtime.ts` — fournisseur Docker
- `stack-infra-manager.ts` — cycle de vie par stack
- `server-registry.ts` — registre de connexions bare-metal
- `config-normalizer.ts` — validation de schéma
- `host-ingress.service.ts` — cycle de vie de l'ingress hôte partagé
- `host-ingress-config.ts` — configuration de la passerelle hôte
- `infrastructure-gate.ts` — barrière de disponibilité (bloque le démarrage de l'application jusqu'à ce que les dépendances soient saines)
- `phantom-endpoint-janitor.ts` — nettoyage des résolutions mortes
- `presets/` — préréglages intégrés (`postgres`, `redis`, `minio`, `openresty`, `tor`)
- `runtime/` — contrats d'exécution des fournisseurs
- `types.ts` — types publics
:::

## Deux couches de déclaration {#two-layers-of-declaration}

| Couche | Ce que vous déclarez | Où |
| ------ | -------------------- | -- |
| **Écosystème** | Quels services existent pour l'ensemble du projet | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Application** | Ce dont cette application spécifique a besoin | `config/default.json` → `omnitron: { ... }` |

La couche écosystème indique « nous exécutons Postgres sur le port 5432 avec ces
bases de données » ; la couche application indique « j'ai besoin d'accéder à la base de données `main`
avec ces variables d'environnement ». Le résolveur relie les deux.

## Propriété de l'infrastructure {#infrastructure-ownership}

La découverte des dépendances indique ce dont une application a besoin. Elle n'accorde pas à chaque
nœud la permission de provisionner cette dépendance ou d'exécuter ses migrations. Le champ
`infrastructureOwnership` d'une stack déclare cette responsabilité :

| Mode | Responsabilité |
| --- | --- |
| `stack` (par défaut) | La stack fusionne les exigences découvertes avec les déclarations d'infrastructure, provisionne les services et gère leurs migrations |
| `controller` | Une allocation de nœud locale générée démarre les applications en utilisant les paramètres de connexion fournis par le contrôleur ; son `managedOrigin` identifie le projet/la stack source |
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
son allocation de nœud ne doit pas réinterpréter les exigences de l'application comme de nouveaux
conteneurs `sample/deployed`, substituer des points de terminaison de base de données/Redis par défaut ni relancer les
migrations. L'allocation générée conserve la configuration d'application résolue
ainsi que sa liaison source explicite. Cela régit les étapes de provisionnement et de migration
d'Omnitron ; les hooks de démarrage appartenant à l'application suivent toujours la propre configuration
de l'application et doivent respecter la même politique de propriété.

Les modes non propriétaires s'appliquent uniquement aux allocations d'applications locales, et non à la stack
distante/cluster du contrôleur. Ils rejettent les déclarations d'infrastructure au niveau de la stack ainsi que
`serviceOverrides`, et ignorent les valeurs par défaut de l'écosystème appartenant à d'autres stacks ;
fournissez explicitement les connexions de l'application. Une stack propriétaire
peut toujours utiliser des surcharges externes par service lorsque seules certaines dépendances
sont externes. Les diagnostics de propriété distinguent ces cas d'un démon Docker
indisponible. La disponibilité externe reste **inconnue** (`unknown`) tant que l'accessibilité du point de terminaison,
les identifiants et le schéma ne sont pas vérifiés par des contrôles appropriés ; ignorer le provisionnement
ne prouve pas qu'une base de données est prête.

Une actualisation de la propriété peut libérer des moniteurs internes obsolètes lorsqu'une stack devient
non propriétaire. Elle n'arrête ni ne supprime les conteneurs, ne modifie pas les volumes et n'exécute pas de migrations.
Une ancienne allocation comportant `managedOrigin` sans mode de propriété explicite échoue
de manière sécurisée (fail closed) jusqu'à ce qu'elle soit migrée. Une ancienne configuration générée non liée ne peut pas être identifiée
à partir de son nom ; elle nécessite une liaison source auditée et un runtime compatible. Le nouveau
générateur ne corrige pas rétroactivement les nœuds en cours d'exécution.

Un arrêt de maintenance avec `--keep-infrastructure` conserve également une politique de
préservation durable. Le démarrage avec préservation vérifié revérifie les ressources natives
existantes sans provisionner ni relancer la configuration initiale et les migrations. Les démarrages simples
et le démarrage automatique ne peuvent pas contourner cette politique. Suivez la [revue de démarrage avec préservation](./cli.md#restart-with-preserved-infrastructure)
lors de la reprise de la release conservée ; ne choisissez une réconciliation examinée séparément
que lorsque ces modifications sont intentionnelles.

## La disponibilité inclut la configuration requise du service {#readiness-includes-required-service-setup}

Un conteneur en cours d'exécution, une sonde de santé native réussie et une configuration de service terminée
sont des faits distincts. Omnitron conserve les trois. Un préréglage doté de `postProvision` doit
se terminer avec succès avant que l'infrastructure ne devienne prête. La création de base de données PostgreSQL
et les extensions requises, ainsi que la création de bucket MinIO avec accès anonyme
désactivé, sont des configurations requises. Un succès partiel ne permet pas à la stack de se déclarer
prête ; le diagnostic identifie la déclaration qui a échoué.

Utilisez `omnitron infra status --stack <project>/<stack>` ou `omnitron stack status
<project> <stack>` pour consulter l'état de configuration et la raison. Console affiche les mêmes informations
dans Conteneurs et infrastructure de la stack. La colonne de santé Docker reste le résultat de la
sonde native ; elle peut afficher `healthy` à côté d'une configuration en échec. `pending` signifie que la configuration
n'est pas terminée, `ready` confirme l'achèvement pour la génération de conteneur observée,
et `failed` inclut sa raison. Une observation de configuration absente est **non vérifiée** ;
un démon plus ancien ou un listage purement natif ne peut pas prouver que la configuration a réussi. Lorsque le
démon local est indisponible, la commande `infra status` sans portée étiquette les données purement natives.

Sans `--stack`, l'inventaire couvre cette machine. Avec `--stack example/dev`,
le contrôleur résout le projet et la stack publics, puis sélectionne les conteneurs locaux
par leurs étiquettes de propriété enregistrées. Pour une stack distante ou en cluster, la réponse
provient de ses nœuds. Un nœud qui signale zéro service est identifié séparément
d'un nœud qui n'a pas signalé son inventaire. Une couverture par nœud incomplète renvoie
un code de sortie non nul et conserve les lignes des nœuds qui ont répondu. Si le contrôleur
ne parvient pas à résoudre la stack demandée, la commande signale l'échec.

Une configuration en échec est réessayée avec un délai exponentiel borné tant que la santé native le permet. Cela
ne redémarre pas un conteneur autrement sain. Une nouvelle identité de conteneur, une heure de redémarrage
ou des déclarations de configuration modifiées invalident la confirmation précédente. Le transfert de backend
préserve les observations ; l'interrogation native ne peut pas effacer une configuration en échec. Un
backend plus ancien n'applique pas ces nouveaux diagnostics de configuration après une restauration.

Les hooks de préréglages personnalisés doivent être idempotents et lever une exception en cas d'échec d'une étape requise.
Les extensions PostgreSQL doivent exister dans l'image sélectionnée. Les nouvelles tentatives de configuration MinIO restaurent
`anonymous=none` même pour un bucket créé par une configuration plus ancienne. Les erreurs de configuration
utilisent les diagnostics Titan et masquent les identifiants de service connus avant de limiter la longueur du texte.
Un résultat de disponibilité de l'infrastructure n'atteste pas des migrations de schéma de l'application,
des services externes ni de la santé applicative de bout en bout ; ceux-ci disposent de vérifications distinctes.

La vérification de régression native `node test/runtime/preset-readiness.mjs dist` (depuis
`apps/omnitron` après compilation) nécessite les images de préréglages PostgreSQL et MinIO en cache.
Elle crée uniquement des conteneurs privés sans réseau ni ports publiés, avec un CPU/mémoire borné
et des données en mémoire, puis supprime exactement ces conteneurs par la suite.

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
  registre des préréglages l'étend en un `IServiceRequirement` complet.
- **Exigence complète** — objet `IServiceRequirement` direct pour les
  services personnalisés.

### Préréglages intégrés {#built-in-presets}

| Préréglage | Type | Ports par défaut | Notes |
| ---------- | ---- | ---------------- | ----- |
| `postgres` | base de données | `5432` | Extensions, bases de données et version configurables |
| `redis` | cache | `6379` | Politique `maxmemory` configurable |
| `minio` | stockage | `9000` (API), `9001` (console) | Buckets, quota, public/privé |
| `openresty` | passerelle | `8080` | Monte `configDir`, Lua rechargeable à chaud |
| `tor` | démon | configurable | Prise en charge des services cachés |

Les préréglages sont versionnés : monter la version d'omnitron peut modifier
les valeurs par défaut des préréglages, mais chaque projet fige sa propre configuration d'écosystème.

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

Fonctionne toujours pour la rétrocompatibilité, mais la table
unifiée `services: { ... }` est la forme canonique à utiliser désormais.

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

### Booléens raccourcis {#shorthand-booleans}

| Déclaration | Effet |
| ----------- | ----- |
| `"database": true` | Crée automatiquement une base de données pour cette application dans le Postgres partagé ; injecte `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Indication de dialecte (l'architecture des préréglages prend en charge des alternatives ; seul `postgres` est intégré aujourd'hui) |
| `"redis": true` | Attribue automatiquement un index de base Redis dans le conteneur Redis partagé ; injecte `REDIS_URL` |
| `"s3": true` | Bucket par défaut sur le MinIO partagé (construit à partir du Dockerfile MinIO fourni, sauf si épinglé via `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket nommé avec quota |

`database.dedicated` et `redis.dedicated` existent sur l'interface TypeScript pour une compatibilité future, mais ne sont **pas lus** par le résolveur — chaque application d'une stack partage un seul conteneur PostgreSQL (bases de données séparées) et un seul conteneur Redis (index de base séparés). Utilisez une stack distincte ou un hôte `serviceOverrides.external` explicite lorsqu'une application nécessite un serveur isolé.

### Infrastructure personnalisée {#custom-infrastructure}

Pour les applications qui nécessitent une infrastructure au-delà des préréglages, déclarez un
`IServiceRequirement` complet sous `infrastructure: { <name>: {...} }`.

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

### Modélisation de variables d'environnement {#env-variable-templating}

Les valeurs `env` prennent en charge trois variables de substitution :

| Modèle | Résolu en |
| ------ | --------- |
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

Forme de `IServiceOverride` :

- `external: { host, ports }` — désactive le provisionnement, pointe vers un
  serveur existant.
- `docker: { ... }` — surcharge la configuration Docker.
- `bareMetal: { ... }` — surcharge la configuration bare-metal.
- `disabled: true` — ignore entièrement ce service pour cette stack.

Les surcharges peuvent également être portées au niveau de l'application à l'aide de clés
`<appName>/<serviceName>` :

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Fournisseur Docker {#docker-provider}

Docker est le fournisseur par défaut pour les piles `dev` / `test`. Le fournisseur :

1. Télécharge l'image (si elle n'est pas présente localement).
2. Crée le réseau de conteneurs s'il est manquant.
3. Démarre le conteneur avec les ports, volumes et variables d'environnement déclarés.
4. Interroge le contrôle de santé de Docker jusqu'à ce qu'il soit sain (ou jusqu'à `startupTimeout`).
5. Signale `ContainerState` au résolveur.

Le cycle de vie des conteneurs est réconcilié : le fournisseur vérifie périodiquement que les services déclarés correspondent aux conteneurs en cours d'exécution. Les conteneurs qui ont dérivé sont redémarrés ; ceux qui sont orphelins sont supprimés.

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

Notez que `volumes` est une **table de correspondance** (`name → path | spec`), et non un tableau, et que l'environnement du conteneur utilise `environment` (et non `env`). Il n'existe pas de champ `privileged` ni `capabilities`.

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

Les tailles de mémoire utilisent les unités binaires de Docker. Une limite ou réservation de RAM positive doit être d'au moins 6 MiB ; une réservation ne peut pas dépasser une limite stricte non nulle. La réservation constitue un objectif souple, pas un plafond strict. Une valeur nulle pour la mémoire ou le CPU supprime cette limite ; cela ne configure pas le swap. Les valeurs de CPU doivent être finies, positives ou nulles et représentables exactement en nano-CPU. Une taille de mémoire partagée nulle sélectionne la valeur par défaut de Docker. Lorsqu'il est présent, le champ de premier niveau `docker.shmSize` remplace `docker.resources.shmSize`.

La validation s'exécute avant la création des réseaux, des volumes ou des conteneurs. Après la création, Omnitron vérifie le `HostConfig` Docker réel, y compris les surcharges de quota CPU ; une étiquette de spécification souhaitée seule ne prouve pas que les limites sont appliquées. Cette même observation participe à la réconciliation de l'infrastructure et à l'adoption lors d'un transfert.

**Déploiements existants :** les versions antérieures pouvaient conserver les déclarations de ressources sans les transmettre à Docker. La réconciliation signale désormais ces conteneurs comme nécessitant une recréation, y compris pour les services avec état. Inspectez le plan, les volumes nommés, les épinglages d'images et les limites réelles avant une fenêtre de maintenance. Un transfert de backend doit rejeter toute infrastructure non conforme au lieu de l'accepter silencieusement ; de nouveaux identifiants de conteneur de remplacement sont attendus lorsqu'une recréation est requise. Les volumes nommés existants sont réutilisés, mais le remplacement du conteneur interrompt le service.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Les volumes nommés sont créés à la demande et survivent aux redémarrages de conteneurs. Les montages de liaison (bind mounts) lisent directement les chemins de l'hôte tels quels.

## Fournisseur bare-metal {#bare-metal-provider}

Pour les piles `prod` (ou partout où vous ne souhaitez pas utiliser Docker), déclarez des indications de provisionnement bare-metal. Celles-ci indiquent à Omnitron comment installer, localiser et valider le service sur l'hôte cible :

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

Pour un hôte externe que vous ne gérez pas, privilégiez un `serviceOverride` de pile avec `external: { host, ports }` (voir ci-dessous) : cela désactive le provisionnement et se contente de raccorder la connexion.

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

Il n'y a pas de couche de découverte de services ici (aucun fournisseur `consul` ou `k8s`) : la configuration bare-metal décrit l'installation et l'agencement sur disque. Les points de terminaison externes actifs sont raccordés via `serviceOverrides.external`.

### Suivi des paquets de l'hôte {#tracking-host-packages}

Déclarez les dépendances de l'hôte sous la variante bare-metal qui les consomme. Par exemple, un service qui utilise un proxy Tor système peut suivre la version stable de la distribution hôte.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Le dépôt HTTPS facultatif sélectionne son canal binaire `<VERSION_CODENAME>/main`. Configurez-le sur le nœud avec une clé `Signed-By` à portée restreinte. Sans dépôt, la politique APT de l'hôte sélectionne le candidat. Une dépendance systemd telle que `Requires=tor@default.service` ordonne les services et n'impose aucune contrainte de version de paquet.

`omnitron infra inspect <project>/<stack>` lit les index locaux et signale les versions installées et candidates, les paquets maintenus ainsi que les incohérences de source. Les administrateurs peuvent consulter les mêmes éléments dans Console sous **Stacks → Diagnose → Inspect hosts**. Le provisionnement de pile actualise les listes de paquets dans un répertoire d'état APT privé non privilégié (`0700`) avant de résoudre les versions. L'aperçu répertorie toutes les nouvelles dépendances transitives. Le provisionnement vérifie de nouveau la sélection et refuse les suppressions, les rétrogradations, les modifications d'autres paquets installés ou tout changement de l'ensemble de dépendances. Les scripts des mainteneurs de paquets pouvant redémarrer des services, examinez toute mise à niveau à chaud dans une fenêtre de maintenance. Les vérifications de paquets s'exécutent lors de l'inspection et du provisionnement. Configurez une maintenance planifiée des correctifs sur l'hôte lorsque vous avez besoin de mises à jour entre deux déploiements.

Pour les services bare-metal fournis sous forme d'archives vérifiées plutôt que de paquets de distribution, déclarez `binaryRelease` (`name`, `version`, `executables` et, par architecture, `archives[arch]` avec `url`, `sha256` et `directory` facultatif). Le provisionnement vérifie l'empreinte de l'archive et extrait les exécutables sous `/opt/omnitron/binaries/<name>/<version>` à l'aide du vérificateur Python 3.9+ de l'hôte.

Le préréglage Docker `tor` possède un cycle de vie de paquets distinct. Son point d'entrée Alpine 3.24 résout Tor depuis la branche stable au démarrage, y compris lorsque le conteneur dispose déjà d'un paquet installé. Les processus en cours d'exécution conservent leurs binaires actuels jusqu'à leur redémarrage. Inspectez le proxy système et la passerelle onion indépendamment.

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

L'état de santé correspond à une sonde Docker actuelle uniquement tant que le conteneur est en état `running`. Un conteneur arrêté, en pause ou en cours de redémarrage signale son état de cycle de vie et `health: none` ; la sonde enregistrée par Docker lors de son exécution précédente n'est pas réutilisée comme verdict actuel. `startedAt` et `healthCheck` (`{ completedAt, exitCode }`) ne sont renseignés sur `IStackInfraStatus['services'][name]` que lorsque le conteneur est en état `running`, que `exitCode` est un entier sûr et qu'une comparaison à la nanoseconde près confirme `completedAt >= startedAt` : les sondes issues d'une incarnation antérieure du conteneur sont ignorées même au sein de la même milliseconde. `healthCheck` constitue des métadonnées de diagnostic pour la dernière sonde native achevée (distinctes de l'état agrégé `health`, et qui peuvent se répéter entre les interrogations tant qu'aucune nouvelle sonde ne s'est terminée). L'admission de préservation et `doctor` (`infra.health-probe`) exigent des sondes natives récentes : la chaîne agrégée `healthy` de Docker ne suffit plus si la dernière sonde achevée pour le couple `(containerId, startedAt)` courant est manquante, obsolète (plus ancienne que 60 secondes par défaut ou que `interval + timeout`) ou en échec (`exitCode !== 0` ou `failingStreak > 0`) ; la vérification préalable à la préservation bloque alors avec `probe-unverified`. Les échecs de sortie, les arrêts pour dépassement de mémoire (OOM kill) et leurs motifs restent disponibles dans `error`. Cette même lecture alimente la CLI, Console (**Not ready**) et la topologie.

Après un redémarrage du démon Docker local, les conteneurs conservés en politique `always`/`unless-stopped` qui se sont arrêtés avec le code `255` sont automatiquement récupérés lorsqu'un conteneur frère a redémarré dans les deux minutes, et une passerelle de checkout rechargée vérifie ses arborescences montées et ses octets Lua par rapport aux workers de remplacement (utilisez `omnitron stack revalidate --checkout-restart` ou `xec update revalidate` pour assurer la transition des anciens backends).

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

Après avoir relu la configuration d'un projet, le démarrage de sa pile arrêtée ou en échec
résout de nouveau la déclaration d'infrastructure courante. Le gestionnaire local et le
nœud récepteur appliquent ce plan via le même chemin de provisionnement. Un observateur existant
est réutilisé ; sa première déclaration n'est pas un cache permanent. Le démarrage d'une
pile déjà en cours d'exécution reste idempotent et ne déploie pas les modifications de configuration.

Une modification d'image, d'environnement, de montage, de commande ou de contrôle de santé natif passe par
la réconciliation normale de la spécification. Seuls les conteneurs affectés sont recréés ;
les services inchangés conservent leur identité native. Les volumes nommés restent en place.
La modification de la configuration d'une base de données ou d'un bucket invalide son résultat de disponibilité précédent, même
si la spécification du conteneur est inchangée, et la configuration requise doit réussir à nouveau.
Le remplacement d'un conteneur peut interrompre le service affecté : planifiez cette interruption
et vérifiez la compatibilité des données et du schéma avant d'appliquer une déclaration modifiée.

Le candidat complet est résolu avant de remplacer la définition précédente.
Les balayages de santé précédents, la réconciliation native et le nettoyage des points de terminaison se terminent d'abord.
Un provisionnement concurrent, un arrêt, un rafraîchissement de propriété ou un transfert de backend ne peut pas silencieusement
acquitter une opération conflictuelle pour la même pile. Une nouvelle tentative infructueuse conserve
l'observateur et l'état souhaité accepté pour le diagnostic et la réexécution. Une résolution invalide
laisse la définition précédente intacte.

La suppression d'une déclaration libère son observateur ; elle ne supprime **pas** ce
conteneur ni ses données. La suppression explicite nécessite toujours le chemin d'arrêt examiné habituel
pour les ressources détenues par la pile. Le rafraîchissement de propriété en mode surveillance uniquement reste également
distinct : il ne peut pas modifier la spécification d'un conteneur conservé.

Exécutez `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
depuis `apps/omnitron` après la compilation pour tester la reconfiguration native, la nouvelle tentative idempotente
et l'arrêt/démarrage examiné avec une sentinelle de volume conservé. Le banc d'essai utilise
deux conteneurs isolés issus de `alpine:3.24` en cache, ne publie aucun port et ne supprime
que ses propres conteneurs et son volume temporaire après vérification.

### Un conteneur arrêté qui redémarre {#a-container-you-stopped-comes-back}

C'est la branche que les opérateurs rencontrent en premier, et il est facile de la confondre avec
autre chose. **Un service déclaré qui n'est pas en cours d'exécution est redémarré
en un tick** — jusqu'à 30 secondes après que vous l'avez arrêté, `docker stop`
semble annulé. Le démon journalise `Service not running — auto-restarting`.

Il est utile de le savoir avant d'essayer de reproduire une panne sur
l'infrastructure : `docker stop sample-dev-redis` ne dure que jusqu'au prochain
tick de réconciliation, au lieu de maintenir le service arrêté. Le propre `RestartCount` du conteneur
reste à `0` — ce n'est pas Docker qui l'a fait — tandis que `StartedAt` change, ce qui vous permet
de distinguer ce comportement d'une politique de redémarrage Docker. Pour maintenir un service arrêté, arrêtez-le
via `omnitron infra down` (qui est une intention déclarée, et non une dérive que le
réconciliateur corrige), ou exécutez un conteneur jetable que le démon ne gère pas.

### Quand il cesse de réessayer {#when-it-stops-trying}

Un redémarrage infructueux entre en backoff exponentiel : 30 secondes, doublant jusqu'à un plafond
de 15 minutes. La récupération d'un conteneur **non sain** en cours d'exécution utilise le même délai
et compte chaque tentative de recréation, y compris une création réussie dont le nouveau
conteneur n'est pas devenu sain. L'état `starting`, une santé inconnue et un appel de création réussi
n'établissent pas la récupération. Un conteneur en cours d'exécution observé comme `healthy`
(ou ne déclarant aucune sonde native), sans échec de configuration requise, réinitialise le délai.
Le backoff reste visible dans le journal de diagnostic du démon.

La récupération d'un conteneur non sain requiert l'ensemble des conditions suivantes :

- Des sondes Docker différentes, terminées et en échec pour le même ID complet de conteneur et le même
  `StartedAt` ; la relecture d'un résultat en cache ne compte pas comme un nouvel échec.
- Au moins 60 secondes écoulées depuis la première observation valide de cette incarnation
  non saine, avec un nouvel échec à l'échéance ou après celle-ci.
- Une dernière sonde ne datant pas de plus de 60 secondes, ni datée dans le futur ni antérieure au
  démarrage actuel du conteneur. Des preuves natives manquantes ou invalides laissent le
  conteneur en place et journalisent la raison pour laquelle la récupération attend.
- Un délai de nouvelle tentative expiré et une inspection native fraîche immédiatement avant
  la suppression. Un conteneur rétabli, redémarré ou remplacé annule cette décision.

L'état `restarting` propre à Docker est laissé à sa politique de redémarrage native. La récupération
automatique de santé et le provisionnement ordinaire utilisent le même verrou de mutation par conteneur,
et tous deux se vident avant le transfert de la propriété de surveillance. Seul l'ID natif exact
doté des étiquettes d'allocation Omnitron correspondantes peut être supprimé. La sortie de commande de la sonde
est exclue de `healthCheck` ; les métadonnées ne contiennent que l'heure d'achèvement
et le code de sortie, de sorte que la sortie de commande ne puisse pas fuiter via ce champ de diagnostic.

Le transfert de backend conserve les preuves d'échec natives et les délais de nouvelle tentative. L'importation d'un
instantané plus ancien démarre une nouvelle fenêtre de confirmation : les compteurs de sondage historiques ne peuvent pas
prouver des échecs distincts. Un retour à une version antérieure du backend restaure la politique de récupération
de cette version ; il ne conserve pas les garanties de sécurité plus récentes.

Pour vérifier les horodatages réels des sondes Docker et le délai de grâce écoulé, exécutez
`node test/runtime/native-health-recovery.mjs dist` depuis `apps/omnitron` après
la compilation. Il utilise une image `alpine:3.24` en cache dans un conteneur jetable avec
0,25 CPU, 32 Mio de mémoire, sans réseau, sans ports ni volumes. Il observe l'échec réel
et la récupération pendant au moins 60 secondes, puis ne supprime que son propre conteneur.

## Nettoyeur de points de terminaison fantômes {#phantom-endpoint-janitor}

Les applications qui plantent ou sont supprimées laissent des injections d'environnement obsolètes
dans le magasin d'état. Le nettoyeur fantôme les balaie :

- Points de terminaison référencés uniquement par des applications supprimées → marqués comme fantômes.
- Les points de terminaison fantômes plus anciens que la fenêtre de rétention sont supprimés
  du magasin d'état.
- Les conteneurs Docker sous-jacents ne sont pas supprimés, sauf demande
  explicite (l'opérateur peut vouloir conserver les données).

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
du démon (`omnitron secret set X ...`). Les secrets sont résolus
**au moment de l'injection** — jamais écrits sur le disque.

## Contrôles de santé par service {#health-checks-per-service}

Un contrôle de santé est une simple paire discriminée `{ type, target }`,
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

Quatre types de sonde — `http`, `tcp`, `command` et `jsonrpc` (pour les démons JSON-RPC 2.0
et les nœuds RPC). Le portail d'infrastructure les utilise pour décider quand
ouvrir la barrière de démarrage pour les applications dépendantes.

### Sondes JSON-RPC bornées et comptes de sonde privés {#bounded-jsonrpc-probes}

Les contrôles de santé JSON-RPC conservent leur commande `CMD-SHELL` existante et leur
`containerSpecHash` à moins que vous n'activiez `boundedProbe: true` (un
`docker.healthCheck` explicite a toujours la priorité). L'activation ou la désactivation de `boundedProbe` modifie
le contrôle de santé Docker immuable et nécessite un remplacement examiné du conteneur dans
les deux sens (`--infrastructure preserve` refuse les discordances de spécification) :

- **Délais budgétés et options `curl` sûres :** Requiert un `timeout` Docker externe `>= 2ms`
  (par défaut `'10s'`). Omnitron alloue au temps de transfert total 80 % du délai
  Docker et au délai de connexion la moitié de celui-ci jusqu'à `2s` (min `1ms` ; par ex., `10s`
  → `2s` de connexion, `8s` pour `--max-time`) et exécute `curl -q -sf --globoff --noproxy '*'`
  (désactivant `.curlrc`, les proxys et le globbing d'URL). Sans `requireResult`, il
  remplace le shell externe par `exec curl ... --output /dev/null`.
- **Validation JSON-RPC 2.0 stricte (`requireResult: true`) :** Requiert
  `boundedProbe: true`, `curl` 8.4+ et `jq` à l'intérieur du conteneur. Plafonne la taille de la réponse
  à `--max-filesize 65536` (64 Kio) et vérifie le code de sortie curl `0`, le statut HTTP `200`,
  et un objet JSON-RPC 2.0 unique (`jsonrpc == "2.0"`, `id == "health"`, aucun champ
  `error`, `has("result")`, `.result != null` — `false` et `0` sont valides —
  et des nombres finis). L'absence de `jq` fait échouer la sonde ; le corps et les erreurs d'analyse sont
  ignorés afin que la sortie de la sonde ne puisse pas fuiter.
- **Identifiants de sonde provisionnés par le coffre (`probeNetrcFile` / `probeNetrcAuth`) :**
  Provisionnez ou effectuez la rotation des identifiants avec
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  qui écrit `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` dans un
  répertoire `0700`). Montez le **répertoire parent** en lecture seule (`readonly: true`,
  jamais un montage direct de fichier, qui fige l'ancien inode lors des rotations atomiques) dans
  `docker.volumes`, puis définissez `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true`, et omettez `auth` en ligne.
  Les démons authentifiés par cookie nécessitent une commande `command` personnalisée ou `docker.healthCheck`.

## Intégration de la passerelle API {#api-gateway-integration}

Lorsque `gateway` est configuré (prédéfini ou personnalisé), Omnitron
matérialise une configuration OpenResty à partir de votre `configDir` ainsi que des
tables d'upstreams générées automatiquement. C'est le rôle de `gateway-generator.ts`.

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
configuration nginx rédigée par l'opérateur ne change — la table d'upstreams générée
pointe toujours vers l'emplacement actuel. Définissez `GATEWAY_UPSTREAM_TRANSPORT=unix`
lors du routage vers des sockets de domaine Unix locaux ; Omnitron n'ouvre des règles
de pare-feu TCP hôte conditionnelles que lorsque les upstreams TCP l'exigent.

## Entrée publique gérée par l'hôte {#host-owned-public-ingress}

Pour les hôtes Linux de production multi-locataires, `OmnitronInfra` détient un
conteneur OpenResty public indépendamment des stacks applicatives et des
redémarrages du démon. Il porte des étiquettes dédiées `omnitron.host-ingress.*`
et omet volontairement `omnitron.managed`, ainsi que les étiquettes de projet et
de stack, afin que les arrêts de stack et la commande `infra down` ordinaire ne
le sélectionnent jamais. L'état et les instantanés de certificats privés
immuables résident dans `~/.omnitron/host-ingress` (à sauvegarder avec des
permissions restrictives) ; la publication utilise `--pull never` sur une image
épinglée par condensat `@sha256:...`, un verrou Linux `flock` et des limites de
conteneur bornées (`1` worker, `1` CPU, `256 MiB` de RAM, `64` PID, `64 MiB` de
tmpfs).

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

Les applications publient leurs routes via des générations à comparaison et
échange (compare-and-swap) indexées par le tuple complet du propriétaire
`(project, stack, app)` (`expectedGeneration: null` uniquement lors de la
première publication ; les upstreams sont restreints aux adresses littérales
`127.0.0.1` ou `::1` ; `maxBodyBytes` vaut `16 MiB` par défaut dans les bornes
`1–128 MiB`) :

| Commande | Effet |
| -------- | ----- |
| `omnitron --json infra ingress status` | État en lecture seule : `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Contrôle d'admission en lecture seule (propriété, ports réservés, schéma, correspondance SAN/clé du certificat ; signale `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Préparation immuable + véritable `nginx -t` sans modifier `current` (`nativeConfigValidated: true`, renvoie `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Publication atomique par lien symbolique + acquittement de génération sur loopback (prend en charge `preparedOwnerRevision` et le `takeover` initial historique) |
| `omnitron --json infra ingress remove <manifest>` | Supprime un propriétaire `(project, stack, app)` tout en conservant les autres locataires intacts |
| `omnitron --json infra ingress restore <manifest>` | Restaure un propriétaire vers `fromGeneration` sous la garde de `expectedGeneration` + `expectedOwnerRevision` sans affecter les autres locataires |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Annule la passation initiale de l'origine historique de séquence 1 avant qu'un second locataire ne rejoigne l'hôte |
| `omnitron --json infra ingress recover` | Termine ou annule un journal de publication ou de passation interrompu après un plantage |

Pour placer un locataire en maintenance lors d'un déploiement sans perturber
les autres locataires, conservez ses domaines, son TLS et `reservedPorts`, et
remplacez ses emplacements par `[{ "path": "/", "deny": 503 }]` (renvoie
`503`, `Retry-After: 60`, `Cache-Control: no-store`). Pour la migration initiale
depuis une origine sur réseau hôte gérée par l'application, fournissez un
descripteur `takeover` (`containerId`, `containerName`, `expectedLabels` et
sonde d'empreinte DER feuille épinglée `certificateSha256`) lors du premier
`validate`/`apply` ; `stack start --infrastructure preserve --dry-run` suit le
prédécesseur vérifié sous `retainedIngress`. Un `stack stop` complet peut
désormais terminer la suppression du projet d'origine une fois ses routes
retirées, en vérifiant la génération de service ultérieure, le proxy hôte actif
et l'identité du prédécesseur retiré tout en bloquant la recréation automatique
pendant un arrêt incomplet. Voir
[HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-INGRESS.md).

## Racines de stockage et réservations par lots {#storage-roots-and-batch-reservations}

Les tâches de longue durée qui font croître des volumes locaux ou le stockage
objet MinIO peuvent coordonner la capacité via des réservations SQLite gérées
par le contrôleur plutôt que de se disputer l'espace disque disponible.
Enregistrez les identités de système de fichiers locales à l'instance
(`device` + `inode`) pour les images de VM, le stockage sous-jacent et les
répertoires temporaires avec
`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)`
(les valeurs initiales peuvent être amorcées via `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` et `OMNITRON_STORAGE_SCRATCH_ROOT`, persistées
sous `SavedDaemonConfig.storageRoots` et jamais exposées dans les paramètres
RPC du démon). Sur un démon maître géré avec des racines de stockage
virtuelles configurées, ces mêmes racines activent également la
[protection de réserve des métriques du contrôleur](./observability.md#metric-persistence-and-confirmation).

Deux sous-chemins publics exposent les assistants partagés d'admission et de
budget :

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError`) — réserve
  la croissance maximale à travers les périphériques partagés, les limites par
  point de montage et les racines VM/backing/scratch (en tenant compte d'une
  croissance `2x` sur `minio-data`), soumet chaque lot par rapport à une
  observation récente (`OmnitronInfra.observeStorage`, `reserveStorage`,
  `submitStorage`, `settleStorage`) et conserve les tickets en cours entre les
  redémarrages du contrôleur. Passez `observedSettlement: true` sur
  `StorageBatch` pour exiger une égalité exacte du ticket lors de
  `submitStorage`/`settleStorage` ainsi qu'une nouvelle observation post-écriture
  (`settleStorage({ ticket, outcome, snapshot })`) correspondant au propriétaire
  et à la topologie courants avant de libérer la capacité (si un contrôleur
  historique omet `observedSettlement: true` sur le bail renvoyé,
  `runStorageBatch` annule la réservation non soumise et renvoie
  `{ state: 'reconcile', batch }` au lieu de se rabattre sur une écriture non
  protégée). Après une réponse perdue, réconciliez via
  `OmnitronInfra.storageStatus` avant de régler ou de soumettre à nouveau.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`) — calcule la réserve par système de fichiers
  (1/64 de la capacité bornée entre 1 et 8 Gio) et la marge d'écriture MinIO
  (plancher de 1 % plus 1 Gio pour les parties de taille inconnue ou `2x` pour
  les parties de taille connue). La Console (**Containers → Check space**) et
  `omnitron doctor --volumes-only` lisent ces mêmes marges.

### Tâches de stockage de confiance et journal local borné {#trusted-storage-jobs}

Pour les ordonnanceurs de confiance qui doivent survivre aux plantages de
workers sans double exécution ni libération prématurée de la capacité réservée,
associez `openStorageJournal` à `bindStorageJob` (voir
[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/docs/storage-jobs.md)) :

- **Épinglage de politique (`StorageJobPolicy`)** : épingle `project`, `stack`,
  `job`, `expectedOwner`, jusqu'à `32` destinations `(service, role)` uniques
  (`role` parmi `'postgres-data' | 'postgres-wal' | 'minio-data'`,
  `containerId` hexadécimal sur 64 caractères, `startedAt`, `mount` absolu,
  `maxBytes` positif) et `maxScratchBytes` en option. Tout épinglage
  `'postgres-data'` requiert un épinglage `'postgres-wal'` correspondant pour le
  même `service` (et inversement).
- **Invariants d'exécution et de système de fichiers (`openStorageJournal`)** :
  charge `node:sqlite` paresseusement et requiert **POSIX + `node:sqlite` avec
  `enableDefensive` et `StatementSync.prototype.iterate`** (référence testée :
  **Node.js 24.13.0**). Le chemin du journal doit être un chemin canonique sans
  lien symbolique à l'intérieur d'un répertoire `0700` appartenant à
  `process.getuid()`, avec un fichier à lien unique `0600` (`umask 077`
  recommandé) et une `integrityKey` stable de 32 octets stockée hors de SQLite
  (mise à zéro lors de `close()`). Passez `create: true` **une seule fois** lors
  du provisionnement et omettez-le lors des démarrages ordinaires. Toutes les
  métadonnées et tous les enregistrements par emplacement sont complétés à
  largeur fixe et scellés par HMAC-SHA256 afin que les mises à jour terminales
  ne fassent jamais croître la base de données à pleine capacité et qu'aucun
  identifiant métier, propriétaire, point de montage ou condensat n'apparaisse
  en clair sur le disque.
- **Capacité bornée (`StorageJournalFullError`)** : `maxEntries` vaut par défaut
  `1024` identifiants sur la durée de vie (y compris les entrées réglées et
  annulées). `store.capacity()` renvoie `{ limit, used, remaining,
  maxDatabaseBytes, settlementReserveBytes, quotaBytes }` — pour
  `maxEntries = 1024`, `maxDatabaseBytes` vaut `8,25 Mio`
  (`(maxEntries + 32) * 8192`), `settlementReserveBytes` vaut `17,5 Mio`
  (`2 * maxDatabaseBytes + 1 MiB`) et `quotaBytes` vaut `25,75 Mio`. L'épuisement
  du budget d'identifiants ou du quota de système de fichiers lève
  `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`,
  `reason: 'limit' | 'storage'`).
- **Exécution contre reprise** : n'appelez `store.approve(approval)` que pour
  une opération autorisée jamais vue auparavant, persistez la `StorageJobKey`
  renvoyée et exécutez `jobs.run(key.id)`. `run(id)` utilise
  `observedSettlement: true`, vérifie le propriétaire courant et le reçu avant
  de consommer l'unique droit de règlement durable (en préservant l'éligibilité
  au règlement si l'accès expire lors de la lecture finale du reçu) et renvoie
  `{ state: 'reconcile', batch }` pour toute issue incertaine. Après un
  redémarrage, rouvrez le journal sans `create: true`, vérifiez
  `store.matchesApproval(reconstructed, savedKey)` et appelez
  `jobs.reconcile(savedKey.id)` — `reconcile` ne réserve, ne soumet ni
  n'exécute jamais de nouveau travail et n'appelle jamais `approve()`.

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

Lors de la migration d'une stack hors d'une infrastructure historique gérée par
l'hôte (`postgres`, `minio`, `nominatim`), `OmnitronRetainedBindings`
(`omnitron retained-bindings`) s'exécute sur le socket Unix local comme un
protocole de dépositaire explicite utilisant un scellement bilatéral
Ed25519 + X25519 ECDH-ES/A256GCM :

| Commande | Effet |
| -------- | ----- |
| `omnitron retained-bindings identity` | Affiche l'identité de clé publique du dépositaire pour le scellement bilatéral |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Approuve un ticket de liaison historique examiné par rapport au condensat exact de sa déclaration |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Scelle ou applique une capsule de liaison approuvée vers un nouveau fichier de sortie |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Révoque un ticket de liaison précédemment approuvé |

## Surface CLI {#cli-surface}

| Commande | Effet |
| -------- | ----- |
| `omnitron infra up` | Provisionne toute l'infrastructure |
| `omnitron infra down` | Arrête et supprime les conteneurs autonomes gérés selon leurs ID Docker observés. Leurs volumes sont conservés. L'option historique `--volumes` renvoie une erreur. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Inventaire de l'hôte local ou conteneurs observés et configuration de la stack sélectionnée |
| `omnitron infra logs [service] [-f] [-n N]` | Suit les journaux des conteneurs |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Ouvre l'interpréteur PostgreSQL de la stack locale ou exécute une requête SQL une fois. La commande renvoie le code de sortie du client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Ouvre l'interpréteur Redis de la stack locale ou exécute une commande Redis dans la base de données sélectionnée. |
| `omnitron infra migrate [app] [--dry-run]` | Résout et exécute les scripts de migration des paquets de l'espace de travail dans l'ordre des dépendances. Utilisez `--dry-run` pour inspecter les paquets. |
| `omnitron infra reset --yes` | Recrée les conteneurs autonomes gérés et réutilise leurs volumes existants. |

Lorsque plusieurs stacks disposent du même service sur un hôte, sélectionnez
explicitement la stack propriétaire. La CLI fait correspondre les étiquettes de
projet et de stack et ouvre le conteneur inspecté par son ID. Une base de
données applicative ciblée manquante termine la commande par une erreur. Pour
une stack distante, ouvrez un terminal sur son nœud et exécutez-y la commande.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Référence complète : [CLI / Infrastructure](./cli.md#infrastructure).

## Modes de défaillance {#failure-modes}

| Symptôme | Cause | Correctif |
| ------- | ----- | --- |
| Application bloquée sur « waiting for infrastructure » | Service critique défaillant ou expirant (timeout) | Exécutez `omnitron infra status` pour vérifier ; augmentez `startupTimeout` |
| `omnitron infra up` signale une collision de ports | Deux stacks se disputent le même port | Utilisez `portOffsets` dans les paramètres de la stack |
| Le réconciliateur recrée sans cesse un conteneur | L'image a changé mais le cache est obsolète | `docker pull` ou `omnitron infra reset` |
| Variables d'environnement fantômes dans l'application | Ancienne déclaration de service non nettoyée | Le nettoyeur de fantômes s'en charge automatiquement ; relancez après la fenêtre de rétention |
| Le contrôle de santé réussit mais l'application ne peut pas se connecter | Pare-feu réseau / discordance de réseau Docker | Vérifiez que le conteneur est sur le bon réseau ; consultez `omnitron infra logs <service>` |

## Anti-patterns {#anti-patterns}

- **Coder `DATABASE_URL` en dur dans le code de l'application.** Tout l'intérêt
  du sous-système est de l'injecter. Lisez `process.env.DATABASE_URL`.
- **Omettre `critical: true` sur les services essentiels.** Sans cela,
  l'application démarre avant que la base de données ne soit prête et plante
  brutalement. La valeur par défaut est `true` ; laissez-la telle quelle.
- **Partager une instance `redis` entre dev et staging sans décalages
  de base.** Les espaces de clés entrent en collision. Utilisez `portOffsets` et
  `redisDbOffset`.
- **Utiliser la réinitialisation du conteneur pour vider une base de données.** La réinitialisation conserve les volumes nommés. Utilisez la procédure de maintenance validée propre à la base de données pour modifier son contenu.
- **Intégrer des secrets en littéral dans les modèles d'environnement.** Utilisez
  le modèle `${secret:X}` ; le démon déchiffre la valeur au moment de l'injection.
- **Contourner le résolveur pour écrire du Docker Compose à la main.**
  Les dérives par rapport à `omnitron.config.ts` provoquent des boucles de réconciliation incessantes.

## État de préparation avant le provisionnement {#readiness-before-provisioning}

Utilisez `omnitron stack diagnose <project> <stack>` ou **Stacks → Diagnose** avant
de démarrer un environnement. Il s'agit d'une observation, et non d'une exécution à blanc
des hooks d'application. Cette commande résout le plan d'infrastructure local à l'aide du même
résolveur que le provisionnement, sans réserver de ports ni enregistrer de nouveau propriétaire.

Les besoins en bases de données et en buckets déduits automatiquement sont conservés malgré
les surcharges explicites de ports ou d'identifiants. Des déclarations conflictuelles pour un même
conteneur entraînent le rejet du plan au lieu de retenir silencieusement la spécification de la première
application. Un préréglage de service invalide fait échouer la résolution plutôt que de se rabattre sur un autre
plan hérité. Consultez les [rapports de préparation de la Console](./console.md#stacks) pour la couverture et les
[codes de sortie de la CLI](./cli.md#stack-management) pour l'automatisation.

## Voir aussi {#see-also}

- [Configuration](./configuration.md) — là où se trouve `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Référence des services](./services-reference.md) — méthodes de `OmnitronInfra`
- [Architecture](./architecture.md#infrastructure-subsystem) — comment cela s'intègre
