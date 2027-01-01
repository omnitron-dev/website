---
sidebar_position: 2
id: "zh-tw/titan/di/providers"
slug: "/zh-tw/docs/titan/di/providers"
title: "提供者"
description: "Nexus 可識別的提供者類型及用來建立它們的輔助函式。"
locale: "zh-tw"
canonicalId: "titan/di/providers"
canonicalSha256: "8ef7881ccbbc1411"
---

# 提供者 {#providers}

提供者（provider）告訴容器*如何*為某個 token 產生值。
Nexus 公開了四種核心結構，以及非同步 / 條件式 / 多重注入變體——還有用來建立它們的輔助函式。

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

預設類型。容器會對類別呼叫 `new`，並先解析其建構函式相依項目。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

`ClassProvider` 也接受 `condition`（上下文述詞）與
`fallback`（當條件不成立時使用的提供者）。`async` 與
`timeout`/`retry` 屬於 `FactoryProvider`，而非 `ClassProvider`。

在 Titan 中，`@Module({ providers: [ConsoleLogger] })` 最終會轉換為此形式。
單純傳入類別的寫法是簡寫形式：

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

適用時機：當值是您所控制的類別，且容器可以直接建構它時。

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

預先建構好的值。容器每次都會回傳同一個值。

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

或透過輔助函式建立——請注意，這些輔助函式接收 token 並回傳一個
`[token, provider]` 元組，可直接展開並傳入 `register`：

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

適用時機：當值是資料、外部物件或常數時。

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

會在每個作用域內呼叫一次以產生值的函式。工廠函式可以透過 `inject` 宣告其自身的相依項目。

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

當使用 `resolveAsync`（或 `resolveManyAsync`）時，`FactoryProvider` 也可以宣告 `timeout`（毫秒）與 `retry`：

- 正數的 `timeout` 會限制每一次工廠嘗試的時間——即使沒有設定 `async: true`，只要是回傳 Promise 的一般函式也同樣受限（建議在包裝的非同步工廠函式上設定 `async: true`，以防止意外以同步方式呼叫 `resolve()`）。
- 注入的相依項目會在期限計時器啟動前先完成解析：第 1 次嘗試會重複使用這些已解析的相依項目，不會重複解析 transient 相依項目；而後續的重試則會重新解析新的 transient 相依項目。初始化僅會在工廠函式成功後執行，且期限計時器會在結算後立即清除。
- 逾時並**不會**取消已經在執行中的工廠主體——請僅在可安全重疊執行的工廠函式上啟用 `retry`。
- `clearCache()` 會隔離過時的非同步解析，使進行中的工廠函式無法重新填滿已清除的快取，同時保留處置追蹤；`destroyInstances()` 與 `dispose()` 會以 `ContainerDisposedError` 拒絕遲來的進行中建立作業，並處置遲來的無人認領資源。

適用時機：當該值需要非同步設定、複雜的建構邏輯或執行時期決策時。

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

將一個 token 別名指向另一個 token。解析該別名時，會回傳另一個 token 所解析出的任何值。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

適用時機：當您希望兩個 token 指向同一個物件時——例如用於控制實作切換的功能旗標、抽象層包裝器，或是兩個介面之間的漸進式遷移。

## 5. MultiProvider — `multi: true`（或 `createMultiProvider`） {#5-multiprovider--multi-true-or-createmultiprovider}

多個提供者可以註冊到同一個多重 token 上。請使用 `resolveAll`
（或在建構函式中使用來自 `@omnitron-dev/titan/decorators` 的 `@InjectAll`）來將它們全部解析為一個陣列（`container.resolve(VALIDATORS)` 只會回傳**第一個**註冊的提供者，若沒有任何註冊則會拋出 `DependencyNotFoundError`）：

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

`condition` 述詞會在解析時針對 `ResolutionContext` 執行；如果回傳 false，則會改用 `fallback` 提供者。（`condition` 與 `fallback` 是每一種提供者結構上的一級欄位——請參閱 `types.ts`。）

## 提供者選項摘要 {#provider-options-summary}

| 選項 | 預設值 | 作用 |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope` | `Scope.Singleton` | 生命週期——請參閱[作用域](./scopes.md) |
| `inject` | `[]` | 用於 `useFactory` 引數或建構函式參數的 token |
| `multi` | `false` | 多重注入——每個 token 可註冊多個提供者 |
| `async` | `false` | 僅限 `FactoryProvider`——提供者會產生 Promise（會阻擋同步的 `resolve()`） |
| `timeout` | — | 僅限 `FactoryProvider`——在 `resolveAsync` 下每次嘗試的期限（毫秒）（亦會限制非 `async` 的 Promise 工廠函式） |
| `retry` | — | 僅限 `FactoryProvider`——在 `resolveAsync` 下供可安全重疊執行的非同步工廠函式使用的重試原則 |
| `condition` | — | 上下文述詞；當為 false 時會回退至 `fallback` |
| `fallback` | — | 當 `condition` 回傳 false 時使用的提供者 |

## 提供者述詞 {#provider-predicates}

用於內省（introspection）的輔助述詞：

| 函式 | 檢查內容 |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)` | 該值是否為類別建構函式？ |
| `isAsyncProvider(provider)` | 該提供者是否會產生 Promise？ |
| `isMultiProvider(provider)` | 該提供者是否註冊為 `multi: true`？ |
| `hasScope(provider, scope)` | `provider` 是否宣告了指定的 `Scope`（`provider.scope === scope`）？ |

## 如何在提供者類型之間選擇 {#choosing-between-provider-types}

| 如果您擁有 … | 請使用 |
| ------------------------------------------------------------ | -------------------------------- |
| 可直接 `new` 的類別 | `useClass` |
| 預先建構的物件、字面值或常數 | `useValue` |
| 產生值的函式（同步或非同步） | `useFactory` |
| 應該鏡像另一個 token 的 token | `useToken` |
| 對單一消費者的多個獨立貢獻 | `multi: true` |
| 根據上下文 / 組態決定的條件式提供 | `createConditionalProvider` |

## 反模式 {#anti-patterns}

- **對簡單的建構使用 `useFactory`。** 如果工廠函式只是 `() => new MyClass()`，請改用 `useClass`。
- **對可變的共用狀態使用 `useValue`。** `useValue` 提供者每次都會回傳*相同的參考*。如果消費者修改了它，該狀態就會變成全域狀態。請將可變狀態包裝在類別中。
- **在熱路徑中使用非同步提供者。** 非同步解析會在每次呼叫時（依作用域）等待 Promise。建議優先在 `onStart` 生命週期掛鉤中進行預先非同步設定。

## 處置與清除快取 {#disposal-and-cache-clearing}

`container.clearCache()` 會同時清除容器的快取執行個體與目前進行中的 `resolutionState.resolved` 項目，且不會變更父級的 `scopedInstances`。並行呼叫 `container.dispose()` 時，會透過 `AsyncLocalStorage` 追蹤作用中的處置圖：獨立的呼叫端會等待完整拆卸完成後才觸發 `LifecycleEvent.ContainerDisposed`（可透過 `LifecycleManager.hasListeners(event)` 檢查），而循環的巢狀 `dispose()` 呼叫則會立即返回，而不會發生死結。
