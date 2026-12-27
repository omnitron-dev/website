---
id: "zh-tw/omnitron/files"
slug: "/zh-tw/docs/omnitron/files"
title: "檔案工作區"
description: "透過同一套經稽核的 Console 與 CLI 合約，跨 Omnitron 節點瀏覽、編輯與傳輸檔案。"
locale: "zh-tw"
canonicalId: "omnitron/files"
canonicalSha256: "360aee628c3d4629"
---

# 檔案工作區 {#file-workspace}

在 Console 中開啟 **Files**。**A** 與 **B** 兩個面板預設都會開啟於本機 daemon。每個面板都可容納本機與遠端位置的分頁。開啟 Files 時不會連線至遠端檔案系統。節點必須執行相容的 Omnitron daemon。節點升級或原則變更後，請使用面板的 **Refresh** 按鈕重新載入可用的根目錄與目錄清單。連線與權限失敗會持續顯示，直到成功重試為止；無法連線的節點不會被視為空檔案系統。檔案操作透過經過驗證的 Netron 網狀網路進行，無需 SFTP 伺服器或由瀏覽器保存的 SSH 憑證。

**「本機」指的是 daemon 主機。** 上傳與下載則是相對於執行瀏覽器的電腦而言。選取專案並不會限制檔案系統權限：這是一個系統管理員工作區。

## 從位置開始操作 {#start-with-a-location}

1. 若要在本機作業，可直接在任一面板中瀏覽。若要開啟其他位置，請按該面板中的 **+** 並選擇一個節點。若要比較同一節點上的兩個目錄，請再次選擇該節點。按 Escape 可取消而不開啟分頁或讀取遠端檔案系統。
2. 僅匯出單一檔案區域的節點會直接開啟該區域。預設的 **Filesystem** 為 daemon 主機上的 `/`，並受其作業系統權限限制。若節點匯出多個區域，請選擇其中一個；唯讀區域會有標記。分頁會保留其節點、區域與目錄歷史紀錄。若要變更節點或區域，請另開分頁。若某個區域的存取權限遭撤銷，分頁會回報該狀態，而不會切換至其他區域。
3. 可透過目錄名稱、Enter 或向右鍵開啟目錄。每個非根目錄的清單都包含 **..**；在該項目上按 Enter 或按向左鍵即可返回上層目錄。上層目錄列在空目錄或已篩選的目錄中仍會保留，且絕不會成為選取或變更操作的目標。可使用路徑麵包屑、上一頁／下一頁、上層目錄或路徑編輯器進行瀏覽。每個面板支援八個可獨立瀏覽的分頁。
4. 使用核取方塊或空白鍵選取項目；按住 Shift 並點擊可選取範圍。精簡的導覽工具列會清楚顯示複製方向為 **A → B** 或 **B → A**，並提供「新增資料夾」、上傳與切換面板焦點等具名圖示動作。進行複製前，系統會先檢視確切的來源與目的地，再啟動 daemon 作業。
5. 開啟 **Transfers** 可檢視階段、檔案／位元組進度、目前路徑、失敗項目以及暫停／繼續／取消操作。針對已選取的目錄，複製對話方塊也會提供 Archive 與 Pack & restore 選項。佇列會區分來源快照、編碼、已編碼位元組傳輸、還原與發佈；僅完成位元組傳輸並不代表目的地已就緒。

在較窄的視窗中，A/B 切換器一次只會顯示一個面板，且不會捨棄另一個面板的狀態。在較寬的視窗中，可拖曳分隔線，或將焦點移至分隔線後按向左／向右鍵來調整寬度。清單會在面板內部捲動。目錄分頁最多包含 200 個項目；**Load next 200 entries** 可載入後續項目以延伸目前清單。篩選與排序會套用至已載入的項目；目錄會優先排序。隱藏項目可從面板選單中開啟。

| 當焦點位於面板內時的快速鍵 | 動作 |
| --- | --- |
| Tab / Shift+Tab | 以鍵盤或指標進入後，在檔案面板之間切換 |
| Escape | 在清單與面板工具之間切換；在工具列中按 Tab 會遵循一般控制項順序 |
| F6 / Shift+F6 | 離開面板並移至下一個／上一個 Console 區域 |
| Enter / Space | 開啟／選取焦點所在的項目 |
| Left / Right | 返回上層目錄／開啟焦點所在的目錄 |
| Up / Down | 移動資料列焦點 |
| Alt+Left / Alt+Right / Alt+Up | 上一頁／下一頁／上層目錄 |
| Ctrl/Command+L | 編輯相對於根目錄的路徑 |
| F2 / F4 / F5 | 重新命名／編輯／檢視並複製到另一面板 |
| Delete | 檢視將已選取項目移至垃圾桶 |

