---
sidebar_position: 1
id: "fr/titan/concepts/design-principles"
slug: "/fr/docs/titan/concepts/design-principles"
title: "Principes de conception"
description: "Les sept décisions d'ingénierie qui façonnent chaque API de Titan."
locale: "fr"
canonicalId: "titan/concepts/design-principles"
canonicalSha256: "c26af7e112795a5f"
---

# Principes de conception {#design-principles}

Tout framework repose sur quelques décisions structurantes. Titan en compte sept. Elles
ne sont pas négociables au sein du framework — elles expliquent comment il a été
conçu, pourquoi ses API ont cette forme et ce qui change lorsque vous
construisez par-dessus.

## 1. L'explicite plutôt que la magie {#1-explicitness-over-magic}

Enregistrez explicitement les fournisseurs et les importations de l'application :

```typescript
import { Module } from '@omnitron-dev/titan';

@Module({ providers: [UsersService] })
export class AppModule {}
```

Certaines API utilisent également la découverte et des conventions : les décorateurs de planification et d'événements parcourent
les fournisseurs enregistrés, la découverte de modules peut charger des chemins configurés, et certains
décorateurs de méthode lisent des champs d'instance conventionnels ou un repli ambiant.
Examinez le contrat de câblage de chaque décorateur plutôt que de supposer que l'injection
par constructeur est la seule source d'une dépendance.

## 2. Ne payez que pour ce que vous utilisez {#2-pay-only-for-what-you-use}

Les modules Titan sont des paquets workspace distincts, mais le cœur de Titan dépend déjà de
Pino, Zod, du support WebSocket et d'autres bibliothèques d'exécution. Config et Logger sont
chargés par défaut, sauf si les modules principaux sont désactivés. Une intégration inutilisée peut
éviter l'initialisation sans pour autant retirer son paquet du graphe d'installation.

Consultez l'[inventaire des dépendances des modules](../modules/module-map.mdx#install-footprint)
et les manifestes des paquets pour comprendre le coût d'installation. La séparation en paquets à elle seule
ne garantit ni une empreinte d'exécution plus faible ni une compatibilité de version indépendante.

## 3. Les mêmes primitives pilotent le système {#3-the-same-primitives-operate-the-system}

Omnitron s'appuie sur le cycle de vie, l'injection de dépendances de Titan et le RPC Netron. La CLI et la Console utilisent
les services publiés du démon. Les services Titan autonomes ont toujours besoin de leur propre câblage,
authentification et instrumentation ; ils n'acquièrent pas le serveur de métriques HTTP du démon
ni les passerelles de l'orchestrateur simplement en important un module.

Le RPC de santé et les sondes HTTP sont des points d'entrée distincts. Retracez la route
ou la méthode de service réellement utilisée par un opérateur avant d'attribuer son comportement à un module.

## 4. Le contrat est un type TypeScript {#4-the-contract-is-a-typescript-type}

Le contrat réseau entre le serveur et n'importe quel appelant — navigateur, mobile,
service à service, CLI — est **l'interface de service TypeScript
elle-même**. Il n'y a aucune étape de génération de code. Aucune spécification OpenAPI à maintenir synchronisée.
Aucune compilation protobuf.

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

Une modification de signature côté serveur fait échouer la compilation de chaque appelant lors de
la même invocation de `tsc`. Toute dérive devient une erreur de compilation, pas une alerte
en production à 3 h du matin.

## 5. Les erreurs sont des valeurs {#5-errors-are-values}

Les méthodes de service susceptibles d'échouer lèvent des erreurs typées (`TitanError` et
ses sous-classes), chacune portant un statut de type HTTP, une charge utile
`details` structurée et un `code` stable. Le client reçoit la même
erreur typée avec la même charge utile.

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

Sur le transport **HTTP**, les instances natives `Error` qui remontent de votre code
sont converties via `toTitanError` en `ErrorCode.INTERNAL_ERROR` (statut
`500`) et journalisées sur le serveur. Sur les **transports binaires Netron** (WebSocket,
TCP, Unix), les sous-classes standard de `Error` sont sérialisées via msgpack ext `126` avec
leur identité de classe et leur message intacts (les traces d'appels sont omises par défaut).
Levez explicitement des instances `TitanError` avec des messages délibérés pour les erreurs destinées au client
plutôt que de laisser des messages `Error` bruts traverser le réseau.

## 6. Le cycle de vie est observable {#6-lifecycle-is-observable}

Les fournisseurs déclarent `onInit` et `onDestroy` (ou `@PostConstruct` /
`@PreDestroy`), tandis que les classes `@Module` déclarent `onStart(app)` et
`onStop(app)`. Titan exécute le démarrage et l'arrêt des modules dans l'ordre des dépendances / ordre inverse des dépendances
et libère les instances des fournisseurs DI avant le démontage des modules. Un échec au
démarrage interrompt la transition et annule les modules déjà démarrés afin qu'il n'y ait aucun
état d'exécution « à moitié initialisé ».

```typescript
@Service('users@1.0.0')
export class UsersService implements OnInit, OnDestroy {
  async onInit() { await this.cache.warm(); }
  async onDestroy() { await this.queue.flush(); }
}
```

L'arrêt exécute les hooks de cycle de vie dans l'ordre inverse avec un chien de garde global
`gracefulShutdownTimeout`. Une sortie forcée garantit l'absence de processus
zombies.

## 7. Le conteneur est la source unique de vérité {#7-the-container-is-the-single-source-of-truth}

Chaque objet géré par Titan appartient au conteneur Nexus. Le
conteneur résout les dépendances, gère les portées, applique les middlewares et
déclenche les hooks de cycle de vie. Trois corollaires :

- **Aucune variable globale.** Un « service global » est un fournisseur à portée singleton
  dans le conteneur.
- **Aucune fuite d'instance.** Les tests instancient un nouveau conteneur par
  test ; rien ne persiste entre eux.
- **Un seul endroit où chercher.** Lorsque vous demandez « que contient cette application ? »,
  la réponse est « tout ce que détient le conteneur, selon la topologie
  déclarée par les modules ».

## L'architecture qui découle de ces décisions {#the-shape-these-decisions-produce}

Une application Titan, vue de l'extérieur, est :

- Un unique objet `Application` qui possède l'ensemble.
- Une arborescence de modules avec des importations / exportations / fournisseurs déclarés.
- Un ensemble de services exposés via Netron.
- Un ensemble de modules d'écosystème optionnels (config, logger, db, cache, etc.).
- Zéro état ambiant.

Une application Titan, vue de l'intérieur d'une méthode de service, est :

- `this` est l'instance du service, avec ses dépendances injectées par constructeur.
- Les arguments d'entrée sont validés automatiquement lorsqu'un `@Contract` au niveau de la classe est
  déclaré au-dessus de `@Service` (ou via une validation complète des entrées/sorties avec
  `ValidationMiddleware`).
- Lorsqu'il est câblé dans un middleware d'entrée (`extractTraceparent` + `withTrace`), un contexte de trace
  W3C reste lié à la portée asynchrone courante via
  `@omnitron-dev/titan/tracing`.
- La journalisation structurée est injectée via `LOGGER_TOKEN` (`ILogger`) ou `@Logger()`.
- Les erreurs levées deviennent des réponses structurées sur le réseau (`TitanError` sur tous
  les transports ; HTTP encapsule les `Error` simples en `500 INTERNAL_ERROR`).

Voilà tout le framework. Poursuivez la lecture pour en découvrir les mécanismes.
