---
sidebar_position: 2
id: "zh-tw/titan/logging/transports"
slug: "/zh-tw/docs/titan/logging/transports"
title: "日誌傳輸器"
description: "日誌記錄的去向——非同步 stdout、額外的目的地串流，以及非同步 ITransport 接收端。"
locale: "zh-tw"
canonicalId: "titan/logging/transports"
canonicalSha256: "15646c48b678a3eb"
---

# 日誌傳輸器 {#log-transports}

Titan 的日誌記錄器是 Pino。每一行日誌都會輸出至 stdout（以非同步方式，或在有額外接收端時透過 `multistream`）。除此之外，您還有**兩種**方式可以將記錄分派至其他地方：

- **`destinations`** —— 原始 Pino 串流。每個串流都會以 `Buffer`／區塊形式接收序列化後的 JSON 行，並直接接入 Pino 的 `multistream`。
- **`transports`**（`ITransport`）—— 物件的 `write(log)` 會接收每筆**完整序列化後再解析回物件的記錄**，於 Pino 的熱路徑**之外**傳遞，並在 try/catch 中**隔離**執行。`LoggerService.flush()` 會 await `flush()`。

兩者皆可正常運作。本頁將依序說明寫入路徑、`destinations`、`transports`，以及最後的使用時機建議。

## 實際寫入路徑：非同步 Pino 串流 {#the-real-write-path-async-pino-streams}

當模組啟動時（`LoggerModule.forRoot(...)`），`LoggerService` 會以下列其中一種形式建構根 Pino 日誌記錄器：

- **無 `destinations`、無 `transports`、JSON 輸出** —— Pino 會寫入至**非同步 stdout 目的地**（`pino.destination({ dest: 1, sync: false })`）。日誌呼叫不會在 `write()` 系統呼叫上阻塞事件迴圈。這是幾乎所有正式環境應用程式的預設行為。
- **美化輸出、無額外接收端** —— Pino 會透過 `pino-pretty` 串流直接寫入至 stdout（請參閱[輸出格式](./overview.md)）。
- **已設定 `destinations` 及／或 `transports`** —— Pino 會透過 `multistream` 寫入至 stdout 串流**加上**每個 `destinations` 串流，**再加上**（當有註冊任何傳輸器時）單一個用來驅動 `ITransport` 接收端的扇出（fan-out）串流。每個由使用者提供的 `destinations` 串流都會被包裹在 **`LogSinkGuard`**（`packages/titan/src/modules/logger/sink-guard.ts`）中，其支援 `delivery?: 'sync' | 'async'`、將待處理緩衝資料上限設為 **1 MiB**（`MAX_PENDING_BYTES`）、強制實施 **30 秒**的寫入確認逾時，並隔離串流錯誤，使緩慢或失敗的接收端永遠不會讓包裝器進入 `Writable` 的錯誤狀態，也不會拖慢同層串流。

原始碼位置：`LoggerService.initialize`（`packages/titan/src/modules/logger/logger.service.ts`）中的串流選擇分支，以及 `LogSinkGuard`（`packages/titan/src/modules/logger/sink-guard.ts`）。

### 使用 `destinations` 扇出至額外串流 {#fanning-out-to-extra-streams-with-destinations}

`destinations` 是以原始串流方式將相同的 JSON 日誌行傳送至 stdout 以外位置（例如檔案、Socket 或第二個接收端）的做法。每個項目可以是原始的 `WritableStream` 或 `{ stream, level?, delivery?: 'sync' | 'async' }`，並會以區塊形式接收 Pino 格式化的 JSON：

```typescript
import { createWriteStream } from 'node:fs';

LoggerModule.forRoot({
  destinations: [
    { stream: createWriteStream('/var/log/myapp/app.log'), level: 'info', delivery: 'async' },
  ],
})
```

在執行時期，可透過 `loggerService.getSinkHealth(): LogSinkHealth[]` 檢查每個接收端的緩衝狀態、丟棄情況與錯誤。

stdout 串流永遠會作為第一個串流被包含在內；您設定的項目會一併加入其旁。針對檔案目標，請使用 `pino.destination()` 或 `fs.createWriteStream()`。此選項的型別定義於 `ILoggerModuleOptions.destinations`（`logger.types.ts` 中的 `ILoggerModuleOptions.destinations`）。

### 非同步 stdout 與關機 {#async-stdout-and-shutdown}

