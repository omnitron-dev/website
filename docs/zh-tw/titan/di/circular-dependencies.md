---
sidebar_position: 8
id: "zh-tw/titan/di/circular-dependencies"
slug: "/zh-tw/docs/titan/di/circular-dependencies"
title: "循環依賴"
description: "偵測、診斷並打破 DI 圖中的循環。"
locale: "zh-tw"
canonicalId: "titan/di/circular-dependencies"
canonicalSha256: "00a038a7791a49a1"
---

# 循環依賴 {#circular-dependencies}

循環依賴（circular dependency）是指建構函式圖中的循環：A 的建構函式需要 B，而 B 的建構函式又需要 A。若另一方尚未建構完成，容器就無法建構其中任何一方。Nexus 會偵測到此情況並拋出 `CircularDependencyError`。

```typescript
import { CircularDependencyError, forwardRef } from '@omnitron-dev/titan/nexus';
```

## 您會看到的內容 {#what-you-see}

```
CircularDependencyError: Circular dependency detected: UsersService
  The dependency chain forms a cycle:
  UsersService -> SessionService -> AuthService -> UsersService
```

該錯誤訊息（由 Nexus 的可操作錯誤格式化器產生）會依序列出循環中的每一個節點，並提供修復建議——例如抽離共用服務、使用延遲注入（lazy injection）、改用屬性注入（property injection），或使用 `forwardRef()`。

## 為什麼循環依賴是有害的 {#why-cycles-are-bad}

除了「容器無法正常運作」之外，還有以下問題：

- **建構順序未定義。** 如果 A 和 B 可以依某種順序被建構，這個順序就會滲透到執行時期的語意中。測試可能在某種順序下通過，在另一種順序下卻失敗。
- **重構變得脆弱。** 只是將一個方法從 A 移到 B，循環就突然閉合了。建置隨之中斷，卻沒人知道原因。
- **架構異味（Architectural smell）。** 兩個相互依賴的模組，通常存在一個雙方都需要知道的共用概念。將其抽離幾乎總是正確的做法。

## 打破循環的三種方法 {#three-ways-to-break-a-cycle}

### 1. 抽離共用概念 {#1-extract-the-shared-concept}

大多數的循環都隱藏著第三個概念，該概念應該獨立成為一個模組。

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

這是最乾淨俐落的修復方式。這第三個概念通常是該網域的「directory（目錄）」、「registry（登錄檔）」、「context（上下文）」或「core（核心）」。

### 2. 反轉依賴方向 {#2-invert-the-dependency}

如果 A 和 B 在執行時期確實需要彼此，請重新設計結構，使建構函式的依賴維持單向：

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

### 3. 使用 `forwardRef` 延遲解析 {#3-lazy-resolution-with-forwardref}

`forwardRef` 會將參考解析延遲到首次使用時才進行，從而打破建構時期的循環：

```typescript
import { forwardRef } from '@omnitron-dev/titan/nexus';
import { Inject } from '@omnitron-dev/titan';

class UsersService {
  constructor(
    @Inject(forwardRef(() => AuthService)) private auth: AuthService,
  ) {}
}
```

容器會在該欄位首次被*存取*時才解析 `AuthService`，而不是在建構 `UsersService` 時解析。請謹慎節制使用此方法——它會隱藏依賴接線（wiring），使未來的讀者難以追蹤依賴圖。

延遲 Token（`createLazyToken`）以不同的 API 提供相同的用途。

## 模組間循環與 Provider 間循環 {#cycles-between-modules-vs-cycles-between-providers}

| 錯誤類型 | 發生位置 | 偵測方式 |
| ---------------------------- | ------------------------------ | -------------------------------------- |
| 模組匯入循環 | `@Module({ imports: [...] })` | 模組探索（啟動時期） |
| Provider 建構函式循環 | 建構函式簽章 | 容器依賴圖分析 |

兩者都會在啟動時拋出錯誤，都會列出循環路徑，也都有上述相同的三種修復方式。

## 在設計階段避免循環 {#avoiding-cycles-in-design}

### 將模組分層 {#layer-your-modules}

將模組歸類到不同分層：core（無網域依賴）、domain（依賴 core）、feature（依賴 domain）。出現循環即代表違反了分層原則。

| 分層 | 範例模組 | 依賴方向 |
| --- | --- | --- |
| Feature | `BillingModule`, `UsersModule`, `OrdersModule` | Domain 與 Core |
| Domain | `AuthModule` | Core |
| Core | `LoggerModule`, `ConfigModule`, `DatabaseModule` | 共用基礎設施 |

上層可以匯入下層，但絕不能反向匯入。

### 將網域型別放在獨立模組中 {#domain-types-in-their-own-module}

如果 `UsersModule` 和 `OrdersModule` 都需要 `User` 型別，請將該型別放入 `UsersTypesModule`（或是一個僅匯出型別、不包含 Provider 的共用 `domain/users.types` 檔案）。兩個模組皆可直接匯入該型別，而無需依賴彼此的實作。

## 在大型依賴圖中診斷循環 {#diagnosing-a-cycle-in-a-large-graph}

當循環路徑很長時，請使用 [DevTools](./devtools.md) 來繪製完整的容器依賴圖，並以視覺化方式定位循環所在。
