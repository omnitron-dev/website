---
sidebar_position: 2
id: "vi/titan/application/lifecycle"
slug: "/vi/docs/titan/application/lifecycle"
title: "Vòng đời"
description: "OnInit, OnStart, OnStop, OnDestroy — thời điểm kích hoạt, thứ tự thực thi và những gì nên đặt trong từng hook."
locale: "vi"
canonicalId: "titan/application/lifecycle"
canonicalSha256: "ef98fa978c99b539"
---

# Vòng đời {#lifecycle}

Các provider và module tham gia vào vòng đời ứng dụng thông qua những hợp đồng hook riêng biệt:

- **Provider (`@Injectable()` / `@Service()`)** — Nexus DI gọi `onInit()` / `initialize()` / `@PostConstruct` khi khởi tạo và `onDestroy()` / `dispose()` / `@PreDestroy` khi hủy bỏ (nếu một provider định nghĩa cả `dispose()` lẫn `onDestroy()`, **chỉ `dispose()` được chạy**). Nexus DI **không** gọi `onStart()` hay `onStop()` trên các provider.
- **Module (`@Module` / `IModule`) và `Application`** — Titan gọi `onRegister(app)`, `onStart(app)` và `onStop(app)` trên các class `@Module` đã đăng ký, cũng như các callback được đăng ký thông qua `app.onStart()` và `app.onStop()`.

## Bốn hook vòng đời {#the-four-hooks}

| Interface / Hook | Phương thức | Chủ sở hữu | Thời điểm kích hoạt |
| ---------------- | ----------- | ---------- | ------------------- |
| `OnInit` | `onInit()` / `initialize()` | Provider (`@Injectable` / `@Service`) | Sau khi container phân giải provider (các eager singleton chạy trong `Application.create()`); trước `onStart` của module |
| `IModule` (`OnStart`) | `onStart(app)` | Các class `@Module` & `app.onStart()` | Tuần tự theo thứ tự phụ thuộc module trong `app.start()` (`onRegister(app)` chạy trong `app.start()` ngay trước `onStart(app)` của từng module) |
| `OnDestroy` | `onDestroy()` / `dispose()` | Provider (`@Injectable` / `@Service`) | Trong `app.stop()` **trước** `onStop` / `onDestroy` của module (nhờ vậy các provider có thể rút cạn công việc trong khi các pool do module sở hữu vẫn mở) |
| `IModule` (`OnStop`) | `onStop(app)` | Các class `@Module` & `app.onStop()` | Trong `app.stop()` **sau** bước hủy provider (`destroyInstances()`), tuần tự theo thứ tự phụ thuộc module **đảo ngược**, tiếp theo là dừng Netron và dọn dẹp |

Sơ đồ dưới đây minh họa các giai đoạn hook theo trục `ApplicationState` công khai (`created → starting → started → stopping → stopped`, cùng với `failed`). `onInit` của các eager provider chạy trong `Application.create()` (phần khởi tạo còn lại sẽ được quét trong `start()`), và trong `stop()`, Titan chạy lần lượt: các hook `app.onStop` → tác vụ tắt ứng dụng → `onDestroy` / `dispose` của provider → `onStop` / `onDestroy` của module → dừng Netron → dọn dẹp:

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

Bạn chỉ cần triển khai những hook mình cần. Một provider không có hook nào hoàn toàn bình thường — nó vẫn được khởi tạo và sử dụng; không có mã vòng đời nào chạy cho nó.

## Khi nào dùng hook nào {#when-to-use-which}

- **`onInit` (provider)** — công việc tạo ra trạng thái mà *các thành phần phụ thuộc vào constructor của bạn* cần đến. Làm ấm cache, xác thực schema, biên dịch trước decoder. Chạy trước khi bất kỳ provider nào phụ thuộc vào bạn có thể hoàn tất `onInit` của *chính nó*.
- **`onStart` (`@Module` / `app.onStart`)** — công việc mở tài nguyên bên ngoài hoặc khởi chạy tác vụ nền sau khi việc kết nối DI đã hoàn tất. Pool kết nối cơ sở dữ liệu, Redis client, đăng ký tác vụ định kỳ, bộ theo dõi tệp (file watcher).
- **`onStop` (`@Module` / `app.onStop`)** — đóng lại những gì `onStart` đã mở. Rút cạn các tác vụ đang xử lý dở (in-flight). Hủy các timer.
- **`onDestroy` / `dispose` (provider)** — dọn dẹp tài nguyên cuối cùng trong quá trình hủy container. Xả bộ đệm (flush buffer), đóng handle. **Không khởi chạy tác vụ mới tại đây.**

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

Mọi phương thức hook đều có thể là `async`. Framework sẽ `await` từng hook. Các hook của provider không nhận tham số; các hook `onRegister` / `onStart` / `onStop` của module nhận vào thực thể `IApplication`.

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

`@PostConstruct` tương đương với `OnInit.onInit()`; `@PreDestroy` tương đương với `OnDestroy.onDestroy()` (lưu ý: nếu một provider định nghĩa `dispose()`, Nexus DI sẽ gọi `dispose()` thay vì `onDestroy()`). Đối với các giai đoạn start/stop của module, hãy triển khai `onStart(app)` / `onStop(app)` trên class `@Module` của bạn (hoặc đăng ký `app.onStart()` / `app.onStop()`) — không có decorator tương đương, và `onStart` / `onStop` trên các provider `@Injectable()` hay `@Service()` sẽ không được Nexus DI gọi.

