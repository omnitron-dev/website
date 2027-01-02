---
sidebar_position: 6
id: "ja/titan/recipes/multi-tenant-saas"
slug: "/ja/docs/titan/recipes/multi-tenant-saas"
title: "マルチテナント SaaS"
description: "テナント分離されたデータベース（RLS）、テナントごとのコンテキストインジェクション、テナント単位のレート制限。"
locale: "ja"
canonicalId: "titan/recipes/multi-tenant-saas"
canonicalSha256: "e1566a15fcddf516"
---

# マルチテナント SaaS {#multi-tenant-saas}

1つのプロセスで多くのテナントを処理し、テナント間でデータを**決して**漏洩させてはならない SaaS バックエンド向けのレシピです。次の3つの基盤となるプリミティブにより、安全性と扱いやすさを両立できます。

1. **データベースの行レベルセキュリティ（RLS）。** すべてのクエリが現在のテナントに自動的に制限されます。
2. **DI コンテナでのコンテキストインジェクション。** コード側で意識することなく、同じサービストークンからテナントごとに異なるプロバイダーを解決できます。
3. **テナント単位のレート制限。** プロセスごとではなく、テナントごとに free / pro / enterprise ティアを適用できます。

このレシピは [API サービススタック](./api-service.md) を拡張したものです。まずそちらをお読みください。ここでの違いは、その上に積み上げられたテナント分離パターンです。

## 全体像 {#shape}

- **ID → テナント。** JWT が `tenantId` を保持し、認証ミドルウェアがそれをリクエストコンテキストに設定します。
- **すべてのクエリで RLS。** リポジトリ上の `@Policy`、`@Filter`、`@Allow`、`@Deny` が `tenantId` によって結果を制限します。
- **テナントごとの解決。** `STORAGE` トークンは、enterprise テナントでは S3 に、free ティアではローカルディスクに解決されます。コードは同じで、バックエンドだけが異なります。
- **ティア別の制限。** 各テナントのレート制限は、そのテナントのプランを反映します。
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

JWT の検証後に `tenantId` をリクエストコンテキストへ設定する、カスタム認証ミドルウェアのステップです。

```typescript
import { Injectable, Inject } from '@omnitron-dev/titan';
import { getContextManager, createContextKey }
  from '@omnitron-dev/titan/nexus';
import { JWTService, JWT_SERVICE_TOKEN } from '@omnitron-dev/titan-auth';

export const TENANT_ID = createContextKey<string>('tenant.id');
export const USER_TIER = createContextKey<string>('user.tier');

@Injectable()
class TenantContextMiddleware {
  constructor(
    @Inject(JWT_SERVICE_TOKEN) private readonly jwt: JWTService,
  ) {}

  async handle(request: { headers: Record<string, string> }, next: () => Promise<unknown>) {
    const token = request.headers['authorization']?.replace(/^Bearer /, '');
    const ctxMgr = getContextManager();
    const scoped = ctxMgr.createScopedContext();
    if (token) {
      // IJWTPayload uses snake_case `tenant_id`; `tier` is a custom claim.
      const claims = await this.jwt.verify(token);
      // Always populate a per-request scoped context (never mutate globalContext).
      scoped.set(TENANT_ID, claims.tenant_id as string);
      scoped.set(USER_TIER, claims.tier as string);
    }
    return ctxMgr.runWithContext(scoped, () => next());
  }
}
```

すべての `@Service` メソッドの前に実行されるよう、Netron ミドルウェアとして（またはトランスポートアダプター内に）組み込みます。

## テナントごとの DI — コンテキスト対応プロバイダー {#per-tenant-di--contextual-providers}

目的は、単一の `STORAGE` トークンを enterprise テナントでは S3 に、free ティアではローカルディスクに解決することです。サービスコードは同じままでバックエンドだけが切り替わり、ビジネスロジックに `if` 文が漏れ出すことはありません。

アクティブなスコープ付きコンテキストから `USER_TIER` を読み取る **`Scope.Request` ファクトリプロバイダー** として、Nexus に `STORAGE` を登録します（`Scope.Singleton` にすると、最初のテナントのバックエンドが全員向けにキャッシュされてしまいます）。

```typescript
import { createToken, getContextManager, Scope }
  from '@omnitron-dev/titan/nexus';

const STORAGE = createToken<IStorage>('Storage');

const storageProvider = {
  provide: STORAGE,
  scope:   Scope.Request,
  useFactory: () => {
    const tier = getContextManager().getCurrentContext().get(USER_TIER);
    return tier === 'enterprise' ? new S3Storage() : new LocalDiskStorage();
  },
};
```

