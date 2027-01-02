---
sidebar_position: 1
id: "ja/titan/decorators/index"
slug: "/ja/docs/titan/decorators"
title: "デコレーター"
description: "Titan が提供するすべてのデコレーターについて、その機能、使いどころ、インポート元を解説します。"
locale: "ja"
canonicalId: "titan/decorators/index"
canonicalSha256: "ad0474b2e1930c84"
---

# デコレーター {#decorators}

Titan のデコレーターは 2 つのインポートパスから提供されています。

| インポートパス                         | 提供範囲                                                    |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | コアセット: `Service`、`Injectable`、`Inject`、`Optional`、`Singleton`、`Transient`、`Module`、`PostConstruct`、`PreDestroy` |
| `@omnitron-dev/titan/decorators`       | フルセット: 上記のすべてに加え、`Public`、`Auth`、`RateLimit`、`Cache`、`Scoped`、`Request`、`Global`、`Lazy`、`InjectAll`、`InjectMany`、`ConditionalInject`、`Value`、`InjectEnv`、`InjectConfig`、`Memoize`、`Retry`、`Deprecated`、`Validate`、`Contract`、`NoValidation`、`ValidateInput`、`ValidateOutput`、`WithValidationOptions`、`contract`、`Contracts`、`contractBuilder`、`Timeout`、`TimeoutError`、`Retryable`、`Log`、`Monitor`、およびカスタムデコレーターヘルパー（`createDecorator`、`createMethodInterceptor`、`createPropertyInterceptor`、`createParameterizedDecorator`、`combineDecorators`、`getCustomMetadata`、`getAllCustomMetadata`、`hasDecorator`、`getDecoratorOptions` — なお `v0.4.49` では `CustomDecoratorConfig.hooks.onResolve` はランタイムに実装されていません） |

日常的なコードではメインエントリーからコアセットをインポートしてください。追加の機能が必要な場合に `/decorators` サブパスを使用します。

## クラスレベル {#class-level}

### `@Module(options)` {#moduleoptions}

クラスをモジュールとしてマークします。このデコレーターがない場合、クラスはモジュールレジストリから認識されません。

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

