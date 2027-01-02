---
id: "zh-tw/omnitron/releases"
slug: "/zh-tw/docs/omnitron/releases"
title: "版本發布與驗證"
description: "從鎖定的專案與執行時期提交建立建置、驗證成品、在堆疊上進行認證，並保留復原路徑。"
locale: "zh-tw"
canonicalId: "omnitron/releases"
canonicalSha256: "4c7f32cea79de756"
---

# 版本發布與驗證 {#releases-and-verification}

`omnitron release` 將建置成品與部署成品分離。一個版本發布會記錄用於建置其應用程式的**專案提交（project commit）**與 **Omnitron 提交（Omnitron commit）**。建置會在乾淨的複製版本中執行，並儲存其關卡、成品與清單。

## 本地 SDK 開發與登錄檔部署 {#local-sdk-development-and-registry-deployments}

[為您的工作區設定登錄檔](../getting-started/package-registry.md#project)。為建置執行器提供獨立的讀取器。在建立版本發布之前，請驗證鎖定的版本是否可用。

在您的 pnpm catalog 與產生的登錄檔鎖定檔案中提交確切的平台版本。搭配本地框架簽出時，`omnitron sdk init` 會為取用端儲存庫準備一個小型的 pnpm 掛鉤。請提交該掛鉤及其更新後的鎖定檔案。在切換已安裝的相依套件之前，請先停止工作樹應用程式。從取用端工作區執行：

```sh
omnitron sdk dev /work/framework --stack dev
```

此指令會建置所選套件，並驗證其在各工作區匯入端之間的實體解析。位於 `.omnitron/dev-sdk` 下的私有設定檔會為一般安裝、測試指令與 IDE 提供本地覆寫與 pnpm 鎖定。編輯平台時請讓此指令保持執行。它會監看原始碼變更、等待建置成功，然後重新整理在具名本地堆疊中啟用監看原則的受影響線上應用程式。Vite 前端可以透過其一般的 HMR 路徑來提供所選套件的建置模組。省略 `--stack` 可由您自行控制應用程式重新載入。使用 `--no-watch` 可單獨安裝設定檔。使用 `omnitron sdk dev --stack dev` 即可恢復。已儲存的選取項目會持續保留，但監看程式是前景程序：當該指令結束時它就會停止。

變更選取項目時，會先將目前的相依套件安裝與建置輸出保留在 `OMNITRON_DEV_CACHE` 中。此復原複本與應用程式資料庫備份分開存放：它讓 `sdk recover` 能夠精確還原先前的 SDK 位元組，而無需重新建置或再次進行相依套件解析。請將快取放在具有足夠空間容納所回報保留位元組數的開發磁碟區上。當選取項目已處於啟用狀態時，明確的單次重新建置或經審查的啟動也會保留復原複本。Turbo 快取命中仍可能會取代輸出目錄中的檔案。

對於 `8 MiB` 或更大的 `node_modules` 樹狀結構，開發與登錄檔復原快照會使用 **SDK 復原映像格式 1**——包含兩個私有檔案（作為循序串流的 `data`，以及記錄每頁 SHA-256 摘要、檔案摘要、權限模式、時間戳記、目錄與符號連結的 `index`）。還原格式 1 的快照需要支援映像格式 1 的 CLI（先前的目錄快照仍可讀取）。`omnitron sdk dev --prepared` 會同時讀取線上安裝與復原映像，`preflightRuntimeRegistrySdks` 會預先檢查 Git 狀態，同時驗證最多三個獨立的 SDK 根目錄（`REGISTRY_PROJECT_CONCURRENCY = 3`），並在每次完成時與每個新插槽開始前重新檢查跨同儕註冊連結，在讀取器之間共用具決定性的已解析封存檔證據（`archiveScope`），且在較短的檢查完成時，讓長目錄走訪於執行邊界（剩餘 `>= 128` 個項目）動態借用閒置的工作執行緒。

從 Omnitron 0.4.13 開始，每條 SDK 進度列都會標明下一個階段，並列出已完成階段的持續時間以及總經過時間。盤點會測量所選檔案。保留會複製這些檔案並檢查複本。驗證會重新檢查原始檔案並儲存復原證明。所回報的 MiB 數量涵蓋相依套件與產生的輸出。

檔案讀取、輸入檢查、收據雜湊、封存檔驗證與獨立複製均以受限並行執行（跨共用通道並行複製同層級樹狀目錄、對非微小的樹狀結構使用可取消的工作執行緒雜湊計算，以及在驗證已安裝框架封存檔期間共用檔案描述子配額）。進度列在 `retain` 期間最多每 2 秒回報一次已完成的一般檔案、符號連結與邏輯 MiB 數，並在 `verify` 時回報一次（涵蓋邏輯位元組，包含捨棄的快取候選項目與複製的檔案，而非實體磁碟使用量）。該證明會以具決定性的順序記錄內容、權限模式與符號連結。如果複製失敗，所有作用中的寫入器都會在私有暫存目錄被移除前完成作業。復原程序會拒絕外部編輯或無法確認所有權的中斷寫入。進行復原前請先停止原始碼取用端；逾時並不能證明舊的寫入器已經停止。

對於刻意停止的工作樹堆疊，請先確認其上次停止時已保留基礎架構。在該停止狀態上取得新的啟動審查，然後將其摘要提供給 SDK 監看程式：

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

監看程式會建置 SDK 並針對該停止狀態請求一次啟動。第一批確認的應用程式世代會建立 SDK 收據。如果回覆遺失，請在重試前先檢查回報的狀態。自行管理 HMR 的應用程式（`watch: false`）會分開回報。加上 `--no-watch` 可執行單次經審查的啟動。

`omnitron --json sdk status` 會回報作用中的來源與已驗證的匯入數量。加上 `--explain` 可執行離線診斷，在不聯絡執行擁有者（`admission: "not-checked"`）的情況下，比對本地登錄檔中繼資料、簽出修訂版／樹狀結構、鎖定檔案／輸入、已解析的 SDK 版本與 `previous.identity`（將較舊的 macOS 收據識別為 `device-changed-without-uuid` —— 新的 macOS 收據會繫結 APFS 磁碟區 UUID 與 inode，使重新掛載仍可驗證，且 `verifyPreparedRegistryInputs` 支援從較舊的裝置編號收據進行遷移）。
加上 `--stack dev` 可針對擁有者目前的世代檢查現有收據，包含透過唯讀 `registrySdk` 基準線驗證的已接受 `local-sync` 執行時期更新鏈；該基準線是在經審查的本地執行時期準備期間所記錄（會將已連結的 `registeredPath` 邊界解析為其實體 `root`，且絕不會變更安裝收據或授權 SDK 選取／復原）。
若要針對未變更的已接受登錄檔 SDK 確認單次全新的 `preserve` 啟動（或僅限於已宣告 `staticCheckoutFiles` 的變更），而不影響其他堆疊，請執行
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
（或 `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`）。
`sdk reattest` 與 SDK 轉換中的取用端儲存庫修訂版接受完整的全小寫 Git 物件 ID，格式為 **SHA-1（40 個十六進位字元）** 或 **SHA-256（64 個十六進位字元）**，須符合 `--show-object-format=storage` —— 縮寫雜湊與標籤皆會遭到拒絕，轉換或靜態審查中的兩個簽出版本必須使用相同的取用端物件格式，而框架／執行時期修訂版（`--omni-commit`、`--reader-commit`、`framework`）則維持 40 個字元的 SHA-1。
在 `sdk registry --prepare/--check/--review` 期間檢查固定不同 pnpm 版本的同儕本地專案時，請將 `OMNITRON_SDK_INSPECTION_PNPM` 設定為絕對 pnpm 執行檔路徑。在**首次**限定範圍的登錄檔轉換上（執行 `omnitron sdk registry --previous-registry-artifacts --stack <name>` 搭配 `--prepare` 或 `--prepared --start-stopped` 且先前無 SDK 啟動收據），規劃器可以在對最多 16 個 `dist/**/*.js` / `dist/**/*.d.ts` 檔案（總計 `<= 8 MiB`）執行嚴格的記憶體內精確 LF 文字取代驗證後，將一個位於 `patches/<name>.patch`（一般 Git blob `<= 1 MiB`，由 `pnpm-workspace.yaml` 參照並在鎖定檔案中以 SHA-256 固定）的確切已提交 `@omnitron-dev/prism@<semver>` 修補檔保留作為復原之用；經過驗證的修補檔會出現在 `plan.before.rollbackPatch` 下（包含在審查摘要中），而候選版本發布必須切換至不同的 `@omnitron-dev/prism` 版本與框架提交，且**不得**包含任何 `@omnitron-dev/*` 修補檔。請參閱 [SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/SDK-REATTEST.md)。
停止使用 dev SDK 的應用程式後，請選擇符合專案鎖定檔案中發佈方式的指令。

| 專案發佈方式 | 從開發狀態返回 | 驗證 |
| --- | --- | --- |
| npm 套件 | `omnitron sdk registry` | 已安裝的版本與 SHA-512 符合凍結的登錄檔鎖定檔案。 |
| 已提交的 SDK 封存檔 | `omnitron sdk vendored` | 封存檔 Git blob、鎖定檔案雜湊、已安裝套件檔案與遞移框架相依套件皆相符。 |

在根套件清單中將 `omnitron.release.frameworkInput` 設定為 `"registry"` 或 `"vendored"`，即可要求版本發布建置使用該輸入來源。對於 vendored 版本發布，請使用 `--omni-commit` 提供完整的框架修訂版，並提供用於重現的原始碼儲存庫。建置器會在安裝專案前先檢查封存檔。如果發佈方式切換遭到中斷，請使用 `omnitron sdk recover`。

## 重新建置成品 {#rebuilding-an-artifact}

目標建置會解析與背景服務相同的堆疊名稱。它會從乾淨簽出中的已註冊目錄讀取 `omnitron.stacks.json`，然後套用來自 ecosystem 檔案的宣告，並在名稱衝突時優先採用 ecosystem 檔案的設定。成品選取、資料庫遷移程式與閘道靜態資源都會使用該解析後的對應表。無效的堆疊檔案會停止建置。

請註冊包含 ecosystem 設定的目錄。建置器會在選定的提交處複製整個儲存庫，並從其已註冊路徑讀取此設定。從該處開始，它會向上尋找直到儲存庫根目錄為止最接近的已提交 `pnpm-lock.yaml`。該鎖定檔案所在的目錄負責相依套件安裝、工作區建置與關卡檢查。巢狀設定可以共用 monorepo 的鎖定檔案。清單會在 `project.directory` 中記錄其相對路徑。

請將 `@omnitron-dev/titan` 宣告為每個啟動引導應用程式的執行時期相依套件。在封裝期間，建置器會在已安裝的應用程式相依圖中解析其公開進入點。僅由上層工作區提供的 Titan 相依套件會在寫入封存檔之前即無法通過此檢查。

請使用簽入的鎖定檔案及其固定的套件管理器，從乾淨的專案與框架提交進行建置。跨建置、工作區解析、測試預覽（`previewTests`）、成品檢查、復原資格檢查（`probeCommit`）、遠端配置與 Console 對話框的專案提交皆接受完整的全小寫 Git OID，格式為 **SHA-1（40 個十六進位字元）** 或 **SHA-256（64 個十六進位字元）**（由 `@omnitron-dev/omnitron/release-reading` 匯出的 `isGitOid` 驗證），並透過 `--no-replace-objects`、精確提交相等性（使 40 字元 SHA-1 無法前綴比對 64 字元 SHA-256 提交），以及 `projectCommit` 與 `testBase` 之間相符的物件格式來強制執行；框架提交則維持 40 個字元的 SHA-1。乾淨框架套件中的建置時間戳記即為提交時間；版本發布記錄則會記錄建置實際執行的時間。沒有 Git 中繼資料的原始碼匯出可以整數 Unix 秒數提供 `SOURCE_DATE_EPOCH` 作為建置時間戳記。CI 會比較兩個獨立編譯並封裝之封存檔的 SHA-256，並驗證變更檔案內容或可執行權限是否會改變雜湊值。

相同的封存檔雜湊值僅能識別所交付的位元組。它們本身無法識別正在執行的程序，也無法證明為 macOS 建置的原生相依套件能在 Linux 上執行。檢查堆疊時，請使用啟動收據與目的地的執行時期環境。

### 選擇建置儲存位置 {#choose-build-storage}

原生建置器、發行版目錄、產物檢查與清理皆使用相同的 `OMNITRON_RELEASES_DIR`。若未設定此變數，發行版會儲存在 `$OMNITRON_HOME/releases`（預設為 `~/.omnitron/releases`）。請在控制器與 CLI 的環境中同時設定此變數，將原始碼簽出、已安裝的建置相依套件、日誌與產物放置於專用磁碟上。

請先在已掛載的建置磁碟上建立目錄。例如：

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

發行版目錄必須為絕對路徑且已存在。若磁碟無法使用，作業將會失敗；Omnitron 不會建立替代的掛載路徑，也不會回退至系統磁碟。暫存建置輸出會使用作業系統暫存根目錄（macOS/Linux 上為 `TMPDIR`，Windows 上為 `TEMP`/`TMP`）下的唯一私有目錄。每個子程序都會取得該私有目錄；正常完成、失敗及取消時都會將其移除。建置程序若異常終止，可能會留下暫存資料。當測試會建立 Unix socket 時，請保持暫存根目錄路徑簡短。`--keep-source` 會保留原始碼簽出，但不會保留暫存檔案。

儲存位置的選擇屬於主機層級設定。單次建置的環境覆寫無法變更這些路徑。變更目錄並不會遷移現有的目錄清單：請保留其產物與註冊資訊，並協調任何搬遷作業與進行中的建置及部署。執行中的控制器必須透過其正常的審查啟用流程來接收相同設定。

### 驗證獨立的工作複本 {#qualify-a-separate-working-copy}

在每個簽出目錄中，請使用專案所釘選的 Node 目標版本與 pnpm 版本來安裝相依套件。請維持 `verifyDepsBeforeRun: error`。將整個 `node_modules` 符號連結至另一個簽出目錄時，也會一併重複使用該簽出目錄的工作區狀態與連結；僅有相符的 lockfile 並不足以使其成為此簽出目錄的安裝。請改為共用套件管理員的[內容定址儲存區](https://pnpm.io/symlinked-node-modules-structure)。在全新的簽出目錄上，請正常執行專案所宣告的檢查：

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

當儲存區中已包含所有必要套件時，請使用 `--offline` 進行安裝。缺少任何套件皆視為先決條件失敗。請保持 lockfile、封存檔完整性檢查及允許的建置腳本完整無缺。直接執行底層測試二進位檔有助於診斷失敗原因，但無法證明正常的套件管理員進入點已通過驗證。原生相依套件必須符合所選定的 Node、作業系統與架構。

工作複本檢查涵蓋該次執行期間存在的檔案。若要發布正式版本，請提交預定的原始碼並使用現有的建置器。建置器會建立全新複本、依據凍結的 lockfile 安裝套件，並記錄所宣告的閘門與產物。對於內嵌（vendored）的框架封存檔，請提供其完整的原始碼修訂版本及包含該修訂版本的本機儲存庫；建置器會重現並驗證其位元組內容。重現過程會執行該框架所宣告的 `pnpm run build`（包含任何輔助產生與宣告步驟），同時停用 Turbo 快取讀取，且不會以部分任務清單替代。在執行應用程式安裝或閘門之前，產出結果必須與每個已提交封存檔的 SHA-512 完全相符。本機 Git 儲存庫即為受支援的來源，無需進行推送。

目前的 SDK 套件建置會從工作區 lockfile 解析編譯器。若為歷史版本的 SDK，請將該修訂版本所需的建置工具保留在隔離建置器的 `PATH` 中。若其建置腳本呼叫了 `npx`，請一併納入所釘選 Node.js 發行版隨附的 npm CLI。在驗證完整發行版之前，請於相同的映像檔、相同的 `PATH` 與網路原則下，執行該套件所宣告的建置。完整建置的回執會標示所產生的產物。

隔離的控制器目錄可將驗證註冊資訊與輸出隔絕於執行中控制器的登錄表之外。請為該次驗證建立全新目錄、讓其背景常駐程式保持停止狀態，並在兩個指令中使用相同的目錄：

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

請註冊包含 `omnitron.config.ts` 的目錄（該目錄可巢狀位於 monorepo 中）。請透過工作區 `package.json` 中的 `omnitron.release.gates` 或其現有的 `scripts/gates.mjs`（必須為釘選提交中的一般 Git blob）來宣告閘門，切勿同時使用兩者。選用的 `omnitron.release.gateTimeoutMinutes` 會將已宣告的 `omnitron.release.gates` 名稱對應至整數分鐘的期限（`1..1440`，預設為 `120` 分鐘，並記錄於每個 `GateOutcome.timeoutMs` 中）。建置器會在安裝完成後及**每一個**閘門腳本執行前，比對釘選的 Git 提交來驗證 `package.json` 閘門名稱、逾時設定、`omnitronEsbuildRecovery` 的 Git 輸入與腳本主體（以及 `scripts/gates.mjs` 的存在與類型），確保生命週期掛鉤無法在簽出後竄改閘門原則。若兩者皆未設定，資訊清單會記錄為 `not-run`；僅有產物並不足以證明測試已通過。`OMNITRON_HOME` 僅隔離控制器狀態，並不隔離測試資料庫、應用程式連接埠或外部服務。請為專案的檢查另外設定這些項目。

### 保留套件管理員解析語意 {#keep-package-manager-resolution-semantics}

經過檢查的發行版本會保留從其凍結鎖定檔案所安裝的正式環境相依性圖表。建置重用會對有效的 pnpm 覆寫規則、其順序與本機覆寫封存檔內容進行雜湊計算。因此，限定版本的檔案、別名、特定父套件選擇器以及相依性移除都會參與相同的建置身分識別，而不會轉換為其他套件管理員的規則。變更相同路徑上的封存檔位元組會使重用失效；位於另一個暫存路徑上的相同簽出則不會。本機覆寫封存檔必須保留在選定的工作區內，並維持其已驗證的位元組。

可透過 npm 安裝的原始碼套件組合則是不同的輸出格式，其支援的覆寫形式較為有限。特別是 pnpm 的 `parent>child` 僅針對直接子套件，而 npm 的巢狀覆寫也會影響更深層的後代套件。Omnitron 會拒絕不支援的轉換，而非擴大其影響範圍。限定版本的本機封存檔同樣需要經過檢查的發行版本路徑：

```bash
omnitron release build <project>
```

這會為選定的目標封裝已驗證的已安裝圖表，並不會放寬原始碼、鎖定檔案、封存檔或執行時期的准入檢查。請參閱原生的 [pnpm 覆寫語意](https://pnpm.io/settings/dependency-resolution#overrides)與 [npm 套件組合覆寫語意](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)。

### 將儲存庫身分與憑證分開 {#keep-repository-identity-separate-from-credentials}

儲存庫位址會成為 CLI、Console 與匯出資訊清單中的公開建置出處。請使用 Git 憑證輔助程式或 SSH 代理程式進行驗證。發行版本建置會在複製或記錄這些位址之前，拒絕包含 HTTP 使用者資訊、密碼、查詢參數或片段的遠端 URL。一般的 SSH 使用者名稱與本機儲存庫路徑仍受支援。

現有不安全或格式錯誤的資訊清單會被回報為**無效的資訊清單（invalid manifest）**，並附上安全的拒絕原因；不會將其呈現為未完成的建置。目錄會扣留其原始中繼資料，包括內嵌的產生器資訊清單。准入檢查會驗證相同的身分識別，而不會變更其釘選的位元組。請還原已驗證的原始資訊清單，或使用不含憑證的遠端位址建立新的發行版本；編輯選定的資訊清單會使其摘要失效。

### 獨立的專案操作 {#independent-project-operations}

專案團隊可以從 CLI 或 Console 中的 **Releases → Build** 提交控制器建置。兩者都會提交至相同的 Netron 服務。傳回的工作 ID 會在各用戶端之間識別該項工作。關閉用戶端後，工作仍會由控制器監督執行。

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

執行 `omnitron --json release preflight` 可檢查已安裝的工具、建置插槽與發佈支援。Console 建置對話框會讀取相同的能力資訊，並相容於僅有單一獨占建置器的舊版控制器。不同專案可以同時進行建置。重複提交會被拒絕並傳回現有的工作 ID，可使用該 ID 來追蹤或取消工作。控制器預設最多同時啟動兩個建置，在單 CPU 建置器上則為一個。請在執行個體設定中設定 `releaseBuildConcurrency`，以符合 CPU、記憶體、磁碟與測試服務的容量。其餘專案會依提交順序排隊等候。取消排隊中的工作會在安裝或執行前將其移除。每個執行中的工作都有各自獨立的原始碼目錄、記錄檔、程序群組與取消訊號。

排隊中與執行中的工作會顯示在專案的 **Releases** 檢視中。全域工作區則會顯示跨專案的執行中工作。操作人員可以取消單一工作，檢視者則可檢查其進度。環境覆寫需要管理員權限。工作歷史記錄會保留環境變數名稱，並省略其值。控制器重新啟動後，最終資訊清單會復原結果。未完成的工作會被標記為已中斷，並可供檢查；請使用新的提交來重試。

#### 部署合格的發行版本 {#deploy-a-qualified-release}

請在符合執行目標（包括 Node 可執行檔、ABI 與 libc）的機器上進行建置。前景的 `release build` 進入點支援在沒有運作中控制器的隔離 CI 建置器上執行。設定好的共用 S3 相容發行版本存放區可在建置器與控制器之間傳遞合格的發行版本。索引會在所有位元組都到達後發佈。目前的寫入器會透過 SHA-256 位址定址每個酬載，並使用條件式 S3 PUT 提交格式 2 索引。在相同 ID 下擁有不同建置的並行發佈者無法覆寫勝出的酬載。同一建置的並行量測結果則會與目前索引合併。讀取器在安裝發行版本前會驗證每個酬載與資訊清單。

在啟用格式 2 寫入之前，請先升級發佈至共用存放區或從中共用存放區提取的控制器。目前的讀取器也支援格式 1。未變更的舊版索引會維持為格式 1；更新其內容或執行修復時，則會發佈已驗證的格式 2 快照。已安裝的應用程式會使用其本機選取項目。S3 端點必須支援條件式 PUT 與強式 ETag。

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

當控制器宣告已設定的目的地時，**Releases → Build a release** 會提供 **Publish verified build to shared store** 選項。兩個用戶端都會提交相同的工作。發佈作業會在所有關卡通過且要求的構件建置完成後開始。最終收據包含索引的 SHA-256。若控制器遺失回應，請檢查工作並使用 `release push <id>` 協調已完成的建置。隔離的建置器仍可執行前景建置，並從已設定的機器使用 `release push` 發佈其檢查後的目錄。

**Releases → Deploy** 與堆疊的發行版本對話框皆可接受目錄選取或精確的發行版本 ID。初始檢查為唯讀。**Fetch and verify** 會將缺少的發行版本傳輸至控制器目錄，並重複進行目標准入檢查。準備作業也會為本機堆疊暫存已安裝的封存檔。不同堆疊的操作人員若要求同一個缺少的發行版本，將會共用下載。不完整的本機目錄會保持原狀以供調查。明確執行 `stack start --release` 時，可自行從已設定的存放區擷取；自動恢復則會使用已安裝的選取項目。

在啟動期間，互動式 CLI 與 Console 會顯示所選專案、堆疊與發行版本不斷變動的節點與應用程式觀測狀態。在執行繼續進行的同時，對話框可開啟該堆疊。傳輸完成或進度摘要無法使用，並不代表啟動已完成。部署後，請檢查啟動收據與應用程式就緒狀態。復原會透過相同的准入與啟動操作，使用前一個已驗證的發行版本。當遷移變更了持久化資料時，請檢查資料庫相容性並保留堆疊專屬的復原點。

建置插槽與部署租約保護不同的資源。在互不重疊的節點上，專案可獨立部署。不可變部署在共用節點上最多會等待五分鐘，以等候已識別的寫入器完成。可在堆疊宣告中將 `settings.deploymentLeaseWaitSeconds` 設定為 0 到 1800；設為 0 時會立即回報爭用。`stack progress` 與 Console 部署檢視會顯示被佔用的節點及持有該節點的堆疊。在等待期間，其他已取得的節點會被釋放。發生爭用後的第一次變更前，會先進行新的准入檢查。未解決的遠端命令需要進行檢查。對於不可變部署，所有目標節點都必須可連線才能取得其租約。

控制平面設計說明了共用主機的所有權邊界與故障情境。[多專案部署稽核與設計](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### 檢查遷移出處 {#inspect-migration-provenance}

應用程式構件會在 `artifacts[].packageSource` 中記錄其所屬的 Git 套件。`migrations` 對應表會識別受追蹤的遷移檔案；`migrationPrograms` 則會識別明確宣告的進入模組，包括檔案名稱中不含 `migrations` 的登錄檔。

每個宣告的進入點都會記錄來源路徑、Git blob 與 SHA-256，以及來自實際打包閉包的編譯路徑與 SHA-256。建置器會使用與部署相同的資料庫所有權與堆疊覆寫設定。使用 `--for <stack>` 時，會記錄該堆疊的宣告；未指定堆疊時，則會合併已設定的堆疊並拒絕衝突的繫結。它會驗證實體檔案與已提交的原始碼位元組，而不會評估應用程式或遷移程式碼。

程式出處無法證明資料庫中實際執行過哪些遷移，也無法清點每一個匯入的原始碼檔案。新增遷移時登錄檔可能會變更；其指紋與不可變的遷移檔案對應表分開記錄。共用的 Kysera 執行器仍負責將已套用的遷移主體與資料庫歷史記錄進行比對。匯入的應用程式會保留產生器的記錄。舊版構件中缺少記錄表示**未知（unknown）**，而空的遷移檔案對應表並不能證明不存在遷移程式。

### 在不執行的情況下檢查封存檔 {#inspect-an-archive-without-running-it}

當工具需要離線檢查已編譯的模組、原生二進位檔或靜態資產時，請使用公開的 `@omnitron-dev/omnitron/release-archive` 進入點：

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

請獨立於受檢查的存放區之外，從經過審查的發行版本選取項目取得 `trustedManifestSha256`。結果包含取用端構件、其原始產生器與目標、已驗證的閉包，以及每個要求檔案的大小與 SHA-256。預設存放區可透過 `releasesRoot` 覆寫。

檢查作業會重用發行版本載入、有限度解壓縮與完整閉包驗證機制。它接受與檢查機器不同的目標，且絕不會匯入應用程式程式碼、啟動擁有者或記錄安裝。要求的檔案必須是實體一般成員。雜湊計算採串流方式進行；`includeContents` 可選擇包含檔案內容，單一檔案上限為 4 MiB，單次要求上限為 16 MiB。除了啟動進入點之外，最多可要求 64 個檔案。無論成功或失敗，私有的暫存複本都會被移除。現有完整樹狀結構驗證器的資源限制仍然適用。

這僅能證明封存檔相對於受信任資訊清單的完整性，並不代表部署權限、已通過的發行版本關卡、應用程式行為或遷移安全性。缺少已記錄之已編譯啟動點、閉包或目標的舊版封存檔將被拒絕。共用載入器會驗證所選發行版本中的所有封存檔，因此缺少或損毀的同層構件也會導致檢查被拒絕。

### 符合執行目標 {#match-the-execution-target}

經過檢查的應用程式封存檔包含其編譯後的程式碼、正式環境相依套件、已安裝的選用套件以及解析後的同級相依套件（peers）。請使用目標作業系統、架構、Node 二進位執行檔與 libc 來建置它。`omnitron release show <release>` 與 **Releases → Built with** 會顯示該目標。較舊的資訊清單則顯示 *Target not recorded*。JSON 輸出也會包含 Node 執行檔的摘要。

應用程式擁有其完整的 SDK 與啟動轉接器（bootstrap adapter）。本機與遠端安裝會保留相同的封存相依性圖譜：套件位元組、同級相依套件、選用相依套件與模組識別均維持為建置時所准許的內容。獨立更新的擁有者（owner）會提供程序監管與確切的 Node 執行檔；它不會取代應用程式的 Titan 或 Omnitron 套件。應用程式 SDK 提交與擁有者提交是各自獨立的識別，且可以有所不同。

這兩條路徑均使用相同的有限封存解壓縮與閉包驗證（closure verification）。在執行前，它們會驗證封存摘要與大小、編譯後的啟動進入點、私有套件圖譜、完整承載（payload）、目標環境以及允許的 Node 選項。經過檢查的傳遞作業會在離線狀態下執行，不會安裝相依套件或重新繫結圖譜。若出現不相符情形，系統會拒絕該操作並回傳原因；請針對所需的目標重新建置，或修復所宣告的輸入，而不要修改已安裝的封存檔。

遠端准入與經過檢查的傳遞作業會使用相同的已驗證原生擁有者探測（probe）。它會驗證已註冊的監管程式、運作中的程序、密封執行時期以及私有 Netron 常駐執行協定 1。該探測會獨立於控制器與 SSH 登入 shell，直接使用擁有者的實際 Node 執行檔來量測目標環境。准入檢查會將平台、架構、Node 版本、原生 ABI、執行檔 SHA-256 與 libc 與每個構件（artifact）的產生者進行比對。相符的框架提交無法替代此證據；不同的框架提交反而是有效的。

接收端後端會從其受認證的執行時期提供解壓縮器；擁有者則提供執行繫結。在傳遞、註冊與啟動前，系統會檢查擁有者 ID、PID 與控制器世代（epoch）。未知的協定、耦合的常駐程式（daemon）或變更的授權都會拒絕該操作。這些檢查保留了既有的角色與接收端隔離（recipient-fencing）要求；它們並非跨節點交易。較舊的擁有者可以執行其應用程式自身的相容 SDK，而無須宣告較新的啟動回執能力。

選用的 `NODE_OPTIONS=--max-old-space-size=<MiB>` 設定必須與封存檔中記錄的值相符。額外的模組路徑、載入器與預載項目無法獲得認證。發布啟動驗證會以有限批次檢查 Git 樹狀結構，凍結應用程式驗證會在單次掃描中計算 `treeSha256`（而傳統啟動則會略過多餘的前置內省驗證），且在啟動後，擁有者會驗證應用程式進入點、執行時期與已安裝的檔案樹。啟動回執讓 CLI 與 Console 能夠區分傳遞歷史記錄與程序實際正在執行的發布版本。

### 在遺失回應後解讀遠端啟動狀態 {#remote-start-evidence}

中斷的連線會留下兩個各自獨立的問題：接收節點是否已經啟動應用程式？控制器能否確認目前正在執行哪一個發布版本？在重複執行啟動前，請先檢查接收端的啟動回執、上線應用程式數量以及應用程式健康狀態。

在遺失 SSH 回應後，控制器可以讀取接收端的限定範圍診斷資訊。它能區分待處理結果、逾時、常駐程式連線遺失以及組態變更。部分啟動可能包含上線應用程式的數量。原始 CLI 輸出則會保留在接收節點上。

當唯一尚未完成的檢查為最初的 Docker 健康探測時，佈建作業最多可等待兩分鐘。在安裝應用程式之前，它會檢查相同的容器識別以及完整的佈建結果。

### 釘選本機堆疊 {#pin-a-local-stack}

本機堆疊可以將其應用程式碼與開發者簽出（checkout）目錄分離。其選定的發布版本會識別未來啟動時所使用的封存檔與資訊清單。已註冊專案的組態仍會提供其工作目錄、環境、資料位置與基礎設施。從未選定過發布版本的堆疊則會繼續從其工作樹（working tree）啟動。

准入檢查會將組態的來源輸入與發布提交進行比對。相對匯入可能會存取同一存放庫中任何位置的同層組態或共用檔案；這些檔案與隨附的組態目錄都會參與檢查。使用到的符號連結（symbolic link）及其解析後的目標都會參與其中：僅變更連結本身無法在目前位元組相同的情況下靜默改選另一份組態。每個使用到的連結都必須受到追蹤，包含目錄路徑中的連結；其解析後的目標必須留在同一存放庫內，且不能是被忽略的來源輸入。相同的規則也適用於隨附組態檔所使用的連結。未追蹤或逸出存放庫的連結、被忽略的目標、存放庫外部的匯入程式碼，以及未具備自身已驗證繫結的 Git 子模組內來源，都會導致准入遭拒。

輸入清冊錯誤會停止準備作業；它不會靜默縮減受檢查檔案的集合。一般的被忽略執行時期檔案（例如由組態明確讀取的機器本機密鑰）仍屬於執行時期輸入，其位元組不會針對發布提交進行驗證。此例外不會使被忽略的匯入程式碼或使用到的符號連結之被忽略目標成為可准入項目。來源回執不會認證受信任的組態程式碼所能讀取的每一個外部檔案或服務。

1. 針對本機執行目標建置專案發布版本。每個應用程式都需要一個已封裝的進入點與完整的正式環境相依性圖譜。啟動型應用程式（bootstrap apps）必須解析其自身相容的 Titan 與 Omnitron 轉接器。預設情況下，封裝的啟動進入點為 `dist/bootstrap.js`。請設定應用程式的 `releaseEntry`，以選取其套件內不同的已編譯 JavaScript 檔案。
2. 執行 `omnitron --json stack prepare-release <project> <stack> <release>`。準備階段會驗證封存檔並將其暫存於私有目錄中。此步驟可在堆疊服務流量期間執行。成功的準備作業可能會回報 `prepared: true`、`ok: false`、`state: "requires-stop"`。這代表檔案已就緒，但使用中的應用程式仍在使用先前的程式碼。對於獨立擁有的本機堆疊，`declarations: "refresh-required"` 表示控制器需要先取得來自此特定候選版本的宣告，才能審查保留項目。管理員可在目前部署提供服務時執行 `omnitron topology refresh <project> <stack> --release <release>`。請檢查任何個別應用程式的擷取失敗。再次檢查准入狀態，並在排程停止前執行 `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` 以檢視實際資源。需要停止的配置仍會回報該狀態。
3. 從 `omnitron --json stack status <project> <stack>` 記錄目前的選定項目，並協調應用程式維護時段。若要讓資料庫與其他堆疊容器繼續執行，請檢視 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`，接著以相同模式加上 `--review <digest>` 執行。這會停止應用程式、停用自動恢復，並保留基礎設施擁有權與選定的發布版本。繼續操作前請確認每一份停止回執。僅當經審查的計畫包含容器移除時，才省略 `--keep-infrastructure`。請保留先前的發布版本或工作樹以便進行復原。
4. 執行 `omnitron stack start <project> <stack> --release <release>`。驗證應用程式就緒狀態與特定來源的健康檢查。後續的一般啟動（包含控制器復原）都會選取相同的資訊清單。專案重新載入會保留實體發布進入點。

控制器會將選定的 ID 與資訊清單 SHA-256 儲存在 SQLite 中。當應用程式的定義變更時，擁有者會維持應用程式處於隔離（fenced）狀態。如果擁有者在切換期間遺失確認訊息，請先檢查堆疊狀態，再發出明確的啟動指令以完成操作。發布內容若遭變更或遺失，將會阻擋啟動。

在測試控制器當機復原前，請確認新世代的 `execution.recovery.status` 為 `ready`。停止或啟動應用程式會使先前的憑證失效。若在產生下一張憑證前發生當機，常駐擁有者會繼續為其應用程式提供服務，而監管程式則會等待協調。請參閱[後端當機後的復原](./backend-handoff.md#recovery-after-a-backend-crash)。

若要復原（roll back），請確認受影響的應用程式已停止，並使用先前的發布 ID 執行相同的啟動命令。如果原始來源是工作樹，請使用 `omnitron stack start <project> <stack> --working-tree`。此選擇會影響後續的重啟。停機期間發生的資料庫遷移、外部寫入與事件都需要各自獨立的相容性與復原計畫。程式碼復原並不會還原那些資料。

本機釘選需要在 macOS 或 Linux 上連線至獨立的執行擁有者，並具備建置時記錄的 Node 執行檔摘要。由另一個控制器擁有的配置會從該控制器取得其發布版本。提供可變動工作樹靜態目錄服務的本機閘道器無法使用此發布版本選取機制。依賴封存檔外部指令碼或符號連結的應用程式，必須先封裝該相依項目才能進行釘選。

### 變更本機堆疊的應用程式 {#changing-a-local-stacks-applications}

當本機堆疊新增或移除應用程式時，請使用相同的發布準備、經審查的停止與明確啟動流程。未釘選的開發堆疊會對其已註冊的組態使用相同的擁有者合約。擁有者必須公告 `stoppedStackReconciliation@1`。CLI `stack prepare-release` 與 Console 的發布准入畫面會顯示哪些保留的註冊將被汰除（retired）。較舊的擁有者會在選定的發布版本變更之前回報所需的擁有者升級。

1. 保留先前的組態、發布版本與資料復原計畫。準備新的組態與發布版本，包含任何匯入應用程式的完整產生者封存檔。單憑共用背景工作程式（worker）的指令碼雜湊值並無法釘選其所匯入的 SDK。
2. 審查並完成**整個舊堆疊**的停止作業。其保留清冊包含已從目標組態中移除的應用程式。當資料庫與其他容器必須保留時，請使用 `--keep-infrastructure`。
3. 明確啟動新的發布版本。擁有者會驗證確切的已停止世代、釋放過時的來源監看（source watches）、更新保留的定義，並汰除目標圖譜之外的註冊。接著它會准許正常的依相依順序啟動。記錄檔、構件與基礎設施均會獲得保留。
4. 驗證每個應用程式觀測到的發布版本與健康狀態。在控制器中斷後，請檢查實際的擁有者狀態並明確重試選定的啟動。冷復原（cold recovery）會讀取相同的 SQLite 選定項目。開機與自動恢復絕不會自行移除保留的應用程式。

若要復原，請停止目前的堆疊、還原先前的組態並明確選取其先前的發布版本。先前汰除的註冊會從那些原始的密封構件重新建立。過時的計畫、未確認的程序結束、未完成的操作或失敗的持久寫入都會阻擋此轉換；不會被視為成功移除。

對於在公告 `stoppedStackReconciliation` 的接收端上進行可逆的單一應用程式擴展，`omnitron stack check-release` 與 `omnitron stack start` 接受 `--infrastructure preserve --add-application <name>`（適用於沒有啟動相依性或遷移的單一獨立應用程式）以及 `--return-expansion <digest>`（搭配 `--deployment-review`）以乾淨地還原。

如此一來，獨立的開發堆疊便可提供 HMR，同時共用服務堆疊能維持其密封的產生者圖譜。拆分既有的混合堆疊仍然需要對屬於該舊堆疊的所有應用程式執行一次經審查的停止作業。這並不提供持久且公開的單一應用程式停止或來源選取功能，也不會在未審查其影響的共用服務的情況下讓整個堆疊的切換變得安全。

### 開發模式與已選取的發行版本 {#development-mode-and-a-selected-release}

本機堆疊可以執行其已註冊的工作樹（working tree）或已選取的發行版本。
本機主機、作為 `cwd` 使用的專案檢出目錄，以及 `watch: true`，都不代表
正在執行的程式碼來自該檢出目錄。請檢查每個應用程式觀測到的發行版本身分與進入點。
封裝後的靜態 Web 伺服器不會執行 Vite，也不提供 HMR；編輯檢出目錄無法更新該伺服器。

目前的持久性選取設定會套用至**整個堆疊**。
`stack start --working-tree` 會變更該堆疊中所有應用程式後續的啟動方式，
且必須先經過審查並停止該堆疊。`project reread` 會保留已選取的發行版本。
目前尚未提供在工作樹與發行版本程式碼之間進行個別應用程式的持久性切換機制。
請勿私自替換已安裝的酬載（payload）或重新定義擁有者（owner）進入點來模擬這種切換：
這會繞過選取機制，且在復原時可能會遺失變更。

可靠的個別應用程式轉換機制，需要在啟動、重讀與診斷中使用相同的持久化來源選取設定，
並搭配限定於所選應用程式的擁有者轉換。它必須保留其他程序的身分識別、在控制器中斷後仍能維持狀態，
並保留先前的來源以供回滾。在該契約實作並通過驗證之前，
包含共用科學運算服務或正式環境服務的堆疊，絕不可為了修復前端問題而切換至開發模式。

### 使用來自其他專案的應用程式 {#use-an-application-from-another-project}

取用端（consumer）可以釘選來自獨立建置的產生端（producer）發行版本中的某個應用程式。
該產生端發行版本必須已存在於控制器的發行版本存放區中。請使用 `omnitron --json release show <release-id>`
取得其 ID 與確切的 `manifestSha256`；Console 會在 **Releases → Built with → Manifest SHA-256**
下顯示相同的摘要值。請在取用端組態中記錄這兩個值：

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

透過一般的 `omnitron release build` 指令建置取用端。它會檢查產生端閘道（gates）、
封存檔大小與摘要、凍結進入點、套件來源與執行目標。缺少這些紀錄的舊封存檔無法匯入。
取用端別名只會變更其堆疊中的應用程式名稱，不會重新建置封存檔或替換產生端的 SDK。
取用端會完整攜帶產生端的資訊清單（manifest）位元組及其封存檔，因此即使獨立的產生端發行版本
日後從存放區中移除，取用端仍能維持自給自足。巢狀匯入會保留每個產生端參照及其獨立的閘道檢查結果。

在 **Releases → Artifacts** 中展開應用程式的來源，即可查看其產生端儲存庫與提交（commit）、
SDK 提交、目標與資訊清單鏈。CLI 文字與 JSON 輸出都會顯示相同的個別應用程式來源資訊。
取用端的頂層來源欄位仍描述其自身的建置。這些屬於已記錄的建置輸入；目前的啟動觀測結果
仍保留在 **Deployment state** 中。

匯入的應用程式目前使用經驗證的**本機**發行版本安裝流程。請依照前述步驟準備並選取取用端發行版本。
產生端的 Node 執行檔、ABI 與平台必須與本機執行擁有者相符，且其自身的配接器（adapter）與相依套件
必須保留在封存檔內。其預設工作目錄為已安裝的套件目錄。明確指定的 `cwd` 可以指向外部可變資料，
但不得從開發檢出目錄重新引入執行時期程式碼或相依套件。`releaseFrom` 項目也不能同時覆寫
`bootstrap`、`script`、`releaseEntry`、`releaseRoot` 或啟用監看器（watcher）。

準備階段會驗證程式碼，而不會執行產生端的啟動程序（bootstrap）。在透過正常的應用程式生命週期
取得其宣告之前，前置條件與拓撲詳細資訊仍屬未知；未解析的匯入將會明確回報。
替換已選取的發行版本時，遷移（migration）檢查會比對實際的產生端套件及其現有的遷移檔案。
若缺少先前的來源出處資訊，或已套用的遷移檔案遭到變更，更新將會被阻擋。

匯入應用程式的遠端部署會在進行佈建或註冊變更之前遭到拒絕。遠端部署需要由產生端擷取的部署宣告
與相容的遠端擁有者；本機匯入並不會授予這些能力。較舊的本機擁有者可能會執行已驗證的套件，
但不會回報啟動回執（launch receipt）。已選取的發行版本與經過檢查的檔案仍是有用的證據，
但兩者都不會被呈現為已確認的目前程序身分。

### 在本機 Docker 服務中掛載發行版本產物 {#mount-a-release-artifact-in-a-local-docker-service}

當閘道（gateway）等服務需要使用隨附於應用程式產物中的檔案時，請使用 `infrastructure.artifactVolumes`。
例如，閘道可以提供名為 `web` 的已釘選應用程式中的 `dist/public` 目錄：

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

在 `apps` 中宣告 `web`。當由閘道提供其檔案且堆疊不應啟動 web 程序時，請設定 `enabled: false`。
發行版本建置器會納入參照的產物、檢查掛載宣告，並記錄任何已宣告的遷移程式。
建置第一個取用端發行版本不需要有正在執行的堆疊或既有的取用端安裝。

在啟動堆疊之前，請先準備並選取取用端發行版本。Omnitron 會驗證已安裝的酬載，
並將其目錄以唯讀方式掛載至 `target`。CLI 與 Console 中的堆疊診斷會列出仍在等待選取的
應用程式、服務與目標路徑。拓撲視圖在產物安裝完成前即可顯示已宣告的服務。

### 讀取執行中應用程式的來源出處 {#read-the-executing-applications-origin}

已封裝的應用程式可以使用公開的 `@omnitron-dev/omnitron/runtime` 進入點，
將其持久化輸出與啟動時核准的位元組關聯起來。正常的 Omnitron 啟動程序會在即時（eager）
提供者初始化之前，透過 Titan 相依性注入提供 `RUNTIME_CONTEXT`。這不會讓 Titan 本身增加對 Omnitron 的相依性。

`InstalledRuntimeContext` 具有兩個明確的狀態：

| 狀態 | 意義 | 應用程式行為 |
| --- | --- | --- |
| `verified` | 已編譯的進入點、已安裝的酬載、SDK 繫結、Node 執行檔與允許的選項均符合私密安裝回執。 | 隨同新的輸出一起記錄產生端與取用端身分。 |
| `unavailable` | 開發環境或舊版安裝沒有相容的來源出處契約。 | 回報未知來源出處，或拒絕需要來源出處的操作。 |

格式錯誤的中繼資料、遭到變更的酬載或不符合的執行時期，都會拋出 `RuntimeOriginVerificationError`。
這些失敗情況絕不會退化為 `unavailable` 內容。經過驗證的啟動子程序必須從同一個經過檢查的安裝中載入
已編譯模組。工作樹開發模式則保留其一般的載入路徑。

已驗證的內容包含 `producer`（`ArtifactIdentity`）、`consumer`、`entry`、
`payloadSha256`、`executableSha256` 與 `observedAt`。匯入的產物會保留原始產生端的發行版本、
資訊清單、封存檔、專案提交與 SDK 提交。取用端則會分別記錄已選取的發行版本與應用程式別名。
本機準備與遠端回執產生均使用相同的來源出處對應。當相容的擁有者驗證取用端繫結時，
CLI 與 Console 會將其應用程式分組在該已選取的發行版本下，並在展開的證據中保留每個原始產生端。
因此，同一個取用端發行版本中的不同產生端不會被誤判為衝突的部署。缺少或格式錯誤的取用端證據
絕不會成為已確認的選取；舊版啟動回執仍保留其原始意義。
遠端匯入仍受限於前述的部署限制。

`ownerAttestation` 明確為 `null`：啟動時的酬載驗證並非程序擁有者啟動回執，也不是對執行中記憶體的持續驗證。
較舊的擁有者可能會執行應用程式，但不會回報其啟動身分。應用程式 SDK 無法自行新增擁有者不支援的能力。

針對獨立編譯的腳本，請在開始工作前呼叫 `verifyInstalledRuntime(new URL(import.meta.url))`。
這會驗證實際的腳本進入點；環境變數、來源檢出目錄的 Git HEAD 與套件版本皆無法作為替代。
瀏覽器 DTO 可以使用來自 `@omnitron-dev/omnitron/runtime/identity` 的 `ArtifactIdentity`、
`assertArtifactIdentity` 與 `parseArtifactIdentity`，而無須匯入檔案系統或程序 API。
解析僅會驗證六個身分欄位；它不會核准產物，也不能證明呼叫端提供了真實的中繼資料。

針對資料收集器，請在開啟外部串流之前先使用此內容提交一個擷取工作階段（ingestion session），
並在後續的下游處理中保留該工作階段身分。請勿使用目前彙總器的執行時期資訊來重新標記歷史資料列
或其他產生端的訊息。請明確保留缺失的歷史證據狀態。

### 封裝專案專屬的發行版本 {#package-a-project-specific-release}

當專案需要加入自己的已簽署資訊清單或原生產物時，請使用無頭（headless）的
`@omnitron-dev/omnitron/release-archive` 進入點。請先將核准的檔案填入全新的暫存目錄（staging directory），
並在加入您的資訊清單之前產生雜湊值。

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` 會拒絕符號連結（symlinks）。封存檔寫入器也支援用於相依關係圖的內部相對連結、
會排序項目、保留可執行權限位元，並移除檔案系統時間戳記。當兩個建置器同時完成時，
獨占建立（exclusive creation）機制會保護既有的發行版本不被覆寫。

## 建置與檢查 {#build-and-inspect}

註冊專案並提交其 `pnpm-lock.yaml`。所選定的專案 commit 會決定控制器如何取得框架。

- **套件登錄庫。**在工作區匯入端（importer）中宣告 `@omnitron-dev/omnitron`。控制器會解析專案的登錄庫設定、比對原始封存檔與 lockfile 的 SHA-512 摘要值、驗證其共同來源 commit，並檢查已安裝的套件檔案。不需要在旁放置 Omnitron 簽出複本。封存檔必須包含完整的 `gitHead`；缺少該憑證的舊版套件無法確認其框架 commit。登錄庫憑證屬於套件管理員設定，而非發行資訊清單（release manifest）。
- **已提交的框架封存檔。**工作區可以在 Git 中釘選本機框架 tarball。請使用 `--omni-commit <sha>` 提供確切的來源 commit。發行建置器會從所選來源獨立建置該 commit、將套件內容與封存檔進行比對、檢查其 lockfile SHA-512 摘要值，並驗證已安裝的套件檔案。不強制要求託管服務供應商或分支名稱。使用端專案撰寫的資訊清單本身無法確立套件來源。
- **連結的簽出複本。**進行框架開發時，請將工作區連結指向單一 Omnitron 簽出複本。控制器會從其乾淨的複製複本（clean clone）建置已連結的套件。混用連結套件與登錄庫框架套件會導致建置失敗。

### 讀取建置結果 {#read-the-build-result}

保留的資訊清單代表封裝已完成，並不代表該發行版本已通過檢查。CLI 與 Console 會解讀同一份已記錄的閘門（gate）與產物（artifact）結果。只有當所有已記錄的檢查皆通過且沒有任何產物失敗時，`release build` 才會以 **0** 結束；若有檢查或產物失敗則回傳 **1**；當缺少檢查或檢查未完成（包含 `--skip-gates`、逾時與遭終止的檢查）時則回傳 **2**。失敗狀態的優先順序高於未完成的檢查。訊號（signal）與較早期的建置例外狀況則維持其原本的非零結束代碼。

Console 會將未成功的建置標記為失敗、顯示具體的閘門或產物失敗原因，並保留其發行 ID、資訊清單、記錄檔與個別結果以供診斷。建置檢查通過並不代表已授權部署：選擇該發行版本時，仍會執行目的地、來源、執行時期、角色與生命週期准入檢查。

### 選擇 SDK 來源 {#choose-an-sdk-source}

儲存庫位置與信任機制是各自獨立的考量。Omnitron 使用 Git 而非託管服務供應商的 API 來檢查原始碼歷史紀錄。GitHub、GitLab、私有伺服器、鏡像站與本機儲存庫皆採用相同的規範。官方套件的儲存庫是由其中繼資料提供的預設值，而非平台強制要求。

請在工作區 `package.json` 中既有的發行閘門旁保留專案預設值：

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

`repository` 會選擇實際的 SDK 來源。`ref` 為選填欄位：完整的 `refs/heads/...` 會要求確切的 commit 必須屬於該分支；完整的 `refs/tags/...` 則會要求其符合該標籤。省略此欄位並不代表預設為 `main`。設定會從所選定的專案 commit 讀取。來源選擇遵循單一順序：建置覆寫、已提交的 `omnitron.framework`，最後是已鎖定框架套件的儲存庫中繼資料。沒有儲存庫中繼資料的舊版套件會使用建置器套件所宣告的儲存庫。除非明確指定來源，否則連結開發模式會使用其連結的簽出複本。無效的明確設定會直接失敗，而不會在背景自動改選其他來源。

針對單次建置明確指定的覆寫設定會取代上述選擇：

透過 Console 或 RPC 選擇其他 SDK 儲存庫或提供任何非空的環境變數覆寫時，必須具備有效的管理員工作階段，且在建置開始前建立持久性的稽核意圖（durable audit intent）。Git、套件管理員或直譯器的來源指令碼與環境設定，可能會以控制器的作業系統使用者身分執行程式碼。稽核只會記錄環境變數名稱，絕不會記錄其值。空的環境物件不構成覆寫。維運人員仍可使用已提交的來源設定與現有的控制器環境來建置已註冊的專案。本機 CLI 會以呼叫該指令的作業系統使用者現有權限運作；環境驗證依然適用。

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

整合項目與瀏覽器表單可使用來自 `@omnitron-dev/omnitron/release-source` 的純函式 `parseFrameworkSource` 來驗證相同的請求。它會回傳 `FrameworkSource` 規範並拒絕未知欄位、語意不明的參照（ref）與憑證；它不會擷取程式碼，也不會授予建置權限。

Console 建置對話方塊會在 **SDK source** 下提供相同的選項。一般建置不需要填寫額外欄位。CLI 與 Console 會在建置進度中回報所選的儲存庫、ref 與確切 commit。覆寫設定會隨建置請求一同記錄，產生的資訊清單也會保留已解析的儲存庫、確切 commit 以及任何必要的 ref。若目前沒有管理員存取權限，或較舊的控制器未回報支援此功能，Console 會停用覆寫選項；這些舊版控制器會維持其原本的來源選擇行為。
憑證必須保留在 Git 的 SSH 代理程式或憑證協助工具（credential helper）中；包含密碼或 HTTP 權杖的 URL 會在記錄請求之前就被拒絕。

登錄庫下載會使用 pnpm 本身的設定、驗證機制與 HTTP 用戶端。乾淨的所選工作區會提供 `pnpm-workspace.yaml` 與 `.npmrc`；使用者設定則會提供憑證，包含僅限使用者設定的 `tokenHelper` 指令。範圍（scope）登錄庫、TLS 與代理伺服器選項遵循與凍結安裝（frozen install）相同的優先順序。下載驗證絕不會執行套件生命週期或 `.pnpmfile` 掛鉤。原始壓縮位元組必須先符合已提交的 SHA-512 摘要值，其內容才能用來確立套件身分。

請在未設定 `GIT_DIR` 或 `GIT_OBJECT_DIRECTORY` 等 Git 儲存庫或物件重新導向的一般環境中執行控制器。由於這類覆寫可能會改變受檢查的儲存庫對象，來源驗證會拒絕這些設定。發行執行器會繼承周遭環境變數鍵值。若內部登錄庫請求需要移除某個鍵值，會在啟動背景工作程式（worker）前遭到拒絕；部分環境並不會被視為隔離的程序環境。Git 憑證協助工具與 SSH 設定仍可正常使用。

### 從本機來源建置 {#build-from-local-sources}

已註冊專案的本機 Git 簽出複本會提供其選定的 commit；不需要連線至可用的專案託管服務即可複製這些本機輸入。當該 commit 僅存在於建置機器上時，請明確使用本機 SDK 儲存庫：

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

建置器仍會建立乾淨的複製複本、執行凍結安裝與已宣告的閘門，並驗證封存檔內容。您仍需事先備妥相依套件或具備可連線的登錄庫；選擇本機 Git 並不會讓缺少的套件憑空可用。若要進行完全離線的建置，請先準備好這些相依套件與任何閘門測試夾具（fixture）。

來源發佈狀態屬於建置時期的獨立觀察項目。本機儲存庫即使尚未發佈至遠端，仍可作為有效的建置輸入。網路故障或無法取得祖先紀錄屬於**未驗證（unverified）**，而非該 commit 尚未發佈的證據。僅憑快取的遠端追蹤分支並不足以證明已發佈。堆疊的 `release.requireOnRemote` 原則決定部署時是否必須確認遠端已發佈。若省略此設定或設為 `false`，發佈便不是先決條件；但發行版本仍須符合其他所有要求。若明確設為 `true` 則會強制執行，包含匯入的產生端（imported producers）。來源覆寫不會跳過閘門、總和檢查碼驗證或該原則。這些狀態絕不代表應用程式目前的執行位置。離線使用時也必須確保所選來源、相依套件與已宣告的閘門在該環境中皆可使用。

在 Console 的 **Releases → Built with** 以及 CLI 指令 `omnitron release show` 中，皆可查看框架來源與套件數量。在 CLI 上加上 `--json` 即可檢查已記錄的 npm 版本與完整性摘要值。在遠端堆疊上，來自登錄庫的發行版本需要經過驗證的執行擁有者（execution owner）與相容的 Node 目標環境。其應用程式 SDK 仍維持產生端所識別的確切封裝相依圖；它不需與執行擁有者共用相同的 SDK commit。單獨升級後端可能會讓較舊的執行擁有者繼續管理應用程式。

發行准入檢查會透過與安裝相同的已註冊 SSH 憑證、主機驗證與私有 Netron 端點取得原生證據。它不會從公開的守護行程（daemon）版本推斷相容性，也不會要求應用程式必須使用控制器的 SDK。目前的遠端受管擁有者探測器支援 Linux systemd 安裝環境；本機安裝則會驗證本機主機上的常駐擁有者與原生執行檔。若擁有者或控制器授權發生變更，該證明隨即失效。在進行任何移轉或重新啟動應用程式之前，若擁有者無法使用、目標環境不完整或守護行程處於耦合狀態，皆會遭到拒絕。請修復上述狀況並重新執行發行檢查；僅變更建置戳記並無法確立相容性。

釘選 `--project-commit` 即可重現建置。對於連結來源，`--omni-commit` 用於指定修訂版本；對於登錄庫套件，它則會檢查其封存檔中已釘選的確切 commit。

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` 會納入該堆疊閘道器（gateway）環境所需的靜態套件組合（static bundle）。部署程序會保留執行中與已停止閘道器所掛載的建置目錄，包含直接掛載建置目錄的較舊閘道器。遺失 `current-<project>-<stack>` 連結不會識別到其他建置：原本的掛載點仍會受到保護，不會被保留清理機制清除。當較新的建置發佈時，現有的瀏覽器分頁仍可繼續存取其帶有內容雜湊的資產檔案。

`--keep-source` 會在建置成功後保留建置複製複本。`--skip-gates` 會將閘門記錄為未執行（not run）；它不會產生適用於要求通過這些閘門的堆疊之已驗證發行版本。

若要將工作區既有的檢查作為發行閘門執行，請在工作區 `package.json` 中宣告其指令碼名稱。例如，當這兩個指令碼皆存在時，可設定 `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`。每個閘門都會依序透過 `pnpm run` 執行，並套用個別閘門的期限（`1..1440` 整數分鐘；未列出的閘門預設為 `120` 分鐘，且每個 `GateOutcome` 都會記錄 `timeoutMs`）。未知的閘門名稱或超出範圍的逾時設定會導致預覽與建置皆失敗，且建置器會在每個閘門執行前重新驗證 Git 釘選的閘門原則與指令碼主體。失敗或中斷的指令碼會使後續每個閘門標記為 `not-run`。每個工作區僅限使用一種閘門定義方式。同時提供此清單（或 `gateTimeoutMinutes`）與 `scripts/gates.mjs` 的專案將無法通過驗證。

部署前請先檢視閘門結果與產物清單。資訊清單描述了建置的內容；守護行程的稽核軌跡則描述了堆疊實際採用的發行版本。

## 瞭解已建置與正在執行的內容 {#understand-what-is-built-and-what-is-running}

一個專案擁有多個堆疊。發行版本是可部署至多個堆疊的已儲存建置；建置或下載它並不會啟動任何應用程式。請將以下觀察項目分開來看：

| 證據 | 所確立的內容 |
| --- | --- |
| 發行版本資訊清單 | 原始碼提交、建置閘道（build gate）與封裝的產出物 |
| 目前堆疊清冊 | 觀察到的行程狀態、應用程式數量與節點可達性 |
| 最後記錄的部署 | 該堆疊最新的 `stack.start` 稽核紀錄 |
| 證明（Attestation） | 探測器於何時、在何種堆疊上測量的內容 |
| Git 發佈快照 | 建置時記錄的原始碼發佈結果；新建置會查詢宣告的遠端來源（origin） |

在 Console 中選取專案並開啟**發行版本**。**部署狀態**會列出其堆疊、配置位置、執行中／已設定的應用程式數量，以及最後記錄的部署。相同的檢視畫面也會出現在發行版本與堆疊詳細資料中。堆疊與發行版本連結會串連這些檢視畫面。產出物清單統計的是控制器上在所選專案篩選條件內的儲存空間，而非作用中部署的數量。**高主機負載**會記錄建置主機在檢查完成時，其五分鐘平均負載高於 CPU 核心數的情況；閘道檢查結果則維持獨立顯示。

例如，`dev: stopped, Apps 0/6` 與 `test: running, Apps 6/6` 描述了兩個已設定的堆疊，其中僅遠端堆疊正在執行。位於 `test` 旁的歷史發行版本並不能證明這些行程在後續更新後仍在使用該建置。已更新的擁有者（owner）會回報經過驗證的啟動收據（launch receipt）：發行版本 ID、原始資訊清單 SHA-256、產出物 SHA-256、啟動 ID 與驗證時間會隨每項行程觀察一同傳遞。只有當每個觀察到的執行中應用程式都具有完整且一致的啟動證據時，Console 才會顯示**啟動發行版本已驗證**。遺漏的對等節點、舊版擁有者、衝突的資訊清單與混合的發行版本皆會明確標示。收據僅識別啟動時准許載入的產出物；它不會持續檢查已載入記憶體中的程式碼。切勿從最後一筆稽核紀錄、目錄名稱或建置快取標記來推斷啟動身分。無法連線的節點或失敗的清冊請求會維持為未知狀態，而非已停止或空值。啟動收據信任節點、其行程擁有者與本機檔案系統；它們並非針對已遭入侵主機或具備相同作業系統使用者權限之其他行程的已簽章遠端證明。

擁有者也會獨立於收據的 `launchId` 之外，回報應用程式目前的 `generation`。當擁有者提供世代時，共用讀取器會要求這些資訊相符。這涵蓋了執行緒工作者、行程池以及沒有單一主 PID 的純工作者應用程式；`pid: null` 並不表示此類應用程式已停止。子行程替換會使目前的收據失效。對於已安裝的應用程式，自動替換會在衍生前重複執行原本的可執行檔與載入器環境驗證。一旦成員狀態穩定下來，擁有者會再次檢查已安裝的發行版本，並僅確認在整個檢查期間觀察到的確切且存活的監督器子行程與行程池工作者。檔案變更、准入驗證失敗、遺漏工作者或並行停止，皆會明確將原因保留為**未回報**。因此，正常的工作者回收作業可以在不重新啟動整個應用程式的情況下重新取得已驗證的收據。部分完成的規模調整可以確認實際成員；就緒狀態與請求的工作者數量則維持為獨立的觀察項目。

過時或格式錯誤的世代無法透過正數 PID 來補救。沒有世代欄位的舊版擁有者會保留其基於 PID 的讀取方式；沒有主 PID 的應用程式則會維持**未回報**，直到更新後的擁有者能觀察其啟動為止。僅更新後端並無法憑空產生這項遺失的證據。對於分散式堆疊，每個實體複本都帶有各自的世代與收據；彙總列絕不能替代無法使用的複本。

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

這個唯讀命令使用與 Console 相同的模型。結束代碼 `0` 表示可用的觀察結果已足夠解析報告；`2` 表示證據不完整，包括目前發行版本未回報或歷史紀錄／清冊無法取得；`1` 表示命令失敗。JSON 輸出會區分 `inventory`、`history` 與各堆疊的 `runningRelease`。較舊的 `list` 與 `show` JSON 為了相容性仍保留 `deployedOn`，並透過 `deploymentEvidence: "audit-history"` 標明其含義。

當啟動證據遺失或安裝內容可能已變更時，請使用堆疊「部署狀態」列上的**檢查已安裝檔案**，或在 CLI 中使用 `--inspect-installed`。這是一項提供給檢視者使用的明確唯讀操作；它絕不會在狀態輪詢期間執行，也絕不會重新啟動應用程式。節點會將其讀取作業繫結至擁有者對行程、啟動時間與進入點的最新觀察結果，然後計算保留封存檔與目前啟動程式（bootstrap）的雜湊值。控制器會將封存檔的 SHA-256 **與位元組數**比對每份相符的專案資訊清單。

結果會將保留的基礎發行版本與已安裝的修改區分開來。變更過的啟動程式或回報為不同的框架建置皆屬於**已修改**。重複使用的產出物可能符合多個發行版本：所有候選項目都會明確顯示為存在歧義。在凍結（frozen）安裝上，`InstalledArtifactObservation` 也可能最多攜帶兩組 `retentionPins`（來自私有 v2 收據的 `{ releaseId, manifestSha256 }`，若發生 `changed-during-inspection` 則會清除），僅作為正向保留提示——絕非已載入程式碼的證明，也絕非刪除未釘選發行版本的許可。相符的啟動程式僅為部分安裝檢查；其他檔案與已載入的記憶體尚未經過驗證。磁碟觀察絕不會建立啟動收據。遺漏的封存檔、不支援的節點後端、無法取得的建置戳記、目錄（catalog）錯誤以及檢查期間的變更皆會明確標示，而不會成為錯誤相符。JSON 會在不改變 `runningRelease` 的情況下額外加入獨立的 `installed` 集合；若有修改、歧義或檢查不完整，同樣會回傳結束代碼 `2`。

檢查作業設有資源上限：每個節點一次掃描、最多 32 個應用程式控制代碼、每次安裝八個封存檔、每個封存檔 512 MiB，以及每個節點 2 GiB 的封存檔輸入量。封存檔子行程設有 10 秒的期限與受限的輸出量；節點的磁碟作業則設有 45 秒的期限。一個堆疊最多檢查 16 個節點（最多四個並行請求），並會回報任何因時間預算而被排除的節點。較大規模的安裝或遺失來源的情況需要另行進行完整性調查。系統不會接受檢視者傳入的任何檔案路徑、環境變數或封存檔內容。

中性的**歷史紀錄：test** 標籤表示一筆已記錄的部署。**Git：已記錄發佈**表示資訊清單記錄了正向的原始碼發佈結果。**Git：未發佈來源**表示記錄了負向結果，包括明確為本機的來源。**Git：未驗證**表示建置器無法確立發佈狀態。這些標籤描述的是原始碼證據，而非在 localhost 上的執行情況、產出物儲存區的上傳狀態，或 Git 伺服器目前的可用性。

新建置會查詢所宣告遠端來源（origin）目前的分支與標籤。單憑快取的遠端參照無法確立發佈狀態。較舊的資訊清單仍保留其建置器當時所做、較弱的遠端追蹤觀察結果；升級 Console 並不會強化或重寫這些收據。請重新建置以取得新的觀察結果。現有的 `requireOnRemote` 堆疊原則會繼續評估已記錄的結果，以確保升級不會在無預警的情況下使已釘選的發行版本或回復（rollback）失效。

匯入的設定會保留其執行時期命名空間。部署狀態會將該命名空間聯結至標準的專案／堆疊，並選取最新的紀錄。衝突的紀錄或無效的時間戳記會明確維持為不確定狀態；無需額外註冊專案。

瀏覽器安全的 `@omnitron-dev/omnitron/release-reading` 進入點為其他用戶端匯出了 `isGitOid`、`readReleaseDeploymentState`、`stackDeploymentHistory` 與 `readSourcePublication`。它組合了現有的堆疊與稽核 API，而不會佈建、啟動、停止或部署任何項目；若簽發者或部署執行的步驟回報 `remoteOutcome === 'unconfirmed'`，`preparationFromRun` 與 `deploymentConfirmed` 會拒絕該次執行。

## 相依套件識別 {#dependency-identity}

進行本機 SDK 開發時，請執行 `omnitron sdk init` 以安裝或升級受管理的 pnpm 掛鉤（hook）。在開發設定檔中，相對的 `file:` 與 `link:` 覆寫會從取用端工作區解析，包含傳遞相依套件。對於已發佈的套件請使用 `omnitron sdk registry`，對於已提交的封存檔則請使用 `omnitron sdk vendored`。

本機套件組合會攜帶工作區套件與本機 `file:` 封存檔覆寫。它會向 pnpm 查詢實際生效的覆寫設定、驗證每個封存檔的套件名稱，並將其版本與 SHA-256 記錄於 `BUNDLE.json` 中。目標端會安裝完全相同的位元組。若封存檔遺失或位於其來源工作區之外，建置將會失敗，而不會靜默選用已發佈的套件。在套件組合完成前會再次驗證複本；打包期間變更封存檔也會導致建置失敗。封存檔內容、解析設定與鎖定檔同樣會參與應用程式建置快取，包含同版本的替換作業。

直接相依套件與選擇性相依套件會使用與傳遞取用端相同的覆寫設定。登錄檔（registry）版本覆寫也會保留。平台專屬的二進位檔會安裝在目標端；macOS 的 `node_modules` 目錄樹絕不會複製到 Linux。將相依套件發佈到 npm 後，請更新其版本與鎖定檔、移除其本機封存檔覆寫，並在部署前驗證全新安裝。

### 從登錄檔驗證相依套件 {#promoting-a-dependency-from-npm}

針對協調發佈的 Xec 或 Kysera 發行版本，請將每個確切版本與發佈者儲存的 SHA-512 進行比對。已接受的上傳、發行標籤與可下載的 tarball 可能會在不同時間點才變得可見。請從全新快取中依套件名稱與確切版本下載，以走過與實際安裝相同的索引路徑。如果在 npm 接受上傳後此讀取回傳 `ETARGET`，請保留原始收據並在登錄檔索引更新時重試讀取。

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

將已下載位元組的 SHA-512 與登錄檔完整性資訊及準備收據兩者進行比對（Omnitron 0.4.49 釘選了 Xec `0.13.11` 與 Kysera `0.10.8`）。整批皆符合後，請一併更新資訊清單與鎖定檔。任何最短發佈天數例外都應限定在經過驗證的確切套件版本上。使用相同的 Node 可執行檔、pnpm 版本與目標平台，從兩個獨立的乾淨簽出執行兩次建置。比對執行時期、應用程式封存檔與靜態資產，然後針對目標執行時期測試產出封存檔的准入驗證。運作中的發行版本註冊紀錄會繼續參照其原始摘要。

### 追蹤遠端傳輸 {#following-a-remote-transfer}

在專案工作區中開啟**部署**，或執行 `omnitron --json stack progress <project> [stack]`。每次遠端堆疊啟動都會為跨節點的佈建與傳遞指派一個操作 ID。展開**傳輸詳細資料**即可複製該 ID、時間戳記或選取的發行版本。共用同一主機與應用程式名稱的兩個堆疊會擁有各自獨立的觀察結果。每個堆疊、節點與應用程式的最新報告會保留在控制器記憶體中。較早版本的控制器可能會提供不含工作區身分的報告。Console 會將這類報告置於明確的控制項後方。請使用**稽核**查看已記錄的啟動作業，並使用**發行版本**查看行程所載入產出物的證據。

## 驗證連結的原始碼檢出 {#validate-linked-source-checkouts}

開發應用程式可以共用同層的 Omnitron 檢出。發行版本建置器會使用鎖定提交的全新複製，重現該相對配置。應用程式工具可以透過僅限 Node 的 `@omnitron-dev/omnitron/source-layout` 進入點使用相同的驗證：

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

規劃器會拒絕多個外部原始碼根目錄、非工作區目標，以及逸出隔離建置目錄的配置。工具也必須檢查已安裝的連結和套件資訊清單是否存在。已發布的相依套件不需要同層檢出配置。請勿將此驗證替換為允許的連結數量限制：新增框架模組並不會改變配置是否可重現。

在首次範圍化登錄檔轉換期間驗證已修補的前代鎖定檔案時，`@omnitron-dev/omnitron/source-layout` 也會匯出 `previousPrismLayout(lockfile, selector, digest)`（需要精確的 `'@omnitron-dev/prism@<semver>'` 選擇器，以及與鎖定檔案的 `patchedDependencies` 和每個 Prism 快照的 `patch_hash` 相符的 64 位元十六進位 SHA-256 摘要）。`readReleaseGraph` 和 `readFrameworkLayout` 會繼續拒絕候選發行版本上所有本機 `@omnitron-dev/*` 修補程式。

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

證明會記錄探測器在指定堆疊上針對發行版本所測量的結果。單靠建置成功並無法證明已部署的應用程式能正常運作。

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` 會在堆疊的節點上暫存該發行版本自身的探測器，並在其部署租約下執行它們。專案負責提供其探測器實作。常駐程式會記錄結果以及探測器來源的出處資訊。

若改為提交已收集的結果：

```bash
omnitron release attest <release-id> --stack test --from result.json
```

請使用單一輸入模式：`--on-node` 或 `--from`。常駐程式會根據部署歷程檢查證明的新鮮度。已記錄的探測器失敗仍然屬於失敗；儲存該結果並不會將其轉變為通過的閘門。

## 在機器之間移動發行版本 {#move-a-release-between-machines}

在常駐程式組態中設定 `releaseStore`，並將其憑證保存在保存庫中。傳輸指令會使用該產物儲存庫：

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

拉取操作會在讓接收到的發行版本於本機可用之前先進行檢查。`--root <dir>` 會變更本機發行版本根目錄。當發現儲存庫損毀時，`push --repair` 會重寫物件；這是一項明確的修復操作。

### 建置節點上的私有 S3 {#private-s3-on-a-build-node}

單一 S3 貯體可以為不同機器上的建置器提供服務。當建置器可以直接連線時，請使用其 HTTPS 端點。對於繫結至迴路位址的 MinIO 服務，請為儲存主機上的建置器設定其本機端點。在其他建置器上，則在常駐程式組態中新增通往相同貯體的 SSH 路由。Omnitron 會使用 Xec 為每次傳輸開啟私有轉發通訊端。CLI、建置工作和 Console 都使用相同的組態。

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

SSH 服務帳戶只需要對所宣告的數字迴路位址和連接埠進行本機轉發的權限。請將其金鑰限制在該目的地，並保持停用 Shell 工作階段、代理程式轉發、PTY 與遠端轉發。加密的私鑰可以在 `ssh.passphrase` 中指定保存庫項目名稱。在啟用該路由之前，請透過節點註冊或其他受信任的通道驗證 SSH 伺服器指紋。S3 金鑰會獨立控制存取權限。請將寫入者的範圍限制在所屬專案的物件，並僅授予讀取者擷取已驗證發行版本所需的存取權。

執行 `omnitron release preflight` 或開啟 **Releases → Build a release** 即可查看已設定的目的地。此項檢查僅讀取組態。請透過發布已檢查的發行版本、在另一台主機上拉取並比較索引的 SHA-256 來確認實際傳遞狀況。關閉的 SSH 路由會中止傳輸。重複該操作會檢查 S3 索引。除非設定了該路由，否則不同機器上的迴路端點會指向各自獨立的服務。在引入選用的 SSH 組態或將格式 2 索引寫入共用貯體之前，請先升級所有參與的用戶端。

對於共用儲存庫，請為每個專案的前綴核發獨立的寫入者憑證，並為其取用者核發唯讀憑證。僅授予寫入者對其專案物件執行條件式 PUT 與 GET 的權限。將管理身分保留在儲存主機上。在指派工作設定檔之前，請使用合成發行版本驗證存取權限。讀取者必須無法寫入、建置器必須無法寫入其他專案的前綴，且對已知索引的匿名 GET 必須失敗。在每台參與主機上執行拉取後，以及在傳輸中斷後，請比較實際的索引摘要與封存檔位元組。

僅供轉發使用的 OpenSSH 帳戶可以使用 `AuthenticationMethods publickey`、`AllowTcpForwarding local`、`PermitOpen 127.0.0.1:<s3-port>` 與 `MaxSessions 0`。請為此帳戶停用 Unix 通訊端與反向轉發、代理程式轉發、X11 以及 PTY 配置。為每個節點核發獨立金鑰，並確保該帳戶可讀取已授權的公鑰。確認生效的 `sshd -T -C` 原則，並實際測試一個允許的目的地與一個拒絕的目的地。將 SSH 憑證與 S3 憑證保存在各自節點的保存庫中。

請檢查 S3 伺服器的安全性支援以及其與條件式寫入的相容性。2025 年 9 月已封存的 MinIO Community 映像檔在供應商公告所記錄的條件下，會接受偽造的未簽署尾端（unsigned-trailer）寫入。隔離的貯體與私有網路並不會驗證請求簽章。[MinIO 安全性公告](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## 保留可復原的產物 {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

若未加上 `--yes`，清理指令會回報它將移除的項目。透過 RPC（`OmnitronRelease.prune`）以及在 Console **Releases → Prune** 中執行刪除時，必須提供預覽所傳回的 64 字元十六進位 `review` 摘要（舊版的 `apply: true` 會被拒絕），並支援依專案限定範圍。實際執行的清理會保護最新部署記錄與使用中堆疊選擇（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease`，以及背景工作或取用者證據）所指定的發行版本。若該歷程不可用，或記錄的發行版本沒有身分識別，一般套用的清理將會拒絕執行。此保護機制並不證明目前的處理程序身分；在刪除之前，請明確保留復原產物並調查頻外部署。

保留產物只是復原工作的一部分。先前的應用程式仍然必須與目前的結構描述相容。請參閱[正式環境準備就緒狀態](../deployment/production-readiness.md)。

### 確認後的封存檔退役處理 {#post-confirmation-archive-retirement}

在控制器的預設常駐程式私有發行版本儲存庫中（每當設定了 `OMNITRON_RELEASES_DIR`、有建置正在執行或排隊中、稽核不可用，或任何堆疊有未完成的操作、不完整的放置證據或未確認的應用程式發行版本時會略過），全新的已確認部署或交接會自動退役未被引用的過時應用程式封存檔：

- **受保護集合：** 針對每個實體專案（`project` + `omni` 身分）保留最新的 5 個完整建置、使用中的堆疊選擇、啟動確認、使用中的部署目標與復原發行版本、背景工作/取用者發行版本、匯入的產生者鏈、包含 `src/` 的檢出，以及進行中的 `files:job:*` 傳輸。
- **已取用授權釋放：** 僅在沿著未中斷的已確認部署鏈回溯至少兩次已確認替換（`depth >= 2`，以保留復原能力），並對照實體發行版本目錄 inode 驗證單一已完成的傳輸工作之後，才會釋放已取用的 Files 發布授權。
- **不可分割的卸離與接收端回收：** 在 SQLite 寫入鎖定下，重新檢查擁有權，將 `<release>/artifacts` 不可分割地重新命名為 `<release>/.retired-artifacts`，並僅解除連結已驗證的 `.tar.gz` 封存檔（隔離損毀或不完整的封存檔，而非抹除未驗證的位元組）。發行版本目錄、`statics/` 閘道路徑、`manifest.json` 與準備記錄都會保持完整，已安裝的背景工作目錄樹不受影響，已退役的發行版本會從可部署清單中移除（`loadRelease` 會以 `'The release archives have been retired'` 拒絕），且結果會以 `release.retention.archived` 或 `release.retention.deferred` 進行稽核。在確認控制器升級於本機退役過時封存檔之後，控制器也會透過 `OmnitronFileNode.confirmArchiveRetirement` 通知閒置的接收從屬節點（當未設定 `OMNITRON_RELEASES_DIR` 時），透過 `O_NOFOLLOW` 描述元走訪安全地卸離並移除已驗證的過時發行版本封存檔以及已證實停止的安裝目錄樹（稽核為 `release.retention.recipient-archived` 或 `release.retention.recipient-deferred`），並在後續已確認的啟動時重新處理最多 4 個最舊的延遲接收端清理作業。

## 專案工具整合 {#project-tool-integration}

應用程式專用的探測器與帳戶工具屬於應用程式存放庫。Omnitron 提供節點傳輸、部署協調以及容器位址。

容器環境會使用 `<PROJECT>_PG_CONTAINER`、`<PROJECT>_REDIS_CONTAINER` 與 `<PROJECT>_GATEWAY_CONTAINER`。命名空間來自已註冊的專案名稱，會轉換為大寫並將標點符號替換為底線。環境變數的值則使用堆疊實際的容器前綴。因此，名為 `sample` 的專案即使其容器使用自訂前綴，仍會收到 `SAMPLE_PG_CONTAINER`。

這項契約讓私有應用程式能繼續作為整合測試平台，而無需將其身分納入框架的一部分。

操作人員端的 TypeScript 工具可以從 `@omnitron-dev/omnitron/operations` 匯入 `createDaemonClient`、`ExecutionService`、`RemoteDeployer`、`buildBundle`、`archiveBundle` 與 `StackInfrastructureManager`。這是一個伺服器/CLI 進入點：請勿將其納入瀏覽器套件中，並讓常駐程式將傳輸憑證保留在其保存庫中。一般 CLI 與 Console 管線仍然是執行與追蹤部署的介面。

### 驗證部署收據 {#deployment-target}

Pipeline 可能會在暫存建置後成功完成。若要判斷它是否也同時啟動了預期的應用程式，請分別檢查已儲存的目標與執行收據。`@omnitron-dev/omnitron/deployment-target` 中的輔助函式可以回答三個問題。

| 問題 | 檢查項目 |
| --- | --- |
| 這是否為預期的路由？ | `registeredDeploymentTarget` 會從單一無條件、無重試且無相依性的 Xec 步驟中讀取 `OMNITRON_DEPLOYMENT_TARGET`。該目標會繫結專案、堆疊、節點 ID、操作人員提交、修訂版本與產物摘要。節點必須與該步驟相符。 |
| 這是否為已檢閱的請求？ | `matchesDeploymentRequest` 會比對執行與 Pipeline ID、預期的定義修訂版本、目標以及選用的檢閱摘要。參數化執行無法符合資格。 |
| 它是否回報了啟動成功？ | `deploymentConfirmed` 要求該次執行與單一 Xec 步驟均須成功、結束代碼為零，且最後一行 JSON 僅包含 `status: "confirmed"` 與相符的 `deployment`。 |

請在範圍化探索的前兩筆結果上使用 `checkedDeploymentCatalog`。它會拒絕來自忽略範圍之較舊控制器的無關資料列。已儲存的路由本身並不賦予任何授權。如需目前的處理程序狀態，請參閱[正在執行的發行版本](#understand-what-is-built-and-what-is-running)。

## 指令參考 {#command-reference}

| 指令 | 用途 |
| --- | --- |
| `omnitron release build <project>` | 建置鎖定的專案與執行時期提交 |
| `omnitron release list` | 列出控制器產物與已記錄的部署歷程 |
| `omnitron release status <project>` | 觀察堆疊放置狀態、處理程序狀態與獨立的部署歷程 |
| `omnitron release show <id>` | 檢查提交、閘門與產物 |
| `omnitron release attest <id>` | 記錄堆疊的探測器結果 |
| `omnitron release push <id>` | 上傳至已設定的產物儲存庫 |
| `omnitron release pull <id>` | 擷取並驗證已儲存的發行版本 |
| `omnitron release prune` | 預覽或套用保留原則 |

在指令後方加上 `--help` 即可查看其完整選項集。

## 在不損壞執行中發行版本的情況下進行準備 {#prepare-without-damaging-the-running-release}

遠端應用程式安裝會使用以套件版本與產物摘要識別的獨立目錄。重新安裝某個套件版本不會清除目前正在執行的目錄。重新開啟已準備完成的遠端發佈時，會重複使用其記錄的應用程式路徑（包含主要的 `directory`/`treeSha256` 與受管交接的 `requestDirectory`/`requestTreeSha256` 加上 `installationDigest`），並在解壓縮或接觸任何應用程式**之前**驗證完整的目錄、帳號與配對映射——拒絕任何變更的配對或目錄不符情形，而非配置額外的 UUID 碰撞目錄。傳輸、封存檔驗證或目標檢查失敗時，既有的應用程式檔案會維持原封不動。已驗證的發行版本（checked releases）絕不會在抵達時直接安裝套件。明確的舊版開發套件包路徑具備獨立的安裝與引擎檢查；它不是遭到拒絕之已驗證發行版本的備援機制。

安裝收據會記錄未變更的應用程式 SDK 與酬載、生產者與消費者身分、確切執行目標以及實體擁有者繫結。即使 SDK 位元組相符，系統也會拒絕重複使用其他擁有者的收據。準備階段不會求值應用程式模組。已安裝的項目必須在進行啟動自省或指令碼執行之前通過其收據檢查；缺少或遭到修改的收據無法靜默將其轉變為開發應用程式。

針對每個節點，所有選定的產物都必須先成功安裝並完成遷移，才會發佈新的啟動定義。如果其中一項準備失敗，該節點上的所有候選項目都不會被啟用。先前的成功遷移可能已經提交：這並非跨應用程式資料庫的交易。請使用向後相容的結構描述變更以及經過驗證的資料庫備份。

發佈作業會保留選定部署之外的應用程式定義、在保留掛鉤的同時更新明確主機升級契約的發行路徑，並透過不可分割的檔案替換寫入私有啟動檔案。節點上的私有註冊快照支援在發佈或註冊失敗後還原先前的組態。多檔案發佈可能會被中斷；主機升級前置檢查會拒絕不一致的組態。組態還原本質上並不能證明執行中的程序已經回滾；請檢查應用程式健康狀態與部署結果。

### 超前目前執行中簽出版本進行建置 {#published-source}

假設一個乾淨的已註冊簽出版本需要停留在修訂版本 A，而其發佈分支已準備好進入修訂版本 B。對於單次 `xec update stack-auto` 操作，請在獨立私有原則的 `builder` 下放入一個 `publishedSource` 物件。它固定接受三個欄位。

| 欄位 | 所需證據 |
| --- | --- |
| `localCommit` | A 的完整 SHA。已簽出的分支、其本機分支參照與 HEAD 必須一致。 |
| `commit` | B 的完整 SHA，為衍生自 A 的不同提交。本機遠端追蹤參照與遠端通告的分支都必須指向 B。 |
| `remoteSha256` | 核准擷取 URL 的小寫 SHA-256，不含結尾換行符號。該遠端必須僅有一個擷取 URL 與一個相同的推送 URL。 |

發行端會從經過驗證的追蹤參照建置乾淨的快照，同時將已註冊的簽出版本及其相依套件保留在原處。在分派之前，任一修訂版本或遠端的變更都會阻擋此次更新。在審查、準備、啟用以及遺失回應後的核對階段，請保持使用相同的原則。事後的分支變更無法告訴您已分派的操作是否曾執行過。在做出下一個決定前，請先檢查其收據。

此模式不支援 `--watch`。省略 `publishedSource` 即可跟隨本機分支。針對後端交接，請另外驗證任何[歷史掛載收據](./backend-handoff.md#historical-mounts)。

### 選擇性測試、發行端建置與離線套件包 {#selective-tests-and-issuer-builds}

- **選擇性測試預覽與執行：** 在啟動建置前，先於固定修訂版本上預覽建置將會執行哪些測試閘門：
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  （傳入回傳的 `--test-scope <digest>` 會將建置繫結至該確切選擇範圍；請注意，缺乏 `--test-base` 歷史紀錄的淺層複製無法證明受影響的集合）。實作選擇性閘門的專案會公開 `scripts/gates.mjs --only=...`。匯入生產者產物的堆疊也可以在 `StackReleaseRequirements` 中強制執行 `release.requiredProducerGates`。
- **發行端建置與離線登錄檔套件包：** 透過 `omnitron release build ... --issuer <node-id> --run-id <uuid>` 將發行建置委派給已註冊的發行端節點（在解析測試基準線前先驗證 `--run-id`，在驗證發行端建置收據前先排空完整的 stdout 串流，並在遠端步驟以 `remoteOutcome === 'unconfirmed'` 結束時保留不核發 `releaseBuild`；或使用 `omnitron release plan-build ... --capture-for --workflow --issuer ...` 檢查建置計畫）。針對沒有即時登錄檔存取權限的 Linux x64 發行端建置，請透過 `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` 提供經過驗證的離線鏡像。
- **離線 Web 子樹與原生 `sourceStamp` 驗證：**
  `inspectReleaseArtifact` 會同時驗證靜態 Web 建置的 `subtree: { directory, manifestSha256, artifactSha256 }`，以及原生產物的 `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`（`outputsSha256`）。
- **納入專案的 SDK 採用與回滾準備：** 使用 `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` 將乾淨的 Omnitron 修訂版本納入專案，並透過 `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` 採用它。在將消費者堆疊切換至新的登錄檔 SDK 發行版本之前，請使用
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`
  準備其回滾快照，接著使用
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  檢查產生的已準備權杖（`--prepare` 與 `--check` 互斥，且 `--previous` 需要搭配 `--registry-artifacts`）。

### 不可變靜態資產集區 {#immutable-static-asset-pools}

為了避免使用者在跨前端部署期間維持分頁開啟時發生 `ChunkLoadError`，請將先前的雜湊資產保留於主機的不可變資產集區 `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`：

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

每個請求都會宣告 `(project, stack, app)` 擁有者以及完整目錄的 SHA-256 清單。發佈作業會拒絕位元組不同的 URL 碰撞、記錄用於當機復原的持久化待處理清單，並針對不存在的資產提供帶有 `Cache-Control: no-store` 的真實 `404` 回應（絕不使用 SPA HTML 備援）。伺服器端部署指令碼可使用來自 `@omnitron-dev/omnitron/operations` 的 `RemoteDeployer.carryPreviousBuildForward`（擁有者作用域）、`immutableAssetsRoot(owner)`、`publishLocalAssets` 與 `verifyLocalAssets`（`LocalAssetProof`）。

### 在舊站台持續提供流量時暫存閘道器 {#prepare-gateway}

針對直接閘道器，請在**第一次** Files 傳遞期間請求暫存。從具備已審查應用程式原則的已建置控制器簽出版本出發，在準備階段停止以於切換前檢查結果。

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

準備階段會在原始站台維持上線的同時驗證候選樹。既有的準備作業會保留其原始輸入。在啟用時，`preserve` 轉換會檢查執行中的基礎設施以及經過審查的來源樹與目標樹。回退時亦會檢查選定的世代。

如果該發行版本變更了單一既有的 OpenResty 模組，雙方對等端都必須支援 `--stage-gateway-lua`。請在第一次準備時將其與 `--stage-direct-gateway` 一併傳入。已掛載樹中僅允許一個權限模式為 `0644` 的一般 `lua/<name>.lua` 檔案發生變更。該目錄必須在同一個閘道器容器中維持唯讀掛載狀態。

在保留停止期間，接收端會驗證已掛載的位元組、測試組態，並在驗證通過後允許一次重新載入。它必須在同一個 master 下觀察到穩定的替換背景工作程序。閘道器維護隔離會在部署與通知鍵上使用 Redis Lua compare-and-set，且主機升級與應用程式推出都會在單一閘道器世代與探測權杖下驗證 `/` 與 `/api/main/health`（要求 JSON `status: "online"` 並拒絕 SPA HTML 備援）。應用程式推出分派會使用 `OmnitronProject.dispatchReviewedRelease`（繫結單次使用的控制器嘗試計數器，使中斷的分派能安全地恢復一次，並要求至少間隔 5 秒的 3 次全新健康狀態觀察，同時驗證 `builder.sdk` 與背景工作程序集區控制代碼）；無人值守的 Linux 部署亦可透過 `pnpm exec xec update deploy <policy>` 驅動。如果遺失回應或背景工作程序發生漂移，請保留兩個建置、停止紀錄與接收端日誌。在進行其他操作前先核對該次作業，切勿重複執行重新載入。

如果直接閘道器上傳在發佈前遭到拒絕，接收端 CLI 會以 `GATEWAY_UPLOAD_REFUSED` 結束並保留接收端日誌，同時不會修改線上選擇器或執行中的應用程式。控制器與接收端 CLI 雙方皆可審查單次僅限靜態檔案的重試：

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

在審查與重試時請省略 `--stage-direct-gateway` 與 `--stage-gateway-lua`；Xec 會從準備日誌中復原原始的暫存輸入。審查作業會驗證原始請求、接收端上兩個已安裝的應用程式樹、線上選擇器以及拒絕證據（協定 1 會檢查符合封存檔大小與 SHA-256 且未經觸動的單一遭拒上傳；協定 2 會驗證具型別的拒絕封條）。重試僅會暫存靜態樹，而不會重新安裝應用程式、切換選擇器或重新載入閘道器。

針對保留容器的本機工作樹堆疊，請參閱 [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway)，以對照 Git 提交與即時掛載檔案來審查並證明單一的本機 `lua/*.lua` 變更。在沒有作用中基礎設施監視器的已停用本機堆疊進行冷啟動後，請先使用 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` 審查保留的容器（此命令會標記 `coldGateway: true`，且需要明確的 `--review <digest>` 才能記錄 `retainedGatewaySha256`），接著執行 `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`。確認冷閘道器會讓應用程式維持停止狀態（`savedStart: null`、`launch: "separate-review-required"`），且不會授權啟動、SDK 更新、備份或資料庫遷移。

`omnitron fleet publish-assets` 會獨立保留不可變的公開資產。請選擇一個節點 ID 或 `--local`，並透過 `--request` 提供擁有者與固定的來源清單。收據會回報新增與重複使用的檔案。這能讓舊的雜湊區塊在切換期間持續供瀏覽器存取。

部署協定會使用以已註冊服務帳號執行的隱藏接收端命令，並搭配私有的 `0600` 封存檔描述子（`O_CREAT|O_EXCL|O_NOFOLLOW`，上限 512 MiB）及發佈前的描述子身分檢查：`omnitron fleet verify-published` 會驗證兩個已安裝的應用程式樹與擁有者證據，`omnitron fleet probe-static` 會檢查服務帳號與私有鎖定目錄，`omnitron fleet receive-static` 會透過 stdin 串流傳輸並驗證封存檔，`omnitron fleet review-static` 會以唯讀方式檢查拒絕證據，`omnitron fleet select-static` 會檢查或切換直接選擇器，而 `omnitron fleet gateway-operation` 則處理經過核准的發佈。請執行經過審查的部署工作流程，而非手動呼叫這些背景工作程式。請參閱[主機升級指南](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-UPGRADES.md)。

針對需要暫存相容相同 SDK 回退發行版本（`xec recovery-handlers`）、驗證歷史登錄檔遷移程式（`reviewRegistryCliRelease`）以及協調已註冊 PostgreSQL 資料擁有者（`xec migrate-release`）的擴充性 PostgreSQL 遷移，請參閱[經過審查的擴充性 PostgreSQL 遷移](./migrations.md#reviewed-additive-postgres-migrations)。

### 驗證下一次常駐程式啟動 {#verify-daemon-startup}

在進行受控的常駐程式升級之前，Omnitron 會比對目前正在提供服務的清單與新常駐程式從磁碟載入的組態。若缺少應用程式或發行版本路徑已過時，預檢（preflight）會在停止常駐程式前即告失敗。系統會擷取衍生常駐程式實際使用的 Node 執行檔並於受控重新啟動時重複使用，而不會變更主機的全域 Node 連結。Systemd 升級則會保留所擷取單元的執行時期繫結。還原完成後，特定於應用程式的健康檢查必須通過。

沒有安裝執行時期的新節點預設使用 Node 22.23.4。部署作業不會全域替換現有的執行時期。升級同時執行其他軟體的主機時，請檢查應用程式的引擎相容性，並使用明確限定範圍的執行時期或監督程式（supervisor）組態。
