---
id: "ja/lumen/this-site"
slug: "/ja/docs/lumen/this-site"
title: "このマニュアルの構築方法"
description: "omnitron.dev がページ、ローカル検索、Markdown エクスポートをどのようにビルド、検証、公開しているかを紹介します。"
locale: "ja"
canonicalId: "lumen/this-site"
canonicalSha256: "49b182d3f56d0d06"
---

# このマニュアルの構築方法 {#how-this-manual-is-built}

このリポジトリでは、Lumen の標準 CLI を使用しています。レイアウトには Lumen のナビゲーションコンポーネントと、Omnitron Console でも使われている共通の Prism アイデンティティを採用しています。

## ビルドの仕組み {#the-build-path}

1. ネイティブの Xec `build` タスクが Lumen を実行し、出力されたルートを検証します。`lumen.config.ts` ではドキュメントとページのディレクトリ、SSR レイアウト、共有アイランドレジストリ、クライアントエントリーを宣言します。
2. Lumen がコーパスを解析し、公開ルートを解決して内部リンクおよびアンカーをチェックします。
3. 一般公開向けのプロジェクションにより、HTML、検索機能、Markdown エクスポートが提供されます。
4. 登録された React のサンプルは、遅延モジュールを含め、ビルド時にページコンテキストとともにレンダリングされます。Vite が宣言されたクライアントエントリーをバンドルし、`LumenShell` はインタラクティブな要素への置き換えが確定するまで静的プレビューを表示し続けます。
5. 完全なインベントリが書き込まれた後、完成した世代が以前の出力を置き換えます。コンテンツチェックに失敗した場合は、以前の世代が保持されます。

この静的マニュアルの閲覧や検索に、アプリケーションの RPC は必要ありません。

ビルド、チェック、プレビュー、開発、コーパスエクスポートの各コマンドは、`import.meta.glob` や生ソースのインポートを含む同じ実行可能プロジェクトグラフを読み込みます。プログラムによる統合では `withLumenProject(root, async ({ config, build }) => { ... })` を使用し、そのコールバックが返る前に処理を完了します。

Vite は信頼された設定、レイアウト、レンダラーをまとめてコンパイルします。ローカルコンポーネントとインポートされたパッケージは、プロジェクトの React ピア依存関係を共有します。Lumen はビルドおよびプレビュー起動時に、遅延インポートを含むコンパイル済みサーバーモジュールをメモリ内に保持します。これにより JavaScript チャンクごとの書き込みを削減できます。公開ファイル、インベントリ、プレビュースナップショットには引き続きディスク容量が必要です。

ブラウザー向けリソースは `clientEntry`、`stylesheets`、または `publicDir` を通じて取り込まれます。サーバーレイアウトや登録済みサンプルからインポートされた CSS（相対パスのフォントや画像を含む）も、同じ検証済み出力世代に含まれます。コンパイラは遅延モジュール境界を保持するため、関係のない静的プレビューのビルド中に遅延ブラウザーコンポーネントが評価されることはありません。サーバー側 JavaScript でリソース URL をインポートする場合は、インラインアセットまたは明示的な公開 URL が必要です。出力ファイルが競合した場合、ビルドは失敗します。

### ブラウザーが使用するフォントのプリロード {#client-asset-url}

クライアントのスタイルシートが `./book.woff2` を参照しており、そのファイルがレイアウトモジュールの隣に配置されているとします。クライアントビルドでは、ファイル名にコンテンツハッシュが付与されてリネームされる場合があります。サーバーレイアウトでは `clientAssetUrl` を使って出力後の URL を取得し、プリロードとスタイルシートが同じファイルをリクエストするようにします。

```tsx
import type { LumenPageLayoutProps } from '@omnitron-dev/lumen';

export function Layout({ children, clientAssetUrl }: LumenPageLayoutProps) {
  const source = new URL(import.meta.resolve('./book.woff2'));
  const href = clientAssetUrl?.(source);
  return <>
    {href && <link rel="preload" as="font" type="font/woff2"
      crossOrigin="anonymous" href={href} />}
    <main>{children}</main>
  </>;
}
```

