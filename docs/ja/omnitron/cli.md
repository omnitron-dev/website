---
sidebar_position: 3
id: "ja/omnitron/cli"
slug: "/ja/docs/omnitron/cli"
title: "CLI リファレンス"
description: "タスク別にコマンドを検索し、レビューで何が承認されるかを確認して、対応するオペレーターガイドを見つけます。"
locale: "ja"
canonicalId: "omnitron/cli"
canonicalSha256: "3c996c27c565c637"
---

# CLI リファレンス {#cli-reference}

`omnitron <command>` は単一のバイナリです。管理コマンドは `~/.omnitron/daemon.sock` を介して Netron RPC を使用します。ローカルのビルド、設定、マイグレーションコマンドは CLI プロセス内で実行され、アプリケーションのマイグレーションはデーモンが起動していなくても実行できます。

現在のインストール環境で利用可能なオプションを確認するには、`omnitron <group> <command> --help` を使用してください。このページは [API インデックスのソースリビジョン](../reference/api-index.mdx) に準拠しています。一部のコマンドには、公開パッケージに含まれるものより新しいコントローラーが必要です。

## 稼働中のノードを確認する {#check-a-running-node}

まずは読み取り専用の確認から始めます。`edge` は一覧にある名前に置き換えてください。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 確認したい内容 | 確認箇所 |
| --- | --- |
| どのコードがリクエストを発行したか | リモートリクエストであっても、CLI のバージョンはコマンドを実行しているマシンのものです。 |
| ノード全体が更新されたか | backend、owner、guardian の各行にあるパッケージと Git コミットを比較します。backend のハンドオフにより、他のロールが以前のビルドのまま残る場合があります。 |
| 観測データは最新か | プロセス状態を解釈する前に、**Owner RPC**、観測データの経過時間（age）、および owner epoch を確認してください。 |
| 稼働中のアプリに PID がないのはなぜか | 1 つのグループに複数のプロセスが含まれることがあります。ターミナルの表示幅を広げ、インデントされたプロセス行で名前、状態、PID を確認してください。ダッシュ（`-`）は、その行に PID が指定されていないことを示します。 |
| アプリはリクエストを処理できる状態か | ヘルス状態とリリースの確認には `omnitron stack status <project> <stack>` を使用してください。オンライン状態のプロセスであっても、依存関係の待機中である場合があります。 |

古いピアではバージョンや子プロセスが省略されることがあります。`not reported` は証拠の欠如として扱ってください。自動化の場合は、`omnitron --json remote status edge` を実行し、返されたロールとアプリケーション世代（generation）を確認してください。

## 単一のスタックを調査する {#inspect-one-stack}

質問を選択し、`omnitron stack list` から取得した名前を入力してください。このビルダーは読み取り専用コマンドのフォーマットのみを行い、入力された名前はブラウザー外へ送信されません。生成されたコマンドは、対象のコントローラーに対してご自身で実行してください。

<StackInspection hydrate="visible" locale="ja" />

たとえば、まずスナップショットを取得し、その後同じプロセスで正常な観測結果が 2 回得られるまで待機します。`reports` と `dev` はお使いのプロジェクトとスタックに変更してください。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**なぜ 2 回待機するのですか？** 観測の間に置き換えプロセスがオンラインになる可能性があるためです。CLI は各プロセスの世代（generation）、PID、再起動回数に加え、リリース、起動、インフラの証拠を確認します。ID が変化した場合は新しい 2 回分の観測が開始されます。タイムアウトしてもスタックには一切変更を加えません。

