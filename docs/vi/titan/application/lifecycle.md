---
sidebar_position: 2
id: "vi/titan/application/lifecycle"
slug: "/vi/docs/titan/application/lifecycle"
title: "Vòng đời"
description: "OnInit, OnStart, OnStop, OnDestroy — khi nào mỗi hook được kích hoạt, theo thứ tự nào, và nên đặt gì vào mỗi hook."
locale: "vi"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "fec13d8a70aa1a8c"
---

# Vòng đời {#lifecycle}

Các provider và module tham gia vào vòng đời ứng dụng thông qua các giao ước hook riêng biệt:

- **Provider (`@Injectable()` / `@Service()`)** — Nexus DI gọi `onInit()` / `initialize()` / `@PostConstruct` khi khởi tạo và `onDestroy()` / `dispose()` / `@PreDestroy` khi dọn dẹp (nếu một provider định nghĩa cả `dispose()` và `onDestroy()`, **chỉ `dispose()` được chạy**). Nexus DI **không** gọi `onStart()` hay `onStop()` trên provider.
- **Module (`@Module` / `IModule`) và `Application`** — Titan gọi `onRegister(app)`, `onStart(app)`, và `onStop(app)` trên các lớp `@Module` đã đăng ký, cũng như các callback được đăng ký thông qua `app.onStart()` và `app.onStop()`.

## Bốn hook {#the-four-hooks}

| Interface / Hook | Phương thức | Đối tượng sở hữu | Thời điểm kích hoạt |
| ---------------- | ----------- | ---------------- | ------------------- |
| `OnInit` | `onInit()` / `initialize()` | Provider (`@Injectable` / `@Service`) | Sau khi container phân giải provider (các singleton khởi tạo sớm chạy trong `Application.create()`); trước `onStart` của module |
| `IModule` (`OnStart`) | `onStart(app)` | Các lớp `@Module` & `app.onStart()` | Tuần tự theo thứ tự phụ thuộc của module trong `app.start()` (`onRegister(app)` chạy sớm hơn trong quá trình đăng ký) |
| `OnDestroy` | `onDestroy()` / `dispose()` | Provider (`@Injectable` / `@Service`) | Trong `app.stop()` **trước** `onStop` / `onDestroy` của module (để provider rút cạn công việc trong khi các pool thuộc sở hữu của module vẫn mở) |
| `IModule` (`OnStop`) | `onStop(app)` | Các lớp `@Module` & `app.onStop()` | Trong `app.stop()` **sau** khi hủy provider (`destroyInstances()`), tuần tự theo thứ tự phụ thuộc **ngược** của module, tiếp theo là dừng Netron và dọn dẹp |

Sơ đồ dưới đây minh họa các giai đoạn hook theo trục `ApplicationState` công khai (`created → starting → started → stopping → stopped`, cùng với `failed`). `onInit` của các eager provider chạy trong `Application.create()` (mọi khởi tạo còn lại sẽ được quét trong `start()`), và trong `stop()`, Titan chạy các hook `app.onStop` → các tác vụ tắt ứng dụng → `onDestroy` / `dispose` của provider → `onStop` / `onDestroy` của module → dừng Netron → dọn dẹp:

```mermaid
stateDiagram-v2
  [*] --> Created: Application.create() (eager onInit)
  Created --> Starting: app.start()
  Starting --> Started: module onStart (dep order) + app.onStart
  Started --> Stopping: app.stop() | signal
  Stopping --> Stopped: app.onStop → provider onDestroy → module onStop (reverse)
  Stopped --> [*]
  Starting --> Failed: hook throws
  Started --> Failed: uncaught
  Failed --> [*]
```

```typescript
import type { OnInit, OnStart, OnStop, OnDestroy } from '@omnitron-dev/titan/application';
```

Chỉ cần triển khai những hook bạn thực sự cần. Một provider không có hook nào vẫn hoàn toàn bình thường — nó sẽ được khởi tạo và sử dụng; không có mã vòng đời nào chạy cho nó.

## Khi nào dùng hook nào {#when-to-use-which}

- **`onInit` (provider)** — công việc tạo ra trạng thái mà *những thành phần sử dụng constructor của bạn* phụ thuộc vào. Làm ấm cache, kiểm tra hợp lệ schema, biên dịch trước bộ giải mã. Chạy trước khi bất kỳ provider nào phụ thuộc vào bạn có thể hoàn thành `onInit` của *chính nó*.
- **`onStart` (`@Module` / `app.onStart`)** — công việc mở tài nguyên bên ngoài hoặc bắt đầu hoạt động nền sau khi quá trình kết nối DI hoàn tất. Connection pool cơ sở dữ liệu, Redis client, đăng ký tác vụ định kỳ, trình theo dõi tệp.
- **`onStop` (`@Module` / `app.onStop`)** — đóng những gì `onStart` đã mở. Rút cạn các công việc đang xử lý. Hủy các bộ định thời.
- **`onDestroy` / `dispose` (provider)** — dọn dẹp tài nguyên cuối cùng trong quá trình hủy container. Đẩy sạch bộ đệm, đóng các handle. **Không bắt đầu công việc mới tại đây.**

## Chữ ký của các hook {#hook-signatures}

Các provider triển khai `onInit()` / `onDestroy()` (hoặc `@PostConstruct` / `@PreDestroy`):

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

