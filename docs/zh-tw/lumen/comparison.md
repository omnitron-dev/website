---
id: "zh-tw/lumen/comparison"
slug: "/zh-tw/docs/lumen/comparison"
title: "Lumen 工程比較"
description: "依據撰寫模型、渲染方式、搜尋機制與發佈需求，將 Lumen 與其他文件系統進行比較。"
locale: "zh-tw"
canonicalId: "lumen/comparison"
canonicalSha256: "218e16b3a5c8c91e"
---

# Lumen 工程比較 {#lumen-engineering-comparison}

Lumen 是 Omnitron 中的文件編譯器、靜態發佈器與可選的服務整合方案。將它與其他工具比較時，真正有意義的面向在於：執行了什麼、作者能表達什麼、資料流向何處，以及團隊必須維護哪些內容。相似的功能並不代表共同的起源或架構上的相依性。

本比較依據目前已實作的 Lumen 套件邊界，以及其他系統所連結的官方文件進行對照。內容不對未經量測的速度、套件體積或安全性進行排名。Docusaurus 指的是其文件所記載的 3.x 系列；其他名稱僅用於識別對應專案，並非對其最新發佈版本的斷言。

## 如何閱讀本比較 {#how-to-read-the-comparison}

**已實作**表示可在 Lumen 的公開進入點與實作中確認的現有機制。**需整合**表示宿主應用程式必須自行組裝、設定或驗證該機制。**缺少工作流程**表示目前的 Lumen 設定與 CLI 尚未提供端到端的完整功能。熟悉的型別名稱或設定欄位，並不會讓一項整合任務自動變成已完成的工作流程。

| 評估面向 | Lumen 目前的邊界 |
| --- | --- |
| 渲染與島嶼架構 | **已實作：**靜態 HTML 加上位於共享上下文中的已註冊 React islands，並支援載入（load）／閒置（idle）／可見（visible）／互動（interaction）觸發條件 |
| 撰寫與內容驗證 | **已實作：**Markdown/PDX AST、字面值小工具屬性（props）、路由／連結／錨點檢查以及可設定的閘門。**需整合：**行為審查與匯入範例的編譯 |
| 型別支援 | **已實作：**具型別的 AST／設定、公開識別符聯集（union）與選擇性啟用的 Twoslash。**限制：**程式碼區塊不會自動依據已安裝的 SDK 進行型別檢查 |
| 搜尋與隱私 | **已實作：**從公開投影建置的本機 Pagefind 輸出。**需整合：**宿主存取規則、快取原則以及任何額外的搜尋提供者 |
| 在地化與版本管理 | **已實作：**語系中繼資料與翻譯過時檢查。**缺少工作流程：**自動語系／版本路由、發佈快照與切換選擇器。**自 0.4.13 起：**Pagefind 會將每份文件索引至其標準語系下。伺服器搜尋目前尚未強制套用其語系選項 |
| 互動式展示 | **已實作：**已註冊的元件與隔離的 QuickJS 執行環境。**需整合：**原始碼／預覽連動、SSR 相容性與網站中的瀏覽器測試 |
| 擴充控制 | **已實作：**自訂閘門、受信任的版面配置、island 註冊表與分離的剖析器／渲染器 API。**需整合：**維護並驗證這些擴充項目 |
| 部署與驗證依據 | **已實作：**靜態發佈與獨立的 PDF／型別匯出。**需整合：**託管環境、經過身分驗證的 Titan 服務、可重現的相依套件安裝與產物驗證 |

[架構指南](./architecture.md)列出了這些說明背後的原始碼邊界。[展示頁面](./showcase.md)則呈現實際的互動效果，而非僅列出功能徽章。

## 渲染與元件模型 {#rendering-and-component-models}

