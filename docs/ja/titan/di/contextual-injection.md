---
sidebar_position: 6
id: "ja/titan/di/contextual-injection"
slug: "/ja/docs/titan/di/contextual-injection"
title: "コンテキストインジェクション"
description: "現在のユーザー、環境、フィーチャーフラグ、テナントなどの実行時コンテキストに基づいて、異なるプロバイダーを解決します。"
locale: "ja"
canonicalId: "titan/di/contextual-injection"
canonicalSha256: "686bf7490f8d97fa"
---

# コンテキストインジェクション {#contextual-injection}

コンテキストインジェクション（Contextual injection）を使用すると、単一のトークンを実行時コンテキスト（現在のユーザー、アクティブなテナント、環境、フィーチャーフラグなど）に応じて**異なるプロバイダー**に解決できます。同じ依存関係に対して、リクエストごとまたはスコープごとに異なる実装を選択できます。

このサブシステム全体は
[`packages/titan/src/nexus/context.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.45/packages/titan/src/nexus/context.ts)
にあり、次の4つの主要コンポーネントで構成されています。

- **`ContextProvider`** — コンテキスト値（`get`/`set`/`has`/…）を保持するキー/バリューバッグで、親チェーンによる継承をサポートします。
- **`ContextManager`** — アクティブな `ContextProvider`（`AsyncLocalStorage` を介して非同期フローごとに分離）と解決ストラテジーのレジストリを管理します。
- **`ResolutionStrategy`** — `{ name, applies(token, ctx), select(providers, ctx) }` の形式を持ち、プロバイダーの候補配列と `ResolutionContext` を受け取って1つを選択します。
- **`ContextAwareProvider`** — `{ provide(ctx), canProvide?(ctx) }` の形式を持ち、解決コンテキストから値を計算するプロバイダーです。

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

## 必要となる場面 {#when-you-need-it}

いずれも「この依存関係は誰が要求しているかに依存する」という課題に帰着する3つのシナリオがあります。

1. **マルチテナンシー。** テナント A とテナント B で異なるストレージバックエンドを使用する場合。
2. **フィーチャーフラグ。** 新規ユーザーには新しい決済プロセッサーを、既存ユーザーには従来のものを提供する場合。
3. **ロールごとの動作。** 管理者には監査対応のクエリを、一般ユーザーには通常のクエリを返す場合。

コンテキストインジェクションがない場合、すべての利用側で `if (tenant === 'X') { useA() } else { useB() }` のように記述する必要があります。コンテキストインジェクションは、この判断をコンテナ側へ移します。

## 解決処理におけるコンテキストの伝播 {#how-resolution-threads-context}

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

このフローに関して、最初に押さえておくべき2つの事実があります。

1. **コンテキスト値は `ContextManager` ではなく `ContextProvider` 上に保持されます。** `ContextManager.getCurrentContext()` はアクティブな `ContextProvider` を返し、`get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild` はすべて*その*オブジェクト（`nexus/context.ts` の `ContextProvider` インターフェース）のメソッドです。
2. **ストラテジーによる選択は明示的な呼び出しです。** 単なる `container.resolve(token)` でストラテジーが「自動的に」実行されることはありません。あるトークンに対して複数の候補プロバイダーを持つコードが `ContextManager.selectProvider(token, providers, resolutionContext)` を呼び出し、登録されているストラテジーを順に評価して1つのプロバイダーを返します（`ContextManager.selectProvider`）。このとき参照される `ResolutionContext.metadata` は `createResolutionContext` によって構築され、現在の `ContextProvider` を `toObject()` でプレーンなオブジェクトに展開したものです（`createResolutionContext`）。

4つの構成要素は次のとおりです。

- **`ContextProvider`** — フローごとのキー/バリューバッグ。
- **`ContextKey<T>`** — 1つのコンテキスト項目を表す型付きキー。
- **`ResolutionStrategy`** — `(candidate providers, context) → one provider` へのマッピングを行います。
- **`ContextAwareProvider`** — 解決コンテキストから値を計算するプロバイダー。

## 組み込みストラテジー {#built-in-strategies}

| ストラテジー                | 参照する内容                       |
| ----------------------- | ---------------------------------- |
| `TenantStrategy`        | コンテキストのテナント ID          |
| `RoleBasedStrategy`     | 現在のユーザーのロール             |
| `EnvironmentStrategy`   | `context.metadata['environment']`（`ContextKeys.Environment` で設定され、`process.env.NODE_ENV` を自動的には読み取りません） |
| `FeatureFlagStrategy`   | フラグクエリ                       |

これらは `ContextManager` と組み合わせて解決処理を制御します。

## コンテキストキーの定義 {#defining-a-context-key}

```typescript
import { createContextKey } from '@omnitron-dev/titan/nexus';

const TENANT_ID = createContextKey<string>('tenant.id');
const USER_ROLE = createContextKey<string>('user.role');
```

`ContextKeys` はフレームワークが使用する事前定義済みキーのレジストリです（正規のセットについてはソースを参照してください）。

## リクエストごとのコンテキスト設定 {#setting-context-per-request}

`ContextManager` はストラテジーレジストリとアクティブなコンテキストを所有します。キー/バリューのアクセサー（`get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild`）は `getCurrentContext()` が返す **`ContextProvider`** 上にあるため、リクエストミドルウェアはマネージャーを通じて値を設定します。

`ContextManager` はコンテナプロバイダーとして自動登録されないため、インスタンスを明示的に登録するか、`@omnitron-dev/titan/nexus` から `getContextManager()` を呼び出してください。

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

コンテキストを1つの非同期フローにバインドし、並行するリクエスト間で互いの値が見えないようにするには、リクエストハンドラーを `runWithContext` でラップします。アクティブな `ContextProvider` は `AsyncLocalStorage` フレームに保存されるため、コールバック内のすべての `getCurrentContext()` 呼び出し（`await` をまたぐ場合も含む）が同じプロバイダーを参照します（`ContextManager.runWithContext`）。

```typescript
const requestContext = contextManager.createScopedContext();
requestContext.set(ContextKeys.Tenant, { id: 'acme', name: 'Acme' });

await contextManager.runWithContext(requestContext, async () => {
  // Everything here resolves against the `acme` tenant context.
  await handleRequest();
});
```

> Nexus の `Container` は独自の `ContextManager` とルートの `ContextProvider` を保持しています。`container.getContext()` はそのプロバイダーを返し、`container.withContext(fn)` はコンテナのコンテキストフレーム内で `fn` を実行します（`Container.getContext` / `Container.withContext`）。HTTP レイヤーの外側でコンテキストを配線する場合に便利です。

## エンドツーエンド：コンテキスト駆動のプロバイダー選択 {#end-to-end-context-driven-provider-selection}

`test/nexus/context/context.spec.ts` の結合テストに沿った全体フローを示します。リクエストスコープのコンテキストに値を設定し、その中でハンドラーを実行し、`ResolutionContext` を構築して、ストラテジーに候補配列から適切なプロバイダーを選択させます。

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

`ContextManager.selectProvider` の動作の流れは次のとおりです。

- 候補が 0 個または 1 個の場合、`selectProvider` はショートサーキットします。
- それ以外の場合は、ストラテジーを**登録順**（デフォルトでは `environment`、`feature-flag`、`tenant`、`role-based` の順）に反復処理し、それぞれに対して `applies(token, ctx)` を呼び出します。
- `applies` が `true` を返した最初のストラテジーが `select(providers, ctx)` を実行し、truthy なプロバイダーが返されればそれが採用されます。ここでは `EnvironmentStrategy.applies` が true となり（メタデータに `environment` が含まれるため）、その `select` が `provider.environment === 'production'` に一致します。
- どのストラテジーも適用されない（または何も選択しない）場合は、`providers[0]` にフォールバックします。

`environment` が最初に登録されているため、両方とも一致し得る場合は `tenant` よりも優先されます。登録順がタイブレークの基準になります。

## コンテキスト対応プロバイダーの構築 {#building-a-context-aware-provider}

`createContextAwareProvider` は、`ContextAwareProvider` インターフェース（`{ provide(context), canProvide?(context) }`）に対する恒等ヘルパーです（`nexus/context.ts` の `createContextAwareProvider`）。引数をそのまま返すだけで、型付きの構造を与えることだけを目的としています。`provide` コールバックはアクティブな `ResolutionContext` を受け取り、値（またはその Promise）を返します。オプションの `canProvide` を使うと、プロバイダーが特定のコンテキストを辞退できます。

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

すべての分岐処理は `provide` 内に記述し、`createResolutionContext` が現在の `ContextProvider` から `toObject()` で生成した `context.metadata` から必要な値を読み取ります。したがって、`ContextKeys.Tenant`（名前 `'tenant'`）として設定されたキーは `context.metadata['tenant']` で読み取れます。

これは `ResolutionStrategy` とは**別の**仕組みです。コンテキスト対応プロバイダーはコンテキストから*1つの*値を計算するのに対し、ストラテジーはあらかじめ用意された*複数の*プロバイダーから1つを選択します。値をインラインで低コストに計算できる場合はコンテキスト対応プロバイダーを使用し、選択対象となる具体的な実装が複数ある場合はストラテジー（＋ `selectProvider`）を使用してください。

## スコープとの組み合わせ {#composition-with-scopes}

コンテキストプロバイダーは通常 `Request` スコープに配置します。コンテキストはリクエストごとに変化するため、解決結果もそれに合わせて変化すべきだからです。`Singleton` のコンテキストプロバイダーは初回のみ解決されて結果がキャッシュされるため、目的を果たせません。

| スコープ      | コンテキスト使用時の挙動                                                          |
| ------------- | --------------------------------------------------------------------------------- |
| `Singleton`   | 初回解決時に1度だけストラテジーが実行され、結果が永続的にキャッシュされます       |
| `Request`     | リクエストごとに1度ストラテジーが実行され、そのリクエストの間キャッシュされます   |
| `Transient`   | 解決のたびに毎回ストラテジーが実行されます                                        |

ほとんどの場合、`Request` が適切な選択です。（これは、`selectProvider`/`provide` をそのスコープで登録されたファクトリーに組み込んでいることを前提としています。スコープはそのファクトリーが再実行される頻度を制御し、ファクトリー内でストラテジーやコンテキスト対応の `provide` が呼び出されます。）

## `@InjectContext` デコレーター {#injectcontext-decorator}

`@InjectContext(key)` は、コンストラクター（またはメソッド）のパラメーターに付与し、`ContextKey` で識別される単一のコンテキスト**値**を受け取るようマークする**パラメーター**デコレーターです。`ContextManager` を注入するものではありません。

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

内部的には、このデコレーターはメタデータを記録するだけです。`Reflect.defineMetadata('context:inject', …)` を介して、パラメーターインデックスをキーとする `context:inject` マップにキーを書き込みます（`InjectContext` デコレーター）。現在、`container.resolve()` も組み込みの Titan サービスレイヤーも `'context:inject'` メタデータを自動的には読み取りません。独自のカスタムファクトリーやリゾルバーで消費するか、`getContextManager().getCurrentContext().get(key)` を直接呼び出してください。

この機能の使用は控えめにしてください。ビジネスコード内にコンテキストを引き込むと、コンテキストインジェクションが引くべき境界が曖昧になります。理想的には、サービスには適切な*実装*が渡され、サービス自身がコンテキストを検査することはないようにします。

## カスタムストラテジー {#custom-strategies}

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

`select` は候補プロバイダーの**配列**と `ResolutionContext` を受け取り、選択されたプロバイダーを返します。`applies` は、指定されたトークン/コンテキストに対してそのストラテジーを実行するかどうかを判定します。

`registerStrategy` はストラテジーを `name` でキー管理するため、組み込みと同じ名前でストラテジーを登録すると置き換えられます。デフォルトと併用して追加する場合は新しい名前を使用し、組み込みを削除する場合は `unregisterStrategy('environment')` を使用してください。新しく登録されたストラテジーは末尾に追加されるため、4つのデフォルトの*後*に評価されます。`applies` が真となり、かつプロバイダーを返す最初のストラテジーが採用されるため、順序が重要になります（ストラテジー登録および `selectProvider`）。

## アンチパターン {#anti-patterns}

- **静的な判断へのコンテキストインジェクションの使用。** 「どのストレージを使うか」が起動時に決まる場合は、通常のプロバイダー（または登録時の `EnvironmentStrategy`）を使用してください。コンテキストインジェクションは実行時コストを伴います。
- **サービス内部での手動によるコンテキスト読み取り。** コンテキストインジェクションの目的は、判断をビジネスロジックではなくストラテジーやコンテキスト対応プロバイダーに押し出すことです。
- **コンテキストの設定漏れ。** 未設定のコンテキストから `tenant` を読み取るストラテジーは一致対象がないため、`selectProvider` は `providers[0]` にフォールバックします。選択が行われる前に、コンテキストを設定するミドルウェアが（`runWithContext` 内で）実行されるようにしてください。
- **副作用を持つストラテジー。** ストラテジーは解決中に照会されるため、コンテキストに対する純粋関数である必要があります。
