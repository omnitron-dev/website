---
id: "zh-tw/omnitron/backend-handoff"
slug: "/zh-tw/docs/omnitron/backend-handoff"
title: "後端替換"
description: "在常駐擁有者保留應用程式程序的同時替換控制平面。"
locale: "zh-tw"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "d50761b98fb312c1"
---

# 後端替換 {#backend-replacement}

常駐執行（Resident execution）將後端與擁有應用程式的程序分離。`omnitron backend upgrade` 會在常駐擁有者保留應用程式 PID、集區（pools）、本機拓撲路由、監看程式（watchers）與磁碟日誌擷取的情況下替換後端。替換期間 CLI 與 Console 請求會暫停，並在之後重新連線；這並非不中斷的控制平面可用性。

常駐執行在 POSIX 上為選擇性啟用（opt-in）。它支援非受管操作，也支援將執行擁有者與後端守護程式（guardian）設為獨立的作業系統服務。舊有的單一服務配置會被拒絕：分離子程序並不能建立獨立的服務所有權。替換擁有者或其 Node 執行時期仍然需要應用程式維護時段。

如需擁有者、守護程式、節點拓撲與 Console 術語的視覺化介紹，請先參閱[架構指南](./architecture.md)。

## 選擇更新機制 {#choose-the-update-mechanism}

