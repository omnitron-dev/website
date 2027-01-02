---
id: "zh-tw/omnitron/releases"
slug: "/zh-tw/docs/omnitron/releases"
title: "發佈與驗證"
description: "從鎖定的專案與執行時期提交建置、驗證成品、在堆疊上進行證明，並保留復原路徑。"
locale: "zh-tw"
canonicalId: "omnitron/releases"
canonicalSha256: "d229b559ebb09879"
---

# 發佈與驗證 {#releases-and-verification}

`omnitron release` 將成品建置與部署分離。發佈紀錄會保存用於建置其應用程式的**專案提交（project commit）**與 **Omnitron 提交（Omnitron commit）**。建置會在乾淨的複製目錄中執行，並儲存其關卡檢查結果、成品與資訊清單。

## 本機 SDK 開發與登錄檔部署 {#local-sdk-development-and-registry-deployments}

[為您的工作區設定套件登錄檔](../getting-started/package-registry.md#project)。為建置執行器提供獨立的讀取權限（reader）。建立發佈之前，請先驗證所鎖定的版本皆可取得。

在您的 pnpm catalog 與產生的登錄檔鎖定檔（lockfile）中提交確切的平台版本。搭配本機框架簽出時，`omnitron sdk init` 會為取用端儲存庫準備一個小型的 pnpm hook。請提交該 hook 與更新後的鎖定檔。在切換已安裝的相依套件前，請先停止工作樹中的應用程式。在取用端工作區中執行：

```sh
omnitron sdk dev /work/framework --stack dev
```

此指令會建置選定的套件，並驗證其在工作區匯入端（importers）之間的實體解析結果。`.omnitron/dev-sdk` 下的私有設定檔會為一般安裝、測試指令與 IDE 提供本機覆寫設定與 pnpm 鎖定。編輯平台程式碼期間請保持此指令執行中。它會監看原始碼變更、等待建置成功，然後重新整理在指定本機堆疊中啟用監看原則的受影響線上應用程式。Vite 前端可透過一般的 HMR 路徑提供選定套件的已建置模組。若要自行控制應用程式重新載入，請省略 `--stack`。使用 `--no-watch` 可單獨安裝設定檔。之後可使用 `omnitron sdk dev --stack dev` 恢復監看。已儲存的選取項目會持續保留，但監看器為前景程序：當該指令結束時即會停止。

變更選取項目時，系統會先將目前的相依套件安裝與建置輸出保留在 `OMNITRON_DEV_CACHE` 中。此復原複本與應用程式資料庫備份彼此獨立：它能讓 `sdk recover` 無需重新建置或再次進行相依性解析，即可還原完全一致的先前 SDK 位元組內容。請將快取置於具有足夠空間容納所回報保留位元組數的開發磁碟區上。當選取項目已處於啟用狀態時，明確的一次性重建或經審核的啟動也會保留復原複本。不過，命中 Turbo 快取仍可能會取代輸出目錄中的檔案。

對於 `8 MiB` 以上的 `node_modules` 目錄樹，開發與登錄檔復原快照會使用 **SDK 復原映像格式 1**——兩個私有檔案（`data` 作為循序串流，以及 `index` 記錄每個分頁的 SHA-256 摘要、檔案摘要、權限模式、時間戳記、目錄與符號連結）。還原格式 1 的快照需要支援映像格式 1 的 CLI（較早期的目錄快照仍可讀取）。`omnitron sdk dev --prepared` 會並行讀取運作中的安裝與復原映像；`preflightRuntimeRegistrySdks` 會預先檢查 Git 狀態、同時驗證最多三個獨立的 SDK 根目錄（`REGISTRY_PROJECT_CONCURRENCY = 3`），並在每次完成及每個新槽位開始前重新檢查跨對等端註冊連結、在讀取器之間共用具決定性的已解析封存證據（`archiveScope`），且隨著較短的檢查完成，讓較長的目錄走訪能在批次邊界（剩餘 `>= 128` 個項目時）動態借用閒置的工作執行緒。

自 Omnitron 0.4.13 起，每行 SDK 進度輸出都會標示下一個階段，並顯示已完成階段的耗時與總經過時間。盤點（Inventory）會量測選定的檔案；保留（Retention）會複製這些檔案並檢查複本；驗證（Verification）則會重新檢查原始檔案並儲存復原證明。回報的 MiB 數值涵蓋相依套件與產生的輸出。

檔案讀取、輸入檢查、憑證雜湊運算、封存檔驗證與獨立複製皆以有上限的並行方式執行（跨共用通道的平行同層目錄樹複製、針對非小型目錄樹的可取消工作執行緒雜湊運算，以及在已安裝框架封存檔驗證期間共用的檔案描述子配額）。進度列在 `retain` 期間最多每 2 秒回報一次、並在 `verify` 時回報一次已完成的一般檔案數、符號連結數與邏輯 MiB（涵蓋邏輯位元組，包含已捨棄的快取候選項目與複製檔案，而非實體磁碟使用量）。復原證明會依具決定性的順序記錄內容、權限模式與符號連結。若複製失敗，所有運作中的寫入器會先完成作業，才會移除私有暫存目錄。復原作業會拒絕外來編輯，或無法確認擁有權的中斷寫入。進行復原前請先停止來源取用端；逾時並不足以證明舊的寫入器已經停止。

針對刻意停止的工作樹堆疊，請先確認其上次停止時已保留基礎架構。針對該停止狀態取得全新的啟動審核，再將其摘要提供給 SDK 監看器：

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
# Or wait for two distinct healthy observations of the same process generations:
omnitron stack start example dev --working-tree --infrastructure preserve --review <digest> --wait-healthy 120
```

監看器會建置 SDK 並針對該次停止發出一次啟動請求。首批獲得確認的應用程式世代（generations）將建立 SDK 憑證。若回覆遺失，請先檢視回報的狀態再行重試。自行管理 HMR（`watch: false`）的應用程式會另行回報。若只要進行單次經審核的啟動，請加上 `--no-watch`。

`omnitron --json sdk status` 會回報目前作用中的來源與已驗證的匯入數量。加上 `--explain` 可進行離線診斷，在不聯絡執行擁有者的情況下（`admission: "not-checked"`）比對本機登錄檔中繼資料、簽出修訂版／目錄樹、鎖定檔／輸入項目、已解析的 SDK 版本與 `previous.identity`（會將較舊的 macOS 憑證識別為 `device-changed-without-uuid`——新版 macOS 憑證會繫結 APFS 磁碟區 UUID 與 inode，使重新掛載後仍可驗證，且 `verifyPreparedRegistryInputs` 支援從較舊的裝置編號憑證移轉）。加上 `--stack dev` 可針對擁有者目前的世代檢查現有憑證，包含透過經審核的本機執行時期準備期間所記錄之唯讀 `registrySdk` 基準驗證的一連串已核准 `local-sync` 執行時期更新（該基準會將已連結的 `registeredPath` 邊界解析至其實體 `root`，且絕不會變更安裝憑證或授權 SDK 選取／復原）。若要在未變更且已核准的登錄檔 SDK 上確認單次全新的 `preserve` 啟動（或僅限於已宣告 `staticCheckoutFiles` 的變更），而不影響其他堆疊，請執行 `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`（或 `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`）。當具備已核准 `scopedReview` 的取用端簽出推進至乾淨的提交時，`xec update local-auto` 亦可於準備前與啟用前透過 `omnitron --json sdk status --project-dir <root> --stack <stack>` 驗證同一擁有者上獨立核准的 `stack-reattest`。`sdk reattest` 與 SDK 轉換中的取用端儲存庫修訂版接受符合 `--show-object-format=storage` 的完整小寫 Git 物件 ID，格式可為 **SHA-1（40 位十六進位）**或 **SHA-256（64 位十六進位）**——縮寫雜湊與標籤將被拒絕，同一轉換或靜態審核中的兩個簽出必須使用相同的取用端物件格式，而框架／執行時期修訂版（`--omni-commit`、`--reader-commit`、`framework`）仍維持 40 字元 SHA-1。於執行 `sdk registry --prepare/--check/--review` 期間檢查鎖定不同 pnpm 版本的對等本機專案時，請將 `OMNITRON_SDK_INSPECTION_PNPM` 設為 pnpm 執行檔的絕對路徑。在**首次**限定範圍的登錄檔轉換時（搭配 `--prepare` 或 `--prepared --start-stopped` 執行 `omnitron sdk registry --previous-registry-artifacts --stack <name>`，且先前無 SDK 啟動憑證），規劃器可將一個已提交於 `patches/<name>.patch` 下、精確匹配的 `@omnitron-dev/prism@<semver>` 修補檔（一般 Git blob `<= 1 MiB`，由 `pnpm-workspace.yaml` 參照並於鎖定檔中以 SHA-256 鎖定）保留作為復原之用，前提是先在記憶體中對最多 16 個 `dist/**/*.js` / `dist/**/*.d.ts` 檔案（總計 `<= 8 MiB`）完成精確 LF 純文字替換的嚴格驗證；已驗證的修補檔會顯示於 `plan.before.rollbackPatch` 下（並納入審核摘要中），而候選發佈版本必須切換至不同的 `@omnitron-dev/prism` 版本與框架提交，且**不得**包含任何 `@omnitron-dev/*` 修補檔。請參閱 [SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/SDK-REATTEST.md)。停止使用開發 SDK 的應用程式後，請選擇符合專案鎖定檔中散佈方式的指令。

| 專案散佈方式 | 從開發模式切回 | 驗證項目 |
| --- | --- | --- |
| npm 套件 | `omnitron sdk registry` | 已安裝的版本與 SHA-512 雜湊值符合凍結的登錄檔鎖定檔。 |
| 已提交的 SDK 封存檔 | `omnitron sdk vendored` | 封存檔 Git blob、鎖定檔雜湊值、已安裝的套件檔案與遞移框架相依套件皆符合。 |

在根套件資訊清單中將 `omnitron.release.frameworkInput` 設為 `"registry"` 或 `"vendored"`，即可要求發佈建置使用該輸入來源。針對隨附封存檔（vendored）發佈，請透過 `--omni-commit` 提供完整的框架修訂版，並提供用以重現建置的來源儲存庫。建置器會在安裝專案前檢查封存檔。若散佈方式切換遭中斷，請使用 `omnitron sdk recover`。

## 重建成品 {#rebuilding-an-artifact}

指定目標的建置會解析與背景服務相同的堆疊名稱。它會從乾淨簽出中的已註冊目錄讀取 `omnitron.stacks.json`，接著套用生態系統檔案中的宣告，且名稱衝突時以生態系統檔案優先。成品選取、資料庫移轉程式與閘道器靜態資源皆會使用該解析後的對應表。無效的堆疊檔案會中止建置。

請註冊包含生態系統設定的目錄。建置器會在選定的提交處複製整個儲存庫，並從已註冊的路徑讀取此設定。從該處起，它會往儲存庫根目錄方向尋找最近的已提交 `pnpm-lock.yaml`。該鎖定檔所在的目錄負責相依套件安裝、工作區建置與關卡檢查。巢狀設定可以共用 monorepo 的鎖定檔。資訊清單會在 `project.directory` 中記錄其相對路徑。

請將 `@omnitron-dev/titan` 宣告為每個啟動（bootstrap）應用程式的執行時期相依套件。在封裝期間，建置器會在已安裝的應用程式相依圖中解析其公開進入點。若 Titan 相依套件僅由上層工作區提供，將會在寫入封存檔之前即無法通過此檢查。

請使用已提交至版本控制的鎖定檔與其鎖定的套件管理器，從乾淨的專案與框架提交進行建置。跨建置作業、工作區解析、測試預覽（`previewTests`）、成品檢查、復原資格驗證（`probeCommit`）、遠端配置與 Console 對話框的專案提交，皆接受完整小寫 Git OID，格式可為 **SHA-1（40 位十六進位）**或 **SHA-256（64 位十六進位）**（由 `@omnitron-dev/omnitron/release-reading` 匯出的 `isGitOid`），並透過 `--no-replace-objects`、精確提交相等性（確保 40 位十六進位的 SHA-1 無法前綴匹配 64 位十六進位的 SHA-256 提交）以及 `projectCommit` 與 `testBase` 之間相符的物件格式加以強制執行；框架提交仍維持 40 字元 SHA-1。乾淨框架套件中的建置時間戳記為提交時間；發佈紀錄則會記錄建置實際執行的時間。不含 Git 中繼資料的原始碼匯出可透過以整數 Unix 秒數表示的 `SOURCE_DATE_EPOCH` 來提供建置時間戳記。CI 會比對兩份獨立編譯並封裝之封存檔的 SHA-256 雜湊值，並驗證變更檔案內容或執行權限時雜湊值亦會隨之改變。

相同的封存檔雜湊值僅代表交付的位元組一致。它們本身無法識別正在執行的程序，也無法證明為 macOS 建置的原生相依套件能在 Linux 上運作。檢查堆疊時，請使用啟動憑證與目標環境的執行時期。

### 選擇建置儲存空間 {#choose-build-storage}

原生建置器、釋出目錄（release catalog）、產物檢查與清理皆使用相同的 `OMNITRON_RELEASES_DIR`。若未設定此變數，釋出版本會存放於 `$OMNITRON_HOME/releases`（預設為 `~/.omnitron/releases`）。請在控制器與 CLI 的環境中設定此變數，以將原始碼簽出、已安裝的建置相依套件、日誌及產物放置於專用磁碟上。

請先在已掛載的建置磁碟上建立目錄。例如：

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

釋出目錄必須為絕對路徑且已存在。若磁碟無法使用，操作將會失敗；Omnitron 不會建立替代的掛載路徑，也不會退回使用系統磁碟。暫時性建置輸出會使用作業系統暫存根目錄（macOS/Linux 為 `TMPDIR`，Windows 為 `TEMP`/`TMP`）下唯一的私人目錄。每個子程序都會取得該私人目錄；正常完成、失敗或取消時都會將其移除。建置程序若異常終止，可能會留下暫存資料。當測試會建立 Unix socket 時，請保持暫存根目錄路徑簡短。`--keep-source` 會保留原始碼簽出，但不會保留暫存檔案。

儲存空間的選擇由主機端決定。單次建置的環境覆寫無法變更這些路徑。變更目錄並不會遷移既有的目錄（catalog）：請保留其中的產物與註冊資訊，並協調任何搬遷作業與進行中的建置及部署。執行中的控制器必須透過其正常且經審查的啟用流程來接收相同的設定。

### 驗證獨立的工作複本 {#qualify-a-separate-working-copy}

請在每個簽出複本中使用專案鎖定的 Node 目標版本與 pnpm 版本來安裝相依套件。請維持 `verifyDepsBeforeRun: error`。將整個 `node_modules` 符號連結至另一個簽出複本，也會一併重複使用該複本的工作區狀態與連結；僅有相符的鎖定檔並不足以使其成為當前簽出複本的安裝環境。請改為共用套件管理器的[內容定址儲存區（content-addressable store）](https://pnpm.io/symlinked-node-modules-structure)。在全新的簽出複本上，請正常執行專案宣告的檢查：

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

當儲存區已包含所有必要套件時，請在安裝時使用 `--offline`。缺少套件即代表前置條件失敗。請完整保留鎖定檔、封存檔完整性檢查及允許的建置指令碼。直接執行底層測試二進位檔有助於診斷失敗原因，但並不能證明正常的套件管理器進入點已通過驗證。原生相依套件必須與選定的 Node、作業系統及架構相符。

工作複本檢查涵蓋該次執行期間存在的檔案。若要進行釋出，請提交預期的原始碼並使用既有的建置器。它會建立全新的複製品（clone）、從凍結的鎖定檔進行安裝，並記錄宣告的關卡（gate）與產物。對於隨附的（vendored）框架封存檔，請提供其完整的原始碼修訂版本及包含該版本的本機儲存庫；建置器會重現並驗證其位元組內容。重現過程會執行框架宣告的 `pnpm run build`（包含任何輔助產生／宣告步驟），並停用 Turbo 快取讀取，而不會以部分任務清單替代。在執行應用程式安裝或關卡前，結果必須與每個已提交封存檔的 SHA-512 相符。本機 Git 儲存庫即為支援的來源，無需進行推送（push）。

目前的 SDK 套件建置會從工作區鎖定檔解析編譯器。對於歷史版本的 SDK，請將該修訂版本所需的建置工具保留在隔離建置器的 `PATH` 中。如果其建置指令碼會呼叫 `npx`，請包含隨鎖定的 Node.js 發行版一同提供的 npm CLI。在驗證完整釋出版本之前，請先在相同的映像檔、相同的 `PATH` 與網路原則下執行套件宣告的建置。完整建置的收據（receipt）會標示出產生的產物。

隔離的控制器目錄可將驗證註冊資訊與輸出排除在執行中控制器的登錄檔之外。請為該次嘗試建立一個全新的目錄、讓其背景服務（daemon）保持停止狀態，並對這兩個指令使用相同的目錄：

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

請註冊包含 `omnitron.config.ts` 的目錄（該目錄可位於 monorepo 的巢狀結構中）。透過工作區 `package.json` 中的 `omnitron.release.gates` 或其既有的 `scripts/gates.mjs`（必須為鎖定提交中的一般 Git blob）來宣告關卡，兩者絕不可同時使用。選用的 `omnitron.release.gateTimeoutMinutes` 會將已宣告的 `omnitron.release.gates` 名稱對應至整數分鐘的期限（`1..1440`，預設為 `120` 分鐘，記錄於每個 `GateOutcome.timeoutMs` 中）。建置器會在安裝後以及**每個**關卡指令碼執行前，根據鎖定的 Git 提交驗證 `package.json` 的關卡名稱、逾時設定、`omnitronEsbuildRecovery` Git 輸入與指令碼主體，以及 `scripts/gates.mjs` 的存在與類型，使生命週期勾點（lifecycle hook）無法在簽出後竄改關卡原則。若兩者皆無，資訊清單（manifest）會記錄 `not-run`；產物本身並非測試通過的證據。`OMNITRON_HOME` 僅隔離控制器狀態，不會隔離測試資料庫、應用程式連接埠或外部服務。請為專案的檢查另外設定這些項目。

### 保留套件管理器的解析語意 {#keep-package-manager-resolution-semantics}

經檢查的發行版本會保留從其凍結鎖定檔安裝的正式環境相依性圖譜。建置重用會對生效的 pnpm 覆寫規則、其排列順序以及本機覆寫封存檔的內容計算雜湊。因此，含版本限定的檔案、別名、特定父套件選擇器以及相依性移除設定，都會在不轉換為其他套件管理器規則的情況下參與同一個建置識別資訊。變更相同路徑上的封存檔位元組會使重用失效；而在另一個暫存路徑上進行完全相同的簽出則不會。本機覆寫封存檔必須保留在選定的工作區內，並維持其已驗證的位元組。

可透過 npm 安裝的原始碼套件組合是另一種不同的輸出產物，其支援的覆寫格式較為受限。特別是 pnpm 的 `parent>child` 僅針對直接子套件，而 npm 的巢狀覆寫還會影響更深層的後代套件。Omnitron 會拒絕不支援的轉換，而不會擴大其影響範圍。含版本限定的本機封存檔同樣需要經檢查的發行版本路徑：

```bash
omnitron release build <project>
```

這會為選定的目標封裝已驗證的已安裝相依性圖譜，且不會放寬原始碼、鎖定檔、封存檔或執行時期的准入檢查。請參閱原生的 [pnpm 覆寫語意](https://pnpm.io/settings/dependency-resolution#overrides)與 [npm 套件組合覆寫語意](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)。

### 將儲存庫識別資訊與憑證分開保存 {#keep-repository-identity-separate-from-credentials}

儲存庫位址會在 CLI、Console 與匯出的清冊中成為公開的建置來源證明。請使用 Git 憑證協助程式（credential helper）或 SSH 代理程式（SSH agent）進行驗證。發行版本建置在複製（clone）或記錄這些位址之前，會拒絕包含 HTTP 使用者資訊、密碼、查詢參數或片段（fragment）的遠端 URL。一般的 SSH 使用者名稱與本機儲存庫路徑仍受支援。

現有不安全或格式錯誤的清冊會回報為**無效的清冊（invalid manifest）**，並附上安全的拒絕原因；系統不會將其呈現為未完成的建置。目錄會扣留其原始中繼資料，包括內嵌的產出者清冊。准入檢查會驗證相同的識別資訊，而不會變更其已固定的位元組。請還原已驗證的原始清冊，或使用不含憑證的遠端位址建立新的發行版本；編輯選定的清冊會使其摘要失效。

### 獨立的專案操作 {#independent-project-operations}

專案團隊可以從 CLI 或在 Console 中的**發行版本 → 建置（Releases → Build）**提交控制器建置。兩者都會提交至同一個 Netron 服務。回傳的工作 ID 會在各個用戶端之間識別該項工作。關閉用戶端後，該工作仍會留在控制器的監督下繼續執行。

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

執行 `omnitron --json release preflight` 可檢視已安裝的工具、建置插槽（build slots）以及發布支援情況。Console 建置對話框會讀取相同的能力資訊，並相容僅支援單一獨占建置器的舊版控制器。不同專案可以同時進行建置。重複的提交會遭到拒絕，並回傳現有的工作 ID；請使用該 ID 追蹤或取消工作。控制器預設最多同時啟動兩個建置工作，在單一 CPU 的建置器上則為一個。請在執行個體設定中設定 `releaseBuildConcurrency`，以配合 CPU、記憶體、磁碟與測試服務的容量。其餘專案會依提交順序排隊等候。取消排隊中的工作會在安裝或執行之前將其移除。每個執行中的工作都擁有獨立的原始碼目錄、日誌、程序群組與取消訊號。

排隊中與執行中的工作會顯示在專案的**發行版本（Releases）**檢視中。全域工作區則會顯示跨專案的進行中工作。操作員（Operators）可以取消單一工作；檢視者（Viewers）可以檢視其進度。環境變數覆寫需要管理員存取權限。工作歷史記錄會保留環境變數名稱，並省略其值。控制器重新啟動後，最終清冊會還原該結果。未完成的工作會被標記為已中斷，並可供檢視；請使用新的提交來重試。

#### 部署合格的發行版本 {#deploy-a-qualified-release}

請在與執行目標相符的機器上進行建置，包括 Node 可執行檔、ABI 與 libc。前景 `release build` 進入點支援在沒有運作中控制器的隔離 CI 建置器上執行。已設定的共用 S3 相容發行版本存放區會在建置器與控制器之間傳遞合格的發行版本。索引會在所有位元組都抵達後發布。目前的寫入器會以 SHA-256 定址每個負載（payload），並使用條件式 S3 PUT 提交格式 2（format 2）索引。在相同 ID 下持有不同建置的並行發布者無法覆寫勝出的負載；相同建置的並行量測結果則會與目前索引合併。讀取器在安裝發行版本前會先驗證每個負載與清冊。

在啟用格式 2 寫入之前，請先升級會向共用存放區發布或從中提取的控制器。目前的讀取器也接受格式 1（format 1）。未變更的舊版索引會維持在格式 1；更新其內容或執行修復則會發布已驗證的格式 2 快照。已安裝的應用程式會使用其本機選定的版本。S3 端點必須支援條件式 PUT 與強式（strong）ETag。

```bash
# On a controller running on the build target
omnitron --json release build example --for test --publish --detach
omnitron release job <job-id> --follow

# On the deployment controller
omnitron --json stack check-release example test <release-id>
omnitron --json stack prepare-release example test <release-id>
omnitron stack start example test --release <release-id>
omnitron stack progress example test
omnitron --json release status example
```

當控制器宣告已設定的目的地時，**發行版本 → 建置發行版本（Releases → Build a release）**會提供**將已驗證的建置發布至共用存放區（Publish verified build to shared store）**選項。兩個用戶端提交的是相同的工作。發布作業會在所有閘道通過且請求的產物建置完成後開始。最終收據會包含索引的 SHA-256。若控制器遺失了回覆，請檢視該工作並使用 `release push <id>` 來協調已完成的建置。隔離建置器仍可執行前景建置，並從已設定的機器使用 `release push` 發布其經檢查的目錄。

**發行版本 → 部署（Releases → Deploy）**與堆疊的發行版本對話框可接受目錄選取項目或確切的發行版本 ID。初始檢查為唯讀作業。**擷取並驗證（Fetch and verify）**會將遺失的發行版本傳輸至控制器目錄，並重複執行目標准入檢查。準備階段也會為本機堆疊暫存已安裝的封存檔。位於不同堆疊的操作員若請求同一個遺失的發行版本，將會共用該次下載。未完成的本機目錄會完整保留以供調查。明確執行的 `stack start --release` 本身即可從已設定的存放區擷取發行版本；自動恢復則會使用已安裝的選定版本。

在啟動期間，互動式 CLI 與 Console 會針對選定的專案、堆疊與發行版本顯示動態變化的節點與應用程式觀測狀態。對話框可在執行持續進行時開啟該堆疊。傳輸完成或進度摘要無法使用，皆不代表啟動已完成。部署完成後，請檢視啟動收據與應用程式就緒狀態。回復（Rollback）會透過相同的准入檢查與啟動操作使用先前的已驗證發行版本。當遷移會變更保存資料時，請檢查資料庫相容性並保留堆疊專屬的復原點。

建置插槽與部署租約保護不同的資源。在互不重疊的節點上，各專案會獨立部署。不可變部署（immutable deployments）在共用節點上最多會等待五分鐘，以等候已識別的寫入者完成。可在堆疊宣告中將 `settings.deploymentLeaseWaitSeconds` 設定為 0 到 1800；設為 0 會立即回報爭用。`stack progress` 與 Console 部署檢視會顯示被佔用的節點以及持有該租約的堆疊。等待期間會釋放其他已取得的節點。發生爭用後，在第一次變更之前會先執行新的准入檢查。未解決的遠端命令需要進行檢視。不可變部署必須讓所有目標節點皆可連線，才能取得其租約。

控制平面設計說明了共用主機的所有權邊界與失敗情境。[多專案部署稽核與設計](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### 檢視遷移來源證明 {#inspect-migration-provenance}

應用程式產物會在 `artifacts[].packageSource` 中記錄其所屬的 Git 套件。`migrations` 對應表會識別受追蹤的遷移檔案；`migrationPrograms` 則會識別明確宣告的進入點模組，包括檔名中未包含 `migrations` 的登錄檔（registries）。

每個已宣告的項目都會記錄原始碼路徑、Git blob 與 SHA-256，以及來自實際打包閉包（packed closure）的已編譯路徑與 SHA-256。建置器會使用與部署相同的資料庫所有權與堆疊覆寫設定。搭配 `--for <stack>` 時，會記錄該堆疊的宣告；未指定堆疊時，則會合併已設定的堆疊並拒絕相互衝突的繫結。它會驗證實體檔案與已提交的原始碼位元組，而不會執行應用程式或遷移程式碼。

程式來源證明並不能證明資料庫中已執行過哪些遷移，也不會盤點每一個匯入的原始碼檔案。新增遷移時登錄檔可能會隨之變更；其指紋獨立於不可變的遷移檔案對應表之外。共用的 Kysera 執行器仍負責將已套用的遷移主體與資料庫歷史記錄進行比對。匯入的應用程式會保留產出者的記錄。舊版產物中缺少記錄表示**未知（unknown）**，而空的遷移檔案對應表並不代表不存在遷移程式。

### 在不執行的情況下檢視封存檔 {#inspect-an-archive-without-running-it}

當工具需要離線檢視已編譯模組、原生二進位檔或靜態資產時，請使用公開的 `@omnitron-dev/omnitron/release-archive` 進入點：

```ts
import { inspectReleaseArtifact } from '@omnitron-dev/omnitron/release-archive';

const inspected = await inspectReleaseArtifact(releaseId, 'api', {
  files: [
    { path: 'dist/native/service' },
    { path: 'dist/native/asset.json', includeContents: true },
  ],
});
if (inspected.manifestSha256 !== trustedManifestSha256) {
  throw new Error('Release differs from the trusted selection');
}
```

請獨立於受檢視的存放區之外，從已審查的發行版本選取項目取得 `trustedManifestSha256`。結果會包含取用者（consumer）產物、其原始產出者與目標、已驗證的閉包，以及每個請求檔案的大小與 SHA-256。預設存放區可透過 `releasesRoot` 覆寫。

檢視作業會重用發行版本載入、受限解壓縮與完整閉包驗證機制。它接受與檢視機器不同的目標平台，且絕不會匯入應用程式碼、啟動擁有者或記錄安裝資訊。請求的檔案必須是實體的一般成員檔案。雜湊計算採用串流方式進行；`includeContents` 選項可選擇納入檔案內容，上限為每個檔案 4 MiB 及每次請求 16 MiB。除了啟動進入點之外，最多可請求 64 個檔案。無論成功或失敗，私密暫存複本都會被移除。現有完整樹狀結構驗證器的資源限制依然適用。

此檢查僅能證明內容相對於受信任清冊的完整性，並不代表具備部署權限、已通過發行閘道、保證應用程式行為或遷移安全性。沒有記錄已編譯啟動項、閉包或目標的舊版封存檔將遭到拒絕。共用載入器會驗證選定發行版本中的所有封存檔，因此若有同級產物遺失或損毀，同樣會拒絕檢視。

### 比對執行目標 {#match-the-execution-target}

經過檢查的應用程式封存檔包含其編譯後的程式碼、正式環境相依套件、已安裝的可選套件以及解析後的同層相依套件（peer dependencies）。請使用目標作業系統、架構、Node 執行檔與 libc 來建置它。`omnitron release show <release>` 與 **Releases → Built with** 會顯示該目標。較舊的資訊清單會顯示 *Target not recorded*。JSON 輸出亦包含 Node 執行檔的摘要值。

應用程式擁有其完整的 SDK 與啟動轉接器（bootstrap adapter）。本機與遠端安裝都會保留相同的封存相依性圖譜：套件位元組、同層相依套件、可選相依套件與模組識別皆維持建置時所准入的狀態。獨立更新的擁有者（owner）會提供處理程序監管與確切的 Node 執行檔；它不會取代應用程式的 Titan 或 Omnitron 套件。應用程式 SDK 提交與擁有者提交為各自獨立的識別，兩者可以不同。

這兩條路徑皆採用相同的有限制封存檔解壓縮與閉包驗證。在執行之前，它們會驗證封存檔摘要與大小、編譯後的啟動進入點、私有套件圖譜、完整承載內容、目標環境以及允許的 Node 選項。經檢查的傳遞會在離線狀態下執行，不會安裝相依套件或重新繫結圖譜。若發生不符，該操作將會被拒絕並回報原因；請針對所需的目標重建，或修復宣告的輸入，而非直接修改已安裝的封存檔。

遠端准入與經檢查的傳遞皆使用相同的已驗證原生擁有者探測器（probe）。它會驗證已註冊的監管程式、運作中的處理程序、密封的執行時期以及私有的 Netron 常駐執行協定 1。該探測器會使用擁有者實際的 Node 執行檔來量測目標環境，且獨立於控制器與 SSH 登入 Shell 之外。准入檢查會將每個產出物的建置來源（producer）與平台、架構、Node 版本、原生 ABI、執行檔 SHA-256 及 libc 進行比對。相同的框架提交無法替代這項證據；不同的框架提交是允許的。

接收端後端會從其經過認證的執行時期提供解壓縮器；擁有者則提供執行繫結。在傳遞、註冊與啟動之前，系統會檢查擁有者 ID、PID 與控制器紀元（epoch）。未知的協定、耦合的常駐程式或已變更的授權都會使操作遭到拒絕。這些檢查保留了既有的角色與接收端隔離（fencing）要求；它們並非跨節點的交易。較舊的擁有者可以執行其應用程式自身相容的 SDK，而無需宣告支援較新的啟動收據功能。

選用的 `NODE_OPTIONS=--max-old-space-size=<MiB>` 設定必須與封存檔中記錄的值相符。額外的模組路徑、載入器與預載項目（preloads）無法通過認證。版本啟動驗證會以有限批次檢查 Git 樹狀結構，凍結應用程式驗證會在單次掃描中計算 `treeSha256`（而傳統啟動會略過冗餘的預先內省驗證），且在啟動後，擁有者會驗證應用程式進入點、執行時期以及已安裝的檔案樹。啟動收據能讓 CLI 與 Console 區分傳遞歷史紀錄與處理程序實際正在執行的版本。

### 在遺失回應後解讀遠端啟動狀態 {#remote-start-evidence}

連線中斷會留下兩個獨立的問題：接收節點是否已啟動應用程式？控制器能否確認目前正在執行哪個版本？在重複執行啟動之前，請先檢查接收端的啟動收據、線上應用程式數量以及應用程式健康狀態。

在遺失 SSH 回應後，控制器可以讀取接收端的作用域診斷資訊。它能區分待處理結果、逾時、常駐程式連線遺失與設定變更。部分啟動可能包含線上應用程式的數量。原始 CLI 輸出則會保留在接收節點上。

當唯一尚未完成的檢查僅為首次 Docker 健康探測時，佈建程序最多可等待兩分鐘。在安裝應用程式之前，它會先檢查相同的容器識別與完整的佈建結果。

### 固定本機堆疊版本 {#pin-a-local-stack}

本機堆疊可以將其應用程式碼與開發者簽出目錄分開存放。其選定的版本會識別未來啟動時所使用的封存檔與資訊清單。已註冊專案的設定仍會提供其工作目錄、環境、資料位置與基礎架構。從未選定過版本的堆疊會繼續從其工作樹（working tree）啟動。

准入檢查會將設定的原始碼輸入與版本提交進行比對。相對匯入可能會存取同一儲存庫中任何位置的同層設定或共用檔案；這些檔案以及隨附的設定目錄都會參與檢查。被使用的符號連結及其解析後的目標也會同時參與：僅變更連結本身無法在目前位元組相同的情況下悄悄選擇另一個設定。每個被使用的連結都必須受到追蹤，包括目錄路徑中的連結；其解析後的目標必須留在同一儲存庫內，且不能是被忽略的原始碼輸入。相同的規則也適用於隨附設定檔所使用的連結。未受追蹤或逸出儲存庫的連結、被忽略的目標、匯入儲存庫外部的程式碼，以及位於沒有自身已驗證繫結的 Git 子模組內的原始碼，皆會遭到拒絕准入。

輸入清查錯誤會立即停止準備作業，而不會悄悄縮減受檢查的檔案集合。一般的被忽略執行時期檔案（例如由設定明確讀取的本機端機密資訊）仍作為執行時期輸入，其位元組不會與版本提交進行比對驗證。此例外不會讓被忽略的匯入程式碼或已使用符號連結的被忽略目標獲得准入。原始碼收據並不會認證受信任設定程式碼所能讀取的每一個外部檔案或服務。

1. 針對本機執行目標建置專案版本。每個應用程式都需要已打包的進入點與完整的正式環境相依性圖譜。啟動（bootstrap）應用程式必須自行解析相容的 Titan 與 Omnitron 轉接器。預設的打包啟動檔為 `dist/bootstrap.js`。設定應用程式的 `releaseEntry` 即可在套件內選擇不同的編譯後 JavaScript 檔案。
2. 執行 `omnitron --json stack prepare-release <project> <stack> <release>`。準備階段會驗證封存檔並將其暫存於私有目錄中。此步驟可在堆疊仍在處理流量時執行。成功的準備作業可能會回報 `prepared: true`、`ok: false`、`state: "requires-stop"`，表示檔案已就緒，但作用中的應用程式仍在使用先前的程式碼。對於獨立擁有的本機堆疊，`declarations: "refresh-required"` 表示控制器需要先取得此特定候選版本的宣告，才能審查保留狀態。管理員可在目前部署提供服務期間執行 `omnitron topology refresh <project> <stack> --release <release>`。請檢查是否有任何個別應用程式的擷取失敗。接著再次檢查准入狀態，並執行 `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`，以便在排程停止之前審查實際資源。需要停止的配置（placement）仍會回報該狀態。
3. 從 `omnitron --json stack status <project> <stack>` 記錄目前的選定項目，並協調應用程式維護時段。若要讓資料庫與其他堆疊容器持續運作，請先審查 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`，接著使用 `--review <digest>` 執行相同模式。這將會停止應用程式、停用自動恢復，並保留基礎架構擁有權與選定的版本。在繼續之前，請確認每一份停止收據。僅在已審查的計畫包含移除容器時，才可省略 `--keep-infrastructure`。請保留先前的版本或工作樹以供復原使用。
4. 執行 `omnitron stack start <project> <stack> --release <release>`。驗證應用程式就緒狀態與各來源專屬的健康檢查。後續的一般啟動（包含控制器復原）皆會選擇相同的資訊清單。重新載入專案時會保留實體版本進入點。

控制器會將選定的 ID 與資訊清單 SHA-256 儲存於 SQLite 中。當應用程式定義變更時，擁有者會讓應用程式維持隔離狀態。如果擁有者在切換期間遺失確認訊息，請先檢查堆疊狀態，再發出明確的啟動指令以完成操作。版本內容若遭變更或遺失，將會阻擋啟動。

在測試控制器當機復原之前，請先確認新世代的 `execution.recovery.status` 為 `ready`。停止或啟動應用程式會使先前的憑證失效。若在下一個憑證產生前發生當機，常駐擁有者會繼續為其應用程式提供服務，而監管程式則會等待協調（reconciliation）。請參閱[後端當機後的復原](./backend-handoff.md#recovery-after-a-backend-crash)。

若要復原回上一版本，請確認受影響的應用程式均已停止，並使用先前的版本 ID 執行相同的啟動指令。如果原始來源為工作樹，請使用 `omnitron stack start <project> <stack> --working-tree`。此選擇會影響後續的重新啟動。在停機期間發生的資料庫遷移、外部寫入與事件都需要各自獨立的相容性與復原計畫。程式碼復原並不會還原這些資料。

固定本機版本需要在 macOS 或 Linux 上連線至獨立的執行擁有者，並具備建置時記錄的 Node 執行檔摘要。由另一個控制器擁有的配置（allocation）會從該控制器取得其版本。提供可變工作樹靜態目錄的本機閘道無法使用此版本選擇機制。依賴封存檔外部指令碼或符號連結的應用程式，必須先打包該相依項目才能進行版本固定。

### 變更本機堆疊的應用程式 {#changing-a-local-stacks-applications}

當本機堆疊新增或移除應用程式時，請使用相同的版本準備、經審查的停止與明確啟動流程。未固定版本的開發堆疊會針對其已註冊的設定採用相同的擁有者合約。擁有者必須宣告 `stoppedStackReconciliation@1`。CLI 的 `stack prepare-release` 與 Console 的版本准入頁面會顯示哪些保留的註冊項目將會被汰除。較舊的擁有者在選定的版本變更之前，會回報所需的擁有者升級提示。

1. 保留先前的設定、版本與資料復原計畫。準備新的設定與版本，包含任何匯入應用程式的完整建置來源封存檔。僅憑共用背景工作（worker）的指令碼雜湊值並無法固定其所匯入的 SDK。
2. 審查並完成**整個舊堆疊**的停止操作。其保留清冊包含已從目標設定中移除的應用程式。當資料庫與其他容器必須保留時，請使用 `--keep-infrastructure`。
3. 明確啟動新版本。擁有者會驗證確切的已停止世代、釋放過時的原始碼監看器、更新保留的定義，並汰除目標圖譜之外的註冊項目。接著它會准入依相依性順序進行的正常啟動。日誌、產出物與基礎架構皆會予以保留。
4. 驗證每個應用程式實際觀測到的版本與健康狀態。在控制器中斷之後，請檢查實際的擁有者狀態並明確重試選定的啟動操作。冷復原會讀取相同的 SQLite 選定紀錄。開機啟動與自動恢復絕不會自行移除保留的應用程式。

若要復原，請停止目前的堆疊、還原先前的設定，並明確選擇先前的版本。先前已汰除的註冊項目將會從那些原始的密封產出物重新建立。過時的計畫、未確認的處理程序結束、未完成的操作或失敗的持久性寫入皆會阻擋此轉換；不會被視為成功移除。

對於在宣告支援 `stoppedStackReconciliation` 的接收端上進行可逆的單一應用程式擴展，`omnitron stack check-release` 與 `omnitron stack start` 支援 `--infrastructure preserve --add-application <name>`（適用於沒有啟動相依性或遷移作業的單一獨立應用程式）以及搭配 `--deployment-review` 使用的 `--return-expansion <digest>` 以乾淨地回復原狀。

如此一來，獨立的開發堆疊即可提供 HMR，同時共用服務堆疊仍可維持其密封的建置來源圖譜。拆分既有的混合堆疊仍然需要對屬於該舊堆疊的所有應用程式執行一次經審查的停止操作。這並不提供針對個別應用程式的持久性公開停止或來源選擇功能，也無法在不審查其所影響的共用服務之情況下讓整個堆疊的切換變得安全。

### 開發模式與已選取的釋出版本 {#development-mode-and-a-selected-release}

本機堆疊可以執行其已註冊的工作樹，或已選取的釋出版本。本機主機、作為 `cwd` 使用的專案檢出目錄，以及 `watch: true`，並不代表正在執行的程式碼來自該檢出目錄。請檢查每個應用程式所觀測到的釋出身分與進入點。封裝後的靜態網頁伺服器不會執行 Vite 或提供 HMR；編輯檢出目錄無法更新該伺服器。

目前的持久化選取設定套用於**整個堆疊**。`stack start --working-tree` 會變更該堆疊所有應用程式後續的啟動方式，且需要先對該堆疊執行經審核的停止作業。`project reread` 會保留已選取的釋出版本。目前尚未提供可持久保存的單一應用程式層級工作樹與釋出程式碼切換機制。切勿私自替換已安裝的負載或重新定義擁有者項目來模擬此切換：這麼做會繞過選取機制，且可能在復原時遺失。

可靠的單一應用程式層級轉換，需要在啟動、重新讀取與診斷流程中使用相同的持久化來源選取設定，並搭配限定於所選應用程式的擁有者轉換。它必須保留其他程序的身分、在控制器中斷後依然有效，並保留先前的來源以便回滾。在該契約尚未實作並通過驗證前，不得為了修復前端問題而將包含共用科學運算或正式環境服務的堆疊切換為開發模式。

### 使用來自其他專案的應用程式 {#use-an-application-from-another-project}

取用端（consumer）可以釘選來自獨立建置之產出端（producer）釋出版本中的單一應用程式。該產出端釋出版本必須已存在於控制器釋出存放區中。請使用 `omnitron --json release show <release-id>` 取得其 ID 與精確的 `manifestSha256`；Console 亦會在 **Releases → Built with → Manifest SHA-256** 下顯示相同的摘要。將這兩個值記錄在取用端組態中：

```ts
{
  name: 'collector',
  releaseFrom: {
    release: producerReleaseId,
    manifestSha256: producerManifestSha256,
    app: 'feed',
  },
  env: { CAPTURE_MODE: 'continuous' },
}
```

透過一般的 `omnitron release build` 指令建置取用端。此指令會檢查產出端閘道、封存檔大小與摘要、凍結進入點、套件來源以及執行目標。缺少這些記錄的舊封存檔將無法匯入。取用端別名僅會變更其堆疊中的應用程式名稱，不會重新建置封存檔或替換產出端的 SDK。取用端會完整攜帶產出端資訊清單位元組與其封存檔，因此即使獨立的產出端釋出版本之後從存放區移除，取用端仍能維持自足運作。巢狀匯入會保留每一個產出端參照及其獨立的閘道結果。

在 **Releases → Artifacts** 中展開應用程式的來源，即可檢視其產出端儲存庫與提交（commit）、SDK 提交、目標平台及資訊清單鏈。CLI 文字與 JSON 輸出皆會顯示相同的個別應用程式來源資訊。取用端頂層的來源欄位仍描述其自身的建置。這些屬於已記錄的建置輸入；目前的啟動觀測結果則保留於 **Deployment state**。

已匯入的應用程式目前使用經驗證的**本機**釋出版本安裝。請依上述方式準備並選取取用端釋出版本。產出端的 Node 執行檔、ABI 與平台必須與本機執行擁有者相符，且其自身的配接器與相依套件必須保留在封存檔內。其預設工作目錄為已安裝的套件目錄。明確指定的 `cwd` 可指向外部可變資料，但不得從開發檢出目錄重新引入執行時期程式碼或相依套件。`releaseFrom` 項目亦不得同時覆寫 `bootstrap`、`script`、`releaseEntry`、`releaseRoot` 或啟用監看器。

準備階段會驗證程式碼，而不會執行產出端的啟動引導程式（bootstrap）。在透過正常應用程式生命週期取得其宣告之前，前置條件與拓撲細節仍屬未知；未解析的匯入將會明確回報。替換已選取的釋出版本時，遷移檢查會比對實際的產出端套件與其現有的遷移檔案。若缺少先前的來源追溯資訊或已套用的遷移有所變更，更新將會被阻擋。

在進行佈建或註冊變更之前，系統會拒絕遠端部署已匯入的應用程式。遠端部署需要由產出端擷取的部署宣告與相容的遠端擁有者；本機匯入並不具備這些能力。較舊的本機擁有者可能會執行經驗證的套件，但不回報啟動收據。已選取的釋出版本與經檢查的檔案仍是有用的佐證，但兩者都不會被視為已確認的目前程序身分。

### 在本機 Docker 服務中掛載釋出產物 {#mount-a-release-artifact-in-a-local-docker-service}

當閘道器等服務需要使用應用程式產物中所附帶的檔案時，請使用 `infrastructure.artifactVolumes`。例如，閘道器可以提供名為 `web` 之已釘選應用程式的 `dist/public` 目錄：

```ts
infrastructure: {
  services: {
    gateway: { ports: {}, env: {}, docker: { image: gatewayImage } },
  },
  artifactVolumes: {
    website: { service: 'gateway', app: 'web', directory: 'dist/public', target: '/srv/site' },
  },
}
```

在 `apps` 中宣告 `web`。當由閘道器提供其檔案且堆疊不應啟動 web 程序時，請設定 `enabled: false`。釋出建置器會包含所參照的產物、檢查掛載宣告並記錄任何已宣告的遷移程式。建置第一個取用端釋出版本時，不需要正在執行的堆疊或既有的取用端安裝。

在啟動堆疊之前，請先準備並選取取用端釋出版本。Omnitron 會驗證已安裝的負載，並將其目錄以唯讀方式掛載至 `target`。CLI 與 Console 中的堆疊診斷會列出仍在等待選取的應用程式、服務與目標路徑。拓撲圖可在產物尚未安裝前即顯示已宣告的服務。

### 讀取正在執行之應用程式的來源 {#read-the-executing-applications-origin}

已封裝的應用程式可以使用公開的 `@omnitron-dev/omnitron/runtime` 進入點，將其持久化輸出與啟動時所准入的位元組關聯起來。正常的 Omnitron 啟動引導會在急切提供者（eager providers）初始化之前，透過 Titan 相依性注入提供 `RUNTIME_CONTEXT`。這不會讓 Titan 本身增加對 Omnitron 的相依性。

`InstalledRuntimeContext` 具有兩種明確狀態：

| 狀態 | 意義 | 應用程式行為 |
| --- | --- | --- |
| `verified` | 已編譯的進入點、已安裝的負載、SDK 繫結、Node 執行檔與允許的選項皆符合私密安裝收據。 | 將產出端與取用端身分連同新輸出一起記錄。 |
| `unavailable` | 開發環境或舊版安裝沒有相容的來源契約。 | 回報未知來源追溯資訊，或拒絕需要此資訊的操作。 |

格式錯誤的中繼資料、已變更的負載或不相符的執行時期，皆會擲出 `RuntimeOriginVerificationError`。這些失敗絕不會降級為 `unavailable` 上下文。經驗證的啟動引導子程序必須從同一個經檢查的安裝位置載入已編譯模組。工作樹開發模式則保留其一般載入路徑。

經驗證的上下文包含 `producer`（`ArtifactIdentity`）、`consumer`、`entry`、`payloadSha256`、`executableSha256` 與 `observedAt`。已匯入的產物會保留原始產出端的釋出版本、資訊清單、封存檔、專案提交與 SDK 提交。取用端則分別記錄已選取的釋出版本與應用程式別名。本機準備與遠端收據產生皆使用相同的來源對應。當相容的擁有者驗證取用端繫結時，CLI 與 Console 會將其應用程式分組於該已選取的釋出版本之下，並在展開的佐證資訊中保留每個原始產出端。因此，同一個取用端釋出版本內的不同產出端不會被誤判為衝突的部署。缺失或格式錯誤的取用端佐證絕不會成為已確認的選取狀態；舊版啟動收據仍保留其原本意義。
遠端匯入仍受限於前述的部署限制。

`ownerAttestation` 明確為 `null`：啟動時的負載驗證並非程序擁有者啟動收據，也不是對執行中記憶體的持續驗證。較舊的擁有者可能會在未回報啟動身分的情況下執行應用程式。應用程式 SDK 無法新增擁有者不支援的能力。

對於獨立的已編譯腳本，請在開始工作前呼叫 `verifyInstalledRuntime(new URL(import.meta.url))`。這會驗證實際的腳本進入點；環境變數、原始碼檢出目錄的 Git HEAD 與套件版本皆無法替代此驗證。瀏覽器 DTO 可以使用來自 `@omnitron-dev/omnitron/runtime/identity` 的 `ArtifactIdentity`、`assertArtifactIdentity` 與 `parseArtifactIdentity`，而無須匯入檔案系統或程序 API。解析僅會驗證六個身分欄位，不會准入產物或證明呼叫端提供了真實的中繼資料。

對於資料收集器，請在開啟外部串流之前先使用此上下文提交擷取工作階段（ingestion session），並在下游處理過程中保留該工作階段身分。切勿將歷史資料列或其他產出端的訊息重新標記為目前彙總器的執行時期。對於缺失的歷史佐證應明確保持其未提供狀態。

### 封裝專案專屬的釋出版本 {#package-a-project-specific-release}

當專案需要加入自己的簽章資訊清單或原生產物時，請使用無介面（headless）的 `@omnitron-dev/omnitron/release-archive` 進入點。將核准的檔案填入全新的暫存目錄（staging directory），接著在加入您的資訊清單前產生雜湊值。

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` 會拒絕符號連結（symlink）。封存檔寫入器亦支援用於相依關係圖的內部相對連結、會對項目進行排序、保留可執行權限位元並移除檔案系統時間戳記。當兩個建置器同時完成時，獨佔建立機制會保護既有的釋出版本。

## 建置與檢查 {#build-and-inspect}

註冊專案並提交其 `pnpm-lock.yaml`。所選定的專案提交會決定控制器如何取得框架。

- **套件登錄庫。** 在工作區匯入端中宣告 `@omnitron-dev/omnitron`。控制器會解析專案的登錄庫組態，依據鎖定檔案的 SHA-512 摘要檢查原始封存檔，驗證其共同的來源提交，並檢查已安裝的套件檔案。不需要在旁放置 Omnitron 簽出複本。封存檔必須包含完整的 `gitHead`；缺乏該證據的較舊套件無法確立其框架提交。登錄庫憑證屬於套件管理程式組態，而非發行資訊清單。
- **已提交的框架封存檔。** 工作區可以在 Git 中釘選本機框架 tarball 檔案。請使用 `--omni-commit <sha>` 提供確切的來源提交。發行建置器會從所選來源獨立建置該提交，將套件內容與封存檔進行比較，檢查其鎖定檔案的 SHA-512 摘要，並驗證已安裝的套件檔案。不強制要求任何託管服務提供者或分支名稱。僅憑取用端專案所撰寫的資訊清單，無法自行確立套件來源。
- **連結簽出複本。** 進行框架開發時，請將工作區連結指向單一 Omnitron 簽出複本。控制器會從其乾淨的複製本建置已連結的套件。混用已連結與來自登錄庫的框架套件會導致建置失敗。

### 讀取建置結果 {#read-the-build-result}

保留的資訊清單代表封裝已完成，但並不代表該發行版本已通過所有檢查。CLI 與 Console 會解讀相同的閘門與構件紀錄結果。`release build` 僅在每項已記錄的檢查都通過且沒有構件失敗時才會以 **0** 結束；若有檢查或構件失敗則回傳 **1**；若缺乏檢查或檢查未完成（包含 `--skip-gates`、逾時與遭中止的檢查）則回傳 **2**。失敗的優先順序高於未完成的檢查。訊號與較早期的建置例外狀況則維持其一般的非零結束代碼。

Console 會將未成功的建置標記為失敗，顯示具體的閘門或構件原因，並保留其發行 ID、資訊清單、日誌與個別結果以供診斷。成功的建置檢查並不會授權部署：在選取發行版本時，仍會執行目的地、來源、執行時期、角色與生命週期准入檢查。

### 選擇 SDK 來源 {#choose-an-sdk-source}

存放庫位置與信任機制屬於不同的考量。Omnitron 使用 Git 而非託管服務提供者的 API 來檢查原始碼歷史紀錄。GitHub、GitLab、私人伺服器、鏡像站與本機存放庫皆採用相同的合約。官方套件的存放庫只是其中繼資料所提供的預設值，而非平台強制要求。

將專案預設值連同其現有的發行閘門一併保留在工作區的 `package.json` 中：

```json
{
  "omnitron": {
    "framework": {
      "repository": "ssh://git@forge.example/platform/omni.git",
      "ref": "refs/heads/stable"
    },
    "release": {
      "gates": ["typecheck", "test"]
    }
  }
}
```

`repository` 會選取實際的 SDK 來源。`ref` 為選填：完整的 `refs/heads/...` 會要求確切提交必須屬於該分支；完整的 `refs/tags/...` 則要求其符合該標籤。省略此欄位並不代表預設為 `main`。組態會從所選的專案提交中讀取。來源選取依固定順序進行：建置覆寫、已提交的 `omnitron.framework`，最後才是已鎖定框架套件的存放庫中繼資料。沒有存放庫中繼資料的舊版套件會使用建置器套件所宣告的存放庫。連結開發模式會使用其連結簽出複本，除非明確選取了其他來源。無效的明確組態會直接失敗，而不會靜默改選其他來源。

針對單次建置進行明確覆寫即可取代上述選取結果：

透過 Console 或 RPC 選取其他 SDK 存放庫，或提供任何非空的環境覆寫時，在建置開始前都必須具備目前有效的管理員工作階段與持久化的稽核意圖。Git、套件管理程式或直譯器的來源指令碼與環境設定，都能夠以控制器作業系統使用者的身分執行程式碼。稽核只會記錄環境變數名稱，絕不會記錄其值。空的環境物件不構成覆寫。操作人員仍可使用已提交的來源設定與現有的控制器環境來建置已註冊的專案。本機 CLI 會以呼叫端作業系統使用者的現有權限運作；環境驗證依然適用。

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

整合服務與瀏覽器表單可使用來自 `@omnitron-dev/omnitron/release-source` 的純函式 `parseFrameworkSource` 來驗證相同的請求。它會回傳 `FrameworkSource` 合約，並拒絕未知欄位、模稜兩可的參照與憑證；它不會擷取程式碼或授予建置權限。

Console 的建置對話方塊在 **SDK source** 下方提供了相同的選項。一般建置不需要填寫額外欄位。CLI 與 Console 會在建置進度中回報所選的存放庫、參照與確切提交。覆寫設定會連同建置請求一併記錄，而產生的資訊清單也會保留已解析的存放庫、確切提交以及任何必要的參照。若目前不具管理員權限，或較舊的控制器未回報支援此功能，Console 會停用覆寫選項；這些控制器會維持先前的來源選取行為。
憑證必須保留在 Git 的 SSH 代理程式或憑證協助程式中；包含密碼或 HTTP 權杖的 URL 會在記錄請求之前遭到拒絕。

登錄庫下載會使用 pnpm 本身的組態、驗證機制與 HTTP 用戶端。乾淨的所選工作區會提供 `pnpm-workspace.yaml` 與 `.npmrc`；使用者組態則提供憑證，包括僅限使用者的 `tokenHelper` 命令。Scope 登錄庫、TLS 與 Proxy 選項皆遵循與凍結安裝相同的優先順序。下載驗證絕不會執行套件生命週期或 `.pnpmfile` 勾點。原始壓縮位元組必須先符合已提交的 SHA-512 雜湊值，其內容才能用於確立套件身分。

請在未設定 Git 存放庫或物件重新導向（例如 `GIT_DIR` 或 `GIT_OBJECT_DIRECTORY`）的一般環境中執行控制器。來源驗證會拒絕這類覆寫，因為它們可能會改變實際受檢的存放庫。發行執行器會繼承周邊環境變數鍵值。若內部登錄庫請求需要移除某個鍵值，該請求會在啟動工作程序前遭到拒絕；部分環境不會被視為隔離的處理程序環境。Git 憑證協助程式與 SSH 組態仍可正常使用。

### 從本機來源建置 {#build-from-local-sources}

已註冊專案的本機 Git 簽出複本會提供其所選的提交；複製這些本機輸入時，不需要有可連線的專案託管服務。當 SDK 存放庫的提交僅存在於建置機器上時，請明確使用本機 SDK 存放庫：

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

建置器仍會建立乾淨的複製本、執行凍結安裝與已宣告的閘門，並驗證封存檔內容。系統仍需要已備妥的相依套件或可存取的登錄庫；選擇本機 Git 並不會讓缺少的套件憑空出現。若要進行完全離線的建置，請先備妥這些相依套件及任何閘門測試夾具。

來源發佈狀態屬於建置時期的獨立觀察結果。本機存放庫即使尚未發佈至遠端，仍可作為有效的建置輸入。網路失敗或無法取得祖先紀錄會標記為**未驗證（unverified）**，而非提交尚未發佈的證據。僅憑快取的遠端追蹤分支並不足以確立發佈狀態。堆疊的 `release.requireOnRemote` 原則會決定部署時是否必須確認該提交已發佈至遠端。省略此設定或設為 `false` 時，遠端發佈並非先決條件，但發行版本仍必須滿足所有其他需求。若明確設為 `true`，則一律強制執行（包含已匯入的產生端）。來源覆寫不會跳過閘門、總和檢查碼驗證或該原則。這些狀態絕不代表應用程式目前的執行位置。離線使用同樣要求所選的來源、相依套件與已宣告的閘門均須存在於該環境中。

在 Console 中的 **Releases → Built with** 以及 CLI 命令 `omnitron release show` 會標示框架來源與套件數量。在 CLI 上使用 `--json` 可檢視已記錄的 npm 版本與完整性摘要。在遠端堆疊上，來自登錄庫的發行版本需要經過驗證的執行擁有者與相容的 Node 目標環境。其應用程式 SDK 仍維持產生端所標定的確切封裝相依圖；它不需要與執行擁有者共用相同的 SDK 提交。單獨升級後端時，可能會讓較舊的執行擁有者繼續負責管理應用程式。

發行准入會透過與安裝流程相同的已註冊 SSH 憑證、主機驗證與私人 Netron 端點來取得原生證據。它不會從公開的守護程式版本推斷相容性，也不會要求應用程式必須使用控制器的 SDK。目前的遠端受管擁有者探測支援 Linux systemd 安裝；本機安裝則會驗證本機主機上的常駐擁有者與原生可執行檔。擁有者或控制器授權變更都會使該證明失效。在任何移轉或應用程式重新啟動之前，若遇到無法使用的擁有者、不完整的目標環境或耦合的守護程式，系統都會直接拒絕。請修復指定的狀況並重新執行發行檢查；僅更改建置戳記並無法確立相容性。

釘選 `--project-commit` 即可重現建置。對於連結來源，`--omni-commit` 用於選取修訂版本；對於登錄庫套件，它則會檢查其封存檔中已釘選的確切提交。

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` 會包含針對該堆疊閘道器環境的靜態套件組合。部署會保留執行中與已停止之閘道器所掛載的建置目錄，包括直接掛載某個建置的較舊閘道器。遺失的 `current-<project>-<stack>` 連結不會指向其他建置：原始掛載仍會受到保護，不會被保留期限清理作業移除。當較新的建置發佈時，現有的瀏覽器分頁仍可繼續存取其具備內容雜湊的資源。

`--keep-source` 會在建置成功後保留建置複製本。`--skip-gates` 會將閘門記錄為未執行；它不會產生適用於需要該等閘門之堆疊的已驗證發行版本。

若要將工作區現有的檢查作為發行閘門執行，請在工作區的 `package.json` 中宣告其指令碼名稱。例如，當兩個指令碼皆存在時，可設定 `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`。每個指令碼會依序透過 `pnpm run` 執行，並套用個別閘門的期限（`1..1440` 的整數分鐘數；未列出的閘門預設為 `120` 分鐘，且每個 `GateOutcome` 都會記錄 `timeoutMs`）。未知的閘門名稱或超出範圍的逾時設定會導致預覽與建置雙雙失敗，而且建置器在執行每個閘門之前都會重新驗證 Git 所釘選的閘門原則與指令碼主體。失敗或遭中斷的指令碼會使後續所有閘門標記為 `not-run`。每個工作區僅能使用一種閘門定義。同時提供此清單（或 `gateTimeoutMinutes`）與 `scripts/gates.mjs` 的專案將無法通過驗證。

部署前請先檢視閘門結果與構件清單。資訊清單描述建置了什麼內容；守護程式的稽核軌跡則描述堆疊採用了哪個發行版本。

## 了解已建置與正在執行的內容 {#understand-what-is-built-and-what-is-running}

一個專案擁有多個堆疊。發行版本是一個已儲存的建置成果，可部署至多個堆疊；建置或下載它並不會啟動任何應用程式。請將以下觀察項目分開看待：

| 證據 | 所確立的事實 |
| --- | --- |
| 發行清單 | 原始碼提交、建置閘門與已封裝成品 |
| 目前堆疊清冊 | 觀察到的行程狀態、應用程式數量與節點可達性 |
| 最後記錄的部署 | 該堆疊最新的 `stack.start` 稽核記錄 |
| 證明 | 探針在何時、於哪個堆疊上量測了什麼 |
| Git 發佈快照 | 建置時期所記錄的原始碼發佈結果；新建置會查詢宣告的 origin |

在 Console 中選取專案並開啟 **Releases**。**Deployment state** 會列出其堆疊、配置位置、執行中／已設定的應用程式數量以及最後記錄的部署。發行版本與堆疊的詳細資料頁面也會顯示相同檢視，並透過堆疊與發行版本連結串聯這些檢視。成品清單計算的是控制器上符合所選專案篩選條件的儲存項目，而非使用中部署的數量。**High host load** 記錄的是檢查完成時建置主機的五分鐘平均負載高於其 CPU 核心數；閘門結果仍維持分開計算。

舉例來說，`dev: stopped, Apps 0/6` 與 `test: running, Apps 6/6` 描述了兩個已設定的堆疊，其中只有遠端堆疊正在執行。`test` 旁顯示的歷史發行版本，並不能證明經過後續更新後這些行程仍在使用該建置。已更新的擁有者會回報已驗證的啟動收據：發行版本 ID、原始清單 SHA-256、成品 SHA-256、啟動 ID 與驗證時間會隨每筆行程觀察一併傳遞。只有在每個觀察到的執行中應用程式都具備完整且一致的啟動證據時，Console 才會顯示 **Launch release verified**。缺少的同儕節點、舊版擁有者、相互衝突的清單以及混合發行版本都會明確呈現。收據識別的是啟動時准許載入的成品；它不會持續檢查已載入記憶體中的程式碼。切勿從最後一筆稽核記錄、目錄名稱或建置快取標記來推斷啟動身分。無法連線的節點或失敗的清冊請求會保持為未知狀態，而非已停止或空無一物。啟動收據信任節點、其行程擁有者與本機檔案系統；它們並非用於防範已遭入侵的主機或具備相同作業系統使用者權限之其他行程的已簽章遠端證明。

擁有者也會獨立於收據的 `launchId` 之外，回報應用程式目前的 `generation`。當擁有者提供世代資訊時，共用讀取器會要求兩者相符。這涵蓋了執行緒背景工作行程、行程集區，以及沒有單一主 PID 的純背景工作應用程式；`pid: null` 並不代表此類應用程式已停止。子行程的替換會使目前的收據失效。對於已安裝的應用程式，自動替換在衍生新行程前會重複執行原始可執行檔與載入器環境驗證。一旦成員組成穩定下來，擁有者會再次檢查已安裝的發行版本，並僅確認在整個檢查期間確切觀察到的運作中監督器子行程與集區背景工作行程。變更的檔案、失敗的准許檢查、遺失的背景工作行程或並行停止，都會將原因明確標記為 **unreported**。因此，正常的背景工作行程回收可以在不重新啟動整個應用程式的情況下重新取得已驗證收據。部分完成的規模調整可以確認實際成員；就緒狀態與要求的背景工作行程數量則仍為各自獨立的觀察項目。

過時或格式錯誤的世代資訊無法靠正整數 PID 來挽救。不具備世代資訊的舊版擁有者會保留其以 PID 為基礎的讀取方式；沒有主 PID 的應用程式則會維持 **unreported**，直到已更新的擁有者能觀察其啟動為止。單純更新後端並無法憑空產生這份缺失的證據。對於分散式堆疊，每個實體複本都帶有各自的世代與收據；彙總列絕不會取代無法使用的複本。

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

這個唯讀指令採用與 Console 相同的模型。結束代碼 `0` 表示可用的觀察資料足以解析報告；`2` 表示證據不完整，包括未回報的目前發行版本或無法取得的歷史記錄／清冊；`1` 表示指令失敗。JSON 會區分 `inventory`、`history` 以及各堆疊的 `runningRelease`。較舊的 `list` 與 `show` JSON 為了相容性會保留 `deployedOn`，並透過 `deploymentEvidence: "audit-history"` 標明其含義。

當缺乏啟動證據或安裝可能已變更時，請在堆疊的 Deployment state 列上使用 **Inspect installed files**，或在 CLI 中加上 `--inspect-installed`。這是一項提供給檢視者使用的明確唯讀操作；它絕不會在狀態輪詢期間執行，也絕不會重新啟動應用程式。節點會將其讀取繫結至關於行程、啟動時間與進入點的最新擁有者觀察，接著計算保留封存檔與目前啟動程式（bootstrap）的雜湊值。控制器會將封存檔的 SHA-256 **與位元組數** 比對每個相符的專案清單。

結果會將保留的基礎發行版本與已安裝的修改項目區分開來。變更的啟動程式或回報不同的框架建置均視為 **modified**。重複使用的成品可能會符合多個發行版本：所有候選項目都會明確顯示為存在歧義。在凍結的安裝上，`InstalledArtifactObservation` 也可能攜帶最多兩個 `retentionPins`（來自私密 v2 收據的 `{ releaseId, manifestSha256 }`，於 `changed-during-inspection` 時清除），僅作為正向保留提示——絕非已載入程式碼的證明，也絕非刪除未釘選發行版本的許可。相符的啟動程式僅為部分的安裝檢查；其他檔案與已載入的記憶體尚未獲得驗證。磁碟觀察絕不會建立啟動收據。遺失的封存檔、不支援的節點後端、無法取得的建置戳記、目錄錯誤以及檢查期間的變更都會明確呈現，而不會變成錯誤的符合項目。JSON 會在不變更 `runningRelease` 的情況下新增一個獨立的 `installed` 集合；存在修改、歧義或不完整的檢查同樣會以 `2` 結束。

檢查設有以下上限：每個節點一次掃描、最多 32 個應用程式控制代碼、每次安裝八個封存檔、每個封存檔 512 MiB，以及每個節點 2 GiB 的封存輸入量。封存子行程設有十秒期限與輸出上限；節點的磁碟作業設有 45 秒期限。一個堆疊最多會以四個並行請求檢查 16 個節點，並回報任何因時間預算而被排除的節點。較大型的安裝或遺失的來源需要另行進行完整性調查。系統不會接受檢視者傳入的任何檔案路徑、環境變數或封存檔內容。

中性的 **History: test** 標籤表示一筆已記錄的部署。**Git: publication recorded** 表示清單記錄了正向的原始碼發佈結果。**Git: unpublished source** 表示其記錄了負向結果，包含明確指定為本機來源的情況。**Git: unverified** 表示建置器無法確立發佈狀態。這些標籤描述的是原始碼證據，而非在本機（localhost）上的執行情況、成品庫的上傳狀態或 Git 伺服器目前的可用性。

新建置會查詢宣告之 origin 目前的分支與標籤。單靠快取的遠端參照無法確立發佈狀態。較舊的清單會保留其建置器所做的較弱遠端追蹤觀察；升級 Console 並不會強化或重寫這些收據。請重新建置以取得新的觀察結果。現有的 `requireOnRemote` 堆疊原則會繼續評估所記錄的結果，以確保升級不會在無聲無息中使已釘選的發行版本或復原操作失效。

匯入的組態會保留其執行時期命名空間。部署狀態會將該命名空間聯結至標準專案／堆疊，並選取最新的記錄。相互衝突的記錄或無效的時間戳記會明確保留為不確定狀態；無需額外的專案註冊。

可在瀏覽器安全使用的 `@omnitron-dev/omnitron/release-reading` 進入點為其他用戶端匯出了 `isGitOid`、`readReleaseDeploymentState`、`stackDeploymentHistory` 與 `readSourcePublication`。它組合了現有的堆疊與稽核 API，而不會佈建、啟動、停止或部署任何項目；若簽發者或部署執行的步驟回報 `remoteOutcome === 'unconfirmed'`，`preparationFromRun` 與 `deploymentConfirmed` 將會予以拒絕。

## 相依性身分 {#dependency-identity}

針對本機 SDK 開發，請執行 `omnitron sdk init` 來安裝或升級受管理的 pnpm 掛鉤（hook）。相對路徑的 `file:` 與 `link:` 覆寫在開發設定檔中會從取用者工作區進行解析，包含遞移相依性在內。對於已發佈的套件請使用 `omnitron sdk registry`，對於已提交的封存檔則使用 `omnitron sdk vendored`。

本機套件組合（bundle）會攜帶工作區套件與本機 `file:` 封存檔覆寫。它會向 pnpm 查詢有效的覆寫項目，驗證每個封存檔的套件名稱，並將其版本與 SHA-256 記錄於 `BUNDLE.json` 中。目的地會安裝完全相同的位元組。遺失的封存檔或位於其來源工作區之外的封存檔會導致建置失敗，而不會靜默選用已發佈的套件。在套件組合完成前會再次驗證複本；於打包期間變更封存檔將導致建置失敗。封存檔內容、解析組態與鎖定檔案（lockfile）也會納入應用程式建置快取的計算，包含同版本的替換在內。

直接相依性與選用相依性會與遞移取用者使用相同的覆寫設定。登錄檔版本覆寫亦會予以保留。平台專屬的二進位檔會直接在目的地上安裝；絕不會將 macOS 的 `node_modules` 目錄樹複製到 Linux。將相依性套件發佈至 npm 後，請更新其版本與鎖定檔案、移除其本機封存檔覆寫，並在部署前驗證一次全新安裝。

### 從登錄檔驗證相依性套件 {#promoting-a-dependency-from-npm}

針對協調發佈的 Xec 或 Kysera 發行版本，請將每個確切版本與發佈者所儲存的 SHA-512 進行比對。已接受的上傳、發佈標籤（distribution tag）與可下載的 tarball 可能會在不同時間點才變得可見。請從全新快取中依套件名稱與確切版本進行下載，以使用與實際安裝相同的索引。若在 npm 接受上傳後此讀取操作傳回 `ETARGET`，請保留原始收據並在登錄檔索引更新後重試讀取。

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

將下載位元組的 SHA-512 同時與登錄檔完整性雜湊值及準備收據進行比對（Omnitron 0.4.51 釘選了 Xec `0.13.11` 與 Kysera `0.10.8`）。待整批項目皆相符後，再一併更新清單與鎖定檔案。請將任何最低發行存續期（minimum-release-age）例外情況的範圍限定於確切且經過驗證的套件版本。使用相同的 Node 可執行檔、pnpm 版本與目標平台，從兩個獨立的全新簽出（checkout）各執行一次建置。比對執行時期、應用程式封存檔與靜態資產，然後針對目標執行時期測試所產生封存檔的准許驗證。現有的即時發行版本註冊仍會繼續參照其原始摘要。

### 追蹤遠端傳輸 {#following-a-remote-transfer}

開啟專案工作區中的 **Deployments**，或執行 `omnitron --json stack progress <project> [stack]`。每次遠端堆疊啟動都會指派一個操作 ID 給跨節點的佈建與交付作業。展開 **Transfer details** 即可複製該 ID、時間戳記或所選的發行版本。共用同一部主機與應用程式名稱的兩個堆疊會各自擁有獨立的觀察資料。每個堆疊、節點與應用程式的最新報告都會保留在控制器記憶體中。較早版本的控制器可能會提供不含工作區身分的報告，Console 會將這類報告置於明確的控制項後方。請使用 **Audit** 查看已記錄的啟動作業，並使用 **Releases** 查看行程所載入成品的相關證據。

## 驗證連結的原始碼簽出 {#validate-linked-source-checkouts}

開發中的應用程式可以共用同層的 Omnitron 原始碼簽出。發布建置器會使用已釘選提交的乾淨複本重現該相對配置。應用程式工具組可透過僅限 Node 使用的 `@omnitron-dev/omnitron/source-layout` 進入點使用相同的驗證機制：

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

規劃器會拒絕多個外部原始碼根目錄、非工作區目標，以及逸出隔離建置目錄的配置。工具組也必須檢查已安裝的連結與套件資訊清單是否存在。已發佈的相依套件不需要同層簽出配置。請勿以允許的連結數量取代此驗證：新增框架模組不會改變配置是否可重現。

在首次轉換至有範圍的登錄庫期間驗證修補過的前代鎖定檔案時，`@omnitron-dev/omnitron/source-layout` 也會匯出 `previousPrismLayout(lockfile, selector, digest)`（要求精確的 `'@omnitron-dev/prism@<semver>'` 選擇器，以及符合鎖定檔案 `patchedDependencies` 與每個 Prism 快照 `patch_hash` 的 64 位元十六進位 SHA-256 摘要）。`readReleaseGraph` 與 `readFrameworkLayout` 會繼續拒絕候選發布上所有本機 `@omnitron-dev/*` 修補程式。

```typescript
import { previousPrismLayout } from '@omnitron-dev/omnitron/source-layout';

export function verifyPatchedPredecessor(
  lockfileText: string,
  selector: string,
  patchSha256: string,
) {
  return previousPrismLayout(lockfileText, selector, patchSha256);
}
```

## 驗證已部署的系統 {#verify-the-deployed-system}

證明（attestation）記錄了探針針對具名堆疊上的發布所測量的結果。單靠建置成功並無法證明已部署的應用程式可正常運作。

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` 會在堆疊的節點上暫存該發布自身的探針，並在其部署租約下執行。專案會提供自己的探針實作。常駐程式會記錄結果與探針來源的出處資訊。

若改為提交已收集的結果：

```bash
omnitron release attest <release-id> --stack test --from result.json
```

請擇一使用輸入模式：`--on-node` 或 `--from`。常駐程式會依據部署歷史紀錄檢查證明的新鮮度。已記錄的探針失敗仍視為失敗；儲存結果並不會將其轉變為通過閘門。

## 在機器之間搬移發布 {#move-a-release-between-machines}

在常駐程式組態中設定 `releaseStore`，並將其憑證保存在保存庫中。傳輸指令會使用成品儲存庫：

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

拉取會在將接收到的發布設為本機可用前進行檢查。`--root <dir>` 會變更本機發布根目錄。當發現儲存庫損毀時，`push --repair` 會重寫物件；這是一項明確的修復操作。

### 建置節點上的私有 S3 {#private-s3-on-a-build-node}

單一 S3 貯體可同時服務不同機器上的建置器。當建置器能直接連線時，請使用其 HTTPS 端點。對於繫結至迴圈介面的 MinIO 服務，請為儲存主機上的建置器設定其本機端點。在其他建置器上，則在常駐程式組態中新增通往同一個貯體的 SSH 路由。Omnitron 會使用 Xec 為每次傳輸開啟私有轉送 Socket。CLI、建置作業與 Console 皆使用相同的組態。

```json
{
  "releaseStore": {
    "endpoint": "http://127.0.0.1:9000",
    "bucket": "platform-releases",
    "accessKey": { "secret": "release.reader.id" },
    "secretKey": { "secret": "release.reader.secret" },
    "ssh": {
      "host": "storage.example.net",
      "port": 22,
      "username": "release-forward",
      "hostFingerprint": "<verified SHA256 host fingerprint>",
      "privateKey": { "secret": "release.forward.private-key" }
    }
  }
}
```

該 SSH 服務帳號僅需針對已宣告的數值型迴圈位址與連接埠進行本機轉送。請將其金鑰限制為僅能連線至該目的地，並停用 Shell 工作階段、代理程式轉送、PTY 與遠端轉送。已加密的私鑰可在 `ssh.passphrase` 中指定保存庫項目。在啟用路由前，請透過節點註冊或其他受信任管道驗證 SSH 伺服器指紋。S3 金鑰會獨立控制存取權限。請將寫入者的權限限縮於其專案的物件，並僅授與讀取者擷取已驗證發布所需的存取權限。

執行 `omnitron release preflight` 或開啟 **Releases → Build a release** 即可查看已設定的目的地。此檢查只會讀取組態。請藉由發佈經過檢查的發布、在另一台主機上拉取該發布並比對索引的 SHA-256，以確認實際傳遞狀況。關閉的 SSH 路由會中止傳輸；重複執行該操作則會檢查 S3 索引。除非已設定路由，否則不同機器上的迴圈端點會指向各自獨立的服務。在引入選用的 SSH 組態或將格式 2 索引寫入共用貯體前，請先升級所有參與的用戶端。

對於共用儲存庫，請為每個專案的前綴核發獨立的寫入者憑證，並為其取用者核發唯讀憑證。授與寫入者對其專案物件的條件式 PUT 與 GET 權限，並將系統管理身分保留在儲存主機上。在指派工作設定檔之前，請先使用合成發布驗證存取權限。讀取者必須無法寫入、建置器必須無法寫入其他專案的前綴，且對已知索引的匿名 GET 必須失敗。在每台參與主機上拉取後以及在傳輸中斷後，請比對實際的索引摘要與封存位元組。

僅供轉送的 OpenSSH 帳號可使用 `AuthenticationMethods publickey`、`AllowTcpForwarding local`、`PermitOpen 127.0.0.1:<s3-port>` 與 `MaxSessions 0`。請為此帳號停用 Unix-socket 轉送、反向轉送、代理程式轉送、X11 與 PTY 配置。為每個節點核發獨立金鑰，並確保該帳號可讀取授權公鑰。請確認生效的 `sshd -T -C` 原則，並實際測試允許與拒絕的目的地。請將 SSH 憑證與 S3 憑證分別存放在各自節點的保存庫中。

請檢查 S3 伺服器的安全性支援以及對條件式寫入的相容性。2025 年 9 月的封存版 MinIO Community 映像檔在廠商公告記錄的條件下會接受偽造的未簽署預告寫入。隔離的貯體與私有網路並不會驗證請求簽章。[MinIO 安全性公告](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## 保留可復原的成品 {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

若未指定 `--yes`，prune 只會回報將被移除的項目。透過 RPC（`OmnitronRelease.prune`）與 Console **Releases → Prune** 進行刪除時，需要預覽所傳回的 64 字元十六進位 `review` 摘要（舊版 `apply: true` 會被拒絕），並支援依專案限縮範圍。套用的清除會保護最新部署紀錄與使用中堆疊選擇（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease`，以及背景工作者或取用者證據）所指定的發布。若該歷史紀錄無法取得，或已記錄的發布沒有識別資訊，一般套用清除便會拒絕執行。此保護機制並不會證明目前的處理程序身分；在刪除前請明確保留復原成品並調查頻外部署。

保留成品只是復原的一部分。先前的應用程式仍必須與目前的結構描述相容。請參閱[正式環境準備](../deployment/production-readiness.md)。

### 確認後的封存汰除 {#post-confirmation-archive-retirement}

在控制器的預設常駐程式私有發布儲存庫中（只要設定了 `OMNITRON_RELEASES_DIR`、有建置正在執行或排隊中、稽核功能無法使用，或任何堆疊有未完成的操作、不完整的配置證據或未確認的應用程式發布，就會略過此作業），新的已確認部署或交接會自動汰除未被參照的過時應用程式封存：

- **受保護集合：** 為每個實體專案（`project` + `omni` 識別）保留最新的 5 個完整建置，以及使用中的堆疊選擇、啟動確認、使用中的部署目標與回復發布、背景工作者／取用者發布、匯入的產生者鏈、包含 `src/` 的簽出，以及使用中的 `files:job:*` 傳輸。
- **已取用授權釋放：** 只有在沿著未中斷的已確認部署鏈回溯至少兩次已確認替換（`depth >= 2`，以保留回復能力），並比對實體發布目錄 inode 驗證該單一已完成的傳輸作業後，才會釋放已取用的 Files 發佈授權。
- **不可分割卸除與接收端回收：** 在 SQLite 寫入鎖定下，重新檢查擁有權，將 `<release>/artifacts` 不可分割地重新命名為 `<release>/.retired-artifacts`，並僅解除連結已驗證的 `.tar.gz` 封存（將損毀或不完整的封存隔離，而非抹除未驗證的位元組）。發布目錄、`statics/` 閘道路徑、`manifest.json` 與準備記錄檔皆保持完整，已安裝的背景工作者目錄樹不受影響，已汰除的發布會從可部署清單中移除（`loadRelease` 會以 `'The release archives have been retired'` 拒絕），且結果會稽核為 `release.retention.archived` 或 `release.retention.deferred`。在已確認的控制器升級於本機汰除過時封存後，控制器也會透過 `OmnitronFileNode.confirmArchiveRetirement` 通知閒置的接收從屬節點（當未設定 `OMNITRON_RELEASES_DIR` 時），透過 `O_NOFOLLOW` 描述元走訪安全地卸除並移除已驗證的過時發布封存與確認已停止的安裝目錄樹（稽核為 `release.retention.recipient-archived` 或 `release.retention.recipient-deferred`），並在後續已確認的啟動時重訪最多 4 個最舊的延遲接收端清理作業。

## 專案工具整合 {#project-tool-integration}

應用程式專屬的探針與帳號工具屬於應用程式儲存庫。Omnitron 提供節點傳輸、部署協調與容器位址。

容器環境會使用 `<PROJECT>_PG_CONTAINER`、`<PROJECT>_REDIS_CONTAINER` 與 `<PROJECT>_GATEWAY_CONTAINER`。命名空間來自已註冊的專案名稱，轉為大寫並將標點符號替換為底線。其值會使用堆疊實際的容器前綴。因此，名為 `sample` 的專案會收到 `SAMPLE_PG_CONTAINER`，即使其容器使用自訂前綴亦然。

這項契約讓私有應用程式能保持作為整合測試平台，而不會將其身分納入框架的一部分。

操作員端的 TypeScript 工具可從 `@omnitron-dev/omnitron/operations` 匯入 `createDaemonClient`、`ExecutionService`、`RemoteDeployer`、`buildBundle`、`archiveBundle` 與 `StackInfrastructureManager`。這是伺服器／CLI 進入點：請勿將其納入瀏覽器打包檔，並讓常駐程式將傳輸憑證保留在其保存庫中。一般 CLI 與 Console 管線仍為執行與追蹤部署的主要介面。

### 驗證部署收據 {#deployment-target}

Pipeline 在暫存建置後可能會成功完成。若要判斷它是否也啟用了預期的應用程式，請分別檢查已儲存的目標與執行收據。`@omnitron-dev/omnitron/deployment-target` 中的輔助函式可回答三個問題。

| 問題 | 檢查項目 |
| --- | --- |
| 這是預期的路由嗎？ | `registeredDeploymentTarget` 會從單一無條件、沒有重試或相依性的 Xec 步驟讀取 `OMNITRON_DEPLOYMENT_TARGET`。該目標會繫結專案、堆疊、節點 ID、操作員提交、修訂版本與成品摘要。節點必須與該步驟相符。 |
| 這是經過審查的請求嗎？ | `matchesDeploymentRequest` 會比對執行 ID 與 Pipeline ID、預期的定義修訂版本、目標以及選用的審查摘要。參數化執行不符合資格。 |
| 它是否回報已啟用？ | `deploymentConfirmed` 要求該次執行與單一 Xec 步驟皆成功、結束代碼為零，且最後一行 JSON 僅包含 `status: "confirmed"` 與相符的 `deployment`。 |

請對限定範圍探索的前兩筆結果使用 `checkedDeploymentCatalog`。它會拒絕來自忽略該範圍之較舊控制器的無關資料列。已儲存的路由不授予任何權限。如需了解目前的處理程序狀態，請參閱[執行中的發布](#understand-what-is-built-and-what-is-running)。

## 指令參考 {#command-reference}

| 指令 | 用途 |
| --- | --- |
| `omnitron release build <project>` | 建置已釘選的專案與執行時期提交 |
| `omnitron release list` | 列出控制器成品與已記錄的部署歷史紀錄 |
| `omnitron release status <project>` | 觀察堆疊配置、處理程序狀態與獨立的部署歷史紀錄 |
| `omnitron release show <id>` | 檢查提交、閘門與成品 |
| `omnitron release attest <id>` | 記錄堆疊的探針結果 |
| `omnitron release push <id>` | 上傳至已設定的成品儲存庫 |
| `omnitron release pull <id>` | 擷取並驗證已儲存的發布 |
| `omnitron release prune` | 預覽或套用保留原則 |

在指令上使用 `--help` 可查看其完整選項組。

## 在不損壞執行中發行版的情況下進行準備 {#prepare-without-damaging-the-running-release}

遠端應用程式安裝會使用以套件版本與產物摘要識別的獨立目錄。重新安裝套件版本不會清除目前正在執行的目錄。重新開啟已準備完成的遠端發佈時，會重複使用其記錄的應用程式路徑（包含主要的 `directory`/`treeSha256`、受管交接的 `requestDirectory`/`requestTreeSha256` 以及 `installationDigest`），並**在**解壓縮或接觸任何應用程式**之前**，驗證完整的目錄、帳號與配對對應表——若有任何配對變更或目錄不符則直接拒絕，而不會額外配置 UUID 碰撞目錄。傳輸失敗、封存檔驗證失敗或目標檢查失敗，都會將現有應用程式檔案保留在原位。經檢查的發行版絕不會在抵達時安裝套件。明確的舊版開發套件組合路徑具有獨立的安裝與引擎檢查；它不是遭到拒絕之受檢發行版的後備方案。

安裝收據會記錄未經變更的應用程式 SDK 與酬載、生產者與消費者身分、確切的執行目標以及實體擁有者繫結。即使 SDK 位元組相符，重複使用其他擁有者的收據仍會遭到拒絕。準備階段不會評估應用程式模組。已安裝的項目必須先通過收據檢查，才能進行啟動內省或指令碼執行；遺失或經修改的收據無法在無聲無息中將其轉換為開發應用程式。

對於每個節點，所有選定的產物都必須先成功安裝並完成遷移，才能發佈新的啟動定義。只要有一項準備失敗，該節點上的所有候選項目都不會被啟用。先前的成功遷移可能已經提交：這並非跨應用程式資料庫的交易。請使用向後相容的結構描述變更與經過驗證的資料庫備份。

發佈作業會保留選定部署以外的應用程式定義、在保留掛鉤的同時更新明確主機升級合約的發行路徑，並透過原子檔案替換寫入私有啟動檔案。節點上的私有註冊快照支援在發佈或註冊失敗後還原先前的組態。多檔案發佈可能會中斷；主機升級前檢查會拒絕不一致的組態。組態還原本身並不能證明執行中的程序已回復；請檢查應用程式健康狀態與部署結果。

### 超前執行中簽出版本進行建置 {#published-source}

假設一個乾淨的已註冊簽出需要停留在修訂版 A，而其發佈分支已準備好進行修訂版 B。針對單次 `xec update stack-auto` 操作，請在獨立的私有原則中的 `builder` 下方放入一個 `publishedSource` 物件。它固定包含三個欄位。

| 欄位 | 必要證據 |
| --- | --- |
| `localCommit` | A 的完整 SHA。目前簽出的分支、其本機分支參照與 HEAD 必須一致。 |
| `commit` | B 的完整 SHA，必須是衍生自 A 的不同提交。本機遠端追蹤參照與遠端通告的分支都必須指向 B。 |
| `remoteSha256` | 核准提取 URL 的小寫 SHA-256，結尾不含換行字元。該遠端必須只有一個提取 URL 與一個相同的推送 URL。 |

簽發者會從經過驗證的追蹤參照建置乾淨的快照，並將已註冊的簽出及其相依套件保留在原位。在分派之前，任一修訂版或遠端的變更都會阻擋此次更新。在遺失回覆後的審查、準備、啟用與對帳階段，請保持使用相同的原則。後續的分支變更無法告訴您已分派的操作是否曾執行。在做出其他決定前，請先檢查其收據。

此模式排除 `--watch`。省略 `publishedSource` 即可追蹤本機分支。若涉及後端交接，請另行驗證任何[歷史掛載收據](./backend-handoff.md#historical-mounts)。

### 選擇性測試、簽發者建置與離線套件組合 {#selective-tests-and-issuer-builds}

- **選擇性測試預覽與執行：** 在啟動建置前，預覽該建置於固定修訂版將會執行的測試閘門：
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  （傳入回傳的 `--test-scope <digest>` 會將建置繫結至該確切選取範圍；請注意，沒有 `--test-base` 歷史記錄的淺層複製無法證明受影響的集合）。實作選擇性閘門的專案會公開 `scripts/gates.mjs --only=...`。匯入生產者產物的堆疊也可以在 `StackReleaseRequirements` 中強制執行 `release.requiredProducerGates`。
- **簽發者建置與離線登錄套件組合：** 使用 `omnitron release build ... --issuer <node-id> --run-id <uuid>` 將發行版建置委派給已註冊的簽發者節點（在解析測試基準線前驗證 `--run-id`，在驗證簽發者建置收據前排空完整的 stdout 串流，並在遠端步驟以 `remoteOutcome === 'unconfirmed'` 結束時保留不發放 `releaseBuild`；或使用 `omnitron release plan-build ... --capture-for --workflow --issuer ...` 檢查建置計畫）。針對無法即時存取登錄檔的 Linux x64 簽發者建置，請透過 `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` 提供經過驗證的離線鏡像。
- **離線 Web 子樹與原生 `sourceStamp` 驗證：**
  `inspectReleaseArtifact` 會同時驗證靜態 Web 建置的 `subtree: { directory, manifestSha256, artifactSha256 }` 與原生產物的 `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`（`outputsSha256`）。
- **內嵌 SDK 採用與回復準備：** 使用 `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` 內嵌乾淨的 Omnitron 修訂版，並透過 `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` 採用它。在將消費者堆疊切換至新的登錄檔 SDK 發行版之前，請使用
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`
  準備其回復快照，接著使用
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  檢查產生的準備權杖（`--prepare` 與 `--check` 互斥，且 `--previous` 需要搭配 `--registry-artifacts`）。

### 不可變靜態資產集區 {#immutable-static-asset-pools}

為防止使用者在前端部署期間保持開啟分頁而發生 `ChunkLoadError`，請將先前的雜湊資產保留於主機上位於 `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` 的不可變資產集區中：

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

每個請求都會宣告 `(project, stack, app)` 擁有者與完整目錄的 SHA-256 清單。發佈作業會拒絕位元組不同的 URL 碰撞、為當機復原記錄持久化的待處理清單，並對不存在的資產傳回帶有 `Cache-Control: no-store` 的真實 `404` 回應（絕不回傳 SPA HTML 後備頁面）。伺服器端部署指令碼可使用來自 `@omnitron-dev/omnitron/operations` 的 `RemoteDeployer.carryPreviousBuildForward`（以擁有者為範圍）、`immutableAssetsRoot(owner)`、`publishLocalAssets` 與 `verifyLocalAssets`（`LocalAssetProof`）。

### 在舊站台提供流量的同時暫存閘道器 {#prepare-gateway}

針對直接閘道器，請在**首次**檔案傳遞期間請求暫存。從具有已審查應用程式原則的已建置控制器簽出版本出發，於準備階段停止，以便在切換前檢查結果。

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

準備階段會在原始站台維持上線的情況下驗證候選樹狀目錄。既有的準備作業會保留其原始輸入。在啟用時，`preserve` 轉換會檢查執行中的基礎設施以及已審查的來源與目標樹狀目錄。回復作業也會檢查所選的世代。

若該發行版變更了某個既有的 OpenResty 模組，雙方對等端都必須支援 `--stage-gateway-lua`。請在首次準備時將它與 `--stage-direct-gateway` 一併納入。在掛載的樹狀目錄中，僅允許變更一個權限模式為 `0644` 的一般 `lua/<name>.lua` 檔案。該目錄必須在同一個閘道器容器中維持唯讀掛載。

在保留停止期間，接收端會驗證已掛載的位元組、測試組態，並在驗證後允許執行一次重新載入。它必須在同一主程序下觀察到穩定的替換背景工作程序。閘道器維護隔離機制會針對 deploy 與 notice 鍵使用 Redis Lua compare-and-set，且主機升級與應用程式推出作業都會在單一閘道器世代與探測權杖下驗證 `/` 與 `/api/main/health`（要求回傳 JSON `status: "online"` 並拒絕 SPA HTML 後備頁面）。應用程式推出分派會使用 `OmnitronProject.dispatchReviewedRelease`（繫結單次使用的控制器嘗試計數器，使中斷的分派能安全地復原繼續一次，要求至少間隔 5 秒的 3 次全新健康觀測，並驗證 `builder.sdk` 與背景工作集區控制代碼）；無人值守的 Linux 部署也可以透過 `pnpm exec xec update deploy <policy>` 驅動。若遺失回覆或背景工作程序發生飄移，請保留兩個建置、停止記錄與接收端日誌。在進行下一個動作之前，請先對該操作執行對帳。切勿重複執行重新載入。

若直接閘道器上傳在發佈前遭到拒絕，接收端 CLI 會以 `GATEWAY_UPLOAD_REFUSED` 結束，並在不修改線上選擇器或執行中應用程式的情況下保留接收端日誌。控制器與接收端 CLI 皆可審查單次僅限靜態檔案的重試：

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

審查與重試時請省略 `--stage-direct-gateway` 與 `--stage-gateway-lua`；Xec 會從準備日誌中復原原始的暫存輸入。審查作業會驗證原始請求、接收端上兩個已安裝的應用程式樹狀目錄、線上選擇器以及拒絕證據（協定 1 會檢查相符封存大小與 SHA-256 的單一未動過之遭拒上傳；協定 2 會驗證具型別的拒絕封緘）。重試僅會暫存靜態樹狀目錄，不會重新安裝應用程式、切換選擇器或重新載入閘道器。

針對保留容器的本機工作樹堆疊，請參閱 [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway)，以對照 Git 提交與線上掛載檔案來審查並證明單一的本機 `lua/*.lua` 變更。在沒有作用中基礎設施監視器的已停用本機堆疊上進行冷啟動後，請先使用 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` 審查保留的容器（此步驟會標記 `coldGateway: true`，並需要明確的 `--review <digest>` 來記錄 `retainedGatewaySha256`），接著再執行 `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`。確認冷閘道器會讓應用程式維持停止狀態（`savedStart: null`、`launch: "separate-review-required"`），且不會授權啟動、SDK 更新、備份或資料庫遷移。

`omnitron fleet publish-assets` 會獨立保留不可變的公開資產。請選擇一個節點 ID 或 `--local`，並透過 `--request` 提供擁有者與固定的來源清單。收據會回報新增與重複使用的檔案。這可讓舊的雜湊區塊在切換期間持續供瀏覽器使用。

部署協定會以已註冊的服務帳號執行隱藏的接收端指令，並在發佈前使用私有的 `0600` 封存描述元（`O_CREAT|O_EXCL|O_NOFOLLOW`，上限 512 MiB）以及描述元身分檢查：`omnitron fleet verify-published` 會驗證兩個已安裝的應用程式樹狀目錄與擁有者證據、`omnitron fleet probe-static` 會檢查服務帳號與私有鎖定目錄、`omnitron fleet receive-static` 會透過 stdin 串流並驗證封存檔、`omnitron fleet review-static` 會以唯讀方式檢查拒絕證據、`omnitron fleet select-static` 會檢查或切換直接選擇器，而 `omnitron fleet gateway-operation` 則會處理已核准的發佈。請執行經過審查的部署工作流程，而非手動呼叫這些背景工作指令。請參閱[主機升級指南](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-UPGRADES.md)。

若為需要暫存相容同 SDK 回復發行版（`xec recovery-handlers`）、驗證歷史登錄檔遷移程式（`reviewRegistryCliRelease`）以及協調已註冊之 PostgreSQL 資料擁有者（`xec migrate-release`）的附加式 PostgreSQL 遷移，請參閱[經審查的附加式 PostgreSQL 遷移](./migrations.md#reviewed-additive-postgres-migrations)。

### 驗證下一次守護行程啟動 {#verify-daemon-startup}

在進行受控的守護行程升級前，Omnitron 會將目前提供服務的清冊與全新守護行程從磁碟載入的組態進行比對。若發現遺失的應用程式或過時的發行路徑，前置檢查會在停止守護行程前即宣告失敗。以 fork 啟動之守護行程所使用的實際 Node 執行檔會被擷取並在受控重啟時重複使用，而不會變更主機的全域 Node 連結。Systemd 升級則會保留已擷取 unit 的執行時期繫結。還原完成後，各應用程式專屬的健康檢查必須通過。

尚未具備執行時期的新節點預設使用 Node 22.23.4。部署作業不會全域替換現有的執行時期。升級同時執行其他軟體的主機時，請確認應用程式引擎相容性，並使用明確限定範圍的執行時期或 supervisor 組態。
