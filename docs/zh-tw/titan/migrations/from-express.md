---
sidebar_position: 3
id: "zh-tw/titan/migrations/from-express"
slug: "/zh-tw/docs/titan/migrations/from-express"
title: "從 Express 遷移"
description: "將純 Node.js Express 服務遷移至 Titan。"
locale: "zh-tw"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "b773cbb24145eefe"
---

# 從 Express 遷移 {#from-express}

Express 服務通常具有相似且好辨識的結構：一個 app 物件、一層層中介軟體、一兩個路由檔案、透過 `process.env` 進行的臨時性程序層級設定，以及用於可觀測性的 `console.log`。這些做法都沒有錯——Titan 只是將手動接線換成具備明確設計慣例的容器。

本頁的重點不是向你說教為什麼框架比較好；而是向你展示你在 Express 中撰寫的程式碼，與 Titan 中對應寫法之間的**最小具體對照**，讓你可以自行判斷這樣的取捨是否值得。

## 總覽 {#at-a-glance}

| Express                              | Titan                                                |
| ------------------------------------ | ---------------------------------------------------- |
| `express()` 應用程式                  | `Application.create({ modules: [...] })`             |
| `app.use(mw)` 中介軟體                | 透過 HTTP `MiddlewarePipeline` 運作的 Netron RPC 中介軟體 |
| `app.get('/path', handler)`          | 加上 `@Public()` 的 `@Service` 方法                   |
| `req.body` / `req.query` / `req.params` | 一般方法參數                                         |
| `req.headers`                        | RPC `ExecutionContext`（驗證、追蹤）                  |
| `process.env`                        | `ConfigModule.forRoot({ schema, sources })`          |
| `console.log` / `winston` / `pino`   | 內建 `LoggerService`（底層為 pino）                   |
| `helmet` / `cors` / `compression`    | 傳輸層選項或個別方法的中介軟體                        |
| `joi` / `ajv` / `class-validator`    | Zod schema + 類別層級 `@Contract(...)`（自動 RPC 輸入驗證）或搭配 `ValidationMiddleware` 的 `@Validate` |
| `error-handler` 中介軟體              | `TitanError` 子類別（自動序列化）                     |
| `node-cron`                          | `titan-scheduler` `@Cron(...)` 裝飾器                |
| `prom-client`                        | `titan-metrics` 計數器 / 量表 / 直方圖                |
| `winston-loki` / 檔案輪替             | Logger 傳輸目標（以宣告式設定）                       |
| `bull` / `bullmq` 佇列                | `titan-notifications`（rotif）或 `titan-scheduler`   |
| 手動 `redis` 連線                     | `titan-redis`（叢集、sentinel、具名實例）             |
| 手動優雅關閉處理函式                  | 內建生命週期（提供者上的 `OnDestroy`、`@Module` 上的 `onStop` / `app.onStop`） |

## 並排具體範例 {#a-side-by-side-concrete-example}

假設你有一個建立使用者的小型 REST 端點。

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

你不再需要自己撰寫的程式碼：

- **主體解析。** 傳輸層會直接提供具型別的參數給你。
- **每個處理函式的 try/catch。** 直接拋出具型別的錯誤；框架會在傳輸過程中自動將其序列化。
- **狀態碼對應。** `Errors.notFound(...)` / `Errors.validation(...)` 本身就帶有對應的 HTTP 狀態碼。
- **監聽 / 連接埠管理。** 直接在 Netron 傳輸層上以宣告式設定。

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

### 記錄請求日誌 {#logging-requests}

Express：

```typescript
app.use(morgan('combined'));
```

Titan：啟用內建的記錄器，然後在 HTTP 伺服器的 `MiddlewarePipeline` 上註冊一個記錄請求日誌的中介軟體函式：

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

→ 完整的中介軟體契約請參閱 [Netron / 中介軟體](../netron/middleware.md)。

## 設定管理 {#configuration}

用經過驗證的 schema 取代臨時的 `process.env` 讀取。你可以獲得型別安全與單一事實來源。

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

捨棄 `console.log` 和 `winston`：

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

Express 需要手動編寫 `SIGTERM` / `SIGINT` 處理函式與 `server.close()` 編排。Titan 會自動處理這一切：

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

`Application` 會註冊訊號處理函式、執行 `app.onStop()` 與模組的 `onStop` 掛鉤、透過 `onDestroy()` 釋放提供者資源，並乾淨地結束程序。

→ [Application / 關閉](../application/shutdown.md)

## 背景工作（排程、佇列） {#background-work-cron-queues}

| Express 設定                             | Titan 對應寫法                              |
| ---------------------------------------- | ------------------------------------------ |
| `node-cron` + 手動處理函式                | `titan-scheduler` `@Cron('0 * * * *')`     |
| `bullmq` 佇列 + 背景工作程序              | `titan-notifications` rotif 骨幹           |
| 手動 setInterval                          | `@Interval(60_000)`                        |
| `setTimeout` + 狀態追蹤紀錄               | `@Timeout(5_000)`                          |

→ [`SchedulerModule`](../modules/scheduler.mdx)
與 [`NotificationsModule`](../modules/notifications.mdx)。

## 建議的遷移順序 {#migration-order--recommended}

1. **啟動外殼。** 將你的 `express()` 應用程式包裝在與其並行的 Application 外殼中——逐步將端點移轉過去。
2. **設定 + 日誌記錄器。** 取代 `process.env` 讀取與 `console.log` 呼叫。好處立即可見（型別安全 + 結構化日誌）。
3. **單一端點。** 挑選一個低風險的端點，將它轉換為加上 `@Public()` 的 `@Service`。如有需要，可在前端加上一層薄薄的 Express 代理：
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **橫切關注點。** 一次一個，將中介軟體（身分驗證、速率限制、指標）替換為 Titan 模組。
5. **背景工作。** 將排程 / 佇列遷移至 scheduler / notifications 模組。
6. **完全切換。** 一旦所有端點都轉換完成，即可移除 Express 代理，直接使用 Netron HTTP 傳輸層。

## 你獲得的好處 {#what-you-gain}

- **驗證、錯誤、日誌與指標皆為一等公民**——不再是事後拼湊上去的。
- **傳輸層彈性。** 相同的服務無需重寫處理函式，即可透過 HTTP、WS、TCP、Unix 運作。
- **真正的 DI。** 更容易測試；更清晰的關注點分離；在多租戶情境下可進行情境覆寫。
- **可維運性。** 內建優雅關閉、健康檢查探針、指標端點與可追蹤 ID。

## 你放棄的東西 {#what-you-give-up}

- **「單一檔案、單一應用」的感覺。** Titan 應用程式具有明確的結構。如果你的 Express 服務不到 200 行程式碼，開發體驗上的提升會相當有限。
- **對請求/回應生命週期的直接控制。** 你很少會需要它，但如果你確實需要（例如逐位元組串流傳輸 multipart 上傳），就必須使用傳輸層的逃生通道。
- **大量使用裝飾器的程式碼風格。** 如果你的團隊不喜歡裝飾器，Titan 會讓人感覺比較繁重。

## 延伸閱讀 {#see-also}

- [實戰指南 / Webhook 接收器](../recipes/webhook-receiver.md) —
  最接近小型 Express 服務的直接對照範例
- [核心概念 / 心智模型](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — 供從 `prom-client` 遷移的服務使用的計數器、量表與直方圖
