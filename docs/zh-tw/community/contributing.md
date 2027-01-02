---
sidebar_position: 1
id: "zh-tw/community/contributing"
slug: "/zh-tw/docs/community/contributing"
title: "參與貢獻"
description: "設定原始碼或文件儲存庫，並驗證單一焦點的變更。"
locale: "zh-tw"
canonicalId: "community/contributing"
canonicalSha256: "6a72f5993480029a"
---

# 參與貢獻 {#contributing}

Omnitron 維護兩個公開儲存庫：

| 儲存庫 | 內容 |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | 執行時期、套件、監督程式、CLI 與 Web 主控台 |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | 本文件網站 |

每個儲存庫都有各自獨立的套件資訊清單與鎖定檔，您可自行決定存放位置。文件原始碼檢查需要將另外取得的 Omni 簽出目錄路徑作為明確引數傳入；網站不會從上層目錄自動探勘該路徑。請將下方範例中的絕對路徑替換為您自己的路徑。

## 開發執行時期 {#work-on-the-runtime}

請依照您所建置套件的[執行時期需求](../getting-started/installation.md#prerequisites)以及工作區 `package.json` 中宣告的 pnpm 版本進行設定。
執行使用外部服務的測試時需要 Docker。安裝前請先[檢查套件存取權限](../getting-started/package-registry.md#access)。本專案會透過 Omnitron 登錄檔路由平台套件與第三方相依性。一般安裝無須帳號。

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

在執行全面性的工作區檢查之前，請先執行相關套件的檢查：

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Omnitron 的 `pnpm -F @omnitron-dev/omnitron typecheck` 會檢查 Node.js
實作與所有伺服器測試，而 `typecheck:tests` 則可單獨執行後者。
伺服器測試夾具保留了後端的嚴格設定，並採用 Vitest 所使用的模組解析方式。
`pnpm -F @omnitron/console typecheck` 會依據相同的 Prism 與瀏覽器合約
檢查瀏覽器實作與所有 Console 測試。這些指令會在工作區 CI 型別檢查作業中執行。
成功執行的測試也必須符合當前的公開型別；
切勿透過型別強制轉型來掩蓋過時的測試夾具欄位或缺失的驗證依據。

請直接將測試路徑傳遞給 pnpm 指令碼，例如：

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

根目錄的 `pnpm test` 會執行工作區測試套件。`pnpm test:ci` 會啟動專用的
Compose 專案、執行該套件，並在成功或失敗後移除測試資源。CI 除了會執行針對發布與安全性的專屬關卡之外，也會執行完整測試套件；
通過特定關卡不能取代完整測試的執行。若要在本機重複進行測試，
請改用 `pnpm test:up` 與 `pnpm test:down`。依賴 Redis 的測試套件在 CI 中同樣使用真實的測試基礎設施。
`USE_MOCK_REDIS=true` 是明確僅限單元測試的模式；當 Redis 無法使用時，系統不會在無預警的情況下自動切換至該模式。
請閱讀[測試](../testing/index.md)以了解單元測試、整合測試與跨執行時期測試之間的差異。

## 一併更新相依性 {#update-dependencies-together}

請在獨立的簽出目錄中更新資訊清單與鎖定檔，並在變更運行中的部署之前完成建置與測試。
請使用 `package.json` 中鎖定的套件管理器版本；較舊版本的 pnpm 無法讀取由 pnpm 12 產生的所有鎖定檔。
工作區將解析規則、修補程式與明確的生命週期指令碼權限集中保存在 `pnpm-workspace.yaml` 中。

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

請檢視主要版本遷移與對等相依性（peer）版本範圍。跨主要版本的傳遞性安全性覆寫
需要針對實際使用的 API 進行相容性檢查；
僅修改解析版本並不能證明其相容性。請保留套件管理器的供應鏈檢查，並審核特定版本的例外狀況。
請針對受影響的執行時期、瀏覽器與 CLI 路徑執行檢查。

此工作區採用 `pnpm-workspace.yaml` 中宣告的提升式（hoisted）pnpm 版面配置
（於 `package.json` 鎖定 pnpm `12.31.0`，並於根目錄設定 `workspaces` 與用於選用 Bun 相容性的 `overrides`）。
它為 KB 擷取工具鏈啟用了標準 `bundledDependencies` 封存檔：
`ts-morph` 及其相依樹皆從已驗證的鎖定檔打包，確保發布的套件中包含經修正的 glob 實作。
取用端可自行選擇安裝版面配置，無須套用 Omnitron 的工作區覆寫設定。
變更工作區版面配置時，請使用 `pnpm install --frozen-lockfile` 重新安裝；
本機套件管理器設定不得覆寫受版本控制的版面配置。

工作區會透過 `@typescript/typescript6` npm 別名，將原生 TypeScript 7 編譯器安裝為 `@typescript/native`，
並將目前相容的 Compiler API 安裝為 `typescript`。
`tsc` 使用原生編譯器；ESLint 與基於 API 的工具則使用相容套件。
兩者皆為開發工具，而非應用程式執行時期的必要相依性。

`pnpm check:packages` 會打包每個公開工作區，並驗證封存檔中是否包含所有宣告的匯出項目、
型別、獨立式 source map 及指令進入點（`pnpm exec xec check-packages --archives <inventory.json>`
則可直接驗證已打包完成的發布清單，無須重新打包）。CI 會在建置完成後執行此檢查。
加上 `--install-consumer /absolute/new/directory` 可在三個獨立安裝環境中測試封存檔。
CLI 執行時期與 Lumen 各自使用一般的 `npm install`，而完整 SDK 則透過全新的鎖定檔以 `npm ci` 安裝。
每次安裝都會驗證封存檔並稽核其正式環境相依性。
發布準備作業必須通過該項稽核以及包含 TypeScript 擷取與 SQLite 日誌讀寫在內的公開執行時期檢查。
若稽核無法進行或回報存在弱點，發布準備將會失敗；工作區稽核乾淨並不能取代此項取用端檢查。

當函式庫內嵌了開發相依性時，請將其確切名稱列於 `package.json#tsup.noExternal`，
並在 tsup 建置中使用該清單。原始碼檢查會接受該建置輸入；
而封存檢查則會拒絕任何在取用端機器上仍需該套件的 JavaScript 匯入或型別宣告。

Netron React 同時提供 ESM 與 CommonJS 宣告。測試套件利用 Node.js 22.12+
原生支援的 `require(esm)` 來處理其 CommonJS 進入點條件。
請使用相同的套件構件驗證取用端應用程式，並確保 Titan 在每個應用程式中僅解析為單一執行個體。
請保留先前的鎖定檔、構件與狀態快照以便回復。
鎖定較舊執行時期的不可變實驗若要用於升級後的環境，必須另外註冊；
直接替換其記錄的雜湊值會改變實驗本身，而非重現該實驗。

Omnitron 工作區在其根目錄資訊清單中鎖定了 Xec 版本。套件資訊清單與已提交的鎖定檔會標明每個相依性及其完整性。
工作區組態宣告了覆寫與修補設定。重現較舊版本的建置時，請檢查加上標籤的發布版本，
包括任何記錄於 `vendor/` 底下的封存檔。更新這些輸入項目時，請執行相依性與套件取用端檢查；
切勿在 Omnitron 中新增第二個 SSH 傳輸層。

自 Omnitron 0.4.13 起，備份復原需要 Xec Core 0.13.2 的執行擁有權（execution-ownership）合約。
在變更版本或開始建置前，發布準備作業會同時檢查宣告的應用程式相依性與已安裝的套件。
本機隔離建置則會在執行鎖定安裝（frozen install）後重複該項檢查。
更新該合約時，請先發布所需的 Xec 套件並更新鎖定檔，再進行發布準備；
若缺少合約，系統將會明確報錯失敗。現有的密封封存檔仍可進行檢查或發布，無須重新建置。
儲存庫驅動程式依然是已鎖定的發布版 CLI；本機建置的 Xec 二進位檔不能取代必要的已發布執行時期合約。

針對 Omnitron 原始碼進行開發的取用端可使用指向單一簽出目錄的相對 `link:` 相依性。
請確保其資訊清單與工作區覆寫設定保持一致。發布建置工具會透過乾淨的 Git 複製來重現該版面配置，
並檢查每個框架連結是否都能解析至所選的複製目錄。
pnpm 12 的鎖定檔包含分別用於工具與應用程式套件的獨立 YAML 文件；
發布工具會跨這些文件讀取應用程式的匯入端（importer）圖表。

## 開發文件 {#work-on-the-documentation}

將網站複製到您選擇的目錄。若僅使用已發布的轉譯器來安裝、預覽或建置網站，並不需要 Omni 原始碼簽出目錄：

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

開發伺服器會印出其本機網址。提交變更前，請從網站儲存庫根目錄執行下列檢查：

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

正式環境建置會拒絕失效的頁面連結與錨點。請使用 `pnpm serve`
針對正式環境建置測試搜尋功能；本機搜尋索引會在建置期間產生。

原始碼清單檢查額外需要 `src/data/api-index.json` 中記錄的 Omni 原始碼修訂版本。
若僅修改文件內文，下列指令會在該修訂版本建立一個獨立的原始碼簽出目錄。
請從網站根目錄執行這些指令，並為 `OMNI_SOURCE_DIR` 選擇一個尚未使用的目標路徑；
該路徑無須與網站共用上層目錄：

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

這些清單檢查不需要安裝或建置 Omni 執行時期。
對於既有的原始碼簽出目錄，請先將 `OMNI_SOURCE_DIR` 設為其絕對路徑並使用
`git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` 驗證其提交版本，
然後再從網站根目錄執行 `pnpm check:source "$OMNI_SOURCE_DIR"`。

這些檢查會將清單、CLI 指令、套件子路徑、預設值、服務名稱及目錄涵蓋範圍與原始碼進行比對，
同時也會依據該簽出目錄的確切提交版本來驗證產生的 API 索引。
不過它們並不會驗證所有文件範例是否都能正常執行；請務必親自執行您所修改的範例。

撰寫較新的公開 API 文件時，請將 `OMNI_SOURCE_DIR` 設為包含該等變更、且已提交的乾淨平台簽出目錄。
從網站根目錄執行 `pnpm docs:api "$OMNI_SOURCE_DIR"`，並連同指南變更一起檢視產生的索引。
請在推送網站之前先推送該確切的 Omni 提交：CI 會在驗證文件前簽出該提交，
且宣告連結也會指向它。未發布的原始碼修訂版本會在簽出時因 `upload-pack: not our ref` 而失敗；
請推送經審核的原始碼，並在不更改鎖定版本的情況下重新執行檢查。
網站轉譯器與即時範例仍會使用網站鎖定檔中已發布的 Lumen 與 Prism 版本。

## 撰寫實用的文件頁面 {#write-a-useful-page}

請先說明預期結果與先決條件。針對可執行的範例使用完整的檔案名稱，
並將節錄內容標註為節錄。在影響讀者的情境下，
說明組態預設值、錯誤處理、生命週期行為以及後續的操作步驟。

- 使用句首大寫（sentence case）、明確指定程式碼語言，並採用相對連結。
- 第三方參考內容應與實際的相依性或整合項目相關。
- 使用中性的範例名稱與保留的範例網域。
- 連結至全新簽出目錄即可解析的公開原始碼路徑。
- 將提案標記為 **Design RFC**，並明確區分提案與已正式發布的 API。
- 將新頁面加入 `src/data/sidebars.json`，讓讀者能夠找到它。

## 修改程式碼 {#change-the-code}

請遵循套件現有的慣例與儲存庫指示。進行重構時，
請在同一次變更中移除被取代的實作、別名及其呼叫端。
一併更新公開匯出、測試與文件，並在公開合約變更時記錄遷移說明。
修正錯誤時，請新增能重現該錯誤行為的迴歸測試。

請明確標示僅限型別的匯入（type-only imports），並為相對 ESM 匯入加上 `.js` 副檔名。
請使用儲存庫的 lint 與格式化組態。

## 提交變更 {#submit-a-change}

請在您修改的儲存庫中開啟一個焦點明確的 Pull Request，說明遭遇的問題、變更後的行為，
以及您實際執行的檢查項目。當程式碼與手冊需要一併修改時，請連結相關的文件 PR。

請使用具描述性的 Conventional Commits 標題，例如
`fix(titan-cache): invalidate tagged entries` 或
`docs(netron): explain HTTP startup`。

## 發布流程 {#release-process}

此儲存庫使用 Xec 作為其腳本引擎。請透過 `pnpm install --frozen-lockfile` 安裝的鎖定版本 CLI 來執行簽入的腳本流程；`pnpm release` 與 `pnpm exec xec release` 為相同的進入點。不需要額外設定臨時的發布者或個人 shell 環境。

實作位於 `.xec/commands/`：`release`、`release-build`、`check-packages`、`reproduce` 與 `update`。它們會直接向 Xec 註冊其選項、引數與更新子命令；沒有第二個引數剖析器或替代的發布腳本。請使用 `pnpm exec xec release --help`、`pnpm exec xec update --help`，或特定子命令的 `--help`。未知選項、多餘引數與互相衝突的發布操作會在執行動作前失敗。

從乾淨的 `main` 分支開始，選擇一個尚未使用的穩定版 `VERSION`，並在 `CHANGELOG.md` 的 `## [Unreleased]` 底下記錄變更內容。接著檢查套件清單與發布計畫。

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

預演（dry run）會檢查遠端標籤與套件可用性，但不會保留版本號。若要執行完整發布，指定發布者需在操作人員主機上執行下一個指令。**這會推送原始碼與標籤、發布套件並建立 GitHub release。** 執行中的服務不會受到影響。

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` 會在 GitHub 上請求 Linux 環境的準備工作，並等待該確切提交上的必要原始碼 CI 作業完成。Xec 會在本地發布者上傳之前驗證已封存的批次與標籤。在封存檔、版本號、Git 修訂版本與發布說明檢查通過後，便會產生最終的 `complete: true` 收據。`--published` 則會獨立於本地封存檔之外，將公開登錄檔中繼資料與 GitHub 標籤及套件清單進行比對。

### 在本地端準備 {#prepare-a-release-locally}

若要分開進行本地準備與後續發布，請從確切的原始碼提交開始。

```sh
pnpm exec xec release <version> --prepare
```

此指令會提交同步後的公開版本號、在隔離的原始碼匯出環境中建置並檢查套件封存檔，並在取用端驗收通過後建立本地附註標籤。正式發布將使用這些通過驗收的封存檔。獨立建置比對、CI 以及原生轉換／回滾則屬於下方另一項執行時期資格驗證；npm 發布並不需要該資格驗證，也不會啟用安裝。

產生端（producer）只會建置並凍結其執行時期一次。Xec 會將每個公開套件打包一次、加入其確切的原始碼來源資訊（provenance）、進行驗證（包含打包封存檔內自包含的 source map），並在取用端驗收前保留產生的不可變批次。取用端檢查會讀取這些完全相同的封存檔位元組，絕不會重新打包替代品。此合約需要已發布的 Xec Ops。對於 Omnitron 0.4.51，工作區與 CLI 將相容的 Xec 套件鎖定在 `^0.13.11`。請保留已簽入的 lockfile。

若驗收失敗，請從相同的乾淨提交與輸入重新執行 `--prepare`。Xec 會驗證 `producer.json` 與每個封存檔，然後在全新的純原始碼快照中執行驗收。它會安裝驗證工具，但不會重新建置產生端。只有在驗收與清理都成功後，才會寫入最終的 `release.json`。已變更的輸入或損毀的封存檔會被明確拒絕，而不是當成快取未命中並暗自啟動另一次建置。

執行時期資格驗證會驗證已通過驗收的第一次建置，並從全新的簽出（checkout）與凍結的安裝環境再執行一次建置。因此，準備階段與執行時期資格驗證總共會使用兩次獨立的乾淨建置。兩者皆使用相同的提交、Node 版本、平台、架構、鎖定版本的 pnpm 與建置原則，且皆停用建置快取讀取。環境變數是明確替換而非疊加：只會選取必要的系統／工具／快取設定與公開 Vite 輸入；daemon 權限與環境中的 Turbo 憑證會被排除。收據會綁定環境與組態摘要、凍結的 lockfile 以及已安裝的 Xec driver 閉包，且不會記錄憑證值。`NODE_OPTIONS` 可設定資源與診斷限制，但不得將外部載入器注入產生端。兩個產生端都會依據已簽入的 pnpm 原則執行待處理的相依性建置，而不會還原原生副作用快取。封存的執行時期、Console 與正規化後的套件封存檔必須完全相符。缺少、已變更或不相容的準備證據會中止資格驗證。CI 與原生作業仍會執行各自針對目標平台的建置。未提供準備結果時，獨立的 `pnpm check:reproducibility` 閘門也會執行兩次全新建置。

在每次工作區建置中，`pnpm build` 會執行 `scripts/ci/workspace-build.mjs`，在單一 Turbo 圖中請求 `build` 與 `build:titan`，並對照 `.turbo/runs/*.json` 驗證規劃的任務與輸入雜湊值，使共用的先決條件只會執行一次，同時仍強制維持其宣告的執行順序。在隔離資源受限的建置環境時，`pnpm exec xec verify --ci --serial` 會搭配 `--concurrency=1` 與 `--workspace-concurrency=1` 執行驗證套件。完整工作區測試作業會先完成該建置，再搭配 `TURBO_FORCE=true` 執行 `pnpm test:ci --only`：每個一般套件測試都會在不還原快取結果的情況下執行，且其建置先決條件已準備就緒。一般開發者指令 `pnpm test:ci` 仍會建置先決條件。這些改動消除了重複工作；實際的發布耗時取決於本地與遠端執行完成的時間。

CI 可重現性作業會先安裝這份相同的凍結工作區，再執行 `pnpm check:reproducibility`，該指令會呼叫鎖定版本的 Xec 引擎。全新的 runner 不會依賴全域安裝的 Xec 或其他作業的建置輸出。

針對受管安裝的轉換流程執行執行時期資格驗證：

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` 只會為 CI 推送確切的原始碼分支；若 Git 發布由其他流程分開處理，請省略此旗標。獨立建置比對、CI 與原生轉換／回滾會並行執行。`.xec/release-policy.mjs` 會選擇 CI 執行器與確切的 Node 版本。此儲存庫使用 GitHub Actions；應用程式部署本身並不依賴 GitHub。

資格驗證會將每個結果綁定至候選提交、先前的後端、原則與建置用的 Node 版本。它要求所有已設定的 CI 作業，以及每個已設定 Node 版本上的原生轉換與回滾均須通過。這些檢查是執行時期更新的准入條件；僅通過 npm 驗收並不足以滿足要求。遺失的工作流程分派回應會透過其儲存的意圖進行協調；重複執行指令不會重複分派。失敗的原生執行仍會維持失敗狀態。請先進行檢查，再明確重試該 GitHub 執行；當資格驗證恢復時，Xec 會觀察其新的嘗試結果。

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

準備證據會保留於 `.release-artifacts/qualification/<commit>/preparation/` 底下：執行時期的 `BUILD.json` 會記錄產生過程，而 `PREPARATION.json`、`sdk/` 與 `sdk-inventory.json` 則只有在 Xec 封存已通過驗收的批次後才會定案。單憑 `BUILD.json` 並不構成取用端驗收或發布授權。資格驗證目錄會保留包含各階段證據的 `qualification.json`，以及已驗收之獨立建置的 `QUALIFICATION.json`、執行時期與 SDK 封存檔。恢復執行時，已完成的階段會經過重新驗證並重複使用。不完整的建置目錄並非已完成的收據。重複執行 `--qualify` 會恢復此次執行時期資格驗證；它不會發布套件。

`pnpm exec xec release <version> --status` 會檢查已通過驗收的 npm 封存檔與發布收據，不會觸發建置、工作流程分派或變更收據。它回報的是發布就緒狀態，而非執行時期啟用就緒狀態。

原生 CI 會保留實際經過測試的 Linux 執行時期。Xec 會下載它們，驗證其來源、執行記錄、嘗試次數、封存檔校驗和與執行時期摘要，並使用 Omnitron 的封存檔驗證器進行解壓縮。若要使用外部建置磁碟區，請將發布簽出目錄、暫存目錄與套件管理員快取置於該磁碟區上。在 Unix 上，Xec 要求 `.release-artifacts` 及其版本目錄必須是屬於發布操作人員且權限模式為 `0700` 的真實目錄。最後請從該簽出目錄完成操作，並確認 `origin` 指向專案儲存庫。

套件準備階段會一併測試 CLI 與 Netron React、完整的公開 SDK，以及單獨的 Lumen。Lumen 的 SSR、MCP 與瀏覽器檢查會使用已安裝的套件及其選用相依性。請檢查 `.release-artifacts/<version>/<commit>/` 底下的 `release.json`、SHA-512 摘要與 `NOTES.md`。

發布已封存的批次：

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

發布作業會驗證已通過驗收的封存檔清單、標準產生端與驗收收據、原始碼提交、腳本流程、原則與相依性 lockfile。若缺少驗收結果、清理未完成或證據遭變更，將會阻止發布。此步驟不會重複建置、取用端檢查或執行時期目錄樹雜湊計算；執行發布的程序可以使用與所記錄產生端不同的 Node 版本或環境。

只有受管的發布者可以上傳已封存的封存檔。GitHub 工作流程會以匿名方式下載相依性，無法執行發布。即使是分開準備的批次，本地操作人員仍需要在 `main` 上為該確切修訂版本完成成功的原始碼 CI 推送。

### 登錄檔存取與復原 {#browser-approval-for-a-package-batch}

保留原始版本提交、附註標籤與 `.release-artifacts/` 目錄。使用 `pnpm exec xec release "$VERSION" --status` 來判斷尚餘哪些步驟。

| 觀察結果 | 下一步 |
| --- | --- |
| `waiting-for-preparation` | 在同一個提交上重複執行原本的 `--ship --managed-registry`，以尋找已記錄的 GitHub 請求。 |
| `awaiting-acceptance` | 針對本機準備作業重複執行 `--prepare`。Xec 會重複使用已封存的封裝檔。 |
| `prepared` | 使用 `--finish --managed-registry`。Xec 會在推送標籤之前檢查整個批次。 |
| `partial-publication` | 檢查原始的上傳收據。解決任何不確定狀態後，使用 `--resume --managed-registry` 並搭配確切的遠端標籤。 |
| `registry-receipts-complete` | 使用 `--published` 進行驗證。若缺少 GitHub 發行版本，請單獨進行復原。 |

狀態不確定的上傳作業可能已經成功。繼續之前，請先向登錄檔維運人員確認已儲存的版本。請保持日誌完整無損。將第二次上傳作為測試是不安全的。

若要復原遺失的 GitHub 發行版本，請將 `CHECKOUT` 設為原始標籤的乾淨簽出根目錄（包含其原始封裝檔、發行說明與收據）。目前的驅動程式會驗證標籤與已下載的封裝檔，並可建立該 GitHub 發行版本；但它無法上傳套件或變更現有的發行版本。

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### 修正未提交的草稿 {#correct-an-unsubmitted-draft}

若在本機準備後透過驗證發現缺陷，請將已準備的提交連同其原始封裝檔保留在同一個存放庫的乾淨簽出中。在 `main` 上提交修正，然後從 `main` 執行 `pnpm exec xec release <version> --supersede <old-checkout>`。Xec 會驗證舊的已封存產物、拒絕任何包含發佈日誌或遠端標籤的情況，並在使用 compare-and-swap 移除舊本機標籤之前，將附註物件保留在 `refs/release-attempts/` 下。它絕不會變更 npm 版本或遠端參照。接著在新的提交上重複執行準備作業。已經提交的發行版本必須以完全相同的位元組繼續完成，或改用新版本。

### 受管控制器更新 {#managed-controller-updates}

Xec 會透過 Omnitron 現有的生命週期 API 協調更新。背景服務（daemon）負責角色檢查、不可變的執行時期釘選（pin）、作業鎖定、進度追蹤與回復。Xec 不會透過 SSH 停止服務，也不會實作另一個處理程序擁有者。

從已驗證的簽出目錄，為已發佈的發行版本準備選定的已註冊遠端節點：

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

該程序會匯入保留的原生執行時期、暫存相符的變體並傳回持久化的 Omnitron 計畫，但不會啟用它們。在套用之前請先檢視該計畫及其影響（提供 `--release <version>` 以符合檢視的計畫，若從受管登錄檔拉取則加上 `--managed-registry`）：

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

若要在規劃前驗證已發佈的版本或擷取特定提交的執行時期，請使用 `pnpm exec xec update qualify <version>` 或 `pnpm exec xec update fetch <commit>`。

遭到封鎖或狀態不確定的作業會保留其收據，並傳回非零結束狀態以及控制器的拒絕原因。移轉不相容需要單獨進行資料庫轉換；該程序不會繞過該項拒絕。

使用 `--request-id <uuid>` 來重複使用已知的規劃請求。在遺失啟用回應後，請檢查或對帳該 ID；切勿盲目重播啟用作業。來自其他建置器的已驗證執行時期可透過 `--runtime <directory>` 提供。`--cli <executable>` 用於選擇機群控制器 CLI。

對於已完成的本機開發批次，請使用原生的 local-sync 命令（當本機堆疊範圍未變更時則使用 `local-auto`）：

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

準備作業會傳回監管（supervision）、Console 與確切的本機堆疊選擇的檢視報告。套用摘要可能會重新啟動這些應用程式；請先檢視範圍與復原限制。中斷後請檢查狀態。若候選版本已提供檢視過的狀態，請使用 `local-sync --review <sha256> --reconcile`；它會觀察完整驗收而不重新啟動任何項目。需要時請使用 `local-sync --review <sha256> --rollback` 請求還原。過期的驗收觀察仍屬未確認狀態，其本身不會授權另一次重新啟動。設定 `OMNITRON_DEV_CACHE` 或使用 `--cache-dir` 以在批次之間保留已驗證的建置。狀態檢查、對帳與復原會重複使用保留的證據，而不會啟動建置。支援的本機命令包括 `local-stage`（暫存候選產物而不套用）、`local-cleanup`（`--status` 用於檢查建置快取，或使用 `--installed --status` 與 `--installed --review <sha256>` 來汰除 `$OMNITRON_HOME/runtime/releases/` 下未被引用的已安裝執行時期，同時保護最新的 5 個版本、近期異動過的目錄樹，以及作用中／回復／Docker 參照）、`revalidate`（透過已封存的 `--reader-commit` CLI 執行 `stack revalidate --checkout-restart`）、`reattest`（確認單一本機專案的保留啟動；`reattest` 與 `local-auto` 皆接受符合存放庫物件格式的完整 SHA-1 或 SHA-256 消費端提交，而 `--reader-commit` 與框架提交仍維持 40 字元 SHA-1，且 `local-auto` 會在準備前與啟用前透過 `omnitron --json sdk status --project-dir <root> --stack <stack>` 驗證任何單獨接受的 `stack-reattest` `scopedReview` 交接），以及 `local-sync --reserve-console` / `--discard-console` 用於管理 Console 容器保留。乾淨的本機提交會重複使用 `.runtime-build.lock` 下已驗證的凍結 `node_modules` 目錄樹，而建置空間檢查則每 2 秒取樣一次可用空間（包含自動的 macOS 磁碟映像檔底層磁碟區偵測；可透過 `OMNITRON_DEV_CACHE_RESERVE_MIB` 調高 1/64 容量的下限，並限制於 1–8 GiB 之間）。

對於無人值守的 Linux 部署與直接冷切換（cold A→C）主機系統替換，請使用統一的部署命令與啟動器產生器：

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
pnpm exec xec publish-initial-runtime <commit> --previous <prev> --work <0700-dir> --reader-artifact <sha256> --linux-fs <tgz>
pnpm exec xec publish-initial-runtime <commit> --source <sealed-dir> --artifact <sha256> --reader-artifact <sha256> --linux-fs <tgz>
```

`xec update deploy` 處理 `kind: 'platform'`（直接 A→C Linux 轉換）、`kind: 'owner'`（專案提供的 `ownerAdapter` 並搭配主機入口維護）以及已註冊的堆疊原則（`stackAuto`）。`xec host-client` 會寫入一個 `0700` 啟動器，透過 `runuser` 降權 root 以執行已註冊服務帳號的 CLI。`xec publish-initial-runtime` 會將已驗證且釘選 `@xec-sh/linux-fs` `0.13.10` 的 Linux x64 `v24.10.0` 初始安裝散佈版進行驗證／繼續或匯入至 `$OMNITRON_HOME/initial-node-catalog/<artifact>`，供 Console 的 **Install Omnitron** 使用。

若僅進行後端轉換，以下個別命令會保留執行擁有者。Xec 會執行已封存候選版本自身的 Node 與 CLI，讓准入檢查（admission checks）能理解其需求；對於這些本機檢查／套用作業，`--cli` 無法以較舊的 CLI 替代：

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

這些命令會保留執行擁有者。必要的擁有者、guardian 或結構描述（schema）轉換將由 Omnitron 回報，且必須遵循其自身經過檢視的計畫；絕不會靜默併入後端更新中。當其部署組態有需求時，更新 Console 容器亦為一項單獨的服務作業。

CI 預演會透過實際的 Xec CLI 對迴路登錄檔（loopback registry）執行發行流程，涵蓋部分發佈、延遲可見性、衝突的摘要與確切的 Git 參照。驗證測試涵蓋失敗與略過的作業、遺失的分派回應、接續的建置以及不完整的證據。更新測試則驗證規劃作業無法啟用後端，且不會重複執行狀態不確定的啟用作業。

## 回報問題 {#report-a-problem}

請在[原始碼議題](https://github.com/omnitron-dev/omni/issues/new)中附上套件版本、Node.js 版本、作業系統、預期行為、實際觀察到的行為以及最小重現範例。若要回報文件問題，請至[網站存放庫](https://github.com/omnitron-dev/website/issues/new)。安全性回報請遵循[安全性原則](./security.md)。

貢獻內容採用本專案的 MIT 授權條款。
