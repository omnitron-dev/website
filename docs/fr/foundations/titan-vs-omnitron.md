---
sidebar_position: 4
id: "fr/foundations/titan-vs-omnitron"
slug: "/fr/docs/foundations/titan-vs-omnitron"
title: "Titan face à Omnitron"
description: "Titan fonctionne de manière autonome. Omnitron est une plateforme de niveau supérieur optionnelle bâtie par-dessus."
locale: "fr"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "0fb580061f46e289"
---

# Titan face à Omnitron {#titan-vs-omnitron}

Il s'agit de **deux couches distinctes**. La plupart des projets utilisent **Titan
seul** — c'est un framework backend complet. **Omnitron est
optionnel** : c'est une plateforme de niveau supérieur qui supervise, déploie
et exploite plusieurs applications Titan ensemble.

Cette page trace la frontière avec précision afin que vous sachiez quoi installer
et quoi ignorer.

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

**Omnitron = l'opérateur.** Supervisez plusieurs backends, fournissez
l'interface opérateur / la CLI / la surface pour agents.

## Titan seul (sans Omnitron) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` est **un framework backend autonome**.
Vous pouvez construire un service de production complet avec seulement Titan et
les modules dont vous avez besoin. Aucun démon, aucun runtime supplémentaire, aucune surcharge
d'exploitation — simplement un processus Node.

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
// Application.create() installs graceful SIGTERM/SIGINT shutdown handlers automatically
// (pass `processHandlers: false` only when a host manages signals itself).
```

Exécutez avec :

```bash
node dist/main.js
```

Vous disposez de **tout** :

| Fonctionnalité | Provenance |
| -------------- | ---------- |
| Injection de dépendances par décorateurs | cœur de Titan |
| **Netron RPC côté serveur** avec les 4 transports (HTTP/WS/TCP/Unix) | cœur de Titan (exports de sous-chemins : `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Middleware d'authentification côté serveur (JWT, contexte RLS, limitation de débit) | cœur de Titan (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Routage multi-backend côté serveur | cœur de Titan (`titan/netron/multi-backend`) |
| Système de modules | cœur de Titan |
| Hooks de cycle de vie (`onInit` / `onStart` / `onStop` / `onDestroy`) | cœur de Titan |
| Arrêt progressif (*graceful shutdown*) | cœur de Titan |
| Validation | cœur de Titan + zod |
| Erreurs typées sur le réseau | cœur de Titan |
| Journalisation structurée | `LoggerModule` (intégré) |
| Configuration validée par schéma | `ConfigModule` (intégré) |
| Authentification JWT + JWKS | `titan-auth` |
| Base de données + RLS + migrations | `titan-database` |
| Cache multiniveau | `titan-cache` |
| Tâches cron / intervalles / délais | `titan-scheduler` |
| Sondes de santé pour k8s | `titan-health` |
| Verrous distribués | `titan-lock` |
| Limitation de débit (*rate limiting*) | `titan-ratelimit` |
| Pools de workers / gestion de processus | `titan-pm` |
| Registre de métriques, historique et export texte optionnel | `titan-metrics` |
| Canaux de notification et contrats d'extension | `titan-notifications` |
| Découverte de services | `titan-discovery` |
| Bus d'événements en mémoire (*in-process*) | `titan-events` |
| Client Redis géré | `titan-redis` |
| Stockage d'objets local et S3 | `titan-storage` |
| Serveur d'envoi SMTP et boîte d'envoi SQL (*outbox*) | `titan-mailer` |
| Services documentaires et adaptateur MCP | `titan-lumen` |
| Relais de télémétrie adossé à un WAL | `titan-telemetry-relay` |
| Authentification navigateur inter-onglets | `netron-browser` + `AuthenticationClient` |
| Hooks React pour RPC | `netron-react` |
| Système de design UI | `prism` |

**C'est une pile complète.** Exécutez-la sous n'importe quel superviseur de
processus : PM2, systemd, Docker, Kubernetes, Fly, Railway,
Render — Titan n'est qu'un simple processus Node.

## Ce qu'apporte Omnitron {#what-omnitron-adds}

