---
sidebar_position: 1
id: "zh-tw/titan/logging/overview"
slug: "/zh-tw/docs/titan/logging/overview"
title: "日誌記錄"
description: "基於 pino 的結構化日誌記錄，支援子日誌器、傳輸器與處理器。"
locale: "zh-tw"
canonicalId: "titan/logging/overview"
canonicalSha256: "5fa5c172ad32410a"
---

# 日誌記錄 {#logging}

`LoggerModule` 是每個 Titan 應用程式預設自動載入的兩個核心模組之一（另一個為 `ConfigModule`）。若您需要自行提供日誌模組，可透過 `disableCoreModules: true` 停用此行為。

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

> **六個日誌層級。** `ILogger` 完整公開 Pino 的所有層級 —
> `trace`、`debug`、`info`、`warn`、`error`、`fatal`。`LogLevel` 的型別為
> `'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'`。

> **物件優先的函式簽章。** 遵循 Pino v9 的設計，請**先**傳入結構化資料，
> 再傳入訊息：`logger.info({ userId }, 'login')`。
> 僅傳入純字串的呼叫方式同樣適用：`logger.info('login')`。

## 最小化使用方式 {#the-minimal-usage}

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

輸出結果（經過 pino 格式化的 JSON）：

```json
{"level":"info","time":"2026-05-15T20:00:00.000Z","service":"users","msg":"findById","id":"u_42"}
```

## 為何需要結構化日誌器 {#why-a-structured-logger}

原因有三：

1. **可搜尋性。** 每一行日誌都是帶有具名欄位的 JSON 物件。
   `level=error service=users method=findById userId=u_42`
   可供查詢；自由格式的純文字字串則無法做到。
2. **上下文傳遞。** 子日誌器會繼承其父日誌器的上下文。
   請求作用域的日誌器會自動為每筆日誌標記
   追蹤 ID（trace ID）、使用者 ID（user ID）與呼叫 ID（call ID）。
3. **效能。** Pino 採用非同步運作，並避免在熱路徑（hot path）上進行 JSON 序列化。

## 設定日誌層級 {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

透過子日誌器可覆寫個別上下文的日誌層級（`child` 接受包含 pino `level` 屬性的選項物件）。

## 輸出格式（JSON，或於開發環境中使用美化格式） {#output-format-json-or-pretty-in-dev}

預設情況下，日誌器會以每行一筆記錄的方式寫入**結構化 JSON** —
這正是日誌收集器（Loki、ELK、Datadog）所預期的格式。正式環境請維持此設定。

若希望本機輸出更易於人工閱讀，請設定 `prettyPrint`（或別名 `pretty`，
或是 ConfigService 鍵值 `logger.prettyPrint`）。設定後，日誌器會使用
已宣告的相依套件 [`pino-pretty`](https://github.com/pinojs/pino-pretty)
作為其 stdout 輸出目標，產生帶有色彩且易讀的日誌行。pino-pretty 會直接寫入 fd 1：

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

當 `prettyPrint === true`、`pretty` 別名為 true，或環境為 `development` 且兩者皆未明確設為 `false` 時，
`LoggerService` 會選擇美化輸出；否則維持結構化 JSON 輸出（見
`packages/titan/src/modules/logger/logger.service.ts` 中 `LoggerService.initialize` 的 `prettyPrint` 分支）。
在正式環境中請保持關閉（使用 JSON），讓日誌收集器能順利解析每一行日誌。

若您偏好在外部處理，仍可將 JSON 輸出透過管線導向 `pino-pretty`（`node dist/main.js | npx pino-pretty`），
因為此日誌器輸出的 JSON 完全相容於 `pino-pretty`。

## 裝飾器 {#decorators}

```typescript
import { Logger, Log, Monitor } from '@omnitron-dev/titan/module/logger';

@Service({ name: 'users' })
class UsersService {
  @Logger() private readonly logger!: ILogger;          // property injection

  @Public()
  @Log()                                                 // auto-log entry/exit
  async findById(id: string) { /* … */ }

  @Public()
  @Monitor()                                             // track performance
  async heavyMethod(input: Input) { /* … */ }
}
```

## 與追蹤系統整合 {#integration-with-tracing}

當處於作用中的追蹤上下文（trace context）時，同一非同步作用域內的每行日誌都能自動帶上 `traceId` 與 `spanId`。
您可以透過讀取 `currentTrace()` 的 `ILogProcessor` 來串接此功能：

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

在您的日誌彙整系統中，即可依據 `traceId` 關聯跨服務的日誌記錄。

## 輔助函式 {#helpers}

- `createNullLogger()` — 回傳一個會捨棄所有輸出的 `ILogger`，在測試時十分實用。
- `isLogger(value)` — 型別防護（type guard）。

## 注入權杖 {#tokens}

| 權杖 | 用途 |
| --- | --- |
| `LOGGER_TOKEN` | 預設的 `ILogger` |
| `LOGGER_SERVICE_TOKEN` | `LoggerService` 包裝器 |
| `LOGGER_OPTIONS_TOKEN` | 解析後的選項組 |
| `LOGGER_TRANSPORTS_TOKEN` | 已註冊的傳輸器 |
| `LOGGER_PROCESSORS_TOKEN` | 已註冊的處理器 |

## 延伸閱讀 {#read-on}

- [傳輸器](./transports.md) — 可插拔的輸出目標。
- [處理器](./processors.md) — 轉換／過濾管線。
- [子日誌器](./child-loggers.md) — 綁定上下文。
