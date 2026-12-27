---
sidebar_position: 5
id: "zh-tw/deployment/bare-metal"
slug: "/zh-tw/docs/deployment/bare-metal"
title: "使用 systemd 的 Linux"
description: "在 Linux 主機或虛擬機器上識別服務範圍、準備監管機制並驗證發布版本。"
locale: "zh-tw"
canonicalId: "deployment/bare-metal"
canonicalSha256: "688a81389c9b9332"
---

# 使用 systemd 在 Linux 上執行 Omnitron {#run-omnitron-on-linux-with-systemd}

從服務帳號與其執行個體目錄開始著手。在現有主機上，請先檢查目前的安裝狀態，再變更單元（unit）、執行時期或應用程式選取設定。請保留目前的角色建置與應用程式發布版本 ID，以便進行復原。

## 拓撲 {#topology}

在[常駐模式](../omnitron/architecture.md#component-map)下，systemd 會監管擁有者（owner）與守護程序（guardian）。守護程序會監管後端（backend）。擁有者負責執行應用程式處理程序，這些處理程序可在相容的後端交接（handoff）期間持續存活。

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

使用 `omnitron status` 檢查實際的運作模式。獨立常駐程式（standalone daemon）可能只有單一服務。請使用您的安裝環境所回報的角色資訊。

## 先決條件 {#prerequisites}

- 檢查 CLI 與應用程式的[執行時期需求](../getting-started/installation.md#prerequisites)。
- 選擇一個帳號與持續性的執行個體目錄。在檢查該執行個體時，請使用相同的 `OMNITRON_HOME`。
- 檢查新執行時期、保留的發布版本與復原資料所需的磁碟空間。確認服務帳號可以讀取應用程式設定。

```bash
node --version
omnitron --version
omnitron service status
```

## 交付建置 {#ship-the-build}

在相容的目標環境上建置並驗證應用程式資格。在控制器上[準備發布版本](../omnitron/releases.md#deploy-a-qualified-release)並驗證其接收端。應用程式發布版本與 Omnitron 執行時期各自擁有獨立的識別碼與更新程序。

## 選擇服務範圍 {#systemd-unit}

| 範圍 | 單元目錄 | 營運邊界 |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | 由服務帳號的使用者管理員進行管理 |
| `system` | `/etc/systemd/system/` | 需經系統管理員審查的主機層級安裝 |

對於已選取封裝執行時期（sealed runtime）的現有常駐安裝環境，請在預期的範圍下準備建議的服務定義。此範例使用使用者管理員。準備作業會寫入計畫，而不會更動正在執行的處理程序。

```bash
omnitron service install --scope user --prepare
```

檢查執行時期雜湊值、範圍與執行個體識別碼。獨立選取的擁有者必須符合後端的需求。請參閱[服務準備與系統配對](../omnitron/cli.md#omnitron-service-installuninstallstatus)，以了解專用的 Linux 帳號與管理員步驟。

## 啟用與驗證 {#enable--start}

針對上述的使用者範圍，安裝時會使用 `omnitron service install --scope user`。請僅在審查完計畫並完成任何必要的關閉作業後再進行安裝。若您在準備階段提供了擁有者雜湊值，請在安裝時提供相同的雜湊值。在驗收完成前，請保留先前的計畫與執行時期。

在相同帳號下讀回結果。

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

對於系統範圍，請在不加 `--user` 的情況下檢查系統管理員。將擁有者、守護程序與後端的提交（commit）與計畫進行比對。在變更應用程式之前，請先調查任何遺失或過時的擁有者觀測紀錄。

## 資料庫設定 {#database-setup}

識別每個服務所使用的資料庫與磁碟區（volume）。將線上結構描述（schema）與[遷移歷史紀錄](../omnitron/releases.md#inspect-migration-provenance)進行比對。在接受結構描述變更之前，請先針對隔離的複本測試復原作業。

## 反向代理 {#reverse-proxy-nginx}

將公開主機名稱路由至預期的應用程式閘道。請將管理監聽器（management listener）保持在私有狀態。透過公開路由驗證一般使用者請求，並為每個相依元件進行獨立的就緒狀態檢查（readiness check）。

## TLS 憑證 {#tls-via-lets-encrypt}

使用為您的入口（ingress）所設定的憑證提供者。變更代理設定後，請從主機外部確認主機名稱、憑證鏈（chain）與續約路徑。

## 更新 {#updating}

| 變更項目 | 程序 |
| --- | --- |
| 應用程式程式碼 | [審查並啟動發布版本](./index.md#preview-the-change) |
| 僅限後端 | 檢查[角色識別碼與交接](../omnitron/architecture.md#component-map)並確認應用程式世代（generation）得以存活 |
| 擁有者或守護程序 | 在取代角色之前，先審查服務定義、停機時間、保留資料與復原計畫 |

若管理連線中斷，請先[檢查現有的嘗試紀錄](../omnitron/releases.md#remote-start-evidence)，再發出第二次變更。新的擁有者可能需要驗證或重新安裝已選取的應用程式成品（artifact）。請在接收端確認部署狀態。

## 備份 {#backups}

在負責各個資料庫的常駐程式上檢查[排程與實際備份結果](../omnitron/cli.md#backups)。將外部磁碟區納入復原計畫中。單靠切換發布版本無法還原資料庫內容。

## 多伺服器機群 {#multi-server-fleet}

針對每台主機執行[遠端狀態檢查](../omnitron/cli.md#check-a-running-node)並記錄目前的角色。使用[機群（Fleet）工作流程](../omnitron/cli.md#fleet-operations)對已註冊的節點進行執行時期變更。

## 監控 {#monitoring}

將服務狀態與已註冊專案和堆疊的 `omnitron stack status example test` 輸出進行比對。檢查應用程式日誌與系統日誌（journal）中相同的時間範圍。針對使用者服務，請執行下列指令。

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## 防火牆 {#firewall}

盤點此主機上實際的監聽器與允許的用戶端。確認只有預期的入口可從公開網路連線，且管理路由可從控制器正常運作。

## 強化檢查清單 {#hardening-checklist}

- 檢查服務識別身分以及其狀態與憑證檔案的權限。
- 請勿將機密資料（secret）留在應用程式封存檔與日誌中。
- 確認保留的執行時期與先前的發布版本仍可使用。
- 使用部署後使用者所寫入的資料測試復原作業。

## 何時選擇 Linux 主機 {#when-bare-metal-beats-dockerk8s}

當您的團隊自行管理主機、儲存空間、入口與復原時，請選擇此模型。若排程器已負責管理應用程式複本，請針對這些工作負載使用其生命週期與健康狀態控制機制。

## 另請參閱 {#see-also}

- [部署檢查清單](./index.md)
- [專案與堆疊操作](../omnitron/projects.md)
- [備份與資料復原](../omnitron/cli.md#backups)
