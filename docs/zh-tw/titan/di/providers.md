---
sidebar_position: 2
id: "zh-tw/titan/di/providers"
slug: "/zh-tw/docs/titan/di/providers"
title: "提供者"
description: "Nexus 所支援的提供者類型，以及用於建立它們的輔助函式。"
locale: "zh-tw"
canonicalId: "titan/di/providers"
canonicalSha256: "f5ed3b8f9485830b"
---

# 提供者 {#providers}

提供者（Provider）會告訴容器*如何*為 Token 產生對應的值。
Nexus 提供了四種核心形式，加上非同步 / 條件式 / 多重注入的變體，
以及用來建立這些提供者的輔助函式。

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

預設形式。容器會對該類別呼叫 `new`，並先解析其建構函式的相依性。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

`ClassProvider` 也接受 `condition`（一個內容述詞函式）與
`fallback`（當條件失敗時使用的提供者）。`async` 以及
`timeout`/`retry` 屬於 `FactoryProvider`，而非 `ClassProvider`。

在 Titan 中，這就是 `@Module({ providers: [ConsoleLogger] })` 最終會轉換成的形式。單純傳入類別本身是一種簡寫：

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

適用時機：該值是您可控管的類別，且容器能夠直接建構它。

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

預先建立好的值。容器每次都會回傳同一個值。

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

或是透過輔助函式——請注意，這些輔助函式會接收 Token 並回傳一個
`[token, provider]` Tuple，可直接展開傳入 `register`：

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

適用時機：該值是資料、外部物件或常數。

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

會在（每個作用域）執行一次以產生該值的函式。工廠函式可透過 `inject` 宣告自身的相依性。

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

工廠函式可以回傳 Promise；請宣告 `async: true` 或在呼叫端使用
`resolveAsync`：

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

適用時機：該值需要非同步初始化、複雜的建構邏輯，或執行時期的動態判斷。

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

將一個 Token 別名至另一個 Token。解析該別名時，會回傳目標 Token 所解析出的結果。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

適用時機：當您希望兩個 Token 指向同一個物件時——例如用於決定採用哪種實作的功能旗標（Feature Flag）、抽象層包裝器，或是兩個介面之間的漸進式遷移。

## 5. MultiProvider — `multi: true`（或 `createMultiProvider`） {#5-multiprovider--multi-true-or-createmultiprovider}

多個提供者可以註冊到同一個多重 Token（Multi-token）上。請使用 `resolveAll`
（或在建構函式中使用來自 `@omnitron-dev/titan/decorators` 的 `@InjectAll`）來將它們全部解析為陣列（`container.resolve(VALIDATORS)` 只會回傳**第一個**註冊的提供者，若沒有任何已註冊的提供者則會拋出 `DependencyNotFoundError`）：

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

`condition` 述詞會在解析時針對 `ResolutionContext` 執行；若回傳 false，則會改用 `fallback` 提供者。（`condition` 與 `fallback` 是每一種提供者形式的第一級欄位——請參閱 `types.ts`。）

## 提供者選項摘要 {#provider-options-summary}

| 選項         | 預設值               | 作用                                                        |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | 生命週期——請參閱[作用域](./scopes.md)                       |
| `inject`     | `[]`                 | 傳遞給 `useFactory` 引數或建構函式參數的 Token              |
| `multi`      | `false`              | 多重注入——單一 Token 對應多個提供者                         |
| `async`      | `false`              | 僅限 `FactoryProvider`——表示提供者會回傳 Promise            |
| `condition`  | —                    | 內容述詞；當回傳 false 時會退回使用 `fallback`              |
| `fallback`   | —                    | 當 `condition` 回傳 false 時所使用的提供者                  |

## 提供者判斷函式 {#provider-predicates}

用於內省（Introspection）的輔助判斷函式：

| 函式                           | 檢查內容                                                    |
| ------------------------------ | ----------------------------------------------------------- |
| `isConstructor(value)`         | 該值是否為類別建構函式？                                    |
| `isAsyncProvider(provider)`    | 該提供者是否會產生 Promise？                                |
| `isMultiProvider(provider)`    | 是否以 `multi: true` 註冊？                                 |
| `hasScope(provider, scope)`    | `provider` 是否宣告了指定的 `Scope`（`provider.scope === scope`）？ |

## 如何選擇提供者類型 {#choosing-between-provider-types}

| 如果您擁有⋯⋯                                                 | 請使用                           |
| ------------------------------------------------------------ | -------------------------------- |
| 可直接以 `new` 實例化的類別                                  | `useClass`                       |
| 預先建立的物件、字面值或常數                                 | `useValue`                       |
| 產生該值的函式（同步或非同步）                               | `useFactory`                     |
| 應對應至另一個 Token 的 Token                                | `useToken`                       |
| 對單一取用端提供多個獨立貢獻                                 | `multi: true`                    |
| 依據執行內容 / 設定檔決定的條件式提供者                      | `createConditionalProvider`      |

## 反模式 {#anti-patterns}

- **為了簡單的建構而使用 `useFactory`。** 若工廠函式只是 `() => new MyClass()`，請改用 `useClass`。
- **將 `useValue` 用於可變的共享狀態。** `useValue` 提供者每次都會傳回*相同的參考*。若取用端修改了它，該狀態就會變成全域狀態。請將可變狀態包裝在類別中。
- **在熱路徑（Hot Path）中使用非同步提供者。** 非同步解析在每次呼叫時（依作用域而定）都必須等待 Promise。建議改在 `onStart` 生命週期勾點中預先完成非同步初始化。
