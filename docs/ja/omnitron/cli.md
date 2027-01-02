---
sidebar_position: 3
id: "ja/omnitron/cli"
slug: "/ja/docs/omnitron/cli"
title: "CLI リファレンス"
description: "タスク別にコマンドを検索し、レビューで承認される内容を確認して、対応するオペレーターガイドを見つけます。"
locale: "ja"
canonicalId: "omnitron/cli"
canonicalSha256: "56c1cffdd8b6b771"
---

# CLI リファレンス {#cli-reference}

`omnitron <command>` は単一のバイナリです。管理コマンドは `~/.omnitron/daemon.sock` 経由で Netron RPC を使用します。ローカルのビルド、設定、マイグレーションコマンドは CLI プロセス内で実行され、アプリケーションのマイグレーションはデーモンが起動していなくても実行できます。

ご利用の環境でのオプションを確認するには `omnitron <group> <command> --help` を使用してください。このページは [API インデックスのソースリビジョン](../reference/api-index.mdx)に準拠しています。一部のコマンドには、公開パッケージに含まれるものより新しいコントローラーが必要です。

## 実行中のノードを確認する {#check-a-running-node}

まずは読み取り専用の確認から始めます。`edge` は一覧にある名前に置き換えてください。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 知りたいこと | 確認する場所 |
| --- | --- |
| どのコードがリクエストを発行したか | リモートリクエストであっても、CLI バージョンはコマンドを実行しているマシンのものです。 |
| ノード全体が更新されたか | backend、owner、guardian の各行のパッケージと Git コミットを比較します。backend のハンドオフにより、他のロールが以前のビルドのまま残ることがあります。 |
| 観測データは最新か | プロセス状態を解釈する前に、**Owner RPC**、観測経過時間、および owner エポックを確認してください。 |
| 実行中のアプリに PID がないのはなぜか | 1 つのグループに複数のプロセスが含まれる場合があります。ターミナルを広げて、インデントされたプロセス行の名前、状態、PID を確認してください。ダッシュはその行に PID が指定されていないことを意味します。 |
| アプリはリクエストを処理できる状態か | ヘルスチェックとリリースの確認には `omnitron stack status <project> <stack>` を使用してください。オンラインのプロセスでも、依存関係を待機している場合があります。 |

古いピアではバージョンや子プロセスが省略されることがあります。`not reported` は証跡の欠落として扱ってください。自動化の場合は `omnitron --json remote status edge` をリクエストし、返されたロールとアプリケーション世代を検査してください。

## 1 つのスタックを検査する {#inspect-one-stack}

質問を選択し、`omnitron stack list` から取得した名前を入力してください。このビルダーは読み取り専用コマンドのみを整形します。入力した名前はブラウザ内に留まります。生成されたコマンドは、対象のコントローラーに対してご自身で実行してください。

<StackInspection hydrate="visible" locale="ja" />

たとえば、スナップショットから始めて、同じプロセスの正常な観測が 2 回得られるまで待機します。`reports` と `dev` はご利用のプロジェクトとスタックに変更してください。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**なぜ 2 回待機するのですか？** 観測の間に置き換えプロセスがオンラインになる可能性があるためです。CLI は各プロセスの世代、PID、再起動回数に加え、リリース、起動、インフラストラクチャの証跡を確認します。ID が変化すると、新しい 2 回の観測ペアが開始されます。タイムアウトしてもスタックは変更されません。

