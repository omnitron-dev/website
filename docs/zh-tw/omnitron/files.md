---
id: "zh-tw/omnitron/files"
slug: "/zh-tw/docs/omnitron/files"
title: "檔案工作區"
description: "透過相同的稽核 Console 與 CLI 合約，跨 Omnitron 節點瀏覽、編輯與傳輸檔案。"
locale: "zh-tw"
canonicalId: "omnitron/files"
canonicalSha256: "6e49e64f20ff2a74"
---

# 檔案工作區 {#file-workspace}

在 Console 中開啟 **Files**。面板 **A** 與 **B** 都會在本機背景服務上開啟。每個面板都可以容納本機與遠端位置的分頁。開啟 Files 不會連線到遠端檔案系統。節點必須執行相容的 Omnitron 背景服務。在節點升級或原則變更後，請使用面板的 **Refresh** 按鈕重新載入其可用的根目錄與目錄清單。連線與權限失敗會持續顯示，直到成功重試為止；無法連線的節點不會被視為空的檔案系統。檔案操作透過經過驗證的 Netron 網狀網路進行；不需要 SFTP 伺服器或瀏覽器端持有的 SSH 憑證。

**本機指的是背景服務主機。** 上傳（Upload）與下載（Download）則是指執行瀏覽器的電腦。選取專案不會限制檔案系統權限：這是一個管理員工作區。

## 從位置開始 {#start-with-a-location}

1. 若要在本機作業，請直接在任一面板中瀏覽。若要開啟其他位置，請按該面板中的 **+** 並選擇一個節點。若要比較同一個節點上的兩個目錄，請再次選擇該節點。按 Escape 可取消操作，不會開啟分頁或讀取遠端檔案系統。
2. 只匯出一個檔案區域的節點會直接開啟該區域。預設的 **Filesystem** 是背景服務主機上的 `/`，權限受限於其作業系統權限。如果節點匯出多個區域，請選擇其中一個；唯讀區域會有標記。分頁會保留其節點、區域與目錄歷史紀錄。若要變更節點或區域，請開啟另一個分頁。如果某個區域的存取權限遭到撤銷，該分頁會回報此狀況，而不會自動切換至其他區域。
3. 按目錄名稱、Enter 鍵或方向鍵右鍵即可開啟目錄。每個非根目錄的清單都包含 **..**；在其上按 Enter 鍵或方向鍵左鍵可返回上層目錄。在空白或已篩選的目錄中，上層目錄列仍會保留，且絕不會成為選取或變更操作的目標。您可使用路徑導覽列（Breadcrumbs）、上一頁／下一頁、上層目錄或路徑編輯器來導覽。每個面板支援八個可獨立導覽的分頁。
4. 使用核取方塊或空白鍵選取項目；Shift+點擊可選取範圍。精簡導覽工具列會以 **A → B** 或 **B → A** 清楚顯示複製方向，並提供具備名稱的圖示操作，包括新增資料夾、上傳與切換面板焦點。複製會在啟動背景服務工作前先檢視確切的來源與目的地。
5. 開啟 **Transfers** 以檢視階段、檔案／位元組進度、目前路徑、失敗項目，以及暫停／繼續／取消操作。針對選取的目錄，複製對話框也會提供封存（Archive）與打包還原（Pack & restore）選項。佇列會區分來源快照、編碼、已編碼位元組傳輸、還原與發佈階段；僅完成位元組傳輸並不代表目的地已準備就緒。

在較窄的視窗中，A/B 切換器一次只顯示一個面板，但不會捨棄另一個面板的狀態。在較寬的視窗中，可拖曳分隔線，或將焦點移至分隔線後按方向鍵左／右鍵來調整寬度。清單會在面板內部捲動。每個目錄頁面最多包含 200 個項目；**Load next 200 entries** 可延伸目前清單。篩選與排序會套用至已載入的項目；目錄會優先排序。隱藏項目可從面板選單中顯示。

