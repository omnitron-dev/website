---
sidebar_position: 3
id: "ja/omnitron/cli"
slug: "/ja/docs/omnitron/cli"
title: "CLIリファレンス"
description: "タスク別にコマンドを検索し、レビューで何が承認されるかを確認して、対応するオペレーターガイドを参照できます。"
locale: "ja"
canonicalId: "omnitron/cli"
canonicalSha256: "5b274b0a0ab6cc68"
---

# CLIリファレンス {#cli-reference}

`omnitron <command>` は単一のバイナリです。管理コマンドは `~/.omnitron/daemon.sock` 経由で Netron RPC を使用します。ローカルのビルド、設定、マイグレーションの各コマンドは CLI プロセス内で実行され、アプリケーションのマイグレーションはデーモンが起動していなくても実行できます。

インストールされている環境でのオプションを確認するには、`omnitron <group> <command> --help` を使用します。このページは [API インデックスのソースリビジョン](../reference/api-index.mdx) に準拠しています。一部のコマンドでは、公開済みパッケージに含まれるものより新しいコントローラーが必要になります。

## 稼働中のノードを確認する {#check-a-running-node}

まずは読み取り専用の確認から始めます。`edge` は一覧にある名前に置き換えてください。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 知りたい内容 | 確認する箇所 |
| --- | --- |
| リクエストを発行したコードはどれか？ | リモートリクエストの場合でも、CLI バージョンはコマンドを実行しているマシン側のものです。 |
| ノード全体が更新されたか？ | 各 backend、owner、guardian 行のパッケージと Git コミットを比較します。バックエンドの引き継ぎにより、他のロールが以前のビルドのまま残ることがあります。 |
| 観測データは最新か？ | プロセスの状態を解釈する前に、**Owner RPC**、観測データの経過時間、および owner エポックを確認します。 |
| 実行中のアプリに PID がないのはなぜか？ | 1つのグループに複数のプロセスが含まれることがあります。ターミナルを広げて、インデントされたプロセス行の名前、状態、PID を確認してください。ダッシュは、その行に PID が指定されなかったことを意味します。 |
| アプリはリクエストを処理できる状態か？ | ヘルスチェックとリリースの確認には `omnitron stack status <project> <stack>` を使用します。オンラインのプロセスであっても、依存関係の待機中である場合があります。 |

古いピアではバージョンや子プロセスが省略される場合があります。`not reported` は証拠が欠落しているものとして扱ってください。自動化の場合は、`omnitron --json remote status edge` をリクエストし、返されたロールおよびアプリケーションの世代を検査します。

## 1つのスタックを検査する {#inspect-one-stack}

質問を選択し、`omnitron stack list` で確認した名前を入力してください。このビルダーは読み取り専用コマンドを整形するだけです。入力した名前はブラウザ内にとどまります。生成されたコマンドは、対象のコントローラーに対してご自身で実行してください。

<StackInspection hydrate="visible" locale="ja" />

たとえば、まずスナップショットを取得し、同じプロセスについて健全な観測が2回得られるまで待機します。`reports` と `dev` は、ご使用のプロジェクトおよびスタックに変更してください。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**なぜ2回待機するのですか？** 観測の間に代替プロセスがオンラインになる可能性があるためです。CLI は各プロセスの世代、PID、再起動回数に加え、リリース、起動、インフラストラクチャの証跡を確認します。ID に変化があると、新しい2回1組の観測が開始されます。タイムアウトした場合、スタックは変更されません。

