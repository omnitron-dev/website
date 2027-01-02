---
id: "ja/lumen/this-site"
slug: "/ja/docs/lumen/this-site"
title: "このマニュアルのビルド方法"
description: "omnitron.dev がページ、ローカル検索、Markdown エクスポートをどのようにビルド、検証、公開しているかを説明します。"
locale: "ja"
canonicalId: "lumen/this-site"
canonicalSha256: "2411a0b353e9e176"
---

# このマニュアルのビルド方法 {#how-this-manual-is-built}

このリポジトリは Lumen の標準 CLI を利用しています。レイアウトには、Lumen のナビゲーションコンポーネントと、Omnitron Console で使用されている共通の Prism アイデンティティを採用しています。

## ビルド経路 {#the-build-path}

1. ネイティブの Xec `build` タスクが Lumen を実行し、出力されたルートを検証します。`lumen.config.ts` では、ドキュメントおよびページディレクトリ、一貫したブラウザータブタイトルのための `titleTemplate: '{title} · {site}'`、全 16 ロケールにわたる 1 MiB ごとの分割パートによる言語別 `llms-full.txt` カタログを生成する `llmsFull: { mode: 'split', maxBytes: 1_048_576 }`、SSR レイアウト、共有アイランドレジストリ、およびクライアントエントリーを宣言しています。
2. Lumen はコーパスを解析し、公開ルートを解決して、内部リンクおよびアンカーをチェックします。
3. 公開オーディエンス向けのプロジェクションにより、HTML、検索データ、Markdown エクスポートが生成されます。
4. 登録された React のサンプルは、遅延モジュールを含め、ビルド時にページコンテキストとともにレンダリングされます。Vite は宣言されたクライアントエントリーをバンドルし、`LumenShell` はインタラクティブな置換処理がコミットされるまで静的プレビューを表示したまま維持します。
5. すべてのインベントリが書き込まれた後、完了した世代が以前の出力を置き換えます。コンテンツチェックに失敗した場合は、前の世代が保持されます。

この静的マニュアルを読んだり検索したりするのに、アプリケーションの RPC は不要です。

ビルド、チェック、プレビュー、開発、およびコーパスエクスポートの各コマンドは、`import.meta.glob` や生ソースのインポートを含め、同一の実行可能なプロジェクトグラフを読み込みます。プログラムからの連携では `withLumenProject(root, async ({ config, build }) => { ... })` を使用し、そのコールバックが返る前に処理を完了させます。

Vite は信頼された設定、レイアウト、レンダラーをまとめてコンパイルします。ローカルコンポーネントとインポートされたパッケージは、プロジェクトの React ピア依存関係を共有します。Lumen はビルド中およびプレビュー起動時に、遅延インポートを含むコンパイル済みサーバーモジュールをメモリ上に保持します。これにより JavaScript チャンクごとのディスク書き込みを省けます。ただし、公開ファイル、インベントリ、プレビュースナップショットには引き続きディスク容量が必要です。

ブラウザーリソースは `clientEntry`、`stylesheets`、または `publicDir` を通じて取り込まれます。サーバーレイアウトや登録済みサンプルからインポートされた CSS（相対パスのフォントや画像を含む）も、同じ検証済み出力世代に含まれます。コンパイラは遅延モジュールの境界を保持するため、無関係な静的プレビューのビルド中に遅延ロードされるブラウザーコンポーネントが評価されることはありません。サーバー側 JavaScript でリソース URL をインポートする場合は、インラインアセットまたは明示的な公開 URL が必要であり、出力ファイルが競合するとビルドは失敗します。

### ブラウザーが使用するフォントのプリロード {#client-asset-url}

クライアントのスタイルシートが `./book.woff2` を参照しており、そのファイルがレイアウトモジュールの隣に配置されているとします。クライアントビルドでは、コンテンツハッシュを付与してファイル名が変更されることがあります。サーバーレイアウトで `clientAssetUrl` に出力 URL を問い合わせることで、プリロードとスタイルシートが同じファイルをリクエストするようにできます。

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

