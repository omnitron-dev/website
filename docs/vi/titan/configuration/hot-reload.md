---
sidebar_position: 4
id: "vi/titan/configuration/hot-reload"
slug: "/vi/docs/titan/configuration/hot-reload"
title: "Tải lại cấu hình nóng"
description: "Thay đổi cấu hình không cần khởi động lại — khi nào nên dùng, cách hoạt động và các điểm cần lưu ý."
locale: "vi"
canonicalId: "titan/configuration/hot-reload"
canonicalSha256: "c090517617f42a68"
---

# Tải lại cấu hình nóng {#configuration-hot-reload}

`ConfigWatcherService` theo dõi các thay đổi trên nguồn tệp. Khi có
thay đổi, dịch vụ này kích hoạt `ConfigService.reload()`, thao tác này tải lại **toàn bộ**
các nguồn, tùy chọn xác thực lại dựa trên schema và thông báo cho các
subscriber đã đăng ký qua `ConfigService.onChange()`.

Mô hình này được thiết kế đơn giản có chủ đích, và bạn nên nắm rõ cấu trúc của nó trước
khi xây dựng trên đó:

- Cơ chế đăng ký theo dõi là callback `onChange(listener)` — các lần tải lại của `ConfigService`
  sẽ thông báo cho `onChange()` và **không** phát sự kiện `ApplicationEvent.ConfigChanged` lên
  application bus (`ApplicationEvent.ConfigChanged` chỉ được phát bởi
  `app.configure()` / `app.setConfig()`).
- Watcher sử dụng `fs.watch` của Node; **không** có tùy chọn polling hay
  debounce.
- Một thay đổi trên tệp sẽ tải lại và xác thực lại **toàn bộ** cấu hình và
  chỉ phát **một** sự kiện — không thực hiện so sánh diff theo từng khóa lá (leaf key).

Phần còn lại của trang này trình bày chi tiết từng nội dung trên, kèm theo
tham chiếu mã nguồn tại
[`packages/titan/src/modules/config/`](https://github.com/omnitron-dev/omni/tree/v0.4.51/packages/titan/src/modules/config).

## Khi nào hot reload là công cụ phù hợp {#when-hot-reload-is-the-right-tool}

Cơ chế này giúp tiết kiệm một chu kỳ khởi động lại. Hữu ích cho:

- **Feature flag.** Bật/tắt một tính năng mà không cần triển khai lại.
- **Ngưỡng giới hạn tần suất (rate limit).** Siết chặt hoặc nới lỏng khi xảy ra sự cố.
- **Mức độ log.** Nâng lên `debug` để điều tra sự cố đang diễn ra.
- **Cache TTL.** Điều chỉnh mà không làm mất hiệu lực cache hiện tại.

Đây là công cụ **không phù hợp** cho:

- **Chuỗi kết nối cơ sở dữ liệu.** Không thể hoán đổi một connection pool đang hoạt động
  mà không làm gián đoạn các lời gọi đang thực thi.
- **Định danh dịch vụ (service identity).** Đổi tên `users@1.0.0` khi đang chạy sẽ làm hỏng
  mọi client đang kết nối.
- **Thay đổi schema.** Framework kỳ vọng schema phải
  ổn định từ lúc khởi động đến lúc tắt.

Với các trường hợp "không phù hợp", hãy khởi động lại tiến trình.

## Kích hoạt {#enabling}

Việc theo dõi tệp là **tùy chọn (opt-in)**. Bật tính năng này bằng `watchForChanges`:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [...],
  watchForChanges: true,
})
```

Bỏ qua thuộc tính này (hoặc đặt là `false`) để tắt việc theo dõi. Tại `onInit`,
`ConfigService` chỉ gắn watcher khi cả `watchForChanges`
mang giá trị truthy lẫn một dịch vụ watcher đang hiện diện; handler xử lý thay đổi của watcher
chính là nơi gọi `reload()` (phần kết nối watcher trong `ConfigService.onInit`, và
`ConfigService.handleConfigChange`). Chỉ các nguồn `file` được theo dõi — `ConfigWatcherService`
lọc danh sách nguồn theo `type === 'file'` và bỏ qua phần còn lại
(`ConfigWatcherService.watch`).

## Đăng ký nhận thông báo thay đổi {#subscribing-to-changes}

Đăng ký listener bằng `ConfigService.onChange()`. Phương thức này thêm
listener vào một `Set` nội bộ và trả về hàm hủy đăng ký để
gỡ bỏ nó (`ConfigService.onChange`) — hãy gọi hàm này trong `onDestroy` để
tránh rò rỉ bộ nhớ. `ConfigService` không phát sự kiện `ApplicationEvent.ConfigChanged`,
nên `onChange()` là đường dẫn đăng ký cho cả các lần tải lại tệp lẫn các cập nhật từ `config.set()`.

```typescript
import { Inject } from '@omnitron-dev/titan';
import { CONFIG_SERVICE_TOKEN, type ConfigService } from '@omnitron-dev/titan/module/config';

