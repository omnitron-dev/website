---
sidebar_position: 4
id: "fr/titan/logging/child-loggers"
slug: "/fr/docs/titan/logging/child-loggers"
title: "Loggers enfants"
description: "Liez un contexte à une instance de logger — service, requête, trace."
locale: "fr"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "eeb70c0f00aab10e"
---

# Loggers enfants {#child-loggers}

Un logger enfant est un logger auquel un contexte supplémentaire est lié. Chaque ligne de log écrite via l'enfant inclut automatiquement les champs liés.

C'est la bonne manière d'ajouter des champs par appel ou par requête sans les répéter à chaque point d'appel.

## Créer un enfant {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

L'enfant conserve les champs liés indéfiniment. Transmettez-le aux fonctions utilitaires, à d'autres services ou aux gestionnaires de file d'attente : chaque ligne de log émise via ce logger partage le même contexte.

## Liaison par service (automatique) {#per-service-binding-automatic}

Chaque `LoggerService` injecté dans une classe `@Service` est automatiquement un enfant lié à `service: <ClassName>` :

```typescript
@Service('users@1.0.0')
class UsersService {
  constructor(private readonly logger: LoggerService) {}
  // logger.info('hello') → {"service":"UsersService","msg":"hello"}
}
```

Vous n'avez rien à configurer ; le framework s'en charge.

## Liaison par appel via le contexte {#per-call-binding-via-context}

Pour les appels Netron, un logger limité à la requête est disponible dans `NetronContext`. Il est déjà lié aux champs suivants :

| Champ           | Source                                  |
| --------------- | --------------------------------------- |
| `service`       | L'identifiant du service                |
| `method`        | La méthode appelée                      |
| `traceId`       | Le contexte de trace                    |
| `spanId`        | Le contexte de trace                    |
| `requestId`     | Généré pour chaque appel                |
| `userId`        | Le contexte d'authentification (si authentifié) |

Utilisez-le via `@Context()` :

```typescript
@Public()
async findById(id: string, @Context() ctx: NetronContext) {
  ctx.logger.debug({ id }, 'looking up user');
  return this.repo.findById(id);
}
```

Chaque ligne de log issue de cette méthode contient le contexte de la requête, sans transmission manuelle.

## À travers les frontières asynchrones {#across-async-boundaries}

Les loggers enfants traversent les frontières asynchrones par *passage de référence*. Ils ne se propagent pas automatiquement via `AsyncLocalStorage` (contrairement au contexte de trace). Si vous lancez une tâche en arrière-plan, passez-lui le logger :

```typescript
@Public()
async findById(id: string, @Context() ctx: NetronContext) {
  const logger = ctx.logger;        // capture
  void this.warmCache(id, logger);  // pass into the task
  return this.repo.findById(id);
}

private async warmCache(id: string, logger: ILogger) {
  logger.debug({ id }, 'warming cache');
  // …
}
```

Pour une propagation dans des chaînes d'appels profondes où le passage en paramètre est fastidieux, utilisez l'intégration de trace : les lignes de log incluent automatiquement `traceId` et `spanId` depuis le contexte de trace actif.

## Ne passez pas le logger parent {#dont-pass-the-parent-logger}

Une erreur courante :

```typescript
// Wrong — uses the unbound parent.
@Public()
async findById(id: string) {
  this.logger.info({ id }, 'looking up');   // no requestId, no traceId
}
```

Injectez plutôt `@Context()` et utilisez `ctx.logger`. Le parent `this.logger` ne possède aucun contexte par appel.

## Performance {#performance}

La création d'un enfant est peu coûteuse (il s'agit d'un clonage superficiel des champs liés du parent). Écrire un log via un enfant a le même coût que via le parent.

Un modèle courant dans les boucles critiques :

```typescript
// Bind once outside the loop.
const itemLogger = ctx.logger.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

L'enfant est créé une seule fois ; chaque log conserve un coût normal.

## Anti-modèles {#anti-patterns}

- **Recréer le même enfant à chaque appel.** Si vous écrivez `this.logger.child({ service: 'X' })` partout, sachez que c'est précisément ce que `@Context()` vous fournit déjà.
- **Muter les champs liés après la liaison.** Les champs d'un logger enfant sont figés à la création. Pour modifier le contexte, créez un nouvel enfant.
- **Journaliser via `console.log`.** Cela contourne le framework : aucun contexte, aucun niveau de log, aucun routage vers les transports. Utilisez toujours le logger injecté.

→ Retour à la [Vue d'ensemble de la journalisation](./overview.md).
