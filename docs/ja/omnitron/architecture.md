---
sidebar_position: 2
id: "ja/omnitron/architecture"
slug: "/ja/docs/omnitron/architecture"
title: "アーキテクチャ"
description: "Omnitron ノード、owner および guardian、プライベートフリート管理、データフロー、更新境界に関する図解ガイドです。"
locale: "ja"
canonicalId: "omnitron/architecture"
canonicalSha256: "66d8a820409a23ab"
---

# ノードの内部構造とフリート全体の管理 {#inside-a-node-across-your-fleet}

**ノード（node）** とは、Omnitron インスタンスを実行しているマシンを指します。**スタック（stack）** とは、あるプロジェクト向けに選択されたアプリケーションとインフラストラクチャのセットを指します。手元のワークステーションから自身のスタックとリモートノードを管理でき、専用の管理サーバーを用いれば、ラップトップを開いたままにすることなく同様の管理を行えます。

コントロールプレーンはご自身の環境内に置かれます。ユーザーとそれらのマシンの間に、Omnitron 側が運用するクラウドを挟む必要はありません。運用データの保存先については[プライバシーと所有権](../foundations/privacy.md)を、スーパーバイザーの周囲で Titan、Netron、Prism、Lumen がどのように連携するかについては[フルスタック構成図](../foundations/architecture.md)を参照してください。

## 1 つのノード、3 つの異なる役割 {#component-map}

**常駐モード（resident mode）** では、backend が管理リクエストを受け付け、owner がアプリケーションを監視（supervise）し、guardian が backend を監視します。これらの役割を分離することで、互換性のある backend の更新時に、実行中のアプリケーションプロセスを維持できます。

```mermaid
flowchart TB
  Human["CLI / Console / agent"]
  subgraph Node["One machine under your control"]
    OS["OS service manager"]
    Guardian["Guardian"]
    Backend["Management backend"]
    Owner["Execution owner"]
    Apps["Services and workers"]
    State[("Control state and journals")]
    Infra[("Databases and storage")]
    OS -->|Independent service| Guardian
    OS -->|Independent service| Owner
    Guardian -->|Start and recover| Backend
    Backend -->|Fenced Netron RPC| Owner
    Owner -->|Start, observe and stop| Apps
    Backend --> State
    Owner --> State
    Backend -.->|Provision| Infra
    Apps -->|Application data| Infra
  end
  Human -->|Management API| Backend
```

状態のシリンダーは複数のストアをまとめたものであり、単一の共有トランザクションではありません。各コンポーネントがそれぞれ独自の永続レコードを所有します。Docker、PostgreSQL、およびアプリケーションデータには、それぞれ独立したライフサイクルがあります。

| コンポーネント | わかりやすい役割 | 誤解しやすい点（意味しないこと） |
| --- | --- | --- |
| **Backend** | コマンドを受信し、権限を確認し、プロジェクト、リリース、診断を管理する | すべてのアプリケーションの親プロセスでなければならないプロセス |
| **Owner** | アプリケーションプロセス、ワーカー、プール、開発時のウォッチを保持する | 管理者アカウントやプロジェクトの所有者 |
| **Guardian** | 選択された backend 世代の監視を維持し、その置き換えを調整する | 2 台目のマシンや高可用性クラスター |
| **OS サービスマネージャー** | ホスト上で owner と guardian を個別に監視する | ホストやそのディスクの喪失に対する保護 |
| **Console** | backend の観測結果を表示し、認可されたリクエストを送信する | アプリケーション状態の独立した情報源 |

デフォルトの **結合モード（coupled mode）** では、実行処理が backend プロセス内に保持されます。このモードには、常駐モードのようなアプリケーションを維持したままの backend 置き換え機能はありません。常駐モードを最初に有効化する際は、アプリケーションの再起動が必要です。マネージドな常駐監視は現在 macOS と Linux を対象としています。更新パスを選択する前に[ハンドオフ契約](./backend-handoff.md)をお読みください。

## 障害境界の確認 {#failure-boundaries}

<RuntimeArchitecture hydrate="visible" locale="ja" />

これらは説明用のシナリオであり、お使いのマシンへのライブ接続ではありません。制御接続が失われた場合、それは停止ではなく **不明（unknown）** を意味します。owner の置き換えは backend のみの置き換えとは別の操作であり、アプリケーションのメンテナンスウィンドウが必要です。

