---
id: "zh-tw/omnitron/backend-handoff"
slug: "/zh-tw/docs/omnitron/backend-handoff"
title: "後端替換"
description: "在常駐擁有者保留應用程式行程的同時替換控制平面。"
locale: "zh-tw"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "9c5fa5ebfbad2af8"
---

# 後端替換 {#backend-replacement}

常駐執行（Resident execution）將後端與擁有應用程式的行程分離。`omnitron backend upgrade` 會在常駐擁有者保留應用程式 PID、集區（pool）、本地拓樸路由、監看器（watcher）以及磁碟日誌擷取的同時替換後端。CLI 與 Console 的請求會在替換期間暫停，並在之後重新連線；這並非不中斷的控制平面可用性。

常駐執行在 POSIX 上為選擇性啟用（opt-in）。它支援非託管運作，以及為執行擁有者（execution owner）與後端守護者（backend guardian）分別設立的獨立 OS 服務。舊版的單一服務配置會被拒絕：分離（detach）子行程並不會建立獨立的服務擁有權。替換擁有者或其 Node 執行時期仍然需要應用程式維護時段。

若要透過視覺化方式了解擁有者、守護者、節點拓樸與 Console 術語，請先閱讀[架構指南](./architecture.md)。

## 選擇更新機制 {#choose-the-update-mechanism}

