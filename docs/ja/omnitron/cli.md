---
sidebar_position: 3
id: "ja/omnitron/cli"
slug: "/ja/docs/omnitron/cli"
title: "CLI リファレンス"
description: "タスク別にコマンドを検索し、レビューで何が承認されるかを確認して、対応するオペレーターガイドを見つけます。"
locale: "ja"
canonicalId: "omnitron/cli"
canonicalSha256: "0751851854fd2d77"
---

# CLI リファレンス {#cli-reference}

`omnitron <command>` は単一のバイナリです。管理コマンドは `~/.omnitron/daemon.sock` 経由の Netron RPC
を使用します。ローカルのビルド、設定、およびマイグレーションコマンドは CLI プロセス内で実行されます。
アプリケーションのマイグレーションはデーモンが起動していなくても実行できます。

お使いのインストール環境で利用可能なオプションを確認するには、`omnitron <group> <command> --help` を使用してください。このページは [API インデックスのソースリビジョン](../reference/api-index.mdx) に準拠しています。一部のコマンドには、公開パッケージに含まれるものより新しいコントローラーが必要です。

## 稼働中のノードを確認する {#check-a-running-node}

まず読み取り専用のチェックから始めます。`edge` は一覧にある名前に置き換えてください。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 確認したい内容 | 確認箇所 |
| --- | --- |
| どのコードがリクエストを発行したか？ | リモートリクエストの場合であっても、CLI バージョンはコマンドを実行しているマシンに属します。 |
| ノード全体が更新されたか？ | 各バックエンド、オーナー、およびガーディアンの行で、パッケージと Git コミットを比較します。バックエンドの引き継ぎにより、他のロールが以前のビルドのまま残ることがあります。 |
| 観測結果は最新か？ | プロセス状態を解釈する前に、**Owner RPC**、観測の経過時間、およびオーナーエポックを確認してください。 |
| 実行中のアプリに PID がないのはなぜか？ | 1 つのグループに複数のプロセスが含まれることがあります。ターミナルを広げて、インデントされたプロセス行の名前、状態、PID を確認してください。ダッシュ（`-`）は、その行に PID が指定されなかったことを意味します。 |
| アプリはリクエストを処理できる状態か？ | ヘルスチェックとリリースの確認には `omnitron stack status <project> <stack>` を使用します。オンラインのプロセスでも、依存関係を待機している場合があります。 |

古いピアはバージョンや子プロセスを省略する場合があります。`not reported` は証拠の欠落として扱ってください。自動化の場合は、`omnitron --json remote status edge` をリクエストして、返されたロールおよびアプリケーションの世代を検査してください。

## 1 つのスタックを調査する {#inspect-one-stack}

質問を選択し、`omnitron stack list` から取得した名前を入力してください。この
ビルダーは読み取り専用コマンドのみをフォーマットします。名前はお使いのブラウザ内に留まります。
生成されたコマンドは、対象のコントローラーに対してご自身で実行してください。

<StackInspection hydrate="visible" locale="ja" />

たとえば、まずスナップショットを取得し、その後同じプロセスについて 2 回の正常な観測を待機します。
`reports` と `dev` はお使いのプロジェクトとスタックに変更してください。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**なぜ 2 回待機するのですか？** 観測と観測の間に、置換プロセスがオンラインになる可能性があるためです。
CLI は各プロセスの世代、PID、および再起動回数に加えて、
リリース、起動、およびインフラストラクチャの証拠を確認します。アイデンティティが変化すると、
新しい観測ペアが開始されます。タイムアウトしてもスタックは変更されません。

