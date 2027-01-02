---
id: "zh-tw/omnitron/files"
slug: "/zh-tw/docs/omnitron/files"
title: "檔案工作區"
description: "透過同一套經過稽核的 Console 與 CLI 契約，跨 Omnitron 節點瀏覽、編輯與傳輸檔案。"
locale: "zh-tw"
canonicalId: "omnitron/files"
canonicalSha256: "6c07a0cf0c1b5f45"
---

# 檔案工作區 {#file-workspace}

在 Console 中開啟 **檔案**。面板 **A** 與 **B** 預設都會開啟本機背景程式所在位置。每個面板皆可容納本機與遠端位置的分頁。開啟「檔案」時不會主動連線至遠端檔案系統。節點必須執行相容的 Omnitron 背景程式。在節點升級或原則變更後，請使用面板的 **重新整理** 按鈕重新載入其可用的根目錄與目錄清單。連線與權限失敗會持續顯示，直到成功重試為止；無法連線的節點不會被視為空檔案系統。檔案操作透過經過驗證的 Netron 網狀網路進行，無需 SFTP 伺服器或由瀏覽器保存 SSH 憑證。

**本機指的是背景程式所在主機。**「上傳」與「下載」則是相對於執行瀏覽器的電腦而言。選取專案並不會限制檔案系統權限：這是一個管理員工作區。

## 從選擇位置開始 {#start-with-a-location}

1. 若要在本機作業，可直接在任一面板中瀏覽。若要開啟其他位置，請按該面板中的 **+** 並選擇節點。若要比較同一節點上的兩個目錄，再次選擇該節點即可。按 Escape 可取消操作，不會開啟分頁或讀取遠端檔案系統。
2. 僅匯出單一檔案區域的節點會直接開啟該區域。預設的 **檔案系統** 為背景程式主機上的 `/`，並受其作業系統權限規範。若節點匯出多個區域，請選擇其中之一；唯讀區域會有標記。分頁會保留其節點、區域與目錄歷史紀錄。若要變更節點或區域，請另開新分頁。若某個區域的存取權限遭撤銷，該分頁會回報此狀況，而不會自動切換至其他區域。
3. 可透過點擊目錄名稱、按 Enter 或右方向鍵開啟目錄。每個非根目錄清單皆包含 **..**；在其上按 Enter 或左方向鍵即可返回上一層目錄。上一層目錄列在空目錄或篩選後的目錄中仍會保留顯示，且永遠不會成為選取或變更操作的目標。您可使用路徑導覽列、上一頁／下一頁、上一層或路徑編輯器進行導覽。每個面板支援八個可獨立瀏覽的分頁。
4. 可使用核取方塊或空白鍵選取項目；按住 Shift 並點擊可選取範圍。精簡導覽工具列會持續以 **A → B** 或 **B → A** 顯示複製方向，並提供具備名稱的圖示操作按鈕，包含「新增資料夾」、「上傳」與面板焦點切換。執行複製前會先檢視確切的來源與目的地，確認後才會啟動背景程式作業。
5. 開啟 **傳輸** 可查看階段、檔案／位元組進度、目前路徑、失敗項目，以及暫停／繼續／取消操作。針對選取的目錄，複製對話方塊亦提供「封存（Archive）」與「打包並還原（Pack & restore）」選項。佇列會區分來源快照、編碼、已編碼位元組傳輸、還原與發佈階段；僅僅位元組傳輸完成並不代表目的地已就緒。

在窄視窗中，A/B 切換鈕一次僅會顯示單一面板，但不會捨棄另一個面板的狀態。在較寬的視窗中，可拖曳分隔線，或將焦點移至分隔線並按左／右方向鍵來調整寬度。清單會在面板內部捲動。目錄分頁最多包含 200 個項目；點擊 **載入下 200 個項目** 可延伸目前清單。篩選與排序僅套用至已載入的項目；目錄會優先排列。隱藏項目可從面板選單中開啟顯示。

