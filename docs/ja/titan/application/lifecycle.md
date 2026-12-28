---
sidebar_position: 2
id: "ja/titan/application/lifecycle"
slug: "/ja/docs/titan/application/lifecycle"
title: "ライフサイクル"
description: "OnInit、OnStart、OnStop、OnDestroy — それぞれの発火タイミング、実行順序、および各フックに実装すべき処理。"
locale: "ja"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "c0e808edbfef529f"
---

# ライフサイクル {#lifecycle}

コンテナ内のすべてのプロバイダーは、アプリケーションのライフサイクルに参加できます。型付きコントラクトを備えた 4 つのフックインターフェースが、依存関係の順序に従って発火します。

## 4 つのフック {#the-four-hooks}

| インターフェース | メソッド | 発火タイミング |
| ---------------- | ------------- | ----------------------------------------------------------------------- |
| `OnInit` | `onInit()` | コンテナがプロバイダーを解決した後、`onStart` の前 |
| `OnStart` | `onStart()` | すべての `onInit` が完了し、アプリが実行状態に入った後 |
| `OnStop` | `onStop()` | `app.stop()` の実行時（依存関係の**逆順**） |
| `OnDestroy` | `onDestroy()` | 最終クリーンアップフェーズ（`onStop` の後） |

以下の図は、公開されている `ApplicationState` 軸（`created → starting → started → stopping → stopped`、および `failed`）に対する各フックフェーズを示しています。`onInit` は `starting` 遷移の中で実行されます（主にイーガー初期化中に行われます — [ブートストラップ](./bootstrap.md)を参照してください）：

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

必要なものだけを実装してください。フックを持たないプロバイダーも問題なく動作し、通常どおり構築・使用され、ライフサイクルコードは実行されません。

## 使い分けの指針 {#when-to-use-which}

- **`onInit`** — *コンストラクタの利用側*が依存する状態を生成する処理です。キャッシュのウォームアップ、スキーマの検証、デコーダーの事前コンパイルなどが該当します。自身に依存するサービスの `onInit` が完了する前に実行されます。
- **`onStart`** — 外部リソースを開く処理や、バックグラウンド処理を開始する処理です。データベース接続プール、Redis クライアント、スケジュール済みジョブの登録、ファイルウォッチャーなどが該当します。
- **`onStop`** — `onStart` で開いたリソースを閉じる処理です。処理中のタスクをドレインし、タイマーをキャンセルします。
- **`onDestroy`** — 最終クリーンアップです。バッファをフラッシュし、最後の状態をディスクに書き込みます。**ここでは新しい処理を開始しないでください。**

## フックのシグネチャ {#hook-signatures}

```typescript
import { Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';

@Service({ name: 'Users', version: '1.0.0' })
export class UsersService
  implements OnInit, OnStart, OnStop, OnDestroy
{
  async onInit(): Promise<void> {
    await this.cache.warm();
  }

  async onStart(): Promise<void> {
    await this.db.connect();
  }

  async onStop(): Promise<void> {
    await this.db.disconnect();
  }

  async onDestroy(): Promise<void> {
    await this.metricsBuffer.flush();
  }
}
```

4 つのメソッドはすべて `async` にできます。フレームワークは各メソッドを待機します。シグネチャは `() => void | Promise<void>` です。

## デコレーターによるフック指定 {#decorator-marked-hooks}

`OnInit` および `OnDestroy` に相当するデコレーターは、`@PostConstruct` と `@PreDestroy` です：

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

`@PostConstruct` は `OnInit.onInit()` と同等であり、`@PreDestroy` は `OnDestroy.onDestroy()` と同等です。`OnStart` と `OnStop` についてはインターフェース形式で実装してください。これらに対応するデコレーターはありませんが、これは意図的な設計です（起動と停止の境界は意味的に明確に異なるため、インターフェースによる選択を強制しています）。

## 依存関係順序の保証 {#dependency-order-guarantees}

次のような構成を例に考えます：

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

この場合のライフサイクル実行順序は次のとおりです：

| フェーズ | 実行順序 |
| ----------- | ----------------------------------------------------------------------- |
| `onInit` | `A`、次に `B` と `D` を並列実行、最後に `C` |
| `onStart` | `onInit` と同じ |
| `onStop` | `C`、次に `B` と `D` を並列実行、最後に `A` |
| `onDestroy` | 逆順（段階的コーディネーション — [シャットダウン](./shutdown.md)を参照） |

**保証：** コンストラクタが依存するすべてのプロバイダーの `onInit` が完了するまで、自身の `onInit` は呼び出されません。また、コンストラクタが依存するいずれのプロバイダーの `onStop` が呼び出されるよりも前に、自身の `onStop` が呼び出されます。

## 失敗時のセマンティクス {#failure-semantics}

- **`onInit` または `onStart` での失敗** — 起動が中止されます。すでに `onStart` を完了したモジュールは逆順で `onStop` によってロールバックされ、コンテナは破棄され、アプリは `Failed` 状態へ遷移し、`start()` は元のエラーで reject されます（モジュールでの失敗は、モジュール名および失敗したフェーズでラップされます）。
- **`onStop` での失敗** — シャットダウンは継続されます。失敗したプロバイダー名とともにエラーがログに記録され、次のプロバイダーの `onStop` が実行されます。`onStop` の失敗によって、他のプロバイダーが保持するリソースが取り残されるべきではありません。
- **`onDestroy` での失敗** — `onStop` と同様です。段階的シャットダウンにはハードタイムアウトが設定されています。詳細は[シャットダウン](./shutdown.md)を参照してください。

## アプリケーションレベルのライフサイクルフック {#application-level-lifecycle-hooks}

`IApplication` インターフェースでは、特定のプロバイダーに紐づかないアドホックなフック用のシンプルな登録メソッドも公開されています：

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

これらは、単一のモジュールに属さないアプリケーションレベルのセットアップ（サードパーティ SDK のバインドなど）に便利です。

## アンチパターン {#anti-patterns}

- **ライフサイクルフック内でのスリープループ。** `while (!this.ready) await sleep(100)` のようなコードを書いている場合、依存関係が逆転しています。準備完了状態を生成する対象をこのプロバイダーの依存関係にしてください。フレームワークが適切な順序で実行します。
- **`onInit` でのプロバイダー間の状態参照。** `onInit` 実行中に別のプロバイダーの状態を読み取ることは未定義の動作です。相手のプロバイダー自身の `onInit` がまだ完了していない可能性があります。プロバイダー間の状態を扱う必要がある場合は `onStart` を使用してください。
- **リトライ可能な条件での例外送出。** エラーをスローすると起動が中止されます。起動時にデータベースが一時的に利用できない場合は、プロセスをクラッシュさせるのではなく、`onStart` 内でバックオフ付きのリトライを行うようにしてください（`@omnitron-dev/titan/utils` の `computeBackoff` ヘルパーを使用します）。
- **スタンドアロンでのシャットダウン連携。** `Application` の外部でワーカーを実行する場合は、`@omnitron-dev/titan/lifecycle` の `LifecycleController` を直接使用してください。詳細は[グレースフルシャットダウン](./shutdown.md#standalone-lifecycle-controller)を参照してください。
- **`onStop` の実装忘れ。** `onStart` で開いたリソースは、すべて `onStop` で閉じる必要があります。フレームワークがファイルディスクリプタ、ソケット、タイマーハンドルを自動的に解放することはできません。
