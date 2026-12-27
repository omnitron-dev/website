---
sidebar_position: 6
id: "ja/titan/recipes/multi-tenant-saas"
slug: "/ja/docs/titan/recipes/multi-tenant-saas"
title: "マルチテナント SaaS"
description: "テナント分離データベース（RLS）、テナントごとのコンテキスト注入、テナント単位のレート制限。"
locale: "ja"
canonicalId: "titan/recipes/multi-tenant-saas"
canonicalSha256: "6045c30932867097"
---

# マルチテナント SaaS {#multi-tenant-saas}

1つのプロセスで多数のテナントを処理し、テナント間でデータを**絶対に**漏洩させてはならない SaaS バックエンドです。この構成を安全かつ扱いやすくする 3 つの基盤プリミティブがあります。

1. **データベースの行レベルセキュリティ（RLS）。** すべてのクエリが自動的に現在のテナントに制限されます。
2. **DI コンテナでのコンテキスト注入。** 同じサービストークンから、コード側で意識することなくテナントごとに異なるプロバイダーを解決できます。
3. **テナント単位のレート制限。** プロセス単位ではなく、テナントごとに free / pro / enterprise ティアの制限を適用します。

このレシピは [API サービススタック](./api-service.md) を拡張したものです。まずそちらをお読みください。ここでの違いは、その上に重ねられたテナント分離パターンです。

## 全体構成 {#shape}

- **ID → テナント。** JWT が `tenantId` を保持し、認証ミドルウェアがそれをリクエストコンテキストに設定します。
- **すべてのクエリでの RLS。** リポジトリ上の `@Policy`、`@Filter`、`@Allow`、`@Deny` が `tenantId` によって結果を制限します。
- **テナントごとの解決。** `STORAGE` トークンは、エンタープライズテナントでは S3 に、無料ティアではローカルディスクに解決されます。同じコードのまま、バックエンドだけを切り替えます。
- **ティア別の制限。** 各テナントのレート制限は、その契約プランを反映します。
- **テナントごとのキャッシュキー。** キャッシュキーにテナントプレフィックスを含めることで、読み取りがテナントをまたがないようにします。

## アーキテクチャ {#architecture}

```mermaid
flowchart LR
  Req[Incoming request<br/>JWT with tenantId]
  Req --> Auth[titan-auth<br/>validate JWT]
  Auth --> Ctx[ContextManager<br/>set TENANT_ID]
  Ctx --> Strat[ResolutionStrategy<br/>per-tenant provider selection]
  Strat --> Service[Your @Service classes]
  Service --> RLS[titan-database<br/>RLS-enforced query]
  Service --> Cache[titan-cache<br/>key prefixed with tenantId]
  Service --> RL[titan-ratelimit<br/>tier from tenant plan]
  RLS --> PG[(PostgreSQL)]
  Cache -.L2.-> Redis[(Redis)]
  RL --> Redis
```

## テナントコンテキストの設定 {#setting-the-tenant-context}

JWT の検証後に、リクエストコンテキストへ `tenantId` を設定するカスタム認証ミドルウェアのステップです。

```typescript
import { Injectable, Inject } from '@omnitron-dev/titan';
import { ContextManager, createContextKey }
  from '@omnitron-dev/titan/nexus';
import { JWTService, JWT_SERVICE_TOKEN } from '@omnitron-dev/titan-auth';

export const TENANT_ID = createContextKey<string>('tenant.id');
export const USER_TIER = createContextKey<string>('user.tier');

@Injectable()
class TenantContextMiddleware {
  constructor(
    @Inject(JWT_SERVICE_TOKEN) private readonly jwt:     JWTService,
    private readonly context:                            ContextManager,
  ) {}

  async handle(request: { headers: Record<string, string> }, next: () => Promise<unknown>) {
    const token = request.headers['authorization']?.replace(/^Bearer /, '');
    if (token) {
      // IJWTPayload uses snake_case `tenant_id`; `tier` is a custom claim.
      const claims = await this.jwt.verify(token);
      // `set` lives on the ContextProvider, not on the manager: the manager
      // selects and scopes providers, the provider holds the values.
      const ctx = this.context.getCurrentContext();
      ctx.set(TENANT_ID, claims.tenant_id as string);
      ctx.set(USER_TIER, claims.tier as string);
    }
    return next();
  }
}
```

