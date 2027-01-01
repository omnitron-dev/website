---
id: "zh-tw/omnitron/releases"
slug: "/zh-tw/docs/omnitron/releases"
title: "發布與驗證"
description: "從固定的專案與執行時期提交進行建置、驗證產物、在堆疊上進行證明，並保留復原路徑。"
locale: "zh-tw"
canonicalId: "omnitron/releases"
canonicalSha256: "be73707090a3aaf6"
---

# 發布與驗證 {#releases-and-verification}

`omnitron release` 將建置產物與部署產物分離。每個發布版本都會記錄用於建置其應用程式的**專案提交**與 **Omnitron 提交**。建置會在乾淨的複製版本中執行，並儲存其驗證關卡、產物與資訊清單。

## 本地 SDK 開發與登錄檔部署 {#local-sdk-development-and-registry-deployments}

為您的工作區[設定套件登錄檔](../getting-started/package-registry.md#project)。為建置執行器配置獨立的讀取器。建立發布版本前，請先驗證固定的版本皆可取得。

在您的 pnpm catalog 與產生的登錄檔鎖定檔中，提交確切的平台版本。搭配本地框架簽出時，`omnitron sdk init` 會為取用端儲存庫準備一個小型的 pnpm 掛鉤。請提交該掛鉤及其更新後的鎖定檔。在切換已安裝的相依套件前，請先停止工作樹中的應用程式。從取用端工作區執行：

```sh
omnitron sdk dev /work/framework --stack dev
```

該指令會建置所選套件，並驗證它們在工作區匯入端之間的實體解析結果。位於 `.omnitron/dev-sdk` 下的私人設定檔會為一般安裝、測試指令與 IDE 提供本地覆寫與 pnpm 鎖定資訊。編輯平台程式碼期間請保持此指令執行。它會監看原始碼變更、等待建置成功，接著重新整理指定本地堆疊中已啟用監看原則且受影響的線上應用程式。Vite 前端可透過其正常的 HMR 路徑提供所選套件的已建置模組。若要自行控制應用程式重載，請省略 `--stack`。使用 `--no-watch` 可單獨安裝該設定檔。若要恢復執行，請使用 `omnitron sdk dev --stack dev`。已儲存的選取項目會持續保留，但監看器為前景程序：當該指令結束時，監看器也會隨之停止。

變更選取項目時，會先將目前的相依套件安裝與建置輸出保留在 `OMNITRON_DEV_CACHE` 中。此復原複本與應用程式資料庫備份彼此獨立：它能讓 `sdk recover` 在不重新建置或重新解析相依套件的情況下，還原完全相同的先前 SDK 位元組。請將快取置於具備足夠空間以容納所回報保留位元組數的開發磁碟區上。當選取項目已處於啟用狀態時，明確的單次重建或經審查的啟動也會保留一份復原複本。命中 Turbo 快取時，仍可能會取代輸出目錄中的檔案。

自 Omnitron 0.4.13 起，每一行 SDK 進度資訊都會標明下一個階段的名稱，並顯示已完成階段的耗時與總經過時間。清查（Inventory）階段會測量所選檔案；保留（Retention）階段會複製檔案並檢查複本；驗證（Verification）階段則會再次檢查原始檔案並儲存復原證明。回報的 MiB 數值涵蓋相依套件與產生的輸出檔案。

檔案讀取、輸入檢查、收據雜湊、封存檔驗證與獨立複製均以受限的並行度執行（跨共用通道平行複製同層目錄樹、對大型目錄樹採用可取消的工作執行緒雜湊運算，並在驗證已安裝框架封存檔期間使用共用的檔案描述子配額）。進度行會在 `retain` 期間最多每 2 秒回報一次、以及於 `verify` 時回報一次已完成的一般檔案、符號連結與邏輯 MiB 數量（涵蓋包含已捨棄快取候選項目與複製檔案在內的邏輯位元組數，而非實際實體磁碟使用量）。復原證明會依決定性順序記錄內容、檔案模式與符號連結。若複製失敗，系統會等待所有作用中的寫入器完成後，再移除私人的暫存目錄。復原作業會拒絕外部修改或無法確立擁有權的中斷寫入。進行復原前請先停止來源端的使用程序；逾時並不能證明舊的寫入器已經停止。

針對刻意停止的工作樹堆疊，請先確認其上次停止時已保留基礎設施。針對該已停止狀態取得新的啟動審查，接著將其摘要提供給 SDK 監看器：

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

監看器會建置 SDK，並針對該次停止狀態請求一次啟動。首批確認的應用程式世代會建立 SDK 收據。若回覆遺失，請在重試前先檢查回報的狀態。自行管理 HMR（`watch: false`）的應用程式會分開回報。若只需執行單次經審查的啟動，請加上 `--no-watch`。

`omnitron --json sdk status` 會回報作用中的來源與已驗證的匯入數量。
加上 `--explain` 可執行離線診斷，比對本地登錄檔中繼資料、簽出修訂版本／樹狀結構、鎖定檔／輸入項目、已解析的 SDK 版本與 `previous.identity`（將較舊的 macOS 收據識別為 `device-changed-without-uuid` — 新的 macOS 收據會繫結 APFS 磁碟區 UUID 與 inode，使重新掛載後仍可驗證，且 `verifyPreparedRegistryInputs` 支援從較舊的裝置編號收據進行移轉），且不會連線至執行擁有者（`admission: "not-checked"`）。
加上 `--stack dev` 可將現有收據與擁有者目前的世代進行檢查，包含透過在經審查的本地執行時期準備期間所記錄之唯讀 `registrySdk` 基準線驗證的一連串已接受 `local-sync` 執行時期更新（該基準線會將連結的 `registeredPath` 邊界解析為其實體 `root`，且絕不會變動安裝收據或授權 SDK 選取／復原）。
若要在不影響其他堆疊的情況下，於未變更的已接受登錄檔 SDK 上確認單次全新的 `preserve` 啟動（或僅限於已宣告之 `staticCheckoutFiles` 的變更），請執行
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
（或 `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`）。
`sdk reattest` 與 SDK 轉換中的取用端儲存庫修訂版本接受符合 `--show-object-format=storage` 的完整小寫 Git 物件 ID，格式可為 **SHA-1（40 個十六進位字元）** 或 **SHA-256（64 個十六進位字元）** — 縮寫雜湊與標籤均會被拒絕，轉換或靜態審查中的兩個簽出必須使用相同的取用端物件格式，而框架／執行時期修訂版本（`--omni-commit`、`--reader-commit`、`framework`）則維持使用 40 字元的 SHA-1。
在執行 `sdk registry --prepare/--check/--review` 期間檢查固定不同 pnpm 版本的同儕本地專案時，請將 `OMNITRON_SDK_INSPECTION_PNPM` 設為 pnpm 執行檔的絕對路徑。在**首次**限定範圍的登錄檔轉換中（使用 `omnitron sdk registry --previous-registry-artifacts --stack <name>` 搭配 `--prepare` 或 `--prepared --start-stopped` 且無先前的 SDK 啟動收據），規劃器可以在對最多 16 個 `dist/**/*.js` / `dist/**/*.d.ts` 檔案（總計 `<= 8 MiB`）之確切 LF 文字取代進行嚴格的記憶體內驗證後，保留一個位於 `patches/<name>.patch` 下的確切已提交 `@omnitron-dev/prism@<semver>` 修補檔（一般 Git blob `<= 1 MiB`，由 `pnpm-workspace.yaml` 參照並在鎖定檔中以 SHA-256 固定）以供復原使用；經過驗證的修補檔會顯示於 `plan.before.rollbackPatch` 下（並納入審查摘要的涵蓋範圍），而候選發布版本則必須升級至不同的 `@omnitron-dev/prism` 版本與框架提交，且**不得**包含任何 `@omnitron-dev/*` 修補檔。請參閱 [SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/SDK-REATTEST.md)。
停止使用開發版 SDK 的應用程式後，請選擇符合專案鎖定檔發行方式的指令。

| 專案發行方式 | 從開發模式返回 | 驗證方式 |
| --- | --- | --- |
| npm 套件 | `omnitron sdk registry` | 已安裝版本與 SHA-512 雜湊值符合凍結的登錄檔鎖定檔。 |
| 已提交的 SDK 封存檔 | `omnitron sdk vendored` | 封存檔 Git blobs、鎖定檔雜湊值、已安裝的套件檔案與遞移框架相依套件皆相符。 |

在根套件清單中將 `omnitron.release.frameworkInput` 設為 `"registry"` 或 `"vendored"`，即可要求發布建置使用該輸入來源。針對 vendored 發布版本，請使用 `--omni-commit` 提供完整的框架修訂版本，並提供用於重現建置的原始碼儲存庫。建置器會在安裝專案前檢查封存檔。若發行方式切換過程遭到中斷，請使用 `omnitron sdk recover`。

## 重建產物 {#rebuilding-an-artifact}

指定目標的建置會解析與守護行程相同的堆疊名稱。它會從乾淨簽出中的已註冊目錄讀取 `omnitron.stacks.json`，接著套用生態系統檔案中的宣告，並在名稱衝突時以生態系統檔案優先。產物選取、資料庫移轉程式與閘道靜態檔案都會使用該解析後的對應表。無效的堆疊檔案會中止建置。

請註冊包含生態系統設定的目錄。建置器會在所選提交複製整個儲存庫，並從其已註冊路徑讀取此設定。從該位置起，它會向上尋找直到儲存庫根目錄為止最接近的已提交 `pnpm-lock.yaml`。該鎖定檔所在的目錄負責相依套件安裝、工作區建置與驗證關卡。巢狀設定可以共用 monorepo 鎖定檔。資訊清單會在 `project.directory` 中記錄其相對路徑。

請將 `@omnitron-dev/titan` 宣告為每個啟動（bootstrap）應用程式的執行時期相依套件。在封裝期間，建置器會在已安裝的應用程式相依圖中解析其公開進入點。若 Titan 相依套件僅由上層工作區提供，此檢查會在寫入封存檔之前失敗。

請搭配已簽入的鎖定檔及其固定的套件管理器，從乾淨的專案與框架提交進行建置。乾淨框架套件中的建置時間戳記為提交時間；發布記錄則會記載建置實際執行的時間。沒有 Git 中繼資料的原始碼匯出檔可以以整數 Unix 秒數提供 `SOURCE_DATE_EPOCH` 作為建置時間戳記。CI 會比對兩個獨立編譯與打包的封存檔之 SHA-256 雜湊值，並驗證變更檔案內容或可執行權限時雜湊值會隨之改變。

相同的封存檔雜湊值僅能識別交付的位元組內容。它們本身無法識別正在執行的程序，也無法證明為 macOS 建置的原生相依套件能在 Linux 上執行。檢查堆疊時，請使用啟動收據與目標環境的執行時期。

### 選擇建置儲存位置 {#choose-build-storage}

原生建置器、發布目錄、產物檢查與清理作業都會使用相同的 `OMNITRON_RELEASES_DIR`。若未設定此變數，發布版本會存放於 `$OMNITRON_HOME/releases`（預設為 `~/.omnitron/releases`）。請在控制器與 CLI 的環境中同時設定此變數，以將原始碼簽出、已安裝的建置相依套件、日誌與產物置於專用磁碟上。

請先在已掛載的建置磁碟上建立目錄。例如：

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

發布目錄必須是絕對路徑且已預先存在。無法使用的磁碟會導致作業失敗；Omnitron 不會建立替代掛載路徑或退回使用系統磁碟。暫時建置輸出會使用作業系統暫存根目錄（macOS/Linux 上的 `TMPDIR`，Windows 上的 `TEMP`/`TMP`）下的唯一私人目錄。每個子程序都會接收該私人目錄；正常完成、失敗與取消時皆會將其移除。建置程序若遭到突發終止，可能會留下暫存資料。當測試會建立 Unix sockets 時，請保持暫存根目錄路徑簡短。`--keep-source` 會保留原始碼簽出，但不會保留暫存檔案。

儲存位置選擇權屬於主機層級。單次建置的環境變數覆寫無法變更這些路徑。變更目錄並不會自動移轉現有的發布目錄：請保留其產物與註冊資訊，並協調任何搬遷作業與作用中的建置及部署。正在執行的控制器必須透過其正常、經審查的啟用流程接收相同的設定。

### 驗證獨立的工作複本 {#qualify-a-separate-working-copy}

在每個簽出複本中，使用專案釘選的 Node 目標版本與 pnpm 版本安裝相依套件。請保持 `verifyDepsBeforeRun: error`。指向另一個簽出複本整個 `node_modules` 的符號連結，也會重複使用該簽出複本的工作區狀態與連結；僅有相同的鎖定檔案並不足以使它成為目前簽出複本的安裝結果。請改為共用套件管理器的[內容可定址存放區](https://pnpm.io/symlinked-node-modules-structure)。在全新的簽出複本上，照常執行專案宣告的檢查：

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

當存放區已包含所有必要套件時，請使用 `--offline` 進行安裝。缺少套件即視為先決條件失敗。請維持鎖定檔案、封存檔完整性檢查及允許的建置指令碼完整無缺。直接執行底層測試二進位檔案有助於診斷失敗原因，但不能證明一般套件管理器進入點已通過驗證。原生相依套件必須與所選的 Node、作業系統及架構相符。

工作複本檢查涵蓋該次執行期間存在的檔案。進行發行時，請提交預期的原始碼並使用現有的建置器。它會建立全新的複製、從凍結的鎖定檔案進行安裝，並記錄所宣告的閘門與產物。對於內含的框架封存檔，請提供其完整的原始碼修訂版本及包含該版本的本地儲存庫；建置器會重現並驗證其位元組。重現過程會在停用 Turbo 快取讀取的情況下，執行框架所宣告的 `pnpm run build`（包括任何輔助產生與宣告步驟），且不會以部分任務清單替代。在執行應用程式安裝或閘門之前，結果必須與每個已提交封存檔的 SHA-512 相符。本地 Git 儲存庫為受支援的來源，不需要執行推送。

目前的 SDK 套件建置會從工作區鎖定檔案解析編譯器。對於歷史版本的 SDK，請將該修訂版本所需的建置工具保留在隔離建置器的 `PATH` 中。若其建置指令碼會呼叫 `npx`，請一併包含釘選的 Node.js 發行版所隨附的 npm CLI。在驗證完整發行版本之前，請先在相同的映像檔、相同的 `PATH` 與網路原則下執行套件所宣告的建置。完整建置的收據會標示產生的產物。

隔離的控制器目錄可將驗證註冊與輸出隔離在執行中控制器的登錄檔之外。請為該次嘗試建立一個全新目錄、保持其常駐程式處於停止狀態，並對兩個指令使用相同的目錄：

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

註冊包含 `omnitron.config.ts` 的目錄（該目錄可巢狀位於 monorepo 中）。透過工作區 `package.json` 中的 `omnitron.release.gates` 或其現有的 `scripts/gates.mjs`（必須為釘選提交中的一般 Git blob）來宣告閘門，兩者不可同時使用。選用的 `omnitron.release.gateTimeoutMinutes` 會將已宣告的 `omnitron.release.gates` 名稱對應至整數分鐘的期限（`1..1440`，預設為 `120` 分鐘，記錄於每個 `GateOutcome.timeoutMs` 中）。建置器會在安裝之後以及執行**每個**閘門指令碼之前，依據釘選的 Git 提交驗證 `package.json` 中的閘門名稱、逾時設定、`omnitronEsbuildRecovery` Git 輸入與指令碼主體，以及 `scripts/gates.mjs` 的存在與類型，使生命週期掛鉤無法在簽出後竄改閘門原則。若兩者皆未設定，清單會記錄為 `not-run`；產物本身不能作為測試通過的證據。`OMNITRON_HOME` 僅隔離控制器狀態，並不隔離測試資料庫、應用程式連接埠或外部服務。請為專案的檢查另外設定這些項目。

### 保留套件管理器的解析語意 {#keep-package-manager-resolution-semantics}

經過驗證的發行版本會保留從其凍結鎖定檔案安裝的正式環境相依性圖譜。建置重用會對有效的 pnpm 覆寫規則、其順序以及本地覆寫封存檔內容進行雜湊運算。因此，版本限定的檔案、別名、指定父層的選擇器以及相依性移除都會參與同一個建置識別，而不會被轉換為其他套件管理器的規則。在相同路徑更改封存檔位元組會使重用失效；而在另一個暫存路徑使用相同的簽出複本則不會。本地覆寫封存檔必須留在所選工作區內，並保留其經驗證的位元組。

可由 npm 安裝的原始碼套件組合則是另一種輸出。其支援的覆寫格式較為受限。特別是 pnpm 的 `parent>child` 僅針對直接子相依，而 npm 的巢狀覆寫則會連帶影響更深層的後代相依。Omnitron 會拒絕不支援的轉換，而不是擴大其影響範圍。版本限定的本地封存檔同樣需要經過驗證的發行路徑：

```bash
omnitron release build <project>
```

這會為所選目標封裝經過驗證的已安裝圖譜，且不會放寬原始碼、鎖定檔案、封存檔或執行時期的准入檢查。請參閱原生的 [pnpm 覆寫語意](https://pnpm.io/settings/dependency-resolution#overrides) 與 [npm 套件組合覆寫語意](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides)。

### 將儲存庫識別與認證憑證分開 {#keep-repository-identity-separate-from-credentials}

儲存庫位址會成為 CLI、Console 與匯出清單中的公開建置來源資訊。請使用 Git 憑證輔助程式或 SSH 代理程式進行驗證。發行建置會在複製或記錄位址之前，拒絕包含 HTTP 使用者資訊、密碼、查詢參數或片段的遠端 URL。一般的 SSH 使用者名稱與本地儲存庫路徑仍受支援。

現有不安全或格式錯誤的清單會被回報為**無效清單（invalid manifest）**，並附帶安全的拒絕原因；它不會被呈現為未完成的建置。目錄會保留並隱藏其原始中繼資料，包括內嵌的生產者清單。准入檢查會驗證相同的識別資訊，而不變更其釘選的位元組。請還原經驗證的原始清單，或使用不含憑證的遠端位址建立新的發行版本；編輯已選取的清單會使其摘要失效。

### 獨立的專案操作 {#independent-project-operations}

專案團隊可從 CLI 或 Console 中的 **Releases → Build** 提交控制器建置。兩者皆會提交至相同的 Netron 服務。回傳的工作 ID 可在各用戶端之間識別該項作業。關閉用戶端後，工作仍會繼續由控制器監管。

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

執行 `omnitron --json release preflight` 可檢視已安裝的工具、建置槽位與發佈支援狀態。Console 建置對話方塊會讀取相同的能力資訊，並相容於僅具備單一獨佔建置器的舊版控制器。不同專案可以同時進行建置。重複的提交會遭到拒絕，並回傳現有的工作 ID；請使用該 ID 來追蹤或取消工作。控制器預設最多同時啟動兩個建置，或在單一 CPU 的建置器上啟動一個。請在執行個體設定中設定 `releaseBuildConcurrency`，以符合 CPU、記憶體、磁碟與測試服務的容量。後續專案會依提交順序排隊等候。取消佇列中的工作會在安裝或執行前將其移除。每個執行中的工作皆擁有各自的原始碼目錄、記錄檔、處理程序群組與取消訊號。

佇列中與執行中的工作會顯示於專案的 **Releases** 檢視中。全域工作區則會顯示跨專案的進行中工作。操作員可以取消單一工作，檢視者可以檢視其進度。覆寫環境變數需要管理員權限。工作歷史記錄會保留環境變數名稱，並省略其值。控制器重新啟動後，最終清單會復原該結果。未完成的工作會被標記為已中斷並可供檢視；請透過新的提交來重試。

#### 部署通過驗證的發行版本 {#deploy-a-qualified-release}

請在與執行目標相符（包含 Node 執行檔、ABI 與 libc）的機器上進行建置。前景執行的 `release build` 進入點支援在沒有運作中控制器的隔離 CI 建置器上執行。已設定的共用相容 S3 發行存放區可在建置器與控制器之間傳遞通過驗證的發行版本。索引會在所有位元組均送達後才發佈。目前的寫入器會以 SHA-256 定址每個承載，並使用條件式 S3 PUT 提交格式 2 的索引。在相同 ID 下同時發佈不同建置的並行發佈者，無法覆寫已勝出的承載。針對同一建置的並行量測結果則會與目前索引合併。讀取器會在安裝發行版本前驗證每個承載與清單。

在啟用格式 2 寫入之前，請先升級會向共用存放區發佈或從中提取的控制器。目前的讀取器同樣支援格式 1。未變更的舊版索引會維持格式 1；更新其內容或執行修復操作則會發佈經過驗證的格式 2 快照。已安裝的應用程式會使用其本地選取版本。S3 端點必須支援條件式 PUT 與強式 ETag。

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

當控制器通告已設定的發佈目的地時，**Releases → Build a release** 會提供 **Publish verified build to shared store** 選項。兩個用戶端會提交相同的工作。發佈會在所有閘門通過且所請求的產物建置完成後開始。最終收據包含索引的 SHA-256。若控制器遺失了回應，請檢視該工作並使用 `release push <id>` 來協調已完成的建置。隔離的建置器仍可執行前景建置，並從已設定的機器透過 `release push` 發佈其經檢查的目錄。

**Releases → Deploy** 與堆疊的發行對話方塊接受從目錄選取或指定確切的發行 ID。初始檢查為唯讀操作。**Fetch and verify** 會將缺少的發行版本傳輸至控制器目錄，並重複執行目標准入檢查。準備階段也會為本地堆疊暫存已安裝的封存檔。不同堆疊上的操作員若請求相同的缺少發行版本，會共用該次下載。未完成的本地目錄會保持完整以供調查。明確執行 `stack start --release` 時可直接從已設定的存放區自行擷取；自動恢復則會使用已安裝的選取版本。

在啟動期間，互動式 CLI 與 Console 會針對所選專案、堆疊與發行版本顯示即時變化的節點與應用程式觀測結果。在執行持續進行時，對話方塊仍可開啟該堆疊。傳輸完成或進度摘要無法使用，並不代表啟動已定案。部署完成後，請檢視啟動收據與應用程式就緒狀態。復原會透過相同的准入與啟動操作使用前一個經過驗證的發行版本。當遷移會變更永續資料時，請檢查資料庫相容性並保留堆疊專屬的復原點。

建置槽位與部署租約分別保護不同的資源。在不相交的節點上，各專案會獨立部署。不可變部署在共用節點上最多會等待已識別的寫入者五分鐘。可在堆疊宣告中將 `settings.deploymentLeaseWaitSeconds` 設定為 0 到 1800；設為 0 會在發生爭用時立即回報。`stack progress` 與 Console 部署檢視會顯示被佔用的節點以及持有該租約的堆疊。等候期間會釋放其他已取得的節點。發生爭用後，在首次進行變更之前會先執行一次新的准入檢查。未解析的遠端指令需要進行檢視。不可變部署必須讓所有目標節點皆可連線，才能取得其租約。

控制平面設計文件說明了共用主機的擁有權邊界與失敗情境。[多專案部署稽核與設計](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### 檢查遷移來源 {#inspect-migration-provenance}

應用程式成品會在 `artifacts[].packageSource` 中記錄其所屬的 Git 套件。`migrations`
對應表會識別受追蹤的遷移檔案；`migrationPrograms` 則會識別明確宣告的進入點模組，
包含檔名中未包含 `migrations` 的登錄檔。

每個已宣告的進入點都會記錄來源路徑、Git blob 與 SHA-256，以及來自實際封裝閉包
（packed closure）的編譯後路徑與 SHA-256。建置器會使用與部署相同的資料庫擁有權與
堆疊覆寫設定。使用 `--for <stack>` 時，會記錄該堆疊的宣告；未指定堆疊時，則會
合併已設定的堆疊，並拒絕互相衝突的繫結。它會驗證實體檔案與已提交的來源位元組，
而不會執行應用程式或遷移程式碼。

程式來源記錄並不能證明資料庫中已執行了哪些遷移，也不會盤點每一個匯入的來源檔案。
新增遷移時，登錄檔可能會隨之變更；其指紋與不可變的遷移檔案對應表是分開記錄的。
共用的 Kysera 執行器仍負責將已套用的遷移內容與資料庫歷史記錄進行比對。匯入的
應用程式會保留建置者的記錄。較舊成品中若缺少記錄代表**未知（unknown）**，且空的
遷移檔案對應表並不代表沒有遷移程式。

### 在不執行的情況下檢查封存檔 {#inspect-an-archive-without-running-it}

當工具需要離線檢查已編譯的模組、原生二進位檔案或靜態資源時，請使用公開的
`@omnitron-dev/omnitron/release-archive` 進入點：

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

請從已審核的發布版本選擇中取得 `trustedManifestSha256`，使其獨立於受檢查的存放區。
檢查結果包含取用端成品、其原始建置者與目標環境、已驗證的閉包，以及每個請求檔案的
大小與 SHA-256。預設存放區可透過 `releasesRoot` 覆寫。

檢查流程會重用發布版本載入、受限解壓縮與完整閉包驗證機制。它允許目標環境與執行
檢查的機器不同，且絕對不會匯入應用程式程式碼、啟動擁有者或記錄安裝狀態。請求的
檔案必須是實體的一般成員檔案。雜湊計算採用串流處理；啟用 `includeContents` 時，
每個檔案上限為 4 MiB，每次請求上限為 16 MiB。除了啟動進入點之外，最多可請求
64 個檔案。無論成功或失敗，私有暫存複本都會被移除。現有完整樹狀驗證器的資源限制
依然適用。

這能證明封存檔相對於受信任清單的完整性，但不代表具備部署權限、已通過發布閘道、
應用程式行為正確或遷移安全無虞。若舊版封存檔未記錄編譯後的啟動進入點、閉包或目標
環境，將會遭到拒絕。共用載入器會驗證所選發布版本中的所有封存檔，因此若同級成品
缺漏或損毀，同樣會導致檢查遭拒。

### 符合執行目標環境 {#match-the-execution-target}

經過檢查的應用程式封存檔包含其編譯後的程式碼、正式環境相依套件、已安裝的選用套件
以及已解析的同級相依套件。請使用目標作業系統、架構、Node 二進位檔案與 libc 進行
建置。`omnitron release show <release>` 與 **Releases → Built with** 會顯示目標
環境；較舊的清單則會顯示 *Target not recorded*（未記錄目標）。JSON 輸出中亦包含
Node 執行檔的摘要值。

應用程式擁有其完整的 SDK 與啟動配接器。本機與遠端安裝皆會保留相同的已封存相依
圖譜：套件位元組、同級相依套件、選用相依套件與模組識別資訊，皆維持建置時所核准的
內容。獨立更新的擁有者僅提供處理程序監管與確切的 Node 執行檔，不會替換應用程式
自身的 Titan 或 Omnitron 套件。應用程式 SDK 提交版本與擁有者提交版本為各自獨立的
識別資訊，兩者可以不同。

兩種路徑皆採用相同的受限封存檔解壓縮與閉包驗證。在執行之前，它們會驗證封存檔摘要
與大小、編譯後的啟動進入點、私有套件圖譜、完整裝載內容、目標環境以及允許的 Node
選項。經檢查的傳遞流程完全離線執行，不會安裝相依套件或重新繫結圖譜。若發生不符，
操作將遭到拒絕並回報原因；請針對所需目標重新建置，或修復宣告的輸入來源，切勿直接
修改已安裝的封存檔。

遠端准入與經檢查的傳遞皆使用相同的已驗證原生擁有者探測。該探測會驗證已註冊的
監管器、運作中的處理程序、密封執行時期以及私有的 Netron 常駐執行協定 1。探測器
會直接使用擁有者實際的 Node 執行檔來量測目標環境，獨立於控制器與 SSH 登入 Shell。
准入檢查會將平台、架構、Node 版本、原生 ABI、執行檔 SHA-256 與 libc 與每個成品
的建置者進行比對。相符的框架提交版本無法替代此驗證證據；不同的框架提交版本本身是
允許的。

接收端後端會從其經過驗證的執行時期提供解壓縮器；擁有者則提供執行繫結。在傳遞、
註冊與啟動之前，系統會檢查擁有者 ID、PID 與控制器紀元。遇到未知協定、耦合的
背景程序或已變更的授權時，操作會遭到拒絕。這些檢查保留了既有的角色與接收端隔離
要求；它們並非跨節點的交易操作。較舊的擁有者仍可執行其應用程式自身相容的 SDK，
而無須宣稱具備較新的啟動收據能力。

選用的 `NODE_OPTIONS=--max-old-space-size=<MiB>` 設定必須與封存檔中記錄的值相符。
額外的模組路徑、載入器與預載項目無法通過驗證。啟動後，擁有者會驗證應用程式進入點、
執行時期以及已安裝的檔案樹。啟動收據讓 CLI 與 Console 得以區分傳遞歷史記錄與
處理程序實際正在執行的發布版本。

### 解讀遺失回覆後的遠端啟動狀態 {#remote-start-evidence}

連線中斷會留下兩個獨立的問題：接收節點是否已啟動應用程式？控制器是否能確認目前正在執行哪個發布版本？在重複執行啟動之前，請先檢查接收端的啟動收據、線上應用程式數量以及應用程式健康狀態。

在 SSH 回覆遺失後，控制器可以讀取接收端限定範圍的診斷資訊。它能區分待處理結果、逾時、背景程序連線遺失以及已變更的組態。部分啟動的狀態中可能包含線上應用程式的數量。原始 CLI 輸出則會保留在接收節點上。

當唯一尚未完成的檢查是初次 Docker 健康探測時，佈建程序最多可等待兩分鐘。在安裝應用程式之前，它會檢查相同的容器識別資訊以及完整的佈建結果。

### 釘選本機堆疊 {#pin-a-local-stack}

本機堆疊可以將其應用程式碼與開發者的簽出目錄分開管理。其選定的發布版本會指定未來
啟動時使用的封存檔與清單。已註冊專案的組態仍會提供其工作目錄、環境變數、資料位置
與基礎設施設定。從未選定過發布版本的堆疊則會繼續從其工作樹啟動。

准入檢查會將組態的來源輸入與發布版本的提交進行比對。相對匯入可能會存取同一儲存庫
中任何位置的同級組態或共用檔案；這些檔案與隨附的組態目錄都會納入檢查範圍。被使用
的符號連結及其解析後的目標都會納入檢查：僅變更連結本身，無法暗中切換為具有相同
現有位元組的另一個組態。每一個被使用的連結（包含目錄路徑中的連結）都必須受到追蹤；
其解析後的目標必須保留在同一儲存庫內，且不得為被忽略的來源輸入。相同的規則也適用於
隨附組態檔案所使用的連結。未追蹤或逸出儲存庫的連結、被忽略的目標、位於儲存庫外部的
匯入程式碼，以及沒有獨立已驗證繫結的 Git 子模組內來源，皆會導致准入遭拒。

輸入盤點錯誤會直接中止準備作業，而不會暗中縮減受檢查檔案的集合。一般被忽略的
執行時期檔案（例如由組態明確讀取的本機端機密資訊）仍屬於執行時期輸入，其位元組
不會針對發布提交進行驗證。此例外並不使被忽略的匯入程式碼或被使用符號連結的被忽略
目標獲得准許。來源收據不會驗證受信任組態程式碼所能讀取的每一個外部檔案或服務。

1. 針對本機執行目標建置專案發布版本。每個應用程式都需要一個已封裝的進入點與完整的
   正式環境相依圖譜。Bootstrap 應用程式必須自行解析相容的 Titan 與 Omnitron
   配接器。預設的已封裝 bootstrap 為 `dist/bootstrap.js`。若要選擇套件內的其他
   已編譯 JavaScript 檔案，請設定應用程式的 `releaseEntry`。
2. 執行 `omnitron --json stack prepare-release <project> <stack> <release>`。
   準備作業會驗證封存檔並將其暫存至私有目錄中，且可在堆疊持續提供服務期間執行。
   成功的準備作業可能會回報 `prepared: true`、`ok: false`、`state: "requires-stop"`，
   表示檔案已就緒，但使用中的應用程式仍在執行先前的程式碼。
   對於獨立擁有的本機堆疊，`declarations: "refresh-required"` 代表控制器必須先
   取得此特定候選版本的宣告，才能審核資源保留狀態。管理員可在目前部署持續提供
   服務時執行 `omnitron topology refresh <project> <stack> --release <release>`，
   並檢查任何個別應用程式的擷取失敗項目。接著再次檢查准入狀態，並執行
   `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`，
   在排程停止作業前先檢視實際資源。需要停止的部署配置仍會回報該狀態。
3. 從 `omnitron --json stack status <project> <stack>` 記錄目前的選擇狀態，並協調
   確認應用程式的維護時段。若要維持資料庫與其他堆疊容器持續運作，請先檢視
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`，再以
   相同模式搭配 `--review <digest>` 執行。這會停止應用程式、停用自動恢復，並保留
   基礎設施擁有權與選定的發布版本。繼續前請確認每筆停止收據。僅在已審核的計畫包含
   移除容器時，才省略 `--keep-infrastructure`。請保留先前的發布版本或工作樹以便復原。
4. 執行 `omnitron stack start <project> <stack> --release <release>`。驗證應用程式
   就緒狀態與來源專屬的健康檢查。後續的一般啟動（包含控制器復原）皆會選取相同的
   清單。專案重新載入時也會保留該實體發布進入點。

控制器會將選定的 ID 與清單 SHA-256 儲存在 SQLite 中。當應用程式定義變更時，擁有者
會讓應用程式保持隔離狀態。若擁有者在切換期間遺失確認訊息，請先檢查堆疊狀態，再明確
執行啟動指令以完成操作。若發布內容遭到變更或遺失，將會阻擋啟動。

在測試控制器當機復原之前，請確認新世代的 `execution.recovery.status` 為 `ready`。
停止或啟動應用程式會使先前的憑證失效。若在取得下一個憑證之前發生當機，常駐擁有者
會繼續為其應用程式提供服務，而監管器則會等待協調完成。請參閱[後端當機後的
復原](./backend-handoff.md#recovery-after-a-backend-crash)。

若要回復，請確認受影響的應用程式均已停止，然後使用先前的發布版本 ID 執行相同的
啟動指令。若原始來源為工作樹，請使用 `omnitron stack start <project> <stack> --working-tree`。
此選擇會影響後續的重新啟動行為。在停機期間發生的資料庫遷移、外部寫入與事件，
需要另行規劃相容性與復原方案；僅回復程式碼並不會還原這些資料。

本機釘選需要在 macOS 或 Linux 上有已連線的獨立執行擁有者，並具備建置時記錄的 Node
執行檔摘要。由另一個控制器擁有的配置會從該控制器取得其發布版本。提供可變工作樹
靜態目錄服務的本機閘道器無法使用此發布版本選擇機制。依賴封存檔外部指令碼或符號
連結的應用程式，必須先將該相依項目封裝進去，才能進行釘選。

### 變更本機堆疊的應用程式 {#changing-a-local-stacks-applications}

當本機堆疊新增或移除應用程式時，請採用相同的發行版本準備、經檢視的停止與明確啟動流程。未鎖定（unpinned）的開發堆疊會以其已註冊的組態使用相同的擁有者（owner）合約。擁有者必須宣告支援 `stoppedStackReconciliation@1`。CLI 的 `stack prepare-release` 與 Console 的發行版本准許（release admission）介面會顯示哪些保留的註冊將被退役。較舊的擁有者會在所選發行版本變更之前，回報所需的擁有者升級。

1. 保留先前的組態、發行版本與資料復原計畫。準備新的組態與發行版本，其中須包含任何匯入應用程式的完整生產者（producer）封存檔。單憑共享 worker 的指令碼雜湊值並無法鎖定其匯入的 SDK。
2. 檢視並完成**整個舊堆疊**的停止作業。其保留清冊包含已從目標組態中移除的應用程式。當資料庫與其他容器必須維持運作時，請使用 `--keep-infrastructure`。
3. 明確啟動新的發行版本。擁有者會驗證確切的已停止世代（generations）、釋放過時的原始碼監看（source watches）、更新保留的定義，並退役目標相依圖之外的註冊項目。接著便會准許依正常相依性順序啟動。記錄檔、成品（artifacts）與基礎設施均會保留。
4. 驗證每個應用程式所觀測到的發行版本與健康狀態。若控制器（controller）發生中斷，請檢查實際的擁有者狀態並明確重試所選的啟動作業。冷復原（cold recovery）會讀取相同的 SQLite 選擇狀態。開機啟動與自動恢復永遠不會自行移除保留的應用程式。

若要回滾（rollback），請停止目前的堆疊、還原先前的組態，並明確選擇其先前的發行版本。先前退役的註冊項目會從原本已封裝（sealed）的成品重新建立。過時的計畫、未確認的行程結束、未完成的操作或失敗的持久寫入（durable write）都會阻擋此轉換；系統不會將其視為成功移除。

對於在宣告支援 `stoppedStackReconciliation` 的接收端上進行可逆的單一應用程式擴充，`omnitron stack check-release` 與 `omnitron stack start` 支援 `--infrastructure preserve --add-application <name>`（適用於沒有啟動相依性或移轉作業的單一獨立應用程式）以及搭配 `--deployment-review` 使用 `--return-expansion <digest>` 來乾淨地回復。

如此一來，獨立的開發堆疊便可提供 HMR，同時共享服務堆疊仍能維持其已封裝的生產者圖。分割現有的混合堆疊時，仍需對屬於該舊堆疊的所有應用程式進行一次經檢視的停止作業。這並不提供公開且持久的個別應用程式停止或來源選擇功能，也不會在未檢視受影響共享服務的情況下讓整組堆疊的切換變得安全。

### 開發模式與所選發行版本 {#development-mode-and-a-selected-release}

本機堆疊可以執行其已註冊的工作樹（working tree）或所選的發行版本。本機主機、作為 `cwd` 的專案簽出目錄（checkout），以及 `watch: true` 設定，並不代表正在執行的程式碼來自該簽出目錄。請檢查每個應用程式所觀測到的發行版本身分與進入點。已封裝的靜態網頁伺服器不會執行 Vite，也不會提供 HMR；編輯簽出目錄並無法更新該伺服器。

目前的持久性選擇會套用至**整個堆疊**。`stack start --working-tree` 會改變其所有應用程式後續的啟動方式，且需要對該堆疊進行經檢視的停止作業。`project reread` 會保留所選的發行版本。目前尚未提供在工作樹與發行版本程式碼之間進行個別應用程式持久切換的功能。切勿私下替換已安裝的負載（payload）或重新定義擁有者項目來模擬此行為：這會繞過選擇機制，且可能在復原時遺失。

可靠的個別應用程式轉換需要在啟動、重讀與診斷階段具備一致的持久來源選擇機制，並搭配限縮於所選應用程式範圍的擁有者轉換。它必須保留其他行程身分、在控制器中斷後依然存活，並保留先前的來源以便回滾。在該合約實作並通過驗證之前，絕不可為了修復前端問題而將包含共享科學或正式環境服務的堆疊切換至開發模式。

### 使用來自其他專案的應用程式 {#use-an-application-from-another-project}

消費者（consumer）可以鎖定來自獨立建置之生產者（producer）發行版本中的單一應用程式。該生產者發行版本必須已存在於控制器的發行版本存放區（release store）中。請使用 `omnitron --json release show <release-id>` 取得其 ID 與確切的 `manifestSha256`；Console 也會在 **Releases → Built with → Manifest SHA-256** 下顯示相同的摘要值。將這兩個值記錄在消費者組態中：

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

透過一般的 `omnitron release build` 指令建置消費者。它會檢查生產者關卡（gates）、封存檔大小與摘要、凍結進入點（frozen entry）、套件來源與執行目標。缺乏這些紀錄的舊版封存檔無法匯入。消費者別名（alias）會更改該應用程式在其堆疊中的名稱，但不會重建封存檔或替換生產者的 SDK。消費者會攜帶確切的生產者資訊清單（manifest）位元組及其封存檔，因此即使日後從存放區中移除獨立的生產者發行版本，消費者仍可自給自足（self-contained）。巢狀匯入會保留每個生產者參照及其獨立的關卡結果。

在 **Releases → Artifacts** 中展開應用程式的來源，即可檢視其生產者儲存庫與提交（commit）、SDK 提交、目標平台及資訊清單鏈。CLI 純文字與 JSON 輸出都會顯示相同的個別應用程式來源。消費者的頂層來源欄位仍描述其自身的建置資訊。這些是已記錄的建置輸入；目前的啟動觀測結果仍保留在 **Deployment state** 中。

匯入的應用程式目前採用經驗證的**本機**發行版本安裝。請依上述步驟準備並選擇消費者發行版本。生產者的 Node 執行檔、ABI 與平台必須與本機執行擁有者相符，且其自身的配接器（adapter）與相依套件必須保留在封存檔內。其預設工作目錄為已安裝的套件目錄。明確指定的 `cwd` 可以指向外部可變資料，但絕不可重新引入來自開發簽出目錄的執行時期程式碼或相依套件。`releaseFrom` 項目不能同時覆寫 `bootstrap`、`script`、`releaseEntry`、`releaseRoot` 或啟用監看器（watcher）。

準備階段會在不執行生產者引導程式（bootstrap）的情況下驗證程式碼。在透過正常應用程式生命週期取得其宣告之前，前置條件與拓樸細節仍屬未知；未解析的匯入將會明確回報。替換所選發行版本時，移轉檢查（migration checks）會比對實際的生產者套件及其現有的移轉檔案。若缺少先前的來源追溯（provenance）資訊或已套用的移轉遭到變更，更新將會被阻擋。

在變更佈建或註冊之前，系統會拒絕匯入應用程式的遠端部署。遠端部署需要由生產者擷取的部署宣告與相容的遠端擁有者；本機匯入並不賦予這些能力。較舊的本機擁有者可能會執行已驗證的套件但不回報啟動收據（launch receipt）。所選發行版本與經檢查的檔案仍是有用的證據，但兩者皆不會被呈現為已確認的目前行程身分。

### 在本機 Docker 服務中掛載發行版本成品 {#mount-a-release-artifact-in-a-local-docker-service}

當閘道器（gateway）等服務需要存取應用程式成品中所附帶的檔案時，請使用 `infrastructure.artifactVolumes`。例如，閘道器可以提供名為 `web` 的已鎖定應用程式中的 `dist/public` 目錄：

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

在 `apps` 中宣告 `web`。當閘道器負責提供其檔案且堆疊不應啟動 web 行程時，請設定 `enabled: false`。發行版本建置器會納入所參照的成品、檢查掛載宣告並記錄任何已宣告的移轉程式。建置第一個消費者發行版本時，不需要正在執行的堆疊或現有的消費者安裝。

在啟動堆疊之前，請先準備並選擇消費者發行版本。Omnitron 會驗證已安裝的負載，並將其目錄以唯讀方式掛載於 `target`。CLI 與 Console 中的堆疊診斷會列出仍在等待選擇的應用程式、服務與目標。拓樸檢視（Topology）可在成品安裝之前即顯示所宣告的服務。

### 讀取執行中應用程式的來源 {#read-the-executing-applications-origin}

已封裝的應用程式可以使用公開的 `@omnitron-dev/omnitron/runtime` 進入點，將其持久輸出（durable output）與獲准啟動的位元組關聯起來。正常的 Omnitron 引導程式會在急切提供者（eager providers）初始化之前，透過 Titan 相依性注入提供 `RUNTIME_CONTEXT`。這不會讓 Titan 本身增加對 Omnitron 的相依性。

`InstalledRuntimeContext` 具有兩個明確的狀態：

| 狀態 | 意義 | 應用程式行為 |
| --- | --- | --- |
| `verified` | 已編譯的進入點、已安裝的負載、SDK 繫結、Node 執行檔與允許的選項皆與私有安裝收據相符。 | 隨新輸出記錄生產者與消費者身分。 |
| `unavailable` | 開發環境或舊版安裝沒有相容的來源合約。 | 回報未知的來源追溯或拒絕需要該資訊的操作。 |

格式錯誤的中繼資料、遭到變更的負載或不相符的執行時期都會擲出 `RuntimeOriginVerificationError`。這些失敗永遠不會降級成為 `unavailable` 內容。經過驗證的引導子行程（bootstrap children）必須從同一個已檢查的安裝位置載入已編譯模組。工作樹開發模式則保留其一般的載入路徑。

已驗證的內容包含 `producer`（`ArtifactIdentity`）、`consumer`、`entry`、`payloadSha256`、`executableSha256` 與 `observedAt`。匯入的成品會保留原始生產者的發行版本、資訊清單、封存檔、專案提交與 SDK 提交。消費者會分別記錄所選的發行版本與應用程式別名。本機準備與遠端收據產生採用相同的來源對應機制。當相容的擁有者驗證消費者繫結時，CLI 與 Console 會將其應用程式分組在該所選發行版本下，並在展開的佐證資訊中保留每個原始生產者。因此，同一個消費者發行版本中的不同生產者不會被誤認為衝突的部署。缺少或格式錯誤的消費者佐證永遠不會成為已確認的選擇；舊版啟動收據仍保留其原本的意義。
遠端匯入仍須遵守上述部署限制。

`ownerAttestation` 明確為 `null`：啟動時的負載驗證並非行程擁有者的啟動收據，也不是對執行中記憶體的持續驗證。較舊的擁有者可能會在未回報啟動身分的情況下執行應用程式。應用程式 SDK 無法新增擁有者未支援的能力。

對於獨立的已編譯指令碼，請在開始工作前呼叫 `verifyInstalledRuntime(new URL(import.meta.url))`。這會驗證實際的指令碼進入點；環境變數、原始碼簽出目錄的 Git HEAD 與套件版本皆無法替代此驗證。瀏覽器 DTO 可以從 `@omnitron-dev/omnitron/runtime/identity` 使用 `ArtifactIdentity`、`assertArtifactIdentity` 與 `parseArtifactIdentity`，而無需匯入檔案系統或行程 API。解析會驗證六個身分欄位，但不會准許成品或證明呼叫端提供了真實的中繼資料。

對於資料收集器，請在開啟外部串流之前先以該內容提交擷取工作階段（ingestion session），並在後續下游處理中保留該工作階段身分。切勿使用目前彙總器（aggregator）的執行時期重新標記歷史資料列或其他生產者的訊息。請明確保留缺失的歷史佐證狀態。

### 封裝專案專屬的發行版本 {#package-a-project-specific-release}

當專案需要加入自行簽署的資訊清單或原生（native）成品時，請使用無介面（headless）的 `@omnitron-dev/omnitron/release-archive` 進入點。將核准的檔案填入全新的暫存目錄，接著在加入您的資訊清單之前產生雜湊值。

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` 會拒絕符號連結（symlinks）。封存寫入器亦支援用於相依圖的內部相對連結、會排序項目、保留可執行權限位元（executable bits），並移除檔案系統時間戳記。當兩個建置器同時完成時，獨占建立（exclusive creation）機制會保護既有的發行版本。

## 建置與檢視 {#build-and-inspect}

註冊專案並提交其 `pnpm-lock.yaml`。所選的專案提交決定了控制器取得框架的方式。

- **套件登錄庫。** 在工作區匯入端（workspace importer）中宣告 `@omnitron-dev/omnitron`。控制器會解析專案的登錄庫設定、比對原始封存檔與鎖定檔的 SHA-512 雜湊摘要、驗證其共同的原始碼提交，並檢查已安裝的套件檔案。不需要同層級的 Omnitron 檢出目錄。封存檔必須包含完整的 `gitHead`；缺少該證據的較舊套件無法確立其框架提交。登錄庫憑證屬於套件管理員設定，而非發佈清單。
- **已提交的框架封存檔。** 工作區可以在 Git 中固定本機框架壓縮封存檔（tarball）。請使用 `--omni-commit <sha>` 提供確切的原始碼提交。發佈建置器會從選定的來源獨立建置該提交、將套件內容與封存檔進行比對、檢查其鎖定檔 SHA-512 摘要，並驗證已安裝的套件檔案。不需要特定的代管服務商或分支名稱。僅憑使用端專案撰寫的清單本身，無法確立套件來源。
- **連結的檢出目錄。** 若要進行框架開發，請將工作區連結指向單一 Omnitron 檢出目錄。控制器會從其乾淨的複本建置已連結的套件。混用已連結套件與登錄庫框架套件會導致建置失敗。

### 判讀建置結果 {#read-the-build-result}

保留下來的清單代表封裝已完成，並不代表發佈版通過了各項檢查。CLI 與 Console 會解讀相同的已記錄閘門與產物結果。只有當所有已記錄的檢查均通過且沒有產物失敗時，`release build` 才會以 **0** 結束；若有檢查或產物失敗則以 **1** 結束；若缺少檢查或有檢查未完成（包含 `--skip-gates`、逾時與遭中止的檢查）則以 **2** 結束。失敗優先於未完成的檢查。訊號（signal）與較早階段的建置例外狀況則維持其原本的非零結束代碼。

Console 會將未成功的建置標記為失敗、顯示具體的閘門或產物失敗原因，並保留其發佈 ID、清單、日誌與個別結果以供診斷。建置檢查通過並不代表已授權部署：選擇該發佈版時，仍會執行目的地、來源、執行時期、角色與生命週期准入檢查。

### 選擇 SDK 來源 {#choose-an-sdk-source}

版本庫位置與信任屬於不同層面的考量。Omnitron 使用 Git 而非代管服務商的 API 來檢視原始碼歷史記錄。GitHub、GitLab、私有伺服器、鏡像站與本機版本庫皆適用相同的合約。官方套件的版本庫只是其中繼資料所提供的預設值，並非平台強制要求。

請在工作區 `package.json` 中，將專案預設設定保留在現有的發佈閘門旁：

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

`repository` 用於指定實際的 SDK 來源。`ref` 為選填：完整的 `refs/heads/...` 要求確切的提交必須屬於該分支；完整的 `refs/tags/...` 則要求符合該標籤。省略此欄位並不代表預設為 `main`。設定會從選定的專案提交讀取。來源選擇遵循單一順序：建置覆寫設定、已提交的 `omnitron.framework`，最後才是已鎖定框架套件的版本庫中繼資料。缺乏版本庫中繼資料的舊版套件，則使用建置器套件所宣告的版本庫。除非明確選擇其他來源，否則連結開發模式會使用其連結的檢出目錄。無效的明確設定會直接失敗，而不會靜默改選其他來源。

刻意的單次建置覆寫會取代上述選擇：

透過 Console 或 RPC 選擇其他 SDK 版本庫或提供任何非空的環境變數覆寫時，建置開始前必須具備有效的管理員工作階段與耐久性的稽核意圖記錄。Git、套件管理員或直譯器的來源指令碼與環境設定，可能會以控制器作業系統使用者的身分執行程式碼。稽核記錄只會保存環境變數名稱，絕不保存其值。空的環境變數物件不構成覆寫。維運人員仍可使用已提交的來源設定與現有控制器環境來建置已註冊的專案。本機 CLI 會以呼叫端作業系統使用者的現有權限運作；環境變數驗證依然適用。

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

整合系統與瀏覽器表單可使用來自 `@omnitron-dev/omnitron/release-source` 的純函式 `parseFrameworkSource` 來驗證相同的請求。它會回傳 `FrameworkSource` 合約並拒絕未知欄位、模稜兩可的參照（ref）與憑證；此函式不會擷取程式碼，也不會授予建置權限。

Console 建置對話方塊會在 **SDK source** 下方提供相同的選項。一般建置不需要額外欄位。CLI 與 Console 會在建置進度中回報選定的版本庫、參照與確切提交。覆寫設定會隨建置請求一同記錄，產生的清單也會保留解析後的版本庫、確切提交與任何必要的參照。若沒有當前的管理員權限，或較舊的控制器未回報支援此功能，Console 會停用覆寫選項；這些舊版控制器將保留先前的來源選擇行為。
憑證必須保留在 Git 的 SSH 代理程式或憑證輔助程式（credential helper）中；包含密碼或 HTTP 權杖（token）的 URL 會在記錄請求前遭到拒絕。

登錄庫下載會使用 pnpm 本身的設定、驗證與 HTTP 用戶端。乾淨的選定工作區會提供 `pnpm-workspace.yaml` 與 `.npmrc`；使用者設定則提供憑證，包含僅限使用者的 `tokenHelper` 指令。範圍登錄庫（scope registry）、TLS 與代理伺服器選項遵循與凍結安裝相同的優先順序。下載驗證絕不會執行套件生命週期或 `.pnpmfile` 掛鉤。原始壓縮位元組必須先符合已提交的 SHA-512 摘要，其內容才能用於確立套件身分。

請在一般環境中執行控制器，避免使用 `GIT_DIR` 或 `GIT_OBJECT_DIRECTORY` 等 Git 版本庫／物件重新導向設定。來源驗證會拒絕這些覆寫設定，因為它們可能會改變受檢視的版本庫。發佈執行器會繼承周遭環境鍵值。若內部登錄庫請求需要移除某個鍵值，會在啟動工作行程前遭到拒絕；部分環境不會被視為隔離的行程環境。Git 憑證輔助程式與 SSH 設定仍可正常使用。

### 從本機來源建置 {#build-from-local-sources}

已註冊專案的本機 Git 檢出目錄會提供其選定的提交；複製（clone）這些本機輸入時，不需要可連線的專案代管服務。當 SDK 提交僅存在於建置機器上時，請明確使用本機 SDK 版本庫：

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

建置器仍會建立乾淨的複本、執行凍結安裝與已宣告的閘門，並驗證封存檔內容。仍必須具備預先準備好的相依套件或可存取的登錄庫；選擇本機 Git 並不會讓缺少的套件憑空可用。若要進行完全離線的建置，請先準備好這些相依套件與任何閘門測試資料（fixture）。

來源是否已發佈是一項獨立的建置時期觀察項目。本機版本庫即使尚未發佈至遠端，也能成為有效的建置輸入。網路失敗或無法取得祖先提交歷史屬於 **unverified**（未驗證），而非該提交尚未發佈的證據。僅憑快取的遠端追蹤分支並不足以確立發佈狀態。堆疊的 `release.requireOnRemote` 原則會決定部署時是否要求已確認的遠端發佈狀態。若省略或設為 `false`，遠端發佈就不是先決條件；但發佈版仍必須滿足其他所有要求。若明確設為 `true`，則會強制執行（包含匯入的產出端）。來源覆寫不會略過閘門、總和檢查碼驗證或該原則。這些狀態絕不會用來指示應用程式正在何處執行。離線使用同樣要求選定的來源、相依套件與已宣告的閘門在該環境中皆為可用。

在 Console 的 **Releases → Built with** 與 CLI 指令 `omnitron release show` 中，皆可辨識框架來源與套件數量。在 CLI 上使用 `--json` 可檢視已記錄的 npm 版本與完整性摘要。在遠端堆疊上，登錄庫發佈版需要經過驗證的執行擁有者與相容的 Node 目標環境。其應用程式 SDK 仍維持產出端所識別的確切封裝相依圖，無須與執行擁有者的 SDK 提交相同。單純升級後端服務可能會讓較舊的執行擁有者繼續負責管理應用程式。

發佈准入檢查會透過與安裝相同的已註冊 SSH 憑證、主機驗證與私有 Netron 端點來取得原生證據。它不會從公開的常駐程式版本推論相容性，也不會要求應用程式必須使用控制器的 SDK。目前的遠端受管執行擁有者探測支援 Linux systemd 安裝；本機安裝則會驗證本機主機上的常駐執行擁有者與原生執行檔。若執行擁有者或控制器授權有所變更，該證明即告失效。執行擁有者無法使用、目標環境不完整或耦合的常駐程式，皆會在任何遷移或應用程式重啟之前遭到拒絕。請修復所述的狀況並重複執行發佈檢查；僅更改建置戳記並無法確立相容性。

固定 `--project-commit` 可重現建置。對於已連結的來源，`--omni-commit` 用於選擇修訂版本；對於登錄庫套件，它則會檢查其封存檔中已固定的確切提交。

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` 會納入該堆疊閘道器（gateway）環境所需的靜態套件（static bundle）。部署會保留執行中與已停止閘道器所掛載的建置目錄，包含直接掛載建置目錄的較舊閘道器。遺失 `current-<project>-<stack>` 連結並不會指向其他建置：原本的掛載點仍會受到保護，不會在保留清理時遭到移除。當較新的建置發佈時，現有的瀏覽器分頁仍可繼續存取其帶有內容雜湊的資產。

`--keep-source` 會在成功後保留建置複本。`--skip-gates` 會將閘門記錄為未執行；它無法產出適用於要求這些閘門的堆疊的已驗證發佈版。

若要將工作區的現有檢查作為發佈閘門執行，請在工作區 `package.json` 中宣告其指令碼名稱。例如，當兩個指令碼皆存在時，可設定 `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`。每個閘門都會依序透過 `pnpm run` 執行，並套用個別閘門的期限（`1..1440` 的整數分鐘；未列出的閘門預設為 `120` 分鐘，且每個 `GateOutcome` 都會記錄 `timeoutMs`）。未知的閘門名稱或超出範圍的逾時設定會導致預覽與建置同時失敗，且建置器會在每個閘門執行前重新驗證 Git 固定的閘門原則與指令碼主體。若某個指令碼失敗或中斷，後續的每個閘門都會標記為 `not-run`。每個工作區僅能使用一種閘門定義。同時提供此清單（或 `gateTimeoutMinutes`）與 `scripts/gates.mjs` 的專案將無法通過驗證。

部署前請先閱讀閘門結果與產物清單。清單描述了建置的內容；常駐程式的稽核軌跡則描述了堆疊實際採用的發佈版。

## 了解已建置內容與執行中狀態 {#understand-what-is-built-and-what-is-running}

一個專案可擁有多個 stack。發行版本（release）是已儲存的建置產物，可部署至多個 stack；建置或下載發行版本並不會啟動任何應用程式。請將以下觀測資訊分開看待：

| 證據 | 所確立的事實 |
| --- | --- |
| 發行版本資訊清單（Release manifest） | 來源提交（source commit）、建置關卡（build gate）與封裝產物（packaged artifact） |
| 目前 stack 清單（Current stack inventory） | 觀測到的程序狀態、應用程式數量與節點可達性 |
| 最近一次記錄的部署 | 該 stack 最新的 `stack.start` 稽核記錄 |
| 證明（Attestation） | 探測器（probe）測量的項目、所屬 stack 與測量時間 |
| Git 發布快照（Git publication snapshot） | 建置時期記錄的來源發布結果；新建置會查詢宣告的 origin |

在 Console 中選擇專案並開啟 **Releases**。**Deployment state** 會列出其各個 stack、配置位置（placement）、執行中／已設定的應用程式數量，以及最近一次記錄的部署。相同的檢視畫面也會出現在發行版本與 stack 詳細資訊頁面中，並透過 stack 與發行版本連結彼此串聯。產物清單統計的是控制器（controller）上、符合所選專案篩選條件的儲存項目，而非使用中部署的數量。**High host load** 則記錄建置主機在檢查完成時，五分鐘平均負載高於其 CPU 核心數的情況；關卡結果仍獨立計算。

例如，`dev: stopped, Apps 0/6` 與 `test: running, Apps 6/6` 描述了兩個已設定的 stack，其中僅有遠端 stack 正在執行。`test` 旁的歷史發行版本並無法證明這些程序在後續更新後仍在使用該建置。已更新的程序擁有者（owner）會回報經過驗證的啟動收據（launch receipt）：發行版本 ID、原始資訊清單 SHA-256、產物 SHA-256、啟動 ID 與驗證時間會隨每筆程序觀測一併傳送。只有當每個觀測到執行中的應用程式都具備完整且一致的啟動證據時，Console 才會顯示 **Launch release verified**。缺少對等節點（peer）、舊版擁有者、互相衝突的資訊清單以及混合的發行版本都會明確呈現。收據識別的是啟動時准許載入的產物；它不會持續檢查已載入記憶體中的程式碼。切勿從最後一筆稽核記錄、目錄名稱或建置快取標記來推斷啟動身分。無法連線的節點或失敗的清單請求會維持為未知狀態，而非已停止或空值。啟動收據信任該節點、其程序擁有者與本機檔案系統；它們並非用來防範遭入侵主機或具有相同作業系統使用者權限之其他程序的已簽章遠端證明。

擁有者也會獨立於收據的 `launchId` 之外，回報應用程式目前的 `generation`。當擁有者提供 generation 時，共用讀取器會要求兩者相符。這涵蓋了執行緒工作程序（thread worker）、程序集區（process pool）以及沒有單一主 PID 的純工作程序（worker-only）應用程式；`pid: null` 並不代表此類應用程式已停止。子程序替換會使目前的收據失效。對於已安裝的應用程式，自動替換會在衍生（spawn）前重複執行原本的可執行檔與載入器環境驗證。當成員組成穩定後，擁有者會再次檢查已安裝的發行版本，並僅確認在該次檢查全程中觀測到的確切、存活之監督子程序（supervisor child）與集區工作程序。檔案變更、准入失敗、缺少工作程序或並行停止都會明確將原因維持為 **unreported**（未回報）。因此，正常的工作程序回收（recycling）無須重新啟動整個應用程式即可重新取得已驗證的收據。部分完成的規模調整（resize）可確認實際成員；就緒狀態與所請求的工作程序數量仍為獨立的觀測項目。

過時或格式錯誤的 generation 無法靠正數 PID 來補救。不具 generation 的舊版擁有者會保留其基於 PID 的讀取方式；沒有主 PID 的應用程式則會維持為 **unreported**，直到已更新的擁有者能觀測其啟動為止。單靠後端更新無法憑空產生這項缺少的證據。對於分散式 stack，每個實體複本（replica）都帶有各自的 generation 與收據；彙總列（aggregate row）絕不會替代無法使用的複本。

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

此唯讀指令使用與 Console 相同的模型。結束代碼 `0` 代表可用觀測資訊已解析出完整報告；`2` 代表證據不完整，包括未回報的目前發行版本或無法取得的歷史／清單資訊；`1` 代表指令失敗。JSON 輸出會分開呈現 `inventory`、`history` 與各 stack 的 `runningRelease`。較舊的 `list` 與 `show` JSON 為相容性保留 `deployedOn`，並透過 `deploymentEvidence: "audit-history"` 標明其含義。

當缺少啟動證據或安裝內容可能已變更時，請在 stack 的 Deployment state 列使用 **Inspect installed files**，或在 CLI 中使用 `--inspect-installed`。這是提供給檢視者（viewer）的明確唯讀操作；它絕不會在狀態輪詢（status polling）期間執行，也絕不會重新啟動應用程式。節點會將其讀取綁定至程序、啟動時間與進入點的最新擁有者觀測，接著對保留的封存檔（archive）與目前的啟動引導程式（bootstrap）計算雜湊。控制器會將封存檔的 SHA-256 **與位元組數**與每個相符的專案資訊清單進行比對。

結果會將保留的基礎發行版本與已安裝的修改項目區分開來。變更過的啟動引導程式或回報不同的框架建置會標示為 **modified**（已修改）。重複使用的產物可能符合多個發行版本：所有候選項目都會保留顯示為模稜兩可（ambiguous）。相符的啟動引導程式僅為部分安裝檢查；其他檔案與已載入的記憶體尚未獲得驗證。磁碟觀測絕不會建立啟動收據。遺失的封存檔、不支援的節點後端、無法取得的建置戳記、目錄錯誤以及檢查期間的變更都會明確呈現，而不會變成錯誤的吻合結果。JSON 會新增獨立的 `installed` 集合而不改變 `runningRelease`；若有修改、模稜兩可或檢查不完整的情況，結束代碼同樣為 `2`。

檢查具有上限限制：每個節點一次掃描、最多 32 個應用程式控制代碼（handle）、每次安裝最多 8 個封存檔、每個封存檔上限 512 MiB，且每個節點的封存檔輸入上限為 2 GiB。封存檔子程序有 10 秒的期限與受限的輸出；節點的磁碟作業有 45 秒的期限。單一 stack 最多檢查 16 個節點，並發請求上限為 4 個，且會回報任何因時間預算而被排除的節點。較大型的安裝或缺少來源的情況需要另行進行完整性調查。不會接受來自檢視者的任何檔案路徑、環境變數或封存檔內容。

中性的 **History: test** 標籤代表已記錄的部署。**Git: publication recorded** 代表資訊清單記錄了肯定的來源發布結果。**Git: unpublished source** 代表記錄了否定的結果，包括明確為本機的來源。**Git: unverified** 代表建置器無法確立發布狀態。這些標籤描述的是來源證據，而非在 localhost 上的執行情況、產物存放區（artifact store）的上傳狀態，或 Git 伺服器目前的可用性。

新的建置會查詢所宣告 origin 目前的分支與標籤。僅憑快取的遠端參照（remote ref）無法確立發布狀態。較舊的資訊清單會保留其建置器所做的較弱遠端追蹤觀測；升級 Console 並不會強化或重寫這些收據。請重新建置以取得新的觀測結果。既有的 `requireOnRemote` stack 原則會繼續評估記錄的結果，因此升級不會在無聲無息中使已釘選的發行版本或回滾（rollback）失效。

匯入的設定會保留其執行時期命名空間（runtime namespace）。部署狀態會將該命名空間聯結至標準的專案／stack，並選擇最新的記錄。互相衝突的記錄或無效的時間戳記仍會維持明確的不確定狀態；無需額外註冊專案。

瀏覽器安全的 `@omnitron-dev/omnitron/release-reading` 進入點為其他用戶端匯出了 `readReleaseDeploymentState`、`stackDeploymentHistory` 與 `readSourcePublication`。它組合了既有的 stack 與稽核 API，而不會佈建、啟動、停止或部署任何項目。

## 相依套件身分識別 {#dependency-identity}

進行本機 SDK 開發時，請執行 `omnitron sdk init` 以安裝或升級受管理的 pnpm 勾點（hook）。在開發設定檔中，相對路徑的 `file:` 與 `link:` 覆寫（override）會從取用者（consumer）工作區解析，包含遞移相依套件（transitive dependency）。對於已發布的套件請使用 `omnitron sdk registry`，對於已提交的封存檔則使用 `omnitron sdk vendored`。

本機套件組合（bundle）會攜帶工作區套件與本機 `file:` 封存檔覆寫。它會向 pnpm 查詢實際生效的覆寫、驗證每個封存檔的套件名稱，並將其版本與 SHA-256 記錄在 `BUNDLE.json` 中。目標端會安裝完全相同的位元組。遺失封存檔或封存檔位於其來源工作區之外會導致建置失敗，而不會靜默改選已發布的套件。在套件組合完成前會再次驗證複本；在封裝期間變更封存檔也會導致建置失敗。封存檔內容、解析設定與鎖定檔（lockfile）同樣會參與應用程式建置快取，包括同版本的替換。

直接相依套件與選擇性相依套件（optional dependency）會使用與遞移取用者相同的覆寫。登錄檔（registry）版本覆寫也會一併保留。平台專屬的二進位檔會在目標端安裝；macOS 的 `node_modules` 樹狀結構絕不會被複製到 Linux。將相依套件發布至 npm 後，請更新其版本與鎖定檔、移除其本機封存檔覆寫，並在部署前驗證乾淨安裝（clean install）。

### 從登錄檔驗證相依套件 {#promoting-a-dependency-from-npm}

對於協同發布的 Xec 或 Kysera 發行版本，請將每個確切版本與發布者儲存的 SHA-512 進行比對。已接受的上傳、散布標籤（distribution tag）以及可下載的 tarball 可能會在不同時間點變為可見。請從全新快取依據套件名稱與確切版本下載，以使用與安裝時相同的索引。如果在 npm 接受上傳後此讀取回傳 `ETARGET`，請保留原始收據，並在登錄檔索引更新後重試讀取。

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

將已下載位元組的 SHA-512 同時與登錄檔完整性雜湊及準備收據進行比對（Omnitron 0.4.46 釘選了 Xec `0.13.11` 與 Kysera `0.10.8`）。待整批皆吻合後，一併更新資訊清單與鎖定檔。將任何最小發行天數（minimum-release-age）例外情況限制在確切且已驗證的套件版本範圍內。使用相同的 Node 可執行檔、pnpm 版本與目標平台，從兩個獨立的乾淨簽出（checkout）執行兩次建置。比對執行時期、應用程式封存檔與靜態資產，接著針對目標執行時期測試所產生封存檔的准入檢查。線上運作中的發行版本註冊仍會繼續參照其原始摘要。

### 追蹤遠端傳輸 {#following-a-remote-transfer}

在專案工作區開啟 **Deployments**，或執行 `omnitron --json stack progress <project> [stack]`。每次遠端啟動 stack 都會為跨節點的佈建與傳遞指派一個操作 ID。展開 **Transfer details** 即可複製該 ID、時間戳記或所選的發行版本。共用同一主機與應用程式名稱的兩個 stack 會擁有各自的觀測記錄。每個 stack、節點與應用程式的最新報告都會保留在控制器記憶體中。較早期的控制器可能會提供不含工作區身分的報告，Console 會將這類報告置於明確的控制項之後。請使用 **Audit** 檢視已記錄的啟動，並使用 **Releases** 檢視程序載入了哪個產物的證據。

## 驗證已連結的來源簽出 {#validate-linked-source-checkouts}

開發中的應用程式可以共用同層的 Omnitron 簽出（checkout）。發行版本建置器會使用釘選提交的乾淨複製（clone）來重現該相對配置。應用程式工具可透過僅限 Node 使用的 `@omnitron-dev/omnitron/source-layout` 進入點來使用相同的驗證機制：

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

規劃器（planner）會拒絕多個外部來源根目錄、非工作區目標，以及逸出隔離建置目錄的配置。工具也必須檢查已安裝的連結與套件資訊清單是否存在。已發布的相依套件不需要同層簽出配置。切勿將此驗證替換為允許的連結數量檢查：新增框架模組並不會改變配置是否可重現。

在首次進行範圍化登錄檔轉換（scoped registry transition）期間驗證已修補的前代鎖定檔時，`@omnitron-dev/omnitron/source-layout` 也會匯出 `previousPrismLayout(lockfile, selector, digest)`（需要確切的 `'@omnitron-dev/prism@<semver>'` 選取器，以及與鎖定檔的 `patchedDependencies` 和每個 Prism 快照的 `patch_hash` 相符的 64 字元十六進位 SHA-256 摘要）。`readReleaseGraph` 與 `readFrameworkLayout` 仍會繼續拒絕候選發行版本上所有本機 `@omnitron-dev/*` 修補程式。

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

證明（attestation）記錄了探針針對具名堆疊上某個發行版本所測量的結果。僅憑建置成功，並不足以證明已部署的應用程式能正常運作。

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` 會在堆疊的節點上暫存該發行版本自身的探針，並在其部署租約下執行這些探針。專案會提供自己的探針實作。常駐程式（daemon）會記錄結果以及探針來源的出處資訊。

若要改為提交已收集的結果：

```bash
omnitron release attest <release-id> --stack test --from result.json
```

請擇一使用輸入模式：`--on-node` 或 `--from`。常駐程式會依據部署歷史紀錄檢查證明的新鮮度。已記錄的探針失敗仍視為失敗；儲存結果並不會將其轉變為通過的閘門。

## 在機器之間搬移發行版本 {#move-a-release-between-machines}

在常駐程式設定中配置 `releaseStore`，並將其憑證保存在保存庫（vault）中。傳輸指令會使用成品儲存庫（artifact store）：

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

拉取（pull）作業會先檢查接收到的發行版本，再使其於本機可用。`--root <dir>` 可變更本機發行版本根目錄。當發現儲存庫損毀時，`push --repair` 會重新寫入物件；這是一項明確的修復操作。

### 建置節點上的私有 S3 {#private-s3-on-a-build-node}

單一 S3 儲存貯體（bucket）可服務位於不同機器上的建置器（builder）。當建置器可直接連線時，請使用其 HTTPS 端點。對於繫結至迴圈介面（loopback）的 MinIO 服務，請為位於儲存主機上的建置器設定其本機端點。在其他建置器上，請於常駐程式設定中為同一個儲存貯體新增 SSH 路由。Omnitron 會透過 Xec 為每次傳輸開啟私有轉送通訊端（forwarding socket）。CLI、建置作業與 Console 皆使用相同的設定。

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

SSH 服務帳戶僅需要對所宣告的數值型迴圈位址與連接埠進行本機轉送。請將其金鑰限制於該目的地，並保持停用 shell 工作階段、代理程式轉送（agent forwarding）、PTY 及遠端轉送。已加密的私鑰可在 `ssh.passphrase` 中指定保存庫項目名稱。在啟用該路由之前，請透過節點註冊資訊或其他受信任的管道驗證 SSH 伺服器指紋。S3 金鑰會獨立控制存取權限：將寫入者的權限範圍限定於其專案的物件，並僅授予讀取者擷取已驗證發行版本所需的存取權。

執行 `omnitron release preflight` 或開啟 **Releases → Build a release** 即可檢視已設定的目的地。此檢查只會讀取設定。請透過發佈一個已檢查的發行版本、在另一台主機上將其拉取下來並比對索引 SHA-256，以確認實際傳遞狀況。關閉的 SSH 路由會中止傳輸；重複執行該操作則會檢查 S3 索引。除非已設定該路由，否則不同機器上的迴圈端點所指向的是彼此獨立的服務。在導入選用的 SSH 設定或將格式 2（format 2）索引寫入共用儲存貯體之前，請先升級所有參與的用戶端。

對於共用儲存庫，請為每個專案的前綴核發獨立的寫入者憑證，並為其取用者核發唯讀憑證。授予寫入者對其專案物件的條件式 PUT 與 GET 權限，並將管理身分保留在儲存主機上。在指派工作設定檔之前，請先使用合成發行版本驗證存取權限：讀取者必須無法寫入、建置器必須無法寫入其他專案的前綴，且對已知索引的匿名 GET 也必須失敗。在每台參與主機完成拉取以及在傳輸中斷之後，請比對實際的索引摘要與封存檔位元組。

僅供轉送使用的 OpenSSH 帳戶可使用 `AuthenticationMethods publickey`、`AllowTcpForwarding local`、`PermitOpen 127.0.0.1:<s3-port>` 與 `MaxSessions 0`。請為此帳戶停用 Unix 通訊端與反向轉送、代理程式轉送、X11 及 PTY 配置。為每個節點核發獨立金鑰，並確保該帳戶可讀取已授權的公鑰。確認實際生效的 `sshd -T -C` 原則，並測試一個允許的目的地與一個被拒絕的目的地。請將 SSH 憑證與 S3 憑證分別存放在各自節點的保存庫中。

請檢查 S3 伺服器的安全性支援狀態以及其與條件式寫入的相容性。2025 年 9 月已封存的 MinIO Community 映像檔在供應商公告所記錄的條件下，會接受偽造的未簽章尾部（unsigned-trailer）寫入。隔離的儲存貯體與私有網路並不會驗證請求簽章。[MinIO 安全性公告](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## 保留可復原的成品 {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

未指定 `--yes` 時，prune 會回報預計移除的項目。透過 RPC（`OmnitronRelease.prune`）及在 Console 的 **Releases → Prune** 中執行刪除時，必須提供預覽所傳回的 64 字元十六進位 `review` 摘要（舊版 `apply: true` 會遭到拒絕），且支援依專案限定範圍。套用的清除作業會保護最新部署紀錄與使用中堆疊選取項目所指名的發行版本（`selectedRelease`、`launchConfirmation`、`deploymentOperation.release`/`rollbackRelease`，以及背景工作程序或取用者佐證）。若無法取得該歷史紀錄或所記錄的發行版本沒有身分識別，一般套用的清除作業會拒絕執行。此保護機制並不會證明目前的處理程序身分；在刪除前請明確保留復原用成品，並調查帶外（out-of-band）部署。

保留成品只是復原的一部分。先前的應用程式仍必須與目前的結構描述（schema）相容。請參閱[正式環境整備度](../deployment/production-readiness.md)。

## 專案工具整合 {#project-tool-integration}

特定於應用程式的探針與帳戶工具屬於應用程式儲存庫。Omnitron 則提供節點傳輸、部署協調與容器位址。

容器環境會使用 `<PROJECT>_PG_CONTAINER`、`<PROJECT>_REDIS_CONTAINER` 與 `<PROJECT>_GATEWAY_CONTAINER`。命名空間取自已註冊的專案名稱，轉換為大寫並將標點符號替換為底線。環境變數的值則使用該堆疊實際的容器前綴。因此，名為 `sample` 的專案即使其容器使用自訂前綴，仍會收到 `SAMPLE_PG_CONTAINER`。

此契約讓私有應用程式得以持續作為整合測試平台，而無需將其身分納入框架的一部分。

操作員端的 TypeScript 工具可以從 `@omnitron-dev/omnitron/operations` 匯入 `createDaemonClient`、`ExecutionService`、`RemoteDeployer`、`buildBundle`、`archiveBundle` 與 `StackInfrastructureManager`。這是伺服器／CLI 進入點：請勿將其納入瀏覽器套件（bundle）中，並讓常駐程式將傳輸憑證保留在其保存庫內。一般 CLI 與 Console 管線（Pipeline）仍然是執行與追蹤部署的主要介面。

### 驗證部署收據 {#deployment-target}

管線（Pipeline）可能在暫存建置後即成功完成。若要判斷它是否也同時啟用了預期的應用程式，請分別檢查已儲存的目標與執行收據。`@omnitron-dev/omnitron/deployment-target` 中的輔助函式可回答三個問題。

| 問題 | 檢查項目 |
| --- | --- |
| 這是否為預期的路由？ | `registeredDeploymentTarget` 會從單一無條件的 Xec 步驟（不含重試或相依性）讀取 `OMNITRON_DEPLOYMENT_TARGET`。該目標會繫結專案、堆疊、節點 ID、操作員提交、修訂版本與成品摘要，且節點必須與該步驟相符。 |
| 這是否為經過審查的請求？ | `matchesDeploymentRequest` 會比對執行與管線 ID、預期的定義修訂版本、目標以及選用的審查摘要。參數化執行無法符合資格。 |
| 它是否回報了啟用狀態？ | `deploymentConfirmed` 要求該次執行與單一 Xec 步驟皆成功、結束代碼為零，且最後一行 JSON 僅包含 `status: "confirmed"` 與相符的 `deployment`。 |

對限定範圍探索的前兩項結果使用 `checkedDeploymentCatalog`。它會拒絕來自忽略該範圍的舊版控制器之無關資料列。已儲存的路由本身並不授予任何權限。若要查看目前的處理程序狀態，請遵循[執行中的發行版本](#understand-what-is-built-and-what-is-running)。

## 指令參考 {#command-reference}

| 指令 | 用途 |
| --- | --- |
| `omnitron release build <project>` | 建置釘選的專案與執行時期提交 |
| `omnitron release list` | 列出控制器成品與已記錄的部署歷史紀錄 |
| `omnitron release status <project>` | 觀察堆疊配置、處理程序狀態與獨立的部署歷史紀錄 |
| `omnitron release show <id>` | 檢查提交、閘門與成品 |
| `omnitron release attest <id>` | 記錄堆疊的探針結果 |
| `omnitron release push <id>` | 上傳至已設定的成品儲存庫 |
| `omnitron release pull <id>` | 擷取並驗證已儲存的發行版本 |
| `omnitron release prune` | 預覽或套用保留原則 |

對指令加上 `--help` 即可查看其完整的選項集。

## 在不損及執行中發行版本的情況下進行準備 {#prepare-without-damaging-the-running-release}

遠端應用程式安裝會使用以套件版本與成品摘要識別的獨立目錄。重新安裝套件版本不會清除目前正在執行的目錄。若傳輸、封存檔驗證或目標檢查失敗，現有的應用程式檔案會維持原狀。已檢查的發行版本在抵達時絕不會安裝套件。明確的舊版開發套件路徑具有獨立的安裝與引擎檢查；它並不是遭拒的已檢查發行版本之備援機制。

安裝收據會記錄未變更的應用程式 SDK 與酬載（payload）、產生者與取用者身分、確切的執行目標以及實體擁有者繫結。即使 SDK 位元組相符，重複使用其他擁有者的收據仍會遭到拒絕。準備階段不會評估應用程式模組。已安裝的項目必須先通過其收據檢查，才能進行啟動內省（bootstrap introspection）或指令碼執行；遺失或遭修改的收據無法在無聲無息中將其轉變為開發用應用程式。

針對每個節點，所有選取的成品都必須成功完成安裝與遷移（migrate），才會發佈新的開機定義（boot definition）。只要有一項準備失敗，該節點上的任何候選版本都不會被啟用。先前已成功的遷移可能已經提交：這並非跨應用程式資料庫的交易（transaction）。請採用向後相容的結構描述變更與經過驗證的資料庫備份。

發佈作業會保留所選部署之外的應用程式定義、在保留掛鉤（hook）的同時更新明確主機升級契約的發行版本路徑，並透過原子檔案替換寫入私有開機檔案。節點上的私有註冊快照支援在發佈或註冊失敗後還原先前的設定。多檔案發佈可能會被中斷；主機升級前置檢查（preflight）會拒絕不一致的設定。單靠設定還原並不足以證明執行中的處理程序已復原（roll back）；請檢查應用程式健康狀態與部署結果。

### 超前執行中的簽出版本進行建置 {#published-source}

假設一個乾淨的已註冊簽出版本（checkout）需要維持在修訂版本 A，而其已發佈分支已準備好進行修訂版本 B。針對單次 `xec update stack-auto` 操作，請在獨立的私有原則中於 `builder` 底下放入一個 `publishedSource` 物件。它固定包含三個欄位。

| 欄位 | 必要佐證 |
| --- | --- |
| `localCommit` | A 的完整 SHA。目前簽出的分支、其本機分支參照與 HEAD 必須一致。 |
| `commit` | B 的完整 SHA，須為衍生自 A 的不同提交。本機遠端追蹤參照與遠端所公告的分支必須同時指向 B。 |
| `remoteSha256` | 已核准之擷取 URL 的小寫 SHA-256，不含結尾換行字元。該遠端必須僅有一個擷取 URL 與一個完全相同的推送 URL。 |

簽發端（issuer）會從已驗證的追蹤參照建置乾淨的快照，同時將已註冊的簽出版本及其相依套件保留在原地。在分派之前，任一修訂版本或遠端若有變更，都會阻擋此次更新。在回覆遺失後的審查、準備、啟用與對帳過程中，請維持同一份原則。事後的分支變更無法告訴您已分派的操作是否曾執行；在做出下一個決定之前，請先檢查其收據。

此模式不支援 `--watch`。若省略 `publishedSource`，則會跟隨本機分支。針對後端交接，請另行驗證任何[歷史掛載收據](./backend-handoff.md#historical-mounts)。

### 選擇性測試、簽發者建置與離線套件包 {#selective-tests-and-issuer-builds}

- **選擇性測試預覽與執行：** 在啟動建置之前，先預覽在固定修訂版上會執行的測試閘門：
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  （傳入回傳的 `--test-scope <digest>` 會將建置繫結至該確切選取範圍；請注意，缺少 `--test-base` 歷史記錄的淺層複製無法證明受影響的集合）。實作選擇性閘門的專案會公開 `scripts/gates.mjs --only=...`。匯入生產者產物的堆疊也可在 `StackReleaseRequirements` 中強制執行 `release.requiredProducerGates`。
- **簽發者建置與離線登錄庫套件包：** 透過 `omnitron release build ... --issuer <node-id> --run-id <uuid>` 將發行建置委派給已註冊的簽發者節點（或透過 `omnitron release plan-build ... --capture-for --workflow --issuer ...` 檢視建置計畫）。針對無法存取即時登錄庫的 Linux x64 簽發者建置，請透過 `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>` 提供經過驗證的離線鏡像。
- **離線 Web 子樹與原生 `sourceStamp` 驗證：**
  `inspectReleaseArtifact` 會同時驗證靜態 Web 建置的 `subtree: { directory, manifestSha256, artifactSha256 }`，以及原生產物的 `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`（`outputsSha256`）。
- **已收錄（Vendored）SDK 採用與回溯準備：** 使用 `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` 收錄乾淨的 Omnitron 修訂版，並透過 `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]` 採用該修訂版。在將取用端堆疊切換至新的登錄庫 SDK 發行版本之前，請使用以下指令準備其回溯快照：
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`，
  接著使用以下指令檢視產生的已準備權杖：
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  （`--prepare` 與 `--check` 互斥，且 `--previous` 必須搭配 `--registry-artifacts`）。

### 不可變靜態資源集區 {#immutable-static-asset-pools}

為了避免使用者在跨前端部署期間保持分頁開啟時發生 `ChunkLoadError`，請將先前的雜湊資源保留在主機位於 `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public` 的不可變資源集區中：

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

每個請求都會宣告 `(project, stack, app)` 擁有者以及完整目錄的 SHA-256 資訊清單。發布作業會拒絕位元組不同但發生 URL 衝突的情況、記錄用於當機復原的持久待處理資訊清單，並為不存在的資源回傳帶有 `Cache-Control: no-store` 的真實 `404` 回應（絕不回退至 SPA HTML）。伺服器端部署腳本可使用來自 `@omnitron-dev/omnitron/operations` 的 `RemoteDeployer.carryPreviousBuildForward`（以擁有者為範圍）、`immutableAssetsRoot(owner)`、`publishLocalAssets` 與 `verifyLocalAssets`（`LocalAssetProof`）。

### 在舊站台提供流量服務時暫存閘道器 {#prepare-gateway}

針對直接閘道器，請在**第一次** Files 傳遞期間請求暫存。從具有已審查應用程式原則的已建置控制器簽出目錄執行，並停在準備階段以於切換前檢視結果。

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

準備階段會在原始站台維持上線狀態的同時驗證候選樹狀結構。既有的準備作業會保留其原始輸入。在啟用時，`preserve` 轉換會檢查執行中的基礎設施以及已審查的來源與目標樹狀結構。回退作業也會檢查選取的世代。

若該發行版本變更了一個既有的 OpenResty 模組，則雙方對等節點皆必須支援 `--stage-gateway-lua`。在首次準備時，請將它與 `--stage-direct-gateway` 一同納入。掛載的樹狀結構中僅可變更一個權限模式為 `0644` 的一般 `lua/<name>.lua` 檔案。該目錄必須在同一個閘道器容器中維持唯讀掛載。

在保留停止期間，接收端會驗證掛載的位元組、測試組態，並在驗證通過後允許執行一次重新載入。它必須在同一個主程序下觀察到穩定的替換工作程序。閘道器維護隔離機制會針對部署與公告鍵使用 Redis Lua 比較並交換（compare-and-set），且主機升級與應用程式推出都會在同一個閘道器世代與探測權杖下驗證 `/` 與 `/api/main/health`（要求回傳 JSON `status: "online"` 並拒絕 SPA HTML 回退）。應用程式推出分派會使用 `OmnitronProject.dispatchReviewedRelease`（繫結單次使用的控制器嘗試計數器，使中斷的分派能安全地恢復一次，並要求至少間隔 5 秒的 3 次全新健康狀態觀察，同時驗證 `builder.sdk` 與工作程序集區控點）；無人值守的 Linux 部署也可透過 `pnpm exec xec update deploy <policy>` 驅動。若遺失回覆或工作程序發生偏移，請保留兩個建置、停止記錄與接收端日誌。在進行任何其他操作前先協調該作業，切勿重複執行重新載入。

若直接閘道器上傳在發布前遭到拒絕，接收端 CLI 會以 `GATEWAY_UPLOAD_REFUSED` 結束，並在不修改線上選擇器或執行中應用程式的情況下保留接收端日誌。控制器與接收端 CLI 雙方皆可審查單次僅限靜態檔案的重試：

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

在審查與重試時請省略 `--stage-direct-gateway` 與 `--stage-gateway-lua`；Xec 會從準備日誌中復原原始暫存輸入。審查作業會驗證原始請求、接收端上兩個已安裝的應用程式樹狀結構、線上選擇器以及拒絕證據（通訊協定 1 會檢查符合封存檔大小與 SHA-256 的單一未觸動遭拒上傳；通訊協定 2 會驗證具型別的拒絕封印）。重試僅會暫存靜態樹狀結構，而不會重新安裝應用程式、切換選擇器或重新載入閘道器。

針對保留了容器的本機工作樹狀結構堆疊，請參閱 [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway)，以針對 Git 提交與線上掛載檔案審查並證明單一 `lua/*.lua` 本機變更。在沒有啟用中基礎設施監視器的已停用本機堆疊上進行冷啟動後，請先使用 `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` 審查保留的容器（此舉會標記 `coldGateway: true`，並需要明確的 `--review <digest>` 以記錄 `retainedGatewaySha256`），接著執行 `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`。確認冷閘道器會使應用程式維持停止狀態（`savedStart: null`、`launch: "separate-review-required"`），且不會授權啟動、SDK 更新、備份或資料庫遷移。

`omnitron fleet publish-assets` 會單獨保留不可變公用資源。選擇一個節點 ID 或 `--local`，並提供包含擁有者與固定來源清單的 `--request`。回執會回報新增與重複使用的檔案數。這可在切換期間讓瀏覽器持續取得舊的雜湊區塊。

此部署通訊協定會使用以已註冊服務帳號執行的隱藏接收端指令，搭配私密 `0600` 封存檔描述子（`O_CREAT|O_EXCL|O_NOFOLLOW`，512 MiB 上限），並在發布前執行描述子身分檢查：`omnitron fleet verify-published` 會驗證兩個已安裝的應用程式樹狀結構與擁有者證據、`omnitron fleet probe-static` 會檢查服務帳號與私密鎖定目錄、`omnitron fleet receive-static` 會透過 stdin 串流並驗證封存檔、`omnitron fleet review-static` 會以唯讀方式檢視拒絕證據、`omnitron fleet select-static` 會檢查或切換直接選擇器，而 `omnitron fleet gateway-operation` 則會處理已核准的發布作業。請執行已審查的部署工作流程，而非手動呼叫這些工作程序。請參閱[主機升級指南](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md)。

針對需要暫存相容同 SDK 回退發行版本（`xec recovery-handlers`）、驗證歷史登錄庫遷移程式（`reviewRegistryCliRelease`）以及協調已註冊 PostgreSQL 資料擁有者（`xec migrate-release`）的加法型 PostgreSQL 遷移，請參閱[已審查的加法型 PostgreSQL 遷移](./migrations.md#reviewed-additive-postgres-migrations)。

### 驗證下一次常駐程式啟動 {#verify-daemon-startup}

在進行受控的常駐程式升級之前，Omnitron 會將服務中清單與全新常駐程式從磁碟載入的組態進行比對。若缺少應用程式或發行路徑過時，預檢會在停止常駐程式前失敗。分叉常駐程式的實際 Node 執行檔會被擷取並重複用於受控重新啟動，而不會變更主機的全域 Node 連結。Systemd 升級會保留所擷取單元的執行時期繫結。還原後必須通過應用程式專屬的健康檢查。

未配置執行時期的新節點預設使用 Node 22.23.4。部署作業不會全域取代既有的執行時期。升級執行其他軟體的主機時，請檢查應用程式引擎相容性，並使用明確指定範圍的執行時期或監督程式組態。
