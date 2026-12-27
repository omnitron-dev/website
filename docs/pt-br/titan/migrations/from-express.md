---
sidebar_position: 3
id: "pt-br/titan/migrations/from-express"
slug: "/pt-br/docs/titan/migrations/from-express"
title: "Do Express"
description: "Migrando um serviço Express em Node puro para o Titan."
locale: "pt-br"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "27575dbdc2c1ee69"
---

# Do Express {#from-express}

Serviços em Express costumam compartilhar um formato bastante reconhecível: um objeto `app`, uma pilha de middlewares, um ou dois arquivos de rotas, configuração ad-hoc em nível de processo via `process.env` e `console.log` para observabilidade. Nada disso está errado — o Titan apenas troca a fiação manual por um contêiner opinativo.

O objetivo desta página não é dar um sermão sobre por que um framework é melhor; é mostrar o **menor mapeamento concreto** entre o que você escrevia em Express e como o equivalente se parece no Titan, para que você possa decidir se a troca vale a pena.

## Visão geral {#at-a-glance}

| Express                              | Titan                                                |
| ------------------------------------ | ---------------------------------------------------- |
| Aplicação `express()`                | `Application.create({ modules: [...] })`             |
| Middleware `app.use(mw)`             | Middleware RPC do Netron via `MiddlewarePipeline` HTTP |
| `app.get('/path', handler)`          | Método `@Service` com `@Public()`                   |
| `req.body` / `req.query` / `req.params` | Argumentos simples de método                      |
| `req.headers`                        | `ExecutionContext` RPC (autenticação, rastreamento)  |
| `process.env`                        | `ConfigModule.forRoot({ schema, sources })`          |
| `console.log` / `winston` / `pino`   | `LoggerService` integrado (baseado em pino)          |
| `helmet` / `cors` / `compression`    | Opções em nível de transporte ou middleware por método |
| `joi` / `ajv` / `class-validator`    | Schemas Zod + `@Validate({ input: schema })`         |
| Middleware `error-handler`           | Subclasses de `TitanError` (serializadas automaticamente) |
| `node-cron`                          | Decorador `@Cron(...)` de `titan-scheduler`          |
| `prom-client`                        | Contadores / gauges / histogramas de `titan-metrics` |
| `winston-loki` / rotação de arquivos | Transportes de log (configurados declarativamente)   |
| Filas `bull` / `bullmq`              | `titan-notifications` (rotif) ou `titan-scheduler`   |
| Conexão manual com `redis`           | `titan-redis` (clusters, sentinel, instâncias nomeadas) |
| Handlers manuais de encerramento gracioso | Ciclo de vida integrado (`OnStop` / `OnDestroy`) |

## Um exemplo concreto lado a lado {#a-side-by-side-concrete-example}

Suponha que você tenha um pequeno endpoint REST que cria um usuário.

```typescript
// Express — index.ts
import express from 'express';
import { z } from 'zod';

const app = express();
app.use(express.json());

const CreateUserSchema = z.object({ email: z.string().email() });

app.post('/users', async (req, res, next) => {
  try {
    const input = CreateUserSchema.parse(req.body);
    const user  = await repo.create(input);
    res.status(201).json(user);
  } catch (e) {
    next(e);
  }
});

app.use((err, _req, res, _next) => {
  if (err.name === 'ZodError') return res.status(400).json({ error: err.errors });
  console.error(err);
  res.status(500).json({ error: 'internal' });
});

app.listen(3000);
```

```typescript
// Titan — equivalent
import { Application, Module, Service, Injectable, Inject }
  from '@omnitron-dev/titan';
import { Public, Validate } from '@omnitron-dev/titan/decorators';
import { z } from '@omnitron-dev/titan/validation';

const CreateUserSchema = z.object({ email: z.string().email() });
type  CreateUser       = z.infer<typeof CreateUserSchema>;

@Injectable()
class UserRepo { /* ... */ }

@Service('users@1.0.0')
class UsersService {
  constructor(private readonly repo: UserRepo) {}

  @Public()
  @Validate({ input: CreateUserSchema })
  async create(input: CreateUser) {
    return this.repo.create(input);
  }
}

@Module({ providers: [UserRepo, UsersService] })
class UsersModule {}

const app = await Application.create({ modules: [UsersModule] });
await app.start();
```

