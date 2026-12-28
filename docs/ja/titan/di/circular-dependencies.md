---
sidebar_position: 8
id: "ja/titan/di/circular-dependencies"
slug: "/ja/docs/titan/di/circular-dependencies"
title: "循環依存"
description: "DI グラフ内の循環依存を検出、診断、解消します。"
locale: "ja"
canonicalId: "titan/di/circular-dependencies"
canonicalSha256: "4b3ec005aa876c7d"
---

# 循環依存 {#circular-dependencies}

循環依存とは、コンストラクタグラフにおける循環のことです。つまり、A のコンストラクタが B を必要とし、B のコンストラクタが A を必要とする状態を指します。コンテナは一方がすでに構築されていない限り、もう一方を構築できません。Nexus はこれを検出し、`CircularDependencyError` をスローします。

```typescript
import { CircularDependencyError, forwardRef } from '@omnitron-dev/titan/nexus';
```

## 表示されるエラー {#what-you-see}

```
CircularDependencyError: Circular dependency detected: UsersService
  The dependency chain forms a cycle:
  UsersService -> SessionService -> AuthService -> UsersService
```

このメッセージ（Nexus のアクション可能なエラーフォーマッターによって生成されます）は、循環に含まれるすべてのノードを順番に列挙し、修正方法（共有サービスの抽出、遅延インジェクションの使用、プロパティインジェクションへの切り替え、または `forwardRef()` の使用）を提示します。

## 循環が問題になる理由 {#why-cycles-are-bad}

「コンテナが処理を実行できない」という直接的な理由以外にも、次のような問題があります。

- **構築順序が不定になります。** たとえ A と B の両方を何らかの順序で構築できたとしても、その順序が実行時のセマンティクスに影響を及ぼします。ある順序ではテストが通り、別の順序では失敗するといった事態が起こります。
- **リファクタリングが脆弱になります。** A から B にメソッドを 1 つ移動しただけで、突然循環が閉じてしまうことがあります。ビルドが壊れても、誰もその理由をすぐには把握できません。
- **アーキテクチャ上の悪臭（アンチパターン）です。** 互いに依存し合う 2 つのモジュールには、通常、両者が知っておく必要のある共通の概念が存在します。それを抽出することが、ほとんどの場合において正しい解決策となります。

## 循環を解消する 3 つの方法 {#three-ways-to-break-a-cycle}

### 1. 共通の概念を抽出する {#1-extract-the-shared-concept}

ほとんどの循環の背後には、独立したモジュールとすべき第 3 の概念が隠れています。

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

これが最もクリーンな修正方法です。この第 3 の概念は、通常、そのドメインにおける「directory」「registry」「context」、あるいは「core」にあたります。

### 2. 依存関係を逆転させる {#2-invert-the-dependency}

実行時に A と B が本当にお互いを必要としている場合は、コンストラクタの依存関係が一方向になるように構造を見直します。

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

### 3. `@Lazy` または `resolveLazy` による遅延解決 {#3-lazy-resolution-with-forwardref}

`@omnitron-dev/titan/decorators` の `@Lazy(() => Token)` **プロパティデコレーター**（または `container.resolveLazy(token)`）を使用すると、プロバイダーの解決を最初のプロパティアクセスまで遅延できます。

```typescript
import { Lazy } from '@omnitron-dev/titan/decorators';

class UsersService {
  @Lazy(() => AuthService)
  private auth!: AuthService;
}
```

> **`forwardRef()` はモジュールの `imports` 専用です。** Nexus では、`forwardRef(() => OtherModule)` はアロー関数そのものを返し、`@Module({ imports: [...] })` 内のモジュールローダーによってのみアンラップされます。`forwardRef(() => AuthService)` を `@Inject(...)` に渡すと、アロー関数がリテラルな DI トークンとして登録されてしまい、実行時に `DependencyNotFoundError` で失敗します。プロバイダー間の循環には、代わりにプロパティ上の `@Lazy(() => AuthService)` または `container.resolveLazy(token)`（`createLazyToken` との組み合わせ）を使用してください。

遅延解決の使用は最小限にとどめてください。共有サービスを抽出する場合と比べて、配線（ワイヤリング）が隠蔽され、依存関係グラフが追いにくくなります。

## モジュール間の循環とプロバイダー間の循環 {#cycles-between-modules-vs-cycles-between-providers}

| エラー | 発生箇所 | 検出タイミング |
| ---------------------------- | ------------------------------ | -------------------------------------- |
| モジュールのインポート循環 | `@Module({ imports: [...] })` | モジュール探索時（起動時） |
| プロバイダーのコンストラクタ循環 | コンストラクタシグネチャ | コンテナグラフ解析時 |

どちらも起動時にスローされ、循環に含まれる要素を列挙し、同じ 3 つの修正方法が適用できます。

## 設計段階で循環を回避する {#avoiding-cycles-in-design}

### モジュールをレイヤー分けする {#layer-your-modules}

モジュールをレイヤーに分類します。core（ドメインへの依存なし）、domain（core に依存）、feature（domain に依存）の 3 層です。循環の発生はレイヤー違反を示唆します。

| レイヤー | モジュール例 | 依存方向 |
| --- | --- | --- |
| Feature | `BillingModule`, `UsersModule`, `OrdersModule` | Domain および Core |
| Domain | `AuthModule` | Core |
| Core | `LoggerModule`, `ConfigModule`, `DatabaseModule` | 共有インフラストラクチャ |

上位レイヤーは下位レイヤーをインポートできますが、その逆は決して許されません。

### ドメイン型を専用モジュールに配置する {#domain-types-in-their-own-module}

`UsersModule` と `OrdersModule` の両方が `User` 型を必要とする場合は、その型を `UsersTypesModule`（または型のみをエクスポートし、プロバイダーを含まない共有の `domain/users.types` ファイル）に配置します。これにより、両方のモジュールが実装に依存することなく型をインポートできます。

## 大規模なグラフで循環を診断する {#diagnosing-a-cycle-in-a-large-graph}

循環パスが長い場合は、[DevTools](./devtools.md) を使用してコンテナグラフ全体を描画し、視覚的に循環箇所を特定してください。