| 系統 | 文件與渲染模型 | 對互動式參考文件的影響 |
| --- | --- | --- |
| Lumen | 具型別的 Markdown/PDX 樹狀結構、靜態發佈、明確的 React island 註冊表 | 作者將資料傳遞給核准的元件；網站擁有元件程式碼與啟用控制權 |
| Docusaurus 3 | MDX 編譯為 React 元件；Node 外掛與 React 主題透過建置管線進行通訊 | 一套具備 MDX 元件作用域與主題自訂能力的 React 文件應用程式。[MDX](https://docusaurus.io/docs/markdown-features/react)、[架構](https://docusaurus.io/docs/advanced/architecture) |
| Astro Starlight | Astro 預設將元件渲染為 HTML；透過 `client:*` 指令選擇性地為元件啟用瀏覽器端行為 | 非常適合以靜態內容為主、搭配特定互動區域的文件，並可透過整合支援 React。[Astro islands](https://docs.astro.build/en/concepts/islands/) |
| Fumadocs | 內容來源提供資料給 Core 與 UI；Fumadocs MDX 將文件轉換為 React 元件與結構化資料 | 可在選定的 React 框架內組合文件。目前的文件已提供不限於 Next.js 的整合方案。[簡介](https://www.fumadocs.dev/docs)、[MDX](https://www.fumadocs.dev/docs/mdx) |
| VitePress | Markdown 會被處理為 Vue 單一檔案元件；靜態區域會從初始頁面 JavaScript 中最佳化移除，並在 hydration 時略過 | 在符合 SSR 相容性的前提下使用 Vue 元件與頁面內邏輯。React islands 並非其文件記載的元件模型。[在 Markdown 中使用 Vue](https://vitepress.dev/guide/using-vue) |
| Rspress | 基於 Rspack、支援 React 與 MDX 的靜態文件工具 | 可在文件中使用 React 元件以及其提供的主題／建置擴充模型。[簡介](https://rspress.rs/guide/start/introduction) |
| Mintlify | MDX 頁面可包含自訂 JSX/TSX 元件與用戶端狀態 | 其文件記載的元件環境設有限制：注入的 hooks、預先設定的第三方套件、不可使用預設匯出（default exports）、不可使用動態匯入或 `React.lazy`。[React 元件](https://www.mintlify.com/docs/customize/react-components) |
| Quarto | 透過 Markdown 與可執行的程式碼儲存格產生文件與網站 | 其核心撰寫工作流程將敘事文字與運算連結起來；針對選定的語言／執行時期使用其互動式輸出機制。[執行選項](https://quarto.org/docs/computations/execution-options.html)、[網站](https://quarto.org/docs/websites/) |
| MyST | MyST Markdown 與筆記本（notebook）構成結構化文件模型；網頁主題提供書籍／文章式的閱讀體驗 | 需將科學文件編排與筆記本重用性連同主題自訂一併評估。此處指的是 MyST CLI，而非僅指獨立的 Sphinx 剖析器。[概覽](https://mystmd.org/guide)、[主題](https://mystmd.org/guide/website-templates) |

Lumen 與 Astro 都提供明確的啟用邊界，但兩者是各自獨立的實作，擁有不同的設定與擴充 API。當多個 Prism 控制項需要共用同一個主題或 provider 時，Lumen 的共享 React 上下文就顯得格外重要。Astro 文件記載的模型也支援獨立元件與多種 UI 框架。上述兩項觀察均不代表放諸四海皆準的效能結論。

## 撰寫、驗證與型別檢查 {#authoring-validation-and-typing}

Lumen 的文件原始碼是結構化資料。PDX 允許為已註冊的小工具傳入字面值屬性（props），而小工具的受信任實作則位於一般的 TypeScript 模組中。這限縮了文件所能執行的內容，也代表任意的 MDX 匯入與 JavaScript 運算式並非直接可用的撰寫功能。CLI 的閘門涵蓋已定義的關聯與指定的原始碼契約；`codeExamplesGate` 並不會編譯程式碼片段。請參閱[檢查能證明什麼](./architecture.md#what-checks-prove)。

Docusaurus 與 Rspress 都以 React/MDX 撰寫為核心。Docusaurus 支援匯入與全域元件作用域；Rspress 則將 Markdown、MDX 與 React 元件納入其撰寫模型。當作者需要在文字說明旁同步維護 UI 程式碼時，這相當實用。整合方案仍需決定如何對匯入的程式碼進行型別檢查與實際測試。[Docusaurus MDX](https://docusaurus.io/docs/markdown-features/react)、[Rspress 指南](https://rspress.rs/guide/start/introduction)。

Starlight 接受帶有必要頁面中繼資料的 Markdown，並支援各自語法的 MDX 或 Markdoc。其外掛目錄另行標示了社群連結驗證器與 TypeDoc 整合。切勿將通過結構描述驗證的中繼資料等同於原始碼／API 的正確性。[內容撰寫](https://starlight.astro.build/guides/authoring-content/)、[外掛](https://starlight.astro.build/resources/plugins/)。

Fumadocs MDX 提供具型別的內容集合（content collections）。集合結構描述（collection schemas）會驗證 frontmatter 或中繼資料，並支援與 Standard Schema 相容的驗證器。這與單純為網站設定加上型別相比是很有意義的區別，但仍然無法證明程式碼範例的實際行為符合說明。[MDX](https://www.fumadocs.dev/docs/mdx)、[集合結構描述](https://www.fumadocs.dev/docs/mdx/collections)。

VitePress 的 Vue 編譯允許在 Markdown 中使用範本運算式、指令（directives）與元件邏輯。Mintlify 則在其文件記載的 MDX 限制範圍內支援可重複使用的 React 元件。對於這兩者，都應實際測試範例所需的確切撰寫功能與相依套件，而非假設支援無限制的 JavaScript。[VitePress](https://vitepress.dev/guide/using-vue)、[Mintlify](https://www.mintlify.com/docs/customize/react-components)。

Quarto 的可執行儲存格提供運算求值與輸出控制。MyST 的科學撰寫功能則包含結構化中繼資料、引用文獻與交叉參照。當發佈內容需要運算記錄或學術紀錄時，這些功能相當有價值。Lumen 具備數學物件、KaTeX 與 Typst 匯出功能，但沒有內建的 Jupyter/Knitr 管線或證明輔助工具。[Quarto 執行選項](https://quarto.org/docs/computations/execution-options.html)、[MyST 科學文件](https://mystmd.org/guide/quickstart-myst-documents)。

對任何系統而言，都應區分四項檢查：文件語法、中繼資料結構描述、範例編譯與範例行為。函式庫的 TypeScript 宣告檔並不會自動保證這四項皆通過。完善的採用試用應包含刻意損壞的連結、無效欄位、錯誤匯入與不正確的斷言，並記錄由哪一層攔截到各項錯誤。

## 搜尋與隱私 {#search-and-privacy}

| 系統 | 文件記載的搜尋路徑 | 需驗證的決策 |
| --- | --- | --- |
| Lumen | 從匿名投影建置的 Pagefind 索引與資產 | 測試相關性、分片（shard）下載與每一項發佈的匯出內容；經過身分驗證的伺服器搜尋屬於另一條路徑 |
| Docusaurus 3 | Algolia DocSearch、Typesense、社群本機搜尋外掛或自訂搜尋元件 | 審慎選擇搜尋提供者；它本質上並不限於 SaaS。[搜尋](https://docusaurus.io/docs/search) |
| Starlight | 預設使用 Pagefind；可選配 Algolia DocSearch 外掛 | 本機索引在此已是標準選項。[網站搜尋](https://starlight.astro.build/guides/site-search/) |
| Fumadocs | 內建伺服器搜尋，或搭配靜態用戶端使用的靜態匯出索引；亦可使用其他提供者 | 靜態模式會下載匯出的索引，因此語料庫大小會影響用戶端成本。[內建搜尋](https://www.fumadocs.dev/docs/headless/search/orama) |
| VitePress | 透過本機提供者在瀏覽器中使用 MiniSearch；亦可改用 Algolia 與其他整合方案 | 評估斷詞效果、相關性與下載的索引大小。[搜尋](https://vitepress.dev/reference/default-theme-search) |
| Rspress | 使用 FlexSearch 的內建全文搜尋 | 檢查產生的索引與任何自訂搜尋擴充功能。[簡介](https://rspress.rs/guide/start/introduction) |
| Mintlify | 託管式文件搜尋，可設定排名、排除項目與結果呈現方式 | 檢查服務設定與存取規則。將頁面從搜尋中排除，並不代表該頁面無法被存取。[搜尋](https://www.mintlify.com/docs/optimize/search) |
| Quarto | 預設為本機建置的全文索引；可選配託管式 Algolia | 評估本機索引傳遞或所選用的外部服務。[網站搜尋](https://quarto.org/docs/websites/website-search.html) |
| MyST | 搜尋行為取決於所選的網站／主題與部署方式 | 在實際部署環境中檢查網路行為；本比較不對每個 MyST 主題是否使用特定本機引擎做無根據的假設。[主題](https://mystmd.org/guide/website-templates)、[部署](https://mystmd.org/guide/deployment) |

本機索引能讓查詢處理留在瀏覽器端進行，但宿主仍會傳送頁面與資產。分析工具、自訂元件與外部提供者都可能產生額外的網路流量；反之，搜尋服務也可以自行託管。請檢視實際的請求與部署邊界；「靜態」或「本機搜尋」本身都不足以證明所有內容皆具備機密性。

## 語系與版本 {#locales-and-versions}

| 系統 | 既有的工作流程或整合邊界 |
| --- | --- |
| Lumen | 已具備語系欄位與過時翻譯診斷。語系路由、已翻譯 UI、版本快照與選擇器仍需由應用程式端實作。需驗證所安裝 Pagefind 的語言處理；伺服器搜尋語系選項尚未強制生效 |
| Docusaurus 3 | 內建翻譯檔案慣例以及版本化的文件／側邊欄快照。[i18n](https://docusaurus.io/docs/i18n/introduction)、[版本控制](https://docusaurus.io/docs/versioning) |
| Starlight | 內建多語系路由、備援內容與 RTL 支援。其官方目錄將文件版本控制列為社群外掛程式。[i18n](https://starlight.astro.build/guides/i18n/)、[外掛程式](https://starlight.astro.build/resources/plugins/) |
| Fumadocs | 文件 i18n 會與宿主框架協同運作；版本化的根資料夾可共用同一個網站，或由各版本採用獨立部署。[i18n 整合](https://www.fumadocs.dev/docs/next/internationalization)、[版本導覽](https://www.fumadocs.dev/docs/next/navigation) |
| VitePress | 文件已說明語系目錄與各語系專屬組態。發行版本的部署／導覽策略需另行選擇並驗證。[國際化](https://vitepress.dev/guide/i18n) |
| Rspress | 提供語言組態與各語言的文件／導覽；預設佈景主題支援多版本組態與版本目錄。[i18n](https://rspress.rs/guide/basic/i18n)、[多版本](https://rspress.rs/guide/basic/multi-version) |
| Mintlify | 導覽群組支援版本選擇器與語言組織方式。內容生命週期與翻譯流程仍需搭配編輯規範。[導覽](https://www.mintlify.com/docs/organize/navigation) |
| Quarto / MyST | 從發佈與託管結構著手，再驗證所需的語系／版本 URL、選擇器與匯出結果。此處引用的網站／佈景主題來源並未建立同等的開箱即用 SDK 版本工作流程。[Quarto 網站](https://quarto.org/docs/websites/)、[MyST 部署](https://mystmd.org/guide/deployment) |

翻譯中繼資料、已翻譯介面標籤、語系路由與搜尋語言處理屬於各自獨立的功能。同樣地，連結兩個建置版本的下拉選單，也不同於建立並維護發行快照。試用時應納入舊版深層連結、缺漏翻譯與跨版本導覽的測試。

## 擴充控制、部署與驗證成本 {#extension-control-deployment-and-evidence-cost}

| 選項 | 團隊可控制的部分 | 需納入考量的工作 |
| --- | --- | --- |
| Lumen | 解析器／轉換 API、語料庫閘門、受信任的 React 版面配置與島嶼（islands）；靜態輸出或選用的 Titan 服務 | 維護擴充功能；測試每項匯出與互動行為；明確設定經過驗證的託管與即時服務 |
| Docusaurus 3 | Node 外掛程式生命週期、佈景主題與 React／MDX 元件 | 針對各支援版本驗證外掛程式／佈景主題變更與內容。[架構](https://docusaurus.io/docs/advanced/architecture) |
| Starlight | Astro 整合、UI 覆寫與官方／社群外掛程式 | 驗證所選用的外掛程式與島嶼／框架整合。[外掛模型](https://starlight.astro.build/resources/plugins/)、[島嶼架構](https://docs.astro.build/en/concepts/islands/) |
| Fumadocs | 在所選框架內控制核心公用程式、UI 與內容來源 | 自行負責框架路由／算繪、來源結構描述與搜尋部署。[簡介](https://www.fumadocs.dev/docs)、[搜尋](https://www.fumadocs.dev/docs/headless/search/orama) |
| VitePress / Rspress | Vue 或 React 文件程式碼、佈景主題組態與建置擴充功能 | 維護所選的元件生態系，並驗證 SSR、搜尋與自訂整合。[VitePress](https://vitepress.dev/guide/using-vue)、[Rspress](https://rspress.rs/guide/start/introduction) |
| Mintlify | 儲存庫內容、具文件說明的元件擴充功能與代管專案設定 | 檢視平台限制與服務組態；其快速入門採用代管部署以及 Git 或網頁編輯器，但這並不代表其他所有匯出／託管選項皆不可用。[快速入門](https://www.mintlify.com/docs/quickstart)、[元件](https://www.mintlify.com/docs/customize/react-components) |
| Quarto | 文件原始檔、執行選項與發佈輸出 | 重現語言環境與產生結果；支援靜態網站託管。[執行選項](https://quarto.org/docs/computations/execution-options.html)、[發佈網站](https://quarto.org/docs/websites/) |
| MyST | 文件結構、佈景主題與靜態或應用程式部署 | 驗證所選佈景主題與匯出路徑；兩種部署模式具有不同的行為與維運需求。[部署](https://mystmd.org/guide/deployment) |

自行掌握擴充功能可獲得對其行為的控制權，但同時也須承擔升級、無障礙支援與缺陷修復的責任。代管服務將部分工作轉移給供應商，但會引入服務合約的相依性。靜態建置移除了閱讀時所需的應用程式伺服器，但仍需維護建置相依性與用戶端資產。沒有任何選項能完全消除相依性或供應鏈風險。

## 以小型可運作語料庫進行選型 {#choose-with-a-small-working-corpus}

若要建立具備完善發行快照與翻譯功能的 React SDK 入口網站，可先檢視 Docusaurus 與 Rspress 已成文的工作流程。若需求以靜態網站為主，搭配明確的用戶端島嶼與內建本機搜尋，Starlight 是值得比較的對象。若需將文件內嵌至 React 應用程式中，則可評估 Fumadocs 的資料來源與 UI 組合方式。當團隊與範例主要採用 Vue 時，VitePress 是合適的選項。若偏好代管式發佈流程，Mintlify 值得依據所需的元件與資料邊界進行評估。當工作重心在於筆記本（notebooks）、引用文獻與科學格式匯出時，則應直接試用 Quarto 與 MyST。

當同一份語料庫需要在 Omnitron 技術堆疊中同時滿足圖譜檢查、受眾投影、多重匯出與受控 React 示範時，Lumen 值得進行試用。其目前的成本在於必須自行組裝語系／版本工作流程，並驗證站台專屬的範例、部署與存取行為。這些是基於上述機制所做的工程判斷，並非宣稱任何系統在所有情境下都是最佳選擇。

請準備一份具代表性的指南、一個毀損參照、一個匯入範例、一個受限區段、一個已翻譯頁面以及一組大型搜尋結果集，並透過各候選系統的預期路徑進行建置與部署。將產出產物、尚未解決的整合工作與量測數據一併記錄下來。這將比單純比較功能數量提供更有價值的決策依據。

## 延伸閱讀 {#see-also}

- [Lumen 架構與驗證](./architecture.md)
- [使用案例與部署邊界](./use-cases.md)
- [運作展示](./showcase.md)
- [內容撰寫](./authoring.md)
- [本站實作細節](./this-site.md)
