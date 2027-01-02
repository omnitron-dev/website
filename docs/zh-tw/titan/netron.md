---
sidebar_position: 1
id: "zh-tw/titan/netron"
slug: "/zh-tw/docs/titan/netron"
title: "Netron RPC 遠端程序呼叫"
description: "與傳輸層無關的 RPC 平面——在 HTTP、WebSocket、TCP 與 Unix 上提供相同的服務介面。"
locale: "zh-tw"
canonicalId: "titan/netron"
canonicalSha256: "e7f0a9b5c103a74f"
---

# Netron RPC 遠端程序呼叫 {#netron-rpc}

Netron 是 Titan 內建的 RPC 平面。它只專注做一件事：接收一個 TypeScript 類別、透過網路暴露其方法，並將傳入的呼叫分派回對應的方法。持久性封包傳輸（WebSocket、TCP、Unix）使用二進位 msgpack，而 HTTP 則使用 JSON；其介面契約即是 TypeScript 介面。

本頁為 Netron 的入門總覽。詳細機制說明請參閱以下頁面：

| 頁面                                              | 主題                                                  |
| ------------------------------------------------- | ------------------------------------------------------ |
| [服務](./netron/services.md)                      | 定義 `@Service` 類別、描述子 (descriptor)、對等端 (peer) |
| [傳輸層](./netron/transports.md)                  | HTTP / WebSocket / TCP / Unix —— 何時選擇哪一種         |
| [中介軟體](./netron/middleware.md)                | 逐次呼叫的包裝處理（驗證、速率限制、追蹤）              |
| [身分驗證](./netron/authentication.md)            | 身分、宣告 (claim)、原則 (policy)                       |
| [串流](./netron/streaming.md)                     | AsyncIterable 方法、背壓 (backpressure)                 |
| [多後端](./netron/multi-backend.md)               | 用戶端 → 多部伺服器、容錯移轉、負載平衡                 |
| [序列化](./netron/serialization.md)               | 網路傳輸格式、msgpack、自訂編解碼器                     |

## 快速導覽 {#the-short-tour}

伺服器端 —— 定義服務，然後在執行中的 `Netron` 執行個體上繫結傳輸伺服器：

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

用戶端 —— 連線以取得 `RemotePeer`，接著解析出具型別的代理物件 (proxy)：

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

這就是核心的 API 介面。版本控制、路由、序列化以及錯誤對應都會在其背後自動處理（若要進行分散式追蹤傳播，請在中介軟體與對外呼叫端中明確接線使用 `@omnitron-dev/titan/tracing`）。

> 瀏覽器內使用的用戶端是一個獨立的套件
> （`@omnitron-dev/netron-browser`），具有專屬的連線 API；
> 本頁涵蓋的是伺服器端的 `@omnitron-dev/titan/netron` 執行時期。

## Netron 的定位 {#what-netron-is}

Netron 包含幾項具體的功能模組，每一項都有明確的設計範疇：

- **服務描述子系統。** `@Service` 會註冊具型別的介面契約；用戶端則依名稱與版本進行解析。
- **傳輸層抽象。** 內建四種傳輸協定，皆共用相同的服務介面；並支援外掛自訂傳輸實作。
- **中介軟體管線（HTTP 傳輸）。** 用於處理橫切關注點的逐次呼叫包裝 —— 包含身分驗證、速率限制、追蹤與記錄。持久性傳輸（WS/TCP/Unix）則直接在分派時內嵌強制執行身分驗證，而非透過管線處理。
- **驗證原則框架。** 身分驗證與授權各自獨立，並可透過 `BuiltInPolicies`（`requireRole`、`requireAnyRole`、`requirePermission` 等）組合原則。
- **多後端用戶端。** 單一用戶端可將請求路由至多部伺服器，並支援健康狀態感知的容錯移轉、斷路器以及逐服務路由規則。
- **串流原語。** `NetronReadableStream` / `NetronWritableStream`（透過 `readable-stream` 實作的物件模式 Node 串流）可在 WebSocket / TCP / Unix 上承載長生命週期的資料傳輸。`async *` 產生器方法會自動包裝為串流，供遠端呼叫端使用。

## Netron 不是什麼 {#what-netron-is-not}

- **不是服務網格 (Service Mesh)。** 叢集範圍的服務探索、mTLS 與流量塑形不在設計範疇內。這類需求請使用真正的服務網格（Linkerd、Istio、Consul Connect）。
- **不是訊息佇列。** Netron 呼叫屬於請求／回應模式；回應可以是串流。若需要解耦的非同步作業，請使用 [`titan-events`](./modules/events) 或 [`titan-notifications`](./modules/notifications)。
- **不是結構描述語言 (Schema Language)。** TypeScript 介面本身就是結構描述。無須 `.proto` 檔案，也不需要 OpenAPI YAML。

## 效能特性 {#performance-characteristics}

在已預熱連線上每次呼叫的成本（使用 JSON 的 HTTP/1.1、localhost、無中介軟體 —— 在 WebSocket/TCP/Unix 上進行二進位 msgpack 編碼／解碼約為 5–10 µs）：

| 操作                              | 約略成本          |
| --------------------------------- | ----------------- |
| JSON 編碼（小型酬載）             | 5–15 µs           |
| 服務描述子查詢                    | <1 µs             |
| 驗證（一般結構描述）              | 1–5 µs            |
| 方法調用（您的程式碼）            | 視情況而定        |
| JSON 解碼                         | 5–15 µs           |
| HTTP 框架封裝 (framing)           | 50–200 µs         |

若需持續的高吞吐量，請使用 WebSocket（無須每次呼叫的 HTTP 框架封裝成本）或 TCP。對於突發性的短生命週期用戶端，HTTP 即已足夠，且能順利穿透任何反向代理伺服器。
