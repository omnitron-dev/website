---
id: "zh-tw/omnitron/releases"
slug: "/zh-tw/docs/omnitron/releases"
title: "版本發布與驗證"
description: "從固定的專案與執行時期提交進行建置、驗證成品、在堆疊上進行認證，並保留復原路徑。"
locale: "zh-tw"
canonicalId: "omnitron/releases"
canonicalSha256: "27bfe82204c9fa07"
---

# 版本發布與驗證 {#releases-and-verification}

`omnitron release` 將成品的建置與部署分離。一次發布會記錄用於建置其應用程式的**專案提交**與 **Omnitron 提交**。建置作業會在乾淨的複製版本中執行，並儲存其關卡檢查結果、成品與資訊清單。

## 本機 SDK 開發與登錄檔部署 {#local-sdk-development-and-registry-deployments}

為您的工作區[設定套件登錄檔](../getting-started/package-registry.md#project)。請為建置執行器提供獨立的讀取權限憑證。在建立發布版本前，請先確認指定的固定版本皆可取得。

在您的 pnpm 目錄及產生的登錄檔鎖定檔中，提交確切的平台版本。若使用本機框架簽出版本，`omnitron sdk init` 會為取用端儲存庫準備一個小型的 pnpm 勾點。請提交該勾點與更新後的鎖定檔。在切換已安裝的相依套件前，請先停止工作樹中的應用程式。在取用端工作區執行：

```sh
omnitron sdk dev /work/framework --stack dev
```

此命令會建置所選取的套件，並驗證它們在工作區匯入端之間的實體解析結果。位於 `.omnitron/dev-sdk` 下的私有設定檔會為一般安裝、測試命令與 IDE 提供本機覆寫設定及 pnpm 鎖定檔。編輯平台程式碼時請保持此命令持續執行。它會監視原始碼變更、等待建置成功，接著重新整理指定本機堆疊中已啟用監視原則的受影響線上應用程式。Vite 前端可透過其正常的 HMR 路徑提供所選取套件的已建置模組。若要自行控制應用程式重新載入，請省略 `--stack`。使用 `--no-watch` 可單獨安裝設定檔。若要恢復執行，請使用 `omnitron sdk dev --stack dev`。已儲存的選取項目會持續保留，但監視器屬於前景程序：當該命令結束時便會停止。

變更選取項目時，系統會先將目前的相依套件安裝內容與建置輸出保留在 `OMNITRON_DEV_CACHE` 中。這份復原複本與應用程式資料庫備份分開存放：它能讓 `sdk recover` 無需重新建置或重新解析相依套件，即可精確還原先前的 SDK 位元組。請將快取放置於具備足夠空間可容納所回報保留位元組數的開發磁碟區上。當選取項目已處於啟用狀態時，明確執行單次重建或經審查的啟動也會保留復原複本。命中 Turbo 快取時，仍可能會取代輸出目錄中的檔案。

自 Omnitron 0.4.13 起，每一行 SDK 進度輸出都會標示下一個階段名稱，並提供已完成階段的耗時與總經過時間。盤點會量測所選取的檔案；保留會複製這些檔案並檢查複本；驗證會重新檢查原始檔案並儲存復原證明。回報的 MiB 數值涵蓋相依套件與產生的輸出檔案。

檔案讀取、輸入檢查與獨立複製作業均以受限並行方式執行。復原證明會依確定性順序記錄內容、權限模式與符號連結。若複製失敗，系統會等待所有進行中的寫入器完成後，再移除私有暫存目錄。若發現外部編輯或無法確立擁有權的中斷寫入，復原程序將會拒絕執行。執行復原前請先停止來源取用端；逾時並不能證明舊的寫入器已經停止。

針對刻意停止的工作樹堆疊，請先確認其上次停止時有保留基礎設施。在該停止狀態下取得新的啟動審查，接著將其摘要傳給 SDK 監視器：

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

監視器會建置 SDK 並針對該次停止發出一次啟動請求。首批獲得確認的應用程式世代會建立 SDK 收據。若回覆遺失，請在重試前先檢查所回報的狀態。自行管理 HMR 的應用程式（`watch: false`）會另外回報。加上 `--no-watch` 可執行單次經審查的啟動。

`omnitron --json sdk status` 會回報目前啟用的來源以及已驗證的匯入數量。加上 `--stack dev` 可將現有收據與擁有者目前的世代進行核對。
停止使用開發版 SDK 的應用程式後，請選擇符合專案鎖定檔中散發方式的命令。

| 專案散發方式 | 從開發模式返回 | 驗證方式 |
| --- | --- | --- |
| npm 套件 | `omnitron sdk registry` | 已安裝的版本與 SHA-512 雜湊值符合凍結的登錄檔鎖定檔。 |
| 已提交的 SDK 封存檔 | `omnitron sdk vendored` | 封存檔的 Git blob、鎖定檔雜湊值、已安裝的套件檔案與遞移框架相依套件皆相符。 |

在根套件資訊清單中將 `omnitron.release.frameworkInput` 設為 `"registry"` 或 `"vendored"`，即可要求發布建置使用該輸入來源。若為 vendored 發布，請透過 `--omni-commit` 提供完整的框架修訂版，並提供用於重現建置的原始碼儲存庫。建置器會在安裝專案前檢查封存檔。若散發方式切換遭到中斷，請使用 `omnitron sdk recover`。

## 重建成品 {#rebuilding-an-artifact}

指定目標的建置會解析與守護程序相同的堆疊名稱。它會從乾淨簽出版本中已註冊的目錄讀取 `omnitron.stacks.json`，接著套用生態系統檔案中的宣告，並在名稱衝突時以後者為優先。成品選取、資料庫移轉程式與閘道靜態資源皆使用這份解析後的對應表。無效的堆疊檔案會中止建置。

請註冊包含生態系統組態的目錄。建置器會在選定的提交版本複製整個儲存庫，並從其已註冊路徑讀取此組態。接著從該處向上尋找至儲存庫根目錄為止距離最近且已提交的 `pnpm-lock.yaml`。該鎖定檔所在的目錄負責相依套件安裝、工作區建置與關卡檢查。巢狀組態可共用單體儲存庫的鎖定檔。資訊清單會在 `project.directory` 中記錄其相對路徑。

請將 `@omnitron-dev/titan` 宣告為每個啟動應用程式的執行時期相依套件。在封裝過程中，建置器會在已安裝的應用程式相依圖中解析其公開進入點。若 Titan 相依套件僅由上層工作區提供，此檢查會在寫入封存檔之前失敗。

請使用已簽入的鎖定檔及其指定的固定套件管理器，從乾淨的專案與框架提交進行建置。乾淨框架套件中的建置時間戳記即為提交時間；發布記錄則會記下建置實際執行的時間。不含 Git 中繼資料的原始碼匯出檔可透過以整數 Unix 秒數表示的 `SOURCE_DATE_EPOCH` 提供建置時間戳記。CI 會比對兩份獨立編譯並打包之封存檔的 SHA-256，並驗證變更檔案內容或可執行權限時雜湊值確實會隨之改變。

相同的封存檔雜湊值僅代表交付的位元組一致；它們本身無法識別正在執行的程序，也無法證明為 macOS 建置的原生相依套件能在 Linux 上執行。檢查堆疊時，請以啟動收據與目的地的執行時期為準。

### 選擇建置儲存空間 {#choose-build-storage}

原生建置器、發布目錄、成品檢查與清除作業皆使用相同的 `OMNITRON_RELEASES_DIR`。若未設定此變數，發布內容會存放在 `$OMNITRON_HOME/releases`（預設為 `~/.omnitron/releases`）。請在控制器與 CLI 的環境中同時設定此變數，以便將原始碼簽出版本、已安裝的建置相依套件、日誌與成品存放於專用磁碟。

請先在已掛載的建置磁碟上建立目錄。例如：

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

發布目錄必須為絕對路徑且已預先存在。若磁碟無法使用，操作將會失敗；Omnitron 不會建立替代掛載路徑，也不會退回使用系統磁碟。暫存建置輸出會使用作業系統暫存根目錄（macOS/Linux 為 `TMPDIR`，Windows 為 `TEMP`/`TMP`）下的唯一私有目錄。每個子程序都會取得該私有目錄；正常完成、失敗與取消時皆會將其移除。建置程序若遭強制中斷，可能會遺留暫存資料。當測試會建立 Unix socket 時，請保持暫存根目錄路徑簡短。`--keep-source` 會保留原始碼簽出版本，但不會保留暫存檔案。

儲存位置的選取屬於主機層級設定。單次建置的環境變數覆寫無法變更這些路徑。變更目錄並不會移轉現有的目錄內容：請妥善保留其成品與註冊資訊，並與進行中的建置和部署協調任何搬遷作業。執行中的控制器必須透過其正常且經審查的啟用流程接收相同的設定。

### 驗證獨立的工作複本 {#qualify-a-separate-working-copy}

請在每個簽出版本中，使用專案所固定的 Node 目標版本與 pnpm 版本安裝相依套件，並維持 `verifyDepsBeforeRun: error`。將整個 `node_modules` 符號連結至另一個簽出版本，會一併重複使用該簽出版本的工作區狀態與連結；僅有相同的鎖定檔並不足以使其成為此簽出版本的安裝環境。請改為共用套件管理器的[內容可定址儲存區](https://pnpm.io/symlinked-node-modules-structure)。在全新的簽出版本上，請正常執行專案宣告的各項檢查：

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

當儲存區已包含所有必要套件時，請在安裝時使用 `--offline`。缺少任何套件皆視為前置條件失敗。請維持鎖定檔、封存檔完整性檢查及允許的建置指令碼完整無誤。直接執行底層測試二進位檔有助於診斷失敗原因，但不能證明正常的套件管理器進入點已通過驗證。原生相依套件必須符合所選定的 Node、作業系統與架構。

工作複本檢查涵蓋該次執行期間實際存在的檔案。進行發布時，請提交預定發布的原始碼並使用現有的建置器。它會建立全新的複製版本、從凍結的鎖定檔進行安裝，並記錄宣告的關卡與成品。對於 vendored 框架封存檔，請提供其完整的原始碼修訂版及包含該修訂版的本機儲存庫；建置器會重現建置並驗證其位元組。重現程序會在停用 Turbo 快取讀取的情況下，執行框架宣告的 `pnpm run build`（包含任何輔助產生／宣告步驟），而不會以部分工作清單替代。在進行應用程式安裝或執行關卡檢查之前，其結果必須符合每個已提交封存檔的 SHA-512 雜湊值。本機 Git 儲存庫為受支援的來源，無需先執行推送。

目前的 SDK 套件建置會從工作區鎖定檔解析編譯器。若是歷史版本的 SDK，請將該修訂版所需的建置工具保留在隔離建置器的 `PATH` 中。若其建置指令碼會呼叫 `npx`，請一併納入固定 Node.js 發行版隨附的 npm CLI。在驗證完整發布版本之前，請先在相同的映像檔、相同的 `PATH` 與網路原則下執行該套件宣告的建置作業。完整建置的收據將會識別所產生的成品。

隔離的控制器目錄可將驗證註冊資訊與輸出隔絕於正在執行的控制器登錄檔之外。請為該次驗證嘗試建立一個全新的目錄、保持其守護程序處於停止狀態，並對這兩個命令使用相同的目錄：

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

請註冊包含 `omnitron.config.ts` 的目錄（其可位於單體儲存庫的巢狀目錄中）。請透過工作區 `package.json` 中的 `omnitron.release.gates` 或既有的 `scripts/gates.mjs` 來宣告關卡，兩者切勿同時使用。若兩者皆未設定，資訊清單會記錄為 `not-run`；成品本身並不能作為測試通過的證明。`OMNITRON_HOME` 僅會隔離控制器狀態，不會隔離測試資料庫、應用程式連接埠或外部服務；請為專案的檢查作業另行設定這些項目。

### 保留套件管理員解析語意 {#keep-package-manager-resolution-semantics}

經過檢查的釋出版本會保留從其凍結鎖定檔安裝的正式環境相依性圖譜。建置重用會對實際生效的 pnpm 覆寫規則、其順序以及本地覆寫封存檔內容進行雜湊計算。因此，限定版本的檔案、別名、特定父套件選擇器以及移除的相依性，都會參與相同的建置識別，而不會被轉換為其他套件管理員的規則。在相同路徑下變更封存檔位元組會使重用失效；而在另一個暫存路徑執行相同的簽出則不會。本地覆寫封存檔必須保留在所選的工作區內，並維持其已驗證的位元組。

可透過 npm 安裝的原始碼套件組合屬於不同的輸出產物，其支援的覆寫格式較為受限。特別是 pnpm 的 `parent>child` 僅針對直接子套件，而 npm 的巢狀覆寫則會同時影響更深層的後代套件。Omnitron 會拒絕不支援的轉換，而不是擴大其影響範圍。限定版本的本地封存檔同樣需要經過檢查的釋出版本路徑：

```bash
omnitron release build <project>
```

這會為所選目標封裝已驗證的安裝圖譜，且不會放寬原始碼、鎖定檔、封存檔或執行時期的准入檢查。請參閱原生的 [pnpm 覆寫語意](https://pnpm.io/settings/dependency-resolution#overrides) 與 [npm 套件組合覆寫語意](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)。

### 將儲存庫識別資訊與憑證分離 {#keep-repository-identity-separate-from-credentials}

儲存庫位址會在 CLI、Console 以及匯出的清單中成為公開的建置來源記錄。請使用 Git 憑證輔助程式或 SSH 代理程式進行驗證。釋出版本建置在複製或記錄位址之前，會拒絕包含 HTTP 使用者資訊、密碼、查詢參數或片段的遠端 URL。一般的 SSH 使用者名稱與本地儲存庫路徑則仍受支援。

既有的不安全或格式錯誤的清單會回報為**無效清單**，並附上安全的拒絕原因；系統不會將其呈現為未完成的建置。目錄會保留並隱匿其原始中繼資料，包括內嵌的產生端清單。准入檢查會驗證相同的識別資訊，而不會變更其已固定的位元組。請還原已驗證的原始清單，或使用不含憑證的遠端位址建立新的釋出版本；編輯已選取的清單會使其摘要失效。

### 獨立的專案操作 {#independent-project-operations}

專案團隊可以透過 CLI 或 Console 中的 **Releases → Build** 提交控制器建置。兩者都會提交至相同的 Netron 服務。傳回的工作 ID 可跨用戶端識別該項作業。關閉用戶端後，工作仍會繼續由控制器監督執行。

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

執行 `omnitron --json release preflight` 可檢查已安裝的工具、建置插槽與發佈支援狀態。Console 的建置對話框會讀取相同的能力資訊，並相容僅有單一獨占建置器的舊版控制器。不同專案可以同時進行建置。重複提交的請求會遭到拒絕，並傳回既有的工作 ID，可使用該 ID 追蹤或取消工作。控制器預設最多同時啟動兩個建置，在單一 CPU 的建置器上則為一個。請在執行個體設定中設定 `releaseBuildConcurrency`，以配合 CPU、記憶體、磁碟與測試服務的容量。後續專案會依照提交順序排隊等候。取消佇列中的工作會在安裝或執行前將其移除。每個執行中的工作都有各自獨立的原始碼目錄、日誌、程序群組與取消訊號。

排隊中與執行中的工作會顯示在專案的 **Releases** 檢視畫面中。全域工作區則會顯示跨專案的活躍工作。操作人員可以取消單一工作，檢視人員可以查看其進度。環境變數覆寫需要管理員權限。工作歷史記錄會保留環境變數名稱，但省略其值。控制器重新啟動後，最終清單會還原執行結果。未完成的工作會被標記為已中斷並可供檢視；若要重試，請建立新的提交。

#### 部署符合資格的釋出版本 {#deploy-a-qualified-release}

請在與執行目標相符的機器上進行建置，包括 Node 執行檔、ABI 與 libc。前景執行的 `release build` 進入點支援在沒有運作中控制器的隔離 CI 建置器上執行。已設定的共用 S3 相容釋出版本儲存庫會在建置器與控制器之間傳遞符合資格的釋出版本。索引會在所有位元組均抵達後才發佈。目前的寫入端會以 SHA-256 定址每個承載，並使用條件式 S3 PUT 提交格式 2 索引。在相同 ID 下擁有不同建置的並行發佈端無法覆寫勝出的承載；對相同建置的並行量測則會與目前索引合併。讀取端在安裝釋出版本之前，會驗證每個承載與清單。

在啟用格式 2 寫入之前，請先升級負責向共用儲存庫發佈或拉取資料的控制器。目前的讀取端同時支援格式 1。未變更的舊版索引會維持為格式 1；更新其內容或執行修復操作則會發佈經過驗證的格式 2 快照。已安裝的應用程式會繼續使用其本地選取的版本。S3 端點必須支援條件式 PUT 與強式 ETag。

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

當控制器宣告已設定的目標位置時，**Releases → Build a release** 會提供 **Publish verified build to shared store** 選項。兩種用戶端都會提交相同的工作。發佈作業會在所有關卡通過且要求的產物建置完成後開始。最終收據會包含索引的 SHA-256。如果控制器遺失了回應，請檢視該工作並使用 `release push <id>` 對已完成的建置進行調節。隔離的建置器仍可執行前景建置，並從已設定的機器透過 `release push` 發佈其經過檢查的目錄。

**Releases → Deploy** 與堆疊的釋出版本對話框皆接受從目錄選取或輸入確切的釋出版本 ID。初始檢查為唯讀操作。**Fetch and verify** 會將缺少的釋出版本傳輸至控制器目錄，並重新執行目標准入檢查。準備階段也會為本地堆疊暫存已安裝的封存檔。不同堆疊的操作人員若請求相同的缺失釋出版本，將會共用同一次下載。未完成的本地目錄會保持原狀以便調查。明確執行 `stack start --release` 可自行從已設定的儲存庫擷取釋出版本；自動恢復則會使用已安裝的選取項目。

在啟動期間，互動式 CLI 與 Console 會針對所選的專案、堆疊與釋出版本，顯示不斷變化的節點與應用程式觀測狀態。對話框可在執行持續進行的同時開啟堆疊頁面。傳輸完成或進度摘要無法使用，並不代表啟動已經完成定案。部署後，請檢查啟動收據與應用程式就緒狀態。復原會透過相同的准入與啟動操作來使用先前的已驗證釋出版本。當資料庫遷移變更了持久化資料時，請檢查資料庫相容性並保留堆疊專屬的復原點。

建置插槽與部署租約保護的是不同的資源。在互不相交的節點上，各專案可獨立部署。不可變部署在共用節點上最多會等待五分鐘，以待已識別的寫入端完成作業。可在堆疊宣告中將 `settings.deploymentLeaseWaitSeconds` 設定為 0 到 1800；設為 0 會在發生資源爭用時立即回報。`stack progress` 與 Console 部署檢視畫面會顯示被佔用的節點以及持有該租約的堆疊。等候期間會釋放其他已取得的節點。爭用解除後、執行首次變更前，系統會進行新的准入檢查。未解決的遠端命令需要人工檢查。所有目標節點都必須可連線，才能為不可變部署取得其租約。

控制平面設計文件說明了共用主機的所有權邊界與失敗情境。[多專案部署稽核與設計](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### 檢查遷移來源記錄 {#inspect-migration-provenance}

應用程式產物會在 `artifacts[].packageSource` 中記錄其所屬的 Git 套件。`migrations` 對應表會識別追蹤的遷移檔案；`migrationPrograms` 則會識別明確宣告的進入模組，包括檔名未包含 `migrations` 的登錄檔。

每個宣告的項目都會記錄原始碼路徑、Git blob 與 SHA-256，以及來自實際打包閉包的編譯後路徑與 SHA-256。建置器會使用與部署相同的資料庫所有權與堆疊覆寫設定。使用 `--for <stack>` 時，它會記錄該堆疊的宣告；未指定堆疊時，它會合併已設定的堆疊並拒絕相互衝突的繫結。它會在不求值執行應用程式或遷移程式碼的情況下，驗證實體檔案與已提交的原始碼位元組。

程式來源記錄並不能證明資料庫中實際執行了哪些遷移，也不會盤點每一個匯入的原始碼檔案。新增遷移時，登錄檔可能會發生變更；其指紋與不可變的遷移檔案對應表是分開的。共用的 Kysera 執行器仍負責將已套用的遷移主體與資料庫歷史記錄進行比對。匯入的應用程式會保留產生端的記錄。較舊產物中缺少記錄代表**未知**，而空的遷移檔案對應表也不代表沒有遷移程式。

### 在不執行的情況下檢查封存檔 {#inspect-an-archive-without-running-it}

當工具需要離線檢查已編譯模組、原生二進位檔或靜態資源時，請使用公開的 `@omnitron-dev/omnitron/release-archive` 進入點：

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

請獨立於受檢儲存庫之外，從已審核的釋出版本選取項目取得 `trustedManifestSha256`。回傳結果包含使用端產物、其原始產生端與目標、已驗證的閉包，以及每個請求檔案的大小與 SHA-256。預設儲存庫可透過 `releasesRoot` 覆寫。

檢查流程會重用釋出版本載入、受限解壓縮與完整閉包驗證機制。它可接受與檢查機器不同的目標平台，且永遠不會匯入應用程式程式碼、啟動擁有者程序或記錄安裝資訊。請求的檔案必須是實體的一般成員檔案。雜湊計算採用串流處理；啟用 `includeContents` 時，每個檔案上限為 4 MiB，每次請求上限為 16 MiB。除了啟動進入點之外，最多可請求 64 個檔案。無論成功或失敗，私有暫存複本都會被移除。現有完整樹狀驗證器的資源限制依然適用。

這僅能證明封存檔相對於受信任清單的完整性，並不代表具備部署權限、已通過釋出關卡、符合應用程式行為或遷移安全性。沒有記錄已編譯啟動項、閉包或目標的舊版封存檔會遭到拒絕。共用載入器會驗證所選釋出版本中的所有封存檔，因此若同級產物缺失或損毀，檢查同樣會遭到拒絕。

### 符合執行目標 {#match-the-execution-target}

經過檢查的應用程式封存檔包含其編譯後的程式碼、正式環境相依套件、已安裝的選用套件以及解析後的同級相依套件。建置時請使用目標作業系統、架構、Node 二進位檔與 libc。`omnitron release show <release>` 與 **Releases → Built with** 會顯示該目標。較舊的資訊清單則會顯示 *Target not recorded*。JSON 輸出亦包含 Node 執行檔的摘要。

應用程式擁有其完整的 SDK 與啟動配接器。本機與遠端安裝都會保留相同的封存相依圖：套件位元組、同級相依套件、選用相依套件與模組識別皆維持建置時所准許的狀態。獨立更新的擁有者會提供程序監督與確切的 Node 執行檔；它不會取代應用程式的 Titan 或 Omnitron 套件。應用程式 SDK 提交與擁有者提交為各自獨立的識別，彼此可以不同。

這兩條路徑都使用相同的受限封存檔解壓縮與閉包驗證。在執行之前，它們會驗證封存檔摘要與大小、編譯後的啟動進入點、私有套件相依圖、完整酬載、目標環境以及允許的 Node 選項。經過檢查的傳遞會離線執行，不會安裝相依套件或重新繫結相依圖。若發生不相符，系統將拒絕該操作並回報原因；請針對所需的目標重新建置，或修復宣告的輸入，而不要修改已安裝的封存檔。

遠端准入與經過檢查的傳遞皆使用相同的已驗證原生擁有者探測。它會驗證已註冊的監督器、作用中的程序、密封執行時期以及私有的 Netron 常駐執行協定 1。該探測會使用擁有者實際的 Node 執行檔來量測目標環境，獨立於控制器與 SSH 登入 shell 之外。准入檢查會將平台、架構、Node 版本、原生 ABI、執行檔 SHA-256 與 libc 與每個構件的建置來源進行比對。相符的框架提交無法替代這項證據；不同的框架提交是有效的。

接收端後端會從其經過證明的執行時期提供解壓縮器；擁有者則提供執行繫結。在傳遞、註冊與啟動之前，系統會檢查擁有者 ID、PID 與控制器世代。若出現未知的協定、耦合的背景程式或變更過的授權，系統將拒絕該操作。這些檢查保留了既有的角色與接收端隔離需求；它們並非跨節點的交易。較舊的擁有者可以執行其應用程式自身相容的 SDK，而無需宣告較新的啟動回條功能。

選用的 `NODE_OPTIONS=--max-old-space-size=<MiB>` 設定必須與封存檔中記錄的值相符。額外的模組路徑、載入器與預先載入項目無法獲得證明。啟動之後，擁有者會驗證應用程式進入點、執行時期以及已安裝的檔案樹。啟動回條讓 CLI 與 Console 能夠區分傳遞歷史記錄與程序實際正在執行的版本。

### 在遺失回應後解讀遠端啟動狀態 {#remote-start-evidence}

連線中斷會留下兩個獨立的問題：接收節點是否已啟動應用程式？控制器能否確認目前正在執行的版本？在重複執行啟動之前，請先檢查接收端的啟動回條、上線中的應用程式數量以及應用程式健康狀態。

在 SSH 回應遺失後，控制器可以讀取接收端的作用域診斷資訊。它能區分擱置中的結果、逾時、遺失的背景程式連線以及已變更的組態。部分啟動可能會包含上線中的應用程式數量。原始 CLI 輸出則會保留在接收節點上。

當唯一尚未完成的檢查是初次 Docker 健康探測時，佈建程序最多可等待兩分鐘。在安裝應用程式之前，它會檢查相同的容器識別與完整的佈建結果。

### 釘選本機堆疊 {#pin-a-local-stack}

本機堆疊可以將其應用程式碼與開發者的簽出目錄分開保存。其選定的版本會識別未來啟動時所使用的封存檔與資訊清單。已註冊專案的組態仍會提供其工作目錄、環境、資料位置與基礎設施。從未選擇過版本的堆疊則會繼續從其工作樹啟動。

准入檢查會將組態的原始碼輸入與版本提交進行比對。相對匯入可能會參照同一儲存庫中任何位置的同級組態或共用檔案；這些檔案與隨附的組態目錄都會參與檢查。使用到的符號連結及其解析後的目標兩者皆會參與：僅變更連結本身無法在目前位元組相同的情況下默默選取另一份組態。每一個使用到的連結都必須受到追蹤，包含目錄路徑中的連結；其解析後的目標必須留在同一儲存庫內，且不得為被忽略的原始碼輸入。相同的規則也適用於隨附組態檔所使用的連結。未受追蹤或跳出範圍的連結、被忽略的目標、位於儲存庫外部的匯入程式碼，以及位於沒有自身已驗證繫結的 Git 子模組內的原始碼，皆會遭拒絕准入。

輸入清查錯誤會中止準備程序，而不會默默縮減受檢查的檔案集合。一般的被忽略執行時期檔案（例如由組態明確讀取的本機端密鑰）仍屬於執行時期輸入，其位元組不會針對版本提交進行驗證。此例外並不代表被忽略的匯入程式碼或使用中符號連結的被忽略目標可獲准入。原始碼回條並不會證明受信任的組態程式碼所能讀取的每一個外部檔案或服務。

1. 針對本機執行目標建置專案版本。每個應用程式都需要一個已打包的進入點與完整的正式環境相依圖。啟動應用程式必須解析其自身相容的 Titan 與 Omnitron 配接器。預設情況下，已打包的啟動檔為 `dist/bootstrap.js`。設定應用程式的 `releaseEntry`，即可選取其套件內不同的已編譯 JavaScript 檔案。
2. 執行 `omnitron --json stack prepare-release <project> <stack> <release>`。準備程序會驗證封存檔並將其暫存於私有目錄中。此步驟可在堆疊提供流量的同時執行。成功的準備程序可能會回報 `prepared: true`、`ok: false`、`state: "requires-stop"`。這表示檔案已就緒，但作用中的應用程式仍在使用先前的程式碼。對於獨立擁有的本機堆疊，`declarations: "refresh-required"` 表示控制器需要來自此特定候選版本的宣告，才能審查保留狀態。管理員可在目前部署提供服務時執行 `omnitron topology refresh <project> <stack> --release <release>`。請檢查任何個別應用程式的擷取失敗項目。再次檢查准入狀態並執行 `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`，以便在排程停止前檢視實際資源。需要停止的配置仍會回報該狀態。
3. 從 `omnitron --json stack status <project> <stack>` 記錄目前的選取項目，並協調好應用程式維護時段。若要讓資料庫與其他堆疊容器持續執行，請先檢視 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`，接著搭配 `--review <digest>` 執行相同模式。這會停止應用程式、停用自動恢復，並保留基礎設施擁有權與選定的版本。在繼續進行前，請確認每一份停止回條。只有在審查過的計畫包含移除容器時，才省略 `--keep-infrastructure`。請保留先前的版本或工作樹以便進行復原。
4. 執行 `omnitron stack start <project> <stack> --release <release>`。驗證應用程式就緒狀態以及特定於來源的健康檢查。後續的一般啟動（包含控制器復原）都會選取相同的資訊清單。專案重新載入會保留實體版本進入點。

控制器會將選定的 ID 與資訊清單 SHA-256 儲存在 SQLite 中。當應用程式定義變更時，擁有者會維持應用程式的隔離狀態。如果擁有者在切換期間遺失了確認訊息，請先檢查堆疊狀態，再發出明確的啟動指令以完成操作。已變更或遺失的版本內容將會阻擋啟動。

在測試控制器當機復原之前，請確認新世代的 `execution.recovery.status` 為 `ready`。停止或啟動應用程式會使先前的憑證失效。若在下一個憑證產生前發生當機，常駐擁有者會繼續為其應用程式提供服務，而監督器則會等待協調。請參閱[後端當機後的復原](./backend-handoff.md#recovery-after-a-backend-crash)。

若要復原，請確認受影響的應用程式已停止，並使用先前的版本 ID 執行相同的啟動指令。如果原始來源是工作樹，請使用 `omnitron stack start <project> <stack> --working-tree`。此選擇會影響後續的重新啟動。資料庫遷移、外部寫入以及停機期間抵達的事件，需要各自獨立的相容性與復原計畫。程式碼復原並不會還原這些資料。

本機釘選需要 macOS 或 Linux 上已連線的獨立執行擁有者，以及建置時記錄的 Node 執行檔摘要。由另一個控制器擁有的配置會從該控制器取得其版本。提供可變工作樹靜態目錄的本機閘道器無法使用此版本選取方式。依賴封存檔外部指令碼或符號連結的應用程式，必須先將該相依項目打包，才能進行釘選。

### 變更本機堆疊的應用程式 {#changing-a-local-stacks-applications}

當本機堆疊新增或移除應用程式時，請採用相同的發布準備、經審查的停止與明確啟動流程。未固定版本的開發堆疊會對其已註冊的設定使用相同的擁有者合約。擁有者必須宣告 `stoppedStackReconciliation@1`。CLI `stack prepare-release` 與 Console 的發布准入會顯示哪些保留的註冊將被汰除。較舊的擁有者會在變更所選發布前先回報所需的擁有者升級。

1. 保留先前的設定、發布與資料復原計畫。準備新的設定與發布，包含任何匯入應用程式的完整生產者封存檔。僅憑共用工作程序的指令碼雜湊值並無法固定其匯入的 SDK。
2. 審查並完成**整個舊堆疊**的停止作業。其保留清冊包含已從目標設定中移除的應用程式。當資料庫與其他容器必須保留時，請使用 `--keep-infrastructure`。
3. 明確啟動新的發布。擁有者會驗證確切的已停止世代、釋放過時的來源監看、更新保留的定義，並汰除目標圖譜以外的註冊，接著再准許依相依性順序進行的正常啟動。記錄、成品與基礎架構均會保留。
4. 驗證每個應用程式的觀察發布與健康狀態。在控制器中斷之後，請檢查實際的擁有者狀態並明確重試所選的啟動。冷復原會讀取相同的 SQLite 選擇。開機啟動與自動恢復絕不會自行移除保留的應用程式。

若要復原，請停止目前的堆疊、還原先前的設定，並明確選擇其先前的發布。先前已汰除的註冊會從那些原始的封存成品重新建立。過時的計畫、未確認的程序結束、未完成的操作或失敗的持久寫入都會阻擋此轉換；不會被視為成功移除。

之後，獨立的開發堆疊即可提供 HMR，而共用服務堆疊則可維持其已封存的生產者圖譜。拆分既有的混合堆疊仍需對屬於該舊堆疊的所有應用程式進行一次經審查的停止。這並不提供持續性的公開個別應用程式停止或來源選擇，也無法在未審查其所影響的共用服務之前，就讓整組堆疊的切換變得安全。

### 開發模式與已選擇的發布 {#development-mode-and-a-selected-release}

本機堆疊可以執行其已註冊的工作樹或已選擇的發布。本機主機、作為 `cwd` 使用的專案檢出目錄，以及 `watch: true`，並不代表正在執行的程式碼來自該檢出目錄。請檢查每個應用程式的觀察發布身分識別與進入點。已封裝的靜態 Web 伺服器不會執行 Vite 或提供 HMR；編輯檢出目錄無法更新該伺服器。

目前的持久選擇會套用至**整個堆疊**。`stack start --working-tree` 會變更其所有應用程式的後續啟動，且需要對該堆疊進行經審查的停止。`project reread` 會保留已選擇的發布。目前尚無針對個別應用程式在工作樹與發布程式碼之間切換的持久機制。切勿私自替換已安裝的裝載內容或重新定義擁有者項目來模擬此行為：這麼做會繞過選擇機制，且可能在復原時遺失。

可靠的個別應用程式轉換需要在啟動、重讀與診斷中使用相同的持久化來源選擇，並搭配範圍限定於所選應用程式的擁有者轉換。它必須保留其他程序的身分識別、在控制器中斷後仍能存續，並保留先前的來源以供復原。在該合約實作並通過驗證之前，包含共用科學或正式環境服務的堆疊絕不可為了前端修復而切換至開發模式。

### 使用來自其他專案的應用程式 {#use-an-application-from-another-project}

取用者可以固定來自獨立建置之生產者發布中的單一應用程式。該生產者發布必須已存在於控制器發布存放區中。請使用 `omnitron --json release show <release-id>` 取得其 ID 與確切的 `manifestSha256`；Console 會在 **Releases → Built with → Manifest SHA-256** 下顯示相同的摘要。將這兩個值記錄於取用者設定中：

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

透過一般的 `omnitron release build` 命令建置取用者。它會檢查生產者閘門、封存檔大小與摘要、凍結進入點、套件來源與執行目標。沒有這些記錄的舊封存檔無法匯入。取用者別名會變更應用程式在其堆疊中的名稱；它不會重建封存檔或替換生產者的 SDK。取用者會攜帶確切的生產者資訊清單位元組及其封存檔，因此即使獨立的生產者發布日後從存放區中移除，它仍能維持自給自足。巢狀匯入會保留每一個生產者參照及其獨立的閘門結果。

在 **Releases → Artifacts** 中展開應用程式的來源，即可查看其生產者儲存庫與提交、SDK 提交、目標與資訊清單鏈。CLI 文字與 JSON 會顯示相同的個別應用程式來源。取用者的頂層來源欄位仍描述其自身的建置。這些是已記錄的建置輸入；目前的啟動觀察結果仍保留在 **Deployment state** 中。

匯入的應用程式目前使用已驗證的**本機**發布安裝。請如上所述準備並選擇取用者發布。生產者的 Node 執行檔、ABI 與平台必須與本機執行擁有者相符，且其自身的配接器與相依套件必須保留在封存檔內。其預設工作目錄為已安裝的套件。明確指定的 `cwd` 可以指向外部可變資料，但不得重新引入來自開發檢出目錄的執行時期程式碼或相依套件。`releaseFrom` 項目不能同時覆寫 `bootstrap`、`script`、`releaseEntry`、`releaseRoot` 或啟用監看器。

準備階段會在不執行生產者啟動程序的情況下驗證程式碼。先決條件與拓撲詳細資訊在透過正常應用程式生命週期取得其宣告之前仍屬未知；未解析的匯入將會明確回報。替換已選擇的發布時，移轉檢查會比對實際的生產者套件與其既有的移轉檔案。缺少先前來源出處或已套用的移轉遭變更時，將會阻擋更新。

匯入應用程式的遠端部署會在佈建或註冊變更之前遭到拒絕。它需要由生產者擷取的部署宣告以及相容的遠端擁有者；本機匯入並不賦予這些能力。較舊的本機擁有者可能會執行已驗證的套件但不回報啟動收據。已選擇的發布與檢查過的檔案仍是有用的證據，但兩者都不會被呈現為已確認的目前程序身分識別。

### 在本機 Docker 服務中掛載發布成品 {#mount-a-release-artifact-in-a-local-docker-service}

當閘道等服務需要使用應用程式成品中所附帶的檔案時，請使用 `infrastructure.artifactVolumes`。例如，閘道可以提供名為 `web` 之已固定應用程式的 `dist/public` 目錄：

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

在 `apps` 中宣告 `web`。當由閘道提供其檔案且堆疊不應啟動 web 程序時，請設定 `enabled: false`。發布建置器會包含所參照的成品、檢查掛載宣告，並記錄任何已宣告的移轉程式。建置第一個取用者發布不需要正在執行的堆疊或既有的取用者安裝。

在啟動堆疊之前，請先準備並選擇取用者發布。Omnitron 會驗證已安裝的裝載內容，並將其目錄以唯讀方式掛載於 `target`。CLI 與 Console 中的堆疊診斷會指明仍在等待選擇的應用程式、服務與目標。拓撲可在其成品安裝前顯示已宣告的服務。

### 讀取正在執行之應用程式的來源 {#read-the-executing-applications-origin}

已封裝的應用程式可以使用公開的 `@omnitron-dev/omnitron/runtime` 進入點，將其持久輸出與啟動時所准許的位元組關聯起來。正常的 Omnitron 啟動程序會在預先載入提供者初始化之前，透過 Titan 相依性注入提供 `RUNTIME_CONTEXT`。這不會為 Titan 本身增加對 Omnitron 的相依性。

`InstalledRuntimeContext` 具有兩個明確狀態：

| 狀態 | 意義 | 應用程式行為 |
| --- | --- | --- |
| `verified` | 已編譯的進入點、已安裝的裝載內容、SDK 繫結、Node 執行檔與允許的選項均與私有安裝收據相符。 | 將生產者與取用者身分識別連同新輸出一起記錄。 |
| `unavailable` | 開發環境或舊版安裝沒有相容的來源合約。 | 回報未知來源出處或拒絕需要此資訊的操作。 |

格式錯誤的中繼資料、已變更的裝載內容或不相符的執行時期會擲出 `RuntimeOriginVerificationError`。這些失敗絕不會變成 `unavailable` 內容。已驗證的啟動子程序必須從相同的已檢查安裝載入已編譯模組。工作樹開發則保留其一般的載入路徑。

已驗證的內容包含 `producer` (`ArtifactIdentity`)、`consumer`、`entry`、`payloadSha256`、`executableSha256` 與 `observedAt`。匯入的成品會保留原始生產者的發布、資訊清單、封存檔、專案提交與 SDK 提交。取用者會分別記錄已選擇的發布與應用程式別名。本機準備與遠端收據產生會使用相同的來源對應。當相容的擁有者驗證取用者繫結時，CLI 與 Console 會將其應用程式分組於該已選擇的發布之下，並在展開的證據中保留每個原始生產者。因此，單一取用者發布內的不同生產者不會被誤認為衝突的部署。缺少或格式錯誤的取用者證據絕不會成為已確認的選擇；舊版啟動收據則保留其原始意義。
遠端匯入仍受限於上述部署限制。

`ownerAttestation` 會明確為 `null`：啟動裝載內容驗證並非程序擁有者啟動收據，也不是對執行中記憶體的持續驗證。較舊的擁有者可能會執行應用程式，而其啟動身分識別仍維持未回報狀態。應用程式 SDK 無法新增不支援的擁有者能力。

對於獨立的已編譯指令碼，請在開始工作前呼叫 `verifyInstalledRuntime(new URL(import.meta.url))`。這會驗證實際的指令碼進入點；環境變數、來源檢出目錄的 Git HEAD 與套件版本均無法作為替代。瀏覽器 DTO 可以從 `@omnitron-dev/omnitron/runtime/identity` 使用 `ArtifactIdentity`、`assertArtifactIdentity` 與 `parseArtifactIdentity`，而無須匯入檔案系統或程序 API。剖析僅會驗證這六個身分識別欄位；它不會准入成品或證明呼叫端提供了真實的中繼資料。

對於資料收集器，請在開啟外部串流前先使用此內容提交擷取工作階段，並在後續下游處理中保留該工作階段身分識別。切勿以目前彙總器的執行時期重新標記歷史資料列或其他生產者的訊息。請明確保留缺失的歷史證據。

### 封裝專案專屬的發布 {#package-a-project-specific-release}

當專案新增其自身的已簽署資訊清單或原生成品時，請使用無頭的 `@omnitron-dev/omnitron/release-archive` 進入點。將核准的檔案填入全新的暫存目錄，然後在新增您的資訊清單之前先產生雜湊值。

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` 會拒絕符號連結。封存檔寫入器亦支援用於相依性圖譜的內部相對連結、排序項目、保留可執行位元，並移除檔案系統時間戳記。當兩個建置器同時完成時，獨佔建立會保護既有的發布。

## 建置與檢查 {#build-and-inspect}

註冊專案並提交其 `pnpm-lock.yaml`。所選定的專案提交會決定控制器如何取得框架。

- **套件登錄庫。** 在工作區匯入端宣告 `@omnitron-dev/omnitron`。控制器會解析專案的登錄庫設定、將原始封存檔與鎖定檔的 SHA-512 摘要比對、驗證其共同來源提交並檢查已安裝的套件檔案。此時不需要同層級的 Omnitron 簽出複本。封存檔必須包含完整的 `gitHead`；缺少該佐證的舊版套件無法確立其框架提交。登錄庫憑證屬於套件管理工具設定，而非發行版資訊清單。
- **已提交的框架封存檔。** 工作區可在 Git 中釘選本機框架 tarball。請使用 `--omni-commit <sha>` 提供確切的來源提交。發行版建置器會從所選來源獨立建置該提交、比對套件內容與封存檔、檢查其鎖定檔 SHA-512 摘要並驗證已安裝的套件檔案。無須強制指定特定託管服務或分支名稱。使用端專案所撰寫的資訊清單本身無法確立套件來源。
- **連結簽出複本。** 進行框架開發時，請將工作區連結指向單一 Omnitron 簽出複本。控制器會從其乾淨的複製複本建置已連結的套件。混用連結與登錄庫框架套件會導致建置失敗。

### 讀取建置結果 {#read-the-build-result}

保留的資訊清單代表封裝已完成，並不代表該發行版已通過檢查。CLI 與 Console 會解讀相同的已記錄閘門與成品結果。唯有所有已記錄的檢查皆通過且沒有成品失敗時，`release build` 才會以 **0** 結束；若有任何檢查或成品失敗則以 **1** 結束；若檢查缺漏或未完成（包含 `--skip-gates`、逾時與遭終止的檢查）則以 **2** 結束。失敗狀態的優先順序高於未完成的檢查。訊號與較早發生的建置例外狀況則維持其一般的非零結束碼。

Console 會將未成功的建置標記為失敗、顯示具體的閘門或成品原因，並保留其發行版 ID、資訊清單、日誌與個別結果以供診斷。建置檢查成功並不代表授權部署：在選擇發行版時，仍會執行目的地、來源、執行時期、角色與生命週期准入檢查。

### 選擇 SDK 來源 {#choose-an-sdk-source}

儲存庫位置與信任機制是彼此獨立的考量。Omnitron 使用 Git 而非託管服務的 API 來檢查原始碼歷史紀錄。GitHub、GitLab、私有伺服器、鏡像站與本機儲存庫皆採用相同的契約。官方套件的儲存庫僅是其中繼資料所提供的預設值，而非平台強制要求。

請將專案預設值保留在工作區 `package.json` 中現有發行閘門的旁邊：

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

`repository` 用於選擇實際的 SDK 來源。`ref` 為選填：完整的 `refs/heads/...` 要求確切的提交必須屬於該分支；完整的 `refs/tags/...` 要求其必須符合該標籤。省略此欄位並不代表預設為 `main`。設定會從所選定的專案提交中讀取。選擇遵循單一順序：建置覆寫、已提交的 `omnitron.framework`，最後是已鎖定框架套件的儲存庫中繼資料。沒有儲存庫中繼資料的舊版套件會使用建置器套件宣告的儲存庫。除非明確指定來源，否則連結開發會使用其連結的簽出複本。無效的明確設定會直接失敗，而不會靜默改選其他來源。

刻意的單次建置覆寫會取代上述選擇：

透過 Console 或 RPC 選擇其他 SDK 儲存庫或提供任何非空的環境變數覆寫時，必須具備有效的管理員工作階段，且須在建置開始前建立持久性的稽核意圖。Git、套件管理工具或直譯器的原始碼腳本與環境設定可能會以控制器的作業系統使用者身分執行程式碼。稽核僅會記錄環境變數名稱，絕不記錄其值。空的環境物件不構成覆寫。維運人員仍可使用已提交的來源設定與現有的控制器環境來建置已註冊的專案。本機 CLI 會以呼叫端作業系統使用者的現有權限運作；環境驗證依然適用。

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

整合元件與瀏覽器表單可使用來自 `@omnitron-dev/omnitron/release-source` 的純函式 `parseFrameworkSource` 來驗證相同請求。它會回傳 `FrameworkSource` 契約並拒絕未知欄位、模稜兩可的參照與憑證；它不會擷取程式碼，也不會授予建置權限。

Console 的建置對話框會在 **SDK source** 下提供相同的選項。一般建置無須填寫額外欄位。CLI 與 Console 會在建置進度中回報所選的儲存庫、參照與確切提交。覆寫設定會隨建置請求一同記錄，而產生的資訊清單會保留已解析的儲存庫、確切提交以及任何必要的參照。若目前沒有管理員存取權限，或較舊的控制器未回報支援此功能，Console 會停用覆寫功能；這類控制器會維持先前的來源選擇行為。
憑證必須保留在 Git 的 SSH 代理程式或憑證協助工具中；包含密碼或 HTTP 權杖的 URL 會在記錄請求前遭到拒絕。

登錄庫下載會使用 pnpm 本身的設定、驗證與 HTTP 用戶端。乾淨的所選工作區會提供 `pnpm-workspace.yaml` 與 `.npmrc`；使用者設定則提供憑證，包含僅限使用者的 `tokenHelper` 命令。作用域登錄庫、TLS 與 Proxy 選項遵循與凍結安裝相同的優先順序。下載驗證絕不會執行套件生命週期或 `.pnpmfile` 掛鉤。原始壓縮位元組必須先符合已提交的 SHA-512，其內容才能用於確立套件身分。

請在一般環境中執行控制器，避免設定如 `GIT_DIR` 或 `GIT_OBJECT_DIRECTORY` 等 Git 儲存庫或物件重新導向。來源驗證會拒絕這類覆寫，因為它們可能會改變實際受檢的儲存庫。發行版執行器會繼承周遭環境的環境變數鍵。若內部登錄庫請求需要移除某個鍵，該請求會在啟動工作程序前遭到拒絕；部分環境不會被視為隔離的程序環境。Git 憑證協助工具與 SSH 設定仍可正常使用。

### 從本機來源建置 {#build-from-local-sources}

已註冊專案的本機 Git 簽出複本會提供其所選的提交；複製這些本機輸入時，不需要有可連線的專案託管服務。當 SDK 提交僅存在於建置機器上時，請明確使用本機 SDK 儲存庫：

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

建置器仍會建立乾淨的複製複本、執行凍結安裝與已宣告的閘門，並驗證封存檔內容。必須備妥相依套件或具備可存取的登錄庫；選擇本機 Git 並不會讓缺少的套件變得可用。若要進行完全離線建置，請先備妥這些相依套件與任何閘門測試夾具。

來源發布狀態是一項獨立的建置時期觀察結果。本機儲存庫即使尚未發布至遠端，也能作為有效的建置輸入。網路失敗或無法取得祖先提交屬於**未驗證（unverified）**，而非提交未發布的證據。僅憑快取的遠端追蹤分支並不足以確立發布狀態。堆疊的 `release.requireOnRemote` 原則會決定部署時是否要求已確認的遠端發布狀態。若省略或設為 `false`，發布便不是先決條件；不過發行版仍須滿足其他所有要求。明確設為 `true` 時則一律強制執行，包含匯入的產生端在內。來源覆寫不會略過閘門、總和檢查碼驗證或該原則。這些狀態絕不代表應用程式正在何處執行。離線使用時亦要求所選來源、相依套件與已宣告的閘門在該環境中皆為可用。

在 Console 中的 **Releases → Built with** 以及 CLI 命令 `omnitron release show` 可識別框架來源與套件數量。在 CLI 上使用 `--json` 可檢視已記錄的 npm 版本與完整性摘要。在遠端堆疊上，登錄庫發行版需要已驗證的執行擁有者與相容的 Node 目標。其應用程式 SDK 仍維持產生端所識別的確切封裝相依圖，無須與執行擁有者共用同一個 SDK 提交。僅升級後端可能會使較舊的執行擁有者繼續負責管理應用程式。

發行版准入會透過與安裝時相同的已註冊 SSH 憑證、主機驗證與私有 Netron 端點取得原生佐證。它不會從公開的常駐程式版本推斷相容性，也不會要求應用程式必須使用控制器的 SDK。目前的遠端受管擁有者探測支援 Linux systemd 安裝；本機安裝則會在本機主機上驗證其常駐擁有者與原生可執行檔。若擁有者或控制器授權變更，該證明即失效。在進行任何遷移或應用程式重啟之前，無法使用的擁有者、不完整的目標或耦合的常駐程式都會導致拒絕。請修復所述狀況並重複執行發行版檢查；僅變更建置戳記無法確立相容性。

釘選 `--project-commit` 可重現建置。對於連結來源，`--omni-commit` 用於選擇修訂版本；對於登錄庫套件，它會檢查封存檔已釘選的確切提交。

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` 會包含該堆疊閘道環境的靜態套件組合。部署會保留執行中與已停止閘道所掛載的建置目錄，包含直接掛載建置的較舊閘道。缺少 `current-<project>-<stack>` 連結並不會指向其他建置：原始掛載仍受保護而不會被保留清理移除。當較新的建置發布時，現有的瀏覽器分頁仍可繼續存取其以內容雜湊命名的資產。

`--keep-source` 會在成功後保留建置複製複本。`--skip-gates` 會將閘門記錄為未執行；它不會產出適用於要求這些閘門之堆疊的已驗證發行版。

若要將工作區現有的檢查作為發行閘門執行，請在工作區 `package.json` 中宣告其腳本名稱。例如，當兩個腳本皆存在時，可設定 `"omnitron": {"release": {"gates": ["typecheck", "test"]}}`。每個腳本會依序透過 `pnpm run` 執行。若某個腳本失敗或中斷，後續每個閘門都會標記為 `not-run`。每個工作區僅能使用單一閘門定義。同時提供此清單與 `scripts/gates.mjs` 的專案將無法通過驗證。

部署前請先檢視閘門結果與成品清單。資訊清單描述了建置的內容；常駐程式的稽核軌跡則記錄了堆疊實際採用的發行版。

## 了解已建置與正在執行的內容 {#understand-what-is-built-and-what-is-running}

一個專案擁有多個堆疊（stack）。發行版本是已儲存的建置產物，可部署至多個堆疊；建置或下載發行版本並不會啟動任何應用程式。請將以下觀測項目分開來看：

| 證據 | 其所確立的事實 |
| --- | --- |
| 發行版本清單（Release manifest） | 來源提交紀錄、建置閘門與封裝產物 |
| 目前堆疊清冊（Current stack inventory） | 觀測到的行程狀態、應用程式數量與節點可連線性 |
| 最後一次記錄的部署 | 該堆疊最新的 `stack.start` 稽核紀錄 |
| 證明（Attestation） | 探針所測量的內容、所屬堆疊與測量時間 |
| Git 發佈快照 | 建置當時所記錄的來源發佈結果；新建置會查詢宣告的 origin |

在 Console 中選擇專案並開啟 **發行版本（Releases）**。**部署狀態（Deployment state）** 會列出其堆疊、配置位置、執行中／已設定的應用程式數量，以及最後一次記錄的部署。相同的檢視畫面也會出現在發行版本與堆疊的詳細資訊頁面中，並透過堆疊與發行版本連結彼此串連。產物清單統計的是控制器上在所選專案篩選條件內的儲存空間，而非作用中部署的數量。**高主機負載（High host load）** 記錄建置主機在檢查完成時，其五分鐘平均負載高於 CPU 核心數的情況；閘門檢查結果則仍維持獨立顯示。

例如，`dev: stopped, Apps 0/6` 與 `test: running, Apps 6/6` 描述了兩個已設定的堆疊，但只有遠端堆疊正在執行。`test` 旁顯示的歷史發行版本，並不能證明這些行程在後續更新後仍在使用該建置。已更新的擁有者（owner）會回報已驗證的啟動收據（launch receipt）：發行版本 ID、原始清單 SHA-256、產物 SHA-256、啟動 ID 與驗證時間會隨每筆行程觀測一併傳遞。只有當每個觀測到的執行中應用程式都具備完整且一致的啟動證據時，Console 才會顯示 **已驗證啟動發行版本（Launch release verified）**。缺少的對等節點、舊版擁有者、互相衝突的清單以及混用的發行版本都會明確呈現。收據只用於識別啟動時所准入的產物；它不會持續檢查已載入記憶體的程式碼。切勿根據最後一筆稽核紀錄、目錄名稱或建置快取標記來推斷啟動身分。無法連線的節點或失敗的清冊請求會維持為未知狀態，而非已停止或空無一物。啟動收據信任節點、其行程擁有者與本機檔案系統；它們並非針對已遭入侵主機或具有相同作業系統使用者權限之其他行程的已簽章遠端證明。

擁有者也會獨立於其收據的 `launchId` 之外，回報應用程式目前的 `generation`。當擁有者提供世代（generation）時，共用讀取器要求這些資訊必須相符。這涵蓋了執行緒工作程式（thread worker）、行程集區（process pool），以及沒有單一主要 PID 的純工作程式應用程式；`pid: null` 並不代表這類應用程式已停止。子行程替換會使目前的收據失效。對於已安裝的應用程式，自動替換會在衍生行程前重新執行原始可執行檔與載入器環境的驗證。一旦成員狀態穩定下來，擁有者會再次檢查已安裝的發行版本，並僅確認在整個檢查過程中實際觀測到的確切運作中監管子行程與集區工作程式。檔案變更、准入失敗、缺少工作程式或並行停止，都會使原因明確維持在 **未回報（unreported）**。因此，正常的工作程式回收可以在不重新啟動整個應用程式的情況下重新取得已驗證收據。部分完成的調整大小作業可以確認實際成員；就緒狀態與請求的工作程式數量仍為各自獨立的觀測項目。

過期或格式錯誤的世代無法靠正數 PID 來補救。沒有世代資訊的舊版擁有者會保留其基於 PID 的讀取方式；沒有主要 PID 的應用程式則會維持在 **未回報（unreported）**，直到已更新的擁有者能觀測其啟動為止。僅更新後端無法憑空補齊這項缺失的證據。對於分散式堆疊，每個實體複本都帶有自己的世代與收據；彙總資料列絕不會取代無法取得的複本。

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

這個唯讀指令使用與 Console 相同的模型。結束碼 `0` 表示可用的觀測資料足以解析報告；`2` 表示證據不完整，包含目前發行版本未回報或無法取得歷史紀錄／清冊；`1` 表示指令失敗。JSON 輸出會將 `inventory`、`history` 與各堆疊的 `runningRelease` 分開。較舊的 `list` 與 `show` JSON 輸出為了相容性仍保留 `deployedOn`，並透過 `deploymentEvidence: "audit-history"` 標示其含義。

當缺少啟動證據或安裝內容可能已變更時，請在堆疊的部署狀態列上使用 **檢查已安裝檔案（Inspect installed files）**，或在 CLI 中加上 `--inspect-installed`。這是一項可供檢視者使用的明確唯讀操作；它絕不會在狀態輪詢期間執行，也絕不會重新啟動應用程式。節點會將其讀取繫結至擁有者對行程、啟動時間與進入點的最新觀測，接著計算保留封存檔與目前啟動程式（bootstrap）的雜湊值。控制器會將封存檔的 SHA-256 **與位元組數** 與每份相符的專案清單進行比對。

結果會將保留的基礎發行版本與已安裝的修改項目區分開來。已變更的啟動程式或回報不同的框架建置均視為 **已修改（modified）**。重複使用的產物可能會符合多個發行版本：所有候選項目都會明確顯示為存在歧義。相符的啟動程式僅代表部分安裝檢查；其他檔案與已載入記憶體的內容尚未獲得證明。磁碟觀測絕不會建立啟動收據。缺少的封存檔、不支援的節點後端、無法取得的建置戳記、目錄錯誤以及檢查期間發生的變更都會明確呈現，而不會造成誤判相符。JSON 會新增一個獨立的 `installed` 集合，而不會變更 `runningRelease`；若有修改、歧義或不完整的檢查，同樣會以結束碼 `2` 結束。

檢查範圍設有限制：每個節點一次掃描，最多 32 個應用程式控制代碼（handle）、每次安裝 8 個封存檔、每個封存檔 512 MiB，以及每個節點 2 GiB 的封存檔輸入量。封存檔子行程有 10 秒的期限與受限的輸出量；節點的磁碟作業則有 45 秒的期限。單一堆疊最多會以四個並行請求檢查 16 個節點，並回報任何因時間預算而被排除的節點。較大規模的安裝或缺少來源的情況需要另行進行完整性調查。此操作不會接受來自檢視者的任何檔案路徑、環境變數或封存檔內容。

中性的 **History: test** 標籤代表一筆已記錄的部署。**Git：已記錄發佈（Git: publication recorded）** 表示清單記錄了肯定的來源發佈結果。**Git：未發佈來源（Git: unpublished source）** 表示它記錄了否定的結果，包含明確為本機的來源。**Git：未驗證（Git: unverified）** 表示建置器無法確立發佈狀態。這些標籤描述的是來源證據，而非在 localhost 上執行、產物儲存庫的上傳狀態，或 Git 伺服器目前的可用性。

新建置會查詢所宣告 origin 目前的分支與標籤。僅憑快取的遠端參照無法確立發佈狀態。較舊的清單會保留其建置器所做的較弱遠端追蹤觀測；升級 Console 並不會強化或重寫這些收據。請重新建置以取得新的觀測結果。現有的 `requireOnRemote` 堆疊原則會繼續評估所記錄的結果，使升級不會無聲地讓已釘選的發行版本失效或影響復原。

匯入的設定會保留其執行時期命名空間。部署狀態會將該命名空間聯結至標準的專案／堆疊，並選擇最新的紀錄。互相衝突的紀錄或無效的時間戳記會明確標示為不確定狀態；不需要額外註冊專案。

瀏覽器安全的 `@omnitron-dev/omnitron/release-reading` 進入點會匯出 `readReleaseDeploymentState`、`stackDeploymentHistory` 與 `readSourcePublication` 供其他用戶端使用。它透過組合現有的堆疊與稽核 API 來運作，不會佈建、啟動、停止或部署任何項目。

## 相依套件識別 {#dependency-identity}

進行本機 SDK 開發時，請執行 `omnitron sdk init` 以安裝或升級受管理的 pnpm 勾點（hook）。在開發設定檔中，相對的 `file:` 與 `link:` 覆寫會從取用端工作區解析，包含傳遞相依套件（transitive dependency）。已發佈的套件請使用 `omnitron sdk registry`，已提交的封存檔則請使用 `omnitron sdk vendored`。

本機套件組合（local bundle）會攜帶工作區套件與本機 `file:` 封存檔覆寫。它會向 pnpm 查詢實際生效的覆寫設定、驗證每個封存檔的套件名稱，並將其版本與 SHA-256 記錄於 `BUNDLE.json`。目標端會安裝完全相同的位元組內容。遺失的封存檔或位於來源工作區之外的封存檔會使建置失敗，而不會靜默地改選已發佈的套件。在套件組合完成前會再次驗證複本；於打包期間變更封存檔將導致建置失敗。封存檔內容、解析設定與鎖定檔（lockfile）也會納入應用程式建置快取的計算，包含同版本的替換作業。

直接相依套件與選用相依套件會使用與傳遞取用者相同的覆寫設定。登錄檔（registry）版本覆寫也會被保留。平台特定的二進位檔會在目標端安裝；macOS 的 `node_modules` 目錄樹絕不會被複製到 Linux。將相依套件發佈至 npm 後，請更新其版本與鎖定檔、移除其本機封存檔覆寫，並在部署前驗證全新安裝。

### 從登錄檔驗證相依套件 {#promoting-a-dependency-from-npm}

對於協調發佈的 Xec 或 Kysera 發行版本，請將每個確切版本與發佈者儲存的 SHA-512 進行比對。已接受的上傳、發佈標籤（distribution tag）以及可下載的 tarball 可能會在不同時間點變得可見。請從全新快取中依套件名稱與確切版本下載，以使用與安裝時相同的索引。如果在 npm 接受上傳後此讀取傳回 `ETARGET`，請保留原始收據，並在登錄檔索引更新後重試讀取。

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.10'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

將下載位元組的 SHA-512 與登錄檔完整性（registry integrity）及準備收據（preparation receipt）同時比對。待整批相符後，再一併更新清單與鎖定檔。任何最短發佈天數（minimum-release-age）例外設定都應限縮至確切且已驗證的套件版本。使用相同的 Node 可執行檔、pnpm 版本與目標環境，從兩個各自獨立的乾淨簽出（clean checkout）執行建置。比對執行時期、應用程式封存檔與靜態資產，然後針對目標執行時期測試產出封存檔的准入。線上運作中的發行版本註冊資料會繼續參照其原始摘要值。

### 追蹤遠端傳輸 {#following-a-remote-transfer}

在專案工作區中開啟 **部署（Deployments）**，或執行 `omnitron --json stack progress <project> [stack]`。每次遠端堆疊啟動都會為跨節點的佈建與傳遞指派一個操作 ID。展開 **傳輸詳細資訊（Transfer details）** 即可複製該 ID、時間戳記或所選發行版本。共用同一主機與應用程式名稱的兩個堆疊會有各自獨立的觀測紀錄。每個堆疊、節點與應用程式的最新報告都會保留在控制器記憶體中。較早版本的控制器可能會提供不含工作區身分的報告，Console 會將這類報告置於明確的控制選項後方。請使用 **稽核（Audit）** 檢視已記錄的啟動，並使用 **發行版本（Releases）** 檢視行程所載入產物的證據。

## 驗證已連結的來源簽出 {#validate-linked-source-checkouts}

開發中的應用程式可以共用相鄰的 Omnitron 簽出目錄。發行版本建置器會使用已釘選提交的乾淨複製（clean clone），重現該相對配置。應用程式工具可透過僅限 Node 的 `@omnitron-dev/omnitron/source-layout` 進入點使用相同的驗證機制：

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

規劃器會拒絕多個外部來源根目錄、非工作區目標，以及逸出隔離建置目錄的配置。工具也必須檢查已安裝的連結與套件清單確實存在。已發佈的相依套件不需要相鄰簽出配置。切勿以允許的連結數量上限取代此驗證：新增一個框架模組並不會改變配置是否具備可重現性。

## 驗證已部署的系統 {#verify-the-deployed-system}

證明（attestation）記錄了探測器在指定堆疊上對某個發行版本量測到的結果。
僅憑建置成功並無法確認已部署的應用程式正常運作。

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` 會在堆疊的節點上暫存該發行版本自帶的探測器，並在其部署租約下執行。專案會提供其探測器實作。背景服務會記錄結果以及探測器來源的出處。

若要改為提交已收集的結果：

```bash
omnitron release attest <release-id> --stack test --from result.json
```

請擇一使用輸入模式：`--on-node` 或 `--from`。背景服務會根據部署歷史檢查證明的新鮮度。已記錄的探測失敗仍為失敗；儲存該結果並不會將其轉變為通過的閘門。

## 在機器之間搬移發行版本 {#move-a-release-between-machines}

在背景服務組態中設定 `releaseStore`，並將其憑證保存在保存庫（vault）中。傳輸指令會使用成品儲存庫（artifact store）：

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

拉取（pull）操作會在將接收到的發行版本設為本機可用之前先進行檢查。`--root <dir>` 會變更本機發行版本根目錄。當發現儲存庫損毀時，`push --repair` 會重寫物件；這是一項明確的修復操作。

### 建置節點上的私有 S3 {#private-s3-on-a-build-node}

單一 S3 儲存貯體（bucket）可同時服務位於不同機器上的建置器。當建置器能直接連線時，請使用其 HTTPS 端點。對於繫結至回送介面（loopback）的 MinIO 服務，請為儲存主機上的建置器設定其本機端點。在其他建置器上，則在背景服務組態中新增通往同一儲存貯體的 SSH 路由。Omnitron 會使用 Xec 為每次傳輸開啟私有轉送通訊端。CLI、建置作業與 Console 皆使用相同的組態。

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

SSH 服務帳號僅需具備轉送至所宣告數值型回送位址與連接埠的本機轉送權限。請將其金鑰限制為僅能存取該目的地，並保持停用 shell 工作階段、代理程式轉送、PTY 與遠端轉送。加密的私鑰可在 `ssh.passphrase` 中指定保存庫項目名稱。在啟用路由前，請透過節點註冊或其他受信任的管道驗證 SSH 伺服器指紋。S3 金鑰會獨立控制存取權限：請將寫入者的權限範圍限定於所屬專案的物件，並僅授予讀取者擷取已驗證發行版本所需的存取權限。

執行 `omnitron release preflight` 或開啟 **Releases → Build a release**，即可檢視已設定的目的地。此檢查只會讀取組態；請透過發布一個經過檢查的發行版本、在另一台主機上將其拉取下來，並比對索引的 SHA-256 來確認實際傳遞是否成功。已關閉的 SSH 路由會中止傳輸；重複執行該操作則會檢查 S3 索引。除非已設定路由，否則不同機器上的回送端點指向的是各自獨立的服務。在引入選用的 SSH 組態或將格式 2 索引寫入共用儲存貯體之前，請先升級所有參與的用戶端。

針對共用儲存庫，請為每個專案的前綴核發獨立的寫入者憑證，並為其取用者核發唯讀憑證。授予寫入者對其專案物件執行條件式 PUT 與 GET 的權限，並將管理身分保留在儲存主機上。在指派正式運作設定檔之前，先使用合成的發行版本驗證存取權限：讀取者必須無法寫入、建置器必須無法寫入其他專案的前綴，且對已知索引進行匿名 GET 也必須失敗。在每台參與主機完成拉取後，以及傳輸中斷後，皆應比對實際的索引摘要與封存檔位元組。

僅供轉送的 OpenSSH 帳號可使用 `AuthenticationMethods publickey`、`AllowTcpForwarding local`、`PermitOpen 127.0.0.1:<s3-port>` 與 `MaxSessions 0`。請為此帳號停用 Unix-socket 與反向轉送、代理程式轉送、X11 以及 PTY 配置。為每個節點核發獨立的金鑰，並讓已授權的公鑰可供該帳號讀取。確認實際生效的 `sshd -T -C` 原則，並測試一個允許與一個遭拒的目的地。請將 SSH 憑證與 S3 憑證分別保存在各自的節點保存庫中。

請同時檢查 S3 伺服器的安全性支援狀態及其對條件式寫入的相容性。在廠商安全公告所記錄的條件下，2025 年 9 月已封存的 MinIO Community 映像檔會接受偽造的未簽章尾端（unsigned-trailer）寫入。隔離的儲存貯體與私有網路並不會驗證請求簽章。[MinIO 安全公告](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## 保留可復原的成品 {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

若未加上 `--yes`，prune 只會回報將移除哪些項目。實際執行的清理會保護最新部署紀錄所指名的發行版本。若無法取得該歷史紀錄，或已記錄的發行版本沒有身分識別，一般套用的清理操作將會拒絕執行。此項保護並不證明目前的處理程序身分；在刪除之前，請明確保留復原成品並調查頻外（out-of-band）部署。

保留成品只是復原的一部分。舊版應用程式仍必須與目前的結構描述（schema）相容。請參閱[正式環境準備](../deployment/production-readiness.md)。

## 專案工具整合 {#project-tool-integration}

應用程式專用的探測器與帳號工具屬於應用程式儲存庫。Omnitron 則提供節點傳輸、部署協調以及容器位址。

容器環境會使用 `<PROJECT>_PG_CONTAINER`、`<PROJECT>_REDIS_CONTAINER` 與 `<PROJECT>_GATEWAY_CONTAINER`。命名空間取自已註冊的專案名稱，轉為大寫並將標點符號替換為底線。其值會使用堆疊實際的容器前綴。因此，名為 `sample` 的專案即使其容器使用自訂前綴，仍會收到 `SAMPLE_PG_CONTAINER`。

這項契約讓私有應用程式能繼續作為整合測試平台，而無需將其身分納入框架的一部分。

維運端的 TypeScript 工具可從 `@omnitron-dev/omnitron/operations` 匯入 `createDaemonClient`、`ExecutionService`、`RemoteDeployer`、`buildBundle`、`archiveBundle` 與 `StackInfrastructureManager`。這是伺服器／CLI 進入點：請勿將其打包進瀏覽器套件中，並讓背景服務將傳輸憑證保留在其保存庫內。一般 CLI 與 Console 的 Pipeline 仍是執行與追蹤部署的介面。

### 驗證部署收據 {#deployment-target}

Pipeline 在暫存建置後可能會回報成功完成。若要判斷它是否也啟用了預期的應用程式，請分別檢查已儲存的目標與執行收據。`@omnitron-dev/omnitron/deployment-target` 中的輔助函式可回答三個問題。

| 問題 | 檢查項目 |
| --- | --- |
| 這是否為預期的路由？ | `registeredDeploymentTarget` 會從單一無條件、無重試且無相依性的 Xec 步驟讀取 `OMNITRON_DEPLOYMENT_TARGET`。該目標會繫結專案、堆疊、節點 ID、維運者提交（commit）、修訂版與成品摘要。節點必須與該步驟相符。 |
| 這是否為經過審查的請求？ | `matchesDeploymentRequest` 會比對執行與 Pipeline ID、預期的定義修訂版、目標以及選用的審查摘要。參數化執行不符合資格。 |
| 它是否已回報啟用？ | `deploymentConfirmed` 要求該次執行與單一 Xec 步驟皆成功、結束代碼為零，且最後一行 JSON 僅包含 `status: "confirmed"` 與相符的 `deployment`。 |

請對限定範圍探索（scoped discovery）的前兩項結果使用 `checkedDeploymentCatalog`。它會拒絕來自忽略該範圍之舊版控制器的無關資料列。已儲存的路由不賦予任何授權。如需目前的處理程序狀態，請參閱[執行中的發行版本](#understand-what-is-built-and-what-is-running)。

## 指令參考 {#command-reference}

| 指令 | 用途 |
| --- | --- |
| `omnitron release build <project>` | 建置已釘選的專案與執行時期提交 |
| `omnitron release list` | 列出控制器成品與已記錄的部署歷史 |
| `omnitron release status <project>` | 觀察堆疊配置、處理程序狀態與獨立的部署歷史 |
| `omnitron release show <id>` | 檢查提交、閘門與成品 |
| `omnitron release attest <id>` | 為堆疊記錄探測結果 |
| `omnitron release push <id>` | 上傳至已設定的成品儲存庫 |
| `omnitron release pull <id>` | 擷取並驗證已儲存的發行版本 |
| `omnitron release prune` | 預覽或套用保留原則 |

對任一指令使用 `--help` 即可查看其完整選項集。

## 在不損及執行中版本的情況下進行準備 {#prepare-without-damaging-the-running-release}

遠端應用程式安裝會使用以套件版本與構件摘要識別的獨立目錄。重新安裝某個套件版本並不會清除目前正在執行的目錄。若傳輸、封存檔驗證或目標檢查失敗，現有的應用程式檔案會維持原封不動。已檢查的版本在送達時絕不會即時安裝套件。明確的舊版開發套件包路徑具有獨立的安裝與引擎檢查；它不是被拒絕之已檢查版本的後備方案。

安裝收據會記錄未經變更的應用程式 SDK 與酬載、生產者與消費者身分識別、確切的執行目標以及實體擁有者繫結。即使 SDK 位元組相符，系統也會拒絕重複使用其他擁有者的收據。準備階段不會評估應用程式模組。已安裝的項目必須先通過收據檢查，才能進行啟動引導內省或指令碼執行；遺失或遭修改的收據無法在無聲無息中將其轉變為開發應用程式。

針對每個節點，所有選定的構件都必須成功完成安裝與遷移，才能發佈新的開機定義。只要其中一項準備作業失敗，該節點上的任何候選版本都不會被啟用。先前已成功的遷移可能已經提交：這並非跨應用程式資料庫的異動交易。請務必採用向後相容的結構描述變更以及經過驗證的資料庫備份。

發佈作業會保留選定部署以外的應用程式定義，在保留掛鉤的同時更新明確主機升級合約的版本路徑，並透過原子性檔案取代來寫入私密開機檔案。節點上的私密註冊快照支援在發佈或註冊失敗後還原先前的組態。多檔案發佈可能會中途遭到中斷；主機升級前置檢查會拒絕不一致的組態。組態還原本身並不能證明執行中的處理程序已回滾；請檢查應用程式健康狀態與部署結果。

### 領先執行中簽出版本的建置 {#published-source}

假設某個乾淨的已註冊簽出需要停留在修訂版 A，而其發佈分支已準備好採用修訂版 B。針對單次 `xec update stack-auto` 操作，請在獨立的私密原則中於 `builder` 下放置一個 `publishedSource` 物件。它固定接受三個欄位。

| 欄位 | 必要證據 |
| --- | --- |
| `localCommit` | A 的完整 SHA。已簽出的分支、其本地分支參照與 HEAD 必須一致。 |
| `commit` | B 的完整 SHA，須為衍生自 A 的不同提交。本地遠端追蹤參照與遠端所公告的分支都必須指向 B。 |
| `remoteSha256` | 核准之擷取 URL 的小寫 SHA-256，結尾不得有換行字元。該遠端必須僅有一個擷取 URL 與一個完全相同的推送 URL。 |

簽發者會從已驗證的追蹤參照建置乾淨的快照，讓已註冊的簽出及其相依套件維持原狀。在派送前若任一修訂版或遠端發生變更，將會阻擋此更新。在審閱、準備、啟用以及遺失回覆後的對帳階段，請持續使用相同的原則。後續的分支變更無法告訴您已派送的操作是否已經執行。在做出其他決定之前，請先檢查其收據。

此模式與 `--watch` 互斥。省略 `publishedSource` 即可跟隨本地分支。針對後端交接，請另外驗證任何[歷史掛載收據](./backend-handoff.md#historical-mounts)。

### 選擇性測試、簽發者建置與離線套件包 {#selective-tests-and-issuer-builds}

- **選擇性測試預覽與執行：** 在啟動建置之前，於固定修訂版預覽該次建置將執行的測試關卡：
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  （傳入回傳的 `--test-scope <digest>` 會將建置繫結至該確切選取範圍；請注意，若缺乏 `--test-base` 歷史紀錄的淺層複製無法證明受影響的集合）。實作選擇性關卡的專案會公開 `scripts/gates.mjs --only=...`。匯入生產者構件的堆疊也可以在 `StackReleaseRequirements` 中強制要求 `release.requiredProducerGates`。
- **簽發者建置與離線登錄檔套件包：** 透過 `omnitron release build ... --issuer <node-id> --run-id <uuid>` 將版本建置委派給已註冊的簽發者節點（或使用 `omnitron release plan-build ... --capture-for --workflow --issuer ...` 檢視建置計畫）。針對無法存取即時登錄檔的 Linux x64 簽發者建置，請透過 `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` 提供經過驗證的離線鏡像。
- **離線網頁子樹與原生 `sourceStamp` 驗證：**
  `inspectReleaseArtifact` 會同時驗證靜態網頁建置的 `subtree: { directory, manifestSha256, artifactSha256 }`，以及原生構件的 `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`（`outputsSha256`）。
- **內嵌 SDK 採用與回滾準備：** 使用 `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` 將乾淨的 Omnitron 修訂版內嵌進來，並透過 `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` 採用。在將消費者堆疊切換至新的登錄檔 SDK 版本之前，請先使用 `omnitron sdk registry --prepare <candidate> --previous <checkout> --check` 準備其回滾快照。

### 不可變靜態資產集區 {#immutable-static-asset-pools}

為了防止使用者在跨前端部署期間因持續開啟分頁而遭遇 `ChunkLoadError`，請將先前的雜湊資產保留在主機位於 `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` 的不可變資產集區中：

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json
```

每個請求都會宣告 `(project, stack, app)` 擁有者以及完整目錄的 SHA-256 資訊清單。發佈作業會拒絕位元組不同的 URL 衝突，記錄持久的待處理資訊清單以供當機復原，並針對不存在的資產回傳帶有 `Cache-Control: no-store` 的真正 `404` 回應（絕不回傳 SPA HTML 後備頁面）。伺服器端部署指令碼可以使用來自 `@omnitron-dev/omnitron/operations` 的 `RemoteDeployer.carryPreviousBuildForward`（擁有者範圍）、`immutableAssetsRoot(owner)` 與 `publishLocalAssets`。

### 在舊網站服務流量時暫存閘道 {#prepare-gateway}

對於直接閘道，請在**第一次**檔案傳遞期間請求暫存。從已建置並帶有經審閱應用程式原則的控制器簽出執行時，請在準備階段暫停，以便在切換前檢查結果。

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

準備階段會在原始網站持續保持上線的同時驗證候選目錄樹。既有的準備作業會保留其原始輸入。在啟用時，`preserve` 轉換會檢查執行中的基礎設施以及已審閱的來源與目標目錄樹。回退作業也會檢查選定的世代。

如果該版本變更了一個既有的 OpenResty 模組，則對等兩端都必須支援 `--stage-gateway-lua`。請在第一次準備時將其與 `--stage-direct-gateway` 一併納入。在掛載的目錄樹中，僅允許變更一個權限模式為 `0644` 的一般 `lua/<name>.lua` 檔案。該目錄必須在同一個閘道容器中維持唯讀掛載。

在保留停止期間，接收端會驗證掛載的位元組、測試組態，並在驗證通過後允許一次重新載入。它必須在同一個主處理程序下觀察到穩定的替換工作處理程序。如果遺失回覆或工作處理程序發生飄移，請保留兩個建置版本、停止紀錄與接收端日誌。在執行其他動作前先對該操作進行對帳。切勿重複進行重新載入。

如果直接閘道上傳在發佈前遭到拒絕，接收端 CLI 會以 `GATEWAY_UPLOAD_REFUSED` 結束並保留接收端日誌，同時不修改線上選擇器或執行中的應用程式。控制器與接收端 CLI 皆可審閱單次僅限靜態內容的重試：

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

在審閱與重試時請省略 `--stage-direct-gateway` 與 `--stage-gateway-lua`；Xec 會從準備日誌中還原原始的暫存輸入。審閱作業會驗證原始請求、接收端上兩個已安裝的應用程式目錄樹、線上選擇器以及拒絕證據（協定 1 會檢查單一未經更動且符合封存檔大小與 SHA-256 的被拒上傳；協定 2 會驗證具型別的拒絕封緘）。重試只會暫存靜態目錄樹，不會重新安裝應用程式、切換選擇器或重新載入閘道。

對於保留了容器的本地工作目錄樹堆疊，請參閱 [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway)，以依據 Git 提交與即時掛載檔案來審閱並證明單一本地 `lua/*.lua` 變更。在沒有作用中基礎設施監視器的已停用本地堆疊冷開機後，請先使用 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` 審閱保留的容器（這會標記 `coldGateway: true` 並需要明確的 `--review <digest>` 來記錄 `retainedGatewaySha256`），接著執行 `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`。確認冷閘道會讓應用程式保持停止狀態（`savedStart: null`、`launch: "separate-review-required"`），且不會授權啟動、SDK 更新、備份或資料庫遷移。

`omnitron fleet publish-assets` 會獨立保留不可變的公開資產。請選擇一個節點 ID 或 `--local`，並搭配 `--request` 提供擁有者與已固定的來源清單。收據會回報新增與重複使用的檔案。這能確保瀏覽器在切換期間仍能存取舊的雜湊區塊。

此部署協定會使用以已註冊服務帳戶執行的隱藏接收端指令，搭配私密 `0600` 封存檔描述子（`O_CREAT|O_EXCL|O_NOFOLLOW`，上限 512 MiB）以及發佈前的描述子身分檢查：`omnitron fleet verify-published` 用於驗證兩個已安裝的應用程式目錄樹與擁有者證據、`omnitron fleet probe-static` 用於檢查服務帳戶與私密鎖定目錄、`omnitron fleet receive-static` 用於透過 stdin 串流並驗證封存檔、`omnitron fleet review-static` 用於唯讀檢查拒絕證據、`omnitron fleet select-static` 用於檢查或切換直接選擇器，而 `omnitron fleet gateway-operation` 則用於處理已核准的發佈。請執行經審閱的部署工作流程，而非手動呼叫這些背景程式。請參閱[主機升級指南](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/HOST-UPGRADES.md)。

針對需要暫存相容之同 SDK 回退版本（`xec recovery-handlers`）、驗證歷史登錄檔遷移程式（`reviewRegistryCliRelease`）以及協調已註冊 PostgreSQL 資料擁有者（`xec migrate-release`）的加法式 PostgreSQL 遷移，請參閱[經審閱的加法式 PostgreSQL 遷移](./migrations.md#reviewed-additive-postgres-migrations)。

### 驗證下一次背景服務啟動 {#verify-daemon-startup}

在進行受控的背景服務升級之前，Omnitron 會將目前提供服務的清單與全新背景服務將會從磁碟載入的組態進行比對。若缺少應用程式或存在過時的版本路徑，前置檢查會在停止背景服務前失敗。分支啟動之背景服務的實際 Node 可執行檔會被擷取並重複用於受控重新啟動，而不會變更主機的全域 Node 連結。Systemd 升級會保留已擷取單元的執行時期繫結。還原後必須通過應用程式專屬的健康檢查。

尚未安裝執行時期的新節點會預設使用 Node 22.23.4。既有的執行時期不會因部署而遭到全域替換。在升級同時執行其他軟體的主機時，請檢查應用程式的引擎相容性，並使用明確限定範圍的執行時期或監督程式組態。
