---
sidebar_position: 4
id: "zh-tw/titan/di/tokens"
slug: "/zh-tw/docs/titan/di/tokens"
title: "權杖"
description: "類別、Symbol、多重、延遲、非同步、選擇性、組態、串流 —— 完整的權杖家族。"
locale: "zh-tw"
canonicalId: "titan/di/tokens"
canonicalSha256: "bef9f4e5b56d1a44"
---

# 權杖 {#tokens}

權杖（Token）是容器用來尋找提供者的鍵值。Nexus 提供了一套豐富的權杖建構函式家族，以滿足不同的使用情境。

```typescript
import {
  createToken,
  createMultiToken,
  createLazyToken,
  createOptionalToken,
  createAsyncToken,
  createConfigToken,
  createScopedToken,
  createStreamToken,
  isToken,
  isMultiToken,
  isOptionalToken,
  tokenFromClass,
  getTokenName,
} from '@omnitron-dev/titan/nexus';
```

## 權杖介面 {#token-interface}

每個權杖皆實作：

```typescript
interface Token<T = any> {
  readonly id:       symbol;
  readonly name:     string;
  readonly metadata: TokenMetadata;
  readonly type?:    T;
  toString(): string;
}
```

幽靈屬性（phantom）`type?: T` 攜帶了供編譯時期檢查的值型別；權杖在執行時期則透過參考相等性進行比對（識別身分即為 `id` symbol）。

## 權杖種類 {#token-kinds}

### 類別權杖 —— 類別本身 {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

當你有一個具體類別時，該類別**本身就是**權杖。這是服務類別最慣用的形式。

### Symbol 權杖 —— `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

此名稱既是除錯標籤，**也是**登錄檔（registry）的鍵值：`createToken` 會在程序全域登錄檔中依名稱快取，因此兩次呼叫 `createToken('Logger')`（未傳入中繼資料時）會回傳**同一個**權杖實例。權杖在執行時期依然透過 `symbol` 識別身分進行比對 —— 登錄檔只是確保給定名稱的識別身分會被共享。

適用情境：介面、組態套件組合、第三方型別。

### 多重權杖 —— `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

請使用 `resolveAll(token)`（或來自 `@omnitron-dev/titan/decorators` 的 `@InjectAll(token)`）—— `container.resolve(VALIDATORS)` 只會回傳第一個提供者。適用情境：外掛程式註冊、中介軟體鏈、驗證器。請參閱[多重注入](./multi-injection.md)。

### 選擇性權杖 —— `createOptionalToken<T>(name)` {#optional-token--createoptionaltokentname}

```typescript
const METRICS = createOptionalToken<IMetrics>('Metrics');

@Service({ name: 'users' })
class UsersService {
  constructor(@Inject(METRICS) private readonly metrics?: IMetrics) {}
  // metrics is undefined if no provider was registered.
}
```

`isOptionalToken(token)` 可在執行時期區分這些權杖。

### 延遲權杖 —— `createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

將權杖標記為延遲載入（`isLazy: true`）；搭配 `container.resolveLazy(AUTH)` 使用，可將建構延後至首次使用時。這對於打破循環匯入圖非常有用。請參閱[循環相依](./circular-dependencies.md)。

### 非同步權杖 —— `createAsyncToken<T>(name)` {#async-token--createasynctokentname}

```typescript
const REMOTE = createAsyncToken<RemoteService>('Remote');

container.register(REMOTE, {
  useFactory: async () => connectRemote(),
  async:      true,
});

const remote = await container.resolveAsync(REMOTE);
```

### 組態權杖 —— `createConfigToken<T>(name, { validate?, defaults? })` {#config-token--createconfigtokentname--validate-defaults-}

專為組態套件組合設計的具型別權杖。`@omnitron-dev/titan/module/config` 模組內部即使用此類權杖。

### 串流權杖 —— `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

用於串流值（非同步可迭代物件）的權杖。適用於提供者會持續產生資料的進階模式。

### 範圍權杖 —— `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

將預設生命週期範圍（scope）內建至權杖中；向該權杖註冊的提供者除非明確覆寫，否則將繼承此範圍。

## 類別 → 權杖輔助函式 {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

當你需要四處傳遞權杖（例如日誌、錯誤訊息）而不想重新從類別推導時非常實用。

## 注入權杖 {#injecting-tokens}

在類別中，請針對非類別權杖使用 `@Inject(TOKEN)`：

```typescript
import { Inject } from '@omnitron-dev/titan';
import { InjectAll } from '@omnitron-dev/titan/decorators';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @Inject(LOGGER)        private readonly logger:     ILogger,
    @InjectAll(VALIDATORS) private readonly validators: IValidator[],
    @Inject(Database)      private readonly db:         Database,  // class token
  ) {}
}
```

類別權杖不需要 `@Inject` —— Titan 會使用 TypeScript 產生的建構函式中繼資料。基於 Symbol 的權杖則一律需要 `@Inject`，因為 TypeScript 無法產生對應的中繼資料。

## 權杖唯一性 {#token-uniqueness}

權杖在執行時期透過 `symbol` 識別身分進行比對，而 `createToken` 以一個程序全域、依名稱索引的登錄檔來支撐該識別身分：兩次呼叫 `createToken('Logger')`（未傳入中繼資料時）會回傳**同一個**權杖。傳入中繼資料則會略過快取，並產生一個全新的非快取權杖。

為了清晰起見，仍應在共用模組中宣告一次共用權杖並在各處匯入，而非依賴依名稱索引的登錄檔來協調各自獨立建立的權杖。

## 權杖命名慣例 {#token-naming-conventions}

| 慣例                | 範例                               |
| ------------------- | ---------------------------------- |
| `SCREAMING_SNAKE`   | `LOGGER`, `API_KEY`, `DB_POOL`     |
| 描述性名稱          | `'Logger'`, `'DatabasePool'`       |
| `_TOKEN` 後綴       | `LOGGER_TOKEN`（生態系模組）       |
| `_OPTIONS` 後綴     | `LOGGER_OPTIONS`, `CACHE_OPTIONS`  |

生態系模組（`titan-cache`、`titan-redis` 等）皆一致地為其匯出的權杖加上 `_TOKEN` 後綴。

## 反模式 {#anti-patterns}

- **裸字串或裸 Symbol 權杖。** 雖然 `ServiceIdentifier<T>` 在編譯時期與執行時期皆接受原始的 `string` 與 `symbol` 權杖，但裸字串未攜帶幽靈值型別，且容易因拼寫錯誤導致難以察覺的名稱衝突。建議優先使用 `createToken<T>(name)` 以獲得具型別的識別身分。
- **將權杖宣告於實作檔案中。** 注入 `LOGGER` 的取用端不應該為了取得權杖而必須匯入實作檔案。請將權杖放置於獨立檔案（或 `*.tokens.ts` 匯總檔）中，讓實作端也從該處匯入。
- **在使用端重新建立權杖。** 雖然 `createToken` 會透過其全域登錄檔協調純名稱，但在每個呼叫端重新推導權杖相當脆弱（任何拼寫錯誤或中繼資料引數都會破壞識別身分）。請務必匯入同一個權杖實例。
