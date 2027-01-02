---
sidebar_position: 9
id: "ja/omnitron/cluster"
slug: "/ja/docs/omnitron/cluster"
title: "クラスター + フリート"
description: "マルチノード構成の Omnitron — リーダー選出、状態レプリケーション、フリート操作。"
locale: "ja"
canonicalId: "omnitron/cluster"
canonicalSha256: "0362ccdfa3733a05"
---

# クラスター + フリート {#cluster-fleet}

複数ノードで Omnitron を実行する場合、**cluster**（リーダー選出、コントロールプレーンの整合性）と **fleet**（ノードインベントリ、ノード横断クエリ）という 2 つのサブシステムがノード間を調整します。

このページでは両方を解説します。シングルノードで運用している場合は読み飛ばして構いません。`cluster.enabled: true` を設定するかフリートノードを登録しない限り、これらは動作しません。

`apps/omnitron/src/cluster/` および `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` に基づいて検証されています。

owner、guardian、ノードトポロジ、および Console の用語を視覚的に理解するには、まず[アーキテクチャガイド](./architecture.md)をご覧ください。

## 2 つのロール、2 つのレイヤー {#two-roles-two-layers}

| レイヤー | 概念 | サービス ID |
| ----- | ------- | ---------- |
| Cluster | 少数のデーモン間でのリーダー / フォロワー構成 | `OmnitronCluster` |
| Fleet | ノードインベントリ、ノード横断のフリート操作 | `OmnitronFleet`, `OmnitronNodes` |
| State sync | デーモン間のバッチレプリケーション | `OmnitronSync` |

`role: master` のデーモンがコントロールプレーンとなります。`role: slave` のデーモンは自律的に動作し、`OmnitronSync` 経由で master へ同期します。オプションのクラスター調整は `OmnitronCluster` 経由で現在のデータベースリース保持者を監視するものであり、アプリケーションの所有権を自動的に移譲するものではありません。

## 用途別の使い分け {#when-to-use-what}

| 構成 | 使用する機能 |
| ----- | --- |
| 単一マシン、HA 不要 | どちらも不要 — デフォルトの `role: master`、クラスターなし |
| 複数マシン、リーダーの概念なし（各デーモンが独立） | Fleet — ノードを登録し、ノード横断でクエリを実行 |
| 共有された権限の監視を必要とする複数コントローラー | オプションの PostgreSQL リース調整（外部への作用には引き続き受信側フェンシングが必要） |
| 自律的なエッジが中央の master に同期するマルチリージョン構成 | Fleet + master-slave ロールパターン（クラスター不要） |

## PostgreSQL 権威型調整 {#postgresql-authoritative-coordination}

`LeaderElection` はオプションの `@omnitron-dev/titan-database/coordination` プロバイダーを使用するようになりました。`titan_database_leases` の行には、コントローラーの ID、プロセス生存期間ごとに発行される新しいインカーネーション（incarnation）、永続的な 10 進数エポック、および PostgreSQL によって計測される有効期限が記録されます。マイグレーション `016_cluster_lease` が Omnitron のマイグレーションファサードを通じてこのテーブルを作成します。プロバイダーは起動時にテーブルを作成しません。

これは従来のピア選出（peer-election）実装を置き換えるものです。`requestVote` および `leaderHeartbeat` は RPC メソッドではなくなりました。リモートの呼び出し元が自身をリーダーとして宣言したり、タームを変更したり、選出を抑制したりすることはできません。残りのすべてのクラスター RPC メソッドには認証された権限が必要です。

取得と更新は同期的にコミットされます。競合するノードは同じデータベース行を通じて直列化され、リースを解放しても削除されるのではなくエポックが保持されます。新しい所有者はより大きなエポックを受け取ります。期限切れの付与（grant）は更新できず、古い所有者は後継のリースを解放できません。10 進数文字列により、JavaScript の安全な整数範囲を超えるエポックも保持されます。