| 快捷鍵（當焦點位於面板內時） | 動作 |
| --- | --- |
| Tab / Shift+Tab | 透過鍵盤或指標進入後，切換檔案面板 |
| Escape | 在清單與面板工具之間切換；於工具列中使用 Tab 會依一般控制項順序移動 |
| F6 / Shift+F6 | 離開面板並移至下一個／上一個 Console 區域 |
| Enter / Space | 開啟／選取目前焦點所在的項目 |
| Left / Right | 返回上層目錄／開啟目前焦點所在的目錄 |
| Up / Down | 上下移動列焦點 |
| Alt+Left / Alt+Right / Alt+Up | 上一頁／下一頁／上層目錄 |
| Ctrl/Command+L | 編輯相對於根目錄的路徑 |
| F2 / F4 / F5 | 重新命名／編輯／檢視複製到另一面板的操作 |
| Delete | 檢視將所選項目移至垃圾桶的操作 |

從側邊欄以鍵盤進入時，焦點會落在與指標進入時相同的清單目標上。點擊欄位或選擇器會保留原生的輸入行為；對話框與編輯器則由各自管理其按鍵行為。作用中的游標只會顯示在所屬面板中，且與已選取的檔案無關。長按導覽鍵會重複移動列焦點。

面板選單也提供新增檔案、新增資料夾、上傳、下載與從垃圾桶還原。系統會顯示符號連結（Symlink），但不會自動跟隨；請直接瀏覽至實際目標路徑。特殊檔案、Socket 與裝置檔不會作為一般內容開啟。

## 編輯檔案而不覆蓋他人的變更 {#edit-without-losing-another-writers-change}

編輯器會按需載入，並支援最大 1 MiB 的 UTF-8 檔案、八個緩衝區、搜尋／取代、復原、行號顯示，以及 JSON／JavaScript／TypeScript 語法突顯。按 Ctrl/Command+S 可儲存已變更的可寫入緩衝區。切換佈景主題、自動換行、語言標籤與唯讀狀態時，會保留 CodeMirror 執行個體、游標位置與復原歷史紀錄。編輯器會將焦點設在作用中的文件上、顯示行／欄與選取長度，並為過長的行提供 Wrap 自動換行控制項。F6 可在對話框內的分頁、工具與文件之間循環切換焦點；按 Escape 可將編輯器最小化而不會捨棄緩衝區。當編輯器最小化或您切換到 Console 的其他區段時，緩衝區仍會保留在記憶體中；若嘗試離開頁面，系統會針對尚未儲存的緩衝區發出警告。緩衝區會在登出時清除，且不會儲存於瀏覽器儲存空間中。

儲存時需要提供讀取時傳回的版本資訊。過時的版本會遭到拒絕，並完整保留緩衝區內容。**Save copy** 會建立不同檔名的副本而不會覆寫原檔。**Reload** 在取代目前緩衝區前需要確認。關閉尚未儲存變更的緩衝區時也需要確認。在工作區內重新命名檔案或其上層目錄時，系統會更新已開啟緩衝區的位置而不會遺失未儲存的文字；原本已過時的版本仍會維持過時狀態。UTF-8 BOM 與一致的 LF／CRLF／CR 換行符號都會獲得保留。混合換行符號的檔案會以唯讀模式預覽。二進位資料與較大的檔案則改用傳輸／下載功能處理。

暫存的一般檔案會在不可分割（atomic）發佈之前完成同步。現有的文字檔案會保留擁有者／群組以及基本權限位元。文字取代或複製不會保留 ACL、擴充屬性、稀疏檔案配置（sparse layout）與硬連結（hard-link）關係。版本檢查會序列化 Omnitron 的寫入作業；它們並非針對無關處理程序的作業系統層級比較並交換（compare-and-swap）。請避免同時透過其他高權限程式編輯同一個檔案。

## 依節點設定存取權限 {#configure-access-per-node}

預設匯出 `/` 並不會將背景服務提升至 root 權限。無法讀取的目錄與檔案會傳回權限錯誤。請在 `~/.omnitron/config.json` 中獨立設定每個節點，透過正常的受控部署流程重新啟動節點，並檢視 **Files → Node → Root**。請將 `files` 欄位合併到現有的 JSON 物件中，並保留其角色、驗證與傳輸設定。這是背景服務設定，而非專案 `omnitron.config.ts` 中的 `daemon` 區塊。

