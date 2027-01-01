---
sidebar_position: 2
id: "vi/titan/decorators/lifecycle"
slug: "/vi/docs/titan/decorators/lifecycle"
title: "Decorator vòng đời"
description: "PostConstruct, PreDestroy — và khi nào nên ưu tiên dùng interface."
locale: "vi"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "4af71983f1b328a7"
---

# Decorator vòng đời {#lifecycle-decorators}

Các tác vụ vòng đời có thể được khai báo theo hai cách: triển khai các interface `OnInit` / `OnDestroy` (được export từ `@omnitron-dev/titan` và `@omnitron-dev/titan/application`) và `OnStart` / `OnStop` (được export từ `@omnitron-dev/titan/application`, không phải entry gốc), hoặc gắn decorator `@PostConstruct` / `@PreDestroy` cho các phương thức.

Framework xử lý cả hai cách như nhau. Hãy lựa chọn dựa trên mục đích sử dụng.

## `@PostConstruct()` {#postconstruct}

Chạy sau khi container khởi tạo instance, trong pha `onInit` theo thứ tự phụ thuộc. Tương đương với việc triển khai `OnInit.onInit()`.

```typescript
import { Service, PostConstruct } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService {
  @PostConstruct()
  async warm() {
    await this.cache.warm();
  }
}
```

Nhiều phương thức `@PostConstruct` trên cùng một class sẽ chạy theo thứ tự khai báo.

## `@PreDestroy()` {#predestroy}

Chạy trong quá trình tắt ứng dụng (shutdown), ở pha `onDestroy`. Tương đương với việc triển khai `OnDestroy.onDestroy()`.

```typescript
import { Service, PreDestroy } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService {
  @PreDestroy()
  async drain() {
    await this.queue.drain();
  }
}
```

Nhiều phương thức `@PreDestroy` trên cùng một class sẽ chạy theo thứ tự khai báo. (Chỉ có thứ tự hủy *giữa các instance/module với nhau* mới bị đảo ngược — thành phần phụ thuộc được dọn dẹp trước các dependency của nó — chứ không phải thứ tự của nhiều phương thức `@PreDestroy` trong cùng một class.)

## Khi nào nên ưu tiên dạng interface {#when-to-prefer-the-interface-form}

Dạng interface (`implements OnInit`) được khuyến nghị cho:

- **Tác vụ vòng đời đơn mục đích** — một phương thức cho mỗi pha, với signature được hệ thống kiểu (type system) ép buộc tuân thủ.
- **Public API** — class khai báo việc tham gia vòng đời ngay trong type signature của mình, giúp người đọc nhận biết rõ ràng.
- **Hỗ trợ công cụ (Tooling)** — IDE và framework có thể phát hiện interface để cung cấp gợi ý code (autocomplete) và sửa nhanh (quick fix) tốt hơn.

```typescript
import { Module, Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';
import type { IApplication } from '@omnitron-dev/titan/application';
import type { IModule } from '@omnitron-dev/titan/nexus';

// Providers run OnInit / OnDestroy (or @PostConstruct / @PreDestroy):
@Service('users@1.0.0')
class UsersService implements OnInit, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onDestroy() { await this.queue.drain(); }
}

// Modules (and app.onStart / app.onStop) run onStart / onStop:
@Module({ providers: [UsersService] })
class UsersModule implements IModule {
  readonly name = 'UsersModule';
  async onStart(_app: IApplication) { /* open listeners or background loops */ }
  async onStop(_app: IApplication)  { /* stop accepting work */ }
}
```

> **Provider không chạy `onStart` / `onStop`:** Nexus DI chỉ gọi
> `onInit()` / `initialize()` / `@PostConstruct` và `dispose()` / `onDestroy()`
> / `@PreDestroy` trên các provider `@Service` và `@Injectable`. Hãy đặt `onStart` /
> `onStop` trên các class `@Module` (`IModule`) hoặc đăng ký chúng thông qua
> `app.onStart()` / `app.onStop()`.

## Khi nào nên ưu tiên decorator {#when-to-prefer-decorators}

Dạng decorator hữu ích khi:

- **Nhiều phương thức vòng đời cùng loại** — bạn muốn hai tác vụ cùng diễn ra ở `onInit` nhưng tách riêng ra để dễ đọc:

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Mô hình Mixin** — một class cơ sở muốn có hành vi vòng đời mà không ép buộc các class con phải triển khai interface.

## Ánh xạ tới các pha vòng đời {#mapping-to-lifecycle-phases}

| Decorator         | Interface tương đương | Thành phần sở hữu | Pha |
| ----------------- | -------------------- | ----- | ----- |
| `@PostConstruct`  | `OnInit.onInit()`    | Các provider (`@Injectable` / `@Service`) | `onInit` |
| —                 | `IModule.onStart(app)` / `app.onStart()` | Các class `@Module` & `Application` | `onStart` |
| —                 | `IModule.onStop(app)` / `app.onStop()`   | Các class `@Module` & `Application` | `onStop` |
| `@PreDestroy`     | `OnDestroy.onDestroy()` / `dispose()`    | Các provider (`@Injectable` / `@Service`) | `onDestroy` |

Không có decorator tương đương cho `onStart` / `onStop` vì các hook đó thuộc về các class `@Module` (`IModule`) và `Application` (`app.onStart` / `app.onStop`), không thuộc về từng DI provider riêng lẻ. Hãy triển khai `IModule` trên class module hoặc đăng ký các hook `app.onStart()` / `app.onStop()`.

## Các anti-pattern {#anti-patterns}

- **Trộn lẫn decorator và interface trên cùng một class.** Đối với pha khởi tạo, hai cách này *không* cộng dồn: nếu một class có bất kỳ phương thức `@PostConstruct` nào, container sẽ chạy các phương thức đó và **bỏ qua** `onInit()`. Đừng phụ thuộc vào việc cả hai cùng được gọi — hãy chọn một phong cách cho mỗi class.
- **Gắn decorator vòng đời lên phương thức private.** Cách này vẫn hoạt động — nhưng mục đích không rõ ràng. Tác vụ vòng đời là một phần trong giao ước công khai (public contract) của class, ngay cả khi phương thức đó là private.
- **Thực hiện tác vụ vòng đời trong các phương thức thông thường.** Việc gọi `await this.warmCache()` từ constructor hoặc từ một lời gọi trì hoãn `setImmediate` sẽ bỏ qua các đảm bảo về thứ tự thực thi của framework. Hãy sử dụng đúng hook tương ứng.
