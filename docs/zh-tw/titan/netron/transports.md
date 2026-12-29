---
sidebar_position: 2
id: "zh-tw/titan/netron/transports"
slug: "/zh-tw/docs/titan/netron/transports"
title: "傳輸層"
description: "HTTP、WebSocket、TCP、Unix —— 如何選擇與設定。"
locale: "zh-tw"
canonicalId: "titan/netron/transports"
canonicalSha256: "7fab247f93d7e835"
---

# 傳輸層 {#transports}

傳輸層（transport）是 Netron 用於通訊的網路協定。系統內建四種傳輸層，各自皆為選擇性啟用。同一個 `@Service` 類別可透過您繫結的任一傳輸層存取，並採用相同的呼叫慣例與中介軟體堆疊。

## 四種傳輸方式 {#the-four-transports}

| 傳輸方式 | 最適合的情境 | 延遲 | 吞吐量 | 串流 |
| ---------- | --------------------------------------------------- | ------- | ---------- | --------- |
| HTTP | 瀏覽器、REST 整合、反向代理環境 | 中 | 低至中 | 否 |
| WebSocket | 瀏覽器訂閱、持續性用戶端工作階段 | 低 | 高 | 是 |
| TCP | 叢集內部的服務對服務通訊 | 最低 | 最高 | 是 |
| Unix | Sidecar、CLI ↔ 常駐程式、低開銷本機 IPC | 最低 | 最高 | 是 |

## 設定傳輸層 {#configuring-transports}

請在應用程式**啟動之前**，於應用程式的 `Netron` 執行個體上註冊傳輸層。`registerTransportServer` 會儲存伺服器組態；`app.start()` 則會啟動已註冊的監聽器：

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

`registerTransportServer(name, { name, options })` 接受傳輸層鍵值、伺服器標籤與 `options` 物件（`{ host?, port?, path?, … }`）。只有您啟動的傳輸層會被繫結。未受限制的已發佈服務可透過每一個已繫結的傳輸層存取。若要限制其遠端存取範圍，請在服務或成員宣告處設定：

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

實際生效的存取範圍是服務與成員限制的交集。省略 `transports` 表示不加限制；`[]` 則拒絕所有遠端傳輸層。`ws` 會正規化為 `websocket`。自訂傳輸層會使用其實作的 `name`，而非監聽器標籤。無效的宣告會在發佈期間失敗。限制設定不會啟動監聽器，也不能取代驗證與權限控管。

進入的傳輸層由伺服器決定。請求標頭或 RPC 引數無法選擇其他傳輸層身分。HTTP 呼叫與批次請求、持續性方法呼叫以及屬性操作都會強制執行相同的邊界。探索、OpenAPI 以及傳回的巢狀服務介面都會顯示對應的存取範圍；呼叫已知的服務名稱或定義 ID 也無法繞過此限制。受信任的同處理程序呼叫仍維持為本機操作。

若介面探索因傳輸層限制而遭拒，用戶端會收到與未知服務相同的「找不到服務」回應。伺服器會記錄一則警告，包含請求的服務、對等端 ID 與實際進入的傳輸層，讓維運人員能夠區分遭拒的路由與遺漏的發佈，同時不向呼叫端揭露私有服務的存在。