前提条件が欠けている場合は、起動を決定する前に[計画された変更を検査](#stack-management)してください。リモート転送の場合は、その操作を[デプロイ記録](#trace-a-deployment)と比較してください。[Console で同じスコープを確認する](./console.md#workspace-and-stack-scope)こともできます。

## グローバルオプション {#global-options}

| オプション / 環境変数                     | 効果                                                                  |
| ----------------------------------------- | --------------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | 機械可読な JSON を出力し、スピナーやスタイル装飾を抑制します          |
| `--version`                               | CLI のバージョンを出力します                                          |
| `--help`                                  | コマンドごとのヘルプを表示します                                      |

`--json` をサポートするコマンドは、stdout に 1 つの `{ "ok": true, "data": ... }` 結果を返し、エラー時は stderr に `{ "ok": false, "error": ... }` を出力します。機械向け出力は明示的なアクションコントラクトです。未対応のコマンドは、**アクションの読み込みや実行の前に**フラグを拒否し、終了コード `2`、コード `JSON_OUTPUT_UNSUPPORTED`、`outcome: "not-started"` を返します。操作を実行してから出力についてエラーを出すことはありません。これは `OMNITRON_OUTPUT=json`、ネストされたコマンド、およびエイリアスにも適用されます。

JSON 対応として宣言されたコマンドが結果を返さずに終了した場合、`JSON_OUTPUT_CONTRACT_VIOLATION` と `outcome: "unknown"` が報告されます。操作が完了している可能性があるため、再試行する前に状態を確認してください。有限コマンドは出力を検証し、終了前に stdout と stderr を完全にフラッシュするため、大きなログのエクスポートを別のプロセスにパイプで渡しても欠損しません。JSON 結果と終了ステータスの両方を確認してください。

## コマンド一覧 {#command-index}

| グループ | コマンド |
| -------- | -------- |
| **デーモンライフサイクル** | `up`, `down`, `ping`, `kill` |
| **バックエンドのインストールと置き換え** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **ローカルランタイムの更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **OS スーパービジョン** | `service install`, `service uninstall`, `service status`, `service initialize-system-slave`, `service publish-initial-system-plan`, `service system-pair-initial`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service system-revalidate`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service user-pair-retention`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **コントローラーのビルドとリリース** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **リリースアドミッション** | `stack check-release <project> <stack> <id>` |
| **開発 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **プロジェクト** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **トポロジ** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **スタック** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **アプリライフサイクルと監視** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **情報とシステム** | `list`（エイリアス `ls`）, `status`, `config`, `init`, `system`, `audit` |
| **モニタリング** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **スケーリング** | `scale` |
| **診断とストレージ** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **データベーススキーマ** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **リモート** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **フリート** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout system-revalidate`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [Linux システム配信](./cluster.md#linux-system-delivery), [ゲートウェイステージング](./releases.md#prepare-gateway) |
| **クラスター** | `cluster status`, `cluster step-down` |
| **シークレット** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **デプロイ** | `deploy [project]`, `deploy build` |
| **インフラストラクチャと Ingress** | `infra up`, `infra down`, `infra status`（`ps`）, `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **パイプライン** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`（`--prepare`）, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **バックアップ** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **ノード** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **アクセスとファイル** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH と Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **ナレッジベース** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## トポロジワークスペース {#topology-workspace}

`omnitron topology refresh <project> [stack]` は、アプリケーションを起動せずにプライベート SQLite 内のブートストラップ依存関係宣言を明示的に取得します。admin 権限が必要で、制限付きの独立したリーダープロセスを使用し、最後に成功したメタデータを保持したままアプリケーションごとの失敗を返します。グラフの読み取りは viewer でも引き続き利用できます。アプリケーションまたは依存関係の再ビルド後に更新し、`project topology` または `topology show` でソース／取得時刻およびカバレッジ警告を確認してください。

独立して所有されているローカルスタックの準備済み候補の宣言を読み取るには、`omnitron topology refresh <project> <stack> --release <id>` を使用します。管理者は以前のリリースが実行中であってもこれらを取得できます。[ローカルリリースの準備](./releases.md#pin-a-local-stack)を参照してください。

`omnitron topology capacity <project> <stack> [--draft]` は、スタックで宣言された `capacity` ポリシーを設定済み・準備完了・計画済みのレプリカと比較し、必要に応じて適格な追加分をトポロジドラフトにステージングします。

`omnitron topology show <project> <stack>` は設定済み・目標・観測済みの配置を読み取ります。`export` はポータブルな JSON を書き出し、`draft <project> <stack> <file>` はリビジョン保護されたドラフトを保存し、`plan` はそれを検証し、`apply <project> <stack> <plan-id>` はそのターゲットを受諾します。受諾しても実行可能な設定は変更されず、マイグレーションも実行されません。[トポロジのレビュー、権限、制限](./topology.md)を参照してください。

## データベースマイグレーション {#database-migrations}

`omnitron migrate [status|verify|up|down]` はデフォルトで `omnitron.migrations.ts` を使用します。`--config` で設定を選択し、`--daemon` でデーモンデータベースを明示的に選択します。`up --dry-run` はプレビューを行い、`up --to NAME` はプレフィックスを選択し、`down --steps N` はサフィックスをロールバックします。`verify` は整合性が不明または不一致の場合に終了コード 2 で終了します。直接の `up` および `down` にはスタンドアロンインストールが必要です。クラスター化されたコントローラーのスキーマ変更には、レビュー済みのバックエンドスキーマワークフローを使用してください。[マイグレーションの設定と復旧](./migrations.md)を参照してください。

## バックエンドの置き換え {#backend-replacement}

`backend status --json` は、実行中のデーモンが常駐実行をサポートしているかを報告します。`backend upgrade <sealed-dist> [--from-check <file>] --check` は、候補およびロールバック用アーティファクトを検証します。`--check` なしの場合、常駐モードのバックエンドのみを置き換えます。`backend abort <checkpoint>` は、退役前に準備をキャンセルします。`backend recover <checkpoint>` は、無関係な稼働中バックエンドを横取りすることを拒否しますが、起動選択の公開が中断された場合には検証済みの後継を整合できます。パブリックバックエンド API が利用できない間に中断されたアクティベーションを読み取り専用で検査するには、`--check`（`omnitron --json backend recover <checkpoint> --check`）を渡します。`--check` は制御権の付与、レシートの書き込み、またはバックエンドの起動を一切行いません。レビュー済みの復旧（`--review <sha256>`）を実行するには、明示的なモードが必要です。`--certified-source`（チェックポイントなし。復元された準備済みソースが準備完了証明書を公開した後に `unconfirmed` 保留状態で終了した、管理下の macOS ユーザーインストール向け）、`--current-state`（チェックポイントなし）、または `--certified-candidate`（位置引数の `<checkpoint>` と、`--check` または `--review <sha256>` の両方を指定する必要があります）のいずれかを指定します。検査のつもりが誤って復旧を実行してしまうのを防ぐため、`--certified-candidate` なしで位置引数の `<checkpoint>` だけを指定して `--review` を渡すことは拒否されます。

`omnitron backend install <sealed-runtime>` は、検証済みリリースをアクティベートせずに永続ストレージへコピーします（管理用レシーバーインストールでは `receiverRetentionProtocol: 1` を出力し、コピー前の予約領域チェックがコピーを拒否した場合は `kind: 'runtime-copy-refused'` を含む `RuntimeCopyRefused` JSON を出力します）。`omnitron backend installation [--recovery] --json` は、起動選択、未完了のアクティベーション、および（`--recovery` 指定時は）復旧レコードを報告します。`omnitron backend select <sha256>` は、バックエンドと実行オーナーの両方が停止している間にのみ、インストール済みリリースを選択します。実行中のインストールでは `backend upgrade` を使用します。これは準備完了後に選択をコミットし、ロールバック先を保持します。安定したランチャーのパスは `$OMNITRON_HOME/runtime/bin/omnitron` です。

ランチャーは、復旧用の別個の管理ブートストラップを保持したまま、選択された CLI に追従します。以前のアップデートによりランチャーが古いリリースのまま残っている場合は、現在の CLI で `omnitron backend launcher --json` を実行してください。これにより、選択されているインストール済みランタイムが検証され、インストールロックのもとでランチャーがアトミックに更新されます。このコマンドは別のバックエンドを選択したり、サービスやアプリケーションを再起動したりせず、未完了のアクティベーションがある場合は拒否します。通常のヘルプやバージョン確認の呼び出しは、バックエンドアーティファクトの完全な受け入れを繰り返さずにプライベートな選択情報を読み取ります。バックエンドの起動および移行では、引き続き封印されたランタイム全体が検証されます。

オーナーの再起動をスケジュールする前に、候補をインストールし、その CLI をインスタンスに対して実行します。

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

結果には、現在および提案されたリリースとマイグレーション範囲が示されます。`--check-return <selected-sha256>`（`--schema-plan` とは併用不可）を渡すと、デプロイ側と復帰側の両方のランタイム、双方向マイグレーション、およびライブのコールドスタート用インフラストラクチャプレビューを、1 回の読み取り専用検査（`returnCheck`）で検証します。また、その JSON には、直接のコールド A→C 置き換えがサポートされている場合の `directPairRestartProtocol: 1` や、オーナー切り替え前に新しい配信やレシート確認を必要とするユーザーサービス・コントローラー管理アプリ向けの `infrastructure.ownerActions`（`redeliver` / `inspect-receipt`）も報告されます。このチェックはアプリケーションがオンラインのまま実行できます。選択時には、バックエンドとオーナーが停止した後にインストールロックのもとでチェックが繰り返されます。クラスター協調が無効になっている独立監視下のワーカーは、両リリースにおける完全な SQLite マイグレーションレジストリを比較します。コントローラー、登録済みワーカー、および管理ロールが証明されていないインストールでは、両方のレジストリを比較します。ワーカーマイグレーションに変更がある場合は、別途データ移行が必要です。コールド選択チェックが成功しても、稼働中のオーナーとの互換性が保証されるわけではありません。その判断には `backend upgrade --check` を使用してください。

ウォームバックエンドのレビューには、コントローラーおよびガーディアン側で `backendHandoffReviewProtocol: 1` が必要です。`backend upgrade <sealed-dist> --check --json` は、レビュー対象のコントローラー、設定ダイジェスト、および正確なバックアップ試行を報告します。適用時には、ジャーナルリビジョンを通じてそれらの所有された試行のみをキャンセルできます。候補は退役前に凍結されたチェックポイントを引き続き検証します。レビューによって復旧証明書が公開されるわけではありません。不明な結果や新しいバックアップ試行がある場合は移行がブロックされます。スタンドアロンのアップグレードはそのコマンド内で新たな受け入れを取得します。個別の `--check` は検査であり、永続的な承認ではありません。Fleet および local-sync プランは、呼び出しをまたいでレビュー済み権限を保持します。

サポートされている独立サービスの場合、`omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` はプライベートな移行プランを記録します。`omnitron backend guardian apply <plan> [--check]` は、実行オーナーとアプリケーションプロセスを維持したまま、そのプランを検証または適用・再開します。既存のバックエンドリリースは、更新されたガーディアンのもとで復元されます。

`omnitron backend schema prepare <sealed-runtime>` はマスターデータベースを読み取り、明示的にレビューされた互換性のある追加変更のためのプランを保存します。`omnitron backend schema apply <plan>` は、共有マイグレーションロックのもとでそのプランを適用または再開します。ロールバック後、`prepare <sealed-runtime> --from-plan <applied-plan>` は、元のランタイムと正確なデータベース履歴を確認したうえで、すでに適用済みの同じ拡張を修正済み候補に結び付けます。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` では、2 つの封印済みリリース間でのアップグレードまたはロールバックに、その正確な適用済みプランが必要となります。レガシーブリッジ、変更された定義、外部データベース、およびローカルノードのスキーマ移行は拒否されます。

**Omnitron 0.4.13 以降:** `backend select <installed-sha256> --schema-plan <applied-plan>` は、すでに適用済みのマスター拡張の後でのコールド選択を許可します。これは、プライベートに公開されたレシート、元の封印済みリリース、実際のデータベース、および完全なマイグレーション履歴をチェックします。後続の候補は、プランのターゲットとまったく同じマスターおよびノードのマイグレーションツリーを持っている必要があります。このコマンドはデータベースを検査するだけであり、マイグレーションを適用したり新しい拡張を承認したりはしません。実際の選択には、引き続きバックエンドとオーナーが停止している必要があります。`--check` は通常のインフラストラクチャレビューも実行し、別の操作が未解決のまま残っている場合は拒否することがあります。

`backend upgrade --check` には候補側の CLI を使用してください。これにより、ドレインや委譲を行う前にオーナーの宣言されたライフサイクルコントラクトがチェックされます。互換性のないオーナーの場合は、計画的なオーナー移行が必要です。バックエンドが報告する場合、`backend status --json` には `execution.ownerCapabilities` が含まれます。

### 実行オーナーのクラッシュ後の復旧 {#recover-after-an-execution-owner-crash}

オーナーが異常終了すると、アプリケーションプロセスが生存したまま残ることがあります。新しいオーナーはそれらのネイティブプロセスハンドルを引き継ぐことができず、通常の起動では同一ブート内の異常終了レシートを拒否します。生存しているアプリケーションを停止する前に、クラッシュの証跡を保全し、ノード固有のドレインとロールバックを準備してください。

launchd を使用する macOS、または systemd システムサービスを使用する Linux では、`omnitron backend owner-reconcile prepare <worker-pids>` がプライベートな復旧プランを封印します。非 Node プロセスを含め、クラッシュ前に記録されたすべてのアプリケーション、ワーカー、および子孫プロセスの PID をカンマ区切りリストで指定してください。このプランには、プロセスのライフタイム、ホストブート、設定されたサービス、コントローラージャーナル、および異常終了したオーナーのレシートが紐付けられます。Linux では設定された cgroup も記録され、macOS では launchd ドメイン、ネイティブブートセッション、観測された子孫プロセス、およびそれらが保持するプロセスグループが記録されます。このコマンドはプライベートなプランおよび封印レコードのみを書き込み、SQLite を開いたり、サービスを停止したり、アプリケーションにシグナルを送ったりはしません。変更されたプランや古い未封印のプランでは、新しく準備をやり直す必要があります。

別途承認されたドレインの後、`omnitron backend owner-reconcile acknowledge <absolute-plan>` を実行するには、古いオーナーのアイデンティティが終了していること、設定された両方のサービスが停止していること、観測された所有権グループが空であること、記録されたすべてのライフタイムが消滅していること、および実行ソケットがカーネルに存在しないことが必要です。不明または不完全な観測結果、変更された設定・ジャーナル・ブートセッション・プランがある場合は復旧が拒否されます。古いことが証明されたオーナーソケットのみを削除できます。元の異常終了レシートはアーカイブされ、正常終了であったかのように書き換えられることは決してありません。

macOS では、この証明は指定されたアイデンティティ、観測された子孫プロセス、および保持されたプロセスグループを対象とします。通常の launchd ユーザーには cgroup に相当する封じ込め機能がないため、そのコホートに一度も記録されずにすでにデタッチおよび親プロセス付け替えされたプロセスは確実に検出できません。独立して記録された子孫プロセスも含め、ドレインを監査してください。プロセス名検索の結果が空であることを証拠として扱わないでください。ネイティブの `ps`、`launchctl`、`sysctl`、および `lsof` の観測はすべて成功する必要があります。

macOS のブートフェンスには、プロセスライフタイム検査と共有される `kern.bootsessionuuid` が使用されます。従来の `kern.boottime` テキストは同じカーネルが稼働し続けている間でもずれることがあり、タイムスタンプが変わっただけでは再起動の証明にはなりません。異常終了した古いレシートは、テキストが異なっていても明示的な整合が必要です。新しいプランは、完全な元のレシートとそのハッシュを保持したまま、現在の UUID を紐付けます。ブート時刻テキストに基づく古いプランは再度準備する必要があります。真に正常な古いレシートは、引き続き通常起動の対象となります。レガシーまたは不正な形式のログライターのアイデンティティは、その PID が生存している間は未確認のままとなり、診断情報にその不確実性が説明され、ネイティブプロセスの終了が確認された後にのみ復旧が進行します。

互換性のある代替オーナーは、アプリケーションを起動する前に、カーネルロックのもとで承認を 1 回だけ消費します。Linux は `flock` を使用し、macOS はネイティブの `lockf` を使用します。ヘルパーの終了後も Node はロックされたファイル記述子を保持し、プロセスが終了すると、ロックファイルを削除したり古い PID を信頼したりすることなくロックが解放されます。また、永続的な消費レコードにより、最終的な承認の公開が失敗した場合のリプレイも防止されます。これらのプライベートレコードは偶発的な競合や中断された復旧から保護するためのものであり、同じファイルシステム UID を持つ別のプロセスに対するアテステーションではありません。

起動に失敗した場合は、新しいプランと新しいネイティブ証跡が必要です。この復旧コントラクトを持たない古いランタイムは、代替オーナーが真に正常なシャットダウンを完了した後にのみ復元できます。別のオーナーがクラッシュした後に、古いバイナリへの無条件のロールバックを約束しないでください。孤立プロセスの自動引き継ぎは実装されていません。

[要件、初回移行および復旧](./backend-handoff.md) を参照してください。

## ローカルランタイムの更新 {#local-runtime-updates}

`omnitron runtime` はネイティブアーティファクトの検証を担当します。`omnitron runtime update` は、ローカルのスーパービジョン、Console、および記録されたスタックのレビュー済み移行を担当します。

| コマンド | 結果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 候補を実行せずに、シールされたファイル、リンク、実行ビット、およびホスト互換性を検証します |
| `omnitron runtime update prepare <runtime>` | 検証済みの候補をインストールし、現在のインストール、スタック選択、インフラストラクチャ、および復旧計画を記録します |
| `omnitron runtime update apply <digest>` | その厳密な SHA-256 計画を再確認し、1 回適用します |
| `omnitron runtime update status [digest]` | 永続レシートをオフラインで読み取ります。ダイジェストを指定すると、インストール済みの候補もチェックします。 |
| `omnitron runtime update reconcile <digest>` | 操作の停止、開始、または再実行を行わずに、完全に観測された稼働中の候補を受け入れます |
| `omnitron runtime update recover <digest>` | シャットダウン前に中断された受け入れを解放するか、プロセス移行後に以前のインストールを復元して検査します |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | 記録された計画ダイジェストに対して、ランタイム更新後に延期されたアプリケーションをプレビューまたは再開します |
| `omnitron runtime update reserve <directory>` | 実行中のサービスを停止せずに、候補となる Console コンテナを事前割り当てします |
| `omnitron runtime update discard <directory>` | このインスタンスによって記録された未使用の Console コンテナ予約を解放します |

`omnitron --json runtime update` の実行中に stderr へ改行区切りの進捗イベントを出力するには、`OMNITRON_UPDATE_PROGRESS=1` を設定します。クリーンな Omnitron チェックアウト内で開発スコープに変更がない場合、`pnpm exec xec update local-auto --status` は現在のレシートを検査し、`pnpm exec xec update local-auto --commit <SHA> [--dry-run]` は `local-sync` を通じて次の適格なコミットをプレビューまたは適用します（ピン留めされたローカル起動を準備する前に、ダーティな登録済みコンシューマーワークツリーがクリーンになるのを待機し、何も変更されていなければ先行する `--dry-run` で検証済みのインストール済みランタイムと一致する準備済み計画を再利用し、さらに受け入れ済みの `scopedReview` スタックが新しいクリーンなコミットへ進む際には、準備前および有効化前に `omnitron --json sdk status --project-dir <root> --stack <stack>` を通じてその厳密なコミットに対する独立して受け入れられた `stack-reattest` ハンドオフと新規の保持停止／開始を検証しつつ、未コミットの変更や未承認の再起動は引き続きブロックします）。再利用可能なローカルビルドで追加のコンパイラ環境変数を許可リストに登録するには、`OMNITRON_DEV_BUILD_ENV` を設定します。

ローカル更新中の進捗を確認するには、`omnitron runtime update status` を実行します。
エージェントは、`omnitron --json runtime update status --journal` を使用することで、デーモンが停止している間や候補が利用できない間でもレシートを読み取ることができます。
`receipt.phaseEnteredAt` には、アップデータが各フェーズに最初に進入した時刻が記録されます。
検証済みの実行可能パスを取得するには、`omnitron --json runtime update status <digest>` をリクエストしてください。

更新を準備するには、クリーンな Omnitron チェックアウトから Xec を実行します。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

適用する前に、返されたスコープ、準備条件、および復旧制限を確認してください。`pnpm exec xec update local-sync --review <digest>` は移行を実行し、リストされたアプリケーションを再起動する場合があります。応答が中断された後は `pnpm exec xec update local-sync --status` を検査してください。不確実な操作を繰り返さないでください。候補がすでにレビュー済みの状態でサービスを提供している場合は、`pnpm exec xec update local-sync --review <digest> --reconcile` を使用します。復元には `pnpm exec xec update local-sync --review <digest> --rollback` を使用します。キャッシュディレクトリは現在のユーザー専用である必要があります。Xec は同じコミットとネイティブ Node プロデューサーに対して検証済みのランタイムを再利用します。チェックアウトに変更がある場合は新しい準備が必要です。開発チェックアウトでは、その厳密なコミット、プラットフォーム、アーキテクチャ、および Node バージョンに対応する完了済みのローカルリリースビルドも検出します。バイト列は、再度のビルド、アーカイブコピー、または CI リクエストを行うことなく、使用前にローカルで検証されます。選択されたアーティファクトが無効な場合は、別のビルドに暗黙的にフォールバックするのではなく検証が失敗します。準備処理ではランタイムは有効化されません。

**Omnitron 0.4.13 以降:** ホストの準備処理は、検証済みターゲットのプロセスローカルなファイルシステム証明を保持します。再利用時には、同じ内容を再読み込みすることなく、すべてのエントリの識別子、パーミッション、所有権、および変更時刻をチェックします。ファイル、リンク、またはマニフェストが変更されるとその証明は無効になり、古いバイト列を復元しても復活しません。新しいプロセスや別のコピーは独立して検証を行います。シリアライズされたパスと SHA-256 だけで検証のスキップが許可されることはありません。

パッケージングでは、最大 4 つの独立したパッケージをまとめてコピーします。インストールでは、最大 16 個の通常ファイルをまとめてフラッシュし、その配下の子孫の後にディレクトリをフラッシュします。各フェーズは受け入れた I/O の完了を待ってから失敗を返し、インストールは検証と永続化が成功した後にのみ公開されます。これらの上限により、バックアップ、ライブ状態、またはロールバックの受け入れを変更することなく直列作業が削減されます。

`1ffcb13c` を含む Omnitron リポジトリビルドでは、シールされたランタイムがインストールされるとすぐに `local-stage` がインストールレシートを返します。`local-sync` はレビュー用に準備された計画を返します。一時ビルドディレクトリは別のプロセスが回収します。クリーンアップを検査する際は、同じ `OMNITRON_DEV_CACHE` を維持してください。

登録されている各ワークスペース、最後の削除試行、エラー、および `$OMNITRON_HOME/runtime/accepted-cleanup.json` からの `automatic` 受け入れ後クリーンアップワーカーの状態（`queued | started | deferred | complete`、`xec update local-sync --status` および `xec update local-auto --status` でも `cleanup` として表示されます。自動リタイアは、受け入れられた所有者ハンドオフの途切れないチェーン全体においてのみ、`runtime/local-updates/` 内の古いロール参照を解放します）を確認するには `pnpm exec xec update local-cleanup --status` を実行するか、または `$OMNITRON_HOME/runtime/releases/` 配下の参照されていないインストール済みランタイムを検査してリタイアさせるには `pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>` を実行します（最新の 5 バージョン、最近変更されたツリー、およびアクティブ／ロールバック／Docker の参照を保護し、`policy` / `reasons` 配下に構造化された保持理由を報告し、検証後に置き換えられた Console 参照をリタイアさせます）。中断後に再開するには、`pnpm exec xec update local-cleanup` を実行します。クリーンなローカルコミットでは、`.runtime-build.lock` 配下の検証済み凍結 `node_modules` ツリーが再利用され（独立した `pnpm exec` チェックアウト間で動作し、完全な再インストールなしに検証済みワークスペース依存関係のパッチバージョンを更新し、検証とは別にインストールの経過時間と変更されたキャッシュ入力グループを報告し、厳格なネストされた `verifyDepsBeforeRun=error` の下で単一の追加サブパスエクスポートに対してシールされたワークスペースリンクを再利用し、リンクの欠落や外部ハードリンクに対してはペイロードの読み取り前にフェイルファストし、macOS ではストア書き込み順序で APFS クローンを読み取ります）、ビルド領域チェックは macOS ディスクイメージのバッキングボリュームを自動的に検出します（1/64 容量下限を引き上げるには、`OMNITRON_DEV_CACHE_RESERVE_MIB` で 1〜8 GiB の範囲にクランプして指定します）。補助的な Xec 更新サブコマンドには、`xec update revalidate`、`xec update reattest`、`xec update deploy`（Linux systemd およびユーザーマネージャーの `kind: 'user'` ポリシーの両方をサポート）、`xec update host-auto`、`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`（独立した検証済みオペレーターを介して未確認の直接準備をシールします）、`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run] [--review <digest>] [--observe]`（独立した更新オペレーターを介してシールされた保持スタック起動選択を 1 回更新します）、`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`（受け入れられた直接インストールまたは検証済みの履歴再配置後に古い `pending: 'prepare'` ジャーナルエントリをリタイアさせます。不確実な適用には決して使用しません）、`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`（アーカイブのダウンロードをリーダーロックから分離し、転送失敗後にプライベートな検証済み GitHub Actions ZIP を再利用します）、`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`（割り当てられた Linux ディスク使用量を測定する読み取り専用の Pipeline を生成します。`capacity` はファイルツリーをスキャンせずに `/` および `/home` の読み取り専用 `df` 容量および inode レポートを出力します）、`xec host-operator <commit> ... [--user-pair] [--native-archive <file>]`（オプションのローカル ZIP 再利用とともに検証済みのユーザーマネージャーアーカイブを `$OMNITRON_HOME/user-pair-operators/<review>` 配下に登録し、ダウンロード進捗を `stderr` に、JSON 結果を `stdout` に出力します）、`xec publish-initial-runtime <commit> (--previous <commit> --work <dir> | --source <dir> --artifact <sha256>) --reader-artifact <sha256> --linux-fs <tgz>`（ピン留めされた `@xec-sh/linux-fs` `0.13.10` を含む検証済みの Linux x64 `v24.10.0` 初期インストール配布物を適格化／再開またはインポートし、Console の **Install Omnitron** 用に `$OMNITRON_HOME/initial-node-catalog/<artifact>` へ格納します）、および `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`（境界付きレンジダウンロードで中断された GitHub リリース準備を再開します）も含まれます。ワーカーは削除前にディレクトリの識別子とビルドロックを確認します。インストール済みランタイムと更新レシートはクリーンアップ中も引き続き利用可能です。

準備処理は実行中の作業に対して読み取り専用です。その計画には、更新の適用によってキャンセルされる可能性のある、ローカルで所有されている厳密なバックアップ試行が明記されます。復元、不明な結果、およびローカル所有権が確認されていない操作は、引き続き受け入れをブロックします。それらがキャンセル成功として扱われることはありません。

準備済みアプリケーションの健全性は、最終検証まで受け入れの基準として維持されます。`apply` の実行時、健全性がより悪化している場合は受け入れやプロセス変更の前に拒否され、レビュー済みのプランがより弱いベースラインに置き換えられることはありません。改善のみであればダイジェストは維持されます。アプリケーション世代、設定、ロール、インフラストラクチャを含むその他の変更では、引き続き既存のチェックが必要です。コールドスタートのインフラストラクチャプレビューでは、保持されているプロジェクトチェックアウトのゲートウェイ世代が検証され、拒否には型付きの `issue` コード（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、`probe-unverified`、`probe-pending`、`peer-unverified`、`peer-unhealthy`）が付与されるため、異常または未検証のピアサービスはゲートウェイ自体とは区別して報告されます（また、変更のない稼働中の割り当てにおける `probe-pending` は、起動後の監視期限内に落ち着く場合があります）。これによってワーカーのローテーションが以前のプランと互換になるわけではありません。[実装および有効化の境界](./backend-handoff.md#choose-the-update-mechanism)を参照してください。

プライベート再起動スナップショットは、完全な整合性ダイジェストを保持します。再起動インテントの比較ではプロジェクトの `loadedAt` タイムスタンプのみが除外されるため、同一の定義を再読み込みしてもプランは無効化されません。設定、起動順序、環境、リリース選択、およびオーナー／インベントリの ID は引き続き拘束されます。

最終受け入れでは、ロール、アプリケーション、健全性、ソース監視、保持された起動定義、Console、およびネイティブコンテナを、単一の 15 分間の期限内で監視します。明示的に保留中の起動またはレディネスの監視は、そのバジェット内で完了する場合があります。インテントの変更や外部の所有権が検出された場合は直ちに拒否されます。読み取りの失敗や監視の期限切れが発生した場合は、健全である可能性のある候補を自動的に退役させることなく `recovery-required` を記録します。レシートを確認して完全なサービング状態をリコンサイルするか、リカバリをリクエストしてください。どちらの操作も、不確実な起動を繰り返すことはありません。

`af43c7e3` でビルドされた CLI は、期限切れとなったバジェットを `details.timeoutMs` に報告します。サブシステムが保留中の監視情報を提供していた場合、`details.lastObservation` はそのステージ、理由、および報告された PID を特定します。アップデートをオフラインで検査すると、`receipt.error` にも同じ理由が表示されます。`console` の監視情報は保留中の Console 公開を特定でき、`applications` の監視情報は新しいプロセス世代を待機しているアプリケーションを特定できます。

レビュー済みダイジェストを適用すると、最初に `draining` が記録されます。`d52ccdde` を含むビルドでは、`consolePublication` を持つプランは現在の Console とアプリケーションがサービング中のまま新しい nginx コンテナを割り当てます。そのネイティブ ID、ポート、設定、およびマウントされたビルドはプランと一致している必要があります。レシートには、割り当ての開始時刻と完了時刻が `consoleAllocation.target` に記録されます。古い Console がアドレスを解放すると、コントローラーはその同じコンテナを起動し、HTTP 経由でビルドスタンプを読み取ります。Docker の応答が失われた場合は、記録された ID と照合してリコンサイルされます。

`d52ccdde` を実行している macOS インスタンスでは、元の nginx コンテナが依然として Console の名前とポートを所有したまま、launchd がサービスの停止を完了する場合があります。その場合、アップデートは `The canonical Console belongs to another allocation` を報告し、アプリケーションの起動を保留します。同じエラーはこのビルドでのリカバリもブロックする可能性があります。オペレーター支援によるリカバリをスケジュールする前に、`plan.consolePublication.containerId` 内の元の ID、割り当てレシート、および HTTP 経由で配信されているビルドを確認してください。サービング ID が確立されるまで、既存のコンテナとその設定を保持してください。

`d1068168` でビルドされたコーディネーターは、監視下でのシャットダウン後にどのコンテナが公開名を保持しているかを検証します。選択されたコントローラーを起動する前に、レビュー済みの先行コンテナを完全な Docker ID で解放します。Docker が応答を失った場合、リカバリは同じ退役レシートを使用してその ID を確認します。公開名に別のコンテナが存在する場合は操作がブロックされます。準備完了済みの割り当てを再確認しても、最初に準備完了となった時刻は保持されます。

受け入れ時、コントローラーは新しいバックアップを一時停止し、プランに記載されている未完了の試行をキャンセルできます。すでに完了した試行は、再実行されることなく確認されます。その後、コントローラーはプロセスを停止する前に、新しいリカバリ証明書と変更されていない再起動インテントを要求します。新しいバックアップ試行やアクティブなリビジョンの変更があった場合は、新たなレビューが必要です。サービングコントローラーは、この受け入れコントラクトに対して `runtimeRestartAdmissionProtocol: 1` をアドバタイズします。

この一時停止はバックエンドの置き換えをまたいでも維持されます。新しいコントローラーはスケジュールを復元してバックアップ処理を受け入れる前に、同じネイティブアップデートレシートを読み取ります。保存されたスケジュールは、CLI の応答が失われた場合でも、`accepted`、`rolled-back`、または `aborted` が永続化された後に再開されます。保留中、単一のスコープ付きオブザーバーが 1 秒後にレシートを再確認します。不明なバックアップクレームをクリアしたり、オペレーターのスケジュールを書き換えたりすることは決してありません。`omnitron backup schedules` はこの一時停止を報告し、その JSON の `admission` フィールドには、アップデートダイジェスト／フェーズ、または証跡が欠落または無効な場合は `unconfirmed` の理由が含まれます。

シャットダウン前に受け入れが失敗した場合、アップデートは自身の一時停止を解除して `aborted` を記録し、アプリケーションはロールバック再起動なしで継続します。解除の確認応答が失われると、レシートには `draining` が残ります。そのフェーズをリカバリしても、アプリケーションを停止または復元することなく、同じプランの受け入れのみが解除されます。`omnitron backend status` は引き続きすべてのアクティビティとリカバリのブロッカーを報告します。

ロールバック先のバックエンドも、すべてのスタックがすでに同一の保存済みインフラストラクチャ保持レビューを持っている場合を除き、レビュー済みスタック起動をサポートしている必要があります。新しい候補をインストールしても、以前のランタイムにこの機能は追加されません。古いインストールの場合は、まず `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` でバックエンドのみの移行を確認してください。その移行をレビューして有効化した後、再度 `local-sync` を準備します。バックエンドのみのステップではオーナーとアプリケーションが保持され、後続のローカルプランでそれらの再起動がカバーされ、オーナーのロールバック用にアップグレード済みバックエンドが保持されます。そのスコープとリカバリコントラクトについては、[バックエンドハンドオフ](./backend-handoff.md)を参照してください。

プログラムによる検証機能は、`@omnitron-dev/omnitron/runtime-artifact` から `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest`、または `runtimeDigestRecord` をインポートします。`inspectRuntimeArtifact` は検証済みのファイルシステムスナップショット（`RuntimeArtifact`）に対する `assertUnchanged()` チェックを返し、ダイジェスト検証と最終的なシングルパス鮮度チェックの間で実行されるオプションの `readDetails` コールバックを受け付けます。スナップショットが変更されると証明は無効になります。これは実行や有効化のための永続的な認可ではありません。

## デプロイメントを追跡する {#trace-a-deployment}

**Projects → Deployments** を開き、対象のスタックを選択します。追跡している操作とリリース ID および受信者を照合します。転送の完了は配信のみを確認するものです。ウィンドウを閉じる前に、各世代の起動と健全性を確認してください。

| ステージ | コマンドと証跡 |
| --- | --- |
| ビルド | `omnitron release plan-build <project> <stack>` は、選択された発行者と固定されたプロジェクトおよびフレームワークのコミットに対する Pipeline 定義を書き込みます。保存前に出力ファイルを確認してください。 |
| 検査 | `omnitron pipeline show <id>` は、環境変数値を含む保存済み定義を読み取ります。出力は非公開に保ってください。実行状態の確認には `omnitron pipeline status <runId>` を使用します。 |
| リカバリコピーの検証 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` は、登録されたノード上の停止済み PostgreSQL および MinIO コピーを検証します。 |
| マイグレーションのリハーサル | `omnitron stack prepare-rehearsal <project> <stack> <release>` は物理検証実行を使用します。その後、`omnitron stack rehearse-migrations <project> <stack> <release>` がそのプライベートコピー上でレビュー済みのアプリレジストリを実行します。 |
| 書き込み後の復帰テスト | `omnitron stack plan-recovery <project> <stack> <release>` は、復帰リリース、プローブコミット、および QA ノードに紐付けられた定義を生成します。その QA ステップでは、固定された検証器と入力を用いて `omnitron pipeline qualify-recovery` が実行されます。 |
| 受け入れの確認 | `omnitron stack check-release <project> <stack> <release>` は、ターゲットがこのリリースを受け入れるかどうかを報告します。何かを停止する前に、そのブロッカーを確認してください。 |

### 失われた応答をリカバリする {#recover-a-lost-reply}

まず `omnitron pipeline reconcile <runId>` で元の実行を検査します。リコンサイルはレシートを読み取ります。応答が欠落しているだけでは、受信者がすでに処理を実行したかどうかを判断することはできません。

- 選択したリリースについて、`omnitron stack confirm-start <project> <stack>` で**実行中の世代を確認します**。元の `--release`、`--manifest` ダイジェスト、および `--node-id` を指定してください。これにより、別のコピーを起動せずに実行中のアプリケーションが確認されます。
- 完全停止については、`omnitron stack confirm-stop <project> <stack>` で**元の操作を確認します**。`--operation`、`--source-node`、および `--source-host` をレビュー済みの停止操作と一致させてください。
- 中断されたローカルアップデートについては、`omnitron runtime update resume-apps <digest> <project> <stack>` で前提条件の失敗後にスキップされたアプリケーションをプレビューできます。`--review` を指定する前に、提案されたリストを確認してください。

### 中断されたインストールを検査する {#inspect-an-interrupted-installation}

中断されたパッシブステージについては、適格なインスペクターを使用して `omnitron fleet rollout inspect-stage-fence <node>` を実行してください。対応する Linux 管理者コマンドは `omnitron service inspect-stage-fence` です。`omnitron fleet rollout recover-stage-fence` またはローカルで対応する `omnitron service recover-stage-fence` を使用する前に、監視結果を保持し、ホストおよび再起動の証跡を確認してください。

`omnitron service recover-installation` は、停止したインストーラーとそのリースをレビューします。登録済みインスタンス上のレビュー済みリースのみを退役させてください。内部の `omnitron fleet retain-bundles` ステップはマネージドワークフローに属します。そのレシートは実行記録とともに保管してください。

## デーモンのライフサイクル {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

バックグラウンドでデーモンを起動します。現在の作業ディレクトリまたは上位ディレクトリにある `omnitron.config.ts` を自動検出します。

| オプション                   | 効果                                                                 |
| ---------------------------- | -------------------------------------------------------------------- |
| `-c, --config <path>`        | `omnitron.config.ts` の明示的なパス                                  |
| `-p, --project <name>`       | 初期プロジェクト名（デフォルト: CWD から自動検出）                   |
| `-f, --foreground`           | ターミナルまたはスーパーバイザーにアタッチした状態でデーモンを実行します |
| `--no-infra`                 | Docker インフラストラクチャのプロビジョニングをスキップします        |
| `--no-watch`                 | デーモン全体でファイル監視を無効にします                             |
| `--master`                   | 初回実行時: クラスター内のマスターとして構成します                   |
| `--slave [host:port]`        | 初回実行時: スレーブとして構成します（マスターアドレスは任意）       |
| `--webapp` / `--no-webapp`   | コンソール UI の自動起動を切り替えます                               |

フォアグラウンド起動では、制御が CLI の終了ハンドラーではなくデーモンのライフサイクルに渡されます。プロセスは初期化後も RPC の提供を継続し、シャットダウンは Titan が処理します。デーモンがすでに実行中の場合、別の `up --foreground` を実行するとその状態を報告し、2 つ目のコントローラーを起動せずに終了します。

### `omnitron down` {#omnitron-down}

デーモンを停止します。このスタンドアロンインストールが所有する管理対象のすべてのプロジェクト、スタック、およびインフラストラクチャコンテナをグレースフルに停止します。テキスト出力のみを行い（開始前に `--json` および `OMNITRON_OUTPUT=json` を終了コード `2` で拒否します）、シャットダウンに失敗した場合やデーモンに接続できない場合はゼロ以外の終了コードで終了します。

### `omnitron release preflight` {#omnitron-release-preflight}

ビルドツールの利用可能性、設定済みのビルダー容量、実行中およびキュー待ちのジョブ、ならびに共有ストアへの公開のサポート状況を検査します。CI やパイプラインのゲート向けに `--json` をサポートしています。

### `omnitron release builds [project]` {#omnitron-release-builds}

コントローラーのビルドジョブを一覧表示します。オプションで登録済みの単一 `[project]` に絞り込むことができます。エージェントや CI クライアント向けに `--json` をサポートしています。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

ゲート、進捗状況、最後のエラーを含む単一のビルドジョブを ID 指定で読み取ります。`--follow` を渡すとジョブが完了状態になるまでフェーズ遷移を監視します。`--json` をサポートしています。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

他のプロジェクトが保持しているスロットに影響を与えることなく、キュー待ちまたは実行中の単一のビルドジョブを ID 指定でキャンセルします。`--json` をサポートしています。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

コンソールのデプロイダイアログと同じ読み取り専用メソッドを使用して、ローカルまたはリモートスタックのデプロイ承認判定を読み取ります。`--json` をサポートしており、拒否された場合はゼロ以外の終了コードで終了します。

| オプション | 効果 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: 同じオーナーおよび保持されたコンテナ上でのアプリケーション再起動をレビューします |
| `--add-application <name>` | `--infrastructure preserve` と併用し、`stoppedStackReconciliation` をサポートする受信側で単一の独立したアプリケーション（起動依存関係やマイグレーションなし）を追加する操作をレビューします |
| `--return-expansion <digest>` | `--infrastructure preserve` と併用し、単一アプリケーション拡張からの復帰をレビューします（得られたレビューを `stack start --deployment-review <digest>` に渡します） |
| `--prepared <digest>` | 厳密に準備済みの置換ソースを再確認します |
| `--recovery-release <id>` | マイグレーション済みスキーマでの書き込みが適格とされた復帰リリースをレビューします |
| `--recovery-run <uuid>` | 復旧リリース用のネイティブ適格性確認実行 ID |
| `--recovery-probe <commit>` | 適格とされたアプリケーション復旧プローブの完全な Git コミット |
| `--first-write` | 加算的マイグレーションに対する監視対象アプリケーションおよび初回書き込み承認を検査します |
| `--verify-run <uuid>` | 初回書き込み検査中にネイティブのクローズ済み物理コピーを再読み込みします |

### `omnitron ping` {#omnitron-ping}

デーモンがソケット上で応答するかどうかをプローブします。終了コード `0` は到達可能であることを意味し、ゼロ以外はデーモンが停止しているか到達不能であることを意味します。テキスト出力のみを行います（`--json` および `OMNITRON_OUTPUT=json` は終了コード `2` で拒否されます。構造化された生存確認には `omnitron --json status` または `omnitron --json health` を使用してください）。

### `omnitron kill` {#omnitron-kill}

`omnitron down` が応答しない場合に、ローカルのデーモンプロセスを強制終了します。アプリケーションのグレースフルなドレインは行わないため、実行後に実行中のプロセスとオーナーのレシートを確認してください。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

プラットフォームのプロセスをオペレーティングシステムに登録します。レジデントモードでは、独立したガーディアンがバックエンドを監視する間、オーナーがアプリケーションの実行を維持します。結合モードでは、デーモンがアプリケーションプロセスも所有するため、デーモンの障害によってアプリケーションが中断される可能性があります。OS による監視とアプリケーションの監視では責務が分離されています。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron service install` | OS による監視を登録します。レジデントモードではバックエンドとオーナーが停止している必要があります |
| `omnitron service install --prepare` | プロセスを停止せずに、独立したオーナー/バックエンドのサービス定義を準備します |
| `omnitron service install --prepare --owner-runtime <sha256>` | 選択されたガーディアン/バックエンドとは別に、インストール済みのオーナーバージョンを準備します |
| `omnitron service initialize-system-slave [review] [--check]` | システムとユーザーの systemd マネージャーの両方が両方のロールが存在しないと報告している空の Linux インストール環境において、レジデントスレーブポリシー（`executionHost.enabled: true` を含む `config.json`）のみを確認（`--check`）または初期化します |
| `omnitron service publish-initial-system-plan [review] [--check]` | `service install --scope system --prepare` の実行後、空の Linux インストール環境で最初のプライベートなレジデント監視レコード（`supervision.json` および `execution/`）を確認（`--check`）または公開します |
| `omnitron service system-pair-initial <review\|install\|observe> --publication <base64url> [--review <digest>]` | 最初の停止状態の `/etc/systemd/system` ユニットペアをレビュー、インストール、または監視するための root オペレーターコマンドです（`OMNITRON_HOME`、`NODE_OPTIONS`、および `NODE_PATH` を含まないクリーンな環境で実行します）。`partial` の場合は終了コード `1` で終了します |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 専用の Linux サービスアカウントが検査済みの監視レコードを公開し、前のレコードを保持します。 |
| `omnitron service system-pair <action>` | ホスト管理者が専用の systemd ペアをレビュー、インストール、または起動します。インストールおよび起動には完全一致するレビューが必要です。 |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | 専用の Linux サービス ID の下で、保持されている両方のランタイムプレビューを読み取ります。 |
| `omnitron service system-transition <operation>` | レビュー済みの systemd ペア遷移（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、`verify-forward`、`retire`）を監視します。`--recovery-review` は非互換により拒否されたダイレクトオペレーターを置換する際に先行する `prepared.json` の SHA-256 を受け付け、`--retention <hex>` は確認済みのコールドアップデート後に置き換えられた旧ランタイムを削除する `retire` を駆動します（隠しコマンド `omnitron service system-seal` は未確認のダイレクト準備を封印し、隠しコマンド `omnitron service system-revalidate` は封印された保持スタック起動選択を 1 回更新または監視します）。 |
| `omnitron service receiver-completion --request <base64url>` | アップロードを再実行することなく、独立したインスペクターを介して、保持されている検証済みソースから未解決のパッシブレシーバーインストールを完了します。 |
| `omnitron service receiver-retention --request <base64url>` | 通常の後継インストール後に、以前のパッシブレシーバーステージから検証済みの重複した `source/` および `runtime.tgz` のみをリタイアさせます。 |
| `omnitron service user-enrollment --request <input>` | 読み取り専用の Linux ユーザーマネージャー登録検査です（`--json` が必須。リースチャレンジや変更は発行しません）。 |
| `omnitron service user-operator <operation> --review <digest>` | アクティブな Fleet リースの下で、適格かつ非アクティブな Linux ユーザーマネージャーオペレーター（`inbox`、`place`、`inspect`）を受信または検査します。 |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | 変更を発行することなく、アクティブな Fleet リースの下で Linux ユーザーマネージャーの提案を準備します。 |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | 登録済みホスト上で検証済みオペレーターと Fleet ユーザープランをバインドします（または保持された承認を検査します）。 |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | アクティブな Fleet リースの下で、承認された正確なユーザーマネージャーコマンドを 1 回実行（`execute`）または監視（`observe`）します（隠しコマンド `omnitron service user-pair-maintenance --selector <hex>` はレビュー済みのゲートウェイ保留を処理し、隠しコマンド `omnitron service user-pair-retention --request <hex>` は確認済みのコールドアップデート後に置き換えられた Linux ユーザースコープランタイムをリタイアさせます）。 |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Linux システム配信遷移中にレガシーのパッシブステージングフェンスを検査または復旧します |
| `omnitron service recover-installation` | 中断された OS サービスインストールを検査または復旧します |
| `omnitron service uninstall` | 監視対象のデーモンを停止し、サービスを削除します |
| `omnitron service status` | OS が監視しているかどうか、および OS が報告している状態を確認します |

準備処理では、デフォルトで両方のロールが選択された封印済みランタイムに設定されます。`--owner-runtime` を指定すると、すでにインストールされ検証済みの別のオーナーを完全な SHA-256 で選択します。そのネイティブ実行ファイルおよび宣言された機能は、選択されたバックエンドの要件を満たしている必要があります。レビュー済みのシャットダウン後に、同じオーナーハッシュ、選択されたバックエンドハッシュ、およびサービススコープを指定してインストールしてください。異なるインストール済みロールをレビューするには、停止中に `service install --prepare` を再度実行します。保存されたプランは、引き続き同じインスタンス、実行ディレクトリ、スコープ、およびネイティブサービスに属している必要があります。検証済みのプライベート環境は、現在のシェルに存在しないシークレットを含めてそのまま保持されます。保存されたレコードが無効な場合、準備は拒否されます。インストール処理はランタイム操作ロックの下で厳格なロール一致を維持し、プロセスの停止とネイティブサービスの休止状態を要求します（PID が存在しないだけでは不十分です）。サービスの停止、フォールバックの選択、または古いオーナーの機能の自動アップグレードは行いません。バックエンドのみの更新には `backend upgrade` を使用し、現在のオーナーをそのまま維持します。

| プラットフォーム | スコープ（`--scope user\|system`） | 書き込まれる内容 |
| ---------------- | ---------------------------------- | ---------------- |
| macOS | `user`（マスターのデフォルト） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（レジデントモードでは `dev.omnitron.owner.plist` も追加） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（レジデントモードでは `dev.omnitron.owner.plist` も追加） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（レジデントモードでは `omnitron-owner.service` も追加） |
| Linux | `system`（スレーブのデフォルト） | `/etc/systemd/system/omnitron-daemon.service`（レジデントモードでは `omnitron-owner.service` も追加） |

**再起動はクラッシュ時のみ行われる**ため、`up` と `down` の意味はこれまでと変わりません。グレースフルな `omnitron down` は終了コード 0 で終了し、停止したままになります。クラッシュまたは `SIGKILL` による異常終了時には再起動されます（launchd では `KeepAlive={SuccessfulExit:false}`、systemd では `Restart=on-failure`）。サービスをインストールしても、`down` が使えなくなるわけではありません。

結合モードでは、スーパーバイザーは `omnitron up` がフォークするのと同じ `daemon-entry.js` を実行します（2 つのランチャーを持つ 1 つのデーモンコードパス）。そのエントリーポイントが単一インスタンスの PID ガードを保持しているため、両者が同時にバインドすることは決してありません。

## 開発 SDK {#development-sdk}

Omnitron 0.4.9 以降、ソースアプリケーションを起動または再起動すると、起動前に既存の esbuild コンテキストが更新されます。修復されたパッケージのインストールは、アプリケーションのソースファイルが変更されていなくても再解決されます。CLI および RPC は、オンライン状態が確認されたアプリケーションに対してのみ成功を報告します。失敗した起動や進行中の起動は、再試行する前に状態を確認してください。

| コマンド | 結果 |
| --- | --- |
| `omnitron sdk init` | コンシューマーワークスペースの pnpm フックと配布ロックファイルを準備します |
| `omnitron sdk dev [checkout]` | ローカル SDK を選択して監視します。`--stack <name>` を指定すると、監視対象のローカルアプリケーションの更新が有効になります。`--reuse-only <digest>` を指定すると、再ビルドせずに検証済みビルドを再利用します |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK をビルドし、レビュー済みのインフラストラクチャ上で停止中のローカル作業ツリーを起動して監視を継続します。単発実行するには `--no-watch` を追加します。 |
| `omnitron sdk status [--stack <name>] [--explain]` | インポートを検証し、アクティブなソースを表示します。スタックを指定した場合は、その SDK 出力と現在のオーナー世代を記録された更新レシートと比較します。`--explain` は、オーナーに問い合わせることなく（`admission: "not-checked"`）、ローカルレジストリのメタデータ、チェックアウトのリビジョン/ツリー、ロックファイル/入力、解決された SDK バージョン、および `previous.identity`（`device-changed-without-uuid`、新しい macOS レシートは APFS ボリューム UUID + inode をバインドします）のオフライン診断を実行します。グローバルの `--json` に対応しています。 |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | 他のスタックに影響を与えずに、変更されていない承認済みレジストリ SDK 上で 1 回の新規 `preserve` 起動（または宣言された `staticCheckoutFiles` のみに限定された変更）を確認します。リポジトリのオブジェクト形式に一致する小文字の完全な SHA-1（16 進数 40 文字）または SHA-256（16 進数 64 文字）のコンシューマーコミット ID を受け付けます。 |
| `omnitron sdk prepare [checkout] --check` | 次の開発用選択にリカバリスナップショットが必要かどうかを確認します。コンシューマーがサービス提供中にスナップショットを保持するには `--check` を省略します。 |
| `omnitron sdk reconcile --stack <name> --check` | 記録された SDK 起動をオーナーと照合して検査します。承認された起動を確定するには `--check` を省略します。 |
| `omnitron sdk adopt --stack <name> --check` | コンシューマーが停止した状態で現在のファイルをレビューします。`--review <digest>` を指定すると、レビュー済みの状態を受け入れ、以前の不確実な試行を履歴に保持します。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 明示的なロールバックアーティファクトを使用して、レビュー済みの凍結レジストリ SDK 移行を復元または準備します（完全な SHA-1/SHA-256 コンシューマーオブジェクト ID を検証します。以前の SDK レシートがない初回移行では、`plan.before.rollbackPatch` の下にロールバック用の正確なコミット済み `@omnitron-dev/prism` パッチを 1 つ保持できます。異なる pnpm を固定しているピアのローカルプロジェクトを検査する場合は、`OMNITRON_SDK_INSPECTION_PNPM` に pnpm バイナリの絶対パスを設定してください） |
| `omnitron sdk vendored` | コミット済みの SDK アーカイブを復元し、ロックファイルの整合性、インストール済みファイル、および推移的パッケージを検証します |
| `omnitron sdk recover [--stack <name>]` | 再ビルドやインストールを行わずに、保持された SDK バイトデータと依存関係バインディングを復元します |

各コマンドは `--project-dir <path>` を受け付けます。開発者による選択はマシンローカルです。ウォッチャーは `sdk dev` のフォアグラウンドで実行され、選択を保存してもバックグラウンドウォッチャーは作成されません。そのコマンドを実行したままにするか、終了後に再開してください。

`recover` を実行するには、ファイル所有権が検証された保持済みの移行状態と、ソースアプリケーションの停止が必要です。`--stack` を指定すると、指定されたローカルスタックもチェックします。中断されたビルドやインストールの前に所有権が記録されていなかった無関係な編集や出力の上書きは拒否されます。リカバリはバイトデータとバインディングを復元しますが、アプリケーションの再起動や準備完了の認定は行いません。作業を再開する前に、`sdk status` とレビュー済みのスタック状態を確認してください。

Omnitron 0.4.9 以降、`sdk status` は現在の Turbo ビルド入力、ネイティブ Node プロデューサー、および出力ダイジェストも検証します。これらが保存されたビルドチェックポイントと一致する場合にのみ、最新のビルドとして報告します。ソースや依存関係の変更、不完全なビルド、または古いチェックポイントがある場合は、`sdk dev` で再ビルドする必要があります。検査によってアプリケーションのインストール、ビルド、または再起動が行われることはありません。

確定済みのレジストリ SDK インストールを実行しているスタックに対して、`sdk status --stack` は承認された一連の `local-sync` ランタイム更新によって生成された新しいアプリケーション世代も検証します（リンクされた `registeredPath` が物理的な `root` に解決され、サービス中の世代、オーナー ID、保持された停止 ID、およびインベントリが prepare、admit、restore、accept の各段階で一致する場合に、`runtime update prepare` によって添付された読み取り専用の `registrySdk` ベースラインを使用します）。`registrySdk` は `sdk status --stack` 専用のベースライン証跡であり、インストールレシートを変更したり、SDK の選択、リカバリ、照合、または移行を承認したりすることはありません。また、中止された計画、ロールバック、通常の停止/起動、`preservationRenewal`、または変更されたチェックアウトによって発行されることもありません。SDK の保持中、進捗行は完了した通常ファイル数、シンボリックリンク数、および論理 MiB を最大でも 2 秒に 1 回（および `verify` 時に 1 回）報告します。起動レビューの失敗時には構造化された `[<code>]` 診断（`native-probe-failed`、`infrastructure.preservation-blocked`、`infrastructure-review-changed`、`infrastructure-review-unavailable`、`infrastructure-review-invalid`、`infrastructure-review-required`）が出力され、チェックアウト検証では `SDK consumer` と `SDK rollback checkout (--previous)`、および未コミットの変更と一致しない `scopedReview` コミットを区別しながら、影響を受ける `<project>/<stack>` を明示します。

SDK の監視には、ファイルシステム監視のために Xec Loader が使用されます。Omnitron 0.4.9 以降、監視対象のディレクトリと共有ファイルは Turbo タスクグラフに従い、変更にビルドが必要かどうかは Turbo の入力によって決定されます。ジェネレーターや共有設定を含め、ビルド入力を Turbo で宣言してください。サポートされていない監視ルートや無制限の監視ルートは明示的なエラーを発生させます。アトミック保存は検出され、変更は統合され、ビルド中に行われた編集はその後に処理されます。生成された出力やインストールされた依存関係によって再ビルドのループが引き起こされることはありません。キャンセルするとウォッチャーが閉じられ、アクティブなビルドが完了するまで待機します。
詳細は[ローカル SDK 開発とレジストリデプロイ](./releases.md#local-sdk-development-and-registry-deployments)を参照してください。

## プロジェクト管理 {#project-management}

*プロジェクト*とは、複数の名前付きスタックを持つ 1 つのリポジトリのことです。リポジトリを 1 回登録すると、サブディレクトリの設定がそのオーナーにスタックを提供します。構成方法と安全な統合については、[プロジェクトとスタック](./projects.md)を参照してください。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | リポジトリを 1 回登録します |
| `omnitron project configuration list <project>` | 所有している設定ソースを一覧表示します |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | すべてのソーススタックをインポートします。オプションの `--registration` を指定すると、古い名前空間を保持します |
| `omnitron project configuration detach <project> <name>` | アプリケーションを再起動せずに、インポートされたソースをスタンドアロン登録として復元します |
| `omnitron project topology`（任意のプロジェクト、`--stack <name>`） | 設定された依存関係とカバレッジ警告を表示します。グローバルの `--json` に対応しています |
| `omnitron project list`（エイリアス `proj list`） | 登録済みのプロジェクトを一覧表示します |
| `omnitron project remove <name>` | 登録を解除します（ファイルは削除しません） |
| `omnitron project scan` | アプリケーションのブートストラップをスキャンし、インフラストラクチャ要件を報告します |

エイリアス: `omnitron proj` は `omnitron project` と同じように動作します。

## スタック管理 {#stack-management}

*スタック*（stack）とは、プロジェクト内の名前付き環境のことです（典型的な値: `dev`、`staging`、`prod`）。スタックは、デプロイメントとインフラストラクチャの適用範囲をプロジェクトのアプリのサブセットに限定します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（エイリアス: `stacks list`） | すべてのプロジェクトにわたる全スタックを表示します（`-p, --project` でフィルタリング可能） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 新しいスタックを作成します（`-t, --type local\|remote\|cluster`、デフォルト `local`、`-a, --apps` カンマ区切りのアプリ名または `all`、デフォルト `all`） |
| `omnitron stack delete <project> <stack>` | スタックを削除します |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | スタック内のアプリごとのステータスを表示します（オプションでリモートデプロイメントの確認待機を行います） |
| `omnitron stack progress <project> [stack]` | スタック、ノード、およびアプリごとの最新のリモート転送観測結果を、操作 ID およびリリース ID（存在する場合）とともに表示します |
| `omnitron stack diagnose <project> <stack>` | 起動前の読み取り専用の前提条件チェックおよび予定されている変更を表示します |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | 管理者による[保持されたコンテナ観測結果](#revalidate-local)のプレビューまたは確認を行います（`--checkout-restart` はチェックアウトゲートウェイ再起動リカバリ以前のローカルバックエンドを橋渡しします）。アプリケーションは検出された状態（停止または実行中）のまま維持されます。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | 保持されたコンテナを持つ実行中のローカル作業ツリースタック上で、管理者による[ローカルゲートウェイ Lua リロード](#reload-local-gateway)のプレビューまたは確認を行います（`--revalidate` は Docker 再起動後のチェックを実行します）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [アプリケーションを起動せずに、コールドスタート後のローカルゲートウェイ変更をレビューします。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 設定されたストアから不足しているリリースを取得し、ターゲットのアドミッションを確認して、ローカルまたはリモートスタック上にアーカイブをステージングします |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | スタックを起動します。明示的に指定したリリースは永続的なローカル選択となり、以降の起動でも再利用されます。`--infrastructure preserve` を指定した場合、`--add-application` / `--return-expansion` によって単一アプリケーションの拡張を適用または取り消しできます。 |
| `omnitron stack start <project> <stack> --working-tree [--infrastructure preserve --review <digest> --wait-healthy <1-3600>]` | 停止中のローカルスタックを登録済みソースから起動し、リリース選択をクリアします。リリース専用スタックではこのオプションは拒否されます。確認済みの `--keep-infrastructure` 停止の後に `--infrastructure preserve --review <digest> --wait-healthy <seconds>` を渡すと、承認された同一プロセス世代に対する 2 回の独立した正常（healthy）観測が完了するまで待機します（`--json` 出力の `stopOperationId` および `infrastructureReview` に記録され、`--dry-run`、`--release`、`--prepared`、`--reinstall`、`--allow-dirty`、`--deployment-review` とは併用できません）。応答の喪失やタイムアウトが発生した場合は、次の操作を行う前に `omnitron stack status <project> <stack> --json` を確認してください。 |
| `omnitron stack resume <project> <stack>` | 確認済みクラスター停止状態のノード上で、保持されているリリースを再開します。部分的な結果や未確認の結果の場合は非ゼロの終了コードで終了します。`--json` 出力で各ノードを確認してください。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | `--dry-run` ですべてのターゲットを検査します。デフォルトではボリュームを保持したままアプリケーションとコンテナを停止します。コンテナと所有権を保持したままアプリケーションのみを停止するには `--keep-infrastructure` を追加します。実行時には同じモードとダイジェストを使用してください。 |
| `omnitron stack runtime <project> <stack>` | ランタイム詳細（コンテナ、ポート）を表示します |

アプリケーションのみのメンテナンス停止は、自動アプリケーション再開も無効化し、選択されたリリースを保持します。バックエンドまたはオーナーが再起動しても自動的には再起動しないため、明示的に `stack start` を使用してください。両方の停止モードは、同じ権限、レビュー、実行フェンス、およびノードごとのレシートを共有します。保持を確認できないレガシーなリモートノードは、破壊的なフォールバックを受けるのではなく準備をブロックします。[確認済みスタック停止](./projects.md#confirmed-stack-stops)を参照してください。

### ローカル Docker の再起動後 {#revalidate-local}

同じコンテナが再び正常（healthy）になったものの観測された世代が変化した場合、管理者は実行中のバックエンド上で証拠をレビューできます。これには、自身のインフラストラクチャを所有する登録済みのローカルスタック、保持された割り当て、および既存の preserve 起動承認が必要です。

```bash
omnitron --json stack revalidate sample dev
```

プレビュー内のプロジェクト、スタック、コンテナ ID、および変更点を比較してください。確認するかどうかを決定する前に `data.launch` を確認してください。

| 変更内容 | `data.launch` | 確認の効果 |
| --- | --- | --- |
| 承認が引き続き一致している | `unchanged` | 保存された起動承認が最新のまま維持されます。 |
| ネイティブの観測結果のみが異なる | `renew` | Omnitron はその観測結果を使用して承認を更新します。 |
| 新しい証拠から前回の起動を再現できない | `separate-review-required` | 監視は新しい観測結果を受け取ります。保存された起動状態は変更されません。 |

起動自体に個別のレビューが必要な場合は、`omnitron stack start sample dev --infrastructure preserve --dry-run` で検査してください。

確認するには、正確な `data.digest` を `omnitron stack revalidate sample dev --review <digest>` に渡します。これによりコンテナが再検査されます。コンテナの置き換えや、オーナー、設定、またはイングレスバインディングの変更があると、確認はブロックされます。どちらのステップでも、アプリケーションの起動、コンテナのプロビジョニング、リリースの選択、マイグレーションの実行は行われません。

### ローカルゲートウェイ Lua モジュールのリロード {#reload-local-gateway}

保持されたゲートウェイコンテナを持つ、実行中かつ独立して所有されているローカル作業ツリースタックでは、管理者はアプリケーションを停止したりコンテナを置き換えたりすることなく、2 つの異なる 40 文字の Git コミット間で変更された既存の単一の `lua/*.lua` ファイル（モード `0644`）をレビューしてリロードできます。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

プレビューではローカルの Git オブジェクトから両方のコミットを読み取り、HEAD・Git インデックス・ライブマウントされたファイルが `--to` と一致することを検証し、4 つの読み取り専用ゲートウェイマウント（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`）を検証した上で、64 文字の SHA-256 `digest` とともに `operation: "reload"`（以前に確認済みのリロードがモニターの調整のみを待っている場合は `"adopt"`）を返します。`--review <digest>` で確認します。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

リロードは OpenResty 設定をテストし、`~/.omnitron/gateway-reloads/<container-id>/checkout.json` 配下にプライベートなインテントレシートを記録し、`HUP` シグナルを 1 回送信し、同じマスター配下の置換ワーカーを待機した上で、`launch` が `renew` の場合にのみ保存された起動承認を更新します。確認中に RPC 確認応答が失われた場合、CLI は `outcome: "unknown"` とともに非ゼロの終了コードで終了し、自動リトライは行いません。次の操作を行う前に、スタックを検査して再度プレビューを実行してください。

無効化されたローカルスタックの場合は、現在完了している `--keep-infrastructure` 停止と併せて `--retained-stop <uuid>` を使用してください（アクティブなインフラストラクチャモニターが実行されていないコールドゲートウェイ停止では、`stack stop --keep-infrastructure --dry-run` で `coldGateway: true` が設定され、独立したインベントリ確認に加えて明示的な `--review <digest>` が必要となり、`retainedGatewaySha256` が記録されます）。`--revalidate` と `--retained-stop` は相互に排他的であり、`--retained-stop` は小文字の v4 UUID でなければなりません。保持されているすべてのコンテナ ID、起動時刻、および Lua ハッシュを確認してください。`--review <digest>` を追加する際は、同じコミットおよび停止 UUID を維持してください。プレビューと確認は `savedStart: null` および `launch: "separate-review-required"` を報告します。アプリケーションは停止したままになります。ゲートウェイレシートは SDK、バックアップ、またはデータベースマイグレーションを承認するものではありません。

### 保持されたインフラストラクチャでの再起動 {#restart-with-preserved-infrastructure}

保持されたリリースについては、実行前に保持起動（preservation start）を検査してください。

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

レビュー済み停止の後は、返されたダイジェストをその起動にそのまま使用します。

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保持起動では、リリースのアドミッションとネイティブインフラストラクチャの証拠を再確認します。プロビジョニング、セットアップ、マイグレーション、静的ファイルのアップロード、および環境プロビジョニングはスキップされ、不一致がある場合は起動が拒否されます。ランタイムやインストールパスの変更によって以前のダイジェストが無効になり、新たなレビューが必要になる場合があります。

`stack stop --keep-infrastructure` は保持ポリシーを永続的に選択します。通常の起動や自動起動によって、これが暗黙的に調整（reconciliation）へ置き換えられることはありません。明示的な `--infrastructure reconcile` は、個別にレビューされるプロビジョニング、セットアップ、およびマイグレーション操作です。責任の境界については、[インフラストラクチャの所有権](./infrastructure.md#infrastructure-ownership)を参照してください。

初回起動前、または環境を変更した後は、次のように実行します。

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

同じレポートが Console の **Stacks → Diagnose** にも表示されます。JSON には `checkedAt`、`durationMs`、`status`、構造化された `checks`、および明示的な `deferred` カバレッジが含まれます。終了コード `0` は前提条件チェックに合格したこと（予定された作成やダウンロードがある場合も含む）、`1` はブロッカーが見つかったこと、`2` は証拠が不完全であるかリクエストが失敗したことを意味します。前提条件チェックの成功は、データベースマイグレーションやアプリケーションの起動を保証するものではありません。プロビジョニングやマイグレーションは実行されません。

ローカル Docker のチェックには、宣言されたコンテナの所有権、仕様変更、ヘルス状態、イメージおよび名前付きボリュームの可用性、バインドマウント、ホストポートの競合が含まれます。リモートターゲットホストのチェックは明示的に不完全なままとなっており、`infra inspect` および `node check` が補完的な証拠を提供します。プロジェクト設定はデーモンに読み込まれている設定が使用されるため、プロジェクト設定ファイルを編集した後はリロードしてください。

### 停止したスタックをレビュー済みノードへ移動する {#move-a-stopped-stack}

| コマンド | 確立する内容 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 適格なビルドマシン上でポータブルなデプロイメント宣言をキャプチャします。 |
| `omnitron stack review-host-bindings <project> <stack>` | リリースおよび受け取り側（recipient）のパブリックホスト設定とユニットダイジェストを読み取ります。 |
| `omnitron host-config attest <profile>` および `omnitron host-config receive <ticket>` | インストール済みのプライベート設定を証明（attest）し、Linux 受け取り側での短期間のパッシブインストールを認可します。 |
| `omnitron stack install-host-configs <project> <stack>` | 受け取り側のチケットを使用して、レビュー済みのホスト設定をインストールします。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 標準入力から読み取ったソルト付きフィンガープリントを使用して、発行済みの Monero メインネットサブアドレスをウォレットと照合します。 |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 停止したスタックのリリースと受け取り側をレビューします。返されたダイジェストを `--review` に渡すとその配置が記録されます（起動の確認には `stack confirm-start --journal-run <ids...>` を使用します）。 |

配置決定（placement decision）によって移動先が特定されます。起動後にランタイムのヘルス状態およびアプリケーションデータを確認してください。[リリースライフサイクル](./releases.md)

## アプリケーションのライフサイクル {#app-lifecycle}

`omnitron watch` は、1つのアプリケーションに対するソース監視を制御します。`omnitron watch status <app>` で登録状態を確認し（登録が存在する場合は `Source build <state> · attempt <N> · accepted <N|none>` を出力します）、`omnitron watch suspend <app>` でプロセス実行中に監視を一時停止し、`omnitron watch resume <app> <receipt>` で今後の変更に備えてその登録を復元します。

これらのコマンドは `[app]` 引数を受け付けます。アプリケーションを指定しない場合は、管理対象の**すべての**アプリケーションに対して実行されます。

`start`、`stop`、および `restart` はテキスト出力のみを行い、アクションを開始する前に `--json` および `OMNITRON_OUTPUT=json` を拒否します。実行後のアプリケーション状態を構造化して確認するには、`omnitron list --json` を使用してください。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron start [app]` | 実行中のデーモン経由で指定したアプリケーションを起動します。フリート全体の起動では、停止中のデーモンも起動できます。 |
| `omnitron stop [app] [-f]` | 選択したアプリケーションを停止します。強制停止を要求する場合は `--force` を指定します。 |
| `omnitron restart [app]` | 停止 + 起動 |
| `omnitron reload [app]` | 指定した bootstrap アプリケーション配下の監視対象子プロセスを順次リロードし、最初の子プロセスの失敗、ID の変更、または 30 秒のヘルスチェックタイムアウトで停止します。Classic アプリケーションは再起動されます。現在の一括コマンドでは完全な再起動が呼び出されます。 |

リクエストを1つのプロセスグループに限定するには、`omnitron start project/test/api` や `omnitron stop project/test/api` のような完全なアプリケーション名を使用します。既存のアプリケーションは、プロジェクトのリロード後も含めて、登録済みの起動定義を使用します。2つのスタックで共有されている短縮名を使用する場合は、オペレーターが完全な名前を選択する必要があります。登録済みハンドルが見つからない場合、start および restart は一致するプロジェクトおよびスタックからの宣言を受け入れます。名前指定の起動でデーモンに到達できない場合は、エラーで終了します。`omnitron up` でデーモンを起動すると、設定済みのスタックも起動できます。管理対象のすべてのアプリケーションを対象にするには、`omnitron stop all` を使用します。これらの操作には応答可能なデーモンが必要です。デーモンが利用できないというメッセージや接続の切断が発生した場合は、やみくもに再試行するのではなく、必ず `omnitron list --json` で観測されたアプリケーション状態を確認してください。明示的なデーモンのシャットダウンには `omnitron down` を使用します。

名前指定の `stop` は現在のプロセスグループを制御しますが、有効化されたスタックにおけるアプリケーションの除外を永続化するわけでは**ありません**。その後のスタック起動や起動時の復旧によって、そのアプリケーションが再び起動される可能性があります。停止レシートの成功を、代替プロセス向けにポートやワークロード ID が利用可能なままであることの保証として使用しないでください。`stack stop` は**スタック全体**に対する永続的な意図を記録するものであり、同じスタック内の他のアプリケーションをアクティブに保ったまま1つのアプリケーションだけを除外する代替手段ではありません。[スコープ付きオーナー契約](./backend-handoff.md#owner-compatibility)が低レベルのフェンスを提供していますが、公開されているアプリケーション単位のライフサイクルではまだその保証は公開されていません。

## 情報確認 {#information}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron list` (エイリアス `ls`) | アプリケーションごとに1行、続けてトポロジープロセスごとに1行を表示 |
| `omnitron status` | デーモン全体の概要（アプリケーション、稼働時間、リーダー、インフラ） |
| `omnitron config [--json]` | 解決済みのエコシステム設定を出力 |
| `omnitron init [--force]` | カレントディレクトリにスターターを作成します。既存の設定を上書きするには確認または明示的な `--force` が必要です。 |
| `omnitron init --existing --check` | 既存のパッケージまたはワークスペースに対するフレームワーク宣言と設定をプレビューします。 |
| `omnitron init --existing` | 登録用に空のアプリケーションおよびスタック設定を書き込みます。 |

上書きプロンプトを Ctrl+C でキャンセルすると、既存の設定が保持され、終了ステータス `130` で終了します。非対話型で置き換える場合は `--force` が必要です。Omnitron 0.4.15 以降では、`--automation`、`--database`、および `--service` によって新しい[プロジェクトスターター](./projects.md#choose-a-project)の独立した機能を選択できます。既存のワークスペースについては、[登録ウォークスルー](./projects.md#bring-an-existing-project)に従ってください。

**`omnitron list` の子行の読み方。** インデントされた各行はアプリケーションのプロセストポロジーの1エントリであり、そのうちの2つの列は単一の数値では表せない情報を示しています。

プールエントリ（`instances > 1` を宣言しているもの）は複数のプロセスを実行し、行にはそのうちの1つの PID が出力されるため、稼働中のワーカー数も `transform (worker) ×2` のように表示されます。その数がトポロジーの宣言値から乖離している場合は黄色で `×1/2` と表示され、`doctor` も同じ乖離を検出事項として報告します。

その行の再起動回数を計測する対象がない場合、`RST` には `0` ではなく `-` が表示されます。スーパーバイザーは子プロセスごとに再起動回数を保持しますが、プールはスーパーバイザーの子ではないため、プール行では追跡対象外であることを正確に示す必要があります。`0` にすると、「一度も再起動されていない」ことと「計測されていない」ことの区別がつかなくなるためです。

`UPTIME` はアプリケーション全体ではなく、その行に PID が表示されているプロセスの稼働時間です。1週間稼働しているアプリケーションの配下で1時間前に再起動した子プロセスの場合、稼働時間は1時間と表示されます。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

このコマンドは、Console の **System** と同じ境界付きコレクターを使用します。名前指定のノードには認証済みメッシュ経由でクエリが送信されます。JSON にはターゲット、収集タイミング、完全性、および完全なスナップショットが含まれます。コレクター単位の失敗を確認するには `snapshot.unanswered` を調べてください。終了コード `1` は、読み取り値が利用不可、古い、または部分的であること、あるいはホストクロックが進みすぎていることを示します。その場合でも、成功したすべての計測値は JSON に含まれます。

スタックの起動結果も JSON で公開されます。`outcome: "confirmed"` となるには、スタックが実行中であり、報告されたすべてのアプリケーションがオンラインで、かつ欠落したインフラストラクチャやノードが存在しないことが必要です。部分的な応答には影響を受けたリソースが含まれ、終了コード `1` が設定されます。トランスポートタイムアウトが発生した場合、結果は未確認のままとなります。リクエストを再実行する前に、スタックとデプロイ履歴を確認してください。

## モニタリング {#monitoring}

常駐モードでは、独立したオーナーサービスとバックエンドガーディアンサービスを使用します。準備手順、クラッシュ復旧、システムスコープ、およびオーナー障害の境界については、[バックエンドの置き換え](./backend-handoff.md#independent-os-supervision)を参照してください。

### `omnitron logs [app]` {#omnitron-logs-app}

ログを末尾から表示します。デーモン自身のログを読む場合は `[app]` を省略してください。

| オプション | 効果 |
| ------ | ------ |
| `-f, --follow` | 新しいエントリをストリーミング表示 |
| `-n, --lines <N>` | 最新の N 件を表示（デフォルト `50`） |
| `-l, --level <lvl>` | `trace`、`debug`、`info`、`warn`、`error`、または `fatal` の最小重大度。完全一致を指定する場合は `unknown` またはアプリケーション定義のレベルを使用します。 |
| `-g, --grep <pattern>` | メッセージの正規表現でフィルタリング |
| `--file` | ログファイルから読み取り（デーモンがオフラインの場合は自動フォールバック） |
| `--status` | ローカルキャプチャ、永続キュー、およびデータベースのコミット状態を表示 |
| `--node <name-or-id>` | 登録済みのリモートノード1台からレプリケートされたレコードを読み取り（ローカルファイルへのフォールバックは行いません） |

本番環境の診断には完全なアプリケーションハンドルを使用してください:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` はレジストリを通じてノード名または一意の ID プレフィックスを解決し、Console と同じ `OmnitronLogs.streamLogs` コントラクトを使用します。`--node` と `--file` は同時に指定できません。ローカルマシンを対象にする場合は `--node` を省略してください。JSON 出力にはソースとノードが記録されます。結果が空であっても、リクエストが発生しなかったことを示すものではありません。

### `omnitron monit` {#omnitron-monit}

プロセスごとのライブ状態、CPU、RSS メモリ、および再起動回数を表示する対話型ターミナルダッシュボードです。終了するには `q` を押します。`--json` は拒否されます。

### `omnitron health [app]` {#omnitron-health-app}

`titan-health` インジケーターに基づく、デーモンおよびアプリケーションの複合ヘルスレポートです。デーモン全体のサマリーを表示する場合は `[app]` を省略します。`--json` をサポートし、全体のステータスが degraded または unhealthy の場合はゼロ以外の終了コードで終了します。

### `omnitron metrics [app]` {#omnitron-metrics-app}

現在の CPU、メモリ、レイテンシ、RPC カウンター、およびメトリクスストレージの確認状態（`storage.status`）のスナップショットです。`--json` をサポートしています。

| オプション | 効果 |
| --- | --- |
| `--local-postgres-waits` | ローカルのコントロールプレーン PostgreSQL プロファイルを使用して、集約ウェイト、テーブルカウンター、データベース全体の `databaseBytes`、リレーションサイズ（`metrics_samples`、`logs`、`sync_ingested`）、および `metrics_samples` のインデックスサイズ／スキャン回数を調査します |

### `omnitron telemetry reset` {#telemetry-reset}

管理者は CLI または Console で、メトリクスと運用ログを個別にリセットできます。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理者は `--dry-run`（デフォルト）を使用して、選択した履歴のサイズをプレビューできます。`--scope` には `metrics`、`logs`、または `both` を指定できます。`--review` と `--receipt` には小文字の v4 UUID が必要であり、互いに組み合わせたり、`--dry-run` と併用したりすることはできません。重複する `--scope`、`--review`、`--receipt` フラグや余分な位置引数は拒否されます。リセットを実行すると、コントローラーの PostgreSQL データベース（`public.metrics_samples` および／または `public.logs`）内のすべてのアプリケーションについて、同期済みのコピーを含め該当履歴が完全に削除されます。監査レコード、同期レシート、ログファイル、バックアップ、およびリモートデータベースはそのまま残ります。リセット後に、キューに入っていたエントリや新しいエントリが表示される場合があります。

2分以内に同じセッションおよびスコープで、`--review <uuid>` を指定して1回確認を行います。開始前の検証に失敗した場合は `outcome: "not-started"` が報告されます。確認応答が失われた場合、CLI は終了ステータス `1` で終了し、`{ scope, outcome: "unknown", receiptCommand }` を返します。その場合はリセットを繰り返さず、同じスコープで `--receipt <uuid>` を確認してください。

### `omnitron health-check [app]` {#omnitron-health-check-app}

アプリケーションが報告するヘルス状態、宣言されたレディネス、および HTTP/TCP の可用性をチェックします。プロセスが生存していることや HTTP 200 が返ることは、失敗したアプリケーションチェックを上書きできません。アプリケーション名を省略した場合は、すべてのローカルアプリケーションと宣言されたスタックインフラストラクチャが対象になります。

同じ構造化レポートを取得するには、`omnitron --json health-check [app]` を使用します。人間向けモードと JSON モードのどちらも、いずれかのチェックが degraded または unhealthy の場合は終了ステータス `1` で終了します。JSON 出力には個々のチェックとその理由が保持されます。

### `omnitron discover` {#omnitron-discover}

`OmnitronDiscovery.scanAll` を通じてローカルの Docker コンテナーおよび登録済みの SSH ホストをスキャンし、まだレジストリで追跡されていない Omnitron 管理のプロセスやコンテナーを検出します。既存のフリートを取り込む際に便利です。

## スケーリング {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

実行中の bootstrap アプリケーションで、宣言された1つのプロセスプールのサイズを変更します。プロセス名の指定は必須です。classic アプリケーションおよびシングルトンプロセスはサイズ変更できません。カウントは正の安全な整数（safe integer）である必要があります。固定プールは `1` から設定された `maxInstances`（最大値が設定されていない場合は宣言されたサイズ）までを受け付けます。自動プールは宣言された初期サイズを最小値として維持し、設定された最大値、または省略時は初期サイズの4倍を最大値として使用します。

これにより、再起動するまでの間、ランタイムのメンバーシップが変更されます。アプリケーション設定は書き換えられません。再起動すると宣言されたサイズに戻り、自動スケーリングも有効なまま維持されます。結果には選択したプールの観測カウントが報告されます。エージェント向けには、`omnitron --json scale <app> <count> --process <name>` がリクエスト内容、観測結果、および `lifetime: "until-restart"` を返します。送信したリクエストがタイムアウトした場合や結果が不明な場合は、再試行する前にそのプールを確認してください。

オーナーは `processPoolResize@1` を通知している必要があります。古いオーナーはアプリケーションを変更せずにリクエストを拒否します。バックエンドのみを更新しても、実行中のオーナーにこの機能は追加されません。

## 診断 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

インストール全体を一度に走査し、問題を特定する根拠とそれを修正するコマンドを報告します。

スキーマが失われたデーモンであっても RPC には問題なく応答し続けるため、このコマンドはデーモンを経由せずデータベースを直接読み取ります。

**調査対象。** すべての検出結果（finding）の `id` は、その発生元の領域（area）で始まるため、この表は出力で使用されるリストと同一です：

| 領域 | 調査内容 |
| ---- | ---------------- |
| `daemon` | 応答の有無、応答速度、最近の再起動の有無、メトリクスを集計しているかどうか |
| `app` | 管理対象アプリとそのサブプロセス、および申告しているポートと実際に応答しているポートの整合性 |
| `disk` | インスタンスのファイルシステムの空き容量と Linux RAID または NVMe の健全性。[ストレージアラートの調査](./diagnostics.md#host-storage-health)を参照してください。 |
| `infra` | インフラストラクチャコンテナ、ネイティブプローブの鮮度（`infra.health-probe`）、ストレージ／MinIO の容量マージンおよびジョブポリシーのカバレッジ（`infra.minio-capacity`、`infra.storage-reserve`、`infra.storage-job`、`infra.volume-capacity`、`infra.volume-comparison`）、公開ポート、およびスタックから切り離されたコンテナ |
| `db` | 到達可能性、デーモンが必要とするテーブル、未適用のマイグレーション、および `public.logs` と `public.metrics_samples` のテーブルサイズ／肥大化（最古行の経過期間と `omnitron telemetry reset --scope <metrics\|logs> --dry-run` のプレビュー案内を含む） |
| `build` | ビルド出力より新しいソース、一度もビルドされていないソース、および実行中のビルドより古いデーモン |
| `webapp` | コンソールが配信されているかどうか、およびそのプロキシがデーモンに到達できるかどうか |
| `logs` | その日のエラーを単一のメッセージが占めている状態、単一メッセージではないものの繰り返しが支配的な状態、行の二重保存、無制限にリトライされている操作 |
| `alerts` | 評価式が決して発火しない有効なアラートルール |
| `metrics` | CPU またはメモリの計測値がそもそも届いているかどうか |
| `project` | 登録済みすべてのプロジェクトの設定（デーモンからではなくファイルから直接読み取られます） |
| `auth` | 認証情報なしで応答する RPC メソッド、およびデーモンがこのホスト外部から到達可能かどうか |
| `doctor` | チェック自体が失敗した項目（検査の欠落がサイレントに見過ごされないようにするため） |

| オプション | 効果 |
| ------ | ------ |
| `--json` | 機械可読な出力（下記参照） |
| `--volumes-only` | マウントされたボリュームをオンデマンドで検査します（ソケットフィンガープリント、デバイス、ファイルシステム ID でグループ化し、`capacityVaries` を検出します） |
| `--compare-volumes <file>` | 現在のマウント済みボリュームの観測結果を、保存済みの `--volumes-only` JSON スナップショットと比較します |
| `--storage-job <file>` | 容量を予約したり書き込みを検証したりせずに、ローカルの `StorageJobPolicy` JSON（`<= 128 KiB`、呼び出し元所有、リンクやグループ／他者への書き込み権限なし、`--compare-volumes` とは排他指定）を `OmnitronInfra.observeStorage()` に対してチェックします（`data.jobCoverage`、`writeVerified: false`、カバレッジが不完全な場合は検出結果 `infra.storage-job` を報告） |

いずれかの検出結果の重大度が `error` の場合、終了コードは `1` になるため、CI ゲートとして利用できます。

**「問題なし」の意味。** 実行できなかったチェックは、実行して何も見つからなかったチェックとは別に報告されます：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

到達できないデータベースがあると 5 つのチェックが連動して実行不能になり、応答しないデーモンがあると 7 つのチェックが実行不能になります。そのセクションがなければ、サイレントな検査の欠落と正常な結果が同じように表示されてしまい、運用者を正反対の判断に導いてしまいます。

`--json` では、同じ区別が 2 つのフィールドで表されます：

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

`ok` は「何も見つからなかった」、`complete` は「すべての項目が調査された」ことを意味します。`ok` だけを読み取るゲートでは、健全なインストールと未検査のインストールを区別できません。

検出結果には、`db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` などの安定した `id` が付与されます。`skipped` エントリには、そのチェックが報告するはずだった id、または複数の結果を報告するチェックの場合は `prefix.*` が記載されます。

`project.config-unloadable` は、必要になる前に知っておく価値があります。デーモンは、読み込めない設定に対してアプリなしで起動するのではなく起動自体を拒否するため、この検出結果は、そのプロジェクトのディレクトリで `omnitron up` が失敗したときに表示される内容に相当します。何時間も前に読み込んだ設定を保持しているデーモンでは、その後ファイルが編集されたかどうかを把握できないため、このチェックはデーモンに問い合わせるのではなくファイルを直接読み取ります。

### `omnitron storage roots` {#omnitron-storage-roots}

オプションのコントローラーストレージバッチ予約用に、インスタンスローカルのファイルシステム識別子（`device` + `inode`）をプレビューまたは保存します（`OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT`、`OMNITRON_STORAGE_SCRATCH_ROOT` でシード可能です）：

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

ネイティブのローカルホストを直接対象にするには `--native` を追加します。仮想ルートが設定された管理対象マスターデーモンでは、これらのルートにより[コントローラーメトリクス予約保護](./observability.md#virtual-host-reserve-protection)も有効になります。[ストレージルートとバッチ予約](./infrastructure.md#storage-roots-and-batch-reservations)を参照してください。

### `omnitron inspect <app>` {#omnitron-inspect-app}

アプリの詳細な診断を実行します（公開されているサービス、メモリ内訳、保留中のリクエストなど）。

| オプション | 効果 |
| ------ | ------ |
| `--graph` | メモリ／サービスの代わりにライブの DI 依存関係グラフを描画します |
| `--format <mermaid|dot|json>` | グラフ形式（デフォルトは `mermaid`） |
| `--focus <token>` | グラフを 1 つのトークンとその閉包に限定します |
| `--direction <ancestors|descendants|both>` | 閉包の方向（デフォルトは `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

管理対象アプリの RPC メソッドを呼び出します：

```bash
omnitron exec api users findById u_42
```

引数は、JSON として解釈できる場合は JSON として解析され、それ以外の場合は文字列として扱われます。

### `omnitron env <app>` {#omnitron-env-app}

アプリケーションの解決済み環境変数（プロジェクト、スタック、およびアプリごとの上書きをマージした結果）を表示します。シークレット値はデフォルトでマスクされます。`--json` に対応しています。

| オプション | 効果 |
| --- | --- |
| `--reveal` | シークレット値を平文で表示します（`admin` 専用。`OmnitronDaemon.revealEnv` を呼び出し、監査証跡にエントリを記録します） |

## リモートデーモン {#remote-daemons}

ローカルノードとリモートノードの両方で、同じ[ロールおよびプロセスのチェック](#check-a-running-node)を使用します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | リモートを登録します（デフォルトポートは `9700`） |
| `omnitron remote remove <alias>` | 登録を解除します |
| `omnitron remote list` | 登録済みのリモートを一覧表示します |
| `omnitron remote status <alias\|uuid> [--health]` | エイリアスまたは登録済みの正確なノード UUID を指定して、実行中のロール、オーナーの観測状態、およびアプリケーションプロセスを検査します（`--health` を渡すと、限定された失敗コードを含む現在のデーモン／アプリのヘルス情報も取得します） |

## フリート操作 {#fleet-operations}

すべてのリモート（およびローカルデーモン）にまたがって集計・操作します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron fleet status` | フリート全体のステータス |
| `omnitron fleet health` | フリート全体のヘルス状態 |
| `omnitron fleet metrics` | フリート全体の集計メトリクス |
| `omnitron fleet list` | ハートビートの鮮度と有効な配置保留（placement-hold）リビジョンとともにフリートメンバーを一覧表示します |
| `omnitron fleet drain <member-id> [--apply]` | 完全一致エンドポイントに対する配置保留をプレビュー（デフォルト）または設定します。実行中のプロセスは稼働し続けます |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | メンバーのハートビートが新しく（`<= 30s`）、かつリビジョンが一致する場合に配置保留をプレビューまたは解除します |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | オフラインメンバーの配置保留をプレビューまたは解除し、オフラインとしてマークします（`admin`） |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | 固定されたリクエストおよびレシートのバイト列と照合して、以前に公開されたローカルの静的アセットプールを検証します |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | ワークロードを停止せずに、直接の Linux システム移行および保存済みロールバック起動プレビューを観測します |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Linux システム移行（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`observe-external`、`status`）を実行または検査します。`observe-external` では、未試行の schema-5 プラン上で独立して完了した直接インストールを照合するため、ホストで受理された `runtime update status --journal` レシートダイジェストの `--review <sha256>` が必要です |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | 置き換えを開始せずに、独立した検証済みオペレーターを介して未確認の直接 Linux 準備状態を封印（seal）します |
| `omnitron fleet rollout system-revalidate <review\|apply\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> --seal-review <sha256> --renewal-inbox <uuid> --renewal-manifest <sha256> --renewal-recipient <sha256> [--revalidation-review <sha256>]` | 独立した更新オペレーターを介して、封印済みの保持スタック起動選択に対する 1 回限りの更新をレビュー、1 回適用、または観測します |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | 独立してインストールされたインスペクターを使用して、未解決のパッシブレシーバーインストールを完了または検査します |
| `omnitron fleet rollout user-enrollment <file>` | `userDeploymentPolicy` を構築する前に、登録済みの Linux ユーザーマネージャーを読み取り専用で検査します |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | 有効化せずに、レビュー済みの Linux ユーザーマネージャーオペレーターアーカイブを配置または検査します |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | 登録済みの Linux ユーザーマネージャーを観測し、別途承認するためのプランを返します |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | レビュー済みのユーザーマネージャープランを、適用せずに登録済みの受信先へ配信します |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | 承認済みの正確なユーザーマネージャーコマンドを 1 回実行（`execute`）または観測（`observe`）します |

登録済みの Linux システムについては、[配信と移行](./cluster.md#linux-system-delivery)に従ってください。
アプリケーションアセットについては、[ゲートウェイのステージングと公開](./releases.md#prepare-gateway)を参照してください。

## クラスター（リーダー選出） {#cluster-leader-election}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron cluster status` | 確定済みの権限、理由、リースの鮮度、エポック、および受信先フェンス付き操作を表示します。`--json` に対応しています |
| `omnitron cluster step-down` | 管理者として現在のリースを解放します |

クラスター操作には、デーモン設定で `cluster.enabled: true` を設定する必要があります。

## シークレット（保存時暗号化） {#secrets-encrypted-at-rest}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron secret set <key>` | 非表示のターミナル入力または標準入力（stdin）を使用してシークレットを保存します |
| `omnitron secret set <key> --stdin` | 自動化向けに明示的に標準入力（stdin）から入力します |
| `omnitron secret get <key>` | 復号されたシークレットを読み取ります |
| `omnitron secret list` | すべてのキーを一覧表示します（値は非表示） |
| `omnitron secret delete <key>` | シークレットを削除します |
| `omnitron secret sync-probe-netrc <name> --key <key>` | [制限付き JSON-RPC ヘルスチェック](./infrastructure.md#bounded-jsonrpc-probes) 用に、1つのボールト JSON シークレット `{ "user", "password" }` から `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（`0700` ディレクトリ内の `0600` ファイル）をアトミックに実体化またはローテーションします |

`secret sync-probe-netrc` は選択されたアクティブなローカルコントローラーに接続してボールトの読み取りを 1 回行い、`<name>`（`^[a-z0-9][a-z0-9_-]{0,62}$`）および印刷可能な ASCII 認証情報トークン（`user` 内の `"`、`#`、`\`、および `:` は拒否）を検証し、`0700` の `.{name}.pending` ステージングディレクトリを介して同時書き込みを直列化し、ファイルおよび親ディレクトリを `fsync` して、`health.netrc` を所定の場所にアトミックにリネームします。シンボリックリンク、ハードリンク、管理対象外のファイル、不正なモード/UID、または 4096 バイトを超えるサイズは拒否されます。書き込みが中断された場合、`.{name}.pending` が残存し、運用担当者が終了を確認してステージングをクリアするまで新しい同期がブロックされます。ファイルを直接バインドするのではなく、親ディレクトリを読み取り専用としてコンテナにマウントしてください。

デーモンは暗号化されたエンベロープを SQLite ステートストアに保存します。以前の `~/.omnitron/secrets.enc` はレガシーな移行元です。実行中のデーモンがボールトへの書き込みを所有します。拒否された RPC 書き込みがファイルを直接変更するフォールバックを行うことはありません。

値を省略するとターミナル上でエコーバックなしに入力でき、または標準入力（stdin）上の安全なソースから渡すこともできます。入力は 64 KiB に制限されており、末尾の LF または CRLF は 1 つ削除されます。空の入力や、位置引数と `--stdin` の両方が指定される競合した入力元は拒否されます。位置引数による値の指定も引き続き互換性がありますが、シェル履歴やプロセス引数によって値が露出する可能性があるため警告が出力されます。`secret get` は意図的に値を標準出力に表示するため、その出力が意図されたものである場合にのみ使用してください。

`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }` のように、プロジェクト設定内では参照を保持してください。参照により、どのアプリケーションが値を受け取るかを制限できます。ソースファイル、フロントエンドバンドル、またはコマンド引数に認証情報を含めないでください。保存時の暗号化を行っても、ボールトのパスフレーズ、ステートバックアップ、およびホストアカウントを保護する必要性がなくなるわけではありません。

リモートデプロイでは、コマンド引数に認証情報を埋め込むのではなく、解決された設定とマイグレーション環境を Xec の SSH stdin チャネル経由で送信します。既存のデプロイメントリースは引き続きこれらの操作を保護（フェンス）します。ノード設定はプライベートファイル（0600）として実体化されるため、アプリケーションはコントローラーから独立して再起動できますが、そのホストの管理者は読み取ることができます。マイグレーション出力には共通の診断リダクターが使用されますが、アプリケーション自体もシークレット値を出力しないようにする必要があります。失敗または中断されたマイグレーションは自動的には再試行されません。再実行するかどうかを決定する前に台帳（ledger）を確認してください。

## デプロイメント {#deployment}

### プロジェクトのデプロイ — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` は、登録済みの単一ステップのデプロイパイプライン（`OMNITRON_DEPLOYMENT_TARGET` と照合してチェックされます。[デプロイレシートの検証](./releases.md#deployment-target) を参照してください）またはネイティブのレビュー済みイミュータブルリリース置換のいずれかを実行します。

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

`omnitron stack start <project> <stack> --release <id>` を使用して、ビルド済みリリースを直接デプロイまたはロールバックすることもできます。以前のリリースに戻す場合も、以前の ID を指定して同じレビュー済みワークフローを使用します。ローカルスタックについては、[ローカルスタックのピン留め](./releases.md#pin-a-local-stack) を参照してください。

`omnitron deploy app` と `omnitron rollback` は明示的な拒否コマンドとして残されています。以前のアプリ単位のパスでは、要求されたバージョンのインストールも過去のアーティファクトの復元も行えなかったため、これらはアプリケーションを変更せずに非ゼロの終了コードで終了します。対応する RPC ミューテーションも同様に、データベースやプロセスを変更する前に拒否されます。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

アプリケーションのアーティファクトを、配布や起動を行わずにビルドします。ソースコミット、マニフェスト、およびゲートを含むリリースをビルドするには、`omnitron release build` を使用してください。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

このマシン上のすべての Tor コンテナの Tor Hidden Service Onion アドレスを表示するか、単一の `[project]` および `[stack]` に絞り込んで表示します。グローバルの `--json` オプションに対応しています。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## インフラストラクチャ {#infrastructure}

各アプリの `omnitronConfig.infrastructure` ごとにプロビジョニングされたインフラストラクチャコンテナ（Postgres / Redis / MinIO / カスタム）を管理します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron infra up` | すべてのインフラサービスをプロビジョニングして起動します |
| `omnitron infra down` | 現在のスタンドアロン設定が所有するコンテナを削除し、ボリュームは保持します。レガシーな `--volumes` オプションは拒否されます。 |
| `omnitron infra status [--stack <project>/<stack>]` (エイリアス `infra ps`) | このホストを検査するか、登録済みスタックを解決してローカルコンテナまたはリモートノードごとの観測状態を表示します。[インベントリの読み取り](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 1 つまたはすべてのインフラサービスのログを表示します |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | ローカルスタックの PostgreSQL シェルを開くか、SQL を 1 回実行します。コマンドはクライアントの終了ステータスを返します。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | ローカルスタックの Redis シェルを開くか、選択したデータベースで Redis コマンドを実行します。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | `--stack` を指定すると、登録済みスタックの所有者（`OmnitronProject`）を通じてマイグレーションのレビュー（`--dry-run`）、実行（`--keep-infrastructure` でアプリを停止した後に `--review` + `--request-id` を指定）、または状態検査（`--status`）を行います。プログラムごとの台帳を伴う準備済みのローカルリリースマイグレーションには `--release <id> --ledger <file>` を追加します。スタンドアロンエコシステムで `--stack` を指定しない場合は、依存関係の順序でワークスペースの `pnpm run migrate` スクリプトを実行します。[データベースマイグレーション](./migrations.md#preview-and-diagnosis) を参照してください。 |
| `omnitron infra reset --yes` | 既存のボリュームを使用して、所有しているコンテナを再作成します。 |

インフラストラクチャへの直接の変更にはスタンドアロンインストールが必要です。名前付きスタックを宣言しているプロジェクトでは、プロジェクトおよびスタックのライフサイクルを使用してコンテナをプロビジョニングまたは削除してください。登録済みノードでは、クラスターライフサイクルプロトコルを通じたアドミッションが必要です。直接的なコンテナ操作では所有権を検証し、削除前に観測された Docker ID を使用します。

## パイプライン（Xec 自動化） {#pipelines-xec-automation}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron pipeline check <file>` | JSON 定義とその依存関係グラフをオフラインで検証します |
| `omnitron pipeline list` | すべてのパイプラインを一覧表示します |
| `omnitron pipeline show <id>` | 1 つの定義とその現在のリビジョンを検査します |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | JSON 定義を作成するか、同時編集を上書きすることなくレビュー済みリビジョンを置換します |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 実行せずに安定したレビュー済みリクエストを永続化します |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 準備済みリクエストを 1 回クレームして開始します |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 完了した作業を再実行せずにレビュー済みチェックポイントから続行します |
| `omnitron pipeline reconcile <runId>` | 新しい作業をディスパッチせずにリモートの起動レシートを検査します |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 現在のリビジョンを読み取り、実行のために送信します |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | ステップ、試行回数、ステータス、ステップごとの `· remote command <unconfirmed\|completed>` 結果、`cancelling`/`cancelled`/`interrupted` の実行におけるリモート作業の警告、保持された出力、およびオプションのシェルレシート検証を検査します |
| `omnitron pipeline cancel <runId>` | キャンセルを要求し、所有されている実行の完了を待機します（再試行する前にリモート作業を確認するよう警告し、`status` を出力して `unconfirmed` ステップについて警告します。RPC 応答が失われたり失敗したりした場合は、`getRunStatus` を読み取り、終了コード `1` で `{ runId, outcome: 'unconfirmed', observedStatus }` を出力します） |

すべてのパイプライン RPC メソッドには `admin` 権限が必要です。パラメータはデータであり、ソースの置換ではありません。失敗、キャンセル、および中断された実行では、status コマンドの終了コードが非ゼロになります。定義、制限、およびリカバリ動作については、[Xec 自動化](./automation.md) を参照してください。

## バックアップ {#backups}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron backup create [database]` | 1つのデータベースをバックアップします。引数を省略した場合は、ローカルにプロビジョニングされたすべてのスタックデータベースをバックアップします |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 1つのバケットの現在のオブジェクト内容を取得します |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 1つのスタックの Onion ID を取得します |
| `omnitron backup full` | このホスト上のスタックデータベース、宣言された MinIO バケット、Tor キー、およびデーモン状態を巡回してバックアップします |
| `omnitron backup list` | ID、スタック、ターゲット、バケットとともにバックアップを一覧表示します |
| `omnitron backup restore <id>` | 記録された元の場所へリストアします |
| `omnitron backup schedule <target> <cron>` | 1つのデータベース、`all` データベース、または `full` パスをスケジュールします |
| `omnitron backup schedules` | 設定済みのスケジュール、最新の結果、および次回実行時刻を表示します |
| `omnitron backup unschedule <target>` | スケジュールを削除します |

定期的な `all` または `full` パスから1つのローカルデータベースを除外するには、そのスケジュールを所有するデーモン上で [スケジュール済みデータベースの除外設定](./configuration.md#scheduled-database-exclusions) を構成します。`omnitron backup schedules` は、手動バックアップのみに利用可能なデータベースを識別します。その JSON 出力には、読み込まれた `scheduledDatabaseExclusions` と各パスの `excludedDatabases` が含まれます。手動の `omnitron backup create catalog/dev/cache` を実行すると、選択したデータベースは引き続き取得されます。

リソースのバックアップには、明示的なプロジェクトとスタックを使用してください。アプリケーションの書き込み処理（writer）が停止している間に保持されているインフラストラクチャも引き続き指定可能です。デーモンはコンテナの所有権を検証し、そのイミュータブルな ID を使用します。アーカイブインデックスにはプロジェクト、スタック、およびバケットが記録されます。リストアは、別のスタックを選択するのではなく、利用できない元の場所（オリジン）への復元を拒否します。オリジンメタデータのないレガシーアーカイブでは、適格なローカルターゲットが1つだけ存在している必要があります。レガシーのオブジェクトアーカイブは `storage` バケットを参照します。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

作成およびリストアには管理者権限が必要です。CLI と Console クライアントは `OmnitronBackups` の Netron コントラクトを共有しており、`createArtifactBackup` は `{ project, stack, kind: 'storage-objects', bucket }` または `{ project, stack, kind: 'tor-keys' }` を受け付けます。

`full` パスは、未宣言のバケットのインベントリや失敗を含め、各ターゲットを個別に報告します。これは受信側のデーモン上でプロビジョニングされたリソースを対象としており、リモートのデーモンへ自動的に連絡することはありません。MinIO バケットのインベントリは、スタックで宣言された `buckets` から取得されます。明示的なアーティファクト取得では、同じプロビジョニング済みサービス上の別のバケットを指定できます。

オブジェクトの内容は、制限付きの同時実行数で共有バックアップパイプラインを通じてストリーミングされます。各操作は専用のプライベートな認証情報ディレクトリを所有しており、ホストコマンドの引数に認証情報が含まれることはありません。スナップショットは、転送およびアーカイブの検証が完了した後にのみ公開されます。コピー中のインベントリ変更、サポートされていないオブジェクト名、およびポータブルなファイルシステム上で衝突する名前は、明示的な失敗を引き起こします。

これらのオブジェクトアーカイブは現在のバイトデータを保持しますが、S3 のバージョン履歴、ポリシー、オブジェクトメタデータ、またはタグは保持しません。フルパスはサービス間をまたぐアトミックなスナップショットではありません。アプリケーションの一貫性が必要な場合は、書き込み処理を停止（静止化）してください。リストアはアーカイブされたキーを上書きし、他のキーはそのまま残します。また、既存のバケットが必要です。リストアが中断された場合は、書き込み処理を再開する前にリストア先を調整（reconcile）してください。

データベースダンプは、プライベートなステージングファイルと、ローカルプロセス、圧縮、ファイル書き込み、および公開に対する単一の期限（デッドライン）を使用します。デフォルトのデータベース転送バジェットは、ダンプまたはリストアごとに 30 分です。各デーモンでの設定方法については、[データベースバックアップポリシー](./configuration.md#database-backup-policy) を参照してください。出力先ファイルは排他的に作成され、既存のファイルが上書きされることはありません。公開の成功が確認応答される前に、ファイル内容とそれを格納するディレクトリが同期されます。公開またはインデックス作成が確認できない場合、完全な出力先ファイルは保持され、エラーメッセージにそのファイル名と不確実性の内容が示されます。操作を再実行する前に、そのパスとバックアップインデックスを確認してください。

過去の `.meta.json` レコードは、SQLite インデックスが同一の ID とメタデータを永続的に確認した後にのみ削除されます。データベースエラー、競合するレコード、またはファイル削除の失敗が発生した場合は、後で再試行できるようにソースが保持されます。これはインデックスを保護するためのものであり、アーカイブがアプリケーションのデータをリストアできることを検証するものではありません。

失敗したリクエスト、部分的な取得、および空の取得パスは、ゼロ以外の CLI 終了ステータスを返します。リストアおよびスケジュールの変更には、肯定的な確認応答（ack）が必要です。読み取りコマンドは診断データの欠落と空のインデックスを区別し、バックアップやスケジュールが存在しない場合でも未カバーのスタックを表示します。以前に失敗したスケジュール済みパスは、それ以外が正常なステータスクエリにおいても警告として残ります。

`omnitron backup schedules` は、スケジュールとその最新の結果に加えて、有効なデータベース転送バジェットおよび `databaseFreshness`（`source: 'postgres-index'` として、インベントリ登録されたローカルの PostgreSQL データベースを `withinSchedule`、`overdue`、`missing`、`unscheduled`、`excluded`、`unconfirmed` に分類し、さらに `unreachableStacks` と `inventoryIncomplete` を含みます。これらは `omnitron backup list` にも含まれます）を報告します。`--json` を指定すると同じ診断データが返されます。バジェットの期限切れは操作の失敗として扱われ、成功した部分的バックアップとみなされることはありません。PostgreSQL のリストアは個人の `psql` スタートアップファイルを無視し、最初の SQL エラーで停止します。SQL エラーやタイムアウトが発生しても、ターゲットにすでに適用されたステートメントはロールバックされません。リストアは単一のトランザクションではありません。書き込み処理を停止したままターゲットを調査し、再度リストアするか別の方法で復旧するかを判断してください。

ローカルの Docker クライアントが終了しても、コンテナ内のコマンドが停止したことの証明にはなりません。パイプラインは終了したと主張するのではなく、未解決のクリーンアップとして報告します。データベースバジェットはこのデーモン上の各 PostgreSQL ダンプまたはリストアに適用され、S3 転送と Tor アーカイブには個別の制限があります。データベースごとの上書き設定や、検証済みのコンテナ内 exec 終了処理は実装されていません。

### 1つの操作を調査・調整する {#backup-operation-recovery}

**Omnitron 0.4.13 から利用可能です。** これらのコマンドは、既存の `OmnitronBackups` 操作コントラクトを公開します。コントローラと同じレシートを使用しており、個別の CLI ジョブレジストリは存在しません。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` は、未完了のバックアップおよびリストアの試行を一覧表示します。完全な UUID を指定すると、終了履歴を含めてその試行を読み取ります。調査は読み取り専用です。キャンセルおよび調整（reconciliation）には、管理者権限と調査時点で確認した正確なリビジョンが必要です。古いリビジョンは、新しいリビジョンを取得してアクションを再試行することなく失敗します。

`reconcile` は同一の実行を監視するものであり、ダンプやリストアを再実行することはありません。`cancel` は所有者にその試行を停止するよう要求し、期限付きの確認応答を待機します。調整が成功しても **failed**（失敗）のバックアップが返されることがあります。これはアーカイブが作成されたのではなく、停止した実行が確認されたことを意味します。未完了または不明な結果の場合は、ゼロ以外の終了コードと `BACKUP_OUTCOME_UNCONFIRMED` が返され、JSON エラー内に完全なレシートが含まれます。未レビューの試行はリソースの占有（claim）を保持し続けます。どちらのコマンドも、作成が確認応答されなかった場合に不完全なアーカイブを昇格させたり、コンテナ ID を捏造したりすることはありません。

`982499fb` でビルドされたバックエンドでは、期限切れのデータベース転送に `BACKUP_DEADLINE_EXCEEDED` コードが付与されます。対処する前にその `state` を確認してください。`failed` レシートは実行が終了したことを確認するものです。`unknown` レシートは期限が経過し、実行に依然として調整（reconciliation）が必要であることを意味します。操作 UUID により、レシートは転送フェーズおよびアーカイブのバイト数を含むデーモン診断情報と紐付けられます。以前のビルドでレシートが `BACKUP_FAILED` のみを報告する場合は、一致するスケジュール済みパスまたはデーモンエラーを確認してください。

### 不明なバックアップをレビューする {#backup-unknown-review}

**Omnitron 0.4.13 から利用可能です。** エグゼキュータの調整によってデータベースバックアップの結果を確定できない場合、管理者は `omnitron backup acknowledge` を使用して、古いバックアップが成功・失敗・停止したと主張することなく新しいバックアップを許可できます。

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

このコマンドは、認証されたアクター、理由、タイムスタンプ、およびレビューされたリビジョンを元のレシートに記録します。その状態は `unknown` のまま維持され、完了の証拠や認定されたアーカイブは存在しません。既存のアーカイブおよび未解決のステージングファイルはそのまま残ります。古い操作 ID を再び実行することはできません。**新しい**バックアップ ID がそのデータベースを占有できるようになりますが、ネイティブの調整によって古い実行が停止したか存在しないことが確認されるまで、そのリソースに対するリストアおよびその他の影響を与える操作はブロックされたままになります。コントローラは、まだその試行を所有している間、またはランタイムのハンドオフを準備している間はレビューを拒否します。`backup operations` はレビュー済みの不明な試行を引き続き表示します。

終了ステータスがゼロであることは、レビューがコミットされたことのみを確認するものです。応答が中断された場合は、新しいリビジョンで判断を繰り返すのではなく、元のレシートを調査してください。キャンセルおよび調整は、それぞれ独自の結果チェックを保持します。

この RPC より前のコントローラでは、`--offline` が同じ操作ジャーナルを使用します。これには、通常のライフサイクルを通じてすべての管理対象サービスが停止されていること、記録された所有者のクリーンなシャットダウンとネイティブプロセスの証拠があること、およびバックアップレビューをサポートするランタイムが選択されていることが必要です。このコマンド自体はサービスを停止**しません**。この手順を実行する前にメンテナンスウィンドウとロールバックを準備してください。対応するコントローラ上では、通常のオンラインコマンドにシャットダウンは不要です。

一度レビューが記録されると、ランタイムの選択、バックエンドの置き換え、および復旧処理は、その履歴とリストア制限を保持できないコントローラを拒否します。アプリケーションリリースや実行所有者が以前のバージョンに戻った場合でも、ロールバックでは互換性のあるバックエンドを維持する必要があります。これはアドミッション（受け入れ）上の決定であり、欠落した実行レシートを修復するものではありません。

スケジュールはデーモンの再起動後も保持されますが、デーモンが停止している間は実行されません。実行中の取得、リストア、およびスケジュールされた保持処理はバックエンドのハンドオフをブロックします。準備フェーズではスケジュールの受け入れが一時停止され、ハンドオフが中止されると永続化されたスケジュールが再び有効になります。

Omnitron 0.4.9 では、明示的な `OmnitronBackups.deleteBackup` 操作に対してもフェンシングを行います。アーカイブの削除は非同期で行われるため、大容量ファイルの削除によって RPC やハートビートが停止することはありません。1つのアーカイブに対するリストアと削除は直列化されますが、独立したアーカイブ同士は互いに独立したままです。削除は、そのファイルとインデックスエントリが削除された後にのみ確認応答されます。失敗した場合は、再試行する前に報告された ID を調査してください。ファイルがすでに存在しない一方で、インデックスが未完了のクリーンアップを保持している場合があります。一覧表示によってその削除が暗黙的に完了することはありません。

## Kubernetes {#kubernetes}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes Pod を一覧表示します |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Deployment をスケーリングします |

## ノード（インフラストラクチャマシン） {#nodes-infrastructure-machines}

フリート運用およびリモートデプロイ用に物理マシンや仮想マシンを登録します。`remote daemons` とは異なり、ノードはデーモンを実行している場合もしていない場合もある SSH ターゲットです。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron node list`（エイリアス `ls`） | 登録済みノードと最後に観測された接続状態です。`--json` は `data.nodes` に完全な ID を返します。 |
| `omnitron node add ...` | ノードを登録します（下記のフラグを参照してください） |
| `omnitron node update <id> ...` | ノードを更新します |
| `omnitron node remove <id>`（エイリアス `rm`） | ノードを削除します |
| `omnitron node check [id]` | 接続チェックを行います（省略した場合はすべてのノード） |
| `omnitron node ssh-keys` | `~/.ssh/` から利用可能な SSH 鍵を一覧表示します |
| `omnitron node reconcile <node>` | 過去の未検証メトリクスを検査します（管理者のみ） |
| `omnitron node alert-drill <node> [--reconnect]` | 登録済みの 1 つのワーカーから[マーク付きテストインシデント](./observability.md#alert-drill)をキューに入れて検証します。管理者権限が必要です。 |

フリート自動化には `omnitron --json node list` を使用します。各ノードには完全な ID、エンドポイント、ランタイム、タグ、および最新のステータスが含まれます。ステータスが null の場合、コントローラーにまだ観測記録がないことを意味します。同じコマンドは古いコントローラーに対しても動作します。

生の node-check 結果を解釈するブラウザおよび CLI ツールでは、`@omnitron-dev/omnitron/node-check` から `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED` および `OmnitronCheck` / `OmnitronFinding` 型をインポートできます。これにより、すべての観測結果が `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` に分類されるため、SSH タイムアウトや不正な形式の出力が `not-installed` や `not-running` と誤認されることはありません。

SSH 鍵認証では、ノードレジストリにファイル参照または暗号化された秘密鍵が保持されます。ノードを読み取りまたは編集すると、インライン鍵に対して **Keep stored key**（保存済みの鍵を保持）が表示されます。ノードのホスト、ポート、または SSH アカウントを変更する場合は、認証情報の明示的な選択が必要です。既存のインライン鍵は起動時にボールトへ移行されます。ボールトが利用できない場合、復旧のために元の認証情報が保持され、コントローラーは保留中の移行を報告します。

`node reconcile` は、`--restore` が指定されない限り読み取り専用です。元のタイムスタンプ、値、および正規化されたラベルを使用して、保持されているソースサンプルを PostgreSQL と比較します。一致するサンプルは再利用され、欠落しているサンプルは Titan の永続ストレージトランザクションを通じて復元されます。ソースはそのコミット後にのみ証明を受け入れます。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` のデフォルトは `1` で、`1..2000` を受け付けます。1 ページには最大 256 エントリ、2 MiB が含まれます。JSON 出力には件数、未解決のソース行、および `continuation` オブジェクトが含まれます。`--after`、`--through`、および `--epoch` を使用して、その `after`、`through`、および `epoch` を再開します。確認応答に失敗した後は、同じカーソルを再試行してください。完了した修復を繰り返しても新しいサンプルは作成されません。

ソースはリコンシリエーションプロトコルをサポートしている必要があります。未検証エントリがない古いノードは no-op として応答します。ギャップがある古いノードの場合は、互換性のあるアップデートまたはレビュー済みのメンテナンスワーカーを準備してください。コマンドが SSH コードを暗黙的に実行することはありません。[履歴リコンシリエーション](./cluster.md#reconcile-historical-metric-receipts)を参照してください。

### `omnitron node add` フラグ {#omnitron-node-add-flags}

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

`--ssh-secret-stdin` を使用すると、対話型ターミナルにマスクされたプロンプトが表示されます。**Enter** でパスワードまたは鍵のパスフレーズを送信し、**Ctrl+C** でノードを変更せずにキャンセルします。パイプは EOF まで読み取られ、末尾の LF/CRLF が 1 つ削除されますが、スペースは保持されます。入力は 64 KiB に制限されます。シークレットがコマンドライン引数になることはありません。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

`node update` では、`--ssh-auth` で明示的に変更しない限り、シークレットはノードの登録済み認証方式に属します。そのため、既存の鍵認証ノードでは、`--ssh-auth key` を繰り返すことなく鍵のパスフレーズを受け取ることができます。

## Webapp（コンソール UI） {#webapp-console-ui}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron webapp build` | React + Vite バンドルをビルドします |
| `omnitron webapp start [-f]` | コンソールを起動して自動起動を有効にします。`-f, --force` はこのインスタンスが所有するコンテナを明示的に置き換えます |
| `omnitron webapp stop` | このインスタンスのコンソールを停止し、自動起動を無効にします |
| `omnitron webapp status` | コンテナの状態と公開アドレスを読み取ります |
| `omnitron webapp open` | コンソールを開きます（必要に応じて自動起動設定を変更せずに一時的に起動します） |

Omnitron 0.4.13 では、CLI とデーモンに対して 1 つのコンソールライフサイクルが提供されます。start は、サービス提供中のデーモンのローカル管理者ソケットと、設定されたポートおよび公開ポリシーを使用します。status と stop は Docker を独立して検査するため、バックエンドが失敗していてもコンソールの停止が妨げられることはありません。レビュー済みのランタイムアップデートが進行中の場合、そのレシートが終了状態に達するまでコンソールの変更が予約されます。これらのローカルライフサイクル操作には、ネイティブの macOS/Linux ロックが使用されます。

5 つのコマンドすべてがグローバルの `--json` をサポートしています。build 出力には `distPath` と `durationMs` が含まれ、ビルダーのサブプロセス出力がキャプチャされます。start は観測された `running`、`healthy`、`port`、`url`、および `autoStart` を報告し、stop は `stopped` と `autoStart` を報告します。`autoStart` が null の場合、更新対象の保存済みデーモン設定が存在しなかったことを意味します。open はシステムブラウザランチャーを待機し、`browserOpened` と、最初にコンソールを起動したかどうかを報告します。

ライフサイクルエラーは、`outcome: "not-started"`（たとえばデーモンが不在の場合）、`"unknown"`（コンテナ操作が失敗し、部分的な変更が行われた可能性がある場合）、および `"applied"`（コンソールアクションは完了したが、システムブラウザを開くなどの後続ステップが失敗した場合）を区別します。applied という結果はロールバックではありません。再試行する前に `omnitron --json webapp status` を確認してください。


## ナレッジベース（MCP） {#knowledge-base-mcp}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron kb mcp` | AI アシスタント用の MCP stdio サーバーを起動します |
| `omnitron kb index [--full]` | ナレッジベースのインデックスを再作成します（`v0.4.51` ではパーサーが `--watch` を受け付けますが、ワンショットの再インデックスを実行して終了します） |
| `omnitron kb status` | KB インデックスの健全性と統計情報を表示します |
| `omnitron kb query <question>` | KB に対してクエリをテストします |

## 終了コード {#exit-codes}

| コード | 意味 |
| ---- | ------- |
| `0`  | 成功 |
| `1`  | 一般的な失敗（デーモン到達不能、認可/RPC エラー、設定エラー、ゲート失敗またはブロッカー） |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`、`migrate verify` のチェックサム不一致、`cluster status` での `OmnitronCluster` 利用不可、または不完全な `stack diagnose` / `release status` の証跡 |
| `130` | `Ctrl+C`（`SIGINT`）による中断 |

`--json` 出力と組み合わせることで、あらゆる CI やエージェントパイプラインを駆動するのに十分です。

## ヒント {#tips}

- **`omnitron --json status | jq ...`** — スクリプト可能な任意のチェックのために jq へパイプします。
- **`omnitron logs my-app -f --grep error`** — ホットなパターンに絞ってフォローします。
- **`omnitron exec my-app users findById '"u_42"'`** — 引数に引用符付きの JSON 文字列を使用している点に注意してください。
- **`up` の前に `omnitron status`** — すでに実行中のものを確認することで、誤った二重起動を防ぎます。
- **エージェントワークフローでは `omnitron --json`** — スタイル付き出力は安定していないため、決してパースしないでください。

## リリース {#releases}

`omnitron release` は、プロジェクトおよびランタイムのコミットからアーティファクトをビルドして検証します。`omnitron release build <project> --issuer <node> --run-id <id>` を呼び出すと、テストベースラインを解決する前に `--run-id` が検証されます（無効または空の ID は、`outcome: 'not-started'` と終了コード `1` で即座に失敗します）。ビルド、アテステーション、アーティファクトストア転送、および保持コマンドについては、[リリースと検証](./releases.md)を参照してください。

現在のスタック状態、ノードの到達可能性、およびアプリケーション数を、最後に記録されたデプロイと並べて確認するには、`omnitron release status <project>` を使用します。`--json` にも同じ証跡が含まれます。終了コード `2` は、現在のリリース ID が未報告である場合を含め、不完全な応答を示します。「何もデプロイされていない」ものとして扱ってはなりません。`release list` と `show` はコントローラーのアーティファクトと監査履歴を説明するものであり、それらのアーティファクトが現在実行中であることを主張するものではありません。

`omnitron release status <project> --inspect-installed` は、各スタックの保持アーカイブ、ブートストラップ、および報告されたフレームワークビルドに対する明示的な読み取り専用検査を追加します。アプリケーションを再起動したり、起動証跡を変更したりすることはありません。アーカイブの SHA-256 とバイト数により、一致するすべてのカタログリリースが識別されます。変更、曖昧な一致、および利用できないノードバックエンドはそのまま表示されます。JSON はこれらの結果を、検証済みの起動レシートや監査履歴とは別に `installed` に保持します。一致するブートストラップは部分的なチェックであり、インストール済みまたはロード済みのすべてのコードの証明ではありません。この操作は閲覧者（viewer）も利用でき、ノード、アーカイブ、および時間の制限によって境界付けられています。

## その他の運用コマンド {#additional-operational-commands}

| コマンド | 動作と主なオプション |
| --- | --- |
| `omnitron stack account <project> <stack>` | リモートスタック上でプロジェクトのアカウントツールを実行します。`--username` はアカウントを作成して生成されたパスワードを Vault に保存し、`--show` と `--census` はそれを検査します。`--remove` にはアカウント ID が必要です。ロールモデルとツールの実装はプロジェクト側で提供されます。 |
| `omnitron stack maintenance <project> <stack> [action]` | デフォルトではゲートウェイのメンテナンスロックを直接照会します（コンテナの環境変数を読み取らずに、トランスポート、データチャネル、コマンド、JSON の各エラーを区別します）。`on --minutes 15` は期限付きロックを設定し、`off` はロックを解除します（停止中のゲートウェイとコンテナインスペクトの失敗を分離して扱います）。レビュー済みのユーザーペアメンテナンスアクション（`review`、`hold`、`verify`、`release`）を実行する場合は、`--json` とともに `--user-hold <hex>` を指定します（`--minutes` の併用は禁止されており、スタックで選択されたリモートリリースと登録済み受信者に厳密に固定されます）。 |
| `omnitron remote restart <alias> <app>` | 登録済みのリモートデーモン上で指定されたアプリケーションを再起動します。 |
| `omnitron fleet rollout import <runtimes...>` | コントローラーアカウント配下に封印済み（sealed）の Linux ビルドを取り込みます。同一内容のインポートでは、イミュータブルなカタログエントリが再利用されます。 |
| `omnitron fleet rollout builds` | カタログのコミット、アーキテクチャ、Node バージョン、ダイジェストを一覧表示します。`--json` に対応しています。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | バッチを保存し、適格性確認（qualification）を開始します。`--stage` は一致するカタログビルドを配布します。`--apply` はすべてのノードが適格と判定された後にプランを送信します。`--wait` は適格性確認またはアクティベーションの完了まで追跡します。べき等な送信を行うには `--request-id <uuid>` を使用します。 |
| `omnitron fleet rollout apply <id>` | レビュー済みのマネージドバックエンド更新を計画された順序で開始します。 |
| `omnitron fleet rollout status [id]` | 保存されたプラン（`Selection revision at preflight <N>` / `preflightSelectionRevision` を含む）と各サーバーの結果を読み取ります。進行を追跡するには `--wait` を使用します。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 不確定な結果を現在のノードの証跡と照合して確認します（より新しい封印済みコミットに対して照合する場合は `--superseded-by` を使用します）。 |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|system-revalidate\|inspect-stage-fence\|recover-stage-fence` | 登録済み Linux システムの配信、レシーバーの受け入れ／完了、準備の封印、1回限りの起動選択の再検証、およびパッシブステージフェンスの復旧を行うコマンドです。[Linux システム配信](./cluster.md#linux-system-delivery) を参照してください。 |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Linux ユーザーマネージャーの読み取り専用登録、ペア配信、プランバインディング、および1回限りの常駐プロセス引き継ぎを行うコマンドです。[Linux システム配信](./cluster.md#linux-system-delivery) を参照してください。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | リモートノードまたはローカル（`--local`）で、リリースをまたいでイミュータブルな静的アセットプールを保持します。[イミュータブルな静的アセットプール](./releases.md#immutable-static-asset-pools) を参照してください。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | レガシーなインフラストラクチャバインディングに対する双方向の Ed25519 + X25519 承認を行う、ローカル Unix ソケットのカストディアンワークフローです。[保持されたインフラストラクチャバインディング](./infrastructure.md#retained-infrastructure-bindings) を参照してください。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | ローカルにインストールされている Agent Studio プロバイダー CLI とアダプターの準備状態を検査します。 |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | ローカルのサブスクリプションアダプターをプロジェクトワークスペースまたはプランニングルームに接続します。[Agent Studio](./studio.md) を参照してください。 |
| `omnitron fleet upgrade [nodes...]` | 登録済みノード上で Omnitron をビルドしてインストールします。まず `--dry-run` から始めてください。`--keep` で保持するバージョン数を制御します。作業ツリーに未コミットの変更がある場合は `--allow-dirty` が必要です。 |
| `omnitron secret generate <key>` | 値を出力せずに Vault シークレットを生成します。`--bytes` には 16〜1024 を指定でき（デフォルトは 32）、`--encoding` には base64、base64url、または hex を指定できます。 |
| `omnitron secret copy <from> <to>` | 値を出力せずに Vault キー間で値をコピーします。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | 対となる RPC パスワードと bitcoind 認証値を生成します。`--user-key` と `--auth-key` が必要です。 |
| `omnitron infra inspect <project/stack>` | リモートホストのサービスを変更せずに検査します。繰り返し指定可能なオプションのセレクターとして `--unit`、`--path`、`--snap`、`--config` があります。認証情報の設定キーは拒否されます。 |
| `omnitron audit` | コントロールプレーンの変更を新しい順に表示します。`--action`、`--resource`、`--actor`、`--before` で絞り込めます。次ページを続けるには `--before-id <entry-id>` を使用してください（これら 2 つのカーソルオプションは併用しないでください）。`--limit` には 1〜500 を指定でき、デフォルトは 50 です。 |

アカウントのクリーンアップモードはプロジェクトのツールに属します。`--leftovers` は現状調査（census）を実行し、`--leftovers rehearse` はロールバックされるトランザクション内で削除をプレビューし、`--leftovers apply` はコミットを伴う削除を要求します。クリーンアップを適用する前に、調査結果とプロジェクトポリシーを確認してください。

フリートプランのレシートには各ターゲットの `backupOperations` が公開されます。CLI と Console では、プランを適用する前にそれらの ID、リビジョン、リソースが表示されます。完了済みのアーカイブは引き続き利用可能です。終了した試行をキャンセルする必要はありませんが、変更された試行や新たにアクティブになった試行には再レビューが必要です。自動ロールバックには、プラン作成後に開始されたバックアップをキャンセルする権限はありません。

## フリートの復旧とホスト Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` は、選択したノードに対し、レシートからバンドルのアクティベーションを復旧するよう要求します。該当する操作で生成されたレシートを使用してください。復旧は新規リリースではなく、任意のファイルをデプロイするためのコマンドでもありません。

`omnitron infra ingress` は、アプリケーションスタックから独立してホスト所有の Ingress を管理します。マニフェスト駆動の操作ではコンペア・アンド・スワップ（CAS）チェックに `expectedGeneration` を使用するため、古いプランが新しいオーナーの状態を上書きすることはありません。

- `omnitron --json infra ingress configure <host.json>` — 1回限りのイミュータブルなホストプロキシセットアップ
- `omnitron --json infra ingress status` — 設定済みおよび観測済みのジェネレーション、`ownerRevisions`、`recoveryPending` を読み取ります
- `omnitron --json infra ingress check <manifest.json>` — 読み取り専用の受け入れチェック（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — イミュータブルなステージングと実際の `nginx -t` の実行（`nativeConfigValidated: true`、`ownerRevision` を返します）
- `omnitron --json infra ingress apply <manifest.json>` — アトミックなシンボリックリンク公開とループバック確認応答（`preparedOwnerRevision` および初期のレガシー `takeover` をサポート）
- `omnitron --json infra ingress remove <manifest.json>` — 1つの `(project, stack, app)` オーナーを削除します
- `omnitron --json infra ingress restore <manifest.json>` — `fromGeneration`、`expectedGeneration`、`expectedOwnerRevision` を使用して1つのオーナーをロールバックします
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 別のテナントが参加する前に、初期の sequence-1 レガシーオリジン引き継ぎをロールバックします
- `omnitron --json infra ingress recover` — 中断された公開またはテイクオーバーのジャーナルを照合・復旧します

マニフェストスキーマとテイクオーバーの前提条件については、[ホスト所有のパブリック Ingress](./infrastructure.md#host-owned-public-ingress) を参照してください。

制御されたメンテナンスウィンドウを設定する場合は、オーナーのドメイン、TLS、予約済みポートを保持したまま、各ルートのロケーションに `[{ "path": "/", "deny": 503 }]` を指定してください。サービスや静的マウントを変更する前に、検証（validate）と適用（apply）を行います。HTTPS は `503`、`Retry-After: 60`、`Cache-Control: no-store` を返し、他のオーナーのルートはそのまま維持されます。`infra ingress restore` 用に、前のジェネレーションとメンテナンスのオーナーリビジョンを保持しておいてください。プライベートなレディネスチェックに合格した後にのみトラフィックを開放します。Ingress の復元はルーティングのみを変更し、アプリケーションプロセスやデータは変更しません。メンテナンス状態は、明示的な公開または復元が行われるまでデーモンの再起動後も維持されます。

## Console アクセスと対話型 SSH {#console-access-and-interactive-ssh}

`omnitron access` と `omnitron terminal` は、Console と同じサービスとポリシーを使用します。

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

パスワード入力、アカウントのページネーション、アトミックなロール変更については、[Console アクセス](./access.md) を参照してください。独立して検証されたホストピン、セッションの所有権、`Ctrl+]` による切断については、[SSH ワークスペース](./terminal.md) を参照してください。

| コマンド | 結果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | オフラインのコミッショニングホスト上で、レビュー済みの登録情報に署名します。公開署名済み登録情報を書き出すには、`--key-file` と `--output` を指定します。[オーナーの復旧](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 実行中のデーモンから取得した有効な RPC 権限を表示します |
| `omnitron access users` | 継続カーソル付きの安全なアカウントディレクトリを表示します |
| `omnitron access create` | 非表示プロンプトまたは標準入力から読み取ったパスワードでアカウントを作成します |
| `omnitron access role` | コンペア・アンド・スワップによるロール変更とセッションの失効を行います |
| `omnitron access revoke` | アカウントのセッションを失効させます |
| `omnitron node ssh-key` | ホストフィンガープリントを検査または明示的に信頼します |
| `omnitron node ssh` | Xec 経由で対話型シェルを起動します |
| `omnitron terminal list` | この呼び出し元が所有するセッションを一覧表示します |
| `omnitron terminal close` | 所有しているターミナルを閉じます |

## ファイルワークスペース {#file-workspace}

`omnitron files` は監査対象の Console ファイルサービスを共有しています。コマンドには `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish`、`upload-abort` が含まれます。すべて `--json` に対応しており、検証付きの変更操作には観測済みの `--version` を使用します。1つのディレクトリに対して、`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` はアーカイブファイルまたは復元先フォルダーを明示的に選択します。`archive-formats --node <source> --to-node <destination>` はノードペアをプローブします。フラグ、使用例、所有権、制限事項、復旧方法については、[ファイルワークスペース](./files.md) を参照してください。

スタックの stop/status JSON には、ノードごとの確認情報を含む永続的な `stopOperation` が含まれます。応答が失われた場合は未確認とみなされ、必要なすべてのノードが停止を確認応答するまで CLI は失敗として終了します。リトライ、既存のアロケーションバインディング、アップグレードの前提条件については、[確認済みスタック停止](./projects.md#confirmed-stack-stops) を参照してください。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — 各コンポーネントの役割
- [デーモン](./daemon.md) — `up` と `down` の実際の動作
- [サービスリファレンス](./services-reference.md) — すべての CLI コマンドが対象とする RPC サーフェス
- [Console](./console.md) — 同等の GUI 機能
