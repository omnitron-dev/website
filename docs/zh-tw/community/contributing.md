---
sidebar_position: 1
id: "zh-tw/community/contributing"
slug: "/zh-tw/docs/community/contributing"
title: "參與貢獻"
description: "設定原始碼或文件儲存庫，並驗證單一特定變更。"
locale: "zh-tw"
canonicalId: "community/contributing"
canonicalSha256: "7caf111c4e182054"
---

# 參與貢獻 {#contributing}

Omnitron 維護兩個公開儲存庫：

| 儲存庫 | 內容 |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | 執行時期、套件、監督程式、CLI 與網頁主控台 |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | 本文件網站 |

每個儲存庫都有各自的套件資訊清單（manifest）與鎖定檔案（lockfile）。請分別選擇它們的存放位置。文件原始碼檢查會將另外取得的 Omni 簽出路徑作為明確引數傳入；網站不會從上層目錄自動偵測。請將下方的範例絕對路徑替換為您自己的路徑。

## 開發執行時期 {#work-on-the-runtime}

建置套件時，請遵循[執行時期需求](../getting-started/installation.md#prerequisites)以及工作區 `package.json` 中宣告的 pnpm 版本。使用外部服務的測試需要 Docker。安裝前請先[檢查套件存取權限](../getting-started/package-registry.md#access)。此專案會透過 Omnitron 登錄檔（registry）路由平台套件與第三方相依套件。一般安裝不需要帳號。

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

在執行全面性的工作區檢查之前，請先執行相關的套件檢查：

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Omnitron 的 `pnpm -F @omnitron-dev/omnitron typecheck` 會檢查 Node.js 實作與所有伺服器測試。`typecheck:tests` 則會單獨執行後者的檢查。伺服器測試夾具（fixture）保留了後端的嚴格設定，並搭配 Vitest 使用的模組解析方式。`pnpm -F @omnitron/console typecheck` 會依據相同的 Prism 與瀏覽器合約來檢查瀏覽器實作與所有 Console 測試。這些命令會在工作區的 CI 型別檢查工作（typecheck job）中執行。成功執行的測試也必須符合其目前的公開型別；切勿以型別強制轉型（cast）掩蓋過時的夾具欄位或缺少的證據。

將測試路徑直接傳遞給 pnpm 指令碼，例如：

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

根目錄的 `pnpm test` 會執行工作區測試套件。`pnpm test:ci` 會啟動專用的 Compose 專案、執行該測試套件，並於成功或失敗時移除測試資源。CI 除了執行特定發佈與安全性關卡（gate）之外，還會執行完整的測試套件；通過特定關卡不能取代完整執行。若需在本機重複執行測試，請改用 `pnpm test:up` 與 `pnpm test:down`。以 Redis 為基礎的測試套件在 CI 中同樣使用真實的測試基礎設施。`USE_MOCK_REDIS=true` 是明確的僅限單元測試模式；當 Redis 無法使用時，系統不會在無提示的情況下自動切換至此模式。請閱讀[測試](../testing/index.md)，了解單元測試、整合測試與跨執行時期測試之間的差異。

## 一併更新相依套件 {#update-dependencies-together}

請在隔離的簽出副本中更新套件資訊清單與鎖定檔案，並在變更執行中的部署之前先進行建置與測試。請使用 `package.json` 中鎖定的套件管理器版本；較舊的 pnpm 無法讀取 pnpm 12 產生的所有鎖定檔案。工作區會在 `pnpm-workspace.yaml` 中維護解析規則、修補程式（patch）與明確的生命週期指令碼權限。

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

請檢視主要版本遷移與 peer 相依範圍。跨主要版本的遞移安全性覆寫（override），必須針對實際使用的 API 進行相容性檢查；僅變更解析結果並不能保證相容性。請保留套件管理器的供應鏈檢查，並審查特定版本的例外狀況。請針對受影響的執行時期、瀏覽器與 CLI 路徑執行檢查。

此工作區採用 `pnpm-workspace.yaml` 中宣告的提升式（hoisted）pnpm 配置。該配置為知識庫（KB）擷取工具鏈啟用了標準 `bundledDependencies` 封存檔：`ts-morph` 及其相依樹會從經過測試的鎖定檔案進行打包，藉此將修正後的 glob 實作保留於已發佈的套件中。取用端可自行選擇安裝配置，不需要 Omnitron 的工作區覆寫設定。變更工作區配置時，請使用 `pnpm install --frozen-lockfile` 重新安裝；本機套件管理器設定不得覆寫受版本追蹤的配置。

此工作區會將原生 TypeScript 7 編譯器安裝為 `@typescript/native`，並透過 `@typescript/typescript6` npm 別名將目前的相容 Compiler API 安裝為 `typescript`。`tsc` 使用原生編譯器；ESLint 與以 API 為基礎的工具則使用相容性套件。兩者皆為開發工具，並非應用程式的執行時期需求。

`pnpm check:packages` 會打包每個公開工作區，並驗證封存檔中是否包含所有宣告的匯出、型別與命令進入點。CI 會在建置後執行此檢查。加上 `--install-consumer /absolute/new/directory` 可在三個獨立安裝環境中測試這些封存檔。CLI 執行時期與 Lumen 各自使用一般的 `npm install`，完整 SDK 則會透過 `npm ci` 從全新的鎖定檔案進行安裝。每個安裝環境都會驗證封存檔並稽核其正式環境相依套件。發佈準備作業需要執行該稽核以及公開執行時期檢查，包括 TypeScript 擷取與 SQLite 日誌（journal）寫入／讀取。若稽核無法使用或回報漏洞，發佈準備便會失敗；工作區稽核通過並不能取代這項取用端檢查。

當程式庫內嵌開發相依套件時，請在 `package.json#tsup.noExternal` 中列出其確切名稱，並在 tsup 建置中使用該清單。原始碼檢查會接受該建置輸入；而封存檔檢查會拒絕任何在取用端機器上仍需依賴該套件的 JavaScript 匯入或型別宣告。

Netron React 同時提供 ESM 與 CommonJS 宣告。測試套件針對其 CommonJS 進入點條件使用 Node.js 22.12+ 原生 `require(esm)` 支援。請依據相同的套件成品驗證取用端應用程式，並確保 Titan 在每個應用程式中只解析為單一執行個體。請保留先前的鎖定檔案、成品與狀態快照以便復原。鎖定較舊執行時期的不可變實驗若要升級環境，需要另外進行註冊；替換已記錄的雜湊值會改變實驗本身，而非重現該實驗。

Omnitron 工作區會在其根資訊清單中鎖定 Xec。套件資訊清單與已提交的鎖定檔案會識別每個相依套件及其完整性。工作區設定檔則會宣告覆寫與修補程式。重現較舊的建置時，請檢查對應的標籤發佈版本（tagged release），包含記錄於 `vendor/` 下的任何封存檔。更新這些輸入項目時，請執行相依套件與套件取用端檢查；請勿為 Omnitron 新增第二個 SSH 傳輸層。

自 Omnitron 0.4.13 起，備份復原需要 Xec Core 0.13.2 執行擁有權（execution-ownership）合約。發佈準備作業會在變更版本或開始建置前，同時檢查宣告的應用程式相依套件與已安裝的套件。本機隔離建置也會在鎖定安裝（frozen install）後重複該檢查。更新該合約時，請在準備作業前先發佈所需的 Xec 套件並更新鎖定檔案；若缺少該合約，檢查將會明確失敗。現有已封存的檔案仍可在不重新建置的情況下進行檢查或發佈。儲存庫驅動程式依然是鎖定版本的已發佈 CLI；本機建置的 Xec 二進位檔無法取代必要的已發佈執行時期合約。

針對 Omnitron 原始碼進行開發的取用端，可以使用指向單一簽出副本的相對 `link:` 相依項目。請確保其資訊清單與工作區覆寫設定保持一致。發佈建置工具會透過乾淨的 Git 複製（clone）重現該配置，並檢查每個框架連結是否都解析至所選的複製副本中。pnpm 12 鎖定檔案包含分別用於工具與應用程式套件的獨立 YAML 文件；發佈工具會跨這些文件讀取應用程式匯入者圖譜（importer graph）。

## 編輯文件 {#work-on-the-documentation}

將網站複製到您選擇的目錄中。使用已發佈的轉譯器（renderer）來安裝、預覽或建置網站時，不需要 Omni 簽出副本：

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

開發伺服器會印出其本機網址。提交變更之前，請從網站儲存庫根目錄執行以下檢查：

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

正式環境建置會拒絕損壞的頁面連結與錨點。請使用 `pnpm serve` 針對正式環境建置測試搜尋功能；本機搜尋索引會在建置期間產生。

原始碼清單（inventory）檢查還需要 `src/data/api-index.json` 中記錄的 Omni 原始碼修訂版本。若僅變更文件敘述文字，以下命令會在該修訂版本建立獨立的原始碼簽出副本。請從網站根目錄執行這些命令，並為 `OMNI_SOURCE_DIR` 選擇一個尚未使用的目的地路徑；它不必與網站共用同一個上層目錄：

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

這些清單檢查不需要安裝或建置 Omni 執行時期。對於現有的原始碼簽出副本，請將 `OMNI_SOURCE_DIR` 設為其絕對路徑，並在網站根目錄執行 `pnpm check:source "$OMNI_SOURCE_DIR"` 之前，先使用 `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` 驗證其提交（commit）。

這些檢查會將清單、CLI 命令、套件子路徑、預設值、服務名稱以及型錄（catalog）涵蓋範圍與原始碼進行比對，同時也會針對該簽出副本的確切提交驗證產生的 API 索引。這些檢查無法證明每個文件範例都能正常運作；請務必實際執行您修改過的範例。

在撰寫較新公開 API 的文件時，請將 `OMNI_SOURCE_DIR` 設為包含這些變更且乾淨、已提交的平台簽出副本。從網站根目錄執行 `pnpm docs:api "$OMNI_SOURCE_DIR"`，並連同指南變更一起檢視產生的索引。推送（push）網站之前，請先推送該確切的 Omni 提交：CI 會在驗證文件之前先簽出該提交，且宣告連結也會指向該提交。未發佈的原始碼修訂版本會在簽出時因 `upload-pack: not our ref` 而失敗；請推送經過審查的原始碼，並在不變更鎖定版本的情況下重新執行檢查。網站轉譯器與即時範例仍會使用網站鎖定檔案中已發佈的 Lumen 與 Prism 版本。

## 撰寫實用的文件頁面 {#write-a-useful-page}

請先說明預期結果與先決條件。可執行的範例請使用完整的檔案名稱，片段節錄則應標示為節錄。凡是會影響讀者的設定預設值、錯誤、生命週期行為與後續操作步驟，皆應加以說明。

- 使用句首大寫（sentence case）、明確的程式碼語言標記與相對連結。
- 第三方參考資料應與實際的相依套件或整合相關。
- 使用中性的範例名稱與保留的範例網域。
- 連結至全新簽出副本可解析的公開原始碼路徑。
- 將提案標記為 **Design RFC**，並明確區分其與已發佈 API 的差異。
- 將新增的頁面加入 `src/data/sidebars.json`，讓讀者能夠瀏覽該頁面。

## 修改程式碼 {#change-the-code}

請遵循套件現有的慣例與儲存庫指示。重構期間，請在同一次變更中移除被取代的實作、別名及其呼叫端。請一併更新公開匯出、測試與文件，並在公開合約變更時記錄遷移說明。修復錯誤時，請新增能夠重現該失敗行為的迴歸測試。

請明確標示僅限型別的匯入（type-only import），並為相對 ESM 匯入使用 `.js` 副檔名。請使用儲存庫的 lint 與格式化設定。

## 提交變更 {#submit-a-change}

請在您修改的儲存庫中開啟一個專注於單一變更的 pull request。說明問題、變更後的行為以及您實際執行過的檢查。當程式碼與手冊需要一併變更時，請連結相關的文件 PR。

請使用具描述性的 Conventional Commits 標題，例如 `fix(titan-cache): invalidate tagged entries` 或 `docs(netron): explain HTTP startup`。

## 發布流程 {#release-process}

此儲存庫使用 Xec 作為指令碼引擎。請透過 `pnpm install --frozen-lockfile` 所安裝的固定版本 CLI 來執行已簽入的配方（recipes）；`pnpm release` 與 `pnpm exec xec release` 為相同的進入點。無須任何暫時性的發布者工具或個人 Shell 設定。

相關實作位於 `.xec/commands/`：包含 `release`、`release-build`、`check-packages`、`reproduce` 與 `update`。它們會直接向 Xec 註冊其選項、引數與更新子命令；沒有第二個引數剖析器或替代的發布指令碼。請使用 `pnpm exec xec release --help`、`pnpm exec xec update --help` 或特定子命令的 `--help`。未知選項、多餘引數與互相衝突的發布操作會在執行動作前直接失敗。

從乾淨的 `main` 分支開始，選擇一個尚未使用的穩定版 `VERSION`，並將變更記錄在 `CHANGELOG.md` 的 `## [Unreleased]` 區段下。接著檢查套件清單與發布計畫。

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

試執行（dry run）會檢查遠端標籤與套件的可用性，而不會保留該版本號。若要進行完整發布，指定的發布者會在操作主機上執行下一個指令。**這會推送原始碼與標籤、發布套件並建立 GitHub Release。**此操作不會影響正在執行的服務。

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` 會在 GitHub 上請求 Linux 環境的準備工作，並等待該確切提交所需的原始碼 CI 作業完成。在本機發布者能夠上傳之前，Xec 會先驗證已封存的批次與標籤。最終的 `complete: true` 收據會在完成封存檔、版本、Git 修訂版與版本說明檢查後產生。`--published` 則會獨立於本機封存檔之外，將公開登錄檔中繼資料與 GitHub 標籤及清單進行比對。

### 在本機準備 {#prepare-a-release-locally}

若要先在本機個別準備並於稍後發布，請從確切的原始碼提交開始。

```sh
pnpm exec xec release <version> --prepare
```

此指令會提交同步後的公開版本號，在隔離的原始碼匯出環境中建置並檢查套件封存檔，並在取用端驗收通過後建立本機附註標籤（annotated tag）。發布作業會直接使用這些已驗收的封存檔。獨立建置比對、CI 與原生轉移／回滾則屬於下方獨立的執行時期認證流程；npm 發布並不需要該認證，也不會啟用安裝。

產製端（producer）僅建置並凍結其執行時期一次。Xec 會將每個公開套件打包一次，加入其確切的原始碼來源資訊（provenance）、進行驗證，並在取用端驗收之前保留所產生的不可變批次。取用端檢查會讀取這些完全相同的封存檔位元組；它們永遠不會重新打包替代檔案。此契約需要已發布的 Xec Ops。對於 Omnitron 0.4.43，工作區與 CLI 將相容的 Xec 套件鎖定在 `^0.13.10`。請保留已簽入的鎖定檔案。

若驗收失敗，請從同一個乾淨的提交與輸入重複執行 `--prepare`。Xec 會驗證 `producer.json` 與每個封存檔，接著在全新的純原始碼快照中執行驗收。它會安裝驗證工具，但不會重建產製端。唯有在驗收與清理都成功後，才會寫入最終的 `release.json`。若輸入發生變更或封存檔損毀，系統會明確拒絕執行，而非將其視為快取未命中並默默啟動另一次建置。

執行時期認證會驗證已驗收的首次建置，並從全新的簽出與凍結安裝環境中再執行一次建置。因此，準備作業與執行時期認證總共會進行兩次獨立的乾淨建置。兩者皆使用相同的提交、Node 版本、平台、架構、固定版本的 pnpm 與建置原則，且均停用建置快取讀取。環境採用明確替換而非疊加方式設定：僅選取必要的系統／工具／快取設定與公開 Vite 輸入；並排除背景服務權限與周遭環境的 Turbo 憑證。收據會綁定環境與組態摘要、凍結的鎖定檔案以及已安裝的 Xec 驅動程式閉包（closure），而不會記錄憑證值。`NODE_OPTIONS` 可以設定資源與診斷限制，但不得向產製端注入外部載入器。兩個產製端都會在已簽入的 pnpm 原則下執行待處理的相依套件建置，而不還原原生副作用快取。已封存的執行時期、Console 與正規化後的套件封存檔必須完全相符。若準備證據遺失、變更或不相容，認證將會中止。CI 與原生作業仍會執行各自針對目標平台的建置。若未提供準備結果，獨立的 `pnpm check:reproducibility` 關卡會執行兩次全新建置。

在每次工作區建置中，`pnpm build` 會在單一 Turbo 圖表中同時請求 `build` 與 `build:titan`，因此共用的前置建置只會執行一次，同時仍強制執行所宣告的相依順序。完整的工作區測試作業會先完成該建置，再搭配 `TURBO_FORCE=true` 執行 `pnpm test:ci --only`：每個一般套件測試都會在不還原快取結果的情況下執行，且其建置前置項目皆已就緒。一般開發者指令 `pnpm test:ci` 仍會建置前置項目。這些調整消除了重複作業；實際發布耗時取決於本機與遠端執行的完成時間。

CI 可重現性作業會在執行 `pnpm check:reproducibility` 前先安裝這個相同的凍結工作區，進而呼叫固定版本的 Xec 引擎。全新的執行器不會依賴全域安裝的 Xec 或其他作業的建置輸出。

執行受管安裝版本轉移的執行時期認證：

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` 僅會推送供 CI 使用的確切原始碼分支；若 Git 發布由其他流程處理，請省略此旗標。獨立建置比對、CI 與原生轉移／回滾會並行執行。`.xec/release-policy.mjs` 會選取 CI 執行器與確切的 Node 版本。此儲存庫使用 GitHub Actions；應用程式部署本身不需要 GitHub。

認證作業會將每項結果綁定至候選提交、先前版本的後端、原則與建置 Node 版本。它要求所有設定的 CI 作業以及每個設定 Node 版本上的原生轉移與回滾都必須通過。這些檢查用於核准執行時期更新；僅通過 npm 驗收並不足以滿足要求。遺失的工作流程派送回應會透過已儲存的意圖進行核對補償；重複執行該指令不會派送重複的工作流程。失敗的原生執行仍會保持失敗狀態。請先進行檢查再明確重試該 GitHub 執行；當恢復認證時，Xec 會觀測到新的嘗試結果。

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

準備證據會保留於 `.release-artifacts/qualification/<commit>/preparation/` 下：執行時期的 `BUILD.json` 會記錄產製資訊，而 `PREPARATION.json`、`sdk/` 與 `sdk-inventory.json` 則只會在 Xec 封存已驗收的批次後才完成定案。僅有 `BUILD.json` 並不構成取用端驗收或發布授權。認證目錄會保留包含各階段證據的 `qualification.json`，以及已驗收獨立建置的 `QUALIFICATION.json`、執行時期與 SDK 封存檔。恢復執行時，已完成的階段會重新驗證並重複使用。不完整的建置目錄並非已完成的收據。重複執行 `--qualify` 會恢復此執行時期認證，而不會發布套件。

`pnpm exec xec release <version> --status` 會檢查已驗收的 npm 封存檔與發布收據，不會執行建置、工作流程派送或更改收據。它回報的是發布就緒狀態，而非執行時期啟用就緒狀態。

原生 CI 會保留實際受測的 Linux 執行時期。Xec 會下載它們、驗證其來源、執行記錄、嘗試次數、封存檔總和檢查碼與執行時期摘要，並使用 Omnitron 的封存檔驗證器進行解壓縮。若要使用外部建置磁碟區，請將發布簽出目錄、暫存目錄與套件管理員快取置於該磁碟區上。在 Unix 系統上，Xec 要求 `.release-artifacts` 及其版本目錄必須是屬於發布操作員且權限模式為 `0700` 的真實目錄。請從該簽出目錄並在 `origin` 指向專案儲存庫的狀態下完成流程。

套件準備作業會同時測試 CLI 與 Netron React、完整的公開 SDK 以及獨立的 Lumen。Lumen 的 SSR、MCP 與瀏覽器檢查會使用已安裝的套件及其選用相依套件。請檢查 `.release-artifacts/<version>/<commit>/` 下的 `release.json`、SHA-512 摘要與 `NOTES.md`。

發布已封存的批次：

```sh
pnpm exec xec release <version> --finish --managed-registry
```

發布作業會驗證已驗收的封存檔清單、標準產製端與驗收收據、原始碼提交、配方、原則與相依套件鎖定檔案。若缺少驗收、清理未完成或證據有所變更，將會阻止發布。此步驟不會重複執行建置、取用端檢查或執行時期樹狀結構雜湊；發布程序可以使用與記錄中產製端不同的 Node 版本或環境。

只有受管發布者能夠上傳已封存的封存檔。GitHub 工作流程會以匿名方式下載相依套件，因此無法執行發布。即使是個別準備的批次，本機操作員仍須具備 `main` 分支上該確切修訂版已成功通過的原始碼 CI 推送記錄。

### 登錄檔存取與復原 {#browser-approval-for-a-package-batch}

請保留原始的版本提交（commit）、附註標籤（annotated tag）與 `.release-artifacts/` 目錄。使用 `pnpm exec xec release "$VERSION" --status` 來判斷尚餘哪些步驟。

| 觀察狀態 | 下一步 |
| --- | --- |
| `waiting-for-preparation` | 在同一筆提交上重複執行原本的 `--ship --managed-registry`，以定位已記錄的 GitHub 請求。 |
| `awaiting-acceptance` | 針對本機準備作業重複執行 `--prepare`。Xec 會重複使用已封裝的封存檔。 |
| `prepared` | 使用 `--finish --managed-registry`。Xec 會在推送標籤前檢查整批套件。 |
| `partial-publication` | 檢查原始的上傳收據。在釐清任何不確定性後，搭配確切的遠端標籤使用 `--resume --managed-registry`。 |
| `registry-receipts-complete` | 驗證 `--published`。若 GitHub 發行版本遺失，請另外進行復原。 |

不確定的上傳可能已經成功。在繼續之前，請向登錄檔操作人員確認已儲存的版本。請保持日誌完整。直接進行第二次上傳作為測試並不安全。

若要復原遺失的 GitHub 發行版本，請將 `CHECKOUT` 設為包含原始標籤及其原始封存檔、說明與收據的乾淨簽出根目錄。目前的驅動程式會驗證標籤與下載的封存檔，並可建立 GitHub 發行版本。它無法上傳套件或變更現有的發行版本。

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### 更正尚未提交的草稿 {#correct-an-unsubmitted-draft}

若資格驗證在本機準備作業之後發現缺陷，請在同一個儲存庫的乾淨簽出中保留已準備的提交及其原始封存檔。將修正提交至 `main`，然後從 `main` 執行 `pnpm exec xec release <version> --supersede <old-checkout>`。Xec 會驗證舊的已封裝成品、拒絕任何發佈日誌或遠端標籤，並在透過 compare-and-swap 移除舊的本機標籤之前，將附註物件保留於 `refs/release-attempts/` 下。它絕不會變更 npm 版本或遠端參考。接著在新的提交上重複準備作業。已經送出的發行版本必須沿用其確切位元組繼續進行，或改用新的版本。

### 受控的控制器更新 {#managed-controller-updates}

Xec 會透過 Omnitron 現有的生命週期 API 協調更新。背景服務（daemon）負責角色檢查、不可變的執行時期釘選（pin）、操作鎖定、進度追蹤與回復。Xec 不會透過 SSH 停止服務，也不會實作另一個程序擁有者。

從已通過資格驗證的簽出目錄，準備已選取並註冊的遠端節點：

```sh
pnpm exec xec update plan <candidate-commit> --node test-controller --node production-controller
```

該配方會匯入保留的原生執行時期、暫存相符的變體，並傳回持久化的 Omnitron 計畫。它不會啟用這些項目。在套用之前，請先檢閱該計畫及其影響：

```sh
pnpm exec xec update apply <plan-id>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

遭到封鎖或不確定的操作會保留其收據，並連同控制器的原因傳回非零結束狀態。遷移不相容需要另行執行資料庫轉換；該配方不會繞過此拒絕機制。

使用 `--request-id <uuid>` 來重複使用已知的規劃請求。當啟用回應遺失時，請檢查或調解該 ID；切勿盲目重播啟用操作。來自其他建置器的已通過資格驗證執行時期可透過 `--runtime <directory>` 提供。`--cli <executable>` 會選取機群控制器 CLI。

針對已完成的本機開發批次，請使用原生的 local-sync 命令：

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
```

準備作業會傳回監管（supervision）、Console 與確切本機堆疊選取項目的檢閱結果。套用摘要（digest）可能會重新啟動這些應用程式；請先檢閱影響範圍與復原限制。中斷發生後，請檢查狀態。若候選版本已提供檢閱過的狀態，請使用 `local-sync --review <sha256> --reconcile`；它會觀察完整驗收而不重新啟動任何項目。需要時，請使用 `local-sync --review <sha256> --rollback` 要求還原。已過期的驗收觀察結果仍屬於未確認狀態，本身並不會授權另一次重新啟動。設定 `OMNITRON_DEV_CACHE` 或使用 `--cache-dir` 可在各批次之間保留已驗證的建置。狀態檢查、調解與復原皆會重複使用保留的佐證資料，而不會啟動建置。

針對僅限後端的轉換，下方獨立的命令會保留執行擁有者（execution owner）。Xec 會執行已封裝候選版本自身的 Node 與 CLI，使准入檢查能理解其需求；在這些本機檢查/套用操作中，無法以 `--cli` 替代較舊的 CLI：

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

這些命令會保留執行擁有者。若需要進行擁有者、守護程序（guardian）或結構描述（schema）轉換，Omnitron 會回報該需求，且必須遵循其各自經過檢閱的計畫；它絕不會被靜默併入後端更新中。當部署組態要求時，更新 Console 容器亦屬於獨立的服務操作。

CI 演練會透過實際的 Xec CLI 對迴路（loopback）登錄檔執行發行流程。其涵蓋部分發佈、延遲可見性、摘要衝突與確切的 Git 參考。資格驗證測試涵蓋失敗與略過的工作、遺失的派送回應、繼續的建置與不完整的佐證資料。更新測試則驗證規劃階段無法啟用後端，且不會重複執行不確定的啟用操作。

## 回報問題 {#report-a-problem}

請在[原始碼議題](https://github.com/omnitron-dev/omni/issues/new)中附上套件版本、Node.js 版本、作業系統、預期行為、實際觀察到的行為與最小重現步驟。文件相關問題請回報至[網站儲存庫](https://github.com/omnitron-dev/website/issues/new)。安全性回報請遵循[安全性政策](./security.md)。

所有貢獻均採用本專案的 MIT 授權條款。
