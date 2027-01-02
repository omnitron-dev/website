---
sidebar_position: 9
id: "ja/omnitron/cluster"
slug: "/ja/docs/omnitron/cluster"
title: "クラスター + フリート"
description: "マルチノード環境での Omnitron — リーダー選出、状態レプリケーション、フリート操作。"
locale: "ja"
canonicalId: "omnitron/cluster"
canonicalSha256: "75f3a77753550f1c"
---

# クラスター + フリート {#cluster-fleet}

複数のノードで Omnitron を実行する場合、2 つのサブシステムがノード間の連携を担います。**クラスター**（リーダー選出、コントロールプレーンの整合性）と**フリート**（ノードインベントリ、ノード横断クエリ）です。

このページではその両方を解説します。シングルノードの運用者は読み飛ばして構いません。`cluster.enabled: true` を設定するかフリートノードを登録しない限り、これらは動作しません。

検証対象：`apps/omnitron/src/cluster/` および `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts`。

owner、guardian、ノードトポロジおよび Console の用語を視覚的に理解するには、まず[アーキテクチャガイド](./architecture.md)をご覧ください。

## 2 つのロール、2 つのレイヤー {#two-roles-two-layers}

| レイヤー | 概念 | サービス ID |
| ----- | ------- | ---------- |
| Cluster | 少数のデーモン間でのリーダー / フォロワー | `OmnitronCluster` |
| Fleet | ノードインベントリ、ノード横断フリート操作 | `OmnitronFleet`, `OmnitronNodes` |
| State sync | デーモン間のバッチレプリケーション | `OmnitronSync` |

`role: master` のデーモンがコントロールプレーンとなります。`role: slave` のデーモンは自律的に動作し、`OmnitronSync` を介してマスターへ同期します。オプションのクラスター連携は `OmnitronCluster` を通じて現在のデータベースリース保持者を観測しますが、アプリケーションの所有権を自動的に移行することはありません。

## 使い分け {#when-to-use-what}

| 構成 | 使用する機能 |
| ----- | --- |
| 単一マシン、HA 不要 | どちらも不要 — デフォルトの `role: master`、クラスターなし |
| 複数マシン、リーダー概念なし（各デーモンが独立） | Fleet — ノードを登録し、ノード横断でクエリを実行 |
| 共有された権限観測を必要とする複数コントローラー | オプションの PostgreSQL リース連携（外部への副作用には引き続き受信側のフェンシングが必要） |
| 中央マスターに同期する自律エッジを備えたマルチリージョン | Fleet + master-slave ロールパターン（クラスターは不要） |

## PostgreSQL を権威ソースとする連携 {#postgresql-authoritative-coordination}

`LeaderElection` はオプションの `@omnitron-dev/titan-database/coordination` プロバイダーを使用するようになりました。`titan_database_leases` の行には、コントローラーの識別子、プロセス生存期間ごとに新規生成されるインカーネーション、永続的な 10 進数エポック、および PostgreSQL によって計測された有効期限が記録されます。マイグレーション `016_cluster_lease` は Omnitron のマイグレーションファサードを通じてこのテーブルを作成します。プロバイダーは起動時にテーブルを作成しません。

これは従来のピア選出実装を置き換えるものです。`requestVote` と `leaderHeartbeat` は RPC メソッドではなくなりました。リモートの呼び出し元が自身をリーダーとして宣言したり、タームを変更したり、選出を抑止したりすることはできません。残りのすべてのクラスター RPC メソッドには認証された権限が必要です。

リースの取得と更新は同期的にコミットされます。競合するノードは同一のデータベース行を通じて直列化され、リースを解放しても行を削除せずエポックが保持されます。新しい所有者にはより大きなエポックが割り当てられます。期限切れのグラントは更新できず、以前の所有者が後続の所有者のリースを解放することもできません。10 進数文字列により、JavaScript の安全な整数範囲を超えるエポックも保持されます。

