---
id: "zh-tw/omnitron/releases"
slug: "/zh-tw/docs/omnitron/releases"
title: "發行與驗證"
description: "從鎖定的專案與執行時期提交進行建置、驗證產物、在堆疊上進行認證，並保留復原路徑。"
locale: "zh-tw"
canonicalId: "omnitron/releases"
canonicalSha256: "a23cd19decdfe9c2"
---

# 發行與驗證 {#releases-and-verification}

`omnitron release` 將建置產物與部署產物分離。每個發行版本都會記錄用於建置應用程式的**專案提交**與 **Omnitron 提交**。建置會在乾淨的複製環境中執行，並儲存其閘門、產物與資訊清單。

## 本機 SDK 開發與登錄檔部署 {#local-sdk-development-and-registry-deployments}

[為您的工作區設定登錄檔](../getting-started/package-registry.md#project)。為建置執行器提供獨立的讀取者權限。在建立發行版本之前，請先驗證鎖定版本是否可用。

請將確切的平台版本提交至您的 pnpm catalog 與產生的登錄檔鎖定檔中。在具備本機框架簽出的情況下，`omnitron sdk init` 會為取用端儲存庫準備一個小型的 pnpm 掛鉤。請提交該掛鉤及其更新後的鎖定檔。在切換已安裝的相依性之前，請先停止工作樹應用程式。從取用端工作區執行：

```sh
omnitron sdk dev /work/framework --stack dev
```

此指令會建置所選的套件，並驗證它們在工作區匯入端之間的實體解析結果。位於 `.omnitron/dev-sdk` 下的私人設定檔會將本機覆寫與 pnpm 鎖定檔提供給一般安裝、測試指令與 IDE。編輯平台程式碼時，請讓此指令持續執行。它會監看原始碼變更、等待建置成功，接著重新整理指定本機堆疊中已啟用監看原則的受影響線上應用程式。Vite 前端可透過其標準 HMR 路徑提供所選套件的已建置模組。若要自行掌控應用程式的重新載入，請省略 `--stack`。使用 `--no-watch` 可單獨安裝該設定檔。使用 `omnitron sdk dev --stack dev` 即可恢復執行。已儲存的選取項目會持續保留，但監看器屬於前景處理程序：當該指令結束時，監看器也會停止。

變更選取項目時，系統會先將目前的相依性安裝與建置輸出保留在 `OMNITRON_DEV_CACHE` 中。這份復原複本與應用程式資料庫備份彼此獨立：它能讓 `sdk recover` 在不需重新建置或重新解析相依性的情況下，精確還原先前的 SDK 位元組。請將快取置於具備足夠空間（可容納所回報保留位元組數）的開發磁碟區上。當選取項目已處於啟用狀態時，明確的單次重建或經審查的啟動也會保留復原複本。不過，Turbo 快取命中仍可能會取代輸出目錄中的檔案。

自 Omnitron 0.4.13 起，每一行 SDK 進度訊息都會指出下一個階段，並列出已完成階段的耗時與總經過時間。盤點階段會計算所選檔案的大小；保留階段會複製檔案並檢查複本；驗證階段會重新檢查原始檔案並儲存復原證明。所回報的 MiB 數值涵蓋相依性與產生的輸出檔案。

檔案讀取、輸入檢查與獨立複製作業皆以受限的並行度執行。該證明會依決定性順序記錄內容、權限模式與符號連結。若複製失敗，系統會等所有運作中的寫入器完成後，才移除私人的暫存目錄。若存在外部編輯或無法確認所有權的中斷寫入，復原作業將會拒絕執行。進行復原前請先停止來源取用端；逾時並不足以證明舊的寫入器已經停止。

對於刻意停止的工作樹堆疊，請先確認其上次停止時有保留基礎設施。針對該已停止狀態取得新的啟動審查，接著將其摘要提供給 SDK 監看器：

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

監看器會建置 SDK 並針對該次停止請求一次啟動。首批確認的應用程式世代會建立 SDK 收據。若回覆遺失，請在重試前先檢查回報的狀態。自行管理 HMR 的應用程式（`watch: false`）會分開回報。加上 `--no-watch` 即可執行單次經審查的啟動。

`omnitron --json sdk status` 會回報目前啟用的來源與已驗證的匯入數量。加上 `--stack dev` 可將現有收據與擁有者目前的世代進行比對檢查。停止使用開發版 SDK 的應用程式後，請選擇符合專案鎖定檔中散佈方式的指令。

| 專案散佈方式 | 從開發模式切回 | 驗證項目 |
| --- | --- | --- |
| npm 套件 | `omnitron sdk registry` | 已安裝版本與 SHA-512 符合凍結的登錄檔鎖定檔。 |
| 已提交的 SDK 封存檔 | `omnitron sdk vendored` | 封存檔 Git blob、鎖定檔雜湊、已安裝套件檔案與遞移框架相依性皆相符。 |

在根套件資訊清單中將 `omnitron.release.frameworkInput` 設為 `"registry"` 或 `"vendored"`，即可要求發行建置必須使用該輸入來源。針對 vendored 發行版本，請透過 `--omni-commit` 提供完整的框架修訂版本，並提供用於重現的來源儲存庫。建置器會在安裝專案之前先檢查封存檔。如果散佈方式切換遭到中斷，請使用 `omnitron sdk recover`。

## 重建產物 {#rebuilding-an-artifact}

指定目標的建置作業會解析與守護行程相同的堆疊名稱。它會從乾淨簽出中的已註冊目錄讀取 `omnitron.stacks.json`，接著套用生態系檔案中的宣告；若發生名稱衝突，則以生態系檔案為優先。產物選取、資料庫遷移程式與閘道器靜態檔案都會使用這份解析後的對應表。無效的堆疊檔案會中止建置。

請註冊包含生態系設定的目錄。建置器會在所選提交處複製整個儲存庫，並從其已註冊路徑讀取此設定。從該處起，它會向上尋找直到儲存庫根目錄為止最接近的已提交 `pnpm-lock.yaml`。該鎖定檔所在的目錄負責相依性安裝、工作區建置與閘門執行。巢狀設定可以共用單體儲存庫的鎖定檔。資訊清單會將其相對路徑記錄於 `project.directory`。

請將 `@omnitron-dev/titan` 宣告為每個啟動應用程式的執行時期相依性。在封裝期間，建置器會在已安裝的應用程式相依圖中解析其公開進入點。若僅由上層工作區提供 Titan 相依性，此檢查會在寫入封存檔之前失敗。

請使用乾淨的專案提交與框架提交，搭配已簽入的鎖定檔及其鎖定的套件管理器進行建置。乾淨框架套件中的建置時間戳記即為提交時間；發行紀錄則會記錄建置實際執行的時間。不含 Git 中繼資料的原始碼匯出可提供以整數 Unix 秒數表示的 `SOURCE_DATE_EPOCH` 作為建置戳記。CI 會比較兩個獨立編譯與封裝的封存檔之 SHA-256，並驗證變更檔案內容或可執行權限時雜湊值會隨之改變。

相同的封存檔雜湊值僅代表交付的位元組一致。這本身並不能識別正在執行的處理程序，也無法證明為 macOS 建置的原生相依性能在 Linux 上執行。檢查堆疊時，請搭配使用啟動收據與目標環境的執行時期。

### 選擇建置儲存空間 {#choose-build-storage}

原生建置器、發行目錄、產物檢查與清理作業皆共用相同的 `OMNITRON_RELEASES_DIR`。若未設定此變數，發行版本會存放在 `$OMNITRON_HOME/releases`（預設為 `~/.omnitron/releases`）。請在控制器與 CLI 的環境中同時設定此變數，將原始碼簽出、已安裝的建置相依性、日誌與產物置於專用磁碟上。

請先在已掛載的建置磁碟上建立目錄。例如：

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

發行目錄必須是絕對路徑且已事先存在。磁碟無法使用會導致操作失敗；Omnitron 不會建立替代掛載路徑，也不會退回使用系統磁碟。暫存建置輸出會使用作業系統暫存根目錄（macOS/Linux 為 `TMPDIR`，Windows 為 `TEMP`/`TMP`）下的唯一私人目錄。每個子處理程序都會收到該私人目錄；正常完成、失敗與取消時皆會將其移除。建置處理程序若遭強制中斷，可能會遺留暫存資料。當測試會建立 Unix socket 時，請保持暫存根目錄路徑簡短。`--keep-source` 會保留原始碼簽出，但不會保留暫存檔案。

儲存位置的選擇屬於主機層級的設定。每次建置的環境變數覆寫無法變更這些路徑。變更目錄並不會遷移現有的發行目錄：請保留其產物與註冊資訊，並與進行中的建置及部署作業協調任何搬遷事宜。正在執行的控制器必須透過其正常的經審查啟用流程來接收相同的設定。

### 驗證獨立工作複本 {#qualify-a-separate-working-copy}

在每個簽出環境中，請使用專案鎖定的 Node 目標版本與 pnpm 版本來安裝相依性。保持設定 `verifyDepsBeforeRun: error`。將整個 `node_modules` 符號連結至另一個簽出的目錄，會連帶重複使用該簽出的工作區狀態與連結；僅有相符的鎖定檔並不能使其成為目前簽出的安裝環境。請改為共用套件管理器的[內容定址存放區](https://pnpm.io/symlinked-node-modules-structure)。在全新的簽出環境中，請依正常流程執行專案宣告的檢查：

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

當存放區已包含所有必要套件時，請使用 `--offline` 進行安裝。缺少任何套件皆視為必要條件未滿足。請維持鎖定檔、封存檔完整性檢查以及允許的建置指令碼設定完整無缺。直接執行底層測試二進位檔有助於診斷失敗原因，但不能作為一般套件管理器進入點已通過的證明。原生相依性必須符合所選的 Node、作業系統與架構。

工作複本檢查僅涵蓋該次執行時存在於該處的檔案。若要製作發行版本，請先提交預期的原始碼並使用現有的建置器。建置器會建立全新的複製環境、從凍結的鎖定檔進行安裝，並記錄已宣告的閘門與產物。針對 vendored 框架封存檔，請提供其完整的原始碼修訂版本以及包含該修訂版本的本機儲存庫；建置器會重現並驗證其位元組。重現作業會在停用 Turbo 快取讀取的情況下執行框架所宣告的 `pnpm run build`（包含任何輔助的產生與宣告步驟），而不會以部分任務清單替代。在執行應用程式安裝或閘門之前，建置結果必須與每個已提交封存檔的 SHA-512 完全相符。本機 Git 儲存庫即為受支援的來源，無須進行推送。

目前的 SDK 套件建置作業會從工作區鎖定檔解析編譯器。若是歷史版本的 SDK，請將該修訂版本所需的建置工具保留在隔離建置器的 `PATH` 中。若其建置指令碼會呼叫 `npx`，請務必包含隨附於鎖定 Node.js 發行版中的 npm CLI。在驗證完整發行版本之前，請先在相同的映像檔中，使用相同的 `PATH` 與網路原則執行該套件宣告的建置作業。完整建置的收據會標示所產生的產物。

隔離的控制器目錄能讓驗證用的註冊資訊與輸出遠離正在執行之控制器的登錄檔。請為該次嘗試建立一個全新目錄、保持其守護行程處於停止狀態，並對這兩個指令使用相同的目錄：

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

請註冊包含 `omnitron.config.ts` 的目錄，該目錄可位於單體儲存庫的巢狀結構中。請透過工作區 `package.json` 中的 `omnitron.release.gates` 或其現有的 `scripts/gates.mjs` 來宣告閘門，切勿同時使用兩者。若兩者皆未設定，資訊清單會記錄為 `not-run`；產物本身並不能作為測試已通過的證據。`OMNITRON_HOME` 僅會隔離控制器狀態，不會隔離測試資料庫、應用程式連接埠或外部服務。請為專案的檢查作業另外設定這些項目。

### 保留套件管理員解析語意 {#keep-package-manager-resolution-semantics}

經過檢查的發行版本會保留從其鎖定檔案（frozen lockfile）安裝的正式環境依賴圖。建置重用機制會對有效的 pnpm override 規則、其排序以及本機 override 封存檔內容計算雜湊。因此，具版本限定的檔案、別名、特定父層選擇器與依賴移除設定都會參與同一個建置識別，而不會被轉換為其他套件管理員的規則。變更同一路徑下的封存檔位元組會使重用失效；在其他暫存路徑進行相同的簽出（checkout）則不會。本機 override 封存檔必須留在所選的工作區內，並保留其經過驗證的位元組。

可透過 npm 安裝的原始碼套件組合（source bundle）則是另一種輸出格式，其支援的 override 形式較為受限。特別是 pnpm 的 `parent>child` 僅針對直接子項，而 npm 的巢狀 override 則會影響更深層的後代套件。Omnitron 會直接拒絕不支援的轉換，而非擴大其影響範圍。具版本限定的本機封存檔同樣需要經過檢查的發行版本路徑：

```bash
omnitron release build <project>
```

此操作會針對所選目標封裝經過驗證的已安裝依賴圖，並不會放寬原始碼、鎖定檔案、封存檔或執行時期的准入檢查。請參閱原生的 [pnpm override 語意](https://pnpm.io/settings/dependency-resolution#overrides)與 [npm 套件組合 override 語意](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)。

### 將儲存庫識別與憑證分開 {#keep-repository-identity-separate-from-credentials}

儲存庫位址會成為 CLI、Console 及匯出資訊清單中的公開建置來源資訊（provenance）。請使用 Git 憑證輔助程式（credential helper）或 SSH 代理程式進行身分驗證。發行建置在複製（clone）或記錄位址之前，會先拒絕包含 HTTP 使用者資訊、密碼、查詢參數或片段（fragment）的遠端 URL。一般的 SSH 使用者名稱與本機儲存庫路徑仍受支援。

既有的不安全或格式錯誤的資訊清單會回報為**無效的資訊清單（invalid manifest）**，並附上安全的拒絕原因；它不會被顯示為未完成的建置。目錄（catalog）會扣留其原始中繼資料，包括內嵌的生產端（producer）資訊清單。准入檢查會驗證相同的識別資訊，而不會變更其固定的位元組。請還原經過驗證的原始資訊清單，或使用不含憑證的遠端位址建立新的發行版本；編輯已選取的資訊清單會使其摘要（digest）失效。

### 獨立的專案操作 {#independent-project-operations}

專案團隊可從 CLI 或 Console 中的**發行版本 → 建置（Releases → Build）**提交控制器建置。兩者都會提交至相同的 Netron 服務。傳回的工作 ID 會在各個用戶端之間識別該作業。即使關閉用戶端，該作業仍會繼續由控制器監管。

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

執行 `omnitron --json release preflight` 可檢查已安裝的工具、建置插槽（build slot）與發布支援狀態。Console 的建置對話框會讀取相同的能力資訊，並相容於僅支援單一獨占建置器的舊版控制器。不同專案可以同時進行建置。重複提交會遭拒絕並傳回既有的工作 ID，您可使用該 ID 追蹤或取消作業。控制器預設最多同時啟動兩個建置，或在單核心 CPU 的建置器上啟動一個。請在執行個體組態中設定 `releaseBuildConcurrency`，以配合 CPU、記憶體、磁碟及測試服務的容量。其餘專案將依提交順序排隊等候。取消佇列中的作業會在安裝或執行前將其移除。每個執行中的作業都擁有獨立的原始碼目錄、記錄檔、行程群組與取消訊號。

佇列中與執行中的作業會顯示於專案的**發行版本（Releases）**檢視畫面中。全域工作區則會顯示跨專案的活躍作業。操作人員（Operator）可以取消單一作業，檢視者（Viewer）則可檢查其進度。環境變數覆寫需要管理員權限。作業歷史記錄會保留環境變數名稱並省略其值。控制器重新啟動後，最終的資訊清單會還原執行結果。未完成的作業會被標記為已中斷並可供檢查。若要重試，請重新提交新的作業。

#### 部署符合資格的發行版本 {#deploy-a-qualified-release}

請在與執行目標相符的機器上進行建置，包括 Node 執行檔、ABI 與 libc。前景的 `release build` 進入點支援在沒有運作中控制器的隔離 CI 建置器上執行。已設定的共用 S3 相容發行存放區負責在建置器與控制器之間傳遞符合資格的發行版本。索引會在所有位元組送達後才發布。目前的寫入端會依 SHA-256 定址每個酬載（payload），並使用條件式 S3 PUT 提交格式 2（format 2）索引。在相同 ID 下擁有不同建置的並行發布者無法覆寫勝出的酬載。同一建置的並行量測結果則會與目前索引合併。讀取端在安裝發行版本之前，會驗證每個酬載與資訊清單。

在啟用格式 2 寫入之前，請先升級負責向共用存放區發布或拉取的控制器。目前的讀取端也接受格式 1。未變更的舊版索引會維持格式 1；更新其內容或執行修復操作則會發布經過驗證的格式 2 快照。已安裝的應用程式會繼續使用其本機選取項目。S3 端點必須支援條件式 PUT 與強 ETag。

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

當控制器宣告已設定的目標位置時，**發行版本 → 建置發行版本（Releases → Build a release）**會提供**將已驗證的建置發布至共用存放區（Publish verified build to shared store）**選項。兩個用戶端都會提交相同的作業。發布會在所有閘門通過且請求的成品（artifact）建置完成後開始。最終收據會包含索引的 SHA-256。如果控制器遺失了回應，請檢查該作業並使用 `release push <id>` 核對並完成已建置的項目。隔離的建置器仍可執行前景建置，並從已設定的機器上透過 `release push` 發布其經過檢查的目錄。

**發行版本 → 部署（Releases → Deploy）**與堆疊的發行版本對話框接受從目錄選取或指定確切的發行版本 ID。初始檢查為唯讀操作。**擷取並驗證（Fetch and verify）**會將遺失的發行版本傳輸至控制器目錄，並重複執行目標准入檢查。準備階段同時也會為本機堆疊暫存已安裝的封存檔。在不同堆疊上請求同一個遺失發行版本的操作人員會共用該次下載。未完成的本機目錄會完整保留以供調查。明確執行 `stack start --release` 時可自行從已設定的存放區擷取發行版本；自動恢復則會使用已安裝的選取項目。

在啟動期間，互動式 CLI 與 Console 會顯示所選專案、堆疊與發行版本的節點及應用程式即時觀測狀態變化。對話框可在執行繼續進行時開啟該堆疊。傳輸完成或進度摘要無法取得並不代表啟動已完成。部署完成後，請檢查啟動收據與應用程式的就緒狀態。回復（rollback）會透過相同的准入與啟動操作使用前一個已驗證的發行版本。當資料庫遷移變更了保存的資料時，請檢查資料庫相容性並保留該堆疊專屬的復原點。

建置插槽與部署租約（deployment lease）保護的是不同的資源。在互不重疊的節點上，各專案會獨立部署。不可變部署在共用節點上最多會等待五分鐘，以待已識別的寫入端完成作業。可在堆疊宣告中將 `settings.deploymentLeaseWaitSeconds` 設定為 0 到 1800；設為 0 會在發生資源爭用時立即回報。`stack progress` 與 Console 部署檢視畫面會顯示被佔用的節點及持有該租約的堆疊。等待期間會釋放其他已取得的節點。在爭用結束後、執行第一次變更之前，會先進行一次新的准入檢查。未解決的遠端命令則需要人工檢查。若要為不可變部署取得租約，所有目標節點都必須處於可連線狀態。

控制平面設計說明了共用主機的所有權邊界與故障情境。[多專案部署稽核與設計](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### 檢查遷移來源資訊 {#inspect-migration-provenance}

應用程式成品會在 `artifacts[].packageSource` 中記錄其所屬的 Git 套件。`migrations` 對應表會識別受追蹤的遷移檔案；`migrationPrograms` 則會識別明確宣告的進入點模組，包括檔名未包含 `migrations` 的登錄檔（registry）。

每個已宣告的項目都會記錄原始碼路徑、Git blob 與 SHA-256，以及來自實際封裝閉包（packed closure）的編譯後路徑與 SHA-256。建置器會使用與部署時相同的資料庫所有權與堆疊覆寫設定。搭配 `--for <stack>` 時，它會記錄該堆疊的宣告；未選取堆疊時，則會合併所有已設定的堆疊，並拒絕互相衝突的繫結。它會驗證實體檔案與已提交的原始碼位元組，而不會執行應用程式或遷移程式碼。

程式來源資訊並不能證明資料庫中實際執行過哪些遷移，也不會清點每一個匯入的原始碼檔案。新增遷移時，登錄檔可能會隨之變更；其指紋與不可變的遷移檔案對應表是分開記錄的。共用的 Kysera 執行器（runner）仍負責比對已套用的遷移主體與資料庫歷史記錄。匯入的應用程式會保留生產端的記錄。較舊成品中若缺少記錄，表示狀態為**未知（unknown）**，而空的遷移檔案對應表也不代表沒有遷移程式。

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

請獨立於受檢查的存放區之外，從經過審查的發行版本選取項目取得 `trustedManifestSha256`。回傳結果會包含取用端（consumer）成品、其原始生產端與目標、已驗證的閉包，以及每個請求檔案的大小與 SHA-256。預設存放區可透過 `releasesRoot` 覆寫。

檢查作業會重用發行版本載入、受限解壓縮（bounded extraction）與完整閉包驗證流程。它允許目標平台與執行檢查的機器不同，且絕對不會匯入應用程式程式碼、啟動擁有者（owner）或記錄任何安裝。請求的檔案必須是實體的一般成員檔案。雜湊計算採用串流方式進行；啟用 `includeContents` 時，單一檔案上限為 4 MiB，單次請求上限為 16 MiB。除了啟動進入點之外，每次最多可請求 64 個檔案。無論成功或失敗，私有的暫存複本都會被移除。既有的完整樹狀驗證器資源限制依然適用。

這僅能證明封存檔相對於受信任資訊清單的完整性，並不代表具備部署權限、已通過發行閘門、應用程式行為正確或遷移安全無虞。缺少已記錄的編譯啟動項目、閉包或目標的舊版封存檔會遭到拒絕。由於共用的載入器會驗證所選發行版本中的所有封存檔，若同層成品（sibling artifact）遺失或損毀，檢查作業同樣會遭到拒絕。

### 比對執行目標 {#match-the-execution-target}

經過檢查的應用程式封存檔包含已編譯的程式碼、生產環境相依套件、已安裝的選用套件以及已解析的同級相依套件。請使用目標作業系統、架構、Node 二進位檔案與 libc 來建置封存檔。`omnitron release show <release>` 與 **Releases → Built with** 會顯示該目標資訊。較舊的資訊清單會顯示 *Target not recorded*（未記錄目標）。JSON 輸出也會包含 Node 執行檔摘要。

應用程式擁有其完整的 SDK 與啟動配接器。本機與遠端安裝都會保留相同的封存相依性圖譜：套件位元組、同級相依套件、選用相依套件與模組識別均維持建置時所准許的狀態。獨立更新的擁有者會提供程序監管與確切的 Node 執行檔，但不會取代應用程式的 Titan 或 Omnitron 套件。應用程式 SDK 提交與擁有者提交是彼此獨立的識別，兩者可以不同。

兩種路徑皆使用相同的受限封存檔解壓縮與閉包驗證。在執行之前，它們會驗證封存檔摘要與大小、已編譯的啟動進入點、私有套件圖譜、完整承載、目標環境以及允許的 Node 選項。經過檢查的傳遞會離線執行，不會安裝相依套件或重新繫結圖譜。若發生不符，系統將拒絕該操作並回傳原因；請針對所需的目標重新建置，或修復宣告的輸入，而非修改已安裝的封存檔。

遠端准許與經過檢查的傳遞皆使用相同的已驗證原生擁有者探測。它會驗證已註冊的監管程式、執行中程序、封存執行時期以及私有 Netron 常駐執行協定 1。該探測會使用擁有者實際的 Node 執行檔來量測目標環境，獨立於控制器與 SSH 登入 shell。准許檢查會將平台、架構、Node 版本、原生 ABI、執行檔 SHA-256 與 libc 與每個產出物的建置者進行比對。相符的框架提交無法取代此證據；不同的框架提交仍是有效的。

接收端後端會從其經過認證的執行時期提供解壓縮器；擁有者則提供執行繫結。在傳遞、註冊與啟動之前，系統會檢查擁有者 ID、PID 與控制器世代（epoch）。若遇到未知協定、耦合的守護程序或已變更的授權，系統將拒絕該操作。這些檢查保留了現有的角色與接收者隔離需求；它們並非跨節點的交易。較舊的擁有者可以執行其應用程式自身相容的 SDK，而無需宣告較新的啟動回執能力。

選用的 `NODE_OPTIONS=--max-old-space-size=<MiB>` 設定必須與封存檔中記錄的值相符。額外的模組路徑、載入器與預先載入項目無法獲得認證。啟動後，擁有者會驗證應用程式進入點、執行時期與已安裝的檔案樹。啟動回執讓 CLI 與 Console 能夠區分傳遞歷史紀錄與程序實際正在執行的發行版本。

### 在遺失回應後解讀遠端啟動狀態 {#remote-start-evidence}

中斷的連線會留下兩個獨立的問題：接收節點是否已啟動應用程式？控制器能否確認正在執行哪一個發行版本？在重複啟動之前，請先檢查接收端的啟動回執、上線應用程式數量與應用程式健康狀態。

在遺失 SSH 回應後，控制器可以讀取接收端限定範圍的診斷資訊。它能區分待定結果、逾時、守護程序連線中斷與已變更的組態。部分啟動可能會包含上線應用程式的數量。原始 CLI 輸出則會保留在接收節點上。

當唯一尚未完成的檢查是初次 Docker 健康探測時，佈建最多可等待兩分鐘。在安裝應用程式之前，它會檢查相同的容器識別與完整的佈建結果。

### 釘選本機堆疊 {#pin-a-local-stack}

本機堆疊可以將其應用程式程式碼與開發者的簽出目錄分開存放。其所選定的發行版本會指定未來啟動時所使用的封存檔與資訊清單。已註冊專案的組態仍會提供其工作目錄、環境、資料位置與基礎設施。從未選擇過發行版本的堆疊則會繼續從其工作樹啟動。

准許檢查會將組態的原始碼輸入與發行版本提交進行比對。相對匯入可能會存取同一儲存庫中任何位置的同層組態或共用檔案；這些檔案以及隨附的組態目錄都會參與檢查。使用到的符號連結與其解析後的目標兩者皆會參與檢查：僅變更連結無法在目前位元組相同的情況下默默選取另一份組態。每一個使用到的連結都必須受到追蹤，包含目錄路徑中的連結；其解析後的目標必須保留在同一個儲存庫內，且不能是受忽略的原始碼輸入。相同的規則也適用於隨附組態檔所使用的連結。未追蹤或逸出儲存庫的連結、受忽略的目標、位於儲存庫之外的匯入程式碼，以及位於沒有自身已驗證繫結的 Git 子模組中的原始碼，皆會遭拒絕准許。

輸入清冊錯誤會停止準備作業，而不會默默縮減受檢查的檔案集合。一般的受忽略執行時期檔案（例如由組態明確讀取的機器本機機密資訊），仍屬於其位元組不會針對發行版本提交進行驗證的執行時期輸入。此例外情況並不會使受忽略的匯入程式碼或使用到的符號連結之受忽略目標成為可准許項目。原始碼回執並不會對受信任組態程式碼所能讀取的每一個外部檔案或服務提供認證。

1. 針對本機執行目標建置專案發行版本。每個應用程式都需要一個已封裝的進入點與完整的生產環境相依性圖譜。啟動應用程式必須解析其自身相容的 Titan 與 Omnitron 配接器。預設情況下，已封裝的啟動檔案為 `dist/bootstrap.js`。設定應用程式的 `releaseEntry` 即可選取其套件內不同的已編譯 JavaScript 檔案。
2. 執行 `omnitron --json stack prepare-release <project> <stack> <release>`。準備階段會驗證封存檔並將其暫存於私有目錄中。此步驟可在堆疊提供流量的同時執行。成功的準備作業可能會回報 `prepared: true`、`ok: false`、`state: "requires-stop"`。檔案已就緒，但使用中的應用程式仍在使用先前的程式碼。對於獨立擁有的本機堆疊，`declarations: "refresh-required"` 表示控制器在審查保留狀態之前，需要先取得來自此特定候選版本的宣告。管理員可在目前部署提供服務期間執行 `omnitron topology refresh <project> <stack> --release <release>`。請檢查任何個別應用程式的擷取失敗。再次檢查准許狀態，並在排程停止作業之前執行 `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` 以檢視實際資源。需要停止的配置仍會回報該狀態。
3. 從 `omnitron --json stack status <project> <stack>` 記錄目前的選取狀態，並協商應用程式維護時段。若要維持資料庫與其他堆疊容器持續運作，請先檢視 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`，接著搭配 `--review <digest>` 執行相同模式。這將會停止應用程式、停用自動恢復，並保留基礎設施擁有權與所選定的發行版本。在繼續進行前，請確認每一份停止回執。僅當已審查的計畫包含容器移除時，才省略 `--keep-infrastructure`。請保留先前的發行版本或工作樹以便復原。
4. 執行 `omnitron stack start <project> <stack> --release <release>`。驗證應用程式就緒狀態與來源專屬的健康檢查。後續的一般啟動（包含控制器復原）都會選取相同的資訊清單。專案重新載入會保留實體發行版本項目。

控制器會將選定的 ID 與資訊清單 SHA-256 儲存在 SQLite 中。當應用程式定義變更時，擁有者會維持應用程式的隔離狀態。若擁有者在切換期間遺失確認訊息，請先檢查堆疊，再發出明確的啟動指令以完成操作。已變更或遺失的發行版本內容會阻擋啟動。

在測試控制器當機復原之前，請先檢查新世代的 `execution.recovery.status` 是否為 `ready`。停止或啟動應用程式都會使先前的憑證失效。若在下一個憑證產生前發生當機，常駐擁有者會繼續為其應用程式提供服務，而監管程式則會等待協調。請參閱[後端當機後的復原](./backend-handoff.md#recovery-after-a-backend-crash)。

若要復原，請確認受影響的應用程式已經停止，並使用先前的發行版本 ID 執行相同的啟動命令。若原始來源為工作樹，請使用 `omnitron stack start <project> <stack> --working-tree`。此選擇會影響後續的重啟。資料庫遷移、外部寫入以及在停機期間到達的事件，需要各自獨立的相容性與復原計畫。程式碼復原並不會還原這些資料。

本機釘選需要 macOS 或 Linux 上已連線的獨立執行擁有者，以及在建置時記錄的 Node 執行檔摘要。由另一個控制器擁有的配置會從該控制器取得其發行版本。提供可變工作樹靜態目錄服務的本機閘道器無法使用此發行版本選取機制。依賴封存檔外部指令碼或符號連結的應用程式，必須先封裝該相依項目，才能進行釘選。

### 變更本機堆疊的應用程式 {#changing-a-local-stacks-applications}

當本機堆疊新增或移除應用程式時，請使用相同的發行版本準備、經檢視的停止與明確啟動流程。未釘選的開發堆疊會搭配其已註冊的設定使用相同的擁有者合約（owner contract）。擁有者必須宣告 `stoppedStackReconciliation@1`。CLI 的 `stack prepare-release` 與 Console 的發行版本准入（release admission）會顯示哪些保留的註冊將被汰除（retire）。在變更選定的發行版本之前，較舊的擁有者會回報所需的擁有者升級。

1. 保留先前的設定、發行版本與資料復原計畫。準備新的設定與發行版本，包含任何匯入應用程式的完整生產端封存檔。單憑共享 worker 的腳本雜湊值並無法釘選其匯入的 SDK。
2. 檢視並完成**整個舊堆疊**的停止作業。其保留的清冊包含已從目標設定中移除的應用程式。當資料庫與其他容器必須保留時，請使用 `--keep-infrastructure`。
3. 明確啟動新的發行版本。擁有者會驗證確切的已停止世代（generation）、處置過時的原始碼監看（watch）、更新保留的定義，並汰除目標相依圖之外的註冊。接著它會准入正常的相依順序啟動流程。日誌、產物與基礎設施均會保留。
4. 驗證每個應用程式觀測到的發行版本與健康狀態。在控制器中斷後，請檢查實際的擁有者狀態並明確重試選定的啟動作業。冷復原（cold recovery）會讀取相同的 SQLite 選擇結果。開機與自動恢復絕不會自行移除保留的應用程式。

若要回滾（rollback），請停止目前的堆疊、還原先前的設定，並明確選擇先前的發行版本。先前汰除的註冊會從這些原始的封裝產物重新建立。過時的計畫、未經確認的程序結束、未完成的操作或失敗的持久寫入都會阻擋此次轉換；系統不會將其視為成功的移除。

接著，獨立的開發堆疊即可提供 HMR，同時讓共享服務堆疊維持其封裝的生產端相依圖。拆分現有的混合堆疊時，仍需要對屬於該舊堆疊的所有應用程式執行一次經檢視的停止作業。這並未提供持久化、公開的單一應用程式停止或來源選擇功能，也無法在不檢視受影響的共享服務的情況下確保整個堆疊切換的安全性。

### 開發模式與選定的發行版本 {#development-mode-and-a-selected-release}

本機堆疊可以執行其已註冊的工作樹（working tree）或選定的發行版本。本機主機、作為 `cwd` 使用的專案簽出（checkout）以及 `watch: true`，並不代表正在執行的程式碼來自該簽出目錄。請檢查每個應用程式觀測到的發行版本身分與進入點。已打包的靜態 Web 伺服器不會執行 Vite 或提供 HMR；編輯簽出目錄的檔案無法更新該伺服器。

目前的持久化選擇會套用至**整個堆疊**。`stack start --working-tree` 會變更該堆疊所有應用程式後續的啟動方式，且需要對該堆疊執行經檢視的停止作業。`project reread` 會保留選定的發行版本。目前尚未提供在工作樹與發行版本程式碼之間進行持久化的單一應用程式切換機制。請勿私下替換已安裝的酬載（payload）或重新定義擁有者項目來模擬此行為：這樣會繞過選擇機制，且在復原時可能會遺失。

可靠的單一應用程式轉換，需要在啟動、重新讀取（reread）與診斷中使用相同的持久化來源選擇，並搭配僅限於選定應用程式的擁有者轉換。它必須保留其他程序的身分、在控制器中斷後仍能存續，並保留先前的來源以供回滾。在該合約實作並通過驗證之前，包含共享科學或生產服務的堆疊絕不可為了修復前端問題而切換至開發模式。

### 使用來自其他專案的應用程式 {#use-an-application-from-another-project}

取用端可以從獨立建置的生產端發行版本中釘選單一應用程式。該生產端發行版本必須已存在於控制器發行版本存放區（release store）中。請使用 `omnitron --json release show <release-id>` 取得其 ID 與確切的 `manifestSha256`；Console 會在 **Releases → Built with → Manifest SHA-256** 下方顯示相同的摘要值。將這兩個值記錄到取用端設定中：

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

透過一般的 `omnitron release build` 指令建置取用端。該指令會檢查生產端關卡（gate）、封存檔大小與摘要、凍結進入點（frozen entry）、套件來源與執行目標。缺乏這些紀錄的舊封存檔無法匯入。取用端別名（alias）會變更其堆疊中的應用程式名稱，但不會重建封存檔或替換生產端的 SDK。取用端會攜帶確切的生產端資訊清單（manifest）位元組及其封存檔，因此即使獨立的生產端發行版本日後從存放區移除，取用端仍可保持自足（self-contained）。巢狀匯入會保留每個生產端參照及其獨立的關卡結果。

在 **Releases → Artifacts** 中，展開應用程式的來源即可檢視其生產端儲存庫與提交（commit）、SDK 提交、目標以及資訊清單鏈。CLI 文字與 JSON 輸出會顯示相同的單一應用程式來源（origin）。取用端最上層的來源欄位仍描述其自身的建置資訊。這些皆為記錄的建置輸入；目前的啟動觀測結果仍顯示於 **Deployment state**。

匯入的應用程式目前採用經由驗證的**本機**發行版本安裝。請依上述方式準備並選擇取用端發行版本。生產端的 Node 執行檔、ABI 與平台必須與本機執行擁有者相符，且其自身的配接器（adapter）與相依套件必須保留在封存檔內。其預設工作目錄為已安裝的套件。明確指定的 `cwd` 可以指向外部可變資料，但不可重新引入來自開發簽出目錄的執行時期程式碼或相依套件。`releaseFrom` 項目也不能同時覆寫 `bootstrap`、`script`、`releaseEntry`、`releaseRoot` 或啟用監看器（watcher）。

準備階段會驗證程式碼，而不會執行生產端的啟動引導（bootstrap）。在透過正常的應用程式生命週期取得其宣告之前，前置條件與拓撲詳細資訊仍屬未知；未解析的匯入將會被明確回報。替換選定的發行版本時，遷移檢查會比對實際的生產端套件與其現有的遷移檔案。若缺少先前的來源追溯（provenance）或已套用的遷移有所變更，更新將會被阻擋。

匯入應用程式的遠端部署會在佈建或註冊變更前遭到拒絕。遠端部署需要由生產端擷取的部署宣告與相容的遠端擁有者；本機匯入並不會授予這些能力。較舊的本機擁有者可能會執行已驗證的套件，但不會回報啟動收據（launch receipt）。選定的發行版本與已檢查的檔案仍是有用的證據，但兩者都不會被呈現為已確認的目前程序身分。

### 在本機 Docker 服務中掛載發行版本產物 {#mount-a-release-artifact-in-a-local-docker-service}

當閘道器（gateway）等服務需要應用程式產物中所附帶的檔案時，請使用 `infrastructure.artifactVolumes`。例如，閘道器可以提供名為 `web` 的已釘選應用程式之 `dist/public` 目錄：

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

在 `apps` 中宣告 `web`。當由閘道器提供其檔案且堆疊不應啟動 Web 程序時，請設定 `enabled: false`。發行版本建置器會納入所參照的產物、檢查掛載宣告，並記錄任何已宣告的遷移程式。建置第一個取用端發行版本不需要執行中的堆疊或既有的取用端安裝。

在啟動堆疊之前，請先準備並選擇取用端發行版本。Omnitron 會驗證已安裝的酬載，並將其目錄以唯讀方式掛載於 `target`。CLI 與 Console 中的堆疊診斷會列出仍在等待選擇的應用程式、服務與目標。拓撲檢視可以在產物安裝之前即顯示已宣告的服務。

### 讀取執行中應用程式的來源 {#read-the-executing-applications-origin}

已打包的應用程式可以使用公開的 `@omnitron-dev/omnitron/runtime` 進入點，將其持久輸出與獲准啟動的位元組關聯起來。正常的 Omnitron 啟動引導會在急切提供者（eager provider）初始化之前，透過 Titan 相依性注入提供 `RUNTIME_CONTEXT`。這不會讓 Titan 本身增加對 Omnitron 的相依性。

`InstalledRuntimeContext` 具有兩種明確的狀態：

| 狀態 | 意義 | 應用程式行為 |
| --- | --- | --- |
| `verified` | 已編譯的進入點、已安裝的酬載、SDK 繫結、Node 執行檔與允許的選項皆與私密安裝收據相符。 | 隨同新的輸出記錄生產端與取用端身分。 |
| `unavailable` | 開發環境或舊版安裝沒有相容的來源合約。 | 回報未知的來源追溯，或拒絕需要此資訊的操作。 |

格式錯誤的中繼資料、遭到變更的酬載或不符合的執行時期會擲出 `RuntimeOriginVerificationError`。這些失敗絕不會轉換成 `unavailable` 環境。通過驗證的啟動引導子程序必須從同一份經過檢查的安裝載入已編譯的模組。工作樹開發則保留其一般的載入路徑。

通過驗證的環境包含 `producer`（`ArtifactIdentity`）、`consumer`、`entry`、`payloadSha256`、`executableSha256` 與 `observedAt`。匯入的產物會保留原始生產端的發行版本、資訊清單、封存檔、專案提交與 SDK 提交。取用端會分開記錄選定的發行版本與應用程式別名。本機準備與遠端收據產生皆使用相同的來源對應。當相容的擁有者驗證取用端繫結時，CLI 與 Console 會將其應用程式分組在該選定的發行版本之下，並在展開的證據中保留每個原始生產端。因此，同一個取用端發行版本中的不同生產端不會被誤認為衝突的部署。缺少或格式錯誤的取用端證據絕不會成為已確認的選擇；舊版啟動收據仍保留其原始意義。
遠端匯入仍受上述部署限制的約束。

`ownerAttestation` 明確為 `null`：啟動時的酬載驗證並非程序擁有者的啟動收據，也不是對執行中記憶體的持續驗證。較舊的擁有者可能會執行應用程式，但不會回報其啟動身分。應用程式 SDK 無法新增擁有者不支援的能力。

對於獨立的已編譯腳本，請在開始工作前呼叫 `verifyInstalledRuntime(new URL(import.meta.url))`。這會驗證實際的腳本進入點；環境變數、原始碼簽出目錄的 Git HEAD 與套件版本都無法作為替代。瀏覽器 DTO 可以使用來自 `@omnitron-dev/omnitron/runtime/identity` 的 `ArtifactIdentity`、`assertArtifactIdentity` 與 `parseArtifactIdentity`，而無需匯入檔案系統或程序 API。解析僅會驗證六個身分欄位；它不會准入產物，也不會證明呼叫端提供了真實的中繼資料。

對於資料收集器，請在開啟外部串流之前先使用此環境提交擷取工作階段（ingestion session），並在下游處理過程中保留該工作階段身分。請勿使用目前彙總器的執行時期重新標記歷史資料列或其他生產端的訊息。請明確保留缺失的歷史證據。

### 打包專案專屬的發行版本 {#package-a-project-specific-release}

當專案要加入自己的已簽署資訊清單或原生產物時，請使用無介面（headless）的 `@omnitron-dev/omnitron/release-archive` 進入點。將核准的檔案填入全新的暫存目錄，然後在加入您的資訊清單之前先產生雜湊值。

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` 會拒絕符號連結（symlink）。封存檔寫入器也支援用於相依圖的內部相對連結、排序項目、保留可執行位元並移除檔案系統時間戳記。當兩個建置器同時完成時，獨佔建立（exclusive creation）機制會保護既有的發行版本。

## 建置與檢查 {#build-and-inspect}

註冊專案並提交其 `pnpm-lock.yaml`。所選定的專案提交會決定控制器取得框架的方式。

- **套件登錄庫。** 在工作區匯入端中宣告 `@omnitron-dev/omnitron`。控制器會解析專案的登錄庫組態、依據鎖定檔的 SHA-512 摘要檢查原始封存檔、驗證其共同來源提交，並檢查已安裝的套件檔案。不需要同層的 Omnitron 簽出目錄。封存檔必須包含完整的 `gitHead`；缺乏該項佐證的較舊套件無法確立其框架提交。登錄庫憑證屬於套件管理員組態，而非發行清單。
- **已提交的框架封存檔。** 工作區可以在 Git 中釘選本機框架 tarball。請使用 `--omni-commit <sha>` 提供確切的來源提交。發行建置器會從選定的來源獨立建置該提交、比對套件內容與封存檔、檢查其鎖定檔 SHA-512 摘要，並驗證已安裝的套件檔案。不強制要求特定託管服務商或分支名稱。僅憑取用端專案所撰寫的清單本身，無法確立套件來源。
- **連結簽出。** 進行框架開發時，請將工作區連結指向單一 Omnitron 簽出目錄。控制器會從其乾淨複製建置已連結的套件。混用連結與登錄庫的框架套件會導致建置失敗。

### 讀取建置結果 {#read-the-build-result}

保留清單僅代表封裝已完成，並不代表該發行版本已通過所有檢查。CLI 與 Console 會解讀相同的已記錄閘門與產出物結果。`release build` 僅在所有已記錄檢查皆通過且無任何產出物失敗時回傳結束代碼 **0**；當檢查或產出物失敗時回傳 **1**；當檢查缺漏或未完成時（包含 `--skip-gates`、逾時與遭強制終止的檢查）則回傳 **2**。失敗狀態的優先順序高於未完成的檢查。訊號與較早發生的建置例外狀況仍維持其一般的非零結束代碼。

Console 會將未成功的建置標記為失敗、顯示具體的閘門或產出物失敗原因，並保留其發行版本 ID、清單、記錄檔與各項個別結果以供診斷。建置檢查成功並不代表已授權部署：選定發行版本時，仍會執行目標端、來源、執行時期、角色與生命週期准入檢查。

### 選擇 SDK 來源 {#choose-an-sdk-source}

存放庫位置與信任機制屬於各自獨立的考量。Omnitron 使用 Git 而非託管服務商的 API 來檢查原始碼歷史紀錄。GitHub、GitLab、私有伺服器、鏡像站與本機存放庫皆遵循相同的合約。官方套件的存放庫是由其中繼資料提供的預設值，而非平台強制要求。

請將專案預設值保留在工作區 `package.json` 中現有的發行閘門旁：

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

`repository` 用於指定實際的 SDK 來源。`ref` 為選填項目：完整的 `refs/heads/...` 會要求確切提交必須屬於該分支；完整的 `refs/tags/...` 則要求其必須符合該標籤。省略此欄位並不代表預設為 `main`。組態會從所選定的專案提交中讀取。來源選取依循單一優先順序：建置覆寫、已提交的 `omnitron.framework`，最後才是已鎖定框架套件的存放庫中繼資料。缺乏存放庫中繼資料的舊版套件會使用建置器套件所宣告的存放庫。除非明確指定其他來源，否則連結開發會使用其連結的簽出目錄。無效的明確組態會直接失敗，而不會靜默改選其他來源。

每次建置的刻意覆寫設定將會取代該項選取：

透過 Console 或 RPC 選擇其他 SDK 存放庫，或提供任何非空的環境覆寫設定時，必須在建置開始前具備目前有效的管理員工作階段與持久性的稽核意圖。Git、套件管理員或直譯器的來源指令碼與環境設定，可能會以控制器作業系統使用者的身分執行程式碼。稽核只會記錄環境變數名稱，絕不會記錄其值。空的環境物件不構成覆寫。維運人員仍可使用已提交的來源設定與現有的控制器環境來建置已註冊的專案。本機 CLI 會以呼叫端作業系統使用者的現有權限運作；環境驗證依然適用。

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

整合元件與瀏覽器表單可使用 `@omnitron-dev/omnitron/release-source` 中的純函式 `parseFrameworkSource` 來驗證相同的請求。該函式會回傳 `FrameworkSource` 合約，並拒絕未知欄位、模稜兩可的參照（ref）與憑證；它不會擷取程式碼，也不會授予建置權限。

Console 建置對話方塊在 **SDK source** 下方提供了相同的選項。一般建置不需要填寫額外欄位。CLI 與 Console 會在建置進度中回報選定的存放庫、參照與確切提交。覆寫設定會連同建置請求一併記錄，產生的清單也會保留解析後的存放庫、確切提交以及任何必要的參照。若目前缺乏管理員存取權限，或較舊的控制器未回報支援此功能，Console 會停用覆寫選項；這類控制器會保留其先前的來源選取行為。憑證必須留在 Git 的 SSH 代理程式或憑證輔助程式中；包含密碼或 HTTP 權杖的 URL 會在記錄請求前遭到拒絕。

登錄庫下載會使用 pnpm 本身的組態、驗證機制與 HTTP 用戶端。乾淨的選定工作區會提供 `pnpm-workspace.yaml` 與 `.npmrc`；使用者組態則會提供憑證，包含僅限使用者的 `tokenHelper` 命令。作用域登錄庫、TLS 與代理伺服器選項皆遵循與凍結安裝相同的優先順序。下載驗證絕不會執行套件生命週期或 `.pnpmfile` 掛鉤。原始壓縮位元組必須先符合已提交的 SHA-512 摘要，其內容才能用於確立套件身分。

請在未設定 `GIT_DIR` 或 `GIT_OBJECT_DIRECTORY` 等 Git 存放庫／物件重新導向的一般環境中執行控制器。由於這些覆寫可能會改變實際檢查的存放庫，來源驗證會拒絕這類設定。發行執行器會繼承周遭環境變數鍵。若內部登錄庫請求需要移除某個環境變數鍵，該請求會在啟動工作者程序前遭到拒絕；部分環境不會被視為隔離的程序環境。Git 憑證輔助程式與 SSH 組態仍可正常使用。

### 從本機來源建置 {#build-from-local-sources}

已註冊專案的本機 Git 簽出目錄會提供其選定的提交；無需可連線的專案託管服務即可複製這些本機輸入。當所需的提交僅存在於建置機器上時，請明確使用本機 SDK 存放庫：

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

建置器仍會建立乾淨複製、執行凍結安裝與已宣告的閘門，並驗證封存檔內容。必須具備預先準備的相依套件或可存取的登錄庫；選擇本機 Git 並不會讓缺少的套件變得可用。若要進行完全離線建置，請先備妥這些相依套件與所有閘門測試夾具。

來源發佈狀態屬於建置時期的獨立觀測結果。本機存放庫即使尚未發佈至遠端，仍可作為有效的建置輸入。網路失敗或無法取得祖先歷史紀錄僅代表 **unverified**（未驗證），而非該提交尚未發佈的證據。僅憑快取的遠端追蹤分支並不足以確立發佈狀態。堆疊的 `release.requireOnRemote` 原則會決定部署時是否必須確認遠端發佈狀態。若省略該設定或設為 `false`，則不將發佈視為必要條件；發行版本仍須滿足其他所有要求。明確設為 `true` 時則一律強制執行，包含已匯入的產生端在內。來源覆寫不會略過閘門、總和檢查碼驗證或該項原則。這些狀態絕不會用來表示應用程式正在何處執行。離線使用時亦要求選定的來源、相依套件與已宣告的閘門在該環境中皆為可用。

在 Console 中的 **Releases → Built with** 以及 CLI 命令 `omnitron release show` 會標示框架來源與套件數量。在 CLI 上搭配 `--json` 可檢視已記錄的 npm 版本與完整性摘要。在遠端堆疊上，登錄庫發行版本需要經過驗證的執行擁有者與相容的 Node 目標環境。其應用程式 SDK 仍維持產生端所標示的確切封裝圖譜，無需與擁有者的 SDK 提交相同。僅升級後端可能會讓較舊的擁有者繼續管理應用程式。

發行准入檢查會透過與安裝相同的已註冊 SSH 憑證、主機驗證與私有 Netron 端點取得原生佐證。它不會從公開的常駐程式版本推斷相容性，也不會強制要求應用程式使用控制器的 SDK。目前的遠端受管擁有者探測支援 Linux systemd 安裝；本機安裝則會在本機主機上驗證其常駐擁有者與原生可執行檔。擁有者或控制器授權若發生變更，將會使該證明失效。無法使用的擁有者、不完整的目標環境或耦合的常駐程式，皆會在執行任何移轉或應用程式重新啟動之前遭到拒絕。請修復指定的條件並重新執行發行檢查；變更建置戳記並無法確立相容性。

釘選 `--project-commit` 可重現建置。針對連結來源，`--omni-commit` 用於指定修訂版本；針對登錄庫套件，它則會檢查其封存檔早已釘選的確切提交。

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` 會納入適用於該堆疊閘道環境的靜態套件組合。部署會保留執行中與已停止之閘道所掛載的建置目錄，包含直接掛載建置的較舊閘道。遺失 `current-<project>-<stack>` 連結並不會指向其他建置：原本的掛載仍會受到保護，不會遭保留清理機制清除。當較新的建置發佈時，現有的瀏覽器分頁仍可繼續存取其帶有內容雜湊的資產。

`--keep-source` 會在建置成功後保留建置複製目錄。`--skip-gates` 會將閘門記錄為未執行；此選項無法產生適用於要求執行這些閘門之堆疊的已驗證發行版本。

若要將工作區現有的檢查作為發行閘門執行，請在工作區的 `package.json` 中宣告其指令碼名稱。例如，當兩個指令碼皆存在時，可設定 `"omnitron": {"release": {"gates": ["typecheck", "test"]}}`。每個項目會依序透過 `pnpm run` 執行。若某個指令碼失敗或中斷，後續每個閘門都會標記為 `not-run`。每個工作區僅能使用一種閘門定義。同時提供此清單與 `scripts/gates.mjs` 的專案將無法通過驗證。

部署前請先檢視閘門結果與產出物清單。清單說明了建置的內容；常駐程式的稽核軌跡則記錄了堆疊實際採用的發行版本。

## 了解建置內容與執行狀態 {#understand-what-is-built-and-what-is-running}

一個專案擁有多個堆疊。發行版本（release）是已儲存的建置產物，可部署至多個堆疊；建置或下載發行版本並不會啟動任何應用程式。請將以下觀測資訊分開看待：

| 證據 | 其確認的內容 |
| --- | --- |
| 發行版本資訊清單（Release manifest） | 來源提交紀錄、建置閘門與封裝的產物 |
| 目前堆疊清冊（Current stack inventory） | 觀測到的處理程序狀態、應用程式數量與節點可達性 |
| 最後記錄的部署（Last recorded deployment） | 該堆疊最新的 `stack.start` 稽核紀錄 |
| 證明（Attestation） | 探測器量測的內容、所在堆疊與時間點 |
| Git 發佈快照（Git publication snapshot） | 建置時期記錄的來源發佈結果；新建置會查詢所宣告的 origin |

在 Console 中選取專案並開啟 **發行版本（Releases）**。**部署狀態（Deployment state）** 會列出其堆疊、配置位置、執行中／已設定的應用程式數量，以及最後記錄的部署。發行版本與堆疊詳細資料頁面也會顯示相同檢視，並透過堆疊與發行版本連結串聯這些檢視。產物清單統計的是所選專案篩選條件下控制端上的儲存項目，而非作用中部署的數量。**主機高負載（High host load）** 記錄建置主機在檢查完成時的五分鐘平均負載高於其 CPU 核心數；閘門結果仍維持獨立。

例如，`dev: stopped, Apps 0/6` 與 `test: running, Apps 6/6` 描述兩個已設定的堆疊，且僅有遠端堆疊正在執行。`test` 旁顯示的歷史發行版本，並不能證明這些處理程序在後續更新後仍使用該建置。已更新的擁有者（owner）會回報經過驗證的啟動收據：發行版本 ID、原始資訊清單 SHA-256、產物 SHA-256、啟動 ID 與驗證時間會隨每筆處理程序觀測資訊一併傳遞。只有當每個觀測到正在執行的應用程式都具備完整且一致的啟動證據時，Console 才會顯示 **已驗證啟動發行版本（Launch release verified）**。缺少的同儕節點、舊版擁有者、相互衝突的資訊清單與混合的發行版本都會明確呈現。收據識別的是啟動時准許載入的產物；它不會持續檢查已載入記憶體中的程式碼。切勿從最後一筆稽核紀錄、目錄名稱或建置快取標記推論啟動身分。無法連線的節點或失敗的清冊請求會維持未知狀態，而非顯示為已停止或空白。啟動收據信任節點、其處理程序擁有者與本機檔案系統；它們並非用於防範已遭入侵主機或具有相同作業系統使用者權限之其他處理程序的已簽署遠端證明。

擁有者也會獨立於收據的 `launchId` 回報應用程式目前的 `generation`。當擁有者提供世代編號時，共用讀取器會要求兩者相符。這涵蓋沒有單一主 PID 的執行緒工作程序（thread worker）、處理程序集區（process pool）以及純工作程序應用程式；`pid: null` 並不代表此類應用程式已停止。子處理程序的替換會使目前的收據失效。對於已安裝的應用程式，自動替換在衍生新處理程序前會重複執行原始可執行檔與載入器環境的驗證。一旦成員組成穩定下來，擁有者會再次檢查已安裝的發行版本，並僅確認在整個檢查期間觀測到的確切、存續中的監督器子處理程序與集區工作程序。若發生檔案變更、准入驗證失敗、工作程序遺失或並行停止，系統會明確將原因維持為 **未回報（unreported）**。因此，正常的工作程序回收（recycling）無須重新啟動整個應用程式即可重新取得已驗證的收據。部分完成的調整規模（resize）可確認實際成員；就緒狀態（readiness）與請求的工作程序數量仍維持為各自獨立的觀測資訊。

過時或格式錯誤的世代編號無法靠正數 PID 來補救。沒有世代編號的舊版擁有者會保留其基於 PID 的讀取方式；沒有主 PID 的應用程式則會維持 **未回報（unreported）**，直到已更新的擁有者能觀測到其啟動為止。單靠後端更新無法憑空補齊這項缺失的證據。對於分散式堆疊，每個實體複本都帶有各自的世代編號與收據；彙總列絕不能替代無法使用的複本。

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

這個唯讀命令使用與 Console 相同的模型。結束代碼 `0` 表示現有觀測資訊足以解析報告；`2` 表示證據不完整，包括未回報的目前發行版本或無法取得的歷史紀錄／清冊；`1` 表示命令執行失敗。JSON 輸出會區分 `inventory`、`history` 與各堆疊的 `runningRelease`。較舊的 `list` 與 `show` JSON 為了相容性仍保留 `deployedOn`，並透過 `deploymentEvidence: "audit-history"` 標示其含義。

當缺少啟動證據或安裝內容可能已變更時，請在堆疊的「部署狀態」列上使用 **檢查已安裝的檔案（Inspect installed files）**，或在 CLI 中使用 `--inspect-installed`。這是一項提供給檢視者的明確唯讀操作；它絕不會在狀態輪詢期間執行，也絕不會重新啟動應用程式。節點會將其讀取作業繫結到擁有者對處理程序、啟動時間與進入點的最新觀測結果，接著對保留的封存檔與目前的啟動引導程式（bootstrap）計算雜湊。控制端會比對每個相符專案資訊清單中的封存檔 SHA-256 **與位元組數**。

結果會區分保留的基礎發行版本與已安裝的修改內容。變更過的啟動引導程式或回報不同的框架建置會標記為 **已修改（modified）**。重複使用的產物可能符合多個發行版本：所有候選項目都會明確顯示為不明確（ambiguous）。相符的啟動引導程式僅代表部分安裝檢查；其他檔案與已載入的記憶體尚未獲得驗證。磁碟觀測結果絕不會建立啟動收據。遺失的封存檔、不支援的節點後端、無法取得的建置戳記、型錄錯誤以及檢查期間的變更都會明確呈現，而不會變成錯誤的吻合項目。JSON 會新增一個獨立的 `installed` 集合，而不更動 `runningRelease`；若存在修改、不明確或不完整的檢查，同樣會以代碼 `2` 結束。

檢查作業設有上限：每個節點一次掃描、最多 32 個應用程式控點（handle）、每次安裝 8 個封存檔、每個封存檔 512 MiB，以及每個節點 2 GiB 的封存檔輸入量。封存子處理程序有 10 秒的期限與受限的輸出；節點的磁碟作業有 45 秒的期限。單一堆疊最多檢查 16 個節點（每次 4 個並行請求），並會回報因時間預算而排除的任何節點。較大規模的安裝或缺少來源的情況，需另行進行完整性調查。系統不接受檢視者傳入任何檔案路徑、環境變數或封存檔內容。

中性的 **歷史紀錄：test（History: test）** 標籤表示有一筆已記錄的部署。**Git：已記錄發佈（Git: publication recorded）** 表示資訊清單記錄了肯定的來源發佈結果。**Git：未發佈來源（Git: unpublished source）** 表示其記錄了否定的結果，包括明確為本機的來源。**Git：未驗證（Git: unverified）** 表示建置器無法確認發佈狀態。這些標籤描述的是來源證據，而非在 localhost 上的執行情況、產物儲存區的上傳狀態，或 Git 伺服器目前的可用性。

新的建置會查詢所宣告 origin 目前的分支與標籤。單憑快取的遠端參考（remote refs）無法確認發佈狀態。較舊的資訊清單會保留當時建置器所做的較弱遠端追蹤觀測結果；升級 Console 並不會強化或重寫這些收據。請重新建置以取得新的觀測結果。現有的 `requireOnRemote` 堆疊原則會繼續評估已記錄的結果，以確保升級不會在無聲無息中使已釘選的發行版本或回復（rollback）失效。

匯入的組態會保留其執行時期命名空間。部署狀態會將該命名空間聯結至標準的專案／堆疊，並選取最新的紀錄。相互衝突的紀錄或無效的時間戳記會維持為明確的不確定狀態；無須額外註冊專案。

可於瀏覽器安全執行的 `@omnitron-dev/omnitron/release-reading` 進入點會匯出 `readReleaseDeploymentState`、`stackDeploymentHistory` 與 `readSourcePublication` 供其他用戶端使用。它會組合現有的堆疊與稽核 API，且不會進行任何佈建、啟動、停止或部署操作。

## 相依性識別 {#dependency-identity}

針對本機 SDK 開發，請執行 `omnitron sdk init` 以安裝或升級受管理的 pnpm 勾點（hook）。在開發設定檔（development profile）中，相對的 `file:` 與 `link:` 覆寫（override）會從取用端工作區解析，包括遞移相依性（transitive dependencies）。針對已發佈的套件請使用 `omnitron sdk registry`，針對已提交的封存檔則使用 `omnitron sdk vendored`。

本機套件組合（bundle）會攜帶工作區套件與本機 `file:` 封存檔覆寫。它會向 pnpm 查詢實際生效的覆寫、驗證每個封存檔的套件名稱，並將其版本與 SHA-256 記錄在 `BUNDLE.json` 中。目標端會安裝完全相同的位元組。若封存檔遺失或位於其來源工作區之外，建置將會失敗，而不會靜默改選已發佈的套件。在套件組合完成前會再次驗證該複本；打包期間若更動封存檔會導致建置失敗。封存檔內容、解析組態與鎖定檔案（lockfile）也會納入應用程式建置快取，包括同版本的替換。

直接相依性與選擇性相依性（optional dependencies）會使用與遞移取用端相同的覆寫。登錄檔版本覆寫亦會予以保留。平台特定的二進位檔會在目標端進行安裝；macOS 的 `node_modules` 目錄樹絕不會被複製到 Linux。將相依性套件發佈至 npm 後，請更新其版本與鎖定檔案、移除本機封存檔覆寫，並在部署前驗證一次全新安裝（clean install）。

### 從登錄檔驗證相依性 {#promoting-a-dependency-from-npm}

針對協調同步的 Xec 或 Kysera 發行版本，請將每個確切版本與發佈者儲存的 SHA-512 進行比對。已接受的上傳、發行標籤（distribution tag）以及可下載的 tarball 可能會在不同時間點才變得可見。請使用全新快取依套件名稱與確切版本進行下載，以使用與安裝時相同的索引。若在 npm 接受上傳後此讀取回傳 `ETARGET`，請保留原始收據並在登錄檔索引更新時重試讀取。

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.10'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

將下載位元組的 SHA-512 同時與登錄檔完整性資訊（registry integrity）及準備收據進行比對。一旦整批套件都相符，即可一併更新資訊清單與鎖定檔案。請將任何最小發行時間例外（minimum-release-age exception）的範圍限定在確切且已驗證的套件版本。使用相同的 Node 可執行檔、pnpm 版本與目標環境，從兩個獨立的乾淨簽出（clean checkout）執行兩次建置。比對執行時期、應用程式封存檔與靜態資產，然後針對目標執行時期測試產出封存檔的准入驗證。線上執行中的發行版本註冊資訊會繼續參照其原始摘要值（digest）。

### 追蹤遠端傳輸 {#following-a-remote-transfer}

在專案工作區中開啟 **部署（Deployments）**，或執行 `omnitron --json stack progress <project> [stack]`。每次遠端堆疊啟動都會為跨節點的佈建與傳遞指派一個操作 ID。展開 **傳輸詳細資料（Transfer details）** 即可複製該 ID、時間戳記或所選的發行版本。共用同一主機與應用程式名稱的兩個堆疊會有各自獨立的觀測資訊。每個堆疊、節點與應用程式的最新報告會保存在控制端記憶體中。較早版本的控制端可能會提供不含工作區身分的報告，Console 會將這類報告置於明確的控制項之後。請使用 **稽核（Audit）** 查看已記錄的啟動作業，並使用 **發行版本（Releases）** 查看處理程序載入了哪個產物的證據。

## 驗證連結的來源簽出 {#validate-linked-source-checkouts}

開發中的應用程式可以共用同層的 Omnitron 簽出目錄。發行建置器會使用已釘選提交紀錄的乾淨複製（clean clone）來重現該相對配置。應用程式工具可透過僅限 Node 的 `@omnitron-dev/omnitron/source-layout` 進入點使用相同的驗證機制：

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

規劃器會拒絕多個外部來源根目錄、非工作區目標，以及逸出隔離建置目錄的配置。工具也必須檢查已安裝的連結與套件資訊清單是否存在。已發佈的相依性套件不需要同層簽出配置。切勿以允許的連結數量來取代此驗證：新增框架模組並不會改變配置是否可重現。

## 驗證已部署的系統 {#verify-the-deployed-system}

證明（attestation）會記錄探測器（probe）在指定堆疊（stack）上對某個發行版本所測得的結果。
僅憑建置成功並無法證明已部署的應用程式能正常運作。

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` 會將該發行版本自帶的探測器暫存至堆疊所屬節點，並在其部署租約（deployment lease）下執行。探測器的實作由專案自行提供。
背景服務（daemon）會記錄執行結果以及探測器來源的出處資訊（provenance）。

若要改為提交已收集完成的結果：

```bash
omnitron release attest <release-id> --stack test --from result.json
```

請擇一使用輸入模式：`--on-node` 或 `--from`。背景服務會比對部署歷史紀錄來檢查證明的新鮮度（freshness）。已記錄的探測失敗仍會維持失敗狀態；儲存該結果並不會將其轉變為通過的閘門（gate）。

## 在機器之間移動發行版本 {#move-a-release-between-machines}

在背景服務組態中設定 `releaseStore`，並將其憑證保存於保存庫（vault）中。傳輸指令會使用成品存放區（artifact store）：

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

拉取（pull）操作會在將接收到的發行版本設為本機可用之前先進行檢查。
`--root <dir>` 可變更本機發行版本根目錄。當存放區被發現受損時，`push --repair` 會重新寫入物件；這是一項明確的修復操作。

### 建置節點上的私有 S3 {#private-s3-on-a-build-node}

單一 S3 儲存貯體（bucket）可同時服務位於不同機器上的建置器（builder）。當建置器能夠直接連線時，請使用其 HTTPS 端點。對於繫結至迴環介面（loopback）的 MinIO 服務，請在儲存主機上的建置器設定其本機端點；在其他建置器上，則於背景服務組態中新增通往同一儲存貯體的 SSH 路由。Omnitron 會透過 Xec 為每次傳輸開啟一個私有的轉發通訊端（forwarding socket）。CLI、建置作業與 Console 皆共用相同的組態。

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

此 SSH 服務帳號僅需具備轉發至所宣告之數字迴環位址與連接埠的本機轉發權限。請將其金鑰限制為僅能存取該目的地，並保持停用 shell 工作階段、代理轉發（agent forwarding）、PTY 及遠端轉發。經加密的私鑰可在 `ssh.passphrase` 中指定保存庫項目名稱。啟用該路由前，請透過節點註冊資訊或其他受信任管道驗證 SSH 伺服器指紋。S3 金鑰則獨立控制存取權限：請將寫入者（writer）的權限範圍限制在其所屬專案的物件內，並僅授予讀取者（reader）擷取已驗證發行版本所需的權限。

執行 `omnitron release preflight` 或開啟 **Releases → Build a release** 以檢視已設定的目的地。此項檢查僅讀取組態。請透過發布一個經檢查的發行版本、在另一台主機上將其拉取下來並比對索引（index）的 SHA-256，來確認實際傳遞結果。關閉的 SSH 路由會中止傳輸；重複執行該操作則會檢查 S3 索引。除非已設定該路由，否則不同機器上的迴環端點所指向的是彼此獨立的服務。在引入選用的 SSH 組態或將格式 2（format 2）索引寫入共用儲存貯體之前，請先升級所有參與的用戶端。

對於共用存放區，請為每個專案的前綴（prefix）核發獨立的寫入者憑證，並為其取用者核發唯讀憑證。授予寫入者對其專案物件的條件式 PUT（conditional PUT）與 GET 權限，並將管理員身分保留在儲存主機上。在指派工作設定檔（working profile）之前，請先以合成的測試發行版本驗證存取控制：讀取者必須無法寫入、建置器必須無法寫入其他專案的前綴，且對已知索引進行匿名 GET 也必須失敗。在每台參與主機完成拉取以及在傳輸中斷後，請比對實際的索引摘要（digest）與封存檔位元組。

僅供轉發用途的 OpenSSH 帳號可設定 `AuthenticationMethods publickey`、`AllowTcpForwarding local`、`PermitOpen 127.0.0.1:<s3-port>` 與 `MaxSessions 0`。請為此帳號停用 Unix 通訊端轉發、反向轉發、代理轉發、X11 與 PTY 配置。為每個節點核發獨立金鑰，並確保該帳號可讀取授權公鑰。請透過 `sshd -T -C` 確認實際生效的原則，並實際測試允許與拒絕的目的地。請將 SSH 憑證與 S3 憑證分別保存在各自節點的保存庫中。

請檢查 S3 伺服器的安全性支援狀態以及對條件式寫入（conditional writes）的相容性。2025 年 9 月已封存的 MinIO Community 映像檔在廠商公告所記載的條件下，會接受偽造的未簽署尾標（unsigned-trailer）寫入。隔離的儲存貯體與私有網路並不會驗證請求簽章。[MinIO 安全性公告](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## 保留可復原的成品 {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

未加上 `--yes` 時，prune 僅會回報將會移除的項目。實際執行的修剪（applied pruning）會保護最新部署紀錄中所指名的發行版本。若無法取得該歷史紀錄，或已記錄的發行版本缺乏識別資訊，正常的實際修剪便會拒絕執行。這項保護機制並不會證明目前的處理程序身分；在刪除之前，請明確保留復原所需的成品並調查頻外部署（out-of-band deployments）。

保留成品僅是復原作業的其中一環。先前的應用程式版本仍必須與目前的結構描述（schema）相容。請參閱[正式環境就緒度](../deployment/production-readiness.md)。

## 專案工具整合 {#project-tool-integration}

應用程式專屬的探測器與帳號工具應屬於該應用程式儲存庫。Omnitron 負責提供節點傳輸、部署協調以及容器位址。

容器環境會使用 `<PROJECT>_PG_CONTAINER`、`<PROJECT>_REDIS_CONTAINER` 與 `<PROJECT>_GATEWAY_CONTAINER`。命名空間源自已註冊的專案名稱，將其轉為大寫並以底線取代標點符號。環境變數的值則採用該堆疊實際的容器前綴。因此，名為 `sample` 的專案即使其容器使用自訂前綴，仍會收到 `SAMPLE_PG_CONTAINER`。

這項合約讓私有應用程式得以作為整合測試平台，同時無須將其身分資訊納入框架本身。

維運端（operator-side）的 TypeScript 工具可從 `@omnitron-dev/omnitron/operations` 匯入 `createDaemonClient`、`ExecutionService`、`RemoteDeployer`、`buildBundle`、`archiveBundle` 與 `StackInfrastructureManager`。
這是伺服器／CLI 進入點：請避免將其打包進瀏覽器套件（browser bundles），並由背景服務在其保存庫中保留傳輸憑證。一般情況下，執行與追蹤部署仍應透過常規 CLI 與 Console 的 Pipeline 介面進行。

### 驗證部署回執 {#deployment-target}

Pipeline 在暫存建置完成後便可能顯示執行成功。若要判斷它是否同時啟用了預期的應用程式，請分別檢查已儲存的目標（target）與執行回執（execution receipt）。`@omnitron-dev/omnitron/deployment-target` 中的輔助函式可回答三個問題。

| 問題 | 檢查項目 |
| --- | --- |
| 這是否為預期的路由？ | `registeredDeploymentTarget` 會從單一無條件、無重試且無相依性的 Xec 步驟讀取 `OMNITRON_DEPLOYMENT_TARGET`。該目標會繫結專案、堆疊、節點 ID、維運者（operator）提交、修訂版本與成品摘要，且節點必須與該步驟相符。 |
| 這是否為經過審查的請求？ | `matchesDeploymentRequest` 會比對執行（run）ID 與 Pipeline ID、預期的定義修訂版本、目標以及選用的審查摘要。參數化執行（parameterized run）不符合資格。 |
| 是否已回報啟用完成？ | `deploymentConfirmed` 要求該次執行與單一 Xec 步驟皆成功、結束代碼為零，且最後一行 JSON 僅包含 `status: "confirmed"` 與相符的 `deployment`。 |

請對限定範圍探索（scoped discovery）的前兩筆結果使用 `checkedDeploymentCatalog`。
它會拒絕來自忽略該範圍之舊版控制器的無關資料列。
已儲存的路由不賦予任何權限。若要查詢目前的處理程序狀態，請參閱[執行中的發行版本](#understand-what-is-built-and-what-is-running)。

## 指令參考 {#command-reference}

| 指令 | 用途 |
| --- | --- |
| `omnitron release build <project>` | 建置鎖定版本的專案與執行時期提交 |
| `omnitron release list` | 列出控制器成品與已記錄的部署歷史 |
| `omnitron release status <project>` | 觀察堆疊配置位置、處理程序狀態與獨立的部署歷史 |
| `omnitron release show <id>` | 檢視提交、閘門與成品 |
| `omnitron release attest <id>` | 記錄堆疊的探測器結果 |
| `omnitron release push <id>` | 上傳至已設定的成品存放區 |
| `omnitron release pull <id>` | 擷取並驗證已儲存的發行版本 |
| `omnitron release prune` | 預覽或執行保留原則修剪 |

在指令後方加上 `--help` 可檢視完整的選項清單。

## 在不損及執行中版本的情況下進行準備 {#prepare-without-damaging-the-running-release}

遠端應用程式安裝會使用依套件版本與產物摘要識別的獨立目錄。重新安裝套件版本不會清除目前正在執行的目錄。若傳輸、封存檔驗證或目標檢查失敗，現有的應用程式檔案會維持原狀。經檢查的發佈版本絕不會在抵達時安裝套件。明確的舊版開發套件組合路徑具有獨立的安裝與引擎檢查；它不是遭拒的已檢查發佈版本的備援路徑。

安裝收據會記錄未變更的應用程式 SDK 與酬載、生產者與消費者身分、精確的執行目標以及實體擁有者繫結。即使 SDK 位元組相符，重複使用其他擁有者的收據仍會遭到拒絕。準備階段不會評估應用程式模組。已安裝的項目必須通過其收據檢查，才能進行啟動引導內省或腳本執行；遺失或遭修改的收據無法在無聲無息中將其轉變為開發應用程式。

對於每個節點，所有選定的產物都必須先成功安裝並完成遷移，才能發佈新的啟動定義。若其中一項準備工作失敗，該節點上的任何候選版本都不會被啟用。先前的成功遷移可能已經提交：這並非跨應用程式資料庫的交易。請使用向後相容的結構描述變更與經過驗證的資料庫備份。

發佈會保留所選部署之外的應用程式定義、更新明確主機升級合約的發佈路徑同時保留其掛鉤，並透過不可分割的檔案替換寫入私有啟動檔案。節點上的私有註冊快照支援在發佈或註冊失敗後還原先前的組態。多檔案發佈可能會中斷；主機升級預檢會拒絕不一致的組態。組態還原本身並不能證明執行中的程序已回復；請檢查應用程式健全狀態與部署結果。

### 領先執行中簽出版本進行建置 {#published-source}

假設乾淨的已註冊簽出需要停留在修訂版 A，而其已發佈分支已準備好進入修訂版 B。對於單次 `xec update stack-auto` 作業，請在獨立的私有原則中的 `builder` 下放置一個 `publishedSource` 物件。它只接受三個欄位。

| 欄位 | 必要證據 |
| --- | --- |
| `localCommit` | A 的完整 SHA。已簽出的分支、其本機分支參照與 HEAD 必須一致。 |
| `commit` | B 的完整 SHA，為衍生自 A 的不同提交。本機遠端追蹤參照與遠端所公告的分支必須都指向 B。 |
| `remoteSha256` | 已核准擷取 URL 的小寫 SHA-256，不含結尾換行字元。遠端必須有一個擷取 URL 與一個相同的推送 URL。 |

核發者會從已驗證的追蹤參照建置乾淨的快照，讓已註冊的簽出與其相依性保持原位。在分派之前若任一修訂版或遠端有所變更，皆會封鎖該次更新。在遺失回覆後進行檢閱、準備、啟用與協調時，請維持相同的原則。後續的分支變更無法告訴您已分派的作業是否已執行。請先檢查其收據，再做出下一個決定。

此模式會排除 `--watch`。若要跟隨本機分支，請省略 `publishedSource`。如需進行後端交接，請另行驗證任何[歷史掛載收據](./backend-handoff.md#historical-mounts)。

### 選擇性測試、核發者建置與離線套件組合 {#selective-tests-and-issuer-builds}

- **選擇性測試預覽與執行：** 在開始建置前，先預覽在固定修訂版上會執行哪些測試閘門：
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  （傳入回傳的 `--test-scope <digest>` 會將建置繫結至該精確選取範圍；請注意，缺少 `--test-base` 歷史紀錄的淺層複製無法證明受影響的集合）。實作選擇性閘門的專案會公開 `scripts/gates.mjs --only=...`。匯入生產者產物的堆疊也可在 `StackReleaseRequirements` 中強制執行 `release.requiredProducerGates`。
- **核發者建置與離線登錄檔套件組合：** 使用 `omnitron release build ... --issuer <node-id> --run-id <uuid>` 將發佈建置委派給已納管的核發者節點（或使用 `omnitron release plan-build ... --capture-for --workflow --issuer ...` 檢查建置計畫）。對於沒有即時登錄檔存取權限的 Linux x64 核發者建置，請透過 `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` 提供已驗證的離線鏡像。
- **離線網頁子樹與原生 `sourceStamp` 驗證：**
  `inspectReleaseArtifact` 會同時驗證靜態網頁建置的 `subtree: { directory, manifestSha256, artifactSha256 }`，以及原生產物的 `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`（`outputsSha256`）。
- **內嵌（Vendored）SDK 採用與回復準備：** 使用 `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` 將乾淨的 Omnitron 修訂版納入專案，並透過 `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` 加以採用。在將消費者堆疊切換至新的登錄檔 SDK 發佈版本之前，請使用 `omnitron sdk registry --prepare <candidate> --previous <checkout> --check` 準備其回復快照。

### 不可變靜態資產集區 {#immutable-static-asset-pools}

為了避免使用者在跨前端部署期間持續開啟分頁而發生 `ChunkLoadError`，請在主機的不可變資產集區 `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` 中保留先前的雜湊資產：

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json
```

每個請求都會宣告 `(project, stack, app)` 擁有者與完整目錄的 SHA-256 資訊清單。發佈會拒絕位元組不同的 URL 衝突、記錄用於當機復原的持久待處理資訊清單，並針對不存在的資產提供帶有 `Cache-Control: no-store` 的真正 `404` 回應（絕不使用 SPA HTML 備援）。伺服器端部署腳本可使用來自 `@omnitron-dev/omnitron/operations` 的 `RemoteDeployer.carryPreviousBuildForward`（依擁有者限定範圍）、`immutableAssetsRoot(owner)` 與 `publishLocalAssets`。

### 在舊站台持續提供流量時暫存閘道 {#prepare-gateway}

對於直接閘道，請在**第一次** Files 傳遞期間請求暫存。從具備已檢閱應用程式原則的已建置控制器簽出版本出發，在準備階段停止，以便在切換前檢查結果。

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

準備階段會在原始站台維持上線的同時驗證候選樹狀結構。現有的準備狀態會保留其原始輸入。在啟用時，`preserve` 轉換會檢查執行中的基礎設施以及已檢閱的來源與目標樹狀結構。退回作業也會檢查選定的世代。

若該發佈版本變更了一個現有的 OpenResty 模組，雙方對等端都必須支援 `--stage-gateway-lua`。請在第一次準備時將它與 `--stage-direct-gateway` 一併納入。在掛載的樹狀結構中，僅允許變更一個模式為 `0644` 的一般 `lua/<name>.lua` 檔案。該目錄必須在同一個閘道容器中維持唯讀掛載。

在保留的停止狀態期間，接收端會驗證已掛載的位元組、測試組態，並在驗證後允許執行一次重新載入。它必須在同一個主程序下觀察到穩定的替換背景工作程序。若遺失回覆或背景工作程序發生漂移，請保留兩個建置、停止紀錄與接收端日誌。先協調該項作業再執行其他動作。切勿重複執行重新載入。

若直接閘道上傳在發佈前遭到拒絕，接收端 CLI 會以 `GATEWAY_UPLOAD_REFUSED` 結束並保留接收端日誌，而不會修改即時選取器或執行中的應用程式。控制器與接收端 CLI 都可以檢閱單次僅限靜態內容的重試：

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

在檢閱與重試時請省略 `--stage-direct-gateway` 與 `--stage-gateway-lua`；Xec 會從準備日誌中復原原始的暫存輸入。檢閱作業會驗證原始請求、接收端上兩個已安裝的應用程式樹狀結構、即時選取器與拒絕證據（協定 1 會檢查單一未經更動且符合封存大小與 SHA-256 的遭拒上傳項目；協定 2 會驗證具型別的拒絕密封）。重試作業僅會暫存靜態樹狀結構，不會重新安裝應用程式、切換選取器或重新載入閘道。

對於保留容器的本機工作樹堆疊，請參閱 [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway)，以依據 Git 提交與即時掛載檔案來檢閱並證明單一本機 `lua/*.lua` 變更。

`omnitron fleet publish-assets` 會另行保留不可變的公開資產。請選擇一個節點 ID 或 `--local`，並透過 `--request` 提供擁有者與已固定的來源清冊。收據會回報新增與重複使用的檔案。這能讓舊的雜湊區塊在切換後仍可供瀏覽器使用。

部署協定會使用以已納管服務帳戶執行的隱藏接收端命令，並在發佈前搭配私有 `0600` 封存描述元（`O_CREAT|O_EXCL|O_NOFOLLOW`，512 MiB 上限）與描述元身分檢查：`omnitron fleet verify-published` 會驗證兩個已安裝的應用程式樹狀結構與擁有者證據；`omnitron fleet probe-static` 會檢查服務帳戶與私有鎖定目錄；`omnitron fleet receive-static` 會透過 stdin 串流並驗證封存檔；`omnitron fleet review-static` 會以唯讀方式檢查拒絕證據；`omnitron fleet select-static` 會檢查或切換直接選取器；而 `omnitron fleet gateway-operation` 則會處理已核准的發佈。請執行經過檢閱的部署工作流程，而非手動呼叫這些背景工作程式。請參閱[主機升級指南](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/HOST-UPGRADES.md)。

對於需要暫存相容相同 SDK 退回發佈版本（`xec recovery-handlers`）、驗證歷史登錄檔遷移程式（`reviewRegistryCliRelease`）以及協調已納管 PostgreSQL 資料擁有者（`xec migrate-release`）的擴充式 PostgreSQL 遷移，請參閱[經檢閱的擴充式 PostgreSQL 遷移](./migrations.md#reviewed-additive-postgres-migrations)。

### 驗證下次常駐程式啟動 {#verify-daemon-startup}

在受控常駐程式升級之前，Omnitron 會將服務清冊與全新常駐程式從磁碟載入的組態進行比較。若缺少應用程式或存在過時的發佈路徑，預檢會在停止常駐程式前失敗。分叉常駐程式的實際 Node 執行檔會被擷取並重複用於受控重新啟動，而不會變更主機的全域 Node 連結。Systemd 升級會保留已擷取單元的執行時期繫結。還原後必須通過應用程式專屬的健全狀態檢查。

未設定執行時期的新節點預設為 Node 22.23.4。部署作業不會全域替換現有的執行時期。升級執行其他軟體的主機時，請檢查應用程式引擎相容性，並使用明確限定範圍的執行時期或監督程式組態。
