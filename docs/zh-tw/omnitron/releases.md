---
id: "zh-tw/omnitron/releases"
slug: "/zh-tw/docs/omnitron/releases"
title: "版本發布與驗證"
description: "從固定的專案與執行時期提交進行建置、驗證成品、在堆疊上進行認證，並保留復原路徑。"
locale: "zh-tw"
canonicalId: "omnitron/releases"
canonicalSha256: "c3fba497bf794aaa"
---

# 版本發布與驗證 {#releases-and-verification}

`omnitron release` 將建置成品與部署分離。一次發布會記錄用於建置其應用程式的**專案提交**與 **Omnitron 提交**。建置會在乾淨的複製環境中執行，並儲存其驗證閘門、成品與資訊清單。

## 本機 SDK 開發與登錄檔部署 {#local-sdk-development-and-registry-deployments}

[為您的工作區設定套件登錄檔](../getting-started/package-registry.md#project)。為建置執行器（build runner）提供獨立的讀取權限帳號。在建立發布前，請確認固定的版本皆可取得。

在您的 pnpm 目錄（catalog）及產生的套件登錄檔鎖定檔中，提交確切的平台版本。搭配本機框架簽出（checkout）時，`omnitron sdk init` 會為取用端存放庫準備一個輕量的 pnpm hook。請提交該 hook 及其更新後的鎖定檔。在切換已安裝的相依套件前，請先停止工作樹中的應用程式。於取用端工作區執行：

```sh
omnitron sdk dev /work/framework --stack dev
```

此指令會建置所選套件，並驗證其在工作區匯入端之間的實體解析。位於 `.omnitron/dev-sdk` 下的私有設定檔會為一般安裝、測試指令與 IDE 提供本機覆寫與 pnpm 鎖定。編輯平台時請讓此指令保持執行。它會監視原始碼變更、等待建置成功，接著重新整理在指定本機堆疊中已啟用監視原則且受影響的線上應用程式。Vite 前端可透過其正常的 HMR 路徑提供所選套件的已建置模組。若要自行掌控應用程式重新載入，請省略 `--stack`。使用 `--no-watch` 可單獨安裝設定檔。使用 `omnitron sdk dev --stack dev` 可恢復執行。已儲存的選取項目會持續保留，但監視器（watcher）是前景程序：當該指令結束時，監視器也會停止。

變更選取項目時，會先將目前的相依套件安裝與建置輸出保留在 `OMNITRON_DEV_CACHE` 中。此復原複本與應用程式資料庫備份分開存放：它可讓 `sdk recover` 在不需重新建置或再次解析相依套件的情況下，還原先前的確切 SDK 位元組。請將快取置於具備足夠空間以容納所回報保留位元組數的開發磁碟區上。當選取項目已處於啟用狀態時，明確的單次重新建置或經審查的啟動也會保留復原複本。Turbo 快取命中仍可能會取代輸出目錄中的檔案。

自 Omnitron 0.4.13 起，每一行 SDK 進度訊息都會標明下一個階段，並顯示已完成階段的持續時間與總經過時間。盤點（Inventory）會量測所選檔案；保留（Retention）會複製這些檔案並檢查複本；驗證（Verification）會重新檢查原始檔案並儲存復原證明。所回報的 MiB 數量涵蓋相依套件與產生的輸出。

檔案讀取、輸入檢查與獨立複製均以受限並行（bounded concurrency）的方式執行。該證明會以決定性的順序記錄內容、檔案權限模式與符號連結。若複製失敗，所有進行中的寫入作業皆會先完成，然後才會移除私有的暫存目錄。復原作業會拒絕外部編輯，或無法確立擁有權的中斷寫入。進行復原前請先停止原始碼取用端；逾時並不能證明舊的寫入端已經停止。

針對刻意停止的工作樹堆疊，請先確認其上次停止時有保留基礎設施。針對該停止狀態取得新的啟動審查，然後將其摘要值（digest）提供給 SDK 監視器：

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

監視器會建置 SDK 並針對該停止狀態請求一次啟動。首批確認的應用程式世代（generations）會建立 SDK 收據。若回覆遺失，請先檢查回報的狀態再行重試。自行管理 HMR 的應用程式（`watch: false`）會分開回報。加上 `--no-watch` 可執行單次經審查的啟動。

`omnitron --json sdk status` 會回報目前啟用的來源與已驗證的匯入數量。加上 `--stack dev` 可將現有收據與擁有者目前的世代進行比對檢查。
在停止使用 dev SDK 的應用程式後，請選擇與專案鎖定檔中的散發格式相符的指令。

| 專案散發格式 | 從開發模式切回 | 驗證項目 |
| --- | --- | --- |
| npm 套件 | `omnitron sdk registry` | 已安裝的版本與 SHA-512 符合凍結的套件登錄檔鎖定檔。 |
| 已提交的 SDK 封存檔 | `omnitron sdk vendored` | 封存檔的 Git blob、鎖定檔雜湊值、已安裝的套件檔案與遞移框架相依套件皆相符。 |

在根套件資訊清單中將 `omnitron.release.frameworkInput` 設為 `"registry"` 或 `"vendored"`，以要求發布建置必須使用該輸入來源。若為 vendored 發布，請使用 `--omni-commit` 提供完整的框架修訂版，並提供用於重現建置的原始碼存放庫。建置器會在安裝專案之前檢查這些封存檔。若散發格式切換中斷，請使用 `omnitron sdk recover`。

## 重新建置成品 {#rebuilding-an-artifact}

指定目標的建置會解析與背景服務（daemon）相同的堆疊名稱。它會從乾淨簽出中的已註冊目錄讀取 `omnitron.stacks.json`，接著套用來自 ecosystem 檔案的宣告，且在名稱衝突時以後者為優先。成品選取、資料庫遷移程式與閘道靜態資源皆使用該解析後的對應表。無效的堆疊檔案會中止建置。

請註冊包含 ecosystem 設定的目錄。建置器會在所選提交處複製整個存放庫，並從其已註冊路徑讀取此設定。從該處起，它會向上尋找直到存放庫根目錄為止最近一個已提交的 `pnpm-lock.yaml`。該鎖定檔所在的目錄負責相依套件安裝、工作區建置與驗證閘門。巢狀設定可以共用 monorepo 的鎖定檔。資訊清單會在 `project.directory` 中記錄其相對路徑。

請將 `@omnitron-dev/titan` 宣告為每個啟動引導（bootstrap）應用程式的執行時期相依套件。在封裝期間，建置器會在已安裝的應用程式相依圖中解析其公開進入點。若 Titan 相依套件僅由上層工作區提供，此檢查會在寫入封存檔之前失敗。

使用已提交的鎖定檔及其固定的套件管理器，從乾淨的專案與框架提交進行建置。乾淨框架套件中的建置時間戳記為該提交時間；發布記錄則會記錄建置實際執行的時間。不含 Git 中繼資料的原始碼匯出，可以整數 Unix 秒數提供 `SOURCE_DATE_EPOCH` 作為建置時間戳記。CI 會比較兩份獨立編譯並封裝的封存檔的 SHA-256，並驗證變更檔案內容或可執行權限時雜湊值確實會改變。

相同的封存檔雜湊值僅代表所交付的位元組一致。它們本身並無法識別正在執行的程序，也無法證明為 macOS 建置的原生相依套件能在 Linux 上執行。檢查堆疊時，請搭配啟動收據與目的端的執行時期環境。

### 選擇建置儲存空間 {#choose-build-storage}

原生建置器、發布目錄、成品檢查與清理會共用相同的 `OMNITRON_RELEASES_DIR`。若未設定此變數，發布內容會存放在 `$OMNITRON_HOME/releases`（預設為 `~/.omnitron/releases`）。請在控制器與 CLI 兩者的環境中設定此變數，將原始碼簽出、已安裝的建置相依套件、日誌與成品置於專用磁碟上。

請先在已掛載的建置磁碟上建立目錄。例如：

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

發布目錄必須是絕對路徑且已事先存在。若磁碟無法使用，作業將會失敗；Omnitron 不會建立替代掛載路徑，也不會退回使用系統磁碟。暫存建置輸出會使用作業系統暫存根目錄（macOS/Linux 為 `TMPDIR`，Windows 為 `TEMP`/`TMP`）下的唯一私有目錄。每個子程序都會取得該私有目錄；正常完成、失敗與取消時都會將其移除。建置程序若突然終止，可能會留下暫存資料。當測試會建立 Unix socket 時，請保持暫存根路徑簡短。`--keep-source` 會保留原始碼簽出，但不會保留暫存檔案。

儲存空間的選擇權歸屬於主機。單次建置的環境變數覆寫無法變更這些路徑。變更目錄並不會遷移現有的目錄清單：請保留其成品與註冊資訊，並與進行中的建置和部署協調任何搬遷作業。執行中的控制器必須透過正常、經審查的啟用流程來接收相同的設定。

### 驗證獨立的工作複本 {#qualify-a-separate-working-copy}

在每個簽出中，使用專案固定的 Node 目標版本與 pnpm 版本來安裝相依套件。請維持 `verifyDepsBeforeRun: error`。將整個 `node_modules` 符號連結至另一個簽出，同時也會重複使用該簽出的工作區狀態與連結；僅有相符的鎖定檔並不足以讓它成為此簽出的安裝結果。請改為共用套件管理器的[內容可定址存放區（content-addressable store）](https://pnpm.io/symlinked-node-modules-structure)。在全新簽出上，正常執行專案所宣告的檢查：

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

當存放區已包含所有必要套件時，請在安裝時使用 `--offline`。缺少套件即代表前置條件失敗。請保持鎖定檔、封存檔完整性檢查與允許的建置腳本完整無缺。直接執行底層測試二進位檔有助於診斷失敗原因，但不能證明正常的套件管理器進入點已通過。原生相依套件必須符合所選的 Node、作業系統與架構。

工作複本檢查涵蓋該次執行期間存在的檔案。若要進行發布，請提交預期的原始碼並使用現有的建置器。它會建立全新的複製、從凍結的鎖定檔進行安裝，並記錄已宣告的驗證閘門與成品。若使用 vendored 框架封存檔，請提供其完整的原始碼修訂版與包含該修訂版的本機存放庫；建置器會重現並驗證其位元組。重現作業會在停用 Turbo 快取讀取的情況下，執行框架所宣告的 `pnpm run build`（包含任何輔助產生／宣告步驟），不會以部分工作清單替代。在執行應用程式安裝或驗證閘門之前，產出結果必須符合每份已提交封存檔的 SHA-512。
本機 Git 存放庫是受支援的來源，不需先執行 push。

目前的 SDK 套件建置會從工作區鎖定檔解析編譯器。若是歷史版本的 SDK，請在隔離建置器的 `PATH` 上保留該修訂版所需的建置工具。若其建置腳本會呼叫 `npx`，請包含隨附於固定 Node.js 發行版中的 npm CLI。在對完整發布進行資格驗證前，請在相同的映像檔、相同的 `PATH` 與網路原則下執行該套件所宣告的建置。完整建置的收據會識別產生的成品。

隔離的控制器目錄可將資格驗證的註冊資訊與輸出排除在執行中控制器的登錄檔之外。請為此次嘗試建立一個全新的目錄、讓其背景服務保持停止，並對兩個指令使用相同的目錄：

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

請註冊包含 `omnitron.config.ts` 的目錄，該目錄可巢狀位於 monorepo 中。請透過工作區 `package.json` 中的 `omnitron.release.gates` 或其現有的 `scripts/gates.mjs` 來宣告驗證閘門，切勿兩者並用。若兩者皆未設定，資訊清單會記錄為 `not-run`；成品本身並不是測試通過的證明。
`OMNITRON_HOME` 僅隔離控制器狀態，不會隔離測試資料庫、應用程式連接埠或外部服務。請為專案的檢查另外設定這些項目。

### 保留套件管理器解析語意 {#keep-package-manager-resolution-semantics}

經過檢查的發行版本會保留從其凍結鎖定檔案安裝的正式環境相依性圖譜。建置重複使用機制會對生效中的 pnpm 覆寫規則、規則順序以及本機覆寫封存檔內容計算雜湊值。因此，限定版本的檔案、別名、特定父套件選擇器以及相依性移除都會參與同一個建置識別，而無須轉換為其他套件管理器的規則。在同一路徑變更封存檔位元組會使重複使用失效；在另一個暫存路徑使用相同的簽出則不會。本機覆寫封存檔必須留在所選的工作區內，並保留其經過驗證的位元組。

可由 npm 安裝的原始碼套件組合是不同的輸出形式，其支援的覆寫格式較為受限。特別是 pnpm 的 `parent>child` 僅針對直接子套件，而 npm 的巢狀覆寫同時會影響更深層的後代套件。Omnitron 會拒絕不支援的轉換，而非擴大其影響範圍。限定版本的本機封存檔同樣需要經過檢查的發行路徑：

```bash
omnitron release build <project>
```

這會為所選目標封裝經過驗證的已安裝圖譜，並不會放寬原始碼、鎖定檔案、封存檔或執行時期的准入檢查。請參閱原生的 [pnpm 覆寫語意](https://pnpm.io/settings/dependency-resolution#overrides)與 [npm 套件組合覆寫語意](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)。

### 將存放庫識別與憑證分離 {#keep-repository-identity-separate-from-credentials}

存放庫位址會在 CLI、Console 與匯出的資訊清單中成為公開的建置來源資訊。請使用 Git 憑證輔助程式或 SSH 代理程式進行驗證。發行版本建置會在複製或記錄遠端 URL 之前，拒絕包含 HTTP 使用者資訊、密碼、查詢參數或片段的位址。一般的 SSH 使用者名稱與本機存放庫路徑仍受支援。

既有的不安全或格式錯誤資訊清單會回報為 **invalid manifest**，並附上安全的拒絕原因；它不會被呈現為未完成的建置。目錄會扣留其原始中繼資料，包括內嵌的產生者資訊清單。准入檢查會驗證相同的識別資訊，而不變更其鎖定的位元組。請還原經過驗證的原始資訊清單，或使用不含憑證的遠端存放庫建立新的發行版本；編輯所選資訊清單會使其摘要失效。

### 獨立的專案操作 {#independent-project-operations}

專案團隊可從 CLI 或 Console 中的 **Releases → Build** 提交控制器建置。兩者都會提交至同一個 Netron 服務。傳回的工作 ID 會在各個用戶端之間識別該作業。關閉用戶端後，該工作仍會由控制器持續監管。

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

執行 `omnitron --json release preflight` 可檢查已安裝的工具、建置插槽與發佈支援。Console 建置對話方塊會讀取相同的功能資訊，並相容於僅具備單一獨佔建置器的舊版控制器。不同專案可以同時進行建置。重複提交的請求會遭到拒絕，並傳回既有的工作 ID，可使用該 ID 追蹤或取消工作。控制器預設最多同時啟動兩個建置，或在單核心 CPU 建置器上啟動一個。請在執行個體組態中設定 `releaseBuildConcurrency`，以符合 CPU、記憶體、磁碟與測試服務的容量。後續專案會依提交順序排隊等候。取消佇列中的工作會在安裝或執行之前將其移除。每個執行中的工作都有獨立的原始碼目錄、記錄檔、處理程序群組與取消訊號。

佇列中與執行中的工作會顯示在專案的 **Releases** 檢視中。全域工作區則會顯示跨專案的活躍工作。操作員可以取消工作，檢視者則可檢視其進度。環境變數覆寫需要管理員權限。工作歷程記錄會保留環境變數名稱並省略其值。控制器重新啟動後，最終資訊清單會還原結果。未完成的工作會標記為已中斷並可供檢視；若要重試，請重新提交新的工作。

#### 部署符合資格的發行版本 {#deploy-a-qualified-release}

請在與執行目標相符的機器上進行建置，包括 Node 執行檔、ABI 與 libc。前景 `release build` 進入點支援沒有運作中控制器的隔離 CI 建置器。已設定的共用 S3 相容發行存放區會在建置器與控制器之間傳遞符合資格的發行版本。索引會在所有位元組都送達後才發佈。目前的寫入器會以 SHA-256 定址每個承載資料，並使用條件式 S3 PUT 提交格式 2 索引。在相同 ID 下擁有不同建置的並行發佈者無法覆寫勝出的承載資料；同一建置的並行量測結果則會合併至目前索引。讀取器在安裝發行版本前，會先驗證每個承載資料與資訊清單。

在啟用格式 2 寫入之前，請先升級會發佈至共用存放區或從中提取的控制器。目前的讀取器也接受格式 1。未變更的舊版索引會維持格式 1；更新其內容或執行修復時，則會發佈經過驗證的格式 2 快照。已安裝的應用程式會使用其本機選取項目。S3 端點必須支援條件式 PUT 與強式 ETag。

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

當控制器宣告已設定的目標位置時，**Releases → Build a release** 會提供 **Publish verified build to shared store** 選項。兩個用戶端都會提交相同的工作。發佈會在所有關卡通過且要求的產物建置完成後開始。最終收據包含索引的 SHA-256。如果控制器遺失回應，請檢視該工作並使用 `release push <id>` 來調節已完成的建置。隔離的建置器仍可執行前景建置，並從已設定的機器使用 `release push` 發佈其經過檢查的目錄。

**Releases → Deploy** 與堆疊的發行版本對話方塊皆接受目錄選取項目或確切的發行版本 ID。初始檢查為唯讀作業。**Fetch and verify** 會將遺失的發行版本傳輸至控制器目錄並重新執行目標准入檢查。準備階段也會為本機堆疊暫存已安裝的封存檔。不同堆疊的操作員若請求同一個遺失的發行版本，會共用該次下載。未完成的本機目錄會完整保留以供調查。明確執行 `stack start --release` 時，可直接從已設定的存放區自行擷取。自動恢復則會使用已安裝的選取項目。

在啟動期間，互動式 CLI 與 Console 會顯示所選專案、堆疊與發行版本的節點及應用程式即時觀測變化。對話方塊可在執行繼續進行時開啟該堆疊。傳輸完成或進度摘要無法使用，都不代表啟動已經完成。部署完成後，請檢視啟動收據與應用程式就緒狀態。復原會透過相同的准入檢查與啟動作業使用先前經過驗證的發行版本。當遷移會變更保存的資料時，請檢查資料庫相容性並保留堆疊專屬的復原點。

建置插槽與部署租約保護不同的資源。在互不相交的節點上，各專案可獨立部署。不可變部署在共用節點上最多會等待五分鐘，以待已識別的寫入者完成作業。請在堆疊宣告中將 `settings.deploymentLeaseWaitSeconds` 設為 0 到 1800 之間；設為 0 會立即回報爭用情況。`stack progress` 與 Console 部署檢視會顯示被佔用的節點以及持有該節點的堆疊。在等待期間，其他已取得的節點會予以釋放。發生爭用後，會在首次異動前執行新的准入檢查。未解決的遠端命令需要進一步檢視。進行不可變部署時，所有目標節點都必須可連線以取得其租約。

控制平面設計說明了共用主機的擁有權邊界與失敗情境。[多專案部署稽核與設計](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### 檢查遷移來源 {#inspect-migration-provenance}

應用程式產物會在 `artifacts[].packageSource` 中記錄其所屬的 Git 套件。`migrations` 對應表會識別受追蹤的遷移檔案；`migrationPrograms` 則會識別明確宣告的進入模組，包括檔案名稱未包含 `migrations` 的登錄檔。

每個已宣告的項目都會記錄原始碼路徑、Git blob 與 SHA-256，以及來自實際封裝閉包的已編譯路徑與 SHA-256。建置器會使用與部署相同的資料庫擁有權與堆疊覆寫設定。搭配 `--for <stack>` 時，會記錄該堆疊的宣告；未指定堆疊時，則會合併已設定的堆疊並拒絕衝突的繫結。它會驗證實體檔案與已提交的原始碼位元組，而不執行應用程式或遷移程式碼。

程式來源資訊無法證明資料庫中實際執行過哪些遷移，也不會盤點每一個匯入的原始碼檔案。新增遷移時，登錄檔可能會有所變更；其指紋與不可變的遷移檔案對應表是分開的。共用的 Kysera 執行器仍負責將已套用的遷移主體與資料庫歷程進行比對。匯入的應用程式會保留產生者的記錄。較舊產物中缺少記錄代表**未知（unknown）**，而空的遷移檔案對應表也無法證明不存在遷移程式。

### 不執行封存檔而進行檢查 {#inspect-an-archive-without-running-it}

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

請獨立於受檢存放區之外，從經過檢閱的發行版本選取項目中取得 `trustedManifestSha256`。結果會包含取用者產物、其原始產生者與目標、經過驗證的閉包，以及每個請求檔案的大小與 SHA-256。可使用 `releasesRoot` 覆寫預設存放區。

檢查作業會重複使用發行版本載入、有界擷取與完整閉包驗證機制。它接受與檢查機器不同的目標平台，且絕不會匯入應用程式碼、啟動擁有者或記錄安裝。請求的檔案必須是實體的一般成員。雜湊計算採用串流處理；啟用 `includeContents` 時，每個檔案上限為 4 MiB，每次請求總上限為 16 MiB。除了啟動進入點之外，最多可請求 64 個檔案。無論成功或失敗，私用暫存複本都會被移除。既有全樹驗證器的資源限制仍然適用。

這僅能證明相對於受信任資訊清單的完整性，並不代表具備部署權限、已通過發行關卡、應用程式行為正確或遷移安全。缺少已記錄之已編譯啟動項目、閉包或目標的舊版封存檔會遭到拒絕。共用載入器會驗證所選發行版本中的所有封存檔，因此若同級產物遺失或損毀，檢查作業同樣會遭到拒絕。

### 符合執行目標 {#match-the-execution-target}

經過檢查的應用程式封存檔包含其編譯後的程式碼、正式環境相依套件、已安裝的選用套件以及已解析的同級相依套件（peer dependencies）。請使用目標作業系統、架構、Node 二進位檔與 libc 建置該封存檔。`omnitron release show <release>` 與 **Releases → Built with** 會顯示目標資訊。較舊的資訊清單會顯示 *Target not recorded*。JSON 輸出亦包含 Node 執行檔摘要。

應用程式擁有其完整的 SDK 與啟動轉接器（bootstrap adapter）。本機與遠端安裝會保留相同的已封存相依性圖表：套件位元組、同級相依套件、選用相依套件與模組識別均維持建置時所准入的狀態。獨立更新的擁有者（owner）會提供程序監督與確切的 Node 執行檔，但不會替換應用程式的 Titan 或 Omnitron 套件。應用程式 SDK 提交與擁有者提交屬於不同的識別，彼此可以不同。

兩種路徑都採用相同的有界封存解壓縮與閉包驗證。在執行之前，系統會驗證封存檔摘要與大小、編譯後的啟動進入點、私有套件圖表、完整酬載、目標以及允許的 Node 選項。經檢查的傳遞（checked delivery）會離線執行，不會安裝相依套件或重新繫結圖表。若發生不相符，作業將被拒絕並回報原因；請針對所需的目標重新建置，或修復宣告的輸入，而不要修改已安裝的封存檔。

遠端准入與經檢查的傳遞皆使用相同的已驗證原生擁有者探測（native owner probe）。它會驗證已註冊的監督程式、執行中的程序、密封的執行時期以及私有 Netron 常駐執行協定 1。該探測會使用擁有者實際的 Node 執行檔來量測目標，獨立於控制器與 SSH 登入 shell 之外。准入檢查會將平台、架構、Node 版本、原生 ABI、執行檔 SHA-256 與 libc 與每個成品的產生端進行比對。相同的框架提交無法取代此項證據；不同的框架提交則是有效的。

接收端後端會從其經過證明的執行時期提供解壓縮器；擁有者則提供執行繫結。在傳遞、註冊與啟動之前，系統會檢查擁有者 ID、PID 與控制器紀元（epoch）。未知的協定、耦合的背景服務（coupled daemon）或已變更的授權都會導致作業遭到拒絕。這些檢查保留了現有的角色與接收端隔離（recipient-fencing）需求；它們並非跨節點的交易。較舊的擁有者可以執行其應用程式本身相容的 SDK，而無需宣告較新的啟動收據功能。

選用的 `NODE_OPTIONS=--max-old-space-size=<MiB>` 設定必須與封存檔中記錄的值相符。額外的模組路徑、載入器與預先載入項目無法獲得證明。啟動後，擁有者會驗證應用程式進入點、執行時期與已安裝的檔案樹。啟動收據讓 CLI 與 Console 得以區分傳遞歷史記錄與程序實際正在執行的發行版本。

### 解讀回覆遺失後的遠端啟動 {#remote-start-evidence}

連線中斷會留下兩個獨立的問題：接收節點是否已啟動應用程式？控制器是否能確認目前正在執行哪個發行版本？在重複執行啟動前，請先檢查接收端的啟動收據、上線應用程式數量以及應用程式健康狀態。

**於 0.4.16 提供。** 當 SSH 回覆遺失後，控制器可以讀取接收端的作用域診斷資訊。它能區分待處理結果、逾時、背景服務連線遺失以及組態變更。部分啟動可能包含上線應用程式的數量。原始 CLI 輸出會保留在接收節點上。[實作](https://github.com/omnitron-dev/omni/commit/bc75156d7ab224a21a0b38d207a3a7e07a3a7e07)

在同一個原始碼修訂版中，當唯一尚未完成的檢查是初次 Docker 健康探測時，佈建（provisioning）最多可等待兩分鐘。在安裝應用程式之前，它會檢查相同的容器識別以及完整的佈建結果。[佈建變更](https://github.com/omnitron-dev/omni/commit/f7966e3b)

### 釘選本機堆疊 {#pin-a-local-stack}

本機堆疊可以將其應用程式碼與開發人員的簽出目錄（checkout）分開保存。其選取的發行版本會識別未來啟動時所使用的封存檔與資訊清單。已註冊專案的組態仍會提供其工作目錄、環境、資料位置與基礎設施。從未選取過發行版本的堆疊，則會繼續從其工作樹啟動。

准入檢查會將組態的來源輸入與發行版本提交進行比對。相對匯入可能會存取同一個儲存庫中任何位置的同層組態或共用檔案；這些檔案與隨附的組態目錄都會參與檢查。使用到的符號連結及其解析後的目標都會參與其中：僅變更連結無法在位元組相同的情況下悄悄選取另一份組態。每個使用到的連結都必須受到追蹤，包含目錄路徑中的連結；其解析後的目標必須保留在同一個儲存庫內，且不得為被忽略的來源輸入。隨附組態檔所使用的連結亦適用相同規則。未追蹤或逸出儲存庫的連結、被忽略的目標、儲存庫外部的匯入程式碼，以及沒有獨立已驗證繫結的 Git 子模組內原始碼，皆會遭到拒絕准入。

輸入清冊錯誤會中止準備作業，而不會悄悄縮減受檢查的檔案集合。一般被忽略的執行時期檔案（例如由組態明確讀取的本機端機密資訊）仍為執行時期輸入，其位元組不會與發行版本提交進行比對驗證。此例外情況並不代表被忽略的匯入程式碼或使用到的符號連結所指向的被忽略目標可以獲得准入。來源收據並不會證明受信任組態程式碼所能讀取的每一個外部檔案或服務。

1. 針對本機執行目標建置專案發行版本。每個應用程式都需要一個已封裝的進入點與完整的正式環境相依性圖表。Bootstrap 應用程式必須自行解析其相容的 Titan 與 Omnitron 轉接器。預設情況下，封裝的啟動檔為 `dist/bootstrap.js`。請設定應用程式的 `releaseEntry`，以選取其套件內不同的已編譯 JavaScript 檔案。
2. 執行 `omnitron --json stack prepare-release <project> <stack> <release>`。
   準備作業會驗證封存檔並將其暫存於私有目錄中，且可在堆疊服務流量的同時執行。成功的準備作業可能會回報 `prepared: true`、`ok: false`、`state: "requires-stop"`。這代表檔案已就緒，但作用中的應用程式仍在使用先前的程式碼。
   對於獨立擁有的本機堆疊，`declarations: "refresh-required"` 表示控制器需要先取得此特定候選版本的宣告（declarations），才能審查保留項目。管理員可在目前部署提供服務的同時執行 `omnitron topology refresh <project> <stack> --release <release>`。請檢查任何個別應用程式的擷取失敗項目。再次檢查准入狀態，並執行 `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`，在排程停止之前檢視實際資源。需要停止的配置仍會回報該狀態。
3. 從 `omnitron --json stack status <project> <stack>` 記錄目前的選取項目，並協調應用程式維護時段。若要讓資料庫與其他堆疊容器繼續執行，請檢視 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`，接著使用 `--review <digest>` 執行相同模式。這會停止應用程式、停用自動恢復，並保留基礎設施擁有權與選取的發行版本。繼續之前請確認每一份停止收據。僅在審查過的計畫包含容器移除時，才省略 `--keep-infrastructure`。請保留先前的發行版本或工作樹以備復原使用。
4. 執行 `omnitron stack start <project> <stack> --release <release>`。驗證應用程式就緒狀態與來源專屬的健康檢查。後續的一般啟動（包含控制器復原）都會選取相同的資訊清單。專案重新載入會保留實體發行版本進入點。

控制器會將選取的 ID 與資訊清單 SHA-256 儲存在 SQLite 中。當應用程式定義變更時，擁有者會維持應用程式的隔離狀態（fenced）。如果在切換期間擁有者遺失了確認訊息，請先檢查堆疊，再發出明確的啟動指令以完成作業。發行版本內容若有變更或遺失，將會阻擋啟動。

在測試控制器當機復原之前，請先檢查新世代的 `execution.recovery.status` 是否為 `ready`。停止或啟動應用程式會使先前的憑證失效。若在下一個憑證產生前發生當機，常駐擁有者仍會繼續為其應用程式提供服務，而監督程式則會等待協調（reconciliation）。請參閱[後端當機後的復原](./backend-handoff.md#recovery-after-a-backend-crash)。

若要復原（roll back），請確認受影響的應用程式已停止，並使用先前的發行版本 ID 執行相同的啟動指令。如果原本的來源為工作樹，請使用 `omnitron stack start <project> <stack> --working-tree`。此選擇會影響後續的重新啟動。在停機期間到達的資料庫移轉、外部寫入與事件，都需要各自獨立的相容性與復原計畫。程式碼復原並不會還原這些資料。

本機釘選需要在 macOS 或 Linux 上有已連線的獨立執行擁有者，以及建置時記錄的 Node 執行檔摘要。由另一個控制器擁有的配置，會從該控制器取得其發行版本。提供可變工作樹靜態目錄服務的本機閘道無法使用此發行版本選取方式。依賴封存檔外部指令碼或符號連結的應用程式，必須先封裝該相依項目，才能進行釘選。

### 變更本機堆疊的應用程式 {#changing-a-local-stacks-applications}

當本機堆疊新增或移除應用程式時，請使用相同的發行版準備、經檢視的停止與明確啟動流程。未釘選的開發堆疊會以其已註冊的組態使用相同的擁有者合約（owner contract）。擁有者必須宣告 `stoppedStackReconciliation@1`。CLI 的 `stack prepare-release` 與 Console 的發行版准入畫面會顯示哪些保留的註冊項目將會被汰除。較舊的擁有者會在已選定的發行版變更前，回報所需的擁有者升級。

1. 保留先前的組態、發行版與資料復原計畫。準備新的組態與發行版，包含所有匯入應用程式的完整生產端封存檔。僅靠共用 worker 的指令碼雜湊並無法釘選其所匯入的 SDK。
2. 檢視並完成對**整個舊堆疊**的停止作業。其保留的清冊包含已從目標組態移除的應用程式。當資料庫與其他容器必須保留時，請使用 `--keep-infrastructure`。
3. 明確啟動新的發行版。擁有者會驗證確切的已停止世代、處置過時的原始碼監看、更新保留的定義，並汰除目標圖譜之外的註冊項目，接著允許正常的相依順序啟動。日誌、產物與基礎設施都會被保留。
4. 驗證每個應用程式所觀測到的發行版與健康狀態。在控制器中斷後，檢查實際的擁有者狀態並明確重試所選定的啟動作業。冷復原會讀取相同的 SQLite 選定記錄。開機與自動恢復永遠不會自行移除保留的應用程式。

若要回滾，請停止目前的堆疊、還原先前的組態，並明確選定先前的發行版。先前已汰除的註冊項目會從原本的密封產物重建。過時的計畫、未經確認的行程結束、未完成的操作或失敗的持久寫入都會阻擋此轉換；這不會被視為成功的移除。

如此一來，獨立的開發堆疊便可提供 HMR，同時共用服務堆疊能維持其密封的生產端圖譜。拆分現有的混合堆疊時，仍需要對屬於該舊堆疊的所有應用程式執行一次經檢視的停止作業。這並不提供持久、公開的單一應用程式停止或來源選擇功能，也無法在不檢視所影響之共用服務的情況下，使整組堆疊的切換變得安全。

### 開發模式與已選定的發行版 {#development-mode-and-a-selected-release}

本機堆疊可以執行其已註冊的工作樹或已選定的發行版。本機主機、作為 `cwd` 使用的專案簽出目錄，以及 `watch: true`，都不代表執行中的程式碼來自該簽出目錄。請檢查每個應用程式所觀測到的發行版身分與進入點。已封裝的靜態網頁伺服器不會執行 Vite 或提供 HMR；編輯簽出目錄並無法更新該伺服器。

目前的持久選定設定會套用至**整個堆疊**。`stack start --working-tree` 會變更該堆疊所有應用程式後續的啟動方式，且需要對該堆疊執行經檢視的停止作業。`project reread` 會保留已選定的發行版。目前尚無針對單一應用程式在工作樹與發行版程式碼之間切換的持久開關。請勿私下替換已安裝的酬載或重新定義擁有者項目來模擬此行為：這會繞過選定機制，且在復原時可能會遺失。

可靠的單一應用程式轉換，需要啟動、重讀與診斷機制採用相同的持久來源選定設定，並搭配僅限於所選應用程式的擁有者轉換。它必須保留其他行程的身分、能承受控制器中斷，並保留先前的來源以便回滾。在該合約實作並通過驗證前，含有共用科學服務或正式環境服務的堆疊，絕不可為了前端修復而切換為開發模式。

### 使用來自其他專案的應用程式 {#use-an-application-from-another-project}

消費端可以從獨立建置的生產端發行版中釘選一個應用程式。該生產端發行版必須已存在於控制器的發行版存放區中。請使用 `omnitron --json release show <release-id>` 取得其 ID 與確切的 `manifestSha256`；Console 也會在 **Releases → Built with → Manifest SHA-256** 下顯示相同的摘要。將這兩個值記錄在消費端組態中：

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

透過一般的 `omnitron release build` 命令建置消費端。它會檢查生產端閘門、封存檔大小與摘要、凍結進入點、套件來源與執行目標。沒有這些記錄的舊封存檔無法匯入。消費端別名只會變更應用程式在其堆疊中的名稱；不會重建封存檔或替換生產端的 SDK。消費端會攜帶確切的生產端資訊清單位元組及其封存檔，因此即使日後將獨立的生產端發行版從存放區移除，消費端仍可自給自足。巢狀匯入會保留每個生產端參照及其獨立的閘門結果。

在 **Releases → Artifacts** 中展開應用程式的來源，即可查看其生產端存放庫與提交、SDK 提交、目標與資訊清單鏈。CLI 純文字與 JSON 輸出會顯示相同的單一應用程式來源資訊。消費端頂層的來源欄位仍描述其自身的建置。這些是已記錄的建置輸入；目前的啟動觀測狀態仍位於 **Deployment state**。

已匯入的應用程式目前採用已驗證的**本機**發行版安裝方式。請依照前述方式準備並選定消費端發行版。生產端的 Node 執行檔、ABI 與平台必須與本機執行擁有者相符，且其自身的轉接器與相依套件必須保留在封存檔內。其預設工作目錄為已安裝的套件目錄。明確指定的 `cwd` 可以指向外部可變資料，但不得從開發簽出目錄重新引入執行時期程式碼或相依套件。`releaseFrom` 項目不能同時覆寫 `bootstrap`、`script`、`releaseEntry`、`releaseRoot` 或啟用監看器。

準備階段會驗證程式碼，但不會執行生產端的啟動程序。在透過正常應用程式生命週期取得其宣告之前，前置條件與拓撲細節仍屬未知；未解析的匯入會被明確回報。替換已選定的發行版時，遷移檢查會比對實際的生產端套件與其現有的遷移檔案。若缺少先前的來源追溯或已套用的遷移有所變更，更新將會被阻擋。

已匯入應用程式的遠端部署會在佈建或註冊變更之前即遭到拒絕。這需要由生產端擷取的部署宣告與相容的遠端擁有者；本機匯入並不會授予這些能力。較舊的本機擁有者可能會執行已驗證的套件，但不回報啟動收據。已選定的發行版與受檢視的檔案仍是有效的證據，但兩者都不會被呈現為已確認的目前行程身分。

### 在本機 Docker 服務中掛載發行版產物 {#mount-a-release-artifact-in-a-local-docker-service}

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

在 `apps` 中宣告 `web`。當由閘道器提供其檔案且堆疊不應啟動 web 行程時，請設定 `enabled: false`。發行版建置器會包含所參照的產物、檢查掛載宣告，並記錄任何已宣告的遷移程式。建置第一個消費端發行版時，不需要執行中的堆疊或既有的消費端安裝。

在啟動堆疊之前，請先準備並選定消費端發行版。Omnitron 會驗證已安裝的酬載，並以唯讀方式將其目錄掛載於 `target`。CLI 與 Console 中的堆疊診斷會列出仍在等待選定的應用程式、服務與目標。在產物安裝之前，拓撲即能顯示已宣告的服務。

### 讀取執行中應用程式的來源 {#read-the-executing-applications-origin}

已封裝的應用程式可以使用公開的 `@omnitron-dev/omnitron/runtime` 進入點，將其持久輸出與啟動時所准入的位元組建立關聯。正常的 Omnitron 啟動程序會在即時提供者初始化之前，透過 Titan 相依注入提供 `RUNTIME_CONTEXT`。這並不會讓 Titan 本身新增對 Omnitron 的相依性。

`InstalledRuntimeContext` 具有兩個明確的狀態：

| 狀態 | 意義 | 應用程式行為 |
| --- | --- | --- |
| `verified` | 已編譯的進入點、已安裝的酬載、SDK 繫結、Node 執行檔與允許的選項皆與私有安裝收據相符。 | 隨同新輸出一起記錄生產端與消費端身分。 |
| `unavailable` | 開發環境或舊版安裝沒有相容的來源合約。 | 回報未知的來源追溯，或拒絕需要該資訊的操作。 |

格式錯誤的中繼資料、經過變更的酬載或不相符的執行時期，都會拋出 `RuntimeOriginVerificationError`。這些失敗永遠不會轉變為 `unavailable` 內容。經過驗證的啟動子行程必須從同一個受檢查的安裝載入已編譯模組。工作樹開發模式則保留其一般的載入路徑。

經驗證的內容包含 `producer`（`ArtifactIdentity`）、`consumer`、`entry`、`payloadSha256`、`executableSha256` 與 `observedAt`。已匯入的產物會保留原始生產端的發行版、資訊清單、封存檔、專案提交與 SDK 提交。消費端則分別記錄已選定的發行版與應用程式別名。本機準備與遠端收據產生會使用相同的來源對應。當相容的擁有者驗證消費端繫結時，CLI 與 Console 會將其應用程式分組在該已選定的發行版下，並在展開的證據中保留每個原始生產端。因此，同一個消費端發行版中的不同生產端不會被誤認為相互衝突的部署。缺失或格式錯誤的消費端證據永遠不會成為已確認的選定項目；舊版啟動收據保留其原本的意義。
遠端匯入仍受前述部署限制的規範。

`ownerAttestation` 明確為 `null`：啟動時的酬載驗證並非行程擁有者的啟動收據，也不是對執行中記憶體的持續驗證。較舊的擁有者可能會執行該應用程式，同時其啟動身分保持未回報狀態。應用程式 SDK 無法新增擁有者不支援的能力。

對於獨立的已編譯指令碼，請在開始工作前呼叫 `verifyInstalledRuntime(new URL(import.meta.url))`。這會驗證實際的指令碼進入點；環境變數、原始碼簽出目錄的 Git HEAD 與套件版本都無法替代。瀏覽器 DTO 可以使用來自 `@omnitron-dev/omnitron/runtime/identity` 的 `ArtifactIdentity`、`assertArtifactIdentity` 與 `parseArtifactIdentity`，而不需匯入檔案系統或行程 API。解析只會驗證六個身分欄位；它不會准入產物，也不會證明呼叫端提供了真實的中繼資料。

對於資料收集器，請在開啟外部串流之前，先以該內容提交擷取工作階段，並在下游處理過程中保留該工作階段身分。請勿使用目前彙總器的執行時期重新標記歷史資料列或其他生產端的訊息。應明確保留歷史證據缺失的狀態。

### 封裝專案專屬的發行版 {#package-a-project-specific-release}

當專案需要加入自訂的已簽署資訊清單或原生產物時，請使用無介面的 `@omnitron-dev/omnitron/release-archive` 進入點。將核准的檔案填入全新的暫存目錄，然後在加入您的資訊清單之前先產生雜湊。

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` 會拒絕符號連結。封存檔寫入器也支援用於相依圖譜的內部相對連結、排序項目、保留可執行權限位元，並移除檔案系統時間戳記。當兩個建置器同時完成時，獨佔建立機制會保護既有的發行版。

## 建置與檢查 {#build-and-inspect}

註冊專案並提交其 `pnpm-lock.yaml`。所選定的專案提交（commit）會決定控制器如何取得框架。

- **套件登錄庫（Package registry）。** 在工作區的 importer 中宣告 `@omnitron-dev/omnitron`。控制器會解析專案的登錄庫組態、依據鎖定檔案的 SHA-512 摘要檢查原始封存檔、驗證其共同來源提交，並檢查已安裝的套件檔案。此時不需要同層級的 Omnitron 檢出目錄。封存檔必須包含完整的 `gitHead`；缺乏該證據的較舊套件無法確立其框架提交。登錄庫憑證屬於套件管理員組態，而非發行資訊清單（release manifest）。
- **已提交的框架封存檔。** 工作區可以在 Git 中釘選本機框架 tarball。請使用 `--omni-commit <sha>` 提供確切的來源提交。發行建置器會從所選來源獨立建置該提交、將套件內容與封存檔進行比對、檢查其鎖定檔案的 SHA-512 摘要，並驗證已安裝的套件檔案。不強制要求特定託管服務商或分支名稱。使用端專案所撰寫的資訊清單本身無法確立套件來源。
- **連結的檢出目錄。** 進行框架開發時，將工作區連結指向單一 Omnitron 檢出目錄。控制器會從其乾淨的複製目錄建置已連結的套件。混用已連結與登錄庫的框架套件會導致建置失敗。

### 判讀建置結果 {#read-the-build-result}

保留下來的資訊清單代表封裝已完成，並不代表該發行版本已通過所有檢查。CLI 與 Console 會解讀相同的閘門與產物記錄結果。僅當所有記錄的檢查均通過且沒有產物失敗時，`release build` 才會以 **0** 結束；若有任何檢查或產物失敗則以 **1** 結束；當檢查不存在或未完成時（包含 `--skip-gates`、逾時與被終止的檢查）則以 **2** 結束。失敗的優先順序高於未完成的檢查。訊號與較早階段的建置例外狀況仍維持其一般的非零結束代碼。

Console 會將未成功的建置標記為失敗、顯示具體的閘門或產物原因，並保留其發行 ID、資訊清單、日誌與個別結果以供診斷。建置檢查成功並不代表授權部署：在選取該發行版本時，仍會執行目標端、來源、執行時期、角色與生命週期准入檢查。

### 選擇 SDK 來源 {#choose-an-sdk-source}

儲存庫位置與信任機制是各自獨立的考量。Omnitron 使用 Git 而非託管服務商的 API 來檢查原始碼歷史紀錄。GitHub、GitLab、私有伺服器、鏡像站與本機儲存庫皆適用相同的合約。官方套件的儲存庫僅是其中繼資料所提供的預設值，並非平台強制要求。

請在工作區 `package.json` 中現有的發行閘門旁保留專案預設值：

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

`repository` 會選取實際的 SDK 來源。`ref` 為選填：完整的 `refs/heads/...` 要求確切提交必須屬於該分支；完整的 `refs/tags/...` 則要求其必須符合該標籤。省略此欄位並不代表預設為 `main`。組態會從所選定的專案提交中讀取。選取順序固定為：建置覆寫、已提交的 `omnitron.framework`，接著是已鎖定框架套件的儲存庫中繼資料。沒有儲存庫中繼資料的舊版套件會使用建置器套件所宣告的儲存庫。除非明確選取來源，否則連結開發會使用其連結的檢出目錄。無效的明確組態會直接失敗，而不會靜默改選其他來源。

單次建置的明確覆寫設定會取代上述選取結果：

透過 Console 或 RPC 選取其他 SDK 儲存庫或提供任何非空的環境變數覆寫時，必須具備當前的管理員工作階段，且在建置開始前需記錄可持久化的稽核意圖。Git、套件管理員或直譯器的來源指令碼與環境設定可能會以控制器的作業系統使用者身分執行程式碼。稽核只會記錄環境變數名稱，絕不記錄其值。空的環境物件不構成覆寫。操作人員仍可使用已提交的來源設定與現有控制器環境來建置已註冊的專案。本機 CLI 會以呼叫端作業系統使用者的現有權限運作；環境驗證依然適用。

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

整合元件與瀏覽器表單可使用來自 `@omnitron-dev/omnitron/release-source` 的純函式 `parseFrameworkSource` 來驗證相同的請求。它會回傳 `FrameworkSource` 合約，並拒絕未知欄位、語意不明的 ref 與憑證資訊；它不會擷取程式碼或授予建置權限。

Console 建置對話方塊在 **SDK source** 下提供相同的選項。一般建置不需要額外欄位。CLI 與 Console 會在建置進度中回報所選取的儲存庫、ref 與確切提交。覆寫設定會隨建置請求一併記錄，而產生的資訊清單會保留解析後的儲存庫、確切提交及任何必要的 ref。若不具備當前管理員存取權，或較舊的控制器未回報支援此功能，Console 會停用覆寫選項；這些控制器會維持原有的來源選取行為。
憑證必須保留在 Git 的 SSH agent 或憑證協助程式中；包含密碼或 HTTP 權杖的 URL 會在記錄請求前遭到拒絕。

登錄庫下載會使用 pnpm 本身的組態、驗證機制與 HTTP 用戶端。乾淨的選定工作區會提供 `pnpm-workspace.yaml` 與 `.npmrc`；使用者組態則提供憑證，包含僅限使用者的 `tokenHelper` 命令。範圍登錄庫、TLS 與 Proxy 選項遵循與凍結安裝相同的優先順序。下載驗證絕不會執行套件生命週期或 `.pnpmfile` 掛鉤。原始壓縮位元組必須先符合已提交的 SHA-512，其內容才能用來確立套件身分。

請在未設定 Git 儲存庫或物件重新導向（例如 `GIT_DIR` 或 `GIT_OBJECT_DIRECTORY`）的一般環境中執行控制器。來源驗證會拒絕這類覆寫，因為它們可能改變實際接受檢查的儲存庫。發行執行器會繼承周遭環境變數鍵值。若內部登錄庫請求需要移除某個鍵值，該請求會在啟動工作程序前遭到拒絕；部分環境變數集不會被視為隔離的程序環境。Git 憑證協助程式與 SSH 組態仍可正常使用。

### 從本機來源建置 {#build-from-local-sources}

已註冊專案的本機 Git 檢出目錄會提供所選定的提交；不需要可連線的專案託管服務來複製這些本機輸入。當所需的 SDK 提交僅存在於建置機器上時，請明確使用本機 SDK 儲存庫：

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

建置器仍會建立乾淨的複製目錄、執行凍結安裝與已宣告的閘門，並驗證封存檔內容。系統仍需已備妥的相依套件或可存取的登錄庫；選擇本機 Git 並不會讓缺少的套件憑空可用。若要進行完全離線的建置，請先備妥這些相依套件與任何閘門測試夾具。

來源發佈狀態是一項獨立的建置時期觀察結果。本機儲存庫即使尚未發佈到遠端，仍可成為有效的建置輸入。網路失敗或無法取得祖先提交紀錄屬於**未驗證**，而非提交未發佈的證據。僅憑快取的遠端追蹤分支並不足以確立發佈狀態。堆疊的 `release.requireOnRemote` 原則會決定部署時是否必須確認遠端已發佈。當此設定省略或為 `false` 時，發佈與否並非必要條件，但發行版本仍須滿足所有其他要求。若明確設為 `true`，則會強制執行該原則，包含匯入的產生端。來源覆寫不會略過閘門、總和檢查碼驗證或該項原則。這些狀態絕不代表應用程式正在何處執行。離線使用時，也必須確保所選來源、相依套件與已宣告的閘門在該環境中皆可用。

在 Console 中的 **Releases → Built with** 以及 CLI 命令 `omnitron release show` 可檢視框架來源與套件數量。在 CLI 上使用 `--json` 可檢查所記錄的 npm 版本與完整性摘要。在遠端堆疊上，登錄庫發行版本需要經過驗證的執行擁有者與相容的 Node 目標環境。其應用程式 SDK 仍維持產生端所識別的確切封裝相依圖；它不必與執行擁有者共用相同的 SDK 提交。單獨升級後端可能會讓較舊的執行擁有者繼續管理應用程式。

發行准入檢查會透過與安裝流程相同的已註冊 SSH 憑證、主機驗證與私有 Netron 端點來取得原生環境證據。它不會從公開的守護程式版本推斷相容性，也不要求應用程式必須使用控制器的 SDK。目前的遠端受管擁有者探測支援 Linux systemd 安裝環境；本機安裝則會在本機主機上驗證其常駐擁有者與原生可執行檔。若擁有者或控制器授權發生變更，該證明便會失效。無法連線的擁有者、不完整的目標環境或耦合的守護程式，皆會在任何遷移或應用程式重新啟動之前觸發拒絕。請修復指定的問題並重複執行發行檢查；單純變更建置戳記並無法確立相容性。

固定 `--project-commit` 可重現建置結果。針對連結來源，`--omni-commit` 用於選取修訂版本；針對登錄庫套件，則會檢查其封存檔中已釘選的確切提交。

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` 會為該堆疊的閘道環境納入靜態套件組合。部署時會保留執行中與已停止閘道所掛載的建置目錄，包括直接掛載建置目錄的較舊閘道。遺失 `current-<project>-<stack>` 連結並不會指向其他建置：原始掛載仍會受到保護，不會被保留清理機制刪除。當較新的建置發佈時，現有的瀏覽器分頁仍可繼續存取其以內容雜湊命名的資產。

`--keep-source` 會在建置成功後保留建置用的複製目錄。`--skip-gates` 會將閘門記錄為未執行；它不會產出適用於需要這些閘門之堆疊的已驗證發行版本。

若要將工作區現有的檢查作為發行閘門執行，請在工作區 `package.json` 中宣告其指令碼名稱。例如，當兩個指令碼皆存在時，可設定 `"omnitron": {"release": {"gates": ["typecheck", "test"]}}`。每個指令碼會依序透過 `pnpm run` 執行。失敗或中斷的指令碼會使後續每個閘門標記為 `not-run`。每個工作區僅可使用一種閘門定義。同時提供此清單與 `scripts/gates.mjs` 的專案會無法通過驗證。

部署前請先檢視閘門結果與產物清單。資訊清單描述了建置出的內容；守護程式的稽核軌跡則記錄了堆疊實際採用的發行版本。

## 了解已建置的內容與正在執行的內容 {#understand-what-is-built-and-what-is-running}

一個專案擁有多個堆疊。發布版本是一個已儲存的建置產物，可部署至多個堆疊；建置或下載它並不會啟動任何應用程式。請將以下觀察結果區分開來：

| 證據 | 所確立的內容 |
| --- | --- |
| 發布清單（Release manifest） | 原始碼提交、建置閘門與封裝產物 |
| 目前堆疊清查（Current stack inventory） | 觀察到的行程狀態、應用程式數量與節點可達性 |
| 上次記錄的部署（Last recorded deployment） | 該堆疊最新的 `stack.start` 稽核記錄 |
| 驗證證明（Attestation） | 探針量測的內容、所在堆疊與量測時間 |
| Git 發布快照（Git publication snapshot） | 建置時期記錄的原始碼發布結果；新建置會查詢宣告的遠端來源（origin） |

在 Console 中，選取專案並開啟 **Releases**。**Deployment state**（部署狀態）會列出其堆疊、配置位置、執行中／已設定的應用程式數量，以及上次記錄的部署。發布版本與堆疊的詳細資料頁面也會顯示相同的檢視畫面。堆疊與發布版本連結會串連這些檢視畫面。產物清單計算的是控制器上在所選專案篩選條件內的儲存空間，而非作用中部署的數量。**High host load**（主機高負載）會記錄建置主機在檢查完成時，其五分鐘平均負載高於 CPU 核心數的情況；閘門結果仍會分開計算。

例如，`dev: stopped, Apps 0/6` 與 `test: running, Apps 6/6` 描述了兩個已設定的堆疊，其中只有遠端堆疊正在執行。`test` 旁邊顯示的歷史發布版本，並不能證明這些行程在後續更新後仍使用該建置產物。更新後的擁有者會回報已驗證的啟動憑證：發布版本 ID、原始清單 SHA-256、產物 SHA-256、啟動 ID 與驗證時間會隨每筆行程觀察結果一併傳遞。只有當每個觀察到正在執行的應用程式都具備完整且一致的啟動證據時，Console 才會顯示 **Launch release verified**（啟動發布版本已驗證）。缺少對等節點、舊版擁有者、衝突的清單以及混合的發布版本都會保持明確標示。憑證僅識別在啟動時准入的產物，不會持續檢查已載入記憶體的程式碼。切勿從最後一筆稽核記錄、目錄名稱或建置快取標記來推斷啟動身分。無法連線的節點或失敗的清查請求會保持未知狀態，而非判定為已停止或空白。啟動憑證信任節點、其行程擁有者與本機檔案系統；它們並非針對已遭入侵主機或具有相同作業系統使用者權限之其他行程的已簽章遠端驗證證明。

擁有者也會獨立於憑證的 `launchId` 回報應用程式目前的 `generation`。當擁有者提供 generation 時，共用讀取器會要求這些資訊彼此相符。這涵蓋執行緒工作者、行程集區，以及沒有單一主 PID 的純工作者應用程式；`pid: null` 並不表示此類應用程式已停止。子行程的替換會使目前的憑證失效。對於已安裝的應用程式，自動替換會在衍生行程前重複執行原本的可執行檔與載入器環境驗證。一旦成員狀態穩定下來，擁有者便會再次檢查已安裝的發布版本，並僅確認在整個檢查過程中觀察到、確切且存活的監督程序子行程與集區工作者。檔案變更、准入失敗、遺失工作者或並行停止都會明確將原因保持為 **unreported**（未回報）。因此，正常的工作者回收機制無需重新啟動整個應用程式即可重新取得已驗證憑證。部分完成的調整大小作業可以確認實際成員；就緒狀態與請求的工作者數量仍為分開的觀察項目。

過期或格式錯誤的 generation 無法透過正數 PID 來補救。沒有 generation 的較舊擁有者會保留其基於 PID 的讀取方式；沒有主 PID 的應用程式會保持 **unreported**（未回報），直到更新後的擁有者能夠觀察其啟動為止。單靠後端更新無法憑空產生這項缺失的證據。對於分散式堆疊，每個實體複本都帶有自己的 generation 與憑證；彙總資料列絕不會替代無法使用的複本。

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

這個唯讀指令使用與 Console 相同的模型。結束代碼 `0` 表示現有觀察結果足以解析出報告；`2` 表示證據不完整，包括未回報的目前發布版本或無法取得的歷史記錄／清查資料；`1` 表示指令失敗。JSON 會將 `inventory`、`history` 與各堆疊的 `runningRelease` 分開列出。較舊的 `list` 與 `show` JSON 為了相容性仍保留 `deployedOn`，並透過 `deploymentEvidence: "audit-history"` 來標明其意義。

當缺少啟動證據或安裝內容可能已變更時，請使用堆疊的 Deployment state（部署狀態）資料列上的 **Inspect installed files**（檢查已安裝檔案），或在 CLI 中使用 `--inspect-installed`。這是一項可供檢視者使用的明確唯讀操作；它永遠不會在狀態輪詢期間執行，也永遠不會重新啟動應用程式。節點會將其讀取作業繫結至擁有者對行程、啟動時間與進入點的最新觀察結果，然後對保留的封存檔與目前的啟動引導程式進行雜湊計算。控制器會將封存檔的 SHA-256 **以及位元組數**與每個相符的專案清單進行比對。

結果會將保留的基礎發布版本與已安裝的修改項目區分開來。變更過的啟動引導程式或不同的回報框架建置版本會標示為 **modified**（已修改）。重複使用的產物可能符合多個發布版本：所有候選項目都會保持可見並標示為不明確（ambiguous）。相符的啟動引導程式僅為部分的安裝檢查；其他檔案與已載入的記憶體尚未獲得證明。磁碟觀察結果永遠不會建立啟動憑證。遺失的封存檔、不支援的節點後端、無法取得的建置戳記、目錄錯誤以及檢查期間發生的變更都會保持明確標示，而不會成為錯誤的相符結果。JSON 會新增一個獨立的 `installed` 集合而不改變 `runningRelease`；若有修改、不明確或檢查不完整的情況，同樣會以代碼 `2` 結束。

檢查作業設有上限限制：每個節點一次掃描、最多 32 個應用程式控制代碼、每次安裝最多 8 個封存檔、每個封存檔上限 512 MiB，且每個節點的封存檔輸入總量上限為 2 GiB。封存檔子行程有 10 秒的期限與受限的輸出；節點的磁碟作業有 45 秒的期限。單一堆疊最多檢查 16 個節點，並以 4 個並行請求進行，且會回報因時間預算而被排除的任何節點。較大型的安裝或缺少來源的情況需要另行進行完整性調查。系統不會接受檢視者傳入的任何檔案路徑、環境變數或封存檔內容。

中性的 **History: test** 標籤表示一筆已記錄的部署。**Git: publication recorded** 表示清單記錄了正面的原始碼發布結果。**Git: unpublished source** 表示其記錄了負面結果，包括明確為本機的來源。**Git: unverified** 表示建置器無法確立發布狀態。這些標籤描述的是原始碼證據，而非本機執行狀態、產物儲存區的上傳狀態或 Git 伺服器目前的可用性。

新建置會查詢所宣告遠端來源（origin）目前的分支與標籤。僅憑快取的遠端參照無法確立發布狀態。較舊的清單會保留其建置器所做的較弱遠端追蹤觀察結果；升級 Console 並不會強化或重寫這些憑證。請重新建置以取得新的觀察結果。現有的 `requireOnRemote` 堆疊原則會繼續評估已記錄的結果，因此升級不會在無聲無息中使已釘選的發布版本失效或影響回滾。

匯入的設定會保留其執行時期命名空間。部署狀態會將該命名空間聯結至標準專案／堆疊，並選取最新的記錄。衝突的記錄或無效的時間戳記會保持明確的不確定狀態；無需額外註冊專案。

瀏覽器安全的 `@omnitron-dev/omnitron/release-reading` 進入點匯出了 `readReleaseDeploymentState`、`stackDeploymentHistory` 與 `readSourcePublication` 供其他用戶端使用。它會組合現有的堆疊與稽核 API，而不進行任何佈建、啟動、停止或部署操作。

## 相依性身分識別 {#dependency-identity}

進行本機 SDK 開發時，請執行 `omnitron sdk init` 以安裝或升級受管理的 pnpm 勾點（hook）。相對的 `file:` 與 `link:` 覆寫會在開發設定檔中從取用端工作區解析，包括傳遞相依性。已發布的套件請使用 `omnitron sdk registry`，已提交的封存檔則使用 `omnitron sdk vendored`。

本機套件組合（bundle）會攜帶工作區套件與本機 `file:` 封存檔覆寫。它會向 pnpm 查詢有效的覆寫設定，驗證每個封存檔的套件名稱，並將其版本與 SHA-256 記錄於 `BUNDLE.json`。目標端會安裝完全相同的位元組。遺失封存檔或封存檔位於其來源工作區之外，都會導致建置失敗，而不會靜默改選已發布的套件。在套件組合完成前會再次驗證複本；打包期間變更封存檔也會使建置失敗。封存檔內容、解析設定與鎖定檔同樣會參與應用程式建置快取，包括同版本的替換。

直接相依性與選擇性相依性會使用與傳遞取用端相同的覆寫。登錄檔庫版本覆寫也會一併保留。平台專屬的二進位檔會在目標端安裝；macOS 的 `node_modules` 目錄樹絕對不會複製到 Linux。將相依性發布至 npm 後，請更新其版本與鎖定檔、移除其本機封存檔覆寫，並在部署前驗證全新安裝。

### 從登錄檔庫驗證相依性 {#promoting-a-dependency-from-npm}

對於協調同步的 Xec 或 Kysera 發布版本，請將每個確切版本與發布者儲存的 SHA-512 進行比對。已接受的上傳、發布標籤與可下載的 tarball 壓縮檔可能會在不同時間點才變得可見。請使用全新的快取依套件名稱與確切版本進行下載，以使用與安裝時相同的索引。如果在 npm 接受上傳後此讀取操作傳回 `ETARGET`，請保留原始憑證，並在登錄檔庫索引更新後重試讀取。

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

將下載位元組的 SHA-512 與登錄檔庫完整性資訊及準備憑證進行比對。一旦整批資料皆相符，請一併更新清單與鎖定檔。任何最短發布天數（minimum-release-age）的例外設定，都應限制在確切且已驗證的套件版本範圍內。請使用相同的 Node 可執行檔、pnpm 版本與目標環境，從兩個獨立的乾淨簽出執行兩次建置。比對執行時期、應用程式封存檔與靜態資產，接著針對目標執行時期測試所產生封存檔的准入情況。線上作用中的發布版本註冊記錄會繼續參照其原始摘要。

### 追蹤遠端傳輸 {#following-a-remote-transfer}

在專案工作區中開啟 **Deployments**（部署作業），或執行 `omnitron --json stack progress <project> [stack]`。每次遠端堆疊啟動都會為其各節點上的佈建與傳遞指派一個操作 ID。展開 **Transfer details**（傳輸詳細資料）即可複製該 ID、時間戳記或所選的發布版本。共用同一主機與應用程式名稱的兩個堆疊會擁有各自獨立的觀察記錄。每個堆疊、節點與應用程式的最新報告會保存在控制器記憶體中。較舊版本的控制器可能會提供不含工作區身分的報告，Console 會將這類報告置於明確的控制項之後。請使用 **Audit**（稽核）查看已記錄的啟動，並使用 **Releases**（發布版本）查看行程載入哪個產物的證據。

## 驗證已連結的原始碼簽出 {#validate-linked-source-checkouts}

開發中的應用程式可以共用同層級的 Omnitron 簽出目錄。發布版本建置器會使用已釘選提交的乾淨複製（clone）來重現該相對配置。應用程式工具可透過僅限 Node 的 `@omnitron-dev/omnitron/source-layout` 進入點使用相同的驗證機制：

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

規劃器（planner）會拒絕多個外部原始碼根目錄、非工作區目標以及逸出隔離建置目錄的配置。工具也必須檢查已安裝的連結與套件清單是否存在。已發布的相依性不需要同層級簽出配置。切勿以允許的連結數量上限來取代這項驗證：新增框架模組並不會改變配置是否可重現。

## 驗證已部署的系統 {#verify-the-deployed-system}

認證記錄了探針針對指定堆疊上發布版本所量測的結果。
僅建置成功本身並不能證明已部署的應用程式可正常運作。

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` 會在堆疊的節點上暫存該發布版本自身的探針，並於其部署租約下執行這些探針。專案會提供其探針實作。常駐程式（daemon）會記錄結果以及探針來源的出處資訊。

若要改為提交已收集的結果：

```bash
omnitron release attest <release-id> --stack test --from result.json
```

請擇一使用輸入模式：`--on-node` 或 `--from`。常駐程式會比對部署歷史紀錄來檢查認證的新鮮度。已記錄的探針失敗仍視為失敗；儲存結果並不會將其轉變為通過的閘門（gate）。

## 在機器之間移動發布版本 {#move-a-release-between-machines}

在常駐程式設定中配置 `releaseStore`，並將其憑證保存於保險庫（vault）中。傳輸指令會使用成品儲存庫（artifact store）：

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

拉取（pull）會在使發布版本於本機可用之前，先檢查接收到的發布版本。
`--root <dir>` 會變更本機發布根目錄。`push --repair` 會在發現儲存庫受損時重寫物件；這是一項明確的修復操作。

### 建置節點上的私有 S3 {#private-s3-on-a-build-node}

單一 S3 儲存貯體（bucket）可服務位於不同機器上的建置器（builder）。當建置器能直接連線時，請使用其 HTTPS 端點。對於繫結至迴路（loopback）位址的 MinIO 服務，請為位於儲存主機上的建置器設定其本機端點。在其他建置器上，請於常駐程式設定中新增通往同一儲存貯體的 SSH 路由。Omnitron 會使用 Xec 為每次傳輸開啟私有轉送 socket。CLI、建置工作（build job）與 Console 皆使用相同的設定。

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

SSH 服務帳號僅需針對所宣告的數字型迴路位址與連接埠進行本機轉送。請將其金鑰限制於該目的地，並保持停用 shell 工作階段、代理程式轉送、PTY 與遠端轉送。已加密的私鑰可在 `ssh.passphrase` 中指定保險庫項目。在啟用該路由之前，請透過節點註冊或其他受信任的管道驗證 SSH 伺服器指紋。S3 金鑰會獨立控制存取權限。請將寫入者的權限範圍限定於其專案的物件，並僅授予讀取者擷取已驗證發布版本所需的存取權限。

執行 `omnitron release preflight` 或開啟 **Releases → Build a release** 以檢視已設定的目的地。此檢查會讀取設定內容。請透過發布已檢查的發布版本、在另一台主機上進行拉取並比對索引的 SHA-256，以確認實際傳遞結果。關閉的 SSH 路由會中止傳輸。重複該操作會檢查 S3 索引。除非已設定路由，否則不同機器上的迴路端點會指向各自獨立的服務。在導入選用的 SSH 設定或將格式 2 索引寫入共用儲存貯體之前，請先升級所有參與的用戶端。

針對共用儲存庫，請為每個專案的前綴（prefix）核發獨立的寫入者憑證，並為其取用者核發唯讀憑證。授予寫入者對其專案物件的條件式 PUT 與 GET 權限。將管理身分保留在儲存主機上。在指派工作設定檔之前，先使用合成發布版本驗證存取權限。讀取者必須無法寫入、建置器必須無法寫入至其他專案的前綴，且對已知索引的匿名 GET 必須失敗。在每台參與主機完成拉取後以及傳輸中斷後，請比對實際的索引摘要（digest）與封存檔位元組。

僅供轉送的 OpenSSH 帳號可使用 `AuthenticationMethods publickey`、`AllowTcpForwarding local`、`PermitOpen 127.0.0.1:<s3-port>` 與 `MaxSessions 0`。請為此帳號停用 Unix-socket 轉送與反向轉送、代理程式轉送、X11 以及 PTY 配置。為每個節點核發獨立的金鑰，並使該帳號可讀取已授權的公鑰。確認生效的 `sshd -T -C` 原則，並實際測試一個允許的目的地與一個拒絕的目的地。將 SSH 憑證與 S3 憑證保留在各自對應的節點保險庫中。

請檢查 S3 伺服器的安全性支援以及其對條件式寫入的相容性。在廠商公告所記錄的條件下，2025 年 9 月已封存的 MinIO Community 映像檔會接受偽造的未簽章尾端（unsigned-trailer）寫入。隔離的儲存貯體與私有網路並不會驗證請求簽章。[MinIO 安全性公告](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## 保留可復原的成品 {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

若未使用 `--yes`，prune 會回報將被移除的項目。實際執行的清理作業會保護最新部署紀錄中所指名的發布版本。若無法取得該歷史紀錄，或所記錄的發布版本沒有身分識別，正常的清理執行將會拒絕執行。此保護機制並不認證目前的程序身分；在刪除之前，請明確保留復原成品並調查頻外（out-of-band）部署。

保留成品僅是復原的其中一個環節。先前的應用程式仍必須與目前的結構描述（schema）相容。請參閱[正式環境就緒度](../deployment/production-readiness.md)。

## 專案工具整合 {#project-tool-integration}

應用程式專屬的探針與帳號工具屬於應用程式儲存庫。Omnitron 負責提供節點傳輸、部署協調與容器位址。

容器環境會使用 `<PROJECT>_PG_CONTAINER`、`<PROJECT>_REDIS_CONTAINER` 與 `<PROJECT>_GATEWAY_CONTAINER`。命名空間源自已註冊的專案名稱，將其轉為大寫並將標點符號替換為底線。其值會使用堆疊實際的容器前綴。因此，名為 `sample` 的專案會收到 `SAMPLE_PG_CONTAINER`，即使其容器使用自訂前綴亦同。

此契約讓私有應用程式得以作為整合測試平台，而無須將其身分納入框架的一部分。

操作端（operator-side）的 TypeScript 工具可以從 `@omnitron-dev/omnitron/operations` 匯入 `createDaemonClient`、`ExecutionService`、`RemoteDeployer`、`buildBundle`、`archiveBundle` 與 `StackInfrastructureManager`。這是伺服器/CLI 進入點：請避免將其打包進瀏覽器套件（bundle）中，並讓常駐程式將傳輸憑證保留於其保險庫內。常規的 CLI 與 Console 管線仍是執行與追蹤部署的介面。

### 驗證部署收據 {#deployment-target}

管線（Pipeline）可能在暫存建置後便成功結束。若要判斷其是否同時啟用了預期的應用程式，請分別檢查已儲存的目標與執行收據。`@omnitron-dev/omnitron/deployment-target` 中的輔助函式可回答三個問題。

| 問題 | 檢查項目 |
| --- | --- |
| 這是否為預期的路由？ | `registeredDeploymentTarget` 會從單一無條件、無重試且無相依性的 Xec 步驟讀取 `OMNITRON_DEPLOYMENT_TARGET`。該目標會繫結專案、堆疊、節點 ID、操作端 commit、修訂版本與成品摘要。節點必須與該步驟相符。 |
| 這是否為已審查的請求？ | `matchesDeploymentRequest` 會比對執行（run）與 Pipeline ID、預期的定義修訂版本、目標以及選用的審查摘要。參數化執行不符合資格。 |
| 它是否回報已啟用？ | `deploymentConfirmed` 要求該次執行與單一 Xec 步驟皆成功、結束代碼為零，且最後一行 JSON 僅包含 `status: "confirmed"` 與相符的 `deployment`。 |

請對範圍探索（scoped discovery）的前兩項結果使用 `checkedDeploymentCatalog`。它會拒絕來自忽略該範圍之較舊控制器（controller）的無關資料列。已儲存的路由不授予任何權限。如需了解目前的程序狀態，請參閱[正在執行的發布版本](#understand-what-is-built-and-what-is-running)。

## 指令參考 {#command-reference}

| 指令 | 用途 |
| --- | --- |
| `omnitron release build <project>` | 建置已釘選的專案與執行時期 commit |
| `omnitron release list` | 列出控制器成品與已記錄的部署歷史 |
| `omnitron release status <project>` | 觀察堆疊配置、程序狀態與獨立的部署歷史 |
| `omnitron release show <id>` | 檢查 commit、閘門與成品 |
| `omnitron release attest <id>` | 記錄堆疊的探針結果 |
| `omnitron release push <id>` | 上傳至已設定的成品儲存庫 |
| `omnitron release pull <id>` | 擷取並驗證已儲存的發布版本 |
| `omnitron release prune` | 預覽或套用保留原則 |

對指令加上 `--help` 即可檢視其完整的選項集合。

## 在不損害執行中版本的情況下進行準備 {#prepare-without-damaging-the-running-release}

遠端應用程式安裝會使用以套件版本與成品摘要（artifact digest）識別的獨立目錄。重新安裝套件版本不會清除目前正在執行的目錄。傳輸、封存檔驗證或目標檢查失敗時，現有的應用程式檔案會保持原樣。已檢查版本（checked release）在送達時絕不會即時安裝套件。明確的舊版開發套件組合路徑具有獨立的安裝與引擎檢查；它並不能作為被拒絕之已檢查版本的後備方案。

安裝收據會記錄未變更的應用程式 SDK 與酬載、生產者與取用者身分、確切的執行目標以及實體擁有者繫結。即使 SDK 位元組相符，重複使用其他擁有者的收據仍會遭到拒絕。準備階段不會評估應用程式模組。已安裝的項目必須在啟動自我檢查或指令碼執行之前通過其收據檢查；遺失或遭修改的收據無法在無聲無息中將其轉變為開發應用程式。

對於每個節點，所有選定的成品都必須先成功安裝並完成遷移，才會發佈新的開機定義。若有任一項準備失敗，該節點上不會啟用任何候選項目。先前成功的遷移可能已經提交：這並非跨應用程式資料庫的交易。請使用向後相容的結構描述變更以及經過驗證的資料庫備份。

發佈作業會保留選定部署以外的應用程式定義、更新明確主機升級合約的版本路徑同時保留其勾點，並透過原子檔案替換寫入私有開機檔案。節點上的私有註冊快照支援在發佈或註冊失敗後還原先前的設定。多檔案發佈可能會被中斷；主機升級前置檢查會拒絕不一致的設定。設定還原本質上並不能證明執行中的程序已被回滾；請檢查應用程式健康狀態與部署結果。

### 超前執行中的簽出版本進行建置 {#published-source}

假設一個乾淨的已註冊簽出版本需要維持在修訂版 A，而其已發佈分支已準備好進入修訂版 B。針對單次 `xec update stack-auto` 操作，請在獨立的私有原則中於 `builder` 下放置一個 `publishedSource` 物件。它固定接受三個欄位。

| 欄位 | 必要證據 |
| --- | --- |
| `localCommit` | A 的完整 SHA。已簽出的分支、其本地分支參考與 HEAD 必須一致。 |
| `commit` | B 的完整 SHA，為衍生自 A 的不同提交。本地遠端追蹤參考與遠端通告的分支都必須指向 B。 |
| `remoteSha256` | 已核准擷取 URL 的小寫 SHA-256，不含結尾換行符號。該遠端必須只有一個擷取 URL 與一個相同的推送 URL。 |

簽發端會從已驗證的追蹤參考建置乾淨的快照，使已註冊的簽出版本及其相依套件保持原位。在分派之前若任一修訂版或遠端有所變更，將會阻擋此次更新。在審查、準備、啟用以及遺失回覆後的對帳期間，請保持使用相同的原則。事後的分支變更無法告訴您已分派的操作是否曾經執行。在做出下一個決定前，請先檢查其收據。

此模式不支援 `--watch`。省略 `publishedSource` 即可跟隨本地分支。若為後端交接，請另外驗證任何[歷史掛載收據](./backend-handoff.md#historical-mounts)。

### 在舊站台仍提供流量服務時暫存閘道 {#prepare-gateway}

對於直接閘道，請在**第一次** Files 傳遞期間請求暫存。從具備已審查應用程式原則的已建置控制器簽出版本出發，在準備階段停止以於切換前檢查結果。

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

準備階段會在原始站台維持上線的同時驗證候選目錄樹。既有的準備作業會保留其原始輸入。在啟用時，`preserve` 轉換會檢查執行中的基礎架構以及已審查的來源與目標目錄樹。返回操作同樣會檢查選定的世代。

如果該版本變更了一個現有的 OpenResty 模組，則對等雙方都必須支援 `--stage-gateway-lua`。請在首次準備時將它與 `--stage-direct-gateway` 一併納入。在已掛載的目錄樹中，只能變更一個權限模式為 `0644` 的一般 `lua/<name>.lua` 檔案。該目錄必須在同一個閘道容器中維持以唯讀方式掛載。

在保留的停止點期間，接收端會驗證已掛載的位元組、測試設定，並在驗證後允許執行一次重新載入。它必須在同一個主程序下觀察到穩定的替換工作程序。如果遺失回覆或工作程序發生偏移，請保留兩個建置版本、停止記錄以及接收端日誌。在進行下一個動作之前先對該操作進行對帳。請勿重複執行重新載入。

`omnitron fleet publish-assets` 會獨立保留不可變的公開資產。請選擇一個節點 ID 或 `--local`，並透過 `--request` 提供擁有者與已釘選的來源清單。收據會回報新增與重複使用的檔案。這可讓舊的雜湊區塊在切換前後持續供瀏覽器存取。

部署協定使用三個隱藏的接收端指令。`omnitron fleet stage-static` 用於驗證已上傳的目錄樹，`omnitron fleet select-static` 用於檢查或切換直接選擇器，而 `omnitron fleet gateway-operation` 則處理已核准的發佈。請執行經過審查的部署工作流程，而不要手動呼叫這些背景工作程式。請參閱[主機升級指南](https://github.com/omnitron-dev/omni/blob/v0.4.39/apps/omnitron/HOST-UPGRADES.md)。

### 驗證下一次背景服務啟動 {#verify-daemon-startup}

在受控的背景服務升級之前，Omnitron 會將服務中的清單與新啟動的背景服務將從磁碟載入的設定進行比對。若缺少應用程式或存在過時的版本路徑，前置檢查會在停止背景服務之前失敗。分叉背景服務實際使用的 Node 執行檔會被擷取並重複用於受控重新啟動，而不會變更主機的全域 Node 連結。Systemd 升級會保留所擷取單元的執行時期繫結。還原後必須通過應用程式專屬的健康檢查。

沒有執行時期的新節點預設使用 Node 22.23.4。既有的執行時期不會因部署而被全域替換。在升級同時執行其他軟體的主機時，請檢查應用程式引擎相容性，並使用明確限定範圍的執行時期或監督程式設定。
