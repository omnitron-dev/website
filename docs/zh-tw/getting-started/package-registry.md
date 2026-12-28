---
sidebar_position: 0
id: "zh-tw/getting-started/package-registry"
slug: "/zh-tw/docs/getting-started/package-registry"
title: "套件登錄庫"
description: "無須權杖即可安裝已發布的套件、檢查套件來源，並排除路由或完整性錯誤。"
locale: "zh-tw"
canonicalId: "getting-started/package-registry"
canonicalSha256: "bdefba4ef8a497cf"
---

# 連線至 Omnitron 登錄庫 {#connect-to-the-omnitron-registry}

**無須登入即可安裝套件。** 請使用 `https://registry.omnitron.dev/` 取得 Omnitron、Xec、Kysera 及其第三方相依套件。僅發布者需要特殊存取權限。

| 需求項目 | 從哪裡開始 |
| --- | --- |
| 驗證第一個套件 | [讀取已發布的版本](#access) |
| 設定應用程式 | [設定專案登錄庫](#project) |
| 在 CI 中建置 | [使用凍結的鎖定檔案](#ci) |
| 發布平台版本 | [發布流程](../community/contributing.md#release-process) |

## 1. 檢查套件存取權限 {#access}

在變更任何專案設定之前，請先檢查[快速入門](./quickstart.md)中所使用的確切 Titan 版本。

```bash
npm view @omnitron-dev/titan@0.4.42 version --registry=https://registry.omnitron.dev/
```

預期輸出為 `0.4.42`。此指令會檢查特定套件的已發布中繼資料。僅檢查登錄庫根路徑或 ping 無法確認該版本是否可用。

## 2. 設定專案登錄庫 {#project}

此登錄庫託管 `@omnitron-dev`、`@xec-sh` 與 `@kysera` 套件，並代理第三方相依套件。請同時設定預設路由與特定範圍（scope）路由，以確保這些下載來源一致。

### npm {#npm}

將以下項目加入專案的 `.npmrc` 檔案中。執行全域安裝時，npm 會忽略專案設定檔，因此安裝全域 CLI 時請加上 `--registry=https://registry.omnitron.dev/` 參數。

```ini
registry=https://registry.omnitron.dev/
@omnitron-dev:registry=https://registry.omnitron.dev/
@xec-sh:registry=https://registry.omnitron.dev/
@kysera:registry=https://registry.omnitron.dev/
```

### pnpm 12 {#pnpm}

將此對應設定合併至工作區根目錄的 `pnpm-workspace.yaml` 中，並保留現有的工作區套件與其他設定。`@` 項目會設定預設登錄庫，其餘項目則明確為三個專屬範圍指定路由。

```yaml
registries:
  https://registry.omnitron.dev/:
    scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]
```

安裝前請先從工作區檢查路由。tarball URL 應以 `https://registry.omnitron.dev/` 開頭。

```bash
pnpm view @omnitron-dev/titan dist.tarball
pnpm view @xec-sh/cli version
pnpm view @kysera/core version
```

## 3. 安裝與驗證 {#verify}

若是新專案，請依照[快速入門](./quickstart.md)進行。若是現有的簽出專案，請使用其指定的套件管理器與鎖定檔案。若使用 `pnpm-lock.yaml`，請執行 `pnpm install --frozen-lockfile`；若使用 `package-lock.json`，請執行 `npm ci`。

原始碼提交、已發布的套件與執行中的背景服務（daemon）可能各自對應不同版本。在診斷升級問題前，請先比對已安裝套件與登錄庫標籤。

```bash
npm ls @omnitron-dev/titan
npm view @omnitron-dev/titan dist-tags.latest
```

針對特定版本，請將其 `dist.integrity` 與鎖定檔案及[已下載封存檔](../omnitron/releases.md#promoting-a-dependency-from-npm)的 SHA-512 進行比對。針對執行中的節點，請[檢查各個角色](../omnitron/cli.md#check-a-running-node)。

## 在 CI 中讀取套件 {#ci}

請將登錄庫路由設定、套件管理器版本鎖定與鎖定檔案一併提交至版本控制，並使用與本機相同的凍結安裝指令進行安裝。切勿將發布憑證留存在建置工作、快取或記錄檔中。

[網站建置](../lumen/this-site.md)會在安裝前先核對套件管理器封存檔與其鎖定檔案。發布則使用獨立的[發布工作流程](../community/contributing.md#release-process)。

## 診斷安裝問題 {#troubleshooting}

| 症狀 | 下一步檢查 |
| --- | --- |
| 安裝時出現 `401` 或 `E401` | 檢查實際生效的 URL，以及使用者設定中是否殘留過時的登錄庫憑證。從乾淨的環境中重新執行[套件檢查](#access)。 |
| `403` | 檢查範圍（scope）與操作類型。公開讀取權限不包含發布權限。 |
| `404` | 使用 `npm view` 檢查確切的套件名稱與版本，確認該版本已發布。 |
| 請求導向舊的登錄庫 | 檢查工作區對應設定、環境變數覆寫，以及鎖定檔案中明確指定的封存檔 URL。變更已鎖定的 URL 前，請先驗證封存檔摘要。 |
| pnpm 回報套件過新 | 匯入的封存檔可能帶有近期的發布時間戳記。請等待發布時間窗（age window）經過，或在驗證 SHA-512 後為該確切版本申請暫時例外。請維持啟用工作區原則。 |
| 完整性不符 | 立即停止。在重試之前，請先比對確切版本、登錄庫回應、鎖定檔案與發布收據。 |

此登錄庫未提供稽核端點（audit endpoint）。[網站建置](../lumen/this-site.md)會另外檢查已鎖定的版本。套件存取與安全性公告檢查可能會各自獨立失敗。
