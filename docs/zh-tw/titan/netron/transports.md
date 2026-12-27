---
sidebar_position: 2
id: "zh-tw/titan/netron/transports"
slug: "/zh-tw/docs/titan/netron/transports"
title: "傳輸層"
description: "HTTP、WebSocket、TCP、Unix — 如何選擇與設定。"
locale: "zh-tw"
canonicalId: "titan/netron/transports"
canonicalSha256: "98f84a6370ebdf1d"
---

# 傳輸層 {#transports}

傳輸層是 Netron 所使用的線路通訊協定（wire protocol）。內建共有四種；每一種皆為選擇性啟用（opt-in）。同一個 `@Service` 類別可透過您繫結的任何傳輸層存取，並具備相同的呼叫慣例與相同的仲介軟體（middleware）堆疊。

## 四種傳輸層 {#the-four-transports}

| 傳輸層 | 最適用情境 | 延遲 | 吞吐量 | 串流 |
| ------ | ---------- | ---- | ------ | ---- |
| HTTP | 瀏覽器、REST 整合、反向代理環境 | 中 | 低至中 | 否 |
| WebSocket | 瀏覽器訂閱、持續性用戶端工作階段 | 低 | 高 | 是 |
| TCP | 叢集內部的服務對服務通訊 | 最低 | 最高 | 是 |
| Unix | Sidecar、CLI ↔ 常駐程式、低額外負擔的本機 IPC | 最低 | 最高 | 是 |

## 設定傳輸層 {#configuring-transports}

請在**啟動前**於應用程式的 `Netron` 執行個體上註冊傳輸層。`registerTransportServer` 會儲存伺服器設定；`app.start()` 則會啟動已註冊的接聽程式：

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
// WebSocket / TCP / Unix transports auto-register in Node; HTTP must be
// registered explicitly.

