---
sidebar_position: 2
id: "ja/omnitron/architecture"
slug: "/ja/docs/omnitron/architecture"
title: "アーキテクチャ"
description: "Omnitron ノード、オーナーとガーディアン、プライベートフリート管理、データフロー、およびアップデート境界の図解ガイドです。"
locale: "ja"
canonicalId: "omnitron/architecture"
canonicalSha256: "ec1dffaf3c549fa7"
---

# ノードの内部とフリート全体 {#inside-a-node-across-your-fleet}

**ノード**（node）とは、Omnitron インスタンスを実行しているマシンです。**スタック**（stack）とは、プロジェクト向けに選択されたアプリケーションとインフラストラクチャのセットです。ワークステーションから自身のスタックやリモートノードを管理できますし、専用の管理サーバーを使えばノート PC を開いたままにすることなく同じ管理を行えます。

コントロールプレーンはお客様自身の環境に属します。ユーザーとそれらのマシンの間に Omnitron 運営のクラウドを介する必要はありません。運用データの保存先については[プライバシーと所有権](../foundations/privacy.md)を、Titan、Netron、Prism、Lumen がスーパーバイザの周囲でどのように連携するかについては[フルスタックマップ](../foundations/architecture.md)を参照してください。

## 1 つのノード、3 つの異なる役割 {#component-map}

**常駐モード**（resident mode）では、バックエンドが管理リクエストを受け付け、オーナーがアプリケーションを監視し、ガーディアンがバックエンドを監視します。これらの役割を分離することで、互換性のあるバックエンドのアップデート時に、実行中のアプリケーションプロセスを維持したまま更新できます。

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

状態を表す円柱は複数のストアをまとめたものであり、単一の共有トランザクションではありません。各コンポーネントが独自の永続レコードを所有しています。Docker、PostgreSQL、およびアプリケーションデータにはそれぞれ独自のライフサイクルがあります。

| コンポーネント | 役割の概要 | 誤解されやすい点 |
| --- | --- | --- |
| **バックエンド（Backend）** | コマンドを受信し、権限を確認し、プロジェクト・リリース・診断を管理します | すべてのアプリケーションの親プロセスにならなければならない存在、という意味ではありません |
| **オーナー（Owner）** | アプリケーションプロセス、ワーカー、プール、および開発時の監視（watch）を保持します | 管理者アカウントやプロジェクトの所有者、という意味ではありません |
| **ガーディアン（Guardian）** | 選択されたバックエンド世代を監視し、その置き換えを調整します | 2 台目のマシンや高可用性クラスタ、という意味ではありません |
| **OS サービスマネージャー** | ホスト上でオーナーとガーディアンを独立して監視します | ホストやディスクの喪失に対する保護、という意味ではありません |
| **Console** | バックエンドの観測結果を表示し、認可されたリクエストを送信します | アプリケーション状態の独立した情報源、という意味ではありません |

デフォルトの**結合モード**（coupled mode）では、バックエンドプロセス内で実行を保持します。常駐モードのような、アプリケーションを維持したままのバックエンド置き換え機能はありません。常駐モードを最初に有効化する際には、アプリケーションの再起動が必要です。マネージドな常駐監視は現在 macOS と Linux を対象としています。アップデート手順を選択する前に[ハンドオフ契約](./backend-handoff.md)をお読みください。

## 障害境界の探索 {#failure-boundaries}

<RuntimeArchitecture hydrate="visible" locale="ja" />

これらは説明用のシナリオであり、お使いのマシンへのライブ接続ではありません。制御接続が失われた状態は、停止ではなく**不明（unknown）**を意味します。オーナーの置き換えはバックエンドのみの置き換えとは別の操作であり、アプリケーションのメンテナンスウィンドウが必要です。

## Console の実行カードの読み方 {#console-execution-card}

`Owner PID 12871 · epoch 134 · active` のようなカードの場合：

| 項目 | 意味 | 活用方法 |
| --- | --- | --- |
| **Owner PID** | そのマシン上のオーナープロセス ID | そのプロセスの診断に使用します。PID 自体は永続的な識別子ではありません |
| **Epoch** | ローカルのオーナー／コントローラー権限付与の世代 | 古い権限と現在受け入れられている権限を区別します。パッケージバージョンやアプリケーションの再起動回数ではありません |
| **Active** | 実行制御の権限付与のフェーズ | すべてのアプリケーションが正常であることの証明にはなりません |
| **Independent OS supervision** | オーナーとガーディアンがホスト上で別々のサービス監視下にあること | バックエンドを再起動しても、アプリケーションのプロセスツリーを終了させる必要はありません |
| **Guardian PID** | バックエンド世代を監視しているローカルプロセス | バックエンドの監視状態をアプリケーションの監視状態とは別に診断します |
| **Last owner observation** | バックエンドが最後にオーナーの観測結果を取得した時刻 | 鮮度の判断に使用します。古い観測結果はプロセスが停止した証拠にはなりません |

