---
sidebar_position: 2
id: "vi/tutorial/scaffold"
slug: "/vi/docs/tutorial/scaffold"
title: "1. Khởi tạo khung dự án"
description: "Thư mục trống → monorepo hoàn chỉnh → ứng dụng Titan \"hello world\"."
locale: "vi"
canonicalId: "tutorial/scaffold"
canonicalSha256: "59f37abbccc23efa"
---

# Bước 1 — Khởi tạo khung dự án {#step-1-scaffold}

[Kiểm tra quyền truy cập gói](../getting-started/package-registry.md#access) trước khi bắt đầu. Đưa [cấu hình ánh xạ registry](../getting-started/package-registry.md#pnpm) vào tệp workspace bạn tạo bên dưới.

Kết thúc bước này: một thư mục trống sẽ trở thành một pnpm
workspace với một ứng dụng Titan có thể phản hồi lời chào.

## Tạo monorepo {#create-the-monorepo}

```bash
mkdir my-platform && cd my-platform
git init
echo "node_modules/" > .gitignore
echo "dist/" >> .gitignore
echo ".env" >> .gitignore
```

Khởi tạo pnpm workspace:

```bash
pnpm init
```

Chỉnh sửa tệp `package.json` vừa tạo:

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

(`>=22.18.0` đáp ứng yêu cầu phiên bản Node.js tối thiểu trên Titan `>=22`,
`netron-react` / `@omnitron-dev/testing` `>=22.12.0` và `@omnitron-dev/omnitron`
`>=22.14.0`; xem [Điều kiện cài đặt tiên quyết](../getting-started/installation.md#prerequisites).)

Tạo tệp `pnpm-workspace.yaml`:

```yaml
packages:
  - 'apps/*'
  - 'packages/*'
registries:
  https://registry.omnitron.dev/:
    scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]
```

Tạo tệp `tsconfig.json` ở thư mục gốc:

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

Các cờ cấu hình decorator là bắt buộc đối với Titan.

## Tạo ứng dụng đầu tiên {#create-the-first-app}

```bash
mkdir -p apps/api/src
cd apps/api
```

`apps/api/package.json`:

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
    "@omnitron-dev/titan": "0.4.45"
  },
  "devDependencies": {
    "@types/node": "26.6.6",
    "@typescript/typescript6": "6.0.2"
  }
}
```

`apps/api/tsconfig.json`:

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

## Ứng dụng Titan đầu tiên {#the-first-titan-app}

`apps/api/src/main.ts`:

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

Cài đặt và chạy:

```bash
cd ../..
pnpm install
pnpm dev
```

Bạn sẽ thấy kết quả:

```
api ready on http://127.0.0.1:3001
```

Lệnh phát triển sẽ biên dịch các decorator cùng siêu dữ liệu (metadata) của chúng trước khi
khởi động Node. Ở một terminal thứ hai, chạy `pnpm -F api exec tsc6 --watch`
để biên dịch lại các chỉnh sửa; Node sẽ tự khởi động lại khi mã JavaScript đầu ra thay đổi.

## Kiểm chứng {#verify}

Ở một terminal khác, từ thư mục gốc của workspace:

```bash
pnpm add -wD --save-exact @omnitron-dev/netron-browser@0.4.45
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

Kết quả đầu ra:

```text
Hello, World!
```

Chữ ký dịch vụ (service signature) đã thông suốt: phương thức `hello(name:
string): Promise<string>` trên máy chủ có thể được gọi từ bất kỳ đâu có thể
kết nối tới cổng `:3001`.

## Điều gì vừa diễn ra {#what-just-happened}

Trình tự khởi động bao gồm bốn trách nhiệm rõ ràng:

| Dòng mã của bạn | Điều được kích hoạt |
| --------------- | ------------------- |
| `@Service('greetings@1.0.0')` | Đăng ký lớp này như một dịch vụ Netron RPC được định danh bằng `greetings@1.0.0` |
| `@Public()` | Mở phương thức ra ngoài mạng (mặc định: cho phép truy cập ẩn danh) |
| `@Module({providers: [...]})` | Đăng ký lớp với DI container |
| `Application.create` → đăng ký các transport → `app.start()` | Tạo đồ thị module, sau đó khởi chạy các lifecycle hook và mở listener đã đăng ký |

Cấu hình này cung cấp:
- RPC với định danh dịch vụ rõ ràng
- Các yêu cầu HTTP với payload JSON, tương tự như trong [các lời gọi đã ghi lại](../getting-started/quickstart.md#inside-the-call)
- ✓ DI container
- ✓ Quản lý vòng đời (lifecycle management)
- ✓ Tích hợp tắt ứng dụng an toàn (graceful shutdown)

## Lưu thay đổi (Commit) {#commit}

```bash
git add .
git commit -m "step 1: scaffold pnpm workspace + first Titan app"
```

## Xử lý sự cố {#troubleshooting}

| Triệu chứng | Cách khắc phục |
| ----------- | -------------- |
| `Cannot use import statement outside a module` | Đảm bảo có `"type": "module"` trong `apps/api/package.json` |
| `Decorators are not valid here` | Kiểm tra `experimentalDecorators` + `emitDecoratorMetadata` trong `tsconfig.json` |
| `EADDRINUSE :::3001` | Có một tiến trình khác đang dùng cổng 3001; chọn cổng khác đang trống cho cả máy chủ và client |
| Lỗi TypeScript ở `@Service` | Chạy lại `pnpm install`; đảm bảo `@omnitron-dev/titan` đã được phân giải (resolved) |
