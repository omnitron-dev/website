---
sidebar_position: 8
id: "ja/titan/di/circular-dependencies"
slug: "/ja/docs/titan/di/circular-dependencies"
title: "循環依存"
description: "DI グラフ内の循環を検出、診断、および解消します。"
locale: "ja"
canonicalId: "titan/di/circular-dependencies"
canonicalSha256: "00a038a7791a49a1"
---

# 循環依存 {#circular-dependencies}

循環依存とは、コンストラクタグラフにおける循環のことです。A のコンストラクタが B を必要とし、B のコンストラクタが A を必要とする状態を指します。コンテナは、一方がすでに構築されていない限り、もう一方を構築することができません。Nexus はこれを検出し、`CircularDependencyError` をスローします。

```typescript
import { CircularDependencyError, forwardRef } from '@omnitron-dev/titan/nexus';
```

## 表示されるエラー {#what-you-see}

```
CircularDependencyError: Circular dependency detected: UsersService
  The dependency chain forms a cycle:
  UsersService -> SessionService -> AuthService -> UsersService
```

このメッセージ（Nexus のアクション可能なエラーフォーマッタによって生成されます）では、循環に含まれるすべてのノードが順番に示され、修正方法（共有サービスの抽出、遅延インジェクションの使用、プロパティインジェクションへの切り替え、または `forwardRef()`）が一覧表示されます。

## 循環が問題となる理由 {#why-cycles-are-bad}

「コンテナが処理を行えない」という点以外にも、次のような問題があります。

- **構築順序が不定になります。** たとえ A と B を何らかの順序で構築できたとしても、その順序が実行時のセマンティクスに漏れ出します。ある順序ではテストが通っても、別の順序では失敗するようになります。
- **リファクタリングが脆弱になります。** メソッドを A から B に移動しただけで突然循環が閉じてしまうことがあります。ビルドが壊れても、誰もその理由を把握できなくなります。
- **アーキテクチャ上の悪臭（スメル）になります。** 相互に依存する 2 つのモジュールには、通常、両方が認識する必要のある共通の概念が存在します。その概念を抽出することが、ほぼ常に正しい選択となります。

## 循環を解消する 3 つの方法 {#three-ways-to-break-a-cycle}

### 1. 共通の概念を抽出する {#1-extract-the-shared-concept}

ほとんどの循環には、独立したモジュールとすべき第 3 の概念が隠れています。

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

これが最もクリーンな修正方法です。第 3 の概念は通常、ドメインにおける「ディレクトリ（directory）」、「レジストリ（registry）」、「コンテキスト（context）」、または「コア（core）」に該当します。

### 2. 依存関係を逆転させる {#2-invert-the-dependency}

実行時に A と B が本当にお互いを必要としている場合は、コンストラクタの依存関係が一方向になるように再構成します。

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

### 3. `forwardRef` による遅延解決 {#3-lazy-resolution-with-forwardref}

`forwardRef` は参照の解決を初回使用時まで遅延させ、構築時の循環を解消します。

```typescript
import { forwardRef } from '@omnitron-dev/titan/nexus';
import { Inject } from '@omnitron-dev/titan';

class UsersService {
  constructor(
    @Inject(forwardRef(() => AuthService)) private auth: AuthService,
  ) {}
}
```

コンテナは `UsersService` の構築時ではなく、そのフィールドが最初に*アクセスされた*ときに `AuthService` を解決します。使用は控えめにしてください。配線（ワイヤリング）が隠蔽されるため、後からコードを読む人がグラフを追跡しづらくなります。

遅延トークン（`createLazyToken`）も、異なる API で同じ目的を果たします。

## モジュール間の循環とプロバイダー間の循環 {#cycles-between-modules-vs-cycles-between-providers}

| エラー | 発生箇所 | 検出タイミング |
| --- | --- | --- |
| モジュールのインポート循環 | `@Module({ imports: [...] })` | モジュール検出時（起動時） |
| プロバイダーのコンストラクタ循環 | コンストラクタシグネチャ | コンテナグラフ解析時 |

どちらも起動時にエラーをスローし、循環を特定して出力します。また、どちらも同じ 3 つの方法で修正できます。

## 設計段階で循環を防ぐ {#avoiding-cycles-in-design}

### モジュールをレイヤー化する {#layer-your-modules}

モジュールをレイヤーに分類します。core（ドメインへの依存なし）、domain（core に依存）、feature（domain に依存）の 3 層です。循環が発生している場合、レイヤー違反が起きていることを意味します。

| レイヤー | モジュール例 | 依存方向 |
| --- | --- | --- |
| Feature | `BillingModule`, `UsersModule`, `OrdersModule` | Domain および Core |
| Domain | `AuthModule` | Core |
| Core | `LoggerModule`, `ConfigModule`, `DatabaseModule` | 共有インフラストラクチャ |

下位レイヤーは上位レイヤーからインポートできますが、その逆は決して許されません。

### ドメイン型を専用モジュールに配置する {#domain-types-in-their-own-module}

`UsersModule` と `OrdersModule` の両方で `User` 型が必要な場合は、その型を `UsersTypesModule`（またはプロバイダーを含まず型のみをエクスポートする共有の `domain/users.types` ファイル）に配置します。これにより、両方のモジュールが実装に依存することなく型をインポートできます。

## 大規模なグラフでの循環の診断 {#diagnosing-a-cycle-in-a-large-graph}

循環パスが長い場合は、[DevTools](./devtools.md) を使用してコンテナグラフ全体を描画し、循環箇所を視覚的に特定してください。
