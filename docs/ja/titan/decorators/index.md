---
sidebar_position: 1
id: "ja/titan/decorators/index"
slug: "/ja/docs/titan/decorators"
title: "デコレーター"
description: "Titan が提供するすべてのデコレーターについて、その機能、使い分け、インポート元を解説します。"
locale: "ja"
canonicalId: "titan/decorators/index"
canonicalSha256: "f3f8f07f288bd5f0"
---

# デコレーター {#decorators}

Titan のデコレーターは 2 つの場所から提供されています。

| インポートパス | 提供内容 |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan` | コアセット: `Service`、`Injectable`、`Inject`、`Optional`、`Singleton`、`Transient`、`Module`、`PostConstruct`、`PreDestroy` |
| `@omnitron-dev/titan/decorators` | フルセット: 上記すべてに加え、`Public`、`Auth`、`RateLimit`、`Cache`、`Scoped`、`Request`、`Global`、`Memoize`、`Retry`、`Deprecated`、`Validate`、`Contract`、`NoValidation`、`ValidateInput`、`ValidateOutput`、`contract`、`Timeout`、`Retryable`、`Log`、`Monitor` |

日常的なコードではメインエントリーからコアセットをインポートし、追加機能が必要な場合に `/decorators` サブパスを使用してください。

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

クラスを DI で解決可能としてマークします。コンテナがそのクラスを構築できるようになり、コンストラクターパラメーターは依存関係として解決されます。

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service` を付与すると `@Injectable()` も暗黙的に適用されます。サービスではないヘルパー（リポジトリ、マッパー、内部ユーティリティなど）には `@Injectable()` を使用してください。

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

// Defaults — derived from class name
@Service()
class UsersService {}
```

修飾識別子は `name@version` の形式になります。名前は `/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` に一致する必要があります — ラテン文字、数字、ドットのみが使用可能です（ドットは名前空間の区切り用）。`version` を指定する場合は有効な semver である必要があります。

`@Service` を付与すると `@Injectable()` も暗黙的に適用されます。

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

`Singleton` と `Transient` はメインエントリーからも再エクスポートされています。`Scoped` と `Request` は `/decorators` に含まれます。

→ [スコープ](../di/scopes.md)

### `@Global()` {#global}

モジュールをグローバルとしてマークします — エクスポートされた内容は明示的なインポートなしでアプリケーション内のすべてのモジュールから参照可能になります。

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

使用は控えめにしてください。フレームワークのインフラストラクチャ用途向けに予約されています。

## メソッドレベル — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

メソッド（またはプロパティ）を Netron 経由で公開します。オプションオブジェクトには `auth`、`rateLimit`、`cache`、`audit`、`prefetch`、`transports`、`readonly` の設定を含めることができます。`@Public` が付いていないメソッドはプロセス内からは参照可能ですが、RPC 呼び出しはできません。

```typescript
@Service('users@1.0.0')
class UsersService {
  // Plain exposure.
  @Public()
  async findById(id: string) { /* … */ }

  // Inline configuration of everything @Public knows about.
  @Public({
    auth:      { roles: ['admin'] },
    rateLimit: { limit: 100, window: 60_000 },
    cache:     { ttl: 30_000 },
    transports: ['ws', 'tcp'],
  })
  async heavyMethod(query: string) { /* … */ }