從側邊欄以鍵盤進入時，焦點會落在與指標進入相同的清單焦點目標上。點擊欄位或選擇器會保留原生的輸入行為；對話方塊與編輯器各自保有其按鍵處理。作用中游標僅會顯示在所屬面板中，且獨立於已選取的檔案之外。按住方向鍵會連續移動資料列焦點。

面板選單也提供 New file、New folder、Upload、Download 與 Restore from trash。符號連結會顯示但不會自動跟隨；請直接瀏覽至實際目標路徑。特殊檔案、Socket 與裝置檔案不會作為一般內容開啟。

## 編輯檔案而不遺失其他寫入者的變更 {#edit-without-losing-another-writers-change}

編輯器會依需求載入，並支援最大 1 MiB 的 UTF-8 檔案、八個緩衝區、搜尋／取代、復原、行號以及 JSON／JavaScript／TypeScript 語法突顯。按下 Ctrl/Command+S 可儲存已變更的可寫入緩衝區。變更佈景主題、自動換行、語言標籤與唯讀狀態時，會保留 CodeMirror 執行個體、游標位置與復原歷史紀錄。編輯器會將焦點設於作用中的文件、顯示行／欄與選取長度，並針對長行提供 Wrap 控制項。在對話方塊內按 F6 可循環切換分頁、工具與文件；按 Escape 可最小化編輯器而不捨棄緩衝區。當編輯器最小化或您切換至 Console 的其他區段時，緩衝區仍會保留在記憶體中；若嘗試卸載頁面，系統會針對未儲存的緩衝區發出警告。緩衝區會在登出時清除，且不會儲存於瀏覽器儲存空間中。

儲存時必須具備讀取時傳回的版本資訊。過時的版本會遭到拒絕，並完整保留目前的緩衝區內容。**Save copy** 可建立不同檔名的複本而不覆寫原檔案。**Reload** 在取代目前緩衝區前需要確認。關閉有未儲存變更的緩衝區時也需要確認。在工作區內重新命名檔案或其上層目錄時，會更新已開啟緩衝區的位置而不會遺失未儲存的文字；原本已過時的版本仍會維持過時狀態。UTF-8 BOM 以及一致的 LF／CRLF／CR 換行符號都會保留。混合換行符號的檔案則會以唯讀模式預覽。二進位資料與較大的檔案請改用傳輸／下載功能。

暫存的一般檔案會在進行不可分割（atomic）的發佈前先執行同步。既有的文字檔案會保留擁有者／群組與基本權限位元。文字取代或複製作業不會保留 ACL、延伸屬性、稀疏配置（sparse layout）與硬式連結關係。版本檢查僅會序列化 Omnitron 的寫入操作，並非針對無關程序的作業系統級比較與交換（compare-and-swap）。請避免透過其他具特權的程式同時編輯同一個檔案。

## 依節點設定存取權限 {#configure-access-per-node}

預設的 `/` 匯出並不會將 daemon 權限提升為 root。無法讀取的目錄與檔案會傳回權限錯誤。請在 `~/.omnitron/config.json` 中獨立設定每個節點，透過正常的可控滾動更新程序重新啟動節點，並檢視 **Files → Node → Root**。請將 `files` 欄位合併至既有的 JSON 物件中，並保留其角色、驗證與傳輸設定。此為 daemon 設定，而非專案 `omnitron.config.ts` 中的 `daemon` 區塊。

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
| 省略 `files`，或設為 `files: { enabled: true }` | 以系統管理員權限存取 `/` 檔案系統根目錄 |
| `files.roots: [...]` | 以明確的匯出項目取代預設值，最多支援 32 個根目錄 |
| 在根目錄上設定 `readOnly: true` | 拒絕編輯、上傳、設為複製目的地、重新命名、移至垃圾桶與還原 |
| `files.roots: []` 或 `files.enabled: false` | 不匯出任何目錄 |

