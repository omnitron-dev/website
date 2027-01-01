---
id: "zh-tw/omnitron/releases"
slug: "/zh-tw/docs/omnitron/releases"
title: "發佈與驗證"
description: "從鎖定的專案與執行時期提交進行建置、驗證成品、在堆疊上進行證明，並保留復原路徑。"
locale: "zh-tw"
canonicalId: "omnitron/releases"
canonicalSha256: "e028a816d5103a3f"
---

# 發佈與驗證 {#releases-and-verification}

`omnitron release` 將建置成品與部署成品分離。每個發佈版本都會記錄用來建置其應用程式的**專案提交（project commit）**與 **Omnitron 提交（Omnitron commit）**。建置作業會在乾淨的複製目錄中執行，並儲存其關卡（gates）、成品與資訊清單（manifest）。

## 本機 SDK 開發與登錄檔部署 {#local-sdk-development-and-registry-deployments}

為您的工作區[設定登錄檔](../getting-started/package-registry.md#project)。請為建置執行器（build runner）提供獨立的讀取權限，並在建立發佈版本前確認鎖定的版本皆可取得。

請在您的 pnpm catalog 中提交確切的平台版本以及產生的登錄檔鎖定檔。搭配本機架構簽出（checkout）時，`omnitron sdk init` 會為取用端（consumer）儲存庫準備一個小型的 pnpm 掛鉤（hook）。請提交該掛鉤及其更新後的鎖定檔。在切換已安裝的相依性之前，請先停止工作樹（working-tree）應用程式。從取用端工作區執行：

```sh
omnitron sdk dev /work/framework --stack dev
```

此指令會建置選定的套件，並驗證其在工作區匯入端之間的實體解析（physical resolution）。位於 `.omnitron/dev-sdk` 底下的私有設定檔會為一般安裝、測試指令與 IDE 提供本機覆寫設定及 pnpm 鎖定資訊。編輯平台程式碼時請保持此指令持續執行。它會監看原始碼變更、等待建置成功，然後重新整理在指定本機堆疊中啟用監看原則（watch policy）且受影響的線上應用程式。Vite 前端可透過其標準 HMR 路徑來提供選定套件的已建置模組。若要自行控制應用程式重新載入，請省略 `--stack`；若要單獨安裝設定檔，請使用 `--no-watch`。使用 `omnitron sdk dev --stack dev` 即可恢復監看。已儲存的選取項目會持續保留，但監看器為前景程序：當該指令結束時即會停止。

變更選取項目時，系統會先將目前的相依性安裝與建置輸出保留在 `OMNITRON_DEV_CACHE` 中。這份復原複本與應用程式資料庫備份是分開的：它可讓 `sdk recover` 在不需重新建置或重新解析相依性的情況下，精確還原先前的 SDK 位元組。請將快取放置於具備足夠空間（能容納所回報的保留位元組數）的開發磁碟區上。當選取項目已處於啟用狀態時，明確執行的單次重建或經審查的啟動也會保留一份復原複本。Turbo 快取命中仍可能取代輸出目錄中的檔案。

從 Omnitron 0.4.13 開始，每一行 SDK 進度訊息都會標示下一個階段，並顯示已完成階段的持續時間與總經過時間。盤點（Inventory）會量測選定的檔案；保留（Retention）會複製這些檔案並檢查複本；驗證（Verification）會重新檢查原始檔案並儲存復原證明。回報的 MiB 數量涵蓋了相依性與產生的輸出檔案。

檔案讀取、輸入檢查、收據雜湊、封存檔驗證與獨立複製作業皆以受限並行（bounded concurrency）執行（跨共用通道平行複製同層樹狀目錄、針對非微不足道的樹狀結構使用可取消的工作執行緒雜湊，以及在驗證已安裝架構封存檔期間共用檔案描述子預算）。進度行會在 `retain` 期間最多每 2 秒回報一次、並在 `verify` 時回報一次已完成的標準檔案、符號連結與邏輯 MiB 數量（涵蓋包含已捨棄快取候選項目與複製檔案在內的邏輯位元組，而非實際磁碟使用量）。復原證明會依決定性順序記錄內容、權限模式與符號連結。若複製失敗，所有進行中的寫入器都會在私有暫存目錄被移除前完成結束。復原作業會拒絕外部修改或無法確立所有權的中斷寫入。進行復原前請先停止來源取用端；逾時並不代表舊的寫入器已經停止。

對於刻意停止的工作樹堆疊，請先確認其上次停止時有保留基礎設施。針對該已停止狀態取得一份全新的啟動審查，然後將其摘要（digest）提供給 SDK 監看器：

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

監看器會建置 SDK 並針對該次停止發出一次啟動請求。首批確認的應用程式世代（generations）會建立 SDK 收據。若回覆遺失，請先檢視所回報的狀態再重試。自行管理 HMR（`watch: false`）的應用程式會單獨回報。加上 `--no-watch` 可執行單次經審查的啟動。

`omnitron --json sdk status` 會回報目前的來源與已驗證的匯入數量。加上 `--explain` 可進行離線診斷，在不聯絡執行擁有者（`admission: "not-checked"`）的情況下比對本機登錄檔中繼資料、簽出修訂版／樹狀結構、鎖定檔／輸入項目、解析後的 SDK 版本與 `previous.identity`（會將舊版 macOS 收據識別為 `device-changed-without-uuid`——新版 macOS 收據會繫結 APFS 磁碟區 UUID 與 inode，使重新掛載後仍可驗證，且 `verifyPreparedRegistryInputs` 支援從舊版裝置編號收據進行遷移）。
加上 `--stack dev` 可將現有收據與擁有者目前的世代進行比對，包括透過經審查之本機執行時期準備期間所記錄的唯讀 `registrySdk` 基線來驗證的一連串已接受 `local-sync` 執行時期更新（此基線會將連結的 `registeredPath` 邊界解析至其實體 `root`，且絕不會變更安裝收據或授權 SDK 選取／復原）。
若要在不影響其他堆疊的情況下，針對未變更的已接受登錄檔 SDK 確認單次全新的 `preserve` 啟動（或僅限於已宣告 `staticCheckoutFiles` 的變更），請執行
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
（或 `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`）。
在執行 `sdk registry --prepare/--check/--review` 期間檢查鎖定不同 pnpm 版本的同儕本機專案時，請將 `OMNITRON_SDK_INSPECTION_PNPM` 設為絕對 pnpm 執行檔路徑。請參閱
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/SDK-REATTEST.md)。
停止使用 dev SDK 的應用程式後，請選擇符合專案鎖定檔中發佈方式的指令。

| 專案發佈方式 | 從開發狀態返回 | 驗證方式 |
| --- | --- | --- |
| npm 套件 | `omnitron sdk registry` | 已安裝的版本與 SHA-512 符合凍結的登錄檔鎖定檔。 |
| 已提交的 SDK 封存檔 | `omnitron sdk vendored` | 封存檔的 Git blob、鎖定檔雜湊、已安裝的套件檔案與遞移架構相依性皆相符。 |

請在根套件資訊清單中將 `omnitron.release.frameworkInput` 設為 `"registry"` 或 `"vendored"`，以要求發佈建置使用該輸入來源。針對 vendored 發佈，請透過 `--omni-commit` 提供完整的架構修訂版以及用於重現的來源儲存庫。建置器會在安裝專案之前先檢查封存檔。若發佈方式切換過程遭到中斷，請使用 `omnitron sdk recover`。

## 重新建置成品 {#rebuilding-an-artifact}

鎖定目標的建置作業會解析與背景服務（daemon）相同的堆疊名稱。它會從乾淨簽出中的已註冊目錄讀取 `omnitron.stacks.json`，接著套用生態系統檔案（ecosystem file）中的宣告，並在名稱衝突時以後者為優先。成品選取、資料庫遷移程式與閘道靜態資源皆使用這份解析後的對照表。無效的堆疊檔案會中止建置。

請註冊包含生態系統設定的目錄。建置器會在選定的提交上複製整個儲存庫，並從其已註冊路徑讀取此設定。從該處起，它會向上尋找直到儲存庫根目錄為止最近一個已提交的 `pnpm-lock.yaml`。該鎖定檔所在的目錄負責相依性安裝、工作區建置與關卡驗證。巢狀設定可以共用 monorepo 的鎖定檔。資訊清單會將其相對路徑記錄於 `project.directory`。

請將 `@omnitron-dev/titan` 宣告為每個啟動引導（bootstrap）應用程式的執行時期相依性。在封裝期間，建置器會在已安裝的應用程式相依圖內部解析其公開進入點。若 Titan 相依性僅由上層工作區提供，則在寫入封存檔之前就會無法通過此檢查。

請使用已簽入的鎖定檔及其鎖定的套件管理器，從乾淨的專案與架構提交進行建置。乾淨架構套件中的建置時間戳記即為提交時間；發佈記錄則會記載建置實際執行的時間。不含 Git 中繼資料的原始碼匯出可提供以整數 Unix 秒數表示的 `SOURCE_DATE_EPOCH` 作為建置時間戳記。CI 會比對兩份獨立編譯並封裝的封存檔之 SHA-256 雜湊值，並驗證變更檔案內容或可執行權限時雜湊值確實會隨之改變。

相同的封存檔雜湊值僅代表交付的位元組一致。它們本身無法識別正在執行的程序，也無法證明為 macOS 建置的原生相依性可以在 Linux 上執行。檢查堆疊時，請搭配使用啟動收據與目標環境的執行時期。

### 選擇建置儲存空間 {#choose-build-storage}

原生建置器、發佈目錄（release catalog）、成品檢視與清理作業皆使用相同的 `OMNITRON_RELEASES_DIR`。若未設定此變數，發佈資料會存放在 `$OMNITRON_HOME/releases`（預設為 `~/.omnitron/releases`）。請在控制器與 CLI 兩者的環境中設定此變數，以將原始碼簽出、已安裝的建置相依性、記錄檔與成品放置於專用磁碟上。

請先在已掛載的建置磁碟上建立目錄。例如：

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

發佈目錄必須是絕對路徑且必須已存在。若磁碟無法使用，操作將會失敗；Omnitron 不會建立替代的掛載路徑，也不會退回使用系統磁碟。暫存建置輸出會使用作業系統暫存根目錄（macOS/Linux 為 `TMPDIR`，Windows 為 `TEMP`/`TMP`）底下的唯一私有目錄。每個子程序都會取得該私有目錄；正常完成、失敗與取消時皆會將其移除。建置程序若突然終止，可能會留下暫存資料。當測試會建立 Unix socket 時，請保持暫存根目錄路徑簡短。`--keep-source` 會保留原始碼簽出，但不會保留暫存檔案。

儲存空間的選擇屬於主機層級設定。單次建置的環境變數覆寫無法變更這些路徑。變更目錄並不會遷移現有的發佈目錄：請妥善保留其成品與註冊資訊，並與進行中的建置與部署作業協調任何搬遷事宜。正在執行的控制器必須透過其正常、經審查的啟用流程來接收相同的設定。

### 驗證獨立的工作複本 {#qualify-a-separate-working-copy}

