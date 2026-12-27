---
id: "ja/lumen/comparison"
slug: "/ja/docs/lumen/comparison"
title: "Lumen エンジニアリング比較"
description: "オーサリングモデル、レンダリング、検索、公開要件の観点から Lumen と他のドキュメントシステムを比較します。"
locale: "ja"
canonicalId: "lumen/comparison"
canonicalSha256: "218e16b3a5c8c91e"
---

# Lumen エンジニアリング比較 {#lumen-engineering-comparison}

Lumen は Omnitron 内のドキュメントコンパイラ、静的パブリッシャー、およびオプションのサービス統合機能です。他のツールとの有益な比較は、何が実行されるか、執筆者が何を表現できるか、データはどこへ行くか、そしてチームが何を保守しなければならないかという点にあります。機能が類似していても、共通の起源やアーキテクチャ上の依存関係があるわけではありません。

この比較では、実装済みの Lumen パッケージ境界と、他システムについてリンクされた公式ドキュメントを使用しています。未計測の速度、バンドルサイズ、セキュリティの順位付けは行いません。Docusaurus はドキュメント化されている 3.x 系を指し、その他の名称も最新リリースに関する主張ではなくプロジェクトそのものを識別するものです。

## 比較表の見方 {#how-to-read-the-comparison}

**実装済み** は、Lumen の公開エントリーポイントおよび実装内に既存のメカニズムを確認できることを意味します。**統合** は、ホストアプリケーション側で組み立て、設定、または検証を行う必要があることを意味します。**ワークフロー未提供** は、現在の Lumen の設定と CLI がエンドツーエンドの機能を提供していないことを意味します。見慣れた型名や設定フィールドが存在しても、統合タスクが完成済みのワークフローに格上げされるわけではありません。

| 基準 | Lumen の現在の境界 |
| --- | --- |
| レンダリングとアイランド | **実装済み:** 静的 HTML に加え、load/idle/visible/interaction トリガーを備えた共有コンテキスト下の登録済み React アイランド |
| オーサリングとコンテンツ検証 | **実装済み:** Markdown/PDX AST、リテラルなウィジェット props、ルート・リンク・アンカーのチェック、設定可能なゲート。**統合:** 振る舞いのレビューおよびインポート例のコンパイル |
| 型付け | **実装済み:** 型付き AST・設定、公開識別子のユニオン型、オプトインの Twoslash。**制限:** コードフェンスはインストール済み SDK に対して自動的に型チェックされません |
| 検索とプライバシー | **実装済み:** 公開プロジェクションからのローカル Pagefind 出力。**統合:** ホストのアクセスルール、キャッシュポリシー、および追加のプロバイダー |
| ローカライゼーションとバージョン | **実装済み:** ロケールメタデータと翻訳の鮮度チェック。**ワークフロー未提供:** 自動ロケール／バージョンルーティング、リリーススナップショット、セレクター。**0.4.13 以降:** Pagefind は各ドキュメントを正規ロケール配下にインデックスします。サーバー検索はまだ locale オプションを強制しません |
| インタラクティブなデモ | **実装済み:** 登録済みコンポーネントと分離された QuickJS 実行。**統合:** サイト内でのソース／プレビューの連携、SSR 互換性、ブラウザテスト |
| 拡張制御 | **実装済み:** カスタムゲート、信頼済みレイアウト、アイランドレジストリ、および分離されたパーサー／レンダラー API。**統合:** それらの拡張機能の保守と適格性検証 |
| デプロイと証跡 | **実装済み:** 静的パブリケーションおよび個別の PDF／型エクスポート。**統合:** ホスティング、認証済み Titan サービス、再現可能な依存関係のインストール、アーティファクト検証 |

これらの記述の根拠となるソース境界については、[アーキテクチャガイド](./architecture.md)を参照してください。[ショーケース](./showcase.md)では、機能バッジではなく実際のインタラクションを確認できます。

## レンダリングとコンポーネントモデル {#rendering-and-component-models}