const app = await Application.create(AppModule);
const netron = app.netron!;

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http',      { name: 'api',  options: { port: 3000 } });
netron.registerTransportServer('websocket', { name: 'ws',   options: { port: 3001 } });
netron.registerTransportServer('tcp',       { name: 'tcp',  options: { port: 4001 } });
netron.registerTransportServer('unix',      { name: 'sock', options: { path: '/tmp/myapp.sock' } });
await app.start();
```

`registerTransportServer(name, { name, options })` 接受傳輸層鍵值、伺服器標籤與 `options` 物件（`{ host?, port?, path?, … }`）。只有您啟動的傳輸層才會被繫結。未受限制的已發布服務可透過每一個已繫結的傳輸層存取。若要限制其遠端介面，請於服務或成員宣告處設定：

```typescript
@Service({ name: 'orders', transports: [new HttpTransport()] })
class OrdersService {
  @Public({ transports: ['http'], auth: { roles: ['operator'] } })
  async list() { /* … */ }
}
```

實際生效的介面為服務限制與成員限制的交集。省略 `transports` 不會新增任何限制；`[]` 則會拒絕所有遠端傳輸層。`ws` 會正規化為 `websocket`。自訂傳輸層使用的是其實作的 `name`，而非接聽程式標籤。無效的宣告會在發布期間失敗。限制設定不會啟動接聽程式，也無法取代驗證與權限控管。

伺服器會決定進入（ingress）的傳輸層。請求標頭或 RPC 引數無法指定其他傳輸層身分。HTTP 呼叫與批次請求、持續性方法呼叫以及屬性操作全都會強制套用相同的邊界。服務探索、OpenAPI 與回傳的巢狀服務介面都會呈現對應的表面；即使呼叫已知的服務名稱或定義 ID 也無法繞過此限制。受信任的同程序（in-process）呼叫則維持為本機操作。

若介面探索因傳輸層限制而遭到拒絕，用戶端會收到與未知服務相同的「找不到服務」回應。伺服器會記錄包含所請求服務、對等端（peer）ID 與實際進入傳輸層的警告日誌，讓維運人員能夠區分遭拒絕的路由與遺漏的發布，同時不會向呼叫端揭露私人服務。

轉送的定義可攜帶選擇性的傳輸層限制。閘道器無法放寬這些限制；來自較舊發布端、不含這些欄位的定義則維持不受傳輸層限制。遠端轉送同時需要明確的[閘道器 ACL](./authentication.md#forwarding-through-a-gateway)。

## 何時選擇哪一種 {#when-to-choose-what}

### HTTP {#http}

在以下情況選擇 HTTP：

- 瀏覽器直接呼叫您的服務。（僅在需要串流或長生命週期工作階段時才使用 WebSocket。）
- 用戶端與伺服器之間存在反向代理（NGINX、Cloud Load Balancer、K8s Ingress）。HTTP/1.1 無須特殊設定即可穿透這些代理。
- 您希望端點能直接透過 curl 進行偵錯。

代價：每次呼叫皆會有 HTTP 訊框封裝（framing）額外負擔（約 50–200 µs）。對於人類操作驅動的流量而言微不足道；但對於服務對服務的高頻熱路徑（hot paths）則影響顯著。

### WebSocket {#websocket}

在以下情況選擇 WebSocket：

- 您需要伺服器推送（訂閱、長生命週期事件）。
- 您需要持續性工作階段（每個連線只需設定一次驗證，即可在多次呼叫間重複使用）。
- 您希望從瀏覽器端取得低單次呼叫額外負擔。

代價：伺服器端需維護連線狀態。WebSocket 屬於有狀態連線，且會受限於每個 Pod 的連線數上限。

### TCP {#tcp}

在以下情況選擇 TCP：

- 位於私人網路後方、叢集內部的伺服器對伺服器通訊。
- 您需要盡可能最低的延遲。
- 您不需要反向代理（TCP 無法穿透大多數僅支援 HTTP 的代理伺服器）。

代價：每一對對等端之間建立一條持續性 TCP 連線。RPC 呼叫會在該連線上進行多工處理；不需要額外的連線集區。

### Unix Socket {#unix-sockets}

在以下情況選擇 Unix：

- 同一部主機上的兩個程序需要通訊（sidecar 模式、CLI ↔ 常駐程式）。
- 您希望透過檔案系統權限實現作業系統層級的存取控制。
- 您希望完全沒有 TCP/TLS 的額外負擔。

限制：僅限同一部主機使用。Omnitron CLI 即是透過 Unix Socket 與本機監督程式（supervisor）通訊。

## 傳輸層選項 — 通用 {#transport-options--common}

所有傳輸層皆擴充自共用的 `TransportOptions` 基底介面（`netron/transport/types.ts`）。最常用的欄位如下：

| 選項 | 預設值 | 作用 |
| ---- | ------ | ---- |
| `port` / `path` | — | 接聽位置（透過伺服器的 `options` 設定） |
| `host` | `'0.0.0.0'` (TCP/WS)、`'localhost'` (HTTP) | 要繫結的介面 |
| `maxPacketSize` | `16 * 1024 * 1024` (16 MiB) | 入站封包的硬性上限，於解碼前檢查 |
| `connectTimeout` | `10_000` | 用戶端與伺服器端的傳輸建立及對等端問候（greeting）期限 |
| `requestTimeout` | `5_000` | 單次請求逾時 |
| `streamTimeout` | `30_000` | 閒置串流逾時 |
| `keepAlive` | `{ enabled?, interval?, timeout? }` | Keepalive 設定物件 |
| `compression` | `false` | 啟用訊息壓縮 |

特定傳輸層的選項會疊加於其上：

- **WebSocket** — `maxPayload`、`perMessageDeflate`、`handshakeTimeout`、`protocols`、`pathPrefix`。
- **TCP** — `noDelay`（停用 Nagle 演算法）、`keepAliveDelay`、`allowHalfOpen`。
- **HTTP** — `cors`、`maxRequestSize`（例如 `'10mb'`）、`keepAliveTimeout`、`customRoutes`、`maxAsyncGeneratorItems`、`pathPrefix`。

並**沒有**統一的 `maxPayloadBytes` / `keepAliveMs` / `connectionTimeoutMs` 選項 — 這些名稱並不存在；請使用上述的實際選項名稱。

## 在 HTTP 與 WebSocket 之間共用請求配額 {#share-a-request-budget-across-http-and-websocket}

在每個程序中建立一個限流器（limiter），並將同一個物件傳遞給服務相同用戶端的接聽程式。每個用戶端鍵值在兩種傳輸層之間共用同一個固定視窗（fixed window）。該限流器亦針對所有用戶端設有一個固定視窗。每個視窗會在第一個被接受的請求到達時開始計算，並在經過 `windowMs` 後重設。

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

HTTP 會在讀取本文之前保留一個配額單位。包含 N 個呼叫的批次請求在第一個處理常式執行前，還需要額外 N−1 個單位。若批次請求超過剩餘配額，該進入請求仍會計入配額，且不會有任何處理常式執行。開啟 WebSocket 連線與發起一次呼叫或工作各會消耗一個單位。當視窗已滿時，已處於處理中（in flight）的請求仍可完成回應。

預設鍵值為遠端 Socket 位址。僅當接聽程式只能透過受信任的代理伺服器存取，且該代理會在一般請求與升級請求（upgrade）上覆寫轉發標頭時，才啟用 `trustProxy`。額度耗盡的 HTTP 請求或升級請求會收到 `429` 狀態碼與以秒為單位的 `Retry-After` 標頭。在已建立的 WebSocket 上，呼叫端會收到 Netron 速率限制錯誤。若串流無法傳遞下一個訊框，或對等端在拒絕回應尚未完成時持續傳送資料，連線將會以 WebSocket 錯誤碼 1013 關閉。請以具上限的重新連線退避（bounded reconnect backoff）機制處理此類關閉。位於選擇性 `whitelist` 中的鍵值可略過這兩項上限。彼此獨立的常駐程式（daemon）會各自維護獨立的視窗。在通過傳輸層准入（admission）之後，仍會套用方法授權檢查。

## 連線限制與生命週期 {#connection-limits-and-lifecycle}

`Netron` 會透過單一連線管理員強制實施 `maxTotalConnections`（預設為 **100**）與 `maxConnectionsPerPeer`（預設為 **10**）。等待中的入站問候訊息亦會佔用容量。出站 HTTP 對等端控制代碼（handle）同樣列入計算；入站 HTTP 請求則採用其傳輸層仲介軟體的限制。從舊版本（過去這些設定僅會發出警告）升級前，請先依據實測的尖峰並行數來設定這些限制。

```typescript
const netron = new Netron(logger, {
  maxTotalConnections: 500,
  maxConnectionsPerPeer: 10,
});
```

`netron.connectionManager.getStats()` 會回報實際連線數、每個對等端的連線計數以及傳輸層位元組總量。當連線中斷、交握遭拒或系統關閉時，插槽（slot）將會釋放，即使是從未啟動接聽伺服器的用戶端亦同。

對等端 ID 是路由身分，**並非驗證機制**。入站問候訊息無法取代已連線的身分。請為每一個並行驗證的主體（principal）使用獨立的 `Netron` 執行個體；若要在同一台伺服器上重複使用其身分，請先中斷舊的連線。ID 長度限制為 256 個字元，且不得包含空白或控制字元。問候訊息必須在 4096 位元組以內，並於 `connectTimeout` 內完成。

Netron 會連同對等端交握一併接管重新連線機制。其所擁有的 Socket 會停用底層原始傳輸層的重新連線，以防止彼此競爭的復原迴圈。停止 Netron 會取消等待中的交握與重新連線；延遲抵達的結果則會被關閉。

只有當所有已設定的伺服器傳輸層皆可用且已啟動時，啟動才會成功。若任何接聽程式失敗，Netron 會等待其他工廠（factory）完成處理，再透過與 `stop()` 相同的清理路徑關閉所有已建立的接聽程式與連線。延遲完成的工廠不會在失敗的啟動後遺留孤立的 Socket。WebSocket 的就緒狀態會等待原生接聽程式完成，包括主機名稱解析與外部 HTTP 伺服器。繫結錯誤會直接讓啟動失敗，而不會回傳看似就緒的配接器（adapter）。在選項或 `ws://host:0` 位址中指定連接埠 `0` 會向作業系統要求一個可用連接埠；絕不會選用通訊協定的預設連接埠。並行呼叫的 `stop()` 會加入該清理生命週期；在清理執行期間，新的 `start()` 或 `connect()` 呼叫將會遭到拒絕。設定仍會保留以供重試。

