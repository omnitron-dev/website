---
sidebar_position: 4
id: "zh-tw/titan/logging/child-loggers"
slug: "/zh-tw/docs/titan/logging/child-loggers"
title: "子記錄器"
description: "將上下文繫結至記錄器實例——服務、請求與追蹤。"
locale: "zh-tw"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "eeb70c0f00aab10e"
---

# 子記錄器 {#child-loggers}

子記錄器是繫結了額外上下文的記錄器。透過該子記錄器寫入的每一行日誌都會自動帶入這些已繫結的欄位。

這是新增每次呼叫或每次請求欄位的正確方式，無須在每個呼叫端重複傳遞。

## 建立子記錄器 {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

子記錄器會永久保留已繫結的欄位。將它往下傳遞給輔助函式、其他服務或佇列處理常式時，透過它寫出的每一行日誌都會帶有相同的上下文。

## 依服務繫結（自動） {#per-service-binding-automatic}

每個注入至 `@Service` 類別的 `LoggerService` 都會自動成為繫結至 `service: <ClassName>` 的子記錄器：

```typescript
@Service('users@1.0.0')
class UsersService {
  constructor(private readonly logger: LoggerService) {}
  // logger.info('hello') → {"service":"UsersService","msg":"hello"}
}
```

您不需要手動設定，框架會自動完成連接。

## 透過上下文進行每次呼叫繫結 {#per-call-binding-via-context}

針對 Netron 呼叫，`NetronContext` 中提供了請求範圍的記錄器。它已預先繫結下列欄位：

| 欄位            | 來源                                    |
| --------------- | --------------------------------------- |
| `service`       | 服務識別碼                              |
| `method`        | 正在呼叫的方法                          |
| `traceId`       | 追蹤上下文                              |
| `spanId`        | 追蹤上下文                              |
| `requestId`     | 每次呼叫自動產生                        |
| `userId`        | 驗證上下文（若已通過身分驗證）          |

透過 `@Context()` 使用它：

```typescript
@Public()
async findById(id: string, @Context() ctx: NetronContext) {
  ctx.logger.debug({ id }, 'looking up user');
  return this.repo.findById(id);
}
```

此方法產生的每一行日誌都會自動帶入請求上下文——無須手動傳遞。

## 跨越非同步邊界 {#across-async-boundaries}

子記錄器是透過*傳遞參考*來跨越非同步邊界。它們不會透過 `AsyncLocalStorage` 自動傳播（這點與追蹤上下文不同）。若您啟動了背景任務，請將記錄器傳遞進去：

```typescript
@Public()
async findById(id: string, @Context() ctx: NetronContext) {
  const logger = ctx.logger;        // capture
  void this.warmCache(id, logger);  // pass into the task
  return this.repo.findById(id);
}

private async warmCache(id: string, logger: ILogger) {
  logger.debug({ id }, 'warming cache');
  // …
}
```

若需要在不方便層層傳遞的深層呼叫鏈中傳播上下文，請使用追蹤整合——日誌行會自動帶入來自作用中追蹤上下文的 `traceId` 與 `spanId`。

## 請勿傳遞父記錄器 {#dont-pass-the-parent-logger}

一個常見的錯誤是：

```typescript
// Wrong — uses the unbound parent.
@Public()
async findById(id: string) {
  this.logger.info({ id }, 'looking up');   // no requestId, no traceId
}
```

請改為注入 `@Context()` 並使用 `ctx.logger`。父層的 `this.logger` 並不包含每次呼叫的上下文。

## 效能 {#performance}

建立子記錄器的成本極低（它僅是父記錄器已繫結欄位的淺層複製）。透過子記錄器寫入日誌的成本與透過父記錄器寫入完全相同。

在緊密迴圈中的常見模式如下：

```typescript
// Bind once outside the loop.
const itemLogger = ctx.logger.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

子記錄器只會建立一次，之後每次寫入日誌都是一般成本。

## 反模式 {#anti-patterns}

- **每次呼叫都重新建立相同的子記錄器。** 如果您發現自己到處都在寫 `this.logger.child({ service: 'X' })`，這正是 `@Context()` 已經為您提供的功能。
- **在繫結後變動已繫結的欄位。** 子記錄器的欄位在建立時即已凍結。若要變更上下文，請建立一個新的子記錄器。
- **透過 `console.log` 寫入日誌。** 這會繞過框架——沒有上下文、沒有日誌層級，也沒有傳輸路由。請務必使用注入的記錄器。

→ 返回[日誌概覽](./overview.md)。
