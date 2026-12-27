---
id: "zh-tw/omnitron/releases"
slug: "/zh-tw/docs/omnitron/releases"
title: "發行版本與驗證"
description: "從鎖定的專案與執行時期提交建置、驗證產物、在堆疊上進行認證，並保留復原路徑。"
locale: "zh-tw"
canonicalId: "omnitron/releases"
canonicalSha256: "2c9bfb708dd27015"
---

# 發行版本與驗證 {#releases-and-verification}

`omnitron release` 將建置產物與部署產物分離。每個發行版本都會記錄建置應用程式所使用的 **專案提交** 與 **Omnitron 提交**。建置作業會在乾淨的複製環境中執行，並儲存其檢查關卡、產物與資訊清單。

## 本機 SDK 開發與登錄檔部署 {#local-sdk-development-and-registry-deployments}

請為您的工作區[設定套件登錄檔](../getting-started/package-registry.md#project)，並為建置執行器提供獨立的讀取權限。在建立發行版本之前，請先驗證鎖定的版本是否皆可取得。

在您的 pnpm 目錄（catalog）中提交確切的平台版本，以及產生的登錄檔鎖定檔案。若使用本機框架簽出目錄，`omnitron sdk init` 會為取用端儲存庫準備一個小型的 pnpm 掛鉤（hook）。請提交該掛鉤及其更新後的鎖定檔案。切換已安裝的相依套件前，請先停止工作樹應用程式。在取用端工作區中執行：

```sh
omnitron sdk dev /work/framework --stack dev
```

此指令會建置所選取的套件，並驗證其在各工作區匯入端之間的實體解析路徑。`.omnitron/dev-sdk` 下的私有設定檔會為一般安裝、測試指令與 IDE 提供本機覆寫與 pnpm 鎖定資訊。編輯平台程式碼時請保持此指令持續執行。它會監看原始碼變更、等待建置成功，接著重新整理已命名本機堆疊中啟用監看原則的受影響線上應用程式。Vite 前端可透過正常的 HMR 路徑提供所選套件的已建置模組。若要自行控制應用程式重新載入，請省略 `--stack`。使用 `--no-watch` 可單獨安裝設定檔，並可使用 `omnitron sdk dev --stack dev` 恢復監看。已儲存的選取項目會保留下來，但監看器為前景程序：當該指令結束時便會停止。

變更選取項目時，會先將目前的相依套件安裝內容與建置輸出保留在 `OMNITRON_DEV_CACHE` 中。此復原複本獨立於應用程式資料庫備份之外：它可讓 `sdk recover` 無需重新建置或重新解析相依套件，即可還原先前的確切 SDK 位元組。請將快取置於具備足夠空間容納所回報保留位元組數的開發磁碟區上。當選取項目已處於啟用狀態時，明確的單次重建或經審核啟動同樣會保留復原複本。不過，Turbo 快取命中仍可能取代輸出目錄中的檔案。

自 Omnitron 0.4.13 起，每一行 SDK 進度都會標明下一個階段，並列出已完成階段的耗時以及總經過時間。清查階段會量測所選檔案；保留階段會複製這些檔案並檢查複本；驗證階段則會重新檢查原始檔案並儲存復原證明。所回報的 MiB 數值涵蓋相依套件與產生的輸出。

檔案讀取、輸入檢查與獨立複製作業皆以受限並行數執行。該證明會依確定性順序記錄內容、權限模式與符號連結。若複製失敗，系統會等待所有作用中的寫入器完成後，再移除私有暫存目錄。復原功能會拒絕外部編輯，或無法確立所有權的中斷寫入。進行復原前請先停止原始碼取用端；逾時並不足以證明舊寫入器已經停止。

對於刻意停止的工作樹堆疊，請先確認其上次停止時有保留基礎設施。針對該已停止狀態取得新的啟動審核，再將其摘要傳給 SDK 監看器：

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

監看器會建置 SDK 並為該次停止請求單次啟動。首批確認的應用程式世代會建立 SDK 收據。若遺失回覆，請先檢查回報的狀態再重試。自行管理 HMR（`watch: false`）的應用程式會分開回報。加上 `--no-watch` 可執行單次經審核啟動。

`omnitron --json sdk status` 會回報作用中的來源與已驗證的匯入數量。加上 `--stack dev` 可將現有收據與擁有者目前的世代進行比對。
停止使用開發版 SDK 的應用程式後，請選擇符合專案鎖定檔案中發行方式的指令。

| 專案發行方式 | 從開發模式返回 | 驗證方式 |
| --- | --- | --- |
| npm 套件 | `omnitron sdk registry` | 已安裝版本與 SHA-512 符合凍結的登錄檔鎖定檔案。 |
| 已提交的 SDK 封存檔 | `omnitron sdk vendored` | 封存檔 Git blobs、鎖定檔案雜湊、已安裝套件檔案與遞移框架相依套件皆相符。 |

在根套件資訊清單中將 `omnitron.release.frameworkInput` 設為 `"registry"` 或 `"vendored"`，即可要求發行建置必須使用該輸入來源。針對隨附封裝（vendored）的發行版本，請透過 `--omni-commit` 提供完整的框架修訂版本，並提供用於重現建置的原始碼儲存庫。建置器會在安裝專案前檢查封存檔。若發行方式切換遭中斷，請使用 `omnitron sdk recover`。

## 重建產物 {#rebuilding-an-artifact}

指定目標的建置會解析與背景服務相同的堆疊名稱。它會從乾淨簽出環境中的已註冊目錄讀取 `omnitron.stacks.json`，接著套用生態系統檔案中的宣告，並在名稱衝突時以生態系統檔案優先。產物選取、資料庫遷移程式與閘道靜態資源皆使用該解析後的對應表。無效的堆疊檔案會中止建置。

請註冊包含生態系統設定檔的目錄。建置器會在選定的提交處複製整個儲存庫，並從其註冊路徑讀取此設定檔。從該處起，它會向上尋找直到儲存庫根目錄為止最接近的已提交 `pnpm-lock.yaml`。該鎖定檔案所在的目錄負責相依套件安裝、工作區建置與檢查關卡。巢狀設定可共用 monorepo 的鎖定檔案。資訊清單會在 `project.directory` 中記錄其相對路徑。

請在每個啟動應用程式中將 `@omnitron-dev/titan` 宣告為執行時期相依套件。封裝期間，建置器會在已安裝的應用程式圖內解析其公開進入點。若僅由上層工作區提供 Titan 相依套件，此檢查會在寫入封存檔前失敗。

請使用已簽入的鎖定檔案及其鎖定的套件管理器，從乾淨的專案與框架提交進行建置。乾淨框架套件中的建置時間戳記為提交時間；發行記錄則會記載建置實際執行的時間。不含 Git 中繼資料的原始碼匯出可提供以整數 Unix 秒為單位的 `SOURCE_DATE_EPOCH` 作為建置戳記。CI 會比較兩個獨立編譯並封裝的封存檔之 SHA-256，並驗證變更檔案內容或可執行權限時雜湊值亦會隨之改變。

相同的封存檔雜湊值僅能識別交付的位元組，本身並不能識別正在執行的程序，也無法證明為 macOS 建置的原生相依套件能在 Linux 上執行。檢查堆疊時，請搭配啟動收據與目的地的執行時期環境進行確認。

### 選擇建置儲存空間 {#choose-build-storage}

原生建置器、發行目錄、產物檢查與清理作業皆使用同一個 `OMNITRON_RELEASES_DIR`。若未設定，發行版本會存放在 `$OMNITRON_HOME/releases`（預設為 `~/.omnitron/releases`）。請在控制器與 CLI 的環境中同時設定此變數，以將原始碼簽出、已安裝的建置相依套件、日誌與產物放置於專用磁碟上。

請先在已掛載的建置磁碟上建立目錄。例如：

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

發行目錄必須為絕對路徑且已存在。無法使用的磁碟會導致作業失敗；Omnitron 不會建立替代掛載路徑，也不會退回使用系統磁碟。暫存建置輸出會使用作業系統暫存根目錄（macOS/Linux 為 `TMPDIR`，Windows 為 `TEMP`/`TMP`）下的唯一私有目錄。每個子程序都會取得該私有目錄；正常完成、失敗與取消時皆會將其移除。建置程序異常終止可能會留下暫存資料。當測試會建立 Unix socket 時，請保持暫存根目錄路徑簡短。`--keep-source` 會保留原始碼簽出，但不會保留暫存檔案。

儲存空間的選擇屬於主機層級。單次建置的環境覆寫無法變更這些路徑。變更目錄並不會遷移現有的發行目錄清單：請保留其產物與註冊資訊，並協調任何搬遷作業與作用中建置及部署。執行中的控制器必須透過其正常、經審核的啟用流程來接收相同的設定。

### 驗證獨立的工作複本 {#qualify-a-separate-working-copy}

在每個簽出目錄中，請使用專案鎖定的 Node 目標版本與 pnpm 版本來安裝相依套件。請維持 `verifyDepsBeforeRun: error`。將整個 `node_modules` 符號連結至另一個簽出目錄，同時也會重複使用該簽出目錄的工作區狀態與連結；單靠相符的鎖定檔案並不足以使其成為此簽出目錄的安裝結果。請改為共用套件管理器的[內容可定址儲存庫](https://pnpm.io/symlinked-node-modules-structure)。在全新的簽出目錄上，請如常執行專案宣告的檢查：

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

當儲存庫已包含所有必要套件時，安裝可使用 `--offline`。缺少套件即代表前置條件失敗。請維持鎖定檔案、封存檔完整性檢查與允許的建置指令碼完整不變。直接執行底層測試二進位檔有助於診斷失敗原因，但無法證明正常的套件管理器進入點已通過檢查。原生相依套件必須符合所選的 Node、作業系統與架構。

工作複本的檢查僅涵蓋該次執行期間存在的檔案。若要進行發行，請提交預期的原始碼並使用現有的建置器。它會建立全新的複製目錄、從凍結的鎖定檔案安裝，並記錄宣告的檢查關卡與產物。對於隨附封裝（vendored）的框架封存檔，請提供其完整原始碼修訂版本以及包含該版本的本機儲存庫；建置器會重現並驗證其位元組。重現作業會在停用 Turbo 快取讀取的情況下，執行框架宣告的 `pnpm run build`（包含任何輔助產生/宣告步驟），而不會以部分任務清單替代。在執行應用程式安裝或檢查關卡前，結果必須符合每一個已提交封存檔的 SHA-512。
本機 Git 儲存庫即為受支援的來源，不需要先推送至遠端。

目前的 SDK 套件建置會從工作區鎖定檔案解析編譯器。對於歷史版本的 SDK，請將該修訂版本所需的建置工具保留在隔離建置器的 `PATH` 中。若其建置指令碼呼叫了 `npx`，請一併納入隨附於所鎖定 Node.js 發行版的 npm CLI。在驗證完整發行版本之前，請先在相同的映像檔、相同的 `PATH` 與網路原則下執行該套件宣告的建置。完整建置的收據將會識別產生的產物。

隔離的控制器目錄可將驗證註冊資訊與輸出隔絕於執行中控制器的登錄表之外。請為該次嘗試建立全新目錄、維持其背景服務停止，並對兩個指令使用相同的目錄：

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

請註冊包含 `omnitron.config.ts` 的目錄，該目錄可巢狀位於 monorepo 之中。請透過工作區 `package.json` 中的 `omnitron.release.gates` 或其現有的 `scripts/gates.mjs` 來宣告檢查關卡，切勿兩者並用。若兩者皆未設定，資訊清單會記錄 `not-run`；產物本身並非測試通過的證據。`OMNITRON_HOME` 僅隔離控制器狀態，並不隔離測試資料庫、應用程式連接埠或外部服務。請為專案的檢查單獨設定這些項目。

### 保留套件管理員解析語意 {#keep-package-manager-resolution-semantics}

經過檢查的發行版本會保留從其凍結鎖定檔安裝的正式環境相依性圖表。建置重複使用機制會對生效的 pnpm 覆寫規則、其排列順序與本機覆寫封存檔內容進行雜湊計算。因此，限定版本的檔案、別名、特定父層選擇器以及相依性移除規則，都會在無須轉換為其他套件管理員規則的情況下，共同參與相同的建置識別。變更同一路徑下封存檔的位元組會使重複使用失效；而在另一個暫存路徑上進行完全相同的簽出則不會失效。本機覆寫封存檔必須保留在所選工作區內，並維持其經過驗證的位元組內容。

可透過 npm 安裝的原始碼套件組合則是另一種輸出形式，其支援的覆寫格式範圍較窄。具體而言，pnpm 的 `parent>child` 僅針對直接子相依套件，而 npm 的巢狀覆寫同時會影響更深層的後代套件。Omnitron 會拒絕不支援的轉換，而不會擴大其影響範圍。限定版本的本機封存檔同樣需要經過檢查的發行版本路徑：

```bash
omnitron release build <project>
```

這會為所選目標封裝經過驗證的已安裝相依性圖表，且不會放寬原始碼、鎖定檔、封存檔或執行時期准入檢查。請參閱原生的 [pnpm 覆寫語意](https://pnpm.io/settings/dependency-resolution#overrides) 與 [npm 套件組合覆寫語意](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)。

### 保持儲存庫身分與憑證分離 {#keep-repository-identity-separate-from-credentials}

儲存庫位址會成為 CLI、Console 與匯出資訊清單中的公開建置來源資訊。請使用 Git 憑證協助程式或 SSH 代理程式進行驗證。發行版本建置會在複製或記錄位址之前，拒絕包含 HTTP 使用者資訊、密碼、查詢參數或片段的遠端 URL。一般的 SSH 使用者名稱與本機儲存庫路徑仍受支援。

既有的不安全或格式錯誤資訊清單會被回報為**無效的資訊清單**，並附上安全的拒絕原因；它不會被視為未完成的建置。目錄會扣留其原始中繼資料，包含內嵌的產生端資訊清單。准入檢查會驗證相同的身分識別，而不會變更其釘選的位元組。請還原經過驗證的原始資訊清單，或使用不含憑證的遠端位址建立新的發行版本；編輯已選取的資訊清單會使其摘要失效。

### 獨立的專案作業 {#independent-project-operations}

專案團隊可以從 CLI 或 Console 中的 **Releases → Build（發行版本 → 建置）** 提交控制器建置作業。兩者皆會提交至相同的 Netron 服務。傳回的作業 ID 可在各用戶端之間識別該項工作。關閉用戶端後，該作業仍會由控制器持續監管。

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

執行 `omnitron --json release preflight` 以檢查已安裝的工具、建置插槽與發佈支援情況。Console 建置對話方塊會讀取相同的能力資訊，並相容於僅具備單一獨佔建置器的較舊控制器。不同專案可以同時進行建置。重複提交的請求會遭拒絕，並回傳既有的作業 ID；請使用該 ID 追蹤或取消作業。控制器預設最多同時啟動兩個建置作業，在單一 CPU 的建置器上則為一個。請在執行個體組態中設定 `releaseBuildConcurrency`，以符合 CPU、記憶體、磁碟與測試服務的容量。其餘專案會依提交順序排隊等待。取消排隊中的作業會在安裝或執行前將其移除。每個執行中的作業都擁有獨立的原始碼目錄、記錄檔、處理程序群組與取消訊號。

排隊中與執行中的作業會顯示在專案的 **Releases（發行版本）** 檢視畫面中。全域工作區則會顯示跨專案的作用中作業。操作人員可以取消單一作業，檢視者則可檢視其進度。環境覆寫需要管理員權限。作業歷史紀錄會保留環境變數名稱，並省略其值。控制器重新啟動後，最終資訊清單會復原該結果。未完成的作業會被標記為已中斷，並可供檢查。若要重試，請建立新的提交請求。

#### 部署合格的發行版本 {#deploy-a-qualified-release}

請在與執行目標相符的機器上進行建置，包含 Node 執行檔、ABI 與 libc。前景的 `release build` 進入點支援在沒有運作中控制器的隔離 CI 建置器上執行。已組態的共用 S3 相容發行版本存放區會在建置器與控制器之間傳遞合格的發行版本。索引會在所有位元組都送達後才發佈。目前的寫入端會依 SHA-256 定址每個承載，並使用條件式 S3 PUT 提交格式 2 索引。在相同 ID 下擁有不同建置的並行發佈端，無法覆寫已勝出的承載；同一建置的並行量測結果則會合併至目前的索引中。讀取端會在安裝發行版本之前驗證每個承載與資訊清單。

在啟用格式 2 寫入之前，請先升級會從共用存放區發佈或提取的控制器。目前的讀取端亦相容於格式 1。未變更的舊版索引會維持格式 1；更新其內容或執行修復時，則會發佈經過驗證的格式 2 快照。已安裝的應用程式會繼續使用其本機選取項目。S3 端點必須支援條件式 PUT 與強 ETag。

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

當控制器公告了已組態的目的地時，**Releases → Build a release（發行版本 → 建置發行版本）** 會提供 **Publish verified build to shared store（將已驗證的建置發佈至共用存放區）** 選項。兩個用戶端會提交相同的作業。發佈作業會在所有關卡通過且所請求的成品建置完成後啟動。最終收據會包含索引的 SHA-256。如果控制器遺失了回應，請檢查該作業並使用 `release push <id>` 核對已建置的項目。隔離的建置器仍可執行前景建置，並從已組態的機器透過 `release push` 發佈其經過檢查的目錄。

**Releases → Deploy（發行版本 → 部署）** 與堆疊的發行版本對話方塊皆可接受目錄選取項目或確切的發行版本 ID。初始檢查為唯讀作業。**Fetch and verify（擷取並驗證）** 會將缺少的發行版本傳輸至控制器目錄，並重新執行目標准入檢查。準備作業同時會為本機堆疊暫存已安裝的封存檔。位於不同堆疊的操作人員若請求相同的缺少發行版本，將會共用該次下載。不完整的本機目錄會完整保留以供調查。明確執行的 `stack start --release` 可自行從已組態的存放區擷取；自動恢復則會使用已安裝的選取項目。

在啟動期間，互動式 CLI 與 Console 會顯示所選專案、堆疊與發行版本不斷變化的節點與應用程式觀測狀態。對話方塊可在執行繼續進行時開啟堆疊頁面。傳輸完成或進度摘要無法使用並不代表啟動已完成。部署完成後，請檢查啟動收據與應用程式就緒狀態。復原作業會透過相同的准入與啟動操作來使用先前的已驗證發行版本。當遷移會變更保存資料時，請檢查資料庫相容性並保留堆疊專用的復原點。

建置插槽與部署租約各自保護不同的資源。在互不重疊的節點上，各專案可獨立部署。不可變部署在共用節點上最多會等待五分鐘，以等待已識別的寫入端完成作業。可在堆疊宣告中將 `settings.deploymentLeaseWaitSeconds` 設定為 0 至 1800；設為 0 時會立即回報資源競爭。`stack progress` 與 Console 部署檢視畫面會顯示被佔用的節點以及持有租約的堆疊。等待期間會釋放其他已取得的節點。發生資源競爭後，在首次異動之前會進行新的准入檢查。未解決的遠端命令需要人工檢查。進行不可變部署時，所有目標節點都必須可連線以取得其租約。

控制平面設計文件說明了共用主機的所有權邊界與失敗情境。[多專案部署稽核與設計](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### 檢查遷移來源資訊 {#inspect-migration-provenance}

應用程式成品會在 `artifacts[].packageSource` 中記錄其所屬的 Git 套件。`migrations` 對應表會識別受追蹤的遷移檔案；`migrationPrograms` 則會識別明確宣告的進入點模組，包含檔名中未帶有 `migrations` 的登錄檔。

每個已宣告的項目都會記錄原始碼路徑、Git blob 與 SHA-256，以及來自實際封裝閉包的編譯後路徑與 SHA-256。建置器會使用與部署相同的資料庫所有權與堆疊覆寫設定。搭配 `--for <stack>` 時，它會記錄該堆疊的宣告；若未指定堆疊，則會合併已組態的堆疊並拒絕相互衝突的繫結。它會驗證實體檔案與已提交的原始碼位元組，而不會執行應用程式或遷移程式碼。

程式來源資訊並不能證明資料庫中已執行了哪些遷移，也不會盤點每一個匯入的原始碼檔案。新增遷移時，登錄檔可能會隨之變更；其指紋獨立於不可變的遷移檔案對應表之外。共用的 Kysera 執行器仍負責將已套用的遷移主體與資料庫歷史紀錄進行比對。匯入的應用程式會保留產生端的紀錄。較舊成品中若缺少紀錄則代表**未知（unknown）**，且空的遷移檔案對應表並不能證明不存在遷移程式。

### 在不執行封存檔的情況下進行檢查 {#inspect-an-archive-without-running-it}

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

請從經過審查的發行版本選取項目中取得 `trustedManifestSha256`，且需獨立於受檢查的存放區之外。結果會包含使用端成品、其原始產生端與目標、經過驗證的閉包，以及每個所請求檔案的大小與 SHA-256。預設存放區可透過 `releasesRoot` 覆寫。

檢查作業會重複使用發行版本載入、受限解壓縮與完整閉包驗證機制。它允許目標與檢查機器不同，且絕不會匯入應用程式碼、啟動擁有者或記錄安裝。所請求的檔案必須是實體的一般成員檔案。雜湊計算採用串流處理；啟用 `includeContents` 時，每個檔案上限為 4 MiB，每次請求上限為 16 MiB。除了啟動進入點之外，最多可請求 64 個檔案。無論成功或失敗，私有的暫存複本都會被移除。既有完整樹狀驗證器的資源限制依然適用。

這僅能證明封存檔相對於受信任資訊清單的完整性，並不代表具備部署權限、已通過發行版本關卡、應用程式行為正確或遷移安全無虞。缺少已記錄編譯啟動項、閉包或目標的舊版封存檔會遭到拒絕。共用載入器會驗證所選發行版本中的所有封存檔，因此只要有同級成品遺失或損毀，檢查作業同樣會遭到拒絕。

### 符合執行目標 {#match-the-execution-target}

經過檢查的應用程式封存檔包含其編譯後的程式碼、正式環境相依套件、已安裝的選用套件以及已解析的對等相依套件（peer dependencies）。請使用目標作業系統、架構、Node 二進位檔案與 libc 來建置該封存檔。`omnitron release show <release>` 與 **Releases → Built with** 會顯示該目標資訊。較舊的資訊清單（manifest）會顯示 *Target not recorded*。JSON 輸出也會包含 Node 執行檔摘要。

應用程式擁有其完整的 SDK 與啟動（bootstrap）配接器。本機與遠端安裝都會保留相同的已封存相依性圖譜：套件位元組、對等相依套件、選用相依套件與模組識別均維持建置時所准入的內容。獨立更新的擁有者（owner）會提供程序監督與確切的 Node 執行檔；它不會替換應用程式的 Titan 或 Omnitron 套件。應用程式 SDK 提交（commit）與擁有者提交是各自獨立的識別，兩者可以不同。

這兩種路徑都使用相同的有界封存檔解壓縮與閉包驗證。在執行之前，它們會驗證封存檔摘要與大小、編譯後的啟動進入點、私有套件圖譜、完整承載資料（payload）、目標環境以及允許的 Node 選項。經過檢查的傳遞（checked delivery）會離線執行，不會安裝相依套件或重新繫結圖譜。若發生不符，系統會拒絕該操作並回報原因；請針對所需目標重新建置，或修復宣告的輸入，而非修改已安裝的封存檔。

遠端准入與經過檢查的傳遞會使用相同的已驗證原生擁有者探測器。它會驗證已註冊的監督程式（supervisor）、執行中程序、封裝執行時期與私有 Netron 常駐執行協定 1。該探測器會使用擁有者實際的 Node 執行檔來量測目標環境，獨立於控制器與 SSH 登入 Shell 之外。准入檢查會將平台、架構、Node 版本、原生 ABI、執行檔 SHA-256 與 libc 與每個成品的產出端進行比對。相符的框架提交無法替代這項證據；不同的框架提交仍是有效的。

接收端後端會從其經過證明的執行時期提供解壓縮器；擁有者則提供執行繫結。在傳遞、註冊與啟動之前，系統會檢查擁有者 ID、PID 與控制器紀元（epoch）。若出現未知的協定、耦合的背景服務（daemon）或已變更的授權，該操作將被拒絕。這些檢查會保留現有的角色與接收端隔離（fencing）要求；它們並非跨節點的交易。較舊的擁有者可以執行其應用程式自身相容的 SDK，而無需宣告較新的啟動回條功能。

選用的 `NODE_OPTIONS=--max-old-space-size=<MiB>` 設定必須符合封存檔中記錄的值。額外的模組路徑、載入器與預先載入項目無法獲得證明。啟動後，擁有者會驗證應用程式進入點、執行時期與已安裝的檔案樹。啟動回條讓 CLI 與 Console 能夠區分傳遞歷史記錄與程序實際上正在執行的發行版。

### 在遺失回應後解讀遠端啟動狀態 {#remote-start-evidence}

連線中斷會留下兩個獨立的問題：接收節點是否已啟動應用程式？控制器能否確認目前正在執行的是哪個發行版？在重複執行啟動之前，請先檢查接收端的啟動回條、線上應用程式數量以及應用程式健康狀態。

在 SSH 回應遺失後，控制器可以讀取接收端的作用域診斷資訊。它能區分待處理結果、逾時、背景服務連線遺失以及已變更的組態。部分啟動可能會包含線上應用程式的數量。原始 CLI 輸出則會保留在接收節點上。

當唯一未完成的檢查是首次 Docker 健康探測時，佈建（provisioning）最多可等待兩分鐘。在安裝應用程式之前，它會檢查相同的容器識別以及完整的佈建結果。

### 固定本機堆疊 {#pin-a-local-stack}

本機堆疊可以將其應用程式程式碼與開發人員的簽出（checkout）目錄分開。其選定的發行版會識別未來啟動時所使用的封存檔與資訊清單。已註冊專案的組態仍會提供其工作目錄、環境、資料位置與基礎設施。從未選定過發行版的堆疊則會繼續從其工作樹啟動。

准入檢查會將組態的原始碼輸入與發行版提交進行比對。相對匯入可以存取同一儲存庫中任何位置的同層組態或共用檔案；這些檔案與隨附的組態目錄都會參與檢查。使用到的符號連結及其解析後的目標都會參與其中：僅變更連結無法在目前位元組相同的情況下靜默選取另一個組態。每個使用到的連結都必須受到追蹤，包括目錄路徑中的連結；其解析後的目標必須留在同一儲存庫內，且不能是被忽略的原始碼輸入。相同的規則也適用於隨附組態檔案所使用的連結。未受追蹤或逸出儲存庫的連結、被忽略的目標、位於儲存庫外部的匯入程式碼，以及位於未具自身已驗證繫結之 Git 子模組內的原始碼，都會被拒絕准入。

輸入清查錯誤會停止準備作業；它不會靜默縮減受檢查檔案的集合。一般被忽略的執行時期檔案（例如由組態明確讀取的本機機密資訊），仍屬於執行時期輸入，其位元組不會與發行版提交進行驗證。此例外情況並不使被忽略的匯入程式碼或所使用符號連結的被忽略目標成為可准入項目。原始碼回條並不證明受信任的組態程式碼所能讀取的每一個外部檔案或服務。

1. 針對本機執行目標建置專案發行版。每個應用程式都需要一個已打包的進入點與完整的正式環境相依性圖譜。啟動（bootstrap）應用程式必須自行解析其相容的 Titan 與 Omnitron 配接器。預設情況下，已打包的啟動檔為 `dist/bootstrap.js`。設定應用程式的 `releaseEntry` 即可在其套件內選取不同的已編譯 JavaScript 檔案。
2. 執行 `omnitron --json stack prepare-release <project> <stack> <release>`。
   準備作業會驗證封存檔並將其暫存於私有目錄中。此步驟可在堆疊提供流量服務時執行。成功的準備作業可能會回報 `prepared: true`、`ok: false`、`state: "requires-stop"`。這表示檔案已就緒，但作用中的應用程式仍在使用先前的程式碼。
   對於獨立擁有的本機堆疊，`declarations: "refresh-required"` 代表控制器需要來自此特定候選版本的宣告，才能審查保留（preservation）設定。管理員可在目前部署提供服務時執行 `omnitron topology refresh <project> <stack> --release <release>`。請檢查任何個別應用程式的擷取失敗項目。再次檢查准入狀態，並執行 `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`，以便在排程停止之前審查實際資源。需要停止的部署配置仍會回報該狀態。
3. 從 `omnitron --json stack status <project> <stack>` 記錄目前的選取項目，並協調應用程式維護時段。若要保持資料庫與其他堆疊容器持續執行，請先審查 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`，接著搭配 `--review <digest>` 執行相同模式。這會停止應用程式、停用自動恢復，並保留基礎設施擁有權與選定的發行版。在繼續之前請確認每一筆停止回條。僅在已審查的計畫包含容器移除時才省略 `--keep-infrastructure`。請保留先前的發行版或工作樹以供復原之用。
4. 執行 `omnitron stack start <project> <stack> --release <release>`。驗證應用程式就緒狀態與來源專屬的健康檢查。後續的一般啟動（包括控制器復原）都會選取相同的資訊清單。專案重新載入會保留實體發行版進入點。

控制器會將選定的 ID 與資訊清單 SHA-256 儲存在 SQLite 中。當應用程式定義變更時，擁有者會維持應用程式的隔離（fenced）狀態。如果擁有者在切換期間遺失確認訊息（acknowledgement），請在發出明確啟動指令以完成操作之前先檢查堆疊。已變更或遺失的發行版內容將會阻擋啟動。

在測試控制器當機復原之前，請確認新世代的 `execution.recovery.status` 為 `ready`。停止或啟動應用程式會使先前的憑證失效。在下一張憑證核發之前發生當機，會使常駐擁有者繼續為其應用程式提供服務，而監督程式則會等待協調（reconciliation）。請參閱[後端當機後的復原](./backend-handoff.md#recovery-after-a-backend-crash)。

若要復原（roll back），請確認受影響的應用程式已停止，並使用先前的發行版 ID 執行相同的啟動指令。如果原始來源是工作樹，請使用 `omnitron stack start <project> <stack> --working-tree`。此選擇會影響後續的重啟。資料庫遷移、外部寫入以及在停機期間到達的事件，都需要各自獨立的相容性與復原計畫。程式碼復原並不會還原這些資料。

本機固定需要在 macOS 或 Linux 上已連線的獨立執行擁有者，以及建置時記錄的 Node 執行檔摘要。由另一個控制器所擁有的配置會從該控制器取得其發行版。提供可變工作樹靜態目錄服務的本機閘道器無法使用此發行版選取功能。依賴封存檔外部指令碼或符號連結的應用程式，必須先打包該相依項目，才能進行固定。

### 變更本機堆疊的應用程式 {#changing-a-local-stacks-applications}

當本機堆疊新增或移除應用程式時，請使用相同的發行版本準備流程、經檢視的停止操作與明確的啟動步驟。未釘選的開發堆疊會對其已註冊的組態使用相同的擁有者合約。擁有者必須宣告支援 `stoppedStackReconciliation@1`。CLI 的 `stack prepare-release` 與 Console 的發行版本准入會顯示哪些保留的註冊項目將會被汰除。較舊的擁有者會在選定的發行版本變更之前回報所需的擁有者升級。

1. 保留先前的組態、發行版本與資料復原計畫。準備新的組態與發行版本，包含任何匯入應用程式的完整生產者封存檔。僅憑共享工作程序的腳本雜湊值並不足以釘選其匯入的 SDK。
2. 檢視並完成**整個舊堆疊**的停止操作。其保留的清單包含已從目標組態中移除的應用程式。當資料庫與其他容器必須保留時，請使用 `--keep-infrastructure`。
3. 明確啟動新的發行版本。擁有者會驗證確切的已停止世代、處置過時的原始碼監看、更新保留的定義，並汰除目標圖譜以外的註冊項目。接著它會准許正常的相依順序啟動。記錄、成品與基礎設施均會獲得保留。
4. 驗證每個應用程式所觀測到的發行版本與健康狀態。在控制器中斷之後，請檢查實際的擁有者狀態並明確重試選定的啟動操作。冷復原會讀取相同的 SQLite 選擇結果。開機與自動恢復絕不會自行移除保留的應用程式。

若要回復，請停止目前的堆疊、還原先前的組態並明確選擇其先前的發行版本。先前汰除的註冊項目會從那些原始的密封成品建立。過時的計畫、未確認的程序結束、未完成的操作或失敗的持久寫入都會阻擋此次轉換；不會將其視為成功的移除。

如此一來，獨立的開發堆疊就能提供 HMR，而共享服務堆疊則能維持其密封的生產者圖譜。拆分現有的混合堆疊仍然需要對屬於該舊堆疊的所有應用程式進行一次經檢視的停止操作。這並未提供持久的公開單一應用程式停止或來源選擇功能，也不代表在未檢視受影響共享服務的情況下，切換整個堆疊是安全的。

### 開發模式與選定的發行版本 {#development-mode-and-a-selected-release}

本機堆疊可以執行其已註冊的工作樹，或執行選定的發行版本。本機主機、作為 `cwd` 使用的專案檢出目錄，以及 `watch: true`，皆不代表執行中的程式碼來自該檢出目錄。請檢查每個應用程式所觀測到的發行版本身分與進入點。已封裝的靜態 Web 伺服器不會執行 Vite，也不會提供 HMR；編輯檢出目錄無法更新該伺服器。

目前的持久選擇適用於**整個堆疊**。`stack start --working-tree` 會變更其所有應用程式後續的啟動方式，且需要對該堆疊進行一次經檢視的停止操作。`project reread` 會保留選定的發行版本。目前尚未提供在工作樹與發行版本程式碼之間進行持久的單一應用程式切換。請勿私下替換已安裝的裝載內容或重新定義擁有者項目來模擬此行為：這會繞過選擇機制，且可能在復原時遺失。

可靠的單一應用程式轉換需要在啟動、重新讀取與診斷流程中使用相同的持久來源選擇，並搭配僅針對選定應用程式範圍的擁有者轉換。它必須保留其他程序身分、承受控制器中斷，並保留先前的來源以供回復。在該合約實作並通過驗證之前，包含共享科學或正式環境服務的堆疊絕不可作為前端修復手段而切換至開發模式。

### 使用來自其他專案的應用程式 {#use-an-application-from-another-project}

消費者可以釘選來自獨立建置的生產者發行版本中的單一應用程式。該生產者發行版本必須已存在於控制器發行版本存放區中。使用 `omnitron --json release show <release-id>` 取得其 ID 與確切的 `manifestSha256`；Console 會在**發行版本（Releases）→ 建置資訊（Built with）→ Manifest SHA-256** 下顯示相同的摘要值。將這兩個值記錄在消費者組態中：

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

透過一般的 `omnitron release build` 命令建置消費者。它會檢查生產者閘門、封存檔大小與摘要、凍結進入點、套件來源與執行目標。沒有這些記錄的舊封存檔無法匯入。消費者別名會變更應用程式在其堆疊中的名稱；它不會重建封存檔或替換生產者的 SDK。消費者會攜帶確切的生產者資訊清單位元組及其封存檔，因此即使之後從存放區中移除獨立的生產者發行版本，它仍能自給自足。巢狀匯入會保留每一個生產者參照及其獨立的閘門結果。

在**發行版本（Releases）→ 成品（Artifacts）**中，展開應用程式的來源即可查看其生產者儲存庫與提交、SDK 提交、目標與資訊清單鏈。CLI 文字與 JSON 輸出會顯示相同的單一應用程式來源資訊。消費者的頂層來源欄位仍然描述其自身的建置。這些是已記錄的建置輸入；目前的啟動觀測結果仍保留在**部署狀態（Deployment state）**中。

匯入的應用程式目前使用經驗證的**本機**發行版本安裝。請依上述方式準備並選擇消費者發行版本。生產者的 Node 執行檔、ABI 與平台必須符合本機執行擁有者，且其自身的配接器與相依套件必須保留在封存檔內部。其預設工作目錄為已安裝的套件。明確的 `cwd` 可以指定外部可變資料，但絕不可從開發檢出目錄重新引入執行時期程式碼或相依套件。`releaseFrom` 項目也不能同時覆寫 `bootstrap`、`script`、`releaseEntry`、`releaseRoot` 或啟用監看器。

準備階段會在不執行生產者啟動常式的情況下驗證程式碼。前置條件與拓撲詳細資訊在其宣告透過正常的應用程式生命週期取得之前仍為未知；未解析的匯入會被明確回報。替換選定的發行版本時，移轉檢查會比對實際的生產者套件及其現有的移轉檔案。缺少先前的來源追溯資訊或已套用移轉發生變更都會阻擋更新。

匯入的應用程式在佈建或註冊變更之前會被拒絕進行遠端部署。它需要生產者擷取的部署宣告以及相容的遠端擁有者；本機匯入不會授予這些能力。較舊的本機擁有者可能會執行經驗證的套件，但回報無啟動收據。選定的發行版本與檢查過的檔案仍是有用的證據，但兩者皆不會被呈現為已確認的目前程序身分。

### 在本機 Docker 服務中掛載發行成品 {#mount-a-release-artifact-in-a-local-docker-service}

當閘道器等服務需要應用程式成品中所隨附的檔案時，請使用 `infrastructure.artifactVolumes`。例如，閘道器可以提供名為 `web` 的已釘選應用程式中的 `dist/public` 目錄：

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

在 `apps` 中宣告 `web`。當閘道器負責提供其檔案且堆疊不應啟動 web 程序時，請設定 `enabled: false`。發行版本建置器會包含所參照的成品、檢查掛載宣告，並記錄任何已宣告的移轉程式。建置第一個消費者發行版本不需要執行中的堆疊或現有的消費者安裝。

在啟動堆疊之前，請先準備並選擇消費者發行版本。Omnitron 會驗證已安裝的裝載內容，並將其目錄以唯讀方式掛載至 `target`。CLI 與 Console 中的堆疊診斷會列出仍在等待選擇的應用程式、服務與目標。拓撲可以在其成品安裝之前顯示已宣告的服務。

### 讀取執行中應用程式的來源 {#read-the-executing-applications-origin}

已封裝的應用程式可以使用公開的 `@omnitron-dev/omnitron/runtime` 進入點，將其持久輸出與准許啟動的位元組關聯起來。正常的 Omnitron 啟動常式會在積極提供者初始化之前，透過 Titan 相依性注入提供 `RUNTIME_CONTEXT`。這不會讓 Titan 本身增加對 Omnitron 的相依性。

`InstalledRuntimeContext` 具有兩個明確的狀態：

| 狀態 | 意義 | 應用程式行為 |
| --- | --- | --- |
| `verified` | 已編譯的進入點、已安裝的裝載內容、SDK 繫結、Node 執行檔與允許的選項皆符合私有安裝收據。 | 隨新輸出一起記錄生產者與消費者身分。 |
| `unavailable` | 開發環境或舊版安裝沒有相容的來源合約。 | 回報未知的來源追溯資訊，或拒絕需要該資訊的操作。 |

格式錯誤的中繼資料、已變更的裝載內容或不相符的執行時期會擲出 `RuntimeOriginVerificationError`。這些失敗絕不會變成不可用的內容。經驗證的啟動常式子程序必須從相同的已檢查安裝載入已編譯的模組。工作樹開發則保留其一般的載入路徑。

經驗證的內容包含 `producer`（`ArtifactIdentity`）、`consumer`、`entry`、`payloadSha256`、`executableSha256` 與 `observedAt`。匯入的成品會保留原始生產者的發行版本、資訊清單、封存檔、專案提交與 SDK 提交。消費者會分別記錄選定的發行版本與應用程式別名。本機準備與遠端收據產生使用相同的來源對應。當相容的擁有者驗證消費者繫結時，CLI 與 Console 會將其應用程式分組在該選定的發行版本之下，並在展開的證據中保留每一個原始生產者。因此，同一個消費者發行版本中的不同生產者不會被誤認為衝突的部署。遺失或格式錯誤的消費者證據絕不會成為已確認的選擇結果；舊版啟動收據則保留其原始意義。
遠端匯入仍受上述部署限制的約束。

`ownerAttestation` 明確為 `null`：啟動裝載內容驗證並不是程序擁有者啟動收據，也不是對執行中記憶體的持續驗證。較舊的擁有者可能會執行應用程式，而其啟動身分仍維持未回報狀態。應用程式 SDK 無法新增不受支援的擁有者能力。

對於獨立的已編譯腳本，請在開始工作之前呼叫 `verifyInstalledRuntime(new URL(import.meta.url))`。這會驗證實際的腳本進入點；環境變數、原始碼檢出目錄的 Git HEAD 與套件版本皆無法作為替代品。瀏覽器 DTO 可以從 `@omnitron-dev/omnitron/runtime/identity` 使用 `ArtifactIdentity`、`assertArtifactIdentity` 與 `parseArtifactIdentity`，而無須匯入檔案系統或程序 API。剖析會驗證這六個身分欄位；它不會准許成品，也不會證明呼叫端提供了真實的中繼資料。

對於資料收集器，請在開啟外部串流之前先以此內容提交擷取工作階段，並在整個下游處理過程中保留該工作階段身分。請勿以目前彙總器的執行時期重新標記歷史資料列或其他生產者的訊息。請讓缺少的歷史證據保持明確狀態。

### 封裝專案專屬的發行版本 {#package-a-project-specific-release}

當專案新增其自身的已簽署資訊清單或原生成品時，請使用無頭的 `@omnitron-dev/omnitron/release-archive` 進入點。先將核准的檔案填入全新的暫存目錄，然後在新增資訊清單之前產生雜湊值。

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` 會拒絕符號連結。封存檔寫入器也支援用於相依性圖譜的內部相對連結、會對項目排序、保留可執行位元，並移除檔案系統時間戳記。當兩個建置器同時完成時，獨佔建立會保護現有的發行版本。

## 建置與檢查 {#build-and-inspect}

註冊專案並提交其 `pnpm-lock.yaml`。所選定的專案提交會決定控制器如何取得框架。

- **套件登錄庫。** 在工作區匯入端中宣告 `@omnitron-dev/omnitron`。控制器會解析專案的登錄庫組態、比對原始封存檔與鎖定檔中的 SHA-512 摘要、驗證它們共同的來源提交，並檢查已安裝的套件檔案。不需要在同層目錄擁有 Omnitron 簽出複本。封存檔必須包含完整的 `gitHead`；缺乏此項證據的較舊套件無法確立其框架提交。登錄庫憑證屬於套件管理程式組態，而非釋出版本清單。
- **已提交的框架封存檔。** 工作區可以在 Git 中釘選本機框架 tarball。請使用 `--omni-commit <sha>` 提供確切的來源提交。釋出版本建置器會從選定的來源獨立建置該提交、將套件內容與封存檔進行比較、檢查其鎖定檔 SHA-512 摘要，並驗證已安裝的套件檔案。不強制要求特定的託管服務商或分支名稱。由取用專案自行撰寫的清單無法單獨確立套件來源。
- **連結的簽出複本。** 進行框架開發時，請將工作區連結指向單一 Omnitron 簽出複本。控制器會從其乾淨的複製（clean clone）中建置已連結的套件。混用連結套件與登錄庫框架套件會導致建置失敗。

### 判讀建置結果 {#read-the-build-result}

保留的清單代表打包已經完成，並不代表該釋出版本已通過所有檢查。CLI 與 Console 會解讀相同的已記錄閘門與產物結果。只有當每項已記錄的檢查都通過且沒有產物失敗時，`release build` 才會以 **0** 結束；若有檢查或產物失敗則以 **1** 結束；當檢查缺席或未完成時（包含 `--skip-gates`、逾時與遭終止的檢查）則以 **2** 結束。失敗狀態的優先順序高於未完成的檢查。訊號中斷與更早期的建置例外狀況則維持其一般的非零結束碼。

Console 會將未成功的建置標記為失敗、顯示具體的閘門或產物原因，並保留其釋出版本 ID、清單、記錄檔與個別結果以供診斷。建置檢查通過並不代表已授權部署：在選擇釋出版本時，仍會執行目標端、來源、執行時期、角色與生命週期准入檢查。

### 選擇 SDK 來源 {#choose-an-sdk-source}

儲存庫位置與信任度是彼此獨立的考量。Omnitron 使用 Git 而非託管服務商的 API 來檢查原始碼歷史紀錄。GitHub、GitLab、私有伺服器、鏡像站與本機儲存庫皆採用相同的契約。官方套件的儲存庫只是其中繼資料所提供的預設值，而非平台強制要求。

將專案預設值連同現有的釋出版本閘門一併保存在工作區 `package.json` 中：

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

`repository` 會選擇實際的 SDK 來源。`ref` 為選用項目：完整的 `refs/heads/...` 要求確切提交必須屬於該分支；完整的 `refs/tags/...` 要求其符合該標籤。省略此欄位並不代表預設為 `main`。組態會從選定的專案提交中讀取。選擇遵循單一順序：建置覆寫值、已提交的 `omnitron.framework`，接著是鎖定框架套件的儲存庫中繼資料。沒有儲存庫中繼資料的舊版套件會使用建置器套件所宣告的儲存庫。連結開發模式會使用其連結的簽出複本，除非明確指定了其他來源。無效的明確組態會直接失敗，而不會靜默改選其他來源。

每次建置的刻意覆寫會取代上述選擇：

透過 Console 或 RPC 選擇其他 SDK 儲存庫或提供任何非空的環境變數覆寫時，建置開始前必須具備有效的管理員工作階段與持久的稽核意圖。Git、套件管理程式或直譯器的來源指令碼與環境設定，都能以控制器作業系統使用者的身分執行程式碼。稽核只會記錄環境變數名稱，絕不記錄其值。空的環境物件不構成覆寫。維運人員仍可使用已提交的來源設定與現有的控制器環境來建置已註冊專案。本機 CLI 會以呼叫端作業系統使用者的現有存取權限運作；環境驗證依然適用。

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

整合程式與瀏覽器表單可使用來自 `@omnitron-dev/omnitron/release-source` 的純函式 `parseFrameworkSource` 來驗證相同的請求。它會回傳 `FrameworkSource` 契約，並拒絕未知欄位、模稜兩可的 ref 與憑證；它不會擷取程式碼，也不會授予建置權限。

Console 建置對話方塊在 **SDK source** 下提供相同的選項。一般建置不需要額外欄位。CLI 與 Console 會在建置進度中回報所選定的儲存庫、ref 與確切提交。覆寫項目會隨建置請求一同記錄，產生的清單也會保留解析後的儲存庫、確切提交以及任何必要的 ref。當缺乏目前管理員存取權限或較舊的控制器未回報支援此功能時，Console 會停用覆寫選項；這些控制器會維持其先前的來源選擇行為。憑證必須保留在 Git 的 SSH 代理程式或憑證輔助程式中；包含密碼或 HTTP 權杖的 URL 會在記錄請求之前遭到拒絕。

登錄庫下載會使用 pnpm 本身的組態、驗證與 HTTP 用戶端。乾淨的選定工作區會提供 `pnpm-workspace.yaml` 與 `.npmrc`；使用者組態則提供憑證，包含僅限使用者的 `tokenHelper` 命令。範圍登錄庫、TLS 與 Proxy 選項遵循與凍結安裝相同的優先順序。下載驗證絕不會執行套件生命週期或 `.pnpmfile` 掛勾。原始壓縮位元組必須先符合已提交的 SHA-512 摘要，其內容才能用於確立套件身分。

請在一般環境中執行控制器，避免設定 `GIT_DIR` 或 `GIT_OBJECT_DIRECTORY` 等 Git 儲存庫／物件重新導向變數。來源驗證會拒絕這類覆寫，因為它們可能會改變實際受到檢查的儲存庫。釋出版本執行器會繼承周遭環境的變數鍵值。若內部登錄庫請求需要移除某個鍵值，該請求會在啟動工作程序之前遭到拒絕；部分保留的環境不會被視為隔離的處理程序環境。Git 憑證輔助程式與 SSH 組態則維持可用。

### 從本機來源建置 {#build-from-local-sources}

已註冊專案的本機 Git 簽出複本會提供其選定的提交；複製這些本機輸入時，不要求專案託管服務必須處於可連線狀態。當特定提交僅存在於建置機器上時，請明確使用本機 SDK 儲存庫：

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

建置器仍會建立乾淨的複製、執行凍結安裝與宣告的閘門，並驗證封存檔內容。此過程仍需要預先備妥的相依套件或可存取的登錄庫；選擇本機 Git 並不會讓缺少的套件憑空可用。若要進行完全離線建置，請先備妥這些相依套件與任何閘門測試資料。

來源發布狀態是一項獨立的建置時期觀察結果。本機儲存庫即使尚未發布至遠端，仍可作為有效的建置輸入。網路失敗或無法取得祖先歷史紀錄屬於**未驗證（unverified）**，而非提交未發布的證據。僅憑快取的遠端追蹤分支並不足以確立發布狀態。堆疊的 `release.requireOnRemote` 原則會決定部署時是否必須具備已確認的遠端發布狀態。若省略或設為 `false`，發布狀態即非先決條件；釋出版本仍須滿足所有其他要求。明確設為 `true` 時則會強制執行，包含匯入的產出端在內。來源覆寫不會略過閘門、核對和檢查或該項原則。這些狀態絕不代表應用程式正在何處執行。離線使用亦要求所選定的來源、相依套件與宣告的閘門在該環境中皆為可用。

在 Console 中的 **Releases → Built with** 以及 CLI 命令 `omnitron release show` 會標示框架來源與套件數量。在 CLI 上加上 `--json` 可檢視已記錄的 npm 版本與完整性摘要。在遠端堆疊上，登錄庫釋出版本需要經過驗證的執行擁有者與相容的 Node 目標。其應用程式 SDK 仍維持產出端所標示的確切打包相依圖，無須與擁有者的 SDK 提交相同。僅升級後端可能會讓較舊的擁有者繼續管理應用程式。

釋出版本准入會透過與安裝階段相同的已註冊 SSH 憑證、主機驗證與私有 Netron 端點來取得原生環境證據。它不會從公開的守護進程版本推斷相容性，也不會要求應用程式必須使用控制器的 SDK。目前的遠端受管擁有者探測支援 Linux systemd 安裝環境；本機安裝則會在本機主機上驗證其常駐擁有者與原生可執行檔。變更擁有者或控制器授權會使該證明失效。在任何遷移或應用程式重新啟動之前，若遇到無法使用的擁有者、不完整的目標或耦合的守護進程，系統都會予以拒絕。請修復所述的狀況並重新執行釋出版本檢查；僅更改建置戳記並無法建立相容性。

釘選 `--project-commit` 可重現建置。對於連結來源，`--omni-commit` 用於選擇修訂版本。對於登錄庫套件，它則會檢查其封存檔中已釘選的確切提交。

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` 會包含該堆疊閘道器環境所需的靜態套件組合。部署作業會保留執行中與已停止閘道器所掛載的建置目錄，包含直接掛載建置目錄的較舊閘道器。遺失 `current-<project>-<stack>` 連結並不會指向另一個建置：原始掛載點仍會受到保護，不會在保留清理時遭到移除。當發布較新的建置時，現有的瀏覽器分頁仍可繼續存取其帶有內容雜湊的資源檔。

`--keep-source` 會在建置成功後保留建置用的複製目錄。`--skip-gates` 會將閘門記錄為未執行；它不會產生適用於要求通過這些閘門之堆疊的已驗證釋出版本。

若要將工作區現有的檢查作為釋出版本閘門執行，請在工作區 `package.json` 中宣告其指令碼名稱。例如，當兩個指令碼皆存在時，可設定 `"omnitron": {"release": {"gates": ["typecheck", "test"]}}`。系統會依序透過 `pnpm run` 執行每一個指令碼。若有指令碼失敗或遭到中斷，後續的每個閘門都會被標記為 `not-run`。每個工作區僅可使用一種閘門定義方式。同時提供此清單與 `scripts/gates.mjs` 的專案將無法通過驗證。

部署前請詳閱閘門結果與產物清單。清單描述了建置的內容；守護進程的稽核軌跡則記錄了堆疊實際採用的釋出版本。

## 了解建置內容與執行狀態 {#understand-what-is-built-and-what-is-running}

一個專案擁有多個堆疊（stack）。發行版本（release）是已儲存的建置產物，可部署至多個堆疊；建置或下載發行版本並不會啟動任何應用程式。請將以下觀測資訊分開看待：

| 證據 | 其確立的內容 |
| --- | --- |
| 發行版本資訊清單（Release manifest） | 來源提交、建置閘門與封裝成品 |
| 目前堆疊清冊（Current stack inventory） | 觀測到的行程狀態、應用程式數量與節點可達性 |
| 最後一次記錄的部署 | 該堆疊最新的 `stack.start` 稽核紀錄 |
| 證明（Attestation） | 探針量測的內容、所屬堆疊與時間點 |
| Git 發佈快照 | 建置時期記錄的來源發佈結果；新建置會查詢所宣告的 origin |

在 Console 中選取專案並開啟 **發行版本（Releases）**。**部署狀態（Deployment state）** 會列出其堆疊、配置位置、執行中／已設定的應用程式數量，以及最後一次記錄的部署。相同的檢視畫面也會出現在發行版本與堆疊的詳細資料頁面，並透過堆疊與發行版本連結彼此串聯。成品清單統計的是控制器上在所選專案篩選條件內的儲存空間使用量，而非作用中部署的數量。**高主機負載（High host load）** 則記錄檢查完成時，建置主機的五分鐘平均負載高於其 CPU 核心數的情況；閘門檢查結果仍維持獨立記錄。

例如，`dev: stopped, Apps 0/6` 與 `test: running, Apps 6/6` 描述了兩個已設定的堆疊，其中僅遠端堆疊正在執行。`test` 旁顯示的歷史發行版本，並不能證明這些行程在後續更新後仍使用該建置。已更新的擁有者（owner）會回報經過驗證的啟動收據（launch receipt）：發行版本 ID、原始資訊清單 SHA-256、成品 SHA-256、啟動 ID 與驗證時間會隨每筆行程觀測資料一併傳遞。只有當每個觀測到的執行中應用程式都具備完整且一致的啟動證據時，Console 才會顯示 **啟動版本已驗證（Launch release verified）**。缺少的對等節點、舊版擁有者、衝突的資訊清單與混合的發行版本都會明確呈現。收據是用來識別啟動時准許載入的成品，並不會持續檢查已載入記憶體中的程式碼。切勿根據最後一筆稽核紀錄、目錄名稱或建置快取標記來推斷啟動身分。無法連線的節點或失敗的清冊請求會維持為未知狀態，而非判定為已停止或空白。啟動收據信任節點、其行程擁有者與本機檔案系統；它們並非針對已遭入侵的主機或具備相同作業系統使用者權限之其他行程的已簽章遠端證明。

擁有者也會獨立於收據的 `launchId` 之外，回報應用程式目前的 `generation`。當擁有者提供世代資訊時，共用讀取器會要求兩者必須相符。這涵蓋執行緒工作器（thread worker）、行程集區（process pool）以及沒有單一主 PID 的純工作器應用程式；`pid: null` 並不代表此類應用程式已停止。子行程替換會使目前的收據失效。對於已安裝的應用程式，自動替換會在衍生新行程前重複進行原始可執行檔與載入器環境的驗證。一旦成員組成穩定下來，擁有者便會再次檢查已安裝的發行版本，並僅確認在整個檢查期間觀測到的確切、存活的監督子行程與集區工作器。檔案變更、准許失敗、工作器遺失或並行停止都會讓原因明確維持在 **未回報（unreported）** 狀態。因此，正常的工作器回收可以在不重新啟動整個應用程式的情況下重新取得已驗證的收據。部分完成的規模調整仍可確認實際成員；就緒狀態（readiness）與請求的工作器數量則維持為獨立的觀測項目。

過時或格式錯誤的 generation 無法靠正數 PID 來補救。未提供 generation 的舊版擁有者會保留以 PID 為基礎的判讀方式；沒有主 PID 的應用程式則會維持 **未回報（unreported）**，直到已更新的擁有者能觀測到其啟動為止。單靠後端更新無法憑空補齊這項缺失的證據。對於分散式堆疊，每個實體複本（replica）都帶有各自的 generation 與收據；彙總列絕不會取代無法取得的複本。

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

這個唯讀指令採用與 Console 相同的模型。結束碼 `0` 表示可用的觀測資料足以解析報告；`2` 表示證據不完整，包含目前發行版本未回報或無法取得歷史紀錄／清冊；`1` 表示指令失敗。JSON 輸出會將 `inventory`、`history` 與各堆疊的 `runningRelease` 分開呈現。較舊的 `list` 與 `show` JSON 輸出為了相容性仍保留 `deployedOn`，並透過 `deploymentEvidence: "audit-history"` 標明其含義。

當缺少啟動證據或安裝內容可能已變更時，請使用堆疊「部署狀態」列上的 **檢查已安裝檔案（Inspect installed files）**，或在 CLI 中加上 `--inspect-installed`。這是一項提供給檢視者的明確唯讀操作；它絕不會在狀態輪詢期間自動執行，也絕不會重新啟動應用程式。節點會將其讀取操作綁定至擁有者對行程、啟動時間與進入點的最新觀測結果，接著對保留的封存檔與目前的啟動引導檔（bootstrap）計算雜湊值。控制器會將封存檔的 SHA-256 **與位元組數** 與每個相符的專案資訊清單進行比對。

檢查結果會將保留的基礎發行版本與已安裝的修改項目區分開來。已變更的啟動引導檔或回報為不同的框架建置均視為 **已修改（modified）**。重複使用的成品可能會符合多個發行版本：所有候選項目都會明確顯示為模稜兩可（ambiguous）。相符的啟動引導檔僅為部分的安裝檢查；其他檔案與已載入記憶體的內容並未獲得驗證。磁碟觀測結果絕不會產生啟動收據。遺失的封存檔、不支援的節點後端、無法取得的建置戳記、型錄錯誤以及檢查期間發生的變更都會明確回報，而不會成為錯誤的相符結果。JSON 會在不更動 `runningRelease` 的情況下新增一個獨立的 `installed` 集合；若發生修改、模糊不清或檢查不完整的情況，結束碼同樣為 `2`。

檢查作業設有資源上限：每個節點執行一次掃描，最多 32 個應用程式控制代碼（handle）、每次安裝最多 8 個封存檔、每個封存檔上限為 512 MiB，且每個節點的封存檔輸入總量上限為 2 GiB。封存子行程有 10 秒的逾時限制與受限的輸出大小；節點的磁碟作業則有 45 秒的逾時限制。單一堆疊最多會以四個並行請求檢查 16 個節點，並回報因時間預算而被排除的任何節點。規模較大的安裝或遺失的來源檔案需要另外進行完整性調查。系統不會接受來自檢視者的任何檔案路徑、環境變數或封存檔內容。

中性的 **歷史紀錄：test（History: test）** 標籤表示有一筆已記錄的部署。**Git：已記錄發佈（Git: publication recorded）** 表示資訊清單記錄了正面的來源發佈結果。**Git：未發佈來源（Git: unpublished source）** 表示記錄了負面結果，包含明確標示為本機來源的情況。**Git：未驗證（Git: unverified）** 表示建置器無法確認發佈狀態。這些標籤描述的是來源證據，而非本機執行狀態、成品存放區的上傳狀態或 Git 伺服器目前的可用性。

新建置會查詢所宣告 origin 目前的分支與標籤。單靠快取的遠端參照無法確立發佈狀態。較舊的資訊清單會保留其建置器所做的較弱遠端追蹤觀測結果；升級 Console 並不會強化或改寫這些收據。若要取得新的觀測結果，請重新建置。現有的 `requireOnRemote` 堆疊原則會繼續評估已記錄的結果，以確保升級不會在無聲無息中使釘選的發行版本或回滾（rollback）失效。

匯入的設定檔會保留其執行時期命名空間。部署狀態會將該命名空間關聯至標準的專案／堆疊，並選取最新的紀錄。衝突的紀錄或無效的時間戳記會維持為明確的不確定狀態；無需額外註冊專案。

適用於瀏覽器環境的 `@omnitron-dev/omnitron/release-reading` 進入點會匯出 `readReleaseDeploymentState`、`stackDeploymentHistory` 與 `readSourcePublication`，供其他用戶端使用。它透過組合現有的堆疊與稽核 API 運作，不會佈建、啟動、停止或部署任何項目。

## 相依性身分驗證 {#dependency-identity}

進行本機 SDK 開發時，請執行 `omnitron sdk init` 以安裝或升級受管理的 pnpm hook。在開發設定檔中，相對的 `file:` 與 `link:` 覆寫會從取用端工作區進行解析，包含遞移相依性（transitive dependency）。對於已發佈的套件，請使用 `omnitron sdk registry`；對於已提交至版本庫的封存檔，則使用 `omnitron sdk vendored`。

本機套裝組合（bundle）包含工作區套件與本機 `file:` 封存檔覆寫。它會向 pnpm 查詢實際生效的覆寫項目、驗證每個封存檔的套件名稱，並將其版本與 SHA-256 記錄在 `BUNDLE.json` 中。目標端會安裝完全相同的位元組內容。若封存檔遺失或位於其來源工作區之外，建置將會失敗，而不會靜默改選已發佈的套件。在套裝組合完成前會再次驗證複本；若在打包期間修改封存檔，建置也會失敗。封存檔內容、解析設定與 lockfile 同樣會納入應用程式建置快取，包含同版本的替換在內。

直接相依性與選用相依性（optional dependency）會使用與遞移取用端相同的覆寫設定。登錄檔（registry）版本覆寫也會一併保留。平台專屬的二進位檔案會在目標端進行安裝；系統絕不會將 macOS 的 `node_modules` 目錄樹複製到 Linux。將相依性發佈至 npm 後，請更新其版本與 lockfile、移除本機封存檔覆寫，並在部署前驗證乾淨安裝的結果。

### 從登錄檔驗證相依性 {#promoting-a-dependency-from-npm}

對於協同發佈的 Xec 或 Kysera 版本，請將每個確切版本與發佈者儲存的 SHA-512 進行比對。已接受的上傳、發佈標籤（distribution tag）以及可下載的 tarball 可能會在不同時間點變為可見。請從全新快取中依套件名稱與確切版本進行下載，以測試與實際安裝相同的索引路徑。如果在 npm 接受上傳後此讀取操作回傳 `ETARGET`，請保留原始收據，並在登錄檔索引更新後重試讀取。

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

將下載位元組的 SHA-512 同時與登錄檔完整性資訊及準備收據進行比對。當整批項目都完全相符後，再一併更新資訊清單與 lockfile。請將任何最小發佈時間（minimum-release-age）例外限制在確切且經過驗證的套件版本上。使用相同的 Node 可執行檔、pnpm 版本與目標環境，從兩個獨立且乾淨的簽出目錄執行建置。比對執行時期、應用程式封存檔與靜態資產，接著針對目標執行時期測試產出封存檔的准許（admission）程序。現有的線上發行版本註冊資料會繼續指向其原始摘要值。

### 追蹤遠端傳輸 {#following-a-remote-transfer}

在專案工作區中開啟 **部署（Deployments）**，或執行 `omnitron --json stack progress <project> [stack]`。每次遠端堆疊啟動都會為其跨節點的佈建與交付作業指派一個操作 ID。展開 **傳輸詳細資料（Transfer details）** 即可複製該 ID、時間戳記或選取的發行版本。共用同一主機與應用程式名稱的兩個堆疊會有各自獨立的觀測紀錄。每個堆疊、節點與應用程式的最新報告會保存在控制器記憶體中。較舊版本的控制器可能會提供不含工作區身分的報告，Console 會將這類報告收在明確的控制項之後。請使用 **稽核（Audit）** 查看已記錄的啟動作業，並使用 **發行版本（Releases）** 查看行程所載入成品的證據。

## 驗證已連結的來源簽出目錄 {#validate-linked-source-checkouts}

開發中的應用程式可以共用相鄰的 Omnitron 簽出目錄。發行版本建置器會使用已釘選提交的乾淨複製（clone）來重現該相對目錄配置。應用程式工具可透過僅限 Node 環境的 `@omnitron-dev/omnitron/source-layout` 進入點來執行相同的驗證：

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

規劃器會拒絕多個外部來源根目錄、非工作區目標以及逸出隔離建置目錄的配置結構。工具也必須檢查已安裝的連結與套件資訊清單是否存在。已發佈的相依性不需要相鄰簽出目錄配置。請勿將此驗證邏輯替換為允許的連結數量限制：新增框架模組並不會改變目錄配置是否可重現。

## 驗證已部署的系統 {#verify-the-deployed-system}

認證記錄（attestation）會記載探針在指定堆疊上針對某個發行版本所測量的結果。
僅憑建置成功並無法證明已部署的應用程式能正常運作。

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` 會在該堆疊的節點上暫存發行版本自帶的探針，並在該部署的租約（deployment lease）下執行它們。專案本身會提供探針實作，而守護行程則會記錄執行結果及探針來源的出處資訊。

若要改為提交已收集好的結果：

```bash
omnitron release attest <release-id> --stack test --from result.json
```

請擇一使用輸入模式：`--on-node` 或 `--from`。守護行程會根據部署歷史紀錄檢查認證的新鮮度（freshness）。已記錄的探針失敗仍會維持為失敗狀態；儲存該結果並不會將其轉變為通過關卡（passing gate）。

## 在機器之間搬移發行版本 {#move-a-release-between-machines}

請在守護行程設定中配置 `releaseStore`，並將其憑證保存在保存庫（vault）中。傳輸指令會使用該產物儲存庫（artifact store）：

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

拉取（pull）作業會在讓收到的發行版本於本機可用之前先進行檢查。`--root <dir>` 會變更本機發行版本根目錄。當發現儲存庫受損時，`push --repair` 會覆寫物件；這是一項明確的修復操作。

### 建置節點上的私有 S3 {#private-s3-on-a-build-node}

單一 S3 儲存貯體（bucket）可同時服務位於不同機器上的建置器（builder）。當建置器能直接連線時，請使用其 HTTPS 端點。若 MinIO 服務繫結於迴環介面（loopback），請在儲存主機上的建置器設定其本機端點；在其他建置器上，則於守護行程設定中加入前往同一儲存貯體的 SSH 路由。Omnitron 會使用 Xec 為每次傳輸開啟一個私有轉送 Socket。CLI、建置工作與 Console 均共用這份設定。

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

該 SSH 服務帳號僅需對所宣告的數字迴環位址與連接埠具備本機轉送權限，並請將其金鑰限制於該目的地。請保持停用 Shell 工作階段、Agent 轉送、PTY 以及遠端轉送。已加密的私鑰可在 `ssh.passphrase` 中指定保存庫（vault）項目名稱。在啟用該路由前，請透過節點註冊或其他受信任管道驗證 SSH 伺服器的指紋。S3 金鑰會獨立控管存取權限：請將寫入者的權限範圍限制在其所屬專案的物件內，並僅授予讀取者擷取已驗證發行版本所需的權限。

執行 `omnitron release preflight` 或開啟 **發行版本（Releases）→ 建立發行版本（Build a release）**，即可檢視已設定的目的地。此項檢查僅會讀取設定。請透過發佈一個已通過檢查的發行版本、在另一台主機上將其拉取下來，並比對索引（index）的 SHA-256 來確認實際傳遞狀況。關閉的 SSH 路由會中止傳輸；重複執行該操作則會檢查 S3 索引。除非已設定該路由，否則不同機器上的迴環端點所指向的會是各自的服務。在引入選用的 SSH 設定或將格式 2（format 2）索引寫入共用儲存貯體之前，請先升級所有參與的用戶端。

對於共用儲存庫，請為每個專案的前綴（prefix）核發獨立的寫入者憑證，並為其取用端核發唯讀憑證。僅授予寫入者對其專案物件執行條件式 PUT 與 GET 的權限，並將系統管理身分保留在儲存主機上。在指派正式運作設定檔前，請先使用合成（synthetic）發行版本驗證存取權限：讀取者必須無法寫入、建置器必須無法寫入其他專案的前綴，且對已知索引進行匿名 GET 必須失敗。在每台參與主機完成拉取後，以及在傳輸中斷後，皆請比對實際的索引摘要與封存檔位元組。

僅供轉送用途的 OpenSSH 帳號可使用 `AuthenticationMethods publickey`、`AllowTcpForwarding local`、`PermitOpen 127.0.0.1:<s3-port>` 與 `MaxSessions 0`。請為此帳號停用 Unix-socket 轉送、反向轉送、Agent 轉送、X11 與 PTY 配置。為每個節點核發獨立的金鑰，並讓該帳號能夠讀取已授權的公鑰。請確認生效中的 `sshd -T -C` 原則，並實際測試一個允許的目的地與一個應被拒絕的目的地。請將 SSH 憑證與 S3 憑證分別存放在各自節點的保存庫（vault）中。

請同時檢查 S3 伺服器的安全性支援狀態及其與條件式寫入（conditional writes）的相容性。2025 年 9 月封存的 MinIO Community 映像檔在供應商公告所述條件下，會接受偽造的未簽章尾部（unsigned-trailer）寫入。隔離的儲存貯體與私有網路本身並不會驗證請求簽章。[MinIO 安全性公告](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## 保留可復原的產物 {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

若未加上 `--yes`，清理（prune）指令僅會回報預計移除的項目。實際套用清理時，會保護最新部署紀錄中所指名的發行版本。若無法取得該歷史紀錄，或已記錄的發行版本缺乏識別資訊，一般的套用清理將會拒絕執行。此項保護機制並不會認證目前程序的身分；在進行刪除前，請明確保留復原產物並調查任何帶外（out-of-band）部署。

保留產物僅是復原作業的一環；先前的應用程式仍須與目前的資料綱要（schema）相容。請參閱[正式環境就緒度](../deployment/production-readiness.md)。

## 專案工具整合 {#project-tool-integration}

特定於應用程式的探針與帳號工具應歸屬於應用程式儲存庫。Omnitron 則負責提供節點傳輸、部署協調以及容器位址。

容器環境會使用 `<PROJECT>_PG_CONTAINER`、`<PROJECT>_REDIS_CONTAINER` 與 `<PROJECT>_GATEWAY_CONTAINER`。其中的命名空間來自已註冊的專案名稱，會轉為大寫並將標點符號替換為底線；變數值則使用該堆疊實際的容器前綴。因此，即使容器使用了自訂前綴，名為 `sample` 的專案仍會收到 `SAMPLE_PG_CONTAINER`。

這項契約讓私有應用程式得以持續作為整合測試平台，而無需將其識別資訊納入框架的一部分。

維運人員端的 TypeScript 工具可從 `@omnitron-dev/omnitron/operations` 匯入 `createDaemonClient`、`ExecutionService`、`RemoteDeployer`、`buildBundle`、`archiveBundle` 與 `StackInfrastructureManager`。這是一個伺服器／CLI 進入點：請勿將其納入瀏覽器套件（bundle）中，並讓守護行程將傳輸憑證保留在其保存庫（vault）內。常規的 CLI 與 Console Pipeline 仍為執行及追蹤部署的標準介面。

### 驗證部署收據 {#deployment-target}

Pipeline 在暫存建置後便可能成功結束。若要判斷它是否也確實啟用了預期的應用程式，請分別檢查已儲存的目標與執行收據。`@omnitron-dev/omnitron/deployment-target` 中的輔助函式可回答以下三個問題。

| 問題 | 檢查項目 |
| --- | --- |
| 這是否為預期的路由？ | `registeredDeploymentTarget` 會從單一無條件、無重試且無相依性的 Xec 步驟讀取 `OMNITRON_DEPLOYMENT_TARGET`。該目標會繫結專案、堆疊、節點 ID、維運提交（operator commit）、修訂版本與產物摘要。節點必須與該步驟相符。 |
| 這是否為經過審查的請求？ | `matchesDeploymentRequest` 會比對執行（run）與 Pipeline ID、預期的定義修訂版本、目標以及選用的審查摘要。參數化執行（parameterized run）無法符合資格。 |
| 它是否回報已完成啟用？ | `deploymentConfirmed` 要求該次執行與該單一 Xec 步驟皆成功、結束代碼為零，且最後一行 JSON 僅包含 `status: "confirmed"` 與相符的 `deployment`。 |

請對限定範圍探索（scoped discovery）的前兩項結果使用 `checkedDeploymentCatalog`。它會拒絕來自忽略該範圍之較舊控制器所回傳的無關資料列。已儲存的路由本身並不授予任何權限。若要了解目前的程序狀態，請參閱[正在執行的發行版本](#understand-what-is-built-and-what-is-running)。

## 指令參考 {#command-reference}

| 指令 | 用途 |
| --- | --- |
| `omnitron release build <project>` | 建置鎖定版本的專案與執行時期提交（commit） |
| `omnitron release list` | 列出控制器產物與已記錄的部署歷史 |
| `omnitron release status <project>` | 觀察堆疊配置、程序狀態與獨立的部署歷史紀錄 |
| `omnitron release show <id>` | 檢查提交、關卡（gate）與產物 |
| `omnitron release attest <id>` | 記錄堆疊的探針結果 |
| `omnitron release push <id>` | 上傳至已設定的產物儲存庫 |
| `omnitron release pull <id>` | 擷取並驗證已儲存的發行版本 |
| `omnitron release prune` | 預覽或套用保留清理 |

在指令後加上 `--help` 即可檢視其完整的選項清單。

## 在不損壞執行中發行版的情況下進行準備 {#prepare-without-damaging-the-running-release}

遠端應用程式安裝會使用依套件版本與成品摘要識別的獨立目錄。重新安裝套件版本不會清除目前正在執行的目錄。若傳輸、封存檔驗證或目標檢查失敗，現有的應用程式檔案會保持原狀。已檢查的發行版在到達時絕不會安裝套件。明確的舊版開發套件組合路徑擁有獨立的安裝與引擎檢查；它不是已檢查發行版遭拒時的備援方案。

安裝收據會記錄未變更的應用程式 SDK 與酬載、生產者與消費者身分、確切執行目標以及實體擁有者繫結。即使 SDK 位元組相符，重複使用其他擁有者的收據仍會遭拒。準備階段不會評估應用程式模組。已安裝的項目必須先通過其收據檢查，才能進行啟動自我檢查（bootstrap introspection）或指令碼執行；遺失或遭修改的收據無法在無聲無息中將其轉為開發應用程式。

對每個節點而言，所有選定的成品都必須先成功安裝並完成遷移，才能發佈新的開機定義。只要有一項準備工作失敗，該節點上就不會啟用任何候選版本。先前記錄為成功的遷移可能已經提交（commit）：這並非跨應用程式資料庫的交易（transaction）。請使用向後相容的結構描述（schema）變更並搭配經過驗證的資料庫備份。

發佈作業會保留選定部署範圍之外的應用程式定義、更新明確主機升級合約（host-upgrade contract）的發行路徑同時保留其掛鉤（hook），並透過不可分割的檔案取代作業（atomic file replacement）寫入私有開機檔案。節點上的私有註冊快照支援在發佈或註冊失敗後還原先前組態。多檔案發佈可能會被中斷；主機升級前置檢查會拒絕不一致的組態。組態還原本身並不能證明執行中的程序已完成回滾；請檢查應用程式健康狀態與部署結果。

### 領先目前執行中的簽出版本進行建置 {#published-source}

假設一個乾淨的已註冊簽出（checkout）需要停留在修訂版 A，而其已發佈分支已準備好進入修訂版 B。針對單次 `xec update stack-auto` 操作，請在獨立的私有原則中於 `builder` 下放置一個 `publishedSource` 物件。它恰好需要三個欄位。

| 欄位 | 必要證據 |
| --- | --- |
| `localCommit` | A 的完整 SHA。目前簽出的分支、其本機分支參照與 HEAD 必須一致。 |
| `commit` | B 的完整 SHA，為衍生自 A 的不同提交。本機遠端追蹤參照與遠端通告的分支都必須指向 B。 |
| `remoteSha256` | 已核准之擷取（fetch）URL 的小寫 SHA-256，不含結尾換行字元。該遠端必須僅有一個擷取 URL 與一個相同的推送（push）URL。 |

簽發端（issuer）會從經過驗證的追蹤參照建置乾淨的快照，同時將已註冊的簽出與其相依性保持原樣。在分派之前若任一修訂版或遠端有所變更，更新將會受阻。在遺失回覆後進行檢閱、準備、啟用與協調時，請保留相同的原則。後續的分支變更無法告訴您已分派的操作是否實際執行。在做出下一個決定之前，請先檢查其收據。

此模式不支援 `--watch`。若要追蹤本機分支，請省略 `publishedSource`。如需進行後端交接，請另外驗證任何[歷史掛載收據](./backend-handoff.md#historical-mounts)。

### 在舊站台持續服務流量的同時暫存閘道器 {#prepare-gateway}

對於直接閘道器（direct gateway），請在**第一次** Files 傳遞期間請求暫存。從搭配已檢閱應用程式原則的已建置控制器簽出開始，於準備階段暫停，以便在切換前檢查結果。

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

準備階段會在原始站台維持上線的同時驗證候選目錄樹。既有的準備作業會保留其原始輸入。在啟用時，`preserve` 轉換會檢查執行中的基礎設施以及已檢閱的來源與目標目錄樹。回傳（return）操作亦會檢查所選的世代（generation）。

如果發行版變更了一個既有的 OpenResty 模組，雙方對等端（peer）都必須支援 `--stage-gateway-lua`。請在第一次準備時將其與 `--stage-direct-gateway` 一同納入。掛載的目錄樹中僅允許變更一個權限模式為 `0644` 的一般 `lua/<name>.lua` 檔案。該目錄在同一個閘道器容器中必須維持唯讀掛載。

在保留暫停期間，接收端會驗證掛載的位元組、測試組態，並在驗證通過後允許執行一次重新載入。它必須在同一個 master 程序下觀察到穩定的替換工作程序（worker）。如果遺失回覆或工作程序發生偏移，請保留兩個建置版本、暫停記錄以及接收端日誌（journal）。在執行任何其他動作之前，請先協調（reconcile）該次操作。切勿重複執行重新載入。

如果直接閘道器上傳在發佈前遭拒，接收端 CLI 會以 `GATEWAY_UPLOAD_REFUSED` 結束並保留接收端日誌，同時不會修改線上選擇器或執行中的應用程式。控制器與接收端 CLI 皆可檢閱單次僅限靜態內容的重試：

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

在檢閱與重試時請省略 `--stage-direct-gateway` 與 `--stage-gateway-lua`；Xec 會從準備日誌中復原原始的暫存輸入。檢閱作業會驗證原始請求、接收端上兩個已安裝的應用程式目錄樹、線上選擇器以及拒絕證據（協定 1 會檢查單一未經更動且封存檔大小與 SHA-256 皆相符的遭拒上傳；協定 2 則會驗證具型別的拒絕封印）。重試僅會暫存靜態目錄樹，不會重新安裝應用程式、切換選擇器或重新載入閘道器。

針對保留容器的本機工作目錄樹堆疊，請參閱 [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway)，以針對 Git 提交與線上掛載檔案檢閱並證明單一的本機 `lua/*.lua` 變更。

`omnitron fleet publish-assets` 會另外保留不可變的公開資產。請選擇一個節點 ID 或 `--local`，並透過 `--request` 提供擁有者與已釘選的來源清冊。收據會回報新增與重複使用的檔案。這能確保在切換期間，瀏覽器仍可存取舊的雜湊區塊（hashed chunk）。

部署協定會使用以已註冊服務帳號身分執行的隱藏接收端指令，搭配私有 `0600` 封存檔描述子（`O_CREAT|O_EXCL|O_NOFOLLOW`，上限 512 MiB），並在發佈前執行描述子身分檢查：`omnitron fleet verify-published` 會驗證兩個已安裝的應用程式目錄樹與擁有者證據、`omnitron fleet probe-static` 會檢查服務帳號與私有鎖定目錄、`omnitron fleet receive-static` 會透過 stdin 串流並驗證封存檔、`omnitron fleet review-static` 會以唯讀方式檢查拒絕證據、`omnitron fleet select-static` 會檢查或切換直接選擇器，而 `omnitron fleet gateway-operation` 則負責處理已核准的發佈。請執行經過檢閱的部署工作流程，而非手動呼叫這些背景程式（worker）。請參閱[主機升級指南](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/HOST-UPGRADES.md)。

### 驗證下一次守護程序啟動 {#verify-daemon-startup}

在進行受控守護程序升級之前，Omnitron 會將服務中的清冊與全新守護程序從磁碟載入的組態進行比對。若缺少應用程式或存在過時的發行路徑，前置檢查會在停止守護程序之前即告失敗。分支（fork）守護程序實際使用的 Node 執行檔會被擷取並重複用於受控重新啟動，而不會變更主機的全域 Node 連結。Systemd 升級會保留所擷取單元（unit）的執行時期繫結。還原完成後，特定應用程式的健康檢查必須通過。

沒有執行時期的新節點預設為 Node 22.23.4。部署作業不會全域取代既有的執行時期。升級同時執行其他軟體的主機時，請檢查應用程式引擎相容性，並使用明確限定範圍的執行時期或監管程式（supervisor）組態。
