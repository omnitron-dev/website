---
sidebar_position: 3
id: "pt-br/titan/migrations/from-express"
slug: "/pt-br/docs/titan/migrations/from-express"
title: "Migrando do Express"
description: "Migrando um serviço Express em Node puro para o Titan."
locale: "pt-br"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "e006399364e119ff"
---

# Migrando do Express {#from-express}

Serviços em Express costumam compartilhar um formato reconhecível: um objeto
`app`, uma pilha de middlewares, um ou dois arquivos de rotas, configuração
ad-hoc em nível de processo via `process.env` e `console.log` para
observabilidade. Nada disso está errado — o Titan apenas troca a fiação
manual por um contêiner opinativo.

O objetivo desta página não é dar um sermão sobre por que um framework é
melhor; é mostrar o **menor mapeamento concreto** entre o que você escreveu
no Express e como fica o equivalente no Titan, para que você possa decidir
se a troca vale a pena.

## Visão geral {#at-a-glance}

| Express                              | Titan                                                |
| ------------------------------------ | ---------------------------------------------------- |
| Aplicação `express()`                | `Application.create({ modules: [...] })`             |
| Middleware `app.use(mw)`             | Middleware RPC do Netron via `MiddlewarePipeline` HTTP |
| `app.get('/path', handler)`          | Método `@Service` com `@Public()`                   |
| `req.body` / `req.query` / `req.params` | Argumentos simples de método                      |
| `req.headers`                        | `ExecutionContext` RPC (autenticação, tracing)       |
| `process.env`                        | `ConfigModule.forRoot({ schema, sources })`          |
| `console.log` / `winston` / `pino`   | `LoggerService` integrado (pino por baixo dos panos) |
| `helmet` / `cors` / `compression`    | Opções no nível de transporte ou middleware por método |
| `joi` / `ajv` / `class-validator`    | Schemas Zod + `@Contract(...)` no nível da classe (validação automática de entrada RPC) ou `@Validate` com `ValidationMiddleware` |
| Middleware `error-handler`           | Subclasses de `TitanError` (serializadas automaticamente) |
| `node-cron`                          | Decorador `@Cron(...)` do `titan-scheduler`          |
| `prom-client`                        | Contadores / gauges / histogramas do `titan-metrics` |
| `winston-loki` / rotação de arquivos | Transportes de logger (configurados declarativamente) |
| Filas `bull` / `bullmq`              | `titan-notifications` (rotif) ou `titan-scheduler`   |
| Conexão `redis` manual               | `titan-redis` (clusters, sentinel, instâncias nomeadas) |
| Handlers manuais de encerramento gracioso | Ciclo de vida integrado (`OnDestroy` em providers, `onStop` em `@Module` / `app.onStop`) |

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
import { Application, Module, Service, Injectable }
  from '@omnitron-dev/titan';
import { Contract, Public } from '@omnitron-dev/titan/decorators';
import { contract, z } from '@omnitron-dev/titan/validation';

const CreateUserSchema = z.object({ email: z.string().email() });
type  CreateUser       = z.infer<typeof CreateUserSchema>;

const UsersContract = contract(
  { create: { input: CreateUserSchema } },
  { name: 'users', version: '1.0.0' },
);

@Injectable()
class UserRepo { /* ... */ }

@Contract(UsersContract)          // place above @Service for automatic RPC input validation
@Service('users@1.0.0')
class UsersService {
  constructor(private readonly repo: UserRepo) {}

  @Public()
  async create(input: CreateUser) {
    return this.repo.create(input);
  }
}

@Module({ providers: [UserRepo, UsersService] })
class UsersModule {}

const app = await Application.create({ modules: [UsersModule] });
await app.start();
```

Coisas que você deixa de escrever manualmente:

- **Parsing de body.** A camada de transporte entrega a você argumentos tipados.
- **try/catch por handler.** Lance um erro tipado; o framework
  o serializa na transmissão.
- **Mapeamento de status code.** `Errors.notFound(...)` / `Errors.validation(...)`
  carregam seus próprios códigos equivalentes em HTTP.
- **Gerenciamento de listen / porta.** Configurado declarativamente no
  transporte Netron.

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

Esses recursos pertencem ao **transporte** HTTP, não ao serviço. Configure
diretamente no transporte HTTP do Netron:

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

### Logging de requisições {#logging-requests}

Express:

```typescript
app.use(morgan('combined'));
```

Titan: habilite o logger integrado e registre uma função de middleware de
registro de requisições no `MiddlewarePipeline` do servidor HTTP:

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

→ Consulte [Netron / Middleware](../netron/middleware.md) para ver o
contrato completo de middleware.

## Configuração {#configuration}

Substitua leituras ad-hoc de `process.env` por um schema validado. Você
ganha type-safety e uma única fonte de verdade.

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
  schema:            AppConfigSchema,
  validateOnStartup: true,
  sources:           [{ type: 'env', prefix: 'APP_' }],
});
```