@Service('cache@1.0.0')
class CacheService implements OnInit, OnDestroy {
  private unsubscribe?: () => void;

  // ConfigModule registers ConfigService under CONFIG_SERVICE_TOKEN (not by class token)
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

  async onInit() {
    this.applyTtl(this.config.get<number>('cache.ttlMs'));

    this.unsubscribe = this.config.onChange((event) => {
      // A file reload emits a single whole-config event
      // (event.path === ''); re-read the key you care about.
      this.applyTtl(this.config.get<number>('cache.ttlMs'));
    });
  }

  async onDestroy() {
    this.unsubscribe?.();
  }

  private applyTtl(ms: number) {
    this.cache.setDefaultTtl(ms);
  }
}
```

Listener nhận vào một đối tượng `IConfigChangeEvent`:

```typescript
interface IConfigChangeEvent {
  path:      string;   // dotted path; '' for a whole-config reload
  oldValue:  any;
  newValue:  any;
  source:    string;   // e.g. 'reload' or 'runtime'
  timestamp: Date;     // a Date, not epoch ms
}
```

## Những gì được phát ra {#what-gets-emitted}

Một thay đổi trên tệp kích hoạt `reload()` toàn phần, phát ra **một** sự kiện
với `path: ''`, `source: 'reload'`, còn `oldValue` / `newValue`
chứa toàn bộ đối tượng cấu hình trước / sau — nó **không**
so sánh diff và phát sự kiện theo từng khóa lá (trong `ConfigService.reload`). Lời gọi
`config.set(path, value)` bằng mã nguồn là đường dẫn phát sự kiện còn lại: nó
phát một sự kiện nhắm đích cho `path` đó với `source: 'runtime'`,
mang theo giá trị cũ và mới tại đường dẫn đó (`ConfigService.set`).

Vì vậy bên trong handler `onChange`, hãy rẽ nhánh theo `event.source` (hoặc theo
`event.path === ''`) và đọc lại các khóa cụ thể bạn quan tâm từ
`ConfigService` thay vì phụ thuộc vào payload theo từng khóa từ một lần
tải lại tệp.

## Xác thực khi tải lại {#validation-on-reload}

`reload()` chỉ xác thực lại khi `validateOnStartup` được bật và có một
schema (`validateOnStartup` trong `ConfigService`). Trong trường hợp đó, một lần tải lại
không đạt xác thực sẽ bị **từ chối** — `reload()` khôi phục lại
cấu hình trước đó và ném lỗi, nhờ vậy ứng dụng đang chạy giữ nguyên các giá trị
hợp lệ gần nhất (nhánh xác thực của `ConfigService.reload`). Lần tải lại được
kích hoạt từ handler xử lý thay đổi của watcher (`handleConfigChange`),
hàm này `await` `reload()` bên trong một khối `try/catch` và ghi log lỗi
thay vì lan truyền ngoại lệ (`ConfigService.handleConfigChange`).

Điều này đồng nghĩa với việc một lỗi gõ nhầm trong tệp cấu hình sẽ không làm sập ứng dụng đang chạy.
Bạn thấy lỗi trong log, sửa lại tệp, và lần thay đổi tiếp theo
sẽ được áp dụng.

> Lưu ý: nếu `validateOnStartup` **không** được bật, một lần tải lại sẽ hoán đổi
> cấu hình mới một cách vô điều kiện. Hãy bật `validateOnStartup` nếu bạn
> muốn các lần tải lại không hợp lệ bị từ chối.

## Tính nguyên tử {#atomicity}

`reload()` tải lại và hợp nhất *toàn bộ cấu hình*, chạy bước xác thực,
rồi hoán đổi kết quả vào một cách nguyên tử (atomic). Không có trạng thái trung gian nào
mà một nửa số khóa được cập nhật còn nửa kia thì không. Chỉ một
sự kiện `onChange` cho toàn bộ cấu hình được phát ra sau khi hoán đổi.

## Cơ chế theo dõi {#watch-mechanism}

Watcher phân giải đường dẫn của từng nguồn tệp và mở một `fs.watch` của Node
trên đó, đồng thời loại bỏ trùng lặp các đường dẫn đã được theo dõi
(`ConfigWatcherService.watch`). Nó phản ứng với các sự kiện `fs.watch`
có `eventType` là `'change'`, gọi ngược lại `ConfigService` để
tải lại. Không có tùy chọn khoảng thời gian polling hay debounce — sự kiện thay đổi
kích hoạt tải lại trực tiếp, vì vậy một loạt thao tác ghi liên tiếp có thể dẫn đến
nhiều lần tải lại. `unwatch()` đóng mọi `FSWatcher` và xóa sạch
tập hợp đang theo dõi (`ConfigWatcherService.unwatch`); `ConfigService`
gọi phương thức này trong cả `onStop` và `onDestroy`. Trên các hệ thống tệp mà
`fs.watch` không đáng tin cậy (một số mount NFS), hãy ưu tiên triển khai theo kiểu khởi động lại khi thay đổi
hoặc dùng nguồn `remote` thay thế.

## Cân nhắc cho triển khai đa pod {#multi-pod-considerations}

Hot reload chỉ thay đổi cấu hình **trên pod nơi tệp được
chỉnh sửa**. Đối với triển khai đa pod:

- Sử dụng công cụ cấu hình đẩy thay đổi tới mọi pod (ví dụ K8s ConfigMap +
  khởi động lại pod), hoặc kết hợp nguồn `remote` với lời gọi `config.reload()`
  tường minh theo lịch định kỳ hay kích hoạt qua webhook.
- Hoặc khởi động lại các pod khi cấu hình thay đổi — đánh đổi lợi ích hot-reload
  nhưng đổi lại có tính nhất quán giữa các pod.

Lưu ý rằng loại nguồn `remote` chỉ fetch một lần mỗi lần `load()` / `reload()` (nó
**không** tự động polling, và `ConfigWatcherService` bỏ qua các nguồn không phải
`file`).

## Các phản mẫu (Anti-patterns) {#anti-patterns}

- **Coi callback `onChange` như có tính giao dịch (transactional).** Nếu
  handler của bạn thất bại giữa chừng, trạng thái sẽ không nhất quán. Hãy viết handler
  có tính lũy đẳng (idempotent).
- **Khởi động lại một pool ở mỗi sự kiện tải lại.** Một lần tải lại tệp phát ra
  sự kiện cho toàn bộ cấu hình ngay cả khi khóa bạn quan tâm không thay đổi.
  Hãy so sánh giá trị vừa đọc với giá trị hiện tại trước khi hành động.
- **Singleton có trạng thái thay đổi đọc cấu hình trong hot path.** Hãy đọc một lần tại
  `onInit` và cập nhật bên trong `onChange`. Đọc ở mỗi lần gọi sẽ tốn
  chi phí tra cứu mãi mãi.
- **Quên hủy đăng ký.** `onChange` trả về một hàm dọn dẹp (disposer); hãy gọi
  nó trong `onDestroy`.

→ Quay lại [Tổng quan về cấu hình](./overview.md).
