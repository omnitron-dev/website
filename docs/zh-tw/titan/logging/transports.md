---
sidebar_position: 2
id: "zh-tw/titan/logging/transports"
slug: "/zh-tw/docs/titan/logging/transports"
title: "日誌傳輸器"
description: "日誌記錄的去向——非同步 stdout、額外目標串流，以及非同步 ITransport 接收端。"
locale: "zh-tw"
canonicalId: "titan/logging/transports"
canonicalSha256: "442f9fed5844dcca"
---

# 日誌傳輸器 {#log-transports}

Titan 的日誌記錄器採用 Pino。每一行日誌都會輸出至 stdout（採用非同步模式，或在有額外接收端時透過 `multistream` 輸出）。在此基礎上，您有**兩種**方式可將記錄扇出至其他位置：

- **`destinations`** —— 原始 Pino 串流。每個串流會以 `Buffer`／資料區塊（chunk）形式接收序列化的 JSON 行，並直接接入 Pino 的 `multistream`。
- **`transports`**（`ITransport`）—— 其 `write(log)` 方法會接收**已完整序列化並重新解析為物件的每筆記錄**，在 Pino 的熱路徑**之外**進行傳遞，並**隔離**於 try/catch 之中。`LoggerService.flush()` 會等待 `flush()` 完成。

兩種方式皆具備完整功能。本頁將先介紹寫入路徑，接著說明 `destinations` 與 `transports`，最後探討兩者的適用時機。

## 真實寫入路徑：非同步 Pino 串流 {#the-real-write-path-async-pino-streams}

當模組啟動時（`LoggerModule.forRoot(...)`），`LoggerService` 會以下列其中一種形式建構根 Pino 日誌記錄器：

- **無 `destinations`、無 `transports`、JSON 輸出** —— Pino 會寫入至**非同步 stdout 目標**（`pino.destination({ dest: 1, sync: false })`）。日誌呼叫不會因 `write()` 系統呼叫而阻塞事件迴圈。這是絕大多數正式環境應用程式的預設行為。
- **美化輸出，無額外接收端** —— Pino 會透過 `pino-pretty` 串流直接寫入至 stdout（參閱[輸出格式](./overview.md)）。
- **已設定 `destinations` 及／或 `transports`** —— Pino 會透過 `multistream` 寫入至 stdout 串流，**加上**每一個 `destinations` 串流，**再加上**（當有註冊任何傳輸器時）單一個負責驅動 `ITransport` 接收端的扇出串流。每個由使用者提供的 `destinations` 串流都會包裝在非同步轉發器中，使緩慢或完全同步的消費者無法拖慢 Pino 的熱路徑或相鄰串流。

原始碼位置：`LoggerService.initialize` 中的串流選擇分支（`packages/titan/src/modules/logger/logger.service.ts`）以及同一檔案中的 `wrapAsyncStream` 轉發器。

### 使用 `destinations` 扇出至額外串流 {#fanning-out-to-extra-streams-with-destinations}

`destinations` 是使用原始串流將相同的 JSON 日誌行傳送至 stdout 以外位置的方式——例如檔案、Socket 或第二個接收端。每個項目可以是原始 `WritableStream` 或 `{ stream, level }`，並會以資料區塊形式接收經 Pino 格式化的 JSON：

```typescript
import { createWriteStream } from 'node:fs';

LoggerModule.forRoot({
  destinations: [
    { stream: createWriteStream('/var/log/myapp/app.log'), level: 'info' },
  ],
})
```

stdout 串流一律會作為第一個串流包含在內；您的項目會與其並列加入。檔案目標請使用 `pino.destination()` 或 `fs.createWriteStream()`。此選項的型別定義位於 `ILoggerModuleOptions.destinations`（`logger.types.ts` 中的 `ILoggerModuleOptions.destinations`）。

### 非同步 stdout 與關閉程序 {#async-stdout-and-shutdown}