アプリケーション名とスタック名は各プロジェクトによって決定されます。この図における追加のロールではありません。アプリケーションのヘルス状態、リリースの確認、およびコントローラーの接続性は、それぞれ独立した観測項目です。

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

これらは配置の選択肢であり、競合する 2 つのコントローラーを作成するよう指示するものではありません。コントローラーのトポロジと権限ポリシーを選択してください。DMZ 内のコントローラーには、登録済みノードへの明示的なファイアウォール経路が必要です。ホストを DMZ に配置するだけでは、それ自体がセキュリティ境界になるわけではありません。

**フリート（Fleet）**はインベントリとリモート操作を提供します。**クラスタ調整（Cluster coordination）**は、オプションで PostgreSQL ベースの権限リースを提供します。いずれもデータベースの自動移動、別ホストへの実行中プロセスのマイグレーション、あるいはネットワーク分断下でのあらゆる操作の安全性を保証するものではありません。各操作には受信側での権限チェックと観測された結果が必要です。実装されている契約については[クラスタガイド](./cluster.md)で説明しています。

ブラウザを閉じたりワークステーションの接続が切れたりしても、それだけでリモートノード上の常駐アプリケーションが停止することはありません。ライブ管理や観測を行うには接続が復旧する必要がありますが、アプリケーション自体はそれぞれのデータおよびネットワーク依存関係に従って動作し続けます。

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

オーケストレーターは選択されたアプリケーションの依存関係グラフを解決し、プロセスを起動します。開発モードではソースをビルドして変更を監視でき、選択されたリリースでは保持されている成果物を実行します。フォークの成功、ヘルスプローブの通過、リリースの確認は、それぞれ異なる事柄です。送信したコマンドをそのまま成功と見なすのではなく、結果として得られた観測データを確認してください。

## ノードへの接続 {#the-three-planes}

RPC 契約は Netron が提供します。クライアントがそれらに到達する方法はトランスポートと呼び出し元の ID によって決まり、アプリケーション RPC サービスと管理 API は別個の権限境界を持ちます。

### ローカル管理ソケット {#1-management-plane--unixomnitrondaemonsock}

ローカル管理パスは通常 `~/.omnitron/daemon.sock` です。ファイルシステムのパーミッションにより、インスタンスアカウントのみにアクセスが制限されています。ローカルソケットへのアクセスには特権が伴うため、ローカルで動作しているというだけの理由で信頼できないプロセスと共有しないでください。

### リモート RPC {#2-public-tcp-plane--tcp00009700}

設定された TCP リスナーは認証済みのリモートクライアントに応答します。デフォルトのホスト設定は `127.0.0.1` です。実際に使えるリモート構成にするには、意図的なリスナー設定とネットワークポリシーが必要です。RPC 認証はトランスポート暗号化ではないため、デプロイメントに適した安全なネットワークまたはトランスポートを設定してください。

### ブラウザ RPC {#3-http--ws-plane--http00009800}

標準のホステッド Console セットアップでは、nginx が Web バンドルを配信し、Netron の HTTP および WebSocket リクエストをバックエンドにプロキシします。`httpPort: 9800` の場合、公開 Console は `9800`、バックエンドブリッジポートは `9801` と `9802` になります。使用するホストとポートについては[設定ガイド](./configuration.md)を参照してください。これらのポート番号は、パブリックインターネットへの公開を前提とするものではありません。

### 認証とロール {#auth-model--three-roles}

デーモンの `viewer`、`operator`、`admin` ロールが管理メソッドを制御します。認証エンドポイントには独自のポリシーがあります。リクエスト元が CLI、Console、エージェントアダプターのいずれであっても、バックエンドでは同じチェックが適用されます。詳細は[認証と RBAC](./auth-rbac.md)を参照してください。

## 起動、置き換え、復旧 {#daemon-lifecycle}

常駐起動では、オーナー、ガーディアン、および選択されたバックエンドを確立し、永続化されたプロジェクトの意図（intent）を調停して、アプリケーションを監視します。互換性のあるバックエンドのハンドオフでは、オーナーを稼働させたまま、候補の検証、チェックポイントの記録、制御の移譲、および復旧の確認を行います。

**オーナーのアップデート**では、アプリケーション実行ホストを停止して再作成します。計画には、再起動するスタック、停止のままにするスタック、維持するインフラストラクチャ、および復旧に必要な以前の成果物を明記する必要があります。バックエンドのロールバックによってアプリケーションデータベースのマイグレーションを取り消すことはできません。ホスト全体の障害では、Console を再接続するだけでなく、ホストとその永続データの復元が必要です。

### プロセス ID と識別 {#pid-manager}

PID ファイルとプライベートランタイムレコードによってローカルプロセスを識別します。また、各操作はオーナー ID、権限世代、およびランタイムの証跡に紐付けられます。再利用された PID を、以前のプロセスが生存していた証拠として扱ってはなりません。

### 永続状態 {#state-store--statejson}

制御状態は SQLite をバックエンドとしています。バックエンドの `data/daemon-state.db` はレジストリと意図（intent）を保存し、常駐実行は独自の `execution/state.db` を持ちます。ランタイムセレクターには別の `runtime/state.db` があります。ログ配信には独立したジャーナルを使用します。古い `state.json` 設定はレガシー状態のインポートパスであり、現在の正規のストレージモデルではありません。