根目錄 ID 為穩定的 API 識別碼；標籤則僅供顯示用途。路徑必須為絕對路徑。相對於根目錄的請求路徑會拒絕路徑遍歷（traversal）、保留的暫存名稱、控制字元與符號連結元件。在 daemon 的整個生命週期內，根目錄都會固定綁定至其標準路徑與檔案系統識別碼。若要變更已綁定的目錄，必須進行設定檢閱並重新啟動。這些檢查用於限制 API 用戶端；它們並不構成針對具特權本機程序搶先置換目錄的作業系統沙箱。對於不受信任的本機工作負載，請使用作業系統身分／掛載隔離機制。

結構安全性會在每個節點上獨立於 Console 強制執行。已匯出的根目錄與固定的關鍵主機目錄（包含 `/etc`、`/usr`、`/var`、macOS 的 `/System` 與 `/Users`，以及其結構別名／子目錄）皆無法重新命名或移至垃圾桶。若要針對應用程式專屬項目加上保護，請在根目錄中加入 `protectedPaths`，並使用相對於根目錄的路徑。受保護的項目及其祖先目錄皆無法被遷移位置；一般子項目則仍可依據既有的根目錄權限進行瀏覽、編輯與重新命名。這是結構層級的保護，並非全面性的檔案系統寫入鎖定或作業系統沙箱。自訂路徑會疊加於固定防護機制之上。

重新命名僅能在同一上層目錄內變更單一名稱。UI 與節點皆會拒絕空名稱／保留名稱、斜線、控制字元，以及超過 255 個 UTF-8 位元組的名稱。表單會在送出前進行驗證；直接發出的 API／CLI 請求也會套用相同的節點檢查。隨根目錄傳回的 `protectedPaths` 僅為輔助性的 UI 投影資訊，而非授權依據。較舊的節點需要更新後端才能強制執行這項新原則。

暫存寫入與可還原的垃圾桶位於項目上層目錄中、目的地檔案系統上的私密 `.omnitron-files` 目錄內。該目錄必須屬於 daemon 使用者，且權限模式為 0700。它會從清單中隱藏，且無法透過 API 存取。這使得匯出 `/` 時無需具備 `/` 的寫入權限，同時也能避免跨檔案系統執行不可分割重新命名時發生的問題。

## 傳輸協定與復原 {#transfer-protocol-and-recovery}

`OmnitronFiles` 是 Console 與 CLI 共用、面向使用者的服務。每個公開方法都需要 `admin` 權限；敏感呼叫會獨立於快取的傳輸授權之外，重新驗證目前的使用者工作階段。內容讀取與寫入意圖皆會經過稽核。必要意圖的持久化採用失敗關閉（fail-closed）機制。檔案內容與區塊（chunk）酬載不會寫入稽核詳細資料中。

`OmnitronFileNode` 是經過驗證的網狀網路（mesh）端點。它需要帶有 `mesh:` 主體（subject）的已簽章 `service_role` 身分，且僅接受具型別的 v1 檔案請求聯集（union），絕不接受任意的 RPC 名稱或 shell 命令。控制平面對等節點（peer）會為操作者（actor）身分加上命名空間；上傳收據與垃圾桶皆由該操作者擁有。主節點透過現有的 `SlaveConnector` 解析已註冊的節點 ID。使用者瀏覽器憑證無法呼叫此內部端點。機群（fleet）TCP 傳輸會將已驗證的對等節點身分帶入服務守衛與稽核所使用的相同調用內容（invocation context）；若缺少身分則會失敗關閉。

上傳准入（admission）具備由呼叫端產生的冪等金鑰（idempotency key），會在送出遠端開始請求之前持久化，以免回應遺失時分配另一個工作階段。複製作業會先建立有界限的資訊清單（manifest），接著一次傳輸一個已驗證的區塊。接收端節點會在推進其耐久確認（durable acknowledgement）之前先同步位元組。僅當重複訊框與已確認的內容相符時才會被接受。SHA-256 會保護每個區塊；提交（commit）時會記錄完整的目的地雜湊值。一般檔案的發佈會透過私有暫存區（staging）的不覆寫連結完成，因此未完成的檔案不會以其最終名稱顯示。遺失的提交回應會根據已記錄的目的地 inode 與收據進行對帳（reconcile），而不會盲目地作為新的複製作業重試。

