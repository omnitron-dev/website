---
id: "ja/lumen/this-site"
slug: "/ja/docs/lumen/this-site"
title: "このマニュアルのビルド方法"
description: "omnitron.dev がページ、ローカル検索、および Markdown エクスポートをどのようにビルド、検証、公開しているかを説明します。"
locale: "ja"
canonicalId: "lumen/this-site"
canonicalSha256: "b9932b08d224ddab"
---

# このマニュアルのビルド方法 {#how-this-manual-is-built}

このリポジトリは Lumen の標準的な CLI を使用しています。レイアウトには Lumen のナビゲーションコンポーネントと、Omnitron Console で使用されている共有の Prism アイデンティティを採用しています。

## ビルドパス {#the-build-path}

1. ネイティブの Xec `build` タスクが Lumen を実行し、出力されたルートを検証します。`lumen.config.ts` には、ドキュメントとページのディレクトリ、SSR レイアウト、共有アイランドレジストリ、およびクライアントエントリが宣言されています。
2. Lumen はコーパスを解析し、公開ルートを解決して、内部リンクとアンカーをチェックします。
3. 公開対象プロジェクションにより、HTML、検索データ、および Markdown エクスポートが生成されます。
4. 登録された React サンプルは、遅延モジュールを含め、ビルド中にページコンテキストとともにレンダリングされます。Vite は宣言されたクライアントエントリをバンドルします。`LumenShell` は、インタラクティブな置き換えがコミットされるまで静的プレビューを表示したままにします。
5. 完了した世代は、完全なインベントリが書き込まれた後、前の出力を置き換えます。コンテンツチェックに失敗した場合は、前の世代が保持されます。

この静的マニュアルを閲覧または検索するために、アプリケーション RPC は必要ありません。

ビルド、チェック、プレビュー、開発、およびコーパスエクスポートの各コマンドは、`import.meta.glob` や生のソースインポートを含め、同じ実行可能なプロジェクトグラフを読み込みます。プログラムによる統合では `withLumenProject(root, async ({ config, build }) => { ... })` を使用し、そのコールバックが戻る前に処理を完了します。

Vite は信頼された設定、レイアウト、およびレンダラーをまとめてコンパイルします。ローカルコンポーネントとインポートされたパッケージは、プロジェクトの React ピア依存関係を共有します。Lumen はビルドおよびプレビュー起動中、遅延インポートを含めてコンパイル済みサーバーモジュールをメモリ内に保持します。これにより JavaScript チャンクごとのディスク書き込みが省かれます。ただし、公開ファイル、インベントリ、およびプレビュースナップショットには引き続きディスク容量が必要です。

ブラウザリソースは `clientEntry`、`stylesheets`、または `publicDir` を通じて組み込まれます。サーバーレイアウトや登録済みサンプルによってインポートされた CSS（相対パスのフォントや画像を含む）は、同じ検証済みの出力世代に含まれます。コンパイラは遅延モジュールの境界を保持するため、無関係な静的プレビューのビルド中に遅延ブラウザコンポーネントが評価されることはありません。サーバーサイドの JavaScript におけるリソース URL のインポートには、インラインアセットまたは明示的な公開 URL が必要です。出力ファイルが競合する場合、ビルドは失敗します。

### ブラウザが使用するフォントのプリロード {#client-asset-url}

クライアントのスタイルシートが `./book.woff2` を参照しており、そのファイルがレイアウトモジュールの隣に配置されているとします。クライアントビルドでは、コンテンツハッシュを付与してファイル名が変更される場合があります。サーバーレイアウトでは、プリロードとスタイルシートが同じファイルをリクエストするように、`clientAssetUrl` に出力 URL を問い合わせてください。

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

このルックアップは新しいファイルを出力しません。URL にはすでにデプロイプレフィックスが含まれています。バイナリがインライン化されている場合、ソースが複数の出力にマッピングされている場合、ファイルが存在しない場合、またはクライアントにビルドメタデータがない場合は、プリロードを省略してください。ブラウザのネットワークパネルで `woff2` でフィルタリングし、初回訪問時にプリロードと CSS がリクエストを共有していることを確認してください。

同じアセットディレクトリ内にある同一のサーバー用とクライアント用のスタイルシートについて、Lumen は両方の位置で 1 つの URL を再利用できます。両方のリンクを保持することでカスケードが維持されます。ディレクトリが異なる場合は相対 URL の解決方法が異なる可能性があるため、それらのリソースは分離されたままになります。

