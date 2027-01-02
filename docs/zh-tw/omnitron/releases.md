---
id: "zh-tw/omnitron/releases"
slug: "/zh-tw/docs/omnitron/releases"
title: "發布與驗證"
description: "從固定的專案與執行時期提交進行建置、驗證成品、在堆疊上進行認證，並保留復原路徑。"
locale: "zh-tw"
canonicalId: "omnitron/releases"
canonicalSha256: "5ddac7f63569c6ef"
---

# 發布與驗證 {#releases-and-verification}

`omnitron release` 將建置成品與部署成品分離。一個發布會記錄用於建置其應用程式的**專案提交（project commit）**與 **Omnitron 提交（Omnitron commit）**。建置會在乾淨的複製版本中執行，並儲存其閘門（gates）、成品與資訊清單。

## 本地 SDK 開發與登錄檔部署 {#local-sdk-development-and-registry-deployments}

為您的工作區[設定套件登錄檔](../getting-started/package-registry.md#project)。為建置執行器提供獨立的讀取權限。在建立發布前，請先驗證固定的版本是否皆可使用。

在您的 pnpm catalog 與產生的登錄檔鎖定檔案中，提交確切的平台版本。若搭配本地框架簽出版本，`omnitron sdk init` 會為取用端儲存庫準備一個小型 pnpm hook。請提交該 hook 及其更新後的鎖定檔案。在切換工作樹應用程式的已安裝相依套件之前，請先停止這些應用程式。從取用端工作區執行：

```sh
omnitron sdk dev /work/framework --stack dev
```

該指令會建置所選套件，並驗證它們在各工作區匯入端之間的實體解析結果。`.omnitron/dev-sdk` 下的私人設定檔會將本地覆寫設定與 pnpm 鎖定檔案提供給一般安裝指令、測試指令及 IDE 使用。在編輯平台程式碼期間，請保持該指令持續執行。它會監看原始碼變更、等待建置成功，接著重新整理具名本地堆疊中已啟用監看原則且受影響的線上應用程式。Vite 前端可以透過其正常的 HMR 路徑提供所選套件已建置的模組。若省略 `--stack`，則由您自行控制應用程式的重新載入。使用 `--no-watch` 可單獨安裝該設定檔。若要恢復執行，請使用 `omnitron sdk dev --stack dev`。已儲存的選擇會持續保留，但監看器是一個前景程序：當該指令結束時即會停止。

變更選擇時，會先將目前的相依套件安裝內容與建置輸出保留在 `OMNITRON_DEV_CACHE` 中。此復原副本獨立於應用程式資料庫備份之外：它讓 `sdk recover` 能夠精確還原先前的 SDK 位元組，而無需重新建置或再次進行相依套件解析。請將快取置於具備足夠空間（以容納所回報之保留位元組大小）的開發磁碟區上。當選擇已處於作用中狀態時，明確的單次重建或經審查的啟動同樣會保留一份復原副本。不過，命中 Turbo 快取仍可能會替換輸出目錄中的檔案。

對於 `8 MiB` 或更大的 `node_modules` 樹狀結構，開發與登錄檔復原快照會使用 **SDK 復原映像檔格式 1**——包含兩個私人檔案（`data` 作為循序串流，以及 `index` 用於記錄逐頁 SHA-256 摘要、檔案摘要、權限模式、時間戳記、目錄與符號連結）。還原格式 1 的快照需要支援映像檔格式 1 的 CLI（先前的目錄快照仍可讀取）。`omnitron sdk dev --prepared` 會並行讀取即時安裝內容與復原映像檔，而 `preflightRuntimeRegistrySdks` 則會預先檢查 Git 狀態、並行驗證最多兩個 SDK 根目錄，並在各讀取器之間共用具決定性的已解析封存檔證據（`archiveScope`）。

自 Omnitron 0.4.13 起，每一行 SDK 進度訊息都會指出下一個階段，並顯示已完成階段的耗時以及總經過時間。盤點會量測所選檔案。保留會複製檔案並檢查複本。驗證會重新檢查原始檔案並儲存復原證明。所回報的 MiB 數值涵蓋相依套件與產生的輸出。

檔案讀取、輸入檢查、收據雜湊、封存檔驗證與獨立複製皆以有界並行方式執行（跨共用通道並行複製同層級目錄樹、針對非平凡目錄樹使用可取消的 worker 執行緒計算雜湊，以及在驗證已安裝框架封存檔期間共用檔案描述子配額）。進度列在 `retain` 期間最多每 2 秒回報一次已完成的一般檔案數、符號連結數與邏輯 MiB，並在 `verify` 時回報一次（涵蓋包含已捨棄快取候選項目與複製檔案在內的邏輯位元組，而非實體磁碟使用量）。該證明會以具決定性的順序記錄內容、權限模式與符號連結。若複製失敗，所有作用中的寫入器都會在私人暫存目錄被移除前完成作業。復原作業會拒絕無法確認所有權的外部編輯或中斷的寫入。在進行復原前請先停止原始碼取用端；逾時並不代表舊的寫入器已經停止。

對於刻意停止的工作樹堆疊，請先確認其上次停止時保留了基礎設施。針對該已停止狀態取得新的啟動審查，然後將其摘要提供給 SDK 監看器：

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

監看器會建置 SDK 並為該次停止請求一次啟動。第一批經確認的應用程式世代會建立 SDK 收據。若遺失回覆，請先檢查回報的狀態再重試。自行管理 HMR（`watch: false`）的應用程式會分開回報。若要執行單次經審查的啟動，請加上 `--no-watch`。

`omnitron --json sdk status` 會回報目前的來源與已驗證的匯入數量。加上 `--explain` 可執行離線診斷，在不接觸執行擁有者（`admission: "not-checked"`）的情況下，比較本地登錄檔中繼資料、簽出修訂版本／目錄樹、鎖定檔案／輸入、已解析的 SDK 版本與 `previous.identity`（將較舊的 macOS 收據識別為 `device-changed-without-uuid`——新版 macOS 收據會繫結 APFS 磁碟區 UUID 與 inode，使重新掛載後仍可驗證，而 `verifyPreparedRegistryInputs` 支援從較舊的裝置編號收據進行遷移）。
加上 `--stack dev` 可針對執行擁有者目前的世代檢查現有收據，包含透過經審查之本地執行時期準備期間所記錄的唯讀 `registrySdk` 基準來驗證一連串已接受的 `local-sync` 執行時期更新（該基準會將已連結的 `registeredPath` 邊界解析至其實體 `root`，且絕不會變更安裝收據或授權 SDK 選擇／復原）。
若要在未觸及任何其他堆疊的情況下，針對未變更且已接受的登錄檔 SDK 確認一次全新的 `preserve` 啟動（或僅限於已宣告 `staticCheckoutFiles` 的變更），請執行
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
（或 `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`）。
`sdk reattest` 與 SDK 轉換中的取用端儲存庫修訂版本接受符合 `--show-object-format=storage` 的完整小寫 Git 物件 ID，格式可為 **SHA-1（40 位十六進位字元）** 或 **SHA-256（64 位十六進位字元）**——縮寫雜湊與標籤會被拒絕，轉換或靜態審查中的兩個簽出版本必須使用相同的取用端物件格式，而框架／執行時期修訂版本（`--omni-commit`、`--reader-commit`、`framework`）仍維持 40 字元 SHA-1。
在執行 `sdk registry --prepare/--check/--review` 期間檢查固定了不同 pnpm 版本的對等本地專案時，請將 `OMNITRON_SDK_INSPECTION_PNPM` 設定為絕對路徑的 pnpm 可執行檔路徑。在**首次**設定作用域的登錄檔轉換（使用 `--prepare` 或 `--prepared --start-stopped` 且無先前 SDK 啟動收據的 `omnitron sdk registry --previous-registry-artifacts --stack <name>`）時，規劃器可以在對最多 16 個 `dist/**/*.js` / `dist/**/*.d.ts` 檔案（總計 `<= 8 MiB`）執行嚴格的記憶體內精確 LF 文字替換驗證後，保留一個位於 `patches/<name>.patch`（一般 Git blob `<= 1 MiB`、由 `pnpm-workspace.yaml` 參照並在鎖定檔案中以 SHA-256 固定）且已提交的確切 `@omnitron-dev/prism@<semver>` 修補檔以供回滾；已驗證的修補檔會出現在 `plan.before.rollbackPatch` 下（並受審查摘要涵蓋），而候選發布必須遷移至不同的 `@omnitron-dev/prism` 版本與框架提交，且**不得**包含任何 `@omnitron-dev/*` 修補檔。請參閱
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/SDK-REATTEST.md)。
停止使用 dev SDK 的應用程式後，請選擇符合專案鎖定檔案中散佈方式的指令。

| 專案散佈方式 | 從開發狀態返回 | 驗證方式 |
| --- | --- | --- |
| npm 套件 | `omnitron sdk registry` | 已安裝版本與 SHA-512 須符合凍結的登錄檔鎖定檔案。 |
| 已提交的 SDK 封存檔 | `omnitron sdk vendored` | 封存檔 Git blob、鎖定檔案雜湊、已安裝套件檔案與遞移框架相依套件皆須相符。 |

在根套件資訊清單中將 `omnitron.release.frameworkInput` 設定為 `"registry"` 或 `"vendored"`，即可要求發布建置使用該輸入來源。對於 vendored 發布，請使用 `--omni-commit` 提供完整的框架修訂版本，並提供原始碼儲存庫以便重現建置。建置器會在安裝專案前檢查封存檔。若散佈方式切換遭到中斷，請使用 `omnitron sdk recover`。

## 重建成品 {#rebuilding-an-artifact}

目標建置會解析與背景服務相同的堆疊名稱。它會從乾淨簽出版本中已註冊的目錄讀取 `omnitron.stacks.json`，接著套用生態系統檔案中的宣告，並在名稱衝突時以生態系統檔案優先。成品選擇、資料庫遷移程式與閘道靜態檔案都會使用該解析後的對應表。無效的堆疊檔案會導致建置停止。

請註冊包含生態系統設定的目錄。建置器會在所選提交處複製整個儲存庫，並從其已註冊路徑讀取此設定。從該處起，它會向上尋找直到儲存庫根目錄為止最接近的已提交 `pnpm-lock.yaml`。該鎖定檔案所在的目錄掌管相依套件安裝、工作區建置與閘門。巢狀設定可以共用 monorepo 的鎖定檔案。資訊清單會在 `project.directory` 中記錄其相對路徑。

請將 `@omnitron-dev/titan` 宣告為每個啟動引導應用程式的執行時期相依套件。在封裝期間，建置器會在已安裝的應用程式相依圖中解析其公開進入點。若 Titan 相依套件僅由父工作區提供，則會在寫入封存檔前於此檢查失敗。

請使用已簽入的鎖定檔案及其固定的套件管理器，從乾淨的專案與框架提交進行建置。乾淨框架套件中的建置時間戳記即為提交時間；發布記錄則會記錄建置實際執行的時間。不含 Git 中繼資料的原始碼匯出檔可以提供整數 Unix 秒數的 `SOURCE_DATE_EPOCH` 作為建置時間戳記。CI 會比較兩個獨立編譯與封裝之封存檔的 SHA-256，並驗證變更檔案內容或可執行權限時會使雜湊值隨之改變。

相同的封存檔雜湊值僅代表所交付的位元組相同。它們本身並無法識別執行中的程序，也無法證明為 macOS 建置的原生相依套件能在 Linux 上執行。檢查堆疊時，請使用啟動收據與目標環境的執行時期。

### 選擇建置儲存空間 {#choose-build-storage}

