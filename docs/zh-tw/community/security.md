---
sidebar_position: 2
id: "zh-tw/community/security"
slug: "/zh-tw/docs/community/security"
title: "安全性政策"
description: "如何回報漏洞、支援版本與揭露服務水準協議（SLA）。"
locale: "zh-tw"
canonicalId: "community/security"
canonicalSha256: "7482d9458ba08f34"
---

# 安全性政策 {#security-policy}

## 支援版本 {#supported-versions}

| 版本 | 支援狀態 |
| ------- | :-------: |
| `0.x.x`（目前版本） | ✓ |
| `0.1.0` 之前的開發版本 | ✗ |

穩定版本開始釋出後，支援週期將如下：

- **目前主版本** — 完整的安全性更新與錯誤修正。
- **前一個主版本** — 在下一個主版本釋出後的 12 個月內僅提供安全性修正。

## 回報漏洞 {#reporting-a-vulnerability}

**請勿針對安全性回報開啟公開的 GitHub issue**。

請將回報寄送至電子郵件：**security@omnitron.dev**

請包含以下資訊：

1. 受影響的套件與版本。
2. 漏洞的清楚說明。
3. 重現步驟或概念驗證（PoC）程式碼。
4. 影響評估（資料外洩、遠端程式碼執行 RCE、阻斷服務 DoS 等）。
5. 建議的緩解措施（若已知）。
6. 您的姓名與所屬機構（選填 — 用於致謝名單）。

若涉及敏感資料，請先透過初始電子郵件安排私密管道，並在分享附件前驗證收件者的加密金鑰。

## 後續處理流程 {#what-happens-next}

| 時程 | 我們的處理方式 |
| -------- | ---------- |
| **24 小時** | 確認收到您的回報。 |
| **72 小時** | 初步分流與嚴重性分級。 |
| **7 天** | 確認漏洞 → 開發修補程式；視情況指派 CVE 編號。 |
| **30 天** | 釋出修補程式（若為重大或正遭積極利用的漏洞則會更早）。 |
| **+30 天** | 公開揭露並附上您的致謝（若您願意）。 |

針對極端嚴重的問題（正在遭積極利用、大規模影響），時程將會壓縮 — 我們會與您協調更快的處理通道。

## 嚴重性分級 {#severity-classification}

我們採用 CVSS v3.1 基礎評分：

| 分數 | 嚴重性 | 回應方式 |
| ----- | -------- | -------- |
| 9.0 – 10.0 | **重大（Critical）** | 7 天內修補；協調揭露 |
| 7.0 – 8.9  | **高（High）** | 14 天內修補 |
| 4.0 – 6.9  | **中（Medium）** | 於下一個常規版本中修補（≤ 30 天） |
| 0.1 – 3.9  | **低（Low）** | 於下一個常規版本中修補（≤ 60 天） |

## 漏洞揭露 {#disclosure}

當修補程式釋出時：

1. 我們會在 GitHub 上發布**安全性公告（Security Advisory）**。
2. 版本說明中會標註該修正並附上 CVE 參考編號（若有指派），同時致謝回報者。
3. 使用者將透過以下管道收到通知：
   - 文件網站上的版本發布動態。
   - GitHub Security Advisories。
   - `@omnitron-dev/titan` npm 套件的安全性公告。

## 涵蓋範圍 {#scope}

納入範圍：來自 [omni](https://github.com/omnitron-dev/omni) 儲存庫、發布於 `@omnitron-dev/*` 下的所有 npm 套件。

不納入範圍：

- 位於 omnitron.dev 的文件網站（請回報至 GitHub issues；不具安全性敏感性）。
- 第三方外掛程式 / 社群模組 — 請回報給其維護者。
- 上游相依套件中的問題 — 請先回報給那些專案；我們會協調下游修補。

## 我們優先檢視的重點 {#what-we-look-at-first}

風險最高的領域：

1. **驗證（Auth）** — JWT 驗證、工作階段處理、權杖（token）繫結、重新整理輪替（refresh rotation）。
2. **RPC** — 傳輸格式剖析（MessagePack）、中介軟體（middleware）、路由驗證。
3. **資料庫** — 列層級安全性（RLS）、查詢建構、參數繫結。
4. **程序監控（Process supervision）** — Omnitron 背景服務 RBAC、機密資訊儲存、子程序隔離。
5. **基礎設施佈建** — Docker 容器組態、裸機 SSH 執行。

## 名人堂 {#hall-of-fame}

負責任地揭露漏洞的研究人員（經同意具名列出）：

*目前尚無名單 — 本平台尚屬初期，歡迎成為第一位貢獻者。*

## 安全強化指南 {#hardening-guidance}

各模組的正式環境部署檢查清單：
[安全性檢查清單](../titan/modules/security-checklist.mdx)。

維運端安全強化：
[Omnitron 驗證與 RBAC](../omnitron/auth-rbac.md) 與
[最佳實務](../omnitron/best-practices.md)。

## 過往公告 {#past-advisories}

請參閱[專案安全性公告](https://github.com/omnitron-dev/omni/security/advisories)，以取得已發布的報告與受影響版本。

## 聯絡方式 {#contact}

- **漏洞回報**：security@omnitron.dev（PGP 選填）
- **一般安全性問題**：請於 GitHub Discussions 中討論

感謝您協助維護本平台的安全性。
