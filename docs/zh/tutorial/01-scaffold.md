---
sidebar_position: 2
id: "zh/tutorial/scaffold"
slug: "/zh/docs/tutorial/scaffold"
title: "1. 项目脚手架"
description: "从空目录到可运行的 monorepo，再到“hello world”Titan 应用。"
locale: "zh"
canonicalId: "tutorial/scaffold"
canonicalSha256: "ac3d51696c960279"
---

# 第 1 步 — 搭建脚手架 {#step-1-scaffold}

开始前请先[检查包访问权限](../getting-started/package-registry.md#access)，并在下文创建的工作区配置文件中包含 [registry 映射](../getting-started/package-registry.md#pnpm)。

完成本步后：一个空目录将变成包含一个能输出问候语的 Titan 应用的 pnpm 工作区。

## 创建 monorepo {#create-the-monorepo}

```bash
mkdir my-platform && cd my-platform
git init
echo "node_modules/" > .gitignore
echo "dist/" >> .gitignore
echo ".env" >> .gitignore
```

初始化 pnpm 工作区：

```bash
pnpm init
```

编辑生成的 `package.json`：

```json
{
  "name":    "my-platform",
  "packageManager": "pnpm@12.31.0",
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

创建 `pnpm-workspace.yaml`：

```yaml
packages:
  - 'apps/*'
  - 'packages/*'
registries:
  https://registry.omnitron.dev/:
    scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]
```

创建根目录的 `tsconfig.json`：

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

装饰器相关配置项对 Titan 而言是必需的。

## 创建第一个应用 {#create-the-first-app}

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
    "@omnitron-dev/titan": "0.4.40"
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

## 第一个 Titan 应用 {#the-first-titan-app}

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

安装并运行：

```bash
cd ../..
pnpm install
pnpm dev
```

您应该会看到如下输出：

```
api ready on http://127.0.0.1:3001
```

开发命令会在启动 Node 之前连同元数据一起编译装饰器。请在第二个终端中运行 `pnpm -F api exec tsc6 --watch` 以在修改代码后重新编译；当输出的 JavaScript 发生变化时，Node 会自动重启。

## 验证 {#verify}

在另一个终端中，从工作区根目录执行：

```bash
pnpm add -wD --save-exact @omnitron-dev/netron-browser@0.4.40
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

输出：

```text
Hello, World!
```

服务签名已完整打通：服务端定义的 `hello(name: string): Promise<string>` 可以从任何能够访问 `:3001` 端口的地方调用。

## 原理解析 {#what-just-happened}

启动流程包含四个明确的职责：

| 您的代码行 | 触发的操作 |
| --------- | ----------------- |
| `@Service('greetings@1.0.0')` | 将该类注册为标识为 `greetings@1.0.0` 的 Netron RPC 服务 |
| `@Public()` | 将该方法暴露到网络上（默认允许匿名调用） |
| `@Module({providers: [...]})` | 将该类注册到 DI 容器中 |
| `Application.create` → 注册传输层 → `app.start()` | 创建模块依赖图，随后触发生命周期钩子并开启已注册的监听器 |

该配置提供了以下能力：
- 具有显式服务标识的 RPC
- 带有 JSON 载荷的 HTTP 请求，如[调用记录](../getting-started/quickstart.md#inside-the-call)所示
- ✓ DI 容器
- ✓ 生命周期管理
- ✓ 优雅停机机制

## 提交代码 {#commit}

```bash
git add .
git commit -m "step 1: scaffold pnpm workspace + first Titan app"
```

## 故障排查 {#troubleshooting}

| 现象 | 解决方法 |
| ------- | --- |
| `Cannot use import statement outside a module` | 确保 `apps/api/package.json` 中包含 `"type": "module"` |
| `Decorators are not valid here` | 检查 `tsconfig.json` 中的 `experimentalDecorators` 和 `emitDecoratorMetadata` 配置 |
| `EADDRINUSE :::3001` | 3001 端口被其他进程占用；请在服务端和客户端中改用空闲端口 |
| `@Service` 出现 TypeScript 报错 | 重新运行 `pnpm install`，并确认 `@omnitron-dev/titan` 已正确解析 |