PostgreSQL が[競合を認識した挿入](https://www.postgresql.org/docs/current/sql-insert.html)、[行ロック](https://www.postgresql.org/docs/current/explicit-locking.html)、および[データベースクロック](https://www.postgresql.org/docs/current/functions-datetime.html)を提供します。すべての競合ノードは同一の書き込み可能なデータベースを使用する必要があり、そのリカバリ／フェイルオーバーポリシーはコミット済みのエポックを保持しなければなりません。これはデータベースをバックエンドとした調整であり、独立した Raft クォーラムやレプリケートされた Omnitron コマンドログではありません。

### 権限と作用のフェンシング {#authority-and-effect-fencing}

ワーカーは、コントローラーの Ed25519 署名を検証し、書き込み可能な PostgreSQL プライマリ上の現在のリースを読み取った後にのみ、マネージドスタックの停止を受け入れます。署名付きプランには、登録済みのクラスターとノード、ソースのプロジェクトとスタック、owner リビジョン、アプリケーション世代、イミュータブルなコンテナ ID、および有効期限がバインドされます。ワーカーは受け入れた最大のエポックを永続状態に記憶します。また、アプリケーションのシャットダウン、インフラストラクチャの退役、コンテナの削除の各段階の間で再度権限を確認します。リースが失われると、部分的な停止状態が残ることがあります。続行する前にノードごとの結果を確認し、現在のリーダーから新しいプランを取得してください。権限移譲前に受け入れられた作業は完了できます。到達不能なノードは未確認のままになります。

同一の PostgreSQL トランザクション内の作用には `PostgresLeaseStore.withLease` を使用してください。受信側プロトコルは `stack.stop` と `stack.resume-installed` をサポートしています。リカバリでは、最後のノード停止、アプリケーション世代、保持されたリリース、起動設定、および配置が新しい署名付き操作にバインドされます。各ノードは owner を開く前、および各起動をディスパッチする前にライブリースを確認します。すでに受け入れられた起動はリーダーシップの移譲をまたいで完了する場合がありますが、後続の起動には現在の権限が必要です。リカバリプランの受け入れウィンドウは 5 分間です。新規デプロイやインフラストラクチャのプロビジョニングには個別の受信側アダプターが必要です。[インストール済みアプリケーションの再開](./projects.md#resume-installed-applications)を参照してください。ステートフルなフェイルオーバーには、さらにデータサービス側で強制されるフェンスが必要です。[デリバリーゲート](./release-readiness.md)を参照してください。

コントローラーはデータベースリクエストの**前**からローカルの鮮度を制約しており、モノトニック時間とホストのサスペンド対策のウォールクロック有効期限ガードを使用します（また、リースを延長する前に `NodeLease.authorizeRenewal` を確認します）。遅延した応答によって新しいフルの生存期間が開始されることはありません。データベース障害、更新の失敗、または確認の期限切れが発生すると、コントローラーはフォロワーになります。シャットダウン後やオペレーターが要求したステップダウン後に、保留中のリクエストによって復帰することはありません。

### コントローラーまたはワーカーの登録 {#enroll-a-controller-or-worker}

共有の権限データベースに Omnitron マイグレーション `016_cluster_lease` を適用します。デーモンサービスの環境に `OMNITRON_CLUSTER_DATABASE_URL` を設定してください。コントローラーには `titan_database_leases` に対する `SELECT`、`INSERT`、`UPDATE` 権限を付与します。ワーカーには `SELECT` のみが必要です。リモート接続には `sslmode=verify-full` が必須です。確認応答済みのリース書き込みを保持するデータベースフェイルオーバーポリシーを使用してください。

インスタンス固有の `$OMNITRON_HOME/config.json` に以下のフィールドを設定します。参加者間で同じクラスター ID を使用し、インストールごとに一意で安定した受信側 ID を設定してください。各ターゲットに対応する `nodeId` をスタックトポロジに固定します。ノードのアドレスは、割り当てを受け入れた ID とは独立して変更できます。

```json
{
  "cluster": {
    "enabled": true,
    "clusterId": "west",
    "recipientId": "edge-01",
    "discovery": "postgres",
    "leaseTtlMs": 15000,
    "heartbeatInterval": 2000
  }
}
```

2 つのタイミングフィールドはオプションです。各リースは少なくとも 3 回分のハートビート間隔をカバーする必要があります。コントローラーは選出のためにローカルのフリート ID も必要とします。ワーカーの永続登録では、再起動時に設定が欠落していたり異なる ID が指定されたりすると拒否されます。通常の単一コントローラー構成のフリートでは、デフォルトの無効モードを使用できます。

## `OmnitronCluster` RPC サービス {#omnitroncluster-rpc-service}

| メソッド | 権限 | 効果 |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin またはコントロールプレーンサービス | 調整状態、権限の理由、エポック、観測されたリーダー、およびリースの鮮度 |
| `stepDown()` | administrator | ローカルで降格し、現在のエポックを解放して、再競合する前に 1 リース間隔待機する |
| `isLeader()` | viewer/operator/admin またはコントロールプレーンサービス | このコントローラーが現在、確認済みの新しい付与（grant）を保持しているかどうか |

```bash
omnitron cluster status
omnitron cluster step-down
```

ステータスには `coordination: 'postgres-lease'`、`authority`、`reason`、`leaseExpiresAt`、`leaseRemainingMs`、`effectFencing: 'recipient-required'`、およびこのバックエンドがサポートする受信側操作を示す `fencedOperations` が含まれます。自動化には `omnitron --json cluster status` を使用してください。`participant` はコントローラー、登録済みワーカー、スタンドアロンデーモンを区別します。ワーカーは登録済みの ID を報告します。診断サービスを持たないレガシーピアは不明な参加種別となり、CLI は非ゼロの終了ステータスを返します。リカバリのプリフライトチェックでは、プロセス所有者のケイパビリティと保持された証跡を個別に検査します。`term` は 10 進数エポック文字列、または権限が観測されていない場合は `null` です。期限切れの観測には `leaderId` が含まれません。従来の `votedFor` フィールドは削除されました。CLI は Console のノード診断に返されるものと同じ権限と理由を報告します。

リースの解放を確認できない場合、ステップダウンは失敗を報告します。ローカルコントローラーは降格されたままとなり、データベースリースは通常通り期限切れになります。別のコントローラーがすでに引き継いだと主張することはありません。また、プロセスのシャットダウン時には、権限を解放する前に保留中の取得／更新結果が無効化されます。

### アップグレード境界 {#upgrade-boundary}

バックエンドを置き換える前に、追加のスキーマ拡張を準備し、検証済みのロールバックアーティファクトを保持してください。既存の master/slave プロセスではクラスター調整を有効にする必要はありません。有効化されたコントロールプレーン内で、従来のピア選出コントローラーとリースコントローラーを混在させないでください。新しい調整モードを導入する前に、すべての参加者で従来の選出を無効化してください。この変更だけでは、実行中のワークロードが移行されることも、ステートフルなフェイルオーバーの安全性が証明されることもありません。

## 設定同期 — `ConfigSyncService` {#config-sync--configsyncservice}

コントローラー上でクラスターの起動が成功すると、デーモンは設定ハッシュトラッカーを作成します。このトラッカーは比較および同期ヘルパーを公開します。コントローラー間でのエコシステムファイルの自動配布はデーモン起動に組み込まれていません。レビュー済みの宣言は各コントローラーに個別にプロビジョニングしてください。

## `OmnitronFleet` RPC サービス — ノードインベントリ {#omnitronfleet-rpc-service--node-inventory}

クラスターとは別の概念です。フリートは登録済みノードの任意の集合であり、リーダー選出を必要としません。

| メソッド | 権限 | 効果 |
| ------ | ---- | ------ |
| `listNodes()` | viewer | 登録済みのすべてのフリートノード |
| `getNode({nodeId})` | viewer | ID 指定による単一ノードの取得 |
| `getSummary()` | viewer | 集計されたヘルス状態、カウント |
| `registerNode(registration)` | operator | フリートにノードを追加 |
| `removeNode({nodeId})` | operator | 削除 |
| `setRole({nodeId, role})` | operator | 昇格 / 降格 |
| `drainNode({nodeId})` | operator | エンドポイントの配置保留（`{ success, drainRevision }`）を設定。実行中のプロセスは稼働したまま |
| `resumeNode({nodeId, drainRevision})` | operator | ノードのハートビートが新しく（`<= 30s`）、かつ `drainRevision` が一致する場合に配置保留を解除 |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | オフラインノードの配置保留を解除し、オフラインとしてマーク |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:             string;
  hostname:       string;
  address:        string;
  port:           number;
  role:           'leader' | 'follower' | 'candidate' | 'database' | 'cache' | 'gateway' | 'worker';
  status:         'online' | 'offline' | 'draining' | 'joining';
  lastHeartbeat:  string | null;
  heartbeatFresh: boolean;
  drainRevision:  string | null;
  metadata:       Record<string, unknown> | null;
  apps?:          string[];
  createdAt:      string;
}
```

`FleetSummary` はオンライン／オフラインのカウントと並んで `drainingNodes` も報告します。ドレイン（draining）を行うと、その正確なエンドポイント（大文字・小文字を区別しない `host` + `port`）に受け入れ保留が設定されるため、新規の配置ではそのエンドポイントがスキップされ、実行中のワークロードは明示的に移行または停止されるまでオンラインのまま維持されます。

### フリートの生存確認 {#fleet-liveness}

master スケジューラーは、設定されたヘルスチェック間隔で自身の登録行を更新します。リモートのヘルス状態および接続性は、登録済みノードに対するチェックと認証済みのメッシュ観測から取得されます。呼び出し元がノード ID を指定して任意のノードの生存状態を更新することはできません。

フリートのオフライン検出のしきい値は `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`（デフォルト `90_000 ms`）によって制御されます。

## `OmnitronNodes` — 拡張ノード管理 {#omnitronnodes--extended-node-management}

フリートサービスがライブレジストリを保持するのに対し、`OmnitronNodes` は**登録済みインベントリ**（宣言されたノード、SSH 認証情報、ヘルス履歴）を保持します。両者には重なる部分もありますが、異なる目的を果たします。

主なメソッドカテゴリ：

- **インベントリ**: `listNodes`, `getNode`, `addNode`,
  `updateNode`, `removeNode`。
- **接続性**: `checkNodeStatus`, `checkAllNodes`,
  `triggerNodeCheck`。
- **履歴**: `getCheckHistory`, `getUptimeBar`,
  `getNodeHealthSummaries`。
- **SSH**: `listSshKeys`。
- **チェック設定**: `getCheckConfig`, `setCheckConfig`
  （ping / SSH / omnitron のタイムアウト）。
- **Linux ロールアウトおよび登録（admin）**: `inspectUserEnrollment`,
  `completeSystemReceiver`, `sealSystemPreparation`、およびデリバリー、
  プレビュー、トランジション、ユーザーペア操作（合計 56 のパブリックメソッド）。

### アップタイムバー {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` は時間セグメントごとのバケットに集計されたヘルス履歴を返します。Web アプリはこれを緑／黄／赤の稼働状況バーの表示に使用します。

| パラメータ | デフォルト（RPC メソッド） |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000`（1 バケットあたり 5 分） |

各バケットは ping / omnitron の稼働率を `0.0–1.0` の割合として報告します。（デーモンのヘルスモニターワーカーはより長い保持期間 — `retentionDays: 90`、`uptimeIntervalMs: 86_400_000` — を保持しますが、これらはチェック結果の保存を制御するものであり、このメソッドのデフォルトのウィンドウ分割を制御するものではありません。）

## 状態同期 — `OmnitronSync` サービス {#state-sync--omnitronsync-service}

マスター・スレーブ間のレプリケーション機構です。スレーブはメトリクス、ログ、トレース、アラートイベントをローカルに収集します。マスターは認証済みの Netron 接続経由で 15 秒ごとにバッチをプルして取り込み、受理済み・重複・明示的に破棄された ID に対して確認応答を返します。失敗したエントリは保留のまま残ります。

| メソッド | 効果 |
| ------ | ------ |
| `drainBuffer({limit?})` | スレーブ側: 定期同期を待たずに保留中のデータをプルします |
| `ackDrained({ids, receipt?})` | ID をアトミックに解放し、コミット済み・破棄済み・未検証の結果を記録します |
| `getSyncStatus()` | 計測されたキューのバイト数と経過時間、永続的な受信確認履歴、連続した進捗状況、および記録された欠損を返します |

保持されている履歴については、[コントローラーの照合](#reconcile-historical-metric-receipts)を通じて `readUnverifiedMetrics` と `acknowledgeReconciliation` を使用してください。
マシン専用メソッドの `issueAlertDrill` および `inspectAlertDrill` は、[アラート配信訓練](./observability.md#alert-drill)のワーカー側の処理を提供します。

### 接続クレデンシャル {#connection-credentials}

登録済みノードに対して、コントローラーは常にデーモンへの Xec SSH トンネルを開き、数値ループバックリスナーにのみ Bearer トークンを提示します。到達可能なパブリック TCP ポートのみでは、生存確認（liveness probe）しか許可されません。組み込みのメッシュダイヤラーは、各ノードに対して有効期限 5 分間の `service_role` クレデンシャルを発行します。このクレデンシャルは、有効期限の 30 秒前に同じ Netron ピア上で更新され、同時呼び出しやハートビート読み取りを統合します。SSH トンネルおよび実行中の操作はそのまま維持されます。ノード側は、すべての呼び出しごとに署名付き ID とその有効期限を個別に検証します。

クレデンシャルの更新には 10 秒の期限があります。更新に失敗すると待機中の操作のディスパッチが停止され、新しいクレデンシャルで再接続されますが、アプリケーションの変更操作（mutation）が再実行されることはありません。署名が拒否された場合はキャッシュされたノード署名シークレットがクリアされますが、トランスポートのタイムアウトではシークレットが誤っているとはみなされません。メッシュステータスは、クレデンシャル本体を含めずに `credentialExpiresAt`、`credentialRefreshedAt`、および `lastCredentialError` を公開します。CLI と Console は、期限切れの ID と健全な認証済み接続を区別して表示します。

呼び出しごとのトークン有効期限を導入する際は、ノードよりも先にマスターを更新してください。古いマスターは許可されたピアの ID を更新できません。カスタムダイヤラーでは `refreshCredential` と `expiresAt` を提供でき、更新不可能なクレデンシャルの場合は有効期限切れ後に新しい接続が必要になります。通常の非認証接続では生存確認は可能ですが、レプリケーションは実行できません。

メッシュ認証では、リモートデーモンが有限の有効期限を持つ `service_role` プリンシパルを確認する必要があります。ping は到達可能性を証明するだけです。アドミッションのためのリリースバージョンの読み取り、アウトボックスのポーリング、コマンドの発行はすべて認証済みピアを必要とします。同じデーモンアドレスを指す複数の登録済みノード ID が存在する場合、登録の曖昧さが解消されるまでそのアドレスは制御不能な状態になります。

スタックのデプロイでは、メッシュと同じ登録済みデーモンホスト、ポート、およびオプションのノード ID が使用されます。レジストリまたはトラストストアで障害が発生すると、SSH ディスパッチの前にデプロイが停止します。

SSH ブートストラップでは、ホストフィンガープリントを承認する前に、観測されたフィンガープリントを独立して信頼できるコピーと比較してください。自動化処理では、正確なホスト、SSH ポート、およびユーザーに対して登録済みのピンが使用されます。ピンがない場合、Xec はコントローラーアカウントの `known_hosts` に一致する既存エントリが存在することを要求します。新しいマシンがクレデンシャルを受け取るには、事前に明示的な信頼の決定が必要です。[ホスト鍵を検査して承認してください。](./terminal.md#verify-the-host-before-connecting)

### 同期設定 — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

**結果整合性（eventually consistent）**のあるレプリケーション向けに設計されています。
- スレーブは、有効化されたデータカテゴリを `synchronous=FULL` を指定したローカルの SQLite WAL にバッファリングします。設定されたバイト上限に達すると、最も古い未配信エントリがエビクト（削除）される場合があり、これらの欠損は記録されます。
- 認証済みの再接続後、マスターのプル処理が再開されます。失敗したエントリはバッファに保持されたままになります。
- 接続のリトライには指数バックオフが使用され、アプリケーションプロセスは独立して動作を継続します。
- べき等なバッチ処理のため、安全にリトライできます。
- 競合解決: 設定についてはマスターのタイムスタンプが優先され、スレーブのデータは追記専用（append-only）となります。

### 同期フロー {#sync-flow}

```mermaid
sequenceDiagram
  participant Slave
  participant Buffer as Slave buffer
  participant Master

  loop continuously
    Slave->>Buffer: append metric/log/trace/alert
  end
  loop master heartbeat (15s default)
    Master->>Slave: drainBuffer({limit: 1000})
    Slave->>Buffer: read pending entries
    Slave-->>Master: batch (entries remain pending)
    Master->>Master: ingest with deduplication
    alt confirmed outcome
      Master->>Slave: ackDrained({ids, receipt})
      Slave->>Buffer: acknowledge confirmed IDs
    else failure
      Master->>Master: retain diagnostic cause<br/>retry later
    end
  end
```

マスターがオフラインの場合でも、スレーブアプリケーションは独立して動作を継続します。レプリケーションは設定されたバッファ上限までデータを保持します。マスターが復旧すると、後続のスイープ処理で保留中のデータがドレインされます。また、欠損が発生した場合はその証跡もステータスに保持されます。

### 接続、バックログ、配信状況を個別に読み取る {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` と Console のノード詳細画面は、ブラウザでも安全に利用できる `@omnitron-dev/omnitron/sync-reading` エントリーポイントを通じて同じ解釈を使用します。

```typescript
import {
  PULL_OVERDUE_MS,
  syncFinding,
  inSync,
  syncSeverity,
  syncWords,
  syncProgressWords,
  historyWords,
  meshReading,
} from '@omnitron-dev/omnitron/sync-reading';
import type { IMeshNodeStatus } from '@omnitron-dev/omnitron/dto/services';

export function summarizeNodeSync(mesh: IMeshNodeStatus) {
  const reading = meshReading(mesh);
  const finding = mesh.syncStatus ? syncFinding(mesh.syncStatus) : null;
  return {
    overdueMs: PULL_OVERDUE_MS, // 60_000 ms (four missed default 15s sweeps)
    connection: reading.connection,
    replication: reading.replication,
    healthy: finding ? inSync(finding) : false,
    severity: finding ? syncSeverity(finding) : 'warning',
    summary: finding ? syncWords(finding) : reading.replication,
    frontier: finding?.evidence ? syncProgressWords(finding.evidence) : null,
    history: finding?.history?.map(historyWords) ?? [],
  };
}
```

RPC チャネルが接続されていることは到達可能性を証明するものであり、レプリケーションの完了を証明するものではありません。マスターが進捗を報告するには、最新のステータスが必要です。キューが空の場合はドレイン済み（drained）、直近の確認応答がありキューの滞留時間が短い場合は追従中（keeping up）となります。古い保留データがある場合はキャッチアップ中（catching up）、直近の確認応答がないキューは遅延中（behind）と判定されます。経過時間はソースノード上で計測されるため、ホスト間の時刻ずれによって誤った遅延が生じることはありません。

新しいノードは正確な UTF-8 ペイロードバイト数を報告します。`bufferSize` は保留中のペイロードを対象とし、`retainedBufferSize` には保持期限待ちの解放済みエントリも含まれます。いずれも SQLite 本体、インデックス、または WAL のファイルシステム上のサイズではありません。トランザクショナルなトリガーとインデックス付きシークによって維持されるシングルトンにより、ポーリングのたびにキュー全体をスキャンすることなくステータスを取得できます。レガシースキーマでは計測ベースのフォールバックが使用されます。

オプションの `evidence` オブジェクトは、デーモンの置き換えや通常の保持期限処理を経ても維持されます。

| フィールド | 意味 |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | 記録された履歴の範囲です。これより前のデータについては保証されません |
| `producedThrough` | このバッファ内で生成された最大のローカルシーケンス番号です |
| `releasedThrough` | 保留中でなくなった連続シーケンス番号です。破棄またはエビクトされたエントリを含む場合があります |
| `committedThrough` | `firstTrackedId` から連続して永続的なペイロード受信確認が得られた位置です。保留中・未検証・欠損のエントリで停止します |
| `committedRows` | 初回のデータベースコミット、または後続のペイロードに紐づく照合によって確認されたエントリ数です |
| `discardedRows` | 拒否の記録後に解放された、恒久的に拒否されたエントリ数です |
| `unverifiedRows` | 永続的なペイロード証明を持たずに解放されたエントリ数です |
| `evictedRows` | ローカルバッファ上限により削除された未配信エントリ数です |
| `lastCommittedAt`, `lastLossAt` | 確定したコミットおよび既知の欠損に関する永続化タイムスタンプです |
| `reconciliation` | 後続の `verifiedRows`、`restoredRows`、`lastReconciledAt`、および証明スコープ（`master` または `source`）です |

`unverifiedRows` が 0 件という数値は、`firstTrackedId` 以降のこの記録済みエポックを対象としています。古いバッファ行は、受信側が受信確認アカウンティング導入前のバージョンであったため `syncOutcome = NULL` になっている場合があります。この値の欠如は永続化も欠損も証明するものではなく、この照合フロンティアの範囲外にあるため、暗黙的に証明済みとみなされることはありません。

これらのシーケンスフィールドは整数精度を保つために文字列として扱われます。最初に追跡されたエントリより前のフロンティアは、連続した受信確認がまだ証明されていないことを意味します。各カウンターは指定された追跡エポックに適用されます。キューが空になっても欠損の記録は可視のまま残り、再起動や保持期限処理によって消去されてはなりません。

マスターは、各受信確認の結果をデータと同じトランザクション内で永続化します。応答の欠損やバッチの再送が発生してもその結果は保持され、以前に破棄されたエントリが重複コミットになることはありません。破棄の記録に失敗した場合、ソース側はそのエントリを保留のまま維持します。マイグレーション `015_persistent_metrics` 以降、メトリクスも同じトランザクション内で Titan の PostgreSQL アダプター経由で書き込まれます。したがって、成功した受信確認は、ペイロードとその台帳エントリの両方がコミットされたことを証明します。元の計測タイムスタンプおよび認証済みソースノードも保持されます。

更新されたスレーブデーモンでは、Titan の SQLite アダプターがチャート履歴とレプリケーションアウトボックスを単一トランザクションで書き込みます。アウトボックスへの書き込みに失敗した場合は両方がロールバックされ、同じサンプル ID でのリトライによって重複がキューに積まれることはありません。これにより、遅延したサンプルを取りこぼす可能性があったポーリングウォーターマーク方式が置き換えられました。チャートの保持期限処理によって未配信のアウトボックスエントリが削除されることはありません。

過去の `unverifiedRows` はアップグレードによって自動的に昇格されるわけではありません。古いインメモリ宛先では、元のサンプルを永続化せずに値を受信していた可能性があります。古いノードでも新しい永続的受信確認をすぐに受け取ることはできますが、アトミックなローカルアウトボックスを利用するにはノード自身のバックエンド更新が必要です。バッファ上限および既知の欠損カウンターは引き続き適用されます。詳細は[メトリクス永続化の診断](./observability.md#metric-persistence-and-confirmation)を参照してください。

### 過去のメトリクス受信確認の照合 {#reconcile-historical-metric-receipts}

保持されている解放済みメトリクスエントリを検査するには、`omnitron --json node reconcile <node>` を使用します。特定された履歴を修復したい場合は `--restore` を追加してください。ページはエントリ数とバイト数で上限が設定され、ソースのエポックおよびフロンティアを固定したうえでキーセットカーソルを返します。通常の収集およびレプリケーションはこれとは独立して継続されます。

サンプルが一致とみなされるのは、メトリクス名、アプリケーション、ソースノード、ラベル、元のタイムスタンプ、および値がすべて一致する場合のみです。リサンプリングされたチャートは正確なソースサンプルではありません。異なる内容で同じ ID を再利用するとトランザクションが失敗します。欠落した履歴は、通常の取り込みと同じ安定したサンプル ID および Titan PostgreSQL アダプターを使用して復元されます。古いデータポイントを復元しても、最新のゲージ値が上書きされることはありません。

マスターの `sync_reconciliations` ジャーナルには、新しい `present` または `restored` の証明、ペイロードハッシュ、サンプル ID、ソースエポック、元の台帳結果、受信確認 ID、および検証時刻が記録されます。復元されたサンプル、証明、およびサマリーカウンターはまとめてコミットされます。元の `sync_ingested` の記録も保持されます。現時点で修復を行ったとしても、レガシーの受信側が最初の配信時にデータをコミットしていたことを証明するわけではありません。

ソース側では、証明が現在も保持されている不変のペイロードおよびエポックと一致している必要があります。ソースのジャーナル、`unverifiedRows` のデクリメント、および `committedRows` のインクリメントは、単一の SQLite WAL/FULL トランザクションでコミットされます。この確認応答では、ソースのスナップショットを読み取る前に SQLite のライターを予約するため、並行するライブ取り込みによって遅延読み取りから書き込みへの昇格が無効化されることはありません。元の `syncOutcome` と `syncedAt` は変更されません。重複したページ処理や応答の欠損によって、同じエントリが二重にカウントまたは復元されることはありません。失敗した場合は同じカーソルでリトライしてください。キューのリセットやデータベースのリストアは不要です。他のカテゴリ、パージ済みのペイロード、拒否されたエントリ、内容が競合するエントリ、および別のエポックのデータは、このメトリクス復旧パスでは証明できません。

オプションのジャーナルは、Titan/Kysera 経由でパブリックな Omnitron マイグレーションランナーを使用し、チェックサム付きの独自の `sync_reconciliation_migrations` 履歴を持ちます。これにより 2 つのテーブルが追加されますが、コアレジストリは変更されません。同じコードでビルドされたレビュー済みワーカーを使用すれば、アプリケーションの所有権やサービスユニットを変更することなく、実行中のデーモンと並行して古いノードを照合できます。ワーカーをピン留めして検証し、ノード既存のネイティブ依存関係を使用し、まず古いランタイムでデータベースを再度開けることをテストしてください。通常の CLI は RPC を使用し、暗黙的にワーカーをインストールすることはありません。

復元処理は `monitoring.metrics.historyMaxAge` に従うため、すでにコミット済みで保持期限後に削除されたデータが暗黙的に復活することはありません。証明は過去のコミットを記録するものであり、無期限のペイロード保持やレプリカ・バックアップの可用性を保証するものではありません。証明ジャーナルは、チャートやキューの保持期限とは独立してハッシュと ID のみを保持し、完全なペイロードは保持しません。未解決の過去のギャップや記録された欠損が残っている間、連続フロンティアは保守的に扱われ、以前の境界にとどまることがあります。すべてのギャップが解消され、既知の欠損がなくなった場合にのみ、その不確実性を超えて前進します。CLI と Console は検証済み・復元済みの件数を未解決の履歴と区別して表示し、読み取り不可能な証明ジャーナルは明示的な診断エラーとして扱われます。

### 配信レシート以前の履歴 {#history-before-delivery-receipts}

`firstTrackedId` より前のデータには、元の永続的な配信証明がありません。通常の `node reconcile` コマンドは、意図的に追跡対象の境界（フロンティア）内に留まります。別途実施する保持履歴の監査により、元の主張を書き換えたりその境界を過去に巻き戻したりすることなく、現在存在するデータを確定できます。

レガシー履歴を復旧する際は、次の順序で進めてください。

1. キューの保持期間によってさらなる証拠が失われる前に、元のノード上で整合性のある SQLite スナップショットを保全します。古いスナップショットと PostgreSQL のバックアップを棚卸しし、検証用データベースや合成されたスモークテストのレコードは除外します。
2. 重複するソース ID を完全な内容と照合して検証します。元のバッファシーケンスまたはログ UUID に基づいて、繰り返されたスナップショットを統合します。ソースファイルのハッシュ値、正確な時間範囲、行数、および欠落しているシーケンス範囲を記録します。
3. 境界付きのページを送信先と照合して検査します。メトリクスは、元の名前、値、タイムスタンプ、および正規化されたラベルと一致している必要があります。リサンプリングされたゲージは元の測定値ではありません。古い SQLite ログは送信時のマイクロ秒シーケンスではなくミリ秒を保持していたため、すべての構造化フィールドおよび同一レコードの数を含め、保持されている精度で比較します。
4. 欠落している適格なレコードのみを復元します。`reconcileHistoryPage` は Titan の PostgreSQL トランザクションアダプタを使用します。ペイロード、ページ証明、および進捗カウンターは、永続的な PostgreSQL 設定とともにまとめてコミットされます。レビュー済みのメンテナンスワーカー内では、認証済みトランスポート、ネイティブランタイム、およびメモリ／ページ予算を明示的に維持してください。デーモンがこれらを暗黙的にインストールしたり実行したりすることはありません。
5. 復旧後に読み取り専用の内容比較を再度実行します。未解決の範囲や精度の制限事項を含め、スナップショットと監査レポートを保全します。

生ファイルから、データベースのスナップショットには存在しない追加のイベントを補える場合があります。アクティブなファイルの固定バイト範囲を含め、元のファイルをホスト上に保全してください。信頼できる絶対タイムスタンプと曖昧さのないイベント ID を持つレコードのみをインポートします。挿入する前に、完全な構造化内容と既存イベントの時刻・メッセージの両方を確認してください。メタデータの不一致は明示的な未解決ケースであり、重複の追加や古い行の上書きを許可するものではありません。日付のない行や不完全な複数行レコードはアーカイブのまま保持します。物理行数は失われたイベント数ではありません。

時刻／メッセージの衝突は、追加の ID 証拠がある場合にのみ解決できます。たとえば、隣接する 2 つのライフサイクルレコードが、同じミリ秒に異なる `workerId` 値を記録している場合があります。それらを 2 つのイベントとして扱う前に、元の行、ハッシュ値、および保存されているすべてのフィールドを比較してください。メタデータ値が異なるというだけでは、イベントが欠落しているのか、同じイベントが変換されたのかを判断することはできません。

レビュー済みの復旧は、`resolvesGap`（`sourceId`、`gapIndex`、`historyGapDigest` 由来の `gapDigest`、`evidenceDigest`、および簡潔な `explanation`）を持つ新しい `HistoryManifest` として記録します。参照先は、同一ノードおよび同一カテゴリ上で既に検証済みのソースと一致し、新しいソースの期待件数と等しい正の既知ギャップ件数を持っている必要があります。元のマニフェストとページ証明は変更されません。不明な件数、変更されたフィンガープリント、競合する復旧、および期限切れレコードではギャップを閉じることができません。期待されるすべての行と正しいハッシュチェーンを備えた最終トランザクションのみが、個別の復旧証明を公開します。これらはレビュー済みのメンテナンス操作であり、任意の解決フラグを受け付ける新しい RPC ではありません。

`sync_history_sources` は不変のマニフェストと進捗を保存し、`sync_history_pages` は順序付けられたページハッシュとコミット結果を保存します。これらの個別のチェックサム付きマイグレーション履歴には、Omnitron/Titan/Kysera ランナーが使用されます。ページはハッシュチェーンを形成し、その最終ダイジェストと総行数はソースマニフェストと一致しなければなりません。応答が失われた場合は同じページをリプレイできますが、データの変更、チェーンの破損、または ID の競合があるとトランザクションは失敗します。部分的なインポートは明示的に部分的な状態のまま残ります。通常のインジェスト、ライブゲージ、ソースカウンター、およびアプリケーションの所有権は影響を受けません。

カバレッジは `omnitron node check <node>` で検査するか、Console のノード診断で **History before receipts · coverage and gaps** を展開して確認します。どちらも同じ `history` DTO（ソースの時間範囲、確認済み／期待行数、存在／復元件数、検証時刻、保持されたタイムスタンプ精度、および明示的なギャップ）を読み取ります。復旧されたギャップには、その説明、検証時刻、および個別のソース ID が `resolved` の下に表示されます。未解決のギャップはそのまま表示され続けます。検証済みのソース範囲は、それ以前の履歴を証明するものではありません。欠落行数が不明なものは不明のまま維持され、空のキューによってゼロに変わることはありません。

修復中は、設定された保持ポリシーを尊重してください。メトリクス復旧は、履歴保持期間を超えるポイントを拒否します。選択されたログ保持期間外の欠落ログは `expiredRows` としてカウントされ、保全されたソースアーカイブに残ります。再びプルーニングされるためだけに再挿入されることはありません。コミット証明は特定の時点における監査を記述するものであり、すべてのペイロードの永続的な保持を保証するものではありません。データベースのバックアップを使用すれば、ライブテーブルに 2 つ目のコピーを作成することなく、既存のログ UUID とその完全な内容を独立して証明できます。

### 再現可能なネイティブノードバンドル {#reproducible-native-node-bundles}

ネイティブデーモンのアップデートは、実行中のバージョンの隣に準備します。`package-lock.json` を含むバンドルは `npm ci --omit=dev` でインストールされ、インストーラーは候補ディレクトリを公開する前にそのロックファイルへのあらゆる変更を拒否します。ロックファイルを含まない古いバンドルは従来のインストールパスを維持しますが、推移的依存関係のバージョンは固定されません。再現可能なフリートロールアウトを準備する際は、ロックファイルを含めて検証してください。

インストールとアクティベーションは分離されています。インストールではアーカイブのハッシュを検証し、新しい兄弟ディレクトリへインストールして CLI を実行し、得られた依存関係ツリーを記録します。そのバージョンを再利用する場合は、完全なインストールレシートを検証します。実行中のリリースをインプレースで修復することはありません。ネイティブ依存関係は、ターゲットの OS、アーキテクチャ、および Node ランタイムに対してビルドおよびテストする必要があります。macOS 向けの固定ランタイムは Linux バンドルではありません。

アプリケーションプロセスを依然として所有しているデーモンを完全にノードアップデートするには、制御された再起動が必要です。まず、稼働中および停止中のアプリケーションの正確なインベントリ、プロジェクトの起動ポリシー、現在のフレームワークバージョン、サービスユニット、プライベート状態、およびレプリケーションキューを取得します。各アプリケーションは、依存関係が独立していることを宣言するか、可逆的なフレームワークバインディング契約を提供する必要があります。メンテナンスの前に、分離されたコピー上で候補のバインディングと以前のバインディングの復元の両方を検証してください。ロールバック中はアプリケーションのリリース、認証情報、およびデータを保全してください。バックアップ後に収集されたエントリを古いレプリケーションデータベースで上書き復元してはなりません。

アクティベーションの前に、Omnitron は以前にオンラインだったアプリケーションのディスク上のブートストラップ宣言を、候補の分離リーダー、サービング用 Node 実行ファイル、プリロード引数、作業ディレクトリ、およびプライベート環境を用いて読み取ります。読み取りに失敗した場合、プロセスが停止されたり依存関係が再バインドされたりする前に遷移を拒否し、CLI と Console は同じアップグレード失敗を受け取ります。環境変数はノード上に留まり、インベントリや復旧レシートには書き込まれません。同一のブートストラップパスは一度だけチェックされ、オフラインのアプリケーションはインポートされず、クラシックアプリケーションは引き続きそのバインディング契約とヘルス契約によって保護されます。読み取り全体の制限時間は 2 分間です。これは現在のアプリケーションバインディングに対してローダーを検証するものであり、分離されたコピー上で候補のバインディングをテストする代わりにはなりません。

宣言の読み取りでは、すべてのワーカーモジュールがインポートされるわけではありません。分離された、またはピン留めされたアプリケーションランタイムを切り替える前に、完全な物理 npm 依存関係グラフ、パッケージハッシュ、およびネイティブアドオンを検証してください。`process`、`buffer`、または `events` として宣言された依存関係は、Node に同名の組み込みモジュールがある場合でも npm パッケージです。組み込みモジュールで代用したマニフェストはハッシュチェックを通過する可能性がありますが、`process/` のようなインポートで失敗します。各登録の検証ツールと依存関係スナップショットを成果物とともに保管し、不完全なスナップショットはアプリケーションを停止する前に拒否してください。

ノードは 1 台ずつ更新してください。次のノードに進む前に、以前に稼働していたすべてのアプリケーションのヘルス状態、RPC 認証、およびレプリケーションの進捗を検証します。デーモンが稼働しているだけでは、このチェックを満たしたことにはなりません。[バックエンドのハンドオフワークフロー](./backend-handoff.md)は、別途準備された常駐オーナーへの移行後にのみ利用可能になります。通常のバンドルアップグレードによってプロセスの所有権やシステムアカウントが暗黙的に変更されることはありません。

### ローリングアップグレードとデータベースの置き換え {#rolling-upgrades-and-database-replacement}

マスターとノードは独立してアップグレードします。新しいマスターは `committedIds` と `discardedIds` を含むバージョン付きレシートを添付します。古いノードはこの追加フィールドを無視します。新しいノードは古い確認応答も引き続き受け付け、未検証として記録します。カスタムレシーバーへのプッシュのみを行うワーカーは、コントローラーをアップグレードする前に認証済みプルをサポートする必要があります。ロールアウトを進める前に、最新のメッシュ状態と新しいレシートを確認してください。

SQLite マイグレーションの間も、既存の保留中 ID は変更されません。新しく追加されるエントリは、ワイヤ上で永続的なランダムバッファエポックとシーケンスを使用します。そのため、新しいローカルデータベースがマスター台帳内の以前のデータベースの ID と衝突することはありません。別のエポックからのレシートは拒否されます。データベーススナップショットの復元は、新しいデータベースの作成と同等ではありません。状態全体をまとめて復元し、マスターとリプレイを調整してください。テーブルを手動でコピーしたりシーケンスをリセットしたりしないでください。

SQLite の証拠記録には、Titan と Kysera に支えられた公開 Omnitron マイグレーションランナーが使用されます。スキーマ変更とマイグレーション履歴は一緒にコミットされます。マイグレーションは追加的であり、破壊的な自動ロールバックはありません。古いマスターでも新しいノードのバッチを確認応答できますが、そのレシートは未検証のままとなります。ノードがエポック修飾 ID の出力を開始した後にバイナリをダウングレードするには、明示的な互換性プランが必要です。古いプロデューサーは数値 ID に戻ってしまい、保留中のエントリを別の台帳キーで再送信する可能性があるためです。バックエンド互換性チェックは、マスターとローカルノードの両方のマイグレーションレジストリをカバーします。マスターマイグレーション `014_replication_receipts` は、以前の破棄を確実に推測できないため、過去の履歴結果を未検証としてマークします。重複排除台帳には保持期間ウィンドウがあり、無制限の exactly-once アーカイブではありません。

## Linux システム更新の配信 {#linux-system-delivery}

登録済みの Linux ホストでは、現在のサービスを稼働させたまま、適格性確認済みのオペレーターとホストプランを受信できます。配信と有効化は別個の承認として扱ってください。管理者アカウントを使用し、各ホストの元の受信トレイ ID、マニフェストダイジェスト、およびレビューを保持してください。

| ステージ | コマンド | 保持すべき証跡 |
| --- | --- | --- |
| ホストの特定 | `omnitron fleet rollout delivery-recipient <node>` | 固定された管理登録情報。ノードへ接続せずにコントローラーのレコードを読み取ります。 |
| レシーバーアーカイブの受け入れ | `omnitron fleet rollout import-receiver-catalog <directory>` | 元のアーカイブに対するローカルカタログのレビューと、独立した適格性確認の証明。 |
| レシーバーのバインド | `omnitron fleet rollout import-receiver <binding>` | 選択した受信者用のローカル受信トレイ ID とマニフェスト。 |
| レシーバーのインストール | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` はダイジェストを返します。`install` と `inspect` には、そのダイジェストと元のマニフェストが必要です。転送前および展開後のボリューム予算は、`runtimeReserveBytes`（容量の 1/64、1〜8 GiB）に加えて、アーカイブ、ベリファイア、ソース、コピー、および丸め分を `/root` と `/root/.omnitron-maintenance/runtime/releases` に確保します（完全なボリューム読み取り値が存在する場合、不足による拒否時にはロールごとの正確なバイト不足分が付加されます）。確認済みのコピー前予約拒否は `runtime-copy-refused`（`copy-refused.json`、監査 `refused-before-copy`）を記録します。結果不明の空きスロットは `passive-receiver-vacancy`（`replayAuthorized: false`）を記録します。未解決のパッシブレシーバーを元のインストールを再実行せずに完了するには、独立したインストール済みインスペクターを使用して `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...` を実行します。パッシブレシーバーのアップロードを廃止すると永続的な `upload-retired.json` レシートが記録されるため、後続のカタログステージングでは通常のカタログ転送へフォールバックする前に廃止済みスロットに対してのみ `verify-tree` を実行します。インストールを行っても、ランタイム選択は変更されません。 |
| オペレーターまたはプランのインポート | `omnitron fleet rollout delivery-import <binding>` | 配信ごとに個別のローカル受信トレイとマニフェスト。 |
| 入力の配信 | `omnitron fleet rollout delivery <operation> <inboxId>` | `review` で取得した受信者ダイジェストを保持してください。これは `operator` または `plan`、および後続の `inbox-status` や `inspect` で使用します。カーネルカタログのステージング（`stageCatalogRuntime`）は、同一バイトを再アップロードすることなく、検証済みパッシブレシーバーが保持している `runtime.tgz` を標準入力経由で再利用します。 |
| 切り替えのレビュー | `omnitron fleet rollout system-transition prepare <inboxId>` | **プラン**受信トレイ、そのマニフェスト、受信者レビュー、およびネイティブ選択リビジョンを使用します。承認する前に、返されたスタック、アプリケーション数、およびコンテナ数を確認してください。 |
| 直接切り替えの監視、シール、または再検証 | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` / `system-revalidate <review\|apply\|observe> <inboxId>` | `system-preview` は保持されたランタイムプレビューと保存されたロールバック起動を検証します（`coldStackAdmissionProtocol: 1`、`runtimeRestartProtocol: 1`）。`observe-prepare` は失敗時に、prepare を繰り返すことなく有界の `refusal-<hostReview>-<uuid>.json` 診断ファイルを 1 つ出力します。`observe-external --review <sha256>` は、ホストが受け入れた `runtime update status --journal` レシートダイジェストを使用して、未試行の schema-5 プラン上で独立して完了した直接インストールを調整します。`system-seal`（または `xec update seal-deploy`）は、置き換えを開始することなく、独立した検証済みオペレーターを介して未確認の直接準備をシールします。`system-revalidate`（または `xec update revalidate-deploy`）は、永続的な試行・確認応答・検証エントリ（`node.system-transition.revalidate.<op>`）を伴う独立した更新オペレーターを介して、シール済みの保持スタック起動選択を 1 回更新します。 |
| Linux ユーザーマネージャーペア | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | 読み取り専用の登録（`user-enrollment`、`schema: 1`、`activationAuthorized: false`）、適格性確認済みユーザーマネージャーオペレーターアーカイブの配置（`xec host-operator --user-pair`）、`userDeploymentPolicy` schema-1 プランの監視と配信、および承認済み常駐ユーザーペアコマンドの実行または監視（`kind: 'user'` 指定での `xec update deploy <policy>`）。 |

これらはコマンド名です。必須の入力については、固定された CLI の `--help` を確認してください。レビュー済みの切り替えを要求できるのは、トランジションの `apply` のみです。`apply` と `recover` の両方で、`--recipient-review` の受信者ダイジェストに加えて、`--review` に元の準備ダイジェストを指定する必要があります。

### 空の Linux ホストを常駐スレーブとして構成する {#commission-empty-linux-slave}

登録済みの `root` SSH エンドポイント（ホストキー固定済み、かつ基本的なリースツール `flock`、`timeout`、`sync` を備え、Node・グローバル npm・プロジェクトチェックアウトは不要）を持つクリーンな **Debian または Ubuntu x86-64** systemd ホストでは、検証済みの Linux x64 `v24.10.0` ディストリビューションをコントローラー上で一度公開し、[Console → Nodes](./console.md#nodes) からインストールできます。

1. コントローラー上で（`$OMNITRON_HOME/runtime/releases/<readerArtifact>` にある独立して検証済みのネイティブ SDK の Node バージョンで実行し、固定された `@xec-sh/linux-fs` `0.13.10` tarball を使用して）、正確なリリースを適格性確認して `$OMNITRON_HOME/initial-node-catalog/<artifact>` に公開します（`0700` ディレクトリ内にモード `0600` の `inventory.json` と `verify-tree` を配置します。`activationAuthorized: false` を返し、ターゲットには一切接続しません）。

   ```sh
   # Qualify via CI, download (resumable with the same private 0700 --work dir), and publish:
   pnpm exec xec publish-initial-runtime "$COMMIT" \
     --previous "$PREVIOUS_COMMIT" --work "$PRIVATE_WORK_DIR" \
     --reader-artifact "$READER_SHA256" --linux-fs "$LINUX_FS_TGZ"

   # Or publish an already-qualified sealed Linux x64 runtime directory:
   pnpm exec xec publish-initial-runtime "$COMMIT" \
     --source "$SEALED_LINUX_DIR" --artifact "$LINUX_ARTIFACT_SHA256" \
     --reader-artifact "$READER_SHA256" --linux-fs "$LINUX_FS_TGZ"
   ```

2. 登録済みノードで **Console → Nodes → Install Omnitron** を開き、確定します。1 つの更新可能な Xec デプロイリースのもとで、コントローラーは OS、アーキテクチャ、systemd、ディスク予約容量、および既存の Omnitron ユニットが存在しないことを検証し、不足している基本パッケージを `apt-get` 経由でインストールします。さらに `0700` ホーム `/var/lib/omnitron-node` と systemd linger を備えたロック済み `omnitron` アカウントを作成し、`bootstrapReceiver` 経由でランタイムを転送および検証して、以下の 3 ステップの初期システムペア手順を実行します。続いて 3 つのロールすべての PID（`ownerPid`、`guardianPid`、`backendPid`）とデーモンの健全性を確認し、マネージド更新用に `/root/.omnitron/bin/node` と `config.json` を登録し、再起動用に `omnitron-owner.service` と `omnitron-daemon.service` を有効化したうえで、ベリファイアを保持しつつ一時的なステージングをクリーンアップします。

サービスアカウント用に rootless Docker（`/run/user/<uid>/docker.sock`）がすでに稼働している場合、最初のシステム準備時に検証済みの `DOCKER_HOST` がプライベート監視レコード内に固定されます。ワークロードのない未変更の初期スレーブに Docker がまったくインストールされていない場合、Docker またはワークロードが導入されるまで [`DockerHealthIndicator`](./observability.md#dockerhealthindicator) は `healthy`（`source: 'not-required'`）を報告します。

空の Linux ホストを手動で構成する場合（システムおよびユーザーの systemd マネージャーの両方で `omnitron-owner.service` と `omnitron-daemon.service` が不在と報告される状態）、次の 3 つの分離されたステップを直接実行してください。

1. 専用の非 root サービスアカウント配下で（`OMNITRON_HOME` をそのアカウントの `~/.omnitron` に設定して）、常駐スレーブポリシー（`executionHost.enabled: true` を設定した `config.json`、`runtime/initial-slave.json` によって追跡）のみを検査して書き込みます。
   `omnitron --json service initialize-system-slave --check` に続いて `omnitron --json service initialize-system-slave <review>` を実行します。
2. 同じ専用アカウント配下で、`omnitron service install --scope system --prepare` によりシステムユニットを準備し、次に最初のプライベート監視レコード（`supervision.json` と `execution/`、`runtime/initial-supervision.json` によって追跡）を公開します。
   `omnitron --json service publish-initial-system-plan --check` に続いて `omnitron --json service publish-initial-system-plan <review>` を実行します。
3. ホスト管理者（`root`、かつ `HOME=/root` で `OMNITRON_HOME`、`NODE_OPTIONS`、`NODE_PATH` を設定しないクリーンな環境内の独立した検証済みランタイムを使用）として、停止中の `/etc/systemd/system` ユニットペアをレビュー、インストール、または監視します（`/var/lib/omnitron-system-pair` 配下にマーカーを書き込み、`partial` 時は終了コード `1` で終了します）。
   `omnitron --json service system-pair-initial <review|install|observe> --publication <base64url> [--review <digest>]` を実行します。

Linux systemd（リテラルの `systemd-run` 引数を使用する systemd 249 を含む）上で 3 つのロールすべてを無人で直接コールド A→C 置換する場合は、候補 C が `directPairRestartProtocol: 1` をアドバタイズしているとき（2 つの連続したネイティブビルドレシート `[A, C]` を伴って Node `22.23.4` または `24.10.0` 上で適格性確認済みであり、少なくとも 30 秒間にわたる 3 回の非健全チェック後の自動ロールバックをリハーサル済みである場合）に `xec update deploy <policy>` または `xec update host-auto <policy>` を使用します。`xec update deploy` は次回のポリシー登録のために `acceptedUnits`（owner/guardian ユニットの SHA-256 フィンガープリント）を `operation.json` に永続化し、ステージング前・受け入れ時・ロールバック時に承認済みアプリケーションツリーの再配置を検証するポリシー内の `releaseTrees` をサポートし、永続的な受け入れ後に検証済みの重複受信トレイ `runtime.tgz` ファイルのみをクリーンアップします（一方、`receiverRetentionProtocol: 1` を持つ通常の後続レシーバーインストールは、十分な RPC バジェットが残っている場合にリースのもとで前回のアップロードの重複 `source/` と `runtime.tgz` のみを廃止し、`inspect` 時には決して実行しません。また、確認済みの Linux システムスコープまたはユーザースコープのコールド更新後、コントローラーは連続する受け入れ済みロールアウトエッジを自動的に導出して、別個の保持リース — `service system-transition retire --retention <hex>` または `service user-pair-retention --request <hex>` — をディスパッチし、4 つのローカル SQLite ストアすべて、アクティブプロセス、および現在・ロールバック・ブートストラップアーティファクトを検証してから、置き換えられたランタイムを切り離して削除し、`node.runtime.retention` を監査します）。大きなアーティファクトを転送する前に、`pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]` で割り当て済みホストディスク使用量を検査してください（有界かつアイドル優先度の GNU `du`、または `--tree capacity` 指定時は `/` と `/home` の `df` 容量・inode を実行する前に SSH ピンを確認する読み取り専用パイプラインを生成します）。Linux ユーザーマネージャーホスト（`kind: 'user'`）の場合は、`omnitron --json fleet rollout user-enrollment <file>` で登録済みホストを読み取り専用で検査し、`xec host-operator <commit> ... --user-pair [--native-archive <file>]` で `$OMNITRON_HOME/user-pair-operators/<review>` 配下に検証済みオペレーターアーカイブを登録し、`xec update deploy <policy>` を実行して単一レビューのバックエンドステージング、リリース・受信者固定のゲートウェイ保持・検証・解放（`omnitron stack maintenance --user-hold <hex>`）、常駐ユーザーペアの引き継ぎ（`verifyManagedBoot`）、および受け入れ後の、以前に廃止された最大 1 つの停止中インストーラーの未公開 `.install-<token>` コピーの廃止を行います。また、レビュー済み `NATIVE.json` に対してリーダーロックからアーカイブのダウンロードを分離したり、プライベートな検証済み GitHub Actions ZIP を再利用したりするには `xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]` を使用し、未確認の直接準備を再実行せずにシールするには `xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]` を使用し、独立した更新オペレーターを介してシール済みの保持スタック起動選択を 1 回更新するには `xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run | --review <digest> [--observe]]` を使用し、受け入れ済みの直接インストールまたは検証済みの履歴再配置後にローカルジャーナル内の古い `pending: 'prepare'` エントリを廃止するには `xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]`（不確実な apply には絶対に使用しないでください）を使用し、サービスアカウントの選択済み CLI 用に `runuser` 経由で root 権限を落とす `0700` ランチャーを生成するには `xec host-client` を使用してください。

**応答が失われた場合**は、同じ受信トレイを保持してください。レシーバーのインストールの場合は `receiver inspect` を使用します。パッシブ配信の場合は `delivery inbox-status` と `delivery inspect` を比較します。トランジションの場合は、復旧を検討する前に `system-transition status` / `observe` と、元のインスタンスおよびオペレーターのレシートを確認してください。別の apply リクエストを送信すると、すでに進行中の切り替えが中断される可能性があります。

### ホスト側での引き継ぎと操作 {#linux-host-operations}

受信側では、`omnitron service system-delivery` がファイルを受信する前に登録済みのエンドポイント、アカウント、および物理インスタンスを確認します。`omnitron service receiver-completion` と `omnitron service receiver-retention` はパッシブな受信完了処理と過去のアップロードのクリーンアップを担当し、`omnitron service system-preview` はサービスアカウント配下で保持されているランタイムプレビューと保存済みのロールバック起動チェックの両方を読み取ります。また、`omnitron service system-transition`（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、`verify-forward`、`--retention <hex>` 付きの `retire`）はレビュー済みの systemd ペア遷移を監視します（非表示の `omnitron service system-seal` が未確認の直接準備を封印し、非表示の `omnitron service system-revalidate` が封印された保持スタックの起動選択を一度だけ更新します）。空のホストの初期プロビジョニングでは、専用アカウントが `initialize-system-slave` と `publish-initial-system-plan` を実行し、root 管理者が `system-pair-initial` を実行します。Linux のユーザーマネージャーホストでは、`omnitron service user-enrollment`（読み取り専用）、`omnitron service user-operator`、`user-pair-prepare`、`user-pair-import`、`user-pair`（`execute`、`observe`）、非表示ワーカーの `omnitron service user-pair-maintenance`、および非表示ワーカーの `omnitron service user-pair-retention` が、読み取り専用の登録、リースされたオペレーター配置、プランのバインド、ゲートウェイホールド、単一実行、および旧ランタイムの廃止を処理します。ホスト側のリコンシリエーションは中断された操作を検査できます。外部での置き換え後のフォワード起動には、別途 `review-forward` ダイジェストが必要です。`omnitron service system-transition-worker` は遷移機構によって起動される非表示のワーカーです。手動で呼び出さないでください。

適格性確認の入力、アドミッション条件、レプリカ容量ポリシー、および復旧手順については、[0.4.51 ホストアップグレードガイド](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-UPGRADES.md)、[受信完了ガイド](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/docs/receiver-completion.md)、[デプロイガイド](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/DEPLOYMENT.md)、および[クラスター容量ガイド](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/CLUSTER-CAPACITY.md)を参照してください。

### クラスター容量とローリングアドミッション {#cluster-capacity-and-rolling-admission}

`omnitron.config.ts` のスタックで任意の `capacity`（`StackCapacity`）を宣言すると、必要なレプリカ数（ピーク接続数、ピーク時の秒間リクエスト数、およびヘッドルームから算出される `serving + reserveNodes`）と任意の最小ホストコストを計算できます。ローリングクラスターデプロイは、（`<= 30s` 以内の観測結果を持つ）他の準備完了ホストが `required - 1` 未満しか残っていない場合に自動的に一時停止し、移行オーナーを優先したうえで確定済みの空きスロットまたは停止中スロットを選び、ノードごとの選択の前にスタック全体の Redis データベース割り当てを固定します。追加の確認とステージングには `omnitron topology capacity <project> <stack> [--draft]` を使用します。

## マルチリージョンパターン {#multi-region-patterns}

独立したリージョンごとに異なるクラスター ID と権限データベース（authority database）を使用してください。単一のクロスリージョンコントロールプレーンでは、すべての参加ノードが自身のリース予算内に同じ書き込み可能なプライマリへ到達できる必要があります。独立して管理されるノードは、クラスターに登録することなくフリートインベントリとレプリケーションを使用できます。

## 接続断とデータベースのフェイルオーバー {#connectivity-loss-and-database-failover}

ネットワーク分断が発生したコントローラーは、リースの更新に失敗するかローカルの期限を過ぎると、有効な権限を失います。権限を持つプライマリを読み取れないワーカーは、新しい停止エフェクトを拒否します。読み取り可能なスタンバイは停止を承認できません。データベース復旧後は、復元されたリース履歴と受信側が受け入れたエポックを比較してください。古いエポックや、同じエポックにおける競合するインカーネーションがある場合はリコンシリエーションが必要です。部分的に完了した操作を再試行する前に、既存のアプリケーションオーナーを保持したままノードのレシートを確認してください。

## 運用操作 {#operations}

| 目的 | コマンド |
| ---- | ------- |
| クラスター状態の確認 | `omnitron cluster status` |
| 現在のリーダー権限を解放（管理者） | `omnitron cluster step-down` |
| ノードを登録 | `omnitron node add --name N --host H ...` |
| 全ノードを確認 | `omnitron node check` |
| フリートメンバーとホールドの一覧表示 | `omnitron fleet list` |
| 配置ホールド（ドレイン）を設定 | `omnitron fleet drain <member-id> [--apply]` |
| ドレイン済みメンバーを再開 | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| オフラインのドレイン済みメンバーを解放（管理者） | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| ノードごとの接続性確認 | `omnitron node check <id>` |
| アラート配信ドリル | `omnitron node alert-drill <node> [--reconnect]` |
| ワーカーメトリクスのリコンシリエーション | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| フリート状態の確認 | `omnitron fleet status` |
| フリートの健全性確認 | `omnitron fleet health` |
| フリートメトリクスの確認 | `omnitron fleet metrics` |

## アンチパターン {#anti-patterns}

- **観測されたリーダーを後続のエフェクトの認可として扱うこと。** データベースのトランザクションまたはリモート受信側において、現在のエポックを要求してください。
- **1 つのコーディネーション名前空間内のコントローラーに独立したデータベースを使用すること。** すべての候補（contender）は、復旧時にエポックを保持する単一の書き込み可能な権限データベースを使用する必要があります。
- **従来のピア投票と PostgreSQL リースを混在させること。** 協調作業を受け入れる前に、有効化されたすべての参加ノードをレビュー済みのプランに従って移行してください。
- **期限切れのリース行を削除すること。** これによりフェンシングエポックがリセットされてしまいます。履歴を削除せずに所有権を解放してください。
- **無制限のプール／ロック待機。** 有限のプール取得期限を設定してください。リース操作ではすでに SQL ステートメントとロック待機に上限が設けられています。
- **`OmnitronSync` を低レイテンシ RPC として扱うこと。** これは公称 15 秒のマスタープル間隔によるバッチレプリケーションです。デーモン間のリアルタイムな協調には、該当するサービスへの直接 RPC を使用してください。
- **スレーブの `data/daemon-state.db` を編集して伝播を期待すること。** スレーブはマスター設定の下流にあります。編集内容は次回の同期時に上書きされます。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md#cluster-subsystem) — クラスターの位置づけ
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [サービスリファレンス](./services-reference.md) — `OmnitronFleet`、`OmnitronSync`、`OmnitronNodes`、`OmnitronCluster`
- [デーモン](./daemon.md#daemon-configuration) — クラスター設定フィールド