當 stdout 作為非同步目標時，若處理程序遭到強制終止，緩衝區中的日誌行可能會遺失。為了在正常結束時盡可能搶救資料，`LoggerService` 會在 `beforeExit`、`SIGTERM` 與 `SIGINT` 事件上安裝全處理程序層級的排清（flush）掛鉤，對每個已註冊的非同步目標呼叫 `flushSync()`（`LoggerService.installFlushOnExit`）。若是 `SIGKILL` 仍會遺失尚未排清的資料——使用者空間對此無法進行復原。

此排清掛鉤在**每個處理程序只會安裝一次**，並在共用的 `Set` 中追蹤每個 `LoggerService` 執行個體的目標，因此重複初始化（例如測試或熱重載）既不會略過排清，也不會重複排清。

## `ITransport` 介面 {#the-itransport-interface}

```typescript
interface ITransport {
  name: string;
  write(log: any): void | Promise<void>;
  flush?(): Promise<void>;
}
```

只有 `name` 與 `write` 為必填；`flush` 為選填。介面中沒有 `dispose()` 方法、沒有 `filter` 掛鉤，也沒有 `bufferSize`/`flushEveryMs` 選項。（定義位置：`logger.types.ts` 中的 `ITransport` 介面。）

### `write()` 的驅動方式 {#how-write-is-driven}

已註冊傳輸器的 `write()` **會針對每一行日誌被呼叫**，並具備以下保證（`LoggerService.createTransportFanout`）：

- **接收已完整序列化並重新解析為物件的記錄。** 扇出串流位於 Pino 的 `multistream` 之中，因此它會取得 Pino 輸出的確切內容——JSON 字串，服務會先對其執行 `JSON.parse`，再呼叫 `write(record)`。（若某一行基於某些原因不是有效的 JSON，則會改為傳遞原始字串。）
- **在處理器與層級篩選之後執行。** 記錄是在經過[處理器管線](./processors.md)轉換／捨棄之後才送達，且僅包含通過層級篩選的日誌。
- **不在熱路徑上執行。** 傳遞會延遲一個巨任務（macrotask，`setImmediate`），因此緩慢或同步的 `transport.write` 絕不會阻塞 Pino 的熱路徑（即 `createTransportFanout` 中的 `setImmediate`）。
- **錯誤隔離。** 每個傳輸器都在各自獨立的 try/catch 中執行，且被拒絕（rejected）的 Promise 會被忽略吸收——拋出例外或拒絕的傳輸器絕不會中斷日誌記錄或影響相鄰的傳輸器（即 `createTransportFanout` 中針對各傳輸器的 try/catch）。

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

`LoggerService.flush()` 會等待每個有定義 `flush()` 的已註冊傳輸器完成排清（`LoggerService.flush`）。請在關閉時呼叫此方法，以清空傳輸器緩衝區中的所有資料。

### 注意事項：於 `forRoot` 設定傳輸器 {#caveat-configure-transports-at-forroot}

負責驅動傳輸器的扇出串流是在**初始化時**建立的，且僅在當時至少已註冊一個傳輸器的情況下才會建立——這是由 `LoggerService.initialize` 中的 multistream 分支所接線的。這會帶來以下影響：

- **於 `forRoot` 設定傳輸器**（或透過建構函式傳入）以確保記錄能可靠送達。每次寫入時都會讀取即時的 `this.transports` 清單，因此在初始化時加入的所有傳輸器都會收到記錄。
- **初始化之後呼叫 `addTransport()`** 只有在**日誌記錄器初始化時已至少包含一個傳輸器**的情況下才會生效（這才會建立扇出串流；該串流讀取的即時清單接著就會包含新加入的傳輸器）。如果日誌記錄器啟動時是**零個**傳輸器，便不會建立扇出串流，因此後續呼叫 `addTransport()` 雖會將該傳輸器納入清單（且其 `flush()` 仍會執行），但其 `write()` 並不會收到記錄。若有疑慮，請預先在初始設定時註冊傳輸器。

