---
sidebar_position: 4
id: "zh-tw/titan/di/tokens"
slug: "/zh-tw/docs/titan/di/tokens"
title: "權杖"
description: "類別、符號、多重、延遲、非同步、選擇性、設定、串流 — 完整的權杖家族。"
locale: "zh-tw"
canonicalId: "titan/di/tokens"
canonicalSha256: "9765d2fbebc03952"
---

# 權杖 {#tokens}

權杖（token）是容器用來查詢提供者的鍵值。Nexus 提供了一套豐富的權杖建構函式家族，以滿足不同的使用情境。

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

每個權杖都實作了以下介面：

```typescript
interface Token<T = any> {
  readonly id:       symbol;
  readonly name:     string;
  readonly metadata: TokenMetadata;
  readonly type?:    T;
  toString(): string;
}
```

幽靈屬性 `type?: T` 負責在編譯時期攜帶數值型別以進行檢查；而在執行時期，權杖則是透過參考相等性（reference equality，識別依據為 `id` 符號）來比對。

## 權杖種類 {#token-kinds}

### 類別權杖 — 類別本身 {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

當你有一個具體類別時，該類別**本身**就是權杖。這是服務類別最慣用的寫法。

### 符號權杖 — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

其中的名稱既是除錯標籤，**也是**登錄表（registry）的鍵值：`createToken` 會在程序全域登錄表中依據名稱快取權杖，因此兩次呼叫 `createToken('Logger')`（在未傳入中繼資料的情況下）會回傳**同一個**權杖實例。在執行時期，權杖依然是以 `symbol` 識別來比對——登錄表只是確保相同名稱會共用同一個識別。

適用情境：介面、設定組合包（configuration bundles）、第三方套件型別。

### 多重權杖 — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

請搭配 `resolveAll(token)`（或來自 `@omnitron-dev/titan/decorators` 的 `@InjectAll(token)`）使用——`container.resolve(VALIDATORS)` 只會回傳第一個提供者。適用情境：外掛註冊、中介軟體鏈、驗證器。請參閱[多重注入](./multi-injection.md)。

### 選擇性權杖 — `createOptionalToken<T>(name)` {#optional-token--createoptionaltokentname}

```typescript
const METRICS = createOptionalToken<IMetrics>('Metrics');

@Service({ name: 'users' })
class UsersService {
  constructor(@Inject(METRICS) private readonly metrics?: IMetrics) {}
  // metrics is undefined if no provider was registered.
}
```

`isOptionalToken(token)` 可在執行時期區分這類權杖。

### 延遲權杖 — `createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

將權杖標記為延遲（`isLazy: true`）；搭配 `container.resolveLazy(AUTH)` 使用，即可將建構作業延後到首次使用時才執行。適合用來打破循環匯入圖（circular import graphs）。請參閱[循環相依](./circular-dependencies.md)。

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

專為設定組合包設計的強型別權杖，可攜帶選用的 `validate` 與 `defaults` 中繼資料，供讀取設定權杖定義的取用者使用。

### 串流權杖 — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

用於串流數值（非同步可疊代物件，async iterables）的權杖。用於提供者會持續產出資料的進階模式。

### 作用域權杖 — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

在權杖上附加 `scope` 中繼資料欄位，供文件說明與檢視之用（`RegistrationService` 不會自動強制套用 `token.scope`——若要強制指定生命週期作用域，請在提供者定義、`@Injectable({ scope })` 或註冊選項上設定 `scope`）。

## 類別 → 權杖輔助函式 {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

當你需要四處傳遞權杖（例如記錄日誌或錯誤訊息），而又不想每次都從類別重新推導時特別實用。

## 注入權杖 {#injecting-tokens}

在類別中，針對非類別權杖請使用 `@Inject(TOKEN)`：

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

類別權杖不需要 `@Inject`——Titan 會使用 TypeScript 產出的建構子中繼資料。基於符號的權杖則一律需要 `@Inject`，因為 TypeScript 無法為它們產出型別中繼資料。

## 權杖唯一性 {#token-uniqueness}

權杖在執行時期是依據 `symbol` 識別進行比對，而 `createToken` 會透過一個以名稱為鍵值的程序全域登錄表來支援該識別：兩次呼叫 `createToken('Logger')`（在沒有中繼資料的情況下）會回傳**同一個**權杖。傳入中繼資料則會繞過快取，並產生一個全新的、未經快取的權杖。

為了維持程式碼清晰，仍建議在共用模組中宣告一次共用權杖，並在各處匯入使用，而非仰賴名稱登錄表來協調各自獨立建立的權杖。

## 權杖命名慣例 {#token-naming-conventions}

| 慣例 | 範例 |
| ------------------- | ---------------------------------- |
| `SCREAMING_SNAKE` | `LOGGER`, `API_KEY`, `DB_POOL` |
| 描述性名稱 | `'Logger'`, `'DatabasePool'` |
| 後綴 `_TOKEN` | `LOGGER_TOKEN`（生態系模組） |
| 後綴 `_OPTIONS` | `LOGGER_OPTIONS`, `CACHE_OPTIONS` |

生態系模組（`titan-cache`、`titan-redis` 等）針對其匯出的權杖均一致採用 `_TOKEN` 後綴。

## 反模式 {#anti-patterns}

- **直接使用裸字串或裸符號權杖。** 雖然 `ServiceIdentifier<T>` 在編譯時期與執行時期都接受原始的 `string` 與 `symbol` 權杖，但裸字串沒有攜帶幽靈數值型別，而且容易因拼寫錯誤造成靜默衝突。請優先使用 `createToken<T>(name)` 來取得具型別的識別。
- **將權杖宣告在實作檔案中。** 注入 `LOGGER` 的取用者不應該為了取得權杖而必須匯入實作檔案。請將權杖放在獨立的檔案（或 `*.tokens.ts` 匯集檔）中，並讓實作檔案也從該處匯入。
- **在取用端重新建立權杖。** 雖然 `createToken` 會透過全域登錄表協調純名稱權杖，但在每個呼叫端重新產生權杖相當脆弱（任何拼寫錯誤或傳入中繼資料參數都會破壞識別）。請務必匯入同一個權杖實例。
