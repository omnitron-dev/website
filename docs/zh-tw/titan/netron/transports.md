---
sidebar_position: 2
id: "zh-tw/titan/netron/transports"
slug: "/zh-tw/docs/titan/netron/transports"
title: "傳輸協定"
description: "HTTP、WebSocket、TCP、Unix —— 如何選擇與設定。"
locale: "zh-tw"
canonicalId: "titan/netron/transports"
canonicalSha256: "fc36c063e97b8338"
---

# 傳輸協定 {#transports}

傳輸協定（transport）是 Netron 用來溝通的網路連線協定（wire protocol）。系統內建四種傳輸協定；每種都需明確啟用。同一個 `@Service` 類別可透過你繫結的任何傳輸協定存取，並具備相同的呼叫慣例與相同的中介軟體堆疊。

## 四種傳輸協定 {#the-four-transports}

| 傳輸協定  | 適用場景                                            | 延遲 | 吞吐量 | 串流 |
| --------- | --------------------------------------------------- | ---- | ------ | ---- |
| HTTP      | 瀏覽器、REST 整合、反向代理環境                     | 中   | 低–中  | 否   |
| WebSocket | 瀏覽器訂閱、持續性用戶端工作階段                   | 低   | 高     | 是   |
| TCP       | 叢集內部的服務對服務通訊                           | 最低 | 最高   | 是   |
| Unix      | Sidecar、CLI ↔ 常駐程式、低負荷本機 IPC             | 最低 | 最高   | 是   |

## 設定傳輸協定 {#configuring-transports}

請在**啟動前**於應用程式的 `Netron` 執行個體上註冊傳輸協定。`registerTransportServer` 會儲存伺服器設定；`app.start()` 則會啟動已註冊的接聽程式：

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

`registerTransportServer(name, { name, options })` 接受傳輸協定索引鍵、伺服器標籤以及 `options` 物件（`{ host?, port?, path?, … }`）。只有你啟動的傳輸協定才會進行繫結。未受限制的已發佈服務可透過每個已繫結的傳輸協定存取。你可以在服務或成員宣告處限制其遠端存取介面：

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

實際生效的介面為服務限制與成員限制的交集。省略 `transports` 代表不加限制；`[]` 則拒絕所有遠端傳輸協定。`ws` 會正規化為 `websocket`。自訂傳輸協定使用的是其實作的 `name`，而非接聽程式標籤。無效的宣告會在發佈期間失敗。這些限制不會自動啟動接聽程式，也無法取代驗證與權限控管。

入口傳輸協定由伺服器端決定，請求標頭或 RPC 引數無法選擇其他傳輸協定身分。HTTP 呼叫與批次請求、持續性方法呼叫以及屬性操作都會強制套用相同的邊界。服務探索、OpenAPI 以及回傳的巢狀服務介面都會顯示對應的開放介面；呼叫已知的服務名稱或定義 ID 並不會繞過此限制。受信任的同處理程序呼叫仍維持為本機操作。

若介面探索因傳輸協定限制而遭拒，用戶端會收到與未知服務相同的「找不到服務」回應。伺服器會記錄一則包含所請求服務、對等端 ID 與實際入口傳輸協定的警告，讓維運人員能夠區分是被拒絕的路由還是缺少的發佈項目，同時不向呼叫端揭露私有服務的存在。