Netron ミドルウェアとして（またはトランスポートアダプター内で）接続し、すべての `@Service` メソッドの前に実行されるようにします。

## テナントごとの DI — コンテキスト対応プロバイダー {#per-tenant-di--contextual-providers}

目的は、単一の `STORAGE` トークンをエンタープライズテナントでは S3 に、無料ティアではローカルディスクに解決することです。同じサービスコードで異なるバックエンドを使い、ビジネスロジックに `if` 文が漏れ出さないようにします。

`createContextAwareProvider` は `ContextAwareProvider` インターフェース上のアイデンティティヘルパーであり、`provide(context)` メソッドと任意の `canProvide(context)` ガードを持つ単一のオブジェクトを扱います（`packages/titan/src/nexus/context.ts` の `createContextAwareProvider`）。`strategies` 配列や `factory` キーは**存在しません**。分岐は `provide` 内に記述し、テナントは解決コンテキストの `metadata` から読み取ります。

```typescript
import { createContextAwareProvider, createToken }
  from '@omnitron-dev/titan/nexus';

const STORAGE = createToken<IStorage>('Storage');

const storageProvider = createContextAwareProvider<IStorage>({
  // `context` is the active ResolutionContext; read tenant from its metadata.
  provide(context) {
    const tenant = context.metadata?.['tenant'] as { id: string; tier: string } | undefined;
    return tenant?.tier === 'enterprise' ? new S3Storage() : new LocalDiskStorage();
  },
});
```

テナントが `context.metadata` に格納されるのは、`ContextManager.createResolutionContext` がアクティブな `ContextProvider` を `metadata` に畳み込むためです（これにより、ミドルウェアが設定した `TENANT_ID` や組み込みの `ContextKeys.Tenant` がそこから参照できるようになります）。組み込みの `ResolutionStrategy` クラス（`TenantStrategy` など）は**別の**仕組みであり、`ContextManager.selectProvider()` が*複数の*登録済みプロバイダーから 1 つを選ぶために使用するもので、`createContextAwareProvider` に渡すものではありません。

`storageProvider` は **`Scope.Request`** で解決し、リクエストごとに `provide` コールバックが再実行されるようにしてください（`Singleton` にすると、最初のテナントのバックエンドが全員に対してキャッシュされてしまいます）。コンテキスト対応プロバイダーの全体モデル、`@InjectContext`、およびカスタム `ResolutionStrategy` の作成方法については、[DI / コンテキスト注入](../di/contextual-injection.md) を参照してください。

## すべてのリポジトリに対する RLS {#rls-on-every-repository}

```typescript
import { BaseRepository, Repository, Policy, Filter, BypassRLS }
  from '@omnitron-dev/titan-database';
import { rlsContext } from '@kysera/rls';

@Repository<Order>({ table: 'orders' })
@Policy({ skipFor: ['admin', 'service_role'] })       // these roles bypass RLS
// BaseRepository is an alias of @kysera/repository's ContextAwareRepository,
// which takes two parameters: the DB schema and the table name. The row type
// comes from Database['orders'] — there is no third parameter.
class OrdersRepository extends BaseRepository<Database, 'orders'> {
  // Filter: auto-adds a WHERE clause to reads. The context is the
  // @kysera/rls auth context (ctx.auth), NOT the DI ContextManager.
  @Filter({ operations: ['select', 'update', 'delete'] })
  tenantFilter(ctx: { auth: { tenantId: string } }) {
    return { tenant_id: ctx.auth.tenantId };
  }

  @BypassRLS()
  async adminListAllAcrossTenants() {
    // Reserved for admin / system flows
    return this.findAll();
  }
}
```

RLS コンテキストは、クエリの周囲で（`@kysera/rls` の）`rlsContext.runAsync(...)` を使って確立します。認証ミドルウェアからこれを接続し、すべてのリクエストが自身のテナントのコンテキスト内で実行されるようにします。

