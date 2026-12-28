---
sidebar_position: 8
id: "zh-tw/titan/di/circular-dependencies"
slug: "/zh-tw/docs/titan/di/circular-dependencies"
title: "循環相依"
description: "偵測、診斷並打破 DI 圖中的循環依賴。"
locale: "zh-tw"
canonicalId: "titan/di/circular-dependencies"
canonicalSha256: "4b3ec005aa876c7d"
---

# 循環相依 {#circular-dependencies}

循環相依（circular dependency）是指建構函式圖中的循環：A 的建構函式需要 B，而 B 的建構函式需要 A。在另一方尚未建構完成前，容器無法建構其中任何一方。Nexus 會偵測到此情況並拋出 `CircularDependencyError`。

```typescript
import { CircularDependencyError, forwardRef } from '@omnitron-dev/titan/nexus';
```

## 您會看到的訊息 {#what-you-see}

```
CircularDependencyError: Circular dependency detected: UsersService
  The dependency chain forms a cycle:
  UsersService -> SessionService -> AuthService -> UsersService
```

此訊息（由 Nexus 的可行動錯誤格式化工具產生）會依序列出循環中的每個節點，並提供修正方式——抽取共用服務、使用延遲注入（lazy injection）、改用屬性注入（property injection）或 `forwardRef()`。

## 為何循環相依是不良設計 {#why-cycles-are-bad}

除了「容器無法正常運作」之外：

- **建構順序未定義。** 即使 A 和 B 能夠以某種順序建構，該順序也會滲透到執行時期語意中，導致測試在某種順序下通過，在另一種順序下失敗。
- **重構變得脆弱。** 僅是將一個方法從 A 移到 B，循環就可能突然閉合，導致建置失敗且無人知曉原因。
- **架構警訊（architectural smell）。** 兩個相互依賴的模組，通常存在一個雙方都需要知道的共用概念；將其抽取出來幾乎總是正確的做法。

## 打破循環的三種方式 {#three-ways-to-break-a-cycle}

### 1. 抽取共用概念 {#1-extract-the-shared-concept}

大多數循環都隱藏著第三個應該獨立成為模組的概念。

```typescript
// Before — cycle:
//   UsersService → AuthService
//   AuthService  → UsersService

// After — extract:
class UsersDirectory { /* read-only user lookup */ }

class UsersService { constructor(private dir: UsersDirectory, private auth: AuthService) {} }
class AuthService  { constructor(private dir: UsersDirectory) {} }
// Now AuthService no longer depends on UsersService.
```

這是最乾淨的修正方式。這第三個概念通常是該領域的「目錄（directory）」、「註冊表（registry）」、「上下文（context）」或「核心（core）」。

### 2. 反轉相依性 {#2-invert-the-dependency}

如果 A 和 B 在執行時期確實彼此需要，請重新調整結構，使建構函式的相依性只朝單一方向進行：

```typescript
// Before:
class A { constructor(private b: B) {} foo() { this.b.bar(); } }
class B { constructor(private a: A) {} bar() { this.a.foo(); } }

// After: B publishes a callback, A injects nothing from B.
interface BarHandler { bar(): void; }

class A {
  private barHandler?: BarHandler;
  registerBarHandler(h: BarHandler) { this.barHandler = h; }
  foo() { this.barHandler?.bar(); }
}

class B {
  constructor(private a: A) { a.registerBarHandler(this); }
  bar() { /* … */ }
}
```

### 3. 使用 `@Lazy` 或 `resolveLazy` 進行延遲解析 {#3-lazy-resolution-with-forwardref}

使用來自 `@omnitron-dev/titan/decorators` 的 `@Lazy(() => Token)` **屬性裝飾器**（或 `container.resolveLazy(token)`），將提供者解析延後至首次存取該屬性時執行：

```typescript
import { Lazy } from '@omnitron-dev/titan/decorators';

class UsersService {
  @Lazy(() => AuthService)
  private auth!: AuthService;
}
```

> **`forwardRef()` 僅適用於模組的 `imports`。** 在 Nexus 中，
> `forwardRef(() => OtherModule)` 會直接回傳箭頭函式本身，且僅由
> `@Module({ imports: [...] })` 內的模組載入器進行解包。
> 將 `forwardRef(() => AuthService)` 傳遞給 `@Inject(...)` 會將該箭頭函式註冊為字面上的 DI 權杖（token），並在執行時期以 `DependencyNotFoundError` 失敗。針對提供者之間的循環，請改用屬性上的 `@Lazy(() => AuthService)` 或搭配 `createLazyToken` 使用 `container.resolveLazy(token)`。

請謹慎使用延遲解析——與抽取共用服務相比，它會隱藏依賴接線（wiring），使相依性圖更難追蹤。

## 模組間循環 vs 提供者間循環 {#cycles-between-modules-vs-cycles-between-providers}

| 錯誤 | 發生位置 | 偵測方式 |
| --- | --- | --- |
| 模組匯入循環 | `@Module({ imports: [...] })` | 模組探索（啟動時期） |
| 提供者建構函式循環 | 建構函式簽章 | 容器圖分析 |

兩者都會在啟動時拋出錯誤，都會列出循環路徑，也都有相同的三種修正方式。

## 在設計階段避免循環 {#avoiding-cycles-in-design}

### 為模組分層 {#layer-your-modules}

將模組劃分為不同層級：core（無領域相依）、domain（依賴 core）、feature（依賴 domain）。出現循環即代表違反了分層原則。

| 層級 | 範例模組 | 相依方向 |
| --- | --- | --- |
| Feature | `BillingModule`、`UsersModule`、`OrdersModule` | Domain 與 core |
| Domain | `AuthModule` | Core |
| Core | `LoggerModule`、`ConfigModule`、`DatabaseModule` | 共用基礎設施 |

高層模組可以匯入低層模組，反之則絕不允許。

### 將領域型別放在專屬模組中 {#domain-types-in-their-own-module}

如果 `UsersModule` 和 `OrdersModule` 都需要 `User` 型別，請將該型別放入 `UsersTypesModule`（或是一個僅匯出型別而不包含提供者的共用 `domain/users.types` 檔案）。如此一來，兩個模組都能匯入這些型別，而無需相依於彼此的實作。

## 在大型圖中診斷循環 {#diagnosing-a-cycle-in-a-large-graph}

當循環路徑很長時，請使用 [DevTools](./devtools.md) 繪製完整的容器圖，並以視覺化方式定位循環。