轉發的定義可附帶選用的傳輸層限制。閘道器無法放寬這些限制；來自較舊發佈端、不含這些欄位的定義則維持不受傳輸層限制。遠端轉發同時也需要明確設定[閘道器 ACL](./authentication.md#forwarding-through-a-gateway)。

## 如何選擇傳輸方式 {#when-to-choose-what}

### HTTP {#http}

適合選擇 HTTP 的情境：

- 瀏覽器直接呼叫您的服務。（僅在需要串流或長生命週期工作階段時才使用 WebSocket。）
- 用戶端與伺服器之間存在反向代理（NGINX、Cloud Load Balancer、K8s Ingress）。HTTP/1.1 不需額外設定即可穿透這些代理。
- 您希望端點能直接使用 curl 進行除錯。

代價：每次呼叫會有 HTTP 框架封裝的開銷（約 50–200 µs）。對於人為操作產生的流量幾乎可以忽略；但對服務間的高頻熱路徑則影響顯著。在 Node.js 上，`HttpNativeServer` 會將較小的 HTTP `200` `application/json` `/netron/invoke` 回應（`<= 4096` 個字元且不含 `content-encoding`）直接寫入 `ServerResponse` 並處理背壓排空，而非將其包裝在 Web `ReadableStream` 中。

### WebSocket {#websocket}

適合選擇 WebSocket 的情境：

- 您需要伺服器推播（訂閱、長生命週期事件）。
- 您需要持續性工作階段（每次連線僅需進行一次驗證設定，即可在多次呼叫間重複使用）。
- 您希望從瀏覽器發起呼叫時擁有較低的單次呼叫開銷。

代價：伺服器端需維護連線狀態。WebSocket 屬於有狀態連線，因此會受到每個 Pod 的連線數上限限制。

### TCP {#tcp}

適合選擇 TCP 的情境：

- 在私有網路後方、叢集內部的伺服器對伺服器通訊。
- 您需要盡可能低的延遲。
- 您不需要反向代理（TCP 無法穿透大多數僅支援 HTTP 的代理伺服器）。

代價：每對對等端之間需維持一條持續性 TCP 連線。RPC 呼叫會在該連線上進行多工傳輸，不需要額外的連線池。

### Unix socket {#unix-sockets}

適合選擇 Unix socket 的情境：

- 同一部主機上的兩個處理程序需要進行通訊（sidecar 模式、CLI ↔ 常駐程式）。
- 您希望透過檔案系統權限實現作業系統層級的存取控制。
- 您希望完全沒有 TCP/TLS 的額外開銷。

限制：僅限同一部主機內使用。Omnitron CLI 即是使用 Unix socket 與本機的監管程式（supervisor）通訊。

## 傳輸層選項 — 通用 {#transport-options--common}

所有傳輸層皆繼承共用的 `TransportOptions` 基底型別（`netron/transport/types.ts`）。最常使用的欄位如下：

| 選項 | 預設值 | 作用 |
| ------------------- | ---------------------- | ----------------------------------------------- |
| `port` / `path` | — | 監聽位置（透過伺服器的 `options` 設定） |
| `host` | `'0.0.0.0'`（TCP/WS）、`'localhost'`（HTTP） | 要繫結的網路介面 |
| `maxPacketSize` | `16 * 1024 * 1024`（16 MiB） | 入站封包的硬性上限，於解碼前檢查 |
| `connectTimeout` | `10_000` | 用戶端與伺服器建立傳輸連線及對等端問候（greeting）的期限 |
| `requestTimeout` | `5_000`（基底）；`HttpNativeServer` 上為 `30_000`（`0` 表示停用） | 單次請求逾時時間 |
| `streamTimeout` | `30_000` | 閒置串流逾時時間 |
| `keepAlive` | `{ enabled?, interval?, timeout? }` | 保活（keepalive）組態物件 |
| `compression` | `false` | 啟用訊息壓縮 |

各傳輸層專屬的選項會疊加於其上：

- **WebSocket** —— `maxPayload`、`perMessageDeflate`、`handshakeTimeout`、`protocols`、`pathPrefix`。
- **TCP** —— `noDelay`（停用 Nagle 演算法）、`keepAliveDelay`、`allowHalfOpen`。
- **HTTP** —— `cors`、`maxRequestSize`（例如 `'10mb'`）、`keepAliveTimeout`、`customRoutes`、`maxAsyncGeneratorItems`、`pathPrefix`。

並**不存在**統一的 `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` 選項——這些名稱並不存在；請使用上方列出的實際選項名稱。

## 在 HTTP 與 WebSocket 之間共用請求額度 {#share-a-request-budget-across-http-and-websocket}

在每個處理程序中建立一個限制器（limiter），並將同一個物件傳遞給服務相同用戶端的各個監聽器。單一用戶端鍵值在這兩種傳輸層之間共用同一個固定時間視窗；同時，限制器也為所有用戶端維護一個全域固定時間視窗。每個時間視窗都會在第一個被接受的請求進入時開始計時，並於經過 `windowMs` 後重設。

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

HTTP 會在讀取請求主體前先預留 1 個額度單位。包含 N 個呼叫的批次請求，則會在第一個處理函式執行前額外需要 N−1 個單位。若該批次超出剩餘可用額度，進入的請求仍會計入配額，且不會執行任何處理函式。開啟一條 WebSocket 以及發起一項呼叫或任務，各自都會消耗 1 個單位。當時間視窗已滿時，已經在處理中的請求其回應仍可正常完成。

預設的鍵值為遠端 socket 位址。請僅在只能透過受信任代理伺服器存取的監聽器上啟用 `trustProxy`，且該代理伺服器必須會覆寫一般請求與升級請求上的轉發標頭。額度耗盡的 HTTP 請求或升級請求會收到 `429` 狀態碼與以秒為單位的 `Retry-After`（`HttpClient` 會將其剖析為 `retryAfterMs` 而不會再次派發請求；共用的 `RetryManager` 預設原則要求必須設定 `idempotent: true` 才會自動重試 HTTP `429`，因為處理函式可能在提交寫入後才回傳 `429`）。當單一用戶端時間視窗與全域時間視窗同時耗盡時，限制器只會在 `clientRefusals` 下計數一次拒絕而不消耗任何一方的額度，回報 `limit: maxRequests`，並計算 `resetAt = Math.max(client.resetAt, global.resetAt)`，以確保 `retryAfter` 能涵蓋兩個時間視窗。

呼叫 `requestLimiter.getStats()` 可檢視 `totals` 下的即時准許統計總數：`{ admitted, refunded, clientRefusals, globalRefusals }`（計算自建立或上次呼叫 `destroy()` 以來所准許／退還的額度單位與拒絕次數，`destroy()` 會將這四個計數器重設為 `0`）。在已建立的 WebSocket 上，呼叫端會收到 Netron 速率限制錯誤。若串流無法傳遞下一個訊框，或對等端在拒絕尚未處理完成時持續傳送資料，連線將會以 WebSocket 代碼 1013 關閉。請使用有上限的重連退避（backoff）機制來處理該關閉事件。列於選用 `whitelist` 中的鍵值可繞過兩項上限。彼此獨立的常駐處理程序會各自維護獨立的時間視窗。通過傳輸層准許後，方法授權驗證仍會照常套用。

## 連線數限制與生命週期 {#connection-limits-and-lifecycle}

`Netron` 會透過單一連線管理員強制執行 `maxTotalConnections`（預設為 **100**）與 `maxConnectionsPerPeer`（預設為 **10**）。等待中的入站問候（greeting）也會佔用容量。出站 HTTP 對等端控制代碼同樣會計入；入站 HTTP 請求則使用其傳輸層中介軟體的限制。在從僅會針對這些設定發出警告的較舊版本進行升級之前，請先依據實測的尖峰並行數來設定限制。

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` 會回報實際連線數、每個對等端的連線數以及傳輸層位元組總量。當連線中斷、交握遭拒或系統關閉時，對應的連線名額會被釋放，包括從未啟動監聽伺服器的用戶端在內。

對等端 ID 是一種路由識別身分，**並非驗證機制**。入站問候無法取代已連線的身分。請為每一個同時存在且已通過驗證的主體使用獨立的 `Netron` 執行個體；若要在同一部伺服器上重複使用其身分，請先中斷舊連線。ID 長度上限為 256 個字元，且不得包含空白或控制字元。問候訊息的大小不得超過 4096 位元組，並必須在 `connectTimeout` 內完成。

Netron 負責管理重連與對等端交握。由其管理的 socket 會停用底層原始傳輸層的重連機制，以避免產生互相競爭的恢復迴圈。停止 Netron 會取消待處理的交握與重連；較晚完成的結果也會被關閉。

只有在所有已設定的伺服器傳輸層皆可用並已啟動時，啟動才會成功。若有任何一個監聽器失敗，Netron 會等待其他工廠（factory）完成處理，接著透過與 `stop()` 相同的清理路徑關閉所有已建立的監聽器與連線。較晚完成的工廠無法在失敗的啟動後遺留任何 socket。WebSocket 的就緒狀態會等待原生監聽器完成，包含主機位址解析與外部 HTTP 伺服器。繫結錯誤會直接拒絕啟動，而不會回傳就緒的配接器。在選項或 `ws://host:0` 位址中指定連接埠 `0` 會向作業系統請求一個空閒連接埠，絕不會選用協定預設值。同時發生的 `stop()` 會加入該生命週期；在清理執行期間，新的 `start()` 或 `connect()` 都會遭到拒絕。原有組態仍會保留以便進行重試。

關閉失敗會被回報，而不會被視為正常停止。其他資源仍會被釋放；失敗的監聽器則會保持註冊狀態，以便 `stop()` 能夠重試。對於因未完整清理而遺留的監聽器，`start()` 無法宣告其已就緒。在重試之前，請先檢查原始啟動錯誤與所有清理錯誤。

持續性 RPC 連線會保持租用狀態直到中斷連線。連線池大小、閒置清理與連線池活動訊號（heartbeat）等選項，僅套用於透過 `connectionManager` 直接管理的未租用備用連線；它們既不會建立額外的 RPC socket，也不會驅逐原本處於閒置狀態的持續性對等端。該連線的存活狀態由傳輸層的保活（keepalive）機制負責。

## TLS {#tls}

Netron 的傳輸層目前未提供內建的 TLS/`tls` 選項。請在處理程序前方的負載平衡器、Ingress 或反向代理處終止 TLS —— HTTP 與 WebSocket 皆可順暢穿透這些元件。若要在不同主機之間使用 TCP，請透過私有網路或通道（tunnel）執行。

Unix socket 不需要傳輸層加密；其存取控制是透過檔案系統權限實現。

## 同一服務、多種傳輸層——有什麼差異？ {#same-service-multiple-transports--what-changes}

服務程式碼完全不需要修改。分派邏輯、中介軟體堆疊與錯誤對應都保持一致，方法主體完全感知不到底層傳輸層的存在。

用戶端則有幾項差異：

- **瀏覽器**只能使用 HTTP 與 WebSocket。
- **串流方法**（回傳 `AsyncIterable<T>`）需要 WS、TCP 或 Unix——HTTP 無法進行串流。
- **WS 連線狀態**會在多次呼叫間持續保留。每次調用前都會重新驗證初始憑證；撤銷權限與角色變更不會在連線建立時就被鎖死。HTTP 則是針對每個請求獨立驗證。

## 傳輸層註冊表 {#the-transport-registry}

傳輸層採用可插拔設計。**每個 `Netron` 執行個體都擁有自己的註冊表**（在建構子中建立 `new TransportRegistry()`），並會自動註冊 `tcp`、`ws`/`websocket` 與 `unix`。若要新增自訂傳輸層，請實作傳輸層介面並將其註冊**到該執行個體上**：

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

除非該名稱已先完成註冊，否則 `registerTransportServer` 會擲出 `NotFound` 錯誤，因此這兩次呼叫具有先後順序。

請在每個提供該傳輸層服務的 Netron 執行個體上分別註冊自訂傳輸層。每個執行個體各自擁有其傳輸層註冊表。

## 跨執行時期的傳輸層支援狀況 {#cross-runtime-transport-availability}

| 執行時期 | HTTP | WebSocket | TCP | Unix |
| -------- | ---- | --------- | --- | ---- |
| Node     | ✓    | ✓         | ✓   | ✓    |
| Bun      | ✓    | ✓         | ✓   | ✓    |
| Deno     | ✓    | ✓         | ✓   | ✓    |
| 瀏覽器   | ✓    | ✓         | —   | —    |

新建立的 `Netron` 執行個體已內建註冊 `tcp`、`ws`/`websocket` 與 `unix`。**HTTP 絕對不會自動註冊**——在啟動 HTTP 伺服器之前，請先將其註冊至執行個體：

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

若在瀏覽器環境中使用，請參閱 [Netron 瀏覽器用戶端](../../frontend/netron/browser.md)。

## HTTP 失敗與截止期限 {#http-failures-and-deadlines}

Titan 與瀏覽器用戶端會透過相同的 `netron-protocol` 合約來解碼 HTTP 錯誤。數值型、十進位字串型以及共用的符號錯誤碼，在對等節點（peer）、直接連線與單一請求提示（per-request-hint）路徑上都會保留其錯誤類別。未知的應用程式符號則會保留在 `details.errorCode` 中，並以 HTTP 失敗狀態作為其類別。請求標頭、關聯標頭與追蹤標頭在解碼後仍會完整保留。401/403 拒絕存取回應絕不會被轉換為內部錯誤或可重試的中斷故障。

請求截止期限同時涵蓋回應標頭與主體內容的讀取。每個並行請求都擁有獨立的取消控制器；關閉連線將會取消所有待處理的請求。透過 `connection.send()` 發送的有效請求，會將傳輸層失敗與遠端拒絕錯誤傳遞給呼叫端。逾時代表尚未收到確認回應，並不代表遠端變更已被復原。

## 反模式 {#anti-patterns}

- **預設綁定全部四種傳輸層。** 每個開啟的傳輸層都代表一個連接埠與一個攻擊面，請僅綁定實際需要的傳輸層。
- **在服務對服務的熱路徑（hot path）上使用 HTTP。** 每次呼叫的封裝（framing）開銷會成為主要瓶頸，叢集內部請改用 TCP 或 WS。
- **對短生命週期用戶端使用 WebSocket。** 短生命週期用戶端在連線、發起單次呼叫後隨即斷線，會反覆付出連線建立的成本。這類情境下使用 HTTP 會更單純。
- **將封包上限維持在預設的 16 MiB。** 請依照合約實際需求調降 `maxPacketSize`（以及 HTTP 的 `maxRequestSize`），這能防止在不受信任的對等節點傳輸層上發生意外的記憶體放大問題。
