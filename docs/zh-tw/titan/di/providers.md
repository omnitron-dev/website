---
sidebar_position: 2
id: "zh-tw/titan/di/providers"
slug: "/zh-tw/docs/titan/di/providers"
title: "提供者"
description: "Nexus 支援的提供者型別以及建構它們的輔助函式。"
locale: "zh-tw"
canonicalId: "titan/di/providers"
canonicalSha256: "7f1a3f6a4d0efb5d"
---

# 提供者 {#providers}

提供者（provider）告訴容器*如何*為權杖（token）產生值。Nexus
公開了四種核心形狀，加上非同步、條件式與多重變體，以及用來產生這些提供者的輔助函式。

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

預設形式。容器會對類別呼叫 `new`，並先解析其建構函式相依項目。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

`ClassProvider` 也接受 `condition`（情境述詞）與 `fallback`（條件失敗時使用的提供者）。`async` 與 `timeout`/`retry` 屬於 `FactoryProvider`，不屬於 `ClassProvider`。

在 Titan 中，這就是 `@Module({ providers: [ConsoleLogger] })`
所轉換成的形式。單純傳入類別的寫法是簡寫：

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

適用時機：該值是您可控制的類別，且容器能夠建構它。

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

預先建構好的值。容器每次都會交出相同的值。

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

或透過輔助函式建立——請注意，這些輔助函式會接收權杖並回傳 `[token, provider]` 元組（tuple），可直接展開傳入 `register`：

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

適用時機：該值是資料、外部物件或常數。

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

一個會被呼叫一次（每個作用域各一次）來產生值的函式。工廠函式可透過 `inject` 宣告自己的相依項目。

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

工廠函式可以回傳 Promise；請宣告 `async: true` 或在呼叫端使用 `resolveAsync`：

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

適用時機：該值需要非同步設定、複雜的建構邏輯或執行時期的決策。

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

將一個權杖別名指向另一個權杖。解析該別名時，會回傳另一個權杖所解析出的任何結果。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

適用時機：當您希望兩個權杖指向同一個物件時——例如控制啟用哪個實作的功能旗標、抽象層包裝器，或在兩個介面之間進行漸進式遷移。

## 5. MultiProvider — `multi: true`（或 `createMultiProvider`） {#5-multiprovider--multi-true-or-createmultiprovider}

多個提供者註冊到同一個多重權杖（multi-token）。解析時會回傳一個陣列。

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator, multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator, multi: true });

const validators = container.resolve(VALIDATORS);  // IValidator[]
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

`condition` 述詞會在解析時期針對 `ResolutionContext` 執行；若回傳 false，則會改用 `fallback` 提供者。（`condition` 與 `fallback` 是每種提供者形狀的一級欄位——請參閱 `types.ts`。）

## 提供者選項摘要 {#provider-options-summary}

| 選項         | 預設值               | 效果                                                        |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | 生命週期 — 請參閱[作用域](./scopes.md)                      |
| `inject`     | `[]`                 | 提供給 `useFactory` 引數或建構函式參數的權杖                |
| `multi`      | `false`              | 多重注入 — 每個權杖可對應多個提供者                         |
| `async`      | `false`              | 僅限 `FactoryProvider` — 提供者會產生 Promise               |
| `condition`  | —                    | 情境述詞；回傳 false 時退回使用 `fallback`                  |
| `fallback`   | —                    | 當 `condition` 回傳 false 時使用的提供者                    |

## 提供者述詞 {#provider-predicates}

用於內省（introspection）的輔助述詞：

| 函式                           | 檢查內容                                    |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | 該值是否為類別建構函式？                    |
| `isAsyncProvider(provider)`    | 該提供者是否產生 Promise？                  |
| `isMultiProvider(provider)`    | 是否註冊為 `multi: true`？                  |
| `hasScope(provider)`           | 該提供者是否具有明確的作用域？              |

## 如何在提供者型別之間選擇 {#choosing-between-provider-types}

| 若您擁有 …                                                   | 使用                             |
| ------------------------------------------------------------ | -------------------------------- |
| 可直接以 `new` 實例化的類別                                  | `useClass`                       |
| 預先建構的物件、字面值或常數                                 | `useValue`                       |
| 產生該值的函式（同步或非同步）                               | `useFactory`                     |
| 應鏡像另一個權杖的權杖                                       | `useToken`                       |
| 提供給單一消費者的多個獨立貢獻項目                           | `multi: true`                    |
| 依據情境／組態決定的條件式項目                               | `createConditionalProvider`      |

## 反模式 {#anti-patterns}

- **以 `useFactory` 進行平凡的建構。** 如果工廠函式只是 `() => new MyClass()`，請改用 `useClass`。
- **以 `useValue` 儲存可變的共享狀態。** `useValue` 提供者每次都會交出*相同的參考*。如果消費者修改它，該狀態就會變成全域狀態。請將可變狀態包裝在類別中。
- **在熱路徑（hot path）中使用非同步提供者。** 非同步解析每次呼叫（每個作用域）都會 await 一個 Promise。建議優先在 `onStart` 生命週期掛鉤中進行急切（eager）非同步設定。
