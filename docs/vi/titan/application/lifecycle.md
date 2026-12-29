---
sidebar_position: 2
id: "vi/titan/application/lifecycle"
slug: "/vi/docs/titan/application/lifecycle"
title: "Vòng đời"
description: "OnInit, OnStart, OnStop, OnDestroy — khi nào mỗi hook kích hoạt, theo thứ tự nào, và nên đặt gì vào từng hook."
locale: "vi"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "a667f3c504f9638b"
---

# Vòng đời {#lifecycle}

Các provider và module tham gia vào vòng đời ứng dụng thông qua
các hợp đồng hook riêng biệt:

- **Providers (`@Injectable()` / `@Service()`)** — Nexus DI gọi
  `onInit()` / `initialize()` / `@PostConstruct` khi khởi tạo và
  `onDestroy()` / `dispose()` / `@PreDestroy` khi dọn dẹp (nếu một provider
  định nghĩa cả `dispose()` và `onDestroy()`, **chỉ `dispose()` được chạy**).
  Nexus DI **không** gọi `onStart()` hoặc `onStop()` trên các provider.
- **Modules (`@Module` / `IModule`) và `Application`** — Titan gọi
  `onRegister(app)`, `onStart(app)`, và `onStop(app)` trên các class `@Module`
  đã đăng ký, cũng như các callback được đăng ký qua `app.onStart()` và `app.onStop()`.

## Bốn hook vòng đời {#the-four-hooks}

| Interface / Hook | Phương thức | Chủ sở hữu | Kích hoạt khi |
| ---------------- | ----------- | ---------- | ------------- |
| `OnInit` | `onInit()` / `initialize()` | Providers (`@Injectable` / `@Service`) | Sau khi container resolve provider; trước `onStart` của module |
| `IModule` (`OnStart`) | `onStart(app)` | Các class `@Module` & `app.onStart()` | Sau `onInit` của các provider eager; khi ứng dụng bước vào trạng thái đang chạy (`onRegister(app)` chạy sớm hơn trong quá trình đăng ký) |
| `IModule` (`OnStop`) | `onStop(app)` | Các class `@Module` & `app.onStop()` | Khi `app.stop()` chạy; theo thứ tự **ngược lại** của dependency giữa các module |
| `OnDestroy` | `onDestroy()` / `dispose()` | Providers (`@Injectable` / `@Service`) | Giai đoạn hủy DI container cuối cùng; sau `onStop` |

Sơ đồ dưới đây minh họa các giai đoạn hook theo trục
`ApplicationState` công khai (`created → starting → started → stopping →
stopped`, cộng thêm `failed`). `onInit` chạy trong quá trình chuyển tiếp
`starting` (chủ yếu trong giai đoạn khởi tạo eager — xem [Khởi động (Bootstrap)](./bootstrap.md)):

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

Chỉ triển khai những hook bạn cần. Một provider không có hook nào cũng hoàn toàn ổn —
nó vẫn được khởi tạo và sử dụng bình thường; không có mã vòng đời nào chạy cho nó.

## Khi nào dùng hook nào {#when-to-use-which}

- **`onInit` (provider)** — công việc tạo ra trạng thái mà *các consumer dùng constructor* của bạn
  phụ thuộc vào. Làm ấm cache (cache warming), xác thực schema, biên dịch trước
  decoder. Chạy trước khi bất kỳ provider nào phụ thuộc vào bạn có thể
  hoàn tất `onInit` của *chính nó*.
- **`onStart` (`@Module` / `app.onStart`)** — công việc mở các tài nguyên
  bên ngoài hoặc bắt đầu tác vụ nền sau khi việc kết nối DI đã hoàn tất.
  Connection pool cơ sở dữ liệu, Redis client, đăng ký scheduled job,
  file watcher.
- **`onStop` (`@Module` / `app.onStop`)** — đóng những gì `onStart` đã mở.
  Xử lý nốt (drain) các tác vụ đang chạy. Hủy các timer.
- **`onDestroy` / `dispose` (provider)** — dọn dẹp tài nguyên lần cuối trong
  quá trình hủy container. Đẩy sạch (flush) các buffer, đóng các handle. **Không khởi chạy công việc mới tại đây.**

## Chữ ký của các hook {#hook-signatures}

Các provider triển khai `onInit()` / `onDestroy()` (hoặc `@PostConstruct` /
`@PreDestroy`):

```typescript
import { Module, Service } from '@omnitron-dev/titan';
import type { IApplication, OnInit, OnDestroy } from '@omnitron-dev/titan/application';
import type { IModule } from '@omnitron-dev/titan/nexus';

@Service({ name: 'Users', version: '1.0.0' })
export class UsersService implements OnInit, OnDestroy {
  async onInit(): Promise<void> {
    await this.cache.warm();
  }

  async onDestroy(): Promise<void> {
    await this.metricsBuffer.flush();
  }
}

@Module({ providers: [UsersService] })
export class UsersModule implements IModule {
  readonly name = 'UsersModule';

  async onRegister(_app: IApplication): Promise<void> {
    // optional pre-start module registration hook
  }

  async onStart(_app: IApplication): Promise<void> {
    await this.db.connect();
  }

  async onStop(_app: IApplication): Promise<void> {
    await this.db.disconnect();
  }
}
```

Tất cả các phương thức hook đều có thể là `async`. Framework sẽ `await` từng phương thức. Các hook của provider không nhận
tham số nào; các hook `onRegister` / `onStart` / `onStop` của module nhận vào
instance `IApplication`.