## 內建傳輸器 {#built-in-transport}

### `ConsoleTransport` {#consoletransport}

這是唯一隨附的範例傳輸器。其建構函式接受一個**選填的** `ILogger`（位置參數——沒有選項物件，也沒有 `pretty`/`stderr`/`filter` 選項），且 `write(log)` 會轉發至 `logger?.info({ log }, 'Console transport log')`。若未傳入日誌記錄器，則不會執行任何動作。（原始碼位置：`logger.module.ts` 中的 `ConsoleTransport`。）

```typescript
import { ConsoleTransport } from '@omnitron-dev/titan/module/logger';

// Registered at forRoot, its write() receives every record off the hot path:
LoggerModule.forRoot({ transports: [new ConsoleTransport(myLogger)] });
```

它比較偏向參考實作，而非正式環境的接收端——對於一般日常輸出，您完全不需要傳輸器（預設即輸出至 stdout，而 `destinations` 則涵蓋額外的原始串流）。系統中**沒有 `FileTransport`**，也沒有內建日誌輪替（rotation）功能：請搭配具備輪替機制的寫入串流使用 `destinations`，或是（正式環境的常見做法）將 JSON 寫入 stdout，並交由作業系統層級的日誌收集器處理檔案與輪替。

## `destinations` 與 `transports`：該使用哪一種 {#destinations-vs-transports-which-to-use}

兩者都會將記錄扇出；差異在於接收的內容與執行方式：

| | `destinations` | `transports` (`ITransport`) |
| --- | --- | --- |
| 接收內容 | 原始序列化 JSON 資料區塊（`Buffer`） | 解析後的記錄**物件** |
| 接線方式 | Pino `multistream` 分支 | 單一扇出串流 → `write(record)` |
| 排程方式 | Pino 的 multistream（使用者串流經非同步包裝） | 一律延遲一個巨任務 |
| 錯誤處理 | `_write` 拋出例外會顯現為串流錯誤 | 依各傳輸器獨立隔離的 try/catch |
| 生命週期 | 結束時執行 `flushSync()`（僅限非同步 stdout） | 由 `LoggerService.flush()` 等待 `flush()` 完成 |
| 動態新增 | 不適用（於 `forRoot` 設定） | 僅當初始化時已有 ≥1 個傳輸器時，`addTransport()` 才會運作 |
| 最適合場景 | 高吞吐量原始位元組接收端（檔案、Socket） | 需要解析後物件與錯誤隔離的結構化接收端 |

經驗法則：當您需要串流上的原始 JSON 位元組（檔案輪替、Socket、作業系統日誌收集器）時，請選用 **`destinations`**；當您需要解析後的記錄物件、希望傳遞過程與熱路徑及相鄰接收端隔離，或需要 `flush()` 生命週期掛鉤時，請選用 **`transports`**。

## 反模式 {#anti-patterns}

- **在初始化後才加入第一個傳輸器。** 當 `forRoot` 時傳輸器數量為零，系統不會建立扇出串流，因此後續的 `addTransport()` 不會觸發 `write()` 傳遞。請預先至少註冊一個傳輸器。
- **在 `write()` 中執行繁重的同步作業。** 雖然傳遞不在熱路徑上，但阻塞執行的傳輸器仍會在其巨任務中佔住事件迴圈。請以非同步方式批次處理並傳送（參閱 `flush()`）。
- **在 `destinations` 串流中進行同步檔案寫入。** 這會阻塞事件迴圈。建議優先使用非同步串流搭配作業系統層級的日誌收集器。
- **將結構化記錄寫成純文字。** 若接收端執行 `String(log)`，會破壞結構化日誌的意義。請完整保留 JSON／物件結構。
- **依賴內建的 `FileTransport`／輪替功能。** 系統並未提供此功能。請搭配支援輪替的串流使用 `destinations`，或直接輸出至 stdout 交由收集器傳送。
