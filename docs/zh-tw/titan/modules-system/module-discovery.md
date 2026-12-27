---
sidebar_position: 3
id: "zh-tw/titan/modules-system/module-discovery"
slug: "/zh-tw/docs/titan/modules-system/module-discovery"
title: "模組探索"
description: "模組如何被找到、載入與排序。"
locale: "zh-tw"
canonicalId: "titan/modules-system/module-discovery"
canonicalSha256: "eaa0af1eed0e4d59"
---

# 模組探索 {#module-discovery}

模組探索是**明確的**。Titan 不會在啟動時掃描檔案系統來尋找模組。應用程式載入的每一個模組，都必須能從根模組的 `imports` 圖譜中觸及。

## 探索走訪流程 {#the-discovery-walk}

當 `Application.create(RootModule)` 執行時：

1. 根模組會被加入註冊表。
2. 逐一走訪根模組的每個 `import`。
3. 針對每個匯入的模組，繼續走訪其自身的 `import`。
4. 探索會以廣度優先的方式持續進行，直到沒有新模組出現為止。
5. 每個唯一的模組只會註冊一次。

結果會產生一個經過拓撲排序的模組清單。Provider 會依照此順序註冊到容器中，確保相依項目先於相依者完成註冊。

## 為何採用明確探索 {#why-this-is-explicit}

另一種做法——自動掃描檔案系統——有三個嚴重問題：

- **非預期行為。** 把檔案放錯目錄就會在無聲無息中載入程式碼。重新命名檔案會改變執行時期行為，而 `git diff` 卻看不出這些變化。
- **測試脆弱性。** 只載入部分模組集合的測試，在啟動階段就會與正式環境產生分歧。
- **啟動緩慢。** 檔案系統掃描的擴展性不佳；明確匯入的時間複雜度為 O(實際載入的模組數)，而非 O(儲存庫大小)。

明確的相依圖譜只需多寫幾行 `imports: [...]`，就能換來與程式碼所述完全一致的執行時期行為。

## 已註冊的模組集合 {#the-registered-set}

探索完成後，註冊表中會保存以下內容：

| 屬性 | 型別 |
| ------------------------------------- | --------------------- |
| 模組類別參照 | `Function` |
| 模組名稱（預設為類別名稱） | `string` |
| 模組版本（選填） | `string` |
| 靜態或動態旗標 | `boolean` |
| 已解析的匯入（去除重複後） | `IModule[]` |
| 已解析的 Provider | `Provider[]` |
| 已解析的匯出 | `Token[]` |

可透過 `module:registered` 事件進行檢視，或以程式化方式透過 `app.modules` 存取。

## 偵測循環相依 {#detecting-cycles}

探索走訪會偵測模組之間的循環相依。若發生循環相依，系統會在啟動時擲出錯誤並附上完整的循環路徑：

```
Circular module dependency detected: AuthModule -> SessionModule -> UsersModule -> AuthModule
```

（模組匯入的循環相依會以 `TitanError` 呈現。DI 容器內部的 Provider 層級相依循環則是來自 Nexus 的另一種錯誤 `CircularDependencyError`。）

修正方式屬於結構性調整——將共用部分抽離到第三個模組，或反轉其中一個相依方向（通常透過回呼或介面來實作）。請參閱[循環相依](../di/circular-dependencies.md)。

## 延遲載入 {#lazy-loading}

部分應用程式希望能依需求載入模組（例如隨正式版本發佈但不應在每次啟動時都執行的管理功能，或由功能旗標啟用的選用整合項目）。

Titan 在執行時期並未內建延遲載入模組的功能。建議採用的模式如下：

- **條件式匯入。** 在啟動時根據條件建構根模組的 `imports` 陣列：

  ```typescript
  const imports = [CoreModule, UsersModule];
  if (env.ENABLE_BILLING) imports.push(BillingModule);

  @Module({ imports })
  export class AppModule {}
  ```

- **條件式 Provider。** 在模組內部，使用 Nexus 提供的 `ConditionalProvider` 型別，僅在設定旗標啟用時註冊 Provider：

  ```typescript
  @Module({
    providers: [
      {
        provide:   BillingService,
        useClass:  BillingService,
        condition: (ctx) => ctx.container.resolve(ConfigService).get('billing.enabled'),
        fallback:  { useClass: NoopBillingService },
      },
    ],
  })
  export class BillingModule {}
  ```

  條件式欄位包括 `condition`（對 `ResolutionContext` 進行判斷的述詞函式）與 `fallback`（條件為 false 時使用的 Provider）。來自 `@omnitron-dev/titan/nexus` 的 `createConditionalProvider` 輔助函式會產生相同結構的物件。

這些皆是在 `Application.create` 時期決定的。若要在執行時期真正動態載入或卸載，則屬於多應用程式層級的考量；這類需求請使用 Omnitron 編排器。

關於 Provider 的註冊與解析，請參閱[相依注入](../di/overview.md)。