## Console の実行カードの読み方 {#console-execution-card}

`Owner PID 12871 · epoch 134 · active` のようなカードが表示されている場合：

| フィールド | 意味 | 活用方法 |
| --- | --- | --- |
| **Owner PID** | そのマシン上の owner プロセス ID | そのプロセスを診断します。PID 単体では永続的な識別子になりません |
| **Epoch** | ローカルの owner/controller 権限付与の世代 | 古い権限と現在承認されている付与を区別します。パッケージバージョンやアプリケーション再起動回数ではありません |
| **Active** | その実行制御権限付与のフェーズ | すべてのアプリケーションが正常であることを証明するものではありません |
| **Independent OS supervision** | owner と guardian がホスト上で個別のサービス監視を受けていること | backend の再起動時にアプリケーションプロセスツリーを終了させる必要がないことを意味します |
| **Guardian PID** | backend 世代を監視しているローカルプロセス | アプリケーションの監視とは切り離して backend の監視を診断します |
| **Last owner observation** | backend が最後に owner の観測結果を取得した時刻 | 鮮度を判断します。観測結果が古いことは、プロセスが停止した証拠にはなりません |

アプリケーション名とスタック名はそれぞれのプロジェクトによって選択されます。これらはこの図における追加のロールではありません。アプリケーションの正常性、リリースの確定、およびコントローラーの接続性は、それぞれ別の観測項目です。

## ワークステーションからプライベートフリートへ {#cluster-subsystem}

```mermaid
flowchart TB
  Engineer["Engineer: browser, CLI or mobile browser"]
  subgraph Control["Choose where management runs"]
    Workstation["Workstation controller"]
    Server["Always-on controller in management network"]
  end
  subgraph Fleet["Your enrolled nodes"]
    A["Node A: backend, owner, applications"]
    B["Node B: backend, owner, applications"]
    C["Node C: backend, owner, applications"]
  end
  Engineer -->|Option A| Workstation
  Engineer -->|Option B| Server
  Workstation -->|Configured authenticated connections| A
  Server -->|Configured authenticated connections| B
  Server -->|Configured authenticated connections| C
  A -.->|Configured operational data path| Storage
  B -.->|Configured operational data path| Storage
  C -.->|Configured operational data path| Storage
  Storage[("Your controller database and release storage")]
```

これらは配置の選択肢であり、競合する 2 つのコントローラーを作成するよう指示するものではありません。コントローラーのトポロジと権限ポリシーを選択してください。DMZ 内のコントローラーには、登録済みノードへの明示的なファイアウォール経路が必要です。ホストを DMZ に配置しただけでは、セキュリティ境界は形成されません。

**フリート（Fleet）** はインベントリとリモート操作を提供します。**クラスター協調（Cluster coordination）** はオプションで PostgreSQL バックエンドの権限リースを提供します。どちらもデータベースを自動的に移動したり、実行中のプロセスを別ホストへマイグレーションしたり、ネットワーク分断下ですべての操作を安全にしたりするものではありません。各操作には受信側での権限チェックと観測された結果が必要です。実装されている契約については[クラスターガイド](./cluster.md)で説明しています。

ブラウザを閉じたりワークステーションの接続が切れたりしても、それだけでリモートノード上の常駐アプリケーションが停止することはありません。ライブ管理や観測を行うには接続が回復する必要があります。また、アプリケーションは引き続き自身のデータおよびネットワーク依存関係の影響を受けます。

## 起動リクエストの流れ {#orchestrator-subsystem}

```mermaid
sequenceDiagram
  participant User as CLI / Console / agent
  participant Backend as Backend
  participant Owner as Resident owner
  participant App as Application
  User->>Backend: Start the selected project and stack
  Backend->>Backend: Check authority, configuration and release selection
  Backend->>Owner: Scoped launch request with current authority
  Owner->>Owner: Validate intent and launch generation
  Owner->>App: Start the selected runtime
  App-->>Owner: Process and declared readiness observations
  Owner-->>Backend: Observed execution result
  Backend-->>User: Result and release evidence
```

