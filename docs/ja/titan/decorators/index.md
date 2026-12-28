---
sidebar_position: 1
id: "ja/titan/decorators/index"
slug: "/ja/docs/titan/decorators"
title: "デコレーター"
description: "Titan が提供するすべてのデコレーター — 機能、使用タイミング、インポート元を解説します。"
locale: "ja"
canonicalId: "titan/decorators/index"
canonicalSha256: "238700796648601c"
---

# デコレーター {#decorators}

Titan のデコレーターは 2 つの場所から提供されています。

| インポートパス | 提供範囲 |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan` | コアセット: `Service`、`Injectable`、`Inject`、`Optional`、`Singleton`、`Transient`、`Module`、`PostConstruct`、`PreDestroy` |
| `@omnitron-dev/titan/decorators` | フルセット: 上記すべてに加えて、`Public`、`Auth`、`RateLimit`、`Cache`、`Scoped`、`Request`、`Global`、`Lazy`、`InjectAll`、`InjectMany`、`ConditionalInject`、`Memoize`、`Retry`、`Deprecated`、`Validate`、`Contract`、`NoValidation`、`ValidateInput`、`ValidateOutput`、`WithValidationOptions`、`contract`、`Timeout`、`TimeoutError`、`Retryable`、`Log`、`Monitor`、およびカスタムデコレーターヘルパー（`createDecorator`、`createMethodInterceptor`、`createPropertyInterceptor`、`createParameterizedDecorator`、`combineDecorators`、`getCustomMetadata`、`getAllCustomMetadata`、`hasDecorator`、`getDecoratorOptions`） |

日常的なコードでは、メインエントリーからコアセットをインポートしてください。追加機能が必要な場合に `/decorators` サブパスを使用します。

## クラスレベル {#class-level}

### `@Module(options)` {#moduleoptions}

クラスをモジュールとしてマークします。これがないと、そのクラスはモジュールレジストリから認識されません。

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ [モジュールの定義](../modules-system/defining-modules.md)

### `@Injectable(options?)` {#injectableoptions}

クラスを DI 解決可能としてマークします。コンテナはそのクラスをインスタンス化でき、コンストラクターパラメーターは依存関係として解決されます。

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` には `@Injectable()` が含まれます。サービス以外のヘルパー（リポジトリ、マッパー、内部ユーティリティ）には `@Injectable()` を使用してください。

→ [プロバイダー](../di/providers.md)

### `@Service(options?)` {#serviceoptions}

クラスを Netron RPC サービスとしてマークします。

```typescript
// String form — name + optional version
@Service('users@1.0.0')
class UsersService {}

// Object form
@Service({ name: 'users', version: '1.0.0' })
class UsersService {}

// Just a name (version becomes empty / unversioned)
@Service('users')
class UsersService {}

// Shared ServiceDescriptor form (from @omnitron-dev/netron-protocol)
@Service(UsersDescriptor)
class UsersService {}

// Defaults — derived from class name
@Service()
class UsersService {}
```

修飾識別子は `name@version` の形式になります。名前は `/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` に一致する必要があります — ラテン文字、数字、ドット（名前空間用のドット）のみ使用できます。バージョンを指定する場合は、有効な semver である必要があります。

`@Service` には `@Injectable()` が含まれます。

→ [Netron サービス](../netron/services.md)

### スコープのショートハンド {#scope-shorthands}

```typescript
import { Singleton, Transient, Scoped, Request } from '@omnitron-dev/titan/decorators';

@Singleton()
class CacheService {}

@Transient()
class RequestBuilder {}

@Request()
class RequestContext {}
```

`Singleton` と `Transient` はメインエントリーからも再エクスポートされています。`Scoped` と `Request` は `/decorators` にあります。

→ [スコープ](../di/scopes.md)

### `@Global()` {#global}

モジュールをグローバルとしてマークします。そのエクスポートは、明示的なインポートなしでアプリケーション内のすべてのモジュールから参照できるようになります。

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

