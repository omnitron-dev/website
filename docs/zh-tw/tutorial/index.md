---
sidebar_position: 1
id: "zh-tw/tutorial/index"
slug: "/zh-tw/docs/tutorial"
title: "總覽"
description: "6 步驟教學課程 — 從空資料夾到完整部署的應用程式。"
locale: "zh-tw"
canonicalId: "tutorial/index"
canonicalSha256: "e1cc4ea7dd613301"
---

# 教學課程 — 從零開始到正式部署 {#tutorial-from-zero-to-deployed}

接續[首次 HTTP 呼叫](../getting-started/quickstart.md#inside-the-call)的基礎進一步開發。每個步驟都會新增一層架構，並在進入下一步前提供驗證檢查。整個工作區請使用相同的 Omnitron SDK 發行版本，以下範例皆以 0.4.48 版為目標。

完成後你將擁有：
- 具備驗證機制與資料庫的 Titan 後端。
- React + Prism + netron-react 前端介面。
- 涵蓋單元、整合與 E2E 的完整測試。
- 單一主機的 Docker Compose 部署架構。

## 教學步驟 {#the-steps}

| 步驟 | 實作內容 | 預估時間 |
| ---- | -------------- | ---- |
| [1. 專案骨架](./01-scaffold.md) | 空的 Monorepo → 第一個能說 hello 的 Titan 應用程式 | 10 分鐘 |
| [2. 服務層](./02-service.md) | 搭配真實資料庫的強型別 RPC 服務 | 20 分鐘 |
| [3. 驗證機制](./03-auth.md) | JWT 登入、工作階段與角色控管方法 | 25 分鐘 |
| [4. 前端介面](./04-frontend.md) | 呼叫後端服務的 React + Prism + netron-react 介面 | 30 分鐘 |
| [5. 測試](./05-tests.md) | 單元 / 模組 / 整合 / E2E 測試涵蓋 | 25 分鐘 |
| [6. 部署](./06-deploy.md) | 使用 Docker Compose 將技術堆疊部署至伺服器 | 30 分鐘 |

總計：從零開始約需 2.5 小時。

## 慣例說明 {#conventions}

- 每個步驟都從工作區根目錄開始。請為範例所示的檔案建立對應的父目錄，並替換所有標記為 `<like this>` 的預留位置。
- 每個步驟皆接續上一步驟完成後的狀態。
- 最終程式碼將位於 Monorepo 中的 `apps/api/` 與 `apps/web/`。

## 先決條件 {#prerequisites}

- [用於服務與監管程式的 Node.js](../getting-started/installation.md#prerequisites)
- pnpm 12 與[專案套件登錄檔路由設定](../getting-started/package-registry.md#pnpm)
- 用於本機 PostgreSQL 與部署步驟的 Docker
- 用於執行步驟 2 與步驟 3 SQL 檔案的 `psql` 用戶端
- 程式碼編輯器（建議使用 VS Code 以獲得最佳 TypeScript 支援）

## 本教學課程預設你具備的知識 {#what-this-tutorial-assumes-you-know}

- 具備「曾實際上線應用程式」程度的 TypeScript 經驗。
- 具備「useState + useEffect」程度的 React 經驗。
- 基礎 SQL 知識。
- Git 基本操作。

你**不需要**事先具備：

- DI（相依性注入）經驗（我們會在需要時逐步介紹）。
- RPC 框架經驗（Netron 本身就會讓你一目了然）。
- 裝飾器經驗（屬於 TypeScript 層級語法，透過範例即可掌握）。

## 完成本教學後 {#when-youre-done}

你將學會如何：
- 定義 Titan 服務並透過 Netron 對外公開。
- 有效運用 DI 容器。
- 串接驗證機制與 RLS（列層級安全性）。
- 建置具備端對端型別的 React UI。
- 在各個層級撰寫測試。
- 部署至正式環境。

接著可透過[參考文件](../intro.md)深入探索——包含每個模組、每個 API 與各項實戰指南。
