---
sidebar_position: 1
id: "fr/utilities/index"
slug: "/fr/docs/utilities"
title: "Vue d'ensemble"
description: "Choisissez un utilitaire pour les promesses, les identifiants, les événements, les données binaires ou une base de connaissances interrogeable."
locale: "fr"
canonicalId: "utilities/index"
canonicalSha256: "ddee5bebb7502fc8"
---

# Utilitaires {#utilities}

Ces paquets peuvent être installés individuellement et partagent le même numéro de version Omnitron. Choisissez celui qui correspond à votre application.

| Tâche | Paquet | Ce qu'il fournit |
| --- | --- | --- |
| Coordonner des traitements asynchrones | [Common](./common.md) | Utilitaires pour les promesses, concurrence bornée, prédicats de type et structures de données |
| Générer un identifiant sûr pour les URL | [Cuid](./cuid.md) | Identifiants sous forme de chaînes résistants aux collisions |
| Diffuser un événement au sein d'un processus | [EventEmitter](./eventemitter.md) | Écouteurs avec modes parallèle, série et réduction |
| Encoder une valeur pour le stockage ou le transport | [MessagePack](./msgpack.md) | Sérialisation binaire avec extensions enregistrées pour des types supplémentaires |
| Indexer une base de code pour la recherche | [KB](./kb.md) | Extraction de sources, indexation et requêtes |

## Où ils sont utilisés {#where-theyre-used}

Titan Events utilise EventEmitter pour son bus d'événements. Le sérialiseur de paquets de Netron utilise MessagePack pour le RPC binaire. La CLI Omnitron expose la recherche et l'indexation KB aux agents via `omnitron kb mcp`.

## Utilisation autonome {#standalone-use}

Pour sérialiser puis désérialiser une valeur dans un projet Node.js, installez le codec et importez ses deux opérations.

```bash
pnpm add @omnitron-dev/msgpack
```

```typescript
import { encode, decode } from '@omnitron-dev/msgpack';

const bytes = encode({ status: 'ready' });
const record = decode(bytes);
```

Le gestionnaire de paquets installe les dépendances d'exécution du codec, y compris Common. L'[index des paquets](../reference/packages.md) répertorie les autres paquets de la plateforme et leurs rôles.