```json
{
  "files": {
    "enabled": true,
    "roots": [
      { "id": "projects", "label": "Projects", "path": "/srv/projects", "protectedPaths": ["production/shared-data"] },
      { "id": "logs", "label": "Logs", "path": "/var/log", "readOnly": true }
    ]
  }
}
```

| 設定 | 效果 |
| --- | --- |
| 省略 `files`，或 `files: { enabled: true }` | 取得 `/` 檔案系統根目錄的管理員存取權 |
| `files.roots: [...]` | 以明確匯出的項目取代預設設定，最多 32 個根目錄 |
| 根目錄上的 `readOnly: true` | 拒絕編輯、上傳、作為複製目的地、重新命名、移至垃圾桶與還原操作 |
| `files.roots: []` 或 `files.enabled: false` | 不匯出任何目錄 |

根目錄 ID 是穩定的 API 識別碼；標籤僅供顯示用途。路徑必須為絕對路徑。相對於根目錄的請求路徑會拒絕目錄遍歷、保留的暫存名稱、控制字元與符號連結元件。在背景服務的生命週期內，根目錄會固定繫結至其標準路徑與檔案系統識別。變更已固定的目錄需要檢視設定並重新啟動。這些檢查用於限制 API 用戶端；它們並不構成針對本機高權限處理程序競態替換目錄的作業系統沙箱。對於不受信任的本機工作負載，請使用作業系統身分與掛載隔離。

結構安全性會在每個節點上獨立強制執行，不受 Console 影響。匯出的根目錄與固定的關鍵主機目錄（包含 `/etc`、`/usr`、`/var`、macOS 的 `/System` 與 `/Users`，以及其結構別名／子目錄）無法重新命名或移至垃圾桶。若要為應用程式特定的項目新增保護，請使用相對於根目錄的路徑，在根目錄設定中加入 `protectedPaths`。受保護的項目及其上層目錄無法被移動位置；一般子項目仍可依現有的根目錄權限進行瀏覽、編輯與重新命名。這是結構性保護，而非全面性的檔案系統寫入鎖定或作業系統沙箱。自訂路徑會疊加在既有的固定保護規則之上。

重新命名只會變更同一個上層目錄內的單一名稱。UI 與節點都會拒絕空白／保留名稱、斜線、控制字元以及超過 255 個 UTF-8 位元組的名稱。表單會在送出前進行驗證；直接的 API／CLI 請求也會在節點端接受相同的檢查。隨根目錄傳回的 `protectedPaths` 是僅供 UI 參考的投影資訊，而非授權依據。較舊的節點需要更新後端，才能強制執行新的原則。

暫存寫入與可復原的垃圾桶位於目的地檔案系統中該項目上層目錄內的私有 `.omnitron-files` 目錄中。該目錄必須屬於背景服務使用者，且權限模式為 0700。它會從清單中隱藏，且無法透過 API 定址存取。這種設計允許匯出 `/` 而不需要 `/` 的寫入權限，同時也能避免跨檔案系統進行不可分割重新命名的問題。

## 傳輸協定與復原 {#transfer-protocol-and-recovery}

`OmnitronFiles` 是由 Console 與 CLI 共用的面向人員服務。每個公開方法都需要 `admin` 權限；敏感呼叫會獨立於快取的傳輸授權之外，重新驗證目前的人員工作階段。內容讀取與寫入意圖皆會經過稽核。必要的意圖持久化會採取失敗關閉（fail-closed）機制。檔案內容與區塊酬載不會寫入稽核詳細資訊。

`OmnitronFileNode` 是經過驗證的網格（mesh）端點。它需要帶有 `mesh:` 主體的已簽署 `service_role` 身分，並公開 `invoke`（具型別的 v1 檔案請求聯集，絕非任意 RPC 名稱或 Shell 命令）與 `confirmArchiveRetirement`（僅限從屬節點的接收端通知，用於在確認控制器版本升遷後驗證已汰除的傳輸封存檔）。控制平面對等節點會為操作者身分建立命名空間；上傳收據與垃圾桶皆由該操作者擁有。主節點透過現有的 `SlaveConnector` 解析已註冊的節點 ID。人員瀏覽器憑證無法呼叫此網格端點。機群 TCP 傳輸會將已驗證的對等節點身分帶入服務守衛與稽核所使用的相同呼叫情境；缺少身分時會採取失敗關閉機制。