前提条件が不足している場合は、起動を判断する前に [計画された変更内容を確認](#stack-management) してください。リモート転送の場合は、その操作を [デプロイ記録](#trace-a-deployment) と比較してください。[Console で同じスコープを確認](./console.md#workspace-and-stack-scope) することもできます。

## グローバルオプション {#global-options}

| オプション / 環境変数 | 効果 |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json` | 機械可読な JSON 出力（スピナーや装飾を抑制します） |
| `--version` | CLI のバージョンを表示します |
| `--help` | コマンドごとのヘルプを表示します |

`--json` をサポートするコマンドは、標準出力に `{ "ok": true, "data": ... }` の結果を 1 つ返し、エラー時は標準エラー出力に `{ "ok": false, "error": ... }` を返します。機械向け出力は明示的なアクションコントラクトです。非対応のコマンドは、**アクションの読み込みや実行を行う前に**フラグを拒否し、終了コード `2`、コード `JSON_OUTPUT_UNSUPPORTED`、`outcome: "not-started"` で終了します。操作を実行してから出力形式についてエラーを出すことはありません。これは `OMNITRON_OUTPUT=json`、ネストされたコマンド、およびエイリアスにも適用されます。

JSON 対応として宣言されたコマンドが結果を返さずに終了した場合は、`JSON_OUTPUT_CONTRACT_VIOLATION` および `outcome: "unknown"` を報告します。この場合、操作自体は完了している可能性があるため、再試行する前に状態を確認してください。有限実行コマンドは終了前に出力を検証し、標準出力と標準エラー出力をすべてフラッシュするため、大規模なログエクスポートを別プロセスへパイプしても欠落しません。JSON の結果と終了ステータスの両方を確認してください。

## コマンド一覧 {#command-index}

| グループ | コマンド |
| ----- | -------- |
| **デーモンのライフサイクル** | `up`, `down`, `ping`, `kill` |
| **バックエンドのインストールと置換** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **コントローラービルド** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **リリース受け入れ検査** | `stack check-release <project> <stack> <id>` |
| **開発用 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **プロジェクト** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **トポロジ** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **スタック** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **アプリのライフサイクル** | `start`, `stop`, `restart`, `reload` |
| **情報表示** | `list` (エイリアス `ls`), `status`, `config`, `init` |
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
| **アクセス制御** | `access show`, `access users`, `access create`, `access role`, `access revoke` |
| **SSH** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close` |
| **Web アプリ** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **ナレッジベース** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## トポロジワークスペース {#topology-workspace}

`omnitron topology refresh <project> [stack]` は、アプリケーションを起動せずにブートストラップ時の依存関係宣言をプライベート SQLite に明示的にキャプチャします。この操作には admin 権限が必要であり、境界付きの別個のリーダープロセスを使用してアプリケーションごとの失敗を返しつつ、最後に成功したメタデータを保持します。グラフの読み取りは viewer 権限でも引き続き利用できます。アプリケーションまたは依存関係のリビルド後に更新を実行し、`project topology` または `topology show` でソース／キャプチャ時刻とカバレッジ警告を確認してください。

独立して所有されるローカルスタック向けに準備された候補の宣言を読み取るには、`omnitron topology refresh <project> <stack> --release <id>` を使用します。管理者は、以前のリリースが稼働している間にこれらをキャプチャできます。[ローカルリリースの準備](./releases.md#pin-a-local-stack)を参照してください。

`omnitron topology show <project> <stack>` は、設定済み（configured）、目標（desired）、および観測済み（observed）の配置を読み取ります。`export` はポータブルな JSON を書き出し、`draft <project> <stack> <file>` はリビジョン保護されたドラフトを保存し、`plan` はそれを検証し、`apply <project> <stack> <plan-id>` はそのターゲットを受諾します。受諾しても実行可能な設定が変更されたり、マイグレーションが実行されたりすることはありません。[トポロジのレビュー、権限、および制限](./topology.md)を参照してください。

## データベースマイグレーション {#database-migrations}

`omnitron migrate [status|verify|up|down]` はデフォルトで `omnitron.migrations.ts` を使用します。`--config` は設定ファイルを選択し、`--daemon` はデーモンデータベースを明示的に選択します。`up --dry-run` はプレビューを行い、`up --to NAME` はプレフィックスを選択して適用し、`down --steps N` はサフィックスをロールバックします。`verify` は整合性が不明または不一致の場合に終了コード 2 で終了します。`up` および `down` の直接実行にはスタンドアロン構成のインストールが必要です。クラスター構成のコントローラーでスキーマを変更する場合は、レビュー済みのバックエンドスキーマワークフローを使用してください。[マイグレーションの設定と復旧](./migrations.md)を参照してください。

## バックエンドの置き換え {#backend-replacement}

`backend status --json` は、実行中のデーモンが常駐実行（resident execution）をサポートしているかどうかを報告します。`backend upgrade <sealed-dist> --check` は候補およびロールバック用アーティファクトを検証します。`--check` を指定しない場合、常駐モードのバックエンドのみを置き換えます。`backend abort <checkpoint>` は退役（retirement）前の準備をキャンセルします。`backend recover <checkpoint>` は無関係な稼働中バックエンドへの割り込みを拒否し、起動時選択の公開が中断された場合に検証済みの後継を調停（reconcile）できます。

`omnitron backend install <sealed-runtime>` は、検証済みリリースを有効化せずに永続ストレージへコピーします。`omnitron backend installation --json` は起動時の選択状態および未完了の有効化を報告します。`omnitron backend select <sha256>` は、バックエンドと実行オーナーが停止している間に限り、インストール済みのリリースを選択します。稼働中のインストールには `backend upgrade` を使用します。これは準備完了（readiness）後に選択を確定し、ロールバックを保持します。安定したランチャーは `$OMNITRON_HOME/runtime/bin/omnitron` です。

ランチャーは、リカバリ用の独立した管理ブートストラップを保持しつつ、選択された CLI に追従します。以前のアップデートによりランチャーが古いリリースのまま残っている場合は、現在の CLI で `omnitron backend launcher --json` を実行してください。これにより、選択されているインストール済みランタイムが検証され、インストールロックの下でランチャーがアトミックに更新されます。別のバックエンドを選択したり、サービスやアプリケーションを再起動したりすることはなく、未完了の有効化がある場合は拒否します。通常のヘルプやバージョン呼び出しは、バックエンドアーティファクトの完全な受け入れ検証を繰り返さずにプライベートな選択状態を読み取ります。一方、バックエンドの起動および移行では、引き続き完全な封印ランタイム（sealed runtime）を検証します。

オーナーの再起動をスケジュールする前に、候補をインストールしてから、その CLI をインスタンスに対して実行してください。

```sh
omnitron --json backend select <installed-sha256> --check
```

この結果により、現在および提案中のリリースとマイグレーション範囲が特定されます。このチェックはアプリケーションがオンラインの間でも実行できます。選択（selection）では、バックエンドとオーナーが停止した後、インストールロックの下で同じチェックが繰り返されます。クラスター協調が無効化され独立して監視されているワーカーは、両リリースにおける完全な SQLite マイグレーションレジストリを比較します。コントローラー、登録済みワーカー、およびマネージドロールが証明されていないインストールは、両方のレジストリを比較します。ワーカーマイグレーションに変更がある場合は、別途データ移行が必要です。コールド選択チェックが成功しても、ライブオーナーとの互換性が保証されるわけではありません。その判断には `backend upgrade --check` を使用してください。

ウォームバックエンドのレビューには、コントローラーおよびガーディアン側で `backendHandoffReviewProtocol: 1` が必要です。`backend upgrade <sealed-dist> --check --json` は、レビューされたコントローラー、設定ダイジェスト、および正確なバックアップ試行を報告します。適用時は、ジャーナルリビジョンを通じてそれらの所有下にある試行のみをキャンセルできます。候補は退役前に凍結されたチェックポイントを引き続き検証します。レビューによってリカバリ証明書が公開されるわけではありません。不明な結果や新しいバックアップ試行がある場合、移行はブロックされます。スタンドアロンのアップグレードはそのコマンド内で新たに受け入れ検証を行います。個別の `--check` は検査であり、永続的な承認ではありません。フリートおよび local-sync プランは、呼び出しをまたいでレビュー済み権限を保持します。

サポートされている独立サービスでは、`omnitron backend guardian prepare <sealed-runtime>` がプライベートな移行プランを記録します。`omnitron backend guardian apply <plan>` は、実行オーナーとアプリケーションプロセスを維持したままそのプランを適用または再開します。既存のバックエンドリリースは、更新されたガーディアンの下で復元されます。

`omnitron backend schema prepare <sealed-runtime>` はマスターデータベースを読み取り、明示的にレビューされた互換性のある追加変更のためのプランを保存します。`omnitron backend schema apply <plan>` は共有マイグレーションロックの下でそれを適用または再開します。ロールバック後、`prepare <sealed-runtime> --from-plan <applied-plan>` は元のランタイムと正確なデータベース履歴を確認した上で、すでに適用済みの同じ拡張を修正済み候補に結び付けます。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` は、2 つの封印リリース間でのアップグレードまたはロールバックにおいて、その正確な適用済みプランを要求します。レガシーブリッジ、変更された定義、外部データベース、およびローカルノードのスキーマ移行は拒否されます。

**Omnitron 0.4.13 以降:** `backend select <installed-sha256> --schema-plan <applied-plan>` は、すでに適用済みのマスター拡張の後にコールド選択を受け入れます。これはプライベートな公開済みレシート、元の封印リリース、実際のデータベース、および完全なマイグレーション履歴をチェックします。後続の候補は、プランのターゲットと完全に同一のマスターおよびノードマイグレーションツリーを持っている必要があります。このコマンドはデータベースを検査するだけであり、マイグレーションを適用したり新しい拡張を承認したりはしません。実際の選択には、引き続きバックエンドとオーナーが停止している必要があります。`--check` は通常のインフラストラクチャレビューも実行するため、別の操作が未解決のまま残っている場合は拒否することがあります。

`backend upgrade --check` には候補側の CLI を使用してください。ドレインや委譲の前に、オーナーが宣言したライフサイクル契約がチェックされます。非互換のオーナーには計画的なオーナー移行が必要です。バックエンドが報告する場合、`backend status --json` には `execution.ownerCapabilities` が含まれます。

### 実行オーナークラッシュ後のリカバリ {#recover-after-an-execution-owner-crash}

オーナーが異常終了すると、アプリケーションプロセスが生存したまま残ることがあります。新しいオーナーはそのネイティブプロセスハンドルを引き継ぐことができず、通常の起動では同一ブート内の異常終了レシートが拒否されます。生存しているアプリケーションを停止する前に、クラッシュの証跡を保全し、ノード固有のドレインとロールバックを準備してください。

launchd を使用する macOS または systemd システムサービスを使用する Linux では、`omnitron backend owner-reconcile prepare <worker-pids>` によってプライベートなリカバリプランが封印（seal）されます。非 Node プロセスを含め、クラッシュ前に記録されたすべてのアプリケーション、ワーカー、および子孫プロセスの PID をカンマ区切りリストで指定してください。プランにはプロセスのライフタイム、ホストのブート、設定されたサービス、コントローラージャーナル、および異常終了オーナーレシートが紐付けられます。Linux では設定された cgroup も記録され、macOS では launchd ドメイン、ネイティブブートセッション、観測された子孫プロセス、およびそれらが保持するプロセスグループが記録されます。このコマンドはプライベートなプラン／封印レコードのみを書き込み、SQLite を開いたり、サービスを停止したり、アプリケーションにシグナルを送ったりはしません。変更されたプランやレガシーな未封印プランは、新たに準備し直す必要があります。

別途承認されたドレインの後、`omnitron backend owner-reconcile acknowledge <absolute-plan>` は、古いオーナーのアイデンティティが終了していること、設定された両サービスが停止していること、観測された所有グループが空であること、記録されたすべてのライフタイムが消滅していること、および実行ソケットがカーネルから存在しなくなっていることを要求します。不明または不完全な観測結果、変更された設定、ジャーナル、ブートセッション、またはプランがある場合はリカバリが拒否されます。確実に古いオーナーのものと証明されたソケットのみが削除対象となります。元の異常終了レシートはアーカイブされ、正常終了を装うように書き換えられることはありません。

macOS では、この証明は指定されたアイデンティティ、観測された子孫プロセス、および保持されたプロセスグループを対象とします。通常の launchd ユーザーには cgroup に相当する封じ込め機構がないため、そのコホートに一度も記録されずにすでにデタッチされ親プロセスが変更（reparent）されたプロセスを確実に発見することはできません。独立して記録された子孫プロセスも含めてドレインを監査し、プロセス名検索の結果が空であることを証跡として扱わないでください。ネイティブの `ps`、`launchctl`、`sysctl`、および `lsof` の観測がすべて成功する必要があります。

macOS のブートフェンスには、プロセスライフタイム検査と共有される `kern.bootsessionuuid` が使用されます。従来の `kern.boottime` テキストは同じカーネルが稼働し続けていてもずれることがあり、タイムスタンプが変化しても再起動の証明にはなりません。ダーティなレガシーレシートは、テキストが異なっていても明示的な調停（reconciliation）が必要です。新しいプランは完全な元のレシートとそのハッシュを保持しつつ、現在の UUID に紐付けます。起動時刻テキストに基づく古いプランは再準備する必要があります。真正にクリーンなレガシーレシートは、引き続き通常起動の対象となります。レガシーまたは不正形式のログライターアイデンティティは、その PID が生存している間は未確認のままとどまります。診断出力はその不確実性を説明し、ネイティブレベルの終了が確認された後にのみリカバリが進行します。

互換性のある後継オーナーは、アプリケーションを起動する前にカーネルロックの下で確認応答（acknowledgment）を一度だけ消費します。Linux では `flock` を、macOS ではネイティブの `lockf` を使用します。ヘルパーの終了後も Node がロック済みファイル記述子を保持し、ロックファイルの削除や古い PID への信頼に頼ることなくプロセス終了時に解放されます。また、永続的な消費レコードにより、最終的な確認応答の公開が失敗した場合のリプレイも防止されます。これらのプライベートレコードは偶発的な競合やリカバリの中断から保護するためのものであり、同一のファイルシステム UID を持つ別プロセスに対する証明（attestation）ではありません。

起動に失敗した場合は、新しいプランと新しいネイティブ証跡が必要です。このリカバリ契約を持たない古いランタイムは、後継が真正な正常終了を完了した後にのみ復元できます。別のオーナークラッシュ後に無条件の旧バイナリロールバックを保証しないでください。孤児プロセスの自動引き継ぎは実装されていません。

[要件、初回移行、およびリカバリ](./backend-handoff.md) を参照してください。

## ローカルランタイムの更新 {#local-runtime-updates}

`omnitron runtime` はネイティブアーティファクトの検証を担当します。`omnitron runtime update` は、ローカルの監視機能（supervision）、Console、および記録されたスタックのレビュー済み移行を担当します。

| コマンド | 結果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 候補を実行せずに、シールされたファイル、リンク、実行ビット、およびホストの互換性を検証します |
| `omnitron runtime update prepare <runtime>` | 検証済みの候補をインストールし、現在のインストール、スタックの選択、インフラストラクチャ、および復旧計画を記録します |
| `omnitron runtime update apply <digest>` | その正確な SHA-256 計画を再確認して 1 回適用します |
| `omnitron runtime update status [digest]` | 永続的なレシートをオフラインで読み取ります。ダイジェストを指定すると、インストール済みの候補も確認します。 |
| `omnitron runtime update reconcile <digest>` | 操作の停止、開始、またはリプレイを行わずに、完全に観測された稼働中の候補を受け入れます |
| `omnitron runtime update recover <digest>` | シャットダウン前に中断された受け入れを解除するか、プロセス移行後に以前のインストールを復元して検査します |

ローカル更新中の進行状況を確認するには、`omnitron runtime update status` を実行します。
エージェントは、`omnitron --json runtime update status --journal` を使用することで、デーモンが停止している間や候補が利用できない間でもレシートを読み取ることができます。
`receipt.phaseEnteredAt` には、アップデータが各フェーズに最初に入った時刻が記録されます。
検証済みの実行可能ファイルパスを取得するには、`omnitron --json runtime update status <digest>` をリクエストしてください。

更新を準備するには、クリーンな Omnitron チェックアウトから Xec を実行します。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

適用する前に、返されたスコープ、準備条件、および復旧の制限事項を確認してください。`pnpm exec xec update local-sync --review <digest>` は移行を実行し、リストされたアプリケーションを再起動する場合があります。応答が中断された後は `pnpm exec xec update local-sync --status` で確認し、不確実な操作を繰り返さないでください。候補がすでにレビュー済みの状態でサービスを提供している場合は、`pnpm exec xec update local-sync --review <digest> --reconcile` を使用します。復元には `pnpm exec xec update local-sync --review <digest> --rollback` を使用します。キャッシュディレクトリは現在のユーザー専用の非公開ディレクトリである必要があります。Xec は同じコミットとネイティブ Node プロデューサーに対する検証済みランタイムを再利用します。チェックアウトが変更された場合は新しい準備が必要です。開発チェックアウトでは、その正確なコミット、プラットフォーム、アーキテクチャ、および Node バージョンに対応する完了済みのローカルリリースビルドも検出します。バイト列は使用前にローカルで検証され、別のビルド、アーカイブのコピー、または CI リクエストは行われません。選択されたアーティファクトが無効な場合は、暗黙的に別のビルドへフォールバックするのではなく検証が失敗します。準備段階ではランタイムは有効化されません。

**Omnitron 0.4.13 以降:** ホストの準備では、検証済みターゲットのプロセスローカルなファイルシステム証明が保持されます。再利用時には、同じ内容を再読み込みすることなく、すべてのエントリの ID、パーミッション、所有権、および変更時刻が確認されます。ファイル、リンク、またはマニフェストが変更されると、その証明は無効になり、古いバイト列を復元しても復活させることはできません。新しいプロセスや別のコピーは独立して検証を行います。シリアライズされたパスと SHA-256 だけで検証のスキップが許可されることはありません。

パッケージングでは、最大 4 つの独立したパッケージをまとめてコピーします。インストールでは、最大 16 個の通常ファイルをまとめてフラッシュし、その後、子孫の後にディレクトリをフラッシュします。各フェーズは、失敗を返す前に受け入れられた I/O の完了を待機し、インストールは検証と永続性が成功した後にのみ公開されます。これらの上限は、バックアップ、ライブ状態、またはロールバックの受け入れを変更することなく直列処理を削減します。

`1ffcb13c` を含む Omnitron リポジトリビルドでは、シールされたランタイムがインストールされるとすぐに `local-stage` がインストールレシートを返します。`local-sync` はレビュー用に準備された計画を返します。一時ビルドディレクトリは別のプロセスが回収します。クリーンアップを検査する際は、同じ `OMNITRON_DEV_CACHE` を維持してください。

登録されている各ワークスペース、最後の削除試行、およびエラーを確認するには、`pnpm exec xec update local-cleanup --status` を実行します。中断後に再開するには、`pnpm exec xec update local-cleanup` を実行します。ワーカーは削除前にディレクトリの ID とビルドロックを確認します。インストールされたランタイムと更新レシートは、クリーンアップ中も引き続き利用できます。

準備処理は、実行中の作業に対して読み取り専用です。その計画には、更新の適用によってキャンセルされる可能性のある、ローカルで所有されている正確なバックアップ試行が明記されます。復元、結果不明の操作、およびローカル所有権が確認されていない操作は引き続き受け入れをブロックし、キャンセル成功として扱われることはありません。

準備されたアプリケーションの健全性は、最終検証まで受け入れの最低基準として維持されます。`apply` の際、健全性が悪化している場合は受け入れやプロセス変更の前に拒否され、レビュー済みの計画がより弱いベースラインに置き換えられることはありません。改善のみであればダイジェストは保持されます。アプリケーションの世代、設定、ロール、インフラストラクチャなどのその他の変更には、引き続き既存のチェックが必要です。これによりワーカーのローテーションが以前の計画と互換性を持つようになるわけではありません。[実装と有効化の境界](./backend-handoff.md#choose-the-update-mechanism)を参照してください。

プライベートな再起動スナップショットは、その完全な整合性ダイジェストを保持します。再起動意図の比較ではプロジェクトの `loadedAt` タイムスタンプのみが除外されるため、同一の定義を再読み込みしても計画は無効になりません。設定、起動順序、環境、リリース選択、およびオーナー/インベントリの ID は引き続き紐付けられます。

最終受け入れでは、単一の 15 分間の期限内で、ロール、アプリケーション、健全性、ソース監視、保持されている起動定義、Console、およびネイティブコンテナを観測します。明示的に保留中の起動または準備完了の観測は、その制限時間内に確定できます。意図の変更や外部所有権が検出された場合は即座に拒否されます。読み取りの欠落や観測の期限切れが発生した場合は、健全である可能性のある候補を自動的に退役させることなく `recovery-required` を記録します。レシートを検査して完全な稼働状態を調整（reconcile）するか、復旧をリクエストしてください。いずれの操作も不確実な起動を繰り返すことはありません。

`af43c7e3` を含むビルドの CLI は、期限切れとなった制限時間を `details.timeoutMs` に報告します。サブシステムが保留中の観測を提供した場合、`details.lastObservation` によってそのステージ、理由、および報告された PID が特定されます。更新をオフラインで検査すると、同じ理由が `receipt.error` に表示されます。`console` 観測は保留中の Console 公開を特定でき、`applications` 観測は新しいプロセス世代を待機しているアプリケーションを特定できます。

レビュー済みのダイジェストを適用すると、最初に `draining` が記録されます。`d52ccdde` を含むビルドでは、`consolePublication` を持つ計画は、現在の Console とアプリケーションが稼働している間に新しい nginx コンテナを割り当てます。そのネイティブ ID、ポート、設定、およびマウントされたビルドは計画と一致している必要があります。レシートは、割り当ての開始時刻と終了時刻を `consoleAllocation.target` に記録します。古い Console がアドレスを解放すると、コントローラーはその同じコンテナを起動し、HTTP 経由でビルドスタンプを読み取ります。Docker の応答が失われた場合は、記録された ID と照合して調整されます。

`d52ccdde` を実行している macOS インスタンスでは、元の nginx コンテナが Console の名前とポートを所有したまま、launchd がサービスの停止を完了することがあります。その場合、更新は `The canonical Console belongs to another allocation` を報告し、アプリケーションの起動を保留します。このビルドでは、同じエラーが復旧をブロックする場合もあります。オペレーター支援による復旧をスケジュールする前に、`plan.consolePublication.containerId` 内の元の ID、割り当てレシート、および HTTP 経由で提供されているビルドを検査してください。稼働中の ID が確立されるまで、既存のコンテナとその設定を保持してください。

`d1068168` を含むビルドのコーディネーターは、監視付きシャットダウンの後にどのコンテナが公開名を保持しているかを検証します。選択されたコントローラーを起動する前に、完全な Docker ID によってレビュー済みの先行コンテナを解放します。Docker が応答を失った場合、復旧処理は同じ退役レシートを使用してその ID を観測します。公開名に別のコンテナが存在する場合は操作がブロックされます。準備完了済みの割り当てを再確認しても、最初に準備完了となった時刻は保持されます。

受け入れ時に、コントローラーは新しいバックアップを一時停止し、計画に記載されている未完了の試行をキャンセルできます。すでに完了した試行はリプレイされずに観測されます。その後、コントローラーはプロセスを停止する前に、新しい復旧証明書と変更されていない再起動意図を要求します。新しいバックアップ試行やアクティブなリビジョンの変更があった場合は、新しいレビューが必要です。稼働中のコントローラーは、この受け入れコントラクトに対して `runtimeRestartAdmissionProtocol: 1` をアドバタイズします。

この一時停止はバックエンドの置き換えをまたいで維持されます。新しいコントローラーは、スケジュールを復元してバックアップ効果を受け入れる前に、同じネイティブ更新レシートを読み取ります。保存されたスケジュールは、CLI の応答が失われた場合でも、`accepted`、`rolled-back`、または `aborted` が永続化された後に再開されます。保留中、単一のスコープ付きオブザーバーが 1 秒後にレシートを再確認します。オブザーバーが未知のバックアップクレームを消去したり、オペレーターのスケジュールを書き換えたりすることはありません。`omnitron backup schedules` はこの一時停止を報告し、その JSON の `admission` フィールドには更新ダイジェスト/フェーズ、または証拠が欠落しているか無効な場合は `unconfirmed` の理由が含まれます。

シャットダウン前に受け入れが失敗した場合、更新は自身の一時停止を解除して `aborted` を記録し、アプリケーションはロールバック再起動なしで続行されます。解除の確認応答が失われると、レシートに `draining` が残ります。そのフェーズを復旧すると、アプリケーションを停止または復元することなく、同じ計画の受け入れのみが解除されます。`omnitron backend status` は、引き続きすべてのアクティビティと復旧ブロッカーを報告します。

すべてのスタックに保存済みの正確なインフラストラクチャ保持レビューがすでにある場合を除き、ロールバックバックエンドもレビュー済みスタック起動をサポートしている必要があります。新しい候補をインストールしても、以前のランタイムにこの機能は追加されません。古いインストールの場合は、まず `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` でバックエンドのみの移行を確認してください。その移行がレビューされて有効化された後、再度 `local-sync` を準備します。バックエンドのみのステップではオーナーとアプリケーションが保持され、後続のローカル計画でそれらの再起動がカバーされ、オーナーのロールバック用にアップグレード済みのバックエンドが保持されます。そのスコープと復旧コントラクトについては、[バックエンドの引き継ぎ](./backend-handoff.md)を参照してください。

プログラムによる検証機能は、`@omnitron-dev/omnitron/runtime-artifact` から `verifyRuntimeArtifact` または `inspectRuntimeArtifact` をインポートします。後者は、検証済みのファイルシステムスナップショットに対する `assertUnchanged()` チェックを返します。変更されたスナップショットは証明を無効にします。これは実行や有効化のための永続的な認可ではありません。

## デプロイを追跡する {#trace-a-deployment}

**Projects → Deployments** を開き、対象のスタックを選択します。追跡している操作に一致するリリース ID と受信先を確認してください。転送の完了は配信が完了したことのみを確認するものです。ウィンドウを閉じる前に、各世代の起動状態とヘルスを確認してください。

| ステージ | コマンドと証跡 |
| --- | --- |
| ビルド | `omnitron release plan-build <project> <stack>` は、選択した発行者と固定されたプロジェクトおよびフレームワークのコミットに対する Pipeline 定義を書き出します。保存する前に出力ファイルを確認してください。 |
| 検査 | `omnitron pipeline show <id>` は、環境変数値を含む保存済みの定義を読み取ります。出力は非公開として扱ってください。実行状況の確認には `omnitron pipeline status <runId>` を使用します。 |
| リカバリコピーの検証 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` は、登録済みノード上で停止状態の PostgreSQL と MinIO のコピーを検証します。 |
| マイグレーションのリハーサル | `omnitron stack prepare-rehearsal <project> <stack> <release>` は、物理検証の実行を使用します。続いて `omnitron stack rehearse-migrations <project> <stack> <release>` が、そのプライベートコピー上でレビュー済みのアプリレジストリを実行します。 |
| 書き込み後の切り戻しテスト | `omnitron stack plan-recovery <project> <stack> <release>` は、切り戻し先リリース、プローブコミット、および QA ノードに紐付けられた定義を生成します。その QA ステップでは、固定された検証ツールと入力を使用して `omnitron pipeline qualify-recovery` を実行します。 |
| 受け入れ確認 | `omnitron stack check-release <project> <stack> <release>` は、ターゲットがこのリリースを受け入れられるかどうかを報告します。何かを停止する前に、ブロッカーを確認してください。 |

### 失われた応答を復旧する {#recover-a-lost-reply}

まず、`omnitron pipeline reconcile <runId>` で元の実行を検査します。リコンシリエーションは受領証（receipt）を読み取ります。応答が欠落していることだけでは、受信先がすでに処理を実行したかどうかは判断できません。

- 選択したリリースについては、`omnitron stack confirm-start <project> <stack>` で**実行中の世代を確認します**。元の `--release`、`--manifest` ダイジェスト、および `--node-id` を指定してください。これにより、別のコピーを起動することなく、実行中のアプリケーションを確認します。
- 完全停止については、`omnitron stack confirm-stop <project> <stack>` で**元の操作を確認します**。`--operation`、`--source-node`、および `--source-host` を、レビュー済みの停止操作と一致させてください。
- 中断されたローカル更新については、`omnitron runtime update resume-apps <digest> <project> <stack>` を実行すると、前提条件の失敗後にスキップされたアプリケーションがプレビューされます。`--review` を指定する前に、提案された一覧を確認してください。

### 中断されたインストールを検査する {#inspect-an-interrupted-installation}

中断されたパッシブステージについては、適格なインスペクターを使用して `omnitron fleet rollout inspect-stage-fence <node>` を実行します。対応する Linux 管理者向けコマンドは `omnitron service inspect-stage-fence` です。`omnitron fleet rollout recover-stage-fence` またはそのローカル版である `omnitron service recover-stage-fence` を使用する前に、観測結果を保持し、ホストおよび再起動の証跡を確認してください。

`omnitron service recover-installation` は、停止したインストーラーとそのリースを確認します。登録済みインスタンス上のレビュー済みリースのみを失効させてください。内部ステップである `omnitron fleet retain-bundles` はマネージドワークフローに属します。その受領証（receipt）を実行記録と一緒に保管してください。

## デーモンのライフサイクル {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

バックグラウンドでデーモンを起動します。現在の作業ディレクトリまたは上位ディレクトリにある `omnitron.config.ts` を自動検出します。

| オプション | 効果 |
| --- | --- |
| `-c, --config <path>` | `omnitron.config.ts` への明示的なパス |
| `-p, --project <name>` | 初期プロジェクト名（デフォルト: CWD から自動検出） |
| `-f, --foreground` | ターミナルまたはスーパーバイザーにアタッチしてデーモンを実行 |
| `--no-infra` | Docker インフラストラクチャのプロビジョニングをスキップ |
| `--no-watch` | デーモン全体でファイル監視を無効化 |
| `--master` | 初回実行時: クラスター内のマスターとして構成 |
| `--slave [host:port]` | 初回実行時: スレーブとして構成（マスターアドレスは任意） |
| `--webapp` / `--no-webapp` | コンソール UI の自動起動を切り替え |

フォアグラウンド起動では、制御は CLI の終了ハンドラーではなくデーモンのライフサイクルに渡されます。プロセスは初期化後も RPC の提供を継続し、シャットダウンは Titan が処理します。デーモンがすでに実行中の場合、別の `up --foreground` はその状態を報告し、2 つ目のコントローラーを起動せずに終了します。

### `omnitron down` {#omnitron-down}

デーモンを停止します — すべてのプロジェクト、スタック、およびインフラストラクチャコンテナーをグレースフルに停止します。

### `omnitron release preflight` {#omnitron-release-preflight}

ツールの利用可否、設定されたビルダーのキャパシティ、実行中およびキュー内のジョブ、共有ストアへの公開のサポート状況を検査します。パイプライン内では `--json` を使用してください。

### `omnitron release builds` {#omnitron-release-builds}

コントローラージョブを一覧表示します。必要に応じて 1 つのプロジェクトに絞り込むこともできます。エージェントや CI クライアントでは `--json` を使用してください。

### `omnitron release job` {#omnitron-release-job}

ID を指定して単一のジョブを読み取ります。完了して落ち着くまでフェーズを監視するには `--follow` を使用してください。

### `omnitron release stop-build` {#omnitron-release-stop-build}

指定したキュー待機中または実行中のジョブをキャンセルします。他のプロジェクトのスロットは保持されます。

### `omnitron stack check-release` {#omnitron-stack-check-release}

指定したプロジェクト、スタック、およびリリース ID の受け入れ可否を確認します。これはコンソールのデプロイダイアログと同じ読み取り専用メソッドを使用します。拒否された場合、終了ステータスは 0 以外になります。

### `omnitron ping` {#omnitron-ping}

デーモンが生存しているかどうかを確認します。終了コード `0` = 起動中、0 以外 = 停止中です。

### `omnitron kill` {#omnitron-kill}

デーモンプロセスを強制終了します。`down` が応答しない場合にのみ使用してください。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

プラットフォームのプロセスをオペレーティングシステムに登録します。常駐（resident）モードでは、オーナーがアプリケーションの実行を維持し、独立したガーディアンがバックエンドを監視します。結合（coupled）モードでは、デーモンがアプリケーションプロセスも所有するため、デーモンの障害によってアプリケーションが中断される可能性があります。OS による監視とアプリケーションの監視は、それぞれ異なる責務を持ちます。

| コマンド | 効果 |
| --- | --- |
| `omnitron service install` | OS の監視を登録します。常駐モードではバックエンドとオーナーが停止している必要があります |
| `omnitron service install --prepare` | プロセスを停止せずに独立したオーナー/バックエンドのサービス定義を準備します |
| `omnitron service install --prepare --owner-runtime <sha256>` | 選択されたガーディアン/バックエンドとは別に、インストール済みのオーナーバージョンを準備します |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 専用の Linux サービスアカウントがチェック済みの監視レコードを公開し、前のレコードを保持します。 |
| `omnitron service system-pair <action>` | ホスト管理者が専用の systemd ペアをレビュー、インストール、または起動します。インストールと起動には正確なレビューが必要です。 |
| `omnitron service uninstall` | 監視対象のデーモンを停止し、サービスを削除します |
| `omnitron service status` | OS が監視しているかどうか、およびその報告内容を表示します |

準備（prepare）では、デフォルトで両方のロールが選択されたシールドランタイム（sealed runtime）に設定されます。`--owner-runtime` を指定すると、すでにインストール済みで検証済みの別のオーナーを完全な SHA-256 ハッシュで選択できます。そのネイティブ実行可能ファイルと宣言されたケーパビリティは、選択したバックエンドの要件を満たしている必要があります。レビュー済みのシャットダウン後に、同じオーナーハッシュ、選択されたバックエンドハッシュ、およびサービススコープを使用してインストールしてください。異なるインストール済みロールをレビューするには、停止中に `service install --prepare` を再度実行します。保存されたプランは、引き続き同じインスタンス、実行ディレクトリ、スコープ、およびネイティブサービスに属している必要があります。検証済みのプライベート環境（現在のシェルには存在しないシークレットを含む）はそのまま保持されます。無効な保存レコードでは準備が拒否されます。インストール処理はランタイム操作ロックの下で厳格なロール一致を維持し、プロセスの停止とネイティブサービスの静止状態を要求します（PID が存在しないだけでは不十分です）。サービスの停止、フォールバックの選択、古いオーナーのケーパビリティの自動アップグレードは行いません。バックエンドのみの更新には `backend upgrade` を使用し、現在のオーナーをそのまま維持します。

| プラットフォーム | 書き込まれる内容 |
| --- | --- |
| macOS | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` に配置される LaunchAgent |
| Linux | `~/.config/systemd/user/omnitron-daemon.service` に配置される systemd ユーザーユニット |

**再起動はクラッシュ時のみ行われる**ため、`up` と `down` は従来どおりの意味を保ちます。グレースフルな `omnitron down` は終了コード 0 で終了して停止したままになりますが、クラッシュまたは `SIGKILL` は異常終了となり再起動されます（launchd では `KeepAlive={SuccessfulExit:false}`、systemd では `Restart=on-failure`）。サービスをインストールしても `down` が使えなくなるわけではありません。

結合モードでは、スーパーバイザーは `omnitron up` がフォークするのと同じ `daemon-entry.js` を実行します（2 つのランチャーで 1 つのデーモンコードパスを共有します）。そして、そのエントリポイントが単一インスタンスの PID ガードを保持するため、両方が同時にバインドすることは決してありません。

## 開発 SDK {#development-sdk}

Omnitron 0.4.9 以降では、ソースアプリケーションを起動または再起動すると、起動前に既存の esbuild コンテキストがリフレッシュされます。アプリケーションのソースファイルが変更されていない場合でも、修復されたパッケージインストールは再度解決されます。CLI および RPC はオンラインが確認されたアプリケーションに対してのみ成功を報告します。再試行する前に、失敗した起動や進行中の起動を確認してください。

| コマンド | 結果 |
| --- | --- |
| `omnitron sdk init` | コンシューマーワークスペースの pnpm フックと配布ロックファイルを準備します |
| `omnitron sdk dev [checkout]` | ローカル SDK を選択して監視します。`--stack <name>` を指定すると監視対象のローカルアプリケーションのリフレッシュが有効になります |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK をビルドし、レビュー済みのインフラ上で停止状態のローカル作業ツリーを起動して監視を継続します。1 回のみの実行には `--no-watch` を追加します。 |
| `omnitron sdk status [--stack <name>]` | インポートを検証し、アクティブなソースを表示します。スタックの場合は、その SDK 出力と現在のオーナー世代を記録されたリフレッシュレシートと比較します。グローバル `--json` をサポートします。 |
| `omnitron sdk prepare [checkout] --check` | 次の開発用選択にリカバリスナップショットが必要かどうかを確認します。コンシューマーが稼働中に保持する場合は `--check` を省略します。 |
| `omnitron sdk reconcile --stack <name> --check` | オーナーに対して記録された SDK 起動を確認します。承認済みの起動を確定するには `--check` を省略します。 |
| `omnitron sdk adopt --stack <name> --check` | コンシューマーを停止した状態で現在のファイルをレビューします。`--review <digest>` はレビュー済み状態を受け入れ、以前の不確実な試行を履歴に残します。 |
| `omnitron sdk registry` | 固定されたレジストリインストールを復元します |
| `omnitron sdk vendored` | コミットされた SDK アーカイブを復元し、そのロックファイルの整合性、インストールされたファイル、および推移的パッケージを検証します |
| `omnitron sdk recover [--stack <name>]` | リビルドやインストールを行わずに、保持されている SDK バイトデータと依存関係のバインディングを復元します |

各コマンドは `--project-dir <path>` を受け付けます。開発者の選択はマシンローカルです。ウォッチャーは `sdk dev` のフォアグラウンドで実行され、選択を保存してもバックグラウンドウォッチャーは作成されません。そのコマンドを実行したままにするか、終了後に再開してください。

`recover` を実行するには、ファイル所有権が検証された保持中のトランジションと、ソースアプリケーションの停止が必要です。`--stack` を指定すると、指定したローカルスタックもチェックします。中断されたビルドまたはインストールの前に所有権が記録されていなかった無関係な編集や出力の上書きは拒否されます。リカバリはバイトデータとバインディングを復元しますが、アプリケーションの再起動や準備完了の認定は行いません。作業を再開する前に、`sdk status` とレビュー済みのスタック状態を確認してください。

Omnitron 0.4.9 以降、`sdk status` は現在の Turbo ビルド入力、ネイティブ Node プロデューサー、および出力ダイジェストも検証します。これらが保存されたビルドチェックポイントと一致する場合にのみ、最新のビルドとして報告します。ソースや依存関係の変更、不完全なビルド、または古いチェックポイントがある場合は、`sdk dev` でリビルドする必要があります。検査（inspection）によってアプリケーションがインストール、ビルド、または再起動されることはありません。

SDK の監視にはファイルシステム監視用の Xec Loader を使用します。Omnitron 0.4.9 以降、監視対象ディレクトリと共有ファイルは Turbo タスクグラフに従い、変更にビルドが必要かどうかは Turbo の入力によって判断されます。ジェネレーターや共有設定を含め、ビルド入力は Turbo で宣言してください。サポートされていない、または範囲制限のない監視ルートは明示的なエラーを返します。アトミック保存は検出され、変更は統合され、ビルド中に行われた編集はその後に処理されます。生成された出力やインストールされた依存関係がリビルドループを引き起こすことはありません。キャンセルするとウォッチャーが閉じられ、アクティブなビルドの完了を待ちます。
詳細は[ローカル SDK 開発とレジストリデプロイ](./releases.md#local-sdk-development-and-registry-deployments)を参照してください。

## プロジェクト管理 {#project-management}

*プロジェクト*とは、複数の名前付きスタックを持つ 1 つのリポジトリのことです。リポジトリを一度登録すると、サブディレクトリの設定がそのオーナーにスタックを提供します。構成と安全な統合については[プロジェクトとスタック](./projects.md)を参照してください。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | リポジトリを一度登録します |
| `omnitron project configuration list <project>` | 所有されている設定ソースを一覧表示します |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | すべてのソーススタックをインポートします。オプションの `--registration` で古い名前空間を保持できます |
| `omnitron project configuration detach <project> <name>` | アプリケーションを再起動せずに、インポートされたソースをスタンドアロンの登録として復元します |
| `omnitron project topology` (任意で project、`--stack <name>`) | 設定された依存関係とカバレッジ警告を表示します。グローバル `--json` をサポートします |
| `omnitron project list` (エイリアス `proj list`) | 登録済みのプロジェクトを一覧表示します |
| `omnitron project remove <name>` | 登録を解除します（ファイルは削除しません） |
| `omnitron project scan` | アプリのブートストラップをスキャンし、そのインフラ要件を報告します |

エイリアス: `omnitron proj` は `omnitron project` と同じように動作します。

## スタック管理 {#stack-management}

*スタック*とは、プロジェクト内の名前付き環境（典型的な値: `dev`、`staging`、`prod`）のことです。スタックは、デプロイメントとインフラストラクチャの適用範囲をプロジェクト内のアプリのサブセットに限定します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron stack list [-p project]` (エイリアス `stacks list`) | すべてのプロジェクトのすべてのスタックを表示します（`-p, --project` で絞り込み） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 新しいスタックを作成します（`-t, --type local\|remote\|cluster`、デフォルト `local`；`-a, --apps` カンマ区切りの名前または `all`、デフォルト `all`） |
| `omnitron stack delete <project> <stack>` | スタックを削除します |
| `omnitron stack status <project> <stack>` | スタック内のアプリごとのステータスを表示します |
| `omnitron stack progress <project> [stack]` | スタック、ノード、アプリごとの最新のリモート転送観測（操作 ID やリリース ID を含む）を表示します |
| `omnitron stack diagnose <project> <stack>` | 起動前の読み取り専用の前提条件チェックと計画された変更を表示します |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | 管理者による[保持されたコンテナ観測](#revalidate-local)のプレビューまたは確認を行います。アプリケーションは確認時点の停止または実行中の状態をそのまま維持します。 |
| `omnitron stack prepare-release <project> <stack> <release>` | 設定されたストアから不足しているリリースを取得し、ターゲットのアドミッションを確認して、ローカルスタックにアーカイブをステージングします |
| `omnitron stack start <project> <stack> [--release <id>]` | スタックを起動します。明示的なリリースを指定すると永続的なローカル選択になり、以降の起動でも再利用されます。 |
| `omnitron stack start <project> <stack> --working-tree` | 停止したローカルスタックを登録済みソースから起動し、リリース選択をクリアします。リリース専用スタックではこのオプションは拒否されます。 |
| `omnitron stack resume <project> <stack>` | 確認済みのクラスター停止におけるノード上で、保持されたリリースを再開します。部分的または未確認の結果では非ゼロで終了します。`--json` 出力で各ノードを確認してください。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | `--dry-run` で各ターゲットを検査します。デフォルトではアプリケーションとコンテナを停止し、ボリュームは保持します。コンテナと所有権を保持したままアプリケーションを停止するには `--keep-infrastructure` を追加します。実行時には同じモードとダイジェストを使用してください。 |
| `omnitron stack runtime <project> <stack>` | ランタイムの詳細（コンテナ、ポート）を表示します |

アプリケーションのみのメンテナンス停止では、自動アプリケーション再開も無効化され、選択されたリリースが保持されます。バックエンドやオーナーが再起動しても自動的には再開されないため、明示的に `stack start` を使用してください。どちらの停止モードも、同じ権限、レビュー、実行フェンス、およびノードごとのレシートを共有します。保持を確認できないレガシーのリモートノードでは、破壊的なフォールバックを受け取る代わりに準備がブロックされます。詳細は[確認済みスタック停止](./projects.md#confirmed-stack-stops)を参照してください。

### ローカル Docker 再起動後 {#revalidate-local}

同じコンテナが再び正常（healthy）になったものの、観測された世代が変化した場合、管理者は実行中のバックエンド上で証跡をレビューできます。これには、自身のインフラを所有する登録済みローカルスタック、保持された割り当て、および既存の保持起動承認が必要です。

```bash
omnitron --json stack revalidate sample dev
```

プレビュー内のプロジェクト、スタック、コンテナ ID、および変更内容を比較します。確認するかどうかを決定する前に `data.launch` を確認してください。

| 変更内容 | `data.launch` | 確認の効果 |
| --- | --- | --- |
| 承認が引き続き一致する | `unchanged` | 保存された起動承認は最新のまま維持されます。 |
| ネイティブ観測のみが異なる | `renew` | Omnitron はその観測を使用して承認を更新します。 |
| 新しい証跡から以前の起動を再現できない | `separate-review-required` | 監視システムは新しい観測を受け取ります。保存された起動は変更されません。 |

起動自体に独自のレビューが必要な場合は、`omnitron stack start sample dev --infrastructure preserve --dry-run` で確認してください。

確定するには、正確な `data.digest` を `omnitron stack revalidate sample dev --review <digest>` に渡します。これによりコンテナが再検査されます。コンテナの置き換えや、オーナー、設定、イングレスバインディングの変更がある場合は確定がブロックされます。いずれのステップでも、アプリケーションの起動、コンテナのプロビジョニング、リリースの選択、マイグレーションの実行は行われません。

### インフラを保持した再起動 {#restart-with-preserved-infrastructure}

保持されたリリースの場合、実行前に保持起動を検査します:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

レビュー済みの停止後、返されたダイジェストを使用してその厳密な起動を実行します:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保持起動はリリースのアドミッションとネイティブインフラの証跡を再チェックします。プロビジョニング、セットアップ、マイグレーション、静的ファイルのアップロード、環境プロビジョニングはスキップされ、不一致がある場合は起動が拒否されます。ランタイムやインストールパスの変更により以前のダイジェストが無効になり、再レビューが必要になる場合があります。

`stack stop --keep-infrastructure` は保持ポリシーを永続的に選択します。通常の起動や自動起動が、それを暗黙的にリコンシリエーションへ置き換えることはできません。明示的な `--infrastructure reconcile` は、別途レビューされるプロビジョニング、セットアップ、およびマイグレーション操作です。責任境界については[インフラの所有権](./infrastructure.md#infrastructure-ownership)を参照してください。

初回起動前または環境変更後:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

同じレポートが Console の **Stacks → Diagnose** にも表示されます。JSON には `checkedAt`、`durationMs`、`status`、構造化された `checks`、および明示的な `deferred` カバレッジが含まれます。終了コード `0` は前提条件チェックに合格したこと（計画された作成やダウンロードが含まれる場合があります）、`1` はブロッカーが見つかったこと、`2` は証跡が不完全であるかリクエストが失敗したことを意味します。前提条件チェックが成功しても、データベースマイグレーションやアプリケーションの起動が保証されるわけではありません。プロビジョニングやマイグレーションは実行されません。

ローカル Docker チェックには、宣言されたコンテナの所有権、仕様の変更、ヘルス状態、イメージおよび名前付きボリュームの可用性、バインドマウント、ホストポートの競合が含まれます。リモートターゲットホストのチェックは明示的に不完全なままとなり、`infra inspect` と `node check` が補完的な証跡を提供します。プロジェクト設定はデーモンが読み込んでいる設定であるため、プロジェクト設定ファイルを編集した後はリロードしてください。

### 停止したスタックをレビュー済みノードへ移動する {#move-a-stopped-stack}

| コマンド | 確立する内容 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 検証済みのビルドマシン上でポータブルなデプロイ宣言をキャプチャします。 |
| `omnitron stack review-host-bindings <project> <stack>` | リリースおよび受け取り側（recipient）のパブリックホスト設定とユニットダイジェストを読み取ります。 |
| `omnitron host-config attest <profile>` と `omnitron host-config receive <ticket>` | インストール済みのプライベート設定を証明（attest）し、Linux 受け取り側での短期間のパッシブインストールを認可します。 |
| `omnitron stack install-host-configs <project> <stack>` | 受け取り側のチケットを使用して、レビュー済みのホスト設定をインストールします。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 標準入力から読み取ったソルト付きフィンガープリントを使用して、発行された Monero メインネットのサブアドレスをウォレットと照合します。 |
| `omnitron stack select-placement <project> <stack>` | 停止したスタックのリリースと受け取り側をレビューします。返されたダイジェストを `--review` に渡すとその配置が記録されます。 |

配置決定によってデプロイ先が特定されます。起動後にランタイムのヘルス状態とアプリケーションデータを確認してください。[リリースライフサイクル](./releases.md)

## アプリケーションライフサイクル {#app-lifecycle}

`omnitron watch` は、1 つのアプリケーションに対するソースの監視を制御します。登録状態を確認するには `omnitron watch status <app>`、プロセスの実行中に監視を一時停止するには `omnitron watch suspend <app>`、今後の変更に備えてその登録を復元するには `omnitron watch resume <app> <receipt>` を使用します。

これらのコマンドは `[app]` 引数を受け取ります。アプリを指定しない場合は、管理対象の**すべて**のアプリに対して実行されます。

`start`、`stop`、および `restart` は、0.4.9 ではテキスト出力を使用します。これらはアクションを開始する前に `--json` および `OMNITRON_OUTPUT=json` を拒否します。実行後のアプリケーション状態を構造化された形式で観測するには、`omnitron list --json` を使用してください。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron start [app]` | 実行中のデーモンを通じて、指定したアプリを起動します。フリート全体を対象とした起動では、停止中のデーモンも起動できます。 |
| `omnitron stop [app] [-f]` | 選択したアプリケーションを停止します。強制停止を要求するには `--force` を渡します。 |
| `omnitron restart [app]` | 停止 + 起動 |
| `omnitron reload [app]` | 指定した監視対象のアプリケーションを、子プロセスごとに順次リロードします。クラシックアプリケーションは再起動します。現在の一括コマンドでは完全な再起動が呼び出されます。 |

リクエストを 1 つのプロセスグループに限定するには、`omnitron start project/test/api` や `omnitron stop project/test/api` のような完全なアプリケーション名を使用します。既存のアプリケーションは、プロジェクトのリロード後も含めて、登録済みの起動定義を使用します。2 つのスタックで共有されている短縮名を使用する場合は、オペレーターが完全名を選択する必要があります。登録済みハンドルが存在しない場合、`start` と `restart` は対応するプロジェクトとスタックの宣言を受け入れます。名前指定の起動でデーモンに接続できない場合は、エラーで終了します。`omnitron up` でデーモンを起動すると、設定済みのスタックも起動できます。管理対象のすべてのアプリケーションを対象にするには `omnitron stop all` を使用します。これらの操作には、応答可能なデーモンが必要です。`start` および `stop` は、接続失敗時にゼロ以外の終了コードを返します。0.4.9 では、`restart` がデーモン利用不可を報告した後に終了コード 0 を返す場合があります。終了コードのみに頼らず、観測されたアプリケーションの状態を確認してください。リクエスト送信後に接続が切断された場合は、再試行する前に `omnitron list` で状態を確認してください。デーモンを明示的にシャットダウンするには `omnitron down` を使用します。

名前を指定した `stop` は現在のプロセスグループを制御するものであり、有効なスタック内でのアプリケーション除外を永続化するわけでは**ありません**。その後のスタック起動やブートリカバリーによって、そのアプリケーションが再び起動されることがあります。停止の成功レシートを、ポートやワークロードの ID が置き換え用に利用可能なまま維持される保証として扱わないでください。`stack stop` は**スタック全体**に対する永続的な意図を記録するものであり、兄弟アプリケーションを稼働させたまま 1 つのアプリケーションだけを除外する代替手段にはなりません。[スコープ付きオーナー契約](./backend-handoff.md#owner-compatibility)はより低レベルのフェンスを提供しますが、公開されているアプリケーション単位のライフサイクルではまだその保証を公開していません。

## 情報取得 {#information}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron list` (エイリアス `ls`) | アプリごとに 1 行、続いてトポロジプロセスごとに 1 行を表示します |
| `omnitron status` | デーモン全体の概要（アプリ、稼働時間、リーダー、インフラ） |
| `omnitron config [--json]` | 解決済みのエコシステム設定を出力します |
| `omnitron init [--force]` | 現在のディレクトリにスターターを書き込みます。既存の設定を上書きするには確認または明示的な `--force` が必要です。 |
| `omnitron init --existing --check` | 既存のパッケージまたはワークスペースに対するフレームワーク宣言および設定をプレビューします。 |
| `omnitron init --existing` | 登録用の空のアプリケーションおよびスタック設定を書き込みます。 |

Ctrl+C で上書きプロンプトをキャンセルすると、既存の設定が保持され、終了ステータス `130` で終了します。非対話形式での置き換えには `--force` が必要です。Omnitron 0.4.15 以降では、`--automation`、`--database`、および `--service` によって新しい[プロジェクトスターター](./projects.md#choose-a-project)の独立した機能を選択できます。既存のワークスペースについては、[登録ウォークスルー](./projects.md#bring-an-existing-project)に従ってください。

**`omnitron list` の子行の読み方。** インデントされた各行はアプリのプロセス・トポロジの 1 エントリを表しており、そのうちの 2 つの列は単一の数値だけでは表せない情報を示しています。

プールエントリ（`instances > 1` を宣言しているもの）は複数のプロセスを実行し、その行にはいずれかの PID が出力されるため、稼働中のワーカー数も併せて表示されます（例: `transform (worker) ×2`）。この数がトポロジの宣言から乖離している場合は、黄色で `×1/2` のように表示されます。`doctor` でも同じ乖離が検出結果として報告されます。

`RST` は、その行の再起動回数を計測する対象がない場合、`0` ではなく `-` を表示します。スーパーバイザーは子プロセスごとに再起動回数を保持しますが、プールはスーパーバイザーの子ではないため、プール行では追跡されていないことを正直に示しています。`0` にしてしまうと、「一度も再起動していない」と「計測されていない」が同じ見た目になってしまいます。

`UPTIME` は、アプリ全体の稼働時間ではなく、その行に PID が表示されているプロセスの稼働時間です。1 週間稼働しているアプリの配下で 1 時間前に再起動した子プロセスは、1 時間と表示されます。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

このコマンドは、Console の **System** と同じ有界コレクターを使用します。名前が指定されたノードは、認証済みメッシュ経由でクエリされます。JSON には、ターゲット、収集タイミング、完全性、および完全なスナップショットが含まれます。コレクターごとの失敗については、`snapshot.unanswered` を確認してください。終了コード 1 は、読み取り値が利用不可、古い、または部分的であること、あるいはホストクロックが大幅に進んでいることを示します。その場合でも、JSON には成功したすべての計測値が含まれます。

スタックの起動もその結果を JSON で公開します。`outcome: "confirmed"` となるには、スタックが実行中であり、報告されたすべてのアプリケーションがオンラインで、欠落しているインフラやノードがないことが必要です。部分的な応答には影響を受けるリソースが含まれ、終了コード 1 が設定されます。トランスポートのタイムアウトが発生した場合、結果は未確認のままになります。リクエストを再実行する前に、スタックとデプロイ履歴を確認してください。

## モニタリング {#monitoring}

常駐モードでは、独立したオーナーサービスとバックエンドガーディアンサービスを使用します。準備、クラッシュリカバリー、システムスコープ、およびオーナー障害の境界については、[バックエンドの置き換え](./backend-handoff.md#independent-os-supervision)を参照してください。

### `omnitron logs [app]` {#omnitron-logs-app}

ログを末尾から追跡表示します。デーモン自身のログを読む場合は `[app]` を省略します。

| オプション | 効果 |
| ------ | ------ |
| `-f, --follow` | 新しいエントリをストリーミングします |
| `-n, --lines <N>` | 最新の N 件のエントリを表示します（デフォルト `50`） |
| `-l, --level <lvl>` | `trace`、`debug`、`info`、`warn`、`error`、または `fatal` の最小重大度を指定します。完全一致させるには `unknown` またはアプリケーション定義のレベルを使用します。 |
| `-g, --grep <pattern>` | メッセージの正規表現でフィルタリングします |
| `--file` | ログファイルから読み取ります（デーモンのオフライン時は自動フォールバック） |
| `--node <name-or-id>` | 登録済みの 1 つのリモートノードからレプリケートされたレコードを読み取ります。ローカルファイルにはフォールバックしません |

本番環境の診断には、完全なアプリケーションハンドルを使用してください:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` はレジストリを通じてノード名または一意の ID プレフィックスを解決し、Console と同じ `OmnitronLogs.streamLogs` 契約を使用します。`--node` と `--file` は排他的です。ローカルマシンの場合は `--node` を省略してください。JSON 出力にはソースとノードが記録されます。結果が空であっても、リクエストが発生しなかったことを証明するものではありません。

### `omnitron monit` {#omnitron-monit}

ライブ TUI ダッシュボード — プロセスごとの CPU / RSS / 再起動回数をリアルタイムで表示するターミナルアプリです。`q` で終了します。

### `omnitron health [app]` {#omnitron-health-app}

`titan-health` インジケーターによる複合ヘルスレポートを表示します。

### `omnitron metrics [app]` {#omnitron-metrics-app}

現在の CPU / メモリ / レイテンシ / RPC カウンターのスナップショットを表示します。

### `omnitron health-check [app]` {#omnitron-health-check-app}

アプリケーションが報告するヘルス状態、宣言されたレディネス、および HTTP/TCP の可用性をチェックします。稼働中のプロセスや HTTP 200 であっても、失敗したアプリケーションチェックを上書きすることはできません。アプリ名を省略すると、すべてのローカルアプリケーションと宣言されたスタックインフラが含まれます。

同じ構造化レポートを取得するには `omnitron --json health-check [app]` を使用します。人間向け出力モードと JSON モードのどちらも、いずれかのチェックが degraded または unhealthy の場合は終了ステータス 1 で終了します。JSON 出力には個別のチェックとその理由が保持されます。

### `omnitron discover` {#omnitron-discover}

既知のホスト上の Docker + SSH をスキャンし、レジストリにまだ登録されていない Omnitron 管理のプロセスを検出します。既存のフリートを移行する際に便利です。

## スケーリング {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

実行中のブートストラップアプリケーション内で、宣言済みの 1 つのプロセスプールのサイズを変更します。プロセス名は必須であり、クラシックアプリケーションやシングルトンプロセスはサイズ変更できません。カウントは正の安全な整数（positive safe integer）である必要があります。固定プールでは、1 から設定された `maxInstances`（最大値が設定されていない場合は宣言サイズ）までを指定できます。自動プールでは、宣言された初期サイズが最小値として維持され、設定された最大値（省略された場合は初期サイズの 4 倍）が上限として使用されます。

この操作は、再起動されるまでランタイムのメンバーシップを変更します。アプリケーション設定を書き換えるわけではないため、再起動すると宣言サイズに戻り、自動スケーリングも引き続き有効です。結果には、選択されたプールの観測されたカウントが報告されます。エージェント向けには、`omnitron --json scale <app> <count> --process <name>` がリクエスト、観測値、および `lifetime: "until-restart"` を返します。送信されたリクエストがタイムアウトした場合や結果が不明な場合は、再試行する前にそのプールを確認してください。

オーナーは `processPoolResize@1` をアドバタイズしている必要があります。古いオーナーはアプリケーションを変更せずにリクエストを拒否します。バックエンドのみを更新しても、実行中のオーナーにこの機能は追加されません。

## 診断 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

インストール全体を 1 回のパスで検査し、問題を特定する根拠と修正用のコマンドを報告します。

スキーマが失われたデーモンであっても RPC には問題なく応答し続けるため、デーモン経由ではなくデータベースを直接読み取ります。

**検査対象。** すべての検出結果の `id` は発生元の領域で始まるため、この表は出力で使用される一覧と同じになります。

| 領域 | 検査内容 |
| ---- | -------- |
| `daemon` | 応答の有無、応答速度、最近の再起動の有無、メトリクス集計の実行状況 |
| `app` | 管理対象アプリとそのサブプロセス、および申告しているポートと実際に応答しているポートの整合性 |
| `disk` | インスタンスファイルシステムの空き容量と Linux RAID または NVMe の健全性。[ストレージアラートの確認](./diagnostics.md#host-storage-health)も参照してください。 |
| `infra` | インフラストラクチャコンテナ、その健全性、公開ポート、およびスタックから切り離されたコンテナ |
| `db` | 到達可能性、デーモンが必要とするテーブル、未適用のマイグレーション、および単に大きいだけでなく肥大化したテーブル |
| `build` | ビルド出力より新しいソース、一度もビルドされていないソース、および実行中のビルドより古いデーモン |
| `webapp` | コンソールが配信されているか、およびそのプロキシがデーモンに到達できるか |
| `logs` | その日のエラーの大部分を占める単一メッセージ、単一メッセージではないものの繰り返しが大半を占める状態、二重に保存された行、無制限にリトライされている操作 |
| `alerts` | 有効化されているものの式が絶対に発火しないアラートルール |
| `metrics` | CPU またはメモリの計測値がまったく届いているかどうか |
| `project` | 登録済みすべてのプロジェクトの設定（デーモンからではなくファイルから読み取り） |
| `auth` | 認証情報なしで応答する RPC メソッド、およびこのホスト外からデーモンに到達可能かどうか |
| `doctor` | チェック自体が失敗した場合の検出（検査漏れが黙殺されないようにするため） |

| オプション | 効果 |
| ---------- | ---- |
| `--json` | 機械可読な出力（下記参照） |

重大度が `error` の検出結果が 1 つでもある場合、終了コードは `1` になるため、CI ゲートとして利用できます。

**「問題が見つかりませんでした」の意味。** 実行できなかったチェックは、実行して何も見つからなかったチェックとは別に報告されます。

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

データベースに到達できない場合は 5 つのチェックが実行不能になり、デーモンが応答しない場合は 7 つのチェックが実行不能になります。そのセクションがなければ、サイレントな検査漏れと正常な結果が同じように表示されてしまい、運用者を正反対の判断に導いてしまいます。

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

`ok` は「何も見つからなかった」、`complete` は「すべてが検査された」を意味します。`ok` のみを読み取るゲートでは、健全なインストールと未検査のインストールを区別できません。

検出結果には安定した `id`（`db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` など）が付与されます。`skipped` エントリには、そのチェックが報告するはずだった id、または複数の結果を報告するチェックの場合は `prefix.*` が記載されます。

`project.config-unloadable` は、必要になる前に知っておく価値があります。デーモンは読み込めない設定に対してアプリなしで起動するのではなく起動自体を拒否するため、この検出結果は、そのプロジェクトのディレクトリで `omnitron up` が失敗したときに表示されるはずの内容に相当します。何時間も前に読み込んだ設定を保持しているデーモンでは、その後ファイルが編集されたかどうかを把握できないため、このチェックはデーモンに問い合わせるのではなくファイルを直接読み取ります。

### `omnitron inspect <app>` {#omnitron-inspect-app}

アプリの詳細な診断（公開されているサービス、メモリの内訳、保留中のリクエスト）を行います。

| オプション | 効果 |
| ---------- | ---- |
| `--graph` | メモリやサービスの代わりにライブの DI 依存関係グラフを描画する |
| `--format <mermaid|dot|json>` | グラフの形式（デフォルトは `mermaid`） |
| `--focus <token>` | グラフを 1 つのトークンとその閉包に限定する |
| `--direction <ancestors|descendants|both>` | 閉包の方向（デフォルトは `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

管理対象アプリの RPC メソッドを呼び出します。

```bash
omnitron exec api users findById u_42
```

引数は JSON のように見える場合は JSON として解析され、それ以外の場合は文字列として扱われます。

### `omnitron env <app>` {#omnitron-env-app}

アプリの解決済み環境変数（プロジェクト / スタック / アプリごとのオーバーライドをマージした後）を表示します。

## リモートデーモン {#remote-daemons}

ローカルノードとリモートノードの両方に同じ[ロールとプロセスの確認](#check-a-running-node)を使用します。

| コマンド | 効果 |
| -------- | ---- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | リモートを登録する（デフォルトポート `9700`） |
| `omnitron remote remove <alias>` | 登録を解除する |
| `omnitron remote list` | 登録済みリモートを一覧表示する |
| `omnitron remote status <alias>` | 実行中のロール、オーナーの観測状況、およびアプリケーションプロセスを検査する |

## フリート操作 {#fleet-operations}

すべてのリモート（およびローカルデーモン）にまたがって集約します。

| コマンド | 効果 |
| -------- | ---- |
| `omnitron fleet status` | フリート全体のステータス |
| `omnitron fleet health` | フリート全体の健全性 |
| `omnitron fleet metrics` | フリート全体の集約メトリクス |

登録済みの Linux システムについては、[配信と移行](./cluster.md#linux-system-delivery)に従ってください。
アプリケーションアセットについては、[ゲートウェイのステージングと公開](./releases.md#prepare-gateway)を参照してください。

## クラスター（リーダー選出） {#cluster-leader-election}

| コマンド | 効果 |
| -------- | ---- |
| `omnitron cluster status` | 確定した権限、理由、リースの鮮度、エポック、および受信者フェンス付き操作を表示します。`--json` に対応しています |
| `omnitron cluster step-down` | 管理者として現在のリースを解放する |

クラスター操作には、デーモン設定で `cluster.enabled: true` が必要です。

## シークレット（保存時暗号化） {#secrets-encrypted-at-rest}

| コマンド | 効果 |
| -------- | ---- |
| `omnitron secret set <key>` | 非表示のターミナル入力または標準入力を使用してシークレットを保存する |
| `omnitron secret set <key> --stdin` | 自動化向けに明示的な標準入力を使用する |
| `omnitron secret get <key>` | 復号されたシークレットを読み取る |
| `omnitron secret list` | すべてのキーを一覧表示する（値は非表示） |
| `omnitron secret delete <key>` | シークレットを削除する |

デーモンは暗号化されたエンベロープを SQLite ステートストアに保存します。以前の `~/.omnitron/secrets.enc` はレガシーな移行元です。実行中のデーモンがボールトへの書き込みを所有します。拒否された RPC 書き込みがファイルの直接変更へフォールバックすることはありません。

値を省略するとターミナル上でエコーなしに入力でき、または標準入力の安全なソースから渡すこともできます。入力は 64 KiB までに制限され、末尾の 1 つの LF または CRLF は除去されます。空の入力および位置引数と `--stdin` の競合は拒否されます。位置引数での値の指定は互換性のため引き続き利用できますが、シェル履歴やプロセス引数によって値が露出する可能性があるため警告が出力されます。`secret get` は意図的に値を出力するため、その出力が意図したものである場合にのみ使用してください。

参照は、たとえば `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }` のようにプロジェクト設定に記述してください。参照によって、どのアプリケーションがその値を受け取るかを制限できます。認証情報をソースファイル、フロントエンドバンドル、またはコマンド引数に含めないでください。保存時の暗号化を行っていても、ボールトのパスフレーズ、ステートのバックアップ、およびホストアカウントの保護は依然として必要です。

リモートデプロイでは、コマンド引数に認証情報を埋め込むのではなく、Xec の SSH 標準入力チャネルを通じて解決済みの設定とマイグレーション環境を送信します。既存のデプロイリースは引き続きこれらの操作をフェンス制御します。ノード設定はコントローラーから独立してアプリケーションを再起動できるようプライベートファイル（0600）として実体化されるため、そのホストの管理者は読み取ることができます。マイグレーション出力には共通の診断用リダクタが使用されますが、アプリケーション自体もシークレット値を出力しないようにする必要があります。失敗または中断されたマイグレーションは自動的にリトライされないため、再実行するかどうかを判断する前に台帳を確認してください。

## デプロイ {#deployment}

### スタックのデプロイとロールバック {#stack-deployment-and-rollback}

ビルド済みリリースをデプロイするには `omnitron stack start <project> <stack> --release <id>` を使用します。以前のリリースに戻す場合も、レビュー済みの以前の ID を指定して同じワークフローを使用します。アドミッション、該当する転送チェック、およびレディネスは引き続き適用されます。ローカルスタックについては、準備、制御された切り替え、およびロールバックについて[ローカルスタックの固定](./releases.md#pin-a-local-stack)を参照してください。

`omnitron deploy app` および `omnitron rollback` は拒否応答として残されており、アプリケーションを変更せずにゼロ以外の終了コードで終了します。以前のアプリ単位のパスでは現在のコードを再起動することはできましたが、指定されたバージョンをインストールしたり以前のアーティファクトを復元したりすることはできませんでした。対応する RPC ミューテーションも、データベースやプロセスを変更する前に拒否します。過去のレコードで戦略ラベルが受け入れられていても、ローリング、ブルーグリーン、またはカナリアロールアウトを意味するものではありません。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

アプリケーションアーティファクトを配送や起動を行わずにビルドします。ソースコミット、マニフェスト、およびゲートを含むリリースをビルドするには、`omnitron release build` を使用してください。

## Tor {#tor}

### `omnitron tor` {#omnitron-tor}

実行中のスタックに対する Tor hidden-service の onion アドレスを表示します。トップレベルコマンドであり、フラグはありません。

## インフラストラクチャ {#infrastructure}

各アプリの `omnitronConfig.infrastructure` ごとにプロビジョニングされるインフラストラクチャコンテナ（Postgres / Redis / MinIO / カスタム）を管理します。

| コマンド | 効果 |
| -------- | ---- |
| `omnitron infra up` | すべてのインフラサービスをプロビジョニングして起動する |
| `omnitron infra down` | 現在のスタンドアロン設定が所有するコンテナを削除し、ボリュームを保持する。レガシーな `--volumes` オプションは拒否される |
| `omnitron infra status [--stack <project>/<stack>]`（エイリアス `infra ps`） | このホストを検査するか、登録済みスタックを解決してローカルコンテナまたはリモートのノードごとの観測状況を表示する。[インベントリの読み方](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 1 つまたはすべてのインフラサービスのログを表示する |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | ローカルスタックの PostgreSQL シェルを開くか、SQL を 1 回実行する。コマンドはクライアントの終了ステータスを返す |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | ローカルスタックの Redis シェルを開くか、選択したデータベースで Redis コマンドを実行する |
| `omnitron infra migrate [app] [--dry-run]` | スタンドアロンエコシステムで、選択したアプリケーションをパッケージマイグレーションスクリプトに解決し、依存関係順に各パッケージを 1 回実行する。`--dry-run` でパッケージをプレビューできる。失敗したスクリプトがあると実行シーケンスが停止し、該当アプリケーションが特定される |
| `omnitron infra reset --yes` | 既存のボリュームを使用して所有コンテナを再作成する |

インフラストラクチャの直接変更にはスタンドアロンインストールが必要です。名前付きスタックを宣言しているプロジェクトでは、コンテナのプロビジョニングや削除にプロジェクトおよびスタックのライフサイクルを使用してください。登録済みノードでは、クラスターライフサイクルプロトコルを通じたアドミッションが必要です。直接的なコンテナ操作では所有権を検証し、削除前に観測された Docker ID を使用します。

## パイプライン（Xec 自動化） {#pipelines-xec-automation}

| コマンド | 効果 |
| -------- | ---- |
| `omnitron pipeline check <file>` | JSON 定義とその依存関係グラフをオフラインで検証する |
| `omnitron pipeline list` | すべてのパイプラインを一覧表示する |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | JSON 定義を作成するか、同時編集を上書きせずにレビュー済みのリビジョンを置き換える |
| `omnitron pipeline run <id> [--params-file <file>]` | 現在のリビジョンを読み取り、実行のために送信する |
| `omnitron pipeline status <runId> [--json] [--output]` | ステップ、試行、ステータス、および必要に応じて保持された出力を検査する |
| `omnitron pipeline cancel <runId>` | キャンセルを要求し、所有している実行の完了を待機する |

すべてのパイプライン RPC メソッドには `admin` 権限が必要です。パラメーターはデータであり、ソースの置換ではありません。失敗、キャンセル、および中断された実行では、status コマンドがゼロ以外の終了コードを返します。定義、制限、およびリカバリー動作については、[Xec 自動化](./automation.md)を参照してください。

## バックアップ {#backups}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron backup create [database]` | 1つのデータベースをバックアップします。引数を指定しない場合は、ローカルにプロビジョニングされたすべてのスタックデータベースをバックアップします |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 1つのバケットの現在のオブジェクト内容を取得します |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 1つのスタックのオニオン ID を取得します |
| `omnitron backup full` | このホスト上のスタックデータベース、宣言された MinIO バケット、Tor キー、およびデーモン状態を対象に実行します |
| `omnitron backup list` | ID、スタック、ターゲット、バケットとともにバックアップを一覧表示します |
| `omnitron backup restore <id>` | 記録された元の場所へ復元します |
| `omnitron backup schedule <target> <cron>` | 1つのデータベース、`all` データベース、または `full` パスをスケジュールします |
| `omnitron backup schedules` | 設定されたスケジュール、最新の結果、および次回実行を表示します |
| `omnitron backup unschedule <target>` | スケジュールを削除します |

定期的な `all` または `full` パスから特定のローカルデータベースを除外するには、そのスケジュールを所有するデーモンで[スケジュール済みデータベースの除外設定](./configuration.md#scheduled-database-exclusions)を構成します。`omnitron backup schedules` は、手動バックアップのみ可能なデータベースを識別します。JSON 出力には、読み込まれた `scheduledDatabaseExclusions` と各パスの `excludedDatabases` が含まれます。手動で `omnitron backup create catalog/dev/cache` を実行した場合は、引き続き選択したデータベースが取得されます。

リソースのバックアップには、プロジェクトとスタックを明示的に指定してください。アプリケーションの書き込み側が停止している間に保持されているインフラストラクチャにも引き続きアクセス可能です。デーモンはコンテナの所有権を検証し、不変の ID を使用します。アーカイブインデックスにはプロジェクト、スタック、およびバケットが記録されます。復元時は別のスタックを選択するのではなく、利用できない元の場所を拒否します。元の場所のメタデータがないレガシーアーカイブでは、適格なローカルターゲットがちょうど1つだけ存在する必要があります。レガシーオブジェクトアーカイブは `storage` バケットを参照します。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

作成および復元には管理者権限が必要です。CLI と Console クライアントは `OmnitronBackups` Netron コントラクトを共有しており、`createArtifactBackup` は `{ project, stack, kind: 'storage-objects', bucket }` または `{ project, stack, kind: 'tor-keys' }` を受け付けます。

`full` パスは、宣言されていないバケットのインベントリや失敗を含め、各ターゲットを個別に報告します。これは受信側デーモン上でプロビジョニングされたリソースを対象とし、リモートデーモンへ自動的に接続することはありません。MinIO バケットのインベントリは、スタックで宣言された `buckets` から取得されます。明示的なアーティファクト取得では、同じプロビジョニング済みサービス上の別のバケットを指定することもできます。

オブジェクトの内容は、制限された同時実行数で共有バックアップパイプラインを通じてストリーミングされます。各操作は専用の認証情報ディレクトリを所有しており、認証情報がホストのコマンド引数に表示されることはありません。スナップショットは転送およびアーカイブの検証後にのみ公開されます。コピー中のインベントリの変更、サポートされていないオブジェクト名、およびポータブルなファイルシステム上で衝突する名前は、明示的な失敗を引き起こします。

これらのオブジェクトアーカイブは現在のバイトデータのみを保持し、S3 のバージョン履歴、ポリシー、オブジェクトメタデータ、またはタグは保持しません。`full` パスはサービスをまたいだアトミックなスナップショットではありません。アプリケーションの一貫性が必要な場合は、書き込み側を静止させてください。復元はアーカイブされたキーを上書きし、それ以外のキーはそのまま残します。また、既存のバケットが必要です。復元が中断された場合は、書き込み側を再開する前に復元先を調整してください。

データベースダンプでは、専用のステージングファイルと、ローカルプロセス・圧縮・ファイル書き込み・公開に対して単一の期限が使用されます。デフォルトのデータベース転送バジェットは、ダンプまたは復元あたり30分です。[データベースバックアップポリシー](./configuration.md#database-backup-policy)の説明に従って、各デーモンで設定してください。出力先は排他的に作成され、既存のファイルが上書きされることはありません。公開の成功が確認応答される前に、ファイル内容と格納ディレクトリが同期されます。公開またはインデックス作成を確認できない場合でも、完成した出力先ファイルは保持され、エラーメッセージにそのファイル名と不確実性の内容が示されます。操作を再試行する前に、そのパスとバックアップインデックスを確認してください。

過去の `.meta.json` レコードは、SQLite インデックスが同じ ID とメタデータを永続的に確認した後にのみ削除されます。データベースエラー、レコードの競合、またはファイル削除の失敗が発生した場合は、後で再試行できるようにソースが保持されます。これはインデックスを保護するためのものであり、アーカイブがアプリケーションのデータを復元できることを検証するものではありません。

失敗したリクエスト、部分的な取得、および空の取得パスは、ゼロ以外の CLI 終了ステータスを返します。復元およびスケジュールの変更には明示的な確認応答が必要です。読み取りコマンドは診断データの欠落と空のインデックスを区別し、バックアップやスケジュールが存在しない場合でも未カバーのスタックを表示します。以前に失敗したスケジュールパスは、それ自体は成功したステータスクエリ内でも警告として残ります。

`omnitron backup schedules` は、スケジュールおよび前回の結果と並べて有効なデータベース転送バジェットを報告します。`--json` も同じ診断データを返します。バジェットの期限切れは操作の失敗であり、部分的なバックアップとして成功扱いになることはありません。PostgreSQL の復元は個人の `psql` スタートアップファイルを無視し、最初の SQL エラーで停止します。SQL エラーやタイムアウトが発生しても、ターゲットにすでに適用されたステートメントはロールバックされません。復元は単一のトランザクションではないためです。書き込み側を停止したままにし、再復元するか別の方法で復旧するかを決定する前に復元先を調査してください。

ローカルの Docker クライアントが終了しても、コンテナ内のコマンドが停止したことは証明されません。パイプラインは終了を主張する代わりに、未解決のクリーンアップを報告します。データベースバジェットはこのデーモン上の各 PostgreSQL ダンプまたは復元に適用されます。S3 転送および Tor アーカイブには別の制限があります。データベースごとのオーバーライドや、検証済みのコンテナ内 exec 終了処理は実装されていません。

### 操作の確認と調整 {#backup-operation-recovery}

**Omnitron 0.4.13 以降で利用可能です。** これらのコマンドは、既存の `OmnitronBackups` 操作コントラクトを公開します。コントローラーと同じレシートを使用しており、個別の CLI ジョブレジストリは存在しません。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` は未完了のバックアップおよび復元試行を一覧表示します。完全な UUID を指定すると、終了履歴を含めてその試行を読み取ります。調査は読み取り専用です。キャンセルおよび調整には、管理者権限と調査時に確認した正確なリビジョンが必要です。古いリビジョンは、新しいリビジョンを取得して操作をやり直すことなく失敗します。

`reconcile` は同じ実行を監視するものであり、ダンプや復元を再実行することはありません。`cancel` は所有者にその試行を停止するよう要求し、期限付きの完了確認を待機します。調整が成功しても **failed** のバックアップが返される場合があります。これはアーカイブが作成されたことではなく、実行の停止が確認されたことを意味します。未完了または不明な結果の場合は、ゼロ以外の終了コードと `BACKUP_OUTCOME_UNCONFIRMED` が返され、JSON エラー内に完全なレシートが含まれます。未レビューの試行はリソースの占有権を保持します。どちらのコマンドも、作成が確認応答されていない場合に不完全なアーカイブを昇格させたり、コンテナ ID を捏造したりすることはありません。

`982499fb` を含むバックエンドビルドでは、期限切れのデータベース転送にコード `BACKUP_DEADLINE_EXCEEDED` が付与されます。対応する前にその `state` を確認してください。`failed` レシートは実行が終了したことを確定します。`unknown` レシートは期限が経過しており、実行に引き続き調整が必要であることを意味します。操作 UUID により、レシートは転送フェーズとアーカイブのバイト数を含むデーモン診断情報と紐付けられます。それ以前のビルドでレシートが `BACKUP_FAILED` のみを報告する場合は、対応するスケジュールパスまたはデーモンエラーを確認してください。

### 状態不明バックアップのレビュー {#backup-unknown-review}

**Omnitron 0.4.13 以降で利用可能です。** エグゼキューターの調整によってデータベースバックアップの結果を確定できない場合、管理者は `omnitron backup acknowledge` を使用して、以前のバックアップが成功・失敗・停止したかを主張することなく、新しいバックアップを許可できます。

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

このコマンドは、認証されたアクター、理由、タイムスタンプ、およびレビュー済みのリビジョンを元のレシートに記録します。状態は `unknown` のままであり、完了の証拠や認定済みアーカイブは存在しません。既存のアーカイブおよび未解決のステージングファイルはそのまま保持されます。古い操作 ID を再実行することはできません。**新しい**バックアップ ID はデータベースを占有できますが、ネイティブの調整によって古い実行が停止または不在であることが確認されるまで、そのリソースに対する復元やその他の影響のある操作はブロックされたままになります。コントローラーが試行をまだ所有している間、またはランタイムのハンドオフを準備している間は、レビューは拒否されます。`backup operations` はレビュー済みの状態不明な試行を引き続き表示します。

終了ステータス 0 は、レビューがコミットされたことのみを確認します。応答が中断された後は、新しいリビジョンで判断を繰り返すのではなく、元のレシートを確認してください。キャンセルおよび調整は、それぞれ独自の結果チェックを保持します。

この RPC より前のバージョンのコントローラーの場合、`--offline` は同じ操作ジャーナルを使用します。これには、通常のライフサイクルを通じてすべての管理対象サービスが停止されていること、記録された所有者のクリーンシャットダウンとネイティブプロセスの証跡があること、およびバックアップレビューをサポートするランタイムが選択されていることが必要です。このコマンド自体はサービスを停止**しません**。この手順を実行する前に、メンテナンスウィンドウとロールバックを準備してください。対応するコントローラーでの通常のオンラインコマンドではシャットダウンは不要です。

レビューが記録されると、ランタイムの選択、バックエンドの置き換え、および復旧処理は、その履歴と復元制限を保持できないコントローラーを拒否します。アプリケーションのリリースや実行所有者が以前のバージョンに戻った場合でも、ロールバック時には互換性のあるバックエンドを維持する必要があります。これは受け入れ可否の判断であり、欠落した実行レシートの修復ではありません。

スケジュールはデーモンの再起動をまたいで永続化されますが、デーモンの停止中は実行されません。実行中の取得、復元、およびスケジュール済み保持処理はバックエンドのハンドオフをブロックします。ハンドオフの準備によりスケジュールの受け付けは一時停止され、ハンドオフが中止されると永続化されたスケジュールが再有効化されます。

Omnitron 0.4.9 では、明示的な `OmnitronBackups.deleteBackup` 操作のフェンシングも行われます。アーカイブの削除は非同期で実行されるため、大きなファイルの削除によって RPC やハートビートが停止することはありません。1つのアーカイブに対する復元と削除は直列化され、独立したアーカイブ同士は互いに独立したまま保たれます。削除は、ファイルとインデックスエントリの両方が削除された後にのみ確認応答されます。失敗した場合は、再試行する前に報告された ID を確認してください。インデックスに未完了のクリーンアップが残っている一方で、ファイルがすでに削除されている可能性があります。一覧表示によってその削除が暗黙的に完了することはありません。

## Kubernetes {#kubernetes}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes Pod を一覧表示します |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Deployment をスケーリングします |

## ノード（インフラマシン） {#nodes-infrastructure-machines}

フリート操作およびリモートデプロイのために、物理マシンまたは仮想マシンを登録します。`remote daemons` とは異なり、ノードはデーモンが動作している場合もそうでない場合もある SSH ターゲットです。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron node list`（エイリアス `ls`） | 登録済みノードと最後に観測された接続状態を表示します。`--json` を指定すると、`data.nodes` に完全な ID が返されます。 |
| `omnitron node add ...` | ノードを登録します（以下のフラグを参照）。 |
| `omnitron node update <id> ...` | ノードを更新します。 |
| `omnitron node remove <id>`（エイリアス `rm`） | ノードを削除します。 |
| `omnitron node check [id]` | 接続チェックを行います（省略時は全ノードが対象です）。 |
| `omnitron node ssh-keys` | `~/.ssh/` から利用可能な SSH 鍵を一覧表示します。 |
| `omnitron node reconcile <node>` | 過去の未検証メトリクスを検査します（管理者専用）。 |
| `omnitron node alert-drill <node> [--reconnect]` | 登録済みの 1 つのワーカーから[テストマーク付きインシデント](./observability.md#alert-drill)をキューに入れて検証します。管理者権限が必要です。 |

フリート自動化には `omnitron --json node list` を使用してください。各ノードには、完全な ID、エンドポイント、ランタイム、タグ、および最新のステータスが含まれます。ステータスが null の場合、コントローラーがまだ観測結果を取得していないことを意味します。このコマンドは古いバージョンのコントローラーに対しても同様に動作します。

SSH 鍵認証では、ノードレジストリにファイル参照または暗号化された秘密鍵が保持されます。インライン鍵を持つノードを読み取ったり編集したりすると、**Keep stored key**（保存済みの鍵を維持）と表示されます。ノードのホスト、ポート、または SSH アカウントを変更する場合は、認証情報の明示的な選択が必要です。既存のインライン鍵は起動時にボールトへ移行されます。ボールトが利用できない場合、復旧のために元の認証情報が保持され、コントローラーは保留中の移行を報告します。

`node reconcile` は、`--restore` が指定されない限り読み取り専用です。元のタイムスタンプ、値、および正規化されたラベルを使用して、保持されているソースサンプルを PostgreSQL と比較します。一致するサンプルは再利用され、欠損しているサンプルは Titan の永続ストレージトランザクションを通じて復元されます。ソースは、そのコミットが完了した後にのみ証明を受け入れます。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` のデフォルトは `1` で、`1..2000` の範囲を受け付けます。1 ページには最大 256 エントリおよび 2 MiB が含まれます。JSON 出力には、件数、未解決のソース行、および `continuation` オブジェクトが含まれます。その `after`、`through`、`epoch` を使用して、`--after`、`--through`、`--epoch` で再開できます。確認応答が失敗した後は、同じカーソルで再試行してください。完了した修復を繰り返しても、新しいサンプルは作成されません。

ソースは照合プロトコルをサポートしている必要があります。未検証エントリがない古いノードは no-op として応答します。欠損がある古いノードについては、互換性のあるアップデートまたはレビュー済みのメンテナンスワーカーを準備してください。このコマンドが暗黙的に SSH コードを実行することはありません。[過去の照合](./cluster.md#reconcile-historical-metric-receipts)を参照してください。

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

`--ssh-secret-stdin` を指定すると、対話型ターミナルではマスクされたプロンプトが表示されます。**Enter** でパスワードまたは鍵のパスフレーズを送信し、**Ctrl+C** でノードを変更せずにキャンセルします。パイプの場合は EOF まで読み取られ、末尾の 1 つの LF/CRLF が削除されますが、スペースは保持されます。入力は 64 KiB に制限されています。シークレットがコマンドライン引数になることはありません。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

`node update` では、`--ssh-auth` で明示的に変更しない限り、シークレットはノードに登録されている認証方式に属するものとして扱われます。したがって、既存の鍵認証ノードは `--ssh-auth key` を再度指定しなくても鍵のパスフレーズを受け取ります。

## Webapp（Console UI） {#webapp-console-ui}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron webapp build` | React + Vite バンドルをビルドします。 |
| `omnitron webapp start [-f]` | Console を起動し、自動起動を有効にします。`-f, --force` を指定すると、このインスタンスが所有するコンテナを明示的に置き換えます。 |
| `omnitron webapp stop` | このインスタンスの Console を停止し、自動起動を無効にします。 |
| `omnitron webapp status` | コンテナの状態と公開アドレスを読み取ります。 |
| `omnitron webapp open` | Console を開きます。自動起動設定を変更せずに、必要に応じて一時的に起動します。 |

Omnitron 0.4.13 では、CLI とデーモンで 1 つの Console ライフサイクルが提供されます。start は、稼働中のデーモンのローカル管理者ソケットと、設定されたポートおよび公開ポリシーを使用します。status と stop は Docker を独立して検査するため、バックエンドに障害が発生していても Console の停止が妨げられることはありません。レビュー済みのランタイムアップデートが進行中の場合、そのレシートが終了状態に達するまで Console の変更は保留されます。これらのローカルライフサイクル操作では、ネイティブの macOS/Linux ロッキングが使用されます。

5 つのコマンドすべてがグローバルな `--json` をサポートしています。build の出力には `distPath` と `durationMs` が含まれ、ビルダーのサブプロセス出力もキャプチャされます。start は観測された `running`、`healthy`、`port`、`url`、`autoStart` を報告し、stop は `stopped` と `autoStart` を報告します。`autoStart` が null の場合、更新対象の保存済みデーモン設定が存在しなかったことを意味します。open はシステムブラウザのランチャーを待機し、`browserOpened` と、最初に Console を起動したかどうかを報告します。

ライフサイクルエラーでは、`outcome: "not-started"`（たとえばデーモンが存在しない場合）、`"unknown"`（コンテナ操作が失敗し、部分的な変更が行われた可能性がある場合）、および `"applied"`（Console のアクションは完了したものの、システムブラウザを開くなどの後続ステップが失敗した場合）が区別されます。applied の結果はロールバックされません。再試行する前に `omnitron --json webapp status` を確認してください。


## ナレッジベース（MCP） {#knowledge-base-mcp}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron kb mcp` | AI アシスタント向けの MCP stdio サーバーを起動します。 |
| `omnitron kb index [--full] [--watch]` | ナレッジベースのインデックスを再作成します。 |
| `omnitron kb status` | KB インデックスの健全性と統計情報を表示します。 |
| `omnitron kb query <question>` | KB に対してクエリをテストします。 |

## 終了コード {#exit-codes}

| コード | 意味 |
| ---- | ------- |
| `0`  | 成功 |
| `1`  | 一般的な失敗（RPC エラー、設定エラーなど） |
| `2`  | デーモンに到達不可 |
| `3`  | 認可失敗 |

`--json` 出力と組み合わせることで、あらゆる CI やエージェントのパイプラインを制御するのに十分な情報が得られます。

## ヒント {#tips}

- **`omnitron --json status | jq ...`** — スクリプト可能なあらゆるチェックのために jq へパイプします。
- **`omnitron logs my-app -f --grep error`** — 注目しているパターンに絞ってログを追跡します。
- **`omnitron exec my-app users findById '"u_42"'`** — 引数に引用符付きの JSON 文字列を指定している点に注意してください。
- **`up` の前に `omnitron status`** — すでに何が実行されているかを確認することで、意図しない二重起動を防ぎます。
- エージェントワークフローでは **`omnitron --json`** を使用してください — スタイル付きの出力をパースしないでください。形式が安定していません。

## リリース {#releases}

`omnitron release` は、プロジェクトおよびランタイムのコミットからアーティファクトをビルドして検証します。ビルド、アテステーション、アーティファクトストア転送、および保持コマンドについては、[リリースと検証](./releases.md)を参照してください。

`omnitron release status <project>` を使用すると、現在のスタック状態、ノードへの到達可能性、およびアプリケーション数を、最後に記録されたデプロイ情報と並べて確認できます。`--json` でも同じ証跡が得られます。終了コード `2` は、現在のリリース ID が未報告である場合を含む不完全な応答を示しており、「何もデプロイされていない」と解釈してはなりません。`release list` および `show` はコントローラーのアーティファクトと監査履歴を説明するものであり、それらのアーティファクトが現在実行中であることを主張するものではありません。

`omnitron release status <project> --inspect-installed` を指定すると、各スタックの保持されているアーカイブ、ブートストラップ、および報告されたフレームワークビルドに対する明示的な読み取り専用検査が追加されます。これによりアプリケーションが再起動されたり、起動証跡が変更されたりすることはありません。アーカイブの SHA-256 とバイト数によって一致するすべてのカタログリリースが識別され、変更、曖昧な一致、および利用できないノードバックエンドは引き続き可視化されます。JSON ではこれらの結果を `installed` に保持し、検証済みの起動レシートや監査履歴とは分離します。ブートストラップの一致は部分的なチェックであり、インストールまたはロードされているすべてのコードを証明するものではありません。この操作は閲覧者も利用可能であり、ノード、アーカイブ、および時間の制限が適用されます。

## その他の運用コマンド {#additional-operational-commands}

| コマンド | 動作と重要なオプション |
| --- | --- |
| `omnitron stack account <project> <stack>` | リモートスタック上でプロジェクトのアカウントツールを実行します。`--username` はアカウントを作成し、生成されたパスワードをボールトに保存します。`--show` と `--census` はそれを検査します。`--remove` にはアカウント ID が必要です。ロールモデルとツール実装はプロジェクト側が提供します。 |
| `omnitron stack maintenance <project> <stack> [action]` | デフォルトではゲートウェイのメンテナンスロックを読み取ります。`on --minutes 15` は期限付きのロックを設定し、`off` はそれを解除します。 |
| `omnitron remote restart <alias> <app>` | 登録済みのリモートデーモン上で、指定したアプリケーションを再起動します。 |
| `omnitron fleet rollout import <runtimes...>` | コントローラーアカウントの下でシールドされた Linux ビルドを受け入れます。同一のインポートでは、不変のカタログエントリが再利用されます。 |
| `omnitron fleet rollout builds` | カタログのコミット、アーキテクチャ、Node バージョン、およびダイジェストを一覧表示します。`--json` をサポートしています。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | バッチを保存し、適格性確認を開始します。`--stage` は一致するカタログビルドを配布します。`--apply` はすべてのノードが適格となった後にプランを送信します。`--wait` は適格性確認または有効化を追跡します。べき等な送信には `--request-id <uuid>` を使用してください。 |
| `omnitron fleet rollout apply <id>` | レビュー済みのマネージドバックエンドアップデートを、計画された順序で開始します。 |
| `omnitron fleet rollout status [id]` | 保存されたプランと各サーバーの結果を読み取ります。追跡するには `--wait` を使用してください。 |
| `omnitron fleet rollout reconcile <id>` | 不確実な結果を現在のノードの証跡と照合して確認します。 |
| `omnitron fleet upgrade [nodes...]` | 登録済みノード上で Omnitron をビルドしてインストールします。まず `--dry-run` から始めてください。`--keep` は保持するバージョン数を制御します。作業ツリーがダーティな場合は `--allow-dirty` が必要です。 |
| `omnitron secret generate <key>` | 値を出力せずにボールトシークレットを生成します。`--bytes` は 16–1024 を受け付け、デフォルトは 32 です。`--encoding` は base64、base64url、または hex を受け付けます。 |
| `omnitron secret copy <from> <to>` | 値を出力せずにボールトのキー間で値をコピーします。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | ペアとなる RPC パスワードと bitcoind 認証値を生成します。`--user-key` と `--auth-key` が必要です。 |
| `omnitron infra inspect <project/stack>` | リモートホストサービスを変更せずに検査します。省略可能で繰り返し指定可能なセレクターとして `--unit`、`--path`、`--snap`、`--config` があります。認証情報の設定キーは拒否されます。 |
| `omnitron audit` | コントロールプレーンの変更を新しい順に一覧表示します。`--action`、`--resource`、`--actor`、`--before` でフィルタリングできます。ページを続けるには `--before-id <entry-id>` を使用してください。2 つのカーソルオプションを併用しないでください。`--limit` は 1–500 を受け付け、デフォルトは 50 です。 |

アカウントのクリーンアップモードはプロジェクトのツールに属します。`--leftovers` はセンサスを実行し、`--leftovers rehearse` はロールバックされるトランザクション内で削除をプレビューし、`--leftovers apply` はコミットされる削除を要求します。クリーンアップを適用する前に、センサスとプロジェクトポリシーを確認してください。

フリートプランのレシートには、各ターゲットの `backupOperations` が公開されます。CLI と Console には、プランを適用する前にそれらの ID、リビジョン、およびリソースが表示されます。完了したアーカイブは引き続き利用可能です。終了した試行はキャンセル不要ですが、変更された試行や新しいアクティブな試行には再レビューが必要です。自動ロールバックには、計画作成後に開始されたバックアップをキャンセルする権限はありません。

## フリート復旧とホストイングレス {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` は、選択したノードに対し、レシートからバンドルの有効化を復旧するよう要求します。該当する操作で生成されたレシートを使用してください。復旧は新規リリースでも、任意のファイルをデプロイするコマンドでもありません。

`omnitron infra ingress` は、アプリケーションスタックとは独立してホスト所有のイングレスを管理します。`status` は設定済み世代と観測済み世代を読み取り、`recover` は中断された公開処理を復旧します。マニフェスト駆動の操作ではコンペア・アンド・スワップ（CAS）チェックに期待世代を使用するため、古い計画がより新しい所有者状態を上書きすることはありません。利用可能な操作については `omnitron infra ingress --help` を参照し、対象のホストと所有者に属する JSON マニフェストを指定してください。

制御されたメンテナンスウィンドウを行う場合は、所有者のドメイン、TLS、予約ポートを維持したまま、各ルートのロケーションに `[{ "path": "/", "deny": 503 }]` を指定してください。サービスや静的マウントを変更する前に検証および適用を行います。HTTPS は `503`、`Retry-After: 60`、`Cache-Control: no-store` を返し、他の所有者のルートはそのまま維持されます。`infra ingress restore` 用に、以前の世代とメンテナンス時の所有者リビジョンを保持しておいてください。非公開のレディネスチェックに合格した後にのみトラフィックを開放します。イングレスの復元で変更されるのはルーティングであり、アプリケーションプロセスやデータではありません。メンテナンス状態は、明示的な公開または復元が行われるまでデーモンの再起動をまたいで維持されます。

## Console アクセスと対話型 SSH {#console-access-and-interactive-ssh}

`omnitron access` および `omnitron terminal` は、Console と同じサービスおよびポリシーを使用します。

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
| `omnitron access sign-owner-recovery <manifest>` | オフラインのコミッショニングホスト上でレビュー済みの登録情報に署名します。公開用の署名済み登録情報を書き出すには `--key-file` と `--output` を指定してください。[所有者復旧](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 実行中デーモンから取得した有効な RPC 権限 |
| `omnitron access users` | 継続カーソル付きの安全なアカウントディレクトリ |
| `omnitron access create` | 非表示プロンプトまたは標準入力（stdin）から読み取ったパスワードでアカウントを作成 |
| `omnitron access role` | コンペア・アンド・スワップ（CAS）によるロール変更とセッション失効 |
| `omnitron access revoke` | アカウントのセッションを失効 |
| `omnitron node ssh-key` | ホストのフィンガープリントの検査、または明示的な信頼設定 |
| `omnitron node ssh` | Xec 経由の対話型シェル |
| `omnitron terminal list` | この呼び出し元が所有するセッションの一覧表示 |
| `omnitron terminal close` | 所有しているターミナルを閉じる |

## ファイルワークスペース {#file-workspace}

`omnitron files` は、監査対応の Console ファイルサービスを共有しています。コマンドには `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish`、`upload-abort` が含まれます。すべて `--json` をサポートしており、検証付きの変更操作では観測済みの `--version` を使用します。単一のディレクトリに対しては、`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` によりアーカイブファイルまたは復元フォルダーを明示的に選択でき、`archive-formats --node <source> --to-node <destination>` によりノードペアをプローブします。フラグ、使用例、所有権、制限事項、および復旧については [ファイルワークスペース](./files.md) を参照してください。

スタックの stop/status JSON には、ノードごとの確認情報を含む永続的な `stopOperation` が含まれます。応答が失われた場合は未確認とみなされ、必要なすべてのノードが停止を承認するまで CLI は異常終了します。リトライ、既存の割り当てバインディング、およびアップグレードの前提条件については [確認済みスタック停止](./projects.md#confirmed-stack-stops) を参照してください。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — 各コンポーネントの役割
- [デーモン](./daemon.md) — `up` / `down` が実際に実行する内容
- [サービスリファレンス](./services-reference.md) — すべての CLI コマンドが対象とする RPC サーフェス
- [Console](./console.md) — GUI 版のインターフェース
