---
sidebar_position: 1
id: "zh-tw/titan/netron"
slug: "/zh-tw/docs/titan/netron"
title: "Netron 遠端程序呼叫 (RPC)"
description: "與傳輸層無關的 RPC 平面 — 在 HTTP、WebSocket、TCP 與 Unix 之間提供一致的服務介面。"
locale: "zh-tw"
canonicalId: "titan/netron"
canonicalSha256: "927e8164ab2fcdba"
---

# Netron 遠端程序呼叫 (RPC) {#netron-rpc}

Netron 是 Titan 內建的 RPC 平面。它只專注於一件事：接收一個 TypeScript 類別，透過網路公開其方法，並將傳入的呼叫分派回這些方法。其網路傳輸格式為二進位 msgpack；而通訊契約則由 TypeScript 介面定義。

本頁為 Netron 的入門指南。詳細運作機制請參閱：

| 頁面                                                      | 主題                                               |
| --------------------------------------------------------- | -------------------------------------------------- |
| [服務 (Services)](./netron/services.md)                   | 定義 `@Service` 類別、描述子與對等節點             |
| [傳輸層 (Transports)](./netron/transports.md)             | HTTP / WebSocket / TCP / Unix — 各傳輸層的選用時機 |
| [中介軟體 (Middleware)](./netron/middleware.md)           | 單次呼叫包裝（驗證、速率限制、追蹤）               |
| [驗證與授權 (Authentication)](./netron/authentication.md) | 身分識別、宣告與原則                               |
| [串流 (Streaming)](./netron/streaming.md)                 | AsyncIterable 方法與背壓控制                       |
| [多後端 (Multi-backend)](./netron/multi-backend.md)       | 用戶端至多伺服器連線、容錯移轉與負載平衡           |
| [序列化 (Serialization)](./netron/serialization.md)       | 網路傳輸格式、msgpack 與自訂編解碼器               |

## 快速導覽 {#the-short-tour}

伺服器端 — 定義服務，然後在執行中的 `Netron` 執行個體上繫結傳輸伺服器：

```typescript
import { Service, Public } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

@Service('users@1.0.0')
class UsersService {
  @Public() async findById(id: string): Promise<User | null> { /* … */ }
}

const app = await Application.create(AppModule);
app.netron!.registerTransport('http', () => new HttpTransport());
app.netron!.registerTransportServer('http', { name: 'api', options: { host: '127.0.0.1', port: 3000 } });
await app.start();
```

用戶端 — 連線以取得 `RemotePeer`，接著解析出具備型別的代理：

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

這就是核心的 API 介面。版本控制、路由、序列化、錯誤對應以及追蹤傳播都會在背後自動處理。

> 瀏覽器端用戶端為獨立套件（`@omnitron-dev/netron-browser`），擁有專屬的連線 API；本頁涵蓋的則是伺服器端的 `@omnitron-dev/titan/netron` 執行時期。

## Netron 是什麼 {#what-netron-is}

它包含幾個明確且各司其職的元件：

- **服務描述子系統。** `@Service` 會註冊具備型別的契約；用戶端則依名稱與版本進行解析。
- **傳輸層抽象。** 內建四種傳輸協定，皆共用相同的服務介面；並支援外掛自訂傳輸協定。
- **中介軟體管線（HTTP 傳輸）。** 針對跨切面關注點（驗證、速率限制、追蹤、日誌記錄）進行單次呼叫包裝。持久性傳輸（WS/TCP/Unix）則是在分派時內嵌強制執行驗證，而非透過管線處理。
- **驗證與授權原則框架。** 將身分驗證與授權分離，並透過 `BuiltInPolicies`（`requireRole`、`requireAnyRole`、`requirePermission` 等）提供可組合的原則。
- **多後端用戶端。** 單一用戶端可路由至多個伺服器，具備健康狀態感知的容錯移轉、斷路器機制以及依服務區分的路由規則。
- **串流基本元素。** `NetronReadableStream` / `NetronWritableStream`（Node Web Streams）可透過 WebSocket / TCP / Unix 傳輸長生命週期資料。`async *` 產生器方法會自動為遠端呼叫端包裝成串流。

## Netron 不是什麼 {#what-netron-is-not}

- **不是服務網格 (Service Mesh)。** 叢集範圍的服務探索、mTLS 與流量塑形不在其範圍內。這些需求請使用專業的服務網格（Linkerd、Istio、Consul Connect）。
- **不是佇列 (Queue)。** Netron 呼叫屬於請求/回應模式；回應內容可以是串流。若需解耦的非同步作業，請使用 [`titan-events`](./modules/events) 或 [`titan-notifications`](./modules/notifications)。
- **不是結構描述語言 (Schema Language)。** TypeScript 介面本身即為結構描述。不需要 `.proto` 檔案，也不需要 OpenAPI YAML。

## 效能特性 {#performance-characteristics}

在已預熱連線上的單次呼叫成本（HTTP/1.1、localhost、無中介軟體）：

| 操作                    | 約略成本   |
| ----------------------- | ---------- |
| msgpack 編碼（小型酬載）| 5–10 µs    |
| 服務描述子查詢          | <1 µs      |
| 驗證（典型結構描述）    | 1–5 µs     |
| 方法調用（您的程式碼）  | 視情況而定 |
| msgpack 解碼            | 5–10 µs    |
| HTTP 訊框處理           | 50–200 µs  |

若需持續的高吞吐量，請使用 WebSocket（無單次呼叫的 HTTP 訊框成本）或 TCP。若是突發性的短生命週期用戶端連線，HTTP 已足夠勝任，且可順暢穿透任何反向代理。
