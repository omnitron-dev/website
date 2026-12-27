---
id: "zh-tw/omnitron/files"
slug: "/zh-tw/docs/omnitron/files"
title: "檔案工作區"
description: "透過同一套經過稽核的 Console 與 CLI 規範，跨 Omnitron 節點瀏覽、編輯與傳輸檔案。"
locale: "zh-tw"
canonicalId: "omnitron/files"
canonicalSha256: "22694c56932a3b14"
---

# 檔案工作區 {#file-workspace}

在 Console 中開啟**檔案**（Files）。面板 **A** 與 **B** 都會在本地常駐程式（daemon）上開啟。每個面板皆可容納本地與遠端位置的分頁。開啟「檔案」並不會主動連線至遠端檔案系統。節點必須執行相容的 Omnitron 常駐程式。在節點升級或原則變更後，請使用面板的**重新整理**按鈕，重新載入可用的根目錄與目錄清單。連線與權限失敗的訊息會持續顯示，直到成功重試為止；無法使用的節點不會被視為空的檔案系統。檔案操作透過經過驗證的 Netron 網狀網路執行，不需要 SFTP 伺服器，也不需要在瀏覽器中保存 SSH 憑證。

**「本地」指的是常駐程式所在的主機。** 上傳與下載則是針對執行瀏覽器的電腦而言。選取專案並不會限制檔案系統權限：這是一個系統管理員專用的工作區。

## 從選擇位置開始 {#start-with-a-location}

1. 若要在本地操作，可直接在任一面板中瀏覽。若要開啟其他位置，請點擊該面板中的 **+** 並選擇一個節點。若要比較同一個節點上的兩個目錄，請再次選擇該節點。按下 Escape 可取消操作，不會開啟分頁或讀取遠端檔案系統。
2. 只匯出單一檔案區域的節點會直接開啟該區域。預設的**檔案系統**（Filesystem）為常駐程式主機上的 `/`，並受其作業系統權限規範。若節點匯出多個區域，請從中選擇一個；唯讀區域會有標記。分頁會保留其節點、區域與目錄歷史紀錄。若要切換節點或區域，請開啟另一個分頁。若對某區域的存取權限遭到撤銷，該分頁會回報此狀態，且不會自動切換至其他區域。
3. 點擊目錄名稱、按下 Enter 或方向鍵右鍵（Right）即可開啟目錄。每個非根目錄的清單都包含 **..**；在該項目上按下 Enter 或方向鍵左鍵（Left）可返回上一層目錄。即使在空目錄或已套用篩選的目錄中，上一層目錄列仍會顯示，且永遠不會成為選取或變更操作的目標。您也可以使用路徑階層導覽（breadcrumbs）、上一頁/下一頁、上一層或路徑編輯器進行導覽。每個面板最多支援八個可獨立瀏覽的分頁。
4. 使用核取方塊或 Space 鍵選取項目；按住 Shift 並點擊可選取範圍。精簡導覽工具列會以 **A → B** 或 **B → A** 清楚顯示複製方向，並提供具名稱的圖示操作，包括新增資料夾、上傳及切換面板焦點。執行複製前會先檢視確切的來源與目的地，確認後才會啟動常駐程式工作。
5. 開啟**傳輸**（Transfers）可檢視執行階段、檔案/位元組進度、目前路徑、失敗項目，以及暫停/繼續/取消操作。針對選取的目錄，複製對話方塊亦提供「封存（Archive）」與「封裝與還原（Pack & restore）」選項。傳輸佇列會明確區分來源快照、編碼、已編碼位元組傳輸、還原與發布等階段；僅完成位元組傳輸並不代表目的地已就緒。

在較窄的視窗中，A/B 切換器會一次顯示單一面板，但不會捨棄另一個面板的狀態。在較寬的視窗中，可拖曳分隔線，或將焦點移至分隔線並按左右方向鍵來調整面板寬度。清單會在面板內部捲動。目錄分頁每次最多包含 200 個項目；點擊**載入下 200 個項目**可延伸目前清單。篩選與排序僅套用於已載入的項目，且目錄會優先排序。隱藏項目可透過面板選單顯示。

