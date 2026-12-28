---
sidebar_position: 1
id: "zh-tw/titan/decorators/index"
slug: "/zh-tw/docs/titan/decorators"
title: "裝飾器"
description: "Titan 內建的所有裝飾器 — 它們的功能、使用時機以及匯入來源。"
locale: "zh-tw"
canonicalId: "titan/decorators/index"
canonicalSha256: "238700796648601c"
---

# 裝飾器 {#decorators}

Titan 的裝飾器來自兩個匯入位置：

| 匯入路徑                               | 涵蓋範圍                                                    |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | 核心集合：`Service`、`Injectable`、`Inject`、`Optional`、`Singleton`、`Transient`、`Module`、`PostConstruct`、`PreDestroy` |
| `@omnitron-dev/titan/decorators`       | 完整集合：包含上述所有項目，外加 `Public`、`Auth`、`RateLimit`、`Cache`、`Scoped`、`Request`、`Global`、`Lazy`、`InjectAll`、`InjectMany`、`ConditionalInject`、`Memoize`、`Retry`、`Deprecated`、`Validate`、`Contract`、`NoValidation`、`ValidateInput`、`ValidateOutput`、`WithValidationOptions`、`contract`、`Timeout`、`TimeoutError`、`Retryable`、`Log`、`Monitor`，以及自訂裝飾器輔助函式（`createDecorator`、`createMethodInterceptor`、`createPropertyInterceptor`、`createParameterizedDecorator`、`combineDecorators`、`getCustomMetadata`、`getAllCustomMetadata`、`hasDecorator`、`getDecoratorOptions`） |

在日常程式碼撰寫中，從主進入點匯入核心集合即可。當你需要額外功能時，再使用 `/decorators` 子路徑。

## 類別層級 {#class-level}

### `@Module(options)` {#moduleoptions}

將類別標記為模組。若無此裝飾器，該類別對模組登錄表（registry）而言將是不可見的。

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

將類別標記為可透過 DI 解析的對象。容器可以建構該類別，其建構函式參數會被解析為相依項目。

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` 隱含了 `@Injectable()`。對於非服務類型的輔助類別（例如儲存庫 repository、對應器 mapper、內部公用程式），請使用 `@Injectable()`。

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

// Shared ServiceDescriptor form (from @omnitron-dev/netron-protocol)
@Service(UsersDescriptor)
class UsersService {}

// Defaults — derived from class name
@Service()
class UsersService {}
```

完整識別符格式為 `name@version`。名稱必須符合 `/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` — 僅限拉丁字母、數字與點號（點號用於命名空間）。若提供版本號，則必須為有效的語意化版本（semver）。

`@Service` 隱含了 `@Injectable()`。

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

將模組標記為全域模組 — 其匯出項目無需明確匯入，即可被應用程式中的所有模組看見。

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

請謹慎使用，僅保留給框架基礎設施使用。

## 方法層級 — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

透過 Netron 公開方法（或屬性）。選項物件可包含 `auth`、`transports`、`readonly`、`holds`，以及僅供詮釋資料使用的欄位（`rateLimit`、`cache`、`audit`、`prefetch`）。未加上 `@Public` 的方法在處理程序內部可見，但無法透過 RPC 呼叫。

> **強制執行欄位與僅限詮釋資料欄位：** 在執行時期，Netron 會強制執行 `auth`、
> `transports`、`readonly` 與 `holds`（`holds: true` 會將長輪詢等待
> 時間排除在 HTTP 延遲時間視窗之外）。而 `rateLimit`、`cache`、`audit` 與
> `prefetch` 欄位僅會記錄 Reflect 詮釋資料 — Titan/Netron **不會**
> 自動根據這些欄位強制執行速率限制、回應快取、稽核或預先擷取。
> 若需要執行時期的強制執行機制，請使用 `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit`、
> `@omnitron-dev/titan-cache` 或 Netron 中介軟體。

```typescript
@Service('users@1.0.0')
class UsersService {
  // Plain exposure.
  @Public()
  async findById(id: string) { /* … */ }

  // Enforced RPC options:
  @Public({
    auth:       { roles: ['admin'] },
    transports: ['ws', 'tcp'],
    holds:      false,
  })
  async heavyMethod(query: string) { /* … */ }

  private internalHelper() { /* not exposed */ }
}
```

