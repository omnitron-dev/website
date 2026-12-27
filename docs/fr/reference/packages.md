---
sidebar_position: 1
id: "fr/reference/packages"
slug: "/fr/docs/reference/packages"
title: "Index des paquets"
description: "Tous les paquets distribués depuis le monorepo, regroupés par rôle."
locale: "fr"
canonicalId: "reference/packages"
canonicalSha256: "eafa5abed6233a4a"
---

# Index des paquets {#package-index}

Ces paquets proviennent du [registre privé Omnitron](../getting-started/package-registry.md). Configurez votre projet et vérifiez l'accès en lecture avant d'exécuter les commandes d'installation.

Choisissez un paquet selon la partie du système que vous construisez. L'[index des API](./api-index.mdx) répertorie les points d'entrée publics et les déclarations de symboles au commit indexé. Pour un SDK source ou une application à versions mixtes, consultez le [guide de compatibilité](./compatibility.md) et les [frontières de composition](../foundations/composition.md).

## Côté serveur / Backend {#server-side--backend}

### Framework principal {#core-framework}

| Paquet | Description | Requis ? |
| ------- | ---- | :-------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Framework backend — injection de dépendances, modules, cycle de vie, **Netron côté serveur avec les 4 transports (HTTP/WS/TCP/Unix) intégrés**, validation, erreurs | ✓ |

`@omnitron-dev/titan` est **autonome**. Netron côté serveur — y compris chaque transport — y est intégré sous forme d'exports de sous-chemins (`@omnitron-dev/titan/netron`, `@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`). Aucun paquet supplémentaire n'est nécessaire pour le serveur.

### Modules backend (optionnels) {#backend-modules-opt-in}

Paquets installables séparément issus de la même version du workspace. Installez les dépendances homologues (peers) déclarées et les pilotes optionnels pour le backend choisi ; ne déduisez pas de compatibilité de version indépendante à partir de la frontière du paquet.

| Paquet | Rôle |
| ------- | ------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | Authentification JWT (HS256 / RS256 / ES256, JWKS, cache de jetons) |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU et adaptateur L2 optionnel fourni par l'appelant |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + migrations + plugin RLS |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Découverte de services adossée à Redis + battements de cœur (heartbeats) |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | Bus d'événements en processus avec historique |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Sondes de santé et de disponibilité (au format k8s) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Verrous distribués Redis (scripts Lua, propriété par UUID) |
| [`@omnitron-dev/titan-lumen`](../lumen/overview.md) | Services documentaires hébergés par Titan, filtrage d'accès, édition en direct et adaptateur MCP |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | Service SMTP, modèles et worker optionnel d'outbox SQL durable |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Compteurs / jauges / histogrammes natifs et stockage de séries temporelles ; export texte optionnel |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Livraison multicanal + DLQ + messagerie rotif |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Gestionnaire de processus / pools de workers / mise à l'échelle automatique |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Seau à jetons (token-bucket) / fenêtre glissante / fenêtre fixe |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Client Redis (clusters, sentinel, instances nommées) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Adaptateurs d'objets local et S3 |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Cron / intervalle / délai d'expiration avec persistance |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Télémétrie store-and-forward (adossée au WAL) |

## Côté navigateur / Frontend {#browser-side--frontend}

| Paquet | Framework | Requis lorsque |
| ------- | --------- | ------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Indépendant du framework** — JS vanilla, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | Vous développez un client navigateur qui appelle un backend Titan |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **React uniquement** — couche optionnelle par-dessus netron-browser | Votre frontend utilise React |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **React uniquement** — système de design MUI v9 | Votre frontend utilise React et vous souhaitez des composants prêts à l'emploi |

**Matrice d'utilisation :**

| Pile frontend | Installer |
| -------------- | ------- |
| Vanilla JS / TypeScript | `netron-browser` uniquement |
| Vue 3 | `netron-browser` uniquement (envelopper dans `reactive`/`ref`) |
| Svelte | `netron-browser` uniquement (envelopper dans des stores) |
| Solid | `netron-browser` uniquement (envelopper dans des signals) |
| Angular | `netron-browser` uniquement (envelopper dans des services / RxJS) |
| Lit | `netron-browser` uniquement |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ `prism` en option) |
| Web Worker | `netron-browser` uniquement |

## Superviseur (optionnel) {#supervisor-opt-in}

| Paquet | Description |
| ------- | ---- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Superviseur d'application + CLI + console web + serveur MCP. Optionnel. Voir [Titan vs Omnitron](../foundations/titan-vs-omnitron.md). |

## Utilitaires partagés (indépendants du framework) {#shared-utilities-framework-agnostic}

Paquets ciblés. Utilisés en interne par tout ce qui précède ; réutilisables dans des projets hors Omnitron.

| Paquet | Rôle |
| ------- | ------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Rôles sans dépendance, catalogues de permissions et vérifications compilées |
| [`@omnitron-dev/common`](../utilities/common.md) | Prédicats de type, utilitaires de promesses, outils d'objets, structures de données |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | Identifiants uniques sûrs pour les URL et résistants aux collisions |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Émetteur d'événements asynchrone avec exécution parallèle/séquentielle/réduction |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | MessagePack extensible avec types JS natifs (Date, Map, Set, BigInt, Error) |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Framework de base de connaissances (alimente `omnitron kb mcp`) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Utilitaires de test multi-runtimes (Node + Bun + Deno) |

### Composants internes partagés {#shared-internals}

Deux autres paquets existent et sont publiés, mais vous n'installez ni l'un ni l'autre : `titan` et `netron-browser` dépendent tous deux de ceux-ci, et c'est précisément le but — chacun constitue une définition unique là où deux copies divergeaient autrefois de part et d'autre du réseau.

| Paquet | Rôle |
| ------- | ------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Paquets réseau, définitions de services, identifiants et hiérarchie d'erreurs partagée. Sans dépendance |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Primitives HTTP neutres vis-à-vis de l'environnement — gestionnaire de cache, gestionnaire de nouvelles tentatives, constructeur de requêtes, proxy de requêtes configurable |

Leurs versions évoluent avec les paquets qui les consomment ; épinglez ces derniers, pas ceux-ci.

Consultez [Protocole et primitives HTTP](./protocol.md) pour ces paquets et l'[index des API](./api-index.mdx) pour tous les points d'entrée déclarés.

## Licence {#license}

MIT pour chaque paquet.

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