| 目的 | 進入點 | 邊界 |
| --- | --- | --- |
| 更新本地監管、Console 與已記錄的堆疊 | `runtime update prepare` / `apply` | 檢視完整的本地計畫，並可能重新啟動其中列出的應用程式；請參閱[本地執行時期更新](./cli.md#local-runtime-updates)。 |
| 替換本地常駐後端 | 透過其本地監管程式執行 `backend upgrade <sealed-dist>` | 保留擁有者與應用程式行程。叢集（fleet）無法更新發起該操作的控制器。 |
| 替換遠端受管後端 | `fleet rollout` 或 Console **Nodes → Managed backend updates**（節點 → 受管後端更新） | 使用封裝建置（sealed build）以及在 CLI 與 Console 之間共用的單一持久收據。 |
| 引導更新較舊的獨立守護者 | 原生 `backend guardian prepare` 與經檢視的 `apply` | 在使用 `kernelHandoff@1` 之前的獨立合格維護時段。會保留已選取的後端與擁有者。 |
| 替換耦合主機的工作區套件組（workspace bundle） | `fleet upgrade` 或 Console **Advanced · workspace source bundle upgrades**（進階 · 工作區原始碼套件組升級） | 使用舊版主機／應用程式合約，並可能會重新啟動應用程式。獨立監管的主機必須使用受管後端路徑。 |

首次從耦合背景服務（coupled daemon）轉換為獨立擁有者時，仍然需要應用程式維護時段。無論是叢集計畫或守護者更新，都不會將應用程式擁有權轉移給新的擁有者行程。

對於本地執行時期更新，`prepare` 所記錄的每個應用程式健康狀態，在整個 `apply` 與最終驗收過程中都將作為驗收底線（acceptance floor）。若重新檢查時發現健康狀態惡化，系統會在準入或行程變更前拒絕此次更新，並完整保留已檢視的計畫。單純健康狀態變佳並不會改變檢視摘要（review digest）。世代（generation）、組態、執行時期角色與基礎設施檢查仍然適用；工作執行緒（worker）輪替仍可能使已檢視的世代或清冊失效。

最終驗收會在單一觀察期限內涵蓋所有角色、應用程式就緒狀態、原始碼監看、保留的啟動項目、Console 與原生基礎設施。暫時性的啟動就緒狀態不同於衝突的擁有權與未知結果。逾時或遺失的觀察會保留未確認的收據；請使用 `runtime update reconcile <digest>` 來驗收已完整觀察到正在提供服務的候選版本，而無需再次重新啟動。有關復原決策與指令，請參閱[本地執行時期更新](./cli.md#local-runtime-updates)。

原生服務安裝會在後端 RPC 就緒之前先行返回。在經檢視的啟動觀察期間，JSON `status` 會回報 `DAEMON_UNAVAILABLE` 以及結構化的缺席狀態（`stopped`、`stale`、`silent` 或 `unknown`）。前三者在共用期限內仍維持待定（pending）；未知的傳輸失敗與衝突的身分識別則會停止驗收。缺少 RPC 絕不會被視為成功，也不會被視為允許啟動另一個擁有者。

在目前的 `main` 分支上，冷啟動（cold startup）會透過與明確 CLI 指令相同的生命週期服務來負責建立 Console。經檢視的計畫會為更新選取目標 Console，並為還原選取確切的先前 Console，即使暫時性的復原後端屬於其他版本亦然。先前已停用的 Console 會維持停用狀態。執行時期更新會觀察此結果，而非另外啟動互相競爭的 `webapp start`。熱後端交接（warm backend handoff）則會保留正在提供服務的 Console。當復原需要來自不同發行版本的 Console 資產時，冷啟動器（cold starter）必須宣告 `coldConsoleProtocol: 1`。復原流程會在停止候選版本之前驗證該能力與保留的 Console 成品（artifact）；較舊且不支援的啟動器會保留收據與行程以供檢視。

當後端從未進入就緒狀態時，復原機制也必須能正常運作。`xec update local-stage` 會建置並安裝一個封裝修復 CLI，而不會選取它或要求正在提供服務的後端。此 CLI 可以在不啟用自身執行時期的情況下，復原較舊的確切收據。在 macOS 上，一條限縮的復原路徑會獨立驗證空的、閒置且未被認領的候選擁有者、其守護者、已選取的成品以及原生行程證據。它會在停止服務之前記錄該即將退場的擁有者，接著使用原始計畫的還原方案。若存在運作中的後端、應用程式、工作執行緒、待處理操作或未知的行程身分，則會拒絕此路徑。絕不會手動編輯收據，且正常運作中後端的復原檢查依然有效。

本地更新的備份準入會在後端替換與還原過程中跟隨持久的原生收據。當終端收據寫入保存後，排程就會恢復，無需額外的釋放通知。未知的備份操作會保留其資源宣告（resource claim）；已完成的執行時期更新並不會解除這些宣告。

請驗證執行更新的工具是否實作了此合約，並檢視獨立觀察到的執行時期角色；單純準備或安裝成品並不會啟用它。

## 擁有者相容性 {#owner-compatibility}

相容的 RPC 封裝（envelope）並不代表相容的生命週期行為。封裝後端會宣告其所需的擁有者合約；擁有者則會宣告其實作的合約。目前的 `stackControl@1` 合約包含持久的堆疊意圖、準入圍欄（admission fence）以及確認的行程終止。堆疊停止與啟動準入涵蓋相同的完整堆疊前綴，包括具有舊版巢狀名稱的保留應用程式。當其父堆疊受到圍欄保護時，監看與復原機制皆無法重新啟動這類應用程式。

選用的 `executionScopes@1` 擁有者合約會針對 `{ project, stack, application? }` 重複使用該持久機制。私有 Netron 操作 `inspectExecution`、`stopExecution` 與 `enableExecution` 會將應用程式的停止綁定至其啟動世代與父堆疊修訂版（revision）。子圍欄在擁有者重新啟動後依然有效；啟用父層無法將其清除。恢復子層需要其觀察到的意圖修訂版。已安裝堆疊的復原機制會在啟動任何行程之前，先拒絕被個別加上圍欄的子層。較舊的擁有者會在 RPC 或復原狀態變更前被拒絕。

此合約屬於擁有者原語（primitive）。公開的具名 `stop` 操作仍會控制目前的執行，但不會提交此持久的子圍欄；不得使用它來保證開機復原後的排除狀態。此外，Console 或 CLI 也沒有提供將單一應用程式在工作樹（working tree）與發行版本之間切換的選擇器。啟用該合約需要進行擁有者轉換，這與後端更新無關。在降級擁有者之前，請明確協調（reconcile）子圍欄：舊版擁有者無法理解它們。

選用的 `stoppedStackReconciliation@1` 合約允許明確的本地堆疊啟動去協調已停止堆疊的完整應用程式圖（application graph），無論其來源是已選取的發行版本或已註冊的開發組態。擁有者會驗證目前的父修訂版、每個保留的世代，以及是否沒有作用中的行程控制代碼（handle）。它會撤銷過時的原始碼監看，並僅讓未出現於已選取圖中的註冊項目退場。日誌、發行封存檔、基礎設施與其他堆疊皆保持完整。停止與協調共用單一進行中的執行邊界；平行的啟動操作無法重新開啟該堆疊。

控制器會在持久的停止圍欄之後提交其現有的 SQLite 發行版本選取。寫入失敗、回覆遺失或監看器失敗都會讓堆疊維持圍欄狀態，以便進行檢視與明確的重試或回復。自動開機／恢復絕不會讓保留的註冊項目退場。此合約對於後端交接為選用項目；較舊的擁有者會繼續支援未變更的堆疊成員資格，並在控制器變更選取前拒絕圖變更。更新擁有者本身仍然需要應用程式維護時段。請參閱[變更本地堆疊的應用程式](./releases.md#changing-a-local-stacks-applications)。

在規劃啟用之前，請使用**候選版本的 CLI** 執行 `backend upgrade <sealed-dist> --check`。它會在委派給守護者或排空（drain）後端之前，先驗證所選執行個體的擁有者身分與合約。在準備交接之前會再次執行此檢查，且候選版本在取得控制權之前也會獨立驗證其擁有者。沒有能力宣告的較舊擁有者無法滿足新需求。版本不相符也會被拒絕；較大的版本號不會被假定為向下相容。

`backend status --json` 會公開 `execution.ownerCapabilities`。欄位缺席表示後端未回報這些合約；空物件表示其擁有者未宣告任何合約。`handoffSupported: true` 描述的是轉移機制，而非與所有未來後端的相容性。若缺少必要的合約，請保持目前的後端運作，並準備包含應用程式清冊、就緒預算（readiness budget）與回復方案的受控擁有者轉換。絕不要透過替換作用中檔案或更改已宣告的能力來繞過拒絕。

候選版本預檢（preflight）有 30 秒的期限。失敗時會保留結構化的 `BACKEND_PREFLIGHT_*` 錯誤碼，其中包含執行時期雜湊、子 PID、經過時間、最後回報的載入階段、結束狀態以及有限長度的 stderr。CLI JSON 會保留透過 Netron 傳遞的相同錯誤詳細資訊。載入進度訊息僅供診斷之用：準入仍然需要成功的協定回應。階段為 `not-reported` 的逾時表示未收到任何有效進度；它並未確定特定原因，也不構成啟用候選版本的理由。

熱更新要求正在提供服務的後端及其守護者皆具備 `backendHandoffReviewProtocol: 1`。`--check --json` 會傳回唯讀的準入資訊，其中包含控制器身分、有效組態摘要以及確切的備份嘗試記錄。它可以在復原處於 `pending` 狀態時檢視已知的自有備份；但它不會發佈就緒憑證、取消工作或授權退場。未知結果、還原作業與外部操作仍會阻擋此次檢視。

獨立執行的 `backend upgrade` 屬於立即性操作：它會在該次呼叫中取得全新的準入。單獨執行的 `--check` 僅為檢視，而非已儲存的核准。叢集與 local-sync 計畫則會在多次呼叫之間保留其已檢視的準入。

套用準入時會使用備份操作日誌（journal）的比較並交換（compare-and-set）修訂版檢查。已完成且經檢視的嘗試會直接被觀察而不會重播。新的嘗試或已變更的作用中修訂版則需要重新產生計畫。排空之後，控制器會凍結其檢查點（checkpoint），並將登錄檔、有效定義、已解析的基礎設施宣告與原生 ID、執行環境、擁有者授權以及應用程式清冊與檢視內容進行比對。候選版本會在退場前根據該確切的凍結檢查點檢查原生基礎設施。遺失的 prepare 確認訊息不會進行重試：在繼續之前請先檢視原始票證（ticket）與檢查點。

## 首次轉換 {#first-transition}

在規劃更新前，請先執行 `omnitron backend status --json`。`mode: coupled` 代表後端直接擁有其工作程序。在不改變這些運行中分叉行程與執行緒生命週期的前提下，無法將它們轉移到另一個父程序。**首次轉換需要一次受控的應用程式重新啟動。** 在排空或停止任何項目之前，升級指令會拒絕舊版常駐程式。

在核准的維護時段內，請保留目前的設定、專案註冊、運行中清冊以及先前的建置版本。將以下內容合併到現有的常駐程式設定中；切勿取代其驗證或存取設定：

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

該目錄必須屬於常駐程式使用者、具備 `0700` 權限模式，且路徑長度必須足夠短以符合 Unix Socket 路徑限制（產生的最長 Socket 路徑必須在 100 位元組以內）。檢查點與 Socket 使用 `0600` 權限。設定必須可序列化；可執行的掛鉤（hooks）應放置於應用程式啟動引導模組中。

從已封裝的後端成品（artifact）啟動，並驗證應用程式健康狀態、就緒狀態、子程序 PID、集區成員資格以及已註冊執行時期的完整性。應用程式啟動引導工作程序會使用該應用程式本身安裝的 Omnitron 配接器與 Titan 執行個體，獨立於後端的相依性樹狀結構之外保留 DI 識別性（類別模組進入點也會在 `afterCreate(app, RootModule)` 中收到確切載入的 `RootModule` 建構函式，而受信任的擁有者會透過 `@omnitron-dev/omnitron/storage-bootstrap` 附加專用的單一宣告（single-claim）儲存體執行器）。不相容或遺失的配接器會被明確錯誤拒絕。

## 建置與封裝 {#build-and-seal}

請在獨立的檢出目錄或暫存目錄中進行建置與測試。切勿在運行中的應用程式底層重新建置相依性套件。原始碼樹必須保持乾淨，且後端必須包含有效的 `BUILD.json`。

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

封裝程式（freezer）會將已安裝的執行時期相依性閉包與目前的 Node 可執行檔複製到由該執行個體帳號擁有的新目錄樹中（以 4 路並行複製編號套件，同時保留 Node 22 二進位檔案並拒絕合併至既有的根目錄），重寫成品內的套件連結，並在 `RUNTIME.json` 中記錄檔案雜湊值。它不會執行任何安裝指令碼、套件升級或網路操作。選用的 `package=compiled-package-directory` 引數可用於指定明確建置的工作區套件；其版本必須與已安裝的相依圖相符。請保留目前封裝的成品以供復原使用。若套件包含 Console，其完整輸出必須位於 `webapp/dist/index.html`；部分殘缺的 `webapp` 目錄會被拒絕。無頭（Headless）套件則會省略該目錄。請在封裝前納入前端資源，而非在事後修改已安裝的成品。

啟動該版本時，請使用該成品內附的 Node 可執行檔與 CLI：

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## 永久安裝與冷啟動 {#permanent-installation-and-cold-start}

`backend upgrade` 會在排空後端之前，將候選版本與復原版本一併安裝到該執行個體的永久儲存區中。每個目錄皆以完整的 SHA-256 雜湊值作為位址，存放於 `$OMNITRON_HOME/runtime/releases/` 下。複製作業絕不會移動或覆寫運行中的版本。複製後的 Node 可執行檔、後端與相依性閉包會在發布與執行前重新進行驗證；若既有目錄包含不同內容，將會被拒絕。

啟動選擇器（startup selector）會以交易方式儲存於 `runtime/state.db` 中，使用現有的常駐程式狀態儲存區並具備完整的 SQLite 持久性。它會記錄目前版本、先前版本、選擇器修訂版，以及獨立固定的啟動器（launcher）版本。獨佔式安裝租約可防止多個升級程式或選擇器同時執行；已終止安裝程式的租約可被復原。冷啟動在常駐程式完成初始化前會共用該租約，從而消除版本選擇與 PID 檔案之間的競爭條件。

在首次成功升級之後，請使用穩定的進入點：

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

對於不同的 `OMNITRON_HOME`，啟動器位於該執行個體的 `runtime/bin` 目錄中並保留該執行個體路徑。它會跟隨所選版本並使用該版本自己的 Node。一般的背景分離啟動與前景啟動路徑也會遵守選擇器的設定。若所選成品遺失、遭到修改或不相容，將會直接回報錯誤，絕不會隱含退回使用原始碼檢出目錄。

前景啟動會在初始化完成後釋放安裝租約，同時保持常駐程式繼續執行。轉發至所選執行時期的啟動器會等待該程序結束並保留其結束狀態。原生 CLI 驗證涵蓋了背景分離啟動、已安裝版本的前景啟動，以及從另一個執行時期轉發啟動，其中也包含 RPC 關閉以及針對已運行常駐程式的重複呼叫。

若要在後端與執行擁有者停止時準備安裝：

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` 僅進行複製與驗證。`select` 會拒絕正在運行的後端或擁有者、未完成的啟用作業，以及不相容的遷移轉換。對於正在運行的常駐安裝，請使用 `upgrade`。選擇版本不會重播舊的交接檢查點：正常的冷啟動會讀取目前的專案登錄檔與設定。仍存活且帶有既有應用程式的擁有者，依然需要經過驗證的復原程序，而非透過啟動調節（startup reconciliation）處理。

啟用意圖會在舊版本退場前持久化；選擇器僅在公開就緒與應用程式識別檢查通過後才會認可（commit）。若協調程式終止或發布失敗，未完成的啟用作業將會阻擋冷啟動。`backend recover` 可以在不啟動第二個控制器的情況下，驗證並確認已經就緒的接任版本；否則，它會在確認後端不存在且擁有者清冊未變更後，還原已驗證的復原版本。處於此狀態期間，系統管理診斷與復原功能仍可透過穩定的啟動器存取。成功啟用後，該經驗證的管理版本會成為復原啟動引導版本；失敗的候選版本無法取代它。後續若復原至舊版本，仍會保留該具備完整能力的管理版本。

`execution/active-backend.json` 仍作為診斷收據使用。安裝資料庫才是啟動選擇器。系統不會自動刪除版本：請保留所選版本、復原版本、啟動器版本，以及仍被任何擁有者或應用程式使用的所有成品。特別要注意的是，安裝永久後端並不會將已經在運行的擁有者從其原始成品搬移出來。

## 替換後端 {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` 會在不排空請求的情況下驗證候選構件與回滾構件。只要存在保留的基礎設施（包含保留的專案簽出閘道世代），替換流程便會在委派給現有 guardian 之前先驗證候選與回滾兩者的納管（adoption），並在退役前再次針對凍結的檢查點進行驗證，同時透過具型別的問題代碼（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、`probe-unverified`、`probe-pending`、`peer-unverified`、`peer-unhealthy`）區分容器拒絕與對等端拒絕。在未變更且完全符合的執行中配置進行啟動後驗收期間，`probe-pending`（仍處於健康狀態的世代出現過期或失敗的原生探針）會在觀察期限內延後驗收，而不是立即判定失敗。`omnitron backend select <sha256> --check` 另支援 `--check-return <selected-sha256>`（與 `--schema-plan` 不相容），可在單一唯讀檢查（`returnCheck`）中驗證部署與返回執行時期、雙向遷移及即時冷啟動基礎設施預覽；當支援直接冷 A→C 替換時會回報 `directPairRestartProtocol: 1`，針對在擁有者切換前需要重新傳遞或檢查回執的使用者服務控制器託管應用程式，則會回報 `infrastructure.ownerActions`（`redeliver` / `inspect-receipt`）。`omnitron --json backend install` 會在系統管理接收端安裝時回報 `receiverRetentionProtocol: 1`，並在複製前預先保留檢查拒絕時發出 `RuntimeCopyRefused`（`kind: 'runtime-copy-refused'`）。啟用階段會在退役前重複執行驗證。變更過的資料庫遷移檔案預設會被拒絕。相容的主結構描述擴充需要下文所述的獨立且精確的計畫。替換流程也會在開啟公開連入前，透過 Omnitron 共用的 Kysera 執行器檢查現有的遷移日誌。待處理、已變更或未經核准的未知遷移將導致拒絕就緒；此檢查絕不會建立歷史紀錄或套用遷移。沒有總和檢查碼的舊有紀錄仍會由 `omnitron migrate verify --daemon` 明確標示為未驗證。單獨套用遷移並不會繞過構件相容性檢查。

替換流程會依序通過以下邊界：

1. 拒絕作用中的 SSH 工作階段、檔案傳輸、管線與發行版建置。排空已准許的 RPC 呼叫、屬性操作、Netron 任務與基礎設施協調，直到其回覆完成。
2. 驗證並安裝候選／回滾構件；驗證原生容器身分與規格。在私有檢查點中擷取專案擁有權、重試退避、監控設定與應用程式身分。
3. 暫停指標輪詢與警示評估。完成收集任何已請求的子樣本並持久化已接受的批次。等待進行中的警示工作落定。一旦這些步驟成功，在允許新控制器的第一次變更前先記錄其授權（grant）。擁有者會在寫入與確認時檢查 epoch。
4. 僅退役後端服務。擁有者會繼續執行應用程式並擷取日誌。
5. 啟動候選版本並納管現有基礎設施。候選版本就緒後，開啟公開 RPC 並恢復指標輪詢。
6. 驗證公開就緒狀態、擁有者身分、epoch、應用程式 PID、啟動時間與重啟次數。僅在此之後才完成退役。

**若交接在退役前逾時。** 提供服務的後端會恢復輪詢。請檢查 `omnitron --json backend installation` 以確認是否有未完成的啟用，並檢查 `omnitron --json status` 以查看擁有者與應用程式世代。`omnitron --json metrics` 會顯示最後一次認可（committed）的寫入、佇列中的樣本以及此處理程序中所捨棄的計數。

從 `0f4b697b` 或其後代版本建置的服務後端，會在 30 秒期限到達時回報其當時正在等待的項目。例如，`child metric sampling` 表示有尚未完成的拉取作業，`metric storage flush` 表示持久化作業，而 `writing the firing delivery receipt` 則表示在發送警示後的資料庫寫入作業。`pendingSamples` 與 `writing` 會顯示該瞬間的指標佇列狀態。當通知仍在傳遞時，指標持久化可能已完成。較舊的建置版本會針對所有這類等待統一回報單一的指標逾時。

集區（pool）可在交接後依據其正常回收原則替換工作者（worker）。請先比對在轉移時擷取的清冊。若之後發生 PID 變更，請將擁有者日誌中的工作者 ID 與其回收原因（例如 `max_lifetime`）及結束代碼進行比對。

失敗的候選版本會被停止，並以新的 epoch 啟動先前的構件。回滾不會重複使用舊的授權。若無法證明身分或清冊的完整保留，系統會停止自動復原，而非猜測要終止或重新啟動哪些處理程序。

在建立容器前即失敗的服務，當原生 Docker 檢查確認該容器不存在時，可以轉移其失敗狀態。檢查點會將該「不存在」的狀態與預期服務及其錯誤分開繫結；候選版本會再次驗證該狀態並保留此失敗紀錄。Docker 背景服務無法使用並不構成「不存在」的證據。先前曾觀測到但遺失的容器、已變更的容器身分／規格，或缺少此證據的舊版檢查點，仍會拒絕轉移。交接不會修復基礎設施，也不會將失敗的服務轉為健康狀態。

### 驗證較早的掛載回執 {#historical-mounts}

部分較舊的後端會依 Docker 回傳的順序記錄掛載點。在交接期間，候選版本會對每個保留的容器檢查一次。若標準化（canonical）比對結果不同，候選版本可改以原始順序將完整的早期回執與相同觀測值進行比對。系統不可跨服務混用比對格式，也不可嘗試其他替代排序。

比對吻合後，監控器便會採用標準化比對。它會保留原有的核准紀錄以供復原使用，並在返回時再次檢查資源。若缺少必要證據，交接就會停止。已變更的閘道檔案需要另外進行[經過審查的設定更新](./releases.md#prepare-gateway)。單憑執行中的容器本身，無法證明其工作者所載入的設定為何。

## 後端崩潰後的復原 {#recovery-after-a-backend-crash}

密封的常駐後端會在擁有者 socket 旁的 `execution/recovery.db` 維護一份私有復原日誌。它會重複使用設定為 `synchronous=FULL` 的背景服務 SQLite 存放區。在變更擁有權簿記（bookkeeping）前，它會先持久地使先前的憑證失效；若寫入失敗，則拒絕該次變更。最後一份快照仍會保留於私有路徑供診斷之用，但絕不會被接受為目前的復原憑證。

每五秒一次，處於靜默狀態的後端會讀取其擁有者、專案登錄檔與基礎設施簿記，而不會排空連入流量、佈建容器或暫停應用程式。它僅會發布沒有未完成執行變更或生命週期操作的穩定世代。作用中的 SSH 工作階段、傳輸、管線與建置會阻止憑證核發。未變更的快照不會被重新寫入。`execution.recovery` 會連同原因回報 `pending`、`ready` 或 `unavailable`；處於待處理中的操作並非應用程式健康失敗。

在不指定檢查點的情況下執行 `omnitron backend recover`，即可從目前的憑證還原崩潰的後端。若遇到存活中的控制器、未完成的啟用、未驗證或不同的選定構件、遭外部變更的專案登錄檔、已變更的擁有者／控制器授權，或已記錄應用程式清冊中的任何差異，該指令皆會拒絕執行。基礎設施納管會在公開就緒前檢查實際的容器規格。復原會取得新的隔離授權（fenced grant），並使用與計畫性更新相同的已驗證替換路徑；它絕不會重播應用程式啟動或遷移。

在變更期間發生崩潰可能會使復原處於未認證狀態。處理程序清冊若發生變更（包含在憑證核發後應用程式重啟），同樣需要進行協調而非自動納管。請依據回報的原因與私有日誌進行調查；切勿為了讓檢查通過而停止存活中的擁有者。若復原作業本身在準備授權後中斷，執行時期安裝會記錄明確的交接檢查點，供 `omnitron backend recover /absolute/private/handoff-ID.json` 使用。

其他針對性的復原與升級控制選項：

- **已認證候選版本回滾：** 若候選後端在最終清冊檢查失敗前已發布其自身的復原憑證，請使用 `omnitron backend recover <checkpoint> --certified-candidate --check` 預覽回滾，並以 `--review <sha256>` 套用回滾。
- **冷目前狀態復原：** 當經過審查的寫入者在 `unconfirmed` 保留狀態下結束後，請檢查 `omnitron backend installation --recovery`（`userServiceBinding`），並使用 `omnitron backend recover --current-state --check` 審查復原，接著以 `--review <digest>` 執行。
- **Guardian 檢查點與預先檢查的升級：** 使用 `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>` 從現有的復原檢查點準備 guardian 替換，或使用 `omnitron backend upgrade <dist> --from-check <file>` 執行繫結至已儲存檢查檔案的升級。
- **進度回報、重新驗證與自動本機同步：** 設定 `OMNITRON_UPDATE_PROGRESS=1`，即可在執行 `omnitron --json runtime update` 期間於 stderr 上串流傳輸以換行分隔的進度事件。若為未變更的本機開發範圍，請使用 `pnpm exec xec update local-auto --status` 與 `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`（在關機／啟動期間，針對 `code: 'execution-busy'` 的暫時性 `pending` 復原憑證，兩側各會等待最多 60 秒；會重複使用先前的 `--dry-run` 所留下的已驗證安裝執行時期與相符的預備計畫，透過 Turbo 增量建置控制器並從控制器自身套件解析控制器驗證器，針對明確列入允許清單的編譯器環境變數遵循 `OMNITRON_DEV_BUILD_ENV`，並在驗收後將清理工作交由記錄在 `runtime/accepted-cleanup.json` 中的分離背景工作者處理，同時僅在連續不斷的已驗收擁有者交接鏈中釋放 `runtime/local-updates/` 內的過時角色參照）；若需橋接早於簽出閘道重啟復原功能的先前本機後端，請使用 `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`（`stack revalidate --checkout-restart`）；若要進行主機升級，則使用 `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct`（包含以 `xec host-operator --user-pair` 暫存的 Linux 使用者管理員 `kind: 'user'` 常駐交接，其中 `verifyManagedBoot` 會在常駐重啟之間重新證明已安裝的回執、可執行檔、基礎設施與發行樹）。
- **Studio 與 Flows 回滾相容性：** 在將控制器回滾至較舊的密封發行版本前，請先檢查 `shared/controller-journal-formats.json`（`studioProviders: 1`），並排空或隔離作用中的 Studio 團隊輪次、並行配接器工作階段與對等端流程傳輸；早於特定日誌格式的舊版控制器無法安全地重新開啟較新的聊天室或流程傳輸紀錄。

該日誌本身並不會安裝作業系統監管程式（OS supervisor），也不保證能從擁有者／主機故障中復原。非託管模式仍需要維運人員或外部控制器在證明後端已中止後，手動叫用復原程序。

## 獨立作業系統監管 {#independent-os-supervision}

啟用 `executionHost.enabled` 後，`omnitron service install --prepare` 會在 `runtime/supervision-plan` 下寫入一份可供檢閱的計畫，而不會停止程序或載入作業系統服務。該計畫包含私有執行時期組態以及兩個服務定義。對於執行中的後端，準備階段需要其目前的復原憑證，並從該程序取得環境變數。若憑證尚待發佈，它最多會等待 15 秒，並在每次嘗試之間釋放安裝租約，讓發佈者能夠繼續推進。每次嘗試都會重複進行准入檢查；憑證必須同時符合目前的後端 PID 與已選取的執行時期。等待逾時會回報具體的拒絕原因，且不會發佈任何部分計畫。此等待過程絕不會停止程序或繞過復原驗證。安裝過程會在暫停期間保留已準備好的環境，而不會將其替換為執行安裝之 Shell 的值。作用中的未受管擁有者無法就地變更作業系統服務擁有權：請在執行 `omnitron service install` 之前完成受控的初始關機。安裝程式會拒絕正在執行的後端或擁有者，而非隱含地停止它們。

預設計畫將兩個角色都釘選至已選取的執行時期。若要準備不同的已安裝擁有者，請使用 `omnitron service install --prepare --owner-runtime <sha256>`。一般產物驗證器會針對已選取的後端檢查其密封位元組、原生相容性與執行能力。該計畫會記錄兩個雜湊值，並從各自的執行檔產生每個角色的定義；安裝時需要相同的擁有者與已選取後端雜湊值以及服務範圍。這允許在不編輯產生的服務檔案的情況下，使用明確驗證通過的復原組合。這並不代表已建立應用程式或資料結構相容性：請另行驗證這些項目，包括任何原始碼監看限制。

停止執行個體後，重複執行 `omnitron service install --prepare` 以檢閱不同的已安裝擁有者或新選取的後端。準備作業會驗證已儲存計畫的結構、執行個體、執行目錄、服務範圍與原生角色身分。即使執行準備的 Shell 沒有對應的變數，它也會完全複製已儲存的私有環境（包括其機密資訊）。無效的已儲存記錄會遭到拒絕；準備作業不會以 Shell 預設值取代它。安裝前請先檢閱新計畫。在明確的準備作業記錄下這些繫結之前，安裝仍會拒絕已變更的擁有者或後端選取項目。

準備與安裝共用執行時期操作鎖定。安裝亦要求 launchd 工作已卸載，或 systemd 單元處於非作用中且無佇列工作，並在寫入作用中檔案前重新檢查程序證據。未知的作業系統查詢結果會拒絕安裝。針對規劃中的擁有者維護時段，首先須要求備妥的復原憑證、無待處理操作且處於就緒狀態的 guardian，以及已底定的執行時期選取項目；憑證可能在交接完成前就已備妥。

進行擁有者維護時段時，請先使用 `stack stop <project> <stack> --keep-infrastructure --dry-run` 檢閱並停止每個應用程式堆疊，接著再搭配其檢閱摘要執行相同模式。這會保留資料庫、快取、其他堆疊容器、擁有權與已選取的版本，同時持久停用應用程式恢復並隔離監看器／復原啟動。關閉原生擁有者服務前，請確認程序已結束且已取得每部節點的收據。當計畫要求基礎設施保持可用時，切勿改用完整堆疊停止。僅保留容器本身並無法證明應用程式或資料結構的復原安全性；請另行驗證確切的版本與領域復原。驗證新擁有者後，請明確啟動已檢閱的版本並檢查其健康狀態。後端或擁有者重新啟動不得在無預警的情況下撤銷維護停止狀態。

擁有者在 macOS 上以 `dev.omnitron.owner` 執行，在 Linux 上則以 `omnitron-owner.service` 執行。現有的背景服務會執行一個 guardian，由其擁有所有後端世代。它使用與 CLI 相同的替換與經認證復原函式。CLI 升級與復原會透過其私有 Unix Socket 委派執行，因此從 Shell 啟動的繼任程序無法脫離作業系統監管。在查詢監管者之前，已選取後端的私有控制身分會先決定其執行個體主目錄；自訂公開 Socket 絕不會被重新導向至呼叫端 Shell 的預設執行個體。復原作業會從已驗證的檢查點或經認證日誌取得執行個體，並檢查其執行目錄。guardian 會拒絕其他執行個體的升級或復原。沒有任何公開 HTTP 端點會公開此 Socket。

週期性的 guardian 健康檢查並不代表操作人員的指令操作。當該唯讀檢查正在結束時，單一指令最多可保留准入資格十秒。第二個指令、主動復原或關機將會遭到拒絕。准入程序在開始工作前會重複進行隔離檢查。逾時的指令絕不會在稍後執行，且 `operationPending` 會包含已保留的指令。此修正位於 guardian 中：僅替換後端無法更新舊版 guardian 的准入行為。

在接受受管擁有者之前，後端會驗證原生的 launchd/systemd 主 PID、其 guardian 父程序，以及在 Linux 上驗證分離的擁有者／後端 cgroup。僅憑組態或環境旗標無法確立隔離性。服務進入點會在匯入執行時期前驗證其釘選的產物。候選後端會留在 guardian 的程序群組中；擁有者與應用程式程序則留在其獨立的服務中。

若後端終止，guardian 只會從經認證的檢查點或已記錄的中斷啟用來還原它。若 guardian 終止，作業系統會重新啟動它，並套用相同的擁有權檢查。復原重試會採用有界退避，並在無法證明狀態時保留原因。即使在後端無法使用時，`omnitron service status` 仍可讀取 guardian 診斷資訊；私有的 `execution/supervisor.log`、`supervisor-state.json` 與 `backend-startup.log` 會提供底層證據。存活但未經認證的後端絕不會被自動複製或強制終止。

擁有者服務在同一次主機開機期間發生當機後，刻意不會自動重新啟動。某些傳統應用程式會使用獨立的程序群組，因此新啟動的擁有者無法假設其前任的所有程序都已消失。持久收據會區分乾淨關機、新的主機開機與不確定的擁有權。請在進行擁有者復原前調節存留的程序；僅變更收據並不構成調節。正常的 `omnitron down` 會同時停止服務與應用程式，而 `omnitron up` 會再次啟動它們。當有經認證的檢查點可用時，僅限後端的作業系統重新啟動會保留應用程式。

對於系統範圍，請以非 root 執行個體擁有者身分透過 `omnitron service install --scope system --prepare` 進行準備，接著由管理員將已檢閱的單元檔案安裝至其回報的路徑。系統單元會明確指定該帳號。切勿以 root 身分準備應用程式執行時期，或將機密資訊複製到單元環境指令中。私有監管記錄會保留所需的執行時期環境值；單元定義僅包含執行個體路徑。

### 移轉現有 Linux 節點 {#migrating-an-existing-linux-node}

耦合式背景服務擁有其應用程式程序。首次轉換為獨立系統服務時，需要受控的應用程式重新啟動。後續的**後端**替換則會保留擁有者、應用程式 PID 與執行時期相依性繫結。替換擁有者本身仍需要維護時段。

使用該節點的 Node 執行檔與已安裝相依性準備一份密封副本。在停止任何項目之前，請先驗證其應用程式啟動載入讀取器、運作健康狀態、私有 Socket 權限、原生監管者身分與已儲存環境。保留舊的組態、單元定義、專案註冊與線上 SQLite 備份；並在執行中的安裝旁準備新的擁有者／後端單元以及具體的回復程序。

擁有者替換亦需要雙向的冷啟動應用程式復原檢查。針對候選版本與回復版本，對實際的專案註冊、組態輸入與已選取封存檔執行一般版本准入檢查。執行中應用程式所保留的啟動控點，並不能證明新啟動的擁有者在這些輸入變更後仍能載入其版本。僅有成功的後端交接檢查本身並無法驗證該復原能力。請在維護時段前解決宣告偏移；復原期間切勿繞過摘要驗證。

啟動載入子程序與集區會使用應用程式宣告的 `cwd`，若未宣告則退回至其專案目錄。持久性檔案應存放在該處或明確組態的資料目錄中，絕不可存放在密封的擁有者執行時期中。請使用真實的子程序驗證此邊界；套件雜湊值未變更並不能成為對已安裝執行時期樹進行非預期寫入的理由。

保留現有的執行個體帳號、主目錄與應用程式相依性繫結。將由 root 擁有的舊版安裝變更為其他帳號屬於另一項獨立移轉：這可能會影響應用程式檔案、憑證與容器存取權。對於新的系統安裝，自動化的 `service install --prepare` 流程仍要求使用非 root 帳號。由管理員檢閱的現有 root 擁有執行個體移轉，必須明確保留該身分與私有控制路徑；這並不授權建立第二個背景服務或共用 Socket。

在核准的維護時段期間，停用檔案監看、正常停止應用程式、驗證其程序已結束，然後再退役舊的背景服務。啟用常駐執行、選取密封的執行時期，並安裝兩個獨立監管的服務。先啟動擁有者，再啟動後端。在繼續處理下一部節點之前，請先確認原始應用程式清單、運作健康狀態、備妥的復原憑證、分離的原生 cgroup 以及持久日誌傳遞。

請分開規劃程序啟動與領域就緒狀態。串流處理器在重建完整觀測視窗的同時可能已經上線；健康的連線或執行中的 PID 並不能作為其輸出已可用的證據。請根據工作負載的真實資料需求、啟動延遲與取樣週期來設定驗收時間預算。例如，五分鐘的輸入視窗在邊界處可能還需要額外完整的一分鐘。通用的四分鐘健康檢查逾時會強制觸發不必要的回復，並在該輸入中造成第二個資料缺口。

記錄最新的待決檢查、其原因與經過的等待時間。在診斷中，後續成功的連線會取代先前的 Socket 錯誤；當領域健康狀態才是實際阻礙時，切勿回報該過時的錯誤。保留原始健康檢查結果，並在通過前暫緩相依輸出。切勿偽造完整性、重播錯過的預測，或為了清除資料視窗警告而反覆重新啟動健康的收集器。在回復驗證中也應包含相同的就緒要求。若執行時期還原已成功但資料就緒仍待完成，請分開回報這些狀態，並在關閉維護記錄前驗證復原狀況。

回復作業會還原服務擁有權、組態與保留的執行時期。它必須先證明新的擁有者與其應用程式程序皆已停止。保留新寫入的日誌、複寫確認與應用程式資料：切勿將轉換前的 SQLite 快照覆蓋還原至其上。保留失敗轉換的執行時期與執行日誌以供診斷。

遠端應用程式部署會透過已選取的執行時期、原生 guardian 父程序與分離的擁有者／後端 cgroup，來識別已底定且密封的受管後端。過時的選取項目或不相符的程序會遭到拒絕。耦合式的 `fleet upgrade` 工作流程會在停止或重新繫結任何應用程式之前，拒絕獨立監管的節點。請針對已註冊的遠端受管後端使用 `fleet rollout`，並針對本機監管者使用 `backend upgrade <sealed-runtime>/packages/0/dist`。保留仍被應用程式參照的框架套件組合。

## 現有遷移的檢查碼中繼資料 {#checksum-metadata-on-existing-migrations}

為現有的程序式遷移（procedural migration）加上宣告的檢查碼，並不會改變其結構描述操作。冷選擇（cold selection）與後端替換所共用的相容性檢查，僅在所有遷移檔案與資料夾皆未變更，且移除這些字面檢查碼屬性後註冊表（registry）的可執行語法完全相同時，才會允許此項變更。名稱、順序、匯入的 `up`/`down` 繫結以及 SQL 遷移參照都必須保持不變。動態項目、變更的主體、勾點（hooks）、額外陳述式，以及替換已宣告的檢查碼皆會遭到拒絕。檢查作業會直接剖析註冊表，而不會匯入它們或執行遷移程式碼。

較舊的 guardian 仍會逐位元組（byte for byte）比對完整的註冊表。候選 CLI 會在進行任何排空（draining）之前說明此項限制。請使用[現有的 guardian 轉換流程](#updating-the-guardian)來安裝具備 `migrationChecksumMetadata: 1` 的 guardian，同時保留已選擇的後端、執行擁有者與應用程式處理程序。接著重新執行 `backend upgrade --check` 與經過審查的後端轉換。此步驟不需要替換擁有者；其他擁有者功能變更仍屬於獨立的維護操作。

此相容性檢查不會重寫或採用任何遷移歷史記錄資料列。歷史的 null 檢查碼會維持未知狀態，包含其原始執行時間亦同。復原（rollback）至較舊的註冊表可能會移除檢查碼宣告，但絕不會從資料庫中移除已記錄的檢查碼。該較舊的執行時期可能無法驗證這些宣告；因此不得將其回報為新的完整性證明。變更 SQL 或結構描述仍需要下方所述的獨立結構描述計畫。

## 相容的結構描述擴充 {#compatible-schema-expansion}

結構描述變更與後端替換是各自獨立的操作。`omnitron backend schema prepare` 會讀取執行中主節點（master）的資料庫並儲存私人計畫；`omnitron backend schema apply` 則會在與一般 Omnitron 遷移相同的 Kysera 諮詢鎖定（advisory lock）下套用或繼續該計畫。

如果作用中的啟動器（launcher）版本早於這些指令，請直接叫用已驗證的候選版本：`<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`。僅安裝構件並不會選擇該版本，也不會更新執行中的啟動器。在成功啟用後端之後，穩定的啟動器便會使用已選擇的發行版本。

在準備之前，請先啟用支援結構描述擴充通訊協定 1（schema expansion protocol 1）的相容性橋接層（compatibility bridge），同時保留現有的遷移註冊表。對於獨立服務，請將 guardian 更新至可辨識結構描述計畫的發行版本。這兩個步驟皆會保留執行擁有者與應用程式處理程序。不具備此相容性通訊協定的舊版後端將會遭到拒絕。

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

準備階段會安裝已封裝（sealed）的候選版本，但不會將其選取或作為後端執行。自 Omnitron 0.4.13 起，它會使用與後端交接（backend handoff）相同的最新擁有權審查機制：在檢查資料庫的同時，已知且由本機擁有的備份可以繼續執行。此審查既不會取消備份，也不會認證復原能力。套用結構描述仍需要有效的閒置復原憑證（idle recovery certificate）；僅憑準備階段並未授權任何 DDL 操作。該計畫會識別兩個完整的執行時期雜湊、執行個體、實際的 PostgreSQL 資料庫與結構描述識別、未變更的遷移主體、依序排列的註冊表、精確的新檢查碼、目前的歷史記錄以及保留的擁有者。計畫中不包含任何資料庫密碼。只有在候選版本經審查的原則中明確宣告為向後相容擴充的遷移才符合資格；僅靠新的檔案名稱並不足夠。已發布的 0.4.13 原則涵蓋複寫收據結果（replication receipt outcomes）、指標歷史記錄、叢集租約（cluster leases）與可為 null 的管線准入記錄（pipeline admission records）。每個候選版本都會在 `schema-expansion-policy.ts` 中宣告其支援的擴充項目。執行時期復原會保留新增的欄位及其資料，不得執行破壞性的向下遷移（down migration）來清除已審查的請求或復原歷史記錄。請針對已擴充的結構描述及其公開 DTO 投影，驗證保留的復原執行時期是否合格。

套用（apply）階段會再次驗證即時執行個體與選取狀態。它會在執行 DDL **之前** 持久發布精確的相容性收據，然後在 Kysera 的已鎖定連線上再次檢查歷史記錄。資料庫鎖定取得時間限制為每次鎖定五秒，單一陳述式則限制為六十秒；遭到封鎖的資料庫會產生錯誤，而不會無止盡地等待結構描述變更。協調器中斷可能會留下已核准的計畫：只需重新執行相同的 `apply` 指令即可。已認可的新增項目會透過其記錄的檢查碼加以識別，不會重複執行。無關的歷史記錄變更、飄移（drift）、遺失的定義或不同的資料庫都會中止該操作。

精靈程式日誌（daemon journal）現在會透過 Kysera 可為 null 的檢查碼欄位來儲存新的內容檢查碼。現有名稱、時間戳記與未知的舊版檢查碼皆保持不變；這不會追溯認證舊的來源。唯讀檢查絕不會建立此欄位。在遷移設定期間，Kysera 會在持有現有鎖定的情況下新增該欄位，並保留已部署的日誌與鎖定識別。

相容性執行時期僅在私人收據符合其自身的不可變構件、原始遷移主體、資料庫識別以及每個觀察到的未來檢查碼時，才會接受未來的遷移歷史記錄。這也支援在遷移已認可、但協調器於將計畫標記為完成前終止後進行冷重新啟動（cold restart）。未知或缺乏檢查碼的未來資料列將會遭到拒絕。相容性執行時期無法復原不屬於它的遷移。

在包含 `d52ccdde` 的組建中，**Linux 儲存空間降級（Linux storage degraded）**警示會在主節點上新增 PostgreSQL 遷移 `018_host_storage_alert`，並在 SQLite 節點上新增遷移 `002_host_storage_alert`。在進行擴充之前，請先執行能夠區分本機產生警示與從已驗證節點接收之事件的相容後端。Omnitron 會驗證保留的寫入者與精確的遷移主體。先前無法確定來源的事件會以未驗證狀態保留在歷史記錄中。主節點會在其本機收據中將新的結構描述繫結至兩個已封裝的執行時期。SQLite 節點會在啟動時套用其遷移，並可在完整保留本機歷史記錄的情況下回到該相容後端。[主機儲存空間診斷](./diagnostics.md#host-storage-health)

若要回到保留的橋接層，請使用 `backend upgrade <bridge-dist> --schema-plan <same-plan>`。結構描述會維持擴充狀態。升級與復原都會重新驗證已套用的計畫與資料庫；`--schema-plan` 並非通用的相容性覆寫選項。只要仍需要支援復原，就請務必保留其計畫、收據、收據索引以及兩個已封裝的發行版本。

自 Omnitron 0.4.13 起，已停止的受管理執行個體可以使用相同的已套用證據來選取已安裝的執行時期：

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

系統會透過私人的受管理環境檢查資料庫。原始的復原二進位檔會保持固定；修正後的候選版本必須保留目標版本完整的主節點與節點遷移樹。已發布的核准、資料庫識別、註冊表順序、檢查碼與歷史記錄都會重新驗證。檢查作業使用唯讀的 PostgreSQL 工作階段，不會執行 DDL 或隱含新的核准。一般的已停止服務要求與基礎設施審查依然適用。其他持久化格式（例如經過審查的未知備份）即使在 SQL 結構描述相容的情況下，仍可能獨立禁止使用較舊的後端。

在應用程式層級復原之後，新增的結構描述可能已經認可。對於具備**完全相同遷移定義**的修正後候選版本，請從保留的已套用計畫準備新的繫結：

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

準備階段會驗證原始的已封裝執行時期、資料庫識別、註冊表順序、遷移主體、檢查碼以及完整的執行歷史記錄。它會保留原始基準（baseline）；舊版的未知檢查碼仍維持未知狀態。套用新的繫結會取得相同的遷移鎖定，且當經審查的擴充已完成時，不會執行任何 DDL。未完成的計畫必須先繼續完成；新的遷移、變更的歷史記錄或外部復原執行時期都會遭到拒絕。原始計畫與收據仍會保留供稽核與復原使用。

此工作流程目前涵蓋主節點的 PostgreSQL 擴充。本機節點 SQLite 轉換、破壞性結構描述變更、順序變更以及對已部署遷移主體的編輯，都需要另外的推出流程（rollout）。沒有任何公開的 Console 端點可以執行結構描述計畫或本機構件。

## 更新監管程式 {#updating-the-guardian}

`omnitron backend guardian` 會獨立於後端選擇與執行擁有者之外來管理監管程式。針對支援的使用者服務與符合資格的 root 擁有 Linux 系統服務，`omnitron backend guardian prepare` 會儲存計畫，而 `omnitron backend guardian apply` 則會套用或繼續執行該計畫：

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

請將封裝執行時期的根目錄傳遞給 `guardian prepare`，而非其 `packages/0/dist` 子目錄。該編譯目錄是 `backend upgrade` 的輸入；監管程式安裝程式會從執行時期資訊清單自行解析所需的檔案。當這些發行版本不同時，經審查的回復作業會使用各角色所記錄的成品。

請使用提供 `--check` 參數的管理執行時期。它會讀取已準備的計畫，並在不啟動轉換的情況下重新檢查所選的後端、擁有者、清冊、擱置中的作業、原生單元以及 Linux 停止邊界。在核准前，請先確認 `phase: prepared` 與 `checked: true`。已完成的計畫會傳回先前的回執並標記 `checked: false`，這並非全新的就緒檢查。套用作業會在安裝租約的保護下再次執行這些檢查。

在審查完目前的證據後，再另外套用同一份計畫。

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

如果已安裝的啟動器版本早於這些指令，請直接叫用候選版本的 `node` 執行檔與 `packages/0/dist/cli/omnitron.js`。準備階段會驗證並安裝封裝管理執行時期、記錄已載入的單元檔案及目前的擁有者／應用程式身分，並儲存一份私密計畫。此步驟不會停止服務。該紀錄包含用於復原的原始監管組態與單元；請勿公開其內容。

服務中的後端會透過其已驗證的私密控制服務提供公開 socket 路徑。讀取此組態不需要復原憑證。在啟用 `backupHandoffProtocol: 1` 時，計畫也會記錄轉換過程中可能取消的確切本機擁有備份嘗試。準備階段與 `--check` 只會檢視這些作業。還原作業、結果不明的作業以及未確認本機擁有權的作業仍會作為阻斷項目。

套用階段會將審查過的參照傳遞給一般的後端交接流程。在準備之前，以及在汰除舊監管程式前針對凍結檢查點再次驗證時，轉換流程都會重新驗證所選的後端成品與接管合約。已經完成的備份嘗試只會被觀察而不會重播；新增或變更的作用中嘗試則需要建立新計畫。在排空已核准的備份後，後端會取得其嚴格檢查點並記錄啟用意圖。直到此時，Omnitron 才會停止監管程式的原生作業系統工作、替換其單元與私密組態，並啟動新的監管程式。現有的後端發行版本會以全新的控制器紀元還原。擁有者與應用程式程序仍保留在各自的獨立工作中。在後端控制權恢復期間，CLI 與 Console 請求會暫停。

如果準備回覆遺失，計畫會維持在 `preparing` 狀態，並保留一個持久化的 SHA-256 `prepareBinding`，用以鎖定計畫 ID、執行時期雜湊值、PID、選擇修訂版、控制器授權與組態摘要（於中止時清除）。繼續執行同一份計畫時，必須觀察到其原始控制器票證與相符的繫結；系統絕不會重複執行未收到確認的準備作業，也不會因缺少回覆而推斷成功。

在計畫等待審查期間，工作集區可能會回收工作程序。如果在汰除前唯讀檢查因清冊變更而拒絕繼續，請準備一份新計畫並審查其新的 PID 與清冊證據，同時保留舊的回執。若變更發生在轉換開始之後，則需要檢視其原始階段與檢查點。

計畫是可恢復執行的：協調器中斷後，只要執行相同的 `apply` 指令即可。它會拒絕已變更的單元、不同的擁有者、已變更的應用程式清冊或衝突的啟用作業。已完成的計畫會傳回其原始回執，而不會啟動另一個程序；請使用 `omnitron backend status` 查看目前狀態。若要返回先前的監管程式版本，請為其保留的封裝執行時期準備一份新計畫。此過程不會執行資料庫遷移，且後端候選版本相容性檢查仍然有效。

監管程式替換支援使用者層級的 launchd／systemd 服務，以及具有已載入且可獨立停止單元的 root 擁有 Linux 系統服務。針對系統範圍，準備階段會檢查已安裝的單元、其執行檔、停止傳播設定、掛勾以及 drop-in 覆寫檔。套用階段會重新檢查這些屬性，並保留單元的帳號、環境變數與工作目錄。對於早於隔離式機群交接機制的安裝環境，請準備並審查獨立的監管程式計畫。更新執行擁有者的執行時期仍然需要應用程式維護時段。

在 Linux 上，完整的監管程式 cgroup 必須僅包含所記錄的監管程式與後端程序，且不得有任何尚存子程序。拒絕訊息會將相對群組與預期／觀察到的 PID，與凍結或不明確的群組狀態分開回報。健康檢查可能會短暫在根群組中啟動另一個程序。在準備期間以及 `applySupervisorTransition` 的排空後停止邊界檢查時，當兩個原始程序都存在的情況下，Omnitron 在兩次完整檢查之間最多可等待 1.5 秒（透過帶有 `revalidate` 回呼的 `observeServiceFence`）。它會在該短暫子程序結束後、停止監管程式單元之前，驗證相同的程序生命週期並重新驗證擁有者清冊、開機紀錄、轉換計畫、選擇與啟用狀態（絕不會重複執行準備、啟用或汰除步驟）。如果拒絕狀況持續存在，請檢查回報的 PID。缺少程序、存在尚存子程序或群組狀態不明確皆會導致檢查失敗。審查與套用階段都會立即檢查目前範圍，包含停止單元前的檢查。

核心將 `cgroup.procs` 定義為無序的程序集合，且在讀取期間可能會重複出現同一個 PID。讀取器會將排序與重複項目正規化，同時仍嚴格拒絕額外或遺漏的程序。程序生命週期、執行檔身分與 cgroup 成員資格會各自獨立檢查兩次；正規化並不會免除這些檢查。請參閱 [Linux cgroup v2 介面](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files)。

復原檢查點監視器會在 250 毫秒後對忙碌中的快照重試一次。這可避免在共用的五秒週期之相同相位上重複取樣到短暫的指標排空過程。忙碌中的擁有者絕不會通過驗證：控制器世代、執行中作業與擁有權修訂版仍必須一致。持續忙碌的狀態會維持為 `pending`，且停止監視器會取消已排程的重試。

## 擁有者關機邊界 {#owner-shutdown-boundaries}

擁有者更新是與後端交接分開的維護作業。在卸載或替換原生服務之前，請透過私密擁有者控制服務排空應用程式、驗證其 PID 已結束、請求正常關閉擁有者，並等待其持久化的乾淨回執。發生逾時即代表轉換失敗；請勿啟動第二個擁有者或繼續進行下一台主機的作業。

新的 systemd 擁有者單元會使用 `SendSIGKILL=no`，同時保留其 cgroup 與 `Restart=no`。停止逾時會將未解決的程序留待明確的復原程序處理；這並不授權強制終止程序。既有已安裝的單元會保留其舊設定，直到經過審查的單元更新為止。launchd 則維持其有限的作業系統逾時時間：請在卸載其工作之前完成私密的正常關機，而非設定無限長的系統關機逾時。

擁有者會記錄關機階段（`watchers`、`applications`、`processes`、`state`、`logs`、`rpc`、`storage`、`complete`）。應用程式停止錯誤不會跳過最終的程序管理員終止嘗試。任何失敗的應用程式停止、管理員排空、終止或持久化步驟都會阻止產生乾淨回執；重複呼叫關機仍會保留該失敗結果。原生 PID 生命週期與空的程序群組仍須獨立驗證。公開應用程式的 `stopAll` 會讓管理員保持可用狀態；唯有擁有者／生命週期才會執行其終端關機。請保留非乾淨回執與原生系統日誌。復原需要針對已記錄的擁有者生命週期、已停止的應用程式清冊與空的作業系統程序群組提供證明；單純修改回執絕不能作為證明。在記錄明確的協調結果時，請保留該證據與原始回執。

明確的當機協調支援 macOS 上的 launchd 與 Linux 上的 systemd 系統服務。CLI 會在另行核准的排空作業之前封存原生觀察結果，並在核發一次性確認之前再次進行驗證。準備階段要求所有已記錄的先前擁有者身分都必須證明已消失，且不存在運作中的擁有者 socket。存活的後端／監管程式及其 socket 會保留在封存清冊中；它們不會妨礙準備可審查的計畫。但在核發確認之前，它們必須連同所有已記錄的應用程式程序與 socket 一併停止。準備階段絕不會授權排空或啟動新的擁有者。接替的擁有者會在繼承描述子的核心鎖定（macOS 上為 `lockf`，Linux 上為 `flock`）保護下檢查相同的證據。輔助程序結束時仍由 Node 持有該鎖定；程序終止時系統會釋放該鎖定，無需刪除過時的鎖定檔案。原始的非乾淨回執會保持完好，且持久化的核銷紀錄可防止在確認發布中斷時發生重播。

macOS 證據會繫結 launchd 網域與開機工作階段 UUID、PID 建立身分、觀察到的子程序、保留的程序群組以及執行目錄的 Unix socket，其中也包含非 Node 工作程序。主機與程序生命週期防護柵欄共用穩定的 `kern.bootsessionuuid`；舊版 `kern.boottime` 文字的變更絕不能作為重新開機的證據。舊版的髒回執會被保留，且只能透過明確的封存協調才能繫結到目前的 UUID。舊版的乾淨關機回執對一般啟動仍然有效；日誌組裝則會保留無法比較的運作中舊版寫入端。程序建立時間會透過單一共用身分合約以 UTC 收集，供日誌復原、原生擁有者證據與部署協調使用。只要其 PID 仍存活，舊版的本地時間身分就會維持在不明確狀態；變更觀察者的時區無法證明程序已終止或解除更新防護柵欄。新的 macOS 復原計畫使用協定 2，因此較早期的復原工具會拒絕這些計畫，而不會誤解 UTC 身分。針對這類計畫，請使用目前的復原工具與擁有者；舊版擁有者則需要另行審查的相容復原程序。部署日誌會在標準生命週期欄位旁保留一個空的舊版建立欄位，讓較舊的後端在回復期間保守地保留運作中的寫入端。與 Linux cgroups 不同，程序群組無法揭露在觀察前即已脫離並重新指定父程序的未記錄程序。請提供完整的已記錄程序群組並獨立稽核排空作業；不完整的原生觀察結果會導致拒絕復原。復原程序絕不會向程序發送訊號或接管其控制代碼。請參閱 [CLI 復原程序](./cli.md#recover-after-an-execution-owner-crash)。

## 變更擁有者日誌路由 {#changing-owner-log-routing}

由目前 Omnitron 產生的 launchd 單元會同時保留結構化 stdout 與 stderr；systemd 則使用原生系統日誌。路徑與保留邊界請參閱 [擁有者與監管程式日誌](./observability.md#owner-and-supervisor-journals)。先前產生的 launchd 單元可能仍包含 `StandardOutPath=/dev/null`。

針對僅限日誌記錄的修正，請保留完全相同的擁有者執行時期、Node 執行檔、引數、環境變數與重新啟動原則。備份已安裝的單元，並僅變更其 stdout 目的地。在卸載工作之前請先準備好回復方案：僅修改磁碟上的 plist 並不會修復運作中擁有者的 stdout。請正常停止後端與擁有者、驗證擁有者的乾淨關機回執、重新載入修正後的工作，然後還原後端與確切的應用程式清冊。確認新的 JSON 紀錄與 stderr 都有寫入目的地。如果啟動或應用程式健康檢查失敗，請正常停止候選工作，並使用相同的鎖定執行時期重新載入已儲存的單元。請保留資料庫與實驗資料；切勿以過時的資料庫快照覆蓋新的寫入資料。不確定的擁有者關機狀態需要進行協調，而非自動啟動第二個擁有者。

## 長生命週期 RPC 用戶端 {#long-lived-rpc-clients}

後端在私有 Socket 中斷後，也會重新連線至常駐執行擁有者（execution owner）。每次連線都會重新檢查 Socket 擁有權與權限，並在傳送保留的事件游標、確認訊息或變更操作之前驗證擁有者身分。系統絕不會自動接管不同的擁有者。觀測輪詢（observation polling）使用獨立的傳輸通道，並設有 4 秒的請求期限；緩慢的監控請求不會累積被放棄的輪詢，也不會中斷長時間執行的應用程式操作。確認失敗所引發的診斷訊息與觀測失敗分開記錄，兩者皆會在對應的操作成功後解除。

並行執行的觀測請求會共用同一個待處理操作。啟用重播時會等待該操作完成（包含持久化與確認），而不會因為定期輪詢已在執行而提前返回。寫入或確認失敗仍會在擁有者日誌（journal）中留下紀錄並引發傳遞診斷訊息；單純完成觀測並不能證明已完成持久傳遞。

`createDaemonClient()` 所回傳的用戶端以及叢集（fleet）TCP 用戶端，會在後端斷線後的下一次呼叫時自動重新連線。透過 `client.service(name)` 取得的服務控制代碼仍可繼續使用：每次呼叫都會針對目前的連線解析該服務。Netron 依然負責服務探索、序列化、遠端屬性以及串流傳輸。

對同一個實例重複或並行呼叫 `Netron.connect(address)`，會共用該實例上的單一持續對等端（persistent peer）。明確的替換操作會取消過時的已排程重連。若需要獨立的主體（principal）或各自擁有權限的連線，則必須使用具備唯一 ID 的獨立 Netron 實例。

二進位傳輸交握（handshake）具有有限的生命週期。斷線會立即拒絕尚未完成的連線；停止 Netron 會取消待處理的交握與重連計時器。來自先前連線的延遲斷線事件，無法移除具有相同身分的替換對等端。

當連線失敗時，已送出的呼叫會立即以 `TransportLostError` 拒絕，並包含其 `pendingPacketId`。這代表結果未知，而非請求逾時。**這類呼叫絕不會自動重播：**沒有收到回應並不代表變更操作尚未提交（commit）。在決定是否重新分派之前，請先檢查操作 ID 或目前狀態。舊連線所擁有的即時串流與參考（reference）必須由其取用端（consumer）重新開啟。

在有序交接（orderly handoff）期間，新請求與任務會收到明確的 `SHUTTING_DOWN` 拒絕回應，同時讓已接納的工作排空（drain）。強制斷線仍可能導致無法取得回覆。持久化的日誌與指標（metric）傳遞採用獨立協定：日誌／寄件匣（journal/outbox）會保留原始 ID 直到資料庫提交確認為止，因此遺失的確認訊息可以安全地重播。請參閱[擷取、持久化與重播](./observability.md#capture-persistence-and-replay)。一般 RPC 呼叫、即時串流與任意事件處理常式不會因傳輸重連而自動獲得持久傳遞保證。

在依賴後端替換功能之前，請先將長生命週期的取用端更新為此用戶端。更新後端無法替換已載入至另一個處理程序中的用戶端程式碼；仍保留原始服務 Proxy 的舊版取用端，需要搭配更新後的相依套件進行獨立的受控重啟。請獨立於後端之外鎖定該相依套件版本，特別是針對已註冊執行時期完整性檢查的應用程式。

## 短生命週期 Socket 探測 {#short-lived-socket-probes}

Titan PM 在考慮移除舊的 Unix Socket 檔案前，會先進行檢查。進行中的連線會保持開啟，直到收到第一個伺服器問候訊息（greeting）、EOF 或達到 250 毫秒的上限期限；唯有在舊的、無主路徑上收到明確的 `ECONNREFUSED` 時，才允許移除。這可避免在後端啟動期間，在保留的應用程式送出問候訊息前就過早關閉連線。

Netron 也會在連線關閉時取消尚未送出的問候訊息，並觀察寫入結果。預期中的交握前關閉會記錄為除錯事件；開啟中連線上的寫入失敗則會記錄為錯誤，並附帶 `connectionId`、傳輸類型與 `phase: handshake`。切勿抑制所有的傳輸寫入錯誤：失敗的應用程式 RPC 需要進行專屬的傳遞狀態評估。

## 中斷的操作 {#interrupted-operation}

在採取行動之前，請先檢查原始指令的錯誤訊息以及私有執行目錄。切勿列印或公開檢查點（checkpoint）內容：其中包含解析後的設定與環境變數。

| 狀態 | 處置方式 |
| --- | --- |
| 當公開 RPC 停機時需要唯讀狀態 | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` 會在不變更狀態的情況下，回報階段、`previousAdoptionChecked` 與 `preparationOutcome`（`original-prepared`、`source-active`、`replacement-prepared` 或 `unconfirmed`） |
| 已準備完成，且原始後端尚未退場 | 執行 `omnitron backend abort /absolute/private/handoff-ID.json` 使其恢復運作 |
| 後端已退場或候選者失敗；目前無存活的後端 | 執行 `omnitron backend recover /absolute/private/handoff-ID.json` 以新的紀元（epoch）還原先前的成品（artifact） |
| 接任者已就緒，但選擇發佈程序中斷 | `backend recover` 會驗證其成品、擁有者、紀元與清單，接著確認該現有處理程序 |
| 還原的來源發佈 `ready` 並退出後，受管理的 macOS 使用者端處於 `prepared` 保留狀態 | 先執行 `omnitron --json backend recover --certified-source --check`，再執行 `--review <sha256>` 以封存未確認的保留狀態並授權相同版本繼續執行 |
| 後端標記屬於無關的存活處理程序或原本的活躍後端 | 復原程序會拒絕接管；請檢查該程序或中止尚未退場的準備作業 |
| 擁有者已終止、清單已變更或檢查點已過期 | 拒絕自動復原；請先協調並核對實際的應用程式狀態，再規劃維護作業 |
| 日誌提交狀態不確定 | 復原程序會在準備下一個紀元之前讀取持久授權（durable grant） |

復原檢查點描述的是某次特定的替換作業，而非持續更新的專案狀態備份。在發生無關的設定或應用程式變更後，絕不可重播這些檢查點。

對於受管理的 macOS 使用者安裝環境，若先前後端已退出而擁有者仍處於 `prepared` 狀態，則已準備來源復原（prepared-source recovery）需要一個宣告 `preparedSourceRecoveryProtocol: 1` 的替換守護進程（guardian）。守護進程替換會在 `bootout` 與 `bootstrap` 之間同時驗證已退出的 PID 與已卸載的 launchd 監管狀態，並在執行 `bootstrap` 之前記錄 `started`，以確保恢復中斷的步驟時絕不會重複發出 `bootout` 或 `bootstrap` 呼叫。在持久保留狀態下，守護進程只會取消確切的原始未提交票證（ticket），並使用其持久化的 `controllerId` 請求一張替換票證，而非重試遺失的確認訊息。

在 `preparedSource` 交接上驗證已復原的基礎設施時，唯有在完全相同的容器 ID、`startedAt`、執行中／健康狀態以及嚴格遞增的時間戳記條件下，較晚通過的 Docker 健康探測（`exitCode: 0`）才能取代凍結逾時的探測（`exitCode: -1`）。`omnitron backend installation --recovery` 會將環境檢查與寫入者檢查分開，並回報確切的 `stateMismatch` 類別（`readiness`、`probe-identity`、`probe-time`、`state` 或 `missing`）。在 `--certified-source` 接續執行期間，唯有在應用程式成員資格、世代（generation）、監看（watch）與工作執行緒（worker）數量皆相符，且原生基礎設施接管（adoption）重新驗證通過時，才允許進行工作集區輪替（worker pool rotation）。

## 診斷與存取 {#diagnostics-and-access}

`omnitron status --json` 包含 `execution`；`omnitron backend status --json` 會回報擁有者 PID／身分、控制器紀元、階段、觀測經過時間與阻礙項目。若缺少擁有者連線，應用程式狀態將視為未知。後端不會僅因控制通道失敗就推斷應用程式已停止。`execution.connection` 會回報 `connected`、`unavailable` 或 `owner-changed`、最後一次成功觀測的時間戳記以及具體錯誤訊息。超過五秒的觀測即使在失敗請求返回前也會被視為不可用。若無法讀取應用程式清單，`omnitron backend status` 會使用獨立的控制狀態端點。Console 的「設定 → 一般（Settings → General）」會顯示相同的連線資訊與獨立監管守護進程 PID；其狀態列會將保留的應用程式計數標記為過時，並獨立檢查後端的可連線性。

當擁有者與後端皆包含 `df0cf685` 時，常規狀態輪詢與交接檢查會交換處理程序身分、健康狀態與事件游標。請求應用程式的近期輸出時，會依需求讀取其尾端內容。在滾動升級期間，較舊的對等端會繼續使用完整清單。一般的 `omnitron logs` 指令仍會讀取已擷取的紀錄，包含保留的歷史紀錄。

擁有者的有限即時觀測緩衝區可保留 10,000 筆事件，但它並非持久化的日誌封存庫。更新後的擁有者／後端配對會在私有的 SQLite 日誌中擷取完整的應用程式紀錄，並僅在資料庫提交與檔案投影完成後才確認確切的 ID 與內容。`capture: legacy-owner` 代表較舊的揮發性路徑，其即時日誌訊息可能會被截斷至 4,096 個字元；僅更新後端無法修復此限制。未確認的即時觀測可能會在替換後重播，而緩衝區溢位仍會作為可見的診斷訊息顯示。請使用[資料寫入狀態](./observability.md#interpreting-diagnostics)與複寫收據，獨立於即時緩衝區之外來評估持久傳遞狀態。

人類檢視者（viewer）、操作員（operator）與管理員（administrator）角色，加上明確的網格觀察者（mesh observer）身分，皆可讀取後端狀態。啟用成品則需要本機管理員 Unix Socket。HTTP 管理員無法取得該私有控制位址。Netron 會針對呼叫者的身分強制執行方法原則（method policy）。本機 CLI 使用 Unix Socket 上經作業系統授權的管理員身分。Console 則在 HTTP 與 WebSocket 上使用已登入的帳號。唯有透過本機管理介面才會接受可執行成品路徑。

本機應用程式拓撲會保留在擁有者中。公開的後端傳輸會在更新期間重新連線。直接透過守護進程先前 Netron 傳輸連線至公開應用程式服務的外部取用端，不會自動轉發至擁有者；請在啟用常駐執行前先驗證這些整合連線。

`OMNITRON_HOME=/absolute/instance` 可為測試或獨立設定的實例指定隔離的守護進程狀態目錄。Console 容器具有實例專屬的名稱與擁有權標籤；預設實例仍保留 `omnitron-nginx`。舊版容器必須先透過其設定掛載證明擁有權，才能被替換或停止。關閉未啟用 Console 的實例時，絕不會移除 Console 容器。應用程式路徑與堆疊基礎設施不會被重新對應；因此仍需各自設定獨立的接聽器（listener）與基礎設施組態。切勿透過變更 Shell 的 `HOME` 來隔離守護進程。

## 升級受管理後端機群 {#upgrade-a-fleet-of-managed-backends}

獨立控制器可將 Omnitron 後端發佈並啟用至最多 128 台已註冊且具備獨立 systemd 監督的遠端 Linux 伺服器。所有目標都必須具備已釘選的 SSH 主機金鑰、健康的執行擁有者，以及宣告 `kernelHandoff@1` 的守護者（guardian）。控制器會依請求的順序更新伺服器，並在聯絡下一台伺服器進行啟用前驗證每次交接。應用程式程序會繼續留在其現有的擁有者之下。

機群規劃會在每個節點上執行候選版本的一般 `backend upgrade --check`。因此，CLI、Console 與本機升級會使用相同的擁有者合約、已驗證的資料庫範圍以及遷移相容性規則。獨立工作節點會檢查其 SQLite 登錄檔；控制器或已納管工作節點還會檢查 PostgreSQL 登錄檔。相容的總和檢查碼中繼資料需要能夠進行驗證的守護者。實際的結構變更仍需要獨立的資料庫轉換；機群不會套用遷移，也不會繞過守護者的拒絕。套用經過審核的計畫時，監督器會重新驗證候選版本與線上身分。

針對較舊版本的守護者，請在維護視窗之前先於原生 Linux 上完成轉換資格驗證。在隔離的原生主機上執行儲存庫測試治具（fixture），或使用 **Qualify a managed backend handoff** 工作流程，並提供完整的現行服務與候選版本提交雜湊及確切的目標 Node 版本。從已驗證的本機原始碼進行資格驗證時，不需要發佈至 GitHub 與 npm。結果必須明確指出受測的準確產物與執行時期角色；僅在容器中執行的測試無法驗證原生服務監督的資格。該測試會啟動應用程式、替換守護者、驗證擁有者身分，並演練後端更新與回滾，同時檢查應用程式請求與日誌。
完整的原生情境會先升級守護者，接著驗證在該守護者下的後端替換與回滾、當機復原，以及協調器中斷時的守護者回滾。獨立的 `--backend-only` 情境則會刻意保留原始守護者，並僅針對該較窄範圍的操作進行資格驗證。

相同的原生測試治具也可透過 `--owner-roundtrip` 驗證執行擁有者替換的資格。它會驗證經過審核的資源佔用範圍僅包含其專屬計數器應用程式且沒有所屬容器，接著使用一般與摘要綁定的堆疊停止操作。相同的操作適用於保留的舊後端與候選版本；此測試治具不會驗證獨立的基礎設施保留擴充功能。它會確認舊擁有者已乾淨關閉、透過公開 CLI 選取候選版本，並重新啟動專屬的測試作業系統服務。在明確啟動之前，堆疊必須保持停止狀態。測試治具會重複此順序進行回滾、精確比對現有的遷移日誌，並檢查所有記錄的測試程序都已結束。在兩次擁有者變更期間，會將產生器日誌與持久化的 SQLite 日誌資料列進行比對：時間戳記與多行文字必須完全一致，不得有遺失或重複。每個專屬 Linux 擁有者／守護者服務（包含其子程序）皆限制在 2 GiB 記憶體、單一 CPU 與 128 個工作數量內。
此情境在實際安裝中需要暫停應用程式；成功的後端交接並不能代表擁有者替換已具備資格。

執行擁有者、守護者與現行服務後端可以使用三個不同的執行時期。請獨立觀察每個角色，並使用 `--initial-guardian` 與 `--initial-backend` 驗證該確切組合的資格；若省略，兩者預設皆為擁有者產物。回滾會還原每一個原始角色。例如，從儲存庫根目錄執行：

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

若要透過相同的擁有者替換流程演練開發堆疊與已釘選的應用程式發行版本，請在指令中加入 `--application-sdk <installed-package>` 與 `--application-sdk-commit <full-sha>`。請從經過審核的應用程式發行版本取得該 SHA。在建立服務之前，測試治具會驗證已安裝的套件名稱、乾淨建置標記以及提交雜湊。結果會將應用程式框架提交雜湊與執行擁有者的提交雜湊及產物雜湊值一併記錄。這支援獨立於控制器之外發行的應用程式 SDK。

請使用針對該主機與其確切 Node 版本建置的封裝式一次性產物。測試治具會使用專屬的應用程式資料與獨特的 launchd/systemd 工作。Linux 需要具備建立其隔離系統服務的權限。原生 GitHub 資格驗證包含使用所選前一版本與候選版本進行的擁有者替換與回滾；獨立設定版本的現行服務擁有者，仍需在啟用前檢查其確切的角色組合。

對於需要 MASTER 控制器的專案，請搭配 `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json` 使用相同的測試治具。這是獨立於 `--owner-roundtrip` 與 `--backend-only` 之外的模式。該 JSON 檔案必須由執行者擁有、為一般檔案、權限為 0600，且包含明確的 `port` 與 `httpPort` 值。請準備一個獨立的迴路（loopback）PostgreSQL 資料庫，並將其 URL 作為 `OMNITRON_DATABASE_URL` 傳入。該情境會匯出 `managedMasterScenario(context)`，使用 `context.createClient()` 存取公開服務，透過 `context.track(...)` 註冊其子程序 PID，並且僅在所有斷言通過後回傳 `{ success: true }`。共用測試治具負責原生擁有者／守護者的生命週期與清理作業；該情境不得啟動另一個匿名守護程序或重複執行遷移。外部資料庫／儲存體測試治具仍由呼叫端自行負責。明確設定的 Unix `DOCKER_HOST` 會轉發至原生執行時期，同時清除相互衝突的 Docker context/TLS 選取器。

測試治具的作業系統單元檔案會以獨佔方式建立，並依身分、內容與權限進行追蹤。經過檢查的守護者計畫僅授權其確切的替換作業；清理程序會拒絕遭到調包的檔案。即使設定或轉換過程中斷，這也能保護無關的服務。這些屬於隔離的資格驗證工具，而非替代性的正式環境啟用路徑。

失敗的可用性探測會記錄其轉換階段、各自獨立的 HTTP 與擁有者 RPC 結果及耗時、回傳的程序身分，以及觀察器的事件迴圈延遲。請檢查執行輸出中的 `availability-probe-failed` 以及保留的測試治具目錄中的 `probe-failures.jsonl`。應用程式也會回報測試治具預期日誌證據的寫入緩慢情況。即使後續階段失敗，`availability-final` 與保留的 `availability-summary.json` 仍會保存探測計數。中斷的協調器會將其 stdout、stderr 與終端錯誤保留在 `coordinator-result.json` 中；其 180 秒的檢查點預算包含完整的產物驗證。子程序失敗會立即回報，而不會作為就緒狀態重試。HTTP 與 RPC 探測的期限維持不變。即使生命週期轉換成功，可用性失敗仍會拒絕資格驗證；完整的日誌保留則屬於另一項獨立檢查。
請使用[守護者轉換程序](#updating-the-guardian)進行一次性安裝。機群交接僅在守護者支援該協定後才會開始。第一個管理執行時期必須透過獨立驗證資格的原生路徑來安裝，而不是要求較舊版本的守護者執行不支援的機群交接。

### 將批次發佈至控制器 {#publish-the-batch-to-the-controller}

針對機群中每一種不同的 Linux 架構與確切的 Node 版本，建置並驗證同一個乾淨的 Git commit。在控制器的守護程序帳號下匯入已封裝的目錄。發佈管線可以為每個變體執行一次此步驟。多部伺服器可重複使用同一個建置。

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

私有目錄會記錄來源 commit、目標平台與 Node 版本、執行時期 SHA-256、壓縮封存檔 SHA-256 以及位元組數。重複匯入相同的建置是安全的。若同一個 commit 與目標出現不同的執行時期，則必須先解決建置差異。發佈器無需執行其中包含的 Node 二進位檔，即可接納跨架構建置。只有本機發佈器才能提供檔案系統路徑。

接收節點會在解壓縮前驗證封存檔項目，並在驗證已封裝的執行時期雜湊值之前還原每個已驗證一般檔案的權限。即使服務使用 `umask 077`，可執行位元仍會保持不變；接收端不會變更整個程序的遮罩。特殊模式位元、群組／其他使用者可寫入項目、指向已驗證封存結構之外的連結，以及擁有權變更皆會遭到拒絕。發佈既不會變更已選取的執行時期，也不會啟動後端。

### 發佈、審核與啟用 {#distribute-review-and-activate}

若要先進行金絲雀部署再推進至正式環境，請替換為實際的 40 字元 commit 與已註冊的節點名稱。若未指定節點引數，控制器會依名稱順序選取所有已註冊的遠端節點。本機控制器有其獨立的交接程序。

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

對於排定維護時窗內的已驗證批次，可透過單一指令同時請求發佈、驗證與啟用。

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

使用 `--stage` 時，控制器會將每個運作中的執行時期配對至確切的目錄變體，透過已註冊的 SSH 連線傳輸，並要求接收端的安裝環境進行驗證與儲存。暫存會保留目前啟用的選取項目。若省略 `--stage`，則會檢查已透過 `omnitron backend install <runtime>` 安裝的建置。只要有任何一個目標遭到封鎖，整個計畫便無法啟用。成功的計畫會記錄確切的回滾構件、候選版本、目前選取修訂版（`preflightSelectionRevision`，由 `fleet rollout status` 輸出並顯示於 Console 的 **擁有者與回滾詳細資訊** 中）、後端 PID、擁有者以及應用程式清冊。
它也會繫結生效的組態摘要，以及確切的備份作業 ID 與修訂版。CLI 與 Console 會在套用前顯示這些取消權限；已完成的備份封存檔會予以保留。如果尚未嘗試的 schema-5 Linux 系統轉換已透過直接安裝獨立完成，請使用 `fleet rollout system-transition observe-external <inboxId> --review <sha256>` 進行協調，並使用 `pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>` 淘汰過時的 `pending: 'prepare'` 日誌項目。

在 Console 中，開啟 **節點 → 受管後端更新 → 規劃更新**。選擇目錄 commit 並依金絲雀順序選取伺服器，或明確選擇 **所有已註冊的遠端節點**。空選取不會授權整個機群。如果需要發佈，請啟用 **從控制器目錄暫存**。審核每部伺服器的結果，然後選擇 **套用已審核的計畫**。節點 URL 的 `?rollout=<plan-id>` 與 `fleet rollout status <plan-id>` 指向同一個持久化的作業。CLI 與 Console 會顯示整體批次狀態與每個目標的結果。若準備作業遭到封鎖，請在 Console 中檢查受影響的目標，或在 `omnitron --json fleet rollout status <plan-id>` 中查看其 `data.targets[].reason`。該原因會說明失敗的檢查項目。例如，若守護程序回報有作業正在進行中，請先檢查該作業，再準備新的計畫。原始收據仍可透過其 ID 查詢。

進階工作區原始碼套件面板回報的是另一項舊版作業。
在每次成功交接後，控制器會檢查應用程式就緒狀態與擁有者身分，然後繼續處理下一部伺服器。若您的驗收程序還要求複寫水位線推進、公開交易成功或操作員檢視結果，請為金絲雀使用單獨的計畫。先完成該項檢查，再為其餘伺服器提交第二個計畫。管理工作階段可以準備、啟動與協調推出作業。讀取權限可讓操作員與檢視者追蹤進度。每項伺服器作業都會重新檢查發起管理員的權限。

健康的集區輪替可能會在驗證完成後變更 PID 或清冊摘要。若尚未開始派送，請建立新計畫並審核其新的識別資訊。保留原始收據以供稽核。因資訊過時而遭拒絕，並不能作為啟用已發生或回滾已執行的證據。派送開始後，請檢查原始 ID。追蹤仍在執行中的作業，並在建立其他計畫之前協調不確定的結果。

自動復原會遵循繼任者已驗證的控制器授權，並保留已審核的組態。其取消清單為空：回滾無法取消在原始審核之後才啟動的備份。必須先等待新的進行中嘗試完成，回滾才能進行排空。沒有已審核備份准許的歷史計畫仍可讀取，但無法啟用；請針對目前的協定準備新的計畫。

### 退回已接受的節點 {#reverse-an-accepted-node}

使用新的計畫 ID 來退回已成功接受且健康的目標。請僅指定一個節點，並使用其先前的完整來源 commit。由於其保留的執行時期已經安裝，因此請省略 `--stage`。

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

在套用前檢查 JSON。確認只有一個就緒目標，且擁有者身分與 PID 未變更。其 `previous` 必須符合已接受的執行時期。其 `candidate` 必須符合正向收據中為該節點儲存的完整 SHA-256。JSON 會公開完整的雜湊值。

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

如果就緒狀態已降級，請停止後續更新並檢查選取項目、擁有者與清冊。請先協調不確定的收據。協調作業僅會觀察結果而不會將其退回。若退回計畫遭到拒絕，則需要另外經過審核的隔離復原程序。

### 追蹤批次或復原中斷的交接 {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

規劃作業會在驗證繼續進行的同時回傳一個 ID。搭配 `--apply` 時，CLI 會等待驗證完成後再提交已審核的識別資訊。自動化情境請使用 `--json`，而當呼叫端需要冪等規劃時，請使用 `--request-id <uuid>`。同一個 ID 會繫結所請求的 commit、節點選取與暫存選項。在提交後關閉用戶端，已接受的工作仍會保留在控制器上執行。

當啟用失敗時，控制器會停止派送後續節點並記錄觀察到的結果。在派送前遭拒絕會讓既有版本維持運作。標記為 `failed` 的目標可能代表原始執行時期、PID 與選取修訂版均未變更。標記為 `rolled-back` 的目標則需要具備曾啟用過且隨後返回已釘選之先前執行時期的證據。僅僅看到先前的構件並不足以證明已發生回滾。

當守護程序仍能驗證擁有權時，就緒檢查失敗的已確認候選版本可以交還。先前成功的節點會保留其已接受的版本。因此，整個批次狀態可能為 `failed`，同時較早的目標為 `succeeded`，而較晚的目標則從未被派送。CLI 與 Console 會保留這些逐目標的結果，包括在無法進行後續讀取時具權威性的協調結果。

派送後出現 `uncertain` 收據將會封鎖新的推出作業，直到協調程序檢查即時證據為止。協調程序只會觀察節點，而不會重播交接流程或修復不健康的應用程式。若無法證明身分，作業狀態將維持不確定。在審核終端結果後，請為其餘節點建立新的計畫。

透過選舉產生領導者的多控制器叢集需要跨領導者的接收端隔離；在此組態下，此工作流程會拒絕派送。升級執行擁有者、變更 Node 版本或套用結構描述變更，皆各自需要獨立驗證的轉換程序。本機 Console 容器會遵循其控制器的發佈程序。

### 服務單元檔案保留 {#service-unit-file-preservation}

Systemd 復原作業會保留已審核服務檔案的擁有者與權限位元，即使在嚴格的程序 umask 下亦同。它會寫入一個獨佔的暫存一般檔案、將其刷新、重新檢查原始身分與內容，然後以不可分割的方式取代該檔案並刷新其目錄。若任一路徑為符號連結或發生並行變更，系統會拒絕取代，而不會跟隨該連結。
