---
id: "zh-tw/omnitron/backend-handoff"
slug: "/zh-tw/docs/omnitron/backend-handoff"
title: "後端替換"
description: "在常駐擁有者保留應用程式程序的情況下替換控制平面。"
locale: "zh-tw"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "f0c68dd51b8c6066"
---

# 後端替換 {#backend-replacement}

常駐執行會將後端與擁有應用程式的程序分離。`omnitron backend upgrade` 會在常駐擁有者保留應用程式 PID、集區（pool）、本機拓撲路由、監看程式與磁碟記錄擷取的情況下替換後端。CLI 與 Console 的請求會在替換期間暫停，並在完成後重新連線；這並非不中斷的控制平面可用性。

常駐執行在 POSIX 上為選擇性啟用（opt-in）。它支援非受管運作，以及針對執行擁有者與後端守護程式（guardian）使用獨立的作業系統服務。舊版的單一服務配置會遭到拒絕：分離子程序並無法建立獨立的服務擁有權。替換擁有者或其 Node 執行時期仍然需要應用程式維護時段。

若要透過視覺化方式了解擁有者、守護程式、節點拓撲與 Console 術語，請先參閱[架構指南](./architecture.md)。

## 選擇更新機制 {#choose-the-update-mechanism}

| 用途 | 進入點 | 邊界 |
| --- | --- | --- |
| 更新本機監督、Console 與已記錄的堆疊 | `runtime update prepare` / `apply` | 檢閱完整的本機計畫，並可能會重新啟動其列出的應用程式；請參閱[本機執行時期更新](./cli.md#local-runtime-updates)。 |
| 替換本機常駐後端 | 透過其本機監督程式執行 `backend upgrade <sealed-dist>` | 保留擁有者與應用程式程序。Fleet 無法更新發起它的控制器。 |
| 替換遠端受管後端 | `fleet rollout` 或 Console 的 **Nodes → Managed backend updates** | 使用封裝建置（sealed build），並在 CLI 與 Console 之間共用單一持久化的憑證記錄（receipt）。 |
| 引導較舊的獨立守護程式 | 原生 `backend guardian prepare` 與經過檢閱的 `apply` | 在使用 `kernelHandoff@1` 之前進行的獨立合格驗證時段。會保留選定的後端與擁有者。 |
| 替換耦合主機的工作區套件組合（bundle） | `fleet upgrade` 或 Console 的 **Advanced · workspace source bundle upgrades** | 使用舊版主機／應用程式合約，且可能會重新啟動應用程式。獨立受監督的主機必須使用受管後端路徑。 |

從耦合背景程式（daemon）首次轉換為獨立擁有者時，仍然需要應用程式維護時段。Fleet 計畫與守護程式更新都無法將應用程式擁有權轉移給新的擁有者程序。

針對本機執行時期更新，`prepare` 所記錄的每個應用程式健康狀態在 `apply` 與最終驗收期間都會維持為驗收底線；回溯執行時期成品（artifact）驗證會與取用者 SDK 及原始碼監看檢閱重疊進行，使保留的成品無需序列排隊即可維持已驗證狀態。重新檢查時若健康狀態惡化，會在准入（admission）或程序變更前拒絕更新，並完整保留已檢閱的計畫。單純健康狀態變好並不會改變檢閱摘要（digest）。世代（generation）、組態、執行時期角色與基礎架構檢查仍會套用；工作程序輪替仍可能使已檢閱的世代或清冊失效。

最終驗收會在單一觀察期限內涵蓋所有角色、應用程式就緒狀態、原始碼監看、保留的啟動項目、Console 與原生基礎架構。暫時性的啟動就緒狀態不同於衝突的擁有權與未知結果。逾時或遺失的觀察會保留未確認的憑證記錄；請使用 `runtime update reconcile <digest>` 來驗收已完整觀察到正在提供服務的候選對象，而無需再次重新啟動。有關復原決策與指令，請參閱[本機執行時期更新](./cli.md#local-runtime-updates)。

原生服務安裝會在後端 RPC 就緒前返回。在受檢閱的啟動觀察期間，JSON `status` 會回報 `DAEMON_UNAVAILABLE` 與結構化的缺失狀態（`stopped`、`stale`、`silent` 或 `unknown`）。前三者在共用期限內會維持待定（pending）；未知的傳輸失敗與衝突的身分識別則會停止驗收。缺少 RPC 絕不會被視為成功或啟動另一個擁有者的許可。

在目前的 `main` 上，冷啟動（cold startup）會透過與明確 CLI 指令相同的生命週期服務來擁有 Console 的建立權。經過檢閱的計畫會選擇更新的目標 Console，以及用於還原的精確前一個 Console，即使暫時性復原後端具有不同版本亦然。先前已停用的 Console 會維持停用狀態。執行時期更新會觀察此結果，而非啟動相互競爭的 `webapp start`。熱後端交接（warm backend handoff）則會保留正在提供服務的 Console。當復原需要來自不同發行版本的 Console 資產時，冷啟動程式必須宣告 `coldConsoleProtocol: 1`。復原會在停止候選對象前驗證該能力與保留的 Console 成品；較舊且不支援的啟動程式會保留憑證記錄與程序以供檢查。

當後端從未就緒時，復原也必須能夠運作。`xec update local-stage` 會建置並安裝封裝的修復 CLI，而無需選取它或要求正在提供服務的後端。此 CLI 可以還原較舊的精確憑證記錄，而無需啟動自身的執行時期。在 macOS 上，一條狹窄的復原路徑會獨立驗證空白、閒置、無人認領的候選擁有者、其守護程式、選定的成品以及原生程序證據。它會在停止該正在退場的擁有者服務前記錄該擁有者，然後使用原始計畫的還原程序。若仍有運作中的後端、應用程式、工作程序、待定作業或未知的程序身分識別，便會拒絕此路徑。憑證記錄絕不可手動編輯，且正常的服務中後端復原檢查仍維持啟用。

本機更新備份准入會在後端替換與還原期間遵循持久化的原生憑證記錄。排程會在持久化終止憑證記錄（terminal receipt）後繼續執行，無需額外的釋放通知。未知的備份作業會保留其資源宣告；已完成的執行時期更新不會解決這些宣告。

請驗證執行中的更新工具是否實作了此合約，並檢查獨立觀察到的執行時期角色；單純準備或安裝成品並不會啟用它。

## 擁有者相容性 {#owner-compatibility}

相容的 RPC 封套（envelope）並不代表相容的生命週期行為。封裝的後端會宣告其所需的擁有者合約；擁有者則會宣告其實作的合約。目前的 `stackControl@1` 合約包含持久化的堆疊意圖、准入柵欄（admission fence）與已確認的程序終止。堆疊停止與啟動准入涵蓋相同的完整堆疊前綴，包括具有舊版巢狀名稱的保留應用程式。當其父堆疊設有柵欄時，監看與復原便無法重新啟動此類應用程式。

選用的 `executionScopes@1` 擁有者合約會為 `{ project, stack, application? }` 重複使用該持久化機制。私有 Netron 操作 `inspectExecution`、`stopExecution` 與 `enableExecution` 會將應用程式停止繫結至其啟動世代與父堆疊修訂版。子柵欄在擁有者重新啟動後依然存在；啟用父堆疊無法清除它。若要恢復子項目，必須具備其觀察到的意圖修訂版。已安裝堆疊的復原會在啟動任何程序前拒絕個別設有柵欄的子項目。較舊的擁有者在進行 RPC 或復原狀態變更前即會遭到拒絕。

此合約屬於擁有者原語（primitive）。公開的具名 `stop` 操作仍會控制目前的執行，而不會提交此持久化子柵欄；因此不得用它來承諾開機復原後的排除狀態。此外，Console 或 CLI 也沒有可將單一應用程式在其工作樹與發行版本之間切換的選取器。啟用它需要進行擁有者轉換，獨立於後端更新之外。在降級擁有者之前，請明確協調子柵欄：舊版擁有者無法理解這些柵欄。

選用的 `stoppedStackReconciliation@1` 合約允許明確的本機堆疊啟動來協調已停止堆疊的完整應用程式圖譜，無論其來源是選定的發行版本還是已註冊的開發組態。擁有者會驗證目前的父修訂版、每個保留的世代，以及是否沒有作用中的程序控制代碼。它會撤銷過時的原始碼監看，並僅退役（retire）選定圖譜中不存在的註冊項目。記錄、發行封存檔、基礎架構與其他堆疊則保持不變。停止與協調共用單一進行中的執行邊界；平行啟動無法重新開啟該堆疊。

控制器會在持久化停止柵欄後方提交其現有的 SQLite 發行版本選取結果。寫入失敗、回覆遺失或監看程式失敗會讓堆疊維持設有柵欄的狀態，以供檢查與明確的重試或回溯。自動開機／恢復絕不會退役保留的註冊項目。此合約對於後端交接為選用項目；較舊的擁有者會繼續支援未變更的堆疊成員資格，並在控制器變更選取結果前拒絕圖譜變更。更新擁有者本身仍然需要應用程式維護時段。請參閱[變更本機堆疊的應用程式](./releases.md#changing-a-local-stacks-applications)。

在規劃啟用前，請使用**候選者的 CLI** 執行 `backend upgrade <sealed-dist> --check`。它會在委派給守護程式或排空（drain）後端之前，驗證選定執行個體的擁有者身分識別與合約。此檢查會在準備交接前再次執行，且候選者會在取得控制權前獨立驗證其擁有者。沒有能力宣告的較舊擁有者無法滿足新的需求。版本不符也會遭到拒絕；較大的版本號不會被假設為具備向後相容性。

`backend status --json` 會公開 `execution.ownerCapabilities`。缺少此欄位代表後端未回報這些合約；空物件則代表其擁有者未宣告任何合約。`handoffSupported: true` 描述的是轉移機制，而非與未來每個後端的相容性。若缺少必要的合約，請保持目前後端執行，並透過應用程式清冊、就緒預算與回溯機制來準備受控的擁有者轉換。切勿透過替換作用中檔案或變更已宣告的能力來繞過此拒絕機制。

候選者預檢（preflight）具有 30 秒的期限。失敗時會保留結構化的 `BACKEND_PREFLIGHT_*` 代碼，其中包含執行時期雜湊、子程序 PID、經過時間、最後回報的載入階段、結束狀態與受限的 stderr。CLI JSON 會保留透過 Netron 傳遞的相同錯誤詳細資訊。載入進度訊息僅供診斷之用：准入仍需要成功的協定回應。階段為 `not-reported` 的逾時表示未收到任何有效進度；它並不能確立特定原因，也不構成啟用候選者的正當理由。

熱更新需要正在提供服務的後端及其守護程式具備 `backendHandoffReviewProtocol: 1`。`--check --json` 會傳回一個唯讀准入，其中包含控制器身分識別、有效組態摘要與精確的備份嘗試次數。當復原為 `pending` 時，它可以檢查已知擁有的備份；但它不會發布就緒憑證、取消工作或授權退場。未知的結果、還原與外部作業仍會封鎖檢閱。

獨立的 `backend upgrade` 屬於立即操作：它會在該次叫用中取得新的准入。單獨執行的 `--check` 是檢查操作，而非已儲存的核准。Fleet 與 local-sync 計畫則會在多次呼叫之間保留其經過檢閱的准入。

套用准入會使用備份作業日誌的比較並交換（compare-and-set）修訂版檢查。已完成的檢閱嘗試會直接觀察而不會重播。新的嘗試或已變更的作用中修訂版則需要新的計畫。排空後，控制器會凍結其檢查點，並將登錄檔、有效定義、已解析的基礎架構宣告與原生 ID、執行環境、擁有者授權及應用程式清冊與檢閱結果進行比較。
候選者會在退場前針對該精確的凍結檢查點檢查原生基礎架構。遺失的準備確認（prepare acknowledgement）不會重試：請繼續前先檢查原始票證與檢查點。

## 首次轉換 {#first-transition}

在規劃更新之前，請先執行 `omnitron backend status --json`。`mode: coupled` 表示後端直接擁有其工作程序（workers）。這些執行中的分支程序（forks）與執行緒（threads）若不改變其生命週期，便無法轉移至另一個父程序。**首次轉換需要進行一次受控的應用程式重新啟動。**升級命令會在排空或停止任何項目之前，拒絕舊版常駐程式（legacy daemon）。

在核准的維護時段期間，請保留目前的組態、專案註冊資訊、執行中清冊以及先前的建置。將下列內容合併至現有的常駐程式組態中；切勿取代其驗證或存取設定：

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

該目錄必須屬於常駐程式使用者、權限模式為 `0700`，且路徑長度必須夠短以容納 Unix socket 路徑（產生的最長 socket 路徑必須在 100 位元組以內）。檢查點與 socket 使用 `0600` 權限。組態必須可序列化；可執行的掛鉤（hooks）應放置於應用程式啟動（bootstrap）模組中。

從已封存的後端構件（artifact）啟動，並驗證應用程式的健康狀態、就緒狀態（readiness）、子程序 PID、集區成員資格以及已註冊執行時期的完整性。應用程式啟動工作程序會使用其應用程式已安裝的 Omnitron 配接器（adapter）與 Titan 執行個體，在獨立於後端相依性樹狀結構的情況下保留 DI 識別（類別模組進入點也會在 `afterCreate(app, RootModule)` 中收到確切載入的 `RootModule` 建構函式，而受信任的擁有者會透過 `@omnitron-dev/omnitron/storage-bootstrap` 附加專用的單一宣告（single-claim）儲存體執行器）。不相容或遺失的配接器會被拒絕並回傳明確錯誤。

## 建置與封存 {#build-and-seal}

請在獨立的簽出（checkout）或暫存（staging）目錄中進行建置與測試。切勿在執行中的應用程式底下重新建置相依套件。原始碼樹狀目錄必須保持乾淨，且後端必須包含有效的 `BUILD.json`。

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

封存器（freezer）會將已安裝的執行時期相依性閉包與目前的 Node 可執行檔複製到由執行個體帳號擁有的新目錄樹中（以 4 路並行方式複製已編號的套件，同時保留 Node 22 二進位檔並拒絕合併至既有的根目錄），重寫構件內的套件連結，並將檔案雜湊值記錄於 `RUNTIME.json`。它不會執行任何安裝腳本、套件升級或網路操作。選用的 `package=compiled-package-directory` 引數可用於指定明確建置的工作區套件；其版本必須與已安裝的相依圖相符。請保留目前封存的構件以便回溯（rollback）。若套件包含 Console，其完整輸出必須位於 `webapp/dist/index.html`；不完整的 `webapp` 目錄將會被拒絕。無頭（headless）套件則省略此目錄。請在封存前納入前端資源，而非修改已安裝的構件。

啟動該版本時，請使用該構件的 Node 可執行檔與 CLI：

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## 永久安裝與冷啟動 {#permanent-installation-and-cold-start}

`backend upgrade` 會在排空後端之前，將候選版本與回溯版本同時安裝至執行個體的永久存放區。每個目錄皆依其完整的 SHA-256 雜湊值定址於 `$OMNITRON_HOME/runtime/releases/` 底下。複製過程絕不會移動或重寫執行中的版本。複製後的 Node 可執行檔、後端與相依性閉包會在發布與執行前重新驗證；若已存在內容不同的目錄，將會被拒絕。

啟動選擇器（startup selector）會以交易方式儲存在 `runtime/state.db` 中，使用現有的常駐程式狀態存放區並具備完整的 SQLite 耐久性。它會記錄目前版本、先前版本、選擇器修訂版次，以及一個獨立釘選（pinned）的啟動器版本。獨佔式安裝租約（installation lease）可防止並行升級程式或選擇器互相衝突；已終止安裝程式的租約可予以復原。冷啟動會共用該租約，直到常駐程式完成初始化為止，藉此消除版本選擇與 PID 檔案之間的競爭條件。

首次升級成功後，請使用穩定的進入點：

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

若使用不同的 `OMNITRON_HOME`，啟動器會位於該執行個體的 `runtime/bin` 目錄中並保留該執行個體路徑。它會跟隨所選取的版本，並使用該版本自身的 Node。一般的背景分離（detached）與前景（foreground）啟動路徑也會遵循此選擇器。若所選取的構件遺失、遭到修改或不相容，系統會回報錯誤，絕不會隱式退回至原始碼簽出目錄。

前景啟動會在初始化完成後釋放安裝租約，同時保持常駐程式程序執行。轉發至所選執行時期的啟動器會等待該程序結束並保留其結束狀態碼。原生 CLI 驗證涵蓋背景分離啟動、已安裝的前景啟動以及從另一個執行時期轉發啟動，包括 RPC 關閉與對已在執行中的常駐程式進行重複呼叫。

若要在後端與執行擁有者（execution owner）處於停止狀態時準備安裝：

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` 僅執行複製與驗證。`select` 會拒絕正在執行的後端或擁有者、未完成的啟用作業，以及不相容的遷移轉換。對於正在執行的常駐安裝，請使用 `upgrade`。選取版本並不會重播舊的交接檢查點：一般的冷啟動會讀取目前的專案登錄檔與組態。若執行中的擁有者仍有現存應用程式，仍需進行經過驗證的復原作業，而非啟動時調節（startup reconciliation）。

啟用意圖會在舊版本退場前持久化寫入；選擇器僅在公開就緒檢查與應用程式識別檢查通過後才會提交。若協調器終止或發布失敗，未完成的啟用作業將會阻擋冷啟動。`backend recover` 可以在不啟動第二個控制器的情況下驗證並確認已就緒的接替者；否則，在確認後端已不存在且擁有者清冊未變更後，它會還原已驗證的回溯版本。處於此狀態期間，系統管理診斷與復原功能仍可透過穩定的啟動器存取。成功啟用後，該已驗證的管理版本會成為復原引導版本（recovery bootstrap）；失敗的候選版本無法將其取代。之後若回溯至舊版，仍會保留該具備能力的管理版本。

`execution/active-backend.json` 仍作為診斷收據之用。安裝資料庫才是啟動選擇器。系統不會自動刪除版本：請保留所選版本、回溯版本與啟動器版本，以及仍被任何擁有者或應用程式使用的所有構件。特別需要注意的是，安裝永久後端並不會將已在執行中的擁有者從其原始構件重新定位。

## 替換後端 {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` 會在不排空請求的情況下，同時驗證候選成品與回滾成品。只要存在保留的基礎設施（包含保留的專案簽出閘道世代），替換程序就會在委派給現有 guardian 之前，驗證候選與回滾**兩者**的接管，並在退役前再次比對凍結的檢查點，透過具型別的問題代碼（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、`probe-unverified`、`probe-pending`、`peer-unverified`、`peer-healthy`）區分容器與同儕節點的拒絕原因。在對未變更且完全匹配的執行中配置進行啟動後驗收期間，`probe-pending`（仍處於健康狀態之世代上過時或失敗的原生探針）會在觀察期限內延後驗收，而不是立即判定失敗。`omnitron backend select <sha256> --check` 另外支援 `--check-return <selected-sha256>`（與 `--schema-plan` 不相容），可在單一次唯讀檢查（`returnCheck`）中驗證部署與返回執行時期、雙向遷移以及即時冷啟動基礎設施預覽；當支援直接冷 A→C 替換時會回報 `directPairRestartProtocol: 1`，針對在切換擁有者之前需要重新傳遞或檢查回執的使用者服務控制器受管應用程式，則會回報 `infrastructure.ownerActions`（`redeliver` / `inspect-receipt`）。`omnitron --json backend install` 在管理接收端安裝時會回報 `receiverRetentionProtocol: 1`，且當複製前保留空間檢查在複製前拒絕操作時會發出 `RuntimeCopyRefused`（`kind: 'runtime-copy-refused'`）。啟用階段會在退役前重複執行驗證。預設會拒絕已變更的資料庫遷移檔案。相容的主結構描述擴展需要下文所述的獨立且精確的計畫。替換程序也會在開放公開入口之前，透過 Omnitron 的共用 Kysera 執行器檢查現有的遷移日誌。待處理、已變更或未核准的未知遷移都會拒絕進入就緒狀態；此檢查絕不會建立歷史記錄或套用遷移。沒有總和檢查碼的舊有記錄仍會被 `omnitron migrate verify --daemon` 明確標記為未驗證。單獨套用遷移並不會繞過成品相容性檢查。

替換程序會依序經過以下邊界：

1. 拒絕使用中的 SSH 工作階段、檔案傳輸、管線與發佈建置。將已受理的 RPC 呼叫、屬性操作、Netron 任務及基礎設施協調排空至其回覆完成。
2. 驗證並安裝候選／回滾成品；驗證原生容器身分與規格。將專案擁有權、重試退避、監控組態與應用程式身分擷取至私有檢查點。
3. 暫停指標輪詢與警示評估。完成收集任何已請求的子程序取樣，並持久化已接受的批次。等待已在執行中的警示作業完成。這些步驟成功後，在允許新控制器的第一次變更之前先記錄其授權。擁有者會在寫入與確認時檢查世代（epoch）。
4. 僅退役後端服務。擁有者會繼續執行應用程式並擷取日誌。
5. 啟動候選者並接管現有基礎設施。在候選者就緒後開放公開 RPC 並恢復指標輪詢。
6. 驗證公開就緒狀態、擁有者身分、世代（epoch）、應用程式 PID、啟動時間與重啟次數。完成驗證後才結束退役流程。

**如果交接在退役前逾時。** 服務中的後端會恢復輪詢。請檢查 `omnitron --json backend installation` 以確認是否有未完成的啟用作業，並透過 `omnitron --json status` 檢查擁有者與應用程式的世代。`omnitron --json metrics` 會顯示最後一次提交的寫入、佇列中的取樣以及此程序中所捨棄的數量。

由 `0f4b697b` 或其後續版本建置的服務中後端，會在 30 秒期限到達時回報其當時正在等待的項目。例如，`child metric sampling` 代表尚未完成的拉取作業，`metric storage flush` 代表持久化作業，而 `writing the firing delivery receipt` 則代表警示發送後的資料庫寫入作業。`pendingSamples` 與 `writing` 會顯示該瞬間的指標佇列狀態。指標持久化可能會在通知仍在傳遞時就已完成。較舊的建置版本會對所有這些等待回報單一的指標逾時錯誤。

執行池可能會在交接後依照其正常回收原則替換工作者（worker）。請先比對在轉移時擷取的清冊。若之後發生 PID 變更，請將擁有者日誌中的工作者 ID 與其回收原因（例如 `max_lifetime`）及其結束代碼進行比對。

失敗的候選者會被停止，並以全新的世代（epoch）啟動先前的成品。回滾不會重複使用舊的授權。若無法證明身分或清冊保留的完整性，系統會停止自動復原，而不會去猜測要終止或重新啟動哪些程序。

在建立容器前即失敗的服務，當原生 Docker 檢查確認該容器確實不存在時，可以轉移其失敗狀態。檢查點會將該不存在狀態與預期服務及其錯誤分開繫結；候選者會再次驗證並保留該失敗狀態。無法使用的 Docker 守護程式並不能作為容器不存在的證據。先前曾觀測到的容器遺失、容器身分或規格變更，或是缺少此證據的舊版檢查點，仍會拒絕轉移。交接不會修復基礎設施，也不會將失敗的服務轉為健康狀態。

### 驗證較早的掛載回執 {#historical-mounts}

部分較舊的後端是依照 Docker 傳回的順序來記錄掛載（mounts）。在交接期間，候選者會對每個保留的容器檢查一次。如果標準化（canonical）比對結果不同，候選者可以將完整的較早回執與保持原始順序的相同觀測結果進行比對。但它不能跨服務混用比對格式，也不能嘗試其他替代排序。

比對成功後，監控器會改用標準化比對。它會保留原始核准記錄以供復原使用，並在返回時再次檢查資源。若缺少必要證據，交接就會停止。已變更的閘道檔案需要另外進行[經過審查的組態更新](./releases.md#prepare-gateway)。僅憑執行中的容器本身，無法證明其工作者載入了哪一份組態。

## 後端崩潰後的復原 {#recovery-after-a-backend-crash}

已封存的常駐後端會在擁有者 socket 旁的 `execution/recovery.db` 中維護一份私有復原日誌。它會重複使用設定為 `synchronous=FULL` 的守護程式 SQLite 存放區。在變更擁有權帳務記錄之前，它會先持久地使先前的憑證失效；寫入失敗將會拒絕該次變更。最後一次的快照仍會私有保留以供診斷，但絕不會被接受為當前的復原憑證。

每隔五秒，處於靜默狀態的後端會讀取其擁有者、專案登錄檔與基礎設施帳務記錄，過程中不會排空入口流量、佈建容器或暫停應用程式。它只會發佈沒有未完成執行變更或生命週期操作的穩定世代。使用中的 SSH 工作階段、傳輸、管線與建置會阻止憑證核發。未變更的快照不會重複寫入。`execution.recovery` 會回報 `pending`、`ready` 或 `unavailable` 並附上原因；等待中的操作並不代表應用程式健康失敗。

執行不帶檢查點參數的 `omnitron backend recover`，可從目前的憑證還原崩潰的後端。此命令會拒絕仍在運作中的控制器、未完成的啟用作業、未驗證或不同的已選定成品、遭外部變更的專案登錄檔、已變更的擁有者／控制器授權，以及已記錄應用程式清冊中的任何差異。基礎設施接管會在公開就緒前檢查實際的容器規格。復原程序會取得全新的隔離（fenced）授權，並採用與計畫性更新相同的已驗證替換路徑；它絕不會重播應用程式啟動或遷移。

在變更期間發生崩潰可能會導致復原處於未認證狀態。程序清冊的變動（包含在憑證核發後發生的應用程式重啟）同樣需要進行協調，而非自動接管。請利用回報的原因與私有日誌進行調查；切勿為了讓檢查通過而停止仍在運作中的擁有者。如果復原程序本身在準備授權後遭到中斷，執行時期安裝會為 `omnitron backend recover /absolute/private/handoff-ID.json` 記錄明確的交接檢查點。

額外的針對性復原與升級控制項：

- **已認證候選者回滾：** 如果候選後端在最終清冊檢查失敗前已經發佈了自己的復原憑證，請使用 `omnitron backend recover <checkpoint> --certified-candidate --check` 與 `--review <sha256>` 預覽並套用回滾。
- **冷當前狀態復原：** 在經過審查的寫入器於 `unconfirmed` 保留狀態下結束後，請檢查 `omnitron backend installation --recovery`（`userServiceBinding`），並使用 `omnitron backend recover --current-state --check` 接著 `--review <digest>` 審查復原操作。
- **Guardian 檢查點與預先檢查升級：** 使用 `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>` 從現有的復原檢查點準備 guardian 替換，或使用 `omnitron backend upgrade <dist> --from-check <file>` 執行繫結至已儲存檢查檔案的升級。
- **進度回報、重新驗證與自動本機同步：** 設定 `OMNITRON_UPDATE_PROGRESS=1`，即可在執行 `omnitron --json runtime update` 期間於 stderr 上串流輸出換行分隔的進度事件。針對未變更的本機開發範圍，請使用 `pnpm exec xec update local-auto --status` 與 `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`（在關閉／啟動期間會於兩端各等待最多 60 秒以處理帶有 `code: 'execution-busy'` 的暫時性 `pending` 復原憑證；會重複使用來自先前 `--dry-run` 的已驗證安裝執行時期與相符的已準備計畫，在準備前與啟用前再次透過 `omnitron --json sdk status --project-dir <root> --stack <stack>` 驗證任何針對變更後乾淨取用者提交所單獨接受的 `stack-reattest`（`scopedReview`）交接，透過 Turbo 以遞增方式建置控制器同時從其自身套件解析控制器驗證器，遵循 `OMNITRON_DEV_BUILD_ENV` 中明確列入允許清單的編譯器環境變數，並在驗收後將清理作業交給記錄於 `runtime/accepted-cleanup.json` 的分離背景工作者，同時僅在未中斷的已接受擁有者交接鏈上釋放 `runtime/local-updates/` 中的過時角色參照、於 `policy` / `reasons` 下回報結構化保留原因，並在驗證後退役已取代的 Console 參照）；當需要橋接早於簽出閘道重啟復原機制的先前本機後端時，請使用 `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`（`stack revalidate --checkout-restart`）；進行主機升級時則使用 `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct`（包含使用 `xec host-operator --user-pair` 暫存的 Linux 使用者管理員 `kind: 'user'` 常駐交接，其中 `verifyManagedBoot` 會在常駐重啟之間重新驗證已安裝的回執、可執行檔、基礎設施與發佈目錄樹；在確認的 Linux 系統或使用者範圍冷更新之後，控制器會在驗證所有四個本機 SQLite 存放區並稽核 `node.runtime.retention` 後，自動分派獨立的保留租約以退役已取代的執行時期）。
- **Studio 與 Flows 回滾相容性：** 在將控制器回滾至較舊的封存發佈版本之前，請檢查 `shared/controller-journal-formats.json`（`studioProviders: 1`），並排空或隔離使用中的 Studio 團隊輪次、並行配接器工作階段以及同儕節點流程傳輸；早於該日誌格式的舊版控制器無法安全地重新開啟較新的房間或流程傳輸記錄。

該日誌本身並不會安裝作業系統監督程式，也不保證能從擁有者或主機故障中復原。在非受管模式下，仍需要由操作人員或外部控制器在證實後端已停止運作後，手動呼叫復原程序。

## 獨立的作業系統監管 {#independent-os-supervision}

在啟用 `executionHost.enabled` 的情況下，`omnitron service install --prepare` 會在 `runtime/supervision-plan` 下寫入一份可供審閱的計畫，而不會停止處理程序或載入作業系統服務。該計畫包含私有的執行時期組態以及兩個服務定義。對於仍在執行的後端，準備階段需要其目前的復原憑證，並從該處理程序取得環境變數。若憑證尚在等待發佈，它最多會等待 15 秒，並在每次嘗試之間釋放安裝租約，以便發佈者能夠繼續推進。每次嘗試都會重複准入檢查；該憑證必須同時符合目前的後端 PID 與所選的執行時期。若等待逾時，會回報具體的拒絕原因且不會發佈任何部分計畫。此等待絕不會停止處理程序或繞過復原驗證。安裝過程會在暫停期間保留已準備好的環境，而不會將其替換為執行安裝的 shell 中的數值。處於作用中狀態的未受管擁有者無法就地變更作業系統服務的擁有權：請在執行 `omnitron service install` 之前完成受控的初始關機。安裝程序會拒絕正在執行的後端或擁有者，而非隱含地將其停止。

預設的計畫會將兩個角色都固定至所選的執行時期。若要準備不同的已安裝擁有者，請使用 `omnitron service install --prepare --owner-runtime <sha256>`。一般產物驗證器會針對所選的後端檢查其封裝位元組、原生相容性與執行能力。該計畫會記錄兩者的雜湊值，並從各自的可執行檔轉譯每個角色；安裝需要相同的擁有者雜湊值、所選後端雜湊值以及服務範圍。這允許在不編輯產生的服務檔案的情況下，使用明確通過資格驗證的復原組合。這並不代表確立了應用程式或資料結構（data-schema）的相容性：請另行驗證這些項目，包括任何原始碼監看（source-watch）的限制。

停止執行個體後，請重新執行 `omnitron service install --prepare` 以審閱不同的已安裝擁有者或新選取的後端。準備階段會驗證已儲存計畫的結構、執行個體、執行目錄、服務範圍與原生角色身分。它會精確複製已儲存的私有環境（包括其中的機密資訊），即使執行準備的 shell 中沒有對應的變數亦然。無效的已儲存記錄會遭到拒絕；準備階段不會以 shell 預設值替換它。請在安裝前審閱新計畫。在明確的準備步驟記錄這些繫結之前，安裝程序仍會拒絕已變更的擁有者或後端選項。

準備與安裝共用執行時期操作鎖定。安裝亦要求 launchd 工作必須處於未載入狀態，或是 systemd 單元必須處於非作用中且無佇列工作的狀態，並在寫入作用中檔案之前重新檢查處理程序證據。若作業系統查詢結果不明，則會拒絕安裝。對於計畫中的擁有者維護視窗，請先要求具備已就緒的復原憑證、無待處理操作的就緒守護者（guardian），以及已底定的執行時期選項；憑證可能會在交接完成前就進入就緒狀態。

對於擁有者維護視窗，請使用 `stack stop <project> <stack> --keep-infrastructure --dry-run` 審閱並停止每個應用程式堆疊，接著再搭配其審閱摘要執行相同模式。這會保留資料庫、快取、其他堆疊容器、擁有權與所選發行版本，同時持久地停用應用程式恢復（resume）並隔離（fencing）監看器／復原的啟動。在關閉原生擁有者服務之前，請先確認處理程序已結束且取得每個節點的回執。當計畫要求基礎設施保持可用時，切勿以完整堆疊停止來替代。單靠保留的容器並不足以證明應用程式或資料結構（data-schema）的復原安全性；請另行驗證確切的發行版本與領域復原。在驗證新的擁有者之後，請明確啟動已審閱的發行版本並檢查其健康狀態。後端或擁有者的重新啟動絕不能靜默地撤銷維護停止狀態。

擁有者在 macOS 上執行於 `dev.omnitron.owner`，在 Linux 上則執行於 `omnitron-owner.service`。現有的背景服務（daemon service）會執行一個守護者（guardian），由其擁有所有後端世代。它使用與 CLI 相同的替換與經認證復原函式。CLI 升級與復原會透過其私有 Unix socket 進行委派，因此從 shell 啟動的接替者無法脫離作業系統監管。所選後端的私有控制身分會在查詢監管器之前決定其執行個體主目錄；自訂的公開 socket 絕不會被重新導向至呼叫端 shell 的預設執行個體。復原流程會從已驗證的檢查點或經認證日誌取得執行個體，並檢查其執行目錄。守護者會拒絕其他執行個體的升級或復原。沒有任何公開的 HTTP 端點會暴露此 socket。

週期性的守護者健康檢查並不代表操作員作業。在該唯讀檢查完成期間，單一指令可以保留准入資格，最長為十秒。第二個指令、主動復原或關機作業會遭到拒絕。准入程序在開始工作前會重複進行隔離檢查。逾時的指令絕不會在事後執行，且 `operationPending` 會包含已保留的指令。此修正位於守護者中：僅替換後端無法更新較舊守護者的准入行為。

在接受受管擁有者之前，後端會驗證原生的 launchd/systemd 主 PID、其守護者父處理程序，以及（在 Linux 上）分離的擁有者／後端 cgroup。僅憑組態或環境旗標無法確立隔離性。服務進入點會在匯入執行時期之前驗證其固定的產物。後端候選程序會留在守護者的處理程序群組中；擁有者與應用程式處理程序則留在其各自的獨立服務中。

如果後端終止，守護者只會從經認證的檢查點或已記錄的中斷啟用狀態中將其還原。如果守護者終止，作業系統會重新啟動它，並套用相同的擁有權檢查。復原重試會使用有界退避（bounded backoff），並在無法證明狀態時保留原因。即使在後端無法使用的情況下，`omnitron service status` 仍可讀取守護者診斷資訊；私有的 `execution/supervisor.log`、`supervisor-state.json` 與 `backend-startup.log` 會提供底層證據。存活但未經驗證的後端絕不會被自動複製或終止。

擁有者服務在同一次主機開機期間發生當機後，刻意不會自動重新啟動。某些傳統應用程式會使用獨立的處理程序群組，因此新的擁有者無法假設其前任的所有處理程序皆已消失。持久回執會區分乾淨關機、新的主機開機以及不確定的擁有權。請在進行擁有者復原前協調存活的處理程序；僅變更回執並不算完成協調。正常的 `omnitron down` 會同時停止服務與應用程式，而 `omnitron up` 會再次啟動它們。當有可用的經認證檢查點時，僅限後端的作業系統重新啟動會保留應用程式。

針對系統範圍，請以非 root 的執行個體擁有者身分執行 `omnitron service install --scope system --prepare` 進行準備，然後由管理員將審閱過的單元檔案安裝至其回報的路徑。系統單元會明確指定該帳號。切勿以 root 身分準備應用程式執行時期，或將機密資訊複製到單元的環境指令中。私有監管記錄會保留所需的執行時期環境值；單元定義僅攜帶執行個體路徑。

### 遷移現有的 Linux 節點 {#migrating-an-existing-linux-node}

耦合式背景服務（coupled daemon）擁有其應用程式處理程序。其首次轉換為獨立系統服務時，需要進行受控的應用程式重新啟動。後續的 **後端** 替換則會保留擁有者、應用程式 PID 與執行時期相依性繫結。替換擁有者本身仍需要維護視窗。

使用該節點的 Node 可執行檔與已安裝的相依套件準備一份封裝複本。在停止任何項目之前，請驗證其應用程式啟動讀取器（bootstrap readers）、運作健康狀態、私有 socket 權限、原生監管器身分與已儲存的環境。保存舊的組態、單元定義、專案註冊與線上 SQLite 備份；並在正在執行的安裝旁準備新的擁有者／後端單元以及具體的回滾（rollback）程序。

擁有者替換亦需要雙向的冷應用程式復原檢查。請針對候選版本與回滾版本的實際專案註冊、組態輸入與所選封存檔，執行一般的發行版本准入檢查。正在執行的應用程式所保留的啟動控制代碼（launch handle），並不能證明新的擁有者在這些輸入變更後仍能載入其發行版本。單憑成功的後端交接檢查並不足以認證該復原能力。請在維護視窗之前解決宣告漂移（declaration drift）；切勿在復原期間繞過摘要驗證。

啟動子處理程序與集區（pools）會使用應用程式宣告的 `cwd`，若未指定則退回至其專案目錄。持久性檔案應存放在該處或明確組態的資料目錄中，絕不可存放在已封裝的擁有者執行時期內。請使用真實的子處理程序驗證此邊界；套件雜湊值未變更並不能成為對已安裝執行時期樹狀結構進行非預期寫入的藉口。

請保留現有的執行個體帳號、主目錄與應用程式相依性繫結。將由 root 擁有的舊版安裝變更為另一個帳號屬於獨立的遷移作業：這可能會影響應用程式檔案、憑證與容器存取。對於新的系統安裝，自動化的 `service install --prepare` 流程仍要求使用非 root 帳號。由管理員審閱的現有 root 擁有執行個體遷移作業，必須明確保留該身分與私有控制路徑；這並不授權建立第二個背景服務或共用 socket。

在核准的維護視窗期間，停用檔案監看、正常停止應用程式、驗證其處理程序已結束，然後讓舊的背景服務除役。啟用常駐執行、選取封裝的執行時期，並安裝這兩個受獨立監管的服務。請先於後端啟動擁有者。在繼續處理下一個節點之前，請確認原本的應用程式清冊、運作健康狀態、已就緒的復原憑證、分離的原生 cgroup 以及持久的日誌傳遞。

請分別規劃處理程序啟動與領域就緒狀態（domain readiness）。串流處理器在重建完整的觀測視窗時可能已經上線；健康的連線或執行中的 PID 並不代表其輸出已可使用。請根據工作負載的真實資料需求、啟動延遲與取樣節奏來設定驗收預算。例如，五分鐘的輸入視窗在邊界處可能需要額外完整的一分鐘。通用的四分鐘健康逾時將會強制觸發不必要的回滾，並在該輸入中造成第二次資料缺口。

請記錄最新的待處理檢查、其原因以及經過的等待時間。較晚成功的連線會在診斷中取代先前的 socket 錯誤；當領域健康狀態才是實際的阻礙因素時，切勿回報該過時的錯誤。保留原始的健康檢查結果，並暫緩依賴其產出的輸出，直到檢查通過為止。絕不要偽造完整性、重播錯過的預測，或反覆重新啟動健康的收集器以清除資料視窗警告。在回滾驗證中也應納入相同的就緒要求。如果執行時期還原已成功但資料就緒尚在等待中，請分別回報這些狀態，並在關閉維護記錄前驗證復原狀況。

回滾作業會還原服務擁有權、組態與保留的執行時期。它必須先證明新的擁有者及其應用程式處理程序均已停止。保留新寫入的日誌、複寫確認（replication acknowledgments）與應用程式資料：切勿將轉換前的 SQLite 快照還原覆蓋其上。保留失敗轉換的執行時期與執行日誌，以供診斷之用。

遠端應用程式部署會透過已選取的執行時期、原生守護者父處理程序以及分離的擁有者／後端 cgroup，來識別已底定且封裝的受管後端。過時的選取項目或不相符的處理程序將會遭到拒絕。耦合式的 `fleet upgrade` 工作流程會在停止或重新繫結任何應用程式之前，拒絕受獨立監管的節點。針對已註冊的遠端受管後端請使用 `fleet rollout`，針對本機監管器則請使用 `backend upgrade <sealed-runtime>/packages/0/dist`。請保留仍被應用程式參考的框架套件組合（framework bundles）。

## 現有遷移的總和檢查碼中繼資料 {#checksum-metadata-on-existing-migrations}

在現有的程序式遷移（procedural migration）中新增宣告的總和檢查碼，並不會改變其結構描述操作。冷選取（cold selection）與後端替換所共用的相容性檢查，僅在所有遷移檔案與資料夾皆未變更，且移除這些字面總和檢查碼屬性後登錄表的可執行語法完全相同時，才允許此變更。名稱、順序、匯入的 `up`/`down` 繫結以及 SQL 遷移參照皆須保持不變。動態項目、變更的主體、勾點（hook）、額外陳述式以及替換已宣告的總和檢查碼皆會被拒絕。檢查過程會解析登錄表，但不會匯入它們或執行遷移程式碼。

較舊的 guardian 仍會逐位元組比較完整的登錄表。候選版本的 CLI 會在排空（drain）任何項目之前說明此限制。請使用[現有 guardian 轉移流程](#updating-the-guardian)來安裝具備 `migrationChecksumMetadata: 1` 的 guardian，同時保留所選後端、執行擁有者與應用程式處理程序。接著重複執行 `backend upgrade --check` 與經過檢視的後端轉移。這不需要替換擁有者；其他擁有者功能變更仍屬於獨立的維護操作。

此相容性檢查不會重寫或採納任何遷移歷程資料列。歷史上的空值（null）總和檢查碼會維持未知狀態，包含其原始執行時間。回滾至較舊的登錄表可能會移除總和檢查碼宣告，但絕不會從資料庫中移除已記錄的總和檢查碼。該較舊的執行時期可能無法驗證這些宣告；絕不可將其回報為新的完整性證明。變更的 SQL/結構描述仍需使用下方獨立的結構描述計畫。

## 相容的結構描述擴充 {#compatible-schema-expansion}

結構描述變更與後端替換是各自獨立的操作。`omnitron backend schema prepare` 會讀取執行中 master 的資料庫並儲存私有計畫；`omnitron backend schema apply` 則會在與一般 Omnitron 遷移相同的 Kysera 諮詢鎖（advisory lock）下套用或繼續執行該計畫。

如果作用中的啟動器（launcher）版本早於這些指令，請直接呼叫經過驗證的候選版本：`<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`。僅安裝構件（artifact）並不會選取它或更新執行中的啟動器。在後端成功啟用後，穩定版啟動器即會使用所選的發行版本。

在準備之前，請先啟用支援結構描述擴充協定 1 的相容性橋接（compatibility bridge），同時保留現有的遷移登錄表。針對獨立服務，請將 guardian 更新至能識別結構描述計畫的發行版本。這兩個步驟皆會保留執行擁有者與應用程式處理程序。不具備該相容性協定的舊版後端將會被拒絕。

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

準備階段會安裝封裝候選版本，但不會將其選取或執行為後端。自 Omnitron 0.4.13 起，它會使用與後端交接相同的最新擁有權檢視：在檢查資料庫期間，已知且由本機擁有的備份可以繼續進行。此檢視既不會取消備份，也不會認證復原。套用結構描述仍需要有效的閒置復原憑證；單憑準備階段不會授權任何 DDL 操作。該計畫會識別兩者完整的執行時期雜湊、執行個體、實際的 PostgreSQL 資料庫與結構描述識別、未變更的遷移主體、已排序的登錄表、確切的新總和檢查碼、目前的歷程記錄以及保留的擁有者，且不包含任何資料庫密碼。唯有在候選版本經過檢視的原則中明確宣告為向後相容擴充的遷移才符合資格，僅有新的檔案名稱並不足夠。已發布的 0.4.13 原則涵蓋複寫回執結果、指標歷程、叢集租約以及可為 null 的管線准入記錄。每個候選版本都會在 `schema-expansion-policy.ts` 中宣告其支援的擴充項目。執行時期回滾會保留新增的欄位及其資料，且不得執行破壞性的 down 遷移來抹除經過檢視的請求或復原歷程。請針對擴充後的結構描述及其公開 DTO 投影（projection），對保留的回滾執行時期進行資格驗證。

套用（apply）階段會再次驗證即時執行個體與選取項目。它會在執行 DDL **之前**先持久發布確切的相容性回執，接著在 Kysera 的鎖定連線上再次檢查歷程記錄。每次取得資料庫鎖定的時間上限為五秒，單一陳述式的上限為六十秒；受阻的資料庫會產生錯誤，而不會造成無止盡的結構描述等待。協調器中斷可能會留下已核准的計畫：重新執行相同的 `apply` 指令即可。已認可的新增項目會透過其記錄的總和檢查碼識別，不會重複執行。無關的歷程變更、偏移（drift）、缺少定義或不同的資料庫都會中止該操作。

守護程序日誌（daemon journal）現在會透過 Kysera 可為 null 的總和檢查碼欄位來儲存新的內容總和檢查碼。現有的名稱、時間戳記與未知的舊版總和檢查碼皆保持不變；這不會追溯認證舊的原始碼。唯讀檢查絕不會建立該欄位。在遷移設定期間，Kysera 會在持有其現有鎖定的情況下新增該欄位。已部署的日誌與鎖定識別皆會保留。

相容性執行時期僅在私有回執符合其自身不可變構件、原始遷移主體、資料庫識別以及每個觀察到的未來總和檢查碼時，才會接受未來的遷移歷程記錄。這也支援在遷移認可之後、但協調器於將計畫標記為完成前當機時的冷重新啟動。未知或缺乏總和檢查碼的未來資料列將會被拒絕。相容性執行時期無法回滾不屬於它的遷移。

在包含 `d52ccdde` 的建置中，**Linux storage degraded** 警示會在 master 上新增 PostgreSQL 遷移 `018_host_storage_alert`，並在 SQLite 節點上新增遷移 `002_host_storage_alert`。在擴充之前，請先執行能區分本機產生的警示與來自已驗證節點之事件的相容後端。Omnitron 會驗證保留的寫入器與確切的遷移主體。無法確定來源的先前事件會以未驗證狀態保留在歷程記錄中。master 會在其本機回執中將新的結構描述繫結至兩個封裝執行時期。SQLite 節點會在啟動時套用其遷移，並能以完整的本機歷程回到該相容後端。
[主機儲存診斷](./diagnostics.md#host-storage-health)

若要回到保留的橋接版本，請使用 `backend upgrade <bridge-dist> --schema-plan <same-plan>`。結構描述會維持在擴充狀態。升級與回滾都會重新驗證已套用的計畫與資料庫；`--schema-plan` 並非通用的相容性覆寫選項。只要仍需要回滾能力，請保留其計畫、回執、回執索引以及兩個封裝發行版本。

自 Omnitron 0.4.13 起，已停止的受管執行個體可使用相同的已套用證據來選取已安裝的執行時期：

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

系統會透過私有的受管環境檢查資料庫。原始的回滾二進位檔會保持釘選（pinned）；修正後的候選版本必須保留目標完整的 master 與節點遷移樹。已發布的核准、資料庫識別、登錄表順序、總和檢查碼與歷程記錄都會重新驗證。檢查過程會使用唯讀的 PostgreSQL 工作階段，不會進行任何 DDL 或產生新的核准。一般的已停止服務需求與基礎設施檢視仍適用。其他持久化格式（例如經過檢視的未知備份），即使在 SQL 結構描述相容的情況下，仍可能獨立禁止使用較舊的後端。

在應用程式層級回滾之後，擴增式結構描述可能已經認可。針對具備**完全相同遷移定義**的修正後候選版本，請從保留的已套用計畫準備新的繫結：

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

準備階段會驗證原始的封裝執行時期、資料庫識別、登錄表順序、遷移主體、總和檢查碼以及完整的執行歷程。它會保留原始基準；舊版的未知總和檢查碼仍維持未知。當經過檢視的擴充已經完成時，套用新的繫結會取得相同的遷移鎖定且不執行任何 DDL。未完成的計畫必須先繼續完成；新的遷移、變更的歷程或外部的回滾執行時期皆會被拒絕。原始計畫與回執仍會保留供稽核與回滾使用。

此工作流程目前涵蓋 master PostgreSQL 擴充。本機節點 SQLite 轉移、破壞性結構描述變更、順序變更以及對已部署遷移主體的編輯，皆需要個別的推出（rollout）作業。任何公開的 Console 端點都無法執行結構描述計畫或本機構件。

## 更新監管程式 {#updating-the-guardian}

`omnitron backend guardian` 會獨立於後端選擇與執行擁有者之外來管理監管程式。對於受支援的使用者服務與符合資格的 root 擁有 Linux 系統服務，`omnitron backend guardian prepare` 會儲存一份計畫，而 `omnitron backend guardian apply` 則會套用或恢復執行該計畫：

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

請將已封裝的執行時期根目錄傳遞給 `guardian prepare`，而非其 `packages/0/dist`
子目錄。該編譯目錄是 `backend upgrade` 的輸入；監管程式安裝程式會從執行時期資訊清單
解析自身的檔案。當這些版本不同時，經審查的復原會使用每個角色所記錄的成品。

請使用提供 `--check` 的管理執行時期。它會讀取已準備好的計畫，並在未啟動轉換的情況下，
重新檢查所選後端、擁有者、清冊、待處理操作、原生單元以及 Linux 停止邊界。在核准之前，
請先檢視 `phase: prepared` 與 `checked: true`。已完成的計畫會傳回其先前的回執並標示
`checked: false`，這並不代表一次新的就緒檢查。執行套用時，會在安裝租約下再次執行這些檢查。

檢視目前證據之後，請另行套用同一份計畫。

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

如果已安裝的啟動器版本早於這些指令，請直接叫用候選版本的 `node` 可執行檔與 `packages/0/dist/cli/omnitron.js`。準備階段會驗證並安裝已封裝的管理執行時期、記錄已載入的單元檔案與目前的擁有者／應用程式身分，並儲存一份私有計畫。此步驟不會停止服務。該紀錄包含用於復原的原始監管設定與單元；請勿公開其內容。

提供服務的後端會透過其已驗證的私有控制服務來提供公開 socket 路徑。讀取此設定並不需要復原
憑證。若使用 `backupHandoffProtocol: 1`，計畫也會記錄轉換過程中可取消之本機擁有備份嘗試
的確切項目。準備與 `--check` 只會檢查這些操作。還原、未知結果以及未確認本機擁有權的操作
仍會構成阻擋條件。

套用會將經審查的參照傳遞給一般的後端交接程序。在準備之前，以及在讓舊監管程式退場之前
針對已凍結的檢查點再次檢查時，轉換程序都會重新驗證所選的後端成品與接管合約。已經完成的嘗試
只會進行觀察而不會重播；新增或變更的作用中嘗試則需要一份新計畫。在排空核准的備份後，
後端會取得其嚴格檢查點並記錄啟用意圖。唯有在此之後，Omnitron 才會停止監管程式的原生作業系統工作、
替換其單元與私有設定，並啟動新的監管程式。既有的後端版本會以全新的控制器時期還原。
擁有者與應用程式處理程序會保留在各自獨立的工作中。在後端控制還原期間，CLI 與 Console 請求會暫停。

如果準備階段的回覆遺失，計畫會保持在 `preparing` 狀態，並帶有持續保存的
SHA-256 `prepareBinding`，用以鎖定計畫 ID、執行時期雜湊、PID、選擇修訂版、
控制器授權與設定摘要（中止時清除）。延續同一份計畫時，必須觀察到其原始控制器憑證
與相符的繫結；絕不會重複執行未確認的準備作業，也不會從遺失的回覆推斷成功。

當計畫正在等待審查時，集區可能會回收背景工作程序。如果在退場前，唯讀檢查因清冊變更
而拒絕執行，請準備一份新計畫並檢視其新的 PID 與清冊證據。請保留舊回執。若變更發生在
轉換開始之後，則需要檢查其原始階段與檢查點。

該計畫具備可恢復性：在協調器中斷後，執行相同的 `apply` 指令即可。若偵測到單元已變更、擁有者不同、應用程式清冊變更或發生啟用衝突，指令將會拒絕執行。已完成的計畫會傳回其原始回執，而不會啟動另一個處理程序；請使用 `omnitron backend status` 查看目前狀態。若要返回先前的監管程式，請為其保留的已封裝執行時期準備一份新計畫。此過程不會執行資料庫遷移，且後端候選相容性檢查仍會持續生效。

監管程式替換支援使用者層級的 launchd／systemd 服務，以及具有已載入且可獨立停止單元的
root 擁有 Linux 系統服務。在系統範圍下，準備階段會檢查已安裝的單元、其可執行檔、停止傳播、
掛勾與覆寫設定。套用階段會重新檢查這些屬性，並保留單元的帳號、環境與工作目錄。
對於早於受保護叢集交接機制之前的安裝，請為監管程式另行準備並審查計畫。
更新執行擁有者的執行時期仍需要應用程式維護時段。

在 Linux 上，完整的監管程式 cgroup 必須僅包含所記錄的監管程式與後端，且不得有任何被佔用的子系。
若遭拒絕，系統會將相對群組與預期／觀察到的 PID，與凍結或模稜兩可的群組狀態分開回報。
健康檢查可能會在根群組中短暫啟動另一個處理程序。
在準備期間以及 `applySupervisorTransition` 的排空後停止邊界檢查時，
當兩個原始處理程序皆存在時（帶有 `revalidate` 回呼的 `observeServiceFence`），
Omnitron 在完整檢查之間最多可等待 1.5 秒。它會先驗證相同的處理程序生命週期，
並在該暫時性子處理程序結束後、停止監管程式單元之前，重新驗證擁有者清冊、開機紀錄、
轉換計畫、選擇項目與啟用狀態（絕不會重複準備、啟用或退場）。若拒絕情況持續存在，
請檢查回報的 PID。遺失處理程序、存在被佔用的子系或群組狀態模稜兩可都會導致檢查失敗。
審查與套用會立即檢查目前的範圍，包含停止單元之前的檢查。

核心將 `cgroup.procs` 定義為無序的處理程序集合，且在讀取期間可能會重複列出同一個 PID。
讀取器會正規化排序與重複項目，同時維持對額外或遺失處理程序的嚴格拒絕。
處理程序生命週期、可執行檔身分與 cgroup 成員資格會獨立檢查兩次；正規化不會免除這些檢查。
請參閱 [Linux cgroup v2 介面](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files)。

復原檢查點監視器在遇到忙碌快照時，會於 250 ms 後重試一次。這可避免在共用五秒週期的
相同相位反覆對簡短的指標排空進行取樣。忙碌的擁有者絕不會獲得認證：控制器世代、
進行中操作與擁有權修訂版仍必須一致。持續忙碌的狀態會維持在 `pending`，
且停止監視器會取消已排程的重試。

## 擁有者關機邊界 {#owner-shutdown-boundaries}

擁有者更新是與後端交接分開的維護操作。請透過私有擁有者控制服務排空應用程式、
驗證其 PID 已結束、請求正常關閉擁有者，並在卸載或替換原生服務之前等待其持久的
正常關閉回執。逾時即代表轉換失敗；請勿啟動第二個擁有者，也不要繼續進行下一台主機。

新的 systemd 擁有者單元會使用 `SendSIGKILL=no`，同時保留其 cgroup 與 `Restart=no`。
停止逾時會留下未解決的處理程序以供明確復原；它不會授權強制終止。既有的已安裝單元
會保留其舊設定，直到經過審查的單元更新為止。launchd 會保留其有限的作業系統逾時時間：
請在卸載其工作之前完成私有的正常關閉，而非設定無限的系統關機逾時。

擁有者會記錄關機階段（`watchers`、`applications`、`processes`、`state`、`logs`、`rpc`、`storage`、`complete`）。
應用程式停止錯誤不會跳過最後的處理程序管理員終止嘗試。任何失敗的應用程式停止、
管理員排空、終止或持久化步驟，都會導致無法取得正常關閉回執；重複的關機呼叫會保留該失敗結果。
原生的 PID 生命週期與空處理程序群組仍須獨立驗證。公開應用程式的 `stopAll` 會讓管理員保持可用狀態；
只有擁有者／生命週期會執行其最終關機。請保留異常關閉回執與原生系統日誌。
復原需要針對已記錄的擁有者生命週期、已停止的應用程式清冊與空作業系統處理程序群組提供證明；
僅修改回執絕不足以作為證明。在記錄明確協調時，請保留該證據與原始回執。

明確的當機協調支援 macOS 上的 launchd 與 Linux 上的 systemd 系統服務。
CLI 會在另行核准的排空作業之前封存原生觀察結果，並在核發單次使用的確認之前再次驗證。
準備階段要求所有已記錄的先前擁有者身分皆已證實消失，且沒有作用中的擁有者 socket。
存活的後端／監管程式及其 socket 會保留在已封存的清冊中；它們不會阻止準備可供審查的計畫。
在確認之前，必須將它們與所有已記錄的應用程式處理程序及 socket 一併停止。準備階段絕不會授權排空或啟動新的擁有者。
替換的擁有者會在繼承描述元核心鎖定（macOS 上為 `lockf`，Linux 上為 `flock`）下檢查相同證據。
輔助程式結束後，鎖定仍由 Node 持有；處理程序死亡時會釋放該鎖定，而無須刪除過時的鎖定檔案。
原始的異常關閉回執會保持原狀，而持久化的消耗紀錄可防止在確認發佈中斷時遭到重播。

macOS 證據會繫結 launchd 網域與開機工作階段 UUID、PID 產生身分、觀察到的子系、
保留的處理程序群組與執行目錄 Unix socket，其中也包含非 Node 的背景工作程序。
主機與處理程序生命週期屏障共用穩定的 `kern.bootsessionuuid`；變更舊版 `kern.boottime`
文字絕不能作為重新開機的證據。舊版異常關閉回執會被保留，且唯有透過明確的封存協調才能繫結至目前的 UUID。
舊版正常關閉回執對於一般啟動仍然有效；日誌組裝會保留無法比較的線上舊版寫入端。
處理程序產生時間會透過單一共用的身分合約以 UTC 收集，供日誌復原、原生擁有者證據與部署協調使用。
當其 PID 仍存活時，舊版本地時間身分仍屬模稜兩可；變更觀察者的時區無法證明處理程序死亡，
也無法釋放更新屏障。新的 macOS 復原計畫使用協定 2，因此較舊的復原工具會拒絕這些計畫，
而不會誤判 UTC 身分。此類計畫請使用目前的復原工具與擁有者；舊版擁有者則需要另行審查相容的復原程序。
部署日誌會連同標準生命週期保留一個 null 舊版產生欄位，以便較舊的後端在復原期間保守地保留線上寫入端。
與 Linux cgroup 不同的是，處理程序群組無法揭露在觀察前已分離並重新指定父處理程序的未記錄處理程序。
請提供完整的已記錄群組，並獨立稽核排空作業；不完整的原生觀察結果將拒絕執行復原。
復原絕不會向處理程序發送訊號或接管其控制代碼。請參閱[CLI 復原程序](./cli.md#recover-after-an-execution-owner-crash)。

## 變更擁有者日誌路由 {#changing-owner-log-routing}

由目前 Omnitron 產生的 launchd 單元會連同 stderr 一起保留結構化 stdout；
systemd 則使用原生系統日誌。有關路徑與保留邊界，請參閱[擁有者與監管程式日誌](./observability.md#owner-and-supervisor-journals)。
先前產生的 launchd 單元可能仍包含 `StandardOutPath=/dev/null`。

針對僅限日誌記錄的修正，請保留確切的擁有者執行時期、Node 可執行檔、引數、環境與重啟原則。
備份已安裝的單元，並僅變更其 stdout 目的地。在卸載工作之前請先準備復原方案：
僅變更磁碟上的 plist 並無法修復執行中擁有者的 stdout。請正常停止後端與擁有者、
驗證正常擁有者關閉回執、重新載入修正後的工作，然後還原後端與確切的應用程式清冊。
確認新的 JSON 紀錄與 stderr 均已送達目的地。如果啟動或應用程式健康狀態失敗，
請正常停止候選工作，並以相同的鎖定執行時期重新載入已儲存的單元。
請保留資料庫與實驗資料；切勿以過時的資料庫快照覆寫新的寫入。
不確定的擁有者關機需要進行協調，而非自動啟動第二個擁有者。

## 長生命週期 RPC 用戶端 {#long-lived-rpc-clients}

後端在私有 Socket 中斷後，也會重新連線至常駐執行擁有者。每次連線都會重新檢查 Socket 擁有權與權限，接著在傳送保留的事件游標、確認訊息（acknowledgment）或變更操作前先驗證擁有者身分；系統絕不會自動接管不同的擁有者。觀測輪詢使用獨立的傳輸通道，且單次請求期限為四秒；緩慢的監控請求不會累積被捨棄的輪詢，也不會中斷長時間執行的應用程式操作。確認失敗所引發的診斷與觀測失敗相互獨立，兩者皆會在對應操作成功後解除。

並行觀測請求會共用同一個待處理操作。啟用重播時會等待該操作（包含持久化與確認）完成，而不會因為已有週期性輪詢正在執行就提前返回。寫入或確認失敗仍會在擁有者日誌中留下紀錄並引發傳遞診斷；單純完成觀測並不足以證明資料已持久化傳遞。

由 `createDaemonClient()` 回傳的用戶端與叢集 TCP 用戶端，在後端斷線後會於下一次呼叫時自動重連。透過 `client.service(name)` 取得的服務控制代碼仍然可用：每次呼叫都會根據目前的連線解析服務。探索、序列化、遠端屬性與串流傳輸仍由 Netron 負責。

重複或並行的 `Netron.connect(address)` 呼叫會在該執行個體上共用同一個持續性對等端（peer）。明確的替換操作會取消過時的排程重連。不同的主體（principal）或獨立擁有的連線需要各自具備唯一 ID 的獨立 Netron 執行個體。

二進位傳輸交握具有受限的生命週期。斷線會立即拒絕尚未完成的連線；停止 Netron 則會取消待處理的交握與重連計時器。來自先前連線的延遲斷線通知，無法移除具備相同身分的替換對等端。

連線失敗時已經送出的呼叫會立即以 `TransportLostError` 拒絕，其中包含其 `pendingPacketId`。這代表結果未知，而非請求逾時。**系統絕不會自動重播：**缺少回應並不證明變更尚未提交。決定是否重新派送前，請先檢查操作 ID 或目前狀態。舊連線所擁有的即時串流與參照必須由其取用端重新開啟。

在有序交接期間，當已接納的工作正在清空時，新的請求與工作會收到明確的 `SHUTTING_DOWN` 拒絕回應。強制斷線仍可能導致無法取得回覆。持久化日誌與指標傳遞屬於獨立協定：日誌／外寄佇列（journal/outbox）會保留原始 ID 直至確認資料庫提交完成，因此遺失的確認訊息可安全重播。請參閱[擷取、持久化與重播](./observability.md#capture-persistence-and-replay)。一般 RPC 呼叫、即時串流與任意事件處理函式並不會因為傳輸層重連而獲得持久化傳遞保證。

在依賴後端替換之前，請先將長時間執行的取用端更新至此用戶端。更新後端無法替換已載入至其他處理程序中的用戶端程式碼；仍保留原始服務 Proxy 的舊版取用端，需要使用更新後的相依套件另外進行受控重新啟動。請獨立於後端固定該相依套件版本，特別是對於已註冊執行時期完整性檢查的應用程式。

## 短生命週期 Socket 探測 {#short-lived-socket-probes}

Titan PM 在考慮移除舊的 Unix Socket 檔案前會先進行檢查。使用中的連線會保持開啟，直到收到第一個伺服器問候訊息、EOF 或達到 250 ms 的期限為止；只有當舊的且無擁有者的路徑明確回傳 `ECONNREFUSED` 時才允許移除。這可避免在後端啟動期間、保留的應用程式尚未送出問候訊息前就立即關閉連線。

當連線關閉時，Netron 也會取消尚未送出的問候訊息並監看寫入結果。預期的交握前關閉屬於除錯事件；開啟連線上的寫入失敗則是包含 `connectionId`、傳輸通道與 `phase: handshake` 的錯誤。切勿抑制所有傳輸寫入錯誤：失敗的應用程式 RPC 需要進行獨立的傳遞評估。

## 中斷的操作 {#interrupted-operation}

採取行動前，請先檢查原始命令的錯誤訊息與私有執行目錄。切勿列印或公開檢查點內容：其中包含已解析的組態與環境變數。

| 狀態 | 處理方式 |
| --- | --- |
| 公開 RPC 停機期間需要唯讀狀態 | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` 會在不變更狀態的情況下回報階段、`previousAdoptionChecked` 與 `preparationOutcome`（`original-prepared`、`source-active`、`replacement-prepared` 或 `unconfirmed`） |
| 已準備完成，原後端尚未退役 | 執行 `omnitron backend abort /absolute/private/handoff-ID.json` 使其恢復執行 |
| 後端已退役或候選後端失敗；目前沒有存活的後端 | 執行 `omnitron backend recover /absolute/private/handoff-ID.json` 以新的紀元（epoch）還原先前的成品 |
| 接任後端已就緒，但選擇發布作業遭到中斷 | `backend recover` 會驗證其成品、擁有者、紀元與清單，接著確認該現有處理程序 |
| 受管理的 macOS 使用者在還原的來源發布 `ready` 並結束後處於 `prepared` 保留狀態 | 先執行 `omnitron --json backend recover --certified-source --check`，再使用 `--review <sha256>` 封存未確認的保留狀態並授權同版本接續 |
| 後端標記屬於無關的存活處理程序或原本作用中的後端 | 復原程序會拒絕接管；請檢查該處理程序，或中止尚未退役的準備作業 |
| 擁有者已終止、清單已變更或檢查點已過時 | 系統會拒絕自動復原；請先核對實際的應用程式狀態再規劃維護作業 |
| 日誌提交狀態不確定 | 復原程序會在準備另一個紀元前先讀取持久化授權（durable grant） |

復原檢查點描述的是特定一次的替換作業，而非持續更新的專案狀態備份。發生無關的組態或應用程式變更後，不得重播這些檢查點。

對於受管理的 macOS 使用者安裝環境，若先前後端已結束但擁有者仍維持在 `prepared` 狀態，已準備來源（prepared-source）復原需要一個宣告 `preparedSourceRecoveryProtocol: 1` 的替換守護進程（guardian）。守護進程替換作業會在 `bootout` 與 `bootstrap` 之間驗證已結束的 PID 與已卸載的 launchd 監管狀態，並在執行 `bootstrap` 之前先記錄 `started`，使恢復中斷步驟時絕不會重複發出 `bootout` 或 `bootstrap` 呼叫。在持久化保留狀態下，守護進程僅會取消確切對應的原始未提交憑證（ticket），並使用其持久化儲存的 `controllerId` 請求一張替換憑證，而非重試遺失的確認訊息。

在 `preparedSource` 交接上驗證已復原的基礎架構時，凍結且逾時的 Docker 健康狀態探測（`exitCode: -1`）僅能在具備完全相同的容器 ID、`startedAt`、執行中／健康狀態且時間戳記嚴格遞增的情況下，由較晚通過的探測（`exitCode: 0`）取代。`omnitron backend installation --recovery` 會將環境檢查與寫入端檢查分開執行，並回報確切的 `stateMismatch` 類別（`readiness`、`probe-identity`、`probe-time`、`state` 或 `missing`）。在 `--certified-source` 接續期間，僅當應用程式成員資格、世代（generation）、監看項目與工作執行緒數量皆相符，且原生基礎架構接管重新驗證通過時，才允許進行工作集區輪替（worker pool rotation）。

## 診斷與存取 {#diagnostics-and-access}

`omnitron status --json` 包含 `execution`；`omnitron backend status --json` 則會回報擁有者 PID／身分、控制器紀元、階段、觀測經過時間與阻礙項目。缺少擁有者連線會使應用程式狀態成為未知；後端不會僅因控制通道失敗就推斷應用程式已停止。`execution.connection` 會回報 `connected`、`unavailable` 或 `owner-changed`、最後一次成功觀測的時間戳記以及具體錯誤訊息。超過五秒的觀測結果即使在失敗請求返回之前也會視為無法使用。若無法讀取應用程式清單，`omnitron backend status` 會改用獨立的控制狀態端點。Console 的「設定 → 一般」頁面會顯示相同的連線資訊與獨立監管守護進程 PID；其狀態列會將保留的應用程式數量標示為過時，並獨立檢查後端的可連線性。

當擁有者與後端皆包含 `df0cf685` 時，例行狀態輪詢與交接檢查會交換處理程序身分、健康狀態與事件游標。請求應用程式的近期輸出時會依需求讀取其尾端內容。在滾動升級期間，較舊的對等端會繼續使用完整清單。一般的 `omnitron logs` 命令仍會讀取已擷取的紀錄，包括保留的歷史紀錄。

擁有者受限的即時觀測緩衝區最多保留 10,000 筆事件，它並非持久化日誌封存庫。已更新的擁有者／後端配對會將完整的應用程式紀錄擷取至私有 SQLite 日誌中，並僅在資料庫提交與檔案投影完成後才確認確切的 ID 與內容。`capture: legacy-owner` 標示較舊的揮發性路徑，其即時日誌訊息可能會被截斷至 4,096 個字元；僅更新後端無法修復此問題。未經確認的即時觀測可能會在替換後重播，且緩衝區溢位仍會顯示為可見的診斷資訊。請使用[資料擷取狀態](./observability.md#interpreting-diagnostics)與複寫回條，獨立於即時緩衝區之外評估持久化傳遞狀況。

人類檢視者、操作員與管理員角色，以及明確的網格觀測者（mesh observer）身分，皆可讀取後端狀態。啟用成品則需要本機管理員 Unix Socket；HTTP 管理員無法取得該私有控制位址。Netron 會針對呼叫端的身分強制執行方法原則。本機 CLI 會透過 Unix Socket 使用作業系統授權的管理員身分。Console 則透過 HTTP 與 WebSocket 使用已登入的帳號。可執行成品路徑僅透過本機管理介面受理。

本機應用程式拓撲會保留在擁有者中。公開的後端傳輸通道會在更新期間自動重新連線。透過守護進程先前 Netron 傳輸通道直接存取已公開應用程式服務的外部取用端，不會自動轉發至擁有者；啟用常駐執行前，請先驗證這些整合。

`OMNITRON_HOME=/absolute/instance` 可為測試或獨立設定的執行個體選擇隔離的守護進程狀態目錄。Console 容器具有執行個體專屬的名稱與擁有權標籤；預設執行個體會保留 `omnitron-nginx`。舊版容器必須先透過其組態掛載點證明擁有權，才能予以替換或停止。關閉未啟用 Console 的執行個體絕不會移除 Console 容器。應用程式路徑與堆疊基礎架構不會被重新對應；仍需各自設定不同的接聽器與基礎架構組態。切勿透過修改 Shell 的 `HOME` 來隔離守護進程。

## 升級受管理後端機群 {#upgrade-a-fleet-of-managed-backends}

獨立控制器最多可在 128 台具備獨立 systemd 監管的已註冊遠端 Linux 伺服器上散佈並啟用 Omnitron 後端。所有目標都必須具備已釘選的 SSH 主機金鑰、運作正常的執行擁有者，以及宣告 `kernelHandoff@1` 的監護程式。控制器會依照請求的順序更新伺服器，並在聯絡下一台伺服器進行啟用之前，驗證每次的交接作業。應用程式程序會保留在其現有的擁有者之下。

機群規劃會在每個節點上執行候選版本的一般 `backend upgrade --check`。因此，CLI、Console 與本機升級會使用相同的擁有者合約、已驗證的資料庫範圍及遷移相容性規則。獨立工作節點會檢查其 SQLite 登錄檔；控制器或已納管的工作節點也會檢查 PostgreSQL 登錄檔。相容的總和檢查碼中繼資料需要能夠驗證它的監護程式。實際的結構描述變更仍需要單獨的資料庫轉換；機群不會套用遷移或繞過監護程式的拒絕。監管程式在套用已審查的計畫時，會重新驗證候選與線上身分。

對於較舊的監護程式，請在維護時段之前於原生 Linux 上驗證其轉換作業。在隔離的原生主機上執行儲存庫測試夾具，或使用 **Qualify a managed backend handoff** 工作流程，並提供完整的線上服務與候選提交以及確切的目標 Node 版本。從已驗證的本機來源進行資格驗證時，不需要透過 GitHub 與 npm 發行。結果必須標明受測的確切產物與執行時期角色；僅限容器的測試無法驗證原生服務監管。該測試會啟動應用程式、替換監護程式、驗證擁有者身分，並在檢查應用程式請求與日誌的同時演練後端更新與復原。
完整的原生情境會先升級監護程式，接著驗證在該監護程式下的後端替換與復原、當機復原，以及協調器中斷時的監護程式復原。獨立的 `--backend-only` 情境則會刻意保留原本的監護程式，僅針對該較窄範圍的操作進行驗證。

同一個原生測試夾具也可透過 `--owner-roundtrip` 驗證執行擁有者替換。它會驗證已審查的部署範圍中僅包含其私有的計數器應用程式且沒有任何擁有的容器，接著使用一般與摘要繫結的堆疊停止作業。相同的操作也適用於保留的舊版後端與候選版本；此測試夾具不會驗證獨立的基礎設施保留擴充功能。它會確認舊擁有者已乾淨關閉、透過公開 CLI 選取候選版本，並重新啟動唯一的測試作業系統服務。在明確啟動之前，堆疊必須保持停止狀態。該測試夾具會針對復原重複此順序、精確比對現有的遷移日誌，並檢查每個已記錄的測試程序是否皆已結束。在兩次擁有者變更期間，會將產生者日誌與耐久的 SQLite 日誌資料列進行比對：時間戳記與多行文字必須完全相符，不得有遺失或重複。每個私有的 Linux 擁有者／監護程式服務（包含其子程序）均受限於 2 GiB 記憶體、單一 CPU 及 128 個工作。此情境在實際安裝中需要暫停應用程式；成功的後端交接並不能代表擁有者替換已通過驗證。

執行擁有者、監護程式與線上服務後端可以使用三種不同的執行時期。請獨立觀察每個角色，並使用 `--initial-guardian` 與 `--initial-backend` 驗證確切的組合；若省略這兩者，皆預設為擁有者產物。復原時會還原每個原始角色。例如，在儲存庫根目錄執行：

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

若要透過相同的擁有者替換流程演練開發堆疊與已釘選的應用程式發行版本，請在指令中加入 `--application-sdk <installed-package>` 與 `--application-sdk-commit <full-sha>`。請從已審查的應用程式發行版本取得該 SHA。在建立服務之前，測試夾具會驗證已安裝的套件名稱、乾淨建置標記以及提交。結果會將應用程式框架提交連同執行擁有者的提交與產物雜湊一併記錄。這支援獨立於控制器發行的應用程式 SDK。

請使用專為該主機及其確切 Node 版本建置的密封拋棄式產物。該測試夾具會使用私有應用程式資料與唯一的 launchd/systemd 作業。Linux 需要具備建立其隔離系統服務的權限。原生的 GitHub 資格驗證包含使用選定的先前版本與候選版本進行擁有者替換與復原；單獨設定版本的線上服務擁有者，仍需在啟用前檢查其確切的角色組合。

對於需要 MASTER 控制器的專案，請搭配 `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json` 使用相同的測試夾具。這是獨立於 `--owner-roundtrip` 與 `--backend-only` 的模式。該 JSON 檔案必須為本人所有、一般檔案、權限為 0600，且包含明確的 `port` 與 `httpPort` 值。請準備一個單獨的回環 PostgreSQL 資料庫，並將其 URL 作為 `OMNITRON_DATABASE_URL` 傳入。該情境會匯出 `managedMasterScenario(context)`、使用 `context.createClient()` 呼叫公開服務、以 `context.track(...)` 註冊其子程序 PID，並僅在斷言全數通過後回傳 `{ success: true }`。共用測試夾具負責原生擁有者／監護程式的生命週期與清理；該情境不得再啟動另一個匿名背景服務或重複執行遷移。外部資料庫／儲存區測試夾具仍由呼叫端負責。明確指定的 Unix `DOCKER_HOST` 會在清除相互衝突的 Docker context／TLS 選取器後，轉發至原生執行時期。

測試夾具的作業系統單元檔案會以獨佔方式建立，並依身分、內容與權限進行追蹤。經過檢查的監護程式計畫僅授權其確切的替換對象；清理作業會拒絕遭到替換的檔案。即使設定或轉換作業遭到中斷，這也能保護無關的服務。這些工具屬於隔離的資格驗證工具，而非替代性的正式環境啟用路徑。

失敗的可用性探針會記錄其轉換階段、個別的 HTTP 與擁有者 RPC 結果及持續時間、回傳的程序身分，以及觀察者的事件迴圈延遲。請檢查執行輸出中的 `availability-probe-failed` 與保留的測試夾具目錄中的 `probe-failures.jsonl`。應用程式也會回報測試夾具預期日誌證據的慢速寫入。即使後續階段失敗，`availability-final` 與保留的 `availability-summary.json` 仍會保留探針計數。遭到中斷的協調器會將其 stdout、stderr 與終止錯誤保存在 `coordinator-result.json` 中；其 180 秒的檢查點預算包含完整的產物驗證。子程序失敗會立即回報，而不會作為就緒狀態進行重試。HTTP 與 RPC 探針的逾時截止時間維持不變。即使生命週期轉換成功，可用性失敗仍會否決資格驗證；完整的日誌保留則為另一項獨立檢查。
請使用[監護程式轉換程序](#updating-the-guardian)進行一次性安裝。唯有在監護程式支援該協定之後，機群交接才會開始。第一個管理執行時期必須透過獨立驗證的原生路徑安裝，而不是要求較舊的監護程式執行不支援的機群交接。

### 將批次發布至控制器 {#publish-the-batch-to-the-controller}

為機群中每種不同的 Linux 架構與確切的 Node 版本，建置並驗證同一個乾淨的 Git 提交。在控制器的背景服務帳號下匯入已封裝的目錄。發布管線可以針對每個變體執行一次此步驟，多台伺服器可重複使用同一個建置版本。

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

私人目錄會記錄來源提交、目標平台與 Node 版本、執行時期 SHA-256、壓縮封存檔 SHA-256 及位元組數。重複匯入相同的建置版本是安全的。若同一提交與目標出現不同的執行時期，則必須先解決建置差異。發布程式無需執行內含的 Node 二進位檔即可納管異質架構。只有本機發布程式可以提供檔案系統路徑。

接收節點會在解壓縮前驗證封存檔項目，並在驗證已封裝的執行時期雜湊之前，還原每個已驗證一般檔案的權限。即使服務使用 `umask 077`，可執行位元仍會保持一致；接收端不會變更整個處理程序的遮罩。系統會拒絕特殊模式位元、群組／其他使用者可寫入的項目、指向已驗證封存檔結構外部的連結以及擁有權變更。分發既不會變更目前選取的執行時期，也不會啟動後端。

### 分發、檢視與啟用 {#distribute-review-and-activate}

若要先進行金絲雀部署再推送至正式環境，請替換為實際的 40 字元提交雜湊與已註冊的節點名稱。若未提供節點引數，控制器會依名稱順序選取所有已註冊的遠端節點。本機控制器有其獨立的交接程序。

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

對於排程維護時段內的已驗證批次，可透過單一指令要求執行分發、驗證與啟用。

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

使用 `--stage` 時，控制器會將每個服務中的執行時期比對至確切的目錄變體，透過已註冊的 SSH 連線傳輸，並要求接收端安裝進行驗證與儲存。預備（staging）會保留目前的啟用選取項目。若要檢查已透過 `omnitron backend install <runtime>` 安裝的建置版本，請省略 `--stage`。只要有單一目標受阻，整個計畫便無法啟用。成功的計畫會記錄確切的回復構件、候選版本、目前選取項目修訂版（`preflightSelectionRevision`，由 `fleet rollout status` 輸出並顯示於 Console 的 **Owner and rollback details**）、後端 PID、擁有者及應用程式清單。計畫同時會繫結生效中的組態摘要以及確切的備份作業 ID 與修訂版。CLI 與 Console 會在套用前顯示這些取消權限；已完成的備份封存檔則會予以保留。若尚未嘗試的 schema-5 Linux 系統轉換已透過直接安裝獨立完成，請使用 `fleet rollout system-transition observe-external <inboxId> --review <sha256>` 進行對帳，並使用 `pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>` 淘汰過時的 `pending: 'prepare'` 日誌項目。

在 Console 中開啟 **Nodes → Managed backend updates → Plan update**。選擇目錄提交並依金絲雀順序選取伺服器，或明確選擇 **All registered remote nodes**。空白選取不會授權整個機群。若需要進行分發，請啟用 **Stage from controller catalog**。檢視每台伺服器的結果後，選擇 **Apply reviewed plan**。Nodes URL 中的 `?rollout=<plan-id>` 與 `fleet rollout status <plan-id>` 皆指向同一個已持久化的作業。CLI 與 Console 會顯示整體批次狀態與每個目標的結果。若準備階段受阻，請在 Console 中檢查受影響的目標，或在 `omnitron --json fleet rollout status <plan-id>` 中查看其 `data.targets[].reason`。該原因會說明失敗的檢查項目。例如，若守護者回報有作業正在進行中，請先檢查該作業，再準備新的計畫。原始回執仍可透過其 ID 查詢。

進階工作區原始碼套件面板（source bundle panel）回報的是另一項舊版作業。每次成功交接後，控制器會檢查應用程式就緒狀態與擁有者身分，然後繼續處理下一台伺服器。若您的驗收程序還要求複寫水位線推進、公開交易成功或由維運人員檢視結果，請為金絲雀部署建立單獨一個計畫，並在完成該檢查後再為其餘伺服器提交第二個計畫。管理員工作階段可準備、啟動及對帳推出作業；讀取權限則可讓維運人員與檢視者追蹤進度。每項伺服器作業都會重新檢查發起管理員的權限。

健康的集區輪替可能會在驗證後變更 PID 或清單摘要。若尚未開始派送，請建立新計畫並檢視其最新的身分識別，並保留原始回執以供稽核。因資訊過時而遭拒絕，並不代表已發生啟用或已執行回復。派送後，請檢查原始 ID；持續追蹤仍在執行中的作業，並在對帳不確定的結果後再建立另一個計畫。

自動復原會依循接任者已驗證的控制器授權，並保留經檢視的組態。其取消清單為空：回復作業無法取消在原始檢視之後啟動的備份。必須等新的作用中嘗試完成後，回復才能進行排空。未包含經檢視備份准入的歷史計畫仍可讀取，但無法啟用；請針對目前協定準備新計畫。

### 退回已接受的節點 {#reverse-an-accepted-node}

使用新的計畫 ID 退回一個已成功接受且狀態健康的目標。僅指定單一節點並使用其先前的完整來源提交。由於其保留的執行時期已安裝，請省略 `--stage`。

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

套用前請先檢查 JSON。確認只有一個就緒目標，且擁有者身分與 PID 均未變更。其 `previous` 必須與已接受的執行時期相符，其 `candidate` 則必須與正向回執中為該節點儲存的完整 SHA-256 相符。JSON 會顯示完整的雜湊值。

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

若就緒狀態已降級，請停止進一步更新，並檢查選取項目、擁有者與清單。請先對帳不確定的回執。對帳僅觀察結果而不將其退回。遭拒絕的退回計畫需要另行檢視的隔離復原程序（fenced recovery procedure）。

### 追蹤批次或復原中斷的交接 {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

規劃會立即回傳一個 ID，同時驗證作業繼續進行。加上 `--apply` 時，CLI 會等待驗證完成後再提交經檢視的身分識別。自動化流程請使用 `--json`，而當呼叫端需要等冪規劃時，請使用 `--request-id <uuid>`。相同的 ID 會繫結所要求的提交、節點選取與預備選擇。提交後關閉用戶端時，已接受的工作仍會留在控制器上繼續執行。

發生啟用失敗時，控制器會停止派送後續節點並記錄觀察到的結果。派送前的拒絕會讓現有執行版本保持不動。標記為 `failed` 的目標可能代表原始執行時期、PID 與選取修訂版皆未變更；標記為 `rolled-back` 的目標則必須有「先啟用、再回復至已釘選的先前執行時期」之證據。僅看到先前的構件並不足以證明已發生回復。

若已確認的候選版本就緒檢查失敗，只要守護者仍能驗證擁有權，即可將控制權交還。先前已成功的節點會保留其已接受的版本。因此，批次狀態可能為 `failed`，同時較早的目標為 `succeeded`，而較晚的目標從未派送。CLI 與 Console 會保留這些逐目標結果，包含在無法進行後續讀取時的權威對帳結果。

派送後若出現 `uncertain` 回執，會阻擋新的推出作業，直到對帳程序檢查即時證據為止。對帳僅觀察節點狀態，不會重播交接或修復不健康的應用程式。若無法證明身分，該作業會維持不確定狀態。檢視終止結果後，請為其餘任何節點建立新計畫。

採用領導者選舉的多控制器叢集需要在接收端跨領導者進行隔離（fencing）；此工作流程在該組態下會拒絕派送。升級執行擁有者、變更 Node 版本或套用結構描述（schema）變更，皆各自需要經過獨立驗證的轉換程序。本機 Console 容器則遵循其控制器的發布程序。

### 服務單元檔案保留 {#service-unit-file-preservation}

Systemd 復原會保留經檢視服務檔案的擁有者與權限位元，即使在受限的處理程序 umask 下亦然。它會寫入一個獨佔的暫存一般檔案、排清（flush）緩衝區、重新檢查原始身分與內容，然後以不可分割（atomic）的方式取代該檔案並排清其目錄。若任一路徑存在符號連結或發生並行變更，系統會拒絕取代而非追蹤該連結。
