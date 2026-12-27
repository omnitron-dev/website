---
sidebar_position: 1
id: "zh-tw/foundations/principles"
slug: "/zh-tw/docs/foundations/principles"
title: "設計原則"
description: "貫穿全端架構的隱私、擁有權、共用契約與可歸責維運機制。"
locale: "zh-tw"
canonicalId: "foundations/principles"
canonicalSha256: "c70e19e0e5eac7e5"
---

# 設計原則 {#principles}

Omnitron 將應用程式程式碼與維運整合進單一系統，讓您能自行託管並進行檢視。隱私、安全性與可靠維運塑造了它的系統邊界。

## 維持明確的擁有權 {#keep-ownership-explicit}

維運人員可自主選擇系統執行的位置、資料儲存的地點，以及誰擁有控制權。系統沒有強制要求的供應商控制平面；維運遙測資料會透過已設定的儲存空間與機群連線直接服務維運人員。

請記錄所有外部連線、區分應用程式權限與維運人員權限，並讓發布與復原結果維持透明可見。這些都是工程契約，而非「只要自行託管就能確保系統安全」的空頭承諾。詳細的邊界規範請參閱[隱私與擁有權指南](./privacy.md)。

## 共用契約 {#share-contracts}

Netron 用戶端無需產生用戶端 SDK 即可直接針對服務介面進行編譯。請將這些型別保留在共用套件中，或使用僅限型別的匯入（type-only imports）。當獨立部署的呼叫端需要不同行為時，請對契約進行版本控制。

TypeScript 型別簽章僅為編譯時期的約束條件。在執行時期，務必驗證輸入資料、驗證呼叫端身分，並對每項受保護的操作進行授權檢查；序列化無法取代這些驗證機制。

## 明確組合模組 {#compose-explicitly}

請在模組中明確宣告提供者（providers）、匯入（imports）與匯出（exports），並在實作有所差異之處使用注入權杖（injection tokens）。組態與日誌記錄預設會註冊為核心模組，其他功能則採取選擇加入（opt-in）的方式啟用。

模組間的相依性依然至關重要。分散式鎖定需要 Redis；資料庫模組則需要驅動程式與有效連線。在組合系統前，請先閱讀[模組總覽](../titan/modules/module-map.mdx)。

Titan 支援選用的檔案系統自動探索功能，但明確的模組註冊能讓啟動時的相依關係更容易審查。

## 讓生命週期可被觀測 {#make-lifecycle-observable}

服務會在初始化與啟動階段取得資源，並於關閉階段釋放這些資源。請設定逾時時間，並確保進行中的工作在關閉時能安全處理。除了正常流程外，也應測試啟動失敗與關閉中斷的情境。

執行順序的說明請參閱[生命週期參考](../titan/application/lifecycle.md)。請避免依賴彼此無關的提供者之間的確切交錯執行順序。

## 分離執行時期與監控機制 {#separate-runtime-from-supervision}

Titan 應用程式本身就是一個標準程序，請依部署環境搭配合適的程序監控工具。當您需要 Omnitron 的專案模型、基礎架構管理、發布工作流程或遠端操作功能時，再引入 Omnitron。

CLI 與 Web Console 皆使用背景常駐程式的 RPC 服務。維運存取具備獨立的身分識別與權限控管；共用傳輸通道並不代表賦予所有呼叫端相同的操作權限。

## 回報實際發生的狀況 {#report-what-happened}

請回傳具型別定義的錯誤、記錄足夠診斷失敗原因的上下文資訊，並避免在公開回應中洩漏敏感細節。就緒狀態（Readiness）、程序成功啟動與部署成功代表不同的狀態聲明，請在各自的權責層級分別驗證。

有關部署實務，請繼續閱讀[正式環境就緒檢查](../deployment/production-readiness.md)。
