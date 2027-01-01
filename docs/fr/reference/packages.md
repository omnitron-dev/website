---
sidebar_position: 1
id: "fr/reference/packages"
slug: "/fr/docs/reference/packages"
title: "Index des paquets"
description: "Tous les paquets publiés depuis le monorepo, regroupés par rôle."
locale: "fr"
canonicalId: "reference/packages"
canonicalSha256: "250b2f53b434bb82"
---

# Index des paquets {#package-index}

Ces paquets proviennent du [registre privé Omnitron](../getting-started/package-registry.md). Configurez votre projet et vérifiez l'accès en lecture avant d'exécuter les commandes d'installation.

Choisissez un paquet selon la partie du système que vous construisez. L'[index des API](./api-index.mdx) recense les points d'entrée publics et les déclarations de symboles au commit indexé. Pour un SDK source ou une application à versions mixtes, consultez le [guide de compatibilité](./compatibility.md) et les [frontières de composition](../foundations/composition.md).

## Côté serveur / Backend {#server-side--backend}

### Framework principal {#core-framework}

| Paquet | Description | Requis ? |
| ------- | ---- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Framework backend — injection de dépendances (DI), modules, cycle de vie, **Netron côté serveur avec les 4 transports (HTTP/WS/TCP/Unix) intégrés**, validation, erreurs | ✓ |

`@omnitron-dev/titan` est **autonome**. Netron côté serveur — y compris chaque transport — y est intégré sous forme d'exports de sous-chemins (`@omnitron-dev/titan/netron`, `@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`). Aucun paquet supplémentaire n'est nécessaire pour le serveur.

### Modules backend (optionnels) {#backend-modules-opt-in}

Paquets installables séparément issus de la même version du workspace. Installez les dépendances paires déclarées et les pilotes optionnels pour le backend sélectionné ; ne déduisez pas une compatibilité de version indépendante à partir de la frontière du paquet.

| Paquet | Fonction |
| ------- | ------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | Authentification JWT/JWKS (HS256 / RS256 / ES256), préréglages de session partagée, d'autorité de session et `service-token`, transports par cookie ou jeton Bearer et récupération du propriétaire |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | Cache LRU/LFU et adaptateur L2 optionnel fourni par l'appelant |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + migrations + plugin RLS |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Découverte de services adossée à Redis + signaux de vie (heartbeats) |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | Bus d'événements en mémoire (in-process) avec historique |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Sondes de santé et de disponibilité (au format k8s) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Verrous distribués Redis (scripts Lua, appartenance par UUID) |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Services documentaires hébergés par Titan, filtrage d'accès, édition en direct et adaptateur MCP |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | Service SMTP, modèles et worker optionnel de boîte d'envoi SQL durable (outbox) |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Compteurs, jauges et histogrammes natifs et stockage de séries temporelles ; export texte optionnel |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Livraison multicanal + DLQ + messagerie rotif |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Gestionnaire de processus / pools de workers / mise à l'échelle automatique |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Seau à jetons (token-bucket) / fenêtre glissante / fenêtre fixe |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Client Redis (clusters, sentinel, instances nommées) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Adaptateurs d'objets locaux et S3 |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Tâches cron / intervalles / délais d'expiration avec persistance |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Télémétrie en mode stockage et retransmission (adossée au WAL) |

## Côté navigateur / Frontend {#browser-side--frontend}

| Paquet | Framework | Requis lorsque |
| ------- | --------- | ------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Indépendant du framework** — JS natif, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | Vous développez un client navigateur qui appelle un backend Titan |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **React uniquement** — couche optionnelle au-dessus de netron-browser | Votre frontend utilise React |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **React uniquement** — système de design MUI v9 | Votre frontend utilise React et vous souhaitez des composants prêts à l'emploi |

**Matrice d'utilisation :**

| Stack frontend | Installation |
| -------------- | ------- |
| Vanilla JS / TypeScript | `netron-browser` uniquement |
| Vue 3 | `netron-browser` uniquement (à encapsuler dans `reactive`/`ref`) |
| Svelte | `netron-browser` uniquement (à encapsuler dans des stores) |
| Solid | `netron-browser` uniquement (à encapsuler dans des signaux) |
| Angular | `netron-browser` uniquement (à encapsuler dans des services / RxJS) |
| Lit | `netron-browser` uniquement |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ `prism` en option) |
| Web Worker | `netron-browser` uniquement |

