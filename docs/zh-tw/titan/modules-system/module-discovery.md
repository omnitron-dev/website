---
sidebar_position: 3
id: "zh-tw/titan/modules-system/module-discovery"
slug: "/zh-tw/docs/titan/modules-system/module-discovery"
title: "模組探索"
description: "如何尋找、載入與排序模組。"
locale: "zh-tw"
canonicalId: "titan/modules-system/module-discovery"
canonicalSha256: "e7e1f87b73607e59"
---

# 模組探索 {#module-discovery}

在 `Application.create(...)` 中，模組探索預設為**明確宣告（explicit by default）**。
除非您透過 `autoDiscovery: true` / `scanPaths` 或 `app.discoverModules()` 選擇啟用檔案系統探索，否則應用程式載入的每個模組都必須可從根模組的 `imports` 圖譜到達（請注意，`titan()` 簡易 API 預設會啟用 `autoDiscovery: true`）。

## 探索走訪 {#the-discovery-walk}

當 `Application.create(RootModule)` 執行時：

1. 根模組會被加入註冊表。
2. 走訪根模組的每個 `import`。
3. 針對每個匯入的模組，走訪其 `import`。
4. 探索會以廣度優先（breadth-first）持續進行，直到沒有新模組出現為止。
5. 每個不重複的模組只會註冊一次。

結果會得到一個依拓撲排序的模組清單。Provider 會依照此順序註冊到容器中，以確保相依項目排在相依者之前。

## 為何採用明確宣告 {#why-this-is-explicit}

另一種做法——自動掃描檔案系統——有三個嚴重的問題：

- **非預期的載入。** 將檔案放錯目錄就會在不知不覺中載入程式碼。重新命名檔案也會改變執行時期行為，而 `git diff` 卻看不出這種變化。
- **測試脆弱性。** 只載入部分模組集合的測試，在啟動時會與正式環境產生分歧。
- **啟動緩慢。** 檔案系統走訪的擴展性不佳；明確匯入的複雜度是 O(實際載入的模組數)，而非 O(儲存庫大小)。

明確的圖譜只需多寫幾行 `imports: [...]`，就能換來與程式碼所述完全一致的執行時期行為。

## 已註冊集合 {#the-registered-set}

探索完成後，註冊表會保存以下內容：

| 屬性 | 型別 |
| ------------------------------------- | --------------------- |
| 模組類別參考 | `Function` |
| 模組名稱（預設為類別名稱） | `string` |
| 模組版本（選填） | `string` |
| 靜態或動態旗標 | `boolean` |
| 已解析的匯入（去重後） | `IModule[]` |
| 已解析的 Provider | `Provider[]` |
| 已解析的匯出 | `Token[]` |

可透過 `module:registered` 事件或以程式設計方式透過 `app.modules` 來檢視。

## 偵測循環相依 {#detecting-cycles}

探索走訪會偵測模組之間的循環。若出現循環，啟動時會擲出包含完整循環路徑的錯誤：

```
Circular module dependency detected: AuthModule -> SessionModule -> UsersModule -> AuthModule
```

（模組匯入循環會以 `TitanError` 的形式呈現；DI 容器內部的 Provider 層級相依循環則是來自 Nexus 的獨立 `CircularDependencyError`。）

修正方式屬於結構性調整——將共用部分擷取到第三個模組，或反轉其中一項相依性（通常透過回呼函式或介面）。請參閱[循環相依](../di/circular-dependencies.md)。

## 延遲載入 {#lazy-loading}

某些應用程式希望按需載入模組（例如隨附於正式環境但不應在每次啟動時執行的管理功能，或由功能旗標啟用的選用整合項目）。

針對啟動後的動態模組註冊，`Application` 公開了 `app.registerDynamic(module)`。若要在啟動時進行選擇，建議的模式如下：

- **條件式匯入。** 在啟動時根據條件建置根模組的 `imports` 陣列：

  ```typescript
  const imports = [CoreModule, UsersModule];
  if (env.ENABLE_BILLING) imports.push(BillingModule);

  @Module({ imports })
  export class AppModule {}
  ```

- **條件式 Provider。** 在模組內部，使用來自 Nexus 的 `ConditionalProvider` 型別，僅在設定了組態旗標時才註冊 Provider：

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

  條件欄位包含 `condition`（對 `ResolutionContext` 進行判斷的述詞）與 `fallback`（當條件為 false 時使用的 Provider）。來自 `@omnitron-dev/titan/nexus` 的 `createConditionalProvider` 輔助函式會產生相同的結構。

這些都是在 `Application.create` 時期決定的。在執行時期真正動態載入或卸載屬於多應用程式層級的考量；若需此功能，請使用 Omnitron 協調器（orchestrator）。

關於 Provider 的註冊與解析，請參閱[相依性注入](../di/overview.md)。