`@Public` 採用**明確選擇加入（opt-in）**機制。預設為內部存取 — 在處理程序內部看起來運作正常的方法，不應在沒有明確決策的情況下默默變成可透過 RPC 呼叫。

成員的 `transports` 清單會限縮服務本身的傳輸清單，而不能擴大它。省略代表不設限，而 `[]` 則拒絕所有遠端傳輸。相同的規則適用於方法與屬性，以及 HTTP 與持續性傳輸。請參閱[傳輸邊界](../netron/transports.md#configuring-transports)。`@Public({ transports: [...] })` 與獨立的 `@Auth(...)` 無論裝飾器順序為何皆可組合使用；傳輸選項絕不會清除授權要求。

### `@Auth(config)` {#authconfig}

為方法設定驗證（authentication）與授權（authorisation）。可搭配 `@Public()` 使用，讓職責分離更清晰。`AuthConfig` 的結構如下：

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

原則框架（請參閱 `@omnitron-dev/titan/netron/auth` 中的 `BuiltInPolicies`）提供了可重複使用的 `requireRole`、`requireAnyRole`、`requireAllRoles`、`requirePermission` 等原則函式。

→ [Netron 驗證](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

使用來自 `@omnitron-dev/titan/netron/auth` 的 `RateLimitConfig`，在方法上記錄 Reflect 速率限制詮釋資料（`method:rateLimit`）：

```typescript
@Public()
@RateLimit({
  defaultTier: { name: 'free', limit: 10, burst: 20 },
  tiers: {
    premium: { name: 'premium', limit: 100, burst: 150 },
  },
  window: 60_000,
})
async searchDocuments(query: string) { /* … */ }
```

`RateLimitConfig` 沒有頂層 `limit` 屬性 — 限制是透過 `defaultTier` 與 `tiers` 來設定的（每個 `RateLimitTier` 都需要 `name: string`）。

> **僅限詮釋資料：** 來自 `@omnitron-dev/titan/decorators` 的 `@RateLimit` 僅會
> 附加 Reflect 詮釋資料；Netron 在分派（dispatch）期間**不會**自動強制執行該限制。
> 若要在執行時期強制執行速率限制，請在傳輸層使用 `TransportRequestLimiter`、
> Netron HTTP 速率限制中介軟體，或是使用從 `@omnitron-dev/titan-ratelimit` 匯出的
> 包裝式 `@RateLimit` 裝飾器（該裝飾器接收 `windowMs` 而非 `window`）。

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

在方法上記錄 Reflect 快取詮釋資料（`method:cache`）：

```typescript
@Public()
@Cache({
  ttl:          30_000,                          // ms
  keyGenerator: (args) => `user:${args[0]}`,     // optional
  invalidateOn: ['user:updated'],                // optional
  maxSize:      1_000,
})
async findById(id: string) { /* … */ }
```

> **僅限詮釋資料：** 來自 `@omnitron-dev/titan/decorators` 的 `@Cache` **不會**
> 包裝或快取方法呼叫本身 — 它僅會儲存詮釋資料，供自訂攔截器或工具程式使用。
> 若要實現實際的快取功能，請從 `@omnitron-dev/titan-cache` 注入 `CacheService`，
> 或使用 `@Memoize()` 進行個別執行個體的記憶體內記憶化（memoisation）。

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` 與 `@Contract(contract)` {#validateschema-options-and-contractcontract}

依據 Zod 結構描述（schema）驗證輸入（並可選擇驗證輸出）。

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

`@Validate` 是一個**方法**裝飾器。它接收一個包含 Zod 結構描述的 `MethodContract` 選項物件（`{ input?, output?, errors?, stream?, options? }`）— 既非單純的結構描述，也不是參數裝飾器。

來自 `@omnitron-dev/titan/decorators` 的其他驗證匯出項目包括：`ValidateInput`、`ValidateOutput`、`NoValidation`、`WithValidationOptions`、`Contract`（類別層級裝飾器）、`contract`（建構器），以及 `Contracts`（合約範本命名空間，例如 `Contracts.crud(...)`）。

→ [驗證](../validation/overview.md)

## 方法層級 — 公用程式 {#method-level--utilities}

### `@Memoize()` {#memoize}

以參數的 `JSON.stringify` 結果作為鍵值，針對個別執行個體記憶化（memoisation）方法結果。僅存於記憶體中，生命週期與該執行個體相同。

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

在方法失敗時進行重試，每次嘗試之間採用**固定**延遲時間。`attempts` 預設為 3，`delay` 預設為 1000 ms。

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

若要直接以裝飾器形式使用指數退避（exponential backoff）與述詞篩選（predicate filtering），請使用來自 `@omnitron-dev/titan/decorators` 的 `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`，或將來自 `@omnitron-dev/titan/utils` 的 `computeBackoff` 與你自己的重試迴圈結合使用。請參閱[彈性機制 / 重試](../resilience/retry.md)。

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

將方法標記為已棄用，並在**每次呼叫時記錄警告**（透過執行個體的 `logger` / `_logger` / `log`，或退回使用主控台警告輸出）。

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`、`@Retryable(...)`、`@Log({...})`、`@Monitor({...})` {#timeout-ms--retryable-log-monitor}

從 `@omnitron-dev/titan/decorators` 匯出的其他公用程式方法攔截器（以及 `TimeoutError`）。與僅限詮釋資料的 RPC 裝飾器不同，這些裝飾器會在執行時期包裝 `descriptor.value`。

## 參數層級 {#parameter-level}

### `@Inject(token)` {#injecttoken}

指定此參數的 DI 權杖（token）。對於 Symbol 權杖與多重權杖（multi-token）為必填；對於類別權杖則為選填（會從建構函式詮釋資料自動偵測）。

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

將該相依項目設為選填。若未註冊任何提供者，該參數將會收到 `undefined`。

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`、`@InjectMany(token)` {#injectalltoken-injectmanytoken}

注入所有註冊於指定多重權杖的提供者。

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

當 `condition(context)` 成立時條件式注入 `token`，否則改用備援值 `fallback`。

### `@Value(path, default?)`、`@InjectEnv(key, default?)`、`@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

從組態來源注入值。`@Value` 會透過組態樹進行解析；`@InjectEnv` 會讀取 `process.env`；`@InjectConfig` 則透過 `ConfigService` 讀取（請參閱[組態設定](../configuration/overview.md)）。

## 屬性層級 {#property-level}

### `@Lazy(tokenFactory)` {#lazytokenfactory}

屬於**屬性裝飾器**（而非建構函式參數裝飾器），會在類別屬性上定義延遲 getter，並在首次存取時解析該相依項目。用於打破循環相依（circular dependencies）。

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

請區分**詮釋資料裝飾器**與**包裝式攔截器**：

- `@Public`、`@Auth`、`@RateLimit`、`@Cache` 與 `@Validate` 僅會呼叫 `Reflect.defineMetadata(...)`。無論以何種順序堆疊它們，產生的詮釋資料完全相同；呼叫時期的執行順序是由 Netron 的請求管線決定，而非宣告順序。
- 以 `createMethodInterceptor` 建構的包裝式攔截器（`@Memoize`、`@Retry`、`@Retryable`、`@Timeout`、`@Log`、`@Monitor`、`@Deprecated`）會包裝 `descriptor.value`，因此最外層的包裝器會在進入時最先執行，並在回傳時最後執行。

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })
async dangerousOp(input: Input) { /* … */ }
```

→ 堆疊指引請參閱[方法特性](./method-traits.md)。

## 反模式 {#anti-patterns}

- **使用 `@Public` 裝飾私有方法。** 私有方法並非設計給外部呼叫；使其成為可透過 RPC 呼叫的項目會帶來安全性風險。
- **預期來自 `@omnitron-dev/titan/decorators` 的 `@RateLimit` 或 `@Cache` 會在執行時期強制執行限制或快取。** 它們僅會寫入 Reflect 詮釋資料；若需要執行時期的強制執行機制，請使用 `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` 與 `@omnitron-dev/titan-cache`。
- **使用 `@Memoize` 進行跨執行個體快取。** 記憶化僅限於單一執行個體。若要在不同呼叫與執行個體之間共享快取，請從 `@omnitron-dev/titan-cache` 注入 `CacheService`。
- **裝飾建構函式。** 在 Titan 中，建構函式上的裝飾器不會產生任何作用 — 框架讀取的是類別層級的裝飾器，而非建構函式層級。請將詮釋資料移至類別上。