## Documentation et publication (Lumen) {#documentation-and-publishing-lumen}

| Paquet | Rôle |
| ------- | ---- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | Compilateur de documentation statique, graphe de corpus, portes de vérification, recherche Pagefind et CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Analyseur Markdown/PDX, AST typé, transformations HTML/Markdown/Typst, coloration syntaxique, diagrammes et contrat MCP |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | Mises en page de documentation, boîte de dialogue de recherche localisée et moteur d'exécution d'hydratation sélective en îlots |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md#layout-search-and-migration-packages) | Migration de contenu Docusaurus et comparaison des contrats de routes et d'ancres |

## Superviseur (optionnel) {#supervisor-opt-in}

| Paquet | Description |
| ------- | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Superviseur d'applications + CLI + console web + serveur MCP. Optionnel. Voir [Titan vs Omnitron](../foundations/titan-vs-omnitron.md). |

## Utilitaires partagés (indépendants du framework) {#shared-utilities-framework-agnostic}

Paquets ciblés. Utilisés en interne par tout ce qui précède ; réutilisables dans des projets hors Omnitron.

| Paquet | Fonction |
| ------- | ------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Rôles sans dépendances, catalogues de permissions et vérifications compilées |
| [`@omnitron-dev/common`](../utilities/common.md) | Prédicats de type, utilitaires de promesses, outils d'objets, structures de données |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | Identifiants uniques résistants aux collisions et sûrs pour les URL |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Émetteur d'événements asynchrone avec modes parallèle, séquentiel et réduction |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | MessagePack extensible avec types JS natifs (Date, Map, Set, BigInt, Error) |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Framework de base de connaissances (alimente `omnitron kb mcp`) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Utilitaires de test multi-environnements d'exécution (Node + Bun + Deno) |

### Composants internes partagés {#shared-internals}

Deux autres paquets existent et sont publiés, mais vous n'avez à installer ni l'un ni l'autre : `titan` et `netron-browser` en dépendent tous deux, et c'est précisément l'objectif — chacun constitue une définition unique qui remplace d'anciennes copies divergentes de part et d'autre du réseau.

| Paquet | Fonction |
| ------- | ------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Paquets réseau, définitions de services, identifiants et hiérarchie d'erreurs partagée. Sans dépendances |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Primitives HTTP neutres vis-à-vis de l'environnement — gestionnaire de cache, gestionnaire de nouvelles tentatives, constructeur de requêtes, proxy de requêtes configurable |

Leurs versions évoluent avec les paquets qui les consomment ; figez les versions de ces derniers, pas celles-ci.

Consultez [Protocole et primitives HTTP](./protocol.md) pour ces paquets et l'[index des API](./api-index.mdx) pour tous les points d'entrée déclarés.

## Licence {#license}

Licence MIT pour chaque paquet.

## Matrices d'installation {#install-matrices}

### Service backend uniquement {#backend-service-only}

```bash
pnpm add @omnitron-dev/titan
# + any titan-* modules you need
```

### Backend + client navigateur (tout framework) {#backend--browser-client-any-framework}

```bash
# Backend (server Netron + 4 transports already inside):
pnpm add @omnitron-dev/titan

# Browser (works with any framework):
pnpm add @omnitron-dev/netron-browser
```

### Backend + frontend React {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan

# React frontend:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### Plateforme complète supervisée par Omnitron {#full-omnitron-supervised-platform}

```bash
pnpm add @omnitron-dev/titan
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
pnpm add -D @omnitron-dev/omnitron
```

## Voir aussi {#see-also}

- [Installation](../getting-started/installation.md) — chemins d'installation détaillés + imports de sous-chemins
- [Titan vs Omnitron](../foundations/titan-vs-omnitron.md) — ce qui fonctionne sans Omnitron
- [Architecture](../foundations/architecture.md) — comment les couches s'assemblent
- [Comparaison](../comparison.md) — face aux piles alternatives