`@omnitron-dev/omnitron` est **une plateforme de niveau supérieur optionnelle**
qui **utilise Titan en interne** (c'est elle-même une application Titan)
et **supervise d'autres applications Titan**.

Elle ajoute, **en plus** de ce que Titan vous offre déjà :

| Capacité | Ce qu'elle fait |
| -------- | --------------- |
| **Supervision** | En mode résident, le propriétaire (*owner*) gère les applications et le gardien (*guardian*) supervise le backend. [Limites des rôles](../omnitron/architecture.md#component-map) |
| **Cycle de vie multi-applications** | `omnitron up` démarre une flotte d'applications Titan avec un ordonnancement déclaratif (`dependsOn`) |
| **Plus de 75 sous-commandes CLI** | `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` pour n'importe quelle application |
| **Console web (Omnitron Console)** | Interface React + Vite + Prism : tableaux de bord, journaux, métriques, traces, vue de flotte, MCP — sur `http://localhost:9800` |
| **Plus de 20 services RPC de gestion** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Infrastructure déclarative** | `omnitronConfig` par application déclare Postgres/Redis/S3/démons personnalisés ; le réconciliateur provisionne via Docker (dev) ou des hooks bare-metal (prod) |
| **Modèle Projet + Stack** | Plusieurs projets × plusieurs environnements (dev/staging/prod) supervisés côte à côte |
| **Mode cluster** | Multi-nœuds avec élection de leader basée sur des baux PostgreSQL (`leaseTtlMs` 15 s, `heartbeatInterval` 2 s) + réplication d'état |
| **Flotte (*Fleet*)** | Inventaire de démons distants + opérations inter-nœuds |
| **Rechargement à chaud en dev** | Le surveillant de fichiers recompile et redémarre les applications à chaque enregistrement |
| **Agrégation de journaux par application** | Rotation, rétention, requêtes structurées — `omnitron logs api -f -g error -l warn` |
| **État persistant** | Une version sélectionnée et les arrêts administratifs survivent au redémarrage du démon. [Gestion des stacks](../omnitron/cli.md#stack-management) |
| **Coffre de secrets chiffré** | `omnitron secret set/get/list/delete` avec chiffrement au repos |
| **Service de sauvegarde** | `omnitron backup create/restore` pour les bases de données gérées |
| **Workflows de déploiement** | [Prévisualiser et vérifier une version](../deployment/index.md#preview-the-change) pour une stack enregistrée |
| **Pipelines CI/CD** | Définition et exécution de pipelines de première classe |
| **Intégration Kubernetes** | `omnitron k8s pods/deploy scale` depuis la même CLI |
| **Inventaire des nœuds + moniteur de santé** | Contrôles de santé via SSH, barres de disponibilité sur 90 jours |
| **Serveur MCP pour agents IA** | `omnitron kb mcp` expose 60 outils typés (49 outils démon + 11 outils KB) aux agents |
| **Base de connaissances** | Recherche hybride plein texte + sémantique dans la base de code |
| **Passerelle API** | Passerelle OpenResty optionnelle avec mode maintenance en Lua |
| **Services cachés Tor** | Exposition `.onion` optionnelle pour les surfaces opérateur |

Ce n'est pas « Titan avec des options » — c'est une plateforme distincte qui
se trouve *utiliser* Titan comme substrat d'exécution.

## Quand utiliser Omnitron {#when-you-need-omnitron}

Optez pour Omnitron lorsque **l'un** de ces cas s'applique :

- **≥ 2 applications Titan** à démarrer, arrêter et inspecter ensemble.
- **Multi-environnement** — des stacks dev / staging / prod sur le
  même hôte sans orchestration de conteneurs.
- **Flotte multi-nœuds** — coordonner des applications sur plusieurs machines
  depuis une seule surface opérateur.
- **Console web** — vous voulez une interface graphique pour l'exploitation, pas seulement une CLI.
- **Infrastructure déclarative** — `omnitronConfig: { database: true,
  redis: true, s3: true }` sans avoir à vous soucier du provisionnement.
- **Intégration d'agents IA** — `omnitron kb mcp` pour permettre aux agents de
  piloter la plateforme.
- **RBAC au niveau opérateur** — trois rôles (viewer / operator /
  admin) par-dessus l'authentification utilisateur de votre application.

## Quand s'en passer {#when-you-dont}

Omnitron est **surdimensionné** pour :

- **Une seule application Titan** sur une seule machine — `node dist/main.js`
  suffit largement.
- **Environnement déjà conteneurisé** — si Docker Compose / Kubernetes /
  Fly est votre superviseur, la supervision d'Omnitron fait doublon. Exécutez
  les applications Titan directement dans vos conteneurs.
- **Edge / serverless** — Cloudflare Workers, Deno Deploy,
  AWS Lambda. Le démon Omnitron suppose Node + des sockets Unix ; il
  ne convient pas à ces runtimes.
- **Microservice à usage unique** — une équipe, un service, un
  déploiement. La surcharge de la plateforme n'est pas rentable.
- **Petits projets (≤ 2 applications, une seule équipe)** — Titan + votre
  gestionnaire de processus préféré reste plus simple.

## Chemins de migration {#migration-paths}

### Commencer avec Titan seul {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### Ajouter Omnitron plus tard {#add-omnitron-later}

La même application Titan **fonctionne sans modification** sous Omnitron. Ajoutez
simplement la configuration de l'écosystème :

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

Le code source de l'application Titan — `@Service`, `@Module`, `@Public`,
logique métier, modules — **ne change pas**. Les mêmes endpoints Netron
continuent de fonctionner ; les clients n'ont besoin d'aucune modification.

### Retirer Omnitron plus tard {#drop-omnitron-later}

Tout aussi simple dans l'autre sens : remplacez `omnitron up` par `node
dist/main.js` (en reprenant le démarrage de type `main.ts` d'origine) ou par
votre orchestrateur de conteneurs. Titan continue de fonctionner.

## Comparaison des coûts {#cost-comparison}

| Critère | Titan seul | Titan + Omnitron |
| ------- | ---------- | ---------------- |
| Empreinte mémoire à l'exécution | ~5–15 Mo résidents par application | + démon ~50 Mo |
| Temps de démarrage | Quelques secondes (selon les modules) | + démon ~1–2 s |
| Courbe d'apprentissage opérateur | Lire la documentation Titan | Lire Titan + CLI Omnitron |
| Surface d'exploitation | Gestionnaire de processus + hébergement DB/Redis | Démon + interface d'exploitation |
| Rechargement à chaud en dev | `tsx watch` / `nodemon` | Intégré à `omnitron up` |
| Agrégation des journaux | stdout → collecteur de journaux | Tampon circulaire et rotation intégrés |
| Supervision multi-applications | Votre orchestrateur de conteneurs | Intégrée |
| Gestion de la configuration | `omnitron.config.ts` non nécessaire | `omnitron.config.ts` déclare l'écosystème |

## Ce que couvre la documentation pour chacun {#what-the-docs-cover-for-each}

| Section | Couche |
| ------- | ------ |
| [Aperçu de Titan](../titan/overview.md) | Cœur de Titan |
| [Modules Titan](../titan/modules) | Les paquets de modules officiels — tous utilisables sans Omnitron |
| [Frontend / Netron](../frontend/netron) | Côté navigateur ; fonctionne que le backend soit Titan seul ou supervisé par Omnitron |
| [Aperçu d'Omnitron](../omnitron/overview.md) | Spécifique à Omnitron |
| [CLI Omnitron](../omnitron/cli.md) | Les 75+ commandes — pertinentes uniquement si vous utilisez Omnitron |
| [Guides de déploiement](../deployment) | Les deux couches — parcours d'installation pour Titan seul et supervisé par Omnitron |
| [Tutoriel](../tutorial) | Construit avec Titan ; la dernière étape déploie avec Docker Compose et utilise `@omnitron-dev/omnitron/migration` pour les migrations autonomes (sans démon Omnitron) |

## Chiffres concrets {#real-numbers}

Base indicative pour un petit projet (une application Titan, un Postgres unique, deux
routes HTTP — mesurez votre propre charge et votre matériel avant de dimensionner) :

| Configuration | RAM indicative | Temps de démarrage indicatif | Lignes de configuration |
| ------------- | -------------- | ---------------------------- | ----------------------- |
| Titan seul, `node dist/main.js` | ~80 Mo | ~1,5 s | ~15 lignes (`main.ts`) |
| Titan + démon Omnitron | ~130 Mo (app + démon) | ~2,5 s | + 20 lignes (`omnitron.config.ts` + `bootstrap.ts`) |

Pour une seule application, le surcoût du démon est perceptible ; avec plusieurs applications sur
un même hôte, un unique démon supervise l'ensemble au lieu de dupliquer
la supervision par service.

## En résumé {#tldr}

**Titan est le framework. Vous en avez probablement besoin.**

**Omnitron est la plateforme. Vous n'en avez probablement pas besoin — jusqu'au jour où c'est le cas.**

| Votre situation… | À utiliser |
| ---------------- | ---------- |
| Une application Titan | Titan seul + votre gestionnaire de processus |
| 2 à 5 applications Titan dans un même dépôt | Titan + (PM2, Docker Compose ou Omnitron) |
| Multi-environnement / multi-nœuds | Omnitron |
| Besoin d'une UI d'exploitation + CLI + MCP pour agents | Omnitron |
| Edge / serverless | Titan seul (Omnitron ne convient pas) |
| Très grande échelle | Titan + Kubernetes (Omnitron optionnel dans k8s) |

## Voir aussi {#see-also}

- [Architecture](./architecture.md) — comment Titan se compose
- [Principes](./principles.md) — les règles derrière les deux couches
- [Comparaison](../comparison.md) — comment l'ensemble de la pile se compare aux alternatives
- [Aperçu d'Omnitron](../omnitron/overview.md) — si vous avez décidé d'utiliser Omnitron
- [Déploiement](../deployment) — comment livrer dans les deux cas
