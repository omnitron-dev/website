---
sidebar_position: 1
id: "pt-br/titan/logging/overview"
slug: "/pt-br/docs/titan/logging/overview"
title: "Registro de logs"
description: "Registro de logs estruturado baseado em pino com loggers filhos, transports e processadores."
locale: "pt-br"
canonicalId: "titan/logging/overview"
canonicalSha256: "2f59ffee5f8c6920"
---

# Registro de logs {#logging}

`LoggerModule` é um dos serviços principais carregados automaticamente com cada aplicação Titan (junto com `ConfigModule` e o singleton `Netron` `NETRON_TOKEN`). Desative com `disableCoreModules: true` se você precisar fornecer o seu próprio.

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

## A interface `ILogger` {#the-ilogger-interface}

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

> **Seis níveis.** `ILogger` expõe o conjunto completo do Pino —
> `trace`, `debug`, `info`, `warn`, `error`, `fatal`. `LogLevel` é
> `'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'`.

> **Assinaturas com objeto primeiro.** Seguindo o Pino v9, passe os dados
> estruturados **primeiro** e, em seguida, a mensagem: `logger.info({ userId }, 'login')`.
> Uma chamada apenas com string também funciona: `logger.info('login')`.

## O uso mínimo {#the-minimal-usage}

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

Saída (JSON, com formatação do pino):

```json
{"level":"info","time":"2026-05-15T20:00:00.000Z","service":"users","msg":"findById","id":"u_42"}
```

## Por que usar um logger estruturado {#why-a-structured-logger}

Três motivos:

1. **Capacidade de busca.** Uma linha de log é um objeto JSON com campos
   nomeados. `level=error service=users method=findById userId=u_42`
   é consultável; uma string de texto livre não é.
2. **Propagação de contexto.** Um logger filho herda o contexto do seu pai.
   Um logger com escopo de requisição marca automaticamente cada log
   com o ID de rastreamento, o ID do usuário e o ID da chamada.
3. **Desempenho.** O Pino é assíncrono e evita serialização JSON
   no caminho crítico.

## Definindo o nível {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

Sobrescritas de nível por contexto por meio de loggers filhos — `ILogger.child(bindings)`
recebe um único objeto de bindings; em seguida, chame `child.setLevel('debug')` no
logger filho retornado.

## Formato de saída (JSON, ou formatado em dev) {#output-format-json-or-pretty-in-dev}

Por padrão, o logger escreve **JSON estruturado**, um registro por linha —
o que coletores de logs (Loki, ELK, Datadog) esperam. Mantenha isso em produção.

Para uma saída local legível por humanos, defina `prettyPrint: true` em
`LoggerModule.forRoot(...)` (ou as chaves `logger.prettyPrint` / `logger.pretty`
do `ConfigService`). O logger então usa o
[`pino-pretty`](https://github.com/pinojs/pino-pretty) — uma dependência
declarada — como seu destino stdout, produzindo linhas coloridas e
legíveis por humanos. O pino-pretty escreve diretamente no fd 1:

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

`LoggerService` escolhe a saída formatada (`prettyDecision()`) **apenas quando stdout
é um TTY (`process.stdout.isTTY === true`)** e `prettyPrint === true`,
`pretty === true` ou `environment === 'development'` (sem nenhuma das flags definida como
`false`). Quando stdout **não** é um TTY (pipes, daemons, contêineres Docker
sem um TTY), `LoggerService` sempre recusa a saída formatada e mantém
o JSON estruturado (registrando um aviso único caso a saída formatada tenha sido
explicitamente solicitada). Os timestamps formatados usam UTC (`translateTime: 'UTC:yyyy-mm-dd HH:MM:ss.l'`).
Deixe a saída formatada desativada em produção para que os coletores de logs possam analisar cada linha.

Você ainda pode redirecionar a saída JSON através do `pino-pretty` externamente se
preferir (`node dist/main.js | npx pino-pretty`), já que o JSON do logger
é compatível com `pino-pretty`.

## Decoradores {#decorators}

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

`@Logger(name?)` resolve `LOGGER_SERVICE_TOKEN` **preguiçosamente** via referência reversa
ao contêiner no primeiro acesso à propriedade e vincula `name || this.constructor.name`.
Se a propriedade for lida dentro do construtor *antes* que o contêiner seja anexado
à instância, ela retorna um logger nulo não armazenado em cache (leituras subsequentes
após a construção resolvem e armazenam em cache o logger filho real).

## Integração com rastreamento {#integration-with-tracing}

Se um contexto de trace estiver ativo, cada linha de log no mesmo escopo
assíncrono pode carregar `traceId` e `spanId`. Conecte isso por meio de um
`ILogProcessor` que lê `currentTrace()`:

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

Correlacione logs entre serviços pelo `traceId` no seu agregador de logs.

## Auxiliares {#helpers}

- `createNullLogger()` — retorna um `ILogger` que descarta
  tudo. Útil em testes.
- `isLogger(value)` — guarda de tipo (type guard).

## Tokens {#tokens}

| Token                          | Finalidade                           |
| ------------------------------ | ------------------------------------ |
| `LOGGER_TOKEN`                 | O `ILogger` padrão                   |
| `LOGGER_SERVICE_TOKEN`         | O wrapper `LoggerService`            |
| `LOGGER_OPTIONS_TOKEN`         | Pacote de opções resolvidas          |
| `LOGGER_TRANSPORTS_TOKEN`      | Transports registrados               |
| `LOGGER_PROCESSORS_TOKEN`      | Processadores registrados            |

## Leia também {#read-on}

- [Transports](./transports.md) — destinos conectáveis.
- [Processadores](./processors.md) — pipeline de transformação e filtragem.
- [Loggers Filhos](./child-loggers.md) — contexto vinculado.
