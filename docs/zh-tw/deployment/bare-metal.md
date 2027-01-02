---
sidebar_position: 5
id: "zh-tw/deployment/bare-metal"
slug: "/zh-tw/docs/deployment/bare-metal"
title: "使用 systemd 的 Linux"
description: "在 Linux 主機或虛擬機器上確認服務範圍、準備監管設定並驗證發行版本。"
locale: "zh-tw"
canonicalId: "deployment/bare-metal"
canonicalSha256: "5bc3f717f9eaaa90"
---

# 在 Linux 上透過 systemd 執行 Omnitron {#run-omnitron-on-linux-with-systemd}

從服務帳號與其執行個體目錄開始。在現有主機上，於變更單元、執行時期或應用程式選擇之前，先檢查目前的安裝狀態。保留目前的角色建置與應用程式發行版本 ID 以供復原使用。

## 拓撲 {#topology}

在[常駐模式](../omnitron/architecture.md#component-map)下，systemd 會監管 owner 與 guardian，guardian 會監管 backend，而 owner 則執行應用程式處理程序，這些處理程序可在相容的 backend 交接期間持續運作。

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

使用 `omnitron status` 檢查實際模式。獨立守護程序可能僅有單一服務，請以您的安裝環境回報的角色資訊為準。

## 先決條件 {#prerequisites}

- 檢查 CLI 與應用程式的[執行時期需求](../getting-started/installation.md#prerequisites)。
- 選擇一個帳號與永續性執行個體目錄。檢查該執行個體時，請使用相同的 `OMNITRON_HOME`。
- 檢查新執行時期、保留的發行版本與復原資料所需的磁碟空間。確認服務帳號可讀取應用程式組態。

```bash
node --version
omnitron --version
omnitron service status
```

## 交付建置 {#ship-the-build}

在相容的目標環境上建置並驗證應用程式。在控制器上[準備發行版本](../omnitron/releases.md#deploy-a-qualified-release)並驗證其接收目標。應用程式發行版本與 Omnitron 執行時期具有各自獨立的識別身分與更新程序。

## 選擇服務範圍 {#systemd-unit}

| 範圍 | 單元目錄 | 維運邊界 |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | 由服務帳號的使用者管理員管理 |
| `system` | `/etc/systemd/system/` | 需經系統管理員審查的主機層級安裝 |

對於已選定密封執行時期的現有常駐安裝，請在預定範圍下準備擬議的服務定義。此範例使用使用者管理員。準備步驟只會寫入計畫，不會影響正在執行的處理程序。

```bash
omnitron service install --scope user --prepare
```

檢查執行時期雜湊、範圍與執行個體識別身分。獨立選定的 owner 必須符合 backend 的需求。對於乾淨的 Debian 或 Ubuntu x86-64 主機，您可以透過 `pnpm exec xec publish-initial-runtime` 在控制器上發布經過驗證的 Linux x64 `v24.10.0` 發行套件，並在 Console 中執行 **Nodes → Install Omnitron**（此操作會在 `/var/lib/omnitron-node` 建立已鎖定的 `omnitron` 帳號、安裝缺少的作業系統套件、啟用 systemd linger 與兩個 `/etc/systemd/system` 單元、驗證所有三個角色，並註冊受管更新，目標主機上無需安裝 Node、npm 或檢出程式碼）。或者，若要手動將空白 Linux 主機啟用為專用帳號的常駐系統從屬節點（resident system slave），請僅初始化常駐從屬節點原則（先執行 `omnitron service initialize-system-slave --check`，再執行 `<review>`）、執行 `omnitron service install --scope system --prepare`、發布第一筆私人監管記錄（先執行 `omnitron service publish-initial-system-plan --check`，再執行 `<review>`），並請 root 系統管理員在乾淨環境中使用 `omnitron service system-pair-initial review|install|observe --publication <base64url>` 審查並安裝已停止的 `/etc/systemd/system` 單元配對。在尚未安裝 Docker 且無工作負載的全新初始系統從屬節點上，`omnitron health` 會將 Docker 回報為 `not-required`，直到導入 Docker 或工作負載為止；若該服務帳號已執行無 root 權限的 Docker（rootless Docker），首次系統準備程序會記錄其經過驗證的 `DOCKER_HOST` socket。有關專用 Linux 帳號與系統管理員步驟，請參閱[服務準備與系統配對](../omnitron/cli.md#omnitron-service-installuninstallstatus)及[Linux 系統交付](../omnitron/cluster.md#linux-system-delivery)。

## 啟用與驗證 {#enable--start}

對於上述的 user 範圍，安裝會使用 `omnitron service install --scope user`。請僅在審查計畫並完成所有必要的關閉作業後再進行安裝。若您在準備階段提供了 owner 雜湊，請在安裝時提供相同的雜湊。在驗收完成前，請保留先前的計畫與執行時期。

在相同帳號下讀回執行結果。

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

對於 system 範圍，請在不加 `--user` 的情況下檢查系統管理員。將 owner、guardian 與 backend 的提交版本核對至計畫內容。在變更應用程式之前，請先調查任何遺漏或過時的 owner 觀測狀態。

## 資料庫設定 {#database-setup}

確認各服務所使用的資料庫與磁碟區。將即時結構描述（schema）與[遷移歷史記錄](../omnitron/releases.md#inspect-migration-provenance)進行比對。在接受結構描述變更前，請先針對隔離副本測試復原作業。

## 反向代理 {#reverse-proxy-nginx}

將公開主機名稱路由至目標應用程式閘道。保持管理接聽程式為私人存取。透過公開路由驗證一般使用者請求，並為每個相依元件進行獨立的就緒檢查。

## TLS 憑證 {#tls-via-lets-encrypt}

使用為您的連入設定（ingress）所組態的憑證提供者。在變更代理伺服器後，請從主機外部確認主機名稱、憑證鏈與續期路徑。

## 更新 {#updating}

| 變更項目 | 程序 |
| --- | --- |
| 應用程式程式碼 | [審查並啟動發行版本](./index.md#preview-the-change) |
| 僅限 Backend | 檢查[角色識別身分與交接](../omnitron/architecture.md#component-map)，並驗證應用程式世代是否持續存活 |
| Owner 或 guardian | 在替換角色前，審查服務定義、停機時間、保留資料與復原計畫 |

若管理連線中斷，請先[檢查現有嘗試記錄](../omnitron/releases.md#remote-start-evidence)，再發出第二次變更。新的 owner 可能需要驗證或重新安裝選定的應用程式成品。請在接收目標上確認部署狀態。

## 備份 {#backups}

在負責各資料庫的守護程序上檢查[排程與實際備份結果](../omnitron/cli.md#backups)。將外部磁碟區納入復原計畫中。單靠切換發行版本無法還原資料庫內容。

## 多伺服器機群 {#multi-server-fleet}

針對每台主機執行[遠端狀態檢查](../omnitron/cli.md#check-a-running-node)並記錄目前的角色。使用 [Fleet 工作流程](../omnitron/cli.md#fleet-operations) 在已註冊的節點間進行執行時期變更。

## 監控 {#monitoring}

針對已註冊的專案與堆疊，將服務狀態與 `omnitron stack status example test` 的結果進行比對。在應用程式日誌與 journal 中檢查相同的時間區間。對於使用者服務，請執行以下指令。

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## 防火牆 {#firewall}

盤點此主機上實際的接聽程式與允許連線的用戶端。驗證僅有預定的連入端點可從公開網路存取，且管理路由可從控制器正常連線。

## 安全強化檢查清單 {#hardening-checklist}

- 檢查服務識別身分及其對狀態檔案與憑證檔案的權限。
- 避免將機密資訊包含在應用程式封存檔與日誌中。
- 驗證保留的執行時期與先前的發行版本仍然可用。
- 使用部署後使用者可能寫入的資料測試復原作業。

## 何時選擇 Linux 主機 {#when-bare-metal-beats-dockerk8s}

當您的團隊負責管理主機、儲存空間、連入流量與復原作業時，請選擇此模式。若已有排程器負責管理應用程式複本，請對這些工作負載使用該排程器的生命週期與健康狀態控制機制。

## 延伸閱讀 {#see-also}

- [部署檢查清單](./index.md)
- [專案與堆疊操作](../omnitron/projects.md)
- [備份與資料復原](../omnitron/cli.md#backups)