使用は控えめにしてください。フレームワークのインフラストラクチャ向けに予約されています。

## メソッドレベル — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

メソッド（またはプロパティ）を Netron 経由で公開します。オプションオブジェクトには `auth`、`transports`、`readonly`、`holds`、およびメタデータ専用スロット（`rateLimit`、`cache`、`audit`、`prefetch`）を指定できます。`@Public` のないメソッドはプロセス内からは参照可能ですが、RPC 呼び出しはできません。

> **実行時に強制されるフィールドとメタデータ専用フィールド:** 実行時に Netron が強制するのは `auth`、`transports`、`readonly`、`holds`（`holds: true` はロングポーリングの待機時間を HTTP レイテンシウィンドウから除外します）です。`rateLimit`、`cache`、`audit`、`prefetch` フィールドは Reflect メタデータを記録するのみで、Titan/Netron はこれらのフィールドからレート制限、レスポンスキャッシュ、監査、プリフェッチを自動的には**強制しません**。実行時の強制が必要な場合は、`TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit`、`@omnitron-dev/titan-cache`、または Netron ミドルウェアを使用してください。

```typescript
@Service('users@1.0.0')
class UsersService {
  // Plain exposure.
  @Public()
  async findById(id: string) { /* … */ }

  // Enforced RPC options:
  @Public({
    auth:       { roles: ['admin'] },
    transports: ['ws', 'tcp'],
    holds:      false,
  })
  async heavyMethod(query: string) { /* … */ }

  private internalHelper() { /* not exposed */ }
}
```

`@Public` は**オプトイン**です。デフォルトは内部専用であり、プロセス内で問題なく見えるメソッドが明示的な判断なしに暗黙的に RPC 呼び出し可能になってはなりません。