永続化された意図は何が実行されるべきかを示し、プロセス観測は実際に何が確認されたかを示します。保存された観測結果だけでは、プロセスが現在生存していることを証明できません。不明な結果を解決するために制御状態を消去しないでください。

### スケジュールされた作業 {#daemon-scheduler}

スケジュールされた診断、バックアップ、および調停処理には、それぞれ独自の実行コストとリソースコストがかかります。アップデートの受け入れチェックでは、コントローラーを退役させる前に未完了の操作を確認します。長時間実行される処理には、上限のある実行制御と結果の記録が必要です。定期タイマーだけでは永続的なスケジューリングにはなりません。

## インフラストラクチャは独立したライフサイクルを維持する {#infrastructure-subsystem}

バックエンドは宣言されたリソースを解決し、対応するインフラストラクチャプロバイダーを呼び出します。Docker はコンテナとボリュームを管理し、データベースは独自の永続レコードを管理します。アプリケーションの実行はアプリケーションオーナーが管理します。

レビュー済みのアプリケーション再起動では、既存のコンテナとデータを保持できます。インフラストラクチャ宣言の変更には、別途コンテナの更新が必要になる場合があります。すべての再起動が同じ効果を持つと思い込むのではなく、計画内でネイティブリソースの識別子、ボリュームの保持、およびバックアップからの復旧方法を確認してください。[インフラストラクチャ](./infrastructure.md)と[リリース準備チェック](./release-readiness.md)を参照してください。

## オペレーターサービスと Console {#built-in-rpc-services}

プロジェクト、リリース、バックアップ、ファイル、ターミナル、および監視の各サービスは、スコープ付きのバックエンド操作を公開します。各メソッドの契約は[サービスリファレンス](./services-reference.md)に一覧表示されており、利用可能かどうかはデーモンのロールと設定によって決まります。

### Console のホスティング {#webapp-host}

Console は Prism/React クライアントです。フロントエンドはアプリケーションのリリースとは独立して置き換えることができますが、フロントエンド／バックエンド間の契約は互換性を保つ必要があります。テーブルやヘルスカードには、その観測データが最新であるかどうかも含め、バックエンドの観測結果が表示されます。

## 運用データの流れを追う {#data-flow--log-shipping}

```mermaid
flowchart LR
  App["Application output"] --> Journal[("Local delivery journal")]
  Journal --> Files["Rotated log files"]
  Journal --> Backend["Backend collector"]
  Backend --> Store[("Configured log storage")]
  Store -.->|Optional fleet replication| Controller[("Your controller database")]
```

配信コンシューマーはそれぞれ自身の進行状況を確認応答します。必要なコンシューマーが配信を確認するまで、レコードは保持される必要があります。そのため、コレクターが切断されるとバックログが溜まり、ディスク容量を消費することがあります。これはお客様のストレージポリシーの管理下にある運用データであり、ベンダーに必須で送信される分析フィードではありません。

### メトリクス {#data-flow--metrics-aggregation}

プロセスの観測結果はローカル履歴とレプリケーション用アウトボックスに入ります。コントローラーは保留中のレコードをプルし、結果の履歴を永続化します。チャートでは、サンプルの欠損と正常な値としてのゼロを区別する必要があります。収集、保持、およびストレージ診断については[オブザーバビリティガイド](./observability.md)で説明しています。

### クラスタ権限 {#data-flow--leader-election-cluster-mode}

有効化されている場合、PostgreSQL がコントローラーリースの取得と更新を直列化します。そのエポックはクラスタ権限に属し、Console に表示されるローカルのオーナーエポックとは別物です。対応している受信側は、保護された副作用を実行する前に権限を検証します。これは独立したコンセンサスクォーラムでも、自動フェイルオーバーの一般的な保証でもありません。[権限とエフェクトフェンシング](./cluster.md#authority-and-effect-fencing)を参照してください。

### 制御ストレージとアプリケーションストレージ {#database-and-diagnostics-boundaries}

コントロールプレーンのデータベースは操作履歴や観測データを保存します。アプリケーションデータベースはそのアプリケーションのレコードを保存します。データベースを診断する際はプロジェクトとスタックを選択してください。コントローラーのデータベースが正常（green）であっても、プロジェクトのデータベースに到達可能で、健全で、バックアップされていることの証明にはなりません。

## 全体像をまとめる {#putting-it-together}

まずは[設定](./configuration.md)と[プロジェクト／スタックモデル](./projects.md)から始め、次に[リリースワークフロー](./releases.md)を選択してください。コントローラーの更新には[バックエンドの置き換え](./backend-handoff.md)を使用し、実行ホストを変更する必要がある場合は、そこに記載されている別のオーナー移行手順を使用してください。[レジリエントなコントロールプレーン設計](./resilient-control-plane.md)では提案事項と機能ギャップを明示しており、すべての環境ですでに提供されている保証の一覧ではありません。
