---
sidebar_position: 2
id: "zh-tw/titan/netron/transports"
slug: "/zh-tw/docs/titan/netron/transports"
title: "傳輸層"
description: "HTTP、WebSocket、TCP、Unix —— 如何選擇與設定。"
locale: "zh-tw"
canonicalId: "titan/netron/transports"
canonicalSha256: "3bfd744d8d648b5a"
---

# 傳輸層 {#transports}

傳輸層是 Netron 使用的線路通訊協定。內建四種傳輸層，每一種皆為選擇性啟用。同一個 `@Service` 類別可透過你繫結的任何傳輸層進行存取，並保有相同的呼叫慣例與中介軟體堆疊。

## 四種傳輸層 {#the-four-transports}

| 傳輸層 | 最適用情境 | 延遲 | 吞吐量 | 串流 |
| ---------- | --------------------------------------------------- | ------- | ---------- | --------- |
| HTTP       | 瀏覽器、REST 整合、反向代理環境 | 中等 | 低至中等 | 否 |
| WebSocket  | 瀏覽器訂閱、持久型用戶端工作階段 | 低 | 高 | 是 |
| TCP        | 叢集內的服務對服務通訊 | 最低 | 最高 | 是 |
| Unix       | Sidecar、CLI ↔ 守護行程、低負荷本地 IPC | 最低 | 最高 | 是 |

## 設定傳輸層 {#configuring-transports}

在應用程式**啟動前**，於其 `Netron` 執行個體上註冊傳輸層。`registerTransportServer` 會儲存伺服器設定；`app.start()` 則會啟動已註冊的接聽器：

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
// WebSocket / TCP / Unix transports auto-register in Node (and are also
// directly importable from `@omnitron-dev/titan/netron/transport/websocket`,
// `/transport/tcp`, and `/transport/unix`). HTTP must be registered explicitly.

