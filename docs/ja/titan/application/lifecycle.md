---
sidebar_position: 2
id: "ja/titan/application/lifecycle"
slug: "/ja/docs/titan/application/lifecycle"
title: "ライフサイクル"
description: "OnInit、OnStart、OnStop、OnDestroy — それぞれがいつ、どの順序で発火し、何を実装すべきかを解説します。"
locale: "ja"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "ef98fa978c99b539"
---

# ライフサイクル {#lifecycle}

プロバイダーおよびモジュールは、それぞれ異なるフック契約を通じてアプリケーションのライフサイクルに参加します。

- **プロバイダー（`@Injectable()` / `@Service()`）** — Nexus DI は初期化時に `onInit()` / `initialize()` / `@PostConstruct` を、破棄時に `onDestroy()` / `dispose()` / `@PreDestroy` を呼び出します（プロバイダーが `dispose()` と `onDestroy()` の両方を定義している場合は、**`dispose()` のみが実行されます**）。Nexus DI はプロバイダーに対して `onStart()` や `onStop()` を呼び出し**ません**。
- **モジュール（`@Module` / `IModule`）および `Application`** — Titan は登録された `@Module` クラスの `onRegister(app)`、`onStart(app)`、および `onStop(app)` に加えて、`app.onStart()` および `app.onStop()` で登録されたコールバックを呼び出します。

## 4つのフック {#the-four-hooks}

| インターフェース / フック | メソッド | 所有者 | 発火タイミング |
| ---------------- | ------ | ----- | ---------- |
| `OnInit` | `onInit()` / `initialize()` | プロバイダー（`@Injectable` / `@Service`） | コンテナーがプロバイダーを解決した後（イーガーシングルトンは `Application.create()` 中に実行）、モジュールの `onStart` より前 |
| `IModule`（`OnStart`） | `onStart(app)` | `@Module` クラスおよび `app.onStart()` | `app.start()` 中にモジュールの依存関係順で順次実行（`onRegister(app)` は `app.start()` 中に各モジュールの `onStart(app)` の直前に実行） |
| `OnDestroy` | `onDestroy()` / `dispose()` | プロバイダー（`@Injectable` / `@Service`） | `app.stop()` 中、モジュールの `onStop` / `onDestroy` より**前**（モジュール所有のプールが開いたままの状態でプロバイダーがドレインできるようにするため） |
| `IModule`（`OnStop`） | `onStop(app)` | `@Module` クラスおよび `app.onStop()` | `app.stop()` 中、プロバイダーの破棄（`destroyInstances()`）より**後**にモジュールの依存関係の**逆順**で順次実行され、その後に Netron の停止とクリーンアップが続く |

以下の図は、公開されている `ApplicationState` 軸（`created → starting → started → stopping → stopped`、および `failed`）に対する各フックのフェーズを示しています。イーガープロバイダーの `onInit` は `Application.create()` 中に実行され（残りの初期化は `start()` 中に一括処理されます）、`stop()` 中には Titan が `app.onStop` フック → シャットダウンタスク → プロバイダーの `onDestroy` / `dispose` → モジュールの `onStop` / `onDestroy` → Netron の停止 → クリーンアップの順に実行します。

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

必要なものだけを実装してください。フックを持たないプロバイダーも問題ありません — インスタンス化されて使用され、ライフサイクルコードは一切実行されません。

## 使い分けの指針 {#when-to-use-which}

- **`onInit`（プロバイダー）** — *コンストラクターの利用側*が依存する状態を生成する処理です。キャッシュのウォーミング、スキーマ検証、デコーダーの事前コンパイルなどが該当します。自身に依存するどのプロバイダーも、*そのプロバイダー自身の* `onInit` を完了する前に実行されます。
- **`onStart`（`@Module` / `app.onStart`）** — DI のワイヤリング完了後に外部リソースを開いたり、バックグラウンド処理を開始したりする処理です。データベース接続プール、Redis クライアント、スケジュールジョブの登録、ファイルウォッチャーなどが該当します。
- **`onStop`（`@Module` / `app.onStop`）** — `onStart` で開いたリソースを閉じます。処理中の作業をドレインし、タイマーをキャンセルします。
- **`onDestroy` / `dispose`（プロバイダー）** — コンテナー破棄時の最終的なリソースクリーンアップです。バッファーのフラッシュやハンドルのクローズを行います。**ここで新しい処理を開始しないでください。**

## フックのシグネチャ {#hook-signatures}

プロバイダーは `onInit()` / `onDestroy()`（または `@PostConstruct` / `@PreDestroy`）を実装します。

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

すべてのフックメソッドは `async` にでき、フレームワークはそれぞれを待機します。プロバイダーのフックは引数を取らず、モジュールの `onRegister` / `onStart` / `onStop` フックは `IApplication` インスタンスを受け取ります。

## デコレーターによるフック指定 {#decorator-marked-hooks}

`OnInit` および `OnDestroy` に相当するデコレーターは `@PostConstruct` と `@PreDestroy` です。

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

