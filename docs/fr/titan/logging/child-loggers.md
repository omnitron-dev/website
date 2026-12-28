---
sidebar_position: 4
id: "fr/titan/logging/child-loggers"
slug: "/fr/docs/titan/logging/child-loggers"
title: "Loggers enfants"
description: "Liez du contexte à une instance de logger — service, requête, trace."
locale: "fr"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "067bdcc641444399"
---

# Loggers enfants {#child-loggers}

Un logger enfant est un logger auquel un contexte supplémentaire est lié. Chaque ligne
de journal écrite via cet enfant embarque automatiquement les champs liés.

C'est la bonne approche pour ajouter des champs par appel ou par requête sans
les répéter à chaque point d'appel.

## Créer un enfant {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

L'enfant conserve les champs liés de façon permanente. Transmettez-le aux
fonctions utilitaires, à d'autres services ou aux gestionnaires de files d'attente : chaque ligne de journal
qui passe par lui dispose du même contexte.

## Liaison par service {#per-service-binding-automatic}

Injectez `ILogger` via `LOGGER_TOKEN` (et non `LoggerService`, qui est la
fabrique `ILoggerModule` exposant `create`, `child`, `setLevel` et `logger`)
et liez un enfant de service une seule fois dans votre constructeur — il n'existe pas de liaison
automatique sur le nom de classe :

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';

@Service('users@1.0.0')
class UsersService {
  private readonly log: ILogger;

  constructor(@Inject(LOGGER_TOKEN) logger: ILogger) {
    this.log = logger.child({ service: 'UsersService' });
  }
  // this.log.info('hello') → {"service":"UsersService","msg":"hello"}
}
```

## Liaison par appel via le contexte d'invocation et de trace {#per-call-binding-via-context}

Dans tout gestionnaire Netron `@Public()`, lisez le contexte d'appel actif depuis
`getCurrentInvocationContext()` (`@omnitron-dev/titan/netron`) et le span actif
depuis `currentTrace()` (`@omnitron-dev/titan/tracing`) pour créer un
logger enfant par requête :

| Champ           | Source                                  |
| --------------- | --------------------------------------- |
| `serviceName`   | `invocation?.serviceName`               |
| `methodName`    | `invocation?.methodName`                |
| `requestId`     | `invocation?.requestId`                 |
| `peerId`        | `invocation?.peerId`                    |
| `userId`        | `invocation?.auth?.userId`              |
| `traceId`       | `currentTrace()?.traceId`               |
| `spanId`        | `currentTrace()?.spanId`                |

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';
import { currentTrace } from '@omnitron-dev/titan/tracing';

@Service('users@1.0.0')
class UsersService {
  private readonly log: ILogger;

  constructor(@Inject(LOGGER_TOKEN) logger: ILogger) {
    this.log = logger.child({ service: 'UsersService' });
  }

  private requestLogger(): ILogger {
    const inv = getCurrentInvocationContext();
    const trace = currentTrace();
    return this.log.child({
      requestId: inv?.requestId,
      userId: inv?.auth?.userId,
      traceId: trace?.traceId,
      spanId: trace?.spanId,
    });
  }

  @Public()
  async findById(id: string) {
    const log = this.requestLogger();
    log.debug({ id }, 'looking up user');
    return { id };
  }
}
```

## À travers les frontières asynchrones {#across-async-boundaries}

Les loggers enfants traversent les frontières asynchrones en arrière-plan par *transmission de référence*.
Si vous lancez une tâche en arrière-plan en dehors du cycle de vie de la requête, capturez
l'enfant lié et transmettez-le :

```typescript
const log = this.requestLogger();
void this.warmCache(id, log);
```

Pour les chaînes d'appels d'apparence synchrone au sein d'une même requête, `currentTrace()` et
`getCurrentInvocationContext()` se propagent automatiquement via `AsyncLocalStorage`.

## Ne journalisez pas avec le logger racine non lié {#dont-pass-the-parent-logger}

Une erreur fréquente consiste à journaliser directement sur le logger racine `ILogger` sans lier
les champs de service ou de requête — les entrées résultantes ne contiennent ni `service`,
ni `requestId`, ni `userId`, ce qui ralentit le triage des incidents. Liez un enfant de service dans
le constructeur et dérivez un enfant de requête via `getCurrentInvocationContext()`
et `currentTrace()` au point d'entrée.

## Performances {#performance}

La création d'un enfant est peu coûteuse (il s'agit d'un clonage superficiel des champs liés
du parent). Journaliser via un enfant a le même coût que journaliser
via le parent.

Un modèle courant dans les boucles serrées :

```typescript
// Bind once outside the loop.
const itemLogger = log.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

L'enfant est créé une seule fois ; chaque entrée de journal a un coût normal.

## Anti-modèles {#anti-patterns}

- **Recréer le même enfant statique à chaque appel.** Liez
  `this.log = logger.child({ service: 'X' })` une seule fois dans le constructeur plutôt
  que de le reconstruire à chaque appel de méthode.
- **Modifier les champs liés après la liaison.** Les champs des loggers enfants
  sont figés à la création. Pour changer de contexte, créez un nouvel enfant.
- **Journaliser via `console.log`.** Contourne le framework — aucun
  contexte, aucun niveau, aucun routage de transport. Utilisez toujours le
  logger injecté.

→ Retour à la [Vue d'ensemble de la journalisation](./overview.md).
