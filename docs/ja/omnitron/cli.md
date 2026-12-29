---
sidebar_position: 3
id: "ja/omnitron/cli"
slug: "/ja/docs/omnitron/cli"
title: "CLI リファレンス"
description: "タスク別にコマンドを検索し、レビューで何が承認されるかを確認し、対応するオペレーターガイドを見つけます。"
locale: "ja"
canonicalId: "omnitron/cli"
canonicalSha256: "39aace3766add286"
---

# CLI リファレンス {#cli-reference}

`omnitron <command>` は単一のバイナリです。管理コマンドは `~/.omnitron/daemon.sock` を介して Netron RPC を使用します。ローカルのビルド、設定、マイグレーションコマンドは CLI プロセス内で実行され、アプリケーションのマイグレーションはデーモンが起動していなくても実行できます。

ご使用の環境で利用可能なオプションを確認するには `omnitron <group> <command> --help` を実行してください。このページは [API インデックスのソースリビジョン](../reference/api-index.mdx) に準拠しています。一部のコマンドには、公開済みパッケージに含まれるものより新しいコントローラーが必要です。

## 実行中のノードを確認する {#check-a-running-node}

まずは読み取り専用のチェックから始めます。`edge` はリストにある名前で置き換えてください。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 確認したいこと | 確認場所 |
| --- | --- |
| どのコードがリクエストを発行したか？ | CLI バージョンは、リモートリクエストであってもコマンドを実行しているマシンに属します。 |
| ノード全体が更新されたか？ | 各 backend、owner、guardian 行のパッケージと Git コミットを比較します。backend のハンドオフにより、他のロールが以前のビルドのまま残ることがあります。 |
| 観測結果は最新か？ | プロセス状態を解釈する前に、**Owner RPC**、観測経過時間（age）、および owner エポックを確認してください。 |
| 実行中のアプリに PID がないのはなぜか？ | 1 つのグループに複数のプロセスが含まれる場合があります。ターミナルを広げて、インデントされたプロセス行の名前、状態、PID を確認してください。ダッシュ（`-`）は、その行に PID が指定されていないことを意味します。 |
| アプリはリクエストを処理できる状態か？ | ヘルスおよびリリースの確認には `omnitron stack status <project> <stack>` を使用してください。オンラインのプロセスであっても、依存関係を待機している場合があります。 |

古いピアではバージョンや子プロセスが省略されることがあります。`not reported` は証拠が欠落しているものとして扱ってください。自動化の場合は、`omnitron --json remote status edge` をリクエストし、返されたロールとアプリケーション世代を確認してください。

## 1 つのスタックを調査する {#inspect-one-stack}

質問を選択し、`omnitron stack list` から取得した名前を入力してください。このビルダーは読み取り専用コマンドのみを整形します。入力した名前はブラウザー内にとどまります。生成されたコマンドは、対象のコントローラーに対してご自身で実行してください。

<StackInspection hydrate="visible" locale="ja" />

たとえば、スナップショットから始めて、同じプロセスに対する健全な観測が 2 回行われるまで待機します。`reports` と `dev` は、ご使用のプロジェクトとスタックに変更してください。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**なぜ 2 回待機するのですか？** 観測の間に代替プロセスがオンラインになる可能性があるためです。CLI は、リリース、起動、インフラストラクチャの証拠とともに、各プロセスの世代、PID、再起動回数をチェックします。識別情報が変化すると、新しい観測ペアが開始されます。タイムアウトした場合、スタックは変更されずにそのまま残ります。

