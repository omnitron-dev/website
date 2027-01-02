---
sidebar_position: 5
id: "zh-tw/deployment/bare-metal"
slug: "/zh-tw/docs/deployment/bare-metal"
title: "使用 systemd 的 Linux"
description: "在 Linux 主機或虛擬機器上確認服務範圍、準備監管機制並驗證發行版本。"
locale: "zh-tw"
canonicalId: "deployment/bare-metal"
canonicalSha256: "125650e0c4ff128a"
---

# 在 Linux 上使用 systemd 執行 Omnitron {#run-omnitron-on-linux-with-systemd}

請先確認服務帳號及其執行個體目錄。在既有的主機上，變更單元（unit）、執行時期或應用程式選擇之前，請先檢查目前的安裝狀態。請保留目前的角色建置與應用程式發行版本 ID，以供復原使用。

## 拓撲 {#topology}

在[常駐模式（resident mode）](../omnitron/architecture.md#component-map)下，systemd 會監管 owner 與 guardian，而 guardian 則會監管 backend。owner 負責執行應用程式處理程序，這些處理程序可在相容的 backend 交接期間持續運作。

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

請使用 `omnitron status` 檢查實際的運作模式。獨立常駐程式（standalone daemon）可能只有單一服務，請以您的安裝環境回報的角色資訊為準。

## 先決條件 {#prerequisites}

- 確認 CLI 與應用程式的[執行時期需求](../getting-started/installation.md#prerequisites)。
- 選擇一個帳號與持續性執行個體目錄。檢查該執行個體時，請使用相同的 `OMNITRON_HOME`。
- 檢查磁碟空間是否足以容納新的執行時期、保留的發行版本與復原資料，並確認服務帳號可讀取應用程式組態。

```bash
node --version
omnitron --version
omnitron service status
```

## 交付建置 {#ship-the-build}

在相容的目標環境上建置並驗證應用程式的資格。在控制器上[準備發行版本](../omnitron/releases.md#deploy-a-qualified-release)並驗證其接收端。應用程式發行版本與 Omnitron 執行時期各自擁有獨立的識別資訊與更新程序。

## 選擇服務範圍 {#systemd-unit}

| 範圍 | 單元目錄 | 操作邊界 |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | 由服務帳號的使用者管理員進行管理 |
| `system` | `/etc/systemd/system/` | 經系統管理員審核的主機層級安裝 |

對於已選定封裝執行時期的既有常駐安裝環境，請在目標範圍下準備擬議的服務定義。此範例使用使用者管理員。準備步驟只會寫入計畫，不會影響正在執行的處理程序。

```bash
omnitron service install --scope user --prepare
```

請檢查執行時期雜湊值、服務範圍與執行個體識別資訊。獨立選定的 owner 必須符合 backend 的需求。若要將空置的 Linux 主機佈建為專用帳號的常駐系統從屬節點，請僅初始化常駐從屬節點原則（先執行 `omnitron service initialize-system-slave --check`，再執行 `<review>`），執行 `omnitron service install --scope system --prepare`，發佈首份私有監管紀錄（先執行 `omnitron service publish-initial-system-plan --check`，再執行 `<review>`），並由 root 管理員在乾淨的環境中使用 `omnitron service system-pair-initial review|install|observe --publication <base64url>` 審核及安裝已停止的 `/etc/systemd/system` 單元組。專用 Linux 帳號與管理員步驟請參閱[服務準備與系統單元組](../omnitron/cli.md#omnitron-service-installuninstallstatus)及[Linux 系統交付](../omnitron/cluster.md#linux-system-delivery)。

## 啟用與驗證 {#enable--start}

針對上述的 user 範圍，安裝時會使用 `omnitron service install --scope user`。請務必在審核計畫並完成任何必要的停機作業後再進行安裝。如果您在準備階段提供了 owner 雜湊值，請在安裝時提供相同的雜湊值。在驗收完成之前，請保留先前的計畫與執行時期以備使用。

在相同的帳號下讀回結果進行確認。

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

針對 system 範圍，請在不加 `--user` 的情況下檢查系統管理員。將 owner、guardian 與 backend 的提交（commit）與計畫進行比對。在變更應用程式之前，請先調查任何遺漏或過時的 owner 觀測狀態。

## 資料庫設定 {#database-setup}

確認每個服務所使用的資料庫與磁碟區。將線上結構描述（schema）與[遷移歷程記錄](../omnitron/releases.md#inspect-migration-provenance)進行比對。在核准結構描述變更之前，請先針對隔離的複本測試復原程序。

## 反向代理 {#reverse-proxy-nginx}

將公開主機名稱路由至目標應用程式閘道。請保持管理監聽器（management listener）處於私有狀態。透過公開路由驗證一般使用者請求，並對每個相依項目分別進行就緒檢查（readiness check）。

## TLS 憑證 {#tls-via-lets-encrypt}

使用為您的 ingress 所組態的憑證提供者。變更代理伺服器設定後，請從主機外部確認主機名稱、憑證鏈與續約路徑。

## 更新 {#updating}

| 變更項目 | 程序 |
| --- | --- |
| 應用程式程式碼 | [審核並啟動發行版本](./index.md#preview-the-change) |
| 僅限 Backend | 檢查[角色識別與交接](../omnitron/architecture.md#component-map)並驗證應用程式世代是否維持運作 |
| Owner 或 guardian | 在替換角色之前，先審核服務定義、停機時間、保留資料與回復計畫 |

如果管理連線中斷，請在發出第二次變更之前先[檢查既有的嘗試紀錄](../omnitron/releases.md#remote-start-evidence)。新的 owner 可能需要驗證或重新安裝所選的應用程式構件。請在接收端確認部署結果。

## 備份 {#backups}

在負責各個資料庫的常駐程式上檢查[排程與實際備份結果](../omnitron/cli.md#backups)。請將外部磁碟區納入復原計畫中。單純切換發行版本並無法還原資料庫內容。

## 多伺服器叢集（Fleet） {#multi-server-fleet}

針對每台主機執行[遠端狀態檢查](../omnitron/cli.md#check-a-running-node)並記錄目前的角色。若需在已註冊的節點之間進行執行時期變更，請使用 [Fleet 工作流程](../omnitron/cli.md#fleet-operations)。

## 監控 {#monitoring}

針對已註冊的專案與堆疊，將服務狀態與 `omnitron stack status example test` 的輸出進行比對。在應用程式日誌與系統日誌（journal）中檢查相同的時間區間。針對使用者服務，請執行以下指令。

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## 防火牆 {#firewall}

盤點此主機上實際的監聽器與允許連線的用戶端。確認只有預期的 ingress 可從外部公開存取，且管理路由可從控制器正常連線。

## 強化檢查清單 {#hardening-checklist}

- 檢查服務識別資訊及其對狀態與憑證檔案的權限。
- 避免將機密資訊包含在應用程式封存檔與日誌中。
- 確認保留的執行時期與先前的發行版本仍然可用。
- 使用部署後使用者可能寫入的資料來測試復原流程。

## 何時選擇 Linux 主機 {#when-bare-metal-beats-dockerk8s}

當您的團隊負責管理主機、儲存空間、ingress 與復原時，請選擇此模型。如果已有排程器負責管理應用程式複本，請使用該排程器的生命週期與健康狀態控制機制來管理那些工作負載。

## 延伸閱讀 {#see-also}

- [部署檢查清單](./index.md)
- [專案與堆疊操作](../omnitron/projects.md)
- [備份與資料復原](../omnitron/cli.md#backups)
