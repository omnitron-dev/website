---
id: "zh-tw/omnitron/releases"
slug: "/zh-tw/docs/omnitron/releases"
title: "發布與驗證"
description: "從釘選的專案與執行時期提交建置、驗證成品、在堆疊上進行認證，並保留復原路徑。"
locale: "zh-tw"
canonicalId: "omnitron/releases"
canonicalSha256: "a9e2452d7b24d583"
---

# 發布與驗證 {#releases-and-verification}

`omnitron release` 將建置成品與部署成品分開處理。每次發布會記錄用來建置其應用程式的**專案提交（project commit）**與 **Omnitron 提交（Omnitron commit）**。建置會在乾淨的複製目錄中執行，並儲存其閘門檢查結果、成品與資訊清單。

## 本機 SDK 開發與登錄檔部署 {#local-sdk-development-and-registry-deployments}

為您的工作區[設定套件登錄檔](../getting-started/package-registry.md#project)。為建置執行器提供獨立的讀取權限。在建立發布前，請確認釘選的版本皆可取得。

在您的 pnpm catalog 與產生的登錄檔鎖定檔案中提交確切的平台版本。搭配本機框架簽出目錄時，`omnitron sdk init` 會為取用端儲存庫準備一個小型的 pnpm 勾點（hook）。請提交該勾點及其更新後的鎖定檔案。切換已安裝的相依套件前，請先停止工作樹中的應用程式。在取用端工作區中執行：

```sh
omnitron sdk dev /work/framework --stack dev
```

此指令會建置所選的套件，並驗證它們在各工作區匯入端之間的實體解析路徑。位於 `.omnitron/dev-sdk` 下的私有設定檔會為一般安裝、測試指令與 IDE 提供本機覆寫設定及 pnpm 鎖定資訊。編輯平台程式碼期間請保持此指令持續執行。它會監視原始碼變更、等待建置成功，然後重新整理已具名本機堆疊中啟用監視原則的受影響線上應用程式。Vite 前端可透過正常的 HMR 路徑提供所選套件已建置的模組。省略 `--stack` 可自行控制應用程式重新載入。使用 `--no-watch` 可單獨安裝設定檔。若要恢復監視，請執行 `omnitron sdk dev --stack dev`。已儲存的選擇會持續保留，但監視程式為前景程序：當該指令結束時即會停止。

變更選擇時，系統會先將目前的相依套件安裝與建置輸出保留至 `OMNITRON_DEV_CACHE`。這份復原複本與應用程式資料庫備份分開存放：它讓 `sdk recover` 不需重新建置或再次解析相依套件，即可還原先前的確切 SDK 位元組內容。請將快取置於空間足夠容納所回報保留位元組大小的開發磁碟區上。當選擇已處於作用中狀態時，明確的一次性重建或經過審查的啟動也會保留復原複本。命中 Turbo 快取時仍可能會取代輸出目錄中的檔案。

自 Omnitron 0.4.13 起，每行 SDK 進度訊息都會標示下一個階段，並顯示已完成階段的耗時以及總經過時間。盤點（Inventory）會量測所選檔案；保留（Retention）會複製檔案並檢查複本；驗證（Verification）會重新檢查原始檔案並儲存復原證明。回報的 MiB 數量涵蓋相依套件與產生的輸出檔案。

檔案讀取、輸入檢查與獨立複製均以有限並行度執行。復原證明會依確定性順序記錄內容、權限模式與符號連結。若複製失敗，所有進行中的寫入作業會在私有暫存目錄被移除前先行完成。復原機制會拒絕外部修改或無法確立所有權的中斷寫入。進行復原前請先停止來源取用端；逾時並不能證明舊的寫入程序已經停止。

針對刻意停止的工作樹堆疊，請先確認其上次停止時保留了基礎設施。在該已停止的狀態下取得新的啟動審查，然後將其摘要（digest）傳給 SDK 監視程式：

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

監視程式會建置 SDK 並針對該次停止請求一次啟動。首批確認的應用程式世代會建立 SDK 收據。若回覆遺失，請先檢查回報的狀態再重試。自行管理 HMR 的應用程式（`watch: false`）會分開回報。加上 `--no-watch` 可進行單次經審查的啟動。

`omnitron --json sdk status` 會回報作用中的來源與已驗證的匯入數量。加上 `--stack dev` 可將現有收據與擁有者目前的世代進行比對。
停止使用開發版 SDK 的應用程式後，請選擇符合專案鎖定檔案中發行方式的指令。

| 專案發行方式 | 從開發狀態切回 | 驗證項目 |
| --- | --- | --- |
| npm 套件 | `omnitron sdk registry` | 已安裝版本與 SHA-512 雜湊值符合凍結的登錄檔鎖定檔案。 |
| 已提交的 SDK 封存檔 | `omnitron sdk vendored` | 封存檔 Git blob、鎖定檔案雜湊值、已安裝的套件檔案與遞移框架相依套件皆相符。 |

在根套件資訊清單中將 `omnitron.release.frameworkInput` 設為 `"registry"` 或 `"vendored"`，即可要求發布建置使用該輸入來源。進行 vendored 發布時，請透過 `--omni-commit` 提供完整的框架修訂版號以及用於重現建置的來源儲存庫。建置器會在安裝專案前檢查這些封存檔。若發行方式切換中途遭到中斷，請使用 `omnitron sdk recover`。

## 重建成品 {#rebuilding-an-artifact}

針對特定目標的建置會解析與守護程序相同的堆疊名稱。它會從乾淨簽出目錄中的已註冊目錄讀取 `omnitron.stacks.json`，接著套用 ecosystem 檔案中的宣告，並在名稱衝突時以後者優先。成品選擇、資料庫移轉程式與閘道靜態資源皆會使用該解析後的對應表。無效的堆疊檔案會中止建置。

請註冊包含 ecosystem 設定的目錄。建置器會在所選提交處複製整個儲存庫，並從其已註冊路徑讀取此設定。從該位置起，它會向上尋找直到儲存庫根目錄為止最接近的已提交 `pnpm-lock.yaml`。該鎖定檔案所在的目錄負責相依套件安裝、工作區建置與閘門檢查。巢狀設定可以共用單一程式碼庫（monorepo）的鎖定檔案。資訊清單會將其相對路徑記錄於 `project.directory`。

請將 `@omnitron-dev/titan` 宣告為每個啟動應用程式的執行時期相依套件。封裝期間，建置器會在已安裝的應用程式相依圖中解析其公開進入點。若 Titan 相依套件僅由上層工作區提供，此檢查會在寫入封存檔前失敗。

使用已簽入的鎖定檔案及其釘選的套件管理員，從乾淨的專案與框架提交進行建置。乾淨框架套件中的建置時間戳記為提交時間；發布記錄則會記錄建置實際執行的時間。不含 Git 中繼資料的原始碼匯出檔可透過以完整 Unix 秒數表示的 `SOURCE_DATE_EPOCH` 提供建置時間戳記。CI 會比較兩個獨立編譯與封裝之封存檔的 SHA-256，並驗證變更檔案內容或可執行權限時雜湊值確實會隨之改變。

相同的封存檔雜湊值僅代表交付的位元組一致。它們本身無法識別正在執行的程序，也不能證明為 macOS 建置的原生相依套件能在 Linux 上執行。檢查堆疊時，請搭配啟動收據與目標環境的執行時期進行確認。

### 選擇建置儲存空間 {#choose-build-storage}

原生建置器、發布目錄、成品檢查與清除作業皆使用相同的 `OMNITRON_RELEASES_DIR`。若未設定此變數，發布內容會存放在 `$OMNITRON_HOME/releases`（預設為 `~/.omnitron/releases`）。請在控制器與 CLI 的環境中同時設定此變數，以將原始碼簽出、已安裝的建置相依套件、日誌與成品存放於專用磁碟上。

請先在已掛載的建置磁碟上建立目錄。例如：

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

發布目錄必須為絕對路徑且已事先存在。磁碟無法存取會導致操作失敗；Omnitron 不會建立替代的掛載路徑，也不會退回使用系統磁碟。暫時性建置輸出會使用作業系統暫存根目錄（macOS/Linux 上的 `TMPDIR`，Windows 上的 `TEMP`/`TMP`）下專屬的私有目錄。每個子程序都會取得該私有目錄；正常完成、失敗與取消時皆會將其移除。建置程序異常終止可能會留下暫存資料。當測試需要建立 Unix socket 時，請保持暫存根目錄路徑簡短。`--keep-source` 會保留原始碼簽出目錄，但不會保留暫存檔案。

儲存空間選擇屬於主機層級設定。單次建置的環境變數覆寫無法變更這些路徑。變更目錄並不會自動移轉現有目錄中的資料：請保留其成品與註冊資訊，並在進行任何搬遷時協調正在執行的建置與部署。執行中的控制器必須透過其正常、經審查的啟用流程接收相同的設定。

### 驗證獨立工作複本 {#qualify-a-separate-working-copy}

請在每個簽出目錄中使用專案所釘選的 Node 目標版本與 pnpm 版本來安裝相依套件。維持 `verifyDepsBeforeRun: error`。將整個 `node_modules` 符號連結至另一個簽出目錄會一併重用該簽出目錄的工作區狀態與連結；單憑相符的鎖定檔案並不能使它成為當前簽出目錄的安裝內容。請改為共用套件管理員的[內容定址存放區（content-addressable store）](https://pnpm.io/symlinked-node-modules-structure)。在全新的簽出目錄上，請正常執行專案宣告的檢查：

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

當存放區已包含所有必要套件時，請在安裝時使用 `--offline`。缺少套件即代表前置條件失敗。請保持鎖定檔案、封存檔完整性檢查與允許的建置指令碼完好無缺。直接執行底層測試二進位檔有助於診斷失敗原因，但無法證明正常的套件管理員進入點已通過檢查。原生相依套件必須符合所選的 Node 版本、作業系統與架構。

工作複本檢查涵蓋該次執行期間存在的檔案。若要進行發布，請提交預定使用的原始碼並使用現有的建置器。它會建立全新的複製目錄、從凍結的鎖定檔案進行安裝，並記錄宣告的閘門檢查與成品。針對 vendored 框架封存檔，請提供其完整原始碼修訂版號及包含該修訂版的本機儲存庫；建置器會重現並驗證其位元組內容。重現過程會在停用 Turbo 快取讀取的情況下執行框架所宣告的 `pnpm run build`（包含任何輔助產生／宣告步驟），不會以部分工作清單替代。在進行應用程式安裝或執行閘門檢查前，其結果必須與每個已提交封存檔的 SHA-512 相符。本機 Git 儲存庫即為受支援的來源，不需要先行推送。

目前的 SDK 套件建置會從工作區鎖定檔案解析編譯器。若是歷史版本的 SDK，請在隔離建置器的 `PATH` 中保留該修訂版所需的建置工具。若其建置指令碼會呼叫 `npx`，請包含隨釘選 Node.js 發行版一同提供的 npm CLI。在驗證完整發布前，請先在相同的映像檔中，使用相同的 `PATH` 與網路原則執行該套件宣告的建置。完整建置的收據會識別產生的成品。

隔離的控制器目錄可將驗證註冊資訊與輸出隔絕於正在執行的控制器登錄檔之外。請為該次嘗試建立一個全新目錄、保持其守護程序處於停止狀態，並對這兩個指令使用相同的目錄：

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

請註冊包含 `omnitron.config.ts` 的目錄，該目錄可位於單一程式碼庫（monorepo）的巢狀結構中。請透過工作區 `package.json` 中的 `omnitron.release.gates` 或現有的 `scripts/gates.mjs` 宣告閘門檢查，但切勿兩者並用。若兩者皆未設定，資訊清單會記錄 `not-run`；成品本身並不是測試通過的證明。`OMNITRON_HOME` 只會隔離控制器狀態，不會隔離測試資料庫、應用程式連接埠或外部服務。請為專案的檢查另外設定這些項目。

### 保留套件管理員解析語意 {#keep-package-manager-resolution-semantics}

通過檢查的發行版本會保留從其凍結 lockfile 安裝的正式環境相依性圖譜。建置重用機制會對有效的 pnpm override 規則、其排列順序及本機 override 封存檔內容進行雜湊計算。因此，限定版本的檔案、別名、特定父層選取器及相依性移除皆會納入同一個建置識別中，而無需轉換為其他套件管理員的規則。變更同一路徑下的封存檔位元組會使重用失效；而在另一個暫存路徑執行相同的簽出則不會。本機 override 封存檔必須保留在所選工作區內，並維持其已驗證的位元組內容。

可供 npm 安裝的原始碼套件組合（source bundle）屬於不同的輸出格式，其支援的 override 形式較為受限。特別是 pnpm 的 `parent>child` 僅針對直接子套件，而 npm 的巢狀 override 則會一併影響更深層的後代套件。Omnitron 會拒絕不支援的轉換，而非擴大其影響範圍。限定版本的本機封存檔同樣需要經過檢查的發行版本路徑：

```bash
omnitron release build <project>
```

這會針對所選目標封裝已驗證的安裝圖譜，並不會放寬原始碼、lockfile、封存檔或執行時期的准入檢查。請參閱原生的 [pnpm override 語意](https://pnpm.io/settings/dependency-resolution#overrides) 與 [npm 套件組合 override 語意](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)。

### 將儲存庫識別與憑證分開保存 {#keep-repository-identity-separate-from-credentials}

儲存庫位址會成為 CLI、Console 與匯出清單中的公開建置來源資訊（provenance）。請使用 Git 憑證協助程式（credential helper）或 SSH agent 進行驗證。發行版本建置會在複製或記錄遠端 URL 之前，拒絕包含 HTTP 使用者資訊、密碼、查詢參數或片段（fragment）的遠端位址。一般的 SSH 使用者名稱與本機儲存庫路徑仍受支援。

現有的不安全或格式錯誤清單會回報為 **無效清單（invalid manifest）**，並附上安全的拒絕原因；它不會被顯示為未完成的建置。目錄會扣留其原始中繼資料，包含內嵌的產生端清單。准入檢查會驗證相同的識別資訊，而不會變更其釘選的位元組。請還原已驗證的原始清單，或使用不含憑證的遠端位址建立新的發行版本；編輯已選取的清單會使其摘要（digest）失效。

### 獨立的專案操作 {#independent-project-operations}

專案團隊可透過 CLI 或 Console 中的 **發行版本 → 建置** 提交控制器建置。兩者皆會提交至同一個 Netron 服務。傳回的工作 ID 可跨用戶端識別該項作業。關閉用戶端後，該工作仍會由控制器持續監管。

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

執行 `omnitron --json release preflight` 以檢視已安裝的工具、建置插槽（build slot）與發佈支援狀態。Console 的建置對話方塊會讀取相同的功能資訊，並相容於僅具備單一獨佔建置器的舊版控制器。不同專案可同時進行建置。重複提交會遭到拒絕並傳回現有的工作 ID，請使用該 ID 追蹤或取消該工作。控制器預設最多同時啟動兩個建置，在單一 CPU 的建置器上則為一個。請在執行個體設定中設定 `releaseBuildConcurrency`，以符合 CPU、記憶體、磁碟與測試服務的容量。後續專案會依提交順序排隊等候。取消佇列中的工作會在安裝或執行前將其移除。每個執行中的工作皆擁有獨立的原始碼目錄、記錄檔、處理程序群組（process group）與取消訊號。

排隊中與執行中的工作會顯示在專案的 **發行版本** 檢視頁面中。全域工作區則會顯示跨專案的活躍工作。操作員可取消個別工作；檢視者可檢視工作進度。環境變數覆寫需要管理員權限。工作歷程記錄會保留環境變數名稱，並省略其值。控制器重新啟動後，最終清單會還原執行結果。未完成的工作會被標記為已中斷並可供檢視；若要重試，請重新提交新的工作。

#### 部署合格的發行版本 {#deploy-a-qualified-release}

請在與執行目標相符的機器上進行建置，包括 Node 執行檔、ABI 與 libc。前景 `release build` 進入點支援在沒有運作中控制器的情況下使用隔離的 CI 建置器。已設定且共用的 S3 相容發行版本存放區可在建置器與控制器之間傳遞合格的發行版本。索引會在所有位元組傳輸完成後才發佈。目前的寫入端會依 SHA-256 定址每個承載（payload），並使用條件式 S3 PUT 提交 format 2 索引。在相同 ID 下擁有不同建置的並行發佈者，無法覆寫已勝出的承載。針對同一建置的並行測量結果會與目前索引合併。讀取端會在安裝發行版本之前驗證每個承載與清單。

在啟用 format 2 寫入之前，請先升級會向共用存放區發佈或拉取資料的控制器。目前的讀取端同時接受 format 1。未變更的舊版索引會維持為 format 1；更新其內容或執行修復時，則會發佈已驗證的 format 2 快照。已安裝的應用程式會使用其本機選取的版本。S3 端點必須支援條件式 PUT 與強式 ETag。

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

當控制器宣告已設定的目的地時，**發行版本 → 建置發行版本** 會提供 **將已驗證的建置發佈至共用存放區** 選項。兩個用戶端皆提交相同的工作。發佈作業會在所有關卡（gate）通過且要求的成品建置完成後開始。最終收據（receipt）包含索引的 SHA-256。如果控制器遺失了回應，請檢視該工作並使用 `release push <id>` 來調校同步已完成的建置。隔離的建置器仍可執行前景建置，並從已設定的機器使用 `release push` 發佈其通過檢查的目錄。

**發行版本 → 部署** 與堆疊的發行版本對話方塊支援從目錄選取或輸入確切的發行版本 ID。初始檢查為唯讀操作。**擷取並驗證** 會將遺失的發行版本傳輸至控制器目錄，並重複執行目標准入檢查。準備階段同時會為本機堆疊暫存已安裝的封存檔。位於不同堆疊的操作員若請求同一個遺失的發行版本，將會共用該次下載。未完成的本機目錄會完整保留以供調查。明確執行 `stack start --release` 時可自行從已設定的存放區擷取；自動恢復則會使用已安裝的選取版本。

在啟動期間，互動式 CLI 與 Console 會針對所選的專案、堆疊與發行版本，顯示持續變動的節點與應用程式觀測狀態。在執行繼續進行的同時，該對話方塊仍可開啟堆疊頁面。傳輸完成或進度摘要無法取得，並不代表啟動已定案完成。部署完成後，請檢視啟動收據與應用程式就緒狀態。回復（rollback）會透過相同的准入與啟動操作，切換回上一個已驗證的發行版本。當遷移變更了持續性資料時，請檢查資料庫相容性並保留堆疊專屬的復原點。

建置插槽與部署租約（deployment lease）各自保護不同的資源。在互不重疊的節點上，各專案可獨立部署。不可變部署在共用節點上最多會等待五分鐘，以待已識別的寫入端完成作業。您可在堆疊宣告中將 `settings.deploymentLeaseWaitSeconds` 設定為 0 到 1800；設為 0 時會立即回報資源競爭。`stack progress` 與 Console 部署檢視頁面會顯示遭到佔用的節點及持有租約的堆疊。等待期間，其他已取得的節點將會被釋放。競爭結束後，首次變更前會再次執行新的准入檢查。未解決的遠端命令需要進行檢視。進行不可變部署時，所有目標節點皆必須處於可連線狀態，才能取得各自的租約。

控制平面設計文件說明了共用主機的所有權邊界與失敗情境。[多專案部署稽核與設計](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### 檢視遷移來源資訊 {#inspect-migration-provenance}

應用程式成品會在 `artifacts[].packageSource` 中記錄其所屬的 Git 套件。`migrations` 對應表會識別受追蹤的遷移檔案；`migrationPrograms` 則會識別明確宣告的進入點模組，包含檔名中未帶有 `migrations` 的登錄檔（registry）。

每個已宣告的進入點皆會記錄原始碼路徑、Git blob 與 SHA-256，以及來自實際打包閉包（packed closure）的編譯後路徑與 SHA-256。建置器會採用與部署相同的資料庫所有權與堆疊覆寫設定。搭配 `--for <stack>` 時，它會記錄該堆疊的宣告；若未選取堆疊，則會合併已設定的堆疊並拒絕相互衝突的繫結。它會驗證實體檔案與已提交的原始碼位元組，而不會執行應用程式或遷移程式碼。

程式來源資訊（provenance）並不能證明資料庫中已執行過哪些遷移，也不會盤點每一個匯入的原始碼檔案。新增遷移時，登錄檔可能會隨之變更；其指紋與不可變的遷移檔案對應表是分開記錄的。共用的 Kysera 執行器仍負責比對已套用的遷移主體與資料庫歷程記錄。匯入的應用程式會保留產生端的記錄。較舊成品中若缺少記錄，代表狀態為 **未知**，而空的遷移檔案對應表也不代表不存在遷移程式。

### 在不執行的情況下檢視封存檔 {#inspect-an-archive-without-running-it}

當工具需要離線檢視已編譯的模組、原生二進位檔或靜態資產時，請使用公開的 `@omnitron-dev/omnitron/release-archive` 進入點：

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

請獨立於受檢視的存放區之外，從已審查的發行版本選取項目中取得 `trustedManifestSha256`。回傳結果包含使用端成品、其原始產生端與目標、已驗證的閉包，以及每個請求檔案的大小與 SHA-256。預設存放區可透過 `releasesRoot` 覆寫。

檢視功能會重用發行版本載入、有界擷取（bounded extraction）與完整閉包驗證機制。它接受與檢視機器不同的目標平台，且絕不會匯入應用程式程式碼、啟動擁有者（owner）或記錄安裝狀態。請求的檔案必須為實體一般成員。雜湊計算採用串流處理；啟用 `includeContents` 時，單一檔案上限為 4 MiB，單次請求總上限為 16 MiB。除了啟動進入點之外，最多可請求 64 個檔案。無論成功或失敗，私有的暫存複本皆會被移除。現有完整樹狀結構驗證器的資源限制依然適用。

此機制僅針對受信任的清單證明完整性，並不保證部署權限、是否通過發行關卡、應用程式行為或遷移安全性。若舊版封存檔未記錄編譯後的啟動項目、閉包或目標資訊，將會遭到拒絕。共用載入器會驗證所選發行版本中的所有封存檔，因此若有相鄰成品遺失或損毀，同樣會拒絕檢視。

### 比對執行目標 {#match-the-execution-target}

經過檢查的應用程式封存檔包含其編譯後的程式碼、正式環境相依套件、已安裝的選用套件以及已解析的同級套件（peer dependencies）。請使用目標作業系統、架構、Node 二進位檔與 libc 進行建置。`omnitron release show <release>` 與 **Releases → Built with** 會顯示該目標。較舊的資訊清單會顯示 *Target not recorded*。JSON 輸出亦包含 Node 執行檔摘要。

應用程式擁有其完整的 SDK 與啟動轉接器（bootstrap adapter）。本機與遠端安裝都會保留相同的封存相依關係圖：套件位元組、同級套件、選用相依套件與模組識別均維持建置時所准許的內容。獨立更新的擁有者負責提供程序監督與確切的 Node 執行檔；它不會取代應用程式的 Titan 或 Omnitron 套件。應用程式 SDK 提交紀錄與擁有者提交紀錄屬於各自獨立的識別，兩者可以不同。

兩條路徑皆使用相同的受限封存檔解壓縮與閉包驗證機制。在執行之前，它們會驗證封存檔摘要與大小、編譯後的啟動進入點、私有套件相依圖、完整承載內容（payload）、目標環境以及允許的 Node 選項。經過檢查的傳遞會在離線狀態下執行，不會安裝相依套件或重新繫結相依圖。若發生不相符，系統將拒絕該操作並回報原因；請針對所需目標重新建置，或修復宣告的輸入，而非修改已安裝的封存檔。

遠端准許（admission）與經過檢查的傳遞皆使用相同的已驗證原生擁有者探測器（probe）。它會驗證已註冊的監督程式、執行中的程序、密封的執行時期（sealed runtime），以及私有的 Netron 常駐執行協定 1。該探測器會獨立於控制器與 SSH 登入殼層之外，直接使用擁有者實際的 Node 執行檔來量測目標環境。准許檢查會將平台、架構、Node 版本、原生 ABI、執行檔 SHA-256 與 libc 與每個產出物（artifact）的建置來源進行比對。相同的框架提交紀錄無法取代這項證據；不同的框架提交紀錄是有效的。

接收端後端會從其已認證的執行時期提供解壓縮器；擁有者則提供執行繫結。在傳遞、註冊與啟動之前，系統會檢查擁有者 ID、PID 與控制器世代（epoch）。若遇到未知協定、耦合的常駐程式（daemon）或已變更的授權，系統將拒絕該操作。這些檢查保留了既有的角色與接收端隔離（fencing）要求；它們並非跨節點的交易。較舊的擁有者可以執行應用程式自身相容的 SDK，而無須宣稱支援較新的啟動回條（launch receipt）功能。

選用的 `NODE_OPTIONS=--max-old-space-size=<MiB>` 設定必須與封存檔中記錄的值相符。額外的模組路徑、載入器（loader）與預先載入項目（preload）無法獲得認證。啟動後，擁有者會驗證應用程式進入點、執行時期以及已安裝的檔案樹。啟動回條讓 CLI 與 Console 得以區分傳遞歷史紀錄與程序實際正在執行的版本（release）。

### 解讀遺失回應後的遠端啟動狀態 {#remote-start-evidence}

連線中斷會留下兩個獨立的問題：接收節點是否已啟動應用程式？控制器能否確認目前正在執行哪個版本？在重複執行啟動之前，請先檢查接收端的啟動回條、線上應用程式數量以及應用程式健康狀態。

**自 0.4.16 起提供。** 在遺失 SSH 回應後，控制器可以讀取接收端的限定範圍診斷資訊。它能區分待處理結果、逾時、常駐程式連線遺失以及組態變更。部分啟動可能包含線上應用程式的數量。原始 CLI 輸出會保留在接收節點上。[實作內容](https://github.com/omnitron-dev/omni/commit/bc75156d7ab224a21a0b38d207a3a7e07a3a7e07)

在同一個原始碼修訂版本中，當唯一尚未完成的檢查為首批 Docker 健康探測時，佈建（provisioning）程序最多可等待兩分鐘。在安裝應用程式之前，它會檢查相同的容器識別以及完整的佈建結果。[佈建變更](https://github.com/omnitron-dev/omni/commit/f7966e3b)

### 固定本機堆疊 {#pin-a-local-stack}

本機堆疊可以將其應用程式程式碼與開發人員的簽出複本（checkout）分開保存。其選定的版本會指定未來啟動時使用的封存檔與資訊清單。已註冊專案的組態仍會提供其工作目錄、環境、資料位置與基礎設施。從未選定過版本的堆疊，則會繼續從其工作樹啟動。

准許檢查會將組態的原始碼輸入與版本提交紀錄進行比對。相對匯入（relative import）可能會存取同一儲存庫中任何位置的同級組態或共用檔案；這些檔案與隨附的組態目錄都會納入檢查。被使用的符號連結及其解析後的目標都會同時參與檢查：僅變更連結無法在不知不覺中選取另一個目前位元組相同的組態。每個被使用的連結都必須受到追蹤（包含目錄路徑中的連結）；其解析後的目標必須留在同一儲存庫內，且不能是被忽略的原始碼輸入。相同的規則也適用於隨附組態檔案所使用的連結。未受追蹤或逸出儲存庫的連結、被忽略的目標、位於儲存庫之外的匯入程式碼，以及位於沒有專屬已驗證繫結的 Git 子模組中的原始碼，皆會遭拒絕准許。

輸入清冊（input-inventory）錯誤會立即中止準備作業，而不會暗中縮減受檢查的檔案集合。一般的被忽略執行時期檔案（例如由組態明確讀取的本機端機密資訊），仍屬於執行時期輸入，其位元組不會與版本提交紀錄進行驗證比對。此例外並不代表被忽略的匯入程式碼或受使用符號連結之被忽略目標可獲准許。原始碼回條並不會認證受信任組態程式碼所能讀取的每一個外部檔案或服務。

1. 針對本機執行目標建置專案版本。每個應用程式都需要一個已打包的進入點與完整的正式環境相依關係圖。Bootstrap 應用程式必須自行解析其相容的 Titan 與 Omnitron 轉接器。預設的打包啟動檔為 `dist/bootstrap.js`。請設定應用程式的 `releaseEntry` 來選取其套件內不同的已編譯 JavaScript 檔案。
2. 執行 `omnitron --json stack prepare-release <project> <stack> <release>`。準備作業會驗證封存檔並將其暫存於私有目錄中。此作業可在堆疊提供流量服務時執行。成功的準備作業可能會回報 `prepared: true`、`ok: false`、`state: "requires-stop"`。檔案已就緒，但運作中的應用程式仍在使用先前的程式碼。對於獨立擁有的本機堆疊，`declarations: "refresh-required"` 表示控制器需要先取得來自此特定候選版本的宣告（declarations），才能審查保留項目。管理員可在目前部署提供服務時執行 `omnitron topology refresh <project> <stack> --release <release>`。請檢查任何個別應用程式的擷取失敗項目。再次檢查准許狀態，並執行 `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`，以便在排程停止作業前審查實際資源。需要停止的放置位置（placement）仍會回報該狀態。
3. 從 `omnitron --json stack status <project> <stack>` 記錄目前的選擇狀態，並協議應用程式維護時段。若要讓資料庫與其他堆疊容器保持運作，請先檢閱 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`，接著搭配 `--review <digest>` 執行相同模式。這會停止應用程式、停用自動恢復，並保留基礎設施擁有權與選定的版本。在繼續進行前，請確認每一份停止回條。僅當已檢閱的計畫包含移除容器時，才省略 `--keep-infrastructure`。請保留先前的版本或工作樹以便進行復原。
4. 執行 `omnitron stack start <project> <stack> --release <release>`。驗證應用程式就緒狀態與特定來源的健康檢查。後續的一般啟動（包含控制器復原）都會選取相同的資訊清單。專案重新載入會保留實體版本項目。

控制器會將選定的 ID 與資訊清單 SHA-256 儲存在 SQLite 中。當應用程式定義變更時，擁有者會維持應用程式的隔離狀態。如果擁有者在切換期間遺失確認訊息，請先檢查堆疊，再發出明確的啟動指令以完成操作。已變更或遺失的版本內容會阻擋啟動。

在測試控制器當機復原之前，請先確認新世代的 `execution.recovery.status` 為 `ready`。停止或啟動應用程式會使先前的憑證失效。若在下一個憑證產生前發生當機，常駐擁有者會繼續為其應用程式提供服務，而監督程式則會等待協調（reconciliation）。請參閱[後端當機後的復原](./backend-handoff.md#recovery-after-a-backend-crash)。

若要復原（roll back），請確認受影響的應用程式已停止，並使用先前的版本 ID 執行相同的啟動指令。若原始來源為工作樹，請使用 `omnitron stack start <project> <stack> --working-tree`。此選擇會影響後續的重新啟動。停機期間產生的資料庫遷移、外部寫入與事件都需要專屬的相容性與復原計畫；程式碼復原並不會還原這些資料。

本機固定需要連線至位於 macOS 或 Linux 上的獨立執行擁有者，以及建置時記錄的 Node 執行檔摘要。由另一個控制器擁有的配置（allocation）會從該控制器取得其版本。提供可變工作樹靜態目錄服務的本機閘道器無法使用此版本選擇機制。依賴封存檔外部指令碼或符號連結的應用程式，必須先將該相依項目打包，才能進行固定。

### 變更本機堆疊的應用程式 {#changing-a-local-stacks-applications}

當本機堆疊新增或移除應用程式時，請使用相同的版本準備、經審查的停止與明確啟動流程。未釘選版本的開發堆疊會針對其已註冊的設定使用相同的擁有者合約。擁有者必須宣告 `stoppedStackReconciliation@1`。CLI `stack prepare-release` 與 Console 的版本准入（release admission）會顯示哪些保留的註冊項目將被淘汰。較舊的擁有者會在所選版本變更前，回報所需的擁有者升級。

1. 保留先前的設定、版本與資料復原計畫。準備新的設定與版本，包含任何匯入應用程式的完整生產者封存檔（archive）。僅靠共用 worker 的指令碼雜湊值並無法釘選其匯入的 SDK。
2. 審查並完成**整個舊堆疊**的停止作業。其保留的清冊中包含已從目標設定中移除的應用程式。當資料庫與其他容器必須保留時，請使用 `--keep-infrastructure`。
3. 明確啟動新版本。擁有者會驗證確切的已停止世代、釋放過時的原始碼監看（watch）、更新保留的定義，並淘汰目標圖譜以外的註冊項目。接著它會准入正常的相依性順序啟動流程。日誌、產物（artifact）與基礎設施都會被保留。
4. 驗證每個應用程式所觀測到的版本與健康狀態。在控制器中斷後，請檢查實際的擁有者狀態並明確重試所選的啟動作業。冷復原（cold recovery）會讀取相同的 SQLite 選擇紀錄。開機與自動恢復絕不會自行移除保留的應用程式。

若要回復（rollback），請停止目前的堆疊、還原先前的設定，並明確選擇先前的版本。先前被淘汰的註冊項目會從那些原始的密封產物中重新建立。過時的計畫、未確認的行程結束、未完成的操作或失敗的持久性寫入，都會阻斷該轉換；這不會被視為成功移除。

接著，獨立的開發堆疊即可提供 HMR，而共用服務堆疊則保留其密封的生產者圖譜。拆分現有的混合堆疊時，仍需要對屬於該舊堆疊的所有應用程式執行一次經審查的停止作業。這並不提供持久性、公開的個別應用程式停止或來源選擇功能，也不會讓未經審查所影響共用服務的全堆疊切換變得安全。

### 開發模式與所選版本 {#development-mode-and-a-selected-release}

本機堆疊可以執行其已註冊的工作樹（working tree）或所選版本。本機主機、作為 `cwd` 使用的專案簽出目錄（checkout），以及 `watch: true`，並不代表正在執行的程式碼來自該簽出目錄。請檢查每個應用程式所觀測到的版本識別身分與進入點。封裝後的靜態 Web 伺服器不會執行 Vite 或提供 HMR；編輯簽出目錄並無法更新該伺服器。

目前的持久性選擇會套用至**整個堆疊**。`stack start --working-tree` 會變更其所有應用程式後續的啟動方式，且需要對該堆疊執行經審查的停止作業。`project reread` 會保留所選版本。目前尚未提供在工作樹與版本程式碼之間切換的持久性個別應用程式開關。請勿私下替換已安裝的酬載（payload）或重新定義擁有者項目來模擬此行為：這會繞過選擇機制，且可能在復原時遺失。

可靠的個別應用程式轉換，需要在啟動、重新讀取與診斷中使用相同的持久性來源選擇，並搭配僅限於所選應用程式的擁有者轉換。它必須保留其他行程識別身分、在控制器中斷後依然存活，並保留先前的來源以供回復。在該合約實作並通過驗證之前，包含共用科學服務或正式環境服務的堆疊，絕不能為了修復前端問題而切換至開發模式。

### 使用來自其他專案的應用程式 {#use-an-application-from-another-project}

取用者（consumer）可以釘選來自獨立建置之生產者（producer）版本的單一應用程式。該生產者版本必須已存在於控制器版本存放區中。請使用 `omnitron --json release show <release-id>` 取得其 ID 與確切的 `manifestSha256`；Console 會在 **Releases → Built with → Manifest SHA-256** 下顯示相同的摘要。將這兩個值記錄於取用者設定中：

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

透過一般的 `omnitron release build` 指令建置取用者。它會檢查生產者閘門（gate）、封存檔大小與摘要、凍結進入點、套件來源以及執行目標。缺少這些紀錄的舊版封存檔無法匯入。取用者別名只會變更應用程式在其堆疊中的名稱；它不會重建封存檔或替換生產者的 SDK。取用者會夾帶確切的生產者資訊清單位元組與其封存檔，因此即使獨立的生產者版本日後從存放區移除，它仍可自我包含運作。巢狀匯入會保留每一個生產者參照及其獨立的閘門結果。

在 **Releases → Artifacts** 中，展開應用程式的來源即可檢視其生產者存放庫與提交（commit）、SDK 提交、目標與資訊清單鏈。CLI 文字與 JSON 輸出皆會顯示相同的個別應用程式來源。取用者的頂層來源欄位仍描述其自身的建置。這些是已記錄的建置輸入；目前的啟動觀測資料仍保留於 **Deployment state**。

匯入的應用程式目前使用經驗證的**本機**版本安裝。請依上述方式準備並選擇取用者版本。生產者的 Node 執行檔、ABI 與平台必須符合本機執行擁有者，且其自身的配接器（adapter）與相依套件必須保留在封存檔內。其預設工作目錄為已安裝的套件目錄。明確指定的 `cwd` 可指向外部可變資料，但絕不能從開發簽出目錄重新引入執行時期程式碼或相依套件。`releaseFrom` 項目也不能同時覆寫 `bootstrap`、`script`、`releaseEntry`、`releaseRoot` 或啟用監看器（watcher）。

準備階段會在不執行生產者啟動引導（bootstrap）的情況下驗證程式碼。前置需求與拓撲詳細資訊在透過正常應用程式生命週期取得其宣告之前會維持未知狀態；未解析的匯入將會被明確回報。替換所選版本時，遷移（migration）檢查會比對實際的生產者套件與其現有的遷移檔案。缺少先前的出處紀錄（provenance）或已套用的遷移有所變更，都會阻斷更新。

在佈建（provisioning）或註冊變更之前，會拒絕匯入應用程式的遠端部署。這需要生產者擷取的部署宣告與相容的遠端擁有者；本機匯入並不會授予這些能力。較舊的本機擁有者可能會執行已驗證的套件，但不回報啟動收據。所選版本與經檢查的檔案仍是有用的佐證，但兩者都不會被呈現為已確認的目前行程識別身分。

### 在本機 Docker 服務中掛載版本產物 {#mount-a-release-artifact-in-a-local-docker-service}

當閘道器（gateway）等服務需要使用應用程式產物中所附帶的檔案時，請使用 `infrastructure.artifactVolumes`。例如，閘道器可以提供名為 `web` 之已釘選應用程式的 `dist/public` 目錄：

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

請在 `apps` 中宣告 `web`。當由閘道器提供其檔案且堆疊不應啟動 Web 行程時，請設定 `enabled: false`。版本建置器會包含參照的產物、檢查掛載宣告並記錄任何已宣告的遷移程式。建置第一個取用者版本時，不需要正在執行的堆疊或現有的取用者安裝。

在啟動堆疊之前，請先準備並選擇取用者版本。Omnitron 會驗證已安裝的酬載，並將其目錄以唯讀方式掛載於 `target`。CLI 與 Console 中的堆疊診斷會列出仍在等待選擇的應用程式、服務與目標。在產物尚未安裝前，拓撲即可顯示已宣告的服務。

### 讀取執行中應用程式的來源 {#read-the-executing-applications-origin}

已封裝的應用程式可以使用公開的 `@omnitron-dev/omnitron/runtime` 進入點，將其持久性輸出與啟動時准入的位元組關聯起來。正常的 Omnitron 啟動引導會在急切提供者（eager provider）初始化之前，透過 Titan 相依性注入提供 `RUNTIME_CONTEXT`。這不會讓 Titan 本身增加對 Omnitron 的相依性。

`InstalledRuntimeContext` 具有兩種明確的狀態：

| 狀態 | 意義 | 應用程式行為 |
| --- | --- | --- |
| `verified` | 編譯後的進入點、已安裝的酬載、SDK 繫結、Node 執行檔與允許的選項皆符合私密安裝收據。 | 將生產者與取用者識別身分連同新輸出一併記錄。 |
| `unavailable` | 開發環境或舊版安裝沒有相容的來源合約。 | 回報未知的出處或拒絕需要出處紀錄的操作。 |

格式錯誤的中繼資料、遭變更的酬載或不相符的執行時期會擲出 `RuntimeOriginVerificationError`。這些失敗絕不會變成不可用的內容物件（unavailable context）。經過驗證的啟動引導子行程必須從同一份已檢查的安裝載入編譯後的模組。工作樹開發模式則保留其一般的載入路徑。

經驗證的內容物件包含 `producer`（`ArtifactIdentity`）、`consumer`、`entry`、`payloadSha256`、`executableSha256` 與 `observedAt`。匯入的產物會保留原始生產者的版本、資訊清單、封存檔、專案提交與 SDK 提交。取用者則會分開記錄所選版本與應用程式別名。本機準備與遠端收據產生皆使用相同的來源對應。當相容的擁有者驗證取用者繫結時，CLI 與 Console 會將其應用程式分組於該所選版本底下，並在展開的佐證資料中保留各自的原始生產者。因此，同一個取用者版本中的不同生產者不會被誤認為相互衝突的部署。缺少或格式錯誤的取用者佐證絕不會成為已確認的選擇；舊版啟動收據則保留其原有意義。遠端匯入仍受上述部署限制的約束。

`ownerAttestation` 會明確為 `null`：啟動時的酬載驗證並非行程擁有者的啟動收據，也不是對執行中記憶體的持續驗證。較舊的擁有者可能會執行應用程式，但其啟動識別身分仍維持未回報狀態。應用程式 SDK 無法新增不支援的擁有者能力。

對於獨立的編譯指令碼，請在開始工作前呼叫 `verifyInstalledRuntime(new URL(import.meta.url))`。這會驗證實際的指令碼進入點；環境變數、原始碼簽出目錄的 Git HEAD 與套件版本皆無法替代此驗證。瀏覽器 DTO 可以使用來自 `@omnitron-dev/omnitron/runtime/identity` 的 `ArtifactIdentity`、`assertArtifactIdentity` 與 `parseArtifactIdentity`，而不需匯入檔案系統或行程 API。剖析作業只會驗證這六個識別欄位；它不會准入產物，也不會證明呼叫端提供了真實的中繼資料。

對於資料收集器，請在開啟外部串流之前先使用此內容物件提交擷取工作階段（ingestion session），並在整個下游處理過程中保留該工作階段識別身分。請勿以目前彙總器（aggregator）的執行時期重新標記歷史資料列或其他生產者的訊息。請明確保留缺失的歷史佐證狀態。

### 封裝專案專屬版本 {#package-a-project-specific-release}

當專案新增自身的簽章資訊清單或原生產物時，請使用無介面（headless）的 `@omnitron-dev/omnitron/release-archive` 進入點。請以核准的檔案填充全新的暫存目錄，然後在加入資訊清單之前先產生雜湊值。

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` 會拒絕符號連結（symlink）。封存檔寫入器也支援用於相依性圖譜的內部相對連結、會排序項目、保留可執行位元並移除檔案系統時間戳記。當兩個建置器同時完成時，獨佔建立（exclusive creation）機制會保護現有的版本。

## 建置與檢查 {#build-and-inspect}

註冊專案並提交其 `pnpm-lock.yaml`。所選的專案提交會決定控制器如何取得框架。

- **套件登錄庫。**在工作區 importer 中宣告 `@omnitron-dev/omnitron`。控制器會解析專案的登錄庫設定、比對原始封存檔與 lockfile 的 SHA-512 摘要、驗證其共同的來源提交，並檢查已安裝的套件檔案。不需要同層的 Omnitron 檢出目錄。封存檔必須包含完整的 `gitHead`；缺少此證據的較舊套件無法確立其框架提交。登錄庫憑證屬於套件管理器設定，而非發佈清單。
- **已提交的框架封存檔。**工作區可以在 Git 中釘選本機框架 tarball。請使用 `--omni-commit <sha>` 提供確切的來源提交。發佈建置器會從所選來源獨立建置該提交、將套件內容與封存檔進行比對、檢查其 lockfile SHA-512 摘要，並驗證已安裝的套件檔案。不強制要求任何託管服務商或分支名稱。取用專案所寫入的清單本身無法確立套件來源。
- **連結的檢出目錄。**進行框架開發時，請將工作區連結指向單一 Omnitron 檢出目錄。控制器會從其乾淨的複製目錄建置連結的套件。混用連結套件與登錄庫框架套件會導致建置失敗。

### 讀取建置結果 {#read-the-build-result}

保留的清單表示封裝已完成，並不代表該發佈已通過其檢查。CLI 與 Console 會解讀相同的已記錄閘門與產物結果。僅當所有已記錄的檢查皆通過且沒有產物失敗時，`release build` 才會以 **0** 結束；若有檢查或產物失敗則以 **1** 結束；若缺少檢查或檢查未完成（包含 `--skip-gates`、逾時及遭終止的檢查）則以 **2** 結束。失敗的優先順序高於未完成的檢查。訊號與較早發生的建置例外狀況則維持其一般的非零結束碼。

Console 會將未成功的建置標記為失敗、顯示具體的閘門或產物原因，並保留其發佈 ID、清單、記錄與個別結果以供診斷。通過建置檢查並不會自動授權部署：選取發佈時仍會執行目標端、來源、執行時期、角色與生命週期准入檢查。

### 選擇 SDK 來源 {#choose-an-sdk-source}

儲存庫位置與信任屬於不同層面的考量。Omnitron 使用 Git 而非託管服務商的 API 來檢查來源歷史記錄。GitHub、GitLab、私有伺服器、鏡像與本機儲存庫皆採用相同的契約。官方套件的儲存庫是由其中繼資料提供的預設值，並非平台強制要求。

將專案預設值與現有的發佈閘門一同保留在工作區的 `package.json` 中：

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

`repository` 用於選取實際的 SDK 來源。`ref` 為選填：完整的 `refs/heads/...` 要求確切的提交必須屬於該分支；完整的 `refs/tags/...` 要求必須符合該標籤。省略此欄位並不代表預設為 `main`。設定會從所選的專案提交讀取。選取遵循單一順序：建置覆寫、已提交的 `omnitron.framework`，然後是已鎖定框架套件的儲存庫中繼資料。沒有儲存庫中繼資料的舊版套件會使用建置器套件所宣告的儲存庫。連結開發模式除非明確選取了其他來源，否則會使用其連結的檢出目錄。無效的明確設定會直接失敗，而不會靜默選取其他來源。

刻意指定的單次建置覆寫會取代上述選取結果：

透過 Console 或 RPC 選取其他 SDK 儲存庫或提供任何非空的環境變數覆寫時，必須先具備有效的管理員工作階段，並在建置開始前建立持久的稽核意圖記錄。Git、套件管理器或直譯器的來源指令碼與環境設定，可能會以控制器的作業系統使用者身分執行程式碼。稽核僅會記錄環境變數名稱，絕不會記錄其值。空的環境物件不構成覆寫。維運人員仍可使用已提交的來源設定與現有控制器環境來建置已註冊的專案。本機 CLI 會以呼叫端作業系統使用者的現有存取權限運作；環境驗證依然適用。

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

整合項目與瀏覽器表單可使用 `@omnitron-dev/omnitron/release-source` 中的純函式 `parseFrameworkSource` 來驗證相同的請求。它會回傳 `FrameworkSource` 契約，並拒絕未知欄位、模稜兩可的 ref 與憑證；它不會擷取程式碼或授與建置權限。

Console 的建置對話框在 **SDK source** 下方提供了相同的選項。一般建置不需要額外欄位。CLI 與 Console 會在建置進度中回報所選的儲存庫、ref 與確切的提交。覆寫設定會隨建置請求一同記錄，而產生的清單會保留已解析的儲存庫、確切的提交以及任何必要的 ref。若目前不具管理員存取權限，或較舊的控制器未回報支援此功能，Console 會停用覆寫選項；這些控制器會維持先前的來源選取行為。
憑證必須保留在 Git 的 SSH 代理程式或憑證協助程式中；包含密碼或 HTTP 權杖的 URL 會在記錄請求之前遭到拒絕。

登錄庫下載會使用 pnpm 本身的設定、驗證與 HTTP 用戶端。乾淨的所選工作區提供 `pnpm-workspace.yaml` 與 `.npmrc`；使用者設定則提供憑證，包含僅限使用者的 `tokenHelper` 命令。範圍登錄庫、TLS 與代理伺服器選項遵循與凍結安裝相同的優先順序。下載驗證絕不會執行套件生命週期或 `.pnpmfile` 勾點。原始壓縮位元組必須先符合已提交的 SHA-512，其內容才能用於確立套件身分。

請在一般環境中執行控制器，避免設定 `GIT_DIR` 或 `GIT_OBJECT_DIRECTORY` 等 Git 儲存庫／物件重新導向變數。來源驗證會拒絕這些覆寫，因為它們可能改變實際受檢查的儲存庫。發佈執行器會繼承周遭環境變數鍵。若內部登錄庫請求需要移除某個鍵，該請求會在啟動工作程序之前遭到拒絕；部分環境不會被視為隔離的程序環境。Git 憑證協助程式與 SSH 設定仍可正常使用。

### 從本機來源建置 {#build-from-local-sources}

已註冊專案的本機 Git 檢出目錄會提供所選的提交；複製這些本機輸入時，不需要有可連線的專案託管服務。當 SDK 提交僅存在於建置機器上時，請明確使用本機 SDK 儲存庫：

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

建置器仍會建立乾淨的複製目錄、執行凍結安裝與已宣告的閘門，並驗證封存檔內容。仍必須具備預先準備的相依套件或可存取的登錄庫；選擇本機 Git 並不會讓缺少的套件變得可用。若要進行完全離線的建置，請先備妥這些相依套件及任何閘門測試夾具。

來源發佈是獨立的建置時期觀察項目。本機儲存庫即使尚未發佈至遠端，仍可作為有效的建置輸入。網路失敗或無法取得祖先提交紀錄屬於**未驗證**，而非該提交尚未發佈的證據。僅憑快取的遠端追蹤分支並不足以確立已發佈狀態。堆疊的 `release.requireOnRemote` 原則會決定部署時是否必須確認已發佈至遠端。省略或設為 `false` 時，遠端發佈並非先決條件，但發佈仍須滿足所有其他需求。明確設為 `true` 時則會強制執行，包含匯入的產生端在內。來源覆寫不會跳過閘門、總和檢查碼驗證或該原則。這些狀態絕不代表應用程式正在何處執行。離線使用亦要求所選來源、相依套件與已宣告的閘門皆已在該環境中備妥。

在 Console 中，**Releases → Built with** 與 CLI 命令 `omnitron release show` 會標示框架來源與套件數量。在 CLI 中使用 `--json` 可檢查所記錄的 npm 版本與完整性摘要。在遠端堆疊上，登錄庫發佈需要經過驗證的執行擁有者與相容的 Node 目標環境。其應用程式 SDK 仍維持產生端所識別的確切封裝相依圖，不必與擁有者共用同一個 SDK 提交。僅升級後端可能會讓較舊的擁有者繼續負責管理應用程式。

發佈准入會透過與安裝時相同的已註冊 SSH 憑證、主機驗證及私有 Netron 端點來取得原生證據。它不會從公開的守護程序版本推斷相容性，也不會要求應用程式必須使用控制器的 SDK。目前的遠端受管擁有者探測支援 Linux systemd 安裝；本機安裝則會在本機主機上驗證其常駐擁有者與原生可執行檔。若擁有者或控制器授權變更，該證明便會失效。若擁有者無法使用、目標環境不完整或存在耦合的守護程序，系統會在進行任何遷移或應用程式重新啟動之前予以拒絕。請修復所述的狀況並重複執行發佈檢查；變更建置戳記並無法確立相容性。

釘選 `--project-commit` 即可重現建置。對於連結的來源，`--omni-commit` 用於選取修訂版本。對於登錄庫套件，它會檢查封存檔中已釘選的確切提交。

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` 會為該堆疊的閘道器環境納入靜態套件包。部署時會保留執行中與已停止之閘道器所掛載的建置目錄，包含直接掛載某次建置的較舊閘道器。遺失 `current-<project>-<stack>` 連結並不會指向其他建置：原始掛載仍會受到保護，不會被保留期限清理作業移除。當較新的建置發佈時，現有的瀏覽器分頁仍可繼續存取其帶有內容雜湊的資產。

`--keep-source` 會在建置成功後保留建置複製目錄。`--skip-gates` 會將閘門記錄為未執行；它不會產生適用於需要這些閘門之堆疊的已驗證發佈。

若要將工作區的現有檢查作為發佈閘門執行，請在工作區的 `package.json` 中宣告其指令碼名稱。例如，當這兩個指令碼都存在時，可設定 `"omnitron": {"release": {"gates": ["typecheck", "test"]}}`。每個指令碼都會透過 `pnpm run` 依序執行。失敗或遭中斷的指令碼會使其後的每個閘門都標記為 `not-run`。每個工作區僅能使用一種閘門定義。若專案同時提供此清單與 `scripts/gates.mjs`，驗證將會失敗。

請在部署前讀取閘門結果與產物清單。清單描述了建置的內容；守護程序的稽核軌跡則描述了堆疊所採用的發佈版本。

## 了解已建置內容與正在執行的內容 {#understand-what-is-built-and-what-is-running}

一個專案擁有多個堆疊（stack）。發行版本（release）是已儲存的建置產物，可部署至多個堆疊；建置或下載發行版本並不會啟動任何應用程式。請將以下觀察項目區分清楚：

| 證據 | 所證實的內容 |
| --- | --- |
| 發行清單（Release manifest） | 原始碼提交、建置閘門與打包產物 |
| 目前堆疊清冊（Current stack inventory） | 觀察到的程序狀態、應用程式數量與節點可達性 |
| 最後記錄的部署（Last recorded deployment） | 該堆疊最新的 `stack.start` 稽核紀錄 |
| 證明（Attestation） | 探測器在何時、於哪個堆疊上量測了什麼 |
| Git 發佈快照（Git publication snapshot） | 建置時期記錄的原始碼發佈結果；新建置會查詢所宣告的 origin |

在 Console 中選擇專案並開啟 **Releases**。**Deployment state** 會列出其堆疊、配置位置、執行中／已設定的應用程式數量，以及最後記錄的部署。相同的檢視畫面也會出現在發行版本與堆疊的詳細資料頁中。堆疊與發行版本連結會串連這些檢視畫面。產物清單會計算控制器上、符合所選專案篩選條件的儲存項目，而非使用中部署的數量。**High host load** 會記錄檢查完成時，建置主機的五分鐘平均負載高於其 CPU 核心數的情況；閘門結果仍會分開計算。

例如，`dev: stopped, Apps 0/6` 與 `test: running, Apps 6/6` 描述了兩個已設定的堆疊，其中僅遠端堆疊正在執行。`test` 旁邊的歷史發行版本並不能證明這些程序在後續更新後仍在使用該建置。更新後的擁有者（owner）會回報經過驗證的啟動收據：發行 ID、原始清單 SHA-256、產物 SHA-256、啟動 ID 與驗證時間會隨每筆程序觀察結果一併傳遞。僅當每個觀察到正在執行的應用程式都具備完整且一致的啟動證據時，Console 才會顯示 **Launch release verified**。缺少對等節點、舊版擁有者、互相衝突的清單以及混合發行版本都會明確呈現。收據會識別啟動時准入的產物；它不會持續檢查已載入記憶體中的程式碼。切勿從最後一筆稽核紀錄、目錄名稱或建置快取標記來推斷啟動身分。無法連線的節點或失敗的清冊請求會維持未知狀態，而非已停止或空值。啟動收據信任節點、其程序擁有者與本機檔案系統；它們並非用於防範已遭入侵主機或具備相同作業系統使用者權限之其他程序的簽章遠端證明。

擁有者也會獨立於收據的 `launchId`，回報應用程式目前的 `generation`。當擁有者提供世代編號時，共用讀取器會要求兩者相符。這涵蓋執行緒工作器、程序集區，以及沒有單一主 PID 的純工作器應用程式；`pid: null` 並不代表此類應用程式已停止。子程序替換會使目前的收據失效。對於已安裝的應用程式，自動替換會在衍生新程序前重複原本的可執行檔與載入器環境驗證。一旦成員狀態穩定，擁有者會再次檢查已安裝的發行版本，並僅確認在整個檢查期間觀察到的確切、存活中之監管子程序與集區工作器。檔案變更、准入失敗、遺失工作器或並行停止等情況，皆會將原因明確保留為 **unreported**。因此，正常的工作器回收可以在不重新啟動整個應用程式的情況下重新取得已驗證的收據。部分完成的調整大小作業仍可確認實際成員；就緒狀態與請求的工作器數量仍屬分開的觀察項目。

過期或格式錯誤的世代編號無法透過正數 PID 來補救。未提供世代編號的舊版擁有者會保留其基於 PID 的判讀方式；沒有主 PID 的應用程式則會維持 **unreported**，直到更新後的擁有者能觀察其啟動為止。單靠後端更新無法憑空補齊這項缺失的證據。對於分散式堆疊，每個實體複本都帶有各自的世代編號與收據；彙總列絕不會取代無法使用的複本。

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

這個唯讀指令使用與 Console 相同的模型。結束碼 `0` 表示現有觀察結果足以解析報告；`2` 表示證據不完整，包括未回報的目前發行版本或無法取得的歷史紀錄／清冊；`1` 表示指令執行失敗。JSON 輸出會區分 `inventory`、`history` 與各堆疊的 `runningRelease`。較舊的 `list` 與 `show` JSON 為維持相容性仍保留 `deployedOn`，並以 `deploymentEvidence: "audit-history"` 標明其含義。

當啟動證據缺失或安裝內容可能已變更時，請在堆疊的 Deployment state 列上使用 **Inspect installed files**，或在 CLI 中使用 `--inspect-installed`。這是一項提供給檢視者使用的明確唯讀操作；它永遠不會在狀態輪詢期間執行，也不會重新啟動應用程式。節點會將其讀取動作繫結至擁有者對程序、啟動時間與進入點的最新觀察結果，然後對保留的封存檔與目前的啟動引導程式（bootstrap）計算雜湊。控制器會將封存檔的 SHA-256 **與位元組數**與每個相符的專案清單進行比對。

結果會將保留的基底發行版本與已安裝的修改項目分開呈現。變更過的啟動引導程式或回報為不同的框架建置皆會標示為 **modified**。重複使用的產物可能會符合多個發行版本：所有候選版本都會保持可見並標記為不明確（ambiguous）。相符的啟動引導程式僅為部分安裝檢查；其他檔案與已載入記憶體的內容尚未獲得證實。磁碟觀察結果永遠不會建立啟動收據。遺失封存檔、不支援的節點後端、無法取得的建置戳記、型錄錯誤以及檢查期間發生的變更，都會明確呈現，而不會造成錯誤比對。JSON 會新增一個獨立的 `installed` 集合而不變更 `runningRelease`；出現修改、不明確或不完整的檢查時同樣會以結束碼 `2` 退出。

檢查作業設有上限：每個節點一次掃描、最多 32 個應用程式控制代碼（handle）、每次安裝最多 8 個封存檔、每個封存檔 512 MiB，以及每個節點 2 GiB 的封存檔輸入量。封存子程序有 10 秒的期限與受限的輸出量；節點的磁碟作業有 45 秒的期限。單一堆疊最多檢查 16 個節點，並以 4 個並行請求進行，且會回報因時間預算而被排除的任何節點。較大規模的安裝或缺少來源時，需要進行另外的完整性調查。系統不會接受檢視者提供的任何檔案路徑、環境變數或封存檔內容。

中性的 **History: test** 標籤代表一筆已記錄的部署。**Git: publication recorded** 表示清單記錄了正向的原始碼發佈結果。**Git: unpublished source** 表示記錄了負向結果，包括明確為本機的來源。**Git: unverified** 表示建置器無法確立發佈狀態。這些標籤描述的是原始碼證據，而非在 localhost 上執行、產物儲存庫的上傳狀態，或 Git 伺服器目前的可用性。

新建置會查詢所宣告 origin 目前的分支與標籤。僅憑快取的遠端參照無法確立發佈狀態。較舊的清單會保留其建置器所做的較弱遠端追蹤觀察結果；升級 Console 並不會強化或改寫這些收據。請重新建置以取得新的觀察結果。現有的 `requireOnRemote` 堆疊原則會繼續評估已記錄的結果，因此升級不會悄悄使已釘選的發行版本或回滾操作失效。

匯入的設定會保留其執行時期命名空間。部署狀態會將該命名空間聯結至標準的專案／堆疊，並選擇最新的紀錄。互相衝突的紀錄或無效的時間戳記仍會明確保留為不確定狀態；無需額外註冊專案。

適用於瀏覽器的 `@omnitron-dev/omnitron/release-reading` 進入點會匯出 `readReleaseDeploymentState`、`stackDeploymentHistory` 與 `readSourcePublication` 供其他用戶端使用。它會組合現有的堆疊與稽核 API，而不會佈建、啟動、停止或部署任何項目。

## 相依性身分 {#dependency-identity}

針對本機 SDK 開發，請執行 `omnitron sdk init` 以安裝或升級受管理的 pnpm 勾點（hook）。在開發設定檔中，相對路徑的 `file:` 與 `link:` 覆寫會從取用端工作區進行解析，包含遞移相依性。若要使用已發佈的套件，請執行 `omnitron sdk registry`；若要使用已提交的封存檔，請執行 `omnitron sdk vendored`。

本機搭售包（bundle）會攜帶工作區套件與本機 `file:` 封存檔覆寫。它會向 pnpm 詢問實際生效的覆寫設定、驗證每個封存檔的套件名稱，並將其版本與 SHA-256 記錄於 `BUNDLE.json` 中。目的地會安裝完全相同的位元組。若缺少封存檔或封存檔位於其來源工作區之外，建置將會失敗，而不會悄悄選用已發佈的套件。在搭售包完成前還會再次驗證複本；打包期間若變更封存檔，建置亦會失敗。封存檔內容、解析設定與鎖定檔（lockfile）也會納入應用程式建置快取的計算中，包括同版本的替換。

直接相依性與選用相依性會與遞移取用端使用相同的覆寫設定。登錄檔（registry）版本覆寫也會保留。平台專屬的二進位檔會在目的地上安裝；macOS 的 `node_modules` 目錄樹絕不會複製到 Linux。將相依性套件發佈至 npm 後，請更新其版本與鎖定檔、移除本機封存檔覆寫，並在部署前驗證乾淨安裝。

### 從登錄檔驗證相依性套件 {#promoting-a-dependency-from-npm}

對於協同進行的 Xec 或 Kysera 發行版本，請將每個確切版本與發佈者儲存的 SHA-512 進行比對。已接受的上傳、發佈標籤（distribution tag）與可下載的 tarball 可能會在不同時間點變為可見。請從全新快取依據套件名稱與確切版本下載，以使用與安裝時相同的索引。如果在 npm 接受上傳後此讀取操作傳回 `ETARGET`，請保留原始收據，並在登錄檔索引更新後重試讀取。

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

將下載位元組的 SHA-512 同時與登錄檔完整性資訊（integrity）及準備收據進行比對。一旦整批皆相符，請一併更新清單與鎖定檔。將任何最小發行存續時間（minimum-release-age）的例外設定限制在確切且已驗證的套件版本範圍內。請使用相同的 Node 可執行檔、pnpm 版本與目標，從兩個獨立的乾淨簽出（clean checkout）執行兩次建置。比對執行時期、應用程式封存檔與靜態資產，然後針對目標執行時期測試所產生封存檔的准入驗證。運作中的發行版本註冊仍會繼續參照其原始摘要。

### 追蹤遠端傳輸 {#following-a-remote-transfer}

在專案工作區中開啟 **Deployments**，或執行 `omnitron --json stack progress <project> [stack]`。每次遠端堆疊啟動都會為跨節點的佈建與傳遞指派一個操作 ID。展開 **Transfer details** 即可複製該 ID、時間戳記或所選的發行版本。共用同一台主機與應用程式名稱的兩個堆疊會各自擁有獨立的觀察結果。每個堆疊、節點與應用程式的最新報告會保存在控制器記憶體中。較舊版本的控制器可能會提供不含工作區身分的報告，Console 會將其置於明確的控制項後方。請使用 **Audit** 查看已記錄的啟動作業，並使用 **Releases** 查看程序所載入產物的證據。

## 驗證已連結的原始碼簽出 {#validate-linked-source-checkouts}

開發中的應用程式可以共用同層的 Omnitron 簽出目錄。發行建置器會使用已釘選提交的乾淨複製（clone）來重現該相對配置。應用程式工具可透過僅限 Node 使用的 `@omnitron-dev/omnitron/source-layout` 進入點使用相同的驗證機制：

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

規劃器會拒絕多個外部來源根目錄、非工作區目標，以及逸出隔離建置目錄的配置。工具也必須檢查已安裝的連結與套件清單是否存在。已發佈的相依性不需要同層簽出配置。切勿以允許的連結數量上限來取代這項驗證：新增框架模組並不會改變配置是否可重現。

## 驗證已部署的系統 {#verify-the-deployed-system}

證明（attestation）會記錄探針在指定堆疊上針對某個發行版本所測得的結果。單靠建置成功並無法證明已部署的應用程式能正常運作。

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` 會將該發行版本自身的探針暫存到堆疊的節點上，並在其部署租約下執行。探針實作由專案提供。常駐程式會記錄執行結果以及探針來源的出處資訊。

若要改為提交已收集好的結果：

```bash
omnitron release attest <release-id> --stack test --from result.json
```

請擇一使用輸入模式：`--on-node` 或 `--from`。常駐程式會根據部署歷史紀錄檢查證明的新鮮度。已記錄的探針失敗仍會維持為失敗狀態；儲存結果並不會將其轉變為通過的驗證閘門。

## 在機器之間移動發行版本 {#move-a-release-between-machines}

在常駐程式組態中設定 `releaseStore`，並將其憑證保存於保存庫中。傳輸指令會使用產物儲存庫：

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

拉取操作會在讓發行版本於本機可用之前，先驗證接收到的內容。`--root <dir>` 可變更本機發行版本根目錄。當儲存庫被發現受損時，`push --repair` 會重新寫入物件；這是一項明確的修復操作。

### 建置節點上的私有 S3 {#private-s3-on-a-build-node}

單一 S3 儲存貯體可同時服務位於不同機器上的建置器。當建置器能直接連線時，請使用其 HTTPS 端點。對於繫結至 loopback 的 MinIO 服務，請為位於儲存主機上的建置器設定其本機端點。在其他建置器上，則在常駐程式組態中加入通往同一個儲存貯體的 SSH 路由。Omnitron 會使用 Xec 為每次傳輸開啟私有的轉發通訊端。CLI、建置作業與 Console 都使用相同的組態。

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

SSH 服務帳號只需要對已宣告的數字型 loopback 位址與連接埠進行本機轉發。請將其金鑰限制為僅能存取該目的地，並停用 shell 工作階段、代理轉發、PTY 以及遠端轉發。加密的私鑰可在 `ssh.passphrase` 中指定保存庫項目名稱。啟用路由前，請透過節點註冊或另一條受信任的通道驗證 SSH 伺服器指紋。S3 金鑰會獨立控制存取權限：請將寫入者的權限範圍限定於其專案的物件，並僅授予讀取者擷取已驗證發行版本所需的存取權限。

執行 `omnitron release preflight` 或開啟 **Releases → Build a release** 來檢視已設定的目的地。此項檢查只會讀取組態；請透過發布一個已驗證的發行版本、在另一台主機上拉取並比對索引 SHA-256，來確認實際的傳遞結果。已關閉的 SSH 路由會中止傳輸；重複該操作時會檢查 S3 索引。除非已設定該路由，否則不同機器上的 loopback 端點所指向的是彼此獨立的服務。在引入選用的 SSH 組態或將格式 2 索引寫入共用儲存貯體之前，請先升級所有參與的用戶端。

針對共用儲存庫，請為每個專案的前置詞簽發獨立的寫入者憑證，並為其取用者簽發唯讀憑證。授予寫入者對其專案物件的條件式 PUT 與 GET 權限，並將管理員身分保留在儲存主機上。在指派工作設定檔之前，請先使用合成發行版本驗證存取權限：讀取者必須無法寫入、建置器必須無法寫入其他專案的前置詞，且對已知索引的匿名 GET 也必須失敗。在每台參與主機上執行拉取後，以及在傳輸中斷後，請比對實際的索引摘要與封存檔位元組。

僅限轉發的 OpenSSH 帳號可使用 `AuthenticationMethods publickey`、`AllowTcpForwarding local`、`PermitOpen 127.0.0.1:<s3-port>` 與 `MaxSessions 0`。請為此帳號停用 Unix 通訊端與反向轉發、代理轉發、X11 以及 PTY 配置。為每個節點簽發獨立的金鑰，並讓該帳號可讀取授權公鑰。確認有效的 `sshd -T -C` 原則，並實際測試允許與拒絕的目的地。請將 SSH 憑證與 S3 憑證各自保存在對應節點的保存庫中。

請檢查 S3 伺服器的安全性支援狀態以及其與條件式寫入的相容性。2025 年 9 月的封存版 MinIO Community 映像檔，在廠商公告所記錄的條件下會接受偽造的無簽章尾端寫入。隔離的儲存貯體與私有網路並不會驗證請求簽章。[MinIO 安全公告](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## 保留可復原的產物 {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

若未加上 `--yes`，prune 只會回報將要移除的項目。套用修剪會保護最新部署紀錄中所指名的發行版本。若無法取得該歷史紀錄，或所記錄的發行版本沒有身分識別，正常的套用修剪將會拒絕執行。此項保護機制並不會證明目前的處理程序身分；在刪除之前，請明確保留復原用產物並調查任何帶外部署。

保留產物僅是復原的其中一環。先前的應用程式仍必須與目前的結構描述相容。請參閱[正式環境就緒指南](../deployment/production-readiness.md)。

## 專案工具整合 {#project-tool-integration}

應用程式專屬的探針與帳號工具屬於應用程式儲存庫的一部分。Omnitron 則提供節點傳輸、部署協調以及容器位址。

容器環境會使用 `<PROJECT>_PG_CONTAINER`、`<PROJECT>_REDIS_CONTAINER` 與 `<PROJECT>_GATEWAY_CONTAINER`。命名空間源自已註冊的專案名稱，會轉換為大寫並將標點符號替換為底線。變數值則使用堆疊實際的容器前置詞。因此，名為 `sample` 的專案會收到 `SAMPLE_PG_CONTAINER`，即使其容器使用了自訂前置詞亦然。

這項合約能讓私有應用程式在不將其身分納入框架的前提下，繼續作為整合測試平台。

操作者端的 TypeScript 工具可以從 `@omnitron-dev/omnitron/operations` 匯入 `createDaemonClient`、`ExecutionService`、`RemoteDeployer`、`buildBundle`、`archiveBundle` 與 `StackInfrastructureManager`。這是伺服器／CLI 的進入點：請勿將其納入瀏覽器打包產物中，並讓常駐程式將傳輸憑證保留在其保存庫內。一般的 CLI 與 Console Pipeline 仍是用於執行與追蹤部署的介面。

### 驗證部署收據 {#deployment-target}

Pipeline 在暫存完建置產物後可能會顯示成功完成。若要判斷它是否也啟用了預期的應用程式，請分別檢查已儲存的目標與執行收據。`@omnitron-dev/omnitron/deployment-target` 中的輔助函式可回答三個問題。

| 問題 | 檢查項目 |
| --- | --- |
| 這是預期的路由嗎？ | `registeredDeploymentTarget` 會從單一無條件、無重試且無相依性的 Xec 步驟中讀取 `OMNITRON_DEPLOYMENT_TARGET`。該目標繫結了專案、堆疊、節點 ID、操作者提交、修訂版本與產物摘要。節點必須與該步驟相符。 |
| 這是經過檢閱的請求嗎？ | `matchesDeploymentRequest` 會比對執行與 Pipeline ID、預期的定義修訂版本、目標以及選用的檢閱摘要。參數化執行不符合資格。 |
| 它是否回報了啟用成功？ | `deploymentConfirmed` 要求該次執行與該單一 Xec 步驟皆成功、結束代碼為零，且最後一行 JSON 僅包含 `status: "confirmed"` 與相符的 `deployment`。 |

請針對範圍探索的前兩項結果使用 `checkedDeploymentCatalog`。它會拒絕來自忽略該範圍之較舊控制器的無關資料列。已儲存的路由本身並不賦予任何授權。有關目前的處理程序狀態，請參閱[正在執行的發行版本](#understand-what-is-built-and-what-is-running)。

## 指令參考 {#command-reference}

| 指令 | 用途 |
| --- | --- |
| `omnitron release build <project>` | 建置固定版本的專案與執行時期提交 |
| `omnitron release list` | 列出控制器產物與已記錄的部署歷史紀錄 |
| `omnitron release status <project>` | 觀察堆疊配置、處理程序狀態與獨立的部署歷史紀錄 |
| `omnitron release show <id>` | 檢查提交、驗證閘門與產物 |
| `omnitron release attest <id>` | 為堆疊記錄探針結果 |
| `omnitron release push <id>` | 上傳至已設定的產物儲存庫 |
| `omnitron release pull <id>` | 擷取並驗證已儲存的發行版本 |
| `omnitron release prune` | 預覽或套用保留原則 |

在任一指令上使用 `--help` 即可檢視完整的選項集。

## 在不損及執行中版本的情況下進行準備 {#prepare-without-damaging-the-running-release}

遠端應用程式安裝會使用以套件版本與產物摘要（artifact digest）識別的獨立目錄。重新安裝套件版本不會清除目前正在執行的目錄。若傳輸、封存檔驗證或目標檢查失敗，現有的應用程式檔案會維持原狀。已檢查的版本（checked release）在送達時絕不會安裝套件。明確的舊版開發套件包（bundle）路徑具有獨立的安裝與引擎檢查；它不會作為遭拒的已檢查版本之備援。

安裝收據會記錄未變更的應用程式 SDK 與酬載（payload）、產生者與取用者身分、確切的執行目標，以及實體擁有者繫結。即使其 SDK 位元組相符，重複使用其他擁有者的收據仍會遭到拒絕。準備階段不會評估應用程式模組。已安裝的項目必須先通過其收據檢查，才能進行啟動自我檢查（bootstrap introspection）或指令碼執行；遺失或經修改的收據無法在無聲無息中將其轉變為開發應用程式。

對每個節點而言，所有選定的產物都必須先成功安裝並完成遷移，才會發布新的啟動定義。如果有一項準備失敗，該節點上的任何候選項目都不會被啟用。先前的成功遷移可能已經提交（commit）：這並非跨應用程式資料庫的交易。請使用向後相容的結構描述（schema）變更與經過驗證的資料庫備份。

發布會保留選定部署以外的應用程式定義、更新明確的主機升級合約（host-upgrade contract）之版本路徑同時保留其掛鉤（hook），並透過原子檔案替換寫入私有啟動檔案。節點上的私有註冊快照支援在發布或註冊失敗後還原先前組態。多檔案發布可能會中斷；主機升級預檢（preflight）會拒絕不一致的組態。組態還原本身並不能證明執行中的程序已回復；請檢查應用程式健康狀態與部署結果。

### 超前執行中簽出版本進行建置 {#published-source}

假設一個乾淨的已註冊簽出（checkout）需要停留在修訂版 A，而其已發布分支已準備好進入修訂版 B。針對單次 `xec update stack-auto` 操作，請在獨立的私有原則中於 `builder` 下放入一個 `publishedSource` 物件。它恰好接受三個欄位。

| 欄位 | 必要證據 |
| --- | --- |
| `localCommit` | A 的完整 SHA。已簽出的分支、其本地分支參考（ref）與 HEAD 必須一致。 |
| `commit` | B 的完整 SHA，為衍生自 A 的不同提交。本地遠端追蹤參考與遠端所公告的分支必須同時指向 B。 |
| `remoteSha256` | 經核准之擷取 URL 的小寫 SHA-256，不含結尾換行符號。遠端必須只有一個擷取 URL 與一個相同的推送 URL。 |

簽發者會從已驗證的追蹤參考建置乾淨快照，並將已註冊的簽出與其相依套件保留在原地。在分派前對任一修訂版或遠端的變更都會阻擋更新。在檢閱、準備、啟用以及回覆遺失後的協調（reconciliation）過程中，請保持使用相同的原則。事後的分支變更無法告訴您已分派的操作是否曾經執行。在做出其他決定前，請先檢查其收據。

此模式會排除 `--watch`。省略 `publishedSource` 即可跟隨本地分支。若為後端交接，請另外驗證任何[歷史掛載收據](./backend-handoff.md#historical-mounts)。

### 在舊站台持續服務流量的同時暫存閘道 {#prepare-gateway}

對於直接閘道，請在**首次** Files 交付期間要求暫存。從已建置的控制器簽出搭配經檢閱的應用程式原則開始，在準備階段暫停以於切換前檢查結果。

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

準備階段會在原始站台維持上線的同時驗證候選檔案樹。既有的準備作業會保留其原始輸入。在啟用時，`preserve` 轉換會檢查執行中的基礎設施以及經檢閱的來源與目標樹。返回操作也會檢查所選的世代（generation）。

如果該版本變更了一個既有的 OpenResty 模組，則雙方對等端都必須支援 `--stage-gateway-lua`。在首次準備時請將它與 `--stage-direct-gateway` 一併納入。已掛載樹狀結構中只能變更一個權限模式為 `0644` 的一般 `lua/<name>.lua` 檔案。該目錄必須在同一個閘道容器中維持唯讀掛載。

在保留的暫停期間，接收端會驗證已掛載的位元組、測試組態，並在驗證後允許執行一次重新載入。它必須在同一個主程序（master）下觀察到穩定的替換背景工作程序（worker）。如果缺少回覆或背景工作程序發生漂移，請保留兩個建置版本、暫停記錄與接收端日誌（journal）。在進行其他動作前先協調該操作。切勿重複執行重新載入。

如果直接閘道上傳在發布前遭到拒絕，接收端 CLI 會以 `GATEWAY_UPLOAD_REFUSED` 結束並保留接收端日誌，而不會修改線上選擇器或執行中的應用程式。控制器與接收端 CLI 皆可檢閱單次僅限靜態檔案的重試：

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

在檢閱與重試時請省略 `--stage-direct-gateway` 與 `--stage-gateway-lua`；Xec 會從準備日誌復原原始暫存輸入。檢閱會驗證原始請求、接收端上兩個已安裝的應用程式樹、線上選擇器以及拒絕證據（協定 1 會檢查與封存檔大小及 SHA-256 相符的單一未更動遭拒上傳；協定 2 會驗證具型別的拒絕封章）。重試僅會暫存靜態檔案樹，而不會重新安裝應用程式、切換選擇器或重新載入閘道。

針對具有保留容器的本地工作樹堆疊，請參閱 [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway)，以依據 Git 提交與線上已掛載檔案來檢閱並驗證單一本地 `lua/*.lua` 變更。

`omnitron fleet publish-assets` 會獨立保留不可變的公開資產。請選擇一個節點 ID 或 `--local`，並透過 `--request` 提供擁有者與釘選的來源清冊。收據會回報新增與重複使用的檔案。這能在切換過程中讓舊的雜湊區塊（hashed chunk）持續供瀏覽器存取。

部署協定會使用以已登錄服務帳戶執行的隱藏接收端指令，搭配私有的 `0600` 封存檔描述子（`O_CREAT|O_EXCL|O_NOFOLLOW`，上限 512 MiB）以及發布前的描述子身分檢查：`omnitron fleet verify-published` 會驗證兩個已安裝的應用程式樹與擁有者證據、`omnitron fleet probe-static` 會檢查服務帳戶與私有鎖定目錄、`omnitron fleet receive-static` 會透過 stdin 串流並驗證封存檔、`omnitron fleet review-static` 會以唯讀方式檢查拒絕證據、`omnitron fleet select-static` 會檢查或切換直接選擇器，而 `omnitron fleet gateway-operation` 則處理經核准的發布。請執行經檢閱的部署工作流程，而非手動呼叫這些背景工作指令。請參閱[主機升級指南](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/HOST-UPGRADES.md)。

### 驗證下一次守護程序啟動 {#verify-daemon-startup}

在進行受控守護程序（daemon）升級前，Omnitron 會比對服務中清冊與全新守護程序將會從磁碟載入的組態。遺失的應用程式或過時的版本路徑會在停止守護程序前使預檢失敗。分叉（forked）守護程序的實際 Node 執行檔會被擷取並重複用於受控重新啟動，而不會變更主機的全域 Node 連結。Systemd 升級會保留所擷取單元（unit）的執行時期繫結。還原後必須通過應用程式專屬的健康檢查。

沒有執行時期的新節點預設使用 Node 22.23.4。既有的執行時期不會因部署而被全域替換。升級執行其他軟體的主機時，請檢查應用程式引擎相容性，並使用明確限定範圍的執行時期或監督程式（supervisor）組態。
