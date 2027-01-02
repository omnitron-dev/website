---
sidebar_position: 2
id: "zh-tw/titan/netron/transports"
slug: "/zh-tw/docs/titan/netron/transports"
title: "傳輸協定"
description: "HTTP、WebSocket、TCP、Unix — 如何選擇與設定。"
locale: "zh-tw"
canonicalId: "titan/netron/transports"
canonicalSha256: "fda5b2ac3cad52a5"
---

# 傳輸協定 {#transports}

傳輸協定（transport）是 Netron 所使用的線路通訊協定。系統內建四種傳輸協定，每種皆為選用啟用（opt-in）。同一個 `@Service` 類別可透過你繫結的任意傳輸協定存取，並具備相同的呼叫慣例、呼叫授權與錯誤對應（HTTP 還會額外執行 `MiddlewarePipeline`）。

## 四種傳輸協定 {#the-four-transports}

| 傳輸協定   | 最適合場景                                          | 延遲   | 吞吐量   | 串流 |
| ---------- | --------------------------------------------------- | ------ | -------- | ---- |
| HTTP       | 瀏覽器、REST 整合、反向代理環境                     | 中     | 低至中   | 否   |
| WebSocket  | 瀏覽器訂閱、持續性用戶端連線階段                    | 低     | 高       | 是   |
| TCP        | 叢集內部的服務對服務通訊                            | 最低   | 最高     | 是   |
| Unix       | Sidecar、CLI ↔ 常駐程式、低負荷本機 IPC             | 最低   | 最高     | 是   |

## 設定傳輸協定 {#configuring-transports}

請在**啟動前**於應用程式的 `Netron` 執行個體上註冊傳輸協定。`registerTransportServer` 會儲存伺服器設定；`app.start()` 則會啟動已註冊的接聽器：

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

`registerTransportServer(name, { name, options })` 接收一個傳輸協定鍵值、一個伺服器標籤，以及一個 `options` 設定物件（`{ host?, port?, path?, … }`）。只有你啟動的傳輸協定才會進行繫結。未受限制的已發佈服務可透過每一個已繫結的傳輸協定存取。你可以在服務或成員宣告處限制其遠端公開範圍：

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

實際生效的公開範圍為服務限制與成員限制的交集。省略 `transports` 不會新增任何限制；`[]` 則會拒絕所有遠端傳輸協定。`ws` 會正規化為 `websocket`。自訂傳輸協定使用的是其實作的 `name`，而非接聽器標籤。無效的宣告會在發佈期間失敗。這些限制不會啟動接聽器，也不能取代驗證與權限控管。

進入（ingress）傳輸協定由伺服器端決定。請求標頭或 RPC 引數無法選擇其他傳輸協定身分。HTTP 呼叫與批次請求、持續性方法呼叫以及屬性操作都會強制執行相同的邊界。服務探索（Discovery）、OpenAPI 與回傳的巢狀服務介面皆會顯示對應的公開範圍；呼叫已知的服務名稱或定義 ID 也無法繞過此限制。受信任的行程內（in-process）呼叫則維持為本機操作。

若介面探索因傳輸協定限制而遭拒，用戶端會收到與未知服務相同的「找不到服務」回應。伺服器會記錄一則包含所請求服務、對等端 ID 與實際進入傳輸協定的警告日誌，讓維運人員能夠區分是被拒絕的路由還是遺漏發佈的服務，同時不會向呼叫端洩漏私有服務的資訊。

