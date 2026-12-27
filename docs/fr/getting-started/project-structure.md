---
sidebar_position: 3
id: "fr/getting-started/project-structure"
slug: "/fr/docs/getting-started/project-structure"
title: "Structure du projet"
description: "Organisez une application Titan, ses contrats de service, ses clients et ses tests dans un espace de travail projet."
locale: "fr"
canonicalId: "getting-started/project-structure"
canonicalSha256: "67b8b9d66bdf7c27"
---

# Structure du projet {#project-structure}

Une structure de référence pour un projet basé sur Titan. Le monorepo Omnitron lui-même suit cette organisation ; les projets consommateurs n'ont pas besoin d'être des monorepos pour utiliser les mêmes conventions.

## Organisation d'une application unique {#single-app-layout}

:::filetree{title="my-app/"}
- `src/`
  - `modules/`
    - `users/`
      - `users.service.ts`
      - `users.module.ts`
      - `users.types.ts`
    - `orders/`
  - `app.module.ts` — Module racine qui importe le reste
  - `main.ts` — `Application.create` + démarrage
- `tsconfig.json`
- `package.json`
:::

## Organisation en monorepo {#monorepo-layout}

Pour les projets multi-services, adoptez la structure du monorepo Omnitron :

:::filetree{title="my-monorepo/"}
- `apps/`
  - `api/` — Service Titan exposé via HTTP/WS
  - `worker/` — Service Titan exposé uniquement via TCP
  - `web/` — Frontend React (Prism + netron-react)
- `packages/`
  - `shared-types/` — Interfaces de service partagées par toutes les applications
  - `shared-modules/` — Modules Titan réutilisables
- `pnpm-workspace.yaml`
- `turbo.json`
:::

### `pnpm-workspace.yaml` {#pnpm-workspaceyaml}

```yaml
packages:
  - apps/*
  - packages/*
```

### Partage des types de service {#sharing-service-types}

Les interfaces de service doivent résider dans un paquet partagé afin que l'implémentation serveur et l'appel client `queryInterface<T>()` voient le même type :

:::filetree{title="packages/shared-types/"}
- `src/`
  - `users.contract.ts` — `interface UsersContract { … }`
  - `orders.contract.ts`
- `package.json`
:::

La classe serveur implémente le contrat ; le client paramètre `queryInterface<UsersContract>()` en fonction de celui-ci.

## Configuration {#configuration}

Le `ConfigModule` de Titan lit à partir de n'importe quelle combinaison de fichiers, de variables d'environnement et de surcharges validées par schéma. Un projet type :

:::filetree{title="my-app/"}
- `config/`
  - `default.yaml` — Valeurs par défaut applicables partout
  - `development.yaml` — Surcharges de développement local
  - `production.yaml` — Surcharges de production
- `src/`
  - `app.module.ts` — Module racine et enregistrement de la configuration
:::

Consultez [ConfigModule](../titan/modules/config.mdx) pour les sources de configuration, la validation et la précédence.

## Conventions {#conventions}

- **Un module par contexte délimité.** Regroupez les services, dépôts et schémas par domaine, et non par couche.
- **Des contrats dans un paquet partagé.** Gardez les fichiers `*.contract.ts` exempts d'importations d'exécution afin que le bundle navigateur n'embarque pas le serveur.
- **Un `main.ts` par application.** Le fichier racine lance `Application.create` ; il doit être le seul point d'entrée qui produit des effets de bord au moment de l'importation.
