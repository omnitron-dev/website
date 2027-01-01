---
sidebar_position: 1
id: "ja/titan/application/index"
slug: "/ja/docs/titan/application"
title: "アプリケーション"
description: "Titan アプリケーションカーネル — 所有する要素、公開する API、および使用方法について解説します。"
locale: "ja"
canonicalId: "titan/application/index"
canonicalSha256: "6248245b1035aa24"
---

# アプリケーション {#application}

`Application` オブジェクトはランタイムカーネルです。コンテナ、ライフサイクル、モジュールレジストリ、およびイベントバスを所有します。各 Titan プロセスには必ず 1 つだけ存在します。

## 公開 API {#public-surface}

```typescript
import {
  Application,
  createApp,
  createAndStartApp,
  startApp,
  ApplicationToken,
  type IApplication,
  type IApplicationOptions,
} from '@omnitron-dev/titan';
```

| シンボル | 目的 |
| --- | --- |
| `Application` | オーケストレータークラス |
| `Application.create()` | 静的な **async** ファクトリ。モジュールとコアモジュールを登録し、設定済み（未起動）のアプリを返します |
| `createApp` | 同期的な `new Application(options)` — コンストラクタをラップするのみで、モジュールやコアモジュールは登録**しません**（それらは `start()` 時に遅延実行されます） |
| `createAndStartApp()` | 単一呼び出しでのブートストラップ: `createApp` + 各モジュールに対する `app.use(...)` + `app.start()` |
| `startApp` | 同期的な `createApp` + `await app.start()` |
| `IApplication` | パブリックインターフェース |
| `IApplicationOptions` | コンストラクタオプション |
| `ApplicationToken` | アプリケーションをプロバイダーに注入するための DI トークン |

## 最小構成のアプリ {#the-minimal-app}

```typescript
import { Application, Module, Injectable, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';

@Injectable()
@Service({ name: 'Calculator' })
class CalculatorService {
  @Public()
  add(a: number, b: number): number {
    return a + b;
  }
}

@Module({
  providers: [CalculatorService],
})
class AppModule {}

const app = await Application.create({ modules: [AppModule] });
await app.start();
```

以下の 3 つの処理が順番に実行されます:

1. `Application.create` がコンテナを構築し、`AppModule` を登録して `CalculatorService`（デフォルトのシングルトンスコープ）を解決します。
2. `app.start()` がすべてのプロバイダーのライフサイクルフェーズを実行します。
3. アプリが**稼働状態**になります。`CalculatorService.add` の呼び出しはコンテナ経由でディスパッチされます。

> **ネットワーキングはカーネルに含まれません。** Titan のコア自体は
> HTTP/WebSocket/TCP/Unix トランスポートをバインドしません。Netron トランスポートは、
> 専用のモジュール（または `Netron` を構築してトランスポートを登録する独自のプロバイダー設定）を通じて接続されます。
> トランスポートのバインドパターンについては [Netron RPC](../netron.md) を参照してください。

## `Application.create` — 2つのオーバーロード {#applicationcreate--two-overloads}

```typescript
// Form 1: module-first.
static create(module: ModuleInput, options?: IApplicationOptions): Promise<Application>;

// Form 2: options-only (matches the canonical README example).
static create(options?: CreateOptions): Promise<Application>;
```

`CreateOptions` は `IApplicationOptions` を拡張し、モジュールの接続設定を追加します:

```typescript
const app = await Application.create({
  // From IApplicationOptions
  name:    'my-api',
  version: '2.3.1',
  container: undefined,
  config:    undefined,
  debug:     false,
  logging:   { level: 'info' },
  gracefulShutdownTimeout: 30_000,
  processHandlers:         true,
  disableGracefulShutdown: false,
  disableCoreModules:      false,

  // Module wiring
  modules:    [AppModule],
  imports:    [],            // module tokens to import without registering classes
  providers:  [],            // [token, providerDef][] tuples for root-level providers

  // Auto-discovery (off by default)
  autoDiscovery: false,
  scanPaths:     ['./modules', './src/modules'],
  excludePaths:  [],
});
```

すべてのフィールドはオプションです。フレームワークが適切なデフォルト値を選択するため、引数なしの呼び出しでも（空ではあるものの）利用可能なアプリケーションが返されます。

## コアモジュール {#core-modules}

`disableCoreModules` が `false`（デフォルト）の場合、フレームワークは次の 3 つのコアサービスを自動的に読み込みます:

- `ConfigModule` — ファイル/環境変数/オブジェクト/コマンドライン引数をソースとする型付き設定。[設定](../configuration/overview.md) を参照してください。
- `LoggerModule` — pino ベースの構造化ロギング。[ロギング](../logging/overview.md) を参照してください。
- `Netron` (`NETRON_TOKEN`) — `config.netron` から設定されるシングルトン Netron RPC インスタンス。[Netron RPC](../netron.md) を参照してください。

独自の設定、ロガー、および Netron バインディングを提供する場合は、`disableCoreModules: true` を渡してください。

## DI 参加者としてのアプリケーション {#the-application-as-a-di-participant}

アプリケーションは `ApplicationToken` の下でコンテナに自身を登録します。公開 API にアクセスする必要がある箇所で注入してください:

```typescript
import { ApplicationToken, type IApplication, Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';

@Service({ name: 'AdminService' })
export class AdminService {
  constructor(@Inject(ApplicationToken) private readonly app: IApplication) {}

  @Public()
  state() { return this.app.state; }

  @Public()
  uptime() { return this.app.uptime; }
}
```

ほとんどのサービスは `IApplication` に直接依存すべきではありません。必要な特定のサービス（`LoggerService`、`ConfigService`）に依存するようにしてください。`ApplicationToken` はカーネル自体（ライフサイクル制御、イベント購読、ランタイムメトリクス）が必要な場合にのみ使用してください。

## カーネルが公開する機能 {#what-the-kernel-exposes}

各機能の詳細については、対応するリファレンスページを参照してください:

| 機能 | ページ |
| --- | --- |
| ブートストラップ | [ブートストラップ](./bootstrap.md) |
| ライフサイクルフック | [ライフサイクル](./lifecycle.md) |
| グレースフルシャットダウン | [シャットダウン](./shutdown.md) |
| ヘルスチェック | [ヘルスチェック](./health.md) |
| イベント | [イベント](./events.md) |

## 規約 {#conventions}

- **1 プロセスにつき 1 つの Application。** 同じプロセス内で 2 つ目の `Application.create()` を呼び出すこともサポートされていますが、コンテナ、ライフサイクル、Netron レジストリはすべてプロセススコープであるため、有用なケースはほとんどありません。
- **トップレベルでの `await`。** `Application.create` と `start` は非同期です。常にトップレベルで await してください。
- **すべてのエラーをキャッチしない。** `start()` での失敗はプロセスをクラッシュさせるべきです。スーパーバイザー（Omnitron オーケストレーター、systemd、K8s）がプロセスを再起動します。エラーをキャッチして処理を続行すると、中途半端に初期化された状態のプロセスが動作し続けることになります。これはまさに Titan が回避するように設計されている状態です。

→ 参照: [Omnitron アプリ](../../omnitron/overview.md)
