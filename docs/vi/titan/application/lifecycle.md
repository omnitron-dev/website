---
sidebar_position: 2
id: "vi/titan/application/lifecycle"
slug: "/vi/docs/titan/application/lifecycle"
title: "Vòng đời"
description: "OnInit, OnStart, OnStop, OnDestroy — khi nào mỗi hook được kích hoạt, theo thứ tự nào và nên đặt gì vào từng hook."
locale: "vi"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "b5ea167e2bb3a0c1"
---

# Vòng đời {#lifecycle}

Mỗi provider trong container đều có tùy chọn tham gia vào vòng đời của ứng dụng. Có bốn interface hook, được kích hoạt theo thứ tự phụ thuộc, với các contract được định kiểu rõ ràng.

## Bốn hook vòng đời {#the-four-hooks}

| Interface | Phương thức | Thời điểm kích hoạt |
| --- | --- | --- |
| `OnInit` | `onInit()` | Sau khi container phân giải provider; trước `onStart` |
| `OnStart` | `onStart()` | Sau khi tất cả `onInit` hoàn tất; ngay khi ứng dụng bước vào trạng thái đang chạy |
| `OnStop` | `onStop()` | Khi `app.stop()` chạy; theo thứ tự phụ thuộc **đảo ngược** |
| `OnDestroy` | `onDestroy()` | Giai đoạn dọn dẹp cuối cùng; sau `onStop` |

Sơ đồ dưới đây thể hiện các giai đoạn hook dựa trên trục `ApplicationState` công khai (`created → starting → started → stopping → stopped`, cùng với `failed`). `onInit` chạy trong quá trình chuyển trạng thái `starting` (chủ yếu trong lúc khởi tạo háo hức (eager init) — xem [Khởi động (Bootstrap)](./bootstrap.md)):

```mermaid
stateDiagram-v2
  [*] --> Created: Application.create()
  Created --> Starting: app.start()
  Starting --> Started: onInit then onStart (dep order)
  Started --> Stopping: app.stop() | signal
  Stopping --> Stopped: onStop (reverse) + onDestroy
  Stopped --> [*]
  Starting --> Failed: hook throws
  Started --> Failed: uncaught
  Failed --> [*]
```

```typescript
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';
```

Bạn chỉ cần triển khai những hook mà mình cần. Một provider không có hook nào cũng hoàn toàn bình thường — nó vẫn được khởi tạo và sử dụng; chỉ là không có mã vòng đời nào chạy cho nó.

## Khi nào dùng hook nào {#when-to-use-which}

- **`onInit`** — công việc tạo ra trạng thái mà *các thành phần sử dụng constructor của bạn* phụ thuộc vào. Làm ấm cache, xác thực schema, biên dịch trước decoder. Chạy trước khi bất kỳ service nào phụ thuộc vào bạn có thể hoàn tất `onInit` của *chính nó*.
- **`onStart`** — công việc mở tài nguyên bên ngoài hoặc bắt đầu tác vụ nền. Connection pool của cơ sở dữ liệu, Redis client, đăng ký tác vụ định kỳ, trình theo dõi tệp (file watcher).
- **`onStop`** — đóng những gì `onStart` đã mở. Xử lý nốt các công việc đang chạy dở (drain in-flight work). Hủy các bộ định thời (timer).
- **`onDestroy`** — dọn dẹp cuối cùng. Xả bộ đệm (flush buffer). Ghi trạng thái cuối cùng xuống đĩa. **Không bắt đầu công việc mới tại đây.**

## Chữ ký của các hook {#hook-signatures}

```typescript
import { Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';

@Service({ name: 'Users', version: '1.0.0' })
export class UsersService
  implements OnInit, OnStart, OnStop, OnDestroy
{
  async onInit(): Promise<void> {
    await this.cache.warm();
  }

  async onStart(): Promise<void> {
    await this.db.connect();
  }

  async onStop(): Promise<void> {
    await this.db.disconnect();
  }

  async onDestroy(): Promise<void> {
    await this.metricsBuffer.flush();
  }
}
```

Cả bốn phương thức đều có thể là `async`. Framework sẽ `await` từng phương thức. Chữ ký là `() => void | Promise<void>`.

## Các hook đánh dấu bằng decorator {#decorator-marked-hooks}

Các decorator tương đương với `OnInit` và `OnDestroy` là `@PostConstruct` và `@PreDestroy`:

```typescript
import { Service, PostConstruct, PreDestroy } from '@omnitron-dev/titan';

@Service({ name: 'Users' })
export class UsersService {
  @PostConstruct()
  async warm() { /* runs once, after construction */ }

  @PreDestroy()
  async drain() { /* runs once, during destruction */ }
}
```

