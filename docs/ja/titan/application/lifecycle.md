---
sidebar_position: 2
id: "ja/titan/application/lifecycle"
slug: "/ja/docs/titan/application/lifecycle"
title: "ライフサイクル"
description: "OnInit、OnStart、OnStop、OnDestroy — それぞれの発火タイミング、実行順序、および各フックに実装すべき処理について説明します。"
locale: "ja"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "fec13d8a70aa1a8c"
---

# ライフサイクル {#lifecycle}

プロバイダーとモジュールは、それぞれ異なるフック契約を通じてアプリケーションのライフサイクルに参加します。

- **プロバイダー（`@Injectable()` / `@Service()`）** — Nexus DI は初期化時に
  `onInit()` / `initialize()` / `@PostConstruct` を呼び出し、終了処理時に
  `onDestroy()` / `dispose()` / `@PreDestroy` を呼び出します（プロバイダーが
  `dispose()` と `onDestroy()` の両方を定義している場合は、**`dispose()` のみが実行されます**）。
  Nexus DI は、プロバイダーの `onStart()` や `onStop()` を呼び出し**ません**。
- **モジュール（`@Module` / `IModule`）と `Application`** — Titan は、登録された
  `@Module` クラスの `onRegister(app)`、`onStart(app)`、`onStop(app)`、および
  `app.onStart()` と `app.onStop()` 経由で登録されたコールバックを呼び出します。

## 4つのフック {#the-four-hooks}

| インターフェース / フック | メソッド | 所有者 | 発火タイミング |
| ---------------- | ------ | ----- | ---------- |
| `OnInit` | `onInit()` / `initialize()` | プロバイダー（`@Injectable` / `@Service`） | コンテナーがプロバイダーを解決した後（eager シングルトンは `Application.create()` の実行中に実行）、かつモジュールの `onStart` の前 |
| `IModule` (`OnStart`) | `onStart(app)` | `@Module` クラスおよび `app.onStart()` | `app.start()` の実行中にモジュールの依存関係順で順次実行（`onRegister(app)` はそれより前の登録時に実行されます） |
| `OnDestroy` | `onDestroy()` / `dispose()` | プロバイダー（`@Injectable` / `@Service`） | `app.stop()` の実行中、モジュールの `onStop` / `onDestroy` の**前**（モジュールが所有するプールが開いたままの状態でプロバイダーがドレインできるようにするため） |
| `IModule` (`OnStop`) | `onStop(app)` | `@Module` クラスおよび `app.onStop()` | `app.stop()` の実行中、プロバイダーの破棄（`destroyInstances()`）の**後**、モジュールの**逆**依存関係順で順次実行され、その後 Netron の停止とクリーンアップが続きます |

以下の図は、公開されている `ApplicationState` 軸（`created → starting → started → stopping →
stopped`、および `failed`）に対するフックフェーズを示しています。eager プロバイダーの
`onInit` は `Application.create()` の実行中に実行され（残りの初期化は `start()` の実行中に
まとめて処理されます）、`stop()` の実行中に Titan は `app.onStop` フック → シャットダウンタスク →
プロバイダーの `onDestroy` / `dispose` → モジュールの `onStop` / `onDestroy` → Netron の停止 →
クリーンアップの順に実行します。

```mermaid
stateDiagram-v2
  [*] --> Created: Application.create() (eager onInit)
  Created --> Starting: app.start()
  Starting --> Started: module onStart (dep order) + app.onStart
  Started --> Stopping: app.stop() | signal
  Stopping --> Stopped: app.onStop → provider onDestroy → module onStop (reverse)
  Stopped --> [*]
  Starting --> Failed: hook throws
  Started --> Failed: uncaught
  Failed --> [*]
```

```typescript
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';
```

必要なものだけを実装してください。フックを持たないプロバイダーでも問題ありません。
その場合はインスタンス化されてそのまま使用され、ライフサイクル関連のコードは実行されません。