關閉失敗將會被回報，而非視為乾淨停止。其他資源仍會被釋放；失敗的接聽程式會維持已註冊狀態，以便 `stop()` 能夠重試。`start()` 無法在不完整清理所遺留的接聽程式上宣告就緒。重試前請先檢查原始啟動錯誤以及任何清理錯誤。

持續性 RPC 連線會保持租用（leased）狀態直到中斷連線。集區大小、閒置清理與集區心跳（heartbeat）選項僅適用於直接透過 `connectionManager` 管理的未租用備用連線；它們既不會建立額外的 RPC Socket，也不會驅逐原本處於閒置狀態的持續性對等端。連線存活性（liveness）由傳輸層 keepalive 負責維護。

## TLS {#tls}

Netron 傳輸層目前未公開內建的 TLS/`tls` 選項。請在程序前方的負載平衡器、Ingress 或反向代理處終止 TLS — HTTP 與 WebSocket 皆可順暢地穿透這些層級。針對跨主機的 TCP 通訊，請透過私人網路或通道（tunnel）執行。

Unix Socket 不需要傳輸加密；其存取控制由檔案系統權限負責。

## 相同服務、多種傳輸層 — 有何改變？ {#same-service-multiple-transports--what-changes}

服務程式碼本身完全不需改變。相同的分派邏輯、相同的仲介軟體堆疊、相同的錯誤對應。傳輸層對方法本體而言是透明不可見的。

