---
sidebar_position: 4
id: "ja/titan/di/tokens"
slug: "/ja/docs/titan/di/tokens"
title: "トークン"
description: "クラス、シンボル、マルチ、遅延、非同期、オプショナル、設定、ストリーム — トークンファミリーの詳細です。"
locale: "ja"
canonicalId: "titan/di/tokens"
canonicalSha256: "9765d2fbebc03952"
---

# トークン {#tokens}

トークンは、コンテナがプロバイダーを検索するために使用するキーです。Nexus には、さまざまなユースケースに対応した豊富なトークンコンストラクタが用意されています。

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

## トークンインターフェース {#token-interface}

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

ファントム型の `type?: T` はコンパイル時の型チェックのために値の型を保持します。実行時には、トークンは参照の等価性によって照合されます（識別子は `id` シンボルです）。

## トークンの種類 {#token-kinds}

### クラストークン — クラスそのもの {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

具象クラスがある場合、そのクラス**自体**がトークンになります。これはサービスクラスにおける標準的な形式です。

### シンボルトークン — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

名前はデバッグ用ラベル**かつ**レジストリキーの両方の役割を果たします。`createToken` はプロセスグローバルなレジストリに名前をキーとしてキャッシュするため、（メタデータなしで）`createToken('Logger')` を 2 回呼び出すと、**同一の**トークンインスタンスが返されます。実行時に `symbol` の同一性で照合される点は変わりませんが、レジストリによって指定した名前に対してその同一性が共有されることが保証されます。

用途: インターフェース、設定バンドル、サードパーティの型。

### マルチトークン — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

`resolveAll(token)`（または `@omnitron-dev/titan/decorators` の `@InjectAll(token)`）を使用します。`container.resolve(VALIDATORS)` は最初のプロバイダーのみを返します。用途: プラグイン登録、ミドルウェアチェーン、バリデーター。詳細は[マルチインジェクション](./multi-injection.md)を参照してください。

### オプショナルトークン — `createOptionalToken<T>(name)` {#optional-token--createoptionaltokentname}

```typescript
const METRICS = createOptionalToken<IMetrics>('Metrics');

@Service({ name: 'users' })
class UsersService {
  constructor(@Inject(METRICS) private readonly metrics?: IMetrics) {}
  // metrics is undefined if no provider was registered.
}
```

実行時には `isOptionalToken(token)` によってこれらを判別できます。

### 遅延トークン — `createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

トークンに遅延フラグ（`isLazy: true`）を付与します。`container.resolveLazy(AUTH)` と組み合わせることで、最初に使用されるまでインスタンス化を遅延できます。循環インポートグラフの解消に便利です。詳細は[循環依存](./circular-dependencies.md)を参照してください。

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

設定バンドル専用の型付きトークンです。設定トークン定義を読み取るコンシューマー向けに、オプションの `validate` および `defaults` メタデータを保持します。

### ストリームトークン — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

ストリーミング値（非同期イテラブル）用のトークンです。プロバイダーが継続的にデータを生成する高度なパターンで使用されます。

### スコープ付きトークン — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

ドキュメント化や検査のためにトークンに `scope` メタデータフィールドを付与します（`RegistrationService` は `token.scope` を自動的には強制しません。ライフサイクルスコープを強制するには、プロバイダー定義、`@Injectable({ scope })`、または登録オプションで `scope` を設定してください）。

## クラス → トークンヘルパー {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

クラスから再導出せずにトークンを引き回す必要がある場合（ログやエラーメッセージなど）に便利です。

## トークンのインジェクト {#injecting-tokens}

クラス内でクラス以外のトークンを使用する場合は、`@Inject(TOKEN)` を使用します。

```typescript
import { Inject } from '@omnitron-dev/titan';
import { InjectAll } from '@omnitron-dev/titan/decorators';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @Inject(LOGGER)        private readonly logger:     ILogger,
    @InjectAll(VALIDATORS) private readonly validators: IValidator[],
    @Inject(Database)      private readonly db:         Database,  // class token
  ) {}
}
```

クラストークンには `@Inject` は不要です。Titan は TypeScript が出力するコンストラクタのメタデータを使用します。一方、シンボルベースのトークンは TypeScript がメタデータを出力できないため、常に `@Inject` が必要です。

## トークンの一意性 {#token-uniqueness}

実行時にはトークンは `symbol` の同一性によって照合され、`createToken` はプロセスグローバルで名前をキーとしたレジストリによってその同一性を裏付けています。（メタデータなしで）`createToken('Logger')` を 2 回呼び出すと**同一の**トークンが返されます。メタデータを渡すとキャッシュはバイパスされ、キャッシュされない新しいトークンが生成されます。

ただし、コードの明確さのためにも、個別に作成されたトークンを名前ベースのレジストリで照合することに頼るのではなく、共有モジュールで共有トークンを一度だけ宣言し、それを各所でインポートして使用することを推奨します。

## トークンの命名規則 {#token-naming-conventions}

| 規則 | 例 |
| ------------------- | ---------------------------------- |
| `SCREAMING_SNAKE`   | `LOGGER`, `API_KEY`, `DB_POOL`     |
| 説明的な名前 | `'Logger'`, `'DatabasePool'`       |
| サフィックス `_TOKEN` | `LOGGER_TOKEN` (エコシステムモジュール) |
| サフィックス `_OPTIONS` | `LOGGER_OPTIONS`, `CACHE_OPTIONS`  |

エコシステムモジュール（`titan-cache`、`titan-redis` など）では、エクスポートするトークンに一貫して `_TOKEN` サフィックスを使用しています。

## アンチパターン {#anti-patterns}

- **素の文字列またはシンボルトークン:** `ServiceIdentifier<T>` はコンパイル時および実行時に生の `string` や `symbol` トークンを受け入れますが、素の文字列にはファントム値の型がなく、タイプミスによるサイレントな衝突を招く恐れがあります。型付きの識別子として `createToken<T>(name)` を使用してください。
- **実装ファイル内でのトークン宣言:** `LOGGER` をインジェクトするコンシューマーが、トークンを取得するためだけに実装ファイルをインポートしなければならない状態は避けるべきです。トークンは別ファイル（または `*.tokens.ts` バレルファイル）に配置し、実装側からもそれをインポートするようにしてください。
- **利用側でのトークンの再作成:** `createToken` はグローバルレジストリを通じて名前のみのトークンを照合しますが、各呼び出し箇所でトークンを再生成する手法は脆弱です（タイプミスやメタデータ引数の有無によって同一性が失われます）。常に同じトークンインスタンスをインポートしてください。
