---
sidebar_position: 1
id: "zh-tw/community/contributing"
slug: "/zh-tw/docs/community/contributing"
title: "參與貢獻"
description: "設定原始碼或文件儲存庫並驗證針對性的變更。"
locale: "zh-tw"
canonicalId: "community/contributing"
canonicalSha256: "6b0a5abdf94c539b"
---

# 參與貢獻 {#contributing}

Omnitron 維護兩個公開儲存庫：

| 儲存庫 | 內容 |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | 執行時期、套件、監督程式、CLI 與網頁主控台 |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | 本文件網站 |

每個儲存庫都有各自的套件資訊檔（manifest）與鎖定檔（lockfile），請分別選擇各自的存放位置。文件原始碼檢查會將另外取得的 Omni 檢出（checkout）路徑作為明確參數傳入；網站不會從上層目錄自動偵測該路徑。請將下方的範例絕對路徑替換為您自己的路徑。

## 開發執行時期 {#work-on-the-runtime}

請依據您要建置的套件遵守[執行時期需求](../getting-started/installation.md#prerequisites)，並使用工作區 `package.json` 中宣告的 pnpm 版本。使用外部服務的測試需要用到 Docker。安裝前請先[檢查套件存取權限](../getting-started/package-registry.md#access)。本專案會透過 Omnitron 登錄檔（registry）路由平台套件與第三方相依套件，一般安裝不需要帳號。

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

在執行大範圍的工作區檢查之前，請先執行相關的套件檢查：

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Omnitron 的 `pnpm -F @omnitron-dev/omnitron typecheck` 會檢查 Node.js 實作與所有伺服器測試；`typecheck:tests` 則單獨執行後者的檢查。伺服器測試裝置（fixture）會保留後端的嚴格設定，並採用 Vitest 所使用的模組解析方式。`pnpm -F @omnitron/console typecheck` 會根據相同的 Prism 與瀏覽器合約檢查瀏覽器實作與所有 Console 測試。這些指令會在工作區 CI 的型別檢查作業中執行。成功執行的測試也必須符合其目前的公開型別；請勿使用型別轉換來掩蓋過時的測試裝置欄位或缺少的驗證證據。

請直接將測試路徑傳遞給 pnpm 指令碼，例如：

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

根目錄的 `pnpm test` 會執行整個工作區測試套件。`pnpm test:ci` 會啟動專屬的 Compose 專案、執行該測試套件，並在成功或失敗後移除測試資源。CI 除了針對性的發佈與安全性關卡外，也會執行完整測試套件；通過單項針對性關卡並不能取代完整執行。若需在本機重複執行測試，請改用 `pnpm test:up` 與 `pnpm test:down`。依賴 Redis 的測試套件在 CI 中同樣使用真實的測試基礎設施。`USE_MOCK_REDIS=true` 是明確的純單元測試模式；當 Redis 無法使用時，系統不會自動靜默切換至該模式。如需了解單元測試、整合測試與跨執行時期測試之間的差異，請閱讀[測試](../testing/index.md)。

## 一併更新相依套件 {#update-dependencies-together}

請在獨立的檢出目錄中更新套件資訊檔與鎖定檔，並在變更執行中的部署之前先進行建置與測試。請使用 `package.json` 中鎖定的套件管理器版本；較舊版本的 pnpm 無法讀取 pnpm 12 產生的所有鎖定檔。工作區將解析規則、修補（patch）與明確的生命週期指令碼權限保存在 `pnpm-workspace.yaml` 中。

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

請檢視主要版本（major-version）遷移與對等相依套件（peer dependency）範圍。跨主要版本的遞移安全性覆寫需要針對實際使用的 API 進行相容性檢查；僅修改解析版本並無法確保相容性。請保留套件管理器的供應鏈檢查，並檢視特定版本的例外情況。針對受影響的執行時期、瀏覽器與 CLI 路徑執行檢查。

工作區採用宣告於 `pnpm-workspace.yaml` 的提升式（hoisted）pnpm 配置（在 `package.json` 中鎖定 pnpm `12.31.0`，並在根目錄設定 `workspaces` 與用於選用 Bun 相容性的 `overrides`）。該配置為知識庫（KB）擷取工具鏈啟用了標準 `bundledDependencies` 封存檔：`ts-morph` 及其相依樹會從經過測試的鎖定檔中打包，以在發佈的套件中保留修正後的 glob 實作。使用端可自行選擇安裝配置，不需要 Omnitron 的工作區覆寫設定。變更工作區配置時，請使用 `pnpm install --frozen-lockfile` 重新安裝；本機的套件管理器設定不得覆蓋受版本控制的配置。

工作區透過 `@typescript/typescript6` npm 別名將原生 TypeScript 7 編譯器安裝為 `@typescript/native`，並將目前相容的 Compiler API 安裝為 `typescript`。`tsc` 使用原生編譯器；ESLint 與基於 API 的工具則使用相容套件。兩者皆為開發工具，並非應用程式的執行時期必要條件。

`pnpm check:packages` 會打包每個公開工作區，並驗證封存檔中是否包含所有已宣告的匯出（export）、型別、自包含來源對應（self-contained source map）與指令進入點（`pnpm exec xec check-packages --archives <inventory.json>` 則可直接驗證已打包的發佈清單而不需重新打包）。CI 會在建置後執行此檢查。加上 `--install-consumer /absolute/new/directory` 可在三個獨立安裝環境中測試封存檔：CLI 執行時期與 Lumen 各自使用一般的 `npm install`，完整 SDK 則使用 `npm ci` 從全新的鎖定檔安裝。每個安裝環境都會驗證封存檔並稽核（audit）其正式環境相依套件。發佈準備作業要求通過該稽核以及公開執行時期檢查，包括 TypeScript 擷取與 SQLite 日誌讀寫。若稽核無法進行或回報任何弱點，準備作業便會失敗；工作區稽核通過無法取代這項使用端檢查。

當函式庫內嵌開發相依套件時，請在 `package.json#tsup.noExternal` 中列出其確切名稱，並在 tsup 建置中使用該清單。原始碼檢查會接受該建置輸入；而封存檔檢查則會拒絕任何在使用端機器上仍需依賴該套件的 JavaScript 匯入或型別宣告。

Netron React 同時提供 ESM 與 CommonJS 宣告。測試套件會使用 Node.js 22.12+ 原生的 `require(esm)` 支援來處理其 CommonJS 進入點條件。請使用相同的套件產物驗證使用端應用程式，並確保 Titan 在每個應用程式中只解析為單一實例。請保留先前的鎖定檔、產物與狀態快照以便還原（rollback）。鎖定較舊執行時期的不可變實驗若要使用升級後的環境，必須另外註冊一筆項目；替換其紀錄的雜湊值會改變實驗本身，而非重現實驗。

Omnitron 工作區在其根目錄資訊檔中鎖定了 Xec。套件資訊檔與已提交的鎖定檔會標明每個相依套件及其完整性。工作區設定則宣告了覆寫與修補項目。重現舊版建置時，請檢查對應標籤的發佈版本，包含記錄於 `vendor/` 下的任何封存檔。更新這些輸入項目時，請執行相依套件與套件使用端檢查；請勿在 Omnitron 中新增第二個 SSH 傳輸層。

自 Omnitron 0.4.13 起，備份復原需要 Xec Core 0.13.2 的執行所有權（execution-ownership）合約。發佈準備作業在變更版本或開始建置前，會同時檢查已宣告的應用程式相依套件與已安裝的套件。本機隔離建置則會在凍結安裝後重複進行該檢查。更新該合約時，請在準備作業前先發佈所需的 Xec 套件並更新鎖定檔；缺少合約將會明確失敗。現有的密封封存檔仍可在不重新建置的情況下進行檢查或發佈。儲存庫驅動程式仍維持為鎖定的已發佈 CLI；本機建置的 Xec 執行檔無法取代所需的已發佈執行時期合約。

針對 Omnitron 原始碼進行開發的使用端可以使用指向單一檢出目錄的相對 `link:` 相依性。請保持其資訊檔與工作區覆寫設定一致。發佈建置器會使用乾淨的 Git 複製（clone）來重現該配置，並檢查每個框架連結是否都能解析至所選的複製目錄。pnpm 12 鎖定檔為工具套件與應用程式套件包含獨立的 YAML 文件；發佈工具會跨這些文件讀取應用程式的匯入端（importer）圖譜。

## 編寫與維護文件 {#work-on-the-documentation}

將網站複製到您選擇的目錄。使用已發佈的算繪器（renderer）安裝、預覽或建置網站時，不需要先取得 Omni 檢出目錄：

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

開發伺服器會輸出其本機網址。提交變更前，請從網站儲存庫根目錄執行下列檢查：

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

正式環境建置會拒絕損壞的頁面連結與錨點。請使用 `pnpm serve` 針對正式環境建置測試搜尋功能；本機搜尋索引會在建置期間產生。

原始碼清單檢查另外需要記錄於 `src/data/api-index.json` 中的 Omni 原始碼修訂版。若僅為純文字說明變更，下列指令會在該修訂版建立一個獨立的原始碼檢出目錄。請從網站根目錄執行這些指令，並為 `OMNI_SOURCE_DIR` 選擇一個尚未使用的目標路徑；它不需與網站共用上層目錄：

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

這些清單檢查不需要安裝或建置 Omni 執行時期。對於既有的原始碼檢出目錄，請先將 `OMNI_SOURCE_DIR` 設為其絕對路徑，並使用 `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` 驗證其提交（commit），然後再從網站根目錄執行 `pnpm check:source "$OMNI_SOURCE_DIR"`。

這些檢查會將清單、CLI 指令、套件子路徑、預設值、服務名稱與目錄涵蓋範圍與原始碼進行比對，同時也會針對該檢出目錄的確切提交驗證產生的 API 索引。這些檢查無法保證每個文件範例都能順利執行；請務必實際執行您修改過的範例。

當為較新的公開 API 編寫文件時，請將 `OMNI_SOURCE_DIR` 設為包含這些變更且乾淨、已提交的平台檢出目錄。從網站根目錄執行 `pnpm docs:api "$OMNI_SOURCE_DIR"`，並隨指南變更一併檢視產生的索引。在推送網站之前，請先推送該確切的 Omni 提交：CI 在驗證文件前會先檢出該提交，且宣告連結也會指向該提交。未發佈的原始碼修訂版在檢出時會以 `upload-pack: not our ref` 失敗；請推送已審查的原始碼並在未變更鎖定版本的情況下重新執行檢查。網站算繪器與即時範例仍會使用網站鎖定檔中已發佈的 Lumen 與 Prism 版本。

## 撰寫實用的文件頁面 {#write-a-useful-page}

請先說明預期成果與前置條件。可執行的範例請使用完整的檔案名稱，片段摘錄則應標示為節錄。在影響讀者的地方，請說明組態預設值、錯誤、生命週期行為與接下來的操作步驟。

- 標題採用句首大寫（sentence case），程式碼區塊明確標註語言，並使用相對連結。
- 確保第三方參考資料與實際相依套件或整合項目相關。
- 使用中性的範例名稱與保留的範例網域。
- 連結至全新檢出即可解析的公開原始碼路徑。
- 將提案標記為 **Design RFC**，並與已發佈的 API 明確區分。
- 將頁面加入 `src/data/sidebars.json`，方便讀者瀏覽與探索。

## 修改程式碼 {#change-the-code}

請遵循套件既有的慣例與儲存庫指示。重構期間，請在同一次變更中移除已被取代的實作、別名及其呼叫端。請一併更新公開匯出、測試與文件；若公開合約有所變更，請記錄遷移方式。修正錯誤時，請新增一個能重現該失敗行為的迴歸測試。

請明確標示僅限型別的匯入（type-only import），並為相對 ESM 匯入加上 `.js` 副檔名。請使用儲存庫的 lint 與格式化設定。

## 提交變更 {#submit-a-change}

在您修改的儲存庫中開啟一個主題明確的 pull request。說明問題背景、變更後的行為以及您實際執行過的檢查。當程式碼與手冊需要一併變更時，請附上相關文件 PR 的連結。

請使用具描述性的 Conventional Commits 標題，例如 `fix(titan-cache): invalidate tagged entries` 或 `docs(netron): explain HTTP startup`。

## 發布流程 {#release-process}

此儲存庫使用 Xec 作為腳本引擎。請透過由 `pnpm install --frozen-lockfile` 安裝的鎖定版本 CLI 來執行已簽入的配方（recipes）；`pnpm release` 與 `pnpm exec xec release` 為相同的進入點。不需要任何暫時的發布環境或個人 Shell 設定。

實作位於 `.xec/commands/` 目錄中：`release`、`release-build`、`check-packages`、`reproduce` 與 `update`。它們直接向 Xec 註冊選項、引數與更新子命令；沒有第二套引數剖析器或替代的發布腳本。請使用 `pnpm exec xec release --help`、`pnpm exec xec update --help` 或特定子命令的 `--help`。未知選項、多餘引數以及相互衝突的發布操作都會在執行動作前失敗。

從乾淨的 `main` 分支開始，選擇一個尚未使用的穩定版 `VERSION`，並將變更記錄於 `CHANGELOG.md` 的 `## [Unreleased]` 底下。接著檢查套件清單與發布計畫。

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

試執行（dry run）會檢查遠端標籤與套件的可用性，而不會保留該版本。若要執行完整發布，指定的發布者會在維運主機上執行下一個命令。**此步驟會推送原始碼與標籤、發布套件並建立 GitHub Release。** 它不會影響正在執行的服務。

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` 會在 GitHub 上請求進行 Linux 準備作業，並等待該確切提交所需的原始碼 CI 工作完成。在本地發布者進行上傳之前，Xec 會驗證已封存的批次與標籤。最終的 `complete: true` 收據會在封存檔、版本、Git 修訂版與版本說明檢查完成後產生。`--published` 會獨立於本地封存檔之外，將公開登錄檔（registry）的中繼資料與 GitHub 標籤及清單進行比對。

### 在本地準備發布 {#prepare-a-release-locally}

若要將本地準備與後續發布分開執行，請從確切的原始碼提交開始。

```sh
pnpm exec xec release <version> --prepare
```

此命令會提交已同步的公開版本、在隔離的原始碼匯出環境中建置並檢查套件封存檔，並在取用端驗收（consumer acceptance）通過後建立本地附註標籤（annotated tag）。發布程序會直接使用這些通過驗收的封存檔。獨立建置比對、CI 以及原生轉換／回溯（transition/rollback）屬於下方獨立的執行時期驗證（runtime qualification）；npm 發布並不需要該項驗證，也不會啟用安裝。

生產端（producer）只會建置並凍結其執行時期一次。Xec 會將每個公開套件封裝一次、加入確切的原始碼來源證明（provenance）、進行驗證（包含封裝檔內自包含的 source maps），並在取用端驗收前保留產生的不可變批次。取用端檢查會讀取完全相同的封存檔位元組；絕不會重新封裝替代品。此規範需要已發布的 Xec Ops。對於 Omnitron 0.4.45，工作區與 CLI 將相容的 Xec 套件鎖定在 `^0.13.11`。請保留已簽入的鎖定檔案（lockfile）。

若驗收失敗，請從同一個乾淨提交與輸入條件重複執行 `--prepare`。Xec 會驗證 `producer.json` 與每個封存檔，然後在全新的純原始碼快照中執行驗收。它會安裝驗證工具，但不會重建生產端。只有在驗收與清理作業均成功後，才會寫入最終的 `release.json`。任何變更的輸入或損毀的封存檔都會觸發明確的拒絕，而不會被視為快取未命中並靜默重新啟動另一次建置。

執行時期驗證（runtime qualification）會驗證通過驗收的第一次建置，並從全新的檢出（checkout）與凍結安裝環境再執行一次建置。因此，準備階段與執行時期驗證總共會使用兩次獨立的乾淨建置。兩者使用相同的提交、Node 版本、平台、架構、鎖定的 pnpm 與建置原則，且皆停用建置快取讀取。環境採用明確替換而非疊加：僅選取必要的系統／工具／快取設定與公開 Vite 輸入；守護行程權限與環境中的 Turbo 憑證均會被排除。收據會綁定環境與組態摘要、凍結的鎖定檔案以及已安裝的 Xec 驅動程式閉包（closure），且不會記錄任何憑證值。`NODE_OPTIONS` 可以設定資源與診斷限制，但不得向生產端注入外部載入器。兩個生產端皆在已簽入的 pnpm 原則下執行待處理的相依套件建置，而不還原原生副作用快取。封存的執行時期、Console 以及正規化後的套件封存檔必須完全相符。缺少、變更或不相容的準備證據都會中止驗證。CI 與原生工作仍會執行各自針對特定目標的建置。在未提供準備結果時，獨立的 `pnpm check:reproducibility` 關卡會執行兩次全新建置。

在每次工作區建置中，`pnpm build` 會執行 `scripts/ci/workspace-build.mjs`，在單一 Turbo 相依圖中同時請求 `build` 與 `build:titan`，並依據 `.turbo/runs/*.json` 驗證規劃的工作與輸入雜湊，使共用的前置作業只執行一次，同時仍強制維持已宣告的順序。在隔離資源受限的建置器時，`pnpm exec xec verify --ci --serial` 會以 `--concurrency=1` 與 `--workspace-concurrency=1` 執行驗證套件。完整的工作區測試工作會先完成該建置，再以 `TURBO_FORCE=true` 執行 `pnpm test:ci --only`：每個一般套件測試都會在不還原快取結果的情況下執行，且其建置前置條件皆已就緒。一般開發者命令 `pnpm test:ci` 仍會建置前置作業。這些改動消除了重複的工作；實際發布耗時取決於已完成的本地與遠端執行時間。

CI 可重現性（reproducibility）工作會在執行 `pnpm check:reproducibility` 之前安裝相同的凍結工作區，該命令會呼叫鎖定版本的 Xec 引擎。全新的執行器（runner）不會依賴全域安裝的 Xec 或其他工作的建置輸出。

針對受管安裝的轉換執行執行時期驗證：

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` 僅會推送供 CI 使用的確切原始碼分支；若 Git 發布另外處理，則可省略此選項。獨立建置比對、CI 與原生轉換／回溯會同時並發執行。`.xec/release-policy.mjs` 會選取 CI 執行器與確切的 Node 版本。此儲存庫使用 GitHub Actions；應用程式部署本身不需要依賴 GitHub。

驗證程序會將每項結果綁定至候選提交、先前的後端、原則以及建置所用的 Node 版本。它要求所有設定的 CI 工作以及每個已設定 Node 版本上的原生轉換與回溯皆必須通過。這些檢查是用於准許執行時期更新；僅通過 npm 驗收並不足以滿足要求。若工作流程分派（workflow dispatch）的回應遺失，系統會透過已儲存的意圖進行對帳；重複執行命令不會分派重複的工作。失敗的原生執行將維持失敗狀態。請先進行檢查，再明確重試該 GitHub 執行；當恢復驗證時，Xec 會觀測其新的嘗試。

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

準備階段的證據會保留在 `.release-artifacts/qualification/<commit>/preparation/` 底下：執行時期的 `BUILD.json` 記錄生產資訊，而 `PREPARATION.json`、`sdk/` 與 `sdk-inventory.json` 則只會在 Xec 封存已驗收的批次後才完成定案。單獨的 `BUILD.json` 並不代表取用端驗收或發布授權。驗證目錄會保留包含各階段證據的 `qualification.json`，以及通過驗收的獨立建置之 `QUALIFICATION.json`、執行時期與 SDK 封存檔。恢復執行時，已完成的階段會經過重新驗證並重複使用。不完整的建置目錄不算作已完成的收據。重複執行 `--qualify` 會恢復此執行時期驗證；它不會發布套件。

`pnpm exec xec release <version> --status` 會檢查通過驗收的 npm 封存檔與發布收據，而不會執行建置、工作流程分派或變更收據。它回報的是發布就緒狀態，而非執行時期啟用就緒狀態。

原生 CI 會保留實際經過測試的 Linux 執行時期。Xec 會下載它們，驗證其來源、執行編號、嘗試次數、封存檔校驗和與執行時期摘要，並使用 Omnitron 的封存檔驗證器進行解壓縮。若要使用外部建置磁碟區，請將發布檢出、暫存目錄與套件管理員快取置於該磁碟區上。在 Unix 上，Xec 要求 `.release-artifacts` 及其版本目錄必須為發布操作員所擁有的實體目錄，且權限模式為 `0700`。請從該檢出目錄（其 `origin` 指向專案儲存庫）完成後續操作。

套件準備作業會同時驗證 CLI 與 Netron React、完整的公開 SDK，以及獨立運作的 Lumen。Lumen 的 SSR、MCP 與瀏覽器檢查會使用已安裝的套件及其選用相依套件。請檢查 `.release-artifacts/<version>/<commit>/` 底下的 `release.json`、SHA-512 摘要與 `NOTES.md`。

發布已封存的批次：

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

發布程序會驗證通過驗收的封存檔清單、標準生產端與驗收收據、原始碼提交、配方、原則與相依性鎖定檔案。若缺少驗收記錄、清理未完成或證據有所變更，皆會阻止發布。此步驟不會重複執行建置、取用端檢查或執行時期樹狀雜湊運算；發布流程可以使用與所記錄生產端不同的 Node 版本或執行環境。

只有受管的發布者才能上傳已封存的封存檔。GitHub 工作流程會以匿名方式下載相依套件，因此無法進行發布。即使是分開準備的批次，本地操作員也必須先在 `main` 上完成該確切修訂版的原始碼 CI 推送並取得成功結果。

### 登錄檔存取與復原 {#browser-approval-for-a-package-batch}

保留原本的版本提交、附註標籤與 `.release-artifacts/` 目錄。使用 `pnpm exec xec release "$VERSION" --status` 來判斷尚有哪些步驟待完成。

| 觀察狀態 | 下一步 |
| --- | --- |
| `waiting-for-preparation` | 在同一個提交上重複執行原本的 `--ship --managed-registry`，以尋找已記錄的 GitHub 請求。 |
| `awaiting-acceptance` | 重複執行 `--prepare` 進行本地準備。Xec 會重複使用已封裝的封存檔。 |
| `prepared` | 使用 `--finish --managed-registry`。Xec 會在推送標籤前檢查整個批次。 |
| `partial-publication` | 檢查原本的上傳收據。釐清任何不確定狀態後，搭配確切的遠端標籤使用 `--resume --managed-registry`。 |
| `registry-receipts-complete` | 執行 `--published` 進行驗證。若缺少 GitHub release，請另外進行復原。 |

狀態不明的上傳可能其實已經成功。在繼續之前，請先向登錄檔維運人員確認已儲存的版本，並保持日誌（journal）完整。將第二次上傳當作測試並不安全。

若要復原遺失的 GitHub release，請將 `CHECKOUT` 設為包含原始封存檔、版本說明與收據的原始標籤乾淨簽出（checkout）根目錄。目前的驅動程式會驗證該標籤與已下載的封存檔，並可建立 GitHub release；但它無法上傳套件或修改既有的 release。

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### 修正未提交的草稿 {#correct-an-unsubmitted-draft}

如果在本地準備完成後，資格驗證發現了缺陷，請將已準備的提交連同其原始封存檔保留在同一個儲存庫的乾淨簽出中。將修正提交至 `main`，然後從 `main` 執行 `pnpm exec xec release <version> --supersede <old-checkout>`。Xec 會驗證舊的已封裝產物、拒絕任何發布日誌或遠端標籤，並在以 compare-and-swap 移除舊的本地標籤前，將附註物件保留在 `refs/release-attempts/` 下。它絕不會修改 npm 版本或遠端參考。接著請在新的提交上重複執行準備流程。已經提交的發行版本必須以完全相同的位元組繼續完成，或改用新的版本號。

### 受管控制器更新 {#managed-controller-updates}

Xec 會透過 Omnitron 既有的生命週期 API 來協調更新。背景服務（daemon）負責角色檢查、不可變的執行時期釘選（pin）、操作鎖定、進度追蹤與回復（rollback）。Xec 不會透過 SSH 停止服務，也不會另行實作行程擁有者。

從通過資格驗證的簽出目錄中，為已選取並註冊的遠端節點準備已發布的發行版本：

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

該配方（recipe）會匯入保留的原生執行時期、暫存相符的變體，並回傳持久化的 Omnitron 計畫，但不會將其啟用。在套用之前，請先檢視該計畫及其影響（提供 `--release <version>` 以符合已檢視的計畫；若從受管登錄檔拉取，請一併加上 `--managed-registry`）：

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

若要在規劃前驗證已發布的版本或擷取某個提交的執行時期，請使用 `pnpm exec xec update qualify <version>` 或 `pnpm exec xec update fetch <commit>`。

遭到阻擋或狀態不明的操作會保留其收據，並回傳非零結束狀態以及控制器的拒絕原因。遷移不相容的情況需要另外進行資料庫轉換；此配方不會繞過該拒絕機制。

使用 `--request-id <uuid>` 可重複使用已知的規劃請求。若啟用回應遺失，請檢查或對帳（reconcile）該 ID，切勿盲目重送啟用指令。來自其他建置器的已驗證執行時期可透過 `--runtime <directory>` 提供。`--cli <executable>` 則用於選取叢集控制器 CLI。

針對已完成的本地開發批次，請使用原生 local-sync 命令（若本地堆疊範圍未變更，則可使用 `local-auto`）：

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

準備階段會回傳監管機制（supervision）、Console 與確切的本地堆疊選取項目供檢視。套用摘要可能會重新啟動這些應用程式，因此請先檢視影響範圍與復原限制。若發生中斷，請檢查狀態；如果候選版本已在提供已檢視的狀態，請使用 `local-sync --review <sha256> --reconcile`，它會觀察完整驗收狀態而不會重新啟動任何項目。必要時可使用 `local-sync --review <sha256> --rollback` 請求還原。已過期的驗收觀察仍屬未確認狀態，本身不會授權另一次重新啟動。設定 `OMNITRON_DEV_CACHE` 或使用 `--cache-dir` 可在各批次之間保留已驗證的建置。狀態查詢、對帳與復原都會重複使用保留的佐證資料，不會啟動新的建置。輔助的本地命令包括：`local-stage`（暫存候選產物但不套用）、`local-cleanup`（使用 `--status` 檢查建置快取，或使用 `--installed --status` 與 `--installed --review <sha256>` 汰除 `$OMNITRON_HOME/runtime/releases/` 下未被參考的已安裝執行時期，同時保護最新的 5 個版本、近期異動過的目錄樹，以及作用中／回復／Docker 所參考的項目）、`revalidate`（透過已封裝的 `--reader-commit` CLI 執行 `stack revalidate --checkout-restart`）、`reattest`（確認單一本地專案的保留啟動狀態），以及 `local-sync --reserve-console` / `--discard-console`（管理 Console 容器保留）。乾淨的本地提交會重複使用 `.runtime-build.lock` 下已驗證且凍結的 `node_modules` 目錄樹，而建置空間檢查每 2 秒會取樣一次可用空間（包含自動偵測 macOS 磁碟映像檔的底層磁碟區；可使用 `OMNITRON_DEV_CACHE_RESERVE_MIB` 調高限制在 1–8 GiB 之間的 1/64 容量下限）。

對於無人值守的 Linux 部署以及直接冷切換（A→C）主機系統替換，請使用統一的部署命令與啟動器產生器：

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
```

`xec update deploy` 負責處理 `kind: 'platform'`（直接 A→C Linux 轉換）、`kind: 'owner'`（由專案提供 `ownerAdapter` 並搭配主機入口維護），以及已註冊的堆疊原則（`stackAuto`）。`xec host-client` 會寫入一個 `0700` 權限的啟動器，透過 `runuser` 降權離開 root 以執行已註冊服務帳號的 CLI。

若僅進行後端轉換，以下獨立命令會保留執行擁有者。Xec 會執行已封裝候選版本自身的 Node 與 CLI，讓准入檢查能夠理解其需求；在這些本地檢查／套用操作中，無法以 `--cli` 替換為較舊的 CLI：

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

這些命令會保留執行擁有者。若需要進行擁有者、guardian 或結構描述（schema）轉換，Omnitron 會回報該需求，且必須遵循其各自經過檢視的計畫；絕不會在背景靜默併入後端更新中。當部署組態需要時，更新 Console 容器同樣屬於獨立的服務操作。

CI 預演（rehearsal）會針對迴路（loopback）登錄檔，透過實際的 Xec CLI 執行完整發布流程，涵蓋部分發布、延遲可見性、摘要衝突以及確切的 Git 參考（ref）。資格驗證測試涵蓋失敗與略過的工作、遺失的分派回應、恢復的建置以及不完整的佐證資料。更新測試則會驗證規劃階段不會啟用後端，且不會重複執行狀態不明的啟用操作。

## 回報問題 {#report-a-problem}

請在 [原始碼 Issue](https://github.com/omnitron-dev/omni/issues/new) 中附上套件版本、Node.js 版本、作業系統、預期行為、實際觀察到的行為以及最小可重現範例。
文件相關問題請回報至 [網站儲存庫](https://github.com/omnitron-dev/website/issues/new)。
安全性回報請遵循 [安全性政策](./security.md)。

所有貢獻皆採用本專案的 MIT 授權條款。
