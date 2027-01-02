---
sidebar_position: 3
id: "zh-tw/titan/migrations/from-express"
slug: "/zh-tw/docs/titan/migrations/from-express"
title: "從 Express 遷移"
description: "將純 Node 的 Express 服務遷移至 Titan。"
locale: "zh-tw"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "e006399364e119ff"
---

# 從 Express {#from-express}

Express 服務往往有著相似的輪廓：一個 app 物件、一堆中介軟體、一兩個路由檔案、透過 `process.env` 進行的臨時性程序層級設定，以及用 `console.log` 來做可觀測性。這些做法都沒有錯——Titan 只是將手動組裝換成了一個帶有明確慣例（opinionated）的容器。

本頁的目的不是向你說教為什麼框架比較好，而是為你展示你在 Express 中所寫的程式碼，與其在 Titan 中對應寫法之間的**最小具體對照**，讓你能自行判斷這樣的取捨是否值得。

## 快速一覽 {#at-a-glance}

| Express                              | Titan                                                |
| ------------------------------------ | ---------------------------------------------------- |
| `express()` 應用程式                  | `Application.create({ modules: [...] })`             |
| `app.use(mw)` 中介軟體                | 透過 HTTP `MiddlewarePipeline` 使用 Netron RPC 中介軟體 |
| `app.get('/path', handler)`          | 加上 `@Public()` 的 `@Service` 方法                   |
| `req.body` / `req.query` / `req.params` | 一般方法引數                                       |
| `req.headers`                        | RPC `ExecutionContext`（驗證、追蹤）                  |
| `process.env`                        | `ConfigModule.forRoot({ schema, sources })`          |
| `console.log` / `winston` / `pino`   | 內建 `LoggerService`（底層使用 pino）                 |
| `helmet` / `cors` / `compression`    | 傳輸層選項或個別方法的中介軟體                          |
| `joi` / `ajv` / `class-validator`    | Zod 結構描述 + 類別層級 `@Contract(...)`（自動 RPC 輸入驗證）或搭配 `ValidationMiddleware` 的 `@Validate` |
| `error-handler` 中介軟體              | `TitanError` 子類別（自動序列化）                     |
| `node-cron`                          | `titan-scheduler` `@Cron(...)` 裝飾器                |
| `prom-client`                        | `titan-metrics` 計數器 / 量表 / 直方圖                |
| `winston-loki` / 檔案輪替             | Logger 傳輸器（宣告式設定）                            |
| `bull` / `bullmq` 佇列                | `titan-notifications`（rotif）或 `titan-scheduler`   |
| 手動建立 `redis` 連線                 | `titan-redis`（叢集、sentinel、具名執行個體）          |
| 手動處理優雅關閉（graceful shutdown）  | 內建生命週期（提供者上的 `OnDestroy`、`@Module` / `app.onStop` 上的 `onStop`） |

## 並排具體範例 {#a-side-by-side-concrete-example}

假設你有一個用來建立使用者的小型 REST 端點。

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

你不再需要自己編寫的部分：

- **Body 解析。** 傳輸層會直接將型別化的引數交給你。
- **每個處理常式的 try/catch。** 拋出帶有型別的錯誤，框架會自動在傳輸層將其序列化。
- **狀態碼對應。** `Errors.notFound(...)` / `Errors.validation(...)` 本身就帶有對應的 HTTP 狀態碼。
- **監聽 / 連接埠管理。** 直接在 Netron 傳輸層以宣告式方式設定。

## 對應中介軟體 {#mapping-middleware}

### 身分驗證 {#authentication}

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

### CORS / Helmet / 壓縮 {#cors--helmet--compression}

這些屬於 HTTP **傳輸層**，而非服務本身。請直接在 Netron HTTP 傳輸層上設定：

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

### 記錄請求 {#logging-requests}

Express：

```typescript
app.use(morgan('combined'));
```

Titan：啟用內建記錄器，然後在 HTTP 伺服器的 `MiddlewarePipeline` 上註冊請求記錄中介軟體函式：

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

