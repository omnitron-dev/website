---
sidebar_position: 2
id: "vi/titan/application/lifecycle"
slug: "/vi/docs/titan/application/lifecycle"
title: "Vòng đời"
description: "OnInit, OnStart, OnStop, OnDestroy — thời điểm mỗi hook được kích hoạt, theo thứ tự nào và nên đặt gì vào từng hook."
locale: "vi"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "c0e808edbfef529f"
---

# Vòng đời {#lifecycle}

Mọi provider trong container đều có thể tham gia vào vòng đời ứng dụng. Có bốn interface hook, được kích hoạt theo thứ tự phụ thuộc với các contract có kiểu rõ ràng.

## Bốn hook {#the-four-hooks}

| Interface     | Phương thức       | Thời điểm kích hoạt                                                           |
| ------------- | ----------------- | ----------------------------------------------------------------------------- |
| `OnInit`      | `onInit()`        | Sau khi container phân giải provider; trước `onStart`                         |
| `OnStart`     | `onStart()`       | Sau khi tất cả `onInit` hoàn tất; khi ứng dụng bước vào trạng thái đang chạy   |
| `OnStop`      | `onStop()`        | Khi `app.stop()` chạy; theo thứ tự phụ thuộc **ngược lại**                    |
| `OnDestroy`   | `onDestroy()`     | Giai đoạn dọn dẹp cuối cùng; sau `onStop`                                     |

Sơ đồ dưới đây minh họa các giai đoạn hook trên trục `ApplicationState` công khai (`created → starting → started → stopping → stopped`, cộng thêm `failed`). `onInit` chạy trong quá trình chuyển tiếp `starting` (chủ yếu trong lúc eager init — xem [Khởi động (Bootstrap)](./bootstrap.md)):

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

Chỉ triển khai những hook bạn cần. Một provider không có hook nào vẫn hoàn toàn bình thường — nó được khởi tạo và sử dụng như thường lệ, không có mã vòng đời nào chạy cho nó.

## Khi nào dùng hook nào {#when-to-use-which}

- **`onInit`** — công việc tạo ra trạng thái mà *các consumer của constructor* phụ thuộc vào. Làm ấm cache, xác thực schema, biên dịch trước decoder. Chạy trước khi bất kỳ service nào phụ thuộc vào bạn có thể hoàn tất `onInit` của *chính nó*.
- **`onStart`** — công việc mở tài nguyên bên ngoài hoặc bắt đầu tác vụ nền. Database connection pool, redis client, đăng ký scheduled job, file watcher.
- **`onStop`** — đóng những gì `onStart` đã mở. Xử lý nốt các tác vụ đang chạy dở (drain in-flight work). Hủy các timer.
- **`onDestroy`** — dọn dẹp lần cuối. Xả buffer. Ghi trạng thái cuối cùng xuống đĩa. **Không bắt đầu công việc mới tại đây.**

## Chữ ký của hook {#hook-signatures}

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

Cả bốn phương thức đều có thể là `async`. Framework sẽ await từng phương thức. Chữ ký của chúng là `() => void | Promise<void>`.

## Hook đánh dấu bằng decorator {#decorator-marked-hooks}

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

`@PostConstruct` tương đương với `OnInit.onInit()`; `@PreDestroy` tương đương với `OnDestroy.onDestroy()`. Đối với `OnStart` và `OnStop`, hãy triển khai dưới dạng interface — không có decorator tương đương, đây là thiết kế có chủ đích (ranh giới start/stop có ngữ nghĩa riêng biệt và việc dùng interface buộc bạn phải lựa chọn rõ ràng).

## Đảm bảo về thứ tự phụ thuộc {#dependency-order-guarantees}

Giả sử:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Thứ tự vòng đời sẽ là:

| Giai đoạn   | Thứ tự                                                                        |
| ----------- | ----------------------------------------------------------------------------- |
| `onInit`    | `A`, sau đó `B` và `D` song song, rồi đến `C`                                 |
| `onStart`   | Giống như `onInit`                                                            |
| `onStop`    | `C`, sau đó `B` và `D` song song, rồi đến `A`                                 |
| `onDestroy` | Thứ tự ngược lại; điều phối theo giai đoạn — xem [Tắt ứng dụng](./shutdown.md) |

**Đảm bảo.** `onInit` của bạn sẽ không được gọi cho đến khi mọi provider mà constructor của bạn phụ thuộc đã hoàn tất `onInit`. `onStop` của bạn sẽ được gọi trước khi bất kỳ provider nào mà constructor của bạn phụ thuộc được gọi `onStop`.

## Ngữ nghĩa khi xảy ra lỗi {#failure-semantics}

- **Lỗi trong `onInit` hoặc `onStart`** — quá trình khởi động bị hủy bỏ. Các module đã hoàn tất `onStart` được rollback thông qua `onStop` của chúng theo thứ tự ngược lại, container bị giải phóng, ứng dụng chuyển sang trạng thái `Failed`, và `start()` reject với lỗi gốc (lỗi của module được bọc kèm tên module và giai đoạn bị lỗi).
- **Lỗi trong `onStop`** — quá trình tắt ứng dụng vẫn tiếp tục. Lỗi được ghi log kèm tên của provider gặp lỗi; `onStop` của provider tiếp theo vẫn chạy. Một `onStop` bị lỗi không nên làm kẹt các tài nguyên đang được nắm giữ bởi những provider khác.
- **Lỗi trong `onDestroy`** — tương tự như `onStop`. Quá trình tắt theo giai đoạn luôn có một hard timeout trong mọi trường hợp; xem [Tắt ứng dụng](./shutdown.md).

## Hook vòng đời cấp ứng dụng {#application-level-lifecycle-hooks}

Interface `IApplication` cũng cung cấp các phương thức đăng ký đơn giản cho các hook ad-hoc (không gắn với một provider cụ thể):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Các hook này hữu ích cho việc thiết lập ở cấp ứng dụng vốn không thuộc về riêng một module nào (ví dụ: gắn kết một SDK bên thứ ba).

## Các anti-pattern cần tránh {#anti-patterns}

- **Vòng lặp sleep trong lifecycle hook.** Nếu bạn thấy mình đang viết `while (!this.ready) await sleep(100)`, bạn đang đảo ngược chiều phụ thuộc. Hãy đưa thành phần tạo ra trạng thái sẵn sàng đó thành một dependency của provider này; framework sẽ tự sắp xếp thứ tự cho bạn.
- **Trạng thái liên provider trong `onInit`.** Việc đọc trạng thái của một provider khác trong `onInit` là hành vi không xác định (undefined behaviour) — provider kia có thể chưa hoàn tất `onInit` của chính nó. Hãy dùng `onStart` cho trạng thái liên provider nếu thực sự cần thiết.
- **Throw lỗi cho các điều kiện có thể thử lại.** Một lỗi được throw ra sẽ hủy bỏ quá trình khởi động. Nếu cơ sở dữ liệu tạm thời chưa sẵn sàng lúc khởi động, bạn nên để `onStart` thử lại kèm backoff (sử dụng hàm hỗ trợ `computeBackoff` trong `@omnitron-dev/titan/utils`), thay vì làm sập tiến trình.
- **Điều phối tắt độc lập.** Khi chạy các worker bên ngoài `Application`, hãy sử dụng trực tiếp `LifecycleController` từ `@omnitron-dev/titan/lifecycle` — xem [Tắt ứng dụng an toàn](./shutdown.md#standalone-lifecycle-controller).
- **Quên `onStop`.** Mọi thứ bạn đã mở trong `onStart` đều phải được đóng trong `onStop`. Framework không thể tự giải phóng file descriptor, socket hoặc timer handle thay cho bạn.
