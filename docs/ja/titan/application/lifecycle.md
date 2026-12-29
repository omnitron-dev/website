---
sidebar_position: 2
id: "ja/titan/application/lifecycle"
slug: "/ja/docs/titan/application/lifecycle"
title: "ライフサイクル"
description: "OnInit、OnStart、OnStop、OnDestroy — それぞれがいつ、どのような順序で発火し、各フックに何を記述すべきかを解説します。"
locale: "ja"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "a667f3c504f9638b"
---

# ライフサイクル {#lifecycle}

プロバイダーとモジュールは、それぞれ異なるフック契約を通じてアプリケーションのライフサイクルに参加します。

- **プロバイダー（`@Injectable()` / `@Service()`）** — Nexus DI は初期化時に `onInit()` / `initialize()` / `@PostConstruct` を、破棄時に `onDestroy()` / `dispose()` / `@PreDestroy` を呼び出します（プロバイダーが `dispose()` と `onDestroy()` の両方を定義している場合は、**`dispose()` のみが実行されます**）。Nexus DI はプロバイダーに対して `onStart()` や `onStop()` を呼び出し**ません**。
- **モジュール（`@Module` / `IModule`）および `Application`** — Titan は、登録された `@Module` クラスの `onRegister(app)`、`onStart(app)`、および `onStop(app)` に加え、`app.onStart()` や `app.onStop()` で登録されたコールバックを呼び出します。

## 4つのフック {#the-four-hooks}

| インターフェース / フック | メソッド | 所有者 | 発火タイミング |
| ---------------- | ------ | ----- | ---------- |
| `OnInit` | `onInit()` / `initialize()` | プロバイダー（`@Injectable` / `@Service`） | コンテナがプロバイダーを解決した後、モジュールの `onStart` の前 |
| `IModule` (`OnStart`) | `onStart(app)` | `@Module` クラスおよび `app.onStart()` | Eager プロバイダーの `onInit` の後、アプリが実行状態に入るとき（`onRegister(app)` はこれより前の登録時に実行されます） |
| `IModule` (`OnStop`) | `onStop(app)` | `@Module` クラスおよび `app.onStop()` | `app.stop()` の実行時、モジュール依存関係の**逆順** |
| `OnDestroy` | `onDestroy()` / `dispose()` | プロバイダー（`@Injectable` / `@Service`） | DI コンテナの最終破棄フェーズ、`onStop` の後 |

以下の図は、公開されている `ApplicationState` の軸（`created → starting → started → stopping → stopped`、および `failed`）に対する各フックのフェーズを示しています。`onInit` は `starting` 遷移内で実行されます（主に Eager 初期化中に実行されます — 詳細は [ブートストラップ](./bootstrap.md) を参照してください）。

```mermaid
stateDiagram-v2
  [*] --> Created: Application.create()
  Created --> Starting: app.start()
  Starting --> Started: onInit then onStart (dep order)
  Started --> Stopping: app.stop() | signal
  Stopping --> Stopped: onStop (reverse) + onDestroy
  Stopped --> [*]
  Starting --> Failed: hook throws
  Started --> Failed: uncaught
  Failed --> [*]
```

```typescript
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';
```

必要なフックのみを実装してください。フックを持たないプロバイダーでも問題ありません。その場合はインスタンス化されてそのまま使用され、ライフサイクルコードは実行されません。

## 使い分けの指針 {#when-to-use-which}

- **`onInit`（プロバイダー）** — *コンストラクタの利用側* が依存する状態を生成する処理に使用します。キャッシュのウォームアップ、スキーマの検証、デコーダの事前コンパイルなどが該当します。このプロバイダーに依存する他のプロバイダーの `onInit` が完了する前に実行されます。
- **`onStart`（`@Module` / `app.onStart`）** — DI のワイヤリングが完了した後に外部リソースを開いたり、バックグラウンド処理を開始したりする処理に使用します。データベース接続プール、Redis クライアント、スケジュール済みジョブの登録、ファイルウォッチャーなどが該当します。
- **`onStop`（`@Module` / `app.onStop`）** — `onStart` で開いたリソースを閉じます。処理中のタスクのドレインや、タイマーのキャンセルを行います。
- **`onDestroy` / `dispose`（プロバイダー）** — コンテナ破棄時の最終的なリソースクリーンアップに使用します。バッファのフラッシュやハンドルのクローズなどを行います。**ここで新しい処理を開始しないでください。**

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