上傳准入具有由呼叫端產生的冪等金鑰（idempotency key），會在遠端起始請求前先行持久化，因此即使遺失回應也不會配置另一個工作階段。複製操作會先建立有界限的清單，接著每次傳輸一個已驗證的區塊。接收節點會在推進其持久確認（durable acknowledgement）之前先同步位元組。僅當重複訊框與其已確認的內容相符時才會被接受。SHA-256 保護每個區塊；認可（commit）時會記錄完整的目的地雜湊。一般檔案的發布會從私有暫存區使用不覆寫連結（no-overwrite link），因此未完成的檔案不會以其最終名稱顯示。遺失的認可回應會根據已記錄的目的地 inode 與收據進行核對，而不會盲目地作為新複製操作重試。

一般檔案傳輸透過現有的 Netron RPC（`capacity = 1`）使用序列化的 256 KiB base64 訊框，提供有界限的記憶體與明確的背壓（backpressure），編碼額外負擔約為三分之一。已准入的本機不可變封存檔傳輸最高可協商至 2 MiB base64 訊框（最多管線化 `min(6, floor(4 MiB / limit))` 個進行中的 RPC 並採有序持久汰除），以及最高 8 MiB 的僅摘要接收端 TAR 成員重用（`reuseArchiveChunk`）。跨節點位元組目前經由協調背景服務（daemon）傳遞，而非瀏覽器。對等節點間的直接二進位串流仍屬於未來的協定最佳化項目，並非目前的保證功能。

協調器會將清單與進度持久化至現有的背景服務狀態儲存區。重新啟動後的工作會變為**已中斷**（interrupted），並需要明確執行繼續（Resume）。新工作會持久化其原始請求，因此明確執行繼續時可以重試已中斷的規劃。沒有該請求的舊版工作則需要重新建立複製操作。已儲存的封存計畫一律會重用其已准入的不可變快照，而非默默重新擷取已變更的來源檔案。暫停（Pause）會在下一個檢查點生效；進行中的區塊仍可完成。在規劃期間以及傳輸區塊之間，系統會重新檢查目前的授權狀態。取消（Cancel）會在結果明確時移除未完成的暫存資料；它絕不會回溯已經發布的檔案。狀態不明的認可必須在取消前先進行核對。

在一般 **Files** 模式下，現有的目的地檔案絕不會被覆寫，且現有目錄可以接收額外複製進來的項目。複製是逐檔案的操作，而非交易式的目錄樹快照：來源檔案的變更會導致該檔案的版本檢查失敗，而先前已完成的檔案則會保留。建立清單後來源目錄即使發生變更，也不會使該清單變成即時鏡像。

| 界限 | 目前數值 |
| --- | --- |
| 文字編輯器 | 1 MiB UTF-8，8 個瀏覽器緩衝區 |
| 目錄 | 10,000 個項目；每頁 200 個 |
| 複製清單 | 200 個已選來源、10,000 個項目、32 個路徑組成部分 |
| 檔案 / 複製酬載 | 100 GiB |
| 並行協調器工作 | 4 |
| 每節點封存準備 / 還原 | 2 / 2 |
| 並行節點請求 / 未完成寫入 | 32 / 32 |
| 保留的工作 | 100；已完成/已取消且確認清理完畢的工作會釋出空間（待處理的目錄傳輸收據會在逐出期間保留） |
| 節點上傳/垃圾桶收據 | 各 1,000 筆；未完成的寫入與未還原的垃圾桶項目絕不會自動過期 |
| 可攜式瀏覽器下載 | 32 MiB；較大檔案請使用 CLI |

