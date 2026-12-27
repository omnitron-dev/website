---
sidebar_position: 4
id: "zh-tw/titan/di/tokens"
slug: "/zh-tw/docs/titan/di/tokens"
title: "權杖"
description: "類別、Symbol、多重、延遲、非同步、選擇性、設定與串流——完整的權杖家族。"
locale: "zh-tw"
canonicalId: "titan/di/tokens"
canonicalSha256: "b2d4b07cb53edce3"
---

# 權杖 {#tokens}

權杖（Token）是容器用來查詢提供者（Provider）的鍵值。Nexus 針對不同的使用情境提供了一組豐富的權杖建構函式。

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

每個權杖都會實作：

```typescript
interface Token<T = any> {
  readonly id:       symbol;
  readonly name:     string;
  readonly metadata: TokenMetadata;
  readonly type?:    T;
  toString(): string;
}
```

虛擬屬性 `type?: T` 用於攜帶編譯時期檢查所需的數值型別；在執行時期，權杖則是透過參考相等性來比對（識別依據為 `id` symbol）。

## 權杖種類 {#token-kinds}

### 類別權杖 — 類別本身 {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

當您擁有具體類別時，該類別**本身就是**權杖。這是服務類別的慣用寫法。

### Symbol 權杖 — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

名稱既是除錯標籤，**也是**登錄檔鍵值：`createToken` 會在程序全域登錄檔中依名稱快取，因此兩次呼叫 `createToken('Logger')`（不帶中繼資料）會回傳**同一個**權杖執行個體。在執行時期，權杖依然透過 `symbol` 識別來比對——登錄檔只是確保指定名稱的識別是共享的。

適用情境：介面、設定組合（configuration bundles）、第三方型別。

### 多重權杖 — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator,    multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator, multi: true });

container.resolve(VALIDATORS);  // IValidator[]
```

適用情境：外掛註冊、中介軟體鏈、驗證器。請參閱[多重注入](./multi-injection.md)。

### 選擇性權杖 — `createOptionalToken<T>(name)` {#optional-token--createoptionaltokentname}

```typescript
const METRICS = createOptionalToken<IMetrics>('Metrics');

@Service({ name: 'users' })
class UsersService {
  constructor(@Inject(METRICS) private readonly metrics?: IMetrics) {}
  // metrics is undefined if no provider was registered.
}
```

在執行時期可透過 `isOptionalToken(token)` 區分這類權杖。

### 延遲權杖 — `createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

將權杖標記為延遲載入（`isLazy: true`）；搭配 `container.resolveLazy(AUTH)` 可將建構延後至首次使用時才執行。這有助於打破循環匯入圖。請參閱[循環相依性](./circular-dependencies.md)。

### 非同步權杖 — `createAsyncToken<T>(name)` {#async-token--createasynctokentname}

```typescript
const REMOTE = createAsyncToken<RemoteService>('Remote');

container.register(REMOTE, {
  useFactory: async () => connectRemote(),
  async:      true,
});

const remote = await container.resolveAsync(REMOTE);
```

### 設定權杖 — `createConfigToken<T>(name, { validate?, defaults? })` {#config-token--createconfigtokentname--validate-defaults-}

專為設定組合設計的強型別權杖。`@omnitron-dev/titan/module/config` 模組內部即使用此類權杖。

### 串流權杖 — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

用於串流數值（非同步可迭代物件）的權杖。用於提供者會持續產出資料的進階模式。

### 作用域權杖 — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

將預設作用域內建至權杖中；註冊至此權杖的提供者除非明確覆寫，否則會繼承該作用域。

## 類別 → 權杖輔助函式 {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

當您需要在各處傳遞權杖（例如日誌、錯誤訊息）而不想重複從類別推導時非常實用。

## 注入權杖 {#injecting-tokens}

在類別中，針對非類別權杖請使用 `@Inject(TOKEN)`：

```typescript
import { Inject } from '@omnitron-dev/titan';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @Inject(LOGGER)     private readonly logger:     ILogger,
    @Inject(VALIDATORS) private readonly validators: IValidator[],
    @Inject(Database) private readonly db: Database,  // class token
  ) {}
}
```

類別權杖不需要 `@Inject`——Titan 會使用 TypeScript 產生的建構函式中繼資料。基於 Symbol 的權杖則一律需要 `@Inject`，因為 TypeScript 無法產生對應的中繼資料。

## 權杖唯一性 {#token-uniqueness}

權杖在執行時期是透過 `symbol` 識別來比對，而 `createToken` 會以程序全域、依名稱索引的登錄檔來支援這項識別機制：兩次呼叫 `createToken('Logger')`（不帶中繼資料）會回傳**同一個**權杖。傳入中繼資料則會繞過快取，並產生一個全新且不快取的權杖。

為了程式碼清晰起見，仍建議在共用模組中宣告一次共用權杖並在各處匯入，而非依賴依名稱索引的登錄檔來協調各自獨立建立的權杖。

## 權杖命名慣例 {#token-naming-conventions}

| 慣例                | 範例                               |
| ------------------- | ---------------------------------- |
| `SCREAMING_SNAKE`   | `LOGGER`, `API_KEY`, `DB_POOL`     |
| 具描述性的名稱      | `'Logger'`, `'DatabasePool'`       |
| 後綴 `_TOKEN`       | `LOGGER_TOKEN`（生態系模組）       |
| 後綴 `_OPTIONS`     | `LOGGER_OPTIONS`, `CACHE_OPTIONS`  |

生態系模組（如 `titan-cache`、`titan-redis` 等）對其匯出的權杖皆一致採用 `_TOKEN` 後綴。

## 反模式 {#anti-patterns}

- **字串權杖。** 某些 DI 框架接受以 `'logger'` 作為權杖；Nexus 並不支援。請使用 `createToken` 來取得具型別的識別。
- **將權杖宣告在實作檔案中。** 注入 `LOGGER` 的使用端不應該為了取得權杖而被迫匯入實作檔案。請將權杖放在獨立檔案（或 `*.tokens.ts` 匯出檔）中，並讓實作檔案也從該處匯入。
- **在使用端重複建立權杖。** 雖然 `createToken` 會透過全域登錄檔協調純名稱，但在每個呼叫端重新推導權杖相當脆弱（任何拼字錯誤或中繼資料參數都會破壞識別）。請務必匯入同一個權杖執行個體。