前提条件が不足している場合は、起動を決定する前に [計画された変更を確認してください](#stack-management)。
リモート転送の場合は、その操作を [デプロイ記録](#trace-a-deployment) と比較してください。
[Console で同じスコープを確認する](./console.md#workspace-and-stack-scope) こともできます。

## グローバルオプション {#global-options}

| オプション / 環境変数                     | 効果                                                   |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | 機械可読な JSON 出力。スピナーや装飾を抑制します       |
| `--version`                               | CLI のバージョンを出力します                           |
| `--help`                                  | コマンドごとのヘルプを表示します                       |

`--json` をサポートするコマンドは、stdout に `{ "ok": true, "data": ... }` 形式の結果を
1 つ返します。エラーの場合は stderr に `{ "ok": false, "error": ... }` を出力します。機械出力は
明示的なアクションコントラクトです。非対応のコマンドは、**アクションを読み込んだり実行したりする前に**
このフラグを拒否し、終了コード `2`、コード `JSON_OUTPUT_UNSUPPORTED`、および
`outcome: "not-started"` を返します。操作を実行した後に出力形式についてエラーを出すことはありません。
これは `OMNITRON_OUTPUT=json`、ネストされたコマンド、およびエイリアスにも適用されます。

JSON 対応と宣言されたコマンドが結果を返さずに終了した場合、
`JSON_OUTPUT_CONTRACT_VIOLATION` と `outcome: "unknown"` が報告されます。操作は完了している
可能性があるため、再試行する前に状態を確認してください。有限コマンドは終了前に出力を検証し、
stdout と stderr をフラッシュするため、大規模なログエクスポートを別のプロセスにパイプしても
出力が欠落しません。JSON 結果と終了ステータスの両方を確認してください。

## コマンド一覧 {#command-index}

| グループ | コマンド |
| ----- | -------- |
| **デーモンのライフサイクル** | `up`, `down`, `ping`, `kill` |
| **バックエンドのインストールと置換** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **ローカルランタイムの更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **OS スーパービジョン** | `service install`, `service uninstall`, `service status`, `service initialize-system-slave`, `service publish-initial-system-plan`, `service system-pair-initial`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service system-revalidate`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service user-pair-retention`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **コントローラーのビルドとリリース** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **リリース承認** | `stack check-release <project> <stack> <id>` |
| **開発 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **プロジェクト** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **トポロジー** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **スタック** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **アプリのライフサイクルと監視** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **情報とシステム** | `list`（エイリアス `ls`）, `status`, `config`, `init`, `system`, `audit` |
| **モニタリング** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **スケーリング** | `scale` |
| **診断とストレージ** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **データベーススキーマ** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **リモート** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **フリート** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout system-revalidate`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [Linux システム配信](./cluster.md#linux-system-delivery), [ゲートウェイのステージング](./releases.md#prepare-gateway) |
| **クラスター** | `cluster status`, `cluster step-down` |
| **シークレット** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **デプロイ** | `deploy [project]`, `deploy build` |
| **インフラストラクチャと Ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **パイプライン** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **バックアップ** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **ノード** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **アクセスとファイル** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH と Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **ナレッジベース** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## トポロジーワークスペース {#topology-workspace}

`omnitron topology refresh <project> [stack]` は、アプリケーションを起動せずに、
ブートストラップ時の依存関係宣言をプライベート SQLite に明示的にキャプチャします。
管理者権限が必要であり、上限付きの分離されたリーダープロセスを使用して、
最後に成功したメタデータを保持しつつアプリケーションごとの失敗を返します。
グラフの読み取りは閲覧者にも引き続き利用可能です。アプリケーションや依存関係の
リビルド後に更新し、`project topology` または `topology show` でソース／キャプチャ時刻と
カバレッジ警告を確認してください。

独立して所有されるローカルスタック向けに準備された候補の宣言を読み取るには、
`omnitron topology refresh <project> <stack> --release <id>` を使用します。
管理者は以前のリリースが実行中の間にそれらをキャプチャできます。
[ローカルリリースの準備](./releases.md#pin-a-local-stack) を参照してください。

`omnitron topology capacity <project> <stack> [--draft]` は、スタックに宣言された
`capacity` ポリシーを設定済み・準備完了・計画済みのレプリカと比較し、
任意で適格な追加分をトポロジードラフトにステージングします。

`omnitron topology show <project> <stack>` は設定済み・目標・観測済みの配置を
読み取ります。`export` はポータブルな JSON を書き出し、`draft <project> <stack> <file>` は
リビジョン保護されたドラフトを保存し、`plan` はそれを検証し、`apply <project> <stack> <plan-id>` は
そのターゲットを受け入れます。受け入れによって実行可能な設定が変更されたり、
マイグレーションが実行されたりすることはありません。[トポロジーのレビュー、権限、および制限](./topology.md) を参照してください。

## データベースマイグレーション {#database-migrations}

`omnitron migrate [status|verify|up|down]` はデフォルトで `omnitron.migrations.ts` を
使用します。`--config` は設定ファイルを選択し、`--daemon` はデーモンデータベースを
明示的に選択します。`up --dry-run` はプレビューを行い、`up --to NAME` はプレフィックスを選択し、
`down --steps N` はサフィックスをロールバックします。`verify` は整合性が不明または不一致の場合に
終了コード 2 で終了します。直接の `up` および `down` にはスタンドアロンインストールが必要です。
クラスター化されたコントローラーのスキーマ変更には、レビュー済みのバックエンドスキーマワークフローを
使用してください。[マイグレーションの設定と復旧](./migrations.md) を参照してください。

## バックエンドの置き換え {#backend-replacement}

`backend status --json` は、実行中のデーモンが常駐実行（resident execution）に対応しているかどうかを報告します。`backend upgrade <sealed-dist> [--from-check <file>] --check` は、候補アーティファクトとロールバック用アーティファクトを検証します。`--check` を指定しない場合、常駐モードのバックエンドのみを置き換えます。`backend abort <checkpoint>` は、退役（retirement）前の準備をキャンセルします。`backend recover <checkpoint>` は、無関係な稼働中のバックエンドをプリエンプトすることを拒否し、起動選択（startup-selection）の公開が中断された場合に検証済みの後継を調停（reconcile）できます。パブリックなバックエンド API が利用できない状態で中断されたアクティベーションを読み取り専用で検査するには、`--check`（`omnitron --json backend recover <checkpoint> --check`）を渡します。`--check` は制御権を付与したり、レシートを書き込んだり、バックエンドを起動したりすることは一切ありません。レビュー済みのリカバリ（`--review <sha256>`）を実行するには、明示的なモードの指定が必要です。`--certified-source`（チェックポイントなし。復元された準備済みソースが ready 証明書を公開した後に `unconfirmed` 保留状態で終了した、マネージド macOS ユーザーインストール向け）、`--current-state`（チェックポイントなし）、または `--certified-candidate`（位置引数の `<checkpoint>` と、`--check` または `--review <sha256>` のいずれかの両方が必要）を指定します。検査コマンドが誤ってリカバリを実行してしまわないよう、`--certified-candidate` なしで位置引数の `<checkpoint>` だけを指定して `--review` を渡す操作は拒否されます。

`omnitron backend install <sealed-runtime>` は、検証済みのリリースをアクティベーションせずに永続ストレージへコピーします（管理用レシーバーインストールでは `receiverRetentionProtocol: 1` を出力し、コピー前のリザーブチェックでコピー前に拒否された場合は `kind: 'runtime-copy-refused'` を含む `RuntimeCopyRefused` JSON を出力します）。`omnitron backend installation [--recovery] --json` は、起動選択、未完了のアクティベーション、および（`--recovery` 指定時は）リカバリ記録を報告します。`omnitron backend select <sha256>` は、バックエンドと実行オーナー（execution owner）が停止している間に限り、インストール済みのリリースを選択します。稼働中のインストールでは `backend upgrade` を使用します。これは準備完了後に選択をコミットし、ロールバックを保持します。安定したランチャーは `$OMNITRON_HOME/runtime/bin/omnitron` です。

ランチャーは、リカバリ用の独立した管理ブートストラップを保持したまま、選択された CLI に追従します。以前のアップデートによってランチャーが古いリリースのままになっている場合は、現在の CLI で `omnitron backend launcher --json` を実行してください。これにより、選択されたインストール済みランタイムが検証され、インストールロック下でランチャーがアトミックに更新されます。このコマンドは別のバックエンドを選択したり、サービスやアプリケーションを再起動したりせず、未完了のアクティベーションがある場合は拒否します。通常のヘルプ呼び出しやバージョン呼び出しは、バックエンドアーティファクトの完全なアドミッションを繰り返すことなくプライベートな選択情報を読み取ります。バックエンドの起動および移行では、引き続き完全なシールドランタイムの検証が行われます。

オーナーの再起動をスケジュールする前に、候補をインストールし、その CLI をインスタンスに対して実行します。

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

この結果には、現在および提案されたリリースとマイグレーション範囲が示されます。`--check-return <selected-sha256>`（`--schema-plan` とは併用不可）を渡すと、1 回の読み取り専用検査（`returnCheck`）で、デプロイ先および復帰先ランタイムの両方、双方向マイグレーション、およびライブコールドスタートのインフラストラクチャプレビューが検証されます。また、その JSON では、直接的なコールド A→C 置き換えがサポートされている場合に `directPairRestartProtocol: 1` が報告され、オーナー切り替え前に新しい配信やレシート確認を必要とするユーザーサービスコントローラー管理アプリ向けに `infrastructure.ownerActions`（`redeliver` / `inspect-receipt`）も報告されます。このチェックはアプリケーションがオンラインの間に実行できます。実際の選択時には、バックエンドとオーナーが停止した後、インストールロック下でこれらのチェックが再度実行されます。クラスター協調が無効化されている独立監視ワーカーは、両リリース間で完全な SQLite マイグレーションレジストリを比較します。コントローラー、登録済みワーカー、およびマネージドロールが証明されていないインストールでは、両方のレジストリを比較します。ワーカーマイグレーションに変更がある場合は、別途データ移行が必要です。コールド選択チェックが成功しても、ライブオーナーの互換性が確立されるわけではありません。その判断には `backend upgrade --check` を使用してください。

ウォームバックエンドのレビューには、コントローラーおよびガーディアン側での `backendHandoffReviewProtocol: 1` が必要です。`backend upgrade <sealed-dist> --check --json` は、レビューされたコントローラー、構成ダイジェスト、および正確なバックアップ試行を報告します。適用時は、ジャーナルリビジョンを通じてそれらの所有済み試行のみをキャンセルできます。候補は引き続き退役前に凍結されたチェックポイントを検証します。レビューによってリカバリ証明書が公開されるわけではありません。不明な結果や新しいバックアップ試行は移行をブロックします。スタンドアロンのアップグレードはそのコマンド内で新たにアドミッションを取得します。別途実行した `--check` は検査であり、永続的な承認ではありません。フリートおよび local-sync の計画は、呼び出しを跨いでレビュー済みの権限を保持します。

サポートされている独立サービスの場合、`omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` はプライベートな移行計画を記録します。`omnitron backend guardian apply <plan> [--check]` は、実行オーナーとアプリケーションプロセスを維持したまま、その計画を検証または適用・再開します。既存のバックエンドリリースは、更新されたガーディアンの下で復元されます。

`omnitron backend schema prepare <sealed-runtime>` は、マスターデータベースを読み取り、明示的にレビューされた互換性のある追加変更のための計画を保存します。`omnitron backend schema apply <plan>` は、共有マイグレーションロック下でその計画を適用または再開します。ロールバック後、`prepare <sealed-runtime> --from-plan <applied-plan>` は、元のランタイムと正確なデータベース履歴を確認したうえで、すでに適用済みの同じ拡張を修正済み候補にバインドします。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` では、2 つのシールドリリース間でのアップグレードまたはロールバックにおいて、その正確な適用済み計画が必須となります。レガシーブリッジ、変更された定義、外部データベース、およびローカルノードのスキーマ移行は拒否されます。

**Omnitron 0.4.13 以降:** `backend select <installed-sha256> --schema-plan <applied-plan>` は、すでに適用済みのマスター拡張の後にコールド選択を許可します。このコマンドは、プライベートに公開されたレシート、元のシールドリリース、実際のデータベース、および完全なマイグレーション履歴を確認します。後続の候補は、計画のターゲットと完全に同一のマスターおよびノードマイグレーションツリーを持っている必要があります。このコマンドはデータベースを検査するだけであり、マイグレーションを適用したり新しい拡張を承認したりはしません。実際の選択には、引き続きバックエンドとオーナーが停止している必要があります。`--check` は通常のインフラストラクチャレビューも実行し、別の操作が未解決のままの場合は拒否することがあります。

`backend upgrade --check` には候補側の CLI を使用してください。ドレインや委任を行う前に、オーナーが宣言したライフサイクルコントラクトがチェックされます。非互換のオーナーの場合は、計画されたオーナー移行が必要です。バックエンドが報告する場合、`backend status --json` には `execution.ownerCapabilities` が含まれます。

### 実行オーナーのクラッシュ後のリカバリ {#recover-after-an-execution-owner-crash}

オーナーの異常終了（unclean exit）により、アプリケーションプロセスが生存したまま残ることがあります。新しいオーナーはそのネイティブプロセスハンドルを引き継ぐことができず、通常の起動では同一ブート内の異常終了レシートが拒否されます。生存しているアプリケーションを停止する前に、クラッシュの証拠を保全し、ノード固有のドレインおよびロールバックを準備してください。

launchd を使用する macOS、または systemd システムサービスを使用する Linux では、`omnitron backend owner-reconcile prepare <worker-pids>` がプライベートなリカバリ計画をシール（封緘）します。Node 以外のプロセスも含め、クラッシュ前に記録されたすべてのアプリケーション、ワーカー、および子孫プロセスの PID をカンマ区切りリストで指定してください。この計画は、プロセスの生存期間、ホストのブート、構成されたサービス、コントローラージャーナル、および異常終了オーナーのレシートをバインドします。Linux では構成された cgroup も記録され、macOS では launchd ドメイン、ネイティブブートセッション、観測された子孫プロセスおよび保持されたプロセスグループが記録されます。このコマンドはプライベートな計画・シール記録のみを書き込み、SQLite を開いたり、サービスを停止したり、アプリケーションにシグナルを送ったりはしません。変更された計画や未シールのレガシー計画では、新たに準備をやり直す必要があります。

別途承認されたドレインの後、`omnitron backend owner-reconcile acknowledge <absolute-plan>` を実行するには、古いオーナーのアイデンティティが終了していること、構成された両サービスが停止していること、観測された所有グループが空であること、記録されたすべてのプロセス生存期間が終了していること、および実行ソケットがカーネルから消えていることが求められます。不明または不完全な観測結果、構成・ジャーナル・ブートセッション・計画の変更がある場合はリカバリが拒否されます。古いオーナーソケットであることが証明されたもののみ削除できます。元の異常終了レシートはアーカイブされ、正常終了を装うために書き換えられることは決してありません。

macOS では、この証明は指定されたアイデンティティ、観測された子孫プロセス、および保持されたプロセスグループを対象とします。通常の launchd ユーザーには cgroup に相当する封じ込め機能がないため、そのコホートに記録されたことのない、すでにデタッチおよび親プロセス付け替え（reparented）されたプロセスを確実に発見することはできません。独立して記録された子孫プロセスを含めてドレインを監査し、プロセス名検索が空であったことを証拠として扱わないでください。ネイティブの `ps`、`launchctl`、`sysctl`、および `lsof` による観測はすべて成功する必要があります。

macOS のブートフェンスには、プロセス生存期間検査と共有される `kern.bootsessionuuid` が使用されます。従来の `kern.boottime` テキストは同じカーネルが動作し続けている間にもドリフトする可能性があり、タイムスタンプの変化は再起動の証明にはなりません。ダーティなレガシーレシートは、そのテキストが異なっていても明示的な調停が必要です。新しい計画は、元のレシート全体とそのハッシュを保持したまま、現在の UUID をバインドします。ブート時刻テキストに基づく古い計画は再準備する必要があります。真に正常終了したレガシーレシートは、引き続き通常の起動対象となります。レガシーまたは不正な形式のログライターのアイデンティティは、その PID が生存している間は未確認（unconfirmed）のままとなり、診断メッセージでその不確実性が説明され、ネイティブプロセスの終了が確認された後にのみリカバリが進行します。

互換性のある後継オーナーは、アプリケーションを起動する前に、カーネルロック下で承認（acknowledgment）を 1 回だけ消費します。Linux では `flock`、macOS ではネイティブの `lockf` を使用します。ヘルパーの終了後も Node はロックされたファイル記述子を保持し、ロックファイルを削除したり古い PID を信頼したりすることなく、プロセスの終了によってロックが解放されます。また、永続的な消費記録（consume record）により、最終的な承認公開が失敗した場合のリプレイも防止されます。これらのプライベート記録は偶発的な競合や中断されたリカバリから保護するためのものであり、同一ファイルシステム UID を持つ別プロセスに対するアテステーションではありません。

起動に失敗した場合は、新しい計画と新しいネイティブ証拠が必要になります。このリカバリコントラクトを持たない古いランタイムは、後継が真に正常なシャットダウンを完了した後にのみ復元できます。別のオーナーのクラッシュ後に、無条件で古いバイナリへのロールバックが可能であると約束しないでください。孤児プロセスの自動引き継ぎは実装されていません。

[要件、初回移行、およびリカバリ](./backend-handoff.md) を参照してください。

## ローカルランタイムの更新 {#local-runtime-updates}

`omnitron runtime` はネイティブアーティファクトの検証を担います。`omnitron runtime update` は、ローカルのスーパービジョン、Console、および記録されたスタックのレビュー済み移行を担います。

| コマンド | 結果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 候補を実行せずに、シールされたファイル、リンク、実行ビット、およびホスト互換性を検証します |
| `omnitron runtime update prepare <runtime>` | 検証済みの候補をインストールし、現在のインストール、スタック選択、インフラストラクチャ、およびリカバリプランを記録します |
| `omnitron runtime update apply <digest>` | その厳密な SHA-256 プランを再確認し、一度だけ適用します |
| `omnitron runtime update status [digest]` | 永続レシートをオフラインで読み取ります。ダイジェストを指定すると、インストール済みの候補も確認します。 |
| `omnitron runtime update reconcile <digest>` | 操作の停止、開始、または再実行を行わずに、完全に観測されたサービング中の候補を受理します |
| `omnitron runtime update recover <digest>` | シャットダウン前に中断されたアドミッションを解放するか、プロセス移行後に以前のインストールを復元して検査します |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | 記録されたプランダイジェストに対して、ランタイム更新後に延期されたアプリケーションをプレビューまたは再開します |
| `omnitron runtime update reserve <directory>` | 実行中のサービスを停止せずに、候補の Console コンテナーを事前割り当てします |
| `omnitron runtime update discard <directory>` | このインスタンスによって記録された未使用の Console コンテナー予約を解放します |

`omnitron --json runtime update` の実行中に stderr へ改行区切りの進捗イベントを出力するには、`OMNITRON_UPDATE_PROGRESS=1` を設定します。クリーンな Omnitron チェックアウトで開発スコープに変更がない場合、`pnpm exec xec update local-auto --status` は現在のレシートを検査し、`pnpm exec xec update local-auto --commit <SHA> [--dry-run]` は `local-sync` を通じて次の適格コミットをプレビューまたは適用します（ピン留めされたローカル起動を準備する前に、ダーティな登録済みコンシューマーワークツリーがクリーンになるのを待機し、変更がない場合は直前の `--dry-run` による検証済みインストール済みランタイムおよび一致する準備済みプランを再利用します）。再利用可能なローカルビルドで追加のコンパイラー環境変数を許可リストに登録するには、`OMNITRON_DEV_BUILD_ENV` を設定します。

ローカル更新中の進捗を確認するには、`omnitron runtime update status` を実行します。
エージェントは、`omnitron --json runtime update status --journal` を使用することで、デーモンが停止している間や候補が利用できない間でもレシートを読み取ることができます。
`receipt.phaseEnteredAt` には、アップデーターが各フェーズに最初に入った時刻が記録されます。
検証済みの実行可能パスを取得するには、`omnitron --json runtime update status <digest>` をリクエストしてください。

クリーンな Omnitron チェックアウトから Xec を実行して更新を準備します。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

適用する前に、返されたスコープ、準備条件、およびリカバリの制約を確認してください。`pnpm exec xec update local-sync --review <digest>` は移行を実行し、一覧にあるアプリケーションを再起動する場合があります。中断された応答の後は、`pnpm exec xec update local-sync --status` を確認してください。不確実な操作を繰り返さないでください。候補がすでにレビュー済みの状態で稼働している場合は、`pnpm exec xec update local-sync --review <digest> --reconcile` を使用します。復元には `pnpm exec xec update local-sync --review <digest> --rollback` を使用します。キャッシュディレクトリは現在のユーザー専用である必要があります。Xec は同じコミットとネイティブ Node プロデューサーに対して検証済みランタイムを再利用します。チェックアウトが変更された場合は新しい準備が必要です。開発チェックアウトでは、その厳密なコミット、プラットフォーム、アーキテクチャ、および Node バージョンに対応する完了済みのローカルリリースビルドも検出します。バイト列は使用前にローカルで検証され、追加のビルド、アーカイブコピー、または CI リクエストは発生しません。選択されたアーティファクトが無効な場合、別のビルドへ暗黙的にフォールバックすることなく検証に失敗します。準備を行ってもランタイムは有効化されません。

**Omnitron 0.4.13 以降:** ホストの準備では、検証済みターゲットのプロセスローカルなファイルシステム証明が保持されます。再利用時には、同じ内容を再読み込みすることなく、すべてのエントリの ID、パーミッション、所有権、および変更時刻が確認されます。ファイル、リンク、またはマニフェストが変更されるとその証明は無効になり、古いバイト列を復元しても復活させることはできません。新しいプロセスまたは別のコピーは独立して検証を行います。シリアライズされたパスと SHA-256 だけで検証のスキップが許可されることはありません。

パッケージングでは、最大 4 つの独立したパッケージが同時にコピーされます。インストールでは、最大 16 個の通常ファイルをまとめてフラッシュし、その後、子孫の後にディレクトリをフラッシュします。各フェーズは、受け付けた I/O の完了を待ってから失敗を返し、インストールは検証と永続化が成功した後にのみ公開されます。これらの上限により、バックアップ、ライブ状態、またはロールバックのアドミッションを変更することなく直列処理が削減されます。

`1ffcb13c` を含む Omnitron リポジトリビルドでは、`local-stage` はシールされたランタイムがインストールされ次第、インストールレシートを返します。`local-sync` はレビュー用に準備されたプランを返します。別プロセスが一時ビルドディレクトリを回収します。クリーンアップを検査する際は、同じ `OMNITRON_DEV_CACHE` を維持してください。

`pnpm exec xec update local-cleanup --status` を実行すると、登録済みの各ワークスペース、最後の削除試行、エラー、および `$OMNITRON_HOME/runtime/accepted-cleanup.json` から取得される `automatic` な受理後クリーンアップワーカーの状態（`queued | started | deferred | complete`、`xec update local-sync --status` および `xec update local-auto --status` でも `cleanup` として表示され、自動廃止は途切れのない受理済みオーナーハンドオフの連鎖にわたる場合にのみ `runtime/local-updates/` 内の不要なロール参照を解放します）を確認できます。または、`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>` を実行すると、`$OMNITRON_HOME/runtime/releases/` 配下の未参照のインストール済みランタイムを検査して廃止できます（最新の 5 バージョン、最近アクセスされたツリー、およびアクティブ／ロールバック／Docker 参照を保護し、`policy` / `reasons` 配下に構造化された保持理由を報告し、検証後に置き換えられた Console 参照を廃止します）。中断後は、`pnpm exec xec update local-cleanup` を実行して再開してください。クリーンなローカルコミットでは、`.runtime-build.lock` 配下の検証済み凍結 `node_modules` ツリーが再利用されます（独立した `pnpm exec` チェックアウト間で機能し、フル再インストールなしで検証済みワークスペース依存関係のパッチバージョンを更新し、検証とは別にインストール経過時間と変更されたキャッシュ入力グループを報告し、厳格なネストされた `verifyDepsBeforeRun=error` の下で単一の追加サブパスエクスポートに対してシール済みワークスペースリンクを再利用し、リンク欠落や外部ハードリンクがあればペイロード読み込み前に即時失敗し、macOS ではストア書き込み順で APFS クローンを読み取ります）。また、ビルド空き容量チェックは macOS のディスクイメージバッキングボリュームを自動検出します（`OMNITRON_DEV_CACHE_RESERVE_MIB` を使用して、1〜8 GiB の範囲にクランプされた 1/64 容量下限を引き上げることができます）。補助的な Xec 更新サブコマンドには以下も含まれます。`xec update revalidate`、`xec update reattest`、`xec update deploy`（Linux systemd およびユーザーマネージャー `kind: 'user'` ポリシーの両方をサポート）、`xec update host-auto`、`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`（独立した検証済みオペレーターを介して未確認の直接準備をシールします）、`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run] [--review <digest>] [--observe]`（独立した更新オペレーターを介して、シールされた保持スタック起動選択を一度だけ更新します）、`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`（受理された直接インストールまたは検証済みの履歴再配置の後に古い `pending: 'prepare'` ジャーナルエントリを廃止します。不確実な apply に対しては使用されません）、`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`（アーカイブダウンロードをリーダーロックから分離し、転送失敗後にプライベートな検証済み GitHub Actions ZIP を再利用します）、`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`（割り当て済みの Linux ディスク使用量を測定する読み取り専用パイプラインを生成します。`capacity` はファイルツリーをスキャンせずに `/` と `/home` の読み取り専用 `df` 容量および inode レポートを出力します）、`xec host-operator <commit> ... [--user-pair] [--native-archive <file>]`（オプションのローカル ZIP 再利用を伴い、検証済みユーザーマネージャーアーカイブを `$OMNITRON_HOME/user-pair-operators/<review>` 配下に登録します）、および `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`（境界付きレンジダウンロードにより中断された GitHub リリース準備を再開します）。ワーカーは削除前にディレクトリの ID とビルドロックを確認します。クリーンアップ中も、インストール済みランタイムと更新レシートは利用可能なまま維持されます。

準備処理は、実行中の作業に対して読み取り専用です。そのプランには、更新の適用によってキャンセルされる可能性のある、ローカル所有の正確なバックアップ試行が明記されます。リストア、不明な結果、およびローカル所有権が確認されていない操作は、引き続きアドミッションをブロックし、成功したキャンセルとして扱われることはありません。

準備されたアプリケーションの健全性は、最終検証まで受理の下限として維持されます。`apply` の際、より悪化した健全性はアドミッションやプロセス変更の前に拒否され、レビュー済みプランがより弱いベースラインに置き換えられることはありません。改善のみであればダイジェストは保持されます。アプリケーション世代、構成、ロール、インフラストラクチャなどのその他の変更には、引き続き既存のチェックが必要です。コールドスタートのインフラストラクチャプレビューでは、保持されたプロジェクトチェックアウトのゲートウェイ世代が検証され、拒否には型付きの `issue` コード（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、`probe-unverified`、`probe-pending`、`peer-unverified`、`peer-unhealthy`）が付与されるため、不健全または未検証のピアサービスはゲートウェイ自体とは明確に区別して報告されます（また、変更のないライブ割り当てにおける `probe-pending` は起動後の観測期限内に収束できます）。
これによってワーカーのローテーションが以前のプランと互換性を持つようになるわけではありません。[実装と有効化の境界](./backend-handoff.md#choose-the-update-mechanism)を参照してください。

プライベートな再起動スナップショットは、完全な整合性ダイジェストを保持します。再起動インテントの比較ではプロジェクトの `loadedAt` タイムスタンプのみが除外されるため、同一の定義を再読み込みしても計画は無効になりません。構成、起動順序、環境、リリース選択、およびオーナー／インベントリ ID は引き続きバインドされたままになります。

最終受け入れでは、ロール、アプリケーション、ヘルス、ソース監視、保持された起動定義、Console、およびネイティブコンテナを単一の 15 分の期限内で監視します。明示的に保留中の起動または準備状態の観測は、その制限時間内に完了できます。インテントの変更または外部所有権が検出された場合は直ちに拒否されます。読み取りの欠落または期限切れの観測があった場合は、正常である可能性のある候補を自動的に退役させることなく `recovery-required` を記録します。レシートを検査して完全なサービング状態を調整するか、リカバリをリクエストしてください。どちらの操作も不確実な起動を繰り返すことはありません。

`af43c7e3` でビルドされた CLI は、期限切れとなった制限時間を `details.timeoutMs` に報告します。サブシステムが保留中の観測を提供した場合、`details.lastObservation` によってそのステージ、理由、および報告された PID が特定されます。更新をオフラインで検査すると、同じ理由が `receipt.error` に表示されます。`console` 観測では保留中の Console パブリケーションを特定でき、`applications` 観測では新しいプロセス世代を待機しているアプリケーションを特定できます。

レビュー済みのダイジェストを適用すると、まず `draining` が記録されます。`d52ccdde` を含むビルドでは、`consolePublication` を持つ計画は現在の Console とアプリケーションがサービスを提供している間に新しい nginx コンテナを割り当てます。そのネイティブ ID、ポート、構成、およびマウントされたビルドは計画と一致している必要があります。レシートは、割り当ての開始時刻と終了時刻を `consoleAllocation.target` に記録します。古い Console がアドレスを解放すると、コントローラーは同じコンテナを起動し、HTTP 経由でビルドスタンプを読み取ります。失われた Docker の応答は、記録された ID と照合して調整されます。

`d52ccdde` を実行している macOS インスタンスでは、元の nginx コンテナがまだ Console 名とポートを所有している間に launchd がサービスの停止を完了する場合があります。その場合、更新は `The canonical Console belongs to another allocation` を報告し、アプリケーションの起動を保留します。このビルドでは、同じエラーによってリカバリがブロックされることもあります。オペレーター支援のリカバリをスケジュールする前に、`plan.consolePublication.containerId` 内の元の ID、割り当てレシート、および HTTP 経由で提供されているビルドを検査してください。サービング ID が確立されるまで、既存のコンテナとその構成を保持してください。

`d1068168` でビルドされたコーディネーターは、監視付きシャットダウンの後にどのコンテナがパブリック名を保持しているかを検証します。選択されたコントローラーを起動する前に、レビュー済みの先行コンテナを完全な Docker ID で解放します。Docker が応答を失った場合、リカバリは同じ退役レシートを使用してその ID を観測します。パブリック名に別のコンテナが存在する場合は操作がブロックされます。準備完了済みの割り当てを再チェックしても、最初に準備完了となった時刻は保持されます。

アドミッション時に、コントローラーは新しいバックアップを一時停止し、計画に記載されている未完了の試行をキャンセルできます。すでに完了した試行は再実行されずに観測されます。その後、コントローラーはプロセスを停止する前に、新しいリカバリ証明書と変更されていない再起動インテントを要求します。新しいバックアップ試行やアクティブなリビジョンの変更があった場合は、新しいレビューが必要です。サービングコントローラーは、このアドミッションコントラクトのために `runtimeRestartAdmissionProtocol: 1` をアドバタイズします。

一時停止はバックエンドの置き換え後も維持されます。新しいコントローラーは、スケジュールを復元してバックアップの実行を許可する前に、同じネイティブ更新レシートを読み取ります。CLI 応答が失われた場合でも、`accepted`、`rolled-back`、または `aborted` が永続化された後に保存済みのスケジュールが再開されます。保留中、単一のスコープ付きオブザーバーが 1 秒後にレシートを再チェックします。不明なバックアップクレームをクリアしたり、オペレーターのスケジュールを書き換えたりすることはありません。`omnitron backup schedules` は一時停止を報告し、その JSON の `admission` フィールドには更新ダイジェスト／フェーズ、または証拠が欠落しているか無効な場合は `unconfirmed` の理由が含まれます。

シャットダウン前にアドミッションが失敗した場合、更新は自身の一時停止を解除して `aborted` を記録し、アプリケーションはロールバック再起動なしで継続します。解除の確認応答が失われた場合、レシートには `draining` が残ります。そのフェーズをリカバリすると、アプリケーションを停止または復元することなく、同じ計画のアドミッションのみが解除されます。`omnitron backend status` は引き続きすべてのアクティビティとリカバリブロッカーを報告します。

すべてのスタックが完全に一致する保存済みのインフラストラクチャ保持レビューをすでに持っていない限り、ロールバックバックエンドもレビュー済みスタック起動をサポートしている必要があります。新しい候補をインストールしても、以前のランタイムにこの機能は追加されません。古いインストールの場合は、まず `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` でバックエンドのみの移行を確認してください。その移行をレビューして有効化した後、再度 `local-sync` を準備します。バックエンドのみのステップではオーナーとアプリケーションが保持され、後続のローカル計画ではそれらの再起動がカバーされ、オーナーのロールバック用にアップグレードされたバックエンドが保持されます。スコープとリカバリコントラクトについては、[バックエンドハンドオフ](./backend-handoff.md) を参照してください。

プログラムによる検証機能では、`@omnitron-dev/omnitron/runtime-artifact` から `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest`、または `runtimeDigestRecord` をインポートします。`inspectRuntimeArtifact` は検証済みのファイルシステムスナップショット（`RuntimeArtifact`）に対する `assertUnchanged()` チェックを返し、ダイジェスト検証と最終のシングルパス鮮度チェックの間で実行されるオプションの `readDetails` コールバックを受け入れます。スナップショットが変更されると証明は無効になります。これは実行や有効化のための永続的な認可ではありません。

## デプロイを追跡する {#trace-a-deployment}

**Projects → Deployments** を開き、対象のスタックを選択します。追跡している操作とリリース ID および受信者を照合します。転送の完了は配信のみを確認するものです。ウィンドウを閉じる前に、各世代の起動とヘルスを確認してください。

| ステージ | コマンドと証拠 |
| --- | --- |
| ビルド | `omnitron release plan-build <project> <stack>` は、選択された発行者と固定されたプロジェクトおよびフレームワークのコミットに対する Pipeline 定義を書き込みます。保存する前に出力ファイルをレビューしてください。 |
| 検査 | `omnitron pipeline show <id>` は、環境変数の値を含む保存済み定義を読み取ります。出力は非公開に保ってください。実行を確認するには `omnitron pipeline status <runId>` を使用します。 |
| リカバリコピーの検証 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` は、登録済みノード上の停止した PostgreSQL および MinIO のコピーを検証します。 |
| マイグレーションのリハーサル | `omnitron stack prepare-rehearsal <project> <stack> <release>` は、物理検証の実行を使用します。次に `omnitron stack rehearse-migrations <project> <stack> <release>` が、そのプライベートコピー上でレビュー済みのアプリレジストリを実行します。 |
| 書き込み後の復帰テスト | `omnitron stack plan-recovery <project> <stack> <release>` は、復帰リリース、プローブコミット、および QA ノードにバインドされた定義を生成します。その QA ステップでは、固定された検証ツールと入力を使用して `omnitron pipeline qualify-recovery` を実行します。 |
| アドミッションの確認 | `omnitron stack check-release <project> <stack> <release>` は、ターゲットがこのリリースを受け入れるかどうかを報告します。何かを停止する前にブロッカーをレビューしてください。 |

### 失われた応答をリカバリする {#recover-a-lost-reply}

まず、`omnitron pipeline reconcile <runId>` で元の実行を検査します。調整はレシートを読み取ります。応答の欠落だけでは、受信者がすでに行動したかどうかを判断できません。

- 選択したリリースについては、`omnitron stack confirm-start <project> <stack>` で**実行中の世代を確認**します。元の `--release`、`--manifest` ダイジェスト、および `--node-id` を指定してください。これにより、別のコピーを起動することなく実行中のアプリケーションを確認します。
- 完全停止の場合は、`omnitron stack confirm-stop <project> <stack>` で**元の操作を確認**します。`--operation`、`--source-node`、および `--source-host` をレビュー済みの停止と一致させてください。
- 中断されたローカル更新の場合は、`omnitron runtime update resume-apps <digest> <project> <stack>` によって前提条件の失敗後にスキップされたアプリケーションがプレビューされます。`--review` を指定する前に、提案されたリストを検証してください。

### 中断されたインストールを検査する {#inspect-an-interrupted-installation}

中断されたパッシブステージについては、適格なインスペクターとともに `omnitron fleet rollout inspect-stage-fence <node>` を使用してください。対応する Linux 管理者コマンドは `omnitron service inspect-stage-fence` です。`omnitron fleet rollout recover-stage-fence` またはそのローカル版である `omnitron service recover-stage-fence` を使用する前に、観測結果を保持し、ホストおよび再起動の証拠を検証してください。

`omnitron service recover-installation` は、停止したインストーラーとそのリースをレビューします。登録済みインスタンス上のレビュー済みリースのみを退役させてください。内部の `omnitron fleet retain-bundles` ステップはマネージドワークフローに属します。そのレシートは実行と一緒に保管してください。

## デーモンのライフサイクル {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

デーモンをバックグラウンドで起動します。現在の作業ディレクトリまたは上位ディレクトリの `omnitron.config.ts` を自動検出します。

| オプション | 効果 |
| --- | --- |
| `-c, --config <path>` | `omnitron.config.ts` への明示的なパス |
| `-p, --project <name>` | 初期プロジェクト名（デフォルト: CWD から自動検出） |
| `-f, --foreground` | ターミナルまたはスーパーバイザーに接続した状態でデーモンを実行 |
| `--no-infra` | Docker インフラストラクチャのプロビジョニングをスキップ |
| `--no-watch` | デーモン全体でファイル監視を無効化 |
| `--master` | 初回実行時: クラスターのマスターとして構成 |
| `--slave [host:port]` | 初回実行時: スレーブとして構成（マスターアドレスは任意） |
| `--webapp` / `--no-webapp` | コンソール UI の自動起動を切り替え |

フォアグラウンド起動では、制御は CLI の終了ハンドラーではなくデーモンのライフサイクルに戻ります。プロセスは初期化後も RPC の提供を継続し、シャットダウンは Titan が処理します。デーモンがすでに実行中の場合、別の `up --foreground` はその状態を報告し、2 つ目のコントローラーを起動せずに終了します。

### `omnitron down` {#omnitron-down}

デーモンを停止します — このスタンドアロンインストールが所有するすべての管理対象プロジェクト、スタック、およびインフラストラクチャコンテナーをグレースフルに停止します。テキスト出力のみを返します（`--json` および `OMNITRON_OUTPUT=json` は開始前に終了コード `2` で拒否されます）。シャットダウンに失敗した場合、またはデーモンに接続できない場合は非ゼロで終了します。

### `omnitron release preflight` {#omnitron-release-preflight}

ビルドツールの利用可否、構成済みのビルダー容量、実行中およびキュー内のジョブ、および共有ストア公開のサポート状況を検査します。CI やパイプラインゲート向けに `--json` をサポートしています。

### `omnitron release builds [project]` {#omnitron-release-builds}

コントローラーのビルドジョブを一覧表示します。登録済みの特定の `[project]` に絞り込むこともできます。エージェントや CI クライアント向けに `--json` をサポートしています。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

ゲート、進捗状況、直近のエラーを含め、ID を指定して単一のビルドジョブを読み取ります。ジョブが完了するまでフェーズ遷移を監視するには `--follow` を渡します。`--json` をサポートしています。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

他のプロジェクトが保持しているスロットに影響を与えることなく、キュー内または実行中のビルドジョブを ID 指定で 1 件キャンセルします。`--json` をサポートしています。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Console のデプロイダイアログと同じ読み取り専用メソッドを使用して、ローカルまたはリモートスタックのデプロイ承認判定を読み取ります。`--json` をサポートしており、拒否された場合は非ゼロで終了します。

| オプション | 効果 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: 同一オーナーおよび保持されたコンテナー上でのアプリケーション再起動をレビューします |
| `--add-application <name>` | `--infrastructure preserve` と併用し、`stoppedStackReconciliation` をサポートする受け入れ先で独立したアプリケーションを 1 つ追加する（起動依存関係やマイグレーションなし）ことをレビューします |
| `--return-expansion <digest>` | `--infrastructure preserve` と併用し、単一アプリケーションの拡張からの復帰をレビューします（得られたレビューを `stack start --deployment-review <digest>` に渡します） |
| `--prepared <digest>` | 準備済みの厳密な置換ソースを再確認します |
| `--recovery-release <id>` | マイグレーション済みスキーマでの書き込みに適格とされた復帰リリースをレビューします |
| `--recovery-run <uuid>` | 復旧リリースのネイティブ適格性確認実行 ID |
| `--recovery-probe <commit>` | 適格とされたアプリケーション復旧プローブの完全な Git コミット |
| `--first-write` | 追加マイグレーションに対する監視対象アプリケーションおよび初回書き込み承認を検査します |
| `--verify-run <uuid>` | 初回書き込み検査中にネイティブのクローズ済み物理コピーを再読み取りします |

### `omnitron ping` {#omnitron-ping}

デーモンがソケット上で応答するかどうかをプローブします。終了コード `0` は到達可能であることを意味し、非ゼロはデーモンが停止しているか到達不能であることを意味します。テキスト出力のみを返します（`--json` および `OMNITRON_OUTPUT=json` は終了コード `2` で拒否されます。構造化された生存確認には `omnitron --json status` または `omnitron --json health` を使用してください）。

### `omnitron kill` {#omnitron-kill}

`omnitron down` が応答しない場合にローカルのデーモンプロセスを強制終了します。アプリケーションのグレースフルなドレインは行わないため、終了後に実行中のプロセスとオーナーレシートを確認してください。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

プラットフォームのプロセスをオペレーティングシステムに登録します。常駐（resident）モードでは、オーナーがアプリケーションの実行を維持し、独立したガーディアンがバックエンドを監視します。結合（coupled）モードでは、デーモンがアプリケーションプロセスも所有するため、デーモンの障害によってアプリケーションが中断される可能性があります。OS 監視とアプリケーション監視はそれぞれ別の責務を持ちます。

| コマンド | 効果 |
| --- | --- |
| `omnitron service install` | OS 監視を登録します。常駐モードでは、バックエンドとオーナーが停止している必要があります |
| `omnitron service install --prepare` | プロセスを停止せずに、独立したオーナー／バックエンドのサービス定義を準備します |
| `omnitron service install --prepare --owner-runtime <sha256>` | 選択したガーディアン／バックエンドとは別に、インストール済みのオーナーバージョンを準備します |
| `omnitron service initialize-system-slave [review] [--check]` | 空の Linux インストール環境において、system と user の両方の systemd マネージャーが両ロール不在を報告する場合に、常駐スレーブポリシー（`executionHost.enabled: true` を含む `config.json`）のみを確認（`--check`）または初期化します |
| `omnitron service publish-initial-system-plan [review] [--check]` | `service install --scope system --prepare` の後に、空の Linux インストール環境で最初のプライベート常駐監視レコード（`supervision.json` および `execution/`）を確認（`--check`）または公開します |
| `omnitron service system-pair-initial <review\|install\|observe> --publication <base64url> [--review <digest>]` | 最初の停止状態の `/etc/systemd/system` ユニットペアをレビュー、インストール、または監視するためのルートオペレーターコマンド（`OMNITRON_HOME`、`NODE_OPTIONS`、`NODE_PATH` を含まないクリーンな環境で実行）。`partial` の場合は `1` で終了します |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 専用の Linux サービスアカウントが、確認済みの監視レコードを公開し、前のレコードを保持します。 |
| `omnitron service system-pair <action>` | ホスト管理者が専用の systemd ペアをレビュー、インストール、または開始します。インストールと開始には正確なレビューが必要です。 |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | 専用の Linux サービス ID の下で、保持されている両方のランタイムプレビューを読み取ります。 |
| `omnitron service system-transition <operation>` | レビュー済みの systemd ペア遷移（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、`verify-forward`、`retire`）を監視します。`--recovery-review` は互換性のない拒否されたダイレクトオペレーターを置換する際に先行する `prepared.json` の SHA-256 を受け付け、`--retention <hex>` は確認済みコールドアップデート後に置き換えられたランタイムを削除するため `retire` を駆動します（隠しコマンド `omnitron service system-seal` は未確認のダイレクト準備をシールし、隠しコマンド `omnitron service system-revalidate` はシール済みの保持スタック起動選択を 1 回更新または監視します）。 |
| `omnitron service receiver-completion --request <base64url>` | アップロードを再実行することなく、独立したインスペクター経由で保持された検証済みソースから未解決のパッシブレシーバーインストールを完了します。 |
| `omnitron service receiver-retention --request <base64url>` | 通常の後継インストールの後、以前のパッシブレシーバーステージから検証済みの重複する `source/` と `runtime.tgz` のみをリタイアさせます。 |
| `omnitron service user-enrollment --request <input>` | 読み取り専用の Linux ユーザーマネージャー登録検査（`--json` 必須。リースチャレンジや変更は発行しません）。 |
| `omnitron service user-operator <operation> --review <digest>` | アクティブな Fleet リースの下で、適格で非アクティブな Linux ユーザーマネージャーオペレーターを受け取るか検査します（`inbox`、`place`、`inspect`）。 |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | アクティブな Fleet リースの下で、変更を発行せずに Linux ユーザーマネージャー提案を準備します。 |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | 登録済みホスト上で検証済みオペレーターと Fleet ユーザープランをバインドします（または保持された承認を検査します）。 |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | アクティブな Fleet リースの下で、正確に承認されたユーザーマネージャーコマンドを 1 回実行（`execute`）または監視（`observe`）します（隠しコマンド `omnitron service user-pair-maintenance --selector <hex>` はレビュー済みのゲートウェイ保留を処理し、隠しコマンド `omnitron service user-pair-retention --request <hex>` は確認済みコールドアップデート後に置き換えられた Linux ユーザースコープのランタイムをリタイアさせます）。 |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Linux システム配信遷移中にレガシーのパッシブステージングフェンスを検査または復旧します |
| `omnitron service recover-installation` | 中断された OS サービスインストールを検査または復旧します |
| `omnitron service uninstall` | 監視対象デーモンを停止し、サービスを削除します |
| `omnitron service status` | OS が監視しているかどうか、およびその報告内容を表示します |

準備処理では、デフォルトで両方のロールが選択されたシール済みランタイムに設定されます。`--owner-runtime` は、すでにインストールされ検証済みの別のオーナーを完全な SHA-256 で選択します。そのネイティブ実行可能ファイルと宣言された機能は、選択したバックエンドの要件を満たしている必要があります。レビュー済みのシャットダウン後、同じオーナーハッシュ、選択したバックエンドハッシュ、およびサービススコープでインストールしてください。別のインストール済みロールをレビューするには、停止中に `service install --prepare` を再度実行します。保存されたプランは同じインスタンス、実行ディレクトリ、スコープ、およびネイティブサービスに引き続き属している必要があり、現在のシェルに存在しないシークレットを含め、検証済みのプライベート環境はそのまま保持されます。無効な保存レコードがあると準備は拒否されます。インストールはランタイム操作ロックの下で厳格なロール一致を維持し、停止したプロセスと静止状態のネイティブサービスを必要とします（PID が欠落しているだけでは不十分です）。サービスの停止、フォールバックの選択、または古いオーナーの機能の自動アップグレードは行いません。バックエンドのみの更新には `backend upgrade` を使用し、現在のオーナーを維持します。

| プラットフォーム | スコープ (`--scope user\|system`) | 書き込まれる内容 |
| --- | --- | --- |
| macOS | `user`（マスターのデフォルト） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（常駐モードでは + `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（常駐モードでは + `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（常駐モードでは + `omnitron-owner.service`） |
| Linux | `system`（スレーブのデフォルト） | `/etc/systemd/system/omnitron-daemon.service`（常駐モードでは + `omnitron-owner.service`） |

**再起動はクラッシュ時のみ行われる**ため、`up` と `down` の意味は変わりません。グレースフルな `omnitron down` は終了コード 0 で終了し停止状態を維持しますが、クラッシュや `SIGKILL` の場合は異常終了となり再起動されます（launchd では `KeepAlive={SuccessfulExit:false}`、systemd では `Restart=on-failure`）。サービスをインストールしても `down` の動作は失われません。

結合モードでは、スーパーバイザーは `omnitron up` がフォークするのと同じ `daemon-entry.js` を実行します（2 つのランチャーを持つ 1 つのデーモンコードパス）。このエントリーポイントは単一インスタンスの PID ガードを保持しているため、両者が同時にバインドすることはありません。

## 開発 SDK {#development-sdk}

Omnitron 0.4.9 以降、ソースアプリケーションの起動または再起動を行うと、起動前に既存の esbuild コンテキストが更新されます。アプリケーションのソースファイルが変更されていない場合でも、修復されたパッケージのインストールは再度解決されます。CLI および RPC は、オンライン状態が確認されたアプリケーションに対してのみ成功を報告します。失敗した起動や進行中の起動は、再試行する前に状態を確認してください。

| コマンド | 結果 |
| --- | --- |
| `omnitron sdk init` | コンシューマーワークスペースの pnpm フックと配布ロックファイルを準備します |
| `omnitron sdk dev [checkout]` | ローカル SDK を選択して監視します。`--stack <name>` を指定すると監視対象のローカルアプリケーションを更新でき、`--reuse-only <digest>` を指定すると再ビルドせずに検証済みビルドを再利用します |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK をビルドし、レビュー済みのインフラストラクチャ上で停止中のローカル作業ツリーを起動して監視を継続します。単発実行するには `--no-watch` を追加します。 |
| `omnitron sdk status [--stack <name>] [--explain]` | インポートを検証し、アクティブなソースを表示します。スタックを指定した場合は、その SDK 出力および現在のオーナー世代を記録されたリフレッシュレシートと比較します。`--explain` は、オーナーに問い合わせることなく（`admission: "not-checked"`）、ローカルレジストリのメタデータ、チェックアウトのリビジョン/ツリー、ロックファイル/入力、解決済み SDK バージョン、および `previous.identity`（`device-changed-without-uuid`、新しい macOS レシートは APFS ボリューム UUID + inode をバインドします）のオフライン診断を実行します。グローバルの `--json` をサポートします。 |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | 他のスタックに触れることなく、変更されていない承認済みレジストリ SDK 上で、1 件の新規 `preserve` 起動（または宣言された `staticCheckoutFiles` に限定された変更）を確認します。リポジトリのオブジェクト形式に一致する、完全な小文字の SHA-1（40 桁の 16 進数）または SHA-256（64 桁の 16 進数）のコンシューマーコミット ID を受け付けます。 |
| `omnitron sdk prepare [checkout] --check` | 次の開発選択にリカバリスナップショットが必要かどうかを確認します。コンシューマーがサービス提供中にスナップショットを保持するには、`--check` を省略します。 |
| `omnitron sdk reconcile --stack <name> --check` | 記録された SDK 起動をオーナーと照合して検査します。承認された起動を確定するには、`--check` を省略します。 |
| `omnitron sdk adopt --stack <name> --check` | コンシューマーが停止した状態で現在のファイルをレビューします。`--review <digest>` を指定すると、レビュー済みの状態を承認し、それ以前の不確実な試行を履歴に保持します。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 明示的なロールバックアーティファクトを使用して、レビュー済みの凍結レジストリ SDK 移行を復元または準備します（完全な SHA-1/SHA-256 コンシューマーオブジェクト ID を検証します。事前の SDK レシートがない初回移行では、`plan.before.rollbackPatch` の下にロールバック用のコミット済み `@omnitron-dev/prism` パッチを 1 つ正確に保持できます。異なる pnpm を固定しているピアのローカルプロジェクトを検査する場合は、`OMNITRON_SDK_INSPECTION_PNPM` に pnpm バイナリの絶対パスを設定してください） |
| `omnitron sdk vendored` | コミット済みの SDK アーカイブを復元し、そのロックファイルの整合性、インストールされたファイル、および推移的パッケージを検証します |
| `omnitron sdk recover [--stack <name>]` | 再ビルドや再インストールを行わずに、保持されている SDK バイトと依存関係バインディングを復元します |

各コマンドは `--project-dir <path>` を受け付けます。開発者の選択はマシンローカルです。ウォッチャーは `sdk dev` のフォアグラウンドで実行され、選択を保存してもバックグラウンドウォッチャーは作成されません。そのコマンドを実行したままにするか、終了後に再開してください。

`recover` を実行するには、ファイル所有権が検証された保持済みの移行状態と、ソースアプリケーションが停止していることが必要です。`--stack` を指定すると、指定したローカルスタックもチェックされます。中断されたビルドまたはインストールの前に所有権が記録されていなかった無関係な編集や出力の上書きは拒否されます。リカバリはバイトとバインディングを復元するだけであり、アプリケーションを再起動したり準備完了を保証したりするものではありません。作業を再開する前に、`sdk status` とレビュー済みのスタック状態を確認してください。

Omnitron 0.4.9 以降、`sdk status` は現在の Turbo ビルド入力、ネイティブ Node プロデューサー、および出力ダイジェストも検証します。これらが保存されたビルドチェックポイントと一致する場合にのみ、最新のビルドであると報告します。ソースや依存関係が変更されている場合、ビルドが不完全な場合、またはチェックポイントが古い場合は、`sdk dev` による再ビルドが必要です。検査コマンドがアプリケーションのインストール、ビルド、または再起動を行うことはありません。

確認済みのレジストリ SDK インストールを実行しているスタックに対して、`sdk status --stack` は承認された一連の `local-sync` ランタイム更新によって生成された新しいアプリケーション世代も検証します（リンクされた `registeredPath` が物理的な `root` に解決され、かつサービス中の世代、オーナー ID、保持された停止 ID、およびインベントリが prepare、admit、restore、accept の各段階で一致する場合に、`runtime update prepare` によって付与される読み取り専用の `registrySdk` ベースラインを使用します）。`registrySdk` は `sdk status --stack` 専用のベースライン証跡であり、インストールレシートを変更したり、SDK の選択、リカバリ、リコンシリエーション、またはマイグレーションを承認したりすることは決してありません。また、中止されたプラン、ロールバック、通常の停止/起動、`preservationRenewal`、または変更されたチェックアウトによって発行されることもありません。SDK の保持処理中、進捗行は完了した通常ファイル数、シンボリックリンク数、および論理 MiB を最大でも 2 秒ごとに 1 回（および `verify` 時に 1 回）報告します。

SDK の監視には、ファイルシステム監視用の Xec Loader が使用されます。Omnitron 0.4.9 以降、監視対象のディレクトリおよび共有ファイルは Turbo タスクグラフに従い、変更にビルドが必要かどうかは Turbo の入力によって判断されます。ジェネレーターや共有設定を含め、ビルド入力は Turbo で宣言してください。サポートされていない監視ルートや境界のない監視ルートを指定すると、明示的なエラーが発生します。アトミック保存が検出され、変更は結合され、ビルド中に行われた編集はビルド後に処理されます。生成された出力やインストールされた依存関係によって再ビルドループがトリガーされることはありません。キャンセルするとウォッチャーが閉じられ、アクティブなビルドの完了を待ちます。
詳細は[ローカル SDK 開発とレジストリデプロイ](./releases.md#local-sdk-development-and-registry-deployments)を参照してください。

## プロジェクト管理 {#project-management}

*プロジェクト*とは、多数の名前付きスタックを持つ 1 つのリポジトリのことです。リポジトリを一度登録すると、サブディレクトリの設定がそのオーナーにスタックを提供します。構成および安全な統合については、[プロジェクトとスタック](./projects.md)を参照してください。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | リポジトリを一度だけ登録します |
| `omnitron project configuration list <project>` | 所有している設定ソースを一覧表示します |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | すべてのソーススタックをインポートします。オプションの `--registration` を指定すると古い名前空間を保持できます |
| `omnitron project configuration detach <project> <name>` | アプリケーションを再起動せずに、インポートされたソースをスタンドアロン登録として復元します |
| `omnitron project topology`（プロジェクトは任意、`--stack <name>`） | 設定された依存関係とカバレッジ警告を表示します。グローバルの `--json` をサポートします |
| `omnitron project list`（エイリアス `proj list`） | 登録済みのプロジェクトを一覧表示します |
| `omnitron project remove <name>` | 登録を解除します（ファイルは削除されません） |
| `omnitron project scan` | アプリのブートストラップをスキャンし、インフラストラクチャ要件を報告します |

エイリアス: `omnitron proj` は `omnitron project` と同じように動作します。

## スタック管理 {#stack-management}

*スタック*（stack）とは、プロジェクト内の名前付き環境（代表的な値: `dev`、`staging`、`prod`）のことです。
スタックは、デプロイおよびインフラストラクチャの適用範囲をプロジェクトのアプリケーションのサブセットに限定します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（エイリアス `stacks list`） | 全プロジェクトのすべてのスタックを表示します（`-p, --project` で絞り込み可能） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 新しいスタックを作成します（`-t, --type local\|remote\|cluster`、デフォルト `local`、`-a, --apps` はカンマ区切りの名前または `all`、デフォルト `all`） |
| `omnitron stack delete <project> <stack>` | スタックを削除します |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | スタック内のアプリケーションごとのステータスを表示します（オプションでリモートデプロイの確認待機も可能） |
| `omnitron stack progress <project> [stack]` | スタック、ノード、アプリケーションごとの最新のリモート転送観測（操作 ID および任意のリリース ID を含む）を表示します |
| `omnitron stack diagnose <project> <stack>` | 起動前の読み取り専用の前提条件チェックと計画された変更を表示します |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | [保持されたコンテナの観測](#revalidate-local)の管理者プレビューまたは確定を実行します（`--checkout-restart` は、チェックアウトゲートウェイ再起動リカバリ以前の旧ローカルバックエンドとの橋渡しを行います）。アプリケーションの停止・実行状態は検出時のまま維持されます。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | 保持されたコンテナを持つ稼働中のローカル作業ツリースタック上で、[ローカルゲートウェイ Lua リロード](#reload-local-gateway)の管理者プレビューまたは確定を実行します（`--revalidate` は Docker 再起動後のチェックを行います）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [アプリケーションを起動せずにコールドスタート後のローカルゲートウェイ変更をレビューします。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 設定されたストアから不足しているリリースを取得し、ターゲットのアッドミッションを確認して、ローカルまたはリモートスタックにアーカイブをステージングします |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | スタックを起動します。明示的なリリースは永続的なローカル選択となり、以降の起動でも再利用されます。`--infrastructure preserve` を指定した場合、`--add-application` / `--return-expansion` は単一アプリケーションの拡張を適用または取り消します。 |
| `omnitron stack start <project> <stack> --working-tree` | 停止中のローカルスタックを登録済みソースから起動し、リリース選択をクリアします。リリース専用スタックはこのオプションを拒否します。 |
| `omnitron stack resume <project> <stack>` | 確定済みクラスター停止内のノード上で保持されたリリースを再開します。部分的または未確定の結果は非ゼロで終了します。`--json` 出力で各ノードを確認してください。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | `--dry-run` で各ターゲットを検査します。デフォルトではボリュームを保持したままアプリケーションとコンテナを停止します。コンテナと所有権を保持したままアプリケーションを停止するには `--keep-infrastructure` を追加します。実行時には同じモードとダイジェストを使用してください。 |
| `omnitron stack runtime <project> <stack>` | ランタイムの詳細（コンテナ、ポート）を表示します |

アプリケーションのみのメンテナンス停止では、アプリケーションの自動再開も無効化され、
選択されたリリースが保持されます。バックエンドやオーナーが再起動しても自動的には再起動しないため、
明示的に `stack start` を使用してください。両方の停止モードは同じ権限、レビュー、
実行フェンス、およびノードごとのレシートを共有します。保持を確認できないレガシーなリモートノードは、
破壊的なフォールバックを受け取る代わりに準備段階でブロックされます。
[確定済みスタック停止](./projects.md#confirmed-stack-stops)を参照してください。

### ローカル Docker 再起動後 {#revalidate-local}

同じコンテナが再びヘルシーになったものの、観測された世代が変化した場合、
管理者は稼働中のバックエンドでその証跡をレビューできます。
これには、自身のインフラストラクチャを所有する登録済みローカルスタック、
保持された割り当て、および既存の preserve 起動承認が必要です。

```bash
omnitron --json stack revalidate sample dev
```

プレビューでプロジェクト、スタック、コンテナ ID、および変更点を比較してください。
確定するかどうかを決定する前に `data.launch` を確認してください。

| 変更内容 | `data.launch` | 確定の効果 |
| --- | --- | --- |
| 承認が依然として一致している | `unchanged` | 保存済みの起動承認が最新のまま維持されます。 |
| ネイティブ観測のみが異なる | `renew` | Omnitron はその観測を使用して承認を更新します。 |
| 新しい証跡から前回の起動を再現できない | `separate-review-required` | 監視システムは新しい観測を受け取ります。保存済みの起動は変更されません。 |

起動自体に個別のレビューが必要な場合は、
`omnitron stack start sample dev --infrastructure preserve --dry-run` で確認してください。

確定するには、正確な `data.digest` を
`omnitron stack revalidate sample dev --review <digest>` に渡します。これによりコンテナが再度検査されます。
置換されたコンテナ、または変更されたオーナー、設定、Ingress バインディングが存在すると
確定はブロックされます。どちらの手順でも、アプリケーションの起動、コンテナのプロビジョニング、
リリースの選択、マイグレーションの実行は行われません。

### ローカルゲートウェイ Lua モジュールのリロード {#reload-local-gateway}

保持されたゲートウェイコンテナを持つ、稼働中で独立所有されたローカル作業ツリースタック上では、
管理者はアプリケーションを停止したりコンテナを置換したりせずに、
異なる 2 つの 40 文字 Git コミット間で変更された単一の既存 `lua/*.lua` ファイル（モード `0644`）を
レビューしてリロードできます。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

プレビューはローカルの Git オブジェクトから両方のコミットを読み取り、HEAD、Git インデックス、
およびライブマウント済みファイルが `--to` と一致することを検証し、4 つの読み取り専用ゲートウェイマウント
（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`）を検証したうえで、
`operation: "reload"`（または、以前確定されたリロードがモニターによる整合待ちのみである場合は `"adopt"`）と
64 文字の SHA-256 `digest` を返します。`--review <digest>` で確定します:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

リロードは OpenResty の設定をテストし、`~/.omnitron/gateway-reloads/<container-id>/checkout.json` に
プライベートなインテントレシートを記録し、`HUP` シグナルを 1 回送信して、同じマスター配下で
置換ワーカーを待機し、`launch` が `renew` の場合にのみ保存済みの起動承認を更新します。
確定中に RPC 確認応答が失われた場合、CLI は `outcome: "unknown"` で非ゼロ終了し、
自動リトライは行いません。次の操作を行う前に、スタックを確認して再度プレビューを実行してください。

無効化されたローカルスタックの場合は、現在完了している `--keep-infrastructure` 停止に対して `--retained-stop <uuid>` を使用します（アクティブなインフラストラクチャモニターが動作していないコールドゲートウェイ停止では、`stack stop --keep-infrastructure --dry-run` で `coldGateway: true` が設定され、独立したインベントリ確認に加えて明示的な `--review <digest>` が必要となり、`retainedGatewaySha256` が記録されます）。`--revalidate` と `--retained-stop` は相互に排他的であり、`--retained-stop` は小文字の v4 UUID である必要があります。保持されているすべてのコンテナ ID、起動時刻、Lua ハッシュを確認してください。`--review <digest>` を追加する際は、同じコミットと停止 UUID を維持してください。プレビューおよび確定では `savedStart: null` および `launch: "separate-review-required"` が報告されます。アプリケーションは停止したままとなります。ゲートウェイレシートは SDK、バックアップ、またはデータベースマイグレーションを認可するものではありません。

### インフラストラクチャを保持した再起動 {#restart-with-preserved-infrastructure}

保持されたリリースについては、実行前に保持起動（preservation start）を確認してください:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

レビュー済みの停止後、その正確な起動に対して返されたダイジェストを使用します:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保持起動では、リリースのアッドミッションとネイティブインフラストラクチャの証跡を再確認します。
プロビジョニング、セットアップ、マイグレーション、静的ファイルのアップロード、環境プロビジョニングはスキップされ、
不一致がある場合は起動が拒否されます。ランタイムやインストール済みパスの変更により、
以前のダイジェストが無効になり、再レビューが必要になる場合があります。

`stack stop --keep-infrastructure` は保持ポリシーを永続的に選択します。通常の起動や自動起動が、
それを暗黙的に整合処理（reconciliation）へ置き換えることはできません。明示的な
`--infrastructure reconcile` は、個別にレビューされるプロビジョニング、セットアップ、およびマイグレーション操作です。
責任境界については[インフラストラクチャの所有権](./infrastructure.md#infrastructure-ownership)を参照してください。

初回起動前、または環境を変更した後:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

同じレポートが Console の **Stacks → Diagnose** にも表示されます。JSON には
`checkedAt`、`durationMs`、`status`、構造化された `checks`、および明示的な `deferred` カバレッジが含まれます。
終了コード `0` は前提条件チェックに合格したことを意味し（計画された作成やダウンロードを伴う場合があります）、
`1` はブロッカーが見つかったこと、`2` は証跡が不完全またはリクエストが失敗したことを意味します。
前提条件チェックの成功は、データベースマイグレーションやアプリケーションの起動を保証するものではありません。
プロビジョニングやマイグレーションは実行されません。

ローカル Docker チェックには、宣言されたコンテナ所有権、仕様変更、ヘルス、
イメージおよび名前付きボリュームの可用性、バインドマウント、ホストポートの競合が含まれます。
リモートターゲットホストのチェックは明示的に不完全なままとなっており、`infra inspect` および
`node check` が補完的な証跡を提供します。プロジェクト設定はデーモンが読み込んでいる設定であるため、
プロジェクト設定ファイルを編集した後は再読み込みしてください。

### 停止中のスタックをレビュー済みノードへ移動する {#move-a-stopped-stack}

| コマンド | 確立する内容 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 適格なビルドマシン上でポータブルなデプロイ宣言を取得します。 |
| `omnitron stack review-host-bindings <project> <stack>` | リリースおよび受け取り先のパブリックホスト設定とユニットダイジェストを読み取ります。 |
| `omnitron host-config attest <profile>` および `omnitron host-config receive <ticket>` | インストール済みのプライベート設定を証明し、Linux 受け取り先での短命なパッシブインストールを認可します。 |
| `omnitron stack install-host-configs <project> <stack>` | 受け取り先のチケットを使用して、レビュー済みのホスト設定をインストールします。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 標準入力から読み取ったソルト付きフィンガープリントを使用して、発行済みの Monero メインネットサブアドレスをウォレットと照合します。 |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 停止中のスタックのリリースと受け取り先をレビューします。返されたダイジェストを `--review` に渡すと、その配置が記録されます（起動の確定は `stack confirm-start --journal-run <ids...>` で行います）。 |

配置の決定によって移動先が特定されます。起動後はランタイムのヘルスおよびアプリケーションデータを確認してください。[リリースライフサイクル](./releases.md)

## アプリのライフサイクル {#app-lifecycle}

`omnitron watch` は 1 つのアプリケーションに対するソース監視を制御します。登録状態を確認するには `omnitron watch status <app>`（登録が存在する場合は `Source build <state> · attempt <N> · accepted <N|none>` が出力されます）、プロセスの実行中に監視を一時停止するには `omnitron watch suspend <app>`、今後の変更に備えてその登録を復元するには `omnitron watch resume <app> <receipt>` を使用します。

これらのコマンドは `[app]` 引数を受け取ります。アプリを指定しない場合は、管理対象となる**すべて**のアプリに対して実行されます。

`start`、`stop`、`restart` はテキスト出力のみを行い、アクションを開始する前に `--json` および `OMNITRON_OUTPUT=json` を拒否します。実行後のアプリケーション状態を構造化された形式で観測するには `omnitron list --json` を使用してください。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron start [app]` | 実行中のデーモン経由で指定されたアプリを起動します。フリート全体を対象とした起動では、停止中のデーモンも起動できます。 |
| `omnitron stop [app] [-f]` | 選択したアプリケーションを停止します。強制停止を要求するには `--force` を渡します。 |
| `omnitron restart [app]` | 停止 + 起動 |
| `omnitron reload [app]` | 指定されたブートストラップアプリケーションの監視対象子プロセスを順次リロードします。最初の子プロセスの失敗、アイデンティティの変更、または 30 秒のヘルスタイムアウトで停止します。クラシックアプリケーションは再起動します。現在の一括コマンドはフルリスタートを呼び出します。 |

リクエストを 1 つのプロセスグループに限定するには、`omnitron start project/test/api` や `omnitron stop project/test/api` のような完全なアプリケーション名を使用します。既存のアプリケーションは、プロジェクトのリロード後も含めて、登録済みの起動定義を使用します。2 つのスタックで共有されている短い名前の場合、オペレーターは完全な名前を選択する必要があります。登録済みハンドルが見つからない場合、start および restart は一致するプロジェクトおよびスタックからの宣言を受け入れます。名前付きの start がデーモンに到達できない場合、エラーで終了します。`omnitron up` でデーモンを起動すると、設定されたスタックも起動できます。管理対象のすべてのアプリケーションを対象にするには `omnitron stop all` を使用します。これらの操作には応答可能なデーモンが必要です。デーモン利用不可のメッセージや接続の切断が発生した場合は、闇雲に再試行するのではなく、必ず `omnitron list --json` で観測されたアプリケーション状態を確認してください。デーモンを明示的にシャットダウンするには `omnitron down` を使用します。

名前を指定した `stop` は現在のプロセスグループを制御するものであり、有効化されたスタックにアプリケーションの除外を永続化するわけでは**ありません**。その後のスタック起動やブートリカバリによって、そのアプリケーションが再び起動されることがあります。停止の成功レシートを、置き換え用にポートやワークロードのアイデンティティが利用可能なままであることの保証として使用しないでください。`stack stop` は**スタック全体**に対する永続的な意図を記録するものであり、兄弟プロセスをアクティブのまま維持しながら 1 つのアプリケーションだけを除外する代替手段ではありません。[スコープ付きオーナー契約](./backend-handoff.md#owner-compatibility)はより低レベルのフェンスを提供しますが、公開されているアプリケーション単位のライフサイクルではその保証はまだ公開されていません。

## 情報 {#information}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron list`（エイリアス `ls`） | アプリごとに 1 行、続いてトポロジプロセスごとに 1 行を表示します |
| `omnitron status` | デーモン全体の概要（アプリ、稼働時間、リーダー、インフラ） |
| `omnitron config [--json]` | 解決済みのエコシステム設定を出力します |
| `omnitron init [--force]` | 現在のディレクトリにスターターを書き込みます。既存の設定を上書きするには、確認または明示的な `--force` が必要です。 |
| `omnitron init --existing --check` | 既存のパッケージまたはワークスペースに対するフレームワーク宣言と設定をプレビューします。 |
| `omnitron init --existing` | 登録用の空のアプリケーションおよびスタック設定を書き込みます。 |

Ctrl+C で上書きプロンプトをキャンセルすると、既存の設定が保持され、ステータス `130` で終了します。非対話形式での置き換えには `--force` が必要です。Omnitron 0.4.15 以降では、`--automation`、`--database`、`--service` によって新しい[プロジェクトスターター](./projects.md#choose-a-project)の独立した機能を選択できます。既存のワークスペースについては、[登録ウォークスルー](./projects.md#bring-an-existing-project)に従ってください。

**`omnitron list` の子行の読み方。** インデントされた各行はアプリのプロセストポロジにおける 1 つのエントリであり、そのうちの 2 つの列は単一の数値だけでは表せない情報を示しています。

プールエントリ（`instances > 1` を宣言しているもの）は複数のプロセスを実行し、行にはそのうちの 1 つの PID が出力されるため、稼働中のワーカー数も `transform (worker) ×2` のように出力されます。この数がトポロジの宣言から乖離している場合、`×1/2` のように黄色で表示されます。`doctor` も同じ乖離を検出結果として報告します。

その行の再起動回数を計測するものがない場合、`RST` には `0` ではなく `-` が表示されます。スーパーバイザーは子プロセスごとに再起動回数を保持しますが、プールはスーパーバイザーの子プロセスではないため、プールの行については追跡されていないというのが正確な状態になります。`0` にすると、「一度も再起動されていない」ことと「計測されていない」ことの区別がつかなくなってしまいます。

`UPTIME` は、その行に出力されている PID のプロセスの稼働時間であり、アプリ全体の稼働時間ではありません。1 週間稼働しているアプリ配下で 1 時間前に再起動された子プロセスの場合、1 時間と表示されます。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

このコマンドは、Console の **System** と同じ境界付きコレクターを使用します。名前付きノードは認証済みメッシュ経由でクエリされます。JSON には、ターゲット、収集タイミング、完全性、および完全なスナップショットが含まれます。コレクター単位の失敗を確認するには `snapshot.unanswered` を調べてください。終了コード 1 は、利用不可、古い、または部分的な読み取り、あるいはホストクロックが進みすぎていることを示します。その場合でも、JSON には成功したすべての測定値が含まれます。

スタックの起動でも、その結果が JSON で公開されます。`outcome: "confirmed"` になるには、スタックが実行中であり、報告されたすべてのアプリケーションがオンラインで、不足しているインフラやノードがないことが必要です。部分的な応答には影響を受けるリソースが含まれ、終了コード 1 が設定されます。トランスポートのタイムアウトが発生すると、結果は未確認のままになります。リクエストを繰り返す前に、スタックとデプロイ履歴を確認してください。

## モニタリング {#monitoring}

常駐モードでは、独立したオーナーサービスとバックエンドガーディアンサービスを使用します。準備、クラッシュリカバリ、システムスコープ、オーナー障害の境界については、[バックエンドの置き換え](./backend-handoff.md#independent-os-supervision)を参照してください。

### `omnitron logs [app]` {#omnitron-logs-app}

ログを末尾から追跡表示します。デーモン自身のログを読む場合は `[app]` を省略します。

| オプション | 効果 |
| ------ | ------ |
| `-f, --follow` | 新しいエントリをストリーミングします |
| `-n, --lines <N>` | 最新の N 件のエントリを表示します（デフォルトは `50`） |
| `-l, --level <lvl>` | `trace`、`debug`、`info`、`warn`、`error`、または `fatal` の最小重大度を指定します。完全一致には `unknown` またはアプリケーション定義のレベルを使用します。 |
| `-g, --grep <pattern>` | メッセージの正規表現でフィルタリングします |
| `--file` | ログファイルから読み取ります（デーモンがオフラインの場合は自動フォールバック） |
| `--status` | ローカルキャプチャ、永続キュー、およびデータベースコミットのステータスを表示します |
| `--node <name-or-id>` | 登録済みの 1 つのリモートノードからレプリケートされたレコードを読み取ります。ローカルファイルにはフォールバックしません |

本番環境の診断には完全なアプリケーションハンドルを使用してください：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` はレジストリを通じてノード名または一意の ID プレフィックスを解決し、Console と同じ `OmnitronLogs.streamLogs` コントラクトを使用します。`--node` と `--file` は相互に排他的です。ローカルマシンの場合は `--node` を省略します。JSON 出力にはソースとノードが記録されます。結果が空であっても、リクエストが発生しなかったことの証明にはなりません。

### `omnitron monit` {#omnitron-monit}

プロセスごとのリアルタイムな状態、CPU、RSS メモリ、再起動回数を表示する対話型ターミナルダッシュボードです。終了するには `q` を押します。`--json` は拒否されます。

### `omnitron health [app]` {#omnitron-health-app}

`titan-health` インジケーターによるデーモンおよびアプリケーションの複合ヘルスレポートです。デーモン全体のサマリーを表示する場合は `[app]` を省略します。`--json` をサポートしており、全体のステータスが degraded または unhealthy の場合は 0 以外の終了コードで終了します。

### `omnitron metrics [app]` {#omnitron-metrics-app}

現在の CPU、メモリ、レイテンシ、RPC カウンター、およびメトリクスストレージの確認状態（`storage.status`）のスナップショットです。`--json` をサポートしています。

| オプション | 効果 |
| --- | --- |
| `--local-postgres-waits` | ローカルのコントロールプレーン PostgreSQL プロファイルを使用して、集計された待機イベント、テーブルカウンター、データベース全体の `databaseBytes`、リレーションサイズ（`metrics_samples`、`logs`、`sync_ingested`）、および `metrics_samples` のインデックスサイズ／スキャン回数を調査します |

### `omnitron telemetry reset` {#telemetry-reset}

管理者は CLI または Console でメトリクスと運用ログを個別にリセットできます。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理者は `--dry-run`（デフォルト）を使用して、選択した履歴のサイズをプレビューできます。`--scope` には `metrics`、`logs`、または `both` を指定できます。`--review` と `--receipt` には小文字の v4 UUID が必要であり、互いに組み合わせたり、`--dry-run` と組み合わせたりすることはできません。重複した `--scope`、`--review`、または `--receipt` フラグや余分な位置引数は拒否されます。リセットを実行すると、コントローラーの PostgreSQL データベース（`public.metrics_samples` および／または `public.logs`）内のすべてのアプリケーションについて、同期されたコピーを含めてその履歴が完全に削除されます。監査レコード、同期レシート、ログファイル、バックアップ、およびリモートデータベースはそのまま残ります。リセット後に、キューに入っていたエントリや新しいエントリが表示されることがあります。

2 分以内に、同じセッションおよび同じスコープで `--review <uuid>` を使って 1 回だけ確認を行います。開始前の検証に失敗した場合は `outcome: "not-started"` が報告されます。確認レスポンスが失われた場合、CLI はステータス `1` で終了し、`{ scope, outcome: "unknown", receiptCommand }` を返します。リセットを繰り返すのではなく、同じスコープで `--receipt <uuid>` を確認してください。

### `omnitron health-check [app]` {#omnitron-health-check-app}

アプリケーションが報告するヘルス状態、宣言されたレディネス、および HTTP/TCP の可用性をチェックします。プロセスが生存していることや HTTP 200 が返ることは、失敗したアプリケーションチェックの結果を上書きできません。アプリ名を省略すると、すべてのローカルアプリケーションと宣言されたスタックインフラが含まれます。

同じ構造化レポートを取得するには `omnitron --json health-check [app]` を使用します。人間向け出力モードと JSON モードのいずれも、いずれかのチェックが degraded または unhealthy の場合はステータス 1 で終了します。JSON 出力には、個々のチェックとその理由が保持されます。

### `omnitron discover` {#omnitron-discover}

`OmnitronDiscovery.scanAll` を通じてローカルの Docker コンテナと登録済みの SSH ホストをスキャンし、レジストリでまだ追跡されていない Omnitron 管理下のプロセスやコンテナを検出します。既存のフリートを取り込む際に役立ちます。

## スケーリング {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

実行中のブートストラップアプリケーションで宣言された 1 つのプロセスプールのサイズを変更します。プロセス名は必須です。クラシックアプリケーションおよびシングルトンプロセスはサイズ変更できません。カウントは正の安全な整数（safe integer）である必要があります。固定プールでは、1 から設定された `maxInstances`（最大値が設定されていない場合は宣言されたサイズ）までを指定できます。自動プールでは、宣言された初期サイズが最小値として維持され、最大値には設定された値、または省略された場合は初期サイズの 4 倍が使用されます。

これにより、再起動するまでの実行時メンバーシップが変更されます。アプリケーション設定を書き換えることはなく、再起動すると宣言されたサイズに戻り、自動スケーリングも引き続き有効です。結果には、選択したプールの観測されたカウントが報告されます。エージェント向けには、`omnitron --json scale <app> <count> --process <name>` がリクエスト、観測結果、および `lifetime: "until-restart"` を返します。送信されたリクエストがタイムアウトした場合や結果が不明な場合は、再試行する前にそのプールを確認してください。

オーナーは `processPoolResize@1` をアドバタイズしている必要があります。古いオーナーはアプリケーションを変更せずにリクエストを拒否します。バックエンドのみを更新しても、実行中のオーナーにこの機能は追加されません。

## 診断 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

インストール全体を一度にスキャンし、問題を特定する根拠と修正コマンドを報告します。

スキーマが失われたデーモンであっても RPC には問題なく応答できるため、このコマンドはデーモン経由ではなくデータベースを直接読み取ります。

**検査対象。** 各検出結果の `id` は発生元の領域名で始まるため、この表は出力で使用される一覧と一致します。

| 領域 | 確認内容 |
| ---- | -------- |
| `daemon` | 応答の有無、応答速度、最近再起動したかどうか、メトリクスを集計しているかどうか |
| `app` | 管理対象アプリとそのサブプロセス、および申告しているポートと実際に応答しているポートの整合性 |
| `disk` | インスタンスのファイルシステムの空き容量、および Linux RAID または NVMe の健全性。[ストレージアラートの調査](./diagnostics.md#host-storage-health)を参照してください。 |
| `infra` | インフラストラクチャコンテナ、ネイティブプローブの鮮度（`infra.health-probe`）、ストレージ／MinIO の容量マージンとジョブポリシーの網羅性（`infra.minio-capacity`、`infra.storage-reserve`、`infra.storage-job`、`infra.volume-capacity`、`infra.volume-comparison`）、公開ポート、およびスタックから切り離されたコンテナ |
| `db` | 到達可能性、デーモンが必要とするテーブル、未適用のマイグレーション、および `public.logs` と `public.metrics_samples` のテーブルサイズ／肥大化（最古行の経過時間と、`omnitron telemetry reset --scope <metrics\|logs> --dry-run` のプレビュー案内を含む） |
| `build` | ビルド出力より新しいソース、一度もビルドされていないソース、および実行中のビルドより古いデーモン |
| `webapp` | コンソールが配信されているかどうか、およびそのプロキシがデーモンに到達できるかどうか |
| `logs` | その日のエラーの大部分を占める単一メッセージ、単一メッセージではないものの繰り返しが大半を占める状態、二重保存された行、無制限にリトライされている操作 |
| `alerts` | 式が発火する可能性のない有効なアラートルール |
| `metrics` | CPU またはメモリの計測値がまったく届いているかどうか |
| `project` | 登録済みのすべてのプロジェクトの設定（デーモンからではなくファイルから直接読み取り） |
| `auth` | 認証情報なしで応答する RPC メソッド、およびこのホストの外部からデーモンに到達できるかどうか |
| `doctor` | チェック自体が失敗した項目（欠落が黙殺されないようにするため） |

| オプション | 効果 |
| ---------- | ---- |
| `--json` | 機械可読な出力（後述） |
| `--volumes-only` | マウントされたボリュームをオンデマンドで検査します（ソケットフィンガープリント、デバイス、ファイルシステム ID ごとにグループ化し、`capacityVaries` を検出） |
| `--compare-volumes <file>` | 現在マウントされているボリュームの観測結果を、保存済みの `--volumes-only` JSON スナップショットと比較します |
| `--storage-job <file>` | ローカルの `StorageJobPolicy` JSON（`<= 128 KiB`、呼び出し元所有、リンク／グループ／その他による書き込み権限なし、`--compare-volumes` とは排他）を、領域の予約や書き込み検証を行わずに `OmnitronInfra.observeStorage()` に対してチェックします（`data.jobCoverage`、`writeVerified: false`、網羅が不完全な場合は `infra.storage-job` を検出） |

重大度が `error` の検出結果が 1 件でもある場合、終了コードは `1` になるため、CI ゲートとして機能します。

**「問題が見つかりませんでした」の意味。** 実行できなかったチェックは、実行して問題が見つからなかったチェックとは別に報告されます。

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

到達できないデータベースがあると 5 つのチェックが同時に実行不能になり、応答しないデーモンがあると 7 つのチェックが実行不能になります。このセクションがなければ、サイレントな欠落（チェック未実施）とクリーンな結果（問題なし）が同じ出力になってしまい、運用者を正反対の判断に導いてしまいます。

`--json` では、この区別は次の 2 つのフィールドで表されます。

```json
{
  "ok": false,
  "complete": false,
  "worst": "error",
  "findings": [ { "id": "db.unreachable", "severity": "error", "title": "…",
                  "evidence": ["…"], "remedy": "…" } ],
  "skipped":  [ { "id": "logs.*", "reason": "not checked: … — the database stopped answering" } ]
}
```

`ok` は「何も検出されなかった」ことを意味し、`complete` は「すべてが検査された」ことを意味します。`ok` だけを読むゲートでは、健全なインストールと未検査のインストールを区別できません。

検出結果には、`db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` などの安定した `id` が付与されます。`skipped` のエントリには、そのチェックが報告するはずだった ID、または複数の項目を報告するチェックの場合は `prefix.*` が記載されます。

`project.config-unloadable` は必要になる前に知っておく価値があります。デーモンは、アプリなしで起動するのではなく、読み込めない設定に対して起動自体を拒否します。したがって、この検出結果は、そのプロジェクトのディレクトリで `omnitron up` が失敗したときに伝えられる内容と同じです。数時間前に読み込んだ設定を保持しているデーモンは、それ以降にファイルが編集されたかどうかを把握できないため、このチェックはデーモンに問い合わせるのではなくファイルを直接読み取ります。

### `omnitron storage roots` {#omnitron-storage-roots}

オプションのコントローラーストレージ一括予約用のインスタンスローカルなファイルシステム識別子（`device` + `inode`）をプレビューまたは保存します（`OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT`、`OMNITRON_STORAGE_SCRATCH_ROOT` で初期設定可能）。

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

ネイティブのローカルホストを直接対象にする場合は `--native` を追加します。仮想ルートが設定された管理対象マスターデーモンでは、これらのルートにより[コントローラーメトリクスのリザーブ保護](./observability.md#virtual-host-reserve-protection)も有効になります。[ストレージルートと一括予約](./infrastructure.md#storage-roots-and-batch-reservations)を参照してください。

### `omnitron inspect <app>` {#omnitron-inspect-app}

アプリの詳細な診断（公開されているサービス、メモリの内訳、保留中のリクエストなど）を行います。

| オプション | 効果 |
| ---------- | ---- |
| `--graph` | メモリ／サービスの代わりにライブ DI 依存関係グラフを描画します |
| `--format <mermaid|dot|json>` | グラフの形式（デフォルトは `mermaid`） |
| `--focus <token>` | グラフを 1 つのトークンとその閉包に限定します |
| `--direction <ancestors|descendants|both>` | 閉包の方向（デフォルトは `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

管理対象アプリの RPC メソッドを呼び出します。

```bash
omnitron exec api users findById u_42
```

引数は JSON の形式に見える場合は JSON として解析され、それ以外の場合は文字列として扱われます。

### `omnitron env <app>` {#omnitron-env-app}

（プロジェクト、スタック、アプリごとのオーバーライドをマージした後の）アプリケーションの解決済み環境変数を表示します。シークレット値はデフォルトで伏せ字になります。`--json` に対応しています。

| オプション | 効果 |
| ---------- | ---- |
| `--reveal` | シークレット値を平文で表示します（`admin` 専用、`OmnitronDaemon.revealEnv` を呼び出して監査証跡にエントリを記録します） |

## リモートデーモン {#remote-daemons}

ローカルノードとリモートノードの両方に、同じ[ロールとプロセスの確認](#check-a-running-node)を使用できます。

| コマンド | 効果 |
| -------- | ---- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | リモートを登録します（デフォルトポート `9700`） |
| `omnitron remote remove <alias>` | 登録を解除します |
| `omnitron remote list` | 登録済みのリモートを一覧表示します |
| `omnitron remote status <alias\|uuid> [--health]` | エイリアスまたは登録済みの正確なノード UUID を指定して、実行中のロール、オーナー観測情報、アプリケーションプロセスを検査します（`--health` を渡すと、限定された障害コードとともに現在のデーモン／アプリの健全性を含めます） |

## フリート操作 {#fleet-operations}

すべてのリモート（およびローカルデーモン）にまたがって集約します。

| コマンド | 効果 |
| -------- | ---- |
| `omnitron fleet status` | フリート全体のステータス |
| `omnitron fleet health` | フリート全体の健全性 |
| `omnitron fleet metrics` | フリート全体で集約されたメトリクス |
| `omnitron fleet list` | ハートビートの鮮度と有効な配置保留（placement-hold）リビジョンとともにフリートメンバーを一覧表示します |
| `omnitron fleet drain <member-id> [--apply]` | 特定エンドポイントへの配置保留をプレビュー（デフォルト）または設定します。実行中のプロセスは稼働し続けます |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | メンバーのハートビートが最新（`<= 30s`）でリビジョンが一致する場合に、配置保留をプレビューまたは解除します |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | オフラインメンバーの配置保留をプレビューまたは解除し、オフラインとしてマークします（`admin`） |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | 固定されたリクエストおよびレシートのバイト列に対して、以前に公開されたローカル静的アセットプールを検証します |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | ワークロードを停止せずに、ダイレクト Linux システムトランジションと保存済みのロールバック起動プレビューを観測します |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Linux システムトランジションを実行または検査します（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`observe-external`、`status`）。未試行の schema-5 プラン上で独立して完了したダイレクトインストールを照合する場合、`observe-external` にはホストの受理済み `runtime update status --journal` レシートダイジェストからの `--review <sha256>` が必要です |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | 置き換えを開始せずに、独立した検証済みオペレーターを介して未確認のダイレクト Linux 準備を封印（seal）します |
| `omnitron fleet rollout system-revalidate <review\|apply\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> --seal-review <sha256> --renewal-inbox <uuid> --renewal-manifest <sha256> --renewal-recipient <sha256> [--revalidation-review <sha256>]` | 独立した更新オペレーターを介して、封印された保持スタック起動選択の単回限りの更新をレビュー、1 回限り適用、または観測します |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | 独立したインストール済みインスペクターを使用して、未解決のパッシブレシーバーインストールを完了または検査します |
| `omnitron fleet rollout user-enrollment <file>` | `userDeploymentPolicy` を構築する前に、登録済みの Linux ユーザーマネージャーを読み取り専用で検査します |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | アクティブ化せずに、レビュー済みの Linux ユーザーマネージャーオペレーターアーカイブを配置または検査します |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | 登録済みの Linux ユーザーマネージャーを観測し、別途承認するためのプランを返します |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | 適用せずに、レビュー済みのユーザーマネージャープランを登録済みの受信者に配信します |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | 承認済みの正確なユーザーマネージャーコマンドを 1 回実行（`execute`）または観測（`observe`）します |

登録済みの Linux システムについては、[配信とトランジション](./cluster.md#linux-system-delivery)の手順に従ってください。
アプリケーションアセットについては、[ゲートウェイのステージングと公開](./releases.md#prepare-gateway)を参照してください。

## クラスター（リーダー選出） {#cluster-leader-election}

| コマンド | 効果 |
| -------- | ---- |
| `omnitron cluster status` | 確認済みの権限、理由、リース鮮度、エポック、および受信者フェンシング操作。`--json` に対応しています |
| `omnitron cluster step-down` | 管理者として現在のリースを解放します |

クラスター操作には、デーモン設定で `cluster.enabled: true` を指定する必要があります。

## シークレット（保存時の暗号化） {#secrets-encrypted-at-rest}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron secret set <key>` | 非表示の端末入力または標準入力（stdin）を使用してシークレットを保存する |
| `omnitron secret set <key> --stdin` | 自動化向けの明示的な標準入力（stdin）指定 |
| `omnitron secret get <key>` | 復号されたシークレットを読み取る |
| `omnitron secret list` | すべてのキーを一覧表示する（値は非表示） |
| `omnitron secret delete <key>` | シークレットを削除する |
| `omnitron secret sync-probe-netrc <name> --key <key>` | [制限付き JSON-RPC ヘルスチェック](./infrastructure.md#bounded-jsonrpc-probes) 用に、1 つのボールト JSON シークレット `{ "user", "password" }` から `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（`0700` ディレクトリ内の `0600`）をアトミックに実体化またはローテーションする |

`secret sync-probe-netrc` は選択されたアクティブなローカルコントローラーに接続し、ボールトの読み取りを 1 回実行して、`<name>`（`^[a-z0-9][a-z0-9_-]{0,62}$`）および印字可能な ASCII 認証情報トークン（`user` 内の `"`、`#`、`\`、`:` は拒否）を検証します。その後、`0700` の `.{name}.pending` ステージングディレクトリを介して同時書き込みを直列化し、ファイルと親ディレクトリに対して `fsync` を実行した上で、`health.netrc` を所定の場所へアトミックにリネームします。シンボリックリンク、ハードリンク、管理対象外のファイル、不正なモードや UID、4096 バイトを超えるサイズは拒否されます。書き込みが中断された場合は `.{name}.pending` が残り、オペレーターが終了を確認してステージングをクリアするまで新しい同期がブロックされます。ファイルを直接バインドするのではなく、親ディレクトリをコンテナに読み取り専用でマウントしてください。

デーモンは暗号化されたエンベロープを SQLite 状態ストアに保存します。以前の `~/.omnitron/secrets.enc` はレガシーな移行元です。実行中のデーモンがボールトへの書き込みを所有します。拒否された RPC 書き込みがファイルを変更する処理へフォールバックすることはありません。

値を省略すると端末上でエコーバックなしに入力できます。あるいは、安全なソースから標準入力（stdin）経由で渡してください。入力は最大 64 KiB で、末尾の LF または CRLF は 1 つ取り除かれます。空の入力や、位置引数と `--stdin` の競合する入力元は拒否されます。位置引数による値の指定も互換性のため残されていますが、シェル履歴やプロセス引数から値が露出する可能性があるため警告が出力されます。`secret get` は意図的に値を出力するため、その出力が必要な場合にのみ使用してください。

参照はプロジェクト設定内に記述してください（例：`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`）。参照を使うことで、値を受け取るアプリケーションを制限できます。ソースファイル、フロントエンドバンドル、コマンド引数に認証情報を含めないでください。保存時の暗号化を行っても、ボールトのパスフレーズ、状態バックアップ、ホストアカウントを保護する必要性がなくなるわけではありません。

リモートデプロイでは、コマンド引数に認証情報を埋め込むのではなく、Xec の SSH stdin チャネルを通じて解決済みの設定とマイグレーション環境を送信します。既存のデプロイリースは引き続きこれらの操作を保護します。ノード設定はコントローラーから独立してアプリケーションを再起動できるようプライベートファイル（0600）として実体化されますが、そのホストの管理者は読み取ることができます。マイグレーション出力には共通の診断用リダクター（伏せ字処理）が使用されますが、アプリケーション自体もシークレットの値を出力しないようにする必要があります。失敗または中断されたマイグレーションは自動的には再試行されません。再実行するかどうかを判断する前に台帳を確認してください。

## デプロイ {#deployment}

### プロジェクトのデプロイ — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` は、登録済みの単一ステップのデプロイパイプライン（`OMNITRON_DEPLOYMENT_TARGET` に対して検証されます — [デプロイレシートの検証](./releases.md#deployment-target) を参照）、またはネイティブのレビュー済みイミュータブルリリース置換のいずれかを実行します。

```bash
# Preview or run a registered project deployment workflow
omnitron deploy sample --stack prod --dry-run
omnitron deploy sample --stack prod --prepare --run-id <uuid>
omnitron deploy sample --stack prod --review <digest> --logs

# Prepare an issuer-built release for remote staging
omnitron deploy sample --stack prod --prepare \
  --build-run <id> --source <path> --release-root <path> [--file-transfer <id>]

# Native reviewed immutable release replacement (with optional additive-migration recovery pins)
omnitron deploy sample --stack prod --release <id> --dry-run
omnitron deploy sample --stack prod --release <id> --review <digest> \
  --wait-healthy 120 \
  [--recovery-release <id> --recovery-run <run-id> --recovery-probe <sha>]
```

ビルド済みリリースを `omnitron stack start <project> <stack> --release <id>` 経由で直接デプロイまたはロールバックすることもできます。以前のリリースへ戻す場合も、以前の ID を指定して同じレビュー済みワークフローを使用します。ローカルスタックについては、[ローカルスタックの固定](./releases.md#pin-a-local-stack) を参照してください。

`omnitron deploy app` および `omnitron rollback` は拒否コマンドとして残されています。以前のアプリ単位のパスでは要求されたバージョンのインストールも過去のアーティファクトの復元も行えなかったため、アプリケーションを変更せずにゼロ以外の終了コードで終了します。対応する RPC ミューテーションも同様に、データベースやプロセスを変更する前に拒否されます。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

アプリケーションのアーティファクトを配布や起動を行わずにビルドします。ソースコミット、マニフェスト、ゲートを含むリリースをビルドするには `omnitron release build` を使用してください。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

このマシン上のすべての Tor コンテナの Tor Onion サービスアドレスを表示するか、特定の `[project]` および `[stack]` に絞り込んで表示します。グローバルオプション `--json` をサポートしています。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## インフラストラクチャ {#infrastructure}

各アプリの `omnitronConfig.infrastructure` ごとにプロビジョニングされるインフラストラクチャコンテナ（Postgres / Redis / MinIO / カスタム）を管理します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron infra up` | すべてのインフラサービスをプロビジョニングして起動する |
| `omnitron infra down` | 現在のスタンドアロン設定が所有するコンテナを削除し、そのボリュームを保持する。レガシーな `--volumes` オプションは拒否される。 |
| `omnitron infra status [--stack <project>/<stack>]`（エイリアス `infra ps`） | このホストを検査するか、登録済みスタックを解決してそのローカルコンテナまたはノードごとのリモート観測結果を表示する。[インベントリの読み取り](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 1 つまたはすべてのインフラサービスのログを表示する |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | ローカルスタックの PostgreSQL シェルを開くか、SQL を 1 回実行する。コマンドはクライアントの終了ステータスを返す。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | ローカルスタックの Redis シェルを開くか、選択したデータベースで Redis コマンドを実行する。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | `--stack` 指定時は、登録済みスタック所有者（`OmnitronProject`）を通じてマイグレーションのレビュー（`--dry-run`）、実行（`--keep-infrastructure` でアプリ停止後に `--review` + `--request-id`）、または検査（`--status`）を行う。プログラムごとの台帳を伴う準備済みローカルリリースマイグレーションには `--release <id> --ledger <file>` を追加する。スタンドアロンエコシステムで `--stack` を指定しない場合は、ワークスペースの `pnpm run migrate` スクリプトを依存関係順に実行する。[データベースマイグレーション](./migrations.md#preview-and-diagnosis) を参照。 |
| `omnitron infra reset --yes` | 既存のボリュームを使用して所有コンテナを再作成する。 |

直接的なインフラストラクチャの変更にはスタンドアロンインストールが必要です。名前付きスタックを宣言しているプロジェクトでは、コンテナのプロビジョニングや削除にプロジェクトおよびスタックのライフサイクルを使用してください。登録済みノードにはクラスターライフサイクルプロトコルによるアドミッションが必要です。直接的なコンテナ操作では、削除前に所有権を検証し、観測された Docker ID を使用します。

## パイプライン（Xec 自動化） {#pipelines-xec-automation}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron pipeline check <file>` | JSON 定義とその依存関係グラフをオフラインで検証する |
| `omnitron pipeline list` | すべてのパイプラインを一覧表示する |
| `omnitron pipeline show <id>` | 1 つの定義と現在のリビジョンを検査する |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | JSON 定義を作成するか、同時編集を上書きすることなくレビュー済みリビジョンを置換する |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 実行せずに安定したレビュー済みリクエストを永続化する |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 準備済みリクエストを 1 回だけクレームして開始する |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 完了した作業を再実行せずにレビュー済みチェックポイントを続行する |
| `omnitron pipeline reconcile <runId>` | 新しい作業をディスパッチせずにリモート起動レシートを検査する |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 現在のリビジョンを読み取り、実行のために送信する |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | ステップ、試行回数、ステータス、ステップごとの `· remote command <unconfirmed\|completed>` 結果、`cancelling`/`cancelled`/`interrupted` 実行時のリモート作業に関する警告、保持された出力、およびオプションのシェルレシート検証を検査する |
| `omnitron pipeline cancel <runId>` | キャンセルを要求し、所有されている実行の完了を待機する（再試行前にリモート作業を確認するよう警告し、`status` を出力して `unconfirmed` ステップについて警告する。RPC 応答が失われたり失敗したりした場合は `getRunStatus` を読み取り、終了コード `1` で `{ runId, outcome: 'unconfirmed', observedStatus }` を出力する） |

すべてのパイプライン RPC メソッドには `admin` 権限が必要です。パラメーターはデータであり、ソースの置換ではありません。失敗、キャンセル、および中断された実行では、status コマンドの終了コードがゼロ以外になります。定義、制限、およびリカバリー動作については [Xec 自動化](./automation.md) を参照してください。

## バックアップ {#backups}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron backup create [database]` | 1つのデータベース、または引数なしの場合はローカルにプロビジョニングされたすべてのスタックデータベースをバックアップします |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 1つのバケットの現在のオブジェクト内容を取得します |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 1つのスタックのオニオンIDを取得します |
| `omnitron backup full` | このホスト上のスタックデータベース、宣言されたMinIOバケット、Torキー、およびデーモン状態を巡回して処理します |
| `omnitron backup list` | ID、スタック、ターゲット、およびバケットとともにバックアップを一覧表示します |
| `omnitron backup restore <id>` | 記録された元の場所へ復元します |
| `omnitron backup schedule <target> <cron>` | 1つのデータベース、`all` データベース、または `full` パスをスケジュールします |
| `omnitron backup schedules` | 設定済みのスケジュール、最新の結果、および次回実行を表示します |
| `omnitron backup unschedule <target>` | スケジュールを削除します |

定期的な `all` または `full` パスから1つのローカルデータベースを除外するには、そのスケジュールを所有するデーモン上で[スケジュール済みデータベースの除外](./configuration.md#scheduled-database-exclusions)を設定します。`omnitron backup schedules` は、手動バックアップのみに利用可能なデータベースを識別します。そのJSON出力には、読み込まれた `scheduledDatabaseExclusions` と各パスの `excludedDatabases` が含まれます。手動の `omnitron backup create catalog/dev/cache` を実行した場合は、引き続き選択されたデータベースが取得されます。

リソースバックアップには明示的なプロジェクトとスタックを指定してください。アプリケーションのライターが停止している間に保持されたインフラストラクチャも、引き続きアドレス指定可能です。デーモンはコンテナの所有権を検証し、その不変IDを使用します。アーカイブインデックスにはプロジェクト、スタック、およびバケットが記録されます。復元処理は別のスタックを選択するのではなく、利用できない元の場所を拒否します。元のメタデータを持たないレガシーアーカイブでは、適格なローカルターゲットが厳密に1つだけ存在する必要があります。レガシーオブジェクトアーカイブは `storage` バケットを参照します。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

作成と復元には管理者権限が必要です。CLIおよびConsoleクライアントは `OmnitronBackups` のNetronコントラクトを共有します。`createArtifactBackup` は `{ project, stack, kind: 'storage-objects', bucket }` または `{ project, stack, kind: 'tor-keys' }` を受け付けます。

`full` パスは、未宣言のバケットインベントリや失敗を含め、各ターゲットを個別に報告します。このパスは受信側のデーモン上でプロビジョニングされたリソースを対象とし、リモートデーモンへ自動的に接続することはありません。MinIOバケットのインベントリはスタックで宣言された `buckets` から取得されます。明示的なアーティファクト取得では、同じプロビジョニング済みサービス上の別のバケットを指定できます。

オブジェクトの内容は、制限付きの並列実行数で共有バックアップパイプラインを通じてストリーミングされます。各操作は専用の認証情報ディレクトリを所有し、認証情報がホストコマンドの引数に現れることはありません。スナップショットは転送およびアーカイブの検証が完了した後にのみ公開されます。コピー中のインベントリ変更、サポートされていないオブジェクト名、およびポータブルなファイルシステム上で衝突する名前は、明示的な失敗を引き起こします。

これらのオブジェクトアーカイブは現在のバイトデータのみを保持し、S3のバージョン履歴、ポリシー、オブジェクトメタデータ、タグは保持しません。フルパスはサービス横断のアトミックなスナップショットではありません。アプリケーションの整合性が必要な場合はライターを静止してください。復元ではアーカイブされたキーが上書きされ、その他のキーはそのまま残ります。また、既存のバケットが必要です。復元が中断された場合は、ライターを再開する前に復元先の整合性を調整してください。

データベースダンプは専用のステージングファイルを使用し、ローカルプロセス、圧縮、ファイル書き込み、および公開に対して単一の期限を使用します。デフォルトのデータベース転送バジェットは、ダンプまたは復元あたり30分です。[データベースバックアップポリシー](./configuration.md#database-backup-policy)の説明に従って各デーモン上で設定してください。保存先ファイルは排他的に作成され、既存のファイルが上書きされることはありません。公開の成功が確認応答される前に、ファイルの内容と親ディレクトリが同期されます。公開またはインデックス作成を確認できない場合は、完了した保存先ファイルが保持され、エラーメッセージにそのファイル名と不確実性の内容が示されます。操作を再試行する前に、そのパスとバックアップインデックスを確認してください。

過去の `.meta.json` レコードは、SQLiteインデックスが同一のIDとメタデータを永続的に確認した後にのみ削除されます。データベースエラー、レコードの競合、またはファイル削除の失敗が発生した場合は、後で再試行できるようにソースが保持されます。これはインデックスを保護するためのものであり、アーカイブがアプリケーションのデータを復元できることを検証するものではありません。

リクエストの失敗、部分的な取得、および空の取得パスは、ゼロ以外のCLI終了ステータスを返します。復元およびスケジュールの変更には肯定応答が必要です。読み取りコマンドは診断データの欠落と空のインデックスを区別し、バックアップやスケジュールが存在しない場合でもカバーされていないスタックを表示します。以前に失敗したスケジュールパスは、それ以外が正常なステータスクエリにおいても警告として残ります。

`omnitron backup schedules` は、スケジュールおよびその最新結果と並べて、有効なデータベース転送バジェットおよび `databaseFreshness`（`source: 'postgres-index'` であり、インベントリ登録されたローカルPostgreSQLデータベースを `withinSchedule`、`overdue`、`missing`、`unscheduled`、`excluded`、`unconfirmed` に分類し、さらに `omnitron backup list` にも含まれる `unreachableStacks` および `inventoryIncomplete` を含む）を報告します。`--json` も同じ診断データを返します。バジェットの期限切れは失敗した操作とみなされ、成功した部分バックアップには決してなりません。PostgreSQLの復元は個人の `psql` スタートアップファイルを無視し、最初のSQLエラーで停止します。SQLエラーもタイムアウトも、ターゲットにすでに適用されたステートメントをロールバックしません。復元は単一のトランザクションではありません。ライターを停止したままにし、再度復元するか別の方法で復旧するかを判断する前に、復元先を検査してください。

ローカルのDockerクライアントが終了しても、コンテナ内のコマンドが停止した証明にはなりません。パイプラインは終了を主張するのではなく、未解決のクリーンアップを報告します。データベースバジェットはこのデーモン上の各PostgreSQLダンプまたは復元に適用されます。S3転送およびTorアーカイブには個別の制限があります。データベースごとの上書き設定や、検証済みのコンテナ内exec終了処理は実装されていません。

### 単一操作の検査と調停 {#backup-operation-recovery}

**Omnitron 0.4.13から利用可能です。** これらのコマンドは、既存の `OmnitronBackups` 操作コントラクトを公開します。コントローラーと同じレシートを使用するため、CLI専用のジョブレジストリは存在しません。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` は未完了のバックアップおよび復元試行を一覧表示します。完全なUUIDを指定すると、終了履歴を含めてその試行を読み取ります。検査は読み取り専用です。キャンセルおよび調停には、管理者権限と検査時に確認した正確なリビジョンが必要です。古いリビジョンを指定した場合は、新しいリビジョンを取得してアクションを再実行することなく失敗します。

`reconcile` は同一の実行を監視するものであり、ダンプや復元を再実行することはありません。`cancel` はオーナーにその試行の停止を要求し、期限付きの確認応答を待機します。調停が成功しても**失敗**（failed）したバックアップが返される場合があります。これは実行の停止が確認されたことを意味し、アーカイブが作成されたことを意味するものではありません。未完了または不明な結果の場合は、ゼロ以外の終了コードと `BACKUP_OUTCOME_UNCONFIRMED` が返され、JSONエラー内に完全なレシートが含まれます。未レビューの試行はリソースの占有権を保持します。どちらのコマンドも、不完全なアーカイブを昇格させたり、作成が確認応答されていないコンテナIDを捏造したりすることはありません。

`982499fb` を含むビルドのバックエンドでは、期限切れとなったデータベース転送に `BACKUP_DEADLINE_EXCEEDED` コードが付与されます。対処する前にその `state` を確認してください。`failed` レシートは実行が終了したことを確認するものです。`unknown` レシートは期限が経過し、実行に依然として調停が必要であることを意味します。操作UUIDにより、レシートは転送フェーズおよびアーカイブバイト数を含むデーモン診断情報と関連付けられます。以前のビルドでレシートが `BACKUP_FAILED` のみを報告する場合は、対応するスケジュールパスまたはデーモンエラーを確認してください。

### 不明なバックアップのレビュー {#backup-unknown-review}

**Omnitron 0.4.13から利用可能です。** エグゼキューターの調停によってデータベースバックアップの結果を確定できない場合、管理者は `omnitron backup acknowledge` を使用して、古いバックアップが成功・失敗・停止のいずれであったかを主張することなく新しいバックアップを許可できます。

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

このコマンドは、認証済みのアクター、理由、タイムスタンプ、およびレビュー済みリビジョンを元のレシートに記録します。その状態は `unknown` のまま維持され、完了の証拠や認定済みアーカイブは存在しません。既存のアーカイブや未解決のステージングファイルはそのまま残ります。古い操作IDを再実行することはできません。**新しい**バックアップIDはそのデータベースの占有権を取得できますが、ネイティブ調停によって古い実行が停止済みまたは不在であることが確認されるまで、そのリソースに対する復元やその他の副作用は引き続きブロックされます。コントローラーがその試行をまだ所有している間、またはランタイムのハンドオフを準備している間は、レビューを拒否します。`backup operations` には、レビュー済みの不明な試行が引き続き表示されます。

終了ステータス0は、レビューがコミットされたことのみを確認するものです。応答が中断された場合は、新しいリビジョンで判断を繰り返すのではなく、元のレシートを検査してください。キャンセルおよび調停は、それぞれ独自の結果チェックを保持します。

このRPCより前のコントローラーの場合、`--offline` は同じ操作ジャーナルを使用します。これには、通常のライフサイクルを通じてすべての管理対象サービスが停止されていること、記録されたオーナーのクリーンなシャットダウンとネイティブプロセスの証跡があること、およびバックアップレビューをサポートするランタイムが選択されていることが必要です。このコマンド自体はサービスを**停止しません**。この手順を実行する前にメンテナンスウィンドウとロールバックを準備してください。対応したコントローラーであれば、通常のオンラインコマンドではシャットダウンは不要です。

レビューが一度記録されると、ランタイム選択、バックエンドの置き換え、および復旧処理は、その履歴と復元制限を保持できないコントローラーを拒否します。アプリケーションリリースや実行オーナーが以前のバージョンに戻る場合でも、ロールバック先には互換性のあるバックエンドを維持する必要があります。これはアドミッション上の決定であり、欠落した実行レシートの修復ではありません。

スケジュールはデーモンの再起動を跨いで永続化されますが、デーモンが停止している間は実行されません。アクティブな取得処理、復元、およびスケジュールされた保持処理はバックエンドのハンドオフをブロックします。ハンドオフの準備中はスケジュールの受付が一時停止され、ハンドオフが中止されると永続化されたスケジュールが再有効化されます。

Omnitron 0.4.9では、明示的な `OmnitronBackups.deleteBackup` 操作に対するフェンシングも行われます。アーカイブの削除は非同期で行われるため、大容量ファイルの削除によってRPCやハートビートが停止することはありません。1つのアーカイブに対する復元と削除は直列化されますが、独立したアーカイブ同士は互いに独立したままです。削除は、そのファイルとインデックスエントリが削除された後にのみ確認応答されます。失敗した場合は、再試行する前に報告されたIDを検査してください。インデックスに未完了のクリーンアップが残っている一方で、ファイルがすでに存在しない場合があります。一覧表示によってその削除が暗黙的に完了することはありません。

## Kubernetes {#kubernetes}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | KubernetesのPodを一覧表示します |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | デプロイメントをスケールします |

## ノード（インフラストラクチャマシン） {#nodes-infrastructure-machines}

フリート運用およびリモートデプロイのために、物理マシンまたは仮想マシンを登録します。`remote daemons` とは異なり、ノードはデーモンを実行している場合も実行していない場合もある SSH ターゲットです。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron node list`（エイリアス `ls`） | 登録済みノードと最後に観測された接続状態です。`--json` を指定すると `data.nodes` に完全な ID を返します。 |
| `omnitron node add ...` | ノードを登録します（下記のフラグを参照） |
| `omnitron node update <id> ...` | ノードを更新します |
| `omnitron node remove <id>`（エイリアス `rm`） | ノードを削除します |
| `omnitron node check [id]` | 接続チェックを行います（省略時はすべてのノードが対象） |
| `omnitron node ssh-keys` | `~/.ssh/` から利用可能な SSH 鍵を一覧表示します |
| `omnitron node reconcile <node>` | 過去の未検証メトリクスを検査します（管理者のみ） |
| `omnitron node alert-drill <node> [--reconnect]` | 登録済みの 1 つのワーカーから[マーク付きテストインシデント](./observability.md#alert-drill)をキューに入れて検証します。管理者権限が必要です。 |

フリート自動化には `omnitron --json node list` を使用します。各ノードには、完全な ID、エンドポイント、ランタイム、タグ、および最新のステータスが含まれます。ステータスが null の場合は、コントローラーがまだ観測を行っていないことを意味します。このコマンドは古いバージョンのコントローラーに対しても同じように動作します。

生の node-check 結果を解釈するブラウザーおよび CLI ツールでは、`@omnitron-dev/omnitron/node-check` から `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED` および `OmnitronCheck` / `OmnitronFinding` 型をインポートできます。これにより、すべての観測結果が `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` に分類されるため、SSH タイムアウトや不正な形式の出力が `not-installed` や `not-running` と誤認されることはありません。

SSH 鍵認証では、ノードレジストリにファイル参照または暗号化された秘密鍵が保持されます。ノードの読み取りまたは編集時には、インライン鍵に対して **Keep stored key** が表示されます。ノードのホスト、ポート、または SSH アカウントを変更する場合は、明示的な認証情報の選択が必要です。既存のインライン鍵は起動時にボールトへ移行されます。ボールトが利用できない場合、復旧のために元の認証情報が保持され、コントローラーは保留中の移行を報告します。

`node reconcile` は、`--restore` を指定しない限り読み取り専用です。元のタイムスタンプ、値、および正規化されたラベルを使用して、保持されているソースサンプルと PostgreSQL を比較します。一致するサンプルは再利用され、不足しているサンプルは Titan の永続ストレージトランザクションを通じて復元されます。ソースは、そのコミット後にのみ証明を受け入れます。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` のデフォルトは `1` で、`1..2000` の範囲を受け付けます。1 ページには最大 256 エントリおよび 2 MiB が含まれます。JSON 出力には、件数、未解決のソース行、および `continuation` オブジェクトが含まれます。その `after`、`through`、`epoch` を使用して、`--after`、`--through`、`--epoch` で処理を再開できます。確認応答に失敗した後は、同じカーソルで再試行してください。完了した修復を再度実行しても、新しいサンプルは作成されません。

ソースはリコンシリエーションプロトコルをサポートしている必要があります。未検証エントリがない古いノードは no-op として応答します。ギャップがある古いノードに対しては、互換性のあるアップデートまたはレビュー済みのメンテナンスワーカーを準備してください。このコマンドが暗黙的に SSH コードを実行することはありません。[過去のリコンシリエーション](./cluster.md#reconcile-historical-metric-receipts)を参照してください。

### `omnitron node add` のフラグ {#omnitron-node-add-flags}

| フラグ | 必須 | デフォルト |
| ---- | -------- | ------- |
| `--name <name>` | はい | — |
| `--host <host>` | はい | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key`（または `password`） |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | 非表示のターミナルプロンプト、またはパイプからの読み取り |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

`--ssh-secret-stdin` を指定すると、対話型ターミナルではマスクされたプロンプトが表示されます。**Enter** でパスワードまたは鍵のパスフレーズを送信し、**Ctrl+C** でノードを変更せずにキャンセルします。パイプは EOF まで読み取られ、末尾の 1 つの LF/CRLF は削除されますが、スペースは保持されます。入力は 64 KiB に制限されています。シークレットがコマンドライン引数として渡されることはありません。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

`node update` では、`--ssh-auth` で明示的に変更しない限り、シークレットはノードに登録されている認証方式に紐づきます。そのため、既存の鍵認証ノードでは、`--ssh-auth key` を再度指定しなくても鍵のパスフレーズを受け取ることができます。

## Webapp（コンソール UI） {#webapp-console-ui}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron webapp build` | React + Vite バンドルをビルドします |
| `omnitron webapp start [-f]` | コンソールを起動して自動起動を有効にします。`-f, --force` はこのインスタンスが所有するコンテナーを明示的に置き換えます |
| `omnitron webapp stop` | このインスタンスのコンソールを停止し、自動起動を無効にします |
| `omnitron webapp status` | コンテナーの状態と公開アドレスを読み取ります |
| `omnitron webapp open` | コンソールを開きます（必要に応じて自動起動設定を変更せずに一時的に起動します） |

Omnitron 0.4.13 では、CLI とデーモンに対して単一のコンソールライフサイクルが提供されます。起動時には、稼働中デーモンのローカル管理者ソケットと、その設定済みポートおよび公開ポリシーが使用されます。状態確認と停止は Docker を独立して検査するため、バックエンドに障害が発生してもコンソールの停止が妨げられることはありません。レビュー済みのランタイムアップデートがアクティブな場合、そのレシートが終了状態に達するまでコンソールの変更は保留されます。これらのローカルライフサイクル操作では、ネイティブの macOS/Linux ロックが使用されます。

5 つのコマンドはすべてグローバルの `--json` をサポートしています。build の出力には `distPath` と `durationMs` が含まれ、ビルダーのサブプロセス出力もキャプチャされます。start は観測された `running`、`healthy`、`port`、`url`、および `autoStart` を報告し、stop は `stopped` と `autoStart` を報告します。`autoStart` が null の場合は、更新対象の保存済みデーモン設定が存在しなかったことを意味します。open はシステムのブラウザーランチャーを待機し、`browserOpened` と、先にコンソールを起動したかどうかを報告します。

ライフサイクルエラーでは、`outcome: "not-started"`（たとえばデーモンが存在しない場合）、`"unknown"`（コンテナー操作が失敗し、部分的な変更が行われた可能性がある場合）、および `"applied"`（コンソールの操作は完了したが、システムブラウザーを開くなどの後続ステップが失敗した場合）が区別されます。applied という結果はロールバックではありません。再試行する前に `omnitron --json webapp status` で状態を確認してください。


## ナレッジベース（MCP） {#knowledge-base-mcp}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron kb mcp` | AI アシスタント向けの MCP stdio サーバーを起動します |
| `omnitron kb index [--full]` | ナレッジベースのインデックスを再作成します（`v0.4.49` では `--watch` がパーサーに受け入れられますが、ワンショットのインデックス再作成を実行して終了します） |
| `omnitron kb status` | KB インデックスの健全性と統計情報を表示します |
| `omnitron kb query <question>` | KB に対してクエリをテストします |

## 終了コード {#exit-codes}

| コード | 意味 |
| ---- | ------- |
| `0`  | 成功 |
| `1`  | 一般的な失敗（デーモン到達不能、認可/RPC エラー、設定エラー、ゲートまたはブロッカーの失敗） |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`、`migrate verify` のチェックサム不一致、`cluster status` での利用不可な `OmnitronCluster`、または不完全な `stack diagnose` / `release status` の証跡 |
| `130` | `Ctrl+C`（`SIGINT`）による中断 |

`--json` 出力と組み合わせることで、あらゆる CI パイプラインやエージェントパイプラインを制御するのに十分な情報が得られます。

## ヒント {#tips}

- **`omnitron --json status | jq ...`** — あらゆるスクリプト可能なチェックのために jq へパイプします。
- **`omnitron logs my-app -f --grep error`** — 注目すべきパターンに絞ってログを追跡します。
- **`omnitron exec my-app users findById '"u_42"'`** — 引数に引用符付きの JSON 文字列を渡している点に注意してください。
- **`up` の前の `omnitron status`** — すでに実行中のものを確認することで、誤って二重起動するのを防ぎます。
- **エージェントワークフローでは `omnitron --json`** — スタイル付き出力は安定していないため、決してパースしないでください。

## リリース {#releases}

`omnitron release` は、プロジェクトおよびランタイムのコミットからアーティファクトをビルドして検証します。`omnitron release build <project> --issuer <node> --run-id <id>` を呼び出すと、テストベースラインを解決する前に `--run-id` が検証されます（無効な ID または空の ID は `outcome: 'not-started'` および終了コード `1` で即座に失敗します）。ビルド、アテステーション、アーティファクトストアの転送および保持コマンドについては、[リリースと検証](./releases.md)を参照してください。

`omnitron release status <project>` を使用すると、最後に記録されたデプロイと並べて、現在のスタック状態、ノードの到達可能性、およびアプリケーション数を確認できます。`--json` も同じ証跡を返します。終了コード `2` は、未報告の現在のリリース ID を含む不完全な応答を示しており、「何もデプロイされていない」ものとして扱ってはなりません。`release list` と `show` はコントローラーのアーティファクトと監査履歴を説明するものであり、それらのアーティファクトが現在実行中であることを示すものではありません。

`omnitron release status <project> --inspect-installed` は、各スタックに保持されているアーカイブ、ブートストラップ、および報告されたフレームワークビルドに対する明示的な読み取り専用の検査を追加します。これによりアプリケーションが再起動されたり、起動証跡が変更されたりすることはありません。アーカイブの SHA-256 とバイト数によって一致するすべてのカタログリリースが識別され、変更、曖昧な一致、および利用できないノードバックエンドもそのまま表示されます。JSON では、これらの結果は検証済みの起動レシートや監査履歴とは別に `installed` に保持されます。ブートストラップの一致は部分的なチェックであり、インストール済みまたはロード済みのすべてのコードを証明するものではありません。この操作はビューアー権限で利用でき、ノード、アーカイブ、および時間の制限が適用されます。

## その他の運用コマンド {#additional-operational-commands}

| コマンド | 動作および主なオプション |
| --- | --- |
| `omnitron stack account <project> <stack>` | リモートスタック上でプロジェクトのアカウントツールを実行します。`--username` はアカウントを作成して生成されたパスワードをボールトに保存し、`--show` と `--census` はそれを検査します。`--remove` にはアカウント ID が必要です。ロールモデルおよびツール実装はプロジェクト側で提供されます。 |
| `omnitron stack maintenance <project> <stack> [action]` | デフォルトではゲートウェイのメンテナンスロックを直接照会します（コンテナーの環境変数を読み取ることなく、トランスポート、データチャネル、コマンド、JSON の各エラーを区別します）。`on --minutes 15` は期限付きのロックを設定し、`off` はそれを解除します（停止中のゲートウェイと失敗したコンテナー検査を区別します）。レビュー済みのユーザーペアメンテナンスアクション `review`、`hold`、`verify`、`release` を実行するには、`--user-hold <hex>` を `--json` とともに渡します（`--minutes` は指定不可で、スタックで選択されたリモートリリースと登録済み受信者に厳密に固定されます）。 |
| `omnitron remote restart <alias> <app>` | 登録済みのリモートデーモン上で指定されたアプリケーションを再起動します。 |
| `omnitron fleet rollout import <runtimes...>` | コントローラーアカウント配下でシール済み Linux ビルドを受け入れます。同一のインポートではイミュータブルなカタログエントリが再利用されます。 |
| `omnitron fleet rollout builds` | カタログのコミット、アーキテクチャ、Node バージョン、ダイジェストを一覧表示します。`--json` に対応しています。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | バッチを保存して適格性確認を開始します。`--stage` は一致するカタログビルドを配布します。`--apply` はすべてのノードが適格になった後にプランを送信します。`--wait` は適格性確認またはアクティベーションを追跡します。べき等な送信には `--request-id <uuid>` を使用してください。 |
| `omnitron fleet rollout apply <id>` | レビュー済みのマネージドバックエンド更新を計画された順序で開始します。 |
| `omnitron fleet rollout status [id]` | 保存されたプラン（`Selection revision at preflight <N>` / `preflightSelectionRevision` を含む）と各サーバーの結果を読み取ります。追跡するには `--wait` を使用してください。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 不確定な結果を現在のノードの証跡と照合します（より新しいシール済みコミットに対して調整する場合は `--superseded-by` を使用してください）。 |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|system-revalidate\|inspect-stage-fence\|recover-stage-fence` | 登録済み Linux システム配信、レシーバー受け入れ/完了、準備シールの適用、単発の起動選択再検証、およびパッシブステージフェンス復旧コマンドです。[Linux システム配信](./cluster.md#linux-system-delivery)を参照してください。 |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Linux ユーザーマネージャーの読み取り専用登録、ペア配信、プランバインディング、および単発の常駐ハンドオフコマンドです。[Linux システム配信](./cluster.md#linux-system-delivery)を参照してください。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | リモートノードまたはローカル（`--local`）で、リリースをまたいでイミュータブルな静的アセットプールを保持します。[イミュータブルな静的アセットプール](./releases.md#immutable-static-asset-pools)を参照してください。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | レガシーインフラストラクチャバインディングに対する双方向 Ed25519 + X25519 承認のためのローカル Unix ソケットカストディアンワークフローです。[保持されたインフラストラクチャバインディング](./infrastructure.md#retained-infrastructure-bindings)を参照してください。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | ローカルにインストールされた Agent Studio プロバイダー CLI とアダプターの準備状態を検査します。 |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | ローカルのサブスクリプションアダプターをプロジェクトワークスペースまたはプランニングルームに接続します。[Agent Studio](./studio.md) を参照してください。 |
| `omnitron fleet upgrade [nodes...]` | 登録済みノード上で Omnitron をビルドしてインストールします。まず `--dry-run` から始めてください。`--keep` は保持するバージョン数を制御します。作業ツリーがクリーンでない場合は `--allow-dirty` が必要です。 |
| `omnitron secret generate <key>` | 値を出力せずにボールトシークレットを生成します。`--bytes` は 16–1024 を受け付け、デフォルトは 32 です。`--encoding` は base64、base64url、または hex を受け付けます。 |
| `omnitron secret copy <from> <to>` | 値を出力せずにボールトキー間で値をコピーします。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | ペアとなる RPC パスワードと bitcoind 認証値を生成します。`--user-key` と `--auth-key` が必要です。 |
| `omnitron infra inspect <project/stack>` | リモートホストのサービスを変更せずに検査します。繰り返し指定可能なオプションのセレクターとして `--unit`、`--path`、`--snap`、`--config` があります。認証情報の設定キーは拒否されます。 |
| `omnitron audit` | コントロールプレーンの変更を新しい順に一覧表示します。`--action`、`--resource`、`--actor`、`--before` でフィルタリングできます。次のページを続けるには `--before-id <entry-id>` を使用し、2 つのカーソルオプションを併用しないでください。`--limit` は 1–500 を受け付け、デフォルトは 50 です。 |

アカウントのクリーンアップモードはプロジェクトのツールに属します。`--leftovers` はセンサス（全数調査）を実行し、`--leftovers rehearse` はロールバックされるトランザクション内で削除をプレビューし、`--leftovers apply` はコミットを伴う削除を要求します。クリーンアップを適用する前に、センサスの結果とプロジェクトポリシーを確認してください。

フリートプランのレシートには各ターゲットの `backupOperations` が公開されます。CLI および Console では、プラン適用前にそれらの ID、リビジョン、リソースが表示されます。完了済みのアーカイブは引き続き利用可能です。終了した試行はキャンセル不要ですが、変更された試行や新しいアクティブな試行がある場合は再レビューが必要になります。自動ロールバックには、プランニング後に開始されたバックアップをキャンセルする権限はありません。

## フリート復旧とホストイングレス {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` は、選択したノードに対し、そのレシートからバンドルのアクティベーションを復旧するよう要求します。該当する操作によって生成されたレシートを使用してください。復旧は新規リリースや任意のファイルをデプロイするコマンドではありません。

`omnitron infra ingress` は、アプリケーションスタックとは独立してホスト所有のイングレスを管理します。マニフェスト駆動の操作では、コンペア・アンド・スワップ検査に `expectedGeneration` が使用されるため、古いプランがより新しいオーナー状態を上書きすることはありません。

- `omnitron --json infra ingress configure <host.json>` — 1 回限りのイミュータブルなホストプロキシセットアップ
- `omnitron --json infra ingress status` — 設定済み世代・観測済み世代、`ownerRevisions`、および `recoveryPending` を読み取り
- `omnitron --json infra ingress check <manifest.json>` — 読み取り専用の受け入れチェック（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — イミュータブルなステージング + 実際の `nginx -t`（`nativeConfigValidated: true`、`ownerRevision` を返す）
- `omnitron --json infra ingress apply <manifest.json>` — アトミックなシンボリックリンク公開 + ループバック確認応答（`preparedOwnerRevision` および初期レガシー `takeover` をサポート）
- `omnitron --json infra ingress remove <manifest.json>` — 1 つの `(project, stack, app)` オーナーを削除
- `omnitron --json infra ingress restore <manifest.json>` — `fromGeneration`、`expectedGeneration`、および `expectedOwnerRevision` を使用して 1 つのオーナーをロールバック
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 別のテナントが参加する前に初期のシーケンス 1 レガシーオリジンハンドオフをロールバック
- `omnitron --json infra ingress recover` — 中断された公開またはテイクオーバーのジャーナルを調整

マニフェストスキーマおよびテイクオーバーの前提条件については、[ホスト所有のパブリックイングレス](./infrastructure.md#host-owned-public-ingress)を参照してください。

制御されたメンテナンスウィンドウでは、オーナーのドメイン、TLS、および予約済みポートを保持したまま、各ルートの locations に `[{ "path": "/", "deny": 503 }]` を指定します。サービスや静的マウントを変更する前に、検証（validate）と適用（apply）を行ってください。HTTPS は `503`、`Retry-After: 60`、および `Cache-Control: no-store` を返し、他のオーナーのルートはそのまま維持されます。`infra ingress restore` 用に、以前の世代とメンテナンス時のオーナーリビジョンを保持しておいてください。プライベートなレディネスチェックに合格した後にのみトラフィックを開放します。イングレスの復元はルーティングのみを変更し、アプリケーションプロセスやデータは変更しません。メンテナンス状態は、明示的な公開または復元が行われるまでデーモンの再起動をまたいで持続します。

## Console アクセスと対話型 SSH {#console-access-and-interactive-ssh}

`omnitron access` と `omnitron terminal` は、Console と同じサービスおよびポリシーを使用します。

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access role <id> operator --expect viewer
omnitron access revoke <id>
omnitron node ssh-key edge-1
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <id>
```

パスワード入力、アカウントのページネーション、およびアトミックなロール変更については、[Console アクセス](./access.md)を参照してください。独立して検証されたホストピン、セッション所有権、および `Ctrl+]` による切断については、[SSH ワークスペース](./terminal.md)を参照してください。

| コマンド | 結果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | オフラインのコミッショニングホスト上でレビュー済みの登録に署名します。公開署名済み登録を書き出すには `--key-file` と `--output` を指定してください。[オーナー復旧](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 実行中のデーモンからの有効な RPC 権限 |
| `omnitron access users` | 継続カーソル付きの安全なアカウントディレクトリ |
| `omnitron access create` | 非表示プロンプトまたは stdin から読み取ったパスワードでアカウントを作成 |
| `omnitron access role` | コンペア・アンド・スワップによるロール変更とセッション失効 |
| `omnitron access revoke` | アカウントのセッションを失効 |
| `omnitron node ssh-key` | ホストフィンガープリントの検査または明示的な信頼 |
| `omnitron node ssh` | Xec 経由の対話型シェル |
| `omnitron terminal list` | この呼び出し元が所有するセッションを一覧表示 |
| `omnitron terminal close` | 所有しているターミナルを終了 |

## ファイルワークスペース {#file-workspace}

`omnitron files` は、監査対応の Console ファイルサービスを共有しています。コマンドには `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish`、`upload-abort` が含まれます。すべて `--json` に対応しており、検査付きの変更操作では観測された `--version` を使用します。単一ディレクトリに対しては、`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` によりアーカイブファイルまたは復元フォルダーを明示的に選択でき、`archive-formats --node <source> --to-node <destination>` でノードペアの対応形式を調査できます。フラグ、使用例、所有権、制限事項、および復旧については、[ファイルワークスペース](./files.md)を参照してください。

スタックの stop/status JSON には、ノードごとの確認情報を含む永続的な `stopOperation` が含まれます。応答が失われた場合は未確認扱いとなり、必要なすべてのノードが停止を確認応答するまで CLI は異常終了します。リトライ、既存のアロケーションバインディング、およびアップグレードの前提条件については、[確認済みスタック停止](./projects.md#confirmed-stack-stops)を参照してください。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — 各コンポーネントの役割
- [デーモン](./daemon.md) — `up` / `down` の実際の動作
- [サービスリファレンス](./services-reference.md) — 各 CLI コマンドが対象とする RPC サーフェス
- [Console](./console.md) — GUI での同等機能
