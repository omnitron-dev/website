---
sidebar_position: 9
id: "ja/omnitron/cluster"
slug: "/ja/docs/omnitron/cluster"
title: "クラスター + フリート"
description: "マルチノード構成の Omnitron — リーダー選出、状態レプリケーション、フリート操作。"
locale: "ja"
canonicalId: "omnitron/cluster"
canonicalSha256: "e1a5b329822f7466"
---

# クラスター + フリート {#cluster-fleet}

複数ノードで Omnitron を実行する場合、**クラスター**（リーダー選出、コントロールプレーンの整合性）と**フリート**（ノードインベントリ、ノード横断クエリ）という 2 つのサブシステムが協調して動作します。

このページでは両方を解説します。シングルノードの運用者は読み飛ばしても構いません。`cluster.enabled: true` またはフリートノードの登録がなければ、これらはいずれも実行されません。

`apps/omnitron/src/cluster/` および `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` に対して検証済みです。

オーナー、ガーディアン、ノードトポロジー、および Console の用語を視覚的に理解するには、まず[アーキテクチャガイド](./architecture.md)をご覧ください。

## 2 つの役割、2 つのレイヤー {#two-roles-two-layers}

| レイヤー | コンセプト | サービス ID |
| ----- | ------- | ---------- |
| クラスター | 少数のデーモン間でのリーダー / フォロワー構成 | `OmnitronCluster` |
| フリート | ノードインベントリ、ノード横断フリート操作 | `OmnitronFleet`, `OmnitronNodes` |
| 状態同期 | デーモン間のバッチレプリケーション | `OmnitronSync` |

`role: master` のデーモンはコントロールプレーンとして機能します。`role: slave` のデーモンは自律的に動作し、`OmnitronSync` 経由でマスターへ同期を返します。オプションのクラスター協調は `OmnitronCluster` 経由で現在のデータベースリース保持者を監視しますが、アプリケーションの所有権を自動的に移譲することはありません。

## 使い分けの指針 {#when-to-use-what}

| 構成 | 選択すべき機能 |
| ----- | --- |
| 単一マシン、HA 不要 | どちらも不要 — デフォルトの `role: master`、クラスターなし |
| 複数マシン、リーダー概念なし（各デーモンが独立） | フリート — ノードを登録し、横断的にクエリを実行 |
| 共有権限の監視を必要とする複数コントローラー | オプションの PostgreSQL リース協調。外部への副作用には引き続き受信側フェンシングが必要 |
| 中央マスターへ同期する自律エッジを持つマルチリージョン | フリート + マスター / スレーブのロールパターン（クラスター不要） |

## PostgreSQL を権威とする協調 {#postgresql-authoritative-coordination}

`LeaderElection` は、オプションの `@omnitron-dev/titan-database/coordination` プロバイダーを使用するようになりました。`titan_database_leases` テーブルの行には、コントローラーの識別子、プロセス生存期間ごとに新規生成されるインカーネーション、永続的な 10 進数のエポック、および PostgreSQL によって計測された有効期限が記録されます。マイグレーション `016_cluster_lease` が Omnitron のマイグレーションファサードを通じてこのテーブルを作成します。プロバイダー自体は起動時にテーブルを作成しません。

これは従来のピア選出実装を置き換えるものです。`requestVote` と `leaderHeartbeat` は RPC メソッドではなくなりました。リモートの呼び出し元が自身をリーダーとして宣言したり、タームを変更したり、選出を抑制したりすることはできません。残りのすべてのクラスター RPC メソッドには認証された権限が必要です。

取得と更新は同期的にコミットされます。競合するノードは同じデータベース行を通じて直列化され、リースを解放しても削除されるのではなくエポックが保持されます。新しい所有者はより大きいエポックを受け取ります。期限切れのグラントは更新できず、古い所有者が後継者のリースを解放することはできません。10 進数文字列により、JavaScript の安全な整数範囲を超えるエポックも保持されます。