const app = await Application.create(AppModule);
const netron = app.netron!;

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http',      { name: 'api',  options: { port: 3000 } });
netron.registerTransportServer('websocket', { name: 'ws',   options: { port: 3001 } });
netron.registerTransportServer('tcp',       { name: 'tcp',  options: { port: 4001 } });
netron.registerTransportServer('unix',      { name: 'sock', options: { path: '/tmp/myapp.sock' } });
await app.start();
```

`registerTransportServer(name, { name, options })` 接收一個傳輸層鍵、一個伺服器標籤，以及一個 `options` 設定物件（`{ host?, port?, path?, … }`）。只有你啟動的傳輸層會被繫結。未受限制的已發布服務可透過每個已繫結的傳輸層存取。若要限制其遠端介面，請在服務或成員宣告中設定：

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

實際生效的介面是服務層級與成員層級限制的交集。省略 `transports` 不會新增任何限制；`[]` 則會拒絕所有遠端傳輸層。`ws` 會被正規化為 `websocket`。自訂傳輸層使用其實作的 `name`，而非接聽器標籤。無效的宣告會在發布期間失敗。限制設定不會啟動接聽器，也不能取代驗證與權限控管。

輸入傳輸層由伺服器端決定。請求標頭或 RPC 引數無法選擇其他傳輸層身分。HTTP 呼叫與批次請求、持久型方法呼叫以及屬性操作皆強制執行相同的邊界。服務探索、OpenAPI 與回傳的巢狀服務介面都會顯示對應的介面範圍；即使呼叫已知的服務名稱或定義 ID 也無法繞過此限制。受信任的行程內呼叫則維持為本地端操作。

若介面探索因傳輸層限制而遭到拒絕，用戶端會收到與未知服務相同的找不到服務回應。伺服器會記錄一則包含所請求服務、對等端 ID 與實際輸入傳輸層的警告，讓維運人員能區分被拒絕的路由與遺漏的發布，同時避免向呼叫端洩漏私有服務資訊。

轉發的定義可選擇性攜帶傳輸層限制。閘道器無法放寬這些限制；來自較舊發布者且缺少這些欄位的定義仍不受傳輸層限制。遠端轉發亦需要明確的[閘道器 ACL](./authentication.md#forwarding-through-a-gateway)。

## 如何選擇合適的傳輸層 {#when-to-choose-what}

### HTTP {#http}

在以下情況選擇 HTTP：

- 瀏覽器直接呼叫你的服務。（僅在需要串流或長生命週期工作階段時才使用 WebSocket。）
- 用戶端與伺服器之間存在反向代理（NGINX、Cloud Load Balancer、K8s Ingress）。HTTP/1.1 無需特殊設定即可穿透這些代理。
- 你需要使用 curl 進行除錯的端點。

成本：每次呼叫的 HTTP 框架負荷（約 50–200 µs）。對於人為操作產生的流量幾乎可忽略；但對服務對服務的高頻熱路徑則影響顯著。在 Node.js 上，`HttpNativeServer` 會將較小的 HTTP `200` `application/json` `/netron/invoke` 回應（`<= 4096` 字元且無 `content-encoding`）直接寫入帶有背壓排空機制的 `ServerResponse`，而不會將其包裝在 Web `ReadableStream` 中。

### WebSocket {#websocket}

在以下情況選擇 WebSocket：

- 你需要伺服器推送（訂閱、長生命週期事件）。
- 你需要持久型工作階段（每個連線只需執行一次驗證設定，即可在多次呼叫間重複使用）。
- 你希望從瀏覽器發起呼叫時具備較低的單次呼叫負荷。

成本：伺服器端的連線狀態。WebSocket 屬於有狀態協定，會受到每個 Pod 的連線數上限限制。

### TCP {#tcp}

在以下情況選擇 TCP：

- 在私人網路後方、叢集內部的伺服器對伺服器通訊。
- 你需要盡可能低的延遲。
- 你不需要透過反向代理（TCP 無法穿透大多數僅支援 HTTP 的代理伺服器）。

成本：每對對等節點維持一條持久型 TCP 連線。RPC 呼叫會在該連線上進行多工傳輸，因此不需要額外的連線池。

### Unix sockets {#unix-sockets}

在以下情況選擇 Unix：

- 同一台主機上的兩個行程需要通訊（sidecar 模式、CLI ↔ 守護行程）。
- 你希望透過檔案系統權限實現作業系統層級的存取控制。
- 你希望實現零 TCP/TLS 額外負荷。

限制：僅限同一台主機。Omnitron CLI 使用 Unix socket 與本地監管程式通訊。

## 傳輸層選項 —— 通用選項 {#transport-options--common}

所有傳輸層皆繼承自共用的 `TransportOptions` 基底介面（`netron/transport/types.ts`）。最常用的欄位如下：

| 選項                | 預設值                                     | 效果                                             |
| ------------------- | ------------------------------------------ | ------------------------------------------------ |
| `port` / `path`     | —                                          | 接聽位置（透過伺服器 `options` 設定）            |
| `host`              | `'0.0.0.0'` (TCP/WS)、`'localhost'` (HTTP) | 要繫結的介面                                     |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB)                | 入站封包的硬性上限，於解碼前檢查                 |
| `connectTimeout`    | `10_000`                                   | 用戶端與伺服器端的傳輸建立與對等端問候逾時上限   |
| `requestTimeout`    | `5_000`                                    | 單次請求逾時                                     |
| `streamTimeout`     | `30_000`                                   | 閒置串流逾時                                     |
| `keepAlive`         | `{ enabled?, interval?, timeout? }`        | Keepalive 設定物件                               |
| `compression`       | `false`                                    | 啟用訊息壓縮                                     |

各傳輸層專屬的選項會疊加於其上：

- **WebSocket** — `maxPayload`、`perMessageDeflate`、`handshakeTimeout`、`protocols`、`pathPrefix`。
- **TCP** — `noDelay`（停用 Nagle 演算法）、`keepAliveDelay`、`allowHalfOpen`。
- **HTTP** — `cors`、`maxRequestSize`（例如 `'10mb'`）、`keepAliveTimeout`、`customRoutes`、`maxAsyncGeneratorItems`、`pathPrefix`。

並**不存在**統一的 `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` 選項 —— 這些名稱並不存在；請使用上方列出的實際選項名稱。

## 在 HTTP 與 WebSocket 之間共用請求配額 {#share-a-request-budget-across-http-and-websocket}

每個行程建立一個限制器，並將同一個物件傳遞給服務同一批用戶端的接聽器。單一用戶端鍵在兩種傳輸層之間共用一個固定時間視窗。限制器同時也為所有用戶端維護一個全域固定時間視窗。每個視窗會在第一個被接受的請求時啟動，並於 `windowMs` 後重設。

```typescript
import { TransportRequestLimiter } from '@omnitron-dev/titan/netron';

