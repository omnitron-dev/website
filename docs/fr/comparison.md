---
sidebar_position: 2
id: "fr/comparison"
slug: "/fr/docs/comparison"
title: "Face aux alternatives"
description: "Évaluez l'architecture d'Omnitron au regard des exigences d'une application existante."
locale: "fr"
canonicalId: "comparison"
canonicalSha256: "10ab680a08779cda"
---

# Face aux alternatives {#vs-alternatives}

Appuyez-vous sur les exigences de votre application pour comparer les stacks. Les
contrats ci-dessous décrivent Omnitron lui-même ; ils n'établissent ni l'origine
de sa conception ni un lien historique avec un autre projet. Des API similaires
ne constituent pas la preuve d'une filiation.

Si vous migrez depuis l'une de ces solutions, les
[guides de migration](./titan/migrations) couvrent les aspects
mécaniques. Cette page traite de l'**adéquation**.

## Vue d'ensemble {#the-big-picture}

Omnitron s'organise autour de responsabilités distinctes :

```mermaid
flowchart TB
  Nexus["Nexus: dependency injection"] --> Titan["Titan: modules and lifecycle"]
  Titan --> Services["Application services"]
  Netron["Netron: typed RPC and transports"] --> Services
  Omnitron["Omnitron: supervision and control plane"] --> Titan
  Client["Application clients"] --> Netron
```

Titan compose les fournisseurs et les hooks de cycle de vie de l'application.
Netron expose les méthodes de service via les transports configurés. Omnitron
gère les processus applicatifs et fournit les API opérationnelles. Une
application Titan peut s'exécuter sans le démon Omnitron. Consultez
l'[architecture](./foundations/architecture.md) pour les frontières entre paquets.

## Face à NestJS {#vs-nestjs}

Lors de l'évaluation d'une application utilisant NestJS, mettez explicitement en
correspondance ses contrats avec ceux de Titan plutôt que de supposer que des
décorateurs portant un nom similaire sont compatibles.

| Aspect | Contrat Omnitron | Point de contrôle pour la migration |
| --- | --- | --- |
| Injection | Jetons Nexus, fournisseurs et portées | Visibilité des fournisseurs et contexte de requête |
| Composition applicative | Modules Titan et fabriques dynamiques | Ordre d'initialisation et d'arrêt |
| Exposition des services | Services Netron et méthodes publiques | Contrat client, transport et authentification |
| Validation | Décorateurs et schémas de validation Titan | Validation des entrées/sorties et traduction des erreurs |
| Infrastructure | [Modules Titan](./titan/modules) optionnels | Options réelles, adaptateurs et propriété des connexions |
| Exploitation | Démon Omnitron optionnel | Configuration des processus et exigences de déploiement |

Aucun classement d'empreinte ou de débit n'est sous-entendu. Mesurez la même
charge de travail avec les dépendances, les transports et les paramètres de
production que l'application utilisera réellement.

### Choisissez NestJS lorsque… {#pick-nestjs-when}

Conserver une application NestJS existante permet d'éviter une migration lorsque
son comportement actuel répond déjà aux exigences. Inventoriez ses intégrations
et ses procédures d'exploitation avant d'estimer un remplacement.

### Choisissez Omnitron lorsque… {#pick-omnitron-when}

Évaluez Titan lorsque l'application a besoin de ses contrats de modules et d'injection
de dépendances (DI), du modèle de service Netron ou du contrôle de processus
d'Omnitron. Testez un point de terminaison représentatif ainsi que son parcours de
démarrage et d'arrêt avant de migrer le reste.

→ Migration : [depuis NestJS](./titan/migrations/from-nestjs.md)

## Face à tRPC {#vs-trpc}

Pour un projet utilisant tRPC, comparez le contrat de service et les exigences
côté client. Les clients Netron utilisent des interfaces de service TypeScript
partagées ; la configuration du transport, l'authentification et la sérialisation
restent des parties explicites de l'application.

| Aspect | Piste Netron/Titan à évaluer |
| --- | --- |
| Contrat | Interfaces de service partagées et méthodes publiques |
| Transports | Implémentations HTTP, WebSocket, TCP et Unix ; vérifiez la fonctionnalité requise sur le transport choisi |
| Streaming | Appels en streaming pris en charge et comportement d'annulation |
| Authentification | Authentification Netron configurée complétée par l'autorisation applicative |
| Clients React | Fournisseurs, hooks et cache de requêtes `netron-react` |
| Composition serveur | Netron autonome ou services gérés par Titan |

Consultez [Netron](./titan/netron.md) et l'[intégration React](./frontend/netron/react.md).
Il s'agit de choix architecturaux, et non de promesses de compatibilité avec les API de tRPC.

### Choisissez tRPC lorsque… {#pick-trpc-when}

Pour une application tRPC existante, évaluez si le changement de frontière RPC
répond à une exigence concrète. Incluez les hooks clients, les middlewares, les
contrats d'erreur et les abonnements dans le coût de migration.

### Choisissez Omnitron lorsque… {#pick-omnitron-when-1}

Évaluez Netron lorsque son modèle de service ou le transport requis correspond à
l'application. Ajoutez Titan pour l'injection de dépendances et la gestion du
cycle de vie, puis sélectionnez les modules d'infrastructure selon le comportement
qu'ils implémentent. Le démon Omnitron relève d'un choix opérationnel distinct.

## Face à Fastify / Express / Hono {#vs-fastify--express--hono}