| 快捷鍵（當焦點位於面板內時） | 操作 |
| --- | --- |
| Tab / Shift+Tab | 從鍵盤或指標進入後，在檔案面板之間切換 |
| Escape | 在清單與面板工具之間切換；在工具列中使用 Tab 會依循一般控制項順序 |
| F6 / Shift+F6 | 離開面板，移至下一個/上一個 Console 區域 |
| Enter / Space | 開啟 / 選取焦點所在的項目 |
| Left / Right | 返回上一層目錄 / 開啟焦點所在的目錄 |
| Up / Down | 上下移動列焦點 |
| Alt+Left / Alt+Right / Alt+Up | 上一頁 / 下一頁 / 上一層目錄 |
| Ctrl/Command+L | 編輯相對於根目錄的路徑 |
| F2 / F4 / F5 | 重新命名 / 編輯 / 檢視複製到另一面板的設定 |
| Delete | 檢視將選取項目移至垃圾桶的確認資訊 |

從側邊欄以鍵盤進入時，焦點會落在與指標點擊進入相同的清單焦點目標上。點擊輸入欄位或選擇器時會保留原生輸入行為；對話方塊與編輯器則各自管理其按鍵事件。作用中的游標只會顯示在所屬面板內，與已選取的檔案各自獨立。按住導覽方向鍵可持續移動列焦點。

面板選單亦提供新增檔案、新增資料夾、上傳、下載與從垃圾桶還原等操作。系統會顯示符號連結但不會跟隨前往；請直接導覽至實際的目標路徑。特殊檔案、Socket 與裝置檔案不會作為一般內容開啟。

## 編輯時不覆蓋其他寫入者的變更 {#edit-without-losing-another-writers-change}

編輯器會按需載入，支援最大 1 MiB 的 UTF-8 檔案、八個緩衝區、搜尋/取代、復原、行號顯示，以及 JSON/JavaScript/TypeScript 語法突顯。按下 Ctrl/Command+S 可儲存已變更的可寫入緩衝區。變更佈景主題、自動換行、語言標籤與唯讀狀態時，會保留 CodeMirror 執行個體、游標位置與復原歷史紀錄。編輯器會將焦點置於作用中的文件、顯示行/欄位置與選取長度，並針對長行提供自動換行（Wrap）控制項。在對話方塊內按下 F6 可在分頁、工具列與文件之間循環切換；按下 Escape 可將編輯器最小化而不捨棄緩衝區。當編輯器最小化或您切換至 Console 的其他區段時，緩衝區會保留在記憶體中；若嘗試卸載頁面，系統會針對未儲存的緩衝區發出警告。緩衝區會在登出時清除，不會儲存在瀏覽器儲存空間中。

儲存時必須提供讀取時回傳的版本資訊。若版本已過時（stale），寫入會遭到拒絕，並完整保留緩衝區內容。**另存複本**會以不同的檔名建立檔案，不會覆蓋原檔。**重新載入**在取代目前緩衝區前需要確認。關閉包含未儲存變更的緩衝區也需要確認。在工作區內重新命名檔案或其上層目錄時，會同步更新已開啟緩衝區的位置，且不會遺失未儲存的文字；原本已過時的版本仍會維持過時狀態。UTF-8 BOM 與一致的 LF/CRLF/CR 換行符號會予以保留。混合換行符號的檔案僅能以唯讀模式預覽。二進位資料與較大的檔案請改用傳輸或下載功能。

暫存的一般檔案在進行原子發布（atomic publication）前會先完成同步。既有的文字檔案會保留擁有者/群組與基本權限位元。透過文字取代或複製操作時，不會保留 ACL、延伸屬性、稀疏檔案配置（sparse layout）與硬連結關聯。版本檢查僅能序列化 Omnitron 的寫入作業，並非針對無關程序的作業系統層級比較並交換（compare-and-swap）機制。請避免同時透過其他具備特權的程式編輯同一個檔案。

## 依節點設定存取權限 {#configure-access-per-node}

