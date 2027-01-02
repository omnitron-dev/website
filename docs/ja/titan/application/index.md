---
sidebar_position: 1
id: "ja/titan/application/index"
slug: "/ja/docs/titan/application"
title: "アプリケーション"
description: "Titan アプリケーションカーネル — 所有する要素、公開する機能、および使用方法について解説します。"
locale: "ja"
canonicalId: "titan/application/index"
canonicalSha256: "0525581f3f9ee997"
---

# アプリケーション {#application}

`Application` オブジェクトはランタイムカーネルです。コンテナ、ライフサイクル、モジュールレジストリ、およびイベントバスを所有します。すべての Titan プロセスには、このオブジェクトが正確に 1 つ存在します。

## パブリックサーフェス {#public-surface}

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

| シンボル                | 目的                                                     |
| ----------------------- | -------------------------------------------------------- |
| `Application`           | オーケストレータークラス                                 |
| `Application.create()`  | 静的 **async** ファクトリ。モジュールとコアモジュールを登録し、構成済み（未起動）のアプリを返します |
| `createApp`             | 同期の `new Application(options)` — コンストラクタのみをラップします。モジュールやコアモジュールは登録**しません**（これらは `start()` 時に遅延実行されます） |
| `createAndStartApp()`   | 単一呼び出しブートストラップ: `createApp` + 各モジュールに対する `app.use(...)` + `app.start()` |
| `startApp`              | 同期の `createApp` + `await app.start()`                 |
| `IApplication`          | パブリックインターフェース                               |
| `IApplicationOptions`   | コンストラクタオプション                                 |
| `ApplicationToken`      | アプリケーションをプロバイダーに注入するための DI トークン |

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

1. `Application.create` がコンテナを構築し、`AppModule` を登録して、`CalculatorService`（デフォルトのシングルトンスコープ）を解決します。
2. `app.start()` がすべてのプロバイダーに対してライフサイクルフェーズを実行します。
3. アプリが**実行中**になります。`CalculatorService.add` の呼び出しはコンテナ経由でディスパッチされます。

> **ネットワーキングはカーネルに含まれません。** Titan のコア自体は HTTP/WebSocket/TCP/Unix トランスポートをバインドしません。Netron トランスポートは専用モジュールを通じて（または `Netron` を構築してトランスポートを登録する独自のプロバイダー設定を通じて）接続されます。トランスポートのバインドパターンについては [Netron RPC](../netron.md) を参照してください。

## `Application.create` — 2 つのオーバーロード {#applicationcreate--two-overloads}

```typescript
// Form 1: module-first.
static create(module: ModuleInput, options?: IApplicationOptions): Promise<Application>;

// Form 2: options-only (matches the canonical README example).
static create(options?: CreateOptions): Promise<Application>;
```

`CreateOptions` はモジュール配線を伴う `IApplicationOptions` を拡張します。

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
  scanPaths:     ['./src/modules', './dist/modules', './lib/modules'], // default in Application.create(); titan() uses ['./modules', './src/modules']
  excludePaths:  [],
});
```

すべてのフィールドはオプションです。フレームワークは適切なデフォルト値を選択するため、引数なしで呼び出しても（空ではありますが）利用可能なアプリケーションが返されます。

## コアモジュール {#core-modules}

`disableCoreModules` が `false`（デフォルト）の場合、フレームワークは 3 つのコアサービスを自動読み込みします。

- `ConfigModule` — ファイル／環境変数／オブジェクト／argv をソースとする型付き設定。[設定](../configuration/overview.md) を参照してください。
- `LoggerModule` — pino ベースの構造化ロギング。[ロギング](../logging/overview.md) を参照してください。
- `Netron` (`NETRON_TOKEN`) — `config.netron` から構成されるシングルトンの Netron RPC インスタンス。[Netron RPC](../netron.md) を参照してください。

独自の設定、ロガー、および Netron バインディングを提供する場合は、`disableCoreModules: true` を渡してください。

## DI 参加者としてのアプリケーション {#the-application-as-a-di-participant}

アプリケーションは `ApplicationToken` の下でコンテナに自身を登録します。パブリック API へのアクセスが必要な箇所で注入してください。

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

ほとんどのサービスは `IApplication` に直接依存すべきではありません。必要な特定のサービス（`LoggerService`、`ConfigService`）に依存してください。カーネル自体（ライフサイクル制御、イベント購読、ランタイムメトリクス）が必要な場合にのみ `ApplicationToken` を使用してください。

## カーネルが公開する機能 {#what-the-kernel-exposes}

各機能については、それぞれのリファレンスページをご覧ください。

| 機能                     | ページ                                                |
| ------------------------ | ----------------------------------------------------- |
| ブートストラップ         | [ブートストラップ](./bootstrap.md)                    |
| ライフサイクルフック     | [ライフサイクル](./lifecycle.md)                      |
| グレースフルシャットダウン | [シャットダウン](./shutdown.md)                       |
| ヘルスチェック           | [ヘルス](./health.md)                                 |
| イベント                 | [イベント](./events.md)                               |

## 規約 {#conventions}

- **プロセスごとに 1 つの Application。** 同じプロセス内で 2 回目の `Application.create()` を呼び出すことはサポートされていますが、役立つことはほとんどありません。コンテナ、ライフサイクル、および Netron レジストリはすべてプロセススコープです。
- **トップレベルの `await`。** `Application.create` と `start` は非同期です。常にトップレベルで `await` してください。
- **すべてのエラーをキャッチしない。** `start()` での失敗はプロセスをクラッシュさせるべきです。スーパーバイザー（Omnitron オーケストレーター、systemd、K8s）が再起動を行います。キャッチして処理を続行すると、中途半端に初期化されたプロセスが稼働し続けることになり、まさに Titan が回避するように設計された状態になってしまいます。

→ 参照: [Omnitron App](../../omnitron/overview.md)