クラスを DI で解決可能としてマークします。コンテナがインスタンスを構築でき、コンストラクターパラメーターは依存関係として解決されます。

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` には `@Injectable()` が暗黙的に含まれます。サービス以外のヘルパー（リポジトリ、マッパー、内部ユーティリティなど）には `@Injectable()` を使用してください。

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

修飾された識別子は `name@version` です。名前は `/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` に一致する必要があります — ラテン文字、数字、ドットのみ（ドットは名前空間用）使用できます。バージョンを指定する場合は、有効な semver である必要があります。

`@Service` には `@Injectable()` が暗黙的に含まれます。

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

モジュールをグローバルとしてマークします — 明示的なインポートなしで、そのエクスポートがアプリケーション内のすべてのモジュールから参照可能になります。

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

> **実行時に強制されるフィールドとメタデータ専用フィールド:** ランタイムにおいて、Netron は `auth`、`transports`、`readonly`、および `holds`（`holds: true` はロングポーリングの待機時間を HTTP レイテンシウィンドウから除外します）を強制します。`rateLimit`、`cache`、`audit`、`prefetch` フィールドは Reflect メタデータを記録するのみであり、Titan/Netron はこれらのフィールドからレート制限、レスポンスキャッシュ、監査、プリフェッチを**自動的には強制しません**。ランタイムでの強制が必要な場合は、`TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit`、`@omnitron-dev/titan-cache`、または Netron ミドルウェアを使用してください。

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

`@Public` は**オプトイン**です。デフォルトは内部向けであり、プロセス内で問題なく見えるメソッドが明示的な判断なしに暗黙的に RPC 呼び出し可能になってしまわないようにしています。

メンバーの `transports` リストはサービス自身のリストを絞り込むものであり、広げることはできません。省略された場合は無制限を意味し、`[]` はすべてのリモートトランスポートを拒否します。この同じルールはメソッドとプロパティ、および HTTP と永続トランスポートの両方に適用されます。[トランスポート境界](../netron/transports.md#configuring-transports)を参照してください。`@Public({ transports: [...] })` と別の `@Auth(...)` はどちらのデコレーター順序でも合成でき、トランスポートオプションが認可要件を打ち消すことはありません。

### `@Auth(config)` {#authconfig}

メソッドの認証と認可を設定します。関心をより明確に分離するために `@Public()` と併用してください。`AuthConfig` の構造は次のとおりです:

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

`@omnitron-dev/titan/netron/auth` の `RateLimitConfig` を使用して、メソッドに Reflect のレート制限メタデータ（`method:rateLimit`）を記録します:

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

`RateLimitConfig` にはトップレベルの `limit` プロパティはありません — 制限は `defaultTier` と `tiers` を通じて設定します（各 `RateLimitTier` には `name: string` が必須です）。

> **メタデータのみ:** `@omnitron-dev/titan/decorators` の `@RateLimit` は Reflect メタデータを付与するだけであり、Netron はディスパッチ時にこれを**自動的に強制しません**。ランタイムでレート制限を強制するには、トランスポート上で `TransportRequestLimiter` を使用するか、Netron HTTP レート制限ミドルウェア、または `@omnitron-dev/titan-ratelimit` からエクスポートされるラップ型の `@RateLimit` デコレーター（`window` の代わりに `windowMs` を受け取ります）を使用してください。

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

メソッドに Reflect のキャッシュメタデータ（`method:cache`）を記録します:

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

> **メタデータのみ:** `@omnitron-dev/titan/decorators` の `@Cache` はメソッド呼び出し自体をラップまたはキャッシュ**しません** — カスタムインターセプターやツール向けのメタデータを保存するだけです。実際にキャッシュを行うには、`@omnitron-dev/titan-cache` から `CacheService` をインジェクトするか、インスタンス単位のインメモリメモ化に `@Memoize()` を使用してください。

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` と `@Contract(contract)` {#validateschema-options-and-contractcontract}

サービスクラス（`@Contract`）または個々のメソッド（`@Validate`、`@ValidateInput`、`@ValidateOutput`）に Zod スキーマを付与します:

```typescript
import { contract, z } from '@omnitron-dev/titan/validation';
import { Contract, Public, Service, Validate, ValidateInput } from '@omnitron-dev/titan/decorators';

const UsersContract = contract(
  {
    create:   { input: CreateUserSchema },
    findById: { input: FindByIdInput, output: UserSchema },
  },
  { name: 'users', version: '1.0.0' },
);

// Place @Contract ABOVE @Service (or pass @Service({ name, version, contract })).
// Netron RPC dispatch automatically validates `contract.input` (failing with 400 INVALID_ARGUMENT).
@Contract(UsersContract)
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) {
    // input has been validated against UsersContract.methods.create.input.
  }

  // @Validate / @ValidateInput / @ValidateOutput record method metadata;
  // enforce them (and `output` / `stream` schemas, throwing 422 ValidationError)
  // via `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` / `wrapService` / `wrapMethod`).
  @ValidateInput(CreateUserSchema)
  async createLocal(input: z.infer<typeof CreateUserSchema>) { /* … */ }

  @Validate({ input: FindByIdInput, output: UserSchema })
  async findByIdLocal(input: { id: string }) { /* … */ }
}
```

> **自動 RPC ディスパッチと `ValidationMiddleware` の違い:** `v0.4.49` では、Netron RPC ディスパッチが自動的に強制するのはクラスレベルの `@Contract(...)` の `input` スキーマ**のみ**です（違反時は `TitanError` `400 INVALID_ARGUMENT` をスローします）。WebSocket / TCP / Unix トランスポートがコントラクトメタデータを受け取れるよう、`@Contract` は `@Service` の**上**に配置するか、`@Service({ name, version, contract })` 内に `contract` を渡してください。メソッドデコレーター（`@Validate`、`@ValidateInput`、`@ValidateOutput`、`@NoValidation`、`@WithValidationOptions`）および `output` / `stream` のチェックは、`@omnitron-dev/titan/validation` の `new ValidationMiddleware(new ValidationEngine())`（`applyToInstance` / `wrapService` / `wrapMethod`）でラップされた場合にのみ実行されます。

`@Validate` は、裸のスキーマでもパラメーターデコレーターでもなく、`MethodContract` オブジェクト（`{ input?, output?, errors?, stream?, options? }`）を受け取る**メソッド**デコレーターです。`@omnitron-dev/titan/decorators` からのその他のバリデーション関連エクスポートには、`ValidateInput`、`ValidateOutput`、`NoValidation`、`WithValidationOptions`、`Contract`、`contract`、`contractBuilder`、および `Contracts`（`Contracts.crud(...)` などのテンプレートの名前空間）があります。

→ [バリデーション](../validation/overview.md)

## メソッドレベル — ユーティリティ {#method-level--utilities}

### `@Memoize()` {#memoize}

引数の `JSON.stringify` をキーとして、メソッドの結果をインスタンス単位でメモ化します。インメモリのみであり、インスタンスの生存期間中有効です。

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

デコレーターとして直接エクスポネンシャルバックオフや述語フィルタリングを使用する場合は、`@omnitron-dev/titan/decorators` の `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })` を使用するか、`@omnitron-dev/titan/utils` の `computeBackoff` を独自のリトライループと組み合わせてください。[レジリエンス / リトライ](../resilience/retry.md)を参照してください。

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

メソッドを非推奨としてマークし、**呼び出しごとに警告をログ出力します**（インスタンスの `logger` / `_logger` / `log`、またはフォールバックのコンソール警告を使用）。

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`、`@Retryable(...)`、`@Log({...})`、`@Monitor({...})` {#timeout-ms--retryable-log-monitor}

`@omnitron-dev/titan/decorators` からエクスポートされる追加のユーティリティメソッドインターセプター（および `TimeoutError`）です。メタデータ専用の RPC デコレーターとは異なり、これらはランタイムに `descriptor.value` をラップします。

## パラメーターレベル {#parameter-level}

### `@Inject(token)` {#injecttoken}

このパラメーターの DI トークンを指定します。シンボルトークンとマルチトークンでは必須です。クラストークンの場合は省略可能です（コンストラクターのメタデータから自動検出されます）。

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

依存関係をオプショナルにします。プロバイダーが登録されていない場合、パラメーターは `undefined` を受け取ります。

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`、`@InjectMany(token)` {#injectalltoken-injectmanytoken}

マルチトークンに対して登録されているすべてのプロバイダーをインジェクトします。

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

引数なしの述語 `condition(): boolean` が `true` を返した場合に条件付きで `token` をインジェクトし、それ以外の場合は `fallback` にフォールバックします。

### `@Value(path, default?)`、`@InjectEnv(key, default?)`、`@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

設定ソースから値をインジェクトします。`@Value` は設定ツリーから解決し、`@InjectEnv` は `process.env` を読み取り、`@InjectConfig` は `ConfigService` を通じて読み取ります（[設定](../configuration/overview.md)を参照）。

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

## デコレーターの順序 {#decorator-order}

**メタデータデコレーター**と**ラッピングインターセプター**を区別してください:

- `@Public`、`@Auth`、`@RateLimit`、`@Cache`、`@Validate` は `Reflect.defineMetadata(...)` を呼び出すだけです。メソッドのメタデータデコレーターをどのような順序で重ねてもまったく同じメタデータが生成されます。呼び出し時の実行順序は宣言順序ではなく Netron のリクエストパイプラインによって決まります。（クラスレベルのバリデーションでは、クラスデコレーターが下から上に評価され、`@Contract` が既存の `'netron:service'` メタデータにマージされるため、`@Contract(...)` を `@Service(...)` の**上**に配置するか、`@Service({ name, version, contract })` 内に `contract` を渡してください。）
- `createMethodInterceptor` で構築されたラッピングインターセプター（`@Memoize`、`@Retry`、`@Retryable`、`@Timeout`、`@Log`、`@Monitor`、`@Deprecated`）は `descriptor.value` をラップするため、最も外側のラッパーがエントリ時に最初に実行され、リターン時に最後に実行されます。

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })
async dangerousOp(input: Input) { /* … */ }
```

→ 重ね方のガイダンスについては[メソッドトレイト](./method-traits.md)を参照してください。

## アンチパターン {#anti-patterns}

- **プライベートメソッドを `@Public` でデコレートする。** プライベートメソッドは外部から呼び出されることを意図していません。これらを RPC 呼び出し可能にすることはセキュリティ上のリスクになります。
- **`@omnitron-dev/titan/decorators` の `@RateLimit` や `@Cache` がランタイムの制限やキャッシュを強制すると期待する。** これらは Reflect メタデータを書き込むだけです。ランタイムでの強制には `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` および `@omnitron-dev/titan-cache` を使用してください。
- **インスタンスをまたいだキャッシュに `@Memoize` を使用する。** メモ化はインスタンス単位です。呼び出し間およびインスタンス間で共有キャッシュを行うには、`@omnitron-dev/titan-cache` から `CacheService` をインジェクトしてください。
- **コンストラクターをデコレートする。** Titan ではコンストラクター上のデコレーターは何も行いません — フレームワークが読み取るのはクラスレベルのデコレーターであり、コンストラクターレベルではありません。メタデータはクラスに移動してください。
