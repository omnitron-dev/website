---
sidebar_position: 1
id: "zh-tw/community/contributing"
slug: "/zh-tw/docs/community/contributing"
title: "參與貢獻"
description: "設定原始碼或文件儲存庫，並驗證特定變更。"
locale: "zh-tw"
canonicalId: "community/contributing"
canonicalSha256: "c4cce922706936e8"
---

# 參與貢獻 {#contributing}

Omnitron 維護兩個公開儲存庫：

| 儲存庫 | 內容 |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | 執行時期、套件、監督程式（supervisor）、CLI 與網頁主控台 |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | 本文件網站 |

每個儲存庫都有各自的套件資訊清單（manifest）與鎖定檔（lockfile）。請分別選擇它們的存放位置。文件原始碼檢查需要將另外取得的 Omni 檢出（checkout）路徑作為明確引數傳入；網站不會從上層目錄自動偵測。請將下方的範例絕對路徑替換為你自己的路徑。

## 開發執行時期 {#work-on-the-runtime}

請依照你所建置套件的[執行時期需求](../getting-started/installation.md#prerequisites)，並使用工作區 `package.json` 中宣告的 pnpm 版本。使用外部服務的測試需要 Docker。安裝前請先[檢查套件存取權限](../getting-started/package-registry.md#access)。本專案透過 Omnitron 登錄檔（registry）路由平台套件與第三方相依套件，一般安裝無須帳號。

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

在執行全工作區檢查之前，請先執行相關套件的檢查：

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Omnitron 的 `pnpm -F @omnitron-dev/omnitron typecheck` 會檢查 Node.js 實作與所有伺服器測試。`typecheck:tests` 則單獨執行後者的檢查。伺服器測試夾具（fixture）保留後端的嚴格設定，並採用 Vitest 所使用的模組解析方式。`pnpm -F @omnitron/console typecheck` 會依據相同的 Prism 與瀏覽器合約檢查瀏覽器實作與所有 Console 測試。這些指令會在工作區的 CI 型別檢查工作（typecheck job）中執行。成功執行的測試也必須符合當前的公開型別；切勿使用型別斷言（cast）來掩蓋過時的夾具欄位或缺少的驗證證據。

直接將測試路徑傳遞給 pnpm 指令碼，例如：

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

根目錄的 `pnpm test` 會執行工作區測試套件。`pnpm test:ci` 會啟動專用的 Compose 專案、執行該測試套件，並在成功或失敗時移除其測試資源。除了特定發布與安全性關卡外，CI 還會執行完整測試套件；通過特定關卡不能取代完整執行。若需在本機重複執行測試，請改用 `pnpm test:up` 與 `pnpm test:down`。以 Redis 為基礎的測試套件在 CI 中同樣使用真實的測試基礎設施。`USE_MOCK_REDIS=true` 是明確的僅限單元測試模式；Redis 無法使用時並不會自動切換至該模式。請閱讀[測試指南](../testing/index.md)，了解單元測試、整合測試與跨執行時期測試之間的差異。

## 同步更新相依套件 {#update-dependencies-together}

在變更執行中的部署之前，請先在隔離的檢出環境中更新資訊清單與鎖定檔，然後進行建置與測試。請使用 `package.json` 中鎖定的套件管理器版本；較舊版本的 pnpm 無法讀取所有由 pnpm 12 產生的鎖定檔。工作區將解析規則、修補程式（patch）以及明確的生命週期指令碼權限保存在 `pnpm-workspace.yaml` 中。

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

請檢視主要版本遷移與同級相依套件（peer dependency）範圍。跨主要版本的遞移安全性覆寫（transitive security override）需要針對實際使用的 API 進行相容性檢查；僅修改解析版本並不能保證相容性。請保留套件管理器的供應鏈檢查，並審查特定版本的例外項目。請針對受影響的執行時期、瀏覽器與 CLI 路徑執行檢查。

工作區使用 `pnpm-workspace.yaml` 中宣告的提升式（hoisted）pnpm 版面配置（在 `package.json` 中鎖定 pnpm `12.31.0`，並在根層級設定 `workspaces` 與 `overrides` 以提供選用的 Bun 相容性）。它為 KB 擷取工具鏈啟用了標準 `bundledDependencies` 封存：`ts-morph` 及其相依樹會從經過測試的鎖定檔中打包，使修正後的 glob 實作得以保留在已發布的套件中。取用端可自行選擇安裝配置，無須使用 Omnitron 的工作區覆寫設定。變更工作區配置時，請使用 `pnpm install --frozen-lockfile` 重新安裝；本機的套件管理器設定不得覆寫受版控的配置。

工作區透過 `@typescript/native` 安裝原生 TypeScript 7 編譯器，並透過 `@typescript/typescript6` npm 別名將目前的相容 Compiler API 安裝為 `typescript`。`tsc` 使用原生編譯器；ESLint 與以 API 為基礎的工具則使用相容性套件。兩者皆為開發工具，並非應用程式的執行時期需求。

`pnpm check:packages` 會打包每個公開工作區，並驗證封存檔中是否包含所有宣告的匯出（export）、型別、自包含（self-contained）source map 以及指令進入點（`pnpm exec xec check-packages --archives <inventory.json>` 可在不重新打包的情況下驗證已打包的發布清冊）。CI 會在建置後執行該指令。加上 `--install-consumer /absolute/new/directory` 可在三個獨立安裝環境中測試封存檔。CLI 執行時期與 Lumen 各自使用一般的 `npm install`，完整 SDK 則使用 `npm ci` 從全新的鎖定檔進行安裝。每個安裝環境都會驗證封存檔並稽核（audit）其正式環境相依套件。發布準備需要通過此稽核與公開執行時期檢查，包括 TypeScript 擷取與 SQLite 日誌寫入/讀取。若無法執行稽核或回報存在漏洞，發布準備將會失敗；工作區稽核通過並不能取代這項取用端檢查。

當函式庫內嵌開發相依套件時，請在 `package.json#tsup.noExternal` 中列出其確切名稱，並在 tsup 建置中使用該清單。原始碼檢查會接受該建置輸入；封存檔檢查則會拒絕在取用端機器上仍需依賴該套件的 JavaScript 匯入或型別宣告。

Netron React 同時提供 ESM 與 CommonJS 宣告。測試套件使用 Node.js 22.12+ 原生的 `require(esm)` 支援來處理其 CommonJS 進入條件（entry condition）。請使用相同的套件成品（artifact）驗證取用端應用程式，並確保 Titan 在每個應用程式中僅解析為單一執行個體。請保留先前的鎖定檔、成品與狀態快照以供復原（rollback）。鎖定較舊執行時期的不可變實驗若要用於升級後的環境，必須另外建立註冊記錄；替換已記錄的雜湊值會改變該實驗本身，而非重現它。

Omnitron 工作區在其根資訊清單中鎖定 Xec。套件資訊清單與已提交的鎖定檔會識別每個相依套件及其完整性。工作區設定宣告了覆寫與修補項目。重現舊版建置時，請檢查對應的標籤版本（tagged release），包括記錄在 `vendor/` 下的任何封存檔。更新這些輸入時，請執行相依套件與套件取用端檢查；切勿在 Omnitron 中新增第二個 SSH 傳輸層。

自 Omnitron 0.4.13 起，備份復原需要 Xec Core 0.13.2 的執行擁有權合約（execution-ownership contract）。發布準備會在變更版本或開始建置之前，同時檢查宣告的應用程式相依套件與已安裝的套件。本機隔離建置則會在凍結安裝（frozen install）後重複進行此檢查。更新該合約時，請先發布所需的 Xec 套件並更新鎖定檔，再進行發布準備；缺少合約時將會明確失敗。現有的已封裝封存檔仍可在不重新建置的情況下進行檢查或發布。儲存庫驅動程式仍維持為已鎖定的正式發布 CLI；本機建置的 Xec 二進位檔無法取代所需的正式發布執行時期合約。

針對 Omnitron 原始碼進行開發的取用端，可以使用指向單一檢出的相對 `link:` 相依套件。請保持其資訊清單與工作區覆寫設定一致。發布建置器（release builder）會透過乾淨的 Git 複製（clone）重現該配置，並檢查每個框架連結是否都能解析至所選的複製版本。pnpm 12 鎖定檔包含分別用於工具鏈與應用程式套件的獨立 YAML 文件；發布工具會跨這些文件讀取應用程式的匯入端圖（importer graph）。

## 撰寫與維護文件 {#work-on-the-documentation}

將網站複製（clone）到你選擇的目錄中。使用已發布的轉譯器來安裝、預覽或建置網站時，不需要先取得 Omni 檢出：

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

開發伺服器會印出其本機 URL。提交變更之前，請從網站儲存庫根目錄執行下列檢查：

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

正式環境建置會拒絕損壞的頁面連結與錨點。請使用 `pnpm serve` 針對正式環境建置測試搜尋功能；本機搜尋索引會在建置期間產生。

原始碼清冊檢查另外需要 `src/data/api-index.json` 中記錄的 Omni 原始碼修訂版。若僅涉及純文字變更，下列指令會在該修訂版建立獨立的原始碼檢出。請從網站根目錄執行這些指令，並為 `OMNI_SOURCE_DIR` 選擇一個尚未使用的目標路徑；它無須與網站共用上層目錄：

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

這些清冊檢查不需要安裝或建置 Omni 執行時期。對於既有的原始碼檢出，請將 `OMNI_SOURCE_DIR` 設為其絕對路徑，並使用 `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` 驗證其提交（commit），然後再從網站根目錄執行 `pnpm check:source "$OMNI_SOURCE_DIR"`。

這些檢查會將清冊、CLI 指令、套件子路徑、預設值、服務名稱以及目錄涵蓋範圍與原始碼進行比對，同時也會根據該檢出的確切提交驗證所產生的 API 索引。這些檢查無法確保每一個文件範例都能執行；請務必實際執行你所修改的範例。

在為較新的公開 API 撰寫文件時，請將 `OMNI_SOURCE_DIR` 設為包含該等變更的乾淨、已提交平台檢出。從網站根目錄執行 `pnpm docs:api "$OMNI_SOURCE_DIR"`，並連同指南變更一起檢視產生的索引。請先推送（push）該確切的 Omni 提交，再推送網站變更：CI 會在驗證文件前將其檢出，且宣告連結會指向該提交。尚未發布的原始碼修訂版在檢出時會以 `upload-pack: not our ref` 失敗；請推送已審查的原始碼，並在不更改鎖定版本的情況下重新執行檢查。網站轉譯器與即時範例仍會使用網站鎖定檔中已發布的 Lumen 與 Prism 版本。

## 撰寫實用的頁面 {#write-a-useful-page}

請先說明預期結果與先決條件。針對可執行的範例使用完整的檔案名稱，並將節錄片段清楚標示為節錄。在影響讀者的地方說明組態預設值、錯誤、生命週期行為與後續操作步驟。

- 使用句首大寫（sentence case）、明確指定程式碼語言以及相對連結。
- 保持第三方參考資料與實際相依套件或整合項目相關。
- 使用中性的範例名稱與保留的範例網域。
- 連結至全新檢出即可解析的公開原始碼路徑。
- 將提案標記為 **Design RFC**，並與已正式提供的 API 區分開來。
- 將頁面加入 `src/data/sidebars.json`，以便讀者探索與瀏覽。

## 修改程式碼 {#change-the-code}

請遵循套件既有的慣例與儲存庫指示。在重構期間，請於同一次變更中移除已被取代的實作、別名及其呼叫端。當公開合約變更時，請一併更新公開匯出、測試與文件，並記錄遷移方式。修復錯誤時，請新增一個能重現該失敗行為的迴歸測試。

請明確區分僅限型別的匯入（type-only import），並對相對 ESM 匯入使用 `.js` 副檔名。請使用儲存庫的 lint 與格式化組態。

## 提交變更 {#submit-a-change}

在你修改的儲存庫中開啟一個聚焦的 Pull Request。說明問題內容、變更後的行為以及你實際執行的檢查。當程式碼與手冊需要一併修改時，請連結相關的文件 PR。

請使用具描述性的 Conventional Commits 標題，例如 `fix(titan-cache): invalidate tagged entries` 或 `docs(netron): explain HTTP startup`。

## 發布流程 {#release-process}

此儲存庫使用 Xec 作為指令碼引擎。請透過由 `pnpm install --frozen-lockfile` 安裝的固定版本 CLI 執行已簽入的配方（recipe）；`pnpm release` 與 `pnpm exec xec release` 為相同的進入點，無須暫時性的發布環境或個人 shell 設定。

相關實作位於 `.xec/commands/`：`release`、`release-build`、`check-packages`、`reproduce` 與 `update`。這些指令會直接向 Xec 註冊其選項、引數與更新子指令；不存在第二套引數解析器或替代的發布指令碼。請使用 `pnpm exec xec release --help`、`pnpm exec xec update --help` 或特定子指令的 `--help` 查看說明。未知選項、多餘引數與互相衝突的發布操作都會在執行動作前失敗。

從乾淨的 `main` 分支開始，選擇一個尚未使用的穩定版 `VERSION`，並將變更記錄在 `CHANGELOG.md` 的 `## [Unreleased]` 底下，然後檢視套件清單與發布計畫。

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

空跑（dry run）會檢查遠端標籤與套件可用性，而不會預留該版本。若要執行完整發布，指定發布者需在操作者主機上執行下一個指令。**這會推送原始碼與標籤、發布套件並建立 GitHub release**，同時不會影響執行中的服務。

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` 會在 GitHub 上請求 Linux 環境的準備工作，並等待該確切提交上的必要原始碼 CI 作業完成。Xec 會在本地發布者可上傳前驗證已封存的批次與標籤。在封存檔、版本、Git 修訂版與發布說明檢查完成後，才會產生最終的 `complete: true` 憑證。`--published` 則會獨立於本地封存檔之外，將公開登錄庫（registry）的中繼資料與 GitHub 標籤及套件清單進行比對。

### 在本地端準備發布 {#prepare-a-release-locally}

若要分開進行本地準備與後續發布，請從確切的原始碼提交開始。

```sh
pnpm exec xec release <version> --prepare
```

此指令會提交同步後的公開版本、在隔離的原始碼匯出環境中建置並檢查套件封存檔，並在取用端驗收（consumer acceptance）通過後建立本地附註標籤（annotated tag）。發布作業會直接使用這些通過驗收的封存檔。獨立建置比對、CI 與原生轉換／回滾屬於下方另外的執行時期資格驗證（runtime qualification）；npm 發布不依賴該資格驗證，也不會啟用安裝。

產生端（producer）只會建置並凍結其執行時期一次。Xec 會將每個公開套件封裝一次、加上確切的原始碼出處（provenance）、進行驗證（包含已封裝封存檔內含的自足式 source map），並在取用端驗收前保留產生的不可變批次。取用端檢查會讀取完全相同的封存檔位元組，絕不會重新封裝替代品。此契約需要已發布的 Xec Ops；針對 Omnitron 0.4.47，工作區與 CLI 將相容的 Xec 套件固定在 `^0.13.11`。請保留已簽入的鎖定檔案（lockfile）。

若驗收失敗，請以相同的乾淨提交與輸入再次執行 `--prepare`。Xec 會驗證 `producer.json` 與每個封存檔，接著在全新的純原始碼快照中執行驗收；它會安裝驗證工具，但不會重新建置產生端。只有在驗收與清理都成功後，才會寫入最終的 `release.json`。任何變更的輸入或損毀的封存檔都會被明確拒絕，而不會當成快取未命中並默默啟動另一次建置。

執行時期資格驗證會驗證已通過驗收的首次建置，並從全新的簽出（checkout）與凍結安裝再執行一次額外建置。因此，準備階段與執行時期資格驗證總共會進行兩次獨立的乾淨建置。兩者使用相同的提交、Node 版本、平台、架構、固定版 pnpm 與建置原則，且均停用建置快取讀取。執行環境會明確予以替換而非疊加：僅選取必要的系統／工具／快取設定與公開的 Vite 輸入，並排除背景程式授權（daemon authority）與環境中的 Turbo 憑證。憑證會綁定環境與組態摘要、凍結的鎖定檔案及已安裝的 Xec 驅動程式閉包（driver closure），但不會記錄任何憑證數值。`NODE_OPTIONS` 可設定資源與診斷限制，但不得將外部載入器（loader）注入產生端。兩個產生端都會依據已簽入的 pnpm 原則執行待處理的相依套件建置，且不還原原生副作用快取。封存的執行時期、Console 與正規化後的套件封存檔必須完全一致；任何遺失、變更或不相容的準備證據都會中止資格驗證。CI 與原生作業仍會執行各自目標平台的專屬建置。獨立的 `pnpm check:reproducibility` 閘門在未提供準備結果時，則會執行兩次全新建置。

在每次工作區建置中，`pnpm build` 會執行 `scripts/ci/workspace-build.mjs`，在同一個 Turbo 圖譜中請求 `build` 與 `build:titan`，並比對 `.turbo/runs/*.json` 驗證規劃的工作與輸入雜湊，使共用的前置作業只執行一次，同時仍強制維持宣告的執行順序。在隔離資源受限的建置環境時，`pnpm exec xec verify --ci --serial` 會搭配 `--concurrency=1` 與 `--workspace-concurrency=1` 執行驗證套件。完整的工作區測試作業會先完成該建置，再以 `TURBO_FORCE=true` 執行 `pnpm test:ci --only`：所有一般套件測試都會在不還原快取結果的情況下執行，且其建置前置項目皆已就緒。一般開發者指令 `pnpm test:ci` 仍會建置前置項目。這些調整消除了重複工作；實際耗費的發布時間則取決於已完成的本地與遠端執行。

CI 可重現性作業會在執行 `pnpm check:reproducibility` 之前先安裝這份相同的凍結工作區，進而呼叫固定版本的 Xec 引擎。全新的 runner 不會依賴全域安裝的 Xec 或其他作業的建置輸出。

針對受管安裝的轉換執行執行時期資格驗證：

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` 只會為 CI 推送確切的原始碼分支；若 Git 發布由其他流程處理，請省略此參數。獨立建置比對、CI 與原生轉換／回滾會並行執行。`.xec/release-policy.mjs` 會選取 CI 執行器與確切的 Node 版本。此儲存庫使用 GitHub Actions，但應用程式部署並不要求使用 GitHub。

資格驗證會將每項結果綁定至候選提交、先前版本的後端、原則與建置用 Node 版本，並要求所有已設定的 CI 作業以及在每個已設定 Node 版本上的原生轉換與回滾均通過。這些檢查才是核准執行時期更新的依據；僅通過 npm 驗收並不足以滿足條件。若遺失工作流程觸發（workflow dispatch）的回應，系統會透過已儲存的意圖進行協調，重複執行指令不會重複觸發。失敗的原生執行將保持失敗狀態；請先檢視原因再明確重試該 GitHub 執行，恢復資格驗證時 Xec 會觀察到新的嘗試紀錄。

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

準備階段的證據會保留在 `.release-artifacts/qualification/<commit>/preparation/` 下：執行時期的 `BUILD.json` 記錄了建置產出，而 `PREPARATION.json`、`sdk/` 與 `sdk-inventory.json` 僅會在 Xec 封存已通過驗收的批次後才定案。單獨的 `BUILD.json` 並不構成取用端驗收或發布授權。資格驗證目錄會保留包含各階段證據的 `qualification.json`，以及通過驗收的獨立建置之 `QUALIFICATION.json`、執行時期與 SDK 封存檔。恢復執行時，已完成的階段會經過重新驗證並重複使用；部分完成的建置目錄並非完整的憑證。重複執行 `--qualify` 只會恢復此執行時期資格驗證，而不會發布套件。

`pnpm exec xec release <version> --status` 會檢查已通過驗收的 npm 封存檔與發布憑證，不會進行建置、工作流程觸發或憑證變更。它回報的是發布就緒狀態，而非執行時期啟用就緒狀態。

原生 CI 會保留實際經過測試的 Linux 執行時期。Xec 會下載這些產物，驗證其來源、執行次數、嘗試次數、封存檔校驗和（checksum）與執行時期摘要，並使用 Omnitron 的封存檔驗證器進行解壓縮。若要使用外部建置磁碟區，請將發布用的簽出目錄、暫存目錄與套件管理員快取皆放置於該磁碟區上。在 Unix 系統上，Xec 要求 `.release-artifacts` 及其版本目錄必須為發布操作者所擁有、權限模式為 `0700` 的實體目錄。請在 `origin` 指向專案儲存庫的該簽出目錄中完成後續流程。

套件準備流程會同時測試 CLI 與 Netron React、完整的公開 SDK 以及獨立的 Lumen。Lumen 的 SSR、MCP 與瀏覽器檢查會使用已安裝的套件及其選用相依套件。請檢視 `.release-artifacts/<version>/<commit>/` 底下的 `release.json`、SHA-512 摘要與 `NOTES.md`。

發布已封存的批次：

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

發布程序會驗證通過驗收的封存檔清單、標準產生端與驗收憑證、原始碼提交、配方、原則與相依套件鎖定檔案。若缺少驗收紀錄、清理未完成或證據有所變更，皆會阻止發布。此步驟不會重複執行建置、取用端檢查或執行時期樹狀結構雜湊；發布程序可以使用與所記錄產生端不同的 Node 版本或執行環境。

只有受管發布者可以上傳已封存的封存檔。GitHub 工作流程會匿名下載相依套件，因此無法進行發布。即使是分開準備的批次，本地操作者仍須確保 `main` 上該確切修訂版的原始碼 CI 推送已成功通過。

### 登錄檔存取與復原 {#browser-approval-for-a-package-batch}

請保留原始版本提交、附註標籤與 `.release-artifacts/` 目錄。使用 `pnpm exec xec release "$VERSION" --status` 來判斷還剩下哪些步驟。

| 觀察狀態 | 下一步 |
| --- | --- |
| `waiting-for-preparation` | 在相同的提交上重複執行原本的 `--ship --managed-registry`，以定位已記錄的 GitHub 請求。 |
| `awaiting-acceptance` | 重複執行 `--prepare` 以進行本機準備。Xec 會重複使用已封存的壓縮檔。 |
| `prepared` | 使用 `--finish --managed-registry`。Xec 會在推送標籤之前檢查整個批次。 |
| `partial-publication` | 檢查原始上傳回執。解決任何不確定性後，搭配確切的遠端標籤使用 `--resume --managed-registry`。 |
| `registry-receipts-complete` | 驗證 `--published`。如果缺少 GitHub 發行版本，請另外復原。 |

不確定的上傳可能已經成功。繼續之前，請向登錄檔維運人員確認已儲存的版本。請保持日誌完整無損。以第二次上傳作為測試並不安全。

若要復原遺失的 GitHub 發行版本，請將 `CHECKOUT` 設為原始標籤的乾淨簽出根目錄，且其中需包含原始壓縮檔、發行說明與回執。目前的驅動程式會驗證標籤與下載的壓縮檔，並能建立 GitHub 發行版本，但無法上傳套件或變更現有的發行版本。

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### 修正未提交的草稿 {#correct-an-unsubmitted-draft}

若資格驗證在本機準備後發現缺陷，請將已準備好的提交連同其原始壓縮檔保留在同一個儲存庫的乾淨簽出中。在 `main` 上提交修正，然後從 `main` 執行 `pnpm exec xec release <version> --supersede <old-checkout>`。Xec 會驗證舊的已封存產物、拒絕任何發布日誌或遠端標籤，並在使用 compare-and-swap 移除舊的本機標籤前，將附註物件保留在 `refs/release-attempts/` 下。它絕不會變更 npm 版本或遠端參考。接著在新提交上重複準備流程。已經送出的發行版本必須沿用完全相同的位元組恢復，或改用新版本。

### 受管控制器更新 {#managed-controller-updates}

Xec 透過 Omnitron 現有的生命週期 API 協調更新。背景服務負責角色檢查、不可變執行時期釘選、操作鎖定、進度與回滾。Xec 不會透過 SSH 停止服務，也不會另行實作程序擁有者。

從已通過資格驗證的簽出目錄，為選定的已註冊遠端節點準備已發布的發行版本：

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

此配方會匯入保留的原生執行時期、暫存相符的變體並傳回持久的 Omnitron 計畫，但不會啟用它們。請先檢視該計畫及其影響再套用（提供 `--release <version>` 以符合已檢視的計畫，從受管登錄檔拉取時則加上 `--managed-registry`）：

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

若要在規劃前對已發布版本進行資格驗證，或擷取特定提交的執行時期，請使用 `pnpm exec xec update qualify <version>` 或 `pnpm exec xec update fetch <commit>`。

受阻或不確定的操作會保留其回執，並傳回非零結束狀態與控制器的原因。遷移不相容需要另外進行資料庫轉換；此配方不會繞過該拒絕。

使用 `--request-id <uuid>` 來重複使用已知的規劃請求。若啟用回應遺失，請檢查或對帳該 ID；切勿盲目重播啟用操作。來自其他建置器的已通過資格驗證執行時期，可透過 `--runtime <directory>` 提供。`--cli <executable>` 則用來選取機群控制器 CLI。

對於已完成的本機開發批次，請使用原生的 local-sync 指令（或在本機堆疊範圍未變更時使用 `local-auto`）：

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

準備作業會傳回監管機制、Console 與確切本機堆疊選擇的檢視摘要。套用該摘要可能會重新啟動這些應用程式；請先檢視範圍與復原限制。發生中斷後，請檢查狀態。若候選版本已經在提供已檢視的狀態，請使用 `local-sync --review <sha256> --reconcile`；它會觀察完整驗收結果而不會重新啟動任何項目。必要時，可使用 `local-sync --review <sha256> --rollback` 請求還原。已過期的驗收觀察仍屬未確認狀態，其本身不會授權另一次重新啟動。請設定 `OMNITRON_DEV_CACHE` 或使用 `--cache-dir` 以在各批次之間保留已驗證的建置。狀態查詢、對帳與復原會重複使用保留的證據，且不會啟動建置。支援的本機指令包括 `local-stage`（暫存候選產物但不套用）、`local-cleanup`（使用 `--status` 檢視建置快取，或使用 `--installed --status` 與 `--installed --review <sha256>` 來淘汰 `$OMNITRON_HOME/runtime/releases/` 下未被引用的已安裝執行時期，同時保護最新的 5 個版本、最近存取過的樹狀目錄，以及作用中／回滾／Docker 引用）、`revalidate`（透過封存的 `--reader-commit` CLI 執行 `stack revalidate --checkout-restart`）、`reattest`（確認單一本機專案的保留啟動；`reattest` 與 `local-auto` 皆接受符合儲存庫物件格式的完整 SHA-1 或 SHA-256 取用端提交，而 `--reader-commit` 與架構提交仍為 40 字元 SHA-1），以及 `local-sync --reserve-console` / `--discard-console` 用於管理 Console 容器保留。乾淨的本機提交會重複使用 `.runtime-build.lock` 下已驗證的凍結 `node_modules` 目錄樹，而建置空間檢查每 2 秒會取樣一次可用空間（包含自動偵測 macOS 磁碟映像的底層磁碟區；可用 `OMNITRON_DEV_CACHE_RESERVE_MIB` 提高 1/64 容量的下限，並限制在 1–8 GiB 之間）。

對於無人值守的 Linux 部署與直接冷態 A→C 主機系統替換，請使用統一部署指令與啟動器產生器：

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
```

`xec update deploy` 會處理 `kind: 'platform'`（直接 A→C Linux 轉換）、`kind: 'owner'`（由專案提供並包含主機輸入流量維護的 `ownerAdapter`），以及已註冊的堆疊原則（`stackAuto`）。`xec host-client` 會寫入一個 `0700` 權限的啟動器，透過 `runuser` 降權離開 root 以執行已註冊服務帳號的 CLI。

若僅進行後端轉換，以下獨立指令會保留執行擁有者。Xec 會執行已封存候選版本自身的 Node 與 CLI，使准入檢查能理解其需求；對於這些本機檢查／套用操作，`--cli` 無法以較舊的 CLI 替代：

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

這些指令會保留執行擁有者。必要的擁有者、監護程序或結構描述轉換會由 Omnitron 回報，且必須遵循其各自經過檢視的計畫；絕不會被靜默併入後端更新中。當部署設定需要時，更新 Console 容器亦為獨立的服務操作。

CI 預演會透過實際的 Xec CLI 對迴路登錄檔執行發布流程，涵蓋部分發布、延遲可見性、摘要衝突與確切 Git 參考。資格驗證測試則涵蓋失敗與略過的工作、遺失的分派回應、恢復的建置與不完整的證據。更新測試會驗證規劃無法啟用後端，且不確定的啟用不會被重複執行。

## 回報問題 {#report-a-problem}

請在[原始碼問題單](https://github.com/omnitron-dev/omni/issues/new)中附上套件版本、Node.js 版本、作業系統、預期行為、實際觀察到的行為以及最小重現範例。若要回報文件問題，請至[網站儲存庫](https://github.com/omnitron-dev/website/issues/new)。安全性回報請遵循[安全性政策](./security.md)。

所有貢獻均採用本專案的 MIT 授權條款。