オーケストレーターは選択されたアプリケーショングラフを解決し、そのプロセスを起動します。開発モードではソースのビルドや変更の監視を行えます。選択されたリリースは保持されているアーティファクトを実行します。フォークの成功、ヘルスプローブの通過、およびリリースの確定は、それぞれ異なる事象です。送信したコマンドをそのまま成功とみなすのではなく、結果として得られる観測値を使用してください。

## ノードへの接続 {#the-three-planes}

Netron は RPC 契約を提供します。トランスポートと呼び出し元の ID によってクライアントがそれらへ到達する方法が決まります。アプリケーションの RPC サービスと管理 API には、別個の権限境界があります。

### ローカル管理ソケット {#1-management-plane--unixomnitrondaemonsock}

ローカル管理パスは通常 `~/.omnitron/daemon.sock` です。ファイルシステムのパーミッションによって、そのインスタンスのアカウントにアクセスが制限されます。ローカルソケットへのアクセスは特権操作です。ローカルにあるという理由だけで、信頼できないプロセスと共有しないでください。

### リモート RPC {#2-public-tcp-plane--tcp00009700}

設定された TCP リスナーは認証済みのリモートクライアントにサービスを提供します。`host` が省略された場合、`effectiveBindHost()` は `master`（デフォルトのロール）では `127.0.0.1`、 `slave` では `0.0.0.0` をデフォルト値とします。実用的なリモートデプロイには、意図的なリスナー設定とネットワークポリシーが必要です。RPC 認証はトランスポート暗号化ではないため、デプロイ環境に適した安全なネットワークまたはトランスポートを設定してください。

### ブラウザ RPC {#3-http--ws-plane--http00009800}

標準的なホスト型 Console セットアップでは、nginx が Web バンドルを配信し、Netron の HTTP および WebSocket リクエストを backend へプロキシします。`httpPort: 9800` の場合、公開 Console は `9800` 番ポート、backend ブリッジポートは `9801` および `9802` 番ポートになります。選択したホストとポートについては[設定ガイド](./configuration.md)を参照してください。これらの番号はパブリックインターネットへの公開を規定するものではありません。

### 認証とロール {#auth-model--three-roles}

デーモンの `viewer`、`operator`、`admin` ロールが管理メソッドを制御します。認証エンドポイントには独自のポリシーがあります。リクエストが CLI、Console、エージェントアダプターのいずれから発信された場合でも、同じ backend チェックが適用されます。[認証と RBAC](./auth-rbac.md) を参照してください。

## 起動、置き換え、復旧 {#daemon-lifecycle}

常駐起動では、owner、guardian、および選択された backend を確立し、永続化されたプロジェクトの意図（intent）を照合してアプリケーションを観測します。互換性のある backend ハンドオフでは、候補を確認し、チェックポイントを記録し、owner を稼働させたまま制御を移譲して復旧を検証します。

**owner の更新** では、アプリケーション実行ホストを停止して再作成します。その計画には、再起動するスタック、停止したままにするスタック、保持するインフラストラクチャ、および復旧に必要な以前のアーティファクトを明記する必要があります。backend のロールバックによってアプリケーションのデータベースマイグレーションを取り消すことはできません。ホスト全体の障害では、Console を再接続するだけでなく、ホストとその永続データを復元する必要があります。

### プロセス識別 {#pid-manager}

PID ファイルとプライベートなランタイムレコードによってローカルプロセスを識別します。操作は owner の ID、権限世代、およびランタイムの証拠にも紐付けられます。再利用された PID を、以前のプロセスが生存し続けていた証拠として扱ってはなりません。

### 永続状態 {#state-store--statejson}

制御状態は SQLite で管理されます。backend の `data/daemon-state.db` にはレジストリと意図が格納され、常駐実行には独自の `execution/state.db` があります。ランタイムセレクターには別の `runtime/state.db` があります。ログ配信には個別のジャーナルが使用されます。古い `state.json` 設定はレガシー状態のインポートパスであり、現在の正規のストレージモデルではありません。

永続化された意図は「何が実行されるべきか」を示します。プロセスの観測結果は「実際に何が観測されたか」を示します。保存された観測結果では、プロセスが現在生存していることを証明できません。不明な結果を解消するために制御状態を消去しないでください。

### スケジュール実行処理 {#daemon-scheduler}

スケジュールされた診断、バックアップ、および照合処理には、それぞれ独自の実行コストとリソースコストがかかります。更新のアドミッションチェックでは、コントローラーを退役させる前に未完了の操作を確認します。長時間実行される処理には、上限のある実行と結果の記録が必要です。定期タイマーだけでは永続的なスケジューリングにはなりません。

