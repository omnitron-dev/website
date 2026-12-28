---
sidebar_position: 3
id: "ja/titan/decorators/method-traits"
slug: "/ja/docs/titan/decorators/method-traits"
title: "メソッドトレイト"
description: "単一メソッド上でのデコレーターの合成 — 順序、セマンティクス、よく使われる組み合わせについて説明します。"
locale: "ja"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "3d4bd23db5bdbc11"
---

# メソッドトレイト {#method-traits}

「メソッドトレイト」とは、デコレーターを通じて適用される横断的関心事です。ほとんどのメソッドはトレイトを1つだけ持つか、まったく持ちませんが、複数のトレイトを重ねて適用するメソッドもあります。

## 同じことを表現する2つの方法 {#two-ways-to-express-the-same-thing}

`@Public(options)` は、`@Auth`、`@RateLimit`、および `@Cache` が個別に設定するものと同じメタデータを受け付けます（`@Audit` デコレーターは存在せず、`audit` と `prefetch` は `@Public(options)` 内のメタデータキーとしてのみ存在します）。

> **ランタイムでの強制に関する注意:** Netron はディスパッチ時に `@Auth` / `@Public({ auth })`、`transports`、`readonly`、および `holds` を強制します。`@omnitron-dev/titan/decorators` の `@RateLimit`、`@Cache`、`audit`、および `prefetch` は Reflect メタデータを保存するのみであり、Netron はこれらに基づいてレート制限やレスポンスキャッシュを強制**しません**。レート制限の強制には `TransportRequestLimiter`、HTTP ミドルウェア、または `@omnitron-dev/titan-ratelimit` を使用し、共有キャッシュには `@omnitron-dev/titan-cache` を使用してください。

### インライン（単一デコレーター）: {#inline-single-decorator}

```typescript
@Public({
  auth:       { roles: ['admin'] },
  transports: ['http', 'ws'],
})
async dangerousOp(input: Input) { /* … */ }
```

### 合成（積み重ねたデコレーター）: {#composed-stacked-decorators}

```typescript
@Public({ transports: ['http', 'ws'] })
@Auth({ roles: ['admin'] })
async dangerousOp(input: Input) { /* … */ }
```

プロジェクトごとにスタイルを選択してください。インラインはより簡潔であり、合成形式は上から下へ読みやすくグループ化も容易です。

## 順序のルール（合成時） {#the-order-rule-when-composing}

メタデータデコレーター（`@Public`、`@Auth`、`@Validate`、`@RateLimit`、`@Cache`）は `Reflect.defineMetadata(...)` を呼び出すだけであるため、宣言順を入れ替えても呼び出し時の実行順序は変わり**ません**。実行順序は Netron の固定リクエストパイプライン（トランスポートの受け入れ → 認証/認可 → バリデーション → メソッド呼び出し）によって制御されます。

一方、ラッピングインターセプター（`@Memoize`、`@Retry`、`@Retryable`、`@Timeout`、`@Log`、`@Monitor`、`@Deprecated`、およびカスタムの `createMethodInterceptor` デコレーター）は `descriptor.value` を置き換えます。TypeScript はデコレーターを下から上へ適用するため、最も外側のラッパーが呼び出し開始時に**最初**に実行され、返却時に**最後**に実行されます。

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })                // wrapper: outermost enters first
@Retry({ attempts: 2, delay: 100 })    // wrapper: runs inside Timeout
async dangerousOp(input: Input) { /* … */ }
```

## よく使われる組み合わせ {#common-stacks}

### 公開読み取りエンドポイント {#public-read-endpoint}

```typescript
@Public()
@Validate({ input: IdSchema })
async findById(id: string) {
  return this.cache.getOrSet(`user:${id}`, () => this.repo.findById(id), 30_000);
}
```

### 認証付き書き込みエンドポイント {#authenticated-write-endpoint}

```typescript
@Public({
  auth: { scopes: ['orders:write'] },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- トランスポート単位またはクライアント単位のレートバジェットは、`TransportRequestLimiter` または `@omnitron-dev/titan-ratelimit` で強制します。
- Auth はハンドラーが実行される前に必要なスコープを強制します。

### 管理者専用エンドポイント {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

レート制限はありません — 管理者操作は意図的かつ低頻度で行われるためです。
キャッシュもありません — 管理者操作は常に実行されるべきだからです。

### 内部メソッド（RPCではない） {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

内部メソッドには、`@Public` や `@Auth`（RPC 境界に適用されるもの）ではなく、`@Retry`、`@Retryable`、`@Memoize`、`@Timeout`（すべて `@omnitron-dev/titan/decorators` からエクスポート）を使用します。

## ライフサイクルデコレーターとの組み合わせ {#combining-lifecycle-decorators}

`@PostConstruct` と `@PreDestroy` は、ライフサイクルフェーズ用のメソッドをマークします。これらはメソッドトレイトと重ねて使用することは**できません** — マークされたメソッドは通常呼び出しのラッパーとしてではなく、ライフサイクル中に実行されるためです。

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

ライフサイクル処理内でメモ化が必要な場合は、メモ化されたヘルパーメソッドを抽出してください。

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## `createMethodInterceptor` を使ったカスタムトレイト {#custom-traits-via-createmethodinterceptor}

組み込みのトレイトでカバーできない要件がある場合は、独自のトレイトを作成できます。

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

カスタムインターセプターは、組み込みのインターセプターと内側から外側に向かって積み重なります。

## クラスレベル vs メソッドレベル {#class-level-vs-method-level}

`@Auth`、`@RateLimit`、および `@Cache` は**メソッドデコレーター専用**です。クラスに適用すると TypeScript のコンパイルエラーになり、Netron のメソッドリーダーが参照しないメタデータが書き込まれてしまいます。サービス全体のデフォルト設定は `@Service(...)`（例: `transports`）または Netron ミドルウェアに配置し、メソッド単位の認可は各 `@Public()` メソッドに直接記述してください。

```typescript
@Service({ name: 'orders', version: '1.0.0', transports: ['http', 'ws'] })
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* ... */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* ... */ }
}
```

## アンチパターン {#anti-patterns}

- **クラスに `@Auth` や `@RateLimit` を適用すること。** どちらもメソッド専用のデコレーターです。保護対象となるすべての `@Public()` メソッドに `@Auth` を記述してください。
- **強制処理としてメタデータ専用の `@RateLimit` / `@Cache` に依存すること。** どちらも Netron のランタイムでは実行されません。代わりに `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` および `@omnitron-dev/titan-cache` を使用してください。
- **デコレーターの宣言順で Netron のパイプライン順序が変わると想定すること。** メタデータデコレーター（`@Public`、`@Auth`、`@Validate`）はメソッドをラップしません。順序に従って積み重なるのは `createMethodInterceptor` ラッパーのみです。
- **認証済みプリンシパル間でインスタンスごとの `@Memoize` を共有すること。** `@Memoize` はシリアライズされた引数のみをキーとして使用するため、呼び出し元の ID によって結果が変わるメソッドでは、キーにプリンシパルを含めない限り絶対に使用しないでください。

→ [デコレーター](./index.md)に戻る。