Lumen はページのレンダリング中に、Prism の[テーマ初期化処理](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr)と[サイドバー位置指定](../frontend/prism/components.md#sidebar-position)も収集します。どちらも別途サイトスクリプトを用意する必要はありません。

### 完全な世代の置き換え {#replace-generation}

公開処理では、前の出力を移動する前に小さなリカバリジャーナルを永続化します。処理が中断された場合、次のビルドまたはサーブ時に所有権とファイルハッシュを検証してから、完全な新しい世代を保持するか、完全な前の世代を復元するかを判断します。`lumen serve` はシャットダウンまで検証済みスナップショットを保持するため、以降のビルドをプレビューするには再起動してください。リビルド中は、別の開発サーバーを可変の出力ディレクトリに向けないでください。これはローカルの macOS または Linux ファイルシステム上での回復可能なディレクトリ置換であり、リネーム時にわずかな空白期間が生じます。Windows での公開はサポートされていません。

## インタラクティブな機能 {#what-is-interactive}

- ヘッダーから Lumen のローカル検索ダイアログを開けます。
- 通常の Prism サンプルには、初期プレビューとソースコードが静的 HTML に含まれています。ハンドラーの準備が整うとコントロールが有効になります。即時実行のサンプルでは、非同期読み込みが Lumen の外側境界まで到達し、完全な静的プレビューが維持されます。読み込み中のプレースホルダーで置き換えることはありません。ブラウザ専用ライブラリを必要とするサンプルは、ビルド中に暗黙的に失敗するのではなく、明示的に **Load example** を提供します。
- [Lumen アーキテクチャエクスプローラー](./architecture.md#explore-the-pipeline)では、同じ Prism サンプルレジストリを使用して、再現可能なコンパイラおよびコーパスの出力と実際のローカル React インタラクションを表示します。
- API インデックスでは、生成された公開シンボルをパッケージ、インポートパス、および種類でフィルタリングできます。
- オーサリングガイドでは、制限された QuickJS ワーカー内で編集可能な JavaScript を実行し、実際のブラウザエンジンで Mermaid 図をレンダリングします。
- 型注釈と数式組版はビルド中に生成され、JavaScript なしでも読むことができます。
- テーマメニューでは Light、Dark、System を選択できます。選択したモードは記憶され、System は OS の設定変更に追従します。共有カラートークンはクライアントのマウント前に適用され、PrismProvider がライブのテーマ更新を管理します。
- ヘッダーマークはホバーまたはキーボードフォーカス時に展開し、その後元に戻ります。視差効果を減らす設定が有効な場合は静止したままになります。
- API インベントリは、そのアイランドがページ上に存在する場合にのみ取得されます。
- アクティブなセクションは、デスクトップとモバイルの両方でドキュメントに追従します。パンくずリストは公開されている親ページへリンクしています。狭い画面では、**On this page** からセクションリンクと Markdown エクスポートを開けます。セクションのないページでは **Page options** が提供されます。
- 「前へ（Previous）」と「次へ（Next）」は、左メニューの閲覧順に従います。リンクがカテゴリの境界を越える場合、方向行に遷移先のカテゴリ名が表示されます。
- ナビゲーションとページコンテンツは通常のリンクと静的 HTML のままです。テーマおよび検索コントロールはクライアントハンドラーの準備が整った後に有効になり、ドキュメントとナビゲーションは JavaScript なしでも利用できます。

API インベントリは、公開パッケージのマニフェストと TypeScript の再エクスポートから生成されます。各エントリポイントにガイドがあることをチェックしますが、すべての動作に完全なサンプルがあることを証明するものではありません。

## 人にもツールにも使いやすいページ {#a-page-for-people-and-tools}

このセクションのインタラクティブな閲覧形式タブと直接の Markdown ミラーリンクには、Lumen 0.4.8 以降が必要です。

オーサリングガイドの形式を選択してください。3 つのリンクはすべて静的ドキュメントの一部です。タブを切り替えるには矢印キーを、最初または最後に移動するには Home キーと End キーを使用します。

:::tabs{label="公開閲覧形式"}
:::tab{label="HTML" value="html"}
図とプレイグラウンドを試すには、[オーサリングガイド](./authoring.md)をご利用ください。
:::
:::tab{label="Markdown" value="markdown"}
テキストやコードを再利用するには、[Markdown 形式のオーサリングガイド](/ja/docs/lumen/authoring.md)をお読みください。
:::
:::tab{label="エージェントインデックス" value="agents"}
公開ドキュメントは[エージェントインデックス](https://omnitron.dev/llms.txt)から検索できます。
:::
:::

以下の Markdown によってこのグループが生成されます。1 ページ内の複数のグループ間で同じ選択を読者に追従させたい場合は、共通の `syncKey` を追加してください。対応する選択肢には同じ `value` を指定します。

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

移行時には、以前ビルドされたサイトのルートとアンカーのインベントリが `migration/url-contract.json` に記録されます。検証では、新しい出力をそのコントラクトと比較し、フラグメントターゲットを含めて出力された HTML 内の内部リンクをチェックします。コンテンツを変更する場合は、外部から参照される有用なアンカーを維持するか、レビュー済みの明示的なリダイレクトを提供する必要があります。

### レイアウト、検索、および移行パッケージ {#layout-search-and-migration-packages}

このサイトは `@omnitron-dev/lumen-ui` を使用してページシェルとローカル検索を構成し、`@omnitron-dev/lumen-migrate` で Docusaurus とのルートパリティを維持しています。

| エントリポイント | 主なエクスポート |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `resolveSearchSelection` (`LumenSearchTarget`, `LumenSearchSelection`), `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages` (全 8 つの組み込みカタログにわたる `translationMissing` および `sectionMissing` を含む), `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

コマンドラインから `@omnitron-dev/lumen-migrate` を実行して、既存の Docusaurus コーパスを変換し、ルートとアンカーの厳密なパリティを検証します。

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**移行コントラクトと安全境界 (`@omnitron-dev/lumen-migrate`):**

- **ステージングとターゲットの所有権:** `docusaurus` はまず非公開の `.lumen-migrate-stage-*` ディレクトリにファイルを変換し、ルートおよびアンカーのパリティを検証してから、**存在しない** `targetDir` を排他的に確保します（`mkdir` モード `0700`。空であっても既存のディレクトリやシンボリックリンクは拒否され、親ディレクトリはすでに存在している必要があります）。`targetDir` へのコピーはアトミックなディレクトリの入れ替えでは**ありません**。コピーに失敗した場合、オペレーターが調査できるようにステージングパスと確保済みの不完全なターゲットの両方が保持されます。ソースとターゲットは重複しない別個の物理パスである必要があり、ソースは読み取り専用のまま維持されます。
- **変換対象と制限:** `<sourceDir>/docs` が存在する場合はそれを選択し（存在しない場合は `<sourceDir>`）、`.md`/`.mdx`/`.pdx` ファイルを `.pdx` に変換し、その他のアセットはバイト単位でそのままコピーします。設定およびサイドバーの解析は厳密に静的であり、動的な JS/TS 式は明示的に失敗します。また、カスタム React コンポーネント、プラグイン、テーマ、および `package.json` は変換されません。受け入れ上限（`DOCUMENTATION_LIMITS`）により、入力は `10,000` エントリ、ディレクトリ階層 `64` レベル、1 ファイルあたり `16 MiB`、合計 `128 MiB` に制限されています。`verify` は、ルートの欠落やアンカーパリティの不一致が 1 件でもある場合、終了コード `1` で終了します。エクスポートされる主な型には、`MigrationOptions`、`MigrationResult`、`ParityReport`、`ConvertedLumenConfig`、`DocusaurusConfigInput`、`CrawledProjectUrls`、および `SidebarItem` ユニオン型（`SidebarDocItem`、`SidebarCategoryItem`、`SidebarLinkItem`、`SidebarAutogeneratedItem`）があります。

## インタラクティブガイドの仕組み {#interactive-guides}

[HTTP ウォークスルー](../getting-started/quickstart.md#inside-the-call)では、公開された SDK からキャプチャされた 2 つの呼び出しを使用しています。どちらも同じローカルの Titan サービスに送信され、クライアントが要求するバージョンだけが変わります。ライブ API がなくても、ページ上でリクエスト、レスポンス、および一致する識別子を表示できます。

[スタックコマンドビルダー](../omnitron/cli.md#inspect-one-stack)は、ブラウザ内で名前と読み取り専用オプションをフォーマットします。Lumen はサーバー上でサンプルをレンダリングし、ユーザーがその箇所に到達するとコントロールを有効化します。レイアウトには、共有の Prism パレット、見出しナビゲーション、およびコピーコントロールが使用されています。共通の SSR スタイルはビルドごとに 1 回だけフィンガープリントが付与されます。通常のコードリストでは余分な行ラッパーが省略され、注釈付きのサンプルでは保持されます。

## ソースと配布 {#source-and-distribution}

ウェブサイトとフレームワークは別々のリポジトリで管理されています。読者はアカウントなしで HTML、Markdown、およびエージェントインデックスを利用できます。Pages のビルドでは、[Omnitron レジストリ](../getting-started/package-registry.md) からパッケージを匿名でダウンロードします。パッケージマネージャーのアーカイブをロックファイルと照合して検証し、ロックされたパッケージバージョンを OSV でチェックします。承認された静的出力のみが Pages に送信されます。

CI はウェブサイトのロックファイルからリリース済みの Lumen および Prism のバージョンをインストールし、`src/data/api-index.json` に記録された正確な Omni コミットに対してドキュメントを検証します。そのコミットには新しいプラットフォーム API を含めることができますが、ウェブサイトをプッシュする前に GitHub 上で既に利用可能である必要があります。API インデックスは、宣言リンクに対しても同じリビジョンを使用します。ローカルでのソースチェックが成功しても、CI がそのコミットを取得できることは保証されません。

開発用チェックアウトには通常の Omnitron SDK ワークフローを使用し、配布にはリリース済みのパッケージバージョンを使用してください。未公開の SDK 候補は明示的に認定する必要があります。ローカルの依存関係リンクは、再現可能なレジストリインストールの証拠にはなりません。ライブサンプルは、ロックされたレンダラーで動作する必要があります。

プロジェクトのワークフローについては [コントリビューション](../community/contributing.md) を、サポートされているバージョンについては [互換性](../reference/compatibility.md) を参照してください。


## 関連項目 {#see-also}

- [Lumen アーキテクチャ](./architecture.md)
- [動作ショーケース](./showcase.md)
- [エンジニアリング比較](./comparison.md)
- [オーサリング](./authoring.md)