const requestLimiter = new TransportRequestLimiter({
  enabled: true, windowMs: 60_000, maxRequests: 300, globalMaxRequests: 2_000,
});
netron.registerTransportServer('http', {
  name: 'api', options: { host: '127.0.0.1', port: 8010, requestLimiter },
});
netron.registerTransportServer('websocket', {
  name: 'events', options: { host: '127.0.0.1', port: 8011, requestLimiter },
});
```

HTTP 會在讀取主體前預留一個單位。包含 N 個呼叫的批次請求在第一個處理常式執行前，還需要額外 N−1 個單位。若批次請求超過剩餘配額，該輸入請求仍會計入配額，且不會執行任何處理常式。開啟 WebSocket 以及發起呼叫或任務各自消耗一個單位。當視窗已滿時，已處於處理中（in-flight）的請求回應仍可完成傳送。

預設鍵為遠端 socket 位址。僅在接聽器專由受信任的代理伺服器存取、且該代理會在一般請求與升級請求上覆寫轉發標頭時，才應啟用 `trustProxy`。配額耗盡的 HTTP 請求或升級請求會收到 `429` 以及以秒為單位的 `Retry-After`（`HttpClient` 會將其解析為 `retryAfterMs` 而不會發出第二次派送；共用的 `RetryManager` 預設原則要求設定 `idempotent: true` 才會自動重試 HTTP `429`，因為處理常式有可能在提交寫入後才回傳 `429`）。當個別用戶端視窗與全域視窗同時耗盡時，限制器會將該次拒絕計入 `clientRefusals` 一次而不消耗任一方的配額，回報 `limit: maxRequests`，並計算 `resetAt = Math.max(client.resetAt, global.resetAt)`，使 `retryAfter` 涵蓋兩個視窗。

呼叫 `requestLimiter.getStats()` 可在 `totals` 下檢視即時准許總計：`{ admitted, refunded, clientRefusals, globalRefusals }`（計算自建立或上次呼叫 `destroy()` 以來已准許／已退還的成本單位與拒絕次數，呼叫 `destroy()` 會將這四個計數器重設為 `0`）。在已建立的 WebSocket 上，呼叫端會收到 Netron 速率限制錯誤。無法傳遞下一個訊框的串流，或在拒絕回應尚未完成前仍持續傳送資料的對等端，會以 WebSocket 狀態碼 1013 關閉連線。請搭配有上限的重新連線退避機制處理該關閉事件。位於選用 `whitelist` 中的鍵會繞過這兩個上限。各自獨立的守護行程會維護彼此獨立的時間視窗。方法授權在通過傳輸層准許後仍會照常套用。

## 連線數限制與生命週期 {#connection-limits-and-lifecycle}

`Netron` 透過單一連線管理員強制執行 `maxTotalConnections`（預設為 **100**）與 `maxConnectionsPerPeer`（預設為 **10**）。待處理的入站問候訊息也會佔用容量。出站 HTTP 對等端控制代碼同樣計入其中；入站 HTTP 請求則使用其傳輸層中介軟體的限制。在升級僅針對這些設定發出警告的較舊建置版本之前，請先依據實測尖峰並行數設定限制值。

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` 會回報實際連線數、每個對等端的連線數與傳輸位元組總計。連線槽位會在斷線、交握遭拒及關閉時釋放，包含從未啟動接聽伺服器的用戶端。