請在每個簽出目錄中使用專案鎖定的 Node 目標與 pnpm 版本來安裝相依套件。請維持 `verifyDepsBeforeRun: error`。將整個 `node_modules` 以符號連結指向另一個簽出目錄，也會一併重複使用該簽出目錄的工作區狀態與連結；單憑 lockfile 相符並不足以讓它成為目前簽出目錄的安裝內容。請改為共用套件管理員的[內容可定址儲存區](https://pnpm.io/symlinked-node-modules-structure)。在全新的簽出目錄上，請以正常方式執行專案宣告的檢查：

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

當儲存區已包含所有必要套件時，請在安裝時使用 `--offline`。缺少套件屬於前置條件失敗。請完整保留 lockfile、封存檔完整性檢查以及允許的建置指令碼。直接執行底層測試二進位檔有助於診斷失敗原因，但並不能證明正常的套件管理員進入點已通過檢查。原生相依套件必須與所選的 Node、作業系統和架構相符。

工作複本檢查會涵蓋該次執行期間存在的檔案。若要進行發行，請提交預期的原始碼並使用現有的建置器。建置器會建立全新的複製目錄、依據凍結的 lockfile 進行安裝，並記錄宣告的關卡與產出物。對於納入專案管理的框架封存檔，請提供其完整原始碼修訂版以及包含該修訂版的本機儲存庫；建置器會重現並驗證其位元組內容。重現過程會在停用 Turbo 快取讀取的情況下執行該框架宣告的 `pnpm run build`（包含任何輔助產生／宣告步驟），而不會以部分工作清單替代。在進行應用程式安裝或執行關卡之前，結果必須與每個已提交封存檔的 SHA-512 相符。本機 Git 儲存庫是受支援的來源，不需要推送至遠端。

目前的 SDK 套件建置會從工作區 lockfile 解析編譯器。對於歷史版本的 SDK，請將該修訂版所需的建置工具保留在隔離建置器的 `PATH` 中。如果其建置指令碼會呼叫 `npx`，請一併納入與鎖定之 Node.js 發行版捆綁的 npm CLI。在驗證完整發行版本之前，請於相同的映像檔中，使用相同的 `PATH` 與網路原則執行該套件宣告的建置。完整建置的收據會識別最終產生的產出物。

使用隔離的控制器目錄可避免驗證註冊資訊與輸出混入執行中控制器的登錄檔。請為該次驗證建立一個全新目錄、維持其背景程式停止，並對兩個指令使用相同的目錄：

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

請註冊包含 `omnitron.config.ts` 的目錄（該目錄可位於 monorepo 的巢狀子目錄中）。請透過工作區 `package.json` 中的 `omnitron.release.gates` 或現有的 `scripts/gates.mjs`（必須為鎖定提交中的一般 Git blob）來宣告關卡，兩者切勿同時使用。選用的 `omnitron.release.gateTimeoutMinutes` 會將已宣告的 `omnitron.release.gates` 名稱對應至整數分鐘期限（`1..1440`，預設為 `120` 分鐘，記錄於每個 `GateOutcome.timeoutMs` 中）。建置器會在安裝完成後及執行**每一個**關卡指令碼之前，比對鎖定的 Git 提交來驗證 `package.json` 中的關卡名稱、逾時設定、`omnitronEsbuildRecovery` Git 輸入與指令碼本體，以及 `scripts/gates.mjs` 的存在與類型，以確保生命週期掛鉤無法在簽出後竄改關卡原則。若兩者皆未設定，資訊清單會記錄為 `not-run`；產出物本身並非測試通過的證據。`OMNITRON_HOME` 僅會隔離控制器狀態，而不會隔離測試資料庫、應用程式連接埠或外部服務。請為專案的檢查另外設定這些項目。

### 維持套件管理員的解析語意 {#keep-package-manager-resolution-semantics}

經過檢查的發行版本會保留依據其凍結 lockfile 所安裝的正式環境相依圖譜。建置重複使用機制會對實際生效的 pnpm override 規則、其排序以及本機 override 封存檔內容進行雜湊計算。因此，限定版本的檔案、別名、特定父套件選擇器以及相依套件移除設定都會參與同一個建置識別，而無須轉換為其他套件管理員的規則。變更相同路徑下的封存檔位元組會使重複使用失效；但在另一個暫存路徑下完全相同的簽出目錄則不會。本機 override 封存檔必須保留在所選工作區內，並維持其已驗證的位元組內容。

可透過 npm 安裝的原始碼套件組合屬於不同的輸出形式，其支援的 override 格式範圍較窄。特別是 pnpm 的 `parent>child` 僅針對直接子套件，而 npm 的巢狀 override 則會影響更深層的後代套件。Omnitron 會拒絕不支援的轉換，而不是擴大其影響範圍。限定版本的本機封存檔同樣需要經過檢查的發行路徑：

```bash
omnitron release build <project>
```

這會為所選目標封裝已驗證的安裝相依圖譜，並不會放寬原始碼、lockfile、封存檔或執行時期准許檢查。請參閱原生的 [pnpm override 語意](https://pnpm.io/settings/dependency-resolution#overrides) 與 [npm 套件組合 override 語意](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)。

### 將儲存庫識別與認證憑證分開 {#keep-repository-identity-separate-from-credentials}

儲存庫位址會在 CLI、Console 與匯出的資訊清單中成為公開的建置來源記錄。請使用 Git 認證憑證協助程式或 SSH 代理程式進行驗證。發行建置會在複製或記錄位址之前，拒絕包含 HTTP 使用者資訊、密碼、查詢參數或片段的遠端 URL。一般的 SSH 使用者名稱與本機儲存庫路徑仍受支援。

現有不安全或格式錯誤的資訊清單會被回報為 **invalid manifest**，並附上安全的拒絕原因，而不會顯示為未完成的建置。目錄會保留其原始中繼資料不予揭露，包括內嵌的產製端資訊清單。准許檢查會驗證相同的識別資訊而不變更其鎖定的位元組。請還原已驗證的原始資訊清單，或使用不含認證憑證的遠端位址建立新的發行版本；編輯選定的資訊清單會使其摘要失效。

### 獨立的專案操作 {#independent-project-operations}

專案團隊可從 CLI 或 Console 中的 **Releases → Build** 提交控制器建置。兩者皆會提交至相同的 Netron 服務。傳回的工作 ID 會在各用戶端之間識別該作業。關閉用戶端後，工作仍會留在控制器的監督下執行。

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

請執行 `omnitron --json release preflight` 以檢視已安裝的工具、建置插槽與發佈支援狀態。Console 建置對話方塊會讀取相同的能力資訊，並相容於僅具備單一獨佔建置器的舊版控制器。不同專案可同時進行建置。重複的提交會遭到拒絕並傳回現有的工作 ID，請使用該 ID 來追蹤或取消該工作。控制器預設最多同時啟動兩個建置作業，在單一 CPU 的建置器上則為一個。請在執行個體組態中設定 `releaseBuildConcurrency`，以配合 CPU、記憶體、磁碟與測試服務的容量。後續專案會依提交順序排隊等候。取消佇列中的工作會在安裝或執行前將其移除。每個執行中的工作都有各自獨立的原始碼目錄、日誌、處理程序群組與取消訊號。

佇列中與執行中的工作會顯示於專案的 **Releases** 檢視中。全域工作區則會顯示跨專案的進行中工作。操作員可以取消單一工作；檢視者可以檢視其進度。覆寫環境變數需要管理員權限。工作歷史記錄會保留環境變數名稱，並省略其值。控制器重新啟動後，最終資訊清單會復原該工作的結果。未完成的工作會被標記為已中斷並可供檢視。若要重試，請建立新的提交。

#### 部署經過驗證的發行版本 {#deploy-a-qualified-release}

請在與執行目標相符的機器上進行建置，包括 Node 可執行檔、ABI 與 libc。前景的 `release build` 進入點支援不需執行中控制器的隔離 CI 建置器。已設定的共用 S3 相容發行儲存區會在建置器與控制器之間傳遞經過驗證的發行版本。索引會在所有位元組均已送達後才進行發佈。目前的寫入端會依 SHA-256 定址每個承載資料，並使用條件式 S3 PUT 提交格式 2 索引。在相同 ID 下擁有不同建置的並行發佈端無法覆寫勝出的承載資料；對同一建置的並行量測則會與目前索引合併。讀取端會在安裝發行版本前驗證每個承載資料與資訊清單。

在啟用格式 2 寫入之前，請先升級會發佈至共用儲存區或從該儲存區提取的控制器。目前的讀取端同時支援格式 1。未變更的舊版索引會維持在格式 1；更新其內容或執行修復操作則會發佈經過驗證的格式 2 快照。已安裝的應用程式會使用其本機選定的版本。S3 端點必須支援條件式 PUT 與強 ETag。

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

當控制器宣告已設定的目的地時，**Releases → Build a release** 會提供 **Publish verified build to shared store** 選項。兩種用戶端皆會提交相同的工作。發佈會在所有關卡通過且要求的產出物建置完成後開始。最終收據會包含索引的 SHA-256。如果控制器遺失了回覆，請檢視該工作並使用 `release push <id>` 來對帳已完成的建置。隔離建置器仍可執行前景建置，並從已設定的機器透過 `release push` 發佈其經過檢查的目錄。

**Releases → Deploy** 與堆疊的發行對話方塊皆接受目錄選擇或確切的發行版本 ID。初始檢查為唯讀操作。**Fetch and verify** 會將缺少的發行版本傳輸至控制器目錄，並重複進行目標准許檢查。準備階段同時會為本機堆疊暫存已安裝的封存檔。位於不同堆疊的操作員若請求相同的缺少發行版本，將會共用同一次下載。未完成的本機目錄會完整保留以供調查。明確執行 `stack start --release` 時，指令本身即可從已設定的儲存區提取版本；自動恢復則會使用已安裝的選定版本。

在啟動期間，互動式 CLI 與 Console 會顯示所選專案、堆疊與發行版本不斷變化的節點和應用程式觀測狀態。在執行繼續進行的同時，對話方塊可開啟該堆疊。傳輸完成或無法取得進度摘要並不代表啟動已定案。部署完成後，請檢視啟動收據與應用程式就緒狀態。復原會透過相同的准許檢查與啟動操作使用先前的已驗證發行版本。當遷移作業變更了保存資料時，請檢查資料庫相容性並保留堆疊專屬的復原點。

建置插槽與部署租約保護不同的資源。在互不重疊的節點上，各專案會獨立進行部署。不可變部署最多會等待五分鐘，以待共用節點上已識別的寫入端完成。請在堆疊宣告中將 `settings.deploymentLeaseWaitSeconds` 設為 0 至 1800 之間的值；設為 0 會立即回報爭用。`stack progress` 與 Console 部署檢視會顯示被佔用的節點以及持有該節點的堆疊。在等待期間，其他已取得的節點將會被釋放。發生爭用後，在第一次變更前會先進行新的准許檢查。未解決的遠端指令需要進一步檢視。所有目標節點都必須可連線，才能為不可變部署取得其租約。

控制平面設計說明了共用主機的所有權邊界與失敗情境。[多專案部署稽核與設計](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### 檢查遷移來源 {#inspect-migration-provenance}

應用程式成品（artifact）會在 `artifacts[].packageSource` 中記錄其所屬的 Git 套件。`migrations` 對應表會識別受追蹤的遷移檔案；`migrationPrograms` 則會識別明確宣告的進入點模組，包含檔名中未帶有 `migrations` 的登錄檔（registry）。

每個已宣告的進入點都會記錄原始碼路徑、Git blob 與 SHA-256，以及來自實際打包閉包（packed closure）的編譯後路徑與 SHA-256。建置器（builder）會使用與部署相同的資料庫擁有權與堆疊覆寫設定。若指定 `--for <stack>`，它會記錄該堆疊的宣告；若未選取堆疊，則會合併已設定的堆疊，並拒絕相互衝突的繫結。它會驗證實體檔案與已提交的原始碼位元組，而不會求值應用程式或遷移程式碼。

程式來源（program provenance）並不能證明資料庫中已執行過哪些遷移，也不會盤點每一個匯入的原始碼檔案。新增遷移時，登錄檔可能會隨之變更；其指紋獨立於不可變的遷移檔案對應表之外。共用的 Kysera 執行器仍負責將已套用的遷移主體與資料庫歷史記錄進行比對。匯入的應用程式會保留產製端（producer）的記錄。較舊成品中若缺少記錄，代表狀態為**未知（unknown）**，而空的遷移檔案對應表亦不足以證明沒有遷移程式存在。

### 不執行即檢查封存檔 {#inspect-an-archive-without-running-it}

當工具需要離線檢查編譯後的模組、原生二進位檔或靜態資產時，請使用公開的 `@omnitron-dev/omnitron/release-archive` 進入點：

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

請從已審閱的發布版本選取項目中取得 `trustedManifestSha256`，且其來源應獨立於受檢查的存放區。檢查結果包含取用端（consumer）成品、其原始產製端與目標環境、已驗證的閉包，以及每個請求檔案的大小與 SHA-256。預設存放區可透過 `releasesRoot` 覆寫。

檢查流程會重用發布版本載入、受限解壓縮（bounded extraction）以及完整閉包驗證。它可接受與檢查機器不同的目標環境，且絕不會匯入應用程式碼、啟動擁有者（owner）或記錄安裝狀態。請求的檔案必須是實體的一般成員檔案。雜湊計算採用串流處理；啟用 `includeContents` 時，單一檔案上限為 4 MiB，單次請求上限為 16 MiB。除了啟動進入點之外，每次最多可請求 64 個檔案。無論成功或失敗，私有的暫存複本都會遭到移除。現有完整樹狀結構驗證器的資源限制依然適用。

這能證明封存檔相對於受信任資訊清單（trusted manifest）的完整性，但不能證明部署權限、是否通過發布關卡（release gate）、應用程式行為或遷移安全性。缺少已記錄之編譯啟動點、閉包或目標環境的舊版封存檔會遭到拒絕。由於共用載入器會驗證所選發布版本中的所有封存檔，因此若同級（sibling）成品缺失或損毀，同樣會導致檢查遭拒。

### 符合執行目標 {#match-the-execution-target}

經過檢查的應用程式封存檔包含其編譯後的程式碼、正式環境相依套件、已安裝的選用套件以及已解析的同儕相依套件（peer dependencies）。請使用目標作業系統、架構、Node 執行檔與 libc 來建置它。`omnitron release show <release>` 與 **Releases → Built with** 會顯示該目標環境。較舊的資訊清單則會顯示 *Target not recorded*（未記錄目標）。JSON 輸出中亦包含 Node 執行檔的摘要（digest）。

應用程式擁有其完整的 SDK 與啟動配接器（bootstrap adapter）。本機與遠端安裝都會保留相同的封存相依圖：套件位元組、同儕相依套件、選用相依套件與模組識別皆維持建置時所准許的內容。獨立更新的擁有者會提供處理程序監管與確切的 Node 執行檔，但不會取代應用程式的 Titan 或 Omnitron 套件。應用程式 SDK 提交與擁有者提交為各自獨立的識別，兩者可以不同。

本機與遠端兩條路徑均採用相同的受限封存解壓縮與閉包驗證。在執行之前，它們會驗證封存檔摘要與大小、編譯後的啟動進入點、私有套件相依圖、完整承載（payload）、目標環境以及允許的 Node 選項。經過檢查的傳遞（checked delivery）會離線運作，不會安裝相依套件或重新繫結相依圖。一旦出現不符情況，操作便會遭到拒絕並回報原因；此時應針對所需目標重新建置，或修復所宣告的輸入，而非修改已安裝的封存檔。

遠端准許（remote admission）與經過檢查的傳遞使用相同的已驗證原生擁有者探針（native owner probe）。它會驗證已註冊的監管程式、運作中的處理程序、密封執行時期（sealed runtime）以及私有的 Netron 常駐執行協定 1。該探針會使用擁有者實際的 Node 執行檔來量測目標環境，完全獨立於控制器與 SSH 登入 shell。准許檢查會將平台、架構、Node 版本、原生 ABI、執行檔 SHA-256 與 libc，逐一與每個成品的產製端進行比對。相符的框架提交無法替代這項證據；不同的框架提交本身是合法的。

接收端後端會從其受認證的執行時期提供解壓縮器；擁有者則會提供執行繫結。在傳遞、註冊與啟動之前，系統會檢查擁有者 ID、PID 與控制器世代（controller epoch）。遇到未知的協定、耦合的背景常駐程式（daemon）或已變更的授權時，操作將會遭到拒絕。這些檢查保留了現有的角色與接收者隔離（recipient-fencing）要求；它們並非跨節點的交易。較舊的擁有者可以執行應用程式自身相容的 SDK，而無須宣告支援較新的啟動回執（launch-receipt）功能。

選用的 `NODE_OPTIONS=--max-old-space-size=<MiB>` 設定必須與封存檔中記錄的值相符。額外的模組路徑、載入器與預載（preload）項目無法獲得認證。啟動之後，擁有者會驗證應用程式進入點、執行時期與已安裝的檔案樹。啟動回執讓 CLI 與 Console 得以區分傳遞歷史記錄與處理程序實際正在執行的發布版本。

### 在遺失回應後解讀遠端啟動狀態 {#remote-start-evidence}

連線中斷會留下兩個獨立的問題：接收節點是否已啟動應用程式？控制器能否確認目前正在執行哪個發布版本？在重複執行啟動之前，請先檢查接收端的啟動回執、上線應用程式數量以及應用程式健康狀態。

在遺失 SSH 回應之後，控制器可以讀取接收端限縮範圍的診斷資訊。它能區分待處理結果、逾時、遺失常駐程式連線以及已變更的組態。部分啟動的狀態可能包含已上線的應用程式數量。原始的 CLI 輸出則會保留在接收節點上。

當唯一尚未完成的檢查僅剩首批 Docker 健康狀態探測時，佈建程序（provisioning）最多可等待兩分鐘。在安裝應用程式之前，它會確認相同的容器識別以及完整的佈建結果。

### 鎖定本機堆疊 {#pin-a-local-stack}

本機堆疊可以將其應用程式碼與開發者的簽出目錄（checkout）分開管理。其選定的發布版本會指定未來啟動時所使用的封存檔與資訊清單。已註冊專案的組態仍會提供其工作目錄、環境、資料位置與基礎設施設定。從未選取過發布版本的堆疊，則會繼續從其工作樹啟動。

准許檢查會將組態的原始碼輸入與發布版本的提交（commit）進行比對。相對匯入（relative import）可能會存取同一儲存庫內任何位置的同級組態或共用檔案；這些檔案與隨附的組態目錄都會納入檢查。已使用的符號連結（symbolic link）及其解析後的目標都會納入考量：僅修改連結本身並無法悄悄選取另一個目前位元組內容相同的組態。每一個使用到的連結都必須受追蹤，包含目錄路徑中的連結；其解析後的目標必須留在同一儲存庫內，且不得為被忽略的原始碼輸入。相同的規則也適用於隨附組態檔所使用的連結。未追蹤或逸出儲存庫的連結、被忽略的目標、位於儲存庫外部的匯入程式碼，以及沒有自身已驗證繫結的 Git 子模組（submodule）內原始碼，皆會導致准許遭拒。

輸入盤點錯誤會中止準備作業，而不會暗中縮減受檢查的檔案集合。一般的被忽略執行時期檔案（例如由組態明確讀取的本機機密資訊）仍屬於執行時期輸入，其位元組內容不會與發布提交進行驗證。此例外並不代表被忽略的匯入程式碼或已使用符號連結的被忽略目標可以通過准許。原始碼回執並不會認證受信任組態碼所能讀取的每一個外部檔案或服務。

1. 針對本機執行目標建置專案發布版本。每個應用程式都需要一個已打包的進入點與完整的正式環境相依圖。啟動應用程式（bootstrap app）必須自行解析相容的 Titan 與 Omnitron 配接器。預設情況下，打包後的啟動檔為 `dist/bootstrap.js`。請設定應用程式的 `releaseEntry`，以選取其套件內部不同的編譯後 JavaScript 檔案。
2. 執行 `omnitron --json stack prepare-release <project> <stack> <release>`。準備作業會驗證封存檔並將其暫存於私有目錄中。此步驟可在堆疊提供流量的同時執行。成功的準備作業可能會回報 `prepared: true`、`ok: false`、`state: "requires-stop"`，表示檔案已就緒，但運作中的應用程式仍在使用舊程式碼。對於由獨立擁有者管理的本機堆疊，`declarations: "refresh-required"` 代表控制器在審閱保留項目之前，需要先取得此特定候選版本的宣告資訊。管理員可在目前部署持續服務期間執行 `omnitron topology refresh <project> <stack> --release <release>`。請檢查任何單一應用程式的擷取失敗狀況。再次檢查准許狀態，並在排程停止作業之前執行 `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` 以檢視實際資源。需要停止的部署配置仍會回報該狀態。
3. 從 `omnitron --json stack status <project> <stack>` 記錄目前的選取項目，並協調應用程式維護時段。若要讓資料庫及其他堆疊容器持續運作，請先檢視 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`，再搭配 `--review <digest>` 執行相同模式。這會停止應用程式、停用自動恢復，並保留基礎設施擁有權與選定的發布版本。繼續前請確認每一筆停止回執。僅當已審閱的計畫包含移除容器時，才省略 `--keep-infrastructure`。請保留先前的發布版本或工作樹以便復原。
4. 執行 `omnitron stack start <project> <stack> --release <release>`。驗證應用程式就緒狀態與來源專屬的健康檢查。後續的一般啟動（包含控制器復原）都會選取相同的資訊清單。專案重新載入亦會保留該實體發布進入點。

控制器會將選定的 ID 與資訊清單 SHA-256 儲存在 SQLite 中。當應用程式定義變更時，擁有者會持續隔離（fenced）這些應用程式。若擁有者在切換期間遺失確認訊息（acknowledgement），請先檢查堆疊狀態，再發出明確的啟動指令以完成操作。發布內容若遭到變更或缺失，將會阻擋啟動。

在測試控制器當機復原之前，請先確認新世代的 `execution.recovery.status` 為 `ready`。停止或啟動應用程式會使先前的憑證失效。若在產生下一張憑證之前發生當機，常駐擁有者仍會繼續為其應用程式提供服務，而監管程式則會等待協調（reconciliation）。請參閱[後端當機後的復原](./backend-handoff.md#recovery-after-a-backend-crash)。

若要復原（roll back），請先確認受影響的應用程式已停止，然後使用先前的發布版本 ID 執行相同的啟動指令。若原始來源為工作樹，請使用 `omnitron stack start <project> <stack> --working-tree`。此選擇會影響後續的重新啟動。在停機期間發生的資料庫遷移、外部寫入與事件，皆需要各自的相容性與復原計畫。程式碼復原並不會還原這些資料。

本機鎖定需要在 macOS 或 Linux 上已連線的獨立執行擁有者，以及於建置時期記錄的 Node 執行檔摘要。由另一個控制器擁有的配置（allocation），會從該控制器取得其發布版本。提供可變動工作樹靜態目錄的本機閘道器無法使用此發布版本選取機制。依賴封存檔外部指令碼或符號連結的應用程式，必須先將該相依項目打包，才能進行鎖定。

### 變更本機堆疊的應用程式 {#changing-a-local-stacks-applications}

當本機堆疊新增或移除應用程式時，請使用相同的版本準備、經審核的停止與明確啟動流程。未鎖定的開發堆疊會對其已註冊的組態使用相同的擁有者合約。擁有者必須宣告 `stoppedStackReconciliation@1`。CLI 的 `stack prepare-release` 與 Console 的版本准入（release admission）會顯示哪些保留的註冊項目將被除役。較舊的擁有者會在所選版本變更之前，回報所需的擁有者升級。

1. 保留先前的組態、版本與資料復原計畫。準備新的組態與版本，並為任何匯入的應用程式納入完整的生產者封存檔。單憑共用 Worker 的指令碼雜湊值並無法鎖定其匯入的 SDK。
2. 審核並完成**整個舊堆疊**的停止作業。其保留的清冊包含已從目標組態中移除的應用程式。當資料庫與其他容器必須保留時，請使用 `--keep-infrastructure`。
3. 明確啟動新版本。擁有者會驗證確切的已停止世代、釋放過時的來源監看、更新保留的定義，並除役目標圖譜之外的註冊項目。接著才會准許正常的依相依性順序啟動流程。日誌、成品與基礎設施均會保留。
4. 驗證每個應用程式所觀察到的版本與健康狀態。在控制器中斷之後，請檢查實際的擁有者狀態並明確重試所選的啟動作業。冷復原會讀取相同的 SQLite 選擇紀錄。開機與自動恢復絕不會自行移除保留的應用程式。

若要回復（rollback），請停止目前的堆疊、還原先前的組態，並明確選取其先前的版本。先前除役的註冊項目會從那些原始的密封成品重新建立。過時的計畫、未確認的處理程序結束、未完成的操作或失敗的持久寫入都會阻擋此轉換；這不會被視為成功的移除。

針對在宣告 `stoppedStackReconciliation` 的接收端上進行可逆的單一應用程式擴充，`omnitron stack check-release` 與 `omnitron stack start` 接受 `--infrastructure preserve --add-application <name>`（適用於沒有啟動相依性或遷移的單一獨立應用程式）以及 `--return-expansion <digest>`（搭配 `--deployment-review`）以乾淨地還原。

獨立的開發堆疊便能提供 HMR，同時讓共用服務堆疊保持其密封的生產者圖譜。拆分現有的混合堆疊仍需要對屬於該舊堆疊的所有應用程式執行一次經審核的停止作業。這並不提供持久且公開的單一應用程式停止或來源選擇功能，也不會使未經審核受影響共用服務的整個堆疊切換變得安全。

### 開發模式與選定的版本 {#development-mode-and-a-selected-release}

本機堆疊可以執行其已註冊的工作樹或選定的版本。本機主機、用作 `cwd` 的專案檢出目錄以及 `watch: true`，並不代表執行中的程式碼來自該檢出目錄。請檢查每個應用程式所觀察到的版本身分與進入點。已封裝的靜態 Web 伺服器不會執行 Vite 或提供 HMR；編輯檢出目錄無法更新該伺服器。

目前的持久選擇會套用至**整個堆疊**。`stack start --working-tree` 會變更其所有應用程式後續的啟動方式，且需要對該堆疊執行一次經審核的停止作業。`project reread` 會保留選定的版本。目前在工作樹與版本程式碼之間並沒有持久的單一應用程式切換機制。請勿私下替換已安裝的酬載或重新定義擁有者項目來模擬此機制：這會繞過選擇機制，且可能在復原時遺失。

可靠的單一應用程式轉換需要在啟動、重新讀取與診斷中使用相同的持久來源選擇，並搭配範圍限定於選定應用程式的擁有者轉換。它必須保留其他處理程序的身分、在控制器中斷後仍能存續，並保留先前的來源以便回復。在該合約實作並通過驗證之前，包含共用科學服務或正式環境服務的堆疊絕不可作為前端修正手段而切換至開發模式。

### 使用來自其他專案的應用程式 {#use-an-application-from-another-project}

消費者可以從獨立建置的生產者版本中鎖定單一應用程式。該生產者版本必須已存在於控制器版本存放區中。請使用 `omnitron --json release show <release-id>` 取得其 ID 與確切的 `manifestSha256`；Console 會在 **Releases → Built with → Manifest SHA-256** 下顯示相同的摘要值。將這兩個值記錄在消費者組態中：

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

透過一般的 `omnitron release build` 命令建置消費者。它會檢查生產者關卡（gates）、封存檔大小與摘要、凍結進入點、套件來源以及執行目標。沒有這些紀錄的舊封存檔無法匯入。消費者別名會變更應用程式在其堆疊中的名稱；它不會重建封存檔或替換生產者的 SDK。消費者攜帶確切的生產者資訊清單（manifest）位元組與其封存檔，因此即使獨立的生產者版本事後從存放區移除，消費者仍能保持自足。巢狀匯入會保留每一個生產者參照及其獨立的關卡結果。

在 **Releases → Artifacts** 中，展開應用程式的來源即可檢視其生產者儲存庫與提交（commit）、SDK 提交、目標與資訊清單鏈。CLI 文字與 JSON 會顯示相同的個別應用程式來源。消費者的頂層來源欄位仍描述其自身的建置。這些是已記錄的建置輸入；目前的啟動觀察結果仍位於 **Deployment state**。

匯入的應用程式目前使用經過驗證的**本機**版本安裝。請依上述步驟準備並選取消費者版本。生產者的 Node 執行檔、ABI 與平台必須符合本機執行擁有者，且其自身的配接器與相依套件必須保留在封存檔內。其預設工作目錄為已安裝的套件。明確指定的 `cwd` 可以命名外部的可變資料，但絕不可從開發檢出目錄重新引入執行時期程式碼或相依套件。`releaseFrom` 項目也不能同時覆寫 `bootstrap`、`script`、`releaseEntry`、`releaseRoot` 或啟用監看器。

準備階段會在不執行生產者啟動引導的情況下驗證程式碼。在透過正常應用程式生命週期取得其宣告之前，先決條件與拓撲詳細資訊仍屬未知；未解析的匯入將會明確回報。替換選定版本時，遷移檢查會比較實際的生產者套件與其現有的遷移檔案。缺少先前的來源出處或已套用的遷移發生變更時，將會阻擋更新。

匯入應用程式的遠端部署會在佈建或註冊變更之前遭到拒絕。它需要由生產者擷取的部署宣告與相容的遠端擁有者；本機匯入並不賦予這些能力。較舊的本機擁有者可能會執行經過驗證的套件，但不會回報啟動收據。選定的版本與檢查過的檔案仍是有用的證據，但兩者都不會被呈現為已確認的目前處理程序身分。

### 在本機 Docker 服務中掛載版本成品 {#mount-a-release-artifact-in-a-local-docker-service}

當閘道器等服務需要應用程式成品中所附帶的檔案時，請使用 `infrastructure.artifactVolumes`。例如，閘道器可以提供名為 `web` 的已鎖定應用程式中的 `dist/public` 目錄：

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

在 `apps` 中宣告 `web`。當由閘道器提供其檔案且堆疊不應啟動任何 Web 處理程序時，請設定 `enabled: false`。版本建置器會納入所參照的成品、檢查掛載宣告，並記錄任何已宣告的遷移程式。建置第一個消費者版本不需要執行中的堆疊或現有的消費者安裝。

在啟動堆疊之前，請準備並選取消費者版本。Omnitron 會驗證已安裝的酬載，並將其目錄以唯讀方式掛載於 `target`。CLI 與 Console 中的堆疊診斷會列出仍在等待選擇的應用程式、服務與目標。拓撲在成品安裝之前即可顯示已宣告的服務。

### 讀取執行中應用程式的來源 {#read-the-executing-applications-origin}

已封裝的應用程式可以使用公開的 `@omnitron-dev/omnitron/runtime` 進入點，將其持久輸出與啟動時准許的位元組關聯起來。正常的 Omnitron 啟動引導會在急切提供者初始化之前，透過 Titan 相依性注入提供 `RUNTIME_CONTEXT`。這不會在 Titan 本身增加對 Omnitron 的相依性。

`InstalledRuntimeContext` 具有兩種明確狀態：

| 狀態 | 意義 | 應用程式行為 |
| --- | --- | --- |
| `verified` | 已編譯的進入點、已安裝的酬載、SDK 繫結、Node 執行檔與允許的選項均符合私有安裝收據。 | 隨新輸出記錄生產者與消費者身分。 |
| `unavailable` | 開發環境或舊版安裝沒有相容的來源合約。 | 回報未知的來源出處，或拒絕需要來源出處的操作。 |

格式錯誤的中繼資料、變更過的酬載或不相符的執行時期會拋出 `RuntimeOriginVerificationError`。這些失敗絕不會變為 `unavailable` 內容。經過驗證的啟動引導子處理程序必須從同一個已檢查的安裝載入已編譯模組。工作樹開發則保留其一般的載入路徑。

經過驗證的內容包含 `producer`（`ArtifactIdentity`）、`consumer`、`entry`、`payloadSha256`、`executableSha256` 與 `observedAt`。匯入的成品會保留原始生產者的版本、資訊清單、封存檔、專案提交與 SDK 提交。消費者會分別記錄選定的版本與應用程式別名。本機準備與遠端收據產生會使用相同的來源對應。當相容的擁有者驗證消費者繫結時，CLI 與 Console 會將其應用程式分組在該選定版本之下，並在展開的證據中保留每個原始生產者。因此，同一個消費者版本內的不同生產者不會被誤認為衝突的部署。遺漏或格式錯誤的消費者證據絕不會成為已確認的選擇；舊版啟動收據保留其原始意義。
遠端匯入仍受限於上述的部署限制。

`ownerAttestation` 明確為 `null`：啟動時的酬載驗證並非處理程序擁有者的啟動收據，也不是對執行中記憶體的持續驗證。較舊的擁有者可能會在未回報啟動身分的情況下執行應用程式。應用程式 SDK 無法新增不支援的擁有者能力。

對於獨立的已編譯指令碼，請在開始工作前呼叫 `verifyInstalledRuntime(new URL(import.meta.url))`。這會驗證實際的指令碼進入點；環境變數、來源檢出目錄的 Git HEAD 與套件版本都無法替代。瀏覽器 DTO 可以使用來自 `@omnitron-dev/omnitron/runtime/identity` 的 `ArtifactIdentity`、`assertArtifactIdentity` 與 `parseArtifactIdentity`，而無須匯入檔案系統或處理程序 API。解析僅驗證六個身分欄位；它不會准許成品，也不會證明呼叫端提供了真實的中繼資料。

對於資料收集器，請在開啟外部串流之前先以此內容提交擷取工作階段（ingestion session），並在下游處理過程中保留該工作階段身分。請勿使用目前彙總器的執行時期來重新標記歷史資料列或其他生產者的訊息。請明確保留缺失的歷史證據狀態。

### 封裝專案專屬版本 {#package-a-project-specific-release}

當專案需要加入自有的簽章資訊清單或原生（native）成品時，請使用無介面（headless）的 `@omnitron-dev/omnitron/release-archive` 進入點。將核准的檔案填入全新的暫存目錄，接著在加入您的資訊清單之前產生雜湊值。

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` 會拒絕符號連結。封存檔寫入器也支援用於相依性圖譜的內部相對連結、排序項目、保留可執行權限位元，並移除檔案系統時間戳記。當兩個建置器同時完成時，獨佔建立機制會保護現有的版本。

## 建置與檢查 {#build-and-inspect}

註冊專案並提交其 `pnpm-lock.yaml`。所選定的專案提交會決定控制器取得框架的方式。

- **套件登錄庫。**在工作區匯入器中宣告 `@omnitron-dev/omnitron`。控制器會解析專案的登錄庫組態、將原始封存檔與鎖定檔的 SHA-512 摘要比對、驗證它們共同的來源提交，並檢查已安裝的套件檔案。不需要同層級的 Omnitron 簽出複本。封存檔必須包含完整的 `gitHead`；沒有該憑證的較舊套件無法確立其框架提交。登錄庫認證屬於套件管理器組態，而非發行資訊清單。
- **已提交的框架封存檔。**工作區可在 Git 中固定本機框架 tarball。請使用 `--omni-commit <sha>` 提供確切的來源提交。發行建置器會從選定的來源獨立建置該提交、將套件內容與封存檔比對、檢查其鎖定檔 SHA-512 摘要，並驗證已安裝的套件檔案。不強制要求特定託管服務提供者或分支名稱。由取用端專案撰寫的資訊清單本身無法確立套件來源。
- **連結的簽出複本。**進行框架開發時，請將工作區連結指向單一 Omnitron 簽出複本。控制器會從其乾淨的複製體建置連結的套件。混用連結的框架套件與登錄庫框架套件會導致建置失敗。

### 讀取建置結果 {#read-the-build-result}

保留的資訊清單代表封裝已完成，並不代表該發行版已通過檢查。CLI 與 Console 會解讀相同的已記錄閘門與產物結果。只有當所有已記錄的檢查都通過且沒有任何產物失敗時，`release build` 才會以 **0** 結束；若有檢查或產物失敗則為 **1**；當檢查缺席或未完成時（包含 `--skip-gates`、逾時與被終止的檢查）則為 **2**。失敗的優先權高於未完成的檢查。訊號與較早發生的建置例外狀況則保留其一般的非零結束碼。

Console 會將未成功的建置標記為失敗、顯示特定的閘門或產物原因，並保留其發行 ID、資訊清單、日誌與個別結果以供診斷。通過建置檢查並不代表授權部署：在選擇發行版時，仍會執行目的地、來源、執行時期、角色與生命週期准入檢查。

### 選擇 SDK 來源 {#choose-an-sdk-source}

儲存庫位置與信任是兩個獨立的考量。Omnitron 使用 Git 而非託管服務提供者的 API 來檢查原始碼歷史。GitHub、GitLab、私有伺服器、鏡像站與本機儲存庫皆使用相同的契約。官方套件的儲存庫是由其中繼資料提供的預設值，而非平台強制要求。

請將專案預設值放在工作區 `package.json` 中現有的發行閘門旁：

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

`repository` 會選擇實際的 SDK 來源。`ref` 為選填項目：完整的 `refs/heads/...` 要求該確切提交屬於該分支；完整的 `refs/tags/...` 要求其符合該標籤。省略此欄位並不隱含 `main`。組態會從選定的專案提交讀取。選取順序固定為：建置覆寫、已提交的 `omnitron.framework`，最後是鎖定的框架套件之儲存庫中繼資料。沒有儲存庫中繼資料的舊版套件會使用建置器套件所宣告的儲存庫。連結開發會使用其連結的簽出複本，除非明確指定了來源。無效的明確組態會直接失敗，而不會靜默改選其他來源。

針對單次建置的刻意覆寫會取代該選取結果：

透過 Console 或 RPC 選擇其他 SDK 儲存庫或提供任何非空的環境覆寫時，在建置開始前必須具備有效的管理員工作階段與持久性的稽核意圖記錄。Git、套件管理器或直譯器的來源指令碼與環境設定可以控制器作業系統使用者的身分執行程式碼。稽核只會記錄環境變數名稱，絕不記錄其值。空的環境物件不構成覆寫。操作員仍可使用已提交的來源設定與現有的控制器環境來建置已註冊的專案。本機 CLI 會以呼叫端作業系統使用者的現有權限運作；環境驗證依然適用。

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

整合服務與瀏覽器表單可使用 `@omnitron-dev/omnitron/release-source` 中的純函式 `parseFrameworkSource` 來驗證相同的請求。它會回傳 `FrameworkSource` 契約並拒絕未知欄位、模糊的參照與認證資訊；它不會擷取程式碼或授予建置權限。

Console 建置對話框在 **SDK source** 下提供相同的選項。一般建置不需要額外欄位。CLI 與 Console 會在建置進度中回報選定的儲存庫、參照與確切提交。覆寫項目會隨建置請求一同記錄，且產生的資訊清單會保留解析後的儲存庫、確切提交與任何必要的參照。若無目前有效的管理員存取權限，或較舊的控制器未回報支援，Console 會停用覆寫功能；這些控制器會保留先前的來源選取行為。認證資訊必須保留在 Git 的 SSH 代理程式或認證輔助程式中；包含密碼或 HTTP 權杖的 URL 會在記錄請求前遭到拒絕。

登錄庫下載會使用 pnpm 自身的組態、驗證與 HTTP 用戶端。乾淨的選定工作區會提供 `pnpm-workspace.yaml` 與 `.npmrc`；使用者組態則提供認證資訊，包含僅限使用者的 `tokenHelper` 命令。範圍登錄庫、TLS 與代理選項遵循與凍結安裝相同的優先順序。下載驗證絕不會執行套件生命週期或 `.pnpmfile` 掛鉤。原始壓縮位元組必須先符合已提交的 SHA-512，其內容才能用來確立套件身分。

請在沒有 `GIT_DIR` 或 `GIT_OBJECT_DIRECTORY` 等 Git 儲存庫／物件重新導向的一般環境中執行控制器。來源驗證會拒絕這類覆寫，因為它們可能會改變受檢查的儲存庫。發行執行器會繼承周遭環境的變數鍵值。若內部登錄庫請求需要移除某個鍵值，會在啟動工作行程前遭到拒絕；部分環境不會被視為隔離的程序環境。Git 認證輔助程式與 SSH 組態仍可使用。

### 從本機來源建置 {#build-from-local-sources}

已註冊專案的本機 Git 簽出複本會提供其選定的提交；不需要可連線的專案託管服務即可複製這些本機輸入。當該提交僅存在於建置機器上時，請明確使用本機 SDK 儲存庫：

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

建置器仍會建立乾淨的複製體、執行凍結安裝與已宣告的閘門，並驗證封存檔內容。必須備妥相依套件或具備可存取的登錄庫；選擇本機 Git 並不會讓缺少的套件變得可用。若要進行完全離線建置，請先備妥這些相依套件與任何閘門測試資料。

來源發布是一項獨立的建置時期觀測結果。本機儲存庫即使尚未發布到遠端，仍可作為有效的建置輸入。網路失敗或無法取得祖先提交紀錄屬於**未驗證（unverified）**，而非提交未發布的證據。僅憑快取的遠端追蹤分支並不足以確立發布狀態。堆疊的 `release.requireOnRemote` 原則決定部署是否必須經過確認的遠端發布。當省略或設為 `false` 時，發布並非先決條件；發行版仍必須滿足所有其他要求。明確設為 `true` 時仍會強制執行，包含匯入的產生端在內。來源覆寫不會略過閘門、總和檢查碼檢查或該原則。這些狀態絕不代表應用程式正在何處執行。離線使用亦要求選定的來源、相依套件與已宣告的閘門在該環境中皆為可用。

在 Console 中的 **Releases → Built with** 與 CLI 命令 `omnitron release show` 會標示框架來源與套件數量。在 CLI 上使用 `--json` 可檢查已記錄的 npm 版本與完整性摘要。在遠端堆疊上，登錄庫發行版需要經過驗證的執行擁有者與相容的 Node 目標環境。其應用程式 SDK 仍維持產生端所識別的確切封裝相依圖；它不必與擁有者的 SDK 提交相同。單獨進行後端升級可能會讓較舊的擁有者繼續負責管理應用程式。

發行准入會透過與安裝時相同的已註冊 SSH 認證、主機驗證與私有 Netron 端點來取得原生佐證。它不會從公開守護程序版本推斷相容性，也不會要求應用程式必須使用控制器的 SDK。目前的遠端受管擁有者探測支援 Linux systemd 安裝；本機安裝則會在本機主機上驗證其常駐擁有者與原生可執行檔。變更擁有者或控制器授權會使該證明失效。無法使用的擁有者、不完整的目標或耦合的守護程序會在任何遷移或應用程式重啟前遭到拒絕。請修復所述的狀況並重複執行發行檢查；修改建置戳記並無法確立相容性。

固定 `--project-commit` 以重現建置。對於連結的來源，`--omni-commit` 會選取修訂版本。對於登錄庫套件，它會檢查封存檔中已固定的確切提交。

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` 會包含該堆疊閘道器環境的靜態套件組合。部署會保留執行中與已停止閘道器所掛載的建置目錄，包括直接掛載某個建置的較舊閘道器。遺失的 `current-<project>-<stack>` 連結不會指涉其他建置：原始掛載仍受保護，不會被保留清理機制清除。當較新的建置發布時，現有的瀏覽器分頁仍可繼續存取其內容雜湊資產。

`--keep-source` 會在成功後保留建置複製體。`--skip-gates` 會將閘門記錄為未執行；它不會產生適用於需要這些閘門之堆疊的已驗證發行版。

若要將工作區現有的檢查作為發行閘門執行，請在工作區 `package.json` 中宣告其指令碼名稱。例如，當兩個指令碼皆存在時，可設定 `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`。每個閘門會依序透過 `pnpm run` 執行，並具備個別閘門逾時上限（`1..1440` 整數分鐘；未列出的閘門預設為 `120` 分鐘，且每個 `GateOutcome` 都會記錄 `timeoutMs`）。未知的閘門名稱或超出範圍的逾時設定會導致預覽與建置同時失敗，且建置器會在每個閘門執行前重新驗證 Git 固定的閘門原則與指令碼主體。失敗或中斷的指令碼會使後續每個閘門標記為 `not-run`。每個工作區請僅使用一種閘門定義。同時提供此清單（或 `gateTimeoutMinutes`）與 `scripts/gates.mjs` 的專案會驗證失敗。

部署前請先閱讀閘門結果與產物清單。資訊清單描述了建置的內容；守護程序的稽核軌跡則描述了堆疊採用的發行版本。

## 了解已建置內容與正在執行的項目 {#understand-what-is-built-and-what-is-running}

一個專案擁有多個堆疊（stack）。發行版本（release）是可部署至多個堆疊的已儲存建置產物；建置或下載發行版本並不會啟動任何應用程式。請將以下觀察項目區分清楚：

| 證據 | 所確立的內容 |
| --- | --- |
| 發行版本資訊清單（Release manifest） | 原始碼提交、建置閘門與封裝產物 |
| 目前堆疊清冊（Current stack inventory） | 觀察到的程序狀態、應用程式數量與節點可達性 |
| 最後一次記錄的部署 | 該堆疊最新的 `stack.start` 稽核紀錄 |
| 證明（Attestation） | 探測器於哪個堆疊、在何時量測到的結果 |
| Git 發布快照 | 建置當下記錄的原始碼發布結果；新建置會查詢所宣告的 origin |

在 Console 中選取專案並開啟 **發行版本（Releases）**。**部署狀態（Deployment state）** 會列出其堆疊、配置位置、執行中／已設定的應用程式數量，以及最後一次記錄的部署。相同檢視亦會出現在發行版本與堆疊詳細資料中，並透過堆疊與發行版本連結串接這些檢視。產物清單統計的是控制器（controller）上在所選專案篩選條件內的儲存內容，而非作用中部署的數量。**高主機負載（High host load）** 記錄的是檢查完成時，建置主機的五分鐘平均負載高於其 CPU 核心數的情況；閘門結果仍會分開記錄。

舉例而言，`dev: stopped, Apps 0/6` 與 `test: running, Apps 6/6` 描述了兩個已設定的堆疊，其中僅遠端堆疊正在執行。在 `test` 旁邊顯示歷史發行版本，並不能證明這些程序在後續更新後仍在使用該建置。已更新的擁有者（owner）會回報經過驗證的啟動收據：發行版本 ID、原始資訊清單 SHA-256、產物 SHA-256、啟動 ID 與驗證時間會隨每筆程序觀察一併傳送。Console 僅在每個觀察到的執行中應用程式都具備完整且一致的啟動證據時，才會顯示 **啟動發行版本已驗證（Launch release verified）**。遺失的對等節點、舊版擁有者、互相衝突的資訊清單與混合發行版本都會維持明確標示。收據僅識別啟動時所准入的產物，並不會持續檢查已載入記憶體中的程式碼。切勿從最後一筆稽核紀錄、目錄名稱或建置快取標記來推斷啟動身分。無法連線的節點或失敗的清冊請求會維持為未知狀態，而非已停止或空值。啟動收據信任節點、其程序擁有者與本機檔案系統；面對已遭入侵的主機或具有相同作業系統使用者權限的其他程序時，它們並不構成經簽章的遠端證明。

擁有者也會獨立於收據的 `launchId` 之外，回報應用程式目前的 `generation`。當擁有者提供 generation 時，共用讀取器會要求兩者相符。這涵蓋執行緒背景工作（thread worker）、程序池（process pool）以及沒有單一主 PID 的純背景工作應用程式；`pid: null` 並不代表此類應用程式已停止。子程序替換會使目前的收據失效。對於已安裝的應用程式，自動替換會在衍生程序前重新執行原本的可執行檔與載入器環境驗證。一旦成員關係穩定下來，擁有者會再次檢查已安裝的發行版本，並僅確認在整個檢查期間觀察到的確切、存活中的監督子程序與程序池背景工作。檔案變更、准入失敗、遺失背景工作或並行停止等情況，皆會使原因明確維持為 **未回報（unreported）**。因此，正常的背景工作回收無須重新啟動整個應用程式即可重新取得已驗證收據。部分完成的規模調整可以確認實際成員；就緒狀態（readiness）與請求的背景工作數量仍為各自獨立的觀察項目。

過時或格式錯誤的 generation 無法由正數 PID 加以補救。未提供 generation 的舊版擁有者會保留其以 PID 為基礎的判讀方式；沒有主 PID 的應用程式則會維持 **未回報（unreported）**，直到已更新的擁有者能觀察其啟動為止。單靠後端更新無法憑空補齊這份遺失的證據。對於分散式堆疊，每個實體複本都帶有各自的 generation 與收據；彙總列絕不會替代無法取得狀態的複本。

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

此唯讀命令使用與 Console 相同的模型。結束代碼 `0` 表示可用的觀察結果足以完成報告；`2` 表示證據不完整，包括未回報的目前發行版本或無法取得的歷史紀錄／清冊；`1` 表示命令失敗。JSON 輸出會區分 `inventory`、`history` 與各堆疊的 `runningRelease`。較舊的 `list` 與 `show` JSON 為了相容性仍保留 `deployedOn`，並透過 `deploymentEvidence: "audit-history"` 來標示其含義。

當啟動證據遺失或安裝內容可能已變更時，請在堆疊的「部署狀態」列上使用 **檢查已安裝檔案（Inspect installed files）**，或在 CLI 中使用 `--inspect-installed`。這是一項可供檢視者使用的明確唯讀操作；它絕不會在狀態輪詢期間執行，也絕不會重新啟動應用程式。節點會將其讀取動作綁定至擁有者對程序、啟動時間與進入點的最新觀察結果，然後計算保留的封存檔與目前啟動程式（bootstrap）的雜湊值。控制器會將封存檔的 SHA-256 **與位元組數** 與每個相符的專案資訊清單進行比對。

檢查結果會區分保留的基礎發行版本與已安裝的修改內容。已變更的啟動程式或回報了不同框架建置的情況會標示為 **已修改（modified）**。重複使用的產物可能符合多個發行版本：所有候選版本都會保持可見並標記為模稜兩可（ambiguous）。相符的啟動程式僅屬於部分安裝檢查；其他檔案與已載入的記憶體尚未獲得證明。磁碟觀察絕不會建立啟動收據。遺失的封存檔、不支援的節點後端、無法取得的建置戳記、目錄（catalog）錯誤以及檢查期間的變更皆會保持明確標示，而不會變成錯誤的吻合。JSON 會新增獨立的 `installed` 集合而不改變 `runningRelease`；若有修改、歧義或不完整的檢查，同樣會以 `2` 結束。

檢查作業有其邊界限制：每個節點一次掃描、最多 32 個應用程式控制代碼（handle）、每次安裝最多八個封存檔、每個封存檔上限 512 MiB，以及每個節點最多 2 GiB 的封存檔輸入量。封存子程序具有 10 秒的期限與受限的輸出；節點的磁碟作業則有 45 秒的期限。單一堆疊最多以四個並行請求檢查 16 個節點，並回報任何因時間預算而被排除的節點。較大型的安裝或缺少來源的情況需要另行進行完整性調查。系統不會接受來自檢視者的任何檔案路徑、環境變數或封存內容。

中性的 **歷史紀錄：test（History: test）** 標籤代表一筆已記錄的部署。**Git：已記錄發布（Git: publication recorded）** 表示資訊清單記錄了正面的原始碼發布結果。**Git：未發布原始碼（Git: unpublished source）** 表示記錄了負面結果，包括明確指定為本機來源的情況。**Git：未驗證（Git: unverified）** 表示建置器無法確立發布狀態。這些標籤描述的是原始碼證據，而非在 localhost 上執行、產物存放區（artifact-store）上傳狀態，或 Git 伺服器目前的可用性。

新建置會查詢所宣告 origin 目前的分支與標籤。單靠快取的遠端參考（remote refs）無法確立發布狀態。較舊的資訊清單會保留其建置器所做的較弱遠端追蹤觀察；升級 Console 並不會強化或改寫這些收據。請重新建置以取得新的觀察結果。現有的 `requireOnRemote` 堆疊原則會繼續評估所記錄的結果，使升級不會在無聲無息中讓已釘選的發行版本或回滾（rollback）失效。

匯入的組態會保留其執行時期命名空間。部署狀態會將該命名空間聯結（join）至標準專案／堆疊並選取最新紀錄。互相衝突的紀錄或無效的時間戳記會保持明確的不確定狀態；無須額外註冊專案。

瀏覽器安全的 `@omnitron-dev/omnitron/release-reading` 進入點匯出了 `readReleaseDeploymentState`、`stackDeploymentHistory` 與 `readSourcePublication` 供其他用戶端使用。它會組合現有的堆疊與稽核 API，而不會佈建、啟動、停止或部署任何項目。

## 相依套件身分識別 {#dependency-identity}

若要進行本機 SDK 開發，請執行 `omnitron sdk init` 以安裝或升級受管理的 pnpm 勾點（hook）。相對路徑的 `file:` 與 `link:` 覆寫設定會在開發設定檔（development profile）中從取用者工作區（consumer workspace）解析，包括遞移相依套件（transitive dependencies）。對於已發布的套件請使用 `omnitron sdk registry`，對於已納入提交（committed）的封存檔則使用 `omnitron sdk vendored`。

本機套件組合（local bundle）會攜帶工作區套件與本機 `file:` 封存覆寫。它會向 pnpm 查詢有效的覆寫項目，驗證每個封存檔的套件名稱，並將其版本與 SHA-256 記錄於 `BUNDLE.json`。目標端會安裝完全相同的位元組。遺失封存檔或位於其來源工作區之外的封存檔會使建置失敗，而不會靜默改選已發布的套件。在套件組合完成前會再次驗證該複本；在封裝期間變更封存檔會導致建置失敗。封存內容、解析組態與鎖定檔案（lockfile）也會參與應用程式建置快取，包括同版本替換的情況。

直接相依套件與選用相依套件會使用與遞移取用者相同的覆寫設定。登錄檔（registry）版本覆寫也會保留。平台專屬的二進位檔會在目標端安裝；絕不會將 macOS 的 `node_modules` 目錄樹複製到 Linux。將相依套件發布至 npm 後，請更新其版本與鎖定檔案、移除其本機封存覆寫，並在部署前驗證乾淨安裝（clean install）。

### 從登錄檔驗證相依套件 {#promoting-a-dependency-from-npm}

對於協同發布的 Xec 或 Kysera 發行版本，請將每個確切版本與發布者儲存的 SHA-512 進行比對。已接受的上傳、發行標籤（distribution tag）與可下載的 tarball 可能會在不同時間點才變得可見。請從全新快取依套件名稱與確切版本進行下載，以使用與實際安裝相同的索引。如果在 npm 接受上傳後此讀取動作傳回 `ETARGET`，請保留原始收據並在登錄檔索引更新後重試讀取。

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

將已下載位元組的 SHA-512 同時與登錄檔完整性資訊以及準備收據進行比對（Omnitron 0.4.45 釘選了 Xec `0.13.11` 與 Kysera `0.10.8`）。一旦整批皆相符，請一併更新資訊清單與鎖定檔案。請將任何最小發布年齡（minimum-release-age）例外情況限縮至確切且已驗證的套件版本。使用相同的 Node 可執行檔、pnpm 版本與目標平台，從兩個獨立的乾淨簽出執行兩次建置。比對執行時期、應用程式封存檔與靜態資源，接著針對目標執行時期測試產出封存檔的准入（admission）。線上執行中的發行版本註冊紀錄會繼續參照其原始摘要值。

### 追蹤遠端傳輸 {#following-a-remote-transfer}

在專案工作區中開啟 **部署（Deployments）**，或執行 `omnitron --json stack progress <project> [stack]`。每次遠端堆疊啟動都會為跨節點的佈建與傳遞指派一個操作 ID。展開 **傳輸詳細資料（Transfer details）** 即可複製該 ID、時間戳記或所選發行版本。共用同一台主機與應用程式名稱的兩個堆疊會有各自獨立的觀察結果。每個堆疊、節點與應用程式的最新報告會保留在控制器記憶體中。較早版本的控制器可能會提供不具工作區身分的報告，Console 會將那些報告置於明確的控制項後方。請使用 **稽核（Audit）** 查看已記錄的啟動，並使用 **發行版本（Releases）** 查看程序所載入產物的證據。

## 驗證連結的原始碼簽出 {#validate-linked-source-checkouts}

開發中的應用程式可以共用同層級的 Omnitron 簽出目錄。發行版本建置器會以釘選提交的乾淨複製（clean clone）重現該相對目錄配置。應用程式工具組可透過僅限 Node 的 `@omnitron-dev/omnitron/source-layout` 進入點使用相同的驗證機制：

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

規劃器（planner）會拒絕多個外部來源根目錄、非工作區目標，以及逸出隔離建置目錄的配置。工具組也必須檢查已安裝的連結與套件資訊清單是否存在。已發布的相依套件不需要同層級簽出配置。切勿以允許的連結數量上限來取代這項驗證：新增框架模組並不會改變某個配置是否可重現。

## 驗證已部署的系統 {#verify-the-deployed-system}

證明（attestation）記錄了探針在具名堆疊上對發行版本量測到的結果。
僅僅建置成功並不能證明已部署的應用程式能正常運作。

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` 會將該發行版本自身的探針暫存至堆疊的節點上，並在其部署租約下執行。
探針實作由專案提供。
常駐程式會記錄執行結果以及探針來源的出處資訊。

若要改為提交先前已蒐集的結果：

```bash
omnitron release attest <release-id> --stack test --from result.json
```

請擇一使用輸入模式：`--on-node` 或 `--from`。常駐程式會依據部署歷史紀錄檢查證明的新鮮度。已記錄的探針失敗仍視為失敗；儲存該結果並不會使其變成通過的閘門（gate）。

## 在機器之間搬移發行版本 {#move-a-release-between-machines}

在常駐程式組態中設定 `releaseStore`，並將其憑證保存於保存庫（vault）中。傳輸指令會使用該產物存放區：

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

拉取（pull）操作會在將接收到的發行版本提供給本機使用前進行檢查。
`--root <dir>` 可變更本機的發行版本根目錄。當發現存放區損毀時，`push --repair` 會重寫物件；這是一項明確的修復操作。

### 建置節點上的私有 S3 {#private-s3-on-a-build-node}

單一 S3 儲存貯體（bucket）可同時服務位於不同機器上的建置器。當建置器可直接連線時，請使用其 HTTPS 端點。對於繫結至迴環介面（loopback）的 MinIO 服務，請為位於儲存主機上的建置器設定其本機端點；在其他建置器上，則在常駐程式組態中加入通往同一儲存貯體的 SSH 路由。Omnitron 會使用 Xec 為每次傳輸開啟私有轉送通訊端（socket）。CLI、建置工作與 Console 均共用同一套組態。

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

此 SSH 服務帳號僅需針對所宣告的數字形式迴環位址與連接埠進行本機轉送，請將其金鑰限制於該目標位址，並停用 Shell 工作階段、代理程式轉送（agent forwarding）、PTY 以及遠端轉送。加密的私鑰可在 `ssh.passphrase` 中指定保存庫項目名稱。在啟用路由之前，請透過節點註冊資訊或其他受信任管道驗證 SSH 伺服器指紋。S3 金鑰會獨立控制存取權限：請將寫入者的權限範圍限制在其所屬專案的物件內，並僅授予讀取者擷取已驗證發行版本所需的存取權限。

執行 `omnitron release preflight` 或開啟 **Releases → Build a release**，即可查看已設定的目標位置。此項檢查會讀取組態設定。請透過發佈一個已檢查的發行版本、在另一台主機上將其拉取下來，並比對索引的 SHA-256 來確認實際傳遞是否正常。若 SSH 路由關閉，傳輸將會中止。重複執行該操作會檢查 S3 索引。除非已設定好路由，否則不同機器上的迴環端點所指向的是各自的獨立服務。在引入選用的 SSH 組態或將格式 2（format 2）索引寫入共用儲存貯體之前，請先升級所有參與的用戶端。

對於共用存放區，請為每個專案的前綴（prefix）核發獨立的寫入者憑證，並為其取用者核發唯讀憑證。僅授予寫入者對其專案物件執行條件式 PUT 與 GET 的權限，並將管理員身分保留在儲存主機上。在指派工作設定檔之前，請先使用合成（synthetic）發行版本驗證存取權限：讀取者必須無法寫入、建置器必須無法寫入其他專案的前綴，且對已知索引進行匿名 GET 必須失敗。在每台參與主機完成拉取以及傳輸中斷後，請比對實際的索引摘要（digest）與封存檔位元組。

僅供轉送使用的 OpenSSH 帳號可設定 `AuthenticationMethods publickey`、`AllowTcpForwarding local`、`PermitOpen 127.0.0.1:<s3-port>` 與 `MaxSessions 0`。請為此帳號停用 Unix 通訊端轉送與反向轉送、代理程式轉送、X11 以及 PTY 配置。為每個節點核發獨立金鑰，並確保該帳號可讀取已授權的公鑰。確認生效的 `sshd -T -C` 原則，並實際測試一個允許的目標與一個遭拒絕的目標。將 SSH 憑證與 S3 憑證分別保存於各自節點的保存庫中。

請檢查 S3 伺服器的安全性支援狀態以及其對條件式寫入（conditional writes）的相容性。2025 年 9 月已封存的 MinIO Community 映像檔在供應商公告所述條件下會接受偽造的未簽章尾標（unsigned-trailer）寫入。隔離的儲存貯體與私有網路並不會驗證請求簽章。[MinIO 安全性公告](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## 保留可復原的產物 {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

若未加上 `--yes`，prune 只會回報將被移除的項目。透過 RPC（`OmnitronRelease.prune`）以及在 Console 的 **Releases → Prune** 中，執行刪除需要提供預覽時回傳的 64 字元十六進位 `review` 摘要（舊版的 `apply: true` 會遭到拒絕），且支援依專案限定範圍。實際執行的清理作業會保護最新部署紀錄與使用中堆疊選擇（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease`，以及工作程序或取用者證據）所指名的發行版本。若無法取得該歷史紀錄，或已記錄的發行版本沒有識別身分，正常的實際清理作業將會拒絕執行。此項保護機制並不證明目前執行中的處理程序身分；在刪除之前，請明確保留復原產物並調查任何帶外（out-of-band）部署。

保留產物僅是復原的其中一個環節；先前的應用程式仍必須與目前的結構描述（schema）相容。請參閱[正式環境整備度](../deployment/production-readiness.md)。

## 專案工具整合 {#project-tool-integration}

應用程式專屬的探針與帳號工具屬於應用程式儲存庫本身。Omnitron 則負責提供節點傳輸、部署協調以及容器位址。

容器環境會使用 `<PROJECT>_PG_CONTAINER`、`<PROJECT>_REDIS_CONTAINER` 與 `<PROJECT>_GATEWAY_CONTAINER`。命名空間源自已註冊的專案名稱，轉換為大寫並將標點符號替換為底線；其值則使用堆疊實際的容器前綴。因此，名為 `sample` 的專案即使其容器使用自訂前綴，仍會收到 `SAMPLE_PG_CONTAINER`。

此項契約讓私有應用程式得以維持作為整合測試平台的角色，而無需將其身分納入框架的一部分。

操作端的 TypeScript 工具可從 `@omnitron-dev/omnitron/operations` 匯入 `createDaemonClient`、`ExecutionService`、`RemoteDeployer`、`buildBundle`、`archiveBundle` 與 `StackInfrastructureManager`。這是伺服器／CLI 的進入點：請勿將其打包進瀏覽器套件中，並讓常駐程式將傳輸憑證保留於其保存庫內。一般的 CLI 與 Console 管線仍然是執行與追蹤部署的主要介面。

### 驗證部署收據 {#deployment-target}

Pipeline 在暫存建置後便可能顯示成功完成。若要判斷它是否也確實啟用了預期的應用程式，請分別檢查已儲存的目標與執行收據。`@omnitron-dev/omnitron/deployment-target` 中的輔助函式可回答三個問題。

| 問題 | 檢查項目 |
| --- | --- |
| 這是預期的路由嗎？ | `registeredDeploymentTarget` 會從單一無條件、無重試且無相依性的 Xec 步驟中讀取 `OMNITRON_DEPLOYMENT_TARGET`。該目標會繫結專案、堆疊、節點 ID、操作者提交、修訂版本與產物摘要。該節點必須與該步驟相符。 |
| 這是經過檢閱的請求嗎？ | `matchesDeploymentRequest` 會比對執行 ID 與 Pipeline ID、預期的定義修訂版本、目標以及選用的檢閱摘要。參數化執行不符合資格。 |
| 它是否回報了啟用狀態？ | `deploymentConfirmed` 要求該次執行與單一 Xec 步驟皆成功、結束代碼（exit code）為零，且最後一行 JSON 僅包含 `status: "confirmed"` 與相符的 `deployment`。 |

請對限定範圍探索的前兩項結果使用 `checkedDeploymentCatalog`。它會拒絕來自忽略該範圍之較舊控制器所回傳的無關資料列。已儲存的路由本身並不賦予任何授權。如需了解目前的處理程序狀態，請參閱[執行中的發行版本](#understand-what-is-built-and-what-is-running)。

## 指令參考 {#command-reference}

| 指令 | 用途 |
| --- | --- |
| `omnitron release build <project>` | 建置鎖定版本的專案與執行時期提交 |
| `omnitron release list` | 列出控制器產物與已記錄的部署歷史紀錄 |
| `omnitron release status <project>` | 觀察堆疊配置、處理程序狀態與獨立的部署歷史紀錄 |
| `omnitron release show <id>` | 檢視提交、閘門與產物 |
| `omnitron release attest <id>` | 為堆疊記錄探針結果 |
| `omnitron release push <id>` | 上傳至已設定的產物存放區 |
| `omnitron release pull <id>` | 擷取並驗證已儲存的發行版本 |
| `omnitron release prune` | 預覽或套用保留原則清理 |

在指令後方加上 `--help` 即可查看其完整的選項清單。

## 在不損害執行中版本的情況下準備 {#prepare-without-damaging-the-running-release}

遠端應用程式安裝會使用一個由套件版本和構件摘要識別的獨立目錄。重新安裝同一個套件版本不會清除目前正在執行的目錄。若傳輸、封存檔驗證或目標檢查失敗，現有的應用程式檔案會維持原狀。經過檢查的發行版本絕不會在抵達時才安裝套件。明確的舊版開發套件組合路徑具有獨立的安裝與引擎檢查；它不是被拒絕的已檢查發行版本的備援路徑。

安裝收據會記錄未更動的應用程式 SDK 與酬載、生產者與消費者身分、確切的執行目標以及實體擁有者繫結。即使 SDK 位元組相符，系統仍會拒絕重複使用其他擁有者的收據。準備階段不會評估應用程式模組。已安裝的項目必須先通過收據檢查，才能進行啟動引導內省或指令碼執行；遺失或遭修改的收據無法在無聲無息中將其轉變為開發應用程式。

對於每個節點，所有選定的構件都必須成功安裝與遷移，才能發佈新的開機定義。如果有任何一個準備動作失敗，該節點上的任何候選項目都不會被啟用。先前成功的遷移可能已經提交：這並非跨應用程式資料庫的交易。請使用向後相容的結構描述變更以及經過驗證的資料庫備份。

發佈程序會保留選定部署以外的應用程式定義、更新明確主機升級合約的發行路徑並保留其掛鉤，同時透過不可分割的檔案取代寫入私有開機檔案。節點上的私有註冊快照支援在發佈或註冊失敗後還原先前的設定。多檔案發佈可能會被中斷；主機升級預檢會拒絕不一致的設定。設定還原本質上並不證明執行中的處理程序已回滾；請檢查應用程式的健康狀況與部署結果。

### 領先執行中簽出版本進行建置 {#published-source}

假設一個乾淨的已註冊簽出需要停留在修訂版 A，而其已發佈分支已準備好進入修訂版 B。針對單次 `xec update stack-auto` 操作，請在獨立的私有原則中於 `builder` 下放入一個 `publishedSource` 物件。它確切接受三個欄位。

| 欄位 | 必要證據 |
| --- | --- |
| `localCommit` | A 的完整 SHA。簽出分支、其本機分支參照與 HEAD 必須一致。 |
| `commit` | B 的完整 SHA，為衍生自 A 的不同提交。本機遠端追蹤參照與遠端通告的分支都必須指向 B。 |
| `remoteSha256` | 經核准擷取 URL 的小寫 SHA-256，不含結尾換行符號。遠端必須只有一個擷取 URL 與一個相同的推送 URL。 |

簽發端會從經過驗證的追蹤參照建置乾淨的快照，同時將已註冊的簽出及其相依套件保留在原位。在派送前若任一修訂版或遠端有所變更，皆會封鎖此次更新。在審查、準備、啟用以及遺失回覆後的對帳期間，請保持相同的原則。事後的分支變更無法告訴您已派送的操作是否曾執行。在做出下一個決定前，請先檢查其收據。

此模式不支援 `--watch`。若要跟隨本機分支，請省略 `publishedSource`。針對後端交接，請另外驗證任何[歷史掛載收據](./backend-handoff.md#historical-mounts)。

### 選擇性測試、簽發端建置與離線套件組合 {#selective-tests-and-issuer-builds}

- **選擇性測試預覽與執行：** 在開始建置前，預覽某個釘選修訂版將會執行的測試閘門：`omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`（傳入回傳的 `--test-scope <digest>` 可將建置繫結至該確切選取範圍；請注意，缺乏 `--test-base` 歷史記錄的淺層複製無法證明受影響集合）。實作選擇性閘門的專案會公開 `scripts/gates.mjs --only=...`。匯入生產者構件的堆疊也可以在 `StackReleaseRequirements` 中強制執行 `release.requiredProducerGates`。
- **簽發端建置與離線登錄檔套件組合：** 使用 `omnitron release build ... --issuer <node-id> --run-id <uuid>` 將發行建置委派給已註冊的簽發端節點（或使用 `omnitron release plan-build ... --capture-for --workflow --issuer ...` 檢查建置計畫）。對於無法存取即時套件登錄檔的 Linux x64 簽發端建置，請透過 `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` 提供經過驗證的離線鏡像。
- **離線 Web 子樹與原生 `sourceStamp` 驗證：** `inspectReleaseArtifact` 會同時驗證靜態 Web 建置的 `subtree: { directory, manifestSha256, artifactSha256 }`，以及原生構件的 `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`（`outputsSha256`）。
- **納入專案管理的 SDK 採用與回滾準備：** 使用 `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` 將乾淨的 Omnitron 修訂版納入專案管理，並透過 `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` 採用它。在將消費者堆疊切換至新的登錄檔 SDK 版本之前，請使用 `omnitron sdk registry --prepare <candidate> --previous <checkout> --check` 準備其回滾快照。

### 不可變靜態資產集區 {#immutable-static-asset-pools}

為了避免使用者在跨前端部署期間保持分頁開啟時發生 `ChunkLoadError`，請將先前的雜湊資產保留在主機位於 `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` 的不可變資產集區中：

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

每個請求都會宣告 `(project, stack, app)` 擁有者以及完整目錄的 SHA-256 資訊清單。發佈程序會拒絕位元組不同但 URL 衝突的項目、記錄用於當機復原的持久性待處理資訊清單，並針對不存在的資產傳回帶有 `Cache-Control: no-store` 的真正 `404` 回應（絕不會回傳 SPA HTML 備援頁面）。伺服器端部署指令碼可使用來自 `@omnitron-dev/omnitron/operations` 的 `RemoteDeployer.carryPreviousBuildForward`（限定擁有者範圍）、`immutableAssetsRoot(owner)`、`publishLocalAssets` 與 `verifyLocalAssets`（`LocalAssetProof`）。

### 在舊站台持續服務流量的同時預備閘道器 {#prepare-gateway}

對於直接閘道器，請在**第一次** Files 傳遞期間請求預備。從已建置且具備已審查應用程式原則的控制器簽出環境出發，先停在準備階段以在切換前檢查結果。

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

準備階段會在原始站台維持上線的同時驗證候選目錄樹。既有的準備狀態會保留其原始輸入。在啟用時，`preserve` 轉換會檢查執行中的基礎設施以及已審查的來源與目標目錄樹。退回操作也會檢查所選的世代。

如果發行版本變更了一個現有的 OpenResty 模組，雙方節點都必須支援 `--stage-gateway-lua`。請在首次準備時將它與 `--stage-direct-gateway` 一併包含。在已掛載的目錄樹中，僅允許變更一個權限模式為 `0644` 的一般 `lua/<name>.lua` 檔案。該目錄必須在同一個閘道器容器中保持唯讀掛載。

在保留停止期間，接收端會驗證已掛載的位元組、測試設定，並在驗證通過後允許一次重新載入。它必須在同一個 master 下觀察到穩定的替換背景工作處理程序。閘道器維護隔離會在 deploy 與 notice 鍵值上使用 Redis Lua 比較並交換，且主機升級與應用程式推出都會在單一閘道器世代與探測權杖下驗證 `/` 與 `/api/main/health`（要求 JSON `status: "online"` 並拒絕 SPA HTML 備援頁面）。應用程式推出派送使用 `OmnitronProject.dispatchReviewedRelease`（繫結單次使用的控制器嘗試計數器，使中斷的派送能安全恢復一次，要求至少間隔 5 秒的 3 次全新健康觀察，並驗證 `builder.sdk` 與背景工作集區控制代碼）；無人值守的 Linux 部署也可透過 `pnpm exec xec update deploy <policy>` 驅動。如果遺失回覆或背景工作處理程序發生偏移，請保留兩個建置、停止記錄與接收端日誌。在進行任何其他動作前先對帳該操作，切勿重複執行重新載入。

如果直接閘道器上傳在發佈前遭到拒絕，接收端 CLI 會以 `GATEWAY_UPLOAD_REFUSED` 結束並保留接收端日誌，不會修改即時選取器或執行中的應用程式。控制器與接收端 CLI 都可以審查單次僅限靜態檔案的重試：

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

在審查與重試時請省略 `--stage-direct-gateway` 與 `--stage-gateway-lua`；Xec 會從準備日誌中復原原始的預備輸入。審查程序會驗證原始請求、接收端上兩個已安裝的應用程式目錄樹、即時選取器以及拒絕證據（通訊協定 1 會檢查單一未動過且符合封存檔大小與 SHA-256 的被拒上傳；通訊協定 2 會驗證具型別的拒絕封條）。重試只會預備靜態目錄樹，不會重新安裝應用程式、切換選取器或重新載入閘道器。

對於保留容器的本機工作目錄樹堆疊，請參閱 [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway)，以針對 Git 提交與即時掛載檔案審查及證明單一本地 `lua/*.lua` 變更。在沒有作用中基礎設施監視器的已停用本機堆疊上冷開機後，請先使用 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` 審查保留的容器（這會標記 `coldGateway: true` 並需要明確的 `--review <digest>` 來記錄 `retainedGatewaySha256`），接著執行 `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`。確認冷閘道器會讓應用程式維持停止狀態（`savedStart: null`、`launch: "separate-review-required"`），且不會授權啟動、SDK 更新、備份或資料庫遷移。

`omnitron fleet publish-assets` 會獨立保留不可變的公開資產。請選擇一個節點 ID 或 `--local`，並透過 `--request` 提供擁有者與釘選的來源清冊。收據會回報新增與重複使用的檔案。這能讓舊的雜湊區塊在切換期間持續供瀏覽器存取。

部署通訊協定會使用以已註冊服務帳戶執行的隱藏接收端命令，並在發佈前搭配私有 `0600` 封存檔描述元（`O_CREAT|O_EXCL|O_NOFOLLOW`，上限 512 MiB）與描述元身分檢查：`omnitron fleet verify-published` 會驗證兩個已安裝的應用程式目錄樹與擁有者證據、`omnitron fleet probe-static` 會檢查服務帳戶與私有鎖定目錄、`omnitron fleet receive-static` 會透過 stdin 串流傳輸並驗證封存檔、`omnitron fleet review-static` 會以唯讀方式檢查拒絕證據、`omnitron fleet select-static` 會檢查或切換直接選取器，而 `omnitron fleet gateway-operation` 則負責處理經核准的發佈。請執行經過審查的部署工作流程，不要手動呼叫這些背景工作命令。請參閱[主機升級指南](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/HOST-UPGRADES.md)。

針對需要預備相容的同 SDK 退回發行版本（`xec recovery-handlers`）、驗證歷史登錄檔遷移程式（`reviewRegistryCliRelease`）以及協調已註冊 PostgreSQL 資料擁有者（`xec migrate-release`）的加法型 PostgreSQL 遷移，請參閱[經審查的加法型 PostgreSQL 遷移](./migrations.md#reviewed-additive-postgres-migrations)。

### 驗證下一次背景服務啟動 {#verify-daemon-startup}

在進行受控背景服務升級前，Omnitron 會將服務清冊與全新背景服務從磁碟載入的設定進行比對。若缺少應用程式或存在過時的發行路徑，預檢會在停止背景服務前即失敗。分支背景服務的實際 Node 執行檔會被擷取並重複用於受控重新啟動，而不會變更主機的全域 Node 連結。Systemd 升級會保留所擷取單元的執行時期繫結。還原後必須通過應用程式專屬的健康檢查。

沒有執行時期的新節點會預設使用 Node 22.23.4。既有的執行時期不會因部署而遭到全域替換。在升級同時執行其他軟體的主機時，請檢查應用程式引擎相容性，並使用明確限定範圍的執行時期或監督程式設定。
