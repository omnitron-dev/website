---
sidebar_position: 1
id: "zh-tw/titan/netron"
slug: "/zh-tw/docs/titan/netron"
title: "Netron RPC 遠端程序呼叫"
description: "與傳輸層無關的 RPC 平面 —— 在 HTTP、WebSocket、TCP 與 Unix 之間提供一致的服務介面。"
locale: "zh-tw"
canonicalId: "titan/netron"
canonicalSha256: "2c1ba40b81d4213b"
---

# Netron RPC 遠端程序呼叫 {#netron-rpc}

Netron 是 Titan 內建的 RPC 平面。它的職責十分單純：接收一個 TypeScript 類別，透過網路公開其方法，並將傳入的呼叫分派回對應的方法。傳輸格式採用二進位的 msgpack，而合約則是 TypeScript 介面。

本頁為 Netron 的入門指南。詳細運作機制請參閱以下各節：

| 頁面 | 主題 |
| ------------------------------------------------- | ------------------------------------------------------ |
| [服務](./netron/services.md) | 定義 `@Service` 類別、描述子與對等端（Peer） |
| [傳輸層](./netron/transports.md) | HTTP / WebSocket / TCP / Unix —— 各傳輸協定的選用時機 |
| [中介軟體](./netron/middleware.md) | 逐次呼叫包裝（驗證、速率限制、追蹤） |
| [身分驗證](./netron/authentication.md) | 身分識別、宣告（Claim）與原則（Policy） |
| [串流](./netron/streaming.md) | AsyncIterable 方法與背壓（Backpressure）控制 |
| [多後端架構](./netron/multi-backend.md) | 用戶端 → 多部伺服器、容錯移轉與負載平衡 |
| [序列化](./netron/serialization.md) | 傳輸格式、msgpack 與自訂編解碼器 |

## 快速導覽 {#the-short-tour}

伺服器端 —— 定義服務，接著在執行中的 `Netron` 執行個體上繫結傳輸伺服器：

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

用戶端 —— 建立連線以取得 `RemotePeer`，接著解析具型別的代理物件：

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

這就是核心的 API 介面。版本控制、路由、序列化與錯誤對應都在幕後自動完成（若需分散式追蹤傳播，請在中介軟體與對外呼叫端中明確串接 `@omnitron-dev/titan/tracing`）。

> 瀏覽器端用戶端屬於獨立套件（`@omnitron-dev/netron-browser`），具備專屬的連線 API；本頁涵蓋的則是伺服器端的 `@omnitron-dev/titan/netron` 執行時期。

## Netron 的定位 {#what-netron-is}

Netron 包含幾項核心功能，各自擁有明確的職責範圍：

- **服務描述子系統。** `@Service` 會註冊具型別的合約，用戶端則依名稱與版本進行解析。
- **傳輸層抽象。** 內建四種傳輸協定，皆共用同一套服務介面；亦可透過外掛擴充自訂傳輸方式。
- **中介軟體管線（HTTP 傳輸）。** 針對跨切面關注點（例如驗證、速率限制、追蹤、日誌記錄）提供逐次呼叫包裝。持久性傳輸（WS/TCP/Unix）則是在分派時內嵌強制執行驗證，而非透過中介軟體管線。
- **驗證與授權原則框架。** 將身分驗證與授權分離為獨立關注點，並透過 `BuiltInPolicies`（`requireRole`、`requireAnyRole`、`requirePermission` 等）提供可組合的原則。
- **多後端用戶端。** 單一用戶端可將請求路由至多部伺服器，並具備健康狀態感知的容錯移轉、斷路器（Circuit Breaking）以及依服務設定的路由規則。
- **串流原語。** `NetronReadableStream` / `NetronWritableStream`（透過 `readable-stream` 實作的物件模式 Node 串流）可在 WebSocket / TCP / Unix 上傳輸長生命週期的資料。`async *` 產生器方法會自動包裝為串流供遠端呼叫端使用。

## Netron 不是什麼 {#what-netron-is-not}

- **不是服務網格（Service Mesh）。** 叢集層級的服務探索、mTLS 與流量塑形不在其範圍內。此類需求請使用專用的服務網格（如 Linkerd、Istio 或 Consul Connect）。
- **不是訊息佇列。** Netron 呼叫屬於請求/回應模式（其中回應也可以是串流）。若需非同步解耦的工作處理，請使用 [`titan-events`](./modules/events) 或 [`titan-notifications`](./modules/notifications)。
- **不是結構描述語言（Schema Language）。** TypeScript 介面本身即為結構描述，不需要 `.proto` 檔案，也不需要 OpenAPI YAML。

## 效能特性 {#performance-characteristics}

在已預熱的連線上進行單次呼叫的開銷（HTTP/1.1、localhost、無中介軟體）：

| 操作 | 大約開銷 |
| ------------------------------- | ----------------- |
| msgpack 編碼（小型酬載） | 5–10 µs |
| 服務描述子查詢 | <1 µs |
| 驗證（一般結構描述） | 1–5 µs |
| 方法調用（您的程式碼） | 視情況而定 |
| msgpack 解碼 | 5–10 µs |
| HTTP 框架封裝（Framing） | 50–200 µs |

若需持續性的高吞吐量，建議使用 WebSocket（無逐次呼叫的 HTTP 框架封裝開銷）或 TCP。若是短生命週期且突發性的用戶端請求，HTTP 即可勝任，且能順利穿透任何反向代理伺服器。
