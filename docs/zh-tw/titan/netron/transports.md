---
sidebar_position: 2
id: "zh-tw/titan/netron/transports"
slug: "/zh-tw/docs/titan/netron/transports"
title: "傳輸層"
description: "HTTP、WebSocket、TCP、Unix — 如何選擇與設定。"
locale: "zh-tw"
canonicalId: "titan/netron/transports"
canonicalSha256: "20c1e87cf940b905"
---

# 傳輸層 {#transports}

傳輸層是 Netron 所使用的線路通訊協定。系統內建四種傳輸層，每種皆為選擇性啟用。只要是您已繫結的任何傳輸層，都能存取相同的 `@Service` 類別，並使用相同的呼叫慣例與相同的中介軟體堆疊。

## 四種傳輸層 {#the-four-transports}

| 傳輸層 | 最適用情境 | 延遲 | 吞吐量 | 串流 |
| ------ | ---------- | ---- | ------ | ---- |
| HTTP | 瀏覽器、REST 整合、反向代理環境 | 中 | 低–中 | 否 |
| WebSocket | 瀏覽器訂閱、持續性用戶端工作階段 | 低 | 高 | 是 |
| TCP | 叢集內部的服務對服務通訊 | 最低 | 最高 | 是 |
| Unix | Sidecar、CLI ↔ 守護行程、低開銷本機 IPC | 最低 | 最高 | 是 |

## 設定傳輸層 {#configuring-transports}

請在**啟動之前**於應用程式的 `Netron` 執行個體上註冊傳輸層。`registerTransportServer` 會儲存伺服器設定，而 `app.start()` 則會啟動已註冊的監聽器：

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

`registerTransportServer(name, { name, options })` 接受一個傳輸層鍵值、一個伺服器標籤，以及一個 `options` 物件（`{ host?, port?, path?, … }`）。只有您實際啟動的傳輸層會進行繫結。未受限制的已發布服務可透過每個已繫結的傳輸層進行存取。若要限制其遠端介面，請於服務或成員宣告中設定：

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

實際生效的介面為服務限制與成員限制的交集。省略 `transports` 代表不加限制；設定為 `[]` 則會拒絕所有遠端傳輸層。`ws` 會正規化為 `websocket`。自訂傳輸層會使用其實作中的 `name`，而非監聽器標籤。無效的宣告會在發布期間失敗。這些限制不會啟動監聽器，也不能取代驗證與權限控管。

伺服器會決定入站傳輸層。要求標頭或 RPC 引數無法自行選擇其他傳輸層身分。HTTP 呼叫與批次請求、持續性方法呼叫以及屬性操作都會強制執行相同的邊界。服務探索、OpenAPI 以及回傳的巢狀服務介面都會顯示對應的介面；即使呼叫已知的服務名稱或定義 ID 也無法繞過此限制。受信任的同處理序呼叫仍維持為本機操作。

若介面探索因傳輸層限制而遭到拒絕，用戶端會收到與未知服務相同的「找不到服務」回應。伺服器會記錄一筆包含所請求服務、對等節點 ID 與實際入站傳輸層的警告日誌，讓維運人員能區分遭拒絕的路由與遺失的發布項目，同時不會向呼叫端洩漏私有服務的存在。