Tất cả các phương thức hook đều có thể là `async`. Framework sẽ await từng hook một. Các hook của provider không nhận tham số; các hook `onRegister` / `onStart` / `onStop` của module nhận vào thực thể `IApplication`.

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

`@PostConstruct` tương đương với `OnInit.onInit()`; `@PreDestroy` tương đương với `OnDestroy.onDestroy()` (lưu ý: nếu một provider định nghĩa `dispose()`, Nexus DI sẽ gọi `dispose()` thay vì `onDestroy()`). Đối với các giai đoạn start/stop của module, hãy triển khai `onStart(app)` / `onStop(app)` trên lớp `@Module` của bạn (hoặc đăng ký `app.onStart()` / `app.onStop()`) — không có decorator tương đương, và `onStart` / `onStop` trên các provider `@Injectable()` hoặc `@Service()` sẽ không được Nexus DI gọi.

## Đảm bảo về thứ tự phụ thuộc {#dependency-order-guarantees}

Giả sử:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Thứ tự vòng đời sẽ là:

| Giai đoạn | Thứ tự |
| --------- | ------ |
| `onInit` (provider) | Thứ tự phụ thuộc tô-pô (`A`, sau đó `B` và `D` sau `A`, rồi `C` sau `B`) |
| `onStart` (module) | Thứ tự module tô-pô **tuần tự** (`A`, sau đó `B`, `D`, `C`) |
| `onDestroy` / `dispose` (provider) | Chạy **trước** `onStop` của module để các provider đang rút cạn công việc vẫn có thể sử dụng các pool do module sở hữu |
| `onStop` / `onDestroy` (module) | Thứ tự module tô-pô ngược **tuần tự** (`C`, `D`, `B`, rồi `A`) |

**Đảm bảo.** `onInit` của provider của bạn sẽ không được gọi cho đến khi mọi provider mà constructor của bạn phụ thuộc vào đã hoàn thành `onInit`. Trong quá trình tắt ứng dụng, các DI provider được hủy trước khi các module chạy `onStop` theo thứ tự phụ thuộc ngược, và các hook của module thực thi tuần tự (không bao giờ tranh chấp với các module anh em).

## Ngữ nghĩa khi xảy ra lỗi {#failure-semantics}

- **Lỗi trong `onInit` hoặc `onStart`** — quá trình khởi động bị hủy bỏ. Các module đã hoàn thành `onStart` được khôi phục lại thông qua `onStop` của chúng theo thứ tự ngược lại, container bị hủy, ứng dụng chuyển sang trạng thái `Failed`, và `start()` reject với lỗi gốc (lỗi của module được bọc cùng với tên module và giai đoạn bị lỗi).
- **Lỗi trong `onStop`** — quá trình tắt ứng dụng vẫn tiếp tục. Lỗi được ghi log cùng với tên của provider gặp lỗi; `onStop` của provider tiếp theo vẫn chạy. Một `onStop` bị lỗi không nên làm kẹt các tài nguyên đang được nắm giữ bởi các provider khác.
- **Lỗi trong `onDestroy`** — tương tự như `onStop`. Quá trình tắt ứng dụng theo từng giai đoạn vẫn có thời gian chờ tối đa (hard timeout) bất kể lỗi; xem [Tắt ứng dụng](./shutdown.md).

## Hook vòng đời ở cấp độ ứng dụng {#application-level-lifecycle-hooks}

Interface `IApplication` cũng cung cấp các phương thức đăng ký đơn giản cho các hook tùy biến (không gắn với một provider cụ thể):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Các phương thức này hữu ích cho việc thiết lập ở cấp ứng dụng mà không thuộc về một module đơn lẻ nào (ví dụ: liên kết một SDK bên thứ ba).

## Các mẫu phản thiết kế (Anti-patterns) {#anti-patterns}

- **Vòng lặp ngủ trong hook vòng đời.** Nếu bạn thấy mình đang viết `while (!this.ready) await sleep(100)`, bạn đang đảo ngược sự phụ thuộc. Hãy biến thành phần tạo ra trạng thái sẵn sàng thành một phụ thuộc của provider này; framework sẽ tự sắp xếp thứ tự cho bạn.
- **Trạng thái liên provider trong `onInit`.** Việc đọc trạng thái của một provider khác trong `onInit` là hành vi không xác định — provider kia có thể chưa hoàn thành `onInit` của chính nó. Hãy dùng `onStart` cho trạng thái liên provider nếu bắt buộc phải làm vậy.
- **Ném lỗi đối với các điều kiện có thể thử lại.** Một lỗi được ném ra sẽ hủy bỏ quá trình khởi động. Nếu cơ sở dữ liệu tạm thời chưa sẵn sàng lúc mới khởi chạy, bạn nên để `onStart` thử lại với backoff (dùng hàm trợ giúp `computeBackoff` trong `@omnitron-dev/titan/utils`), thay vì làm sập tiến trình.
- **Điều phối tắt ứng dụng độc lập.** Khi chạy các worker bên ngoài `Application`, hãy sử dụng trực tiếp `LifecycleController` từ `@omnitron-dev/titan/lifecycle` — xem [Tắt ứng dụng an toàn](./shutdown.md#standalone-lifecycle-controller).
- **Quên `onStop`.** Mọi thứ bạn đã mở trong `onStart` đều phải được đóng lại trong `onStop`. Framework không thể giải phóng file descriptor, socket, hoặc timer handle thay cho bạn.
