---
sidebar_position: 1
id: "zh-tw/titan/decorators/index"
slug: "/zh-tw/docs/titan/decorators"
title: "裝飾器"
description: "Titan 提供的所有裝飾器——各自的功能、使用時機與匯入路徑。"
locale: "zh-tw"
canonicalId: "titan/decorators/index"
canonicalSha256: "82f9e70a74cf1979"
---

# 裝飾器 {#decorators}

Titan 的裝飾器來自兩個位置：

| 匯入路徑 | 涵蓋範圍 |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan` | 核心集合：`Service`、`Injectable`、`Inject`、`Optional`、`Singleton`、`Transient`、`Module`、`PostConstruct`、`PreDestroy` |
| `@omnitron-dev/titan/decorators` | 完整集合：包含上述所有項目，再加上 `Public`、`Auth`、`RateLimit`、`Cache`、`Scoped`、`Request`、`Global`、`Lazy`、`InjectAll`、`InjectMany`、`ConditionalInject`、`Value`、`InjectEnv`、`InjectConfig`、`Memoize`、`Retry`、`Deprecated`、`Validate`、`Contract`、`NoValidation`、`ValidateInput`、`ValidateOutput`、`WithValidationOptions`、`contract`、`Contracts`、`contractBuilder`、`Timeout`、`TimeoutError`、`Retryable`、`Log`、`Monitor`，以及自訂裝飾器輔助函式（`createDecorator`、`createMethodInterceptor`、`createPropertyInterceptor`、`createParameterizedDecorator`、`combineDecorators`、`getCustomMetadata`、`getAllCustomMetadata`、`hasDecorator`、`getDecoratorOptions`——請注意 `CustomDecoratorConfig.hooks.onResolve` 在 `v0.4.48` 執行時期尚未實作） |

日常開發時請從主進入點匯入核心集合；需要額外裝飾器時再使用 `/decorators` 子路徑。

## 類別層級 {#class-level}

### `@Module(options)` {#moduleoptions}

將類別標記為模組。若缺少此裝飾器，該類別將無法被模組登錄表識別。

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

將類別標記為可透過相依性注入（DI）解析的項目。容器可負責建立其實例，並自動解析其建構函式參數的相依項目。

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` 會隱含 `@Injectable()`。對於非服務類型的輔助類別（例如儲存庫、對應器、內部公用程式），請使用 `@Injectable()`。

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

完整識別碼格式為 `name@version`。名稱必須符合 `/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/`——僅允許英文字母、數字與點號（點號用於命名空間分隔）。若提供版本號，則必須為有效的語意化版本（semver）。

`@Service` 會隱含 `@Injectable()`。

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

將模組標記為全域模組——應用程式中的每個模組無須明確匯入，即可存取其匯出的項目。

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

請謹慎使用，僅保留給框架基礎架構使用。

## 方法層級 — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

透過 Netron 公開方法（或屬性）。選項物件可包含 `auth`、`transports`、`readonly`、`holds`，以及僅用於中繼資料的欄位（`rateLimit`、`cache`、`audit`、`prefetch`）。未加上 `@Public` 的方法僅在處理程序內部可見，無法透過 RPC 呼叫。

> **強制執行欄位 vs 僅中繼資料欄位：** 在執行時期，Netron 會強制執行 `auth`、`transports`、`readonly` 與 `holds`（`holds: true` 會將長輪詢等待時間排除在 HTTP 延遲時間視窗之外）。而 `rateLimit`、`cache`、`audit` 與 `prefetch` 欄位僅記錄 Reflect 中繼資料——Titan/Netron **不會**根據這些欄位自動執行速率限制、回應快取、稽核或預先擷取。若需要執行時期的強制執行機制，請使用 `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit`、`@omnitron-dev/titan-cache` 或 Netron 中介軟體。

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

`@Public` 採用**明確選擇加入（opt-in）**機制。預設為內部方法——在處理程序內部運作正常的方法，不應在未經明確決定的情況下默默開放為可透過 RPC 呼叫。