## Đảm bảo thứ tự phụ thuộc {#dependency-order-guarantees}

Cho trước:

```
A   (no deps)
B   depends on A
C   depends on B
D   depends on A
```

Thứ tự vòng đời sẽ là:

| Giai đoạn | Thứ tự |
| --------- | ------ |
| `onInit` (provider) | Thứ tự phụ thuộc topo (`A`, sau đó `B` và `D` sau `A`, rồi `C` sau `B`) |
| `onStart` (module) | Thứ tự module topo **tuần tự** (`A`, rồi `B`, `D`, `C`) |
| `onDestroy` / `dispose` (provider) | Chạy **trước** `onStop` của module để các provider đang rút cạn công việc vẫn dùng được các pool do module sở hữu |
| `onStop` / `onDestroy` (module) | Thứ tự module topo đảo ngược **tuần tự** (`C`, `D`, `B`, rồi `A`) |

**Đảm bảo.** `onInit` của provider của bạn sẽ không được gọi cho đến khi mọi provider mà constructor của bạn phụ thuộc vào đã hoàn thành `onInit`. Trong quá trình tắt ứng dụng, các DI provider được hủy trước khi các module chạy `onStop` theo thứ tự phụ thuộc đảo ngược, và các hook của module thực thi tuần tự (không bao giờ chạy đua với các module anh em).

## Ngữ nghĩa xử lý lỗi {#failure-semantics}

- **Lỗi trong `onInit` hoặc `onStart`** — một eager singleton provider ném lỗi trong `onInit` khi `eagerlyInitialize()` của `Application.create()` đang chạy sẽ khiến `Application.create()` reject ngay lập tức (trong khi mọi hook còn lại được `container.initialize()` quét ở cuối `start()` sẽ bắt và ghi log lỗi mà không hủy bỏ quá trình khởi động). Lỗi trong `onStart` của module hoặc app sẽ hủy bỏ quá trình khởi động: các module đã hoàn tất `onStart` trước đó sẽ được rollback thông qua `onStop` của chúng theo thứ tự đảo ngược, container bị hủy, ứng dụng chuyển sang trạng thái `Failed`, và `start()` reject với lỗi gốc (lỗi từ module được bọc kèm tên module và giai đoạn bị lỗi).
- **Lỗi trong `onStop`** — trong quá trình tắt ứng dụng nhẹ nhàng (mặc định), lỗi `onStop` của module được ghi log và quá trình tắt vẫn tiếp tục để một module lỗi không làm mắc kẹt tài nguyên của các module khác. Gọi `app.stop({ graceful: false })` (không kèm `force: true`) sẽ ném lại các lỗi `onStop` của module.
- **Lỗi trong `onDestroy`** — giống như `onStop` nhẹ nhàng. Dù thế nào, quá trình tắt theo giai đoạn luôn có giới hạn thời gian cứng; xem [Tắt ứng dụng](./shutdown.md).

## Hook vòng đời cấp ứng dụng {#application-level-lifecycle-hooks}

Interface `IApplication` cũng cung cấp các phương thức đăng ký đơn giản cho những hook ad-hoc (không gắn với provider nào):

```typescript
app.onStart(async () => { /* runs during start */ });
app.onStop(async () => { /* runs during stop */ });
app.onError((err) => { /* observe lifecycle errors */ });
```

Các phương thức này hữu ích cho việc thiết lập ở cấp ứng dụng mà không thuộc về một module đơn lẻ nào (ví dụ: gắn kết một SDK bên thứ ba).

## Các anti-pattern cần tránh {#anti-patterns}

- **Vòng lặp sleep trong các hook vòng đời.** Nếu bạn thấy mình đang viết `while (!this.ready) await sleep(100)`, tức là bạn đang đảo ngược quan hệ phụ thuộc. Hãy khai báo thành phần tạo ra trạng thái sẵn sàng làm dependency của provider này; framework sẽ tự sắp xếp thứ tự cho bạn.
- **Trạng thái liên provider trong `onInit`.** Việc đọc trạng thái của một provider khác trong `onInit` là hành vi không xác định (undefined behaviour) — provider kia có thể chưa hoàn tất `onInit` của chính nó. Nếu bắt buộc phải dùng trạng thái liên provider, hãy sử dụng `onStart`.
- **Ném lỗi cho các điều kiện có thể thử lại.** Một lỗi được ném ra sẽ làm hủy bỏ quá trình khởi động. Nếu cơ sở dữ liệu tạm thời chưa sẵn sàng lúc khởi động, bạn nên để `onStart` thử lại kèm backoff (dùng hàm trợ giúp `computeBackoff` trong `@omnitron-dev/titan/utils`), thay vì làm sập tiến trình.
- **Điều phối tắt ứng dụng độc lập.** Khi chạy worker bên ngoài `Application`, hãy dùng trực tiếp `LifecycleController` từ `@omnitron-dev/titan/lifecycle` — xem [Tắt ứng dụng nhẹ nhàng](./shutdown.md#standalone-lifecycle-controller).
- **Quên `onStop`.** Mọi thứ bạn mở trong `onStart` đều phải được đóng trong `onStop`. Framework không thể tự giải phóng file descriptor, socket hay timer handle thay cho bạn.