協調器僅在持久化其下一個游標之後才會確認最終收據；這能在不刪除已發布檔案的情況下釋出收據容量。瀏覽器與 CLI 上傳會在收到成功的認可後進行確認。當日誌已滿時，未確認的已完成/已中止收據可在 30 天後回收。已還原的垃圾桶收據在日誌已滿時即可回收。若達到上限卻沒有可回收的紀錄，操作會明確失敗；檔案不會被默默清除。還原操作會使用原始的檔案系統身分，核對在日誌確認失敗前即已成功的移動作業；無關的目的地仍會視為衝突。垃圾桶項目會持續佔用磁碟空間，直到被還原或由管理員在工作區外處理為止。永久清除與可設定的磁碟配額尚未實作。請勿將工作區作為備份系統使用。

瀏覽器的上傳/下載進度屬於該頁面；離開或關閉頁面可能會中斷這些操作，且卸載工作區（包括存取權限被撤銷後）會同步關閉傳輸准入，使待處理的 Promise 不會發出後續呼叫。若批次處理中途有項目失敗，多項目丟棄至垃圾桶會回報確切的部分進度（`Moved to trash: X of Y confirmed... Z not attempted`）。即使對於空檔案（0 位元組），瀏覽器下載仍會以嚴格的 EOF 與大小界限讀取並驗證初始區塊。節點對節點的傳輸由背景服務擁有。當瀏覽器上傳遺失其發布回應時，請在重試前先檢查畫面顯示的收據。請勿假設網路錯誤即代表沒有檔案被發布。

## 透過封存檔複製目錄 {#copy-a-directory-through-an-archive}

選取剛好一個目錄、選擇另一個面板的目的地，然後開啟「複製」（Copy）。輸出模式為明確指定：

| 模式 | 結果 |
| --- | --- |
| **Files** | 一般遞迴複製；每個檔案會分別發布 |
| **Archive** | 在目的地建立一個新的封存檔，不進行解壓縮 |
| **Pack & restore** | 將來源封存檔傳輸並驗證後，還原至一個新的目的地資料夾 |

在對所選節點進行能力探測後，系統會顯示格式選擇器。當所需的編解碼器通過探測時，支援的轉接器涵蓋 TAR、gzip/bzip2/xz/Zstandard TAR、ZIP 與 7-Zip。封存可用性會在來源端進行檢查；還原則同時需要目的地端的解碼器。目前的目的地端探測要求本機必須具備可正常運作的編碼器/解碼器配對；僅有解碼器的安裝環境不會被回報為可用。7-Zip 目前僅能產生封存檔。格式絕不會從副檔名推斷，也不會僅因執行檔存在就顯示為可用。選定的封存檔名稱必須以該格式的副檔名結尾；還原後的資料夾則使用純文字的已驗證名稱。能力資訊會顯示其觀測時間，且在節點曾不可用後可以重試探測；一般複製則始終可用。

來源端會建立一個帶有界限清單的私有快照，並在編碼前驗證每個檔案及重新檢查目錄樹。系統僅接受一般檔案與目錄：不接受符號連結、裝置檔、已匯出的根目錄或受保護的結構樹。限制為 10,000 個項目、32 個路徑組成部分，以及來源位元組與編碼後位元組各 100 GiB。來源快照儲存與編碼資料在完成或取消前會持續佔用磁碟空間。暫停會在檢查點停止協調器作業；節點上已准入的快照/還原作業仍可完成。進行中的原生封存工作也會阻擋後端交接（handoff）；關機時會在釋放其日誌前先取消並排空這些工作。取消操作會請求清理，並保留尚未解決的發布作業以供明確復原。

封存檔使用一般的原子性檔案發布收據。還原的目錄則使用獨佔的目的地保留區與已記錄的檔案系統身分：現有項目絕不會被替換，且資料夾可能會在其已驗證的內容發布期間變為可見。這**並非**原子性的目錄樹重新命名。已確認並上傳至 `~/.omnitron/releases/<release>`（當未設定 `OMNITRON_RELEASES_DIR` 時）的網格目錄上傳作業，也會記錄私有的實體發布收據（`files:release-ack:<uploadId>`），以便控制器日後透過 `OmnitronFileNode.confirmArchiveRetirement` 通知閒置的從屬節點，在確認版本升遷後安全地回收已被取代的發行封存檔。佇列會標記尚未完成的發布；繼續操作會核對同一份收據，而非啟動另一次複製。取用者必須等待狀態變為 **completed** 後才能使用該資料夾。封存工具僅輸出位元組；它們不會選擇檔案系統路徑，也不會將封存項目解壓縮至公開目錄。由已准入的清單決定路徑、長度與雜湊值。還原後的檔案會保留清單中的基本權限位元。可攜式封存編碼會保留執行/群組/其他使用者權限位元，同時確保檔案具備擁有者讀取權限，以及目錄具備擁有者讀取/寫入/搜尋權限；擁有權、ACL 與擴充屬性則不會被傳輸。

