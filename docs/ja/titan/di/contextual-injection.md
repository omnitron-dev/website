---
sidebar_position: 6
id: "ja/titan/di/contextual-injection"
slug: "/ja/docs/titan/di/contextual-injection"
title: "コンテキストインジェクション"
description: "現在のユーザー、環境、機能フラグ、テナントなどの実行時コンテキストに基づいて異なるプロバイダーを解決します。"
locale: "ja"
canonicalId: "titan/di/contextual-injection"
canonicalSha256: "32a1087d8b426eee"
---

# コンテキストインジェクション {#contextual-injection}

コンテキストインジェクションを使用すると、現在のユーザー、アクティブなテナント、環境、機能フラグといった実行時コンテキストに応じて、単一のトークンを**異なるプロバイダー**に解決できます。同じ依存関係に対して、リクエストごとやスコープごとに異なる実装を選択できます。

このサブシステム全体は [`packages/titan/src/nexus/context.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.40/packages/titan/src/nexus/context.ts) にあり、次の4つの要素で構成されています。

- **`ContextProvider`** — コンテキスト値（`get`/`set`/`has`/…）を保持するキー/値のバッグで、親チェーンによる継承を備えています。
- **`ContextManager`** — アクティブな `ContextProvider`（`AsyncLocalStorage` を介して非同期フローごとに分離）と解決戦略のレジストリを所有します。
- **`ResolutionStrategy`** — `{ name, applies(token, ctx), select(providers, ctx) }` であり、プロバイダーの候補配列と `ResolutionContext` を受け取って1つを選択します。
- **`ContextAwareProvider`** — `{ provide(ctx), canProvide?(ctx) }` であり、解決コンテキストから値が計算されるプロバイダーです。

```typescript
import {
  ContextKeys,
  InjectContext,
  TenantStrategy,
  ContextManager,
  createContextKey,
  getContextManager,
  RoleBasedStrategy,
  EnvironmentStrategy,
  FeatureFlagStrategy,
  DefaultContextProvider,
  createContextAwareProvider,
  type ContextKey,
  type ContextProvider,
  type ResolutionStrategy,
  type ContextAwareProvider,
} from '@omnitron-dev/titan/nexus';
```

## コンテキストインジェクションが必要になる場面 {#when-you-need-it}

次の3つのシナリオは、いずれも「この依存関係は誰が要求しているかに依存する」という課題に帰着します。

1. **マルチテナンシー。** テナントAとテナントBで異なるストレージバックエンドを使用する場合。
2. **機能フラグ。** 新規ユーザーには新しい決済プロセッサを提供し、既存ユーザーには従来のものを提供する場合。
3. **ロールごとの振る舞い。** 管理者には監査対応のクエリを返し、一般ユーザーには通常のクエリを返す場合。

コンテキストインジェクションがなければ、すべてのコンシューマーに `if (tenant === 'X') { useA() } else { useB() }` のような分岐を書くことになります。コンテキストインジェクションは、この判断をコンテナ側へ移します。

## 解決処理におけるコンテキストの受け渡し {#how-resolution-threads-context}

```mermaid
flowchart TD
  Req[Incoming request]
  Set["Middleware: ctx.set(KEY, value)<br/>on the current ContextProvider"]
  Run["runWithContext(ctx, handler)<br/>(AsyncLocalStorage frame)"]
  RC["createResolutionContext(container, scope)<br/>→ folds context values into metadata"]
  Sel["selectProvider(token, providers, rc)<br/>→ runs strategies in order"]
  Resolved[Chosen provider]
  Req --> Set --> Run --> RC --> Sel --> Resolved
```

このフローについて、最初に押さえておくべき点が2つあります。

1. **コンテキスト値は `ContextManager` ではなく `ContextProvider` 上に保持されます。** `ContextManager.getCurrentContext()` はアクティブな `ContextProvider` を返し、`get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild` はすべて*その*オブジェクト（`nexus/context.ts` の `ContextProvider` インターフェース）のメソッドです。
2. **戦略の選択は明示的な呼び出しです。** 単なる `container.resolve(token)` だけで戦略が「自動的に」実行されることはありません。トークンに対して複数の候補プロバイダーを持つコードが `ContextManager.selectProvider(token, providers, resolutionContext)` を呼び出し、登録済みの戦略を順に走査して1つのプロバイダーを返します（`ContextManager.selectProvider`）。このとき読み取られる `ResolutionContext.metadata` は `createResolutionContext` によって構築され、現在の `ContextProvider` を `toObject()` でプレーンオブジェクトにフラット化したものになります（`createResolutionContext`）。

4つの構成要素は次のとおりです。

- **`ContextProvider`** — フローごとのキー/値のバッグ。
- **`ContextKey<T>`** — 1つのコンテキスト項目に対する型付きキー。
- **`ResolutionStrategy`** — `(候補プロバイダー, コンテキスト) → 1つのプロバイダー` へマッピングします。
- **`ContextAwareProvider`** — 解決コンテキストから値が計算されるプロバイダー。

## 組み込み戦略 {#built-in-strategies}

| 戦略                    | 読み取る対象                       |
| ----------------------- | ---------------------------------- |
| `TenantStrategy`        | コンテキストからのテナント ID      |
| `RoleBasedStrategy`     | 現在のユーザーのロール             |
| `EnvironmentStrategy`   | NODE_ENV / 設定に基づく環境        |
| `FeatureFlagStrategy`   | フラグクエリ                       |

これらは `ContextManager` と組み合わせて解決処理を制御します。

## コンテキストキーの定義 {#defining-a-context-key}

```typescript
import { createContextKey } from '@omnitron-dev/titan/nexus';

const TENANT_ID = createContextKey<string>('tenant.id');
const USER_ROLE = createContextKey<string>('user.role');
```

`ContextKeys` はフレームワークが使用する事前定義済みキーのレジストリです（正式なセットについてはソースコードを参照してください）。

## リクエストごとのコンテキスト設定 {#setting-context-per-request}

`ContextManager` は戦略レジストリとアクティブなコンテキストを所有します。`get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild` といったキー/値アクセサーは `getCurrentContext()` が返す **`ContextProvider`** 上にあるため、リクエストミドルウェアはマネージャー経由で値を設定します。

```typescript
import { ContextManager, ContextKeys } from '@omnitron-dev/titan/nexus';

@Injectable()
class TenantMiddleware {
  constructor(private readonly contextManager: ContextManager) {}

  async handle(ctx: any, next: () => Promise<any>) {
    const tenantId = ctx.headers.get('x-tenant-id');
    // Set on the active ContextProvider, not on the manager itself.
    this.contextManager.getCurrentContext().set(ContextKeys.Tenant, {
      id: tenantId,
      name: tenantId,
    });
    return next();
  }
}
```

並行リクエストが互いの値を参照しないようにコンテキストを1つの非同期フローにバインドするには、リクエストハンドラーを `runWithContext` でラップします。アクティブな `ContextProvider` は `AsyncLocalStorage` フレームに格納されるため、コールバック内のすべての `getCurrentContext()` 呼び出し（`await` をまたぐ場合も含む）が同じプロバイダーを参照します（`ContextManager.runWithContext`）。

```typescript
const requestContext = contextManager.createScopedContext();
requestContext.set(ContextKeys.Tenant, { id: 'acme', name: 'Acme' });

await contextManager.runWithContext(requestContext, async () => {
  // Everything here resolves against the `acme` tenant context.
  await handleRequest();
});
```

> Nexus の `Container` は独自の `ContextManager` とルート `ContextProvider` を保持しています。`container.getContext()` はそのプロバイダーを返し、`container.withContext(fn)` はコンテナのコンテキストフレーム内で `fn` を実行します（`Container.getContext` / `Container.withContext`）。HTTP レイヤーの外部でコンテキストを配線する際に便利です。

## エンドツーエンド：コンテキスト駆動のプロバイダー選択 {#end-to-end-context-driven-provider-selection}

`test/nexus/context/context.spec.ts` の統合テストに沿った一連のループを以下に示します。リクエストスコープのコンテキストに値を設定し、その中でハンドラーを実行して `ResolutionContext` を構築し、戦略によって候補配列から適切なプロバイダーを選択させます。

```typescript
import {
  ContextManager,
  ContextKeys,
  Scope,
} from '@omnitron-dev/titan/nexus';

const manager = new ContextManager(); // default strategies pre-registered

// 1. Build the request context and fill it with the facts strategies read.
const requestContext = manager.createScopedContext();
requestContext.set(ContextKeys.User, { id: '1', name: 'Ada', roles: ['admin'] });
requestContext.set(ContextKeys.Tenant, { id: 'tenant1', name: 'Acme' });
requestContext.set(ContextKeys.Environment, 'production');
requestContext.set(ContextKeys.Features, ['newUI']);

// 2. The candidate providers for one logical token. Each carries the
//    discriminator its strategy looks at (environment / tenant / feature /
//    requiredRole). These are plain descriptors, not container registrations.
const providers = [
  { environment: 'development', value: 'dev-service' },
  { environment: 'production', value: 'prod-service' },
];

// 3. Run the handler inside the context, then select.
const chosen = await manager.runWithContext(requestContext, async () => {
  const resolutionContext = manager.createResolutionContext(
    /* container */ undefined,
    Scope.Request,
  );
  // resolutionContext.metadata now contains { user, tenant, environment,
  // features, ... } flattened from the current ContextProvider.

  return manager.selectProvider(SOME_TOKEN, providers, resolutionContext);
});

chosen.value; // 'prod-service' — EnvironmentStrategy matched 'production'
```

`ContextManager.selectProvider` の動作は次のとおりです。

- `selectProvider` は候補が 0 個または 1 個の場合に短絡終了（ショートサーキット）します。
- それ以外の場合は、戦略を**登録順**（デフォルトでは `environment`、`feature-flag`、`tenant`、`role-based` の順）に反復処理し、それぞれに対して `applies(token, ctx)` を呼び出します。
- `applies` が `true` を返した最初の戦略で `select(providers, ctx)` を実行し、truthy なプロバイダーが返されればそれが採用されます。この例では、`EnvironmentStrategy.applies` が `true`（メタデータに `environment` が含まれるため）となり、その `select` が `provider.environment === 'production'` に一致します。
- 適用可能な戦略がない場合（またはいずれも選択しなかった場合）は、`providers[0]` にフォールバックします。

`environment` が最初に登録されているため、両方とも一致し得る場合は `tenant` よりも優先されます。登録順がタイブレーカー（優先順位の決定基準）となります。

## コンテキスト対応プロバイダーの構築 {#building-a-context-aware-provider}

`createContextAwareProvider` は `ContextAwareProvider` インターフェース（`{ provide(context), canProvide?(context) }`）に対する恒等ヘルパーです（`nexus/context.ts` の `createContextAwareProvider`）。引数をそのまま返しますが、型付きの形状を提供することがその役割です。`provide` コールバックはアクティブな `ResolutionContext` を受け取り、値（またはその Promise）を返します。オプションの `canProvide` を使用すると、プロバイダーが特定のコンテキストへの対応をオプトアウトできます。

```typescript
import { createContextAwareProvider } from '@omnitron-dev/titan/nexus';

const storageProvider = createContextAwareProvider<IStorage>({
  provide(context) {
    const tenant = context.metadata?.['tenant'];
    return tenant?.tier === 'enterprise' ? new S3Storage() : new LocalStorage();
  },
  canProvide(context) {
    return context.metadata?.['tenant'] !== undefined;
  },
});

const storage = await storageProvider.provide(resolutionContext);
```

分岐処理はすべて `provide` の内部に記述します。必要な情報は `context.metadata` から読み取ります。このフィールドは `createResolutionContext` が現在の `ContextProvider` から `toObject()` 経由で生成するため、`ContextKeys.Tenant`（名前 `'tenant'`）として設定されたキーは `context.metadata['tenant']` から読み取ることができます。

これは `ResolutionStrategy` とは**異なる**仕組みです。コンテキスト対応プロバイダーはコンテキストから*1つの*値を計算するのに対し、戦略は事前に構築された*複数のプロバイダーの中から選択*します。インラインで計算するコストが低い場合はコンテキスト対応プロバイダーを使用し、複数の具象実装から選択したい場合は戦略（および `selectProvider`）を使用してください。

## スコープとの組み合わせ {#composition-with-scopes}

コンテキストプロバイダーは通常、`Request` スコープに配置します。コンテキストはリクエストごとに異なるため、解決もリクエストごとに行われるべきだからです。`Singleton` のコンテキストプロバイダーは最初に1度だけ解決されて結果をキャッシュしてしまうため、本来の目的を果たせなくなります。

| スコープ      | コンテキスト使用時の振る舞い                                              |
| ------------- | ------------------------------------------------------------------------- |
| `Singleton`   | 初回の解決時に戦略が1度だけ実行され、結果が永続的にキャッシュされます       |
| `Request`     | リクエストごとに戦略が1度実行され、そのリクエストの間キャッシュされます     |
| `Transient`   | 解決のたびに戦略が実行されます                                            |

ほとんどの場合、`Request` が適切な選択です。（これは、そのスコープで登録されたファクトリーに `selectProvider`/`provide` を組み込んでいることを前提としています。スコープはそのファクトリーが再実行される頻度を制御し、そのファクトリー内で戦略やコンテキスト対応の `provide` が呼び出されます。）

## `@InjectContext` デコレーター {#injectcontext-decorator}

`@InjectContext(key)` は、コンストラクター（またはメソッド）のパラメーターに対して、`ContextKey` で識別される単一のコンテキスト**値**を受け取るようマークする**パラメーター**デコレーターです。`ContextManager` 自体を注入するわけではありません。

```typescript
import { InjectContext, ContextKeys } from '@omnitron-dev/titan/nexus';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @InjectContext(ContextKeys.Tenant) private readonly tenant: { id: string; name: string },
  ) {}

  @Public()
  async whoAmI() {
    return this.tenant?.id;
  }
}
```

内部的には、このデコレーターはメタデータを記録するだけです。`Reflect.defineMetadata('context:inject', …)` を通じて、パラメーターインデックスをキーとする `context:inject` マップにそのキーを書き込みます（`InjectContext` デコレーター）。統合先ランタイムがそのメタデータを読み取り、マークされたパラメーターに対して `getCurrentContext().get(key)` を供給します。（素の `container.resolve()` 自体は `context:inject` を解釈せず、インスタンスを構築するサービス層によって消費されます。）

使用は控えめにしてください。ビジネスコード内にコンテキストを引き込むと、コンテキストインジェクションが本来引くべき境界が曖昧になります。理想的には、サービスには適切な*実装*が渡され、サービス自身がコンテキストを検査することはないようにします。

## カスタム戦略 {#custom-strategies}

`ResolutionStrategy`（`{ name, applies(token, ctx), select(providers, ctx) }`）を実装し、`contextManager.registerStrategy(...)` で登録します。

```typescript
import type { ResolutionStrategy } from '@omnitron-dev/titan/nexus';