成員的 `transports` 清單只會縮減服務本身的清單範圍，無法加以擴展。省略代表不設限，而 `[]` 則會拒絕所有遠端傳輸。此規則同時適用於方法與屬性，以及 HTTP 與持續性傳輸。請參閱[傳輸邊界](../netron/transports.md#configuring-transports)。`@Public({ transports: [...] })` 與獨立的 `@Auth(...)` 可以依任意裝飾器順序組合使用；傳輸選項絕不會覆寫或消除授權要求。

### `@Auth(config)` {#authconfig}

設定方法的驗證與授權。建議搭配 `@Public()` 使用，以維持更清晰的關注點分離。`AuthConfig` 的結構如下：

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

原則框架（請參閱 `@omnitron-dev/titan/netron/auth` 中的 `BuiltInPolicies`）提供可重複使用的 `requireRole`、`requireAnyRole`、`requireAllRoles`、`requirePermission` 等原則函式。

→ [Netron 驗證機制](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

使用來自 `@omnitron-dev/titan/netron/auth` 的 `RateLimitConfig`，在方法上記錄 Reflect 速率限制中繼資料（`method:rateLimit`）：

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

`RateLimitConfig` 沒有頂層 `limit` 屬性——限制是透過 `defaultTier` 與 `tiers` 設定（每個 `RateLimitTier` 都需要 `name: string`）。

> **僅供中繼資料：** 來自 `@omnitron-dev/titan/decorators` 的 `@RateLimit` 只會附加 Reflect 中繼資料；Netron 在分派請求時**不會**自動強制執行限制。若要在執行時期強制執行速率限制，請在傳輸層使用 `TransportRequestLimiter`、Netron HTTP 速率限制中介軟體，或是改用 `@omnitron-dev/titan-ratelimit` 匯出的包裝版 `@RateLimit` 裝飾器（該版本接受 `windowMs` 而非 `window`）。

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

在方法上記錄 Reflect 快取中繼資料（`method:cache`）：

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

> **僅供中繼資料：** 來自 `@omnitron-dev/titan/decorators` 的 `@Cache` **不會**自行包裝或快取方法呼叫——它僅會為自訂攔截器或工具儲存中繼資料。若要實際進行快取，請從 `@omnitron-dev/titan-cache` 注入 `CacheService`，或使用 `@Memoize()` 進行單一實例的記憶體內記憶化。

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` 與 `@Contract(contract)` {#validateschema-options-and-contractcontract}

將 Zod 結構描述（schema）附加至服務類別（`@Contract`）或個別方法（`@Validate`、`@ValidateInput`、`@ValidateOutput`）：

```typescript
import { contract, z } from '@omnitron-dev/titan/validation';
import { Contract, Public, Service, Validate, ValidateInput } from '@omnitron-dev/titan/decorators';

const UsersContract = contract(
  {
    create:   { input: CreateUserSchema },
    findById: { input: FindByIdInput, output: UserSchema },
  },
  { name: 'users', version: '1.0.0' },
);

// Place @Contract ABOVE @Service (or pass @Service({ name, version, contract })).
// Netron RPC dispatch automatically validates `contract.input` (failing with 400 INVALID_ARGUMENT).
@Contract(UsersContract)
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) {
    // input has been validated against UsersContract.methods.create.input.
  }

  // @Validate / @ValidateInput / @ValidateOutput record method metadata;
  // enforce them (and `output` / `stream` schemas, throwing 422 ValidationError)
  // via `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` / `wrapService` / `wrapMethod`).
  @ValidateInput(CreateUserSchema)
  async createLocal(input: z.infer<typeof CreateUserSchema>) { /* … */ }

  @Validate({ input: FindByIdInput, output: UserSchema })
  async findByIdLocal(input: { id: string }) { /* … */ }
}
```

> **自動 RPC 分派 vs `ValidationMiddleware`：** 在 `v0.4.48` 中，Netron RPC 分派**僅**會強制驗證類別層級 `@Contract(...)` 的 `input` 結構描述（失敗時擲回 `TitanError` `400 INVALID_ARGUMENT`）。請將 `@Contract` 放在 `@Service` **上方**（或在 `@Service({ name, version, contract })` 中傳入 `contract`），以便 WebSocket / TCP / Unix 傳輸層接收合約中繼資料。方法裝飾器（`@Validate`、`@ValidateInput`、`@ValidateOutput`、`@NoValidation`、`@WithValidationOptions`）以及 `output`/`stream` 檢查，只有在透過 `@omnitron-dev/titan/validation` 的 `new ValidationMiddleware(new ValidationEngine())`（`applyToInstance` / `wrapService` / `wrapMethod`）包裝後才會執行。

`@Validate` 是一個**方法**裝飾器，接受 `MethodContract` 物件（`{ input?, output?, errors?, stream?, options? }`）——它既不是單純的結構描述，也不是參數裝飾器。`@omnitron-dev/titan/decorators` 匯出的其他驗證項目還包括：`ValidateInput`、`ValidateOutput`、`NoValidation`、`WithValidationOptions`、`Contract`、`contract`、`contractBuilder`，以及 `Contracts`（提供範本的命名空間，例如 `Contracts.crud(...)`）。

→ [驗證](../validation/overview.md)

## 方法層級 — 公用工具 {#method-level--utilities}

### `@Memoize()` {#memoize}

針對單一實例進行方法結果的記憶化（memoisation），以引數經 `JSON.stringify` 序列化後的字串作為鍵值。僅存於記憶體中，生命週期與該實例相同。

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

當方法失敗時，以**固定**間隔延遲進行重試。`attempts` 預設為 3 次，`delay` 預設為 1000 毫秒。

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

若要直接在裝飾器中使用指數退避（exponential backoff）與條件述詞過濾，請使用 `@omnitron-dev/titan/decorators` 提供的 `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`，或將 `@omnitron-dev/titan/utils` 的 `computeBackoff` 搭配您自己的重試迴圈使用。請參閱[彈性恢復 / 重試](../resilience/retry.md)。

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

將方法標記為已棄用，並**在每次呼叫時記錄警告**（透過實例的 `logger` / `_logger` / `log`，或退回使用主控台警告）。

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`、`@Retryable(...)`、`@Log({...})`、`@Monitor({...})` {#timeout-ms--retryable-log-monitor}

由 `@omnitron-dev/titan/decorators` 匯出的其他公用方法攔截器（以及 `TimeoutError`）。與僅記錄中繼資料的 RPC 裝飾器不同，這些裝飾器會在執行時期包裝 `descriptor.value`。

## 參數層級 {#parameter-level}

### `@Inject(token)` {#injecttoken}

指定此參數的 DI 權杖（token）。符號權杖與多重權杖必須明確指定；類別權杖則為選填（會從建構函式中繼資料自動偵測）。

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

將相依項目設為選填。若未註冊任何提供者，參數會收到 `undefined`。

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`、`@InjectMany(token)` {#injectalltoken-injectmanytoken}

注入註冊於同一個多重權杖（multi-token）下的所有提供者。

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

當無參數述詞 `condition(): boolean` 回傳 `true` 時有條件地注入 `token`，否則改用備援值 `fallback`。

### `@Value(path, default?)`、`@InjectEnv(key, default?)`、`@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

從設定來源注入值。`@Value` 會透過設定樹進行解析；`@InjectEnv` 會讀取 `process.env`；`@InjectConfig` 則會透過 `ConfigService` 讀取（請參閱[設定](../configuration/overview.md)）。

## 屬性層級 {#property-level}

### `@Lazy(tokenFactory)` {#lazytokenfactory}

屬於**屬性裝飾器**（而非建構函式參數裝飾器），會在類別屬性上定義延遲 getter，並於首次存取時才解析相依項目。用於打破循環相依。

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

請區分**中繼資料裝飾器**與**包裝攔截器**：

- `@Public`、`@Auth`、`@RateLimit`、`@Cache` 與 `@Validate` 只會呼叫 `Reflect.defineMetadata(...)`。以任意順序堆疊方法層級的中繼資料裝飾器，都會產生完全相同的中繼資料；呼叫時的執行順序取決於 Netron 的請求管線，而非宣告順序。（至於類別層級的驗證，請將 `@Contract(...)` 放在 `@Service(...)` **上方**——或在 `@Service({ name, version, contract })` 中傳入 `contract`——因為類別裝飾器是由下往上求值，且 `@Contract` 會合併至既有的 `'netron:service'` 中繼資料中。）
- 使用 `createMethodInterceptor` 建置的包裝攔截器（`@Memoize`、`@Retry`、`@Retryable`、`@Timeout`、`@Log`、`@Monitor`、`@Deprecated`）會包裝 `descriptor.value`，因此最外層的包裝器會在進入時最先執行，並在回傳時最後執行。

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })
async dangerousOp(input: Input) { /* … */ }
```

→ 堆疊使用指引請參閱[方法特性](./method-traits.md)。

## 反模式 {#anti-patterns}

- **在私有方法上使用 `@Public`。** 私有方法並非設計給外部呼叫；使其成為可透過 RPC 呼叫的方法會造成安全性風險。
- **期望來自 `@omnitron-dev/titan/decorators` 的 `@RateLimit` 或 `@Cache` 在執行時期強制實施限制或快取。** 它們僅會寫入 Reflect 中繼資料；若需執行時期強制執行，請使用 `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` 與 `@omnitron-dev/titan-cache`。
- **使用 `@Memoize` 進行跨實例快取。** 記憶化僅限於單一實例。若要在多次呼叫與多個實例之間共用快取，請從 `@omnitron-dev/titan-cache` 注入 `CacheService`。
- **裝飾建構函式。** 在 Titan 中，加在建構函式上的裝飾器不會產生任何作用——框架讀取的是類別層級的裝飾器，而非建構函式層級。請將中繼資料移至類別上。