目前的傳輸方式是透過現有的 Netron RPC 使用 256 KiB 的 base64 訊框。這提供了有界限的記憶體使用量與明確的背壓（backpressure）控制，並帶有約三分之一的編碼額外開銷。跨節點位元組目前會經過協調背景服務（daemon），而非瀏覽器。點對點直接二進位串流與平行自適應傳輸通道屬於未來的協定最佳化，並非目前的保證。

協調器會在現有的背景服務狀態存放區中持久化資訊清單與進度。重啟後的工作會變為 **已中斷（interrupted）** 狀態，且需要明確執行繼續（Resume）。新工作會持久化其原始請求，因此明確的繼續操作可以重試中斷的規劃階段。沒有該請求的舊版工作則需要重新建立複製作業。已儲存的封存計畫一律會重複使用其已准入的不可變快照（snapshot），而非靜默重新擷取已變更的來源檔案。暫停會在下一個檢查點生效；傳輸中的區塊可先完成。在規劃期間與傳輸區塊之間都會重新檢查目前的權限。當結果已知時，取消操作會移除未完成的暫存檔案；它絕不會回滾已發佈的檔案。狀態不明確的提交必須先完成對帳，才能進行取消。

在一般的 **檔案（Files）** 模式中，絕不會覆寫現有的目的地檔案，而現有目錄則可接收額外複製的項目。複製是逐檔案的操作，而非交易式的目錄樹快照：來源變更會導致該檔案的版本檢查失敗，而先前已完成的檔案仍會保留。在資訊清單建立後若來源目錄發生變更，並不會使該資訊清單變成即時鏡像。

| 限制項目 | 目前上限值 |
| --- | --- |
| 文字編輯器 | 1 MiB UTF-8、8 個瀏覽器緩衝區 |
| 目錄 | 10,000 個項目；每頁 200 個 |
| 複製資訊清單 | 200 個已選來源、10,000 個項目、32 層路徑組件 |
| 檔案 / 複製酬載 | 100 GiB |
| 並行協調器工作數 | 4 |
| 單一節點封存準備 / 還原數 | 2 / 2 |
| 並行節點請求 / 未完成寫入數 | 32 / 32 |
| 保留的工作數 | 100；已確認清理的已完成/已取消工作會釋出空間 |
| 節點上傳/垃圾桶收據 | 各 1,000 筆；未完成的寫入與未還原的垃圾桶項目永不自動過期 |
| 可攜式瀏覽器下載 | 32 MiB；較大的檔案請使用 CLI |

協調器只有在持久化其下一個游標（cursor）後，才會確認最終收據；這能在不刪除已發佈檔案的情況下釋放收據容量。瀏覽器與 CLI 上傳會在收到成功的提交後進行確認。當日誌（journal）已滿時，未確認的已完成/已中止收據可在 30 天後回收。已還原的垃圾桶收據可在已滿時回收。若達到上限且無可回收的紀錄，操作會明確失敗；檔案不會被靜默清除。還原操作會使用原始檔案系統識別碼來對帳「移動已成功但其日誌確認失敗」的情況；不相干的目的地仍會視為衝突。垃圾桶會持續佔用磁碟空間，直到還原或由管理員在工作區外處理為止。永久清除與可設定的磁碟配額目前尚未實作。請勿將工作區作為備份系統使用。

瀏覽器的上傳/下載進度屬於該頁面；離開或關閉頁面可能會中斷這些操作，而卸載工作區（包括存取權限遭撤銷後）會同步關閉傳輸准入，以確保擱置中的 promise 不會發出後續呼叫。若批次處理中途有項目失敗，多項目移至垃圾桶操作會回報精確的部分進度（`Moved to trash: X of Y confirmed... Z not attempted`）。即使是空檔案（0 位元組），瀏覽器下載仍會透過嚴格的 EOF 與大小界限讀取並驗證初始區塊。節點對節點的傳輸由背景服務擁有。當瀏覽器上傳遺失其發佈回應時，請在重試前先檢查畫面上顯示的收據。請勿假設網路錯誤即代表檔案未被發佈。

## 透過封存檔複製目錄 {#copy-a-directory-through-an-archive}