轉發的定義可攜帶選用的傳輸協定限制。閘道無法放寬這些限制；來自較舊發佈者且不含這些欄位的定義，則維持不受傳輸協定限制。遠端轉發同時也需要明確的[閘道 ACL](./authentication.md#forwarding-through-a-gateway)。

## 如何選擇傳輸協定 {#when-to-choose-what}

### HTTP {#http}

在以下情況選擇 HTTP：

- 瀏覽器直接呼叫你的服務。（只有在需要串流或長生命週期連線階段時才使用 WebSocket。）
- 用戶端與伺服器之間存在反向代理（NGINX、雲端負載平衡器、K8s Ingress）。HTTP/1.1 無需特殊設定即可穿透這些代理。
- 你需要可直接用 curl 偵錯的端點。

成本：每次呼叫皆有 HTTP 框架封裝負荷（約 50–200 µs）。對於人為觸發的流量幾乎可忽略；但對服務對服務的熱路徑（hot path）影響顯著。在 Node.js 上，`HttpNativeServer` 會將 `AbortController` 繫結至 `res.once('close', ...)`（若用戶端在讀取主體期間中斷連線，會以狀態碼 `499` 結算速率限制器），不經複製即重複使用無主體的 `Request` 執行個體，並將小型的 HTTP `200` `application/json` `/netron/invoke` 回覆（`<= 4096` 字元且無 `content-encoding`）搭配背壓排空（backpressure draining）直接寫入 `ServerResponse`，而非將其包裝在 Web `ReadableStream` 中。

### WebSocket {#websocket}

在以下情況選擇 WebSocket：

- 你需要伺服器推播（訂閱、長生命週期事件）。
- 你需要持續性連線階段（每個連線僅需進行一次驗證設定，即可在多次呼叫中重複使用）。
- 你希望從瀏覽器發起呼叫時擁有低單次呼叫負荷。

成本：伺服器端需維護連線狀態。WebSocket 屬於有狀態協定，會受到每個 Pod 的連線數上限限制。

### TCP {#tcp}

在以下情況選擇 TCP：

- 位於私有網路後方、叢集內部的伺服器對伺服器通訊。
- 你需要盡可能低的延遲。
- 你不需要反向代理（TCP 無法穿透大多數僅支援 HTTP 的代理伺服器）。

成本：每對對等端之間建立一條持續性 TCP 連線。RPC 呼叫會在該連線上多工處理，不需要額外的連線集區。

### Unix sockets {#unix-sockets}

在以下情況選擇 Unix：

- 同一主機上的兩個行程需要通訊（sidecar 模式、CLI ↔ 常駐程式）。
- 你希望透過檔案系統權限實現作業系統層級的存取控制。
- 你希望達到零 TCP/TLS 負荷。

限制：僅限同一主機使用。Omnitron CLI 即是使用 Unix socket 與本機監督程式（supervisor）通訊。

## 傳輸協定選項 — 通用 {#transport-options--common}

所有傳輸協定皆繼承共用的 `TransportOptions` 基底（`netron/transport/types.ts`）。最常用的欄位如下：

| 選項                | 預設值                 | 效果                                            |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path`     | —                      | 接聽位置（透過伺服器的 `options` 設定）         |
| `host`              | `'0.0.0.0'` (TCP/WS)、`'localhost'` (HTTP) | 要繫結的介面                      |
| `maxPacketSize`     | `16 * 1024 * 1024` (16 MiB) | 傳入封包的硬性上限，於解碼前檢查             |
| `connectTimeout`    | `10_000`               | 傳輸連線建立與對等端問候（greeting）的截止時間，適用於用戶端與伺服器端 |
| `requestTimeout`    | `5_000` (基底)；`HttpNativeServer` 上為 `30_000` (`0` 表示停用) | 單次請求逾時 |
| `streamTimeout`     | `60_000` (於 `NetronOptions`) | 閒置串流逾時（`NetronReadableStream` 讀取 `NetronOptions.streamTimeout`，而非個別傳輸協定的 `TransportOptions`） |
| `keepAlive`         | `{ enabled?, interval?, timeout? }` | Keepalive 設定物件               |
| `compression`       | `false`                | 啟用訊息壓縮                                    |

特定傳輸協定的選項會疊加於其上：

- **WebSocket** — `maxPayload`、`perMessageDeflate`、`handshakeTimeout`、`protocols`、`pathPrefix`。
- **TCP** — `noDelay`（停用 Nagle 演算法）、`keepAliveDelay`、`allowHalfOpen`。
- **HTTP** — `cors`、`maxRequestSize`（例如 `'10mb'`）、`keepAliveTimeout`、`customRoutes`、`maxAsyncGeneratorItems`、`pathPrefix`。

系統中**沒有**統一的 `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` 選項 —— 這些名稱並不存在；請使用上述實際的選項名稱。

## 在 HTTP 與 WebSocket 之間共用請求配額 {#share-a-request-budget-across-http-and-websocket}

每個行程建立一個限制器，並將同一個物件傳遞給服務相同用戶端的接聽器。單一用戶端鍵值在兩種傳輸協定之間共用同一個固定視窗（fixed window）。該限制器也為所有用戶端維護一個全域固定視窗。每個視窗皆於接受第一個請求時開始計時，並在 `windowMs` 後重設。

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

HTTP 會在讀取請求主體前先保留 1 個單位。包含 N 次呼叫的批次請求，則會在第一個處理常式執行前額外需要 N−1 個單位。若批次大小超過剩餘配額，該進入請求仍會計入配額中，且不會執行任何處理常式。開啟 WebSocket 連線以及發起呼叫或任務，各自都會消耗 1 個單位。當視窗已滿時，已處於處理中（in-flight）的請求其回應仍可正常完成。

預設的鍵值為遠端 socket 位址。請僅在只能透過受信任代理存取、且該代理會在一般請求與升級（upgrade）請求上覆寫轉發標頭的接聽器上啟用 `trustProxy`。配額耗盡的 HTTP 請求或升級請求會收到 `429` 狀態碼以及以秒為單位的 `Retry-After`（`HttpClient` 會將其剖析為 `retryAfterMs` 而不會發送第二次派送；共用的 `RetryManager` 預設原則要求必須設定 `idempotent: true` 才會自動重試 HTTP `429`，因為處理常式有可能在提交寫入後才回傳 `429`）。當個別用戶端視窗與全域視窗同時耗盡時，限制器會將該次拒絕計入 `clientRefusals` 一次而不扣減任一配額，回報 `limit: maxRequests`，並計算 `resetAt = Math.max(client.resetAt, global.resetAt)` 以確保 `retryAfter` 涵蓋兩個視窗。

呼叫 `requestLimiter.getStats()` 可在 `totals` 下檢查即時准入統計總數：`{ admitted, refunded, clientRefusals, globalRefusals }`（統計自建立或上次呼叫 `destroy()` 以來所准入／退還的成本單位與拒絕次數，`destroy()` 會將這四個計數器全部重設為 `0`）。在已建立的 WebSocket 連線上，呼叫端會收到 Netron 速率限制錯誤。無法傳遞下一個訊框（frame）的串流，或是當拒絕回應仍在擱置時仍持續發送訊息的對等端，將會以 WebSocket 狀態碼 1013 關閉連線。處理此類關閉時請採用有上限的重新連線退避（bounded reconnect backoff）。列於選用 `whitelist` 中的鍵值會繞過這兩項上限。彼此獨立的常駐程式行程各自維護獨立的視窗。在通過傳輸層准入後，仍會套用方法授權檢查。

## 連線限制與生命週期 {#connection-limits-and-lifecycle}

`Netron` 透過單一連線管理器強制執行 `maxTotalConnections`（預設為 **100**）與 `maxConnectionsPerPeer`（預設為 **10**）。待處理的連入問候訊息（greeting）會佔用容量。對外連線的 HTTP 對等端點（peer）控制代碼也會計入；連入的 HTTP 請求則使用其傳輸中介軟體的限制。在從僅對這些設定發出警告的舊版組建升級之前，請先依據實測的峰值並行數來設定限制。

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` 會回報實際連線數、每個對等端點的連線數與傳輸位元組總計。在中斷連線、交握（handshake）遭拒以及關閉時（包含從未啟動監聽伺服器的用戶端），連線配額（slot）都會被釋放。

對等端點 ID 是路由識別碼，**而非驗證**。連入的問候訊息無法取代已經連線的識別身分。請為每個並行驗證的主體（principal）使用獨立的 `Netron` 執行個體；在同一個伺服器上重複使用其識別身分之前，請先中斷舊的連線。ID 上限為 256 個字元，且不得包含空白或控制字元。問候訊息必須在 4096 位元組以內，並在 `connectTimeout` 時間內完成。

Netron 會連同對等端點交握一起掌管重新連線。對於其擁有的 socket，原始傳輸層的重新連線會被停用，以防止彼此競爭的復原迴圈。停止 Netron 會取消待處理的交握與重新連線；延遲傳回的結果則會被關閉。

唯有在所有已設定的伺服器傳輸層都可用且已啟動時，啟動才會成功。若有任何監聽器失敗，Netron 會等待其他工廠函式（factory）穩定下來，接著透過與 `stop()` 相同的清理路徑關閉所有已建立的監聽器與連線。延遲完成的工廠函式無法在失敗的啟動之後遺留任何 socket。WebSocket 的就緒狀態會等待原生監聽器完成，包含主機名稱解析與外部 HTTP 伺服器。繫結錯誤會拒絕啟動，而非回傳就緒的配接器（adapter）。無論是在選項中或 `ws://host:0` 位址中指定連接埠 `0`，皆會向作業系統請求一個空閒的連接埠；它永遠不會選用通訊協定的預設連接埠。並行呼叫的 `stop()` 會加入該生命週期；在清理執行期間，新的 `start()` 或 `connect()` 會遭到拒絕。原有設定會保留以供重試。

關閉失敗會被回報，而不會被視為正常停止。其他資源仍會被釋放；失敗的監聽器會保持註冊狀態，以便 `stop()` 可以重試。對於未完整清理所遺留的監聽器，`start()` 無法宣告就緒。在重試之前，請先檢查原始的啟動錯誤以及任何清理錯誤。

持續性 RPC 連線會保持租用狀態直到中斷連線為止。連線池大小、閒置清理與連線池心跳（heartbeat）選項僅適用於直接透過 `connectionManager` 管理的未租用備用連線；它們既不會建立額外的 RPC socket，也不會驅逐處於閒置狀態的持續性對等端點。`ConnectionManager` 會在簽出（checkout）／取得（acquire）／發生錯誤／關閉時取消過時的健康狀態探測、序列化傳輸關閉操作（在 `stop()` 中等待正在關閉的連線）、在 `connection:idle` 之後重新檢查閒置候選連線，並隔離監聽器例外狀況。`BaseConnection` 會將解碼後的二進位封包直接交給唯一的 `BinaryTransportAdapter` → `RemotePeer` 監聽器，無須重新編碼；同時只要有註冊額外的監聽器，仍會依序傳遞 `'packet'` / `'message'` 事件。傳輸層的保持連線（keepalive）機制會自行負責其存活性（liveness）。

## TLS {#tls}

Netron 傳輸層目前未公開內建的 TLS/`tls` 選項。請在處理程序前端的負載平衡器、Ingress 或反向代理伺服器終止 TLS —— HTTP 與 WebSocket 皆可順暢穿透這些設備。若為主機之間的 TCP 通訊，請透過私人網路或通道（tunnel）執行。

Unix socket 不需要傳輸加密；其存取控制由檔案系統權限負責。

## 相同服務，多種傳輸層 —— 有何差異？ {#same-service-multiple-transports--what-changes}

服務程式碼完全不需變更。分派邏輯相同、呼叫授權相同，錯誤對應也相同（HTTP 會額外執行 `MiddlewarePipeline`）。傳輸層對方法主體而言是完全透明的。

用戶端有幾項差異：

- **瀏覽器**只能使用 HTTP 與 WebSocket。
- **串流方法**（回傳 `AsyncIterable<T>`）需要 WS、TCP 或 Unix —— HTTP 無法進行串流。
- **WS 連線狀態**會在多次呼叫之間持續保留。初始憑證會在每次呼叫前重新驗證；權限撤銷與角色變更不會在連線建立時就被凍結。HTTP 則針對每個請求進行驗證。

## 傳輸層登錄表 {#the-transport-registry}

傳輸層採用可插拔設計。**每個 `Netron` 執行個體都擁有自己的登錄表**（於建構函式中執行 `new TransportRegistry()`），其中會自動註冊 `tcp`、`ws`/`websocket` 與 `unix`。若要新增自訂傳輸層，請實作傳輸層介面並將其註冊**在該執行個體上**：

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

除非先註冊了該名稱，否則 `registerTransportServer` 會擲回 `NotFound`，因此這兩次呼叫具有先後順序。

請在每個提供自訂傳輸層服務的 Netron 執行個體上進行註冊。傳輸層登錄表歸各執行個體所有。

## 跨執行時期的傳輸層可用性 {#cross-runtime-transport-availability}

| 執行時期 | HTTP | WebSocket | TCP | Unix |
| -------- | ---- | --------- | --- | ---- |
| Node     | ✓    | ✓         | ✓   | ✓    |
| Bun      | ✓    | ✓         | ✓   | ✓    |
| Deno     | ✓    | ✓         | ✓   | ✓    |
| 瀏覽器   | ✓    | ✓         | —   | —    |

新建的 `Netron` 執行個體已內建 `tcp`、`ws`/`websocket` 與 `unix`。**HTTP 絕不會自動註冊** —— 在啟動 HTTP 伺服器之前，請先將其註冊至該執行個體：

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

若要在瀏覽器中使用，請參閱[Netron 瀏覽器用戶端](../../frontend/netron/browser.md)。

## HTTP 失敗處理與期限 {#http-failures-and-deadlines}

Titan 與瀏覽器用戶端皆透過相同的 `netron-protocol` 合約解碼 HTTP 錯誤。數值、十進位字串與共用的符號錯誤碼，在對等端點、直接連線與單次請求提示（per-request-hint）路徑上都會保留其類別。未知的應用程式符號會保留在 `details.errorCode` 中，並以 HTTP 失敗狀態碼作為類別。請求、關聯（correlation）與追蹤（trace）標頭在解碼後仍會保留。401/403 拒絕回應絕不可被轉換為內部錯誤或可重試的服務中斷。

請求期限（deadline）涵蓋回應標頭與主體（body）的讀取過程。在 HTTP 伺服器上，有效的呼叫期限取 `requestTimeout` 與呼叫端 `hints.timeout` 兩者中較小的正值（上限為 `2_147_483_647` ms；設定 `requestTimeout: 0` 可停用伺服器上限，同時正值的呼叫端提示仍會生效）。循序批次項目各自從批次開始時計算其期限，並在前一個項目逾時退回（unwind）期間維持順序。快速路徑（fast-path）與中介軟體呼叫皆會在 `getCurrentInvocationContext()` 與 `NetronMiddlewareContext` 上公開 `signal`（`AbortSignal`）與 `deadline`（本地 `performance.now()` 時鐘），並在中介軟體、處理常式（handler）與非同步產生器產出（yield）前後檢查取消狀態；遭中斷的處理常式會持續在 `finishing` 中追蹤，以便 `HttpServer.drain()` 等待它們完成（最多至排空逾時時間）。Node Netron HTTP 用戶端（`HttpTransportClient`、`HttpConnection`、`HttpRemotePeer`）會自動繼承父呼叫的 `signal`/`deadline`，在網路傳輸上僅傳送剩餘的相對 `hints.timeout`，並對 `/netron/invoke` 的 POST 請求強制執行 `redirect: 'error'`。每個並行請求都有自己專屬的取消控制器；關閉連線會取消所有待處理的請求。透過 `connection.send()` 傳送的有效請求，會將傳輸失敗與遠端拒絕回應傳遞給其呼叫端。逾時僅代表未收到確認，並不代表遠端的變更已被復原。

## 反模式 {#anti-patterns}

- **預設繫結全部四種傳輸層。** 每個開啟的傳輸層都是一個連接埠與一個攻擊面。請僅繫結實際需要的傳輸層。
- **在服務對服務的熱門路徑（hot path）中使用 HTTP。** 每次呼叫的訊框（framing）開銷會佔據主導地位。在叢集內部請使用 TCP 或 WS。
- **對短生命週期用戶端使用 WebSocket。** 連線後僅進行一次呼叫即中斷連線的短生命週期用戶端，會一再付出建立連線的成本。此時使用 HTTP 會更簡單。
- **將封包上限維持在預設的 16 MiB。** 請將 `maxPacketSize`（以及 HTTP 的 `maxRequestSize`）調降至合約實際所需的大小 —— 這能防範不受信任對等端點傳輸上的意外記憶體放大問題。