この参照によって新しいファイルが出力されることはありません。返される URL にはすでにデプロイプレフィックスが含まれています。バイナリがインライン化されている場合、ソースが複数の出力にマッピングされている場合、ファイルが存在しない場合、またはクライアントにビルドメタデータがない場合は、プリロードを省略してください。ブラウザーのネットワークパネルで `woff2` をフィルタリングし、初回アクセス時にプリロードと CSS が同じリクエストを共有していることを確認できます。

同じアセットディレクトリ内にある同一のサーバー用・クライアント用スタイルシートに対して、Lumen は両方の位置で 1 つの URL を再利用できます。両方のリンクを保持することでカスケードが維持されます。異なるディレクトリでは相対 URL の解決結果が変わる可能性があるため、それらのリソースは分離されたままになります。

また、Lumen はページのレンダリング中に Prism の[テーマ初期化処理](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr)と[サイドバー位置調整](../frontend/prism/components.md#sidebar-position)を収集します。どちらも別途サイトスクリプトを用意する必要はありません。

### 完全な世代の置き換え {#replace-generation}

公開処理では、以前の出力を移動する前に小さなリカバリジャーナルを永続化します。処理が中断された場合、次回のビルドまたはサーブ時に所有権とファイルハッシュを検証してから、完全な新世代を保持するか、完全な前世代を復元します。`lumen serve` はシャットダウンまで検証済みスナップショットを保持するため、以降のビルドをプレビューするには再起動してください。リビルド中は、別の開発サーバーを可変の出力ディレクトリに向けないでください。これはローカルの macOS または Linux ファイルシステム上での復元可能なディレクトリ置換であり、リネーム時にごく短い隙間が生じます。Windows での公開はサポートされていません。

## インタラクティブな機能 {#what-is-interactive}

- ヘッダーから Lumen のローカル検索ダイアログを開けます。
- 通常の Prism サンプルには、初期プレビューとソースコードが静的 HTML に含まれています。ハンドラーの準備が整うとコントロールが有効になります。即時実行のサンプルでは、非同期読み込みが Lumen の外側境界まで到達し、完全な静的プレビューが維持されます（ローディング用のプレースホルダーに置き換わることはありません）。ブラウザー専用ライブラリを必要とするサンプルは、ビルド時に暗黙的に失敗するのではなく、明示的に **サンプルを読み込む** を提供します。
- [Lumen アーキテクチャエクスプローラー](./architecture.md#explore-the-pipeline)は、同じ Prism サンプルレジストリを使用して、再現可能なコンパイラ／コーパス出力と実際のローカル React インタラクションを表示します。
- API インデックスでは、生成された公開シンボルをパッケージ、インポートパス、種類でフィルタリングできます。
- オーサリングガイドでは、制限付きの QuickJS ワーカー内で編集可能な JavaScript を実行し、実際のブラウザーエンジンで Mermaid 図をレンダリングします。
- 型注釈と数式組版はビルド時に生成され、JavaScript が無効でも読める状態を保ちます。
- テーマメニューでは「ライト」、「ダーク」、「システム」を選択できます。選択したモードは記憶され、「システム」は OS の設定変更に追従します。共通のカラートークンはクライアントのマウント前に適用され、動的なテーマ更新は PrismProvider が担当します。
- ヘッダーのマークは、ホバーまたはキーボードフォーカス時に展開し、その後元の状態に戻ります。視差効果を減らす設定が有効な場合は静止したままになります。
- API インベントリは、そのアイランドがページ上に存在する場合にのみ取得されます。
- アクティブなセクションはデスクトップとモバイルの両方でドキュメントに追従します。パンくずリストは公開済みの親ページへリンクしています。狭い画面では、**このページの内容**からセクションリンクと Markdown エクスポートを開けます。セクションを持たないページでは**ページオプション**が表示されます。
- 「前へ」と「次へ」は、左メニューの閲覧順に追従します。リンクがカテゴリーの境界を越える場合、方向表示行に遷移先のカテゴリー名が表示されます。
- ナビゲーションとページコンテンツは通常のリンクと静的 HTML のまま維持されます。テーマと検索のコントロールはクライアントハンドラーの準備後に有効になり、ドキュメントとナビゲーション自体は JavaScript なしでも利用できます。

API インベントリは、公開パッケージのマニフェストと TypeScript の再エクスポートから生成されます。各エントリーポイントにガイドがあることは検証されますが、すべての振る舞いに完全なサンプルが存在することまで保証するものではありません。

## 人にもツールにも優しいページ {#a-page-for-people-and-tools}

このセクションのインタラクティブな閲覧形式タブおよび直接 Markdown ミラーリンクには、Lumen 0.4.8 以降が必要です。

オーサリングガイドの形式を選択してください。3 つのリンクはすべて静的ドキュメントの一部です。矢印キーでタブを切り替え、Home キーおよび End キーで最初または最後のタブへ移動できます。

:::tabs{label="公開閲覧形式"}
:::tab{label="HTML" value="html"}
図やプレイグラウンドを試すには、[オーサリングガイド](./authoring.md)をご利用ください。
:::
:::tab{label="Markdown" value="markdown"}
テキストやコードを再利用するには、[Markdown 版のオーサリングガイド](/ja/docs/lumen/authoring.md)をお読みください。
:::
:::tab{label="エージェントインデックス" value="agents"}
公開ドキュメントは[エージェントインデックス](https://omnitron.dev/llms.txt)から探せます。
:::
:::

以下の Markdown によりこのタブグループが生成されます。1 ページ内の複数のグループで同じ選択状態を読者に追従させたい場合は、共通の `syncKey` を追加してください。対応する選択肢には同じ `value` を指定します。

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

移行処理では、以前にビルドされたサイトのルートとアンカーのインベントリを `migration/url-contract.json` に記録します。検証処理は、新しい出力をこのコントラクトと比較し、フラグメントターゲットを含めて出力 HTML 内の内部リンクをチェックします。コンテンツを変更する際は、外部から参照され得る有用なアンカーを保持するか、レビュー済みの明示的なリダイレクトを提供する必要があります。

### レイアウト、検索、移行パッケージ {#layout-search-and-migration-packages}

このサイトは、ページシェルとローカル検索を `@omnitron-dev/lumen-ui` から構成し、`@omnitron-dev/lumen-migrate` によって Docusaurus とのルート一致を維持しています。

| エントリーポイント | 主なエクスポート |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `resolveSearchSelection` (`LumenSearchTarget`, `LumenSearchSelection`), `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`（8 つの組み込みカタログすべてに `translationMissing` と `sectionMissing` を含む）, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

既存の Docusaurus コーパスを変換し、ルートとアンカーの厳密な一致を検証するには、コマンドラインから `@omnitron-dev/lumen-migrate` を実行します。

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**移行コントラクトと安全境界（`@omnitron-dev/lumen-migrate`）:**

- **ステージングとターゲットの所有権:** `docusaurus` はまず非公開の `.lumen-migrate-stage-*` ディレクトリにファイルを変換し、ルートおよびアンカーの一致を検証してから、**存在しない** `targetDir` を排他的に確保します（`mkdir` モード `0700`。空のディレクトリであっても既存のディレクトリおよびシンボリックリンクは拒否され、親ディレクトリはあらかじめ存在している必要があります）。`targetDir` へのコピーはアトミックなディレクトリスワップ**ではありません**。コピーに失敗した場合、運用者が調査できるようステージングパスと確保済みの不完全なターゲットの両方が保持されます。ソースとターゲットは重複しない別個の物理パスである必要があり、ソースは読み取り専用のまま維持されます。
- **変換範囲と制限:** `<sourceDir>/docs` が存在する場合はそれを選択し（存在しない場合は `<sourceDir>`）、`.md`／`.mdx`／`.pdx` ファイルを `.pdx` に変換し、その他のアセットはバイト単位でそのままコピーします。設定およびサイドバーの解析は厳密に静的であり、動的な JS／TS 式は明示的に失敗します。また、カスタム React コンポーネント、プラグイン、テーマ、`package.json` は変換されません。受け入れ上限（`DOCUMENTATION_LIMITS`）により、入力は `10,000` エントリー、ディレクトリ階層 `64` 段階、1 ファイルあたり `16 MiB`、合計 `128 MiB` に制限されています。ルート欠落やアンカー一致の不一致があると、`verify` は終了コード `1` で終了します。主なエクスポート型には、`MigrationOptions`、`MigrationResult`、`ParityReport`、`ConvertedLumenConfig`、`DocusaurusConfigInput`、`CrawledProjectUrls`、および `SidebarItem` ユニオン（`SidebarDocItem`、`SidebarCategoryItem`、`SidebarLinkItem`、`SidebarAutogeneratedItem`）があります。

## インタラクティブガイドの仕組み {#interactive-guides}

[HTTP ウォークスルー](../getting-started/quickstart.md#inside-the-call)では、公開 SDK からキャプチャした 2 つの呼び出しを使用しています。どちらも同じローカルの Titan サービスに送信され、クライアントが要求するバージョンのみが異なります。ライブ API がなくても、リクエスト、レスポンス、および一致する識別子をページ上に表示できます。

[スタックコマンドビルダー](../omnitron/cli.md#inspect-one-stack)は、ブラウザー上で名前と読み取り専用オプションをフォーマットします。Lumen がサーバー上でサンプルをレンダリングし、読者がその位置に到達するとコントロールが有効化されます。レイアウトには共通の Prism パレット、見出しナビゲーション、コピーコントロールが使用されています。共通の SSR スタイルはビルドごとに 1 回フィンガープリントが付与されます。通常のコード一覧では余分な行ラッパーが省略されますが、注釈付きサンプルでは保持されます。

## ソースと配布 {#source-and-distribution}

Web サイトとフレームワークは別々のリポジトリで管理されています。読者はアカウントなしで HTML、Markdown、およびエージェントインデックスを利用できます。Pages ビルドは [Omnitron レジストリ](../getting-started/package-registry.md)からパッケージを匿名でダウンロードします。パッケージマネージャーのアーカイブをロックファイルと照合して検証し、ロックされたパッケージバージョンを OSV でチェックします。承認された静的出力のみが Pages に公開されます。

CI は Web サイトのロックファイルからリリース済みの Lumen および Prism のバージョンをインストールし、`src/data/api-index.json` に記録されている正確な Omni コミットに対してドキュメントを検証します。そのコミットには新しいプラットフォーム API を含めることができますが、Web サイトをプッシュする前にすでに GitHub 上で利用可能である必要があります。API インデックスは宣言リンクにも同じリビジョンを使用します。ローカルでのソースチェックが成功したからといって、CI がそれを取得できるとは限りません。

開発用チェックアウトには通常の Omnitron SDK ワークフローを使用し、配布にはリリース済みのパッケージバージョンを使用してください。未公開の SDK 候補は明示的に適格性確認を行う必要があります。ローカルの依存関係リンクは、再現可能なレジストリインストールの根拠にはなりません。ライブサンプルはロックされたレンダラーで動作する必要があります。

プロジェクトのワークフローについては [コントリビュートガイド](../community/contributing.md) を、サポートされているバージョンについては [互換性](../reference/compatibility.md) を参照してください。


## 関連項目 {#see-also}

- [Lumen アーキテクチャ](./architecture.md)
- [動作するショーケース](./showcase.md)
- [技術比較](./comparison.md)
- [オーサリング](./authoring.md)
