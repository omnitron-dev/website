---
sidebar_position: 4
id: "ja/titan/di/tokens"
slug: "/ja/docs/titan/di/tokens"
title: "トークン"
description: "クラス、シンボル、マルチ、遅延、非同期、オプショナル、設定、ストリーム — トークンファミリーについて説明します。"
locale: "ja"
canonicalId: "titan/di/tokens"
canonicalSha256: "b2d4b07cb53edce3"
---

# トークン {#tokens}

トークンは、コンテナがプロバイダーを検索するために使用するキーです。Nexus では、さまざまなユースケースに対応する豊富なトークンコンストラクタファミリーを提供しています。

```typescript
import {
  createToken,
  createMultiToken,
  createLazyToken,
  createOptionalToken,
  createAsyncToken,
  createConfigToken,
  createScopedToken,
  createStreamToken,
  isToken,
  isMultiToken,
  isOptionalToken,
  tokenFromClass,
  getTokenName,
} from '@omnitron-dev/titan/nexus';
```

## Token インターフェース {#token-interface}

すべてのトークンは次のインターフェースを実装します。

```typescript
interface Token<T = any> {
  readonly id:       symbol;
  readonly name:     string;
  readonly metadata: TokenMetadata;
  readonly type?:    T;
  toString(): string;
}
```

ファントム型の `type?: T` はコンパイル時の型チェック用に値の型を保持します。実行時には、トークンは参照等価性によって照合されます（識別子は `id` シンボルです）。

## トークンの種類 {#token-kinds}

### クラストークン — クラス自体 {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

具象クラスがある場合、そのクラス**そのもの**がトークンになります。これがサービスクラスにおける慣用的な形式です。

### シンボルトークン — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

この名前はデバッグ用ラベル**かつ**レジストリキーの両方の役割を果たします。`createToken` はプロセスグローバルなレジストリに名前でキャッシュするため、（メタデータなしの）2回の `createToken('Logger')` 呼び出しは**同じ**トークンインスタンスを返します。実行時には引き続き `symbol` の同一性によってトークンが照合されますが、レジストリによって指定された名前に対する同一性の共有が保証されます。

用途: インターフェース、設定バンドル、サードパーティの型。

### マルチトークン — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator,    multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator, multi: true });

container.resolve(VALIDATORS);  // IValidator[]
```

用途: プラグイン登録、ミドルウェアチェーン、バリデーター。[マルチインジェクション](./multi-injection.md)を参照してください。

### オプショナルトークン — `createOptionalToken<T>(name)` {#optional-token--createoptionaltokentname}

```typescript
const METRICS = createOptionalToken<IMetrics>('Metrics');

@Service({ name: 'users' })
class UsersService {
  constructor(@Inject(METRICS) private readonly metrics?: IMetrics) {}
  // metrics is undefined if no provider was registered.
}
```

実行時には `isOptionalToken(token)` でこれらを判別します。

### 遅延トークン — `createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

トークンに遅延フラグ（`isLazy: true`）を付与します。`container.resolveLazy(AUTH)` と組み合わせることで、初回使用時までインスタンスの構築を遅延できます。循環インポートグラフを解消するのに便利です。[循環依存](./circular-dependencies.md)を参照してください。

### 非同期トークン — `createAsyncToken<T>(name)` {#async-token--createasynctokentname}

```typescript
const REMOTE = createAsyncToken<RemoteService>('Remote');

container.register(REMOTE, {
  useFactory: async () => connectRemote(),
  async:      true,
});

const remote = await container.resolveAsync(REMOTE);
```

### 設定トークン — `createConfigToken<T>(name, { validate?, defaults? })` {#config-token--createconfigtokentname--validate-defaults-}

設定バンドル専用の型付きトークンです。`@omnitron-dev/titan/module/config` モジュールが内部でこれらを使用しています。

### ストリームトークン — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

ストリーミング値（非同期イテラブル）用のトークンです。プロバイダーが継続的にデータを生成する高度なパターンで使用されます。

### スコープ付きトークン — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

トークンにデフォルトのスコープを組み込みます。そのトークンに対して登録されたプロバイダーは、明示的にオーバーライドされない限りそのスコープを継承します。

## クラス → トークンヘルパー {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

クラスから再導出することなく、ログやエラーメッセージなどでトークンを受け渡す必要がある場合に便利です。

## トークンのインジェクト {#injecting-tokens}

クラス内でクラス以外のトークンを使用する場合は、`@Inject(TOKEN)` を使用します。

```typescript
import { Inject } from '@omnitron-dev/titan';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @Inject(LOGGER)     private readonly logger:     ILogger,
    @Inject(VALIDATORS) private readonly validators: IValidator[],
    @Inject(Database) private readonly db: Database,  // class token
  ) {}
}
```

クラストークンには `@Inject` は不要です。Titan は TypeScript が出力するコンストラクタメタデータを使用します。一方、シンボルベースのトークンは TypeScript がメタデータを出力できないため、常に `@Inject` が必要です。

## トークンの一意性 {#token-uniqueness}

トークンは実行時に `symbol` の同一性によって照合され、`createToken` は名前をキーとするプロセスグローバルなレジストリによってその同一性を支えています。（メタデータなしの）2回の `createToken('Logger')` 呼び出しは**同じ**トークンを返します。メタデータを渡すとキャッシュをバイパスし、キャッシュされない新しいトークンが返されます。

明確さを保つため、個別に作成されたトークンを名前ベースのレジストリで突き合わせることに頼るのではなく、共有モジュールで共有トークンを一度だけ宣言し、それを各所でインポートするようにしてください。

## トークンの命名規則 {#token-naming-conventions}

| 規則                | 例                                       |
| ------------------- | ---------------------------------------- |
| `SCREAMING_SNAKE`   | `LOGGER`, `API_KEY`, `DB_POOL`           |
| 説明的な名前        | `'Logger'`, `'DatabasePool'`             |
| 接尾辞 `_TOKEN`     | `LOGGER_TOKEN`（エコシステムモジュール） |
| 接尾辞 `_OPTIONS`   | `LOGGER_OPTIONS`, `CACHE_OPTIONS`        |

エコシステムモジュール（`titan-cache`、`titan-redis` など）では、エクスポートするトークンに一貫して `_TOKEN` 接尾辞を使用しています。

## アンチパターン {#anti-patterns}

- **文字列トークン。** DI フレームワークによっては `'logger'` をトークンとして受け入れますが、Nexus では受け入れません。型付きの識別子として `createToken` を使用してください。
- **実装ファイル内でのトークン宣言。** `LOGGER` をインジェクトするコンシューマーが、トークンを取得するためだけに実装をインポートしなければならない状況は避けるべきです。トークンは別ファイル（または `*.tokens.ts` バレルファイル）に配置し、実装側もそこからインポートするようにしてください。
- **利用側でのトークンの再作成。** `createToken` はグローバルレジストリを通じて名前のみの呼び出しを同一化しますが、呼び出し元の各所でトークンを再生成するやり方は脆弱です（タイポやメタデータ引数の指定によって同一性が失われます）。常に同じトークンインスタンスをインポートしてください。
