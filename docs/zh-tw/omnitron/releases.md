---
id: "zh-tw/omnitron/releases"
slug: "/zh-tw/docs/omnitron/releases"
title: "發行與驗證"
description: "從固定的專案與執行時期提交建置、驗證產物、在堆疊上進行認證，並保留復原路徑。"
locale: "zh-tw"
canonicalId: "omnitron/releases"
canonicalSha256: "99ea618b5987f3ed"
---

# 發行與驗證 {#releases-and-verification}

`omnitron release` 將建置產物與部署作業分離。發行版本會記錄用於建置應用程式的**專案提交**與 **Omnitron 提交**。建置會在乾淨的複製版本（clean clones）中執行，並儲存其品質關卡、產物與資訊清單。

## 本機 SDK 開發與登錄庫部署 {#local-sdk-development-and-registry-deployments}

請為您的工作區[設定套件登錄庫](../getting-started/package-registry.md#project)。為建置執行器（build runner）提供獨立的讀取者。在建立發行版本之前，請先驗證固定的版本皆已就緒可用。

請在您的 pnpm catalog 與產生的登錄庫鎖定檔（lockfile）中提交確切的平台版本。若搭配本機框架簽出版本，`omnitron sdk init` 會為使用端儲存庫準備一個小型的 pnpm 勾點（hook）。請提交該勾點及其更新後的鎖定檔。在切換已安裝的相依套件之前，請先停止工作樹中的應用程式。在使用端工作區中執行：

```sh
omnitron sdk dev /work/framework --stack dev
```

此指令會建置選取的套件，並驗證其在工作區匯入端（importers）之間的實體解析結果。位於 `.omnitron/dev-sdk` 下的私有設定檔會為一般安裝、測試指令與 IDE 提供本機覆寫設定及 pnpm 鎖定資訊。編輯平台程式碼時請保持此指令持續執行。它會監看原始碼變更、等待建置成功，接著重新整理指定本機堆疊中已啟用監看原則的受影響線上應用程式。Vite 前端可透過其正常的 HMR 路徑提供所選套件的已建置模組。若要自行控制應用程式重新載入，請省略 `--stack`。使用 `--no-watch` 可單獨安裝設定檔。若要恢復監看，請執行 `omnitron sdk dev --stack dev`。已儲存的選取項目會持續保留，但監看程式為前景程序：當該指令結束時即會停止。

變更選取項目時，會先將目前的相依套件安裝與建置輸出保留在 `OMNITRON_DEV_CACHE` 中。此復原複本與應用程式資料庫備份分開存放：它能讓 `sdk recover` 在不需重新建置或重新解析相依套件的情況下，精確還原先前的 SDK 位元組內容。請將快取放置於具備足夠空間（足以容納回報之保留位元組數）的開發磁碟區上。當選取項目已處於啟用狀態時，明確執行的單次重新建置或經審查的啟動也會保留一份復原複本。不過，命中 Turbo 快取時仍可能會取代輸出目錄中的檔案。

針對 `8 MiB` 或更大的 `node_modules` 目錄樹，開發與登錄庫復原快照會使用 **SDK 復原映像格式 1**——由兩個私有檔案組成（`data` 作為循序串流，而 `index` 則記錄每頁 SHA-256 摘要、檔案摘要、權限模式、時間戳記、目錄與符號連結）。還原格式 1 快照需要支援映像格式 1 的 CLI（較早期的目錄快照仍可讀取）。`omnitron sdk dev --prepared` 會並行讀取即時安裝與復原映像；`preflightRuntimeRegistrySdks` 會預先檢查 Git 狀態，並以並行方式驗證最多三個獨立的 SDK 根目錄（`REGISTRY_PROJECT_CONCURRENCY = 3`），在每次完成時與每個新執行槽開始前重新檢查跨對等端（cross-peer）註冊連結，跨讀取端共用確定性的已解析封存檔證據（`archiveScope`），並讓較長的目錄走訪作業在執行邊界（尚餘 `>= 128` 個項目）時，隨著較短的檢查完成而動態借用閒置的背景工作執行緒。

自 Omnitron 0.4.13 起，每一行 SDK 進度列都會標明下一個階段名稱，並同時顯示已完成階段的耗時與總經過時間。盤點（Inventory）會量測選取的檔案；保留（Retention）會複製這些檔案並檢查複本；驗證（Verification）則會重新檢查原始檔案並儲存復原證明。回報的 MiB 數值涵蓋相依套件與產生的輸出檔案。

檔案讀取、輸入檢查、收據雜湊運算、封存檔驗證以及獨立複製皆會以受限的並行度執行（透過共用通道進行平行的同層目錄樹複製、對較具規模的目錄樹採用可取消的背景工作執行緒雜湊運算，並在驗證已安裝的框架封存檔期間共用檔案描述元配額）。進度行會在 `retain` 期間至多每 2 秒回報一次，並於 `verify` 時回報一次已完成的標準檔案、符號連結與邏輯 MiB 數量（涵蓋包含已捨棄快取候選項目與複製檔案在內的邏輯位元組數，而非實際磁碟空間用量）。復原證明會依確定性順序記錄檔案內容、權限模式與符號連結。若複製失敗，系統會等待所有進行中的寫入作業完成後才移除私有的暫存目錄。復原作業會拒絕外部修改，或無法確認擁有權之中斷寫入。進行復原前請先停止使用端程序；逾時本身並不足以證明舊的寫入程序已經停止。

對於刻意停止的工作樹堆疊，請先確認其上次停止時已保留基礎設施。針對該已停止狀態取得最新的啟動審查，然後將其摘要提供給 SDK 監看程式：

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

監看程式會建置 SDK，並針對該次停止狀態請求一次啟動。首批確認的應用程式世代（generations）會建立 SDK 收據。若回應遺失，請在重試前先檢視回報的狀態。自行管理 HMR 的應用程式（`watch: false`）會另行回報。加上 `--no-watch` 可執行單次經審查的啟動。

`omnitron --json sdk status` 會回報目前啟用的來源與已驗證的匯入數量。加上 `--explain` 可進行離線診斷，在不聯繫執行擁有者（`admission: "not-checked"`）的情況下，比較本機登錄庫中繼資料、簽出修訂版／目錄樹、鎖定檔／輸入項目、已解析的 SDK 版本與 `previous.identity`（會將較舊的 macOS 收據識別為 `device-changed-without-uuid`——新版 macOS 收據會繫結 APFS 磁碟區 UUID 與 inode，使重新掛載後仍可驗證，且 `verifyPreparedRegistryInputs` 支援從較舊的裝置編號收據遷移）。加上 `--stack dev` 可根據擁有者目前的世代檢查現有收據，包含透過經審查之本機執行時期準備期間所記錄的唯讀 `registrySdk` 基準線驗證的一連串已接受 `local-sync` 執行時期更新（該基準線會將連結的 `registeredPath` 邊界解析為其實體 `root`，且絕不會變更安裝收據或授權 SDK 選取／復原）。若要在不影響其他堆疊的情況下，於未變更且已接受的登錄庫 SDK 上確認單次全新的 `preserve` 啟動（或僅限於已宣告之 `staticCheckoutFiles` 的變更），請執行 `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`（或 `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`）。`sdk reattest` 與 SDK 轉換中的使用端儲存庫修訂版接受符合 `--show-object-format=storage` 的完整小寫 Git 物件 ID，格式為 **SHA-1（40 位十六進位）**或 **SHA-256（64 位十六進位）**——縮寫雜湊與標籤均會遭到拒絕；單次轉換或靜態審查中的兩個簽出版本必須使用相同的使用端物件格式，而框架／執行時期修訂版（`--omni-commit`、`--reader-commit`、`framework`）則維持 40 字元的 SHA-1。在執行 `sdk registry --prepare/--check/--review` 期間檢查固定了不同 pnpm 版本的對等本機專案時，請將 `OMNITRON_SDK_INSPECTION_PNPM` 設定為絕對的 pnpm 可執行檔路徑。在**首次**指定範圍的登錄庫轉換時（使用 `omnitron sdk registry --previous-registry-artifacts --stack <name>` 搭配 `--prepare` 或 `--prepared --start-stopped`，且先前無 SDK 啟動收據），規劃器可在針對最多 16 個 `dist/**/*.js` / `dist/**/*.d.ts` 檔案（總計 `<= 8 MiB`）執行嚴格的記憶體內精確 LF 文字取代驗證後，將一個確切已提交的 `@omnitron-dev/prism@<semver>` 修補檔保留於 `patches/<name>.patch`（一般 Git blob 且 `<= 1 MiB`，由 `pnpm-workspace.yaml` 參照並於鎖定檔中以 SHA-256 固定）以供復原使用；已驗證的修補檔會顯示於 `plan.before.rollbackPatch` 下（包含在審查摘要內），而候選發行版本則必須切換至不同的 `@omnitron-dev/prism` 版本與框架提交，且**不得**包含任何 `@omnitron-dev/*` 修補檔。詳情請參閱 [SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/SDK-REATTEST.md)。停止使用開發 SDK 的應用程式後，請選擇符合專案鎖定檔中發佈方式的指令。

| 專案發佈方式 | 從開發模式切回 | 驗證內容 |
| --- | --- | --- |
| npm 套件 | `omnitron sdk registry` | 已安裝的版本與 SHA-512 雜湊值符合凍結的登錄庫鎖定檔。 |
| 已提交的 SDK 封存檔 | `omnitron sdk vendored` | 封存檔的 Git blob、鎖定檔雜湊值、已安裝的套件檔案與間接框架相依套件皆相符。 |

請在根套件資訊清單中將 `omnitron.release.frameworkInput` 設定為 `"registry"` 或 `"vendored"`，以指定發行建置必須使用該輸入來源。若為 vendored 發行版本，請透過 `--omni-commit` 提供完整的框架修訂版，並提供用於重現建置的原始碼儲存庫。建置器會在安裝專案前先檢查封存檔。如果發佈方式切換遭到中斷，請使用 `omnitron sdk recover` 進行復原。

## 重新建置產物 {#rebuilding-an-artifact}

鎖定目標的建置會解析與守護行程相同的堆疊名稱。它會從乾淨簽出版本中已註冊的目錄讀取 `omnitron.stacks.json`，接著套用生態系統檔案中的宣告，並在名稱衝突時以生態系統檔案優先。產物選取、資料庫遷移程式與閘道靜態資源皆會使用該解析後的對應表。無效的堆疊檔案會中止建置。

請註冊包含生態系統組態的目錄。建置器會在選定的提交上複製整個儲存庫，並從其已註冊路徑讀取此組態。從該處起，它會向上尋找直到儲存庫根目錄為止距離最近且已提交的 `pnpm-lock.yaml`。該鎖定檔所在的目錄負責相依套件安裝、工作區建置與關卡檢查。巢狀組態可以共用單體儲存庫（monorepo）的鎖定檔。資訊清單會將其相對路徑記錄在 `project.directory` 中。

請將 `@omnitron-dev/titan` 宣告為每個引導（bootstrap）應用程式的執行時期相依套件。在封裝期間，建置器會在已安裝的應用程式相依圖中解析其公開進入點。若 Titan 相依套件僅由上層工作區提供，則會在寫入封存檔之前即無法通過此項檢查。

請使用已簽入的鎖定檔與其固定的套件管理員，從乾淨的專案與框架提交進行建置。乾淨框架套件中的建置時間戳記即為提交時間；而發行記錄則會記載建置實際執行的時間。不含 Git 中繼資料的原始碼匯出版本可透過整數 Unix 秒數設定 `SOURCE_DATE_EPOCH` 作為建置時間戳記。CI 會比對兩份獨立編譯並封裝之封存檔的 SHA-256 雜湊值，並驗證變更檔案內容或執行權限時雜湊值確實會隨之改變。

相同的封存檔雜湊值僅代表傳送的位元組一致。它們本身並無法識別正在執行的程序，也無法證明為 macOS 建置的原生相依套件能在 Linux 上執行。檢查堆疊時，請使用啟動收據與目標環境的執行時期。

### 選擇建置儲存位置 {#choose-build-storage}

原生建置器、發行目錄、產物檢查與清除作業皆會使用相同的 `OMNITRON_RELEASES_DIR`。若未設定此變數，發行版本會存放在 `$OMNITRON_HOME/releases`（預設為 `~/.omnitron/releases`）。請在控制器與 CLI 兩者的環境中設定此變數，以將原始碼簽出、已安裝的建置相依套件、日誌與產物存放至專屬磁碟。

請先在已掛載的建置磁碟上建立目錄。例如：

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

發行目錄必須是絕對路徑且已事先存在。若磁碟無法使用，操作將會失敗；Omnitron 不會建立替代的掛載路徑，也不會退回使用系統磁碟。暫時建置輸出會使用作業系統暫存根目錄（macOS/Linux 為 `TMPDIR`，Windows 為 `TEMP`/`TMP`）下的唯一私有目錄。每個子程序都會取得該私有目錄；正常完成、失敗與取消時皆會將其移除。建置程序若遭到突發終止，可能會遺留暫存資料。當測試需要建立 Unix socket 時，請保持暫存根目錄路徑簡短。`--keep-source` 會保留原始碼簽出，但不會保留暫存檔案。

儲存位置選擇屬於主機層級的設定。每次建置的環境變數覆寫無法變更這些路徑。變更目錄並不會遷移現有的發行目錄：請保留其產物與註冊資訊，並與進行中的建置和部署作業協調任何搬遷事宜。正在執行的控制器必須透過其正常且經審查的啟用流程來接收相同的設定。

### 驗證獨立的工作複本 {#qualify-a-separate-working-copy}

在每個簽出（checkout）中使用專案鎖定的 Node 目標版本與 pnpm 版本來安裝相依套件。請保持 `verifyDepsBeforeRun: error`。將符號連結指向另一個簽出的整個 `node_modules` 也會重複使用該簽出的工作區狀態與連結；僅憑鎖定檔案一致並不足以使其成為當前簽出的安裝結果。請改為共用套件管理員的[內容定址儲存區（content-addressable store）](https://pnpm.io/symlinked-node-modules-structure)。在全新的簽出上，請正常執行專案宣告的檢查：

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

當儲存區已包含所有必要套件時，請在安裝時使用 `--offline`。缺少任何套件都視為先決條件失敗。請維持鎖定檔案、封存檔完整性檢查以及允許的建置指令碼不變。直接執行底層的測試二進位檔有助於診斷失敗原因，但無法證明正常的套件管理員進入點已通過驗證。原生相依套件必須符合所選的 Node、作業系統與架構。

工作複本檢查涵蓋該次執行期間存在的檔案。若要進行發行，請提交預期的原始碼並使用現有的建置器（builder）。它會建立全新的複製（clone）、從凍結的鎖定檔案進行安裝，並記錄宣告的關卡（gate）與產出物（artifact）。針對內建（vendored）的框架封存檔，請提供其完整的原始碼修訂版本以及包含該版本的本機儲存庫；建置器會重現並驗證其位元組。重現作業會在停用 Turbo 快取讀取的情況下，執行框架宣告的 `pnpm run build`（包含任何輔助產生／宣告步驟），而不會以部分工作清單替代。在進行應用程式安裝或執行關卡之前，其結果必須符合每個已提交封存檔的 SHA-512。本機 Git 儲存庫是受支援的來源，不需要進行推送（push）。

目前的 SDK 套件建置會從工作區鎖定檔案解析編譯器。針對歷史版本的 SDK，請將該修訂版本所需的建置工具保留在隔離建置器的 `PATH` 中。如果其建置指令碼會呼叫 `npx`，請包含隨附於鎖定 Node.js 發行版的 npm CLI。在驗證完整發行版本之前，請使用相同的映像檔、相同的 `PATH` 與網路原則執行該套件宣告的建置。完整建置的收據（receipt）會識別產生的產出物。

隔離的控制器目錄可將驗證註冊與輸出隔離於執行中控制器的登錄檔之外。請為該次嘗試建立一個全新目錄，讓其常駐程式保持停止狀態，並對兩個指令使用相同的目錄：

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

請註冊包含 `omnitron.config.ts` 的目錄（可巢狀位於 monorepo 內）。請透過工作區 `package.json` 中的 `omnitron.release.gates` 或其現有的 `scripts/gates.mjs`（必須是鎖定提交中的一般 Git blob）來宣告關卡，切勿同時使用兩者。選用的 `omnitron.release.gateTimeoutMinutes` 會將已宣告的 `omnitron.release.gates` 名稱對應至整數分鐘的期限（`1..1440`，預設為 `120` 分鐘，記錄於每個 `GateOutcome.timeoutMs` 中）。建置器會在安裝之後以及執行**每個**關卡指令碼之前，根據鎖定的 Git 提交驗證 `package.json` 中的關卡名稱、逾時設定、`omnitronEsbuildRecovery` Git 輸入與指令碼主體，以及 `scripts/gates.mjs` 的存在與類型，使生命週期勾點無法在簽出後竄改關卡原則。若兩者皆未設定，資訊清單（manifest）會記錄為 `not-run`；單有產出物並不能作為測試通過的證據。`OMNITRON_HOME` 僅隔離控制器狀態，不會隔離測試資料庫、應用程式連接埠或外部服務。請為專案的檢查另外設定這些項目。

### 保留套件管理員解析語意 {#keep-package-manager-resolution-semantics}

經過檢查的發行版本會保留從其凍結鎖定檔案安裝的生產環境相依性圖表。建置重複使用（build reuse）會對有效的 pnpm 覆寫（override）規則、其順序以及本機覆寫封存檔內容進行雜湊運算。因此，限定版本的檔案、別名、特定父套件選擇器以及相依性移除都會參與相同的建置識別，而無需轉換為另一套套件管理員的規則。在相同路徑更改封存檔位元組會使重複使用失效；而在另一個暫存路徑使用完全相同的簽出則不會。本機覆寫封存檔必須留在所選工作區內，並保留其經驗證的位元組。

可透過 npm 安裝的原始碼套件（source bundle）則是另一種輸出形式，其支援的覆寫格式範圍較窄。特別是 pnpm 的 `parent>child` 僅針對直接子套件，而 npm 的巢狀覆寫同時會影響更深層的後代套件。Omnitron 會拒絕不支援的轉換，而不是擴大其影響範圍。限定版本的本機封存檔同樣需要經過檢查的發行路徑：

```bash
omnitron release build <project>
```

這會針對所選目標封裝經驗證的已安裝相依性圖表，且不會放寬原始碼、鎖定檔案、封存檔或執行時期的准入檢查（admission checks）。請參閱原生的 [pnpm 覆寫語意](https://pnpm.io/settings/dependency-resolution#overrides) 與 [npm 套件覆寫語意](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)。

### 將儲存庫識別與憑證分開 {#keep-repository-identity-separate-from-credentials}

儲存庫位址會成為 CLI、Console 與匯出資訊清單中的公開建置來源資訊（build provenance）。請使用 Git 憑證協助工具（credential helper）或 SSH agent 進行身分驗證。發行建置會在複製或記錄位址之前，拒絕包含 HTTP 使用者資訊、密碼、查詢參數或片段的遠端 URL。一般的 SSH 使用者名稱與本機儲存庫路徑則維持支援。

既有的不安全或格式錯誤的資訊清單會被回報為 **invalid manifest**，並附上安全的拒絕原因；它不會被顯示為未完成的建置。目錄（catalog）會扣留其原始中繼資料，包括內嵌的生產者資訊清單。准入檢查會在不更改其鎖定位元組的情況下驗證相同的識別資訊。請還原經驗證的原始資訊清單，或使用不含憑證的遠端來源建立新發行版本；編輯所選的資訊清單會使其摘要（digest）失效。

### 獨立專案作業 {#independent-project-operations}

專案團隊可以透過 CLI 或 Console 中的 **Releases → Build** 提交控制器建置。兩者都會提交至相同的 Netron 服務。回傳的工作 ID（job ID）會在各用戶端之間識別該作業。關閉用戶端後，該作業仍會由控制器監管。

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

執行 `omnitron --json release preflight` 以檢視已安裝的工具、建置槽位（build slots）以及發佈支援狀態。Console 建置對話框會讀取相同的功能資訊，並相容於僅有單一獨占建置器的較舊控制器。不同專案可以同時進行建置。重複提交的請求會遭到拒絕並回傳現有的工作 ID；請使用該 ID 追蹤或取消該作業。控制器預設最多同時啟動兩個建置，若在單一 CPU 的建置器上則為一個。請在執行個體組態中設定 `releaseBuildConcurrency`，以符合 CPU、記憶體、磁碟與測試服務的容量。其餘專案會依提交順序排隊等候。取消佇列中的作業會在安裝或執行前將其移除。每個執行中的作業都擁有各自獨立的原始碼目錄、日誌、程序群組與取消訊號。

排隊中與執行中的作業會顯示在專案的 **Releases** 檢視中。全域工作區則會顯示跨專案的進行中作業。操作員（Operator）可以取消單一作業。檢視者（Viewer）可以檢視其進度。環境變數覆寫需要管理員權限。作業歷史記錄會保留環境變數名稱，並省略其值。控制器重新啟動後，最終資訊清單會還原執行結果。未完成的作業會被標記為已中斷，並可供檢視；若要重試，請重新提交新的作業。

#### 部署經檢定的發行版本 {#deploy-a-qualified-release}

請在符合執行目標的機器上進行建置，包括 Node 執行檔、ABI 與 libc。前景的 `release build` 進入點支援在沒有運作中控制器的情況下於隔離的 CI 建置器上執行。已設定的共用 S3 相容發行儲存區會在建置器與控制器之間傳遞經檢定的發行版本。索引會在所有位元組均已送達後發佈。目前的寫入器會以 SHA-256 定址每個負載（payload），並使用條件式 S3 PUT 提交格式 2（format 2）索引。在相同 ID 下擁有不同建置的並行發佈者無法覆寫已勝出的負載。針對同一建置的並行量測結果會與目前的索引合併。讀取器在安裝發行版本之前，會驗證每個負載與資訊清單。

在啟用格式 2 寫入之前，請先升級會向共用儲存區發佈或從中拉取的控制器。目前的讀取器也接受格式 1。未變更的舊版索引會維持格式 1。更新其內容或發出修復作業會發佈經驗證的格式 2 快照。已安裝的應用程式會繼續使用其本機選取項目。S3 端點必須支援條件式 PUT 與強式 ETag（strong ETags）。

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

當控制器宣告了已設定的目的地時，**Releases → Build a release** 會提供 **Publish verified build to shared store** 選項。兩個用戶端提交的都是相同的作業。發佈作業會在所有關卡通過且要求的產出物建置完成後開始。最終收據會包含索引的 SHA-256。如果控制器遺失了回應，請檢視該作業並使用 `release push <id>` 來調節（reconcile）已完成的建置。隔離的建置器仍可執行前景建置，並從已設定的機器使用 `release push` 發佈其經檢查的目錄。

**Releases → Deploy** 與堆疊的發行對話框接受從目錄選取或指定確切的發行 ID。初始檢查為唯讀操作。**Fetch and verify** 會將缺少的發行版本傳輸至控制器目錄，並重複執行目標准入檢查。準備階段也會為本機堆疊暫存已安裝的封存檔。位於不同堆疊的操作員若請求相同的缺少發行版本，將會共用該次下載。未完成的本機目錄會保留原狀以便調查。明確執行 `stack start --release` 時可自行從已設定的儲存區擷取。自動恢復則會使用已安裝的選取項目。

在啟動期間，互動式 CLI 與 Console 會顯示所選專案、堆疊與發行版本的節點及應用程式觀測狀態變化。對話框可在執行繼續進行的同時開啟堆疊頁面。傳輸完成或進度摘要無法取得，並不代表啟動已定案。部署完成後，請檢視啟動收據與應用程式就緒狀態（readiness）。回滾（rollback）會透過相同的准入與啟動作業使用先前的經驗證發行版本。當遷移（migration）變更了保存的資料時，請檢查資料庫相容性並保留堆疊專屬的復原點。

建置槽位與部署租約（deployment leases）保護的是不同的資源。在互不重疊的節點上，各專案可獨立部署。不可變部署（immutable deployments）在共用節點上最多會等待五分鐘，以待已識別的寫入者完成。可在堆疊宣告中將 `settings.deploymentLeaseWaitSeconds` 設定為 0 至 1800。設為 0 會立即回報資源爭用。`stack progress` 與 Console 部署檢視會顯示被佔用的節點以及持有租約的堆疊。在等待期間，其他已取得的節點將會被釋放。爭用結束後、首次變更發生前會再次進行新的准入檢查。未解決的遠端指令需要進行檢視。不可變部署必須能夠連線至所有目標節點，才能取得其租約。

控制平面設計文件說明了共用主機的所有權邊界與失敗情境。[多專案部署稽核與設計](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### 檢查遷移來源 {#inspect-migration-provenance}

應用程式產物會在 `artifacts[].packageSource` 中記錄其所屬的 Git 套件。`migrations` 對應表會識別受追蹤的遷移檔案；`migrationPrograms` 則會識別明確宣告的進入點模組，包含檔案名稱未含有 `migrations` 的登錄檔。

每個宣告的項目都會記錄來源路徑、Git blob 與 SHA-256，以及來自實際封裝閉包的編譯後路徑與 SHA-256。建置器會使用與部署相同的資料庫所有權與堆疊覆寫設定。搭配 `--for <stack>` 時，它會記錄該堆疊的宣告；未指定堆疊時，則會合併已設定的堆疊並拒絕存在衝突的繫結。它會在不求值執行應用程式或遷移程式碼的情況下，驗證實體檔案與已提交的來源位元組。

程式來源記錄無法證明資料庫中曾執行過哪些遷移，也不會盤點每一個匯入的來源檔案。新增遷移時，登錄檔可能會有所變動；其指紋與不可變的遷移檔案對應表是分開記錄的。共用的 Kysera 執行器仍負責比對已套用的遷移內容與資料庫歷史記錄。匯入的應用程式會保留產生端的記錄。較舊產物中若缺少記錄，代表狀態為**未知**，而空的遷移檔案對應表並不代表沒有遷移程式。

### 在不執行的情況下檢查封存檔 {#inspect-an-archive-without-running-it}

當工具需要離線檢查已編譯模組、原生二進位檔或靜態資產時，請使用公開的 `@omnitron-dev/omnitron/release-archive` 進入點：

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

請從經審查的版本選取結果中獨立取得 `trustedManifestSha256`，不要依賴受檢查的儲存區。結果會包含取用端產物、其原始產生端與目標、已驗證的閉包，以及每個請求檔案的大小與 SHA-256。預設儲存區可透過 `releasesRoot` 覆寫。

檢查作業會重用版本載入、受限解壓縮以及完整閉包驗證機制。它可接受與檢查主機不同的目標環境，且絕不會匯入應用程式碼、啟動擁有者或記錄安裝狀態。請求的檔案必須為實體一般成員。雜湊計算採用串流處理；設定 `includeContents` 時，每個檔案最多包含 4 MiB，每次請求最多 16 MiB。除了啟動進入點之外，最多可請求 64 個檔案。無論成功或失敗，私用暫存複本都會被移除。現有完整樹狀結構驗證器的資源限制依然適用。

這項檢查僅能證明相對於受信任資訊清單的完整性，並不代表擁有部署權限、已通過發布關卡、應用程式行為正確或遷移安全無虞。未記錄已編譯啟動進入點、閉包或目標的舊版封存檔會遭到拒絕。共用載入器會驗證所選版本中的所有封存檔，因此只要同層產物缺失或毀損，檢查同樣會遭到拒絕。

### 比對執行目標 {#match-the-execution-target}

經檢查的應用程式封存檔包含其已編譯程式碼、正式環境相依套件、已安裝的選用套件以及已解析的同級相依套件。建置時請針對目標作業系統、架構、Node 執行檔與 libc 進行建置。`omnitron release show <release>` 與 **Releases → Built with** 會顯示該目標資訊。較舊的資訊清單則會顯示 *Target not recorded*。JSON 輸出還會包含 Node 可執行檔的摘要值。

應用程式擁有其完整的 SDK 與啟動配接器。本機與遠端安裝皆會保留相同的封存相依圖：套件位元組、同級相依套件、選用相依套件與模組識別都會維持建置時所准入的狀態。獨立更新的擁有者會提供程序監管與確切的 Node 可執行檔，但不會取代應用程式的 Titan 或 Omnitron 套件。應用程式 SDK 提交版本與擁有者提交版本屬於各自獨立的識別，兩者可以不同。

兩種路徑皆使用相同的受限封存檔解壓縮與閉包驗證。在執行之前，它們會驗證封存檔摘要與大小、已編譯啟動進入點、私用套件圖、完整酬載、目標環境以及允許的 Node 選項。經檢查的傳遞作業會離線執行，不會安裝相依套件或重新繫結相依圖。若發生不相符，作業會遭到拒絕並回報原因；請針對所需目標重新建置，或修復所宣告的輸入，而不要修改已安裝的封存檔。

遠端准入與經檢查的傳遞作業皆使用相同的已驗證原生擁有者探針。它會驗證已註冊的監管器、運作中的程序、密封執行時期以及私用 Netron 常駐執行協定 1。該探針會使用擁有者實際的 Node 可執行檔來量測目標環境，完全獨立於控制器與 SSH 登入 Shell。准入檢查會將平台、架構、Node 版本、原生 ABI、可執行檔 SHA-256 與 libc 與每個產物的產生端進行比對。相符的框架提交版本不能替代這項證據；不同的框架提交版本仍屬有效。

接收端後端會從其經過認證的執行時期提供解壓縮器；擁有者則提供執行繫結。在傳遞、註冊與啟動之前，系統會檢查擁有者 ID、PID 與控制器世代。未知的協定、耦合的守護程序或已變更的授權都會導致作業遭到拒絕。這些檢查保留了既有的角色與接收端隔離要求；它們並非跨節點的交易操作。較舊的擁有者可以執行應用程式自身相容的 SDK，而無需宣告支援較新的啟動回執功能。

選用的 `NODE_OPTIONS=--max-old-space-size=<MiB>` 設定必須與封存檔中記錄的值相符。額外的模組路徑、載入器與預先載入設定無法通過認證。版本啟動驗證會以受限批次檢查 Git 樹狀結構，凍結應用程式驗證會在單次掃描中計算 `treeSha256`（而傳統啟動方式會略過冗餘的預先內省驗證），且在啟動後，擁有者會驗證應用程式進入點、執行時期與已安裝的檔案樹。啟動回執能讓 CLI 與 Console 區分傳遞歷史記錄與程序實際正在執行的版本。

### 在回覆遺失後解讀遠端啟動狀態 {#remote-start-evidence}

連線中斷會留下兩個獨立的問題：接收節點是否已啟動應用程式？控制器能否確認目前正在執行的版本？在重複執行啟動前，請先檢查接收端的啟動回執、上線應用程式數量以及應用程式健康狀態。

當 SSH 回覆遺失後，控制器可以讀取接收端的作用域診斷資訊。它能區分擱置中的結果、逾時、守護程序連線中斷以及組態變更。部分啟動的狀態中可能會包含已上線的應用程式數量。原始 CLI 輸出則會保留在接收節點上。

當唯一尚未完成的檢查僅為首次 Docker 健康狀態探針時，佈建程序最多可等待兩分鐘。在安裝應用程式之前，它會先檢查相同的容器識別資訊與完整的佈建結果。

### 固定本機堆疊版本 {#pin-a-local-stack}

本機堆疊可以將其應用程式碼與開發者的簽出目錄分開。其選定的版本會指定未來啟動時所使用的封存檔與資訊清單。已註冊專案的組態仍會提供其工作目錄、環境、資料位置與基礎架構設定。從未選取過版本的堆疊，則會繼續從其工作樹啟動。

准入檢查會將組態的來源輸入與版本提交記錄進行比對。相對匯入可能會存取同一儲存庫中任何位置的同層組態或共用檔案；這些檔案與隨附的組態目錄都會納入檢查範圍。使用到的符號連結及其解析後的目標都會參與比對：僅變更連結無法在目前位元組相同的情況下默默選取另一個組態。每一個使用到的連結（包含目錄路徑中的連結）都必須受到追蹤；其解析後的目標必須留在同一儲存庫內，且不能是被忽略的來源輸入。隨附組態檔所使用的連結也適用相同規則。未追蹤或逸出儲存庫的連結、被忽略的目標、位於儲存庫外的匯入程式碼，以及沒有自身已驗證繫結的 Git 子模組內來源，都會導致准入遭拒。

輸入盤點錯誤會立即停止準備作業，不會默默縮減受檢查的檔案集合。一般的被忽略執行時期檔案（例如由組態明確讀取的本機端密鑰）仍屬於執行時期輸入，其位元組不會與版本提交記錄進行比對驗證。這項例外並不代表被忽略的匯入程式碼或使用中符號連結所指向的被忽略目標可以通過准入。來源回執並不會認證受信任組態程式碼可能讀取的每一個外部檔案或服務。

1. 針對本機執行目標建置專案版本。每個應用程式都需要一個已封裝的進入點與完整的正式環境相依圖。啟動應用程式必須能自行解析相容的 Titan 與 Omnitron 配接器。預設情況下，封裝的啟動檔案為 `dist/bootstrap.js`。設定應用程式的 `releaseEntry` 可選擇套件內不同的已編譯 JavaScript 檔案。
2. 執行 `omnitron --json stack prepare-release <project> <stack> <release>`。準備作業會驗證封存檔並將其暫存於私用目錄中。此步驟可在堆疊仍在處理流量時執行。成功的準備作業可能會回報 `prepared: true`、`ok: false`、`state: "requires-stop"`，表示檔案已準備就緒，但運作中的應用程式仍在使用舊的程式碼。
   對於獨立擁有的本機堆疊，`declarations: "refresh-required"` 表示控制器需要先取得此特定候選版本的宣告，才能審查保留狀態。管理員可在目前部署持續服務期間執行 `omnitron topology refresh <project> <stack> --release <release>`。請檢查任何個別應用程式的擷取失敗項目。再次檢查准入狀態，並執行 `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`，在排定停止作業前先審查實際資源。需要停止的部署配置仍會回報該狀態。
3. 從 `omnitron --json stack status <project> <stack>` 記錄目前的選取狀態，並協調確認應用程式維護時段。若要讓資料庫與其他堆疊容器繼續執行，請先檢視 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`，再搭配 `--review <digest>` 執行相同模式。這會停止應用程式、停用自動恢復，並保留基礎架構所有權與所選版本。繼續前請確認每一份停止回執。僅當審查過的計畫包含移除容器時，才省略 `--keep-infrastructure`。請保留先前的版本或工作樹以便進行復原。
4. 執行 `omnitron stack start <project> <stack> --release <release>`。驗證應用程式就緒狀態與各來源專屬的健康檢查。後續單純的啟動作業（包括控制器復原）都會選取相同的資訊清單。專案重新載入也會保留該實體版本進入點。

控制器會將選定的 ID 與資訊清單 SHA-256 儲存在 SQLite 中。當應用程式定義變更時，擁有者會持續隔離這些應用程式。若擁有者在切換期間遺失確認訊息，請先檢查堆疊狀態，再明確下達啟動指令以完成作業。版本內容若有變更或缺失，將會阻擋啟動。

在測試控制器當機復原之前，請先確認新世代的 `execution.recovery.status` 為 `ready`。停止或啟動應用程式會使先前的憑證失效。若在下一個憑證產生前發生當機，常駐擁有者會繼續為其應用程式提供服務，而監管器則會等待協調。請參閱[後端當機後的復原](./backend-handoff.md#recovery-after-a-backend-crash)。

若要回溯，請確認受影響的應用程式已停止，並以先前的版本 ID 執行相同的啟動指令。若原始來源為工作樹，請使用 `omnitron stack start <project> <stack> --working-tree`。此選擇會影響後續的重啟行為。停機期間發生的資料庫遷移、外部寫入與事件都需要各自的相容性與復原計畫；僅回溯程式碼並不會還原這些資料。

本機版本固定需要在 macOS 或 Linux 上有已連線的獨立執行擁有者，以及建置時記錄的 Node 可執行檔摘要。由另一個控制器擁有的配置，會從該控制器取得其版本。提供可變工作樹靜態目錄服務的本機閘道器無法使用此版本選取機制。依賴封存檔外部指令碼或符號連結的應用程式，必須先封裝該相依項目，才能進行版本固定。

### 變更本機堆疊的應用程式 {#changing-a-local-stacks-applications}

當本機堆疊新增或移除應用程式時，請使用相同的版本準備、已審查的停止與明確啟動流程。未釘選的開發堆疊會以其已註冊的組態使用相同的擁有者合約。擁有者必須宣告 `stoppedStackReconciliation@1`。CLI 的 `stack prepare-release` 與 Console 的版本准入會顯示哪些保留的註冊將被退役。較舊的擁有者會在所選版本變更前，回報所需的擁有者升級。

1. 保留先前的組態、版本與資料復原計畫。準備新的組態與版本，包含任何匯入應用程式的完整生產者封存檔。單憑共用 Worker 的腳本雜湊值，並無法釘選其匯入的 SDK。
2. 審查並完成**整個舊堆疊**的停止作業。其保留的清單包含已從目標組態中移除的應用程式。當資料庫與其他容器必須保留時，請使用 `--keep-infrastructure`。
3. 明確啟動新版本。擁有者會驗證確切的已停止世代、釋放過時的原始碼監看、更新保留的定義，並退役目標圖譜之外的註冊。接著它會准入正常的相依性順序啟動。日誌、成品與基礎設施都會被保留。
4. 驗證每個應用程式的觀察版本與健康狀態。在控制器中斷後，檢查實際的擁有者狀態並明確重試所選的啟動。冷復原會讀取相同的 SQLite 選擇。開機啟動與自動恢復絕不會自行移除保留的應用程式。

若要復原，請停止目前堆疊、還原先前的組態，並明確選取其先前版本。先前提報退役的註冊會從這些原始的密封成品建立。過時的計畫、未確認的程序結束、未完成的操作或失敗的持久性寫入都會阻擋此轉換；不會將其視為成功的移除。

對於在宣告 `stoppedStackReconciliation` 的接收端上進行可逆的單一應用程式擴展，`omnitron stack check-release` 與 `omnitron stack start` 接受 `--infrastructure preserve --add-application <name>`（適用於沒有啟動相依性或移轉的單一獨立應用程式）以及 `--return-expansion <digest>`（搭配 `--deployment-review`）以乾淨地還原。

如此一來，獨立的開發堆疊即可提供 HMR，而共用服務堆疊則保留其密封的生產者圖譜。拆分既有的混合堆疊，仍需要對屬於該舊堆疊的所有應用程式進行一次已審查的停止。這並不提供持久且公開的單一應用程式停止或來源選擇功能，也無法在未審查其所影響的共用服務的情況下，讓整個堆疊的切換變得安全。

### 開發模式與所選版本 {#development-mode-and-a-selected-release}

本機堆疊可以執行其已註冊的工作樹或所選版本。本機主機、用作 `cwd` 的專案簽出目錄以及 `watch: true`，並不代表正在執行的程式碼來自該簽出目錄。請檢查每個應用程式的觀察版本身分與進入點。已封裝的靜態 Web 伺服器不會執行 Vite 或提供 HMR；編輯簽出目錄無法更新該伺服器。

目前的持久性選擇適用於**整個堆疊**。`stack start --working-tree` 會變更其所有應用程式的後續啟動方式，並需要對該堆疊進行已審查的停止。`project reread` 會保留所選版本。目前在工作樹與版本程式碼之間，尚未提供持久的單一應用程式切換機制。請勿私下替換已安裝的負載或重新定義擁有者項目來模擬此機制：這會繞過選擇機制，且可能在復原時遺失。

可靠的單一應用程式轉換，需要在啟動、重新讀取與診斷中使用相同的持久性來源選擇，並搭配範圍限定於所選應用程式的擁有者轉換。它必須保留其他程序身分、在控制器中斷後存活，並保留先前來源以供復原。在該合約實作並通過驗證之前，包含共用科學或正式環境服務的堆疊，絕不可作為前端修復手段而切換至開發模式。

### 使用來自其他專案的應用程式 {#use-an-application-from-another-project}

消費者可以從獨立建置的生產者版本中釘選一個應用程式。該生產者版本必須已存在於控制器版本存放區中。使用 `omnitron --json release show <release-id>` 取得其 ID 與確切的 `manifestSha256`；Console 會在 **Releases → Built with → Manifest SHA-256** 下顯示相同的摘要。請在消費者組態中記錄這兩個值：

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

透過一般的 `omnitron release build` 指令建置消費者。它會檢查生產者閘門、封存檔大小與摘要、凍結進入點、套件來源與執行目標。沒有這些記錄的舊封存檔無法匯入。消費者別名只會變更其堆疊中的應用程式名稱；它不會重建封存檔或替換生產者的 SDK。消費者攜帶確切的生產者資訊清單位元組及其封存檔，因此即使日後從存放區移除獨立的生產者版本，它仍保持自包含。巢狀匯入會保留每個生產者參照及其獨立的閘門結果。

在 **Releases → Artifacts** 中，展開應用程式的來源即可查看其生產者儲存庫與提交、SDK 提交、目標與資訊清單鏈。CLI 文字與 JSON 會顯示相同的單一應用程式來源資訊。消費者的頂層來源欄位仍描述其自身的建置。這些是已記錄的建置輸入；目前的啟動觀察結果仍保留在 **Deployment state** 中。

匯入的應用程式目前使用已驗證的**本機**版本安裝。請如上所述準備並選取消費者版本。生產者的 Node 執行檔、ABI 與平台必須與本機執行擁有者相符，且其自身的配接器與相依套件必須保留在封存檔內。其預設工作目錄為已安裝的套件。明確指定的 `cwd` 可以指向外部可變資料，但不得重新引入來自開發簽出目錄的執行時期程式碼或相依套件。`releaseFrom` 項目也不能同時覆寫 `bootstrap`、`script`、`releaseEntry`、`releaseRoot` 或啟用監看器。

準備階段會驗證程式碼而不執行生產者引導程式。先決條件與拓撲詳細資訊在透過正常應用程式生命週期取得其宣告之前仍為未知；未解析的匯入會明確回報。替換所選版本時，移轉檢查會比對實際的生產者套件及其既有的移轉檔案。缺少先前的來源出處或已套用的移轉遭到變更，都會阻擋更新。

匯入應用程式的遠端部署會在佈建或註冊變更之前被拒絕。這需要生產者擷取的部署宣告與相容的遠端擁有者；本機匯入並不會授予這些能力。較舊的本機擁有者可能會執行已驗證的套件但不回報啟動收據。所選版本與已檢查的檔案仍是有用的證據，但兩者皆不會被呈現為已確認的目前程序身分。

### 在本機 Docker 服務中掛載版本成品 {#mount-a-release-artifact-in-a-local-docker-service}

當閘道器等服務需要應用程式成品中所附帶的檔案時，請使用 `infrastructure.artifactVolumes`。例如，閘道器可以提供名為 `web` 之釘選應用程式的 `dist/public` 目錄：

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

在 `apps` 中宣告 `web`。當閘道器提供其檔案且堆疊不應啟動任何 Web 程序時，請設定 `enabled: false`。版本建置器會納入參照的成品、檢查掛載宣告，並記錄任何已宣告的移轉程式。建置第一個消費者版本不需要正在執行的堆疊或既有的消費者安裝。

在啟動堆疊之前，請先準備並選取消費者版本。Omnitron 會驗證已安裝的負載，並將其目錄以唯讀方式掛載於 `target`。CLI 與 Console 中的堆疊診斷會列出仍在等待選擇的應用程式、服務與目標。拓撲可以在其成品安裝之前即顯示已宣告的服務。

### 讀取執行中應用程式的來源出處 {#read-the-executing-applications-origin}

已封裝的應用程式可以使用公開的 `@omnitron-dev/omnitron/runtime` 進入點，將其持久性輸出與啟動時准入的位元組關聯起來。正常的 Omnitron 引導程式會在積極提供者（eager providers）初始化之前，透過 Titan 相依性注入提供 `RUNTIME_CONTEXT`。這不會在 Titan 本身新增對 Omnitron 的相依性。

`InstalledRuntimeContext` 具有兩個明確狀態：

| 狀態 | 意義 | 應用程式行為 |
| --- | --- | --- |
| `verified` | 已編譯的進入點、已安裝的負載、SDK 繫結、Node 執行檔與允許的選項皆符合私密安裝收據。 | 隨同新的輸出記錄生產者與消費者身分。 |
| `unavailable` | 開發環境或舊版安裝沒有相容的來源出處合約。 | 回報未知來源出處或拒絕需要該資訊的操作。 |

格式錯誤的中繼資料、遭到變更的負載或不相符的執行時期會擲出 `RuntimeOriginVerificationError`。這些失敗絕不會變成不可用的內容（unavailable context）。已驗證的引導子程序必須從同一個經檢查的安裝載入已編譯模組。工作樹開發則保留其一般的載入路徑。

已驗證的內容包含 `producer`（`ArtifactIdentity`）、`consumer`、`entry`、`payloadSha256`、`executableSha256` 與 `observedAt`。匯入的成品會保留原始生產者的版本、資訊清單、封存檔、專案提交與 SDK 提交。消費者會分別記錄所選版本與應用程式別名。本機準備與遠端收據產生會使用相同的來源出處對應。當相容的擁有者驗證消費者繫結時，CLI 與 Console 會將其應用程式分組在該所選版本下，並在展開的證據中保留每個原始生產者。因此，同一個消費者版本內的不同生產者不會被誤認為衝突的部署。遺失或格式錯誤的消費者證據絕不會成為已確認的選擇；舊版啟動收據則保留其原始意義。
遠端匯入仍受限於上述的部署限制。

`ownerAttestation` 明確為 `null`：啟動負載驗證並非程序擁有者啟動收據，也不是對執行中記憶體的持續驗證。較舊的擁有者可能會執行應用程式，而其啟動身分仍維持未回報狀態。應用程式 SDK 無法新增不支援的擁有者能力。

對於獨立的已編譯腳本，請在開始工作前呼叫 `verifyInstalledRuntime(new URL(import.meta.url))`。這會驗證實際的腳本進入點；環境變數、原始碼簽出目錄的 Git HEAD 與套件版本皆無法替代。瀏覽器 DTO 可以使用來自 `@omnitron-dev/omnitron/runtime/identity` 的 `ArtifactIdentity`、`assertArtifactIdentity` 與 `parseArtifactIdentity`，而無需匯入檔案系統或程序 API。剖析會驗證這六個身分欄位；它不會准入成品，也不會證明呼叫者提供了真實的中繼資料。

對於資料收集器，請在開啟外部串流前使用此內容認可擷取工作階段，並在下游處理過程中保留該工作階段身分。請勿使用目前彙總器的執行時期重新標記歷史資料列或其他生產者的訊息。請明確保留缺失的歷史證據。

### 封裝專案專屬版本 {#package-a-project-specific-release}

當專案要加入其自身的已簽章資訊清單或原生成品時，請使用無介面（headless）的 `@omnitron-dev/omnitron/release-archive` 進入點。將核准的檔案填入新的暫存目錄，然後在加入您的資訊清單之前產生雜湊值。

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` 會拒絕符號連結（symlink）。封存檔寫入器也支援用於相依圖譜的內部相對連結、排序項目、保留可執行位元並移除檔案系統時間戳記。當兩個建置器同時完成時，獨佔建立機制會保護既有的版本。

## 建置與檢查 {#build-and-inspect}

註冊專案並提交其 `pnpm-lock.yaml`。所選定的專案提交會決定控制器如何取得框架。

- **套件登錄庫（Package registry）。** 在工作區匯入端（workspace importer）中宣告 `@omnitron-dev/omnitron`。控制器會解析專案的登錄庫設定、比對原始封存檔與 lockfile 的 SHA-512 摘要、驗證其共同來源提交，並檢查已安裝的套件檔案。不需要平行的 Omnitron 簽出複本。封存檔必須包含完整的 `gitHead`；缺少該憑證的較舊套件無法確立其框架提交。登錄庫憑證屬於套件管理員設定，而非發行資訊清單（release manifest）。
- **已提交的框架封存檔。** 工作區可以在 Git 中釘選本機框架 tarball。使用 `--omni-commit <sha>` 提供確切的來源提交。發行建置器會從所選來源獨立建置該提交、將套件內容與封存檔進行比較、檢查其 lockfile SHA-512 摘要，並驗證已安裝的套件檔案。不強制要求特定的託管服務商或分支名稱。使用端專案所撰寫的資訊清單本身無法確立套件來源。
- **連結簽出（Linked checkout）。** 在進行框架開發時，將工作區連結指向單一 Omnitron 簽出複本。控制器會從其乾淨的複製本（clean clone）建置已連結的套件。混用已連結與登錄庫的框架套件會導致建置失敗。

### 讀取建置結果 {#read-the-build-result}

保留的資訊清單代表封裝已完成，並不代表該發行版本已通過檢查。CLI 與 Console 會解讀相同的已記錄閘門（gate）與產物（artifact）結果。只有當每一項已記錄的檢查都通過且沒有任何產物失敗時，`release build` 才會以 **0** 結束；若有檢查或產物失敗則回傳 **1**；當缺少檢查或檢查未完成（包含 `--skip-gates`、逾時與被終止的檢查）時則回傳 **2**。失敗的優先順序高於未完成的檢查。訊號與較早發生的建置例外狀況仍會保留其原本的非零結束代碼。

Console 會將不成功的建置標記為失敗、顯示具體的閘門或產物原因，並保留其發行 ID、資訊清單、日誌與個別結果以供診斷。通過建置檢查並不代表已授權部署：在選取發行版本時，仍會執行目標端、來源、執行時期、角色與生命週期准入（admission）檢查。

### 選擇 SDK 來源 {#choose-an-sdk-source}

儲存庫位置與信任度是彼此獨立的考量。Omnitron 使用 Git 而非託管服務商的 API 來檢查原始碼歷史紀錄。GitHub、GitLab、私有伺服器、鏡像站與本機儲存庫皆採用相同的契約。官方套件的儲存庫是由其中繼資料（metadata）提供的預設值，而非平台強制要求。

在工作區的 `package.json` 中，將專案預設值與現有的發行閘門放在一起：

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

`repository` 用於指定實際的 SDK 來源。`ref` 為選填：完整的 `refs/heads/...` 要求確切的提交必須屬於該分支；完整的 `refs/tags/...` 則要求符合該標籤。省略此欄位並不代表預設為 `main`。設定會從所選的專案提交中讀取。選取遵循單一順序：建置覆寫（build override）、已提交的 `omnitron.framework`，最後才是已鎖定框架套件的儲存庫中繼資料。沒有儲存庫中繼資料的舊版套件會使用建置器套件所宣告的儲存庫。除非明確指定了來源，否則連結開發模式會使用其連結的簽出複本。無效的明確設定會直接失敗，而不會靜默地改選其他來源。

針對單次建置進行刻意覆寫，即可取代該選取結果：

透過 Console 或 RPC 選擇其他 SDK 儲存庫或提供任何非空的環境變數覆寫時，必須具備當前的管理員工作階段，且在建置開始前需記錄可持久保存的稽核意圖（audit intent）。Git、套件管理員或直譯器的原始碼腳本與環境設定，可能會以控制器作業系統使用者的身分執行程式碼。稽核只會記錄環境變數名稱，絕不會記錄其值。空的環境物件不構成覆寫。維運人員仍可使用已提交的來源設定與現有的控制器環境來建置已註冊的專案。本機 CLI 會以呼叫端作業系統使用者的現有權限運作；環境驗證依然適用。

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

整合功能與瀏覽器表單可使用來自 `@omnitron-dev/omnitron/release-source` 的純函式 `parseFrameworkSource` 來驗證相同的請求。它會回傳 `FrameworkSource` 契約，並拒絕未知欄位、模稜兩可的 ref 與憑證；它不會擷取程式碼，也不會授予建置權限。

Console 建置對話框在 **SDK source** 下提供相同的選項。一般建置不需要填寫額外欄位。CLI 與 Console 會在建置進度中回報所選的儲存庫、ref 與確切提交。覆寫設定會隨建置請求一同記錄，而產生的資訊清單會保留已解析的儲存庫、確切提交以及任何必要的 ref。當缺乏當前的管理員權限，或較舊的控制器未回報支援此功能時，Console 會停用覆寫功能；這些舊版控制器會維持其先前的來源選取行為。憑證必須保留在 Git 的 SSH 代理程式或憑證輔助程式（credential helper）中；包含密碼或 HTTP 權杖的 URL 會在記錄請求前遭到拒絕。

登錄庫下載會使用 pnpm 本身的設定、驗證機制與 HTTP 用戶端。所選的乾淨工作區會提供 `pnpm-workspace.yaml` 與 `.npmrc`；使用者設定則提供憑證，包含僅限使用者的 `tokenHelper` 命令。範圍（scope）登錄庫、TLS 與代理伺服器選項遵循與凍結安裝（frozen install）相同的優先順序。下載驗證絕不會執行套件生命週期或 `.pnpmfile` 掛鉤。原始壓縮位元組必須先符合已提交的 SHA-512 摘要，其內容才能用於確立套件身分。

請在沒有 `GIT_DIR` 或 `GIT_OBJECT_DIRECTORY` 等 Git 儲存庫／物件重新導向的一般環境中執行控制器。來源驗證會拒絕這些覆寫，因為它們可能會改變實際被檢查的儲存庫。發行執行器（release executor）會繼承周邊環境變數索引鍵。需要移除某個索引鍵的內部登錄庫請求會在啟動背景工作進程（worker）前遭到拒絕；部分環境不會被視為隔離的程序環境。Git 憑證輔助程式與 SSH 設定仍可正常使用。

### 從本機來源建置 {#build-from-local-sources}

已註冊專案的本機 Git 簽出複本會提供其所選的提交；複製這些本機輸入時並不需要可連線的專案託管服務。當 SDK 提交僅存在於建置機器上時，請明確使用本機 SDK 儲存庫：

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

建置器仍會建立乾淨的複製本、執行凍結安裝與已宣告的閘門，並驗證封存檔內容。必須具備事先準備好的相依套件或可存取的登錄庫；選擇本機 Git 並不會讓缺少的套件變得可用。若要進行完全離線建置，請先準備好這些相依套件與任何閘門測試夾具（fixture）。

來源發佈（publication）是一項獨立的建置時期觀察結果。即使未發佈至遠端，本機儲存庫仍可作為有效的建置輸入。網路失敗或無法取得祖先提交紀錄屬於**未經驗證（unverified）**，而非提交未發佈的證據。僅憑快取的遠端追蹤分支並不足以確立發佈狀態。堆疊（stack）的 `release.requireOnRemote` 原則決定部署時是否需要已確認的遠端發佈。當省略或設為 `false` 時，發佈並非先決條件；發行版本仍須滿足其他所有要求。明確設為 `true` 時仍會強制執行，包含匯入的產生端（imported producers）。來源覆寫不會略過閘門、總和檢查碼檢查或該原則。這些狀態絕不會用來表示應用程式正在何處執行。離線使用亦要求該環境中必須具備所選的來源、相依套件與已宣告的閘門。

在 Console 中，**Releases → Built with** 與 CLI 命令 `omnitron release show` 會標示框架來源與套件數量。在 CLI 上使用 `--json` 可檢查所記錄的 npm 版本與完整性摘要（integrity digest）。在遠端堆疊上，登錄庫發行版本需要經過驗證的執行擁有者（execution owner）以及相容的 Node 目標環境。其應用程式 SDK 仍維持產生端所識別的確切封裝相依圖（packed graph）；它不須與擁有者共用相同的 SDK 提交。僅升級後端可能會讓較舊的擁有者繼續負責管理應用程式。

發行准入（release admission）會透過與安裝時相同的已註冊 SSH 憑證、主機驗證與私有 Netron 端點來取得原生憑證資訊。它不會從公開的守護進程（daemon）版本推斷相容性，也不會要求應用程式使用控制器的 SDK。目前的遠端受管擁有者探測支援 Linux systemd 安裝環境；本機安裝環境則會在本機主機上驗證其常駐擁有者與原生可執行檔。擁有者或控制器授權變更會使該證明失效。無法使用的擁有者、不完整的目標環境或耦合的守護進程，都會在執行任何遷移或應用程式重新啟動之前遭到拒絕。請修復所述的狀況並重複進行發行檢查；僅變更建置戳記並無法確立相容性。

釘選 `--project-commit` 以重現建置。對於已連結的來源，`--omni-commit` 用於選取修訂版本。對於登錄庫套件，它會檢查封存檔中已釘選的確切提交。

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` 會包含該堆疊閘道器環境所需的靜態套件（static bundle）。部署時會保留執行中與已停止閘道器所掛載的建置目錄，包含直接掛載建置目錄的較舊閘道器。遺失的 `current-<project>-<stack>` 連結不會指向其他建置：原始掛載仍會受到保護，不會被保留清理機制清除。當較新的建置發佈時，現有的瀏覽器分頁仍能繼續存取其帶有內容雜湊的資產檔案。

`--keep-source` 會在建置成功後保留建置複製本。`--skip-gates` 會將閘門記錄為未執行（not run）；它不會產生適用於需要這些閘門的堆疊之已驗證發行版本。

若要將工作區現有的檢查作為發行閘門執行，請在工作區的 `package.json` 中宣告其腳本名稱。例如，當兩個腳本都存在時，可設定 `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`。每個閘門都會依序透過 `pnpm run` 執行，並套用各自的逾時期限（`1..1440` 整數分鐘；未列出的閘門預設為 `120` 分鐘，且每個 `GateOutcome` 都會記錄 `timeoutMs`）。未知的閘門名稱或超出範圍的逾時設定會導致預覽與建置皆失敗，且建置器會在每個閘門執行前重新驗證 Git 釘選的閘門原則與腳本主體。失敗或中斷的腳本會使其後方的每個閘門皆標記為 `not-run`。每個工作區僅能使用一種閘門定義。同時提供此清單（或 `gateTimeoutMinutes`）與 `scripts/gates.mjs` 的專案將會驗證失敗。

在部署前請先檢視閘門結果與產物清單。資訊清單描述了建置的內容；守護進程的稽核軌跡則記錄了堆疊實際採用的發行版本。

## 了解已建置內容與執行中狀態 {#understand-what-is-built-and-what-is-running}

一個專案擁有多個堆疊。發行版是已儲存的建置產物，可部署至多個堆疊；建置或下載發行版不會啟動任何應用程式。請將以下觀察項目分開看待：

| 證據 | 所確立的內容 |
| --- | --- |
| 發行版資訊清單 | 原始碼提交、建置關卡與封裝構件 |
| 目前堆疊清冊 | 觀察到的程序狀態、應用程式數量與節點可達性 |
| 最後記錄的部署 | 該堆疊最新的 `stack.start` 稽核記錄 |
| 證明 | 探測器在何時、針對哪個堆疊量測了哪些項目 |
| Git 發布快照 | 建置時期記錄的原始碼發布結果；新的建置會查詢所宣告的 origin |

在 Console 中選擇專案並開啟 **Releases**。**Deployment state** 會列出其堆疊、配置位置、執行中／已設定的應用程式數量，以及最後記錄的部署。發行版詳細資料與堆疊詳細資料頁面也會顯示相同檢視，並透過堆疊與發行版連結彼此串連。構件清單統計的是控制器上位於所選專案篩選條件內的儲存空間，而非作用中部署的數量。**High host load** 會記錄建置主機在檢查完成時的五分鐘平均負載是否高於其 CPU 核心數；關卡結果仍保持分開記錄。

例如，`dev: stopped, Apps 0/6` 與 `test: running, Apps 6/6` 描述了兩個已設定的堆疊，其中只有遠端堆疊正在執行。`test` 旁顯示的歷史發行版，並不能證明這些程序在後續更新後仍在使用該建置。已更新的擁有者會回報經驗證的啟動收據：發行版 ID、原始資訊清單 SHA-256、構件 SHA-256、啟動 ID 與驗證時間會隨每筆程序觀察結果一併傳遞。只有當每個觀察到的執行中應用程式都具備完整且一致的啟動證據時，Console 才會顯示 **Launch release verified**。缺少對等節點、舊版擁有者、衝突的資訊清單與混合發行版都會明確呈現。收據是用於識別啟動時准入的構件，並不會持續檢查已載入記憶體的程式碼。切勿從最後一筆稽核記錄、目錄名稱或建置快取標記推斷啟動身分。無法連線的節點或失敗的清冊請求會維持為未知狀態，而非已停止或空值。啟動收據信任節點、其程序擁有者與本機檔案系統；它們並非針對已遭入侵主機或具有相同作業系統使用者權限之其他程序的已簽章遠端證明。

擁有者也會獨立於收據的 `launchId` 之外，回報應用程式目前的 `generation`。當擁有者提供世代資訊時，共用讀取器會要求兩者相符。這涵蓋沒有單一主 PID 的執行緒背景工作程序、程序集區以及純背景工作應用程式；`pid: null` 並不代表此類應用程式已停止。子程序替換會使目前的收據失效。對於已安裝的應用程式，自動替換會在衍生程序前重複原本的可執行檔與載入器環境驗證。當成員組成穩定後，擁有者會再次檢查已安裝的發行版，並僅確認在整個檢查期間實際觀察到的即時監管子程序與集區背景工作程序。若檔案變更、准入失敗、缺少背景工作程序或同時發生停止操作，則會明確將原因維持為 **unreported**。因此，正常的背景工作程序回收可以在不重新啟動整個應用程式的情況下重新取得經驗證的收據。部分完成的調整大小作業可以確認實際成員；就緒狀態與要求的背景工作程序數量仍為分開的觀察項目。

過期或格式錯誤的世代無法透過正數 PID 來補救。不含世代資訊的舊版擁有者會保留其基於 PID 的讀取方式；沒有主 PID 的應用程式則會維持 **unreported**，直到已更新的擁有者能觀察其啟動為止。單靠後端更新無法憑空補出這項缺少的證據。對於分散式堆疊，每個實體複本都有各自的世代與收據；彙總資料列絕不能替代無法使用的複本。

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

這個唯讀命令使用與 Console 相同的模型。結束代碼 `0` 表示可用觀察結果足以產出完整報告；`2` 表示證據不完整，包括目前發行版未回報或無法取得歷史記錄／清冊；`1` 表示命令失敗。JSON 輸出會將 `inventory`、`history` 與各堆疊的 `runningRelease` 分開呈現。舊版 `list` 與 `show` JSON 為了相容性仍保留 `deployedOn`，並以 `deploymentEvidence: "audit-history"` 標明其含義。

當缺少啟動證據或安裝內容可能已變更時，請使用堆疊「Deployment state」列上的 **Inspect installed files**，或在 CLI 中使用 `--inspect-installed`。這是供檢視者使用的明確唯讀操作；它絕不會在狀態輪詢期間執行，也絕不會重新啟動應用程式。節點會將其讀取作業繫結至程序、啟動時間與進入點的最新擁有者觀察結果，接著計算保留封存檔與目前啟動程式（bootstrap）的雜湊值。控制器會比對每份相符專案資訊清單中的封存檔 SHA-256 **與位元組數**。

結果會將保留的基底發行版與已安裝的修改項目區分開來。已變更的啟動程式（bootstrap）或回報為不同的框架建置均視為 **modified**。重複使用的構件可能會符合多個發行版：所有候選項目都會明確顯示為模稜兩可（ambiguous）。在凍結安裝中，`InstalledArtifactObservation` 也可能攜帶最多兩個 `retentionPins`（來自私有 v2 收據的 `{ releaseId, manifestSha256 }`，在發生 `changed-during-inspection` 時清除），僅作為正向保留提示——絕非已載入程式碼的證明，也絕非刪除未釘選發行版的許可。相符的啟動程式僅為部分安裝檢查；其他檔案與已載入記憶體尚未獲得證明。磁碟觀察絕不會建立啟動收據。缺少的封存檔、不支援的節點後端、無法取得的建置戳記、目錄錯誤與檢查期間的變更都會明確回報，而不會成為錯誤的比對結果。JSON 會在不變更 `runningRelease` 的情況下新增獨立的 `installed` 集合；若有修改、模稜兩可或檢查不完整的情況，結束代碼同樣為 `2`。

檢查設有資源上限：每個節點一次掃描、最多 32 個應用程式控制代碼、每次安裝八個封存檔、每個封存檔 512 MiB，以及每個節點 2 GiB 的封存檔輸入量。封存檔子程序有 10 秒的期限與受限的輸出大小；節點的磁碟作業則有 45 秒期限。單一堆疊最多檢查 16 個節點，並以四個並行請求執行，且會回報任何因時間預算而被排除的節點。較大型的安裝或缺少來源的情況需要另行進行完整性調查。系統不會從檢視者端接受任何檔案路徑、環境變數或封存檔內容。

中性的 **History: test** 標籤代表已記錄的部署。**Git: publication recorded** 表示資訊清單記錄了正向的原始碼發布結果。**Git: unpublished source** 表示記錄了負向結果，包括明確為本機來源的情況。**Git: unverified** 表示建置器無法確立發布狀態。這些標籤描述的是原始碼證據，而非本機執行狀態、構件存放區上傳狀態或 Git 伺服器目前的可用性。

新的建置會查詢所宣告 origin 目前的分支與標籤。單靠快取的遠端參照無法確立發布狀態。較舊的資訊清單會保留當時建置器所做的較弱遠端追蹤觀察結果；升級 Console 不會強化或重寫這些收據。若要取得新的觀察結果，請重新建置。既有的 `requireOnRemote` 堆疊原則會繼續評估已記錄的結果，因此升級不會無聲無息地使已釘選的發行版或復原操作失效。

匯入的組態會保留其執行時期命名空間。部署狀態會將該命名空間聯結至標準專案／堆疊，並選擇最新的記錄。衝突的記錄或無效的時間戳記會明確保持為不確定狀態；無需額外的專案註冊。

瀏覽器安全的 `@omnitron-dev/omnitron/release-reading` 進入點會為其他用戶端匯出 `readReleaseDeploymentState`、`stackDeploymentHistory` 與 `readSourcePublication`。它組合既有的堆疊與稽核 API，不會佈建、啟動、停止或部署任何項目。

## 相依性身分 {#dependency-identity}

進行本機 SDK 開發時，請執行 `omnitron sdk init` 來安裝或升級受管理的 pnpm 勾點（hook）。在開發設定檔中，相對路徑的 `file:` 與 `link:` 覆寫會從取用端工作區解析，包含遞移相依性。若要使用已發布的套件，請使用 `omnitron sdk registry`；若要使用已提交的封存檔，請使用 `omnitron sdk vendored`。

本機套件組合（bundle）會攜帶工作區套件與本機 `file:` 封存檔覆寫。它會向 pnpm 查詢實際生效的覆寫設定、驗證每個封存檔的套件名稱，並將其版本與 SHA-256 記錄在 `BUNDLE.json` 中。目標端會安裝完全相同的位元組。若封存檔遺失或位於其來源工作區之外，建置將會失敗，而不會無聲無息地改選已發布的套件。在套件組合完成之前會再次驗證複本；打包期間若封存檔發生變更，建置也會失敗。封存檔內容、解析組態與鎖定檔案（包含同版本替換）亦會納入應用程式建置快取。

直接相依性與選用相依性會與遞移取用端使用相同的覆寫設定。登錄檔版本覆寫也會一併保留。平台專屬的二進位檔會在目標端安裝；macOS 的 `node_modules` 目錄樹絕不會複製到 Linux。將相依性發布至 npm 後，請更新其版本與鎖定檔案、移除其本機封存檔覆寫，並在部署前驗證乾淨安裝。

### 從登錄檔驗證相依性 {#promoting-a-dependency-from-npm}

針對協調同步的 Xec 或 Kysera 發行版，請將每個確切版本與發布者儲存的 SHA-512 進行比對。已接受的上傳、發行標籤（distribution tag）與可下載的 tarball 可能會在不同時間點才變為可見。請從全新快取依據套件名稱與確切版本進行下載，以使用與安裝時相同的索引。如果在 npm 接受上傳後此讀取操作傳回 `ETARGET`，請保留原始收據，並在登錄檔索引更新後重試讀取。

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

將下載位元組的 SHA-512 同時與登錄檔完整性資訊以及準備收據進行比對（Omnitron 0.4.48 釘選 Xec `0.13.11` 與 Kysera `0.10.8`）。待整批項目皆相符後，再一併更新資訊清單與鎖定檔案。請將任何最小發行時間（minimum-release-age）例外限定於已驗證的確切套件版本。使用相同的 Node 可執行檔、pnpm 版本與目標環境，從兩個獨立的乾淨簽出（clean checkout）分別執行兩次建置。比對執行時期、應用程式封存檔與靜態資產，然後針對目標執行時期測試所產生封存檔的准入情況。線上發行版註冊記錄會繼續參照其原始摘要。

### 追蹤遠端傳輸 {#following-a-remote-transfer}

在專案工作區中開啟 **Deployments**，或執行 `omnitron --json stack progress <project> [stack]`。每次遠端堆疊啟動都會為跨節點的佈建與傳遞指派一個操作 ID。展開 **Transfer details** 可複製該 ID、時間戳記或所選發行版。共用同一主機與應用程式名稱的兩個堆疊會擁有各自獨立的觀察結果。每個堆疊、節點與應用程式的最新報告會保留在控制器記憶體中。較早版本的控制器可能會提供不含工作區身分的報告；Console 會將這類報告置於明確的控制項之後。請使用 **Audit** 檢視已記錄的啟動作業，並使用 **Releases** 檢視程序實際載入哪個構件的證據。

## 驗證連結的原始碼簽出 {#validate-linked-source-checkouts}

開發中的應用程式可以共用同層的 Omnitron 簽出目錄。釋出版本建置器會使用固定提交的乾淨複製來重現該相對目錄配置。應用程式工具可以透過僅限 Node 環境的 `@omnitron-dev/omnitron/source-layout` 進入點使用相同的驗證：

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

規劃器會拒絕多個外部原始碼根目錄、非工作區目標，以及逸出隔離建置目錄的配置。工具也必須檢查已安裝的連結與套件資訊清單是否存在。已發佈的相依套件不需要同層簽出目錄配置。請勿將此驗證替換為允許的連結數量限制：新增框架模組並不會改變目錄配置是否可重現。

在首次轉換至作用域登錄檔期間驗證已修補的前代鎖定檔案時，`@omnitron-dev/omnitron/source-layout` 也會匯出 `previousPrismLayout(lockfile, selector, digest)`（要求精確的 `'@omnitron-dev/prism@<semver>'` 選擇器，以及符合鎖定檔案 `patchedDependencies` 與每個 Prism 快照 `patch_hash` 的 64 位元十六進位 SHA-256 摘要）。`readReleaseGraph` 與 `readFrameworkLayout` 會繼續拒絕候選釋出版本上的所有本機 `@omnitron-dev/*` 修補程式。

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

證明（attestation）會記錄探針在具名堆疊上對釋出版本的量測結果。僅有建置成功並不足以證明已部署的應用程式可正常運作。

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` 會在堆疊的節點上暫存該釋出版本自身的探針，並在其部署租約下執行它們。專案需提供自己的探針實作。常駐程式會記錄結果以及探針來源的出處。

若要改為提交已收集的結果：

```bash
omnitron release attest <release-id> --stack test --from result.json
```

請擇一使用輸入模式：`--on-node` 或 `--from`。常駐程式會根據部署歷史檢查證明的新鮮度。已記錄的探針失敗仍視為失敗；儲存該結果並不會將其轉變為通過的閘門。

## 在機器之間移動釋出版本 {#move-a-release-between-machines}

在常駐程式組態中設定 `releaseStore`，並將其憑證保存於保存庫中。傳輸指令會使用成品儲存庫：

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

拉取會在將接收到的釋出版本提供給本機使用前先進行檢查。`--root <dir>` 可變更本機釋出版本根目錄。當發現儲存庫損毀時，`push --repair` 會重寫物件；這是一項明確的修復操作。

### 建置節點上的私有 S3 {#private-s3-on-a-build-node}

單一 S3 儲存桶可服務不同機器上的建置器。當建置器可直接連線時，請使用其 HTTPS 端點。對於繫結至迴圈介面的 MinIO 服務，請為儲存主機上的建置器設定其本機端點。在其他建置器上，則在常駐程式組態中新增通往同一儲存桶的 SSH 路由。Omnitron 會使用 Xec 為每次傳輸開啟私有轉送通訊端。CLI、建置工作與 Console 皆使用相同的組態。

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

SSH 服務帳號僅需對已宣告的數字迴圈位址與連接埠具備本機轉送權限。請將其金鑰限制為僅能存取該目標，並保持停用 Shell 工作階段、代理程式轉送、PTY 與遠端轉送。已加密的私鑰可在 `ssh.passphrase` 中指定保存庫項目。在啟用路由之前，請透過節點註冊或其他受信任的通道驗證 SSH 伺服器指紋。S3 金鑰會獨立控制存取權限。請將寫入者的權限限定於其專案的物件，並僅授予讀取者擷取已驗證釋出版本所需的存取權限。

執行 `omnitron release preflight` 或開啟 **釋出版本 → 建置釋出版本** 以檢視已設定的目的地。此檢查只會讀取組態。請透過發佈經過檢查的釋出版本、在另一台主機上將其拉取下來，並比對索引 SHA-256 來確認實際傳遞是否成功。已關閉的 SSH 路由會中止傳輸；重複執行該操作則會檢查 S3 索引。除非已設定路由，否則不同機器上的迴圈端點會指向各自獨立的服務。在引入選用的 SSH 組態或將格式 2 索引寫入共用儲存桶之前，請先升級所有參與的用戶端。

對於共用儲存庫，請為每個專案的前綴核發獨立的寫入者憑證，並為其取用端核發唯讀憑證。授予寫入者對其專案物件的條件式 PUT 與 GET 權限，並將系統管理身分保留在儲存主機上。在指派工作設定檔之前，請先使用合成釋出版本驗證存取權限。讀取者必須無法寫入、建置器必須無法寫入其他專案的前綴，且對已知索引的匿名 GET 也必須失敗。在每台參與的主機上完成拉取後以及在傳輸中斷後，請比對實際的索引摘要與封存檔位元組。

僅供轉送的 OpenSSH 帳號可使用 `AuthenticationMethods publickey`、`AllowTcpForwarding local`、`PermitOpen 127.0.0.1:<s3-port>` 與 `MaxSessions 0`。請為此帳號停用 Unix 通訊端與反向轉送、代理程式轉送、X11 與 PTY 配置。為每個節點核發獨立金鑰，並確保該帳號可讀取已授權的公鑰。確認實際生效的 `sshd -T -C` 原則，並實際測試允許與拒絕的目的地。請將 SSH 憑證與 S3 憑證分別存放在各自的節點保存庫中。

請同時檢查 S3 伺服器的安全性支援狀況及其與條件式寫入的相容性。在廠商公告所記錄的條件下，2025 年 9 月的已封存 MinIO Community 映像檔會接受偽造的未簽章尾標寫入。隔離的儲存桶與私有網路並不會驗證請求簽章。[MinIO 安全性公告](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## 保留可復原的成品 {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

若未加上 `--yes`，prune 會回報將被移除的項目。透過 RPC（`OmnitronRelease.prune`）以及在 Console 的 **釋出版本 → 清理** 中，刪除操作需要提供預覽時回傳的 64 字元十六進位 `review` 摘要（舊版的 `apply: true` 會被拒絕），並支援依專案限定範圍。實際套用清理時，會保護最新部署記錄與使用中堆疊選取項目（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease`，以及背景工作程序或取用端證據）所指定的釋出版本。若該歷史記錄無法取得，或記錄中的釋出版本缺少身分識別，正常的套用清理作業將會拒絕執行。此保護機制並不證明目前的程序身分；在刪除前，請明確保留復原成品並調查頻外部署。

保留成品只是復原作業的一部分。先前的應用程式仍必須與目前的結構描述相容。請參閱[正式環境就緒度](../deployment/production-readiness.md)。

### 確認後的封存檔退役 {#post-confirmation-archive-retirement}

在控制器的預設常駐程式私有釋出版本儲存庫中（只要設定了 `OMNITRON_RELEASES_DIR`、有建置正在執行或排隊中、稽核功能無法使用，或任何堆疊有未完成的操作、不完整的配置證據或未確認的應用程式釋出版本，即會略過此流程），新的已確認部署或交接會自動退役未被引用的過時應用程式封存檔：

- **受保護集合：** 為每個實體專案（`project` + `omni` 身分識別）保留最新的 5 個完整建置、使用中堆疊選取項目、啟動確認、使用中部署目標與復原釋出版本、背景工作程序／取用端釋出版本、匯入的生產端鏈、含有 `src/` 的簽出目錄，以及進行中的 `files:job:*` 傳輸作業。
- **已取用授權釋放：** 僅在沿著未中斷的已確認部署鏈往回追溯至少兩次已確認替換（`depth >= 2`，以保留復原能力），並將單一已完成的傳輸工作與實體釋出版本目錄的 inode 進行驗證後，才會釋放已取用的 Files 發佈授權。
- **不可分割分離：** 在 SQLite 寫入器鎖定下重新檢查擁有權，將 `<release>/artifacts` 不可分割地重新命名為 `<release>/.retired-artifacts`，並僅解除連結已驗證的 `.tar.gz` 封存檔。釋出版本目錄、`statics/` 閘道器路徑、`manifest.json` 與準備記錄檔皆會完整保留，已安裝的背景工作程序目錄樹不受影響，已退役的釋出版本會從可部署清單中移除（`loadRelease` 會以 `'The release archives have been retired'` 拒絕），且執行結果會被稽核記錄為 `release.retention.archived` 或 `release.retention.deferred`。

## 專案工具整合 {#project-tool-integration}

應用程式專用的探針與帳號工具屬於應用程式儲存庫。Omnitron 負責提供節點傳輸、部署協調與容器位址。

容器環境使用 `<PROJECT>_PG_CONTAINER`、`<PROJECT>_REDIS_CONTAINER` 與 `<PROJECT>_GATEWAY_CONTAINER`。命名空間取自已註冊的專案名稱，轉換為大寫並將標點符號替換為底線。環境變數的值則使用該堆疊實際的容器前綴。因此，名為 `sample` 的專案即使其容器使用自訂前綴，仍會收到 `SAMPLE_PG_CONTAINER`。

此合約讓私有應用程式能繼續作為整合測試平台，而無需將其身分納入框架的一部分。

操作者端的 TypeScript 工具可以從 `@omnitron-dev/omnitron/operations` 匯入 `createDaemonClient`、`ExecutionService`、`RemoteDeployer`、`buildBundle`、`archiveBundle` 與 `StackInfrastructureManager`。這是一個伺服器／CLI 進入點：請勿將其打包進瀏覽器套件中，並讓常駐程式將傳輸憑證保留在它的保存庫裡。執行與追蹤部署的介面仍為一般 CLI 與 Console 管線。

### 驗證部署收據 {#deployment-target}

Pipeline 在暫存建置後即可順利完成。若要判斷它是否也啟用了預期的應用程式，請分別檢查已儲存的目標與執行收據。`@omnitron-dev/omnitron/deployment-target` 中的輔助函式可回答三個問題。

| 問題 | 檢查方式 |
| --- | --- |
| 這是預期的路由嗎？ | `registeredDeploymentTarget` 會從單一無條件、無重試且無相依性的 Xec 步驟中讀取 `OMNITRON_DEPLOYMENT_TARGET`。該目標會繫結專案、堆疊、節點 ID、操作者提交、修訂版本與成品摘要。節點必須與該步驟相符。 |
| 這是經過檢閱的請求嗎？ | `matchesDeploymentRequest` 會比對執行與 Pipeline ID、預期的定義修訂版本、目標以及選用的檢閱摘要。參數化的執行不符合資格。 |
| 它是否回報已啟用？ | `deploymentConfirmed` 要求該次執行與單一 Xec 步驟皆成功、結束代碼為零，且最後一行 JSON 僅包含 `status: "confirmed"` 與相符的 `deployment`。 |

請對限定範圍探索的前兩個結果使用 `checkedDeploymentCatalog`。它會拒絕來自忽略範圍之舊版控制器的無關資料列。已儲存的路由不授予任何權限。如需了解目前的程序狀態，請參閱[執行中的釋出版本](#understand-what-is-built-and-what-is-running)。

## 指令參考 {#command-reference}

| 指令 | 用途 |
| --- | --- |
| `omnitron release build <project>` | 建置固定專案與執行時期提交的釋出版本 |
| `omnitron release list` | 列出控制器成品與已記錄的部署歷史 |
| `omnitron release status <project>` | 觀察堆疊配置、程序狀態與獨立的部署歷史 |
| `omnitron release show <id>` | 檢視提交、閘門與成品 |
| `omnitron release attest <id>` | 記錄堆疊的探針結果 |
| `omnitron release push <id>` | 上傳至已設定的成品儲存庫 |
| `omnitron release pull <id>` | 擷取並驗證已儲存的釋出版本 |
| `omnitron release prune` | 預覽或套用保留清理 |

在指令上使用 `--help` 以檢視完整的選項清單。

## 在不破壞執行中版本的情況下進行準備 {#prepare-without-damaging-the-running-release}

遠端應用程式安裝會使用依套件版本與成品摘要識別的獨立目錄。重新安裝某個套件版本並不會清除目前正在執行的目錄。重新開啟已準備完成的遠端發佈作業時，會重複使用其記錄的應用程式路徑（包括主要路徑 `directory`/`treeSha256` 與受控交接路徑 `requestDirectory`/`requestTreeSha256` 加上 `installationDigest`），並在解壓縮或觸動任何應用程式**之前**先驗證完整目錄、帳戶與配對對應表——只要有任何配對變更或目錄不相符就會直接拒絕，而不會額外配置多餘的 UUID 衝突目錄。若傳輸、封存檔驗證或目標檢查失敗，現有的應用程式檔案會保持原狀。經過檢查的發行版本在抵達時絕對不會安裝套件。明確的舊版開發套件包路徑具有獨立的安裝與引擎檢查機制；它並不是被拒絕之已檢查發行版本的後備方案。

安裝收據會記錄未經變更的應用程式 SDK 與酬載、生產端與消費端身分、確切的執行目標以及實體擁有者繫結。即使 SDK 位元組相符，也禁止重複使用其他擁有者的收據。準備階段不會評估應用程式模組。已安裝的項目必須先通過其收據檢查，才能進行啟動內省或腳本執行；遺失或遭修改的收據無法靜默將其轉換為開發應用程式。

針對每個節點，所有選定的成品都必須在發佈新的啟動定義之前成功安裝與遷移。只要有任何一項準備作業失敗，該節點上就不會啟用任何候選版本。先前的成功遷移可能已經提交：這並非跨應用程式資料庫的交易操作。請使用具向後相容性的結構描述變更，以及經過驗證的資料庫備份。

發佈作業會保留選定部署範圍以外的應用程式定義、更新明確主機升級合約的發行路徑同時保留其掛鉤（hooks），並透過原子檔案替換來寫入私有啟動檔案。節點上的私有註冊快照支援在發佈／註冊失敗後還原先前組態。多檔案發佈可能會遭到中斷；主機升級預先檢查會拒絕不一致的組態。組態還原本身並不能證明執行中的程序已完成回溯；請檢查應用程式健全狀況與部署結果。

### 領先執行中檢出版本的建置 {#published-source}

假設某個乾淨的已註冊檢出版本需要停留在修訂版 A，而其已發佈分支已準備好進入修訂版 B。針對單次 `xec update stack-auto` 操作，請在獨立的私有原則中的 `builder` 下方加入一個 `publishedSource` 物件。它嚴格接受三個欄位。

| 欄位 | 必要證據 |
| --- | --- |
| `localCommit` | A 的完整 SHA。檢出的分支、其本機分支參照與 HEAD 必須一致。 |
| `commit` | B 的完整 SHA，須為衍生自 A 的不同提交。本機遠端追蹤參照與遠端所公告的分支必須同時指向 B。 |
| `remoteSha256` | 經核准提取 URL 的小寫 SHA-256（結尾不含換行符號）。該遠端必須僅有一個提取 URL 與一個相同的推送 URL。 |

發行端會從經過驗證的追蹤參照建置乾淨的快照，讓已註冊的檢出版本及其相依項目保持原狀。在派送前，任一修訂版或遠端的變更都會阻擋該次更新。請保留相同的原則，以便在遺失回覆後進行審查、準備、啟用與核對。後續的分支變更無法告訴您先前派送的操作是否已執行。在做出下一個決定前，請先檢查其收據。

此模式會排除 `--watch`。省略 `publishedSource` 即可跟隨本機分支。針對後端交接，請另外驗證任何[歷史掛載收據](./backend-handoff.md#historical-mounts)。

### 選擇性測試、發行端建置與離線套件包 {#selective-tests-and-issuer-builds}

- **選擇性測試預覽與執行：** 在啟動建置之前，先於固定的修訂版預覽建置將會執行哪些測試關卡：
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  （傳入回傳的 `--test-scope <digest>` 可將建置繫結至該確切選取範圍；請注意，缺乏 `--test-base` 歷史紀錄的淺層複製無法證明受影響的集合）。實作選擇性關卡的專案會公開 `scripts/gates.mjs --only=...`。匯入生產端成品的堆疊也可在 `StackReleaseRequirements` 中強制要求 `release.requiredProducerGates`。
- **發行端建置與離線登錄庫套件包：** 使用 `omnitron release build ... --issuer <node-id> --run-id <uuid>` 將發行建置委派給已註冊的發行端節點（或使用 `omnitron release plan-build ... --capture-for --workflow --issuer ...` 檢查建置計畫）。針對無法存取即時登錄庫的 Linux x64 發行端建置，請透過 `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` 提供經過驗證的離線鏡像。
- **離線網頁子樹與原生 `sourceStamp` 驗證：**
  `inspectReleaseArtifact` 會同時驗證靜態網頁建置的 `subtree: { directory, manifestSha256, artifactSha256 }`，以及原生成品的 `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`（`outputsSha256`）。
- **採用內建化 SDK（Vendored SDK）與回溯準備：** 使用 `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` 將乾淨的 Omnitron 修訂版納入供應來源，並透過 `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` 採用它。在將消費端堆疊切換至新的登錄庫 SDK 發行版本之前，請先使用 `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>` 準備其回溯快照，然後使用 `omnitron sdk registry --prepared <token> [--start-stopped] --check` 檢查產生的已準備權杖（`--prepare` 與 `--check` 互斥，且 `--previous` 必須搭配 `--registry-artifacts`）。

### 不可變靜態資產集區 {#immutable-static-asset-pools}

為了防止使用者在跨前端部署期間保持開啟分頁時發生 `ChunkLoadError`，請將先前含雜湊值的資產保留在主機位於 `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` 的不可變資產集區中：

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

每個請求都會宣告 `(project, stack, app)` 擁有者以及完整目錄的 SHA-256 清單。發佈作業會拒絕含有不同位元組的 URL 碰撞、記錄供當機復原使用的持久待處理清單，並針對不存在的資產傳回帶有 `Cache-Control: no-store` 的真正 `404` 回應（絕不回傳 SPA HTML 後備頁面）。伺服器端部署腳本可使用來自 `@omnitron-dev/omnitron/operations` 的 `RemoteDeployer.carryPreviousBuildForward`（依擁有者限定範圍）、`immutableAssetsRoot(owner)`、`publishLocalAssets` 與 `verifyLocalAssets`（`LocalAssetProof`）。

### 在舊站台持續提供流量時暫存閘道器 {#prepare-gateway}

對於直接閘道器，請在**第一次** Files 傳遞期間請求暫存。從具備經過審查之應用程式原則且已建置的控制端檢出版本執行，並在準備階段停止以於切換前檢查結果。

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

準備階段會在原始站台仍處於上線狀態時驗證候選樹狀結構。既有的準備作業會保留其原始輸入。在啟用時，`preserve` 轉換會檢查執行中的基礎設施以及經過審查的來源與目標樹狀結構。回退時也會檢查所選的世代（generation）。

若該發行版本變更了一個現有的 OpenResty 模組，雙方對等端點都必須支援 `--stage-gateway-lua`。請在第一次準備時將它與 `--stage-direct-gateway` 一併納入。在掛載的樹狀結構中，僅允許變更一個權限模式為 `0644` 的一般 `lua/<name>.lua` 檔案。該目錄必須在同一個閘道器容器中維持唯讀掛載狀態。

在保留停止（retained stop）期間，接收端會驗證已掛載的位元組、測試組態，並在驗證通過後允許進行一次重新載入。它必須在同一個主程序（master）下觀察到穩定的替換工作程序（workers）。閘道器維護隔離機制會對部署與通知鍵使用 Redis Lua 比較並交換（compare-and-set），且主機升級與應用程式發佈都會在同一個閘道器世代與探測權杖下驗證 `/` 與 `/api/main/health`（要求 JSON `status: "online"` 並拒絕 SPA HTML 後備回應）。應用程式發佈派送會使用 `OmnitronProject.dispatchReviewedRelease`（繫結單次使用的控制端嘗試計數器，使中斷的派送能安全地恢復一次，並要求至少間隔 5 秒的 3 次全新健全觀測，同時驗證 `builder.sdk` 與工作程序集區控點）；無人值守的 Linux 部署也可透過 `pnpm exec xec update deploy <policy>` 驅動。如果遺失回覆或工作程序發生飄移，請保留兩個建置、停止記錄與接收端日誌。在進行下一個動作前先核對該次操作。切勿重複執行重新載入。

如果直接閘道器上傳在發佈前遭到拒絕，接收端 CLI 會以 `GATEWAY_UPLOAD_REFUSED` 結束，並在不修改即時選擇器或執行中應用程式的情況下保留接收端日誌。控制端與接收端 CLI 雙方都能審查單次僅限靜態檔案的重試：

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

在審查與重試時請省略 `--stage-direct-gateway` 與 `--stage-gateway-lua`；Xec 會從準備日誌中復原原始暫存輸入。審查會驗證原始請求、接收端上兩個已安裝的應用程式樹狀結構、即時選擇器與拒絕證據（通訊協定 1 會檢查單一未經觸動且符合封存檔大小與 SHA-256 的遭拒上傳；通訊協定 2 會驗證具類型的拒絕封籤）。重試只會暫存靜態樹狀結構，不會重新安裝應用程式、切換選擇器或重新載入閘道器。

針對具有保留容器的本機工作樹狀結構堆疊，請參閱 [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway)，以依據 Git 提交與即時掛載檔案來審查並證明單一本機 `lua/*.lua` 變更。在沒有作用中基礎設施監視器的已停用本機堆疊上進行冷啟動後，請先執行 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` 審查保留的容器（此舉會標記 `coldGateway: true`，並需要明確的 `--review <digest>` 來記錄 `retainedGatewaySha256`），接著再執行 `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`。確認冷閘道器會使應用程式保持停止狀態（`savedStart: null`、`launch: "separate-review-required"`），且不會授權啟動、SDK 更新、備份或資料庫遷移。

`omnitron fleet publish-assets` 會獨立保留不可變的公開資產。請選擇單一節點 ID 或 `--local`，並提供包含擁有者與固定來源清冊的 `--request`。收據會回報新增與重複使用的檔案。這能在切換前後讓瀏覽器持續取得舊的含雜湊值區塊。

部署通訊協定會以已註冊的服務帳戶身分，搭配私有 `0600` 封存檔描述符（`O_CREAT|O_EXCL|O_NOFOLLOW`，上限 512 MiB）以及發佈前的描述符身分檢查，來執行隱藏的接收端命令：`omnitron fleet verify-published` 會驗證兩個已安裝的應用程式樹狀結構與擁有者證據；`omnitron fleet probe-static` 會檢查服務帳戶與私有鎖定目錄；`omnitron fleet receive-static` 會透過標準輸入串流並驗證封存檔；`omnitron fleet review-static` 會以唯讀方式檢查拒絕證據；`omnitron fleet select-static` 會檢查或切換直接選擇器；而 `omnitron fleet gateway-operation` 則會處理已核准的發佈作業。請執行經過審查的部署工作流程，而非手動呼叫這些背景工作程式。請參閱[主機升級指南](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-UPGRADES.md)。

針對需要暫存相同 SDK 相容回退版本（`xec recovery-handlers`）、驗證歷史登錄庫遷移程式（`reviewRegistryCliRelease`）以及協調已註冊 PostgreSQL 資料擁有者（`xec migrate-release`）的增量式 PostgreSQL 遷移，請參閱[經過審查的增量式 PostgreSQL 遷移](./migrations.md#reviewed-additive-postgres-migrations)。

### 驗證下一次常駐程式啟動 {#verify-daemon-startup}

在進行受控的常駐程式升級之前，Omnitron 會將目前的服務清單與全新常駐程式從磁碟載入的組態進行比較。若缺少應用程式或發行路徑已過時，預檢會在停止常駐程式前失敗。系統會擷取衍生（forked）常駐程式實際使用的 Node 可執行檔，並在受控重新啟動時重複使用，而不會變更主機的全域 Node 連結。Systemd 升級會保留所擷取單元的執行時期繫結。還原完成後，應用程式專屬的健康檢查必須通過。

未指定執行時期的新節點預設為 Node 22.23.4。部署作業不會全域取代現有的執行時期。在升級執行其他軟體的主機時，請檢查應用程式引擎的相容性，並使用明確指定範圍的執行時期或監督程式（supervisor）組態。
