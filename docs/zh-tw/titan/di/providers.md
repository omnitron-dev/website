---
sidebar_position: 2
id: "zh-tw/titan/di/providers"
slug: "/zh-tw/docs/titan/di/providers"
title: "提供者"
description: "Nexus 所支援的提供者類型與建構它們的輔助函式。"
locale: "zh-tw"
canonicalId: "titan/di/providers"
canonicalSha256: "cd0f1b834e9ff4b2"
---

# 提供者 {#providers}

提供者告訴容器*如何*為權杖產生值。Nexus 提供四種核心形式，並支援非同步／條件式／多重注入變體，以及用來建立它們的輔助函式。

```typescript
import {
  createValueProvider,
  createFactoryProvider,
  createClassProvider,
  createTokenProvider,
  createMultiProvider,
  createConditionalProvider,
  isAsyncProvider,
  isMultiProvider,
  isConstructor,
  hasScope,
} from '@omnitron-dev/titan/nexus';
```

## 1. ClassProvider — `useClass` {#1-classprovider--useclass}

預設形式。容器會對類別呼叫 `new`，並先解析其建構函式的相依性。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

`ClassProvider` 也接受 `condition`（執行環境述詞）與 `fallback`（當條件不成立時使用的提供者）。`async` 與 `timeout`/`retry` 屬於 `FactoryProvider`，不適用於 `ClassProvider`。

在 Titan 中，`@Module({ providers: [ConsoleLogger] })` 最終就會轉換成這種形式。單純傳入類別的寫法是簡寫形式：

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

適用時機：該值是您控制的類別，且容器可以直接建構它。

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

預先建構好的值。容器每次都會回傳完全相同的值。

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

或透過輔助函式建立 — 請注意，這些輔助函式會接收權杖並回傳 `[token, provider]` 元組，可直接展開傳入 `register`：

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

適用時機：該值是資料、外部物件或常數。

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

會在每個作用域中被呼叫一次以產生值的函式。工廠函式可透過 `inject` 宣告自身的相依性。

```typescript
container.register(DB_POOL, {
  useFactory: (config: ConfigService) => {
    return createPool({
      url: config.get('database.url'),
      max: config.get('database.pool.max'),
    });
  },
  inject: [ConfigService],
  scope:  Scope.Singleton,
});
```

工廠函式可以回傳 Promise；請宣告 `async: true`，或在呼叫端使用 `resolveAsync`：

```typescript
container.register(REDIS_CLIENT, {
  useFactory: async (config: ConfigService) => {
    const client = createRedisClient({ url: config.get('redis.url') });
    await client.connect();
    return client;
  },
  inject: [ConfigService],
  async:  true,
  scope:  Scope.Singleton,
});

const redis = await container.resolveAsync(REDIS_CLIENT);
```

使用 `resolveAsync`（或 `resolveManyAsync`）時，`FactoryProvider` 還可宣告 `timeout`（毫秒）與 `retry`：

- 正數的 `timeout` 會限制每次工廠嘗試的執行時間 — 即使是未設定 `async: true` 但回傳 Promise 的一般函式也適用（請在包裝的非同步工廠上設定 `async: true`，以防止意外以同步方式呼叫 `resolve()`）。
- 注入的相依性會在期限計時器啟動前完成解析：第 1 次嘗試會重複使用這些已解析的相依性，而不會重複解析暫時性（transient）相依性；後續重試則會重新解析新的暫時性相依性。初始化僅在工廠成功後執行，且一旦結算就會立即清除期限計時器。
- 逾時**不會**取消已在執行中的工廠函式主體 — 請僅在可安全重疊執行的工廠上啟用 `retry`。
- `clearCache()` 會阻隔過時的非同步解析，使仍在執行中的工廠無法重新填入已清除的快取，同時保留釋放追蹤；`destroyInstances()` 與 `dispose()` 會以 `ContainerDisposedError` 拒絕晚期仍在執行中的建立作業，並釋放晚期未被認領的資源。

適用時機：該值需要非同步設定、複雜的建構邏輯，或需要在執行時期做出決策。

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

將一個權杖別名化至另一個權杖。解析該別名時，會回傳目標權杖所解析出的結果。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