## 各フックの使い分け {#when-to-use-which}

- **`onInit`（プロバイダー）** — *コンストラクターの利用者*が依存する状態を
  生成する処理。キャッシュのウォームアップ、スキーマ検証、デコーダーの事前コンパイルなどが
  該当します。このプロバイダーに依存する他のプロバイダーの `onInit` が完了する前に実行されます。
- **`onStart`（`@Module` / `app.onStart`）** — DI のワイヤリングが完了した後、
  外部リソースを開いたりバックグラウンド処理を開始したりする処理。
  データベース接続プール、Redis クライアント、スケジュール済みジョブの登録、
  ファイルウォッチャーなどが該当します。
- **`onStop`（`@Module` / `app.onStop`）** — `onStart` で開いたリソースを閉じる処理。
  実行中の処理（in-flight work）をドレインし、タイマーをキャンセルします。
- **`onDestroy` / `dispose`（プロバイダー）** — コンテナー破棄時の最終的なリソースクリーンアップ。
  バッファーのフラッシュやハンドルのクローズなどを行います。**ここで新しい処理を開始しないでください。**

## フックのシグネチャ {#hook-signatures}

プロバイダーは `onInit()` / `onDestroy()`（または `@PostConstruct` /
`@PreDestroy`）を実装します。

```typescript
import { Module, Service } from '@omnitron-dev/titan';
import type { IApplication, OnInit, OnDestroy } from '@omnitron-dev/titan/application';
import type { IModule } from '@omnitron-dev/titan/nexus';

@Service({ name: 'Users', version: '1.0.0' })
export class UsersService implements OnInit, OnDestroy {
  async onInit(): Promise<void> {
    await this.cache.warm();
  }

  async onDestroy(): Promise<void> {
    await this.metricsBuffer.flush();
  }
}

@Module({ providers: [UsersService] })
export class UsersModule implements IModule {
  readonly name = 'UsersModule';

  async onRegister(_app: IApplication): Promise<void> {
    // optional pre-start module registration hook
  }

  async onStart(_app: IApplication): Promise<void> {
    await this.db.connect();
  }

  async onStop(_app: IApplication): Promise<void> {
    await this.db.disconnect();
  }
}
```

すべてのフックメソッドは `async` にすることができ、フレームワークはそれぞれを `await` します。
プロバイダーのフックは引数を取らず、モジュールの `onRegister` / `onStart` / `onStop` フックは
`IApplication` インスタンスを受け取ります。

## デコレーターによるフックの指定 {#decorator-marked-hooks}

`OnInit` と `OnDestroy` に相当するデコレーターは、`@PostConstruct` と
`@PreDestroy` です。

```typescript
import { Service, PostConstruct, PreDestroy } from '@omnitron-dev/titan';

@Service({ name: 'Users' })
export class UsersService {
  @PostConstruct()
  async warm() { /* runs once, after construction */ }

  @PreDestroy()
  async drain() { /* runs once, during destruction */ }
}
```

`@PostConstruct` は `OnInit.onInit()` と同等であり、`@PreDestroy`
は `OnDestroy.onDestroy()` と同等です（プロバイダーが `dispose()` を定義している場合、
Nexus DI は `onDestroy()` の代わりに `dispose()` を呼び出す点に注意してください）。
モジュールの開始／停止フェーズについては、`@Module` クラスに `onStart(app)` / `onStop(app)` を
実装してください（または `app.onStart()` / `app.onStop()` を登録してください）。これらに
相当するデコレーターはなく、`@Injectable()` や `@Service()` プロバイダー上の
`onStart` / `onStop` は Nexus DI によって呼び出されません。

## 依存関係順序の保証 {#dependency-order-guarantees}

次のような依存関係があるとします。

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

ライフサイクルの実行順序は次のとおりです。

