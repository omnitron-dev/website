---
sidebar_position: 1
id: "vi/titan/testing/overview"
slug: "/vi/docs/titan/testing/overview"
title: "Kiểm thử (Testing)"
description: "Kiểm thử đơn vị, tích hợp, đầu cuối — các mô hình có khả năng mở rộng."
locale: "vi"
canonicalId: "titan/testing/overview"
canonicalSha256: "f0078e4972846d42"
---

# Kiểm thử (Testing) {#testing}

Titan được thiết kế để kiểm thử ở ba tầng, mỗi tầng đảm nhận một mục đích riêng biệt:

| Tầng        | Phạm vi kiểm thử                                        | Tốc độ        |
| ----------- | ------------------------------------------------------- | ------------- |
| Unit        | Một class với các phụ thuộc được mock                   | <1 ms / test  |
| Integration | Nhiều class qua container, dùng các bản giả lập thực tế | 10 ms / test  |
| End-to-end  | Toàn bộ ứng dụng qua transport thật, backend thật       | 100 ms / test |

Kim tự tháp kiểm thử: nhiều unit test, ít integration test hơn, và ít e2e test nhất.

Trang này là điểm khởi đầu. Chi tiết xem tại:

- [Ghi đè DI (DI Overrides)](./di-overrides.md) — các mô hình mock thông qua container.
- [Kiểm thử tích hợp (Integration)](./integration.md) — khởi động một phần ứng dụng, dùng ConfigModule và LoggerModule thật, giả lập mọi thứ còn lại.

## Mô hình unit test {#the-unit-test-pattern}

Một `@Service` chỉ đơn giản là một class. Hãy kiểm thử nó như một class thông thường:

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

Không cần container, không cần application, không cần Netron. Chỉ có class và các phụ thuộc của nó.

Đây là cấp độ phù hợp cho các bài kiểm thử **logic nghiệp vụ**. Chúng chạy trong vài micro-giây. Bạn có thể viết hàng nghìn bài như vậy.

## Khi nào nên dùng container {#when-to-use-the-container}

Hãy dùng container (và một `Application` thực tế) khi:

- Bạn đang kiểm thử **kết nối phụ thuộc (wiring)** — module này có thực sự export đúng các provider hay không?
- Bạn đang kiểm thử **vòng đời (lifecycle)** — `onInit` của tôi có chạy sau khi cơ sở dữ liệu đã kết nối hay không?
- Bạn đang kiểm thử **decorator** — `@Cache` có thực sự ngắt sớm và trả về kết quả khi cache trúng (hit) hay không?

Với tất cả các trường hợp trên, hãy xem [Ghi đè DI (DI Overrides)](./di-overrides.md) và [Kiểm thử tích hợp (Integration)](./integration.md).

## Khi nào nên dùng kiểm thử đầu cuối (end-to-end) {#when-to-go-end-to-end}

Kiểm thử đầu cuối (end-to-end) khởi động một `Application` thật, gắn (bind) một transport thật và điều khiển nó bằng một instance `Netron` thứ hai đóng vai trò client. Hãy dùng chúng một cách tiết chế — chúng bắt được các lỗi về định dạng truyền tải (wire-format) và tầng transport mà unit test bỏ sót, nhưng tốc độ chạy chậm.

(`NetronClient` từ `@omnitron-dev/netron-browser` là client dành cho *trình duyệt*. Nó vẫn hoạt động với cùng server đó, nhưng một bài test chạy trên Node không cần đến nó và sẽ phải thêm một dependency không cần thiết.)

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

Hai chi tiết đáng lưu ý trước khi bạn phải mất công debug chúng:

- **`transportServers.get('http')!.port`** là cổng đã được gắn (bound port) — với `port: 0`, đó là cổng do hệ điều hành tự chọn. Server cũng có thuộc tính `address`, nhưng nó là một **chuỗi chứa tên host**, không phải là phương thức `address()` kiểu `net.Server`; gọi nó như hàm sẽ ném ra ngoại lệ.
- **Thứ tự đăng ký có ý nghĩa quyết định.** `app.start()` sẽ khởi động Netron, do đó bất kỳ transport nào đăng ký sau bước này sẽ không bao giờ được gắn và `netron.start()` sẽ báo lỗi `Netron already started`.

## Tỷ lệ hợp lý {#the-right-ratio}

Một Titan service điển hình thường có:

- **80% unit test** — nhanh, tập trung, chỉ kiểm thử logic nghiệp vụ.
- **15% integration test** — kết nối phụ thuộc, vòng đời, tổ hợp module.
- **5% e2e test** — các luồng chính (happy path) chạy qua kết nối mạng.

Nếu bạn thấy mình phải viết quá nhiều integration test cho một service, điều đó có nghĩa là service đó đang làm quá nhiều việc. Hãy tách nhỏ nó ra.

[Kiểm thử tích hợp](./integration.md) kiểm chứng một ứng dụng đang chạy thông qua một transport thực tế.