選取剛好一個目錄，選擇另一側面板的目的地，然後開啟複製（Copy）。
輸出模式需明確指定：

| 模式 | 結果 |
| --- | --- |
| **檔案（Files）** | 一般遞迴複製；每個檔案分別發佈 |
| **封存檔（Archive）** | 在目的地建立新的封存檔，不進行解壓縮 |
| **打包並還原（Pack & restore）** | 傳輸並驗證來源封存檔，接著還原至新的目的地資料夾 |

格式選擇器會在對選定節點執行功能探測（capability probe）後顯示。當所需的編解碼器通過探測時，支援的轉接器涵蓋 TAR、gzip/bzip2/xz/Zstandard TAR、ZIP 與 7-Zip。封存可用性會在來源節點上檢查；還原操作還需要目的地具備解碼器。目前的目的地探測要求本機必須具備可運作的編碼器/解碼器配對；僅安裝解碼器的環境不會顯示為可用。7-Zip 目前僅支援產生封存檔。系統絕不會從副檔名推斷格式，也不會僅因可執行檔存在就顯示為可用。選定的封存檔名稱必須以該格式的副檔名結尾；還原的資料夾則使用純文字的已驗證名稱。功能探測會顯示其觀測時間，且在節點曾無法使用後可重試探測；一般複製功能仍可正常使用。

來源端會建立一個帶有有界限資訊清單的私有快照，驗證每個檔案，並在編碼前重新檢查目錄樹。系統僅接受一般檔案與目錄：不接受符號連結、裝置、已匯出的根目錄或受保護的結構樹。限制為 10,000 個項目、32 層路徑組件，以及來源與編碼後位元組各 100 GiB。來源快照儲存空間與編碼後資料在完成或取消前都會佔用磁碟空間。暫停會在檢查點停止協調器工作；節點上已准入的快照/還原工作可繼續完成。使用中的原生封存任務也會阻擋後端交接（handoff）；關機時會在釋放其日誌之前先取消並排空這些任務。取消操作會請求清理，並保留尚未解決的發佈狀態以供明確復原。

封存檔使用一般的原子性檔案發佈收據。還原的目錄則使用獨佔的目的地保留區與已記錄的檔案系統識別碼：絕不會取代現有項目，且該資料夾在發佈其已驗證內容的同時就會變成可見狀態。這**並非**原子性的目錄樹重新命名。佇列會標記未完成的發佈；繼續（Resume）會對帳同一份收據，而非啟動另一次複製。取用端必須等到狀態為 **已完成（completed）** 後才能使用該資料夾。封存公用程式僅輸出位元組；它們不會選擇檔案系統路徑，也不會將封存項目解壓縮至公開目錄。路徑、長度與雜湊值皆由已准入的資訊清單決定。還原的檔案會保留資訊清單的基本權限位元。可攜式封存編碼會保留執行/群組/其他使用者權限位元，同時確保檔案具備擁有者讀取權限、目錄具備擁有者讀取/寫入/搜尋權限；擁有權（ownership）、ACL 與延伸屬性（extended attributes）則不會傳輸。

若複製或取消已完成，但無法確認來源快照移除或目的地收據清理是否成功，結果會保持為已完成/已取消並標示為 **待清理（cleanup pending）**。**重試清理（Retry cleanup）**（CLI 為 `files resume`）只會重試該清理作業。它不會重複傳輸或覆寫目的地。這類工作會持續保留，直到確認清理完成為止。

## CLI {#cli}

`omnitron files` 使用相同的服務。所有命令皆支援全域 `--json` 模式。本機 CLI 具有受信任的本機 socket 身分；它不會繼承瀏覽器帳號，因此其傳輸/垃圾桶的擁有權是分開的。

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

`files list --after <name> --revision <version>` 用於請求下一頁目錄內容。`files save <path> --from <local-file> --version <version>` 執行經過檢查的儲存；`--version new` 會在不覆寫的情況下建立檔案。成功的 `omnitron --json files save` 會回傳帶有新修訂版本的檔案中繼資料。請使用該修訂版本進行下一次經過檢查的編輯。`files rename <path> --to <root-relative-path> --version <version>` 與 `files trash <path> --version <version>` 需要明確指定觀測到的版本；重新命名的目的地必須維持相同的父目錄。請使用 `files trash-list --root <id>` 與 `files restore <trash-id> --node <id>` 進行復原。`files mkdir <path> --root <id>` 用於建立目錄。