`@PostConstruct` は `OnInit.onInit()` と同等で、`@PreDestroy` は `OnDestroy.onDestroy()` と同等です（なお、プロバイダーが `dispose()` を定義している場合、Nexus DI は `onDestroy()` ではなく `dispose()` を呼び出します）。モジュールの開始・停止フェーズについては、`@Module` クラスに `onStart(app)` / `onStop(app)` を実装する（または `app.onStart()` / `app.onStop()` を登録する）必要があります。これらに相当するデコレーターはなく、`@Injectable()` や `@Service()` プロバイダー上の `onStart` / `onStop` は Nexus DI によって呼び出されません。

## 依存関係順の保証 {#dependency-order-guarantees}

次の構成を例に考えます。

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

ライフサイクルの実行順序は次のとおりです。

| フェーズ | 順序 |
| --------- | -------------------------------------------------------------- |
| `onInit`（プロバイダー） | トポロジカルな依存関係順（`A`、次に `A` の後に `B` と `D`、次に `B` の後に `C`） |
| `onStart`（モジュール） | **直列（順次）**でのトポロジカルなモジュール順（`A`、次に `B`、`D`、`C`） |
| `onDestroy` / `dispose`（プロバイダー） | ドレイン中のプロバイダーがモジュール所有のプールを引き続き利用できるよう、モジュールの `onStop` より**前**に実行 |
| `onStop` / `onDestroy`（モジュール） | **直列（順次）**でのトポロジカルなモジュール逆順（`C`、`D`、`B`、次に `A`） |

**保証事項:** コンストラクターが依存するすべてのプロバイダーの `onInit` が完了するまで、そのプロバイダーの `onInit` は呼び出されません。シャットダウン時は、モジュールが依存関係の逆順で `onStop` を実行する前に DI プロバイダーが破棄され、モジュールフックは順次実行されます（兄弟モジュール間で競合することはありません）。

## エラー発生時の挙動 {#failure-semantics}

- **`onInit` または `onStart` での失敗** — `Application.create()` の `eagerlyInitialize()` 中にイーガーシングルトンプロバイダーの `onInit` が例外をスローすると、`Application.create()` は即座に reject されます（一方、`start()` の末尾で `container.initialize()` により一括処理される残りのフックでは、エラーはキャッチしてログ記録され、起動は中断されません）。モジュールまたはアプリの `onStart` での失敗は起動を中断します。すでに `onStart` を完了したモジュールは逆順で `onStop` によりロールバックされ、コンテナーは破棄され、アプリは `Failed` 状態へ遷移し、`start()` は元のエラーで reject されます（モジュールの失敗は、モジュール名と失敗したフェーズ情報でラップされます）。
- **`onStop` での失敗** — グレースフルシャットダウン（デフォルト）の間、モジュールの `onStop` の失敗はログに記録され、失敗したモジュールによって他のモジュールが保持するリソースが解放されなくなるのを防ぐため、シャットダウンは続行されます。（`force: true` なしで）`app.stop({ graceful: false })` を呼び出すと、モジュールの `onStop` エラーが再スローされます。
- **`onDestroy` での失敗** — グレースフルな `onStop` と同じです。なお、段階的なシャットダウンにはハードタイムアウトが設定されています。詳細は[シャットダウン](./shutdown.md)を参照してください。

## アプリケーションレベルのライフサイクルフック {#application-level-lifecycle-hooks}

`IApplication` インターフェースは、（特定のプロバイダーに紐づかない）アドホックなフックを簡単に登録できるメソッドも公開しています。

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

これらは、どの単一モジュールにも属さないアプリレベルのセットアップ（サードパーティ SDK のバインディングなど）に便利です。

## アンチパターン {#anti-patterns}

- **ライフサイクルフック内のスリープループ。** `while (!this.ready) await sleep(100)` のようなコードを書いている場合、依存関係が逆転しています。準備完了状態を生成する対象をこのプロバイダーの依存関係にすれば、フレームワークが自動的に順序を制御してくれます。
- **`onInit` でのプロバイダー間の状態参照。** `onInit` 中に別のプロバイダーの状態を読み取ることは未定義動作です。相手のプロバイダーが自身の `onInit` をまだ完了していない可能性があるためです。プロバイダー間の状態を扱う必要がある場合は `onStart` を使用してください。
- **リトライ可能な状態での例外スロー。** 例外をスローすると起動が中断されます。起動時にデータベースが一時的に利用できない場合は、プロセスをクラッシュさせるのではなく、`onStart` 内でバックオフ付きのリトライ（`@omnitron-dev/titan/utils` の `computeBackoff` ヘルパーを使用）を行うようにしてください。
- **スタンドアロンでのシャットダウン連携。** `Application` の外部でワーカーを実行する場合は、`@omnitron-dev/titan/lifecycle` の `LifecycleController` を直接使用してください。詳細は[グレースフルシャットダウン](./shutdown.md#standalone-lifecycle-controller)を参照してください。
- **`onStop` の実装漏れ。** `onStart` で開いたものはすべて `onStop` で閉じる必要があります。ファイルディスクリプター、ソケット、タイマーハンドルなどをフレームワークが自動的に解放することはできません。
