---
sidebar_position: 2
id: "vi/titan/decorators/lifecycle"
slug: "/vi/docs/titan/decorators/lifecycle"
title: "Decorator vòng đời"
description: "PostConstruct, PreDestroy — và khi nào nên ưu tiên dùng interface."
locale: "vi"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "2d3d86a0072e66b8"
---

# Decorator vòng đời {#lifecycle-decorators}

Tác vụ vòng đời có thể được khai báo theo hai cách: triển khai các interface
`OnInit` / `OnDestroy` (được export từ `@omnitron-dev/titan` và
`@omnitron-dev/titan/application`) và `OnStart` / `OnStop` (được export từ
`@omnitron-dev/titan/application`, không phải entry gốc), hoặc
gắn decorator cho phương thức với `@PostConstruct` / `@PreDestroy`.

Framework xử lý cả hai cách như nhau. Hãy chọn theo mục đích sử dụng.

## `@PostConstruct()` {#postconstruct}

Chạy sau khi container khởi tạo instance, trong giai đoạn `onInit` theo thứ tự
phụ thuộc. Tương đương với việc triển khai
`OnInit.onInit()`.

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

Nhiều phương thức `@PostConstruct` trên cùng một class sẽ chạy theo thứ tự
khai báo.

## `@PreDestroy()` {#predestroy}

Chạy trong quá trình tắt ứng dụng (shutdown), ở giai đoạn `onDestroy`. Tương đương với
việc triển khai `OnDestroy.onDestroy()`.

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

Nhiều phương thức `@PreDestroy` trên cùng một class sẽ chạy theo thứ tự khai báo.
(Thứ tự hủy bị đảo ngược là *giữa các instance/module với nhau* —
các thành phần phụ thuộc bị gỡ bỏ trước các dependency của chúng — chứ không phải giữa nhiều
phương thức `@PreDestroy` trong cùng một class.)

## Khi nào nên ưu tiên dạng interface {#when-to-prefer-the-interface-form}

Dạng interface (`implements OnInit`) được khuyến nghị cho:

- **Tác vụ vòng đời đơn mục đích** — mỗi giai đoạn một phương thức, với
  chữ ký được hệ thống kiểu (type system) kiểm soát chặt chẽ.
- **Public API** — class khai báo việc tham gia vòng đời ngay trong
  type signature của mình, giúp người đọc thấy rõ ràng.
- **Hỗ trợ từ công cụ** — IDE và framework có thể nhận diện
  interface và đưa ra gợi ý hoàn thiện mã / quick fix tốt hơn.

```typescript
import { Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';
import type { OnStart, OnStop } from '@omnitron-dev/titan/application';

@Service('users@1.0.0')
class UsersService implements OnInit, OnStart, OnStop, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onStart()   { /* open listeners or background loops */ }
  async onStop()    { /* stop accepting work */ }
  async onDestroy() { await this.queue.drain(); }
}
```

## Khi nào nên ưu tiên decorator {#when-to-prefer-decorators}

Dạng decorator hữu ích khi:

- **Có nhiều phương thức vòng đời cùng loại** — bạn muốn hai
  việc diễn ra ở `onInit`, được tách riêng để dễ đọc hơn:

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Các mẫu Mixin** — một class cơ sở muốn có hành vi vòng đời
  mà không ép các class con phải triển khai một interface.

## Ánh xạ tới các giai đoạn vòng đời {#mapping-to-lifecycle-phases}

| Decorator         | Interface tương đương   | Giai đoạn   |
| ----------------- | ----------------------- | ----------- |
| `@PostConstruct`  | `OnInit.onInit()`       | `onInit`    |
| —                 | `OnStart.onStart()`     | `onStart`   |
| —                 | `OnStop.onStop()`       | `onStop`    |
| `@PreDestroy`     | `OnDestroy.onDestroy()` | `onDestroy` |

Không có decorator tương đương cho `onStart` / `onStop` vì
sự phân biệt giữa `onInit`/`onStart` và `onStop`/`onDestroy`
có ý nghĩa quan trọng về mặt ngữ nghĩa — framework muốn bạn chọn theo
giai đoạn, và interface bắt buộc phải đưa ra lựa chọn đó.

Đối với tác vụ `onStart` / `onStop`, hãy triển khai interface.

## Anti-pattern {#anti-patterns}

- **Trộn lẫn decorator và interface trên cùng một class.** Với
  giai đoạn init, hai cách này *không* cộng dồn: nếu một class có bất kỳ
  phương thức `@PostConstruct` nào, container sẽ chạy các phương thức đó và **bỏ qua**
  `onInit()`. Đừng trông đợi cả hai cùng chạy — hãy chọn một kiểu cho mỗi class.
- **Gắn decorator vòng đời cho phương thức private.** Cách này vẫn hoạt động — nhưng
  ý định không rõ ràng. Tác vụ vòng đời là một phần hợp đồng công khai (public contract)
  của class, ngay cả khi phương thức là private.
- **Thực hiện tác vụ vòng đời trong các phương thức thông thường.** Gọi `await this.warmCache()` từ constructor hoặc từ một hàm `setImmediate` trì hoãn sẽ bỏ qua các đảm bảo về thứ tự của framework. Hãy dùng hook phù hợp.