const PaymentTierStrategy: ResolutionStrategy = {
  name: 'payment-tier',
  applies: (_token, ctx) => ctx.metadata?.['user']?.tier !== undefined,
  select: (providers, ctx) => {
    const tier = ctx.metadata?.['user']?.tier;     // 'free' | 'premium' | …
    return providers.find((p) => p.tier === tier) ?? providers[0];
  },
};
```

`select` は候補プロバイダーの**配列**と `ResolutionContext` を受け取り、選択したプロバイダーを返します。`applies` は、指定されたトークンとコンテキストに対してその戦略を実行するかどうかを判定します。

`registerStrategy` は戦略を `name` でキー管理するため、組み込み戦略と同じ名前で登録すると上書きされます。デフォルトの戦略と併用して追加する場合は新しい名前を使用し、組み込み戦略を削除する場合は `unregisterStrategy('environment')` を呼び出してください。新しく登録された戦略は末尾に追加されるため、4つのデフォルト戦略の*後*に評価されます。`applies` を満たし、かつプロバイダーを返した最初の戦略が採用されるため、順序が重要になります（戦略の登録と `selectProvider`）。

## アンチパターン {#anti-patterns}

- **静的な決定に対するコンテキスト利用。** 「どのストレージを使うか」が起動時に決まるのであれば、通常のプロバイダー（または登録時の `EnvironmentStrategy`）を使用してください。コンテキスト処理は実行時コストを増やします。
- **サービス内での手動によるコンテキスト読み取り。** コンテキストインジェクションの目的は、ビジネスロジックではなく戦略やコンテキスト対応プロバイダーに判断を委ねることです。
- **コンテキストの設定忘れ。** 一度も設定されていないコンテキストから `tenant` を読み取る戦略は一致対象がないため、`selectProvider` は `providers[0]` にフォールバックします。選択処理が行われる前に、（`runWithContext` 内で）コンテキストを設定するミドルウェアが実行されるようにしてください。
- **副作用のある戦略。** 戦略は解決処理中に照会されるため、コンテキストに対する純粋関数であるべきです。