轉發的定義可附帶選用的傳輸層限制。閘道器無法放寬這些限制；來自較舊發布者且未包含這些欄位的定義，則不受傳輸層限制。遠端轉發亦需要明確的[閘道器 ACL](./authentication.md#forwarding-through-a-gateway)。

## 選擇時機 {#when-to-choose-what}

### HTTP {#http}

在以下情況下選擇 HTTP：

- 瀏覽器直接呼叫您的服務。（僅在需要串流或長生命週期工作階段時才使用 WebSocket。）
- 用戶端與伺服器之間存在反向代理（NGINX、Cloud Load Balancer、K8s Ingress）。HTTP/1.1 無須特殊設定即可穿透這些代理。
- 您希望端點能透過 curl 進行除錯。

成本：每次呼叫的 HTTP 訊框開銷（約 50–200 µs）。對於人為觸發的流量而言可忽略不計；但對服務對服務的熱路徑而言則相當可觀。在 Node.js 上，`HttpNativeServer` 會將 `AbortController` 繫結至 `res.once('close', ...)`（若用戶端在讀取主體期間中斷連線，會以狀態碼 `499` 結算速率限制器），不經複製直接重複使用無主體的 `Request` 執行個體，並將小型的 HTTP `200` `application/json` `/netron/invoke` 回應（`<= 4096` 個字元，且不含 `content-encoding`）搭配背壓排空直接寫入 `ServerResponse`，而非將其包裝在 Web `ReadableStream` 中。

### WebSocket {#websocket}

在以下情況下選擇 WebSocket：

- 您需要伺服器推播（訂閱、長生命週期事件）。
- 您需要持續性工作階段（每個連線僅需進行一次驗證設定，並在多次呼叫間重複使用）。
- 您希望從瀏覽器端呼叫時能享有較低的單次呼叫開銷。

成本：伺服器上的連線狀態。WebSocket 屬於有狀態通訊協定；每個 Pod 皆適用連線數量上限。

### TCP {#tcp}

在以下情況下選擇 TCP：

- 位於私人網路後方、叢集內部的伺服器對伺服器通訊。
- 您需要盡可能最低的延遲。
- 您不需要反向代理（TCP 無法穿透大多數僅支援 HTTP 的代理伺服器）。

成本：每對對等節點之間建立一條持續性 TCP 連線。RPC 呼叫會在該連線上進行多工處理，因此不需要額外的連線池。

### Unix Socket {#unix-sockets}

在以下情況下選擇 Unix：

- 同一主機上的兩個處理序需要進行通訊（Sidecar 模式、CLI ↔ 守護行程）。
- 您希望透過檔案系統權限來進行作業系統層級的存取控制。
- 您希望達成零 TCP/TLS 開銷。

限制：僅限同一主機。Omnitron CLI 即是使用 Unix socket 與本機監督程式通訊。

## 傳輸層選項 — 通用 {#transport-options--common}

所有傳輸層皆繼承自共用的 `TransportOptions` 基底介面（`netron/transport/types.ts`）。最常使用的欄位如下：

| 選項 | 預設值 | 作用 |
| ---- | ------ | ---- |
| `port` / `path` | — | 監聽位置（透過伺服器的 `options` 設定） |
| `host` | `'0.0.0.0'`（TCP/WS）、`'localhost'`（HTTP） | 要繫結的網路介面 |
| `maxPacketSize` | `16 * 1024 * 1024`（16 MiB） | 入站封包的硬性上限，於解碼前檢查 |
| `connectTimeout` | `10_000` | 用戶端與伺服器端的傳輸層建立及對等節點問候逾時時間 |
| `requestTimeout` | `5_000`（基底）；`HttpNativeServer` 為 `30_000`（設為 `0` 則停用） | 單次請求逾時時間 |
| `streamTimeout` | `30_000` | 閒置串流逾時時間 |
| `keepAlive` | `{ enabled?, interval?, timeout? }` | 保持連線設定物件 |
| `compression` | `false` | 啟用訊息壓縮 |

各傳輸層特有的選項會疊加於上述通用選項之上：

- **WebSocket** — `maxPayload`、`perMessageDeflate`、`handshakeTimeout`、`protocols`、`pathPrefix`。
- **TCP** — `noDelay`（停用 Nagle 演算法）、`keepAliveDelay`、`allowHalfOpen`。
- **HTTP** — `cors`、`maxRequestSize`（例如 `'10mb'`）、`keepAliveTimeout`、`customRoutes`、`maxAsyncGeneratorItems`、`pathPrefix`。

並**不存在**統一的 `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` 選項 — 這些名稱並不存在；請使用上述實際的選項名稱。

## 在 HTTP 與 WebSocket 之間共享請求配額 {#share-a-request-budget-across-http-and-websocket}

每個處理序建立一個限制器，並將相同的物件傳遞給服務同一批用戶端的監聽器。每個用戶端鍵值在兩種傳輸層之間共用同一個固定時間視窗。限制器同時也為所有用戶端維護一個全域固定時間視窗。每個時間視窗皆於接受第一個請求時開始計算，並在經過 `windowMs` 後重設。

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

HTTP 會在讀取請求主體前先保留 1 個配額單位。包含 N 個呼叫的批次請求在第一個處理常式執行前，還需要額外 N−1 個單位。若批次請求超出剩餘配額，該入站請求仍會計入配額消耗，且不會執行任何處理常式。開啟 WebSocket 連線以及發起呼叫或任務，各自會消耗 1 個單位。當時間視窗已滿時，已處於處理中狀態的請求仍可完成並回傳回應。

預設的鍵值為遠端 socket 位址。僅當監聽器只能透過受信任的代理伺服器存取（且該代理會在一般請求與升級請求上覆寫轉發標頭）時，才應啟用 `trustProxy`。配額耗盡的 HTTP 請求或升級請求會收到 `429` 狀態碼與以秒為單位的 `Retry-After` 標頭（`HttpClient` 會將其解析為 `retryAfterMs` 而不會再次派送請求；由於處理常式可能在提交寫入後才回傳 `429`，共用的 `RetryManager` 預設原則要求必須設定 `idempotent: true` 才會自動重試 HTTP `429`）。當每用戶端時間視窗與全域時間視窗同時耗盡時，限制器會在不消耗任一方配額的情況下，將該次拒絕計入 `clientRefusals` 一次、回報 `limit: maxRequests`，並計算 `resetAt = Math.max(client.resetAt, global.resetAt)`，以確保 `retryAfter` 涵蓋兩個時間視窗。

呼叫 `requestLimiter.getStats()` 可檢視 `totals` 下的即時準入統計資料：`{ admitted, refunded, clientRefusals, globalRefusals }`（統計自建立或上次呼叫 `destroy()` 以來所准許／退還的成本單位數與拒絕次數；呼叫 `destroy()` 會將這四個計數器重設為 `0`）。在已建立的 WebSocket 上，呼叫端會收到一個 Netron 速率限制錯誤。無法傳遞下一個訊框的串流，或在拒絕狀態尚未結算時仍持續發送資料的對等節點，將會以 WebSocket 狀態碼 1013 關閉連線。請搭配具上限的重連退避機制來處理該類關閉事件。位於選用 `whitelist` 中的鍵值可繞過上述兩項上限。各自獨立的守護行程會維護互不干擾的獨立時間視窗。方法授權檢查仍會在傳輸層準入通過後執行。

## 連線限制與生命週期 {#connection-limits-and-lifecycle}

`Netron` 透過單一連線管理器強制執行 `maxTotalConnections`（預設為 **100**）與 `maxConnectionsPerPeer`（預設為 **10**）。待處理的入站問候訊息亦會佔用連線容量。出站 HTTP 對等節點控制代碼同樣計入上限；入站 HTTP 請求則使用其傳輸層中介軟體限制。在從僅發出警告的舊版建置升級之前，請先依據實測尖峰並行數設定相關限制。

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` 會回報實際連線數、各對等節點連線數以及傳輸層位元組總量。當發生中斷連線、交握遭拒或系統關閉時（包含從未啟動監聽伺服器的用戶端），佔用的插槽皆會被釋放。

對等節點 ID 是一種路由識別身分，**而非驗證機制**。入站問候訊息無法取代已處於連線狀態的識別身分。請為每個並行且已通過驗證的主體使用獨立的 `Netron` 執行個體；若要在同一伺服器上重複使用其識別身分，請先中斷舊的連線。ID 長度限制為 256 個字元，且不得包含空白字元或控制字元。問候訊息大小必須在 4096 位元組以內，且須於 `connectTimeout` 內完成。

Netron 會連同對等節點交握一起掌管重新連線機制。由其管理的 socket 會停用底層傳輸層的自動重連，以避免相互競爭的復原迴圈。停止 Netron 時會取消待處理的交握與重連動作；延遲完成的結果將會被關閉。

唯有當每個已設定的伺服器傳輸層皆可用且成功啟動時，啟動程序才會視為成功。若有任何監聽器失敗，Netron 會等待其他工廠函式完成結算，接著透過與 `stop()` 相同的清理路徑關閉所有已建立的監聽器與連線。延遲完成的工廠函式無法在失敗的啟動後遺留 socket。WebSocket 就緒狀態會等待原生監聽器準備完成，包含主機解析與外部 HTTP 伺服器。繫結錯誤會直接拒絕啟動，而非回傳一個已就緒的配接器。在選項或 `ws://host:0` 位址中指定連接埠 `0`，代表向作業系統請求一個空閒連接埠，絕不會自動選取通訊協定預設連接埠。並行呼叫的 `stop()` 會加入該生命週期程序；在清理執行期間，新的 `start()` 或 `connect()` 呼叫會遭到拒絕，而設定仍會保留以供重試。

關閉失敗將會被回報，而非被視為正常停止。其他資源仍會被釋放；失敗的監聽器會維持註冊狀態，以便 `stop()` 進行重試。若先前清理不完整而遺留監聽器，`start()` 無法宣告已就緒。重試前請先檢查原始的啟動錯誤與任何清理錯誤。

持續性 RPC 連線會維持租用狀態直到中斷連線。連線池大小、閒置清理與連線池心跳偵測選項僅適用於直接透過 `connectionManager` 管理的未租用備用連線；這些選項既不會建立額外的 RPC socket，也不會驅逐原本處於閒置狀態的持續性對等節點。`ConnectionManager` 會在簽出／取得／錯誤／關閉時取消過時的健康狀態探測、序列化傳輸層關閉作業（在 `stop()` 中等待正在關閉的連線）、於 `connection:idle` 後重新檢查閒置候選連線，並隔離監聽器例外狀況。當沒有額外監聽器時，`BaseConnection` 會將解碼後的二進位封包直接交給唯一的 `BinaryTransportAdapter` → `RemotePeer` 監聽器，無須重新編碼；同時只要有註冊額外監聽器，仍會依序派送 `'packet'` / `'message'` 事件。傳輸層的保持連線（keepalive）機制會自行負責其存活性偵測。

## TLS {#tls}

Netron 傳輸層目前尚未提供內建的 TLS/`tls` 選項。請在行程前端的負載平衡器、Ingress 或反向代理上終止 TLS——HTTP 與 WebSocket 都能順暢穿透這些代理。若要在主機之間使用 TCP，請透過私有網路或通道（tunnel）執行。

Unix Socket 不需要傳輸加密；其存取控制由檔案系統權限負責。

## 相同服務、多種傳輸協定——有哪些差異？ {#same-service-multiple-transports--what-changes}

服務程式碼完全不需更動。分派邏輯相同、中介軟體堆疊相同、錯誤對應也相同。方法本體完全感知不到底層使用的是哪種傳輸協定。

用戶端則有幾項差異：

- **瀏覽器**只能使用 HTTP 與 WebSocket。
- **串流方法**（回傳 `AsyncIterable<T>`）需要 WS、TCP 或 Unix——HTTP 無法進行串流。
- **WS 連線狀態**會在多次呼叫之間持續保留。初始憑證會在每次呼叫前重新驗證；憑證撤銷與角色變更並不會在建立連線時就固定不變。HTTP 則是針對每個請求個別進行驗證。

## 傳輸層登錄表 {#the-transport-registry}

傳輸協定是可插拔的。**每個 `Netron` 執行個體都擁有自己的登錄表**（在建構子中建立 `new TransportRegistry()`），並會自動登錄 `tcp`、`ws`/`websocket` 與 `unix`。若要新增自訂傳輸協定，請實作傳輸層介面並將其登錄**在該執行個體上**：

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

若該名稱尚未先行登錄，`registerTransportServer` 會擲出 `NotFound` 錯誤，因此這兩次呼叫具有順序性。

請在每個提供該傳輸服務的 Netron 執行個體上登錄自訂傳輸協定。每個執行個體各自擁有其傳輸層登錄表。

## 跨執行時期的傳輸協定可用性 {#cross-runtime-transport-availability}

| 執行時期 | HTTP | WebSocket | TCP | Unix |
| -------- | ---- | --------- | --- | ---- |
| Node     | ✓    | ✓         | ✓   | ✓    |
| Bun      | ✓    | ✓         | ✓   | ✓    |
| Deno     | ✓    | ✓         | ✓   | ✓    |
| 瀏覽器   | ✓    | ✓         | —   | —    |

全新建立的 `Netron` 執行個體已經內建登錄了 `tcp`、`ws`/`websocket` 與 `unix`。**HTTP 絕不會自動登錄**——請在啟動 HTTP 伺服器之前，先將其登錄至該執行個體：

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

針對瀏覽器環境，請使用 [Netron 瀏覽器用戶端](../../frontend/netron/browser.md)。

## HTTP 失敗處理與截止時間 {#http-failures-and-deadlines}

Titan 與瀏覽器用戶端會透過相同的 `netron-protocol` 合約來解碼 HTTP 錯誤。無論是在對等節點（peer）、直接連線還是個別請求提示（per-request-hint）的路徑上，數值、十進位字串與共用符號代碼都會保留其錯誤類別。未知的應用程式符號會保留在 `details.errorCode` 中，並以 HTTP 失敗狀態作為其類別。請求、關聯（correlation）與追蹤（trace）標頭在解碼後仍會保留。401/403 拒絕回應絕不可被轉換為內部錯誤或可重試的中斷故障。

請求的截止時間涵蓋回應標頭與本文（body）的讀取消耗。在 HTTP 伺服器上，實際生效的呼叫截止時間為 `requestTimeout` 與呼叫端 `hints.timeout` 兩者中較小的正值（上限為 `2_147_483_647` 毫秒；`requestTimeout: 0` 會停用伺服器上限，但呼叫端傳入的正值提示依然適用）。循序批次項目會各自從批次開始時起算截止時間，並在逾時的前一個項目進行清理回退（unwind）時維持原有順序。快速路徑（fast-path）與中介軟體呼叫都會在 `getCurrentInvocationContext()` 與 `NetronMiddlewareContext` 上公開 `signal`（`AbortSignal`）與 `deadline`（本機 `performance.now()` 時鐘），並在中介軟體、處理常式及非同步產生器（async-generator）的 yield 前後檢查取消狀態；遭到中斷的處理常式會繼續保留在 `finishing` 中追蹤，讓 `HttpServer.drain()` 等待它們完成（直到耗盡逾時為止）。Node 的 Netron HTTP 用戶端（`HttpTransportClient`、`HttpConnection`、`HttpRemotePeer`）會自動繼承父呼叫的 `signal`/`deadline`，在網路傳輸時僅傳送剩餘的相對 `hints.timeout`，並對 `/netron/invoke` 的 POST 請求強制執行 `redirect: 'error'`。每個並行請求都有自己專屬的取消控制器；關閉連線將會取消所有待處理的請求。透過 `connection.send()` 傳送的有效請求會將傳輸失敗與遠端拒絕傳遞回呼叫端。逾時僅代表尚未收到確認回應，並不代表遠端狀態變更已被復原。

## 反模式 {#anti-patterns}

- **預設繫結全部四種傳輸協定。** 每開啟一種傳輸協定就多一個連接埠與攻擊面。請僅繫結實際需要的傳輸協定。
- **在服務間的高頻熱路徑上使用 HTTP。** 每次呼叫的訊框（framing）封裝成本會佔據主導地位。在叢集內部請改用 TCP 或 WS。
- **為短生命週期的用戶端使用 WebSocket。** 建立連線、執行一次呼叫隨即中斷連線的短生命週期用戶端，會一再重複支付建立連線的額外開銷。使用 HTTP 會更簡單。
- **將封包上限維持在預設的 16 MiB。** 請將 `maxPacketSize`（以及 HTTP 的 `maxRequestSize`）調降至符合您合約實際需求的大小——這有助於防範在未受信任的對等節點傳輸上發生非預期的記憶體放大（memory amplification）。