對等端 ID 是路由身分，**而非驗證機制**。入站問候訊息無法取代已連線的身分。針對每個並行經過驗證的主體，請使用個別的 `Netron` 執行個體；在同一台伺服器上重複使用該身分前，請先中斷舊連線。ID 長度上限為 256 個字元，且不得包含空白或控制字元。問候訊息大小不得超過 4096 位元組，且必須在 `connectTimeout` 內完成。

Netron 會連同對等端交握一起管理重新連線。針對其所擁有的 socket，原始傳輸層的重新連線會被停用，以避免彼此競爭的恢復迴圈。停止 Netron 會取消待處理的交握與重新連線；延遲抵達的結果則會被關閉。

唯有所有已設定的伺服器傳輸層皆可用並已啟動時，啟動作業才會成功。若有任何接聽器失敗，Netron 會等待其他工廠完成處理，接著透過與 `stop()` 相同的清理路徑關閉所有已建立的接聽器與連線。延遲完成的工廠不會在啟動失敗後留下孤立的 socket。WebSocket 就緒狀態會等待原生接聽器完成（包括主機解析與外部 HTTP 伺服器）。繫結錯誤會拒絕啟動，而非回傳就緒的配接器。在選項或 `ws://host:0` 位址中使用連接埠 `0` 會向作業系統要求一個空閒連接埠，而不會選用通訊協定預設值。並行的 `stop()` 會加入該生命週期；在清理執行期間，新的 `start()` 或 `connect()` 會遭到拒絕。原有設定會保留以供重試。

關閉失敗會被回報，而不會被視為乾淨停止。其他資源仍會被釋放；失敗的接聽器會維持註冊狀態，以便 `stop()` 能夠重試。`start()` 無法在未完整清理而遺留的接聽器上宣稱已就緒。重試前請先檢查原始的啟動錯誤以及任何清理錯誤。

持久型 RPC 連線在斷線前會保持租用狀態。連線池大小、閒置清理與連線池心跳選項僅套用至直接透過 `connectionManager` 管理的未租用備用連線；它們既不會建立額外的 RPC socket，也不會逐出在其他方面處於閒置狀態的持久型對等端。其存活性由傳輸層 keepalive 負責維護。

## TLS {#tls}

Netron 傳輸層目前未公開內建的 TLS/`tls` 選項。請在行程前方的負載平衡器、Ingress 或反向代理處終止 TLS —— HTTP 與 WebSocket 皆可順暢穿透這些元件。若為主機之間的 TCP 通訊，請透過私人網路或通道執行。

Unix socket 不需要傳輸加密；其存取控制依賴檔案系統權限。

## 相同服務、多種傳輸協定——有哪些差異？ {#same-service-multiple-transports--what-changes}

服務程式碼完全不需要改變。分派邏輯相同、中介軟體堆疊相同、錯誤對應也相同。對方法主體而言，傳輸協定是不可見的。

用戶端方面有一些差異：

- **瀏覽器**只能使用 HTTP 與 WebSocket。
- **串流方法**（回傳 `AsyncIterable<T>`）需要 WS、TCP 或 Unix —— HTTP 無法進行串流。
- **WS 連線狀態**會在多次呼叫之間持續保留。初始憑證會在每次呼叫前重新驗證；憑證撤銷與角色變更不會在連線建立時即被凍結。HTTP 則會在每次請求時進行驗證。

## 傳輸協定註冊表 {#the-transport-registry}

傳輸協定具備可插拔性。**每個 `Netron` 執行個體都擁有各自的註冊表**（在建構函式中執行 `new TransportRegistry()`），該註冊表會自動註冊 `tcp`、`ws`/`websocket` 與 `unix`。實作傳輸介面並將其註冊**到執行個體上**，即可加入自訂傳輸協定：

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
// ITransport ships from the http entry point — that is currently its only
// public path, though the interface itself is transport-agnostic.
import type {
  ITransport, ITransportConnection, ITransportServer,
  TransportOptions, TransportAddress,
} from '@omnitron-dev/titan/netron/transport/http';

