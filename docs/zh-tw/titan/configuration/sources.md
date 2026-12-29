---
sidebar_position: 2
id: "zh-tw/titan/configuration/sources"
slug: "/zh-tw/docs/titan/configuration/sources"
title: "設定來源"
description: "檔案、環境變數、命令列參數、物件、遠端來源——所有將設定載入應用程式的方式。"
locale: "zh-tw"
canonicalId: "titan/configuration/sources"
canonicalSha256: "660e7aa43c8e084f"
---

# 設定來源 {#configuration-sources}

每個來源都會產生一個部分設定物件。多個來源會進行合併；合併後的聯集就是您的應用程式最終看到的設定。

以下結構是來自 `@omnitron-dev/titan/module/config` 的實際 `ConfigSource` 聯集型別：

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

在啟動時讀取檔案。如果未指定 `format`，系統會根據副檔名自動偵測格式。

> `format` 型別雖接受 `'toml' | 'ini'`，但目前的
> `ConfigLoaderService` 僅支援解析 `json`、`yaml`、`env` 與
> `properties` —— 傳入 `toml`/`ini` 會在載入時期拋出錯誤。
> 在載入器正式支援之前，請使用上述已支援的格式。

#### `optional` 容許的狀況 {#what-optional-forgives}

`optional: true` 表示檔案可以**不存在**，但不代表檔案內容可以**有誤**。

找不到路徑時會回傳 `{}` 並繼續啟動流程，這正是此選項的用意——例如大多數機器上都沒有、且被 git 忽略的 `config/local.yaml`。然而，只要檔案**存在**卻無法使用——無論是內容無法解析、不支援的 `format`，或是路徑無法讀取——不論是否設定 `optional`，都會拋出錯誤。

界線就劃在載入器本身進行的「存在性檢查」。過去，可選 YAML 檔案中的打字錯誤會像檔案不存在一樣被直接略過，導致應用程式套用預設值啟動，卻沒有任何提示說明被要求讀取的檔案遭到忽略。這是 `optional` 最無法容忍的失敗情況，因為撰寫該檔案的維運人員會誤以為設定已經生效。

這兩種情況在程式碼中透過明確標記區分——載入器會將錯誤標記為 `malformed`——而非比對錯誤訊息文字，因此即使訊息措辭變更，此行為也不會受影響。

### 環境變數 {#environment-variables}

```typescript
{
  type:      'env',
  prefix?:   'APP_',
  separator?: '__',                                   // for nested paths
  transform?: 'lowercase' | 'uppercase' | 'camelCase' | (key, value) => any,
}
```

符合 `prefix` 的環境變數會轉換為設定鍵。當 `separator: '__'` 時，
`APP_DATABASE__URL` 會成為 `database.url`。

### 命令列參數（Argv） {#argv}

```typescript
{
  type:    'argv',
  prefix?: '--app-',
}
```

讀取命令列旗標。

### 內聯物件 {#inline-object}

```typescript
{
  type: 'object',
  data: { port: 3000, debug: true },
}
```

請注意屬性名稱為 `data`（而非 `value`）。這是一個常值物件，
適合用來存放不需要獨立成檔案的預設值。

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

每次呼叫 `load()` / `reload()` 時會擷取一次設定（它**不會**定期輪詢）。`ConfigLoaderService.loadRemote()` 預設使用 `timeout: 5_000` 毫秒與 `retry: 3` 次重試；當遇到 `5xx`、`408`、`429`、`AbortError` 以及暫時性網路錯誤時，會採用 200 毫秒至 2 秒的指數退避加上隨機抖動（jitter）進行重試。

## 來源順序 {#source-ordering}

```mermaid
flowchart LR
  S1[file: default.yaml] --> Merge[deep merge]
  S2[file: local.yaml] --> Merge
  S3[env: APP_*] --> Merge
  S4[argv: --app-*] --> Merge
  Merge --> Validate{schema?}
  Validate -- valid --> Ready[(loaded config)]
  Validate -- invalid --> Throw[/throw TitanError BAD_REQUEST/]
```

來源會依照列出的順序進行合併（深層合併 —— 每個葉節點鍵以後者優先）：

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

當自然順序不便安排時，您也可以在基底 `IConfigSource` 上明確指派 `priority`。

## 慣用來源配置 {#conventional-source-layout}

常見的配置模式：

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

- `default.yaml` —— 提交至 git 的合理預設值。
- `local.yaml` —— 被 git 忽略的開發者本機覆寫設定。
- `APP_*` 環境變數 —— 正式環境機密資訊與動態基礎設施參數。

特定環境的檔案（例如 `production.yaml` 等）可透過新增額外來源來載入，其 `path` 會在啟動時依據應用程式的環境偵測結果動態計算。

## 自訂來源 {#custom-sources}

您可以透過繼承 `ConfigLoaderService` 或實作 `IConfigSource` 搭配註冊墊片（registration shim）來提供自訂載入器。兩者皆由 `@omnitron-dev/titan/module/config` 匯出。

## 反模式 {#anti-patterns}

- **將機密資訊存放在提交至 git 的檔案中。** `config/default.yaml`
  不應包含正式環境的機密資訊。請改用環境變數或機密管理工具。
- **使用來自使用者輸入的動態設定路徑。** 這會造成設定注入漏洞。
  請僅使用靜態路徑或來自受信任來源的值。
- **龐大的單體式設定檔。** 一個長達 500 行的 `default.yaml`
  會非常難以理解與維護。請依照領域拆分為多個檔案並分別載入。
