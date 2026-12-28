---
sidebar_position: 2
id: "zh-tw/tutorial/scaffold"
slug: "/zh-tw/docs/tutorial/scaffold"
title: "1. 建立專案骨架"
description: "空資料夾 → 可運作的 Monorepo → 「hello world」Titan 應用程式。"
locale: "zh-tw"
canonicalId: "tutorial/scaffold"
canonicalSha256: "0f91701d8d2287e5"
---

# 步驟 1 — 建立專案骨架 {#step-1-scaffold}

開始前請先[檢查套件存取權限](../getting-started/package-registry.md#access)。並在下方建立的工作區檔案中加入[套件登錄庫對應設定](../getting-started/package-registry.md#pnpm)。

完成本步驟後：一個空資料夾將成為包含一個會說 hello 的 Titan 應用程式的 pnpm 工作區。

## 建立 Monorepo {#create-the-monorepo}

```bash
mkdir my-platform && cd my-platform
git init
echo "node_modules/" > .gitignore
echo "dist/" >> .gitignore
echo ".env" >> .gitignore
```

初始化 pnpm 工作區：

```bash
pnpm init
```

編輯產生的 `package.json`：

```json
{
  "name":    "my-platform",
  "packageManager": "pnpm@12.16.1",
  "private": true,
  "type":    "module",
  "scripts": {
    "dev":      "pnpm -F api dev",
    "build":    "pnpm -r build",
    "test":     "pnpm -r test"
  },
  "engines": { "node": ">=22.18.0" }
}
```

建立 `pnpm-workspace.yaml`：

```yaml
packages:
  - 'apps/*'
  - 'packages/*'
registries:
  https://registry.omnitron.dev/:
    scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]
```

建立根目錄的 `tsconfig.json`：

```json
{
  "compilerOptions": {
    "target":                       "ES2022",
    "module":                       "ESNext",
    "moduleResolution":             "bundler",
    "strict":                       true,
    "esModuleInterop":              true,
    "skipLibCheck":                 true,
    "isolatedModules":              true,
    "experimentalDecorators":       true,
    "emitDecoratorMetadata":        true,
    "useDefineForClassFields":      false,
    "lib":                          ["ES2022"],
    "types":                        ["node"],
    "resolveJsonModule":            true,
    "allowImportingTsExtensions":   false
  }
}
```

Titan 必須啟用裝飾器（decorator）相關旗標。

## 建立第一個應用程式 {#create-the-first-app}

```bash
mkdir -p apps/api/src
cd apps/api
```

`apps/api/package.json`：

```json
{
  "name":    "api",
  "private": true,
  "type":    "module",
  "main":    "dist/main.js",
  "scripts": {
    "dev":   "pnpm build && node --watch dist/main.js",
    "build": "tsc6 -p tsconfig.json",
    "start": "node dist/main.js"
  },
  "dependencies": {
    "@omnitron-dev/titan": "0.4.42"
  },
  "devDependencies": {
    "@types/node": "26.6.6",
    "@typescript/typescript6": "6.0.2"
  }
}
```

`apps/api/tsconfig.json`：

```json
{
  "extends": "../../tsconfig.json",
  "compilerOptions": {
    "outDir":  "./dist",
    "rootDir": "./src"
  },
  "include": ["src/**/*.ts"]
}
```

## 第一個 Titan 應用程式 {#the-first-titan-app}

`apps/api/src/main.ts`：

```typescript
import { Application, Module, Service } from '@omnitron-dev/titan';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { Public } from '@omnitron-dev/titan/decorators';

// 1. A trivial service.
@Service('greetings@1.0.0')
class GreetingsService {
  @Public()
  async hello(name: string): Promise<string> {
    return `Hello, ${name}!`;
  }
}

// 2. Wire it in a module.
@Module({ providers: [GreetingsService] })
class AppModule {}

// 3. Boot.
const app = await Application.create(AppModule);
if (!app.netron) throw new Error('Netron is unavailable');
app.netron.registerTransport('http', () => new HttpTransport());
app.netron.registerTransportServer('http', {
  name: 'api',
  options: { port: 3001, host: '127.0.0.1' },
});
await app.start();
console.log('api ready on http://127.0.0.1:3001');

// Application installs graceful shutdown handlers by default.
```

安裝並執行：

```bash
cd ../..
pnpm install
pnpm dev
```

您應該會看到：

```
api ready on http://127.0.0.1:3001
```

開發指令會在啟動 Node 前先編譯裝飾器及其中繼資料。在第二個終端機中執行 `pnpm -F api exec tsc6 --watch` 以重新編譯修改的程式碼；當產生的 JavaScript 檔案變更時，Node 會自動重新啟動。

## 驗證 {#verify}

在另一個終端機中，從工作區根目錄執行：

```bash
pnpm add -wD --save-exact @omnitron-dev/netron-browser@0.4.42
node --input-type=module <<'JS'
import { createClient } from '@omnitron-dev/netron-browser';
const client = createClient({ url: 'http://127.0.0.1:3001' });
try {
  await client.connect();
  console.log(await client.invoke('greetings@1.0.0', 'hello', ['World']));
} finally {
  await client.disconnect();
}
JS
```

輸出：

```text
Hello, World!
```

服務簽章已完整貫通：伺服器上的 `hello(name: string): Promise<string>` 可從任何能連線至 `:3001` 的位置呼叫。

## 剛剛發生了什麼 {#what-just-happened}

啟動流程包含四項明確職責：

| 您的程式碼 | 觸發的行為 |
| --------- | ----------------- |
| `@Service('greetings@1.0.0')` | 將類別註冊為以 `greetings@1.0.0` 識別的 Netron RPC 服務 |
| `@Public()` | 將此方法公開至網路傳輸層（預設允許匿名呼叫） |
| `@Module({providers: [...]})` | 將類別註冊至 DI 容器 |
| `Application.create` → 註冊傳輸層 → `app.start()` | 建立模組相依圖，接著啟動生命週期勾點並開啟已註冊的監聽器 |

此設定提供以下功能：
- 具備明確服務識別的 RPC
- 使用 JSON 負載的 HTTP 請求，如[記錄的呼叫內容](../getting-started/quickstart.md#inside-the-call)所示
- ✓ DI 容器
- ✓ 生命週期管理
- ✓ 優雅關閉接線

## 提交變更 {#commit}

```bash
git add .
git commit -m "step 1: scaffold pnpm workspace + first Titan app"
```

## 疑難排解 {#troubleshooting}

| 症狀 | 解決方式 |
| ------- | --- |
| `Cannot use import statement outside a module` | 確認 `apps/api/package.json` 中已設定 `"type": "module"` |
| `Decorators are not valid here` | 檢查 `tsconfig.json` 中的 `experimentalDecorators` 與 `emitDecoratorMetadata` 設定 |
| `EADDRINUSE :::3001` | 3001 連接埠已被其他行程佔用；請在伺服器與用戶端改用空閒連接埠 |
| `@Service` 出現 TypeScript 錯誤 | 重新執行 `pnpm install`；確認 `@omnitron-dev/titan` 已正確解析 |
