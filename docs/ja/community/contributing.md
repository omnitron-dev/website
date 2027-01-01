---
sidebar_position: 1
id: "ja/community/contributing"
slug: "/ja/docs/community/contributing"
title: "コントリビューション"
description: "ソースリポジトリまたはドキュメントリポジトリをセットアップし、対象を絞った変更を検証します。"
locale: "ja"
canonicalId: "community/contributing"
canonicalSha256: "6b0a5abdf94c539b"
---

# コントリビューション {#contributing}

Omnitron は 2 つの公開リポジトリを管理しています。

| リポジトリ | 内容 |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | ランタイム、パッケージ、スーパーバイザー、CLI、Web コンソール |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | このドキュメントサイト |

各リポジトリには独自のパッケージマニフェストとロックファイルがあります。配置場所はそれぞれ独立して選択してください。ドキュメントのソースチェックでは、別途取得した Omni チェックアウトへのパスを明示的な引数として指定します。ウェブサイト側が親ディレクトリから自動的に探索することはありません。以下のサンプル絶対パスは、ご自身の環境に合わせて置き換えてください。

## ランタイムでの作業 {#work-on-the-runtime}

ビルドするパッケージの[ランタイム要件](../getting-started/installation.md#prerequisites)と、ワークスペースの `package.json` で宣言されている pnpm のバージョンを使用してください。
外部サービスを使用するテストには Docker が必要です。インストール前に[パッケージへのアクセスを確認](../getting-started/package-registry.md#access)してください。このプロジェクトはプラットフォームパッケージおよびサードパーティ製依存関係を Omnitron レジストリ経由でルーティングします。通常のインストールではアカウントは不要です。

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

ワークスペース全体のチェックを実行する前に、関連するパッケージ単位のチェックを実行してください。

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Omnitron の `pnpm -F @omnitron-dev/omnitron typecheck` は Node.js
実装とすべてのサーバーテストをチェックします。`typecheck:tests` は後者のチェック
のみを単独で実行します。サーバーフィクスチャでは、Vitest で使用される
モジュール解決とともにバックエンドの厳格な設定が維持されます。`pnpm -F @omnitron/console typecheck` は
ブラウザ実装およびすべての Console テストを、同じ Prism と
ブラウザのコントラクトに対してチェックします。これらのコマンドはワークスペースの CI 型チェックジョブで実行されます。
正常に実行されるテストであっても、現在の公開型を満たしている必要があります。
古いフィクスチャフィールドや不足しているエビデンスを型キャストで隠さないでください。

次のように、テストパスを pnpm スクリプトに直接渡すこともできます。

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

ルートの `pnpm test` はワークスペーススイートを実行します。`pnpm test:ci` は専用の
Compose プロジェクトを起動してそのスイートを実行し、成功・失敗にかかわらずテストリソースを
削除します。CI では、重点的なリリースゲートやセキュリティゲートに加えてスイート全体を
実行します。特定のゲートを通過したからといって、フルテスト実行の代わりにはなりません。ローカルで
テストを繰り返し実行する場合は、代わりに `pnpm test:up` と `pnpm test:down` を使用してください。Redis を使用するスイートは
CI でも実際のテストインフラストラクチャを使用します。`USE_MOCK_REDIS=true` は明示的な
ユニットテスト専用モードであり、Redis が利用できない場合に暗黙的に選択されることはありません。ユニットテスト、
統合テスト、クロスランタイムテストの違いについては、[テスト](../testing/index.md)を参照してください。

## 依存関係をまとめて更新する {#update-dependencies-together}

稼働中のデプロイメントを変更する前に、分離されたチェックアウト環境でマニフェストとロックファイルを更新し、
ビルドおよびテストを行ってください。`package.json` に固定されたパッケージマネージャーのバージョンを
使用してください。古い pnpm では、pnpm 12 で生成されたすべてのロックファイルを読み取ることができません。
ワークスペースでは、解決ルール、パッチ、および明示的なライフサイクルスクリプトの
権限を `pnpm-workspace.yaml` で管理しています。

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

メジャーバージョンの移行とピア依存関係の範囲を確認してください。メジャーバージョンをまたぐ
推移的なセキュリティオーバーライドを行う場合は、実際にそれを利用する API との互換性チェックが必要です。
解決先を変更するだけでは互換性は保証されません。パッケージマネージャーのサプライチェーンチェックを
維持し、バージョン固有の例外を確認してください。影響を受けるランタイム、ブラウザ、および
CLI パスのチェックを実行してください。

このワークスペースでは、`pnpm-workspace.yaml` で宣言されたホイスト済み pnpm レイアウトを使用しています
（`package.json` で pnpm `12.31.0` を固定し、オプションの Bun 互換性のためにルートの `workspaces` と `overrides` を
設定しています）。
また、KB 抽出ツールチェーン向けに標準の `bundledDependencies` アーカイブを有効化しており、
`ts-morph` とその依存関係ツリーはテスト済みのロックファイルからパックされます。これにより、
修正済みの glob 実装が公開パッケージに保持されます。コンシューマーは独自の
インストールレイアウトを選択でき、Omnitron のワークスペースオーバーライドを必要としません。ワークスペースレイアウトを
変更した際は `pnpm install --frozen-lockfile` で再インストールしてください。ローカルの
パッケージマネージャー設定によって追跡対象のレイアウトが上書きされてはなりません。

ワークスペースには、ネイティブ TypeScript 7 コンパイラが `@typescript/native` として、
現在互換性のある Compiler API が `@typescript/typescript6` npm エイリアス経由の
`typescript` としてインストールされています。`tsc` はネイティブコンパイラを使用し、ESLint や
API ベースのツールは互換パッケージを使用します。どちらも開発ツールであり、
アプリケーションのランタイム要件ではありません。

`pnpm check:packages` はすべての公開ワークスペースをパックし、宣言されたすべての
エクスポート、型定義、自己完結型ソースマップ、およびコマンドエントリーポイントがアーカイブ内に
存在することを検証します（`pnpm exec xec check-packages --archives <inventory.json>` は、
再パックせずにすでにパックされたリリースインベントリを検証します）。CI はビルド後にこれを
実行します。`--install-consumer /absolute/new/directory` を追加すると、3 つの独立した
インストール環境でアーカイブをテストできます。CLI ランタイムと Lumen はそれぞれ通常の
`npm install` を使用します。完全な SDK は新しいロックファイルから `npm ci` でインストールされます。
各インストール環境でアーカイブが検証され、本番依存関係の監査が行われます。
リリース準備には、この監査と、TypeScript 抽出および SQLite ジャーナルの読み書きを含む
公開ランタイムチェックが必要です。監査が利用できない場合や脆弱性が報告された場合、
準備は失敗します。クリーンなワークスペース監査をもってこのコンシューマーチェックの代替とすることはできません。

ライブラリに開発依存関係を埋め込む場合は、その正確な名前を
`package.json#tsup.noExternal` に記載し、tsup ビルドでそのリストを使用してください。ソースチェックは
そのビルド入力を受け入れますが、アーカイブチェックは、コンシューマー側のマシンで依然としてそのパッケージを
必要とする JavaScript インポートや型宣言を拒否します。

Netron React は ESM と CommonJS の両方の宣言を提供します。testing
パッケージは、CommonJS エントリー条件のために Node.js 22.12 以降のネイティブ `require(esm)` サポートを
使用します。同じパッケージ成果物に対して
コンシューマーアプリケーションを検証し、アプリケーションごとに Titan が
1 つのインスタンスに解決されることを確認してください。ロールバック用に、以前のロックファイル、
成果物、および状態スナップショットを保持してください。古いランタイムを固定している不変の実験には、
アップグレードされた環境用の別個の登録が必要です。
記録されたハッシュを置き換えると、実験を再現するのではなく変更することになります。

Omnitron ワークスペースは、ルートマニフェストで Xec を固定しています。パッケージマニフェストとコミットされたロックファイルが、各依存関係とその整合性を特定します。ワークスペース設定ではオーバーライドとパッチを宣言しています。古いビルドを再現する際は、`vendor/` 配下に記録されたアーカイブを含め、タグ付きリリースを確認してください。これらの入力を更新する際は
依存関係チェックおよびパッケージコンシューマーチェックを実行し、Omnitron に第 2 の SSH トランスポートを追加しないでください。

Omnitron 0.4.13 以降、バックアップの復旧には Xec Core 0.13.2 の
実行所有権コントラクトが必要です。リリース準備では、バージョンを変更したりビルドを開始したりする前に、
宣言されたアプリケーション依存関係とインストール済みパッケージの両方をチェックします。
ローカルの分離ビルドでは、フローズンインストールの後にそのチェックを繰り返します。
このコントラクトを更新する際は、準備の前に必要な Xec パッケージを公開しロックファイルを
更新してください。コントラクトが欠落している場合は明示的に失敗します。既存のシールドアーカイブは、
再ビルドせずに検査または公開できます。リポジトリドライバーは引き続き固定された公開 CLI であり、
ローカルでビルドされた Xec バイナリは、必要な公開ランタイムコントラクトの代替にはなりません。

Omnitron のソースに対して開発を行うコンシューマーは、1 つのチェックアウトを指す相対 `link:`
依存関係を使用できます。そのマニフェストとワークスペースオーバーライドの整合性を保ってください。
リリースビルダーはクリーンな Git クローンでそのレイアウトを再現し、
すべてのフレームワークリンクが選択されたクローン内に解決されることを確認します。pnpm 12 の
ロックファイルには、ツールパッケージ用とアプリケーションパッケージ用の個別の YAML ドキュメントが含まれており、
リリースツールはそれらのドキュメント全体にわたってアプリケーションのインポーターグラフを読み取ります。

## ドキュメントでの作業 {#work-on-the-documentation}

任意のディレクトリに website をクローンしてください。リリース済みのレンダラーを使用して
サイトをインストール、プレビュー、またはビルドするのに、Omni のチェックアウトは必要ありません。

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

開発サーバーはローカル URL を出力します。変更を送信する前に、
website リポジトリのルートから次のチェックを実行してください。

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

本番ビルドでは、リンク切れやアンカー切れが拒否されます。ローカルの検索インデックスは
ビルド中に生成されるため、`pnpm serve` を使用して本番ビルドに対する検索をテストしてください。

ソースインベントリチェックには、さらに `src/data/api-index.json` に記録されている Omni ソースリビジョンが
必要です。文章のみを変更する場合、次のコマンドによりそのリビジョンで
別個のソースチェックアウトが作成されます。website ルートから実行し、
`OMNI_SOURCE_DIR` には未使用の保存先を指定してください。website と親ディレクトリを
共有する必要はありません。

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

これらのインベントリチェックでは、Omni ランタイムをインストールしたりビルドしたりする必要はありません。
既存のソースチェックアウトを使用する場合は、`OMNI_SOURCE_DIR` にその絶対パスを設定し、
website ルートから `pnpm check:source "$OMNI_SOURCE_DIR"` を実行する前に `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` で
コミットを確認してください。

これらのチェックは、インベントリ、CLI コマンド、パッケージのサブパス、デフォルト値、
サービス名、およびカタログのカバレッジをソースと比較します。また、生成された API インデックスを
そのチェックアウトの正確なコミットと照合して検証します。ただし、すべてのドキュメント例が
実行可能であることを保証するものではないため、変更した例は実際に実行して確認してください。

より新しい公開 API をドキュメント化する場合は、それらの変更を含むクリーンでコミット済みの
プラットフォームチェックアウトに `OMNI_SOURCE_DIR` を設定してください。website ルートから
`pnpm docs:api "$OMNI_SOURCE_DIR"` を実行し、ガイドの変更とともに生成されたインデックスを
確認してください。website をプッシュする前に、その正確な Omni コミットをプッシュしてください。CI は
ドキュメントを検証する前にそのコミットをチェックアウトし、宣言リンクもそのコミットを指します。
未公開のソースリビジョンはチェックアウト時に `upload-pack: not our ref` で失敗します。レビュー済みの
ソースをプッシュし、ピン留めを変更せずにチェックを再実行してください。サイトレンダラーおよびライブサンプルは、
引き続き website ロックファイル内のリリース済み Lumen および Prism バージョンを使用します。

## 役に立つページを書く {#write-a-useful-page}

最初に結果と前提条件を明記してください。実行可能な例には完全なファイル名を使用し、
抜粋である場合は抜粋であることを明示してください。読者に影響がある箇所では、
設定のデフォルト値、エラー、ライフサイクルの挙動、および次の運用手順を説明してください。

- センテンスケース、明示的なコード言語指定、および相対リンクを使用してください。
- サードパーティへの言及は、実際の依存関係や統合に関連するものにとどめてください。
- 中立的なサンプル名と予約済みのサンプルドメインを使用してください。
- 新規チェックアウトで解決できる公開ソースパスへリンクしてください。
- 提案には **Design RFC** と明記し、出荷済みの API と区別してください。
- 読者が見つけられるように、`src/data/sidebars.json` にページを追加してください。

## コードを変更する {#change-the-code}

パッケージの既存の規約およびリポジトリの指示に従ってください。リファクタリング時は、
置き換えられた実装、エイリアス、およびそれらの呼び出し元を同じ変更内で削除してください。
公開エクスポート、テスト、およびドキュメントを同時に更新し、公開コントラクトが変更される場合は
移行方法を記載してください。バグ修正の場合は、失敗した挙動を再現する回帰テストを追加してください。

型のみのインポートは明示的に記述し、相対 ESM インポートには `.js` 拡張子を使用してください。
リポジトリの lint およびフォーマット設定に従ってください。

## 変更を送信する {#submit-a-change}

変更したリポジトリで、対象を絞ったプルリクエストを作成してください。問題点、
変更後の挙動、および実際に実行したチェックを記載してください。コードとマニュアルを同時に
変更する必要がある場合は、関連するドキュメント PR をリンクしてください。

`fix(titan-cache): invalidate tagged entries` や
`docs(netron): explain HTTP startup` のような、わかりやすい Conventional Commits 形式のタイトルを使用してください。

## リリースプロセス {#release-process}

このリポジトリではスクリプトエンジンとして Xec を使用しています。チェックインされたレシピは、`pnpm install --frozen-lockfile` でインストールされる固定バージョンの CLI を通じて実行してください。`pnpm release` は `pnpm exec xec release` と同じエントリーポイントです。一時的なパブリッシャーや個人用のシェル設定は不要です。

実装は `.xec/commands/` 内の `release`、`release-build`、`check-packages`、`reproduce`、`update` にあります。これらはオプション、引数、および update サブコマンドを Xec に直接登録しており、別の引数パーサーや代替のリリーススクリプトは存在しません。`pnpm exec xec release --help`、`pnpm exec xec update --help`、または特定のサブコマンドの `--help` を使用してください。不明なオプション、余分な引数、および競合するリリース操作は、アクションの実行前に失敗します。

クリーンな `main` から未使用の安定版 `VERSION` を選択し、`CHANGELOG.md` の `## [Unreleased]` の下に変更内容を記録します。パッケージインベントリと計画を確認します。

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

ドライランでは、バージョンを予約せずにリモートタグとパッケージの利用可能性を確認します。完全なリリースを行う場合、指定されたパブリッシャーがオペレーターホスト上で次のコマンドを実行します。**これにより、ソースとタグがプッシュされ、パッケージが公開され、GitHub リリースが作成されます。** 実行中のサービスには影響を与えません。

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` は GitHub 上での Linux 準備をリクエストし、該当コミットにおける必須のソース CI ジョブの完了を待機します。ローカルのパブリッシャーがアップロードできるようになる前に、Xec がシールド済みバッチ（sealed batch）とタグを検証します。最終的な `complete: true` レシートは、アーカイブ、バージョン、Git リビジョン、およびリリースノートの検証後に発行されます。`--published` は、ローカルアーカイブとは独立して、公開レジストリのメタデータを GitHub タグおよびインベントリと比較します。

### ローカルでの準備 {#prepare-a-release-locally}

ローカルでの準備と後からの公開を分けて行う場合は、対象のソースコミットそのものから開始します。

```sh
pnpm exec xec release <version> --prepare
```

このコマンドは、同期された公開バージョンをコミットし、分離されたソースエクスポート内でパッケージアーカイブをビルドおよびチェックし、コンシューマー受け入れ（consumer acceptance）の後にローカルの注釈付きタグを作成します。公開には、その受け入れ済みアーカイブが使用されます。独立したビルド比較、CI、およびネイティブの移行・ロールバックは、後述の独立したランタイム適格性検証（runtime qualification）に属します。npm への公開には、その適格性検証やインストールの有効化は不要です。

プロデューサーはランタイムを一度だけビルドして凍結します。Xec は各公開パッケージを一度だけパックし、正確なソース来歴（provenance）を付与し、検証（パックされたアーカイブ内の自己完結型ソースマップを含む）を行った上で、コンシューマー受け入れの前に生成された不変バッチを保持します。コンシューマーチェックでは、まったく同じアーカイブバイトを読み込み、代替アーカイブを再パックすることは決してありません。この契約には公開済みの Xec Ops が必要です。Omnitron 0.4.45 では、ワークスペースと CLI は互換性のある Xec パッケージを `^0.13.11` に固定しています。チェックインされたロックファイルをそのまま維持してください。

受け入れに失敗した場合は、同じクリーンなコミットと入力から `--prepare` を再実行してください。Xec は `producer.json` とすべてのアーカイブを検証した後、新しいソースのみのスナップショット内で受け入れを実行します。検証ツールはインストールされますが、プロデューサーの再ビルドは行いません。最終的な `release.json` は、受け入れとクリーンアップが成功した後にのみ書き込まれます。入力の変更やアーカイブの破損は、暗黙的に別のビルドを開始するキャッシュミスではなく、明示的な拒否として扱われます。

ランタイム適格性検証では、受け入れられた最初のビルドを検証し、さらに新しいチェックアウトと凍結されたインストール環境からもう 1 回ビルドを実行します。したがって、準備とランタイム適格性検証では合計 2 回の独立したクリーンビルドが行われます。どちらも同じコミット、Node バージョン、プラットフォーム、アーキテクチャ、固定された pnpm、およびビルドポリシーを使用し、ビルドキャッシュの読み込みは無効化されます。環境はオーバーレイではなく明示的に置き換えられます。つまり、必要なシステム・ツール・キャッシュ設定および公開 Vite 入力のみが選択され、デーモン権限や周囲の Turbo 認証情報は除外されます。レシートには、認証情報の値を記録することなく、環境と設定のダイジェスト、凍結ロックファイル、およびインストール済みの Xec ドライバークロージャが紐付けられます。`NODE_OPTIONS` ではリソースおよび診断の制限を設定できますが、外部ローダーをプロデューサーに注入することはできません。両方のプロデューサーは、ネイティブの副作用キャッシュを復元することなく、チェックインされた pnpm ポリシーの下で保留中の依存関係ビルドを実行します。シールド済みランタイム、Console、および正規化されたパッケージアーカイブは一致する必要があります。準備エビデンスが欠落している、変更されている、または非互換である場合、適格性検証は停止します。CI およびネイティブジョブは、引き続きターゲット固有の独自ビルドを実行します。スタンドアロンの `pnpm check:reproducibility` ゲートは、準備が指定されていない場合に 2 回の新規ビルドを実行します。

各ワークスペースビルド内では、`pnpm build` が `scripts/ci/workspace-build.mjs` を実行し、1 つの Turbo グラフで `build` と `build:titan` を要求して、計画されたタスクと入力ハッシュを `.turbo/runs/*.json` と照合検証します。これにより、宣言された順序を維持したまま、共有の前提条件が 1 回だけ実行されます。`pnpm exec xec verify --ci --serial` は、制約のあるビルダーを分離する際に `--concurrency=1` と `--workspace-concurrency=1` を指定して検証スイートを実行します。フルワークスペーステストジョブは、そのビルドを完了してから `TURBO_FORCE=true` で `pnpm test:ci --only` を実行します。すべての通常パッケージテストはキャッシュされた結果を復元せずに実行され、ビルドの前提条件はすでに揃っています。通常の開発者向けコマンド `pnpm test:ci` は引き続き前提条件をビルドします。これらの仕組みにより重複作業が排除されますが、実際のリリース所要時間はローカルおよびリモート実行の完了状況に依存します。

CI の再現性ジョブは、この同じ凍結ワークスペースをインストールしてから `pnpm check:reproducibility` を実行し、固定された Xec エンジンを呼び出します。新しいランナーは、グローバルにインストールされた Xec や他のジョブのビルド出力に依存しません。

マネージドインストールの移行に向けたランタイム適格性検証を実行します：

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` は CI 用に対象のソースブランチのみをプッシュします。Git への公開を別途行う場合は省略してください。独立したビルド比較、CI、およびネイティブの移行・ロールバックは並列で実行されます。`.xec/release-policy.mjs` は CI エグゼキューターと厳密な Node バージョンを選択します。このリポジトリは GitHub Actions を使用していますが、アプリケーションのデプロイに GitHub は必須ではありません。

適格性検証では、すべての結果を候補コミット、以前のバックエンド、ポリシー、およびビルド Node バージョンに紐付けます。これには、構成されたすべての CI ジョブと、構成されたすべての Node バージョンでのネイティブ移行およびロールバックが必要です。これらのチェックによってランタイム更新が許可されます。npm の受け入れだけではこれらを満たしたことになりません。失われたワークフローディスパッチ応答は、保存されたインテントによって照合・調整されるため、コマンドを再実行しても重複してディスパッチされることはありません。失敗したネイティブ実行は失敗状態のまま残ります。GitHub の実行を明示的にリトライする前に原因を調査してください。適格性検証が再開されると、Xec はその新しい試行（attempt）を監視します。

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

準備エビデンスは `.release-artifacts/qualification/<commit>/preparation/` 配下に保持されます。ランタイムの `BUILD.json` は生成を記録し、`PREPARATION.json`、`sdk/`、および `sdk-inventory.json` は Xec が受け入れ済みバッチをシールドした後にのみ確定されます。`BUILD.json` だけではコンシューマー受け入れや公開権限の根拠にはなりません。適格性検証ディレクトリには、各ステージのエビデンスを含む `qualification.json` に加え、受け入れられた独立ビルドの `QUALIFICATION.json`、ランタイム、および SDK アーカイブが保持されます。再開時には、完了済みのステージが再検証されて再利用されます。部分的なビルドディレクトリは完了したレシートとは見なされません。`--qualify` を再実行するとこのランタイム適格性検証が再開され、パッケージの公開は行われません。

`pnpm exec xec release <version> --status` は、ビルド、ワークフローのディスパッチ、またはレシートの変更を伴わずに、受け入れ済みの npm アーカイブと公開レシートを確認します。これはランタイムの有効化準備状況ではなく、公開準備状況を報告します。

ネイティブ CI は、実際にテストされた Linux ランタイムを保持します。Xec はそれらをダウンロードし、ソース、実行（run）、試行（attempt）、アーカイブチェックサム、およびランタイムダイジェストを検証して、Omnitron のアーカイブバリデーターで展開します。外部ビルドボリュームを使用するには、リリースチェックアウト、一時ディレクトリ、およびパッケージマネージャーのキャッシュをそのボリューム上に配置してください。Unix 環境では、Xec は `.release-artifacts` とそのバージョンディレクトリが、リリースオペレーターが所有するモード `0700` の実ディレクトリであることを要求します。`origin` がプロジェクトリポジトリを指している状態で、そのチェックアウトから完了させてください。

パッケージ準備では、CLI と Netron React の組み合わせ、完全な公開 SDK、および単体の Lumen をそれぞれ検証します。Lumen の SSR、MCP、およびブラウザーチェックでは、インストールされたパッケージとそのオプショナル依存関係が使用されます。`.release-artifacts/<version>/<commit>/` 配下の `release.json`、SHA-512 ダイジェスト、および `NOTES.md` を確認してください。

シールド済みバッチを公開します：

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

公開時には、受け入れ済みのアーカイブインベントリ、正規のプロデューサーおよび受け入れレシート、ソースコミット、レシピ、ポリシー、および依存関係ロックファイルが検証されます。受け入れの欠落、クリーンアップの不完了、またはエビデンスの変更がある場合は公開が阻止されます。公開プロセスではビルド、コンシューマーチェック、またはランタイムツリーのハッシュ計算は再実行されません。また、公開プロセスは記録されたプロデューサーとは異なる Node バージョンや環境を使用できます。

シールド済みアーカイブをアップロードできるのはマネージドパブリッシャーのみです。GitHub ワークフローは依存関係を匿名でダウンロードするため公開は行えません。別途準備されたバッチであっても、ローカルのオペレーターは `main` 上の対象リビジョンに対するソース CI プッシュが成功している必要があります。

### レジストリアクセスとリカバリ {#browser-approval-for-a-package-batch}

元のバージョンコミット、注釈付きタグ、および `.release-artifacts/` ディレクトリを保持してください。残っている手順を判断するには `pnpm exec xec release "$VERSION" --status` を使用します。

| 観測された状態 | 次のステップ |
| --- | --- |
| `waiting-for-preparation` | 記録された GitHub リクエストを特定するため、同じコミットで元の `--ship --managed-registry` を再実行します。 |
| `awaiting-acceptance` | ローカル準備の場合は `--prepare` を再実行します。Xec は封印されたアーカイブを再利用します。 |
| `prepared` | `--finish --managed-registry` を使用します。Xec はタグをプッシュする前にバッチ全体を確認します。 |
| `partial-publication` | 元のアップロードレシートを確認します。不明点を解消した後、正確なリモートタグを指定して `--resume --managed-registry` を使用します。 |
| `registry-receipts-complete` | `--published` で検証します。GitHub リリースが欠落している場合は別途リカバリします。 |

結果が不明なアップロードは、すでに成功している可能性があります。続行する前にレジストリ運用者に保存されているバージョンを確認してください。ジャーナルはそのまま保持してください。テストとして 2 回目のアップロードを行うことは安全ではありません。

欠落した GitHub リリースをリカバリするには、`CHECKOUT` に元のタグのクリーンなチェックアウト（元のアーカイブ、ノート、およびレシートを含む）のルートを設定します。現在のドライバーはタグとダウンロードされたアーカイブを検証し、GitHub リリースを作成できます。パッケージのアップロードや既存リリースの変更はできません。

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### 未提出の下書きを修正する {#correct-an-unsubmitted-draft}

ローカル準備の後に検証（qualification）で不具合が見つかった場合は、元のアーカイブとともに同一リポジトリのクリーンなチェックアウト内に準備済みコミットを保持してください。修正を `main` にコミットした後、`main` から `pnpm exec xec release <version> --supersede <old-checkout>` を実行します。Xec は古い封印済みアーティファクトを検証し、公開ジャーナルやリモートタグの存在を拒否したうえで、compare-and-swap によって古いローカルタグを削除する前に注釈付きオブジェクトを `refs/release-attempts/` 配下に保持します。npm バージョンやリモート参照を変更することは決してありません。その後、新しいコミットで準備を再実行してください。すでに提出されたリリースについては、まったく同じバイト列で再開するか、新しいバージョンを使用する必要があります。

### マネージドコントローラーのアップデート {#managed-controller-updates}

Xec は Omnitron の既存のライフサイクル API を通じてアップデートを調整します。デーモンがロールチェック、イミュータブルなランタイムピン、操作ロック、進捗状況、およびロールバックを管理します。Xec は SSH 経由でサービスを停止したり、別のプロセスオーナーを実装したりしません。

検証済みのチェックアウトから、公開済みリリースバージョンに対して選択した登録済みリモートノードを準備します。

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

このレシピは保持されたネイティブランタイムをインポートし、一致するバリアントをステージングして、永続的な Omnitron プランを返します。この段階では有効化は行われません。適用する前にそのプランと影響を確認してください（確認済みプランに一致する `--release <version>` を指定し、マネージドレジストリからプルする場合は `--managed-registry` も指定します）。

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

プランニングの前に公開済みバージョンを検証（qualify）したりコミットのランタイムを取得したりするには、`pnpm exec xec update qualify <version>` または `pnpm exec xec update fetch <commit>` を使用します。

ブロックされた操作や結果が不明な操作はレシートを保持し、コントローラーの理由とともに非ゼロの終了ステータスを返します。マイグレーションの非互換性には別途データベース移行が必要であり、レシピがその拒否をバイパスすることはありません。

既知のプランニングリクエストを再利用するには `--request-id <uuid>` を使用します。有効化のレスポンスが失われた場合は、その ID を調査または調整（reconcile）してください。有効化を盲目的に再実行してはいけません。別のビルダーで検証済みのランタイムは `--runtime <directory>` で指定できます。`--cli <executable>` はフリートコントローラー CLI を選択します。

完了したローカル開発バッチには、ネイティブの local-sync コマンド（ローカルスタックのスコープに変更がない場合は `local-auto`）を使用します。

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

準備を実行すると、スーパービジョン、Console、および正確なローカルスタック選択内容のレビューが返されます。ダイジェストを適用するとそれらのアプリケーションが再起動される場合があるため、まず適用範囲とリカバリの制限を確認してください。中断後はステータスを確認してください。候補がすでにレビュー済みの状態を提供している場合は、`local-sync --review <sha256> --reconcile` を使用します。これにより、何も再起動せずに完全な受け入れを観測できます。必要に応じて `local-sync --review <sha256> --rollback` で復元を要求してください。期限切れの受け入れ観測は未確認のままとなり、それ自体で別の再起動を認可することはありません。バッチ間で検証済みビルドを保持するには `OMNITRON_DEV_CACHE` を設定するか `--cache-dir` を使用します。ステータス確認、調整（reconciliation）、およびリカバリは保持された証跡を再利用し、ビルドを開始しません。補助的なローカルコマンドには、`local-stage`（適用せずに候補アーティファクトをステージングする）、`local-cleanup`（ビルドキャッシュを確認する `--status`、または最新の 5 バージョン、最近アクセスされたツリー、およびアクティブ／ロールバック／Docker 参照を保護しながら `$OMNITRON_HOME/runtime/releases/` 配下の未参照のインストール済みランタイムを廃止する `--installed --status` および `--installed --review <sha256>`）、`revalidate`（封印された `--reader-commit` CLI 経由で `stack revalidate --checkout-restart` を実行する）、`reattest`（1 つのローカルプロジェクトの preserve launch を確認する）、および Console コンテナの予約を管理する `local-sync --reserve-console` / `--discard-console` が含まれます。クリーンなローカルコミットは `.runtime-build.lock` 配下の検証済みで凍結された `node_modules` ツリーを再利用し、ビルド領域チェックは 2 秒ごとに空き容量をサンプリングします（macOS ディスクイメージのバッキングボリュームの自動検出を含みます。1〜8 GiB にクランプされる 1/64 容量下限は `OMNITRON_DEV_CACHE_RESERVE_MIB` で引き上げることができます）。

無人の Linux デプロイメントおよび直接のコールド A→C ホストシステム置換には、統合デプロイコマンドとランチャージェネレーターを使用します。

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
```

`xec update deploy` は `kind: 'platform'`（直接の A→C Linux 移行）、`kind: 'owner'`（ホストの Ingress メンテナンスを伴うプロジェクト提供の `ownerAdapter`）、および登録済みスタックポリシー（`stackAuto`）を処理します。`xec host-client` は、`runuser` 経由で root 権限を落として登録済みサービスアカウントの CLI を実行する `0700` ランチャーを書き出します。

バックエンドのみの移行では、以下の個別コマンドによって実行オーナーが保持されます。Xec はアドミッションチェックがその要件を理解できるように、封印された候補独自の Node と CLI を実行します。これらのローカルの check/apply 操作では、`--cli` で古い CLI を代用することはできません。

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

これらのコマンドは実行オーナーを保持します。必要なオーナー、guardian、またはスキーマの移行は Omnitron によって報告され、それぞれ独自のレビュー済みプランに従う必要があり、バックエンドのアップデートに暗黙的に組み込まれることはありません。Console コンテナのアップデートも、デプロイ構成で必要な場合は個別のサービス操作となります。

CI リハーサルは、ループバックレジストリに対して実際の Xec CLI を通じてリリースを実行します。部分的な公開、遅延可視性、競合するダイジェスト、および正確な Git ref を網羅します。Qualification テストは、失敗およびスキップされたジョブ、失われたディスパッチレスポンス、再開されたビルド、および不完全な証跡をカバーします。アップデートテストは、プランニングがバックエンドを有効化できないこと、および結果が不明な有効化が繰り返されないことを検証します。

## 問題を報告する {#report-a-problem}

パッケージバージョン、Node.js バージョン、オペレーティングシステム、期待される動作、観測された動作、および最小限の再現手順を添えて、[ソースの Issue](https://github.com/omnitron-dev/omni/issues/new) に報告してください。ドキュメントの問題は[ウェブサイトのリポジトリ](https://github.com/omnitron-dev/website/issues/new)に報告してください。セキュリティに関する報告は、[セキュリティポリシー](./security.md)に従ってください。

コントリビューションにはプロジェクトの MIT ライセンスが適用されます。
