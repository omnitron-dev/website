---
sidebar_position: 4
id: "fr/foundations/titan-vs-omnitron"
slug: "/fr/docs/foundations/titan-vs-omnitron"
title: "Titan face à Omnitron"
description: "Titan s'exécute de manière autonome. Omnitron est une plateforme de niveau supérieur optionnelle construite par-dessus."
locale: "fr"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "a3a58e575a3462c3"
---

# Titan face à Omnitron {#titan-vs-omnitron}

Il s'agit de **deux couches distinctes**. La plupart des projets utilisent **Titan seul** — c'est un framework backend complet. **Omnitron est optionnel** — une plateforme de niveau supérieur qui supervise, déploie et exploite plusieurs applications Titan ensemble.

Cette page trace précisément la frontière entre les deux afin que vous sachiez quoi installer et quoi ignorer.

## En un coup d'œil {#at-a-glance}

```mermaid
flowchart TB
  subgraph Titan["Titan — backend framework (always)"]
    direction LR
    App["Application.create(module)"]
    DI[Nexus DI container]
    Net[Netron RPC<br/>HTTP / WS / TCP / Unix]
    Lif[Lifecycle hooks]
    Mods[Modules: auth, cache, db, ...]
  end

  subgraph Omnitron["Omnitron — supervisor + control plane (opt-in)"]
    direction LR
    Daemon[Long-running daemon]
    CLI[75+ CLI commands]
    Console[Web console]
    Infra[Declarative infra provisioning]
    Cluster[Cluster + fleet]
    MCP[MCP server for AI agents]
  end

  Titan -. you can use this alone .-> Run1[node dist/index.js]
  Titan --> Omnitron
  Omnitron --> Run2[omnitron up — supervises N Titan apps]

  classDef titan fill:#e8f5e9,stroke:#43a047,color:#1b5e20
  classDef omni fill:#f3e5f5,stroke:#8e24aa,color:#4a148c
  class Titan titan
  class Omnitron omni
```

**Titan = le runtime.** Construisez un backend, exposez du RPC, exécutez-le.

**Omnitron = l'opérateur.** Supervisez plusieurs backends, fournissez l'interface opérateur / la CLI / la surface pour agents.

## Titan seul (sans Omnitron) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` est **un framework backend autonome**. Vous pouvez construire un service de production complet avec uniquement Titan et les modules dont vous avez besoin. Aucun daemon, aucun runtime supplémentaire, aucune surcharge opérationnelle — juste un processus Node.

```typescript
// my-app/src/main.ts — that's the whole entrypoint
import { Application, Module, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { TitanDatabaseModule } from '@omnitron-dev/titan-database';
import { TitanAuthModule }     from '@omnitron-dev/titan-auth';

@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { /* ... */ }
}

@Module({
  imports: [
    TitanDatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),
    TitanAuthModule.forRoot({ jwtSecret: env.JWT_SECRET }),
  ],
  providers: [UsersService],
})
class AppModule {}

const app = await Application.create(AppModule);
app.netron!.registerTransport('http', () => new HttpTransport());
app.netron!.registerTransportServer('http', {
  name: 'api',
  options: { host: '0.0.0.0', port: 3000 },
});

await app.start();
process.on('SIGTERM', () => app.stop());
```

Exécutez avec :

```bash
node dist/main.js
```

Vous obtenez **tout** :