| 快捷鍵（焦點位於面板內時） | 動作 |
| --- | --- |
| Tab / Shift+Tab | 透過鍵盤或指標進入後，在檔案面板之間切換 |
| Escape | 在清單與面板工具之間切換；在工具列中按 Tab 會依一般控制項順序移動 |
| F6 / Shift+F6 | 離開面板，前往下一個／上一個 Console 區域 |
| Enter / Space | 開啟／選取目前取得焦點的項目 |
| Left / Right | 前往上一層目錄／開啟目前取得焦點的目錄 |
| Up / Down | 上下移動列焦點 |
| Alt+Left / Alt+Right / Alt+Up | 上一頁／下一頁／上一層 |
| Ctrl/Command+L | 編輯相對於根目錄的路徑 |
| F2 / F4 / F5 | 重新命名／編輯／檢視複製到另一面板的操作 |
| Delete | 檢視將所選項目移至垃圾桶的操作 |

從側邊欄以鍵盤進入時，焦點會落在與指標點擊相同的清單目標上。點擊輸入欄位或選擇器會保留原生輸入行為；對話方塊與編輯器會各自接管其按鍵操作。作用中游標僅會顯示於所屬面板中，且與已選取的檔案各自獨立。長按導覽鍵可連續移動列焦點。

面板選單亦提供「新增檔案」、「新增資料夾」、「上傳」、「下載」與「從垃圾桶還原」。符號連結會顯示但不會自動跟隨；請直接瀏覽至實際目標路徑。特殊檔案、Socket 與裝置檔不會作為一般內容開啟。

## 在不遺失其他寫入者變更的情況下進行編輯 {#edit-without-losing-another-writers-change}

編輯器會按需載入，支援最大 1 MiB 的 UTF-8 檔案、八個緩衝區、搜尋／取代、復原、行號顯示以及 JSON／JavaScript／TypeScript 語法醒目提示。Ctrl/Command+S 可儲存已變更的可寫入緩衝區。變更佈景主題、自動換行、語言標籤與唯讀設定時，會保留原有的 CodeMirror 執行個體、游標位置與復原歷史紀錄。編輯器會將焦點置於目前文件，顯示行／欄位置與選取長度，並針對過長行提供「換行（Wrap）」控制項。F6 可在對話方塊內的分頁、工具列與文件之間循環切換；Escape 可將編輯器最小化而不捨棄緩衝區。當編輯器最小化或您切換至 Console 的其他區段時，緩衝區仍會保留於記憶體中；若頁面即將卸載，系統會針對未儲存的緩衝區發出警告。緩衝區會在登出時清除，且不會儲存於瀏覽器儲存空間中。

儲存時需要提供讀取時傳回的版本資訊。過時的版本會遭到拒絕，但緩衝區內容會保持原樣。**另存副本** 會以不同的檔案名稱建立檔案而不覆寫原檔。**重新載入** 必須先經過確認，才會取代目前的緩衝區。關閉尚未儲存變更的緩衝區時亦需確認。在工作區內重新命名檔案或其上層目錄時，系統會更新已開啟緩衝區的位置而不會遺失未儲存的文字；不過原本已過時的版本仍會維持過時狀態。UTF-8 BOM 與一致的 LF/CRLF/CR 換行符號都會被保留；混合換行符號則會以唯讀模式預覽。二進位資料與較大的檔案請改用傳輸或下載功能。

暫存的一般檔案會在進行不可分割（atomic）的發佈前完成同步。既有的文字檔案會保留擁有者／群組與基本權限位元。文字取代或複製操作不會保留 ACL、擴充屬性、稀疏檔案配置（sparse layout）與硬連結關係。版本檢查僅用於將 Omnitron 的寫入作業序列化；它並非針對不相關程序所設計的作業系統級比較並交換（compare-and-swap）機制。請避免同時透過其他高權限程式編輯同一個檔案。

## 依節點設定存取權限 {#configure-access-per-node}

預設的 `/` 匯出並不會將背景程式權限提升至 root。無法讀取的目錄與檔案會回傳權限錯誤。請在 `~/.omnitron/config.json` 中獨立設定每個節點，透過您平時受控的部署流程重新啟動節點，然後在 **檔案 → 節點 → 根目錄** 中檢查設定。請將 `files` 欄位合併至既有的 JSON 物件中，並保留其角色（role）、驗證與傳輸設定。這是背景程式組態，而非專案中 `omnitron.config.ts` 內的 `daemon` 區塊。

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

| 組態設定 | 效果 |
| --- | --- |
| 省略 `files`，或設為 `files: { enabled: true }` | 對 `/` 檔案系統根目錄具備管理員存取權限 |
| `files.roots: [...]` | 以明確指定的匯出取代預設值，最多 32 個根目錄 |
| 在根目錄上設定 `readOnly: true` | 拒絕編輯、上傳、作為複製目的地、重新命名、移至垃圾桶與還原 |
| `files.roots: []` 或 `files.enabled: false` | 不匯出任何目錄 |

