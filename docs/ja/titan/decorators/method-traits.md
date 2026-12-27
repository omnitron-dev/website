---
sidebar_position: 3
id: "ja/titan/decorators/method-traits"
slug: "/ja/docs/titan/decorators/method-traits"
title: "メソッドトレイト"
description: "1つのメソッド上でのデコレーターの組み合わせ — 評価順序、セマンティクス、よく使われるスタックについて解説します。"
locale: "ja"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "e02e7eb3644a17d1"
---

# メソッドトレイト {#method-traits}

「メソッドトレイト」とは、デコレーターを通じて適用される横断的関心事のことです。
ほとんどのメソッドは1つのトレイトを持つか、まったく持ちませんが、複数のトレイトを重ねて適用するメソッドもあります。

## 同じ内容を表現する2つの方法 {#two-ways-to-express-the-same-thing}

`@Public(options)` は、`@Auth`、`@RateLimit`、`@Cache`、`@Audit`
が個別に設定するものと同じ設定を受け取ります。この2つの記述スタイルは
等価です。

### インライン（単一デコレーター）: {#inline-single-decorator}

```typescript
@Public({
  auth:      { roles: ['admin'] },
  rateLimit: { limit: 10, window: 60_000 },
  cache:     { ttl: 30_000 },
})
async dangerousOp(input: Input) { /* … */ }
```

### 合成（デコレーターのスタック）: {#composed-stacked-decorators}

```typescript
@Public()
@Auth({ roles: ['admin'] })
@RateLimit({ limit: 10, window: 60_000 })
@Cache({ ttl: 30_000 })
async dangerousOp(input: Input) { /* … */ }
```

プロジェクトごとにどちらかのスタイルを選択してください。インライン形式は簡潔に記述でき、
合成形式は上から下へ読みやすくグループ化も容易です。

## 順序のルール（合成時） {#the-order-rule-when-composing}

デコレーターは宣言時に**外側から内側へ**評価され、呼び出し時には
**内側から外側へ**実行されます。

```typescript
@Public()                                              //  ← outer, processes last
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, processes first
async dangerousOp(input: Input) { /* … */ }
```

まず `@Validate` が実行され、次に `@RateLimit`、その次に `@Auth` が続き、最後に `@Public`
がディスパッチを完了します。不正なリクエストがレート制限のバジェットを消費しないように、
「レート制限の前にバリデーションを行う」といったスタックでは、この実行時順序が極めて重要です。

## よく使われるスタック {#common-stacks}

### パブリックな読み取りエンドポイント {#public-read-endpoint}

```typescript
@Public({
  cache:     { ttl: 30_000 },
  rateLimit: { limit: 100, window: 60_000 },
})
@Validate({ input: IdSchema })
async findById(id: string) { /* … */ }
```

- キャッシュを最も外側に配置 — キャッシュヒット時は他のすべての処理をスキップします。
- バリデーションの前にレート制限を適用します。

### 認証付き書き込みエンドポイント {#authenticated-write-endpoint}

```typescript
@Public({
  auth:      { scopes: ['orders:write'] },
  rateLimit: { limit: 10, window: 60_000 },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- レート制限は（認証済みかどうかにかかわらず）*すべての*呼び出し元に適用されます。
- 認証によってスコープが強制されます。

### 管理者専用エンドポイント {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

レート制限はありません — 管理者操作は意図的かつ低頻度であるためです。
キャッシュもありません — 管理者操作は常に実行されるべきであるためです。

### 内部メソッド（RPCではない） {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

内部メソッドでは（`/decorators/utility.ts` の）`@Retry`、`@Memoize`、`@Timeout`
などを使用します — ネットワークの境界でのみ意味を持つ `@Public`、`@Auth`、
`@RateLimit` は使用しません。

## ライフサイクルデコレーターとの組み合わせ {#combining-lifecycle-decorators}

`@PostConstruct` と `@PreDestroy` は、ライフサイクルフェーズ用のメソッドをマークするものです。
これらはメソッドトレイトと**組み合わせることはできません** — マークされたメソッドは
通常の呼び出しのラッパーとしてではなく、ライフサイクル中に実行されます。

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

ライフサイクル処理内でメモ化が必要な場合は、メモ化されたヘルパーメソッドを
切り出してください:

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## `createMethodInterceptor` によるカスタムトレイト {#custom-traits-via-createmethodinterceptor}

組み込みのトレイトでカバーされていない機能が必要な場合は、独自のトレイトを作成できます:

```typescript
import { createMethodInterceptor } from '@omnitron-dev/titan/decorators';

const AuditLog = createMethodInterceptor<{ resource: string }>(
  'AuditLog',
  async (originalMethod, args, context) => {
    const result = await originalMethod(...args);
    auditLog.append({
      resource: context.options?.resource,
      method:   context.propertyKey,
      args,
      at: Date.now(),
    });
    return result;
  },
);
```

使用例:

```typescript
@Public()
@AuditLog({ resource: 'orders' })
async create(input: Input) { /* … */ }
```

カスタムインターセプターは、組み込みのトレイトと組み合わせて内側から外側へスタックされます。

## クラスレベルとメソッドレベル {#class-level-vs-method-level}

多くのトレイトはクラスレベルでの適用にも対応しており、
クラス内のすべての `@Public` メソッドに適用されます:

```typescript
@Service('orders@1.0.0')
@Auth({ scopes: ['orders:*'] })                          // class-level
@RateLimit({ limit: 100, window: 60_000 })               // class-level
class OrdersService {
  @Public() async list() { /* inherits class-level traits */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })                    // overrides class-level
  async create(input: CreateInput) { /* … */ }
}
```

メソッドレベルのデコレーターは、そのメソッドに対してクラスレベルのデコレーターを
**上書き**します。

## アンチパターン {#anti-patterns}

- **認証が必要なメソッドの外側でのキャッシュ。** キャッシュヒット時は認証チェックが
  スキップされるため、キャッシュをウォームアップできるユーザーであれば誰でもその内容を
  読み取れてしまいます。`@Auth` を `@Cache` の外側に配置するか、ユーザー識別子を含む
  `keyGenerator` を使ってユーザーごとにキャッシュしてください。
- **認証の内側でのレート制限。** 未認証の不正なリクエストが認証バックエンドに
  そのままの頻度で到達してしまいます。認証の*前*にレート制限を行うか、
  クラスレベルでレート制限を適用してすべてのメソッドをカバーしてください。
- **コストの低いエンドポイントでのレート制限後のバリデーション。** 不正な形式の
  リクエストはレート制限のバジェットを消費する前に拒否すべきです —
  `@Validate` は内側（最初に実行される位置）に配置してください。
- **類似するデコレーターの重複適用。** `@Cache` と `@Memoize` を併用すると、
  同じ呼び出しが二重にキャッシュされます。共有キャッシュには `@Cache`、
  インスタンスごとのキャッシュには `@Memoize` というように、どちらか一方を選択してください。

→ [デコレーター](./index.md)に戻る。