```typescript
import { rlsContext } from '@kysera/rls';

return rlsContext.runAsync(
  { auth: { userId, tenantId, roles, isSystem: false }, timestamp: new Date() },
  async () => this.ordersRepo.findAll(),   // automatically filtered by tenant_id
);
```

これにより、`OrdersRepository` を通じた通常のクエリはすべて、アクティブな RLS コンテキスト内のテナントに制限されます。`@BypassRLS` はクロステナント操作のための明示的なエスケープハッチであり、すべての使用箇所を監査する必要があります。

> RLS の強制には、Kysera の `rlsPlugin` が接続上で有効になっている必要があります（`kysera.plugins` に追加してください）。`@Policy`/`@Filter`/`@Allow`/`@Deny` デコレーターはルールを宣言し、プラグインがそれらを強制します。

## テナントスコープのキャッシュキー {#tenant-scoped-cache-keys}

`@Cacheable` の `keyGenerator`/`tags` コールバックは、周囲のコンテキストではなく**メソッド引数**（`(...args)`）を受け取ります。そのため、キーのプレフィックスに使う `tenantId` は引数から取得できる必要があり、最もシンプルな規約は明示的に渡すことです。

```typescript
import { Cacheable, CacheInvalidate } from '@omnitron-dev/titan-cache';

@Service('users@1.0.0')
class UsersService {
  @Public()
  @Cacheable({
    cacheName:    'users',
    keyGenerator: (tenantId: string, id: string) => `${tenantId}:u:${id}`,
    ttl:          60,
    tags:         (tenantId: string, id: string) => [`tenant:${tenantId}:user:${id}`],
  })
  async findById(tenantId: string, id: string) {
    return this.repo.find(id);            // RLS applies inside the repo
  }

  @CacheInvalidate({
    cacheName: 'users',
    tags:      (tenantId: string, input: { id: string }) => [`tenant:${tenantId}:user:${input.id}`],
  })
  async update(tenantId: string, input: { id: string; patch: Partial<User> }) {
    return this.repo.update(input.id, input.patch);
  }
}
```

キャッシュキーには `tenantId` がプレフィックスとして付与されるため、テナント A のキャッシュヒットがテナント B に返されることは**ありません**。（パラメーターではなくリクエストコンテキストからテナントを取得したい場合は、メソッド本体内で nexus の `ContextManager` から読み取り、`keyGenerator` ではなく `keyPrefix` と呼び出しごとのキャッシュハンドルを使ってキーを構築してください。）

## テナントティアごとのレート制限 {#tenant-tier-rate-limits}

```typescript
TitanRateLimitModule.forRoot({
  storageType: 'redis',
  strategy:    'sliding-window',
  defaultTier: { name: 'free', limit: 100, windowMs: 60_000 },
  tiers: {                                          // each tier needs a `name`
    free:       { name: 'free',       limit: 100,     windowMs: 60_000 },
    pro:        { name: 'pro',        limit: 1_000,   windowMs: 60_000 },
    enterprise: { name: 'enterprise', limit: 100_000, windowMs: 60_000 },
  },
})
```

サービス内での記述です。`@RateLimit` はオプションオブジェクトのみを受け取り、`keyGenerator` は（コンテキストではなく）メソッド引数を受け取り、`tier` はティア名の文字列です。テナント（および解決されたティア）を引数として渡します。

```typescript
@Public()
@RateLimit({
  tier:         'pro',                              // tier name from this tenant's plan
  keyGenerator: (tenantId: string) => `tenant:${tenantId}`,
})
async create(tenantId: string, input: CreateInput) { /* … */ }
```

> このデコレーターには、リミッターを `__rateLimitService__`（`@Inject(RATE_LIMIT_SERVICE_TOKEN)`）として注入することも必要です。API サービススタックを参照してください。注入しない場合、すべてのリクエストが黙って許可されてしまいます。

## モジュール間の連携に関する注意点 {#cross-module-wiring-notes}