根目錄 ID 為穩定的 API 識別碼；標籤僅供顯示用途。路徑必須為絕對路徑。相對於根目錄的請求路徑會拒絕目錄遍歷（traversal）、保留的暫存名稱、控制字元與符號連結元件。根目錄在背景程式的生命週期內會固定繫結至其標準路徑與檔案系統識別資訊。變更已繫結的目錄需要進行組態檢視並重新啟動。這些檢查用於約束 API 用戶端；它們並不構成可防範本機高權限程序進行目錄替換競態（racing）的作業系統沙盒。針對不可信的本機工作負載，請使用作業系統身分隔離或掛載隔離。

結構安全性會在每個節點上獨立強制執行，不依賴 Console。匯出的根目錄與固定的關鍵主機目錄（包含 `/etc`、`/usr`、`/var`、macOS 的 `/System` 與 `/Users`，以及其結構別名／子目錄）皆不可重新命名或移至垃圾桶。若要保護應用程式專屬項目，請在根目錄設定中加入 `protectedPaths`，並使用相對於根目錄的路徑。受保護項目及其上層祖先目錄皆不可移動位置；一般子項目則仍可依據既有的根目錄權限進行瀏覽、編輯與重新命名。這是一種結構性保護，而非全面性的檔案系統寫入鎖定或作業系統沙盒。自訂路徑會疊加於既有的固定防護規則之上。

重新命名僅會變更同一上層目錄內的單一名稱。UI 與節點皆會拒絕空名稱／保留名稱、斜線、控制字元，以及超過 255 個 UTF-8 位元組的名稱。表單會在送出前進行驗證；直接發出的 API／CLI 請求也會套用相同的節點檢查。隨根目錄回傳的 `protectedPaths` 僅作為參考性的 UI 投影資訊，並非授權依據。較舊的節點需要更新後端才能強制執行這項新原則。

暫存寫入與可復原的垃圾桶會位於目的地檔案系統上、該項目上層目錄中的私密 `.omnitron-files` 目錄內。此目錄必須屬於背景程式執行使用者，且權限模式為 0700。它會從目錄清單中隱藏，且無法透過 API 存取。這項設計允許匯出 `/` 而無需在 `/` 具備寫入權限，同時也能避免跨檔案系統不可分割重新命名（atomic-renaming）的問題。

## 傳輸協定與復原 {#transfer-protocol-and-recovery}

`OmnitronFiles` 是由 Console 與 CLI 共用的面向使用者服務。每個公開方法皆需要 `admin` 權限；敏感呼叫會獨立於已快取的傳輸授權之外，重新驗證目前的使用者工作階段。內容讀取與寫入意圖皆會被稽核。必要的意圖持久化會採失敗關閉（fail closed）設計。檔案內容與區塊酬載不會寫入稽核詳細資料。

`OmnitronFileNode` 是經過驗證的網狀網路端點。它需要帶有 `mesh:` 主體（subject）的已簽署 `service_role` 身分，且僅接受具型別的 v1 檔案請求聯集，絕不接受任意的 RPC 名稱或殼層命令。控制平面對等節點會為操作者身分建立命名空間；上傳收據與垃圾桶皆由該操作者擁有。主控端透過現有的 `SlaveConnector` 解析已註冊的節點 ID。使用者瀏覽器憑證無法呼叫此內部端點。機群 TCP 傳輸會將已驗證的對等節點身分傳遞至服務防護與稽核所使用的同一個呼叫內容（invocation context）；若缺少身分則會失敗關閉。

上傳准許具有由呼叫端產生的冪等金鑰，會在遠端 begin 請求前持久化，以避免遺失回應時重複配置另一個工作階段。複製操作會先建立有界限的資訊清單，接著一次傳輸一個經過驗證的區塊。接收節點會在推進其耐久性確認之前先同步位元組。只有當重複訊框的內容與已確認內容相符時才會被接受。SHA-256 保護每個區塊；提交會記錄完整的目的地雜湊值。一般檔案的發布會使用來自私人暫存區的不可覆寫連結，因此尚未完成的部分檔案不會以其最終名稱顯示。遺失的提交回應會根據已記錄的目的地 inode 與收據進行協調，而非盲目地當作新複製操作重複執行。