| 用途 | 進入點 | 邊界 |
| --- | --- | --- |
| 更新本機監管、Console 與已記錄的堆疊 | `runtime update prepare` / `apply` | 審查完整的本機計畫，並可能重新啟動其中列出的應用程式；請參閱[本機執行時期更新](./cli.md#local-runtime-updates)。 |
| 替換本機常駐後端 | 透過其本機監管程式執行 `backend upgrade <sealed-dist>` | 保留擁有者與應用程式程序。Fleet 無法更新發起該操作的控制器。 |
| 替換遠端受管後端 | `fleet rollout` 或 Console 中的 **Nodes → Managed backend updates** | 使用封裝建置（sealed builds），並在 CLI 與 Console 之間共用一份持久性收據（receipt）。 |
| 引導啟動較舊的獨立守護程式 | 原生 `backend guardian prepare` 與經審查的 `apply` | 在使用 `kernelHandoff@1` 之前執行的獨立、經資格驗證之維護時段。會保留選定的後端與擁有者。 |
| 替換耦合主機的工作區套件（workspace bundle） | `fleet upgrade` 或 Console 中的 **Advanced · workspace source bundle upgrades** | 使用舊有主機／應用程式契約，並可能重新啟動應用程式。獨立受監管的主機必須使用受管後端路徑。 |

從耦合守護程序（coupled daemon）首次轉換至獨立擁有者時，仍需要應用程式維護時段。無論是 Fleet 計畫或守護程式更新，都不會將應用程式所有權轉移至新的擁有者程序。

對於本機執行時期更新，`prepare` 所記錄的每個應用程式健康狀態，在 `apply` 與最終驗收期間都會作為驗收下限。若重新檢查時健康狀態惡化，系統會在准入或變更程序之前拒絕更新，並保持已審查的計畫不變。單純的健康狀態改善不會改變審查摘要（review digest）。世代（generation）、組態、執行時期角色與基礎架構檢查仍會執行；背景工作程序輪替（worker rotation）仍可能使已審查的世代或清冊（inventory）失效。

最終驗收會在單一觀察期限內涵蓋所有角色、應用程式就緒狀態、原始碼監看、保留的啟動項目、Console 與原生基礎架構。暫時性的啟動就緒狀態不同於所有權衝突與未知結果。逾時或遺失的觀察會保留未確認的收據；請使用 `runtime update reconcile <digest>` 來驗收已完整觀察到的提供服務候選實例，而無需再次重新啟動。有關復原決策與指令，請參閱[本機執行時期更新](./cli.md#local-runtime-updates)。

原生服務安裝會在後端 RPC 就緒前返回。在經審查的啟動觀察期間，JSON `status` 會回報 `DAEMON_UNAVAILABLE` 及結構化的缺席狀態（`stopped`、`stale`、`silent` 或 `unknown`）。前三者在共用期限內會維持待決（pending）狀態；未知的傳輸失敗與衝突的身分識別則會終止驗收。缺少 RPC 絕不會被視為成功，也不會視為允許啟動另一個擁有者的授權。

在目前的 `main` 上，冷啟動（cold startup）會透過與明確 CLI 指令相同的生命週期服務來擁有 Console 的建立。經審查的計畫會為更新選定目標 Console，並為還原選定確切的前一個 Console，即使臨時復原後端具有不同版本亦然。先前已停用的 Console 會維持停用狀態。執行時期更新會觀察此結果，而非啟動互相競爭的 `webapp start`。熱後端交接（warm backend handoffs）會保留正在提供服務的 Console。當復原需要來自不同發行版本的 Console 資產時，冷啟動器（cold starter）必須宣告 `coldConsoleProtocol: 1`。復原流程會在停止候選實例前驗證該能力與保留的 Console 成品（artifact）；較舊且不支援的啟動器會保留收據與程序以供檢查。

當後端從未進入就緒狀態時，復原也必須能夠運作。`xec update local-stage` 會建置並安裝一個封裝的修復 CLI，而不會選用它或要求有正在提供服務的後端。此 CLI 可以在不啟用自身執行時期的情況下復原較舊的確切收據。在 macOS 上，一條受限的復原路徑會獨立驗證空閒、閒置、無人認領的候選擁有者、其守護程式、選定的成品與原生程序證據。它會在停止其服務之前先記錄該即將退役的擁有者，接著使用原始計畫的還原方案。若存在存活的後端、應用程式、背景工作程序、待決操作或未知的程序身分，系統會拒絕這條路徑。收據絕不會被手動編輯，且正常的提供服務後端復原檢查仍維持有效。

本機更新的備份准入（backup admission）會在後端替換與還原期間跟隨持久性原生收據。排程會在終止狀態收據寫入持久化儲存後恢復，無需額外的釋放通知。未知的備份操作會保留其資源宣告（resource claims）；已完成的執行時期更新不會解決它們。

請確認執行更新的工具已實作此契約，並檢查獨立觀察到的執行時期角色；僅僅準備或安裝成品並不會啟用它。

## 擁有者相容性 {#owner-compatibility}

相容的 RPC 封裝（envelope）並不代表具備相容的生命週期行為。封裝的後端會宣告其所需的擁有者契約；擁有者則會宣告其實作的契約。目前的 `stackControl@1` 契約包含持久性堆疊意圖（stack intent）、准入圍籬（admission fences）與經確認的程序終止。堆疊停止與啟動准入涵蓋相同的完整堆疊前綴，包括具有舊版巢狀名稱的保留應用程式。當其父堆疊被圍籬封鎖（fenced）時，監看與復原皆無法重新啟動此類應用程式。

選用的 `executionScopes@1` 擁有者契約會為 `{ project, stack, application? }` 重複使用該持久性機制。私有 Netron 操作 `inspectExecution`、`stopExecution` 與 `enableExecution` 會將應用程式停止繫結至其啟動世代與父堆疊修訂版（revision）。子圍籬在擁有者重新啟動後仍會保留；啟用父層無法清除它。恢復子層需要其被觀察到的意圖修訂版。已安裝堆疊的復原會在啟動任何程序前，拒絕被單獨圍籬封鎖的子層。較舊的擁有者會在 RPC 或復原狀態變更前被拒絕。

此契約是一個擁有者原語（primitive）。公開的具名 `stop` 操作仍可在不提交此持久性子圍籬的情況下控制目前的執行；因此不得用它來保證開機復原後的排除狀態。此外，Console 或 CLI 也沒有提供將單一應用程式在工作樹（working tree）與發行版本之間切換的選擇器。啟用它需要進行擁有者轉換，且獨立於後端更新之外。在降級擁有者之前，請明確協調（reconcile）子圍籬：舊版擁有者無法理解這些圍籬。

選用的 `stoppedStackReconciliation@1` 契約允許明確的本機堆疊啟動，協調已停止堆疊的完整應用程式圖（application graph），無論其來源是選定的發行版本還是已註冊的開發組態。擁有者會驗證目前的父修訂版、每個保留的世代，以及是否沒有作用中的程序控制代碼（process handles）。它會撤銷過時的原始碼監看，並僅汰除（retire）不存在於選定圖中的註冊項目。日誌、發行封存檔、基礎架構與其他堆疊皆保持完整。停止與協調共用單一進行中執行邊界（in-flight execution boundary）；平行的啟動操作無法重新開啟該堆疊。

控制器會在持久性停止圍籬之後提交其現有的 SQLite 發行版本選擇。寫入失敗、回覆遺失或監看程式失敗會使堆疊維持在圍籬封鎖狀態，以便進行檢查與明確重試或復原（rollback）。自動開機／恢復絕不會汰除保留的註冊項目。此契約對後端交接而言為選用；較舊的擁有者會繼續支援未變更的堆疊成員資格，並在控制器變更選擇前拒絕圖變更。更新擁有者本身仍需要應用程式維護時段。請參閱[變更本機堆疊的應用程式](./releases.md#changing-a-local-stacks-applications)。

在規劃啟用之前，請先使用**候選版本的 CLI** 執行 `backend upgrade <sealed-dist> --check`。它會在委派給守護程式或排空（drain）後端之前，先驗證選定實例的擁有者身分與契約。此檢查會在準備交接前再次執行，且候選實例在取得控制權前會獨立驗證其擁有者。沒有能力宣告的較舊擁有者無法滿足新需求。版本不符也會被拒絕；較大的版本號不會被假定為具備向後相容性。

`backend status --json` 會公開 `execution.ownerCapabilities`。欄位缺席表示後端未回報這些契約；空物件表示其擁有者未宣告任何契約。`handoffSupported: true` 描述的是轉移機制，而非與所有未來後端的相容性。若缺少必要的契約，請維持目前後端運作，並準備包含應用程式清冊、就緒預算（readiness budgets）與復原方案的受控擁有者轉換。絕不要透過替換作用中檔案或變更已宣告的能力來繞過拒絕。

候選實例的前置檢查（preflight）有 30 秒期限。失敗時會保留結構化的 `BACKEND_PREFLIGHT_*` 代碼，其中包含執行時期雜湊、子程序 PID、經過時間、最後回報的載入階段、結束狀態與受限長度的 stderr。CLI JSON 會保留透過 Netron 傳遞的相同錯誤詳細資訊。載入進度訊息僅供診斷之用：准入仍然需要成功的協定回應。階段為 `not-reported` 的逾時表示未收到有效的進度；它不會確定特定原因，也不構成啟用候選實例的理由。

熱更新要求正在提供服務的後端及其守護程式具備 `backendHandoffReviewProtocol: 1`。`--check --json` 會傳回唯讀的准入資訊，其中包含控制器身分、有效組態摘要以及確切的備份嘗試記錄。它可以在復原為 `pending` 時檢查已知的受擁有備份；它不會發布就緒憑證、取消工作或授權退役。未知的結果、還原作業與外部操作仍會阻擋審查。

獨立執行的 `backend upgrade` 是一項立即操作：它會在該次呼叫中取得全新的准入。單獨執行的 `--check` 僅供檢查，並非已儲存的核准。Fleet 與 local-sync 計畫則會在多次呼叫之間保留其已審查的准入。

套用准入時會使用備份操作日誌的比較並交換（compare-and-set）修訂版檢查。已完成且經審查的嘗試會被直接觀察，不會重播（replay）。新的嘗試或已變更的作用中修訂版則需要重新產生計畫。排空完成後，控制器會凍結其檢查點（checkpoint），並將登錄檔（registry）、有效定義、已解析的基礎架構宣告與原生 ID、執行環境、擁有者授權以及應用程式清冊與審查結果進行比對。候選實例會在退役前依據該確切凍結的檢查點檢查原生基礎架構。遺失的 prepare 確認訊息不會重試：在繼續之前請先檢查原始憑證（ticket）與檢查點。

## 首次轉換 {#first-transition}

在規劃更新前請先執行 `omnitron backend status --json`。`mode: coupled` 表示後端直接擁有其工作程序（worker）。如果不改變其生命週期，那些運作中的 fork 與執行緒無法轉移給另一個父程序。**首次轉換需要一次受控的應用程式重啟。** 升級命令會在排空或停止任何項目之前拒絕舊版背景常駐程式（daemon）。

在核准的維護時段期間，請保留目前的組態、專案註冊資訊、運作中清單與先前建置。將以下內容合併至現有的背景常駐程式組態中；請勿替換其驗證或存取設定：

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

該目錄必須屬於背景常駐程式使用者、權限模式為 `0700`，且路徑長度須足以容納 Unix socket 路徑（最長產生的 socket 必須在 100 位元組以內）。檢查點（checkpoint）與 socket 使用 `0600`。組態必須可序列化；可執行的 hook 屬於應用程式啟動（bootstrap）模組。

從已封裝的後端產物啟動，並驗證應用程式健康狀態、就緒狀態（readiness）、子 PID、集區（pool）成員資格與已註冊的執行時期完整性。應用程式啟動工作程序會使用其應用程式所安裝的 Omnitron 轉接器（adapter）與 Titan 執行個體，獨立於後端的相依樹之外保留 DI 識別。不相容或缺少的轉接器將會被拒絕並回傳明確的錯誤。

## 建置與封裝 {#build-and-seal}

請在獨立的 checkout 或暫存目錄中進行建置與測試。切勿在運作中的應用程式底下重新建置相依套件。原始碼樹必須是乾淨的，且後端必須包含有效的 `BUILD.json`。

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

封裝程式（freezer）會將已安裝的執行時期相依閉包與目前的 Node 執行檔複製到由執行個體帳號擁有的新樹狀目錄中、重寫產物內的套件連結，並將檔案雜湊記錄在 `RUNTIME.json`。它不執行安裝指令碼、套件升級或網路操作。選用的 `package=compiled-package-directory` 引數可用於指定明確建置的工作區套件；其版本必須與已安裝的相依圖相符。請保留目前的已封裝產物以供回復（rollback）。若套件包含 Console，其完整輸出必須位於 `webapp/dist/index.html`；部分完整的 `webapp` 目錄將會被拒絕。無介面（headless）套件則省略此目錄。請在封裝前納入前端，而非修改已安裝的產物。

啟動該發行版本時，請使用該產物的 Node 執行檔與 CLI：

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## 永久安裝與冷啟動 {#permanent-installation-and-cold-start}

`backend upgrade` 會在排空後端之前，先將候選版本與回復版本同時安裝到執行個體的永久存放區中。每個目錄在 `$OMNITRON_HOME/runtime/releases/` 下以其完整的 SHA-256 進行定址。複製操作絕對不會移動或重寫正在運作的發行版本。複製後的 Node 執行檔、後端與相依閉包會在發布與執行前重新驗證；若現有目錄的內容不同則會被拒絕。

啟動選擇器（startup selector）會以交易方式儲存在 `runtime/state.db` 中，使用現有的背景常駐程式狀態存放區並具備完整的 SQLite 耐久性（durability）。它記錄了目前發行版本、先前發行版本、選擇器修訂版以及獨立釘選的啟動器（launcher）發行版本。獨佔式安裝租約（exclusive installation lease）可防止並行升級程式或選擇器同時運作；已失效安裝程式的租約可被復原。冷啟動會共用該租約直到背景常駐程式完成初始化，從而消除版本選擇與 PID 檔案之間的競爭條件（race）。

首次成功升級後，請使用穩定的進入點：

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

對於不同的 `OMNITRON_HOME`，啟動器位於該執行個體的 `runtime/bin` 目錄中並會保留執行個體路徑。它會跟隨所選的發行版本，並使用該發行版本自身的 Node。一般的背景分離（detached）與前景啟動路徑也會遵循選擇器。遺失、已修改或不相容的所選產物將會引發錯誤，絕不會隱式退回至原始碼 checkout。

前景啟動會在初始化完成後釋放安裝租約，同時保持背景常駐程式運作。轉發至所選執行時期的啟動器會等待該程序並保留其結束狀態。原生 CLI 驗證涵蓋背景分離啟動、已安裝前景啟動以及從其他執行時期轉發，包含 RPC 關閉以及針對已在運作中的背景常駐程式重複呼叫。

若要在後端與執行擁有者停止時準備安裝：

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` 僅進行複製與驗證。`select` 會拒絕正在運作中的後端或擁有者、未完成的啟用以及不相容的遷移轉換。對於運作中的常駐安裝，請使用 `upgrade`。選擇發行版本不會重播舊的交接檢查點：一般的冷啟動會讀取目前的專案登錄與組態。帶有現有應用程式的存活擁有者仍需要經過驗證的復原，而非啟動調和（reconciliation）。

啟用意圖在退場前即具有耐久性；選擇器僅在公開就緒與應用程式識別檢查通過後才會提交。如果協調器終止或發布失敗，未完成的啟用將會阻擋冷啟動。`backend recover` 可以在不啟動第二個控制器的情況下驗證並確認已就緒的接任者；否則它會在證明後端不存在且擁有者清單未變更後，還原已驗證的回復版本。在此狀態下，仍可透過穩定的啟動器進行管理診斷與復原。成功啟用後，經驗證的管理發行版本會成為復原啟動（recovery bootstrap）；失敗的候選版本無法取代它。稍後的舊版回復仍會保留該具備能力的管理發行版本。

`execution/active-backend.json` 仍作為診斷收據。安裝資料庫則是啟動選擇器。系統沒有自動刪除發行版本的機制：請保留所選版本、回復版本、啟動器發行版本，以及仍被擁有者或應用程式使用的每一項產物。特別要注意的是，安裝永久後端不會將已在運作的擁有者從其原始產物遷移。

## 替換後端 {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` 會在不排空請求的情況下驗證候選與回復產物。只要存在保留的基礎架構（包含保留的專案 checkout 閘道世代），替換程序就會在委派給現有守護者（guardian）之前**同時**驗證候選版本與回復版本的接管（adoption），並在退場前針對凍結檢查點再次驗證，透過具型別的問題代碼（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、`probe-unverified`、`peer-unverified`、`peer-unhealthy`）區分容器與對等端點（peer）的拒絕原因。當支援直接冷 A→C 替換時，`omnitron backend select <sha256> --check` 會額外回報 `directPairRestartProtocol: 1`，並針對需要在擁有者切換前進行全新傳遞或收據檢查的使用者服務控制器受管應用程式回報 `infrastructure.ownerActions`（`redeliver` / `inspect-receipt`）。啟用會在退場前重複進行驗證。預設會拒絕已變更的資料庫遷移檔案。相容的主結構描述擴充（master schema expansion）需要採用下文所述的獨立、精確計畫。替換程序也會在開啟公開入口前，透過 Omnitron 共用的 Kysera 執行器檢查現有的遷移日誌（migration journal）。待處理、已變更或未經核准的未知遷移將拒絕就緒狀態；此檢查絕不會建立歷史記錄或套用遷移。沒有總和檢查碼（checksum）的舊版記錄在 `omnitron migrate verify --daemon` 中會明確維持未驗證狀態。單獨套用遷移並不會繞過產物相容性檢查。

替換程序會依序經過以下邊界：

1. 拒絕作用中的 SSH 工作階段、檔案傳輸、管線（pipeline）與發行建置。將已准入的 RPC 呼叫、屬性操作、Netron 任務與基礎架構調和排空，直到其回傳結果為止。
2. 驗證並安裝候選／回復產物；驗證原生容器識別與規格。在私有檢查點中擷取專案所有權、重試退避（retry backoff）、監控組態與應用程式識別。
3. 暫停指標輪詢與警示評估。完成收集任何已請求的子程序取樣並將已接受的批次寫入永續存放區。等待已在進行中的警示作業完成。這些步驟全部成功後，在允許新控制器的第一次變更前，先記錄新的控制器授權（grant）。擁有者會在寫入與確認時檢查世代（epoch）。
4. 僅退場後端服務。擁有者會繼續執行應用程式並擷取日誌。
5. 啟動候選版本並接管現有基礎架構。一旦候選版本就緒，即開啟公開 RPC 並恢復指標輪詢。
6. 驗證公開就緒狀態、擁有者識別、世代、應用程式 PID、啟動時間與重啟次數。僅在此之後才完成退場。

**若交接在退場前逾時。** 服務中的後端會恢復輪詢。請檢查 `omnitron --json backend installation` 以查看是否有未完成的啟用，並檢查 `omnitron --json status` 以確認擁有者與應用程式世代。`omnitron --json metrics` 會顯示最後提交的寫入、佇列中的取樣數以及此程序中捨棄的數量。

從 `0f4b697b` 或其後代版本建置的服務中後端，會在 30 秒期限時回報它正在等待的項目。例如，`child metric sampling` 表示有未完成的拉取（pull）、`metric storage flush` 表示持久化作業，而 `writing the firing delivery receipt` 表示在警示發送後的資料庫寫入。`pendingSamples` 與 `writing` 會顯示該瞬間的指標佇列。當通知仍在傳遞時，指標持久化可能會先行完成。較舊的建置會針對所有這些等待狀況回報單一的指標逾時。

集區可在交接後依其正常的回收原則（recycling policy）替換工作程序。請先比對在轉移時擷取的清單。若後續出現 PID 變更，請在擁有者日誌中將工作程序 ID 對應到其回收原因（例如 `max_lifetime`）及其結束代碼。

失敗的候選版本會被停止，而先前的產物會在新的世代下啟動。回復不會重複使用舊的授權。若無法證明識別或清單保留，將會停止自動復原，而不會猜測應終止或重新啟動哪些程序。

當原生 Docker 檢查確認容器不存在時，在建立容器前失敗的服務可以轉移其失敗狀態。檢查點會將該不存在狀態與期望服務及其錯誤分開繫結；候選版本會再次驗證並保留該失敗狀態。無法連線的 Docker daemon 並不構成不存在的證據。遺失先前曾觀察到的容器、已變更的容器識別／規格，或缺少此證據的舊版檢查點，仍會拒絕轉移。交接不會修復基礎架構，也不會將失敗的服務轉變為健康狀態。

### 驗證早期掛載收據 {#historical-mounts}

部分較舊的後端會依 Docker 回傳的順序記錄掛載點。在交接期間，候選版本會檢查每個保留的容器一次。若標準比對（canonical comparison）存在差異，候選版本可以將完整的早期收據與依原始順序排列的相同觀測值進行比對。它無法在服務之間混合比對格式，或嘗試其他排序方式。

比對成功後，監控器會使用標準比對。它會保留原始核准以供復原使用，並在返回時再次檢查資源。若缺少必要證據，交接將會停止。已變更的閘道檔案需要另外執行[已審核的組態更新](./releases.md#prepare-gateway)。僅憑運作中的容器無法證明其工作程序載入了哪一份組態。

## 後端崩潰後的復原 {#recovery-after-a-backend-crash}

封裝的常駐後端會在擁有者 socket 旁（位於 `execution/recovery.db`）維護一份私密復原日誌。它會重複使用設定了 `synchronous=FULL` 的常駐程式 SQLite 存放區。在變更擁有權帳冊之前，它會持久性地使先前的憑證失效；寫入失敗會拒絕該變更。最後一次的快照仍會私下保留供診斷之用，但絕不會被接受為目前的復原憑證。

每隔五秒，處於閒置狀態的後端會讀取其擁有者、專案登錄檔與基礎設施帳冊，而不會排空連入流量、佈建容器或暫停應用程式。它只會發佈沒有未完成執行變更或生命週期操作的穩定世代。作用中的 SSH 工作階段、傳輸、管線與建置都會阻止憑證核發。未變更的快照不會重新寫入。`execution.recovery` 會回報 `pending`、`ready` 或 `unavailable` 以及原因；處於等待中的操作並非應用程式健康狀態失敗。

執行不帶檢查點的 `omnitron backend recover`，即可從目前的憑證還原已崩潰的後端。若遇到運作中的控制器、未完成的啟用、未驗證或不同的選定構件、遭外部變更的專案登錄檔、已變更的擁有者/控制器授權，或已記錄的應用程式清單有任何差異，該命令會拒絕執行。基礎設施接管會在公開就緒之前檢查實際的容器規格。復原會取得新的隔離授權（fenced grant），並使用與計畫更新相同的已驗證替換路徑；它絕不會重播應用程式啟動或遷移。

在變更期間發生崩潰可能會使復原處於未認證狀態。行程清單有所變更（包括憑證核發後的應用程式重新啟動）時，也需要進行核對協調，而非自動接管。請使用回報的原因與私密日誌進行調查；切勿為了讓檢查通過而停止運作中的擁有者。如果復原本身在準備好授權後遭到中斷，執行時期安裝會記錄明確的交接檢查點，供 `omnitron backend recover /absolute/private/handoff-ID.json` 使用。

額外的針對性復原與升級控制選項：

- **已認證候選版本回復（Certified-candidate rollback）：** 如果候選後端在最終清單檢查失敗前已發佈其自身的復原憑證，請使用 `omnitron backend recover <checkpoint> --certified-candidate --check` 與 `--review <sha256>` 預覽並套用回復。
- **冷目前狀態復原（Cold current-state recovery）：** 當經過審查的寫入器在 `unconfirmed` 保留狀態下結束後，請檢查 `omnitron backend installation --recovery`（`userServiceBinding`），並依序使用 `omnitron backend recover --current-state --check` 與 `--review <digest>` 審查復原作業。
- **Guardian 檢查點與預先檢查的升級：** 使用 `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>` 從現有的復原檢查點準備 guardian 替換，或使用 `omnitron backend upgrade <dist> --from-check <file>` 執行繫結至已儲存檢查檔案的升級。
- **進度回報、重新驗證與自動本機同步：** 設定 `OMNITRON_UPDATE_PROGRESS=1`，即可在執行 `omnitron --json runtime update` 期間透過 stderr 串流傳輸以換行分隔的進度事件。針對未變更的本機開發範圍，請使用 `pnpm exec xec update local-auto --status` 與 `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`（在關閉/啟動期間，每側最多會等待 60 秒，以等候帶有 `code: 'execution-busy'` 的暫時性 `pending` 復原憑證）；在橋接早於簽出閘道重新啟動復原功能的舊版本機後端時，請使用 `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`（`stack revalidate --checkout-restart`）；若要進行主機升級，則使用 `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct`。
- **Studio 與 Flows 回復相容性：** 在將控制器回復至較舊的封裝版本之前，請先檢查 `shared/controller-journal-formats.json`（`studioProviders: 1`），並排空或隔離作用中的 Studio 團隊輪次、並行轉接器工作階段以及對等流程傳輸；早於該日誌格式的舊版控制器無法安全地重新開啟較新的聊天室或流程傳輸記錄。

此日誌本身不會安裝作業系統監控程式（OS supervisor），也不會保證能從擁有者/主機故障中復原。非受管模式仍然需要維運人員或外部控制器在確認後端已終止後呼叫復原程序。

## 獨立的作業系統監管 {#independent-os-supervision}

啟用 `executionHost.enabled` 後，`omnitron service install --prepare` 會在 `runtime/supervision-plan` 下寫入一份可供審閱的計畫，而不會停止程序或載入作業系統服務。該計畫包含私有執行時期設定與兩個服務定義。對於正在執行的後端，準備階段需要其目前的復原憑證，並從該程序取得環境變數。它最多會等待 15 秒以待憑證就緒，並在每次嘗試之間釋放安裝租約，讓發佈者能夠推進作業。每次嘗試都會重複准入檢查；憑證必須同時符合目前的後端 PID 與所選的執行時期。若等待逾時，會回報具體的拒絕原因且不發佈任何部分計畫。此等待絕不會停止程序或略過復原驗證。安裝過程會在暫停期間保留已準備好的環境變數，而不是以執行安裝的 shell 環境變數取而代之。使用中的未受管擁有者無法就地變更作業系統服務擁有權：請在執行 `omnitron service install` 之前先完成受控的初始關機。安裝程式會拒絕正在執行的後端或擁有者，而非隱式地將其停止。

預設的計畫會將兩個角色都釘選至所選的執行時期。若要準備不同的已安裝擁有者，請使用 `omnitron service install --prepare --owner-runtime <sha256>`。一般產物驗證器會針對所選後端檢查其封裝位元組、原生相容性以及執行能力。該計畫會記錄兩者的雜湊值，並從各自的可執行檔產生每個角色的設定；安裝時要求擁有者與所選後端具有相同的雜湊值及服務範圍。這允許在不編輯所產生服務檔案的情況下，使用經過明確驗證的復原組合。不過這並不代表應用程式或資料結構（data-schema）的相容性：請另外對其進行驗證，包括任何原始碼監看（source-watch）的限制。

停止執行個體後，重複執行 `omnitron service install --prepare` 即可審閱不同的已安裝擁有者或新選取的後端。準備程序會驗證已儲存計畫的結構、執行個體、執行目錄、服務範圍與原生角色身分。它會完整複製已儲存的私有環境變數（包含其機密資訊），即使執行準備的 shell 沒有對應的變數亦然。無效的已儲存紀錄會遭到拒絕；準備程序不會以 shell 預設值取代它。請在安裝前審閱新計畫。在明確的準備程序記錄這些繫結之前，安裝程式仍會拒絕已變更的擁有者或後端選擇。

準備與安裝共用執行時期操作鎖定。安裝時也要求 launchd 工作必須已卸載，或 systemd 單元處於非作用中且無排隊中的工作，並在寫入作用中檔案前重新檢查程序證據。若作業系統查詢結果不明，則會拒絕安裝。對於計畫中的擁有者維護時段，請先確認具備就緒的復原憑證、無待處理操作的就緒監護程序（guardian），以及已穩定的執行時期選擇；憑證可能會在交接完成前就已就緒。

若要進行擁有者維護時段，請先使用 `stack stop <project> <stack> --keep-infrastructure --dry-run` 審閱並停止每個應用程式堆疊，接著再搭配其審閱摘要（review digest）執行相同模式。這會保留資料庫、快取、其他堆疊容器、擁有權及已選取的發行版本，同時持久地停用應用程式恢復並隔離監看器／復原啟動。在關閉原生擁有者服務之前，請先確認程序已結束以及每個節點的收據。當計畫要求基礎設施必須保持可用時，切勿以完整堆疊停止來替代。僅保留容器並不足以證明應用程式或資料結構復原的安全性；請另外驗證確切的發行版本與網域復原。在新的擁有者通過驗證後，明確啟動已審閱的發行版本並檢查其健康狀態。後端或擁有者的重新啟動絕不能靜默地撤銷維護停止狀態。

擁有者在 macOS 上執行於 `dev.omnitron.owner`，在 Linux 上則執行於 `omnitron-owner.service`。現有的常駐程式服務會執行一個監護程序，由其擁有所有後端世代。它使用與 CLI 相同的替換與受認證復原函式。CLI 升級與復原會透過其私有 Unix socket 進行委派，因此從 shell 啟動的後繼程序無法脫離作業系統監管。所選後端的私有控制身分會在查詢監管器之前決定其執行個體主目錄；自訂的公開 socket 絕不會被重新導向至呼叫端 shell 的預設執行個體。復原程序會從經過驗證的檢查點或受認證日誌取得執行個體，並檢查其執行目錄。監護程序會拒絕另一個執行個體的升級或復原要求。沒有任何公開 HTTP 端點會暴露此 socket。

週期性的監護程序健康檢查並不代表操作人員的指令操作。當該唯讀檢查正在完成時，單一指令最多可保留准入資格十秒鐘。第二個指令、主動復原或關機則會遭到拒絕。准入程序在開始工作前會重複執行隔離檢查。逾時的指令絕不會在之後被執行，且 `operationPending` 會包含該已保留的指令。此修正位於監護程序中：僅替換後端無法更新較舊監護程序的准入行為。

在接受受管擁有者之前，後端會驗證原生的 launchd/systemd 主 PID、其監護程序父程序，以及在 Linux 上驗證分離的擁有者／後端 cgroup。僅靠設定或環境旗標無法建立隔離。服務進入點會在匯入執行時期前驗證其釘選的產物。後端候選程序會留在監護程序的程序群組中；擁有者與應用程式程序則留在各自的獨立服務中。

若後端終止，監護程序僅會從受認證檢查點或已記錄的中斷啟用紀錄中將其還原。若監護程序終止，作業系統會重新啟動它，並套用相同的擁有權檢查。復原重試會採用有界退避（bounded backoff），並在無法證明狀態時保留原因。即使在後端無法使用時，`omnitron service status` 仍可讀取監護程序診斷資訊；私有的 `execution/supervisor.log`、`supervisor-state.json` 與 `backend-startup.log` 則提供底層證據。存活但未經驗證的後端絕不會被自動複製或終止。

擁有者服務在同一次主機開機期間發生崩潰後，會刻意不自動重新啟動。部分傳統應用程式使用獨立的程序群組，因此新的擁有者無法假設其前任的所有程序都已消失。一份持久性收據會區分乾淨關機、主機重新開機以及不確定的擁有權。在執行擁有者復原前請先協調殘留程序；僅修改收據並不構成協調。一般的 `omnitron down` 會同時停止服務與應用程式，而 `omnitron up` 會再次啟動它們。當具備受認證檢查點時，僅限後端的作業系統重新啟動會保留應用程式。

針對系統範圍（system scope），請以非 root 的執行個體擁有者身分執行 `omnitron service install --scope system --prepare` 進行準備，再由管理員將已審閱的單元檔案安裝至其回報的路徑。系統單元會明確指定該帳號。切勿以 root 身分準備應用程式執行時期，或將機密資訊複製到單元環境指令中。私有監管紀錄會保留所需的執行時期環境值；單元定義僅包含執行個體路徑。

### 遷移現有的 Linux 節點 {#migrating-an-existing-linux-node}

耦合式常駐程式（coupled daemon）擁有其應用程式程序。首次轉換至獨立系統服務需要進行受控的應用程式重新啟動。後續的**後端**替換會保留擁有者、應用程式 PID 及執行時期相依性繫結。不過替換擁有者本身仍需要維護時段。

使用該節點的 Node 可執行檔與已安裝的相依套件準備一份封裝複本。在停止任何項目之前，請先驗證其應用程式啟動載入讀取器（bootstrap readers）、運作健康狀態、私有 socket 權限、原生監管器身分與已儲存的環境變數。請保存舊的設定、單元定義、專案註冊資料及線上 SQLite 備份；並在正在執行的安裝環境旁準備好新的擁有者／後端單元以及具體的回復（rollback）程序。

擁有者替換同時需要雙向的應用程式冷復原檢查。請針對候選版本與回復版本，依據實際的專案註冊資料、設定輸入與所選封存檔執行一般發行版本准入檢查。正在執行的應用程式所保留的啟動控制代碼（launch handle），並不能證明新的擁有者在這些輸入變更後仍能載入其發行版本。僅通過後端交接檢查並不足以驗證該項復原。請在維護時段前解決宣告漂移（declaration drift）；切勿在復原期間略過摘要驗證。

啟動子程序（bootstrap children）與資源池會使用應用程式所宣告的 `cwd`，若未宣告則回退至其專案目錄。持久性檔案應存放在該處或明確設定的資料目錄中，絕不可放在封裝的擁有者執行時期內。請使用真實的子程序驗證此邊界；套件雜湊值未變更並不能成為對已安裝執行時期樹狀結構進行非預期寫入的藉口。

請保留現有的執行個體帳號、主目錄與應用程式相依性繫結。將由 root 擁有的舊版安裝轉換至另一個帳號屬於另一項獨立的遷移作業：這可能會影響應用程式檔案、憑證與容器存取權限。對於新的系統安裝，自動化的 `service install --prepare` 流程仍會要求使用非 root 帳號。若是由管理員審閱的現有 root 擁有執行個體遷移，則必須明確保留該身分與私有控制路徑；這並不授權建立第二個常駐程式或共用 socket。

在核准的維護時段內，請停用檔案監看、正常停止應用程式、驗證其程序已結束，然後汰除舊的常駐程式。啟用常駐執行（resident execution）、選取封裝執行時期並安裝兩個獨立監管的服務。請先啟動擁有者再啟動後端。在繼續處理下一個節點之前，請確認原本的應用程式清冊、運作健康狀態、就緒的復原憑證、分離的原生 cgroup 以及持久性日誌傳遞皆已就緒。

請將程序啟動與網域就緒（domain readiness）分開規劃。串流處理器在重建完整的觀測視窗期間可能已處於上線狀態；健康的連線或執行中的 PID 並不代表其輸出已可使用。請依據工作負載的實際資料需求、啟動延遲與取樣週期來設定驗收預算。例如，五分鐘的輸入視窗在邊界處可能還需要完整的一分鐘。通用的四分鐘健康檢查逾時將會迫使系統執行不必要的回復，並在該輸入資料中造成第二個缺口。

請記錄最新的待處理檢查項目、其原因與已等待時間。在診斷中，後續成功的連線應取代早先的 socket 錯誤；當網域健康狀態才是真正的阻礙時，切勿回報該過時的錯誤。請保留原始的健康檢查結果，並在通過前暫緩相依輸出。絕不要偽造完整性、重播錯過的預測，或為了清除資料視窗警告而重複重新啟動健康的收集器。在回復驗證中也請納入相同的就緒要求。若執行時期還原已成功但資料就緒仍在等待中，請分別回報這些狀態，並在關閉維護紀錄前驗證復原情況。

回復會還原服務擁有權、設定與保留的執行時期。它必須先證明新的擁有者及其應用程式程序皆已停止。請保留新寫入的日誌、複寫確認（replication acknowledgments）與應用程式資料：切勿將轉換前的 SQLite 快照還原覆蓋其上。請保留失敗轉換的執行時期與執行日誌以供診斷之用。

遠端應用程式部署會透過其所選的執行時期、原生監護程序父程序以及分離的擁有者／後端 cgroup，來識別已穩定且封裝的受管後端。過時的選擇或不相符的程序將會遭到拒絕。耦合式的 `fleet upgrade` 工作流程會在停止或重新繫結任何應用程式之前，拒絕獨立監管的節點。請對已註冊的遠端受管後端使用 `fleet rollout`，並對本機監管器使用 `backend upgrade <sealed-runtime>/packages/0/dist`。請保留仍被應用程式參照的框架套件組合（framework bundles）。

## 現有遷移的總和檢查碼中繼資料 {#checksum-metadata-on-existing-migrations}

為現有的程序式遷移（procedural migration）新增宣告的總和檢查碼，並不會改變其結構描述操作。冷啟動選取與後端替換共用的相容性檢查，僅在所有遷移檔案與資料夾皆未變更，且移除這些字面總和檢查碼屬性後登錄檔的可執行語法完全一致時，才會允許此變更。名稱、順序、匯入的 `up`/`down` 繫結以及 SQL 遷移參照皆必須保持不變。動態項目、變更的主體、勾點、額外陳述式以及替換已宣告的總和檢查碼均會遭到拒絕。檢查程序只會剖析登錄檔，不會將其匯入或執行遷移程式碼。

較舊版本的 guardian 仍會逐位元組比對完整的登錄檔。候選版本的 CLI 會在排空任何項目之前說明此限制。請使用[現有的 guardian 轉換程序](#updating-the-guardian)來安裝具備 `migrationChecksumMetadata: 1` 的 guardian，同時保留已選取的後端、執行擁有者與應用程式處理程序。接著重新執行 `backend upgrade --check` 與經審查的後端轉換。此操作不需要替換擁有者；其他擁有者功能變更仍屬於獨立的維護作業。

此相容性檢查不會重寫或採用任何遷移歷史記錄列。歷史記錄中的空值總和檢查碼將維持未知狀態，包含其原始執行時間亦同。回復至較舊的登錄檔可能會移除總和檢查碼宣告，但絕不會從資料庫中移除已記錄的總和檢查碼。該較舊的執行時期可能無法驗證這些宣告；不得將其回報為新的完整性證明。若變更了 SQL 或結構描述，仍需使用下述的獨立結構描述計畫。

## 相容的結構描述擴充 {#compatible-schema-expansion}

結構描述變更與後端替換是各自獨立的操作。`omnitron backend schema prepare` 會讀取執行中主節點的資料庫並儲存私有計畫；`omnitron backend schema apply` 則會在與一般 Omnitron 遷移相同的 Kysera 諮詢鎖下套用或繼續該計畫。

若作用中的啟動器版本早於這些指令，請直接叫用已驗證的候選版本：`<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`。僅安裝構件並不會選取該版本或更新執行中的啟動器。成功啟用後端後，穩定版啟動器即會使用所選取的發行版本。

在準備之前，請先啟用支援結構描述擴充通訊協定 1 的相容性橋接層，同時保留現有的遷移登錄檔。對於獨立服務，請將 guardian 更新至可辨識結構描述計畫的發行版本。這兩個步驟都會保留執行擁有者與應用程式處理程序。不具備相容性通訊協定的舊版後端將會遭到拒絕。

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

準備步驟會安裝已封存的候選版本，但不會選取或將其作為後端執行。從 Omnitron 0.4.13 開始，此步驟會採用與後端交接相同的即時擁有權審查：在檢查資料庫期間，已知且由本機擁有的備份作業可繼續執行。此審查既不會取消備份，也不代表通過復原認證。套用結構描述仍需要目前的閒置復原憑證；僅執行準備步驟並不會授權執行任何 DDL。該計畫會識別兩個完整的執行時期雜湊值、執行個體、實際的 PostgreSQL 資料庫與結構描述識別身分、未變更的遷移主體、依序排列的登錄檔、確切的新總和檢查碼、目前的歷史記錄以及保留的擁有者，且不包含任何資料庫密碼。唯有在候選版本經審查的原則中明確宣告為向後相容擴充的遷移才符合資格；僅憑新的檔案名稱並不足夠。已發布的 0.4.13 原則涵蓋複寫收據結果、指標歷史記錄、叢集租約以及可為空值的管線准入記錄。每個候選版本皆會在 `schema-expansion-policy.ts` 中宣告其支援的擴充項目。執行時期回復會保留新增的欄位及其資料，絕不可執行具破壞性的降級遷移來清除經審查的請求或復原歷史記錄。請針對擴充後的結構描述及其公開 DTO 投影，對保留的回復執行時期進行資格驗證。

套用步驟會再次驗證線上執行個體與選取項目。它會在執行 DDL **之前** 持久發布確切的相容性收據，接著在 Kysera 的已鎖定連線上再次檢查歷史記錄。每次資料庫鎖定的取得時間上限為五秒，單一陳述式上限為六十秒；受阻的資料庫會產生錯誤，而不會無限期等待結構描述變更。協調器中斷可能會留下已核准的計畫：此時請重新執行相同的 `apply` 指令。已認可的新增項目會透過其記錄的總和檢查碼加以辨識，不會重複執行。若出現無關的歷史記錄變更、結構漂移、缺少定義或連至不同的資料庫，操作便會停止。

常駐程式日誌現在會透過 Kysera 的可空總和檢查碼欄位來儲存新的內容總和檢查碼。現有的名稱、時間戳記與未知的舊版總和檢查碼皆維持不變；這不會追溯認證舊的原始碼。唯讀檢查絕不會建立該欄位。在遷移設定期間，Kysera 會在持有現有鎖定的情況下新增此欄位，同時保留已部署的日誌與鎖定識別身分。

相容性執行時期僅在私有收據符合其自身不可變的構件、原始遷移主體、資料庫識別身分以及每個觀察到的未來總和檢查碼時，才會接受未來的遷移歷史記錄。這也支援在遷移已認可、但協調器於將計畫標記為完成前終止後的冷重啟。未知或缺乏總和檢查碼的未來資料列將會遭到拒絕。相容性執行時期無法回復非其擁有的遷移。

在包含 `d52ccdde` 的建置版本中，**Linux 儲存空間降級**警示會在主節點上新增 PostgreSQL 遷移 `018_host_storage_alert`，並在 SQLite 節點上新增遷移 `002_host_storage_alert`。在擴充之前，請先執行可區分本機產生警示與來自已驗證節點事件之相容後端。Omnitron 會驗證保留的寫入器以及確切的遷移主體。先前無法確認來源的事件會以未驗證狀態保留在歷史記錄中。主節點會在其本機收據中將新的結構描述繫結至兩個已封存的執行時期。SQLite 節點會在啟動時套用其遷移，並且能夠在完整保留本機歷史記錄的情況下回到該相容後端。
[主機儲存空間診斷](./diagnostics.md#host-storage-health)

若要回到保留的橋接層，請使用 `backend upgrade <bridge-dist> --schema-plan <same-plan>`。結構描述會維持擴充後的狀態。升級與回復皆會重新驗證已套用的計畫與資料庫；`--schema-plan` 並非通用的相容性覆寫參數。只要仍需要保留回復能力，就必須妥善保存該計畫、收據、收據索引以及兩個已封存的發行版本。

從 Omnitron 0.4.13 起，已停止的受管理執行個體可使用相同的已套用證據來選取已安裝的執行時期：

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

系統會透過私有的受管理環境檢查資料庫。原始的回復二進位檔會保持固定；經修正的候選版本必須保留目標的完整主節點與節點遷移樹。已發布的核准記錄、資料庫識別身分、登錄檔順序、總和檢查碼與歷史記錄都會重新驗證。檢查作業使用唯讀的 PostgreSQL 工作階段，不會隱含任何 DDL 或新的核准。一般的停止服務要求與基礎設施審查仍然適用。其他持久化格式（例如經審查的未知備份）即使在 SQL 結構描述相容的情況下，仍可獨立禁止使用較舊的後端。

在應用程式層級回復之後，附加的結構描述可能已經認可。對於具備**完全相同遷移定義**的經修正候選版本，請從保留的已套用計畫準備新的繫結：

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

準備步驟會驗證原始的已封存執行時期、資料庫識別身分、登錄檔順序、遷移主體、總和檢查碼以及完整的執行歷史記錄。它會保留原始基準線；舊版的未知總和檢查碼仍維持未知。當經審查的擴充已完成時，套用新的繫結會取得相同的遷移鎖定，且不會執行任何 DDL。未完成的計畫必須先繼續完成；新的遷移、變更的歷史記錄或外部回復執行時期皆會遭到拒絕。原始計畫與收據仍會保留，以供稽核與回復使用。

此工作流程目前涵蓋主節點的 PostgreSQL 擴充。本機節點的 SQLite 轉換、具破壞性的結構描述變更、順序變更以及對已部署遷移主體的編輯，皆需要透過獨立的推出作業進行。任何公開的 Console 端點皆無法執行結構描述計畫或本機構件。

## 更新 guardian {#updating-the-guardian}

`omnitron backend guardian` 會獨立於後端選擇與執行擁有者之外來管理 guardian。對於受支援的使用者服務與符合資格的 root 擁有 Linux 系統服務，`omnitron backend guardian prepare` 會儲存計畫，而 `omnitron backend guardian apply` 則會套用或恢復該計畫：

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

請將已封裝的執行時期根目錄傳遞給 `guardian prepare`，而非其 `packages/0/dist` 子目錄。該編譯目錄是 `backend upgrade` 的輸入；guardian 安裝程式會從執行時期資訊清單解析自身的檔案。當這些發行版本不同時，經審查的回溯會使用每個角色所記錄的構件。

請使用提供 `--check` 的管理執行時期。它會讀取已準備的計畫，並在不啟動轉換的情況下，重新檢查所選的後端、擁有者、清冊、待處理操作、原生單元以及 Linux 停止邊界。在核准前，請先檢閱 `phase: prepared` 與 `checked: true`。已完成的計畫會回傳其先前的收據並標示 `checked: false`，這並不代表一次新的就緒狀態檢查。套用階段會在安裝租約下再次執行這些檢查。

在檢閱目前的證據之後，再另行套用相同的計畫。

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

如果已安裝的啟動器早於這些命令的版本，請直接呼叫候選版本的 `node` 執行檔與 `packages/0/dist/cli/omnitron.js`。準備階段會驗證並安裝已封裝的管理執行時期、記錄已載入的單元檔案以及目前的擁有者／應用程式識別資訊，並儲存一份私有計畫。它不會停止服務。該紀錄包含用於復原的原始監管組態與單元；切勿公開其內容。

提供服務的後端會透過其經身分驗證的私有控制服務提供其公開 socket 路徑。讀取此組態不需要復原憑證。當設定 `backupHandoffProtocol: 1` 時，該計畫也會記錄轉換期間可能取消的確切本機擁有備份嘗試。準備階段與 `--check` 僅會檢查這些操作。還原、未知結果以及未確認本機擁有權的操作仍會構成阻礙。

套用階段會將經審查的參考資訊傳遞給一般的後端交接流程。在準備之前，以及在汰除舊 guardian 之前針對凍結檢查點再次執行時，轉換流程會重新驗證所選的後端構件與納管合約。已經完成的嘗試只會被觀察而不會重播；新增或變更的作用中嘗試則需要建立新的計畫。在排空經核准的備份後，後端會取得其嚴格檢查點並記錄啟用意圖。唯有在此之後，Omnitron 才會停止 guardian 的原生作業系統工作、替換其單元與私有組態，並啟動新的 guardian。現有的後端發行版本會以全新的控制器時期還原。擁有者與應用程式程序仍保留在各自獨立的工作中。在還原後端控制權期間，CLI 與 Console 請求會暫停。

如果準備階段的回覆遺失，計畫會維持在 `preparing` 狀態，並保有持久化的 SHA-256 `prepareBinding`，藉此釘選計畫 ID、執行時期雜湊、PID、選擇修訂版、控制器授權與組態摘要（於中止時清除）。繼續執行同一計畫時，必須觀察到其原始控制器票證與相符的繫結；系統絕不會重複執行未獲確認的準備作業，也不會因缺少回覆而推斷成功。

當計畫等待審查時，集區可能會回收背景工作程序。如果唯讀檢查在汰除之前拒絕已變更的清冊，請準備一份新計畫並檢閱其新的 PID 與清冊證據，同時保留舊收據。若在轉換開始後發生變更，則必須檢查其原始階段與檢查點。

此計畫具備可恢復性：在協調器中斷後，執行相同的 `apply` 命令即可。它會拒絕已變更的單元、不同的擁有者、已變更的應用程式清冊或衝突的啟用。已完成的計畫會回傳其原始收據，而不會啟動另一個程序；請使用 `omnitron backend status` 查看目前狀態。若要返回先前的 guardian，請為其保留的已封裝執行時期準備新計畫。系統不會執行資料庫遷移，且後端候選版本的相容性檢查仍持續有效。

guardian 替換作業支援使用者 launchd／systemd 服務，以及具有已載入且可獨立停止之單元的 root 擁有 Linux 系統服務。針對系統範圍，準備階段會檢查已安裝的單元、其執行檔、停止傳播、掛鉤與 drop-in 設定。套用階段會重新檢查這些屬性，並保留該單元的帳號、環境與工作目錄。對於早於圍籬式機群交接的安裝環境，請另外準備並審查獨立的 guardian 計畫。更新執行擁有者的執行時期仍需要應用程式維護時段。

在 Linux 上，完整的 guardian cgroup 必須僅包含已記錄的 guardian 與後端，且不得有任何被佔用的子孫群組。若遭拒絕，系統會將相對群組與預期／觀察到的 PID 分開回報，與凍結或模稜兩可的群組狀態區分。健康檢查可能會在根群組中短暫啟動另一個程序。在準備期間，當兩個原始程序都存在時，Omnitron 在兩次完整檢查之間最多可等待 1.5 秒；它會驗證相同的程序生命週期，並僅在額外程序離開後才接受該計畫。如果拒絕情況持續發生，請檢查所回報的 PID。缺少程序、存在被佔用的子孫群組，或群組狀態模稜兩可，都會導致檢查失敗。審查與套用階段（包括停止單元前的檢查）都會立即檢查目前範圍。

核心將 `cgroup.procs` 定義為無序的程序集合，且在讀取期間可能會重複列出某個 PID。讀取器會將排序與重複項目正規化，同時仍嚴格拒絕額外或缺少的程序。程序生命週期、執行檔識別資訊與 cgroup 成員資格皆會獨立檢查兩次；正規化並不會免除這些檢查。請參閱 [Linux cgroup v2 介面](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files)。

復原檢查點監視器會在 250 ms 後重試一次忙碌中的快照。這可避免在共用五秒週期的相同相位上，重複取樣到短暫的指標排空。忙碌中的擁有者絕不會獲得認證：控制器世代、進行中的操作與擁有權修訂版仍必須一致。持續處於忙碌的狀態會保持為 `pending`，而停止監視器會取消已排程的重試。

## 擁有者關機邊界 {#owner-shutdown-boundaries}

擁有者更新是與後端交接分開的獨立維護作業。請透過私有擁有者控制服務排空應用程式、驗證其 PID 已結束、請求正常關閉擁有者，並等待其持久化的乾淨關機收據，然後再卸載或替換原生服務。逾時即代表轉換失敗；切勿啟動第二個擁有者或繼續進行下一台主機的作業。

新的 systemd 擁有者單元使用 `SendSIGKILL=no`，同時保留其 cgroup 與 `Restart=no`。停止逾時會留下未解決的程序以供明確復原；這並不授權強制終止。既有的已安裝單元會保留其舊設定，直到經過審查的單元更新為止。launchd 會保留其有限的作業系統逾時：請在卸載其工作之前先完成私有的正常關機流程，而非設定無限的系統關機逾時。

擁有者會記錄關機階段（`watchers`、`applications`、`processes`、`state`、`logs`、`rpc`、`storage`、`complete`）。應用程式停止錯誤不會跳過最後的程序管理員終止嘗試。任何失敗的應用程式停止、管理員排空、終止或持久化步驟，都會阻止產生乾淨的關機收據；重複的關機呼叫也會保留該失敗結果。原生 PID 生命週期與空的程序群組仍必須獨立驗證。公開的應用程式 `stopAll` 會讓管理員保持可用狀態；只有擁有者／生命週期會執行其最終關機。請保留非乾淨關機的收據與原生日誌。復原需要關於已記錄的擁有者生命週期、已停止的應用程式清冊與空的作業系統程序群組的證明；單獨修改收據絕不能作為證明。在記錄明確的協調時，請保留該證據與原始收據。

明確的當機協調支援 macOS 上的 launchd 與 Linux 上的 systemd 系統服務。CLI 會在另行核准的排空之前先封裝原生觀察結果，並在核發單次使用的確認憑證之前再次驗證。準備階段要求證明所有已記錄的先前擁有者識別資訊均已消失，且沒有存活的擁有者 socket。仍存活的後端／guardian 及其 socket 會保留在已封裝的清冊中；它們不會妨礙準備可審查的計畫。但在核發確認憑證之前，必須連同所有已記錄的應用程式程序與 socket 一併停止。準備階段絕不會授權排空或啟動新的擁有者。替換的擁有者會在繼承描述元核心鎖定（macOS 上為 `lockf`，Linux 上為 `flock`）下檢查相同的證據。輔助程式結束後，該鎖定仍由 Node 持有；程序死亡時會釋放鎖定，而無需刪除過時的鎖定檔案。原始的非乾淨關機收據會維持完整，且持久化的消耗紀錄可防止在確認憑證發佈中斷時發生重播。

macOS 的證據會繫結 launchd 網域與開機工作階段 UUID、PID 產生識別資訊、觀察到的子孫程序、保留的程序群組以及執行目錄的 Unix socket，其中也包含非 Node 的背景工作程序。主機與程序生命週期圍籬共用穩定的 `kern.bootsessionuuid`；變更舊版 `kern.boottime` 文字絕不能作為重新開機的證據。髒污的舊版收據會被保留，且只能透過明確的已封裝協調繫結至目前的 UUID。乾淨的舊版關機收據對於一般啟動仍有效；日誌組裝會保留無法比較的存活舊版寫入端。程序產生時間會透過單一共用的識別合約以 UTC 收集，供日誌復原、原生擁有者證據與推展協調使用。當其 PID 仍存活時，舊版當地時間識別資訊仍屬模稜兩可；變更觀察者的時區無法證明程序已死亡或解除更新圍籬。新的 macOS 復原計畫使用協定 2，因此較舊的復原工具會拒絕此類計畫，而非誤解 UTC 識別資訊。針對此類計畫，請使用目前的復原工具與擁有者；舊版擁有者則需要另行審查的相容復原程序。推展日誌會在標準生命週期旁保留一個為 null 的舊版產生欄位，使較舊的後端在回溯期間保守地保留存活的寫入端。與 Linux cgroup 不同，程序群組無法揭露在觀察前就已分離並重新指派父程序的未記錄程序。請提供完整的已記錄群體並獨立稽核排空作業；不完整的原生觀察結果會拒絕復原。復原作業絕不會對程序發送訊號或接管其控制代碼。請參閱 [CLI 復原程序](./cli.md#recover-after-an-execution-owner-crash)。

## 變更擁有者日誌路由 {#changing-owner-log-routing}

由目前 Omnitron 產生的 launchd 單元會同時保留結構化 stdout 與 stderr；systemd 則使用原生系統日誌。有關路徑與保留邊界的資訊，請參閱[擁有者與監督程式日誌](./observability.md#owner-and-supervisor-journals)。先前產生的 launchd 單元可能仍包含 `StandardOutPath=/dev/null`。

對於僅涉及日誌記錄的修正，請保留完全相同的擁有者執行時期、Node 執行檔、引數、環境與重新啟動原則。備份已安裝的單元，並僅變更其 stdout 目的地。在卸載工作之前先準備好回溯方案：單純修改磁碟上的 plist 並不會修復執行中擁有者的 stdout。正常停止後端與擁有者、驗證乾淨的擁有者關機收據、重新載入已修正的工作，然後還原後端與確切的應用程式清冊。確認新的 JSON 紀錄與 stderr 皆已送達目的地。如果啟動或應用程式健康檢查失敗，請正常停止候選工作，並使用相同的釘選執行時期重新載入已儲存的單元。保留資料庫與實驗資料；切勿以舊的資料庫快照覆寫新的寫入資料。若擁有者關機狀態不明確，必須進行協調，而非自動啟動第二個擁有者。

## 長期連線 RPC 用戶端 {#long-lived-rpc-clients}

當私有通訊端（socket）中斷後，後端也會重新連線至常駐執行擁有者。每次連線都會重新檢查通訊端的所有權與權限，接著在傳送保留的事件游標、確認（acknowledgment）或變更操作前驗證擁有者身分。系統絕不會自動接管不同的擁有者。觀測輪詢使用獨立的傳輸通道並設有四秒的請求期限；緩慢的監控請求不會累積被捨棄的輪詢，也不會中斷長時間執行的應用程式操作。確認失敗會觸發與觀測失敗分開的獨立診斷資訊。兩者皆會在對應操作成功後解除。

並行觀測請求會共用同一個待處理操作。啟用重播時會等待該操作完成（包含持久化與確認），而不會因為週期性輪詢已在執行而提前返回。寫入或確認失敗仍會在擁有者日誌（journal）中留下紀錄並觸發傳遞診斷；單純完成一次觀測並不足以證明已完成持久傳遞。

由 `createDaemonClient()` 回傳的用戶端以及叢集（fleet）TCP 用戶端，會在後端斷線後的下一次呼叫時自動重新連線。透過 `client.service(name)` 取得的服務控制代碼（handle）仍可繼續使用：每次呼叫都會根據目前的連線解析服務。Netron 依然負責服務探索、序列化、遠端屬性與串流傳輸。

重複或並行的 `Netron.connect(address)` 呼叫會在該執行個體上共用單一持久對等端（peer）。明確的替換操作會取消過時的排程重新連線。不同的主體（principal）或獨立擁有的連線則需要各自具備唯一 ID 的獨立 Netron 執行個體。

二進位傳輸交握具有有限的生命週期。斷線會立即拒絕未完成的連線；停止 Netron 會取消待處理的交握與重新連線計時器。來自先前連線的延遲斷線事件，無法移除具有相同身分的替代對等端。

在連線失敗時已經送出的呼叫會立即以 `TransportLostError` 拒絕，並包含其 `pendingPacketId`。這代表結果未知，而非請求逾時。**系統絕不會自動重播：**沒有收到回應並不代表變更未提交。在決定是否重新分派之前，請先檢查操作 ID 或目前狀態。由舊連線擁有的即時串流與參考（reference）必須由其取用端重新開啟。

在有序交接期間，當已受理的工作正在排空（drain）時，新的請求與任務會收到明確的 `SHUTTING_DOWN` 拒絕回應。強制斷線仍可能導致無法取得回覆。持久化日誌與指標的傳遞屬於獨立協定：日誌／寄件匣（journal/outbox）會保留原始 ID，直到確認資料庫提交完成為止，因此遺失的確認可以安全地重播。請參閱[擷取、持久化與重播](./observability.md#capture-persistence-and-replay)。一般 RPC 呼叫、即時串流與任意事件處理常式不會因傳輸重新連線而獲得持久傳遞保證。

在依賴後端替換功能之前，請先將長期執行的取用端更新為此用戶端。更新後端無法替換已載入至其他處理程序中的用戶端程式碼；保留原始服務代理的舊版取用端需要另外透過受控重啟來套用更新後的相依套件。請將該相依套件的版本與後端分開鎖定，特別是針對已註冊執行時期完整性檢查的應用程式。

## 短生命週期通訊端探測 {#short-lived-socket-probes}

Titan PM 在考慮移除舊的 Unix 通訊端檔案前會先進行檢查。作用中的連線會保持開啟，直到收到第一個伺服器問候訊息（greeting）、EOF 或達到 250 毫秒的上限；只有當舊的且無擁有者的路徑明確回傳 `ECONNREFUSED` 時才允許移除。這可避免在後端啟動期間，保留的應用程式尚未送出問候訊息前就立即關閉連線。

當連線關閉時，Netron 也會取消尚未送出的問候訊息並觀測寫入結果。預期的交握前關閉屬於偵錯事件；開啟中連線上的寫入失敗則會成為包含 `connectionId`、傳輸類型與 `phase: handshake` 的錯誤。請勿抑制所有傳輸寫入錯誤：失敗的應用程式 RPC 需要進行獨立的傳遞評估。

## 操作中斷處理 {#interrupted-operation}

在採取行動前，請先檢查原始命令的錯誤訊息與私有執行目錄。切勿列印或公開檢查點（checkpoint）內容：其中包含已解析的設定與環境變數。

| 狀態 | 處置方式 |
| --- | --- |
| 公開 RPC 中斷時需要唯讀狀態 | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` 會在不變更狀態的情況下回報階段、`previousAdoptionChecked` 與 `preparationOutcome`（`original-prepared`、`source-active`、`replacement-prepared` 或 `unconfirmed`） |
| 已就緒（prepared），原始後端尚未退場 | 執行 `omnitron backend abort /absolute/private/handoff-ID.json` 使其恢復 |
| 後端已退場或候選後端失敗；目前無存活的後端 | 執行 `omnitron backend recover /absolute/private/handoff-ID.json` 以新的紀元（epoch）還原先前的建置產物 |
| 接替者已就緒，但選擇發佈程序中斷 | `backend recover` 會驗證其建置產物、擁有者、紀元與清單，然後確認該既有處理程序 |
| 在已還原的來源發佈 `ready` 並結束後，受管理的 macOS 使用者處於 `prepared` 保留狀態 | 先執行 `omnitron --json backend recover --certified-source --check`，再執行 `--review <sha256>` 以封存未確認的保留狀態並授權同版本接續 |
| 後端標記屬於不相關的存活處理程序或原本作用中的後端 | 復原程序會拒絕接管；請進行檢查，或中止尚未退場的準備作業 |
| 擁有者已中止、清單已變更或檢查點已過時 | 系統會拒絕自動復原；請先核對實際的應用程式狀態，再規劃維護作業 |
| 日誌提交狀態不確定 | 復原程序會在準備下一個紀元前讀取持久授權（durable grant） |

復原檢查點描述的是特定一次的替換作業，而非持續更新的專案狀態備份。在發生不相關的設定或應用程式變更後，不得重播這些檢查點。

對於受管理的 macOS 使用者安裝環境，若先前後端在擁有者仍處於 `prepared` 狀態時結束，則已準備來源復原（prepared-source recovery）需要由宣告 `preparedSourceRecoveryProtocol: 1` 的替代守護程序（guardian）來執行。守護程序替換會在 `bootout` 與 `bootstrap` 之間同時驗證已結束的 PID 與已卸載的 launchd 監管狀態，並在執行 `bootstrap` 前先記錄 `started`，以確保恢復中斷的步驟時絕不會重複發出 `bootout` 或 `bootstrap` 呼叫。在持久保留狀態下，守護程序僅會取消確切的原始未提交票證（ticket），並使用其持久化的 `controllerId` 請求單一替代票證，而不是重試遺失的確認。

在 `preparedSource` 交接時驗證已復原的基礎設施時，凍結且逾時的 Docker 健康探測（`exitCode: -1`）僅能在具備完全相同的容器 ID、`startedAt`、執行中／健康狀態以及嚴格遞增的時間戳記時，才能由後續通過的探測（`exitCode: 0`）取代。`omnitron backend installation --recovery` 會將環境檢查與寫入器檢查分開，並回報確切的 `stateMismatch` 類別（`readiness`、`probe-identity`、`probe-time`、`state` 或 `missing`）。在 `--certified-source` 接續期間，僅當應用程式成員資格、世代（generation）、監看（watch）與工作程序數量相符，且原生基礎設施接管重新驗證通過時，才允許進行工作程序集區輪替（worker pool rotation）。

## 診斷與存取控制 {#diagnostics-and-access}

`omnitron status --json` 包含 `execution` 欄位；`omnitron backend status --json` 則回報擁有者 PID／身分、控制器紀元、階段、觀測經過時間與阻礙項目。缺少擁有者連線會使應用程式狀態成為未知。後端不會因為控制通道失敗而推斷應用程式已停止。`execution.connection` 會回報 `connected`、`unavailable` 或 `owner-changed`、最後一次成功觀測的時間戳記以及具體錯誤。即使失敗的請求尚未返回，超過五秒的觀測仍會視為不可用。若無法讀取應用程式清單，`omnitron backend status` 會改用獨立的控制狀態端點。Console 的 Settings → General 會顯示相同的連線資訊與獨立監管守護程序 PID；其狀態列會將保留的應用程式計數標示為過時（stale），並獨立檢查後端的可達性。

當擁有者與後端皆包含 `df0cf685` 時，例行狀態輪詢與交接檢查會交換處理程序身分、健康狀態與事件游標。請求應用程式的近期輸出時會依需求讀取其尾端內容。在滾動升級期間，較舊的對等端會繼續使用完整清單。一般的 `omnitron logs` 命令仍會讀取已擷取的紀錄，包含保留的歷史紀錄。

擁有者的有限即時觀測緩衝區可保留 10,000 筆事件，它並非持久日誌封存庫。已更新的擁有者／後端配對會在私有 SQLite 日誌中擷取完整的應用程式紀錄，並僅在資料庫提交與檔案投影完成後才確認確切的 ID 與內容。`capture: legacy-owner` 用於識別較舊的揮發性路徑，其即時日誌訊息可能會被截斷至 4,096 個字元；僅更新後端無法修復此問題。未確認的即時觀測可能會在替換後重播，且緩衝區溢位仍會維持為可見的診斷資訊。請使用[資料寫入狀態](./observability.md#interpreting-diagnostics)與複寫回條，獨立於即時緩衝區之外評估持久傳遞狀態。

人類檢視者（viewer）、操作員（operator）與管理員（administrator）角色，以及明確的網格觀測者（mesh observer）身分，皆可讀取後端狀態。建置產物啟用需要本機管理員 Unix 通訊端。HTTP 管理員無法取得該私有控制位址。Netron 會針對呼叫者的身分強制執行方法原則。本機 CLI 會在 Unix 通訊端上使用作業系統授權的管理員身分。Console 則在 HTTP 與 WebSocket 上使用已登入的帳號。可執行的建置產物路徑僅會透過本機管理介面受理。

本機應用程式拓撲會保留在擁有者中。公開後端傳輸會在更新期間重新連線。直接存取先前在背景服務 Netron 傳輸上公開之應用程式服務的外部取用端，不會自動轉送至擁有者；在啟用常駐執行前，請先驗證這些整合。

`OMNITRON_HOME=/absolute/instance` 可為測試或獨立設定的執行個體選取隔離的背景服務狀態目錄。Console 容器具有執行個體專屬的名稱與所有權標籤；預設執行個體會保留 `omnitron-nginx`。舊版容器必須先透過其設定掛載點證明所有權，才能被替換或停止。關閉未啟用 Console 的執行個體時，絕不會移除 Console 容器。應用程式路徑與堆疊基礎設施不會被重新對應；仍需要設定不同的接聽器與基礎設施組態。請勿透過變更 shell 的 `HOME` 來隔離背景服務。

## 升級受管後端機群 {#upgrade-a-fleet-of-managed-backends}

獨立控制器最多可在 128 部已註冊、且具備獨立 systemd 監督的遠端 Linux 伺服器上，散發並啟用 Omnitron 後端。所有目標皆須具備已固定的 SSH 主機金鑰、狀態正常的執行擁有者，以及宣告 `kernelHandoff@1` 的守護程式。控制器會依請求順序更新伺服器，並在聯繫下一部伺服器進行啟用前，先驗證每次交接。應用程式處理程序會維持在原有的擁有者之下。

機群規劃會在每個節點上執行候選版本一般的 `backend upgrade --check`。因此，CLI、Console 與本機升級皆採用相同的擁有者合約、經證明的資料庫範圍及遷移相容性規則。獨立工作節點會檢查其 SQLite 登錄檔；控制器或已納管的工作節點則會一併檢查 PostgreSQL 登錄檔。相容的總和檢查碼中繼資料需要能驗證該資料的守護程式。實際的結構描述變更仍需透過獨立的資料庫轉換來執行；機群不會套用遷移，也不會繞過守護程式的拒絕。監督程式在套用已審查的計畫時，會重新驗證候選身分與線上身分。

對於較舊的守護程式，請在維護時段之前先於原生 Linux 上驗證其轉換。可在隔離的原生主機上執行儲存庫測試治具，或使用 **Qualify a managed backend handoff** 工作流程，並提供完整的服務中提交、候選提交與確切的目標 Node 版本。從已驗證的本機來源進行資格驗證時，不需要發布至 GitHub 或 npm。結果必須明確識別受測的確切構件與執行時期角色；僅在容器內進行的測試不足以驗證原生服務監督。該測試會啟動應用程式、替換守護程式、驗證擁有者身分，並在檢查應用程式請求與日誌的同時，演練後端更新與回滾。
完整的原生情境會先升級守護程式，接著在該守護程式下驗證後端替換與回滾、當機復原，以及協調器中斷時的守護程式回滾。獨立的 `--backend-only` 情境則會刻意保留原始守護程式，並僅驗證該較窄範圍的操作。

相同的原生測試治具也可透過 `--owner-roundtrip` 驗證執行擁有者替換。它會確認已審查的覆蓋範圍內僅包含其私有的計數器應用程式且沒有其擁有的容器，然後使用一般的摘要繫結堆疊停止流程。此操作同樣適用於保留的舊後端與候選版本；此測試治具並不驗證獨立的基礎設施保留擴充功能。它會確認舊擁有者乾淨關機、透過公開 CLI 選取候選版本，並重新啟動專屬的測試作業系統服務。在明確啟動前，堆疊必須保持停止狀態。測試治具會針對回滾重複此序列、精確比對現有的遷移日誌（journal），並檢查每個已記錄的測試處理程序是否皆已結束。在兩次擁有者變更期間，生產者日誌會與持久化的 SQLite 日誌資料列進行比對：時間戳記與多行文字必須完全一致，不得有遺漏或重複。每個私有 Linux 擁有者／守護程式服務（包含其子處理程序）皆受限於 2 GiB 記憶體、單一 CPU 與 128 個工作。此情境在實際安裝中需要暫停應用程式；成功的後端交接並不等同於通過擁有者替換驗證。

執行擁有者、守護程式與服務中的後端可以使用三種不同的執行時期。請獨立觀察每個角色，並使用 `--initial-guardian` 與 `--initial-backend` 驗證確切的組合；若省略兩者，預設皆使用擁有者構件。回滾會還原每個原始角色。例如，從儲存庫根目錄執行：

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

若要透過相同的擁有者替換來演練開發堆疊與已固定的應用程式版本，請在指令中加上 `--application-sdk <installed-package>` 與 `--application-sdk-commit <full-sha>`。請從已審查的應用程式版本取得該 SHA。在建立服務前，測試治具會驗證已安裝的套件名稱、乾淨建置戳記與提交。結果會連同執行擁有者的提交與構件雜湊，一併記錄應用程式架構的提交。這可支援獨立於控制器之外發布的應用程式 SDK。

請使用針對主機及其確切 Node 版本建置的密封拋棄式構件。測試治具會使用私有應用程式資料以及專屬的 launchd／systemd 工作。Linux 需要具備建立其隔離系統服務的權限。原生的 GitHub 驗證包含使用所選前一版本與候選版本進行的擁有者替換與回滾；單獨設定版本的服務中擁有者，在啟用前仍需檢查其確切的角色組合。

對於需要 MASTER 控制器的專案，請搭配 `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json` 使用相同的測試治具。這是與 `--owner-roundtrip` 及 `--backend-only` 不同的獨立模式。該 JSON 檔案必須為本人所有、屬於一般檔案、權限為 0600，且包含明確的 `port` 與 `httpPort` 值。請準備獨立的本機迴路（loopback）PostgreSQL 資料庫，並將其 URL 作為 `OMNITRON_DATABASE_URL` 傳入。該情境會匯出 `managedMasterScenario(context)`，使用 `context.createClient()` 存取公開服務，透過 `context.track(...)` 註冊其子 PID，且僅在斷言全數通過後才傳回 `{ success: true }`。共用測試治具負責管理原生擁有者／守護程式的生命週期與清理作業；該情境不得另行啟動匿名背景服務或重複執行遷移。外部資料庫／儲存空間測試治具仍由呼叫端負責。明確設定的 Unix `DOCKER_HOST` 會轉送至原生執行時期，同時清除互相衝突的 Docker context／TLS 選取器。

測試治具的作業系統單元檔案會以獨佔方式建立，並依身分、內容與權限進行追蹤。經過檢查的守護程式計畫僅授權其確切的替換項目；清理作業會拒絕遭到調換的檔案。即使設定或轉換過程發生中斷，這仍能保護無關的服務。這些屬於隔離的驗證工具，而非替代的正式環境啟用路徑。

失敗的可用性探測會記錄其轉換階段、各自獨立的 HTTP 與擁有者 RPC 結果及耗時、傳回的處理程序身分，以及觀察器的事件迴圈延遲。請檢查執行輸出中的 `availability-probe-failed`，以及保留之測試治具目錄中的 `probe-failures.jsonl`。應用程式也會回報測試治具預期日誌證據的慢速寫入。即使後續階段失敗，`availability-final` 與保留的 `availability-summary.json` 仍會保留探測計數。中斷的協調器會將其 stdout、stderr 與終止錯誤保留於 `coordinator-result.json`；其 180 秒的檢查點預算包含完整的構件驗證。子處理程序失敗會立即回報，而不會當作就緒狀態重試。HTTP 與 RPC 探測期限維持不變。即使生命週期轉換成功，可用性失敗仍會拒絕驗證通過；完整的日誌保留則屬於另一項獨立檢查。
請使用[守護程式轉換程序](#updating-the-guardian)進行一次性安裝。唯有在守護程式支援該協定後，才能開始機群交接。第一個管理執行時期必須透過個別驗證的原生路徑安裝，而非要求較舊的守護程式執行不支援的機群交接。

### 將批次發布至控制器 {#publish-the-batch-to-the-controller}

針對機群中每一種不同的 Linux 架構與確切的 Node 版本，建置並驗證相同的乾淨 Git 提交。在控制器的背景服務帳號下匯入密封目錄。發布管線可為每種變體執行一次此步驟，多部伺服器可重複使用同一個建置。

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

私有目錄會記錄來源提交、目標平台與 Node 版本、執行時期 SHA-256、壓縮封存檔 SHA-256 以及位元組數。重複匯入相同建置是安全的。若相同提交與目標對應到不同的執行時期，則必須先解決建置不一致的問題。發布者無須執行內含的 Node 二進位檔，即可受理跨架構建置。只有本機發布者能提供檔案系統路徑。

接收節點會在解壓縮前驗證封存項目，並在驗證密封執行時期雜湊前還原每個已驗證一般檔案的權限。即使服務使用 `umask 077`，可執行位元仍會保持不變；接收端不會變更整個處理程序的遮罩。特殊模式位元、群組／其他使用者可寫入的項目、指向已驗證封存結構之外的連結，以及擁有權變更皆會被拒絕。散發作業既不會變更所選的執行時期，也不會啟動後端。

### 散發、審查與啟用 {#distribute-review-and-activate}

若要先進行金絲雀部署再推廣至正式環境，請將範例替換為實際的 40 字元提交與已註冊的節點名稱。若未指定節點引數，控制器會依名稱順序選取所有已註冊的遠端節點。本機控制器則有其專屬的交接程序。

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

對於排程視窗內已驗證的批次，可透過單一指令請求散發、驗證與啟用。

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

使用 `--stage` 時，控制器會將每個服務中的執行時期對應至確切的目錄變體，透過已納管的 SSH 連線進行傳輸，並要求接收端安裝架構予以驗證及儲存。暫存作業會保留目前啟用的選取項目。若省略 `--stage`，則會檢查已透過 `omnitron backend install <runtime>` 安裝的建置。只要有任何單一目標受阻，便會阻止整個計畫的啟用。成功的計畫會記錄確切的回滾構件、候選版本、目前選取項目的修訂版、後端 PID、擁有者與應用程式清冊。它也會繫結有效的組態摘要，以及確切的備份操作 ID 與修訂版。在套用前，CLI 與 Console 會顯示這些取消權限；已完成的備份封存檔則會予以保留。

在 Console 中開啟 **Nodes → Managed backend updates → Plan update**。選擇目錄提交，並依金絲雀順序選取伺服器，或明確選擇 **All registered remote nodes**。空白的選取並不會授權整個機群。如果需要散發，請啟用 **Stage from controller catalog**。審查各伺服器的結果，然後選擇 **Apply reviewed plan**。Nodes URL 中的 `?rollout=<plan-id>` 與 `fleet rollout status <plan-id>` 指向同一個持久化操作。CLI 與 Console 會顯示整體批次狀態與每個目標的結果。若準備階段受阻，請在 Console 中檢查受影響的目標，或在 `omnitron --json fleet rollout status <plan-id>` 中查看其 `data.targets[].reason`。該原因會說明失敗的檢查項目。例如，若守護程式回報有操作正在進行中，請先檢查該操作，再準備新的計畫。原始收據仍可透過其 ID 存取。

進階工作區來源套件組合面板會回報另一個獨立的舊版操作。在每次成功交接後，控制器會檢查應用程式就緒狀態與擁有者身分，然後繼續下一部伺服器。如果您的驗收程序還要求複寫浮水印推進、公開交易成功或由操作人員檢視結果，請為金絲雀節點使用單一計畫。待該項檢查完成後，再為其餘伺服器提交第二份計畫。管理工作階段可以準備、啟動並調節漸進部署。讀取存取權限則可讓操作人員與檢視者追蹤進度。每項伺服器操作都會重新檢查發起管理員的權限。

正常的集區輪替可能會在驗證後變更 PID 或清冊摘要。如果尚未開始派送，請建立新的計畫並審查其最新的身分。請保留原始收據供稽核之用。過時拒絕並不代表已發生啟用或已執行回滾。開始派送後，請檢查原始 ID。先追蹤仍在執行中的操作，並在建立下一個計畫前，先調節結果不明確的狀態。

自動復原會遵循繼任者已證實的控制器授權，並保留已審查的組態。其取消清單為空：回滾無法取消在原始審查之後才啟動的備份。新的作用中嘗試必須先完成，回滾才能進行排空。缺少已審查備份准許的歷史計畫仍可供讀取，但無法啟用；請針對目前協定準備新的計畫。

### 還原已接受的節點 {#reverse-an-accepted-node}

使用新的計畫 ID 還原已成功接受且健康的目標。明確指定剛好一個節點，並使用其先前的完整來源提交（commit）。由於其保留的執行時期已經安裝，因此省略 `--stage`。

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

在套用前先檢查 JSON。確認剛好有一個就緒目標，且擁有者身分與 PID 均未變更。其 `previous` 必須與已接受的執行時期相符。其 `candidate` 必須與正向簽收（forward receipt）中為該節點儲存的完整 SHA-256 相符。JSON 會公開完整的雜湊值。

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

如果就緒狀態已經降級，請停止後續更新並檢查選取狀態、擁有者與清單（inventory）。請先協調（reconcile）不確定的簽收。協調作業僅觀察結果而不會將其還原。遭到拒絕的還原計畫需要另行審核的隔離復原（fenced recovery）程序。

### 追蹤批次作業或復原中斷的交接 {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

規劃階段會在驗證資格（qualification）持續進行時先回傳一個 ID。使用 `--apply` 時，CLI 會等待驗證完成後再提交經過審核的身分。自動化作業請使用 `--json`，而當呼叫端需要冪等（idempotent）規劃時請使用 `--request-id <uuid>`。相同的 ID 會繫結所請求的提交、節點選取與暫存（staging）選項。提交後關閉用戶端，已接受的工作仍會留在控制器上執行。

當啟用失敗時，控制器會停止分派後續節點並記錄觀察到的結果。在分派之前，遭到拒絕會使現有運行個體（incumbent）維持原位。處於 `failed` 狀態的目標可能代表原始執行時期、PID 與選取修訂版本均未變更。而處於 `rolled-back` 狀態的目標則需要有「曾經啟用，隨後回復至所釘選之先前執行時期」的證據。僅看到先前的產物（artifact）並不足以證明發生過回滾。

當 guardian 仍可驗證所有權時，就緒檢查失敗的已確認候選者可以被交還。先前已成功的節點會保留其已接受的版本。因此，一個批次的狀態可能為 `failed`，同時較早的目標為 `succeeded`，而較晚的目標則從未被分派。CLI 與 Console 會保留這些逐一目標的結果，包含在後續讀取無法使用時的權威協調結果。

分派後的 `uncertain` 簽收會阻擋新的部署，直到協調作業檢查即時證據為止。協調作業僅會觀察節點，不會重播交接流程或修復不健康的應用程式。如果無法證明身分，該操作就會維持不確定狀態。在審核終止結果後，請為任何剩餘節點建立新的計畫。

經選舉產生的多控制器叢集需要跨領導者（leader）的接收端隔離機制（fencing）；此工作流程在該設定下會拒絕分派。升級執行擁有者、變更 Node 版本或套用結構描述（schema）變更，每一項都需要經過單獨驗證的轉換程序。本機 Console 容器則遵循其控制器的發佈程序。

### 服務單元檔案保存 {#service-unit-file-preservation}

Systemd 復原作業會保留經審核之服務檔案的擁有者與權限位元，即使在受限制的程序 umask 下亦然。它會寫入一個獨佔的暫存一般檔案、將其資料寫入磁碟（flush）、重新檢查原始身分與內容，接著以原子方式（atomically）取代該檔案並將其目錄寫入磁碟。若任一路徑存在符號連結（symlink）或發生並行變更，該作業會拒絕取代，而不會跟隨該連結。