預設的 `/` 匯出並不會將常駐程式提升為 root 權限。無法讀取的目錄與檔案會回傳權限錯誤。請在 `~/.omnitron/config.json` 中為每個節點獨立進行設定，透過您日常的受控部署流程重新啟動節點，然後檢查**檔案 → 節點 → 根目錄**（Files → Node → Root）。請將 `files` 欄位合併至既有的 JSON 物件中，並保留其角色、驗證與傳輸設定。這是常駐程式的設定，而非專案 `omnitron.config.ts` 中的 `daemon` 區塊。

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
| 省略 `files`，或設為 `files: { enabled: true }` | 取得 `/` 檔案系統根目錄的管理員存取權限 |
| `files.roots: [...]` | 以明確的匯出項目取代預設值，最多支援 32 個根目錄 |
| 在根目錄上設定 `readOnly: true` | 停用編輯、上傳、複製目的地、重新命名、移至垃圾桶與還原操作 |
| `files.roots: []` 或 `files.enabled: false` | 不匯出任何目錄 |

根目錄 ID 為穩定的 API 識別碼；標籤則僅供顯示使用。路徑必須為絕對路徑。相對於根目錄的請求路徑會拒絕路徑遍歷（traversal）、保留的暫存名稱、控制字元以及符號連結組成部分。在常駐程式的生命週期內，根目錄會固定綁定至其標準路徑與檔案系統識別資訊。變更已綁定的目錄需要重新檢視設定並重新啟動服務。這些檢查僅用於限制 API 用戶端，並未構成可防範具備特權的本地程序競態替換目錄的作業系統沙箱。針對不受信任的本地工作負載，請使用作業系統身分或掛載隔離機制。

結構安全性會在每個節點上獨立於 Console 強制執行。已匯出的根目錄與固定的關鍵主機目錄（包含 `/etc`、`/usr`、`/var`、macOS 的 `/System` 與 `/Users`，以及它們的結構別名與子目錄）皆無法重新命名或移至垃圾桶。若要保護特定應用程式項目，可在根目錄設定中加入 `protectedPaths`，並使用相對於根目錄的路徑。受保護的項目及其上層目錄無法被移動位置；一般的子項目仍可依既有的根目錄權限進行瀏覽、編輯與重新命名。這屬於結構性保護，而非全面性的檔案系統寫入鎖定或作業系統沙箱。自訂路徑會疊加於既有的固定防護規則之上。

重新命名只會變更同一個上層目錄內的單一名稱。UI 與節點端皆會拒絕空白或保留名稱、斜線、控制字元，以及超過 255 個 UTF-8 位元組的名稱。表單會在送出前進行驗證；直接發出的 API/CLI 請求也會在節點端接受相同的檢查。隨根目錄回傳的 `protectedPaths` 僅為輔助性質的 UI 投影資訊，並非授權機制。較舊版本的節點需要更新後端才能強制執行這項新原則。

暫存寫入與可復原的垃圾桶皆位於該項目上層目錄中的私密 `.omnitron-files` 目錄內，並位處目標檔案系統上。此目錄必須屬於常駐程式使用者，且權限模式須為 0700。該目錄會從清單中隱藏，且無法透過 API 定址存取。這種設計允許匯出 `/` 而無需取得 `/` 的寫入權限，同時也能避免跨檔案系統執行原子重新命名時所產生的問題。

## 傳輸協定與復原 {#transfer-protocol-and-recovery}

`OmnitronFiles` 是由 Console 與 CLI 共用的面向使用者服務。每個公開方法都需要 `admin` 權限；敏感呼叫會獨立於快取的傳輸授權之外，重新驗證目前的人員工作階段。內容讀取與寫入意圖皆會進行稽核。必要的意圖持久化若失敗則採失效關閉（fail closed）。檔案內容與區塊酬載不會寫入稽核詳細資料中。

`OmnitronFileNode` 是經過驗證的網狀（mesh）端點。它需要帶有 `mesh:` 主體的已簽署 `service_role` 身分，並僅接受型別化的 v1 檔案請求聯集，絕不接受任意 RPC 名稱或殼層命令。控制平面對等端會為操作者身分建立命名空間；上傳收據與垃圾桶皆歸該操作者所有。主節點透過現有的 `SlaveConnector` 解析已註冊的節點 ID。人類瀏覽器憑證無法呼叫此內部端點。機群 TCP 傳輸會將已驗證的對等端身分帶入服務守衛與稽核所使用的相同調用內容中；缺少身分時會採失效關閉。