`@PostConstruct` tương đương với `OnInit.onInit()`; `@PreDestroy` tương đương với `OnDestroy.onDestroy()`. Đối với `OnStart` và `OnStop`, hãy triển khai dưới dạng interface — không có decorator tương đương, và điều này là có chủ đích (ranh giới start/stop mang ý nghĩa tách biệt về mặt ngữ nghĩa và việc dùng interface buộc bạn phải lựa chọn rõ ràng).

## Đảm bảo về thứ tự phụ thuộc {#dependency-order-guarantees}

Cho cấu trúc phụ thuộc sau:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Thứ tự vòng đời sẽ là:

| Giai đoạn | Thứ tự |
| --- | --- |
| `onInit` | `A`, sau đó `B` và `D` song song, rồi đến `C` |
| `onStart` | Giống như `onInit` |
| `onStop` | `C`, sau đó `B` và `D` song song, rồi đến `A` |
| `onDestroy` | Thứ tự đảo ngược; phối hợp theo từng pha — xem [Tắt ứng dụng (Shutdown)](./shutdown.md) |

**Đảm bảo.** `onInit` của bạn sẽ không được gọi cho đến khi mọi provider mà constructor của bạn phụ thuộc vào đã hoàn tất `onInit`. `onStop` của bạn sẽ được gọi trước khi bất kỳ provider nào mà constructor của bạn phụ thuộc vào được gọi `onStop`.

## Ngữ nghĩa khi xảy ra lỗi {#failure-semantics}

- **Lỗi trong `onInit` hoặc `onStart`** — quá trình khởi động bị hủy bỏ. Các module đã hoàn tất `onStart` sẽ được hoàn tác (rollback) thông qua `onStop` của chúng theo thứ tự đảo ngược, container bị hủy (dispose), ứng dụng chuyển sang trạng thái `Failed`, và `start()` reject với lỗi gốc ban đầu (lỗi của module được bọc kèm tên module và giai đoạn bị lỗi).
- **Lỗi trong `onStop`** — quá trình tắt ứng dụng vẫn tiếp tục. Lỗi được ghi log kèm tên của provider gặp lỗi; `onStop` của provider tiếp theo vẫn chạy. Một `onStop` thất bại không được làm kẹt các tài nguyên do những provider khác nắm giữ.
- **Lỗi trong `onDestroy`** — tương tự như `onStop`. Dù thế nào đi nữa, quá trình tắt theo pha vẫn có một thời gian chờ tối đa (hard timeout); xem [Tắt ứng dụng (Shutdown)](./shutdown.md).

## Các hook vòng đời ở cấp ứng dụng {#application-level-lifecycle-hooks}

Interface `IApplication` cũng cung cấp các phương thức đăng ký đơn giản cho các hook phát sinh (ad-hoc, không gắn với một provider cụ thể):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Các phương thức này hữu ích cho việc thiết lập ở cấp ứng dụng không thuộc về bất kỳ module đơn lẻ nào (ví dụ: gắn kết một SDK bên thứ ba).

## Các anti-pattern {#anti-patterns}

- **Vòng lặp ngủ (sleep loop) trong các hook vòng đời.** Nếu bạn thấy mình đang viết `while (!this.ready) await sleep(100)`, bạn đang đảo ngược quan hệ phụ thuộc. Hãy khai báo thành phần tạo ra trạng thái sẵn sàng đó làm một dependency của provider này; framework sẽ tự sắp xếp thứ tự cho bạn.
- **Truy cập trạng thái liên provider trong `onInit`.** Việc đọc trạng thái của một provider khác trong `onInit` là hành vi không xác định (undefined behaviour) — provider kia có thể chưa hoàn tất `onInit` của chính nó. Nếu bắt buộc phải đọc trạng thái liên provider, hãy dùng `onStart`.
- **Ném lỗi cho các điều kiện có thể thử lại.** Một lỗi bị ném ra sẽ làm hủy bỏ quá trình khởi động. Nếu cơ sở dữ liệu tạm thời chưa sẵn sàng lúc mới bật, bạn nên để `onStart` thử lại với cơ chế backoff (sử dụng hàm trợ giúp `computeBackoff` trong `utils/backoff`), chứ không làm sập tiến trình.
- **Quên triển khai `onStop`.** Bất cứ thứ gì bạn đã mở trong `onStart` đều phải được đóng trong `onStop`. Framework không thể tự động giải phóng file descriptor, socket hoặc timer handle thay cho bạn.