| Fonctionnalité | Provenance |
| -------------- | ---------- |
| Injection de dépendances par décorateurs | cœur de Titan |
| **Netron RPC côté serveur** avec les 4 transports (HTTP/WS/TCP/Unix) | cœur de Titan (exports de sous-chemins : `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Middleware d'authentification côté serveur (JWT, contexte RLS, limitation de débit) | cœur de Titan (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Routage multi-backend côté serveur | cœur de Titan (`titan/netron/multi-backend`) |
| Système de modules | cœur de Titan |
| Hooks de cycle de vie (`onInit` / `onStart` / `onStop` / `onDestroy`) | cœur de Titan |
| Arrêt gracieux | cœur de Titan |
| Validation | cœur de Titan + zod |
| Erreurs typées sur le réseau | cœur de Titan |
| Journalisation structurée | `LoggerModule` (intégré) |
| Configuration validée par schéma | `ConfigModule` (intégré) |
| Authentification JWT + JWKS | `titan-auth` |
| Base de données + RLS + migrations | `titan-database` |
| Cache multi-niveaux | `titan-cache` |
| Cron / intervalles / délais d'expiration | `titan-scheduler` |
| Sondes de santé pour k8s | `titan-health` |
| Verrous distribués | `titan-lock` |
| Limitation de débit | `titan-ratelimit` |
| Pools de workers / gestion des processus | `titan-pm` |
| Registre de métriques, historique et export texte optionnel | `titan-metrics` |
| Canaux de notification et contrats d'extension | `titan-notifications` |
| Découverte de services | `titan-discovery` |
| Bus d'événements intra-processus | `titan-events` |
| Authentification navigateur inter-onglets | `netron-browser` + `AuthenticationClient` |
| Hooks React pour RPC | `netron-react` |
| Système de design UI | `prism` |

**C'est une stack complète.** Exécutez-la sous n'importe quel superviseur de processus : PM2, systemd, Docker, Kubernetes, Fly, Railway, Render — Titan est simplement un processus Node.

## Ce qu'apporte Omnitron {#what-omnitron-adds}

`@omnitron-dev/omnitron` est **une plateforme de niveau supérieur optionnelle** qui **utilise Titan en interne** (c'est elle-même une application Titan) et **supervise d'autres applications Titan**.

Elle ajoute, **en plus de** ce que Titan vous offre déjà :

| Capacité | Ce qu'elle fait |
| -------- | --------------- |
| **Supervision** | En mode résident, le propriétaire gère les applications et le gardien supervise le backend. [Séparation des rôles](../omnitron/architecture.md#component-map) |
| **Cycle de vie multi-applications** | `omnitron up` démarre une flotte d'applications Titan avec un ordonnancement déclaratif (`dependsOn`) |
| **Plus de 75 sous-commandes CLI** | `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` pour n'importe quelle application |
| **Console web (Omnitron Console)** | UI React + Vite + Prism : tableaux de bord, journaux, métriques, traces, vue flotte, MCP — sur `http://localhost:9800` |
| **Plus de 20 services RPC de gestion** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Infrastructure déclarative** | `omnitronConfig` par application déclare Postgres/Redis/S3/custom-daemons ; le réconciliateur provisionne via Docker (dev) ou des hooks bare-metal (prod) |
| **Modèle Projet + Stack** | Plusieurs projets × plusieurs environnements (dev/staging/prod) supervisés côte à côte |
| **Mode cluster** | Multi-nœuds avec élection de leader Raft simplifiée + réplication d'état |
| **Flotte** | Inventaire des daemons distants + opérations inter-nœuds |
| **Rechargement à chaud en dev** | Un observateur de fichiers recompile et redémarre les applications à chaque enregistrement |
| **Agrégation des journaux par application** | Rotation, rétention, requête structurée — `omnitron logs api -f -g error -l warn` |
| **État persistant** | Une version sélectionnée et les arrêts administratifs survivent au redémarrage du daemon. [Gestion des stacks](../omnitron/cli.md#stack-management) |
| **Coffre de secrets chiffré** | `omnitron secret set/get/list/delete` avec chiffrement au repos |
| **Service de sauvegarde** | `omnitron backup create/restore` pour les bases de données gérées |
| **Workflows de déploiement** | [Prévisualiser et vérifier une version](../deployment/index.md#preview-the-change) pour une stack enregistrée |
| **Pipelines CI/CD** | Définition et exécution de pipelines de première classe |
| **Intégration Kubernetes** | `omnitron k8s pods/deploy scale` depuis la même CLI |
| **Inventaire des nœuds + moniteur de santé** | Contrôles de santé via SSH, barres de disponibilité sur 90 jours |
| **Serveur MCP pour agents IA** | `omnitron kb mcp` expose 62 outils typés (51 outils daemon + 11 outils KB) aux agents |
| **Base de connaissances** | Recherche hybride plein texte + sémantique dans la base de code |
| **Passerelle API** | Passerelle OpenResty optionnelle avec mode maintenance Lua |
| **Services cachés Tor** | Exposition `.onion` optionnelle pour les surfaces opérateur |

Ce n'est pas « Titan avec des extras » — c'est une plateforme distincte qui se trouve *utiliser* Titan comme substrat d'exécution.

## Quand vous avez besoin d'Omnitron {#when-you-need-omnitron}

Optez pour Omnitron lorsque **l'un** de ces cas s'applique :

- **≥ 2 applications Titan** à démarrer, arrêter et inspecter ensemble.
- **Multi-environnement** — des stacks dev / staging / prod sur le même hôte sans orchestration de conteneurs.
- **Flotte multi-nœuds** — coordonner des applications entre plusieurs machines depuis une seule surface opérateur.
- **Console web** — vous souhaitez une interface graphique pour l'exploitation, pas uniquement une CLI.
- **Infrastructure déclarative** — `omnitronConfig: { database: true, redis: true, s3: true }` sans vous soucier du provisionnement.
- **Intégration d'agents IA** — `omnitron kb mcp` pour permettre aux agents de piloter la plateforme.
- **RBAC au niveau opérateur** — trois rôles (viewer / operator / admin) en plus de l'authentification utilisateur de votre application.

## Quand vous n'en avez pas besoin {#when-you-dont}

Omnitron est **surdimensionné** pour :

- **Une seule application Titan** exécutée sur une seule machine — `node dist/main.js` suffit amplement.
- **Déjà conteneurisé** — si Docker Compose / Kubernetes / Fly est votre superviseur, la supervision d'Omnitron fait double emploi. Exécutez directement les applications Titan dans des conteneurs.
- **Edge / serverless** — Cloudflare Workers, Deno Deploy, AWS Lambda. Le daemon Omnitron suppose Node + des sockets Unix ; il ne convient pas à ces runtimes.
- **Microservice à usage unique** — une équipe, un service, un déploiement. La surcharge du framework ne se rentabilise pas.
- **Petits projets (≤ 2 applications, une seule équipe)** — Titan + votre gestionnaire de processus préféré est plus simple.

## Parcours de migration {#migration-paths}

### Commencer avec Titan seul {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### Ajouter Omnitron plus tard {#add-omnitron-later}

La même application Titan **s'exécute sans modification** sous Omnitron. Ajoutez simplement la configuration d'écosystème :

```typescript
// omnitron.config.ts (new file at repo root)
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  apps: [
    { name: 'api', bootstrap: './apps/api/dist/bootstrap.js' },
  ],
});
```

Convertissez `main.ts` en `bootstrap.ts` :

```typescript
// apps/api/src/bootstrap.ts — was main.ts
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './app.module.js',
      transports: { http: { port: 3000 } },
    },
  ],
});
```

Exécutez :

```bash
omnitron up                      # starts daemon + api
```

Le code source de l'application Titan — `@Service`, `@Module`, `@Public`, logique métier, modules — **ne change pas**. Les mêmes points de terminaison Netron fonctionnent ; les clients continuent de fonctionner sans modification.

### Retirer Omnitron plus tard {#drop-omnitron-later}

Tout aussi simple dans le sens inverse : remplacez `omnitron up` par `node dist/main.js` (en reprenant le démarrage de type `main.ts` d'origine) ou par votre orchestrateur de conteneurs. Titan continue de fonctionner.

## Comparaison des coûts {#cost-comparison}

| Critère | Titan seul | Titan + Omnitron |
| ------- | ---------- | ---------------- |
| Taille du bundle à l'exécution | ~5–15 Mo résidents par application | + daemon ~50 Mo |
| Temps de démarrage | Quelques secondes (selon les modules) | + daemon ~1–2 s |
| Courbe d'apprentissage opérateur | Lire la documentation Titan | Lire Titan + CLI Omnitron |
| Surface d'exploitation | Gestionnaire de processus + hébergement BDD/Redis | Daemon + interface d'exploitation |
| Rechargement à chaud en dev | `tsx watch` / `nodemon` | Intégré dans `omnitron up` |
| Agrégation des journaux | stdout → collecteur de journaux | Tampon circulaire + rotation intégrés |
| Supervision multi-applications | Votre orchestrateur de conteneurs | Intégrée |
| Gestion de la configuration | `omnitron.config.ts` non nécessaire | `omnitron.config.ts` déclare l'écosystème |

## Ce que couvre la documentation pour chacun {#what-the-docs-cover-for-each}

| Section | Couche |
| ------- | ------ |
| [Présentation de Titan](../titan/overview.md) | Cœur de Titan |
| [Modules Titan](../titan/modules) | Les paquets de modules officiels — tous utilisables sans Omnitron |
| [Frontend / Netron](../frontend/netron) | Côté navigateur ; fonctionne que le backend soit Titan seul ou supervisé par Omnitron |
| [Présentation d'Omnitron](../omnitron/overview.md) | Spécifique à Omnitron |
| [CLI Omnitron](../omnitron/cli.md) | Les 75+ commandes — pertinentes uniquement si vous utilisez Omnitron |
| [Guides de déploiement](../deployment) | Les deux couches — parcours d'installation pour Titan seul et supervisé par Omnitron |
| [Tutoriel](../tutorial) | Construit avec Titan ; la dernière étape ajoute Docker (sans Omnitron) |

## Chiffres réels {#real-numbers}

Un petit projet (une application Titan, une instance Postgres, deux routes HTTP) :

| Configuration | RAM | Temps de démarrage | Lignes de configuration |
| ------------- | --- | ------------------ | ----------------------- |
| Titan seul, `node dist/main.js` | ~80 Mo | 1,5 s | ~15 lignes (`main.ts`) |
| Titan + daemon Omnitron | ~130 Mo (80 + 50 daemon) | 2,5 s | + 20 lignes (`omnitron.config.ts` + `bootstrap.ts`) |

Pour 1 application : le ratio est défavorable. Pour 5 applications : le même daemon, ~150 Mo au total contre 5 × 80 = 400 Mo si la supervision de chaque application était dupliquée.

## En résumé {#tldr}

**Titan est le framework. Vous en avez probablement besoin.**

**Omnitron est la plateforme. Vous n'en avez probablement pas besoin — jusqu'au jour où c'est le cas.**

| Vous avez… | Utilisez |
| ---------- | -------- |
| Une application Titan | Titan seul + votre gestionnaire de processus |
| 2 à 5 applications Titan dans un même dépôt | Titan + (PM2 ou Docker Compose ou Omnitron) |
| Multi-environnement / multi-nœuds | Omnitron |
| Besoin d'une interface d'exploitation + CLI + MCP pour agents | Omnitron |
| Edge / serverless | Titan seul (Omnitron ne convient pas) |
| La plus grande échelle possible | Titan + Kubernetes (Omnitron optionnel dans k8s) |

## Voir aussi {#see-also}

- [Architecture](./architecture.md) — comment Titan s'assemble
- [Principes](./principles.md) — les règles derrière les deux couches
- [Comparaison](../comparison.md) — comment l'ensemble de la stack se compare aux alternatives
- [Présentation d'Omnitron](../omnitron/overview.md) — si vous avez décidé que vous voulez Omnitron
- [Déploiement](../deployment) — comment livrer dans un cas comme dans l'autre
