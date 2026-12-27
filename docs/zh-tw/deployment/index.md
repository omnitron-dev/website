---
sidebar_position: 1
id: "zh-tw/deployment/index"
slug: "/zh-tw/docs/deployment"
title: "部署"
description: "預覽堆疊變更、驗證各程序的發行版本，並規劃能保留新寫入資料的退回方案。"
locale: "zh-tw"
canonicalId: "deployment/index"
canonicalSha256: "04c0e47799acb818"
---

# 部署發行版本 {#deploy-a-release}

對於既有的 Omnitron 堆疊，請在停止任何服務之前，先確認已安裝的發行版本並預覽下一個版本。若為首次安裝，請[選擇部署目標](#choose-your-path)並[註冊專案與堆疊](../omnitron/projects.md)。

## 檢查既有的堆疊 {#inspect-a-stack}

在以下範例中，`example` 是專案名稱，`test` 是堆疊名稱。請替換為您控制器上已註冊的名稱。這些指令僅讀取狀態。

```bash
omnitron stack status example test
omnitron release status example
omnitron release list
```

| 事證 | 說明內容 | 下一步檢查 |
| --- | --- | --- |
| 發行版本目錄 | 目前有哪些可用的建置 | 使用 `omnitron release show` 搭配發行版本 ID 開啟資訊清單 |
| 已選取的發行版本 | 控制器預計執行的建置 | 比對節點、資訊清單與實際的應用程式世代 |
| 程序健康狀態 | 目前有哪些相依服務正常回應 | 透過一般閘道測試面向使用者的路由 |

不完整的 `release status` 會以結束代碼 `2` 結束。在自動化流程中使用結果之前，請先補齊缺少的事證。[CLI 參考](../omnitron/cli.md#releases)中也涵蓋了已安裝封存檔的檢查方式。

## 預覽變更 {#preview-the-change}

選擇一個[合格的發行版本](../omnitron/releases.md#deploy-a-qualified-release)。在您的 shell 中將 `RELEASE_ID` 設定為其精確的目錄 ID。僅憑 Git 提交無法識別目標執行時期、資訊清單或通過的建置檢查。

```bash
omnitron release show "$RELEASE_ID"
omnitron stack check-release example test "$RELEASE_ID"
omnitron stack start example test --release "$RELEASE_ID" --dry-run
```

如果控制器需要擷取封存檔，請在 Console 中使用 **Fetch and verify**，或以相同的專案、堆疊與發行版本 ID 執行 `omnitron stack prepare-release`。準備作業可能會寫入目錄，完成後請重複執行檢查。

檢視接收端、發行版本、基礎設施、遷移歷史記錄與退回路徑。當需要部署審查時，請使用控制器回傳的確切動作。在套用之前，請重新檢查已變更的選取項目或已過期的審查。請參閱[啟動與停止規則](../omnitron/cli.md#stack-management)。

## 追蹤啟動過程 {#follow-the-launch}

在 Console 中開啟專案的 **Deployments** 檢視並選取目標堆疊。在重試期間請保持同一筆活動開啟。從終端機中，則分別檢查傳輸狀態與執行中的應用程式。

```bash
omnitron stack progress example test
omnitron stack status example test
omnitron release status example
```

如果連線中斷，請在重試前先[檢查接收端的事證](../omnitron/releases.md#remote-start-evidence)。當所有預期的世代都在執行後，請在接收端驗證發行版本 ID、資訊清單與就緒狀態，接著透過閘道測試實際的請求。僅完成傳輸只代表檔案已送達。

## 選擇您的路徑 {#choose-your-path}

| 部署目標 | 從這裡開始 |
| --- | --- |
| Linux 主機或虛擬機器 | [使用 systemd 執行](./bare-metal.md) |
| 單一主機上的容器 | [Docker Compose](./docker.md) |
| 使用外部排程器的叢集 | [Kubernetes](./kubernetes.md) |
| 受管應用程式平台 | [PaaS](./paas.md) |

為每個程序指定單一擁有者。如果外部平台直接監管某項服務，請使用該平台的推出與復原控制項來管理該服務。

## 維運檢查清單 {#cross-cutting-concerns}

### 您交付的內容 {#what-you-ship}

將合格的封存檔、資訊清單、專案宣告與靜態資產保留在一起。記錄來源提交、平台與執行時期。在移動發行版本之前，請先[驗證建置目標](../omnitron/releases.md#match-the-execution-target)。

### 目標環境提供的項目 {#what-you-provide-at-the-target}

檢查 [Node.js 版本](../getting-started/installation.md#prerequisites)、磁碟空間，以及對每個已宣告資料庫、快取與物件儲存體的存取權限。在替換任何容器之前，請記錄永久性磁碟區的識別碼。

### 環境變數 {#environment-variables--the-canonical-set}

| 設定 | 範圍 |
| --- | --- |
| `OMNITRON_HOME` | 執行個體狀態。服務與其 CLI 請使用相同的目錄。 |
| `OMNITRON_RELEASES_DIR` | 既有的絕對[發行版本儲存目錄](../omnitron/releases.md#choose-build-storage) |
| 應用程式變數 | 由各服務的組態來源與環境變數前綴定義 |

### 日誌與指標 {#logs-and-metrics}

使用[節點狀態](../omnitron/cli.md#check-a-running-node)來比對角色建置、程序與觀測時間。將應用程式日誌與失敗的階段及相同世代進行比較。僅靠健康的管理端點本身無法確認應用程式已就緒。

### 機密資料 {#secrets}

避免將憑證放入發行版本來源、日誌與部署範例中。設定目標環境的機密資料提供者，並在服務帳戶下驗證存取權限。

### 資料庫遷移 {#migrations}

將[遷移歷史記錄](../omnitron/releases.md#inspect-migration-provenance)與線上結構描述進行比對。演練中斷情境以及在有新寫入資料後的退回流程。使用 `--infrastructure preserve` 啟動會跳過設定與遷移。當發行版本需要這兩者之一時，請使用經過審查的協調計畫。

### 備份 {#backups}

檢查 `omnitron backup list` 與 `omnitron backup schedules`。記錄資料庫、擁有者、時間戳記與經過測試的還原目的地。若未指定資料庫引數，`omnitron backup create` 會以本機佈建的所有堆疊資料庫為目標。請參閱[備份範圍與還原檢查](../omnitron/cli.md#backups)。

### 發行期間的可用性 {#zero-downtime-deploys}

工作者重新載入與堆疊部署有不同的影響。當需要停止服務時，請先以 `omnitron stack stop example test --dry-run` 預覽停止作業。檢視所有受影響的應用程式與容器。在設定維護時段前，請預留資料庫復原、快取載入與相依性探測所需的時間。

### 多區域 {#multi-region}

先從單一目標開始。在變更另一個區域之前，先驗證該目標的發行版本與一般請求路徑。記錄各區域如何共用資料，以及哪一份複本接受寫入。

### 可觀測性檢查清單 {#observability-checklist}

- 比對每個應用程式已選取與執行中的發行版本。
- 在多次探測之間確認穩定的程序世代與重新啟動次數。
- 透過一般進入點驗證相依服務與使用者請求。

### 安全性檢查清單 {#security-checklist-deploy-time}

- 確認該操作所需的接收端身分與存取範圍。
- 將管理介面維持在預期的管理網路上。
- 檢查發行版本摘要與復原構件的來源。

### 復原 {#rollback}

選擇最後一個能夠讀取**目前**結構描述與新紀錄的合格發行版本。使用該發行版本 ID 與目前的接收端重複執行[預覽](#preview-the-change)。如果該動作會捨棄寫入資料，請使用經過測試的相容復原發行版本，或停止作業並檢視資料復原計畫。

套用經過審查的動作並重複執行[啟動驗證](#follow-the-launch)。舊版的單一應用程式指令會拒絕部署與復原操作。[請參閱 CLI 行為](../omnitron/cli.md#stack-deployment-and-rollback)。

## 隨手備妥這些指南 {#read-the-per-target-guides}

[Linux](./bare-metal.md#updating) 說明服務更新。[Kubernetes](./kubernetes.md#topology) 顯示各程序由哪個控制器擁有。

## 延伸閱讀 {#see-also}

- [建置並檢查發行版本](../omnitron/releases.md#build-and-inspect)
- [節點與機群架構](../omnitron/architecture.md)
- [專案與堆疊操作](../omnitron/projects.md)
