---
sidebar_position: 3
id: "ja/omnitron/cli"
slug: "/ja/docs/omnitron/cli"
title: "CLI リファレンス"
description: "タスク別にコマンドを検索し、レビューで何が承認されるかを確認して、対応するオペレーターガイドを見つけます。"
locale: "ja"
canonicalId: "omnitron/cli"
canonicalSha256: "fcd251b3df3a9498"
---

# CLI リファレンス {#cli-reference}

`omnitron <command>` は単一のバイナリです。管理コマンドは `~/.omnitron/daemon.sock` 経由で Netron RPC を使用します。ローカルのビルド、設定、およびマイグレーションコマンドは CLI プロセス内で実行され、アプリケーションのマイグレーションはデーモンが起動していなくても実行できます。

インストール環境で利用可能なオプションを確認するには、`omnitron <group> <command> --help` を使用してください。このページは [API インデックスのソースリビジョン](../reference/api-index.mdx) に準拠しています。一部のコマンドには、公開パッケージに含まれるものよりも新しいコントローラーが必要です。

## 稼働中のノードを確認する {#check-a-running-node}

まずは読み取り専用のチェックから始めます。`edge` は一覧にある名前に置き換えてください。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 確認したい内容 | 確認箇所 |
| --- | --- |
| どのコードがリクエストを発行したか？ | リモートリクエストであっても、CLI バージョンはコマンドを実行しているマシン側のものです。 |
| ノード全体が更新されたか？ | バックエンド、オーナー、ガーディアンの各行にあるパッケージと Git コミットを比較します。バックエンドの引き継ぎにより、他のロールが以前のビルドのまま残ることがあります。 |
| 観測データは最新か？ | プロセスの状態を解釈する前に、**Owner RPC**、観測経過時間、およびオーナーエポックを確認してください。 |
| 稼働中のアプリに PID がないのはなぜか？ | 1 つのグループに複数のプロセスが含まれることがあります。ターミナルの表示幅を広げ、インデントされたプロセス行で名前、状態、PID を確認してください。ダッシュ（`-`）は、その行に PID が指定されていないことを意味します。 |
| アプリはリクエストを処理できる状態か？ | ヘルスチェックとリリースの確認には `omnitron stack status <project> <stack>` を使用してください。オンライン状態のプロセスであっても、依存関係の完了を待機している場合があります。 |

古いピアではバージョンや子プロセスが省略されることがあります。`not reported` は証跡の欠落として扱ってください。自動化の場合は、`omnitron --json remote status edge` をリクエストし、返されたロールおよびアプリケーション世代を検査します。

## 1 つのスタックを検査する {#inspect-one-stack}

質問を選択し、`omnitron stack list` から取得した名前を入力してください。このビルダーは読み取り専用コマンドの整形のみを行います。入力した名前はブラウザ内にとどまります。生成されたコマンドは、対象のコントローラーに対してご自身で実行してください。

<StackInspection hydrate="visible" locale="ja" />

たとえば、まずスナップショットを取得し、その後同じプロセスについて 2 回の正常な観測を待ちます。`reports` と `dev` は、ご自身のプロジェクト名およびスタック名に変更してください。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**なぜ 2 回待機するのか？** 観測と観測の間に新しいプロセスがオンラインに切り替わることがあるためです。CLI は各プロセスの世代、PID、再起動回数に加え、リリース、起動、およびインフラストラクチャの証跡を確認します。プロセスの識別情報に変化があった場合は、新たな 2 回の観測ペアが開始されます。タイムアウトしてもスタックは変更されないまま維持されます。