上傳准入具有呼叫端產生的冪等性金鑰，並在遠端開始請求之前持久化，以避免遺失回應時再次配置另一個工作階段。複製操作會先建立一個有界的資訊清單（manifest），然後每次傳輸一個經過驗證的區塊。接收節點會在推進其持久確認之前先同步位元組。僅當已確認的內容相符時，才會接受重複的訊框。每個區塊皆由 SHA-256 保護；提交（commit）會記錄完整的目的地雜湊值。一般檔案的發佈會使用來自私人暫存區的不覆寫連結（no-overwrite link），因此部分寫入的檔案不會以其最終名稱顯示。遺失的提交回應會依據已記錄的目的地 inode 與收據進行核對，而不會盲目重複作為新的複製操作。

目前的傳輸層透過現有的 Netron RPC 使用 256 KiB 的 base64 訊框。它提供有界記憶體與明確的背壓（backpressure），編碼額外負擔約為三分之一。跨節點位元組目前會經過協調幕後程式（daemon），而非瀏覽器。直接對等端二進位串流與平行自適應傳輸通道是未來的協定最佳化方向，並非目前的保證。

協調器會將資訊清單與進度持久化儲存於現有的幕後程式狀態存放區中。重新啟動的工作會變為**已中斷**（**interrupted**），且需要明確執行繼續（Resume）。新的工作會持久化其原始請求，因此明確的繼續操作可以重試中斷的規劃階段。沒有該請求的舊版工作則需要重新建立複製。已儲存的封存檔計畫一律會重複使用其已准入的不可變快照，而不會靜默重新擷取已變更的來源檔案。暫停（Pause）會在下一個檢查點生效；傳輸中的區塊可以完成。在規劃期間與傳輸區塊之間會重新檢查目前的權限。當結果已知時，取消（Cancel）會移除未完成的暫存內容；它絕不會回溯已發佈的檔案。模稜兩可的提交必須先經過核對，才能進行取消。

在一般的 **Files** 模式下，永遠不會覆寫現有的目的地檔案，且現有目錄可以接收額外複製的項目。複製是逐檔操作，而非交易式的樹狀快照：來源變更會導致該檔案的版本檢查失敗，而先前已完成的檔案則會保留。來源目錄在資訊清單建立後發生變更，不會使該資訊清單變成即時鏡像。

| 限制項目 | 目前數值 |
| --- | --- |
| 文字編輯器 | 1 MiB UTF-8，8 個瀏覽器緩衝區 |
| 目錄 | 10,000 個項目；每頁 200 個 |
| 複製資訊清單 | 200 個選取的來源、10,000 個項目、32 個路徑元件 |
| 檔案 / 複製酬載 | 100 GiB |
| 並行協調器工作數 | 4 |
| 每個節點的封存檔準備 / 還原 | 2 / 2 |
| 並行節點請求 / 未完成寫入 | 32 / 32 |
| 保留工作數 | 100；已確認清理的已完成/已取消工作會騰出空間 |
| 節點上傳/垃圾桶收據 | 各 1,000 筆；未完成的寫入與未還原的垃圾桶絕不會自動過期 |
| 可攜式瀏覽器下載 | 32 MiB；較大的檔案請使用 CLI |

協調器僅在持久化下一個游標之後才會確認最終收據；這可以在不刪除已發佈檔案的情況下釋放收據容量。瀏覽器與 CLI 上傳會在收到成功的提交後進行確認。當日誌已滿時，未確認的已完成/已中止收據可在 30 天後回收。已還原的垃圾桶收據可在已滿時回收。若達到上限卻沒有可回收的記錄，操作會明確失敗；檔案不會被靜默清除。還原操作會使用原始檔案系統身分，核對在日誌確認失敗前已成功執行的移動；無關的目的地則仍視為衝突。垃圾桶會持續佔用磁碟空間，直到在工作區外由系統管理員還原或處理為止。永久清除與可設定的磁碟配額尚未實作。請勿將此工作區用作備份系統。

瀏覽器上傳/下載進度屬於該頁面；離開或關閉頁面可能會中斷這些操作。節點對節點傳輸則由幕後程式擁有。在瀏覽器上傳遺失其發佈回應後，請先檢查顯示的收據再重試。切勿假設網路錯誤就代表沒有檔案被發佈。

## 透過封存檔複製目錄 {#copy-a-directory-through-an-archive}

