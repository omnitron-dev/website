---
sidebar_position: 1
id: "fr/titan/logging/overview"
slug: "/fr/docs/titan/logging/overview"
title: "Journalisation"
description: "Journalisation structurée basée sur pino avec loggers enfants, transports et processeurs."
locale: "fr"
canonicalId: "titan/logging/overview"
canonicalSha256: "1c3df92c5ea9f048"
---

# Journalisation {#logging}

`LoggerModule` est l'un des services principaux chargés automatiquement avec chaque
application Titan (aux côtés de `ConfigModule` et du singleton `Netron` `NETRON_TOKEN`).
Désactivez-le avec `disableCoreModules: true` si vous devez fournir le vôtre.

```typescript
import {
  LoggerModule,
  LoggerService,
  ConsoleTransport,
  RedactionProcessor,
  Logger,
  Log,
  Monitor,
  LOGGER_TOKEN,
  LOGGER_SERVICE_TOKEN,
  type ILogger,
  type ILoggerOptions,
  type ILoggerModuleOptions,
  type ITransport,
  type ILogProcessor,
} from '@omnitron-dev/titan/module/logger';
```

## L'interface `ILogger` {#the-ilogger-interface}

```typescript
interface ILogger {
  // Six levels (Pino-compatible). Each is overloaded: object-first
  // (Pino v9 style) or message-first.
  trace(obj: object, msg?: string, ...args: any[]): void;
  trace(msg: string, ...args: any[]): void;
  debug(obj: object, msg?: string, ...args: any[]): void;
  debug(msg: string, ...args: any[]): void;
  info(obj: object, msg?: string, ...args: any[]): void;
  info(msg: string, ...args: any[]): void;
  warn(obj: object, msg?: string, ...args: any[]): void;
  warn(msg: string, ...args: any[]): void;
  error(obj: object, msg?: string, ...args: any[]): void;
  error(msg: string, ...args: any[]): void;
  fatal(obj: object, msg?: string, ...args: any[]): void;
  fatal(msg: string, ...args: any[]): void;

  // Child logger with bound context
  child(bindings: object): ILogger;

  // Timing + level control
  time(label?: string): () => void;       // returns a stop() that logs elapsed ms
  isLevelEnabled(level: LogLevel): boolean;
  setLevel(level: LogLevel): void;
  getLevel(): LogLevel;
}
```

> **Six niveaux.** `ILogger` expose l'ensemble complet de Pino —
> `trace`, `debug`, `info`, `warn`, `error`, `fatal`. `LogLevel` vaut
> `'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'`.

> **Signatures avec l'objet en premier.** Conformément à Pino v9, passez les données
> structurées **en premier**, puis le message : `logger.info({ userId }, 'login')`.
> Un appel avec une simple chaîne de caractères fonctionne également : `logger.info('login')`.

## Utilisation minimale {#the-minimal-usage}

```typescript
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';

@Service({ name: 'users' })
class UsersService {
  // LOGGER_TOKEN yields an ILogger — the thing with the level methods.
  // `LoggerService` is the module facade and has no `.info()`; from it you
  // reach a logger through `.logger` or `.child({ … })`.
  constructor(@Inject(LOGGER_TOKEN) private readonly logger: ILogger) {}

  @Public()
  async findById(id: string) {
    this.logger.info({ id }, 'findById');   // object first, message second
    return this.repo.findById(id);
  }
}
```

Sortie (JSON, avec le formatage pino) :

```json
{"level":"info","time":"2026-05-15T20:00:00.000Z","service":"users","msg":"findById","id":"u_42"}
```

## Pourquoi un logger structuré {#why-a-structured-logger}

Trois raisons :

1. **Capacité de recherche.** Une ligne de log est un objet JSON doté de champs
   nommés. `level=error service=users method=findById userId=u_42`
   est interrogeable ; une chaîne de texte libre ne l'est pas.
2. **Propagation du contexte.** Un logger enfant hérite du contexte de son
   parent. Un logger lié à la portée d'une requête marque automatiquement chaque
   log avec l'identifiant de trace, l'identifiant utilisateur et l'identifiant d'appel.
3. **Performances.** Pino est asynchrone et évite la sérialisation JSON
   sur le chemin critique.

## Définir le niveau {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

