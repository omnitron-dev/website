---
sidebar_position: 2
id: "vi/titan/decorators/lifecycle"
slug: "/vi/docs/titan/decorators/lifecycle"
title: "Decorator vòng đời"
description: "PostConstruct, PreDestroy — và khi nào nên ưu tiên sử dụng interface."
locale: "vi"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "0e22b7c69adee179"
---

# Decorator vòng đời {#lifecycle-decorators}

Tác vụ vòng đời có thể được khai báo theo hai cách: triển khai các interface
`OnInit` / `OnStart` / `OnStop` / `OnDestroy`, hoặc gắn decorator
`@PostConstruct` / `@PreDestroy` lên các phương thức.

Framework xử lý cả hai cách giống hệt nhau. Hãy lựa chọn theo mục đích sử dụng.

## `@PostConstruct()` {#postconstruct}

Chạy sau khi container khởi tạo instance, trong giai đoạn `onInit` theo
thứ tự phụ thuộc. Tương đương với việc triển khai `OnInit.onInit()`.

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

Nhiều phương thức `@PostConstruct` trên cùng một class sẽ chạy theo
thứ tự khai báo.

## `@PreDestroy()` {#predestroy}

Chạy trong quá trình tắt ứng dụng, ở giai đoạn `onDestroy`. Tương đương với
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

Nhiều phương thức `@PreDestroy` trên cùng một class sẽ chạy theo
thứ tự khai báo.
(Thứ tự hủy *giữa các instance/module* mới bị đảo ngược — các thành phần
phụ thuộc sẽ bị hủy trước các dependency của chúng — chứ không phải
nhiều phương thức `@PreDestroy` trong cùng một class.)

## Khi nào nên ưu tiên dạng interface {#when-to-prefer-the-interface-form}

Dạng interface (`implements OnInit`) được khuyến nghị cho:

- **Tác vụ vòng đời đơn mục đích** — một phương thức cho mỗi giai đoạn,
  với chữ ký hàm được hệ thống kiểu kiểm tra chặt chẽ.
- **Public API** — class khai báo rõ sự tham gia vào vòng đời ngay trong
  chữ ký kiểu của nó, giúp người đọc dễ dàng nhận biết.
- **Hỗ trợ công cụ** — các IDE và framework có thể phát hiện interface
  và cung cấp gợi ý tự động hoàn thành / sửa lỗi nhanh tốt hơn.

```typescript
import { Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService implements OnInit, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onDestroy() { await this.queue.drain(); }
}
```

## Khi nào nên ưu tiên decorator {#when-to-prefer-decorators}

Dạng decorator hữu ích khi:

- **Có nhiều phương thức vòng đời cùng loại** — bạn muốn thực hiện
  hai việc tại `onInit`, tách riêng để dễ đọc hơn:

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Mẫu thiết kế Mixin** — một class cơ sở muốn có hành vi vòng đời mà
  không bắt buộc các class con phải triển khai một interface.

## Ánh xạ tới các giai đoạn vòng đời {#mapping-to-lifecycle-phases}

| Decorator         | Interface tương đương   | Giai đoạn   |
| ----------------- | ----------------------- | ----------- |
| `@PostConstruct`  | `OnInit.onInit()`       | `onInit`    |
| —                 | `OnStart.onStart()`     | `onStart`   |
| —                 | `OnStop.onStop()`       | `onStop`    |
| `@PreDestroy`     | `OnDestroy.onDestroy()` | `onDestroy` |

Không có decorator tương đương cho `onStart` / `onStop` vì sự phân biệt
giữa `onInit`/`onStart` và `onStop`/`onDestroy` mang ý nghĩa ngữ nghĩa
quan trọng — framework muốn bạn chọn rõ theo từng giai đoạn, và interface
buộc bạn phải đưa ra lựa chọn đó.

Đối với các tác vụ `onStart` / `onStop`, hãy triển khai interface.

## Các anti-pattern cần tránh {#anti-patterns}

- **Trộn lẫn decorator và interface trên cùng một class.** Đối với
  giai đoạn init, hai cách này *không* cộng dồn: nếu một class có bất kỳ
  phương thức `@PostConstruct` nào, container sẽ chạy các phương thức đó và
  **bỏ qua** `onInit()`. Đừng phụ thuộc vào việc cả hai cùng chạy — hãy chọn
  một phong cách cho mỗi class.
- **Đặt decorator vòng đời lên phương thức private.** Chúng vẫn hoạt động —
  nhưng ý định không rõ ràng. Tác vụ vòng đời là một phần trong giao ước
  công khai của class, ngay cả khi phương thức đó là private.
- **Thực hiện tác vụ vòng đời trong các phương thức thông thường.** Gọi
  `await this.warmCache()` từ constructor hoặc từ một `setImmediate` trì
  hoãn sẽ bỏ qua các đảm bảo về thứ tự của framework. Hãy sử dụng hook
  phù hợp.
