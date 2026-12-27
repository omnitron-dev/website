---
sidebar_position: 2
id: "zh-tw/comparison"
slug: "/zh-tw/docs/comparison"
title: "與替代方案比較"
description: "根據現有應用程式的需求評估 Omnitron 架構。"
locale: "zh-tw"
canonicalId: "comparison"
canonicalSha256: "10ab680a08779cda"
---

# 與替代方案比較 {#vs-alternatives}

請根據應用程式的需求來比較不同的技術堆疊。以下合約僅描述 Omnitron 本身；
它們並不代表其設計起源或與其他專案的歷史關聯。相似的 API 並非衍生關係的證據。

如果您正從其中之一進行遷移，[遷移指南](./titan/migrations)會涵蓋實際操作步驟。
本頁著重於**適用性評估**。

## 整體架構概觀 {#the-big-picture}

Omnitron 圍繞著明確劃分的職責進行組織：

```mermaid
flowchart TB
  Nexus["Nexus: dependency injection"] --> Titan["Titan: modules and lifecycle"]
  Titan --> Services["Application services"]
  Netron["Netron: typed RPC and transports"] --> Services
  Omnitron["Omnitron: supervision and control plane"] --> Titan
  Client["Application clients"] --> Netron
```

Titan 負責組合提供者與應用程式生命週期掛鉤。Netron 透過已設定的傳輸層公開服務方法。
Omnitron 管理應用程式處理程序並提供維運 API。Titan 應用程式可在沒有 Omnitron
守護程序的情況下執行。有關套件邊界，請參閱[架構](./foundations/architecture.md)。

## 與 NestJS 比較 {#vs-nestjs}

在評估使用 NestJS 的應用程式時，請明確將其合約對應到 Titan，
而不要假設名稱相似的裝飾器彼此相容。

| 關注點 | Omnitron 合約 | 遷移檢查項目 |
| --- | --- | --- |
| 相依性注入 | Nexus 權杖、提供者與作用域 | 提供者可見性與請求上下文 |
| 應用程式組合 | Titan 模組與動態工廠 | 初始化與關閉順序 |
| 服務公開 | Netron 服務與公開方法 | 用戶端合約、傳輸層與身份驗證 |
| 驗證 | Titan 驗證裝飾器與結構描述 | 輸入／輸出驗證與錯誤轉換 |
| 基礎設施 | 選擇性啟用的 [Titan 模組](./titan/modules) | 實際選項、配接器與連線所有權 |
| 維運 | 選用的 Omnitron 守護程序 | 處理程序設定與部署需求 |

這裡未暗示任何資源佔用或吞吐量排名。請使用應用程式實際採用的相依套件、
傳輸層與正式環境設定，來量測相同的工作負載。

### 選擇 NestJS 的時機… {#pick-nestjs-when}

當現有 NestJS 應用程式的目前行為已符合需求時，保留該應用程式可避免遷移成本。
在評估替換方案之前，請先盤點其整合項目與維運程序。

### 選擇 Omnitron 的時機… {#pick-omnitron-when}

當應用程式需要 Titan 的模組／DI 合約、Netron 服務模型或 Omnitron 的處理程序控制時，
請評估 Titan。在遷移其餘部分之前，先實際驗證一個具代表性的端點及其啟動／關閉路徑。

→ 遷移指南：[從 NestJS 遷移](./titan/migrations/from-nestjs.md)

## 與 tRPC 比較 {#vs-trpc}

對於使用 tRPC 的專案，請比較服務合約與用戶端需求。Netron 用戶端使用共用的
TypeScript 服務介面；傳輸層設定、身份驗證與序列化仍然是應用程式中明確定義的部分。

| 關注點 | 要評估的 Netron/Titan 路徑 |
| --- | --- |
| 合約 | 共用服務介面與公開方法 |
| 傳輸層 | HTTP、WebSocket、TCP 與 Unix 實作；請確認所選傳輸層支援所需功能 |
| 串流 | 支援的串流呼叫與取消行為 |
| 身份驗證 | 已設定的 Netron 身份驗證加上應用程式授權 |
| React 用戶端 | `netron-react` 提供者、Hooks 與查詢快取 |
| 伺服器組合 | 獨立執行的 Netron 或由 Titan 管理的服務 |

請參閱 [Netron](./titan/netron.md) 與 [React 整合](./frontend/netron/react.md)。
這些是架構上的選擇，並不代表與 tRPC API 相容。

### 選擇 tRPC 的時機… {#pick-trpc-when}

對於現有的 tRPC 應用程式，請評估變更 RPC 邊界是否能解決具體需求。
並將用戶端 Hooks、中介軟體、錯誤合約與訂閱機制納入遷移成本考量。

### 選擇 Omnitron 的時機… {#pick-omnitron-when-1}