> **`createContextAwareProvider` と Nexus `Container` プロバイダーの違い：**
> `createContextAwareProvider`（`@omnitron-dev/titan/nexus` からインポート）は、`Container` プロバイダー定義として直接渡すのではなく、`ContextManager.selectProvider(...)` や `ResolutionStrategy` クラス（`TenantStrategy` など）向けの `ContextAwareProvider` オブジェクト（`{ provide(context), canProvide?(context) }`）を構築します。`ContextManager.createResolutionContext()` と併用して `createContextAwareProvider` を使う場合は、型付けされていない `'tenant'` キーではなく、`getContextManager().getCurrentContext().get(USER_TIER)` を使ってアクティブなコンテキストから `USER_TIER` を読み取ってください。コンテキスト対応プロバイダーモデル、`@InjectContext`、およびカスタム `ResolutionStrategy` の作成方法の詳細は、[DI / コンテキストインジェクション](../di/contextual-injection.md) を参照してください。

## すべてのリポジトリで RLS を適用する {#rls-on-every-repository}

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

RLS コンテキストは、クエリの周囲で `rlsContext.runAsync(...)`（`@kysera/rls` からインポート）を使って確立します。すべてのリクエストが該当テナントのコンテキスト内で実行されるよう、認証ミドルウェアからこれを組み込んでください。

```typescript
import { rlsContext } from '@kysera/rls';

return rlsContext.runAsync(
  { auth: { userId, tenantId, roles, isSystem: false }, timestamp: new Date() },
  async () => this.ordersRepo.findAll(),   // automatically filtered by tenant_id
);
```

これにより、`OrdersRepository` を通じた通常のクエリはすべて、アクティブな RLS コンテキスト内のテナントに制限されます。`@BypassRLS` はクロステナント操作のための明示的なエスケープハッチであり、すべての使用箇所を監査する必要があります。

> RLS を強制するには、接続上で Kysera の `rlsPlugin` が有効になっている必要があります（`kysera.plugins` に追加してください）。`@Policy`/`@Filter`/`@Allow`/`@Deny` デコレーターがルールを宣言し、プラグインがそれらを強制します。

## テナント単位のキャッシュキー {#tenant-scoped-cache-keys}

`@Cacheable` の `keyGenerator`/`tags` コールバックが受け取るのは、アンビエントコンテキストではなく **メソッド引数**（`(...args)`）です。したがって、キーのプレフィックスに使う `tenantId` は引数から取得できる必要があります。最もシンプルな規約は、明示的に渡すことです。

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/netron';
import {
  Cacheable,
  CacheInvalidate,
  CACHE_SERVICE_TOKEN,
  type ICacheService,
} from '@omnitron-dev/titan-cache';