當 stdout 作為非同步目的地時，若程序遭到強制終止，緩衝區中的日誌行可能會遺失。為了在正常結束時盡可能搶救資料，`LoggerService` 會在 `beforeExit`、`SIGTERM` 與 `SIGINT` 上安裝全程序範圍的刷新掛鉤（flush hook），對每個已註冊的非同步目的地呼叫 `flushSync()`（`LoggerService.installFlushOnExit`）。`SIGKILL` 仍會導致尚未刷新的資料遺失——使用者空間無法對此進行復原。

該刷新掛鉤**每個程序僅會安裝一次**，並在共享的 `Set` 中追蹤每個 `LoggerService` 執行個體的目的地，因此重複初始化（例如測試、熱重載）既不會漏掉刷新，也不會重複刷新。

## `ITransport` 介面 {#the-itransport-interface}

```typescript
interface ITransport {
  name: string;
  write(log: any): void | Promise<void>;
  flush?(): Promise<void>;
}
```

僅 `name` 與 `write` 為必填；`flush` 為選填。沒有 `dispose()` 方法、沒有 `filter` 掛鉤，也沒有 `bufferSize`/`flushEveryMs` 選項。（定義：`logger.types.ts` 中的 `ITransport` 介面。）

### `write()` 的驅動方式 {#how-write-is-driven}

已註冊傳輸器的 `write()` **會針對每一行日誌被呼叫**，並具備以下保證（`LoggerService.createTransportFanout`）：

- **接收完整序列化後再解析回物件的記錄。**
  扇出串流位於 Pino 的 `multistream` 中，因此它取得的正如 Pino 所發出的內容——JSON，服務會先進行 `JSON.parse`，再呼叫 `write(record)`。（若某行因故不是有效的 JSON，則會改為傳入原始字串。）
- **經過處理器與層級過濾之後。**
  記錄是在[處理器管線](./processors.md)完成轉換／捨棄之後才送達，且僅限通過層級過濾器的日誌。
- **位於熱路徑之外。**
  傳遞會延遲一個巨集任務（macrotask，透過 `setImmediate`），因此緩慢或同步的 `transport.write` 永遠不會阻塞 Pino 的熱路徑（即 `createTransportFanout` 中的 `setImmediate`）。
- **有界且具錯誤隔離。**
  每個傳輸器都會在各自獨立的 try/catch 中透過 `deliverTransport()` 執行，並帶有 **5 秒**的確認逾時（在進行中／退避視窗期間會丟棄寫入，而非讓佇列無限制成長）；遭拒絕的 Promise 會記錄至接收端健康狀態中，不會導致日誌功能崩潰或影響其他同層傳輸器。

```typescript
import type { ITransport } from '@omnitron-dev/titan/module/logger';

class HttpSinkTransport implements ITransport {
  name = 'http-sink';
  private buf: any[] = [];
  constructor(private readonly url: string) {}

  write(record: any) {
    // record is a parsed object: { level, time, msg, ...fields }
    this.buf.push(record);
    if (this.buf.length >= 100) return this.drain();
  }

  async flush() { await this.drain(); }   // awaited by LoggerService.flush()

  private async drain() {
    if (this.buf.length === 0) return;
    const batch = this.buf.splice(0);
    await fetch(this.url, { method: 'POST', body: JSON.stringify(batch) });
  }
}

LoggerModule.forRoot({
  transports: [new HttpSinkTransport('https://logs.example/ingest')],
})
```

### `flush()` {#flush}

`LoggerService.flush()` 會確認所有受保護的 `destinations`，並針對每個有定義 `flush()` 的已註冊傳輸器 await 其 `flush()`（`LoggerService.flush`）。若任何目的地或傳輸器仍有未確認位元組、已丟棄位元組或已記錄的傳遞錯誤，**`flush()` 會拋出 `AggregateError`**，而非靜默成功。您可隨時透過 `loggerService.getSinkHealth(): LogSinkHealth[]` 檢查接收端計數器。

### 注意事項：請於 `forRoot` 設定傳輸器 {#caveat-configure-transports-at-forroot}

驅動傳輸器的扇出串流是在**初始化時**建立的，且只有在當下至少已註冊一個傳輸器時才會建立——這是由 multistream 分支所接線的（`LoggerService.initialize` 的 multistream 分支）。這會帶來以下影響：

- **請在 `forRoot`（或透過建構函式）設定傳輸器**，以確保能接收到傳遞。每次寫入都會讀取即時的 `this.transports` 清單，因此在初始化時加入的傳輸器全都會收到記錄。
- **在初始化之後呼叫 `addTransport()`**，**唯有在日誌記錄器初始化時已至少包含一個傳輸器**的情況下才會生效（這正是建立扇出串流的條件；其所讀取的即時清單接著就會包含新加入的傳輸器）。若日誌記錄器啟動時為**零個**傳輸器，就不會有扇出串流，因此後續呼叫 `addTransport()` 雖會收集該傳輸器（且其 `flush()` 仍會執行），但它的 `write()` 不會收到任何記錄。若不確定，請預先註冊傳輸器。