→ [`ConfigModule`](../modules/config.mdx)

## Logging {#logging}

Abandone o `console.log` e o `winston`:

```typescript
// Express
console.log(`[${new Date().toISOString()}] user created`, { id });
```

```typescript
// Titan — LoggerModule registers LOGGER_TOKEN and LOGGER_SERVICE_TOKEN (not the LoggerService class)
import { Inject, Injectable } from '@omnitron-dev/titan';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';

@Injectable()
class UsersService {
  constructor(@Inject(LOGGER_TOKEN) private readonly logger: ILogger) {}
  async create(input) {
    const user = await this.repo.create(input);
    this.logger.info({ id: user.id }, 'user created');
    return user;
  }
}
```

→ [`LoggerModule`](../modules/logger.mdx)

## Encerramento gracioso {#graceful-shutdown}

O Express exige handlers manuais de `SIGTERM` / `SIGINT` e orquestração
de `server.close()`. O Titan cuida disso automaticamente:

```typescript
// Express
const server = app.listen(3000);
process.on('SIGTERM', () => server.close(() => process.exit(0)));
```

```typescript
// Titan — providers implement OnDestroy (`onDestroy()`), while @Module classes and app.onStop() handle stop hooks
@Injectable()
class FlushBuffersOnShutdown implements OnDestroy {
  async onDestroy() { await this.bufferedWriter.flush(); }
}
```

A `Application` registra handlers de sinais, executa hooks `app.onStop()`,
descarta providers via `onDestroy()`, executa hooks `onStop` dos módulos
em ordem inversa de dependência e encerra de forma limpa.

→ [Application / Encerramento](../application/shutdown.md)

## Trabalho em segundo plano (cron, filas) {#background-work-cron-queues}

| Configuração Express                     | Equivalente no Titan                       |
| ---------------------------------------- | ------------------------------------------ |
| `node-cron` + handler manual             | `titan-scheduler` `@Cron('0 * * * *')`     |
| Fila `bullmq` + processo worker          | Backbone rotif do `titan-notifications`    |
| setInterval manual                       | `@Interval(60_000)`                        |
| `setTimeout` + controle manual           | `@Timeout(5_000)`                          |

→ [`SchedulerModule`](../modules/scheduler.mdx)
e [`NotificationsModule`](../modules/notifications.mdx).

## Ordem de migração — recomendada {#migration-order--recommended}

1. **Bootstrap.** Envolva sua aplicação `express()` dentro de um shell
   `Application` que rode em paralelo com ela — mova os endpoints gradualmente.
2. **Configuração + logger.** Substitua leituras de `process.env` e chamadas
   de `console.log`. Os ganhos são imediatos (type-safety + logs
   estruturados).
3. **Um endpoint.** Escolha um endpoint de baixo risco e converta-o em um
   `@Service` com `@Public()`. Coloque um proxy fino em Express na frente
   dele, se necessário:
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **Preocupações transversais.** Substitua middlewares (autenticação,
   rate-limit, métricas) por módulos do Titan um de cada vez.
5. **Trabalho em segundo plano.** Migre crons / filas para os módulos de
   scheduler / notifications.
6. **Corte o cordão.** Quando todos os endpoints estiverem convertidos,
   remova o proxy Express e use o transporte HTTP do Netron diretamente.

## O que você ganha {#what-you-gain}

- **Validação, erros, logging e métricas como cidadãos de primeira classe** —
  não apenas remendos acoplados depois.
- **Flexibilidade de transporte.** O mesmo serviço funciona sobre HTTP, WS,
  TCP e Unix sem reescrever handlers.
- **DI real.** Testes mais fáceis; separação de responsabilidades mais limpa;
  sobrescritas contextuais para cenários multi-tenant.
- **Operabilidade.** Encerramento gracioso integrado, health probes,
  endpoint de métricas e IDs rastreáveis.

## Do que você abre mão {#what-you-give-up}

- **A sensação de "um arquivo, uma aplicação".** Aplicações Titan são
  estruturadas. Se o seu serviço tem menos de 200 linhas de Express, o ganho
  ergonômico é modesto.
- **Controle direto sobre o ciclo de requisição/resposta.** Você raramente
  vai precisar disso, mas, se precisar (por exemplo, fazer streaming byte
  a byte de um upload multipart), você recorre às saídas de escape no nível
  de transporte.
- **Estilo de código baseado em decoradores.** Se a sua equipe tem aversão
  a decoradores, o Titan parecerá pesado.

## Veja também {#see-also}

- [Receitas / Receptor de webhooks](../recipes/webhook-receiver.md) —
  o análogo direto mais próximo de um pequeno serviço Express
- [Conceitos / Modelo Mental](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — contadores, gauges e histogramas para serviços migrando do `prom-client`
