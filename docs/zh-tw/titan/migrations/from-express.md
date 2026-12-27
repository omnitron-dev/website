---
sidebar_position: 3
id: "zh-tw/titan/migrations/from-express"
slug: "/zh-tw/docs/titan/migrations/from-express"
title: "從 Express 遷移"
description: "將純 Node.js 的 Express 服務遷移至 Titan。"
locale: "zh-tw"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "27575dbdc2c1ee69"
---

# 從 Express 遷移 {#from-express}

Express 服務通常具有相似的典型架構：一個應用程式物件、堆疊在一起的中介軟體、一兩個路由檔案、透過 `process.env` 進行的臨時程序層級設定，以及使用 `console.log` 來實現可觀測性。這些做法都沒有錯——Titan 只是將這些手動接線的繁瑣工作，替換為一個具備明確設計規範的容器。

本頁的目的不是向你說教為什麼框架比較好；而是要向你展示你在 Express 中撰寫的程式碼與其在 Titan 中對應寫法之間的**最小具體對照**，讓你可以自行判斷這樣的取捨是否值得。

## 一覽對照 {#at-a-glance}

| Express | Titan |
| --- | --- |
| `express()` 應用程式 | `Application.create({ modules: [...] })` |
| `app.use(mw)` 中介軟體 | 透過 HTTP `MiddlewarePipeline` 運作的 Netron RPC 中介軟體 |
| `app.get('/path', handler)` | 帶有 `@Public()` 的 `@Service` 方法 |
| `req.body` / `req.query` / `req.params` | 一般方法引數 |
| `req.headers` | RPC `ExecutionContext`（驗證、追蹤） |
| `process.env` | `ConfigModule.forRoot({ schema, sources })` |
| `console.log` / `winston` / `pino` | 內建 `LoggerService`（底層使用 pino） |
| `helmet` / `cors` / `compression` | 傳輸層選項或逐一方法設定的中介軟體 |
| `joi` / `ajv` / `class-validator` | Zod schema 搭配 `@Validate({ input: schema })` |
| `error-handler` 中介軟體 | `TitanError` 子類別（自動序列化） |
| `node-cron` | `titan-scheduler` `@Cron(...)` 裝飾器 |
| `prom-client` | `titan-metrics` 計數器 / 量表 / 直方圖 |
| `winston-loki` / 檔案輪替 | 日誌傳輸器（宣告式設定） |
| `bull` / `bullmq` 佇列 | `titan-notifications`（rotif）或 `titan-scheduler` |
| 手動建立 `redis` 連線 | `titan-redis`（叢集、Sentinel、具名實例） |
| 手動撰寫優雅關機處理函式 | 內建生命週期（`OnStop` / `OnDestroy`） |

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

你不再需要自己手寫的項目包括：

- **請求主體解析（Body parsing）。** 傳輸層會直接將具備型別的引數交給你。
- **逐一處理函式的 try/catch。** 直接拋出具備型別的錯誤；框架會負責透過網路將其序列化。
- **狀態碼對應。** `Errors.notFound(...)` / `Errors.validation(...)` 自帶對應的 HTTP 等效狀態碼。
- **監聽與連接埠管理。** 直接在 Netron 傳輸層上以宣告式方式進行設定。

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

這些屬於 HTTP **傳輸層（transport）**的職責，而非服務本身。請直接在 Netron HTTP 傳輸層上設定：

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

Titan：啟用內建記錄器，接著在 HTTP 伺服器的 `MiddlewarePipeline` 上註冊請求日誌記錄中介軟體函式：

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

→ 完整的中介軟體合約請參閱 [Netron / 中介軟體](../netron/middleware.md)。

## 設定 {#configuration}

以經過驗證的 schema 取代臨時的 `process.env` 讀取方式。這樣做能同時獲得型別安全與單一事實來源（single source of truth）。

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

## 日誌記錄 {#logging}

捨棄 `console.log` 與 `winston`：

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

## 優雅關機 {#graceful-shutdown}

Express 需要手動撰寫 `SIGTERM` / `SIGINT` 訊號處理函式並協調 `server.close()`。Titan 會自動處理這一切：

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

`Application` 會註冊訊號處理函式，依照依賴關係的反向順序觸發 `OnStop` → `OnDestroy`，並乾淨地結束程序。

→ [Application / 關機機制](../application/shutdown.md)

## 背景作業（排程、佇列） {#background-work-cron-queues}

| Express 設定 | Titan 對應方案 |
| --- | --- |
| `node-cron` 搭配手動處理函式 | `titan-scheduler` `@Cron('0 * * * *')` |
| `bullmq` 佇列與背景執行程序（worker process） | `titan-notifications` rotif 骨幹 |
| 手動呼叫 setInterval | `@Interval(60_000)` |
| `setTimeout` 搭配狀態追蹤 | `@Timeout(5_000)` |

→ [`SchedulerModule`](../modules/scheduler.mdx)
與 [`NotificationsModule`](../modules/notifications.mdx)。

## 建議遷移順序 {#migration-order--recommended}

1. **啟動引導（Bootstrap）。** 將你原本的 `express()` 應用程式包裝在一個同時運作的 Application 外殼中，再逐步將端點遷移過去。
2. **設定 + 日誌記錄器。** 替換 `process.env` 的讀取與 `console.log` 呼叫。這能立即帶來好處（型別安全與結構化日誌）。
3. **單一端點。** 挑選一個低風險的端點，將其轉換為帶有 `@Public()` 的 `@Service`。如有需要，可先在前方加上一層薄型 Express 代理（proxy）：
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **橫切關注點（Cross-cutting concerns）。** 一次替換一個中介軟體（如身分驗證、速率限制、指標收集），改用 Titan 模組實現。
5. **背景作業。** 將排程任務（cron）與佇列遷移至排程器（scheduler）或通知（notifications）模組。
6. **徹底切換。** 當所有端點都完成轉換後，移除 Express 代理，直接使用 Netron HTTP 傳輸層。

## 獲得的優勢 {#what-you-gain}

- **將驗證、錯誤處理、日誌與指標作為一等公民**——而非事後外掛上去的機制。
- **傳輸層彈性。** 相同的服務無須重寫處理函式，即可透過 HTTP、WS、TCP、Unix Socket 運作。
- **真正的依賴注入（DI）。** 測試更容易；關注點分離更清晰；並支援多租戶情境下的上下文覆寫（contextual overrides）。
- **維運能力。** 內建優雅關機、健康檢查探針（health probes）、指標端點與可追蹤的 ID。

## 捨棄的項目 {#what-you-give-up}

- **「單一檔案、單一應用程式」的輕便感。** Titan 應用程式具有明確的結構。如果你的 Express 服務少於 200 行程式碼，遷移帶來的開發體驗提升會相對有限。
- **對請求／回應生命週期的直接控制權。** 你很少會需要它，但如果真的遇上特殊需求（例如：逐位元組串流傳輸 multipart 上傳），則需採用傳輸層提供的逃生口（escape hatches）。
- **大量使用裝飾器的程式碼風格。** 如果你的團隊對裝飾器（decorator）較為排斥，Titan 用起來可能會顯得較為繁重。

## 延伸閱讀 {#see-also}

- [實戰範例 / Webhook 接收器](../recipes/webhook-receiver.md) — 與小型 Express 服務最接近的直接對照範例
- [核心概念 / 心智模型](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — 為從 `prom-client` 遷移的服務提供的計數器、量表與直方圖
