---
sidebar_position: 2
id: "zh/getting-started/quickstart"
slug: "/zh/docs/getting-started/quickstart"
title: "快速入门"
description: "编译 Titan 服务，绑定 HTTP 传输层，并通过类型安全的客户端进行调用。"
locale: "zh"
canonicalId: "getting-started/quickstart"
canonicalSha256: "500f8e26be71f49e"
---

# 第一个服务 {#your-first-service}

在你的电脑上运行两个 Node 进程。一个监听 `127.0.0.1:3000`，
另一个调用 `signals.read()`，预期输出 `{ status: 'online' }`。

你需要 **Node.js 22+**、npm 以及两个终端。[软件源允许公开读取](./package-registry.md#access)。
本示例无需数据库、Docker 或进程管理器即可运行。

## 调用过程解析 {#inside-the-call}

客户端向 `/netron/invoke` 发送 `POST` 请求。下方两次调用均到达了同一个服务端。
切换版本即可对比来自 SDK 0.4.47 的实录响应。本页面不会向你的本机发送任何请求。

<RequestTrace hydrate="visible" locale="zh" />

使用 `signals@1.0.0` 时，服务端返回 HTTP 200，客户端解析得到
`{ status: 'online' }`。如果改用 `signals@2.0.0`，服务端将返回 HTTP 404。
两次调用中的方法名都是有效的，请求能否到达该方法取决于服务版本。

## 1. 创建项目 {#1-create-the-project}

```bash
mkdir signal-service
cd signal-service
npm init -y
npm pkg set type=module
npm config set registry=https://registry.omnitron.dev/ --location=project
npm install --save-exact @omnitron-dev/titan@0.4.47 @omnitron-dev/netron-browser@0.4.47
npm install -D --save-exact @typescript/typescript6@6.0.2 @types/node@26.6.6
mkdir src
```

请保留 `package-lock.json` 和项目软件源 URL 的对应配置。对于已有工作区，
请查看[作用域路由](./package-registry.md#project)。在项目根目录创建 `tsconfig.json`。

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

该锁定版本的编译器提供 `tsc6`，并会生成 Titan 所需的装饰器元数据。
Node 内置的 TypeScript 类型擦除功能无法编译这些装饰器。

## 2. 声明服务 {#2-declare-the-service}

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

`@Service` 为服务赋予通信标识，`@Public()` 将该方法暴露给 RPC 调用方。
本示例不包含身份认证，也不接收参数，仅用于在本地机器上运行。

## 3. 注册模块与传输层 {#3-register-the-module-and-transport}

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

请在调用 `app.start()` **之前**注册传输层。注册阶段负责保存服务端配置，
启动阶段则会开启监听并暴露服务实例。应用默认会安装优雅停机处理程序。

编译并运行：

```bash
npm exec -- tsc6
node dist/main.js
```

保持该终端持续运行。启动完成后会显示就绪信息。完成后可按 Ctrl+C 停止进程。

## 4. 发起类型安全调用 {#4-make-a-typed-call}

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

在第二个终端中，于同一项目目录下执行：

```bash
npm exec -- tsc6
node dist/client.js
```

预期输出：

```text
{ status: 'online' }
```

客户端仅导入服务**类型**，后端实现保留在服务端。

如需复现 404 错误，仅将客户端中的字符串改为 `signals@2.0.0`，
重新编译并运行客户端即可（服务端应保持运行）。随后恢复原始版本号
并重新运行客户端以验证服务恢复。最后在第一个终端中按 Ctrl+C 停止服务端。

## 故障排查 {#if-it-fails}

| 异常现象 | 排查方法 |
| --- | --- |
| 包访问被拒绝 | 重试前请先[检查软件源 URL 与作用域规则](./package-registry.md#troubleshooting)。 |
| `EADDRINUSE` | 3000 端口已被其他进程占用。请在两个文件中改用空闲端口。 |
| 连接被拒绝 | 请先启动服务端，并确认已输出就绪信息。 |
| 未找到服务 | 确保与 `signals@1.0.0` 完全匹配，并将该类注册为提供者（provider）。 |
| 装饰器编译错误 | 请使用上述配置，并通过 `tsc6` 进行编译。 |
| `Netron is unavailable` | 运行本示例时请保持 Titan 核心模块处于启用状态。 |

## 扩展服务 {#extend-the-service}

在接收不可信输入前请添加[参数校验](../titan/validation/overview.md)，
在暴露受保护方法前请添加[身份认证](../titan/netron/authentication.md)。仅靠类型系统无法确保这两道边界。

接下来可继续阅读[应用生命周期](../titan/application/index.md)、
[传输层参考](../titan/netron/transports.md)或
[React 绑定](../frontend/netron/react.md)。
