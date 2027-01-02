---
sidebar_position: 1
id: "fr/titan/logging/overview"
slug: "/fr/docs/titan/logging/overview"
title: "Journalisation"
description: "Journalisation structurée basée sur pino avec des loggers enfants, des transports et des processeurs."
locale: "fr"
canonicalId: "titan/logging/overview"
canonicalSha256: "2f59ffee5f8c6920"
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
> Un appel avec une simple chaîne fonctionne également : `logger.info('login')`.

## L'utilisation minimale {#the-minimal-usage}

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

Sortie (JSON, avec formatage pino) :

```json
{"level":"info","time":"2026-05-15T20:00:00.000Z","service":"users","msg":"findById","id":"u_42"}
```

## Pourquoi un logger structuré {#why-a-structured-logger}

Pour trois raisons :

1. **Recherchabilité.** Une ligne de journal est un objet JSON avec des champs
   nommés. `level=error service=users method=findById userId=u_42`
   est interrogeable ; une chaîne en texte libre ne l'est pas.
2. **Propagation du contexte.** Un logger enfant hérite du contexte de son
   parent. Un logger limité à une requête associe automatiquement chaque journal
   à l'identifiant de trace, à l'identifiant utilisateur et à l'identifiant d'appel.
3. **Performance.** Pino est asynchrone et évite la sérialisation JSON
   dans le chemin critique.

## Définir le niveau {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

Les surcharges de niveau par contexte passent par les loggers enfants — `ILogger.child(bindings)`
prend un unique objet de liaisons, puis appelez `child.setLevel('debug')` sur le
logger enfant retourné.

## Format de sortie (JSON, ou lisible en développement) {#output-format-json-or-pretty-in-dev}

Par défaut, le logger écrit du **JSON structuré**, un enregistrement par ligne —
ce qu'attendent les collecteurs de journaux (Loki, ELK, Datadog). Conservez ce comportement en production.

Pour une sortie locale plus lisible par un humain, définissez `prettyPrint: true` dans
`LoggerModule.forRoot(...)` (ou les clés `ConfigService` `logger.prettyPrint` / `logger.pretty`). Le logger
utilise alors [`pino-pretty`](https://github.com/pinojs/pino-pretty) — une dépendance
déclarée — comme destination stdout, produisant des lignes colorisées et
lisibles. pino-pretty écrit directement sur le descripteur de fichier 1 (fd 1) :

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
est un TTY (`process.stdout.isTTY === true`)** et que soit `prettyPrint === true`,
soit `pretty === true`, soit `environment === 'development'` (sans qu'aucun des deux drapeaux ne soit défini à
`false`). Lorsque stdout n'est **pas** un TTY (tubes, démons, conteneurs Docker
sans TTY), `LoggerService` refuse toujours la sortie formatée et conserve
le JSON structuré (en journalisant un avis unique si la sortie formatée a été explicitement
demandée). Les horodatages formatés utilisent UTC (`translateTime: 'UTC:yyyy-mm-dd HH:MM:ss.l'`).
Laissez la sortie formatée désactivée en production afin que les collecteurs de journaux puissent analyser chaque ligne.

Vous pouvez toujours rediriger la sortie JSON vers `pino-pretty` en externe si vous
préférez (`node dist/main.js | npx pino-pretty`), car le JSON du logger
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
arrière du conteneur lors du premier accès à la propriété et lie `name || this.constructor.name`.
Si la propriété est lue dans le constructeur *avant* que le conteneur ne s'attache
à l'instance, elle retourne un logger nul non mis en cache (les lectures ultérieures après construction
résolvent et mettent en cache le véritable logger enfant).

## Intégration avec le traçage {#integration-with-tracing}

Si un contexte de trace est actif, chaque ligne de journal dans la même portée
asynchrone peut contenir `traceId` et `spanId`. Connectez cela via un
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

Corrélez les journaux entre services grâce à `traceId` dans votre agrégateur de journaux.

## Assistants {#helpers}

- `createNullLogger()` — retourne un `ILogger` qui ignore
  tout. Utile dans les tests.
- `isLogger(value)` — garde de type.

## Jetons {#tokens}

| Jeton                          | Rôle                                 |
| ------------------------------ | ------------------------------------ |
| `LOGGER_TOKEN`                 | Le `ILogger` par défaut              |
| `LOGGER_SERVICE_TOKEN`         | Le wrapper `LoggerService`           |
| `LOGGER_OPTIONS_TOKEN`         | Ensemble d'options résolu            |
| `LOGGER_TRANSPORTS_TOKEN`      | Transports enregistrés               |
| `LOGGER_PROCESSORS_TOKEN`      | Processeurs enregistrés              |

## Pour aller plus loin {#read-on}

- [Transports](./transports.md) — destinations enfichables.
- [Processeurs](./processors.md) — pipeline de transformation / filtrage.
- [Loggers enfants](./child-loggers.md) — contexte lié.