## 內建傳輸器 {#built-in-transport}

### `ConsoleTransport` {#consoletransport}

這是唯一隨附的範例傳輸器。其建構函式接收一個**選填**的 `ILogger`（位置參數——沒有選項物件，也沒有 `pretty`/`stderr`/`filter` 選項），而 `write(log)` 會轉發至 `logger?.info({ log }, 'Console transport log')`。若未傳入日誌記錄器，則為無操作（no-op）。（原始碼：`logger.module.ts` 中的 `ConsoleTransport`。）

```typescript
import { ConsoleTransport } from '@omnitron-dev/titan/module/logger';

// Registered at forRoot, its write() receives every record off the hot path:
LoggerModule.forRoot({ transports: [new ConsoleTransport(myLogger)] });
```

它更偏向參考實作而非正式環境的接收端——針對一般日常輸出，您完全不需要傳輸器（預設即為 stdout，而額外的原始串流由 `destinations` 涵蓋）。這裡**沒有 `FileTransport`**，也沒有內建日誌輪替：請搭配輪替寫入串流使用 `destinations`，或是（正式環境常見的選擇）將 JSON 寫入 stdout，並交由作業系統層級的日誌收集器處理檔案與輪替。

## `destinations` 與 `transports`：該使用哪一個 {#destinations-vs-transports-which-to-use}

兩者都會將記錄扇出；它們的差異在於接收的資料型式與執行方式：

| | `destinations` | `transports` (`ITransport`) |
| --- | --- | --- |
| 接收內容 | 原始序列化 JSON 區塊（`Buffer`） | 解析後的記錄**物件** |
| 接線方式 | Pino 的 `multistream` 分支 | 扇出串流 → `write(record)` |
| 排程方式 | 包裹於 `LogSinkGuard` 中的 Pino multistream（`delivery?: 'sync' \| 'async'`、1 MiB 上限、30 秒確認逾時） | 延遲巨集任務，具 5 秒確認逾時與進行中／退避丟棄機制 |
| 錯誤處理 | 由 `LogSinkGuard` 隔離（永遠不會進入 `Writable` 錯誤狀態；記錄於 `getSinkHealth()`） | 各傳輸器獨立 try/catch 隔離（記錄於 `getSinkHealth()`） |
| 生命週期 | 結束時呼叫 `flushSync()`（非同步 stdout）+ 由 `LoggerService.flush()` 確認（發生丟棄／錯誤時拋出 `AggregateError`） | 由 `LoggerService.flush()` await `flush()`（發生丟棄／錯誤時拋出 `AggregateError`） |
| 動態新增 | 不適用（於 `forRoot` 設定） | `addTransport()` **若且唯若**初始化時已有 ≥1 個傳輸器才有效 |
| 最適用於 | 高吞吐量原始位元組接收端（檔案、Socket） | 需要解析後物件與錯誤隔離的結構化接收端 |

經驗法則：當您需要串流上的原始 JSON 位元組（檔案輪替、Socket、作業系統日誌收集器）時，請選擇 **`destinations`**；當您需要解析後的記錄物件、希望傳遞過程與熱路徑及同層接收端隔離，或需要 `flush()` 生命週期掛鉤時，請選擇 **`transports`**。

## 反模式 {#anti-patterns}

- **在初始化之後才加入第一個傳輸器。**
  若在 `forRoot` 時有零個傳輸器，就不會建立扇出串流，因此之後呼叫 `addTransport()` 不會傳遞 `write()`。請預先註冊至少一個傳輸器。
- **在 `write()` 中執行繁重的同步工作。**
  雖然傳遞不在熱路徑上，但會阻塞的傳輸器仍會在其巨集任務上佔住事件迴圈。請以非同步方式批次處理並傳送（請參閱 `flush()`）。
- **在 `destinations` 串流中進行同步檔案寫入。**
  這會阻塞事件迴圈。建議優先使用非同步串流搭配作業系統層級的日誌收集器。
- **將結構化記錄寫成純文字。**
  執行 `String(log)` 的接收端會破壞結構化日誌的意義。請保持 JSON／物件結構完整。
- **依賴內建的 `FileTransport`／輪替功能。**
  系統並未內建此功能。請搭配輪替串流使用 `destinations`，或直接收集 stdout。