Surcharges de niveau par contexte via les loggers enfants (`child` accepte
un objet d'options qui inclut `level` dans pino).

## Format de sortie (JSON, ou lisible en développement) {#output-format-json-or-pretty-in-dev}

Par défaut, le logger écrit du **JSON structuré**, un enregistrement par ligne —
ce qu'attendent les collecteurs de logs (Loki, ELK, Datadog). Conservez ce comportement en production.

Pour une sortie locale lisible par un humain, définissez `prettyPrint` (ou l'alias
`pretty`, ou la clé ConfigService `logger.prettyPrint`). Le logger utilise alors
[`pino-pretty`](https://github.com/pinojs/pino-pretty) — une dépendance
déclarée — comme destination stdout, produisant des lignes colorées et
lisibles. pino-pretty écrit directement sur le descripteur fd 1 :

```typescript
LoggerModule.forRoot({
  prettyPrint: true,   // colorised human-readable output for dev
})
```

```yaml
# or via ConfigService
logger:
  prettyPrint: true
```

`LoggerService` choisit la sortie formatée (`prettyDecision()`) **uniquement lorsque stdout
est un TTY (`process.stdout.isTTY === true`)** et que `prettyPrint === true`,
`pretty === true` ou `environment === 'development'` (sans qu'aucun des deux indicateurs
ne soit défini à `false`). Lorsque stdout n'est **pas** un TTY (tubes, démons, conteneurs Docker
sans TTY), `LoggerService` refuse toujours la sortie formatée et conserve le
JSON structuré (en journalisant un avis unique si la sortie formatée a été explicitement
demandée). Les horodatages formatés utilisent UTC (`translateTime: 'UTC:yyyy-mm-dd HH:MM:ss.l'`).
Laissez la sortie formatée désactivée en production afin que les collecteurs de logs puissent analyser chaque ligne.

Vous pouvez toujours rediriger la sortie JSON vers `pino-pretty` en externe si vous le
préférez (`node dist/main.js | npx pino-pretty`), car le JSON produit par le logger
est compatible avec `pino-pretty`.

## Décorateurs {#decorators}

```typescript
import { Logger, Log, Monitor } from '@omnitron-dev/titan/module/logger';

@Service({ name: 'users' })
class UsersService {
  @Logger() private readonly logger!: ILogger;          // lazy property injection

  @Public()
  @Log()                                                 // auto-log entry/exit
  async findById(id: string) { /* … */ }

  @Public()
  @Monitor()                                             // track performance
  async heavyMethod(input: Input) { /* … */ }
}
```

`@Logger(name?)` résout `LOGGER_SERVICE_TOKEN` **paresseusement** via la référence
arrière vers le conteneur lors du premier accès à la propriété et associe `name || this.constructor.name`.
Si la propriété est lue dans le constructeur *avant* que le conteneur ne s'attache
à l'instance, il renvoie un logger nul non mis en cache (les lectures ultérieures après
construction résolvent et mettent en cache le véritable logger enfant).

## Intégration avec le traçage {#integration-with-tracing}

Si un contexte de trace est actif, chaque ligne de log dans la même portée
asynchrone peut contenir `traceId` et `spanId`. Branchez cela via un
`ILogProcessor` qui lit `currentTrace()` :

```typescript
import { currentTrace } from '@omnitron-dev/titan/tracing';
import type { ILogProcessor } from '@omnitron-dev/titan/module/logger';

const TraceContextProcessor: ILogProcessor = {
  process(record) {
    const trace = currentTrace();
    if (trace) {
      record.traceId = trace.traceId;
      record.spanId  = trace.spanId;
    }
    return record;
  },
};

LoggerModule.forRoot({ processors: [TraceContextProcessor] });
```

Corrélez les logs entre services par `traceId` dans votre agrégateur de logs.

## Assistants {#helpers}

- `createNullLogger()` — renvoie un `ILogger` qui ignore
  tout. Utile dans les tests.
- `isLogger(value)` — garde de type.

## Jetons {#tokens}

| Jeton                          | Rôle                                 |
| ------------------------------ | ------------------------------------ |
| `LOGGER_TOKEN`                 | L'`ILogger` par défaut               |
| `LOGGER_SERVICE_TOKEN`         | Le wrapper `LoggerService`           |
| `LOGGER_OPTIONS_TOKEN`         | Ensemble d'options résolues          |
| `LOGGER_TRANSPORTS_TOKEN`      | Transports enregistrés               |
| `LOGGER_PROCESSORS_TOKEN`      | Processeurs enregistrés              |

## Pour aller plus loin {#read-on}

- [Transports](./transports.md) — destinations enfichables.
- [Processeurs](./processors.md) — pipeline de transformation et de filtrage.
- [Loggers enfants](./child-loggers.md) — contexte lié.
