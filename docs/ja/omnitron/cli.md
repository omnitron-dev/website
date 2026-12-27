---
sidebar_position: 3
id: "ja/omnitron/cli"
slug: "/ja/docs/omnitron/cli"
title: "CLI リファレンス"
description: "タスク別にコマンドを検索し、レビューが承認する内容を確認して、該当するオペレーターガイドを見つけます。"
locale: "ja"
canonicalId: "omnitron/cli"
canonicalSha256: "3e88acbe54d411c7"
---

# CLI リファレンス {#cli-reference}

`omnitron <command>` は単一のバイナリです。管理コマンドは `~/.omnitron/daemon.sock` 経由で Netron RPC を使用します。ローカルのビルド、設定、およびマイグレーションコマンドは CLI プロセス内で実行され、アプリケーションのマイグレーションはデーモンが起動していなくても実行できます。

ご利用の環境におけるオプションを確認するには、`omnitron <group> <command> --help` を使用してください。このページは [API インデックスのソースリビジョン](../reference/api-index.mdx) に準拠しています。一部のコマンドには、公開済みパッケージに含まれるものより新しいコントローラーが必要です。

## 稼働中のノードを確認する {#check-a-running-node}

まずは読み取り専用の確認から始めます。`edge` をリスト内の名前に置き換えてください。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 知りたいこと | 確認先 |
| --- | --- |
| リクエストを発行したコードはどれか？ | CLI のバージョンは、リモートリクエストであってもコマンドを実行しているマシンに属します。 |
| ノード全体が更新されたか？ | 各バックエンド、オーナー、およびガーディアンの行でパッケージと Git コミットを比較します。バックエンドの引き継ぎ（handoff）によって、他のロールが以前のビルドのまま残ることがあります。 |
| 観測データは最新か？ | プロセス状態を解釈する前に、**Owner RPC**、観測データの経過時間、およびオーナーのエポックを確認してください。 |
| 稼働中のアプリに PID が表示されないのはなぜか？ | 1 つのグループに複数のプロセスが含まれることがあります。ターミナルを横に広げて、インデントされたプロセス行の名前、状態、および PID を確認してください。ダッシュは、その行に PID が提供されていないことを意味します。 |
| アプリはリクエストを処理できる状態か？ | ヘルスチェックとリリースの確認には `omnitron stack status <project> <stack>` を使用してください。オンラインのプロセスであっても、依存関係の待機中である場合があります。 |

古いピアでは、バージョンや子プロセスが省略される場合があります。`not reported` は証跡の欠落として扱ってください。自動化の場合は、`omnitron --json remote status edge` をリクエストし、返されたロールおよびアプリケーション世代を検査してください。

## 単一のスタックを検査する {#inspect-one-stack}

質問を選択し、`omnitron stack list` から取得した名前を入力してください。このビルダーは読み取り専用コマンドのみをフォーマットします。入力した名前はブラウザ内に留まります。生成されたコマンドは、対象のコントローラーに対してご自身で実行してください。

<StackInspection hydrate="visible" locale="ja" />

たとえば、最初にスナップショットを取得し、その後同じプロセスに対する 2 回の健全な観測結果を待機します。`reports` と `dev` はご自身のプロジェクト名とスタック名に変更してください。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**なぜ 2 回待機するのか？** 観測の合間に置き換えプロセスがオンラインになる可能性があるためです。CLI は、リリース、起動、およびインフラストラクチャの証跡とともに、各プロセスの世代、PID、および再起動回数をチェックします。ID に変化があった場合は、新しい 2 回一組の観測が開始されます。タイムアウトした場合、スタックは変更されません。

