---
id: "zh-tw/omnitron/releases"
slug: "/zh-tw/docs/omnitron/releases"
title: "發行版本與驗證"
description: "從釘選的專案與執行時期提交建置、驗證成品、在堆疊上進行認證，並保留復原路徑。"
locale: "zh-tw"
canonicalId: "omnitron/releases"
canonicalSha256: "d2c0f743769c5519"
---

# 發行版本與驗證 {#releases-and-verification}

`omnitron release` 將建置成品與部署成品分離。發行版本會記錄建置其應用程式時所使用的**專案提交（project commit）**與 **Omnitron 提交（Omnitron commit）**。建置作業會在乾淨的複製環境中執行，並儲存其閘門（gates）、成品與資訊清單。

## 本機 SDK 開發與登錄檔部署 {#local-sdk-development-and-registry-deployments}

為你的工作區[設定登錄檔](../getting-started/package-registry.md#project)，並為建置執行器提供獨立的讀取權限。在建立發行版本之前，請先驗證釘選的版本是否皆可使用。

將確切的平台版本提交至你的 pnpm catalog 以及產生的登錄檔鎖定檔案中。若有本機框架簽出版本，`omnitron sdk init` 會為取用端儲存庫準備一個小型的 pnpm hook。請提交該 hook 及其更新後的鎖定檔案。在切換已安裝的相依性之前，請先停止工作樹（working-tree）中的應用程式。在取用端工作區中執行：

```sh
omnitron sdk dev /work/framework --stack dev
```

此指令會建置所選取的套件，並跨工作區匯入端驗證其實體解析結果。位於 `.omnitron/dev-sdk` 底下的私有設定檔會為一般安裝、測試指令與 IDE 提供本機覆寫設定及 pnpm 鎖定資訊。編輯平台程式碼時，請保持此指令持續執行。它會監看原始碼變更、等待建置成功，接著重新整理具名本機堆疊中已啟用監看原則的受影響線上應用程式。Vite 前端可透過其正常的 HMR 路徑提供所選套件的建置模組。省略 `--stack` 可自行控制應用程式重新載入。使用 `--no-watch` 可單獨安裝設定檔，並可使用 `omnitron sdk dev --stack dev` 恢復執行。已儲存的選取項目會持續保留，但監看器屬於前景程序：當該指令結束時，監看器也會隨之停止。

變更選取項目時，會先將目前的相依性安裝狀態與建置輸出保留在 `OMNITRON_DEV_CACHE` 中。此復原複本與應用程式資料庫備份分開存放：它讓 `sdk recover` 能夠直接還原完全相同的先前 SDK 位元組，無須重新建置或再次解析相依性。請將快取放置於空間足以容納所回報保留位元組數的開發磁碟區上。當選取項目已處於啟用狀態時，明確的單次重建或經過審核的啟動也會保留復原複本。命中 Turbo 快取時仍可能會替換輸出目錄中的檔案。

從 Omnitron 0.4.13 開始，每一行 SDK 進度訊息都會標示下一個階段，並顯示已完成階段的持續時間與總經過時間。盤點（Inventory）會量測所選取的檔案；保留（Retention）會複製這些檔案並檢查複本；驗證（Verification）則會重新檢查原始檔案並儲存復原證明。所回報的 MiB 數量涵蓋相依性與產生的輸出檔案。

檔案讀取、輸入檢查、收據雜湊、封存檔驗證與獨立複製作業皆以受限並行方式執行（跨共用通道並行複製同層級目錄樹、針對非簡易目錄樹使用可取消的工作執行緒進行雜湊計算，以及在驗證已安裝的框架封存檔期間共用檔案描述元配額）。在 `retain` 期間每 2 秒最多回報一次進度列，並在 `verify` 時回報一次，內容包含已完成的一般檔案數、符號連結數與邏輯 MiB（涵蓋包括已捨棄快取候選項目與複製檔案在內的邏輯位元組，而非實體磁碟使用量）。該證明會以決定性順序記錄內容、權限模式與符號連結。若複製失敗，所有作用中的寫入器都會完成工作後才移除私有暫存目錄。復原作業會拒絕無法確立所有權的外部編輯或中斷寫入。在進行復原之前請先停止原始碼取用端；逾時並不足以證明舊的寫入器已經停止。

針對刻意停止的工作樹堆疊，請先確認其上次停止時有保留基礎設施。針對該停止狀態取得新的啟動審核，然後將其摘要（digest）提供給 SDK 監看器：

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

監看器會建置 SDK 並為該次停止請求一次啟動。首批確認的應用程式世代（generations）會建立 SDK 收據。若回覆遺失，請在重試前先檢查回報的狀態。自行管理 HMR（`watch: false`）的應用程式會分開回報。加上 `--no-watch` 可進行單次經審核的啟動。

`omnitron --json sdk status` 會回報目前的來源與已驗證的匯入數量。加上 `--stack dev` 可比對現有收據與擁有者目前的世代，包括透過經審核的本機執行時期準備期間所記錄之唯讀 `registrySdk` 基準線驗證的已接受 `local-sync` 執行時期更新鏈（該基準線會將連結的 `registeredPath` 邊界解析為其實體 `root`，且絕不會變更安裝收據或授權 SDK 選取／復原）。
在停止使用開發版 SDK 的應用程式後，請選擇符合專案鎖定檔案中發行方式的指令。

| 專案發行方式 | 從開發模式返回 | 驗證方式 |
| --- | --- | --- |
| npm 套件 | `omnitron sdk registry` | 已安裝的版本與 SHA-512 符合凍結的登錄檔鎖定檔案。 |
| 已提交的 SDK 封存檔 | `omnitron sdk vendored` | 封存檔 Git blob、鎖定檔案雜湊、已安裝的套件檔案與遞移框架相依性皆相符。 |

在根套件資訊清單中將 `omnitron.release.frameworkInput` 設為 `"registry"` 或 `"vendored"`，即可規定發行建置必須使用該輸入來源。若為 vendored 發行版本，請透過 `--omni-commit` 提供完整的框架修訂版本，並提供用於重現的來源儲存庫。建置器會在安裝專案前檢查封存檔。若發行方式切換過程遭到中斷，請使用 `omnitron sdk recover`。

## 重建成品 {#rebuilding-an-artifact}

指定目標的建置會解析與背景常駐程式相同的堆疊名稱。它會先從乾淨簽出環境中的已註冊目錄讀取 `omnitron.stacks.json`，接著套用 ecosystem 檔案中的宣告，並在名稱衝突時以 ecosystem 檔案中的宣告為優先。成品選取、資料庫遷移程式與閘道靜態資源皆使用該解析後的對映表。無效的堆疊檔案會導致建置中止。

請註冊包含 ecosystem 設定的目錄。建置器會在選取的提交點複製整個儲存庫，並從其已註冊路徑讀取此設定。從該處開始，它會向上尋找直到儲存庫根目錄為止最接近的已提交 `pnpm-lock.yaml`。該鎖定檔案所在的目錄負責管理相依性安裝、工作區建置與閘門。巢狀結構的設定可共用 monorepo 的鎖定檔案。資訊清單會在 `project.directory` 中記錄其相對路徑。

請在每個啟動（bootstrap）應用程式中將 `@omnitron-dev/titan` 宣告為執行時期相依性。在封裝期間，建置器會在已安裝的應用程式圖（application graph）內解析其公開進入點。若 Titan 相依性僅由父層工作區提供，在寫入封存檔前就會無法通過此檢查。

請使用已簽入的鎖定檔案及其釘選的套件管理器，從乾淨的專案與框架提交進行建置。乾淨框架套件中的建置時間戳記為提交時間；發行版本記錄則會記載建置實際執行的時間。不含 Git 中繼資料的原始碼匯出可透過 `SOURCE_DATE_EPOCH`（以整數 Unix 秒為單位）提供建置時間戳記。CI 會比較兩個獨立編譯與封裝的封存檔之 SHA-256，並驗證變更檔案內容或可執行權限確實會改變雜湊值。

相同的封存檔雜湊值僅代表所交付的位元組相同，本身並不足以識別正在執行的程序，也無法證明為 macOS 建置的原生相依性能在 Linux 上執行。檢查堆疊時，請搭配啟動收據與目的地的執行時期進行確認。

### 選擇建置儲存空間 {#choose-build-storage}

原生建置器、發行版本目錄、成品檢查與清除作業皆使用相同的 `OMNITRON_RELEASES_DIR`。若未設定，發行版本會存放在 `$OMNITRON_HOME/releases`（預設為 `~/.omnitron/releases`）。請在控制器與 CLI 的環境中同時設定此變數，以將原始碼簽出、已安裝的建置相依性、日誌與成品存放在專屬磁碟上。

請先在已掛載的建置磁碟上建立目錄。例如：

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

發行版本目錄必須是絕對路徑且已事先存在。若磁碟無法使用，操作將會失敗；Omnitron 不會建立替代掛載路徑，也不會退回使用系統磁碟。暫存建置輸出會使用作業系統暫存根目錄（macOS/Linux 為 `TMPDIR`，Windows 為 `TEMP`/`TMP`）底下的唯一私有目錄。每個子程序都會接收該私有目錄；正常完成、失敗與取消作業皆會將其移除。建置程序異常終止可能會留下暫存資料。當測試會建立 Unix socket 時，請讓暫存根目錄路徑保持簡短。`--keep-source` 會保留原始碼簽出，但不會保留暫存檔案。

儲存空間的選擇屬於主機層級的設定，單次建置的環境變數覆寫無法變更這些路徑。變更目錄並不會遷移現有的發行版本目錄：請妥善保留其成品與註冊資訊，並在有任何搬遷作業時與執行中的建置及部署作業協調。執行中的控制器必須透過其正常的經審核啟用流程接收相同的設定。

### 驗證獨立的工作複本 {#qualify-a-separate-working-copy}

請使用專案釘選的 Node 目標版本與 pnpm 版本，在每個簽出目錄中安裝相依性。請維持 `verifyDepsBeforeRun: error`。將 `node_modules` 整個符號連結至另一個簽出目錄會同時重複使用該簽出目錄的工作區狀態與連結；即使鎖定檔案相符，也不代表它就是目前簽出目錄的安裝結果。請改為共用套件管理器的[內容可定址儲存區](https://pnpm.io/symlinked-node-modules-structure)。在全新的簽出目錄中，照常執行專案所宣告的檢查：

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

當儲存區已包含所有必要套件時，可使用 `--offline` 進行安裝。缺少套件將導致先決條件檢查失敗。請保持鎖定檔案、封存檔完整性檢查以及允許的建置指令碼完整無缺。直接執行底層的測試二進位檔有助於診斷失敗原因，但並不能證明正常的套件管理器進入點已通過驗證。原生相依性必須符合所選取的 Node、作業系統與架構。

工作複本的檢查僅涵蓋該次執行期間存在的檔案。若要建立發行版本，請提交預期的原始碼並使用現有的建置器。它會建立全新的複製環境、從凍結的鎖定檔案進行安裝，並記錄所宣告的閘門與成品。針對 vendored 框架封存檔，請提供其完整的原始碼修訂版本及包含該修訂版本的本機儲存庫；建置器會重現並驗證其位元組。重現作業會在停用 Turbo 快取讀取的情況下，執行框架所宣告的 `pnpm run build`（包含任何輔助產生／宣告步驟），而不會以部分任務清單替代。在執行應用程式安裝或閘門之前，重現結果必須與每個已提交封存檔的 SHA-512 相符。
本機 Git 儲存庫是受支援的來源，無須先推送至遠端。

目前的 SDK 套件建置會從工作區鎖定檔案解析編譯器。對於歷史版本的 SDK，請將該修訂版本所需的建置工具保留在隔離建置器的 `PATH` 中。若其建置指令碼會呼叫 `npx`，請包含與所釘選 Node.js 發行版本隨附的 npm CLI。在驗證完整發行版本之前，請先在相同的映像檔中、以相同的 `PATH` 與網路原則執行該套件所宣告的建置。完整建置的收據將會識別產生的成品。

使用隔離的控制器目錄可將驗證註冊資訊與輸出隔絕於執行中控制器的登錄檔之外。請為該次嘗試建立一個全新的目錄、保持其背景常駐程式處於停止狀態，並對兩個指令使用相同的目錄：

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

請註冊包含 `omnitron.config.ts` 的目錄，該檔案可巢狀放置於 monorepo 中。請透過工作區 `package.json` 中的 `omnitron.release.gates` 或其現有的 `scripts/gates.mjs`（必須為釘選提交中的一般 Git blob）來宣告閘門，切勿同時使用兩者。選用的 `omnitron.release.gateTimeoutMinutes` 會將已宣告的 `omnitron.release.gates` 名稱對應至整數分鐘的截止期限（`1..1440`，預設為 `120` 分鐘，記錄於每個 `GateOutcome.timeoutMs` 中）。建置器會在安裝之後以及**每一個**閘門指令碼執行之前，比對釘選的 Git 提交來驗證 `package.json` 中的閘門名稱、逾時設定與指令碼內容（以及 `scripts/gates.mjs` 是否存在與其類型），藉此確保生命週期 hook 無法在簽出後竄改閘門原則。若兩者皆未設定，資訊清單會記錄 `not-run`；成品本身並不能作為測試通過的證據。
`OMNITRON_HOME` 僅隔離控制器狀態，並不隔離測試資料庫、應用程式連接埠或外部服務。請為專案的檢查另外設定這些項目。

### 保留套件管理員的解析語意 {#keep-package-manager-resolution-semantics}

經過檢查的發行版本會保留從其凍結鎖定檔案安裝的正式環境相依性圖譜。建置重用會對有效的 pnpm 覆寫規則、其順序以及本機覆寫封存檔內容進行雜湊運算。因此，限定版本的檔案、別名、特定父套件選擇器以及相依性移除都會參與相同的建置身分識別，而不會轉換為其他套件管理員的規則。變更同一路徑下的封存檔位元組會使重用失效；而在另一個暫存路徑下進行相同的簽出則不會。本機覆寫封存檔必須保留在選定的工作區內，並維持其經過驗證的位元組內容。

可透過 npm 安裝的原始碼套件組合是另一種輸出形式，其支援的覆寫格式較為受限。特別是，pnpm 的 `parent>child` 僅針對直接子套件，而 npm 的巢狀覆寫還會影響更深層的後代套件。Omnitron 會拒絕執行不支援的轉換，而不會擴大其影響範圍。限定版本的本機封存檔同樣需要經過檢查的發行版本路徑：

```bash
omnitron release build <project>
```

這會為選定的目標封裝經過驗證的已安裝圖譜，而不會放寬原始碼、鎖定檔案、封存檔或執行時期的准入檢查。請參閱原生的[pnpm 覆寫語意](https://pnpm.io/settings/dependency-resolution#overrides)與[npm 套件組合覆寫語意](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)。

### 將儲存庫身分與憑證分開保存 {#keep-repository-identity-separate-from-credentials}

儲存庫位址會成為 CLI、Console 與匯出資訊清單中的公開建置來源紀錄。請使用 Git 憑證輔助工具或 SSH 代理程式進行驗證。發行版本建置會在複製或記錄位址之前，拒絕包含 HTTP 使用者資訊、密碼、查詢參數或片段的遠端 URL。一般的 SSH 使用者名稱與本機儲存庫路徑仍受支援。

既有的不安全或格式錯誤的資訊清單會被回報為**無效的資訊清單**，並附上安全的拒絕原因；它不會被視為未完成的建置。目錄會保留不公開其原始中繼資料，包括內嵌的產出端資訊清單。准入檢查會驗證相同的身分識別，而不會變更其釘選的位元組。請還原經過驗證的原始資訊清單，或使用不含憑證的遠端位址建立新的發行版本；編輯選定的資訊清單會使其摘要失效。

### 獨立的專案操作 {#independent-project-operations}

專案團隊可以透過 CLI 或 Console 中的**發行版本 → 建置**提交控制器建置。兩者都會提交至相同的 Netron 服務。傳回的工作 ID 可在不同用戶端之間識別該作業。關閉用戶端後，工作仍會留在控制器的監督之下。

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

執行 `omnitron --json release preflight` 以檢查已安裝的工具、建置插槽與發佈支援。Console 的建置對話方塊會讀取相同的功能資訊，並相容於僅有單一獨占建置器的舊版控制器。不同專案可以同時進行建置。重複的提交會遭到拒絕並傳回現有的工作 ID；請使用該 ID 追蹤或取消該工作。控制器預設最多同時啟動兩個建置，在單核 CPU 建置器上則為一個。請在執行個體組態中設定 `releaseBuildConcurrency`，以配合 CPU、記憶體、磁碟與測試服務的容量。後續的專案會依提交順序排隊等候。取消排隊中的工作會在安裝或執行前將其移除。每個執行中的工作都有專屬的原始碼目錄、日誌、程序群組與取消訊號。

排隊中與執行中的工作會顯示在專案的**發行版本**檢視中。全域工作區則會顯示跨專案的進行中工作。操作員可以取消工作；檢視者可以查看其進度。環境變數覆寫需要管理員權限。工作歷程記錄會保留環境變數名稱並省略其值。控制器重新啟動後，最終資訊清單會還原執行結果。未完成的工作會被標記為已中斷並可供檢視；請透過新的提交來重試該工作。

#### 部署通過驗證的發行版本 {#deploy-a-qualified-release}

請在符合執行目標（包括 Node 執行檔、ABI 與 libc）的機器上進行建置。前景 `release build` 進入點支援沒有運作中控制器的隔離 CI 建置器。已設定的共用 S3 相容發行版本存放區可在建置器與控制器之間傳遞通過驗證的發行版本。索引會在所有位元組都送達後發佈。目前的寫入端會依 SHA-256 位址定位每個承載，並使用條件式 S3 PUT 提交格式 2 索引。在相同 ID 下擁有不同建置的並行發佈端無法覆寫勝出的承載。相同建置的並行量測結果會與目前的索引合併。讀取端在安裝發行版本前會先驗證每個承載與資訊清單。

在啟用格式 2 寫入之前，請先升級向共用存放區發佈或從中提取的控制器。目前的讀取端也接受格式 1。未變更的舊版索引會維持在格式 1。更新其內容或發出修復命令會發佈經過驗證的格式 2 快照。已安裝的應用程式會使用其本機選定的版本。S3 端點必須支援條件式 PUT 與強式 ETag（strong ETag）。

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

當控制器公告已設定的目的地時，**發行版本 → 建置發行版本**會提供**將已驗證的建置發佈至共用存放區**選項。兩個用戶端都會提交相同的工作。發佈作業會在所有關卡通過且請求的成品建置完成後開始。最終收據會包含索引的 SHA-256。如果控制器遺失了回應，請檢查該工作並使用 `release push <id>` 核對已完成的建置。隔離的建置器仍可執行前景建置，並從已設定的機器使用 `release push` 發佈其經過檢查的目錄。

**發行版本 → 部署**與堆疊的發行版本對話方塊皆接受目錄選取或確切的發行版本 ID。初始檢查為唯讀作業。**擷取並驗證**會將遺失的發行版本傳輸至控制器目錄，並重新執行目標准入檢查。準備作業也會為本機堆疊暫存已安裝的封存檔。在不同堆疊上請求相同遺失發行版本的操作員會共用下載內容。未完成的本機目錄會保持原樣以供調查。明確執行的 `stack start --release` 可以自行從已設定的存放區擷取。自動恢復則會使用已安裝的選定版本。

在啟動期間，互動式 CLI 與 Console 會顯示選定專案、堆疊與發行版本的節點和應用程式動態觀測狀態。在執行繼續進行時，對話方塊即可開啟該堆疊。傳輸完成或進度摘要無法使用並不代表啟動已定案。部署完成後，請檢查啟動收據與應用程式就緒狀態。復原作業會透過相同的准入與啟動操作來使用前一個通過驗證的發行版本。當遷移變更了持續性資料時，請檢查資料庫相容性並保留堆疊專屬的復原點。

建置插槽與部署租約保護不同的資源。在不重疊的節點上，各專案會獨立部署。不可變部署在共用節點上最多會等待五分鐘，以等候已識別的寫入端完成作業。可在堆疊宣告中將 `settings.deploymentLeaseWaitSeconds` 設定為 0 至 1800。設為零會在發生爭用時立即回報。`stack progress` 與 Console 部署檢視會顯示被佔用的節點以及持有該節點的堆疊。在等待期間，已取得的其他節點會被釋放。在爭用之後進行首次變更前，會先執行一次新的准入檢查。未解決的遠端命令需要進行檢查。所有目標節點都必須可連線，才能為不可變部署取得其租約。

控制平面設計說明了共用主機的所有權邊界與失敗情境。[多專案部署稽核與設計](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### 檢查遷移來源資訊 {#inspect-migration-provenance}

應用程式成品會在 `artifacts[].packageSource` 中記錄其所屬的 Git 套件。`migrations` 對應表會識別受追蹤的遷移檔案；`migrationPrograms` 則會識別明確宣告的進入點模組，包括檔名中未包含 `migrations` 的登錄檔。

每個已宣告的項目都會記錄原始碼路徑、Git blob 與 SHA-256，以及來自實際封裝閉包的編譯後路徑與 SHA-256。建置器會使用與部署相同的資料庫所有權與堆疊覆寫設定。搭配 `--for <stack>` 時，它會記錄該堆疊的宣告；未指定堆疊時，它會合併已設定的堆疊並拒絕衝突的繫結。它會驗證實體檔案與已提交的原始碼位元組，而不會評估應用程式或遷移程式碼。

程式來源資訊並不能證明資料庫中已執行了哪些遷移，也不會盤點每一個匯入的原始碼檔案。新增遷移時，登錄檔可能會隨之變更；其指紋與不可變的遷移檔案對應表是分開記錄的。共用的 Kysera 執行器仍負責將已套用的遷移主體與資料庫歷程記錄進行比對。匯入的應用程式會保留產出端的紀錄。舊版成品中缺少紀錄代表**未知**，而空的遷移檔案對應表並不能證明沒有遷移程式存在。

### 在不執行的情況下檢查封存檔 {#inspect-an-archive-without-running-it}

當工具需要離線檢查已編譯的模組、原生二進位檔案或靜態資產時，請使用公開的 `@omnitron-dev/omnitron/release-archive` 進入點：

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

請獨立於受檢存放區之外，從經過審查的發行版本選取項目取得 `trustedManifestSha256`。結果會包含取用端成品、其原始產出端與目標、已驗證的閉包，以及每個請求檔案的大小與 SHA-256。預設存放區可使用 `releasesRoot` 覆寫。

檢查作業會重複使用發行版本載入、受限解壓縮與完整閉包驗證機制。它接受與檢查機器不同的目標平台，且永遠不會匯入應用程式程式碼、啟動擁有者程序或記錄安裝。請求的檔案必須是實體的一般成員檔案。雜湊運算採用串流處理；啟用 `includeContents` 時，每個檔案上限為 4 MiB，每次請求總計上限為 16 MiB。除了啟動進入點之外，最多可請求 64 個檔案。無論成功或失敗，私有的暫存複本都會被移除。現有全樹驗證器的資源限制依然適用。

這僅能證明封存檔相對於受信任資訊清單的完整性，並不代表具備部署權限、已通過發行版本關卡、驗證應用程式行為或確保遷移安全性。沒有記錄已編譯啟動項、閉包或目標的舊版封存檔將遭到拒絕。共用載入器會驗證選定發行版本中的所有封存檔，因此若缺少或損毀任何同級成品，檢查作業也會遭到拒絕。

### 符合執行目標 {#match-the-execution-target}

經過檢查的應用程式封存檔包含其編譯後的程式碼、正式環境相依套件、已安裝的選用套件以及已解析的同儕套件。請使用目標作業系統、架構、Node 二進位檔與 libc 來建置它。`omnitron release show <release>` 與 **Releases → Built with** 會顯示該目標。較舊的資訊清單則會顯示 *Target not recorded*。JSON 輸出同時也會包含 Node 執行檔的摘要。

應用程式擁有其完整的 SDK 與啟動配接器。本機與遠端安裝會保留相同的封存相依性圖譜：套件位元組、同儕套件、選用相依套件與模組識別皆維持建置時所准入的內容。獨立更新的擁有者負責提供程序監督與確切的 Node 執行檔；它不會替換應用程式的 Titan 或 Omnitron 套件。應用程式 SDK 提交與擁有者提交是彼此獨立的識別，兩者可以不同。

兩種路徑皆使用相同的有限封存檔解壓縮與閉包驗證機制。在執行之前，系統會驗證封存檔摘要與大小、編譯後的啟動進入點、私人套件圖譜、完整承載資料、目標環境以及允許的 Node 選項。已檢查的傳遞會在離線狀態下執行，不會安裝相依套件或重新繫結圖譜。若發生不符，系統將拒絕該操作並回傳原因；請針對所需的目標重新建置，或修復宣告的輸入，切勿直接修改已安裝的封存檔。

遠端准入與已檢查的傳遞會使用相同的已驗證原生擁有者探測。它會驗證已註冊的監督程式、運作中的程序、密封執行時期以及私有的 Netron 常駐執行協定 1。該探測會獨立於控制器與 SSH 登入 Shell 之外，使用擁有者實際的 Node 執行檔來量測目標環境。准入機制會將平台、架構、Node 版本、原生 ABI、執行檔 SHA-256 與 libc 與各個產出物的建置端進行比對。相同的框架提交無法替代這項證據；不同的框架提交則是有效的。

接收端後端會從其經過驗證的執行時期提供解壓縮器；擁有者則提供執行繫結。在傳遞、註冊與啟動之前，系統都會檢查擁有者 ID、PID 與控制器紀元。未知的協定、耦合的背景服務或變更後的授權都會導致操作被拒絕。這些檢查保留了現有的角色與接收端隔離要求；它們並非跨節點的交易。較舊的擁有者可以執行其應用程式自身相容的 SDK，而無需宣告較新的啟動收據功能。

選用的 `NODE_OPTIONS=--max-old-space-size=<MiB>` 設定必須與封存檔中記錄的值相符。額外的模組路徑、載入器與預載項目無法進行證明驗證。啟動後，擁有者會驗證應用程式進入點、執行時期與已安裝的檔案樹。啟動收據能讓 CLI 與 Console 區分傳遞歷史紀錄與程序實際正在執行的發行版本。

### 遺失回應後解讀遠端啟動狀態 {#remote-start-evidence}

連線中斷會留下兩個獨立的問題：接收節點是否已啟動應用程式？控制器能否確認目前正在執行哪個發行版本？在重複執行啟動之前，請先檢查接收端的啟動收據、上線中的應用程式數量以及應用程式健康狀態。

在 SSH 回應遺失後，控制器可以讀取接收端限定範圍的診斷資訊。它能區分待處理的結果、逾時、遺失的背景服務連線以及已變更的組態。部分啟動的狀態可能包含上線中的應用程式數量。原始 CLI 輸出則會保留在接收節點上。

當唯一尚未完成的檢查是初次 Docker 健康探測時，佈建作業最多可等待兩分鐘。在安裝應用程式之前，它會檢查相同的容器識別與完整的佈建結果。

### 釘選本機堆疊 {#pin-a-local-stack}

本機堆疊可以將其應用程式程式碼與開發者的簽出目錄分離。其選定的發行版本會指定未來啟動時使用的封存檔與資訊清單。已註冊專案的組態仍會提供其工作目錄、環境、資料位置與基礎架構。從未選擇過發行版本的堆疊，則會繼續從其工作樹啟動。

准入檢查會將組態的原始碼輸入與發行版本的提交進行比對。相對匯入可能會存取同一儲存庫中任何位置的同層組態或共用檔案；這些檔案與隨附的組態目錄皆會參與檢查。使用到的符號連結及其解析後的目標也會一併參與檢查：僅變更連結本身無法在目前位元組相同的情況下悄悄選取另一份組態。每個使用到的連結都必須受到追蹤，包含目錄路徑中的連結；其解析後的目標必須留在同一儲存庫內，且不能是被忽略的原始碼輸入。相同的規則也適用於隨附組態檔所使用的連結。未受追蹤或逸出儲存庫的連結、被忽略的目標、位於儲存庫之外的匯入程式碼，以及位於沒有自身已驗證繫結的 Git 子模組內的原始碼，都會被拒絕准入。

輸入清查錯誤會中止準備作業；系統不會悄悄縮減受檢查檔案的集合。一般被忽略的執行時期檔案（例如由組態明確讀取的本機端機密資訊）仍屬於執行時期輸入，其位元組不會與發行版本提交進行比對驗證。此例外情況並不會使被忽略的匯入程式碼，或使用中符號連結所指向的被忽略目標獲得准入資格。原始碼收據不會對受信任組態程式碼所能讀取的每一個外部檔案或服務進行證明驗證。

1. 針對本機執行目標建置專案發行版本。每個應用程式都需要一個已打包的進入點與完整的正式環境相依性圖譜。啟動應用程式必須自行解析其相容的 Titan 與 Omnitron 配接器。預設的打包啟動檔為 `dist/bootstrap.js`。設定應用程式的 `releaseEntry` 即可選擇套件內不同的已編譯 JavaScript 檔案。
2. 執行 `omnitron --json stack prepare-release <project> <stack> <release>`。準備作業會驗證封存檔並將其暫存於私人目錄中。此步驟可在堆疊提供流量服務時執行。成功的準備作業可能會回報 `prepared: true`、`ok: false`、`state: "requires-stop"`。這表示檔案已就緒，但作用中的應用程式仍在使用先前的程式碼。對於獨立擁有的本機堆疊，`declarations: "refresh-required"` 代表控制器需要來自此特定候選版本的宣告，才能審查保留狀態。管理員可在目前部署提供服務期間執行 `omnitron topology refresh <project> <stack> --release <release>`。請檢查任何個別應用程式的擷取失敗項目。再次確認准入狀態，並執行 `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`，以便在排程停止作業前審查實際資源。需要停止的部署配置仍會回報該狀態。
3. 從 `omnitron --json stack status <project> <stack>` 記錄目前的選擇狀態，並協調好應用程式維護時段。若要讓資料庫及其他堆疊容器持續運作，請先檢視 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`，接著使用 `--review <digest>` 執行相同模式。這會停止應用程式、停用自動恢復，並保留基礎架構擁有權與選定的發行版本。請在繼續前確認每一份停止收據。僅在審查過的計畫包含容器移除時才省略 `--keep-infrastructure`。請保留先前的發行版本或工作樹以便進行復原。
4. 執行 `omnitron stack start <project> <stack> --release <release>`。驗證應用程式就緒狀態與來源專屬的健康檢查。後續的一般啟動（包含控制器復原）都會選取相同的資訊清單。專案重新載入會保留實體發行版本項目。

控制器會將選定的 ID 與資訊清單 SHA-256 儲存在 SQLite 中。當應用程式定義變更時，擁有者會讓應用程式維持隔離狀態。若擁有者在切換期間遺失確認訊息，請先檢查堆疊狀態，再發出明確的啟動指令以完成操作。已變更或遺失的發行版本內容將會阻擋啟動。

在測試控制器當機復原之前，請檢查新世代的 `execution.recovery.status` 是否為 `ready`。停止或啟動應用程式會使先前的憑證失效。若在下一個憑證產生前發生當機，常駐擁有者會繼續為其應用程式提供服務，而監督程式則會等待協調。請參閱[後端當機後的復原](./backend-handoff.md#recovery-after-a-backend-crash)。

若要進行回滾，請確認受影響的應用程式已停止，並使用先前的發行版本 ID 執行相同的啟動指令。如果原始來源為工作樹，請使用 `omnitron stack start <project> <stack> --working-tree`。此選擇會影響後續的重新啟動。停機期間發生的資料庫遷移、外部寫入與送達的事件都需要各自相應的相容性與復原計畫。程式碼回滾不會還原那些資料。

本機釘選需要在 macOS 或 Linux 上有已連線的獨立執行擁有者，以及建置時記錄的 Node 執行檔摘要。由另一個控制器所擁有的配置會從該控制器取得其發行版本。提供可變工作樹靜態目錄服務的本機閘道器無法使用此發行版本選擇機制。仰賴封存檔外部指令碼或符號連結的應用程式，必須先將該相依項目打包，才能進行釘選。

### 變更本機堆疊的應用程式 {#changing-a-local-stacks-applications}

當本機堆疊新增或移除應用程式時，請使用相同的發行版本準備、經過審查的停止作業，以及明確的啟動流程。未釘選版本的開發堆疊會以其已註冊的設定使用相同的擁有者合約。擁有者必須宣告 `stoppedStackReconciliation@1`。CLI 的 `stack prepare-release` 與 Console 的發行版本准入檢查（release admission）會顯示哪些保留的註冊項目將被除役。較舊的擁有者會在選定的發行版本變更之前，回報所需的擁有者升級。

1. 保留先前的設定、發行版本與資料復原計畫。準備新的設定與發行版本，包括任何匯入應用程式的完整生產端封存檔。僅憑共享背景工作執行緒（worker）的指令碼雜湊值並無法釘選其所匯入的 SDK。
2. 審查並完成**整個舊堆疊**的停止作業。其保留的清冊中包含已從目標設定中移除的應用程式。當資料庫與其他容器必須保留時，請使用 `--keep-infrastructure`。
3. 明確啟動新的發行版本。擁有者會驗證確切已停止的世代（generation）、處置過時的原始碼監看器、更新保留的定義，並將目標圖譜之外的註冊項目除役。接著它會准許依相依性順序執行的正常啟動流程。日誌、產出物（artifact）與基礎設施均會保留。
4. 驗證每個應用程式觀測到的發行版本與健康狀態。在控制器發生中斷後，請檢查實際的擁有者狀態並明確重試已選定的啟動作業。冷復原（cold recovery）會讀取相同的 SQLite 選定記錄。開機與自動恢復絕不會自行移除保留的應用程式。

若要回復（rollback），請停止目前的堆疊，還原先前的設定，並明確選定先前的發行版本。先前除役的註冊項目會從那些原始的封裝產出物重新建立。過時的計畫、未確認的處理程序結束、未完成的操作或失敗的持久寫入都會阻擋此轉換；不會將其視為成功的移除作業。

獨立的開發堆疊隨後即可提供 HMR，同時共享服務堆疊仍維持其封裝的生產端圖譜。拆分現有的混合堆疊，仍需要對屬於該舊堆疊的所有應用程式進行一次經過審查的停止作業。這並不提供持久且公開的單一應用程式停止或來源選擇功能，也無法在不審查其所影響之共享服務的情況下，讓整個堆疊的切換變得安全。

### 開發模式與選定的發行版本 {#development-mode-and-a-selected-release}

本機堆疊可以執行其已註冊的工作樹，或執行選定的發行版本。本機主機、作為 `cwd` 的專案簽出目錄以及 `watch: true`，並不代表正在執行的程式碼來自該簽出目錄。請檢查每個應用程式觀測到的發行版本身分與進入點。已封裝的靜態 Web 伺服器不會執行 Vite，也不會提供 HMR；編輯簽出目錄無法更新該伺服器。

目前的持久選定設定會套用至**整個堆疊**。`stack start --working-tree` 會變更其所有應用程式後續的啟動方式，且需要對該堆疊進行經過審查的停止作業。`project reread` 則會保留選定的發行版本。目前沒有針對單一應用程式在工作樹與發行版本程式碼之間進行持久切換的機制。請勿私下替換已安裝的承載（payload）或重新定義擁有者項目來模擬此行為：這會繞過選定機制，且可能在復原時遺失。

可靠的單一應用程式轉換需要在啟動、重讀（reread）與診斷中使用相同的持久來源選定記錄，並搭配僅限於選定應用程式的擁有者轉換。它必須保留其他處理程序身分、在控制器中斷後仍能存活，並保留先前的來源以便回復。在該合約實作並通過驗證之前，包含共享科學運算或正式環境服務的堆疊，絕不能為了修復前端問題而切換至開發模式。

### 使用來自其他專案的應用程式 {#use-an-application-from-another-project}

消費端可以從獨立建置的生產端發行版本中釘選單一應用程式。該生產端發行版本必須已存在於控制器的發行版本存放區中。請透過 `omnitron --json release show <release-id>` 取得其 ID 與確切的 `manifestSha256`；Console 會在 **Releases → Built with → Manifest SHA-256** 下方顯示相同的摘要。將這兩個值記錄在消費端設定中：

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

透過一般的 `omnitron release build` 指令建置消費端。它會檢查生產端閘道（gate）、封存檔大小與摘要、凍結進入點、套件來源以及執行目標。缺少這些記錄的舊版封存檔無法匯入。消費端別名只會變更應用程式在其堆疊中的名稱；它不會重建封存檔，也不會替換生產端的 SDK。消費端會攜帶確切的生產端資訊清單位元組及其封存檔，因此即使獨立的生產端發行版本日後從存放區移除，消費端仍能維持自給自足。巢狀匯入會保留每個生產端參照及其獨立的閘道結果。

在 **Releases → Artifacts** 中，展開應用程式的來源即可檢視其生產端儲存庫與提交（commit）、SDK 提交、目標與資訊清單鏈。CLI 文字與 JSON 輸出都會顯示相同的單一應用程式來源資訊。消費端的頂層來源欄位仍描述其自身的建置。這些是已記錄的建置輸入；目前的啟動觀測結果仍保留在 **Deployment state** 中。

已匯入的應用程式目前使用經過驗證的**本機**發行版本安裝。請依上述方式準備並選定消費端發行版本。生產端的 Node 執行檔、ABI 與平台必須與本機執行擁有者相符，且其自身的配接器（adapter）與相依套件必須保留在封存檔內。其預設工作目錄為已安裝的套件。明確指定的 `cwd` 可以指向外部可變資料，但絕不能從開發簽出目錄重新引入執行時期程式碼或相依套件。`releaseFrom` 項目也不能同時覆寫 `bootstrap`、`script`、`releaseEntry`、`releaseRoot` 或啟用監看器（watcher）。

準備階段會在不執行生產端啟動程序（bootstrap）的情況下驗證程式碼。在透過正常應用程式生命週期取得其宣告之前，前置條件與拓撲詳細資訊仍為未知；未解析的匯入將會被明確回報。替換已選定的發行版本時，遷移檢查會比對實際的生產端套件及其現有的遷移檔案。缺少先前的出處記錄（provenance）或已套用的遷移有所變更，都會阻擋此次更新。

在佈建或註冊變更之前，已匯入應用程式的遠端部署會遭到拒絕。這需要由生產端擷取的部署宣告以及相容的遠端擁有者；本機匯入並不會授予這些能力。較舊的本機擁有者可能會執行經過驗證的套件，但不會回報啟動收據（launch receipt）。選定的發行版本與檢查過的檔案仍是有用的證據，但兩者都不會被視為已確認的目前處理程序身分。

### 在本機 Docker 服務中掛載發行版本產出物 {#mount-a-release-artifact-in-a-local-docker-service}

當閘道器（gateway）等服務需要應用程式產出物中所隨附的檔案時，請使用 `infrastructure.artifactVolumes`。例如，閘道器可以提供名為 `web` 之已釘選應用程式的 `dist/public` 目錄：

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

在 `apps` 中宣告 `web`。當由閘道器提供其檔案且堆疊不應啟動 Web 處理程序時，請設定 `enabled: false`。發行版本建置器會納入所參照的產出物、檢查掛載宣告，並記錄任何已宣告的遷移程式。建置第一個消費端發行版本不需要正在執行的堆疊或既有的消費端安裝。

在啟動堆疊之前，請先準備並選定消費端發行版本。Omnitron 會驗證已安裝的承載，並將其目錄以唯讀方式掛載至 `target`。CLI 與 Console 中的堆疊診斷會列出仍在等待選定的應用程式、服務與目標。拓撲檢視則可在產出物安裝之前先顯示已宣告的服務。

### 讀取執行中應用程式的來源出處 {#read-the-executing-applications-origin}

已封裝的應用程式可以使用公開的 `@omnitron-dev/omnitron/runtime` 進入點，將其持久輸出與獲准啟動的位元組關聯起來。正常的 Omnitron 啟動程序會在預先初始化（eager）的提供者初始化之前，透過 Titan 相依性注入供應 `RUNTIME_CONTEXT`。這不會讓 Titan 本身增加對 Omnitron 的相依性。

`InstalledRuntimeContext` 具有兩個明確的狀態：

| 狀態 | 意義 | 應用程式行為 |
| --- | --- | --- |
| `verified` | 已編譯的進入點、已安裝的承載、SDK 繫結、Node 執行檔與允許的選項皆符合私有的安裝收據。 | 連同新的輸出一併記錄生產端與消費端身分。 |
| `unavailable` | 開發環境或舊版安裝沒有相容的來源出處合約。 | 回報未知的出處記錄，或拒絕需要該資訊的操作。 |

格式錯誤的中繼資料、已變更的承載或不相符的執行時期，皆會擲出 `RuntimeOriginVerificationError`。這些失敗絕不會變成 `unavailable` 上下文。已驗證的啟動子處理程序必須從相同的已檢查安裝載入編譯後的模組。工作樹開發模式則保留其一般的載入路徑。

已驗證的上下文包含 `producer`（`ArtifactIdentity`）、`consumer`、`entry`、`payloadSha256`、`executableSha256` 與 `observedAt`。已匯入的產出物會保留原始生產端的發行版本、資訊清單、封存檔、專案提交與 SDK 提交。消費端則會分開記錄選定的發行版本與應用程式別名。本機準備與遠端收據產生會使用相同的來源出處對應。當相容的擁有者驗證消費端繫結時，CLI 與 Console 會將其應用程式分組在該選定的發行版本之下，並在展開的證據中保留各自的原始生產端。因此，同一消費端發行版本中的不同生產端不會被誤認為衝突的部署。缺少或格式錯誤的消費端證據絕不會成為已確認的選定記錄；舊版啟動收據則保留其原始意義。
遠端匯入仍受上述部署限制的約束。

`ownerAttestation` 明確為 `null`：啟動承載驗證並非處理程序擁有者的啟動收據，也不是對執行中記憶體的持續驗證。較舊的擁有者可能會執行應用程式，而其啟動身分則維持未回報狀態。應用程式 SDK 無法新增未受支援的擁有者能力。

對於獨立編譯的指令碼，請在開始工作前呼叫 `verifyInstalledRuntime(new URL(import.meta.url))`。這會驗證實際的指令碼進入點；環境變數、原始碼簽出目錄的 Git HEAD 以及套件版本皆無法作為替代。瀏覽器 DTO 可以從 `@omnitron-dev/omnitron/runtime/identity` 使用 `ArtifactIdentity`、`assertArtifactIdentity` 與 `parseArtifactIdentity`，而不需匯入檔案系統或處理程序 API。解析只會驗證這六個身分欄位；它不會准許產出物，也不會證明呼叫端提供了真實的中繼資料。

對於資料收集器，請在開啟外部串流之前先使用此上下文認可（commit）一個擷取工作階段，並在下游處理過程中保留該工作階段身分。請勿將歷史資料列或其他生產端的訊息重新標記為目前彙總器的執行時期。請明確保留缺失的歷史證據。

### 封裝專案專屬的發行版本 {#package-a-project-specific-release}

當專案需要加入自身的已簽署資訊清單或原生產出物時，請使用無頭（headless）的 `@omnitron-dev/omnitron/release-archive` 進入點。將核准的檔案填入全新的暫存目錄，接著在加入您的資訊清單之前產生雜湊值。

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` 會拒絕符號連結（symlink）。封存檔寫入器亦支援用於相依性圖譜的內部相對連結、會排序項目、保留可執行位元（executable bit）並移除檔案系統時間戳記。獨佔建立（exclusive creation）機制會在兩個建置器同時完成時保護現有的發行版本。

## 建置與檢查 {#build-and-inspect}

註冊專案並提交其 `pnpm-lock.yaml`。所選的專案提交會決定控制器如何取得框架。

- **套件登錄庫。**在工作區匯入器（workspace importer）中宣告 `@omnitron-dev/omnitron`。控制器會解析專案的登錄庫組態、比對原始封存檔與鎖定檔中的 SHA-512 摘要、驗證其共同來源提交，並檢查已安裝的套件檔案。不需要同層級的 Omnitron 簽出目錄。封存檔必須包含完整的 `gitHead`；缺少該證據的較舊套件無法確立其框架提交。登錄庫憑證屬於套件管理程式組態，而非發行清單。
- **已提交的框架封存檔。**工作區可在 Git 中釘選本機框架 tarball 封存檔。請使用 `--omni-commit <sha>` 提供確切的來源提交。發行建置器會從所選來源獨立建置該提交、將套件內容與封存檔進行比對、檢查其鎖定檔 SHA-512 摘要，並驗證已安裝的套件檔案。不強制要求特定託管服務商或分支名稱。使用端專案自行撰寫的清單無法單獨作為套件來源的證明。
- **連結的簽出目錄。**進行框架開發時，請將工作區連結指向單一 Omnitron 簽出目錄。控制器會從其乾淨的複本（clean clone）建置已連結的套件。混用連結與登錄庫框架套件會導致建置失敗。

### 判讀建置結果 {#read-the-build-result}

保留的清單僅代表封裝完成，並不代表該發行版本已通過檢查。CLI 與 Console 會解讀同一份已記錄的閘門與產物結果。只有當所有已記錄的檢查皆通過且沒有產物失敗時，`release build` 才會以 **0** 結束；若有檢查或產物失敗則以 **1** 結束；若缺少檢查或有未完成的檢查（包含 `--skip-gates`、逾時與被終止的檢查）則以 **2** 結束。失敗的優先順序高於未完成的檢查。訊號與較早發生的建置例外狀況則維持其原本的非零結束代碼。

Console 會將未成功的建置標記為失敗、顯示具體的閘門或產物失敗原因，並保留其發行 ID、清單、記錄與個別結果以供診斷。建置檢查通過並不代表已獲授權部署：在選取發行版本時，仍會執行目的地、來源、執行時期、角色與生命週期准入檢查。

### 選擇 SDK 來源 {#choose-an-sdk-source}

儲存庫位置與信任機制是各自獨立的考量。Omnitron 使用 Git 而非託管服務商的 API 來檢查原始碼歷史。GitHub、GitLab、私有伺服器、鏡像站與本機儲存庫皆採用相同合約。官方套件的儲存庫是由其中繼資料提供的預設值，並非平台強制要求。

請將專案預設值與現有的發行閘門一起放在工作區的 `package.json` 中：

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

`repository` 用於指定實際的 SDK 來源。`ref` 為選填項目：完整的 `refs/heads/...` 會要求確切提交必須屬於該分支；完整的 `refs/tags/...` 則要求必須符合該標籤。省略此欄位並不代表預設為 `main`。組態會從所選的專案提交中讀取。選取遵循單一順序：建置覆寫設定、已提交的 `omnitron.framework`，最後才是鎖定框架套件的儲存庫中繼資料。沒有儲存庫中繼資料的舊版套件會使用建置器套件所宣告的儲存庫。連結開發模式會使用其連結的簽出目錄，除非明確指定了其他來源。無效的明確組態會直接失敗，而不會靜默改選其他來源。

若要在單次建置中明確覆寫，將會取代上述選取結果：

透過 Console 或 RPC 選取其他 SDK 儲存庫或提供任何非空的環境變數覆寫時，必須具備有效的管理員工作階段，並在建置開始前建立持久的稽核意圖。Git、套件管理程式或直譯器的來源指令碼與環境設定，可能會以控制器的作業系統使用者身分執行程式碼。稽核僅記錄環境變數名稱，絕不記錄其值。空的環境物件不構成覆寫。操作人員仍可使用已提交的來源設定與現有控制器環境來建置已註冊的專案。本機 CLI 則以呼叫端作業系統使用者的現有權限運作；環境驗證依然適用。

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

整合工具與瀏覽器表單可使用 `@omnitron-dev/omnitron/release-source` 中的純函式 `parseFrameworkSource` 來驗證相同的請求。它會回傳 `FrameworkSource` 合約並拒絕未知欄位、語意不明的 ref 與憑證；它不會擷取程式碼或授予建置權限。

Console 建置對話框在 **SDK source** 下提供相同選項。一般建置不需要填寫額外欄位。CLI 與 Console 會在建置進度中回報所選的儲存庫、ref 與確切提交。覆寫設定會隨建置請求一同記錄，而產生的清單則會保留解析後的儲存庫、確切提交以及任何必要的 ref。若無當前管理員權限，或當較舊的控制器未回報支援此功能時，Console 會停用覆寫功能；這些控制器將維持先前的來源選取行為。憑證必須留在 Git 的 SSH 代理程式或憑證協助程式（credential helper）中；包含密碼或 HTTP 權杖的 URL 會在記錄請求前遭到拒絕。

登錄庫下載使用 pnpm 本身的組態、驗證與 HTTP 用戶端。乾淨的所選工作區會提供 `pnpm-workspace.yaml` 與 `.npmrc`；使用者組態則提供憑證，包括僅限使用者的 `tokenHelper` 指令。範圍登錄庫、TLS 與 Proxy 選項遵循與凍結安裝（frozen install）相同的優先順序。下載驗證絕不會執行套件生命週期或 `.pnpmfile` 掛鉤。原始壓縮位元組必須先符合已提交的 SHA-512，其內容才能確立套件身分。

請在沒有 Git 儲存庫或物件重新導向（例如 `GIT_DIR` 或 `GIT_OBJECT_DIRECTORY`）的一般環境中執行控制器。來源驗證會拒絕這類覆寫，因為它們可能會改變實際受檢的儲存庫。發行執行器會繼承周遭環境變數鍵值。若內部登錄庫請求需要移除某個鍵值，會在啟動背景工作程序前遭到拒絕；部分環境不會被視為隔離的程序環境。Git 憑證協助程式與 SSH 組態仍可正常使用。

### 從本機來源建置 {#build-from-local-sources}

已註冊專案的本機 Git 簽出目錄會提供其所選提交；複製這些本機輸入時不需要可連線的專案託管服務。當 SDK 提交僅存在於建置機器上時，請明確使用本機 SDK 儲存庫：

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

建置器仍會建立乾淨的複本、執行凍結安裝與已宣告的閘門，並驗證封存檔內容。您仍需事先備妥相依套件或可存取的登錄庫；選擇本機 Git 並不會讓缺少的套件變成可用。若要進行完全離線建置，請先備妥這些相依套件與所有閘門測試夾具（fixtures）。

來源發布狀態是另一項於建置時期進行的觀察結果。本機儲存庫即使尚未發布至遠端，仍可作為有效的建置輸入。網路失敗或無法取得祖先歷史紀錄只會標記為 **unverified**（未驗證），並不代表提交尚未發布。僅憑快取的遠端追蹤分支並不足以證明已發布。堆疊的 `release.requireOnRemote` 原則會決定部署時是否必須確認已發布至遠端。當省略或設為 `false` 時，遠端發布並非必要條件；但發行版本仍必須滿足所有其他要求。若明確設為 `true`，則會強制執行該要求，匯入的產生端亦然。來源覆寫不會略過閘門、總和檢查或該項原則。這些狀態絕不代表應用程式正在何處執行。離線使用時，也必須確保所選來源、相依套件與已宣告的閘門在該環境中皆可使用。

在 Console 中，**Releases → Built with** 與 CLI 指令 `omnitron release show` 會顯示框架來源與套件數量。在 CLI 上使用 `--json` 可檢視已記錄的 npm 版本與完整性摘要。在遠端堆疊上，登錄庫發行版本需要經過驗證的執行擁有者（execution owner）與相容的 Node 目標。其應用程式 SDK 仍維持產生端所識別的確切封裝相依圖，無須與執行擁有者共用同一個 SDK 提交。單獨升級後端可能會讓較舊的執行擁有者繼續負責管理應用程式。

發行准入會透過與安裝相同的已註冊 SSH 憑證、主機驗證與私有 Netron 端點來取得原生證據。它不會從公開的守護程序版本推斷相容性，也不要求應用程式必須使用控制器的 SDK。目前的遠端受管擁有者探測支援 Linux systemd 安裝；本機安裝則會驗證本機主機上的常駐擁有者與原生可執行檔。若擁有者或控制器授權發生變更，該證明便會失效。擁有者無法使用、目標不完整或耦合的守護程序，都會在進行任何遷移或應用程式重新啟動前遭到拒絕。請修復所述的條件並重複執行發行檢查；僅更改建置戳記並無法確立相容性。

請釘選 `--project-commit` 以重現建置。對於連結來源，`--omni-commit` 用於選取修訂版本；對於登錄庫套件，則會檢查其封存檔已釘選的確切提交。

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` 會納入適用於該堆疊閘道環境的靜態套件組合（static bundle）。部署過程會保留執行中與已停止閘道所掛載的建置目錄，包括直接掛載建置的較舊閘道。缺少 `current-<project>-<stack>` 連結並不會誤指其他建置：原始掛載仍會受到保護，不會被保留清理機制清除。當發布較新的建置時，現有的瀏覽器分頁仍可繼續存取其以內容雜湊命名的資產。

`--keep-source` 會在成功後保留建置複本。`--skip-gates` 會將閘門記錄為未執行；它不會產生適用於需要這些閘門之堆疊的已驗證發行版本。

若要將工作區現有的檢查作為發行閘門執行，請在工作區的 `package.json` 中宣告其指令碼名稱。例如，當兩個指令碼皆存在時，可設定 `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`。每個閘門會依序透過 `pnpm run` 執行，並套用個別閘門期限（`1..1440` 的整數分鐘；未列出的閘門預設為 `120` 分鐘，且每個 `GateOutcome` 都會記錄 `timeoutMs`）。未知的閘門名稱或超出範圍的逾時設定會導致預覽與建置皆失敗，且建置器會在每個閘門執行前重新驗證 Git 所釘選的閘門原則與指令碼主體。失敗或中斷的指令碼會使後續每個閘門標記為 `not-run`。每個工作區只能使用一種閘門定義；同時提供此清單（或 `gateTimeoutMinutes`）與 `scripts/gates.mjs` 的專案將無法通過驗證。

部署前請先檢視閘門結果與產物清單。清單描述了建置的內容；守護程序的稽核軌跡則記錄了堆疊所採用的發行版本。

## 了解建置內容與執行中的內容 {#understand-what-is-built-and-what-is-running}

一個專案擁有多個堆疊。發行版本（release）是已儲存的建置成品，可部署至多個堆疊；建置或下載它並不會啟動任何應用程式。請將以下觀察項目區分清楚：

| 證據 | 所確立的內容 |
| --- | --- |
| 發行版本清單（Release manifest） | 來源提交、建置閘道與封裝成品 |
| 目前堆疊清冊（Current stack inventory） | 觀察到的處理程序狀態、應用程式數量與節點可達性 |
| 最後記錄的部署（Last recorded deployment） | 該堆疊最新的 `stack.start` 稽核記錄 |
| 證明（Attestation） | 探針量測的內容、所在堆疊與時間 |
| Git 發布快照（Git publication snapshot） | 建置時期記錄的來源發布結果；新建置會查詢宣告的遠端來源（origin） |

在 Console 中選取專案並開啟 **發行版本**（Releases）。**部署狀態**（Deployment state）會列出其堆疊、配置位置、執行中／已設定的應用程式數量，以及最後記錄的部署。發行版本詳細資料與堆疊詳細資料中也會顯示相同的檢視畫面。堆疊與發行版本連結會串連這些檢視畫面。成品清單計算的是在所選專案篩選條件下控制器上的儲存空間，而非作用中部署的數量。**高主機負載**（High host load）記錄建置主機在檢查完成時，五分鐘平均負載高於其 CPU 核心數的情況；閘道檢查結果仍會分開記錄。

例如，`dev: stopped, Apps 0/6` 與 `test: running, Apps 6/6` 描述了兩個已設定的堆疊，其中僅有遠端堆疊正在執行。`test` 旁的歷史發行版本並不能證明這些處理程序在後續更新後仍使用該建置。已更新的擁有者（owner）會回報經過驗證的啟動收據（launch receipt）：發行版本 ID、原始清單 SHA-256、成品 SHA-256、啟動 ID 與驗證時間會隨每項處理程序觀察結果一併傳遞。只有當每個觀察到正在執行的應用程式都具備完整且一致的啟動證據時，Console 才會顯示 **啟動發行版本已驗證**（Launch release verified）。缺少的對等節點、舊版擁有者、衝突的清單與混合的發行版本都會明確呈現。收據識別的是啟動時准許載入的成品；它不會持續檢查已載入記憶體中的程式碼。切勿從最後一筆稽核記錄、目錄名稱或建置快取標記來推斷啟動身分。無法連線的節點或失敗的清冊請求會維持為未知狀態，而非已停止或空值。啟動收據信任節點、其處理程序擁有者與本機檔案系統；它們並非針對已遭入侵主機或具有相同作業系統使用者權限的其他處理程序所做的簽章遠端證明。

擁有者也會獨立於收據的 `launchId` 之外，回報應用程式目前的 `generation`。當擁有者提供世代值時，共用讀取器會要求這些資訊彼此相符。這涵蓋執行緒工作器（thread worker）、處理程序集區（process pool）以及沒有單一主 PID 的純工作器應用程式；`pid: null` 並不表示此類應用程式已停止。子處理程序的替換會使目前的收據失效。對於已安裝的應用程式，自動替換會在衍生前重複原始的可執行檔與載入器環境驗證。成員資格穩定後，擁有者會再次檢查已安裝的發行版本，並僅確認在整個檢查期間實際觀察到且存活的監督器子程序與集區工作器。檔案變更、准許失敗、缺少工作器或並行停止等情況，會使原因明確維持在 **未回報**（unreported）。因此，正常的工作器回收可以在不重新啟動整個應用程式的情況下重新取得已驗證的收據。部分完成的規模調整可以確認實際成員；就緒狀態與請求的工作器數量仍屬分開的觀察項目。

過時或格式錯誤的世代值無法藉由正數的 PID 來補救。不具備世代值的較舊擁有者會保留其基於 PID 的讀取方式；沒有主 PID 的應用程式會維持 **未回報**，直到已更新的擁有者能觀察到其啟動為止。單靠後端更新無法憑空補齊這項缺少的證據。對於分散式堆疊，每個實體複本都帶有各自的世代值與收據；彙總列絕不能取代無法使用的複本。

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

這個唯讀命令使用與 Console 相同的模型。結束碼 `0` 表示可用的觀察結果足以解析報告；`2` 表示證據不完整，包含未回報的目前發行版本或無法取得的歷史記錄／清冊；`1` 表示命令失敗。JSON 會將 `inventory`、`history` 與各堆疊的 `runningRelease` 分開呈現。較舊的 `list` 與 `show` JSON 為了相容性仍保留 `deployedOn`，並以 `deploymentEvidence: "audit-history"` 標示其意義。

當缺少啟動證據或安裝內容可能已變更時，請在堆疊的「部署狀態」列上使用 **檢查已安裝的檔案**（Inspect installed files），或在 CLI 中使用 `--inspect-installed`。這是一項可供檢視者使用的明確唯讀操作；它絕不會在狀態輪詢期間執行，也絕不會重新啟動應用程式。節點會將其讀取作業繫結至處理程序、啟動時間與進入點的最新擁有者觀察結果，接著計算保留的封存檔與目前啟動程式（bootstrap）的雜湊值。控制器會將封存檔的 SHA-256 **與位元組數** 比對每一份相符的專案清單。

檢查結果會將保留的基礎發行版本與已安裝的修改項目區分開來。已變更的啟動程式或不同的回報框架建置會標記為 **已修改**（modified）。重複使用的成品可能符合多個發行版本：所有候選項目都會顯示為模稜兩可（ambiguous）。相符的啟動程式僅屬於部分的安裝檢查；其他檔案與已載入的記憶體尚未獲得證明。磁碟觀察結果絕不會建立啟動收據。缺少的封存檔、不支援的節點後端、無法取得的建置戳記、目錄錯誤以及檢查期間的變更都會明確呈現，而不會變成錯誤的符合項目。JSON 會在不變更 `runningRelease` 的情況下新增獨立的 `installed` 集合；出現修改、模稜兩可或不完整的檢查結果時，結束碼也會是 `2`。

檢查作業設有資源上限：每個節點一次掃描、最多 32 個應用程式控制代碼（handle）、每次安裝 8 個封存檔、每個封存檔 512 MiB，以及每個節點 2 GiB 的封存檔輸入量。封存子處理程序有 10 秒的期限與受限的輸出；節點的磁碟作業有 45 秒的期限。一個堆疊最多檢查 16 個節點（最多 4 個並行請求），並會回報任何因時間預算而被排除的節點。較大規模的安裝或缺少的來源需要另行進行完整性調查。系統不接受來自檢視者的任何檔案路徑、環境變數或封存檔內容。

中性的 **歷史記錄：test**（History: test）標籤表示已記錄的部署。**Git：已記錄發布**（Git: publication recorded）表示清單記錄了正面的來源發布結果。**Git：未發布來源**（Git: unpublished source）表示清單記錄了負面結果，包括明確為本機來源的情況。**Git：未驗證**（Git: unverified）表示建置器無法確立發布狀態。這些標籤描述的是來源證據，而非在 localhost 上的執行情況、成品儲存庫上傳狀態或 Git 伺服器目前的可用性。

新建置會查詢宣告之遠端來源（origin）目前的分支與標籤。單憑快取的遠端參考無法確立發布狀態。較舊的清單會保留其建置器所做的較弱遠端追蹤觀察結果；升級 Console 不會強化或重寫這些收據。若要取得新的觀察結果，請重新建置。既有的 `requireOnRemote` 堆疊原則會繼續評估已記錄的結果，以確保升級不會靜默使已釘選的發行版本或回滾（rollback）失效。

匯入的組態會保留其執行時期命名空間。部署狀態會將該命名空間聯結至標準的專案／堆疊，並選取最新的記錄。衝突的記錄或無效的時間戳記會明確維持為不確定狀態；不需要額外的專案註冊。

瀏覽器安全的 `@omnitron-dev/omnitron/release-reading` 進入點會匯出 `readReleaseDeploymentState`、`stackDeploymentHistory` 與 `readSourcePublication` 供其他用戶端使用。它會組合既有的堆疊與稽核 API，而不進行任何佈建、啟動、停止或部署操作。

## 相依套件身分識別 {#dependency-identity}

針對本機 SDK 開發，請執行 `omnitron sdk init` 以安裝或升級受管理的 pnpm 勾點（hook）。在開發設定檔中，相對的 `file:` 與 `link:` 覆寫（override）會從取用端工作區解析，包含遞移相依套件（transitive dependency）。已發布的套件請使用 `omnitron sdk registry`，已提交的封存檔則請使用 `omnitron sdk vendored`。

本機組合包（bundle）會攜帶工作區套件與本機 `file:` 封存檔覆寫。它會向 pnpm 查詢有效覆寫、驗證每個封存檔的套件名稱，並將其版本與 SHA-256 記錄於 `BUNDLE.json` 中。目標端會安裝完全相同的位元組。缺少封存檔或封存檔位於其來源工作區之外，都會導致建置失敗，而不會靜默選用已發布的套件。在組合包完成前會再次驗證複本；於打包期間變更封存檔也會導致建置失敗。封存檔內容、解析組態與鎖定檔（lockfile）同樣會參與應用程式建置快取，包括同版本的替換。

直接相依套件與選擇性相依套件會使用與遞移取用端相同的覆寫。登錄檔（registry）版本覆寫也會一併保留。平台專屬二進位檔會安裝在目標端上；絕不會將 macOS 的 `node_modules` 樹狀結構複製到 Linux。將相依套件發布至 npm 後，請更新其版本與鎖定檔、移除其本機封存檔覆寫，並在部署前驗證乾淨安裝。

### 從登錄檔驗證相依套件 {#promoting-a-dependency-from-npm}

針對協調式的 Xec 或 Kysera 發行，請將每個確切版本與發布者儲存的 SHA-512 進行比對。已接受的上傳、散布標籤（distribution tag）以及可下載的 tarball 可能會在不同時間點變得可見。請使用全新的快取依套件名稱與確切版本進行下載，以測試與安裝時相同的索引。如果此讀取在 npm 接受上傳後傳回 `ETARGET`，請保留原始收據，並在登錄檔索引更新後重試讀取。

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.10'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

將下載位元組的 SHA-512 與登錄檔完整性資訊及準備收據兩者進行比對。當整批項目皆相符後，請一併更新清單與鎖定檔。將任何最短發行期限（minimum-release-age）例外限制在確切且已驗證的套件版本範圍內。使用相同的 Node 可執行檔、pnpm 版本與目標環境，從兩個獨立的乾淨簽出執行兩次建置。比對執行時期、應用程式封存檔與靜態資產，然後針對目標執行時期測試所產生封存檔的准許（admission）。運作中的發行版本註冊仍會繼續參照其原始摘要。

### 追蹤遠端傳輸 {#following-a-remote-transfer}

在專案工作區中開啟 **部署**（Deployments），或執行 `omnitron --json stack progress <project> [stack]`。每次遠端堆疊啟動都會指派一個操作 ID，用於跨節點的佈建與交付。展開 **傳輸詳細資料**（Transfer details）即可複製該 ID、時間戳記或所選的發行版本。共用同一台主機與應用程式名稱的兩個堆疊會保有各自獨立的觀察記錄。每個堆疊、節點與應用程式的最新報告會保存在控制器記憶體中。較早期的控制器可能會提供不含工作區身分的報告。Console 會將這類報告置於明確的控制項後方。請使用 **稽核**（Audit）檢視已記錄的啟動，並使用 **發行版本**（Releases）檢視處理程序載入哪個成品的證據。

## 驗證連結的來源簽出 {#validate-linked-source-checkouts}

開發中的應用程式可以共用同層的 Omnitron 簽出。發行版本建置器會使用已釘選提交的乾淨複製（clone）來重現該相對配置。應用程式工具可透過僅限 Node 的 `@omnitron-dev/omnitron/source-layout` 進入點使用相同的驗證機制：

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

規劃器會拒絕多個外部來源根目錄、非工作區目標，以及逸出隔離建置目錄的配置。工具也必須檢查已安裝的連結與套件清單是否存在。已發布的相依套件不需要同層簽出配置。切勿以允許的連結數量來取代此驗證：新增框架模組並不會改變配置是否可重現。

## 驗證已部署的系統 {#verify-the-deployed-system}

驗證證明（attestation）會記錄探針在具名堆疊上對某個釋出版本所量測到的結果。
僅有建置成功，並不足以證明已部署的應用程式能正常運作。

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` 會將釋出版本自身的探針暫存到堆疊的節點上，並在其部署租約下執行。專案會提供自己的探針實作。
常駐程式會記錄結果以及探針來源的溯源資訊。

若要改為提交先前已收集到的結果：

```bash
omnitron release attest <release-id> --stack test --from result.json
```

請擇一使用輸入模式：`--on-node` 或 `--from`。常駐程式會比對部署歷史紀錄來檢查驗證證明的新鮮度。已記錄的探針失敗仍會維持失敗狀態；儲存該結果並不會將其轉變為通過的驗證閘門。

## 在機器之間移動釋出版本 {#move-a-release-between-machines}

在常駐程式組態中設定 `releaseStore`，並將其憑證保存於機密保管庫中。傳輸指令會使用該產物儲存庫：

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

拉取（pull）會在讓接收到的釋出版本於本機可用之前先進行檢查。
`--root <dir>` 會變更本機釋出根目錄。`push --repair` 會在發現儲存庫受損時重寫物件；這是一項明確的修復操作。

### 建置節點上的私有 S3 {#private-s3-on-a-build-node}

單一 S3 儲存貯體可以為不同機器上的建置器提供服務。當建置器能直接連線時，請使用其 HTTPS 端點。對於繫結至回環位址的 MinIO 服務，請為儲存主機上的建置器設定其本機端點。在其他建置器上，則在常駐程式組態中新增通往同一個儲存貯體的 SSH 路由。Omnitron 會使用 Xec 為每次傳輸開啟私有轉發 socket。CLI、建置作業與 Console 都使用相同的組態。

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

該 SSH 服務帳號只需要對所宣告數值回環位址與連接埠的本機轉發權限。請將其金鑰限制在該目的地，並停用 shell 工作階段、代理程式轉發、PTY 與遠端轉發。加密的私鑰可在 `ssh.passphrase` 中指定機密保管庫項目名稱。在啟用路由之前，請透過節點註冊或其他受信任管道驗證 SSH 伺服器指紋。S3 金鑰會獨立控制存取權限。請將寫入者的權限限定在其專案的物件範圍內，並僅授予讀取者擷取已驗證釋出版本所需的存取權限。

執行 `omnitron release preflight` 或開啟 **Releases → Build a release**，即可檢視已設定的目的地。此項檢查僅讀取組態。請透過發布一個經過檢查的釋出版本、在另一台主機上拉取它並比對索引 SHA-256，來確認實際的傳遞結果。已關閉的 SSH 路由會中止傳輸。重複該操作會檢查 S3 索引。除非已設定路由，否則不同機器上的回環端點指向的是各自獨立的服務。在引入選用的 SSH 組態或將格式 2 索引寫入共用儲存貯體之前，請先升級所有參與的用戶端。

針對共用儲存庫，請為每個專案的前綴核發獨立的寫入者憑證，並為其取用者核發唯讀憑證。授予寫入者對其專案物件的條件式 PUT 與 GET 權限。將管理身分保留在儲存主機上。在指派工作設定檔之前，請先使用合成釋出版本驗證存取權限。讀取者必須無法寫入，建置器必須無法寫入另一個專案的前綴，且對已知索引的匿名 GET 也必須失敗。請在每台參與主機拉取之後，以及傳輸中斷之後，比對實際的索引摘要與封存檔位元組。

僅供轉發的 OpenSSH 帳號可使用 `AuthenticationMethods publickey`、`AllowTcpForwarding local`、`PermitOpen 127.0.0.1:<s3-port>` 與 `MaxSessions 0`。請為此帳號停用 Unix socket 與反向轉發、代理程式轉發、X11 以及 PTY 配置。為每個節點核發獨立金鑰，並確保該帳號可讀取已授權的公開金鑰。請確認實際生效的 `sshd -T -C` 原則，並測試允許與拒絕的目的地。請將 SSH 憑證與 S3 憑證保存在各自節點的機密保管庫中。

請檢查 S3 伺服器的安全性支援狀態以及其對條件式寫入的相容性。2025 年 9 月的已封存 MinIO Community 映像檔在供應商公告所述的情況下，會接受偽造的未簽章尾端寫入（unsigned-trailer writes）。隔離的儲存貯體與私有網路並不會驗證請求簽章。[MinIO 安全性公告](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## 保留可復原的產物 {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

未加上 `--yes` 時，prune 會報告它將移除的項目。套用清理時，會保護最新部署紀錄所指名的釋出版本。若無法取得該歷史紀錄，或已記錄的釋出版本沒有身分識別，正常的套用清理將會拒絕執行。此項保護不會驗證目前程序的身分；在刪除之前，請明確保留復原產物並調查帶外（out-of-band）部署。

保留產物只是復原工作的一部分。先前的應用程式仍必須與目前的結構描述相容。請參閱[生產環境就緒性](../deployment/production-readiness.md)。

## 專案工具整合 {#project-tool-integration}

應用程式專屬的探針與帳號工具屬於應用程式儲存庫。Omnitron 提供節點傳輸、部署協調與容器位址。

容器環境會使用 `<PROJECT>_PG_CONTAINER`、`<PROJECT>_REDIS_CONTAINER` 與 `<PROJECT>_GATEWAY_CONTAINER`。命名空間來自已註冊的專案名稱，將其轉為大寫並把標點符號替換為底線。其值會使用堆疊實際的容器前綴。因此，名為 `sample` 的專案即使其容器使用自訂前綴，仍會收到 `SAMPLE_PG_CONTAINER`。

這項契約讓私有應用程式得以作為整合測試平台，而無需將其身分納入框架的一部分。

維運端的 TypeScript 工具可以從 `@omnitron-dev/omnitron/operations` 匯入 `createDaemonClient`、`ExecutionService`、`RemoteDeployer`、`buildBundle`、`archiveBundle` 與 `StackInfrastructureManager`。這是伺服器／CLI 的進入點：請勿將其納入瀏覽器套件中，並讓常駐程式將傳輸憑證保留在其機密保管庫內。常規的 CLI 與 Console Pipeline 仍然是執行與追蹤部署的介面。

### 驗證部署回執 {#deployment-target}

Pipeline 可能在暫存建置完成後就顯示成功結束。若要判斷它是否也啟用了預期的應用程式，請分別檢查已儲存的目標與執行回執。`@omnitron-dev/omnitron/deployment-target` 中的輔助函式可回答三個問題。

| 問題 | 檢查項目 |
| --- | --- |
| 這是預期的路由嗎？ | `registeredDeploymentTarget` 會從單一無條件的 Xec 步驟讀取 `OMNITRON_DEPLOYMENT_TARGET`，且該步驟沒有重試或相依性。目標會繫結專案、堆疊、節點 ID、維運者提交、修訂版本與產物摘要。節點必須與該步驟相符。 |
| 這是經過審查的請求嗎？ | `matchesDeploymentRequest` 會比對執行 ID 與 Pipeline ID、預期的定義修訂版本、目標以及選用的審查摘要。參數化執行不符合資格。 |
| 它是否回報已啟用？ | `deploymentConfirmed` 要求該次執行與單一 Xec 步驟皆成功、結束代碼為零，且最後一行 JSON 僅包含 `status: "confirmed"` 與相符的 `deployment`。 |

請在範圍化探索的前兩筆結果上使用 `checkedDeploymentCatalog`。
它會拒絕來自忽略該範圍之較舊控制器的無關資料列。
已儲存的路由不具任何授權效力。若要確認目前的程序狀態，請參考[執行中的釋出版本](#understand-what-is-built-and-what-is-running)。

## 指令參考 {#command-reference}

| 指令 | 用途 |
| --- | --- |
| `omnitron release build <project>` | 建置鎖定版專案與執行時期提交 |
| `omnitron release list` | 列出控制器產物與已記錄的部署歷史 |
| `omnitron release status <project>` | 觀察堆疊配置、程序狀態與獨立的部署歷史 |
| `omnitron release show <id>` | 檢視提交、驗證閘門與產物 |
| `omnitron release attest <id>` | 記錄堆疊的探針結果 |
| `omnitron release push <id>` | 上傳至已設定的產物儲存庫 |
| `omnitron release pull <id>` | 擷取並驗證已儲存的釋出版本 |
| `omnitron release prune` | 預覽或套用保留原則 |

在任何指令上使用 `--help` 可檢視其完整選項清單。

## 在不影響執行中版本的情況下進行準備 {#prepare-without-damaging-the-running-release}

遠端應用程式安裝會使用依套件版本與成品摘要識別的獨立目錄。重新安裝套件版本不會清除目前正在執行的目錄。若傳輸、封存檔驗證或目標檢查失敗，現有的應用程式檔案會維持原狀。經檢查的發行版本絕不會在抵達時安裝套件。明確的舊版開發套件組合（bundle）路徑具備獨立的安裝與引擎檢查；它不會作為遭拒之經檢查發行版本的備援。

安裝收據會記錄未經變更的應用程式 SDK 與酬載、生產者與消費者身分、確切的執行目標以及實體擁有者繫結。即使 SDK 位元組相符，系統仍會拒絕重複使用其他擁有者的收據。準備階段不會評估應用程式模組。已安裝的項目必須先通過其收據檢查，才能進行啟動內省（bootstrap introspection）或指令碼執行；遺失或遭修改的收據無法在無聲無息中將其轉換為開發應用程式。

對於每個節點，所有選定的成品都必須成功安裝並完成遷移，才能發佈新的開機定義。若其中一項準備作業失敗，該節點上的任何候選項目都不會被啟用。先前的成功遷移可能已經提交：這並非跨應用程式資料庫的交易。請使用向後相容的結構描述（schema）變更以及經過驗證的資料庫備份。

發佈作業會保留選定部署範圍以外的應用程式定義、在保留掛勾（hook）的情況下更新明確主機升級合約的發行版本路徑，並透過原子性檔案替換寫入私有開機檔案。節點上的私有註冊快照支援在發佈／註冊失敗後還原先前的組態。多檔案發佈可能會中斷；主機升級飛行前檢查（preflight）會拒絕不一致的組態。組態還原本質上並不足以證明執行中的程序已完成復原（rollback）；請務必檢查應用程式健康狀態與部署結果。

### 在執行中的簽出版本之前預先建置 {#published-source}

假設一個乾淨的已註冊簽出需要維持在修訂版本 A，而其已發佈分支已準備好進入修訂版本 B。對於單一次 `xec update stack-auto` 操作，請在獨立的私有原則中的 `builder` 下放置一個 `publishedSource` 物件。該物件僅接受恰好三個欄位。

| 欄位 | 必要證據 |
| --- | --- |
| `localCommit` | A 的完整 SHA。已簽出的分支、其本機分支參照（ref）與 HEAD 必須一致。 |
| `commit` | B 的完整 SHA，必須是衍生自 A 的不同提交。本機的遠端追蹤參照與遠端所宣告的分支都必須指向 B。 |
| `remoteSha256` | 經核准之擷取（fetch）URL 的小寫 SHA-256，結尾不得包含換行符號。遠端必須只有一個擷取 URL 與一個相同的推送（push）URL。 |

簽發者會從經過驗證的追蹤參照建置一份乾淨的快照，並讓已註冊的簽出及其相依套件保持原位。在分派之前，若任一修訂版本或遠端發生變更，將會阻擋此次更新。在審查、準備、啟用以及回覆遺失後的協調（reconciliation）階段，請保留同一份原則。後續的分支變更無法告訴您已分派的操作是否曾經執行。在做出下一個決定前，請先檢查其收據。

此模式不支援 `--watch`。若要跟隨本機分支，請省略 `publishedSource`。針對後端交接，請另行驗證任何[歷史掛載收據](./backend-handoff.md#historical-mounts)。

### 選擇性測試、簽發者建置與離線套件組合 {#selective-tests-and-issuer-builds}

- **選擇性測試預覽與執行：** 在啟動建置前，先預覽固定修訂版本將執行的測試閘道（gate）：
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  （傳入回傳的 `--test-scope <digest>` 可將建置繫結至該確切選擇；請注意，沒有 `--test-base` 歷史記錄的淺層複製（shallow clone）無法證明受影響集合）。實作選擇性閘道的專案會公開 `scripts/gates.mjs --only=...`。匯入生產者成品的堆疊也可以在 `StackReleaseRequirements` 中強制執行 `release.requiredProducerGates`。
- **簽發者建置與離線登錄檔套件組合：** 使用 `omnitron release build ... --issuer <node-id> --run-id <uuid>` 將發行版本建置委派給已註冊的簽發者節點（或使用 `omnitron release plan-build ... --capture-for --workflow --issuer ...` 檢查建置計畫）。針對無法即時存取登錄檔的 Linux x64 簽發者建置，請透過 `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` 提供經過驗證的離線鏡像。
- **離線網頁子樹與原生 `sourceStamp` 驗證：**
  `inspectReleaseArtifact` 會同時驗證靜態網頁建置的 `subtree: { directory, manifestSha256, artifactSha256 }`，以及原生成品的 `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`（`outputsSha256`）。
- **內嵌（vendored）SDK 採用與復原準備：** 使用 `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` 內嵌一個乾淨的 Omnitron 修訂版本，並透過 `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` 採用它。在將消費者堆疊切換至新的登錄檔 SDK 發行版本前，請使用 `omnitron sdk registry --prepare <candidate> --previous <checkout> --check` 準備其復原快照。

### 不可變靜態資源集區 {#immutable-static-asset-pools}

為了防止使用者在跨越前端部署期間保持分頁開啟時發生 `ChunkLoadError`，請將先前的雜湊資源保留在主機位於 `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` 的不可變資源集區中：

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json
```

每個請求都會宣告 `(project, stack, app)` 擁有者以及完整目錄的 SHA-256 資訊清單。發佈作業會拒絕位元組內容不同但 URL 衝突的情況，記錄一份持久性的待處理資訊清單以供當機復原使用，並針對不存在的資源回傳帶有 `Cache-Control: no-store` 的真實 `404` 回應（絕不回傳 SPA HTML 備援頁面）。伺服器端部署指令碼可使用來自 `@omnitron-dev/omnitron/operations` 的 `RemoteDeployer.carryPreviousBuildForward`（限定於擁有者範圍）、`immutableAssetsRoot(owner)` 與 `publishLocalAssets`。

### 在舊站台仍提供流量服務時暫存閘道器 {#prepare-gateway}

對於直接閘道器，請在**首次**交付 Files 時請求暫存。從已完成建置且具備已審查應用程式原則的控制器簽出開始，於準備階段暫停，以便在切換前檢查結果。

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

準備階段會在原始站台維持上線的同時驗證候選目錄樹。現有的準備狀態會保留其原始輸入。在啟用時，`preserve` 轉換會檢查執行中的基礎架構以及經過審查的來源與目標目錄樹。退回（return）操作也會檢查選定的世代（generation）。

若發行版本變更了其中一個現有的 OpenResty 模組，雙方對等節點都必須支援 `--stage-gateway-lua`。請在首次準備時將其與 `--stage-direct-gateway` 一併包含。已掛載目錄樹中僅允許變更一個模式為 `0644` 的一般 `lua/<name>.lua` 檔案。該目錄必須在同一個閘道器容器中保持唯讀掛載。

在保留停止（retained stop）期間，接收端會驗證掛載的位元組、測試組態，並在驗證通過後允許一次重新載入。它必須在同一個 master 程序下觀察到穩定的替換 worker 程序。若遺失回覆或 worker 發生漂移（drift），請保留兩個建置、停止記錄與接收端日誌。在進行下一個動作之前，請先協調該次操作，切勿重複執行重新載入。

若直接閘道器上傳在發佈前遭到拒絕，接收端 CLI 會以 `GATEWAY_UPLOAD_REFUSED` 結束並保留接收端日誌，同時不會修改線上選取器或執行中的應用程式。控制器與接收端 CLI 皆可審查單次僅限靜態內容的重試：

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

在審查與重試時請省略 `--stage-direct-gateway` 與 `--stage-gateway-lua`；Xec 會從準備日誌中復原原始的暫存輸入。審查作業會驗證原始請求、接收端上兩個已安裝的應用程式目錄樹、線上選取器以及拒絕證據（協定 1 會檢查單一未經更動、且符合封存檔大小與 SHA-256 的遭拒上傳；協定 2 會驗證具型別的拒絕封緘）。重試作業僅會暫存靜態目錄樹，不會重新安裝應用程式、切換選取器或重新載入閘道器。

針對保留容器的本機工作目錄樹堆疊，請參閱[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway)，以依據 Git 提交與線上掛載的檔案來審查並證明單一的本機 `lua/*.lua` 變更。在沒有作用中基礎架構監控器的已停用本機堆疊上進行冷啟動後，請先使用 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` 審查保留的容器（此命令會標記 `coldGateway: true` 並需要明確的 `--review <digest>` 以記錄 `retainedGatewaySha256`），接著執行 `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`。確認冷啟動閘道器會使應用程式保持停止狀態（`savedStart: null`、`launch: "separate-review-required"`），且不會授權啟動、SDK 更新、備份或資料庫遷移。

`omnitron fleet publish-assets` 會個別保留不可變的公開資源。請選擇一個節點 ID 或 `--local`，並透過 `--request` 提供擁有者與固定的來源清單。收據會回報新增與重複使用的檔案。這可讓舊的雜湊區塊在切換期間仍可供瀏覽器存取。

部署協定會使用以已註冊服務帳號執行的隱藏接收端命令，並在發佈前搭配私有的 `0600` 封存檔描述子（`O_CREAT|O_EXCL|O_NOFOLLOW`，上限 512 MiB）與描述子身分檢查：`omnitron fleet verify-published` 用於驗證兩個已安裝的應用程式目錄樹與擁有者證據；`omnitron fleet probe-static` 用於檢查服務帳號與私有鎖定目錄；`omnitron fleet receive-static` 透過 stdin 串流並驗證封存檔；`omnitron fleet review-static` 以唯讀方式檢查拒絕證據；`omnitron fleet select-static` 檢查或切換直接選取器；而 `omnitron fleet gateway-operation` 則處理已核准的發佈作業。請執行經過審查的部署工作流程，而非手動呼叫這些背景程式。請參閱[主機升級指南](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-UPGRADES.md)。

針對需要暫存相容之同 SDK 退回發行版本（`xec recovery-handlers`）、驗證歷史登錄檔遷移程式（`reviewRegistryCliRelease`）以及協調已註冊 PostgreSQL 資料擁有者（`xec migrate-release`）的疊加式 PostgreSQL 遷移，請參閱[經過審查的疊加式 PostgreSQL 遷移](./migrations.md#reviewed-additive-postgres-migrations)。

### 驗證下一次守護程序啟動 {#verify-daemon-startup}

在受控的守護程序（daemon）升級之前，Omnitron 會將目前提供服務的清單與全新守護程序將從磁碟載入的組態進行比對。若缺少應用程式或存在過時的發行版本路徑，飛行前檢查會在停止守護程序前失敗。分叉（forked）守護程序實際使用的 Node 執行檔會被擷取並重複用於受控重新啟動，而不會變更主機的全域 Node 連結。Systemd 升級會保留所擷取單元（unit）的執行時期繫結。還原後必須通過應用程式專屬的健康檢查。

沒有執行時期的新節點預設會使用 Node 22.23.4。部署作業不會在全域範圍替換現有的執行時期。升級同時執行其他軟體的主機時，請檢查應用程式引擎相容性，並使用明確限定範圍的執行時期或監督程式（supervisor）組態。
