---
sidebar_position: 2
id: "zh-tw/titan/di/providers"
slug: "/zh-tw/docs/titan/di/providers"
title: "提供者"
description: "Nexus 支援的提供者類型以及建構它們的輔助函式。"
locale: "zh-tw"
canonicalId: "titan/di/providers"
canonicalSha256: "278e75e9c7cb7760"
---

# 提供者 {#providers}

提供者（Provider）告訴容器*如何*為權杖產生值。Nexus 公開了四種核心結構，以及非同步／條件式／多重變體——還有產生它們的輔助函式。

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

預設類型。容器會對類別呼叫 `new`，並先解析其建構函式相依性。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

`ClassProvider` 也接受 `condition`（上下文述詞）與 `fallback`（當條件不成立時使用的提供者）。`async` 與 `timeout`/`retry` 屬於 `FactoryProvider`，而非 `ClassProvider`。

在 Titan 中，這就是 `@Module({ providers: [ConsoleLogger] })` 最終轉換成的形式。單純傳入類別的寫法是簡寫形式：

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

適用時機：當值是您所控制的類別，且容器可以建構它時。

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

預先建構好的值。容器每次都會回傳相同的值。

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

或者透過輔助函式——請注意，這些輔助函式接收權杖並回傳 `[token, provider]` 元組，可直接展開傳入 `register`：

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

適用時機：當值是資料、外部物件或常數時。

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

呼叫一次（每個作用域一次）以產生值的函式。工廠函式可以透過 `inject` 宣告自己的相依性。

```typescript
container.register(DB_POOL, {
  useFactory: (config: ConfigService) => {
    return createPool({
      url: config.get('database.url'),
      max: config.get('database.pool.max'),
    });
  },
  inject: [CONFIG_SERVICE_TOKEN],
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
  inject: [CONFIG_SERVICE_TOKEN],
  async:  true,
  scope:  Scope.Singleton,
});

const redis = await container.resolveAsync(REDIS_CLIENT);
```

使用 `resolveAsync`（或 `resolveManyAsync`）時，`FactoryProvider` 也可以宣告 `timeout`（毫秒）與 `retry`：

- 正數的 `timeout` 會限制每次工廠嘗試的時間——包含即使沒有設定 `async: true` 但回傳 Promise 的一般函式（請在包裝的非同步工廠上設定 `async: true`，以防止意外的同步 `resolve()`）。
- 注入的相依性會在期限計時器啟動前解析：第 1 次嘗試會重複使用這些已解析的相依性而不會重複解析暫態相依性，而後續重試則會重新解析新的暫態相依性。初始化僅在工廠成功後執行，且期限計時器會在結算時立即清除。
- 逾時**不會**取消已在執行的工廠主體——請僅對可安全重疊執行的工廠啟用 `retry`。
- `clearCache()` 會隔離過時的非同步解析，使進行中的工廠無法重新填入已清除的快取，同時保留處置追蹤；`destroyInstances()` 與 `dispose()` 會以 `ContainerDisposedError` 拒絕晚期進行中的建立作業，並處置晚期無人認領的資源。

適用時機：當值需要非同步設定、複雜的建構邏輯或執行時期決策時。

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

將一個權杖別名對應至另一個權杖。解析該別名會回傳另一個權杖所解析出的結果。

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

適用時機：當您希望兩個權杖指向同一個物件時——例如用於切換實作的功能旗標、抽象包裝器，或兩個介面之間的漸進式遷移。

## 5. MultiProvider — `multi: true`（或 `createMultiProvider`） {#5-multiprovider--multi-true-or-createmultiprovider}

多個提供者可以註冊至同一個多重權杖。請使用 `resolveAll`（或在建構函式中使用來自 `@omnitron-dev/titan/decorators` 的 `@InjectAll`）將它們全部解析為陣列（`container.resolve(VALIDATORS)` 只會回傳**第一個**註冊的提供者，且若沒有註冊任何提供者則會擲出 `DependencyNotFoundError`）：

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

`condition` 述詞會在解析時期針對 `ResolutionContext` 執行；若其回傳 false，則會使用 `fallback` 提供者。（`condition` 與 `fallback` 是每種提供者結構上的一等欄位——請參閱 `types.ts`。）

## 提供者選項摘要 {#provider-options-summary}

| 選項         | 預設值               | 作用                                                        |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | 生命週期 —— 請參閱[作用域](./scopes.md)                     |
| `inject`     | `[]`                 | 用於 `useFactory` 引數或建構函式參數的權杖                  |
| `multi`      | `false`              | 多重注入 —— 每個權杖可對應多個提供者                        |
| `async`      | `false`              | 僅限 `FactoryProvider` —— 提供者會產生 Promise（封鎖同步 `resolve()`） |
| `timeout`    | —                    | 僅限 `FactoryProvider` —— 在 `resolveAsync` 下每次嘗試的期限（毫秒）（亦會限制非 `async` 的 Promise 工廠） |
| `retry`      | —                    | 僅限 `FactoryProvider` —— 在 `resolveAsync` 下針對可安全重疊執行之非同步工廠的重試原則 |
| `condition`  | —                    | 上下文述詞；當回傳 false 時會退回至 `fallback`              |
| `fallback`   | —                    | 當 `condition` 回傳 false 時所使用的提供者                  |

## 提供者述詞 {#provider-predicates}

用於內省檢查的輔助述詞：

| 函式                           | 檢查內容                                    |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | 該值是否為類別建構函式？                    |
| `isAsyncProvider(provider)`    | 該提供者是否會產生 Promise？                |
| `isMultiProvider(provider)`    | 是否以 `multi: true` 註冊？                 |
| `hasScope(provider, scope)`    | `provider` 是否宣告了指定的 `Scope`（`provider.scope === scope`）？ |

## 如何選擇提供者類型 {#choosing-between-provider-types}

| 如果您有 …                                                   | 請使用                           |
| ------------------------------------------------------------ | -------------------------------- |
| 可直接 `new` 的類別                                          | `useClass`                       |
| 預先建構的物件、字面值或常數                                 | `useValue`                       |
| 產生值的函式（同步或非同步）                                 | `useFactory`                     |
| 應鏡像另一個權杖的權杖                                       | `useToken`                       |
| 多個對單一取用者的獨立貢獻                                   | `multi: true`                    |
| 依據上下文／組態而定的條件式提供者                           | `createConditionalProvider`      |

## 反模式 {#anti-patterns}

- **將 `useFactory` 用於平凡的建構。** 如果工廠函式只是 `() => new MyClass()`，請改用 `useClass`。
- **將 `useValue` 用於可變的共享狀態。** `useValue` 提供者每次都會回傳*相同的參考*。如果取用者修改了它，該狀態就會變成全域性的。請將可變狀態包裝在類別中。
- **在熱路徑中使用非同步提供者。** 非同步解析在每次呼叫（每個作用域）時都會等待一個 Promise。建議改在 `onStart` 生命週期掛勾中進行積極的非同步設定。

## 處置與快取清除 {#disposal-and-cache-clearing}

`container.clearCache()` 會清除容器的快取執行個體與目前進行中的 `resolutionState.resolved` 項目，且不會變動父層的 `scopedInstances`。並行呼叫 `container.dispose()` 時，會透過 `AsyncLocalStorage` 追蹤作用中的處置圖：獨立呼叫者會在 `LifecycleEvent.ContainerDisposed` 觸發前等待完整拆卸完成（可透過 `LifecycleManager.hasListeners(event)` 檢查），而循環巢狀的 `dispose()` 呼叫則會立即返回，而不會發生死結。