この参照によって新しいファイルが出力されることはありません。返される URL にはすでにデプロイプレフィックスが含まれています。バイナリがインライン化されている場合、ソースが複数の出力にマッピングされる場合、ファイルが存在しない場合、またはクライアントにビルドメタデータがない場合は、プリロードを省略してください。ブラウザーのネットワークパネルで `woff2` で絞り込み、初回アクセス時にプリロードと CSS が同じリクエストを共有していることを確認できます。

同じアセットディレクトリ内にある同一のサーバー用・クライアント用スタイルシートについては、Lumen は両方の位置で 1 つの URL を再利用できます。両方のリンクを保持することでカスケードが維持されます。異なるディレクトリでは相対 URL の解決結果が異なる可能性があるため、それらのリソースは分離されたままになります。

Lumen はページのレンダリング時に Prism の[テーマ初期化処理](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr)および[サイドバー配置](../frontend/prism/components.md#sidebar-position)も収集します。どちらも別途サイトスクリプトを用意する必要はありません。

### 完全な世代の置き換え {#replace-generation}

公開処理では、以前の出力を移動する前に小さなリカバリジャーナルを永続化します。処理が中断された場合、次回のビルドまたはサーブ時に所有権とファイルハッシュを検証したうえで、完全な新しい世代を保持するか、完全な以前の世代を復元します。`lumen serve` はシャットダウンまで検証済みスナップショットを保持するため、後続のビルドをプレビューするには再起動してください。リビルド中は別の開発サーバーを可変出力ディレクトリに向けないでください。これはローカルの macOS または Linux ファイルシステムにおけるリカバリ可能なディレクトリ置き換えであり、リネーム時のわずかな隙間が発生します。Windows 環境での公開はサポートされていません。

## インタラクティブな機能 {#what-is-interactive}

- ヘッダーから Lumen のローカル検索ダイアログを開けます。
- 通常の Prism サンプルは、初期プレビューとソースコードを静的 HTML 内に含んでいます。操作コントロールはハンドラーの準備が整った時点で有効になります。即時実行サンプルでは非同期読み込みが Lumen の外側境界まで到達し、そこで完全な静的プレビューが保持されるため、読み込み中プレースホルダーに置き換わることはありません。ブラウザー専用ライブラリを必要とするサンプルでは、ビルド時に黙って失敗するのではなく、明示的に **Load example** ボタンを表示します。
- [Lumen アーキテクチャエクスプローラー](./architecture.md#explore-the-pipeline)は、同じ Prism サンプルレジストリを使用して、再現可能なコンパイラ／コーパス出力と実際のローカル React インタラクションを表示します。
- API インデックスでは、生成された公開シンボルをパッケージ、インポートパス、種類で絞り込めます。
- オーサリングガイドでは、制限された QuickJS ワーカー内で編集可能な JavaScript を実行し、実際のブラウザーエンジンを使って Mermaid ダイアグラムをレンダリングします。
- 型注釈と数式組版はビルド時に生成されるため、JavaScript がなくても読むことができます。
- テーマメニューでは Light、Dark、System を選択できます。選択したモードは記憶され、System は OS の設定変更に追従します。共有カラートークンはクライアントのマウント前に適用され、PrismProvider がライブのテーマ更新を管理します。
- ヘッダーのマークはホバーまたはキーボードフォーカス時に展開し、その後元に戻ります。視差効果を減らす設定（reduced motion）が有効な場合は静止したままになります。
- API インベントリは、そのアイランドがページ上に存在する場合にのみ取得されます。
- アクティブなセクションは、デスクトップとモバイルの両方でドキュメントのスクロールに追従します。パンくずリストは公開済みの親ページへリンクします。狭い画面では **On this page** からセクションリンクと Markdown エクスポートを開けます。セクションのないページでは **Page options** が表示されます。
- Previous と Next は左側のメニューの閲覧順に従います。リンクがカテゴリー境界をまたぐ場合、移動方向の行に遷移先のカテゴリー名が表示されます。
- ナビゲーションとページ本文は通常のリンクと静的 HTML のまま維持されます。テーマと検索のコントロールはクライアントハンドラーの準備ができてから有効になりますが、ドキュメントとナビゲーション自体は JavaScript なしでも利用できます。

API インベントリは公開パッケージマニフェストと TypeScript の再エクスポートから生成されます。各エントリーポイントにガイドが存在することは検証しますが、すべての動作に完全なサンプルがあることを保証するものではありません。

## 人にもツールにも扱いやすいページ {#a-page-for-people-and-tools}

このセクションのインタラクティブな閲覧形式タブおよび Markdown ミラーへの直接リンクには、Lumen 0.4.8 以降が必要です。

オーサリングガイドの閲覧形式を選択してください。3 つのリンクはすべて静的ドキュメントの一部です。矢印キーでタブを切り替え、Home キーと End キーで先頭または末尾へ移動できます。

:::tabs{label="公開閲覧形式"}
:::tab{label="HTML" value="html"}
ダイアグラムやプレイグラウンドを試すには、[オーサリングガイド](./authoring.md)をご利用ください。
:::
:::tab{label="Markdown" value="markdown"}
テキストやコードを再利用するには、[Markdown 版のオーサリングガイド](/ja/docs/lumen/authoring.md)をお読みください。
:::
:::tab{label="エージェント向けインデックス" value="agents"}
公開ドキュメントは[エージェント向けインデックス](https://omnitron.dev/llms.txt)から検索できます。
:::
:::

以下の Markdown でこのタブグループを生成できます。1 ページ内の複数のグループで同じ選択状態を読者に追従させたい場合は、共通の `syncKey` を追加してください。対応する選択肢には同じ `value` を指定します。

```markdown
:::tabs{label="Public reading formats"}
:::tab{label="HTML" value="html"}
Use the [authoring guide](./authoring.md) to try the diagram and playground.
:::
:::tab{label="Markdown" value="markdown"}
Read the [authoring guide as Markdown](/docs/lumen/authoring.md) to reuse its text and code.
:::
:::tab{label="Agent index" value="agents"}
Find public documents in the [agent index](https://omnitron.dev/llms.txt).
:::
:::
```

## 公開リンクの維持 {#preserving-public-links}

移行処理では、以前にビルドされたサイトのルートとアンカーのインベントリを `migration/url-contract.json` に記録します。検証では、新しい出力をそのコントラクトと比較し、フラグメントターゲットを含めて出力 HTML 内の内部リンクをチェックします。コンテンツを変更する際は、外部から参照される有用なアンカーを維持するか、レビュー済みの明示的なリダイレクトを用意する必要があります。

### レイアウト、検索、移行用パッケージ {#layout-search-and-migration-packages}

このサイトは `@omnitron-dev/lumen-ui` からページシェルとローカル検索を構成し、`@omnitron-dev/lumen-migrate` によって Docusaurus とのルートパリティを維持しています。

| エントリーポイント | 主なエクスポート |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` および `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

コマンドラインから `@omnitron-dev/lumen-migrate` を実行すると、既存の Docusaurus コーパスを変換し、ルートとアンカーの完全なパリティを検証できます。

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**移行コントラクトと安全境界（`@omnitron-dev/lumen-migrate`）:**

- **ステージングとターゲットの所有権:** `docusaurus` はまず非公開の `.lumen-migrate-stage-*` ディレクトリにファイルを変換し、ルート／アンカーのパリティを検証してから、**まだ存在しない** `targetDir` を排他的に確保します（`mkdir` モード `0700`。空であっても既存のディレクトリやシンボリックリンクは拒否され、親ディレクトリはあらかじめ存在している必要があります）。`targetDir` へのコピーはアトミックなディレクトリスワップでは**ありません**。コピーに失敗した場合、運用者が調査できるようステージングパスと確保済みの不完全なターゲットの両方が保持されます。ソースとターゲットは重複しない別個の物理パスでなければならず、ソースは読み取り専用のまま維持されます。
- **変換範囲と制限:** `<sourceDir>/docs` が存在する場合はそれを選択し（存在しない場合は `<sourceDir>`）、`.md`/`.mdx`/`.pdx` ファイルを `.pdx` に変換し、その他のアセットはバイト単位でそのままコピーします。設定およびサイドバーの解析は厳格に静的であり、動的な JS/TS 式は明示的にエラーとなります。また、カスタム React コンポーネント、プラグイン、テーマ、`package.json` は変換されません。受け入れ上限（`DOCUMENTATION_LIMITS`）により、入力は `10,000` エントリー、階層 `64` レベル、1 ファイルあたり `16 MiB`、合計 `128 MiB` に制限されています。`verify` は、ルートの欠落やアンカーのパリティ不一致が 1 件でも見つかると終了コード `1` で終了します。主なエクスポート型には、`MigrationOptions`、`MigrationResult`、`ParityReport`、`ConvertedLumenConfig`、`DocusaurusConfigInput`、`CrawledProjectUrls`、および `SidebarItem` 共用体型（`SidebarDocItem`、`SidebarCategoryItem`、`SidebarLinkItem`、`SidebarAutogeneratedItem`）が含まれます。

## インタラクティブガイドの仕組み {#interactive-guides}

[HTTP ウォークスルー](../getting-started/quickstart.md#inside-the-call)では、公開済み SDK からキャプチャした 2 つの呼び出しを使用しています。どちらも同じローカルの Titan サービスに送信され、クライアントが要求するバージョンだけが変わります。ライブの API がなくても、リクエスト、レスポンス、および対応する識別子をページ上に表示できます。

[スタックコマンドビルダー](../omnitron/cli.md#inspect-one-stack)は、ブラウザー上でスタック名や読み取り専用オプションを整形します。Lumen がサーバー上でサンプルをレンダリングし、読者がその箇所に到達したときにコントロールを有効化します。レイアウトには共通の Prism パレット、見出しナビゲーション、コピーコントロールが使用されています。共通の SSR スタイルはビルドごとに 1 回だけフィンガープリントが付与されます。通常のコードリストでは余分な行ラッパーが省略されますが、注釈付きサンプルでは保持されます。

## ソースと配布 {#source-and-distribution}

ウェブサイトとフレームワークは別々のリポジトリとして管理されています。読者はアカウントなしで HTML、Markdown、およびエージェントインデックスを利用できます。Pages のビルドは、[Omnitron レジストリ](../getting-started/package-registry.md)から匿名でパッケージをダウンロードします。パッケージマネージャーのアーカイブをロックファイルと照合して検証し、ロックされたパッケージのバージョンを OSV でチェックします。検証に合格した静的出力のみが Pages に公開されます。

CI はウェブサイトのロックファイルからリリース済みの Lumen と Prism のバージョンをインストールし、`src/data/api-index.json` に記録された厳密な Omni コミットに対してドキュメントを検証します。そのコミットには新しいプラットフォーム API を含めることができますが、ウェブサイトをプッシュする前に GitHub 上ですでに利用可能になっている必要があります。API インデックスでは、宣言リンクに同じリビジョンが使用されます。ローカルでのソースチェックが成功しても、CI がそれを取得できることの証明にはなりません。

開発用チェックアウトには通常の Omnitron SDK ワークフローを使用し、配布にはリリース済みのパッケージバージョンを使用してください。未公開の SDK 候補は明示的に適格性検証を行う必要があります。ローカルの依存関係リンクは、再現可能なレジストリインストールの根拠にはなりません。ライブサンプルは、ロックされたレンダラーで動作する必要があります。

プロジェクトのワークフローについては[コントリビュートガイド](../community/contributing.md)を、サポート対象バージョンについては[互換性](../reference/compatibility.md)を参照してください。


## 関連項目 {#see-also}

- [Lumen アーキテクチャ](./architecture.md)
- [動作ショーケース](./showcase.md)
- [エンジニアリング比較](./comparison.md)
- [オーサリング](./authoring.md)
