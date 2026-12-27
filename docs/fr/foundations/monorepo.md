---
sidebar_position: 3
id: "fr/foundations/monorepo"
slug: "/fr/docs/foundations/monorepo"
title: "Structure du monorepo"
description: "Localisez le superviseur, les paquets publics, les tâches de compilation et les tests dans le dépôt source d'Omnitron."
locale: "fr"
canonicalId: "foundations/monorepo"
canonicalSha256: "465ea11dada4d0c3"
---

# Structure du monorepo {#monorepo-layout}

L'arborescence source d'Omnitron est disponible sur <https://github.com/omnitron-dev/omni>.

:::filetree{title="omni/"}
- `apps/`
  - `omnitron/` — Superviseur, CLI et plan de contrôle
    - `webapp/` — Console, enregistrée comme son propre espace de travail
- `packages/`
  - `titan/` — Cycle de vie des applications, injection de dépendances et cœur Netron
  - `titan-auth/` — Authentification
  - `titan-cache/` — Mise en cache
  - `titan-database/` — Intégration Kysely et migrations
  - `titan-discovery/` — Découverte de services
  - `titan-events/` — Bus d'événements
  - `titan-health/` — Indicateurs de santé
  - `titan-lock/` — Verrous distribués
  - `titan-lumen/` — Services documentaires autorisés et rédaction durable
  - `titan-mailer/` — Envoi d'e-mails
  - `titan-metrics/` — Collecte et persistance de métriques
  - `titan-notifications/` — Canaux de notification
  - `titan-pm/` — Gestion des processus
  - `titan-ratelimit/` — Limitation de débit
  - `titan-redis/` — Intégration Redis
  - `titan-scheduler/` — Tâches planifiées
  - `titan-storage/` — Contrats et adaptateurs de stockage
  - `titan-telemetry-relay/` — Livraison durable de télémétrie
  - `prism/` — Composants React partagés et système de design
  - `lumen/` — Builds de documentation, CLI et génération de site statique
  - `lumen-ast/` — Compilateur de documents et sorties HTML, Markdown et Typst
  - `lumen-ui/` — Navigation documentaire et composants interactifs
  - `lumen-migrate/` — Outils de migration de documentation
  - `netron-browser/` — Client RPC pour navigateur
  - `netron-http-core/` — Contrats de transport HTTP partagés
  - `netron-protocol/` — Protocole réseau partagé
  - `netron-react/` — Intégration RPC pour React
  - `access/` — Primitives de contrôle d'accès partagées
  - `common/` — Utilitaires partagés
  - `cuid/` — Identifiants uniques
  - `eventemitter/` — Événements synchrones et asynchrones
  - `msgpack/` — Sérialisation MessagePack
  - `testing/` — Aides aux tests et adaptateurs d'exécution
  - `kb/` — Outils de base de connaissances
- `.xec/` — Commandes du dépôt et de publication
- `pnpm-workspace.yaml` — Politiques d'espaces de travail et de dépendances
- `turbo.json` — Graphe de tâches et configuration du cache
- `package.json` — Points d'entrée du dépôt
:::

## Limites des espaces de travail {#workspace-boundaries}

`pnpm-workspace.yaml` déclare trois motifs glob d'espaces de travail :

```yaml
packages:
  - apps/*
  - apps/omnitron/webapp
  - packages/*
```

La console web est enregistrée explicitement parce qu'elle réside dans l'arborescence de l'application `omnitron`, tout en constituant son propre espace de travail.

## Orchestration des builds {#build-orchestration}

Xec orchestre la qualification et les publications du dépôt. Turbo fournit le graphe de tâches des paquets et le cache de compilation déclarés dans `turbo.json`. Les scripts des paquets restent disponibles pour un développement ciblé :

```bash
pnpm build       # turbo build + turbo build:titan
pnpm test        # turbo test
pnpm lint        # eslint across apps/ + packages/
```

## Indépendance des paquets {#package-independence}

Chaque paquet dans `packages/` est distribué indépendamment. Un consommateur ne récupère que ce dont il a besoin ; rien dans `@omnitron-dev/titan` n'importe `@omnitron-dev/prism`, et inversement.

Les modules Titan déclarent leurs propres dépendances et dépendances paires. Sélectionnez les intégrations dont une application a besoin ; par exemple, `titan-cache` ne nécessite pas `titan-database`. Consultez le manifeste de chaque paquet pour connaître son contrat exact.