選取剛好一個目錄，選擇另一側面板的目的地，然後開啟複製（Copy）。
輸出模式是明確指定的：

| 模式 | 結果 |
| --- | --- |
| **Files** | 一般遞迴複製；每個檔案會分開發佈 |
| **Archive** | 在目的地產生一個新的封存檔，不進行解壓縮 |
| **Pack & restore** | 傳輸並驗證來源封存檔，然後還原至新的目的地資料夾 |

格式選擇器會在對所選節點進行功能探測後出現。當所需的編解碼器通過探測時，支援的配接器涵蓋 TAR、gzip/bzip2/xz/Zstandard TAR、ZIP 與 7-Zip。封存檔的可用性會在來源端檢查；還原操作則同時需要目的地的解碼器。目前的目的地探測需要一組可運作的本機編碼器/解碼器配對；僅有解碼器的安裝不會被宣告為可用。7-Zip 目前僅能產生封存檔。系統絕不會從副檔名推斷格式，也不會僅因執行檔存在就將其顯示為可用。所選封存檔的檔案名稱必須以該格式的副檔名結尾；還原的資料夾則使用經過驗證的一般名稱。功能狀態會顯示其觀察時間，且在節點無法使用後可重新嘗試；一般複製則始終可用。

來源會建立一個帶有有界資訊清單的私人快照，驗證每個檔案，並在編碼前重新檢查目錄樹。僅接受一般檔案與目錄：不允許符號連結、裝置、已匯出的根目錄或受保護的結構樹。上限為 10,000 個項目、32 個路徑元件，以及來源與編碼位元組各 100 GiB。來源快照儲存與編碼資料會持續佔用磁碟空間，直到完成或取消為止。暫停會在檢查點停止協調器的工作；節點上已准入的快照/還原工作仍可完成。作用中的原生封存檔任務也會阻擋後端交接；關機時會先取消並排空這些任務，再釋放其日誌。取消會請求清理，並保留未解決的發佈記錄以便明確復原。

封存檔會使用一般的原子檔案發佈收據。還原的目錄則使用獨佔的目的地保留與已記錄的檔案系統身分：現有項目絕不會被取代，且資料夾在發佈其已驗證內容的同時可能會變為可見。這**並非**原子樹狀重新命名（atomic tree rename）。佇列會標記未完成的發佈；繼續（Resume）會核對同一份收據，而不是啟動另一次複製。取用端必須等待狀態變為**已完成**（**completed**）後才能使用該資料夾。封存工具僅輸出位元組；它們不會選擇檔案系統路徑，也不會將封存項目解壓縮至公開目錄中。已准入的資訊清單決定了路徑、長度與雜湊值。還原的檔案會保留資訊清單的基本權限位元。可攜式封存編碼會保留可執行/群組/其他人（world）位元，同時確保檔案具備擁有者讀取權限，以及目錄具備擁有者讀取/寫入/搜尋權限；擁有權、ACL 與擴充屬性不會進行傳輸。

如果複製或取消已完成，但無法確認來源快照移除或目的地收據清理，則結果會維持已完成/已取消並標記為**待清理**（**cleanup pending**）。**重試清理**（**Retry cleanup**，CLI 為 `files resume`）僅會重試該清理動作。它不會重複傳輸或覆寫目的地。這類工作會保留直到確認清理完成為止。

## CLI {#cli}

`omnitron files` 使用相同的服務。所有命令皆支援全域 `--json` 模式。本機 CLI 具有受信任的本機通訊端身分；它不會繼承瀏覽器帳號，因此其傳輸/垃圾桶擁有權是分開的。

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

`files list --after <name> --revision <version>` 會請求下一頁目錄內容。`files save <path> --from <local-file> --version <version>` 會執行受檢查的儲存；`--version new` 會在不取代現有檔案的情況下建立檔案。成功的 `omnitron --json files save` 會回傳包含新修訂版本的檔案中繼資料。請使用該修訂版本進行下一次受檢查的編輯。`files rename <path> --to <root-relative-path> --version <version>` 與 `files trash <path> --version <version>` 需要明確的觀察版本；重新命名的目的地必須保留相同的父目錄。請使用 `files trash-list --root <id>` 與 `files restore <trash-id> --node <id>` 進行復原。`files mkdir <path> --root <id>` 會建立目錄。

