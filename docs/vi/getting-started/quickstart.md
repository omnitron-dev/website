---
sidebar_position: 2
id: "vi/getting-started/quickstart"
slug: "/vi/docs/getting-started/quickstart"
title: "Hướng dẫn nhanh"
description: "Biên dịch một service Titan, gắn kết HTTP transport và gọi nó từ một client có định kiểu."
locale: "vi"
canonicalId: "getting-started/quickstart"
canonicalSha256: "11873d76f9ed55b0"
---

# Service đầu tiên của bạn {#your-first-service}

Chạy hai tiến trình Node trên máy tính của bạn. Một tiến trình lắng nghe trên `127.0.0.1:3000`.
Tiến trình còn lại gọi `signals.read()` và sẽ in ra `{ status: 'online' }`.

Bạn cần **Node.js 22+**, npm và hai cửa sổ terminal. [Registry cho phép đọc công khai](./package-registry.md#access).
Ví dụ này chạy mà không cần cơ sở dữ liệu, Docker hay supervisor.

## Bên trong lời gọi {#inside-the-call}

Client gửi một yêu cầu `POST` tới `/netron/invoke`. Cả hai lời gọi dưới đây đều đến
cùng một server. Chuyển đổi giữa các phiên bản để so sánh các phản hồi được ghi lại từ SDK
0.4.45. Trang này không gửi bất kỳ yêu cầu nào tới máy của bạn.

<RequestTrace hydrate="visible" locale="vi" />

Với `signals@1.0.0`, server trả về HTTP 200 và client nhận được giá trị
`{ status: 'online' }`. Nếu yêu cầu `signals@2.0.0` thay vào đó, server
trả về HTTP 404. Tên phương thức đều hợp lệ trong cả hai lời gọi. Phiên bản service
quyết định liệu yêu cầu có đến được phương thức hay không.

## 1. Tạo dự án {#1-create-the-project}

```bash
mkdir signal-service
cd signal-service
npm init -y
npm pkg set type=module
npm config set registry=https://registry.omnitron.dev/ --location=project
npm install --save-exact @omnitron-dev/titan@0.4.45 @omnitron-dev/netron-browser@0.4.45
npm install -D --save-exact @typescript/typescript6@6.0.2 @types/node@26.6.6
mkdir src
```

Giữ `package-lock.json` và URL registry của dự án đi cùng nhau. Đối với workspace
có sẵn, hãy kiểm tra [định tuyến scope](./package-registry.md#project). Tạo tệp `tsconfig.json` tại thư mục gốc của dự án.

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

Trình biên dịch đã ghim phiên bản cung cấp `tsc6` và phát sinh siêu dữ liệu (metadata) decorator mà Titan sử dụng.
Tính năng loại bỏ kiểu TypeScript tích hợp sẵn của Node không biên dịch các decorator đó.

## 2. Khai báo service {#2-declare-the-service}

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

`@Service` cấp cho service định danh truyền tải (wire identity) của nó. `@Public()` công khai
phương thức cho các bên gọi RPC. Ví dụ này không có xác thực và không nhận
tham số; nó được thiết kế để chạy trên máy cục bộ của bạn.

## 3. Đăng ký module và transport {#3-register-the-module-and-transport}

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

Đăng ký các transport **trước** khi gọi `app.start()`. Việc đăng ký lưu lại cấu hình
server; quá trình khởi động sẽ mở listener và công khai các instance của service.
Ứng dụng tự động cài đặt các trình xử lý tắt an toàn (graceful shutdown) theo mặc định.

Biên dịch và chạy:

```bash
npm exec -- tsc6
node dist/main.js
```

Giữ cửa sổ terminal này tiếp tục chạy. Thông báo sẵn sàng sẽ xuất hiện sau khi quá trình
khởi động hoàn tất. Dừng tiến trình bằng Ctrl+C khi hoàn thành.

## 4. Thực hiện lời gọi có định kiểu {#4-make-a-typed-call}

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

Trong cửa sổ terminal thứ hai, từ cùng thư mục dự án:

```bash
npm exec -- tsc6
node dist/client.js
```

Kết quả mong đợi:

```text
{ status: 'online' }
```

Client chỉ import **kiểu (type)** của service. Phần triển khai backend vẫn nằm trên server.

Để tái hiện lỗi 404, chỉ cần đổi chuỗi ở phía client thành `signals@2.0.0`,
biên dịch lại và chạy client. Server vẫn sẽ hoạt động bình thường. Khôi phục
phiên bản ban đầu và chạy lại client để xác minh khả năng phục hồi. Dừng server
ở terminal đầu tiên bằng Ctrl+C.

## Nếu gặp sự cố {#if-it-fails}

| Triệu chứng | Cách kiểm tra |
| --- | --- |
| Từ chối quyền truy cập package | [Kiểm tra URL registry và các quy tắc scope](./package-registry.md#troubleshooting) trước khi thử lại. |
| `EADDRINUSE` | Một tiến trình khác đang chiếm cổng 3000. Chọn một cổng trống trong cả hai tệp. |
| Kết nối bị từ chối | Khởi động server trước và xác nhận thông báo sẵn sàng của nó. |
| Không tìm thấy service | Khớp chính xác chuỗi `signals@1.0.0` và đăng ký lớp đó dưới dạng provider. |
| Lỗi biên dịch decorator | Sử dụng cấu hình ở trên và biên dịch bằng `tsc6`. |
| `Netron is unavailable` | Giữ các module lõi của Titan được bật cho ví dụ này. |

## Mở rộng service {#extend-the-service}

Thêm bước [xác thực dữ liệu (validation)](../titan/validation/overview.md) trước khi chấp nhận dữ liệu đầu vào
không đáng tin cậy và [xác thực danh tính (authentication)](../titan/netron/authentication.md) trước khi công khai
các phương thức được bảo vệ. Chỉ riêng hệ thống kiểu không thể thực thi cả hai ranh giới này.

Tiếp tục tìm hiểu về [vòng đời ứng dụng](../titan/application/index.md),
[tài liệu tham khảo transport](../titan/netron/transports.md), hoặc
[React bindings](../frontend/netron/react.md).
