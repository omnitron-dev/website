---
sidebar_position: 3
id: "zh/titan/migrations/from-express"
slug: "/zh/docs/titan/migrations/from-express"
title: "从 Express 迁移"
description: "将纯 Node Express 服务迁移到 Titan。"
locale: "zh"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "e006399364e119ff"
---

# 从 Express 迁移 {#from-express}

Express 服务通常具有相似的结构：一个 app 对象、一叠中间件、一两个路由文件、通过 `process.env` 进行的临时进程级配置，以及用于可观测性的 `console.log`。这些做法本身都没有错——Titan 只是用一套有主见的容器取代了手动组装的过程。

本页的目的不是向你灌输为什么框架更好；而是为你展示你在 Express 中编写的代码与它在 Titan 中的等效写法之间的**最小具体映射**，以便你自行判断这种取舍是否值得。

## 概览 {#at-a-glance}

| Express                              | Titan                                                |
| ------------------------------------ | ---------------------------------------------------- |
| `express()` 应用                     | `Application.create({ modules: [...] })`             |
| `app.use(mw)` 中间件                 | 通过 HTTP `MiddlewarePipeline` 使用 Netron RPC 中间件 |
| `app.get('/path', handler)`          | 带有 `@Public()` 的 `@Service` 方法                  |
| `req.body` / `req.query` / `req.params` | 普通方法参数                                      |
| `req.headers`                        | RPC `ExecutionContext`（鉴权、链路追踪）             |
| `process.env`                        | `ConfigModule.forRoot({ schema, sources })`          |
| `console.log` / `winston` / `pino`   | 内置 `LoggerService`（底层基于 pino）                |
| `helmet` / `cors` / `compression`    | 传输层选项或按方法配置的中间件                       |
| `joi` / `ajv` / `class-validator`    | Zod Schema + 类级别 `@Contract(...)`（自动 RPC 输入校验）或配合 `ValidationMiddleware` 的 `@Validate` |
| `error-handler` 中间件               | `TitanError` 子类（自动序列化）                      |
| `node-cron`                          | `titan-scheduler` `@Cron(...)` 装饰器                |
| `prom-client`                        | `titan-metrics` 计数器 / 仪表 / 直方图               |
| `winston-loki` / 文件轮转            | 日志传输器（声明式配置）                             |
| `bull` / `bullmq` 队列               | `titan-notifications`（rotif）或 `titan-scheduler`   |
| 手动管理 `redis` 连接                | `titan-redis`（集群、哨兵、命名实例）                |
| 手动编写优雅停机处理器               | 内置生命周期（Provider 上的 `OnDestroy`，`@Module` / `app.onStop` 上的 `onStop`） |

## 并排对比示例 {#a-side-by-side-concrete-example}

假设你有一个用于创建用户的简单 REST 端点。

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

你不再需要自己编写的内容：

- **请求体解析。** 传输层会直接向你传递带类型的参数。
- **每个处理器中的 try/catch。** 直接抛出带类型的错误即可；框架会在网络传输时自动序列化它。
- **状态码映射。** `Errors.notFound(...)` / `Errors.validation(...)` 自带对应的 HTTP 等效状态码。
- **监听 / 端口管理。** 直接在 Netron 传输层上进行声明式配置。

## 映射中间件 {#mapping-middleware}

### 身份认证 {#authentication}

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

### CORS / Helmet / 压缩 {#cors--helmet--compression}

这些功能属于 HTTP **传输层**，而非服务本身。直接在 Netron HTTP 传输层上进行配置即可：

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

### 请求日志记录 {#logging-requests}

Express：

```typescript
app.use(morgan('combined'));
```

Titan：启用内置日志记录器，然后在 HTTP 服务器的 `MiddlewarePipeline` 上注册一个请求日志中间件函数：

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

→ 有关完整的中间件契约，请参阅 [Netron / 中间件](../netron/middleware.md)。

## 配置 {#configuration}

用经过校验的 Schema 替换零散的 `process.env` 读取。这样你可以获得类型安全以及单一事实来源。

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

## 日志 {#logging}

抛弃 `console.log` 和 `winston`：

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

## 优雅停机 {#graceful-shutdown}

Express 需要手动编写 `SIGTERM` / `SIGINT` 信号处理器以及 `server.close()` 编排逻辑。Titan 会自动处理这些：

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

`Application` 会注册信号处理器，执行 `app.onStop()` 钩子，通过 `onDestroy()` 释放 Provider，按依赖逆序运行模块的 `onStop` 钩子，并干净地退出。

→ [Application / 停机](../application/shutdown.md)

## 后台任务（定时任务与队列） {#background-work-cron-queues}

| Express 方案                             | Titan 等效方案                             |
| ---------------------------------------- | ------------------------------------------ |
| `node-cron` + 手动处理器                 | `titan-scheduler` `@Cron('0 * * * *')`     |
| `bullmq` 队列 + Worker 进程              | `titan-notifications` rotif 主干           |
| 手动 `setInterval`                       | `@Interval(60_000)`                        |
| `setTimeout` + 状态跟踪                  | `@Timeout(5_000)`                          |

→ [`SchedulerModule`](../modules/scheduler.mdx)
和 [`NotificationsModule`](../modules/notifications.mdx)。

## 推荐迁移顺序 {#migration-order--recommended}

1. **启动引导。** 将你的 `express()` 应用包裹在一个与其并行运行的 Application 外壳中——逐步将端点迁移过去。
2. **配置 + 日志。** 替换 `process.env` 读取和 `console.log` 调用。收益立竿见影（类型安全 + 结构化日志）。
3. **单个端点。** 挑选一个低风险端点，将其转换为带有 `@Public()` 的 `@Service`。如有需要，可在前方加一层薄薄的 Express 代理：
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **横切关注点。** 逐个将中间件（身份认证、限流、指标）替换为 Titan 模块。
5. **后台任务。** 将定时任务 / 队列迁移到调度器 / 通知模块。
6. **彻底切换。** 当所有端点都完成转换后，移除 Express 代理并直接使用 Netron HTTP 传输层。

## 你将获得什么 {#what-you-gain}

- **校验、错误、日志和指标成为一等公民**——而不是事后拼凑上去的附加品。
- **传输层灵活性。** 同一个服务无需重写处理器即可运行在 HTTP、WS、TCP 或 Unix 之上。
- **真正的依赖注入（DI）。** 更易于测试；更清晰的关注点分离；支持多租户场景的上下文覆盖。
- **可运维性。** 内置优雅停机、健康探针、指标端点以及可追踪的 ID。

## 你需要放弃什么 {#what-you-give-up}

- **“一个文件就是一个应用”的感觉。** Titan 应用是结构化的。如果你的服务不到 200 行 Express 代码，工程效率上的提升会比较有限。
- **对请求/响应生命周期的直接控制。** 你很少会需要它，但如果确实需要（例如逐字节流式传输 multipart 上传），则需使用传输层提供的逃生舱口。
- **重度依赖装饰器的代码风格。** 如果你的团队不喜欢使用装饰器，Titan 可能会让人觉得过于繁重。

## 另请参阅 {#see-also}

- [实战方案 / Webhook 接收器](../recipes/webhook-receiver.md) — 与小型 Express 服务最直接对应的示例
- [概念 / 心智模型](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — 面向从 `prom-client` 迁移的服务的计数器、仪表和直方图