當 Netron 的服務模型或所需傳輸層適合該應用程式時，請評估 Netron。
加入 Titan 進行 DI 與生命週期管理，再依其實作的行為選擇基礎設施模組。
Omnitron 守護程序則是另一項獨立的維運選擇。

## 與 Fastify / Express / Hono 比較 {#vs-fastify--express--hono}

請將應用程式所需的 HTTP 合約與 Netron 的服務方法合約進行比較。
以路徑為導向的 API 與 RPC 方法介面在用戶端、身份驗證與錯誤處理上有不同的需求。

Omnitron 並未宣稱在吞吐量或套件大小上優於這些專案。在提出任何效能主張前，
請先使用相同的路由、驗證、序列化與連線設定進行可重現的效能基準測試。

### 選擇 HTTP 伺服器的時機… {#pick-the-http-server-when}

當現有 HTTP 邊界的路由與中介軟體已實作所需合約時，請保留目前的實作。
同時需考量依賴路徑、狀態碼、標頭與主體格式的外部用戶端。

### 選擇 Omnitron 的時機… {#pick-omnitron-when-2}

當用戶端可以使用具型別的 RPC 方法時，請評估 Netron 服務邊界。
Titan 可管理該服務的提供者與生命週期。若應用程式仍需要自訂 HTTP 行為，請另外進行測試。

## 與 PM2 / systemd / Docker Compose 比較 {#vs-pm2--systemd--docker-compose}

Omnitron 提供處理程序監管與維運 RPC API。其設定、應用程式生命週期與存取控制
必須與現有的部署管理工具進行對照評估；相似的處理程序管理職責並不代表擁有共同的設計起源。

請在實際的部署路徑上檢查重新啟動原則、關閉逾時限制、環境變數傳遞、日誌處理、
資源限制、持久化與故障復原機制。型別定義中存在某個選項，並不保證該選項在執行時期會被強制執行。

### 選擇 PM2 的時機… {#pick-pm2-when}

如果部署環境目前使用 PM2，請在替換之前先盤點其處理程序定義與重新啟動行為。
確認 Omnitron 部署能保留應用程式所依賴的特定維運保證。

### 選擇 systemd 的時機… {#pick-systemd-when}

對於由 systemd 管理的部署，請考量服務啟動順序、憑證、權限與主機層級原則。
應用程式監管與作業系統服務管理是各自獨立但可共存的職責。

### 選擇 Docker Compose / k8s 的時機… {#pick-docker-compose--k8s-when}

對於容器化部署，請明確維護容器網路、磁碟區與編排需求。
驗證 Omnitron 處理程序擁有者與容器編排器在啟動、重新啟動與關閉期間的互動方式。

### 選擇 Omnitron 的時機… {#pick-omnitron-when-3}

當應用程式需要 Omnitron 的註冊、處理程序控制、檢查與維運 API 時，請評估 Omnitron。
請實際執行完整的部署與復原路徑；單憑一次成功的直接 RPC 呼叫並不足以驗證監管機制。

## 與典型的「現代 TypeScript 技術堆疊」比較 {#vs-the-typical-modern-typescript-stack}

請獨立對應各項應用程式職責：

| 職責 | 套件或應用程式自有的整合 |
| --- | --- |
| DI 與生命週期 | Nexus 與 Titan |
| 服務 RPC | Netron |
| React 用戶端狀態 | `netron-react` |
| UI 元件 | Prism |
| 資料庫整合 | `titan-database`、Kysely 與 Kysera |
| JWT 驗證／資源權杖 | `titan-auth`；登入／工作階段／OAuth 流程需由應用程式程式碼實作 |
| 基礎設施 | 所選用的 Titan 模組及其設定的配接器 |
| 處理程序維運 | Omnitron 守護程序與用戶端 |

套件組合不會自動串接身份驗證、快取失效、健康檢查端點或外部遙測後端。
請在[模組地圖](./titan/modules/module-map.mdx)中檢視每個整合邊界。

## 務實的取捨 {#honest-tradeoffs}

使用這些套件會引入應用程式必須自行承擔維護的合約：服務介面、DI 可見性、
傳輸層行為與生命週期清理。對於現有的資料庫、通知提供者或遙測接收端，
可能需要實作對應的配接器。

請查看各模組頁面以瞭解已實作的行為與已知缺口。我們不對所有宣告選項皆為啟用狀態、
所有後端皆具持久性，或所有裝飾器皆會自動串接提供一概保證。
效能、資源佔用與部署適用性皆需根據目標應用程式的實際實測結果加以驗證。

## 延伸閱讀 {#see-also}

- [遷移指南 / 從 NestJS 遷移](./titan/migrations/from-nestjs.md)
- [遷移指南 / 從 Express 遷移](./titan/migrations/from-express.md)
- [遷移指南 / 從 prom-client 遷移](./titan/migrations/from-prom-client.md)
- [設計原則](./foundations/principles.md) — 為何此技術堆疊採用如此設計
- [架構](./foundations/architecture.md) — 分層組合結構
