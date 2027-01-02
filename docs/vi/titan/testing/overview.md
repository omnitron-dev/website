---
sidebar_position: 1
id: "vi/titan/testing/overview"
slug: "/vi/docs/titan/testing/overview"
title: "Kiểm thử"
description: "Kiểm thử đơn vị, tích hợp, đầu cuối — các mô hình có khả năng mở rộng."
locale: "vi"
canonicalId: "titan/testing/overview"
canonicalSha256: "d846fe60936b5a50"
---

# Kiểm thử {#testing}

Titan được thiết kế để kiểm thử ở ba tầng, mỗi tầng có một mục đích riêng biệt:

| Tầng     | Nội dung kiểm thử                                      | Tốc độ                |
| -------- | ------------------------------------------------------ | --------------------- |
| Đơn vị   | Một lớp với các phụ thuộc được giả lập (mock)          | <1 ms / bài kiểm thử  |
| Tích hợp | Nhiều lớp thông qua container, các bản giả lập thực tế | 10 ms / bài kiểm thử  |
| Đầu cuối | Toàn bộ ứng dụng qua một transport thật, backend thật  | 100 ms / bài kiểm thử |

Kim tự tháp kiểm thử: nhiều bài kiểm thử đơn vị, ít kiểm thử tích hợp hơn, và càng ít kiểm thử e2e hơn.

Trang này là điểm khởi đầu. Chi tiết trong:

- [Ghi đè DI](./di-overrides.md) — các mô hình giả lập thông qua
  container.
- [Kiểm thử tích hợp](./integration.md) — khởi động một phần ứng dụng, dùng
  ConfigModule và LoggerModule thật, giả lập mọi thứ còn lại.

## Mô hình kiểm thử đơn vị {#the-unit-test-pattern}

Một `@Service` chỉ là một lớp thông thường. Hãy kiểm thử nó như một lớp thông thường:

```typescript
import { describe, it, expect, vi } from 'vitest';

describe('UsersService', () => {
  it('returns the user when found', async () => {
    const repo   = { findById: vi.fn().mockResolvedValue({ id: 'u_1', email: 'x' }) };
    const logger = { info: vi.fn() };

    const svc = new UsersService(repo as any, logger as any);

    const user = await svc.findById('u_1');
    expect(user).toEqual({ id: 'u_1', email: 'x' });
    expect(repo.findById).toHaveBeenCalledWith('u_1');
  });

  it('throws NOT_FOUND when missing', async () => {
    const repo   = { findById: vi.fn().mockResolvedValue(null) };
    const svc    = new UsersService(repo as any, { info: vi.fn() } as any);

    await expect(svc.findById('missing')).rejects.toMatchObject({
      code: ErrorCode.NOT_FOUND,
    });
  });
});
```

Không container, không ứng dụng, không Netron. Chỉ có lớp đó và các
phụ thuộc của nó.

Đây là cấp độ phù hợp cho các bài kiểm thử **logic nghiệp vụ**. Chúng chạy trong
vài micro giây. Bạn có thể có hàng nghìn bài kiểm thử như vậy.

## Khi nào nên dùng container {#when-to-use-the-container}

Hãy sử dụng container (và một `Application` thật) khi:

- Bạn đang kiểm thử **việc kết nối (wiring)** — mô-đun này có thực sự xuất
  đúng các provider hay không?
- Bạn đang kiểm thử **vòng đời (lifecycle)** — hàm `onInit` của tôi có chạy sau khi
  cơ sở dữ liệu kết nối hay không?
- Bạn đang kiểm thử **các decorator** — `@Cacheable` (từ
  `@omnitron-dev/titan-cache`) có thực sự trả về sớm (short-circuit) khi trúng cache hay không?

Đối với tất cả các trường hợp này, hãy xem [Ghi đè DI](./di-overrides.md) và
[Kiểm thử tích hợp](./integration.md).

## Khi nào nên kiểm thử đầu cuối {#when-to-go-end-to-end}

Kiểm thử đầu cuối khởi động một `Application` thật, gắn một transport thật, và
điều khiển nó bằng một `Netron` thứ hai đóng vai trò làm client. Hãy sử dụng chúng
một cách tiết kiệm — chúng giúp phát hiện các lỗi định dạng truyền tải và lỗi transport mà kiểm thử đơn vị
bỏ sót, nhưng chúng chạy chậm.

(`NetronClient` từ `@omnitron-dev/netron-browser` là client dành cho *trình duyệt*.
Nó hoạt động với cùng máy chủ đó, nhưng một bài kiểm thử trên Node không
cần đến nó và sẽ phải gánh thêm một phụ thuộc thừa.)

Mô hình:

```typescript
import { Application } from '@omnitron-dev/titan';
import { Netron } from '@omnitron-dev/titan/netron';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

let app: Application;
let client: Netron;

beforeAll(async () => {
  app = await Application.create(AppModule, { disableGracefulShutdown: true });

  // Register the transport BEFORE app.start(): starting the application
  // starts Netron, and a second netron.start() throws "Netron already
  // started". There is no `netron` option on Application.create that binds
  // a server for you — the options bag has an index signature, so anything
  // you invent there is accepted and ignored.
  const netron = app.netron!;
  netron.registerTransport('http', () => new HttpTransport());
  netron.registerTransportServer('http', {
    name: 'http',
    options: { host: '127.0.0.1', port: 0 },   // 0 = pick a free port
  });
  await app.start();

  const port = netron.transportServers.get('http')!.port;

  client = new Netron(logger, {});
  client.registerTransport('http', () => new HttpTransport());
  await client.start();
});

afterAll(async () => {
  await client.stop();
  await app.stop();
});

it('end-to-end: create + find', async () => {
  const port  = app.netron!.transportServers.get('http')!.port;
  const peer  = await client.connect(`http://127.0.0.1:${port}`);
  const users = await peer.queryInterface<UsersService>('users@1.0.0');

  const user  = await users.create({ email: 'ada@x.com' });
  const found = await users.findById(user.id);
  expect(found).toEqual(user);
});
```

Hai chi tiết đáng lưu ý trước khi bạn gỡ lỗi chúng:

- **`transportServers.get('http')!.port`** là cổng đã được gắn — với
  `port: 0`, đó là cổng do hệ điều hành chọn. Máy chủ cũng có thuộc tính
  `address`, nhưng nó là một **chuỗi chứa host**, chứ không phải
  phương thức `address()` kiểu `net.Server`; việc gọi nó như hàm sẽ ném ra ngoại lệ.
- **Thứ tự đăng ký mang tính quyết định.** `app.start()` sẽ khởi động
  Netron, vì vậy một transport được đăng ký sau đó sẽ không bao giờ được gắn và
  `netron.start()` sẽ báo lỗi `Netron already started`.

## Tỷ lệ phù hợp {#the-right-ratio}

Một dịch vụ Titan điển hình thường có:

- **80% kiểm thử đơn vị** — nhanh, tập trung, chỉ kiểm tra logic nghiệp vụ.
- **15% kiểm thử tích hợp** — kết nối thành phần, vòng đời, cấu trúc ghép nối
  mô-đun.
- **5% kiểm thử e2e** — các luồng chuẩn (happy path) qua đường truyền mạng.

Nếu bạn thấy mình đang viết quá nhiều bài kiểm thử tích hợp cho một dịch vụ,
thì dịch vụ đó đang đảm nhiệm quá nhiều việc. Hãy tách nhỏ nó ra.

[Kiểm thử tích hợp](./integration.md) khởi động một `Application` thật với hạ tầng giả lập và vận hành các dịch vụ thông qua container.
