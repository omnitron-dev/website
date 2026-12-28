---
sidebar_position: 4
id: "zh-tw/titan/logging/child-loggers"
slug: "/zh-tw/docs/titan/logging/child-loggers"
title: "子記錄器"
description: "將上下文繫結至記錄器執行個體 — 服務、請求、追蹤。"
locale: "zh-tw"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "067bdcc641444399"
---

# 子記錄器 {#child-loggers}

子記錄器（child logger）是繫結了額外上下文的記錄器。透過該子記錄器寫入的每一行日誌都會自動帶入這些已繫結的欄位。

這是新增個別呼叫或個別請求欄位的正確做法，無須在每個呼叫端重複傳入。

## 建立子記錄器 {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

子記錄器會永久保留所繫結的欄位。將它往下傳遞給輔助函式、其他服務或佇列處理函式——透過它輸出的每一行日誌都會包含相同的上下文。

## 依服務繫結 {#per-service-binding-automatic}

透過 `LOGGER_TOKEN` 注入 `ILogger`（而非 `LoggerService`，它是公開 `create`、`child`、`setLevel` 與 `logger` 的 `ILoggerModule` 工廠），並在建構函式中一次性繫結服務子記錄器——系統不會自動依類別名稱進行繫結：

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';

@Service('users@1.0.0')
class UsersService {
  private readonly log: ILogger;

  constructor(@Inject(LOGGER_TOKEN) logger: ILogger) {
    this.log = logger.child({ service: 'UsersService' });
  }
  // this.log.info('hello') → {"service":"UsersService","msg":"hello"}
}
```

## 透過呼叫與追蹤上下文進行依呼叫繫結 {#per-call-binding-via-context}

在任何 Netron `@Public()` 處理函式內部，從 `getCurrentInvocationContext()`（`@omnitron-dev/titan/netron`）讀取作用中的呼叫上下文，並從 `currentTrace()`（`@omnitron-dev/titan/tracing`）讀取作用中的 span，以建立個別請求的子記錄器：

| 欄位 | 來源 |
| --- | --- |
| `serviceName` | `invocation?.serviceName` |
| `methodName` | `invocation?.methodName` |
| `requestId` | `invocation?.requestId` |
| `peerId` | `invocation?.peerId` |
| `userId` | `invocation?.auth?.userId` |
| `traceId` | `currentTrace()?.traceId` |
| `spanId` | `currentTrace()?.spanId` |

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';
import { currentTrace } from '@omnitron-dev/titan/tracing';

@Service('users@1.0.0')
class UsersService {
  private readonly log: ILogger;

  constructor(@Inject(LOGGER_TOKEN) logger: ILogger) {
    this.log = logger.child({ service: 'UsersService' });
  }

  private requestLogger(): ILogger {
    const inv = getCurrentInvocationContext();
    const trace = currentTrace();
    return this.log.child({
      requestId: inv?.requestId,
      userId: inv?.auth?.userId,
      traceId: trace?.traceId,
      spanId: trace?.spanId,
    });
  }

  @Public()
  async findById(id: string) {
    const log = this.requestLogger();
    log.debug({ id }, 'looking up user');
    return { id };
  }
}
```

## 跨越非同步邊界 {#across-async-boundaries}

子記錄器透過*傳遞參考*來跨越背景非同步邊界。若您在請求生命週期之外啟動背景任務，請擷取已繫結的子記錄器並將其傳入：

```typescript
const log = this.requestLogger();
void this.warmCache(id, log);
```

對於單一請求內看似同步的呼叫鏈，`currentTrace()` 與 `getCurrentInvocationContext()` 會透過 `AsyncLocalStorage` 自動傳播。

## 切勿使用未繫結的根記錄器記錄日誌 {#dont-pass-the-parent-logger}

常見的錯誤是直接在根 `ILogger` 上記錄日誌而未繫結服務或請求欄位——產生的日誌項目缺少 `service`、`requestId` 或 `userId`，導致事件排查變慢。請在建構函式中繫結服務子記錄器，並在進入點透過 `getCurrentInvocationContext()` 與 `currentTrace()` 衍生出請求子記錄器。

## 效能 {#performance}

建立子記錄器的成本很低（它是父記錄器已繫結欄位的淺層複製）。透過子記錄器記錄日誌的成本與透過父記錄器相同。

在緊密迴圈中的常見模式：

```typescript
// Bind once outside the loop.
const itemLogger = log.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

子記錄器只建立一次；每次記錄日誌皆為正常成本。

## 反模式 {#anti-patterns}

- **在每次呼叫時重複建立相同的靜態子記錄器。** 請在建構函式中一次性繫結 `this.log = logger.child({ service: 'X' })`，而非於每次方法呼叫時重建。
- **在繫結後變動已繫結的欄位。** 子記錄器的欄位在建立時即已凍結。若要變更上下文，請建立新的子記錄器。
- **透過 `console.log` 記錄日誌。** 這會繞過框架——沒有上下文、沒有層級，也沒有傳輸路由。請一律使用注入的記錄器。

→ 返回 [日誌記錄概觀](./overview.md)。
