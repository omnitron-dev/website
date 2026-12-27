---
sidebar_position: 1
id: "zh-tw/titan/decorators/index"
slug: "/zh-tw/docs/titan/decorators"
title: "裝飾器"
description: "Titan 隨附的每個裝飾器——其用途、使用時機與匯入來源。"
locale: "zh-tw"
canonicalId: "titan/decorators/index"
canonicalSha256: "f3f8f07f288bd5f0"
---

# 裝飾器 {#decorators}

Titan 的裝飾器來自兩個位置：

| 匯入路徑 | 包含項目 |
| --- | --- |
| `@omnitron-dev/titan` | 核心組合：`Service`、`Injectable`、`Inject`、`Optional`、`Singleton`、`Transient`、`Module`、`PostConstruct`、`PreDestroy` |
| `@omnitron-dev/titan/decorators` | 完整組合：包含上述所有項目，再加上 `Public`、`Auth`、`RateLimit`、`Cache`、`Scoped`、`Request`、`Global`、`Memoize`、`Retry`、`Deprecated`、`Validate`、`Contract`、`NoValidation`、`ValidateInput`、`ValidateOutput`、`contract`、`Timeout`、`Retryable`、`Log`、`Monitor` |

日常開發時，從主進入點匯入核心組合即可；當需要額外裝飾器時，再使用 `/decorators` 子路徑。

## 類別層級 {#class-level}

### `@Module(options)` {#moduleoptions}

將類別標記為模組。若未加上此裝飾器，該類別將無法被模組登錄表辨識。

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ [定義模組](../modules-system/defining-modules.md)

### `@Injectable(options?)` {#injectableoptions}

將類別標記為可透過 DI 解析。容器可將其具現化，且其建構函式參數會被解析為相依項目。

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` 已隱含 `@Injectable()`。非服務類型的輔助類別（例如 repository、mapper、內部工具類別）請使用 `@Injectable()`。

→ [提供者](../di/providers.md)

### `@Service(options?)` {#serviceoptions}

將類別標記為 Netron RPC 服務。

```typescript
// String form — name + optional version
@Service('users@1.0.0')
class UsersService {}

// Object form
@Service({ name: 'users', version: '1.0.0' })
class UsersService {}

// Just a name (version becomes empty / unversioned)
@Service('users')
class UsersService {}

// Defaults — derived from class name
@Service()
class UsersService {}
```

完整識別碼格式為 `name@version`。名稱必須符合
`/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` — 僅限英文字母、數字與句點（句點用於命名空間分隔）。若提供版本，則必須為有效的 semver 格式。

`@Service` 已隱含 `@Injectable()`。

→ [Netron 服務](../netron/services.md)

### 作用域簡寫 {#scope-shorthands}

```typescript
import { Singleton, Transient, Scoped, Request } from '@omnitron-dev/titan/decorators';

@Singleton()
class CacheService {}

@Transient()
class RequestBuilder {}

@Request()
class RequestContext {}
```

`Singleton` 與 `Transient` 也會從主進入點重新匯出；`Scoped` 與 `Request` 則位於 `/decorators`。

→ [作用域](../di/scopes.md)

### `@Global()` {#global}

將模組標記為全域模組 — 其匯出項目對應用程式中的每個模組都可見，無須明確匯入。

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

請謹慎使用，僅保留給框架基礎架構。

## 方法層級 — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

透過 Netron 公開方法（或屬性）。選項物件可包含 `auth`、`rateLimit`、`cache`、`audit`、`prefetch`、`transports`、`readonly` 設定。未加上 `@Public` 的方法僅在處理程序內部可見，無法透過 RPC 呼叫。

```typescript
@Service('users@1.0.0')
class UsersService {
  // Plain exposure.
  @Public()
  async findById(id: string) { /* … */ }

  // Inline configuration of everything @Public knows about.
  @Public({
    auth:      { roles: ['admin'] },
    rateLimit: { limit: 100, window: 60_000 },
    cache:     { ttl: 30_000 },
    transports: ['ws', 'tcp'],
  })
  async heavyMethod(query: string) { /* … */ }