前提条件が不足している場合は、起動を決定する前に[計画されている変更を検査](#stack-management)してください。リモート転送の場合は、その操作を[デプロイメント記録](#trace-a-deployment)と比較してください。また、[Console で同じスコープを確認する](./console.md#workspace-and-stack-scope)こともできます。

## グローバルオプション {#global-options}

| オプション / 環境変数                     | 効果                                                         |
| ----------------------------------------- | ------------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | 機械可読な JSON 出力（スピナーや装飾を抑制します）            |
| `--version`                               | CLI バージョンを出力します                                   |
| `--help`                                  | コマンドごとのヘルプを表示します                             |

`--json` をサポートするコマンドは stdout に `{ "ok": true, "data": ... }` 形式の結果を 1 つ返します。エラーの場合は stderr に `{ "ok": false, "error": ... }` を出力します。機械出力は明示的なアクション契約です。未対応のコマンドは**アクションの読み込みや実行の前に**このフラグを拒否し、終了コード `2`、コード `JSON_OUTPUT_UNSUPPORTED`、および `outcome: "not-started"` を返します。操作を実行してから出力形式についてエラーを出すことはありません。これは `OMNITRON_OUTPUT=json`、ネストされたコマンド、およびエイリアスにも適用されます。

JSON 対応と宣言されているコマンドが結果を返さずに終了した場合、`JSON_OUTPUT_CONTRACT_VIOLATION` と `outcome: "unknown"` が報告されます。この場合、操作自体は完了している可能性があるため、再試行する前に状態を確認してください。有限実行コマンドは終了前に出力を検証し、stdout と stderr を完全にフラッシュするため、大量のログエクスポートを別プロセスへパイプしても欠損しません。JSON の結果と終了ステータスの両方を確認してください。

## コマンド一覧 {#command-index}

| グループ | コマンド |
| ----- | -------- |
| **デーモンライフサイクル** | `up`, `down`, `ping`, `kill` |
| **バックエンドのインストールと置き換え** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **ローカルランタイムの更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **OS スーパービジョン** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **コントローラービルドとリリース** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **リリースアドミッション** | `stack check-release <project> <stack> <id>` |
| **開発 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **プロジェクト** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **トポロジ** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **スタック** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **アプリライフサイクルと監視** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **情報とシステム** | `list` (エイリアス `ls`), `status`, `config`, `init`, `system`, `audit` |
| **モニタリング** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **スケーリング** | `scale` |
| **診断とストレージ** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **データベーススキーマ** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **リモート** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **フリート** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [Linux システム配信](./cluster.md#linux-system-delivery), [ゲートウェイステージング](./releases.md#prepare-gateway) |
| **クラスター** | `cluster status`, `cluster step-down` |
| **シークレット** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **デプロイメント** | `deploy [project]`, `deploy build` |
| **インフラとイングレス** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **パイプライン** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **バックアップ** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **ノード** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **アクセスとファイル** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH と Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Web アプリ** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **ナレッジベース** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## トポロジワークスペース {#topology-workspace}

`omnitron topology refresh <project> [stack]` は、アプリケーションを起動せずにブートストラップの依存関係宣言をプライベート SQLite に明示的に取得します。この操作には管理者権限が必要で、制限付きの独立したリーダープロセスを使用し、最後に成功したメタデータを保持したままアプリケーションごとの失敗を返します。グラフの読み取りは閲覧者（viewer）も引き続き利用できます。アプリケーションや依存関係を再ビルドした後に更新を実行し、`project topology` または `topology show` でソース／取得時刻およびカバレッジ警告を確認してください。

独立して所有されているローカルスタックの準備済み候補から宣言を読み取るには、`omnitron topology refresh <project> <stack> --release <id>` を使用します。管理者は、前のリリースが稼働している間にこれらを取得できます。[ローカルリリースの準備](./releases.md#pin-a-local-stack)を参照してください。

`omnitron topology capacity <project> <stack> [--draft]` は、スタックで宣言された `capacity` ポリシーを設定済み、準備完了、および計画済みのレプリカ数と比較し、必要に応じて適格な追加分をトポロジドラフトにステージングします。

`omnitron topology show <project> <stack>` は設定済み、望ましい（desired）、および観測済みの配置を読み取ります。`export` はポータブルな JSON を書き出し、`draft <project> <stack> <file>` はリビジョン保護されたドラフトを保存し、`plan` はそれを検証し、`apply <project> <stack> <plan-id>` はそのターゲットを承認します。承認を行っても実行可能な設定の変更やマイグレーションの実行は行われません。[トポロジのレビュー、権限、および制限](./topology.md)を参照してください。

## データベースマイグレーション {#database-migrations}

`omnitron migrate [status|verify|up|down]` はデフォルトで `omnitron.migrations.ts` を使用します。`--config` で設定を選択し、`--daemon` でデーモンデータベースを明示的に選択します。`up --dry-run` はプレビューを行い、`up --to NAME` はプレフィックスを選択して適用し、`down --steps N` は末尾のステップをロールバックします。`verify` は整合性が不明または不一致の場合に終了コード 2 で終了します。`up` および `down` を直接実行するにはスタンドアロンインストールが必要です。クラスター化されたコントローラーのスキーマ変更には、レビュー済みのバックエンドスキーマワークフローを使用してください。[マイグレーションの設定とリカバリ](./migrations.md)を参照してください。

## バックエンドの置き換え {#backend-replacement}

`backend status --json` は、実行中のデーモンが常駐実行をサポートしているかどうかを報告します。`backend upgrade <sealed-dist> [--from-check <file>] --check` は、候補およびロールバック用アーティファクトを検証します。`--check` を指定しない場合は、常駐モードのバックエンドのみを置き換えます。`backend abort <checkpoint>` は、退役前の準備処理をキャンセルします。`backend recover <checkpoint>` は、無関係な稼働中バックエンドを横取りすることを拒否しますが、起動選択の公開が中断された場合には検証済みの後継バックエンドを調整できます。パブリックのバックエンド API が利用できない状態で、中断されたアクティベーションを読み取り専用で検査するには `--check`（`omnitron --json backend recover <checkpoint> --check`）を指定してください。`--check` は制御権の付与、レシートの書き込み、バックエンドの起動を一切行いません。レビュー済みの復旧（`--review <sha256>`）を実行するには、明示的なモードが必要です。モードには、`--certified-source`（チェックポイント不要。復元された準備済みソースが準備完了証明書を公開した後に `unconfirmed` 保留状態で終了した、マネージド macOS ユーザーインストール向け）、`--current-state`（チェックポイント不要）、または `--certified-candidate`（位置引数の `<checkpoint>` と、`--check` または `--review <sha256>` のいずれかの両方が必要）があります。検査処理が誤って復旧を実行してしまわないよう、`--certified-candidate` なしで位置引数の `<checkpoint>` のみを指定して `--review` を渡すと拒否されます。

`omnitron backend install <sealed-runtime>` は、検証済みリリースをアクティベーションせずに永続ストレージへコピーします（管理用レシーバーインストールでは `receiverRetentionProtocol: 1` を出力し、コピー前のリザーブチェックでコピー前に拒否された場合は `kind: 'runtime-copy-refused'` を含む `RuntimeCopyRefused` JSON を出力します）。`omnitron backend installation [--recovery] --json` は、起動選択、未完了のアクティベーション、および（`--recovery` 指定時は）復旧レコードを報告します。`omnitron backend select <sha256>` は、バックエンドと実行オーナーが停止している間に限り、インストール済みリリースを選択します。稼働中のインストールでは `backend upgrade` を使用します。これは準備完了後に選択をコミットし、ロールバックを保持します。安定したランチャーは `$OMNITRON_HOME/runtime/bin/omnitron` です。

ランチャーは、復旧用の独立した管理ブートストラップを保持したまま、選択された CLI に追従します。以前のアップデートによってランチャーが古いリリースのまま残っている場合は、現在の CLI で `omnitron backend launcher --json` を実行してください。これにより、選択されているインストール済みランタイムが検証され、インストールロックの下でランチャーがアトミックに更新されます。別のバックエンドを選択したり、サービスやアプリケーションを再起動したりすることはなく、未完了のアクティベーションがある場合は拒否されます。通常のヘルプやバージョン確認の呼び出しでは、バックエンドアーティファクトの完全なアドミッションを繰り返すことなくプライベートな選択状態を読み取りますが、バックエンドの起動や切り替え時には引き続き封印済みランタイム全体が検証されます。

オーナーの再起動をスケジュールする前に、候補をインストールしてから、その CLI を対象インスタンスに対して実行してください。

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

結果には、現在のリリース、提案されたリリース、およびマイグレーション範囲が示されます。`--check-return <selected-sha256>`（`--schema-plan` とは併用不可）を指定すると、1 回の読み取り専用検査（`returnCheck`）で、デプロイ先および戻り先の両ランタイム、双方向マイグレーション、ライブのコールドスタートインフラストラクチャプレビューをまとめて検証します。また、直接のコールド A→C 置き換えがサポートされている場合には JSON に `directPairRestartProtocol: 1` が報告され、オーナー切り替え前に再配信やレシート確認が必要なユーザーサービスのコントローラー管理アプリ向けには `infrastructure.ownerActions`（`redeliver` / `inspect-receipt`）が報告されます。このチェックはアプリケーションがオンラインの間にも実行できます。実際の選択処理では、バックエンドとオーナーが停止した後にインストールロックの下で同じチェックが繰り返されます。クラスター協調が無効化された独立監視下のワーカーは、両リリース間で完全な SQLite マイグレーションレジストリを比較します。コントローラー、登録済みワーカー、およびマネージドロールが証明されていないインストールでは、両方のレジストリを比較します。ワーカーマイグレーションに変更がある場合は、別途データ移行が必要です。コールド選択チェックに成功しても、ライブオーナーの互換性が証明されるわけではありません。その判断には `backend upgrade --check` を使用してください。

ウォームバックエンドのレビューには、コントローラーとガーディアンで `backendHandoffReviewProtocol: 1` が必要です。`backend upgrade <sealed-dist> --check --json` は、レビュー済みのコントローラー、設定ダイジェスト、および正確なバックアップ試行を報告します。適用処理では、ジャーナルリビジョンを通じて、それらの所有する試行のみをキャンセルできます。候補は退役前に凍結されたチェックポイントを依然として検証します。レビューによって復旧証明書が公開されるわけではありません。結果が不明な場合や新しいバックアップ試行がある場合は、切り替えがブロックされます。スタンドアロンのアップグレードでは、そのコマンド実行時に新しいアドミッションを取得します。個別の `--check` は検査であり、永続的な承認ではありません。Fleet および local-sync のプランは、呼び出しをまたいでレビュー済み権限を保持します。

サポートされている独立サービスでは、`omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` によってプライベートな切り替えプランが記録されます。`omnitron backend guardian apply <plan> [--check]` は、実行オーナーおよびアプリケーションプロセスを保持したまま、そのプランを検証または適用・再開します。既存のバックエンドリリースは、更新されたガーディアンの下で復元されます。

`omnitron backend schema prepare <sealed-runtime>` はマスターデータベースを読み取り、明示的にレビューされた互換性のある追加変更のためのプランを保存します。`omnitron backend schema apply <plan>` は、共有マイグレーションロックの下でそのプランを適用または再開します。ロールバック後は、`prepare <sealed-runtime> --from-plan <applied-plan>` により、元のランタイムと正確なデータベース履歴を確認したうえで、すでに適用済みの同じ拡張を修正済み候補に紐づけます。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` では、2 つの封印済みリリース間でのアップグレードまたはロールバックに、その正確な適用済みプランが必要になります。レガシーブリッジ、変更された定義、外部データベース、およびローカルノードのスキーマ切り替えは拒否されます。

**Omnitron 0.4.13 以降:** `backend select <installed-sha256> --schema-plan <applied-plan>` は、すでに適用済みのマスター拡張の後にコールド選択を許可します。このコマンドは、プライベートに公開されたレシート、元の封印済みリリース、実際のデータベース、および完全なマイグレーション履歴を確認します。後続の候補は、プランのターゲットと完全に一致するマスターおよびノードのマイグレーションツリーを持っている必要があります。このコマンドはデータベースを検査するだけであり、マイグレーションの適用も新しい拡張の承認も行いません。実際の選択には、引き続きバックエンドとオーナーが停止している必要があります。`--check` は通常のインフラストラクチャレビューも実行し、別の操作が未解決のまま残っている場合は拒否することがあります。

`backend upgrade --check` には候補側の CLI を使用してください。ドレインや委譲を行う前に、オーナーが宣言したライフサイクルコントラクトがチェックされます。互換性のないオーナーの場合は、計画的なオーナー切り替えが必要です。バックエンドが報告する場合、`backend status --json` には `execution.ownerCapabilities` が含まれます。

### 実行オーナーのクラッシュ後の復旧 {#recover-after-an-execution-owner-crash}

オーナーが異常終了すると、アプリケーションプロセスが生存したまま残ることがあります。新しいオーナーはそのネイティブプロセスハンドルを引き継ぐことができず、通常の起動処理は同一ブート内の異常終了レシートを拒否します。生存しているアプリケーションを停止する前に、クラッシュの証跡を保全し、ノード固有のドレインおよびロールバックを準備してください。

launchd を使用する macOS、または systemd システムサービスを使用する Linux では、`omnitron backend owner-reconcile prepare <worker-pids>` によってプライベートな復旧プランを封印します。非 Node プロセスを含め、記録されているクラッシュ前のすべてのアプリケーション、ワーカー、および子孫 PID をカンマ区切りリストとして指定してください。このプランは、プロセスの生存期間、ホストのブート、設定済みサービス、コントローラージャーナル、および異常終了オーナーレシートを紐づけます。Linux では設定済み cgroup も記録され、macOS では launchd ドメイン、ネイティブブートセッション、観測された子孫プロセス、およびそれらが保持するプロセスグループも記録されます。このコマンドはプライベートなプラン／封印レコードのみを書き込み、SQLite を開いたり、サービスを停止したり、アプリケーションにシグナルを送ったりはしません。プランが変更された場合やレガシーな未封印プランの場合は、新しく準備し直す必要があります。

別途承認されたドレインの後、`omnitron backend owner-reconcile acknowledge <absolute-plan>` を実行するには、古いオーナー ID が終了していること、設定済みの両サービスが停止していること、観測された所有グループが空であること、記録されたすべてのプロセス生存期間が消滅していること、およびカーネル上に実行ソケットが存在しないことが必要です。観測結果が不明または不完全な場合、あるいは設定、ジャーナル、ブートセッション、またはプランが変更されている場合は復旧が拒否されます。古いオーナーソケットであることが証明されたもののみ削除が許可されます。元の異常終了レシートはアーカイブされ、正常終了を装うように書き換えられることは決してありません。

macOS では、この証明の対象は、指定された ID、観測された子孫プロセス、および保持されたプロセスグループに限られます。通常の launchd ユーザーには cgroup に相当する封じ込め機構がないため、そのコホートに一度も記録されずにすでにデタッチおよび親プロセス変更（reparent）されたプロセスを確実に検出することはできません。独立して記録された子孫プロセスも含め、ドレインを監査してください。プロセス名検索で結果が空であることを証拠として扱わないでください。ネイティブの `ps`、`launchctl`、`sysctl`、および `lsof` の観測はすべて成功する必要があります。

macOS のブートフェンスには、プロセス生存期間の検査と共有される `kern.bootsessionuuid` が使用されます。従来の `kern.boottime` テキストは同じカーネルが稼働し続けていてもずれることがあるため、タイムスタンプの変化は再起動の証明にはなりません。異常終了したレガシーレシートは、テキストが異なっていても明示的な調整が必要です。新しいプランは、完全な元のレシートとそのハッシュを保持したまま、現在の UUID を紐づけます。ブート時刻テキストに基づく古いプランは再度準備する必要があります。真に正常なレガシーレシートは、引き続き通常起動の対象となります。レガシーまたは不正形式のログライター ID は、その PID が生存している間は未確認のままとなり、診断情報によってその不確実性が説明され、ネイティブでの終了が確認された後にのみ復旧が進行します。

互換性のある後継オーナーは、アプリケーションを起動する前に、カーネルロックの下で確認応答（acknowledgment）を 1 回だけ消費します。Linux では `flock` を使用し、macOS ではネイティブの `lockf` を使用します。ヘルパーの終了後も Node はロックされたファイル記述子を保持し、プロセスが終了するとロックファイルの削除や古い PID への依存なしにロックが解放されます。また、最終的な確認応答の公開に失敗した場合でも、永続的な消費レコードによってリプレイが防止されます。これらのプライベートレコードは偶発的な競合や中断された復旧から保護するためのものであり、同じファイルシステム UID を持つ別プロセスに対するアテステーションではありません。

起動に失敗した場合は、新しいプランと新しいネイティブ証跡が必要です。この復旧コントラクトを持たない古いランタイムを復元できるのは、後継が真に正常なシャットダウンを完了した後に限られます。別のオーナークラッシュ後に旧バイナリへの無条件ロールバックを約束しないでください。孤立プロセスの自動引き継ぎは実装されていません。

[要件、初回切り替え、および復旧](./backend-handoff.md)を参照してください。

## ローカルランタイムの更新 {#local-runtime-updates}

`omnitron runtime` はネイティブアーティファクトの検証を担います。`omnitron runtime update`
はローカルのスーパービジョン、Console、および記録されたスタックのレビュー済み移行を担います。

| コマンド | 結果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 候補を実行せずに、封印されたファイル、リンク、実行ビット、およびホスト互換性を検証します |
| `omnitron runtime update prepare <runtime>` | 検証済みの候補をインストールし、現在のインストール、スタック選択、インフラストラクチャ、および復旧計画を記録します |
| `omnitron runtime update apply <digest>` | その厳密な SHA-256 計画を再確認して 1 回適用します |
| `omnitron runtime update status [digest]` | 永続化されたレシートをオフラインで読み取ります。ダイジェストを指定すると、インストール済みの候補も確認します。 |
| `omnitron runtime update reconcile <digest>` | 操作の停止、開始、または再実行を行わずに、完全に観測された稼働中の候補を受け入れます |
| `omnitron runtime update recover <digest>` | シャットダウン前に中断された受け入れ（アドミッション）を解放するか、プロセス移行後に以前のインストールを復元して検査します |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | 記録された計画ダイジェストに対して、ランタイム更新後に延期されたアプリケーションをプレビューまたは再開します |
| `omnitron runtime update reserve` | 実行中のサービスを停止せずに、候補の Console コンテナーを事前割り当てします |
| `omnitron runtime update discard` | このインスタンスによって記録された未使用の Console コンテナー予約を解放します |

`omnitron --json runtime update` の実行中に標準エラー出力（stderr）へ改行区切りの進捗イベントを出力するには、`OMNITRON_UPDATE_PROGRESS=1` を設定します。クリーンな Omnitron チェックアウトで開発スコープに変更がない場合、`pnpm exec xec update local-auto --status` で現在のレシートを検査でき、`pnpm exec xec update local-auto --commit <SHA> [--dry-run]` で `local-sync` を通じて次の適格なコミットをプレビューまたは適用できます（変更がない場合は、先行する `--dry-run` で検証・インストール済みのランタイムと一致する準備済み計画を再利用します）。再利用可能なローカルビルドで追加のコンパイラ環境変数を許可リストに登録するには、`OMNITRON_DEV_BUILD_ENV` を設定します。

ローカル更新中の進捗を確認するには、`omnitron runtime update status` を実行します。
エージェントは `omnitron --json runtime update status --journal` を使用することで、
デーモンが停止している間や候補が利用できない状態でもレシートを読み取ることができます。
`receipt.phaseEnteredAt` には、アップデーターが各フェーズに最初に移行した時刻が記録されます。
検証済みの実行可能ファイルパスを取得するには、`omnitron --json runtime update status <digest>` をリクエストしてください。

クリーンな Omnitron チェックアウトから Xec を実行して更新を準備します。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

適用する前に、返されたスコープ、準備条件（readiness conditions）、および復旧の制限事項を確認してください。
`pnpm exec xec update local-sync --review <digest>` は移行を実行し、一覧にあるアプリケーションを再起動する場合があります。
応答が中断された後は `pnpm exec xec update local-sync --status` を検査し、結果が不確かな操作を繰り返さないでください。
候補がすでにレビュー済みの状態で稼働している場合は、`pnpm exec xec update local-sync --review <digest> --reconcile` を使用します。
復元には `pnpm exec xec update local-sync --review <digest> --rollback` を使用します。
キャッシュディレクトリは現在のユーザー専用（private）である必要があります。Xec は同じコミットとネイティブ Node プロデューサーに対して検証済みランタイムを再利用します。チェックアウトに変更がある場合は、新しい準備が必要です。また、開発チェックアウトでは、その厳密なコミット、プラットフォーム、アーキテクチャ、および Node バージョンに対応する完了済みのローカルリリースビルドも検出します。
バイト列は、再ビルド、アーカイブのコピー、または CI リクエストを行うことなく、使用前にローカルで検証されます。選択されたアーティファクトが無効な場合、別のビルドへ暗黙的にフォールバックするのではなく検証が失敗します。準備処理によってランタイムが有効化されることはありません。

**Omnitron 0.4.13 以降:** ホストの準備処理は、検証済みターゲットのプロセスローカルなファイルシステム証明を保持します。再利用時には、同じ内容を再読み込みすることなく、すべてのエントリの識別子（identity）、パーミッション、所有権、および変更時刻（change time）が確認されます。ファイル、リンク、またはマニフェストが変更されるとその証明は無効になり、古いバイト列を復元しても証明を復活させることはできません。新しいプロセスや別のコピーは独立して検証を行います。シリアライズされたパスと SHA-256 だけで検証のスキップが許可されることはありません。

パッケージングでは最大 4 つの独立したパッケージが同時にコピーされます。インストールでは最大 16 個の通常ファイルが同時にフラッシュされ、その配下（子孫）の後にディレクトリがフラッシュされます。各フェーズは、失敗を返す前に受け入れた I/O の完了を待機し、インストールは検証と永続性（durability）が成功した後にのみ公開されます。これらの上限により、バックアップ、ライブ状態、またはロールバックの受け入れ（アドミッション）を変更することなく、直列作業が削減されます。

`1ffcb13c` を含む Omnitron リポジトリビルドでは、`local-stage` は封印されたランタイムがインストールされるとすぐにインストールレシートを返します。`local-sync` はレビュー用に準備された計画を返します。一時ビルドディレクトリは別のプロセスによって回収されます。クリーンアップを検査する際は、同じ `OMNITRON_DEV_CACHE` を維持してください。

登録済みの各ワークスペース、最後の削除試行、エラー、および `$OMNITRON_HOME/runtime/accepted-cleanup.json` からの受け入れ後 `automatic` クリーンアップワーカーのステータス（`queued | started | deferred | complete`、`xec update local-sync --status` および `xec update local-auto --status` にも `cleanup` として表示されます。自動リタイアは、受け入れられた所有者ハンドオフの途切れない連鎖にわたる場合にのみ `runtime/local-updates/` 内の古いロール参照を解放します）を確認するには `pnpm exec xec update local-cleanup --status` を実行します。また、`$OMNITRON_HOME/runtime/releases/` 配下の参照されていないインストール済みランタイムを検査およびリタイア（最新の 5 バージョン、最近変更されたツリー、およびアクティブ／ロールバック／Docker 参照は保護されます）するには、`pnpm exec xec update local-cleanup --installed --status` または `--review <sha256>` を実行します。中断後に再開するには、`pnpm exec xec update local-cleanup` を実行します。クリーンなローカルコミットは、`.runtime-build.lock` 配下の検証済み凍結 `node_modules` ツリーを再利用し（独立した `pnpm exec` チェックアウト間で動作し、厳格なネストされた `verifyDepsBeforeRun=error` の下で単一の追加サブパスエクスポートに対して封印されたワークスペースリンクを再利用し、リンク欠落や外部ハードリンクがある場合はペイロード読み取り前にフェイルファストし、macOS ではストア書き込み順で APFS クローンを読み取ります）、ビルド空き容量チェックは macOS のディスクイメージバッキングボリュームを自動検出します（`OMNITRON_DEV_CACHE_RESERVE_MIB` を使用して、1〜8 GiB の範囲にクランプされた 1/64 容量下限を引き上げることができます）。
補助的な Xec 更新サブコマンドには、`xec update revalidate`、`xec update reattest`、`xec update deploy`（Linux の systemd ポリシーとユーザーマネージャー `kind: 'user'` ポリシーの両方をサポート）、`xec update host-auto`、`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`（独立した検証済みオペレーターを介して未確認の直接準備を封印します）、`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`（受け入れられた直接インストールまたは検証済みの履歴再配置の後に古い `pending: 'prepare'` ジャーナルエントリをリタイアさせます。不確かな apply に対しては使用されません）、`xec update fetch <commit> ... --baseline-catalog <file>`（アーカイブのダウンロードをリーダーロックから分離します）、`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime]`（割り当てられた Linux ディスク使用量を測定する読み取り専用パイプラインを生成します）、`xec host-operator <commit> ... --user-pair`（検証済みのユーザーマネージャーアーカイブを `$OMNITRON_HOME/user-pair-operators/<review>` 配下に登録します）、および `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`（中断された GitHub リリース準備を制限付きレンジダウンロードで再開します）も含まれます。
ワーカーは削除前にディレクトリの識別子とビルドロックを確認します。インストール済みのランタイムと更新レシートは、クリーンアップ中も引き続き利用できます。

準備処理は実行中の作業に対して読み取り専用です。その計画には、更新の適用によってキャンセルされる可能性のある、ローカルで所有されている厳密なバックアップ試行が明記されます。復元（リストア）、結果不明の操作、およびローカル所有権が確認されていない操作は引き続き受け入れ（アドミッション）をブロックし、キャンセル成功として扱われることはありません。

準備されたアプリケーションの健全性（ヘルス）は、最終検証を通じて受け入れ基準の下限として維持されます。`apply` 時には、健全性の悪化は受け入れやプロセス変更の前に拒否され、レビュー済みの計画がより弱いベースラインに置き換えられることはありません。健全性の改善のみであればダイジェストは維持されます。アプリケーション世代、構成、ロール、インフラストラクチャなどのその他の変更には、引き続き既存のチェックが必要です。
コールドスタートのインフラストラクチャプレビューでは、保持されているプロジェクトチェックアウトのゲートウェイ世代が検証され、拒否時には型付きの `issue` コード（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、`probe-unverified`、`probe-pending`、`peer-unverified`、`peer-unhealthy`）が付与されるため、不健全または未検証のピアサービスはゲートウェイ自体とは区別して報告されます（また、変更されていないライブ割り当て上の `probe-pending` は、起動後の観測期限内に収束できます）。
これによりワーカーローテーションが以前の計画と互換性を持つようになるわけではありません。[実装および有効化の境界](./backend-handoff.md#choose-the-update-mechanism)を参照してください。

プライベートな再起動スナップショットは、完全な整合性ダイジェストを保持します。再起動インテントの比較ではプロジェクトの `loadedAt` タイムスタンプのみが除外されるため、同一の定義を再読み込みしても計画は無効になりません。構成、起動順序、環境、リリース選択、および所有者／インベントリの識別子は引き続きバインドされます。

最終受け入れでは、ロール、アプリケーション、健全性、ソースウォッチ、保持された起動定義、Console、およびネイティブコンテナーを 1 つの 15 分間の期限の下で観測します。
明示的に保留中（pending）の起動またはレディネス観測は、その時間枠内で収束できます。インテントの変更や外部所有権が検出された場合は即座に拒否されます。読み取りの失敗や観測の期限切れが発生した場合、健全である可能性のある候補を自動的にリタイアさせることなく `recovery-required` が記録されます。レシートを検査して完全な稼働状態を再調整（reconcile）するか、復旧（recovery）をリクエストしてください。どちらの操作も、結果が不確かな起動を繰り返すことはありません。

`af43c7e3` でビルドされた CLI は、超過した制限時間を `details.timeoutMs` に報告します。サブシステムが保留中の観測結果を提供した場合、`details.lastObservation` はそのステージ、理由、および報告された PID を特定します。更新をオフラインで検査すると、`receipt.error` にも同じ理由が表示されます。`console` の観測結果は保留中の Console 公開を特定でき、`applications` の観測結果は新しいプロセス世代を待っているアプリケーション名を特定できます。

レビュー済みのダイジェストを適用すると、最初に `draining` が記録されます。`d52ccdde` を含むビルドでは、`consolePublication` を持つプランが、現在の Console とアプリケーションが稼働している間に新しい nginx コンテナーを割り当てます。そのネイティブ ID、ポート、構成、およびマウントされたビルドはプランと一致している必要があります。レシートは割り当ての開始時刻と完了時刻を `consoleAllocation.target` に記録します。古い Console がアドレスを解放すると、コントローラーは同じコンテナーを起動し、HTTP 経由でそのビルドスタンプを読み取ります。失われた Docker 応答は、記録された ID と照合して調整されます。

`d52ccdde` を実行している macOS インスタンスでは、元の nginx コンテナーが Console の名前とポートを保持したまま、launchd がサービスの停止を完了することがあります。その場合、更新は `The canonical Console belongs to another allocation` と報告し、アプリケーションの起動を保留します。このビルドでは、同じエラーによって復旧がブロックされることもあります。オペレーター支援による復旧をスケジュールする前に、`plan.consolePublication.containerId` 内の元の ID、割り当てレシート、および HTTP 経由で提供されているビルドを検査してください。提供元 ID が確立されるまで、既存のコンテナーとその構成を保持してください。

`d1068168` でビルドされたコーディネーターは、監視付きシャットダウン後にどのコンテナーが公開名を保持しているかを検証します。選択されたコントローラーを起動する前に、レビュー済みの先行コンテナーを完全な Docker ID で解放します。Docker が応答を失った場合、復旧処理は同じ退役レシートを使用してその ID を確認します。公開名に別のコンテナーが存在する場合は操作がブロックされます。準備完了済みの割り当てを再確認しても、最初に準備完了となった時刻は保持されます。

アドミッション時に、コントローラーは新しいバックアップを一時停止し、プランに記載されている未完了の試行をキャンセルできます。すでに完了した試行は再実行せずに確認されます。その後、コントローラーはプロセスを停止する前に、新しい復旧証明書と変更されていない再起動インテントを要求します。新しいバックアップの試行やアクティブなリビジョンの変更があった場合は、新たなレビューが必要です。稼働中のコントローラーは、このアドミッション契約のために `runtimeRestartAdmissionProtocol: 1` をアドバタイズします。

この一時停止はバックエンドの置き換えをまたいで維持されます。新しいコントローラーは、スケジュールを復元してバックアップの効果を許可する前に、同じネイティブ更新レシートを読み取ります。保存されたスケジュールは、CLI 応答が失われた場合でも、`accepted`、`rolled-back`、または `aborted` が永続化された後に再開されます。保留中、単一のスコープ付きオブザーバーが 1 秒後にレシートを再確認します。不明なバックアップクレームを消去したり、オペレーターのスケジュールを書き換えたりすることは決してありません。`omnitron backup schedules` はこの一時停止を報告し、その JSON の `admission` フィールドには更新ダイジェストとフェーズ、または証跡が欠落・無効な場合は `unconfirmed` の理由が含まれます。

シャットダウン前にアドミッションが失敗した場合、更新は自身の一時停止を解除して `aborted` を記録し、アプリケーションはロールバック再起動を行わずに継続します。解放の確認応答が失われると、レシートに `draining` が残ります。そのフェーズを復旧すると、アプリケーションの停止や復元を行わずに同じプランのアドミッションのみが解放されます。`omnitron backend status` は、引き続きすべてのアクティビティと復旧ブロッカーを報告します。

すべてのスタックに保存済みの厳密なインフラストラクチャ保持レビューがすでにある場合を除き、ロールバック用バックエンドもレビュー済みスタックブートをサポートしている必要があります。新しい候補をインストールしても、以前のランタイムにこの機能は追加されません。古いインストールでは、まず `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` でバックエンドのみの移行を確認してください。その移行をレビューして有効化した後、再度 `local-sync` を準備します。バックエンドのみのステップではオーナーとアプリケーションが保持され、後続のローカルプランでそれらの再起動がカバーされ、オーナーロールバック用にアップグレード済みバックエンドが維持されます。スコープと復旧契約については、[バックエンドハンドオフ](./backend-handoff.md) を参照してください。

プログラムによる検証ツールは、`@omnitron-dev/omnitron/runtime-artifact` から `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest`、または `runtimeDigestRecord` をインポートします。`inspectRuntimeArtifact` は検証済みファイルシステムスナップショット（`RuntimeArtifact`）に対する `assertUnchanged()` チェックを返し、ダイジェスト検証と最終のシングルパス鮮度チェックの間に実行されるオプションの `readDetails` コールバックを受け取ります。スナップショットが変更されると証明は無効になり、これは実行や有効化のための永続的な認可ではありません。

## デプロイを追跡する {#trace-a-deployment}

**Projects → Deployments** を開き、対象のスタックを選択します。追跡している操作とリリース ID および受信者を照合します。転送の完了は配信の確認にすぎません。ウィンドウを閉じる前に、各世代の起動とヘルス状態を確認してください。

| ステージ | コマンドと証跡 |
| --- | --- |
| ビルド | `omnitron release plan-build <project> <stack>` は、選択した発行者と固定されたプロジェクトおよびフレームワークのコミットに対する Pipeline 定義を書き出します。保存する前に出力ファイルを確認してください。 |
| 検査 | `omnitron pipeline show <id>` は、環境値を含む保存済み定義を読み取ります。出力は非公開に保ってください。実行状況の確認には `omnitron pipeline status <runId>` を使用します。 |
| 復旧コピーの検証 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` は、登録済みノード上の停止した PostgreSQL と MinIO のコピーを検証します。 |
| マイグレーションのリハーサル | `omnitron stack prepare-rehearsal <project> <stack> <release>` は物理検証の実行を使用します。その後、`omnitron stack rehearse-migrations <project> <stack> <release>` はそのプライベートコピー上でレビュー済みのアプリレジストリを実行します。 |
| 書き込み後の復元テスト | `omnitron stack plan-recovery <project> <stack> <release>` は、復元リリース、プローブコミット、および QA ノードにバインドされた定義を生成します。その QA ステップでは、固定された検証ツールと入力を使用して `omnitron pipeline qualify-recovery` を実行します。 |
| アドミッションの確認 | `omnitron stack check-release <project> <stack> <release>` は、ターゲットがこのリリースを受け入れるかどうかを報告します。何かを停止する前にブロッカーを確認してください。 |

### 失われた応答を復旧する {#recover-a-lost-reply}

まず `omnitron pipeline reconcile <runId>` で元の実行を検査します。調整はレシートを読み取ります。応答が欠落しているだけでは、受信側がすでに行動したかどうかは判断できません。

- 選択したリリースについて、`omnitron stack confirm-start <project> <stack>` で**実行中の世代を確認**します。元の `--release`、`--manifest` ダイジェスト、および `--node-id` を指定してください。これにより、別のコピーを起動せずに実行中のアプリケーションを確認します。
- 完全停止について、`omnitron stack confirm-stop <project> <stack>` で**元の操作を確認**します。`--operation`、`--source-node`、および `--source-host` をレビュー済みの停止と一致させてください。
- 中断されたローカル更新について、`omnitron runtime update resume-apps <digest> <project> <stack>` は前提条件の失敗後にスキップされたアプリケーションをプレビューします。`--review` を指定する前に、提案されたリストを確認してください。

### 中断されたインストールを検査する {#inspect-an-interrupted-installation}

中断されたパッシブステージについては、適格な検査者を使用して `omnitron fleet rollout inspect-stage-fence <node>` を実行してください。対応する Linux 管理者コマンドは `omnitron service inspect-stage-fence` です。`omnitron fleet rollout recover-stage-fence` またはそのローカル対応コマンドである `omnitron service recover-stage-fence` を使用する前に、観測結果を保持し、ホストと再起動の証跡を検証してください。

`omnitron service recover-installation` は停止したインストーラーとそのリースをレビューします。登録済みインスタンス上のレビュー済みリースのみを退役させてください。内部の `omnitron fleet retain-bundles` ステップはマネージドワークフローに属します。そのレシートは実行記録と一緒に保管してください。

## デーモンのライフサイクル {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

デーモンをバックグラウンドで起動します。現在の作業ディレクトリまたは上位ディレクトリの `omnitron.config.ts` を自動検出します。

| オプション                       | 効果                                                |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | `omnitron.config.ts` への明示的なパス                 |
| `-p, --project <name>`       | 初期プロジェクト名（デフォルト: CWD から自動検出）    |
| `-f, --foreground`           | ターミナルまたはスーパーバイザーに接続した状態でデーモンを実行 |
| `--no-infra`                 | Docker インフラストラクチャのプロビジョニングをスキップ |
| `--no-watch`                 | デーモン全体でファイル監視を無効化                    |
| `--master`                   | 初回実行時: クラスター内のマスターとして構成          |
| `--slave [host:port]`        | 初回実行時: スレーブとして構成（マスターアドレスは任意） |
| `--webapp` / `--no-webapp`   | コンソール UI の自動起動を切り替え                    |

フォアグラウンド起動では、制御は CLI の終了ハンドラーではなくデーモンのライフサイクルへ返されます。プロセスは初期化後も RPC の提供を継続し、シャットダウンは Titan が処理します。デーモンがすでに実行中の場合、再度 `up --foreground` を実行するとその状態が報告され、2 つ目のコントローラーを起動せずに終了します。

### `omnitron down` {#omnitron-down}

デーモンを停止します。このスタンドアロンインストールが所有するすべての管理対象プロジェクト、スタック、およびインフラストラクチャコンテナーを正常に停止します。グローバルオプションの `--json` に対応しており、シャットダウンに失敗した場合やデーモンに到達できない場合は 0 以外の終了コードで終了します。

### `omnitron release preflight` {#omnitron-release-preflight}

ビルドツールの利用可否、設定されたビルダー容量、実行中および待機中のジョブ、ならびに共有ストアへの公開のサポート状況を検査します。CI やパイプラインゲート向けに `--json` に対応しています。

### `omnitron release builds [project]` {#omnitron-release-builds}

コントローラーのビルドジョブを一覧表示します。登録済みの 1 つの `[project]` に絞り込むこともできます。エージェントや CI クライアント向けに `--json` に対応しています。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

ID を指定して単一のビルドジョブ（ゲート、進行状況、最後のエラーを含む）を読み取ります。ジョブが完了状態になるまでフェーズの遷移を監視するには `--follow` を指定します。`--json` に対応しています。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

他のプロジェクトが保持しているスロットに影響を与えることなく、ID を指定して待機中または実行中のビルドジョブを 1 件キャンセルします。`--json` に対応しています。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

コンソールのデプロイダイアログと同じ読み取り専用メソッドを使用して、ローカルまたはリモートスタックに対するデプロイ受け入れ判定を読み取ります。`--json` に対応しており、拒否された場合は 0 以外の終了コードで終了します。

| オプション | 効果 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: 同一のオーナーおよび保持されたコンテナー上でのアプリケーション再起動をレビューします |
| `--add-application <name>` | `--infrastructure preserve` と併用し、`stoppedStackReconciliation` をサポートする受信側で 1 つの独立したアプリケーション（起動依存関係やマイグレーションなし）を追加する操作をレビューします |
| `--return-expansion <digest>` | `--infrastructure preserve` と併用し、単一アプリケーション拡張からの復帰をレビューします（結果のレビューは `stack start --deployment-review <digest>` に渡します） |
| `--prepared <digest>` | 準備済みの正確な置換ソースを再確認します |
| `--recovery-release <id>` | マイグレーション済みスキーマでの書き込みについて適格と判定された復帰リリースをレビューします |
| `--recovery-run <uuid>` | リカバリーリリース用のネイティブ適格性確認実行 ID |
| `--recovery-probe <commit>` | 適格と判定されたアプリケーションリカバリープローブの完全な Git コミット |
| `--first-write` | 加算的マイグレーションに対する監視対象アプリケーションおよび初回書き込み受け入れを検査します |
| `--verify-run <uuid>` | 初回書き込み検査中にネイティブのクローズ済み物理コピーを再読み取りします |

### `omnitron ping` {#omnitron-ping}

デーモンがソケット上で応答するかどうかをプローブします。終了コード `0` は到達可能であることを意味し、0 以外はデーモンが停止しているか到達不能であることを意味します。`--json` に対応しています。

### `omnitron kill` {#omnitron-kill}

`omnitron down` が応答しない場合に、ローカルのデーモンプロセスを強制終了します。アプリケーションの正常なドレインは行われないため、その後で実行中のプロセスとオーナーのレシートを確認してください。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

プラットフォームのプロセスをオペレーティングシステムに登録します。レジデントモードでは、オーナーがアプリケーションを実行し続け、独立したガーディアンがバックエンドを監視します。結合モードでは、デーモンがアプリケーションプロセスも所有するため、デーモンの障害によってアプリケーションが中断される可能性があります。OS による監視とアプリケーションの監視は、それぞれ異なる責務を持ちます。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron service install` | OS 監視を登録します。レジデントモードではバックエンドとオーナーが停止している必要があります |
| `omnitron service install --prepare` | プロセスを停止せずに、独立したオーナーおよびバックエンドのサービス定義を準備します |
| `omnitron service install --prepare --owner-runtime <sha256>` | 選択されたガーディアン／バックエンドとは別に、インストール済みのオーナーバージョンを準備します |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 専用の Linux サービスアカウントが、検証済みの監視レコードを公開し、前のレコードを保持します。 |
| `omnitron service system-pair <action>` | ホスト管理者が専用の systemd ペアをレビュー、インストール、または起動します。インストールと起動には正確なレビューが必要です。 |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | 専用の Linux サービス ID の下で、保持されている両方のランタイムプレビューを読み取ります。 |
| `omnitron service system-transition <operation>` | レビュー済みの systemd ペア遷移（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、`verify-forward`）を監視します。`--recovery-review` は、非互換で拒否された直接オペレーターを置き換える際に先行する `prepared.json` の SHA-256 も受け付けます（非表示の `omnitron service system-seal` は未確認の直接準備を確定します）。 |
| `omnitron service receiver-completion --request <base64url>` | アップロードを再実行することなく、独立したインスペクターを介して、保持されている検証済みソースから未解決のパッシブレシーバーインストールを完了します。 |
| `omnitron service receiver-retention --request <base64url>` | 通常の後続インストール後、以前のパッシブレシーバーステージから検証済みの重複した `source/` および `runtime.tgz` のみをリタイアさせます。 |
| `omnitron service user-enrollment --request <input>` | 読み取り専用の Linux ユーザーマネージャー登録検査です（`--json` が必須。リースチャレンジや変更は発行しません）。 |
| `omnitron service user-operator <operation> --review <digest>` | アクティブな Fleet リースの下で、適格で非アクティブな Linux ユーザーマネージャーオペレーターを受信または検査します（`inbox`、`place`、`inspect`）。 |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | 変更を発行することなく、アクティブな Fleet リースの下で Linux ユーザーマネージャー提案を準備します。 |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | 登録済みホスト上で検証済みオペレーターと Fleet ユーザープランをバインドします（または保持された承認を検査します）。 |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | アクティブな Fleet リースの下で、承認された正確なユーザーマネージャーコマンドを 1 回実行（`execute`）または監視（`observe`）します（非表示の `omnitron service user-pair-maintenance --selector <hex>` ワーカーがレビュー済みゲートウェイの保留を処理します）。 |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Linux システム配信遷移中にレガシーのパッシブステージングフェンスを検査または復旧します |
| `omnitron service recover-installation` | 中断された OS サービスインストールを検査または復旧します |
| `omnitron service uninstall` | 監視対象のデーモンを停止し、サービスを削除します |
| `omnitron service status` | OS が監視しているかどうか、およびその報告内容を確認します |

準備（prepare）では、デフォルトで両方のロールに選択された確定済みランタイムが割り当てられます。`--owner-runtime` を指定すると、すでにインストールされて検証済みの別のオーナーを完全な SHA-256 によって選択できます。そのネイティブ実行可能ファイルと宣言された機能は、選択されたバックエンドの要件を満たしている必要があります。レビュー済みのシャットダウン後に、同じオーナーハッシュ、選択されたバックエンドハッシュ、およびサービススコープを使用してインストールしてください。別のインストール済みロールをレビューするには、停止中に `service install --prepare` を繰り返し実行します。保存されたプランは、引き続き同じインスタンス、実行ディレクトリ、スコープ、およびネイティブサービスに属している必要があり、現在のシェルに存在しないシークレットを含め、検証済みのプライベート環境がそのまま保持されます。保存されたレコードが無効な場合は準備が拒否されます。インストールではランタイム操作ロックの下で厳格なロール一致が維持され、プロセスの停止とネイティブサービスの休止状態が要求されます（PID が存在しないだけでは不十分です）。サービスの停止、フォールバックの選択、または古いオーナーの機能の自動アップグレードは行われません。バックエンドのみの更新には `backend upgrade` を使用し、現在のオーナーを維持します。

| プラットフォーム | スコープ（`--scope user\|system`） | 書き込まれるファイル |
| -------- | ------------------------------ | --------------- |
| macOS | `user`（master のデフォルト） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（レジデントモードでは + `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（レジデントモードでは + `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（レジデントモードでは + `omnitron-owner.service`） |
| Linux | `system`（slave のデフォルト） | `/etc/systemd/system/omnitron-daemon.service`（レジデントモードでは + `omnitron-owner.service`） |

**再起動はクラッシュ時のみ行われる**ため、`up` と `down` の意味は変わりません。正常な `omnitron down` は終了コード 0 で終了して停止したままになりますが、クラッシュや `SIGKILL` による異常終了では再起動されます（launchd では `KeepAlive={SuccessfulExit:false}`、systemd では `Restart=on-failure`）。サービスをインストールしても `down` の機能は失われません。

結合モードでは、スーパーバイザーは `omnitron up` がフォークするものと同じ `daemon-entry.js` を実行します（2 つのランチャーを持つ 1 つのデーモンコードパス）。このエントリーポイントは単一インスタンス用の PID ガードを保持しているため、両者が同時にバインドすることは決してありません。

## 開発 SDK {#development-sdk}

Omnitron 0.4.9 以降では、ソースアプリケーションを起動または再起動すると、起動前に既存の esbuild コンテキストがリフレッシュされます。修復されたパッケージインストールは、アプリケーションのソースファイルが変更されていなくても再解決されます。CLI および RPC は、オンライン状態が確認されたアプリケーションに対してのみ成功を報告します。再試行する前に、失敗した起動や進行中の起動を確認してください。

| コマンド | 結果 |
| --- | --- |
| `omnitron sdk init` | コンシューマーワークスペースの pnpm フックと配布ロックファイルを準備します |
| `omnitron sdk dev [checkout]` | ローカル SDK を選択して監視します。`--stack <name>` を指定すると監視対象のローカルアプリケーションのリフレッシュが有効になります。`--reuse-only <digest>` を指定すると再ビルドせずに検証済みビルドを再利用します |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK をビルドし、レビュー済みインフラストラクチャ上で停止中のローカル作業ツリーを起動して監視を継続します。1 回限りの実行にするには `--no-watch` を追加します。 |
| `omnitron sdk status [--stack <name>] [--explain]` | インポートを検証し、アクティブなソースを表示します。スタックを指定した場合は、その SDK 出力と現在のオーナー世代を記録されたリフレッシュレシートと比較します。`--explain` は、オーナーに問い合わせることなく（`admission: "not-checked"`）、ローカルレジストリメタデータ、チェックアウトのリビジョン／ツリー、ロックファイル／入力、解決済み SDK バージョン、および `previous.identity`（`device-changed-without-uuid`；新しい macOS レシートは APFS ボリューム UUID と inode を紐付けます）のオフライン診断を実行します。グローバルオプション `--json` に対応しています。 |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | 他のスタックに触れることなく、変更されていない承認済みレジストリ SDK 上で、新規の `preserve` 起動 1 件（または宣言された `staticCheckoutFiles` に限定された変更）を確認します。リポジトリのオブジェクト形式に一致する小文字の完全な SHA-1（40 桁の 16 進数）または SHA-256（64 桁の 16 進数）のコンシューマーコミット ID を受け付けます。 |
| `omnitron sdk prepare [checkout] --check` | 次の開発用選択でリカバリスナップショットが必要かどうかを確認します。コンシューマーが稼働中に保持する場合は `--check` を省略します。 |
| `omnitron sdk reconcile --stack <name> --check` | 記録された SDK 起動をオーナーと照合して検査します。承認済みの起動を確定するには `--check` を省略します。 |
| `omnitron sdk adopt --stack <name> --check` | コンシューマーが停止した状態で現在のファイルをレビューします。`--review <digest>` を指定すると、レビュー済みの状態を受け入れ、それ以前の不確定な試行を履歴に保持します。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 明示的なロールバックアーティファクトを伴う、レビュー済みの凍結レジストリ SDK 移行を復元または準備します（完全な SHA-1／SHA-256 コンシューマーオブジェクト ID を検証します。事前の SDK レシートがない初回移行では、ロールバック用にコミット済みの厳密な `@omnitron-dev/prism` パッチ 1 件を `plan.before.rollbackPatch` の下に保持できます。異なる pnpm を固定しているピアのローカルプロジェクトを検査する場合は、`OMNITRON_SDK_INSPECTION_PNPM` に pnpm バイナリの絶対パスを設定してください）。 |
| `omnitron sdk vendored` | コミット済みの SDK アーカイブを復元し、ロックファイルの整合性、インストールされたファイル、および推移的パッケージを検証します |
| `omnitron sdk recover [--stack <name>]` | 再ビルドやインストールを行わずに、保持された SDK バイトデータと依存関係バインディングを復元します |

各コマンドは `--project-dir <path>` を受け付けます。開発者による選択はマシンローカルです。
ウォッチャーは `sdk dev` のフォアグラウンドで実行されます。選択を保存しても、
バックグラウンドウォッチャーは作成されません。そのコマンドを実行したままにするか、終了後に再開してください。

`recover` には、ファイル所有権が検証済みの保持された移行と、停止したソースアプリケーションが必要です。
`--stack` を指定すると、指定されたローカルスタックもチェックします。中断されたビルドまたはインストールの前に所有権が記録されていなかった出力や、無関係な編集の上書きは拒否されます。リカバリはバイトデータとバインディングを復元しますが、アプリケーションの再起動や準備完了の認定は行いません。作業を再開する前に、`sdk status` とレビュー済みスタックの状態を確認してください。

Omnitron 0.4.9 以降では、`sdk status` は現在の Turbo ビルド入力、ネイティブ Node プロデューサー、および出力ダイジェストも検証します。これらが保存されたビルドチェックポイントと一致する場合にのみ、最新のビルドであると報告します。変更されたソースや依存関係、不完全なビルド、または古いチェックポイントがある場合は、`sdk dev` で再ビルドする必要があります。検査コマンドがインストール、ビルド、またはアプリケーションの再起動を行うことはありません。

確定済みのレジストリ SDK インストールを実行しているスタックの場合、`sdk status --stack` は、承認された一連の `local-sync` ランタイム更新によって生成された新しいアプリケーション世代も検証します（リンクされた `registeredPath` が物理的な `root` に解決され、かつ稼働中の世代、オーナー ID、保持された停止 ID、およびインベントリが prepare、admit、restore、accept の各段階で一致する場合に、`runtime update prepare` によって付与される読み取り専用の `registrySdk` ベースラインを使用します）。`registrySdk` は `sdk status --stack` 専用のベースライン証跡であり、インストールレシートを変更したり、SDK の選択、リカバリ、リコンシリエーション、またはマイグレーションを認可したりすることはありません。また、中止されたプラン、ロールバック、通常の stop/start、`preservationRenewal`、または変更されたチェックアウトによって発行されることもありません。SDK の保持処理中、進捗行では完了した通常ファイル数、シンボリックリンク数、および論理 MiB が最大 2 秒に 1 回（および `verify` 時に 1 回）報告されます。

SDK の監視は、ファイルシステムの監視に Xec Loader を使用します。Omnitron 0.4.9 以降では、監視対象のディレクトリと共有ファイルは Turbo タスクグラフに従い、変更にビルドが必要かどうかは Turbo の入力によって決定されます。ジェネレーターや共有設定を含め、ビルド入力を Turbo で宣言してください。サポート対象外または境界のない監視ルートは明示的なエラーを発生させます。アトミックセーブは検出され、変更は統合され、ビルド中に行われた編集はその後に処理されます。生成された出力やインストールされた依存関係によって再ビルドのループが引き起こされることはありません。キャンセルするとウォッチャーが閉じられ、アクティブなビルドの完了を待機します。
詳しくは、[ローカル SDK 開発とレジストリデプロイ](./releases.md#local-sdk-development-and-registry-deployments) を参照してください。

## プロジェクト管理 {#project-management}

*プロジェクト*（project）とは、複数の名前付きスタックを持つ 1 つのリポジトリのことです。リポジトリを一度登録すると、サブディレクトリの設定がそのオーナーにスタックを提供します。構成と安全な統合については、[プロジェクトとスタック](./projects.md) を参照してください。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | リポジトリを一度登録します |
| `omnitron project configuration list <project>` | 所有されている設定ソースを一覧表示します |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | すべてのソーススタックをインポートします。オプションの `--registration` を指定すると古い名前空間を保持します |
| `omnitron project configuration detach <project> <name>` | アプリケーションを再起動せずに、インポートされたソースをスタンドアロン登録として復元します |
| `omnitron project topology`（任意のプロジェクト、`--stack <name>`） | 設定済みの依存関係とカバレッジ警告を表示します。グローバルオプション `--json` に対応しています |
| `omnitron project list`（エイリアス `proj list`） | 登録済みプロジェクトを一覧表示します |
| `omnitron project remove <name>` | 登録を解除します（ファイルは削除されません） |
| `omnitron project scan` | アプリのブートストラップをスキャンし、そのインフラストラクチャ要件を報告します |

エイリアス：`omnitron proj` は `omnitron project` と同様に動作します。

## スタック管理 {#stack-management}

*スタック*（stack）とは、プロジェクト内の名前付き環境（典型的な値: `dev`、`staging`、`prod`）のことです。スタックは、デプロイメントとインフラの対象範囲をプロジェクト内のアプリのサブセットに限定します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron stack list [-p project]` (エイリアス `stacks list`) | 全プロジェクトのすべてのスタックを表示します（`-p, --project` でフィルタ可能） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 新しいスタックを作成します（`-t, --type local\|remote\|cluster`、デフォルトは `local`、`-a, --apps` はカンマ区切りのアプリ名または `all`、デフォルトは `all`） |
| `omnitron stack delete <project> <stack>` | スタックを削除します |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | スタック内のアプリごとのステータスを表示します（オプションでリモートデプロイ確認の待機も可能） |
| `omnitron stack progress <project> [stack]` | スタック、ノード、アプリごとの最新のリモート転送観測結果（オペレーション ID およびリリース ID を含む）を表示します |
| `omnitron stack diagnose <project> <stack>` | 起動前の読み取り専用の前提条件チェックと計画された変更を表示します |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | 管理者による[保持されたコンテナの観測結果](#revalidate-local)のプレビューまたは確認を行います（`--checkout-restart` は、チェックアウトゲートウェイの再起動リカバリ導入前の従来のローカルバックエンドとの橋渡しを行います）。アプリケーションは確認時点の停止または稼働状態のまま維持されます。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | 保持されたコンテナを持つ稼働中のローカルワーキングツリースタックに対して、管理者による[ローカルゲートウェイ Lua のリロード](#reload-local-gateway)のプレビューまたは確認を行います（`--revalidate` は Docker 再起動後のチェックを行います）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [アプリケーションを起動せずに、コールドスタート後のローカルゲートウェイ変更をレビューします。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 設定されたストアから不足しているリリースを取得し、ターゲットのアドミッションを確認して、ローカルまたはリモートスタック上にアーカイブをステージングします |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | スタックを起動します。明示的に指定されたリリースは永続的なローカル選択となり、以降の起動でも再利用されます。`--infrastructure preserve` を指定した場合、`--add-application` / `--return-expansion` によって単一アプリケーションの拡張を適用または取り消します。 |
| `omnitron stack start <project> <stack> --working-tree` | 登録済みソースから停止中のローカルスタックを起動し、そのリリース選択をクリアします。リリース専用スタックではこのオプションは拒否されます。 |
| `omnitron stack resume <project> <stack>` | 確認済みクラスター停止内のノード上で、保持されているリリースを再開します。部分的または未確認の結果の場合はゼロ以外の終了コードで終了します。`--json` 出力で各ノードを確認してください。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | `--dry-run` で各ターゲットを検査します。デフォルトではアプリケーションとコンテナを停止し、ボリュームを保持します。`--keep-infrastructure` を追加すると、コンテナと所有権を保持したままアプリケーションを停止します。実行時には同じモードとダイジェストを使用してください。 |
| `omnitron stack runtime <project> <stack>` | ランタイムの詳細（コンテナ、ポート）を表示します |

アプリケーションのみのメンテナンス停止では、自動的なアプリケーション再開も無効化され、選択されているリリースが保持されます。バックエンドやオーナーが再起動されてもアプリケーションが再び起動されることはありません。明示的に `stack start` を使用してください。両方の停止モードは、同じ権限、レビュー、実行フェンス、およびノードごとのレシートを共有します。保持を確認できないレガシーなリモートノードは、破壊的なフォールバックを受ける代わりに準備段階をブロックします。[確認済みスタック停止](./projects.md#confirmed-stack-stops)を参照してください。

### ローカル Docker の再起動後 {#revalidate-local}

同じコンテナが再び正常（healthy）になったものの、観測されたジェネレーションが変化した場合、管理者は稼働中のバックエンド上でそのエビデンスをレビューできます。これには、自身のインフラを所有する登録済みローカルスタック、保持されたアロケーション、および既存の preserve 起動承認が必要です。

```bash
omnitron --json stack revalidate sample dev
```

プレビュー内のプロジェクト、スタック、コンテナ ID、および変更内容を比較してください。確認を実行するかどうかを決める前に `data.launch` を検査してください。

| 変更された内容 | `data.launch` | 確認の効果 |
| --- | --- | --- |
| 承認が依然として一致している | `unchanged` | 保存されている起動承認が引き続き最新のまま維持されます。 |
| ネイティブの観測結果のみが異なる | `renew` | Omnitron はその観測結果を使用して承認を更新します。 |
| 新しいエビデンスから以前の起動を再現できない | `separate-review-required` | モニタリングは新しい観測結果を受け取ります。保存されている起動は変更されません。 |

起動に独自のレビューが必要な場合は、`omnitron stack start sample dev --infrastructure preserve --dry-run` で検査してください。

確認するには、正確な `data.digest` を `omnitron stack revalidate sample dev --review <digest>` に渡します。これによりコンテナが再度検査されます。コンテナの置き換えや、オーナー、設定、Ingress バインディングの変更があった場合、確認はブロックされます。どちらのステップでも、アプリケーションの起動、コンテナのプロビジョニング、リリースの選択、マイグレーションの実行は行われません。

### ローカルゲートウェイ Lua モジュールのリロード {#reload-local-gateway}

保持されたゲートウェイコンテナを備え、独立して所有されている稼働中のローカルワーキングツリースタックでは、管理者はアプリケーションを停止したりコンテナを置き換えたりすることなく、異なる 2 つの 40 文字の Git コミット間で変更された既存の単一 `lua/*.lua` ファイル（パーミッション `0644`）をレビューしてリロードできます。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

プレビューはローカルの Git オブジェクトから両方のコミットを読み取り、HEAD、Git インデックス、およびライブマウントされたファイルが `--to` と一致することを検証し、4 つの読み取り専用ゲートウェイマウント（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`）を検証したうえで、64 文字の SHA-256 `digest` とともに `operation: "reload"`（または、以前に確認されたリロードがモニターの調整のみを待っている場合は `"adopt"`）を返します。`--review <digest>` で確認します：

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

リロードは OpenResty の設定をテストし、`~/.omnitron/gateway-reloads/<container-id>/checkout.json` 配下にプライベートなインテントレシートを記録し、`HUP` シグナルを 1 回送信して、同じマスタープロセス配下の後続ワーカーを待機し、`launch` が `renew` の場合にのみ保存されている起動承認を更新します。確認中に RPC 応答確認（acknowledgement）が失われた場合、CLI は `outcome: "unknown"` でゼロ以外の終了コードにより終了し、自動リトライは行いません。次の操作を行う前に、スタックを検査して再度プレビューしてください。

無効化されたローカルスタックの場合は、現在完了している `--keep-infrastructure` 停止の UUID を `--retained-stop <uuid>` に指定します（アクティブなインフラモニターが稼働していないコールドゲートウェイ停止では、`stack stop --keep-infrastructure --dry-run` で `coldGateway: true` が設定され、独立したインベントリ確認に加えて明示的な `--review <digest>` が必要となり、`retainedGatewaySha256` が記録されます）。`--revalidate` と `--retained-stop` は排他的であり、`--retained-stop` は小文字の v4 UUID である必要があります。保持されているすべてのコンテナ ID、起動時刻、Lua ハッシュを確認してください。`--review <digest>` を追加する際は、同じコミットと停止 UUID を維持してください。プレビューおよび確認では `savedStart: null` と `launch: "separate-review-required"` が報告されます。アプリケーションは停止したままになります。ゲートウェイレシートは、SDK、バックアップ、またはデータベースマイグレーションを承認するものではありません。

### インフラを保持したまま再起動 {#restart-with-preserved-infrastructure}

保持されたリリースの場合、実行前に保持起動（preservation start）を検査します：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

レビュー済みの停止後、その正確な起動のために返されたダイジェストを使用します：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保持起動では、リリースアドミッションとネイティブインフラのエビデンスを再チェックします。プロビジョニング、セットアップ、マイグレーション、静的ファイルのアップロード、および環境のプロビジョニングはスキップされ、不一致がある場合は起動が拒否されます。ランタイムやインストールパスの変更により以前のダイジェストが無効になり、再レビューが必要になることがあります。

`stack stop --keep-infrastructure` は保持ポリシーを永続的に選択します。通常の起動や自動起動によって、これが暗黙的に調整（reconciliation）へ置き換えられることはありません。明示的な `--infrastructure reconcile` は、別途レビューされるプロビジョニング、セットアップ、およびマイグレーション操作です。責任境界については[インフラの所有権](./infrastructure.md#infrastructure-ownership)を参照してください。

初回起動前、または環境を変更した後は次を実行します：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

同じレポートは Console の **Stacks → Diagnose** にも表示されます。JSON には `checkedAt`、`durationMs`、`status`、構造化された `checks`、および明示的な `deferred` カバレッジが含まれます。終了コード `0` は前提条件チェックに合格したことを意味し、計画された作成やダウンロードを伴う場合があります。`1` はブロッカーが見つかったことを、`2` はエビデンスが不完全であるかリクエストが失敗したことを意味します。前提条件チェックの成功は、データベースマイグレーションやアプリケーションの起動を保証するものではありません。プロビジョニングやマイグレーションは実行されません。

ローカル Docker チェックには、宣言されたコンテナの所有権、仕様変更、ヘルス状態、イメージおよび名前付きボリュームの可用性、バインドマウント、ホストポートの競合が含まれます。リモートターゲットホストのチェックは明示的に不完全なままとなり、`infra inspect` と `node check` が補完的なエビデンスを提供します。プロジェクト設定はデーモンが読み込んでいる設定が使用されるため、プロジェクト設定ファイルを編集した後はリロードしてください。

### 停止したスタックをレビュー済みノードへ移動 {#move-a-stopped-stack}

| コマンド | 確立する内容 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 認定済みビルドマシン上で、ポータブルなデプロイ宣言をキャプチャします。 |
| `omnitron stack review-host-bindings <project> <stack>` | リリースおよび受け取り側（recipient）のパブリックホスト設定とユニットダイジェストを読み取ります。 |
| `omnitron host-config attest <profile>` および `omnitron host-config receive <ticket>` | インストールされたプライベート設定を証明（attest）し、Linux 受け取り側での短期間のパッシブインストールを承認します。 |
| `omnitron stack install-host-configs <project> <stack>` | 受け取り側のチケットを使用して、レビュー済みのホスト設定をインストールします。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 標準入力から読み取ったソルト付きフィンガープリントを使用して、発行済みの Monero メインネットサブアドレスをウォレットと照合します。 |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 停止したスタックのリリースと受け取り側をレビューします。返されたダイジェストを `--review` に渡すと、その配置（placement）が記録されます（起動の確認には `stack confirm-start --journal-run <ids...>` を使用します）。 |

配置の決定によって移動先が特定されます。起動後はランタイムのヘルス状態とアプリケーションデータを確認してください。[リリースライフサイクル](./releases.md)

## アプリのライフサイクル {#app-lifecycle}

`omnitron watch` は1つのアプリケーションのソース監視を制御します。登録状態を確認するには `omnitron watch status <app>`（存在する場合、`Source build <state> · attempt <N> · accepted <N|none>` と表示されます）を使用し、プロセス実行中に監視を一時停止するには `omnitron watch suspend <app>`、今後の変更に備えてその登録を復元するには `omnitron watch resume <app> <receipt>` を使用します。

これらのコマンドは `[app]` 引数を受け取ります。アプリを指定しない場合、管理対象の**すべて**のアプリに対して実行されます。

`start`、`stop`、および `restart` はテキスト出力のみを行い、アクションの開始前に `--json` と `OMNITRON_OUTPUT=json` を拒否します。実行後のアプリケーション状態を構造化して確認するには `omnitron list --json` を使用してください。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron start [app]` | 実行中のデーモン経由で指定したアプリを起動します。フリート全体の一括起動では、停止中のデーモンも起動できます。 |
| `omnitron stop [app] [-f]` | 選択したアプリケーションを停止します。強制停止を要求するには `--force` を渡します。 |
| `omnitron restart [app]` | 停止 + 起動 |
| `omnitron reload [app]` | 指定したブートストラップアプリケーションの監視対象の子プロセスを順次リロードし、最初の子プロセスの失敗、ID の変更、または 30 秒のヘルスタイムアウトで停止します。クラシックアプリケーションは再起動します。現在の一括コマンドではフル再起動が実行されます。 |

リクエストを1つのプロセスグループに限定するには、`omnitron start project/test/api` や `omnitron stop project/test/api` のような完全なアプリケーション名を使用します。既存のアプリケーションは、プロジェクトのリロード後も含めて、登録済みの起動定義を使用します。2つのスタックで共有されている短縮名の場合は、オペレーターが完全な名前を選択する必要があります。登録済みハンドルが見つからない場合、start と restart は一致するプロジェクトとスタックの宣言を受け入れます。名前指定の起動でデーモンに到達できない場合は、エラーで終了します。`omnitron up` でデーモンを起動すると、設定されたスタックも起動できます。管理対象のすべてのアプリケーションを対象にするには `omnitron stop all` を使用します。これらの操作には応答可能なデーモンが必要です。デーモン利用不可のメッセージが表示されたり接続が切断されたりした場合は、盲目的に再試行するのではなく、必ず `omnitron list --json` で観測されたアプリケーション状態を確認してください。デーモンを明示的にシャットダウンするには `omnitron down` を使用します。

名前を指定した `stop` は現在のプロセスグループを制御するものであり、有効化されたスタックにアプリケーションの除外を永続化するわけでは**ありません**。その後のスタック起動やブート復旧によって、そのアプリケーションが再び起動する可能性があります。停止レシートが成功したからといって、ポートやワークロード ID が代替用に利用可能なままであることの保証として扱わないでください。`stack stop` は**スタック全体**に対する永続的な意図を記録するものであり、兄弟アプリケーションを稼働させたまま1つのアプリケーションを除外する用途の代わりにはなりません。[スコープ付きオーナー契約](./backend-handoff.md#owner-compatibility)は低レベルのフェンスを提供しますが、公開されているアプリケーション単位のライフサイクルではまだその保証が公開されていません。

## 情報 {#information}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron list`（エイリアス `ls`） | アプリごとに1行、続けてトポロジープロセスごとに1行を表示 |
| `omnitron status` | デーモン全体の概要（アプリ、稼働時間、リーダー、インフラ） |
| `omnitron config [--json]` | 解決されたエコシステム設定を出力 |
| `omnitron init [--force]` | 現在のディレクトリにスターターを書き出します。既存の設定を上書きするには確認または明示的な `--force` が必要です。 |
| `omnitron init --existing --check` | 既存のパッケージまたはワークスペースのフレームワーク宣言と設定をプレビューします。 |
| `omnitron init --existing` | 登録用の空のアプリケーションおよびスタック設定を書き出します。 |

Ctrl+C で上書きプロンプトをキャンセルすると、既存の設定が保持され、ステータス `130` で終了します。非対話形式で置き換えるには `--force` が必要です。Omnitron 0.4.15 以降では、`--automation`、`--database`、および `--service` によって新しい[プロジェクトスターター](./projects.md#choose-a-project)の独立した機能を選択できます。既存のワークスペースについては、[登録ウォークスルー](./projects.md#bring-an-existing-project)に従ってください。

**`omnitron list` の子行の読み方。** インデントされた各行はアプリのプロセス・トポロジーの1つのエントリであり、そのうちの2つの列は単一の数値だけでは表せない情報を示しています。

プールエントリ（`instances > 1` を宣言しているもの）は複数のプロセスを実行し、行にはそのうちの1つの PID が表示されるため、稼働中のワーカー数も `transform (worker) ×2` のように併記されます。この数がトポロジーの宣言と乖離している場合は黄色で `×1/2` と表示され、`doctor` も同じ乖離を検出結果として報告します。

`RST` は、その行の再起動回数が計測されていない場合、`0` ではなく `-` を表示します。スーパーバイザーは子プロセスごとに再起動回数を保持しており、プールはスーパーバイザーの子プロセスではないため、プールの行では追跡されていないことを正直に示しています。`0` にすると、「一度も再起動していない」状態と「計測されていない」状態が同じに見えてしまうためです。

`UPTIME` は、その行に表示されている PID のプロセスの稼働時間であり、アプリ全体の稼働時間ではありません。1週間稼働しているアプリ配下で1時間前に再起動した子プロセスは、1時間と表示されます。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

このコマンドは、Console の **System** と同じ境界付きコレクターを使用します。名前指定されたノードは認証済みメッシュ経由で照会されます。JSON にはターゲット、収集タイミング、完全性、および完全なスナップショットが含まれます。コレクターごとの失敗を確認するには `snapshot.unanswered` を調べてください。終了コード 1 は、読み取り値が利用不可、古い、または部分的であること、あるいはホストクロックが進みすぎていることを示します。その場合でも、JSON には成功したすべての計測値が含まれます。

スタック起動もその結果を JSON で公開します。`outcome: "confirmed"` となるには、スタックが実行中であり、報告されたすべてのアプリケーションがオンラインで、かつ欠落しているインフラやノードがないことが必要です。部分的な応答には影響を受けるリソースが含まれ、終了コード 1 が設定されます。トランスポートのタイムアウトが発生すると、結果は未確認のままになります。リクエストを繰り返す前に、スタックとデプロイ履歴を確認してください。

## 監視 {#monitoring}

常駐モードでは、独立したオーナーサービスとバックエンドガーディアンサービスを使用します。準備、クラッシュ復旧、システムスコープ、およびオーナー障害の境界については、[バックエンドの置き換え](./backend-handoff.md#independent-os-supervision)を参照してください。

### `omnitron logs [app]` {#omnitron-logs-app}

ログを末尾から表示（tail）します。デーモン自身のログを読む場合は `[app]` を省略します。

| オプション | 効果 |
| ------ | ------ |
| `-f, --follow` | 新しいエントリをストリーミング表示 |
| `-n, --lines <N>` | 最新の N 件のエントリを表示（デフォルト `50`） |
| `-l, --level <lvl>` | `trace`、`debug`、`info`、`warn`、`error`、または `fatal` の最小重大度を指定。完全一致には `unknown` またはアプリケーション定義のレベルを使用します。 |
| `-g, --grep <pattern>` | メッセージの正規表現でフィルター |
| `--file` | ログファイルから読み取り（デーモンがオフラインの場合は自動フォールバック） |
| `--status` | ローカルキャプチャ、永続キュー、およびデータベースコミットのステータスを表示 |
| `--node <name-or-id>` | 登録済みの1つのリモートノードからレプリケートされたレコードを読み取り。ローカルファイルにはフォールバックしません |

本番環境の診断には完全なアプリケーションハンドルを使用してください：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` はレジストリを通じてノード名または一意の ID プレフィックスを解決し、Console と同じ `OmnitronLogs.streamLogs` 契約を使用します。`--node` と `--file` は相互に排他です。ローカルマシンを対象にする場合は `--node` を省略します。JSON 出力にはソースとノードが記録されます。結果が空であっても、リクエストが発生しなかったことを証明するものではありません。

### `omnitron monit` {#omnitron-monit}

プロセスごとのライブステータス、CPU、RSS メモリ、および再起動回数を表示する対話型ターミナルダッシュボードです。`q` を押すと終了します。`--json` は拒否されます。

### `omnitron health [app]` {#omnitron-health-app}

`titan-health` インジケーターに基づくデーモンおよびアプリケーションの複合ヘルスレポートです。デーモン全体のサマリーを表示するには `[app]` を省略します。`--json` をサポートし、全体のステータスが低下（degraded）または異常（unhealthy）の場合はゼロ以外の終了コードで終了します。

### `omnitron metrics [app]` {#omnitron-metrics-app}

現在の CPU、メモリ、レイテンシー、RPC カウンター、およびメトリクスストレージの確認状態（`storage.status`）のスナップショットです。`--json` をサポートしています。

| オプション | 効果 |
| --- | --- |
| `--local-postgres-waits` | ローカルのコントロールプレーン PostgreSQL プロファイルを使用して、集計待機時間、テーブルカウンター、データベース全体の `databaseBytes`、リレーションサイズ（`metrics_samples`、`logs`、`sync_ingested`）、および `metrics_samples` のインデックスサイズ/スキャンを検査します |

### `omnitron telemetry reset` {#telemetry-reset}

管理者は CLI または Console でメトリクスと運用ログを個別にリセットできます。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理者は `--dry-run`（デフォルト）を使用して、選択した履歴のサイズをプレビューできます。`--scope` は `metrics`、`logs`、または `both` を受け付けます。`--review` と `--receipt` には小文字の v4 UUID が必要であり、互いに組み合わせることや `--dry-run` と組み合わせることはできません。重複した `--scope`、`--review`、`--receipt` フラグおよび余分な位置引数は拒否されます。リセットを実行すると、コントローラーの PostgreSQL データベース（`public.metrics_samples` や `public.logs`）内のすべてのアプリケーションについて、同期されたコピーを含め、その履歴が完全に削除されます。監査レコード、同期レシート、ログファイル、バックアップ、およびリモートデータベースはそのまま保持されます。キューに入っていたエントリや新しいエントリは、リセット後に現れる場合があります。

2分以内に同じセッションおよびスコープで `--review <uuid>` を指定して1回確認します。開始前の検証が失敗すると `outcome: "not-started"` が報告されます。確認応答が失われた場合、CLI はステータス `1` で終了し、`{ scope, outcome: "unknown", receiptCommand }` を返します。リセットを繰り返すのではなく、同じスコープで `--receipt <uuid>` を確認してください。

### `omnitron health-check [app]` {#omnitron-health-check-app}

アプリケーションが報告するヘルス状態、宣言されたレディネス、および HTTP/TCP の可用性をチェックします。稼働中のプロセスや HTTP 200 であっても、失敗したアプリケーションチェックの結果を上書きすることはできません。アプリ名を指定しない場合、すべてのローカルアプリケーションと宣言されたスタックインフラが含まれます。

同じ構造化レポートを取得するには `omnitron --json health-check [app]` を使用します。人間向けモードと JSON モードのどちらも、いずれかのチェックが低下（degraded）または異常（unhealthy）の場合にステータス 1 で終了します。JSON 出力には個々のチェックとその理由が保持されます。

### `omnitron discover` {#omnitron-discover}

`OmnitronDiscovery.scanAll` を通じてローカルの Docker コンテナーと登録済み SSH ホストをスキャンし、レジストリでまだ追跡されていない Omnitron 管理のプロセスやコンテナーを検出します。既存のフリートを取り込む際に有用です。

## スケーリング {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

実行中のブートストラップアプリケーションにおいて、宣言された1つのプロセスプールのサイズを変更します。プロセス名は必須です。クラシックアプリケーションおよびシングルトンプロセスはサイズ変更できません。カウントは正の安全整数である必要があります。固定プールは、1 から設定された `maxInstances`（最大値が設定されていない場合は宣言サイズ）までを受け入れます。自動プールは、宣言された初期サイズを最小値として維持し、設定された最大値、または省略時は初期サイズの4倍を最大値として使用します。

これにより、再起動までのランタイムメンバーシップが変更されます。アプリケーション設定は書き換えられず、再起動すると宣言サイズに戻り、自動スケーリングは有効なまま維持されます。結果には選択したプールの観測数が報告されます。エージェント向けには、`omnitron --json scale <app> <count> --process <name>` がリクエスト、観測結果、および `lifetime: "until-restart"` を返します。送信したリクエストがタイムアウトした場合や結果が不明な場合は、再試行する前にそのプールを確認してください。

オーナーは `processPoolResize@1` をアドバタイズしている必要があります。古いオーナーはアプリケーションを変更せずにリクエストを拒否します。バックエンドのみを更新しても、実行中のオーナーにこの機能は追加されません。

## 診断 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

インストール全体を1パスで検証し、問題を特定する根拠と修正コマンドを報告します。

デーモン経由ではなくデータベースを直接読み取ります。スキーマが失われたデーモンであっても、RPC には問題なく応答し続けてしまうためです。

**検査対象:** すべての検出項目（finding）の `id` は対象領域から始まるため、次の表は出力で使用される一覧と同一です。

| 領域 | 確認内容 |
| ---- | ---------------- |
| `daemon` | デーモンが応答するか、応答速度、最近再起動したか、メトリクスを集約しているか |
| `app` | 管理対象アプリとそのサブプロセス、および申告されたポートと実際に応答しているポートの整合性 |
| `disk` | インスタンスファイルシステムの空き容量と、Linux RAID または NVMe の健全性。[ストレージアラートを調査する](./diagnostics.md#host-storage-health)。 |
| `infra` | インフラストラクチャコンテナ、ネイティブプローブの鮮度（`infra.health-probe`）、ストレージ/MinIO の容量マージンおよびジョブポリシーのカバレッジ（`infra.minio-capacity`、`infra.storage-reserve`、`infra.storage-job`、`infra.volume-capacity`、`infra.volume-comparison`）、公開ポート、スタックから切り離されたコンテナ |
| `db` | 到達可能性、デーモンが必要とするテーブル、保留中のマイグレーション、`public.logs` および `public.metrics_samples` のテーブルサイズ/肥大化（最古行の経過時間および `omnitron telemetry reset --scope <metrics\|logs> --dry-run` のプレビュー案内を含む） |
| `build` | ビルド出力より新しいソース、一度もビルドされていないソース、実行中のビルドより古いデーモン |
| `webapp` | コンソールが配信されているか、およびそのプロキシがデーモンに到達できるか |
| `logs` | 1つのメッセージがその日のエラーの大半を占めている状態、単一メッセージではないものの繰り返しが多くを占めている状態、行が二重に保存されている状態、制限なく再試行され続けている操作 |
| `alerts` | 条件式が絶対に発火しない有効化されたアラートルール |
| `metrics` | CPU またはメモリの計測値がそもそも届いているか |
| `project` | 登録済み全プロジェクトの設定（デーモンからではなくファイルから直接読み取り） |
| `auth` | 認証情報なしで応答する RPC メソッド、およびデーモンがこのホスト外部から到達可能かどうか |
| `doctor` | 検証ギャップが決してサイレントにならないよう、チェック自体が失敗した項目 |

| オプション | 効果 |
| ------ | ------ |
| `--json` | 機械可読な出力（下記参照） |
| `--volumes-only` | マウント済みボリュームをオンデマンドで検査します（ソケットフィンガープリント、デバイス、ファイルシステム ID ごとにグループ化し、`capacityVaries` を検出） |
| `--compare-volumes <file>` | 現在のマウント済みボリュームの観測結果を、保存された `--volumes-only` JSON スナップショットと比較します |
| `--storage-job <file>` | ローカルの `StorageJobPolicy` JSON（`<= 128 KiB`、呼び出し元所有、リンクおよびグループ/その他の書き込み権限なし、`--compare-volumes` とは排他）を、領域を予約したり書き込みを検証したりせずに `OmnitronInfra.observeStorage()` と照合してチェックします（`data.jobCoverage`、`writeVerified: false`、カバレッジ不完全時は `infra.storage-job` を検出） |

終了コードは、重要度 `error` の検出項目が1つでもある場合に `1` となるため、CI ゲートとして機能します。

**「問題が見つかりませんでした」の意味:** 実行できなかったチェックは、実行して何も見つからなかったチェックとは別に報告されます。

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

到達不能なデータベースがあると5つのチェックが巻き込まれて実行不能になり、応答しないデーモンがあると7つのチェックが実行不能になります。そのセクションがなければ、サイレントな検証ギャップと正常な結果がまったく同じ出力になり、運用者を正反対の判断へ導いてしまいます。

`--json` では同じ区別が2つのフィールドで表されます。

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

`ok` は「何も見つからなかった」を意味し、`complete` は「すべてを確認できた」を意味します。`ok` だけを読むゲートでは、健全なインストールと未検査のインストールを区別できません。

検出項目には安定した `id`（`db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` など）が付与されます。`skipped` エントリには、そのチェックが報告するはずだった ID、または1つのチェックが複数報告する場合は `prefix.*` が記載されます。

`project.config-unloadable` は必要になる前に知っておく価値があります。デーモンは読み込めない設定に対してアプリなしで起動するのではなく起動自体を拒否するため、この検出項目は該当プロジェクトのディレクトリで `omnitron up` が失敗した際に伝えられる内容と同じです。このチェックはデーモンに問い合わせるのではなくファイルを直接読み取ります。数時間前に読み込んだ設定を保持しているデーモンは、その後にファイルが編集されたかどうかを把握できないためです。

### `omnitron storage roots` {#omnitron-storage-roots}

オプションのコントローラーストレージ一括予約向けに、インスタンスローカルのファイルシステム識別子（`device` + `inode`）をプレビューまたは保存します（`OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT`、および `OMNITRON_STORAGE_SCRATCH_ROOT` によりシード可能）。

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

ネイティブのローカルホストを直接対象にするには `--native` を追加します。仮想ルートが設定された管理対象マスターデーモンでは、これらのルートにより [コントローラーメトリクス予約保護](./observability.md#virtual-host-reserve-protection) も有効になります。[ストレージルートと一括予約](./infrastructure.md#storage-roots-and-batch-reservations) を参照してください。

### `omnitron inspect <app>` {#omnitron-inspect-app}

アプリの詳細な診断情報（公開されているサービス、メモリ内訳、保留中のリクエスト）を表示します。

| オプション | 効果 |
| ------ | ------ |
| `--graph` | メモリ/サービスの代わりにライブ DI 依存関係グラフを描画します |
| `--format <mermaid|dot|json>` | グラフ形式（デフォルト: `mermaid`） |
| `--focus <token>` | グラフを1つのトークンとその閉包（closure）に制限します |
| `--direction <ancestors|descendants|both>` | 閉包の方向（デフォルト: `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

管理対象アプリの RPC メソッドを呼び出します。

```bash
omnitron exec api users findById u_42
```

引数は、JSON として解釈できる場合は JSON として解析され、それ以外の場合は文字列として扱われます。

### `omnitron env <app>` {#omnitron-env-app}

アプリケーションの解決済み環境変数（プロジェクト、スタック、アプリごとの上書きをマージした後）を表示します。デフォルトではシークレット値はマスクされます。`--json` に対応しています。

| オプション | 効果 |
| --- | --- |
| `--reveal` | シークレット値を平文で表示します（`admin` 専用。`OmnitronDaemon.revealEnv` を呼び出し、監査証跡にエントリを記録します） |

## リモートデーモン {#remote-daemons}

ローカルノードとリモートノードの両方で、同じ [ロールとプロセスの確認](#check-a-running-node) を使用します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | リモートを登録します（デフォルトポート `9700`） |
| `omnitron remote remove <alias>` | 登録を解除します |
| `omnitron remote list` | 登録済みリモートの一覧を表示します |
| `omnitron remote status <alias\|uuid> [--health]` | エイリアスまたは登録済みの正確なノード UUID を指定して、実行中のロール、オーナー観測値、およびアプリケーションプロセスを検査します（`--health` を渡すと、上限付き障害コードを含む現在のデーモン/アプリ健全性も表示されます） |

## フリート操作 {#fleet-operations}

すべてのリモート（およびローカルデーモン）にまたがって集約します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron fleet status` | フリート全体のステータス |
| `omnitron fleet health` | フリート全体のヘルス状態 |
| `omnitron fleet metrics` | フリート全体で集約されたメトリクス |
| `omnitron fleet list` | ハートビートの鮮度および有効な配置保留（placement-hold）リビジョンとともにフリートメンバーを一覧表示します |
| `omnitron fleet drain <member-id> [--apply]` | 正確なエンドポイントに対する配置保留をプレビュー（デフォルト）または設定します。実行中のプロセスは稼働したまま維持されます |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | メンバーのハートビートが最新（`<= 30s`）でリビジョンが一致する場合に、配置保留の解除をプレビューまたは実行します |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | オフラインメンバーの配置保留の解除をプレビューまたは実行し、オフラインとしてマークします（`admin`） |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | 固定されたリクエストおよびレシートのバイト列と照合し、過去に公開されたローカル静的アセットプールを検証します |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | ワークロードを停止せずに、ダイレクト Linux システム移行および保存済みロールバックブートプレビューを観測します |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Linux システム移行を実行または検査します（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`observe-external`、`status`）。`observe-external` では、未試行の schema-5 プラン上で独立して完了したダイレクトインストールを照合するため、ホストの受理済み `runtime update status --journal` レシートダイジェストからの `--review <sha256>` が必要です |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | 置換を開始せずに、独立した検証済みオペレーターを介して未確認のダイレクト Linux 準備を封印（seal）します |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | 独立したインストール済みインスペクターを使用して、未解決のパッシブレシーバーインストールを完了または検査します |
| `omnitron fleet rollout user-enrollment <file>` | `userDeploymentPolicy` を構築する前に、登録済みの Linux ユーザーマネージャーを読み取り専用で検査します |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | アクティベーションせずに、レビュー済みの Linux ユーザーマネージャーオペレーターアーカイブを配置または検査します |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | 登録済みの Linux ユーザーマネージャーを観測し、個別承認用のプランを返します |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | レビュー済みのユーザーマネージャープランを適用せずに登録済み受信者へ配信します |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | 承認された正確なユーザーマネージャーコマンドを1回実行（`execute`）または観測（`observe`）します |

登録済みの Linux システムについては、[配信と移行](./cluster.md#linux-system-delivery) に従ってください。
アプリケーションアセットについては、[ゲートウェイのステージングと公開](./releases.md#prepare-gateway) を参照してください。

## クラスター（リーダー選出） {#cluster-leader-election}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron cluster status` | 確定された権限、理由、リースの鮮度、エポック、および受信者フェンス（recipient-fenced）操作を表示します。`--json` に対応しています |
| `omnitron cluster step-down` | 管理者として現在のリースを解放します |

クラスター操作には、デーモン設定で `cluster.enabled: true` が必要です。

## シークレット（保存時暗号化） {#secrets-encrypted-at-rest}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron secret set <key>` | 非表示のターミナル入力または標準入力を使用してシークレットを保存します |
| `omnitron secret set <key> --stdin` | 自動化向けの明示的な標準入力です |
| `omnitron secret get <key>` | 復号されたシークレットを読み取ります |
| `omnitron secret list` | すべてのキーを一覧表示します（値は非表示です） |
| `omnitron secret delete <key>` | シークレットを削除します |
| `omnitron secret sync-probe-netrc <name> --key <key>` | [境界付き JSON-RPC ヘルスチェック](./infrastructure.md#bounded-jsonrpc-probes)向けに、1つの Vault JSON シークレット `{ "user", "password" }` から `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（`0700` 内の `0600`）をアトミックに具現化またはローテーションします |

`secret sync-probe-netrc` は選択されたアクティブなローカルコントローラーに接続し、Vault の読み取りを 1 回実行して、`<name>`（`^[a-z0-9][a-z0-9_-]{0,62}$`）および印字可能な ASCII 認証情報トークン（`user` 内の `"`、`#`、`\`、`:` は拒否）を検証します。その後、`0700` の `.{name}.pending` ステージングディレクトリを介して同時書き込みをシリアライズし、ファイルと親ディレクトリを `fsync` してから、`health.netrc` をアトミックにリネームして配置します。シンボリックリンク、ハードリンク、管理対象外のファイル、不正なモードまたは UID、あるいは 4096 バイトを超えるサイズは拒否されます。書き込みが中断された場合、`.{name}.pending` が残って新しい同期をブロックするため、オペレーターが終了を確認してステージングをクリアする必要があります。ファイルを直接バインドするのではなく、親ディレクトリをコンテナに読み取り専用でマウントしてください。

デーモンは暗号化エンベロープを SQLite 状態ストアに保存します。以前の `~/.omnitron/secrets.enc` はレガシーな移行元です。実行中のデーモンが Vault への書き込みを所有します。拒否された RPC 書き込みが、そのファイルを変更するフォールバックを行うことはありません。

値を省略するとターミナルでエコーバックなしに入力でき、または標準入力の安全なソースから渡すことができます。入力は 64 KiB に制限され、末尾の LF または CRLF が 1 つ取り除かれます。空の入力や、位置引数と `--stdin` の競合するソースは拒否されます。位置引数による値は互換性のために残されていますが、シェル履歴やプロセス引数によって露出する可能性があるため警告が出力されます。`secret get` は意図的に値を出力するため、その出力が意図された場合にのみ使用してください。

`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }` のように、プロジェクト構成には参照を保持してください。参照により、どのアプリケーションが値を受け取るかを制限できます。ソースファイル、フロントエンドバンドル、またはコマンド引数に認証情報を含めないでください。保存時暗号化を行っても、Vault のパスフレーズ、状態のバックアップ、およびホストアカウントを保護する必要がなくなるわけではありません。

リモートデプロイでは、コマンド引数に認証情報を埋め込むのではなく、Xec の SSH 標準入力チャネルを通じて解決済みの構成とマイグレーション環境を送信します。既存のデプロイリースは引き続きこれらの操作を保護（フェンス）します。ノード構成はプライベートファイル（0600）として具現化されるため、アプリケーションはコントローラーから独立して再起動できます。そのホストの管理者はこのファイルを読み取ることができます。マイグレーション出力には共通の診断用リダクター（マスキング処理）が使用されますが、アプリケーション自体もシークレットの値を出力しないようにする必要があります。失敗または中断されたマイグレーションは自動的に再試行されません。再実行するかどうかを決定する前に、その台帳（ledger）を確認してください。

## デプロイ {#deployment}

### プロジェクトのデプロイ — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` は、登録された単一ステップのデプロイパイプライン（`OMNITRON_DEPLOYMENT_TARGET` と照合してチェックされます。[デプロイレシートの検証](./releases.md#deployment-target)を参照してください）またはネイティブのレビュー済みイミュータブルリリース置換のいずれかを実行します。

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

また、`omnitron stack start <project> <stack> --release <id>` を使用して、ビルド済みリリースを直接デプロイまたはロールバックすることもできます。以前のリリースに戻る場合は、以前の ID を指定して同じレビュー済みワークフローを使用します。ローカルスタックについては、[ローカルスタックのピン留め](./releases.md#pin-a-local-stack)を参照してください。

`omnitron deploy app` と `omnitron rollback` は、拒否動作として残されています。以前のアプリ単位のパスでは、要求されたバージョンのインストールも以前のアーティファクトの復元もできなかったため、アプリケーションを変更せずに非ゼロの終了コードで終了します。対応する RPC ミューテーションも、データベースやプロセスの変更前に拒否されます。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

アプリケーションのアーティファクトを、配布や起動を行わずにビルドします。ソースコミット、マニフェスト、およびゲートを含むリリースをビルドするには、`omnitron release build` を使用してください。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

このマシン上のすべての Tor コンテナの Tor 隠しサービス（onion）アドレスを表示するか、単一の `[project]` および `[stack]` に絞り込んで表示します。グローバルな `--json` オプションをサポートしています。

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
| `omnitron infra down` | 現在のスタンドアロン構成が所有するコンテナを削除し、そのボリュームを保持します。レガシーの `--volumes` オプションは拒否されます。 |
| `omnitron infra status [--stack <project>/<stack>]`（エイリアス `infra ps`） | このホストを検査するか、登録済みスタックを解決してそのローカルコンテナまたはノードごとのリモート観測情報を表示します。[インベントリの読み取り](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 1つまたはすべてのインフラサービスのログを表示します |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | ローカルスタックの PostgreSQL シェルを開くか、SQL を 1 回実行します。このコマンドはクライアントの終了ステータスを返します。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | ローカルスタックの Redis シェルを開くか、選択されたデータベースで Redis コマンドを実行します。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | `--stack` を指定した場合、登録済みスタック所有者（`OmnitronProject`）を通じてマイグレーションのレビュー（`--dry-run`）、実行（`--keep-infrastructure` でアプリを停止した後に `--review` + `--request-id`）、または検査（`--status`）を行います。プログラムごとの台帳（ledger）を用いた準備済みローカルリリースマイグレーションには `--release <id> --ledger <file>` を追加します。スタンドアロンエコシステムで `--stack` を指定しない場合は、依存関係順にワークスペースの `pnpm run migrate` スクリプトを実行します。[データベースマイグレーション](./migrations.md#preview-and-diagnosis)を参照してください。 |
| `omnitron infra reset --yes` | 既存のボリュームを使用して、所有しているコンテナを再作成します。 |

直接的なインフラストラクチャの変更には、スタンドアロンインストールが必要です。名前付きスタックを宣言しているプロジェクトでは、コンテナのプロビジョニングや削除にプロジェクトおよびスタックのライフサイクルを使用してください。登録済みノードには、クラスターライフサイクルプロトコルを通じたアドミッション（受け入れ）が必要です。直接的なコンテナ操作では、削除前に所有権を検証し、観測された Docker ID を使用します。

## パイプライン（Xec 自動化） {#pipelines-xec-automation}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron pipeline check <file>` | JSON 定義とその依存関係グラフをオフラインで検証します |
| `omnitron pipeline list` | すべてのパイプラインを一覧表示します |
| `omnitron pipeline show <id>` | 1つの定義とその現在のリビジョンを検査します |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | JSON 定義を作成するか、同時編集を上書きせずにレビュー済みリビジョンを置換します |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 実行せずに安定したレビュー済みリクエストを永続化します |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 準備済みリクエストをクレームして 1 回開始します |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 完了した作業を再実行せずに、レビュー済みチェックポイントを続行します |
| `omnitron pipeline reconcile <runId>` | 新しい作業をディスパッチせずにリモート起動レシートを検査します |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 現在のリビジョンを読み取り、実行のために送信します |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | ステップ、試行回数、ステータス、保持された出力、およびオプションのシェルレシート検証を検査します |
| `omnitron pipeline cancel <runId>` | キャンセルを要求し、所有している実行の終了を待機します |

すべてのパイプライン RPC メソッドには `admin` 権限が必要です。パラメーターはソースの置換ではなくデータとして扱われます。失敗、キャンセル、および中断された実行では、status コマンドが非ゼロの終了コードを返します。定義、制限、およびリカバリー動作については、[Xec 自動化](./automation.md)を参照してください。

## バックアップ {#backups}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron backup create [database]` | 1つのデータベースをバックアップします。引数を省略した場合は、ローカルにプロビジョニングされたすべてのスタックデータベースをバックアップします |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 1つのバケットの現在のオブジェクト内容を取得します |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 1つのスタックのオニオンIDを取得します |
| `omnitron backup full` | このホスト上のスタックデータベース、宣言された MinIO バケット、Tor 鍵、およびデーモン状態を巡回してバックアップします |
| `omnitron backup list` | バックアップを ID、スタック、ターゲット、バケットとともに一覧表示します |
| `omnitron backup restore <id>` | 記録された元の場所へリストアします |
| `omnitron backup schedule <target> <cron>` | 1つのデータベース、`all`（すべてのデータベース）、または `full` パスをスケジュール設定します |
| `omnitron backup schedules` | 設定済みのスケジュール、最新の結果、および次回実行予定を表示します |
| `omnitron backup unschedule <target>` | スケジュールを削除します |

定期的な `all` または `full` パスから特定のローカルデータベースを除外するには、そのスケジュールを所有するデーモン上で[スケジュール済みデータベースの除外設定](./configuration.md#scheduled-database-exclusions)を構成します。`omnitron backup schedules` は、手動バックアップのみに利用可能なデータベースを識別します。その JSON 出力には、読み込まれた `scheduledDatabaseExclusions` と各パスの `excludedDatabases` が含まれます。手動で `omnitron backup create catalog/dev/cache` を実行した場合は、引き続き選択したデータベースが取得されます。

リソースのバックアップには、明示的なプロジェクトとスタックを指定してください。アプリケーションの書き込みプロセスが停止している間も保持されるインフラストラクチャは、引き続きアドレス指定可能です。デーモンはコンテナの所有権を検証し、その不変 ID を使用します。アーカイブインデックスにはプロジェクト、スタック、およびバケットが記録され、リストア時は別のスタックを代替選択するのではなく、利用できない元の場所へのリストアを拒否します。元の場所のメタデータを持たないレガシーアーカイブでは、条件を満たすローカルターゲットがちょうど1つだけ存在する必要があります。レガシーのオブジェクトアーカイブは `storage` バケットを参照します。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

作成およびリストアには管理者権限が必要です。CLI クライアントと Console クライアントは `OmnitronBackups` Netron コントラクトを共有しており、`createArtifactBackup` は `{ project, stack, kind: 'storage-objects', bucket }` または `{ project, stack, kind: 'tor-keys' }` を受け付けます。

`full` パスは、未宣言のバケットインベントリや失敗を含め、各ターゲットを個別に報告します。対象となるのはリクエストを受信したデーモン上にプロビジョニングされたリソースであり、リモートデーモンへ自動的に問い合わせることはありません。MinIO のバケットインベントリは、スタックで宣言された `buckets` から取得されます。明示的なアーティファクト取得では、同じプロビジョニング済みサービス上の別のバケット名を指定できます。

オブジェクトの内容は、同時実行数が制限された共有バックアップパイプラインを通じてストリーミングされます。各操作は専用のプライベート認証情報ディレクトリを所有しており、認証情報がホストコマンドの引数に現れることはありません。スナップショットは、転送とアーカイブの検証が完了した後にのみ公開されます。コピー中のインベントリ変更、サポートされていないオブジェクト名、およびポータブルファイルシステム上で衝突する名前は、明示的なエラーを引き起こします。

これらのオブジェクトアーカイブは現在のバイトデータのみを保持し、S3 のバージョン履歴、ポリシー、オブジェクトメタデータ、タグは保持しません。`full` パスはサービス間をまたぐアトミックなスナップショットではありません。アプリケーションレベルの一貫性が必要な場合は、書き込みプロセスを静止させてください。リストアはアーカイブされたキーを上書きし、他のキーはそのまま残します。また、既存のバケットが必要です。リストアが中断された場合は、書き込みプロセスを再開する前にリストア先の整合性を確認してください。

データベースダンプでは、プライベートなステージングファイルを使用し、ローカルプロセス、圧縮、ファイル書き込み、および公開に対して単一の期限を設定します。デフォルトのデータベース転送バジェットは、ダンプまたはリストアごとに30分です。[データベースバックアップポリシー](./configuration.md#database-backup-policy)の説明に従って、各デーモンで設定できます。出力先ファイルは排他的に作成され、既存のファイルが上書きされることはありません。公開の成功が確認応答される前に、ファイルの内容と格納先ディレクトリが同期されます。公開またはインデックス登録を確認できない場合、完了した出力先ファイルは保持され、エラーにはそのファイル名と未確定である旨が記載されます。操作を再実行する前に、そのパスとバックアップインデックスを確認してください。

過去の `.meta.json` レコードは、SQLite インデックスが同一の ID とメタデータを永続的に確認した後にのみ削除されます。データベースエラー、レコードの競合、またはファイル削除の失敗が発生した場合は、後で再試行できるようにソースが保持されます。これはインデックスを保護するための仕組みであり、アーカイブがアプリケーションのデータをリストアできるかどうかを検証するものではありません。

リクエストの失敗、部分的な取得、および空の取得パスは、ゼロ以外の CLI 終了ステータスを返します。リストアやスケジュールの変更には明示的な確認応答が必要です。読み取りコマンドは診断データの欠落と空のインデックスを区別し、バックアップやスケジュールが存在しない場合でも未カバーのスタックを表示します。以前に失敗したスケジュールパスは、それ以外が正常なステータスクエリにおいても警告として残ります。

`omnitron backup schedules` は、スケジュールおよびその最新の結果とあわせて、有効なデータベース転送バジェットと `databaseFreshness`（`source: 'postgres-index'` として、インベントリ登録されたローカル PostgreSQL データベースを `withinSchedule`、`overdue`、`missing`、`unscheduled`、`excluded`、`unconfirmed` に分類し、さらに `omnitron backup list` にも含まれる `unreachableStacks` と `inventoryIncomplete` を含む）を報告します。`--json` を指定すると、同じ診断データが返されます。バジェットを超過した場合は操作の失敗となり、部分的なバックアップとして成功扱いになることはありません。PostgreSQL のリストアでは個人の `psql` スタートアップファイルは無視され、最初の SQL エラーで停止します。SQL エラーやタイムアウトが発生しても、ターゲットにすでに適用されたステートメントはロールバックされません（リストアは単一トランザクションではありません）。書き込みプロセスを停止したままリストア先を調査し、再度リストアするか別の方法で復旧するかを判断してください。

ローカルの Docker クライアントが終了しても、コンテナ内のコマンドが停止したことの証明にはなりません。パイプラインは終了したと主張するのではなく、未解決のクリーンアップとして報告します。データベースバジェットはこのデーモン上の各 PostgreSQL ダンプまたはリストアに適用され、S3 転送と Tor アーカイブには別の制限があります。データベースごとの上書き設定や、コンテナ内 exec の検証済み終了処理は実装されていません。

### 単一操作の確認とリコンサイル {#backup-operation-recovery}

**Omnitron 0.4.13 以降で利用可能です。** これらのコマンドは、既存の `OmnitronBackups` 操作コントラクトを公開します。コントローラと同じレシートを使用するため、CLI 専用のジョブレジストリは別途存在しません。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` は未完了のバックアップおよびリストアの試行を一覧表示します。完全な UUID を指定すると、終端履歴を含めてその試行を読み取ります。確認は読み取り専用です。キャンセルとリコンサイルには管理者権限と、確認時に取得した正確なリビジョンが必要です。古いリビジョンでは、新しいリビジョンを取得して操作を再実行することなく失敗します。

`reconcile` は同じ実行を監視するものであり、ダンプやリストアを再実行することはありません。`cancel` は所有者にその試行の停止を要求し、期限付きの確認応答を待機します。リコンサイルが成功しても、結果として**失敗した（failed）**バックアップが返されることがあります。これはアーカイブが作成されたということではなく、実行の停止が確認されたことを意味します。未完了または不明な結果の場合は、ゼロ以外の終了コードと `BACKUP_OUTCOME_UNCONFIRMED` を返し、JSON エラー内に完全なレシートを含めます。未レビューの試行はリソースの占有を保持します。どちらのコマンドも、不完全なアーカイブを昇格させたり、作成が確認応答されていないコンテナ ID を捏造したりすることはありません。

`982499fb` を含むビルドのバックエンドでは、期限切れとなったデータベース転送に `BACKUP_DEADLINE_EXCEEDED` コードが付与されます。対処する前にその `state` を確認してください。`failed` レシートは実行が終了したことを確認するものです。`unknown` レシートは期限が経過し、実行が依然としてリコンサイルを必要としていることを意味します。操作 UUID は、レシートを転送フェーズとアーカイブのバイト数を含むデーモン診断情報に紐付けます。それ以前のビルドでレシートが `BACKUP_FAILED` のみを報告している場合は、対応するスケジュールパスまたはデーモンエラーを確認してください。

### 不明なバックアップのレビュー {#backup-unknown-review}

**Omnitron 0.4.13 以降で利用可能です。** エグゼキュータのリコンサイルによってデータベースバックアップの結果を確定できない場合、管理者は `omnitron backup acknowledge` を使用することで、古いバックアップが成功・失敗・停止したかのいずれかを断定することなく、新しいバックアップを許可できます。

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

このコマンドは、認証済みアクター、理由、タイムスタンプ、およびレビュー済みリビジョンを元のレシートに記録します。その状態は `unknown` のままであり、完了の証拠や認定済みアーカイブは存在しません。既存のアーカイブと未解決のステージングファイルはそのまま保持されます。古い操作 ID は再実行できません。**新しい**バックアップ ID はそのデータベースを占有できますが、ネイティブリコンサイルによって古い実行が停止または不在であることが確認されるまで、そのリソースに対するリストアやその他の操作は引き続きブロックされます。コントローラが依然としてその試行を所有している間、またはランタイムハンドオフを準備している間は、コントローラはレビューを拒否します。`backup operations` は引き続きレビュー済みの不明な試行を表示します。

終了ステータス 0 は、レビューがコミットされたことのみを確認します。応答が中断された後は、新しいリビジョンで判断を繰り返すのではなく、元のレシートを確認してください。キャンセルおよびリコンサイルは、それぞれ独自の結果チェックを保持します。

この RPC より前のコントローラに対しては、`--offline` が同じ操作ジャーナルを使用します。これには、通常のライフサイクルを通じてすべてのマネージドサービスが停止されていること、記録された所有者のクリーンなシャットダウンとネイティブプロセスの証拠があること、および選択されたランタイムがバックアップレビューをサポートしていることが必要です。このコマンド自体はサービスを**停止しません**。この手順を実行する前にメンテナンスウィンドウとロールバックを準備してください。対応したコントローラであれば、通常のオンラインコマンドではシャットダウンは不要です。

レビューが記録されると、ランタイム選択、バックエンドの置き換え、および復旧処理は、その履歴とリストア制限を保持できないコントローラを拒否します。アプリケーションリリースや実行所有者が以前のバージョンに戻された場合でも、ロールバックでは互換性のあるバックエンドを保持する必要があります。これはアドミッション判断であり、欠落した実行レシートの修復ではありません。

スケジュールはデーモンの再起動をまたいで永続化されますが、デーモンの停止中は実行されません。実行中の取得、リストア、およびスケジュールによる保持処理はバックエンドのハンドオフをブロックします。準備フェーズではスケジュールの受け入れが一時停止され、ハンドオフが中止されると永続化されたスケジュールが再び有効化されます。

Omnitron 0.4.9 では、明示的な `OmnitronBackups.deleteBackup` 操作に対するフェンシングも行われます。アーカイブの削除は非同期で行われるため、大容量ファイルの削除によって RPC やハートビートが停止することはありません。1つのアーカイブに対するリストアと削除は直列化され、独立したアーカイブ同士は互いに独立したまま処理されます。削除は、ファイルとインデックスエントリの両方が削除された後にのみ確認応答されます。失敗した場合は、再試行する前に報告された ID を確認してください。インデックスが未完了のクリーンアップを保持している一方で、ファイル自体はすでに存在しない可能性があります。一覧表示によってその削除が暗黙的に完了することはありません。

## Kubernetes {#kubernetes}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes Pod を一覧表示します |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Deployment をスケーリングします |

## ノード（インフラストラクチャマシン） {#nodes-infrastructure-machines}

フリート運用やリモートデプロイのために物理マシンまたは仮想マシンを登録します。`remote daemons` とは異なり、ノードはデーモンが実行されている場合もされていない場合もある SSH ターゲットです。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron node list`（エイリアス `ls`） | 登録済みノードと最後に観測された接続性を表示します。`--json` を指定すると、`data.nodes` に完全な ID を返します。 |
| `omnitron node add ...` | ノードを登録します（以下のフラグを参照） |
| `omnitron node update <id> ...` | ノードを更新します |
| `omnitron node remove <id>`（エイリアス `rm`） | ノードを削除します |
| `omnitron node check [id]` | 接続性をチェックします（省略時はすべてのノード） |
| `omnitron node ssh-keys` | `~/.ssh/` から利用可能な SSH 鍵を一覧表示します |
| `omnitron node reconcile <node>` | 履歴の未検証メトリクスを検査します（管理者専用） |
| `omnitron node alert-drill <node> [--reconnect]` | 登録済みのワーカー 1 台から[マーク付きテストインシデント](./observability.md#alert-drill)をキューに入れて検証します。管理者権限が必要です。 |

フリート自動化には `omnitron --json node list` を使用してください。各ノードには完全な ID、エンドポイント、ランタイム、タグ、および最新のステータスが含まれます。ステータスが null の場合は、コントローラーがまだ観測結果を取得していないことを意味します。同じコマンドは古いコントローラーに対しても動作します。

生のノードチェック結果を解釈するブラウザーおよび CLI ツールでは、`@omnitron-dev/omnitron/node-check` から `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED`、および `OmnitronCheck` / `OmnitronFinding` 型をインポートできます。すべての観測結果を `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` に分類するため、SSH タイムアウトや不正な形式の出力が `not-installed` や `not-running` として誤認されることはありません。

SSH 鍵認証では、ノードレジストリにファイル参照または暗号化された秘密鍵が保持されます。ノードを読み取りまたは編集すると、インライン鍵に対して **Keep stored key**（保存済みの鍵を保持）と表示されます。ノードのホスト、ポート、または SSH アカウントを変更する場合は、認証情報の明示的な選択が必要です。既存のインライン鍵は起動時にボールトへ移行されます。ボールトが利用できない場合、復旧のために元の認証情報が保持され、コントローラーは保留中の移行を報告します。

`node reconcile` は `--restore` を指定しない限り読み取り専用です。元のタイムスタンプ、値、および正規化されたラベルを使用して、保持されているソースサンプルを PostgreSQL と比較します。一致するサンプルは再利用され、欠落しているサンプルは Titan の永続ストレージトランザクションを通じて復元されます。ソースはそのコミット後にのみ証明を受け入れます。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` のデフォルトは `1` で、`1..2000` を受け付けます。1 ページには最大 256 エントリと 2 MiB が含まれます。JSON 出力には件数、未解決のソース行、および `continuation` オブジェクトが含まれます。その `after`、`through`、`epoch` を再開するには、`--after`、`--through`、`--epoch` を使用します。確認応答に失敗した後は、同じカーソルで再試行してください。完了した修復を繰り返しても新しいサンプルは作成されません。

ソースは調整プロトコルをサポートしている必要があります。未検証のエントリがない古いノードは no-op として応答します。ギャップのある古いノードに対しては、互換性のあるアップデートまたはレビュー済みのメンテナンスワーカーを準備してください。このコマンドは暗黙的に SSH コードを実行することはありません。[履歴調整](./cluster.md#reconcile-historical-metric-receipts)を参照してください。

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

`--ssh-secret-stdin` を指定すると、対話型ターミナルではマスクされたプロンプトが表示されます。**Enter** でパスワードまたは鍵のパスフレーズを送信し、**Ctrl+C** でノードを変更せずにキャンセルします。パイプは EOF まで読み取られ、末尾の 1 つの LF/CRLF が削除されますが、スペースは保持されます。入力は 64 KiB に制限されています。シークレットがコマンドライン引数になることはありません。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

`node update` では、`--ssh-auth` で明示的に変更しない限り、シークレットはノードの登録済み認証方式に属します。したがって、既存の鍵認証ノードでは `--ssh-auth key` を繰り返すことなく鍵のパスフレーズを受け取ります。

## Webapp（コンソール UI） {#webapp-console-ui}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron webapp build` | React + Vite バンドルをビルドします |
| `omnitron webapp start [-f]` | コンソールを起動して自動起動を有効にします。`-f, --force` を指定すると、このインスタンスが所有するコンテナーを明示的に置き換えます |
| `omnitron webapp stop` | このインスタンスのコンソールを停止して自動起動を無効にします |
| `omnitron webapp status` | コンテナーの状態と公開アドレスを読み取ります |
| `omnitron webapp open` | コンソールを開きます（必要に応じて自動起動の設定を変更せずに一時的に起動します） |

Omnitron 0.4.13 では、CLI とデーモンに対して 1 つのコンソールライフサイクルを提供します。start は、稼働中のデーモンのローカル管理者ソケットと、設定されたポートおよび公開ポリシーを使用します。status と stop は Docker を独立して検査するため、バックエンドに障害が発生していてもコンソールを停止できます。レビュー済みのランタイムアップデートがアクティブな場合、そのレシートが終了状態に達するまでコンソールの変更は保留されます。これらのローカルライフサイクル操作は、ネイティブの macOS/Linux ロックを使用します。

5 つのコマンドすべてがグローバル `--json` をサポートしています。build 出力には `distPath` と `durationMs` が含まれ、ビルダーのサブプロセス出力がキャプチャされます。start は観測された `running`、`healthy`、`port`、`url`、および `autoStart` を報告し、stop は `stopped` と `autoStart` を報告します。`autoStart` が null の場合は、更新対象の保存済みデーモン設定が存在しなかったことを意味します。open はシステムブラウザーのランチャーを待機し、`browserOpened` とコンソールを先に起動したかどうかを報告します。

ライフサイクルエラーは、`outcome: "not-started"`（例：デーモンが存在しない）、`"unknown"`（コンテナー操作が失敗し、部分的な変更が行われた可能性がある）、および `"applied"`（コンソールアクションは完了したが、システムブラウザーを開くなどの後続ステップが失敗した）を区別します。applied の結果はロールバックではありません。再試行する前に `omnitron --json webapp status` を確認してください。


## ナレッジベース（MCP） {#knowledge-base-mcp}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron kb mcp` | AI アシスタント用の MCP stdio サーバーを起動します |
| `omnitron kb index [--full] [--watch]` | ナレッジベースのインデックスを再作成します |
| `omnitron kb status` | KB インデックスの正常性と統計情報を表示します |
| `omnitron kb query <question>` | KB に対してクエリをテストします |

## 終了コード {#exit-codes}

| コード | 意味 |
| ---- | ------- |
| `0`  | 成功 |
| `1`  | 一般的な失敗（デーモンに到達できない、認可/RPC エラー、設定エラー、ゲートまたはブロッカーの失敗） |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`、`migrate verify` のチェックサム不一致、`cluster status` で `OmnitronCluster` が利用不可、または `stack diagnose` / `release status` の証跡が不完全 |
| `130` | `Ctrl+C`（`SIGINT`）による中断 |

`--json` 出力と組み合わせることで、あらゆる CI やエージェントのパイプラインを十分に駆動できます。

## ヒント {#tips}

- **`omnitron --json status | jq ...`** — あらゆるスクリプト可能なチェックのために jq へパイプします。
- **`omnitron logs my-app -f --grep error`** — 頻出パターンに絞ってフォローします。
- **`omnitron exec my-app users findById '"u_42"'`** — 引数に引用符付きの JSON 文字列を指定している点に注意してください。
- **`up` の前の `omnitron status`** — すでに実行中のものを確認することで、誤った二重起動を防ぎます。
- **エージェントワークフローでの `omnitron --json`** — スタイル付きの出力をパースしないでください。形式は安定していません。

## リリース {#releases}

`omnitron release` は、プロジェクトおよびランタイムのコミットからアーティファクトをビルドして検証します。ビルド、アテステーション、アーティファクトストアへの転送、および保持コマンドについては、[リリースと検証](./releases.md)を参照してください。

現在のスタックの状態、ノードの到達性、およびアプリケーション数を最後に記録されたデプロイと並べて確認するには、`omnitron release status <project>` を使用します。`--json` にも同じ証跡が含まれます。終了コード `2` は不完全な応答（報告されていない現在のリリース ID を含む）を示しており、「何もデプロイされていない」として扱ってはなりません。`release list` および `show` はコントローラーのアーティファクトと監査履歴を説明するものであり、それらのアーティファクトが現在実行中であることを主張するものではありません。

`omnitron release status <project> --inspect-installed` は、各スタックの保持アーカイブ、ブートストラップ、および報告されたフレームワークビルドに対する明示的な読み取り専用検査を追加します。アプリケーションを再起動したり、起動証跡を変更したりすることはありません。アーカイブの SHA-256 とバイト数によって一致するすべてのカタログリリースが識別され、変更、曖昧な一致、および利用できないノードバックエンドは引き続き可視化されます。JSON ではこれらの結果を `installed` に保持し、検証済みの起動レシートおよび監査履歴とは分離します。一致するブートストラップは部分的なチェックであり、インストールまたはロードされたすべてのコードを証明するものではありません。この操作は閲覧者（viewer）が利用でき、ノード、アーカイブ、および時間の制限を受けます。

## その他の運用コマンド {#additional-operational-commands}

| コマンド | 動作と主なオプション |
| --- | --- |
| `omnitron stack account <project> <stack>` | リモートスタック上でプロジェクトのアカウントツールを実行します。`--username` はアカウントを作成して生成されたパスワードを Vault に保存し、`--show` と `--census` はアカウントを確認します。`--remove` にはアカウント ID が必要です。ロールモデルとツール実装はプロジェクト側で提供されます。 |
| `omnitron stack maintenance <project> <stack> [action]` | デフォルトではゲートウェイのメンテナンスロックを直接照会します（コンテナの環境変数を読み取らずに、トランスポート、データチャネル、コマンド、および JSON エラーを区別します）。`on --minutes 15` で期限付きロックを設定し、`off` で解除します（停止中のゲートウェイとコンテナインスペクトの失敗を区別します）。レビュー済みのユーザーペアメンテナンスアクション `review`、`hold`、`verify`、`release` を実行する場合は、`--json` とともに `--user-hold <hex>` を指定します（`--minutes` は指定不可であり、スタックで選択されたリモートリリースと登録済み受信者に厳密に固定されます）。 |
| `omnitron remote restart <alias> <app>` | 登録済みのリモートデーモン上で指定されたアプリケーションを再起動します。 |
| `omnitron fleet rollout import <runtimes...>` | コントローラーアカウント配下にシールド済み Linux ビルドを取り込みます。同一のインポートではイミュータブルなカタログエントリが再利用されます。 |
| `omnitron fleet rollout builds` | カタログのコミット、アーキテクチャ、Node バージョン、ダイジェストを一覧表示します。`--json` をサポートします。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | バッチを保存して検証（qualification）を開始します。`--stage` は一致するカタログビルドを配布します。`--apply` はすべてのノードが検証に合格した後にプランを送信します。`--wait` は検証またはアクティベーションの進行を追跡します。べき等な送信には `--request-id <uuid>` を使用します。 |
| `omnitron fleet rollout apply <id>` | レビュー済みのマネージドバックエンド更新を計画された順序で開始します。 |
| `omnitron fleet rollout status [id]` | 保存されたプラン（`Selection revision at preflight <N>` / `preflightSelectionRevision` を含む）と各サーバーの結果を読み取ります。進行を追跡するには `--wait` を使用します。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 不確定な結果を現在のノードの証跡と照合して確認します（より新しいシールド済みコミットと照合する場合は `--superseded-by` を使用します）。 |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|inspect-stage-fence\|recover-stage-fence` | 登録済み Linux システムへの配信、レシーバーの受け入れ／完了、準備のシーリング、およびパッシブなステージフェンス復旧コマンドです。[Linux システム配信](./cluster.md#linux-system-delivery)を参照してください。 |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Linux ユーザーマネージャーの読み取り専用登録、ペア配信、プランバインディング、および 1 回限りの常駐ハンドオフコマンドです。[Linux システム配信](./cluster.md#linux-system-delivery)を参照してください。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | リモートノード上またはローカル（`--local`）で、リリースをまたいでイミュータブルな静的アセットプールを保持します。[イミュータブルな静的アセットプール](./releases.md#immutable-static-asset-pools)を参照してください。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | レガシーインフラストラクチャバインディングに対する双方向 Ed25519 + X25519 承認のための、ローカル Unix ソケット管理者ワークフローです。[保持されたインフラストラクチャバインディング](./infrastructure.md#retained-infrastructure-bindings)を参照してください。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | ローカルにインストールされている Agent Studio プロバイダー CLI とアダプターの準備状態を検査します。 |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | ローカルのサブスクリプションアダプターをプロジェクトワークスペースまたはプランニングルームに接続します。[Agent Studio](./studio.md) を参照してください。 |
| `omnitron fleet upgrade [nodes...]` | 登録済みノード上で Omnitron をビルドしてインストールします。まず `--dry-run` から始めてください。`--keep` は保持するバージョン数を制御します。作業ツリーがクリーンでない場合は `--allow-dirty` が必要です。 |
| `omnitron secret generate <key>` | 値を出力せずに Vault シークレットを生成します。`--bytes` は 16〜1024（デフォルト 32）、`--encoding` は base64、base64url、または hex を指定できます。 |
| `omnitron secret copy <from> <to>` | 値を出力せずに Vault キー間で値をコピーします。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | RPC パスワードと bitcoind 認証値のペアを生成します。`--user-key` と `--auth-key` が必要です。 |
| `omnitron infra inspect <project/stack>` | リモートホストのサービスを変更せずに検査します。繰り返し指定可能なオプションセレクター: `--unit`、`--path`、`--snap`、`--config`。認証情報に関する設定キーは拒否されます。 |
| `omnitron audit` | コントロールプレーンの変更を新しい順に表示します。`--action`、`--resource`、`--actor`、`--before` でフィルタリングできます。次のページを続けて取得するには `--before-id <entry-id>` を使用します。これら 2 つのカーソルオプションを併用しないでください。`--limit` は 1〜500（デフォルト 50）を指定できます。 |

アカウントのクリーンアップモードはプロジェクトのツールに属します。`--leftovers` は一覧調査（センサス）を実行し、`--leftovers rehearse` はロールバックされるトランザクション内で削除をプレビューし、`--leftovers apply` はコミットを伴う削除を要求します。クリーンアップを適用する前に、調査結果とプロジェクトポリシーを確認してください。

フリートプランのレシートには各ターゲットの `backupOperations` が公開されます。CLI と Console は、プランを適用する前にそれらの ID、リビジョン、リソースを表示します。完了済みのアーカイブは引き続き利用可能です。終了した試行はキャンセル不要ですが、変更された試行や新しいアクティブな試行には再レビューが必要です。自動ロールバックには、プラン作成後に開始されたバックアップをキャンセルする権限はありません。

## フリート復旧とホスト Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` は、選択したノードに対し、レシートからバンドルのアクティベーションを復旧するよう要求します。該当する操作によって生成されたレシートを使用してください。復旧は新規リリースでも、任意のファイルをデプロイするコマンドでもありません。

`omnitron infra ingress` は、アプリケーションスタックとは独立してホスト所有の Ingress を管理します。マニフェスト駆動の操作は Compare-And-Swap チェックに `expectedGeneration` を使用するため、古いプランでより新しいオーナーの状態を上書きすることはできません。

- `omnitron --json infra ingress configure <host.json>` — 1 回限りのイミュータブルなホストプロキシセットアップを実行します
- `omnitron --json infra ingress status` — 設定済み世代・観測済み世代、`ownerRevisions`、`recoveryPending` を読み取ります
- `omnitron --json infra ingress check <manifest.json>` — 読み取り専用の受け入れチェックを行います（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — イミュータブルなステージングと実際の `nginx -t` 検証を行います（`nativeConfigValidated: true`、`ownerRevision` を返します）
- `omnitron --json infra ingress apply <manifest.json>` — アトミックなシンボリックリンク公開とループバック確認を実行します（`preparedOwnerRevision` と初回のレガシー `takeover` をサポートします）
- `omnitron --json infra ingress remove <manifest.json>` — 1 つの `(project, stack, app)` オーナーを削除します
- `omnitron --json infra ingress restore <manifest.json>` — `fromGeneration`、`expectedGeneration`、`expectedOwnerRevision` を使用して 1 つのオーナーをロールバックします
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 別のテナントが参加する前に、初回のシーケンス 1 のレガシーオリジンハンドオフをロールバックします
- `omnitron --json infra ingress recover` — 中断された公開またはテイクオーバーのジャーナルを照合・修復します

マニフェストスキーマとテイクオーバーの前提条件については、[ホスト所有のパブリック Ingress](./infrastructure.md#host-owned-public-ingress)を参照してください。

計画的なメンテナンスウィンドウを設ける場合は、オーナーのドメイン、TLS、予約ポートを保持したまま、各ルートのロケーションに `[{ "path": "/", "deny": 503 }]` を指定してください。サービスや静的マウントを変更する前に、検証（validate）と適用（apply）を行います。HTTPS は `503`、`Retry-After: 60`、`Cache-Control: no-store` を返し、他のオーナーのルートは維持されます。`infra ingress restore` 用に以前の世代とメンテナンス時のオーナーリビジョンを保持しておいてください。プライベートな準備確認（readiness check）に合格してからトラフィックを開放してください。Ingress の復元はルーティングを変更するものであり、アプリケーションのプロセスやデータは変更しません。メンテナンス状態は、明示的な公開または復元が行われるまでデーモンの再起動をまたいで維持されます。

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

パスワード入力、アカウントのページネーション、アトミックなロール変更については、[Console アクセス](./access.md)を参照してください。独立して検証されたホストピン、セッション所有権、`Ctrl+]` による切断については、[SSH ワークスペース](./terminal.md)を参照してください。

| コマンド | 結果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | オフラインのコミッショニングホスト上でレビュー済みの登録情報に署名します。公開用の署名済み登録情報を書き出すには `--key-file` と `--output` を指定します。[オーナー復旧](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 実行中デーモンからの有効な RPC 権限を表示します |
| `omnitron access users` | 継続カーソル付きの安全なアカウントディレクトリを表示します |
| `omnitron access create` | 非表示プロンプトまたは標準入力から読み取ったパスワードでアカウントを作成します |
| `omnitron access role` | Compare-And-Swap によるロール変更とセッション失効を実行します |
| `omnitron access revoke` | アカウントのセッションを失効させます |
| `omnitron node ssh-key` | ホストのフィンガープリントを確認または明示的に信頼します |
| `omnitron node ssh` | Xec 経由の対話型シェルを起動します |
| `omnitron terminal list` | この呼び出し元が所有するセッションを一覧表示します |
| `omnitron terminal close` | 所有するターミナルを閉じます |

## ファイルワークスペース {#file-workspace}

`omnitron files` は、監査対応の Console ファイルサービスを共有しています。コマンドには `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish`、`upload-abort` があります。すべて `--json` をサポートし、チェック付きの変更操作には観測された `--version` を使用します。単一ディレクトリに対しては、`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` でアーカイブファイルまたは復元フォルダーを明示的に選択でき、`archive-formats --node <source> --to-node <destination>` でノードペアをプローブできます。フラグ、使用例、所有権、制限、復旧については、[ファイルワークスペース](./files.md)を参照してください。

スタックの stop/status の JSON には、ノードごとの確認情報を含む永続的な `stopOperation` が含まれます。応答が失われた場合は未確認とみなされ、必要なすべてのノードが停止を承認するまで CLI は異常終了します。リトライ、既存の割り当てバインディング、アップグレードの前提条件については、[確認済みスタック停止](./projects.md#confirmed-stack-stops)を参照してください。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — 各コンポーネントの役割
- [デーモン](./daemon.md) — `up` / `down` が実際に実行する内容
- [サービスリファレンス](./services-reference.md) — すべての CLI コマンドが対象とする RPC サーフェス
- [Console](./console.md) — GUI 版のインターフェース
