---
sidebar_position: 1
id: "zh-tw/titan/netron"
slug: "/zh-tw/docs/titan/netron"
title: "Netron RPC 遠端程序呼叫"
description: "與傳輸層無關的 RPC 平面 — 跨越 HTTP、WebSocket、TCP 與 Unix 提供一致的服務介面。"
locale: "zh-tw"
canonicalId: "titan/netron"
canonicalSha256: "c5e69ee0023764c0"
---

# Netron RPC 遠端程序呼叫 {#netron-rpc}

Netron 是 Titan 內建的 RPC 平面。它的核心任務非常單純：接收一個 TypeScript 類別，透過網路將其方法公開，並將傳入的呼叫分派回對應的方法。線路上傳輸的格式為二進位 msgpack；而服務契約則由 TypeScript 介面定義。

本頁為 Netron 的入門總覽。各項運作機制的詳細說明請參閱：

| 頁面                                              | 主題                                                   |
| ------------------------------------------------- | ------------------------------------------------------ |
| [服務](./netron/services.md)                      | 定義 `@Service` 類別、描述子與對等節點（peers）        |
| [傳輸層](./netron/transports.md)                  | HTTP / WebSocket / TCP / Unix — 各場景的選型指南       |
| [中介軟體](./netron/middleware.md)                | 逐次呼叫的包裝處理（驗證、速率限制、追蹤）             |
| [身分驗證](./netron/authentication.md)            | 身分識別、宣告（claims）、權限原則（policies）         |
| [串流](./netron/streaming.md)                     | AsyncIterable 方法與背壓（backpressure）控制           |
| [多後端連線](./netron/multi-backend.md)           | 用戶端 → 多部伺服器、容錯移轉、負載平衡                |
| [序列化](./netron/serialization.md)               | 傳輸格式、msgpack、自訂編解碼器（codecs）              |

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

用戶端 — 建立連線以取得 `RemotePeer`，接著解析出具備型別的代理物件（proxy）：

```typescript
const peer  = await app.netron!.connect('http://127.0.0.1:3000');
const users = await peer.queryInterface<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');
```

這就是核心 API 介面。版本控制、路由、序列化、錯誤對應以及追蹤資訊傳遞，全都在這層介面背後自動處理。

> 瀏覽器端用戶端是一個獨立的套件（`@omnitron-dev/netron-browser`），具備專屬的連線 API；本頁主要介紹伺服器端的 `@omnitron-dev/titan/netron` 執行時期。

## Netron 的定位 {#what-netron-is}

Netron 包含幾項明確的功能特性，各自都有清楚的職責範圍：

- **服務描述子系統。** `@Service` 會註冊一份具型別的服務契約；用戶端則依名稱與版本解析該服務。
- **傳輸層抽象化。** 內建四種傳輸協定，皆共用相同的服務介面；同時支援外掛擴充自訂傳輸方式。
- **中介軟體管線（HTTP 傳輸）。** 針對每次呼叫進行包裝，以處理跨領域關注點——例如身分驗證、速率限制、分散式追蹤與日誌記錄。長連線傳輸協定（WS/TCP/Unix）則會在分派請求時行內強制執行驗證，而非透過管線處理。
- **驗證原則框架。** 身分驗證（authentication）與授權（authorisation）為各自獨立的關注點，可透過 `BuiltInPolicies`（`requireRole`、`requireAnyRole`、`requirePermission` 等）組合出彈性的權限原則。
- **多後端用戶端。** 單一用戶端可將請求路由至多台伺服器，並支援健康狀態感知的容錯移轉、斷路器（circuit breaking）以及逐服務的路由規則。
- **串流基礎元件。** `NetronReadableStream` / `NetronWritableStream`（透過 `readable-stream` 實作的物件模式 Node 串流）可透過 WebSocket / TCP / Unix 傳輸長期存在的資料流。`async *` 產生器方法會自動包裝為串流，供遠端呼叫端取用。

## Netron 不是什麼 {#what-netron-is-not}

- **不是服務網格（service mesh）。** 叢集層級的服務探索、mTLS 與流量塑形不在 Netron 的設計範圍內。這類需求請使用真正的服務網格（Linkerd、Istio、Consul Connect）。
- **不是訊息佇列（queue）。** Netron 的呼叫屬於請求／回應模式，其中回應可以是串流。若需要非同步解耦的工作處理，請使用 [`titan-events`](./modules/events) 或 [`titan-notifications`](./modules/notifications)。
- **不是結構描述語言（schema language）。** TypeScript 介面本身就是結構描述，無需維護 `.proto` 檔案或 OpenAPI YAML。

## 效能特性 {#performance-characteristics}

在已暖機的連線（HTTP/1.1、本機 localhost、無中介軟體）下，每次呼叫的開銷約為：

| 操作                            | 約略開銷          |
| ------------------------------- | ----------------- |
| msgpack 編碼（小型酬載）        | 5–10 µs           |
| 服務描述子查詢                  | <1 µs             |
| 驗證（典型結構描述）            | 1–5 µs            |
| 方法叫用（您的程式碼）          | 視實作而定        |
| msgpack 解碼                    | 5–10 µs           |
| HTTP 框架封裝（framing）        | 50–200 µs         |

若追求持續的高吞吐量，建議使用 WebSocket（免除每次呼叫的 HTTP 封裝開銷）或 TCP。若是突發性的短連線用戶端，使用 HTTP 即可勝任，且能順利穿透任何反向代理伺服器。