前提条件が不足している場合は、起動を決定する前に[計画されている変更を確認](#stack-management)してください。リモート転送の場合は、操作を[デプロイ記録](#trace-a-deployment)と比較してください。[Console で同じスコープを確認](./console.md#workspace-and-stack-scope)することもできます。

## グローバルオプション {#global-options}

| オプション / 環境変数 | 効果 |
| --- | --- |
| `--json` / `OMNITRON_OUTPUT=json` | 機械可読な JSON 出力。スピナーや装飾を抑制します |
| `--version` | CLI バージョンを表示します |
| `--help` | コマンドごとのヘルプを表示します |

`--json` をサポートするコマンドは、stdout に 1 つの `{ "ok": true, "data": ... }` 結果を返します。エラーの場合は stderr に `{ "ok": false, "error": ... }` を出力します。機械出力は明示的なアクション契約です。非対応コマンドは**アクションの読み込みや実行の前に**このフラグを拒否し、終了コード `2`、コード `JSON_OUTPUT_UNSUPPORTED`、および `outcome: "not-started"` を返します。操作を実行してから出力形式についてエラーを出すことはありません。これは `OMNITRON_OUTPUT=json`、ネストされたコマンド、およびエイリアスにも適用されます。

JSON 対応と宣言されたコマンドが結果を返さずに終了した場合、`JSON_OUTPUT_CONTRACT_VIOLATION` と `outcome: "unknown"` が報告されます。操作は完了している可能性があるため、再試行する前に状態を確認してください。有限コマンドは出力を検証し、終了前に stdout と stderr をフラッシュするため、別のプロセスへパイプした際も大規模なログエクスポートが欠損なく完了します。JSON 結果と終了ステータスの両方を確認してください。

## コマンドインデックス {#command-index}

| グループ | コマンド |
| ----- | -------- |
| **デーモンライフサイクル** | `up`, `down`, `ping`, `kill` |
| **バックエンドのインストールと置き換え** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **ローカルランタイムの更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **OS スーパービジョン** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
| **コントローラーのビルドとリリース** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **リリースアドミッション** | `stack check-release <project> <stack> <id>` |
| **開発 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **プロジェクト** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **トポロジ** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **スタック** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **アプリのライフサイクルと監視** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **情報とシステム** | `list`（エイリアス `ls`）, `status`, `config`, `init`, `system`, `audit` |
| **モニタリング** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **スケーリング** | `scale` |
| **診断** | `doctor`, `inspect`, `exec`, `env` |
| **データベーススキーマ** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **リモート** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **フリート** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [Linux システム配信](./cluster.md#linux-system-delivery), [ゲートウェイステージング](./releases.md#prepare-gateway) |
| **クラスター** | `cluster status`, `cluster step-down` |
| **シークレット** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **デプロイ** | `deploy [project]`, `deploy build` |
| **インフラストラクチャと Ingress** | `infra up`, `infra down`, `infra status`（`ps`）, `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **パイプライン** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **バックアップ** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **ノード** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **アクセスとファイル** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH と Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **ナレッジベース** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## トポロジワークスペース {#topology-workspace}

`omnitron topology refresh <project> [stack]` は、アプリケーションを起動せずにブートストラップ依存関係の宣言をプライベート SQLite に明示的に取得します。このコマンドには admin 権限が必要で、上限付きの独立したリーダープロセスを使用し、最後に成功したメタデータを保持したままアプリケーション単位の失敗を返します。グラフの読み取りは引き続き viewer にも利用可能です。アプリケーションや依存関係のリビルド後に更新し、`project topology` または `topology show` でソース／取得時刻およびカバレッジの警告を確認してください。

独立して所有されるローカルスタック向けに準備された候補の宣言を読み取るには、`omnitron topology refresh <project> <stack> --release <id>` を使用します。管理者は前のリリースが実行中の間にこれらを取得できます。[ローカルリリースの準備](./releases.md#pin-a-local-stack)を参照してください。

`omnitron topology show <project> <stack>` は設定済み（configured）、希望（desired）、および観測済み（observed）の配置を読み取ります。`export` はポータブルな JSON を書き出し、`draft <project> <stack> <file>` はリビジョン保護されたドラフトを保存し、`plan` はそれを検証し、`apply <project> <stack> <plan-id>` はそのターゲットを受理します。受理しても実行可能な設定は変更されず、マイグレーションも実行されません。[トポロジのレビュー、権限、および制限](./topology.md)を参照してください。

## データベースマイグレーション {#database-migrations}

`omnitron migrate [status|verify|up|down]` はデフォルトで `omnitron.migrations.ts` を使用します。`--config` は設定ファイルを選択し、`--daemon` はデーモンデータベースを明示的に選択します。`up --dry-run` はプレビューを実行し、`up --to NAME` はプレフィックスを選択し、`down --steps N` はサフィックスをロールバックします。`verify` は、整合性が不明または不一致の場合に終了コード 2 で終了します。直接の `up` および `down` にはスタンドアロンインストールが必要です。クラスター化されたコントローラーのスキーマ変更には、レビュー済みのバックエンドスキーマワークフローを使用してください。[マイグレーションの設定とリカバリ](./migrations.md)を参照してください。

## バックエンドの置換 {#backend-replacement}

`backend status --json` は、実行中のデーモンが常駐実行（resident execution）をサポートしているかどうかを報告します。`backend upgrade <sealed-dist> --check` は、候補およびロールバック用アーティファクトを検証します。`--check` を指定しない場合、常駐モードのバックエンドのみを置換します。`backend abort <checkpoint>` は、廃止（retirement）前に準備をキャンセルします。`backend recover <checkpoint>` は無関係な稼働中バックエンドへの割り込みを拒否しますが、起動時選択の公開が中断された場合に検証済みの後継を調停（reconcile）できます。公開バックエンド API が利用できない状態で中断されたアクティベーションを読み取り専用で検査するには、`--check`（`omnitron --json backend recover <checkpoint> --check`）を指定してください。`--check` は制御権の付与、レシートの書き込み、またはバックエンドの起動を一切行いません。復元された準備済みソースが準備完了証明書を公開した後に `unconfirmed` 保留状態で終了したマネージド macOS ユーザーインストールの場合は、`omnitron --json backend recover --certified-source --check` を実行して認定レコードを検査し、`omnitron --json backend recover --certified-source --review <sha256>` を実行して同一リリース継続を承認してください（チェックポイント引数やその他のリカバリフラグとは組み合わせないでください）。位置指定のチェックポイント引数と `--review` を同時に渡すと拒否されるため、検査によって誤ってリカバリが実行されることはありません。

`omnitron backend install <sealed-runtime>` は、検証済みリリースをアクティベートせずに永続ストレージへコピーします。`omnitron backend installation --json` は、起動時選択と未完了のアクティベーションを報告します。`omnitron backend select <sha256>` は、バックエンドと実行オーナーが停止している間のみ、インストール済みリリースを選択します。稼働中のインストールでは `backend upgrade` を使用します。これは準備完了後に選択をコミットし、ロールバックを保持します。安定したランチャーは `$OMNITRON_HOME/runtime/bin/omnitron` です。

ランチャーは選択された CLI に追従しつつ、リカバリ用の独立した管理ブートストラップを保持します。以前の更新でランチャーが古いリリースに残された場合は、現在の CLI で `omnitron backend launcher --json` を実行してください。これにより、選択されたインストール済みランタイムが検証され、インストールロックの下でランチャーがアトミックに更新されます。別のバックエンドを選択したり、サービスやアプリケーションを再起動したりすることはなく、未完了のアクティベーションがある場合は拒否されます。通常のヘルプやバージョン呼び出しでは、完全なバックエンドアーティファクトのアドミッションを繰り返すことなくプライベート選択を読み取ります。バックエンドの起動と遷移では、引き続き封印されたランタイム全体の検証が行われます。

オーナーの再起動をスケジュールする前に、候補をインストールしてから、その CLI をインスタンスに対して実行してください。

```sh
omnitron --json backend select <installed-sha256> --check
```

結果は、現在のリリース、提案されたリリース、およびマイグレーション範囲を示します。このチェックはアプリケーションがオンラインの間も実行できます。選択では、バックエンドとオーナーが停止した後、インストールロックの下でこれらのチェックが再度実行されます。クラスターコーディネーションが無効化された独立監視下のワーカーは、両リリース間で完全な SQLite マイグレーションレジストリを比較します。コントローラー、登録済みワーカー、および証明されたマネージドロールを持たないインストールは、両方のレジストリを比較します。ワーカーのマイグレーションに変更がある場合は、別途データ遷移が必要です。コールド選択チェックの成功は、稼働中オーナーとの互換性を証明するものではありません。その判断には `backend upgrade --check` を使用してください。

ウォームバックエンドレビューには、コントローラーとガーディアンで `backendHandoffReviewProtocol: 1` が必要です。`backend upgrade <sealed-dist> --check --json` は、レビューされたコントローラー、構成ダイジェスト、および正確なバックアップ試行を報告します。適用時は、ジャーナルリビジョンを通じてそれらの所有された試行のみをキャンセルできます。候補は廃止前に凍結されたチェックポイントを引き続き検証します。レビューはリカバリ証明書を公開しません。不明な結果や新しいバックアップ試行がある場合は遷移がブロックされます。スタンドアロンアップグレードではそのコマンド内で新規アドミッションを取得します。個別の `--check` は検査であり、永続的な承認ではありません。フリートおよび local-sync プランは、呼び出し間でレビュー済み権限を保持します。

サポートされている独立サービスでは、`omnitron backend guardian prepare <sealed-runtime>` がプライベート遷移プランを記録します。`omnitron backend guardian apply <plan>` は、実行オーナーとアプリケーションプロセスを保持したまま、プランを適用または再開します。既存のバックエンドリリースは、更新されたガーディアンの下で復元されます。

`omnitron backend schema prepare <sealed-runtime>` は、マスターデータベースを読み取り、明示的にレビューされた互換性のある追加操作に対するプランを保存します。`omnitron backend schema apply <plan>` は、共有マイグレーションロックの下でプランを適用または再開します。ロールバック後、`prepare <sealed-runtime> --from-plan <applied-plan>` は、元のランタイムと正確なデータベース履歴を確認した上で、同じ適用済み拡張を修正済みの候補にバインドします。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` では、これら 2 つの封印済みリリース間でのアップグレードまたはロールバックに、その正確な適用済みプランが必要です。レガシーブリッジ、変更された定義、外部データベース、およびローカルノードのスキーマ遷移は拒否されます。

**Omnitron 0.4.13 以降:** `backend select <installed-sha256> --schema-plan <applied-plan>` は、すでに適用済みのマスター拡張の後にコールド選択を許可します。このコマンドは、プライベートに公開されたレシート、元の封印済みリリース、実際のデータベース、および完全なマイグレーション履歴を検証します。後続の候補は、プランのターゲットと完全に同一のマスターおよびノードマイグレーションツリーを持っている必要があります。このコマンドはデータベースを検査するだけであり、マイグレーションの適用や新しい拡張の承認は行いません。実際の選択には、引き続きバックエンドとオーナーが停止している必要があります。`--check` は通常のインフラストラクチャレビューも実行し、別の操作が未解決のままである場合は拒否することがあります。

`backend upgrade --check` には候補の CLI を使用してください。これにより、ドレインまたは委任の前に、オーナーが宣言したライフサイクルコントラクトがチェックされます。互換性のないオーナーには、計画的なオーナー遷移が必要です。バックエンドがそれらを報告する場合、`backend status --json` には `execution.ownerCapabilities` が含まれます。

### 実行オーナーのクラッシュ後のリカバリ {#recover-after-an-execution-owner-crash}

オーナーが異常終了すると、アプリケーションプロセスが生存したまま残ることがあります。新しいオーナーはそれらのネイティブプロセスハンドルを引き継ぐことができず、通常の起動では同一ブートの異常終了レシートが拒否されます。生存しているアプリケーションを停止する前に、クラッシュの証跡を保存し、ノード固有のドレインとロールバックを準備してください。

launchd を使用する macOS、または systemd システムサービスを使用する Linux では、`omnitron backend owner-reconcile prepare <worker-pids>` がプライベートリカバリプランを封印します。記録されたすべてのクラッシュ前のアプリケーション、ワーカー、および子孫 PID をカンマ区切りリストとして指定してください（非 Node プロセスも含みます）。このプランは、プロセスのライフタイム、ホストのブート、構成済みサービス、コントローラージャーナル、および異常終了オーナーレシートをバインドします。Linux では構成済みの cgroup も記録され、macOS では launchd ドメイン、ネイティブブートセッション、観測された子孫、および保持されたプロセスグループが記録されます。このコマンドはプライベートなプラン／シールレコードのみを書き込み、SQLite を開いたり、サービスを停止したり、アプリケーションにシグナルを送信したりしません。変更されたプランやレガシーの未封印プランには、新しい準備が必要です。

別途承認されたドレインの後、`omnitron backend owner-reconcile acknowledge <absolute-plan>` を実行するには、古いオーナー ID が終了していること、構成された両サービスが停止していること、観測された所有グループが空であること、記録されたすべてのライフタイムが消滅していること、および実行ソケットがカーネルに存在しないことが必要です。不明または不完全な観測、あるいは変更された構成、ジャーナル、ブートセッション、またはプランがある場合は、リカバリが拒否されます。古いことが証明されたオーナーソケットのみが削除されます。元の異常終了レシートはアーカイブされ、正常なシャットダウンを主張するように書き換えられることはありません。

macOS では、この証明は指定された ID、観測された子孫、および保持されたプロセスグループを対象とします。通常の launchd ユーザーには cgroup に相当する封じ込め機能がないため、そのコホートに一度も記録されずにすでにデタッチおよび再親化（reparented）されたプロセスを確実に発見することはできません。独立して記録された子孫を含め、ドレインを監査してください。空のプロセス名検索を証跡として扱わないでください。ネイティブの `ps`、`launchctl`、`sysctl`、および `lsof` による観測はすべて成功する必要があります。

macOS のブートフェンスには、プロセスライフタイム検査と共有される `kern.bootsessionuuid` が使用されます。従来の `kern.boottime` テキストは同じカーネルが稼働し続けていてもドリフトすることがあるため、タイムスタンプの変更だけでは再起動の証明にはなりません。ダーティなレガシーレシートは、そのテキストが異なっていても明示的な調停（reconciliation）が必要です。新しいプランは、元の完全なレシートとそのハッシュを保持しつつ、現在の UUID をバインドします。boot-time テキストに基づく古いプランは再度準備する必要があります。真にクリーンなレガシーレシートは、引き続き通常の起動対象となります。レガシーまたは不正な形式のログライター ID は、その PID が生存している間は `unconfirmed` のままとなります。診断情報でその不確実性が説明され、ネイティブの終了が確立された後にのみリカバリが進行します。

互換性のある置換オーナーは、アプリケーションを起動する前に、カーネルロックの下で承認を 1 回だけ消費します。Linux は `flock` を使用し、macOS はネイティブの `lockf` を使用します。Node はヘルパーの終了後もロックされたファイル記述子を保持し、プロセスの終了時にロックファイルの削除や古い PID への依存なしに解放されます。永続的な消費レコードにより、最終的な承認の公開が失敗した場合のリプレイも防止されます。これらのプライベートレコードは偶発的な競合や中断されたリカバリから保護するものであり、同じファイルシステム UID を持つ別のプロセスに対する証明ではありません。

起動に失敗した場合は、新しいプランと新しいネイティブ証跡が必要です。このリカバリコントラクトを持たない古いランタイムは、置換されたオーナーが真にクリーンなシャットダウンを完了した後にのみ復元できます。別のオーナーのクラッシュ後に無条件で古いバイナリへロールバックできると保証しないでください。孤立プロセスの自動引き継ぎは実装されていません。

[要件、最初の遷移、およびリカバリ](./backend-handoff.md)を参照してください。

## ローカルランタイムの更新 {#local-runtime-updates}

`omnitron runtime` はネイティブアーティファクトの検証を担当します。`omnitron runtime update` は、ローカルスーパービジョン、Console、および記録されたスタックのレビュー済み移行を担当します。

| コマンド | 結果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 候補を実行せずに、シールされたファイル、リンク、実行ビット、およびホスト互換性を検証します |
| `omnitron runtime update prepare <runtime>` | 検証済み候補をインストールし、現在のインストール、スタック選択、インフラストラクチャ、およびリカバリプランを記録します |
| `omnitron runtime update apply <digest>` | その正確な SHA-256 プランを再確認し、一度だけ適用します |
| `omnitron runtime update status [digest]` | 永続レシートをオフラインで読み取ります。ダイジェストを指定すると、インストール済みの候補も確認します。 |
| `omnitron runtime update reconcile <digest>` | 操作の停止、開始、または再実行を行わずに、完全に観測された稼働中の候補を受け入れます |
| `omnitron runtime update recover <digest>` | シャットダウン前に中断されたアドミッションを解放するか、プロセス移行後に以前のインストールを復元して検査します |
| `omnitron runtime update reserve <directory>` | ビルド前にローカルクリーンアップロック下で一時ビルドワークスペースを登録します |
| `omnitron runtime update discard <directory>` | 不要になった登録済み一時ビルドワークスペースを解放して削除します |

`omnitron --json runtime update` の実行中に stderr へ改行区切りの進捗イベントを出力するには、`OMNITRON_UPDATE_PROGRESS=1` を設定します。クリーンな Omnitron チェックアウトで開発スコープが変更されていない場合、`pnpm exec xec update local-auto --status` で現在のレシートを検査し、`pnpm exec xec update local-auto --commit <SHA> [--dry-run]` で `local-sync` を通じて次の適格なコミットをプレビューまたは適用します。

ローカル更新中の進捗を確認するには、`omnitron runtime update status` を実行します。エージェントは、デーモンが停止している間や候補が利用できない間でも、`omnitron --json runtime update status --journal` を使用してレシートを読み取ることができます。`receipt.phaseEnteredAt` には、アップデータが各フェーズに最初に入った時刻が記録されます。検証済みの実行可能パスを取得するには、`omnitron --json runtime update status <digest>` をリクエストしてください。

クリーンな Omnitron チェックアウトから Xec を実行して、更新を準備します。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

適用する前に、返されたスコープ、準備状態（readiness）の条件、およびリカバリの制約を確認してください。`pnpm exec xec update local-sync --review <digest>` は移行を実行し、一覧にあるアプリケーションを再起動する場合があります。応答が中断された場合は `pnpm exec xec update local-sync --status` を検査してください。不確実な操作を繰り返さないでください。候補がすでにレビュー済みの状態を提供している場合は、`pnpm exec xec update local-sync --review <digest> --reconcile` を使用します。復元には `pnpm exec xec update local-sync --review <digest> --rollback` を使用します。キャッシュディレクトリは現在のユーザー専用である必要があります。Xec は、同一のコミットおよびネイティブ Node プロデューサーに対して検証済みランタイムを再利用します。変更されたチェックアウトでは新しい準備が必要です。開発チェックアウトでは、その正確なコミット、プラットフォーム、アーキテクチャ、および Node バージョンに対応する完了済みのローカルリリースビルドも検出します。バイト列は使用前にローカルで検証され、再ビルド、アーカイブコピー、または CI リクエストは行われません。選択されたアーティファクトが無効な場合は、別のビルドへ暗黙的にフォールバックするのではなく、検証に失敗します。準備の段階ではランタイムは有効化されません。

**Omnitron 0.4.13 以降:** ホストの準備は、検証済みターゲットのプロセスローカルなファイルシステム証明を保持します。再利用時には、同じ内容を再読み込みすることなく、すべてのエントリの識別情報、パーミッション、所有権、および変更時刻が確認されます。ファイル、リンク、またはマニフェストが変更されると、その証明は無効になり、古いバイト列を復元しても復活させることはできません。新しいプロセスまたは別のコピーは独立して検証を行います。シリアライズされたパスと SHA-256 だけでは、検証をスキップする根拠にはなりません。

パッケージングでは最大 4 つの独立したパッケージをまとめてコピーします。インストールでは最大 16 個の通常ファイルをまとめてフラッシュし、その後、子孫の後にディレクトリをフラッシュします。各フェーズは失敗を返す前に受け付けた I/O の完了を待機し、インストールは検証と永続化が成功した後にのみ公開（パブリッシュ）します。これらの上限により、バックアップ、ライブ状態、またはロールバックのアドミッションを変更することなく直列処理を削減できます。

`1ffcb13c` を含む Omnitron リポジトリビルドでは、シールされたランタイムがインストールされるとすぐに `local-stage` がインストールレシートを返します。`local-sync` はレビュー用に準備されたプランを返します。一時ビルドディレクトリは別のプロセスが回収します。クリーンアップを検査する際は、同じ `OMNITRON_DEV_CACHE` を維持してください。

登録済みの各ワークスペース、最後の削除試行、およびエラーを確認するには、`pnpm exec xec update local-cleanup --status` を実行します。中断後に再開するには、`pnpm exec xec update local-cleanup` を実行します。ワーカーは削除前にディレクトリの識別情報とビルドロックを確認します。インストール済みのランタイムと更新レシートは、クリーンアップ中も引き続き利用可能です。

準備は実行中の作業に対して読み取り専用です。そのプランでは、更新の適用によってキャンセルされる可能性のある、ローカルで所有されている正確なバックアップ試行が指定されます。リストア、結果不明の操作、およびローカル所有権が確認されていない操作は引き続きアドミッションをブロックし、キャンセル成功として扱われることはありません。

準備されたアプリケーションのヘルス状態は、最終検証を通じて受け入れの下限として維持されます。`apply` 時、アドミッションやプロセス変更の前にヘルス状態の悪化は拒否され、レビュー済みプランがより弱いベースラインに置き換えられることはありません。改善のみであればダイジェストは保持されます。アプリケーション世代、設定、ロール、インフラストラクチャを含むその他の変更には、引き続き既存のチェックが必要です。コールドスタートのインフラストラクチャプレビューは、保持されているプロジェクトチェックアウトのゲートウェイ世代を検証し、拒否に対して型付きの `issue` コード（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、`peer-unverified`、`peer-unhealthy`）を付与するため、異常または未検証のピアサービスはゲートウェイ自体とは区別して報告されます。これによりワーカーのローテーションが以前のプランと互換性を持つようになるわけではありません。[実装および有効化の境界](./backend-handoff.md#choose-the-update-mechanism)を参照してください。

プライベート再起動スナップショットは完全な整合性ダイジェストを保持します。再起動インテントの比較ではプロジェクトの `loadedAt` タイムスタンプのみが除外されるため、同一の定義を再読み込みしてもプランは無効になりません。設定、起動順序、環境、リリース選択、およびオーナー/インベントリ識別子は引き続き拘束されます。

最終受け入れでは、ロール、アプリケーション、ヘルス、ソース監視、保持された起動定義、Console、およびネイティブコンテナを 1 つの 15 分間の期限内で観測します。明示的に保留中の起動または準備完了（readiness）の観測は、その制限時間内に確定できます。インテントの変更または外部所有権が検出された場合は即座に拒否されます。読み取りの欠損または観測の期限切れが発生した場合は、正常である可能性のある候補を自動的に退役させることなく `recovery-required` を記録します。レシートを検査して完全な稼働状態を照合（reconcile）するか、リカバリをリクエストしてください。どちらの操作も不確実な起動を繰り返すことはありません。

`af43c7e3` でビルドされた CLI は、期限切れとなった制限時間を `details.timeoutMs` に報告します。サブシステムが保留中の観測を提供した場合、`details.lastObservation` がそのステージ、理由、および報告された PID を特定します。オフラインで更新を検査した際には、`receipt.error` にも同じ理由が表示されます。`console` 観測は保留中の Console 公開を特定でき、`applications` 観測は新しいプロセス世代を待機しているアプリケーション名を特定できます。

レビュー済みダイジェストを適用すると、まず `draining` が記録されます。`d52ccdde` を含むビルドでは、`consolePublication` を持つプランが現在の Console とアプリケーションが稼働している間に新しい nginx コンテナを割り当てます。そのネイティブ ID、ポート、設定、およびマウントされたビルドはプランと一致している必要があります。レシートは、割り当ての開始時刻と終了時刻を `consoleAllocation.target` に記録します。古い Console がアドレスを解放すると、コントローラーはその同じコンテナを起動し、HTTP 経由でビルドスタンプを読み取ります。失われた Docker 応答は記録された ID と照合されます。

`d52ccdde` を実行している macOS インスタンスでは、元の nginx コンテナがまだ Console 名とポートを所有している間に launchd がサービスの停止を完了する場合があります。その場合、更新は `The canonical Console belongs to another allocation` を報告し、アプリケーションの起動を保留します。このビルドでは、同じエラーによってリカバリがブロックされることもあります。オペレーター支援によるリカバリをスケジュールする前に、`plan.consolePublication.containerId` 内の元の ID、割り当てレシート、および HTTP 経由で提供されているビルドを検査してください。稼働中の識別情報が確定するまで、既存のコンテナとその設定を保持してください。

`d1068168` でビルドされたコーディネーターは、スーパーバイズされたシャットダウン後にどのコンテナがパブリック名を保持しているかを検証します。選択されたコントローラーを起動する前に、レビュー済みの前任コンテナを完全な Docker ID で解放します。Docker が応答を失った場合、リカバリは同じ退役レシートを使用してその ID を観測します。パブリック名に別のコンテナが存在する場合は操作をブロックします。準備完了済みの割り当てを再確認しても、最初に準備完了となった時刻は保持されます。

アドミッション時、コントローラーは新しいバックアップを一時停止し、プランに記載されている未完了の試行をキャンセルできます。すでに完了した試行は再実行せずに観測されます。その後、コントローラーはいずれかのプロセスを停止する前に、新しいリカバリ証明書と変更されていない再起動インテントを要求します。新しいバックアップ試行または変更されたアクティブリビジョンがある場合は、新しいレビューが必要です。稼働中のコントローラーは、このアドミッション契約のために `runtimeRestartAdmissionProtocol: 1` をアドバタイズします。

この一時停止はバックエンドの置き換え後も維持されます。新しいコントローラーは、スケジュールを復元してバックアップ作用を受け入れる前に、同じネイティブ更新レシートを読み取ります。CLI 応答が失われた場合でも、`accepted`、`rolled-back`、または `aborted` が永続化された後に、保存されていたスケジュールが再開されます。保持されている間、単一のスコープ付きオブザーバーが 1 秒後にレシートを再確認します。未知のバックアップ要求をクリアしたり、オペレーターのスケジュールを書き換えたりすることはありません。`omnitron backup schedules` はこの一時停止を報告し、その JSON の `admission` フィールドには更新ダイジェスト/フェーズが含まれるか、根拠が欠落または無効な場合は `unconfirmed` の理由が含まれます。

シャットダウン前にアドミッションが失敗した場合、更新は自身の一時停止を解除して `aborted` を記録し、アプリケーションはロールバック再起動なしで続行します。解除確認応答が失われると、レシートに `draining` が残ります。そのフェーズをリカバリすると、アプリケーションを停止または復元することなく、同じプランのアドミッションのみが解除されます。`omnitron backend status` は引き続きすべてのアクティビティとリカバリブロッカーを報告します。

ロールバック先バックエンドも、すべてのスタックがすでに保存された正確なインフラストラクチャ保持レビューを持っている場合を除き、レビュー済みスタック起動をサポートしている必要があります。新しい候補をインストールしても、この機能は以前のランタイムには追加されません。古いインストールの場合は、まず `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` でバックエンドのみの移行を確認してください。その移行がレビューおよび有効化された後、再度 `local-sync` を準備します。バックエンドのみのステップではオーナーとアプリケーションが保持され、後続のローカルプランがその再起動をカバーし、オーナーのロールバック用にアップグレード済みバックエンドを保持します。スコープとリカバリ契約については、[バックエンドハンドオフ](./backend-handoff.md)を参照してください。

プログラムによる検証機能は、`@omnitron-dev/omnitron/runtime-artifact` から `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest`、または `runtimeDigestRecord` をインポートします。`inspectRuntimeArtifact` は、検証済みファイルシステムスナップショット（`RuntimeArtifact`）に対する `assertUnchanged()` チェックを返します。変更されたスナップショットは証明を無効化します。これは実行または有効化のための永続的な認可ではありません。

## デプロイを追跡する {#trace-a-deployment}

**Projects → Deployments** を開き、対象のスタックを選択します。リリース ID と受信先を追跡中の操作と照合します。転送の完了は配信が確認されたにすぎません。ウィンドウを閉じる前に、各世代の起動とヘルス状態を確認してください。

| ステージ | コマンドと証跡 |
| --- | --- |
| ビルド | `omnitron release plan-build <project> <stack>` は、選択した発行者と固定されたプロジェクトおよびフレームワークのコミットに対する Pipeline 定義を書き出します。保存する前に出力ファイルを確認してください。 |
| 検査 | `omnitron pipeline show <id>` は、環境変数の値を含め保存済みの定義を読み取ります。出力は非公開に保ってください。実行状態を確認するには `omnitron pipeline status <runId>` を使用します。 |
| リカバリコピーの検証 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` は、登録済みノード上の停止した PostgreSQL および MinIO のコピーを検証します。 |
| マイグレーションのリハーサル | `omnitron stack prepare-rehearsal <project> <stack> <release>` は、物理検証の実行を使用します。その後、`omnitron stack rehearse-migrations <project> <stack> <release>` が、そのプライベートコピー上でレビュー済みのアプリレジストリを実行します。 |
| 書き込み後の復帰テスト | `omnitron stack plan-recovery <project> <stack> <release>` は、復帰リリース、プローブコミット、および QA ノードにバインドされた定義を生成します。その QA ステップでは、固定された検証ツールと入力を使用して `omnitron pipeline qualify-recovery` を実行します。 |
| 受け入れ確認 | `omnitron stack check-release <project> <stack> <release>` は、ターゲットがこのリリースを受け入れるかどうかを報告します。何かを停止する前に、そのブロッカーを確認してください。 |

### 失われた応答を復旧する {#recover-a-lost-reply}

まず `omnitron pipeline reconcile <runId>` で元の実行を検査します。照合（reconciliation）はレシートを読み取ります。応答が欠落しているだけでは、受信側がすでに処理を実行したかどうかを判断できません。

- 選択されたリリースについて、`omnitron stack confirm-start <project> <stack>` で**実行中の世代を確認します**。元の `--release`、`--manifest` ダイジェスト、および `--node-id` を指定します。これにより、別のコピーを起動せずに実行中のアプリケーションを確認できます。
- 完全停止については、`omnitron stack confirm-stop <project> <stack>` で**元の操作を確認します**。レビュー済みの停止と一致するように `--operation`、`--source-node`、および `--source-host` を指定します。
- 中断されたローカル更新については、`omnitron runtime update resume-apps <digest> <project> <stack>` で前提条件の失敗後にスキップされたアプリケーションをプレビューします。`--review` を指定する前に、提案されたリストを確認してください。

### 中断されたインストールを検査する {#inspect-an-interrupted-installation}

中断されたパッシブステージについては、認定された検査ツールとともに `omnitron fleet rollout inspect-stage-fence <node>` を使用します。対応する Linux 管理者コマンドは `omnitron service inspect-stage-fence` です。`omnitron fleet rollout recover-stage-fence` またはそのローカル版である `omnitron service recover-stage-fence` を使用する前に、観測結果を保持し、ホストおよび再起動の証跡を確認してください。

`omnitron service recover-installation` は、停止したインストーラーとそのリースをレビューします。登録済みインスタンス上のレビュー済みリースのみを廃止してください。内部の `omnitron fleet retain-bundles` ステップはマネージドワークフローに属します。そのレシートは実行記録とともに保管してください。

## デーモンのライフサイクル {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

バックグラウンドでデーモンを起動します。現在の作業ディレクトリまたは任意の親ディレクトリにある `omnitron.config.ts` を自動検出します。

| オプション | 効果 |
| --- | --- |
| `-c, --config <path>` | `omnitron.config.ts` への明示的なパス |
| `-p, --project <name>` | 初期プロジェクト名（デフォルト: CWD から自動検出） |
| `-f, --foreground` | ターミナルまたはスーパーバイザーにアタッチしてデーモンを実行 |
| `--no-infra` | Docker インフラストラクチャのプロビジョニングをスキップ |
| `--no-watch` | デーモン全体でファイル監視を無効化 |
| `--master` | 初回実行時: クラスター内の master として構成 |
| `--slave [host:port]` | 初回実行時: slave として構成（master アドレスは任意） |
| `--webapp` / `--no-webapp` | コンソール UI の自動起動を切り替え |

フォアグラウンド起動では、制御は CLI の終了ハンドラーではなくデーモンのライフサイクルに返されます。プロセスは初期化後も RPC の提供を継続し、Titan がそのシャットダウンを処理します。デーモンがすでに実行中の場合、別の `up --foreground` はその状態を報告し、2 つ目のコントローラーを起動せずに終了します。

### `omnitron down` {#omnitron-down}

デーモンを停止します。このスタンドアロンインストールが所有するすべての管理対象プロジェクト、スタック、およびインフラストラクチャコンテナを正常に停止します。グローバルな `--json` をサポートしており、シャットダウンに失敗した場合やデーモンに到達できない場合は 0 以外の終了コードで終了します。

### `omnitron release preflight` {#omnitron-release-preflight}

ビルドツールの可用性、構成済みのビルダー容量、実行中およびキュー内のジョブ、ならびに共有ストアへの公開サポートを検査します。CI やパイプラインゲート向けに `--json` をサポートしています。

### `omnitron release builds [project]` {#omnitron-release-builds}

コントローラーのビルドジョブを一覧表示します。オプションで登録済みの 1 つの `[project]` に絞り込むことができます。エージェントや CI クライアント向けに `--json` をサポートしています。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

ゲート、進行状況、および最後のエラーを含め、ID で単一のビルドジョブを読み取ります。ジョブが完了状態になるまでフェーズの遷移を監視するには `--follow` を渡します。`--json` をサポートしています。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

他のプロジェクトが保持しているスロットに影響を与えることなく、キュー内または実行中の 1 つのビルドジョブを ID でキャンセルします。`--json` をサポートしています。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Console のデプロイダイアログと同じ読み取り専用メソッドを使用して、ローカルまたはリモートスタックに対するデプロイ受け入れ判定を読み取ります。`--json` をサポートしており、拒否された場合は 0 以外の終了コードで終了します。

| オプション | 効果 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: 同一の owner と保持されたコンテナ上でのアプリケーション再起動をレビューします |
| `--prepared <digest>` | 準備済みの正確な置換ソースを再確認します |
| `--recovery-release <id>` | マイグレーション後のスキーマでの書き込みに対して適格とされた復帰リリースをレビューします |
| `--recovery-run <uuid>` | リカバリリリース用のネイティブ適格性確認実行 ID |
| `--recovery-probe <commit>` | 適格とされたアプリケーションリカバリプローブの完全な Git コミット |
| `--first-write` | 追加型マイグレーション（additive migration）に対する監視対象アプリケーションと初回書き込み受け入れを検査します |
| `--verify-run <uuid>` | 初回書き込み検査中にネイティブの閉じられた物理コピーを再読み込みします |

### `omnitron ping` {#omnitron-ping}

デーモンがソケット上で応答するかどうかをプローブします。終了コード `0` は到達可能であることを意味し、0 以外はデーモンが停止しているか到達不能であることを意味します。`--json` をサポートしています。

### `omnitron kill` {#omnitron-kill}

`omnitron down` が応答しない場合に、ローカルのデーモンプロセスを強制終了します。アプリケーションの正常なドレインは行われないため、その後で実行中のプロセスと owner のレシートを検査してください。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

プラットフォームのプロセスをオペレーティングシステムに登録します。常駐（resident）モードでは、owner がアプリケーションの実行を維持し、独立した guardian がバックエンドを監視します。結合（coupled）モードでは、デーモンがアプリケーションプロセスも所有するため、デーモンに障害が発生するとアプリケーションが中断される可能性があります。OS による監視とアプリケーションの監視は別々の責務を持っています。

| コマンド | 効果 |
| --- | --- |
| `omnitron service install` | OS による監視を登録します。常駐モードでは停止済みのバックエンドと owner が必要です |
| `omnitron service install --prepare` | プロセスを停止せずに、独立した owner/バックエンドのサービス定義を準備します |
| `omnitron service install --prepare --owner-runtime <sha256>` | 選択された guardian/バックエンドとは別に、インストール済みの owner バージョンを準備します |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 専用の Linux サービスアカウントが、チェック済みの監視レコードを公開し、前のレコードを保持します。 |
| `omnitron service system-pair <action>` | ホスト管理者が専用の systemd ペアをレビュー、インストール、または起動します。インストールと起動には完全なレビューが必要です。 |
| `omnitron service uninstall` | 監視対象のデーモンを停止し、サービスを削除します |
| `omnitron service status` | OS が監視を行っているかどうか、およびその報告内容を表示します |

準備処理では、デフォルトで両方のロールが選択された sealed runtime に設定されます。`--owner-runtime` は、すでにインストールされ検証済みの別の owner を完全な SHA-256 で選択します。そのネイティブ実行ファイルと宣言されたケーパビリティは、選択されたバックエンドの要件を満たしている必要があります。レビュー済みのシャットダウンの後、同じ owner ハッシュ、選択されたバックエンドハッシュ、およびサービススコープでインストールしてください。別のインストール済みロールをレビューするには、停止中に `service install --prepare` を再度実行します。保存されたプランは、引き続き同一のインスタンス、実行ディレクトリ、スコープ、およびネイティブサービスに属している必要があり、現在のシェルには存在しないシークレットを含め、検証済みのプライベート環境はそのまま保持されます。保存されたレコードが無効な場合、準備は拒否されます。インストール処理はランタイム操作ロックの下で厳格なロール一致を強制し、停止済みのプロセスと休止状態のネイティブサービスを要求します。PID が欠落しているだけでは不十分です。サービスの停止、フォールバックの選択、または古い owner のケーパビリティの自動アップグレードは行いません。バックエンドのみの更新には `backend upgrade` を使用し、現在の owner を維持します。

| プラットフォーム | スコープ (`--scope user\|system`) | 書き込まれるファイル |
| --- | --- | --- |
| macOS | `user`（master のデフォルト） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（常駐モードでは + `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（常駐モードでは + `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（常駐モードでは + `omnitron-owner.service`） |
| Linux | `system`（slave のデフォルト） | `/etc/systemd/system/omnitron-daemon.service`（常駐モードでは + `omnitron-owner.service`） |

**再起動はクラッシュ時のみ行われる**ため、`up` と `down` の意味は変わりません。正常な `omnitron down` は 0 で終了し、停止したままになります。クラッシュや `SIGKILL` は異常終了となり、再起動されます（launchd では `KeepAlive={SuccessfulExit:false}`、systemd では `Restart=on-failure`）。サービスをインストールしても `down` が使えなくなるわけではありません。

結合モードでは、スーパーバイザーは `omnitron up` がフォークするのと同じ `daemon-entry.js` を実行します（2 つのランチャーで 1 つのデーモンコードパスを共有）。このエントリーポイントは単一インスタンス用の PID ガードを保持しているため、両者が同時にバインドされることはありません。

## 開発 SDK {#development-sdk}

Omnitron 0.4.9 から、ソースアプリケーションの起動または再起動時に、起動前に既存の esbuild コンテキストがリフレッシュされるようになりました。アプリケーションのソースファイルが変更されていなくても、修復されたパッケージインストールは再度解決されます。CLI と RPC はオンラインであることが確認されたアプリケーションに対してのみ成功を報告します。再試行する前に、失敗した起動や進行中の起動を確認してください。

| コマンド | 結果 |
| --- | --- |
| `omnitron sdk init` | コンシューマーワークスペースの pnpm フックと配布ロックファイルを準備します |
| `omnitron sdk dev [checkout]` | ローカル SDK を選択して監視します。`--stack <name>` で監視対象のローカルアプリケーションのリフレッシュを有効にし、`--reuse-only <digest>` で再ビルドせずに検証済みビルドを再利用します |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK をビルドし、レビュー済みのインフラストラクチャ上で停止中のローカル作業ツリーを起動して監視を継続します。単発実行するには `--no-watch` を追加します。 |
| `omnitron sdk status [--stack <name>]` | インポートを検証し、アクティブなソースを表示します。スタックを指定した場合は、その SDK 出力と現在のオーナー世代を記録されたリフレッシュレシートと比較します。グローバルオプション `--json` に対応しています。 |
| `omnitron sdk prepare [checkout] --check` | 次の開発用選択にリカバリスナップショットが必要かどうかを確認します。コンシューマーがサービス提供中の間にスナップショットを保持するには、`--check` を省略します。 |
| `omnitron sdk reconcile --stack <name> --check` | 記録された SDK 起動をオーナーと照合して検査します。承認された起動を確定するには、`--check` を省略します。 |
| `omnitron sdk adopt --stack <name> --check` | コンシューマーが停止している状態で、現在のファイルをレビューします。`--review <digest>` はレビュー済みの状態を受け入れ、以前の不確定な試行を履歴に保持します。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 明示的なロールバックアーティファクトを伴う、レビュー済みの固定レジストリ SDK 移行を復元または準備します |
| `omnitron sdk vendored` | コミットされた SDK アーカイブを復元し、そのロックファイルの整合性、インストールされたファイル、および推移的パッケージを検証します |
| `omnitron sdk recover [--stack <name>]` | 再ビルドや再インストールを行わずに、保持された SDK バイトデータと依存関係バインディングを復元します |

各コマンドは `--project-dir <path>` を受け付けます。開発者による選択はマシンローカルです。ウォッチャーは `sdk dev` のフォアグラウンドで実行され、選択を保存してもバックグラウンドウォッチャーは作成されません。そのコマンドを実行し続けるか、終了後に再開してください。

`recover` には、ファイル所有権が検証され、ソースアプリケーションが停止している保持された移行が必要です。`--stack` を指定すると、指定されたローカルスタックもチェックします。中断されたビルドまたはインストールの前に所有権が記録されていなかった無関係な編集や出力の上書きは拒否されます。リカバリはバイトデータとバインディングを復元しますが、アプリケーションを再起動したり、その準備完了を保証したりはしません。作業を再開する前に、`sdk status` とレビュー済みのスタック状態を確認してください。

Omnitron 0.4.9 から、`sdk status` は現在の Turbo ビルド入力、ネイティブ Node プロデューサー、および出力ダイジェストも検証します。これらが保存されたビルドチェックポイントと一致する場合にのみ、最新のビルドとして報告します。ソースや依存関係の変更、不完全なビルド、または古いチェックポイントがある場合は、`sdk dev` による再ビルドが必要です。検査コマンドがアプリケーションのインストール、ビルド、または再起動を行うことはありません。

確定済みのレジストリ SDK インストールを実行しているスタックの場合、`sdk status --stack` は、受け入れられた一連の `local-sync` ランタイムアップデートによって生成された新しいアプリケーション世代も検証します（リンクされた `registeredPath` がその物理 `root` に解決され、サービス提供中の世代、オーナー ID、保持された停止 ID、およびインベントリが prepare、admit、restore、accept の各段階で一致する場合に、`runtime update prepare` によって添付された読み取り専用の `registrySdk` ベースラインを使用します）。`registrySdk` は `sdk status --stack` 専用のベースライン証跡であり、インストールレシートを変更したり、SDK の選択、リカバリ、調整（reconciliation）、または移行を承認したりすることは決してなく、中止されたプラン、ロールバック、通常の停止/起動、`preservationRenewal`、または変更されたチェックアウトによって発行されることもありません。SDK の保持処理中、進捗行は完了した通常ファイル数、シンボリックリンク数、および論理 MiB を最大でも 2 秒に 1 回（および `verify` 時に 1 回）報告します。

SDK の監視には、ファイルシステム監視用の Xec Loader が使用されます。Omnitron 0.4.9 から、監視対象のディレクトリと共有ファイルは Turbo タスクグラフに従い、変更にビルドが必要かどうかは Turbo の入力によって判断されます。ジェネレーターや共有設定を含め、ビルド入力は Turbo で宣言してください。サポートされていない、または境界のない監視ルートは明示的なエラーになります。アトミック保存は検出され、変更は統合され、ビルド中に行われた編集はその後で処理されます。生成された出力やインストールされた依存関係が再ビルドループを引き起こすことはありません。キャンセルするとウォッチャーが閉じられ、アクティブなビルドが完了するまで待機します。
[ローカル SDK 開発とレジストリデプロイ](./releases.md#local-sdk-development-and-registry-deployments)を参照してください。

## プロジェクト管理 {#project-management}

*プロジェクト*とは、多数の名前付きスタックを持つ 1 つのリポジトリのことです。リポジトリを一度登録すると、サブディレクトリの設定がそのオーナーにスタックを提供します。構成と安全な統合については、[プロジェクトとスタック](./projects.md)を参照してください。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | リポジトリを一度登録します |
| `omnitron project configuration list <project>` | 所有されている設定ソースを一覧表示します |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | すべてのソーススタックをインポートします。オプションの `--registration` は古い名前空間を保持します |
| `omnitron project configuration detach <project> <name>` | アプリケーションを再起動せずに、インポートされたソースをスタンドアロン登録として復元します |
| `omnitron project topology` (任意のプロジェクト、`--stack <name>`) | 設定された依存関係とカバレッジ警告を表示します。グローバルオプション `--json` に対応しています |
| `omnitron project list` (エイリアス `proj list`) | 登録済みプロジェクトを一覧表示します |
| `omnitron project remove <name>` | 登録を解除します（ファイルは削除しません） |
| `omnitron project scan` | アプリケーションのブートストラップをスキャンし、そのインフラストラクチャ要件を報告します |

エイリアス: `omnitron proj` は `omnitron project` と同様に動作します。

## スタック管理 {#stack-management}

*スタック（stack）*とは、プロジェクト内の名前付き環境です（一般的な値: `dev`、`staging`、`prod`）。スタックは、デプロイおよびインフラの対象範囲をプロジェクトのアプリの一部に限定します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | すべてのプロジェクトにわたる全スタックを表示します（`-p, --project` で絞り込み可能） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 新しいスタックを作成します（`-t, --type local\|remote\|cluster`、デフォルトは `local`。`-a, --apps` はカンマ区切りのアプリ名または `all`、デフォルトは `all`） |
| `omnitron stack delete <project> <stack>` | スタックを削除します |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | スタック内のアプリごとのステータスを表示します（オプションでリモートデプロイの確認待機も行えます） |
| `omnitron stack progress <project> [stack]` | スタック、ノード、アプリごとの最新のリモート転送観測結果（操作 ID および該当する場合はリリース ID を含む）を表示します |
| `omnitron stack diagnose <project> <stack>` | 起動前の読み取り専用の前提条件チェックと予定されている変更内容を表示します |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | [保持されたコンテナの観測結果](#revalidate-local)に対する管理者プレビューまたは確定を実行します。アプリケーションは現在の停止または実行状態を維持します。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | 保持されたコンテナを持つ実行中のローカル作業ツリースタック上で、[ローカルゲートウェイの Lua リロード](#reload-local-gateway)の管理者プレビューまたは確定を実行します（`--revalidate` は Docker 再起動後にチェックを行います）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [アプリケーションを起動せずにコールドスタート後のローカルゲートウェイ変更をレビューします。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 設定されたストアから不足しているリリースを取得し、ターゲットのアドミッションをチェックして、ローカルまたはリモートスタックにアーカイブをステージングします |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | スタックを起動します。明示的に指定されたリリースは永続的なローカル選択となり、以降の起動でも再利用されます。 |
| `omnitron stack start <project> <stack> --working-tree` | 停止中のローカルスタックを登録済みソースから起動し、リリース選択をクリアします。リリース専用スタックではこのオプションは拒否されます。 |
| `omnitron stack resume <project> <stack>` | 確定済みクラスター停止内のノード上で、保持されているリリースを再開します。部分的または未確定の結果の場合は 0 以外の終了コードで終了します。`--json` 出力で各ノードを確認してください。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | `--dry-run` を使用してすべてのターゲットを検査します。デフォルトではボリュームを保持したままアプリケーションとコンテナを停止します。コンテナと所有権を保持したままアプリケーションを停止するには `--keep-infrastructure` を追加してください。実行時には同じモードとダイジェストを使用します。 |
| `omnitron stack runtime <project> <stack>` | ランタイムの詳細（コンテナ、ポート）を表示します |

アプリケーションのみのメンテナンス停止では、自動アプリケーション再開も無効化され、選択されているリリースが保持されます。バックエンドやオーナーを再起動しても自動的には再起動しないため、明示的に `stack start` を使用してください。どちらの停止モードも、同じ権限、レビュー、実行フェンス、およびノードごとのレシートを共有します。保持を確認できないレガシーなリモートノードは、破壊的なフォールバックを受け取る代わりに準備段階でブロックされます。[確定済みスタック停止](./projects.md#confirmed-stack-stops)を参照してください。

### ローカルの Docker 再起動後 {#revalidate-local}

同じコンテナが再び正常（healthy）になったものの観測された世代（generation）が変更された場合、管理者は実行中のバックエンド上で証跡をレビューできます。これには、自身のインフラを所有する登録済みローカルスタック、保持された割り当て（retained allocation）、および既存のインフラ保持（preserve）起動承認が必要です。

```bash
omnitron --json stack revalidate sample dev
```

プレビュー内のプロジェクト、スタック、コンテナ ID、および変更内容を比較してください。確定するかどうかを判断する前に、`data.launch` を確認してください。

| 変更内容 | `data.launch` | 確定時の効果 |
| --- | --- | --- |
| 承認が引き続き一致している | `unchanged` | 保存されている起動承認がそのまま最新として維持されます。 |
| ネイティブの観測結果のみが異なる | `renew` | Omnitron はその観測結果を使用して承認を更新（renew）します。 |
| 新しい証跡から前回の起動を再現できない | `separate-review-required` | 監視システムは新しい観測結果を受け取ります。保存されている起動承認は変更されません。 |

起動自体に個別のレビューが必要な場合は、`omnitron stack start sample dev --infrastructure preserve --dry-run` で確認してください。

確定するには、正確な `data.digest` を `omnitron stack revalidate sample dev --review <digest>` に渡します。これによりコンテナが再度検査されます。コンテナが置き換えられている場合や、オーナー、設定、または Ingress バインディングが変更されている場合は確定がブロックされます。いずれの手順でも、アプリケーションの起動、コンテナのプロビジョニング、リリースの選択、マイグレーションの実行は行われません。

### ローカルゲートウェイの Lua モジュールのリロード {#reload-local-gateway}

保持されたゲートウェイコンテナを持ち、独立して所有されている実行中のローカル作業ツリースタック上では、管理者は異なる 2 つの 40 文字の Git コミット間で変更された単一の既存 `lua/*.lua` ファイル（モード `0644`）を、アプリケーションを停止したりコンテナを置き換えたりすることなくレビューおよびリロードできます。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

プレビューはローカルの Git オブジェクトから両方のコミットを読み取り、HEAD、Git インデックス、およびライブでマウントされているファイルが `--to` と一致することを検証し、4 つの読み取り専用ゲートウェイマウント（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`）を検証したうえで、64 文字の SHA-256 `digest` とともに `operation: "reload"`（または以前に確定されたリロードがモニターの調整のみを待っている場合は `"adopt"`）を返します。`--review <digest>` で確定します:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

リロードでは、OpenResty の設定をテストし、`~/.omnitron/gateway-reloads/<container-id>/checkout.json` 配下にプライベートなインテントレシートを記録し、`HUP` シグナルを 1 回送信して、同じマスター配下でワーカーが置き換わるのを待機し、`launch` が `renew` の場合にのみ保存されている起動承認を更新します。確定中に RPC 確認応答が失われた場合、CLI は `outcome: "unknown"` とともに 0 以外の終了コードで終了し、自動リトライは行いません。次の操作を行う前に、スタックを確認し、再度プレビューを実行してください。

無効化されたローカルスタックの場合は、現在完了している `--keep-infrastructure` 停止と合わせて `--retained-stop <uuid>` を使用します（アクティブなインフラモニターが実行されていないコールドゲートウェイ停止では、`stack stop --keep-infrastructure --dry-run` で `coldGateway: true` が設定され、独立したインベントリ確認と明示的な `--review <digest>` が必要になり、`retainedGatewaySha256` が記録されます）。`--revalidate` と `--retained-stop` は相互に排他的であり、`--retained-stop` は小文字の v4 UUID でなければなりません。保持されているすべてのコンテナ ID、起動時刻、および Lua ハッシュを確認してください。`--review <digest>` を追加する際も、同じコミットと停止 UUID を維持してください。プレビューおよび確定では `savedStart: null` と `launch: "separate-review-required"` が報告されます。アプリケーションは停止したままになります。ゲートウェイレシートは SDK、バックアップ、またはデータベースマイグレーションを承認するものではありません。

### インフラを保持したまま再起動する {#restart-with-preserved-infrastructure}

保持されたリリースの場合、実行前に保持起動（preservation start）を検査してください:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

レビュー済みの停止を行った後、返されたダイジェストをその起動の実行時にそのまま使用します:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保持起動では、リリースアドミッションとネイティブインフラの証跡が再チェックされます。プロビジョニング、セットアップ、マイグレーション、静的アセットのアップロード、および環境プロビジョニングはスキップされ、不一致がある場合は起動が拒否されます。ランタイムやインストールパスの変更により以前のダイジェストが無効になり、新たなレビューが必要になる場合があります。

`stack stop --keep-infrastructure` は保持ポリシーを永続的に選択します。通常の起動や自動起動によって、これが暗黙的に調整（reconciliation）へ置き換わることはありません。明示的な `--infrastructure reconcile` は、プロビジョニング、セットアップ、およびマイグレーションを行う個別にレビューされる操作です。責任境界については、[インフラの所有権](./infrastructure.md#infrastructure-ownership)を参照してください。

初回起動の前や環境を変更した後には、次を実行します:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

同じレポートが Console の **Stacks → Diagnose** にも表示されます。JSON には `checkedAt`、`durationMs`、`status`、構造化された `checks`、および明示的な `deferred` カバレッジが含まれます。終了コード `0` は前提条件チェックに合格したことを意味し（予定されている作成・ダウンロードを伴う場合があります）、`1` はブロッカーが見つかったこと、`2` は証跡が不完全であるかリクエストが失敗したことを意味します。前提条件チェックの成功は、データベースマイグレーションやアプリケーション起動を保証するものではありません。プロビジョニングやマイグレーションは実行されません。

ローカルの Docker チェックには、宣言されたコンテナの所有権、仕様変更、ヘルス状態、イメージおよび名前付きボリュームの可用性、バインドマウント、ホストポートの競合が含まれます。リモートターゲットホストのチェックは明示的に不完全なままとなっており、`infra inspect` と `node check` が補完的な証跡を提供します。プロジェクト設定はデーモンに読み込まれている設定が使用されるため、プロジェクト設定ファイルを編集した後はリロードしてください。

### 停止したスタックをレビュー済みノードへ移動する {#move-a-stopped-stack}

| コマンド | 確立する内容 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 適格なビルドマシン上でポータブルなデプロイ宣言をキャプチャします。 |
| `omnitron stack review-host-bindings <project> <stack>` | リリースおよび受信先に対する公開ホスト設定とユニットダイジェストを読み取ります。 |
| `omnitron host-config attest <profile>` and `omnitron host-config receive <ticket>` | インストール済みのプライベート設定を証明（attest）し、Linux 受信先での短期間のパッシブインストールを承認します。 |
| `omnitron stack install-host-configs <project> <stack>` | 受信先のチケットを使用して、レビュー済みのホスト設定をインストールします。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 標準入力から読み取ったソルト付きフィンガープリントを使用して、発行された Monero メインネットのサブアドレスをウォレットと照合します。 |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 停止したスタックのリリースと受信先をレビューします。返されたダイジェストを `--review` に渡すとその配置（placement）が記録されます（起動の確定には `stack confirm-start --journal-run <ids...>` を使用します）。 |

配置決定は移動先を特定します。起動後はランタイムのヘルス状態とアプリケーションデータを確認してください。[リリースライフサイクル](./releases.md)

## アプリのライフサイクル {#app-lifecycle}

`omnitron watch` は、1つのアプリケーションに対するソース監視を制御します。登録状態を確認するには `omnitron watch status <app>` を、プロセス実行中に監視を一時保留するには `omnitron watch suspend <app>` を、今後の変更に向けて登録を復元するには `omnitron watch resume <app> <receipt>` を使用します。

これらのコマンドは `[app]` 引数を受け取ります。アプリを指定しない場合は、管理対象の **すべての** アプリに対して動作します。

`start`、`stop`、`restart` はテキスト出力のみを行い、アクションを開始する前に `--json` と `OMNITRON_OUTPUT=json` を拒否します。実行後のアプリケーション状態を構造化された形式で観測するには `omnitron list --json` を使用してください。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron start [app]` | 実行中のデーモンを通じて指定したアプリを起動します。フリート全体を対象とした起動では、停止中のデーモンを起動することもできます。 |
| `omnitron stop [app] [-f]` | 選択したアプリケーションを停止します。強制停止を要求するには `--force` を渡します。 |
| `omnitron restart [app]` | 停止後に起動します |
| `omnitron reload [app]` | 指定した監視対象アプリケーションを子プロセスごとに1つずつリロードします。クラシックアプリケーションは再起動します。現在の一括コマンドでは完全な再起動が実行されます。 |

リクエストを1つのプロセスグループに限定するには、`omnitron start project/test/api` や `omnitron stop project/test/api` のような完全なアプリケーション名を使用します。既存のアプリケーションは、プロジェクトのリロード後も含めて、登録済みの起動定義を使用します。2つのスタックで共有されている短縮名を使用する場合は、オペレーターが完全な名前を選択する必要があります。登録済みハンドルが存在しない場合、start と restart は一致するプロジェクトおよびスタックからの宣言を受け付けます。名前を指定した起動でデーモンに到達できない場合は、エラーで終了します。`omnitron up` でデーモンを起動すると、設定されたスタックも起動できます。管理対象のすべてのアプリケーションを対象にするには `omnitron stop all` を使用します。これらの操作には応答可能なデーモンが必要です。デーモンが利用できないというメッセージや接続の切断が発生した場合は、闇雲に再試行せず、必ず `omnitron list --json` で観測されたアプリケーション状態を確認してください。デーモンを明示的にシャットダウンするには `omnitron down` を使用します。

名前を指定した `stop` は現在のプロセスグループを制御するものであり、有効化されたスタックにおけるアプリケーション除外を永続化するものでは **ありません**。その後のスタック起動やブート復旧によって、そのアプリケーションが再び起動されることがあります。停止レシートの成功を、代替のためにポートやワークロードのアイデンティティが利用可能なままであることの保証として使用しないでください。`stack stop` は **スタック全体** に対する永続的な意図を記録するものであり、兄弟アプリケーションをアクティブにしたまま1つのアプリケーションだけを除外する代替手段にはなりません。[スコープ付きオーナー契約](./backend-handoff.md#owner-compatibility) は下位レベルのフェンスを提供していますが、公開されているアプリケーション単位のライフサイクルではまだその保証が公開されていません。

## 情報取得 {#information}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron list`（エイリアス `ls`） | アプリごとに1行、続けてトポロジプロセスごとに1行を表示します |
| `omnitron status` | デーモン全体の概要（アプリ、稼働時間、リーダー、インフラ）を表示します |
| `omnitron config [--json]` | 解決済みのエコシステム設定を出力します |
| `omnitron init [--force]` | 現在のディレクトリにスターターを書き込みます。既存の設定を上書きするには確認または明示的な `--force` が必要です。 |
| `omnitron init --existing --check` | 既存のパッケージまたはワークスペースに対するフレームワーク宣言と設定をプレビューします。 |
| `omnitron init --existing` | 登録用の空のアプリケーションおよびスタック設定を書き込みます。 |

上書きプロンプトを Ctrl+C でキャンセルすると、既存の設定が保持され、終了ステータス `130` で終了します。非対話形式での置き換えには `--force` が必要です。Omnitron 0.4.15 以降では、`--automation`、`--database`、`--service` によって新しい[プロジェクトスターター](./projects.md#choose-a-project)向けの独立した機能を選択できます。既存のワークスペースについては、[登録ガイド](./projects.md#bring-an-existing-project)に従ってください。

**`omnitron list` の子行の読み方。** インデントされた各行はアプリのプロセス・トポロジにおける1つのエントリであり、そのうちの2つの列は単一の数値だけでは表せない情報を示しています。

プールエントリ（`instances > 1` を宣言しているもの）は複数のプロセスを実行し、その行にはいずれか1つの PID が出力されるため、稼働中のワーカー数もあわせて `transform (worker) ×2` のように表示されます。この数がトポロジの宣言から乖離している場合は黄色で `×1/2` と表示され、`doctor` も同じ乖離を検出事項として報告します。

その行の再起動回数をカウントするものがない場合、`RST` には `0` ではなく `-` が表示されます。スーパーバイザーは子プロセスごとに再起動回数を保持しますが、プールはスーパーバイザーの子ではないため、プール行では追跡されていないことが正確に示されます。`0` にすると、「一度も再起動していない」と「カウントされていない」の区別がつかなくなるためです。

`UPTIME` はアプリ全体ではなく、その行に PID が表示されているプロセスの稼働時間です。1週間稼働しているアプリ配下で1時間前に再起動した子プロセスは、1時間と表示されます。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

このコマンドは、Console の **System** と同じ境界付きコレクターを使用します。名前を指定したノードは認証済みメッシュ経由で照会されます。JSON にはターゲット、収集タイミング、完全性、および完全なスナップショットが含まれます。コレクター単位の失敗を確認するには `snapshot.unanswered` を調べてください。終了コード 1 は、読み取り値が利用不可、古い、または部分的であること、あるいはホストクロックが進みすぎていることを示します。その場合でも JSON には成功したすべての測定値が含まれます。

スタックの起動もその結果を JSON で公開します。`outcome: "confirmed"` となるには、スタックが実行中であり、報告されたすべてのアプリケーションがオンラインで、不足しているインフラやノードがないことが必要です。部分的な応答には影響を受けたリソースが含まれ、終了コード 1 が設定されます。トランスポートのタイムアウトが発生すると、結果は未確認のままとなります。リクエストを再実行する前に、スタックとデプロイ履歴を確認してください。

## 監視 {#monitoring}

常駐モードでは、独立したオーナーサービスとバックエンドガーディアンサービスを使用します。準備、クラッシュ復旧、システムスコープ、およびオーナー障害の境界については、[バックエンドの置き換え](./backend-handoff.md#independent-os-supervision)を参照してください。

### `omnitron logs [app]` {#omnitron-logs-app}

ログを末尾から表示します。`[app]` を省略するとデーモン自身のログを読み取ります。

| オプション | 効果 |
| ------ | ------ |
| `-f, --follow` | 新しいエントリをストリーミング表示します |
| `-n, --lines <N>` | 末尾 N 件のエントリを表示します（デフォルト `50`） |
| `-l, --level <lvl>` | `trace`、`debug`、`info`、`warn`、`error`、または `fatal` の最小重大度を指定します。完全一致させるには `unknown` またはアプリケーション定義のレベルを使用してください。 |
| `-g, --grep <pattern>` | メッセージの正規表現でフィルタリングします |
| `--file` | ログファイルから読み取ります（デーモンがオフラインの場合は自動フォールバック） |
| `--node <name-or-id>` | 登録済みの1つのリモートノードからレプリケートされたレコードを読み取ります。ローカルファイルへのフォールバックは行いません |

本番環境の診断には完全なアプリケーションハンドルを使用してください:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` はレジストリを通じてノード名または一意の ID プレフィックスを解決し、Console と同じ `OmnitronLogs.streamLogs` 契約を使用します。`--node` と `--file` は同時に指定できません。ローカルマシンを対象とする場合は `--node` を省略します。JSON 出力にはソースとノードが記録されます。結果が空であっても、リクエストが発生しなかったことを証明するものではありません。

### `omnitron monit` {#omnitron-monit}

プロセスごとのリアルタイムな状態、CPU、RSS メモリ、再起動回数を表示する対話型ターミナルダッシュボードです。終了するには `q` を押します。`--json` は拒否されます。

### `omnitron health [app]` {#omnitron-health-app}

`titan-health` インジケーターによるデーモンとアプリケーションの複合ヘルスレポートです。デーモン全体のサマリーを表示するには `[app]` を省略します。`--json` をサポートし、全体のステータスが degraded または unhealthy の場合は非ゼロで終了します。

### `omnitron metrics [app]` {#omnitron-metrics-app}

現在の CPU、メモリ、レイテンシ、RPC カウンター、およびメトリクスストレージの確認状態（`storage.status`）のスナップショットを表示します。`--json` をサポートします。

| オプション | 効果 |
| --- | --- |
| `--local-postgres-waits` | ローカルのコントロールプレーン PostgreSQL プロファイルを使用して、集計された待機時間とテーブルカウンターを調査します |

### `omnitron telemetry reset` {#telemetry-reset}

管理者は CLI または Console でメトリクスと運用ログを個別にリセットできます。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理者は `--dry-run`（デフォルト）を使用して、選択した履歴のサイズをプレビューできます。`--scope` には `metrics`、`logs`、または `both` を指定できます。`--review` と `--receipt` には小文字の v4 UUID が必要であり、これらを相互に組み合わせたり、`--dry-run` と組み合わせたりすることはできません。重複した `--scope`、`--review`、`--receipt` フラグおよび余分な位置引数は拒否されます。リセットを実行すると、同期済みのコピーを含め、コントローラーの PostgreSQL データベース（`public.metrics_samples` および/または `public.logs`）にあるすべてのアプリケーションの該当履歴が永久に削除されます。監査レコード、同期レシート、ログファイル、バックアップ、およびリモートデータベースはそのまま保持されます。リセット後にキュー済みのエントリや新しいエントリが表示される場合があります。

2分以内に同じセッションおよび同じスコープで `--review <uuid>` を使って1回確認を行います。開始前の検証に失敗した場合は `outcome: "not-started"` が報告されます。確認応答が失われた場合、CLI はステータス `1` で終了し、`{ scope, outcome: "unknown", receiptCommand }` を返します。リセットを繰り返すのではなく、同じスコープを指定して `--receipt <uuid>` で状態を確認してください。

### `omnitron health-check [app]` {#omnitron-health-check-app}

アプリケーションが報告するヘルス状態、宣言されたレディネス、および HTTP/TCP の可用性をチェックします。稼働中のプロセスや HTTP 200 の応答であっても、失敗したアプリケーションチェックの結果を上書きすることはできません。アプリ名を省略すると、すべてのローカルアプリケーションと宣言されたスタックインフラが対象に含まれます。

同じ構造化レポートを取得するには `omnitron --json health-check [app]` を使用します。人間向けモードと JSON モードのどちらも、いずれかのチェックが degraded または unhealthy の場合はステータス 1 で終了します。JSON 出力には個々のチェックとその理由が保持されます。

### `omnitron discover` {#omnitron-discover}

`OmnitronDiscovery.scanAll` を通じてローカルの Docker コンテナおよび登録済みの SSH ホストをスキャンし、レジストリでまだ追跡されていない Omnitron 管理のプロセスやコンテナを検出します。既存のフリートを取り込む際に便利です。

## スケーリング {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

実行中のブートストラップアプリケーションにおいて、宣言された1つのプロセスプールのサイズを変更します。プロセス名は必須です。クラシックアプリケーションおよびシングルトンプロセスはサイズ変更できません。カウントには正の安全な整数を指定する必要があります。固定プールでは、1から設定された `maxInstances`（最大値が設定されていない場合は宣言サイズ）までの値を受け付けます。自動プールでは、宣言された初期サイズを最小値として維持し、設定された最大値（省略された場合は初期サイズの4倍）を上限として使用します。

これにより、再起動されるまで実行時のメンバーシップが変更されます。アプリケーション設定は書き換えられないため、再起動すると宣言されたサイズに戻り、自動スケーリングは有効なまま維持されます。結果には、選択したプールの観測された数が報告されます。エージェント向けに、`omnitron --json scale <app> <count> --process <name>` はリクエスト、観測結果、および `lifetime: "until-restart"` を返します。送信されたリクエストがタイムアウトした場合や結果が不明な場合は、再試行する前にそのプールを調査してください。

オーナーは `processPoolResize@1` をアドバタイズしている必要があります。古いオーナーはアプリケーションを変更せずにリクエストを拒否します。バックエンドのみを更新しても、実行中のオーナーにこの機能は追加されません。

## 診断 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

インストール環境全体を 1 回スキャンし、問題を特定する根拠と修正用のコマンドを併せて報告します。

デーモン経由ではなくデータベースを直接読み取ります。スキーマが失われたデーモンであっても、RPC には問題なく応答し続けてしまうためです。

**検査対象。** 各検出項目の `id` はその発生元の領域名で始まるため、以下の表は出力で使われる一覧と一致します。

| 領域 | 検査内容 |
| ---- | ---------------- |
| `daemon` | 応答の有無、応答速度、最近の再起動の有無、メトリクスを集約しているかどうか |
| `app` | 管理対象アプリとそのサブプロセス、および申告しているポートと実際に応答しているポートの整合性 |
| `disk` | インスタンスファイルシステムの空き容量と、Linux RAID または NVMe の健全性。[ストレージアラートを調査する](./diagnostics.md#host-storage-health)。 |
| `infra` | インフラストラクチャコンテナ、その健全性、公開ポート、およびスタックから切り離されたコンテナ |
| `db` | 到達可能性、デーモンが必要とするテーブル、未適用のマイグレーション、および `public.logs` と `public.metrics_samples` のテーブルサイズ・肥大化（最古行の経過期間と `omnitron telemetry reset --scope <metrics\|logs> --dry-run` によるプレビュー案内を含む） |
| `build` | ビルド成果物より新しいソース、一度もビルドされていないソース、および実行中のビルドより古いデーモン |
| `webapp` | コンソールが配信されているかどうか、およびそのプロキシがデーモンに到達できるかどうか |
| `logs` | その日のエラーの大半を単一メッセージが占めている状態、単一ではないが反復が大半を占めている状態、行の二重保存、および制限なく再試行されている操作 |
| `alerts` | 有効になっているものの、条件式が決して発火しないアラートルール |
| `metrics` | CPU やメモリの計測値がまったく届いていない状態かどうか |
| `project` | 登録されているすべてのプロジェクトの設定（デーモンからではなくファイルから直接読み取り） |
| `auth` | 認証情報なしで応答する RPC メソッド、およびこのホスト外からデーモンに到達可能かどうか |
| `doctor` | チェック自体が失敗した項目（検査の欠落が見逃されないようにするため） |

| オプション | 効果 |
| ------ | ------ |
| `--json` | 機械可読な出力（下記参照） |

いずれかの検出項目の重大度が `error` の場合、終了コードは `1` になるため、CI ゲートとして機能します。

**「問題が見つかりませんでした」の意味。** 実行できなかったチェックは、実行して何も見つからなかったチェックとは分けて報告されます。

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

データベースに到達できない場合は 5 つのチェックが連動して実行不能になり、デーモンが応答しない場合は 7 つのチェックが実行不能になります。このセクションがなければ、サイレントな検査漏れとクリーンな結果が同じように表示されてしまい、運用者を正反対の判断へ導いてしまいます。

`--json` 出力では、同じ区別が次の 2 つのフィールドで表されます。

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

`ok` は「何も見つからなかった」を意味し、`complete` は「すべて検査した」を意味します。`ok` だけを参照するゲートでは、健全なインストール環境と未検査の環境を見分けることができません。

検出項目には、`db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` などの安定した `id` が付与されます。`skipped` のエントリには、そのチェックが報告するはずだった id、または複数の項目を報告するチェックの場合は `prefix.*` が記載されます。

`project.config-unloadable` は、必要になる前に知っておく価値があります。デーモンは読み込めない設定に対してアプリなしで起動するのではなく起動自体を拒否するため、この検出項目はそのプロジェクトディレクトリで `omnitron up` が失敗したときに表示される内容に相当します。このチェックはデーモンに問い合わせるのではなくファイルを直接読み取ります。数時間前に読み込んだ設定を保持しているデーモンには、その後にファイルが編集されたかどうかがわからないためです。

### `omnitron inspect <app>` {#omnitron-inspect-app}

アプリの詳細な診断情報（公開されているサービス、メモリの内訳、保留中のリクエストなど）を表示します。

| オプション | 効果 |
| ------ | ------ |
| `--graph` | メモリやサービスの代わりにライブ DI 依存関係グラフを描画します |
| `--format <mermaid|dot|json>` | グラフ形式（デフォルトは `mermaid`） |
| `--focus <token>` | グラフを 1 つのトークンとその閉包に限定します |
| `--direction <ancestors|descendants|both>` | 閉包の方向（デフォルトは `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

管理対象アプリ上の RPC メソッドを呼び出します。

```bash
omnitron exec api users findById u_42
```

引数は JSON として解釈できる場合は JSON として解析され、それ以外の場合は文字列として扱われます。

### `omnitron env <app>` {#omnitron-env-app}

アプリケーションの解決済み環境変数（プロジェクト、スタック、アプリごとのオーバーライドをマージした結果）を表示します。デフォルトではシークレット値は伏せ字になります。`--json` をサポートしています。

| オプション | 効果 |
| --- | --- |
| `--reveal` | シークレット値を平文で表示します（`admin` 専用。`OmnitronDaemon.revealEnv` を呼び出し、監査証跡にエントリを記録します） |

## リモートデーモン {#remote-daemons}

ローカルノードとリモートノードの両方で、同じ[ロールとプロセスの確認](#check-a-running-node)を使用してください。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | リモートを登録します（デフォルトポートは `9700`） |
| `omnitron remote remove <alias>` | 登録を解除します |
| `omnitron remote list` | 登録済みのリモートを一覧表示します |
| `omnitron remote status <alias>` | 実行中のロール、オーナーの観測情報、およびアプリケーションプロセスを調査します |

## フリート操作 {#fleet-operations}

すべてのリモート（およびローカルデーモン）にまたがって集約します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron fleet status` | フリート全体のステータス |
| `omnitron fleet health` | フリート全体の健全性 |
| `omnitron fleet metrics` | フリート全体で集約されたメトリクス |

登録済みの Linux システムについては、[配信と移行](./cluster.md#linux-system-delivery)に従ってください。
アプリケーションアセットについては、[ゲートウェイのステージングと公開](./releases.md#prepare-gateway)を参照してください。

## クラスター（リーダー選出） {#cluster-leader-election}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron cluster status` | 確認済みの権限、理由、リースの鮮度、エポック、および受信者フェンスされた操作を表示します。`--json` をサポートしています |
| `omnitron cluster step-down` | 管理者として現在のリースを解放します |

クラスター操作には、デーモン設定で `cluster.enabled: true` が設定されている必要があります。

## シークレット（保存時暗号化） {#secrets-encrypted-at-rest}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron secret set <key>` | 非表示のターミナル入力または標準入力を使用してシークレットを保存します |
| `omnitron secret set <key> --stdin` | 自動化向けの明示的な標準入力 |
| `omnitron secret get <key>` | 復号されたシークレットを読み取ります |
| `omnitron secret list` | すべてのキーを一覧表示します（値は非表示） |
| `omnitron secret delete <key>` | シークレットを削除します |
| `omnitron secret sync-probe-netrc <name> --key <key>` | [境界付き JSON-RPC ヘルスチェック](./infrastructure.md#bounded-jsonrpc-probes)向けに、1 つの保管庫 JSON シークレット `{ "user", "password" }` から `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（`0700` ディレクトリ内の `0600`）をアトミックに実体化またはローテーションします |

`secret sync-probe-netrc` は選択されたアクティブなローカルコントローラーに接続して保管庫の読み取りを 1 回行い、`<name>`（`^[a-z0-9][a-z0-9_-]{0,62}$`）および印字可能な ASCII 認証情報トークン（`user` 内の `"`、`#`、`\`、`:` は拒否）を検証します。さらに、`0700` の `.{name}.pending` ステージングディレクトリを介して同時書き込みをシリアライズし、ファイルと親ディレクトリを `fsync` したうえで `health.netrc` をアトミックにリネームして配置します。シンボリックリンク、ハードリンク、管理対象外のファイル、不正なモードや UID、または 4096 バイトを超えるサイズは拒否されます。書き込みが中断された場合は `.{name}.pending` が残り、運用者が終了を確認してステージングをクリアするまで新しい同期がブロックされます。ファイルを直接バインドするのではなく、親ディレクトリを読み取り専用でコンテナにマウントしてください。

デーモンは SQLite 状態ストアに暗号化エンベロープを保存します。従来の `~/.omnitron/secrets.enc` は旧形式からの移行元です。実行中のデーモンが保管庫への書き込みを所有します。拒否された RPC 書き込みがファイルを直接変更するフォールバックを行うことはありません。

値を省略するとターミナルでエコーなしに入力でき、または安全な入力元から標準入力で渡せます。入力上限は 64 KiB で、末尾の LF または CRLF が 1 つ取り除かれます。空の入力や、位置引数と `--stdin` の競合は拒否されます。位置引数による指定は互換性のため引き続き利用できますが、シェル履歴やプロセス引数によって露出する可能性があるため警告が出力されます。`secret get` は意図的に値を表示するため、その出力が目的である場合にのみ使用してください。

プロジェクト設定には参照を記述してください（例：`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`）。参照を用いることで、どのアプリケーションが値を受け取るかを制限できます。ソースファイル、フロントエンドバンドル、またはコマンド引数に認証情報を含めないでください。保存時暗号化を行っても、保管庫のパスフレーズ、状態バックアップ、およびホストアカウントを保護する必要性がなくなるわけではありません。

リモートデプロイでは、コマンド引数に認証情報を埋め込むのではなく、Xec の SSH 標準入力チャネルを通じて解決済み設定とマイグレーション環境を送信します。既存のデプロイリースによって、これらの操作は引き続きフェンス保護されます。ノード設定は非公開ファイル（0600）として実体化されるため、アプリケーションはコントローラーから独立して再起動できます。なお、そのホストの管理者はこのファイルを読み取ることができます。マイグレーション出力には共通の診断用マスキング処理（redactor）が適用されますが、アプリケーション自体もシークレット値を出力しないようにする必要があります。失敗または中断したマイグレーションは自動的に再試行されないため、再実行するかどうかを判断する前に台帳を確認してください。

## デプロイ {#deployment}

### プロジェクトデプロイ — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` は、登録済みの単一ステップのデプロイパイプライン（`OMNITRON_DEPLOYMENT_TARGET` に対して照合されます — [デプロイレシートを検証する](./releases.md#deployment-target)を参照）またはネイティブのレビュー済みイミュータブルリリース置換のいずれかを実行します。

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

また、`omnitron stack start <project> <stack> --release <id>` を使ってビルド済みリリースを直接デプロイまたはロールバックすることもできます。以前のリリースへ戻す場合も、以前の ID を指定して同じレビュー済みワークフローを使用します。ローカルスタックについては、[ローカルスタックを固定する](./releases.md#pin-a-local-stack)を参照してください。

`omnitron deploy app` と `omnitron rollback` は拒否専用コマンドとして残されています。以前のアプリ単位の経路では指定バージョンのインストールも以前のアーティファクトの復元もできなかったため、アプリケーションを変更せずに非ゼロで終了します。対応する RPC ミューテーションも、データベースやプロセスを変更する前に同様に拒否されます。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

アプリケーションアーティファクトを配布や起動を行わずにビルドします。ソースコミット、マニフェスト、ゲートを含むリリースをビルドするには、`omnitron release build` を使用してください。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

このマシン上のすべての Tor コンテナについて Tor 隠しサービスの onion アドレスを表示するか、単一の `[project]` および `[stack]` に絞り込んで表示します。グローバルオプション `--json` をサポートしています。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## インフラストラクチャ {#infrastructure}

各アプリの `omnitronConfig.infrastructure` に応じてプロビジョニングされたインフラストラクチャコンテナ（Postgres / Redis / MinIO / カスタム）を管理します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron infra up` | すべてのインフラサービスをプロビジョニングして起動します |
| `omnitron infra down` | 現在のスタンドアロン構成が所有するコンテナを削除し、そのボリュームを保持します。レガシーの `--volumes` オプションは拒否されます。 |
| `omnitron infra status [--stack <project>/<stack>]`（エイリアス `infra ps`） | このホストを検査するか、登録済みスタックを解決してそのローカルコンテナまたはリモートのノードごとの観測結果を表示します。[インベントリの読み取り](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 1 つまたはすべてのインフラサービスのログを表示します |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | ローカルスタックの PostgreSQL シェルを開くか、SQL を 1 回実行します。コマンドはクライアントの終了ステータスを返します。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | ローカルスタックの Redis シェルを開くか、選択したデータベースで Redis コマンドを実行します。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | `--stack` を指定すると、登録済みスタックの所有者（`OmnitronProject`）を通じてマイグレーションのレビュー（`--dry-run`）、実行（`--keep-infrastructure` でアプリを停止した後の `--review` + `--request-id`）、または検査（`--status`）を行います。スタンドアロンエコシステムで `--stack` を指定しない場合は、依存関係順にワークスペースの `pnpm run migrate` スクリプトを実行します。[データベースマイグレーション](./migrations.md#preview-and-diagnosis)を参照してください。 |
| `omnitron infra reset --yes` | 既存のボリュームを使用して所有されているコンテナを再作成します。 |

インフラストラクチャの直接的な変更にはスタンドアロンインストールが必要です。名前付きスタックを宣言するプロジェクトでは、コンテナのプロビジョニングまたは削除にプロジェクトおよびスタックのライフサイクルを使用してください。登録済みノードには、クラスターライフサイクルプロトコルを通じた受け入れが必要です。コンテナに対する直接操作では、削除前に所有権を確認し、観測された Docker ID を使用します。

## パイプライン（Xec 自動化） {#pipelines-xec-automation}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron pipeline check <file>` | JSON 定義とその依存関係グラフをオフラインで検証します |
| `omnitron pipeline list` | すべてのパイプラインを一覧表示します |
| `omnitron pipeline show <id>` | 1 つの定義とその現在のリビジョンを検査します |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | JSON 定義を作成するか、同時編集を上書きすることなくレビュー済みリビジョンを置き換えます |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | 実行せずに安定したレビュー済みリクエストを永続化します |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 準備済みリクエストを 1 回だけ取得して開始します |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 完了した作業を再実行せずにレビュー済みチェックポイントを続行します |
| `omnitron pipeline reconcile <runId>` | 新しい作業をディスパッチせずにリモート起動レシートを検査します |
| `omnitron pipeline run <id> [--params-file <file>]` | 現在のリビジョンを読み取り、実行のために送信します |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | ステップ、試行、ステータス、保持された出力、およびオプションのシェルレシート検証を検査します |
| `omnitron pipeline cancel <runId>` | キャンセルを要求し、所有されている実行の終了を待機します |

すべてのパイプライン RPC メソッドには `admin` 権限が必要です。パラメーターはソースの置換ではなくデータとして扱われます。失敗、キャンセル、および中断された実行は、ステータスコマンドでゼロ以外の終了コードを返します。定義、制限、およびリカバリー動作については、[Xec 自動化](./automation.md)を参照してください。

## バックアップ {#backups}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron backup create [database]` | 1つのデータベースをバックアップするか、引数なしの場合はローカルにプロビジョニングされたすべてのスタックデータベースをバックアップします |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 1つのバケットの現在のオブジェクト内容をキャプチャします |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 1つのスタックのオニオンアイデンティティをキャプチャします |
| `omnitron backup full` | このホスト上のスタックデータベース、宣言された MinIO バケット、Tor キー、およびデーモン状態を巡回します |
| `omnitron backup list` | バックアップを ID、スタック、ターゲット、およびバケットとともに一覧表示します |
| `omnitron backup restore <id>` | 記録された生成元にリストアします |
| `omnitron backup schedule <target> <cron>` | 1つのデータベース、`all` データベース、または `full` パスをスケジュールします |
| `omnitron backup schedules` | 設定されたスケジュール、最新の実行結果、および次回実行予定を表示します |
| `omnitron backup unschedule <target>` | スケジュールを削除します |

定期的な `all` または `full` パスからローカルの1つのデータベースを除外するには、そのスケジュールを所有するデーモンで[スケジュール済みデータベース除外](./configuration.md#scheduled-database-exclusions)を設定します。`omnitron backup schedules` は手動バックアップ専用として利用可能なデータベースを識別します。その JSON 出力には、読み込まれた `scheduledDatabaseExclusions` と各パスの `excludedDatabases` が含まれます。手動の `omnitron backup create catalog/dev/cache` は引き続き選択したデータベースをキャプチャします。

リソースのバックアップには明示的なプロジェクトとスタックを指定してください。アプリケーションのライターが停止している間に保持されているインフラストラクチャは、引き続きアドレス指定可能です。デーモンはコンテナの所有権を検証し、その不変な ID を使用します。アーカイブインデックスはプロジェクト、スタック、およびバケットを記録します。リストアでは別のスタックを選択するのではなく、利用できない生成元を拒否します。生成元メタデータを持たないレガシーアーカイブでは、適格なローカルターゲットが1つだけである必要があります。レガシーオブジェクトアーカイブは `storage` バケットを参照します。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

作成とリストアには管理者権限が必要です。CLI クライアントと Console クライアントは `OmnitronBackups` Netron コントラクトを共有しており、`createArtifactBackup` は `{ project, stack, kind: 'storage-objects', bucket }` または `{ project, stack, kind: 'tor-keys' }` を受け付けます。

`full` パスは、宣言されていないバケットインベントリや失敗を含め、各ターゲットを個別に報告します。受信側デーモン上でプロビジョニングされたリソースを対象とし、リモートデーモンに自動的に問い合わせることはありません。MinIO バケットインベントリは、スタックの宣言された `buckets` から取得されます。明示的なアーティファクトキャプチャでは、同じプロビジョニング済みサービス上の別のバケットを指定できます。

オブジェクトの内容は、制限付き並行性を持つ共有バックアップパイプラインを通じてストリーミングされます。各操作はプライベートな認証情報ディレクトリを所有し、ホストのコマンド引数に認証情報が出現することはありません。スナップショットは、転送とアーカイブの検証が完了した後にのみ公開されます。コピー中のインベントリ変更、サポートされていないオブジェクト名、およびポータブルなファイルシステム上で衝突する名前は、明示的なエラーを引き起こします。

これらのオブジェクトアーカイブは現在のバイト列を保持するものであり、S3 のバージョン履歴、ポリシー、オブジェクトメタデータ、またはタグは保持しません。フルパスはサービス間をまたぐアトミックなスナップショットではありません。アプリケーションの一貫性が必要な場合は、ライターを静止（quiesce）してください。リストアはアーカイブされたキーを上書きし、それ以外のキーはそのまま残し、既存のバケットを必要とします。リストアが中断された場合は、ライターを再開する前に宛先を調整（reconcile）してください。

データベースダンプは、プライベートなステージングファイルと、ローカルプロセス、圧縮、ファイル書き込み、および公開に対する単一の期限（deadline）を使用します。デフォルトのデータベース転送バジェットは、ダンプまたはリストアごとに 30 分です。[データベースバックアップポリシー](./configuration.md#database-backup-policy)の説明に従って、各デーモンで設定してください。宛先は排他的に作成され、既存のファイルが上書きされることはありません。ファイル内容とそれを含むディレクトリは、公開成功が承認される前に同期されます。公開またはインデックス作成を確認できない場合、完了した宛先は保持され、エラーにはファイル名と不確実な内容が示されます。操作を再試行する前に、そのパスとバックアップインデックスを確認してください。

履歴の `.meta.json` レコードは、SQLite インデックスが同一のアイデンティティとメタデータを永続的に確認した後にのみ削除されます。データベースエラー、競合するレコード、またはファイル削除の失敗が発生した場合は、後で再試行できるようにソースが保持されます。これはインデックスを保護するためのものであり、アーカイブがアプリケーションのデータをリストアできることを検証するものではありません。

失敗したリクエスト、部分的なキャプチャ、および空のキャプチャパスは、0 以外の CLI 終了ステータスを返します。リストアとスケジュールの変更操作には肯定的な承認が必要です。読み取りコマンドは、診断データの欠落と空のインデックスを区別し、バックアップやスケジュールが存在しない場合でもカバーされていないスタックを引き続き表示します。過去に失敗したスケジュール済みパスは、それ以外は成功しているステータスクエリにおいても警告として残ります。

`omnitron backup schedules` は、スケジュールとその最新の結果の横に有効なデータベース転送バジェットを報告し、`--json` は同じ診断データを返します。バジェットの期限切れは失敗した操作となり、部分的なバックアップが成功扱いになることはありません。PostgreSQL のリストアは個人用の `psql` スタートアップファイルを無視し、最初の SQL エラーで停止します。SQL エラーもタイムアウトも、ターゲットにすでに適用されたステートメントをロールバックしません。リストアは単一のトランザクションではありません。再度リストアするか別の方法で復旧するかを判断する前に、ライターを停止したまま宛先を検査してください。

ローカルの Docker クライアントが終了しても、コンテナ内のコマンドが停止した証明にはなりません。パイプラインは終了を主張する代わりに、未解決のクリーンアップを報告します。データベースバジェットはこのデーモン上の各 PostgreSQL ダンプまたはリストアに適用されます。S3 転送および Tor アーカイブには別の制限があります。データベース単位の上書きや、検証済みのコンテナ内 exec 終了は実装されていません。

### 1つの操作の検査と調整 {#backup-operation-recovery}

**Omnitron 0.4.13 以降で利用可能です。** これらのコマンドは、既存の `OmnitronBackups` 操作コントラクトを公開します。コントローラと同じレシートを使用するため、CLI 専用のジョブレジストリは存在しません。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` は未完了のバックアップおよびリストアの試行を一覧表示します。完全な UUID を指定すると、終端履歴（terminal history）を含めてその試行を読み取ります。検査は読み取り専用です。キャンセルと調整には、管理者権限および検査されたのと完全に一致するリビジョンが必要です。古いリビジョンは、新しいリビジョンを取得してアクションを再実行することなく失敗します。

`reconcile` は同じ実行を観測するものであり、ダンプやリストアを再実行することはありません。`cancel` は所有者にその試行の停止を要求し、期限付きの確認を待機します。調整が成功しても **failed** バックアップが返される場合があります。これは停止した実行が確認されたことを意味し、アーカイブが作成されたことを意味するものではありません。未完了または不明な結果は 0 以外の終了コードと `BACKUP_OUTCOME_UNCONFIRMED` を返し、JSON エラー内に完全なレシートが含まれます。レビューされていない試行は、リソースのクレームを保持します。どちらのコマンドも、作成が承認されていない場合に不完全なアーカイブを昇格させたり、コンテナ ID を捏造したりすることはありません。

`982499fb` を含むビルドのバックエンドでは、期限切れのデータベース転送はコード `BACKUP_DEADLINE_EXCEEDED` を持ちます。操作する前にその `state` を確認してください。`failed` レシートは実行が終了したことを確認します。`unknown` レシートは期限が経過しており、実行になお調整が必要であることを意味します。操作 UUID は、レシートを転送フェーズおよびアーカイブバイト数を含むデーモン診断情報にリンクします。以前のビルドでは、レシートが `BACKUP_FAILED` のみを報告する場合、一致するスケジュール済みパスまたはデーモンエラーを調べてください。

### 不明なバックアップのレビュー {#backup-unknown-review}

**Omnitron 0.4.13 以降で利用可能です。** エグゼキュータの調整によってデータベースバックアップの結果を確定できない場合、管理者は `omnitron backup acknowledge` を使用して、古いバックアップが成功、失敗、または停止したと主張することなく、新しいバックアップを許可できます。

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

このコマンドは、認証されたアクター、理由、タイムスタンプ、およびレビューされたリビジョンを元のレシートに記録します。その状態は `unknown` のままとなり、完了の証拠や認定されたアーカイブは存在しません。既存のアーカイブや未解決のステージングファイルはそのまま残ります。古い操作 ID は再実行できません。**新しい**バックアップ ID はそのデータベースをクレームできますが、ネイティブの調整によって古い実行が停止したか不在であることが確認されるまで、そのリソースに対するリストアおよびその他の影響を与える操作はブロックされたままになります。コントローラが依然としてその試行を所有している間、またはランタイムのハンドオフを準備している間、コントローラはレビューを拒否します。`backup operations` はレビュー済みの不明な試行を引き続き表示します。

終了ステータス 0 は、レビューがコミットされたことのみを確認します。応答が中断された後は、新しいリビジョンで決定を繰り返すのではなく、元のレシートを検査してください。キャンセルおよび調整は、それぞれ独自の結果チェックを保持します。

この RPC より前のバージョンのコントローラでは、`--offline` は同じ操作ジャーナルを使用します。これには、すべてのマネージドサービスが通常のライフサイクルを通じて停止されていること、記録された所有者のクリーンシャットダウンとネイティブプロセスの証拠があること、およびバックアップレビューをサポートするランタイムが選択されていることが必要です。このコマンド自体はサービスを停止**しません**。このパスを実行する前にメンテナンスウィンドウとロールバックを準備してください。対応するコントローラ上での通常のオンラインコマンドではシャットダウンは不要です。

レビューが記録されると、ランタイムの選択、バックエンドの置き換え、および復旧処理は、その履歴とリストア制限を保持できないコントローラを拒否します。アプリケーションリリースや実行所有者が以前のバージョンに戻った場合でも、ロールバックでは互換性のあるバックエンドを保持する必要があります。これはアドミッションの判断であり、欠落した実行レシートの修復ではありません。

スケジュールはデーモンの再起動をまたいで永続化されますが、デーモンが停止している間は実行されません。アクティブなキャプチャ、リストア、およびスケジュールされた保持処理はバックエンドのハンドオフをブロックします。準備フェーズではスケジュールの受け入れを一時停止し、中止されたハンドオフは永続化されたスケジュールを再度有効にします。

Omnitron 0.4.9 では、明示的な `OmnitronBackups.deleteBackup` 操作もフェンス制御（fencing）されます。アーカイブの削除は非同期で行われるため、大容量ファイルの削除によって RPC やハートビートが停止することはありません。1つのアーカイブに対するリストアと削除は直列化されますが、独立したアーカイブ同士は独立したままです。削除は、そのファイルとインデックスエントリが削除された後にのみ承認されます。失敗した場合は、再試行する前に報告された ID を確認してください。インデックスが未完了のクリーンアップを保持している一方で、ファイルはすでに存在しない可能性があります。一覧表示によってその削除が暗黙的に完了することはありません。

## Kubernetes {#kubernetes}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes Pod を一覧表示します |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | デプロイメントをスケールします |

## ノード（インフラストラクチャマシン） {#nodes-infrastructure-machines}

フリート操作やリモートデプロイのために物理マシン / 仮想マシンを登録します。`remote daemons` とは異なり、ノードはデーモンを実行している場合もしていない場合もある SSH ターゲットです。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron node list`（エイリアス `ls`） | 登録済みノードと最後に観測された接続状況を表示します。`--json` を指定すると `data.nodes` に完全な ID が返されます。 |
| `omnitron node add ...` | ノードを登録します（下記のフラグを参照） |
| `omnitron node update <id> ...` | ノードを更新します |
| `omnitron node remove <id>`（エイリアス `rm`） | ノードを削除します |
| `omnitron node check [id]` | 接続チェックを行います（省略時はすべてのノード） |
| `omnitron node ssh-keys` | `~/.ssh/` から利用可能な SSH 鍵を一覧表示します |
| `omnitron node reconcile <node>` | 過去の未検証メトリクスを検査します（管理者のみ） |
| `omnitron node alert-drill <node> [--reconnect]` | 登録済みの 1 つのワーカーから[マーク付きテストインシデント](./observability.md#alert-drill)をキューに入れて検証します。管理者権限が必要です。 |

フリートの自動化には `omnitron --json node list` を使用してください。各ノードには完全な ID、エンドポイント、ランタイム、タグ、および最新のステータスが含まれます。ステータスが null の場合は、コントローラーにまだ観測記録がないことを意味します。同じコマンドは古いコントローラーに対しても動作します。

生のノードチェック結果を解釈するブラウザや CLI ツールでは、`@omnitron-dev/omnitron/node-check` から `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED`、および `OmnitronCheck` / `OmnitronFinding` 型をインポートできます。これにより、すべての観測結果が `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` に分類されるため、SSH タイムアウトや不正な形式の出力が `not-installed` や `not-running` として誤認されることはありません。

SSH 鍵認証では、ノードレジストリはファイル参照または暗号化された秘密鍵を保持します。ノードの読み取りまたは編集時には、インライン鍵に対して **Keep stored key**（保存済みの鍵を保持）と表示されます。ノードのホスト、ポート、または SSH アカウントを変更するには、明示的な認証情報の選択が必要です。既存のインライン鍵は起動時にボールトへ移行されます。ボールトが利用できない場合、元の認証情報は復旧のために保持され、コントローラーは保留中の移行を報告します。

`node reconcile` は、`--restore` が指定されない限り読み取り専用です。元のタイムスタンプ、値、および正規化されたラベルを使用して、保持されているソースサンプルを PostgreSQL と比較します。一致するサンプルは再利用され、欠損しているサンプルは Titan の永続ストレージトランザクションを通じて復元されます。ソースはそのコミット後にのみ証明（proof）を受け入れます。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` のデフォルトは `1` で、`1..2000` を受け付けます。1 ページには最大 256 エントリかつ 2 MiB までが含まれます。JSON 出力には件数、未解決のソース行、および `continuation` オブジェクトが含まれます。その `after`、`through`、`epoch` を再開するには、`--after`、`--through`、`--epoch` を使用します。確認応答（acknowledgement）が失敗した場合は、同じカーソルで再試行してください。完了した修復を繰り返しても新しいサンプルは作成されません。

ソースはリコンシリエーションプロトコルをサポートしている必要があります。未検証のエントリがない古いノードは no-op として応答します。欠損のある古いノードについては、互換性のあるアップデートまたはレビュー済みのメンテナンスワーカーを準備してください。このコマンドが暗黙的に SSH コードを実行することはありません。[履歴のリコンシリエーション](./cluster.md#reconcile-historical-metric-receipts)を参照してください。

### `omnitron node add` のフラグ {#omnitron-node-add-flags}

| フラグ | 必須 | デフォルト |
| ---- | -------- | ------- |
| `--name <name>` | はい | — |
| `--host <host>` | はい | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key`（または `password`） |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | 非表示のターミナルプロンプト、またはパイプから読み取り |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

`--ssh-secret-stdin` を指定すると、対話型ターミナルではマスクされたプロンプトが表示されます。**Enter** でパスワードまたは鍵のパスフレーズを送信し、**Ctrl+C** でノードを変更せずにキャンセルします。パイプの場合は EOF まで読み取られ、末尾の 1 つの LF/CRLF が削除されますが、スペースは保持されます。入力は 64 KiB に制限されています。シークレットがコマンドライン引数になることはありません。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

`node update` では、`--ssh-auth` で明示的に変更しない限り、シークレットはそのノードの登録済み認証方式に属します。そのため、既存の鍵認証ノードは `--ssh-auth key` を再度指定しなくても鍵のパスフレーズを受け取ります。

## Webapp（コンソール UI） {#webapp-console-ui}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron webapp build` | React + Vite バンドルをビルドします |
| `omnitron webapp start [-f]` | Console を起動し、自動起動を有効にします。`-f, --force` はこのインスタンスが所有するコンテナを明示的に置き換えます |
| `omnitron webapp stop` | このインスタンスの Console を停止し、自動起動を無効にします |
| `omnitron webapp status` | コンテナの状態と公開アドレスを読み取ります |
| `omnitron webapp open` | Console を開きます。必要に応じて自動起動の設定を変更せずに一時的に起動します |

Omnitron 0.4.13 では、CLI とデーモンに対して統一された Console ライフサイクルを提供します。`start` は稼働中のデーモンのローカル管理者ソケット、および設定されたポートと公開ポリシーを使用します。`status` と `stop` は Docker を独立して検査するため、バックエンドに障害が発生しても Console の停止が妨げられることはありません。アクティブなレビュー済みランタイムアップデートは、そのレシートが終了状態（terminal state）に達するまで Console の変更を保留します。これらのローカルライフサイクル操作には、macOS/Linux ネイティブのロック機構が使用されます。

5 つのコマンドすべてがグローバルな `--json` をサポートしています。`build` の出力には `distPath` と `durationMs` が含まれ、ビルダーのサブプロセス出力がキャプチャされます。`start` は観測された `running`、`healthy`、`port`、`url`、`autoStart` を報告し、`stop` は `stopped` と `autoStart` を報告します。`autoStart` が null の場合は、更新すべき保存済みデーモン設定が存在しなかったことを意味します。`open` はシステムのブラウザランチャーを待機し、`browserOpened` と、最初に Console を起動したかどうかを報告します。

ライフサイクルエラーは、`outcome: "not-started"`（たとえばデーモンが不在の場合）、`"unknown"`（コンテナ操作が失敗し、部分的な変更が行われた可能性がある場合）、および `"applied"`（Console のアクションは完了したものの、システムのブラウザを開くなどの後続ステップが失敗した場合）を区別します。`"applied"` という結果はロールバックではありません。再試行する前に `omnitron --json webapp status` を確認してください。


## ナレッジベース（MCP） {#knowledge-base-mcp}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron kb mcp` | AI アシスタント向けの MCP stdio サーバーを起動します |
| `omnitron kb index [--full] [--watch]` | ナレッジベースのインデックスを再作成します |
| `omnitron kb status` | KB インデックスの健全性と統計情報を表示します |
| `omnitron kb query <question>` | KB に対するクエリをテストします |

## 終了コード {#exit-codes}

| コード | 意味 |
| ---- | ------- |
| `0`  | 成功 |
| `1`  | 一般的な失敗（RPC エラー、設定エラー、ゲート失敗またはブロッカー） |
| `2`  | デーモンへの到達不可、`JSON_OUTPUT_UNSUPPORTED`、`migrate verify` のチェックサム不一致、または不完全な `stack diagnose` / `release status` 証跡 |
| `3`  | 認可の失敗 |
| `130` | `Ctrl+C`（`SIGINT`）による中断 |

`--json` 出力と組み合わせることで、あらゆる CI やエージェントパイプラインを十分に制御できます。

## ヒント {#tips}

- **`omnitron --json status | jq ...`** — スクリプトによるあらゆるチェックのために jq へパイプします。
- **`omnitron logs my-app -f --grep error`** — 注目したいパターンに絞ってフォローします。
- **`omnitron exec my-app users findById '"u_42"'`** — 引数に引用符付きの JSON 文字列を指定している点にご注意ください。
- **`up` 前の `omnitron status`** — すでに何が実行されているかを確認することで、誤った二重起動を防ぎます。
- **エージェントワークフローでの `omnitron --json`** — スタイル付きの出力は安定していないため、決してパースしないでください。

## リリース {#releases}

`omnitron release` はプロジェクトおよびランタイムのコミットからアーティファクトをビルドし、検証します。ビルド、アテステーション、アーティファクトストアの転送、および保持コマンドについては、[リリースと検証](./releases.md)を参照してください。

最後に記録されたデプロイメントと並べて現在のスタック状態、ノードの到達可能性、およびアプリケーション数を確認するには、`omnitron release status <project>` を使用します。`--json` にも同じ証跡が含まれます。終了コード `2` は、未報告の現在のリリース ID を含む不完全な応答を示しており、「何もデプロイされていない」として扱ってはなりません。`release list` および `show` はコントローラーのアーティファクトと監査履歴を説明するものであり、それらのアーティファクトが現在実行中であることを示すものではありません。

`omnitron release status <project> --inspect-installed` は、各スタックの保持アーカイブ、ブートストラップ、および報告されたフレームワークビルドに対する明示的な読み取り専用検査を追加します。これによりアプリケーションが再起動されたり、起動証跡が変更されたりすることはありません。アーカイブの SHA-256 とバイト数によって一致するすべてのカタログリリースが特定され、変更、曖昧な一致、および利用できないノードバックエンドもそのまま表示されます。JSON では、これらの結果は検証済みの起動レシートや監査履歴とは別に `installed` に保持されます。ブートストラップの一致は部分的なチェックであり、インストールまたはロードされたすべてのコードの証明にはなりません。この操作は閲覧者（viewer）も利用可能であり、ノード、アーカイブ、および時間の制限が適用されます。

## その他の運用コマンド {#additional-operational-commands}

| コマンド | 動作と主なオプション |
| --- | --- |
| `omnitron stack account <project> <stack>` | リモートスタック上でプロジェクトのアカウントツールを実行します。`--username` はアカウントを作成して生成されたパスワードをボールトに保存し、`--show` と `--census` はそれを検査します。`--remove` にはアカウント ID が必要です。ロールモデルとツール実装はプロジェクト側で提供されます。 |
| `omnitron stack maintenance <project> <stack> [action]` | デフォルトでゲートウェイのメンテナンスロックを読み取ります。`on --minutes 15` は期限付きロックを設定し、`off` はロックを解除します。 |
| `omnitron remote restart <alias> <app>` | 登録済みのリモートデーモン上で、指定されたアプリケーションを再起動します。 |
| `omnitron fleet rollout import <runtimes...>` | コントローラーアカウント配下でシール済みの Linux ビルドを受け入れます。同一のインポートでは、イミュータブルなカタログエントリが再利用されます。 |
| `omnitron fleet rollout builds` | カタログのコミット、アーキテクチャ、Node バージョン、およびダイジェストを一覧表示します。`--json` に対応しています。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | バッチを保存して適格性確認を開始します。`--stage` は一致するカタログビルドを配布します。`--apply` はすべてのノードが適格になった後にプランを送信します。`--wait` は適格性確認またはアクティベーションを追跡します。べき等な送信には `--request-id <uuid>` を使用してください。 |
| `omnitron fleet rollout apply <id>` | レビュー済みのマネージドバックエンド更新を計画された順序で開始します。 |
| `omnitron fleet rollout status [id]` | 保存されたプランと各サーバーの結果を読み取ります。追跡するには `--wait` を使用してください。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 不確実な結果を現在のノードの証跡と照合して確認します（より新しいシール済みコミットと照合する場合は `--superseded-by` を使用します）。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | リモートノード上またはローカル（`--local`）で、リリースをまたいでイミュータブルな静的アセットプールを保持します。[イミュータブルな静的アセットプール](./releases.md#immutable-static-asset-pools)を参照してください。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | レガシーインフラストラクチャバインディングの双方向 Ed25519 + X25519 承認を行う、ローカル Unix ソケットのカストディアンワークフローです。[保持されたインフラストラクチャバインディング](./infrastructure.md#retained-infrastructure-bindings)を参照してください。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | ローカルにインストールされた Agent Studio プロバイダー CLI とアダプターの準備状態を検査します。 |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | ローカルのサブスクリプションアダプターをプロジェクトワークスペースまたはプランニングルームに接続します。[Agent Studio](./studio.md)を参照してください。 |
| `omnitron fleet upgrade [nodes...]` | 登録済みノード上で Omnitron をビルドおよびインストールします。まず `--dry-run` から始めてください。`--keep` は保持するバージョン数を制御します。ダーティな作業ツリーの場合は `--allow-dirty` が必要です。 |
| `omnitron secret generate <key>` | 値を出力せずにボールトシークレットを生成します。`--bytes` は 16〜1024（デフォルト 32）、`--encoding` は base64、base64url、または hex を受け付けます。 |
| `omnitron secret copy <from> <to>` | 値を出力せずにボールトキー間で値をコピーします。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | ペアとなる RPC パスワードと bitcoind 認証値を生成します。`--user-key` と `--auth-key` が必要です。 |
| `omnitron infra inspect <project/stack>` | リモートホストのサービスを変更せずに検査します。省略可能で繰り返し指定できるセレクター: `--unit`、`--path`、`--snap`、`--config`。認証情報の設定キーは拒否されます。 |
| `omnitron audit` | コントロールプレーンの変更を新しい順に一覧表示します。`--action`、`--resource`、`--actor`、`--before` でフィルタリングできます。ページを続けるには `--before-id <entry-id>` を使用してください。2 つのカーソルオプションを併用しないでください。`--limit` は 1〜500（デフォルト 50）を受け付けます。 |

アカウントのクリーンアップモードはプロジェクトのツールに属します。`--leftovers` はセンサスを実行し、`--leftovers rehearse` はロールバックされるトランザクション内で削除をプレビューし、`--leftovers apply` はコミットされた削除を要求します。クリーンアップを適用する前に、センサス結果とプロジェクトポリシーを確認してください。

フリートプランのレシートには、各ターゲットの `backupOperations` が公開されます。プランを適用する前に、CLI と Console にそれらの ID、リビジョン、およびリソースが表示されます。完了済みのアーカイブは引き続き利用可能です。終了した試行をキャンセルする必要はありませんが、変更された試行や新しいアクティブな試行には再レビューが必要です。自動ロールバックには、プラン作成後に開始されたバックアップをキャンセルする権限はありません。

## フリートリカバリとホスト Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` は、選択したノードに対し、レシートからバンドルのアクティベーションをリカバリするよう要求します。該当する操作によって生成されたレシートを使用してください。リカバリは新規リリースではなく、任意のファイルをデプロイするためのコマンドでもありません。

`omnitron infra ingress` は、アプリケーションスタックから独立してホスト所有の Ingress を管理します。マニフェスト駆動の操作ではコンペア・アンド・スワップ（CAS）チェックに `expectedGeneration` を使用するため、古いプランが新しいオーナー状態を上書きすることはありません:

- `omnitron --json infra ingress configure <host.json>` — ホストプロキシの初回イミュータブルセットアップ
- `omnitron --json infra ingress status` — 設定済みおよび観測された世代、`ownerRevisions`、および `recoveryPending` の読み取り
- `omnitron --json infra ingress check <manifest.json>` — 読み取り専用のアドミッションチェック（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — イミュータブルなステージング + 実際の `nginx -t`（`nativeConfigValidated: true`、`ownerRevision` を返却）
- `omnitron --json infra ingress apply <manifest.json>` — アトミックなシンボリックリンク公開 + ループバック確認応答（`preparedOwnerRevision` および初期のレガシー `takeover` をサポート）
- `omnitron --json infra ingress remove <manifest.json>` — 1 つの `(project, stack, app)` オーナーを削除
- `omnitron --json infra ingress restore <manifest.json>` — `fromGeneration`、`expectedGeneration`、`expectedOwnerRevision` を使用して 1 つのオーナーをロールバック
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 別のテナントが参加する前に、初期のシーケンス 1 のレガシーオリジン引き継ぎをロールバック
- `omnitron --json infra ingress recover` — 中断された公開または引き継ぎジャーナルの照合・修復

マニフェストスキーマおよび引き継ぎの前提条件については、[ホスト所有のパブリック Ingress](./infrastructure.md#host-owned-public-ingress)を参照してください。

制御されたメンテナンスウィンドウを実施する場合は、オーナーのドメイン、TLS、予約ポートを維持したまま、各ルートのロケーションに `[{ "path": "/", "deny": 503 }]` を指定してください。サービスや静的マウントを変更する前に、検証（validate）と適用（apply）を行います。HTTPS は `503`、`Retry-After: 60`、および `Cache-Control: no-store` を返し、他のオーナーのルートはそのまま維持されます。`infra ingress restore` 用に、以前の世代とメンテナンス時のオーナーリビジョンを保持しておいてください。プライベートなレディネスチェックに合格した後にのみトラフィックを開放してください。Ingress の復元はルーティングを変更するものであり、アプリケーションのプロセスやデータは変更しません。メンテナンス状態は、明示的な公開または復元が行われるまでデーモンの再起動をまたいで持続します。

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

パスワード入力、アカウントのページネーション、アトミックなロール変更については、[Console アクセス](./access.md)を参照してください。独立して検証されたホストピン、セッション所有権、および `Ctrl+]` による切断については、[SSH ワークスペース](./terminal.md)を参照してください。

| コマンド | 結果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | オフラインのコミッショニングホスト上で、レビュー済みの登録情報に署名します。公開署名済み登録情報を書き出すには、`--key-file` と `--output` を指定してください。[オーナーリカバリ](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 実行中のデーモンからの有効な RPC 権限 |
| `omnitron access users` | 継続カーソル付きの安全なアカウントディレクトリ |
| `omnitron access create` | 非表示プロンプトまたは stdin から読み取ったパスワードでアカウントを作成 |
| `omnitron access role` | コンペア・アンド・スワップ（CAS）によるロール変更とセッション失効 |
| `omnitron access revoke` | アカウントのセッションを失効 |
| `omnitron node ssh-key` | ホストフィンガープリントの検査または明示的な信頼 |
| `omnitron node ssh` | Xec を介した対話型シェル |
| `omnitron terminal list` | この呼び出し元が所有するセッションを一覧表示 |
| `omnitron terminal close` | 所有するターミナルを終了 |

## ファイルワークスペース {#file-workspace}

`omnitron files` は、監査対象の Console ファイルサービスを共有しています。コマンドには `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish`、および `upload-abort` があります。すべて `--json` に対応しており、チェック付きの変更操作では観測された `--version` を使用します。単一のディレクトリに対しては、`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` によりアーカイブファイルまたは復元されたフォルダーを明示的に選択でき、`archive-formats --node <source> --to-node <destination>` によりノードペアをプローブできます。フラグ、例、所有権、制限、およびリカバリについては、[ファイルワークスペース](./files.md)を参照してください。

スタックの stop/status JSON には、ノードごとの確認情報を含む永続的な `stopOperation` が含まれます。応答が失われた場合は未確認扱いとなり、必要なすべてのノードが停止を確認応答するまで CLI は異常終了します。リトライ、既存の割り当てバインディング、およびアップグレードの前提条件については、[確認済みスタック停止](./projects.md#confirmed-stack-stops)を参照してください。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — 各コンポーネントの役割
- [デーモン](./daemon.md) — `up` / `down` が実際に何を行うか
- [サービスリファレンス](./services-reference.md) — 各 CLI コマンドが対象とする RPC サーフェス
- [Console](./console.md) — GUI 版の同等機能