| フェーズ     | 順序                                                          |
| --------- | -------------------------------------------------------------- |
| `onInit`（プロバイダー） | トポロジカル依存関係順（`A`、次に `A` の後に `B` と `D`、次に `B` の後に `C`） |
| `onStart`（モジュール）  | **順次実行**のトポロジカルモジュール順（`A`、次に `B`、`D`、`C`） |
| `onDestroy` / `dispose`（プロバイダー） | ドレイン中のプロバイダーがモジュール所有のプールを引き続き利用できるよう、モジュールの `onStop` の**前**に実行 |
| `onStop` / `onDestroy`（モジュール） | **順次実行**の逆トポロジカルモジュール順（`C`、`D`、`B`、次に `A`） |

**保証事項:** コンストラクターが依存するすべてのプロバイダーの `onInit` が完了するまで、
そのプロバイダーの `onInit` は呼び出されません。シャットダウン時には、モジュールが
逆依存関係順で `onStop` を実行する前に DI プロバイダーが破棄され、モジュールのフックは
順次実行されます（兄弟モジュール間で競合することはありません）。

## 失敗時のセマンティクス {#failure-semantics}

- **`onInit` または `onStart` での失敗** — 起動は中止されます。すでに `onStart` を
  完了したモジュールは逆順で `onStop` を実行してロールバックされ、コンテナーは破棄されて
  アプリケーションは `Failed` に遷移し、`start()` は元のエラーで reject されます
  （モジュールの失敗はモジュール名と失敗したフェーズでラップされます）。
- **`onStop` での失敗** — シャットダウンは継続します。失敗は失敗したプロバイダー名とともに
  ログに記録され、次のプロバイダーの `onStop` が実行されます。ある `onStop` の失敗によって、
  他のプロバイダーが保持しているリソースが解放されないまま残るべきではありません。
- **`onDestroy` での失敗** — `onStop` と同様です。いずれにしても段階的シャットダウンには
  ハードタイムアウトが設定されています。詳細は[シャットダウン](./shutdown.md)を参照してください。

## アプリケーションレベルのライフサイクルフック {#application-level-lifecycle-hooks}

`IApplication` インターフェースでは、（特定のプロバイダーに紐づかない）アドホックなフックを
簡単に登録するためのメソッドも公開しています。

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

これらは、単一のモジュールに属さないアプリケーションレベルのセットアップ
（サードパーティ SDK のバインドなど）に便利です。

## アンチパターン {#anti-patterns}

- **ライフサイクルフック内でのスリープループ** — `while (!this.ready) await sleep(100)` のような
  記述が必要になった場合、依存関係が逆転しています。準備完了状態（readiness）を生成する側を
  このプロバイダーの依存関係にしてください。そうすればフレームワークが適切な順序で実行します。
- **`onInit` 内でのプロバイダー横断の状態参照** — `onInit` の実行中に別のプロバイダーの
  状態を読み取ることは未定義の動作です。相手側のプロバイダー自身の `onInit` がまだ完了して
  いない可能性があります。プロバイダー間で状態をやり取りする必要がある場合は `onStart` を使用してください。
- **リトライ可能な状態での例外スロー** — エラーをスローすると起動が中止されます。
  起動時にデータベースが一時的に利用できない場合は、プロセスをクラッシュさせるのではなく、
  `onStart` 内でバックオフ付きのリトライを行うべきです（`@omnitron-dev/titan/utils` の
  `computeBackoff` ヘルパーを使用してください）。
- **スタンドアロンでのシャットダウン連携** — `Application` の外でワーカーを実行する場合は、
  `@omnitron-dev/titan/lifecycle` の `LifecycleController` を直接使用してください。詳細は
  [グレースフルシャットダウン](./shutdown.md#standalone-lifecycle-controller)を参照してください。
- **`onStop` の実装忘れ** — `onStart` で開いたものはすべて `onStop` で閉じる必要があります。
  ファイルディスクリプター、ソケット、タイマーハンドルをフレームワークが自動的に解放することはできません。
