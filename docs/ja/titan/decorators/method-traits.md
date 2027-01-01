---
sidebar_position: 3
id: "ja/titan/decorators/method-traits"
slug: "/ja/docs/titan/decorators/method-traits"
title: "メソッドトレイト"
description: "単一メソッドへのデコレーターの組み合わせ — 順序、セマンティクス、よく使われる構成。"
locale: "ja"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "7dd2a85bbf6ada57"
---

# メソッドトレイト {#method-traits}

「メソッドトレイト」とは、デコレーターを通じて適用される横断的関心事のことです。
ほとんどのメソッドは1つのトレイトを持つか、まったく持ちませんが、複数のトレイトを重ねて適用するメソッドもあります。

## 同じ内容を表現する2つの方法 {#two-ways-to-express-the-same-thing}

`@Public(options)` は、`@Auth`、`@RateLimit`、`@Cache` が個別に設定するものと同じメタデータを受け取ります（`@Audit` デコレーターは存在せず、`audit` と `prefetch` は `@Public(options)` 内のメタデータキーとしてのみ存在します）。

> **ランタイムでの適用に関する注意:** Netron はディスパッチ時に `@Auth` / `@Public({ auth })`、
> `transports`、`readonly`、`holds` を強制適用します。`@omnitron-dev/titan/decorators` の
> `@RateLimit`、`@Cache`、`audit`、`prefetch` は Reflect メタデータを保存するのみであり、
> Netron はこれらに基づいてレート制限やレスポンスキャッシュを**実行しません**。
> レート制限は `TransportRequestLimiter`、HTTP ミドルウェア、または `@omnitron-dev/titan-ratelimit` で強制し、
> 共有キャッシュには `@omnitron-dev/titan-cache` を使用してください。

### インライン（単一デコレーター）: {#inline-single-decorator}

```typescript
@Public({
  auth:       { roles: ['admin'] },
  transports: ['http', 'ws'],
})
async dangerousOp(input: Input) { /* … */ }
```

### 合成（積み重ねデコレーター）: {#composed-stacked-decorators}

```typescript
@Public({ transports: ['http', 'ws'] })
@Auth({ roles: ['admin'] })
async dangerousOp(input: Input) { /* … */ }
```

プロジェクトごとにスタイルを選択してください。インラインは簡潔であり、
合成形式は上から下へ読みやすく、グループ化も容易です。

## 適用順序のルール（合成時） {#the-order-rule-when-composing}

メタデータデコレーター（`@Public`、`@Auth`、`@Validate`、`@RateLimit`、`@Cache`）は
`Reflect.defineMetadata(...)` を呼び出すだけであるため、記述順序を入れ替えても
呼び出し時の実行順序は**変わりません**。実行順序は Netron の固定リクエストパイプライン
（トランスポート受け入れ → 認証・認可 → クラスレベルの `@Contract` 入力バリデーション → メソッド呼び出し）
によって制御されます。なお、`@Validate` は `new ValidationMiddleware(new ValidationEngine())`
でラップした場合にのみ実行される点に注意してください。Netron RPC の自動入力バリデーションを行うには、
`@Service` の上にクラスレベルの `@Contract` を付与してください。

