---
sidebar_position: 1
id: "fr/titan/concepts/design-principles"
slug: "/fr/docs/titan/concepts/design-principles"
title: "Principes de conception"
description: "Les sept décisions d'ingénierie qui façonnent chaque API dans Titan."
locale: "fr"
canonicalId: "titan/concepts/design-principles"
canonicalSha256: "f03494cb9d62041c"
---

# Principes de conception {#design-principles}

Chaque framework repose sur quelques décisions structurantes. Titan en compte sept. Elles ne sont pas négociables au sein du framework : elles expliquent comment il a été conçu, pourquoi les API ont cette forme et ce qui change lorsque vous construisez dessus.

## 1. L'explicite plutôt que la magie {#1-explicitness-over-magic}

Enregistrez explicitement les fournisseurs et les imports de l'application :

```typescript
import { Module } from '@omnitron-dev/titan';

@Module({ providers: [UsersService] })
export class AppModule {}
```

Certaines API s'appuient également sur la découverte et les conventions : les décorateurs de planification et d'événements analysent les fournisseurs enregistrés, la découverte de modules peut charger des chemins configurés, et certains décorateurs de méthode lisent des champs d'instance conventionnels ou un repli ambiant. Examinez le contrat de câblage de chaque décorateur plutôt que de supposer que l'injection par constructeur est l'unique source d'une dépendance.

## 2. Ne payer que pour ce que vous utilisez {#2-pay-only-for-what-you-use}

Les modules Titan sont des paquets d'espace de travail distincts, mais le cœur de Titan dépend déjà de Pino, Zod, de la prise en charge WebSocket et d'autres bibliothèques d'exécution. Config et Logger sont chargés par défaut, sauf si les modules principaux sont désactivés. Une intégration inutilisée peut éviter l'initialisation sans retirer son paquet du graphe d'installation.

Consultez l'[inventaire des dépendances des modules](../modules/module-map.mdx#install-footprint) et les manifestes des paquets pour comprendre le coût d'installation. La séparation des paquets ne garantit pas à elle seule une empreinte d'exécution plus réduite ni une compatibilité de version indépendante.

## 3. Les mêmes primitives pilotent le système {#3-the-same-primitives-operate-the-system}

Omnitron s'appuie sur le cycle de vie de Titan, l'injection de dépendances (DI) et Netron RPC. La CLI et la Console utilisent des services de démon publiés. Les services Titan autonomes nécessitent toujours leur propre câblage, leur authentification et leur instrumentation ; ils n'acquièrent ni le serveur HTTP de métriques du démon ni les passerelles d'orchestrateur simplement en important un module.

Les appels RPC de santé et les sondes HTTP constituent des points d'entrée distincts. Remontez jusqu'à la route ou la méthode de service réellement utilisée par un opérateur avant d'attribuer son comportement à un module.

## 4. Le contrat est un type TypeScript {#4-the-contract-is-a-typescript-type}

Le contrat d'échange sur le réseau entre le serveur et tout appelant — navigateur, mobile, service à service, CLI — est **l'interface de service TypeScript elle-même**. Il n'y a aucune étape de génération de code, aucune spécification OpenAPI à maintenir synchronisée, aucune compilation protobuf.

```typescript
// Server — the contract is the class.
@Service('users@1.0.0')
export class UsersService {
  @Public()
  async findById(id: string): Promise<User | null> { … }
}

// Client — the same type, imported from a shared package.
const users = await client.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
//    ^? User | null   — the *server's* return type
```

Une modification de signature côté serveur fait échouer la compilation chez chaque appelant lors de la même exécution de `tsc`. Toute dérive devient une erreur de compilation, pas une alerte de production à 3 heures du matin.

## 5. Les erreurs sont des valeurs {#5-errors-are-values}

Les méthodes de service susceptibles d'échouer lèvent des erreurs typées (`TitanError` et ses sous-classes), chacune portant un statut de type HTTP, une charge utile `details` structurée et un `code` stable. Le client reçoit la même erreur typée avec la même charge utile.

```typescript
// Server — typed failure.
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

class Users {
  @Public()
  async findById(id: string): Promise<User> {
    const user = await usersRepo.findById(id);
    if (!user) throw Errors.notFound('user', id);
    return user;
  }
}

// Client — discriminate by code (or by class for AuthError /
// PermissionError / RateLimitError subclasses).
try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    /* handle */
  }
}
```

Les instances `Error` natives qui remontent de votre code sont encapsulées avec `ErrorCode.INTERNAL_ERROR` (statut 500) et journalisées côté serveur avec la pile d'appels d'origine. Le client ne reçoit jamais une erreur 500 opaque sans structure.

## 6. Le cycle de vie est observable {#6-lifecycle-is-observable}

Chaque service peut déclarer `onInit`, `onStart`, `onStop`, `onDestroy`. Le conteneur les déclenche dans **l'ordre des dépendances** : les services ayant davantage de dépendances s'initialisent après leurs dépendances et s'arrêtent avant elles. Un échec dans n'importe quelle phase interrompt la transition correspondante avec une erreur typée. Il n'existe aucun état « à moitié initialisé » où certains services seraient prêts et d'autres non.

```typescript
@Service('users@1.0.0')
export class UsersService implements OnInit, OnStop {
  async onInit() { await this.cache.warm(); }
  async onStop() { await this.queue.flush(); }
}
```

L'arrêt exécute les hooks de cycle de vie dans l'ordre inverse, sous la surveillance d'un chien de garde global `gracefulShutdownTimeout`. Une sortie forcée garantit l'absence de processus zombies.

## 7. Le conteneur est l'unique source de vérité {#7-the-container-is-the-single-source-of-truth}

Chaque objet géré par Titan appartient au conteneur Nexus. Le conteneur résout les dépendances, gère les portées, applique les middlewares et déclenche les hooks de cycle de vie. Trois corollaires en découlent :

- **Aucune variable globale.** Un « service global » est un fournisseur de portée singleton dans le conteneur.
- **Aucune fuite d'instance.** Les tests instancient un conteneur neuf pour chaque test ; rien ne persiste de l'un à l'autre.
- **Un seul endroit à inspecter.** Lorsque vous demandez « que contient cette application ? », la réponse est « tout ce que détient le conteneur, selon la topologie déclarée par les modules ».

## La forme que produisent ces décisions {#the-shape-these-decisions-produce}

Vue de l'extérieur, une application Titan se compose de :

- Un unique objet `Application` qui détient tout.
- Une arborescence de modules avec des imports / exports / fournisseurs déclarés.
- Un ensemble de services exposés via Netron.
- Un ensemble de modules d'écosystème optionnels (configuration, journalisation, base de données, cache, etc.).
- Zéro état ambiant.

Vue depuis l'intérieur d'une méthode de service, une application Titan offre :

- `this` correspond à l'instance du service, avec ses dépendances injectées par constructeur.
- Les paramètres de méthode sont validés par rapport au schéma que vous avez déclaré.
- Le contexte de trace est attaché à la portée asynchrone courante.
- Le logger accessible via `this.logger` est lié au nom du service.
- Les erreurs levées deviennent des réponses typées sur le réseau.

Voilà tout le framework. Poursuivez votre lecture pour en découvrir les mécanismes.