用戶端方面有幾項差異：

- **瀏覽器**僅能使用 HTTP 與 WebSocket。
- **串流方法**（回傳 `AsyncIterable<T>`）需要 WS、TCP 或 Unix — HTTP 無法進行串流。
- **WS 連線狀態**會在多次呼叫間持續存在。每次叫用前都會重新驗證初始憑證；權限撤銷與角色變更不會在連線建立時被凍結。HTTP 則是針對每次請求進行驗證。

## 傳輸層登錄表 {#the-transport-registry}

傳輸層具備可插拔性。**每一個 `Netron` 執行個體皆擁有自己的登錄表**（於建構函式中執行 `new TransportRegistry()`），其中會自動註冊 `tcp`、`ws`/`websocket` 與 `unix`。您可以實作傳輸層介面並將其註冊**於該執行個體上**，以新增自訂傳輸層：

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

除非該名稱已先行註冊，否則 `registerTransportServer` 會擲出 `NotFound`，因此這兩個呼叫具有順序性。

請在每一個提供自訂傳輸層服務的 Netron 執行個體上註冊該傳輸層。該執行個體擁有自己的傳輸層登錄表。

## 跨執行時期傳輸協定可用性 {#cross-runtime-transport-availability}

| 執行時期 | HTTP | WebSocket | TCP | Unix |
| -------- | ---- | --------- | --- | ---- |
| Node     | ✓    | ✓         | ✓   | ✓    |
| Bun      | ✓    | ✓         | ✓   | ✓    |
| Deno     | ✓    | ✓         | ✓   | ✓    |
| 瀏覽器   | ✓    | ✓         | —   | —    |

全新的 `Netron` 執行個體已內建 `tcp`、`ws`/`websocket` 與 `unix`。
**HTTP 絕對不會自動註冊** — 請在啟動 HTTP 伺服器之前，先將其註冊至執行個體上：

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', { name: 'http', options: { port: 8081 } });
```

在瀏覽器環境中，請使用 [Netron 瀏覽器用戶端](../../frontend/netron/browser.md)。

## HTTP 失敗與截止時間 {#http-failures-and-deadlines}

Titan 與瀏覽器用戶端皆透過相同的 `netron-protocol` 合約解碼 HTTP 錯誤。數值、十進位字串與共用符號代碼在對等節點（peer）、直接連線以及單次請求提示（per-request-hint）路徑上皆會保留其類別。未知的應用程式符號會保留於 `details.errorCode` 中，並以 HTTP 失敗狀態作為類別。請求、關聯（correlation）與追蹤（trace）標頭在解碼後亦會保留。401/403 拒絕回應不得轉換為內部錯誤或可重試的中斷異常。

請求截止時間涵蓋回應標頭與主體（body）的讀取消耗。每個並行請求都有各自獨立的取消控制器（cancellation controller）；關閉連線會取消所有待處理的請求。透過 `connection.send()` 傳送的有效請求，會將傳輸失敗與遠端拒絕傳播給呼叫端。逾時僅代表未收到確認訊息，並不代表遠端變更已被復原。

## 反模式 {#anti-patterns}

- **預設繫結全部四種傳輸協定。** 每個開啟的傳輸協定都代表一個連接埠與一個攻擊面。請僅繫結實際所需的協定。
- **在服務對服務（service-to-service）的熱路徑中使用 HTTP。** 每次呼叫的框架處理（framing）開銷會成為主要瓶頸。在叢集內部請使用 TCP 或 WS。
- **在短生命週期用戶端中使用 WebSocket。** 短生命週期的用戶端若建立連線、執行一次呼叫後即斷線，會反覆付出連線建立的成本。此情境下使用 HTTP 會更單純。
- **將封包上限維持在 16 MiB 的預設值。** 請將 `maxPacketSize`（以及 HTTP 的 `maxRequestSize`）調降至符合您合約實際所需的大小 —— 這能防範在未受信任對等節點的傳輸通道上發生意外的記憶體放大問題。