Coisas que você deixa de escrever por conta própria:

- **Parsing de body.** A camada de transporte entrega argumentos já tipados para você.
- **Try/catch em cada handler.** Lance um erro tipado; o framework o serializa na transmissão.
- **Mapeamento de códigos de status.** `Errors.notFound(...)` / `Errors.validation(...)` carregam seus próprios códigos equivalentes em HTTP.
- **Gerenciamento de listen / porta.** Configurado declarativamente no transporte do Netron.

## Mapeando middlewares {#mapping-middleware}

### Autenticação {#authentication}

```typescript
// Express
app.use((req, res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer\s+/, '');
  if (!token) return res.status(401).end();
  req.user = verifyJwt(token);
  next();
});
```

```typescript
// Titan — use titan-auth
import { TitanAuthModule } from '@omnitron-dev/titan-auth';
import { Public, Auth } from '@omnitron-dev/titan/decorators';

@Module({
  imports: [TitanAuthModule.forRoot({ jwtSecret: env.JWT_SECRET })],
})
class AppModule {}

// In your service — @Auth declares the requirement; the verified
// AuthContext is carried on the RPC ExecutionContext, not a parameter.
@Service('users@1.0.0')
class UsersService {
  @Public()
  @Auth({ roles: ['user'] })
  async me() { /* … */ }
}
```

### CORS / Helmet / Compressão {#cors--helmet--compression}

Estes pertencem ao **transporte** HTTP, não ao serviço. Configure diretamente no transporte HTTP do Netron:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', {
  name: 'api-http',
  options: {
    port: 3000,
    cors: { origin: 'https://example.com' },
    // compression, helmet-style headers, etc.
  },
});
```

### Log de requisições {#logging-requests}

Express:

```typescript
app.use(morgan('combined'));
```

Titan: habilite o logger integrado e, em seguida, registre uma função de middleware de log de requisições no `MiddlewarePipeline` do servidor HTTP:

```typescript
LoggerModule.forRoot({ level: 'info' });

// A middleware is a plain (ctx, next) function, registered on the
// pipeline — there is no netron.use().
const requestLogging: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  await next();
  logger.info({ method: ctx.methodName, ms: performance.now() - t0 });
};
pipeline.use(requestLogging);
```

→ Veja [Netron / Middleware](../netron/middleware.md) para o contrato completo de middleware.

## Configuração {#configuration}

Substitua leituras ad-hoc de `process.env` por um schema validado. Você ganha segurança de tipos e uma única fonte de verdade.

```typescript
// Express — typical
const PORT      = parseInt(process.env.PORT ?? '3000', 10);
const REDIS_URL = process.env.REDIS_URL ?? 'redis://localhost:6379';
```

```typescript
// Titan
import { ConfigModule } from '@omnitron-dev/titan/module/config';
import { z } from 'zod';

const AppConfigSchema = z.object({
  port:     z.coerce.number().default(3000),
  redisUrl: z.string().url(),
});