若複製或取消已完成，但無法確認來源快照移除或目的地收據清理是否完成，結果會保持為已完成/已取消並附帶 **cleanup pending**（待清理）狀態。**Retry cleanup**（重試清理，CLI 為 `files resume`）只會重試該清理動作，不會重複傳輸或覆寫目的地。此類工作會一直保留到清理確認完成為止。

## CLI {#cli}

`omnitron files` 使用相同的服務。所有命令皆支援全域 `--json` 模式。本機 CLI 擁有受信任的本機 Socket 身分；它不會繼承瀏覽器帳號，因此其傳輸與垃圾桶擁有權是獨立分開的。

```bash
omnitron --json files roots --node local
omnitron --json files list srv --node local --root system
omnitron --json files stat srv/project/config.json --root system
omnitron --json files read srv/project/config.json --root system
omnitron --json files copy srv/project --root system \
  --to-node <registered-node-id> --to-root system --to-path srv/staging
omnitron --json files archive-formats --node <source-node> --to-node <destination-node>
omnitron --json files copy srv/project --node <source-node> --root system \
  --to-node <destination-node> --to-root system --to-path srv/staging \
  --archive-format tar.gz --archive-output archive --archive-name project.tar.gz
omnitron --json files copy srv/project --node <source-node> --root system \
  --to-node <destination-node> --to-root system --to-path srv/staging \
  --archive-format tar.gz --archive-output directory --archive-name restored-project
omnitron --json files transfers
omnitron --json files pause <transfer-id>
omnitron --json files resume <transfer-id>
omnitron --json files cancel <transfer-id>
```

`files list --after <name> --revision <version>` 會請求下一頁目錄內容。`files save <path> --from <local-file> --version <version>` 會執行經檢查的儲存；`--version new` 則會在不替換現有檔案的情況下建立檔案。成功執行 `omnitron --json files save` 會回傳帶有新修訂版本的檔案中繼資料。請使用該修訂版本進行下一次經檢查的編輯。`files rename <path> --to <root-relative-path> --version <version>` 與 `files trash <path> --version <version>` 需要明確指定觀測到的版本；重新命名的目的地必須保留相同的父目錄。請使用 `files trash-list --root <id>` 與 `files restore <trash-id> --node <id>` 進行復原。`files mkdir <path> --root <id>` 用於建立目錄。

`files upload <path> --from <local-file> --root <id>` 會串流傳輸已驗證的區塊。`files download <path> --to <new-local-file> --root <id>` 會先在本機暫存並拒絕覆寫。在發生狀態不明的上傳後，`files upload-status <id>`、`files upload-finish <id>` 與 `files upload-abort <id>` 可在所選的 `--node` 上檢查或核對其收據。完成操作無法發布不完整的資料；中止操作無法捨棄尚未解決的認可中收據。

## 具型別 API 用戶端 {#typed-api-clients}

相同的已驗證服務可透過 `@omnitron-dev/omnitron/dto/services` 中的 `IOmnitronFilesService` 取得。請經由您現有的已驗證 Netron 連線取得其 `OmnitronFiles` 代理物件；人員操作呼叫需要與 Console 相同的即時管理員工作階段。請勿直接呼叫內部 mesh 端點。

