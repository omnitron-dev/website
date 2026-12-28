---
sidebar_position: 3
id: "ja/omnitron/cli"
slug: "/ja/docs/omnitron/cli"
title: "CLI リファレンス"
description: "タスク別にコマンドを検索し、レビューで何が承認されるかを確認して、対応するオペレーターガイドを見つけます。"
locale: "ja"
canonicalId: "omnitron/cli"
canonicalSha256: "34a13716b7d844b9"
---

# CLI リファレンス {#cli-reference}

`omnitron <command>` は単一バイナリです。管理コマンドは `~/.omnitron/daemon.sock` 経由で Netron RPC を使用します。ローカルのビルド、設定、マイグレーションコマンドは CLI プロセス内で実行され、アプリケーションのマイグレーションはデーモンが起動していなくても実行できます。

インストール環境で利用可能なオプションを確認するには、`omnitron <group> <command> --help` を使用します。このページは [API インデックスのソースリビジョン](../reference/api-index.mdx) に準拠しています。一部のコマンドには、公開済みパッケージに含まれるものより新しいコントローラーが必要です。

## 実行中のノードを確認する {#check-a-running-node}

まずは読み取り専用の確認から始めます。`edge` は一覧にある名前に置き換えてください。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 知りたいこと | 確認する場所 |
| --- | --- |
| どのコードがリクエストを発行したか？ | CLI バージョンは、リモートリクエストであってもコマンドを実行しているマシンに属します。 |
| ノード全体が更新されたか？ | backend、owner、guardian の各行にあるパッケージと Git コミットを比較します。backend のハンドオフにより、他のロールが以前のビルドのまま残る場合があります。 |
| 観測結果は最新か？ | プロセス状態を解釈する前に、**Owner RPC**、観測経過時間、owner エポックを確認してください。 |
| 実行中のアプリに PID がないのはなぜか？ | グループには複数のプロセスが含まれる場合があります。ターミナルを広げて、インデントされたプロセス行で名前、状態、PID を確認してください。ダッシュは、その行に PID が指定されていないことを意味します。 |
| アプリはリクエストを処理できる状態か？ | ヘルスとリリースの確認には `omnitron stack status <project> <stack>` を使用します。オンラインのプロセスでも依存関係を待機している場合があります。 |

古いピアはバージョンや子プロセスを省略することがあります。`not reported` は証拠の欠落として扱ってください。自動化の場合は、`omnitron --json remote status edge` をリクエストし、返されたロールとアプリケーション世代を確認します。

## 1 つのスタックを検査する {#inspect-one-stack}

質問を選択し、`omnitron stack list` から得た名前を入力してください。このビルダーは読み取り専用コマンドのみを整形します。入力した名前はブラウザ内に留まります。生成されたコマンドは、対象のコントローラーに対してご自身で実行してください。

<StackInspection hydrate="visible" locale="ja" />

たとえば、まずスナップショットから始め、同じプロセスの健全な観測が 2 回得られるまで待機します。`reports` と `dev` は、ご使用のプロジェクトとスタックに変更してください。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**なぜ 2 回待機するのか？** 観測の間に代替プロセスがオンラインになる可能性があるためです。CLI は各プロセスの世代、PID、再起動回数に加えて、リリース、起動、インフラストラクチャの証拠を確認します。ID が変化すると、新しい 2 回の観測ペアが開始されます。タイムアウトした場合、スタックは変更されないまま残ります。