ConfigModule.forRoot({
  schema:  AppConfigSchema,
  sources: [{ type: 'env', prefix: 'APP_' }],
});
```

→ [`ConfigModule`](../modules/config.mdx)

## Logs {#logging}

Abandone o `console.log` e o `winston`:

```typescript
// Express
console.log(`[${new Date().toISOString()}] user created`, { id });
```

```typescript
// Titan
@Injectable()
class UsersService {
  constructor(private readonly logger: LoggerService) {}
  async create(input) {
    const user = await this.repo.create(input);
    this.logger.info({ id: user.id }, 'user created');
    return user;
  }
}
```

→ [`LoggerModule`](../modules/logger.mdx)

## Encerramento gracioso {#graceful-shutdown}

O Express exige handlers manuais de `SIGTERM` / `SIGINT` e orquestração de `server.close()`. O Titan cuida disso automaticamente:

```typescript
// Express
const server = app.listen(3000);
process.on('SIGTERM', () => server.close(() => process.exit(0)));
```

```typescript
// Titan
@Injectable()
class FlushBuffersOnShutdown implements OnStop {
  async onStop() { await this.bufferedWriter.flush(); }
}
```

A `Application` registra os handlers de sinais, dispara `OnStop` → `OnDestroy` na ordem inversa de dependências e encerra de forma limpa.

→ [Aplicação / Encerramento](../application/shutdown.md)

## Tarefas em segundo plano (cron, filas) {#background-work-cron-queues}

| Configuração no Express                  | Equivalente no Titan                       |
| ---------------------------------------- | ------------------------------------------ |
| `node-cron` + handler manual             | `titan-scheduler` `@Cron('0 * * * *')`     |
| Fila `bullmq` + processo worker          | Backbone rotif de `titan-notifications`    |
| `setInterval` manual                     | `@Interval(60_000)`                        |
| `setTimeout` + controle manual           | `@Timeout(5_000)`                          |

→ [`SchedulerModule`](../modules/scheduler.mdx)
e [`NotificationsModule`](../modules/notifications.mdx).

## Ordem de migração — recomendada {#migration-order--recommended}

1. **Bootstrap.** Envolva sua aplicação `express()` dentro de um invólucro de `Application` que roda em paralelo a ela — mova os endpoints gradualmente.
2. **Configuração + logger.** Substitua leituras de `process.env` e chamadas a `console.log`. Os ganhos são imediatos (segurança de tipos + logs estruturados).
3. **Um endpoint.** Escolha um endpoint de baixo risco e converta-o para um `@Service` com `@Public()`. Coloque um proxy fino em Express na frente dele, se necessário:
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **Preocupações transversais.** Substitua middlewares (autenticação, rate-limit, métricas) pelos módulos do Titan um de cada vez.
5. **Tarefas em segundo plano.** Migre cron / filas para os módulos de scheduler / notifications.
6. **Corte o cordão.** Quando todos os endpoints estiverem convertidos, remova o proxy Express e use o transporte HTTP do Netron diretamente.

## O que você ganha {#what-you-gain}

- **Validação, erros, logs e métricas como recursos de primeira classe** — não como adaptações posteriores.
- **Flexibilidade de transporte.** O mesmo serviço funciona sobre HTTP, WS, TCP ou Unix sem precisar reescrever os handlers.
- **DI de verdade.** Testes mais fáceis; separação de responsabilidades mais limpa; sobrescritas contextuais para cenários multi-tenant.
- **Operabilidade.** Encerramento gracioso integrado, sondas de saúde, endpoint de métricas e IDs rastreáveis.

## Do que você abre mão {#what-you-give-up}

- **A sensação de "um arquivo, uma aplicação".** Aplicações Titan são estruturadas. Se o seu serviço tiver menos de 200 linhas de Express, o ganho ergonômico é modesto.
- **Controle direto sobre o ciclo de requisição/resposta.** Você raramente vai precisar dele, mas se precisar (por exemplo, fazer streaming byte a byte de um upload multipart), terá que recorrer a escapes em nível de transporte.
- **Estilo de código baseado em decoradores.** Se a sua equipe tiver aversão a decoradores, o Titan vai parecer pesado.

## Veja também {#see-also}

- [Receitas / Receptor de webhook](../recipes/webhook-receiver.md) —
  análogo direto mais próximo de um serviço pequeno em Express
- [Conceitos / Modelo mental](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — contadores, gauges e histogramas para serviços migrando do `prom-client`