`files upload <path> --from <local-file> --root <id>` 會串流傳輸已驗證的區塊。`files download <path> --to <new-local-file> --root <id>` 會在本機暫存並拒絕覆寫現有檔案。在結果不明確的上傳之後，`files upload-status <id>`、`files upload-finish <id>` 與 `files upload-abort <id>` 可在選定的 `--node` 上檢查/對帳其收據。完成（finish）無法發佈不完整的資料；中止（abort）無法捨棄尚未解決的提交中收據。

## 具型別 API 用戶端 {#typed-api-clients}

相同的已驗證服務可透過 `@omnitron-dev/omnitron/dto/services` 中的 `IOmnitronFilesService` 取得。請透過您現有的已驗證 Netron 連線取得其 `OmnitronFiles` 代理物件（proxy）；使用者呼叫需要與 Console 相同的有效管理員工作階段。請勿直接呼叫內部網狀網路端點。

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

回傳的工作屬於准入結果，而非完成收據。請讀取 `transfers` 並使用 `controlTransfer` 進行暫停、繼續或取消。請等待狀態成為 **已完成（completed）**，並單獨檢查 `cleanupPending`；`bytes === totalBytes` 並不代表已完成還原或發佈。功能在觀測後可能會發生變更，因此准入與執行階段都會再次驗證所選的格式。

| 合約型別 | 含義 |
| --- | --- |
| `FileLocation` | 已註冊的節點、已匯出的根目錄與相對於根目錄的路徑 |
| `FileRoot`、`FileEntry` | 根目錄原則與觀測到的中繼資料/版本；中繼資料本身不授與權限 |
| `FileDocument` | 有界限的 UTF-8 內容、BOM 與用於檢查儲存的版本 |
| `FileArchiveCapabilities` | 觀測到的節點格式、支援的輸出模式與限制 |
| `FileTransfer` | 耐久階段、進度、發佈證據、錯誤與清理狀態 |

`FILE_ARCHIVE_FORMATS` 列出協定支援的格式；它並不代表這些格式已安裝於節點上。`fileNameError` 與 `fileStructureError` 支援建議性的 UI 驗證；節點會獨立強制執行名稱、結構與授權檢查。

## 設計參考與擴充點 {#design-references-and-extension-points}

互動模型比較了桌面、終端機與瀏覽器環境中具代表性的檔案管理器，並非旨在列舉所有檔案管理程式。

| 參考對象 | 採用原則 |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) 與 [傳輸佇列](https://winscp.net/eng/docs/ui_queue) | 獨立窗格、明確的來源／目的地與背景進度 |
| [Total Commander](https://www.ghisler.com/featurel.htm) | 雙面板操作與伺服器對伺服器作業 |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | 高效率鍵盤導覽與整合式編輯 |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | 分頁、快速導覽與漸進式詳細資訊 |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | 清晰的來源／目的地與獨立檢視 |
| [File Browser](https://github.com/filebrowser/filebrowser) 與 [Filestash](https://www.filestash.app/sftp-client.html) | 結合導覽、傳輸與編輯功能的瀏覽器工作區 |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | 編輯時顯示遠端身分資訊 |

Prism 提供具備獨立關閉控制項的分頁、表格檢視區、確認對話方塊、佈景主題與應用程式版面配置。MUI 提供表格、選單、麵包屑導覽、響應式對話方塊與無障礙控制項。CodeMirror 則提供延遲載入的程式碼編輯引擎，而非第二套富文本編輯器。新增此工作區無須重新建置任何共用的 Titan/Prism 套件。

後續規劃刻意與 v1 合約分離，包括：直接經過驗證的二進位傳輸、持久性瀏覽器上傳協調、目錄比對／同步、遞迴索引搜尋、可設定的垃圾桶保留期限／配額、更豐富的預覽編解碼器，以及可選的各根目錄委派代理程式授權。代理程式存取權必須是對人類權限的明確限縮，而非將管理員權杖直接交給供應商 SDK。請參閱 [代理程式架構](./agents.md) 與 [存取控制](./access.md)。

進行中的封存檔快照與還原任務在完成之前會阻擋後端交接。Daemon 關閉時，會先取消並排空其子程序，再關閉私密暫存區。