  private internalHelper() { /* not exposed */ }
}
```

`@Public` は**オプトイン**です。デフォルトは内部専用であり、プロセス内で問題なく見えるメソッドが明示的な判断なしに暗黙的に RPC 呼び出し可能になってしまわないように設計されています。

メンバーの `transports` リストはサービス自身のリストを絞り込むことはできますが、広げることはできません。省略された場合は制限なしとなり、`[]` を指定するとすべてのリモートトランスポートが拒否されます。同じルールはメソッドとプロパティ、HTTP トランスポートと永続トランスポートのすべてに適用されます。[トランスポート境界](../netron/transports.md#configuring-transports)を参照してください。`@Public({ transports: [...] })` と個別の `@Auth(...)` はどちらのデコレーター順でも組み合わせることができ、トランスポートオプションによって認可要件が消去されることはありません。

### `@Auth(config)` {#authconfig}

メソッドの認証と認可を設定します。関心の分離を明確にするため、`@Public()` と併用してください。`AuthConfig` の構造は次のとおりです。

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

ポリシーフレームワーク（`@omnitron-dev/titan/netron/auth` の `BuiltInPolicies` を参照）は、再利用可能な `requireRole`、`requireAnyRole`、`requireAllRoles`、`requirePermission` などのポリシーを提供しています。

→ [Netron 認証](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

レート制限を設定します。基本的な形式は次のとおりです。

```typescript
@Public()
@RateLimit({ limit: 100, window: 60_000 })   // 100 requests per minute
async searchDocuments(query: string) { /* … */ }
```

高度な（ティアベースの）形式は次のとおりです。

```typescript
@Public()
@RateLimit({
  defaultTier: { name: 'free',    limit: 10,  burst: 20  },
  tiers:       { premium:        { limit: 100, burst: 150 } },
  window:      60_000,
})
async searchDocuments(query: string) { /* … */ }
```

実際の `RateLimitConfig` は `@omnitron-dev/titan/netron/auth/rate-limiter.ts` で定義されています。

このデコレーターは制限値を「記録」します。つまり、Netron の認可レイヤーが読み取るメタデータを書き込みます。同じ名前で `@omnitron-dev/titan-ratelimit` からエクスポートされているもう 1 つのデコレーターは、メソッドを「ラップ」して制限自体を強制適用します。両者はインポートパスとオプション（こちらは `window`、あちらは `windowMs`）によって区別されるため、これらを混在させたスタックはコンパイル自体は通るものの、コードの見た目とは異なる動作をしてしまいます。

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

メソッドの結果をキャッシュします。構造は次のとおりです。

```typescript
@Public()
@Cache({
  ttl:          30_000,                          // ms
  keyGenerator: (args) => `user:${args[0]}`,     // optional; default uses args hash
  invalidateOn: ['user:updated'],                // events that bust this cache
  maxSize:      1_000,
})
async findById(id: string) { /* … */ }
```

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` と `@Contract(contract)` {#validateschema-options-and-contractcontract}

Zod スキーマに対して入力（および任意で出力）をバリデーションします。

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

`@Validate` は**メソッド**デコレーターです。単体のスキーマでもパラメーターデコレーターでもなく、Zod スキーマからなる `MethodContract` オプションオブジェクト（`{ input?, output?, errors?, stream?, options? }`）を受け取ります。

その他のバリデーションデコレーターには `ValidateInput`、`ValidateOutput`、`NoValidation`、`Contracts`（クラスレベル）、`contract`（ビルダー）があります。

→ [バリデーション](../validation/overview.md)

## メソッドレベル — ユーティリティ {#method-level--utilities}

### `@Memoize()` {#memoize}

引数を `JSON.stringify` した値をキーとして、インスタンスごとにメソッドの結果をメモ化します。インメモリのみであり、インスタンスの生存期間中保持されます。

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

失敗時に試行間の**固定**遅延でメソッドをリトライします。`attempts` のデフォルトは 3、`delay` のデフォルトは 1000 ms です。

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

指数バックオフや分類器ベースの判定を行う場合は、`@omnitron-dev/titan/utils` の `computeBackoff` ヘルパーを独自のリトライループと組み合わせて使用してください。[レジリエンス / リトライ](../resilience/retry.md)を参照してください。

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

メソッドを非推奨としてマークします。メタデータのみであり、フレームワークが警告をログ出力することはありません。

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`、`@Retryable(...)`、`@Log({...})`、`@Monitor({...})` {#timeout-ms--retryable-log-monitor}

`@omnitron-dev/titan/decorators/utility.ts` に含まれる追加のユーティリティインターセプターです。使用頻度は比較的低く、最新のシグネチャについてはソースコードを参照してください。

## パラメーターレベル {#parameter-level}

### `@Inject(token)` {#injecttoken}

このパラメーターの DI トークンを指定します。シンボルやマルチトークンの場合は必須です。クラストークンの場合は（コンストラクターのメタデータから自動検出されるため）任意です。

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

依存関係を任意にします。プロバイダーが登録されていない場合、パラメーターには `undefined` が渡されます。

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`、`@InjectMany(token)` {#injectalltoken-injectmanytoken}

マルチトークンに対して登録されているすべてのプロバイダーを注入します。

### `@Value(path, default?)`、`@InjectEnv(key, default?)`、`@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

設定ソースから値を注入します。`@Value` は設定ツリーから解決し、`@InjectEnv` は `process.env` を読み取り、`@InjectConfig` は `ConfigService` を通じて読み取ります（[設定](../configuration/overview.md)を参照）。

### `@Lazy(tokenFactory)` {#lazytokenfactory}

初回使用時に遅延解決されるトークンを注入します。循環依存を解消するために使用されます。

→ [循環依存](../di/circular-dependencies.md)

## ライフサイクルデコレーター {#lifecycle-decorators}

### `@PostConstruct()`、`@PreDestroy()` {#postconstruct-predestroy}

`onInit` / `onDestroy` ライフサイクルフェーズで実行されるメソッドをマークします。

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

`OnInit` / `OnDestroy` インターフェースを実装するのと同等です。[ライフサイクルデコレーター](./lifecycle.md)を参照してください。

## デコレーターの順序 {#decorator-order}

デコレーターを重ねて記述する場合、宣言順では**外側から内側へ**記述し、呼び出し時の実行順は**内側から外側へ**となります。

```typescript
@Public()                                              //  ← outer
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, runs first
async dangerousOp(input: Input) { /* … */ }
```

→ 重ね掛けの指針については[メソッドトレイト](./method-traits.md)を参照してください。

## アンチパターン {#anti-patterns}

- **プライベートメソッドに `@Public` を付ける。** プライベートメソッドは外部から呼び出されることを意図していません。これらを RPC 呼び出し可能にするとセキュリティリスクになります。
- **インライン設定とデコレーターを混在させる。** `@Public({ auth: …, rateLimit: …, cache: … })` は、`@Public() @Auth(…) @RateLimit(…) @Cache(…)` を重ねて記述するのと同等です。プロジェクトごとにどちらか 1 つのスタイルを選び、統一してください。
- **インスタンスをまたぐキャッシュに `@Memoize` を使う。** メモ化はインスタンス単位です。呼び出しやクライアントをまたいで共有キャッシュを行う場合は、`@Cache` を使用してください。
- **コンストラクターにデコレーターを付ける。** Titan ではコンストラクター上のデコレーターは何も行いません — フレームワークはコンストラクターレベルではなくクラスレベルのデコレーターを読み取ります。メタデータはクラスに移動してください。
