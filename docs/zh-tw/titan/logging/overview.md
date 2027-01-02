---
sidebar_position: 1
id: "zh-tw/titan/logging/overview"
slug: "/zh-tw/docs/titan/logging/overview"
title: "日誌記錄"
description: "基於 pino 的結構化日誌記錄，支援子日誌記錄器、傳輸目標與處理器。"
locale: "zh-tw"
canonicalId: "titan/logging/overview"
canonicalSha256: "2f59ffee5f8c6920"
---

# 日誌記錄 {#logging}

`LoggerModule` 是每個 Titan 應用程式都會自動載入的核心服務之一（與 `ConfigModule` 以及 `NETRON_TOKEN` `Netron` 單例並列）。若您需要自行提供實作，請使用 `disableCoreModules: true` 來停用它。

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

## `ILogger` 介面 {#the-ilogger-interface}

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

> **六種層級。** `ILogger` 公開了完整的 Pino 層級集合 —
> `trace`、`debug`、`info`、`warn`、`error`、`fatal`。`LogLevel` 為
> `'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'`。

> **物件優先的簽章。** 遵循 Pino v9 的設計，請**先**傳入結構化資料，
> 再傳入訊息：`logger.info({ userId }, 'login')`。
> 僅傳入字串的呼叫方式同樣適用：`logger.info('login')`。

## 最簡用法 {#the-minimal-usage}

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

輸出（JSON，採用 pino 格式）：

```json
{"level":"info","time":"2026-05-15T20:00:00.000Z","service":"users","msg":"findById","id":"u_42"}
```

## 為何需要結構化日誌記錄器 {#why-a-structured-logger}

主要有三個原因：

1. **可搜尋性。** 每一行日誌都是一個具有具名欄位的 JSON 物件。
   `level=error service=users method=findById userId=u_42`
   是可以被查詢的；自由格式的純文字字串則無法做到。
2. **上下文傳播。** 子日誌記錄器會繼承其父記錄器的上下文。
   請求作用域的日誌記錄器會自動為每筆日誌標記追蹤 ID、使用者 ID 與呼叫 ID。
3. **效能。** Pino 採用非同步運作，並避免在熱路徑（hot path）中進行 JSON 序列化。

## 設定層級 {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

透過子日誌記錄器覆寫個別上下文的層級 — `ILogger.child(bindings)`
接收單一 bindings 物件，接著在回傳的子日誌記錄器上呼叫 `child.setLevel('debug')`。

## 輸出格式（JSON，或在開發環境中進行美化輸出） {#output-format-json-or-pretty-in-dev}

預設情況下，日誌記錄器會寫入**結構化 JSON**，每行一筆記錄 —
這正是日誌收集器（Loki、ELK、Datadog）所預期的格式。請在正式環境中維持此設定。

若要在本地端獲得更適合人類閱讀的輸出，請在
`LoggerModule.forRoot(...)` 中設定 `prettyPrint: true`（或使用 `ConfigService` 的
`logger.prettyPrint` / `logger.pretty` 鍵值）。接著日誌記錄器會使用
[`pino-pretty`](https://github.com/pinojs/pino-pretty)（已宣告的相依套件）
作為其 stdout 輸出目標，產生帶有色彩且易於閱讀的行內容。pino-pretty 會直接寫入 fd 1：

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

`LoggerService` **僅在 stdout 為 TTY（`process.stdout.isTTY === true`）**，
且 `prettyPrint === true`、`pretty === true` 或 `environment === 'development'`
（且這兩個旗標皆未設為 `false`）時，才會選擇美化輸出（`prettyDecision()`）。
當 stdout **並非** TTY 時（例如管線、背景常駐程式或沒有 TTY 的 Docker 容器），
`LoggerService` 一律會拒絕美化輸出並維持結構化 JSON（若明確要求了美化輸出，
則會記錄一次性的提示訊息）。美化輸出的時間戳記採用 UTC（`translateTime: 'UTC:yyyy-mm-dd HH:MM:ss.l'`）。
請在正式環境中關閉美化輸出，以便日誌收集器解析每一行內容。

若您偏好的話，仍可在外部透過管線將 JSON 輸出導向 `pino-pretty`
（`node dist/main.js | npx pino-pretty`），因為日誌記錄器輸出的 JSON 與 `pino-pretty` 完全相容。

## 裝飾器 {#decorators}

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

`@Logger(name?)` 會在首次存取屬性時，透過容器的反向參考**延遲（lazily）**解析
`LOGGER_SERVICE_TOKEN`，並繫結 `name || this.constructor.name`。
如果在容器附加到執行個體**之前**就於建構函式內讀取該屬性，它會回傳一個未快取的空日誌記錄器
（建構完成後的後續讀取則會解析並快取真正的子日誌記錄器）。

## 與追蹤整合 {#integration-with-tracing}

如果有作用中的追蹤上下文，相同非同步作用域內的每一行日誌都能攜帶 `traceId` 與 `spanId`。
可透過讀取 `currentTrace()` 的 `ILogProcessor` 來串接此功能：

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

在您的日誌彙總工具中，透過 `traceId` 關聯跨服務的日誌。

## 輔助函式 {#helpers}

- `createNullLogger()` — 回傳一個會捨棄所有內容的 `ILogger`。在測試中相當實用。
- `isLogger(value)` — 型別防護（type guard）。

## 權杖 {#tokens}

| 權杖                           | 用途                                 |
| ------------------------------ | ------------------------------------ |
| `LOGGER_TOKEN`                 | 預設的 `ILogger`                     |
| `LOGGER_SERVICE_TOKEN`         | `LoggerService` 包裝器               |
| `LOGGER_OPTIONS_TOKEN`         | 解析後的選項組合                     |
| `LOGGER_TRANSPORTS_TOKEN`      | 已註冊的傳輸目標                     |
| `LOGGER_PROCESSORS_TOKEN`      | 已註冊的處理器                       |

## 延伸閱讀 {#read-on}

- [傳輸目標](./transports.md) — 可插拔的輸出目的地。
- [處理器](./processors.md) — 轉換／過濾管線。
- [子日誌記錄器](./child-loggers.md) — 繫結的上下文。