@Service('users@1.0.0')
class UsersService {
  constructor(
    private readonly repo: UsersRepository,
    // @Cacheable and @CacheInvalidate read the cache off `this.cacheService`
    @Inject(CACHE_SERVICE_TOKEN) private readonly cacheService: ICacheService,
  ) {}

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

キャッシュキーには `tenantId` がプレフィックスとして付与されるため、テナント A のキャッシュヒットがテナント B に返されることは **あり得ません**。（引数ではなくリクエストコンテキストからテナントを取得したい場合は、メソッド本体内で Nexus の `ContextManager` から読み取り、`keyGenerator` ではなく `keyPrefix` と呼び出しごとのキャッシュハンドルを使ってキーを構築してください。）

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

サービス側での設定です。`@RateLimit` はオプションオブジェクトのみを受け取り、`keyGenerator` は（コンテキストではなく）メソッド引数を受け取ります。また、`tier` はティア名を表す文字列です。テナント（および解決済みのティア）を引数として渡してください。

```typescript
@Public()
@RateLimit({
  tier:         'pro',                              // tier name from this tenant's plan
  keyGenerator: (tenantId: string) => `tenant:${tenantId}`,
})
async create(tenantId: string, input: CreateInput) { /* … */ }
```

> `@RateLimit` はまず `this.__rateLimitService__` を確認し、見つからない場合は `TitanRateLimitModule` が公開するアンビエントな `RateLimitService` にフォールバックします（`@Inject(RATE_LIMIT_SERVICE_TOKEN) private readonly __rateLimitService__` を注入すると依存関係が明示的になり、`TitanRateLimitModule` の外部で実行する場合には必須となります）。

## モジュール横断の配線に関する注意点 {#cross-module-wiring-notes}

| 関心事 | 配線の詳細 |
| ------ | ---------- |
| コンテキスト伝播 | 2つの独立したコンテキストが存在します。Nexus の `ContextManager`（ミドルウェアで設定）は `ResolutionStrategy` とテナントごとの DI に供給され、`@kysera/rls` の認証コンテキスト（`rlsContext.runAsync` で設定）は RLS の `@Filter`/`@Allow` ルールに供給されます。キャッシュキーとレート制限キーはメソッド引数から取得します |
| RLS バイパス | `@BypassRLS` は構造的な仕組みであるため、すべてのユースケースに文書化された正当な理由が必要です。必ず監査ログと併用してください |
| キャッシュキーのプレフィックス | 常に（メソッド引数から取得した）テナントを `keyGenerator` に組み込んでください。生の ID だけをキーにしてはいけません |
| テナントごとのデータベース（高度） | 物理的な分離が必要な場合は、複数の名前付き接続を登録し（`TitanDatabaseModule.forRoot({ connections: { tenantA, tenantB }})`）、コンテキスト対応プロバイダーで適切なものを選択します |
| レート制限キー | テナント単位のキーにより、あるテナントが別テナントの許容量を使い切ることを防ぎます |
| JWT クレーム | `tenantId` と `tier` は JWT 上の署名付きクレームでなければなりません。クライアントから指定させてはいけません |
| ストラテジーの純粋性 | `ResolutionStrategy` の `applies`/`select`（およびプロバイダーの `provide`）は、コンテキストに対する純粋関数でなければなりません。副作用があるとテスト不能になり、実行順序に依存してしまいます |

## 本番環境チェックリスト {#production-checklist}

- [ ] **JWT が `tenantId` と `tier` を署名付きクレームとして保持している**（ヘッダー経由での指定ではない）
- [ ] **すべてのリポジトリにテナントスコープ用の `@Filter` がある**、または `@BypassRLS` に正当な理由がある
- [ ] **すべてのキャッシュキーにテナントプレフィックスが含まれている**（例外なし）
- [ ] **レート制限キーにテナントプレフィックスが含まれている**（同上）
- [ ] **`STORAGE`（およびその他のテナント条件付きプロバイダー）がリクエストごとに解決される**（リクエストごとのスコープ — `Singleton` にすると最初のテナントのインスタンスが全員向けにキャッシュされます）
- [ ] **クロステナントクエリ（管理者フロー）が監査されている** — すべての `@BypassRLS` 呼び出しがログに記録される
- [ ] **`TENANT_ID` と `USER_TIER` のコンテキストキーが1か所で定義されている** — すべての箇所でそれをインポートする（キー名のタイポは分離を静かに破壊します）
- [ ] **統合テストでクロステナントの試行がカバーされている** — 漏洩を試みるアクセスに対してアクセス許可ではなく空の結果が返ることをアサートする

## マルチテナント特有のアンチパターン {#anti-patterns-specific-to-multi-tenant}

- **テナントプレフィックスなしでのキャッシュ。** テナント A のキャッシュヒットがテナント B に返されてしまいます。コードレビューでは見落としやすいため、`@Cacheable` で `keyGenerator` を必須にする Lint ルールで検出してください。
- **`Singleton` なコンテキスト対応プロバイダー。** 最初のテナントのインスタンスが永続的にキャッシュされます。必ず `Scope.Request` を使用してください。
- **プール上限なしのテナントごとのデータベース接続。** 1つの Pod に 100 テナント × プール最大数 20 = 2,000 接続となり、Postgres は数百接続を超えると拒否します。
- **監査証跡なしの `@BypassRLS`。** すべてのバイパス呼び出しをログに記録するメソッド単位の監査デコレーターを使用してください。
- **ヘッダーからの `tenantId` 取得。** 容易に偽装されます。必ず署名付き JWT クレームから導出してください。

## 関連項目 {#see-also}

- [API サービススタック](./api-service.md) — このレシピが拡張しているベース構成
- [DI / コンテキストインジェクション](../di/contextual-injection.md) — 基盤となるパターン
- [`titan-database` RLS](../modules/database.mdx#row-level-security) — `@Policy`、`@Filter`、`@Allow`、`@Deny`、`@BypassRLS`
- [`titan-cache`](../modules/cache.mdx) — テナントごとのキー用の `keyGenerator`
- [`titan-ratelimit`](../modules/ratelimit.mdx) — ティア別プラン