→ 請參閱 [Netron / 中介軟體](../netron/middleware.md) 以取得完整的中介軟體合約。

## 設定管理 {#configuration}

以經過驗證的結構描述取代臨時性的 `process.env` 讀取。你將獲得型別安全與單一事實來源（single source of truth）。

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

## 日誌記錄 {#logging}

捨棄 `console.log` 與 `winston`：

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

## 優雅關閉 {#graceful-shutdown}

Express 需要手動編寫 `SIGTERM` / `SIGINT` 處理常式與 `server.close()` 的協調邏輯。Titan 則會自動處理這些工作：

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

`Application` 會自動註冊訊號處理常式、執行 `app.onStop()` 勾點、透過 `onDestroy()` 釋放提供者資源、依相依性的反向順序執行模組的 `onStop` 勾點，最後乾淨地結束程序。

→ [Application / 關閉流程](../application/shutdown.md)

## 背景工作（cron、佇列） {#background-work-cron-queues}

| Express 設定                             | Titan 對應寫法                             |
| ---------------------------------------- | ------------------------------------------ |
| `node-cron` + 手動處理常式                | `titan-scheduler` `@Cron('0 * * * *')`     |
| `bullmq` 佇列 + 背景工作程序              | `titan-notifications` rotif 骨幹           |
| 手動 setInterval                          | `@Interval(60_000)`                        |
| `setTimeout` + 狀態追蹤                  | `@Timeout(5_000)`                          |

→ [`SchedulerModule`](../modules/scheduler.mdx)
與 [`NotificationsModule`](../modules/notifications.mdx)。

## 建議的遷移順序 {#migration-order--recommended}

1. **啟動引導（Bootstrap）。** 將你的 `express()` 應用程式包裝在與之並存執行的 Application 外殼中，再逐步將端點移轉過去。
2. **設定 + 日誌記錄器。** 取代 `process.env` 的讀取與 `console.log` 呼叫。成效會立即可見（型別安全 + 結構化日誌）。
3. **單一端點。** 挑選一個低風險的端點，將其轉換為帶有 `@Public()` 的 `@Service`。若有需要，可在前方加上一層薄薄的 Express 代理：
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **跨領域關注點（Cross-cutting concerns）。** 一次替換一個中介軟體（身分驗證、速率限制、指標收集）為 Titan 模組。
5. **背景工作。** 將 cron 與佇列遷移至排程器（scheduler）與通知（notifications）模組。
6. **切斷舊有相依。** 當所有端點都轉換完成後，移除 Express 代理並直接使用 Netron HTTP 傳輸層。

## 你將獲得的好處 {#what-you-gain}

- **驗證、錯誤處理、日誌與指標皆為一等公民**——而非事後外掛。
- **傳輸層彈性。** 同一份服務無需重寫處理常式，即可透過 HTTP、WS、TCP 或 Unix 運作。
- **真正的相依性注入（DI）。** 更容易撰寫測試；更清晰的關注點分離；支援多租戶情境的情境覆寫（contextual overrides）。
- **維運能力。** 內建優雅關閉、健康檢查探針、指標端點與可追蹤 ID。

## 你需要取捨的部分 {#what-you-give-up}

- **「一個檔案、一個應用程式」的輕便感。** Titan 應用程式具有明確的架構。如果你的 Express 服務少於 200 行，開發體驗上的收益會相對有限。
- **對請求/回應週期的直接控制。** 你很少會需要這麼做，但如果真的需要（例如逐位元組串流傳輸 multipart 上傳），就必須使用傳輸層的逃生通道（escapes）。
- **大量使用裝飾器的程式碼風格。** 如果你的團隊不喜歡裝飾器，Titan 用起來會覺得較為繁重。

## 延伸閱讀 {#see-also}

- [實戰配方 / Webhook 接收器](../recipes/webhook-receiver.md) — 最接近小型 Express 服務的直接對照範例
- [核心概念 / 心智模型](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — 適合從 `prom-client` 遷移的服務使用的計數器、量表與直方圖
