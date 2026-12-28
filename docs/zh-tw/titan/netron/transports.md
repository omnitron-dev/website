---
sidebar_position: 2
id: "zh-tw/titan/netron/transports"
slug: "/zh-tw/docs/titan/netron/transports"
title: "傳輸協定"
description: "HTTP、WebSocket、TCP、Unix — 如何選擇與設定。"
locale: "zh-tw"
canonicalId: "titan/netron/transports"
canonicalSha256: "7517a70b16ea8eb6"
---

# 傳輸協定 {#transports}

傳輸協定（transport）是 Netron 所使用的線路通訊協定。系統內建四種傳輸協定，皆採選擇性啟用（opt-in）。同一個 `@Service` 類別可以透過任何你綁定的傳輸協定來存取，並使用相同的呼叫慣例與中介軟體（middleware）堆疊。

## 四種傳輸協定 {#the-four-transports}

| 傳輸協定   | 適用情境                                            | 延遲    | 吞吐量     | 串流      |
| ---------- | --------------------------------------------------- | ------- | ---------- | --------- |
| HTTP       | 瀏覽器、REST 整合、反向代理環境                     | 中      | 低–中      | 否        |
| WebSocket  | 瀏覽器訂閱、持久性用戶端工作階段                    | 低      | 高         | 是        |
| TCP        | 叢集內部的服務對服務通訊                            | 最低    | 最高       | 是        |
| Unix       | Sidecar、CLI ↔ 守護行程、低負荷本機 IPC             | 最低    | 最高       | 是        |

## 設定傳輸協定 {#configuring-transports}

請在**啟動之前**於應用程式的 `Netron` 執行個體上註冊傳輸協定。`registerTransportServer` 會儲存伺服器設定；`app.start()` 則會啟動已註冊的接聽器（listener）：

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

`registerTransportServer(name, { name, options })` 接受傳輸協定索引鍵、伺服器標籤以及 `options` 設定物件（`{ host?, port?, path?, … }`）。只有你啟動的傳輸協定才會被綁定。未受限制的已發布服務可透過每一個已綁定的傳輸協定存取。你可以在服務或成員宣告中限制其遠端開放介面：

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

實際生效的開放介面為服務限制與成員限制的交集。省略 `transports` 代表不設限制；`[]` 則會拒絕所有遠端傳輸協定。`ws` 會正規化為 `websocket`。自訂傳輸協定會使用其實作的 `name`，而非接聽器標籤。無效的宣告會在發布期間失敗。限制設定不會啟動接聽器，也不能取代驗證與權限控管。

傳入傳輸協定由伺服器決定。請求標頭或 RPC 引數無法選擇其他傳輸協定身分。HTTP 呼叫與批次請求、持久性方法呼叫以及屬性操作都會強制執行相同的邊界。服務探索、OpenAPI 以及傳回的巢狀服務介面都會顯示對應的開放介面；呼叫已知的服務名稱或定義 ID 並不會繞過此限制。受信任的同程序（in-process）呼叫則維持為本機操作。

如果介面探索因傳輸協定限制而被拒絕，用戶端會收到與未知服務相同的「找不到服務」回應。伺服器會記錄一則包含所請求服務、對等節點 ID 與實際傳入傳輸協定的警告訊息，讓維運人員能在不向呼叫端揭露私有服務的情況下，區分是被拒絕的路由還是缺少的發布項目。