class QuicTransport implements ITransport {
  readonly name = 'quic';
  readonly capabilities = {
    streaming: true, bidirectional: true, binary: true,
    reconnection: true, multiplexing: true, server: true,
  };

  async connect(address: string, options?: TransportOptions): Promise<ITransportConnection> {
    throw new Error('not implemented');
  }
  async createServer(options?: TransportOptions): Promise<ITransportServer> {
    throw new Error('not implemented');
  }
  isValidAddress(address: string) { return address.startsWith('quic://'); }
  parseAddress(address: string): TransportAddress {
    return { protocol: 'quic', host: 'localhost', port: 4433 };
  }
}

// registerTransport takes a *factory*, not the class itself.
netron.registerTransport('quic', () => new QuicTransport());
netron.registerTransportServer('quic', { name: 'quic', options: { port: 4433 } });
```

除非該名稱已事先註冊，否則 `registerTransportServer` 會擲出 `NotFound` 錯誤，因此這兩項呼叫具有順序相依性。

請在每個提供自訂傳輸協定的 Netron 執行個體上分別進行註冊。執行個體擁有其專屬的傳輸協定註冊表。

## 跨執行時期的傳輸協定支援情況 {#cross-runtime-transport-availability}

| 執行時期 | HTTP | WebSocket | TCP | Unix |
| -------- | ---- | --------- | --- | ---- |
| Node     | ✓    | ✓         | ✓   | ✓    |
| Bun      | ✓    | ✓         | ✓   | ✓    |
| Deno     | ✓    | ✓         | ✓   | ✓    |
| 瀏覽器   | ✓    | ✓         | —   | —    |

新建的 `Netron` 執行個體已內建 `tcp`、`ws`/`websocket` 與 `unix`。**HTTP 永遠不會自動註冊** —— 請在啟動 HTTP 伺服器之前，先在執行個體上註冊它：

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

若要在瀏覽器環境中使用，請參閱 [Netron 瀏覽器用戶端](../../frontend/netron/browser.md)。

## HTTP 失敗處理與期限 {#http-failures-and-deadlines}

Titan 與瀏覽器用戶端皆透過相同的 `netron-protocol` 合約來解碼 HTTP 錯誤。在對等節點、直接連線以及單次請求提示路徑上，數值、十進位字串與共用的符號代碼都會保留其錯誤類別。未知的應用程式符號則會保留在 `details.errorCode` 中，並以 HTTP 失敗狀態作為類別。請求、關聯與追蹤標頭在解碼後仍會保留。401/403 拒絕存取回應絕對不能轉換為內部錯誤或可重試的服務中斷。

請求期限涵蓋回應標頭與主體內容的讀取。每個並行請求都擁有各自的取消控制器；關閉連線會取消所有擱置中的請求。透過 `connection.send()` 傳送的有效請求，會將傳輸失敗與遠端拒絕訊息傳遞給呼叫端。逾時僅代表未收到確認訊息，並不表示遠端的變更操作已被復原。

## 反模式 {#anti-patterns}

- **預設繫結全部四種傳輸協定。** 每開啟一種傳輸協定，就多出一個連接埠與一個攻擊面。請僅繫結實際需要的傳輸協定。
- **在服務間的高頻熱路徑使用 HTTP。** 每次呼叫的訊框封裝成本會成為主要負擔。在叢集內部請改用 TCP 或 WS。
- **為短生命週期的用戶端使用 WebSocket。** 建立連線、呼叫一次後隨即斷線的短生命週期用戶端，必須不斷重複支付連線建立的成本。這種情況下使用 HTTP 會更單純。
- **將封包上限維持在預設的 16 MiB。** 請將 `maxPacketSize`（以及 HTTP 的 `maxRequestSize`）調降至您的合約實際所需的大小 —— 這能防範在不受信任對等節點的傳輸通道上發生非預期的記憶體放大效應。