  private internalHelper() { /* not exposed */ }
}
```

`@Public` 採取**選擇加入（opt-in）**機制。預設皆為內部方法 — 在處理程序內部看似正常的方法，不應在未經明確決定的情況下默默開放為可透過 RPC 呼叫。

成員的 `transports` 清單會限縮服務本身的傳輸清單，無法將其放寬。省略表示不限制，`[]` 則拒絕所有遠端傳輸。此規則同樣適用於方法與屬性、HTTP 與持續性傳輸。請參閱[傳輸邊界](../netron/transports.md#configuring-transports)。`@Public({ transports: [...] })` 與獨立的 `@Auth(...)` 無論裝飾器順序為何皆可組合使用；傳輸選項絕不會消除授權要求。

### `@Auth(config)` {#authconfig}

設定方法的驗證與授權。建議搭配 `@Public()` 使用，以維持更清楚的關注點分離。`AuthConfig` 的結構如下：

```typescript
@Public()
@Auth({
  roles:       ['admin'],          // ANY role grants access
  permissions: ['users:read'],     // ALL permissions required
  scopes:      ['user.read'],      // ALL OAuth2 scopes required
  policies:    ['policy.name'],    // or { all: [...] } / { any: [...] } / expression
  allowAnonymous: false,
  inherit:        true,
  override:       false,
})
async findById(id: string) { /* … */ }
```

策略框架（請參閱 `@omnitron-dev/titan/netron/auth` 中的 `BuiltInPolicies`）提供可重複使用的 `requireRole`、`requireAnyRole`、`requireAllRoles`、`requirePermission` 及類似策略。

→ [Netron 驗證機制](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

設定速率限制。基本結構如下：

```typescript
@Public()
@RateLimit({ limit: 100, window: 60_000 })   // 100 requests per minute
async searchDocuments(query: string) { /* … */ }
```

進階（分級式）結構如下：

```typescript
@Public()
@RateLimit({
  defaultTier: { name: 'free',    limit: 10,  burst: 20  },
  tiers:       { premium:        { limit: 100, burst: 150 } },
  window:      60_000,
})
async searchDocuments(query: string) { /* … */ }
```

實際的 `RateLimitConfig` 定義位於 `@omnitron-dev/titan/netron/auth/rate-limiter.ts`。

此裝飾器僅**記錄**限制：它會寫入供 Netron 授權層讀取的中繼資料。另一個從 `@omnitron-dev/titan-ratelimit` 匯出的同名裝飾器則會**包裝**該方法並親自強制執行限制。兩者可透過匯入路徑與選項名稱區分 — 此處使用 `window`，而該套件使用 `windowMs` — 因此混用兩者的程式碼雖然能通過編譯，但實際行為卻會與表面看起來的截然不同。

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

快取方法執行結果。結構如下：

```typescript
@Public()
@Cache({
  ttl:          30_000,                          // ms
  keyGenerator: (args) => `user:${args[0]}`,     // optional; default uses args hash
  invalidateOn: ['user:updated'],                // events that bust this cache
  maxSize:      1_000,
})
async findById(id: string) { /* … */ }
```

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` 與 `@Contract(contract)` {#validateschema-options-and-contractcontract}

根據 Zod schema 驗證輸入（以及選用的輸出）。

```typescript
import { z } from '@omnitron-dev/titan/validation';
import { Validate, ValidateInput } from '@omnitron-dev/titan/decorators';

@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  // input is parsed and trusted here.
}

// Input-only shorthand — equivalent to @Validate({ input: schema })
@Public()
@ValidateInput(CreateUserSchema)
async createAlt(input: z.infer<typeof CreateUserSchema>) { /* … */ }

@Public()
@Validate({ input: FindByIdInput, output: UserSchema })
async findById(input: { id: string }) { /* input and output validated */ }
```

`@Validate` 是**方法**裝飾器。它接收包含 Zod schema 的 `MethodContract` 選項物件（`{ input?, output?, errors?, stream?, options? }`）— 而非單純的 schema，也不是參數裝飾器。

其他驗證裝飾器：`ValidateInput`、`ValidateOutput`、`NoValidation`、`Contracts`（類別層級）、`contract`（建構器）。

→ [驗證](../validation/overview.md)

## 方法層級 — 工具 {#method-level--utilities}

### `@Memoize()` {#memoize}

以引數的 `JSON.stringify` 結果作為鍵值，針對單一執行個體進行方法結果記憶化（memoisation）。僅存於記憶體中，生命週期與該執行個體相同。

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

在方法失敗時以**固定**延遲間隔進行重試。`attempts` 預設為 3，`delay` 預設為 1000 ms。

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

若需要指數退避（exponential backoff）及分類器驅動的決策邏輯，請搭配 `@omnitron-dev/titan/utils` 中的 `computeBackoff` 輔助函式自行實作重試迴圈。請參閱[彈性機制／重試](../resilience/retry.md)。

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

將方法標記為已棄用。僅作為中繼資料；框架不會自動記錄警告訊息。

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`、`@Retryable(...)`、`@Log({...})`、`@Monitor({...})` {#timeout-ms--retryable-log-monitor}

位於 `@omnitron-dev/titan/decorators/utility.ts` 中的其他工具攔截器。較少使用；請參閱原始碼以取得目前的簽章定義。

## 參數層級 {#parameter-level}

### `@Inject(token)` {#injecttoken}

指定此參數的 DI token。對於 symbol token 與 multi-token 為必填；對於類別 token 則為選填（會自動從建構函式中繼資料偵測）。

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

將相依項目設為選填。若未註冊對應的提供者，參數將會收到 `undefined`。

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`、`@InjectMany(token)` {#injectalltoken-injectmanytoken}

注入所有註冊於同一 multi-token 下的提供者。

### `@Value(path, default?)`、`@InjectEnv(key, default?)`、`@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

從組態來源注入值。`@Value` 會透過組態樹解析；`@InjectEnv` 會讀取 `process.env`；`@InjectConfig` 則透過 `ConfigService` 讀取（請參閱[組態管理](../configuration/overview.md)）。

### `@Lazy(tokenFactory)` {#lazytokenfactory}

注入於首次使用時才延遲解析的 token，用於打破循環相依。

→ [循環相依](../di/circular-dependencies.md)

## 生命週期裝飾器 {#lifecycle-decorators}

### `@PostConstruct()`、`@PreDestroy()` {#postconstruct-predestroy}

標記在 `onInit` / `onDestroy` 生命週期階段執行的方法。

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

等同於實作 `OnInit` / `OnDestroy` 介面。請參閱[生命週期裝飾器](./lifecycle.md)。

## 裝飾器順序 {#decorator-order}

堆疊裝飾器時，宣告順序為**由外而內**；呼叫時的執行順序則為**由內而外**：

```typescript
@Public()                                              //  ← outer
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, runs first
async dangerousOp(input: Input) { /* … */ }
```

→ 堆疊指引請參閱[方法特性](./method-traits.md)。

## 反模式 {#anti-patterns}

- **使用 `@Public` 裝飾私有方法。** 私有方法並非設計給外部呼叫；將其開放為可透過 RPC 呼叫會帶來安全性風險。
- **內嵌設定與裝飾器混用。** `@Public({ auth: …, rateLimit: …, cache: … })` 等同於堆疊 `@Public() @Auth(…) @RateLimit(…) @Cache(…)`。請為每個專案選擇一種風格並保持一致。
- **使用 `@Memoize` 進行跨執行個體快取。** 記憶化僅限於單一執行個體。若要在不同呼叫與用戶端之間共用快取，請使用 `@Cache`。
- **裝飾建構函式。** 在 Titan 中對建構函式加上裝飾器不會有任何作用 — 框架讀取的是類別層級的裝飾器，而非建構函式層級。請將中繼資料移至類別上。