ラップ型インターセプター（`@Memoize`、`@Retry`、`@Retryable`、`@Timeout`、`@Log`、
`@Monitor`、`@Deprecated`、およびカスタムの `createMethodInterceptor` デコレーター）は
`descriptor.value` を置き換えます。TypeScript はデコレーターを下から上へ適用するため、
最も外側のラッパーが呼び出し開始時に**最初**に実行され、戻り時に**最後**に実行されます。

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })                // wrapper: outermost enters first
@Retry({ attempts: 2, delay: 100 })    // wrapper: runs inside Timeout
async dangerousOp(input: Input) { /* … */ }
```

## よく使われる構成 {#common-stacks}

### パブリックな読み取りエンドポイント {#public-read-endpoint}

```typescript
@Public()
@Validate({ input: IdSchema })
async findById(id: string) {
  return this.cache.getOrSet(`user:${id}`, () => this.repo.findById(id), 30_000);
}
```

### 認証済みの書き込みエンドポイント {#authenticated-write-endpoint}

```typescript
@Public({
  auth: { scopes: ['orders:write'] },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- `TransportRequestLimiter` または `@omnitron-dev/titan-ratelimit` を使用して、
  トランスポート単位またはクライアント単位のレート上限を強制します。
- Auth はハンドラーが実行される前に必要なスコープを強制します。

### 管理者専用エンドポイント {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

レート制限なし — 管理者操作は意図的かつ低頻度であるためです。
キャッシュなし — 管理者操作は常に実行される必要があるためです。

### 内部メソッド（非 RPC） {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

内部メソッドでは `@Retry`、`@Retryable`、`@Memoize`、`@Timeout`（すべて
`@omnitron-dev/titan/decorators` からエクスポート）を使用します。RPC 境界に適用される
`@Public` や `@Auth` は使用しません。

## ライフサイクルデコレーターとの組み合わせ {#combining-lifecycle-decorators}

`@PostConstruct` と `@PreDestroy` は、メソッドをライフサイクルフェーズ用としてマークします。
これらはメソッドトレイトとは**重ねて使用できません** — マークされたメソッドは通常呼び出しの
ラッパーとしてではなく、ライフサイクル中に実行されるためです。

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

ライフサイクル処理の中でメモ化が必要な場合は、メモ化したヘルパーメソッドを
抽出してください：

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## `createMethodInterceptor` によるカスタムトレイト {#custom-traits-via-createmethodinterceptor}

組み込みのトレイトでカバーできない要件がある場合は、独自のトレイトを作成できます：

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

使用例：

```typescript
@Public()
@AuditLog({ resource: 'orders' })
async create(input: Input) { /* … */ }
```

カスタムインターセプターは、組み込みのインターセプターと内側から外側へ向かって積み重なります。

## クラスレベルとメソッドレベル {#class-level-vs-method-level}

`@Auth`、`@RateLimit`、`@Cache` は**メソッド専用デコレーター**です。クラスに適用すると
TypeScript のコンパイルエラーになり、Netron のメソッドリーダーが参照することのない
メタデータが書き込まれます。サービス全体のデフォルト設定は `@Service(...)`
（たとえば `transports` や `contract`）または Netron ミドルウェアに記述し、
メソッドごとの認可設定は各 `@Public()` メソッドに直接記述します。

> **トランスポートオプションの型の違い:** `@Service({ transports })` は
> `ITransport[]` **インスタンス**を受け取ります（文字列を渡すとクラスデコレーション時に
> `BadRequest` がスローされます）が、`@Public({ transports })` はトランスポート名の
> `string[]` を受け取ります。

```typescript
import { Auth, Public, Service } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { WebSocketTransport } from '@omnitron-dev/titan/netron/transport/websocket';

@Service({
  name: 'orders',
  version: '1.0.0',
  transports: [new HttpTransport(), new WebSocketTransport()],
})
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

- **クラスに `@Auth` や `@RateLimit` を適用すること。** どちらもメソッド専用デコレーターです。
  保護対象となるすべての `@Public()` メソッドに `@Auth` を記述してください。
- **メタデータのみの `@RateLimit` / `@Cache` に適用制御を依存すること。**
  どちらも Netron のランタイムでは実行されません。代わりに `TransportRequestLimiter` /
  `@omnitron-dev/titan-ratelimit` と `@omnitron-dev/titan-cache` を使用してください。
- **デコレーターの宣言順で Netron のパイプライン順序が変わると想定すること。**
  メタデータデコレーター（`@Public`、`@Auth`、`@Validate`）はメソッドをラップしません。
  宣言順に積み重なるのは `createMethodInterceptor` ラッパーのみです。
- **認証済みプリンシパル間でインスタンス単位の `@Memoize` を共有すること。**
  `@Memoize` はシリアライズされた引数のみをキーとして使用します。プリンシパル情報をキーに含めずに、
  呼び出し元の識別情報によって結果が変わるメソッドへ使用しないでください。

→ [デコレーター](./index.md) に戻る。
