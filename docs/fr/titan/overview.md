---
sidebar_position: 1
id: "fr/titan/overview"
slug: "/fr/docs/titan/overview"
title: "Le framework Titan"
description: "Un framework backend TypeScript composable — injection de dépendances, cycle de vie, validation et couche RPC indépendante du transport."
locale: "fr"
canonicalId: "titan/overview"
canonicalSha256: "cc075064c446fd88"
---

# Le framework Titan {#titan-framework}

Titan est **le framework backend**. Il s'exécute au sein de votre application
Node.js et peut démarrer directement avec `node dist/main.js`. Installez ses
dépendances d'exécution et fournissez la configuration et l'infrastructure
requises par les modules que vous avez choisis. Le déploiement en production
nécessite également les propres procédures de préparation, de sécurité, de
migration de données et de reprise de l'application ; consultez
[la préparation à la production](../deployment/production-readiness.md).

> **Titan est autosuffisant.** [Omnitron](../omnitron/overview.md)
> est une couche optionnelle distincte qui vient s'y superposer — utile pour
> les flottes multi-applications, la console web, le provisionnement déclaratif
> d'infrastructure ou un serveur MCP pour agents IA. Pour un service backend
> unique, vous n'en avez pas besoin. Consultez
> [Titan vs Omnitron](../foundations/titan-vs-omnitron.md) pour connaître
> la frontière précise entre les deux.

Il est volontairement restreint dans son cœur et étendu en surface —
un noyau applicatif ciblé complété par un riche catalogue de modules
optionnels.

## Ce qu'est Titan {#what-titan-is}

Un framework backend vous apporte quatre éléments que vous devriez autrement
construire à la main :

1. **Un moyen de déclarer la structure** — quels services existent, comment
   ils dépendent les uns des autres, quand ils démarrent et s'arrêtent.
2. **Un moyen de les exposer** — sur le réseau, derrière une authentification,
   avec une observabilité intégrée.
3. **Un moyen d'exploiter** — configuration, journalisation, état de santé,
   métriques, traces, tâches planifiées.
4. **Un moyen de récupérer** — erreurs typées, arrêt gracieux, nouvelles
   tentatives, disjoncteurs, verrous.

Titan fournit ces quatre piliers grâce à un cœur volontairement minimal (l'`Application`,
le `Container`, le `Lifecycle`) et à une bibliothèque de modules qui se composent
pour former l'environnement d'exécution dont vous avez réellement besoin.

## Ce que Titan n'est pas {#what-titan-is-not}

- **Ce n'est pas un runtime « tout-en-un ».** Les modules sont des paquets
  d'espace de travail installables séparément. Vous pouvez exécuter une
  application Titan avec un seul d'entre eux.
- **Ce n'est pas un framework sans parti pris.** Titan a des choix affirmés
  en faveur de l'explicite : des fournisseurs déclarés et une gestion explicite
  du cycle de vie. Le contexte de requête utilise AsyncLocalStorage lorsque les
  API de transport et d'authentification l'exigent.
- **Ce n'est pas une API de décorateurs interchangeable.** Nexus assure
  l'injection de dépendances de Titan ; Titan et Netron définissent leurs
  propres contrats de module, de cycle de vie et de service. Vérifiez ces
  frontières lors de la migration d'une application existante. Le
  [guide de migration NestJS](./migrations/from-nestjs.md) établit la
  correspondance entre les API ; les similitudes n'indiquent pas leur
  provenance conceptuelle. Consultez [la compatibilité](../reference/compatibility.md)
  pour le support des environnements d'exécution.

## Le modèle mental {#the-mental-model}