轉發的定義可附帶選用的傳輸協定限制。閘道器無法放寬這些限制；來自較舊發佈端且不含這些欄位的定義，則維持不受傳輸協定限制。遠端轉發亦需要明確的[閘道器 ACL](./authentication.md#forwarding-through-a-gateway)。

## 如何選擇適用的傳輸協定 {#when-to-choose-what}

### HTTP {#http}

在以下情況選擇 HTTP：

- 瀏覽器直接呼叫你的服務。（僅在需要串流或長生命週期工作階段時才改用 WebSocket。）
- 用戶端與伺服器之間存在反向代理（NGINX、Cloud Load Balancer、K8s Ingress）。HTTP/1.1 無需特殊設定即可穿越這些代理。
- 你希望擁有能直接用 curl 除錯的端點。

代價：每次呼叫皆會有 HTTP 框架封裝額外負荷（約 50–200 µs）。對於人為觸發的流量可忽略不計；但在服務對服務的高頻熱路徑上則相當顯著。

### WebSocket {#websocket}

在以下情況選擇 WebSocket：

- 你需要伺服器推播（訂閱、長生命週期事件）。
- 你需要持續性工作階段（每個連線僅需進行一次驗證設定，即可在多次呼叫間重複使用）。
- 你希望從瀏覽器端達成低單次呼叫額外負荷。

代價：伺服器端需維護連線狀態。WebSocket 是具狀態的（stateful），因此會受到單一 Pod 連線數上限的限制。

### TCP {#tcp}

在以下情況選擇 TCP：

- 位於私有網路後方、叢集內部的伺服器對伺服器通訊。
- 你需要盡可能最低的延遲。
- 你不需要反向代理（TCP 無法穿越大多數僅支援 HTTP 的代理伺服器）。

代價：每對對等端之間建立一條持續性 TCP 連線。RPC 呼叫會在該連線上進行多工處理，因此不需要額外的連線集區。

### Unix sockets {#unix-sockets}

在以下情況選擇 Unix：

- 同一主機上的兩個處理程序需要通訊（sidecar 模式、CLI ↔ 常駐程式）。
- 你希望透過檔案系統權限實現作業系統層級的存取控制。
- 你希望完全免除 TCP/TLS 額外負荷。

限制：僅限同一主機。Omnitron CLI 即是使用 Unix socket 與本機 supervisor 通訊。

## 傳輸協定選項 —— 通用選項 {#transport-options--common}

所有傳輸協定都繼承自共用的 `TransportOptions` 基底型別（`netron/transport/types.ts`）。最常使用的欄位如下：

| 選項             | 預設值                                      | 作用                                                              |
| ---------------- | ------------------------------------------- | ----------------------------------------------------------------- |
| `port` / `path`  | —                                           | 接聽位置（透過伺服器 `options` 設定）                             |
| `host`           | `'0.0.0.0'` (TCP/WS), `'localhost'` (HTTP)  | 要繫結的網路介面                                                  |
| `maxPacketSize`  | `16 * 1024 * 1024` (16 MiB)                 | 入站封包的硬性上限，於解碼前檢查                                  |
| `connectTimeout` | `10_000`                                    | 用戶端與伺服器端傳輸建立及對等端問候（greeting）的逾時期限        |
| `requestTimeout` | `5_000`                                     | 單次請求逾時時間                                                  |
| `streamTimeout`  | `30_000`                                    | 閒置串流逾時時間                                                  |
| `keepAlive`      | `{ enabled?, interval?, timeout? }`         | Keepalive 設定物件                                                |
| `compression`    | `false`                                     | 啟用訊息壓縮                                                      |

各傳輸協定的專屬選項則疊加於其上：

- **WebSocket** — `maxPayload`、`perMessageDeflate`、`handshakeTimeout`、`protocols`、`pathPrefix`。
- **TCP** — `noDelay`（停用 Nagle 演算法）、`keepAliveDelay`、`allowHalfOpen`。
- **HTTP** — `cors`、`maxRequestSize`（例如 `'10mb'`）、`keepAliveTimeout`、`customRoutes`、`maxAsyncGeneratorItems`、`pathPrefix`。

並**沒有**統一的 `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` 選項 —— 這些名稱並不存在；請使用上述實際的選項名稱。

## 在 HTTP 與 WebSocket 之間共用請求配額 {#share-a-request-budget-across-http-and-websocket}

每個處理程序建立一個限制器，並將同一個物件傳遞給服務同一批用戶端的接聽程式。同一個用戶端索引鍵在兩種傳輸協定之間共用單一固定時間窗；限制器本身對所有用戶端亦設有一個固定時間窗。每個時間窗都在首次接受請求時啟動，並在經過 `windowMs` 後重設。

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

HTTP 會在讀取主體之前先預留 1 個單位。包含 N 個呼叫的批次請求在第一個處理函式執行前，還需要額外 N−1 個單位。若批次請求超過剩餘配額，該入站請求仍會計入次數，且不會執行任何處理函式。開啟 WebSocket 以及發起呼叫或任務各會消耗 1 個單位。當時間窗已滿時，處理中之請求的回應仍可正常完成。

預設索引鍵為遠端 socket 位址。請僅在只能透過受信任代理存取的接聽程式上啟用 `trustProxy`，且該代理必須會覆寫一般請求與連線升級請求上的轉發標頭。配額耗盡的 HTTP 請求或升級請求會收到 `429` 狀態碼以及以秒為單位的 `Retry-After`。在已建立的 WebSocket 上，呼叫端會收到 Netron 速率限制錯誤。無法傳遞下一個訊框的串流，或在拒絕訊息尚未完成處理時仍持續傳送資料的對等端，會以 WebSocket 狀態碼 1013 關閉連線。請搭配具上限的重連退避（backoff）機制來處理該關閉事件。列入選用 `whitelist` 的索引鍵可繞過這兩項上限。彼此獨立的常駐程式會各自維護獨立的時間窗。傳輸層准許通過後，仍會套用方法層級的授權檢查。

## 連線上限與生命週期 {#connection-limits-and-lifecycle}

`Netron` 透過單一連線管理員強制執行 `maxTotalConnections`（預設為 **100**）與 `maxConnectionsPerPeer`（預設為 **10**）。等待中的入站問候（greeting）也會佔用容量。出站 HTTP 對等端控點亦會計入；入站 HTTP 請求則使用其傳輸中介軟體的限制。在從舊版本（過去這些設定僅會發出警告）升級前，請依據實測的尖峰並行數來設定上限。

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` 會回報實際連線數、各對等端連線計數以及傳輸位元組總計。在中斷連線、交握遭拒以及關閉時（包括從未啟動接聽伺服器的用戶端），所佔用的配額都會被釋放。

對等端 ID 僅為路由識別身分，**並非身分驗證**。入站問候無法取代已連線的身分。請為每個並行通過驗證的主體使用獨立的 `Netron` 執行個體；在同一部伺服器上重複使用該身分前，請先中斷舊連線。ID 長度限制為 256 個字元，且不得包含空白或控制字元。問候訊息不得超過 4096 位元組，且必須在 `connectTimeout` 內完成。

Netron 會連同對等端交握一併接管重新連線機制。由它持有的 socket 會停用底層原始傳輸協定的自動重連，以避免相互競爭的復原迴圈。停止 Netron 會取消等待中的交握與重連；延遲完成的結果也會被關閉。

只有在每個已設定的伺服器傳輸協定皆可用且成功啟動時，啟動作業才會成功。若有任何接聽程式失敗，Netron 會等待其他工廠（factory）完成結算，接著透過與 `stop()` 相同的清理路徑關閉所有已建立的接聽程式與連線。延遲完成的工廠不會在啟動失敗後遺留孤立的 socket。WebSocket 就緒狀態會等待原生接聽程式完成，包含主機名稱解析與外部 HTTP 伺服器。繫結錯誤會拒絕啟動，而非回傳就緒的配接器。在選項或 `ws://host:0` 位址中指定連接埠 `0` 時，會向作業系統請求空閒連接埠；絕不會自動選用協定預設埠。並行的 `stop()` 呼叫會併入該清理生命週期；在清理執行期間，新的 `start()` 或 `connect()` 呼叫都會遭到拒絕。原有設定仍會保留，以供重試使用。

關閉失敗會被回報，而非視為正常停止。其他資源仍會照常釋放；失敗的接聽程式會維持註冊狀態，以便 `stop()` 進行重試。`start()` 無法在未完全清理而殘留的接聽程式上宣告就緒。重試前請先檢視原始的啟動錯誤與任何清理錯誤。

持續性 RPC 連線會一直保持租用狀態，直到中斷連線為止。集區大小、閒置清理與集區心跳選項僅適用於直接透過 `connectionManager` 管理的未租用備用連線；它們既不會建立額外的 RPC socket，也不會驅逐原本處於閒置狀態的持續性對等端。該連線的存活檢查由傳輸協定 keepalive 負責。

## TLS {#tls}

Netron 傳輸協定目前尚未提供內建的 TLS/`tls` 選項。請在處理程序前端的負載平衡器、Ingress 或反向代理處終止 TLS —— HTTP 與 WebSocket 都能順暢穿越這些元件。若要在主機之間使用 TCP，請透過私有網路或通道（tunnel）執行。

Unix socket 不需要傳輸加密；其存取控制仰賴檔案系統權限。

## 同一個服務、多種傳輸協定 —— 有什麼差異？ {#same-service-multiple-transports--what-changes}

服務程式碼完全不需更動。分派邏輯相同、中介軟體堆疊相同、錯誤對應也相同。方法主體完全感知不到傳輸協定的差異。

用戶端方面則有幾點差異：

- **瀏覽器**僅能使用 HTTP 與 WebSocket。
- **串流方法**（回傳 `AsyncIterable<T>`）需要 WS、TCP 或 Unix —— HTTP 不支援串流。
- **WS 連線狀態**會在多次呼叫間持續存在。每次呼叫前都會重新驗證初始憑證；憑證撤銷與角色變更不會被凍結在連線建立當下。HTTP 則是針對每個請求獨立驗證。

## 傳輸協定登錄檔 {#the-transport-registry}

傳輸協定具備可外掛擴充性。**每個 `Netron` 執行個體都擁有自己的登錄檔**（於建構函式中執行 `new TransportRegistry()`），該登錄檔會自動註冊 `tcp`、`ws`/`websocket` 與 `unix`。若要新增自訂傳輸協定，請實作傳輸協定介面並將其註冊**在該執行個體上**：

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

若名稱尚未預先註冊，`registerTransportServer` 會擲出 `NotFound`，因此這兩個呼叫具有先後順序。

請在每個提供該自訂傳輸協定服務的 Netron 執行個體上進行註冊。每個執行個體各自擁有其傳輸協定登錄檔。

## 跨執行時期的傳輸可用性 {#cross-runtime-transport-availability}

| 執行時期 | HTTP | WebSocket | TCP | Unix |
| -------- | ---- | --------- | --- | ---- |
| Node     | ✓    | ✓         | ✓   | ✓    |
| Bun      | ✓    | ✓         | ✓   | ✓    |
| Deno     | ✓    | ✓         | ✓   | ✓    |
| 瀏覽器   | ✓    | ✓         | —   | —    |

全新的 `Netron` 執行個體已內建 `tcp`、`ws`/`websocket` 與 `unix`。
**HTTP 絕對不會自動註冊** — 在啟動 HTTP 伺服器之前，必須先在該執行個體上進行註冊：

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

若在瀏覽器環境中，請使用 [Netron 瀏覽器用戶端](../../frontend/netron/browser.md)。

## HTTP 失敗與截止時間 {#http-failures-and-deadlines}

Titan 與瀏覽器用戶端會透過相同的 `netron-protocol` 合約來解碼 HTTP 錯誤。
無論是對等節點、直接連線或個別請求提示（per-request-hint）路徑，
數值、十進位字串與共用符號代碼都會保留其錯誤分類。未知的應用程式符號
會保留在 `details.errorCode` 中，並以 HTTP 失敗狀態作為其分類。請求標頭、
關聯標頭與追蹤標頭在解碼後仍會保留。401/403 拒絕回應不得轉變為內部錯誤或
可重試的服務中斷。

請求截止時間涵蓋回應標頭與主體讀取。每個並行請求都有各自的取消控制器；
關閉連線會取消所有等待中的請求。透過 `connection.send()` 傳送的有效請求，
會將傳輸失敗與遠端拒絕傳遞給呼叫端。逾時僅代表尚未收到確認，並不代表
遠端變更已被復原。

## 反模式 {#anti-patterns}

- **預設繫結全部四種傳輸。** 每個開啟的傳輸都代表一個連接埠與一個攻擊面。
  請僅繫結實際需要的傳輸。
- **在服務間的高頻熱路徑使用 HTTP。** 每次呼叫的訊框封裝成本會成為效能瓶頸。
  請在叢集內部改用 TCP 或 WS。
- **為短生命週期用戶端使用 WebSocket。** 若短生命週期用戶端在連線後只進行一次
  呼叫便斷開，將會反覆支付連線建立的成本。在此情況下使用 HTTP 會更為單純。
- **將封包上限維持在預設的 16 MiB。** 請將 `maxPacketSize`（以及 HTTP 的
  `maxRequestSize`）調降至合約實際所需的大小 — 這能防範不受信任對等節點
  傳輸上的意外記憶體放大攻擊。
