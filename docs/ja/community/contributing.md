---
sidebar_position: 1
id: "ja/community/contributing"
slug: "/ja/docs/community/contributing"
title: "コントリビューション"
description: "ソースまたはドキュメントリポジトリをセットアップし、対象を絞った変更を検証します。"
locale: "ja"
canonicalId: "community/contributing"
canonicalSha256: "6a72f5993480029a"
---

# コントリビューション {#contributing}

Omnitronでは2つの公開リポジトリを管理しています。

| リポジトリ | 内容 |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | ランタイム、パッケージ、スーパーバイザー、CLI、Webコンソール |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | 本ドキュメントサイト |

各リポジトリには独自のパッケージマニフェストとロックファイルがあります。配置場所はそれぞれ独立して選択してください。ドキュメントのソースチェックは、別途取得したOmniチェックアウトのパスを明示的な引数として受け取ります。Webサイトは親ディレクトリから自動検出を行いません。以下のサンプルにある絶対パスは、ご自身の環境に合わせて置き換えてください。

## ランタイムの開発 {#work-on-the-runtime}

ビルド対象パッケージの[ランタイム要件](../getting-started/installation.md#prerequisites)と、ワークスペースの`package.json`で宣言されているpnpmのバージョンを使用してください。
外部サービスを使用するテストにはDockerが必要です。インストール前に[パッケージアクセスを確認](../getting-started/package-registry.md#access)してください。このプロジェクトはプラットフォームパッケージおよびサードパーティ製依存関係をOmnitronレジストリ経由でルーティングしています。通常のインストールにはアカウントは不要です。

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

ワークスペース全体のチェックを実行する前に、関連するパッケージのチェックを実行してください。

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Omnitronの`pnpm -F @omnitron-dev/omnitron typecheck`は、Node.js実装とすべてのサーバーテストをチェックします。`typecheck:tests`は後者のチェックのみを単独で実行します。サーバーフィクスチャはバックエンドの厳格な設定を維持しており、Vitestで使用されるモジュール解決を使用します。`pnpm -F @omnitron/console typecheck`は、同じPrismおよびブラウザコントラクトに対してブラウザ実装とすべてのConsoleテストをチェックします。これらのコマンドはワークスペースのCI型チェックジョブで実行されます。正常に実行されるテストであっても、現在の公開型を満たしている必要があります。廃止されたフィクスチャフィールドや不足しているエビデンスを型キャストで隠蔽しないでください。

次のように、pnpmスクリプトにテストパスを直接渡します。

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

ルートの`pnpm test`はワークスペース全体のスイートを実行します。`pnpm test:ci`は専用のComposeプロジェクトを起動し、そのスイートを実行したうえで、成功または失敗にかかわらずテストリソースを削除します。CIでは、対象を絞ったリリースゲートやセキュリティゲートに加えて完全なスイートを実行します。対象を絞ったゲートの通過は、完全な実行の代わりにはなりません。ローカルでテストを繰り返し実行する場合は、代わりに`pnpm test:up`および`pnpm test:down`を使用してください。Redisを使用するスイートは、CIでも実際のテストインフラストラクチャを使用します。`USE_MOCK_REDIS=true`は明示的なユニットテスト専用モードであり、Redisが利用できない場合に暗黙的に選択されることはありません。ユニットテスト、統合テスト、クロスランタイムテストの違いについては、[テスト](../testing/index.md)をお読みください。

## 依存関係を一括で更新する {#update-dependencies-together}

稼働中のデプロイメントを変更する前に、隔離されたチェックアウト環境でマニフェストとロックファイルを更新し、ビルドとテストを行ってください。`package.json`に固定されたパッケージマネージャーのバージョンを使用してください。古いpnpmでは、pnpm 12が生成したすべてのロックファイルを読み取れない場合があります。ワークスペースの解決ルール、パッチ、および明示的なライフサイクルスクリプトの許可設定は`pnpm-workspace.yaml`で管理されています。

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

メジャーバージョンの移行およびpeer依存関係の範囲を確認してください。メジャーバージョンを跨ぐ推移的なセキュリティオーバーライドを行う場合は、実際に利用しているAPIに対する互換性チェックが必要です。解決先を変更するだけでは互換性は保証されません。パッケージマネージャーのサプライチェーンチェックを維持し、バージョン固有の例外を確認してください。影響を受けるランタイム、ブラウザ、およびCLIパスについてチェックを実行してください。

このワークスペースは、`pnpm-workspace.yaml`で宣言されたhoisted pnpmレイアウトを使用しています（`package.json`でpnpm `12.31.0`を固定し、オプションのBun互換性のためにルートの`workspaces`と`overrides`を設定しています）。
また、KB抽出ツールチェーン向けに標準の`bundledDependencies`アーカイブを有効にしており、`ts-morph`とその依存関係ツリーがテスト済みのロックファイルからパックされます。これにより、修正済みのglob実装が公開パッケージに保持されます。利用者は独自のインストールレイアウトを選択でき、Omnitronのワークスペースオーバーライドを必要としません。ワークスペースのレイアウトを変更する場合は、`pnpm install --frozen-lockfile`で再インストールしてください。ローカルのパッケージマネージャー設定で、追跡されているレイアウトを上書きしてはなりません。

このワークスペースは、ネイティブTypeScript 7コンパイラを`@typescript/native`として、また現在互換性のあるCompiler APIを`@typescript/typescript6` npmエイリアス経由で`typescript`としてインストールします。`tsc`はネイティブコンパイラを使用し、ESLintやAPIベースのツールは互換パッケージを使用します。どちらも開発ツールであり、アプリケーションのランタイム要件ではありません。

`pnpm check:packages`は、すべての公開ワークスペースをパックし、宣言されたすべてのexports、型定義、自己完結型ソースマップ、およびコマンドエントリポイントがアーカイブ内に存在することを検証します（`pnpm exec xec check-packages --archives <inventory.json>`は、再パックせずに既存のパック済みリリースインベントリを検証します）。CIはビルド後にこれを実行します。`--install-consumer /absolute/new/directory`を追加すると、3つの独立したインストール環境でアーカイブをテストできます。CLIランタイムとLumenはそれぞれ通常の`npm install`を使用します。完全なSDKは新規ロックファイルから`npm ci`でインストールされます。各インストール環境ではアーカイブを検証し、本番用依存関係の監査（audit）を行います。リリースの準備には、その監査と、TypeScript抽出およびSQLiteジャーナルの読み書きを含むパブリックランタイムチェックが必要です。監査が利用できない場合や脆弱性が報告された場合、リリース準備は失敗します。ワークスペースの監査がクリーンであっても、このコンシューマーチェックの代わりにはなりません。

ライブラリが開発用依存関係を埋め込む場合は、その正確な名前を`package.json#tsup.noExternal`に列挙し、tsupビルドでそのリストを使用してください。ソースチェックではそのビルド入力を受け入れますが、アーカイブチェックでは、利用者のマシン上で引き続きそのパッケージを要求してしまうようなJavaScriptのimportや型宣言を拒否します。

Netron ReactはESMとCommonJSの両方の宣言を提供します。テストパッケージはCommonJSエントリ条件に対してNode.js 22.12以降のネイティブ`require(esm)`サポートを使用します。同一のパッケージアーティファクトに対してコンシューマーアプリケーションを検証し、アプリケーションごとにTitanが単一インスタンスに解決されることを確認してください。ロールバックに備えて、以前のロックファイル、アーティファクト、および状態スナップショットを保持してください。古いランタイムを固定するイミュータブルな実験をアップグレード環境で実行する場合は、別の登録が必要です。記録されたハッシュを置き換えると、実験を再現するのではなく変更してしまいます。

OmnitronワークスペースはルートマニフェストでXecのバージョンを固定しています。パッケージマニフェストとコミット済みのロックファイルによって、各依存関係とその整合性が特定されます。ワークスペース設定ではoverridesとpatchesが宣言されています。古いビルドを再現する場合は、`vendor/`配下に記録されたアーカイブを含め、タグ付けされたリリースを確認してください。これらの入力を更新する際は依存関係チェックとパッケージコンシューマーチェックを実行し、Omnitronに第2のSSHトランスポートを追加しないでください。

Omnitron 0.4.13以降、バックアップの復元にはXec Core 0.13.2の実行所有権コントラクト（execution-ownership contract）が必要です。リリース準備では、バージョンの変更やビルドの開始前に、宣言されたアプリケーション依存関係とインストール済みパッケージの両方をチェックします。ローカルの隔離ビルドでもfrozen install後に同じチェックを繰り返します。このコントラクトを更新する場合は、必要なXecパッケージを公開し、準備前にロックファイルを更新してください。コントラクトが欠落している場合は明示的に失敗します。既存のシールドアーカイブは再ビルドせずに検査や公開が可能です。リポジトリドライバーは引き続き固定された公開済みCLIであり、ローカルでビルドしたXecバイナリは必要な公開済みランタイムコントラクトの代わりにはなりません。

Omnitronソースに対して開発を行う利用者は、単一のチェックアウトに対する相対`link:`依存関係を使用できます。その場合も、マニフェストとワークスペースのoverridesの整合性を保ってください。リリースビルダーはクリーンなGitクローンでそのレイアウトを再現し、すべてのフレームワークリンクが選択されたクローン内に解決されることを検証します。pnpm 12のロックファイルにはツール用パッケージとアプリケーションパッケージのための独立したYAMLドキュメントが含まれており、リリースツールはそれらのドキュメントを横断してアプリケーションのimporterグラフを読み取ります。

## ドキュメントの執筆・更新 {#work-on-the-documentation}

任意のディレクトリにwebsiteリポジトリをクローンしてください。リリース済みのレンダラーを使用してサイトをインストール、プレビュー、またはビルドするのにOmniのチェックアウトは不要です。

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

開発サーバーはローカルのURLを出力します。変更を提出する前に、websiteリポジトリのルートから以下のチェックを実行してください。

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

本番ビルドでは、リンク切れやアンカー切れが拒否されます。検索機能は`pnpm serve`を使って本番ビルドに対してテストしてください。ローカル検索インデックスはビルド時に生成されます。

ソースインベントリチェックには、さらに`src/data/api-index.json`に記録されたOmniソースリビジョンが必要です。文章のみの変更の場合、以下のコマンドでそのリビジョンの独立したソースチェックアウトを作成できます。websiteルートからコマンドを実行し、`OMNI_SOURCE_DIR`には未使用の保存先を指定してください。websiteと親ディレクトリを共有する必要はありません。

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

これらのインベントリチェックでは、Omniランタイムのインストールやビルドは不要です。既存のソースチェックアウトを使用する場合は、`OMNI_SOURCE_DIR`にその絶対パスを設定し、websiteルートから`pnpm check:source "$OMNI_SOURCE_DIR"`を実行する前に`git -C "$OMNI_SOURCE_DIR" rev-parse HEAD`でコミットを確認してください。

これらのチェックは、インベントリ、CLIコマンド、パッケージサブパス、デフォルト値、サービス名、およびカタログのカバレッジをソースと比較します。また、生成されたAPIインデックスをそのチェックアウトの正確なコミットと照合します。ただし、すべてのドキュメントサンプルが実行できることまでは保証しないため、変更したサンプルは必ずご自身で実行してください。

新しいパブリックAPIをドキュメント化する場合は、`OMNI_SOURCE_DIR`にそれらの変更を含むクリーンでコミット済みのプラットフォームチェックアウトを設定してください。websiteルートから`pnpm docs:api "$OMNI_SOURCE_DIR"`を実行し、生成されたインデックスをガイドの変更と一緒にレビューしてください。websiteをプッシュする前に、その正確なOmniコミットをプッシュしてください。CIはドキュメントを検証する前にそのコミットをチェックアウトし、宣言リンクもそのコミットを指します。未公開のソースリビジョンを指定すると、チェックアウト時に`upload-pack: not our ref`で失敗します。その場合は、ピン留めを変更せずにレビュー済みのソースをプッシュし、チェックを再実行してください。サイトレンダラーとライブサンプルは、引き続きwebsiteロックファイル内のリリース済みLumenおよびPrismバージョンを使用します。

## 役立つページを書く {#write-a-useful-page}

最初に期待される結果と前提条件を明記してください。実行可能なサンプルには完全なファイル名を使用し、抜粋コードには抜粋である旨をラベル付けしてください。設定のデフォルト値、エラー、ライフサイクルの挙動、および読者に影響する次の運用ステップについて説明してください。

- センテンスケース（文頭のみ大文字）、明示的なコード言語指定、および相対リンクを使用してください。
- サードパーティへの言及は、実際の依存関係やインテグレーションに関連するものに留めてください。
- 中立的なサンプル名と予約済みのサンプルドメインを使用してください。
- 新規チェックアウトで解決可能な公開ソースパスへリンクしてください。
- 提案事項には**Design RFC**と明記し、出荷済みのAPIと区別してください。
- 読者がページを見つけられるよう、`src/data/sidebars.json`にページを追加してください。

## コードを変更する {#change-the-code}

パッケージの既存の規約とリポジトリの指示に従ってください。リファクタリング時は、置き換えられた実装、エイリアス、およびそれらの呼び出し元を同じ変更内で削除してください。公開コントラクトが変更される場合は、パブリックexports、テスト、およびドキュメントを同時に更新し、移行方法についてもドキュメント化してください。バグ修正の場合は、失敗した挙動を再現するリグレッションテストを追加してください。

型のみのインポート（type-only imports）は明示的に記述し、相対ESMインポートには`.js`拡張子を使用してください。リポジトリのlintおよびフォーマット設定に従ってください。

## 変更を提出する {#submit-a-change}

変更を加えたリポジトリで、焦点を絞ったプルリクエストを作成してください。問題点、変更後の挙動、および実際に実行したチェックを記述してください。コードとマニュアルを同時に変更する必要がある場合は、関連するドキュメントPRをリンクしてください。

`fix(titan-cache): invalidate tagged entries`や`docs(netron): explain HTTP startup`のような、分かりやすいConventional Commits形式のタイトルを使用してください。

## リリースプロセス {#release-process}

このリポジトリはスクリプトエンジンとして Xec を使用しています。`pnpm install --frozen-lockfile` によってインストールされた固定バージョンの CLI を通じて、チェックイン済みのレシピを実行してください。`pnpm release` は `pnpm exec xec release` と同じエントリーポイントです。一時的なパブリッシャーや個人用のシェル設定は不要です。

実装は `.xec/commands/` 内の `release`、`release-build`、`check-packages`、`reproduce`、`update` にあります。これらはオプション、引数、および `update` サブコマンドを Xec に直接登録しており、別の引数パーサーや代替のリリーススクリプトは存在しません。`pnpm exec xec release --help`、`pnpm exec xec update --help`、または特定のサブコマンドの `--help` を使用してください。未知のオプション、余分な引数、競合するリリース操作は、アクションの実行前に失敗します。

クリーンな `main` ブランチから、未使用の安定した `VERSION` を選択し、`CHANGELOG.md` の `## [Unreleased]` の下に変更内容を記録します。パッケージのインベントリと計画を確認してください。

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

ドライランでは、バージョンを予約せずにリモートタグとパッケージの利用可能性を確認します。完全なリリースを行う場合、指定されたパブリッシャーがオペレーターホスト上で次のコマンドを実行します。**これにより、ソースとタグがプッシュされ、パッケージが公開され、GitHub リリースが作成されます。** 実行中のサービスには影響しません。

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` は GitHub 上での Linux 環境の準備をリクエストし、該当コミットにおける必須のソース CI ジョブの完了を待機します。ローカルのパブリッシャーがアップロードできるようになる前に、Xec が封印されたバッチとタグを検証します。最終的な `complete: true` レシートは、アーカイブ、バージョン、Git リビジョン、およびリリースノートのチェックの後に生成されます。`--published` は、ローカルアーカイブとは独立して、公開レジストリのメタデータを GitHub タグおよびインベントリと比較します。

### ローカルでの準備 {#prepare-a-release-locally}

ローカルでの準備と後からの公開を分けて行う場合は、対象のソースコミットから開始します。

```sh
pnpm exec xec release <version> --prepare
```

このコマンドは、同期された公開バージョンをコミットし、分離されたソースエクスポート内でパッケージアーカイブをビルドおよび検証して、コンシューマー受け入れテスト後にローカルの注釈付きタグを作成します。公開には、その受け入れられたアーカイブが使用されます。独立ビルドの比較、CI、およびネイティブの移行／ロールバックは後述の別のランタイム適格性確認（qualification）に属しており、npm への公開にはその適格性確認やインストールの有効化は不要です。

プロデューサーはランタイムを一度だけビルドして凍結します。Xec は各公開パッケージを一度だけパックし、正確なソース来歴（provenance）を付与して検証し（パックされたアーカイブ内の自己完結型ソースマップを含む）、コンシューマー受け入れテストの前に、生成されたイミュータブルなバッチを保持します。コンシューマーチェックでは同じアーカイブバイト列が読み取られ、代替パッケージが再パックされることはありません。この契約には公開済みの Xec Ops が必要です。Omnitron 0.4.51 では、ワークスペースと CLI が互換性のある Xec パッケージを `^0.13.11` に固定しています。チェックインされたロックファイルはそのまま維持してください。

受け入れテストに失敗した場合は、同じクリーンなコミットと入力から `--prepare` を再実行してください。Xec は `producer.json` とすべてのアーカイブを検証した後、新しいソース専用スナップショットで受け入れテストを実行します。検証ツールはインストールされますが、プロデューサーの再ビルドは行われません。最終的な `release.json` は、受け入れテストとクリーンアップの両方が成功した後にのみ書き込まれます。入力の変更やアーカイブの破損があった場合は、暗黙的に別のビルドを開始するキャッシュミスとしてではなく、明確な拒否として扱われます。

ランタイム適格性確認では、受け入れられた最初のビルドを検証し、新しいチェックアウトと固定されたインストールからもう1回のビルドを実行します。したがって、準備とランタイム適格性確認では合計2回の独立したクリーンビルドが使用されます。どちらもビルドキャッシュの読み取りを無効にした状態で、同じコミット、Node バージョン、プラットフォーム、アーキテクチャ、固定バージョンの pnpm、およびビルドポリシーを使用します。環境は上書きではなく明示的に置換されます。必要なシステム／ツール／キャッシュ設定および公開 Vite 入力のみが選択され、デーモン権限や環境内の Turbo 認証情報は除外されます。レシートには、認証情報の値を記録することなく、環境と設定のダイジェスト、固定ロックファイル、およびインストールされた Xec ドライバークロージャが紐付けられます。`NODE_OPTIONS` ではリソース制限や診断制限を設定できますが、プロデューサーに外部ローダーを注入することはできません。どちらのプロデューサーも、ネイティブの副作用キャッシュを復元せずに、チェックインされた pnpm ポリシーの下で保留中の依存関係ビルドを実行します。封印されたランタイム、Console、および正規化されたパッケージアーカイブは一致している必要があります。準備エビデンスの欠落、変更、または非互換がある場合は、適格性確認が停止します。
CI およびネイティブジョブは、引き続きそれぞれのターゲット固有のビルドを実行します。スタンドアロンの `pnpm check:reproducibility` ゲートは、準備結果が渡されない場合、2回の新規ビルドを実行します。

各ワークスペースビルド内では、`pnpm build` が `scripts/ci/workspace-build.mjs` を実行し、単一の Turbo グラフ内で `build` と `build:titan` をリクエストして、計画されたタスクと入力ハッシュを `.turbo/runs/*.json` と照合して検証します。これにより、宣言された順序を強制したまま共有の前提タスクが一度だけ実行されます。`pnpm exec xec verify --ci --serial` は、リソースに制約のあるビルダーを分離する際に、`--concurrency=1` および `--workspace-concurrency=1` を指定して検証スイートを実行します。ワークスペース全体のテストジョブは、そのビルドを完了させてから `TURBO_FORCE=true` で `pnpm test:ci --only` を実行します。これにより、通常のすべてのパッケージテストがキャッシュ結果を復元せずに実行され、ビルドの前提条件もすでに揃った状態になります。通常の開発者向けコマンドである `pnpm test:ci` は引き続き前提条件をビルドします。これらの仕組みによって重複作業が排除されますが、リリースの所要時間は完了したローカルおよびリモート実行に依存します。

CI の再現性（reproducibility）ジョブは、この同じ固定ワークスペースをインストールしてから、固定バージョンの Xec エンジンを呼び出す `pnpm check:reproducibility` を実行します。新しいランナーは、グローバルにインストールされた Xec や他のジョブのビルド出力に依存しません。

マネージドインストールの移行に向けたランタイム適格性確認を実行します：

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` は CI 用に対象のソースブランチのみをプッシュします。Git の公開を別途行う場合は省略してください。独立ビルドの比較、CI、およびネイティブの移行／ロールバックは並行して実行されます。`.xec/release-policy.mjs` が CI エグゼキューターと厳密な Node バージョンを選択します。このリポジトリでは GitHub Actions を使用していますが、アプリケーションのデプロイに GitHub は必須ではありません。

適格性確認では、すべての結果が候補コミット、前のバックエンド、ポリシー、およびビルド時の Node バージョンに紐付けられます。設定されているすべての CI ジョブと、設定されているすべての Node バージョンでのネイティブ移行およびロールバックが必須となります。これらのチェックによってランタイム更新が許可されます。npm 受け入れテストだけではこれらを満たしません。ワークフローディスパッチの応答が失われた場合は、保存されたインテントによって照合・調整されるため、コマンドを再実行しても重複してディスパッチされることはありません。失敗したネイティブ実行は失敗状態のまま残ります。GitHub の実行を明示的にリトライする前に原因を調査してください。適格性確認を再開すると、Xec はその新しい試行を監視します。

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

準備エビデンスは `.release-artifacts/qualification/<commit>/preparation/` に保持されます。ランタイムの `BUILD.json` は生成内容を記録し、`PREPARATION.json`、`sdk/`、`sdk-inventory.json` は Xec が受け入れ済みバッチを封印した後にのみ確定されます。`BUILD.json` 単体ではコンシューマー受け入れテストの証明や公開権限にはなりません。適格性確認ディレクトリには、各ステージのエビデンスを含む `qualification.json` に加え、受け入れられた独立ビルドの `QUALIFICATION.json`、ランタイムアーカイブ、および SDK アーカイブが保持されます。再開時には、完了済みのステージが再検証されて再利用されます。部分的なビルドディレクトリは完了済みレシートとはみなされません。`--qualify` を再実行するとこのランタイム適格性確認が再開され、パッケージの公開は行われません。

`pnpm exec xec release <version> --status` は、ビルド、ワークフローディスパッチ、またはレシートの変更を行わずに、受け入れられた npm アーカイブと公開レシートを確認します。これは公開の準備状況を報告するものであり、ランタイム有効化の準備状況を報告するものではありません。

ネイティブ CI は、実際にテストされた Linux ランタイムを保持します。Xec はそれらをダウンロードし、ソース、実行、試行回数、アーカイブのチェックサム、およびランタイムダイジェストを検証した上で、Omnitron のアーカイブバリデーターを使用して展開します。外部ビルドボリュームを使用する場合は、リリース用チェックアウト、一時ディレクトリ、およびパッケージマネージャーのキャッシュをそのボリューム上に配置してください。Unix 環境では、Xec は `.release-artifacts` およびそのバージョンディレクトリが、リリースオペレーターが所有しパーミッションが `0700` の実ディレクトリであることを要求します。`origin` がプロジェクトリポジトリを指しているそのチェックアウトから完了させてください。

パッケージの準備では、CLI と Netron React の組み合わせ、完全な公開 SDK、および Lumen 単体の検証が行われます。Lumen の SSR、MCP、およびブラウザのチェックには、インストールされたパッケージとそのオプショナル依存関係が使用されます。`.release-artifacts/<version>/<commit>/` にある `release.json`、SHA-512 ダイジェスト、および `NOTES.md` を確認してください。

封印されたバッチを公開します：

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

公開時には、受け入れられたアーカイブインベントリ、正規のプロデューサーおよび受け入れレシート、ソースコミット、レシピ、ポリシー、および依存関係ロックファイルが検証されます。受け入れテストの欠落、不完全なクリーンアップ、または変更されたエビデンスがある場合は公開が阻止されます。ビルド、コンシューマーチェック、またはランタイムツリーのハッシュ化は繰り返されません。公開プロセスでは、記録されたプロデューサーとは異なる Node バージョンや環境を使用することができます。

封印されたアーカイブをアップロードできるのは、マネージドパブリッシャーのみです。GitHub ワークフローは依存関係を匿名でダウンロードするため、公開を行うことはできません。別途準備されたバッチであっても、ローカルのオペレーターは `main` 上の該当リビジョンに対するソース CI プッシュが成功している必要があります。

### レジストリへのアクセスと復旧 {#browser-approval-for-a-package-batch}

元のバージョンコミット、注釈付きタグ、および `.release-artifacts/` ディレクトリを保持してください。残っている手順を確認するには、`pnpm exec xec release "$VERSION" --status` を使用します。

| 状態 | 次の手順 |
| --- | --- |
| `waiting-for-preparation` | 同じコミットで元の `--ship --managed-registry` を再実行し、記録された GitHub リクエストを特定します。 |
| `awaiting-acceptance` | ローカルでの準備を行うため `--prepare` を再実行します。Xec は封印済みアーカイブを再利用します。 |
| `prepared` | `--finish --managed-registry` を使用します。Xec はタグをプッシュする前にバッチ全体を確認します。 |
| `partial-publication` | 元のアップロード受領書を確認します。不明点を解消したうえで、正確なリモートタグを指定して `--resume --managed-registry` を使用します。 |
| `registry-receipts-complete` | `--published` を検証します。GitHub リリースが存在しない場合は別途復旧してください。 |

結果が不明なアップロードは、すでに成功している可能性があります。続行する前に、レジストリ運用者に保存されているバージョンを確認してください。ジャーナルはそのまま保持してください。テストとして 2 回目のアップロードを行うことは安全ではありません。

欠落した GitHub リリースを復旧するには、元のアーカイブ、ノート、および受領書を含む元のタグのクリーンなチェックアウトのルートに `CHECKOUT` を設定してください。現在のドライバーはタグとダウンロードしたアーカイブを検証し、GitHub リリースを作成できます。パッケージのアップロードや既存リリースの変更はできません。

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### 未提出の下書きを修正する {#correct-an-unsubmitted-draft}

ローカルでの準備後に適格性確認で欠陥が見つかった場合は、準備済みのコミットを元のアーカイブとともに同じリポジトリのクリーンなチェックアウトに保持してください。修正を `main` にコミットしたあと、`main` から `pnpm exec xec release <version> --supersede <old-checkout>` を実行します。Xec は古い封印済みアーティファクトを検証し、公開ジャーナルやリモートタグの存在を拒否したうえで、compare-and-swap によって古いローカルタグを削除する前に注釈付きオブジェクトを `refs/release-attempts/` 配下に保存します。npm のバージョンやリモート参照が変更されることはありません。その後、新しいコミットで準備を再実行してください。すでに提出されたリリースについては、まったく同じバイト列で再開するか、新しいバージョンを使用する必要があります。

### マネージドコントローラーの更新 {#managed-controller-updates}

Xec は、Omnitron の既存のライフサイクル API を通じて更新を調整します。ロール確認、不変のランタイムピン留め、操作ロック、進捗管理、およびロールバックはデーモンが担います。Xec は SSH 経由でサービスを停止したり、別のプロセスオーナーを実装したりしません。

適格性確認済みのチェックアウトから、公開済みリリースバージョン向けに選択した登録済みリモートノードを準備します。

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

このレシピは、保持されているネイティブランタイムをインポートし、一致するバリアントをステージングして、永続的な Omnitron プランを返します。この段階では有効化されません。適用する前にそのプランと影響範囲を確認してください（確認済みプランに一致する `--release <version>` を指定し、マネージドレジストリから取得する場合はさらに `--managed-registry` を指定します）。

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

プラン作成前に公開済みバージョンの適格性を確認する、またはコミットランタイムを取得するには、`pnpm exec xec update qualify <version>` または `pnpm exec xec update fetch <commit>` を使用してください。

ブロックされた操作または結果が不明な操作は受領書を保持し、コントローラーの理由とともにゼロ以外の終了ステータスを返します。マイグレーションの非互換性には別途データベース移行が必要であり、このレシピはその拒否を迂回しません。

既知のプランニングリクエストを再利用するには `--request-id <uuid>` を使用してください。有効化レスポンスが失われた場合は、その ID を調査または調整してください。盲目的に有効化を再実行してはいけません。別のビルダーで適格性確認済みのランタイムは `--runtime <directory>` で指定できます。`--cli <executable>` はフリートコントローラー CLI を選択します。

ローカル開発バッチが完了したら、ネイティブの local-sync コマンド（ローカルスタックのスコープに変更がない場合は `local-auto`）を使用してください。

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

準備を実行すると、スーパービジョン、Console、および正確なローカルスタック選択の確認内容が返されます。ダイジェストを適用するとこれらのアプリケーションが再起動される可能性があるため、まず対象範囲と復旧上の制限を確認してください。中断後はステータスを確認してください。候補がすでに確認済みの状態を提供している場合は、`local-sync --review <sha256> --reconcile` を使用してください。何も再起動せずに完全な受け入れを観測します。必要に応じて、`local-sync --review <sha256> --rollback` で復元を要求してください。期限切れの受け入れ観測は未確認のままであり、それ自体が再度の再起動を認可するものではありません。バッチ間で検証済みビルドを保持するには、`OMNITRON_DEV_CACHE` を設定するか `--cache-dir` を使用してください。ステータス確認、調整、および復旧は保持されている証跡を再利用し、ビルドを開始しません。補助的なローカルコマンドには以下が含まれます。`local-stage`（適用せずに候補アーティファクトをステージングする）、`local-cleanup`（ビルドキャッシュを検査する `--status`、または最新 5 バージョン、最近変更されたツリー、およびアクティブ／ロールバック／Docker 参照を保護しつつ `$OMNITRON_HOME/runtime/releases/` 配下の未参照インストール済みランタイムを廃止する `--installed --status` および `--installed --review <sha256>`）、`revalidate`（封印された `--reader-commit` CLI 経由で `stack revalidate --checkout-restart` を実行する）、`reattest`（1 つのローカルプロジェクトの preserve 起動を確認する。`reattest` と `local-auto` の両方がリポジトリのオブジェクト形式に一致する完全な SHA-1 または SHA-256 のコンシューマーコミットを受け入れる一方、`--reader-commit` とフレームワークコミットは引き続き 40 文字の SHA-1 のままであり、`local-auto` は準備前と有効化前に `omnitron --json sdk status --project-dir <root> --stack <stack>` を通じて別途受け入れられた `stack-reattest` の `scopedReview` ハンドオフを検証する）、および Console コンテナの予約を管理する `local-sync --reserve-console` / `--discard-console`。クリーンなローカルコミットは `.runtime-build.lock` 配下の検証済みで凍結された `node_modules` ツリーを再利用し、ビルド領域チェックは 2 秒ごとに空き容量をサンプリングします（macOS ディスクイメージのバッキングボリュームの自動検出を含みます。1〜8 GiB にクランプされる 1/64 容量下限を引き上げるには `OMNITRON_DEV_CACHE_RESERVE_MIB` を使用してください）。

無人 Linux デプロイおよび直接コールド A→C ホストシステム置換には、統合デプロイコマンドとランチャージェネレーターを使用してください。

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
pnpm exec xec publish-initial-runtime <commit> --previous <prev> --work <0700-dir> --reader-artifact <sha256> --linux-fs <tgz>
pnpm exec xec publish-initial-runtime <commit> --source <sealed-dir> --artifact <sha256> --reader-artifact <sha256> --linux-fs <tgz>
```

`xec update deploy` は `kind: 'platform'`（直接 A→C Linux 移行）、`kind: 'owner'`（ホスト ingress メンテナンスを伴うプロジェクト提供の `ownerAdapter`）、および登録済みスタックポリシー（`stackAuto`）を処理します。`xec host-client` は、`runuser` 経由で root 権限を放棄して登録済みサービスアカウントの CLI を実行する `0700` ランチャーを書き込みます。`xec publish-initial-runtime` は、ピン留めされた `@xec-sh/linux-fs` `0.13.10` を含む検証済みの Linux x64 `v24.10.0` 初期インストールディストリビューションを適格性確認／再開またはインポートし、Console の **Install Omnitron** 用に `$OMNITRON_HOME/initial-node-catalog/<artifact>` へ格納します。

バックエンドのみの移行では、以下の個別コマンドが実行オーナーを保持します。受け入れチェックがその要件を把握できるよう、Xec は封印された候補自身の Node と CLI を実行します。これらのローカルの確認／適用操作において、`--cli` で古い CLI を代用することはできません。

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

これらのコマンドは実行オーナーを保持します。必要なオーナー、ガーディアン、またはスキーマの移行は Omnitron によって報告され、それ自体が確認済みのプランに従う必要があります。バックエンド更新に暗黙的に組み込まれることはありません。デプロイ設定で必要な場合、Console コンテナの更新も別のサービス操作となります。

CI リハーサルは、ループバックレジストリに対して実際の Xec CLI を通じてリリースを実行します。これには部分的公開、可視化の遅延、ダイジェストの競合、および正確な Git ref が含まれます。適格性確認テストは、失敗およびスキップされたジョブ、失われたディスパッチレスポンス、再開されたビルド、および不完全な証跡をカバーします。更新テストは、プランニングによってバックエンドを有効化できないこと、および結果が不明な有効化が繰り返されないことを検証します。

## 問題を報告する {#report-a-problem}

パッケージのバージョン、Node.js のバージョン、オペレーティングシステム、期待される動作、実際の動作、および最小限の再現手順を添えて [ソース Issue](https://github.com/omnitron-dev/omni/issues/new) にご報告ください。
ドキュメントに関する問題は [ウェブサイトリポジトリ](https://github.com/omnitron-dev/website/issues/new) にご報告ください。
セキュリティに関する報告については、[セキュリティポリシー](./security.md) に従ってください。

コントリビューションにはプロジェクトの MIT ライセンスが適用されます。