前提条件が欠落している場合は、起動を決定する前に[予定された変更を確認](#stack-management)してください。リモート転送の場合は、操作を[デプロイ記録](#trace-a-deployment)と比較してください。また、[Console で同じスコープを確認する](./console.md#workspace-and-stack-scope)こともできます。

## グローバルオプション {#global-options}

| オプション / 環境変数 | 効果 |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | 機械可読な JSON を出力し、スピナーや装飾を抑制します   |
| `--version`                               | CLI のバージョンを表示します                           |
| `--help`                                  | コマンドごとのヘルプを表示します                       |

`--json` をサポートするコマンドは、stdout に単一の `{ "ok": true, "data": ... }` 結果を返し、エラー時は stderr に `{ "ok": false, "error": ... }` を出力します。機械出力は明示的なアクション契約です。未対応のコマンドは、**アクションを読み込む前または実行する前に**フラグを拒否し、終了コード `2`、コード `JSON_OUTPUT_UNSUPPORTED`、および `outcome: "not-started"` を返します。操作を実行してから出力についてエラーを出すことはありません。これは `OMNITRON_OUTPUT=json`、ネストされたコマンド、およびエイリアスにも適用されます。

JSON 対応と宣言されているコマンドが結果を返さずに終了した場合、`JSON_OUTPUT_CONTRACT_VIOLATION` および `outcome: "unknown"` が報告されます。この場合、操作は完了している可能性があるため、再試行する前に状態を確認してください。有限コマンドは終了前に出力を検証し stdout と stderr をフラッシュするため、大規模なログエクスポートを別プロセスへパイプしても欠損なく完了します。JSON 結果と終了ステータスの両方を確認してください。

## コマンドインデックス {#command-index}

| グループ | コマンド |
| ----- | -------- |
| **デーモンライフサイクル** | `up`, `down`, `ping`, `kill` |
| **バックエンドのインストールと置き換え** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **コントローラービルド** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **リリース承認** | `stack check-release <project> <stack> <id>` |
| **開発 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **プロジェクト** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **トポロジ** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **スタック** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **アプリライフサイクル** | `start`, `stop`, `restart`, `reload` |
| **情報** | `list` (エイリアス `ls`), `status`, `config`, `init` |
| **監視** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **スケーリング** | `scale` |
| **診断** | `doctor`, `inspect`, `exec`, `env` |
| **データベーススキーマ** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **リモート** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **フリート** | `fleet status`, `fleet health`, `fleet metrics`, [Linux システム配信](./cluster.md#linux-system-delivery), [ゲートウェイステージング](./releases.md#prepare-gateway) |
| **クラスター** | `cluster status`, `cluster step-down` |
| **シークレット** | `secret set`, `secret get`, `secret list`, `secret delete` |
| **デプロイ** | `deploy app`, `deploy build`, `rollback` |
| **インフラストラクチャ** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset` |
| **パイプライン** | `pipeline list`, `pipeline save`, `pipeline run`, `pipeline status`, `pipeline cancel` |
| **バックアップ** | `backup create`, `backup list`, `backup restore` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **ノード** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **アクセス** | `access show`, `access users`, `access create`, `access role`, `access revoke` |
| **SSH** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **ナレッジベース** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## トポロジワークスペース {#topology-workspace}

`omnitron topology refresh <project> [stack]` は、アプリケーションを起動せずにブートストラップ依存関係宣言をプライベート SQLite に明示的にキャプチャします。管理者権限が必要であり、上限付きの独立したリーダープロセスを使用し、最後に成功したメタデータを保持したままアプリケーションごとの失敗を返します。グラフの読み取りは閲覧者も引き続き利用できます。アプリケーションまたは依存関係の再ビルド後にリフレッシュを実行し、`project topology` または `topology show` でソース／キャプチャ時刻とカバレッジ警告を確認してください。

独立して所有されるローカルスタック向けに準備された候補の宣言を読み取るには、`omnitron topology refresh <project> <stack> --release <id>` を使用してください。管理者は、以前のリリースが稼働している間にそれらをキャプチャできます。[ローカルリリースの準備](./releases.md#pin-a-local-stack)を参照してください。

`omnitron topology show <project> <stack>` は、設定済み（configured）、目標（desired）、および観測済み（observed）の配置を読み取ります。`export` はポータブルな JSON を書き出し、`draft <project> <stack> <file>` はリビジョン保護された下書きを保存し、`plan` はそれを検証し、`apply <project> <stack> <plan-id>` はそのターゲットを受理します。受理によって実行可能設定が変更されたりマイグレーションが実行されたりすることはありません。[トポロジのレビュー、権限、および制限](./topology.md)を参照してください。

## データベースマイグレーション {#database-migrations}

`omnitron migrate [status|verify|up|down]` はデフォルトで `omnitron.migrations.ts` を使用します。`--config` は設定を選択し、`--daemon` はデーモンデータベースを明示的に選択します。`up --dry-run` はプレビューを実行し、`up --to NAME` はプレフィックスを選択し、`down --steps N` はサフィックスをロールバックします。整合性が不明または不一致の場合、`verify` は終了コード 2 で終了します。`up` および `down` の直接実行にはスタンドアロンインストールが必要です。クラスター化されたコントローラーのスキーマ変更には、レビュー済みのバックエンドスキーマワークフローを使用してください。[マイグレーションの設定とリカバリ](./migrations.md)を参照してください。

## バックエンドの置き換え {#backend-replacement}

`backend status --json` は、実行中のデーモンが常駐実行をサポートしているかどうかを報告します。`backend upgrade <sealed-dist> --check` は、候補アーティファクトとロールバックアーティファクトを検証します。`--check` を指定しない場合、常駐モードのバックエンドのみを置き換えます。`backend abort <checkpoint>` は退役前に準備をキャンセルします。`backend recover <checkpoint>` は無関係な稼働中のバックエンドを強制的に置き換えることを拒否し、起動選択の公開が中断された場合に検証済みの後継を整合できます。公開バックエンド API が利用できない状態で中断されたアクティベーションを読み取り専用で検査するには、`--check`（`omnitron --json backend recover <checkpoint> --check`）を渡します。`--check` は制御権の付与、レシートの書き込み、バックエンドの起動を一切行いません。復元された準備済みソースが準備完了証明書を公開した後に `unconfirmed` 保留状態で終了したマネージド macOS ユーザーインストールの場合は、`omnitron --json backend recover --certified-source --check` を実行して証明済みレコードを検査し、`omnitron --json backend recover --certified-source --review <sha256>` を実行して、チェックポイント引数やその他のリカバリフラグと組み合わせることなく同一リリースの継続を承認します。位置引数のチェックポイントと一緒に `--review` を渡すことは拒否されるため、検査によって誤ってリカバリが実行されることはありません。

`omnitron backend install <sealed-runtime>` は、検証済みリリースをアクティベートせずに永続ストレージへコピーします。`omnitron backend installation --json` は、起動選択と未完了のアクティベーションを報告します。`omnitron backend select <sha256>` は、バックエンドと実行オーナーが停止している間にのみ、インストール済みリリースを選択します。実行中のインストール環境では `backend upgrade` を使用します。これは、準備完了後に選択をコミットし、ロールバックを保持します。安定したランチャーは `$OMNITRON_HOME/runtime/bin/omnitron` です。

ランチャーは選択された CLI に追従しつつ、リカバリ用に独立した管理ブートストラップを保持します。以前のアップデートでランチャーが古いリリースのままになっている場合は、現在の CLI で `omnitron backend launcher --json` を実行してください。これにより、選択されたインストール済みランタイムが検証され、インストールロック下でランチャーがアトミックに更新されます。別のバックエンドの選択や、サービス・アプリケーションの再起動は行わず、未完了のアクティベーションがある場合は拒否します。通常のヘルプやバージョン呼び出しは、完全なバックエンドアーティファクトの受け入れを繰り返すことなくプライベート選択を読み取ります。バックエンドの起動と移行では、引き続き封印されたランタイム全体の検証が行われます。

オーナーの再起動をスケジュールする前に、候補をインストールし、その CLI をインスタンスに対して実行します。

```sh
omnitron --json backend select <installed-sha256> --check
```

結果には、現在および提案されたリリースとマイグレーション範囲が示されます。このチェックはアプリケーションがオンラインの間にも実行できます。選択では、バックエンドとオーナーが停止した後、インストールロック下でチェックが再実行されます。クラスターコーディネーションが無効化された独立監視型ワーカーは、両方のリリースにおける完全な SQLite マイグレーションレジストリを比較します。コントローラー、登録済みワーカー、および証明されたマネージドロールを持たないインストール環境は、両方のレジストリを比較します。ワーカーのマイグレーションに変更がある場合は、個別のデータ移行が必要です。コールド選択チェックが成功しても、ライブオーナーとの互換性が証明されるわけではありません。その判断には `backend upgrade --check` を使用してください。

ウォームバックエンドのレビューには、コントローラーとガーディアンの両方で `backendHandoffReviewProtocol: 1` が必要です。`backend upgrade <sealed-dist> --check --json` は、レビュー対象のコントローラー、設定ダイジェスト、および正確なバックアップ試行を報告します。適用時には、それらの所有されている試行のみをジャーナルリビジョンを通じてキャンセルできます。候補は退役前に凍結されたチェックポイントを依然として検証します。レビューによってリカバリ証明書が公開されることはありません。不明な結果や新しいバックアップ試行がある場合、移行はブロックされます。スタンドアロンのアップグレードはそのコマンド内で新たに受け入れ判定を行います。個別の `--check` は検査であり、永続的な承認ではありません。Fleet および local-sync プランは、呼び出しをまたいでレビュー済み権限を保持します。

サポートされている独立サービスでは、`omnitron backend guardian prepare <sealed-runtime>` がプライベートな移行プランを記録します。`omnitron backend guardian apply <plan>` は、実行オーナーとアプリケーションプロセスを保持したままプランを適用または再開します。更新されたガーディアン配下で既存のバックエンドリリースが復元されます。

`omnitron backend schema prepare <sealed-runtime>` はマスターデータベースを読み取り、明示的にレビューされた互換性のある追加変更に対するプランを保存します。`omnitron backend schema apply <plan>` は、共有マイグレーションロック下でそのプランを適用または再開します。ロールバック後、`prepare <sealed-runtime> --from-plan <applied-plan>` は、元のランタイムと正確なデータベース履歴を確認したうえで、すでに適用された同じ拡張を修正済みの候補にバインドします。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` では、2つの封印済みリリース間でのアップグレードまたはロールバックに、その正確な適用済みプランが必要です。レガシーブリッジ、変更された定義、外部データベース、およびローカルノードのスキーマ移行は拒否されます。

**Omnitron 0.4.13 以降:** `backend select <installed-sha256> --schema-plan <applied-plan>` は、すでに適用されたマスター拡張後のコールド選択を許可します。このコマンドは、プライベートに公開されたレシート、元の封印済みリリース、実際のデータベース、および完全なマイグレーション履歴を検証します。以降の候補は、プランのターゲットと完全に同一のマスターおよびノードのマイグレーションツリーを持っている必要があります。このコマンドはデータベースを検査するだけであり、マイグレーションを適用したり、新しい拡張を承認したりすることはありません。実際の選択には、引き続き停止されたバックエンドとオーナーが必要です。`--check` は通常のインフラストラクチャレビューも実行し、別の操作が未解決のままの場合は拒否することがあります。

`backend upgrade --check` には候補側の CLI を使用してください。これにより、ドレインや委譲の前にオーナーの宣言済みライフサイクルコントラクトが確認されます。互換性のないオーナーの場合は、計画的なオーナー移行が必要です。バックエンドが報告する場合、`backend status --json` には `execution.ownerCapabilities` が含まれます。

### 実行オーナークラッシュ後のリカバリ {#recover-after-an-execution-owner-crash}

オーナーが異常終了すると、アプリケーションプロセスが生存したまま残ることがあります。新しいオーナーはそれらのネイティブプロセスハンドルを引き継ぐことができず、通常の起動では同一ブート内の異常終了レシートが拒否されます。生存しているアプリケーションを停止する前に、クラッシュの証跡を保持し、ノード固有のドレインおよびロールバックを準備してください。

launchd を使用する macOS、または systemd システムサービスを使用する Linux では、`omnitron backend owner-reconcile prepare <worker-pids>` によってプライベートなリカバリプランが封印されます。クラッシュ前に記録されたすべてのアプリケーション、ワーカー、および子孫 PID を、Node 以外のプロセスも含めてカンマ区切りリストで指定してください。このプランはプロセスのライフタイム、ホストのブート、設定されたサービス、コントローラージャーナル、および異常終了オーナーレシートをバインドします。Linux では設定された cgroup も記録されます。macOS では launchd ドメイン、ネイティブブートセッション、観測された子孫、および保持されているプロセスグループが記録されます。このコマンドはプライベートなプランおよびシールレコードのみを書き込みます。SQLite を開いたり、サービスを停止したり、アプリケーションにシグナルを送ったりすることはありません。変更されたプランやレガシーな未封印プランには、新たな準備が必要です。

別途承認されたドレインの後、`omnitron backend owner-reconcile acknowledge <absolute-plan>` を実行するには、古いオーナー ID が停止していること、設定された両方のサービスが停止していること、観測された所有権グループが空であること、記録されたすべてのライフタイムが終了していること、およびカーネル内に実行ソケットが存在しないことが必要です。不明または不完全な観測、変更された設定・ジャーナル・ブートセッション・プランがある場合、リカバリは拒否されます。古くなったことが証明されたオーナーソケットのみが削除可能です。元の異常終了レシートはアーカイブされ、正常終了を主張するように書き換えられることは決してありません。

macOS では、この証明は指定された ID、観測された子孫、および保持されているプロセスグループを対象とします。通常の launchd ユーザーには cgroup に相当する封じ込め機能がないため、そのコホートに一度も記録されずにすでにデタッチおよび再親化されたプロセスを確実に発見することはできません。独立して記録された子孫を含め、ドレインを監査してください。プロセス名検索が空であることを証跡として扱わないでください。ネイティブの `ps`、`launchctl`、`sysctl`、および `lsof` による観測がすべて成功する必要があります。

macOS のブートフェンスには、プロセスライフタイム検査と共有される `kern.bootsessionuuid` を使用します。歴史的な `kern.boottime` テキストは、同じカーネルが稼働し続けている間にもドリフトする可能性があり、タイムスタンプが変化しても再起動の証明にはなりません。ダーティなレガシーレシートは、そのテキストが異なっていても明示的な整合が必要です。新しいプランは、完全な元のレシートとそのハッシュを保持しつつ現在の UUID をバインドします。ブート時刻テキストに基づく古いプランは再度準備する必要があります。真にクリーンなレガシーレシートは、引き続き通常起動の対象となります。レガシーまたは不正な形式のログライター ID は、その PID が生存している間は未確認のまま留まります。診断情報にその不確実性が説明され、ネイティブでの終了が確認された後にのみリカバリが続行されます。

互換性のある代替オーナーは、アプリケーションを起動する前にカーネルロック下で承認を一度だけ消費します。Linux では `flock` を使用し、macOS ではネイティブの `lockf` を使用します。ヘルパーの終了後も Node はロックされたファイル記述子を保持します。プロセスが終了すると、ロックファイルを削除したり古い PID を信頼したりすることなくロックが解放されます。また、永続的な消費レコードにより、最終的な承認公開が失敗した場合のリプレイも防止されます。これらのプライベートレコードは偶発的な競合や中断されたリカバリから保護するためのものであり、同じファイルシステム UID を持つ別プロセスに対する証明ではありません。

起動に失敗した場合は、新しいプランと新しいネイティブ証跡が必要です。このリカバリコントラクトを持たない古いランタイムは、代替オーナーが真にクリーンなシャットダウンを完了した後にのみ復元できます。別のオーナークラッシュ後に無条件の旧バイナリへのロールバックが可能であると保証しないでください。孤立プロセスの自動引き継ぎは実装されていません。

[要件、初回移行、およびリカバリ](./backend-handoff.md)を参照してください。

## ローカルランタイムの更新 {#local-runtime-updates}

`omnitron runtime` はネイティブアーティファクトの検証を担います。`omnitron runtime update`
は、ローカルのスーパービジョン、Console、および記録されたスタックのレビュー済み移行を担います。

| コマンド | 結果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 候補を実行せずに、シール済みファイル、リンク、実行ビット、およびホスト互換性を検証します |
| `omnitron runtime update prepare <runtime>` | 検証済みの候補をインストールし、現在のインストール、スタック選択、インフラストラクチャ、およびリカバリプランを記録します |
| `omnitron runtime update apply <digest>` | その正確な SHA-256 プランを再確認して 1 回適用します |
| `omnitron runtime update status [digest]` | 永続的なレシートをオフラインで読み取ります。ダイジェストを指定すると、インストール済みの候補もチェックします。 |
| `omnitron runtime update reconcile <digest>` | 操作の停止、起動、または再実行を行わずに、完全に観測されたサービング中の候補を受け入れます |
| `omnitron runtime update recover <digest>` | シャットダウン前に中断されたアドミッションを解放するか、プロセス移行後に以前のインストールを復元して検査します |

ローカル更新中の進捗状況を確認するには、`omnitron runtime update status` を実行します。
エージェントは、デーモンが停止しているときや候補が利用できないときでも、`omnitron --json runtime update status --journal`
を使用してレシートを読み取ることができます。`receipt.phaseEnteredAt` には、アップデータが各フェーズに最初に入った時刻が記録されます。
検証済みの実行可能パスを取得するには、`omnitron --json runtime update status <digest>` をリクエストしてください。

クリーンな Omnitron チェックアウトから Xec を実行して更新を準備します。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

適用する前に、返されたスコープ、準備条件、およびリカバリの制限事項を確認してください。
`pnpm exec xec update local-sync --review <digest>` は移行を実行し、一覧にあるアプリケーションを再起動する場合があります。
応答が中断された後は `pnpm exec xec update local-sync --status` を確認し、不確実な操作を繰り返さないでください。
候補がすでにレビュー済みの状態を提供している場合は、`pnpm exec xec update local-sync --review <digest> --reconcile` を使用します。
復元には `pnpm exec xec update local-sync --review <digest> --rollback` を使用します。
キャッシュディレクトリは現在のユーザー専用である必要があります。Xec は同じコミットとネイティブ Node プロデューサーに対して検証済みランタイムを再利用します。
チェックアウトが変更された場合は新しい準備が必要です。開発チェックアウトでは、その正確なコミット、プラットフォーム、アーキテクチャ、および Node バージョンに対応する完了済みのローカルリリースビルドも検出します。
バイト列は、別のビルド、アーカイブコピー、または CI リクエストを行うことなく、使用前にローカルで検証されます。
選択されたアーティファクトが無効な場合、別のビルドへ暗黙的にフォールバックするのではなく検証が失敗します。準備段階ではランタイムは有効化されません。

**Omnitron 0.4.13 以降:** ホストの準備では、検証済みターゲットのプロセスローカルなファイルシステム証明が保持されます。
再利用時には、同じ内容を再読み込みすることなく、すべてのエントリの識別情報、パーミッション、所有権、および変更時刻がチェックされます。
ファイル、リンク、またはマニフェストが変更されると、その証明は無効になり、古いバイト列を復元しても復活しません。
新しいプロセスや別のコピーは独立して検証を行います。シリアライズされたパスと SHA-256 だけで検証のスキップが許可されることはありません。

パッケージングでは、最大 4 つの独立したパッケージをまとめてコピーします。インストールでは、最大 16 個の通常ファイルをまとめてフラッシュし、その後、配下のエントリに続いてディレクトリをフラッシュします。
各フェーズは、失敗を返す前に受け付けた I/O の完了を待ち、インストールは検証と永続化が成功した後にのみ公開されます。
これらの上限により、バックアップ、ライブ状態、またはロールバックのアドミッションを変更することなく、直列処理の作業量を削減できます。

`1ffcb13c` を含む Omnitron リポジトリのビルドでは、`local-stage` はシール済みランタイムがインストールされるとすぐにインストールレシートを返します。
`local-sync` はレビュー用に準備されたプランを返します。一時ビルドディレクトリは別プロセスによって回収されます。
クリーンアップを検査する際は、同じ `OMNITRON_DEV_CACHE` を維持してください。

登録されている各ワークスペース、最後の削除試行、およびエラーを確認するには、`pnpm exec xec update local-cleanup --status` を実行します。
中断後に再開するには、`pnpm exec xec update local-cleanup` を実行します。ワーカーは削除前にディレクトリの識別情報とビルドロックを確認します。
インストール済みのランタイムと更新レシートは、クリーンアップ中も引き続き利用できます。

準備は実行中の作業に対して読み取り専用です。そのプランには、更新の適用によってキャンセルされる可能性のある、ローカルで所有されている正確なバックアップ試行が明記されます。
復元、不明な結果、およびローカル所有権が確認されていない操作は引き続きアドミッションをブロックします。これらがキャンセル成功として扱われることはありません。

準備されたアプリケーションのヘルス状態は、最終検証まで受け入れの最低基準として維持されます。
`apply` の実行時、より悪いヘルス状態はアドミッションやプロセス変更の前に拒否され、レビュー済みのプランがより弱いベースラインに置き換えられることはありません。
改善のみであればダイジェストは維持されます。アプリケーション世代、設定、ロール、インフラストラクチャなどのその他の変更には、引き続き既存のチェックが必要です。
これにより、ワーカーのローテーションが以前のプランと互換性を持つようになるわけではありません。
[実装および有効化の境界](./backend-handoff.md#choose-the-update-mechanism)を参照してください。

プライベートな再起動スナップショットは、完全な整合性ダイジェストを保持します。再起動インテントの比較ではプロジェクトの `loadedAt` タイムスタンプのみが除外されるため、同一の定義を再読み込みしてもプランは無効になりません。設定、起動順序、環境、リリース選択、およびオーナー/インベントリの識別情報は引き続きバインドされたままです。

最終受け入れでは、15 分間の単一の期限内でロール、アプリケーション、ヘルス、ソースウォッチ、保持された起動定義、Console、およびネイティブコンテナを監視します。
明示的に保留中の起動または準備完了の観測は、そのバジェット内に確定させることができます。変更されたインテントまたは外部所有権は即座に拒否されます。
読み取りの欠落や期限切れの観測が発生すると、健全である可能性のある候補を自動的に退役させることなく `recovery-required` が記録されます。
レシートを検査して完全なサービング状態をリコンサイルするか、リカバリをリクエストしてください。どちらの操作も不確実な起動を繰り返すことはありません。

`af43c7e3` でビルドされた CLI は、期限切れのバジェットを `details.timeoutMs` に報告します。
サブシステムが保留中の観測を提供した場合、`details.lastObservation` はそのステージ、理由、および報告された PID を特定します。
更新をオフラインで検査すると、同じ理由が `receipt.error` に表示されます。`console` 観測は保留中の Console 公開を特定でき、`applications` 観測は新しいプロセス世代を待機しているアプリケーション名を特定できます。

レビュー済みのダイジェストを適用すると、最初に `draining` が記録されます。`d52ccdde` を含むビルドでは、`consolePublication` を持つプランは、現在の Console とアプリケーションがサービスを提供している間に新しい nginx コンテナを割り当てます。
そのネイティブ ID、ポート、設定、およびマウントされたビルドはプランと一致する必要があります。
レシートには、割り当ての開始時刻と終了時刻が `consoleAllocation.target` に記録されます。古い Console がアドレスを解放すると、コントローラーはその同じコンテナを起動し、HTTP 経由でビルドスタンプを読み取ります。失われた Docker 応答は、記録された ID と照合して調整されます。

`d52ccdde` を実行している macOS インスタンスでは、元の nginx コンテナがまだ Console 名とポートを所有している間に launchd がサービスの停止を完了することがあります。
その場合、更新は `The canonical Console belongs to another allocation` を報告し、アプリケーションの起動を保留します。
このビルドでは、同じエラーがリカバリをブロックすることもあります。オペレーター支援によるリカバリをスケジュールする前に、`plan.consolePublication.containerId` 内の元の ID、割り当てレシート、および HTTP 経由で提供されているビルドを検査してください。
サービング中の識別情報が確立されるまで、既存のコンテナとその設定を保持してください。

`d1068168` でビルドされたコーディネーターは、スーパーバイズされたシャットダウンの後にどのコンテナがパブリック名を保持しているかを検証します。
選択されたコントローラーを起動する前に、レビュー済みの先行コンテナを完全な Docker ID で解放します。
Docker が応答を失った場合、リカバリは同じ退役レシートを使用してその ID を観測します。パブリック名に別のコンテナが存在する場合は、操作がブロックされます。
準備完了済みの割り当てを再確認しても、最初に準備完了になった時刻は保持されます。

アドミッション時、コントローラーは新しいバックアップを一時停止し、プランに記載されている未完了の試行をキャンセルできます。
すでに完了した試行は、再実行されることなくそのまま観測されます。その後コントローラーは、プロセスを停止する前に新しいリカバリ証明書と変更されていない再起動インテントを要求します。
新しいバックアップ試行やアクティブなリビジョンの変更があった場合は、新しいレビューが必要です。サービング中のコントローラーは、このアドミッションコントラクトに対して `runtimeRestartAdmissionProtocol: 1` をアドバタイズします。

一時停止はバックエンドの置き換えをまたいで維持されます。新しいコントローラーは、スケジュールを復元してバックアップ効果を受け入れる前に、同じネイティブ更新レシートを読み取ります。
CLI 応答が失われた場合でも、`accepted`、`rolled-back`、または `aborted` が永続化された後に保存済みのスケジュールが再開されます。
保持されている間、単一のスコープ付きオブザーバーが 1 秒後にレシートを再確認します。不明なバックアップクレームをクリアしたり、オペレーターのスケジュールを書き換えたりすることはありません。
`omnitron backup schedules` は一時停止を報告し、その JSON の `admission` フィールドには更新ダイジェスト/フェーズ、または証拠が欠落しているか無効な場合の `unconfirmed` の理由が含まれます。

シャットダウン前にアドミッションが失敗した場合、更新は自身の一時停止を解放して `aborted` を記録し、アプリケーションはロールバック再起動なしで続行します。
解放確認応答が失われた場合、レシートには `draining` が残ります。そのフェーズをリカバリしても、アプリケーションを停止または復元することなく、同じプランのアドミッションのみが解放されます。
`omnitron backend status` は引き続きすべてのアクティビティとリカバリブロッカーを報告します。

すべてのスタックに正確な保存済みのインフラストラクチャ保持レビューがすでにある場合を除き、ロールバックバックエンドもレビュー済みのスタック起動をサポートしている必要があります。
新しい候補をインストールしても、以前のランタイムにこの機能は追加されません。古いインストールの場合は、まず `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` でバックエンドのみの移行を確認してください。
その移行がレビューされて有効化された後、再度 `local-sync` を準備します。
バックエンドのみのステップではオーナーとアプリケーションが保持され、後続のローカルプランではそれらの再起動がカバーされ、オーナーのロールバック用にアップグレードされたバックエンドが保持されます。
スコープとリカバリコントラクトについては、[バックエンドハンドオフ](./backend-handoff.md)を参照してください。

プログラムによる検証ツールは、`@omnitron-dev/omnitron/runtime-artifact` から `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest`、または `runtimeDigestRecord` をインポートします。
`inspectRuntimeArtifact` は、検証済みファイルシステムスナップショット（`RuntimeArtifact`）に対する `assertUnchanged()` チェックを返します。
スナップショットが変更されると証明は無効になります。これは実行や有効化のための永続的な認可ではありません。

## デプロイメントを追跡する {#trace-a-deployment}

**Projects → Deployments** を開き、対象のスタックを選択します。追跡している操作とリリース ID および受信側を照合します。転送の完了は配信のみを確認するものです。ウィンドウを閉じる前に、起動状態と各世代のヘルスを確認してください。

| ステージ | コマンドと証跡 |
| --- | --- |
| ビルド | `omnitron release plan-build <project> <stack>` は、選択した発行者と固定されたプロジェクトおよびフレームワークのコミットに対する Pipeline 定義を書き込みます。保存する前に出力ファイルを確認してください。 |
| 検査 | `omnitron pipeline show <id>` は、環境変数の値を含む保存済みの定義を読み取ります。出力は非公開に保ってください。実行状態の確認には `omnitron pipeline status <runId>` を使用します。 |
| リカバリーコピーの検証 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` は、登録済みノード上の停止した PostgreSQL および MinIO のコピーを検証します。 |
| マイグレーションのリハーサル | `omnitron stack prepare-rehearsal <project> <stack> <release>` は物理検証の実行を使用します。その後、`omnitron stack rehearse-migrations <project> <stack> <release>` がそのプライベートコピー上でレビュー済みのアプリレジストリを実行します。 |
| 書き込み後の戻しテスト | `omnitron stack plan-recovery <project> <stack> <release>` は、戻しリリース、プローブコミット、および QA ノードに紐付けられた定義を生成します。その QA ステップでは、固定された検証器と入力を用いて `omnitron pipeline qualify-recovery` が実行されます。 |
| アドミッションの確認 | `omnitron stack check-release <project> <stack> <release>` は、ターゲットがこのリリースを受け入れるかどうかを報告します。何かを停止する前に、ブロッカーを確認してください。 |

### 失われた応答を復旧する {#recover-a-lost-reply}

まず `omnitron pipeline reconcile <runId>` で元の実行を検査します。調整（reconciliation）はレシートを読み取ります。応答が欠落しているだけでは、受信側がすでに処理を実行したかどうかを判断できません。

- 選択したリリースについて、`omnitron stack confirm-start <project> <stack>` で**実行中の世代を確認**します。元の `--release`、`--manifest` ダイジェスト、および `--node-id` を指定してください。これにより、別のコピーを起動することなく実行中のアプリケーションを確認します。
- 完全停止については、`omnitron stack confirm-stop <project> <stack>` で**元の操作を確認**します。`--operation`、`--source-node`、および `--source-host` をレビュー済みの停止操作と一致させてください。
- 中断されたローカルアップデートについては、`omnitron runtime update resume-apps <digest> <project> <stack>` により、前提条件の失敗後にスキップされたアプリケーションをプレビューします。`--review` を指定する前に、提示されたリストを確認してください。

### 中断されたインストールを検査する {#inspect-an-interrupted-installation}

中断されたパッシブステージについては、適格なインスペクターとともに `omnitron fleet rollout inspect-stage-fence <node>` を使用します。対応する Linux 管理者コマンドは `omnitron service inspect-stage-fence` です。`omnitron fleet rollout recover-stage-fence` またはそのローカル版である `omnitron service recover-stage-fence` を使用する前に、観測結果を保持し、ホストおよび再起動の証跡を確認してください。

`omnitron service recover-installation` は、停止したインストーラーとそのリースをレビューします。登録済みインスタンス上でレビューされたリースのみを廃止してください。内部的な `omnitron fleet retain-bundles` ステップはマネージドワークフローに属します。そのレシートは実行記録とともに保管してください。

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
| `--master` | 初回実行時: クラスターのマスターとして設定 |
| `--slave [host:port]` | 初回実行時: スレーブとして設定（任意のマスターアドレス指定可） |
| `--webapp` / `--no-webapp` | コンソール UI の自動起動を切り替え |

フォアグラウンド起動は、CLI の終了ハンドラーではなくデーモンライフサイクルに制御を返します。プロセスは初期化後も RPC の提供を継続し、シャットダウンは Titan が処理します。デーモンがすでに実行中の場合、別の `up --foreground` はその状態を報告し、2 つ目のコントローラーを起動せずに終了します。

### `omnitron down` {#omnitron-down}

デーモンを停止します。このスタンドアロンインストールが所有するすべての管理対象プロジェクト、スタック、およびインフラストラクチャコンテナーをグレースフルに停止します。グローバルの `--json` をサポートし、シャットダウンに失敗した場合やデーモンに到達できない場合は 0 以外の終了コードで終了します。

### `omnitron release preflight` {#omnitron-release-preflight}

ビルドツールの利用可能性、設定されたビルダーのキャパシティ、実行中およびキュー内のジョブ、ならびに共有ストアへの公開のサポート状況を検査します。CI やパイプラインゲート向けに `--json` をサポートします。

### `omnitron release builds [project]` {#omnitron-release-builds}

コントローラーのビルドジョブを一覧表示します。オプションで登録済みの 1 つの `[project]` に絞り込むことができます。エージェントや CI クライアント向けに `--json` をサポートします。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

ゲート、進捗、および最後のエラーを含め、ID で単一のビルドジョブを読み取ります。ジョブが完了するまでフェーズの遷移を監視するには `--follow` を指定します。`--json` をサポートします。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

他のプロジェクトが保持しているスロットに影響を与えることなく、キュー内または実行中の単一のビルドジョブを ID でキャンセルします。`--json` をサポートします。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Console のデプロイダイアログと同じ読み取り専用メソッドを使用して、ローカルまたはリモートスタックに対するデプロイメントのアドミッション判定を読み取ります。`--json` をサポートし、拒否された場合は 0 以外の終了コードで終了します。

| オプション | 効果 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: 同じオーナーおよび保持されたコンテナー上でのアプリケーション再起動をレビュー |
| `--prepared <digest>` | 準備済みの正確な置換ソースを再確認 |
| `--recovery-release <id>` | マイグレーション済みスキーマでの書き込みが適格認定された戻しリリースをレビュー |
| `--recovery-run <uuid>` | リカバリーリリースのネイティブ適格性確認実行 ID |
| `--recovery-probe <commit>` | 適格認定されたアプリケーションリカバリープローブの完全な Git コミット |
| `--first-write` | 追加マイグレーションに対する監視対象アプリケーションおよび初回書き込みアドミッションを検査 |
| `--verify-run <uuid>` | 初回書き込み検査中にネイティブのクローズ済み物理コピーを再読み取り |

### `omnitron ping` {#omnitron-ping}

デーモンがソケット上で応答するかどうかをプローブします。終了コード `0` は到達可能を意味し、0 以外はデーモンが停止しているか到達不能であることを意味します。`--json` をサポートします。

### `omnitron kill` {#omnitron-kill}

`omnitron down` が応答しない場合に、ローカルのデーモンプロセスを強制終了します。アプリケーションのグレースフルなドレインは行われないため、実行後は実行中のプロセスおよびオーナーのレシートを確認してください。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

プラットフォームのプロセスをオペレーティングシステムに登録します。レジデントモードでは、オーナーがアプリケーションを実行し続け、独立したガーディアンがバックエンドを監視します。カップルドモードでは、デーモンがアプリケーションプロセスも所有するため、デーモンの障害によってアプリケーションが中断される可能性があります。OS 監視とアプリケーション監視はそれぞれ別の責務を持ちます。

| コマンド | 効果 |
| --- | --- |
| `omnitron service install` | OS 監視を登録（レジデントモードではバックエンドおよびオーナーの停止が必要） |
| `omnitron service install --prepare` | プロセスを停止せずに独立したオーナー/バックエンドのサービス定義を準備 |
| `omnitron service install --prepare --owner-runtime <sha256>` | 選択されたガーディアン/バックエンドとは別に、インストール済みのオーナーバージョンを準備 |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 専用の Linux サービスアカウントが、確認済みの監視レコードを公開し、以前のレコードを保持します。 |
| `omnitron service system-pair <action>` | ホスト管理者が専用の systemd ペアをレビュー、インストール、または起動します。インストールおよび起動には正確なレビューが必要です。 |
| `omnitron service uninstall` | 監視対象のデーモンを停止し、サービスを削除 |
| `omnitron service status` | OS が監視しているかどうか、および OS が報告する状態 |

準備処理では、デフォルトで両方のロールに選択されたシールドランタイムが割り当てられます。`--owner-runtime` を指定すると、すでにインストールされ検証済みの別のオーナーを完全な SHA-256 で選択します。そのネイティブ実行可能ファイルと宣言されたケーパビリティは、選択されたバックエンドの要件を満たしている必要があります。レビュー済みのシャットダウンの後、同じオーナーハッシュ、選択されたバックエンドハッシュ、およびサービススコープでインストールしてください。別のインストール済みロールをレビューするには、停止状態で `service install --prepare` を再度実行します。保存されたプランは、引き続き同じインスタンス、実行ディレクトリ、スコープ、およびネイティブサービスに属している必要があります。検証済みのプライベート環境は、現在のシェルに存在しないシークレットを含め、そのまま保持されます。無効な保存レコードがある場合、準備は拒否されます。インストールではランタイム操作ロックの下で厳格なロール一致が維持され、停止したプロセスと静止状態のネイティブサービスが要求されます。PID が存在しないだけでは不十分です。サービスの停止、フォールバックの選択、または古いオーナーのケーパビリティの自動アップグレードは行われません。バックエンドのみの更新には `backend upgrade` を使用し、現在のオーナーをそのまま維持します。

| プラットフォーム | 書き込まれる内容 |
| --- | --- |
| macOS | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` の LaunchAgent |
| Linux | `~/.config/systemd/user/omnitron-daemon.service` の systemd ユーザーユニット |

**再起動はクラッシュ時のみ行われる**ため、`up` と `down` の意味はこれまでどおり維持されます。グレースフルな `omnitron down` は終了コード 0 で終了し停止したままになりますが、クラッシュや `SIGKILL` は異常終了となり再起動されます（launchd では `KeepAlive={SuccessfulExit:false}`、systemd では `Restart=on-failure`）。サービスをインストールしても、`down` が使えなくなるわけではありません。

カップルドモードでは、スーパーバイザーは `omnitron up` がフォークするのと同じ `daemon-entry.js` を実行します（2 つのランチャーを持つ単一のデーモンコードパス）。そして、そのエントリーポイントは単一インスタンスの PID ガードを保持しているため、両方が同時にバインドされることはありません。

## 開発用 SDK {#development-sdk}

Omnitron 0.4.9 以降では、ソースアプリケーションの起動または再起動時に、起動前の既存の esbuild コンテキストがリフレッシュされます。アプリケーションのソースファイルが変更されていなくても、修復されたパッケージのインストールは再度解決されます。CLI および RPC は、オンラインであることが確認されたアプリケーションに対してのみ成功を報告します。再試行する前に、失敗した起動や進行中の起動を確認してください。

| コマンド | 結果 |
| --- | --- |
| `omnitron sdk init` | コンシューマーワークスペースの pnpm フックと配布用ロックファイルを準備します |
| `omnitron sdk dev [checkout]` | ローカル SDK を選択して監視します。`--stack <name>` を指定すると、監視中のローカルアプリケーションのリフレッシュが有効になります |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK をビルドし、レビュー済みのインフラストラクチャ上で停止中のローカル作業ツリーを起動して監視を継続します。単発実行するには `--no-watch` を追加します。 |
| `omnitron sdk status [--stack <name>]` | インポートを検証し、アクティブなソースを表示します。スタックの場合は、その SDK 出力および現在のオーナー世代を記録されたリフレッシュレシートと比較します。グローバルの `--json` をサポートしています。 |
| `omnitron sdk prepare [checkout] --check` | 次の開発用選択にリカバリスナップショットが必要かどうかを確認します。コンシューマーがサービス提供中にスナップショットを保持するには `--check` を省略します。 |
| `omnitron sdk reconcile --stack <name> --check` | 記録された SDK 起動をオーナーと照合して検査します。承認された起動を確定するには `--check` を省略します。 |
| `omnitron sdk adopt --stack <name> --check` | コンシューマーを停止した状態で現在のファイルをレビューします。`--review <digest>` はレビュー済みの状態を受け入れ、以前の不確定な試行を履歴に保持します。 |
| `omnitron sdk registry` | 凍結されたレジストリインストールを復元します |
| `omnitron sdk vendored` | コミットされた SDK アーカイブを復元し、ロックファイルの整合性、インストール済みファイル、および推移的パッケージを検証します |
| `omnitron sdk recover [--stack <name>]` | 再ビルドやインストールを行わずに、保持されている SDK バイトと依存関係バインディングを復元します |

各コマンドは `--project-dir <path>` を受け付けます。開発者の選択はマシンローカルです。
ウォッチャーは `sdk dev` のフォアグラウンドで実行されます。選択を保存してもバックグラウンドウォッチャーは作成されません。そのコマンドを実行したままにするか、終了後に再開してください。

`recover` を実行するには、ファイル所有権が検証され、ソースアプリケーションが停止している保持済みのトランジションが必要です。`--stack` を指定すると、指定したローカルスタックもチェックされます。中断されたビルドまたはインストールの前に所有権が記録されていなかった無関係な編集や出力の上書きは拒否されます。リカバリはバイトとバインディングを復元しますが、アプリケーションの再起動や準備完了の認定は行いません。作業を再開する前に、`sdk status` とレビュー済みのスタック状態を確認してください。

Omnitron 0.4.9 以降では、`sdk status` は現在の Turbo ビルド入力、ネイティブ Node プロデューサー、および出力ダイジェストも検証します。これらが保存されたビルドチェックポイントと一致する場合にのみ、最新のビルドであると報告します。ソースや依存関係が変更された場合、ビルドが不完全な場合、またはチェックポイントが古い場合は、`sdk dev` で再ビルドする必要があります。検査コマンドがアプリケーションのインストール、ビルド、または再起動を行うことはありません。

SDK の監視にはファイルシステム監視用の Xec Loader が使用されます。Omnitron 0.4.9 以降では、監視対象ディレクトリと共有ファイルは Turbo タスクグラフに従い、変更にビルドが必要かどうかは Turbo 入力によって判断されます。ジェネレーターや共有設定を含め、ビルド入力を Turbo で宣言してください。サポートされていない監視ルートや境界のない監視ルートは明示的なエラーを発生させます。アトミック保存は検出され、変更は統合され、ビルド中に行われた編集はその後に処理されます。生成された出力やインストールされた依存関係によって再ビルドループがトリガーされることはありません。キャンセルするとウォッチャーが閉じられ、アクティブなビルドが完了するまで待機します。
詳細は[ローカル SDK 開発とレジストリデプロイメント](./releases.md#local-sdk-development-and-registry-deployments)を参照してください。

## プロジェクト管理 {#project-management}

*プロジェクト*（project）とは、複数の名前付きスタックを持つ 1 つのリポジトリです。リポジトリを 1 回登録すると、サブディレクトリの設定がそのオーナーにスタックを提供します。構成と安全な統合については、[プロジェクトとスタック](./projects.md)を参照してください。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | リポジトリを 1 回登録します |
| `omnitron project configuration list <project>` | 所有する設定ソースを一覧表示します |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | すべてのソーススタックをインポートします。オプションの `--registration` で古い名前空間を保持できます |
| `omnitron project configuration detach <project> <name>` | アプリケーションを再起動せずに、インポートされたソースをスタンドアロン登録として復元します |
| `omnitron project topology` （プロジェクトは省略可、`--stack <name>`） | 設定済みの依存関係とカバレッジ警告を表示します。グローバルの `--json` をサポートしています |
| `omnitron project list` （エイリアス `proj list`） | 登録済みのプロジェクトを一覧表示します |
| `omnitron project remove <name>` | 登録を解除します（ファイルは削除されません） |
| `omnitron project scan` | アプリのブートストラップをスキャンし、そのインフラストラクチャ要件を報告します |

エイリアス: `omnitron proj` は `omnitron project` と同じように動作します。

## スタック管理 {#stack-management}

*スタック（stack）*とは、プロジェクト内の名前付き環境（典型的な値は `dev`、`staging`、`prod`）のことです。スタックは、デプロイメントとインフラストラクチャの適用範囲をプロジェクト内アプリの一部（サブセット）に限定します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（エイリアス `stacks list`） | 全プロジェクトにわたるすべてのスタック（`-p, --project` で絞り込み可能） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 新しいスタックを作成します（`-t, --type local\|remote\|cluster`、デフォルトは `local`、`-a, --apps` はカンマ区切りのアプリ名または `all`、デフォルトは `all`） |
| `omnitron stack delete <project> <stack>` | スタックを削除します |
| `omnitron stack status <project> <stack>` | スタック内のアプリごとのステータスを表示します |
| `omnitron stack progress <project> [stack]` | スタック、ノード、アプリごとの最新のリモート転送観測情報（操作 ID および任意のリリース ID を含む）を表示します |
| `omnitron stack diagnose <project> <stack>` | 起動前の読み取り専用の前提条件チェックと予定されている変更内容を表示します |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | 管理者による[保持されたコンテナの観測情報](#revalidate-local)のプレビューまたは確認を行います。アプリケーションは停止または稼働中の現在の状態のまま維持されます。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--review <digest>]` | コンテナを保持した稼働中のローカル作業ツリースタックに対する、管理者による[ローカルゲートウェイの Lua リロード](#reload-local-gateway)のプレビューまたは確認を行います。 |
| `omnitron stack prepare-release <project> <stack> <release>` | 設定済みストアから不足しているリリースを取得し、ターゲットの受け入れ条件（admission）を確認して、ローカルスタック上にアーカイブをステージングします |
| `omnitron stack start <project> <stack> [--release <id>]` | スタックを起動します。明示的に指定されたリリースは永続的なローカル選択となり、以降の起動でも再利用されます。 |
| `omnitron stack start <project> <stack> --working-tree` | 停止中のローカルスタックを登録済みソースから起動し、リリース選択を解除します。リリース専用スタックではこのオプションは拒否されます。 |
| `omnitron stack resume <project> <stack>` | 確認済みクラスター停止内のノード上で、保持されているリリースを再開します。部分的または未確認の結果の場合は非ゼロで終了します。各ノードの詳細は `--json` 出力で確認してください。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | `--dry-run` ですべてのターゲットを検査します。デフォルトでは、ボリュームを保持したままアプリケーションとコンテナを停止します。コンテナと所有権を保持したままアプリケーションを停止するには、`--keep-infrastructure` を追加してください。実行時には同じモードとダイジェストを使用します。 |
| `omnitron stack runtime <project> <stack>` | ランタイム詳細（コンテナ、ポート）を表示します |

アプリケーションのみを対象としたメンテナンス停止では、自動アプリケーション再開も無効化され、選択されているリリースが保持されます。バックエンドやオーナーを再起動してもアプリケーションは自動では再起動されません。明示的に `stack start` を使用してください。両方の停止モードは、同じ権限、レビュー、実行フェンス、およびノードごとのレシートを共有します。保持を確定できないレガシーなリモートノードは、破壊的なフォールバックを受ける代わりに準備段階でブロックされます。[確認済みスタック停止](./projects.md#confirmed-stack-stops)を参照してください。

### ローカル Docker の再起動後 {#revalidate-local}

同じコンテナが再び正常（healthy）になったものの、観測されたジェネレーションが変化した場合、管理者は稼働中のバックエンド上でその証跡を確認できます。これには、自身のインフラストラクチャを所有する登録済みのローカルスタック、保持された割り当て、および既存の保持起動承認（preserve startup approval）が必要です。

```bash
omnitron --json stack revalidate sample dev
```

プレビュー内のプロジェクト、スタック、コンテナ ID、および変更内容を比較してください。確認を実行するかどうかを判断する前に、`data.launch` を検査してください。

| 何が変更されたか | `data.launch` | 確認の効果 |
| --- | --- | --- |
| 承認が引き続き一致している | `unchanged` | 保存された起動承認がそのまま最新として維持されます。 |
| ネイティブの観測結果のみが異なる | `renew` | Omnitron はその観測結果を使用して承認を更新します。 |
| 新しい証跡から以前の起動を再現できない | `separate-review-required` | 監視機構は新しい観測結果を受け取ります。保存された起動情報は変更されません。 |

起動自体に個別のレビューが必要な場合は、`omnitron stack start sample dev --infrastructure preserve --dry-run` で検査してください。

確認を実行するには、正確な `data.digest` を `omnitron stack revalidate sample dev --review <digest>` に渡します。これによりコンテナが再度検査されます。コンテナが置き換えられている場合や、オーナー、設定、イングレスバインディングが変更されている場合は、確認がブロックされます。いずれの手順でも、アプリケーションの起動、コンテナのプロビジョニング、リリースの選択、マイグレーションの実行は行われません。

### ローカルゲートウェイの Lua モジュールのリロード {#reload-local-gateway}

保持されたゲートウェイコンテナを持つ、稼働中で独立所有のローカル作業ツリースタック上では、管理者はアプリケーションを停止したりコンテナを置き換えたりすることなく、2 つの異なる 40 文字の Git コミット間で変更された単一の既存の `lua/*.lua` ファイル（モード `0644`）をレビューしてリロードできます。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

プレビューはローカルの Git オブジェクトから両方のコミットを読み取り、HEAD、Git インデックス、およびマウントされているライブファイルが `--to` と一致することを検証し、4 つの読み取り専用ゲートウェイマウント（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`）を検証したうえで、`operation: "reload"`（または、以前に確認されたリロードがモニターの調整のみを待っている場合は `"adopt"`）と 64 文字の SHA-256 `digest` を返します。確認するには `--review <digest>` を指定します。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

リロードは OpenResty の設定をテストし、`~/.omnitron/gateway-reloads/<container-id>/checkout.json` 配下にプライベートなインテントレシートを記録し、`HUP` シグナルを 1 回送信し、同じマスタープロセス配下で置換ワーカーを待機して、`launch` が `renew` の場合にのみ保存された起動承認を更新します。確認中に RPC の確認応答（acknowledgement）が失われた場合、CLI は `outcome: "unknown"` を返して非ゼロで終了し、自動的なリトライは行いません。次のアクションを実行する前に、スタックの状態を確認して再度プレビューを実行してください。

### インフラストラクチャを保持した再起動 {#restart-with-preserved-infrastructure}

保持されたリリースについては、実行前に保持起動（preservation start）を検査してください。

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

レビュー済み停止の後は、その起動専用の返されたダイジェストを使用してください。

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保持起動は、リリースの受け入れ条件（admission）とネイティブインフラストラクチャの証跡を再チェックします。プロビジョニング、セットアップ、マイグレーション、静的ファイルのアップロード、環境のプロビジョニングはスキップされ、不一致がある場合は起動が拒否されます。ランタイムやインストールパスの変更により以前のダイジェストが無効になり、再度のレビューが必要になる場合があります。

`stack stop --keep-infrastructure` は、保持ポリシーを永続的に選択します。通常の起動や自動起動によって、これが暗黙的に調整（reconciliation）へ置き換えられることはありません。明示的な `--infrastructure reconcile` は、別途レビューされるプロビジョニング、セットアップ、およびマイグレーション操作です。責任境界については、[インフラストラクチャの所有権](./infrastructure.md#infrastructure-ownership)を参照してください。

初回起動前、または環境を変更した後には次を実行します。

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

同じレポートが Console の **Stacks → Diagnose** にも表示されます。JSON 出力には、`checkedAt`、`durationMs`、`status`、構造化された `checks`、および明示的な `deferred` カバレッジが含まれます。終了コード `0` は前提条件チェックに合格したこと（予定された作成やダウンロードを伴う場合あり）、`1` はブロッカーが見つかったこと、`2` は証跡が不完全であるかリクエストが失敗したことを意味します。前提条件チェックの成功は、データベースマイグレーションやアプリケーションの起動を保証するものではありません。また、プロビジョニングやマイグレーションは一切実行されません。

ローカルの Docker チェックには、宣言されたコンテナの所有権、仕様の変更、ヘルス状態、イメージおよび名前付きボリュームの可用性、バインドマウント、ホストポートの競合が含まれます。リモートターゲットホストのチェックは明示的に不完全なままとなり、`infra inspect` と `node check` が補完的な証跡を提供します。プロジェクト設定とはデーモンが読み込んでいる設定を指すため、プロジェクト設定ファイルを編集した後はリロードしてください。

### 停止したスタックをレビュー済みノードへ移動する {#move-a-stopped-stack}

| コマンド | 確立する内容 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 検証済みのビルドマシン上で、ポータブルなデプロイメント宣言を取得します。 |
| `omnitron stack review-host-bindings <project> <stack>` | リリースおよび受信側（recipient）向けの公開ホスト設定とユニットダイジェストを読み取ります。 |
| `omnitron host-config attest <profile>` および `omnitron host-config receive <ticket>` | インストール済みのプライベート設定を証明（attest）し、Linux 受信側での短期間のパッシブインストールを認可します。 |
| `omnitron stack install-host-configs <project> <stack>` | 受信側のチケットを使用して、レビュー済みのホスト設定をインストールします。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 標準入力から読み取ったソルト付きフィンガープリントを使用して、発行された Monero メインネットのサブアドレスをウォレットに対して検証します。 |
| `omnitron stack select-placement <project> <stack>` | 停止したスタックのリリースおよび受信側をレビューします。返されたダイジェストを `--review` に渡すと、その配置（placement）が記録されます。 |

配置の決定により配置先（destination）が特定されます。起動後は、ランタイムのヘルス状態とアプリケーションデータを確認してください。[リリースライフサイクル](./releases.md)

## アプリのライフサイクル {#app-lifecycle}

`omnitron watch` は、1 つのアプリケーションに対するソース監視を制御します。`omnitron watch status <app>` で登録状態を確認し、`omnitron watch suspend <app>` でプロセス稼働中に監視を一時停止し、`omnitron watch resume <app> <receipt>` で今後の変更に備えてその登録を復元します。

これらのコマンドは `[app]` 引数を受け取ります。アプリを指定しない場合は、管理対象の**すべて**のアプリに対して実行されます。

`start`、`stop`、`restart` は、0.4.9 ではテキスト出力を使用します。これらはアクションを開始する前に `--json` および `OMNITRON_OUTPUT=json` を拒否します。結果のアプリケーション状態を構造化して確認するには、`omnitron list --json` を使用してください。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron start [app]` | 稼働中のデーモン経由で指定したアプリを起動します。フリート全体の起動（fleet-wide start）では、停止中のデーモンを起動することもできます。 |
| `omnitron stop [app] [-f]` | 選択したアプリケーションを停止します。強制停止を要求するには `--force` を渡してください。 |
| `omnitron restart [app]` | 停止 + 起動を行います |
| `omnitron reload [app]` | 指定された監視対象アプリケーションを、子プロセスごとに 1 つずつリロードします。クラシックアプリケーションは再起動します。現在の一括コマンドは完全な再起動を実行します。 |

リクエストを 1 つのプロセスグループに限定するには、`omnitron start project/test/api` や `omnitron stop project/test/api` のような完全なアプリケーション名を使用します。既存のアプリケーションは、プロジェクトのリロード後も含めて、登録済みの起動定義を使用します。2 つのスタックで共有されている短い名前を使う場合は、オペレーターが完全な名前を選択する必要があります。登録済みハンドルが不足している場合、`start` と `restart` は対応するプロジェクトおよびスタックからの宣言を受け付けます。名前指定の起動がデーモンに到達できない場合、エラーで終了します。`omnitron up` でデーモンを起動すると、設定済みのスタックも起動できます。管理対象のすべてのアプリケーションを対象にするには、`omnitron stop all` を使用します。これらの操作には応答可能なデーモンが必要です。`start` と `stop` は接続失敗を非ゼロの終了コードで報告します。0.4.9 では、`restart` はデーモンが利用不可であることを報告した後に終了コード 0 を返す場合があるため、終了コードだけに頼らず、観測されたアプリケーション状態を確認してください。リクエスト送信後に接続が切れた場合は、再試行する前に `omnitron list` を確認してください。明示的なデーモンのシャットダウンには `omnitron down` を使用します。

名前付きの `stop` は現在のプロセスグループを制御するものであり、有効化されたスタックにおけるアプリケーションの除外を永続化する**ものではありません**。その後のスタック起動やブート復旧によって、そのアプリケーションが再び起動する可能性があります。停止成功のレシートを、ポートやワークロードのアイデンティティが置換用に空いたままになる保証として使用しないでください。`stack stop` は**スタック全体**に対する永続的なインテントを記録するものであり、兄弟アプリを稼働させたまま 1 つのアプリケーションだけを除外する手段の代わりにはなりません。[スコープ付きオーナー契約](./backend-handoff.md#owner-compatibility)はより低レベルのフェンスを提供しますが、公開されているアプリケーション単位のライフサイクルではまだその保証を公開していません。

## 情報の確認 {#information}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron list`（エイリアス `ls`） | アプリごとに1行、続けてトポロジプロセスごとに1行を表示します |
| `omnitron status` | デーモン全体の概要（アプリ、稼働時間、リーダー、インフラ）を表示します |
| `omnitron config [--json]` | 解決済みのエコシステム設定を出力します |
| `omnitron init [--force]` | 現在のディレクトリにスターターを書き出します。既存の設定を上書きするには確認または明示的な `--force` が必要です。 |
| `omnitron init --existing --check` | 既存のパッケージまたはワークスペースに対するフレームワーク宣言と設定をプレビューします。 |
| `omnitron init --existing` | 登録用の空のアプリケーションおよびスタック設定を書き出します。 |

上書き確認プロンプトを Ctrl+C でキャンセルすると、既存の設定が保持され、ステータス `130` で終了します。非対話的に置き換えるには `--force` が必要です。Omnitron 0.4.15 以降では、`--automation`、`--database`、`--service` によって新しい[プロジェクトスターター](./projects.md#choose-a-project)の独立した機能を選択できます。既存のワークスペースについては、[登録ウォークスルー](./projects.md#bring-an-existing-project)に従ってください。

**`omnitron list` の子行の読み方。** インデントされた各行はアプリのプロセス トポロジの1つのエントリであり、そのうちの2つの列は単一の数値では表せない情報を示しています。

プールエントリ（`instances > 1` を宣言しているもの）は複数のプロセスを実行し、その行にはいずれか1つの PID が出力されるため、稼働中のワーカー数も `transform (worker) ×2` のように表示されます。この数がトポロジの宣言から乖離している場合は、黄色で `×1/2` と表示されます。`doctor` も同じ乖離を検出結果として報告します。

`RST` は、その行の再起動回数を集計する対象がない場合、`0` ではなく `-` を表示します。スーパーバイザーは子プロセスごとに再起動回数を保持しますが、プールはスーパーバイザーの直接の子ではないため、プール行では追跡されていないことを正直に示します。`0` にすると「一度も再起動していない」と「集計していない」の区別がつかなくなるためです。

`UPTIME` は、その行に表示されている PID のプロセスの稼働時間であり、アプリ全体の稼働時間ではありません。1週間稼働しているアプリ配下で1時間前に再起動した子プロセスの場合、表示は1時間になります。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

このコマンドは、Console の **System** と同じ有界コレクターを使用します。名前付きノードは認証済みメッシュ経由でクエリされます。JSON にはターゲット、収集タイミング、完全性、および完全なスナップショットが含まれます。コレクターごとの失敗を確認するには `snapshot.unanswered` を調べてください。終了コード 1 は、読み取り値が利用不可、古い、または部分的であること、あるいはホストクロックが進みすぎていることを示します。その場合でも、JSON には成功したすべての測定値が含まれます。

スタックの起動もその結果を JSON で出力します。`outcome: "confirmed"` となるには、スタックが実行中であり、報告されたすべてのアプリケーションがオンラインで、欠落しているインフラストラクチャやノードがないことが必要です。部分的な応答には影響を受けたリソースが含まれ、終了コード 1 が設定されます。トランスポートのタイムアウトが発生した場合、結果は未確認のままになります。リクエストを再試行する前に、スタックとデプロイ履歴を確認してください。

## 監視 {#monitoring}

常駐モードでは、独立したオーナーサービスおよびバックエンドガーディアンサービスを使用します。準備、クラッシュ復旧、システムスコープ、およびオーナー障害の境界については、[バックエンドの置き換え](./backend-handoff.md#independent-os-supervision)を参照してください。

### `omnitron logs [app]` {#omnitron-logs-app}

ログを末尾から追跡表示します。デーモン自身のログを読む場合は `[app]` を省略します。

| オプション | 効果 |
| ------ | ------ |
| `-f, --follow` | 新しいエントリをストリーミングします |
| `-n, --lines <N>` | 末尾の N 件を表示します（デフォルトは `50`） |
| `-l, --level <lvl>` | `trace`、`debug`、`info`、`warn`、`error`、または `fatal` の最小重要度を指定します。完全一致させる場合は `unknown` またはアプリケーション定義のレベルを使用します。 |
| `-g, --grep <pattern>` | メッセージの正規表現でフィルタリングします |
| `--file` | ログファイルから読み取ります（デーモンがオフラインの場合は自動的にフォールバックします） |
| `--node <name-or-id>` | 登録済みの1つのリモートノードからレプリケートされたレコードを読み取ります。ローカルファイルへのフォールバックは行いません |

本番環境の診断には、完全なアプリケーションハンドルを使用してください：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` はレジストリを通じてノード名または一意の ID プレフィックスを解決し、Console と同じ `OmnitronLogs.streamLogs` コントラクトを使用します。`--node` と `--file` は相互に排他的です。ローカルマシンを対象にする場合は `--node` を省略してください。JSON 出力にはソースとノードが記録されます。結果が空であっても、リクエストが発生しなかったことを証明するものではありません。

### `omnitron monit` {#omnitron-monit}

プロセスごとのライブステータス、CPU、RSS メモリ、再起動回数を表示する対話型ターミナルダッシュボードです。終了するには `q` を押します。`--json` は受け付けません。

### `omnitron health [app]` {#omnitron-health-app}

`titan-health` インジケーターによるデーモンおよびアプリケーションの統合ヘルスレポートです。デーモン全体のサマリーを表示する場合は `[app]` を省略します。`--json` をサポートしており、全体的なステータスが degraded または unhealthy の場合は 0 以外の終了コードで終了します。

### `omnitron metrics [app]` {#omnitron-metrics-app}

現在の CPU、メモリ、レイテンシ、RPC カウンター、およびメトリクスストレージの確認状態（`storage.status`）のスナップショットです。`--json` をサポートしています。

| オプション | 効果 |
| --- | --- |
| `--local-postgres-waits` | ローカルのコントロールプレーン PostgreSQL プロファイルを使用して、集計された待機状態とテーブルカウンターを検査します |

### `omnitron health-check [app]` {#omnitron-health-check-app}

アプリケーションが報告するヘルス状態、宣言されたレディネス、および HTTP/TCP の可用性をチェックします。プロセスが稼働中であることや HTTP 200 が返ることは、失敗したアプリケーションチェックを上書きできません。アプリ名を省略すると、すべてのローカルアプリケーションと宣言されたスタックインフラストラクチャが対象になります。

同じ構造化レポートを取得するには `omnitron --json health-check [app]` を使用します。人間向け出力と JSON モードのどちらも、いずれかのチェックが degraded または unhealthy の場合はステータス 1 で終了します。JSON 出力には個別のチェックとその理由が保持されます。

### `omnitron discover` {#omnitron-discover}

`OmnitronDiscovery.scanAll` を通じてローカルの Docker コンテナと登録済みの SSH ホストをスキャンし、レジストリでまだ追跡されていない Omnitron 管理のプロセスおよびコンテナを検出します。既存のフリートを取り込む際に便利です。

## スケーリング {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

実行中のブートストラップアプリケーションにおいて、宣言された1つのプロセスプールのサイズを変更します。プロセス名は必須です。クラシックアプリケーションおよびシングルトンプロセスはサイズ変更できません。count には正の安全な整数を指定する必要があります。固定プールは 1 から設定された `maxInstances`（最大値が設定されていない場合は宣言サイズ）までを受け付けます。自動プールは宣言された初期サイズを最小値として維持し、設定された最大値（省略された場合は初期サイズの4倍）を上限として使用します。

これは再起動までのランタイムメンバーシップを変更します。アプリケーション設定は書き換えないため、再起動すると宣言されたサイズに戻り、自動スケーリングも引き続き有効のままになります。結果には、選択したプールの観測された数が報告されます。エージェント向けには、`omnitron --json scale <app> <count> --process <name>` がリクエスト内容、観測結果、および `lifetime: "until-restart"` を返します。送信されたリクエストがタイムアウトした場合や結果が不明な場合は、再試行する前にそのプールを検査してください。

オーナーは `processPoolResize@1` をアドバタイズしている必要があります。古いバージョンのオーナーはアプリケーションを変更せずにリクエストを拒否します。バックエンドのみを更新しても、実行中のオーナーにこの機能は追加されません。

## 診断 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

インストール全体を1パスで検査し、問題を特定する根拠とそれを修復するコマンドを報告します。

スキーマが失われたデーモンであっても RPC には問題なく応答し続けるため、デーモン経由ではなくデータベースを直接読み取ります。

**検査対象。** 各検出結果の `id` はその発生元の領域で始まるため、この表は出力で使用されるリストと同じものです：

| 領域 | 検査内容 |
| ---- | ---------------- |
| `daemon` | 応答の有無、応答速度、最近の再起動の有無、メトリクスを集約しているかどうか |
| `app` | 管理対象アプリとそのサブプロセス、および宣言しているポートと実際に応答しているポートの整合性 |
| `disk` | インスタンスファイルシステムの空き容量と Linux RAID または NVMe の健全性。[ストレージアラートの調査](./diagnostics.md#host-storage-health)を参照してください。 |
| `infra` | インフラストラクチャコンテナ、その健全性、公開ポート、およびスタックから切り離されたコンテナ |
| `db` | 到達可能性、デーモンが必要とするテーブル、未適用のマイグレーション、および単に大きいだけでなく肥大化（bloat）しているテーブル |
| `build` | ビルド出力より新しいソース、一度もビルドされていないソース、および実行中のビルドより古いデーモン |
| `webapp` | コンソールが配信されているか、およびそのプロキシがデーモンに到達しているか |
| `logs` | その日のエラーの大部分を占める単一メッセージ、単一メッセージではないものの繰り返しが支配的な状況、二重に保存された行、無制限に再試行されている操作 |
| `alerts` | 式が絶対に発火しない有効化されたアラートルール |
| `metrics` | CPU またはメモリの読み取り値がそもそも届いているかどうか |
| `project` | 登録済みすべてのプロジェクトの設定（デーモンからではなくファイルから直接読み取り） |
| `auth` | 認証情報なしで応答する RPC メソッド、およびデーモンがこのホスト外部から到達可能かどうか |
| `doctor` | チェック自体が失敗したケース（検査の欠落が見過ごされないようにするため） |

| オプション | 効果 |
| ------ | ------ |
| `--json` | 機械可読形式の出力（下記参照） |

いずれかの検出結果の重要度が `error` の場合、終了コードは `1` になるため、CI ゲートとして利用できます。

**「問題なし」の意味。** 実行できなかったチェックは、実行して何も見つからなかったチェックとは別に報告されます：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

到達不能なデータベースは5つのチェックを連動して停止させ、応答しないデーモンは7つのチェックを停止させます。そのセクションがなければ、サイレントな欠落とクリーンな結果が同じように表示されてしまい、運用者を正反対の判断へ導いてしまいます。

`--json` では、同じ区別が2つのフィールドで表されます：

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

`ok` は「何も見つからなかった」を意味し、`complete` は「すべてが検査された」を意味します。`ok` だけを読むゲートでは、健全なインストール環境と未検査の環境を区別できません。

検出結果には、`db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` などの安定した `id` が付与されます。`skipped` エントリには、そのチェックが報告するはずだった ID、または複数の項目を報告するチェックの場合は `prefix.*` が記載されます。

`project.config-unloadable` は必要になる前に知っておく価値があります。デーモンは読み込めない設定に対してアプリなしで起動するのではなく起動自体を拒否するため、この検出結果は、そのプロジェクトのディレクトリで `omnitron up` が失敗したときに表示される内容を事前に知らせるものです。デーモンは数時間前に読み込んだ設定を保持していてそれ以降にファイルが編集されたかどうかを伝えられないため、このチェックはデーモンに問い合わせるのではなくファイルを直接読み取ります。

### `omnitron inspect <app>` {#omnitron-inspect-app}

公開されているサービス、メモリの内訳、保留中のリクエストなど、アプリの詳細な診断を行います。

| オプション | 効果 |
| ------ | ------ |
| `--graph` | メモリやサービス情報の代わりに、ライブの DI 依存関係グラフを描画します |
| `--format <mermaid|dot|json>` | グラフの形式（デフォルトは `mermaid`） |
| `--focus <token>` | グラフを1つのトークンとその閉包に限定します |
| `--direction <ancestors|descendants|both>` | 閉包の方向（デフォルトは `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

管理対象アプリ上の RPC メソッドを呼び出します：

```bash
omnitron exec api users findById u_42
```

引数は JSON として解釈できる場合は JSON として解析され、それ以外は文字列として扱われます。

### `omnitron env <app>` {#omnitron-env-app}

アプリケーションの解決済み環境変数（プロジェクト、スタック、およびアプリごとの上書きをマージした後の値）を表示します。デフォルトではシークレット値は伏せ字（redacted）になります。`--json` をサポートしています。

| オプション | 効果 |
| --- | --- |
| `--reveal` | シークレット値を平文で表示します（`admin` のみ。`OmnitronDaemon.revealEnv` を呼び出し、監査証跡にエントリを記録します） |

## リモートデーモン {#remote-daemons}

ローカルノードとリモートノードの両方に、同じ[ロールとプロセスのチェック](#check-a-running-node)を使用します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | リモートを登録します（デフォルトポート `9700`） |
| `omnitron remote remove <alias>` | 登録を解除します |
| `omnitron remote list` | 登録済みのリモート一覧を表示します |
| `omnitron remote status <alias>` | 実行中のロール、オーナーの観測状態、およびアプリケーションプロセスを検査します |

## フリート操作 {#fleet-operations}

すべてのリモート（およびローカルデーモン）にまたがって集約します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron fleet status` | フリート全体のステータス |
| `omnitron fleet health` | フリート全体のヘルス状態 |
| `omnitron fleet metrics` | フリート全体で集約されたメトリクス |

登録済みの Linux システムについては、[配信と移行](./cluster.md#linux-system-delivery)に従ってください。
アプリケーションアセットについては、[ゲートウェイのステージングと公開](./releases.md#prepare-gateway)を参照してください。

## クラスター（リーダー選出） {#cluster-leader-election}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron cluster status` | 確認済みの権限、理由、リースの鮮度、エポック、および受信者フェンス付き操作を表示します。`--json` をサポートしています |
| `omnitron cluster step-down` | 管理者として現在のリースを解放します |

クラスター操作を実行するには、デーモン設定で `cluster.enabled: true` を有効にする必要があります。

## シークレット（保存時暗号化） {#secrets-encrypted-at-rest}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron secret set <key>` | 非表示のターミナル入力または stdin を使用してシークレットを保存します |
| `omnitron secret set <key> --stdin` | 自動化用の明示的な stdin 入力です |
| `omnitron secret get <key>` | 復号されたシークレットを読み取ります |
| `omnitron secret list` | すべてのキーを一覧表示します（値は非表示） |
| `omnitron secret delete <key>` | シークレットを削除します |

デーモンは SQLite 状態ストアに暗号化されたエンベロープを保存します。以前の
`~/.omnitron/secrets.enc` はレガシーの移行元です。実行中のデーモンが Vault への
書き込みを所有します。拒否された RPC 書き込みがファイル変更にフォールバックすることはありません。

値を省略するとターミナル上でエコーなしに入力でき、または stdin 上の安全なソースから
渡すこともできます。入力は 64 KiB に制限されており、末尾の 1 つの LF または CRLF は
削除されます。空の入力や、位置引数と `--stdin` の競合するソースは拒否されます。
位置引数での値の指定は互換性のために残されていますが、シェル履歴やプロセス引数によって
露出する可能性があるため警告が出力されます。`secret get` は意図的に値を出力するため、
その出力が目的である場合にのみ使用してください。

たとえば `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }` のように、
プロジェクト設定に参照を保持してください。参照により、どのアプリケーションが値を
受け取るかが制限されます。ソースファイル、フロントエンドバンドル、またはコマンド引数に
認証情報を含めないでください。保存時の暗号化を行っても、Vault のパスフレーズ、
状態バックアップ、およびホストアカウントを保護する必要性がなくなるわけではありません。

リモートデプロイでは、認証情報をコマンド引数に埋め込むのではなく、Xec の SSH stdin
チャネル経由で解決済みの設定とマイグレーション環境を送信します。既存のデプロイリースは
引き続きこれらの操作をフェンスします。アプリケーションがコントローラーから独立して
再起動できるよう、ノード設定はプライベートファイル（0600）としてマテリアライズされるため、
そのホストの管理者は読み取ることができます。マイグレーション出力には共通の診断用
リダクターが使用されますが、アプリケーション側でもシークレット値そのものを出力しないように
する必要があります。失敗または中断したマイグレーションは自動的に再試行されないため、
再実行するかどうかを判断する前にその台帳を確認してください。

## デプロイ {#deployment}

### スタックのデプロイとロールバック {#stack-deployment-and-rollback}

ビルド済みのリリースをデプロイするには、`omnitron stack start <project> <stack> --release <id>` を実行します。
以前のリリースに戻す場合も、レビュー済みの以前の ID を指定して同じワークフローを
使用します。アドミッション、該当する転送チェック、およびレディネスは引き続き適用されます。
ローカルスタックの準備、制御された切り替え、およびロールバックについては、[ローカルスタックの固定](./releases.md#pin-a-local-stack)を参照してください。

`omnitron deploy app` および `omnitron rollback` は維持された拒否コマンドであり、
アプリケーションを変更せずにゼロ以外の終了コードで終了します。以前のアプリ単位のパスは
現在のコードを再起動することはできましたが、要求されたバージョンをインストールしたり、
以前のアーティファクトを復元したりすることはできませんでした。対応する RPC
ミューテーションも、データベースやプロセスを変更する前に拒否されます。履歴レコードで
戦略ラベルが受け入れられても、ローリング、ブルーグリーン、またはカナリアロールアウトが
意味されるわけではありません。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

アプリケーションのアーティファクトを配信や起動を行わずにビルドします。ソースコミット、
マニフェスト、およびゲートを含むリリースをビルドするには、`omnitron release build` を使用してください。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

このマシン上のすべての Tor コンテナーの Tor Hidden Service Onion アドレスを表示するか、
単一の `[project]` および `[stack]` に絞り込んで表示します。グローバルの `--json` をサポートしています。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## インフラストラクチャ {#infrastructure}

各アプリの `omnitronConfig.infrastructure` に基づいてプロビジョニングされた
インフラストラクチャコンテナー（Postgres / Redis / MinIO / カスタム）を管理します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron infra up` | すべてのインフラサービスをプロビジョニングして起動します |
| `omnitron infra down` | 現在のスタンドアロン設定が所有するコンテナーを削除し、そのボリュームを保持します。レガシーの `--volumes` オプションは拒否されます。 |
| `omnitron infra status [--stack <project>/<stack>]`（エイリアス `infra ps`） | このホストを検査するか、登録済みスタックを解決してそのローカルコンテナーまたはリモートノードごとの観測結果を表示します。[インベントリの読み取り](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 1 つまたはすべてのインフラサービスのログを表示します |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | ローカルスタックの PostgreSQL シェルを開くか、SQL を 1 回実行します。コマンドはクライアントの終了ステータスを返します。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | ローカルスタックの Redis シェルを開くか、選択したデータベースで Redis コマンドを実行します。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | `--stack` を指定すると、登録済みスタックの所有者（`OmnitronProject`）を通じてマイグレーションのレビュー（`--dry-run`）、実行（`--keep-infrastructure` でアプリを停止した後に `--review` + `--request-id`）、または検査（`--status`）を行います。スタンドアロンのエコシステムで `--stack` を指定しない場合は、依存関係の順序でワークスペースの `pnpm run migrate` スクリプトを実行します。[データベースマイグレーション](./migrations.md#preview-and-diagnosis)を参照してください。 |
| `omnitron infra reset --yes` | 既存のボリュームを使用して、所有しているコンテナーを再作成します。 |

インフラストラクチャの直接的な変更にはスタンドアロンインストールが必要です。名前付きスタックを宣言するプロジェクトでは、プロジェクトとスタックのライフサイクルを使用してコンテナーをプロビジョニングまたは削除してください。登録済みノードにはクラスターライフサイクルプロトコルを通じたアドミッションが必要です。直接的なコンテナー操作では、削除前に所有権を検証し、観測された Docker ID を使用します。

## パイプライン（Xec 自動化） {#pipelines-xec-automation}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron pipeline check <file>` | JSON 定義とその依存関係グラフをオフラインで検証します。 |
| `omnitron pipeline list` | すべてのパイプラインを一覧表示します |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | JSON 定義を作成するか、同時編集を上書きせずにレビュー済みのリビジョンを置き換えます |
| `omnitron pipeline run <id> [--params-file <file>]` | 現在のリビジョンを読み取り、実行のために送信します |
| `omnitron pipeline status <runId> [--json] [--output]` | ステップ、試行回数、ステータス、およびオプションで保持された出力を検査します |
| `omnitron pipeline cancel <runId>` | キャンセルをリクエストし、所有されている実行の終了を待機します |

すべてのパイプライン RPC メソッドには `admin` 権限が必要です。パラメーターはソースの置換ではなくデータとして扱われます。失敗、キャンセル、および中断された実行では、ステータスコマンドがゼロ以外の終了コードを返します。定義、制限、およびリカバリー動作については、[Xec 自動化](./automation.md)を参照してください。

## バックアップ {#backups}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron backup create [database]` | 1つのデータベース、または引数なしの場合はローカルにプロビジョニングされたすべてのスタックデータベースをバックアップします |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 1つのバケットの現在のオブジェクト内容を取得します |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 1つのスタックのオニオンアイデンティティを取得します |
| `omnitron backup full` | このホスト上のスタックデータベース、宣言された MinIO バケット、Tor キー、およびデーモン状態を巡回します |
| `omnitron backup list` | バックアップを ID、スタック、ターゲット、バケットとともに一覧表示します |
| `omnitron backup restore <id>` | 記録された生成元にリストアします |
| `omnitron backup schedule <target> <cron>` | 1つのデータベース、`all` データベース、または `full` パスをスケジュールします |
| `omnitron backup schedules` | 設定されたスケジュール、最新の結果、および次回実行を表示します |
| `omnitron backup unschedule <target>` | スケジュールを削除します |

定期的な `all` または `full` パスから 1 つのローカルデータベースを除外するには、そのスケジュールを所有するデーモンで [スケジュール済みデータベースの除外](./configuration.md#scheduled-database-exclusions) を設定します。`omnitron backup schedules` は手動バックアップのみに利用可能なデータベースを識別します。その JSON 出力には、読み込まれた `scheduledDatabaseExclusions` と各パスの `excludedDatabases` が含まれます。手動の `omnitron backup create catalog/dev/cache` は、引き続き選択されたデータベースを取得します。

リソースのバックアップには、明示的なプロジェクトとスタックを使用してください。アプリケーションのライターが停止している間に保持されるインフラストラクチャは、引き続き指定可能です。デーモンはコンテナの所有権を検証し、そのイミュータブルな ID を使用します。アーカイブインデックスはプロジェクト、スタック、およびバケットを記録します。リストアは、別のスタックを選択するのではなく、利用できない生成元を拒否します。生成元メタデータのないレガシーアーカイブでは、適格なローカルターゲットがちょうど 1 つ存在する必要があります。レガシーオブジェクトアーカイブは `storage` バケットを参照します。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

作成およびリストアには管理者権限が必要です。CLI クライアントと Console クライアントは `OmnitronBackups` Netron コントラクトを共有しており、`createArtifactBackup` は `{ project, stack, kind: 'storage-objects', bucket }` または `{ project, stack, kind: 'tor-keys' }` を受け付けます。

`full` パスは、宣言されていないバケットのインベントリや失敗を含め、各ターゲットを個別に報告します。これは受信側のデーモン上のプロビジョニング済みリソースを対象とし、リモートデーモンに自動的に連絡することはありません。MinIO バケットのインベントリは、スタックで宣言された `buckets` から取得されます。明示的なアーティファクト取得では、同じプロビジョニング済みサービス上の別のバケットを指定できます。

オブジェクトの内容は、制限付きの同時実行数で共有バックアップパイプラインを通じてストリーミングされます。各操作はプライベートな認証情報ディレクトリを所有しており、認証情報がホストコマンドの引数に現れることはありません。スナップショットは、転送とアーカイブの検証が完了した後にのみ公開されます。コピー中のインベントリ変更、サポートされていないオブジェクト名、およびポータブルなファイルシステム上で衝突する名前は、明示的な失敗を引き起こします。

これらのオブジェクトアーカイブは現在のバイトデータを保持しますが、S3 のバージョン履歴、ポリシー、オブジェクトメタデータ、タグは保持しません。full パスはサービスを跨いだアトミックなスナップショットではありません。アプリケーションの一貫性が必要な場合は、ライターを静止させてください。リストアはアーカイブされたキーを上書きし、他のキーはそのまま残し、既存のバケットを必要とします。リストアが中断された場合は、ライターを再開する前に出力先をリコンサイルしてください。

データベースダンプは、プライベートなステージングファイルと、ローカルプロセス、圧縮、ファイル書き込み、および公開に対する単一の期限を使用します。デフォルトのデータベース転送バジェットは、ダンプまたはリストアごとに 30 分です。[データベースバックアップポリシー](./configuration.md#database-backup-policy) で説明されているように、各デーモンで設定してください。出力先は排他的に作成され、既存のファイルが上書きされることはありません。公開の成功が確認応答される前に、ファイルの内容とそれを格納するディレクトリが同期されます。公開またはインデックス作成が確認できない場合、完全な出力先は保持され、エラーにはそのファイルと不確実性が明記されます。操作を再実行する前に、そのパスとバックアップインデックスを確認してください。

過去の `.meta.json` レコードは、SQLite インデックスが同じアイデンティティとメタデータを永続的に確認した後にのみ削除されます。データベースエラー、レコードの競合、またはファイル削除の失敗が発生した場合、後で再試行できるようにソースが保持されます。これはインデックスを保護するものであり、アーカイブがそのアプリケーションのデータをリストアできることを検証するものではありません。

失敗したリクエスト、部分的な取得、および空の取得パスは、ゼロ以外の CLI 終了ステータスを返します。リストアとスケジュールの変更には肯定的な確認応答が必要です。読み取りコマンドは、診断データの欠落と空のインデックスを区別し、バックアップやスケジュールが存在しない場合でも未カバーのスタックを表示します。以前に失敗したスケジュールパスは、それ以外は成功しているステータスクエリにおいても警告として残ります。

`omnitron backup schedules` は、スケジュールとその最後の結果の横に有効なデータベース転送バジェットを報告します。`--json` も同じ診断データを返します。バジェットの期限切れは失敗した操作であり、部分的なバックアップの成功とはみなされません。PostgreSQL のリストアは個人の `psql` スタートアップファイルを無視し、最初の SQL エラーで停止します。SQL エラーもタイムアウトも、ターゲットにすでに適用されたステートメントをロールバックしません。リストアは単一のトランザクションではありません。再度リストアするか、別の方法で復旧するかを決定する前に、ライターを停止したままにして出力先を確認してください。

ローカルの Docker クライアントが終了しても、コンテナ内のコマンドが停止したことは証明されません。パイプラインは終了を主張する代わりに、未解決のクリーンアップを報告します。データベースバジェットはこのデーモン上の各 PostgreSQL ダンプまたはリストアに適用され、S3 転送と Tor アーカイブには個別の制限があります。データベースごとのオーバーライドや、検証済みのコンテナ内 exec 終了は実装されていません。

### 1つの操作を検査・リコンサイルする {#backup-operation-recovery}

**Omnitron 0.4.13 から利用可能です。** これらのコマンドは既存の `OmnitronBackups` 操作コントラクトを公開します。コントローラーと同じレシートを使用し、個別の CLI ジョブレジストリはありません。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` は未完了のバックアップおよびリストアの試行を一覧表示します。完全な UUID を指定すると、終端履歴を含めてその試行を読み取ります。検査は読み取り専用です。キャンセルとリコンサイルには、管理者権限と検査時と完全に一致するリビジョンが必要です。古いリビジョンの場合は、新しいリビジョンを取得してアクションを繰り返すことなく失敗します。

`reconcile` は同じ実行を監視するものであり、ダンプやリストアを繰り返すことはありません。`cancel` は所有者にその試行を停止するよう依頼し、期限付きの確認を待ちます。成功したリコンサイルが **failed**（失敗）のバックアップを返すことがありますが、これはアーカイブが作成されたことではなく、実行が停止したことが確認されたことを意味します。未完了または不明な結果は、ゼロ以外の終了コードと `BACKUP_OUTCOME_UNCONFIRMED` を返し、JSON エラー内に完全なレシートを含めます。未レビューの試行はリソースの占有を保持します。どちらのコマンドも、作成が確認応答されていない場合に不完全なアーカイブを昇格させたり、コンテナ ID を捏造したりすることはありません。

`982499fb` でビルドされたバックエンドでは、期限切れのデータベース転送は `BACKUP_DEADLINE_EXCEEDED` コードを持ちます。行動する前にその `state` を確認してください。`failed` レシートは実行が終了したことを確認します。`unknown` レシートは期限が経過し、実行がまだリコンサイルを必要としていることを意味します。操作 UUID は、レシートを転送フェーズとアーカイブバイト数を含むデーモン診断にリンクします。以前のビルドでレシートが `BACKUP_FAILED` のみを報告する場合は、一致するスケジュールパスまたはデーモンエラーを調べてください。

### 不明なバックアップをレビューする {#backup-unknown-review}

**Omnitron 0.4.13 から利用可能です。** エグゼキューターのリコンサイルがデータベースバックアップの結果を確定できない場合、管理者は `omnitron backup acknowledge` を使用して、古いバックアップが成功、失敗、または停止したと主張することなく、新しいバックアップを許可できます:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

このコマンドは、認証されたアクター、理由、タイムスタンプ、およびレビューされたリビジョンを元のレシートに記録します。その状態は `unknown` のまま維持され、完了の証拠や認定されたアーカイブは存在しません。既存のアーカイブや未解決のステージングファイルはそのまま残ります。古い操作 ID を再実行することはできません。**新しい** バックアップ ID はデータベースを占有できますが、ネイティブリコンサイルによって古い実行が停止したか存在しないことが確認されるまで、そのリソースに対するリストアやその他の影響はブロックされたままになります。コントローラーがまだ試行を所有している間、またはランタイムのハンドオフを準備している間は、レビューは拒否されます。`backup operations` は引き続きレビュー済みの不明な試行を表示します。

終了ステータス 0 は、レビューがコミットされたことのみを確認します。応答が中断された後は、新しいリビジョンで決定を繰り返すのではなく、元のレシートを確認してください。キャンセルとリコンサイルは、それぞれ独自の結果チェックを保持します。

この RPC より前のコントローラーの場合、`--offline` は同じ操作ジャーナルを使用します。これには、通常のライフサイクルを通じてすべての管理対象サービスが停止されていること、記録された所有者のクリーンなシャットダウンとネイティブプロセスの証拠があること、およびバックアップレビューをサポートするランタイムが選択されていることが必要です。このコマンド自体はサービスを停止**しません**。このパスを実行する前にメンテナンスウィンドウとロールバックを準備してください。対応するコントローラーでの通常のオンラインコマンドでは、シャットダウンは不要です。

レビューが記録されると、ランタイムの選択、バックエンドの置き換え、および復旧は、その履歴とリストア制限を保持できないコントローラーを拒否します。アプリケーションリリースや実行所有者が以前のバージョンに戻ったとしても、ロールバックは互換性のあるバックエンドを保持する必要があります。これはアドミッションの決定であり、欠落した実行レシートの修復ではありません。

スケジュールはデーモンの再起動を跨いで永続化されますが、デーモンが停止している間は実行されません。アクティブな取得、リストア、およびスケジュールされた保持処理はバックエンドのハンドオフをブロックします。準備処理はスケジュールの受け入れを一時停止し、中止されたハンドオフは永続化されたスケジュールを再び有効化します。

Omnitron 0.4.9 では、明示的な `OmnitronBackups.deleteBackup` 操作もフェンス制御されます。アーカイブの削除は非同期で行われるため、大きなファイルの削除によって RPC やハートビートが停止することはありません。1つのアーカイブに対するリストアと削除は直列化されますが、独立したアーカイブは互いに独立したままです。削除は、ファイルとインデックスエントリが削除された後にのみ確認応答されます。失敗した場合は、再試行する前に報告された ID を確認してください。インデックスが未完了のクリーンアップを保持している一方で、ファイルがすでに存在しない場合があります。一覧表示が暗黙的にその削除を完了させることはありません。

## Kubernetes {#kubernetes}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes Pod を一覧表示します |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | デプロイメントをスケーリングします |

## ノード（インフラマシン） {#nodes-infrastructure-machines}

フリート操作やリモートデプロイのために物理マシン・仮想マシンを登録します。`remote daemons` とは異なり、ノードはデーモンが動作しているかどうかを問わず SSH ターゲットとなります。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron node list` (エイリアス `ls`) | 登録済みノードと最後に観測された接続状況を表示します。`--json` では `data.nodes` に完全な ID を返します。 |
| `omnitron node add ...` | ノードを登録します（下記のフラグを参照） |
| `omnitron node update <id> ...` | ノードを更新します |
| `omnitron node remove <id>` (エイリアス `rm`) | ノードを削除します |
| `omnitron node check [id]` | 接続チェックを行います（省略時は全ノード） |
| `omnitron node ssh-keys` | `~/.ssh/` から利用可能な SSH 鍵を一覧表示します |
| `omnitron node reconcile <node>` | 過去の未検証メトリクスを検査します（管理者のみ） |
| `omnitron node alert-drill <node> [--reconnect]` | 登録済みワーカー 1 台から[マーク付きテストインシデント](./observability.md#alert-drill)をキューに入れて検証します。管理者権限が必要です。 |

フリート自動化には `omnitron --json node list` を使用してください。各ノードには完全な ID、エンドポイント、ランタイム、タグ、および最新のステータスが含まれます。ステータスが null の場合は、コントローラーにまだ観測結果がないことを意味します。このコマンドは古いコントローラーに対しても同様に動作します。

生の node-check 結果を解釈するブラウザーや CLI ツールでは、`@omnitron-dev/omnitron/node-check` から `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED`、および `OmnitronCheck` / `OmnitronFinding` 型をインポートできます。すべての観測結果を `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` に分類するため、SSH タイムアウトや不正な形式の出力が `not-installed` や `not-running` と誤認されることはありません。

SSH 鍵認証では、ノードレジストリはファイル参照または暗号化された秘密鍵を保持します。ノードの読み取りや編集を行うと、インライン鍵に対して **Keep stored key** が表示されます。ノードのホスト、ポート、または SSH アカウントを変更する場合は、明示的な認証情報の選択が必要です。既存のインライン鍵は起動時にボールトへ移行されます。ボールトが利用できない場合、元の認証情報は復旧のために保持され、コントローラーは保留中の移行を報告します。

`node reconcile` は、`--restore` を指定しない限り読み取り専用です。元のタイムスタンプ、値、および正規化されたラベルを使用して、保持されているソースサンプルを PostgreSQL と比較します。一致するサンプルは再利用され、欠落しているサンプルは Titan の永続ストレージトランザクションを通じて復元されます。ソースはそのコミット後にのみ証明を受け入れます。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` のデフォルトは `1` で、`1..2000` を受け付けます。1 ページには最大 256 エントリおよび 2 MiB が含まれます。JSON 出力には件数、未解決のソース行、および `continuation` オブジェクトが含まれます。その `after`、`through`、`epoch` を再開するには、`--after`、`--through`、`--epoch` を使用します。確認応答（acknowledgement）が失敗した後は、同じカーソルで再試行してください。完了した修復を繰り返しても新しいサンプルは作成されません。

ソースは照合（reconciliation）プロトコルをサポートしている必要があります。未検証エントリがない古いノードは no-op として応答します。ギャップのある古いノードについては、互換性のあるアップデートまたはレビュー済みのメンテナンスワーカーを準備してください。このコマンドが暗黙的に SSH コードを実行することはありません。[過去の照合](./cluster.md#reconcile-historical-metric-receipts)を参照してください。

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

`--ssh-secret-stdin` を指定すると、対話型ターミナルではマスクされたプロンプトが表示されます。**Enter** でパスワードまたは鍵のパスフレーズを送信し、**Ctrl+C** でノードを変更せずにキャンセルします。パイプの場合は EOF まで読み取られ、末尾の LF/CRLF が 1 つ削除されますが、スペースは保持されます。入力は 64 KiB に制限されています。シークレットがコマンドライン引数になることはありません。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

`node update` では、`--ssh-auth` で明示的に変更しない限り、シークレットはノードに登録済みの認証方式に紐づけられます。そのため、既存の鍵認証ノードに鍵のパスフレーズを渡す際に `--ssh-auth key` を繰り返す必要はありません。

## Webapp（コンソール UI） {#webapp-console-ui}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron webapp build` | React + Vite バンドルをビルドします |
| `omnitron webapp start [-f]` | Console を起動して自動起動を有効にします。`-f, --force` はこのインスタンスが所有するコンテナを明示的に置き換えます |
| `omnitron webapp stop` | このインスタンスの Console を停止し、自動起動を無効にします |
| `omnitron webapp status` | コンテナの状態と公開アドレスを読み取ります |
| `omnitron webapp open` | Console を開きます。必要に応じて自動起動設定を変更せずに一時起動します |

Omnitron 0.4.13 では、CLI とデーモンに対して統一された Console ライフサイクルを提供しています。start はサービス中のデーモンのローカル管理者ソケットと、設定済みのポートおよび公開ポリシーを使用します。status と stop は Docker を独立して検査するため、バックエンドに障害が発生していても Console の停止を妨げません。レビュー済みのランタイムアップデートが進行中の場合、そのレシートが終了状態に達するまで Console の変更は保留されます。これらのローカルライフサイクル操作には、macOS/Linux ネイティブのロック機構が使用されます。

5 つのコマンドすべてがグローバルな `--json` をサポートしています。build の出力には `distPath` と `durationMs` が含まれ、ビルダーのサブプロセス出力もキャプチャされます。start は観測された `running`、`healthy`、`port`、`url`、`autoStart` を報告し、stop は `stopped` と `autoStart` を報告します。`autoStart` が null の場合は、更新対象の保存済みデーモン設定が存在しなかったことを意味します。open はシステムのブラウザーランチャーを待機し、`browserOpened` と、最初に Console を起動したかどうかを報告します。

ライフサイクルエラーでは、`outcome: "not-started"`（例：デーモンが不在）、`"unknown"`（コンテナ操作に失敗し、部分的な変更が行われた可能性がある）、および `"applied"`（Console のアクションは完了したが、システムブラウザーを開くなどの後続ステップに失敗した）を区別します。applied 結果はロールバックではありません。再試行する前に `omnitron --json webapp status` を確認してください。


## ナレッジベース（MCP） {#knowledge-base-mcp}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron kb mcp` | AI アシスタント向けの MCP stdio サーバーを起動します |
| `omnitron kb index [--full] [--watch]` | ナレッジベースのインデックスを再作成します |
| `omnitron kb status` | KB インデックスの健全性と統計情報を表示します |
| `omnitron kb query <question>` | KB に対してクエリをテストします |

## 終了コード {#exit-codes}

| コード | 意味 |
| ---- | ------- |
| `0`  | 成功 |
| `1`  | 一般的な失敗（RPC エラー、設定エラーなど） |
| `2`  | デーモンに到達不能 |
| `3`  | 認可失敗 |

`--json` 出力と組み合わせることで、あらゆる CI やエージェントパイプラインを駆動するのに十分な情報が得られます。

## ヒント {#tips}

- **`omnitron --json status | jq ...`** — スクリプト可能なチェックのために `jq` へパイプします。
- **`omnitron logs my-app -f --grep error`** — 頻出パターンに絞ってログをリアルタイム追跡します。
- **`omnitron exec my-app users findById '"u_42"'`** — 引数にクォートされた JSON 文字列を指定している点に注目してください。
- **`up` の前に `omnitron status`** — すでに何が動作しているかを確認することで、意図しない二重起動を防ぎます。
- エージェントワークフローでは **`omnitron --json`** — スタイル付きの出力は安定していないため、決してパースしないでください。

## リリース {#releases}

`omnitron release` は、プロジェクトおよびランタイムのコミットからアーティファクトをビルドし検証します。ビルド、アテステーション、アーティファクトストア転送、および保持コマンドについては、[リリースと検証](./releases.md)を参照してください。

`omnitron release status <project>` を使用すると、最後に記録されたデプロイメントと並べて、現在のスタック状態、ノード到達性、およびアプリケーション数を確認できます。`--json` でも同じ証跡が得られます。終了コード `2` は未報告の現在のリリース ID を含む不完全な応答を示しており、「何もデプロイされていない」と解釈してはなりません。`release list` および `show` はコントローラーのアーティファクトと監査履歴を説明するものであり、それらのアーティファクトが現在動作中であることを主張するものではありません。

`omnitron release status <project> --inspect-installed` は、各スタックに保持されているアーカイブ、ブートストラップ、および報告されたフレームワークビルドの明示的な読み取り専用検査を追加します。アプリケーションを再起動したり、起動証跡を変更したりすることはありません。アーカイブの SHA-256 とバイト数によって一致するすべてのカタログリリースが識別され、変更、曖昧な一致、および利用不能なノードバックエンドも可視化されます。JSON ではこれらの結果が `installed` に格納され、検証済みの起動レシートや監査履歴とは分離されます。ブートストラップの一致は部分的な確認であり、インストールまたはロードされたすべてのコードを証明するものではありません。この操作は viewer 権限で利用でき、ノード数、アーカイブ数、および時間制限によって制約されます。

## その他の運用コマンド {#additional-operational-commands}

| コマンド | 動作と主なオプション |
| --- | --- |
| `omnitron stack account <project> <stack>` | リモートスタック上でプロジェクトのアカウントツールを実行します。`--username` はアカウントを作成し、生成されたパスワードをボールトに保存します。`--show` と `--census` はそれを検査します。`--remove` にはアカウント ID が必要です。ロールモデルとツール実装はプロジェクト側が提供します。 |
| `omnitron stack maintenance <project> <stack> [action]` | デフォルトでゲートウェイのメンテナンスロックを読み取ります。`on --minutes 15` で期限付きロックを設定し、`off` で解除します。 |
| `omnitron remote restart <alias> <app>` | 登録済みリモートデーモン上の指定したアプリケーションを再起動します。 |
| `omnitron fleet rollout import <runtimes...>` | コントローラーアカウント配下にシールドされた Linux ビルドを受け入れます。同一のインポートでは不変のカタログエントリが再利用されます。 |
| `omnitron fleet rollout builds` | カタログのコミット、アーキテクチャ、Node バージョン、およびダイジェストを一覧表示します。`--json` をサポートします。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | バッチを保存し、適格性検証（qualification）を開始します。`--stage` は一致するカタログビルドを配布します。`--apply` はすべてのノードが適格となった後にプランを送信します。`--wait` は適格性検証または有効化を追跡します。べき等な送信には `--request-id <uuid>` を使用してください。 |
| `omnitron fleet rollout apply <id>` | レビュー済みのマネージドバックエンドアップデートを計画された順序で開始します。 |
| `omnitron fleet rollout status [id]` | 保存されたプランと各サーバーの結果を読み取ります。追跡するには `--wait` を使用してください。 |
| `omnitron fleet rollout reconcile <id>` | 不確実な結果を現在のノード証跡と照合して確認します。 |
| `omnitron fleet upgrade [nodes...]` | 登録済みノード上に Omnitron をビルドしてインストールします。まず `--dry-run` から始めてください。`--keep` で保持するバージョン数を制御します。ダーティなワーキングツリーには `--allow-dirty` が必要です。 |
| `omnitron secret generate <key>` | 値を出力せずにボールトシークレットを生成します。`--bytes` は 16〜1024（デフォルト 32）、`--encoding` は base64、base64url、または hex を受け付けます。 |
| `omnitron secret copy <from> <to>` | 値を出力せずにボールトキー間で値をコピーします。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | ペアとなる RPC パスワードと bitcoind 認証値を生成します。`--user-key` と `--auth-key` が必要です。 |
| `omnitron infra inspect <project/stack>` | リモートホストのサービスを変更せずに検査します。省略可能で繰り返し指定できるセレクター：`--unit`、`--path`、`--snap`、`--config`。認証情報の設定キーは拒否されます。 |
| `omnitron audit` | コントロールプレーンの変更を新しい順に表示します。`--action`、`--resource`、`--actor`、`--before` でフィルタリングできます。次のページを続けるには `--before-id <entry-id>` を使用し、2 つのカーソルオプションを併用しないでください。`--limit` は 1〜500（デフォルト 50）を受け付けます。 |

アカウントクリーンアップモードはプロジェクトのツールに属します。`--leftovers` はセンサス（現状調査）を実行し、`--leftovers rehearse` はロールバックされるトランザクション内で削除をリハーサルし、`--leftovers apply` はコミットされる削除をリクエストします。クリーンアップを適用する前に、センサスとプロジェクトポリシーを確認してください。

フリートプランのレシートは各ターゲットの `backupOperations` を公開します。CLI と Console には、プランを適用する前にそれらの ID、リビジョン、およびリソースが表示されます。完了したアーカイブは引き続き利用可能です。終了した試行にはキャンセルは不要ですが、変更されたり新しくアクティブになったりした試行には新しいレビューが必要です。自動ロールバックには、プランニング後に開始されたバックアップをキャンセルする権限はありません。

## フリート復旧とホストイングレス {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` は、選択したノードに対し、レシートからバンドルの有効化を復旧するよう要求します。該当する操作によって生成されたレシートを使用してください。復旧は新規リリースではなく、任意のファイルをデプロイするコマンドでもありません。

`omnitron infra ingress` は、アプリケーションスタックから独立してホスト所有のイングレスを管理します。`status` は構成済み世代と観測された世代を読み取り、`recover` は中断された公開処理を復旧します。マニフェスト駆動の操作では比較交換（compare-and-swap）チェックに期待される世代を使用するため、古い計画がより新しい所有者の状態を上書きすることはありません。利用可能な操作については `omnitron infra ingress --help` を参照し、対象のホストおよび所有者に属する JSON マニフェストを指定してください。

制御されたメンテナンスウィンドウを行う場合は、所有者のドメイン、TLS、および予約済みポートを保持し、各ルートのロケーションに `[{ "path": "/", "deny": 503 }]` を指定してください。サービスや静的マウントを変更する前に、検証と適用を行います。HTTPS は `503`、`Retry-After: 60`、および `Cache-Control: no-store` を返し、他の所有者のルートはそのまま維持されます。`infra ingress restore` 用に、以前の世代とメンテナンス時の所有者リビジョンを保持しておいてください。非公開の準備状況チェックに合格した後にのみトラフィックを開放します。イングレスの復元はルーティングを変更するものであり、アプリケーションのプロセスやデータは変更しません。メンテナンス状態は、明示的な公開または復元が行われるまでデーモンの再起動をまたいで持続します。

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

パスワード入力、アカウントのページネーション、およびアトミックなロール変更については [Console アクセス](./access.md) を参照してください。独立して検証されたホストピン、セッションの所有権、および `Ctrl+]` による切断については [SSH ワークスペース](./terminal.md) を参照してください。

| コマンド | 結果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | オフラインのコミッショニングホスト上で、レビュー済みの登録情報に署名します。公開用の署名済み登録情報を書き出すには `--key-file` と `--output` を指定してください。[所有者復旧](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 実行中のデーモンからの有効な RPC 権限 |
| `omnitron access users` | 継続カーソル付きの安全なアカウントディレクトリ |
| `omnitron access create` | 非表示プロンプトまたは標準入力から読み取ったパスワードでアカウントを作成 |
| `omnitron access role` | 比較交換によるロール変更とセッション失効 |
| `omnitron access revoke` | アカウントのセッションを失効 |
| `omnitron node ssh-key` | ホストフィンガープリントの検査または明示的な信頼 |
| `omnitron node ssh` | Xec 経由の対話型シェル |
| `omnitron terminal list` | この呼び出し元が所有するセッションの一覧表示 |
| `omnitron terminal close` | 所有するターミナルを閉じる |

## ファイルワークスペース {#file-workspace}

`omnitron files` は、監査済みの Console ファイルサービスを共有しています。コマンドには `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish`、`upload-abort` があります。すべて `--json` に対応しており、検証付きの変更操作では観測された `--version` を使用します。単一ディレクトリに対しては、`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` によりアーカイブファイルまたは復元フォルダーを明示的に選択できます。また、`archive-formats --node <source> --to-node <destination>` でノードペアの対応形式を調査できます。フラグ、使用例、所有権、制限事項、および復旧については [ファイルワークスペース](./files.md) を参照してください。

スタックの stop/status JSON には、ノードごとの確認情報を含む永続的な `stopOperation` が含まれます。応答が失われた場合は未確認とみなされ、必要なすべてのノードが停止を承認するまで CLI は失敗として終了します。リトライ、既存の割り当てバインディング、およびアップグレードの前提条件については、[確認済みスタック停止](./projects.md#confirmed-stack-stops) を参照してください。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — 各コンポーネントの役割
- [デーモン](./daemon.md) — `up` / `down` が実際に何を行うか
- [サービスリファレンス](./services-reference.md) — すべての CLI コマンドが対象とする RPC サーフェス
- [Console](./console.md) — GUI 版の同等機能
