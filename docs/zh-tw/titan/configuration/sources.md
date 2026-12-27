---
sidebar_position: 2
id: "zh-tw/titan/configuration/sources"
slug: "/zh-tw/docs/titan/configuration/sources"
title: "設定來源"
description: "檔案、環境變數、命令列參數、物件、遠端位址——匯入設定的各種方式。"
locale: "zh-tw"
canonicalId: "titan/configuration/sources"
canonicalSha256: "3d8f8abe5159fac7"
---

# 設定來源 {#configuration-sources}

每個來源都會產生一個部分設定物件。多個來源會進行合併；最終的聯集就是應用程式所看到的設定。

以下型別結構來自 `@omnitron-dev/titan/module/config` 中實際的 `ConfigSource` 聯集型別：

```typescript
type ConfigSource =
  | IFileConfigSource
  | IEnvironmentConfigSource
  | IArgvConfigSource
  | IObjectConfigSource
  | IRemoteConfigSource;
```

## 五種內建來源類型 {#five-built-in-source-types}

### 檔案 — JSON / YAML / TOML / INI / .env {#file--json--yaml--toml--ini--env}

```typescript
{
  type:     'file',
  path:     'config/default.yaml',
  format?:  'json' | 'yaml' | 'toml' | 'ini' | 'env',  // auto-detected if omitted
  encoding?: 'utf8',
  transform?: (data) => data,
  optional?: false,
}
```

在啟動時讀取檔案。若未指定 `format`，則會根據副檔名自動偵測格式。

> `format` 型別接受 `'toml' | 'ini'`，但目前的 `ConfigLoaderService` 僅支援解析 `json`、`yaml`、`env` 與 `properties`——傳入 `toml`/`ini` 會在載入時拋出錯誤。在載入器支援到位之前，請使用支援的格式之一。

#### `optional` 容許的情況 {#what-optional-forgives}

`optional: true` 代表檔案可以「不存在」，並不代表檔案可以「有錯誤」。

找不到的路徑會回傳 `{}` 並繼續啟動，這正是此選項的用意——例如大多數機器上不會有的、已加入 git 忽略清單的 `config/local.yaml`。但如果檔案「確實存在」卻無法使用——包含無法解析的內容、不支援的 `format`、無法讀取的路徑——無論是否設定 `optional`，都會拋出錯誤。

界線就劃在載入器原本檢查的位置：檔案存在性檢查。過去在選用（optional）YAML 檔案中出現打字錯誤時，載入器會像處理遺失檔案一樣直接跳過，導致應用程式套用預設值啟動，卻沒有任何提示顯示被要求讀取的檔案遭到忽略。這是 `optional` 最無法承受的失敗情境，因為撰寫該檔案的維運人員會以為設定已經生效。

這兩種情況在程式碼中是透過標記來區分——載入器會將該錯誤標記為 `malformed`——而非比對錯誤訊息文字，因此即使錯誤訊息措辭變更，此行為也不會改變。

### 環境變數 {#environment-variables}

```typescript
{
  type:      'env',
  prefix?:   'APP_',
  separator?: '__',                                   // for nested paths
  transform?: 'lowercase' | 'uppercase' | 'camelCase' | (key, value) => any,
}
```

符合 `prefix` 的環境變數會轉換為設定鍵。當 `separator: '__'` 時，`APP_DATABASE__URL` 會成為 `database.url`。

### 命令列參數（Argv） {#argv}

```typescript
{
  type:    'argv',
  prefix?: '--app-',
}
```

讀取命令列旗標參數。

### 內嵌物件 {#inline-object}

```typescript
{
  type: 'object',
  data: { port: 3000, debug: true },
}
```

請注意使用的是 `data`（而非 `value`）。這是一個字面物件，適合用於不值得單獨建立檔案的預設值。

### 遠端 HTTP {#remote-http}

```typescript
{
  type:    'remote',
  url:     'https://config.internal/my-app',
  headers?: { Authorization: 'Bearer …' },
  timeout?: 5_000,
  retry?:   3,
}
```

從 URL 擷取設定。週期性重新擷取的行為取決於實作方式；請查閱 `ConfigLoaderService` 原始碼以了解目前的行為。

## 來源順序 {#source-ordering}

```mermaid
flowchart LR
  S1[file: default.yaml] --> Merge[deep merge]
  S2[file: local.yaml] --> Merge
  S3[env: APP_*] --> Merge
  S4[argv: --app-*] --> Merge
  Merge --> Validate{schema?}
  Validate -- valid --> Frozen[(frozen config)]
  Validate -- invalid --> Throw[/throw TitanError BAD_REQUEST/]
```

來源會依照列出的順序進行合併（深層合併，每個葉節點鍵以後者覆蓋前者）：

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

當自然排列順序不方便時，你也可以在基礎 `IConfigSource` 上明確指定 `priority`。

## 慣例來源配置 {#conventional-source-layout}

常見的設定模式如下：

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [
    { type: 'file', path: 'config/default.yaml' },
    { type: 'file', path: 'config/local.yaml', optional: true },
    { type: 'env',  prefix: 'APP_' },
  ],
})
```

- `default.yaml` — 提交至 git 版本控制，包含合理的預設值。
- `local.yaml` — 由 git 忽略，供開發者本機覆寫設定。
- `APP_*` 環境變數 — 正式環境機密資訊與動態基礎設施參數。

環境專屬檔案（例如 `production.yaml` 等）可透過在啟動時根據應用程式的環境偵測結果動態計算 `path`，並加入額外來源來載入。

## 自訂來源 {#custom-sources}

你可以透過擴充 `ConfigLoaderService`，或實作 `IConfigSource` 搭配註冊墊片（registration shim）來提供自己的載入器。來源介面與載入器位於 `@omnitron-dev/titan/module/config/config-loader.service.ts`。

## 反模式 {#anti-patterns}

- **將機密資訊存放在提交至 git 的檔案中。** `config/default.yaml` 不應包含正式環境機密資訊。請改用環境變數或機密管理服務。
- **從使用者輸入動態組合設定路徑。** 這會造成設定注入（config-injection）安全漏洞。請僅使用靜態路徑或來自可信任來源的值。
- **過於龐大的單體式設定檔。** 一個長達 500 行的 `default.yaml` 很難維護與理解。請依領域拆分為多個檔案並個別載入。