```typescript
import type {
  IOmnitronFilesService,
  FileLocation,
  FileArchiveFormat,
  FileArchiveOptions,
  FileTransfer,
} from '@omnitron-dev/omnitron/dto/services';

async function copyFolder(
  files: IOmnitronFilesService,
  source: FileLocation,
  destination: FileLocation,
  format: FileArchiveFormat,
  name: string,
  output: FileArchiveOptions['output'],
): Promise<FileTransfer> {
  const entry = await files.stat(source);
  if (entry.kind !== 'directory') throw new Error('Select one directory');
  const capabilities = await files.archiveFormats({
    nodeId: source.nodeId, destinationNodeId: destination.nodeId,
  });
  if (!capabilities.formats.some(item => item.format === format && item.outputs.includes(output))) {
    throw new Error('The selected node pair does not support this format and output');
  }
  return files.copy({
    sources: [{ ...source, version: entry.version }],
    destination,
    archive: { format, name, output },
  });
}
```

傳回的工作屬於准入（admission）結果，而非完成回執。請讀取 `transfers` 並使用 `controlTransfer` 進行暫停、繼續或取消操作。請等待狀態變為 **completed** 並個別檢查 `cleanupPending`；`bytes === totalBytes` 並不代表還原或發佈已確認完成。由於功能支援度在觀測之後仍可能有所變動，因此准入與執行階段都會再次驗證所選取的格式。

| 合約 | 說明 |
| --- | --- |
| `FileLocation` | 已註冊節點、匯出的根目錄及相對於根目錄的路徑 |
| `FileRoot`、`FileEntry` | 根目錄原則與觀測到的中繼資料／版本；中繼資料本身不具備授權效力 |
| `FileDocument` | 受限大小的 UTF-8 內容、BOM 與用於核對儲存的版本資訊 |
| `FileArchiveCapabilities` | 觀測到的節點格式、支援的輸出模式與限制 |
| `FileTransfer` | 持續性階段、進度、發佈憑證、錯誤與清理狀態 |

`FILE_ARCHIVE_FORMATS` 僅列出通訊協定支援的格式，並不代表這些格式已安裝於特定節點上。`fileNameError` 與 `fileStructureError` 支援建議性的 UI 驗證；節點端仍會獨立強制執行名稱、結構與授權檢查。

## 設計參考與擴充點 {#design-references-and-extension-points}

此互動模型比較了桌面、終端機與瀏覽器環境中具代表性的檔案管理員，並非旨在列舉所有檔案管理員。

| 參考專案 | 採用原則 |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) 與[傳輸佇列](https://winscp.net/eng/docs/ui_queue) | 獨立窗格、明確的來源／目的地與背景進度 |
| [Total Commander](https://www.ghisler.com/featurel.htm) | 雙面板操作與伺服器對伺服器作業 |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | 高效率的鍵盤導覽與整合式編輯 |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | 分頁、快速導覽與漸進式詳細資訊 |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | 清晰的來源／目的地標示與獨立檢視 |
| [File Browser](https://github.com/filebrowser/filebrowser) 與 [Filestash](https://www.filestash.app/sftp-client.html) | 結合瀏覽、傳輸與編輯的瀏覽器工作區 |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | 編輯時清楚呈現遠端連線身分 |

Prism 提供具備獨立關閉控制項的分頁、表格檢視區（viewport）、確認對話方塊、佈景主題與應用程式版面配置。MUI 提供表格、選單、麵包屑導覽、響應式對話方塊及無障礙控制項。CodeMirror 提供延遲載入的程式碼編輯引擎，而非另外引入一套富文本編輯器。新增此工作區無須重新建置任何共用的 Titan/Prism 套件。

後續規劃刻意與 v1 合約分離，包含：直接已驗證二進位傳輸、持續性瀏覽器上傳對帳（reconciliation）、目錄比對／同步、遞迴索引搜尋、可設定的垃圾桶保留期限／配額、更豐富的預覽編解碼器，以及選用的逐根目錄委派代理授權。代理存取權限必須是對人員授權的明確限縮，而非將管理員權杖直接交給供應商 SDK。請參閱[代理架構](./agents.md)與[存取控制](./access.md)。

進行中的封存檔快照與還原任務在結束之前會阻擋後端交接（handoff）。守護行程（daemon）關閉時，會先取消並排空其子程序，再關閉私有的暫存區儲存空間。