轉發的定義可附帶選用的傳輸協定限制。閘道無法放寬這些限制；來自較舊發布者且缺少這些欄位的定義，則維持不受傳輸協定限制。遠端轉發同時也需要明確的[閘道 ACL](./authentication.md#forwarding-through-a-gateway)。

## 選用時機 {#when-to-choose-what}

### HTTP {#http}

選擇 HTTP 的時機：

- 瀏覽器直接呼叫你的服務。（僅在需要串流或長生命週期工作階段時才使用 WebSocket。）
- 用戶端與伺服器之間存在反向代理（NGINX、Cloud Load Balancer、K8s Ingress）。HTTP/1.1 無須特殊設定即可穿透這些代理。
- 你希望端點能使用 curl 進行除錯。

成本：每次呼叫的 HTTP 框架封裝負荷（約 50–200 µs）。對於由人為觸發的流量幾乎可以忽略；但對於服務對服務的熱路徑（hot path）則影響顯著。

### WebSocket {#websocket}

選擇 WebSocket 的時機：

- 你需要伺服器推送（訂閱、長生命週期事件）。
- 你需要持久性工作階段（每個連線只需執行一次驗證設定，即可在多次呼叫中重複使用）。
- 你希望從瀏覽器端發起呼叫時擁有低單次呼叫負荷。

成本：伺服器上的連線狀態。WebSocket 具有狀態（stateful）；會受到每個 Pod 的連線數上限限制。

### TCP {#tcp}

選擇 TCP 的時機：

- 叢集內部、私有網路後的伺服器對伺服器通訊。
- 你需要盡可能最低的延遲。
- 你不需要經過反向代理（TCP 無法穿透大多數僅支援 HTTP 的代理伺服器）。

成本：每對對等節點之間建立一條持久性 TCP 連線。RPC 呼叫會在該連線上進行多工傳輸（multiplex）；不需要額外的連線池。

### Unix sockets {#unix-sockets}

選擇 Unix 的時機：

- 同一部主機上的兩個程序需要通訊（sidecar 模式、CLI ↔ 守護行程）。
- 你希望透過檔案系統權限實現作業系統層級的存取控制。
- 你希望達成零 TCP/TLS 負荷。

限制：僅限同一部主機使用。Omnitron CLI 即是使用 Unix socket 與本機監督程式（supervisor）通訊。

## 傳輸協定選項 — 共通設定 {#transport-options--common}

所有傳輸協定皆繼承自共用的 `TransportOptions` 基底型別（`netron/transport/types.ts`）。最常用的欄位如下：

| 選項                | 預設值                 | 作用                                            |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | 接聽位置（透過伺服器 `options` 設定）           |
| `host`              | `'0.0.0.0'`（TCP/WS）、`'localhost'`（HTTP） | 要綁定的介面                  |
| `maxPacketSize`     | `16 * 1024 * 1024`（16 MiB） | 傳入封包的硬性上限，於解碼前檢查          |
| `connectTimeout`    | `10_000`               | 用戶端與伺服器端建立傳輸連線及對等節點問候（greeting）的期限 |
| `requestTimeout`    | `5_000`                | 單次請求逾時時間                                |
| `streamTimeout`     | `30_000`               | 閒置串流逾時時間                                |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | Keepalive 設定物件                 |
| `compression`       | `false`                | 啟用訊息壓縮                                    |

特定傳輸協定的選項會疊加於其上：

- **WebSocket** — `maxPayload`、`perMessageDeflate`、`handshakeTimeout`、`protocols`、`pathPrefix`。
- **TCP** — `noDelay`（停用 Nagle 演算法）、`keepAliveDelay`、`allowHalfOpen`。
- **HTTP** — `cors`、`maxRequestSize`（例如 `'10mb'`）、`keepAliveTimeout`、`customRoutes`、`maxAsyncGeneratorItems`、`pathPrefix`。

並**沒有**統一的 `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` 選項 — 這些名稱並不存在；請使用上方列出的實際選項名稱。

## 在 HTTP 與 WebSocket 之間共用請求額度 {#share-a-request-budget-across-http-and-websocket}

每個程序建立一個限制器（limiter），並將同一個物件傳遞給服務相同用戶端的接聽器。同一個用戶端索引鍵在兩種傳輸協定之間共用單一固定時間視窗（fixed window）。該限制器也為所有用戶端維護一個全域固定時間視窗。每個視窗會在第一個被接受的請求到達時開始計時，並在 `windowMs` 過後重設。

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

HTTP 會在讀取請求主體（body）之前先保留一個額度單位。包含 N 個呼叫的批次請求，則會在第一個處理常式（handler）執行前再額外要求 N−1 個單位。如果該批次超過剩餘配額，傳入的請求仍會被計入，且不會執行任何處理常式。開啟 WebSocket 以及發起呼叫或任務各會消耗一個單位。當時間視窗已滿時，已處於處理中（in-flight）的請求仍可完成回應。

預設的索引鍵為遠端 socket 位址。僅當接聽器只能透過受信任的代理伺服器存取，且該代理伺服器會在一般請求與連線升級（upgrade）時覆寫轉發標頭（forwarding headers）時，才應啟用 `trustProxy`。配額耗盡的 HTTP 請求或升級請求會收到 `429` 狀態碼及以秒為單位的 `Retry-After`（`HttpClient` 會將其剖析為 `retryAfterMs`，且不會發出第二次派送）。當單一用戶端視窗與全域視窗同時耗盡時，限制器會在不消耗任一額度的情況下，將該拒絕計入 `clientRefusals` 一次，回報 `limit: maxRequests`，並計算 `resetAt = Math.max(client.resetAt, global.resetAt)`，使 `retryAfter` 涵蓋兩個視窗。

呼叫 `requestLimiter.getStats()` 可在 `totals` 下檢視即時的准許統計：`{ admitted, refunded, clientRefusals, globalRefusals }`（記錄自建立以來或上次呼叫 `destroy()` 後已准許/退還的成本單位與拒絕次數，呼叫 `destroy()` 會將這四個計數器重設為 `0`）。在已建立的 WebSocket 上，呼叫端會收到 Netron 速率限制錯誤。若串流無法傳遞下一個訊框（frame），或對等節點在其拒絕狀態仍待處理時持續傳送資料，連線將以 WebSocket 代碼 1013 關閉。請使用有界限的重連退避（bounded reconnect backoff）來處理此類關閉。位於選用 `whitelist` 中的索引鍵可繞過這兩項上限。各自獨立的守護行程（daemon）會維護彼此獨立的視窗。在傳輸層准許通過之後，仍會套用方法授權檢查。

## 連線數上限與生命週期 {#connection-limits-and-lifecycle}

`Netron` 透過單一連線管理員強制執行 `maxTotalConnections`（預設為 **100**）與 `maxConnectionsPerPeer`（預設為 **10**）。待處理的傳入問候也會佔用連線容量。連出的 HTTP 對等節點控制代碼（handle）同樣計入上限；傳入的 HTTP 請求則使用其傳輸層中介軟體的限制。在從舊版本（該版本中這些設定僅會發出警告）升級之前，請先依據實測的尖峰並行數來設定這些上限。

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` 會回報實際連線數、各對等節點連線數與傳輸位元組總量。當連線中斷、交握（handshake）被拒絕或關閉系統時，會釋放佔用的名額，這也包含從未啟動接聽伺服器的用戶端。

對等節點 ID 是路由識別身分，**並非驗證憑證**。傳入的問候無法取代已連線的身分。請為每個同時運作且經過驗證的主體（principal）使用獨立的 `Netron` 執行個體；在同一部伺服器上重複使用該身分之前，請先中斷舊連線。ID 長度限制為 256 個字元，且不得包含空白字元或控制字元。問候訊息必須在 4096 位元組以內，並在 `connectTimeout` 時間內完成。

Netron 會連同對等節點交握一併管理重新連線。對於其所擁有的 socket，底層原始傳輸協定的重連機制會被停用，以避免彼此競爭的恢復迴圈。停止 Netron 時會取消待處理的交握與重連；較晚返回的結果將會被關閉。

只有當所有已設定的伺服器傳輸協定皆可用且成功啟動時，啟動才會視為成功。如果任何一個接聽器失敗，Netron 會等待其他工廠（factory）結算完成，接著透過與 `stop()` 相同的清理路徑關閉所有已建立的接聽器與連線。延遲完成的工廠不會在失敗的啟動後留下孤立的 socket。WebSocket 的就緒狀態會等待原生接聽器完成，包括主機解析與外部 HTTP 伺服器。綁定錯誤會使啟動遭到拒絕，而不會傳回就緒的配接器（adapter）。在選項中或 `ws://host:0` 位址裡指定連接埠 `0`，會向作業系統請求一個空閒連接埠；它永遠不會選用該協定的預設連接埠。並行呼叫的 `stop()` 會加入該生命週期；在清理程序執行期間，新的 `start()` 或 `connect()` 呼叫將會被拒絕。既有設定仍會保留以供重試。

關閉失敗將會被回報，而不會被視為正常的停止作業。其他資源仍會被釋放；失敗的接聽器會維持註冊狀態，以便 `stop()` 能夠重試。`start()` 無法在清理未完全時遺留的接聽器上宣告就緒。重試之前，請先檢視原始的啟動錯誤以及任何清理錯誤。

持久性 RPC 連線在斷線前會一直保持租用（leased）狀態。連線池大小、閒置清理與連線池心跳（heartbeat）選項，僅適用於直接透過 `connectionManager` 管理的未租用備用連線；它們既不會建立額外的 RPC socket，也不會驅逐原本處於閒置狀態的持久性對等節點。其存活性由傳輸層的 keepalive 機制負責維護。

## TLS {#tls}

Netron 傳輸協定目前並未公開內建的 TLS / `tls` 選項。請在程序前端的負載平衡器、Ingress 或反向代理終止 TLS — HTTP 與 WebSocket 皆可順暢穿透這些架構。若要在主機之間使用 TCP，請透過私有網路或通道（tunnel）執行。

Unix socket 不需要傳輸加密；其存取控制仰賴檔案系統權限。

## 相同服務搭配多種傳輸協定 — 有何差異？ {#same-service-multiple-transports--what-changes}

服務程式碼完全不需要改變。相同的派送邏輯、相同的中介軟體堆疊、相同的錯誤對應。傳輸協定對方法主體（method body）而言是不可見的。

用戶端僅有幾項差異：

- **瀏覽器**只能使用 HTTP 與 WebSocket。
- **串流方法**（傳回 `AsyncIterable<T>`）需要 WS、TCP 或 Unix — HTTP 無法進行串流。
- **WS 連線狀態**會在多次呼叫之間持續保留。初始憑證會在每次調用前重新驗證；權限撤銷與角色變更不會在連線建立時即被凍結。HTTP 則是針對每個請求進行驗證。

## 傳輸註冊表 {#the-transport-registry}

傳輸機制支援可插拔擴充。**每個 `Netron` 執行個體都擁有自己的註冊表**（在建構子中建立 `new TransportRegistry()`），該註冊表會自動註冊 `tcp`、`ws`/`websocket` 與 `unix`。若要加入自訂傳輸機制，請實作傳輸介面並將其註冊**於該執行個體上**：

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

除非該名稱已先完成註冊，否則 `registerTransportServer` 會擲出 `NotFound`，因此這兩次呼叫具有先後順序。

請在每個提供服務的 Netron 執行個體上註冊自訂傳輸機制。該執行個體擁有其專屬的傳輸註冊表。

## 跨執行時期傳輸可用性 {#cross-runtime-transport-availability}

| 執行時期 | HTTP | WebSocket | TCP | Unix |
| -------- | ---- | --------- | --- | ---- |
| Node     | ✓    | ✓         | ✓   | ✓    |
| Bun      | ✓    | ✓         | ✓   | ✓    |
| Deno     | ✓    | ✓         | ✓   | ✓    |
| 瀏覽器   | ✓    | ✓         | —   | —    |

新建的 `Netron` 執行個體已內建 `tcp`、`ws`/`websocket` 與 `unix`。**HTTP 絕對不會自動註冊**——請在啟動 HTTP 伺服器之前，先將其註冊於執行個體上：

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

若在瀏覽器環境中使用，請參閱 [Netron 瀏覽器用戶端](../../frontend/netron/browser.md)。

## HTTP 失敗與截止期限 {#http-failures-and-deadlines}

Titan 與瀏覽器用戶端皆透過相同的 `netron-protocol` 合約解碼 HTTP 錯誤。數值、十進位字串與共用的符號代碼在對等節點（peer）、直接連線以及每個請求提示路徑上皆會保留其類別。未知的應用程式符號會保留於 `details.errorCode` 中，並以 HTTP 失敗狀態作為其類別。請求、關聯性（correlation）與追蹤（trace）標頭在解碼後仍會保留。401/403 拒絕回應絕不應轉變為內部錯誤或可重試的中斷狀況。

請求的截止期限涵蓋回應標頭與主體讀取。每個並行請求都擁有各自的取消控制器；關閉連線會取消所有待處理的請求。透過 `connection.send()` 傳送的有效請求，會將傳輸失敗與遠端拒絕傳遞給呼叫端。逾時代表未收到確認，並不代表遠端異動已被復原。

## 反模式 {#anti-patterns}

- **預設繫結所有四種傳輸機制。** 每個開啟的傳輸機制都是一個連接埠與攻擊面。請僅繫結實際所需的傳輸機制。
- **在服務間的熱門路徑（hot paths）使用 HTTP。** 每次呼叫的訊框封裝（framing）成本會成為主要瓶頸。在叢集內部請使用 TCP 或 WS。
- **為短生命週期用戶端使用 WebSocket。** 短生命週期用戶端在連線、發起單次呼叫並隨即中斷連線時，會不斷重複支付建立連線的成本。此時使用 HTTP 會更單純。
- **將封包上限維持在預設的 16 MiB。** 請將 `maxPacketSize`（以及 HTTP 的 `maxRequestSize`）調降至您的合約實際所需的上限——這能防範在不受信任對等節點傳輸上發生意外的記憶體放大問題。
