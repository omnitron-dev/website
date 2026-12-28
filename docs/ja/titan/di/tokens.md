---
sidebar_position: 4
id: "ja/titan/di/tokens"
slug: "/ja/docs/titan/di/tokens"
title: "トークン"
description: "クラス、シンボル、マルチ、遅延、非同期、オプショナル、設定、ストリーム — トークンの種類と使い方。"
locale: "ja"
canonicalId: "titan/di/tokens"
canonicalSha256: "bef9f4e5b56d1a44"
---

# トークン {#tokens}

トークンは、コンテナがプロバイダーを検索するために使用するキーです。Nexus には、さまざまなユースケースに対応した豊富なトークンコンストラクター群が用意されています。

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

ファントム型の `type?: T` はコンパイル時の型チェックのために値の型を保持します。実行時のトークン照合は参照等価性（識別子 = `id` シンボル）で行われます。

## トークンの種類 {#token-kinds}

### クラストークン — クラスそのもの {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

具象クラスがある場合、そのクラス**自体**がトークンになります。これがサービスクラスにおける標準的な形式です。

### シンボルトークン — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

名前はデバッグ用ラベルである**と同時に**レジストリキーでもあります。`createToken` はプロセスグローバルなレジストリに名前をキーとしてキャッシュするため、（メタデータなしで）`createToken('Logger')` を 2 回呼び出すと**同一の**トークンインスタンスが返されます。実行時のトークン照合は引き続き `symbol` の同一性で行われますが、レジストリによって指定された名前に対する同一性が共有されることが保証されます。

用途: インターフェース、設定バンドル、サードパーティの型。

### マルチトークン — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

すべてのプロバイダーを取得するには `resolveAll(token)`（または `@omnitron-dev/titan/decorators` の `@InjectAll(token)`）を使用します。`container.resolve(VALIDATORS)` は最初のプロバイダーのみを返します。用途: プラグイン登録、ミドルウェアチェーン、バリデーター。詳細は[マルチインジェクション](./multi-injection.md)を参照してください。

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

トークンに遅延フラグ（`isLazy: true`）を付与します。`container.resolveLazy(AUTH)` と組み合わせることで、初回使用時までインスタンス化を遅延させられます。循環インポートグラフの解消に便利です。詳細は[循環依存関係](./circular-dependencies.md)を参照してください。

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

設定バンドル専用の型付きトークンです。`@omnitron-dev/titan/module/config` モジュールが内部的にこれらを使用しています。

### ストリームトークン — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

ストリーミング値（非同期イテラブル）用のトークンです。プロバイダーが継続的にデータを生成する高度なパターンで使用されます。

### スコープ付きトークン — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

トークンにデフォルトのスコープを組み込みます。そのトークンに対して登録されたプロバイダーは、明示的に上書きされない限りそのスコープを継承します。

## クラス → トークン変換ヘルパー {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

クラスから再導出することなくトークンを受け渡したい場合（ログやエラーメッセージなど）に便利です。

## トークンのインジェクト {#injecting-tokens}

クラス内でクラス以外のトークンを受け取るには、`@Inject(TOKEN)` を使用します。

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

クラストークンには `@Inject` は不要です — Titan は TypeScript が出力するコンストラクターメタデータを利用するためです。一方、シンボルベースのトークンは TypeScript がメタデータを出力できないため、常に `@Inject` が必要です。

## トークンの一意性 {#token-uniqueness}

トークンは実行時に `symbol` の同一性で照合され、`createToken` は名前をキーとするプロセスグローバルなレジストリによってその同一性を裏付けています。（メタデータなしで）`createToken('Logger')` を 2 回呼び出すと**同一の**トークンインスタンスが返されます。メタデータを渡すとキャッシュはバイパスされ、キャッシュされない新しいトークンが生成されます。

ただし明確さを保つため、別々に作成されたトークンを名前ベースのレジストリで一致させることに頼るのではなく、共有モジュールで共有トークンを一度だけ宣言し、使用するすべての箇所でインポートするようにしてください。

## トークンの命名規則 {#token-naming-conventions}

| 命名規則            | 例                                         |
| ------------------- | ------------------------------------------ |
| `SCREAMING_SNAKE`   | `LOGGER`, `API_KEY`, `DB_POOL`             |
| わかりやすい名前    | `'Logger'`, `'DatabasePool'`               |
| `_TOKEN` 接尾辞     | `LOGGER_TOKEN`（エコシステムモジュール）   |
| `_OPTIONS` 接尾辞   | `LOGGER_OPTIONS`, `CACHE_OPTIONS`          |

エコシステムモジュール（`titan-cache`、`titan-redis` など）では、エクスポートするトークンに一貫して `_TOKEN` 接尾辞を使用しています。

## アンチパターン {#anti-patterns}

- **生の文字列やシンボルトークンの直接使用。** `ServiceIdentifier<T>` はコンパイル時・実行時ともに生の `string` や `symbol` トークンを受け入れますが、生の文字列はファントム値の型を持たず、タイプミスによるサイレントな衝突を招く恐れがあります。型付きの識別子として `createToken<T>(name)` の使用を推奨します。
- **実装ファイル内でのトークン宣言。** `LOGGER` をインジェクトするコンシューマーが、トークンを取得するためだけに実装ファイルをインポートしなければならない状態は避けるべきです。トークンは実装ファイルからもインポートされる別ファイル（または `*.tokens.ts` バレルファイル）に配置してください。
- **利用箇所でのトークンの再生成。** `createToken` はグローバルレジストリを通じて名前のみの呼び出しを調停しますが、呼び出し元ごとにトークンを再導出する方法は脆弱です（タイプミスやメタデータ引数の指定により同一性が失われます）。必ず同一のトークンインスタンスをインポートしてください。