## インフラストラクチャは独立したライフサイクルを維持する {#infrastructure-subsystem}

backend は宣言されたリソースを解決し、対応するインフラストラクチャプロバイダーを呼び出します。Docker はコンテナとボリュームを管理し、データベースは独自の永続レコードを管理します。アプリケーションの owner はアプリケーションの実行を管理します。

レビュー済みのアプリケーション再起動では、既存のコンテナとデータを保持できます。インフラストラクチャ宣言の変更には、別途コンテナの更新が必要になる場合があります。すべての再起動が同じ効果を持つと想定するのではなく、計画内でネイティブのリソース ID、ボリュームの保持、およびバックアップからの復元を確認してください。[インフラストラクチャ](./infrastructure.md)および[リリースの準備状況](./release-readiness.md)を参照してください。

## オペレーター向けサービスと Console {#built-in-rpc-services}

プロジェクト、リリース、バックアップ、ファイル、ターミナル、監視サービスは、スコープ付きの backend 操作を公開します。メソッドの契約一覧は[サービスリファレンス](./services-reference.md)に記載されています。利用可否はデーモンのロールと設定に依存します。

### Console のホスティング {#webapp-host}

Console は Prism/React クライアントです。フロントエンドはアプリケーションのリリースとは独立して置き換えられますが、フロントエンドと backend 間の契約は互換性を維持している必要があります。Console のテーブルやヘルスカードには、観測結果の鮮度を含め、backend の観測結果が表示されます。

## 運用データの流れ {#data-flow--log-shipping}

```mermaid
flowchart LR
  App["Application output"] --> Journal[("Local delivery journal")]
  Journal --> Files["Rotated log files"]
  Journal --> Backend["Backend collector"]
  Backend --> Store[("Configured log storage")]
  Store -.->|Optional fleet replication| Controller[("Your controller database")]
```

配信コンシューマーは自身の進捗を承認（acknowledge）します。必要なコンシューマーが配信を確認するまで、レコードは保持されなければなりません。したがって、コレクターが切断されるとバックログが蓄積し、ディスク容量を消費する可能性があります。これはユーザーのストレージポリシーの下で管理される運用データであり、ベンダーの必須アナリティクスフィードではありません。

### メトリクス {#data-flow--metrics-aggregation}

プロセスの観測結果はローカル履歴とレプリケーションアウトボックスに入ります。コントローラーは保留中のレコードをプルし、結果の履歴を永続化します。チャートでは、サンプルの欠損と正常なゼロ値を区別する必要があります。収集、保持、およびストレージ診断については[オブザーバビリティガイド](./observability.md)で説明しています。

### クラスター権限 {#data-flow--leader-election-cluster-mode}

有効にすると、PostgreSQL がコントローラーリースの取得と更新を直列化します。そのエポックはクラスター権限に属し、Console に表示されるローカルの owner エポックとは異なります。対応する受信側は、保護されたエフェクトを実行する前に権限を検証します。これは独立した合意クォーラムでも、自動フェイルオーバーの一般的な保証でもありません。[権限とエフェクトフェンシング](./cluster.md#authority-and-effect-fencing)を参照してください。

### 制御ストレージとアプリケーションストレージ {#database-and-diagnostics-boundaries}

コントロールプレーンのデータベースは操作と観測結果を格納します。アプリケーションデータベースはそのアプリケーションのレコードを格納します。データベースを診断する際はプロジェクトとスタックを選択してください。コントローラーのデータベースが正常（グリーン）であっても、プロジェクトのデータベースへの到達可能性、正常性、またはバックアップの存在が証明されるわけではありません。

## 全体のまとめ {#putting-it-together}

まずは[設定](./configuration.md)と[プロジェクト/スタックモデル](./projects.md)から始め、次に[リリースワークフロー](./releases.md)を選択してください。コントローラーの更新には[バックエンドの置き換え](./backend-handoff.md)を使用し、実行ホストを変更する必要がある場合は別の owner 移行手順を使用してください。[高耐性コントロールプレーン設計](./resilient-control-plane.md)では提案事項と機能ギャップが明示されており、すべての環境ですでに提供されている保証の一覧ではありません。