## Hook đánh dấu bằng decorator {#decorator-marked-hooks}

Các decorator tương đương với `OnInit` và `OnDestroy` là
`@PostConstruct` và `@PreDestroy`:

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

`@PostConstruct` tương đương với `OnInit.onInit()`; `@PreDestroy`
tương đương với `OnDestroy.onDestroy()` (lưu ý: nếu một provider định nghĩa
`dispose()`, Nexus DI sẽ gọi `dispose()` thay vì `onDestroy()`). Đối với các giai đoạn
start/stop của module, hãy triển khai `onStart(app)` / `onStop(app)` trên class `@Module`
của bạn (hoặc đăng ký `app.onStart()` / `app.onStop()`) — không có decorator
tương đương, và `onStart` / `onStop` trên các provider `@Injectable()` hoặc `@Service()`
không được Nexus DI gọi.

## Đảm bảo về thứ tự phụ thuộc {#dependency-order-guarantees}

Cho cấu trúc phụ thuộc sau:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Thứ tự vòng đời sẽ là:

| Giai đoạn | Thứ tự                                                         |
| --------- | -------------------------------------------------------------- |
| `onInit`  | `A`, sau đó `B` và `D` song song, cuối cùng là `C`             |
| `onStart` | Giống như `onInit`                                             |
| `onStop`  | `C`, sau đó `B` và `D` song song, cuối cùng là `A`             |
| `onDestroy` | Thứ tự ngược lại; điều phối theo giai đoạn — xem [Tắt ứng dụng (Shutdown)](./shutdown.md) |

**Cam kết.** `onInit` của bạn sẽ không được gọi cho đến khi mọi provider
mà constructor của bạn phụ thuộc vào đã hoàn tất `onInit`. `onStop` của bạn sẽ
được gọi trước khi bất kỳ provider nào mà constructor của bạn phụ thuộc vào bị gọi
`onStop`.

## Ngữ nghĩa khi xảy ra lỗi {#failure-semantics}

- **Lỗi trong `onInit` hoặc `onStart`** — quá trình khởi động bị hủy bỏ. Các module
  đã hoàn tất `onStart` trước đó sẽ được rollback thông qua `onStop` của chúng
  theo thứ tự ngược lại, container bị hủy, ứng dụng chuyển sang trạng thái
  `Failed`, và `start()` reject với lỗi gốc ban đầu (lỗi của module
  được bọc kèm tên module và giai đoạn bị lỗi).
- **Lỗi trong `onStop`** — quá trình tắt vẫn tiếp tục. Lỗi được
  ghi log kèm tên của provider gặp lỗi; `onStop` của provider tiếp theo
  vẫn chạy. Một `onStop` thất bại không được phép làm kẹt các tài nguyên do
  các provider khác nắm giữ.
- **Lỗi trong `onDestroy`** — giống như `onStop`. Quá trình tắt theo giai đoạn
  vẫn có một giới hạn thời gian cứng (hard timeout) bất kể lỗi; xem
  [Tắt ứng dụng (Shutdown)](./shutdown.md).

## Hook vòng đời ở cấp độ ứng dụng {#application-level-lifecycle-hooks}

Interface `IApplication` cũng cung cấp các phương thức đăng ký đơn giản
cho các hook ad-hoc (không gắn với một provider cụ thể):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Các hook này hữu ích cho việc thiết lập ở cấp độ ứng dụng mà không thuộc về một
module riêng lẻ nào (ví dụ: gắn kết một SDK bên thứ ba).

## Các anti-pattern cần tránh {#anti-patterns}

- **Vòng lặp sleep trong các lifecycle hook.** Nếu bạn thấy mình đang viết
  `while (!this.ready) await sleep(100)`, bạn đang đảo ngược
  dependency. Hãy để thành phần tạo ra trạng thái sẵn sàng trở thành một dependency
  của provider này; framework sẽ tự sắp xếp tuần tự cho bạn.
- **Đọc trạng thái liên provider trong `onInit`.** Việc đọc trạng thái của một provider khác
  trong `onInit` là hành vi không xác định (undefined behaviour) — provider kia
  có thể chưa hoàn tất `onInit` của riêng nó. Hãy dùng `onStart` cho
  trạng thái liên provider nếu bắt buộc phải làm vậy.
- **Throw lỗi cho các điều kiện có thể thử lại (retry).** Một lỗi được throw ra sẽ làm hủy bỏ
  quá trình khởi động. Nếu cơ sở dữ liệu tạm thời chưa sẵn sàng lúc boot, bạn nên để
  `onStart` thử lại với cơ chế backoff (sử dụng hàm trợ giúp `computeBackoff`
  trong `@omnitron-dev/titan/utils`), thay vì làm sập tiến trình.
- **Điều phối tắt độc lập.** Khi chạy các worker bên ngoài `Application`,
  hãy sử dụng trực tiếp `LifecycleController` từ `@omnitron-dev/titan/lifecycle` — xem
  [Tắt ứng dụng an toàn (Graceful Shutdown)](./shutdown.md#standalone-lifecycle-controller).
- **Quên `onStop`.** Bất cứ thứ gì bạn đã mở trong `onStart` đều phải được
  đóng lại trong `onStop`. Framework không thể tự giải phóng file descriptor,
  socket, hay timer handle thay cho bạn.