原生建置器、發布目錄、成品檢查與清理作業都會使用相同的 `OMNITRON_RELEASES_DIR`。若未設定，發布將存放於 `$OMNITRON_HOME/releases`（預設值：`~/.omnitron/releases`）。請在控制器與 CLI 的環境中設定此變數，以將原始碼簽出版本、已安裝的建置相依套件、記錄檔與成品放置於專用磁碟上。

請先在已掛載的建置磁碟上建立目錄。例如：

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

發布目錄必須是絕對路徑且已存在。無法使用的磁碟會導致作業失敗；Omnitron 不會建立替代掛載路徑，也不會退回使用系統磁碟。暫存建置輸出會使用作業系統暫存根目錄（macOS/Linux 為 `TMPDIR`，Windows 為 `TEMP`/`TMP`）下的唯一私人目錄。每個子程序都會取得該私人目錄；正常完成、失敗與取消時都會將其移除。建置程序若異常終止，可能會留下暫存資料。當測試會建立 Unix socket 時，請保持暫存根目錄路徑簡短。`--keep-source` 會保留原始碼簽出版本，但不會保留暫存檔案。

儲存空間的選擇屬於主機層級設定。單次建置的環境覆寫無法變更這些路徑。變更目錄並不會遷移現有的發布目錄：請保留其成品與註冊資訊，並與進行中的建置及部署協調任何搬遷作業。執行中的控制器必須透過其正常且經審查的啟用流程接收相同的設定。

### 驗證獨立的工作複本 {#qualify-a-separate-working-copy}

