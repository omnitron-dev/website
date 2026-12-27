---
sidebar_position: 1
id: "zh-tw/utilities/index"
slug: "/zh-tw/docs/utilities"
title: "總覽"
description: "選擇適用於 Promise、ID、事件、二進位資料或可搜尋知識庫的公用程式套件。"
locale: "zh-tw"
canonicalId: "utilities/index"
canonicalSha256: "ddee5bebb7502fc8"
---

# 公用程式 {#utilities}

這些套件皆可獨立安裝，並共用相同的 Omnitron 發行版本。請依你的應用程式需求選擇合適的套件。

| 任務 | 套件 | 提供功能 |
| --- | --- | --- |
| 協調非同步作業 | [Common](./common.md) | Promise 輔助函式、受限並行處理（bounded concurrency）、型別謂詞與資料結構 |
| 產生網址安全（URL-safe）識別碼 | [Cuid](./cuid.md) | 抗碰撞的字串 ID |
| 在處理程序內傳遞事件 | [EventEmitter](./eventemitter.md) | 支援平行、循序與歸約（reduction）模式的監聽器 |
| 編碼值以供儲存或傳輸 | [MessagePack](./msgpack.md) | 支援為額外型別註冊擴充功能的二進位序列化工具 |
| 為程式碼庫建立搜尋索引 | [KB](./kb.md) | 原始碼擷取、建立索引與查詢 |

## 使用情境 {#where-theyre-used}

Titan Events 使用 EventEmitter 作為其事件匯流排。Netron 的封包序列化器使用 MessagePack 進行二進位 RPC。Omnitron CLI 則透過 `omnitron kb mcp` 向代理程式提供 KB 搜尋與索引功能。

## 獨立使用 {#standalone-use}

若要在 Node.js 專案中對值進行序列化與反序列化的往返轉換，請安裝編解碼器並匯入其兩個操作函式。

```bash
pnpm add @omnitron-dev/msgpack
```

```typescript
import { encode, decode } from '@omnitron-dev/msgpack';

const bytes = encode({ status: 'ready' });
const record = decode(bytes);
```

套件管理員會安裝編解碼器的執行時期相依套件，其中包含 Common。[套件索引](../reference/packages.md)列出了其他平台套件及其各自的角色。