メンバーの `transports` リストはサービス自身のリストを絞り込むものであり、広げることはできません。省略した場合は制限なしとなり、`[]` を指定するとすべてのリモートトランスポートが拒否されます。同じルールがメソッドとプロパティ、HTTP トランスポートと永続トランスポートに適用されます。[トランスポートの境界](../netron/transports.md#configuring-transports)を参照してください。
`@Public({ transports: [...] })` と個別の `@Auth(...)` はどちらのデコレーター順でも組み合わせることができ、トランスポートオプションが認可要件を上書きして消去することはありません。

### `@Auth(config)` {#authconfig}

メソッドの認証と認可を設定します。関心をより明確に分離するために、`@Public()` と併用してください。`AuthConfig` の構造は次のとおりです。

```typescript
@Public()
@Auth({
  roles:       ['admin'],          // ANY role grants access
  permissions: ['users:read'],     // ALL permissions required
  scopes:      ['user.read'],      // ALL OAuth2 scopes required
  policies:    ['policy.name'],    // or { all: [...] } / { any: [...] } / expression
  allowAnonymous: false,
  inherit:        true,
  override:       false,
})
async findById(id: string) { /* … */ }
```

ポリシーフレームワーク（`@omnitron-dev/titan/netron/auth` の `BuiltInPolicies` を参照）は、再利用可能な `requireRole`、`requireAnyRole`、`requireAllRoles`、`requirePermission` などのポリシーを提供します。

→ [Netron 認証](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

`@omnitron-dev/titan/netron/auth` の `RateLimitConfig` を使用して、メソッドに Reflect レート制限メタデータ（`method:rateLimit`）を記録します。

```typescript
@Public()
@RateLimit({
  defaultTier: { name: 'free', limit: 10, burst: 20 },
  tiers: {
    premium: { name: 'premium', limit: 100, burst: 150 },
  },
  window: 60_000,
})
async searchDocuments(query: string) { /* … */ }
```

`RateLimitConfig` にはトップレベルの `limit` プロパティはありません — 制限は `defaultTier` と `tiers` を通じて設定します（各 `RateLimitTier` には `name: string` が必要です）。

> **メタデータのみ:** `@omnitron-dev/titan/decorators` の `@RateLimit` は Reflect メタデータを付与するだけで、Netron はディスパッチ時にこれを自動的に**強制しません**。実行時にレート制限を強制するには、トランスポート上で `TransportRequestLimiter` を使用するか、Netron HTTP レート制限ミドルウェア、または `@omnitron-dev/titan-ratelimit` からエクスポートされるラッパー版 `@RateLimit` デコレーター（`window` の代わりに `windowMs` を受け取ります）を使用してください。

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

メソッドに Reflect キャッシュメタデータ（`method:cache`）を記録します。

```typescript
@Public()
@Cache({
  ttl:          30_000,                          // ms
  keyGenerator: (args) => `user:${args[0]}`,     // optional
  invalidateOn: ['user:updated'],                // optional
  maxSize:      1_000,
})
async findById(id: string) { /* … */ }
```

> **メタデータのみ:** `@omnitron-dev/titan/decorators` の `@Cache` はメソッド呼び出し自体をラップしたりキャッシュしたり**しません** — カスタムインターセプターやツーリング向けのメタデータを保存するだけです。実際のキャッシュを行うには、`@omnitron-dev/titan-cache` から `CacheService` を注入するか、インスタンス単位のインメモリメモ化に `@Memoize()` を使用してください。

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` と `@Contract(contract)` {#validateschema-options-and-contractcontract}

Zod スキーマに対して入力（およびオプションで出力）を検証します。

```typescript
import { z } from '@omnitron-dev/titan/validation';
import { Validate, ValidateInput } from '@omnitron-dev/titan/decorators';

@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  // input is parsed and trusted here.
}

// Input-only shorthand — equivalent to @Validate({ input: schema })
@Public()
@ValidateInput(CreateUserSchema)
async createAlt(input: z.infer<typeof CreateUserSchema>) { /* … */ }

@Public()
@Validate({ input: FindByIdInput, output: UserSchema })
async findById(input: { id: string }) { /* input and output validated */ }
```

`@Validate` は**メソッド**デコレーターです。単体のスキーマやパラメーターデコレーターではなく、Zod スキーマで構成される `MethodContract` オプションオブジェクト（`{ input?, output?, errors?, stream?, options? }`）を受け取ります。

`@omnitron-dev/titan/decorators` からのその他のバリデーション関連エクスポート: `ValidateInput`、`ValidateOutput`、`NoValidation`、`WithValidationOptions`、`Contract`（クラスレベルデコレーター）、`contract`（ビルダー）、および `Contracts`（`Contracts.crud(...)` などのコントラクトテンプレートの名前空間）。

→ [バリデーション](../validation/overview.md)

## メソッドレベル — ユーティリティ {#method-level--utilities}

### `@Memoize()` {#memoize}

引数の `JSON.stringify` をキーとした、メソッド結果のインスタンス単位のメモ化を行います。インメモリのみで、インスタンスの生存期間中有効です。

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

失敗時に試行間で**固定**の遅延を挟んでメソッドをリトライします。`attempts` のデフォルトは 3、`delay` のデフォルトは 1000 ms です。

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

指数バックオフや述語フィルタリングをデコレーターとして直接使用する場合は、`@omnitron-dev/titan/decorators` の `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })` を使用するか、`@omnitron-dev/titan/utils` の `computeBackoff` と独自のリトライループを組み合わせてください。[レジリエンス / リトライ](../resilience/retry.md)を参照してください。

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

メソッドを非推奨としてマークし、**呼び出しごとに警告をログ出力**します（インスタンスの `logger` / `_logger` / `log` 経由、またはフォールバックのコンソール警告として出力されます）。

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`、`@Retryable(...)`、`@Log({...})`、`@Monitor({...})` {#timeout-ms--retryable-log-monitor}

`@omnitron-dev/titan/decorators` からエクスポートされる追加のユーティリティメソッドインターセプター（および `TimeoutError`）です。メタデータ専用の RPC デコレーターとは異なり、これらは実行時に `descriptor.value` をラップします。

## パラメーターレベル {#parameter-level}

### `@Inject(token)` {#injecttoken}

このパラメーターの DI トークンを指定します。シンボル・トークンやマルチトークンの場合は必須で、クラストークンの場合は省略可能です（コンストラクターメタデータから自動検出されます）。

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

依存関係をオプショナルにします。プロバイダーが登録されていない場合、パラメーターには `undefined` が渡されます。

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`、`@InjectMany(token)` {#injectalltoken-injectmanytoken}

マルチトークンに対して登録されているすべてのプロバイダーを注入します。

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

`condition(context)` が成り立つ場合に `token` を注入し、そうでなければ `fallback` にフォールバックします。

### `@Value(path, default?)`、`@InjectEnv(key, default?)`、`@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

設定ソースから値を注入します。`@Value` は設定ツリー経由で解決し、`@InjectEnv` は `process.env` を読み取り、`@InjectConfig` は `ConfigService` 経由で読み取ります（[設定](../configuration/overview.md)を参照）。

## プロパティレベル {#property-level}

### `@Lazy(tokenFactory)` {#lazytokenfactory}

クラスプロパティに遅延ゲッターを定義し、初回アクセス時に依存関係を解決する**プロパティデコレーター**です（コンストラクターパラメーターデコレーターではありません）。循環依存を解消するために使用します。

→ [循環依存](../di/circular-dependencies.md)

## ライフサイクルデコレーター {#lifecycle-decorators}

### `@PostConstruct()`、`@PreDestroy()` {#postconstruct-predestroy}

`onInit` / `onDestroy` ライフサイクルフェーズ中に実行されるメソッドをマークします。

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

`OnInit` / `OnDestroy` インターフェースを実装するのと同等です。[ライフサイクルデコレーター](./lifecycle.md)を参照してください。

## デコレーターの適用順序 {#decorator-order}

**メタデータデコレーター**と**ラッパーインターセプター**を区別してください。

- `@Public`、`@Auth`、`@RateLimit`、`@Cache`、`@Validate` は `Reflect.defineMetadata(...)` を呼び出すだけです。どの順序で重ねてもまったく同じメタデータが生成され、呼び出し時の実行順序は宣言順序ではなく Netron のリクエストパイプラインによって決まります。
- `createMethodInterceptor` で構築されたラッパーインターセプター（`@Memoize`、`@Retry`、`@Retryable`、`@Timeout`、`@Log`、`@Monitor`、`@Deprecated`）は `descriptor.value` をラップするため、最も外側のラッパーが入口で最初に実行され、戻り時に最後に実行されます。

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })
async dangerousOp(input: Input) { /* … */ }
```

→ 重ね方のガイドラインについては[メソッドトレイト](./method-traits.md)を参照してください。

## アンチパターン {#anti-patterns}

- **プライベートメソッドに `@Public` を付与する。** プライベートメソッドは外部から呼び出されることを意図していません。これらを RPC 呼び出し可能にすることはセキュリティリスクになります。
- **`@omnitron-dev/titan/decorators` の `@RateLimit` や `@Cache` が実行時の制限やキャッシュを強制すると期待する。** これらは Reflect メタデータを書き込むだけです。実行時の強制には `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` や `@omnitron-dev/titan-cache` を使用してください。
- **インスタンスをまたぐキャッシュに `@Memoize` を使用する。** メモ化はインスタンス単位です。呼び出しやインスタンス間で共有するキャッシュには、`@omnitron-dev/titan-cache` から `CacheService` を注入してください。
- **コンストラクターにデコレーターを付与する。** Titan ではコンストラクター上のデコレーターは何も行いません — フレームワークが読み取るのはクラスレベルのデコレーターであり、コンストラクターレベルではありません。メタデータはクラスに移動してください。