`files upload <path> --from <local-file> --root <id>` 會串流傳輸已驗證的區塊。`files download <path> --to <new-local-file> --root <id>` 會在本機暫存並拒絕覆寫現有檔案。在發生模稜兩可的上傳後，可使用 `files upload-status <id>`、`files upload-finish <id>` 與 `files upload-abort <id>` 在所選的 `--node` 上檢查/核對其收據。完成（finish）無法發佈不完整的資料；中止（abort）無法捨棄未解決的提交中收據。

## 型別化 API 用戶端 {#typed-api-clients}

相同的已驗證服務可透過來自 `@omnitron-dev/omnitron/dto/services` 的 `IOmnitronFilesService` 取得。請透過現有的已驗證 Netron 連線取得其 `OmnitronFiles` 代理；人員呼叫需要與 Console 相同的即時 admin 工作階段。請勿直接呼叫內部網狀端點。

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

回傳的工作是准入結果，而非完成收據。請讀取 `transfers` 並使用 `controlTransfer` 來暫停、繼續或取消。請等待**已完成**（**completed**）狀態並單獨檢查 `cleanupPending`；`bytes === totalBytes` 並不代表已確認還原或發佈。功能可能會在觀察之後發生變化，因此准入與執行階段都會再次驗證所選格式。

| 合約 | 意義 |
| --- | --- |
| `FileLocation` | 已註冊的節點、已匯出的根目錄與相對於根目錄的路徑 |
| `FileRoot`, `FileEntry` | 根目錄原則與觀察到的中繼資料/版本；中繼資料不授予權限 |
| `FileDocument` | 用於受檢查儲存的有界 UTF-8 內容、BOM 與版本 |
| `FileArchiveCapabilities` | 觀察到的節點格式、支援的輸出模式與限制 |
| `FileTransfer` | 持久階段、進度、發佈證據、錯誤與清理狀態 |

`FILE_ARCHIVE_FORMATS` 列出的是協定格式；它並不保證這些格式已安裝在節點上。`fileNameError` 與 `fileStructureError` 支援建議性的 UI 驗證；節點會獨立強制執行名稱、結構與授權檢查。

## 設計參考與擴充點 {#design-references-and-extension-points}

此互動模型比較了桌面、終端機與瀏覽器環境中具代表性的管理工具，並非旨在盤點所有檔案管理員。

| 參考項目 | 應用原則 |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) 與[傳輸佇列](https://winscp.net/eng/docs/ui_queue) | 獨立窗格、明確的來源／目的端、背景進度 |
| [Total Commander](https://www.ghisler.com/featurel.htm) | 雙面板操作與伺服器對伺服器作業 |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | 高效率的鍵盤導覽與整合式編輯 |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | 分頁、快速導覽與漸進式詳細資訊 |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | 清晰的來源／目的端區分與獨立檢視 |
| [File Browser](https://github.com/filebrowser/filebrowser) 與 [Filestash](https://www.filestash.app/sftp-client.html) | 結合導覽、傳輸與編輯的瀏覽器工作區 |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | 編輯時清楚呈現遠端身分識別 |

Prism 提供具備獨立關閉控制項的分頁、表格檢視區、確認對話方塊、佈景主題與應用程式版面配置。MUI 提供表格、選單、階層導覽（breadcrumbs）、響應式對話方塊與無障礙控制項。CodeMirror 則提供延遲載入的程式碼編輯引擎，而非另行引入第二個富文本編輯器。新增此工作區無需重建任何共用的 Titan 或 Prism 套件。

未來規劃項目已刻意與 v1 合約分離：直接經過驗證的二進位傳輸、持久化的瀏覽器上傳對帳、目錄比對與同步、遞迴索引搜尋、可設定的垃圾桶保留期限／配額、更豐富的預覽編解碼器，以及選用的依根目錄委派代理程式授權。代理程式存取必須是人類權限的明確縮減，而非直接交給提供者 SDK 的管理員權杖。請參閱[代理程式架構](./agents.md)與[存取控制](./access.md)。

執行中的封存檔快照與還原任務在完成之前會阻擋後端交接。守護行程關閉時，會在關閉私有暫存存放區之前先取消並排空其子程序。