一般檔案傳輸透過現有的 Netron RPC（`capacity = 1`）使用序列化的 256 KiB base64 訊框，提供有界限的記憶體使用量與明確的背壓（backpressure），編碼額外負擔約為三分之一。經准許的本機不可變封存檔傳輸會協商最高 2 MiB 的 base64 訊框（在途 RPC 管線化數量上限為 `min(6, floor(4 MiB / limit))`，並具順序性耐久淘汰），以及最高 8 MiB 的僅含摘要接收端 TAR 成員重用（`reuseArchiveChunk`）。跨節點位元組目前會經過協調守護行程，而非瀏覽器。直接的對等節點二進位串流仍屬於未來的協定最佳化，而非目前的保證。

協調器會在現有的守護行程狀態存放區中持久化資訊清單與進度。重啟後的工作會變為 **interrupted**（已中斷），需要明確執行「繼續（Resume）」。新工作會持久化其原始請求，因此明確的「繼續」可以重試中斷的規劃階段。沒有該請求的舊版工作則需要發起新的複製。已儲存的封存計畫一律會重用其已准許的不可變快照，而不會無聲無息地重新擷取已變更的來源檔案。「暫停（Pause）」會在下一個檢查點生效；在途區塊可完成傳輸。在規劃期間以及傳輸區塊之間都會重新檢查目前的權限。「取消（Cancel）」會在結果已知時移除未完成的暫存內容；它絕不會回溯已發布的檔案。不明確的提交必須在取消前先完成協調。

在一般的 **Files** 模式下，現有的目的地檔案絕不會被覆寫，而現有的目錄可以接收額外複製進來的項目。複製是逐檔操作，而非具交易性質的樹狀結構快照：來源檔案變更會使其檔案的版本檢查失敗，而先前已完成的檔案則會保留。來源目錄在資訊清單建立後發生變更，並不會使資訊清單變成即時鏡像。

| 限制項目 | 目前值 |
| --- | --- |
| 文字編輯器 | 1 MiB UTF-8，8 個瀏覽器緩衝區 |
| 目錄 | 10,000 個項目；每頁 200 個 |
| 複製資訊清單 | 200 個選取來源、10,000 個項目、32 個路徑元件 |
| 檔案 / 複製酬載 | 100 GiB |
| 並行協調器工作數 | 4 |
| 每個節點的封存準備 / 還原數 | 2 / 2 |
| 並行節點請求 / 未完成寫入數 | 32 / 32 |
| 保留的工作數 | 100；已確認清理的已完成 / 已取消工作會釋出空間 |
| 節點上傳 / 垃圾桶收據數 | 各 1,000 筆；未完成寫入與未還原垃圾桶項目絕不會自動過期 |
| 可攜式瀏覽器下載 | 32 MiB；較大的檔案請使用 CLI |

協調器僅會在持久化其下一個游標後才確認最終收據；這可在不刪除已發布檔案的情況下釋放收據容量。瀏覽器與 CLI 上傳會在收到成功的提交後進行確認。當日誌已滿時，未經確認的已完成／已中止收據可在 30 天後被回收。已還原的垃圾桶收據在空間已滿時可被回收。若達到上限卻沒有可回收的紀錄，操作將會明確失敗；檔案不會被無聲無息地清除。「還原（Restore）」會使用原始的檔案系統身分，協調在日誌確認失敗前即已成功的移動操作；不相干的目的地項目仍會被視為衝突。垃圾桶項目在被還原或由管理員於工作區外處理之前，會持續佔用磁碟空間。永久清除與可設定的磁碟配額目前尚未實作。請勿將此工作區作為備份系統使用。

瀏覽器的上傳／下載進度屬於該頁面所有；離開或關閉頁面可能會中斷這些操作，而卸載工作區（包括存取權限被撤銷後）會同步關閉傳輸准許，使待處理的 Promise 不會發出後續呼叫。多項目垃圾桶操作若在批次處理中途發生某項目失敗，會回報確切的部分進度（`Moved to trash: X of Y confirmed... Z not attempted`）。即使是空（0 位元組）檔案，瀏覽器下載仍會讀取並驗證初始區塊，並採用嚴格的 EOF 與大小界限檢查。節點對節點的傳輸由守護行程擁有。當瀏覽器上傳遺失其發布回應時，請在重試前檢查畫面顯示的收據。請勿假設網路錯誤即代表沒有檔案被發布。