PostgreSQL は[競合認識型の挿入](https://www.postgresql.org/docs/current/sql-insert.html)、[行ロック](https://www.postgresql.org/docs/current/explicit-locking.html)、および[データベースクロック](https://www.postgresql.org/docs/current/functions-datetime.html)を提供します。すべての競合ノードは同じ書き込み可能なデータベースを使用する必要があります。また、そのリカバリ / フェイルオーバーポリシーではコミット済みのエポックが保持されなければなりません。これはデータベースを基盤とした連携であり、独立した Raft クォーラムやレプリケートされた Omnitron コマンドログではありません。

### 権限と副作用のフェンシング {#authority-and-effect-fencing}

ワーカーは、コントローラーの Ed25519 署名を検証し、書き込み可能な PostgreSQL プライマリ上の現在のリースを読み取った後にのみ、マネージドスタックの停止を受け入れます。署名付きプランには、登録済みのクラスターおよびノード、ソースプロジェクトとスタック、owner リビジョン、アプリケーション世代、不変のコンテナ ID、および有効期限がバインドされます。ワーカーは受け入れた最大のエポックを自身の永続状態に記録し、アプリケーションのシャットダウン、インフラストラクチャの廃止、コンテナの削除の各ステップの間で権限を再確認します。リースが失われると部分的な停止状態が残る可能性があります。続行する前にノードごとの結果を確認し、現在のリーダーから新しいプランを取得してください。権限移譲前に受け入れられた作業は完了する場合があります。到達不能なノードは未確認のまま残ります。

同一の PostgreSQL トランザクション内で副作用を実行するには `PostgresLeaseStore.withLease` を使用してください。受信側プロトコルは `stack.stop` と `stack.resume-installed` をサポートしています。リカバリでは、最後のノード停止、アプリケーション世代、保持されたリリース、起動設定、および配置が新しい署名付き操作にバインドされます。各ノードは、owner を開く前および各起動をディスパッチする前にライブリースを確認します。すでに受け入れられた起動はリーダーシップの移譲をまたいで完了する場合がありますが、後続の起動には現在の権限が必要です。リカバリプランの受け入れウィンドウは 5 分間です。新規デプロイメントやインフラストラクチャのプロビジョニングには個別の受信側アダプターが必要です。[インストール済みアプリケーションの再開](./projects.md#resume-installed-applications)を参照してください。ステートフルなフェイルオーバーには、さらにデータサービス側で強制されるフェンスが必要です。[デリバリーゲート](./release-readiness.md)を参照してください。

コントローラーは、データベースリクエストの**前**から単調増加時間（モノトニックタイム）とホストの一時停止に対するウォールクロック有効期限ガード（およびリース延長前の `NodeLease.authorizeRenewal` チェック）を用いてローカルの鮮度を制限します。遅延した応答によって新しいフルの生存期間が開始されることはありません。データベース障害、更新の失敗、または確認の期限切れが発生すると、コントローラーはフォロワーになります。シャットダウンやオペレーターによるステップダウン要求の後に、保留中のリクエストがコントローラーを復活させることはありません。

### コントローラーまたはワーカーの登録 {#enroll-a-controller-or-worker}

共有の権威データベースに Omnitron マイグレーション `016_cluster_lease` を適用します。デーモンサービスの環境変数に `OMNITRON_CLUSTER_DATABASE_URL` を設定してください。コントローラーには `titan_database_leases` に対する `SELECT`、`INSERT`、`UPDATE` 権限を付与し、ワーカーには `SELECT` のみを付与します。リモート接続には `sslmode=verify-full` が必要です。確認済みのリース書き込みを保持するデータベースフェイルオーバーポリシーを使用してください。

インスタンス専用の `$OMNITRON_HOME/config.json` に次のフィールドを設定します。参加者間で同じクラスター ID を使用し、インストールごとに一意で安定した受信側 ID を割り当ててください。スタックトポロジ内で各ターゲットの一致する `nodeId` を固定します。ノードのアドレスは、割り当てを受け入れた識別子とは独立して変更できます。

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

2 つのタイミングフィールドはオプションです。各リースは少なくとも 3 回分のハートビート間隔をカバーする必要があります。コントローラーには選出のためのローカルフリート識別子も必要です。ワーカーの永続登録は、再起動時に設定が欠落していたり異なる識別子が指定されたりすると拒否されます。通常の単一コントローラー構成のフリートでは、デフォルトの無効モードを使用できます。

## `OmnitronCluster` RPC サービス {#omnitroncluster-rpc-service}

| メソッド | 認証 | 効果 |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin またはコントロールプレーンサービス | 連携方式、権限の理由、エポック、観測されたリーダー、リースの鮮度 |
| `stepDown()` | administrator | ローカルで降格し、現在のエポックを解放して、再立候補まで 1 リース間隔待機する |
| `isLeader()` | viewer/operator/admin またはコントロールプレーンサービス | このコントローラーが現在確認済みの有効なグラントを保持しているかどうか |

```bash
omnitron cluster status
omnitron cluster step-down
```

ステータスには `coordination: 'postgres-lease'`、`authority`、`reason`、`leaseExpiresAt`、`leaseRemainingMs`、`effectFencing: 'recipient-required'`、およびこのバックエンドでサポートされる受信側操作を示す `fencedOperations` が含まれます。自動化処理では `omnitron --json cluster status` を使用してください。`participant` はコントローラー、登録済みワーカー、スタンドアロンデーモンを区別します。ワーカーは登録済みの識別子を報告します。診断サービスを持たないレガシーピアは未知の参加状態となり、CLI はゼロ以外の終了ステータスを返します。リカバリの事前チェックでは、プロセスオーナーのケイパビリティと保持された証跡を個別に確認します。
`term` は 10 進数のエポック文字列、または権限が観測されていない場合は `null` になります。期限切れの観測には `leaderId` が含まれません。以前の `votedFor` フィールドは削除されました。CLI は Console のノード診断に返されるものと同じ権限および理由を報告します。

リースの解放を確認できない場合、ステップダウンは失敗を報告します。ローカルのコントローラーは降格されたままとなり、データベースリースは通常どおり期限切れになります。別のコントローラーがすでに引き継いだと主張することは決してありません。また、プロセスのシャットダウン時には、権限を解放する前に保留中の取得・更新結果を無効化します。

### アップグレードの境界 {#upgrade-boundary}

バックエンドを置き換える前に、追加型のスキーマ拡張を準備し、検証済みのロールバック成果物を保持してください。既存の master/slave プロセスではクラスター連携を有効にする必要はありません。有効化されたコントロールプレーン内でレガシーのピア選出コントローラーとリースコントローラーを混在させないでください。新しい連携モードを受け入れる前に、すべての参加者でレガシー選出を無効化してください。この変更単体では、実行中のワークロードを移行したり、ステートフルなフェイルオーバーの安全性を証明したりすることはありません。

## 設定同期 — `ConfigSyncService` {#config-sync--configsyncservice}

コントローラーでクラスターの起動が成功すると、デーモンは設定ハッシュトラッカーを作成します。このトラッカーは比較および同期用のヘルパーを公開しています。コントローラー間での ecosystem ファイルの自動配布はデーモン起動時には組み込まれていません。レビュー済みの宣言は各コントローラーに個別にプロビジョニングしてください。

## `OmnitronFleet` RPC サービス — ノードインベントリ {#omnitronfleet-rpc-service--node-inventory}

クラスターとは異なる仕組みです。フリートは登録済みノードの任意の集合であり、リーダー選出を必要としません。

| メソッド | 認証 | 効果 |
| ------ | ---- | ------ |
| `listNodes()` | viewer | 登録済みの全フリートノード |
| `getNode({nodeId})` | viewer | ID による単一ノード取得 |
| `getSummary()` | viewer | 集約されたヘルス状態および件数 |
| `registerNode(registration)` | operator | フリートにノードを追加 |
| `removeNode({nodeId})` | operator | 削除 |
| `setRole({nodeId, role})` | operator | 昇格 / 降格 |
| `drainNode({nodeId})` | operator | エンドポイントの配置保留を設定（`{ success, drainRevision }`）。実行中のプロセスは稼働を継続 |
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

`FleetSummary` はオンライン / オフラインの件数とあわせて `drainingNodes` も報告します。ドレインを実行すると、その正確なエンドポイント（大文字小文字を区別しない `host` + `port`）に受け入れ保留が設定され、新規配置からはスキップされる一方、実行中のワークロードは明示的に移行または停止されるまで稼働を続けます。

### フリートの死活監視 {#fleet-liveness}

マスタースケジューラは設定されたヘルスチェック間隔で自身の登録済み行を更新します。リモートのヘルス状態および接続性は、登録済みノードに対するチェックおよび認証済みメッシュ観測から取得されます。呼び出し元が任意のノード ID を指定して死活状態を更新することはできません。

フリートのオフライン検出しきい値は `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs`（デフォルト `90_000 ms`）によって制御されます。

## `OmnitronNodes` — 拡張ノード管理 {#omnitronnodes--extended-node-management}

フリートサービスがライブレジストリを保持するのに対し、`OmnitronNodes` は**登録済みインベントリ**（宣言されたノード、SSH 認証情報、ヘルス履歴）を保持します。両者は一部重複しますが、異なる目的を担っています。

主なメソッドカテゴリ：

- **インベントリ**：`listNodes`、`getNode`、`addNode`、`updateNode`、`removeNode`。
- **接続性**：`checkNodeStatus`、`checkAllNodes`、`triggerNodeCheck`。
- **履歴**：`getCheckHistory`、`getUptimeBar`、`getNodeHealthSummaries`。
- **SSH**：`listSshKeys`。
- **チェック設定**：`getCheckConfig`、`setCheckConfig`（ping / SSH / omnitron タイムアウト）。
- **Linux ロールアウトおよび登録（admin）**：`inspectUserEnrollment`、`completeSystemReceiver`、`sealSystemPreparation` に加え、配信、プレビュー、移行、およびユーザーペア操作（合計 56 個のパブリックメソッド）。

### アップタイムバー {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` は、時間セグメントごとにバケット化されたヘルス履歴を返します。Web アプリはこれを緑・黄・赤の稼働率バーの表示に使用します。

| パラメータ | デフォルト（RPC メソッド） |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000`（1 バケットあたり 5 分） |

各バケットは ping / omnitron の稼働率を `0.0–1.0` の割合として報告します。（デーモンの health-monitor ワーカーはより長い保持期間 — `retentionDays: 90`、`uptimeIntervalMs: 86_400_000` — を維持しますが、それらはチェック履歴の保存を制御するものであり、このメソッドのデフォルトのウィンドウ分割には影響しません。）

## 状態同期 — `OmnitronSync` サービス {#state-sync--omnitronsync-service}

マスター・スレーブ間のレプリケーション機構です。スレーブはメトリクス、ログ、トレース、およびアラートイベントをローカルに収集します。マスターは認証済みの Netron 接続経由で 15 秒ごとにバッチを取得（pull）して取り込み、その後、受理済み、重複、または明示的に破棄された ID に対して確認応答（acknowledge）を返します。失敗したエントリは保留中（pending）のまま残ります。

| メソッド | 効果 |
| ------ | ------ |
| `drainBuffer({limit?})` | スレーブ側：定期同期を待たずに保留中のデータを取得する |
| `ackDrained({ids, receipt?})` | ID をアトミックに解放し、コミット済み、破棄済み、または未検証の結果を記録する |
| `getSyncStatus()` | 計測されたキューのバイト数／経過時間、永続的なレシート履歴、連続的な進捗、および記録された損失 |

保持されている履歴については、[コントローラーの整合性照合（reconciliation）](#reconcile-historical-metric-receipts)を通じて `readUnverifiedMetrics` および `acknowledgeReconciliation` を使用してください。マシン専用メソッドである `issueAlertDrill` と `inspectAlertDrill` は、[アラート配信ドリル](./observability.md#alert-drill)のワーカー側機能を提供します。

### 接続資格情報 {#connection-credentials}

登録済みノードに対して、コントローラーは常にデーモンへの Xec SSH トンネルを開設し、数値のループバックリスナーに対してのみベアラートークンを提示します。到達可能なパブリック TCP ポートのみでは、liveness probe（生存確認プローブ）のみが許可されます。組み込みのメッシュダイヤラーは、各ノードに対して有効期限 5 分間の `service_role` 資格情報を発行します。期限切れの 30 秒前に同じ Netron ピア上でその資格情報を更新し、並行する呼び出しやハートビート読み取りを統合（coalesce）します。SSH トンネルおよび実行中の操作は維持されます。ノードは各呼び出し時に、署名されたアイデンティティとその有効期限を独立して検証します。

資格情報の更新には 10 秒のデッドラインが設定されています。失敗すると待機中の操作のディスパッチが阻止され、新しい資格情報で再接続が行われますが、アプリケーションのミューテーション（変更操作）がリプレイされることはありません。署名が拒否された場合はキャッシュされたノード署名シークレットがクリアされますが、トランスポートのタイムアウトではシークレットが誤っていると見なされません。メッシュのステータスには、資格情報の内容自体を含めずに `credentialExpiresAt`、`credentialRefreshedAt`、および `lastCredentialError` が公開されます。CLI と Console は、期限切れのアイデンティティと健全な認証済み接続を区別して表示します。

呼び出しごとのトークン有効期限を導入する際は、ノードよりも先にマスターを更新してください。古いマスターは受け入れ済みピアのアイデンティティを更新できません。カスタムダイヤラーでは `refreshCredential` および `expiresAt` を提供できます。更新不可能な資格情報の場合は、期限切れ後に新しい接続が必要になります。平文の未認証接続では生存確認（liveness probe）は可能ですが、レプリケーションは実行できません。

メッシュ認証では、リモートデーモンが有限の有効期限を持つ `service_role` プリンシパルを確認する必要があります。ping は到達可能性を証明します。アドミッションのためのリリースバージョンの読み取り、アウトボックスのポーリング、およびコマンドの発行には、すべて認証済みのピアが必要です。同じデーモンアドレスを指す複数のノード ID が登録されている場合、登録が一意になるまでそのアドレスは制御に利用できません。

スタックのデプロイでは、メッシュと同じ登録済みデーモンホスト、ポート、およびオプションのノード ID を使用します。レジストリまたはトラストストアで障害が発生した場合、SSH ディスパッチの前にデプロイが停止します。

SSH ブートストラップでは、承認する前に観測されたホストフィンガープリントを独立して信頼されたコピーと比較してください。自動化では、正確なホスト、SSH ポート、およびユーザーに対して登録されたピン（pin）を使用します。ピンがない場合、Xec はコントローラーアカウントの `known_hosts` に既存の一致するエントリがあることを要求します。新しいマシンが資格情報を受け取るには、事前の明示的な信頼判断が必要です。[接続前にホストキーを検査・承認する手順](./terminal.md#verify-the-host-before-connecting)を参照してください。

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
- スレーブは、有効化されたデータカテゴリを `synchronous=FULL` のローカル SQLite WAL にバッファリングします。設定されたバイト上限に達すると、未配信の最も古いエントリが退避（evict）される場合があり、これらの損失は記録されます。
- 認証済みの再接続後、マスターからのプルが再開されます。失敗したエントリはバッファに保持されたままになります。
- 接続のリトライには指数バックオフが使用され、アプリケーションプロセスは独立して動作を継続します。
- べき等なバッチ — 安全にリトライ可能です。
- 競合解決：設定についてはマスターのタイムスタンプが優先され、スレーブデータは追記専用（append-only）となります。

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

マスターがオフラインの場合でも、スレーブ側のアプリケーションは独立して稼働し続けます。レプリケーションは設定されたバッファ上限までデータを保持します。マスターが復帰すると、後続のスイープ処理で保留中のデータが排出（drain）されます。また、ステータスには発生した損失の証跡も保持されます。

### 接続、バックログ、配信を個別に読み取る {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` および Console のノード詳細では、ブラウザセーフな `@omnitron-dev/omnitron/sync-reading` エントリーポイントを通じて同じ解釈が使用されます：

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

接続済みの RPC チャネルは到達可能性を示すものであり、レプリケーションの進行を示すものではありません。マスターが進捗を報告するには、最新のステータスが必要です。空のキューは「排出済み（drained）」であり、直近の確認応答（acknowledgement）がありキューが新しい場合は「追従中（keeping up）」です。古い保留データがある場合は「追いつき中（catching up）」となり、直近の確認応答がないキューは「遅延中（behind）」となります。経過時間は送信元ノード側で計測されるため、ホスト間の時刻ずれ（clock skew）によって偽の遅延が生じることはありません。

新しいノードは正確な UTF-8 ペイロードバイト数を報告します。`bufferSize` は保留中のペイロードを対象とし、`retainedBufferSize` には保持期間中の解放済みエントリも含まれます。いずれも SQLite、そのインデックス、または WAL のファイルシステム上のサイズではありません。トランザクショントリガーによって維持されるシングルトンとインデックス付きのシークにより、ポーリングごとにキュー全体をスキャンすることなくステータスを取得できます。レガシースキーマでは計測に基づくフォールバックが使用されます。

オプションの `evidence` オブジェクトは、デーモンの置き換えや通常の保持処理を経ても維持されます：

| フィールド | 意味 |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | 記録された履歴の範囲。これより前のデータについては保証されない |
| `producedThrough` | このバッファ内で生成されたローカルシーケンスの最大値 |
| `releasedThrough` | 保留中ではなくなった連続シーケンス。破棄や退避（eviction）を含む場合がある |
| `committedThrough` | `firstTrackedId` からの連続した永続的ペイロードレシート。保留中、未検証、または損失したエントリの位置で停止する |
| `committedRows` | 初回のデータベースコミット、または後続のペイロードに紐づく整合性照合によって確認されたエントリ数 |
| `discardedRows` | 拒否を記録した後に解放された、恒久的に拒否されたエントリ数 |
| `unverifiedRows` | 永続的なペイロード証明を持たない解放済みエントリ数 |
| `evictedRows` | ローカルバッファ上限により削除された未配信エントリ数 |
| `lastCommittedAt`, `lastLossAt` | 確認されたコミットおよび既知の損失に関する永続化済みタイムスタンプ |
| `reconciliation` | 後続の `verifiedRows`、`restoredRows`、`lastReconciledAt`、および証明スコープ（`master` または `source`） |

`unverifiedRows` がゼロであることは、`firstTrackedId` から始まるこの記録済みエポックを対象としています。古いバッファ行はレシート会計導入前のレシーバーによるものであるため、`syncOutcome = NULL` となる場合があります。その不在は永続化と損失のいずれも証明するものではなく、この整合性照合フロンティアの範疇外であるため、暗黙的に認定されることはありません。

これらのシーケンスフィールドは整数精度を保つため文字列になっています。最初の追跡エントリより前にフロンティアがある場合、連続したレシートがまだ証明されていないことを意味します。各カウンターは指定された追跡エポックに適用されます。キューが空になっても損失の記録は可視のまま残り、再起動や保持処理のパスによって消去されてはなりません。

マスターは各レシートの結果をデータと同じトランザクション内で永続化します。応答の損失やバッチの再送が発生してもその結果は保持され、過去に破棄されたものがコミット済みの重複になることはありません。破棄の記録に失敗した場合、送信元はそのエントリを保留中のまま保持します。マイグレーション `015_persistent_metrics` 以降、メトリクスはその同じトランザクション内で Titan の PostgreSQL アダプターを介して書き込まれます。したがって、成功したレシートはペイロードとその台帳エントリの両方がコミットされたことを証明します。元の計測タイムスタンプおよび認証済みの送信元ノードは保持されます。

更新されたスレーブデーモンでは、Titan の SQLite アダプターがチャート履歴とレプリケーションアウトボックスを単一のトランザクションで書き込みます。アウトボックスへの書き込みが失敗すると両方がロールバックされ、同じサンプル ID でのリトライによって重複がエンキューされることはありません。これにより、遅延サンプルをスキップする可能性があったポーリングウォーターマークが置き換えられました。チャート保持処理によって未配信のアウトボックスエントリが削除されることはありません。

過去の `unverifiedRows` はアップグレードによって自動的に昇格されるわけではありません。古いインメモリ宛先は、元のサンプルを永続化せずに値を受信していた可能性があります。古いノードでも新しい永続レシートを即座に受け取ることはできますが、アトミックなローカルアウトボックスを利用するにはノード自身のバックエンド更新が必要です。バッファ上限および既知の損失カウンターは引き続き適用されます。詳細は[メトリクス永続化の診断](./observability.md#metric-persistence-and-confirmation)を参照してください。

### 過去のメトリクスレシートの整合性照合 {#reconcile-historical-metric-receipts}

保持されている解放済みメトリクスエントリを検査するには、`omnitron --json node reconcile <node>` を使用します。特定された履歴の修復を意図する場合は `--restore` を追加してください。ページはエントリ数とバイト数によって制限され、送信元のエポック／フロンティアを固定し、キーセットカーソルを返します。通常の収集およびレプリケーションは独立して継続されます。

サンプルは、メトリクス名、アプリケーション、送信元ノード、ラベル、元のタイムスタンプ、および値がすべて一致する場合にのみ一致と見なされます。リサンプリングされたチャートは正確なソースサンプルではありません。異なる内容で同じアイデンティティを再利用するとトランザクションは失敗します。欠落した履歴は、通常の取り込みと同じ安定したサンプルアイデンティティおよび Titan PostgreSQL アダプターを使用して復元されます。古いポイントを復元しても、最新のゲージ値は置き換えられません。

マスターの `sync_reconciliations` ジャーナルには、新しい `present` または `restored` の証明、ペイロードハッシュ、サンプルアイデンティティ、送信元エポック、元の台帳結果、レシート ID、および検証時刻が記録されます。復元されたサンプル、証明、およびサマリーカウンターはまとめてコミットされます。元の `sync_ingested` クレームは保持されます。現在の修復によって、レガシーレシーバーが元の配信時にデータをコミットしたことまでは証明されないためです。

送信元では、証明が依然として保持されている不変のペイロードおよびエポックと一致する必要があります。そのジャーナル、`unverifiedRows` のデクリメント、および `committedRows` のインクリメントは、単一の SQLite WAL/FULL トランザクションでコミットされます。確認応答では送信元スナップショットを読み取る前に SQLite ライターを予約するため、並行するライブ取り込みによって遅延された読み取りから書き込みへのアップグレードが無効化されることはありません。元の `syncOutcome` と `syncedAt` は変更されません。繰り返されたページや応答の損失によって、エントリが二重にカウントまたは復元されることはありません。失敗後は同じカーソルでリトライしてください。キューのリセットやデータベースの復元は不要です。他のカテゴリ、パージ済みのペイロード、拒否されたエントリ、競合する内容、および別のエポックは、このメトリクス復旧パスでは認定できません。

このオプションのジャーナルは、Titan/Kysera を介したパブリックな Omnitron マイグレーションランナーを使用し、独自のチェックサム付き `sync_reconciliation_migrations` 履歴を持ちます。これにより 2 つのテーブルが追加され、コアレジストリは変更されません。同じコードでビルドされたレビュー済みワーカーは、アプリケーションの所有権やサービスユニットを変更することなく、稼働中のデーモンと並行して古いノードの整合性照合を実行できます。ワーカーをピン留めして検証し、ノードの既存のネイティブ依存関係を使用し、まず古いランタイムでデータベースを再オープンできるかテストしてください。通常の CLI は RPC を使用し、暗黙的にワーカーをインストールすることはありません。

復元は `monitoring.metrics.historyMaxAge` を尊重します。すでにコミット済みで保持期間後に失われたデータが暗黙的に復活することはありません。証明は過去のコミットを記録するものであり、無期限のペイロード保持やレプリカ／バックアップの可用性を保証するものではありません。証明ジャーナルはチャートやキューの保持とは独立して、完全なペイロードを含めずにハッシュとアイデンティティを保持します。未解決の履歴ギャップまたは記録された損失が残っている間は、連続フロンティアは保守的であり、以前の境界に留まる場合があります。すべてのギャップが解消され、既知の損失がなくなった場合にのみ、その不確実性を超えて前進します。CLI と Console は検証済み／復元済みカウントを未解決の履歴と区別して表示し、読み取り不可能な証明ジャーナルは明示的な診断エラーとして扱われます。

### 配信レシート以前の履歴 {#history-before-delivery-receipts}

`firstTrackedId` より前のデータには、元の永続的な配信証明が存在しません。通常の `node reconcile` コマンドは、意図的に追跡対象フロンティア（tracked frontier）の内側にとどまります。別途保持履歴の監査（retained-history audit）を行うことで、元の主張を書き換えたりそのフロンティアを遡及的に移動させたりすることなく、現在何が存在するかを確定できます。

レガシー履歴を復旧する際は、次の順序で進めてください。

1. キューの保持期間によってさらなる証拠が削除される前に、元のノード上で一貫性のある SQLite スナップショットを保全します。古いスナップショットおよび PostgreSQL バックアップの棚卸しを行い、検証用データベースや合成スモークテストのレコードは除外します。
2. 重複するソース ID をその完全な内容と照合して検証します。元のバッファシーケンスまたはログ UUID によって、繰り返されたスナップショットを統合します。ソースファイルのハッシュ、正確な時間境界、行数、および欠落しているシーケンス範囲を記録します。
3. 境界付きのページを送信先と照合して検査します。メトリクスは、元の名前、値、タイムスタンプ、および正規化されたラベルと一致している必要があります。再サンプリングされたゲージは元の測定値ではありません。古い SQLite ログは、送信されたマイクロ秒シーケンスではなくミリ秒単位で保持されていました。すべての構造化フィールドおよび同一レコード数を含め、保持されている精度で比較してください。
4. 欠落している適格なレコードのみを復元します。`reconcileHistoryPage` は Titan の PostgreSQL トランザクションアダプターを使用し、ペイロード、ページ証明、および進捗カウンターを永続的な PostgreSQL 設定とともに一括コミットします。認証済みトランスポート、ネイティブランタイム、およびメモリ／ページ予算は、レビュー済みのメンテナンスワーカー内で明示的に維持してください。デーモンがこれらを暗黙的にインストールまたは実行することはありません。
5. 復旧後に読み取り専用のコンテンツ比較を再度実行します。未解決の範囲や精度上の制約を含め、スナップショットと監査レポートを保全します。

生ファイルは、データベーススナップショットに存在しない追加のイベントを提供できる場合があります。アクティブなファイルの固定バイト範囲を含め、元のファイルをホスト上に保全してください。信頼できる絶対タイムスタンプと曖昧さのないイベント ID を持つレコードのみをインポートしてください。挿入前に、完全な構造化コンテンツと既存イベントの時刻およびメッセージの両方を確認してください。メタデータの不一致は明示的な未解決ケースであり、重複を追加したり古い行を上書きしたりする許可ではありません。日付のない行や不完全な複数行レコードはアーカイブしたままにしてください。物理行数は失われたイベント数ではありません。

時刻とメッセージの衝突は、追加の識別証拠がある場合にのみ解決できます。たとえば、隣接する 2 つのライフサイクルレコードが、同じミリ秒に異なる `workerId` 値を記録している場合があります。それらを 2 つのイベントとして扱う前に、元の行、そのハッシュ、および保存されているすべてのフィールドを比較してください。メタデータ値が異なるというだけでは、イベントが欠落しているのか、それとも同じイベントが変換されたのかを判断できません。

レビュー済みの復旧は、`resolvesGap` を持つ新しい `HistoryManifest` として記録します。これには `sourceId`、`gapIndex`、`gapDigest`（`historyGapDigest` から取得）、`evidenceDigest`、および簡潔な `explanation` を含めます。この参照は、同じノードおよびカテゴリ上の検証済みソースと一致し、新しいソースの期待件数と等しい既知の正のギャップ件数を持っている必要があります。元のマニフェストおよびページ証明は変更されません。不明な件数、変更されたフィンガープリント、競合する復旧、および期限切れレコードはギャップを閉じることができません。すべての期待行と正しいハッシュチェーンを備えた最終トランザクションのみが、独立した復旧証明を公開します。これらはレビュー済みのメンテナンス操作であり、任意の解決フラグを受け付ける新しい RPC ではありません。

`sync_history_sources` は不変のマニフェストと進捗を格納し、`sync_history_pages` は順序付けられたページハッシュとコミット結果を格納します。それらの独立したチェックサム付きマイグレーション履歴には、Omnitron/Titan/Kysera ランナーが使用されます。ページはハッシュチェーンを形成し、その最終ダイジェストと合計行数はソースマニフェストと一致している必要があります。応答が失われた場合は同じページを再送できますが、変更されたデータ、壊れたチェーン、または競合する ID はトランザクションを失敗させます。部分的なインポートは明示的に部分的なまま残ります。通常の取り込み、ライブゲージ、ソースカウンター、およびアプリケーションの所有権は影響を受けません。

カバレッジを検査するには、`omnitron node check <node>` を実行するか、Console のノード診断で **レシート以前の履歴 · カバレッジとギャップ** を展開します。どちらも同じ `history` DTO（ソースの時間境界、チェック済み／期待行数、現在存在／復元済み件数、検証時刻、保持されているタイムスタンプ精度、および明示的なギャップ）を読み取ります。復旧されたギャップには、その説明、検証時刻、および独立したソース ID が `resolved` の下に表示され、未解決のギャップは引き続き表示されます。検証済みのソース範囲は、それ以前の履歴を保証するものではありません。欠落行数が不明な場合は不明のままであり、空のキューによってゼロに変わることはありません。

修復中は、設定された保持ポリシーを尊重してください。メトリクス復旧では、履歴ホライズンを超えるポイントが拒否されます。選択されたログホライズン外の欠落ログは `expiredRows` としてカウントされ、保全されたソースアーカイブ内に残ります。再度プルーニングするためだけに再挿入されることはありません。コミット証明は特定時点での監査を記述するものであり、すべてのペイロードを永久に保持するものではありません。データベースバックアップにより、ライブテーブルに 2 つ目のコピーを作成することなく、既存のログ UUID とその完全な内容を独立して証明できます。

### 再現可能なネイティブノードバンドル {#reproducible-native-node-bundles}

ネイティブデーモンのアップデートは、実行中のバージョンの隣に準備します。`package-lock.json` を含むバンドルは `npm ci --omit=dev` でインストールされ、インストーラーは候補ディレクトリを公開する前にそのロックファイルへのあらゆる変更を拒否します。ロックファイルのない古いバンドルは従来のインストールパスを維持しますが、推移的依存関係のバージョンは固定されません。再現可能なフリートロールアウトを準備する際は、ロックファイルを含めて検証してください。

インストールとアクティベーションは分離されています。インストールではアーカイブハッシュを検証し、新しい兄弟ディレクトリにインストールしてその CLI を実行し、得られた依存関係ツリーを記録します。そのバージョンを再利用する場合は、完全なインストールレシートを検証します。実行中のリリースをインプレースで修復することはありません。ネイティブ依存関係は、ターゲットの OS、アーキテクチャ、および Node ランタイムに対してビルドおよびテストする必要があります。macOS の固定ランタイムは Linux バンドルではありません。

まだアプリケーションプロセスを所有しているデーモンでは、完全なノードアップデートのために制御された再起動が必要です。最初に、実行中および停止中の正確なアプリケーションインベントリ、プロジェクトの起動ポリシー、現在のフレームワークバージョン、サービスユニット、プライベート状態、およびレプリケーションキューを取得してください。各アプリケーションは、依存関係が独立していることを宣言するか、可逆的なフレームワークバインディング契約を提供する必要があります。メンテナンスの前に、分離されたコピー上で候補バインディングと以前のバインディングへの復元の両方を検証してください。ロールバック中はアプリケーションのリリース、認証情報、およびデータを保全し、バックアップ後に収集されたエントリの上に古いレプリケーションデータベースを復元しないでください。

アクティベーションの前に、Omnitron は候補の分離されたリーダーを使用して、以前にオンラインだったアプリケーションのディスク上のブートストラップ宣言、サービス提供中の Node 実行可能ファイル、プリロード引数、作業ディレクトリ、およびプライベート環境を読み取ります。読み取りに失敗すると、プロセスが停止されたり依存関係が再バインドされたりする前に遷移が拒否され、CLI と Console は同じアップグレード失敗を受け取ります。環境はノード上にとどまり、インベントリや復旧レシートには書き込まれません。同一のブートストラップパスは 1 回だけチェックされ、オフラインのアプリケーションはインポートされず、クラシックアプリケーションは引き続きそのバインディング契約とヘルス契約によってカバーされます。読み取りには合計 2 分間のデッドラインがあります。これは現在のアプリケーションバインディングに対してローダーを検証するものであり、分離されたコピー上で候補バインディングをテストする代わりにはなりません。

宣言の読み取りではすべてのワーカーモジュールがインポートされるわけではありません。分離されたランタイムまたはピン留めされたアプリケーションランタイムを切り替える前に、パッケージハッシュおよびネイティブアドオンだけでなく、完全な物理 npm 依存関係グラフを検証してください。`process`、`buffer`、または `events` として宣言された依存関係は、Node に同名の組み込みモジュールが存在する場合でも npm パッケージです。組み込みモジュールで代替するマニフェストは、ハッシュチェックを通過しながらも `process/` などのインポートで失敗する可能性があります。各登録の検証ツールと依存関係スナップショットを成果物とともに保持し、アプリケーションを停止する前に不完全なスナップショットを拒否してください。

一度に 1 つのノードを更新してください。次のノードに進む前に、以前に実行中だったすべてのアプリケーションのヘルス、RPC 認証、およびレプリケーションの進捗を検証してください。デーモンが実行中であるだけでは、このチェックを満たしません。[バックエンド引き継ぎワークフロー](./backend-handoff.md)は、別途準備された常駐オーナー遷移の後にのみ利用可能になります。通常のバンドルアップグレードによって、プロセスの所有権やシステムアカウントが暗黙的に変更されることはありません。

### ローリングアップグレードとデータベースの置き換え {#rolling-upgrades-and-database-replacement}

マスターとノードは独立してアップグレードしてください。新しいマスターは `committedIds` と `discardedIds` を含むバージョン付きレシートを付与し、古いノードはこの追加フィールドを無視します。新しいノードは引き続き古い確認応答も受け入れ、それらを未検証として記録します。カスタムレシーバーへのプッシュのみを行うワーカーは、コントローラーをアップグレードする前に認証済みプルをサポートする必要があります。ロールアウトを進める前に、最新のメッシュステータスと新しいレシートを確認してください。

SQLite のマイグレーション中も、既存の保留中 ID は変更されずに維持されます。新しく追加されるエントリには、ワイヤー上で永続的なランダムバッファエポックとシーケンスが使用されます。したがって、新しいローカルデータベースがマスター台帳内の以前のデータベースの ID と衝突することはありません。別のエポックからのレシートは拒否されます。データベーススナップショットの復元は新しいデータベースの作成と同等ではありません。状態全体をまとめて復元し、マスターとリプレイを調整してください。テーブルを手動でコピーしたりシーケンスをリセットしたりしないでください。

SQLite の証跡には、Titan と Kysera を基盤とする公開 Omnitron マイグレーションランナーが使用されます。スキーマ変更とマイグレーション履歴は一緒にコミットされます。このマイグレーションは追加的であり、破壊的な自動ロールバックはありません。古いマスターでも新しいノードバッチを確認応答できますが、そのレシートは未検証のままとなります。ノードがエポック修飾 ID の発行を開始した後は、そのバイナリのダウングレードに明示的な互換性計画が必要です。古いプロデューサーは数値 ID に戻り、異なる台帳キーの下で保留中エントリを再送信する可能性があるためです。バックエンド互換性チェックは、マスターとローカルノードの両方のマイグレーションレジストリをカバーします。マスターマイグレーション `014_replication_receipts` は、以前の破棄を確実に推測できないため、過去の履歴結果を未検証としてマークします。重複排除台帳には保持ウィンドウがあり、無制限の厳密 1 回（exactly-once）アーカイブではありません。

## Linux システムアップデートの配信 {#linux-system-delivery}

登録済みの Linux ホストは、現在のサービスを実行し続けながら、適格なオペレーターおよびホストプランを受信できます。配信と有効化は別個の承認として扱ってください。管理者アカウントを使用し、各ホストの元の受信トレイ ID、マニフェストダイジェスト、およびレビューを保持してください。

| ステージ | コマンド | 保持すべき証跡 |
| --- | --- | --- |
| ホストの特定 | `omnitron fleet rollout delivery-recipient <node>` | ピン留めされた管理登録情報。これはノードに連絡せずにコントローラーのレコードを読み取ります。 |
| レシーバーアーカイブの受け入れ | `omnitron fleet rollout import-receiver-catalog <directory>` | 元のアーカイブのローカルカタログレビューおよび独立した適格性確認の証明。 |
| レシーバーのバインド | `omnitron fleet rollout import-receiver <binding>` | 選択された受信者のローカル受信トレイ ID およびマニフェスト。 |
| レシーバーのインストール | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` はダイジェストを返します。`install` と `inspect` には、そのダイジェストと元のマニフェストが必要です。転送前および展開後のボリューム予算は、`/root` および `/root/.omnitron-maintenance/runtime/releases` 上に `runtimeReserveBytes`（容量の 1/64、1〜8 GiB）に加えてアーカイブ、検証ツール、ソース、コピー、および丸め分を予約します（完全なボリューム読み取り値が存在する場合、不足による拒否にはロールごとの正確なバイト不足分が付加されます）。確定したコピー前の予約拒否は `runtime-copy-refused`（`copy-refused.json`、監査 `refused-before-copy`）を記録し、結果が不明な空きスロットは `passive-receiver-vacancy`（`replayAuthorized: false`）を記録します。元のインストールを再実行せずに未解決のパッシブレシーバーを完了させるには、独立したインストール済みインスペクターを使用して `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...` を実行してください。パッシブレシーバーのアップロードを廃止すると永続的な `upload-retired.json` レシートが記録されるため、後続のカタログステージングでは通常のカタログ転送にフォールバックする前に、廃止されたスロットに対してのみ `verify-tree` を実行します。インストールを行ってもランタイム選択は変更されません。 |
| オペレーターまたはプランのインポート | `omnitron fleet rollout delivery-import <binding>` | 各配信に対応する個別のローカル受信トレイおよびマニフェスト。 |
| 入力の配信 | `omnitron fleet rollout delivery <operation> <inboxId>` | `review` から取得した受信者ダイジェストを保持してください。これを `operator` や `plan`、および後の `inbox-status` や `inspect` に使用します。カーネルカタログステージング（`stageCatalogRuntime`）は、同一バイトを再アップロードすることなく、検証済みパッシブレシーバーに保持されている `runtime.tgz` を標準入力経由で再利用します。 |
| 切り替えのレビュー | `omnitron fleet rollout system-transition prepare <inboxId>` | **plan** 受信トレイ、そのマニフェスト、受信者レビュー、およびネイティブ選択リビジョンを使用します。承認する前に、返されたスタック、アプリケーション数、およびコンテナ数を確認してください。 |
| 直接切り替えの監視、シール、または再検証 | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` / `system-revalidate <review\|apply\|observe> <inboxId>` | `system-preview` は保持されたランタイムプレビューと保存されたロールバックブート（`coldStackAdmissionProtocol: 1`、`runtimeRestartProtocol: 1`）を検証します。`observe-prepare` は、prepare を繰り返さずに失敗時に有界の `refusal-<hostReview>-<uuid>.json` 診断を 1 つ表面化します。`observe-external --review <sha256>` は、ホストの受け入れ済み `runtime update status --journal` レシートダイジェストを使用して、未試行のスキーマ 5 プラン上で独立して完了した直接インストールを照合します。`system-seal`（または `xec update seal-deploy`）は、置換を開始することなく独立した検証済みオペレーター経由で未確認の直接準備をシールします。`system-revalidate`（または `xec update revalidate-deploy`）は、永続的な試行・確認応答・検証エントリ（`node.system-transition.revalidate.<op>`）を持つ独立した更新オペレーター経由で、シールされた保持スタック起動選択を 1 回更新します。 |
| Linux ユーザーマネージャーペア | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | 読み取り専用登録（`user-enrollment`、`schema: 1`、`activationAuthorized: false`）、適格なユーザーマネージャーオペレーターアーカイブの配置（`xec host-operator --user-pair`）、`userDeploymentPolicy` スキーマ 1 プランの監視と配信、および承認済み常駐ユーザーペアコマンドの実行または監視（`kind: 'user'` を指定した `xec update deploy <policy>`）。 |

これらはコマンド名です。必要な入力については、ピン留めされた CLI の `--help` を参照してください。レビュー済みの切り替えを要求できるのはトランジションの `apply` のみです。`apply` と `recover` の両方で、`--recipient-review` の受信者ダイジェストに加えて、`--review` に元の準備ダイジェストが必要です。

#### 空の Linux ホストを常駐スレーブとしてコミッショニングする {#commission-empty-linux-slave}

Omnitron systemd サービスがまだインストールされていない新しい Linux ホスト（システムとユーザーの両方の systemd マネージャーが `omnitron-owner.service` および `omnitron-daemon.service` の不在を報告している場合）では、停止状態のユニットペアを 3 つの分離された手順でコミッショニングします：

1. 専用の非 root サービスアカウント（`OMNITRON_HOME` がその `~/.omnitron` と等しい状態）で、常駐スレーブポリシー（`executionHost.enabled: true` を含み、`runtime/initial-slave.json` によって追跡される `config.json`）のみを検査して書き込みます。`omnitron --json service initialize-system-slave --check` を実行し、続いて `omnitron --json service initialize-system-slave <review>` を実行します。
2. 同じ専用アカウントで、`omnitron service install --scope system --prepare` を使用してシステムユニットを準備し、次に最初のプライベート監視レコード（`supervision.json` および `execution/`、`runtime/initial-supervision.json` によって追跡）を公開します。`omnitron --json service publish-initial-system-plan --check` を実行し、続いて `omnitron --json service publish-initial-system-plan <review>` を実行します。
3. ホスト管理者（`root`、`HOME=/root` を設定し `OMNITRON_HOME`、`NODE_OPTIONS`、`NODE_PATH` を指定しないクリーンな環境で独立した検証済みランタイムを使用）として、停止状態の `/etc/systemd/system` ユニットペアをレビュー、インストール、または監視します（`/var/lib/omnitron-system-pair` 配下にマーカーを書き込み、`partial` の場合は終了コード `1` で終了します）。`omnitron --json service system-pair-initial <review|install|observe> --publication <base64url> [--review <digest>]`。

Linux systemd（リテラルの `systemd-run` 引数を使用する systemd 249 を含む）上ですべての 3 つのロールを無人かつ直接的なコールド A→C 置換で行う場合、候補 C が `directPairRestartProtocol: 1` をアドバタイズしているときは（2 つの連続したネイティブビルドレシート `[A, C]` により Node `22.23.4` または `24.10.0` 上で適格性が確認され、少なくとも 30 秒間にわたる 3 回の異常チェック後に自動ロールバックのリハーサルが行われます）、`xec update deploy <policy>` または `xec update host-auto <policy>` を使用します。`xec update deploy` は、次回のポリシー登録のために `acceptedUnits`（owner/guardian ユニットの SHA-256 フィンガープリント）を `operation.json` に永続化し、ステージング前、受け入れ時、およびロールバック時に承認済みのアプリケーションツリー再配置を検証するポリシー内の `releaseTrees` をサポートし、永続的な受け入れ後に検証済みの重複した受信トレイ `runtime.tgz` ファイルのみをクリーンアップします（一方、`receiverRetentionProtocol: 1` を備えた通常の後続レシーバーインストールでは、十分な RPC バジェットが残っている場合にのみリース下で前回のアップロードの重複する `source/` および `runtime.tgz` を廃止し、`inspect` 時には決して実行しません。また、確定した Linux システムスコープまたはユーザースコープのコールドアップデート後、コントローラーは連続した受け入れ済みロールアウトエッジを自動的に導出し、個別の保持リース（`service system-transition retire --retention <hex>` または `service user-pair-retention --request <hex>`）をディスパッチして、4 つすべてのローカル SQLite ストア、アクティブなプロセス、および current/rollback/bootstrap アーティファクトを検証した上で、置き換えられたランタイムを切り離して削除し、`node.runtime.retention` を監査します）。大きなアーティファクトを転送する前に、`pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]` を使用して割り当てられたホストのディスク使用量を検査してください（これは、有界のアイドル優先度 GNU `du`、または `--tree capacity` 指定時の `/` および `/home` に対する `df` 容量・inode を実行する前に SSH ピンをチェックする読み取り専用の Pipeline を生成します）。Linux ユーザーマネージャーホスト（`kind: 'user'`）の場合は、`omnitron --json fleet rollout user-enrollment <file>` を使用して登録済みホストを読み取り専用で検査し、`xec host-operator <commit> ... --user-pair [--native-archive <file>]` で検証済みオペレーターアーカイブを `$OMNITRON_HOME/user-pair-operators/<review>` 配下に登録し、`xec update deploy <policy>` を実行して、シングルレビューによるバックエンドステージング、リリース／受信者ピン留めされたゲートウェイの保持・検証・解放（`omnitron stack maintenance --user-hold <hex>`）、常駐ユーザーペアのハンドオフ（`verifyManagedBoot`）、および受け入れ後の、以前に廃止された停止済みインストーラーの未公開 `.install-<token>` コピー最大 1 つの廃止を実行します。レビュー済みの `NATIVE.json` に対するリーダーロックからアーカイブのダウンロードを分離したり、プライベートな検証済み GitHub Actions ZIP を再利用したりするには `xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]` を使用し、未確認の直接準備を再実行せずにシールするには `xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]` を使用し、独立した更新オペレーター経由でシールされた保持スタック起動選択を 1 回更新するには `xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run | --review <digest> [--observe]]` を使用し、受け入れられた直接インストールまたは検証済みの過去の再配置後にローカルジャーナル内の古い `pending: 'prepare'` エントリを廃止するには（不確実な apply に対しては決して行わないでください）`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]` を使用し、サービスアカウントの選択された CLI のために `runuser` 経由で root 権限を落とす `0700` ランチャーを生成するには `xec host-client` を使用してください。

**応答が失われた場合**は、同じ受信トレイをそのまま維持してください。レシーバーのインストールの場合は `receiver inspect` を使用してください。パッシブ配信の場合は、`delivery inbox-status` と `delivery inspect` を比較してください。トランジションの場合は、復旧を検討する前に `system-transition status` / `observe`、および元のインスタンスとオペレーターのレシートを確認してください。別の適用リクエストを送信すると、すでに進行中の切り替えが中断される可能性があります。

### ホストが処理を引き継ぐ箇所 {#linux-host-operations}

受信側では、`omnitron service system-delivery` がファイルを受信する前に登録済みのエンドポイント、アカウント、および物理インスタンスを確認し、`omnitron service receiver-completion` および `omnitron service receiver-retention` がパッシブレシーバーの完了処理と以前のアップロードのクリーンアップを担当します。`omnitron service system-preview` はサービスアカウント下で保持されたランタイムプレビューと保存されたロールバック起動チェックの両方を読み取ります。そして `omnitron service system-transition`（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、`verify-forward`、`--retention <hex>` を指定する `retire`）が、レビュー済みの systemd ペアトランジションを監督します（非公開の `omnitron service system-seal` が未確認の直接準備を封印し、非公開の `omnitron service system-revalidate` が封印された保持スタックの起動選択を一度だけ更新します）。空ホストのコミッショニングでは、専用アカウントが `initialize-system-slave` と `publish-initial-system-plan` を実行し、root 管理者が `system-pair-initial` を実行します。Linux user-manager ホストでは、`omnitron service user-enrollment`（読み取り専用）、`omnitron service user-operator`、`user-pair-prepare`、`user-pair-import`、`user-pair`（`execute`、`observe`）、非公開ワーカー `omnitron service user-pair-maintenance` および非公開ワーカー `omnitron service user-pair-retention` が、読み取り専用登録、リースされたオペレーター配置、プランバインディング、ゲートウェイホールド、単一実行、および置き換えられたランタイムの退役を処理します。ホスト側のリコンシリエーションにより、中断された操作を検査できます。外部での置き換え後のフォワードブートには、別途 `review-forward` ダイジェストが必要です。`omnitron service system-transition-worker` はトランジション機構によって起動される非公開ワーカーです。手動で呼び出さないでください。

適格性確認の入力、アドミッション条件、レプリカ容量ポリシー、および復旧手順については、[0.4.49 ホストアップグレードガイド](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-UPGRADES.md)、[レシーバー完了ガイド](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/docs/receiver-completion.md)、[デプロイメントガイド](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/DEPLOYMENT.md)、および[クラスター容量ガイド](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/CLUSTER-CAPACITY.md)を参照してください。

### クラスター容量とローリングアドミッション {#cluster-capacity-and-rolling-admission}

`omnitron.config.ts` のスタックにオプションの `capacity`（`StackCapacity`）を宣言すると、必要なレプリカ数（ピーク接続数、ピークの秒間リクエスト数、およびヘッドルームに基づく `serving + reserveNodes`）とオプションの最小ホストコストが計算されます。ローリングクラスターデプロイは、他の準備完了ホスト（観測が `<= 30s` 以内のもの）が `required - 1` 未満しか残っていない場合に自動的に一時停止し、移行オーナーを優先したうえで確定済みの空きスロットまたは停止スロットを次に優先し、ノードごとの選択前にスタック全体の Redis データベース割り当てを固定します。追加内容の検査およびステージングには `omnitron topology capacity <project> <stack> [--draft]` を使用してください。

## マルチリージョンパターン {#multi-region-patterns}

独立したリージョンごとに個別のクラスター ID とオーソリティデータベースを使用してください。単一のクロスリージョンコントロールプレーンでは、すべての参加ノードがリースバジェット内に同じ書き込み可能なプライマリへ到達できる必要があります。独立して管理されるノードは、クラスターに登録することなくフリートインベントリとレプリケーションを使用できます。

## 接続断とデータベースフェイルオーバー {#connectivity-loss-and-database-failover}

分断されたコントローラーは、更新に失敗するかローカルのデッドラインを過ぎると、利用可能な権限を失います。オーソリティのあるプライマリを読み取れないワーカーは、新しい停止エフェクトを拒否します。読み取り可能なスタンバイは停止を認可できません。データベースの復旧後は、復元されたリース履歴を受信側が受け入れたエポックと比較してください。古いエポックや、同じエポックにおける競合するインカーネーションがある場合は、リコンシリエーションが必要です。部分的な操作を再試行する前に、既存のアプリケーションオーナーを維持し、ノードのレシートを確認してください。

## 運用 {#operations}

| 目的 | コマンド |
| ---- | ------- |
| クラスター状態を確認する | `omnitron cluster status` |
| 現在のリーダーシップを解放する（管理者） | `omnitron cluster step-down` |
| ノードを登録する | `omnitron node add --name N --host H ...` |
| すべてのノードを確認する | `omnitron node check` |
| フリートメンバーとホールドを一覧表示する | `omnitron fleet list` |
| 配置ホールドを設定する（ドレイン） | `omnitron fleet drain <member-id> [--apply]` |
| ドレイン済みメンバーを再開する | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| オフラインのドレイン済みメンバーを解放する（管理者） | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| ノードごとの接続性確認 | `omnitron node check <id>` |
| アラート配信ドリル | `omnitron node alert-drill <node> [--reconnect]` |
| ワーカーメトリクスをリコンサイルする | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| フリートステータス | `omnitron fleet status` |
| フリートヘルス | `omnitron fleet health` |
| フリートメトリクス | `omnitron fleet metrics` |

## アンチパターン {#anti-patterns}

- **観測されたリーダーを後続のエフェクトの認可として扱うこと。** データベースのトランザクションまたはリモートの受信側で現在のエポックを要求してください。
- **単一のコーディネーション名前空間内のコントローラーに対して独立したデータベースを使用すること。** すべてのコンテンダーは、復旧時にエポックを保持する単一の書き込み可能なオーソリティを使用する必要があります。
- **レガシーのピア投票と PostgreSQL リースを混在させること。** 協調作業を受け入れる前に、レビュー済みのプランを通じて有効なすべての参加ノードを移行してください。
- **期限切れのリース行を削除すること。** これによりフェンシングエポックがリセットされます。履歴を削除せずに所有権を解放してください。
- **無制限のプール／ロック待機。** 有限のプール取得デッドラインを設定してください。リース操作ではすでに SQL 文とロック待機に上限が設定されています。
- **`OmnitronSync` を低遅延 RPC として扱うこと。** これは公称 15 秒のマスタープル間隔を持つバッチレプリケーションです。リアルタイムのデーモン間コーディネーションには、該当サービスへの直接 RPC を使用してください。
- **スレーブの `data/daemon-state.db` を編集して伝播を期待すること。** スレーブはマスター設定の下流にあります。編集内容は次回の同期時に上書きされます。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md#cluster-subsystem) — クラスターが全体のどこに位置するか
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [サービスリファレンス](./services-reference.md) — `OmnitronFleet`、`OmnitronSync`、`OmnitronNodes`、`OmnitronCluster`
- [デーモン](./daemon.md#daemon-configuration) — クラスター設定フィールド