適用時機：當您希望兩個權杖指向同一個物件時 — 例如用來切換實作的功能旗標、抽象包裝層，或在兩個介面之間逐步遷移。

## 5. MultiProvider — `multi: true`（或 `createMultiProvider`） {#5-multiprovider--multi-true-or-createmultiprovider}

多個提供者註冊至同一個多重權杖。請使用 `resolveAll`（或在建構函式中使用來自 `@omnitron-dev/titan/decorators` 的 `@InjectAll`），將它們全部解析為一個陣列（`container.resolve(VALIDATORS)` 只會回傳**第一個**註冊的提供者，且若沒有任何註冊時會擲出 `DependencyNotFoundError`）：

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

完整模式請參閱[多重注入](./multi-injection.md)。

## 條件式提供者 — `createConditionalProvider` {#conditional-providers--createconditionalprovider}

```typescript
import { createConditionalProvider } from '@omnitron-dev/titan/nexus';

// createConditionalProvider(token, provider, condition, fallback?)
// returns a [token, provider] tuple with `condition`/`fallback` attached.
const [token, provider] = createConditionalProvider(
  BILLING_SERVICE,
  { useClass: StripeBillingService, scope: Scope.Singleton },
  (ctx) => ctx.metadata?.billingProvider === 'stripe',
  { useClass: NoopBillingService },
);

container.register(token, provider);
```

`condition` 述詞會在解析時期針對 `ResolutionContext` 執行；若回傳 false，則會改用 `fallback` 提供者。（`condition` 與 `fallback` 是每種提供者形式的一級欄位 — 請參閱 `types.ts`。）

## 提供者選項摘要 {#provider-options-summary}

| 選項 | 預設值 | 效果 |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope` | `Scope.Singleton` | 生命週期 — 請參閱[作用域](./scopes.md) |
| `inject` | `[]` | 用於 `useFactory` 引數或建構函式參數的權杖 |
| `multi` | `false` | 多重注入 — 每個權杖對應多個提供者 |
| `async` | `false` | 僅限 `FactoryProvider` — 提供者產生 Promise（會阻擋同步的 `resolve()`） |
| `timeout` | — | 僅限 `FactoryProvider` — 在 `resolveAsync` 下每次嘗試的逾時時間（毫秒）（亦會限制非 `async` 的 Promise 工廠） |
| `retry` | — | 僅限 `FactoryProvider` — 在 `resolveAsync` 下可安全重疊執行之非同步工廠的重試原則 |
| `condition` | — | 執行環境述詞；當回傳 false 時退回使用 `fallback` |
| `fallback` | — | 當 `condition` 回傳 false 時使用的提供者 |

## 提供者述詞 {#provider-predicates}

用於內省檢查的輔助述詞：

| 函式 | 檢查內容 |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)` | 該值是否為類別建構函式？ |
| `isAsyncProvider(provider)` | 該提供者是否產生 Promise？ |
| `isMultiProvider(provider)` | 是否以 `multi: true` 註冊？ |
| `hasScope(provider, scope)` | `provider` 是否宣告了指定的 `Scope`（`provider.scope === scope`）？ |

## 如何選擇提供者類型 {#choosing-between-provider-types}

| 若您擁有 … | 使用 |
| ------------------------------------------------------------ | -------------------------------- |
| 可直接使用 `new` 實例化的類別 | `useClass` |
| 預先建構的物件、字面值或常數 | `useValue` |
| 產生該值的函式（同步或非同步） | `useFactory` |
| 應鏡像另一個權杖的權杖 | `useToken` |
| 多個獨立提供給單一消費者的項目 | `multi: true` |
| 依據執行環境／組態而定的條件式提供者 | `createConditionalProvider` |

## 反模式 {#anti-patterns}

- **將 `useFactory` 用於簡單的建構。** 如果工廠函式只是 `() => new MyClass()`，請改用 `useClass`。
- **將 `useValue` 用於可變的共享狀態。** `useValue` 提供者每次都會回傳*相同的參考*。如果消費者修改了它，該狀態就會成為全域變動。請將可變狀態包裝在類別中。
- **在熱路徑（hot paths）中使用非同步提供者。** 非同步解析在每次呼叫（每個作用域）時都會 await 一個 Promise。建議改在 `onStart` 生命週期掛鉤中預先進行非同步設定。
