---
sidebar_position: 2
id: "zh-tw/getting-started/quickstart"
slug: "/zh-tw/docs/getting-started/quickstart"
title: "快速入門"
description: "編譯 Titan 服務、繫結 HTTP 傳輸層，並從具型別的用戶端進行呼叫。"
locale: "zh-tw"
canonicalId: "getting-started/quickstart"
canonicalSha256: "2ddf881942ec0c82"
---

# 您的第一個服務 {#your-first-service}

在您的筆記型電腦上執行兩個 Node 處理程序。其中一個監聽 `127.0.0.1:3000`。
另一個則呼叫 `signals.read()`，預期會印出 `{ status: 'online' }`。

您需要 **Node.js 22+**、npm 以及兩個終端機。[套件庫允許公開讀取](./package-registry.md#access)。
此範例無需資料庫、Docker 或監控程式即可執行。

## 呼叫內部運作 {#inside-the-call}

用戶端會向 `/netron/invoke` 發送 `POST` 請求。下方兩個呼叫皆送達
同一台伺服器。切換版本即可比較來自 SDK 0.4.42 的已記錄回應。
此頁面不會向您的本機發送任何請求。

<RequestTrace hydrate="visible" locale="zh-tw" />

使用 `signals@1.0.0` 時，伺服器會回傳 HTTP 200，且用戶端會解析為
`{ status: 'online' }`。若改為請求 `signals@2.0.0`，伺服器則會
回傳 HTTP 404。兩次呼叫中的方法名稱皆為有效，由服務版本決定請求是否能抵達該方法。

## 1. 建立專案 {#1-create-the-project}

```bash
mkdir signal-service
cd signal-service
npm init -y
npm pkg set type=module
npm config set registry=https://registry.omnitron.dev/ --location=project
npm install --save-exact @omnitron-dev/titan@0.4.42 @omnitron-dev/netron-browser@0.4.42
npm install -D --save-exact @typescript/typescript6@6.0.2 @types/node@26.6.6
mkdir src
```

請將 `package-lock.json` 與專案套件庫 URL 一併保留。針對現有的
工作區，請參閱[範圍路由](./package-registry.md#project)。在專案根目錄建立 `tsconfig.json`。

```json title="tsconfig.json"
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "rootDir": "src",
    "outDir": "dist",
    "strict": true,
    "skipLibCheck": true,
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true,
    "useDefineForClassFields": false
  },
  "include": ["src/**/*.ts"]
}
```

鎖定版本的編譯器提供 `tsc6`，並會產生 Titan 所使用的裝飾器中繼資料。
Node 內建的 TypeScript 語法剝離功能無法編譯這些裝飾器。

## 2. 宣告服務 {#2-declare-the-service}

```typescript title="src/signals.service.ts"
import { Service, Public } from '@omnitron-dev/titan/decorators';

@Service('signals@1.0.0')
export class SignalsService {
  @Public()
  async read(): Promise<{ status: string }> {
    return { status: 'online' };
  }
}
```

`@Service` 賦予服務網路傳輸識別。`@Public()` 則將方法
公開給 RPC 呼叫端。此範例不包含驗證且不接受任何引數，僅供在您的本機執行。

## 3. 註冊模組與傳輸層 {#3-register-the-module-and-transport}

```typescript title="src/main.ts"
import { Application, Module } from '@omnitron-dev/titan';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { SignalsService } from './signals.service.js';

@Module({ providers: [SignalsService] })
class AppModule {}

const app = await Application.create(AppModule);
const netron = app.netron;
if (!netron) throw new Error('Netron is unavailable');

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', {
  name: 'api',
  options: { host: '127.0.0.1', port: 3000 },
});

await app.start();
console.log('Signals service ready at http://127.0.0.1:3000');
```

請在 `app.start()` **之前**註冊傳輸層。註冊階段會儲存伺服器組態；
啟動階段才會開啟監聽器並公開服務執行個體。應用程式預設會安裝優雅關機處理常式。

編譯並執行：

```bash
npm exec -- tsc6
node dist/main.js
```

請保持此終端機繼續執行。啟動完成後會顯示就緒訊息。
完成後可使用 Ctrl+C 停止處理程序。

## 4. 進行具型別呼叫 {#4-make-a-typed-call}

```typescript title="src/client.ts"
import { createClient } from '@omnitron-dev/netron-browser';
import type { SignalsService } from './signals.service.js';

const client = createClient({ url: 'http://127.0.0.1:3000', transport: 'http' });
try {
  await client.connect();
  const signals = client.service<SignalsService>('signals@1.0.0');
  console.log(await signals.read());
} finally {
  await client.disconnect();
}
```

在第二個終端機中，於相同的專案目錄下執行：

```bash
npm exec -- tsc6
node dist/client.js
```

預期輸出：

```text
{ status: 'online' }
```

用戶端僅匯入服務**型別**。後端實作仍保留在伺服器端。

若要重現 404 回應，只需將用戶端字串改為 `signals@2.0.0`，
重新編譯並執行用戶端即可，伺服器應保持運行。將版本還原為原始設定並再次執行
用戶端以驗證恢復正常。最後在第一個終端機中按 Ctrl+C 停止伺服器。

## 疑難排解 {#if-it-fails}

| 徵狀 | 檢查項目 |
| --- | --- |
| 套件存取被拒 | 重試前請先[檢查套件庫 URL 與範圍規則](./package-registry.md#troubleshooting)。 |
| `EADDRINUSE` | 連接埠 3000 已被其他處理程序佔用。請在兩個檔案中改用空閒的連接埠。 |
| 連線被拒 | 請先啟動伺服器，並確認其已顯示就緒訊息。 |
| 找不到服務 | 請確認完全符合 `signals@1.0.0`，並已將該類別註冊為提供者。 |
| 裝飾器編譯錯誤 | 請使用上方組態並以 `tsc6` 進行編譯。 |
| `Netron is unavailable` | 請確認此範例已啟用 Titan 的核心模組。 |

## 擴充服務 {#extend-the-service}

在接受未受信任的輸入之前，請加入[資料驗證](../titan/validation/overview.md)；
在公開受保護的方法之前，請加入[身分驗證](../titan/netron/authentication.md)。
單靠型別本身無法強制執行這兩種安全邊界。

您可以繼續了解[應用程式生命週期](../titan/application/index.md)、
[傳輸層參考文件](../titan/netron/transports.md)或
[React 繫結](../frontend/netron/react.md)。