```mermaid
flowchart TB
  subgraph App["Application (kernel)"]
    Bootstrap[Bootstrap]
    Container[Nexus DI Container]
    Lifecycle[Lifecycle State Machine]
    Events[Application Event Bus]
  end

  subgraph Modules["Your modules + ecosystem modules"]
    UserMod[User Modules]
    Auth[titan-auth]
    DB[titan-database]
    Cache[titan-cache]
    Etc[…]
  end

  subgraph Netron["Netron RPC Plane"]
    Services[Your @Service classes]
    Transports[HTTP / WS / TCP / Unix]
    Auth2[Authn + Authz]
    Middleware[Middleware Stack]
  end

  Bootstrap --> Container
  Container --> Modules
  Container --> Services
  Lifecycle --> Modules
  Modules --> Container
  Services --> Transports
  Auth2 --> Middleware
  Middleware --> Services
```

Le noyau Application détient le conteneur, le cycle de vie et le bus
d'événements. Les modules enregistrent des fournisseurs dans le conteneur.
Les services sont des fournisseurs qui s'enregistrent également auprès de
Netron. Netron les expose sur les transports. Les middlewares enveloppent
chaque appel.

C'est tout. Tout le reste — les modules optionnels de l'écosystème, les
décorateurs de validation, les outils de résilience — est construit par-dessus
ces quatre primitives.

## Ce que couvre cette section {#what-this-section-covers}

Voici la section de référence consacrée à Titan lui-même. Elle est dense,
technique et suppose que vous avez lu
[l'introduction](../intro.md) et suivi le
[démarrage rapide](../getting-started/quickstart.md).

| Domaine                                                       | Quand le consulter                                              |
| ------------------------------------------------------------- | --------------------------------------------------------------- |
| [Concepts](./concepts/design-principles.md)                   | Avant de concevoir un nouveau système basé sur Titan            |
| [Application](./application/bootstrap.md)                     | Lorsque vous démarrez, arrêtez ou supervisez une application    |
| [Modules](./modules-system/defining-modules.md)               | Lorsque vous organisez des services en unités réutilisables     |
| [Injection de dépendances](./di/overview.md)                  | Lorsque vous devez contrôler la façon dont les objets sont construits |
| [Décorateurs](./decorators/index.md)                          | Référence de chaque décorateur fourni par le framework          |
| [Validation](./validation/overview.md)                        | Lorsque des entrées franchissent une frontière de confiance     |
| [Erreurs](./errors/overview.md)                               | Lorsque vous avez besoin d'échecs typés et classifiables        |
| [Netron RPC](./netron.md)                                     | Lorsque vous exposez des services sur le réseau                 |
| [Configuration](./configuration/overview.md)                  | Lorsque le runtime doit lire des paramètres                     |
| [Journalisation](./logging/overview.md)                       | Lorsque vous avez besoin de journaux structurés et contextualisés |
| [Traçage](./tracing.md)                                       | Lorsque vous corrélez le travail entre services                 |
| [Résilience](./resilience/overview.md)                        | Lorsque vous vous protégez contre les pannes partielles         |
| [Tests](./testing/overview.md)                                | Lorsque vous écrivez des tests rapides et déterministes         |
| [Bonnes pratiques](./best-practices/structuring-services.md)  | Lorsque vous souhaitez faire converger l'équipe sur des conventions |
| [Catalogue des modules](./modules/index.mdx)                  | Modules publics et leurs intégrations                           |

## Versionnement et frontières publiques {#versioning-and-public-boundaries}

Titan est en version pré-1.0. Utilisez les points d'entrée déclarés des paquets,
épinglez les versions et vérifiez les mises à niveau par rapport aux contrats
consommés par votre application. Une version mineure peut modifier un contrat
public. Consultez [la compatibilité](../reference/compatibility.md).

L'[index des API](../reference/api-index.mdx) déduit les chemins d'importation
à partir des manifestes de paquets et les symboles à partir des exports
TypeScript. Les fichiers source qui ne sont pas accessibles via ces points
d'entrée sont des détails d'implémentation. Une annotation dans le code source
ne suffit pas à rendre une importation profonde arbitraire prise en charge.

Poursuivez avec : [Principes de conception](./concepts/design-principles.md).