## 透過封存檔複製目錄 {#copy-a-directory-through-an-archive}

選取單一個目錄、選擇另一個面板的目的地，然後開啟「複製（Copy）」。
輸出模式是明確指定的：

| 模式 | 結果 |
| --- | --- |
| **Files** | 一般的遞迴複製；每個檔案會分別發布 |
| **Archive** | 在目的地產生一個新的封存檔案，不進行解壓縮 |
| **Pack & restore** | 將來源封存檔傳輸並驗證後，還原至新的目的地資料夾中 |

對所選節點進行能力探測後，即會顯示格式選擇器。當所需的編解碼器通過探測時，支援的配接器涵蓋 TAR、gzip/bzip2/xz/Zstandard TAR、ZIP 與 7-Zip。封存可用性會在來源端檢查；還原作業則同樣需要目的地端的解碼器。目前的目的地探測需要一組可運作的本機編碼器／解碼器配對；僅具備解碼器的安裝不會被列為可用。7-Zip 目前僅支援產生封存檔案。系統絕不會僅從副檔名推斷格式，也不會僅因執行檔存在就將其顯示為可用。選擇的封存檔案名稱必須以該格式的副檔名結尾；還原後的資料夾則使用一般的已驗證名稱。能力資訊會顯示其觀察時間，且在節點無法連線後可重新探測；一般的複製功能仍可維持使用。

來源端會使用有界限的資訊清單建立私人快照，驗證每個檔案，並在編碼前重新檢查目錄樹。僅接受一般檔案與目錄：不接受符號連結、裝置檔、匯出根目錄或受保護的結構樹。限制為 10,000 個項目、32 個路徑元件，以及來源與編碼後位元組各 100 GiB。來源快照儲存與編碼資料在完成或取消之前會持續佔用磁碟空間。「暫停（Pause）」會在檢查點停止協調器工作；節點上已准許的快照／還原工作則可完成。作用中的原生封存工作也會阻擋後端交接；關機程序會在釋放其日誌前取消並排空這些工作。「取消（Cancel）」會請求清理，並保留未解決的發布項目以供明確復原。

封存檔案使用一般的原子性檔案發布收據。還原的目錄則使用獨佔的目的地保留區與已記錄的檔案系統身分：現有項目絕不會被替換，且資料夾可能會在其已驗證內容發布的同時變得可見。這**並非**原子性的樹狀結構重新命名。佇列會標記未完成的發布；「繼續（Resume）」會協調同一份收據，而非啟動另一個複製操作。取用端必須等到狀態變為 **completed** 後才能使用該資料夾。封存公用程式僅負責輸出位元組；它們不會選擇檔案系統路徑，也不會將封存項目解壓縮至公開目錄中。路徑、長度與雜湊值皆由已准許的資訊清單決定。還原後的檔案會保留資訊清單中的基本權限位元。可攜式封存編碼會保留可執行／群組／其他使用者（executable/group/world）位元，同時確保檔案的擁有者讀取權限以及目錄的擁有者讀取／寫入／搜尋權限；擁有權、ACL 與擴充屬性不會被傳輸。

如果複製或取消已完成，但無法確認來源快照移除或目的地收據清理是否成功，結果會保持為已完成／已取消，並標示 **cleanup pending**（待清理）。**Retry cleanup**（重試清理，CLI 為 `files resume`）僅會重試該清理動作，不會重複傳輸或覆寫目的地。這類工作會一直保留，直到確認清理完成為止。

## CLI {#cli}

`omnitron files` 使用相同的服務。所有指令皆支援全域 `--json` 模式。本機 CLI 具有受信任的本機通訊端身分；它不會繼承瀏覽器帳號，因此其傳輸／垃圾桶擁有權是獨立分開的。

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

`files list --after <name> --revision <version>` 會請求下一頁的目錄內容。`files save <path> --from <local-file> --version <version>` 會執行經檢查的儲存；`--version new` 會在不替換現有檔案的情況下建立檔案。成功的 `omnitron --json files save` 會回傳包含新修訂版本的檔案中繼資料。請將該修訂版本用於下一次經檢查的編輯。`files rename <path> --to <root-relative-path> --version <version>` 與 `files trash <path> --version <version>` 皆需要明確的已觀察版本；重新命名的目的地必須維持在相同的父目錄中。請使用 `files trash-list --root <id>` 與 `files restore <trash-id> --node <id>` 進行復原。`files mkdir <path> --root <id>` 會建立目錄。