前提条件が不足している場合は、起動を決定する前に[予定されている変更を確認](#stack-management)してください。リモート転送の場合は、その操作を[デプロイ記録](#trace-a-deployment)と比較します。[Console で同じスコープを確認](./console.md#workspace-and-stack-scope)することもできます。

## グローバルオプション {#global-options}

| オプション / 環境変数 | 効果 |
| --- | --- |
| `--json` / `OMNITRON_OUTPUT=json` | 機械可読な JSON を出力し、スピナーや装飾を抑制します |
| `--version` | CLI のバージョンを出力します |
| `--help` | コマンドごとのヘルプを表示します |

`--json` をサポートするコマンドは、stdout に1つの `{ "ok": true, "data": ... }` 結果を返します。エラーの場合は stderr に `{ "ok": false, "error": ... }` を出力します。機械可読な出力は明示的なアクション契約です。非対応のコマンドは、**アクションの読み込みや実行を行う前に**、終了コード `2`、コード `JSON_OUTPUT_UNSUPPORTED`、`outcome: "not-started"` でこのフラグを拒否します。操作を実行したあとに出力形式についてエラーを出すことはありません。この動作は `OMNITRON_OUTPUT=json`、ネストされたコマンド、およびエイリアスにも適用されます。

JSON 対応が宣言されているコマンドが結果を返さずに終了した場合は、`JSON_OUTPUT_CONTRACT_VIOLATION` と `outcome: "unknown"` が報告されます。操作自体は完了している可能性があるため、再試行する前に状態を確認してください。有限時間コマンドは終了前に出力を検証して stdout と stderr をフラッシュするため、大規模なログエクスポートを別のプロセスにパイプで渡す場合でも欠損なく出力されます。JSON の結果と終了ステータスの両方を確認してください。

## コマンド索引 {#command-index}

| グループ | コマンド |
| --- | --- |
| **デーモンライフサイクル** | `up`, `down`, `ping`, `kill` |
| **バックエンドのインストールと置換** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **ローカルランタイムの更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **OS スーパービジョン** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition` |
| **コントローラービルドとリリース** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **リリースアドミッション** | `stack check-release <project> <stack> <id>` |
| **開発用 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **プロジェクト** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **トポロジ** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **スタック** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **アプリのライフサイクルと監視** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **情報とシステム** | `list` (エイリアス `ls`), `status`, `config`, `init`, `system`, `audit` |
| **モニタリング** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **スケーリング** | `scale` |
| **診断とストレージ** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **データベーススキーマ** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **リモート** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **フリート** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [Linux システム配信](./cluster.md#linux-system-delivery), [ゲートウェイのステージング](./releases.md#prepare-gateway) |
| **クラスター** | `cluster status`, `cluster step-down` |
| **シークレット** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **デプロイ** | `deploy [project]`, `deploy build` |
| **インフラと Ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **パイプライン** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **バックアップ** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **ノード** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **アクセスとファイル** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH と Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Web アプリ** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **ナレッジベース** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## トポロジワークスペース {#topology-workspace}

`omnitron topology refresh <project> [stack]` は、アプリケーションを起動することなく、プライベート SQLite にブートストラップ依存関係宣言を明示的にキャプチャします。このコマンドには管理者権限が必要で、上限付きの独立したリーダープロセスを使用し、最後に成功したメタデータを保持したままアプリケーションごとの失敗を返します。グラフの読み取りは閲覧者も引き続き利用できます。アプリケーションまたは依存関係のリビルド後に更新し、`project topology` または `topology show` でソース／キャプチャ時刻とカバレッジ警告を確認してください。

独立して所有されているローカルスタックの準備済み候補の宣言を読み取るには、`omnitron topology refresh <project> <stack> --release <id>` を使用します。管理者は以前のリリースが稼働している間にそれらをキャプチャできます。[ローカルリリースの準備](./releases.md#pin-a-local-stack)を参照してください。

`omnitron topology capacity <project> <stack> [--draft]` は、スタックで宣言された `capacity` ポリシーを設定済み、準備完了、および計画済みのレプリカと比較し、オプションで対象となる追加分をトポロジドラフトにステージングします。

`omnitron topology show <project> <stack>` は、設定済み、目標（desired）、および観測済みの配置を読み取ります。`export` はポータブルな JSON を書き出し、`draft <project> <stack> <file>` はリビジョン保護付きのドラフトを保存し、`plan` はそれを検証し、`apply <project> <stack> <plan-id>` はそのターゲットを受理します。受理しても、実行可能な設定の変更やマイグレーションの実行は行われません。[トポロジのレビュー、権限、および制限](./topology.md)を参照してください。

## データベースマイグレーション {#database-migrations}

`omnitron migrate [status|verify|up|down]` は、デフォルトで `omnitron.migrations.ts` を使用します。`--config` は設定を選択し、`--daemon` はデーモンデータベースを明示的に選択します。`up --dry-run` はプレビューを実行し、`up --to NAME` はプレフィックスを選択し、`down --steps N` はサフィックスをロールバックします。`verify` は整合性が不明または不一致の場合に終了コード 2 で終了します。`up` および `down` を直接実行するにはスタンドアロンインストールが必要です。クラスター化されたコントローラーのスキーマ変更については、レビュー済みのバックエンドスキーマワークフローを使用してください。[マイグレーションの設定とリカバリ](./migrations.md)を参照してください。

## バックエンドの置き換え {#backend-replacement}

`backend status --json` は、実行中のデーモンが常駐（resident）実行に対応しているかどうかを報告します。`backend upgrade <sealed-dist> --check` は、候補およびロールバック用アーティファクトを検証します。`--check` を指定しない場合は、常駐モードのバックエンドのみを置き換えます。`backend abort <checkpoint>` は退避（retirement）前の準備を取り消します。`backend recover <checkpoint>` は無関係な稼働中バックエンドへの先取り割り込みを拒否し、起動時選択（startup-selection）の公開が中断された場合に検証済みの後継を整合させることができます。公開バックエンド API が利用できない状態で中断された有効化を読み取り専用で検査するには、`--check`（`omnitron --json backend recover <checkpoint> --check`）を指定します。`--check` は制御権の付与、レシートの書き込み、バックエンドの起動を一切行いません。マネージド macOS ユーザーインストールで、復元された準備済みソースが準備完了証明書（ready certificate）を公開した後に `unconfirmed` 保留状態で終了した場合は、`omnitron --json backend recover --certified-source --check` を実行して証明済みレコードを検査し、`omnitron --json backend recover --certified-source --review <sha256>` を実行して、チェックポイント引数や他の復旧フラグを組み合わせることなく同一リリースでの継続を承認してください。検査によって誤って復旧が実行されないよう、`--review` を位置引数のチェックポイントと一緒に指定した場合は拒否されます。

`omnitron backend install <sealed-runtime>` は、検証済みのリリースを有効化せずに永続ストレージへコピーします。`omnitron backend installation --json` は、その起動時選択と未完了の有効化を報告します。`omnitron backend select <sha256>` は、バックエンドと実行オーナー（execution owner）が停止している間のみ、インストール済みリリースを選択します。稼働中のインストールでは `backend upgrade` を使用します。これは準備完了後に選択を確定し、ロールバック先を保持します。安定したランチャーは `$OMNITRON_HOME/runtime/bin/omnitron` です。

ランチャーは、復旧用の独立した管理ブートストラップを保持したまま、選択された CLI に追従します。以前のアップデートによってランチャーが古いリリースのまま残っている場合は、現在の CLI で `omnitron backend launcher --json` を実行してください。これにより、選択されたインストール済みランタイムが検証され、インストールロック下でランチャーがアトミックに更新されます。別のバックエンドの選択や、サービス・アプリケーションの再起動は行わず、未完了の有効化がある場合は拒否します。通常のヘルプやバージョン確認の呼び出しでは、バックエンドアーティファクトの完全なアドミッションを繰り返さずにプライベートな選択情報を読み取りますが、バックエンドの起動や遷移時には引き続き封印済み（sealed）ランタイム全体の検証を行います。

オーナーの再起動をスケジュールする前に、候補をインストールし、その CLI をインスタンスに対して実行してください。

```sh
omnitron --json backend select <installed-sha256> --check
```

結果は現在のリリース、提案されたリリース、およびマイグレーション範囲を示します。また、その JSON には、直接のコールド A→C 置き換えがサポートされている場合に `directPairRestartProtocol: 1` が報告され、オーナー切り替え前に新しい配信またはレシート確認が必要なユーザーサービス・コントローラー管理アプリケーション向けの `infrastructure.ownerActions`（`redeliver` / `inspect-receipt`）も報告されます。この確認はアプリケーションがオンラインのまま実行できます。選択処理では、バックエンドとオーナーが停止した後、インストールロック下で同じチェックが再度実行されます。クラスター協調が無効化された独立管理ワーカー（independently supervised worker）は、両リリースにおける完全な SQLite マイグレーションレジストリを比較します。コントローラー、登録済みワーカー、および証明済みの管理ロールを持たないインストールでは、両方のレジストリを比較します。ワーカーマイグレーションに変更がある場合は、別途データ移行が必要です。コールド選択チェックの成功は、稼働中オーナーとの互換性を保証するものではありません。その判断には `backend upgrade --check` を使用してください。

ウォームバックエンドのレビューには、コントローラーとガーディアンで `backendHandoffReviewProtocol: 1` が必要です。`backend upgrade <sealed-dist> --check --json` は、レビューされたコントローラー、構成ダイジェスト、および正確なバックアップ試行を報告します。適用時は、ジャーナルリビジョンを通じてそれらの所有された試行のみを取り消すことができます。候補は退避前に引き続き凍結チェックポイントを検証します。レビューによって復旧証明書が公開されるわけではありません。不明な結果や新しいバックアップ試行がある場合は遷移がブロックされます。スタンドアロンのアップグレードはそのコマンド内で新たなアドミッションを取得します。個別の `--check` は検査であり、永続的な承認ではありません。Fleet および local-sync のプランは、呼び出しをまたいでレビュー済み権限を保持します。

サポートされている独立サービスでは、`omnitron backend guardian prepare <sealed-runtime>` がプライベートな遷移プランを記録します。`omnitron backend guardian apply <plan>` は、実行オーナーとアプリケーションプロセスを維持したままそのプランを適用または再開します。既存のバックエンドリリースは、更新されたガーディアンの下で復元されます。

`omnitron backend schema prepare <sealed-runtime>` は、マスターデータベースを読み取り、明示的にレビューされた互換性のある追加変更のためのプランを保存します。`omnitron backend schema apply <plan>` は、共有マイグレーションロック下でそのプランを適用または再開します。ロールバック後、`prepare <sealed-runtime> --from-plan <applied-plan>` を実行すると、元のランタイムと正確なデータベース履歴を検証したうえで、すでに適用済みの同じ拡張を修正後の候補に紐付けます。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` では、2 つの封印済みリリース間でのアップグレードまたはロールバックに、その適用済みプランの正確な指定が必要です。レガシーブリッジ、定義変更、外部データベース、およびローカルノードのスキーマ遷移は拒否されます。

**Omnitron 0.4.13 以降:** `backend select <installed-sha256> --schema-plan <applied-plan>` は、すでに適用されたマスター拡張後のコールド選択を許可します。このコマンドは、プライベートに公開されたレシート、元の封印済みリリース、実際のデータベース、および完全なマイグレーション履歴を検証します。後続の候補は、プランのターゲットと完全に同一のマスターおよびノードのマイグレーションツリーを備えている必要があります。このコマンドはデータベースを検査するだけであり、マイグレーションを適用したり新しい拡張を承認したりはしません。実際の選択には、引き続きバックエンドとオーナーが停止している必要があります。`--check` は通常のインフラストラクチャレビューも実行するため、他の操作が未解決のまま残っている場合は拒否することがあります。

`backend upgrade --check` には候補側の CLI を使用してください。これにより、ドレインや委譲の前にオーナーが宣言したライフサイクル契約が検証されます。互換性のないオーナーの場合は、計画されたオーナー遷移が必要です。`backend status --json` は、バックエンドがそれらを報告している場合に `execution.ownerCapabilities` を含めます。

### 実行オーナーのクラッシュ後の復旧 {#recover-after-an-execution-owner-crash}

オーナーが正常終了しなかった場合、アプリケーションプロセスが生存したまま残ることがあります。新しいオーナーはそれらのネイティブプロセスハンドルを引き継ぐことができず、通常の起動では同一ブート内の異常終了レシートが拒否されます。生存しているアプリケーションを停止する前に、クラッシュの証跡を保持し、ノード固有のドレインとロールバックを準備してください。

launchd を使用する macOS または systemd システムサービスを使用する Linux では、`omnitron backend owner-reconcile prepare <worker-pids>` によってプライベートな復旧プランを封印します。非 Node プロセスを含め、クラッシュ前に記録されていたすべてのアプリケーション、ワーカー、および子孫 PID をカンマ区切りのリストとして指定してください。このプランには、プロセスのライフタイム、ホストのブート情報、構成済みサービス、コントローラージャーナル、および異常終了したオーナーレシートが紐付けられます。Linux では構成済みの cgroup も記録され、macOS では launchd ドメイン、ネイティブのブートセッション、観測された子孫プロセス、およびそれらの保持されたプロセスグループが記録されます。このコマンドはプライベートなプラン／封印レコードのみを書き込み、SQLite を開いたり、サービスを停止したり、アプリケーションにシグナルを送ったりはしません。変更されたプランや封印されていないレガシープランには、再度の準備が必要です。

別途承認されたドレインの後、`omnitron backend owner-reconcile acknowledge <absolute-plan>` を実行するには、古いオーナーのアイデンティティが終了していること、構成済みの両サービスが停止していること、観測された所有権グループが空であること、記録されたすべてのライフタイムが消滅していること、そして実行ソケットがカーネルから存在しなくなっていることが必要です。観測が不明または不完全な場合や、構成、ジャーナル、ブートセッション、またはプランが変更されている場合は復旧が拒否されます。確実に失効していると証明されたオーナーソケットのみを削除できます。元の異常終了レシートはアーカイブされ、正常終了を主張するように書き換えられることは決してありません。

macOS では、この証明は指定されたアイデンティティ、観測された子孫プロセス、および保持されたプロセスグループを対象とします。通常の launchd ユーザー環境には cgroup に相当する格納機構が存在しないため、そのコホートに一度も記録されずにすでにデタッチおよび再親化（reparent）されたプロセスを確実に発見することはできません。独立して記録された子孫プロセスも含めてドレインを監査し、プロセス名検索の結果が空であることを証跡として扱わないでください。ネイティブの `ps`、`launchctl`、`sysctl`、および `lsof` による観測はすべて成功する必要があります。

macOS のブートフェンスには、プロセスライフタイム検査と共有される `kern.bootsessionuuid` が使用されます。従来の `kern.boottime` テキストは同じカーネルが稼働し続けていてもずれる場合があるため、タイムスタンプの変化は再起動の証明にはなりません。ダーティなレガシーレシートは、そのテキストが異なっていても明示的な整合処理が必要です。新しいプランは、完全な元のレシートとそのハッシュを保持したまま、現在の UUID を紐付けます。ブート時刻テキストに基づく古いプランは再度準備する必要があります。真に正常なレガシーレシートは引き続き通常起動の対象となります。レガシーまたは不正な形式のログライターアイデンティティは、その PID が生存している間は未確認（unconfirmed）のままとなり、診断情報でその不確実性が説明され、ネイティブな終了が確認された後にのみ復旧が進行します。

互換性のある後継オーナーは、アプリケーションを起動する前にカーネルロック下で承認（acknowledgment）を一度だけ消費します。Linux は `flock` を、macOS はネイティブの `lockf` を使用します。ヘルパーが終了した後も Node がロックされたファイルディスクリプターを保持し、プロセス終了時にはロックファイルを削除したり失効した PID を信頼したりすることなくロックが解放されます。また、最終的な承認公開に失敗した場合のリプレイを永続的な消費レコード（durable consume record）が防止します。これらのプライベートレコードは偶発的な競合状態や中断された復旧から保護するためのものであり、同じファイルシステム UID を持つ別のプロセスに対する証明（attestation）ではありません。

起動に失敗した場合は、新しいプランと新しいネイティブ証跡が必要です。この復旧契約を持たない古いランタイムは、後継が真に正常なシャットダウンを完了した後にのみ復元できます。別のオーナーのクラッシュ後に、無条件で古いバイナリへロールバックできると約束しないでください。孤児プロセスの自動引き継ぎは実装されていません。

[要件、初回遷移、および復旧](./backend-handoff.md)を参照してください。

## ローカルランタイムの更新 {#local-runtime-updates}

`omnitron runtime` はネイティブアーティファクトの検証を担当します。`omnitron runtime update` は、ローカルの監視機能、Console、および記録されたスタックのレビュー済み移行を担当します。

| コマンド | 結果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 候補を実行せずに、シール済みファイル、リンク、実行ビット、およびホスト互換性を検証します |
| `omnitron runtime update prepare <runtime>` | 検証済みの候補をインストールし、現在のインストール、スタック選択、インフラストラクチャ、および復旧計画を記録します |
| `omnitron runtime update apply <digest>` | 該当する SHA-256 計画を再確認し、1回だけ適用します |
| `omnitron runtime update status [digest]` | 永続レシートをオフラインで読み取ります。ダイジェストを指定すると、インストール済みの候補も確認します。 |
| `omnitron runtime update reconcile <digest>` | 停止、起動、または操作の再実行を行わずに、完全に観測された稼働中の候補を受け入れます |
| `omnitron runtime update recover <digest>` | シャットダウン前に中断された受け入れを解除するか、プロセス移行後に以前のインストールを復元して検査します |
| `omnitron runtime update reserve <directory>` | ビルド前に、ローカルのクリーンアップロック下で一時ビルドワークスペースを登録します |
| `omnitron runtime update discard <directory>` | 不要になった登録済みの一時ビルドワークスペースを解放して削除します |

`OMNITRON_UPDATE_PROGRESS=1` を設定すると、`omnitron --json runtime update` の実行中に改行区切りの進捗イベントが標準エラー出力に出力されます。クリーンな Omnitron チェックアウト内で開発スコープに変更がない場合は、`pnpm exec xec update local-auto --status` で現在のレシートを検査でき、`pnpm exec xec update local-auto --commit <SHA> [--dry-run]` で `local-sync` を通じて次の適格なコミットをプレビューまたは適用できます。

ローカル更新中の進捗を確認するには、`omnitron runtime update status` を実行します。エージェントは、デーモンが停止している場合や候補が利用できない場合でも、`omnitron --json runtime update status --journal` を使用してレシートを読み取ることができます。`receipt.phaseEnteredAt` には、アップデータが各フェーズに最初に入った時刻が記録されます。検証済みの実行可能パスを取得するには、`omnitron --json runtime update status <digest>` をリクエストしてください。

更新を準備するには、クリーンな Omnitron チェックアウトから Xec を実行します。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

適用する前に、返されたスコープ、準備条件、および復旧制限を確認してください。`pnpm exec xec update local-sync --review <digest>` は移行を実行し、一覧にあるアプリケーションを再起動する場合があります。応答が中断された後は `pnpm exec xec update local-sync --status` を検査し、不確実な操作を繰り返さないでください。候補がすでにレビュー済みの状態で稼働している場合は、`pnpm exec xec update local-sync --review <digest> --reconcile` を使用します。復元には `pnpm exec xec update local-sync --review <digest> --rollback` を使用します。キャッシュディレクトリは現在のユーザー専用である必要があります。Xec は同じコミットとネイティブ Node プロデューサーに対して検証済みランタイムを再利用しますが、チェックアウトが変更された場合は新しい準備が必要です。開発チェックアウトでは、その正確なコミット、プラットフォーム、アーキテクチャ、および Node バージョンに対応する完了済みのローカルリリースビルドも検出します。バイト列は、再ビルド、アーカイブのコピー、または CI リクエストなしで使用前にローカルで検証されます。選択されたアーティファクトが無効な場合、別のビルドへ暗黙的にフォールバックするのではなく検証が失敗します。なお、準備段階ではランタイムは有効化されません。

**Omnitron 0.4.13 以降:** ホストの準備では、検証済みターゲットのプロセスローカルなファイルシステム証明が保持されます。再利用時には、同じ内容を再読み込みすることなく、すべてのエントリの識別子、パーミッション、所有権、および変更時刻が確認されます。ファイル、リンク、またはマニフェストが変更されるとこの証明は無効になり、古いバイト列を復元しても再び有効にはなりません。新しいプロセスや別のコピーは独立して検証されます。シリアライズされたパスと SHA-256 によって検証がスキップされることはありません。

パッケージングでは、最大4つの独立したパッケージをまとめてコピーします。インストールでは、最大16個の通常ファイルをまとめてフラッシュし、その配下の要素の後にディレクトリをフラッシュします。各フェーズは、失敗を返す前に受け入れられた I/O の完了を待機し、インストールは検証と永続化が成功した後にのみ公開されます。これらの方針により、バックアップ、ライブ状態、またはロールバックの受け入れ条件を変更することなく直列処理を削減します。

`1ffcb13c` を含む Omnitron リポジトリビルドでは、シール済みランタイムがインストールされるとすぐに `local-stage` がインストールレシートを返します。`local-sync` はレビュー用に準備された計画を返します。一時ビルドディレクトリは別プロセスによって回収されます。クリーンアップを検査する際は、同じ `OMNITRON_DEV_CACHE` を維持してください。

登録済みの各ワークスペース、最後の削除試行、およびエラーを確認するには `pnpm exec xec update local-cleanup --status` を実行します。また、`$OMNITRON_HOME/runtime/releases/` 配下の未参照のインストール済みランタイムを検査して廃止するには、`pnpm exec xec update local-cleanup --installed --status` または `--review <sha256>` を実行します（最新の5バージョン、最近アクセスされたツリー、およびアクティブ／ロールバック／Docker 参照は保護されます）。中断後に再開するには、`pnpm exec xec update local-cleanup` を実行します。クリーンなローカルコミットは `.runtime-build.lock` 下の検証済み固定 `node_modules` ツリーを再利用し、ビルド容量チェックは macOS ディスクイメージのバッキングボリュームを自動検出します（1〜8 GiB にクランプされた容量の 1/64 の下限は、`OMNITRON_DEV_CACHE_RESERVE_MIB` で引き上げることができます）。補助的な Xec 更新サブコマンドには、`xec update revalidate`、`xec update reattest`、`xec update deploy`、および `xec update host-auto` もあります。ワーカーは削除前にディレクトリの識別子とビルドロックを確認します。インストール済みのランタイムと更新レシートは、クリーンアップ中も引き続き利用可能です。

準備処理は、実行中の作業に対して読み取り専用です。その計画には、更新の適用によってキャンセルされる可能性のある、ローカルで所有されている正確なバックアップ試行が明記されます。復元、不明な結果、およびローカル所有権が確認されていない操作は引き続き受け入れをブロックし、キャンセル成功として扱われることはありません。

準備されたアプリケーションの健全性（ヘルス）は、最終検証まで受け入れの最低基準として維持されます。`apply` 時、より悪化した健全性は受け入れやプロセス変更の前に拒否され、レビュー済みの計画がより低いベースラインに置き換えられることはありません。健全性の改善のみであればダイジェストは維持されます。アプリケーション世代、設定、ロール、インフラストラクチャなどのその他の変更には、引き続き既存のチェックが必要です。コールドスタートのインフラストラクチャプレビューでは、保持されているプロジェクトチェックアウトのゲートウェイ世代が検証され、拒否理由には型付きの `issue` コード（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、`peer-unverified`、`peer-unhealthy`）が付与されるため、異常または未検証のピアサービスはゲートウェイ自体とは区別して報告されます。これによってワーカーのローテーションが以前の計画と互換性を持つようになるわけではありません。詳しくは、[実装と有効化の境界](./backend-handoff.md#choose-the-update-mechanism)を参照してください。

プライベートの再起動スナップショットは、完全な整合性ダイジェストを保持します。再起動インテントの比較ではプロジェクトの `loadedAt` タイムスタンプのみが除外されるため、同一の定義を再読み込みしても計画は無効になりません。設定、起動順序、環境、リリース選択、およびオーナー／インベントリ識別子は引き続き拘束されます。

最終受け入れでは、ロール、アプリケーション、健全性、ソース監視、保持された起動定義、Console、およびネイティブコンテナを、単一の15分間の期限内で観測します。明示的に保留中の起動または準備完了の観測は、この時間枠内で収束できます。インテントの変更や外部所有権が検出された場合は即座に拒否されます。読み取りの失敗や観測の期限切れが発生すると、正常な可能性のある候補を自動的に廃止することなく `recovery-required` が記録されます。レシートを検査して完全な稼働状態を調停（reconcile）するか、復旧（recovery）をリクエストしてください。どちらの操作も、不確実な起動を繰り返すことはありません。

`af43c7e3` を含むビルドの CLI は、期限切れとなった時間枠を `details.timeoutMs` に報告します。サブシステムが保留中の観測を提供した場合、`details.lastObservation` はそのステージ、理由、および報告された PID を特定します。オフラインで更新を検査すると、同じ理由が `receipt.error` に表示されます。`console` 観測は保留中の Console 公開を特定でき、`applications` 観測は新しいプロセス世代を待機しているアプリケーションを特定できます。

レビュー済みのダイジェストを適用すると、まず `draining` が記録されます。`d52ccdde` を含むビルドでは、`consolePublication` を持つ計画は、現在の Console とアプリケーションが稼働している間に新しい nginx コンテナを割り当てます。そのネイティブ ID、ポート、設定、およびマウントされたビルドは計画と一致している必要があります。レシートには、割り当ての開始時刻と完了時刻が `consoleAllocation.target` に記録されます。古い Console がアドレスを解放すると、コントローラーは同じコンテナを起動し、HTTP 経由でビルドスタンプを読み取ります。Docker からの応答が失われた場合は、記録された ID と照合して調停されます。

`d52ccdde` を実行している macOS インスタンスでは、元の nginx コンテナが依然として Console 名とポートを所有している状態で、launchd がサービスの停止を完了する場合があります。その場合、更新は `The canonical Console belongs to another allocation` を報告し、アプリケーションの起動を保留します。このビルドでは、同じエラーによって復旧もブロックされる可能性があります。オペレーター支援による復旧をスケジュールする前に、`plan.consolePublication.containerId` 内の元の ID、割り当てレシート、および HTTP 経由で提供されているビルドを検査してください。稼働中の識別子が確立されるまで、既存のコンテナとその設定を保持してください。

`d1068168` を含むビルドのコーディネーターは、監視付きシャットダウンの後にどのコンテナが公開名を保持しているかを検証します。選択されたコントローラーを起動する前に、レビュー済みの先行コンテナを完全な Docker ID によって解放します。Docker が応答を失った場合、復旧処理は同じ廃止レシートを使用してその ID を観測します。公開名に別のコンテナが存在する場合は操作がブロックされます。準備完了済みの割り当てを再確認しても、最初に準備完了となった時刻は保持されます。

受け入れ時に、コントローラーは新しいバックアップを一時停止し、計画に記載されている未完了の試行をキャンセルできます。すでに完了した試行は、再実行されることなく観測されます。その後、コントローラーはプロセスを停止する前に、新しい復旧証明書と変更されていない再起動インテントを要求します。新しいバックアップ試行やアクティブなリビジョンの変更があった場合は、新しいレビューが必要です。稼働中のコントローラーは、この受け入れコントラクトのために `runtimeRestartAdmissionProtocol: 1` をアドバタイズします。

この一時停止はバックエンドの置き換え後も維持されます。新しいコントローラーは、スケジュールを復元してバックアップ効果を受け入れる前に、同じネイティブ更新レシートを読み取ります。保存されたスケジュールは、CLI の応答が失われた場合でも、`accepted`、`rolled-back`、または `aborted` が永続化された後に再開されます。保持されている間、単一のスコープ付きオブザーバーが1秒後にレシートを再確認します。不明なバックアップクレームをクリアしたり、オペレーターのスケジュールを書き換えたりすることは決してありません。`omnitron backup schedules` は一時停止を報告し、その JSON の `admission` フィールドには更新ダイジェスト／フェーズ、または証拠が欠落しているか無効な場合は `unconfirmed` の理由が含まれます。

シャットダウン前に受け入れが失敗した場合、更新は自身の一時停止を解除して `aborted` を記録し、アプリケーションはロールバック再起動なしで続行します。解除の確認応答が失われると、レシートには `draining` が残ります。そのフェーズを復旧すると、アプリケーションを停止したり復元したりすることなく、同じ計画の受け入れのみが解除されます。`omnitron backend status` は、引き続きすべてのアクティビティおよび復旧ブロッカーを報告します。

すべてのスタックに正確な保存済みインフラストラクチャ保持レビューがすでにある場合を除き、ロールバックバックエンドもレビュー済みスタック起動をサポートしている必要があります。新しい候補をインストールしても、以前のランタイムにこの機能は追加されません。古いインストールの場合は、まず `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` を使用してバックエンドのみの移行を確認してください。その移行がレビューされ有効化された後、再度 `local-sync` を準備します。バックエンドのみのステップではオーナーとアプリケーションが保持され、後続のローカル計画でそれらの再起動がカバーされ、オーナーのロールバック用にアップグレードされたバックエンドが保持されます。スコープと復旧コントラクトについては、[バックエンドハンドオフ](./backend-handoff.md)を参照してください。

プログラムによる検証機能は、`@omnitron-dev/omnitron/runtime-artifact` から `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest`、または `runtimeDigestRecord` をインポートします。`inspectRuntimeArtifact` は、検証済みのファイルシステムスナップショット（`RuntimeArtifact`）に対する `assertUnchanged()` チェックを返します。スナップショットが変更されると証明は無効になり、実行や有効化のための永続的な認可とはなりません。

## デプロイメントの追跡 {#trace-a-deployment}

**Projects → Deployments** を開き、対象のスタックを選択します。追跡している操作とリリース ID および受信者を照合します。転送の完了は配信のみを確認するものです。ウィンドウを閉じる前に、各世代の起動とヘルスを確認してください。

| ステージ | コマンドと証跡 |
| --- | --- |
| ビルド | `omnitron release plan-build <project> <stack>` は、選択した発行者とピン留めされたプロジェクトおよびフレームワークのコミットに対する Pipeline 定義を書き込みます。保存前に出力ファイルを確認してください。 |
| 検査 | `omnitron pipeline show <id>` は、環境変数の値を含む保存済み定義を読み取ります。出力は非公開に保ってください。実行状況の確認には `omnitron pipeline status <runId>` を使用します。 |
| リカバリコピーの検証 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` は、登録済みノード上の停止した PostgreSQL および MinIO コピーを検証します。 |
| マイグレーションのリハーサル | `omnitron stack prepare-rehearsal <project> <stack> <release>` は物理検証実行を使用します。その後、`omnitron stack rehearse-migrations <project> <stack> <release>` がそのプライベートコピー上でレビュー済みのアプリレジストリを実行します。 |
| 書き込み後の戻しテスト | `omnitron stack plan-recovery <project> <stack> <release>` は、戻りリリース、プローブコミット、および QA ノードにバインドされた定義を生成します。その QA ステップでは、ピン留めされた検証器と入力を使用して `omnitron pipeline qualify-recovery` を実行します。 |
| 受け入れ確認 | `omnitron stack check-release <project> <stack> <release>` は、ターゲットがこのリリースを受け入れるかどうかを報告します。何かを停止する前にブロッカーを確認してください。 |

### 失われた応答の復旧 {#recover-a-lost-reply}

まず `omnitron pipeline reconcile <runId>` で元の実行を検査します。リコンシリエーションはレシートを読み取ります。応答の欠落だけでは、受信者がすでに処理を実行したかどうかを判断できません。

- 選択したリリースについて、`omnitron stack confirm-start <project> <stack>` で**実行中の世代を確認**します。元の `--release`、`--manifest` ダイジェスト、および `--node-id` を指定してください。これにより、別のコピーを起動することなく実行中のアプリケーションが確認されます。
- 完全停止について、`omnitron stack confirm-stop <project> <stack>` で**元の操作を確認**します。`--operation`、`--source-node`、および `--source-host` をレビュー済みの停止に一致させてください。
- 中断されたローカルアップデートについて、`omnitron runtime update resume-apps <digest> <project> <stack>` は前提条件の失敗後にスキップされたアプリケーションをプレビューします。`--review` を指定する前に、提案されたリストを検証してください。

### 中断されたインストールの検査 {#inspect-an-interrupted-installation}

中断されたパッシブステージについては、適格なインスペクターを使用して `omnitron fleet rollout inspect-stage-fence <node>` を使用します。対応する Linux 管理者コマンドは `omnitron service inspect-stage-fence` です。`omnitron fleet rollout recover-stage-fence` またはローカルの対応コマンド `omnitron service recover-stage-fence` を使用する前に、観測結果を保持し、ホストおよび再起動の証跡を検証してください。

`omnitron service recover-installation` は停止したインストーラーとそのリースをレビューします。登録済みインスタンス上でレビュー済みのリースのみをリタイアさせてください。内部の `omnitron fleet retain-bundles` ステップはマネージドワークフローに属します。そのレシートは実行とともに保管してください。

## デーモンライフサイクル {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

バックグラウンドでデーモンを起動します。現在の作業ディレクトリまたは任意の親ディレクトリにある `omnitron.config.ts` を自動検出します。

| オプション | 効果 |
| --- | --- |
| `-c, --config <path>` | `omnitron.config.ts` への明示的なパス |
| `-p, --project <name>` | 初期プロジェクト名（デフォルト: CWD から自動検出） |
| `-f, --foreground` | ターミナルまたはスーパーバイザーに接続した状態でデーモンを実行 |
| `--no-infra` | Docker インフラストラクチャのプロビジョニングをスキップ |
| `--no-watch` | デーモン全体でファイル監視を無効化 |
| `--master` | 初回実行時: クラスター内のマスターとして構成 |
| `--slave [host:port]` | 初回実行時: スレーブとして構成（オプションでマスターアドレスを指定） |
| `--webapp` / `--no-webapp` | コンソール UI の自動起動を切り替え |

フォアグラウンド起動は CLI の終了ハンドラーではなくデーモンライフサイクルに制御を返します。プロセスは初期化後も RPC の提供を継続し、シャットダウンは Titan が処理します。デーモンがすでに実行中の場合、別の `up --foreground` はその状態を報告し、2 つ目のコントローラーを起動せずに終了します。

### `omnitron down` {#omnitron-down}

デーモンを停止します — このスタンドアロンインストールが所有するすべての管理対象プロジェクト、スタック、およびインフラストラクチャコンテナーをグレースフルに停止します。グローバルの `--json` をサポートしており、シャットダウンに失敗した場合やデーモンに到達できない場合は 0 以外の終了コードを返します。

### `omnitron release preflight` {#omnitron-release-preflight}

ビルドツールの利用可否、構成されたビルダー容量、アクティブおよびキュー内のジョブ、および共有ストアパブリケーションのサポートを検査します。CI やパイプラインゲート向けに `--json` をサポートしています。

### `omnitron release builds [project]` {#omnitron-release-builds}

コントローラーのビルドジョブを一覧表示します。オプションで 1 つの登録済み `[project]` に限定できます。エージェントや CI クライアント向けに `--json` をサポートしています。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

ゲート、進捗状況、最後のエラーを含む単一のビルドジョブを ID で読み取ります。ジョブが確定するまでフェーズ遷移を監視するには `--follow` を渡します。`--json` をサポートしています。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

他のプロジェクトが保持しているスロットを妨げることなく、キュー内または実行中のビルドジョブ 1 件を ID でキャンセルします。`--json` をサポートしています。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Console のデプロイメントダイアログと同じ読み取り専用メソッドを使用して、ローカルまたはリモートスタックのデプロイメント受け入れ判定を読み取ります。`--json` をサポートしており、拒否時は 0 以外の終了コードを返します。

| オプション | 効果 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: 同じオーナーおよび保持されたコンテナー上でのアプリケーション再起動をレビューします |
| `--add-application <name>` | `--infrastructure preserve` とともに使用し、`stoppedStackReconciliation` をサポートする受信者上で 1 つの独立したアプリケーション（起動依存関係やマイグレーションなし）の追加をレビューします |
| `--return-expansion <digest>` | `--infrastructure preserve` および `--deployment-review` とともに使用し、単一アプリケーション拡張からの戻しをレビューします |
| `--prepared <digest>` | 準備済みの正確な置換ソースを再確認します |
| `--recovery-release <id>` | マイグレーション済みスキーマでの書き込みに適格な戻りリリースをレビューします |
| `--recovery-run <uuid>` | リカバリリリースのネイティブ適格性検証実行 ID |
| `--recovery-probe <commit>` | 適格なアプリケーションリカバリプローブの完全な Git コミット |
| `--first-write` | 追加的マイグレーションに対する監視対象アプリケーションと初回書き込み受け入れを検査します |
| `--verify-run <uuid>` | 初回書き込み検査中にネイティブのクローズ済み物理コピーを再読み取りします |

### `omnitron ping` {#omnitron-ping}

デーモンがソケット上で応答するかどうかをプローブします。終了コード `0` は到達可能であることを意味し、0 以外はデーモンが停止しているか到達不能であることを意味します。`--json` をサポートしています。

### `omnitron kill` {#omnitron-kill}

`omnitron down` が応答しない場合に、ローカルのデーモンプロセスを強制終了します。グレースフルなアプリケーションのドレインは実行されません。実行後に実行中プロセスとオーナーのレシートを検査してください。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

プラットフォームのプロセスをオペレーティングシステムに登録します。レジデントモードでは、独立したガーディアンがバックエンドを監視する間、オーナーがアプリケーションを実行し続けます。カップルドモードでは、デーモンがアプリケーションプロセスも所有するため、デーモンの障害によってアプリケーションが中断される可能性があります。OS による監視とアプリケーション監視は異なる責務を持ちます。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron service install` | OS による監視を登録します。レジデントモードではバックエンドとオーナーが停止している必要があります |
| `omnitron service install --prepare` | プロセスを停止せずに、独立したオーナー/バックエンドサービス定義を準備します |
| `omnitron service install --prepare --owner-runtime <sha256>` | 選択したガーディアン/バックエンドとは別に、インストール済みのオーナーバージョンを準備します |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 専用の Linux サービスアカウントが、確認済みの監視レコードを公開し、前のレコードを保持します。 |
| `omnitron service system-pair <action>` | ホスト管理者が専用の systemd ペアをレビュー、インストール、または起動します。インストールと起動には正確なレビューが必要です。 |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | 専用の Linux サービス ID の下で、保持されている両方のランタイムプレビューを読み取ります。 |
| `omnitron service system-transition <operation>` | レビュー済みの systemd ペア遷移（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`）を監視します。互換性のない拒否された直接オペレーターを置き換える場合、`--recovery-review` は先行する `prepared.json` の SHA-256 も受け入れます。 |
| `omnitron service uninstall` | 監視対象のデーモンを停止し、サービスを削除します |
| `omnitron service status` | OS が監視しているかどうか、および OS が報告する状態を確認します |

準備処理では、デフォルトで両方のロールに選択済みのシール済みランタイムが使用されます。`--owner-runtime` は、すでにインストールおよび検証済みの別のオーナーを完全な SHA-256 で選択します。そのネイティブ実行可能ファイルと宣言された機能は、選択されたバックエンドの要件を満たしている必要があります。レビュー済みのシャットダウン後、同じオーナーハッシュ、選択されたバックエンドハッシュ、およびサービススコープを指定してインストールしてください。異なるインストール済みロールをレビューするには、停止中に `service install --prepare` を再度実行します。保存されたプランは、引き続き同じインスタンス、実行ディレクトリ、スコープ、およびネイティブサービスに属している必要があります。検証済みのプライベート環境は（現在のシェルに存在しないシークレットを含め）そのまま保持されます。無効な保存済みレコードは準備を拒否します。インストールはランタイム操作ロックの下で厳格なロールの一致を維持し、停止されたプロセスと休止状態のネイティブサービスを要求します。PID の欠如だけでは不十分です。サービスの停止、フォールバックの選択、または古いオーナーの機能の自動アップグレードは行いません。バックエンドのみのアップデートでは `backend upgrade` を使用し、現在のオーナーを保持します。

| プラットフォーム | スコープ（`--scope user\|system`） | 書き込まれる内容 |
| -------- | ------------------------------ | --------------- |
| macOS | `user`（マスターのデフォルト） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（レジデントモードでは + `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（レジデントモードでは + `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（レジデントモードでは + `omnitron-owner.service`） |
| Linux | `system`（スレーブのデフォルト） | `/etc/systemd/system/omnitron-daemon.service`（レジデントモードでは + `omnitron-owner.service`） |

**再起動はクラッシュ時のみ行われる**ため、`up` と `down` の意味は変わりません。グレースフルな `omnitron down` は終了コード 0 で終了し、停止したままになります。クラッシュまたは `SIGKILL` の場合は異常終了となり、再起動されます（launchd では `KeepAlive={SuccessfulExit:false}`、systemd では `Restart=on-failure`）。サービスをインストールしても `down` の機能は失われません。

カップルドモードでは、スーパーバイザーは `omnitron up` がフォークするのと同じ `daemon-entry.js` を実行します — 2 つのランチャーで 1 つのデーモンコードパスを共有しており、そのエントリーポイントが単一インスタンスの PID ガードを保持しているため、両方が同時にバインドされることはありません。

## 開発 SDK {#development-sdk}

Omnitron 0.4.9 以降では、ソースアプリケーションを起動または再起動すると、起動前に既存の esbuild コンテキストがリフレッシュされます。アプリケーションのソースファイルが変更されていなくても、修復されたパッケージのインストールは再度解決されます。CLI および RPC は、オンラインであることが確認されたアプリケーションに対してのみ成功を報告します。再試行する前に、失敗した起動または進行中の起動を確認してください。

| コマンド | 結果 |
| --- | --- |
| `omnitron sdk init` | コンシューマーワークスペースの pnpm フックおよび配布用ロックファイルを準備します |
| `omnitron sdk dev [checkout]` | ローカル SDK を選択して監視します。`--stack <name>` は監視対象のローカルアプリケーションのリフレッシュを有効にします。`--reuse-only <digest>` は再ビルドせずに検証済みビルドを再利用します |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK をビルドし、レビュー済みのインフラストラクチャ上で停止中のローカル作業ツリーを起動して監視を継続します。単発実行の場合は `--no-watch` を追加してください。 |
| `omnitron sdk status [--stack <name>] [--explain]` | インポートを検証し、アクティブなソースを表示します。スタック指定時は、その SDK 出力および現在のオーナー世代を記録されたリフレッシュレシートと比較します。`--explain` は、オーナーに問い合わせることなく（`admission: "not-checked"`）、ローカルレジストリのメタデータ、チェックアウトのリビジョン／ツリー、ロックファイル／入力、解決された SDK バージョン、および `previous.identity`（`device-changed-without-uuid`。新しい macOS レシートは APFS ボリューム UUID + inode をバインドします）のオフライン診断を実行します。グローバルの `--json` に対応しています。 |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | 他のスタックに触れることなく、変更されていない承認済みレジストリ SDK 上で、1 つの新しい `preserve` 起動（または宣言された `staticCheckoutFiles` に限定された変更）を確認します。 |
| `omnitron sdk prepare [checkout] --check` | 次の開発選択でリカバリスナップショットが必要かどうかを確認します。コンシューマーのサービス提供中に保持するには `--check` を省略してください。 |
| `omnitron sdk reconcile --stack <name> --check` | 記録された SDK 起動をオーナーと照合して検査します。承認された起動を確定するには `--check` を省略してください。 |
| `omnitron sdk adopt --stack <name> --check` | コンシューマーを停止した状態で現在のファイルをレビューします。`--review <digest>` はレビュー済みの状態を受け入れ、以前の不確実な試行を履歴に残します。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 明示的なロールバックアーティファクトを使用して、レビュー済みの凍結レジストリ SDK 移行を復元または準備します（別の pnpm をピン留めしているピアのローカルプロジェクトを検査する場合は、`OMNITRON_SDK_INSPECTION_PNPM` に pnpm バイナリの絶対パスを設定してください） |
| `omnitron sdk vendored` | コミットされた SDK アーカイブを復元し、ロックファイルの整合性、インストールされたファイル、および推移的パッケージを検証します |
| `omnitron sdk recover [--stack <name>]` | 再ビルドやインストールを行わずに、保持されている SDK バイトデータと依存関係バインディングを復元します |

各コマンドは `--project-dir <path>` を受け付けます。開発者による選択はマシンローカルです。ウォッチャーは `sdk dev` のフォアグラウンドで実行され、選択を保存してもバックグラウンドウォッチャーは作成されません。そのコマンドを実行したままにするか、終了後に再開してください。

`recover` には、ファイルの所有権が検証された保持済みの移行と、停止中のソースアプリケーションが必要です。`--stack` を指定すると、指定されたローカルスタックもチェックされます。中断されたビルドまたはインストールの前に所有権が記録されていなかった出力や、無関係な編集内容の上書きは拒否されます。リカバリはバイトデータとバインディングを復元するだけであり、アプリケーションを再起動したり、その準備完了を保証したりするものではありません。作業を再開する前に、`sdk status` とレビュー済みのスタック状態を確認してください。

Omnitron 0.4.9 以降では、`sdk status` は現在の Turbo ビルド入力、ネイティブ Node プロデューサー、および出力ダイジェストも検証します。これらが保存されたビルドチェックポイントと一致する場合にのみ、最新のビルドとして報告されます。ソースや依存関係の変更、不完全なビルド、または古いチェックポイントがある場合は、`sdk dev` による再ビルドが必要です。検査によってアプリケーションのインストール、ビルド、または再起動が行われることはありません。

確認済みのレジストリ SDK インストールを実行しているスタックの場合、`sdk status --stack` は、承認された一連の `local-sync` ランタイム更新によって生成された新しいアプリケーション世代も検証します（リンクされた `registeredPath` がその物理 `root` に解決され、サービス中の世代、オーナー ID、保持された停止 ID、およびインベントリが prepare、admit、restore、accept の各段階で一致する場合に、`runtime update prepare` によって添付された読み取り専用の `registrySdk` ベースラインを使用します）。`registrySdk` は `sdk status --stack` 専用のベースライン証跡であり、インストールレシートを変更したり、SDK の選択、リカバリ、リコンシリエーション、またはマイグレーションを認可したりすることはありません。また、中止されたプラン、ロールバック、通常の停止／起動、`preservationRenewal`、または変更されたチェックアウトによって発行されることもありません。SDK の保持処理中、進捗行には完了した通常ファイル数、シンボリックリンク数、および論理 MiB が最大で 2 秒に 1 回（および `verify` 時に 1 回）報告されます。

SDK の監視には、ファイルシステムの監視に Xec Loader を使用します。Omnitron 0.4.9 以降では、監視対象のディレクトリと共有ファイルは Turbo タスクグラフに従い、変更にビルドが必要かどうかは Turbo の入力によって決定されます。ジェネレーターや共有設定を含め、ビルド入力を Turbo で宣言してください。サポートされていない監視ルートや境界のない監視ルートは、明示的なエラーを発生させます。アトミックセーブは検出され、変更は統合（コアレス）され、ビルド中に行われた編集は後から処理されます。生成された出力やインストールされた依存関係が再ビルドループを引き起こすことはありません。キャンセルするとウォッチャーが閉じられ、アクティブなビルドが完了するまで待機します。
詳細は [ローカル SDK 開発とレジストリデプロイ](./releases.md#local-sdk-development-and-registry-deployments) を参照してください。

## プロジェクト管理 {#project-management}

*プロジェクト* とは、多数の名前付きスタックを持つ 1 つのリポジトリです。リポジトリを一度登録すると、サブディレクトリの設定がそのオーナーにスタックを提供します。構成および安全な統合については、[プロジェクトとスタック](./projects.md) を参照してください。

| コマンド | 効果 |
| ------- | ---- |
| `omnitron project add <name> <path>` | リポジトリを一度だけ登録します |
| `omnitron project configuration list <project>` | 所有されている設定ソースを一覧表示します |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | すべてのソーススタックをインポートします。オプションの `--registration` で古い名前空間を保持できます |
| `omnitron project configuration detach <project> <name>` | アプリケーションを再起動せずに、インポートされたソースをスタンドアロン登録として復元します |
| `omnitron project topology`（プロジェクト指定は任意、`--stack <name>`） | 設定された依存関係とカバレッジの警告を表示します。グローバルの `--json` に対応しています |
| `omnitron project list`（エイリアス `proj list`） | 登録されたプロジェクトを一覧表示します |
| `omnitron project remove <name>` | 登録を解除します（ファイルは削除されません） |
| `omnitron project scan` | アプリのブートストラップをスキャンし、インフラストラクチャ要件を報告します |

エイリアス: `omnitron proj` は `omnitron project` と同じように動作します。

## スタック管理 {#stack-management}

*スタック*（stack）とは、プロジェクト内の名前付き環境（一般的な値：`dev`、`staging`、`prod`）です。スタックは、デプロイメントおよびインフラストラクチャの適用範囲をプロジェクト内の一部アプリに限定します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（エイリアス `stacks list`） | すべてのプロジェクトにわたる全スタックを一覧表示します（`-p, --project` で絞り込み可能） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 新しいスタックを作成します（`-t, --type local\|remote\|cluster`、デフォルトは `local`；`-a, --apps` はカンマ区切りのアプリ名または `all`、デフォルトは `all`） |
| `omnitron stack delete <project> <stack>` | スタックを削除します |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | スタック内のアプリごとのステータスを表示します（オプションでリモートデプロイメントの確認待機も指定可能） |
| `omnitron stack progress <project> [stack]` | スタック、ノード、およびアプリごとの最新のリモート転送観測結果（操作 ID および任意のリリース ID を含む）を表示します |
| `omnitron stack diagnose <project> <stack>` | 起動前の読み取り専用の前提条件チェックと計画された変更を表示します |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | [保持されたコンテナの観測結果](#revalidate-local)を管理者がプレビューまたは確認します（`--checkout-restart` は、チェックアウトゲートウェイの再起動復旧機能が導入される前の従来のローカルバックエンドとの橋渡しを行います）。アプリケーションの停止状態または実行状態はそのまま維持されます。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | コンテナが保持されている実行中のローカルワーキングツリースタック上で、[ローカルゲートウェイ Lua のリロード](#reload-local-gateway)を管理者がプレビューまたは確認します（`--revalidate` は Docker 再起動後のチェックを行います）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [アプリケーションを起動せずにコールドスタート後のローカルゲートウェイ変更をレビューします。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 設定されたストアから不足しているリリースを取得し、ターゲットのアドミッションを確認して、ローカルまたはリモートスタックにアーカイブをステージングします |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | スタックを起動します。明示的に指定されたリリースは永続的なローカル選択となり、以降の起動でも再利用されます。`--infrastructure preserve` を指定した場合、`--add-application` / `--return-expansion` によって単一アプリケーションの拡張を適用または取り消します。 |
| `omnitron stack start <project> <stack> --working-tree` | 停止中のローカルスタックを登録済みソースから起動し、リリース選択をクリアします。リリース専用スタックではこのオプションは拒否されます。 |
| `omnitron stack resume <project> <stack>` | 確認済みクラスター停止に含まれるノード上で保持されているリリースを再開します。部分的または未確認の結果の場合はゼロ以外の終了コードを返します。`--json` 出力で各ノードを確認してください。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | `--dry-run` ですべてのターゲットを検査します。デフォルトではボリュームを保持したままアプリケーションとコンテナを停止します。コンテナと所有権を保持したままアプリケーションのみを停止するには `--keep-infrastructure` を追加してください。実行時には同じモードとダイジェストを使用してください。 |
| `omnitron stack runtime <project> <stack>` | ランタイム詳細（コンテナ、ポート）を表示します |

アプリケーションのみのメンテナンス停止では、アプリケーションの自動再開も無効化され、選択されたリリースが保持されます。バックエンドやオーナーが再起動しても自動的には再起動しないため、明示的に `stack start` を使用してください。どちらの停止モードも、同じ権限、レビュー、実行フェンス、およびノードごとのレシートを共有します。保持を確認できないレガシーなリモートノードは、破壊的なフォールバックを受け取る代わりに準備フェーズでブロックされます。詳細は[確認済みスタック停止](./projects.md#confirmed-stack-stops)を参照してください。

### ローカル Docker 再起動後の対応 {#revalidate-local}

同じコンテナが再び正常（healthy）になったものの、観測された世代が変化した場合、管理者は実行中のバックエンド上でそのエビデンスをレビューできます。これには、自身のインフラストラクチャを所有する登録済みローカルスタック、保持された割り当て、および既存の preserve 起動承認が必要です。

```bash
omnitron --json stack revalidate sample dev
```

プレビュー内のプロジェクト、スタック、コンテナ ID、および変更点を比較してください。確認するかどうかを判断する前に、`data.launch` を確認してください。

| 変更内容 | `data.launch` | 確認時の効果 |
| --- | --- | --- |
| 承認が引き続き一致している | `unchanged` | 保存されている起動承認が最新のまま維持されます。 |
| ネイティブ観測結果のみが異なる | `renew` | Omnitron はその観測結果を使用して承認を更新します。 |
| 新しいエビデンスから前回の起動を再現できない | `separate-review-required` | 監視システムは新しい観測結果を受け取ります。保存されている起動承認は変更されません。 |

起動に個別のレビューが必要な場合は、`omnitron stack start sample dev --infrastructure preserve --dry-run` で検査してください。

確認するには、正確な `data.digest` を `omnitron stack revalidate sample dev --review <digest>` に渡します。これによりコンテナが再度検査されます。コンテナが置き換えられている場合や、オーナー、設定、Ingress バインディングが変更されている場合、確認はブロックされます。いずれの手順でも、アプリケーションの起動、コンテナのプロビジョニング、リリースの選択、またはマイグレーションの実行は行われません。

### ローカルゲートウェイ Lua モジュールのリロード {#reload-local-gateway}

ゲートウェイコンテナが保持されている、独立して所有された実行中のローカルワーキングツリースタックにおいて、管理者はアプリケーションを停止したりコンテナを置き換えたりすることなく、異なる 2 つの 40 文字の Git コミット間で変更された単一の既存 `lua/*.lua` ファイル（モード `0644`）をレビューしてリロードできます。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

プレビューでは、ローカルの Git オブジェクトから両方のコミットを読み取り、HEAD、Git インデックス、およびライブマウントされたファイルが `--to` と一致することを検証し、4 つの読み取り専用ゲートウェイマウント（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`）をバリデーションした上で、`operation: "reload"`（または以前に確認済みのリロードがモニターによる照合のみを待機している場合は `"adopt"`）と 64 文字の SHA-256 `digest` を返します。`--review <digest>` で確認します：

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

リロードでは OpenResty の設定をテストし、`~/.omnitron/gateway-reloads/<container-id>/checkout.json` にプライベートなインテントレシートを記録し、`HUP` シグナルを 1 回送信して、同じマスタープロセス配下でワーカーが置き換わるのを待機し、`launch` が `renew` の場合にのみ保存されている起動承認を更新します。確認中に RPC の確認応答が失われた場合、CLI は `outcome: "unknown"` とともにゼロ以外の終了コードで終了し、自動リトライは行いません。次の操作を行う前に、スタックを検査して再度プレビューを実行してください。

無効化されたローカルスタックの場合は、現在完了している `--keep-infrastructure` 停止の UUID を `--retained-stop <uuid>` に指定してください（アクティブなインフラストラクチャモニターが動作していないコールドゲートウェイ停止では、`stack stop --keep-infrastructure --dry-run` で `coldGateway: true` が設定され、独立したインベントリ確認に加えて明示的な `--review <digest>` が必要となり、`retainedGatewaySha256` が記録されます）。`--revalidate` と `--retained-stop` は排他的であり、`--retained-stop` は小文字の v4 UUID である必要があります。保持されているすべてのコンテナ ID、起動時刻、および Lua ハッシュを確認してください。`--review <digest>` を追加する際は、同じコミットと停止 UUID を維持してください。プレビューおよび確認では `savedStart: null` および `launch: "separate-review-required"` が報告されます。アプリケーションは停止したままとなります。ゲートウェイレシートは、SDK、バックアップ、またはデータベースマイグレーションを認可するものではありません。

### 保持されたインフラストラクチャでの再起動 {#restart-with-preserved-infrastructure}

保持されたリリースについては、実行前に保持起動（preservation start）を検査してください：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

レビュー済みの停止を行った後、その正確な起動に対して返されたダイジェストを使用します：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保持起動では、リリースのアドミッションおよびネイティブインフラストラクチャのエビデンスが再チェックされます。プロビジョニング、セットアップ、マイグレーション、静的ファイルのアップロード、および環境プロビジョニングはスキップされ、不一致がある場合は起動が拒否されます。ランタイムやインストール済みパスが変更されると以前のダイジェストが無効になり、新たなレビューが必要になる場合があります。

`stack stop --keep-infrastructure` は保持ポリシーを永続的に選択します。通常の起動や自動起動によって、これが暗黙的に照合（reconciliation）へ置き換わることはありません。明示的な `--infrastructure reconcile` は、個別にレビューされるプロビジョニング、セットアップ、およびマイグレーション操作です。責任境界については[インフラストラクチャの所有権](./infrastructure.md#infrastructure-ownership)を参照してください。

初回起動前、または環境を変更した後：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

同じレポートは Console の **Stacks → Diagnose** にも表示されます。JSON には `checkedAt`、`durationMs`、`status`、構造化された `checks`、および明示的な `deferred` カバレッジが含まれます。終了コード `0` は前提条件チェックに合格したこと（計画された作成やダウンロードがある場合も含む）、`1` はブロッカーが見つかったこと、`2` はエビデンスが不完全であるかリクエストが失敗したことを意味します。前提条件チェックの成功は、データベースマイグレーションやアプリケーションの起動を保証するものではありません。プロビジョニングやマイグレーションは実行されません。

ローカル Docker チェックには、宣言されたコンテナの所有権、仕様変更、ヘルス状態、イメージおよび名前付きボリュームの可用性、バインドマウント、ならびにホストポートの競合が含まれます。リモートターゲットホストのチェックは明示的に不完全なままとなっており、`infra inspect` および `node check` が補完的なエビデンスを提供します。プロジェクト設定とはデーモンが読み込んでいる設定を指すため、プロジェクト設定ファイルを編集した後はリロードしてください。

### 停止中のスタックをレビュー済みノードへ移動する {#move-a-stopped-stack}

| コマンド | 確立する内容 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 適格なビルドマシン上でポータブルなデプロイメント宣言を取得します。 |
| `omnitron stack review-host-bindings <project> <stack>` | リリースおよび受け入れ先（recipient）に対する公開ホスト設定とユニットダイジェストを読み取ります。 |
| `omnitron host-config attest <profile>` および `omnitron host-config receive <ticket>` | インストール済みのプライベート設定を証明（attest）し、Linux 受け入れ先での短期間のパッシブインストールを認可します。 |
| `omnitron stack install-host-configs <project> <stack>` | 受け入れ先のチケットを使用して、レビュー済みのホスト設定をインストールします。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 標準入力から読み取ったソルト付きフィンガープリントを使用して、発行された Monero メインネットのサブアドレスをウォレットと照合します。 |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 停止中のスタックのリリースと受け入れ先をレビューします。返されたダイジェストを `--review` に渡すと、その配置が記録されます（起動の確認には `stack confirm-start --journal-run <ids...>` を使用します）。 |

配置の決定によってデプロイ先が特定されます。起動後はランタイムのヘルス状態とアプリケーションデータを確認してください。[リリースライフサイクル](./releases.md)

## アプリのライフサイクル {#app-lifecycle}

`omnitron watch` は、1つのアプリケーションに対するソース監視を制御します。登録状態を確認するには `omnitron watch status <app>`（登録がある場合は `Source build <state> · attempt <N> · accepted <N|none>` を出力します）、プロセスの実行中に監視を一時停止するには `omnitron watch suspend <app>`、今後の変更に備えてその登録を復元するには `omnitron watch resume <app> <receipt>` を使用します。

これらのコマンドは `[app]` 引数を受け取ります。アプリを指定しない場合は、管理対象の **すべての** アプリに対して動作します。

`start`、`stop`、および `restart` はテキスト出力のみを行い、アクションを開始する前に `--json` と `OMNITRON_OUTPUT=json` を拒否します。実行後のアプリケーション状態を構造化された形式で取得するには、`omnitron list --json` を使用してください。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron start [app]` | 実行中のデーモンを通じて、指定したアプリを起動します。フリート全体を対象とした起動では、停止中のデーモンも起動できます。 |
| `omnitron stop [app] [-f]` | 選択したアプリケーションを停止します。強制停止を要求するには `--force` を渡します。 |
| `omnitron restart [app]` | 停止 + 起動 |
| `omnitron reload [app]` | 指定したブートストラップアプリケーションについて、スーパーバイズされた子プロセスを順番にリロードします。最初の子プロセスの失敗、アイデンティティの変更、または30秒のヘルスチェックタイムアウトで停止します。クラシックアプリケーションは再起動されます。現在の一括コマンドはフルリスタートを呼び出します。 |

リクエストを1つのプロセスグループに限定するには、`omnitron start project/test/api` や `omnitron stop project/test/api` のような完全なアプリケーション名を使用します。既存のアプリケーションでは、プロジェクトのリロード後を含め、登録済みの起動定義が使用されます。2つのスタックで共有されている短縮名を使用する場合は、オペレーターが完全な名前を選択する必要があります。登録済みハンドルが見つからない場合、start と restart は一致するプロジェクトおよびスタックからの宣言を受け入れます。名前指定の起動がデーモンに到達できない場合、エラーで終了します。`omnitron up` でデーモンを起動すると、構成済みのスタックも起動できます。管理対象のすべてのアプリケーションを対象にするには `omnitron stop all` を使用します。これらの操作には応答可能なデーモンが必要です。デーモンが利用できない旨のメッセージや接続の切断が発生した場合は、闇雲に再試行するのではなく、必ず `omnitron list --json` で観測されたアプリケーションの状態を確認してください。明示的なデーモンのシャットダウンには `omnitron down` を使用します。

名前指定の `stop` は現在のプロセスグループを制御するものであり、有効化されたスタックにおけるアプリケーションの除外を永続化するものでは **ありません**。その後のスタック起動やブート復旧によって、そのアプリケーションが再び起動される可能性があります。停止レシートが成功したことをもって、代替プロセスのためにポートやワークロードのアイデンティティが利用可能なまま維持される保証と見なさないでください。`stack stop` は **スタック全体** に対する永続的な意図を記録するものであり、同じスタック内の他のアプリケーションが稼働中のまま1つのアプリケーションだけを除外する用途の代わりにはなりません。[スコープ付きオーナーコントラクト](./backend-handoff.md#owner-compatibility) が低レベルのフェンスを提供していますが、公開されているアプリケーション単位のライフサイクルではまだその保証が公開されていません。

## 情報取得 {#information}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron list`（エイリアス `ls`） | アプリごとに1行、続けてトポロジプロセスごとに1行を表示 |
| `omnitron status` | デーモン全体の概要（アプリ、稼働時間、リーダー、インフラ） |
| `omnitron config [--json]` | 解決済みのエコシステム設定を出力 |
| `omnitron init [--force]` | 現在のディレクトリにスターターを作成します。既存の設定を上書きするには、確認または明示的な `--force` が必要です。 |
| `omnitron init --existing --check` | 既存のパッケージまたはワークスペースのフレームワーク宣言と設定をプレビューします。 |
| `omnitron init --existing` | 登録用の空のアプリケーションおよびスタック設定を作成します。 |

上書きプロンプトを Ctrl+C でキャンセルすると、既存の設定が保持され、ステータス `130` で終了します。非対話形式での置き換えには `--force` が必要です。Omnitron 0.4.15 以降では、`--automation`、`--database`、および `--service` により、新しい[プロジェクトスターター](./projects.md#choose-a-project)に対して独立した機能を選択できます。既存のワークスペースについては、[登録ウォークスルー](./projects.md#bring-an-existing-project)に従ってください。

**`omnitron list` の子行の読み方。** インデントされた各行はアプリのプロセス・トポロジの1エントリであり、そのうちの2つの列は単一の数値では表せない情報を示しています。

`instances > 1` を宣言するプールエントリは複数のプロセスを実行し、行にはそれらの PID の1つが表示されるため、稼働中のワーカー数（`transform (worker) ×2`）もあわせて表示されます。その数がトポロジの宣言と乖離している場合は、黄色で `×1/2` と表示されます。`doctor` も同じ乖離を検出項目として報告します。

`RST` は、その行の再起動回数を計測するものがない場合、`0` ではなく `-` を表示します。スーパーバイザーは子プロセスごとに再起動回数を保持しますが、プールはスーパーバイザーの子プロセスではないため、プールの行については追跡されていないというのが正確な状態になります。`0` にしてしまうと、「一度も再起動されていない」と「計測されていない」が同じ見た目になってしまいます。

`UPTIME` はアプリ全体ではなく、その行に PID が表示されているプロセスの稼働時間です。1週間稼働しているアプリの下で1時間前に再起動した子プロセスは、1時間と表示されます。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

このコマンドは、Console の **System** と同じ境界付きコレクターを使用します。指定したノードへのクエリは認証済みメッシュ経由で行われます。JSON にはターゲット、収集タイミング、完全性、および完全なスナップショットが含まれます。コレクターごとの失敗については `snapshot.unanswered` を確認してください。終了コード 1 は、読み取り値が利用不可、古い、または部分的であること、あるいはホストクロックが進みすぎていることを示します。その場合でも、成功したすべての計測値は JSON に含まれます。

スタックの起動もその結果を JSON で公開します。`outcome: "confirmed"` となるには、スタックが実行中であり、報告されたすべてのアプリケーションがオンラインで、不足しているインフラやノードがないことが必要です。部分的な応答には影響を受けるリソースが含まれ、終了コード 1 が設定されます。トランスポートのタイムアウトが発生すると、結果は未確認のままになります。リクエストを繰り返す前に、スタックおよびデプロイ履歴を確認してください。

## モニタリング {#monitoring}

常駐モードでは、独立したオーナーサービスおよびバックエンドガーディアンサービスを使用します。準備、クラッシュ復旧、システムスコープ、およびオーナー障害の境界については、[バックエンドの置き換え](./backend-handoff.md#independent-os-supervision)を参照してください。

### `omnitron logs [app]` {#omnitron-logs-app}

ログを末尾から表示します。デーモン自身のログを読む場合は `[app]` を省略します。

| オプション | 効果 |
| ------ | ------ |
| `-f, --follow` | 新しいエントリをストリーミング |
| `-n, --lines <N>` | 最後の N 件のエントリを表示（デフォルト `50`） |
| `-l, --level <lvl>` | `trace`、`debug`、`info`、`warn`、`error`、または `fatal` の最小重要度。完全一致させる場合は `unknown` またはアプリケーション定義のレベルを使用します。 |
| `-g, --grep <pattern>` | メッセージの正規表現でフィルタリング |
| `--file` | ログファイルから読み取り（デーモンがオフラインの場合は自動フォールバック） |
| `--node <name-or-id>` | 登録済みのリモートノード1つから複製されたレコードを読み取り（ローカルファイルにはフォールバックしません） |

本番環境の診断には、完全なアプリケーションハンドルを使用してください：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` はレジストリを通じてノード名または一意の ID プレフィックスを解決し、Console と同じ `OmnitronLogs.streamLogs` コントラクトを使用します。`--node` と `--file` は相互に排他的です。ローカルマシンを対象にする場合は `--node` を省略します。JSON 出力にはソースとノードが記録されます。結果が空であっても、リクエストが発生しなかったことを意味するわけではありません。

### `omnitron monit` {#omnitron-monit}

プロセスごとのライブステータス、CPU、RSS メモリ、および再起動回数を表示する対話型ターミナルダッシュボードです。終了するには `q` を押します。`--json` は拒否されます。

### `omnitron health [app]` {#omnitron-health-app}

`titan-health` インジケーターに基づく、デーモンおよびアプリケーションの複合ヘルスレポートです。デーモン全体のサマリーを表示する場合は `[app]` を省略します。`--json` をサポートしており、全体のステータスが低下（degraded）または異常（unhealthy）の場合は 0 以外のステータスで終了します。

### `omnitron metrics [app]` {#omnitron-metrics-app}

現在の CPU、メモリ、レイテンシ、RPC カウンター、およびメトリクスストレージの確認状態（`storage.status`）のスナップショットです。`--json` をサポートしています。

| オプション | 効果 |
| --- | --- |
| `--local-postgres-waits` | ローカルのコントロールプレーン PostgreSQL プロファイルを使用して、合計待機時間、テーブルカウンター、データベース全体の `databaseBytes`、リレーションサイズ（`metrics_samples`、`logs`、`sync_ingested`）、および `metrics_samples` のインデックスサイズ／スキャン数を調査 |

### `omnitron telemetry reset` {#telemetry-reset}

管理者は CLI または Console で、メトリクスと運用ログを個別にリセットできます。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理者は `--dry-run`（デフォルト）を使用して、選択した履歴のサイズをプレビューできます。`--scope` には `metrics`、`logs`、または `both` を指定できます。`--review` および `--receipt` には小文字の v4 UUID が必要であり、互いに組み合わせたり、`--dry-run` と組み合わせたりすることはできません。重複する `--scope`、`--review`、または `--receipt` フラグや、余分な位置引数は拒否されます。リセットを実行すると、コントローラーの PostgreSQL データベース（`public.metrics_samples` および／または `public.logs`）にあるすべてのアプリケーションの該当履歴（同期されたコピーを含む）が完全に削除されます。監査レコード、同期レシート、ログファイル、バックアップ、およびリモートデータベースはそのまま維持されます。リセット後に、キュー済みのエントリや新しいエントリが表示される場合があります。

2分以内に同じセッションおよびスコープで、`--review <uuid>` を使用して1回だけ確定してください。開始前の検証に失敗した場合は `outcome: "not-started"` が報告されます。確定レスポンスが失われた場合、CLI はステータス `1` で終了し、`{ scope, outcome: "unknown", receiptCommand }` を返します。リセットを繰り返すのではなく、同じスコープを指定して `--receipt <uuid>` で確認してください。

### `omnitron health-check [app]` {#omnitron-health-check-app}

アプリケーションが報告するヘルス状態、宣言されたレディネス、および HTTP/TCP の可用性をチェックします。プロセスが稼働中であることや HTTP 200 が返ることは、失敗したアプリケーションチェックを上書きできません。アプリ名を指定しない場合、すべてのローカルアプリケーションおよび宣言されたスタックインフラストラクチャが含まれます。

同じレポートを構造化された形式で取得するには、`omnitron --json health-check [app]` を使用します。人間向け出力モードと JSON モードのどちらも、いずれかのチェックが低下（degraded）または異常（unhealthy）の場合にステータス 1 で終了します。JSON 出力では個々のチェックとその理由が保持されます。

### `omnitron discover` {#omnitron-discover}

`OmnitronDiscovery.scanAll` を通じてローカルの Docker コンテナおよび登録済み SSH ホストをスキャンし、レジストリでまだ追跡されていない Omnitron 管理下のプロセスやコンテナを検出します。既存のフリートを取り込む際に便利です。

## スケーリング {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

実行中のブートストラップアプリケーションにおいて、宣言済みのプロセスプール1つのサイズを変更します。プロセス名は必須です。クラシックアプリケーションおよびシングルトンプロセスはサイズ変更できません。カウントは正の安全整数である必要があります。固定プールは、1から設定された `maxInstances`（最大値が設定されていない場合は宣言サイズ）までの値を受け付けます。自動プールは、宣言された初期サイズを最小値として維持し、設定された最大値（省略された場合は初期サイズの4倍）を上限として使用します。

これにより、再起動までのランタイムメンバーシップが変更されます。アプリケーション設定は書き換えられません。再起動すると宣言サイズに戻り、自動スケーリングは有効なまま維持されます。結果には、選択したプールの観測されたカウントが報告されます。エージェント向けには、`omnitron --json scale <app> <count> --process <name>` がリクエスト、観測値、および `lifetime: "until-restart"` を返します。ディスパッチされたリクエストがタイムアウトしたり、結果が不明になったりした場合は、再試行する前にそのプールを確認してください。

オーナーは `processPoolResize@1` をアドバタイズしている必要があります。古いオーナーはアプリケーションを変更せずにリクエストを拒否します。バックエンドのみを更新しても、実行中のオーナーにこの機能は追加されません。

## 診断 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

インストール全体に対して 1 回のパスで検査を実行し、問題を特定する根拠と修復用コマンドを合わせて報告します。

スキーマが失われたデーモンであっても RPC には問題なく応答してしまうため、デーモン経由ではなくデータベースを直接読み取ります。

**検査対象:** すべての検出結果の `id` は発生元の領域で始まるため、この表は出力で使用されるリストと一致しています。

| 領域 | 検査対象 |
| ---- | ---------------- |
| `daemon` | 応答の有無、応答速度、最近の再起動の有無、メトリクス集約の稼働状況 |
| `app` | マネージドアプリとそのサブプロセス、および宣言しているポートと実際に待機しているポートの整合性 |
| `disk` | インスタンスのファイルシステム上の空き容量と、Linux RAID または NVMe の健全性。[ストレージアラートを確認する](./diagnostics.md#host-storage-health)。 |
| `infra` | インフラストラクチャコンテナ、ネイティブプローブの鮮度（`infra.health-probe`）、ストレージ／MinIO 容量マージン（`infra.minio-capacity`、`infra.storage-reserve`、`infra.volume-capacity`、`infra.volume-comparison`）、公開ポート、およびスタックから切り離されたコンテナ |
| `db` | 到達可能性、デーモンが必要とするテーブル、未適用のマイグレーション、および `public.logs` と `public.metrics_samples` のテーブルサイズ／肥大化（最古行の経過時間と、`omnitron telemetry reset --scope <metrics\|logs> --dry-run` をプレビューするガイダンスを含む） |
| `build` | ビルド出力より新しいソース、一度もビルドされていないソース、および実行中のビルドより古いデーモン |
| `webapp` | コンソールが配信されているか、またそのプロキシがデーモンに到達しているか |
| `logs` | その日のエラーの大部分を占める単一メッセージ、単一メッセージは目立たないが繰り返しが大半を占める状況、同じ行の二重保存、無制限にリトライされている操作 |
| `alerts` | 評価式が決して発火しない有効なアラートルール |
| `metrics` | CPU またはメモリの計測値がそもそも届いているか |
| `project` | 登録済みすべてのプロジェクトの設定（デーモンからではなくファイルから直接読み取り） |
| `auth` | 認証情報なしで応答する RPC メソッド、およびこのホスト外からデーモンに到達可能かどうか |
| `doctor` | それ自体で失敗したチェック（検査の抜け漏れが決してサイレントにならないようにするため） |

| オプション | 効果 |
| ------ | ------ |
| `--json` | 機械可読な出力（下記参照） |
| `--volumes-only` | オンデマンドでマウント済みボリュームを検査（ソケットフィンガープリント、デバイス、ファイルシステム ID ごとにグループ化し、`capacityVaries` を検出） |
| `--compare-volumes <file>` | 現在のマウント済みボリュームの観測結果を、保存された `--volumes-only` JSON スナップショットと比較 |

重大度 `error` の検出結果が 1 つでもある場合、終了コードは `1` になるため、CI ゲートとして機能します。

**「問題なし」が意味すること:** 実行できなかったチェックは、実行して何も見つからなかったチェックとは別に報告されます。

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

データベースに到達できない場合は 5 つのチェックが実行不能になり、デーモンが応答しない場合は 7 つのチェックが実行不能になります。このセクションがなければ、サイレントな検査漏れとクリーンな結果が同じように表示されてしまい、運用者を正反対の判断に導いてしまいます。

`--json` では、同じ区別が 2 つのフィールドで表されます。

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

`ok` は「問題が見つからなかった」ことを示し、`complete` は「すべての項目を確認した」ことを示します。`ok` だけを見るゲートでは、健全なインストールと未検査のインストールを区別できません。

検出結果には、`db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` などの安定した `id` が付与されます。`skipped` エントリには、そのチェックが報告するはずだった `id`、または複数の結果を報告するチェックの場合は `prefix.*` が記載されます。

`project.config-unloadable` は、必要になる前に知っておくと役立ちます。デーモンは読み込めない設定に対してアプリなしで起動するのではなく、起動自体を拒否するため、この検出結果は、そのプロジェクトのディレクトリで `omnitron up` を実行して失敗したときに得られる情報と同じです。数時間前に読み込んだ設定を保持しているデーモンではファイルがその後編集されたかどうかを把握できないため、このチェックはデーモンに問い合わせるのではなくファイルを直接読み取ります。

### `omnitron storage roots` {#omnitron-storage-roots}

オプションのコントローラーストレージバッチ予約用の、インスタンスローカルなファイルシステム ID（`device` + `inode`）をプレビューまたは保存します（`OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT`、および `OMNITRON_STORAGE_SCRATCH_ROOT` で初期設定可能）。

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

`--native` を追加すると、ネイティブのローカルホストを直接対象にします。[ストレージルートとバッチ予約](./infrastructure.md#storage-roots-and-batch-reservations)を参照してください。

### `omnitron inspect <app>` {#omnitron-inspect-app}

アプリの詳細な診断（公開されているサービス、メモリの内訳、保留中のリクエスト）を表示します。

| オプション | 効果 |
| ------ | ------ |
| `--graph` | メモリ／サービスの代わりにライブの DI 依存関係グラフを描画 |
| `--format <mermaid|dot|json>` | グラフ形式（デフォルト `mermaid`） |
| `--focus <token>` | 1 つのトークンとその閉包にグラフを限定 |
| `--direction <ancestors|descendants|both>` | 閉包の方向（デフォルト `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

マネージドアプリ上の RPC メソッドを呼び出します。

```bash
omnitron exec api users findById u_42
```

引数は JSON として解釈できる場合は JSON として解析され、それ以外の場合は文字列として扱われます。

### `omnitron env <app>` {#omnitron-env-app}

（プロジェクト、スタック、アプリごとのオーバーライドをマージした後の）アプリケーションの解決済み環境変数を表示します。デフォルトではシークレット値は伏せ字になります。`--json` に対応しています。

| オプション | 効果 |
| --- | --- |
| `--reveal` | シークレット値を平文で表示（`admin` 専用。`OmnitronDaemon.revealEnv` を呼び出し、監査証跡にエントリを記録） |

## リモートデーモン {#remote-daemons}

ローカルノードでもリモートノードでも、同じ[ロールおよびプロセスチェック](#check-a-running-node)を使用できます。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | リモートを登録（デフォルトポート `9700`） |
| `omnitron remote remove <alias>` | 登録を解除 |
| `omnitron remote list` | 登録済みリモートを一覧表示 |
| `omnitron remote status <alias\|uuid> [--health]` | エイリアスまたは登録済みノードの正確な UUID で、実行中のロール、オーナーの観測結果、およびアプリケーションプロセスを検査（`--health` を渡すと、境界付き失敗コードを含む現在のデーモン／アプリの健全性を含めて表示） |

## フリート操作 {#fleet-operations}

すべてのリモート（およびローカルデーモン）にまたがって集約します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron fleet status` | フリート全体のステータス |
| `omnitron fleet health` | フリート全体のヘルス状態 |
| `omnitron fleet metrics` | フリート全体の集約メトリクス |
| `omnitron fleet list` | ハートビートの鮮度とアクティブな配置ホールドリビジョンを含めてフリートメンバーを一覧表示 |
| `omnitron fleet drain <member-id> [--apply]` | 正確なエンドポイントの配置ホールドをプレビュー（デフォルト）または設定。実行中のプロセスは稼働したまま維持 |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | メンバーが新しいハートビート（`<= 30s`）を持ち、リビジョンが一致する場合に、配置ホールドをプレビューまたは解除 |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | オフラインメンバーの配置ホールドをプレビューまたは解除し、オフラインとしてマーク（`admin`） |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | 固定されたリクエストおよびレシートのバイト列に対して、以前に公開されたローカルの静的アセットプールを検証 |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | ワークロードを停止せずに直接 Linux システム移行を観測 |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Linux システム移行を実行または検査（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`status`） |

登録済み Linux システムについては、[配信と移行](./cluster.md#linux-system-delivery)に従ってください。
アプリケーションアセットについては、[ゲートウェイのステージングと公開](./releases.md#prepare-gateway)を参照してください。

## クラスター（リーダー選出） {#cluster-leader-election}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron cluster status` | 確定された権限、理由、リースの鮮度、エポック、および受信者フェンスされた操作を表示。`--json` に対応 |
| `omnitron cluster step-down` | 管理者として現在のリースを解放 |

クラスター操作には、デーモン設定で `cluster.enabled: true` が必要です。

## シークレット（保存時の暗号化） {#secrets-encrypted-at-rest}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron secret set <key>` | 非表示のターミナル入力または標準入力を使用してシークレットを保存 |
| `omnitron secret set <key> --stdin` | 自動化用の明示的な標準入力 |
| `omnitron secret get <key>` | 復号されたシークレットを読み取り |
| `omnitron secret list` | すべてのキーを一覧表示（値は非表示） |
| `omnitron secret delete <key>` | シークレットを削除 |
| `omnitron secret sync-probe-netrc <name> --key <key>` | [境界付き JSON-RPC ヘルスチェック](./infrastructure.md#bounded-jsonrpc-probes)向けに、1 つのボールト JSON シークレット `{ "user", "password" }` から `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（`0700` ディレクトリ内の `0600`）をアトミックに実体化またはローテーション |

`secret sync-probe-netrc` は選択されたアクティブなローカルコントローラーに接続し、ボールトを 1 回読み取り、`<name>`（`^[a-z0-9][a-z0-9_-]{0,62}$`）および印字可能な ASCII 認証情報トークンを検証（`user` 内の `"`、`#`、`\`、`:` を拒否）し、`0700` の `.{name}.pending` ステージングディレクトリを介して同時書き込みを直列化し、ファイルと親ディレクトリを `fsync` してから、`health.netrc` を所定の位置にアトミックにリネームします。シンボリックリンク、ハードリンク、管理外ファイル、不正なモード／UID、または 4096 バイト超のサイズを拒否します。中断された書き込みがあると `.{name}.pending` が残り、運用者が終了を確認してステージングをクリアするまで新しい同期をブロックします。ファイルを直接バインドマウントするのではなく、親ディレクトリを読み取り専用でコンテナにマウントしてください。

デーモンは SQLite 状態ストア内に暗号化エンベロープを保存します。以前の `~/.omnitron/secrets.enc` はレガシーな移行元です。実行中のデーモンがボールトへの書き込みを所有します。拒否された RPC 書き込みがファイルの直接変更へフォールバックすることはありません。

ターミナルでエコーなしで入力するには値を省略するか、標準入力上の安全なソースから渡してください。入力は 64 KiB に制限され、末尾の 1 つの LF または CRLF が除去されます。空の入力や、位置引数と `--stdin` の競合する指定は拒否されます。位置引数での値指定も互換性のため引き続き利用できますが、シェル履歴やプロセス引数によって値が露出する可能性があるため警告が出力されます。`secret get` は意図的に値を出力するため、その出力が必要な場合にのみ使用してください。

参照はプロジェクト設定内に保持してください（例: `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`）。参照を使うことで、どのアプリケーションが値を受け取るかを制限できます。ソースファイル、フロントエンドバンドル、またはコマンド引数に認証情報を含めないでください。保存時の暗号化を行っても、ボールトのパスフレーズ、状態バックアップ、およびホストアカウントを保護する必要性は変わりません。

リモートデプロイでは、コマンド引数に認証情報を埋め込むのではなく、Xec の SSH 標準入力チャネルを通じて解決済み設定とマイグレーション環境を送信します。既存のデプロイメントリースは、引き続きこれらの操作をフェンスします。コントローラーから独立してアプリケーションを再起動できるよう、ノード設定はプライベートファイル（0600）として実体化されます。そのホストの管理者はこのファイルを読み取ることができます。マイグレーション出力では共通の診断用リダクターが使用されますが、アプリケーション自体もシークレット値を直接出力しないようにする必要があります。失敗または中断されたマイグレーションは自動的にリトライされないため、再実行するかどうかを判断する前に台帳を確認してください。

## デプロイ {#deployment}

### プロジェクトのデプロイ — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` は、登録済みの単一ステップのデプロイパイプライン（`OMNITRON_DEPLOYMENT_TARGET` に対して検証されます。[デプロイレシートの検証](./releases.md#deployment-target)を参照）またはネイティブのレビュー済みイミュータブルリリース置換のいずれかを実行します。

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

`omnitron stack start <project> <stack> --release <id>` を使って、ビルド済みのリリースを直接デプロイまたはロールバックすることもできます。以前のリリースに戻す場合も、以前の ID を指定して同じレビュー済みワークフローを使用します。ローカルスタックについては、[ローカルスタックのピン留め](./releases.md#pin-a-local-stack)を参照してください。

`omnitron deploy app` および `omnitron rollback` は拒否コマンドとして残されています。以前のアプリ単位のパスでは、要求されたバージョンのインストールも過去のアーティファクトの復元も行えなかったため、アプリケーションを変更せずにゼロ以外の終了コードで終了します。対応する RPC ミューテーションも、データベースやプロセスを変更する前に拒否されます。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

アプリケーションアーティファクトを配信・起動せずにビルドします。ソースコミット、マニフェスト、およびゲートを含むリリースをビルドするには、`omnitron release build` を使用してください。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

このマシン上のすべての Tor コンテナの Tor Hidden Service Onion アドレスを表示します。特定の `[project]` および `[stack]` に絞り込むことも可能です。グローバルオプション `--json` に対応しています。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## インフラストラクチャ {#infrastructure}

各アプリの `omnitronConfig.infrastructure` に基づいてプロビジョニングされたインフラストラクチャコンテナ（Postgres / Redis / MinIO / カスタム）を管理します。

| コマンド | 動作 |
| ------- | ------ |
| `omnitron infra up` | すべてのインフラサービスをプロビジョニングして起動します |
| `omnitron infra down` | 現在のスタンドアロン構成が所有するコンテナを削除し、ボリュームを保持します。レガシーな `--volumes` オプションは拒否されます。 |
| `omnitron infra status [--stack <project>/<stack>]`（エイリアス `infra ps`） | このホストを検査するか、登録済みスタックを解決してそのローカルコンテナまたはリモートのノード単位の観測結果を表示します。[インベントリの読み取り](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 1 つまたはすべてのインフラサービスのログを表示します |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | ローカルスタックの PostgreSQL シェルを開くか、SQL を 1 回実行します。コマンドはクライアントの終了ステータスを返します。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | ローカルスタックの Redis シェルを開くか、選択したデータベースで Redis コマンドを実行します。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | `--stack` を指定すると、登録済みスタックの所有者（`OmnitronProject`）を通じてマイグレーションのレビュー（`--dry-run`）、実行（`--keep-infrastructure` でアプリを停止した後に `--review` + `--request-id`）、または確認（`--status`）を行います。プログラムごとの台帳を伴う準備済みローカルリリースのマイグレーションには `--release <id> --ledger <file>` を追加します。スタンドアロンエコシステムで `--stack` を省略した場合は、ワークスペースの `pnpm run migrate` スクリプトを依存関係順に実行します。[データベースマイグレーション](./migrations.md#preview-and-diagnosis)を参照してください。 |
| `omnitron infra reset --yes` | 既存のボリュームを使用して所有コンテナを再作成します。 |

インフラストラクチャの直接変更にはスタンドアロンインストールが必要です。名前付きスタックを宣言するプロジェクトでは、コンテナのプロビジョニングや削除にプロジェクトおよびスタックのライフサイクルを使用してください。登録済みノードにはクラスターライフサイクルプロトコルによる承認が必要です。直接的なコンテナ操作では、削除前に所有権を検証し、観測された Docker ID を使用します。

## パイプライン（Xec 自動化） {#pipelines-xec-automation}

| コマンド | 動作 |
| ------- | ------ |
| `omnitron pipeline check <file>` | JSON 定義とその依存関係グラフをオフラインで検証します |
| `omnitron pipeline list` | すべてのパイプラインを一覧表示します |
| `omnitron pipeline show <id>` | 1 つの定義とその現在のリビジョンを検査します |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | JSON 定義を作成するか、同時編集を上書きせずにレビュー済みリビジョンを置き換えます |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | 実行せずに安定したレビュー済みリクエストを永続化します |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 準備済みリクエストを 1 回取得して開始します |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 完了した作業を再実行せずに、レビュー済みチェックポイントから続行します |
| `omnitron pipeline reconcile <runId>` | 新しい作業をディスパッチせずにリモートの起動レシートを検査します |
| `omnitron pipeline run <id> [--params-file <file>]` | 現在のリビジョンを読み取り、実行のために送信します |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | ステップ、試行回数、ステータス、保持された出力、およびオプションのシェルレシート検証を検査します |
| `omnitron pipeline cancel <runId>` | キャンセルを要求し、所有されている実行の終了を待機します |

すべてのパイプライン RPC メソッドには `admin` 権限が必要です。パラメータはソース置換ではなくデータとして扱われます。失敗、キャンセル、および中断された実行では、status コマンドの終了コードがゼロ以外になります。定義、制限、およびリカバリ動作については、[Xec 自動化](./automation.md)を参照してください。

## バックアップ {#backups}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron backup create [database]` | 引数なしでローカルにプロビジョニングされたすべてのスタックデータベースを、引数ありで指定した 1 つのデータベースをバックアップします |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 1 つのバケットの現在のオブジェクトコンテンツを取得します |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 1 つのスタックの onion アイデンティティを取得します |
| `omnitron backup full` | このホスト上のスタックデータベース、宣言された MinIO バケット、Tor キー、およびデーモン状態を順番に処理します |
| `omnitron backup list` | ID、スタック、ターゲット、バケットとともにバックアップを一覧表示します |
| `omnitron backup restore <id>` | 記録された元の場所へリストアします |
| `omnitron backup schedule <target> <cron>` | 1 つのデータベース、`all` データベース、または `full` パスをスケジュールします |
| `omnitron backup schedules` | 設定済みのスケジュール、最新の結果、および次回実行を表示します |
| `omnitron backup unschedule <target>` | スケジュールを削除します |

定期的な `all` または `full` パスから 1 つのローカルデータベースを除外するには、そのスケジュールを所有するデーモン上で [スケジュールされたデータベース除外](./configuration.md#scheduled-database-exclusions) を設定します。`omnitron backup schedules` は手動バックアップのみ利用可能なデータベースを識別します。その JSON 出力には、読み込まれた `scheduledDatabaseExclusions` と各パスの `excludedDatabases` が含まれます。手動の `omnitron backup create catalog/dev/cache` は引き続き選択されたデータベースを取得します。

リソースのバックアップには明示的なプロジェクトとスタックを使用してください。アプリケーションの書き込みプロセスが停止している間に保持されたインフラストラクチャは、引き続きアドレス指定可能です。デーモンはコンテナの所有権を検証し、その不変の ID を使用します。アーカイブインデックスにはプロジェクト、スタック、およびバケットが記録され、リストアは別のスタックを選択する代わりに利用できないオリジンを拒否します。オリジンメタデータのないレガシーアーカイブでは、適格なローカルターゲットがちょうど 1 つ存在する必要があります。レガシーオブジェクトアーカイブは `storage` バケットを参照します。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

作成およびリストアには管理者権限が必要です。CLI クライアントと Console クライアントは `OmnitronBackups` Netron コントラクトを共有しており、`createArtifactBackup` は `{ project, stack, kind: 'storage-objects', bucket }` または `{ project, stack, kind: 'tor-keys' }` を受け付けます。

`full` パスは、宣言されていないバケットインベントリや失敗を含め、各ターゲットを個別に報告します。対象となるのは受信デーモン上のプロビジョニング済みリソースであり、リモートデーモンへ自動的に接続することはありません。MinIO バケットのインベントリはスタックの宣言された `buckets` から取得されます。明示的なアーティファクト取得では、同じプロビジョニング済みサービス上の別のバケットを指定できます。

オブジェクトコンテンツは、制限された同時実行数で共有バックアップパイプラインを通じてストリーミングされます。各操作はプライベートな認証情報ディレクトリを所有し、ホストコマンドの引数に認証情報が現れることはありません。スナップショットは転送とアーカイブの検証後にのみ公開されます。コピー中のインベントリ変更、サポートされていないオブジェクト名、およびポータブルファイルシステム上で衝突する名前は、明示的な失敗を引き起こします。

これらのオブジェクトアーカイブは現在のバイトデータのみを保持し、S3 のバージョン履歴、ポリシー、オブジェクトメタデータ、またはタグは保持しません。`full` パスはサービス間をまたぐアトミックなスナップショットではありません。アプリケーションの整合性が必要な場合は書き込みプロセスを静止（quiesce）してください。リストアはアーカイブされたキーを上書きし、それ以外のキーはそのまま残し、既存のバケットを必要とします。リストアが中断された場合は、書き込みプロセスを再開する前に宛先を整合させてください。

データベースダンプはプライベートなステージングファイルと、ローカルプロセス、圧縮、ファイル書き込み、および公開に対する単一の期限を使用します。デフォルトのデータベース転送バジェットは、ダンプまたはリストアごとに 30 分です。[データベースバックアップポリシー](./configuration.md#database-backup-policy) の説明に従って、各デーモン上で設定してください。宛先は排他的に作成され、既存のファイルが上書きされることはありません。公開の成功が確認応答される前に、ファイル内容と格納ディレクトリが同期（sync）されます。公開またはインデックス作成を確認できない場合、完了した宛先ファイルは保持され、エラーにはそのファイルと不確実性の内容が示されます。操作を再実行する前に、そのパスとバックアップインデックスを確認してください。

過去の `.meta.json` レコードは、SQLite インデックスが同じ ID とメタデータを永続的に確認した後にのみ削除されます。データベースエラー、レコードの競合、またはファイル削除の失敗が発生した場合は、後で再試行できるようにソースが保持されます。これはインデックスを保護するものであり、アーカイブがアプリケーションのデータをリストアできることを検証するものではありません。

失敗したリクエスト、部分的な取得、および空の取得パスは、ゼロ以外の CLI 終了ステータスを返します。リストアとスケジュールの変更には肯定的な確認応答が必要です。読み取りコマンドは診断データの欠落と空のインデックスを区別し、バックアップやスケジュールが存在しない場合でもカバーされていないスタックを引き続き表示します。以前に失敗したスケジュールパスは、それ以外が正常なステータスクエリにおいても警告として残ります。

`omnitron backup schedules` は、スケジュールおよびその最新の結果と並べて、有効なデータベース転送バジェットと `databaseFreshness`（`source: 'postgres-index'` として、インベントリされたローカル PostgreSQL データベースを `withinSchedule`、`overdue`、`missing`、`unscheduled`、`excluded`、`unconfirmed` に分類し、さらに `omnitron backup list` にも含まれる `unreachableStacks` と `inventoryIncomplete` を含む）を報告します。`--json` も同じ診断データを返します。バジェットの期限切れは操作の失敗であり、部分的なバックアップの成功とはみなされません。PostgreSQL のリストアは個人の `psql` スタートアップファイルを無視し、最初の SQL エラーで停止します。リストアは単一のトランザクションではないため、SQL エラーやタイムアウトが発生してもターゲットにすでに適用されたステートメントはロールバックされません。再度リストアするか別の方法で復旧するかを判断する前に、書き込みプロセスを停止したまま宛先を検査してください。

ローカルの Docker クライアントが終了しても、コンテナ内のコマンドが停止した証明にはなりません。パイプラインは終了を主張する代わりに、未解決のクリーンアップを報告します。データベースバジェットはこのデーモン上の各 PostgreSQL ダンプまたはリストアに適用され、S3 転送と Tor アーカイブには別の制限があります。データベースごとのオーバーライドおよび検証済みのコンテナ内 exec 終了は実装されていません。

### 操作の検査と調整 {#backup-operation-recovery}

**Omnitron 0.4.13 以降で利用可能です。** これらのコマンドは既存の `OmnitronBackups` 操作コントラクトを公開します。コントローラと同じレシートを使用し、別個の CLI ジョブレジストリはありません。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` は未完了のバックアップおよびリストア試行を一覧表示します。完全な UUID を指定すると、終端履歴を含めてその試行を読み取ります。検査は読み取り専用です。キャンセルと調整（reconciliation）には、管理者権限と検査時に確認された正確なリビジョンが必要です。古いリビジョンは、新しいリビジョンを取得してアクションをやり直すことなく失敗します。

`reconcile` は同じ実行を監視するものであり、ダンプやリストアを再実行することはありません。`cancel` は所有者にその試行を停止するよう要求し、期限付きの終了確認を待ちます。調整に成功しても **failed** バックアップが返される場合があります。これはアーカイブが作成されたことではなく、実行の停止が確認されたことを意味します。未完了または不明な結果の場合は、ゼロ以外の終了コードと `BACKUP_OUTCOME_UNCONFIRMED` を返し、JSON エラー内に完全なレシートを含めます。未レビューの試行はリソースの占有（claim）を保持します。どちらのコマンドも、作成が確認応答されなかった場合に不完全なアーカイブを昇格させたりコンテナ ID を捏造したりすることはありません。

`982499fb` でビルドされたバックエンドでは、期限切れのデータベース転送にはコード `BACKUP_DEADLINE_EXCEEDED` が付与されます。対応する前にその `state` を確認してください。`failed` レシートは実行が終了したことを確認します。`unknown` レシートは期限が経過し、実行の調整が依然として必要であることを意味します。操作 UUID により、レシートは転送フェーズおよびアーカイブバイト数を含むデーモン診断に紐付けられます。それ以前のビルドでレシートが `BACKUP_FAILED` のみを報告する場合は、対応するスケジュールパスまたはデーモンエラーを確認してください。

### 不明なバックアップのレビュー {#backup-unknown-review}

**Omnitron 0.4.13 以降で利用可能です。** エグゼキュータの調整によってデータベースバックアップの結果を確定できない場合、管理者は `omnitron backup acknowledge` を使用して、古いバックアップが成功、失敗、または停止したと主張することなく新しいバックアップを許可できます。

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

このコマンドは、認証されたアクター、理由、タイムスタンプ、およびレビュー済みのリビジョンを元のレシートに記録します。状態は `unknown` のままであり、完了の証拠や認定されたアーカイブは存在しません。既存のアーカイブと未解決のステージングファイルはそのまま残ります。古い操作 ID は再実行できません。**新しい** バックアップ ID がデータベースの占有権を取得することはできますが、ネイティブの調整によって古い実行が停止または不在であることが確認されるまで、そのリソースに対するリストアやその他の影響のある操作はブロックされたままになります。コントローラが依然としてその試行を所有している場合や、ランタイムのハンドオフを準備している場合、レビューは拒否されます。`backup operations` はレビュー済みの不明な試行を引き続き表示します。

終了ステータス 0 は、レビューがコミットされたことのみを確認します。応答が中断された後は、新しいリビジョンで決定を繰り返すのではなく、元のレシートを検査してください。キャンセルと調整には独自の結果チェックが維持されます。

この RPC より前のバージョンのコントローラに対しては、`--offline` が同じ操作ジャーナルを使用します。これには、通常のライフサイクルを通じてすべての管理対象サービスが停止されていること、記録された所有者のクリーンなシャットダウンとネイティブプロセスの証拠、およびバックアップレビューをサポートする選択済みランタイムが必要です。このコマンド自体はサービスを**停止しません**。このパスを実行する前にメンテナンスウィンドウとロールバックを準備してください。対応するコントローラ上での通常のオンラインコマンドではシャットダウンは不要です。

レビューが記録されると、ランタイム選択、バックエンド置換、およびリカバリは、その履歴とリストア制限を保持できないコントローラを拒否します。アプリケーションリリースや実行所有者が以前のバージョンに戻る場合でも、ロールバックでは互換性のあるバックエンドを維持する必要があります。これはアドミッション上の判断であり、欠落している実行レシートの修復ではありません。

スケジュールはデーモンの再起動をまたいで永続化されますが、デーモンが停止している間は実行されません。アクティブな取得、リストア、およびスケジュールされた保持処理はバックエンドのハンドオフをブロックします。準備フェーズではスケジュールの受け入れが一時停止され、ハンドオフが中止されると永続化されたスケジュールが再有効化されます。

Omnitron 0.4.9 では、明示的な `OmnitronBackups.deleteBackup` 操作もフェンス（排他制御）されます。アーカイブの削除は非同期で行われるため、大きなファイルの削除によって RPC やハートビートが停止することはありません。1 つのアーカイブに対するリストアと削除は直列化されますが、独立したアーカイブ同士は独立したままです。削除は、そのファイルとインデックスエントリが削除された後にのみ確認応答されます。失敗した場合は、再試行する前に報告された ID を検査してください。インデックスに未完了のクリーンアップが保持されている一方で、ファイルがすでに存在しない場合があります。一覧表示によってその削除が暗黙的に完了することはありません。

## Kubernetes {#kubernetes}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes ポッドを一覧表示します |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | デプロイメントをスケールします |

## ノード（インフラストラクチャマシン） {#nodes-infrastructure-machines}

フリート操作およびリモートデプロイ用に物理マシン / 仮想マシンを登録します。`remote daemons` とは異なり、ノードはデーモンを実行している場合もしていない場合もある SSH ターゲットです。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron node list`（エイリアス `ls`） | 登録済みノードと最後に観測された接続状態です。`--json` は `data.nodes` に完全な ID を返します。 |
| `omnitron node add ...` | ノードを登録します（下記のフラグを参照） |
| `omnitron node update <id> ...` | ノードを更新します |
| `omnitron node remove <id>`（エイリアス `rm`） | ノードを削除します |
| `omnitron node check [id]` | 接続チェックを行います（省略時はすべてのノード） |
| `omnitron node ssh-keys` | `~/.ssh/` から利用可能な SSH 鍵を一覧表示します |
| `omnitron node reconcile <node>` | 過去の未検証メトリクスを検査します（管理者のみ） |
| `omnitron node alert-drill <node> [--reconnect]` | 登録済みのワーカー 1 台から[マーク付きテストインシデント](./observability.md#alert-drill)をキューに入れて検証します。管理者権限が必要です。 |

フリート自動化には `omnitron --json node list` を使用してください。各ノードには完全な ID、エンドポイント、ランタイム、タグ、および最新のステータスが含まれます。ステータスが null の場合は、コントローラーにまだ観測記録がないことを意味します。同じコマンドは古いコントローラーに対しても動作します。

生のノードチェック結果を解釈するブラウザーおよび CLI ツールでは、`@omnitron-dev/omnitron/node-check` から `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED`、および `OmnitronCheck` / `OmnitronFinding` 型をインポートできます。これにより、すべての観測結果が `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` に分類されるため、SSH タイムアウトや不正な形式の出力が `not-installed` や `not-running` として誤認されることはありません。

SSH 鍵認証では、ノードレジストリはファイル参照または暗号化された秘密鍵を保持します。ノードの読み取りまたは編集時には、インライン鍵に対して **Keep stored key** と表示されます。ノードのホスト、ポート、または SSH アカウントを変更する場合は、認証情報の明示的な選択が必要です。既存のインライン鍵は起動時にボールトへ移行されます。ボールトが利用できない場合、元の認証情報は復旧のために保持され、コントローラーは保留中の移行を報告します。

`node reconcile` は、`--restore` が指定されない限り読み取り専用です。元のタイムスタンプ、値、および正規化されたラベルを使用して、保持されているソースサンプルを PostgreSQL と比較します。一致するサンプルは再利用され、欠落しているサンプルは Titan の永続ストレージトランザクションを通じて復元されます。ソースは、そのコミットが完了した後にのみ証明を受け入れます。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` のデフォルトは `1` で、`1..2000` を受け付けます。1 ページには最大 256 エントリおよび 2 MiB が含まれます。JSON 出力には件数、未解決のソース行、および `continuation` オブジェクトが含まれます。その `after`、`through`、`epoch` を再開するには、`--after`、`--through`、`--epoch` を使用します。確認応答に失敗した後は、同じカーソルで再試行してください。完了した修復を繰り返しても、新しいサンプルは作成されません。

ソースはリコンシリエーションプロトコルをサポートしている必要があります。未検証エントリがない古いノードは no-op として応答します。ギャップのある古いノードに対しては、互換性のあるアップデートまたはレビュー済みのメンテナンスワーカーを準備してください。このコマンドが SSH コードを暗黙的に実行することはありません。[履歴リコンシリエーション](./cluster.md#reconcile-historical-metric-receipts)を参照してください。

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

`--ssh-secret-stdin` を使用すると、対話型ターミナルにマスクされたプロンプトが表示されます。**Enter** でパスワードまたは鍵のパスフレーズを送信し、**Ctrl+C** でノードを変更せずにキャンセルします。パイプは EOF まで読み取られ、末尾の LF/CRLF は 1 つだけ削除されますが、スペースは保持されます。入力は 64 KiB に制限されています。シークレットをコマンドライン引数として渡すことはできません。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

`node update` では、`--ssh-auth` で明示的に変更しない限り、シークレットはそのノードに登録されている認証方式に属します。そのため、既存の鍵認証ノードは `--ssh-auth key` を繰り返し指定しなくても鍵のパスフレーズを受け取ります。

## Webapp（コンソール UI） {#webapp-console-ui}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron webapp build` | React + Vite バンドルをビルドします |
| `omnitron webapp start [-f]` | コンソールを起動し、自動起動を有効にします。`-f, --force` は、このインスタンスが所有するコンテナを明示的に置き換えます |
| `omnitron webapp stop` | このインスタンスのコンソールを停止し、自動起動を無効にします |
| `omnitron webapp status` | コンテナの状態と公開アドレスを読み取ります |
| `omnitron webapp open` | コンソールを開きます。必要に応じて自動起動設定を変更せずに一時的に起動します |

Omnitron 0.4.13 では、CLI とデーモンに対して単一のコンソールライフサイクルが提供されます。起動時には、稼働中のデーモンのローカル管理者ソケットと、設定されたポートおよび公開ポリシーが使用されます。ステータス確認と停止は Docker を独立して検査するため、バックエンドに障害が発生していてもコンソールを停止できます。レビュー済みのランタイムアップデートがアクティブな場合、そのレシートが終端状態に達するまでコンソールの変更は保留されます。これらのローカルライフサイクル操作には、ネイティブの macOS/Linux ロックが使用されます。

5 つのコマンドすべてがグローバルの `--json` をサポートしています。ビルド出力には `distPath` と `durationMs` が含まれ、ビルダーのサブプロセス出力がキャプチャされます。起動時は観測された `running`、`healthy`、`port`、`url`、`autoStart` を報告し、停止時は `stopped` と `autoStart` を報告します。`autoStart` が null の場合は、更新対象の保存済みデーモン設定が存在しなかったことを意味します。開く操作では、システムブラウザーランチャーの待機を行い、`browserOpened` と、先にコンソールを起動したかどうかを報告します。

ライフサイクルエラーでは、`outcome: "not-started"`（たとえば、デーモンが存在しない場合）、`"unknown"`（コンテナ操作が失敗し、部分的な変更が行われた可能性がある場合）、および `"applied"`（コンソール操作は完了したものの、システムブラウザーを開くなどの後続ステップが失敗した場合）が区別されます。`"applied"` という結果はロールバックではありません。再試行する前に `omnitron --json webapp status` を確認してください。


## ナレッジベース（MCP） {#knowledge-base-mcp}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron kb mcp` | AI アシスタント用の MCP stdio サーバーを起動します |
| `omnitron kb index [--full] [--watch]` | ナレッジベースのインデックスを再作成します |
| `omnitron kb status` | KB インデックスの健全性と統計情報を表示します |
| `omnitron kb query <question>` | KB に対してクエリをテストします |

## 終了コード {#exit-codes}

| コード | 意味 |
| ---- | ------- |
| `0`  | 成功 |
| `1`  | 一般的な失敗（RPC エラー、設定エラー、失敗したゲートまたはブロッカー） |
| `2`  | デーモンに到達不能、`JSON_OUTPUT_UNSUPPORTED`、`migrate verify` のチェックサム不一致、または `stack diagnose` / `release status` の証拠が不完全 |
| `3`  | 認可に失敗 |
| `130` | `Ctrl+C`（`SIGINT`）による中断 |

`--json` 出力と組み合わせることで、あらゆる CI パイプラインやエージェントパイプラインを制御するのに十分な情報が得られます。

## ヒント {#tips}

- **`omnitron --json status | jq ...`** — スクリプト可能な任意のチェックのために jq へパイプします。
- **`omnitron logs my-app -f --grep error`** — 注目するパターンに絞り込んでログを追跡します。
- **`omnitron exec my-app users findById '"u_42"'`** — 引数に引用符付きの JSON 文字列を使用している点にご注意ください。
- **`up` 前の `omnitron status`** — すでに実行中のものを確認することで、誤った二重起動を防げます。
- エージェントワークフローでは **`omnitron --json`** を使用してください — スタイル付きの出力は安定していないため、パースしないでください。

## リリース {#releases}

`omnitron release` は、プロジェクトおよびランタイムのコミットからアーティファクトをビルドし、検証します。ビルド、アテステーション、アーティファクトストアの転送、および保持コマンドについては、[リリースと検証](./releases.md)を参照してください。

`omnitron release status <project>` を使用すると、現在のスタック状態、ノードの到達可能性、およびアプリケーション数を、最後に記録されたデプロイと並べて確認できます。`--json` にも同じ証拠が含まれます。終了コード `2` は、現在のリリース ID が未報告である場合を含め、回答が不完全であることを示します。「何もデプロイされていない」として扱わないでください。`release list` と `show` はコントローラーのアーティファクトと監査履歴を説明するものであり、それらのアーティファクトが現在実行中であることを主張するものではありません。

`omnitron release status <project> --inspect-installed` は、各スタックの保持されているアーカイブ、ブートストラップ、および報告されたフレームワークビルドに対する明示的な読み取り専用の検査を追加します。アプリケーションを再起動したり、起動証拠を変更したりすることはありません。アーカイブの SHA-256 とバイト数によって一致するすべてのカタログリリースが識別され、変更、曖昧な一致、および利用できないノードバックエンドも引き続き可視化されます。JSON では、これらの結果は検証済みの起動レシートや監査履歴とは別に `installed` に保持されます。ブートストラップの一致は部分的な確認にすぎず、インストールまたはロードされたすべてのコードの証明にはなりません。この操作はビューアーが利用でき、ノード、アーカイブ、および時間の上限によって制限されます。

## その他の運用コマンド {#additional-operational-commands}

| コマンド | 動作と主なオプション |
| --- | --- |
| `omnitron stack account <project> <stack>` | リモートスタック上でプロジェクトのアカウントツールを実行します。`--username` でアカウントを作成して生成されたパスワードをボールトに保存し、`--show` と `--census` で状態を確認します。`--remove` にはアカウント ID が必要です。ロールモデルとツール実装はプロジェクト側が提供します。 |
| `omnitron stack maintenance <project> <stack> [action]` | デフォルトではゲートウェイのメンテナンスロックを読み取ります。`on --minutes 15` で期限付きロックを設定し、`off` で解除します。 |
| `omnitron remote restart <alias> <app>` | 登録済みのリモートデーモン上で指定したアプリケーションを再起動します。 |
| `omnitron fleet rollout import <runtimes...>` | コントローラーアカウント配下に封印済み Linux ビルドを登録します。同一のインポートではイミュータブルなカタログエントリが再利用されます。 |
| `omnitron fleet rollout builds` | カタログのコミット、アーキテクチャ、Node バージョン、ダイジェストを一覧表示します。`--json` に対応しています。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | バッチを保存して検証（qualification）を開始します。`--stage` は一致するカタログビルドを配布します。`--apply` は全ノードの検証完了後にプランを送信します。`--wait` は検証または有効化の完了を待機します。べき等な送信には `--request-id <uuid>` を使用してください。 |
| `omnitron fleet rollout apply <id>` | レビュー済みのマネージドバックエンド更新を計画された順序で開始します。 |
| `omnitron fleet rollout status [id]` | 保存されたプランと各サーバーの結果を読み取ります。進行を追跡するには `--wait` を使用してください。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 不確定な結果を現在のノードの証跡と照合して確認します（より新しい封印済みコミットに対して照合する場合は `--superseded-by` を使用してください）。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | リモートノードまたはローカル（`--local`）でリリースをまたいでイミュータブルな静的アセットプールを保持します。[イミュータブルな静的アセットプール](./releases.md#immutable-static-asset-pools)を参照してください。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | レガシーインフラストラクチャバインディングに対する双方向 Ed25519 + X25519 承認のためのローカル Unix ソケット管理（custodian）ワークフローです。[保持されたインフラストラクチャバインディング](./infrastructure.md#retained-infrastructure-bindings)を参照してください。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | ローカルにインストールされた Agent Studio プロバイダー CLI とアダプターの準備状況を検査します。 |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | ローカルのサブスクリプションアダプターをプロジェクトワークスペースまたはプランニングルームに接続します。[Agent Studio](./studio.md) を参照してください。 |
| `omnitron fleet upgrade [nodes...]` | 登録済みノード上に Omnitron をビルドしてインストールします。まずは `--dry-run` から始めてください。`--keep` で保持するバージョン数を制御します。作業ツリーに変更が残っている場合は `--allow-dirty` が必要です。 |
| `omnitron secret generate <key>` | 値を出力せずにボールトシークレットを生成します。`--bytes` は 16〜1024（デフォルト 32）、`--encoding` は base64、base64url、hex を指定できます。 |
| `omnitron secret copy <from> <to>` | 値を出力せずにボールトキー間で値をコピーします。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | ペアとなる RPC パスワードと bitcoind 認証値を生成します。`--user-key` と `--auth-key` が必要です。 |
| `omnitron infra inspect <project/stack>` | リモートホストのサービスを変更せずに検査します。繰り返し指定可能なオプションセレクター: `--unit`、`--path`、`--snap`、`--config`。認証情報を含む設定キーの取得は拒否されます。 |
| `omnitron audit` | コントロールプレーンの変更を新しい順に一覧表示します。`--action`、`--resource`、`--actor`、`--before` で絞り込めます。次ページの取得には `--before-id <entry-id>` を使用し、2 つのカーソルオプションは併用しないでください。`--limit` は 1〜500（デフォルト 50）を指定できます。 |

アカウントのクリーンアップモードはプロジェクト側のツールに属します。`--leftovers` で全数調査（census）を実行し、`--leftovers rehearse` でロールバックされるトランザクション内での削除をプレビューし、`--leftovers apply` でコミット済みの削除を要求します。クリーンアップを適用する前に、調査結果とプロジェクトポリシーを確認してください。

フリートプランのレシートには各ターゲットの `backupOperations` が公開されます。プランを適用する前に、CLI と Console にそれらの ID、リビジョン、リソースが表示されます。完了済みのアーカイブは引き続き利用可能です。終了した試行はキャンセルする必要はありませんが、変更された試行や新しく進行中の試行がある場合は再レビューが必要です。自動ロールバックには、プラン作成後に開始されたバックアップをキャンセルする権限はありません。

## フリート復旧とホスト Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` は、選択したノードに対し、レシートからバンドルの有効化を復旧するよう要求します。該当する操作によって生成されたレシートを使用してください。復旧は新規リリースや任意のファイルをデプロイするためのコマンドではありません。

`omnitron infra ingress` はアプリケーションスタックとは独立してホスト所有の Ingress を管理します。マニフェスト駆動の操作ではコンペア・アンド・スワップ（CAS）チェックに `expectedGeneration` を使用するため、古いプランによって新しいオーナー状態が上書きされることはありません:

- `omnitron --json infra ingress configure <host.json>` — 一度限りのイミュータブルなホストプロキシセットアップ
- `omnitron --json infra ingress status` — 設定済みおよび観測済みの世代（generation）、`ownerRevisions`、`recoveryPending` の読み取り
- `omnitron --json infra ingress check <manifest.json>` — 読み取り専用のアドミッションチェック（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — イミュータブルなステージングと実際の `nginx -t` の実行（`nativeConfigValidated: true`、`ownerRevision` を返却）
- `omnitron --json infra ingress apply <manifest.json>` — アトミックなシンボリックリンク公開とループバック確認（`preparedOwnerRevision` および初期のレガシー `takeover` に対応）
- `omnitron --json infra ingress remove <manifest.json>` — 1 つの `(project, stack, app)` オーナーを削除
- `omnitron --json infra ingress restore <manifest.json>` — `fromGeneration`、`expectedGeneration`、`expectedOwnerRevision` を使用して 1 つのオーナーをロールバック
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 他のテナントが参加する前に、シーケンス 1 の初期レガシーオリジン引き継ぎをロールバック
- `omnitron --json infra ingress recover` — 中断された公開または引き継ぎ（takeover）ジャーナルを整合・復旧

マニフェストスキーマと引き継ぎの前提条件については、[ホスト所有のパブリック Ingress](./infrastructure.md#host-owned-public-ingress) を参照してください。

制御されたメンテナンスウィンドウを実施する場合は、オーナーのドメイン、TLS、予約済みポートを保持したまま、各ルートのロケーションに `[{ "path": "/", "deny": 503 }]` を使用してください。サービスや静的マウントを変更する前に、検証（validate）と適用（apply）を行います。HTTPS は `503`、`Retry-After: 60`、`Cache-Control: no-store` を返し、他のオーナーのルートは維持されます。`infra ingress restore` に備えて、以前の世代とメンテナンス時のオーナーリビジョンを保持してください。プライベートな準備完了チェックが通った後にのみトラフィックを開放してください。Ingress の復元で変更されるのはルーティングのみであり、アプリケーションプロセスやデータは変更されません。メンテナンス状態は、明示的な公開または復元が行われるまでデーモンの再起動をまたいで維持されます。

## Console アクセスと対話型 SSH {#console-access-and-interactive-ssh}

`omnitron access` と `omnitron terminal` は Console と同じサービスおよびポリシーを使用します。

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

パスワード入力、アカウントのページネーション、アトミックなロール変更については [Console アクセス](./access.md) を参照してください。独立して検証されたホストピン留め、セッション所有権、`Ctrl+]` による切断については [SSH ワークスペース](./terminal.md) を参照してください。

| コマンド | 結果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | オフラインのコミッショニングホスト上で、レビュー済みの登録（enrollment）に署名します。公開署名済み登録ファイルを書き出すには `--key-file` と `--output` を指定してください。[オーナー復旧](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 実行中のデーモンにおける有効な RPC 権限 |
| `omnitron access users` | 継続カーソル付きの安全なアカウントディレクトリ |
| `omnitron access create` | 非表示プロンプトまたは標準入力から読み取ったパスワードでアカウントを作成 |
| `omnitron access role` | コンペア・アンド・スワップによるロール変更とセッション失効 |
| `omnitron access revoke` | アカウントのセッションを失効 |
| `omnitron node ssh-key` | ホストフィンガープリントの検査または明示的な信頼設定 |
| `omnitron node ssh` | Xec を介した対話型シェル |
| `omnitron terminal list` | この呼び出し元が所有するセッションの一覧表示 |
| `omnitron terminal close` | 所有するターミナルの終了 |

## ファイルワークスペース {#file-workspace}

`omnitron files` は監査対応済みの Console ファイルサービスを共有しています。コマンドには `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish`、`upload-abort` があります。すべて `--json` に対応しており、検証付きの変更操作には観測済みの `--version` を使用します。単一ディレクトリに対しては、`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` でアーカイブファイルまたは復元されたフォルダーを明示的に選択でき、`archive-formats --node <source> --to-node <destination>` でノードペアをプローブできます。フラグ、使用例、所有権、制限、復旧については [ファイルワークスペース](./files.md) を参照してください。

スタックの stop/status JSON には、ノードごとの確認状態を持つ永続的な `stopOperation` が含まれます。応答が失われた場合は未確認とみなされ、必要なすべてのノードが停止を確認するまで CLI は失敗として終了します。リトライ、既存の割り当てバインディング、アップグレードの前提条件については [確認付きスタック停止](./projects.md#confirmed-stack-stops) を参照してください。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — 各コンポーネントの役割
- [デーモン](./daemon.md) — `up` / `down` の実際の動作
- [サービスリファレンス](./services-reference.md) — 各 CLI コマンドが対象とする RPC サーフェス
- [Console](./console.md) — 同等の GUI インターフェース