すべてのフックメソッドは `async` にでき、フレームワークはそれぞれを待機（await）します。プロバイダーのフックは引数を取りませんが、モジュールの `onRegister` / `onStart` / `onStop` フックは `IApplication` インスタンスを受け取ります。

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

`@PostConstruct` は `OnInit.onInit()` と同等であり、`@PreDestroy` は `OnDestroy.onDestroy()` と同等です（プロバイダーが `dispose()` を定義している場合、Nexus DI は `onDestroy()` の代わりに `dispose()` を呼び出す点に注意してください）。モジュールの開始・停止フェーズについては、`@Module` クラスに `onStart(app)` / `onStop(app)` を実装する（または `app.onStart()` / `app.onStop()` を登録する）必要があります。これらに相当するデコレーターはなく、`@Injectable()` や `@Service()` プロバイダー上の `onStart` / `onStop` は Nexus DI によって呼び出されません。

## 依存関係に基づく実行順序の保証 {#dependency-order-guarantees}

以下の構成を例にとります。

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

この場合のライフサイクルの実行順序は次のようになります。

| フェーズ | 順序 |
| --------- | -------------------------------------------------------------- |
| `onInit` | `A`、次に `B` と `D` を並列実行、最後に `C` |
| `onStart` | `onInit` と同じ |
| `onStop` | `C`、次に `B` と `D` を並列実行、最後に `A` |
| `onDestroy` | 逆順、段階的な調整 — [シャットダウン](./shutdown.md) を参照 |

**保証事項:** コンストラクタが依存するすべてのプロバイダーの `onInit` が完了するまで、自身の `onInit` は呼び出されません。また、自身の `onStop` は、コンストラクタが依存するどのプロバイダーの `onStop` よりも先に呼び出されます。

## 障害発生時のセマンティクス {#failure-semantics}

- **`onInit` または `onStart` での失敗** — 起動は中止されます。すでに `onStart` を完了したモジュールは逆順で `onStop` を通じてロールバックされ、コンテナが破棄されてアプリケーションは `Failed` 状態に遷移し、`start()` は発生元のエラーでリジェクトされます（モジュールの失敗は、モジュール名と失敗したフェーズでラップされます）。
- **`onStop` での失敗** — シャットダウンは継続されます。失敗は該当プロバイダー名とともにログ出力され、次のプロバイダーの `onStop` が実行されます。1つの `onStop` が失敗しても、他のプロバイダーが保持するリソースが解放されずに残ることのないようにするためです。
- **`onDestroy` での失敗** — `onStop` と同様です。なお、段階的シャットダウンにはハードタイムアウトが設定されています。詳細は [シャットダウン](./shutdown.md) を参照してください。

## アプリケーションレベルのライフサイクルフック {#application-level-lifecycle-hooks}

`IApplication` インターフェースでは、プロバイダーに紐づかないアドホックなフックを簡単に登録するためのメソッドも公開しています。

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

これらは、特定の単一モジュールに属さないアプリケーションレベルのセットアップ（サードパーティ SDK のバインドなど）に便利です。

## アンチパターン {#anti-patterns}

- **ライフサイクルフック内でのスリープループ:** `while (!this.ready) await sleep(100)` のようなコードを書いている場合、依存関係が逆転しています。準備完了状態を生成する側をこのプロバイダーの依存関係として定義すれば、フレームワークが適切な順序で実行してくれます。
- **`onInit` 内でのプロバイダー間状態の参照:** `onInit` の実行中に他のプロバイダーの状態を読み取る動作は未定義です。相手側のプロバイダーの `onInit` がまだ完了していない可能性があります。プロバイダー間で状態を扱う必要がある場合は `onStart` を使用してください。
- **リトライ可能な条件での例外スロー:** エラーをスローすると起動が中止されます。起動時にデータベースが一時的に利用できないような場合は、プロセスをクラッシュさせるのではなく、`onStart` 内でバックオフ付きのリトライを行ってください（`@omnitron-dev/titan/utils` の `computeBackoff` ヘルパーを使用できます）。
- **スタンドアロンのシャットダウン調整:** `Application` の外部でワーカーを実行する場合は、`@omnitron-dev/titan/lifecycle` の `LifecycleController` を直接使用してください。詳細は [グレースフルシャットダウン](./shutdown.md#standalone-lifecycle-controller) を参照してください。
- **`onStop` の実装漏れ:** `onStart` で開いたリソースはすべて `onStop` で閉じる必要があります。ファイルディスクリプタ、ソケット、タイマーハンドルなどをフレームワークが自動で解放することはできません。