| 関心事 | 連携の詳細 |
| -------------------------------- | --------------------------------------------------------------------------------------------------- |
| コンテキスト伝播 | 2 つの異なるコンテキストが存在します。nexus の `ContextManager`（ミドルウェアで設定）は `ResolutionStrategy` とテナントごとの DI に供給され、`@kysera/rls` の認証コンテキスト（`rlsContext.runAsync` で設定）は RLS の `@Filter`/`@Allow` ルールに供給されます。キャッシュキーとレート制限キーはメソッド引数から取得します |
| RLS バイパス | `@BypassRLS` は構造的な例外です。すべてのユースケースで文書化された正当な理由が必要であり、監査ログと組み合わせて使用してください |
| キャッシュキープレフィックス | 常に（メソッド引数から取得した）テナントを `keyGenerator` に組み込み、生の ID だけをキーにしないでください |
| テナントごとのデータベース（高度） | 物理的な分離が必要な場合は、複数の名前付き接続を登録し（`TitanDatabaseModule.forRoot({ connections: { tenantA, tenantB }})`）、コンテキスト対応プロバイダーで適切な接続を選択します |
| レート制限キー | テナントスコープのキーにより、あるテナントが別のテナントの利用枠を使い切るのを防ぎます |
| JWT クレーム | `tenantId` と `tier` は JWT 上の署名付きクレームでなければなりません。クライアントから直接指定させることはできません |
| ストラテジーの純粋性 | `ResolutionStrategy` の `applies`/`select`（およびプロバイダーの `provide`）はコンテキストに対する純粋関数でなければなりません。副作用があるとテスト不能になり、実行順序に依存してしまいます |

## 本番環境チェックリスト {#production-checklist}

- [ ] **JWT が `tenantId` と `tier` を署名付きクレームとして保持している**（ヘッダー由来ではない）
- [ ] **すべてのリポジトリにテナントスコープ用の `@Filter` が設定されている**、または `@BypassRLS` の正当性が確認されている
- [ ] **すべてのキャッシュキーにテナントプレフィックスが含まれている**（例外なし）
- [ ] **レート制限キーにもテナントプレフィックスが含まれている**（同様）
- [ ] **`STORAGE`（またはその他のテナント条件付きプロバイダー）がリクエストごとに解決されている**（リクエスト単位スコープ）— `Singleton` にすると最初のテナントのインスタンスが全員にキャッシュされます
- [ ] **クロステナントクエリ（管理者フロー）が監査されている** — すべての `@BypassRLS` 呼び出しがログに記録されている
- [ ] **`TENANT_ID` と `USER_TIER` のコンテキストキーが 1 か所で定義されている** — すべての箇所でそれをインポートする（キーのタイプミスは気づかないうちに分離を破壊します）
- [ ] **結合テストでクロステナントアクセス試行を網羅している** — 漏洩を試みるアクセスに対してデータ取得ではなく空の結果が返ることを検証する

## マルチテナント特有のアンチパターン {#anti-patterns-specific-to-multi-tenant}

- **テナントプレフィックスなしのキャッシュ。** テナント A のキャッシュヒットがテナント B に返されてしまいます。コードレビューで見落としやすいため、`@Cacheable` に `keyGenerator` を必須とする Lint ルールで検出してください。
- **`Singleton` のコンテキスト対応プロバイダー。** 最初のテナントのインスタンスが永続的にキャッシュされてしまいます。必ず `Scope.Request` を使用してください。
- **プール上限なしのテナントごとのデータベース接続。** 1 つのポッドに 100 テナント × プール上限 20 ＝ 2,000 接続となり、Postgres は数百接続を超えると接続を拒否します。
- **監査証跡なしの `@BypassRLS`。** すべてのバイパス呼び出しを記録するメソッド単位の監査デコレーターを使用してください。
- **ヘッダーから取得した `tenantId`。** 容易に偽装できます。必ず署名付き JWT クレームから取得してください。

## 関連項目 {#see-also}

- [API サービススタック](./api-service.md) — このレシピが拡張しているベース構成
- [DI / コンテキスト注入](../di/contextual-injection.md) — 基盤となるパターン
- [`titan-database` RLS](../modules/database.mdx#row-level-security) — `@Policy`、`@Filter`、`@Allow`、`@Deny`、`@BypassRLS`
- [`titan-cache`](../modules/cache.mdx) — テナントごとのキーのための `keyGenerator`
- [`titan-ratelimit`](../modules/ratelimit.mdx) — ティア別プラン