| システム | ドキュメントとレンダリングモデル | インタラクティブなリファレンスへの影響 |
| --- | --- | --- |
| Lumen | 型付き Markdown/PDX ツリー、静的パブリケーション、明示的な React アイランドレジストリ | 執筆者は承認済みコンポーネントにデータを渡し、サイト側がコンポーネントのコードとアクティベーションを所有します |
| Docusaurus 3 | MDX が React コンポーネントにコンパイルされ、Node プラグインと React テーマがビルドパイプラインを通じて連携します | MDX コンポーネントスコープとテーマカスタマイズを備えた React ドキュメントアプリケーションになります。[MDX](https://docusaurus.io/docs/markdown-features/react)、[アーキテクチャ](https://docusaurus.io/docs/advanced/architecture) |
| Astro Starlight | Astro はデフォルトでコンポーネントを HTML にレンダリングし、`client:*` ディレクティブでコンポーネントにブラウザ動作をオプトインします | 統合機能を通じた React を含め、部分的にインタラクティブな領域を持つ静的中心のドキュメントにそのまま適合します。[Astro islands](https://docs.astro.build/en/concepts/islands/) |
| Fumadocs | コンテンツソースが Core と UI に供給され、Fumadocs MDX がドキュメントを React コンポーネントと構造化データに変換します | 選択した React フレームワーク内でドキュメントを構成できます。現在のドキュメントでは Next.js 専用の統合以外にも対応しています。[Introduction](https://www.fumadocs.dev/docs)、[MDX](https://www.fumadocs.dev/docs/mdx) |
| VitePress | Markdown は Vue 単一ファイルコンポーネントとして処理され、静的領域は初期ページ JavaScript から最適化で除外され、ハイドレーション時にもスキップされます | SSR 互換性を守りつつ Vue コンポーネントとページ内ロジックを使用します。React アイランドはそのドキュメント化されたコンポーネントモデルではありません。[Vue in Markdown](https://vitepress.dev/guide/using-vue) |
| Rspress | React と MDX を用いた Rspack ベースの静的ドキュメント | ドキュメント内で React コンポーネントと提供されるテーマ／ビルド拡張モデルを使用します。[Introduction](https://rspress.rs/guide/start/introduction) |
| Mintlify | MDX ページにカスタム JSX/TSX コンポーネントとクライアント状態を含められます | ドキュメント化されたコンポーネント環境には制約があります（注入されるフック、設定済みのサードパーティパッケージ、default export 不可、動的 import や `React.lazy` 不可）。[React components](https://www.mintlify.com/docs/customize/react-components) |
| Quarto | Markdown と実行可能なコードセルからドキュメントやウェブサイトを生成します | 中核となるオーサリングワークフローが文章と計算を結び付けます。選択した言語／ランタイム向けのインタラクティブ出力機構を使用します。[Execution options](https://quarto.org/docs/computations/execution-options.html)、[websites](https://quarto.org/docs/websites/) |
| MyST | MyST Markdown とノートブックが構造化ドキュメントモデルを形成し、Web テーマが書籍／記事の閲覧体験を提供します | テーマのカスタマイズとあわせて、科学技術ドキュメントの構成とノートブックの再利用を評価します。これは独立した Sphinx パーサー単体ではなく MyST CLI を指しています。[Overview](https://mystmd.org/guide)、[themes](https://mystmd.org/guide/website-templates) |

Lumen と Astro はどちらも明示的なアクティベーション境界を公開していますが、異なる設定と拡張 API を持つ別個の実装です。複数の Prism コントロールが同じテーマやプロバイダーを必要とする場合、Lumen の共有 React コンテキストが重要になります。Astro のドキュメント化されたモデルも独立したコンポーネントと複数の UI フレームワークをサポートしています。いずれの事実も普遍的なパフォーマンス結果を示すものではありません。

## オーサリング、検証、型付け {#authoring-validation-and-typing}

Lumen のドキュメントソースは構造化データです。PDX は登録済みウィジェットに対してリテラルな props のみを許可し、その信頼済み実装は通常の TypeScript モジュールに置かれます。これによりドキュメントが実行できる範囲が絞られると同時に、任意の MDX インポートや JavaScript 式がそのまま使えるオーサリング機能ではないことも意味します。CLI のゲートは定義された関係と選択されたソース契約をカバーしますが、`codeExamplesGate` はスニペットをコンパイルしません。[チェックが証明する範囲](./architecture.md#what-checks-prove)を参照してください。

Docusaurus と Rspress は React/MDX によるオーサリングを中心としています。Docusaurus はインポートとグローバルコンポーネントスコープをサポートし、Rspress はオーサリングモデルの一部として Markdown、MDX、および React コンポーネントをドキュメント化しています。これは執筆者が文章と並んで UI コードを保守する場合に有用です。それでも、インポートされたコードをどのように型チェックし実行テストするかは統合側で決める必要があります。[Docusaurus MDX](https://docusaurus.io/docs/markdown-features/react)、[Rspress ガイド](https://rspress.rs/guide/start/introduction)。

Starlight は必須のページメタデータを含む Markdown を受け付け、それぞれの構文を備えた MDX または Markdoc を提供しています。プラグインカタログでは、コミュニティ製のリンクバリデーターや TypeDoc 統合が別途案内されています。スキーマ上有効なメタデータを、ソースや API の正しさと同一視しないでください。[Authoring](https://starlight.astro.build/guides/authoring-content/)、[plugins](https://starlight.astro.build/resources/plugins/)。

Fumadocs MDX は型付きコンテンツコレクションを提供します。コレクションスキーマは、Standard Schema 互換のバリデーターを含め、フロントマターやメタデータを検証します。これは単にサイト設定に型を付けることとは異なる有用な特徴です。それでも、コード例が説明通りに動作することまで証明するものではありません。[MDX](https://www.fumadocs.dev/docs/mdx)、[collection schemas](https://www.fumadocs.dev/docs/mdx/collections)。

VitePress の Vue コンパイルは、Markdown 内でのテンプレート式、ディレクティブ、およびコンポーネントロジックを可能にします。Mintlify は、ドキュメント化された MDX の制約内で再利用可能な React コンポーネントをサポートします。いずれの場合も、無制限の JavaScript サポートを前提とするのではなく、サンプルが必要とする正確なオーサリング機能と依存関係をテストしてください。[VitePress](https://vitepress.dev/guide/using-vue)、[Mintlify](https://www.mintlify.com/docs/customize/react-components)。

Quarto の実行可能セルは評価と出力の制御を公開しています。MyST の科学技術オーサリングには構造化メタデータ、引用、相互参照が含まれます。これらは、公開物に計算記録や学術記録が必要な場合に価値があります。Lumen には数式オブジェクト、KaTeX、および Typst エクスポートがありますが、組み込みの Jupyter/Knitr パイプラインや証明支援系はありません。[Quarto execution](https://quarto.org/docs/computations/execution-options.html)、[MyST scientific documents](https://mystmd.org/guide/quickstart-myst-documents)。

どのシステムにおいても、ドキュメント構文、メタデータスキーマ、サンプルのコンパイル、サンプルの振る舞いという 4 つのチェックを分離してください。ライブラリの TypeScript 型定義があっても、これら 4 つすべてが自動的に保証されるわけではありません。適切な採用トライアルでは、意図的に壊したリンク、無効なフィールド、誤ったインポート、および誤ったアサーションを含め、どのレイヤーが各失敗を捕捉するかを記録します。

## 検索とプライバシー {#search-and-privacy}

| システム | ドキュメント化された検索パス | 検証すべき決定事項 |
| --- | --- | --- |
| Lumen | 匿名プロジェクションから構築される Pagefind インデックスとアセット | 関連性、シャードのダウンロード、およびすべての公開エクスポートをテストします。認証済みサーバー検索は別のパスになります |
| Docusaurus 3 | Algolia DocSearch、Typesense、コミュニティ製ローカル検索プラグイン、またはカスタム検索コンポーネント | プロバイダーを意図的に選択します。本質的に SaaS に限定されているわけではありません。[Search](https://docusaurus.io/docs/search) |
| Starlight | デフォルトで Pagefind、オプションで Algolia DocSearch プラグイン | ここではローカルインデックス作成がすでに標準オプションとなっています。[Site search](https://starlight.astro.build/guides/site-search/) |
| Fumadocs | 組み込みサーバー検索、または静的クライアントで利用する静的エクスポート済みインデックス（他のプロバイダーも利用可能） | 静的モードではエクスポートされたインデックスをダウンロードするため、コーパスサイズがクライアントコストに影響します。[Built-in search](https://www.fumadocs.dev/docs/headless/search/orama) |
| VitePress | ローカルプロバイダーによるブラウザ内 MiniSearch（Algolia やその他の統合も代替手段として利用可能） | トークン化、関連性、ダウンロードされるインデックスサイズを評価します。[Search](https://vitepress.dev/reference/default-theme-search) |
| Rspress | FlexSearch を使用した組み込み全文検索 | 出力されるインデックスとカスタム検索拡張を確認します。[Introduction](https://rspress.rs/guide/start/introduction) |
| Mintlify | ランキング、除外、結果表示を設定可能なマネージドドキュメント検索 | サービス設定とアクセスルールを確認します。ページを検索から除外しても、アクセス不能になるわけではありません。[Search](https://www.mintlify.com/docs/optimize/search) |
| Quarto | デフォルトでローカルビルドされた全文インデックス、オプションでホスト型 Algolia | ローカルインデックスの配信、または選択した外部サービスを評価します。[Website search](https://quarto.org/docs/websites/website-search.html) |
| MyST | 検索の振る舞いは選択されたサイト／テーマおよびデプロイに依存します | その具体的なデプロイ環境におけるネットワーク動作を確認します。この比較では、すべての MyST テーマが特定のローカルエンジンを使用するという根拠のない主張は行いません。[Themes](https://mystmd.org/guide/website-templates)、[deployment](https://mystmd.org/guide/deployment) |

ローカルインデックスはクエリ処理をブラウザ内に留めることができますが、ホストがページやアセットを配信する点に変わりはありません。アナリティクス、カスタムコンポーネント、外部プロバイダーはネットワークトラフィックを発生させる可能性があります。逆に、検索サービスをセルフホストすることもできます。実際のリクエストとデプロイ境界を確認してください。「静的」であることや「ローカル検索」であることは、すべてのコンテンツの機密性を証明するものではありません。

## ロケールとバージョン {#locales-and-versions}

| システム | 確立されたワークフローまたは統合の境界 |
| --- | --- |
| Lumen | ロケールフィールドと古い翻訳の診断機能が存在します。ロケールルート、翻訳済み UI、バージョンスナップショット、およびセレクターにはアプリケーション側の実装が必要です。インストールされた Pagefind の言語処理を検証してください。サーバー検索のロケールオプションはまだ強制適用されていません |
| Docusaurus 3 | 組み込みの翻訳ファイル規約と、バージョン管理されたドキュメントおよびサイドバーのスナップショットを備えています。[i18n](https://docusaurus.io/docs/i18n/introduction)、[バージョニング](https://docusaurus.io/docs/versioning) |
| Starlight | 組み込みの多言語ルーティング、フォールバックコンテンツ、および RTL サポートを備えています。公式カタログでは、ドキュメントのバージョニングはコミュニティプラグインとして掲載されています。[i18n](https://starlight.astro.build/guides/i18n/)、[プラグイン](https://starlight.astro.build/resources/plugins/) |
| Fumadocs | ドキュメントの i18n はホストフレームワークと連携します。バージョン管理されたルートフォルダーで 1 つのサイトを共有することも、バージョンごとに別々のデプロイメントを使用することもできます。[i18n 統合](https://www.fumadocs.dev/docs/next/internationalization)、[バージョンナビゲーション](https://www.fumadocs.dev/docs/next/navigation) |
| VitePress | ロケールディレクトリとロケール固有の設定がドキュメント化されています。リリースバージョンのデプロイメントおよびナビゲーション戦略は別途選択・検証する必要があります。[国際化](https://vitepress.dev/guide/i18n) |
| Rspress | 言語設定と言語ごとのドキュメントおよびナビゲーション、ならびにデフォルトテーマのマルチバージョン設定とバージョンディレクトリを備えています。[i18n](https://rspress.rs/guide/basic/i18n)、[マルチバージョン](https://rspress.rs/guide/basic/multi-version) |
| Mintlify | ナビゲーショングループはバージョンセレクターと言語構成をサポートしています。コンテンツのライフサイクルと翻訳プロセスには、依然として編集ポリシーが必要です。[ナビゲーション](https://www.mintlify.com/docs/organize/navigation) |
| Quarto / MyST | 公開およびホスティング構造から着手し、必要なロケール／バージョン URL、セレクター、およびエクスポートを検証します。ここで引用している Web サイトおよびテーマのソースでは、同等のターンキーな SDK バージョンワークフローは確立されていません。[Quarto Web サイト](https://quarto.org/docs/websites/)、[MyST デプロイメント](https://mystmd.org/guide/deployment) |

翻訳メタデータ、翻訳されたインターフェースラベル、ロケールルーティング、および検索の言語処理は、それぞれ独立した機能です。同様に、2 つのビルドをリンクするドロップダウンと、リリーススナップショットの作成・維持は別物です。トライアルには、古いディープリンク、未翻訳ページ、およびバージョン間のナビゲーションを含めて検証してください。

## 拡張の制御、デプロイメント、および検証コスト {#extension-control-deployment-and-evidence-cost}

| 選択肢 | チームが制御できる範囲 | 考慮すべき作業 |
| --- | --- | --- |
| Lumen | パーサー／変換 API、コーパスゲート、信頼できる React レイアウトおよびアイランド、静的出力またはオプションの Titan サービス | 拡張機能の保守、すべてのエクスポートおよびインタラクションのテスト、認証付きホスティングとライブサービスの明示的な構成 |
| Docusaurus 3 | Node プラグインのライフサイクル、テーマ、および React/MDX コンポーネント | サポート対象バージョン全体にわたるプラグイン／テーマの変更とコンテンツの検証。[アーキテクチャ](https://docusaurus.io/docs/advanced/architecture) |
| Starlight | Astro インテグレーション、UI オーバーライド、および公式／コミュニティプラグイン | 選択したプラグインとアイランド／フレームワーク統合の検証。[プラグインモデル](https://starlight.astro.build/resources/plugins/)、[アイランド](https://docs.astro.build/en/concepts/islands/) |
| Fumadocs | 選択したフレームワーク内のコアユーティリティ、UI、およびコンテンツソース | フレームワークのルーティング／レンダリング、ソーススキーマ、および検索デプロイメントの自社管理。[はじめに](https://www.fumadocs.dev/docs)、[検索](https://www.fumadocs.dev/docs/headless/search/orama) |
| VitePress / Rspress | Vue または React のドキュメントコード、テーマ設定、およびビルド拡張 | 選択したコンポーネントエコシステムの保守と、SSR、検索、およびカスタム統合の検証。[VitePress](https://vitepress.dev/guide/using-vue)、[Rspress](https://rspress.rs/guide/start/introduction) |
| Mintlify | リポジトリコンテンツ、ドキュメント化されたコンポーネント拡張、およびマネージドプロジェクト設定 | プラットフォームの制約とサービス構成の確認。クイックスタートではマネージドデプロイメントと Git または Web エディターを使用します（これは他のすべてのエクスポート／ホスティングオプションが利用不可であることを主張するものではありません）。[クイックスタート](https://www.mintlify.com/docs/quickstart)、[コンポーネント](https://www.mintlify.com/docs/customize/react-components) |
| Quarto | ドキュメントソース、実行オプション、および公開出力 | 言語環境と生成結果の再現。静的 Web サイトホスティングがサポートされています。[実行オプション](https://quarto.org/docs/computations/execution-options.html)、[Web サイトの公開](https://quarto.org/docs/websites/) |
| MyST | ドキュメント構造、テーマ、および静的またはアプリケーションデプロイメント | 選択したテーマとエクスポートパスの検証。2 つのデプロイメントモードは挙動と運用要件が異なります。[デプロイメント](https://mystmd.org/guide/deployment) |

拡張機能を自社で所有すると、その挙動を制御できる一方で、アップグレード、アクセシビリティ、および不具合への責任も負うことになります。マネージドサービスはその作業の一部をプロバイダーに移行しますが、サービス契約が新たに発生します。静的ビルドは閲覧用の必須アプリケーションサーバーを不要にしますが、ビルド依存関係やクライアントアセットの保守は残ります。どの選択肢であっても、依存関係やサプライチェーンのリスクが完全になくなるわけではありません。

## 小規模な実動コーパスで選定する {#choose-with-a-small-working-corpus}

確立されたリリーススナップショットと翻訳を備えた React SDK ポータルには、まずドキュメント化されている Docusaurus と Rspress のワークフローを確認してください。明示的なクライアントアイランドと組み込みのローカル検索を備えたほぼ静的なサイトでは、Starlight が有力な比較対象になります。React アプリケーションに組み込まれるドキュメントには、Fumadocs のソースおよび UI 構成を評価してください。チームとサンプルが Vue を使用している場合は、VitePress が適切な選択肢です。マネージドな公開ワークフローを求める場合、Mintlify は必要なコンポーネントやデータの境界と照らし合わせて評価する価値があります。ノートブック、引用、および科学技術系のエクスポートが中心となる場合は、Quarto と MyST を直接試用することをおすすめします。

Omnitron スタック内で、同一コーパスに対してグラフチェック、オーディエンスプロジェクション、複数のエクスポート、および制御された React デモンストレーションが必要な場合、Lumen は試用する価値があります。現在のコストには、ロケール／バージョンワークフローの組み立てや、サイト固有のサンプル、デプロイメント、およびアクセス制御の挙動の実証が含まれます。これらは上記のメカニズムに基づく技術的な判断であり、特定のシステムがすべての状況で最適であると主張するものではありません。

代表的なガイド 1 本、壊れた参照、インポートを行うサンプル、アクセス制限されたセクション、翻訳されたページ、および大規模な検索結果セットを用意してください。それらを各候補の想定パスに沿ってビルドおよびデプロイします。測定結果とあわせて、生成された成果物と未解決の統合作業を記録してください。それにより、単なる機能数の比較よりもはるかに有用な意思決定の記録が得られます。

## 関連項目 {#see-also}

- [Lumen のアーキテクチャと検証](./architecture.md)
- [ユースケースとデプロイメント境界](./use-cases.md)
- [動作するショーケース](./showcase.md)
- [オーサリング](./authoring.md)
- [このサイトの実装](./this-site.md)
