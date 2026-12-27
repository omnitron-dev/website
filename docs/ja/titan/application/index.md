---
sidebar_position: 1
id: "ja/titan/application/index"
slug: "/ja/docs/titan/application"
title: "アプリケーション"
description: "Titan アプリケーションカーネルの概要 — 所有する機能、公開 API、および使用方法について解説します。"
locale: "ja"
canonicalId: "titan/application/index"
canonicalSha256: "a12eb4fe4d0be7f3"
---

# アプリケーション {#application}

`Application` オブジェクトはランタイムカーネルです。コンテナ、ライフサイクル、モジュールレジストリ、およびイベントバスを所有します。各 Titan プロセスには常に 1 つだけ存在します。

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

| シンボル                  | 用途                                                     |
| ----------------------- | -------------------------------------------------------- |
| `Application`           | オーケストレータークラス                                 |
| `Application.create()`  | 静的な **async** ファクトリ。モジュールとコアモジュールを登録し、構成済み（未起動）のアプリを返します |
| `createApp`             | 同期的な `new Application(options)` — コンストラクタのみをラップします。モジュールやコアモジュールは登録**しません**（これらは `start()` 時に遅延実行されます） |
| `createAndStartApp()`   | 単一呼び出しでのブートストラップ：`createApp` + 各モジュールごとの `app.use(...)` + `app.start()` |
| `startApp`              | 同期的な `createApp` + `await app.start()`               |
| `IApplication`          | 公開インターフェース                                     |
| `IApplicationOptions`   | コンストラクタオプション                                 |
| `ApplicationToken`      | プロバイダーにアプリケーションを注入するための DI トークン |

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

次の 3 つの処理が順番に実行されます。

1. `Application.create` がコンテナを構築し、`AppModule` を登録して `CalculatorService`（デフォルトのシングルトンスコープ）を解決します。
2. `app.start()` がすべてのプロバイダーのライフサイクルフェーズを実行します。
3. アプリが**稼働状態**になります。`CalculatorService.add` の呼び出しはコンテナ経由でディスパッチされます。

> **ネットワーキング機能はカーネルに含まれません。** Titan のコア自体は
> HTTP/WebSocket/TCP/Unix トランスポートをバインドしません。Netron トランスポートは
> 専用モジュール（または `Netron` を構築してトランスポートを登録する独自のプロバイダー設定）を通じて
> 接続されます。トランスポートのバインドパターンについては、
> [Netron RPC](../netron.md) を参照してください。

## `Application.create` — 2 つのオーバーロード {#applicationcreate--two-overloads}

```typescript
// Form 1: module-first.
static create(module: ModuleInput, options?: IApplicationOptions): Promise<Application>;

// Form 2: options-only (matches the canonical README example).
static create(options?: CreateOptions): Promise<Application>;
```

`CreateOptions` は、`IApplicationOptions` にモジュール接続の設定を拡張したものです。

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

すべてのフィールドは任意です。フレームワークが適切なデフォルト値を選択するため、引数なしで呼び出しても（空ではありますが）利用可能なアプリケーションが返されます。

## コアモジュール {#core-modules}

`disableCoreModules` が `false`（デフォルト）の場合、フレームワークは次の 2 つのモジュールを自動的に読み込みます。

- `ConfigModule` — ファイル、環境変数、オブジェクト、argv ソースに対応した型付き設定です。[設定](../configuration/overview.md) を参照してください。
- `LoggerModule` — pino ベースの構造化ロギングです。[ロギング](../logging/overview.md) を参照してください。

独自の設定ソースおよびロガーソースを提供する場合は、`disableCoreModules: true` を渡してください。

## DI メンバーとしてのアプリケーション {#the-application-as-a-di-participant}

アプリケーションは `ApplicationToken` という名前で自分自身をコンテナに登録します。公開 API へのアクセスが必要な箇所で注入してください。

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

ほとんどのサービスは `IApplication` に直接依存すべきではありません。必要な特定のサービス（`LoggerService`、`ConfigService` など）に依存してください。`ApplicationToken` を使用するのは、カーネル自体（ライフサイクル制御、イベント購読、ランタイムメトリクス）が必要な場合のみに留めてください。

## カーネルが公開する機能 {#what-the-kernel-exposes}

各機能の詳細については、以下のページ別リファレンスを参照してください。

| 機能                       | ページ                                                |
| -------------------------- | ----------------------------------------------------- |
| ブートストラップ           | [ブートストラップ](./bootstrap.md)                    |
| ライフサイクルフック       | [ライフサイクル](./lifecycle.md)                      |
| グレースフルシャットダウン | [シャットダウン](./shutdown.md)                       |
| ヘルスチェック             | [ヘルス](./health.md)                                 |
| イベント                   | [イベント](./events.md)                               |

## 規約 {#conventions}

- **1 プロセスにつき 1 つの Application。** 同じプロセス内で 2 つ目の `Application.create()` を呼び出すこともサポートされていますが、役立つことはほとんどありません。コンテナ、ライフサイクル、および Netron レジストリはすべてプロセススコープであるためです。
- **トップレベル `await`。** `Application.create` および `start` は非同期です。常にトップレベルで await してください。
- **すべてのエラーを捕捉しない。** `start()` での失敗はプロセスをクラッシュさせるべきです。スーパーバイザー（Omnitron オーケストレーター、systemd、K8s）がプロセスを再起動します。エラーを捕捉して処理を続行すると、中途半端に初期化されたプロセスが稼働し続けることになり、まさに Titan が回避するように設計されている状態に陥ります。

→ リファレンス: [Omnitron App](../../omnitron/overview.md)