PostgreSQL が[競合を認識する挿入](https://www.postgresql.org/docs/current/sql-insert.html)、[行ロック](https://www.postgresql.org/docs/current/explicit-locking.html)、および[データベースクロック](https://www.postgresql.org/docs/current/functions-datetime.html)を提供します。すべての競合ノードは同じ書き込み可能なデータベースを使用する必要があります。そのリカバリ / フェイルオーバーポリシーは、コミット済みのエポックを保持しなければなりません。これはデータベースをバックエンドとした協調機構であり、独立した Raft クォーラムやレプリケートされた Omnitron コマンドログではありません。

### 権限と副作用のフェンシング {#authority-and-effect-fencing}

ワーカーは、コントローラーの Ed25519 署名を検証し、書き込み可能な PostgreSQL プライマリ上で現在のリースを読み取った後にのみ、マネージドスタックの停止を受け入れます。署名付きプランは、登録済みのクラスターおよびノード、ソースのプロジェクトとスタック、オーナーリビジョン、アプリケーション世代、イミュータブルなコンテナ ID、および有効期限を拘束します。ワーカーは、受け入れた最大のエポックを永続状態に記憶します。また、アプリケーションのシャットダウン、インフラストラクチャの廃止、コンテナの削除の各合間にも再度権限を確認します。リースが失われると、部分的な停止状態で残ることがあります。続行する前にノードごとの結果を確認し、現在のリーダーから新しいプランを取得してください。権限移譲の前に受け入れられた作業は完了できます。到達不能なノードは未確認のままとなります。

同一の PostgreSQL トランザクション内で副作用を実行する場合は `PostgresLeaseStore.withLease` を使用してください。受信側プロトコルは `stack.stop` と `stack.resume-installed` をサポートしています。リカバリは、直近のノード停止、アプリケーション世代、保持されているリリース、起動設定、および配置を新しい署名付き操作に拘束します。各ノードは、オーナーを開く前と各起動をディスパッチする前にライブリースを確認します。すでに受け入れられた起動はリーダーシップの移譲をまたいで完了する場合がありますが、それ以降の起動には現在の権限が必要です。リカバリプランの受け入れウィンドウは 5 分間です。新規デプロイやインフラストラクチャのプロビジョニングには別途受信側アダプターが必要です。[インストール済みアプリケーションの再開](./projects.md#resume-installed-applications)を参照してください。ステートフルなフェイルオーバーには、さらにデータサービス側で強制されるフェンスも必要です。[デリバリーゲート](./release-readiness.md)を参照してください。

コントローラーは、モノトニック時間とホストサスペンド用のウォールクロック有効期限ガードを用いて、データベースリクエストの**実行前**からローカルの鮮度を制限します（また、リースを延長する前に `NodeLease.authorizeRenewal` を確認します）。遅延した応答によって新しいフル生存期間が開始されることはありません。データベース障害、更新の失敗、または確認の期限切れが発生すると、コントローラーはフォロワーになります。シャットダウンや運用者によるステップダウン要求の後、保留中のリクエストによってコントローラーが復活することはありません。

### コントローラーまたはワーカーの登録 {#enroll-a-controller-or-worker}

共有の権威データベースに Omnitron マイグレーション `016_cluster_lease` を適用してください。デーモンサービスの環境変数に `OMNITRON_CLUSTER_DATABASE_URL` を設定します。コントローラーには `titan_database_leases` に対する `SELECT`、`INSERT`、`UPDATE` 権限を付与し、ワーカーには `SELECT` のみを付与してください。リモート接続には `sslmode=verify-full` が必要です。確認応答済みのリース書き込みを保持するデータベースフェイルオーバーポリシーを使用してください。

インスタンスのプライベートな `$OMNITRON_HOME/config.json` に以下のフィールドを設定してください。参加者間で同じクラスター ID を使用し、インストールごとに一意で安定した受信側 ID を使用します。スタックトポロジー内で各ターゲットに対応する `nodeId` を固定してください。ノードのアドレスは、割り当てを受け入れた識別子とは独立して変更される場合があります。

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

2 つのタイミングフィールドはオプションです。各リースは少なくとも 3 回分のハートビート間隔をカバーする必要があります。コントローラーは選出のためにローカルのフリート識別子も必要とします。ワーカーの永続登録は、再起動時に設定が欠落していたり異なる識別子が指定されたりすると拒否します。通常の単一コントローラー構成のフリートでは、デフォルトの無効モードを使用できます。

## `OmnitronCluster` RPC サービス {#omnitroncluster-rpc-service}

| メソッド | 認証 | 効果 |
| --- | --- | --- |
| `getClusterState()` | viewer / operator / admin またはコントロールプレーンサービス | 協調方式、権限の理由、エポック、観測されたリーダー、およびリースの鮮度 |
| `stepDown()` | administrator | ローカルで降格し、このエポックを解放して、再競合する前に 1 リース間隔待機する |
| `isLeader()` | viewer / operator / admin またはコントロールプレーンサービス | このコントローラーが現在確認済みの新鮮なグラントを保持しているかどうか |

```bash
omnitron cluster status
omnitron cluster step-down
```

ステータスには、`coordination: 'postgres-lease'`、`authority`、`reason`、`leaseExpiresAt`、`leaseRemainingMs`、`effectFencing: 'recipient-required'`、およびこのバックエンドでサポートされている受信側操作を含む `fencedOperations` が含まれます。自動化処理では `omnitron --json cluster status` を使用してください。`participant` はコントローラー、登録済みワーカー、スタンドアロンデーモンを区別します。ワーカーは自身の登録済み識別子を報告します。診断サービスを持たないレガシーピアは不明な参加状態を返し、CLI の終了ステータスは非ゼロになります。リカバリのプリフライトチェックでは、プロセスオーナーの機能と保持されている証跡が個別に確認されます。`term` は 10 進数のエポック文字列、または権限が観測されていない場合は `null` です。期限切れの観測結果には `leaderId` が含まれません。従来の `votedFor` フィールドは削除されました。CLI は、Console のノード診断に返されるものと同じ権限と理由を報告します。

リースの解放を確認できない場合、ステップダウンは失敗を報告します。ローカルコントローラーは降格されたままとなり、データベースリースは通常どおり期限切れになります。別のコントローラーがすでに引き継いだと主張することは決してありません。また、プロセスのシャットダウン時には、権限を解放する前に保留中の取得 / 更新結果も無効化されます。

### アップグレードの境界 {#upgrade-boundary}

バックエンドを置き換える前に、追加型のスキーマ拡張を準備し、検証済みのロールバックアーティファクトを保持してください。既存のマスター / スレーブプロセスでは、クラスター協調を有効にする必要はありません。有効化されたコントロールプレーン内で、従来のピア選出コントローラーとリースコントローラーを混在させないでください。新しい協調モードを導入する前に、すべての参加者で従来の選出を無効にしてください。この変更だけでは、実行中のワークロードを移行することも、ステートフルなフェイルオーバーの安全性を証明することもありません。

## 設定同期 — `ConfigSyncService` {#config-sync--configsyncservice}

コントローラー上でクラスターの起動が成功すると、デーモンは設定ハッシュトラッカーを作成します。このトラッカーは比較および同期用のヘルパーを公開します。コントローラー間でのエコシステムファイルの自動配布はデーモン起動時には組み込まれていません。レビュー済みの宣言は各コントローラーに個別にプロビジョニングしてください。

## `OmnitronFleet` RPC サービス — ノードインベントリ {#omnitronfleet-rpc-service--node-inventory}

クラスターとは異なる概念です。フリートは登録された任意のノード群であり、リーダー選出を必要としません。

| メソッド | 認証 | 効果 |
| ------ | ---- | ------ |
| `listNodes()` | viewer | 登録済みのすべてのフリートノードを取得 |
| `getNode({nodeId})` | viewer | ID で指定した 1 つのノードを取得 |
| `getSummary()` | viewer | 集約されたヘルス状態およびノード数 |
| `registerNode(registration)` | operator | フリートにノードを追加 |
| `removeNode({nodeId})` | operator | ノードを削除 |
| `setRole({nodeId, role})` | operator | 昇格 / 降格 |
| `drainNode({nodeId})` | operator | エンドポイントの配置保留を設定（`{ success, drainRevision }`）。実行中のプロセスは稼働したまま維持 |
| `resumeNode({nodeId, drainRevision})` | operator | ノードのハートビートが最新（`<= 30s`）かつ `drainRevision` が一致する場合に配置保留を解除 |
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

`FleetSummary` は、オンライン / オフライン数と併せて `drainingNodes` も報告します。ドレインを実行すると、該当する正確なエンドポイント（大文字・小文字を区別しない `host` + `port`）に対して受け入れ保留が設定されるため、新規の配置はスキップされ、実行中のワークロードは明示的に移行または停止されるまでオンラインのまま維持されます。

### フリートの死活監視 {#fleet-liveness}

マスタースケジューラーは、設定されたヘルスチェック間隔で自身の登録行を更新します。リモートのヘルス状態と接続性は、登録済みノードに対するチェックと認証済みメッシュの観測結果から取得されます。呼び出し元がノード ID を指定して任意のノードの死活状態を更新することはできません。

フリートのオフライン検知しきい値は `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`（デフォルト `90_000 ms`）によって制御されます。

## `OmnitronNodes` — 拡張ノード管理 {#omnitronnodes--extended-node-management}

フリートサービスはライブレジストリを保持し、`OmnitronNodes` は**登録済みインベントリ**（宣言されたノード、SSH 認証情報、ヘルス履歴）を保持します。両者には重複する部分もありますが、異なる目的を果たします。

主なメソッドカテゴリは次のとおりです。

- **インベントリ**: `listNodes`、`getNode`、`addNode`、`updateNode`、`removeNode`。
- **接続性**: `checkNodeStatus`、`checkAllNodes`、`triggerNodeCheck`。
- **履歴**: `getCheckHistory`、`getUptimeBar`、`getNodeHealthSummaries`。
- **SSH**: `listSshKeys`。
- **チェック設定**: `getCheckConfig`、`setCheckConfig`（ping / SSH / omnitron のタイムアウト）。
- **Linux ロールアウトおよび登録（管理者向け）**: `inspectUserEnrollment`、`completeSystemReceiver`、`sealSystemPreparation` のほか、配信、プレビュー、移行、およびユーザーペア操作（合計 56 個のパブリックメソッド）。

### 稼働率バー {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` は、時間セグメントごとにバケット化された過去のヘルス状態を返します。Web アプリではこれを緑 / 黄 / 赤の可用性バーの表示に使用します。

| パラメータ | デフォルト（RPC メソッド） |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000`（1 バケットあたり 5 分） |

各バケットは、ping / omnitron の稼働率を `0.0–1.0` の割合で報告します。（デーモンのヘルスモニターワーカーは `retentionDays: 90`、`uptimeIntervalMs: 86_400_000` というより長い保持期間を維持しますが、これらはチェックデータの保存を制御するものであり、このメソッドのデフォルトのウィンドウ設定ではありません。）

## 状態同期 — `OmnitronSync` サービス {#state-sync--omnitronsync-service}

マスター・スレーブ間のレプリケーション機構です。スレーブはメトリクス、ログ、トレース、アラートイベントをローカルに収集します。マスターは認証済みの Netron 接続経由で 15 秒ごとにバッチをプルして取り込み、その後、受理された ID、重複 ID、または明示的に破棄された ID に対して確認応答（ack）を返します。失敗したエントリは保留のまま残ります。

| メソッド | 効果 |
| ------ | ------ |
| `drainBuffer({limit?})` | スレーブ側: 定期同期を待たずに保留中のデータをプルします |
| `ackDrained({ids, receipt?})` | ID をアトミックに解放し、コミット済み・破棄・未検証の結果を記録します |
| `getSyncStatus()` | 計測されたキューのバイト数と経過時間、永続的なレシート履歴、連続した進捗、および記録された欠損を取得します |

保持されている履歴については、[コントローラーの整合（reconciliation）](#reconcile-historical-metric-receipts)を通じて `readUnverifiedMetrics` と `acknowledgeReconciliation` を使用します。マシン専用のメソッドである `issueAlertDrill` と `inspectAlertDrill` は、[アラート配信ドリル](./observability.md#alert-drill)のワーカー側を提供します。

### 接続クレデンシャル {#connection-credentials}

登録済みノードに対して、コントローラーは常にデーモンへの Xec SSH トンネルを開き、数値のループバックリスナーにのみ Bearer トークンを提示します。到達可能なパブリック TCP ポートだけでは、生存プローブ（liveness probe）のみが許可されます。組み込みのメッシュダイヤラーは、各ノードに対して有効期限 5 分の `service_role` クレデンシャルを発行します。有効期限の 30 秒前に同じ Netron ピア上でそのクレデンシャルを更新し、並行呼び出しとハートビート読み取りをまとめます。SSH トンネルと実行中の操作はそのまま維持されます。ノードはすべての呼び出しで署名付きアイデンティティとその有効期限を個別に検証します。

クレデンシャル更新には 10 秒の期限があります。失敗すると、待機中の操作のディスパッチを防ぎ、新しいクレデンシャルで再接続します。アプリケーションの変更（mutation）はリプレイしません。署名が拒否された場合はキャッシュされたノード署名シークレットをクリアしますが、トランスポートのタイムアウトではシークレットが誤っているとは見なしません。メッシュステータスは、クレデンシャル本体を含めずに `credentialExpiresAt`、`credentialRefreshedAt`、および `lastCredentialError` を公開します。CLI と Console は、期限切れのアイデンティティと正常な認証済み接続を区別します。

呼び出しごとのトークン有効期限を導入する場合は、ノードより先にマスターを更新してください。古いマスターは承認済みピアのアイデンティティを更新できません。カスタムダイヤラーは `refreshCredential` と `expiresAt` を提供できます。更新不可能なクレデンシャルは、有効期限切れ後に新しい接続が必要になります。平文の未認証接続は生存プローブを実行できますが、レプリケーションは実行できません。

メッシュ認証では、リモートデーモンが有限の有効期限を持つ `service_role` プリンシパルを確認する必要があります。ping は到達可能性のみを証明します。アドミッションのためのリリースバージョンの読み取り、アウトボックスのポーリング、およびコマンドの発行には、すべて認証済みのピアが必要です。同じデーモンアドレスを指す複数のノード ID が登録されている場合、登録が一意になるまでそのアドレスは制御に使用できません。

スタックデプロイは、メッシュと同じ登録済みデーモンホスト、ポート、およびオプションのノード ID を使用します。レジストリまたはトラストストアで障害が発生した場合、SSH ディスパッチの前にデプロイを停止します。

SSH ブートストラップでは、承認する前に、観測されたホストフィンガープリントを独立して信頼できるコピーと比較してください。自動化では、正確なホスト、SSH ポート、およびユーザーに対して登録済みのピンを使用します。ピンがない場合、Xec はコントローラーアカウントの `known_hosts` に一致する既存のエントリを要求します。新しいマシンがクレデンシャルを受け取るには、明示的な信頼の決定が必要です。[ホスト鍵を検査して承認する。](./terminal.md#verify-the-host-before-connecting)

### 同期設定 — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

**結果整合性（eventually consistent）**のあるレプリケーション向けに設計されています：
- スレーブは、有効化されたデータカテゴリを `synchronous=FULL` のローカル SQLite WAL にバッファリングします。設定されたバイト上限により、最も古い未配信エントリが退避（evict）されることがあり、これらの欠損は記録されます。
- 認証済みの再接続後、マスターのプルは再開されます。失敗したエントリはバッファに残ります。
- 接続のリトライには指数バックオフを使用し、アプリケーションプロセスは独立して継続します。
- べき等なバッチ — 安全にリトライできます。
- 競合解決: 設定についてはマスターのタイムスタンプが優先され、スレーブデータは追記専用（append-only）です。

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

マスターがオフラインの場合でも、スレーブアプリケーションは独立して継続します。レプリケーションは設定されたバッファ上限までデータを保持します。マスターが復帰すると、後続のスイープで保留データが排出（drain）され、ステータスにはあらゆる欠損の証跡も保持されます。

### 接続、バックログ、配信を個別に読み取る {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` と Console のノード詳細は、ブラウザーで安全に使用できる `@omnitron-dev/omnitron/sync-reading` エントリポイントを通じて同じ解釈ロジックを使用します：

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

接続された RPC チャネルは到達可能性を証明するものであり、レプリケーションを証明するものではありません。マスターが進捗を報告するには、新しいステータスが必要です。空のキューは排出済み（drained）であり、新しいキューに対して最近の確認応答がある場合は追従中（keeping up）です。古い保留データがある場合はキャッチアップ中（catching up）、最近の確認応答がないキューは遅延（behind）となります。経過時間はソースノード側で計測されるため、ホスト間のクロックずれによって架空のラグが生じることはありません。

新しいノードは正確な UTF-8 ペイロードバイト数を報告します。`bufferSize` は保留中のペイロードを対象とし、`retainedBufferSize` には保持期間待ちの解放済みエントリも含まれます。いずれも SQLite、そのインデックス、または WAL のファイルシステム上のサイズではありません。トランザクショナル・トリガーで維持されるシングルトンとインデックス付きシークにより、ポーリングごとにキュー全体をスキャンすることなくステータスを提供します。レガシースキーマでは計測ベースのフォールバックを使用します。

オプションの `evidence` オブジェクトは、デーモンの置き換えや通常の保持期間処理を経ても維持されます：

| フィールド | 意味 |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | 記録された履歴の範囲。これより前のデータについては保証されません |
| `producedThrough` | このバッファで生成された最大のローカルシーケンス番号 |
| `releasedThrough` | 保留ではなくなった連続シーケンス番号。破棄や退避を含む場合があります |
| `committedThrough` | `firstTrackedId` からの連続した永続ペイロードレシート。保留中、未検証、または欠損したエントリで停止します |
| `committedRows` | 初回のデータベースコミット、またはその後のペイロードに紐づく整合（reconciliation）によって確認されたエントリ数 |
| `discardedRows` | 拒否を記録した後に解放された、恒久的に拒否されたエントリ数 |
| `unverifiedRows` | 永続的なペイロード証明を持たない解放済みエントリ数 |
| `evictedRows` | ローカルバッファの上限により削除された未配信エントリ数 |
| `lastCommittedAt`, `lastLossAt` | 確認されたコミットおよび既知の欠損に関する永続化されたタイムスタンプ |
| `reconciliation` | その後の `verifiedRows`、`restoredRows`、`lastReconciledAt`、および証明範囲（`master` または `source`） |

`unverifiedRows` がゼロであるというカウントは、`firstTrackedId` 以降のこの記録されたエポックを対象とします。より古いバッファ済み行では、受信側がレシート会計（receipt accounting）以前のバージョンであるため `syncOutcome = NULL` になっている場合があります。この欠落は永続化も欠損も証明するものではなく、この整合フロンティアの範囲外であるため、暗黙のうちに証明済みとはみなされません。

これらのシーケンスフィールドは、整数精度を保つために文字列になっています。最初の追跡エントリより前のフロンティアは、連続したレシートがまだ証明されていないことを意味します。カウンターは明記された追跡エポックに適用されます。キューが空になっても欠損は可視のまま残り、再起動や保持期間処理（retention pass）で消去されてはなりません。

マスターは、各レシートの結果をデータと同じトランザクション内で永続化します。応答の損失やバッチの再送があってもその結果は保持され、以前の破棄がコミット済みの重複データになることはありません。破棄の記録に失敗した場合、ソースはそのエントリを保留のままにします。マイグレーション `015_persistent_metrics` 以降、メトリクスは同じトランザクション内で Titan の PostgreSQL アダプター経由で書き込まれます。したがって、成功したレシートは、ペイロードとその台帳（ledger）エントリの両方がコミットされたことを証明します。元の計測タイムスタンプと認証済みソースノードは保持されます。

更新されたスレーブデーモンでは、Titan の SQLite アダプターがチャート履歴とレプリケーション・アウトボックスを単一のトランザクションで書き込みます。アウトボックスへの書き込みに失敗すると両方がロールバックされ、同じサンプル ID でのリトライによって重複がエンキューされることはありません。これにより、遅延サンプルをスキップする可能性があったポーリング・ウォーターマークが置き換えられました。チャート保持処理が未配信のアウトボックスエントリを削除することはありません。

過去の `unverifiedRows` は、アップグレードによって自動的に昇格されるわけではありません。古いインメモリの宛先は、元のサンプルを永続化せずに値を受信していた可能性があります。古いノードでも新しい永続レシートを直ちに受け取ることはできますが、アトミックなローカル・アウトボックスを利用するにはノード自身のバックエンド更新が必要です。バッファ上限と既知の欠損カウンターは引き続き適用されます。詳細は[メトリクス永続化の診断](./observability.md#metric-persistence-and-confirmation)を参照してください。

### 過去のメトリクスレシートの整合 {#reconcile-historical-metric-receipts}

保持されている解放済みメトリクスエントリを検査するには、`omnitron --json node reconcile <node>` を使用します。特定された履歴を修復する場合は `--restore` を追加します。ページはエントリ数とバイト数で制限され、ソースのエポックとフロンティアを固定し、キーセットカーソルを返します。通常の収集とレプリケーションは独立して継続します。

サンプルが一致するのは、メトリクス名、アプリケーション、ソースノード、ラベル、元のタイムスタンプ、および値がすべて一致する場合のみです。リサンプリングされたチャートは正確なソースサンプルではありません。異なる内容でアイデンティティを再利用するとトランザクションが失敗します。欠落した履歴は、通常の取り込みと同じ安定したサンプルアイデンティティと Titan PostgreSQL アダプターを使用して復元されます。古いデータポイントを復元しても、最新のゲージ値は置き換えられません。

マスターの `sync_reconciliations` ジャーナルには、新しい `present` または `restored` の証明、ペイロードハッシュ、サンプルアイデンティティ、ソースエポック、元の台帳結果、レシート ID、および検証時刻が記録されます。復元されたサンプル、証明、およびサマリーカウンターはまとめてコミットされます。元の `sync_ingested` 記録は保持されます。現時点での修復は、レガシー受信側が元の配信時にデータをコミットしたことを証明するものではありません。

ソース側では、証明がまだ保持されている不変のペイロードおよびエポックと一致する必要があります。そのジャーナル、`unverifiedRows` のデクリメント、および `committedRows` のインクリメントは、1 つの SQLite WAL/FULL トランザクションでコミットされます。確認応答ではソーススナップショットを読み取る前に SQLite ライターを予約するため、並行するライブ取り込みによって遅延読み取りから書き込みへの昇格（read-to-write upgrade）が無効化されることはありません。元の `syncOutcome` と `syncedAt` は変更されません。ページの重複や応答の損失があっても、同じエントリが二重にカウントまたは復元されることはありません。失敗後は同じカーソルでリトライしてください。キューのリセットやデータベースのリストアは不要です。他のカテゴリ、パージ済みのペイロード、拒否されたエントリ、競合する内容、および別のエポックは、このメトリクス復旧パスでは証明できません。

このオプションのジャーナルは、Titan/Kysera を通じて公開の Omnitron マイグレーションランナーを使用し、チェックサム付きの独自の `sync_reconciliation_migrations` 履歴を持ちます。これにより 2 つのテーブルが追加され、コアレジストリは変更されません。同じコードでビルドされたレビュー済みワーカーは、アプリケーションの所有権やサービスユニットを変更することなく、実行中のデーモンと並行して古いノードを整合させることができます。ワーカーをピン留めして検証し、ノードの既存のネイティブ依存関係を使用し、まず古いランタイムでデータベースを開き直せることをテストしてください。通常の CLI は RPC を使用し、暗黙的にワーカーをインストールすることはありません。

復元では `monitoring.metrics.historyMaxAge` が尊重され、保持期間後に欠落したすでにコミット済みのデータが暗黙的に復活することはありません。証明は過去のコミットを記録するものであり、ペイロードの無期限保持やレプリカ・バックアップの可用性を保証するものではありません。証明ジャーナルは、完全なペイロードを含めず、チャートおよびキューの保持処理とは独立してハッシュとアイデンティティを保持します。未解決の過去のギャップや記録された欠損が残っている間は、連続フロンティアは保守的に動作し、以前の境界にとどまることがあります。すべてのギャップが解消され、既知の欠損が残っていない場合にのみ、その不確実性を超えて前進します。CLI と Console は、検証済み・復元済みのカウントと未解決の履歴を区別します。読み取れない証明ジャーナルは、明示的な診断エラーとして扱われます。

### 配信レシート以前の履歴 {#history-before-delivery-receipts}

`firstTrackedId` より前のデータには、元の永続的な配信証明がありません。通常の `node reconcile` コマンドは、意図的に追跡済みフロンティアの範囲内にとどまります。保持履歴に対する別途の監査を行うことで、元の主張を書き換えたり、そのフロンティアを後退させたりすることなく、現在存在するデータを確定できます。

レガシー履歴を復旧する際は、次の順序で進めてください。

1. キューの保持期間によってさらなる証拠が削除される前に、発生元ノード上で一貫性のある SQLite スナップショットを保全します。古いスナップショットと PostgreSQL バックアップの棚卸しを行い、検証用データベースおよび合成スモークテストのレコードを除外します。
2. 重複するソース ID を完全な内容と照合して検証します。元のバッファシーケンスまたはログ UUID によって、重複するスナップショットを統合します。ソースファイルのハッシュ、正確な時間範囲、行数、および欠落しているシーケンス範囲を記録します。
3. 境界付きページを送信先と照合して検査します。メトリクスは元の名前、値、タイムスタンプ、および正規化されたラベルと一致している必要があります。リサンプリングされたゲージは元の計測値ではありません。古い SQLite ログでは、送信されたマイクロ秒シーケンスではなくミリ秒単位が保持されていました。すべての構造化フィールドおよび同一レコードの数を含め、保持されている精度で比較してください。
4. 欠落している対象レコードのみを復元します。`reconcileHistoryPage` は Titan の PostgreSQL トランザクションアダプタを使用します。ペイロード、ページ証明、および進捗カウンタは、永続的な PostgreSQL 設定とともにまとめてコミットされます。レビュー済みのメンテナンスワーカーでは、認証済みトランスポート、ネイティブランタイム、およびメモリ／ページ予算を明示的に維持してください。デーモンがこれらを暗黙的にインストールまたは実行することはありません。
5. 復旧後、読み取り専用の内容比較を再度実行します。未解決の範囲や精度上の制限を含め、スナップショットと監査レポートを保全します。

生ファイルから、データベーススナップショットに存在しない追加のイベントを補える場合があります。アクティブなファイルに対する固定バイト範囲を含め、元のファイルをホスト上に保全してください。信頼できる絶対タイムスタンプと曖昧さのないイベント ID を持つレコードのみをインポートします。挿入前に、完全な構造化コンテンツと既存イベントの時刻およびメッセージの両方を確認してください。メタデータの不一致は明示的な未解決ケースであり、重複を追加したり古い行を上書きしたりする許可にはなりません。日付のない行や不完全な複数行レコードはアーカイブのまま保持してください。物理行数は失われたイベント数ではありません。

時刻およびメッセージの衝突は、追加の識別証拠がある場合にのみ解決できます。たとえば、隣接する 2 つのライフサイクルレコードが、同じミリ秒に異なる `workerId` 値を指定している場合があります。これらを 2 つの別個のイベントとして扱う前に、元の行、そのハッシュ、および保存されているすべてのフィールドを比較してください。メタデータ値が異なるというだけでは、イベントが欠落しているのか、同じイベントが変換されたのかを確定できません。

レビュー済みの復旧は、`resolvesGap`（`sourceId`、`gapIndex`、`historyGapDigest` から得られる `gapDigest`、`evidenceDigest`、および簡潔な `explanation`）を持つ新しい `HistoryManifest` として記録します。参照先は、同一ノードおよび同一カテゴリ上のすでに検証済みのソースと一致し、かつ新しいソースの期待件数と等しい既知の正のギャップ件数を持っている必要があります。元のマニフェストおよびページ証明は変更されません。不明な件数、変更されたフィンガープリント、競合する復旧、および期限切れレコードはギャップを閉じることができません。期待されるすべての行と正しいハッシュチェーンを含む最終トランザクションのみが、別途の復旧証明を公開します。これらはレビュー済みのメンテナンス操作であり、任意の解決フラグを受け付ける新しい RPC ではありません。

`sync_history_sources` は不変のマニフェストと進捗を保存し、`sync_history_pages` は順序付きページハッシュとコミット結果を保存します。それらの独立したチェックサム付きマイグレーション履歴には、Omnitron/Titan/Kysera ランナーが使用されます。ページはハッシュチェーンを形成し、その最終ダイジェストと総行数はソースマニフェストと一致しなければなりません。レスポンスの欠落時には同じページをリプレイできますが、データの変更、チェーンの破損、または ID の競合があるとトランザクションは失敗します。部分的なインポートは明示的に部分的な状態のまま残ります。通常の取り込み、ライブゲージ、ソースカウンタ、およびアプリケーション所有権は影響を受けません。

カバレッジを確認するには、`omnitron node check <node>` を実行するか、Console のノード診断で **レシート以前の履歴 · カバレッジとギャップ** を展開します。どちらも同じ `history` DTO（ソースの時間範囲、検査済み／期待行数、既存／復元件数、検証時刻、保持されているタイムスタンプ精度、および明示的なギャップ）を読み取ります。復旧済みのギャップには、`resolved` の下に説明、検証時刻、および別途のソース ID が表示され、未解決のギャップは引き続き表示されたままになります。検証済みのソース範囲はそれより前の履歴を保証するものではありません。不明な欠損行数は不明のままであり、空のキューによってゼロに変わることはありません。

修復中は設定された保持ポリシーを尊重してください。メトリクスの復旧では、履歴ホライズンを超えるデータポイントが拒否されます。選択されたログホライズンの範囲外にある欠損ログは `expiredRows` としてカウントされ、保全されたソースアーカイブに残されます。再度プルーニングされるためだけに再挿入されることはありません。コミット証明は特定時点における監査を示すものであり、すべてのペイロードの永続的な保持を示すものではありません。データベースバックアップは、ライブテーブルに第 2 のコピーを作成することなく、既存のログ UUID とその完全な内容を独立して証明できます。

### 再現可能なネイティブノードバンドル {#reproducible-native-node-bundles}

ネイティブデーモンのアップデートは、稼働中のバージョンの横に準備します。`package-lock.json` を含むバンドルは `npm ci --omit=dev` でインストールされ、インストーラは候補ディレクトリを公開する前にそのロックファイルへのあらゆる変更を拒否します。ロックファイルのない古いバンドルでもインストールパスは維持されますが、推移的依存関係のバージョンは固定されません。再現可能なフリートロールアウトを準備する際は、ロックファイルを含めて検証してください。

インストールとアクティベーションは分離されています。インストールでは、アーカイブハッシュを検証し、新しい兄弟ディレクトリへインストールして CLI を実行し、生成された依存関係ツリーを記録します。そのバージョンを再利用する場合は、完全なインストールレシートが検証されます。稼働中のリリースをインプレースで修復することはありません。ネイティブ依存関係は、ターゲットの OS、アーキテクチャ、および Node ランタイムに対してビルドおよびテストする必要があります。macOS の固定ランタイムは Linux バンドルではありません。

依然としてアプリケーションプロセスを所有しているデーモンでは、ノード全体の更新に制御された再起動が必要です。最初に、稼働中および停止中の正確なアプリケーションインベントリ、プロジェクトの起動ポリシー、現在のフレームワークバージョン、サービスユニット、プライベート状態、およびレプリケーションキューを取得してください。各アプリケーションは、依存関係が独立していることを宣言するか、可逆的なフレームワークバインディング契約を提供する必要があります。メンテナンス前に、分離されたコピー上で候補バインディングと以前のバインディングの復元の両方を検証してください。ロールバック中はアプリケーションのリリース、認証情報、およびデータを保全してください。バックアップ後に収集されたエントリの上に古いレプリケーションデータベースを復元してはなりません。

アクティベーションの前に、Omnitron は候補の分離されたリーダー、稼働中の Node 実行ファイル、プリロード引数、作業ディレクトリ、およびプライベート環境を使用して、以前にオンラインだったアプリケーションのディスク上のブートストラップ宣言を読み取ります。読み取りに失敗した場合、プロセスが停止されたり依存関係が再バインドされたりする前に遷移が拒否され、CLI と Console は同じアップグレード失敗を受け取ります。環境変数はノード上にとどまり、インベントリや復旧レシートには書き込まれません。同一のブートストラップパスは一度だけチェックされ、オフラインのアプリケーションはインポートされず、クラシックアプリケーションは引き続きそのバインディングおよびヘルス契約によって保護されます。読み取り全体の制限時間は 2 分です。これは現在のアプリケーションバインディングに対してローダーを検証するものであり、分離されたコピー上での候補バインディングのテストを置き換えるものではありません。

宣言の読み取りでは、すべてのワーカーモジュールがインポートされるわけではありません。分離された、またはピン留めされたアプリケーションランタイムを切り替える前に、パッケージハッシュおよびネイティブアドオンだけでなく、完全な物理 npm 依存関係グラフも検証してください。`process`、`buffer`、または `events` として宣言された依存関係は、Node に同名の組み込みモジュールがあっても npm パッケージです。組み込みモジュールで代用するマニフェストはハッシュチェックを通過する可能性がありますが、`process/` などのインポートで失敗します。各登録の検証ツールと依存関係スナップショットを成果物とともに保持し、アプリケーションを停止する前に不完全なスナップショットを拒否してください。

更新は 1 ノードずつ実施してください。次のノードへ進む前に、以前に稼働していたすべてのアプリケーションのヘルス、RPC 認証、およびレプリケーションの進捗を検証してください。デーモンが稼働しているだけではこのチェックを満たしません。[バックエンド引き継ぎワークフロー](./backend-handoff.md)は、別途準備された常駐オーナー遷移の後にのみ利用可能になります。通常のバンドルアップグレードによって、プロセス所有権やシステムアカウントが暗黙的に変更されることはありません。

### ローリングアップグレードとデータベースの置き換え {#rolling-upgrades-and-database-replacement}

マスターとノードは独立してアップグレードします。新しいマスターは `committedIds` と `discardedIds` を含むバージョン付きレシートを付与し、古いノードはその追加フィールドを無視します。新しいノードは古い確認応答も引き続き受け入れ、未検証として記録します。カスタムレシーバへのプッシュのみを行うワーカーは、コントローラをアップグレードする前に認証済みプルをサポートする必要があります。ロールアウトを進める前に、最新のメッシュステータスと新しいレシートを確認してください。

SQLite マイグレーション中も、既存の保留中 ID は変更されません。新しく追加されるエントリは、ワイヤ上で永続的なランダムバッファエポックとシーケンスを使用します。そのため、新しいローカルデータベースがマスター元帳内の以前のデータベースの ID と衝突することはありません。別のエポックからのレシートは拒否されます。データベーススナップショットの復元は、新しいデータベースの作成と同等ではありません。状態全体をまとめて復元し、マスターとリプレイを調整してください。テーブルを手動でコピーしたり、シーケンスを手動でリセットしたりしないでください。

SQLite の証跡には、Titan と Kysera に支えられた公開 Omnitron マイグレーションランナーが使用されます。スキーマ変更とマイグレーション履歴は一緒にコミットされます。このマイグレーションは追加的であり、破壊的な自動ロールバックはありません。古いマスターでも新しいノードバッチを確認応答できますが、そのレシートは未検証のままとなります。ノードがエポック修飾付き ID の発行を開始した後でバイナリをダウングレードするには、明示的な互換性計画が必要です。古いプロデューサは数値 ID に戻り、保留中のエントリを異なる元帳キーで再送信する可能性があります。バックエンドの互換性チェックは、マスターとローカルノードの両方のマイグレーションレジストリを対象とします。以前の破棄を確実に推測することはできないため、マスターマイグレーション `014_replication_receipts` は履歴上の結果を未検証としてマークします。重複排除元帳には保持ウィンドウがあり、無制限の exactly-once アーカイブではありません。

## Linux システムアップデートの配信 {#linux-system-delivery}

登録済みの Linux ホストは、現在のサービスを稼働させたまま、適格なオペレーターおよびホストプランを受信できます。配信と有効化は別の承認として扱ってください。管理者アカウントを使用し、各ホストの元のインボックス ID、マニフェストダイジェスト、およびレビューを保持してください。

| ステージ | コマンド | 保持する証跡 |
| --- | --- | --- |
| ホストの特定 | `omnitron fleet rollout delivery-recipient <node>` | 固定された管理登録情報。ノードに接続せずにコントローラーのレコードを読み取ります。 |
| レシーバーアーカイブの受け入れ | `omnitron fleet rollout import-receiver-catalog <directory>` | 元のアーカイブのローカルカタログレビューおよび独立した適格性証明。 |
| レシーバーのバインド | `omnitron fleet rollout import-receiver <binding>` | 選択された受信者向けのローカルインボックス ID およびマニフェスト。 |
| レシーバーのインストール | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` はダイジェストを返します。`install` と `inspect` には、そのダイジェストと元のマニフェストが必要です。転送前および展開後のボリューム予算は、`/root` と `/root/.omnitron-maintenance/runtime/releases` 上に `runtimeReserveBytes`（容量の 1/64、1〜8 GiB）に加えて、アーカイブ、ベリファイア、ソース、コピー、および丸め分を予約します。確認されたコピー前の予約拒否は `runtime-copy-refused`（`copy-refused.json`、監査 `refused-before-copy`）を記録し、結果不明の空きスロットは `passive-receiver-vacancy`（`replayAuthorized: false`）を記録します。インストール済みの独立したインスペクターで `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...` を使用すると、元のインストールを再実行せずに未解決のパッシブレシーバーを完了できます。インストールを行ってもランタイム選択は変更されません。 |
| オペレーターまたはプランのインポート | `omnitron fleet rollout delivery-import <binding>` | 各配信に対応する個別のローカルインボックスとマニフェスト。 |
| 入力の配信 | `omnitron fleet rollout delivery <operation> <inboxId>` | `review` から取得した受信者ダイジェストを保持してください。これを `operator` または `plan`、および後の `inbox-status` や `inspect` に使用します。カーネルカタログステージング（`stageCatalogRuntime`）は、同一バイトを再アップロードすることなく、検証済みパッシブレシーバーが保持している `runtime.tgz` を標準入力（stdin）経由で再利用します。 |
| 切り替えのレビュー | `omnitron fleet rollout system-transition prepare <inboxId>` | **プラン**インボックス、そのマニフェスト、受信者レビュー、およびネイティブ選択リビジョンを使用します。承認前に、返されたスタックならびにアプリケーション数およびコンテナ数を確認してください。 |
| 直接切り替えの監視またはシール | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` | `system-preview` は保持されたランタイムプレビューと保存されたロールバックブート（`coldStackAdmissionProtocol: 1`、`runtimeRestartProtocol: 1`）を検証します。`observe-prepare` は prepare を繰り返すことなく失敗時に境界付きの `refusal-<hostReview>-<uuid>.json` 診断情報を 1 つ表示します。`observe-external --review <sha256>` は、ホストで受け入れられた `runtime update status --journal` レシートダイジェストを使用して、未試行の schema-5 プラン上で独立して完了した直接インストールを照合します。`system-seal`（または `xec update seal-deploy`）は、置換を開始することなく独立した検証済みオペレーター経由で未確認の直接準備をシールします。 |
| Linux ユーザーマネージャーペア | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | 読み取り専用登録（`user-enrollment`、`schema: 1`、`activationAuthorized: false`）、適格なユーザーマネージャーオペレーターアーカイブの配置（`xec host-operator --user-pair`）、`userDeploymentPolicy` schema-1 プランの監視と配信、および承認済み常駐ユーザーペアコマンド（`kind: 'user'` の `xec update deploy <policy>`）の実行または監視を行います。 |

これらはコマンド名です。必須の入力については固定された CLI の `--help` を確認してください。レビュー済みの切り替えを要求できるのはトランジションの `apply` のみです。`apply` と `recover` のどちらも、`--recipient-review` の受信者ダイジェストに加えて、`--review` に元の準備ダイジェストが必要です。

Linux systemd（リテラルの `systemd-run` 引数を使用する systemd 249 を含む）上で 3 つのロールすべてを無人で直接コールド A→C 置換する場合は、候補 C が `directPairRestartProtocol: 1` をアドバタイズしているとき（Node `22.23.4` または `24.10.0` 上で 2 回連続のネイティブビルドレシート `[A, C]` により適格性が確認され、少なくとも 30 秒間にわたる 3 回の異常チェック後の自動ロールバックをリハーサル済みの場合）に、`xec update deploy <policy>` または `xec update host-auto <policy>` を使用します。`xec update deploy` は次のポリシー登録のために `operation.json` に `acceptedUnits`（owner/guardian ユニットの SHA-256 フィンガープリント）を永続化し、ステージング前・受け入れ時・ロールバック時に承認済みアプリケーションツリーの再配置を検証するポリシー内の `releaseTrees` をサポートし、永続的な受け入れ後に検証済みの重複インボックス `runtime.tgz` ファイルのみをクリーンアップします（一方、`receiverRetentionProtocol: 1` を持つ通常の後継レシーバーインストールは、十分な RPC バジェットが残っている場合にリース下で直前のアップロードの重複 `source/` と `runtime.tgz` のみをリタイアさせ、`inspect` 時には一切実行しません）。大きなアーティファクトを転送する前に、`pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime]` で割り当て済みホストのディスク使用量を検査してください（アイドル優先度の境界付き GNU `du` を実行する前に SSH ピンを確認する読み取り専用の Pipeline を生成します）。Linux ユーザーマネージャーホスト（`kind: 'user'`）の場合は、`omnitron --json fleet rollout user-enrollment <file>` で登録済みホストを読み取り専用で検査し、`xec host-operator <commit> ... --user-pair` で検証済みオペレーターアーカイブを `$OMNITRON_HOME/user-pair-operators/<review>` 配下に登録してから、`xec update deploy <policy>` を実行して、単一レビューのバックエンドステージング、リリース／受信者固定のゲートウェイ保持／検証／解放（`omnitron stack maintenance --user-hold <hex>`）、常駐ユーザーペアのハンドオフ（`verifyManagedBoot`）、および以前にリタイアされた停止済みインストーラーの未公開 `.install-<token>` コピー最大 1 つの受け入れ後リタイアを行います。レビュー済みの `NATIVE.json` に対するリーダーロックからアーカイブのダウンロードを分離するには `xec update fetch <commit> ... --baseline-catalog <file>` を、未確認の直接準備を再実行せずにシールするには `xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]` を、受け入れられた直接インストールまたは検証済みの履歴再配置後にローカルジャーナルの古い `pending: 'prepare'` エントリをリタイアさせるには（不確実な apply には決して使用せず）`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]` を、サービスアカウントの選択済み CLI 用に `runuser` 経由で root 権限を落とす `0700` ランチャーを生成するには `xec host-client` をそれぞれ使用してください。

**応答が失われた場合**は、同じインボックスを保持してください。レシーバーのインストールには `receiver inspect` を使用します。パッシブ配信では、`delivery inbox-status` と `delivery inspect` を比較します。トランジションでは、復旧を検討する前に `system-transition status` / `observe` および元のインスタンスとオペレーターのレシートを確認してください。別の apply リクエストを送信すると、すでに進行中の切り替えが中断されるおそれがあります。

### ホスト側での引き継ぎ処理 {#linux-host-operations}

受信者側では、ファイルを受信する前に `omnitron service system-delivery` が登録済みのエンドポイント、アカウント、および物理インスタンスを確認し、`omnitron service receiver-completion` と `omnitron service receiver-retention` がパッシブレシーバーの完了と直前アップロードのクリーンアップを処理します。また、`omnitron service system-preview` はサービスアカウント下で保持されたランタイムプレビューと保存されたロールバックブートチェックの両方を読み取り、`omnitron service system-transition`（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、`verify-forward`）がレビュー済みの systemd ペアトランジションを監督します（隠しコマンドの `omnitron service system-seal` が未確認の直接準備をシールします）。Linux ユーザーマネージャーホストでは、`omnitron service user-enrollment`（読み取り専用）、`omnitron service user-operator`、`user-pair-prepare`、`user-pair-import`、`user-pair`（`execute`、`observe`）、および隠しワーカーの `omnitron service user-pair-maintenance` が、読み取り専用登録、リースされたオペレーター配置、プランバインド、ゲートウェイ保持、および単発実行を処理します。ホスト側の照合（リコンシリエーション）によって、中断された操作を検査できます。外部置換後のフォワードブートには、別途 `review-forward` ダイジェストが必要です。`omnitron service system-transition-worker` はトランジション機構によって起動される隠しワーカーであるため、手動で呼び出さないでください。

適格性入力、アドミッション条件、レプリカ容量ポリシー、および復旧手順の詳細については、[0.4.48 ホストアップグレードガイド](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-UPGRADES.md)、[レシーバー完了ガイド](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/docs/receiver-completion.md)、[デプロイガイド](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/DEPLOYMENT.md)、および [クラスター容量ガイド](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/CLUSTER-CAPACITY.md)を参照してください。

### クラスター容量とローリングアドミッション {#cluster-capacity-and-rolling-admission}

`omnitron.config.ts` 内のスタックにオプションの `capacity`（`StackCapacity`）を宣言すると、必要レプリカ数（ピーク接続数、ピーク秒間リクエスト数、およびヘッドルームから算出される `serving + reserveNodes`）とオプションの最小ホストコストを計算できます。ローリングクラスターデプロイは、（`<= 30s` 以内の観測結果を持つ）他の準備完了ホストの残数が `required - 1` 未満になると自動的に一時停止し、マイグレーションオーナー、続いて確認済みの空きまたは停止済みスロットを優先し、ノードごとの選択前にスタック全体の Redis データベース割り当てを固定します。追加の確認とステージングには `omnitron topology capacity <project> <stack> [--draft]` を使用してください。

## マルチリージョンパターン {#multi-region-patterns}

独立したリージョンごとに個別のクラスター ID とオーソリティデータベースを使用してください。単一のクロスリージョンコントロールプレーンでは、すべての参加ノードがリースバジェット内に同じ書き込み可能なプライマリへ到達できる必要があります。独立して管理されるノードは、クラスターに登録することなくフリートインベントリとレプリケーションを使用できます。

## 接続損失とデータベースフェイルオーバー {#connectivity-loss-and-database-failover}

分断されたコントローラーは、更新が失敗するかローカルの期限を過ぎると、利用可能な権限を失います。オーソリティのあるプライマリを読み取れないワーカーは、新しい停止エフェクトを拒否します。読み取り可能なスタンバイは停止を承認できません。データベース復旧後は、復元されたリース履歴と受信者が受け入れたエポックを比較してください。より古いエポック、または同じエポックにおける競合するインカーネーションがある場合は照合が必要です。既存のアプリケーションオーナーを保持し、部分的な操作を再試行する前にノードのレシートを確認してください。

## 運用コマンド {#operations}

| 目的 | コマンド |
| ---- | ------- |
| クラスター状態の確認 | `omnitron cluster status` |
| 現在のリーダーシップの解放（管理者） | `omnitron cluster step-down` |
| ノードの登録 | `omnitron node add --name N --host H ...` |
| 全ノードの確認 | `omnitron node check` |
| フリートメンバーとホールドの一覧表示 | `omnitron fleet list` |
| 配置ホールドの設定（ドレイン） | `omnitron fleet drain <member-id> [--apply]` |
| ドレイン済みメンバーの再開 | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| オフラインのドレイン済みメンバーの解放（管理者） | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| ノードごとの接続確認 | `omnitron node check <id>` |
| アラート配信訓練 | `omnitron node alert-drill <node> [--reconnect]` |
| ワーカーメトリクスの照合 | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| フリートステータス | `omnitron fleet status` |
| フリートヘルス | `omnitron fleet health` |
| フリートメトリクス | `omnitron fleet metrics` |

## アンチパターン {#anti-patterns}

- **観測したリーダーを後続の処理の認可として扱うこと。** データベースのトランザクションまたはリモート受信側で、現在のエポックを要求してください。
- **1 つのコーディネーション名前空間内のコントローラーに独立したデータベースを使用すること。** すべての競合ノードは、リカバリ時にエポックを保持する単一の書き込み可能なオーソリティを使用する必要があります。
- **レガシーのピア投票と PostgreSQL リースを混在させること。** 協調作業を受け入れる前に、レビュー済みの計画に従って有効なすべての参加ノードを移行してください。
- **期限切れのリース行を削除すること。** これによりフェンシングエポックがリセットされてしまいます。履歴を削除せずに所有権を解放してください。
- **無制限のプール／ロック待機。** 有限のプール取得デッドラインを設定してください。リース操作では、SQL ステートメントとロック待機にすでに上限が設定されています。
- **`OmnitronSync` を低レイテンシの RPC として扱うこと。** これは公称 15 秒のマスタープル間隔を持つバッチレプリケーションです。デーモン間のリアルタイムな協調には、該当するサービスへの直接の RPC を使用してください。
- **スレーブの `data/daemon-state.db` を編集して伝播を期待すること。** スレーブはマスター設定の下流に位置します。編集内容は次回の同期時に上書きされます。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md#cluster-subsystem) — クラスターの位置づけ
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [サービスリファレンス](./services-reference.md) — `OmnitronFleet`、`OmnitronSync`、`OmnitronNodes`、`OmnitronCluster`
- [デーモン](./daemon.md#daemon-configuration) — クラスター設定フィールド
