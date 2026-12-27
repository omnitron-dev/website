---
id: "zh-tw/omnitron/releases"
slug: "/zh-tw/docs/omnitron/releases"
title: "發佈與驗證"
description: "從固定的專案與執行時期提交建置、驗證成品、在堆疊上進行證明，並保留復原路徑。"
locale: "zh-tw"
canonicalId: "omnitron/releases"
canonicalSha256: "833598c43be96c95"
---

# 發佈與驗證 {#releases-and-verification}

`omnitron release` 將建置成品與部署分離。每次發佈都會記錄用於建置其應用程式的**專案提交**（project commit）與 **Omnitron 提交**（Omnitron commit）。建置會在乾淨的複製目錄中執行，並儲存其關卡（gates）、成品與資訊清單（manifest）。

## 本機 SDK 開發與登錄檔部署 {#local-sdk-development-and-registry-deployments}

為您的工作區[設定套件登錄檔](../getting-started/package-registry.md#project)。為建置執行器提供獨立的讀取權限（reader）。在建立發佈之前，請先驗證固定的版本皆可取得。

在您的 pnpm catalog 中提交確切的平台版本以及產生的登錄檔鎖定檔（lockfile）。若使用本機框架簽出版本，`omnitron sdk init` 會為取用端（consumer）儲存庫準備一個小型 pnpm hook。請提交該 hook 及其更新後的鎖定檔。在切換工作樹應用程式已安裝的相依套件前，請先停止這些應用程式。從取用端工作區執行：

```sh
omnitron sdk dev /work/framework --stack dev
```

此指令會建置所選套件，並驗證其在工作區匯入端（workspace importers）中的實體解析（physical resolution）。位於 `.omnitron/dev-sdk` 下的私人設定檔（private profile）會將本機覆寫與 pnpm 鎖定資訊提供給一般安裝、測試指令與 IDE。在編輯平台期間請保持該指令執行中。它會監看原始碼變更、等待建置成功，然後重新整理已具名本機堆疊中啟用監看原則（watch policy）的受影響線上應用程式。Vite 前端可透過其正常的 HMR 路徑來提供所選套件的已建置模組。若想自行控制應用程式重新載入，請省略 `--stack`。使用 `--no-watch` 可單獨安裝設定檔。若要恢復監看，請執行 `omnitron sdk dev --stack dev`。已儲存的選擇會保留，但監看器是一個前景程序：當該指令結束時它就會停止。

變更選擇時，系統會先將目前的相依套件安裝與建置輸出保留在 `OMNITRON_DEV_CACHE` 中。此復原複本與應用程式資料庫備份是分開的：它讓 `sdk recover` 能還原確切的前一個 SDK 位元組，而無需重新建置或重新解析相依套件。請將快取放在具有足夠空間以容納所回報保留位元組數的開發磁碟區上。當選擇已處於作用中狀態時，明確的單次重新建置或經審核的啟動也會保留復原複本。Turbo 快取命中仍可能會取代輸出目錄中的檔案。

從 Omnitron 0.4.13 開始，每一行 SDK 進度訊息都會指出下一個階段，並同時顯示已完成階段的持續時間與總經過時間。清點（Inventory）會量測所選檔案。保留（Retention）會複製這些檔案並檢查複本。驗證（Verification）會重新檢查原始檔案並儲存復原證明。所回報的 MiB 數量涵蓋相依套件與產生的輸出。

檔案讀取、輸入檢查與獨立複製均以受限並行（bounded concurrency）執行。該證明會以決定性順序記錄內容、權限模式（modes）與符號連結。如果複製失敗，所有進行中的寫入器（writers）會在私人暫存目錄移除前先完成。復原作業會拒絕外部編輯，或無法確立所有權的中斷寫入。進行復原前請先停止原始碼取用端；逾時並不能證明舊的寫入器已經停止。

對於刻意停止的工作樹堆疊，請先確認其上次停止時保留了基礎設施。針對該已停止狀態取得新的啟動審核，然後將其摘要（digest）提供給 SDK 監看器：

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

監看器會建置 SDK 並為該次停止請求一次啟動。首批確認的應用程式世代（generations）會建立 SDK 收據（receipts）。如果回覆遺失，請在重試前先檢查所回報的狀態。自行管理 HMR（`watch: false`）的應用程式會分開回報。加上 `--no-watch` 可進行單次經審核的啟動。

`omnitron --json sdk status` 會回報作用中的來源與已驗證的匯入數量。加上 `--stack dev` 可將現有收據與擁有者目前的世代進行比對。
在停止使用開發版 SDK 的應用程式後，請選擇符合專案鎖定檔中發行方式的指令。

| 專案發行方式 | 從開發模式還原 | 驗證 |
| --- | --- | --- |
| npm 套件 | `omnitron sdk registry` | 已安裝版本與 SHA-512 符合凍結的登錄檔鎖定檔。 |
| 已提交的 SDK 封存檔 | `omnitron sdk vendored` | 封存檔 Git blobs、鎖定檔雜湊值、已安裝套件檔案與遞移框架相依套件皆相符。 |

在根套件資訊清單中將 `omnitron.release.frameworkInput` 設為 `"registry"` 或 `"vendored"`，即可要求發佈建置使用該輸入來源。對於 vendored 發佈，請透過 `--omni-commit` 提供完整的框架修訂版本，並提供用於重現（reproduction）的原始碼儲存庫。建置器會在安裝專案前檢查封存檔。如果發行方式切換中斷，請使用 `omnitron sdk recover`。

## 重新建置成品 {#rebuilding-an-artifact}

指定目標的建置（targeted build）會解析與背景服務（daemon）相同的堆疊名稱。它會從乾淨簽出目錄中已註冊的目錄讀取 `omnitron.stacks.json`，然後套用 ecosystem 檔案中的宣告，並在名稱衝突時以 ecosystem 檔案為優先。成品選擇、資料庫遷移程式與閘道靜態資源皆使用該已解析的對應表。無效的堆疊檔案會使建置停止。

請註冊包含 ecosystem 設定檔的目錄。建置器會在選定的提交位置複製整個儲存庫，並從其已註冊的路徑讀取此設定。從該處開始，它會向上尋找直到儲存庫根目錄為止最接近且已提交的 `pnpm-lock.yaml`。該鎖定檔所在的目錄擁有相依套件安裝、工作區建置與關卡執行權限。巢狀設定可以共用 monorepo 的鎖定檔。資訊清單會將其相對路徑記錄在 `project.directory` 中。

請在每個啟動（bootstrap）應用程式中將 `@omnitron-dev/titan` 宣告為執行時期相依套件（runtime dependency）。在封裝期間，建置器會在已安裝的應用程式相依圖中解析其公開進入點。若 Titan 相依套件僅由上層工作區提供，此檢查會在寫入封存檔之前失敗。

請使用已簽入的鎖定檔及其固定的套件管理器，從乾淨的專案與框架提交進行建置。乾淨框架套件中的建置時間戳記為該提交的時間；而發佈記錄則會記載建置實際執行的時間。沒有 Git 中繼資料的原始碼匯出可以整數 Unix 秒數提供 `SOURCE_DATE_EPOCH` 作為建置時間戳記。CI 會比較兩個獨立編譯與封裝的封存檔之 SHA-256，並驗證變更檔案內容或可執行權限時雜湊值會隨之改變。

相同的封存檔雜湊值可識別交付的位元組，但單靠雜湊值本身並不能識別執行中的程序，也不能證明為 macOS 建置的原生相依套件能在 Linux 上執行。檢查堆疊時，請使用啟動收據與目標環境的執行時期。

### 選擇建置儲存空間 {#choose-build-storage}

原生建置器、發佈目錄（release catalog）、成品檢查與清理作業都會使用同一個 `OMNITRON_RELEASES_DIR`。若未設定，發佈資料會存放在 `$OMNITRON_HOME/releases`（預設為 `~/.omnitron/releases`）。請在控制器與 CLI 的環境中都設定此變數，以將原始碼簽出、已安裝的建置相依套件、日誌與成品放在專屬磁碟上。

請先在已掛載的建置磁碟上建立目錄。例如：

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

發佈目錄必須為絕對路徑且已存在。無法使用的磁碟會導致作業失敗；Omnitron 不會建立替代掛載路徑，也不會退回使用系統磁碟。暫存建置輸出會使用作業系統暫存根目錄（macOS/Linux 上為 `TMPDIR`，Windows 上為 `TEMP`/`TMP`）下的唯一私人目錄。每個子程序都會收到該私人目錄；正常完成、失敗與取消時都會將其移除。建置程序若異常終止，可能會留下暫存資料。當測試會建立 Unix sockets 時，請保持暫存根目錄路徑簡短。`--keep-source` 會保留原始碼簽出，但不會保留暫存檔案。

儲存空間的選擇屬於主機層級設定。每次建置的環境變數覆寫無法變更這些路徑。變更目錄並不會遷移現有的目錄清單（catalog）：請保留其成品與註冊資訊，並與進行中的建置及部署協調任何搬遷作業。執行中的控制器必須透過其正常的經審核啟用流程來接收相同的設定。

### 驗證獨立的工作複本 {#qualify-a-separate-working-copy}

在每個簽出目錄中，請使用專案固定的 Node 目標版本與 pnpm 版本來安裝相依套件。請維持 `verifyDepsBeforeRun: error`。將整個 `node_modules` 符號連結至另一個簽出目錄也會重用該簽出目錄的工作區狀態與連結；單憑鎖定檔相符並不足以使其成為此簽出目錄的安裝。請改為共用套件管理器的[內容定址存放區（content-addressable store）](https://pnpm.io/symlinked-node-modules-structure)。在全新的簽出目錄上，請照常執行專案宣告的檢查：

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

當存放區已包含所有必要套件時，可使用 `--offline` 進行安裝。缺少套件將導致先決條件檢查失敗。請完整保留鎖定檔、封存檔完整性檢查與允許的建置指令碼。直接執行底層測試二進位檔有助於診斷失敗，但無法證明正常的套件管理器進入點已通過。原生相依套件必須符合所選的 Node、作業系統與架構。

工作複本的檢查涵蓋該次執行期間存在的檔案。若要進行發佈，請提交預期的原始碼並使用現有的建置器。它會建立全新的複製目錄、從凍結的鎖定檔進行安裝，並記錄宣告的關卡與成品。對於 vendored 框架封存檔，請提供其完整的原始碼修訂版本以及包含該版本的本機儲存庫；建置器會重現並驗證其位元組。重現過程會執行框架宣告的 `pnpm run build`（包含任何輔助產生／宣告步驟），並停用 Turbo 快取讀取。它不會以部分任務清單替代。在應用程式安裝或關卡執行之前，結果必須符合每個已提交封存檔的 SHA-512。
本機 Git 儲存庫即為受支援的來源，不需要先推送（push）。

目前的 SDK 套件建置會從工作區鎖定檔解析編譯器。對於歷史版本的 SDK，請將該修訂版本所需的建置工具保留在隔離建置器的 `PATH` 中。如果其建置指令碼會呼叫 `npx`，請包含隨附於固定 Node.js 發行版的 npm CLI。在驗證完整發佈之前，請在相同的映像檔中、以相同的 `PATH` 與網路原則執行該套件宣告的建置。完整建置的收據會識別產生的成品。

隔離的控制器目錄可將驗證註冊與輸出隔離在執行中控制器的登錄檔之外。請為該次嘗試建立一個全新的目錄，讓其背景服務保持停止狀態，並對這兩個指令使用同一個目錄：

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

請註冊包含 `omnitron.config.ts` 的目錄，該目錄可位於 monorepo 的巢狀子目錄中。透過工作區 `package.json` 中的 `omnitron.release.gates` 或現有的 `scripts/gates.mjs` 來宣告關卡，切勿兩者並用。若兩者皆無，資訊清單會記錄為 `not-run`；擁有成品並不代表測試已通過。`OMNITRON_HOME` 僅隔離控制器狀態，不會隔離測試資料庫、應用程式連接埠或外部服務。請為專案的檢查另外設定這些項目。

### 保留套件管理器的解析語意 {#keep-package-manager-resolution-semantics}

經過檢查的發行版本會保留從其凍結鎖定檔（frozen lockfile）安裝的正式環境相依性圖表。建置重用機制會對實際生效的 pnpm 覆寫規則、規則順序以及本機覆寫封存檔內容進行雜湊計算。因此，限定版本的檔案、別名、特定父層選取器以及相依性移除都會參與同一個建置識別，而無須轉換為其他套件管理器的規則。在相同路徑下變更封存檔位元組會使重用失效；而在另一個暫存路徑執行相同的簽出則不會。本機覆寫封存檔必須保留在所選的工作區內，並維持其已驗證的位元組。

可透過 npm 安裝的原始碼套件組合（source bundle）則是另一種輸出產物，其支援的覆寫形式較為受限。特別是 pnpm 的 `parent>child` 僅針對直接子相依性，而 npm 的巢狀覆寫還會影響更深層的後代相依性。Omnitron 會拒絕不支援的轉換，而不是擴大其影響範圍。限定版本的本機封存檔同樣需要經過檢查的發行版本路徑：

```bash
omnitron release build <project>
```

這會為所選目標封裝已驗證的安裝相依性圖表，並不會放寬原始碼、鎖定檔、封存檔或執行時期的准入檢查。請參閱原生的 [pnpm 覆寫語意](https://pnpm.io/settings/dependency-resolution#overrides) 與 [npm 套件組合覆寫語意](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)。

### 將儲存庫身分與憑證分開保存 {#keep-repository-identity-separate-from-credentials}

儲存庫位址會成為 CLI、Console 與匯出清單中的公開建置來源記錄（provenance）。請使用 Git 憑證輔助程式或 SSH 代理程式進行驗證。發行版本建置會在複製或記錄位址前，拒絕包含 HTTP 使用者資訊、密碼、查詢參數或片段（fragment）的遠端 URL。一般的 SSH 使用者名稱與本機儲存庫路徑則仍受支援。

現有的不安全或格式錯誤的清單會回報為 **無效清單（invalid manifest）**，並附上安全的拒絕原因，而不會顯示為未完成的建置。目錄會扣留其原始中繼資料，包括內嵌的產出端清單。准入檢查會驗證相同的身分資訊，且不會變更其固定的位元組。請還原已驗證的原始清單，或使用不含憑證的遠端位址建立新的發行版本；編輯已選取的清單將會使其摘要值失效。

### 獨立的專案操作 {#independent-project-operations}

專案團隊可以透過 CLI 或 Console 中的 **Releases → Build** 提交控制器建置作業。兩者皆會提交至相同的 Netron 服務。傳回的工作 ID 會在各個用戶端之間識別該項作業；關閉用戶端後，該工作仍會持續由控制器監管。

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

執行 `omnitron --json release preflight` 可檢視已安裝的工具、建置插槽（build slots）以及發佈支援狀態。Console 建置對話方塊會讀取相同的能力資訊，並相容於僅具備單一獨佔建置器的舊版控制器。不同專案可以同時進行建置。重複提交的請求會遭到拒絕，並傳回現有的工作 ID；您可使用該 ID 追蹤或取消該工作。控制器預設最多同時啟動兩個建置作業，在單核心 CPU 建置器上則為一個。請在執行個體設定中設定 `releaseBuildConcurrency`，以配合 CPU、記憶體、磁碟與測試服務的容量。後續的專案會依提交順序排隊等候。取消排隊中的工作會在安裝或執行前將其移除。每個執行中的工作都擁有各自獨立的原始碼目錄、日誌、行程群組與取消訊號。

排隊中與執行中的工作會顯示在專案的 **Releases** 檢視頁面中，全域工作區則會顯示跨專案的進行中工作。操作人員可取消單一工作，檢視人員則可檢視其進度。環境變數覆寫需要管理員權限。工作歷程記錄會保留環境變數名稱，但略過其值。控制器重新啟動後，最終清單會復原該結果。未完成的工作會被標記為已中斷並可供檢視；若要重試，請重新提交新的作業。

#### 部署通過驗證的發行版本 {#deploy-a-qualified-release}

請在與執行目標相符的機器上進行建置，包括 Node 執行檔、ABI 與 libc。前景的 `release build` 進入點支援在沒有運作中控制器的隔離 CI 建置器上執行。已設定的共用 S3 相容發行版本存放區會在建置器與控制器之間傳遞通過驗證的發行版本。索引會在所有位元組均送達後才發佈。目前的寫入端會依 SHA-256 定址每個負載（payload），並使用條件式 S3 PUT 提交格式 2（format 2）索引。在相同 ID 下擁有不同建置的並行發佈端，無法覆寫已勝出的負載；針對同一建置的並行量測結果則會與目前索引合併。讀取端在安裝發行版本前，會驗證每個負載與清單。

在啟用格式 2 寫入之前，請先升級負責從共用存放區發佈或拉取的控制器。目前的讀取端也相容於格式 1。未變更的舊版索引會維持格式 1；更新其內容或執行修復操作則會發佈已驗證的格式 2 快照。已安裝的應用程式會繼續使用其本機選取的項目。S3 端點必須支援條件式 PUT 與強式 ETag（strong ETags）。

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

當控制器宣告已設定的目標存放位置時，**Releases → Build a release** 會提供 **Publish verified build to shared store** 選項。兩個用戶端都會提交相同的工作。當所有關卡（gates）皆通過且所需的產物（artifacts）建置完成後，便會開始發佈。最終收據會包含索引的 SHA-256。如果控制器遺失了回應，請檢視該工作並使用 `release push <id>` 來對帳已完成的建置。隔離的建置器仍可執行前景建置，並從已設定的機器使用 `release push` 發佈其通過檢查的目錄。

**Releases → Deploy** 與堆疊的發行版本對話方塊可接受目錄選取或精確的發行版本 ID。初始檢查為唯讀操作。**Fetch and verify** 會將缺少的發行版本傳輸至控制器目錄，並重複進行目標准入檢查。準備階段也會為本機堆疊暫存已安裝的封存檔。不同堆疊的操作人員若請求相同的缺少發行版本，將會共用該次下載。未完成的本機目錄會保持原樣以便調查。明確執行 `stack start --release` 可自行從已設定的存放區擷取發行版本；自動恢復則會使用已安裝的選取項目。

在啟動期間，互動式 CLI 與 Console 會顯示所選專案、堆疊與發行版本的節點與應用程式狀態變化觀察結果。對話方塊可在執行繼續進行的同時開啟堆疊。傳輸完成或進度摘要無法取得，並不代表啟動已定案。部署完成後，請檢視啟動收據與應用程式就緒狀態。回復（rollback）會透過相同的准入與啟動操作使用前一個通過驗證的發行版本。當遷移變更了持久化資料時，請檢查資料庫相容性並保留堆疊專屬的復原點。

建置插槽與部署租約（deployment leases）各自保護不同的資源。在互不重疊的節點上，各專案可獨立部署。不可變部署在共用節點上最多會等待五分鐘，以待已識別的寫入端完成作業。可在堆疊宣告中將 `settings.deploymentLeaseWaitSeconds` 設為 0 至 1800；設為 0 會立即回報資源爭用。`stack progress` 與 Console 部署檢視頁面會顯示被佔用的節點以及持有該節點的堆疊。在等待期間，其他已取得的節點會先被釋放。解除爭用後，在首次進行變更前會重新執行一次准入檢查。未解決的遠端命令需要進行檢視。若要為不可變部署取得租約，所有目標節點都必須處於可連線狀態。

控制平面設計說明了共用主機的所有權邊界與失敗情境。[多專案部署稽核與設計](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### 檢視遷移來源證明 {#inspect-migration-provenance}

應用程式產物會在 `artifacts[].packageSource` 中記錄其所屬的 Git 套件。`migrations` 對應表會識別受追蹤的遷移檔案；`migrationPrograms` 則會識別明確宣告的進入點模組，包括檔名未包含 `migrations` 的登錄檔（registries）。

每個已宣告的項目都會記錄來源路徑、Git blob 與 SHA-256，以及來自實際封裝閉包（packed closure）的編譯後路徑與 SHA-256。建置器會使用與部署相同的資料庫所有權與堆疊覆寫設定。若指定 `--for <stack>`，則會記錄該堆疊的宣告；若未選取堆疊，則會合併所有已設定的堆疊，並拒絕互相衝突的繫結。它只會驗證實體檔案與已提交的原始碼位元組，而不會執行評估應用程式或遷移程式碼。

程式來源證明並不能證明資料庫中已執行過哪些遷移，也不會盤點每一個匯入的原始碼檔案。新增遷移時登錄檔可能會隨之變更；其指紋（fingerprint）與不可變的遷移檔案對應表是分開記錄的。共用的 Kysera 執行器仍負責將已套用的遷移主體與資料庫歷程記錄進行比對。匯入的應用程式會保留產出端的記錄。舊版產物中缺少的記錄代表 **未知（unknown）**，而空的遷移檔案對應表也無法證明不存在遷移程式。

### 在不執行的情況下檢視封存檔 {#inspect-an-archive-without-running-it}

當工具需要離線檢視編譯後的模組、原生二進位檔或靜態資產時，請使用公開的 `@omnitron-dev/omnitron/release-archive` 進入點：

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

請獨立於受檢視的存放區之外，從已審查的發行版本選取項目取得 `trustedManifestSha256`。回傳結果會包含使用端產物、其原始產出端與目標、已驗證的閉包，以及每個請求檔案的大小與 SHA-256。預設存放區可透過 `releasesRoot` 覆寫。

檢視流程會重複使用發行版本載入、受限解壓縮與完整閉包驗證機制。它允許目標平台與執行檢視的機器不同，且絕對不會匯入應用程式程式碼、啟動擁有者行程或記錄任何安裝。請求的檔案必須是實體的一般成員檔案。雜湊計算採串流方式進行；啟用 `includeContents` 時，每個檔案上限為 4 MiB，每次請求上限為 16 MiB。除了啟動進入點之外，最多可請求 64 個檔案。無論成功或失敗，私有的暫存複本都會被移除。現有的全樹狀結構驗證器（full-tree verifier）之資源限制依然適用。

此機制僅能證明相對於可信任清單的完整性，並不代表具備部署權限、已通過發行版本關卡、應用程式行為正確或遷移安全無虞。缺乏已記錄的編譯啟動進入點、閉包或目標的舊版封存檔會遭到拒絕。共用載入器會驗證所選發行版本中的所有封存檔，因此若同層產物缺失或損毀，檢視操作同樣會遭到拒絕。

### 符合執行目標 {#match-the-execution-target}

經過檢查的應用程式封存檔包含已編譯的程式碼、生產環境相依套件、已安裝的選用套件以及解析後的同層相依套件（peers）。請使用目標作業系統、架構、Node 二進位檔與 libc 建置封存檔。`omnitron release show <release>` 與 **Releases → Built with** 會顯示該目標環境。較舊的資訊清單（manifest）會顯示 *Target not recorded*。JSON 輸出也會包含 Node 執行檔的摘要（digest）。

應用程式擁有自己完整的 SDK 與啟動配接器（bootstrap adapter）。本機與遠端安裝都會保留相同的封存相依性圖譜：套件位元組、同層相依套件、選用相依套件與模組識別都會維持建置時通過准入的狀態。獨立更新的擁有者（owner）會提供處理程序監管與確切的 Node 執行檔，但不會取代應用程式的 Titan 或 Omnitron 套件。應用程式 SDK 提交紀錄與擁有者提交紀錄是彼此獨立的識別，兩者可以不同。

兩條路徑皆使用相同的受限封存解壓縮與閉包驗證。在執行前，它們會驗證封存摘要與大小、已編譯的啟動進入點、私有套件圖譜、完整酬載、目標環境以及允許的 Node 選項。經過檢查的傳遞流程會離線執行，不會安裝相依套件或重新繫結圖譜。若發生不符，操作將遭拒絕並回報原因；請針對所需目標環境重新建置，或修復宣告的輸入，而不要修改已安裝的封存檔。

遠端准入與經過檢查的傳遞會使用相同的已驗證原生擁有者探測（probe）。它會驗證已註冊的監管程式、運作中的處理程序、密封的執行時期與私有的 Netron 常駐執行協定 1。該探測會獨立於控制器與 SSH 登入 shell 之外，使用擁有者實際的 Node 執行檔來量測目標環境。准入機制會將平台、架構、Node 版本、原生 ABI、執行檔 SHA-256 與 libc 與各產物的產生端進行比對。相符的框架提交紀錄無法取代這項證據；不同的框架提交紀錄也是有效的。

接收端後端會從其經過證明的執行時期提供解壓縮器；擁有者則提供執行繫結。在傳遞、註冊與啟動之前，系統會檢查擁有者 ID、PID 與控制器 epoch。未知的協定、耦合的守護行程（daemon）或已變更的授權都會導致操作遭到拒絕。這些檢查保留了現有的角色與接收端隔離（fencing）要求；它們並非跨節點的交易。較舊的擁有者可以執行其應用程式自身的相容 SDK，而無須宣告支援較新的啟動收據（launch-receipt）功能。

選用的 `NODE_OPTIONS=--max-old-space-size=<MiB>` 設定必須與封存檔中記錄的值相符。額外的模組路徑、載入器與預載（preload）項目無法獲得證明。啟動後，擁有者會驗證應用程式進入點、執行時期與已安裝的檔案樹。啟動收據能讓 CLI 與 Console 區分傳遞歷史紀錄與處理程序實際正在執行的版本（release）。

### 在遺失回覆後解讀遠端啟動狀態 {#remote-start-evidence}

連線中斷會留下兩個獨立的問題：接收節點是否已啟動應用程式？控制器能否確認目前正在執行哪個版本？在重複執行啟動前，請先檢查接收端的啟動收據、上線中的應用程式數量與應用程式健康狀態。

在遺失 SSH 回覆後，控制器可以讀取接收端限定範圍的診斷資訊。它能區分待處理結果、逾時、守護行程連線中斷以及組態變更。部分啟動的狀態可能包含已上線的應用程式數量。原始 CLI 輸出則會保留在接收節點上。

當唯一尚未完成的檢查僅剩最初的 Docker 健康探測時，佈建程序最多可等待兩分鐘。在安裝應用程式之前，它會檢查相同的容器識別與完整的佈建結果。

### 固定本機堆疊版本 {#pin-a-local-stack}

本機堆疊可以將其應用程式碼與開發人員的簽出目錄（checkout）分開維護。它所選定的版本會指定未來啟動時所使用的封存檔與資訊清單。已註冊專案的組態仍會提供其工作目錄、環境、資料位置與基礎設施設定。從未選定過版本的堆疊會繼續從其工作樹啟動。

准入機制會將組態的原始碼輸入與版本提交紀錄進行比對。相對匯入可能會存取同一儲存庫中任何位置的同層組態或共用檔案；這些檔案與隨附的組態目錄都會參與檢查。被使用的符號連結及其解析後的目標都會參與檢查：僅變更連結無法在無聲無息中改選另一份目前位元組相同的組態。每個被使用的連結都必須受到追蹤，包括目錄路徑中的連結；其解析後的目標必須留在同一儲存庫內，且不能是被忽略的原始碼輸入。相同規則也適用於隨附組態檔所使用的連結。未追蹤或逸出儲存庫的連結、被忽略的目標、匯入儲存庫外部的程式碼，以及位於沒有自身已驗證繫結的 Git 子模組中的原始碼，皆會遭拒絕准入。

輸入清查錯誤會中止準備程序；它不會悄悄縮減受檢查的檔案集合。一般的被忽略執行時期檔案（例如由組態明確讀取的本機端機密資訊）仍屬於執行時期輸入，其位元組不會與版本提交紀錄進行驗證。這項例外並不會讓被忽略的匯入程式碼或被使用符號連結的被忽略目標獲得准入資格。原始碼收據不會證明受信任的組態程式碼所能讀取的每一個外部檔案或服務。

1. 針對本機執行目標建置專案版本。每個應用程式都需要已封裝的進入點與完整的生產環境相依性圖譜。啟動型應用程式（bootstrap apps）必須自行解析相容的 Titan 與 Omnitron 配接器。預設情況下，封裝後的啟動檔為 `dist/bootstrap.js`。請設定應用程式的 `releaseEntry`，以選取其套件內不同的已編譯 JavaScript 檔案。
2. 執行 `omnitron --json stack prepare-release <project> <stack> <release>`。準備程序會驗證封存檔並將其暫存於私有目錄中。此步驟可在堆疊提供流量的同時執行。成功的準備程序可能會回報 `prepared: true`、`ok: false`、`state: "requires-stop"`，代表檔案已就緒，但運作中的應用程式仍在使用舊的程式碼。對於獨立擁有的本機堆疊，`declarations: "refresh-required"` 表示控制器需要先取得此特定候選版本的宣告（declarations），才能審查保留條件。管理員可在目前部署提供服務時執行 `omnitron topology refresh <project> <stack> --release <release>`，並檢查任何個別應用程式的擷取失敗項目。再次檢查准入狀態，並執行 `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`，在排定停機前先審查實際資源。需要停機的部署配置仍會回報該狀態。
3. 從 `omnitron --json stack status <project> <stack>` 記錄目前的選定版本，並敲定應用程式維護時段。若要維持資料庫與其他堆疊容器持續運作，請先檢視 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`，接著使用 `--review <digest>` 執行相同模式。這會停止應用程式、停用自動恢復，並保留基礎設施擁有權與選定的版本。請在繼續前確認每一份停止收據。僅在已審查的計畫包含移除容器時，才省略 `--keep-infrastructure`。請保留先前的版本或工作樹以供復原使用。
4. 執行 `omnitron stack start <project> <stack> --release <release>`。驗證應用程式就緒狀態與各來源專屬的健康檢查。後續單純的啟動（包含控制器復原）都會選用相同的資訊清單。專案重新載入時會保留實體版本進入點。

控制器會將選定的 ID 與資訊清單 SHA-256 儲存在 SQLite 中。當應用程式定義變更時，擁有者會維持應用程式處於隔離（fenced）狀態。若擁有者在切換期間遺失確認回覆（acknowledgement），請先檢查堆疊狀態，再發出明確的啟動指令以完成操作。已變更或遺失的版本內容會阻擋啟動。

在測試控制器當機復原之前，請先檢查新世代的 `execution.recovery.status` 是否為 `ready`。停止或啟動應用程式會使先前的憑證失效。若在下一個憑證核發前發生當機，常駐擁有者會繼續為其應用程式提供服務，而監管程式則會等待協調（reconciliation）。請參閱[後端當機後的復原](./backend-handoff.md#recovery-after-a-backend-crash)。

若要復原（roll back），請確認受影響的應用程式已停止，並使用先前的版本 ID 執行相同的啟動命令。如果原始來源是工作樹，請使用 `omnitron stack start <project> <stack> --working-tree`。此選擇會影響後續的重啟。停機期間執行的資料庫遷移、外部寫入與到達的事件，都需要各自對應的相容性與復原計畫；僅還原程式碼並不會還原這些資料。

本機版本固定需要位於 macOS 或 Linux 上已連線的獨立執行擁有者，以及建置時記錄的 Node 執行檔摘要。由另一個控制器擁有的配置（allocation）會從該控制器取得其版本。提供可變工作樹靜態目錄的本機閘道器無法使用此版本選擇機制。仰賴封存檔外部指令碼或符號連結的應用程式，必須先封裝該相依項目，才能進行版本固定。

### 變更本機堆疊的應用程式 {#changing-a-local-stacks-applications}

當本機堆疊新增或移除應用程式時，請採用相同的版本準備、經審核停止以及明確啟動流程。未鎖定版本的開發堆疊會對其已註冊的設定套用相同的擁有者合約。擁有者必須宣告 `stoppedStackReconciliation@1`。CLI 的 `stack prepare-release` 與 Console 的版本准入檢查會顯示哪些保留的註冊項目將被淘汰。較舊的擁有者會在選定的版本變更之前回報所需的擁有者升級。

1. 保留先前的設定、版本與資料復原計畫。準備新的設定與版本，包含任何匯入應用程式的完整產生器封存檔。單憑共用 Worker 的腳本雜湊值並無法鎖定其匯入的 SDK。
2. 審核並完成**整個舊堆疊**的停止作業。其保留清冊包含已從目標設定中移除的應用程式。當資料庫與其他容器必須保留時，請使用 `--keep-infrastructure`。
3. 明確啟動新版本。擁有者會驗證確切的已停止世代、釋放過時的原始碼監看器、更新保留的定義，並淘汰目標相依圖之外的註冊項目。接著它會准入正常的相依順序啟動流程。日誌、成品與基礎架構均會保留。
4. 驗證每個應用程式的觀測版本與健康狀態。在控制器中斷之後，請檢查實際的擁有者狀態並明確重試選定的啟動操作。冷復原會讀取相同的 SQLite 選擇紀錄。開機與自動恢復絕不會自行移除保留的應用程式。

若要回滾，請停止目前的堆疊、還原先前的設定並明確選擇其先前的版本。先前被淘汰的註冊項目會從那些原始的密封成品重新建立。過期的計畫、未確認的程序結束、未完成的操作或失敗的持久寫入都會阻擋此轉換；這不會被視為成功的移除。

獨立的開發堆疊即可提供 HMR，同時讓共用服務堆疊維持其密封的產生器相依圖。拆分現有的混合堆疊仍然需要對屬於該舊堆疊的所有應用程式進行一次經審核的停止作業。這並不提供持久且公開的單一應用程式停止或來源選擇機制，也無法在不審核其所影響共用服務的情況下確保整個堆疊切換的安全性。

### 開發模式與選定的版本 {#development-mode-and-a-selected-release}

本機堆疊可以執行其已註冊的工作樹，或執行選定的版本。本機主機、作為 `cwd` 的專案檢出目錄，以及 `watch: true` 並不代表正在執行的程式碼來自該檢出目錄。請檢查每個應用程式的觀測版本識別資訊與進入點。已封裝的靜態網頁伺服器不會執行 Vite 或提供 HMR；編輯檢出目錄中的檔案無法更新該伺服器。

目前的持久選擇會套用至**整個堆疊**。`stack start --working-tree` 會變更該堆疊所有應用程式後續的啟動方式，且需要對該堆疊進行經審核的停止作業。`project reread` 會保留已選定的版本。目前尚無針對單一應用程式在工作樹與版本程式碼之間進行持久切換的機制。請勿私自替換已安裝的酬載或重新定義擁有者項目來模擬此行為：這會繞過選擇機制，且可能在復原時遺失。

可靠的單一應用程式轉換需要在啟動、重讀與診斷中使用相同的持久化來源選擇，並搭配僅限於選定應用程式的擁有者轉換。它必須保留其他程序的識別資訊、在控制器中斷後仍能存活，並保留先前的來源以供回滾。在該合約完成實作與驗證之前，包含共用科學或正式環境服務的堆疊絕不可為了修復前端而切換至開發模式。

### 使用來自其他專案的應用程式 {#use-an-application-from-another-project}

取用端可以鎖定來自獨立建置之產生器版本的單一應用程式。該產生器版本必須已存在於控制器的版本存放區中。使用 `omnitron --json release show <release-id>` 取得其 ID 與確切的 `manifestSha256`；Console 會在 **Releases → Built with → Manifest SHA-256** 底下顯示相同的摘要值。將這兩個值記錄在取用端設定中：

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

透過一般的 `omnitron release build` 指令建置取用端。它會檢查產生器關卡、封存檔大小與摘要、凍結進入點、套件來源與執行目標。沒有這些紀錄的舊版封存檔無法被匯入。取用端別名僅會變更其堆疊中的應用程式名稱；不會重建封存檔或替換產生器的 SDK。取用端會攜帶確切的產生器資訊清單位元組及其封存檔，因此即使獨立的產生器版本事後從存放區中移除，取用端仍能保持自給自足。巢狀匯入會保留每一個產生器參照及其獨立的關卡結果。

在 **Releases → Artifacts** 中，展開應用程式的來源即可查看其產生器儲存庫與提交、SDK 提交、目標與資訊清單鏈。CLI 文字與 JSON 輸出皆會顯示相同的個別應用程式來源資訊。取用端的頂層來源欄位仍描述其自身的建置。這些都是已記錄的建置輸入；目前的啟動觀測結果仍保留在 **Deployment state** 中。

匯入的應用程式目前採用經驗證的**本機**版本安裝。請依上述步驟準備並選擇取用端版本。產生器的 Node 執行檔、ABI 與平台必須與本機執行擁有者相符，且其自身的轉接器與相依套件必須保留在封存檔內。其預設工作目錄為已安裝的套件。明確指定的 `cwd` 可以指向外部可變資料，但絕不可重新引入來自開發檢出目錄的執行時期程式碼或相依套件。`releaseFrom` 項目也不能同時覆寫 `bootstrap`、`script`、`releaseEntry`、`releaseRoot` 或啟用監看器。

準備階段會驗證程式碼而不會執行產生器啟動引導。在透過正常應用程式生命週期取得其宣告之前，前置條件與拓撲詳細資訊仍屬未知；未解析的匯入將會被明確回報。當替換已選定的版本時，遷移檢查會比對實際的產生器套件與其現有的遷移檔案。缺少先前的出處資訊或已套用的遷移有所變更，將會阻擋該次更新。

匯入應用程式的遠端部署會在佈建或註冊變更之前即遭到拒絕。它需要產生器擷取的部署宣告與相容的遠端擁有者；本機匯入並不賦予這些能力。較舊的本機擁有者可能會執行已驗證的套件但不回報啟動收據。已選定的版本與檢查過的檔案仍是有用的證據，但兩者皆不會被呈現為已確認的目前程序識別資訊。

### 在本機 Docker 服務中掛載版本成品 {#mount-a-release-artifact-in-a-local-docker-service}

當閘道器等服務需要使用應用程式成品中所附帶的檔案時，請使用 `infrastructure.artifactVolumes`。例如，閘道器可以提供名為 `web` 之鎖定應用程式的 `dist/public` 目錄：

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

在 `apps` 中宣告 `web`。當由閘道器提供其檔案且堆疊不應啟動 web 程序時，請設定 `enabled: false`。版本建置器會包含所參照的成品、檢查掛載宣告，並記錄任何已宣告的遷移程式。建置第一個取用端版本不需要正在執行的堆疊或既有的取用端安裝。

在啟動堆疊之前，請先準備並選擇取用端版本。Omnitron 會驗證已安裝的酬載，並將其目錄以唯讀方式掛載於 `target`。CLI 與 Console 中的堆疊診斷會指明仍在等待選擇的應用程式、服務與目標。拓撲可以在其成品安裝之前即顯示所宣告的服務。

### 讀取執行中應用程式的來源出處 {#read-the-executing-applications-origin}

已封裝的應用程式可以使用公開的 `@omnitron-dev/omnitron/runtime` 進入點，將其持久輸出與啟動時准入的位元組關聯起來。正常的 Omnitron 啟動引導會在急切提供者初始化之前，透過 Titan 相依性注入提供 `RUNTIME_CONTEXT`。這不會讓 Titan 本身增加對 Omnitron 的相依性。

`InstalledRuntimeContext` 具有兩個明確的狀態：

| 狀態 | 意義 | 應用程式行為 |
| --- | --- | --- |
| `verified` | 已編譯的進入點、已安裝的酬載、SDK 繫結、Node 執行檔與允許的選項皆與私密安裝收據相符。 | 隨同新輸出記錄產生器與取用端識別資訊。 |
| `unavailable` | 開發環境或舊版安裝沒有相容的來源出處合約。 | 回報出處未知，或拒絕需要出處資訊的操作。 |

格式錯誤的中繼資料、經過變更的酬載或不符合的執行時期將會擲出 `RuntimeOriginVerificationError`。這些失敗絕不會退化為無法使用的上下文。經驗證的啟動引導子程序必須從同一個受檢安裝位置載入已編譯的模組。工作樹開發模式則維持其一般的載入路徑。

已驗證的上下文包含 `producer`（`ArtifactIdentity`）、`consumer`、`entry`、`payloadSha256`、`executableSha256` 與 `observedAt`。匯入的成品會保留原始產生器的版本、資訊清單、封存檔、專案提交與 SDK 提交。取用端會分別記錄選定的版本與應用程式別名。本機準備與遠端收據產生會使用相同的來源出處對應。當相容的擁有者驗證取用端繫結時，CLI 與 Console 會將其應用程式分組在該選定版本底下，並在展開的證據中保留每個原始產生器。因此，同一取用端版本中的不同產生器不會被誤認為衝突的部署。缺少或格式錯誤的取用端證據絕不會成為已確認的選擇；舊版啟動收據則保留其原始意義。
遠端匯入仍受上述部署限制的約束。

`ownerAttestation` 會明確設為 `null`：啟動時的酬載驗證並非程序擁有者的啟動收據，也不是對執行中記憶體的持續驗證。較舊的擁有者可能會執行應用程式，但其啟動識別資訊仍處於未回報狀態。應用程式 SDK 無法新增不支援的擁有者能力。

對於獨立的已編譯腳本，請在開始工作前呼叫 `verifyInstalledRuntime(new URL(import.meta.url))`。這會驗證實際的腳本進入點；環境變數、原始碼檢出目錄的 Git HEAD 與套件版本皆無法替代此驗證。瀏覽器 DTO 可以從 `@omnitron-dev/omnitron/runtime/identity` 使用 `ArtifactIdentity`、`assertArtifactIdentity` 與 `parseArtifactIdentity`，而無需匯入檔案系統或程序 API。剖析僅會驗證這六個識別欄位；它不會准入成品，也不會證明呼叫端提供了真實的中繼資料。

對於資料收集器，請在開啟外部串流之前先使用此上下文提交一個擷取工作階段，並在下游處理過程中保留該工作階段識別資訊。請勿使用目前彙總器的執行時期重新標記歷史資料列或其他產生器的訊息。請明確保留缺失的歷史證據。

### 封裝專案特定的版本 {#package-a-project-specific-release}

當專案需要加入自己的簽章資訊清單或原生成品時，請使用無介面的 `@omnitron-dev/omnitron/release-archive` 進入點。請先將核准的檔案填入全新的暫存目錄，再於加入您的資訊清單之前產生雜湊值。

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` 會拒絕符號連結。封存寫入器也支援用於相依圖的內部相對連結、會排序項目、保留可執行位元並移除檔案系統時間戳記。獨佔建立機制會在兩個建置器同時完成時保護現有的版本。

## 建置與檢查 {#build-and-inspect}

註冊專案並提交其 `pnpm-lock.yaml`。所選定的專案提交會決定控制器如何取得框架。

- **套件登錄庫（Package registry）。** 在工作區匯入器中宣告 `@omnitron-dev/omnitron`。控制器會解析專案的登錄庫組態、依據鎖定檔的 SHA-512 摘要檢查原始封存檔、驗證其共同來源提交，並檢查已安裝的套件檔案。不需要在旁建立同層級的 Omnitron 簽出複本。封存檔必須包含完整的 `gitHead`；缺少該證據的較舊套件無法確立其框架提交。登錄庫憑證屬於套件管理器組態，而非發佈資訊清單。
- **已提交的框架封存檔。** 工作區可以在 Git 中釘選本機框架 tarball。請使用 `--omni-commit <sha>` 提供確切的來源提交。發佈建置器會從所選來源獨立建置該提交、比對套件內容與封存檔、檢查其鎖定檔 SHA-512 摘要，並驗證已安裝的套件檔案。不強制要求任何託管服務提供者或分支名稱。使用端專案所撰寫的資訊清單本身無法確立套件來源。
- **連結的簽出複本。** 若進行框架開發，請將工作區連結指向單一 Omnitron 簽出複本。控制器會從其乾淨的複製本建置連結的套件。混用連結與登錄庫的框架套件會導致建置失敗。

### 解讀建置結果 {#read-the-build-result}

保留的資訊清單代表封裝已完成，並不代表該發佈已通過檢查。CLI 與 Console 會解讀相同的已記錄關卡與產物結果。`release build` 僅在所有已記錄的檢查皆通過且沒有產物失敗時才以 **0** 結束；若有檢查或產物失敗則以 **1** 結束；當缺少檢查或檢查未完成時（包含 `--skip-gates`、逾時與遭終止的檢查）則以 **2** 結束。失敗狀態的優先順序高於未完成的檢查。訊號與較早期的建置例外狀況則維持其原有的非零結束代碼。

Console 會將未成功的建置標記為失敗，顯示具體的關卡或產物原因，並保留其發佈 ID、資訊清單、日誌與各項結果以供診斷。建置檢查成功並不代表已授權部署：在選取該發佈時，仍會執行目標端、來源、執行時期、角色與生命週期准入檢查。

### 選擇 SDK 來源 {#choose-an-sdk-source}

儲存庫位置與信任機制是各自獨立的考量。Omnitron 使用 Git 而非託管服務提供者的 API 來檢查原始碼歷史紀錄。GitHub、GitLab、私人伺服器、鏡像站與本機儲存庫皆遵循相同合約。官方套件的儲存庫是由其中繼資料所提供的預設值，並非平台強制要求。

請將專案預設值放在工作區 `package.json` 中現有發佈關卡的旁邊：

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

`repository` 用於指定實際的 SDK 來源。`ref` 為選填：完整的 `refs/heads/...` 要求確切的提交必須屬於該分支；完整的 `refs/tags/...` 要求其必須符合該標籤。省略此欄位並不代表預設為 `main`。組態會從所選定的專案提交中讀取。選取遵循單一順序：建置覆寫、已提交的 `omnitron.framework`，最後才是已鎖定框架套件的儲存庫中繼資料。沒有儲存庫中繼資料的舊版套件會使用建置器套件所宣告的儲存庫。連結開發模式除非明確指定來源，否則會使用其連結的簽出複本。無效的明確組態會直接失敗，而不會靜默改選其他來源。

刻意的單次建置覆寫會取代上述選取結果：

透過 Console 或 RPC 選取其他 SDK 儲存庫，或提供任何非空的環境變數覆寫時，在建置開始前必須具備有效的管理員工作階段與持久化的稽核意圖。Git、套件管理器或直譯器的來源指令碼與環境設定，皆可能以控制器的作業系統使用者身分執行程式碼。稽核僅會記錄環境變數名稱，絕不記錄其值。空的環境物件不構成覆寫。操作員仍可使用已提交的來源設定與現有的控制器環境來建置已註冊的專案。本機 CLI 會以呼叫端作業系統使用者的現有權限運作；環境驗證依然適用。

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

整合工具與瀏覽器表單可使用來自 `@omnitron-dev/omnitron/release-source` 的純函式 `parseFrameworkSource` 來驗證相同的請求。它會回傳 `FrameworkSource` 合約並拒絕未知欄位、模稜兩可的參照與憑證；它不會擷取程式碼或授予建置權限。

Console 的建置對話框會在 **SDK source** 下方公開相同選項。一般建置不需要額外欄位。CLI 與 Console 會在建置進度中回報所選的儲存庫、參照與確切提交。覆寫設定會隨建置請求一併記錄，產生的資訊清單也會保留解析後的儲存庫、確切提交以及任何必要的參照。若目前不具備管理員存取權限，或較舊的控制器未回報支援此功能，Console 會停用覆寫選項；這些控制器會維持先前的來源選取行為。
憑證必須保留在 Git 的 SSH 代理程式或憑證輔助工具中；包含密碼或 HTTP 權杖的 URL 會在記錄請求之前即遭拒絕。

登錄庫下載會使用 pnpm 本身的組態、驗證與 HTTP 用戶端。乾淨的所選工作區會提供 `pnpm-workspace.yaml` 與 `.npmrc`；使用者組態則提供憑證，包含僅限使用者的 `tokenHelper` 指令。範圍登錄庫、TLS 與 Proxy 選項遵循與凍結安裝相同的優先順序。下載驗證絕不會執行套件生命週期或 `.pnpmfile` 掛鉤。原始壓縮位元組必須先符合已提交的 SHA-512，其內容才能用於確立套件身分。

請在未設定 `GIT_DIR` 或 `GIT_OBJECT_DIRECTORY` 等 Git 儲存庫／物件重新導向的一般環境中執行控制器。來源驗證會拒絕這類覆寫，因為它們可能改變實際受檢查的儲存庫。發佈執行器會繼承周遭環境變數鍵。任何要求移除特定環境鍵的內部登錄庫請求，會在啟動工作者前遭到拒絕；部分環境不會被視為隔離的程序環境。Git 憑證輔助工具與 SSH 組態仍可正常使用。

### 從本機來源建置 {#build-from-local-sources}

已註冊專案的本機 Git 簽出複本會提供其所選定的提交；不需要可連線的專案託管服務即可複製這些本機輸入。當 SDK 提交僅存在於建置機器上時，請明確使用本機 SDK 儲存庫：

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

建置器仍會建立乾淨的複製本、執行凍結安裝與已宣告的關卡，並驗證封存檔內容。系統仍需要已備妥的相依套件或可存取的登錄庫；選用本機 Git 並不會讓缺少的套件自動變得可用。若要進行完全離線的建置，請先備妥這些相依套件與任何關卡測試裝置。

來源發佈是一項獨立的建置時期觀察結果。本機儲存庫即使未發佈至遠端，也能作為有效的建置輸入。網路失敗或無法取得祖先紀錄屬於**未驗證**，而非提交未發佈的證據。僅憑快取的遠端追蹤分支並不足以確立發佈狀態。堆疊的 `release.requireOnRemote` 原則會決定部署時是否必須確認遠端發佈。若省略或設為 `false`，則發佈並非先決條件；但發佈版本仍須滿足其他所有要求。明確設為 `true` 時則會強制執行，包含已匯入的產出端。來源覆寫不會略過關卡、總和檢查碼驗證或該項原則。這些狀態絕不代表應用程式正在何處執行。離線使用亦要求所選來源、相依套件與已宣告的關卡皆須在該環境中可用。

在 Console 中，**Releases → Built with** 與 CLI 指令 `omnitron release show` 會標示框架來源與套件數量。在 CLI 上使用 `--json` 可檢查記錄的 npm 版本與完整性摘要。在遠端堆疊上，登錄庫發佈需要經過驗證的執行擁有者與相容的 Node 目標。其應用程式 SDK 仍維持由產出端所標定的確切封裝圖譜，無須與執行擁有者共用相同的 SDK 提交。僅升級後端可能會讓較舊的執行擁有者繼續負責管理應用程式。

發佈准入會透過與安裝相同的已註冊 SSH 憑證、主機驗證與私人 Netron 端點來取得原生證據。它不會從公開守護程序版本推斷相容性，也不要求應用程式使用控制器的 SDK。目前的遠端受管擁有者探測支援 Linux systemd 安裝；本機安裝則會在本機主機上驗證其常駐擁有者與原生可執行檔。擁有者或控制器授權的變更會使該證明失效。若擁有者無法使用、目標環境不完整或守護程序處於耦合狀態，會在進行任何遷移或應用程式重新啟動前遭到拒絕。請修復所指出的狀況並重新執行發佈檢查；變更建置戳記並無法確立相容性。

釘選 `--project-commit` 以重現建置。對於連結來源，`--omni-commit` 用於選取修訂版本。對於登錄庫套件，它會檢查封存檔已釘選的確切提交。

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` 會納入該堆疊閘道器環境所需的靜態套件。部署會保留執行中與已停止閘道器所掛載的建置目錄，包含直接掛載建置的較舊閘道器。缺少 `current-<project>-<stack>` 連結並不會將其辨識為另一個建置：原始掛載仍會受到保護，不會被保留期限清理作業移除。當較新的建置發佈時，現有的瀏覽器分頁仍可繼續存取其以內容雜湊命名的資產。

`--keep-source` 會在建置成功後保留建置複製本。`--skip-gates` 會將關卡記錄為未執行；它不會產生適用於要求這些關卡的堆疊之已驗證發佈。

若要將工作區現有的檢查作為發佈關卡執行，請在工作區 `package.json` 中宣告其指令碼名稱。例如，當兩個指令碼皆存在時，可設定 `"omnitron": {"release": {"gates": ["typecheck", "test"]}}`。每個指令碼會依序透過 `pnpm run` 執行。若某個指令碼失敗或遭中斷，後續每個關卡都會被標記為 `not-run`。每個工作區請僅使用一種關卡定義。同時提供此清單與 `scripts/gates.mjs` 的專案將無法通過驗證。

部署前請閱讀關卡結果與產物清單。資訊清單描述了建置的內容；守護程序的稽核軌跡則描述了堆疊實際採用的發佈版本。

## 了解建置內容與執行狀態 {#understand-what-is-built-and-what-is-running}

一個專案擁有多個堆疊（stack）。發行版（release）是一個已儲存的建置產物，可部署至多個堆疊；建置或下載發行版並不會啟動任何應用程式。請將以下觀測項目分開看待：

| 證據 | 其確認的內容 |
| --- | --- |
| 發行版清單（Release manifest） | 原始碼提交、建置閘門與封裝的產物 |
| 目前堆疊清冊（Current stack inventory） | 觀測到的處理程序狀態、應用程式數量與節點可連線性 |
| 最近一次記錄的部署 | 該堆疊最新的 `stack.start` 稽核紀錄 |
| 證明（Attestation） | 探針在何時、針對哪個堆疊量測了什麼 |
| Git 發布快照 | 建置時期記錄的原始碼發布結果；新建立置會查詢宣告的 origin |

在 Console 中選取專案並開啟 **Releases**。**Deployment state** 會列出其堆疊、配置位置、執行中／已設定的應用程式數量，以及最近一次記錄的部署。相同的檢視畫面也會出現在發行版與堆疊詳細資料頁面中，且堆疊與發行版連結會串聯這些檢視。產物清單計算的是控制器（controller）上在所選專案篩選條件內的儲存空間，而非作用中部署的數量。**High host load** 記錄的是檢查完成時，建置主機的五分鐘平均負載高於其 CPU 核心數的情況；閘門結果仍維持獨立記錄。

例如，`dev: stopped, Apps 0/6` 與 `test: running, Apps 6/6` 描述了兩個已設定的堆疊，其中只有遠端堆疊正在執行。顯示在 `test` 旁的歷史發行版，並不能證明經過後續更新之後，這些處理程序仍然使用該建置。已更新的擁有者（owner）會回報已驗證的啟動回條（launch receipt）：發行版 ID、原始清單 SHA-256、產物 SHA-256、啟動 ID 與驗證時間都會隨每次處理程序觀測一併傳送。只有當每個觀測到的執行中應用程式都具備完整且一致的啟動證據時，Console 才會顯示 **Launch release verified**。缺少對等節點、舊版擁有者、互相衝突的清單以及混合發行版等狀況都會明確顯示。啟動回條識別的是啟動時准許載入的產物；它不會持續檢查已載入記憶體中的程式碼。切勿從最後一筆稽核紀錄、目錄名稱或建置快取標記來推論啟動身分。無法連線的節點或失敗的清冊請求會維持未知（unknown）狀態，而非已停止或空白。啟動回條信任節點、其處理程序擁有者與本機檔案系統；它們並非用於防範已遭入侵主機或具有相同作業系統使用者權限之其他處理程序的已簽章遠端證明。

擁有者也會回報應用程式目前的 `generation`，且此欄位獨立於回條中的 `launchId`。當擁有者提供 generation 時，共用讀取器會要求這些資訊彼此相符。這涵蓋執行緒工作單元（thread worker）、處理程序集區（process pool）以及沒有單一主 PID 的純工作單元應用程式；`pid: null` 並不代表這類應用程式已停止。子處理程序的替換會使目前的回條失效。對於已安裝的應用程式，自動替換會在衍生（spawn）前重複執行原本的可執行檔與載入器環境驗證。一旦成員組成穩定下來，擁有者會再次檢查已安裝的發行版，並僅確認在整個檢查期間觀測到的確切、存活中的監督子程序與集區工作單元。檔案變更、准入失敗、遺失工作單元或並行停止等狀況，都會將原因明確保留為 **unreported**。因此，正常的工作單元回收無須重新啟動整個應用程式，即可重新取得已驗證的回條。部分完成的規模調整可確認實際成員；就緒狀態與請求的工作單元數量仍屬獨立的觀測項目。

過時或格式錯誤的 generation 無法靠正數 PID 來補救。沒有 generation 的較舊擁有者會保留基於 PID 的讀取方式；沒有主 PID 的應用程式則會維持 **unreported**，直到已更新的擁有者能觀測其啟動為止。單靠後端更新無法憑空補齊這項缺失的證據。對於分散式堆疊，每個實體複本都帶有各自的 generation 與回條；彙總列絕不能替代無法使用的複本。

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

這個唯讀命令使用與 Console 相同的模型。結束代碼 `0` 表示可用的觀測結果足以解析出報告；`2` 表示證據不完整，包含未回報的目前發行版或無法取得的歷史紀錄／清冊；`1` 表示命令失敗。JSON 會將 `inventory`、`history` 與各堆疊的 `runningRelease` 分開呈現。較舊的 `list` 與 `show` JSON 會基於相容性保留 `deployedOn`，並透過 `deploymentEvidence: "audit-history"` 標明其含義。

當缺少啟動證據或安裝內容可能已變更時，請使用堆疊 Deployment state 列上的 **Inspect installed files**，或在 CLI 中使用 `--inspect-installed`。這是一項提供給檢視者使用的明確唯讀操作；它絕不會在狀態輪詢期間執行，也絕不會重新啟動應用程式。節點會將其讀取作業繫結到針對處理程序、啟動時間與進入點的最新擁有者觀測結果，接著對保留的封存檔與目前的啟動引導程式（bootstrap）計算雜湊。控制器會將封存檔的 SHA-256 **與位元組數**比對每份相符的專案清單。

結果會將保留的基礎發行版與已安裝的修改項目區分開來。變更過的啟動引導程式或回報不同的框架建置均視為 **modified**。重複使用的產物可能會符合多個發行版：所有候選項目都會維持可見並標記為具歧義。相符的啟動引導程式僅為部分安裝檢查；其他檔案與已載入的記憶體尚未經過驗證。磁碟觀測絕不會建立啟動回條。遺失的封存檔、不支援的節點後端、無法取得的建置戳記、目錄錯誤以及檢查期間發生的變更都會明確呈現，而不會產生錯誤的比對結果。JSON 會在不變更 `runningRelease` 的情況下加入獨立的 `installed` 集合；若存在修改、歧義或不完整的檢查，同樣會以代碼 `2` 結束。

檢查具有資源上限：每個節點一次掃描、最多 32 個應用程式控制代碼、每次安裝八個封存檔、每個封存檔 512 MiB，以及每個節點 2 GiB 的封存檔輸入量。封存子處理程序有 10 秒的期限與受限的輸出量；節點的磁碟作業則有 45 秒的期限。一個堆疊最多檢查 16 個節點並使用四個並行請求，且會回報因時間預算而被排除的任何節點。較大型的安裝或缺少來源的情況則需要另外進行完整性調查。系統不接受檢視者傳入任何檔案路徑、環境變數或封存檔內容。

中性的 **History: test** 標籤代表一筆已記錄的部署。**Git: publication recorded** 表示清單記錄了正面的原始碼發布結果。**Git: unpublished source** 表示其記錄了負面的結果，包含明確為本機的來源。**Git: unverified** 表示建置器無法確立發布狀態。這些標籤描述的是原始碼證據，而非在 localhost 上的執行狀況、產物儲存庫的上傳狀態或 Git 伺服器目前的可用性。

新建立置會查詢所宣告 origin 目前的分支與標籤。單靠快取的遠端參照無法確立發布狀態。較舊的清單會保留其建置器當初所做、強度較弱的遠端追蹤觀測結果；升級 Console 不會強化或改寫這些回條。若要取得新的觀測結果，請重新建置。現有的 `requireOnRemote` 堆疊原則會繼續評估已記錄的結果，因此升級不會在無聲無息中使已釘選的發行版或回溯操作失效。

匯入的設定會保留其執行時期命名空間。部署狀態會將該命名空間聯結至標準的專案／堆疊，並選取最新的紀錄。互相衝突的紀錄或無效的時間戳記會維持明確的不確定狀態；無須額外註冊專案。

瀏覽器安全的 `@omnitron-dev/omnitron/release-reading` 進入點會匯出 `readReleaseDeploymentState`、`stackDeploymentHistory` 與 `readSourcePublication` 供其他用戶端使用。它會組合現有的堆疊與稽核 API，且不會佈建、啟動、停止或部署任何項目。

## 相依套件身分識別 {#dependency-identity}

若要進行本機 SDK 開發，請執行 `omnitron sdk init` 以安裝或升級受管理的 pnpm 勾點（hook）。在開發設定檔中，相對的 `file:` 與 `link:` 覆寫會從取用端工作區解析，包含遞移相依套件。對於已發佈的套件請使用 `omnitron sdk registry`，對於已提交的封存檔請使用 `omnitron sdk vendored`。

本機套件組合會攜帶工作區套件與本機 `file:` 封存檔覆寫。它會向 pnpm 查詢實際生效的覆寫設定、驗證每個封存檔的套件名稱，並將其版本與 SHA-256 記錄於 `BUNDLE.json`。目標端會安裝完全相同的位元組內容。遺失的封存檔或位於其來源工作區之外的封存檔會導致建置失敗，而不會暗中改選已發佈的套件。在套件組合完成前會再次驗證複本；打包期間若變更封存檔也會使建置失敗。封存檔內容、解析設定與鎖定檔亦會納入應用程式建置快取的計算中，包含同版本的替換。

直接相依套件與選擇性相依套件會使用與遞移取用端相同的覆寫。登錄檔版本覆寫也會予以保留。平台專屬的二進位檔案會在目標端安裝；絕不會將 macOS 的 `node_modules` 目錄樹複製到 Linux。將相依套件發佈到 npm 之後，請更新其版本與鎖定檔、移除其本機封存檔覆寫，並在部署前驗證乾淨安裝。

### 從登錄檔驗證相依套件 {#promoting-a-dependency-from-npm}

對於協調發佈的 Xec 或 Kysera 發行版，請將每個確切版本與發佈者儲存的 SHA-512 進行比對。已接受的上傳、發佈標籤與可下載的 tarball 可能會在不同時間點變為可見狀態。請從全新快取依套件名稱與確切版本進行下載，以使用與安裝時相同的索引。若在 npm 接受上傳後此讀取操作傳回 `ETARGET`，請保留原始回條並在登錄檔索引更新時重試讀取。

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

將下載位元組的 SHA-512 同時與登錄檔完整性資訊及準備回條進行比對。待整批資料都相符後，再一併更新清單與鎖定檔。將任何最低發行存在時間例外情況限制在確切且已驗證的套件版本上。使用相同的 Node 可執行檔、pnpm 版本與目標環境，從兩個獨立的乾淨簽出執行兩次建置。比對執行時期、應用程式封存檔與靜態資產，然後針對目標執行時期測試所產生封存檔的准入情況。線上作用中的發行版註冊項目會繼續參照其原始摘要值。

### 追蹤遠端傳輸 {#following-a-remote-transfer}

在專案工作區中開啟 **Deployments**，或執行 `omnitron --json stack progress <project> [stack]`。每次遠端堆疊啟動都會為跨節點的佈建與傳遞指派一個操作 ID。展開 **Transfer details** 即可複製該 ID、時間戳記或所選取的發行版。共用同一主機與應用程式名稱的兩個堆疊會擁有各自獨立的觀測紀錄。每個堆疊、節點與應用程式的最新報告會保留在控制器記憶體中。較早期的控制器可能會提供缺少工作區身分的報告，Console 會將這些報告收在明確的控制項後方。請使用 **Audit** 查看已記錄的啟動作業，並使用 **Releases** 查看處理程序實際載入哪個產物的證據。

## 驗證連結的原始碼簽出 {#validate-linked-source-checkouts}

開發中的應用程式可以共用一個同層級的 Omnitron 簽出。發行版建置器會使用已釘選提交的乾淨複製來重現該相對目錄配置。應用程式工具組亦可透過僅限 Node 環境使用的 `@omnitron-dev/omnitron/source-layout` 進入點執行相同的驗證：

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

規劃器會拒絕多個外部原始碼根目錄、非工作區目標，以及逸出隔離建置目錄的配置。工具組也必須檢查已安裝的連結與套件清單是否存在。已發佈的相依套件不需要同層級簽出配置。切勿以允許的連結數量來取代這項驗證：新增一個框架模組並不會改變配置是否可重現。

## 驗證已部署的系統 {#verify-the-deployed-system}

證明（attestation）會記錄探針（probe）針對指定堆疊（stack）上的某個發佈版本（release）所量測的結果。
僅有建置成功，並不足以證明已部署的應用程式可正常運作。

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` 會在該堆疊的節點上暫存發佈版本本身的探針，並於其部署租約（deployment lease）下執行。探針的實作由專案提供。
守護程式（daemon）會記錄執行結果以及探針來源的出處資訊（provenance）。

若要改為提交已收集好的結果：

```bash
omnitron release attest <release-id> --stack test --from result.json
```

請擇一使用輸入模式：`--on-node` 或 `--from`。守護程式會依據部署歷史檢查證明的新鮮度。已記錄的探針失敗仍會維持為失敗狀態；儲存結果並不會使其變成通過的檢查關卡（gate）。

## 在機器之間移動發佈版本 {#move-a-release-between-machines}

請在守護程式組態中設定 `releaseStore`，並將其憑證保存在保存庫（vault）中。傳輸指令會使用該構件儲存庫（artifact store）：

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

執行 pull 時，會在將收到的發佈版本提供給本機使用前先進行檢查。
`--root <dir>` 可變更本機的發佈版本根目錄。當發現儲存庫受損時，`push --repair` 會重新寫入物件；這是一項明確的修復操作。

### 建置節點上的私有 S3 {#private-s3-on-a-build-node}

單一 S3 儲存貯體（bucket）可服務位於不同機器上的建置器（builder）。當建置器可直接連線時，請使用其 HTTPS 端點。若 MinIO 服務繫結於迴路介面（loopback），請為儲存主機上的建置器設定其本機端點。至於其他建置器，則可在守護程式組態中為同一個儲存貯體新增 SSH 路由。Omnitron 會使用 Xec 為每次傳輸開啟私有轉送 Socket。CLI、建置工作與 Console 均共用同一份組態。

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

SSH 服務帳號僅需具備轉送至所宣告數值型迴路位址與連接埠的本機轉送權限。請將其金鑰限制為僅能存取該目的地，並保持停用 Shell 工作階段、代理程式轉送（agent forwarding）、PTY 與遠端轉送。若為加密私鑰，可在 `ssh.passphrase` 中指定保存庫項目名稱。在啟用路由之前，請透過節點註冊或其他受信任的管道驗證 SSH 伺服器指紋（fingerprint）。S3 金鑰會獨立控制存取權限：請將寫入者的權限範圍限定於所屬專案的物件，並僅授予讀取者擷取已驗證發佈版本所需的存取權。

執行 `omnitron release preflight` 或開啟 **Releases → Build a release**，即可查看已設定的目的地。此項檢查僅讀取組態；請透過發佈一個經檢查的發佈版本、在另一台主機上執行 pull 並比對索引（index）的 SHA-256，來確認實際的傳遞結果。若 SSH 路由關閉，傳輸將會中止。重複執行該操作會檢查 S3 索引。除非已設定路由，否則不同機器上的迴路端點會指向各自獨立的服務。在導入選用的 SSH 組態或將格式 2（format 2）索引寫入共用儲存貯體之前，請先升級所有參與的用戶端。

針對共用儲存庫，請為每個專案的前綴（prefix）核發獨立的寫入者憑證，並為其取用者核發唯讀憑證。授予寫入者對其專案物件執行條件式 PUT 與 GET 的權限，並將管理員身分保留在儲存主機上。在指派正式使用的設定檔之前，請先以合成發佈版本驗證存取控制：讀取者必須無法寫入、建置器必須無法寫入其他專案的前綴，且對已知索引進行匿名 GET 必須失敗。在每台參與主機上完成 pull 以及傳輸中斷之後，請比對實際的索引摘要（digest）與封存檔位元組。

僅供轉送用途的 OpenSSH 帳號可使用 `AuthenticationMethods publickey`、`AllowTcpForwarding local`、`PermitOpen 127.0.0.1:<s3-port>` 與 `MaxSessions 0`。請為此帳號停用 Unix Socket 轉送、反向轉送、代理程式轉送、X11 與 PTY 配置。請為每個節點核發獨立金鑰，並確保該帳號可讀取已授權的公鑰。確認實際生效的 `sshd -T -C` 原則，並測試允許及拒絕的目的地連線。請將 SSH 憑證與 S3 憑證分別存放在各自節點的保存庫中。

請檢查 S3 伺服器的安全性支援狀態以及對條件式寫入（conditional writes）的相容性。2025 年 9 月已封存的 MinIO Community 映像檔在供應商公告所述的條件下，會接受偽造的未簽署標尾（unsigned-trailer）寫入。隔離的儲存貯體與私人網路並不會驗證請求簽章。[MinIO 安全性公告](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## 保留可復原的構件 {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

若未加上 `--yes`，prune 只會回報將會移除的項目。實際套用清理時，會保護最新部署紀錄中所指名的發佈版本。若該歷史紀錄無法取得，或已記錄的發佈版本沒有識別身分，正常的套用清理將會拒絕執行。此項保護機制並不會證明目前的處理程序身分；在刪除之前，請明確保留復原構件，並調查帶外（out-of-band）部署情形。

保留構件只是復原流程的一部分。舊版應用程式仍必須與目前的結構描述（schema）相容。請參閱[正式環境就緒度](../deployment/production-readiness.md)。

## 專案工具整合 {#project-tool-integration}

應用程式專屬的探針與帳號工具屬於應用程式儲存庫的範疇。Omnitron 則負責提供節點傳輸、部署協調與容器位址。

容器環境會使用 `<PROJECT>_PG_CONTAINER`、`<PROJECT>_REDIS_CONTAINER` 與 `<PROJECT>_GATEWAY_CONTAINER`。命名空間源自已註冊的專案名稱，會轉為大寫並將標點符號替換為底線；變數值則使用該堆疊實際的容器前綴。因此，名為 `sample` 的專案即使其容器使用自訂前綴，仍會收到 `SAMPLE_PG_CONTAINER`。

這項契約可讓私有應用程式持續作為整合測試平台，而無須將其識別資訊納入框架本身。

維運端（operator-side）的 TypeScript 工具可從 `@omnitron-dev/omnitron/operations` 匯入 `createDaemonClient`、`ExecutionService`、`RemoteDeployer`、`buildBundle`、`archiveBundle` 與 `StackInfrastructureManager`。此為伺服器與 CLI 專用的進入點：請勿將其打包進瀏覽器套件（browser bundle），並讓守護程式將傳輸憑證保存在其保存庫中。執行與追蹤部署的標準介面仍為一般的 CLI 與 Console Pipeline。

### 驗證部署收據 {#deployment-target}

Pipeline 在暫存建置完成後即可回傳成功結束。若要判斷其是否也已啟用預期的應用程式，請分別檢查已儲存的目標（target）與執行收據（execution receipt）。`@omnitron-dev/omnitron/deployment-target` 中的輔助函式可回答下列三個問題：

| 問題 | 檢查項目 |
| --- | --- |
| 這是否為預期的路由？ | `registeredDeploymentTarget` 會從單一無條件的 Xec 步驟讀取 `OMNITRON_DEPLOYMENT_TARGET`，且不允許重試或相依性。該目標會繫結專案、堆疊、節點 ID、維運者提交（operator commit）、修訂版與構件摘要。節點必須與該步驟相符。 |
| 這是否為經過審查的請求？ | `matchesDeploymentRequest` 會比對執行（run）與 Pipeline ID、預期的定義修訂版、目標以及選用的審查摘要（review digest）。參數化執行（parameterized run）不符合資格。 |
| 是否已回報啟用成功？ | `deploymentConfirmed` 要求該次執行與單一 Xec 步驟皆成功、結束代碼（exit code）為零，且最後一行 JSON 僅包含 `status: "confirmed"` 與相符的 `deployment`。 |

請對限定範圍探索（scoped discovery）的前兩筆結果使用 `checkedDeploymentCatalog`。它會拒絕來自會忽略範圍之舊版控制器的無關資料列。已儲存的路由本身並不授予任何權限。如需了解目前的處理程序狀態，請參閱[執行中的發佈版本](#understand-what-is-built-and-what-is-running)。

## 指令參考 {#command-reference}

| 指令 | 用途 |
| --- | --- |
| `omnitron release build <project>` | 建置已鎖定（pinned）的專案與執行時期提交 |
| `omnitron release list` | 列出控制器構件與已記錄的部署歷史 |
| `omnitron release status <project>` | 觀察堆疊配置位置、處理程序狀態與獨立的部署歷史 |
| `omnitron release show <id>` | 檢查提交、檢查關卡（gate）與構件 |
| `omnitron release attest <id>` | 記錄指定堆疊的探針結果 |
| `omnitron release push <id>` | 上傳至已設定的構件儲存庫 |
| `omnitron release pull <id>` | 擷取並驗證已儲存的發佈版本 |
| `omnitron release prune` | 預覽或套用保留清理原則 |

在指令後方加上 `--help`，即可檢視完整的選項列表。

## 在不損及執行中版本的情況下準備 {#prepare-without-damaging-the-running-release}

遠端應用程式安裝會使用由套件版本與成品摘要識別的獨立目錄。重新安裝套件版本不會清除目前正在執行的目錄。傳輸失敗、封存驗證失敗或目標檢查失敗，都會使現有應用程式檔案保持原狀。經檢查的發行版本絕不會在抵達時直接安裝套件。明確的舊版開發套件組（bundle）路徑具有獨立的安裝與引擎檢查機制；它並非遭到拒絕的經檢查發行版本的後備方案。

安裝收據會記錄未變更的應用程式 SDK 與酬載、生產者與消費者身分、確切的執行目標以及實體擁有者繫結。即使其 SDK 位元組相符，也不允許重複使用其他擁有者的收據。準備階段不會評估應用程式模組。已安裝的項目必須先通過其收據檢查，才能進行啟動內省或腳本執行；遺失或遭修改的收據無法靜默將其轉變為開發應用程式。

針對每個節點，所有選定的成品都必須在發佈新的開機定義之前成功安裝並完成遷移。若其中一項準備作業失敗，該節點上的任何候選項目都不會被啟用。先前的成功遷移可能已經提交：這並非跨應用程式資料庫的交易（transaction）。請使用向後相容的結構描述（schema）變更以及經驗證的資料庫備份。

發佈作業會保留選定部署以外的應用程式定義、在保留掛鉤的同時更新明確主機升級合約的發行路徑，並透過不可分割（atomic）檔案替換方式寫入私人開機檔案。節點上的私人註冊快照支援在發佈/註冊失敗後還原先前組態。多檔案發佈可能會中斷；主機升級預檢（preflight）會拒絕不一致的組態。組態還原本身並不能證明執行中的程序已回滾；請檢查應用程式健康狀態與部署結果。

### 超前執行中工作複本建置 {#published-source}

假設一個乾淨的已註冊工作複本（checkout）需要停留在修訂版 A，而其已發佈分支已準備好進入修訂版 B。針對單次 `xec update stack-auto` 操作，請在獨立的私人原則中的 `builder` 下放入一個 `publishedSource` 物件。它嚴格接受三個欄位。

| 欄位 | 必要證據 |
| --- | --- |
| `localCommit` | A 的完整 SHA。已簽出的分支、其本機分支參照（ref）與 HEAD 必須一致。 |
| `commit` | B 的完整 SHA，為衍生自 A 的不同提交。本機遠端追蹤參照與遠端所公告的分支必須同時指向 B。 |
| `remoteSha256` | 經核准提取 URL 的小寫 SHA-256（不含尾隨換行符號）。該遠端必須只有一個提取 URL 與一個相同的推送 URL。 |

簽發端會從經過驗證的追蹤參照建置乾淨的快照，並將已註冊工作複本及其相依性留在原地。在派發前對任一修訂版或遠端的變更都會阻擋此次更新。在回應遺失後的審查、準備、啟用與協調過程中，請保留相同的原則。後續的分支變更無法告訴您已派發的操作是否曾經執行。在做出其他決定前，請先檢查其收據。

此模式排除 `--watch`。省略 `publishedSource` 即可跟隨本機分支。針對後端交接，請另外驗證任何[歷史掛載收據](./backend-handoff.md#historical-mounts)。

### 在舊站點提供流量時暫存閘道器 {#prepare-gateway}

對於直接閘道器（direct gateway），請在**第一次** Files 交付期間請求暫存。從具備經審查應用程式原則的已建置控制器工作複本出發，在準備階段停止，以在切換前檢查結果。

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

準備階段會在原始站點仍處於運作狀態時驗證候選樹（candidate tree）。現有的準備作業會保留其原始輸入。在啟用時，`preserve` 轉換會檢查執行中的基礎設施以及經審查的來源樹與目標樹。回退（return）時也會檢查選定的世代。

若該發行版本變更了一個現有的 OpenResty 模組，通訊雙方都必須支援 `--stage-gateway-lua`。在第一次準備時將它與 `--stage-direct-gateway` 一併納入。在掛載樹中僅允許變更一個權限模式為 `0644` 的一般 `lua/<name>.lua` 檔案。該目錄在同一個閘道器容器中必須維持唯讀掛載。

在保留的停止期間，接收端會驗證掛載的位元組、測試組態，並在驗證通過後允許進行一次重新載入。它必須在同一主程序（master）下觀察到穩定的替換工作程序（worker）。若遺失回應或工作程序發生漂移，請保留兩個建置、停止記錄與接收端日誌。在執行其他動作前先協調該操作。切勿重複執行重新載入。

若直接閘道器上傳在發佈前遭到拒絕，接收端 CLI 會以 `GATEWAY_UPLOAD_REFUSED` 結束，並保留接收端日誌而不修改運作中的選擇器（selector）或執行中的應用程式。控制器與接收端 CLI 皆可審查單次僅限靜態檔案的重試：

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

在審查與重試時請省略 `--stage-direct-gateway` 與 `--stage-gateway-lua`；Xec 會從準備日誌中復原原始暫存輸入。審查作業會驗證原始請求、接收端上兩個已安裝的應用程式樹、運作中的選擇器以及拒絕證據（協定 1 會檢查單一未經觸動的遭拒上傳，比對封存大小與 SHA-256；協定 2 會驗證具型別的拒絕封條）。重試僅會暫存靜態樹，不會重新安裝應用程式、切換選擇器或重新載入閘道器。

針對具有保留容器的本機工作樹堆疊，請參閱 [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway)，以針對 Git 提交與運作中的掛載檔案審查並證明單一本機 `lua/*.lua` 變更。

`omnitron fleet publish-assets` 會另外保留不可變的公開資產。請選擇一個節點 ID 或 `--local`，並以 `--request` 提供擁有者與釘選的來源清單。收據會回報新增與重複使用的檔案數量。這能在切換前後讓瀏覽器持續存取舊的雜湊區塊（hashed chunks）。

部署協定會使用以已註冊服務帳戶執行的隱藏接收端命令，搭配私人 `0600` 封存檔案描述元（`O_CREAT|O_EXCL|O_NOFOLLOW`，上限 512 MiB）以及發佈前的描述元身分檢查：`omnitron fleet verify-published` 會驗證兩個已安裝的應用程式樹與擁有者證據；`omnitron fleet probe-static` 會檢查服務帳戶與私人鎖定目錄；`omnitron fleet receive-static` 會透過 stdin 串流並驗證封存；`omnitron fleet review-static` 會以唯讀方式檢查拒絕證據；`omnitron fleet select-static` 會檢查或切換直接選擇器；而 `omnitron fleet gateway-operation` 則處理經核准的發佈作業。請執行經審查的部署工作流程，而非手動呼叫這些背景工作程式。請參閱[主機升級指南](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/HOST-UPGRADES.md)。

針對需要暫存相容同 SDK 回退版本（`xec recovery-handlers`）、驗證歷史登錄檔遷移程式（`reviewRegistryCliRelease`）並協調已註冊 PostgreSQL 資料擁有者（`xec migrate-release`）的累加式 PostgreSQL 遷移，請參閱[經審查的累加式 PostgreSQL 遷移](./migrations.md#reviewed-additive-postgres-migrations)。

### 驗證下一次守護程序啟動 {#verify-daemon-startup}

在受控守護程序（daemon）升級之前，Omnitron 會將服務中的清單與全新守護程序從磁碟載入的組態進行比較。遺失應用程式或過時的發行路徑會在停止守護程序前使預檢失敗。分叉（forked）守護程序的實際 Node 執行檔會被擷取並重複用於受控重新啟動，而不會變更主機的全域 Node 連結。Systemd 升級會保留所擷取單元的執行時期繫結。還原後必須通過應用程式專屬的健康檢查。

未安裝執行時期的新節點預設使用 Node 22.23.4。部署作業不會全域替換現有的執行時期。在升級執行其他軟體的主機時，請檢查應用程式引擎相容性，並使用明確限定範圍的執行時期或監督程式（supervisor）組態。
