---
sidebar_position: 1
id: "zh-tw/community/contributing"
slug: "/zh-tw/docs/community/contributing"
title: "參與貢獻"
description: "設定原始碼或文件儲存庫，並驗證特定變更。"
locale: "zh-tw"
canonicalId: "community/contributing"
canonicalSha256: "4caf7885fb7e61fe"
---

# 參與貢獻 {#contributing}

Omnitron 維護兩個公開儲存庫：

| 儲存庫 | 內容 |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | 執行時期、套件、監控程式、CLI 與 Web 主控台 |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | 本文件網站 |

每個儲存庫都有各自獨立的套件清單與 lockfile，您可以自由選擇它們的存放位置。文件原始碼檢查工具會將另外取得的 Omni 檢出路徑作為明確參數；網站不會從上層目錄自動探索該路徑。請將下方範例中的絕對路徑替換為您自己的實際路徑。

## 開發執行時期 {#work-on-the-runtime}

請依照您要建置的套件，遵循對應的[執行時期需求](../getting-started/installation.md#prerequisites)，並使用工作區 `package.json` 中宣告的 pnpm 版本。
使用外部服務的測試需要 Docker。安裝前請先[檢查套件存取權限](../getting-started/package-registry.md#access)。專案會透過 Omnitron 登錄檔路由平台套件與第三方相依套件；一般安裝不需要帳號。

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

在執行整體工作區檢查前，請先執行相關套件的檢查：

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Omnitron 的 `pnpm -F @omnitron-dev/omnitron typecheck` 會檢查 Node.js 實作與所有伺服器測試；`typecheck:tests` 則可單獨執行後者。伺服器測試夾具（fixture）沿用後端的嚴格設定，並採用 Vitest 所使用的模組解析方式。`pnpm -F @omnitron/console typecheck` 則會針對相同的 Prism 與瀏覽器合約，檢查瀏覽器實作與所有 Console 測試。這些指令都會在工作區的 CI 型別檢查作業中執行。
成功執行的測試同時也必須符合當前的公開型別定義；請勿使用轉型（cast）來掩蓋過時的夾具欄位或缺少的驗證證據。

請直接將測試路徑傳遞給 pnpm 指令碼，例如：

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

根目錄的 `pnpm test` 會執行完整的工作區測試套件。`pnpm test:ci` 會啟動專用的 Compose 專案、執行該套件，並在成功或失敗後移除其測試資源。CI 除了執行聚焦的發行與安全性閘道外，也會執行完整測試套件；僅通過聚焦閘道並不能替代完整執行。若需在本地重複執行測試，請改用 `pnpm test:up` 與 `pnpm test:down`。以 Redis 為基礎的測試套件在 CI 中同樣使用真實的測試基礎架構。`USE_MOCK_REDIS=true` 是明確的僅限單元測試模式；當 Redis 無法使用時，系統不會在背景自動切換至此模式。請參閱[測試](../testing/index.md)以了解單元測試、整合測試與跨執行時期測試之間的差異。

## 同步更新相依套件 {#update-dependencies-together}

在變更執行中的部署環境前，請先在獨立的檢出目錄中更新套件清單與 lockfile，並完成建置與測試。請使用 `package.json` 中釘選的套件管理器版本；較舊的 pnpm 無法讀取由 pnpm 12 產生的所有 lockfile。
工作區將解析規則、修補（patch）與明確的生命週期指令碼權限保存在 `pnpm-workspace.yaml` 中。

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

請檢視主版本遷移與 peer 相依範圍。跨主版本的間接安全性覆寫需要針對實際呼叫端 API 進行相容性檢查；僅更改其解析版本並不能確保相容性。請保留套件管理器的供應鏈檢查，並審查特定版本的例外狀況。請針對受影響的執行時期、瀏覽器與 CLI 路徑執行檢查。

工作區採用 `pnpm-workspace.yaml` 中宣告的扁平化（hoisted）pnpm 配置。
這能為 KB 擷取工具鏈啟用標準的 `bundledDependencies` 封存檔：`ts-morph` 及其相依樹會從經過測試的 lockfile 中打包，從而在已發佈套件中保留修正後的 glob 實作。取用端可自行選擇安裝配置，無需使用 Omnitron 的工作區覆寫。變更工作區配置時，請使用 `pnpm install --frozen-lockfile` 重新安裝；本地套件管理器組態不得覆寫受版控的配置。

工作區透過 `@typescript/typescript6` npm 別名，將原生 TypeScript 7 編譯器安裝為 `@typescript/native`，並將目前的相容 Compiler API 安裝為 `typescript`。`tsc` 使用原生編譯器；ESLint 與基於 API 的工具則使用相容套件。這兩者皆為開發工具，而非應用程式的執行時期需求。

`pnpm check:packages` 會打包每個公開工作區套件，並驗證所有宣告的匯出項目、型別與指令進入點是否存在於封存檔中。CI 會在建置後執行此檢查。加上 `--install-consumer /absolute/new/directory` 可在三個獨立安裝環境中測試封存檔。CLI 執行時期與 Lumen 各自使用一般的 `npm install`；完整 SDK 則使用 `npm ci` 從全新的 lockfile 安裝。
每個安裝環境都會驗證封存檔並稽核其正式環境相依套件。
發行準備作業要求通過該稽核與公開執行時期檢查，包含 TypeScript 擷取與 SQLite 日誌讀寫。若稽核無法執行或回報漏洞，準備作業將會失敗；乾淨的工作區稽核並不能替代此取用端檢查。

當函式庫內嵌了開發相依套件時，請在 `package.json#tsup.noExternal` 中列出其確切名稱，並在 tsup 建置中使用該清單。原始碼檢查會接受該建置輸入；但封存檔檢查會拒絕在取用端機器上仍需要該套件的 JavaScript 匯入或型別宣告。

Netron React 同時提供 ESM 與 CommonJS 宣告。測試套件會利用 Node.js 22.12+ 原生的 `require(esm)` 支援來處理其 CommonJS 進入條件。請使用相同的套件產物驗證取用端應用程式，並確保 Titan 在每個應用程式中只會解析為單一執行個體。請保留先前的 lockfile、產物與狀態快照以便回溯。釘選較舊執行時期的不可變實驗若要升級環境，需要另外建立註冊項目；覆寫其已記錄的雜湊值會改變實驗本身，而非重現它。

Omnitron 工作區在其根目錄清單中釘選了 Xec。套件清單與已提交的 lockfile 標明了每個相依套件及其完整性雜湊。工作區組態則宣告了覆寫與修補。重現較舊的建置版本時，請檢查對應的標籤發行版，包含記錄於 `vendor/` 下的任何封存檔。更新這些輸入項目時，請執行相依套件與套件取用端檢查；請勿在 Omnitron 中新增第二個 SSH 傳輸層。

自 Omnitron 0.4.13 起，備份復原需要 Xec Core 0.13.2 的執行所有權合約。發行準備作業會在變更版本或啟動建置前，同時檢查宣告的應用程式相依性與已安裝的套件。本地獨立建置會在 frozen install 後重複該項檢查。
更新該合約時，請在準備作業前先發佈所需的 Xec 套件並更新 lockfile；缺少合約將會明確導致失敗。既有的已封存歸檔仍可在不重新建置的情況下進行檢查或發佈。儲存庫驅動程式依然是釘選的已發佈 CLI；本地建置的 Xec 二進位檔無法替代所需的已發佈執行時期合約。

針對 Omnitron 原始碼進行開發的取用端，可以在單一檢出中使用相對的 `link:` 相依性。請確保其套件清單與工作區覆寫保持一致。發行建置工具會使用乾淨的 Git 複製來重現該配置，並檢查每個框架連結是否正確解析到所選的複製版本。pnpm 12 的 lockfile 包含分別對應工具鏈與應用程式套件的獨立 YAML 文件；發行工具會跨這些文件讀取應用程式的匯入圖。

## 撰寫與維護文件 {#work-on-the-documentation}

將網站儲存庫複製到您選擇的目錄中。使用已發佈的轉譯器來安裝、預覽或建置網站時，不需要檢出 Omni 儲存庫：

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

開發伺服器會印出其本地 URL。在提交變更前，請從網站儲存庫根目錄執行以下檢查：

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

正式環境建置會拒絕毀損的頁面連結與錨點。請使用 `pnpm serve` 針對正式環境建置測試搜尋功能；本地搜尋索引是在建置期間產生的。

原始碼盤點檢查額外需要 `src/data/api-index.json` 中記錄的 Omni 原始碼修訂版本。若為純文字變更，以下指令會在該修訂版本建立一個獨立的原始碼檢出。請從網站根目錄執行這些指令，並為 `OMNI_SOURCE_DIR` 選擇一個未使用的目標路徑；它不一定要與網站共用同一個上層目錄：

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

這些盤點檢查不需要安裝或建置 Omni 執行時期。
若要使用現有的原始碼檢出，請將 `OMNI_SOURCE_DIR` 設為其絕對路徑，並在從網站根目錄執行 `pnpm check:source "$OMNI_SOURCE_DIR"` 前，先透過 `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` 確認其提交版本。

這些檢查會將盤點項目、CLI 指令、套件子路徑、預設值、服務名稱與目錄涵蓋率與原始碼進行比對，同時也會根據該檢出的確切提交版本驗證產生的 API 索引。它們並不會驗證每個文件範例都能成功執行；請務必實際執行您所修改的範例。

為較新的公開 API 撰寫文件時，請將 `OMNI_SOURCE_DIR` 設為包含該變更且狀態乾淨的已提交平台檢出。從網站根目錄執行 `pnpm docs:api "$OMNI_SOURCE_DIR"`，並連同指南變更一起檢視產生的索引。請在推送網站變更前先推送該確切的 Omni 提交：CI 會在驗證文件前先檢出該提交，
且宣告連結也會指向該提交。未發佈的原始碼修訂版本會在檢出時因 `upload-pack: not our ref` 而失敗；請先推送經審查的原始碼，再於不變更釘選版本的情況下重新執行檢查。網站轉譯器與即時範例仍會使用網站 lockfile 中已發佈的 Lumen 與 Prism 版本。

## 撰寫實用的文件頁面 {#write-a-useful-page}

請先說明預期結果與先決條件。為可執行的範例提供完整的檔案名稱，並將程式碼片段明確標註為節錄。在會影響讀者的地方，說明組態預設值、錯誤處理、生命週期行為以及後續的操作步驟。

- 使用句首大寫（sentence case）、明確標註程式碼語言並使用相對連結。
- 確保第三方參考資料與實際的相依套件或整合項目相關。
- 使用中性的範例名稱與保留的範例網域。
- 連結至乾淨檢出即可解析的公開原始碼路徑。
- 將提案標註為 **Design RFC**，並與已發佈的 API 明確區分。
- 將新頁面新增至 `src/data/sidebars.json`，讓讀者能夠找到它。

## 修改程式碼 {#change-the-code}

請遵循套件既有的慣例與儲存庫指示。在重構期間，請在同一次變更中移除被取代的實作、別名及其呼叫端。請同步更新公開匯出項目、測試與文件；當公開合約發生變更時，請記錄遷移方式。修復錯誤時，請新增一個能重現該失敗行為的回歸測試。

請保持僅限型別的匯入（type-only imports）明確標示，並在相對 ESM 匯入中使用 `.js` 副檔名。請遵循儲存庫的 lint 與格式化組態。

## 提交變更 {#submit-a-change}

在您修改的儲存庫中開啟一個主題聚焦的 Pull Request。描述遇到的問題、變更後的行為，以及您實際執行過的檢查。當程式碼與手冊需要同步修改時，請關聯對應的文件 PR。

請使用具描述性的傳統提交（Conventional Commit）標題，例如
`fix(titan-cache): invalidate tagged entries` 或
`docs(netron): explain HTTP startup`。

## 發布流程 {#release-process}

此儲存庫使用 Xec 作為腳本引擎。請透過由 `pnpm install --frozen-lockfile` 安裝的固定版本 CLI 執行簽入的腳本流程；`pnpm release` 與 `pnpm exec xec release` 為相同的進入點。無須臨時發布工具或個人 shell 設定。

實作位於 `.xec/commands/`：`release`、`release-build`、`check-packages`、`reproduce` 與 `update`。它們會直接向 Xec 註冊各自的選項、引數與更新子命令；沒有第二套引數解析器或替代發布腳本。可使用 `pnpm exec xec release --help`、`pnpm exec xec update --help` 或特定子命令的 `--help`。未知選項、多餘引數及衝突的發布操作會在動作執行前失敗。

在乾淨的 `main` 分支上，選擇一個尚未使用的穩定版 `VERSION`，並將變更記錄於 `CHANGELOG.md` 的 `## [Unreleased]` 下方。接著檢查套件清單與計畫。

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

乾跑（dry run）模式會檢查遠端標籤與套件可用性，但不會保留該版本。若要執行完整發布，指定發布者需在維運主機上執行下一個命令。**此命令會推送原始碼與標籤、發布套件並建立 GitHub 發行版本。** 不會影響正在執行的服務。

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` 會在 GitHub 上請求 Linux 環境準備，並等待該確切提交所需的原始碼 CI 工作完成。在本機發布者能夠上傳之前，Xec 會先驗證封存批次與標籤。最終的 `complete: true` 收據會在完成封存檔、版本、Git 修訂版與發行說明檢查後產生。`--published` 則會獨立於本機封存檔之外，將公開登錄檔的中繼資料與 GitHub 標籤及清單進行比對。

### 在本機準備 {#prepare-a-release-locally}

若要將本機準備與後續發布分開進行，請從確切的原始碼提交開始。

```sh
pnpm exec xec release <version> --prepare
```

此命令會提交同步後的公開版本、在隔離的原始碼匯出環境中建置並檢查套件封存檔，並在取用端驗收通過後建立本機附註標籤。發布時會使用這些已驗收的封存檔。獨立建置比對、CI 與原生轉換／回滾則屬於下方獨立的執行時期驗證階段；npm 發布並不需要該項驗證，也不會啟用安裝。

產出端只會建置並凍結其執行時期一次。Xec 會將每個公開套件封裝一次、附上其確切的原始碼出處資訊、進行驗證，並在取用端驗收前保留產生的不可變批次。取用端檢查會直接讀取同一份封存檔位元組；絕不會重新封裝替代品。此合約需要已發布的 Xec Ops。對於 Omnitron 0.4.43，工作區與 CLI 將相容的 Xec 套件固定在 `^0.13.10`。請保留簽入的鎖定檔案。

若驗收失敗，請從同一個乾淨提交與輸入重新執行 `--prepare`。Xec 會驗證 `producer.json` 與每個封存檔，接著在全新的純原始碼快照中執行驗收。它會安裝驗證工具，但不會重新建置產出端。只有在驗收與清理都成功後，才會寫入最終的 `release.json`。若有輸入變更或封存檔損毀，系統會明確拒絕執行，而不會將其視為快取未命中並暗中啟動另一次建置。

執行時期驗證會檢查已驗收的首次建置，並從全新簽出與凍結安裝環境再執行一次建置。因此，準備階段與執行時期驗證總共會使用兩次獨立的乾淨建置。兩者皆採用相同的提交、Node 版本、平台、架構、固定版本 pnpm 與建置原則，且均停用建置快取讀取。環境採明確替換而非疊加方式設定：僅選取必要的系統／工具／快取設定及公開 Vite 輸入；守護程序權限與環境中的 Turbo 憑證則會被排除。收據會繫結環境與設定摘要、凍結鎖定檔案以及已安裝的 Xec 驅動程式閉包，且不會記錄憑證值。`NODE_OPTIONS` 可設定資源與診斷限制，但不得將外部載入器注入產出端。兩次產出建置都會依照簽入的 pnpm 原則執行待處理的相依套件建置，且不會還原原生副作用快取。封存的執行時期、Console 與正規化後的套件封存檔必須完全一致。若準備階段的佐證資料缺失、變更或不相容，驗證將會中止。
CI 與原生工作仍會執行各自目標平台的建置。若未提供準備階段產物，獨立的 `pnpm check:reproducibility` 閘門會自行執行兩次全新建置。

在每次工作區建置中，`pnpm build` 會在單一 Turbo 圖譜中同時請求 `build` 與 `build:titan`，因此共用的前置工作只會執行一次，同時仍維持宣告的相依順序。完整的工作區測試工作會先完成該建置，再以 `TURBO_FORCE=true` 執行 `pnpm test:ci --only`：所有一般套件測試都會在不還原快取結果的情況下執行，且其建置前置產物皆已備妥。一般開發者命令 `pnpm test:ci` 仍會建置前置相依項目。這些調整消除了重複作業；實際發布耗時取決於本機與遠端執行的完成速度。

CI 可重現性工作在執行 `pnpm check:reproducibility` 之前，會先安裝同一份凍結的工作區，進而呼叫固定版本的 Xec 引擎。全新的執行器不依賴全域安裝的 Xec 或其他工作的建置輸出。

為受管安裝的轉換執行執行時期驗證：

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` 僅會推送供 CI 使用的確切原始碼分支；若 Git 發布另行處理，請省略此參數。獨立建置比對、CI 與原生轉換／回滾會並行執行。`.xec/release-policy.mjs` 會選取 CI 執行器與確切的 Node 版本。此儲存庫使用 GitHub Actions；應用程式部署本身不需要 GitHub。

此驗證會將每項結果繫結至候選提交、先前版本的後端、原則與建置用的 Node 版本。它要求所有設定的 CI 工作，以及每個設定的 Node 版本上的原生轉換與回滾均須通過。這些檢查是准許執行時期更新的依據；僅通過 npm 驗收並不足以滿足要求。若工作流程派送回應遺失，系統會透過已儲存的意圖紀錄進行核對；重複執行命令不會派送重複的工作流程。失敗的原生執行仍會維持失敗狀態。在明確重試 GitHub 執行之前請先檢查失敗原因；當恢復驗證時，Xec 會觀察到該次新的嘗試。

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

準備階段佐證會保留在 `.release-artifacts/qualification/<commit>/preparation/` 目錄下：執行時期的 `BUILD.json` 會記錄產出結果，而 `PREPARATION.json`、`sdk/` 與 `sdk-inventory.json` 只有在 Xec 封存已驗收的批次後才會定案。僅有 `BUILD.json` 並不足以作為取用端驗收或發布授權的依據。驗證目錄會保留包含各階段佐證的 `qualification.json`，以及已通過驗收之獨立建置的 `QUALIFICATION.json`、執行時期與 SDK 封存檔。恢復執行時，已完成的階段會經過重新驗證並重複使用。部分建置目錄不算作已完成的收據。重複執行 `--qualify` 會繼續此執行時期驗證；它不會發布套件。

`pnpm exec xec release <version> --status` 會檢查已驗收的 npm 封存檔與發布收據，不會觸發建置、派送工作流程或變更收據。它回報的是發布就緒狀態，而非執行時期啟用就緒狀態。

原生 CI 會保留實際經過測試的 Linux 執行時期。Xec 會下載這些執行時期、驗證其來源、執行編號、嘗試次數、封存檔總和檢查碼與執行時期摘要，並使用 Omnitron 的封存檔驗證器將其解壓縮。若要使用外部建置磁碟區，請將發布簽出目錄、暫存目錄與套件管理員快取皆放置於該磁碟區上。在 Unix 系統上，Xec 要求 `.release-artifacts` 及其版本目錄必須是由發布操作員擁有且權限模式為 `0700` 的真實目錄。請從該簽出目錄完成操作，並確保 `origin` 指向專案儲存庫。

套件準備會一併測試 CLI 與 Netron React、完整的公開 SDK，以及獨立運作的 Lumen。Lumen 的 SSR、MCP 與瀏覽器檢查會使用已安裝的套件及其選用相依套件。請檢查 `.release-artifacts/<version>/<commit>/` 底下的 `release.json`、SHA-512 摘要與 `NOTES.md`。

發布已封存的批次：

```sh
pnpm exec xec release <version> --finish --managed-registry
```

發布流程會驗證已驗收的封存檔清單、標準產出端與驗收收據、原始碼提交、腳本流程、原則及相依性鎖定檔案。若缺少驗收記錄、清理未完成或佐證資料遭變更，發布將會遭到阻止。發布時不會重複執行建置、取用端檢查或執行時期樹狀雜湊計算；發布程序可使用與記錄產出端不同的 Node 版本或環境。

只有受管發布者才能上傳已封存的檔案。GitHub 工作流程以匿名方式下載相依套件，無法執行發布。即使是分開準備的批次，本機操作員也必須確保 `main` 上該確切修訂版的原始碼已成功推送並通過 CI。

### 登錄檔存取與復原 {#browser-approval-for-a-package-batch}

保留原始版本提交、附註標籤與 `.release-artifacts/` 目錄。使用 `pnpm exec xec release "$VERSION" --status` 來判斷尚餘哪些步驟。

| 觀察狀態 | 下一步 |
| --- | --- |
| `waiting-for-preparation` | 在同一個提交上重複執行原本的 `--ship --managed-registry` 以定位已記錄的 GitHub 請求。 |
| `awaiting-acceptance` | 重複執行 `--prepare` 以進行本地準備。Xec 會重複使用已封存的封裝檔。 |
| `prepared` | 使用 `--finish --managed-registry`。Xec 會在推送標籤前檢查整個批次。 |
| `partial-publication` | 檢查原始上傳收據。在排除任何不確定性後，搭配確切的遠端標籤使用 `--resume --managed-registry`。 |
| `registry-receipts-complete` | 驗證 `--published`。若 GitHub 發行版本遺失，請另外復原。 |

狀態不明的上傳可能已經成功。在繼續之前，請先與登錄檔操作人員確認已儲存的版本。請保持日誌完整。將二次上傳作為測試是不安全的。

若要復原遺失的 GitHub 發行版本，請將 `CHECKOUT` 設為原始標籤的乾淨簽出根目錄，並包含其原始封裝檔、說明與收據。目前的驅動程式會驗證標籤與已下載的封裝檔，並可建立 GitHub 發行版本。它無法上傳套件或變更現有的發行版本。

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### 修正尚未提交的草稿 {#correct-an-unsubmitted-draft}

如果驗證在本地準備之後發現瑕疵，請在同一個儲存庫的乾淨簽出中保留已準備的提交及其原始封裝檔。在 `main` 上提交修復內容，然後從 `main` 執行 `pnpm exec xec release <version> --supersede <old-checkout>`。Xec 會驗證舊的已封存構件、拒絕任何發布日誌或遠端標籤，並在透過比較並交換（compare-and-swap）移除舊的本地標籤之前，將附註物件保留在 `refs/release-attempts/` 下。它絕不會變更 npm 版本或遠端參考。接著在新的提交上重複準備步驟。已經提交的發行版本必須接續其確切的位元組，或使用新的版本。

### 受管控制器更新 {#managed-controller-updates}

Xec 會透過 Omnitron 現有的生命週期 API 來協調更新。守護行程負責角色檢查、不可變執行時期釘選、操作鎖定、進度與復原。Xec 不會透過 SSH 停止服務，也不會實作另一個程序擁有者。

從已驗證的簽出目錄中，為已發布的發行版本準備選定的已註冊遠端節點：

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

該配方會匯入保留的原生執行時期、暫存相符的變體並傳回持久化的 Omnitron 計畫。它不會啟用這些執行時期。請在套用前檢視該計畫及其影響（提供 `--release <version>` 以符合已檢視的計畫，若從受管登錄檔拉取則另加 `--managed-registry`）：

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

若要在規劃前驗證已發布的版本或擷取提交執行時期，請使用 `pnpm exec xec update qualify <version>` 或 `pnpm exec xec update fetch <commit>`。

遭到封鎖或狀態不明的操作會保留其收據，並傳回非零結束狀態以及控制器的原因。遷移不相容需要單獨的資料庫轉換；該配方不會繞過該拒絕機制。

使用 `--request-id <uuid>` 可重複使用已知的規劃請求。在啟用回應遺失後，請檢查或對帳該 ID；切勿盲目重播啟用操作。來自另一個建置器的已驗證執行時期可使用 `--runtime <directory>` 提供。`--cli <executable>` 則用於選擇機群控制器 CLI。

對於已完成的本地開發批次，請使用原生的 local-sync 指令（或在本地堆疊範圍未變更時使用 `local-auto`）：

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

準備步驟會傳回監管、Console 與確切本地堆疊選擇的檢視報告。套用摘要可能會重新啟動這些應用程式；請先檢視範圍與復原限制。中斷後，請檢查狀態。如果候選版本已在提供已檢視的狀態，請使用 `local-sync --review <sha256> --reconcile`；它會觀察完整驗收狀態而不會重新啟動任何項目。需要時可使用 `local-sync --review <sha256> --rollback` 請求還原。過期的驗收觀察仍屬未確認狀態，且其本身不會授權再次重新啟動。設定 `OMNITRON_DEV_CACHE` 或使用 `--cache-dir`，可在批次之間保留已驗證的建置。狀態檢查、對帳與復原會重複使用保留的證據，不會啟動新的建置。輔助本地指令包含 `local-stage`（暫存候選構件而不套用）、`local-cleanup`（`--status` 可檢查保留的本地構件），以及 `local-sync --reserve-console` / `--discard-console` 以管理 Console 容器保留。

對於僅限後端的轉換，下方分開執行的指令會保留執行擁有者。Xec 會執行已封存候選版本自身的 Node 與 CLI，以便准入檢查了解其需求；`--cli` 無法為這些本地檢查／套用操作替換為較舊的 CLI：

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

這些指令會保留執行擁有者。必要的擁有者、守護者或結構（schema）轉換會由 Omnitron 回報，且必須遵循其自身已檢視的計畫；絕不會默默併入後端更新中。當其部署組態需要時，更新 Console 容器也是單獨的服務操作。

CI 預演會透過實際的 Xec CLI 對回環（loopback）登錄檔執行發布流程。它涵蓋部分發布、延遲可見性、衝突摘要與確切的 Git 參考。驗證測試涵蓋失敗與跳過的工作、遺失的分派回應、接續的建置以及不完整的證據。更新測試則驗證規劃步驟無法啟用後端，且狀態不明的啟用操作不會被重複執行。

## 回報問題 {#report-a-problem}

請在[原始碼議題](https://github.com/omnitron-dev/omni/issues/new)中附上套件版本、Node.js 版本、作業系統、預期行為、觀察到的行為以及最小重現範例。
文件問題請回報至[網站儲存庫](https://github.com/omnitron-dev/website/issues/new)。
如需安全性回報，請遵循[安全性政策](./security.md)。

貢獻內容採用本專案的 MIT 授權條款。