`files upload <path> --from <local-file> --root <id>` 會串流傳輸已驗證的區塊。`files download <path> --to <new-local-file> --root <id>` 會先在本機暫存並拒絕覆寫。在發生不明確的上傳後，可使用 `files upload-status <id>`、`files upload-finish <id>` 與 `files upload-abort <id>` 在指定的 `--node` 上檢查／協調其收據。finish 操作無法發布不完整的資料；abort 操作無法捨棄未解決的提交中（committing）收據。

## 具型別 API 用戶端 {#typed-api-clients}

相同的已驗證服務亦可透過來自 `@omnitron-dev/omnitron/dto/services` 的 `IOmnitronFilesService` 取得。請透過您現有的已驗證 Netron 連線取得其 `OmnitronFiles` 代理；使用者呼叫需要與 Console 相同的即時管理員工作階段。請勿直接呼叫內部的網狀網路端點。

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

回傳的工作物件是准許結果，而非完成收據。請讀取 `transfers` 並使用 `controlTransfer` 進行暫停、繼續或取消。請等待 **completed** 狀態並單獨檢查 `cleanupPending`；`bytes === totalBytes` 並不代表已確認還原或發布完成。能力在觀察後仍可能發生變化，因此准許與執行階段都會再次驗證所選的格式。

| 合約 | 意義 |
| --- | --- |
| `FileLocation` | 已註冊節點、匯出根目錄與相對於根目錄的路徑 |
| `FileRoot`, `FileEntry` | 根目錄原則與已觀察的中繼資料／版本；中繼資料本身不授予權限 |
| `FileDocument` | 用於經檢查儲存的有界限 UTF-8 內容、BOM 與版本 |
| `FileArchiveCapabilities` | 已觀察的節點格式、支援的輸出模式與限制 |
| `FileTransfer` | 耐久階段、進度、發布證據、錯誤與清理狀態 |

`FILE_ARCHIVE_FORMATS` 列出的是協定格式，並不代表它們已安裝在節點上。`fileNameError` 與 `fileStructureError` 用於支援建議性的 UI 驗證；節點端會獨立強制執行名稱、結構與授權檢查。

## 設計參考與擴充點 {#design-references-and-extension-points}

此互動模型比較了桌面、終端機與瀏覽器環境中的代表性管理程式；並非宣稱涵蓋所有檔案管理程式。

| 參考對象 | 採用原則 |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) 與[傳輸佇列](https://winscp.net/eng/docs/ui_queue) | 獨立窗格、明確的來源／目的地、背景進度 |
| [Total Commander](https://www.ghisler.com/featurel.htm) | 雙面板操作與伺服器對伺服器作業 |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | 高效率鍵盤導覽與整合編輯 |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | 分頁、快速導覽與漸進式細節呈現 |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | 清楚的來源／目的地與獨立檢視 |
| [File Browser](https://github.com/filebrowser/filebrowser) 與 [Filestash](https://www.filestash.app/sftp-client.html) | 結合導覽、傳輸與編輯的瀏覽器工作區 |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | 編輯時顯示遠端識別資訊 |

Prism 提供具備個別關閉控制項的分頁、表格檢視區、確認對話方塊、佈景主題與應用程式版面配置。MUI 提供表格、選單、導覽路徑、響應式對話方塊與無障礙控制項。CodeMirror 則提供延遲載入的程式碼編輯引擎，而非第二個富文字編輯器。新增此工作區無需重新建置任何共用的 Titan/Prism 套件。

後續規劃刻意與 v1 合約分離：直接經過驗證的二進位傳輸、持久化瀏覽器上傳對帳、目錄比對／同步、遞迴索引搜尋、可設定的垃圾桶保留期限／配額、更豐富的預覽編解碼器，以及選用的依根目錄委派代理授權。代理存取必須是人類權限的明確限縮，而非將管理員權杖直接交給供應商 SDK。請參閱[代理架構](./agents.md)與[存取控制](./access.md)。

進行中的封存檔快照與還原任務在完成之前會阻斷後端交接。守護行程關閉時，會先取消並排空其子程序，再關閉私密暫存區。