在每個簽出（checkout）中使用專案鎖定的 Node 目標與 pnpm 版本安裝相依套件。請保持 `verifyDepsBeforeRun: error`。將整個 `node_modules` 符號連結至另一個簽出複本，同時也會重複使用該簽出複本的工作區狀態與連結；單憑相符的鎖定檔案（lockfile）並不足以使其成為此簽出複本的安裝環境。請改為共用套件管理器的[內容定址儲存區](https://pnpm.io/symlinked-node-modules-structure)。在全新的簽出複本上，請正常執行專案宣告的檢查：

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

當儲存區已包含所有必要套件時，請在安裝時使用 `--offline`。缺少任何套件都視為先決條件失敗。請保持鎖定檔案、封存檔完整性檢查以及允許的建置指令碼（build scripts）完整無缺。直接執行底層測試二進位檔有助於診斷失敗原因，但並不能證明正常的套件管理器進入點已通過檢查。原生相依套件（native dependencies）必須與選定的 Node、作業系統及架構相符。

工作複本的檢查僅涵蓋該次執行期間存在的檔案。若要發佈正式版本，請提交預期的原始碼並使用現有的建置器（builder）。它會建立全新的複製（clone）、從凍結的鎖定檔案安裝，並記錄宣告的關卡（gate）與產物（artifact）。對於內建（vendored）的框架封存檔，請提供其完整的原始碼修訂版本及包含該版本的本地儲存庫；建置器會重現並驗證其位元組。重現過程會執行框架宣告的 `pnpm run build`（包含任何輔助產生／宣告步驟），並停用 Turbo 快取讀取。它不會以部分任務清單代替。在應用程式安裝或執行關卡之前，其結果必須與每個已提交封存檔的 SHA-512 相符。本地 Git 儲存庫是受支援的來源，不需要推送（push）。

目前的 SDK 套件建置會從工作區鎖定檔案解析編譯器。對於歷史版本的 SDK，請在隔離建置器的 `PATH` 中保留該修訂版本所需的建置工具。若其建置指令碼會呼叫 `npx`，請包含與所鎖定 Node.js 發行版捆綁的 npm CLI。在驗證完整發佈版本之前，請先於相同映像檔、相同 `PATH` 與網路政策下執行該套件宣告的建置。完整建置的回執（receipt）會識別產生的產物。

隔離的控制器（controller）目錄可讓驗證登錄與輸出遠離正在執行之控制器的登錄檔（registry）。請為該次嘗試建立一個全新目錄、保持其守護程序（daemon）處於停止狀態，並對兩個指令使用相同的目錄：

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

登錄包含 `omnitron.config.ts` 的目錄（該目錄可位於 monorepo 的巢狀結構中）。請透過工作區 `package.json` 中的 `omnitron.release.gates` 或其現有的 `scripts/gates.mjs`（必須是所鎖定提交中的常規 Git blob）來宣告關卡，切勿同時使用兩者。選用的 `omnitron.release.gateTimeoutMinutes` 會將宣告的 `omnitron.release.gates` 名稱對應至整數分鐘的期限（`1..1440`，預設為 `120` 分鐘，記錄於每個 `GateOutcome.timeoutMs` 中）。建置器會在安裝後且於**每個**關卡指令碼執行前，針對所鎖定的 Git 提交驗證 `package.json` 的關卡名稱、逾時設定、`omnitronEsbuildRecovery` 的 Git 輸入與指令碼主體（以及 `scripts/gates.mjs` 的存在與類型），以確保生命週期掛鉤（lifecycle hooks）無法在簽出後竄改關卡政策。若兩者皆未設定，資訊清單（manifest）會記錄為 `not-run`；產物本身並非測試通過的證據。`OMNITRON_HOME` 僅隔離控制器狀態，不會隔離測試資料庫、應用程式連接埠或外部服務。請為專案的檢查分別設定這些項目。

### 保留套件管理器解析語意 {#keep-package-manager-resolution-semantics}

經過檢查的發佈版本會保留從其凍結鎖定檔案安裝的生產環境相依性圖譜。建置重複使用（build reuse）機制會對有效的 pnpm 覆寫規則、其順序以及本地覆寫封存檔內容進行雜湊計算。因此，限定版本的檔案、別名（aliases）、特定父項目的選擇器（selectors）以及相依套件移除項目，皆會參與相同的建置身分識別，而不會被轉換為其他套件管理器的規則。在相同路徑下變更封存檔位元組會使重複使用失效；而在另一個暫存路徑下的相同簽出複本則不會。本地覆寫封存檔必須保留在選定的工作區內，並維持其經驗證的位元組。

可使用 npm 安裝的原始碼套件組合（source bundle）則是另一種輸出格式。其支援的覆寫形式較為有限。具體而言，pnpm 的 `parent>child` 僅針對直接子套件，而 npm 的巢狀覆寫同時會影響更深層的後代套件。Omnitron 會拒絕不支援的轉換，而不是擴大其影響範圍。限定版本的本地封存檔同樣需要經過檢查的發佈路徑：

```bash
omnitron release build <project>
```

這會為選定的目標封裝經過驗證的已安裝相依圖譜，並不會放寬原始碼、鎖定檔案、封存檔或執行時期準入檢查。請參閱原生的 [pnpm 覆寫語意](https://pnpm.io/settings/dependency-resolution#overrides)與 [npm bundle 覆寫語意](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)。

### 將儲存庫身分識別與憑證分離 {#keep-repository-identity-separate-from-credentials}

儲存庫位址會在 CLI、Console 與匯出的資訊清單中成為公開的建置出處（provenance）。請使用 Git 憑證輔助程式或 SSH agent 進行身分驗證。發佈建置會在複製或記錄這些位址之前，拒絕包含 HTTP 使用者資訊、密碼、查詢參數或片段（fragments）的遠端 URL。一般 SSH 使用者名稱與本地儲存庫路徑仍受支援。

現有不安全或格式錯誤的資訊清單會回報為 **invalid manifest**，並附上安全的拒絕原因；它不會被呈現為未完成的建置。目錄（catalog）會保留其原始中繼資料不予公開，包括內嵌的產生者資訊清單。準入檢查會驗證相同的身分識別，且不會變更其鎖定的位元組。請還原經驗證的原始資訊清單，或使用不含憑證的遠端位址建立新發佈版本；編輯已選取的資訊清單會使其摘要（digest）失效。

### 獨立的專案操作 {#independent-project-operations}

專案團隊可以從 CLI 或 Console 中的 **Releases → Build** 提交控制器建置。兩者都會提交至相同的 Netron 服務。傳回的工作 ID（job ID）會在各用戶端之間識別該項作業。關閉用戶端後，工作仍會繼續在控制器監督下執行。

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

執行 `omnitron --json release preflight` 可檢視已安裝的工具、建置插槽（build slots）以及發佈支援狀態。Console 建置對話方塊會讀取相同的功能資訊，並相容於僅有單一獨占建置器的舊版控制器。不同專案可以同時建置。重複提交的作業將會被拒絕，並傳回現有的工作 ID。請使用該 ID 追蹤或取消工作。控制器預設最多啟動兩個建置，或在單核心 CPU 建置器上啟動一個。請在執行個體組態中設定 `releaseBuildConcurrency`，以配合 CPU、記憶體、磁碟與測試服務的容量。後續專案會依提交順序排隊等候。取消排隊中的工作會在安裝或執行之前將其移除。每個執行中的工作都有其專屬的原始碼目錄、日誌、程序群組與取消訊號。

排隊中與執行中的工作會顯示於專案的 **Releases** 檢視頁面。全域工作區則會顯示跨專案的活躍工作。操作員（Operators）可以取消單一工作；檢視者（Viewers）可以檢視其進度。覆寫環境變數需要管理員存取權限。工作歷程記錄會保留環境變數名稱並省略其值。控制器重新啟動後，最終資訊清單會復原該結果。未完成的工作會被標示為已中斷（interrupted），並可供檢視。請使用新的提交來重試該作業。

#### 部署已驗證的發佈版本 {#deploy-a-qualified-release}

請在與執行目標相符的機器上進行建置，包括 Node 執行檔、ABI 與 libc。前景 `release build` 進入點支援在沒有運作中控制器的情況下，於隔離的 CI 建置器上執行。已設定的共用 S3 相容發佈儲存區（release store）可在建置器與控制器之間傳遞已驗證的發佈版本。索引會在所有位元組均已送達後發佈。目前的寫入器會依 SHA-256 定址每個酬載（payload），並使用條件式 S3 PUT 提交格式 2（format 2）索引。在相同 ID 下進行不同建置的並行發佈者，無法覆寫勝出的酬載。針對同一建置的並行量測結果會與目前索引合併。讀取器在安裝發佈版本之前，會先驗證每個酬載與資訊清單。

在啟用格式 2 寫入之前，請先升級會發佈至共用儲存區或從中提取的控制器。目前的讀取器也接受格式 1。未變更的舊版索引會維持為格式 1；更新其內容或發出修復指令時，則會發佈經過驗證的格式 2 快照。已安裝的應用程式會使用其本地選取項目。S3 端點必須支援條件式 PUT 與強式 ETag（strong ETags）。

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

當控制器宣告已設定的目的地時，**Releases → Build a release** 會提供 **Publish verified build to shared store** 選項。兩個用戶端都會提交相同的工作。發佈程序會在所有關卡通過且要求的產物建置完成後開始。最終回執會包含索引 SHA-256。若控制器遺失了回覆，請檢視該工作並使用 `release push <id>` 核對並完成已建置的發佈版本。隔離的建置器仍可執行前景建置，並從已設定的機器使用 `release push` 發佈其經過檢查的目錄。

**Releases → Deploy** 與堆疊（stack）的發佈對話方塊皆接受目錄選取項目或確切的發佈版本 ID。初始檢查為唯讀。**Fetch and verify** 會將缺少的發佈版本傳輸至控制器目錄中，並重複執行目標準入檢查。準備階段也會為本地堆疊暫存已安裝的封存檔。在不同堆疊上請求同一缺少發佈版本的操作員會共用該次下載。未完成的本地目錄會保持原狀以供調查。明確執行的 `stack start --release` 可自行從已設定的儲存區提取。自動恢復則使用已安裝的選取項目。

在啟動期間，互動式 CLI 與 Console 會顯示選定專案、堆疊與發佈版本不斷變化的節點與應用程式觀測結果。在執行繼續進行的同時，對話方塊仍可開啟該堆疊。傳輸完成或進度摘要（progress feed）無法使用，並不代表啟動已結束。部署完成後，請檢視啟動回執與應用程式就緒狀態。復原（rollback）會透過相同的準入與啟動操作來使用先前已驗證的發佈版本。當資料庫遷移變更了持久化資料時，請檢查資料庫相容性並保留該堆疊專屬的復原點。

建置插槽與部署租約（deployment leases）各自保護不同的資源。在互不重疊的節點上，專案可獨立進行部署。不可變部署（immutable deployments）在共用節點上最多會等待五分鐘，以待已識別的寫入器完成。請在堆疊宣告中將 `settings.deploymentLeaseWaitSeconds` 設定為 0 到 1800。設為 0 會立即回報資源競爭。`stack progress` 與 Console 部署檢視頁面會顯示佔用中的節點以及持有該租約的堆疊。等候期間會釋放其他已取得的節點。發生競爭後，在首次異動之前會進行新的準入檢查。未解決的遠端指令需要進行檢查。對於不可變部署，所有目標節點皆須處於可連線狀態，才能取得其租約。

控制平面（control-plane）設計文件中說明了共用主機的所有權邊界與失敗情境。[多專案部署稽核與設計](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### 檢查遷移來源 {#inspect-migration-provenance}

應用程式成品會在 `artifacts[].packageSource` 中記錄其所屬的 Git 套件。`migrations` 對應表會識別已追蹤的遷移檔案；`migrationPrograms` 則會識別明確宣告的進入點模組，包含檔名未含有 `migrations` 的登錄檔（registry）。

每個已宣告的項目都會記錄原始碼路徑、Git blob 與 SHA-256，以及來自實際打包閉包（packed closure）的編譯後路徑與 SHA-256。建置器會使用與部署相同的資料庫擁有權與堆疊覆寫設定。指定 `--for <stack>` 時，它會記錄該堆疊的宣告；未選取堆疊時，則會合併已設定的堆疊，並拒絕互相衝突的繫結。它會在不求值執行應用程式或遷移程式碼的情況下，驗證實體檔案與已提交的原始碼位元組。

程式來源記錄並不代表已證明哪些遷移曾在資料庫中執行，也不會盤點每一個匯入的原始碼檔案。新增遷移時，登錄檔可能會隨之變更；其指紋（fingerprint）與不可變的遷移檔案對應表是分開的。共用的 Kysera 執行器仍負責比對已套用的遷移主體與資料庫歷史記錄。匯入的應用程式會保留產生者的記錄。較舊成品中缺少記錄代表**未知（unknown）**，而空的遷移檔案對應表並不證明不存在遷移程式。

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

請從已審閱的版本選取項目中獨立取得 `trustedManifestSha256`，不要依賴受檢查的存放區。回傳結果包含取用端成品、其原始產生者與目標環境、已驗證的閉包，以及每個請求檔案的大小與 SHA-256。可使用 `releasesRoot` 覆寫預設存放區。

檢查流程會重複使用版本載入、受限解壓縮與完整閉包驗證機制。它可接受與檢查機器不同的目標環境，且絕對不會匯入應用程式程式碼、啟動擁有者（owner）或記錄安裝。請求的檔案必須是實體的一般成員檔案。雜湊計算採用串流處理；啟用 `includeContents` 時，每個檔案最多限制為 4 MiB，每次請求最多限制為 16 MiB。除了啟動進入點之外，每次最多可請求 64 個檔案。無論成功或失敗，私有暫存複本都會被移除。現有完整樹狀結構驗證器的資源限制仍然適用。

這僅能證明封存檔相對於受信任資訊清單（manifest）的完整性，並不代表具備部署權限、已通過發佈關卡、應用程式行為正確或遷移安全無虞。未記錄已編譯啟動進入點、閉包或目標環境的舊版封存檔將遭到拒絕。共用載入器會驗證所選版本中的所有封存檔，因此若同層級的其他成品缺漏或損毀，檢查也會遭到拒絕。

### 符合執行目標 {#match-the-execution-target}

經過檢查的應用程式封存檔包含其編譯後的程式碼、正式環境相依套件、已安裝的選用套件以及已解析的同級相依套件（peer dependencies）。請使用目標作業系統、架構、Node 二進位檔與 libc 來建置它。`omnitron release show <release>` 與 **Releases → Built with** 會顯示該目標資訊。較舊的資訊清單會顯示 *Target not recorded*。JSON 輸出也會包含 Node 執行檔摘要（digest）。

應用程式擁有其完整的 SDK 與啟動配接器（bootstrap adapter）。本機與遠端安裝會保留相同的封存相依圖：套件位元組、同級相依套件、選用相依套件與模組識別資訊皆維持建置時所准許的狀態。獨立更新的擁有者會提供程序監督與確切的 Node 執行檔；它不會取代應用程式的 Titan 或 Omnitron 套件。應用程式 SDK 提交版本與擁有者提交版本屬於彼此獨立的識別身分，兩者可以不同。

兩種路徑皆使用相同的受限封存解壓縮與閉包驗證機制。在執行之前，它們會驗證封存檔摘要與大小、已編譯的啟動進入點、私有套件圖、完整酬載、目標環境以及允許的 Node 選項。經過檢查的傳遞流程會離線執行，不會安裝相依套件或重新繫結相依圖。若發生不相符，系統會拒絕該操作並回報原因；請針對所需的目標環境重新建置，或修復已宣告的輸入項目，而不要直接修改已安裝的封存檔。

遠端准入與經過檢查的傳遞皆使用相同的已驗證原生擁有者探針（native owner probe）。它會驗證已註冊的監督器、存活程序、密封執行時期（sealed runtime）以及私有的 Netron 常駐執行協定 1。該探針會使用擁有者實際的 Node 執行檔來量測目標環境，完全獨立於控制器與 SSH 登入 Shell。准入檢查會將平台、架構、Node 版本、原生 ABI、執行檔 SHA-256 與 libc 與每個成品的產生者進行比對。相同的框架提交版本無法替代這項佐證；不同的框架提交版本則屬合法情況。

接收端後端會從其受認證的執行時期提供解壓縮器；擁有者則提供執行繫結。在傳遞、註冊與啟動之前，系統會檢查擁有者 ID、PID 與控制器 epoch。若遇到未知協定、耦合的守護程序或已變更的授權，操作將會遭到拒絕。這些檢查保留了既有的角色與接收端隔離（recipient-fencing）要求；它們並非跨節點的交易操作。較舊的擁有者可以執行應用程式自身相容的 SDK，而無需宣告支援較新的啟動回執（launch-receipt）功能。

選用的 `NODE_OPTIONS=--max-old-space-size=<MiB>` 設定必須與封存檔中記錄的值相符。額外的模組路徑、載入器與預先載入項目（preloads）無法接受認證。版本啟動驗證會以受限批次檢查 Git 樹狀結構，凍結應用程式驗證會在單次掃描中計算 `treeSha256`（而傳統啟動方式會跳過多餘的預先內省驗證），且在啟動後，擁有者會驗證應用程式進入點、執行時期與已安裝的檔案樹。啟動回執讓 CLI 與 Console 能區分傳遞歷史記錄與程序實際正在執行的版本。

### 在回應遺失後解讀遠端啟動 {#remote-start-evidence}

連線中斷會留下兩個各自獨立的問題：接收節點是否已經啟動應用程式？控制器能否確認目前正在執行哪個版本？在重複執行啟動之前，請先檢查接收端的啟動回執、上線應用程式數量以及應用程式健康狀態。

在 SSH 回應遺失後，控制器可以讀取接收端的作用域診斷資訊。它能區分待處理結果、逾時、守護程序連線中斷以及組態變更。部分啟動的結果可能會包含已上線的應用程式數量。原始 CLI 輸出則會保留在接收節點上。

當唯一尚未完成的檢查僅為首次 Docker 健康狀態探測時，佈建程序最多可等待兩分鐘。在安裝應用程式之前，它會檢查相同的容器識別資訊與完整的佈建結果。

### 釘選本機堆疊 {#pin-a-local-stack}

本機堆疊可以將其應用程式程式碼與開發人員的工作複本（checkout）分開管理。其選取的版本會識別未來啟動時所使用的封存檔與資訊清單。已註冊專案的組態仍會提供其工作目錄、環境、資料位置與基礎架構設定。從未選取過版本的堆疊會繼續從其工作樹（working tree）啟動。

准入檢查會將組態的原始碼輸入項目與版本提交記錄進行比對。相對匯入可能會存取同一存放庫中任何位置的同層級組態或共用檔案；這些檔案與隨附的組態目錄皆會參與檢查。使用到的符號連結（symbolic link）與其解析後的目標會同時參與檢查：僅變更連結本身無法在目前位元組相同的情況下暗中選取另一份組態。每一個使用到的連結（包含目錄路徑中的連結）都必須受到追蹤；其解析後的目標必須保留在同一存放庫內，且不得為被忽略的原始碼輸入項目。相同的規則也適用於隨附組態檔案所使用到的連結。未受追蹤或逸出存放庫範圍的連結、被忽略的目標、存放庫外部的匯入程式碼，以及位於沒有獨立已驗證繫結之 Git 子模組內的原始碼，皆會導致准入遭拒。

輸入清單盤點錯誤會中止準備作業，而不會暗中縮減受檢查的檔案集合。一般的已忽略執行時期檔案（例如由組態明確讀取的本機端密鑰）仍屬於執行時期輸入項目，其位元組不會針對版本提交記錄進行驗證。這項例外並不會讓被忽略的匯入程式碼，或受使用符號連結所指向的被忽略目標成為可准許項目。原始碼回執也不會認證受信任組態程式碼所能讀取的每一個外部檔案或服務。

1. 針對本機執行目標建置專案版本。每個應用程式都需要一個已打包的進入點與完整的正式環境相依圖。Bootstrap 應用程式必須自行解析相容的 Titan 與 Omnitron 配接器。預設情況下，已打包的啟動進入點為 `dist/bootstrap.js`。設定應用程式的 `releaseEntry` 即可在其套件內選取不同的已編譯 JavaScript 檔案。
2. 執行 `omnitron --json stack prepare-release <project> <stack> <release>`。準備作業會驗證封存檔並將其暫存於私有目錄中，且可在堆疊持續服務流量的同時執行。成功的準備作業可能會回報 `prepared: true`、`ok: false`、`state: "requires-stop"`，表示檔案已準備就緒，但作用中的應用程式仍在使用先前的程式碼。
   對於由獨立擁有者管理的本機堆疊，`declarations: "refresh-required"` 表示控制器需要先取得此特定候選版本的宣告資訊，才能審閱保留計畫。管理員可在目前部署持續提供服務期間執行 `omnitron topology refresh <project> <stack> --release <release>`，並檢查任何個別應用程式的擷取失敗記錄。再次檢查准入狀態並執行 `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`，以便在排定停止作業前審閱實際資源。需要停止的部署配置仍會回報該狀態。
3. 從 `omnitron --json stack status <project> <stack>` 記錄目前的選取項目，並協調應用程式維護時段。若要讓資料庫與其他堆疊容器持續運作，請先檢閱 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`，接著搭配 `--review <digest>` 執行相同模式。這會停止應用程式、停用自動恢復執行，並保留基礎架構擁有權與所選取的版本。在繼續下一步前，請確認每一份停止回執。僅在已審閱的計畫包含移除容器時才省略 `--keep-infrastructure`。請保留先前的版本或工作樹以便進行復原。
4. 執行 `omnitron stack start <project> <stack> --release <release>`。驗證應用程式就緒狀態與各來源專屬的健康檢查。後續的一般啟動（包含控制器復原）都會選取同一份資訊清單。專案重新載入會保留實體的版本進入點。

控制器會將所選取的 ID 與資訊清單 SHA-256 儲存在 SQLite 中。當應用程式定義變更時，擁有者會維持應用程式的隔離（fenced）狀態。如果擁有者在切換期間遺失確認訊息（acknowledgement），請先檢查堆疊狀態，再發出明確的啟動指令以完成作業。版本內容若遭變更或遺失，將會阻擋啟動。

在測試控制器當機復原之前，請先檢查新世代（generation）的 `execution.recovery.status` 是否為 `ready`。停止或啟動應用程式會使先前的憑證失效。若在下一個憑證核發前發生當機，常駐擁有者會繼續服務其應用程式，而監督器則會等待協調（reconciliation）。請參閱[後端當機後的復原](./backend-handoff.md#recovery-after-a-backend-crash)。

若要回滾，請先確認受影響的應用程式已停止，然後使用先前的版本 ID 執行相同的啟動命令。如果原始來源是工作樹，請使用 `omnitron stack start <project> <stack> --working-tree`。此選擇會影響後續的重新啟動。資料庫遷移、外部寫入以及在停機期間送達的事件，皆需要各自獨立的相容性與復原計畫；程式碼回滾並不會還原這些資料。

本機釘選需要於 macOS 或 Linux 上已連線的獨立執行擁有者，以及在建置時記錄的 Node 執行檔摘要。由另一個控制器所擁有的配置會從該控制器取得其版本。提供可變工作樹靜態目錄服務的本機閘道（gateway）無法使用此版本選取機制。依賴封存檔外部指令碼或符號連結的應用程式，必須先將該相依項目打包，才能進行釘選。

### 變更本機堆疊的應用程式 {#changing-a-local-stacks-applications}

當本機堆疊新增或移除應用程式時，請使用相同的發行版本準備、經審核的停止與明確啟動流程。未釘選的開發堆疊會針對其已註冊的組態使用相同的擁有者合約。擁有者必須公告 `stoppedStackReconciliation@1`。CLI `stack prepare-release` 與 Console 的發行版本准許檢視會顯示哪些保留的註冊將被汰除。較舊的擁有者會在選定的發行版本變更前，回報所需的擁有者升級。

1. 保留先前的組態、發行版本與資料復原計畫。準備新的組態與發行版本，包含任何已匯入應用程式的完整產生者封存檔。僅憑共用 worker 的腳本雜湊無法釘選其匯入的 SDK。
2. 審核並完成**整個舊堆疊**的停止作業。其保留清冊包含已從目標組態移除的應用程式。當資料庫與其他容器必須保留時，請使用 `--keep-infrastructure`。
3. 明確啟動新的發行版本。擁有者會驗證確切的已停止世代、釋放過時的來源監看程式、更新保留的定義，並汰除目標圖譜之外的註冊。接著會准許依相依性順序進行的正常啟動。記錄、成品與基礎架構均會保留。
4. 驗證每個應用程式所觀測到的發行版本與健康狀態。在控制器中斷之後，請檢查實際的擁有者狀態並明確重試選定的啟動。冷復原會讀取相同的 SQLite 選擇。開機與自動繼續永遠不會自行移除保留的應用程式。

若要回滾，請停止目前的堆疊、還原先前的組態，並明確選擇其先前的發行版本。先前汰除的註冊會從這些原始封裝成品建立。過時的計畫、未經確認的處理程序結束、未完成的操作或失敗的持久寫入都會阻擋該轉換；這不會被視為成功移除。

對於在公告 `stoppedStackReconciliation` 的接收端上進行可逆的單一應用程式擴充，`omnitron stack check-release` 與 `omnitron stack start` 接受 `--infrastructure preserve --add-application <name>`（適用於沒有啟動相依性或遷移的單一獨立應用程式）以及 `--return-expansion <digest>`（搭配 `--deployment-review`）以乾淨地還原。

如此一來，獨立的開發堆疊便可提供 HMR，而共用服務堆疊則保留其封裝的產生者圖譜。拆分現有的混合堆疊仍然需要對屬於該舊堆疊的所有應用程式執行一次經審核的停止。這不提供持久的公開單一應用程式停止或來源選擇，也不會在未審核受影響的共用服務的情況下，讓整個堆疊的切換變得安全。

### 開發模式與選定的發行版本 {#development-mode-and-a-selected-release}

本機堆疊可以執行其已註冊的工作樹或選定的發行版本。本機主機、用作 `cwd` 的專案簽出目錄以及 `watch: true` 並不代表正在執行的程式碼來自該簽出目錄。請檢查每個應用程式所觀測到的發行版本識別與進入點。已封裝的靜態 Web 伺服器不會執行 Vite 或提供 HMR；編輯簽出目錄無法更新該伺服器。

目前的持久選擇適用於**整個堆疊**。`stack start --working-tree` 會變更其所有應用程式的後續啟動，並需要對該堆疊執行經審核的停止。`project reread` 會保留選定的發行版本。目前尚未提供在工作樹與發行版本程式碼之間進行持久性單一應用程式切換的功能。請勿私下替換已安裝的負載或重新定義擁有者項目來模擬此切換：這會繞過選擇機制，且可能在復原時遺失。

可靠的單一應用程式轉換需要在啟動、重新讀取與診斷中具備相同的持久來源選擇，並搭配範圍限定於選定應用程式的擁有者轉換。它必須保留其他處理程序識別、在控制器中斷後依然有效，並保留先前的來源以供回滾。在該合約實作並通過驗證之前，絕不可將包含共用科學服務或正式環境服務的堆疊切換為開發模式作為前端修正手段。

### 使用來自其他專案的應用程式 {#use-an-application-from-another-project}

消費者可以從獨立建置的產生者發行版本中釘選一個應用程式。該產生者發行版本必須已存在於控制器發行版本存放區中。請使用 `omnitron --json release show <release-id>` 取得其 ID 與確切的 `manifestSha256`；Console 會在 **Releases → Built with → Manifest SHA-256** 下顯示相同的摘要。將這兩個值記錄在消費者組態中：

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

透過一般的 `omnitron release build` 指令建置消費者。它會檢查產生者關卡、封存檔大小與摘要、凍結進入點、套件來源與執行目標。沒有這些記錄的舊封存檔無法匯入。消費者別名會變更其堆疊中的應用程式名稱；它不會重建封存檔或替換產生者的 SDK。消費者會攜帶確切的產生者資訊清單位元組與其封存檔，因此即使獨立的產生者發行版本稍後從存放區移除，消費者仍保持自給自足。巢狀匯入會保留每一個產生者參照及其獨立的關卡結果。

在 **Releases → Artifacts** 中展開應用程式的來源，即可查看其產生者存放庫與提交、SDK 提交、目標與資訊清單鏈。CLI 文字與 JSON 會顯示相同的單一應用程式來源。消費者的頂層來源欄位仍描述其自身的建置。這些是已記錄的建置輸入；目前的啟動觀測結果仍保留在 **Deployment state** 中。

已匯入的應用程式目前使用經過驗證的**本機**發行版本安裝。請依上述方式準備並選擇消費者發行版本。產生者的 Node 執行檔、ABI 與平台必須與本機執行擁有者相符，且其自身的配接器與相依性必須保留在封存檔內。其預設工作目錄為已安裝的套件。明確指定的 `cwd` 可以指向外部可變資料，但不得重新引入來自開發簽出目錄的執行時期程式碼或相依性。`releaseFrom` 項目不能同時覆寫 `bootstrap`、`script`、`releaseEntry`、`releaseRoot` 或啟用監看程式。

準備階段會在不執行產生者啟動程序的情況下驗證程式碼。先決條件與拓撲詳細資訊在透過正常應用程式生命週期取得其宣告之前會維持未知；未解析的匯入會被明確回報。當取代選定的發行版本時，遷移檢查會比對實際的產生者套件及其現有的遷移檔案。缺少先前的來源出處或已套用的遷移有所變更，都會阻擋更新。

已匯入應用程式的遠端部署會在佈建或註冊變更之前遭到拒絕。它需要產生者擷取的部署宣告與相容的遠端擁有者；本機匯入不會授予這些能力。較舊的本機擁有者可能會執行已驗證的套件，但不會回報啟動收據。選定的發行版本與已檢查的檔案仍是有用的證據，但兩者都不會被呈現為已確認的目前處理程序識別。

### 在本機 Docker 服務中掛載發行版本成品 {#mount-a-release-artifact-in-a-local-docker-service}

當閘道等服務需要使用應用程式成品中所附帶的檔案時，請使用 `infrastructure.artifactVolumes`。例如，閘道可以提供名為 `web` 之釘選應用程式的 `dist/public` 目錄：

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

在 `apps` 中宣告 `web`。當閘道提供其檔案且堆疊不應啟動 web 處理程序時，請設定 `enabled: false`。發行版本建置器會包含參照的成品、檢查掛載宣告，並記錄任何已宣告的遷移程式。建置第一個消費者發行版本不需要正在執行的堆疊或現有的消費者安裝。

在啟動堆疊之前，請先準備並選擇消費者發行版本。Omnitron 會驗證已安裝的負載，並將其目錄以唯讀方式掛載於 `target`。CLI 與 Console 中的堆疊診斷會列出仍在等待選擇的應用程式、服務與目標。拓撲可以在成品安裝之前就顯示已宣告的服務。

### 讀取正在執行的應用程式來源 {#read-the-executing-applications-origin}

已封裝的應用程式可以使用公開的 `@omnitron-dev/omnitron/runtime` 進入點，將其持久輸出與啟動時所准許的位元組關聯起來。正常的 Omnitron 啟動程序會在急切提供者初始化之前，透過 Titan 相依性注入提供 `RUNTIME_CONTEXT`。這不會讓 Titan 本身增加對 Omnitron 的相依性。

`InstalledRuntimeContext` 具有兩個明確狀態：

| 狀態 | 意義 | 應用程式行為 |
| --- | --- | --- |
| `verified` | 編譯後的進入點、已安裝負載、SDK 繫結、Node 執行檔與允許的選項皆符合私密安裝收據。 | 隨同新輸出記錄產生者與消費者識別。 |
| `unavailable` | 開發環境或舊版安裝沒有相容的來源合約。 | 回報未知來源出處，或拒絕需要此資訊的操作。 |

格式錯誤的中繼資料、已變更的負載或不相符的執行時期會擲出 `RuntimeOriginVerificationError`。這些失敗永遠不會變成不可用的內容。已驗證的啟動子處理程序必須從同一個經檢查的安裝載入編譯後的模組。工作樹開發則保留其一般的載入路徑。

已驗證的內容包含 `producer`（`ArtifactIdentity`）、`consumer`、`entry`、`payloadSha256`、`executableSha256` 與 `observedAt`。已匯入的成品會保留原始產生者的發行版本、資訊清單、封存檔、專案提交與 SDK 提交。消費者會分別記錄選定的發行版本與應用程式別名。本機準備與遠端收據產生會使用相同的來源對應。當相容的擁有者驗證消費者繫結時，CLI 與 Console 會將其應用程式分組在該選定的發行版本下，並在展開的證據中保留每個原始產生者。因此，同一個消費者發行版本內的不同產生者不會被誤認為衝突的部署。遺失或格式錯誤的消費者證據永遠不會成為已確認的選擇；舊版啟動收據則保留其原始意義。
遠端匯入仍受上述部署限制的約束。

`ownerAttestation` 明確為 `null`：啟動負載驗證並非處理程序擁有者的啟動收據，也不是對執行中記憶體的持續驗證。較舊的擁有者可能會執行該應用程式，但其啟動識別仍處於未回報狀態。應用程式 SDK 無法新增不支援的擁有者能力。

對於獨立的編譯後腳本，請在開始工作前呼叫 `verifyInstalledRuntime(new URL(import.meta.url))`。這會驗證實際的腳本進入點；環境變數、原始碼簽出目錄的 Git HEAD 與套件版本均無法作為替代品。瀏覽器 DTO 可以從 `@omnitron-dev/omnitron/runtime/identity` 使用 `ArtifactIdentity`、`assertArtifactIdentity` 與 `parseArtifactIdentity`，而不需匯入檔案系統或處理程序 API。解析會驗證六個識別欄位；它不會准許成品，也不會證明呼叫端提供了真實的中繼資料。

對於資料收集器，請在開啟外部串流之前先使用此內容提交擷取工作階段，並在下游處理過程中保留該工作階段識別。請勿以目前彙總器的執行時期重新標記歷史資料列或其他產生者的訊息。請明確保留缺失的歷史證據。

### 封裝專案專屬的發行版本 {#package-a-project-specific-release}

當專案新增自身的已簽署資訊清單或原生成品時，請使用無介面（headless）的 `@omnitron-dev/omnitron/release-archive` 進入點。將核准的檔案填入全新的暫存目錄，然後在新增資訊清單之前產生雜湊。

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` 會拒絕符號連結。封存檔寫入器亦支援用於相依性圖譜的內部相對連結、排序項目、保留可執行位元並移除檔案系統時間戳記。當兩個建置器同時完成時，獨佔建立會保護現有的發行版本。

## 建置與檢視 {#build-and-inspect}

註冊專案並提交其 `pnpm-lock.yaml`。所選定的專案提交會決定控制器如何取得框架。

- **套件登錄庫。** 在工作區匯入端中宣告 `@omnitron-dev/omnitron`。控制器會解析專案的登錄庫設定、比對原始封存檔與鎖定檔的 SHA-512 摘要、驗證其共同的原始碼提交，並檢查已安裝的套件檔案。此時不需要並列的 Omnitron 簽出複本。封存檔必須包含完整的 `gitHead`；缺少此證據的舊版套件無法確立其框架提交。登錄庫憑證屬於套件管理程式設定的一部分，而非發行資訊清單。
- **已提交的框架封存檔。** 工作區可以在 Git 中釘選本機框架 tarball。請使用 `--omni-commit <sha>` 提供確切的原始碼提交。發行建置器會從選定的來源獨立建置該提交、將套件內容與封存檔進行比對、檢查其鎖定檔 SHA-512 摘要，並驗證已安裝的套件檔案。此方式不強制要求任何託管服務商或分支名稱。取用端專案所撰寫的資訊清單本身無法確立套件來源。
- **連結的簽出複本。** 進行框架開發時，請將工作區連結指向單一的 Omnitron 簽出複本。控制器會從其乾淨複製複本建置已連結的套件。混用連結套件與登錄庫框架套件會導致建置失敗。

### 讀取建置結果 {#read-the-build-result}

保留下來的資訊清單僅代表封裝已完成，並不代表該發行版本已通過所有檢查。CLI 與 Console 會解讀同一份已記錄的閘門與產物結果。只有在每項已記錄的檢查皆通過且沒有任何產物失敗時，`release build` 才會以 **0** 結束；若有檢查或產物失敗則以 **1** 結束；當檢查缺漏或未完成（包含 `--skip-gates`、逾時與遭終止的檢查）時則以 **2** 結束。失敗狀態的優先順序高於未完成的檢查。訊號與較早發生的建置例外狀況則維持其原本的非零結束代碼。

Console 會將未成功的建置標記為失敗、顯示具體的閘門或產物原因，並保留其發行 ID、資訊清單、日誌與各項結果以供診斷。建置檢查通過並不代表已授權部署：在選擇該發行版本時，仍會執行目的地、來源、執行時期、角色與生命週期准入檢查。

### 選擇 SDK 來源 {#choose-an-sdk-source}

儲存庫位置與信任機制是彼此獨立的考量。Omnitron 使用 Git 而非託管服務商的 API 來檢視原始碼歷史紀錄。GitHub、GitLab、私有伺服器、鏡像站與本機儲存庫皆採用相同的合約。官方套件的儲存庫是由其中繼資料提供的預設值，而非平台強制要求。

請將專案預設值放在工作區 `package.json` 中現有的發行閘門旁邊：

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

`repository` 會指定實際的 SDK 來源。`ref` 為選填項目：完整的 `refs/heads/...` 要求確切的提交必須屬於該分支；完整的 `refs/tags/...` 則要求必須符合該標籤。省略此欄位並不代表預設為 `main`。組態會從選定的專案提交中讀取。選擇順序遵循單一規則：建置覆寫、已提交的 `omnitron.framework`，最後是已鎖定框架套件的儲存庫中繼資料。沒有儲存庫中繼資料的舊版套件會使用建置器套件所宣告的儲存庫。除非明確指定了其他來源，否則連結開發模式會使用其連結的簽出複本。無效的明確組態會直接失敗，而不會靜默改選其他來源。

刻意為單次建置提供的覆寫設定會取代上述選擇：

透過 Console 或 RPC 選擇其他 SDK 儲存庫或提供任何非空的環境變數覆寫時，必須具備目前有效的管理員工作階段，並在建置開始前建立持久的稽核意圖。Git、套件管理程式或直譯器的來源指令碼與環境設定，可能會以控制器所屬的作業系統使用者身分執行程式碼。稽核紀錄只會記錄環境變數名稱，絕不會記錄其值。空的環境物件不構成覆寫。維運人員仍可使用已提交的來源設定與現有的控制器環境來建置已註冊的專案。本機 CLI 會以呼叫端作業系統使用者的現有存取權限運作；環境驗證依然適用。

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

整合服務與瀏覽器表單可使用來自 `@omnitron-dev/omnitron/release-source` 的純函式 `parseFrameworkSource` 來驗證相同的請求。該函式會傳回 `FrameworkSource` 合約，並拒絕未知欄位、模稜兩可的參照與憑證；它不會擷取程式碼，也不會授予建置權限。

Console 建置對話框在 **SDK source** 下方提供了相同的選項。一般建置不需要填寫額外欄位。CLI 與 Console 會在建置進度中回報所選的儲存庫、ref 與確切提交。覆寫設定會隨建置請求一同記錄，而產生的資訊清單會保留解析後的儲存庫、確切提交以及任何必要的 ref。若目前不具備管理員權限，或較舊的控制器未回報支援此功能，Console 會停用覆寫選項；這些舊版控制器會維持其先前的來源選擇行為。
憑證必須保留在 Git 的 SSH 代理程式或憑證協助程式中；包含密碼或 HTTP 權杖的 URL 會在記錄請求之前就被拒絕。

登錄庫下載會使用 pnpm 本身的組態、驗證機制與 HTTP 用戶端。乾淨的選定工作區會提供 `pnpm-workspace.yaml` 與 `.npmrc`；使用者組態則提供憑證，包含僅限使用者的 `tokenHelper` 指令。範圍登錄庫、TLS 與 Proxy 選項遵循與凍結安裝相同的優先順序。下載驗證絕不會執行套件生命週期或 `.pnpmfile` 勾點。原始壓縮位元組必須先符合已提交的 SHA-512 摘要，其內容才能用來確立套件身分。

請在一般環境中執行控制器，避免設定如 `GIT_DIR` 或 `GIT_OBJECT_DIRECTORY` 等 Git 儲存庫／物件重新導向變數。來源驗證會拒絕這類覆寫，因為它們可能會改變實際檢視的儲存庫。發行執行器會繼承周遭環境變數鍵值。若內部登錄庫請求需要移除某個鍵值，系統會在啟動背景工作程式前予以拒絕；部分環境不會被視為隔離的處理程序環境。Git 憑證協助程式與 SSH 組態仍可維持可用狀態。

### 從本機來源建置 {#build-from-local-sources}

已註冊專案的本機 Git 簽出複本會提供其選定的提交；複製這些本機輸入時並不需要可連線的專案託管服務。當 SDK 儲存庫的提交僅存在於建置機器上時，請明確使用本機 SDK 儲存庫：

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

建置器仍會建立乾淨的複製複本、執行凍結安裝與已宣告的閘門，並驗證封存檔內容。此過程需要預先備妥的相依套件或可存取的登錄庫；選擇本機 Git 並不會讓缺少的套件變得可用。若要進行完全離線的建置，請先備妥這些相依套件與任何閘門測試夾具。

來源發佈狀態屬於獨立的建置時期觀測項目。即使尚未發佈至遠端，本機儲存庫仍可作為有效的建置輸入。網路失敗或無法取得提交祖先關係的狀態為**未驗證**，而非代表提交尚未發佈的證據。僅憑快取的遠端追蹤分支並不足以確立發佈狀態。堆疊的 `release.requireOnRemote` 原則會決定部署時是否必須具備已確認的遠端發佈狀態。當省略該設定或設為 `false` 時，遠端發佈並非先決條件；但發行版本仍必須滿足其他所有要求。明確設為 `true` 時則會強制執行，包含匯入的產出端亦然。來源覆寫不會略過閘門、總和檢查碼檢查或該項原則。這些狀態絕不會用來表示應用程式正在何處執行。離線使用時，也必須確保所選來源、相依套件與已宣告的閘門在該環境中皆可使用。

在 Console 的 **Releases → Built with** 以及 CLI 指令 `omnitron release show` 中，可以識別框架來源與套件數量。在 CLI 中使用 `--json` 可檢視已記錄的 npm 版本與完整性摘要。在遠端堆疊上，來自登錄庫的發行版本需要經過驗證的執行擁有者與相容的 Node 目標環境。其應用程式 SDK 仍維持產出端所識別的確切封裝相依圖，無須與執行擁有者共用相同的 SDK 提交。僅升級後端本身可能會讓較舊的執行擁有者繼續負責管理應用程式。

發行准入會透過與安裝時相同的已註冊 SSH 憑證、主機驗證與私有 Netron 端點來取得原生環境證據。它不會從公開的背景程式版本推斷相容性，也不會強制要求應用程式使用控制器的 SDK。目前的遠端受管擁有者探測支援 Linux systemd 安裝環境；本機安裝則會在本機主機上驗證其常駐擁有者與原生執行檔。變更擁有者或控制器授權會使該證明失效。在任何遷移或應用程式重新啟動之前，若發生擁有者無法使用、目標環境不完整或背景程式耦合等情況，系統都會予以拒絕。請修復上述狀況並重新執行發行檢查；僅變更建置戳記並無法確立相容性。

固定 `--project-commit` 即可重現建置。針對連結來源，`--omni-commit` 用於指定修訂版本；針對登錄庫套件，則會檢查其封存檔已釘選的確切提交。

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` 會納入該堆疊閘道器環境所需的靜態套件組合。部署過程會保留執行中與已停止之閘道器所掛載的建置目錄，包含直接掛載某個建置的較舊閘道器。遺失 `current-<project>-<stack>` 連結並不會誤指其他建置：原始掛載仍會受到保護，不會在保留清理時被移除。當較新的建置發佈時，現有的瀏覽器分頁仍可繼續存取其內容雜湊資產。

`--keep-source` 會在建置成功後保留建置複製複本。`--skip-gates` 會將閘門記錄為未執行；它不會產生適用於要求通過這些閘門之堆疊的已驗證發行版本。

若要將工作區現有的檢查作為發行閘門執行，請在工作區 `package.json` 中宣告其指令碼名稱。例如，當兩個指令碼皆存在時，可設定 `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`。每個閘門會依序透過 `pnpm run` 執行，並套用個別閘門的時間上限（`1..1440` 整數分鐘；未列出的閘門預設為 `120` 分鐘，且每個 `GateOutcome` 會記錄 `timeoutMs`）。未知的閘門名稱或超出範圍的逾時設定會導致預覽與建置皆失敗，且建置器在執行每個閘門前都會重新驗證由 Git 釘選的閘門原則與指令碼主體。失敗或中斷的指令碼會使後續每個閘門標記為 `not-run`。每個工作區僅能使用一種閘門定義。同時提供此清單（或 `gateTimeoutMinutes`）以及 `scripts/gates.mjs` 的專案將無法通過驗證。

部署前請務必檢視閘門結果與產物清單。資訊清單描述了建置的內容；背景程式的稽核軌跡則記錄了堆疊實際採用的發行版本。

## 了解已建置內容與執行中內容 {#understand-what-is-built-and-what-is-running}

一個專案擁有多個堆疊（stack）。發行版本（release）是可以部署到多個堆疊的已儲存建置成果；建置或下載發行版本並不會啟動任何應用程式。請將以下觀察指標分開看待：

| 證據 | 所確立的內容 |
| --- | --- |
| 發行版本資訊清單（Release manifest） | 來源提交（commit）、建置閘門（build gate）與封裝產物 |
| 目前堆疊清冊（Current stack inventory） | 觀察到的程序狀態、應用程式數量與節點可達性 |
| 上次記錄的部署 | 該堆疊最新的 `stack.start` 稽核紀錄 |
| 證明（Attestation） | 探測器（probe）測量的內容、所在堆疊與時間 |
| Git 發佈快照 | 建置時期記錄的來源發佈結果；新建置會查詢宣告的遠端來源（origin） |

在 Console 中，選取專案並開啟 **發行版本**。**部署狀態** 會列出其堆疊、配置位置、執行中／已設定的應用程式數量，以及上次記錄的部署。相同的檢視畫面也會出現在發行版本與堆疊的詳細資料中，並透過堆疊與發行版本連結彼此串聯。產物清單計算的是所選專案篩選條件下控制端上的儲存內容，而非作用中部署的數量。**高主機負載** 記錄的是建置主機在檢查完成時，其五分鐘平均負載高於 CPU 核心數的情況；閘門結果則仍分開計算。

例如，`dev: stopped, Apps 0/6` 與 `test: running, Apps 6/6` 描述了兩個已設定的堆疊，其中僅有遠端堆疊正在執行。在 `test` 旁邊顯示歷史發行版本，並無法證明那些程序在後續更新之後仍使用該建置。已更新的擁有者會回報經驗證的啟動回執（launch receipt）：發行版本 ID、原始資訊清單 SHA-256、產物 SHA-256、啟動 ID 與驗證時間會隨每筆程序觀察資料一併傳遞。只有當每個觀察到的執行中應用程式都具備完整且一致的啟動證據時，Console 才會顯示 **已驗證啟動發行版本**。缺少的同儕節點、舊版擁有者、衝突的資訊清單與混合的發行版本皆會明確標示。回執僅識別在啟動時准許載入的產物；它不會持續檢查已載入記憶體中的程式碼。切勿從上次稽核紀錄、目錄名稱或建置快取標記推斷啟動身分。無法連線的節點或失敗的清冊請求狀態仍為未知，而非已停止或空白。啟動回執信任節點、其程序擁有者與本機檔案系統；它們並非針對已遭入侵主機或具有相同作業系統使用者權限的其他程序之已簽章遠端證明。

擁有者也會獨立於其回執的 `launchId` 之外，回報應用程式目前的 `generation`。當擁有者提供 generation 資訊時，共用讀取器會要求這些值必須相符。這涵蓋了執行緒工作程式、程序集區以及沒有單一主 PID 的純工作程式應用程式；`pid: null` 並不代表此類應用程式已停止。替換子程序會使目前的回執失效。對於已安裝的應用程式，自動替換會在衍生前重複執行原本的可執行檔與載入器環境驗證。一旦成員關係穩定下來，擁有者會再次檢查已安裝的發行版本，並僅確認在整個檢查期間觀察到的確切、存活中之監管子程序與集區工作程式。若檔案遭到變更、准許驗證失敗、缺少工作程式或發生並行停止，系統會明確將原因維持為 **未回報**。因此，正常的工作程式回收無需重新啟動整個應用程式即可重新取得已驗證的回執。部分完成的調整大小作業可以確認實際成員；就緒狀態與請求的工作程式數量仍是分開的觀察指標。

過時或格式錯誤的 generation 無法透過正值 PID 來補救。沒有 generation 資訊的較舊擁有者會保留其以 PID 為基礎的讀取方式；沒有主 PID 的應用程式則會維持 **未回報**，直到已更新的擁有者能觀察其啟動為止。單靠後端更新無法憑空補齊這項缺少的證據。對於分散式堆疊，每個實體複本都帶有各自的 generation 與回執；彙總列絕不能替代無法使用的複本。

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

此唯讀命令使用與 Console 相同的模型。結束代碼 `0` 代表現有觀察資料足以解析報告；`2` 代表證據不完整，包括目前發行版本未回報或無法取得歷史紀錄／清冊；`1` 代表命令失敗。JSON 輸出會分開呈現 `inventory`、`history` 與各堆疊的 `runningRelease`。較舊的 `list` 與 `show` JSON 為了相容性仍保留 `deployedOn`，並透過 `deploymentEvidence: "audit-history"` 標明其含義。

當缺少啟動證據或安裝內容可能已變更時，請在堆疊的「部署狀態」列上使用 **檢查已安裝的檔案**，或在 CLI 中使用 `--inspect-installed`。這是一項可供檢視者使用的明確唯讀操作；它絕不會在狀態輪詢期間執行，也絕不會重新啟動應用程式。節點會將其讀取作業繫結到擁有者對程序、啟動時間與進入點的最新觀察資料，接著對保留的封存檔與目前的啟動引導程式（bootstrap）計算雜湊值。控制端會將封存檔的 SHA-256 **與位元組數** 與每個相符的專案資訊清單進行比對。

結果會將保留的基礎發行版本與已安裝的修改內容區分開來。變更過的 bootstrap 或回報為不同的架構建置會標示為 **已修改**。重複使用的產物可能會符合多個發行版本：所有候選項目都會保持可見，標示為模稜兩可（ambiguous）。相符的 bootstrap 僅為部分的安裝檢查；其他檔案與已載入的記憶體尚未獲得驗證。磁碟觀察結果絕不會建立啟動回執。缺少的封存檔、不支援的節點後端、無法取得的建置戳記、目錄錯誤以及檢查期間的變更都會明確顯示，而不會成為錯誤的相符結果。JSON 會在不改變 `runningRelease` 的情況下新增獨立的 `installed` 集合；若有修改、模稜兩可或檢查不完整的情況，也會以 `2` 結束。

檢查作業設有上限：每個節點一次掃描、最多 32 個應用程式控制代碼、每次安裝 8 個封存檔、每個封存檔 512 MiB，以及每個節點 2 GiB 的封存檔輸入量。封存子程序具有 10 秒的期限與受限的輸出；節點的磁碟作業則有 45 秒的期限。一個堆疊最多會以四個並行請求檢查 16 個節點，並回報任何因時間預算而被排除的節點。較大型的安裝或缺少來源時，需要另行進行完整性調查。系統不會接受來自檢視者的任何檔案路徑、環境變數或封存檔內容。

中性的 **歷史紀錄：test** 標籤代表一筆已記錄的部署。**Git：已記錄發佈** 代表資訊清單記錄了正面的來源發佈結果。**Git：未發佈來源** 代表記錄了負面結果，包括明確為本機的來源。**Git：未驗證** 代表建置器無法確立發佈狀態。這些標籤描述的是來源證據，而非在 localhost 上的執行情況、產物存放區的上傳狀態，或 Git 伺服器目前的可用性。

新建置會查詢所宣告遠端來源目前的分支與標籤。僅靠快取的遠端參照無法確立發佈狀態。較舊的資訊清單會保留其建置器所做的較弱遠端追蹤觀察結果；升級 Console 不會強化或改寫那些回執。請重新建置以取得新的觀察結果。現有的 `requireOnRemote` 堆疊原則會繼續評估已記錄的結果，以確保升級不會靜默使釘選的發行版本或回滾失效。

匯入的組態會保留其執行時期命名空間。部署狀態會將該命名空間聯結至標準的專案／堆疊，並選擇最新的紀錄。衝突的紀錄或無效的時間戳記會明確維持為不確定狀態；無需額外註冊專案。

可安全用於瀏覽器的 `@omnitron-dev/omnitron/release-reading` 進入點會匯出 `readReleaseDeploymentState`、`stackDeploymentHistory` 與 `readSourcePublication` 供其他用戶端使用。它會組合現有的堆疊與稽核 API，而不會佈建、啟動、停止或部署任何項目。

## 依賴套件識別 {#dependency-identity}

若要進行本機 SDK 開發，請執行 `omnitron sdk init` 以安裝或升級受管理的 pnpm 勾點（hook）。在開發設定檔中，相對的 `file:` 與 `link:` 覆寫會從取用端工作區進行解析，包含遞移依賴套件。對於已發佈的套件請使用 `omnitron sdk registry`，對於已提交的封存檔則請使用 `omnitron sdk vendored`。

本機套件組合包含工作區套件與本機 `file:` 封存檔覆寫。它會向 pnpm 查詢實際生效的覆寫設定、驗證每個封存檔的套件名稱，並將其版本與 SHA-256 記錄在 `BUNDLE.json` 中。目標端會安裝完全相同的位元組內容。若缺少封存檔或封存檔位於其來源工作區之外，建置將會失敗，而不會靜默選取已發佈的套件。在套件組合完成前會再次驗證複本；在封裝期間變更封存檔也會導致建置失敗。封存檔內容、解析組態與鎖定檔案同樣會納入應用程式建置快取的計算中，包含相同版本的替換作業。

直接依賴套件與選用依賴套件會使用與遞移取用端相同的覆寫設定。登錄檔版本覆寫也會保留。平台專用的二進位檔案會安裝在目標端上；macOS 的 `node_modules` 目錄樹絕不會被複製到 Linux。將依賴套件發佈至 npm 後，請更新其版本與鎖定檔案、移除其本機封存檔覆寫，並在部署前驗證全新安裝是否正常。

### 從登錄檔驗證依賴套件 {#promoting-a-dependency-from-npm}

針對協同發佈的 Xec 或 Kysera 發行版本，請將每個確切版本與發佈者儲存的 SHA-512 進行比對。已接受的上傳、發行標籤與可下載的 tarball 可能會在不同時間點變為可見狀態。請從全新快取依套件名稱與確切版本進行下載，以使用與安裝時相同的索引。如果在 npm 接受上傳後此讀取作業傳回 `ETARGET`，請保留原始回執，並在登錄檔索引更新後重試讀取。

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

將已下載位元組的 SHA-512 與登錄檔完整性及準備回執（Omnitron 0.4.47 釘選了 Xec `0.13.11` 與 Kysera `0.10.8`）兩者進行比對。一旦整批內容相符，請一併更新資訊清單與鎖定檔案。請將任何最低發行年齡例外（minimum-release-age exception）的範圍限制在確切且經驗證的套件版本內。使用相同的 Node 可執行檔、pnpm 版本與目標平台，從兩個獨立的全新簽出執行兩次建置。比對執行時期、應用程式封存檔與靜態資產，接著針對目標執行時期測試所產生封存檔的准許驗證。執行中的發行版本註冊資料會繼續參照其原始摘要。

### 追蹤遠端傳輸 {#following-a-remote-transfer}

在專案工作區中開啟 **部署**，或執行 `omnitron --json stack progress <project> [stack]`。每次遠端堆疊啟動都會為跨節點的佈建與傳遞作業指派一個操作 ID。展開 **傳輸詳細資料** 即可複製該 ID、時間戳記或所選取的發行版本。共用同一台主機與應用程式名稱的兩個堆疊會有分開的觀察資料。每個堆疊、節點與應用程式的最新報告皆會保留在控制端記憶體中。較舊的控制端可能會提供不含工作區身分的報告；Console 會將這些報告置於明確的控制選項之後。請使用 **稽核** 查看已記錄的啟動作業，並使用 **發行版本** 查看程序載入了哪項產物的證據。

## 驗證已連結的來源簽出 {#validate-linked-source-checkouts}

開發中的應用程式可以共用同層級的 Omnitron 簽出。發行版本建置器會使用已釘選提交的全新複製來重現該相對配置。應用程式工具組可透過僅限 Node 使用的 `@omnitron-dev/omnitron/source-layout` 進入點來使用相同的驗證機制：

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

規劃器會拒絕多個外部來源根目錄、非工作區目標以及逸出隔離建置目錄的配置。工具組也必須檢查已安裝的連結與套件資訊清單是否存在。已發佈的依賴套件不需要同層級簽出配置。切勿將此驗證替換為允許的連結數量檢查：新增架構模組並不會改變配置是否可重現。

在首次 scoped 登錄檔轉換期間驗證已修補的前代鎖定檔案時，`@omnitron-dev/omnitron/source-layout` 也會匯出 `previousPrismLayout(lockfile, selector, digest)`（要求確切的 `'@omnitron-dev/prism@<semver>'` 選取器，以及符合鎖定檔案 `patchedDependencies` 與每個 Prism 快照 `patch_hash` 的 64 位元十六進位 SHA-256 摘要）。`readReleaseGraph` 與 `readFrameworkLayout` 會繼續拒絕候選發行版本上的所有本機 `@omnitron-dev/*` 修補程式。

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

證明（attestation）記錄了探針針對特定具名堆疊上的發行版所量測的結果。僅憑建置成功本身，並不足以證明已部署的應用程式能正常運作。

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` 會在該堆疊的節點上暫存發行版自身的探針，並在其部署租約（deployment lease）下執行它們。專案會提供自己的探針實作，而背景服務（daemon）則會記錄執行結果及探針來源的出處。

若要改為提交已收集完成的結果：

```bash
omnitron release attest <release-id> --stack test --from result.json
```

請擇一使用輸入模式：`--on-node` 或 `--from`。背景服務會根據部署歷史檢查證明的新鮮度（freshness）。已記錄的探針失敗仍會維持失敗狀態；儲存該結果並不會將其轉變為通過的閘門（gate）。

## 在機器之間搬移發行版 {#move-a-release-between-machines}

請在背景服務設定中配置 `releaseStore`，並將其憑證保存在保存庫（vault）中。傳輸指令會使用成品儲存庫（artifact store）：

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

pull 操作會在將收到的發行版提供給本機使用之前先行檢查。`--root <dir>` 會變更本機發行版根目錄。當發現儲存庫受損時，`push --repair` 會覆寫物件；這是一項明確的修復操作。

### 建置節點上的私有 S3 {#private-s3-on-a-build-node}

單一 S3 儲存貯體（bucket）可以服務位於不同機器上的建置器（builder）。當建置器能直接連線時，請使用其 HTTPS 端點。對於繫結至迴環位址（loopback）的 MinIO 服務，請為儲存主機上的建置器設定其本機端點。在其他建置器上，請於背景服務設定中新增通往同一個儲存貯體的 SSH 路由。Omnitron 會使用 Xec 為每次傳輸開啟私有轉發 Socket。CLI、建置作業與 Console 皆使用相同的設定。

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

SSH 服務帳號只需要前往所宣告數值迴環位址與連接埠的本機轉發權限。請將其金鑰限制為僅能存取該目的地，並保持停用 shell 工作階段、代理程式轉發（agent forwarding）、PTY 與遠端轉發。加密的私鑰可以在 `ssh.passphrase` 中指定保存庫項目。在啟用該路由之前，請透過節點註冊或其他受信任的管道驗證 SSH 伺服器指紋（fingerprint）。S3 金鑰會獨立控制存取權限。請將寫入者（writer）的權限範圍限定在其所屬專案的物件內，並僅授予讀取者（reader）擷取已驗證發行版所需的權限。

執行 `omnitron release preflight` 或開啟 **Releases → Build a release** 即可檢視已設定的目的地。此檢查只會讀取設定；請透過發佈一個已檢查的發行版、在另一台主機上將其拉取（pull）下來並比對索引（index）的 SHA-256，以確認實際傳遞狀況。關閉的 SSH 路由會中止傳輸，而重複該操作則會檢查 S3 索引。除非已設定路由，否則不同機器上的迴環端點會指向各自獨立的服務。在導入選用的 SSH 設定或將格式 2（format 2）索引寫入共用的儲存貯體之前，請先升級所有參與的用戶端。

對於共用的儲存庫，請為每個專案的前綴（prefix）簽發獨立的寫入者憑證，並為其取用者（consumer）簽發唯讀憑證。授予寫入者對其專案物件執行條件式 PUT 與 GET 的權限，並將管理員身分保留在儲存主機上。在指派工作設定檔（working profile）之前，請先使用合成發行版驗證存取控制：讀取者必須無法寫入、建置器必須無法寫入其他專案的前綴，且對已知索引的匿名 GET 必須失敗。在每台參與的主機上執行拉取後，以及在傳輸中斷後，請比對實際的索引摘要（digest）與封存檔（archive）位元組。

僅供轉發的 OpenSSH 帳號可使用 `AuthenticationMethods publickey`、`AllowTcpForwarding local`、`PermitOpen 127.0.0.1:<s3-port>` 與 `MaxSessions 0`。請為此帳號停用 Unix-socket 與反向轉發、代理程式轉發、X11 以及 PTY 配置。為每個節點簽發獨立的金鑰，並讓該帳號能夠讀取已授權的公鑰。請確認生效中的 `sshd -T -C` 原則，並實際測試一個允許的目的地與一個被拒絕的目的地。將 SSH 憑證與 S3 憑證分別存放在各自節點的保存庫中。

請檢查 S3 伺服器的安全性支援及其與條件式寫入（conditional writes）的相容性。在廠商安全公告所記錄的條件下，2025 年 9 月已封存的 MinIO Community 映像檔會接受偽造的未簽章尾部（unsigned-trailer）寫入。隔離的儲存貯體與私有網路並不會驗證請求簽章。[MinIO 安全公告](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## 保留可復原的成品 {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

若未加上 `--yes`，prune 只會回報預計移除的項目。透過 RPC（`OmnitronRelease.prune`）與在 Console **Releases → Prune** 中執行刪除時，必須提供預覽階段回傳的 64 字元十六進位 `review` 摘要（舊式的 `apply: true` 會被拒絕），且支援依個別專案限定範圍。實際套用清理時，會保護最新部署紀錄及使用中堆疊選取項目（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease`，以及工作者或取用者佐證）所指名的發行版。若無法取得該歷史紀錄，或記錄中的發行版沒有識別身分，一般的套用清理將會拒絕執行。此保護機制並不證明目前行程的身分；請在刪除前明確保留復原成品，並調查任何帶外（out-of-band）部署。

保留成品僅是復原的一部份。先前的應用程式仍必須與目前的結構描述（schema）相容。請參閱[正式環境準備就緒度](../deployment/production-readiness.md)。

## 專案工具整合 {#project-tool-integration}

特定應用程式的探針與帳號工具屬於應用程式儲存庫的範疇。Omnitron 則提供節點傳輸、部署協調以及容器位址。

容器環境會使用 `<PROJECT>_PG_CONTAINER`、`<PROJECT>_REDIS_CONTAINER` 與 `<PROJECT>_GATEWAY_CONTAINER`。命名空間來自已註冊的專案名稱，會轉為大寫並將標點符號替換為底線。環境變數的值則使用該堆疊實際的容器前綴。因此，名為 `sample` 的專案會收到 `SAMPLE_PG_CONTAINER`，即使其容器使用了自訂前綴亦然。

這項合約讓私有應用程式得以作為整合測試平台，而無須將其身分識別納入框架本身。

維運端（operator-side）的 TypeScript 工具可以從 `@omnitron-dev/omnitron/operations` 匯入 `createDaemonClient`、`ExecutionService`、`RemoteDeployer`、`buildBundle`、`archiveBundle` 與 `StackInfrastructureManager`。這是一個伺服器／CLI 進入點：請勿將其打包進瀏覽器套件（bundle）中，並讓背景服務將傳輸憑證保留在其保存庫內。一般 CLI 與 Console 管線（pipeline）仍然是執行與追蹤部署的介面。

### 驗證部署收據 {#deployment-target}

管線（Pipeline）在暫存建置後可能會回報成功完成。若要判斷它是否也實際啟用了預期的應用程式，請分別檢查已儲存的目標與執行收據（execution receipt）。`@omnitron-dev/omnitron/deployment-target` 中的輔助函式可回答三個問題。

| 問題 | 檢查項目 |
| --- | --- |
| 這是否為預期的路由？ | `registeredDeploymentTarget` 會從單一無條件、無重試且無相依性的 Xec 步驟中讀取 `OMNITRON_DEPLOYMENT_TARGET`。該目標繫結了專案、堆疊、節點 ID、維運者（operator）提交、修訂版本與成品摘要。節點必須與該步驟相符。 |
| 這是否為經過審查的請求？ | `matchesDeploymentRequest` 會比對執行 ID 與管線 ID、預期的定義修訂版本、目標以及選用的審查摘要。參數化執行（parameterized run）不符合資格。 |
| 它是否回報已啟用？ | `deploymentConfirmed` 要求該次執行與該單一 Xec 步驟皆成功、結束代碼為零，且最後一行 JSON 僅包含 `status: "confirmed"` 及相符的 `deployment`。 |

請對限定範圍探索（scoped discovery）的前兩項結果使用 `checkedDeploymentCatalog`。它會拒絕來自忽略該範圍之較舊控制器所回傳的無關資料列。已儲存的路由不具任何授權效力。若要了解目前的行程狀態，請依循[執行中的發行版](#understand-what-is-built-and-what-is-running)的說明。

## 指令參考 {#command-reference}

| 指令 | 用途 |
| --- | --- |
| `omnitron release build <project>` | 建置鎖定版本的專案與執行時期提交 |
| `omnitron release list` | 列出控制器成品與已記錄的部署歷史 |
| `omnitron release status <project>` | 觀察堆疊配置、行程狀態與個別的部署歷史 |
| `omnitron release show <id>` | 檢查提交、閘門與成品 |
| `omnitron release attest <id>` | 記錄特定堆疊的探針執行結果 |
| `omnitron release push <id>` | 上傳至已設定的成品儲存庫 |
| `omnitron release pull <id>` | 擷取並驗證已儲存的發行版 |
| `omnitron release prune` | 預覽或套用保留原則清理 |

對任何指令加上 `--help` 即可檢視其完整的選項集。

## 在不損及執行中發行版的情況下進行準備 {#prepare-without-damaging-the-running-release}

遠端應用程式安裝會使用一個由套件版本與成品摘要識別的獨立目錄。重新安裝某個套件版本並不會清除目前正在執行的目錄。失敗的傳輸、封存檔驗證或目標檢查，皆會使既有的應用程式檔案維持原狀。已檢查的發行版在抵達節點時絕不會安裝套件。明確的舊式開發套件路徑擁有獨立的安裝與引擎檢查；它不是已檢查發行版遭拒絕時的備援（fallback）路徑。

安裝收據記錄了未經更動的應用程式 SDK 與酬載（payload）、生產者與取用者身分、確切的執行目標以及實體擁有者繫結。即使其 SDK 位元組相符，重複使用其他擁有者的收據仍會被拒絕。準備階段不會評估（evaluate）應用程式模組。已安裝的項目必須先通過收據檢查，才能進行啟動引導內省（bootstrap introspection）或指令碼執行；遺失或遭修改的收據無法在無聲無息中將其轉變為開發用應用程式。

對於每個節點而言，所有選定的成品都必須成功完成安裝與遷移（migration），才會發佈新的啟動定義（boot definition）。若其中一項準備作業失敗，該節點上不會啟用任何候選項目。先前已成功的遷移可能已經提交（commit）：這並非跨應用程式資料庫的交易（transaction）。請務必採用向後相容的結構描述變更與經過驗證的資料庫備份。

發佈作業會保留選定部署範圍以外的應用程式定義，在保留掛鉤（hook）的同時更新明確主機升級合約的發行版路徑，並透過原子性（atomic）檔案替換寫入私有的啟動檔案。節點上的私有註冊快照支援在發佈／註冊失敗後還原先前的設定。多檔案發佈可能會遭到中斷；主機升級前置檢查（preflight）會拒絕不一致的設定。設定還原本質上並不能證明執行中的行程已復原；請檢查應用程式健康狀態與部署結果。

### 領先執行中簽出版本進行建置 {#published-source}

假設一個乾淨的已註冊簽出（checkout）目錄需要停留在修訂版本 A，而其已發佈的分支已準備好進入修訂版本 B。對於單一次 `xec update stack-auto` 操作，請在獨立私有原則的 `builder` 下放置一個 `publishedSource` 物件。它明確接受三個欄位。

| 欄位 | 必要佐證 |
| --- | --- |
| `localCommit` | A 的完整 SHA。已簽出的分支、其本機分支參照（ref）與 HEAD 必須一致。 |
| `commit` | B 的完整 SHA，為衍生自 A 的不同提交。本機的遠端追蹤參照（remote-tracking ref）與遠端所宣告的分支必須都指向 B。 |
| `remoteSha256` | 已核准擷取（fetch）URL 的小寫 SHA-256，結尾不得有換行符號。該遠端必須只有一個擷取 URL 與一個相同的推送（push）URL。 |

簽發端（issuer）會從已驗證的追蹤參照建置乾淨的快照，並讓已註冊的簽出目錄及其相依套件維持原位。在派送（dispatch）之前，任一修訂版本或遠端的變動都會阻擋此次更新。在審查、準備、啟用以及遺失回應後的協調（reconciliation）階段，請保持使用相同的原則。事後的分支變更無法告訴您已派送的操作是否曾執行；在做出下一個決定前，請先檢查其收據。

此模式排除 `--watch`。若要跟隨本機分支，請省略 `publishedSource`。若是進行後端交接（backend handoff），請另外驗證任何[歷史掛載收據](./backend-handoff.md#historical-mounts)。

### 選擇性測試、核發節點建置與離線套件包 {#selective-tests-and-issuer-builds}

- **選擇性測試預覽與執行：** 在開始建置前，預覽在固定修訂版本下會執行的測試關卡：
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  （傳入傳回的 `--test-scope <digest>` 會將建置繫結至該確切選取範圍；請注意，沒有 `--test-base` 歷史紀錄的淺層複製無法證明受影響的集合）。實作選擇性關卡的專案會公開 `scripts/gates.mjs --only=...`。匯入生產者構件的堆疊也可以在 `StackReleaseRequirements` 中強制執行 `release.requiredProducerGates`。
- **核發節點建置與離線登錄檔套件包：** 使用 `omnitron release build ... --issuer <node-id> --run-id <uuid>` 將發行建置委派給已註冊的核發節點（或使用 `omnitron release plan-build ... --capture-for --workflow --issuer ...` 檢查建置計畫）。針對無法即時存取登錄檔的 Linux x64 核發節點建置，可透過 `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` 提供經過驗證的離線鏡像。
- **離線網頁子樹狀目錄與原生 `sourceStamp` 驗證：**
  `inspectReleaseArtifact` 會同時驗證靜態網頁建置的 `subtree: { directory, manifestSha256, artifactSha256 }`，以及原生構件的 `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`（`outputsSha256`）。
- **內嵌（Vendored）SDK 採用與回溯準備：** 使用 `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` 內嵌一個乾淨的 Omnitron 修訂版本，並透過 `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` 採用它。
  在將消費者堆疊切換至新的登錄檔 SDK 發行版本之前，請先使用以下指令準備其回溯快照：
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`，
  接著使用以下指令檢查產生的已準備權杖：
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  （`--prepare` 與 `--check` 互斥，且 `--previous` 需要搭配 `--registry-artifacts`）。

### 不可變靜態資產集區 {#immutable-static-asset-pools}

為了避免使用者在跨前端部署期間仍開啟分頁時發生 `ChunkLoadError`，請將先前的雜湊資產保留在主機位於 `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` 的不可變資產集區中：

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

每個請求都會宣告 `(project, stack, app)` 擁有者以及完整目錄的 SHA-256 資訊清單。發佈作業會拒絕位元組不同但 URL 衝突的項目，記錄用於當機復原的持久化待處理資訊清單，並針對不存在的資產傳回帶有 `Cache-Control: no-store` 的真正 `404` 回應（絕不傳回 SPA HTML 後備頁面）。伺服器端部署腳本可以使用來自 `@omnitron-dev/omnitron/operations` 的 `RemoteDeployer.carryPreviousBuildForward`（限擁有者範圍）、`immutableAssetsRoot(owner)`、`publishLocalAssets` 與 `verifyLocalAssets`（`LocalAssetProof`）。

### 在舊站台持續提供流量服務時暫存閘道器 {#prepare-gateway}

針對直接閘道器，請在**首次** Files 傳遞期間請求暫存。從具有已審查應用程式原則的已建置控制器簽出目錄中，在準備階段停止以便於切換前檢查結果。

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

準備作業會在原始站台維持上線的同時驗證候選樹狀目錄。既有的準備作業會保留其原始輸入。在啟用時，`preserve` 轉換會檢查執行中的基礎設施以及已審查的來源與目標樹狀目錄。退回作業也會檢查所選的世代。

如果發行版本變更了一個既有的 OpenResty 模組，則雙方對等節點都必須支援 `--stage-gateway-lua`。在首次準備時將其與 `--stage-direct-gateway` 一同納入。掛載的樹狀目錄中只能變更一個權限模式為 `0644` 的一般 `lua/<name>.lua` 檔案。該目錄必須在同一個閘道器容器中保持唯讀掛載。

在保留停止期間，接收端會驗證掛載的位元組、測試組態，並在驗證後允許執行一次重新載入。它必須在同一個主處理程序下觀察到穩定的替換工作者處理程序。閘道器維護隔離會在部署與通知金鑰上使用 Redis Lua 比較並交換（compare-and-set），且主機升級與應用程式推出都會在單一閘道器世代與探測權杖下驗證 `/` 與 `/api/main/health`（要求 JSON `status: "online"` 並拒絕 SPA HTML 後備回應）。應用程式推出派送會使用 `OmnitronProject.dispatchReviewedRelease`（繫結單次使用的控制器嘗試計數器，使中斷的派送能夠安全地恢復一次，並要求至少間隔 5 秒的 3 次全新健康狀態觀察結果，同時驗證 `builder.sdk` 與工作者集區控制代碼）；無人值守的 Linux 部署也可透過 `pnpm exec xec update deploy <policy>` 驅動。如果缺少回覆或工作者發生漂移，請保留兩個建置、停止紀錄與接收端日誌。在進行下一個動作之前先調解該操作。切勿重複執行重新載入。

如果直接閘道器上傳在發佈前遭到拒絕，接收端 CLI 會以 `GATEWAY_UPLOAD_REFUSED` 結束並保留接收端日誌，而不會修改即時選擇器或執行中的應用程式。控制器與接收端 CLI 都可以審查單次僅限靜態資產的重試：

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

在審查與重試時省略 `--stage-direct-gateway` 與 `--stage-gateway-lua`；Xec 會從準備日誌中復原原始的暫存輸入。審查作業會驗證原始請求、接收端上兩個已安裝的應用程式樹狀目錄、即時選擇器以及拒絕證據（通訊協定 1 會檢查符合封存檔大小與 SHA-256 的單一未觸動被拒上傳；通訊協定 2 會驗證具型別的拒絕封條）。重試僅會暫存靜態樹狀目錄，而不會重新安裝應用程式、切換選擇器或重新載入閘道器。

對於具有保留容器的本機工作樹狀目錄堆疊，請參閱 [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway)，以針對 Git 提交與即時掛載檔案審查並認證單一的本機 `lua/*.lua` 變更。在沒有作用中基礎設施監視器的已停用本機堆疊上進行冷開機後，請先使用 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` 審查保留的容器（此命令會標記 `coldGateway: true`，並需要明確的 `--review <digest>` 來記錄 `retainedGatewaySha256`），接著執行 `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`。確認冷閘道器會使應用程式保持停止狀態（`savedStart: null`、`launch: "separate-review-required"`），且不會授權啟動、SDK 更新、備份或資料庫遷移。

`omnitron fleet publish-assets` 會單獨保留不可變的公開資產。選擇一個節點 ID 或 `--local`，並提供帶有擁有者與固定來源清冊的 `--request`。回執會回報新增與重複使用的檔案。這能在切換過程中讓瀏覽器持續存取舊的雜湊區塊。

部署通訊協定會使用以已註冊服務帳戶執行的隱藏接收端命令，並搭配私有 `0600` 封存檔描述元（`O_CREAT|O_EXCL|O_NOFOLLOW`，上限 512 MiB）以及發佈前的描述元身分檢查：`omnitron fleet verify-published` 會驗證兩個已安裝的應用程式樹狀目錄與擁有者證據、`omnitron fleet probe-static` 會檢查服務帳戶與私有鎖定目錄、`omnitron fleet receive-static` 會透過 stdin 串流傳輸並驗證封存檔、`omnitron fleet review-static` 會以唯讀方式檢查拒絕證據、`omnitron fleet select-static` 會檢查或切換直接選擇器，而 `omnitron fleet gateway-operation` 會處理已核准的發佈。請執行經過審查的部署工作流程，而不要手動呼叫這些工作者命令。請參閱[主機升級指南](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-UPGRADES.md)。

針對需要暫存相容相同 SDK 退回發行版本（`xec recovery-handlers`）、驗證歷史登錄檔遷移程式（`reviewRegistryCliRelease`）以及協調已註冊 PostgreSQL 資料擁有者（`xec migrate-release`）的加法型 PostgreSQL 遷移，請參閱[經過審查的加法型 PostgreSQL 遷移](./migrations.md#reviewed-additive-postgres-migrations)。

### 驗證下一次背景程式啟動 {#verify-daemon-startup}

在進行受控的背景程式（daemon）升級之前，Omnitron 會將目前提供服務的清冊與全新背景程式從磁碟載入的組態進行比較。若缺少應用程式或發行路徑過時，則在停止背景程式之前就會在預檢階段失敗。分岔背景程式的實際 Node 可執行檔會被擷取並在受控重新啟動時重複使用，而不會變更主機的全域 Node 連結。Systemd 升級會保留所擷取單元的執行時期繫結。還原後必須通過應用程式專屬的健康檢查。

沒有執行時期的新節點會預設使用 Node 22.23.4。既有的執行時期不會在全域層級被部署作業取代。升級執行其他軟體的主機時，請檢查應用程式引擎相容性並使用明確限定範圍的執行時期或監督程式組態。
