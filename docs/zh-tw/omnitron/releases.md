---
id: "zh-tw/omnitron/releases"
slug: "/zh-tw/docs/omnitron/releases"
title: "發行與驗證"
description: "從鎖定的專案與執行時期提交建置、驗證產物、在堆疊上進行認證，並保留復原路徑。"
locale: "zh-tw"
canonicalId: "omnitron/releases"
canonicalSha256: "c4dc8d1fb979b6c7"
---

# 發行與驗證 {#releases-and-verification}

`omnitron release` 將建置產物與部署產物分離。每個發行版本都會記錄用於建置其應用程式的**專案提交**與 **Omnitron 提交**。建置作業會在乾淨的複製目錄中執行，並儲存其閘門（gates）、產物與清單（manifest）。

## 本機 SDK 開發與登錄檔部署 {#local-sdk-development-and-registry-deployments}

為您的工作區[設定登錄檔](../getting-started/package-registry.md#project)。為建置執行器提供獨立的讀取器（reader）。在建立發行版本之前，請先驗證鎖定的版本是否可用。

請在您的 pnpm catalog 與產生的登錄檔鎖定檔（lockfile）中提交確切的平台版本。若有本機框架簽出（checkout），`omnitron sdk init` 會為取用端儲存庫準備一個小型的 pnpm 勾點（hook）。請提交該勾點及其更新後的鎖定檔。在切換已安裝的相依套件之前，請先停止工作樹（working-tree）應用程式。在取用端工作區中執行：

```sh
omnitron sdk dev /work/framework --stack dev
```

此命令會建置選定的套件，並驗證它們在工作區匯入端之間的實體解析結果。`.omnitron/dev-sdk` 下的私有設定檔會為一般安裝、測試命令與 IDE 提供本機覆寫（overrides）與 pnpm 鎖定。編輯平台時請保持此命令在背景或前景執行。它會監視原始碼變更、等待建置成功，然後重新整理在指定本機堆疊中已啟用監視原則的受影響線上應用程式。Vite 前端可透過其正常的 HMR 路徑來提供選定套件已建置的模組。若省略 `--stack`，則由您自行控制應用程式的重新載入。使用 `--no-watch` 可單獨安裝設定檔。之後可使用 `omnitron sdk dev --stack dev` 恢復監視。已儲存的選取項目會持續保留，但監視程式（watcher）是前景程序：當該命令結束時便會停止。

變更選取項目時，會先將目前的相依套件安裝與建置輸出保留在 `OMNITRON_DEV_CACHE` 中。此復原複本與應用程式資料庫備份分開存放：它能讓 `sdk recover` 直接還原先前的確切 SDK 位元組，而無需重新建置或再次解析相依套件。請將快取置於具備足夠空間可容納所回報保留位元組數的開發磁碟區上。當選取項目已處於啟用狀態時，明確的一次性重建或經審查的啟動也會保留一份復原複本。命中 Turbo 快取仍可能會取代輸出目錄中的檔案。

從 Omnitron 0.4.13 起，每一行 SDK 進度訊息都會標明下一個階段，並顯示已完成階段的持續時間以及總經過時間。盤點（Inventory）會量測選定的檔案；保留（Retention）會複製這些檔案並檢查複本；驗證（Verification）會再次檢查原始檔案並儲存復原證明。回報的 MiB 數量涵蓋相依套件與產生的輸出。

檔案讀取、輸入檢查、收據雜湊運算、封存檔驗證與獨立複製皆在受限並行度下執行（跨共用通道進行平行同層樹狀目錄複製、針對大型樹狀目錄使用可取消的工作執行緒進行雜湊運算，並在驗證已安裝框架封存檔時共用檔案描述元配額）。進度行會在 `retain` 期間每 2 秒最多回報一次、並在 `verify` 時回報一次已完成的一般檔案、符號連結與邏輯 MiB（涵蓋包括已捨棄快取候選與複製檔案在內的邏輯位元組，而非實體磁碟使用量）。該證明會依確定性順序記錄內容、權限模式與符號連結。若複製失敗，所有進行中的寫入器都會在私有暫存目錄被移除前完成作業。復原操作會拒絕外部編輯或無法確認所有權的中斷寫入。進行復原前請先停止來源取用端；逾時並不足以證明舊的寫入器已經停止。

對於刻意停止的工作樹堆疊，請先確認其上次停止時有保留基礎設施。針對該已停止狀態取得新的啟動審查，然後將其摘要提供給 SDK 監視程式：

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

監視程式會建置 SDK 並針對該停止狀態請求一次啟動。首批確認的應用程式世代會建立 SDK 收據。若回覆遺失，請在重試前檢查所回報的狀態。自行管理 HMR 的應用程式（`watch: false`）會分開回報。若只要執行單次經審查的啟動，請加上 `--no-watch`。

`omnitron --json sdk status` 會回報目前啟用的來源與已驗證的匯入數量。
加上 `--explain` 可執行離線診斷，在不聯絡執行擁有者（`admission: "not-checked"`）的情況下，比對本機登錄檔中繼資料、簽出修訂版／樹狀結構、鎖定檔／輸入項目、已解析的 SDK 版本與 `previous.identity`（會將較舊的 macOS 收據識別為 `device-changed-without-uuid`——新版 macOS 收據會繫結 APFS 磁碟區 UUID 與 inode，確保重新掛載後仍可驗證，且 `verifyPreparedRegistryInputs` 支援從較舊的裝置編號收據進行遷移）。
加上 `--stack dev` 可將現有收據與擁有者目前的世代進行檢查，包括透過經審查之本機執行時期準備期間所記錄的唯讀 `registrySdk` 基準線所驗證的一系列已接受 `local-sync` 執行時期更新（該基準線會將連結的 `registeredPath` 邊界解析為其實體 `root`，且絕不會變更安裝收據或授權 SDK 選取／復原）。
若要在不影響其他堆疊的情況下，於未變更的已接受登錄檔 SDK 上確認單次全新的 `preserve` 啟動（或僅限於已宣告 `staticCheckoutFiles` 的變更），請執行
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
（或 `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`）。
`sdk reattest` 與 SDK 轉換中的取用端儲存庫修訂版接受符合 `--show-object-format=storage` 的完整小寫 Git 物件 ID，格式可為 **SHA-1（40 個十六進位字元）**或 **SHA-256（64 個十六進位字元）**——縮寫雜湊與標籤均會遭到拒絕，轉換或靜態審查中的兩個簽出必須使用相同的取用端物件格式，而框架／執行時期修訂版（`--omni-commit`、`--reader-commit`、`framework`）則維持 40 字元的 SHA-1。
在 `sdk registry --prepare/--check/--review` 期間檢查鎖定不同 pnpm 版本的同儕本機專案時，請將 `OMNITRON_SDK_INSPECTION_PNPM` 設為 pnpm 執行檔的絕對路徑。在**首次**限定範圍的登錄檔轉換中（使用 `omnitron sdk registry --previous-registry-artifacts --stack <name>` 搭配 `--prepare` 或 `--prepared --start-stopped` 且先前無 SDK 啟動收據），規劃器可在對最多 16 個 `dist/**/*.js` / `dist/**/*.d.ts` 檔案（總計 `<= 8 MiB`）進行嚴格的記憶體內確切 LF 文字取代驗證後，保留 `patches/<name>.patch` 下一個已提交的確切 `@omnitron-dev/prism@<semver>` 修補檔（一般 Git blob `<= 1 MiB`，由 `pnpm-workspace.yaml` 參照並在鎖定檔中以 SHA-256 鎖定）供回復使用；已驗證的修補檔會出現在 `plan.before.rollbackPatch` 下（涵蓋於審查摘要中），而候選發行版本必須移至不同的 `@omnitron-dev/prism` 版本與框架提交，且**不得**包含任何 `@omnitron-dev/*` 修補檔。請參閱 [SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/SDK-REATTEST.md)。
在停止使用開發版 SDK 的應用程式後，請選擇符合專案鎖定檔中發行方式的命令。

| 專案發行方式 | 從開發模式返回 | 驗證項目 |
| --- | --- | --- |
| npm 套件 | `omnitron sdk registry` | 已安裝版本與 SHA-512 符合凍結的登錄檔鎖定檔。 |
| 已提交的 SDK 封存檔 | `omnitron sdk vendored` | 封存檔 Git blob、鎖定檔雜湊、已安裝套件檔案與間接框架相依套件皆相符。 |

在根套件清單中將 `omnitron.release.frameworkInput` 設為 `"registry"` 或 `"vendored"`，即可要求發行建置必須使用該輸入來源。對於內含封存檔（vendored）的發行版本，請透過 `--omni-commit` 提供完整的框架修訂版，並提供用於重現的原始碼儲存庫。建置器會在安裝專案前檢查封存檔。如果發行方式切換遭到中斷，請使用 `omnitron sdk recover`。

## 重新建置產物 {#rebuilding-an-artifact}

指定目標的建置會解析與背景服務（daemon）相同的堆疊名稱。它會從乾淨簽出中的已登錄目錄讀取 `omnitron.stacks.json`，接著套用生態系檔案（ecosystem file）中的宣告，並在名稱衝突時以生態系檔案為優先。產物選取、資料庫遷移程式與閘道靜態檔案都會使用該解析後的對應表。無效的堆疊檔案會中止建置。

請登錄包含生態系設定的目錄。建置器會在選定的提交處複製整個儲存庫，並從其已登錄的路徑讀取此設定。它會從該處往上尋找最接近且已提交的 `pnpm-lock.yaml`，直到儲存庫根目錄為止。該鎖定檔所在的目錄負責管理相依套件安裝、工作區建置與閘門。巢狀設定可以共用 monorepo 的鎖定檔。清單會在 `project.directory` 中記錄其相對路徑。

請將 `@omnitron-dev/titan` 宣告為每個啟動引導（bootstrap）應用程式的執行時期相依套件。在打包期間，建置器會在已安裝的應用程式相依圖中解析其公開進入點。若 Titan 相依套件僅由上層工作區提供，在寫入封存檔之前就會無法通過此檢查。

請使用已簽入的鎖定檔及其鎖定的套件管理員，從乾淨的專案與框架提交進行建置。乾淨框架套件中的建置時間戳記即為提交時間；發行記錄則會記載建置實際執行的時間。不含 Git 中繼資料的原始碼匯出可透過整數 Unix 秒數的 `SOURCE_DATE_EPOCH` 提供建置時間戳記。CI 會比對兩個獨立編譯並打包之封存檔的 SHA-256，並驗證變更檔案內容或可執行權限確實會改變雜湊值。

相同的封存檔雜湊值僅代表傳遞的位元組一致。它們本身並不能識別正在執行的程序，也無法證明為 macOS 建置的原生相依套件能在 Linux 上執行。檢查堆疊時，請使用啟動收據與目的地的執行時期。

### 選擇建置儲存空間 {#choose-build-storage}

原生建置器、發行目錄、產物檢查與清除作業皆使用相同的 `OMNITRON_RELEASES_DIR`。若未設定此變數，發行版本會存放在 `$OMNITRON_HOME/releases`（預設為 `~/.omnitron/releases`）。請在控制器與 CLI 的環境中同時設定此變數，以將原始碼簽出、已安裝的建置相依套件、日誌與產物放置於專用磁碟上。

請先在已掛載的建置磁碟上建立目錄。例如：

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

發行目錄必須為絕對路徑且已預先存在。無法使用的磁碟會導致作業失敗；Omnitron 不會建立替代掛載路徑或退回使用系統磁碟。暫存建置輸出會使用作業系統暫存根目錄（macOS/Linux 上的 `TMPDIR`、Windows 上的 `TEMP`/`TMP`）下的唯一私有目錄。每個子程序都會接收該私有目錄；正常完成、失敗與取消時都會將其移除。建置程序若突然終止，可能會留下暫存資料。當測試會建立 Unix socket 時，請保持暫存根目錄路徑簡短。`--keep-source` 會保留原始碼簽出，但不會保留暫存檔案。

儲存空間的選擇權歸屬於主機。每次建置的環境變數覆寫無法變更這些路徑。變更目錄並不會遷移現有的發行目錄：請保留其產物與登錄資訊，並將任何搬遷作業與進行中的建置和部署協調同步。執行中的控制器必須透過其正常、經審查的啟用流程來接收相同的設定。

### 驗證獨立的工作複本 {#qualify-a-separate-working-copy}

請在每個簽出（checkout）目錄中，使用專案釘選的 Node 目標與 pnpm 版本來安裝相依套件。請保留 `verifyDepsBeforeRun: error`。將整個 `node_modules` 符號連結到另一個簽出目錄時，也會一併重複使用該簽出目錄的工作區狀態與連結；僅有相符的鎖定檔（lockfile）並不足以使其成為目前簽出目錄的安裝內容。請改為共用套件管理員的[內容定址儲存區（content-addressable store）](https://pnpm.io/symlinked-node-modules-structure)。在全新的簽出目錄中，請照常執行專案所宣告的檢查：

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

當儲存區已包含所有必要套件時，請使用 `--offline` 進行安裝。缺少任何套件即視為前置條件失敗。請維持鎖定檔、封存檔完整性檢查及允許的建置指令碼完整無誤。直接執行底層測試二進位檔有助於診斷失敗原因，但並不能證明標準套件管理員進入點已通過驗證。原生相依套件必須與所選取的 Node、作業系統及架構相符。

工作複本的檢查僅涵蓋該次執行時存在的檔案。若要發佈版本，請提交預期的原始碼並使用現有的建置器（builder）。建置器會建立全新的複製（clone）、從凍結的鎖定檔安裝相依套件，並記錄所宣告的閘道（gate）與產出物（artifact）。針對內嵌（vendored）框架封存檔，請提供其完整的原始碼修訂版本及包含該版本的本機儲存庫；建置器會重現並驗證其位元組內容。重現過程會在停用 Turbo 快取讀取的情況下，執行框架所宣告的 `pnpm run build`（包含任何輔助產生／宣告步驟），而不會以部分工作清單替代。在進行應用程式安裝或執行閘道之前，結果必須與每個已提交封存檔的 SHA-512 相符。本機 Git 儲存庫屬於受支援的來源，不需要推送（push）即可使用。

目前的 SDK 套件建置會從工作區鎖定檔解析編譯器。對於較舊版本的 SDK，請將該修訂版本所需的建置工具保留在隔離建置器的 `PATH` 中。如果其建置指令碼會呼叫 `npx`，請包含隨附於所釘選 Node.js 發行版本的 npm CLI。在對完整版本進行資格驗證之前，請在相同的映像檔中、使用相同的 `PATH` 與網路原則執行該套件所宣告的建置。完整建置的憑證（receipt）會識別產生的產出物。

隔離的控制器目錄可將資格驗證的註冊資訊與輸出隔絕於正在執行的控制器登錄檔之外。請為該次嘗試建立全新目錄、讓其背景服務保持停止狀態，並對這兩個指令使用相同的目錄：

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

請註冊包含 `omnitron.config.ts` 的目錄（該目錄可巢狀位於 monorepo 中）。請透過工作區 `package.json` 中的 `omnitron.release.gates` 或現有的 `scripts/gates.mjs`（必須為釘選提交中的一般 Git blob 物件）來宣告閘道，兩者不可同時使用。選用的 `omnitron.release.gateTimeoutMinutes` 可將宣告的 `omnitron.release.gates` 名稱對應至整數分鐘的逾時期限（`1..1440`，預設為 `120` 分鐘，並記錄於每個 `GateOutcome.timeoutMs` 中）。建置器會在安裝完成後及**每支**閘道指令碼執行前，根據釘選的 Git 提交驗證 `package.json` 閘道名稱、逾時設定、`omnitronEsbuildRecovery` Git 輸入與指令碼主體，以及 `scripts/gates.mjs` 的存在性與類型，以確保生命週期掛鉤無法在簽出後竄改閘道原則。若兩者皆未設定，資訊清單（manifest）會記錄為 `not-run`；產出物本身並非測試通過的證明。`OMNITRON_HOME` 僅隔離控制器狀態，不會隔離測試資料庫、應用程式連接埠或外部服務。請為專案的檢查另外設定這些項目。

### 保留套件管理員的解析語意 {#keep-package-manager-resolution-semantics}

經檢查的版本會保留從其凍結鎖定檔安裝的正式環境相依圖。建置重複使用機制會對實際生效的 pnpm 覆寫（override）規則、其順序以及本機覆寫封存檔內容進行雜湊計算。因此，含版本限定的檔案、別名、特定父層選取器以及相依套件移除設定都會參與同一個建置識別碼的計算，而不會被轉換為其他套件管理員的規則。在相同路徑下變更封存檔位元組會使重複使用失效；而在另一個暫存路徑上的相同簽出則不會。本機覆寫封存檔必須留在選取的工作區內，並保留其已驗證的位元組內容。

可透過 npm 安裝的原始碼套件組合（source bundle）屬於不同的輸出類型。其支援的覆寫形式較為嚴格。特別是 pnpm 的 `parent>child` 僅針對直接子相依項目，而 npm 的巢狀覆寫還會影響更深層的後代項目。Omnitron 會拒絕不支援的轉換，而不是擴大其影響範圍。含版本限定的本機封存檔同樣需要採用經檢查的發佈路徑：

```bash
omnitron release build <project>
```

這會針對所選取的目標封裝已驗證的安裝相依圖。它不會放寬原始碼、鎖定檔、封存檔或執行時期的准入（admission）檢查。請參閱原生的 [pnpm 覆寫語意](https://pnpm.io/settings/dependency-resolution#overrides)與 [npm 套件組合覆寫語意](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)。

### 將儲存庫識別與認證憑證分開 {#keep-repository-identity-separate-from-credentials}

儲存庫位址會成為 CLI、Console 與匯出資訊清單中的公開建置來源證明（provenance）。請使用 Git 認證輔助程式（credential helper）或 SSH 代理程式（SSH agent）進行身分驗證。版本建置會在複製或記錄位址之前，拒絕包含 HTTP 使用者資訊、密碼、查詢參數或片段（fragment）的遠端 URL。一般的 SSH 使用者名稱與本機儲存庫路徑仍受支援。

現有的不安全或格式錯誤的資訊清單會回報為 **invalid manifest**，並附上安全的拒絕原因；不會被呈現為未完成的建置。目錄（catalog）會扣留其原始中繼資料，包含內嵌的產生器資訊清單。准入檢查會驗證相同的識別資訊，而不會變更其釘選的位元組內容。請還原已驗證的原始資訊清單，或使用不含認證憑證的遠端位址建立新版本；編輯已選取的資訊清單會使其摘要（digest）失效。

### 獨立的專案作業 {#independent-project-operations}

專案團隊可以從 CLI 或 Console 中的 **Releases → Build** 提交控制器建置。兩者皆會提交至相同的 Netron 服務。傳回的工作 ID 會在各個用戶端之間識別該項作業。關閉用戶端後，該作業仍會由控制器持續監督。

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

執行 `omnitron --json release preflight` 可檢視已安裝的工具、建置插槽與發佈支援狀態。Console 建置對話框會讀取相同的能力資訊，並相容於僅有單一獨佔建置器的舊版控制器。不同專案可以同時進行建置。重複提交的請求會遭到拒絕並傳回現有的工作 ID，請使用該 ID 來追蹤或取消該作業。控制器預設最多同時啟動兩個建置作業，或在單一 CPU 建置器上啟動一個。請在執行個體設定中調整 `releaseBuildConcurrency`，以配合 CPU、記憶體、磁碟與測試服務的容量。其餘專案會依提交順序排隊等候。取消排隊中的作業會在安裝或執行之前將其移除。每個執行中的作業都擁有各自獨立的原始碼目錄、記錄檔、處理程序群組與取消訊號。

排隊中與執行中的作業會顯示於專案的 **Releases** 檢視中。全域工作區則會顯示跨專案的進行中作業。操作人員可以取消單一作業，檢視者可以檢視其進度。環境變數覆寫需要管理員存取權限。作業歷程記錄會保留環境變數名稱並省略其值。控制器重新啟動後，最終資訊清單會還原其結果。未完成的作業會被標記為已中斷，並可供檢視調查。請透過新的提交作業來重試。

#### 部署經過資格驗證的版本 {#deploy-a-qualified-release}

請在與執行目標相符的機器上進行建置，包含 Node 執行檔、ABI 與 libc。前景的 `release build` 進入點支援在沒有運作中控制器的隔離 CI 建置器上執行。已設定的共用 S3 相容版本儲存區會在建置器與控制器之間傳遞經過資格驗證的版本。索引會在所有位元組均抵達後才發佈。目前的寫入器會依據 SHA-256 定址每個承載（payload），並使用條件式 S3 PUT 提交格式 2 索引。在相同 ID 下具有不同建置的並行發佈者無法覆寫勝出的承載。對同一個建置的並行量測結果會合併至目前的索引。讀取器會在安裝版本之前驗證每個承載與資訊清單。

在啟用格式 2 寫入之前，請先升級會向共用儲存區發佈或從中提取的控制器。目前的讀取器同時也接受格式 1。未變更的舊版索引會維持格式 1。更新其內容或執行修復作業將會發佈經過驗證的格式 2 快照。已安裝的應用程式會繼續使用其本機選取的版本。S3 端點必須支援條件式 PUT 與強式 ETag。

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

當控制器宣告已設定的目標位置時，**Releases → Build a release** 會提供 **Publish verified build to shared store** 選項。兩個用戶端皆會提交相同的作業。發佈作業會在所有閘道通過且請求的產出物建置完成後開始。最終憑證會包含索引的 SHA-256。如果控制器遺失了回應，請檢視該作業並使用 `release push <id>` 來協調已完成的建置。隔離的建置器仍可執行前景建置，並從已設定的機器使用 `release push` 發佈其經檢查的目錄。

**Releases → Deploy** 與堆疊（stack）的版本對話框接受目錄選取或確切的版本 ID。初始檢查為唯讀作業。**Fetch and verify** 會將缺少的版本傳輸至控制器目錄，並重複執行目標准入檢查。準備階段也會為本機堆疊暫存已安裝的封存檔。不同堆疊上的操作人員若請求同一個缺少的版本，將會共用該次下載。未完成的本機目錄會保留原狀以便調查。明確執行 `stack start --release` 時可自行從已設定的儲存區提取。自動恢復則會使用已安裝的選取版本。

在啟動期間，互動式 CLI 與 Console 會顯示所選取專案、堆疊與版本的節點及應用程式狀態變化觀察結果。對話框可在執行持續進行時開啟堆疊頁面。傳輸完成或無法取得進度摘要並不代表啟動已定案。部署完成後，請檢視啟動憑證與應用程式就緒狀態。回滾（rollback）會透過相同的准入檢查與啟動作業使用先前的已驗證版本。當遷移（migration）變更了永續性資料時，請檢查資料庫相容性並保留堆疊專屬的復原點。

建置插槽與部署租約（lease）分別保護不同的資源。在互不重疊的節點上，各專案可獨立部署。不可變（immutable）部署在共用節點上最多會等待已識別的寫入者五分鐘。可在堆疊宣告中將 `settings.deploymentLeaseWaitSeconds` 設為 0 到 1800；設為 0 時會立即回報爭用（contention）。`stack progress` 與 Console 部署檢視會顯示被佔用的節點以及持有租約的堆疊。等待期間會釋放其他已取得的節點。發生爭用後，在第一次變更之前會先執行新的准入檢查。未解決的遠端指令需要進行檢查。所有目標節點都必須可連線，才能為不可變部署取得其租約。

控制平面設計說明了共用主機的擁有權邊界與故障情境。[多專案部署稽核與設計](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### 檢查遷移來源 {#inspect-migration-provenance}

應用程式成品會在 `artifacts[].packageSource` 中記錄其所屬的 Git 套件。`migrations` 對應表會識別受追蹤的遷移檔案；`migrationPrograms` 則會識別明確宣告的進入點模組，包含檔案名稱未含有 `migrations` 的登錄檔（registry）。

每個已宣告的進入點都會記錄來源路徑、Git blob 與 SHA-256，以及來自實際打包閉包（packed closure）的編譯後路徑與 SHA-256。建置器會使用與部署相同的資料庫擁有權與堆疊覆寫設定。搭配 `--for <stack>` 時，它會記錄該堆疊的宣告；若未指定堆疊，它會合併已設定的堆疊，並拒絕互相衝突的繫結。它會直接驗證實體檔案與已提交的來源位元組，而不會執行應用程式或遷移程式碼。

程式來源記錄並無法證明資料庫中實際執行了哪些遷移，也不會盤點每一個匯入的來源檔案。新增遷移時登錄檔可能會隨之變動；其指紋與不可變的遷移檔案對應表是分開計算的。共用的 Kysera 執行器仍負責比對已套用的遷移內容與資料庫歷史紀錄。匯入的應用程式會保留產製端的記錄。較舊成品中若缺少記錄代表**未知**，而空的遷移檔案對應表也不代表沒有遷移程式。

### 在不執行的情況下檢查封存檔 {#inspect-an-archive-without-running-it}

當工具需要在離線狀態下檢查已編譯模組、原生二進位檔或靜態資產時，請使用公開的 `@omnitron-dev/omnitron/release-archive` 進入點：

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

請獨立於受檢儲存區之外，從經過檢視的發行版本選擇中取得 `trustedManifestSha256`。回傳結果包含使用端成品、其原始產製端與目標、已驗證的閉包，以及每個請求檔案的大小與 SHA-256。預設儲存區可透過 `releasesRoot` 覆寫。

檢查流程會重用發行版本載入、受限解壓縮與完整閉包驗證機制。它允許使用與執行檢查的機器不同的目標環境，且永遠不會匯入應用程式程式碼、啟動擁有者或記錄安裝狀態。請求的檔案必須是實體的一般成員檔案。雜湊計算採用串流處理；啟用 `includeContents` 時，每個檔案上限為 4 MiB，每次請求上限為 16 MiB。除了啟動進入點之外，最多可請求 64 個檔案。無論成功或失敗，私有的暫存複本都會被移除。現有完整樹狀驗證器的資源限制依然適用。

此檢查僅能證明內容與受信任的資訊清單相符的完整性，並不代表具備部署權限、已通過發行閘門、應用程式行為正確或遷移安全無虞。未記錄已編譯啟動進入點、閉包或目標的舊版封存檔會遭到拒絕。由於共用的載入器會驗證所選發行版本中的所有封存檔，若同級成品遺失或損毀，檢查同樣會遭到拒絕。

### 比對執行目標環境 {#match-the-execution-target}

經過檢查的應用程式封存檔包含已編譯程式碼、生產環境相依套件、已安裝的選用套件以及已解析的同儕相依套件。請使用目標作業系統、架構、Node 執行檔與 libc 來建置它。`omnitron release show <release>` 與 **Releases → Built with** 會顯示該目標資訊。較舊的資訊清單會顯示 *Target not recorded*。JSON 輸出亦包含 Node 執行檔的摘要值。

應用程式擁有自身完整的 SDK 與啟動配接器。本機與遠端安裝都會保留相同的封存相依圖：套件位元組、同儕相依、選用相依套件與模組識別皆維持建置時所准入的版本。獨立更新的擁有者負責提供程序監管與確切的 Node 執行檔，但不會取代應用程式內的 Titan 或 Omnitron 套件。應用程式的 SDK 提交與擁有者提交是彼此獨立的識別，兩者可以不同。

兩種路徑皆採用相同的受限封存檔解壓縮與閉包驗證。在執行之前，它們會驗證封存檔摘要與大小、已編譯的啟動進入點、私有套件圖、完整酬載、目標環境以及允許的 Node 選項。經過檢查的傳遞流程會以離線方式執行，不會重新安裝相依套件或重新繫結相依圖。一旦出現不符，系統將拒絕操作並說明原因；此時應針對所需目標重新建置或修復所宣告的輸入，而非修改已安裝的封存檔。

遠端准入與經過檢查的傳遞皆使用相同的已驗證原生擁有者探測。它會驗證已註冊的監管器、運行中的程序、密封執行時期以及私有的 Netron 常駐執行協定 1。該探測會直接使用擁有者實際的 Node 執行檔量測目標環境，完全獨立於控制器與 SSH 登入 shell。准入檢查會將平台、架構、Node 版本、原生 ABI、執行檔 SHA-256 與 libc 與每個成品的產製端進行比對。相同的框架提交並不能取代這項實測證據；不同框架提交之間的組合則是合法的。

接收端後端會從其受認證的執行時期提供解壓縮器；擁有者則提供執行繫結。在傳遞、註冊與啟動前，系統會檢查擁有者 ID、PID 與控制器世代。若遇到未知協定、耦合的常駐程式或已變更的授權，操作將遭到拒絕。這些檢查保留了既有的角色與接收端隔離需求；它們並非跨節點的交易操作。較舊的擁有者仍可執行與其應用程式相容的自身 SDK，而無需宣告支援較新的啟動回執能力。

選用的 `NODE_OPTIONS=--max-old-space-size=<MiB>` 設定必須與封存檔中記錄的值相符。額外的模組路徑、載入器與預載項目則無法受認證。啟動後，擁有者會驗證應用程式進入點、執行時期與已安裝的檔案樹。啟動回執讓 CLI 與 Console 得以區分傳遞歷史紀錄與程序實際正在執行的發行版本。

### 在遺失回應後解讀遠端啟動狀態 {#remote-start-evidence}

連線中斷會留下兩個獨立的問題：接收節點是否已啟動應用程式？控制器能否確認目前正在執行的發行版本？在重複執行啟動前，請先檢查接收端的啟動回執、線上應用程式數量以及應用程式健康狀態。

在遺失 SSH 回應後，控制器可以讀取接收端的限定範圍診斷資訊，藉此區分等待中的結果、逾時、常駐程式連線中斷與設定變更。部分啟動的狀態中可能會包含已上線的應用程式數量。原始 CLI 輸出則會保留在接收節點上。

當唯一尚未完成的檢查僅為初次 Docker 健康探測時，佈建程序最多可等待兩分鐘。在安裝應用程式之前，它會檢查相同的容器識別以及完整的佈建結果。

### 釘選本機堆疊 {#pin-a-local-stack}

本機堆疊可以將其應用程式碼與開發者的工作目錄簽出分開管理。其所選的發行版本會指定未來啟動時所使用的封存檔與資訊清單。已註冊專案的設定仍負責提供工作目錄、環境、資料位置與基礎設施。從未選擇過發行版本的堆疊則會繼續從其工作樹啟動。

准入檢查會將設定的來源輸入與發行版本提交進行比對。相對匯入可能會存取同一儲存庫中任何位置的同級設定或共用檔案；這些檔案與隨附的設定目錄都會納入檢查。被使用的符號連結及其解析後的目標都會納入檢查：僅更改連結本身，無法暗中選取另一個目前位元組內容相同的設定。每個被使用的連結都必須受到追蹤，包含目錄路徑中的連結；其解析後的目標必須維持在同一儲存庫內，且不得為受忽略的來源輸入。相同規則亦適用於隨附設定檔所使用的連結。未受追蹤或跳脫儲存庫的連結、受忽略的目標、位於儲存庫外部的匯入程式碼，以及未具備自身已驗證繫結的 Git 子模組內來源，都會遭到准入拒絕。

輸入盤點錯誤會直接中止準備流程，而不會暗中縮減受檢檔案的集合。一般受忽略的執行時期檔案（例如由設定明確讀取的本機端機密資訊）仍屬於執行時期輸入，其位元組內容不會針對發行版本提交進行驗證。此例外並不使受忽略的匯入程式碼或被使用符號連結的受忽略目標取得准入資格。來源回執並不會對受信任設定程式碼所能讀取的每一個外部檔案或服務進行認證。

1. 針對本機執行目標建置專案發行版本。每個應用程式都需要已打包的進入點與完整的生產環境相依圖。啟動應用程式必須自行解析相容的 Titan 與 Omnitron 配接器。預設的打包啟動檔為 `dist/bootstrap.js`。若要選取套件內其他已編譯的 JavaScript 檔案，請設定應用程式的 `releaseEntry`。
2. 執行 `omnitron --json stack prepare-release <project> <stack> <release>`。準備流程會驗證封存檔並將其暫存於私有目錄中，且可在堆疊提供流量的同時執行。成功的準備結果可能會回報 `prepared: true`、`ok: false`、`state: "requires-stop"`，這表示檔案已經就緒，但運作中的應用程式仍在使用舊的程式碼。對於由獨立擁有者管理的本機堆疊，`declarations: "refresh-required"` 代表控制器需要先取得此特定候選版本的宣告，才能檢視資源保留方案。管理員可在目前部署持續提供服務時執行 `omnitron topology refresh <project> <stack> --release <release>`，並檢查任何單一應用程式的擷取失敗項目。再次確認准入狀態，並在排定停機前執行 `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` 以檢視實際資源。需要停機的部署配置仍會回報該狀態。
3. 從 `omnitron --json stack status <project> <stack>` 記錄目前的選擇狀態，並協議好應用程式的維護時段。若要維持資料庫與其他堆疊容器持續運作，請先檢視 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`，接著搭配 `--review <digest>` 以相同模式執行。這會停止應用程式、停用自動恢復，並保留基礎設施擁有權與所選的發行版本。繼續操作前請確認每一份停止回執。唯有在經過檢視的計畫明確包含移除容器時，才省略 `--keep-infrastructure`。請保留先前的發行版本或工作樹以便進行復原。
4. 執行 `omnitron stack start <project> <stack> --release <release>`。驗證應用程式的就緒狀態以及特定來源的健康檢查。後續單純的啟動操作（包含控制器復原）都會選擇相同的資訊清單。專案重新載入會保留該實體發行版本的進入點。

控制器會將所選的 ID 與資訊清單 SHA-256 儲存在 SQLite 中。當應用程式定義變更時，擁有者會讓應用程式維持隔離狀態。若擁有者在切換期間遺失確認回應，請先檢查堆疊狀態，再發出明確的啟動指令以完成操作。發行版本內容若遭變更或遺失，將會阻擋啟動。

在測試控制器當機復原前，請確認新世代的 `execution.recovery.status` 為 `ready`。停止或啟動應用程式都會使先前的憑證失效。若在下一個憑證產生前發生當機，常駐擁有者仍會繼續為其應用程式提供服務，而監管器則會等待協調恢復。請參閱[後端當機後的復原機制](./backend-handoff.md#recovery-after-a-backend-crash)。

若要復原回退，請確認受影響的應用程式皆已停止，然後使用先前的發行版本 ID 執行相同的啟動指令。若原始來源為工作樹，請使用 `omnitron stack start <project> <stack> --working-tree`。此選擇會影響後續的重啟行為。停機期間產生的資料庫遷移、外部寫入與事件需要各自搭配相容性與復原計畫；僅回退程式碼並無法還原這些資料。

本機釘選需要已連線至 macOS 或 Linux 上的獨立執行擁有者，以及建置時所記錄的 Node 執行檔摘要。由另一個控制器所擁有的配置會從該控制器取得其發行版本。若本機閘道器正在提供可變工作樹中的靜態目錄，則無法使用此發行版本選擇功能。依賴封存檔外部指令碼或符號連結的應用程式，必須先將該相依項目打包後才能進行釘選。

### 變更本機堆疊的應用程式 {#changing-a-local-stacks-applications}

當本機堆疊新增或移除應用程式時，請使用相同的發布準備、經審查的停止與明確啟動流程。未釘選的開發堆疊會以其已註冊的組態使用相同的擁有者合約。擁有者必須宣告 `stoppedStackReconciliation@1`。CLI 的 `stack prepare-release` 與 Console 的發布准入會顯示哪些保留的註冊將被汰除。較舊的擁有者會在所選發布變更前，回報所需的擁有者升級。

1. 保留先前的組態、發布版本與資料復原計畫。準備新的組態與發布版本，包含任何匯入應用程式的完整生產者封存檔。單憑共用工作執行緒的指令碼雜湊，並不足以釘選其匯入的 SDK。
2. 審查並完成**整個舊堆疊**的停止作業。其保留清冊包含已從目標組態中移除的應用程式。當資料庫與其他容器必須保留時，請使用 `--keep-infrastructure`。
3. 明確啟動新的發布版本。擁有者會驗證確切的已停止世代、釋放過時的來源監看、更新保留的定義，並汰除目標相依圖之外的註冊項目。接著它會准入正常的相依順序啟動。日誌、成品與基礎架構皆會保留。
4. 驗證每個應用程式觀測到的發布版本與健康狀態。在控制器中斷後，請檢查實際的擁有者狀態並明確重試所選的啟動。冷復原會讀取相同的 SQLite 選擇。開機啟動與自動恢復絕不會自行移除保留的應用程式。

若要回滾，請停止目前的堆疊、還原先前的組態並明確選取先前的發布版本。先前汰除的註冊項目會從原始封存的成品重新建立。過時的計畫、未確認的處理程序結束、未完成的操作或失敗的持久寫入都會阻擋此次轉換；這不會被視為成功的移除。

針對在宣告 `stoppedStackReconciliation` 的接收端上進行可逆的單一應用程式擴展，`omnitron stack check-release` 與 `omnitron stack start` 支援 `--infrastructure preserve --add-application <name>`（適用於無啟動相依性或移轉作業的單一獨立應用程式）以及 `--return-expansion <digest>`（搭配 `--deployment-review`）以乾淨地回復原狀。

獨立的開發堆疊即可提供 HMR，同時共用服務堆疊能維持其封裝的生產者相依圖。拆分現有的混合堆疊仍然需要對屬於該舊堆疊的所有應用程式進行一次經審查的停止。這並不提供持久、公開的單一應用程式停止或來源選擇，也不代表未經審查其影響的共用服務即可安全進行整組堆疊切換。

### 開發模式與所選發布版本 {#development-mode-and-a-selected-release}

本機堆疊可以執行其已註冊的工作樹，或執行所選的發布版本。本機主機、作為 `cwd` 的專案檢出目錄，以及 `watch: true` 並不代表正在執行的程式碼來自該檢出目錄。請檢查每個應用程式觀測到的發布身分與進入點。封裝的靜態 Web 伺服器不會執行 Vite 或提供 HMR；編輯檢出目錄無法更新該伺服器。

目前的持久選擇適用於**整個堆疊**。`stack start --working-tree` 會變更其所有應用程式後續的啟動方式，且需要對該堆疊進行經審查的停止。`project reread` 會保留所選的發布版本。目前尚未提供在工作樹與發布程式碼之間切換的持久單一應用程式開關。請勿私下替換已安裝的負載或重新定義擁有者項目來模擬此行為：這會繞過選擇機制，且可能在復原時遺失。

可靠的單一應用程式轉換需要在啟動、重讀與診斷中使用相同的持久化來源選擇，並搭配僅限於所選應用程式的擁有者轉換。它必須保留其他處理程序身分、在控制器中斷時維持狀態，並保留先前的來源以供回滾。在該合約實作並通過驗證之前，包含共用科學或正式環境服務的堆疊絕不可作為前端修復手段而切換至開發模式。

### 使用來自其他專案的應用程式 {#use-an-application-from-another-project}

取用者可以釘選來自獨立建置之生產者發布版本的單一應用程式。該生產者發布版本必須已存在於控制器發布存放區中。請使用 `omnitron --json release show <release-id>` 取得其 ID 與確切的 `manifestSha256`；Console 會在 **Releases → Built with → Manifest SHA-256** 下顯示相同的摘要。將這兩個值記錄在取用者組態中：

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

透過一般的 `omnitron release build` 指令建置取用者。它會檢查生產者閘門、封存檔大小與摘要、凍結進入點、套件來源與執行目標。缺少這些記錄的舊封存檔無法匯入。取用者別名只會變更其堆疊中的應用程式名稱；不會重建封存檔或替換生產者的 SDK。取用者會攜帶確切的生產者資訊清單位元組與其封存檔，因此即使獨立的生產者發布版本之後從存放區移除，它仍能自給自足。巢狀匯入會保留每一個生產者參照及其獨立的閘門結果。

在 **Releases → Artifacts** 中，展開應用程式的來源即可檢視其生產者儲存庫與提交、SDK 提交、目標與資訊清單鏈。CLI 文字與 JSON 會顯示相同的個別應用程式來源資訊。取用者的頂層來源欄位仍描述其自身的建置。這些是已記錄的建置輸入；目前的啟動觀測結果仍保留在 **Deployment state** 中。

匯入的應用程式目前使用經驗證的**本機**發布安裝。請如上所述準備並選取取用者發布版本。生產者的 Node 執行檔、ABI 與平台必須與本機執行擁有者相符，且其自身的配接器與相依套件必須保留在封存檔內。其預設工作目錄為已安裝的套件。明確指定的 `cwd` 可以指向外部可變資料，但不可從開發檢出目錄重新引入執行時期程式碼或相依套件。`releaseFrom` 項目亦不可同時覆寫 `bootstrap`、`script`、`releaseEntry`、`releaseRoot` 或啟用監看器。

準備階段會驗證程式碼，而不執行生產者的啟動引導程式。先決條件與拓撲詳細資訊在透過正常應用程式生命週期取得其宣告之前皆為未知；未解析的匯入會被明確回報。替換所選發布版本時，移轉檢查會比對實際的生產者套件及其現有的移轉檔案。缺少先前的出處記錄或已套用的移轉遭到變更，皆會阻擋更新。

匯入應用程式的遠端部署會在佈建或註冊變更前遭到拒絕。它需要生產者擷取的部署宣告與相容的遠端擁有者；本機匯入並不會授予這些能力。較舊的本機擁有者可能會執行經驗證的套件，但不回報啟動收據。所選發布版本與已檢查的檔案仍是有效的佐證，但兩者皆不會被呈現為已確認的目前處理程序身分。

### 在本機 Docker 服務中掛載發布成品 {#mount-a-release-artifact-in-a-local-docker-service}

當閘道器等服務需要隨應用程式成品一同提供的檔案時，請使用 `infrastructure.artifactVolumes`。例如，閘道器可以提供名為 `web` 之釘選應用程式的 `dist/public` 目錄：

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

在 `apps` 中宣告 `web`。當閘道器負責提供其檔案且堆疊不應啟動 web 處理程序時，請設定 `enabled: false`。發布建置器會包含所參照的成品、檢查掛載宣告，並記錄任何已宣告的移轉程式。建置第一個取用者發布版本不需要執行中的堆疊或現有的取用者安裝。

在啟動堆疊之前，請先準備並選取取用者發布版本。Omnitron 會驗證已安裝的負載，並以唯讀方式將其目錄掛載於 `target`。CLI 與 Console 中的堆疊診斷會列出仍在等待選取的應用程式、服務與目標。拓撲可以在其成品安裝前即顯示已宣告的服務。

### 讀取執行中應用程式的來源 {#read-the-executing-applications-origin}

封裝的應用程式可以使用公開的 `@omnitron-dev/omnitron/runtime` 進入點，將其持久輸出與啟動時准入的位元組關聯起來。正常的 Omnitron 啟動引導會在急切提供者初始化之前，透過 Titan 相依性注入提供 `RUNTIME_CONTEXT`。這不會為 Titan 本身新增對 Omnitron 的相依性。

`InstalledRuntimeContext` 具有兩個明確的狀態：

| 狀態 | 意義 | 應用程式行為 |
| --- | --- | --- |
| `verified` | 已編譯的進入點、已安裝的負載、SDK 繫結、Node 執行檔與允許的選項皆與私有安裝收據相符。 | 隨同新的輸出記錄生產者與取用者身分。 |
| `unavailable` | 開發環境或舊版安裝沒有相容的來源合約。 | 回報未知出處或拒絕需要出處資訊的操作。 |

格式錯誤的中繼資料、遭到變更的負載或不相符的執行時期會擲出 `RuntimeOriginVerificationError`。這些失敗絕不會變成不可用的上下文。經驗證的啟動引導子程序必須從同一個已檢查的安裝載入已編譯模組。工作樹開發則保留其一般的載入路徑。

經驗證的上下文包含 `producer`（`ArtifactIdentity`）、`consumer`、`entry`、`payloadSha256`、`executableSha256` 與 `observedAt`。匯入的成品會保留原始生產者的發布版本、資訊清單、封存檔、專案提交與 SDK 提交。取用者會分開記錄所選的發布版本與應用程式別名。本機準備與遠端收據產生會使用相同的來源對應。當相容的擁有者驗證取用者繫結時，CLI 與 Console 會將其應用程式分組在該所選發布版本下，並在展開的佐證中保留每一個原始生產者。因此，同一個取用者發布版本內的不同生產者不會被誤認為衝突的部署。遺失或格式錯誤的取用者佐證絕不會成為已確認的選擇；舊版啟動收據保留其原始意義。遠端匯入仍受上述部署限制規範。

`ownerAttestation` 會明確為 `null`：啟動負載驗證並非處理程序擁有者的啟動收據，也不是對執行中記憶體的持續驗證。較舊的擁有者可能會在啟動身分仍未回報的情況下執行應用程式。應用程式 SDK 無法新增未受支援的擁有者能力。

對於獨立的已編譯指令碼，請在開始工作前呼叫 `verifyInstalledRuntime(new URL(import.meta.url))`。這會驗證實際的指令碼進入點；環境變數、來源檢出目錄的 Git HEAD 與套件版本皆無法替代。瀏覽器 DTO 可以使用來自 `@omnitron-dev/omnitron/runtime/identity` 的 `ArtifactIdentity`、`assertArtifactIdentity` 與 `parseArtifactIdentity`，無需匯入檔案系統或處理程序 API。剖析會驗證六個身分欄位；它不會准入成品或證明呼叫端提供了真實的中繼資料。

對於資料收集器，請在開啟外部串流之前先使用此上下文提交擷取工作階段，並在下游處理過程中保留該工作階段身分。請勿以目前彙總器的執行時期重新標記歷史資料列或其他生產者的訊息。請將缺少的歷史佐證保持為明確狀態。

### 封裝專案特定的發布版本 {#package-a-project-specific-release}

當專案要加入自己的已簽署資訊清單或原生成品時，請使用無介面的 `@omnitron-dev/omnitron/release-archive` 進入點。將核准的檔案填入全新的暫存目錄，然後在加入資訊清單之前先產生雜湊值。

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` 會拒絕符號連結。封存寫入器亦支援用於相依圖的內部相對連結、排序項目、保留可執行位元並移除檔案系統時間戳記。當兩個建置器同時完成時，獨佔建立機制會保護現有的發布版本。

## 建置與檢查 {#build-and-inspect}

註冊專案並提交其 `pnpm-lock.yaml`。所選定的專案提交會決定控制器如何取得框架。

- **套件登錄庫。** 在工作區匯入器中宣告 `@omnitron-dev/omnitron`。控制器會解析專案的登錄庫組態、根據鎖定檔案的 SHA-512 摘要比對原始封存檔、驗證其共同的來源提交，並檢查已安裝的套件檔案。不需要同層級的 Omnitron 簽出複本。封存檔必須包含完整的 `gitHead`；缺少該證據的較舊套件無法確立其框架提交。登錄庫憑證屬於套件管理員組態，而非發佈資訊清單。
- **已提交的框架封存檔。** 工作區可以在 Git 中固定本機框架 tarball。請使用 `--omni-commit <sha>` 提供確切的來源提交。發佈建置器會從所選來源獨立建置該提交、將套件內容與封存檔比對、檢查其鎖定檔案的 SHA-512 摘要，並驗證已安裝的套件檔案。不強制要求特定託管服務商或分支名稱。僅憑取用端專案所撰寫的資訊清單無法單獨確立套件來源。
- **連結的簽出複本。** 進行框架開發時，請將工作區連結指向單一 Omnitron 簽出複本。控制器會從其乾淨的複本建置已連結的套件。混用連結與登錄庫的框架套件會導致建置失敗。

### 判讀建置結果 {#read-the-build-result}

保留下來的資訊清單僅代表封裝已完成，並不代表發佈版本已通過檢查。CLI 與 Console 會解譯同一份記錄的閘門與產出物結果。只有在所有記錄的檢查皆通過且沒有任何產出物失敗時，`release build` 才會以 **0** 結束；若有任何檢查或產出物失敗則回傳 **1**；若缺少檢查或有未完成的檢查（包含 `--skip-gates`、逾時及遭終止的檢查）則回傳 **2**。失敗的優先順序高於未完成的檢查。訊號與較早發生的建置例外狀況則維持一般非零結束碼。

Console 會將未成功的建置標記為失敗、顯示具體的閘門或產出物原因，並保留其發佈 ID、資訊清單、日誌與個別結果以供診斷。通過建置檢查並不代表已獲准部署：選擇該發佈版本時，仍會執行目標端、來源、執行時期、角色與生命週期准入檢查。

### 選擇 SDK 來源 {#choose-an-sdk-source}

儲存庫位置與信任是分開考量的層面。Omnitron 使用 Git 而非託管服務商的 API 來檢查來源歷史記錄。GitHub、GitLab、私有伺服器、鏡像站與本機儲存庫都使用相同的合約。官方套件的儲存庫只是其中繼資料提供的預設值，而非平台強制要求。

請將專案預設值保留在工作區 `package.json` 既有的發佈閘門旁：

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

`repository` 會選取實際的 SDK 來源。`ref` 為選填項目：完整的 `refs/heads/...` 要求確切的提交必須屬於該分支；完整的 `refs/tags/...` 則要求符合該標籤。省略此欄位並不代表預設為 `main`。組態會從所選的專案提交中讀取。選取遵循單一順序：建置覆寫、已提交的 `omnitron.framework`，接著是已鎖定框架套件的儲存庫中繼資料。沒有儲存庫中繼資料的舊版套件會使用建置器套件所宣告的儲存庫。連結開發模式會使用其連結的簽出複本，除非明確選取了其他來源。無效的明確組態會直接失敗，而不會在背景自動改選其他來源。

刻意的單次建置覆寫會取代上述選取結果：

透過 Console 或 RPC 選取其他 SDK 儲存庫或提供任何非空的環境變數覆寫時，在建置開始前必須具備有效的管理員工作階段與持久化的稽核意圖。Git、套件管理員或直譯器的來源指令碼與環境設定，都能夠以控制器的作業系統使用者身分執行程式碼。稽核只會記錄環境變數名稱，絕不記錄其值。空的環境物件不構成覆寫。操作人員仍可使用已提交的來源設定與現有的控制器環境來建置已註冊的專案。本機 CLI 會以呼叫端作業系統使用者的現有存取權限運作；環境驗證依然適用。

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

整合服務與瀏覽器表單可使用 `@omnitron-dev/omnitron/release-source` 中的純函式 `parseFrameworkSource` 來驗證相同的請求。它會回傳 `FrameworkSource` 合約，並拒絕未知欄位、語意不明的參照與憑證；它不會擷取程式碼，也不會授予建置權限。

Console 的建置對話方塊會在 **SDK source** 下方公開相同的選項。一般建置不需要額外欄位。CLI 與 Console 會在建置進度中回報所選的儲存庫、參照與確切提交。覆寫設定會連同建置請求一併記錄，而產生的資訊清單會保留解析後的儲存庫、確切提交及任何必要的參照。若目前沒有管理員存取權限，或較舊的控制器未回報支援此功能，Console 會停用覆寫選項；這些控制器會維持原有的來源選取行為。
憑證必須保留在 Git 的 SSH 代理程式或憑證輔助程式中；包含密碼或 HTTP 權杖的 URL 會在記錄請求之前遭到拒絕。

登錄庫下載會使用 pnpm 本身的組態、驗證機制與 HTTP 用戶端。乾淨的所選工作區會提供 `pnpm-workspace.yaml` 與 `.npmrc`；使用者組態則提供憑證，包含僅限使用者的 `tokenHelper` 命令。作用域登錄庫、TLS 與 Proxy 選項遵循與凍結安裝相同的優先順序。下載驗證絕不會執行套件生命週期或 `.pnpmfile` 掛鉤。原始壓縮位元組必須先符合已提交的 SHA-512，其內容才能用於確立套件身分。

請在沒有 `GIT_DIR` 或 `GIT_OBJECT_DIRECTORY` 等 Git 儲存庫／物件重新導向的一般環境中執行控制器。來源驗證會拒絕這類覆寫，因為它們可能改變實際受檢查的儲存庫。發佈執行器會繼承環境中的既有鍵值。若內部登錄庫請求需要移除某個鍵值，該請求會在啟動工作程序之前遭到拒絕；部分環境不會被視為隔離的處理程序環境。Git 憑證輔助程式與 SSH 組態仍可正常使用。

### 從本機來源建置 {#build-from-local-sources}

已註冊專案的本機 Git 簽出複本會提供其所選提交；複製這些本機輸入時，不需要可連線的專案託管服務。當 SDK 提交僅存在於建置機器上時，請明確使用本機 SDK 儲存庫：

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

建置器仍會建立乾淨的複本、執行凍結安裝與已宣告的閘門，並驗證封存檔內容。環境中必須具備已準備好的相依套件或可存取的登錄庫；選用本機 Git 並不會讓缺少的套件憑空出現。若要進行完全離線建置，請先準備好這些相依套件與任何閘門測試夾具。

來源發佈狀態是一項獨立的建置時期觀察結果。本機儲存庫即使尚未發佈到遠端，仍可作為有效的建置輸入。網路失敗或無法取得祖先提交屬於**未驗證（unverified）**，而非提交未發佈的證據。僅憑快取的遠端追蹤分支並不足以確立已發佈狀態。堆疊的 `release.requireOnRemote` 原則決定部署是否必須具備已確認的遠端發佈狀態。若省略或設為 `false`，則遠端發佈並非先決條件；發佈版本仍須滿足所有其他要求。若明確設為 `true` 則會強制執行，包含匯入的產生端在內。來源覆寫不會略過閘門、總和檢查碼檢查或該項原則。這些狀態絕不代表應用程式正在何處執行。離線使用同樣要求所選來源、相依套件與已宣告的閘門在該環境中皆可取得。

在 Console 的 **Releases → Built with** 與 CLI 命令 `omnitron release show` 中，皆可辨識框架來源與套件數量。在 CLI 上加上 `--json` 可檢查記錄的 npm 版本與完整性摘要。在遠端堆疊上，登錄庫發佈版本需要經過驗證的執行擁有者與相容的 Node 目標環境。其應用程式 SDK 仍維持產生端所識別的確切封裝圖譜，不必與執行擁有者的 SDK 提交相同。僅升級後端時，可能會讓較舊的執行擁有者繼續負責管理應用程式。

發佈准入會透過與安裝相同的已註冊 SSH 憑證、主機驗證與私有 Netron 端點來取得原生證據。它不會從公開常駐程式版本推斷相容性，也不要求應用程式使用控制器的 SDK。目前的遠端受管擁有者探測支援 Linux systemd 安裝；本機安裝則會驗證本機主機上的常駐擁有者與原生可執行檔。若擁有者或控制器授權有所變更，該證明便會失效。無法連線的擁有者、不完整的目標環境或耦合的常駐程式，都會在任何遷移或應用程式重新啟動之前遭到拒絕。請修復所述狀況並重複進行發佈檢查；單純變更建置戳記並不會確立相容性。

固定 `--project-commit` 可重現建置。對於連結來源，可透過 `--omni-commit` 選取修訂版本；對於登錄庫套件，該參數會檢查其封存檔已固定的確切提交。

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` 會納入該堆疊閘道環境所需的靜態套件組合。部署作業會保留執行中與已停止閘道所掛載的建置目錄，包含直接掛載建置目錄的較舊閘道。缺少 `current-<project>-<stack>` 連結並不會指向其他建置：原始掛載仍會受到保護，不會在保留清理時被移除。當較新的建置發佈時，現有的瀏覽器分頁仍可繼續存取其含有內容雜湊的資產。

`--keep-source` 會在成功後保留建置複本。`--skip-gates` 會將閘門記錄為未執行，且不會產生適用於要求這些閘門的堆疊之已驗證發佈版本。

若要將工作區既有的檢查作為發佈閘門執行，請在工作區 `package.json` 中宣告其指令碼名稱。例如，當兩個指令碼皆存在時，可設定 `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`。每個閘門都會依序透過 `pnpm run` 執行，並套用個別閘門的期限（`1..1440` 的整數分鐘；未列出的閘門預設為 `120` 分鐘，且每個 `GateOutcome` 都會記錄 `timeoutMs`）。未知的閘門名稱或超出範圍的逾時設定會導致預覽與建置皆失敗，且建置器會在每個閘門執行前重新驗證 Git 固定的閘門原則與指令碼主體。失敗或中斷的指令碼會使其後每個閘門標記為 `not-run`。每個工作區僅能使用一種閘門定義。同時提供此清單（或 `gateTimeoutMinutes`）與 `scripts/gates.mjs` 的專案將無法通過驗證。

部署前請先檢視閘門結果與產出物清單。資訊清單說明了建置的內容；常駐程式的稽核軌跡則記錄了堆疊實際採用的發佈版本。

## 了解已建置的內容與正在執行的內容 {#understand-what-is-built-and-what-is-running}

一個專案擁有多個堆疊。發行版是已儲存的建置產物，可部署至多個堆疊；建置或下載發行版並不會啟動任何應用程式。請將以下觀測項目區分開來：

| 證據 | 所確立的內容 |
| --- | --- |
| 發行版資訊清單 | 原始碼提交、建置閘門與打包產物 |
| 目前堆疊清冊 | 觀測到的處理程序狀態、應用程式數量與節點可達性 |
| 最後記錄的部署 | 該堆疊最新的 `stack.start` 稽核紀錄 |
| 證明（Attestation） | 探針量測的內容、所在堆疊與量測時間 |
| Git 發布快照 | 建置時記錄的原始碼發布結果；新建置會查詢宣告的遠端來源 |

在 Console 中選取專案並開啟**發行版**。**部署狀態**會列出其堆疊、配置位置、執行中／已設定的應用程式數量，以及最後記錄的部署。相同的檢視畫面也會出現在發行版與堆疊詳細資料中，並透過堆疊與發行版連結彼此串連。產物清單計算的是控制器上在所選專案篩選條件內的儲存空間，而非執行中部署的數量。**主機高負載**記錄的是檢查完成時建置主機的五分鐘平均負載高於其 CPU 核心數的情況；閘門結果則維持分開呈現。

例如，`dev: stopped, Apps 0/6` 與 `test: running, Apps 6/6` 描述了兩個已設定的堆疊，其中只有遠端堆疊正在執行。位於 `test` 旁的歷史發行版，並不能證明這些處理程序在後續更新後仍在使用該建置。更新後的擁有者會回報已驗證的啟動憑證：發行版 ID、原始資訊清單 SHA-256、產物 SHA-256、啟動 ID 與驗證時間會隨每次處理程序觀測一同傳遞。只有當每個觀測到的執行中應用程式都具備完整且一致的啟動證據時，Console 才會顯示**啟動發行版已驗證**。缺少的對等節點、舊版擁有者、衝突的資訊清單與混用的發行版都會明確呈現。憑證識別的是啟動時准許載入的產物；它不會持續檢查已載入記憶體中的程式碼。切勿從最後一筆稽核紀錄、目錄名稱或建置快取標記推斷啟動身分。無法連線的節點或失敗的清冊請求會保持未知狀態，而非視為已停止或空無一物。啟動憑證信任節點、其處理程序擁有者與本機檔案系統；它們並非用於防範遭入侵主機或具有相同作業系統使用者權限的其他處理程序之已簽章遠端證明。

擁有者也會回報應用程式目前的 `generation`，且獨立於其憑證的 `launchId`。當擁有者提供世代編號時，共用讀取器會要求兩者相符。這涵蓋沒有單一主 PID 的執行緒工作程序、處理程序集區與僅有工作程序的應用程式；`pid: null` 並不代表此類應用程式已停止。替換子處理程序會使目前的憑證失效。對於已安裝的應用程式，自動替換會在衍生前重複執行原始可執行檔與載入器環境的驗證。當成員組成穩定後，擁有者會再次檢查已安裝的發行版，並僅確認在整個檢查期間觀測到的確切、存活的監督者子處理程序與集區工作程序。若出現檔案變更、准許檢查失敗、遺失工作程序或並行停止的情況，原因會明確維持為**未回報**。因此，正常的工作程序回收可以在不重新啟動整個應用程式的情況下重新取得已驗證憑證。部分完成的擴縮容可以確認實際成員；就緒狀態與請求的工作程序數量仍屬於分開的觀測項目。

過時或格式錯誤的世代編號無法靠正整數 PID 來補救。沒有世代編號的舊版擁有者會保留其以 PID 為基準的讀取方式；沒有主 PID 的應用程式則會維持**未回報**，直到更新後的擁有者能觀測其啟動為止。單靠後端更新無法憑空補齊這項缺失的證據。對於分散式堆疊，每個實體複本都帶有自己的世代編號與憑證；彙總列絕不會替代無法使用的複本。

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

這個唯讀命令使用與 Console 相同的模型。結束代碼 `0` 表示可用的觀測結果足以解析報告；`2` 表示證據不完整，包括目前發行版未回報或無法取得歷史紀錄／清冊；`1` 表示命令執行失敗。JSON 會將 `inventory`、`history` 與各堆疊的 `runningRelease` 分開列出。較舊的 `list` 與 `show` JSON 為了相容性仍保留 `deployedOn`，並以 `deploymentEvidence: "audit-history"` 標示其含義。

當啟動證據遺失或安裝可能已變更時，請使用堆疊「部署狀態」列上的**檢查已安裝檔案**，或在 CLI 中加上 `--inspect-installed`。這是一項可供檢視者使用的明確唯讀操作；它絕不會在狀態輪詢期間執行，也絕不會重新啟動應用程式。節點會將其讀取操作繫結至擁有者對處理程序、啟動時間與進入點的最新觀測結果，然後對保留的封存檔與目前的啟動引導程式計算雜湊值。控制器會將封存檔的 SHA-256 **與位元組數**比對每一個相符的專案資訊清單。

結果會將保留的基礎發行版與已安裝的修改區分開來。啟動引導程式變更或回報的框架建置版本不同都會標示為**已修改**。重複使用的產物可能符合多個發行版：所有候選項目都會保持可見並標記為具歧義。相符的啟動引導程式僅為部分的安裝檢查；其他檔案與已載入的記憶體尚未經過驗證。磁碟觀測結果絕不會建立啟動憑證。遺失封存檔、不支援的節點後端、無法取得的建置戳記、目錄錯誤與檢查期間發生的變更都會明確呈現，而不會造成錯誤比對。JSON 會新增一個獨立的 `installed` 集合而不變更 `runningRelease`；若有修改、歧義或不完整的檢查，同樣會以代碼 `2` 結束。

檢查作業設有上限：每個節點一次掃描、最多 32 個應用程式控制代碼、每次安裝最多 8 個封存檔、每個封存檔上限 512 MiB，且每個節點的封存檔輸入總量上限為 2 GiB。封存檔子處理程序有 10 秒的逾時限制與受限的輸出大小；節點的磁碟作業則有 45 秒的逾時限制。單一堆疊最多檢查 16 個節點（並行請求數為 4），並會回報任何因時間預算而被排除的節點。較大型的安裝或缺少來源的情況需要另行進行完整性調查。檢視者不得傳入任何檔案路徑、環境變數或封存檔內容。

中性的**歷史紀錄：test** 標籤表示已記錄的部署。**Git：已記錄發布**表示資訊清單記錄了正面的原始碼發布結果。**Git：未發布來源**表示記錄了負面結果，包括明確為本機的來源。**Git：未驗證**表示建置器無法確立發布狀態。這些標籤描述的是原始碼證據，而非在 localhost 上執行、產物儲存區上傳狀態或 Git 伺服器目前的可用性。

新建置會查詢所宣告遠端來源目前的分支與標籤。僅憑快取的遠端參考無法確立發布狀態。較舊的資訊清單會保留其建置器所做的較弱遠端追蹤觀測結果；升級 Console 並不會強化或改寫這些憑證。請重新建置以取得新的觀測結果。既有的 `requireOnRemote` 堆疊原則會繼續評估已記錄的結果，使升級不會無聲地使已釘選的發行版或回滾失效。

匯入的設定會保留其執行時期命名空間。部署狀態會將該命名空間聯結至標準專案／堆疊並選取最新紀錄。衝突的紀錄或無效的時間戳記會保持明確的不確定狀態；不需要額外的專案註冊。

瀏覽器安全的 `@omnitron-dev/omnitron/release-reading` 進入點匯出了 `readReleaseDeploymentState`、`stackDeploymentHistory` 與 `readSourcePublication`，供其他用戶端使用。它會組合既有的堆疊與稽核 API，而不進行任何佈建、啟動、停止或部署操作。

## 相依性身分識別 {#dependency-identity}

進行本機 SDK 開發時，請執行 `omnitron sdk init` 來安裝或升級受管理的 pnpm 勾點。在開發設定檔中，相對路徑的 `file:` 與 `link:` 覆寫會從取用端工作區解析，包含遞移相依性。若為已發布套件，請使用 `omnitron sdk registry`；若為已提交的封存檔，請使用 `omnitron sdk vendored`。

本機套件組合會攜帶工作區套件與本機 `file:` 封存檔覆寫。它會向 pnpm 查詢實際生效的覆寫項目、驗證每個封存檔的套件名稱，並將其版本與 SHA-256 記錄於 `BUNDLE.json`。目標端會安裝完全相同的位元組。若缺少封存檔或封存檔位於其來源工作區之外，建置將會失敗，而不會靜默改選已發布的套件。在套件組合完成前會再次驗證複本；打包期間變更封存檔會導致建置失敗。封存檔內容、解析設定與鎖定檔（lockfile）也會納入應用程式建置快取，包括同版本的替換。

直接相依性與選用相依性會與遞移取用端使用相同的覆寫。登錄檔版本覆寫亦會予以保留。平台專屬二進位檔會在目標端進行安裝；macOS 的 `node_modules` 目錄樹絕不會複製到 Linux。將相依性發布至 npm 後，請更新其版本與鎖定檔、移除其本機封存檔覆寫，並在部署前驗證乾淨安裝。

### 從登錄檔驗證相依性 {#promoting-a-dependency-from-npm}

針對協調發布的 Xec 或 Kysera 發行版，請將每個確切版本與發布者儲存的 SHA-512 進行比對。已接受的上傳、發行標籤（distribution tag）與可下載的 tarball 可能會在不同時間點變得可見。請從全新的快取依照套件名稱與確切版本下載，以使用與安裝時相同的索引。如果在 npm 接受上傳後此讀取回傳 `ETARGET`，請保留原始憑證並在登錄檔索引更新後重試讀取。

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

將下載位元組的 SHA-512 同時與登錄檔完整性摘要以及準備憑證進行比對（Omnitron 0.4.46 釘選了 Xec `0.13.11` 與 Kysera `0.10.8`）。待整批項目皆相符後，再一併更新資訊清單與鎖定檔。將任何最低發行年齡例外範圍限制在確切且已驗證的套件版本。使用相同的 Node 可執行檔、pnpm 版本與目標，從兩個獨立的乾淨簽出執行兩次建置。比對執行時期、應用程式封存檔與靜態資產，然後針對目標執行時期測試所產生封存檔的准許檢查。線上發行版註冊項目仍會持續參照其原始摘要。

### 追蹤遠端傳輸 {#following-a-remote-transfer}

在專案工作區中開啟**部署**，或執行 `omnitron --json stack progress <project> [stack]`。每次遠端堆疊啟動都會為跨節點的佈建與交付指派一個操作 ID。展開**傳輸詳細資料**即可複製該 ID、時間戳記或所選發行版。共用主機與應用程式名稱的兩個堆疊會擁有各自獨立的觀測紀錄。每個堆疊、節點與應用程式的最新報告都會保存在控制器記憶體中。較舊版本的控制器可能會提供不含工作區身分的報告。Console 會將這類報告置於明確的控制項之後。請使用**稽核**查看已記錄的啟動，並使用**發行版**查看處理程序載入了哪個產物的證據。

## 驗證連結的原始碼簽出 {#validate-linked-source-checkouts}

開發中的應用程式可以共用同層級的 Omnitron 簽出目錄。發行版建置器會使用已釘選提交的乾淨複製（clone）來重現該相對配置。應用程式工具可透過僅限 Node 使用的 `@omnitron-dev/omnitron/source-layout` 進入點來套用相同的驗證：

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

規劃器會拒絕多個外部原始碼根目錄、非工作區目標以及逸出隔離建置目錄的配置。工具也必須檢查已安裝的連結與套件資訊清單是否存在。已發布的相依性不需要同層級簽出配置。切勿以允許的連結數量上限來取代此驗證：新增框架模組並不會改變配置是否可重現。

在首次進行限定範圍的登錄檔轉換期間驗證已修補的前置鎖定檔時，`@omnitron-dev/omnitron/source-layout` 亦會匯出 `previousPrismLayout(lockfile, selector, digest)`（要求確切的 `'@omnitron-dev/prism@<semver>'` 選取器與 64 位十六進位 SHA-256 摘要，且須符合鎖定檔的 `patchedDependencies` 以及每個 Prism 快照的 `patch_hash`）。`readReleaseGraph` 與 `readFrameworkLayout` 仍會繼續拒絕候選發行版上所有本機的 `@omnitron-dev/*` 修補程式。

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

認證（attestation）記錄了探針針對具名堆疊（named stack）上某個發行版本所測得的結果。僅僅建置成功，並不足以證明已部署的應用程式能正常運作。

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` 會在堆疊的節點上暫存該發行版本自身的探針，並在其部署租約（deployment lease）下執行。探針實作由專案提供。常駐程式會記錄執行結果以及探針來源的出處資訊。

若要改為提交先前已收集的結果：

```bash
omnitron release attest <release-id> --stack test --from result.json
```

請擇一使用輸入模式：`--on-node` 或 `--from`。常駐程式會依據部署歷史紀錄檢查認證的新鮮度（freshness）。已記錄的探針失敗仍會維持失敗狀態；儲存該結果並不會將其轉變為通過的閘門。

## 在機器之間搬移發行版本 {#move-a-release-between-machines}

在常駐程式組態中設定 `releaseStore`，並將其憑證保存於保存庫（vault）中。傳輸指令會使用成品儲存庫（artifact store）：

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

拉取（pull）會在讓收到的發行版本於本機可用之前先進行檢查。`--root <dir>` 用於變更本機發行版本根目錄。當發現儲存庫損毀時，`push --repair` 會重新寫入物件；這是一項明確的修復操作。

### 建置節點上的私有 S3 {#private-s3-on-a-build-node}

單一 S3 儲存貯體（bucket）可以同時服務位於不同機器上的建置器（builder）。當建置器能直接連線時，請使用其 HTTPS 端點。對於繫結至回環介面（loopback）的 MinIO 服務，請為儲存主機上的建置器設定其本機端點；在其他建置器上，則在常駐程式組態中新增通往同一儲存貯體的 SSH 路由。Omnitron 會透過 Xec 為每次傳輸開啟私有轉發通訊端（socket）。CLI、建置工作（build job）與 Console 皆共用相同的組態。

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

SSH 服務帳號僅需擁有轉發至已宣告的數字型回環位址與連接埠的本機轉發權限。請將其金鑰限制為僅能存取該目標，並停用 Shell 工作階段、代理程式轉發（agent forwarding）、PTY 及遠端轉發功能。已加密的私鑰可在 `ssh.passphrase` 中指定保存庫項目。在啟用該路由之前，請透過節點註冊或其他受信任的管道驗證 SSH 伺服器指紋。S3 金鑰會獨立控管存取權限：請將寫入者（writer）的權限限定於其自身專案的物件，並僅授予讀取者（reader）擷取已驗證發行版本所需的權限。

執行 `omnitron release preflight` 或開啟 **Releases → Build a release** 以檢視已設定的目標位置。此項檢查僅會讀取組態。若要確認實際傳遞是否正常，請發佈一個已檢查的發行版本、在另一台主機上將其拉取下來，並比對索引的 SHA-256。已關閉的 SSH 路由會中止傳輸；重複執行該操作則會檢查 S3 索引。除非已設定該路由，否則不同機器上的回環端點指向的是各自獨立的服務。在引入選用的 SSH 組態或將格式 2（format 2）索引寫入共用儲存貯體之前，請先升級所有參與的用戶端。

對於共用儲存庫，請為每個專案的前綴核發獨立的寫入者憑證，並為其取用者（consumer）核發唯讀憑證。授予寫入者對其專案物件的條件式 PUT 與 GET 權限，並將系統管理員身分保留於儲存主機上。在指派工作設定檔之前，請先使用合成發行版本（synthetic release）驗證存取控制：讀取者必須無法寫入、建置器必須無法寫入其他專案的前綴，且對已知索引進行匿名 GET 也必須失敗。在每台參與主機完成拉取後以及傳輸中斷後，請比對實際的索引摘要與封存檔位元組。

僅用於轉發的 OpenSSH 帳號可使用 `AuthenticationMethods publickey`、`AllowTcpForwarding local`、`PermitOpen 127.0.0.1:<s3-port>` 與 `MaxSessions 0`。請為此帳號停用 Unix 通訊端轉發與反向轉發、代理程式轉發、X11 以及 PTY 配置。為每個節點核發獨立金鑰，並確保該帳號可讀取已授權的公開金鑰。確認實際生效的 `sshd -T -C` 原則，並測試一個允許的目標與一個遭拒絕的目標。將 SSH 憑證與 S3 憑證分別保存於各自節點的保存庫中。

請同時檢查 S3 伺服器的安全性支援狀態及其與條件式寫入的相容性。在廠商公告所記錄的條件下，2025 年 9 月的已封存 MinIO Community 映像檔會接受偽造的未簽章尾部（unsigned-trailer）寫入。隔離的儲存貯體與私有網路並不會驗證請求簽章。[MinIO 安全性公告](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## 保留可復原的成品 {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

若未加上 `--yes`，prune 只會回報將會移除哪些項目。透過 RPC（`OmnitronRelease.prune`）以及在 Console 的 **Releases → Prune** 中，執行刪除需要提供預覽時所傳回的 64 字元十六進位 `review` 摘要（舊版的 `apply: true` 會遭到拒絕），並支援依專案限定範圍。套用清理時會保護最新部署紀錄與使用中堆疊選取項目所指名的發行版本（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease`，以及背景工作或取用者證據）。若無法取得該歷史紀錄，或已記錄的發行版本缺乏識別身分，一般套用清理將會拒絕執行。此保護機制並不代表對目前處理程序身分的認證；在刪除之前，請明確保留復原成品並調查任何帶外（out-of-band）部署。

保留成品只是復原作業的一部分。先前的應用程式仍必須與目前的結構描述（schema）相容。請參閱[正式環境準備就緒度](../deployment/production-readiness.md)。

## 專案工具整合 {#project-tool-integration}

應用程式專屬的探針與帳號工具屬於應用程式儲存庫。Omnitron 負責提供節點傳輸、部署協調與容器位址。

容器環境會使用 `<PROJECT>_PG_CONTAINER`、`<PROJECT>_REDIS_CONTAINER` 與 `<PROJECT>_GATEWAY_CONTAINER`。命名空間源自已註冊的專案名稱，將其轉為大寫並把標點符號替換為底線。環境變數的值則使用該堆疊實際的容器前綴。因此，名為 `sample` 的專案會收到 `SAMPLE_PG_CONTAINER`，即使其容器使用了自訂前綴亦然。

這項契約讓私有應用程式能持續作為整合測試平台，而無須將其身分識別納入框架之中。

操作人員端的 TypeScript 工具可以從 `@omnitron-dev/omnitron/operations` 匯入 `createDaemonClient`、`ExecutionService`、`RemoteDeployer`、`buildBundle`、`archiveBundle` 與 `StackInfrastructureManager`。這是一個伺服器／CLI 進入點：請勿將其打包進瀏覽器套件中，並讓常駐程式將傳輸憑證保留在其保存庫內。常規的 CLI 與 Console 管線（Pipeline）仍是執行與追蹤部署作業的介面。

### 驗證部署收據 {#deployment-target}

管線（Pipeline）可能在暫存建置後便順利結束。若要判斷它是否也啟用了預期的應用程式，請分別檢查已儲存的目標與執行收據。`@omnitron-dev/omnitron/deployment-target` 中的輔助函式可回答三個問題。

| 問題 | 檢查項目 |
| --- | --- |
| 這是否為預期的路由？ | `registeredDeploymentTarget` 會從單一無條件、無重試且無相依性的 Xec 步驟中讀取 `OMNITRON_DEPLOYMENT_TARGET`。該目標會繫結專案、堆疊、節點 ID、操作人員提交（commit）、修訂版（revision）與成品摘要。節點必須與該步驟相符。 |
| 這是否為已檢閱的請求？ | `matchesDeploymentRequest` 會比對執行（run）與 Pipeline ID、預期的定義修訂版、目標及選用的檢閱摘要。參數化執行（parameterized run）不符合資格。 |
| 它是否回報已啟用？ | `deploymentConfirmed` 要求該次執行與單一 Xec 步驟皆成功、結束代碼為零，且最後一行 JSON 僅包含 `status: "confirmed"` 與相符的 `deployment`。 |

請對限定範圍探索（scoped discovery）的前兩筆結果使用 `checkedDeploymentCatalog`。它會拒絕來自忽略範圍設定之較舊控制器的無關資料列。已儲存的路由本身並不賦予任何授權。如需瞭解目前的處理程序狀態，請參閱[正在執行的發行版本](#understand-what-is-built-and-what-is-running)。

## 指令參考 {#command-reference}

| 指令 | 用途 |
| --- | --- |
| `omnitron release build <project>` | 建置已釘選的專案與執行時期提交 |
| `omnitron release list` | 列出控制器成品與已記錄的部署歷史紀錄 |
| `omnitron release status <project>` | 觀察堆疊配置、處理程序狀態與獨立的部署歷史紀錄 |
| `omnitron release show <id>` | 檢視提交、閘門與成品 |
| `omnitron release attest <id>` | 記錄堆疊的探針結果 |
| `omnitron release push <id>` | 上傳至已設定的成品儲存庫 |
| `omnitron release pull <id>` | 擷取並驗證已儲存的發行版本 |
| `omnitron release prune` | 預覽或套用保留清理 |

對任何指令加上 `--help`，即可查看其完整的選項清單。

## 在不損及執行中版本的前提下進行準備 {#prepare-without-damaging-the-running-release}

遠端應用程式安裝會使用依套件版本與構件摘要識別的獨立目錄。重新安裝套件版本不會清除目前正在執行的目錄。傳輸失敗、封存驗證失敗或目標檢查失敗時，現有的應用程式檔案都會保留在原處。已檢查的發佈版本絕不會在抵達時安裝套件。明確的舊版開發套件組合路徑具有獨立的安裝與引擎檢查；它不是遭拒的已檢查發佈版本之備援機制。

安裝收據會記錄未變更的應用程式 SDK 與酬載、生產者與消費者身分、確切的執行目標以及實體擁有者繫結。即使 SDK 位元組相符，系統仍會拒絕重複使用其他擁有者的收據。準備階段不會評估應用程式模組。已安裝的項目必須先通過收據檢查，才能進行啟動引導內省（bootstrap introspection）或指令碼執行；遺失或經修改的收據無法靜默將其轉為開發應用程式。

對於每個節點，所有選定的構件都必須成功安裝並完成遷移，才能發佈新的開機定義。只要有一項準備工作失敗，該節點上的任何候選項目都不會被啟用。先前成功的遷移可能已經提交：這並非跨應用程式資料庫的交易作業。請使用向下相容的結構描述變更以及經驗證的資料庫備份。

發佈作業會保留選定部署範圍以外的應用程式定義，在保留掛鉤的同時更新明確主機升級合約的發佈路徑，並透過原子檔案替換寫入私有開機檔案。節點上的私有註冊快照支援在發佈或註冊失敗後還原先前組態。多檔案發佈可能會被中斷；主機升級預檢會拒絕不一致的組態。組態還原本身並不能證明執行中的處理程序已回復；請檢查應用程式健康狀態與部署結果。

### 領先執行中檢出版本進行建置 {#published-source}

假設一個乾淨的已註冊檢出需要停留在修訂版本 A，而其已發佈分支已準備好進入修訂版本 B。對於單一 `xec update stack-auto` 操作，請在獨立的私有原則中的 `builder` 下放入 `publishedSource` 物件。它恰好接受三個欄位。

| 欄位 | 必要證據 |
| --- | --- |
| `localCommit` | A 的完整 SHA。已檢出的分支、其本機分支參照與 HEAD 必須一致。 |
| `commit` | B 的完整 SHA，為衍生自 A 的不同提交。本機遠端追蹤參照與遠端通告的分支都必須指向 B。 |
| `remoteSha256` | 已核准擷取 URL 的小寫 SHA-256，結尾不得有換行字元。該遠端必須只有一個擷取 URL 與一個相同的推送 URL。 |

發行者會從已驗證的追蹤參照建置乾淨的快照，使已註冊的檢出及其相依性保持原狀。在派送前對任一修訂版本或遠端所做的變更都會阻擋該次更新。在遺失回覆後進行檢閱、準備、啟用與協調時，請保留相同的原則。後續的分支變更無法告訴您已派送的操作是否曾執行過。在做出下一個決定前，請先檢查其收據。

此模式不支援 `--watch`。省略 `publishedSource` 即可跟隨本機分支。針對後端交接，請另外驗證任何[歷史掛載收據](./backend-handoff.md#historical-mounts)。

### 選擇性測試、發行者建置與離線套件組合 {#selective-tests-and-issuer-builds}

- **選擇性測試預覽與執行：** 在啟動建置前，預覽建置於固定修訂版本上將會執行哪些測試閘門：
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  （傳入回傳的 `--test-scope <digest>` 會將建置繫結至該確切選擇；請注意，沒有 `--test-base` 歷史記錄的淺層複製無法證明受影響集合）。實作選擇性閘門的專案會公開 `scripts/gates.mjs --only=...`。匯入生產者構件的堆疊也可在 `StackReleaseRequirements` 中強制執行 `release.requiredProducerGates`。
- **發行者建置與離線登錄檔套件組合：** 使用 `omnitron release build ... --issuer <node-id> --run-id <uuid>` 將發佈建置委派給已註冊的發行者節點（或使用 `omnitron release plan-build ... --capture-for --workflow --issuer ...` 檢查建置計畫）。針對無法存取即時登錄檔的 Linux x64 發行者建置，請透過 `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` 提供經驗證的離線鏡像。
- **離線網頁子樹與原生 `sourceStamp` 驗證：**
  `inspectReleaseArtifact` 會同時驗證靜態網頁建置的 `subtree: { directory, manifestSha256, artifactSha256 }` 以及原生構件的 `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`（`outputsSha256`）。
- **內嵌 SDK 採用與回復準備：** 使用 `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` 內嵌乾淨的 Omnitron 修訂版本，並透過 `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` 加以採用。在將消費者堆疊切換至新的登錄檔 SDK 發佈版本前，請使用 `omnitron sdk registry --prepare <candidate> --previous <checkout> --check` 準備其回復快照。

### 不可變靜態資產集區 {#immutable-static-asset-pools}

為了避免使用者在跨前端部署期間仍保持分頁開啟時發生 `ChunkLoadError`，請將先前的雜湊資產保留在主機位於 `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` 的不可變資產集區中：

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

每個請求都會宣告 `(project, stack, app)` 擁有者以及完整目錄的 SHA-256 資訊清單。發佈作業會拒絕位元組不同的 URL 碰撞，記錄用於當機復原的持久待處理資訊清單，並對不存在的資產傳回帶有 `Cache-Control: no-store` 的真正 `404` 回應（絕不回退為 SPA HTML）。伺服器端部署指令碼可使用來自 `@omnitron-dev/omnitron/operations` 的 `RemoteDeployer.carryPreviousBuildForward`（限定擁有者範圍）、`immutableAssetsRoot(owner)`、`publishLocalAssets` 與 `verifyLocalAssets`（`LocalAssetProof`）。

### 在舊網站服務流量期間暫存閘道 {#prepare-gateway}

針對直接閘道，請在**首次** Files 傳遞期間要求暫存。從已建置的控制器檢出及經檢閱的應用程式原則出發，在準備階段暫停以於切換前檢查結果。

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

準備階段會在原始網站保持上線的同時驗證候選樹。既有的準備作業會保留其原始輸入。在啟用時，`preserve` 轉換會檢查執行中的基礎設施以及經檢閱的來源與目標樹。回復操作也會檢查選定的世代。

若發佈版本變更了一個現有的 OpenResty 模組，雙方對等端都必須支援 `--stage-gateway-lua`。請在首次準備時將它與 `--stage-direct-gateway` 一併包含。已掛載樹中僅允許變更一個權限模式為 `0644` 的一般 `lua/<name>.lua` 檔案。該目錄必須在同一個閘道容器中保持唯讀掛載。

在保留停止期間，接收端會驗證已掛載的位元組、測試組態，並在驗證後允許一次重新載入。它必須在同一個主處理程序下觀察到穩定的替換背景工作處理程序。閘道維護隔離會對部署與通知鍵使用 Redis Lua 比較並交換，且主機升級與應用程式推出都會在單一閘道世代與探測權杖下驗證 `/` 與 `/api/main/health`（要求 JSON `status: "online"` 並拒絕 SPA HTML 回退）。應用程式推出派送使用 `OmnitronProject.dispatchReviewedRelease`（繫結單次使用的控制器嘗試計數器，使中斷的派送能安全地恢復一次，並要求至少間隔 5 秒的 3 次全新健康觀測，同時驗證 `builder.sdk` 與背景工作處理程序集區控制代碼）；無人值守的 Linux 部署也可透過 `pnpm exec xec update deploy <policy>` 驅動。若遺失回覆或背景工作處理程序發生飄移，請保留兩個建置、停止記錄與接收端日誌。先協調該操作，再進行下一個動作。切勿重複執行重新載入。

若直接閘道上傳在發佈前遭拒，接收端 CLI 會以 `GATEWAY_UPLOAD_REFUSED` 結束並保留接收端日誌，同時不會修改即時選擇器或執行中的應用程式。控制器與接收端 CLI 皆可檢閱單次僅限靜態檔案的重試：

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

在檢閱與重試時請省略 `--stage-direct-gateway` 與 `--stage-gateway-lua`；Xec 會從準備日誌中復原原始暫存輸入。檢閱作業會驗證原始請求、接收端上兩個已安裝的應用程式樹、即時選擇器以及拒絕證據（通訊協定 1 會檢查符合封存大小與 SHA-256 的單一未動過遭拒上傳；通訊協定 2 會驗證具型別的拒絕封條）。重試只會暫存靜態樹，而不會重新安裝應用程式、切換選擇器或重新載入閘道。

針對保留容器的本機工作樹堆疊，請參閱[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway)，以針對 Git 提交與即時掛載檔案檢閱並證明單一的本機 `lua/*.lua` 變更。在沒有作用中基礎設施監視器的已停用本機堆疊上冷開機後，請先使用 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` 檢閱保留的容器（這會標記 `coldGateway: true` 並需要明確的 `--review <digest>` 來記錄 `retainedGatewaySha256`），接著執行 `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`。確認冷閘道會讓應用程式保持停止狀態（`savedStart: null`、`launch: "separate-review-required"`），且不會授權啟動、SDK 更新、備份或資料庫遷移。

`omnitron fleet publish-assets` 會獨立保留不可變的公開資產。選擇一個節點 ID 或 `--local`，並搭配擁有者與固定的來源清冊提供 `--request`。收據會回報新增與重複使用的檔案。這能讓舊的雜湊區塊在切換期間仍可供瀏覽器存取。

部署通訊協定使用以已註冊服務帳戶執行的隱藏接收端指令，在發佈前具備私有 `0600` 封存描述元（`O_CREAT|O_EXCL|O_NOFOLLOW`，上限 512 MiB）與描述元身分檢查：`omnitron fleet verify-published` 會驗證兩個已安裝的應用程式樹與擁有者證據、`omnitron fleet probe-static` 會檢查服務帳戶與私有鎖定目錄、`omnitron fleet receive-static` 會透過 stdin 串流並驗證封存、`omnitron fleet review-static` 會以唯讀方式檢查拒絕證據、`omnitron fleet select-static` 會檢查或切換直接選擇器，而 `omnitron fleet gateway-operation` 會處理已核准的發佈作業。請執行經檢閱的部署工作流程，而非手動呼叫這些背景工作指令。請參閱[主機升級指南](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md)。

針對需要暫存相容同 SDK 回復版本（`xec recovery-handlers`）、驗證歷史登錄檔遷移程式（`reviewRegistryCliRelease`）以及協調已註冊 PostgreSQL 資料擁有者（`xec migrate-release`）的擴充性 PostgreSQL 遷移，請參閱[經檢閱的擴充性 PostgreSQL 遷移](./migrations.md#reviewed-additive-postgres-migrations)。

### 驗證下一次背景服務啟動 {#verify-daemon-startup}

在進行受控的背景服務升級前，Omnitron 會將服務中的清冊與全新背景服務從磁碟載入的組態進行比較。遺失的應用程式或過時的發佈路徑會在停止背景服務前使預檢失敗。系統會擷取派生（forked）背景服務實際使用的 Node 執行檔並重複用於受控重新啟動，而不會變更主機的全域 Node 連結。Systemd 升級會保留所擷取單元的執行時期繫結。還原後必須通過應用程式專屬的健康檢查。

沒有執行時期的新節點預設使用 Node 22.23.4。現有的執行時期不會因部署而遭到全域替換。在升級執行其他軟體的主機時，請檢查應用程式引擎相容性，並使用明確限定範圍的執行時期或監督程式組態。