Comparez le contrat HTTP dont l'application a besoin avec le contrat par méthodes
de service de Netron. Une API orientée chemins et une interface de méthodes RPC
ont des exigences différentes en matière de client, d'authentification et de
gestion des erreurs.

Omnitron n'établit aucun avantage de débit ou de taille de bundle par rapport à
ces projets. Appuyez-vous sur un benchmark reproductible utilisant les mêmes
paramètres de routage, de validation, de sérialisation et de connexion avant de
formuler une affirmation sur les performances.

### Choisissez le serveur HTTP lorsque… {#pick-the-http-server-when}

Conservez la frontière HTTP actuelle lorsque ses routes et middlewares
implémentent déjà le contrat requis. Tenez compte des clients externes qui
dépendent des chemins, des codes d'état, des en-têtes et des formats de corps.

### Choisissez Omnitron lorsque… {#pick-omnitron-when-2}

Évaluez une frontière de service Netron lorsque les clients peuvent consommer des
méthodes RPC typées. Titan peut gérer les fournisseurs et le cycle de vie du
service. Testez séparément les comportements HTTP personnalisés là où
l'application en a encore besoin.

## Face à PM2 / systemd / Docker Compose {#vs-pm2--systemd--docker-compose}

Omnitron fournit une supervision de processus et des API RPC opérationnelles. Sa
configuration, son cycle de vie applicatif et ses contrôles d'accès doivent être
évalués par rapport au gestionnaire de déploiement existant ; des responsabilités
similaires en gestion de processus n'impliquent pas une origine de conception commune.

Vérifiez la politique de redémarrage, les délais d'arrêt, la transmission de
l'environnement, la gestion des journaux, les limites de ressources, la
persistance et la reprise sur panne sur le chemin de déploiement réel. La
présence d'une option dans un type ne prouve pas son application effective à
l'exécution.

### Choisissez PM2 lorsque… {#pick-pm2-when}

Si un déploiement utilise actuellement PM2, inventoriez ses définitions de
processus et son comportement de redémarrage avant de les remplacer. Confirmez
qu'un déploiement Omnitron préserve les garanties opérationnelles spécifiques sur
lesquelles l'application s'appuie.

### Choisissez systemd lorsque… {#pick-systemd-when}

Pour les déploiements gérés par systemd, tenez compte de l'ordre des services,
des identifiants, des permissions et des politiques au niveau de l'hôte. La
supervision applicative et la gestion des services système sont des
responsabilités distinctes qui peuvent coexister.

### Choisissez Docker Compose / k8s lorsque… {#pick-docker-compose--k8s-when}

Pour les déploiements basés sur des conteneurs, gardez explicites les exigences
relatives au réseau des conteneurs, aux volumes et à l'orchestration. Vérifiez
comment le propriétaire de processus Omnitron et l'orchestrateur de conteneurs
interagissent lors du démarrage, du redémarrage et de l'arrêt.

### Choisissez Omnitron lorsque… {#pick-omnitron-when-3}

Évaluez Omnitron lorsque les applications ont besoin de son enregistrement, de
son contrôle de processus, de son inspection et de ses API opérationnelles.
Exécutez le parcours normal de déploiement et de reprise ; un appel RPC direct
réussi ne suffit pas à valider la supervision.

## Face à une « stack TypeScript moderne » typique {#vs-the-typical-modern-typescript-stack}

Mettez chaque responsabilité applicative en correspondance de manière indépendante :

| Responsabilité | Paquet ou intégration à la charge de l'application |
| --- | --- |
| DI et cycle de vie | Nexus et Titan |
| RPC de service | Netron |
| État client React | `netron-react` |
| Composants UI | Prism |
| Intégration base de données | `titan-database`, Kysely et Kysera |
| Vérification JWT / jetons de ressource | `titan-auth` ; les flux de connexion/session/OAuth nécessitent du code applicatif |
| Infrastructure | Modules Titan sélectionnés et leurs adaptateurs configurés |
| Exploitation des processus | Démon Omnitron et clients |

La composition de paquets ne câble pas automatiquement l'authentification,
l'invalidation du cache, les points de terminaison de santé ou les backends de
télémétrie externes. Passez en revue chaque frontière d'intégration dans la
[carte des modules](./titan/modules/module-map.mdx).

## Compromis en toute transparence {#honest-tradeoffs}

L'utilisation de ces paquets introduit des contrats que l'application doit
assumer : interfaces de service, visibilité de la DI, comportement du transport
et nettoyage en fin de cycle de vie. Des adaptateurs peuvent être nécessaires pour
les bases de données, fournisseurs de notifications ou collecteurs de télémétrie
existants.

Consultez les pages des modules pour connaître les comportements implémentés et
les lacunes connues. Il n'existe aucune garantie générale que chaque option
déclarée soit active, que chaque backend soit durable ou que chaque décorateur
soit câblé automatiquement. Les performances, l'empreinte et l'adéquation au
déploiement exigent des preuves issues de l'application visée.

## Voir aussi {#see-also}

- [Migration / depuis NestJS](./titan/migrations/from-nestjs.md)
- [Migration / depuis Express](./titan/migrations/from-express.md)
- [Migration / depuis prom-client](./titan/migrations/from-prom-client.md)
- [Principes](./foundations/principles.md) — pourquoi cette stack est conçue ainsi
- [Architecture](./foundations/architecture.md) — la composition en couches