前提条件が不足している場合は、開始を判断する前に[計画された変更を確認してください](#stack-management)。リモート転送の場合は、操作を[デプロイ記録](#trace-a-deployment)と比較してください。また、[Console で同じスコープを確認する](./console.md#workspace-and-stack-scope)こともできます。

## グローバルオプション {#global-options}

| オプション / 環境変数 | 効果 |
| --- | --- |
| `--json` / `OMNITRON_OUTPUT=json` | 機械可読な JSON。スピナーや装飾を抑制します |
| `--version` | CLI バージョンを出力します |
| `--help` | コマンドごとのヘルプを表示します |

`--json` をサポートするコマンドは、stdout に 1 つの `{ "ok": true, "data": ... }` 結果を返し、エラーは stderr に `{ "ok": false, "error": ... }` を返します。機械向け出力は明示的なアクション契約です。非対応コマンドは、**アクションを読み込んだり実行したりする前に**終了コード `2`、コード `JSON_OUTPUT_UNSUPPORTED`、`outcome: "not-started"` でこのフラグを拒否します。操作を実行してから出力についてエラーを出すことはありません。これは `OMNITRON_OUTPUT=json`、ネストされたコマンド、エイリアスにも適用されます。

JSON 対応と宣言されているコマンドが結果を返さずに終了した場合は、`JSON_OUTPUT_CONTRACT_VIOLATION` と `outcome: "unknown"` を報告します。操作が完了している可能性があるため、再試行する前に状態を確認してください。有限コマンドは終了前に出力を検証し、stdout と stderr をフラッシュするため、大規模なログエクスポートを別のプロセスにパイプしても完全な状態が保たれます。JSON 結果と終了ステータスの両方を確認してください。

## コマンド一覧 {#command-index}

| グループ | コマンド |
| --- | --- |
| **デーモンライフサイクル** | `up`, `down`, `ping`, `kill` |
| **バックエンドのインストールと置換** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **ローカルランタイム更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **OS スーパービジョン** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
| **コントローラーのビルドとリリース** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **リリース承認** | `stack check-release <project> <stack> <id>` |
| **開発 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **プロジェクト** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **トポロジー** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **スタック** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **アプリライフサイクルと監視** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **情報とシステム** | `list` (エイリアス `ls`), `status`, `config`, `init`, `system`, `audit` |
| **モニタリング** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **スケーリング** | `scale` |
| **診断** | `doctor`, `inspect`, `exec`, `env` |
| **データベーススキーマ** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **リモート** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **フリート** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [Linux システム配信](./cluster.md#linux-system-delivery), [ゲートウェイステージング](./releases.md#prepare-gateway) |
| **クラスター** | `cluster status`, `cluster step-down` |
| **シークレット** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth` |
| **デプロイ** | `deploy [project]`, `deploy build` |
| **インフラストラクチャと Ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **パイプライン** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **バックアップ** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **ノード** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **アクセスとファイル** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH と Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **ナレッジベース** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## トポロジーワークスペース {#topology-workspace}

`omnitron topology refresh <project> [stack]` は、アプリケーションを起動せずに、ブートストラップ時の依存関係宣言をプライベート SQLite に明示的に取得します。このコマンドには管理者権限が必要で、境界付けされた個別のリーダープロセスを使用し、最後に成功したメタデータを保持したままアプリケーションごとの失敗を返します。グラフの読み取りはビューアーにも引き続き利用可能です。アプリケーションや依存関係を再ビルドした後に更新を実行し、`project topology` または `topology show` でソースや取得時刻、カバレッジ警告を確認してください。

独立して所有されているローカルスタックの準備済み候補から宣言を読み取るには、`omnitron topology refresh <project> <stack> --release <id>` を使用します。管理者は以前のリリースが実行中であってもこれらを取得できます。[ローカルリリースの準備](./releases.md#pin-a-local-stack)を参照してください。

`omnitron topology show <project> <stack>` は、設定済み・望ましい・観測済みの配置を読み取ります。`export` はポータブルな JSON を書き出し、`draft <project> <stack> <file>` はリビジョン保護されたドラフトを保存します。`plan` はそれを検証し、`apply <project> <stack> <plan-id>` はそのターゲットを受け入れます。受け入れを行っても実行可能な設定は変更されず、マイグレーションも実行されません。[トポロジーのレビュー、権限、制限](./topology.md)を参照してください。

## データベースマイグレーション {#database-migrations}

`omnitron migrate [status|verify|up|down]` はデフォルトで `omnitron.migrations.ts` を使用します。`--config` で設定ファイルを選択し、`--daemon` でデーモンデータベースを明示的に選択します。`up --dry-run` はプレビューを行い、`up --to NAME` はプレフィックスを選択し、`down --steps N` はサフィックスをロールバックします。`verify` は整合性が不明または不一致の場合に終了コード 2 で終了します。直接の `up` および `down` にはスタンドアロンインストールが必要です。クラスター化されたコントローラーのスキーマ変更には、レビュー済みのバックエンドスキーマワークフローを使用してください。[マイグレーションの設定とリカバリ](./migrations.md)を参照してください。

## バックエンドの置き換え {#backend-replacement}

`backend status --json` は、実行中のデーモンが常駐実行をサポートしているかどうかを報告します。`backend upgrade <sealed-dist> --check` は、候補アーティファクトとロールバックアーティファクトを検証します。`--check` なしでは、常駐モードのバックエンドのみを置き換えます。`backend abort <checkpoint>` は退役前の準備をキャンセルします。`backend recover <checkpoint>` は無関係な稼働中バックエンドへの割り込みを拒否しますが、起動選択の公開が中断された場合には検証済みの後継を調停できます。パブリックバックエンド API が利用できない状態で中断されたアクティベーションを読み取り専用で検査するには、`--check`（`omnitron --json backend recover <checkpoint> --check`）を渡してください。`--check` は制御権の付与、レシートの書き込み、バックエンドの起動を決して行いません。復元された準備済みソースが準備完了証明書を公開した後に `unconfirmed` 保留状態で終了したマネージド macOS ユーザーインストールについては、`omnitron --json backend recover --certified-source --check` を実行して証明済みレコードを検査し、`omnitron --json backend recover --certified-source --review <sha256>` をチェックポイント引数や他のリカバリフラグと組み合わせずに実行して同一リリースの継続を承認してください。位置チェックポイント引数と `--review` の併用は、検査によって誤ってリカバリが実行されるのを防ぐため拒否されます。

`omnitron backend install <sealed-runtime>` は、検証済みリリースをアクティベーションせずに永続ストレージへコピーします。`omnitron backend installation --json` は、起動選択と未完了のアクティベーションを報告します。`omnitron backend select <sha256>` は、バックエンドと実行オーナーが停止している間にのみインストール済みリリースを選択します。稼働中のインストールでは `backend upgrade` を使用します。このコマンドは準備完了後に選択を確定し、ロールバック先を保持します。安定したランチャーは `$OMNITRON_HOME/runtime/bin/omnitron` です。

ランチャーは、リカバリ用の独立した管理ブートストラップを保持しつつ、選択された CLI に追従します。以前のアップデートによってランチャーが古いリリースのまま残っている場合は、現在の CLI で `omnitron backend launcher --json` を実行してください。これにより、選択されているインストール済みランタイムが検証され、インストールロックの下でランチャーがアトミックに更新されます。別のバックエンドを選択したり、サービスやアプリケーションを再起動したりすることはなく、未完了のアクティベーションがある場合は拒否します。通常のヘルプやバージョンの呼び出しでは、完全なバックエンドアーティファクトのアドミッションを繰り返さずにプライベート選択を読み取ります。バックエンドの起動および遷移時には、引き続き完全なシールドランタイムの検証が行われます。

オーナーの再起動をスケジュールする前に、候補をインストールしてから、その CLI をインスタンスに対して実行します。

```sh
omnitron --json backend select <installed-sha256> --check
```

この結果は、現在のリリース、提案されたリリース、およびマイグレーションの範囲を識別します。このチェックはアプリケーションがオンラインのまま実行できます。選択時には、バックエンドとオーナーが停止した後にインストールロックの下で同じチェックが繰り返されます。クラスター協調が無効化されている独立して監視されたワーカーは、両リリース間で完全な SQLite マイグレーションレジストリを比較します。コントローラー、登録済みワーカー、およびマネージドロールが証明されていないインストールは、両方のレジストリを比較します。ワーカーのマイグレーションに変更がある場合は、別途データ移行が必要です。コールド選択チェックが成功しても、稼働中のオーナーとの互換性が確立されたことにはなりません。その判断には `backend upgrade --check` を使用してください。

ウォームバックエンドのレビューには、コントローラーおよびガーディアン側で `backendHandoffReviewProtocol: 1` が必要です。`backend upgrade <sealed-dist> --check --json` は、レビュー対象のコントローラー、構成ダイジェスト、および正確なバックアップ試行を報告します。適用時には、それらの所有済み試行のみをジャーナルリビジョンを通じてキャンセルできます。候補は退役前に引き続き凍結済みチェックポイントを検証します。レビューはリカバリ証明書を公開しません。不明な結果および新しいバックアップ試行は遷移をブロックします。スタンドアロンのアップグレードはそのコマンド内で新たなアドミッションを実行します。個別の `--check` は検査であり、永続的な承認ではありません。Fleet および local-sync のプランは、呼び出しをまたいでレビュー済み権限を保持します。

サポートされている独立サービスでは、`omnitron backend guardian prepare <sealed-runtime>` がプライベート遷移プランを記録します。`omnitron backend guardian apply <plan>` は、実行オーナーおよびアプリケーションプロセスを保持したまま、そのプランを適用または再開します。既存のバックエンドリリースは、更新されたガーディアンの下で復元されます。

`omnitron backend schema prepare <sealed-runtime>` はマスターデータベースを読み取り、明示的にレビューされた互換性のある追加用のプランを保存します。`omnitron backend schema apply <plan>` は、共有マイグレーションロックの下でそのプランを適用または再開します。ロールバック後、`prepare <sealed-runtime> --from-plan <applied-plan>` は元のランタイムと正確なデータベース履歴を確認した上で、すでに適用済みの同じ拡張を修正後の候補に紐づけます。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` は、その 2 つのシールドリリース間でのアップグレードまたはロールバックにおいて、まさにその適用済みプランを要求します。レガシーブリッジ、定義の変更、外部データベース、およびローカルノードのスキーマ遷移は拒否されます。

**Omnitron 0.4.13 以降:** `backend select <installed-sha256> --schema-plan <applied-plan>` は、すでに適用されたマスター拡張の後にコールド選択を許可します。このコマンドは、公開されたプライベートレシート、元のシールドリリース、実際のデータベース、および完全なマイグレーション履歴を確認します。後続の候補は、プランのターゲットと完全に同一のマスターおよびノードのマイグレーションツリーを備えている必要があります。このコマンドはデータベースを検査するだけであり、マイグレーションを適用したり新しい拡張を承認したりはしません。実際の選択には引き続きバックエンドとオーナーの停止が必要です。`--check` は通常のインフラストラクチャレビューも実行するため、別の操作が未解決のまま残っている場合は拒否することがあります。

`backend upgrade --check` には候補の CLI を使用してください。ドレインや委譲を行う前にオーナーが宣言したライフサイクルコントラクトを確認し、互換性のないオーナーの場合は計画的なオーナー遷移が必要になります。バックエンドが報告している場合、`backend status --json` には `execution.ownerCapabilities` が含まれます。

### 実行オーナーのクラッシュ後のリカバリ {#recover-after-an-execution-owner-crash}

オーナーが異常終了すると、アプリケーションプロセスが稼働したまま残ることがあります。新しいオーナーはそれらのネイティブプロセスハンドルを引き継ぐことができず、通常の起動は同一ブート内の異常終了レシートを拒否します。クラッシュの証跡を保持し、残存アプリケーションを停止する前にノード固有のドレインとロールバックを準備してください。

launchd を使用する macOS、または systemd システムサービスを使用する Linux では、`omnitron backend owner-reconcile prepare <worker-pids>` がプライベートリカバリプランを封印します。Node 以外のプロセスを含め、クラッシュ前に記録されていたすべてのアプリケーション、ワーカー、および子孫の PID をカンマ区切りリストとして指定してください。このプランは、プロセスのライフタイム、ホストのブート、構成済みサービス、コントローラージャーナル、および異常終了オーナーレシートを紐づけます。Linux では構成済みの cgroup も記録され、macOS では launchd ドメイン、ネイティブブートセッション、観測された子孫、およびそれらが保持するプロセスグループが記録されます。このコマンドはプライベートなプラン／シールレコードのみを書き込み、SQLite を開いたり、サービスを停止したり、アプリケーションにシグナルを送ったりはしません。変更されたプランやレガシーの未封印プランには、新たに準備を実行する必要があります。

別途承認されたドレインの後、`omnitron backend owner-reconcile acknowledge <absolute-plan>` は、古いオーナーのアイデンティティが終了していること、構成済みの両サービスが停止していること、観測された所有グループが空であること、記録されたすべてのライフタイムが消滅していること、および実行ソケットがカーネルに存在しないことを要求します。不明または不完全な観測結果、構成・ジャーナル・ブートセッション・プランの変更がある場合はリカバリが拒否されます。確実に古いことが証明されたオーナーソケットのみを削除できます。元の異常終了レシートはアーカイブされ、正常終了を主張するように書き換えられることはありません。

macOS では、この証明は指定されたアイデンティティ、観測された子孫、および保持されたプロセスグループを対象とします。通常の launchd ユーザーには cgroup に相当する封じ込め機能がないため、そのコホートに一度も記録されていない、すでにデタッチおよび再親化されたプロセスを確実に発見することはできません。独立して記録された子孫を含め、ドレインを監査してください。プロセス名検索の結果が空であることを証跡として扱わないでください。ネイティブの `ps`、`launchctl`、`sysctl`、および `lsof` の観測がすべて成功する必要があります。

macOS のブートフェンスには、プロセスライフタイム検査と共有される `kern.bootsessionuuid` が使用されます。従来の `kern.boottime` テキストは同じカーネルが稼働し続けていてもずれる可能性があるため、タイムスタンプの変化は再起動の証明にはなりません。ダーティなレガシーレシートは、テキストが異なっていても明示的な調停が必要です。新しいプランは、完全な元のレシートとそのハッシュを保持しながら現在の UUID を紐づけます。起動時刻テキストに基づく古いプランは再度準備する必要があります。真に正常なレガシーレシートは引き続き通常起動の対象となります。レガシーまたは不正な形式のログライターのアイデンティティは、その PID が生存している間は未確認のままとなり、診断メッセージがその不確実性を説明し、ネイティブでの終了が確認された後にのみリカバリが進行します。

互換性のある代替オーナーは、アプリケーションを起動する前にカーネルロックの下で承認を一度だけ消費します。Linux は `flock` を、macOS はネイティブの `lockf` を使用します。ヘルパーの終了後も Node はロックされたファイル記述子を保持し、プロセスが終了すると、ロックファイルを削除したり古い PID を信頼したりすることなくロックが解放されます。また、最終的な承認公開が失敗した場合のリプレイを防ぐため、永続的な消費レコードも保持されます。これらのプライベートレコードは偶発的な競合状態や中断されたリカバリから保護するためのものであり、同じファイルシステム UID を持つ別プロセスに対する証明ではありません。

起動に失敗した場合は、新しいプランと新しいネイティブ証跡が必要です。このリカバリコントラクトを持たない古いランタイムは、代替ランタイムが真に正常なシャットダウンを完了した後にのみ復元できます。別のオーナーのクラッシュ後に旧バイナリへの無条件ロールバックを約束しないでください。孤児プロセスの自動引き継ぎは実装されていません。

[要件、初回遷移、およびリカバリ](./backend-handoff.md)を参照してください。

## ローカルランタイムの更新 {#local-runtime-updates}

`omnitron runtime` はネイティブアーティファクトの検証を担います。`omnitron runtime update` は、ローカルスーパービジョン、Console、および記録済みスタックのレビュー済み移行を担います。

| コマンド | 結果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 候補を実行せずに、シールされたファイル、リンク、実行権限ビット、およびホスト互換性を検証します |
| `omnitron runtime update prepare <runtime>` | 検証済み候補をインストールし、現在のインストール、スタック選択、インフラストラクチャ、および復旧計画を記録します |
| `omnitron runtime update apply <digest>` | その正確な SHA-256 計画を再確認し、一度だけ適用します |
| `omnitron runtime update status [digest]` | 永続化されたレシートをオフラインで読み取ります。ダイジェストを指定すると、インストール済み候補の確認も行います。 |
| `omnitron runtime update reconcile <digest>` | 操作の停止、開始、または再実行を行わずに、完全に観測された稼働中の候補を受け入れます |
| `omnitron runtime update recover <digest>` | シャットダウン前の中断されたアドミッションを解放するか、プロセス移行後に以前のインストールを復元して検査します |
| `omnitron runtime update reserve <directory>` | ビルド前に、ローカルクリーンアップロックの下に一時ビルドワークスペースを登録します |
| `omnitron runtime update discard <directory>` | 不要になった登録済みの一時ビルドワークスペースを解放して削除します |

`omnitron --json runtime update` の実行中に stderr へ改行区切りの進捗イベントを出力するには、`OMNITRON_UPDATE_PROGRESS=1` を設定します。クリーンな Omnitron チェックアウトで開発スコープに変更がない場合、`pnpm exec xec update local-auto --status` で現在のレシートを検査し、`pnpm exec xec update local-auto --commit <SHA> [--dry-run]` で次の適格なコミットを `local-sync` 経由でプレビューまたは適用します。

ローカル更新中の進捗を確認するには、`omnitron runtime update status` を実行します。エージェントは、デーモンが停止している間や候補が利用できない間でも、`omnitron --json runtime update status --journal` を使用してレシートを読み取ることができます。`receipt.phaseEnteredAt` には、アップデータが各フェーズに最初に入った時刻が記録されます。検証済みの実行可能パスを取得するには、`omnitron --json runtime update status <digest>` をリクエストしてください。

更新を準備するには、クリーンな Omnitron チェックアウトから Xec を実行します。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

適用する前に、返されたスコープ、準備条件、および復旧上の制限を確認してください。`pnpm exec xec update local-sync --review <digest>` は移行を実行し、一覧にあるアプリケーションを再起動する場合があります。応答が中断された後は `pnpm exec xec update local-sync --status` で確認し、不確実な操作を繰り返さないでください。候補がすでにレビュー済みの状態で稼働している場合は、`pnpm exec xec update local-sync --review <digest> --reconcile` を使用します。復元には `pnpm exec xec update local-sync --review <digest> --rollback` を使用します。キャッシュディレクトリは現在のユーザー専用の非公開ディレクトリである必要があります。Xec は同じコミットとネイティブ Node プロデューサに対して検証済みランタイムを再利用します。チェックアウトが変更された場合は新しい準備が必要です。開発チェックアウトでは、その正確なコミット、プラットフォーム、アーキテクチャ、および Node バージョンに対応する完了済みのローカルリリースビルドも検出します。バイト列は、再ビルド、アーカイブコピー、または CI リクエストを行うことなく、使用前にローカルで検証されます。選択された無効なアーティファクトは、別のビルドへ暗黙的にフォールバックするのではなく検証に失敗します。なお、準備（prepare）ではランタイムは有効化されません。

**Omnitron 0.4.13 以降:** ホスト側の準備処理では、検証済みターゲットのプロセスローカルなファイルシステム証明が保持されます。再利用時には、同じ内容を再度読み込むことなく、各エントリの識別子、パーミッション、所有権、および変更時刻が確認されます。ファイル、リンク、またはマニフェストが変更されると、その証明は無効になります。古いバイト列を復元しても証明を復活させることはできません。新しいプロセスや別のコピーは独立して検証を行います。シリアライズされたパスと SHA-256 だけで検証のスキップが許可されることはありません。

パッケージングでは、最大 4 つの独立したパッケージをまとめてコピーします。インストールでは、最大 16 個の通常ファイルをまとめてフラッシュし、その配下のすべてのエントリの後にディレクトリをフラッシュします。各フェーズは、失敗を返す前に受け付けた I/O の完了を待機し、インストールは検証と永続化が成功した後にのみ公開されます。これらの上限により、バックアップ、ライブ状態、またはロールバックのアドミッションを変更することなく直列処理を削減できます。

`1ffcb13c` を含む Omnitron リポジトリビルドでは、シールされたランタイムがインストールされるとすぐに `local-stage` がインストールレシートを返します。`local-sync` はレビュー用に準備された計画を返します。一時ビルドディレクトリは別のプロセスが回収します。クリーンアップを検査する際は、同じ `OMNITRON_DEV_CACHE` を維持してください。

登録された各ワークスペース、最後の削除試行、およびエラーを確認するには、`pnpm exec xec update local-cleanup --status` を実行します。中断後に再開するには、`pnpm exec xec update local-cleanup` を実行します。ワーカーは削除前にディレクトリの識別子とビルドロックを確認します。インストール済みランタイムおよび更新レシートは、クリーンアップ中も引き続き利用できます。

準備処理は実行中の処理に対して読み取り専用です。その計画には、更新の適用によってキャンセルされ得るローカル所有の正確なバックアップ試行が明記されます。復元、結果不明の操作、およびローカル所有権が確認されていない操作は引き続きアドミッションをブロックします。これらがキャンセル成功として扱われることはありません。

準備されたアプリケーションのヘルス状態は、最終検証まで受け入れの最低基準（フロア）として維持されます。`apply` 時、アドミッションやプロセス変更の前に悪化したヘルス状態は拒否され、レビュー済みの計画がより弱いベースラインに置き換えられることはありません。改善のみの場合はダイジェストが維持されます。アプリケーション世代、設定、ロール、インフラストラクチャなどのその他の変更には、引き続き既存のチェックが必要です。これによりワーカーローテーションが以前の計画と互換になるわけではありません。詳細は[実装および有効化の境界](./backend-handoff.md#choose-the-update-mechanism)を参照してください。

プライベートな再起動スナップショットは完全な整合性ダイジェストを保持します。再起動インテントの比較ではプロジェクトの `loadedAt` タイムスタンプのみが除外されるため、同一の定義を再読み込みしても計画は無効化されません。設定、起動順序、環境、リリース選択、およびオーナー／インベントリ識別子は引き続きバインドされたままです。

最終受け入れでは、ロール、アプリケーション、ヘルス状態、ソース監視、保持された起動定義、Console、およびネイティブコンテナを単一の 15 分間の期限内で観測します。明示的に保留中の起動またはレディネス観測は、その期限内に完了することができます。インテントの変更や外部所有権が検出された場合は即座に拒否されます。読み取りの欠損や観測の期限切れが発生した場合は、健全である可能性のある候補を自動的に退役させることなく `recovery-required` を記録します。レシートを検査して完全な稼働状態をリコンサイルするか、復旧をリクエストしてください。どちらの操作も不確実な起動を繰り返すことはありません。

`af43c7e3` を含むビルドの CLI は、期限切れとなった予算を `details.timeoutMs` に報告します。サブシステムが保留中の観測を提供した場合、`details.lastObservation` によりそのステージ、理由、および報告された PID が識別されます。オフラインで更新を検査する際、同じ理由が `receipt.error` にも表示されます。`console` 観測は保留中の Console 公開を識別でき、`applications` 観測は新しいプロセス世代を待機しているアプリケーション名を特定できます。

レビュー済みダイジェストを適用すると、まず `draining` が記録されます。`d52ccdde` を含むビルドでは、`consolePublication` を持つ計画は、現在の Console とアプリケーションが稼働している間に新しい nginx コンテナを割り当てます。そのネイティブ ID、ポート、設定、およびマウントされたビルドは計画と一致している必要があります。レシートの `consoleAllocation.target` には、割り当ての開始時刻と終了時刻が記録されます。古い Console がアドレスを解放すると、コントローラーはその同じコンテナを起動し、HTTP 経由でビルドスタンプを読み取ります。失われた Docker 応答は、記録された ID と照合してリコンサイルされます。

`d52ccdde` を実行している macOS インスタンスでは、元の nginx コンテナが依然として Console の名前とポートを所有したまま、launchd がサービスの停止を完了する場合があります。その場合、更新は `The canonical Console belongs to another allocation` を報告し、アプリケーションの起動を保留します。このビルドでは、同じエラーが復旧をブロックすることもあります。オペレーター支援による復旧をスケジュールする前に、`plan.consolePublication.containerId` 内の元の ID、割り当てレシート、および HTTP 経由で提供されているビルドを検査してください。稼働中の識別子が確立されるまで、既存のコンテナとその設定を保持してください。

`d1068168` でビルドされたコーディネーターは、スーパービジョン下のシャットダウン後にどのコンテナが公開名を保持しているかを検証します。選択されたコントローラーを起動する前に、レビュー済みの先行コンテナを完全な Docker ID で解放します。Docker が応答を失った場合、復旧処理は同じ退役レシートを使用してその ID を観測します。公開名に別のコンテナが存在する場合は操作がブロックされます。準備完了済みの割り当てを再確認しても、最初に準備完了となった時刻は保持されます。

アドミッション時、コントローラーは新しいバックアップを一時停止し、計画に記載されている未完了の試行をキャンセルできます。すでに完了した試行は再実行せずに観測されます。その後、コントローラーはいずれのプロセスも停止する前に、新しい復旧証明書と変更されていない再起動インテントを要求します。新しいバックアップ試行またはアクティブリビジョンの変更があった場合は、新しいレビューが必要です。稼働中のコントローラーは、このアドミッション契約に対して `runtimeRestartAdmissionProtocol: 1` をアドバタイズします。

この一時停止はバックエンドの置き換えを跨いで維持されます。新しいコントローラーは、スケジュールを復元してバックアップ効果を受け入れる前に、同じネイティブ更新レシートを読み取ります。CLI 応答が失われた場合でも、`accepted`、`rolled-back`、または `aborted` が永続化された後に保存されたスケジュールが再開されます。保留中、単一のスコープ付きオブザーバーが 1 秒後にレシートを再確認します。オブザーバーが不明なバックアップクレームを消去したり、オペレーターのスケジュールを書き換えたりすることはありません。`omnitron backup schedules` は一時停止を報告し、その JSON の `admission` フィールドには更新ダイジェスト／フェーズ、または証拠が欠落しているか無効な場合は `unconfirmed` の理由が含まれます。

シャットダウン前にアドミッションが失敗した場合、更新は自身の一時停止を解放して `aborted` を記録し、アプリケーションはロールバック再起動なしで継続します。解放の確認応答が失われた場合、レシートには `draining` が残ります。そのフェーズを復旧しても、アプリケーションを停止または復元することなく、同じ計画のアドミッションのみを解放します。`omnitron backend status` は引き続きすべてのアクティビティと復旧ブロッカーを報告します。

すべてのスタックに正確な保存済みインフラストラクチャ保持レビューがすでにある場合を除き、ロールバックバックエンドもレビュー済みスタック起動をサポートしている必要があります。新しい候補をインストールしても、以前のランタイムにこの機能は追加されません。古いインストールの場合は、まず `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` でバックエンドのみの移行を確認してください。その移行をレビューして有効化した後、再度 `local-sync` を準備します。バックエンドのみのステップではオーナーとアプリケーションが保持され、後続のローカル計画でそれらの再起動をカバーし、オーナーのロールバック用にアップグレード済みバックエンドを保持します。スコープと復旧契約については[バックエンドハンドオフ](./backend-handoff.md)を参照してください。

プログラムによる検証機能は、`@omnitron-dev/omnitron/runtime-artifact` から `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest`、または `runtimeDigestRecord` をインポートします。`inspectRuntimeArtifact` は、検証済みのファイルシステムスナップショット（`RuntimeArtifact`）に対する `assertUnchanged()` チェックを返します。スナップショットが変更されると証明は無効になり、実行や有効化のための永続的な認可とはなりません。

## デプロイを追跡する {#trace-a-deployment}

**Projects → Deployments** を開き、対象のスタックを選択します。リリース ID と受信側を、追跡中の操作と照合します。転送が完了しただけでは配信が確認されたにすぎません。ウィンドウを閉じる前に、各世代の起動状態とヘルスを確認してください。

| ステージ | コマンドと証跡 |
| --- | --- |
| ビルド | `omnitron release plan-build <project> <stack>` は、選択した発行元および固定されたプロジェクトとフレームワークのコミットに対する Pipeline 定義を書き出します。保存する前に出力ファイルを確認してください。 |
| 検査 | `omnitron pipeline show <id>` は、環境変数の値を含め、保存済みの定義を読み取ります。出力は非公開に保ってください。実行状況の確認には `omnitron pipeline status <runId>` を使用します。 |
| リカバリコピーの検証 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` は、登録済みノード上の停止した PostgreSQL および MinIO のコピーを検証します。 |
| マイグレーションのリハーサル | `omnitron stack prepare-rehearsal <project> <stack> <release>` は、物理検証の実行結果を使用します。続いて `omnitron stack rehearse-migrations <project> <stack> <release>` により、確認済みのアプリレジストリがそのプライベートコピー上で実行されます。 |
| 書き込み後の切り戻しテスト | `omnitron stack plan-recovery <project> <stack> <release>` は、切り戻し先リリース、プローブコミット、および QA ノードに紐づく定義を生成します。その QA ステップでは、固定された検証ツールと入力を使用して `omnitron pipeline qualify-recovery` が実行されます。 |
| 受け入れ確認 | `omnitron stack check-release <project> <stack> <release>` は、ターゲットがこのリリースを受け入れられるかどうかを報告します。何かを停止する前に、ブロッカー要因を確認してください。 |

### 失われた応答を回復する {#recover-a-lost-reply}

まず、`omnitron pipeline reconcile <runId>` で元の実行を検査します。リコンシリエーションは受領証（レシート）を読み取ります。応答が欠落しているだけでは、受信側がすでに処理を実行したかどうかを判断できません。

- 選択したリリースについて、`omnitron stack confirm-start <project> <stack>` で**実行中の世代を確認します**。元の `--release`、`--manifest` ダイジェスト、および `--node-id` を指定します。これにより、別のコピーを起動せずに実行中のアプリケーションが確認されます。
- 完全停止の場合は、`omnitron stack confirm-stop <project> <stack>` で**元の操作を確認します**。`--operation`、`--source-node`、および `--source-host` を、確認済みの停止操作と一致させてください。
- 中断されたローカル更新については、`omnitron runtime update resume-apps <digest> <project> <stack>` で、前提条件の失敗後にスキップされたアプリケーションをプレビューできます。`--review` を指定する前に、提示された一覧を確認してください。

### 中断されたインストールを検査する {#inspect-an-interrupted-installation}

中断されたパッシブステージについては、適格な検査者とともに `omnitron fleet rollout inspect-stage-fence <node>` を使用します。対応する Linux 管理者コマンドは `omnitron service inspect-stage-fence` です。`omnitron fleet rollout recover-stage-fence` またはそのローカル版である `omnitron service recover-stage-fence` を使用する前に、観測結果を保持し、ホストおよび再起動の証跡を確認してください。

`omnitron service recover-installation` は、停止したインストーラーとそのリースを確認します。登録済みインスタンス上の確認済みのリースのみを失効させてください。内部ステップである `omnitron fleet retain-bundles` は管理対象ワークフローに属します。その受領証は実行記録とともに保管してください。

## デーモンライフサイクル {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

デーモンをバックグラウンドで起動します。現在の作業ディレクトリまたはその上位ディレクトリにある `omnitron.config.ts` を自動検出します。

| オプション | 効果 |
| --- | --- |
| `-c, --config <path>` | `omnitron.config.ts` への明示的なパス |
| `-p, --project <name>` | 初期プロジェクト名（デフォルト: カレント作業ディレクトリから自動検出） |
| `-f, --foreground` | 端末またはスーパーバイザに接続された状態でデーモンを実行 |
| `--no-infra` | Docker インフラストラクチャのプロビジョニングをスキップ |
| `--no-watch` | デーモン全体でファイル監視を無効化 |
| `--master` | 初回実行時: クラスター内の master として構成 |
| `--slave [host:port]` | 初回実行時: slave として構成（master のアドレス指定は任意） |
| `--webapp` / `--no-webapp` | コンソール UI の自動起動を切り替え |

フォアグラウンド起動では、CLI の終了ハンドラーではなくデーモンライフサイクルに制御が渡されます。プロセスは初期化後も RPC の提供を継続し、シャットダウンは Titan が処理します。デーモンがすでに実行中の場合、別の `up --foreground` を実行するとその状態が報告され、2 つ目のコントローラーを起動せずに終了します。

### `omnitron down` {#omnitron-down}

デーモンを停止します。このスタンドアロンインストールが所有するすべての管理対象プロジェクト、スタック、およびインフラストラクチャコンテナを正常に停止します。グローバルの `--json` に対応しており、シャットダウンに失敗した場合やデーモンに接続できない場合は 0 以外の終了コードで終了します。

### `omnitron release preflight` {#omnitron-release-preflight}

ビルドツールの利用可否、構成済みのビルダー容量、実行中およびキュー内のジョブ、ならびに共有ストアへの公開のサポート状況を検査します。CI やパイプラインゲート向けに `--json` に対応しています。

### `omnitron release builds [project]` {#omnitron-release-builds}

コントローラーのビルドジョブを一覧表示します。登録済みの特定の `[project]` に絞り込むこともできます。エージェントや CI クライアント向けに `--json` に対応しています。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

ID を指定して単一のビルドジョブを、ゲート、進捗、および最後のエラーを含めて読み取ります。ジョブが完了するまでフェーズの遷移を監視するには `--follow` を渡します。`--json` に対応しています。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

他のプロジェクトが保持するスロットに影響を与えることなく、ID を指定してキュー内または実行中のビルドジョブを 1 件キャンセルします。`--json` に対応しています。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

コンソールのデプロイダイアログと同じ読み取り専用メソッドを使用して、ローカルまたはリモートスタックに対するデプロイ受け入れ判定を読み取ります。`--json` に対応しており、拒否された場合は 0 以外の終了コードで終了します。

| オプション | 効果 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: 同一のオーナーおよび保持されたコンテナ上でのアプリケーション再起動を確認 |
| `--prepared <digest>` | 準備済みの厳密な置換ソースを再確認 |
| `--recovery-release <id>` | マイグレーション後のスキーマでの書き込みに対して適格とされた切り戻し先リリースを確認 |
| `--recovery-run <uuid>` | リカバリリリースのネイティブ適格性確認実行 ID |
| `--recovery-probe <commit>` | 適格とされたアプリケーションリカバリプローブの完全な Git コミット |
| `--first-write` | 追加的マイグレーションに対する監視対象アプリケーションおよび初回書き込みの受け入れを検査 |
| `--verify-run <uuid>` | 初回書き込みの検査中にネイティブのクローズ済み物理コピーを再読み取り |

### `omnitron ping` {#omnitron-ping}

デーモンがソケット上で応答するかどうかをプローブします。終了コード `0` は到達可能、0 以外の終了コードはデーモンが停止しているか到達不能であることを意味します。`--json` に対応しています。

### `omnitron kill` {#omnitron-kill}

`omnitron down` が応答しない場合に、ローカルのデーモンプロセスを強制終了します。アプリケーションのグレースフルなドレインは実行されないため、その後で実行中のプロセスとオーナーの受領証を確認してください。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

プラットフォームのプロセスをオペレーティングシステムに登録します。レジデントモードでは、独立したガーディアンがバックエンドを監視する間、オーナーがアプリケーションの実行を維持します。結合モードでは、デーモンがアプリケーションプロセスも所有するため、デーモンの障害によってアプリケーションが中断される可能性があります。OS による監視とアプリケーションの監視は、それぞれ異なる責務を持ちます。

| コマンド | 効果 |
| --- | --- |
| `omnitron service install` | OS による監視を登録します。レジデントモードではバックエンドとオーナーが停止している必要があります |
| `omnitron service install --prepare` | プロセスを停止せずに、独立したオーナーおよびバックエンドのサービス定義を準備します |
| `omnitron service install --prepare --owner-runtime <sha256>` | 選択したガーディアンおよびバックエンドとは別に、インストール済みのオーナーバージョンを準備します |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 専用の Linux サービスアカウントが、検証済みの監視レコードを公開し、以前のレコードを保持します。 |
| `omnitron service system-pair <action>` | ホスト管理者が専用の systemd ペアを確認、インストール、または起動します。インストールと起動には正確なレビュー記録が必要です。 |
| `omnitron service uninstall` | 監視対象のデーモンを停止し、サービスを削除します |
| `omnitron service status` | OS が監視中であるかどうか、および OS が報告している状態を確認します |

準備処理では、デフォルトで両方のロールが選択されたシールドランタイムに設定されます。`--owner-runtime` は、すでにインストールされ検証済みの別のオーナーを完全な SHA-256 ハッシュで選択します。そのネイティブ実行可能ファイルおよび宣言されたケイパビリティは、選択されたバックエンドの要件を満たしている必要があります。確認済みのシャットダウン後、同じオーナーハッシュ、選択されたバックエンドハッシュ、およびサービススコープでインストールを実行してください。別のインストール済みロールを確認するには、停止中に `service install --prepare` を再度実行します。保存されたプランは、引き続き同じインスタンス、実行ディレクトリ、スコープ、およびネイティブサービスに属している必要があり、現在のシェルには存在しないシークレットを含め、検証済みのプライベート環境はそのまま保持されます。保存されたレコードが無効な場合、準備処理は拒否されます。インストールでは、ランタイム操作ロックの下で厳格なロール一致が維持され、プロセスの停止とネイティブサービスの静止状態が求められます。PID が存在しないだけでは不十分です。サービスの停止、フォールバックの選択、または古いオーナーのケイパビリティの自動アップグレードは行われません。バックエンドのみの更新では `backend upgrade` を使用し、現在のオーナーが維持されます。

| プラットフォーム | スコープ (`--scope user\|system`) | 書き込まれる内容 |
| --- | --- | --- |
| macOS | `user`（master のデフォルト） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（レジデントモードでは + `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（レジデントモードでは + `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（レジデントモードでは + `omnitron-owner.service`） |
| Linux | `system`（slave のデフォルト） | `/etc/systemd/system/omnitron-daemon.service`（レジデントモードでは + `omnitron-owner.service`） |

**再起動はクラッシュ時のみ行われる**ため、`up` と `down` の意味はそのまま維持されます。正常な `omnitron down` は終了コード 0 で終了し、停止したままになります。一方、クラッシュや `SIGKILL` は異常終了となり、再起動されます（launchd では `KeepAlive={SuccessfulExit:false}`、systemd では `Restart=on-failure`）。サービスをインストールしても、`down` が使えなくなるわけではありません。

結合モードでは、スーパーバイザは `omnitron up` がフォークするのと同じ `daemon-entry.js` を実行します（2 つのランチャーから 1 つのデーモンコードパスを実行する構成です）。また、そのエントリポイントは単一インスタンス用の PID ガードを保持しているため、両者が同時にバインドされることはありません。

## 開発用 SDK {#development-sdk}

Omnitron 0.4.9 以降、ソースアプリケーションを起動または再起動すると、起動前に既存の esbuild コンテキストがリフレッシュされます。アプリケーションのソースファイルが変更されていなくても、修復されたパッケージインストールは再度解決されます。CLI と RPC はオンラインが確認されたアプリケーションに対してのみ成功を報告します。再試行する前に、失敗した起動または進行中の起動を確認してください。

| コマンド | 結果 |
| --- | --- |
| `omnitron sdk init` | コンシューマーワークスペースの pnpm フックと配布ロックファイルを準備します |
| `omnitron sdk dev [checkout]` | ローカル SDK を選択して監視します。`--stack <name>` は監視対象のローカルアプリケーションのリフレッシュを有効にし、`--reuse-only <digest>` は再ビルドせずに検証済みのビルドを再利用します |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK をビルドし、レビュー済みのインフラストラクチャ上で停止状態のローカル作業ツリーを起動して監視を継続します。単発実行するには `--no-watch` を追加します。 |
| `omnitron sdk status [--stack <name>]` | インポートを検証し、アクティブなソースを表示します。スタックを指定した場合は、その SDK 出力および現在のオーナー世代を記録されたリフレッシュレシートと比較します。グローバルオプション `--json` をサポートします。 |
| `omnitron sdk prepare [checkout] --check` | 次の開発用選択にリカバリスナップショットが必要かどうかを確認します。コンシューマーがサービス提供中のまま保持するには `--check` を省略します。 |
| `omnitron sdk reconcile --stack <name> --check` | 記録された SDK 起動をオーナーと照合して検査します。承認された起動を確定するには `--check` を省略します。 |
| `omnitron sdk adopt --stack <name> --check` | コンシューマーが停止した状態で現在のファイルをレビューします。`--review <digest>` はレビュー済みの状態を受け入れ、以前の不確定な試行を履歴に保持します。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 明示的なロールバックアーティファクトを伴う、レビュー済みの凍結レジストリ SDK トランジションを復元または準備します |
| `omnitron sdk vendored` | コミットされた SDK アーカイブを復元し、ロックファイルの整合性、インストールされたファイル、および推移的パッケージを検証します |
| `omnitron sdk recover [--stack <name>]` | 再ビルドやインストールを行わずに、保持されている SDK バイトと依存関係バインディングを復元します |

各コマンドは `--project-dir <path>` を受け付けます。開発者の選択はマシンローカルです。ウォッチャーは `sdk dev` のフォアグラウンドで実行されるため、選択を保存してもバックグラウンドウォッチャーは作成されません。そのコマンドを実行したままにするか、終了後に再開してください。

`recover` には、ファイル所有権が検証された保持済みトランジションと、停止されたソースアプリケーションが必要です。`--stack` を指定すると、指定したローカルスタックもチェックします。中断されたビルドまたはインストールの前に所有権が記録されていなかった出力や、無関係な編集の上書きは拒否されます。リカバリはバイトとバインディングを復元しますが、アプリケーションの再起動や準備完了の保証は行いません。作業を再開する前に `sdk status` とレビュー済みのスタック状態を確認してください。

Omnitron 0.4.9 以降、`sdk status` は現在の Turbo ビルド入力、ネイティブ Node プロデューサー、および出力ダイジェストも検証します。これらが保存されたビルドチェックポイントと一致する場合にのみ、最新のビルドとして報告します。ソースや依存関係の変更、不完全なビルド、または古いチェックポイントがある場合は `sdk dev` による再ビルドが必要です。検査コマンドがインストール、ビルド、またはアプリケーションの再起動を行うことはありません。

SDK の監視にはファイルシステム監視用の Xec Loader が使用されます。Omnitron 0.4.9 以降、監視対象のディレクトリと共有ファイルは Turbo タスクグラフに従い、変更にビルドが必要かどうかは Turbo の入力によって決定されます。ジェネレーターや共有設定を含め、ビルド入力は Turbo で宣言してください。サポートされていない、または境界のない監視ルートは明示的なエラーを発生させます。アトミック保存は検出され、変更は結合され、ビルド中に行われた編集はその後に処理されます。生成された出力やインストールされた依存関係によって再ビルドループが引き起こされることはありません。キャンセルするとウォッチャーが閉じられ、アクティブなビルドが完了するまで待機します。
[ローカル SDK 開発とレジストリデプロイメント](./releases.md#local-sdk-development-and-registry-deployments)を参照してください。

## プロジェクト管理 {#project-management}

*プロジェクト*とは、複数の名前付きスタックを持つ 1 つのリポジトリのことです。リポジトリを一度登録すると、サブディレクトリの設定がそのオーナーにスタックを提供します。構成と安全な統合については[プロジェクトとスタック](./projects.md)を参照してください。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | リポジトリを一度登録します |
| `omnitron project configuration list <project>` | 所有している設定ソースを一覧表示します |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | すべてのソーススタックをインポートします。オプションの `--registration` で以前の名前空間を保持します |
| `omnitron project configuration detach <project> <name>` | アプリケーションを再起動せずに、インポートされたソースをスタンドアロン登録として復元します |
| `omnitron project topology`（任意のプロジェクト、`--stack <name>`） | 設定された依存関係とカバレッジ警告を表示します。グローバルオプション `--json` をサポートします |
| `omnitron project list`（エイリアス `proj list`） | 登録済みプロジェクトを一覧表示します |
| `omnitron project remove <name>` | 登録を解除します（ファイルは削除しません） |
| `omnitron project scan` | アプリのブートストラップをスキャンし、そのインフラストラクチャ要件を報告します |

エイリアス: `omnitron proj` は `omnitron project` と同じように動作します。

## スタック管理 {#stack-management}

*スタック*（stack）とは、プロジェクト内の名前付き環境（典型的な値は `dev`、`staging`、`prod`）です。スタックは、デプロイメントとインフラストラクチャの範囲をプロジェクトのアプリの一部に限定します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（エイリアス `stacks list`） | すべてのプロジェクトにわたる全スタック（`-p, --project` で絞り込み） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 新しいスタックを作成します（`-t, --type local\|remote\|cluster`、デフォルト `local`、`-a, --apps` はカンマ区切りのアプリ名または `all`、デフォルト `all`） |
| `omnitron stack delete <project> <stack>` | スタックを削除します |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | スタック内のアプリごとのステータス（および任意のリモートデプロイメント確認待機） |
| `omnitron stack progress <project> [stack]` | スタック、ノード、アプリごとの最新のリモート転送観測結果（操作 ID および該当するリリース ID を含む） |
| `omnitron stack diagnose <project> <stack>` | 起動前の読み取り専用の前提条件チェックと予定されている変更の確認 |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | 管理者による[保持されたコンテナの観測結果](#revalidate-local)のプレビューまたは確認。アプリケーションの停止・実行状態は検出時のまま維持されます。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | 保持されたコンテナを持つ実行中のローカル作業ツリースタックに対する、管理者による[ローカルゲートウェイのLua再読み込み](#reload-local-gateway)のプレビューまたは確認（`--revalidate` は Docker 再起動後に確認を行います）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [コールドスタート後にアプリを起動せずにローカルゲートウェイの変更を確認できます。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 設定済みストアから不足しているリリースを取得し、ターゲットの受け入れ可否を確認したうえで、ローカルまたはリモートスタックにアーカイブをステージングします |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | スタックを起動します。明示的なリリース指定は永続的なローカル選択となり、以降の起動でも再利用されます。 |
| `omnitron stack start <project> <stack> --working-tree` | 停止中のローカルスタックを登録済みソースから起動し、リリース選択をクリアします。リリース専用スタックではこのオプションは拒否されます。 |
| `omnitron stack resume <project> <stack>` | 確認済みクラスター停止内のノードで保持されているリリースを再開します。部分的な結果や未確認の結果はゼロ以外の終了コードで終了します。`--json` 出力で各ノードを確認してください。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | `--dry-run` で各ターゲットを検査します。デフォルトではアプリケーションとコンテナを停止し、ボリュームを保持します。`--keep-infrastructure` を指定すると、コンテナと所有権を保持したままアプリケーションを停止します。実行時には同じモードとダイジェストを使用してください。 |
| `omnitron stack runtime <project> <stack>` | ランタイムの詳細（コンテナ、ポート）を表示します |

アプリケーションのみのメンテナンス停止では、自動的なアプリケーション再開も無効化され、選択されているリリースが保持されます。バックエンドやオーナーが再起動しても自動的には再起動されません。明示的に `stack start` を使用してください。どちらの停止モードも、同じ権限、レビュー、実行フェンス、およびノードごとのレシートを共有します。保持を確定できないレガシーなリモートノードでは、破壊的なフォールバックを受け取る代わりに準備処理がブロックされます。[確認済みスタック停止](./projects.md#confirmed-stack-stops)を参照してください。

### ローカル Docker の再起動後 {#revalidate-local}

同じコンテナが再び正常（healthy）になったものの観測された世代（generation）が変化した場合、管理者は実行中のバックエンド上で証拠をレビューできます。これには、自身のインフラストラクチャを所有する登録済みローカルスタック、保持された割り当て、および既存の保持起動承認が必要です。

```bash
omnitron --json stack revalidate sample dev
```

プレビュー内のプロジェクト、スタック、コンテナ ID、および変更内容を比較します。確認するかどうかを決める前に `data.launch` を検査してください。

| 変更内容 | `data.launch` | 確認時の動作 |
| --- | --- | --- |
| 承認が引き続き一致している | `unchanged` | 保存されている起動承認が最新のまま維持されます。 |
| ネイティブの観測結果のみが異なる | `renew` | Omnitron はその観測結果を使用して承認を更新します。 |
| 新しい証拠から前回の起動を再現できない | `separate-review-required` | 監視システムが新しい観測結果を受け取ります。保存されている起動承認は変更されません。 |

起動に個別のレビューが必要な場合は、`omnitron stack start sample dev --infrastructure preserve --dry-run` で検査してください。

確認するには、正確な `data.digest` を `omnitron stack revalidate sample dev --review <digest>` に渡します。これによりコンテナが再度検査されます。コンテナが置き換えられている場合や、オーナー、設定、Ingress バインディングが変更されている場合は確認がブロックされます。いずれの手順でも、アプリケーションの起動、コンテナのプロビジョニング、リリースの選択、マイグレーションの実行は行われません。

### ローカルゲートウェイの Lua モジュールを再読み込みする {#reload-local-gateway}

保持されたゲートウェイコンテナを持つ、実行中かつ独立して所有されたローカル作業ツリースタック上では、管理者は異なる 2 つの 40 文字の Git コミット間で変更された単一の既存 `lua/*.lua` ファイル（モード `0644`）を、アプリケーションを停止したりコンテナを置き換えたりすることなくレビューおよび再読み込みできます。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

プレビューはローカルの Git オブジェクトから両方のコミットを読み取り、HEAD、Git インデックス、およびマウントされているライブファイルが `--to` と一致することを検証し、4 つの読み取り専用ゲートウェイマウント（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`）を検証したうえで、`operation: "reload"`（または、以前に確認された再読み込みがモニターとの調整のみを待っている場合は `"adopt"`）と 64 文字の SHA-256 `digest` を返します。`--review <digest>` で確認します：

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

再読み込みは OpenResty 設定をテストし、`~/.omnitron/gateway-reloads/<container-id>/checkout.json` の下にプライベートのインテントレシートを記録し、`HUP` シグナルを 1 回送信し、同じマスター配下でワーカーが置き換わるのを待機して、`launch` が `renew` の場合にのみ保存されている起動承認を更新します。確認中に RPC の確認応答が失われた場合、CLI は `outcome: "unknown"` とともにゼロ以外の終了コードで終了し、自動リトライは行いません。次のアクションを取る前に、スタックとプレビューを再度確認してください。

無効化されたローカルスタックでは、`--keep-infrastructure` で完了した有効な停止操作の UUID を `--retained-stop <uuid>` に指定します。`--revalidate` は併用できません。保持した全コンテナの ID と起動時刻、Lua のハッシュを確認します。同じコミットと停止 UUID を使い、`--review <digest>` を追加して確定します。アプリは停止したままです。ゲートウェイの処理記録は SDK やデータベースの移行を許可しません。

### インフラストラクチャを保持したまま再起動する {#restart-with-preserved-infrastructure}

保持されているリリースの場合、実行前に保持起動（preservation start）を検査します：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

レビュー済み停止のあと、返されたダイジェストを使用してその正確な起動を実行します：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保持起動は、リリースの受け入れ可否とネイティブインフラストラクチャの証拠を再確認します。プロビジョニング、セットアップ、マイグレーション、静的アップロード、環境プロビジョニングはスキップされ、不一致がある場合は起動が拒否されます。ランタイムやインストールパスの変更により以前のダイジェストが無効になり、新たなレビューが必要になる場合があります。

`stack stop --keep-infrastructure` は永続的に保持ポリシーを選択します。通常の起動や自動起動によって、これが暗黙のうちに調整（reconciliation）へ置き換えられることはありません。明示的な `--infrastructure reconcile` は、別途レビューされるプロビジョニング、セットアップ、およびマイグレーション操作です。責任境界については[インフラストラクチャの所有権](./infrastructure.md#infrastructure-ownership)を参照してください。

初回起動の前、または環境を変更したあと：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

同じレポートは Console の **Stacks → Diagnose** にも表示されます。JSON には `checkedAt`、`durationMs`、`status`、構造化された `checks`、および明示的な `deferred` カバレッジが含まれます。終了コード `0` は前提条件チェックに合格したことを意味し（予定されている作成やダウンロードを伴う場合もあります）、`1` はブロッカーが見つかったことを、`2` は証拠が不完全であるかリクエストが失敗したことを意味します。前提条件チェックに合格しても、データベースマイグレーションやアプリケーション起動の成功を保証するものではありません。プロビジョニングやマイグレーションは実行されません。

ローカル Docker チェックには、宣言されたコンテナの所有権、仕様の変更、ヘルス、イメージおよび名前付きボリュームの可用性、バインドマウント、ホストポートの競合が含まれます。リモートターゲットホストのチェックは明示的に不完全なままとなり、`infra inspect` と `node check` が補完的な証拠を提供します。プロジェクト設定はデーモンに読み込まれている設定が使用されるため、プロジェクト設定ファイルを編集したあとは再読み込みしてください。

### 停止したスタックをレビュー済みノードへ移動する {#move-a-stopped-stack}

| コマンド | 確立する内容 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 適格なビルドマシン上でポータブルなデプロイメント宣言をキャプチャします。 |
| `omnitron stack review-host-bindings <project> <stack>` | リリースと受け入れ先に対するパブリックなホスト設定とユニットダイジェストを読み取ります。 |
| `omnitron host-config attest <profile>` および `omnitron host-config receive <ticket>` | インストール済みのプライベート設定を証明（attest）し、Linux 受け入れ先での短命なパッシブインストールを認可します。 |
| `omnitron stack install-host-configs <project> <stack>` | 受け入れ先のチケットを使用して、レビュー済みのホスト設定をインストールします。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 標準入力から読み取ったソルト付きフィンガープリントを使用して、発行された Monero メインネットのサブアドレスをウォレットと照合します。 |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 停止したスタックのリリースと受け入れ先をレビューします。返されたダイジェストを `--review` に渡すと、その配置（placement）が記録されます（起動の確認は `stack confirm-start --journal-run <ids...>` で行います）。 |

配置決定によって移動先が特定されます。起動後はランタイムのヘルスとアプリケーションデータを確認してください。[リリースライフサイクル](./releases.md)

## アプリのライフサイクル {#app-lifecycle}

`omnitron watch` は 1 つのアプリケーションに対するソース観測を制御します。登録状態を確認するには `omnitron watch status <app>` を、プロセスの実行中に観測を一時停止するには `omnitron watch suspend <app>` を、今後の変更に向けてその登録を復元するには `omnitron watch resume <app> <receipt>` を使用してください。

これらのコマンドは `[app]` 引数を受け取ります。アプリを指定しない場合、管理対象の**すべて**のアプリに対して操作を実行します。

`start`、`stop`、および `restart` はテキスト出力のみを行い、アクションを開始する前に `--json` および `OMNITRON_OUTPUT=json` を拒否します。結果のアプリケーション状態を構造化して確認するには `omnitron list --json` を使用してください。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron start [app]` | 実行中のデーモンを通じて指定したアプリを起動します。フリート全体を対象とする起動では、停止中のデーモンも起動できます。 |
| `omnitron stop [app] [-f]` | 選択したアプリケーションを停止します。強制停止をリクエストするには `--force` を渡してください。 |
| `omnitron restart [app]` | 停止 + 起動 |
| `omnitron reload [app]` | 管理下の指定したアプリケーションを、子プロセスを 1 つずつ再読み込みします。クラシックアプリケーションは再起動されます。現在の一括コマンドは完全な再起動を実行します。 |

リクエストを 1 つのプロセスグループに限定するには、`omnitron start project/test/api` や `omnitron stop project/test/api` のような完全なアプリケーション名を使用します。既存のアプリケーションは、プロジェクトの再読み込み後を含め、登録済みの起動定義を使用します。2 つのスタックで共有されている短縮名の場合は、オペレーターが完全な名前を選択する必要があります。登録済みのハンドルが見つからない場合、`start` と `restart` は一致するプロジェクトおよびスタックからの宣言を受け入れます。名前付きの `start` がデーモンに到達できない場合、エラーで終了します。`omnitron up` でデーモンを起動すると、設定済みのスタックも起動できます。管理対象のすべてのアプリケーションを対象にするには `omnitron stop all` を使用します。これらの操作には応答可能なデーモンが必要です。デーモンが利用できないというメッセージが表示された場合や接続が切断された場合は、闇雲にリトライするのではなく、必ず `omnitron list --json` で観測されたアプリケーション状態を確認してください。デーモンを明示的にシャットダウンするには `omnitron down` を使用します。

名前付きの `stop` は現在のプロセスグループを制御しますが、有効なスタック内にアプリケーションの除外設定を**永続化しません**。その後のスタック起動やブートリカバリによって、そのアプリケーションが再び起動されることがあります。停止レシートの成功を、置き換え用のポートやワークロード ID が空いたまま維持される保証として使用しないでください。`stack stop` は**スタック全体**の永続的なインテントを記録するものであり、兄弟アプリが稼働し続ける中で 1 つのアプリケーションだけを除外するための代替手段ではありません。[スコープ付きオーナー契約](./backend-handoff.md#owner-compatibility)がより低レベルのフェンスを提供していますが、パブリックなアプリケーション単位のライフサイクルではまだその保証が公開されていません。

## 情報取得 {#information}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron list` (エイリアス `ls`) | アプリごとに1行、続けてトポロジプロセスごとに1行を表示します |
| `omnitron status` | デーモン全体の概要 (アプリ、稼働時間、リーダー、インフラ) を表示します |
| `omnitron config [--json]` | 解決済みのエコシステム設定を出力します |
| `omnitron init [--force]` | 現在のディレクトリにスターターを書き込みます。既存の設定を上書きするには確認または明示的な `--force` が必要です。 |
| `omnitron init --existing --check` | 既存のパッケージまたはワークスペースに対するフレームワーク宣言と設定をプレビューします。 |
| `omnitron init --existing` | 登録用の空のアプリケーションおよびスタック設定を書き込みます。 |

上書き確認プロンプトを Ctrl+C でキャンセルすると、既存の設定が保持され、終了ステータス `130` で終了します。非対話形式での置き換えには `--force` が必要です。Omnitron 0.4.15 以降では、`--automation`、`--database`、`--service` によって新しい[プロジェクトスターター](./projects.md#choose-a-project)の独立した機能を選択できます。既存のワークスペースについては、[登録ガイド](./projects.md#bring-an-existing-project)に従ってください。

**`omnitron list` の子行の読み方。** インデントされた各行はアプリのプロセストポロジの1エントリであり、そのうちの2つの列は単一の数値では表せない情報を示しています。

`instances > 1` を宣言するプールエントリは複数のプロセスを実行し、行にはそのうちの1つの PID が出力されるため、稼働中のワーカー数も `transform (worker) ×2` のように表示されます。その数がトポロジの宣言から乖離している場合は、黄色で `×1/2` と表示されます。`doctor` も同じ乖離を検出項目として報告します。

`RST` は、その行の再起動回数をカウントする対象がない場合、`0` ではなく `-` を表示します。スーパーバイザーは子プロセスごとに再起動回数を保持しますが、プールはスーパーバイザーの子ではないため、プール行については追跡されていないというのが正確な状態になります。`0` にしてしまうと、「一度も再起動していない」と「カウントされていない」の区別がつかなくなってしまいます。

`UPTIME` は、その行に PID が表示されているプロセスの稼働時間であり、アプリ全体の稼働時間ではありません。1週間稼働しているアプリ配下で1時間前に再起動した子プロセスは、1時間と表示されます。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

このコマンドは Console の **System** と同じ境界付きコレクターを使用します。名前付きノードには認証済みメッシュ経由でクエリが送信されます。JSON には対象、収集タイミング、完全性、および完全なスナップショットが含まれます。コレクターごとの失敗については `snapshot.unanswered` を確認してください。終了コード 1 は、読み取り値が利用不可、古い、または部分的であること、あるいはホストの時計が進みすぎていることを示します。その場合でも、JSON には成功したすべての測定値が含まれます。

スタックの起動も、その結果を JSON で公開します。`outcome: "confirmed"` となるには、スタックが実行中であり、報告されたすべてのアプリケーションがオンラインで、不足しているインフラやノードがないことが必要です。部分的な応答には影響を受けたリソースが含まれ、終了コード 1 が設定されます。トランスポートのタイムアウトが発生した場合、結果は未確認のままとなります。リクエストを再実行する前に、スタックとデプロイ履歴を確認してください。

## 監視 {#monitoring}

常駐モードでは、独立したオーナーサービスとバックエンドガーディアンサービスを使用します。準備、クラッシュ復旧、システムスコープ、およびオーナー障害の境界については、[バックエンドの置き換え](./backend-handoff.md#independent-os-supervision)を参照してください。

### `omnitron logs [app]` {#omnitron-logs-app}

ログを末尾から表示します。デーモン自身のログを読む場合は `[app]` を省略してください。

| オプション | 効果 |
| ------ | ------ |
| `-f, --follow` | 新しいエントリをストリーミング表示します |
| `-n, --lines <N>` | 末尾の N 件を表示します (デフォルト `50`) |
| `-l, --level <lvl>` | `trace`、`debug`、`info`、`warn`、`error`、`fatal` に対する最小重要度を指定します。完全一致させる場合は `unknown` またはアプリケーション定義のレベルを指定します。 |
| `-g, --grep <pattern>` | メッセージの正規表現でフィルタリングします |
| `--file` | ログファイルから読み取ります (デーモンがオフラインの場合は自動フォールバック) |
| `--node <name-or-id>` | 登録済みのリモートノード1台からレプリケートされたレコードを読み取ります。ローカルファイルにはフォールバックしません |

本番環境の診断には、完全なアプリケーションハンドルを使用してください：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` はレジストリを通じてノード名または一意の ID プレフィックスを解決し、Console と同じ `OmnitronLogs.streamLogs` コントラクトを使用します。`--node` と `--file` は同時に指定できません。ローカルマシンの場合は `--node` を省略してください。JSON 出力にはソースとノードが記録されます。結果が空であっても、リクエストが発生しなかったことの証明にはなりません。

### `omnitron monit` {#omnitron-monit}

プロセスごとのリアルタイムな状態、CPU、RSS メモリ、および再起動回数を表示する対話型ターミナルダッシュボードです。`q` を押すと終了します。`--json` は受け付けません。

### `omnitron health [app]` {#omnitron-health-app}

`titan-health` インジケーターに基づく、デーモンとアプリケーションの複合ヘルスレポートを表示します。デーモン全体のサマリーを表示する場合は `[app]` を省略してください。`--json` に対応しており、全体のステータスが degraded または unhealthy の場合はゼロ以外の終了コードで終了します。

### `omnitron metrics [app]` {#omnitron-metrics-app}

現在の CPU、メモリ、レイテンシ、RPC カウンター、およびメトリクスストレージの確認状態 (`storage.status`) のスナップショットを表示します。`--json` に対応しています。

| オプション | 効果 |
| --- | --- |
| `--local-postgres-waits` | ローカルのコントロールプレーン PostgreSQL プロファイルを使用して、集約された待機イベントとテーブルカウンターを検査します |

### `omnitron telemetry reset` {#telemetry-reset}

管理者は CLI または Console でメトリクスと運用ログを個別に消去できます。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理者は `--dry-run`（既定）で対象の履歴のサイズを確認できます。`--scope` には `metrics`、`logs`、`both` のいずれかを指定します。リセットすると、コントローラーの PostgreSQL にある全アプリの対象履歴が同期コピーも含めて完全に削除されます。監査記録、ファイル、リモートデータベースは保持されます。リセット後にキュー内の項目や新しい項目が表示されることがあります。

同じセッションと範囲で、2 分以内に `--review <uuid>` を使って一度だけ確定してください。応答が失われた場合は同じ範囲で `--receipt <uuid>` を使い、処理記録を確認します。リセットは繰り返さないでください。

### `omnitron health-check [app]` {#omnitron-health-check-app}

アプリケーションが報告するヘルス状態、宣言されたレディネス、および HTTP/TCP の可用性をチェックします。プロセスが稼働中であることや HTTP 200 が返ることは、失敗したアプリケーションチェックを上書きできません。アプリ名を指定しない場合、すべてのローカルアプリケーションと宣言されたスタックインフラが含まれます。

同じ構造化レポートを取得するには `omnitron --json health-check [app]` を使用してください。いずれかのチェックが degraded または unhealthy の場合、人間向け出力モードと JSON モードのどちらも終了ステータス 1 で終了します。JSON 出力には個別のチェックとその理由が保持されます。

### `omnitron discover` {#omnitron-discover}

`OmnitronDiscovery.scanAll` を通じてローカルの Docker コンテナおよび登録済み SSH ホストをスキャンし、レジストリでまだ追跡されていない Omnitron 管理下のプロセスやコンテナを検出します。既存のフリートを取り込む際に便利です。

## スケーリング {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

実行中のブートストラップアプリケーションで宣言されたプロセスプール1つのサイズを変更します。プロセス名は必須です。クラシックアプリケーションおよびシングルトンプロセスはサイズ変更できません。カウントは正の安全な整数である必要があります。固定プールでは、1 から設定された `maxInstances` (最大値が未設定の場合は宣言されたサイズ) までを指定できます。自動プールでは、宣言された初期サイズを最小値として維持し、設定された最大値、または省略時は初期サイズの4倍を上限とします。

この操作は、再起動されるまで実行時のメンバーシップを変更します。アプリケーション設定を書き換えることはなく、再起動すると宣言されたサイズに戻り、自動スケーリングも引き続き有効です。結果には選択したプールの観測数が報告されます。エージェント向けには、`omnitron --json scale <app> <count> --process <name>` がリクエスト内容、観測値、および `lifetime: "until-restart"` を返します。送信したリクエストがタイムアウトした場合や結果が不明な場合は、再試行する前にそのプールを検査してください。

オーナーは `processPoolResize@1` をアドバタイズしている必要があります。古いオーナーはアプリケーションを変更せずにリクエストを拒否します。バックエンドのみを更新しても、実行中のオーナーにこの機能は追加されません。

## 診断 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

インストール全体を一括で走査し、問題を特定する根拠と修復用コマンドを添えて報告します。

スキーマが失われたデーモンであっても RPC には問題なく応答してしまうため、デーモン経由ではなくデータベースを直接読み取ります。

**検査対象。** 各検出項目の `id` は発生元の領域名で始まるため、以下の表は出力で使われる一覧と一致しています：

| 領域 | 検査内容 |
| ---- | ---------------- |
| `daemon` | 応答の有無、応答速度、最近の再起動有無、メトリクス集約の稼働状況 |
| `app` | 管理対象アプリとそのサブプロセス、および宣言されたポートと実際に応答しているポートの整合性 |
| `disk` | インスタンスファイルシステムの空き容量、および Linux RAID や NVMe の健全性。[ストレージアラートの調査](./diagnostics.md#host-storage-health)も参照してください。 |
| `infra` | インフラコンテナ、そのヘルス状態、公開ポート、およびスタックから切り離されたコンテナ |
| `db` | 到達可能性、デーモンが必要とするテーブル、未適用マイグレーション、および単に大きいだけでなく肥大化しているテーブル |
| `build` | ビルド出力より新しいソース、一度もビルドされていないソース、および実行中のビルドより古いデーモン |
| `webapp` | Console が配信されているか、およびそのプロキシがデーモンに到達しているか |
| `logs` | その日のエラーの大半を1つのメッセージが占めていないか、特定のメッセージが突出せずに繰り返しが支配的になっていないか、行が重複保存されていないか、操作が無制限にリトライされていないか |
| `alerts` | 有効でありながら条件式が決して発火しないアラートルール |
| `metrics` | CPU やメモリの読み取り値がそもそも届いているか |
| `project` | デーモンからではなくファイルから読み取った、すべての登録済みプロジェクトの設定 |
| `auth` | 認証情報なしで応答する RPC メソッド、およびこのホストの外部からデーモンに到達可能かどうか |
| `doctor` | ギャップが見逃されないように、チェック自体が失敗したケース |

| オプション | 効果 |
| ------ | ------ |
| `--json` | 機械可読な出力 (下記参照) |

重要度 `error` の検出項目が1つでも存在する場合、終了コードは `1` になるため、CI ゲートとして利用できます。

**「問題が見つかりませんでした」の意味。** 実行できなかったチェックは、実行して問題が見つからなかったチェックとは別に報告されます：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

データベースに到達できなければ5つのチェックが実行不能になり、デーモンが応答しなければ7つのチェックが実行不能になります。このセクションがなければ、サイレントな欠落とクリーンな結果が同じように表示されてしまい、運用者を正反対の判断に導いてしまいます。

`--json` では、この同じ区別が2つのフィールドで表されます：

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

`ok` は「何も見つからなかった」を意味し、`complete` は「すべて検査した」を意味します。`ok` のみを参照するゲートでは、健全なインストール環境と未検査の環境を見分けることができません。

検出項目には `db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` などの安定した `id` が付与されます。`skipped` エントリには、そのチェックが報告するはずだった `id`、または複数の項目を報告するチェックの場合は `prefix.*` が記載されます。

`project.config-unloadable` は必要になる前に知っておくと役立つ項目です。デーモンは読み込めない設定に対してアプリなしで起動するのではなく起動自体を拒否するため、この検出項目はそのプロジェクトのディレクトリで `omnitron up` が失敗したときに通知される内容と同じものです。何時間も前に読み込んだ設定を保持しているデーモンは、その後にファイルが編集されたことを検知できないため、このチェックはデーモンに問い合わせるのではなくファイルを直接読み取ります。

### `omnitron inspect <app>` {#omnitron-inspect-app}

公開されているサービス、メモリの内訳、保留中のリクエストなど、アプリの詳細な診断情報を表示します。

| オプション | 効果 |
| ------ | ------ |
| `--graph` | メモリ/サービスの代わりにライブの DI 依存関係グラフを描画します |
| `--format <mermaid|dot|json>` | グラフ形式 (デフォルト `mermaid`) |
| `--focus <token>` | グラフを1つのトークンとその閉包に限定します |
| `--direction <ancestors|descendants|both>` | 閉包の方向 (デフォルト `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

管理対象アプリ上の RPC メソッドを呼び出します：

```bash
omnitron exec api users findById u_42
```

引数は JSON 形式に見える場合は JSON として解析され、それ以外の場合は文字列として扱われます。

### `omnitron env <app>` {#omnitron-env-app}

プロジェクト、スタック、およびアプリごとの上書き設定をマージした後の、アプリケーションの解決済み環境変数を表示します。シークレット値はデフォルトでマスクされます。`--json` に対応しています。

| オプション | 効果 |
| --- | --- |
| `--reveal` | シークレット値を平文で表示します (`admin` のみ。`OmnitronDaemon.revealEnv` を呼び出し、監査証跡にエントリを記録します) |

## リモートデーモン {#remote-daemons}

ローカルノードとリモートノードの両方で同じ[ロールとプロセスのチェック](#check-a-running-node)を使用できます。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | リモートを登録します (デフォルトポート `9700`) |
| `omnitron remote remove <alias>` | 登録を解除します |
| `omnitron remote list` | 登録済みリモートの一覧を表示します |
| `omnitron remote status <alias>` | 実行中のロール、オーナーの観測情報、およびアプリケーションプロセスを検査します |

## フリート操作 {#fleet-operations}

すべてのリモート（およびローカルデーモン）にまたがって集計します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron fleet status` | フリート全体のステータスを表示します |
| `omnitron fleet health` | フリート全体のヘルス状態を表示します |
| `omnitron fleet metrics` | フリート全体で集計されたメトリクスを表示します |

登録済みの Linux システムについては、[配信と移行](./cluster.md#linux-system-delivery)に従ってください。
アプリケーションアセットについては、[ゲートウェイのステージングと公開](./releases.md#prepare-gateway)を参照してください。

## クラスター（リーダー選出） {#cluster-leader-election}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron cluster status` | 確定された権限、理由、リースの鮮度、エポック、および受信者フェンシング済み操作を表示します。`--json` に対応しています |
| `omnitron cluster step-down` | 管理者として現在のリースを解放します |

クラスター操作には、デーモン設定で `cluster.enabled: true` が必要です。

## シークレット（保存時の暗号化） {#secrets-encrypted-at-rest}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron secret set <key>` | 非表示のターミナル入力または標準入力を使用してシークレットを保存します |
| `omnitron secret set <key> --stdin` | 自動化向けに明示的な標準入力から入力します |
| `omnitron secret get <key>` | 復号されたシークレットを読み取ります |
| `omnitron secret list` | すべてのキーを一覧表示します（値は非表示） |
| `omnitron secret delete <key>` | シークレットを削除します |

デーモンは暗号化されたエンベロープを SQLite ステートストアに保存します。以前の `~/.omnitron/secrets.enc` はレガシーな移行元です。実行中のデーモンがボールトへの書き込みを所有します。拒否された RPC 書き込みがファイル変更にフォールバックすることはありません。

値を省略してターミナル上でエコーなしに入力するか、安全なソースから標準入力経由で渡してください。入力は 64 KiB に制限されており、末尾の LF または CRLF は 1 つだけ除去されます。空の入力や、位置引数と `--stdin` の競合するソースは拒否されます。位置引数による値の指定は引き続き互換性がありますが、シェル履歴やプロセス引数によって値が露出する可能性があるため警告が出力されます。`secret get` は意図的に値を出力するため、その出力が必要な場合にのみ使用してください。

参照はプロジェクト設定（たとえば `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`）に保持してください。参照により、どのアプリケーションが値を受け取るかが制限されます。認証情報をソースファイル、フロントエンドバンドル、またはコマンド引数に含めないでください。保存時の暗号化を行っていても、ボールトのパスフレーズ、ステートバックアップ、およびホストアカウントを保護する必要性がなくなるわけではありません。

リモートデプロイでは、コマンド引数に認証情報を埋め込むのではなく、解決済みの設定とマイグレーション環境を Xec の SSH 標準入力チャネル経由で送信します。既存のデプロイメントリースは引き続きこれらの操作をフェンシングします。ノード設定はプライベートファイル（0600）として実体化されるため、アプリケーションはコントローラーから独立して再起動できますが、そのホストの管理者は読み取ることができます。マイグレーション出力には共通の診断用リダクターが使用されますが、アプリケーション自体もシークレットの値を出力しないようにする必要があります。失敗または中断されたマイグレーションは自動的に再試行されません。再実行するかどうかを判断する前に、その台帳を確認してください。

## デプロイメント {#deployment}

### プロジェクトデプロイ — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` は、登録済みの単一ステップのデプロイメントパイプライン（`OMNITRON_DEPLOYMENT_TARGET` に対してチェックされます — [デプロイメントレシートの検証](./releases.md#deployment-target)を参照）またはネイティブのレビュー済みイミュータブルリリース置換のいずれかを実行します：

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

ビルド済みのリリースは `omnitron stack start <project> <stack> --release <id>` を使用して直接デプロイまたはロールバックすることもできます。以前のリリースに戻す場合も、以前の ID を指定して同じレビュー済みワークフローを使用します。ローカルスタックについては、[ローカルスタックのピン留め](./releases.md#pin-a-local-stack)を参照してください。

`omnitron deploy app` および `omnitron rollback` は拒否コマンドとして残されています。以前のアプリ単位のパスでは指定されたバージョンのインストールも以前のアーティファクトの復元もできなかったため、アプリケーションを変更せずにゼロ以外の終了コードで終了します。対応する RPC ミューテーションも同様に、データベースやプロセスの変更前に拒否されます。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

アプリケーションアーティファクトを配布または起動せずにビルドします。ソースコミット、マニフェスト、およびゲートを含むリリースをビルドするには、`omnitron release build` を使用してください。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

このマシン上のすべての Tor コンテナーの Tor 隠しサービス Onion アドレスを表示するか、単一の `[project]` および `[stack]` に絞り込んで表示します。グローバルオプション `--json` に対応しています。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## インフラストラクチャ {#infrastructure}

各アプリの `omnitronConfig.infrastructure` に基づいてプロビジョニングされるインフラストラクチャコンテナー（Postgres / Redis / MinIO / カスタム）を管理します。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron infra up` | すべてのインフラサービスをプロビジョニングして起動します |
| `omnitron infra down` | 現在のスタンドアロン設定が所有するコンテナーを削除し、ボリュームを保持します。レガシーな `--volumes` オプションは拒否されます。 |
| `omnitron infra status [--stack <project>/<stack>]`（エイリアス `infra ps`） | このホストを検査するか、登録済みスタックを解決してローカルコンテナーまたはリモートのノード別観測結果を表示します。[インベントリの読み取り](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 1 つまたはすべてのインフラサービスのログを表示します |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | ローカルスタックの PostgreSQL シェルを開くか、SQL を 1 回実行します。コマンドはクライアントの終了ステータスを返します。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | ローカルスタックの Redis シェルを開くか、選択したデータベースで Redis コマンドを実行します。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | `--stack` を指定すると、登録済みスタック所有者（`OmnitronProject`）を通じてマイグレーションをレビュー（`--dry-run`）、実行（`--keep-infrastructure` でアプリを停止した後に `--review` + `--request-id`）、または検査（`--status`）します。スタンドアロンエコシステムで `--stack` を指定しない場合は、依存関係順にワークスペースの `pnpm run migrate` スクリプトを実行します。[データベースマイグレーション](./migrations.md#preview-and-diagnosis)を参照してください。 |
| `omnitron infra reset --yes` | 既存のボリュームを使用して、所有しているコンテナーを再作成します。 |

直接的なインフラストラクチャの変更には、スタンドアロンインストールが必要です。名前付きスタックを宣言しているプロジェクトでは、コンテナーのプロビジョニングまたは削除にプロジェクトおよびスタックのライフサイクルを使用してください。登録済みノードには、クラスターライフサイクルプロトコルを通じたアドミッションが必要です。直接コンテナー操作では、削除前に所有権を検証し、観測された Docker ID を使用します。

## パイプライン（Xec 自動化） {#pipelines-xec-automation}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron pipeline check <file>` | JSON 定義とその依存関係グラフをオフラインで検証します |
| `omnitron pipeline list` | すべてのパイプラインを一覧表示します |
| `omnitron pipeline show <id>` | 1 つの定義と現在のリビジョンを検査します |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | JSON 定義を作成するか、同時編集を上書きせずにレビュー済みのリビジョンを置換します |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | 安定したレビュー済みリクエストを実行せずに永続化します |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 準備済みリクエストを 1 回だけクレームして起動します |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 完了済みの作業を再実行せずに、レビュー済みのチェックポイントから続行します |
| `omnitron pipeline reconcile <runId>` | 新規作業をディスパッチせずにリモート起動レシートを検査します |
| `omnitron pipeline run <id> [--params-file <file>]` | 現在のリビジョンを読み取り、実行のために送信します |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | ステップ、試行、ステータス、保持されている出力、およびオプションのシェルレシート検証を検査します |
| `omnitron pipeline cancel <runId>` | キャンセルを要求し、所有されている実行の完了を待機します |

すべてのパイプライン RPC メソッドには `admin` 権限が必要です。パラメーターはデータであり、ソースの置換ではありません。失敗、キャンセル、および中断された実行では、ステータスコマンドがゼロ以外の終了コードを返します。定義、制限、およびリカバリー動作については、[Xec 自動化](./automation.md)を参照してください。

## バックアップ {#backups}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron backup create [database]` | 1 つのデータベースをバックアップします。引数なしの場合は、ローカルにプロビジョニングされたすべてのスタックデータベースをバックアップします |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 1 つのバケットの現在のオブジェクト内容を取得します |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 1 つのスタックの onion ID を取得します |
| `omnitron backup full` | このホスト上のスタックデータベース、宣言された MinIO バケット、Tor 鍵、およびデーモン状態を巡回してバックアップします |
| `omnitron backup list` | バックアップを ID、スタック、ターゲット、バケットとともに一覧表示します |
| `omnitron backup restore <id>` | 記録された元の場所へリストアします |
| `omnitron backup schedule <target> <cron>` | 1 つのデータベース、`all` データベース、または `full` パスをスケジュールします |
| `omnitron backup schedules` | 設定済みのスケジュール、最新の結果、および次回実行時刻を表示します |
| `omnitron backup unschedule <target>` | スケジュールを削除します |

定期的な `all` または `full` パスから特定のローカルデータベースを除外するには、そのスケジュールを所有するデーモン上で[スケジュール済みデータベース除外](./configuration.md#scheduled-database-exclusions)を設定します。`omnitron backup schedules` は、手動バックアップのみが利用可能なデータベースを特定します。その JSON 出力には、読み込まれた `scheduledDatabaseExclusions` と各パスの `excludedDatabases` が含まれます。手動の `omnitron backup create catalog/dev/cache` を実行すれば、選択したデータベースを引き続き取得できます。

リソースバックアップには、明示的なプロジェクトとスタックを指定してください。アプリケーションのライターが停止している間に保持されているインフラストラクチャも、引き続き指定可能です。デーモンはコンテナの所有権を検証し、その不変の ID を使用します。アーカイブインデックスにはプロジェクト、スタック、バケットが記録されます。リストア時は別のスタックを選択するのではなく、利用できないオリジンを拒否します。オリジンメタデータのないレガシーアーカイブでは、適格なローカルターゲットがちょうど 1 つ存在する必要があります。レガシーのオブジェクトアーカイブは `storage` バケットを参照します。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

作成とリストアには管理者権限が必要です。CLI と Console のクライアントは `OmnitronBackups` Netron コントラクトを共有しており、`createArtifactBackup` は `{ project, stack, kind: 'storage-objects', bucket }` または `{ project, stack, kind: 'tor-keys' }` を受け付けます。

`full` パスは、宣言されていないバケットインベントリや失敗を含め、各ターゲットを個別に報告します。これは受信側のデーモン上でプロビジョニングされたリソースを対象としており、リモートのデーモンへ自動的に問い合わせることはありません。MinIO バケットのインベントリは、スタックで宣言された `buckets` から取得されます。明示的なアーティファクト取得では、同じプロビジョニング済みサービス上の別のバケットを指定できます。

オブジェクトの内容は、同時実行数が制限された共通のバックアップパイプラインを通じてストリーミングされます。各操作は専用のプライベート認証情報ディレクトリを所有し、ホストのコマンド引数に認証情報が現れることはありません。スナップショットは、転送とアーカイブの検証が完了した後にのみ公開されます。コピー中のインベントリ変更、サポートされていないオブジェクト名、およびポータブルなファイルシステム上で衝突する名前は、明示的な失敗となります。

これらのオブジェクトアーカイブは現在のバイト列を保持するものであり、S3 のバージョン履歴、ポリシー、オブジェクトメタデータ、タグは保持しません。full パスはサービスをまたいだアトミックなスナップショットではありません。アプリケーションレベルの一貫性が必要な場合は、ライターを静止させてください。リストアはアーカイブされたキーを上書きし、他のキーはそのまま残し、既存のバケットを必要とします。リストアが中断された場合は、ライターを再開する前に出力先をリコンサイルしてください。

データベースダンプは、ローカルプロセス、圧縮、ファイル書き込み、公開に対して 1 つのプライベートステージングファイルと 1 つのデッドラインを使用します。デフォルトのデータベース転送バジェットは、ダンプまたはリストアあたり 30 分です。[データベースバックアップポリシー](./configuration.md#database-backup-policy)の説明に従って、各デーモンで設定してください。出力先は排他的に作成され、既存のファイルが上書きされることはありません。公開の成功が確認応答される前に、ファイル内容とそれを格納するディレクトリが同期されます。公開またはインデックス作成を確認できない場合は、完了した出力先ファイルが保持され、エラーにそのファイル名と不確実性の内容が示されます。操作を再実行する前に、そのパスとバックアップインデックスを検査してください。

過去の `.meta.json` レコードは、SQLite インデックスが同じ ID とメタデータを永続的に確認した後にのみ削除されます。データベースエラー、レコードの競合、またはファイル削除の失敗が発生した場合は、後で再試行できるようソースが保持されます。これはインデックスを保護するためのものであり、アーカイブがそのアプリケーションのデータをリストアできることを検証するものではありません。

リクエストの失敗、部分的な取得、および空の取得パスは、ゼロ以外の CLI 終了ステータスを返します。リストアとスケジュールの変更には、肯定の確認応答が必要です。読み取りコマンドは、診断データの欠落と空のインデックスを区別し、バックアップやスケジュールが存在しない場合でもカバーされていないスタックを引き続き表示します。以前に失敗したスケジュール済みパスは、それ以外は正常なステータス照会の中でも警告として残ります。

`omnitron backup schedules` は、スケジュールとその最新の結果の横に有効なデータベース転送バジェットを表示します。`--json` も同じ診断データを返します。バジェットを超過した場合は失敗した操作となり、部分的なバックアップが成功扱いになることはありません。PostgreSQL のリストアは個人の `psql` スタートアップファイルを無視し、最初の SQL エラーで停止します。SQL エラーでもタイムアウトでも、ターゲットにすでに適用されたステートメントはロールバックされません。リストアは単一のトランザクションではないためです。再度リストアするか別の方法で復旧するかを判断する前に、ライターを停止したまま出力先を検査してください。

ローカルの Docker クライアントが終了しても、コンテナ内のコマンドが停止したことの証明にはなりません。パイプラインは終了を主張するのではなく、未解決のクリーンアップとして報告します。データベースバジェットはこのデーモン上の各 PostgreSQL ダンプまたはリストアに適用され、S3 転送と Tor アーカイブには別の制限があります。データベースごとの上書き設定や、検証済みのコンテナ内 exec 終了処理は実装されていません。

### 単一操作の検査とリコンサイル {#backup-operation-recovery}

**Omnitron 0.4.13 から利用可能です。** これらのコマンドは既存の `OmnitronBackups` 操作コントラクトを公開します。コントローラーと同じレシートを使用するため、独立した CLI ジョブレジストリは存在しません。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` は未完了のバックアップおよびリストアの試行を一覧表示します。完全な UUID を指定すると、終了履歴を含めてその試行を読み取ります。検査は読み取り専用です。キャンセルとリコンサイルには、管理者権限と、検査時に確認された正確なリビジョンが必要です。古いリビジョンは、新しいリビジョンを取得してアクションを再実行することなく失敗します。

`reconcile` は同じ実行を観測するものであり、ダンプやリストアを再実行することはありません。`cancel` は所有者にその試行を停止するよう要求し、期限付きの確認応答を待機します。リコンサイルが成功しても、**failed** 状態のバックアップが返されることがあります。これはアーカイブが作成されたことではなく、実行の停止が確認されたことを意味します。未完了または不明な結果の場合は、ゼロ以外の終了コードと `BACKUP_OUTCOME_UNCONFIRMED` が返され、JSON エラー内に完全なレシートが含まれます。未確認の試行はリソースのクレームを保持します。どちらのコマンドも、作成が確認応答されていない不完全なアーカイブを昇格させたり、コンテナ ID を捏造したりすることはありません。

`982499fb` でビルドされたバックエンドでは、期限切れのデータベース転送に `BACKUP_DEADLINE_EXCEEDED` コードが付与されます。行動する前にその `state` を確認してください。`failed` のレシートは実行が終了したことを確認します。`unknown` のレシートはデッドラインが経過し、実行にまだリコンサイルが必要であることを意味します。操作 UUID は、レシートを転送フェーズとアーカイブバイト数を含むデーモン診断にリンクします。以前のビルドでは、レシートが `BACKUP_FAILED` のみを報告する場合、対応するスケジュール済みパスまたはデーモンエラーを参照してください。

### 不明なバックアップの確認 {#backup-unknown-review}

**Omnitron 0.4.13 から利用可能です。** エグゼキューターのリコンサイルによってデータベースバックアップの結果を確定できない場合、管理者は `omnitron backup acknowledge` を使用して、古いバックアップが成功・失敗・停止したと主張することなく、新しいバックアップを許可できます。

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

このコマンドは、認証されたアクター、理由、タイムスタンプ、および確認されたリビジョンを元のレシートに記録します。その状態は `unknown` のままであり、完了の証拠や認定済みアーカイブはありません。既存のアーカイブと未解決のステージングファイルはそのまま残ります。古い操作 ID を再実行することはできません。**新しい**バックアップ ID はそのデータベースをクレームできますが、ネイティブのリコンサイルによって古い実行が停止または不在であることが確認されるまで、そのリソースに対するリストアおよびその他の影響を与える操作はブロックされたままになります。コントローラーがまだ試行を所有している場合、またはランタイムハンドオフを準備している場合、コントローラーは確認を拒否します。`backup operations` は確認済みの unknown な試行を引き続き表示します。

終了ステータス 0 は、確認がコミットされたことのみを確認します。応答が中断された後は、新しいリビジョンで決定を繰り返すのではなく、元のレシートを検査してください。キャンセルとリコンサイルは、それぞれの結果チェックを保持します。

この RPC より前のコントローラーの場合、`--offline` は同じ操作ジャーナルを使用します。これには、すべてのマネージドサービスが通常のライフサイクルを通じて停止されていること、記録された所有者のクリーンシャットダウンとネイティブプロセスの証拠があること、およびバックアップ確認をサポートするランタイムが選択されていることが必要です。このコマンド自体はサービスを停止**しません**。このパスを使用する前にメンテナンスウィンドウとロールバックを準備してください。対応するコントローラー上の通常のオンラインコマンドではシャットダウンは不要です。

確認が記録されると、ランタイムの選択、バックエンドの置き換え、および復旧は、その履歴とリストア制限を保持できないコントローラーを拒否します。アプリケーションリリースや実行所有者が以前のバージョンに戻ったとしても、ロールバックでは互換性のあるバックエンドを維持する必要があります。これはアドミッションの判断であり、欠落している実行レシートを修復するものではありません。

スケジュールはデーモンの再起動をまたいで永続化されますが、デーモンが停止している間は実行されません。アクティブな取得、リストア、およびスケジュールされた保持処理は、バックエンドのハンドオフをブロックします。準備フェーズではスケジュールのアドミッションが一時停止され、ハンドオフが中止されると永続化されたスケジュールが再び有効になります。

Omnitron 0.4.9 では、明示的な `OmnitronBackups.deleteBackup` 操作もフェンス制御されます。アーカイブの削除は非同期で行われるため、大きなファイルの削除によって RPC やハートビートが停止することはありません。1 つのアーカイブに対するリストアと削除は直列化されますが、独立したアーカイブ同士は独立したままです。削除は、そのファイルとインデックスエントリの両方が削除された後にのみ確認応答されます。失敗した場合は、再試行する前に報告された ID を検査してください。インデックスに未完了のクリーンアップが残ったまま、ファイルだけがすでに存在しない場合があります。一覧表示によってその削除が暗黙的に完了することはありません。

## Kubernetes {#kubernetes}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes Pod を一覧表示します |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Deployment をスケーリングします |

## ノード（インフラストラクチャマシン） {#nodes-infrastructure-machines}

フリート操作およびリモートデプロイ用に物理マシンまたは仮想マシンを登録します。`remote daemons` とは異なり、ノードはデーモンが動作しているかどうかを問わない SSH ターゲットです。

| コマンド | 効果 |
| ------- | ------ |
| `omnitron node list`（エイリアス `ls`） | 登録済みノードと最後に観測された接続性を表示します。`--json` を指定すると `data.nodes` に完全な ID が返されます。 |
| `omnitron node add ...` | ノードを登録します（下記のフラグを参照） |
| `omnitron node update <id> ...` | ノードを更新します |
| `omnitron node remove <id>`（エイリアス `rm`） | ノードを削除します |
| `omnitron node check [id]` | 接続性をチェックします（省略時はすべてのノード） |
| `omnitron node ssh-keys` | `~/.ssh/` から利用可能な SSH 鍵を一覧表示します |
| `omnitron node reconcile <node>` | 未検証の履歴メトリクスを検査します（管理者のみ） |
| `omnitron node alert-drill <node> [--reconnect]` | 登録済みの 1 つのワーカーから[マーク付きテストインシデント](./observability.md#alert-drill)をキューに入れて検証します。管理者権限が必要です。 |

フリート自動化には `omnitron --json node list` を使用します。各ノードには完全な ID、エンドポイント、ランタイム、タグ、および最新のステータスが含まれます。ステータスが null の場合は、コントローラーがまだ観測を行っていないことを意味します。同じコマンドが古いコントローラーに対しても動作します。

生のノードチェック結果を解釈するブラウザおよび CLI ツールでは、`@omnitron-dev/omnitron/node-check` から `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED`、および `OmnitronCheck` / `OmnitronFinding` 型をインポートできます。これにより、すべての観測結果が `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` に分類されるため、SSH タイムアウトや不正な形式の出力が `not-installed` や `not-running` として誤認識されることはありません。

SSH 鍵認証では、ノードレジストリはファイル参照または暗号化された秘密鍵を保持します。インライン鍵を使用しているノードを読み取りまたは編集すると、**Keep stored key** と表示されます。ノードのホスト、ポート、または SSH アカウントを変更するには、明示的な認証情報の選択が必要です。既存のインライン鍵は起動時にボールト（vault）へ移行されます。ボールトが利用できない場合、元の認証情報は復旧用に保持され、コントローラーは保留中の移行を報告します。

`node reconcile` は、`--restore` が指定されない限り読み取り専用です。保持されているソースサンプルを、元のタイムスタンプ、値、および正規化されたラベルを使用して PostgreSQL と比較します。一致するサンプルは再利用され、欠落しているサンプルは Titan の永続ストレージトランザクションを通じて復元されます。ソースは、そのコミット後にのみ証明を受け入れます。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` のデフォルトは `1` で、`1..2000` の範囲を受け付けます。1 ページには最大 256 エントリ、最大 2 MiB が含まれます。JSON 出力には、件数、未解決のソース行、および `continuation` オブジェクトが含まれます。その `after`、`through`、`epoch` を再開するには、`--after`、`--through`、`--epoch` を使用します。確認応答（acknowledgement）が失敗した後は、同じカーソルで再試行してください。完了した修復を繰り返しても新しいサンプルは作成されません。

ソースはリコンシリエーションプロトコルをサポートしている必要があります。未検証エントリのない古いノードは no-op として応答します。欠損のある古いノードに対しては、互換性のあるアップデートまたはレビュー済みのメンテナンスワーカーを準備してください。このコマンドがサイレントに SSH コードを実行することはありません。[履歴リコンシリエーション](./cluster.md#reconcile-historical-metric-receipts)を参照してください。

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

`--ssh-secret-stdin` を使用すると、対話型ターミナルではマスクされたプロンプトが表示されます。**Enter** でパスワードまたは鍵のパスフレーズを送信し、**Ctrl+C** でノードを変更せずにキャンセルします。パイプは EOF まで読み取られます。末尾の 1 つの LF/CRLF は削除されますが、スペースは保持されます。入力は 64 KiB に制限されています。シークレットがコマンドライン引数として渡されることはありません。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

`node update` では、`--ssh-auth` で明示的に変更しない限り、シークレットはノードに登録されている認証方式に紐づきます。そのため、既存の鍵認証ノードに鍵のパスフレーズを指定する際、`--ssh-auth key` を繰り返し指定する必要はありません。

## Webapp（コンソール UI） {#webapp-console-ui}

| コマンド | 効果 |
| ------- | ------ |
| `omnitron webapp build` | React + Vite バンドルをビルドします |
| `omnitron webapp start [-f]` | Console を起動し、自動起動を有効にします。`-f, --force` はこのインスタンスが所有するコンテナを明示的に置き換えます |
| `omnitron webapp stop` | このインスタンスの Console を停止し、自動起動を無効にします |
| `omnitron webapp status` | コンテナの状態と公開アドレスを読み取ります |
| `omnitron webapp open` | 必要に応じて自動起動設定を変更せずに一時的に起動し、Console を開きます |

Omnitron 0.4.13 では、CLI とデーモンに対して単一の Console ライフサイクルを提供します。起動（start）では、サービス中のデーモンのローカル管理者ソケットと、設定されたポートおよび公開ポリシーが使用されます。状態確認（status）と停止（stop）は Docker を独立して検査するため、バックエンドに障害が発生していても Console の停止が妨げられることはありません。レビュー済みのランタイム更新が実行中の場合、そのレシートが終端状態に達するまで Console の変更は保留されます。これらのローカルライフサイクル操作では、macOS/Linux ネイティブのロックが使用されます。

5 つのコマンドすべてがグローバルな `--json` をサポートしています。ビルド出力には `distPath` と `durationMs` が含まれ、ビルダーのサブプロセス出力もキャプチャされます。start は観測された `running`、`healthy`、`port`、`url`、`autoStart` を報告し、stop は `stopped` と `autoStart` を報告します。`autoStart` が null の場合、更新すべき保存済みのデーモン設定が存在しなかったことを意味します。open はシステムブラウザランチャーを待機し、`browserOpened` と、最初に Console を起動したかどうかを報告します。

ライフサイクルエラーでは、`outcome: "not-started"`（たとえばデーモンが存在しない場合）、`"unknown"`（コンテナ操作が失敗し、部分的な変更が行われた可能性がある場合）、および `"applied"`（Console アクションは完了したが、システムブラウザを開くなどの後続ステップが失敗した場合）が区別されます。applied の結果はロールバックされません。再試行する前に `omnitron --json webapp status` で確認してください。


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
| `1`  | 一般的な失敗（RPC エラー、設定エラー、ゲートまたはブロッカーの失敗） |
| `2`  | デーモンに到達不能、`JSON_OUTPUT_UNSUPPORTED`、`migrate verify` のチェックサム不一致、または不完全な `stack diagnose` / `release status` の証跡 |
| `3`  | 認可の失敗 |
| `130` | `Ctrl+C` (`SIGINT`) による中断 |

`--json` 出力と組み合わせることで、あらゆる CI パイプラインやエージェントパイプラインを制御するのに十分な情報が得られます。

## ヒント {#tips}

- **`omnitron --json status | jq ...`** — スクリプトによるあらゆるチェックのために jq へパイプします。
- **`omnitron logs my-app -f --grep error`** — 注目パターンに絞ってフォロー表示します。
- **`omnitron exec my-app users findById '"u_42"'`** — 引数にクォートされた JSON 文字列を指定している点に注意してください。
- **`up` の前に `omnitron status`** — すでに実行中のものを確認することで、意図しない二重起動を防ぎます。
- エージェントワークフローでの **`omnitron --json`** — スタイル付きの出力は安定していないため、決してパースしないでください。

## リリース {#releases}

`omnitron release` は、プロジェクトおよびランタイムのコミットからアーティファクトをビルドして検証します。ビルド、アテステーション、アーティファクトストアへの転送、および保持コマンドについては、[リリースと検証](./releases.md)を参照してください。

`omnitron release status <project>` を使用すると、現在のスタック状態、ノードの到達可能性、およびアプリケーション数を、最後に記録されたデプロイと並べて確認できます。`--json` でも同じ証跡が返されます。終了コード `2` は、未報告の現在のリリース ID を含む不完全な応答を示しており、「何もデプロイされていない」として扱ってはなりません。`release list` と `show` はコントローラーのアーティファクトと監査履歴を説明するものであり、それらのアーティファクトが現在実行中であることを主張するものではありません。

`omnitron release status <project> --inspect-installed` は、各スタックの保持されているアーカイブ、ブートストラップ、および報告されたフレームワークビルドに対する明示的な読み取り専用検査を追加します。これによりアプリケーションが再起動されたり、起動証跡が変更されたりすることはありません。アーカイブの SHA-256 とバイト数によって一致するすべてのカタログリリースが識別され、変更、曖昧な一致、および利用不能なノードバックエンドも引き続き表示されます。JSON ではこれらの結果が `installed` に保持され、検証済みの起動レシートや監査履歴とは分離されます。一致するブートストラップは部分的なチェックであり、インストール済みまたはロード済みのすべてのコードの証明ではありません。この操作は閲覧者（viewer）が利用でき、ノード、アーカイブ、および時間の制限を受けます。

## その他の運用コマンド {#additional-operational-commands}

| コマンド | 動作と主なオプション |
| --- | --- |
| `omnitron stack account <project> <stack>` | リモートスタック上でプロジェクトのアカウントツールを実行します。`--username` はアカウントを作成して生成されたパスワードを Vault に保存します。`--show` および `--census` はアカウントを検査します。`--remove` にはアカウント ID が必要です。プロジェクト側がロールモデルとツール実装を提供します。 |
| `omnitron stack maintenance <project> <stack> [action]` | デフォルトではゲートウェイのメンテナンスロックを読み取ります。`on --minutes 15` は期限付きロックを設定し、`off` はロックを解除します。 |
| `omnitron remote restart <alias> <app>` | 登録済みのリモートデーモン上で、指定されたアプリケーションを再起動します。 |
| `omnitron fleet rollout import <runtimes...>` | コントローラーアカウント配下でシールされた Linux ビルドを受け入れます。同一のインポートは不変のカタログエントリを再利用します。 |
| `omnitron fleet rollout builds` | カタログのコミット、アーキテクチャ、Node バージョン、ダイジェストを一覧表示します。`--json` に対応しています。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | バッチを保存して検証（qualification）を開始します。`--stage` は一致するカタログビルドを配布します。`--apply` はすべてのノードが検証を通過した後にプランを送信します。`--wait` は検証または有効化を追跡します。べき等な送信には `--request-id <uuid>` を使用します。 |
| `omnitron fleet rollout apply <id>` | レビュー済みのマネージドバックエンド更新を計画された順序で開始します。 |
| `omnitron fleet rollout status [id]` | 保存されたプランと各サーバーの結果を読み取ります。追跡するには `--wait` を使用します。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 不確定な結果を現在のノードの証跡と照合します（より新しいシール済みコミットと照合して調整する場合は `--superseded-by` を使用します）。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | リモートノード上またはローカル（`--local`）で、リリースをまたいで不変の静的アセットプールを保持します。[不変の静的アセットプール](./releases.md#immutable-static-asset-pools)を参照してください。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | レガシーインフラストラクチャバインディングの双方向 Ed25519 + X25519 承認を行うローカル Unix ソケットのカストディアンワークフローです。[保持されたインフラストラクチャバインディング](./infrastructure.md#retained-infrastructure-bindings)を参照してください。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | ローカルにインストールされた Agent Studio プロバイダー CLI とアダプターの準備状態を検査します。 |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | ローカルのサブスクリプションアダプターをプロジェクトワークスペースまたはプランニングルームに接続します。[Agent Studio](./studio.md) を参照してください。 |
| `omnitron fleet upgrade [nodes...]` | 登録済みノード上で Omnitron をビルドしてインストールします。まず `--dry-run` から始めてください。`--keep` は保持するバージョン数を制御します。作業ツリーがクリーンでない場合は `--allow-dirty` が必要です。 |
| `omnitron secret generate <key>` | 値を出力せずに Vault シークレットを生成します。`--bytes` は 16–1024（デフォルト 32）、`--encoding` は base64、base64url、または hex を受け付けます。 |
| `omnitron secret copy <from> <to>` | 値を出力せずに Vault キー間で値をコピーします。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | ペアとなる RPC パスワードと bitcoind 認証値を生成します。`--user-key` と `--auth-key` が必要です。 |
| `omnitron infra inspect <project/stack>` | リモートホストのサービスを変更せずに検査します。繰り返し指定可能なオプションセレクター: `--unit`、`--path`、`--snap`、`--config`。認証情報の設定キーは拒否されます。 |
| `omnitron audit` | コントロールプレーンの変更を新しい順に一覧表示します。`--action`、`--resource`、`--actor`、`--before` で絞り込みます。ページの続きを取得するには `--before-id <entry-id>` を使用します。2 つのカーソルオプションを併用しないでください。`--limit` は 1–500（デフォルト 50）を受け付けます。 |

アカウントクリーンアップモードはプロジェクトのツールに属します。`--leftovers` はセンサスを実行し、`--leftovers rehearse` はロールバックされるトランザクション内で削除を事前確認し、`--leftovers apply` はコミットを伴う削除を要求します。クリーンアップを適用する前に、センサスとプロジェクトポリシーを確認してください。

フリートプランのレシートには各ターゲットの `backupOperations` が公開されます。プランを適用する前に、CLI と Console にそれらの ID、リビジョン、リソースが表示されます。完了したアーカイブは引き続き利用可能です。終了した試行をキャンセルする必要はありませんが、変更された試行や新しいアクティブな試行には再レビューが必要です。自動ロールバックには、プランニング後に開始されたバックアップをキャンセルする権限はありません。

## フリートリカバリとホスト Ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` は、選択したノードに対し、レシートからバンドルの有効化をリカバリするよう要求します。該当する操作で生成されたレシートを使用してください。リカバリは新規リリースではなく、任意のファイルをデプロイするためのコマンドでもありません。

`omnitron infra ingress` はアプリケーションスタックとは独立してホスト所有の Ingress を管理します。マニフェスト駆動の操作ではコンペア・アンド・スワップ（compare-and-swap）チェックに `expectedGeneration` を使用するため、古いプランがより新しいオーナー状態を上書きすることはありません。

- `omnitron --json infra ingress configure <host.json>` — 一度限りの不変なホストプロキシセットアップ
- `omnitron --json infra ingress status` — 設定済みおよび観測済みのジェネレーション、`ownerRevisions`、`recoveryPending` を読み取ります
- `omnitron --json infra ingress check <manifest.json>` — 読み取り専用のアドミッションチェック（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — 不変のステージングと実際の `nginx -t` 実行（`nativeConfigValidated: true`、`ownerRevision` を返します）
- `omnitron --json infra ingress apply <manifest.json>` — アトミックなシンボリックリンク公開とループバック確認応答（`preparedOwnerRevision` および初期のレガシー `takeover` をサポート）
- `omnitron --json infra ingress remove <manifest.json>` — 1 つの `(project, stack, app)` オーナーを削除します
- `omnitron --json infra ingress restore <manifest.json>` — `fromGeneration`、`expectedGeneration`、`expectedOwnerRevision` を使用して 1 つのオーナーをロールバックします
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 別のテナントが参加する前に、初期のシーケンス 1 レガシーオリジン引き継ぎをロールバックします
- `omnitron --json infra ingress recover` — 中断された公開または引き継ぎジャーナルを調整（reconcile）します

マニフェストスキーマと引き継ぎの前提条件については、[ホスト所有のパブリック Ingress](./infrastructure.md#host-owned-public-ingress)を参照してください。

計画メンテナンスウィンドウでは、オーナーのドメイン、TLS、および予約済みポートを保持したまま、各ルートのロケーションに `[{ "path": "/", "deny": 503 }]` を使用します。サービスや静的マウントを変更する前に検証して適用してください。HTTPS は `503`、`Retry-After: 60`、`Cache-Control: no-store` を返し、他のオーナーのルートは維持されます。`infra ingress restore` 用に以前のジェネレーションとメンテナンス用のオーナーリビジョンを保持してください。プライベートな準備状態チェックが成功した後にのみトラフィックを開放してください。Ingress の復元はルーティングを変更するものであり、アプリケーションプロセスやデータを変更するものではありません。メンテナンス状態は、明示的な公開または復元が行われるまでデーモンの再起動をまたいで永続します。

## Console アクセスとインタラクティブ SSH {#console-access-and-interactive-ssh}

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

パスワード入力、アカウントのページネーション、アトミックなロール変更については[Console アクセス](./access.md)を参照してください。独立して検証されたホストピン、セッション所有権、`Ctrl+]` による切断については[SSH ワークスペース](./terminal.md)を参照してください。

| コマンド | 結果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | オフラインのコミッショニングホスト上でレビュー済みエンロールメントに署名します。`--key-file` と `--output` を指定して公開署名済みエンロールメントを書き出します。[オーナーリカバリ](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 実行中のデーモンからの有効な RPC 権限 |
| `omnitron access users` | 継続カーソル付きの安全なアカウントディレクトリ |
| `omnitron access create` | 非表示プロンプトまたは標準入力（stdin）からパスワードを読み取ってアカウントを作成 |
| `omnitron access role` | コンペア・アンド・スワップによるロール変更とセッション失効 |
| `omnitron access revoke` | アカウントのセッションを失効 |
| `omnitron node ssh-key` | ホストフィンガープリントの検査または明示的な信頼設定 |
| `omnitron node ssh` | Xec 経由のインタラクティブシェル |
| `omnitron terminal list` | この呼び出し元が所有するセッションを一覧表示 |
| `omnitron terminal close` | 所有するターミナルを終了 |

## ファイルワークスペース {#file-workspace}

`omnitron files` は監査済みの Console ファイルサービスを共有します。コマンドには `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish`、`upload-abort` が含まれます。すべて `--json` に対応しており、チェック付きの変更には観測された `--version` を使用します。単一のディレクトリに対しては、`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` でアーカイブファイルまたは復元されたフォルダーを明示的に選択し、`archive-formats --node <source> --to-node <destination>` でノードペアをプローブします。フラグ、例、所有権、制限、リカバリについては[ファイルワークスペース](./files.md)を参照してください。

スタックの stop/status JSON には、ノードごとの確認を含む永続的な `stopOperation` が含まれます。応答が失われた場合は未確認扱いとなり、必要なすべてのノードが停止を確認応答するまで CLI は失敗として終了します。リトライ、既存の割り当てバインディング、アップグレードの前提条件については[確認済みスタック停止](./projects.md#confirmed-stack-stops)を参照してください。

## 関連項目 {#see-also}

- [アーキテクチャ](./architecture.md) — 各コンポーネントの役割
- [デーモン](./daemon.md) — `up` / `down` が実際に何を行うか
- [サービスリファレンス](./services-reference.md) — すべての CLI コマンドが対象とする RPC サーフェス
- [Console](./console.md) — GUI 版の対応機能
