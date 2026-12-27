---
sidebar_position: 4
id: "vi/titan/configuration/hot-reload"
slug: "/vi/docs/titan/configuration/hot-reload"
title: "Tải lại cấu hình nóng (Hot Reload)"
description: "Thay đổi cấu hình mà không cần khởi động lại — khi nào nên dùng, cách sử dụng và những điểm cần lưu ý."
locale: "vi"
canonicalId: "titan/configuration/hot-reload"
canonicalSha256: "46185e8ef954d897"
---

# Tải lại cấu hình nóng (Hot Reload) {#configuration-hot-reload}

`ConfigWatcherService` theo dõi các nguồn dạng tệp để phát hiện thay đổi. Khi có thay đổi, nó kích hoạt `ConfigService.reload()`, phương thức này sẽ tải lại **tất cả** các nguồn, tùy chọn xác thực lại theo schema và thông báo cho các subscriber đã đăng ký qua `ConfigService.onChange()`.

Mô hình này được thiết kế đơn giản có chủ đích, và bạn nên hiểu rõ cấu trúc của nó trước khi xây dựng dựa trên nó:

- Cơ chế đăng ký nhận thông báo là callback `onChange(listener)` — **không có** sự kiện `config:changed` nào trên application bus.
- Trình theo dõi sử dụng `fs.watch` của Node; **không có** tùy chọn polling hay debounce.
- Một thay đổi trên tệp sẽ tải lại, xác thực lại **toàn bộ** cấu hình và phát ra **một** sự kiện duy nhất — không có cơ chế so sánh diff theo từng khóa lá (leaf key).

Phần còn lại của trang này sẽ đi sâu vào từng điểm trên, kèm theo tham chiếu mã nguồn tại [`packages/titan/src/modules/config/`](https://github.com/omnitron-dev/omni/tree/v0.4.40/packages/titan/src/modules/config).

## Khi nào hot reload là công cụ phù hợp {#when-hot-reload-is-the-right-tool}

Nó giúp tiết kiệm một chu kỳ khởi động lại. Hữu ích cho:

- **Feature flag.** Bật/tắt một tính năng mà không cần triển khai lại.
- **Ngưỡng giới hạn tần suất (rate limit).** Siết chặt hoặc nới lỏng trong lúc xảy ra sự cố.
- **Mức độ log.** Nâng lên `debug` để điều tra sự cố trên môi trường đang chạy.
- **TTL của cache.** Điều chỉnh mà không cần xóa cache.

Đây là công cụ **không phù hợp** cho:

- **Chuỗi kết nối cơ sở dữ liệu.** Không thể tráo đổi một connection pool đang hoạt động mà không làm rớt các lời gọi đang xử lý dở.
- **Định danh dịch vụ (service identity).** Đổi tên `users@1.0.0` giữa chừng sẽ làm hỏng mọi client đang kết nối.
- **Thay đổi schema.** Framework kỳ vọng schema phải ổn định từ lúc khởi động đến khi tắt.

Đối với các trường hợp "không phù hợp", hãy khởi động lại tiến trình.

## Kích hoạt {#enabling}

Tính năng theo dõi tệp là **opt-in** (tắt theo mặc định). Bật nó bằng `watchForChanges`:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [...],
  watchForChanges: true,
})
```

Bỏ qua tùy chọn này (hoặc đặt là `false`) để tắt tính năng theo dõi. Tại `onInit`, `ConfigService` chỉ gắn trình theo dõi khi cả `watchForChanges` mang giá trị truthy và có sẵn một watcher service; trình xử lý thay đổi của watcher chính là nơi gọi `reload()` (phần kết nối watcher trong `ConfigService.initialize`, và `ConfigService.handleConfigChange`). Chỉ các nguồn `file` mới được theo dõi — `ConfigWatcherService` lọc danh sách nguồn theo điều kiện `type === 'file'` và bỏ qua phần còn lại (`ConfigWatcherService.watch`).

## Đăng ký nhận thông báo thay đổi {#subscribing-to-changes}

Đăng ký một listener bằng `ConfigService.onChange()`. Phương thức này thêm listener vào một `Set` nội bộ và trả về hàm hủy đăng ký để gỡ bỏ nó (`ConfigService.onChange`) — hãy gọi hàm này trong `onDestroy` để tránh rò rỉ bộ nhớ. **Không có** sự kiện `config:changed` nào trên application bus; callback là con đường đăng ký duy nhất.

```typescript
@Service('cache@1.0.0')
class CacheService implements OnInit, OnDestroy {
  private unsubscribe?: () => void;

  constructor(private readonly config: ConfigService) {}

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

Listener sẽ nhận một `IConfigChangeEvent`:

```typescript
interface IConfigChangeEvent {
  path:      string;   // dotted path; '' for a whole-config reload
  oldValue:  any;
  newValue:  any;
  source:    string;   // e.g. 'reload' or 'runtime'
  timestamp: Date;     // a Date, not epoch ms
}
```

## Dữ liệu được phát ra {#what-gets-emitted}

Một thay đổi trên tệp sẽ kích hoạt `reload()` toàn bộ, phát ra **một** sự kiện với `path: ''`, `source: 'reload'`, cùng `oldValue` / `newValue` chứa toàn bộ đối tượng cấu hình cũ / mới — nó **không** so sánh diff và phát sự kiện theo từng khóa lá (trong `ConfigService.reload`). Gọi `config.set(path, value)` bằng mã là đường dẫn phát sự kiện còn lại: nó phát ra một sự kiện nhắm đúng vào `path` đó với `source: 'runtime'`, mang theo giá trị cũ và mới tại đường dẫn đó (`ConfigService.set`).

Vì vậy, bên trong hàm xử lý `onChange`, hãy rẽ nhánh theo `event.source` (hoặc theo `event.path === ''`) và đọc lại các khóa cụ thể mà bạn quan tâm từ `ConfigService`, thay vì kỳ vọng nhận được payload theo từng khóa từ một lần tải lại tệp.

## Xác thực khi tải lại {#validation-on-reload}

`reload()` chỉ xác thực lại khi `validateOnStartup` được bật và có sẵn schema (`validateOnStartup` trong `ConfigService`). Trong trường hợp đó, một lần tải lại không đạt xác thực sẽ bị **từ chối** — `reload()` khôi phục cấu hình trước đó và ném lỗi, nhờ vậy ứng dụng đang chạy vẫn giữ được các giá trị hợp lệ gần nhất (nhánh xác thực trong `ConfigService.reload`). Quá trình tải lại được kích hoạt từ trình xử lý thay đổi của watcher (`handleConfigChange`), vốn `await` `reload()` bên trong một khối `try/catch` và ghi log lỗi thay vì đẩy lỗi ra ngoài (`ConfigService.handleConfigChange`).

Điều này có nghĩa là một lỗi gõ nhầm trong tệp cấu hình sẽ không làm sập ứng dụng đang chạy. Bạn sẽ thấy lỗi trong log, sửa tệp, và thay đổi tiếp theo sẽ được áp dụng.

> Lưu ý: nếu `validateOnStartup` **không** được bật, một lần tải lại sẽ thay thế sang cấu hình mới một cách vô điều kiện. Hãy bật `validateOnStartup` nếu bạn muốn các lần tải lại không hợp lệ bị từ chối.

## Tính nguyên tử (Atomicity) {#atomicity}

`reload()` tải lại và hợp nhất *toàn bộ cấu hình*, chạy xác thực, rồi tráo đổi kết quả một cách nguyên tử (atomic). Không có trạng thái trung gian nào mà một nửa số khóa đã được cập nhật còn nửa kia thì chưa. Một sự kiện `onChange` duy nhất cho toàn bộ cấu hình sẽ được phát ra sau khi tráo đổi xong.

## Cơ chế theo dõi {#watch-mechanism}

Trình theo dõi phân giải đường dẫn của từng nguồn tệp và mở một `fs.watch` của Node trên đó, đồng thời loại bỏ trùng lặp các đường dẫn đã được theo dõi (`ConfigWatcherService.watch`). Nó phản ứng với các sự kiện `fs.watch` có `eventType` là `'change'`, gọi ngược vào `ConfigService` để tải lại. Không có tùy chọn chu kỳ polling hay debounce — sự kiện thay đổi kích hoạt việc tải lại trực tiếp, nên một loạt thao tác ghi liên tiếp nhanh có thể dẫn đến nhiều lần tải lại. `unwatch()` đóng mọi `FSWatcher` và xóa sạch tập hợp đang theo dõi (`ConfigWatcherService.unwatch`); `ConfigService` gọi phương thức này ở cả `onStop` lẫn `onDestroy`. Trên các hệ thống tệp nơi `fs.watch` không đáng tin cậy (chẳng hạn một số mount NFS), hãy ưu tiên triển khai kiểu khởi động lại khi có thay đổi hoặc dùng nguồn `remote` thay thế.

## Lưu ý khi triển khai đa pod {#multi-pod-considerations}

Hot reload chỉ thay đổi cấu hình **trên đúng pod nơi tệp được chỉnh sửa**. Đối với các hệ thống triển khai đa pod:

- Sử dụng công cụ cấu hình đẩy đồng bộ tới tất cả các pod (ví dụ: K8s ConfigMap + khởi động lại pod, hoặc một nguồn từ xa có cơ chế polling).
- Hoặc khởi động lại các pod khi cấu hình thay đổi — đánh đổi lợi ích hot-reload để đạt được tính nhất quán giữa các pod.

Loại nguồn `remote` (thử nghiệm) được xây dựng cho trường hợp đẩy tới tất cả các pod; nó thực hiện polling một máy chủ trung tâm.

## Các anti-pattern cần tránh {#anti-patterns}

- **Coi callback `onChange` như một giao dịch (transactional).** Nếu hàm xử lý của bạn gặp lỗi giữa chừng, trạng thái sẽ bị mất nhất quán. Hãy viết các hàm xử lý có tính idempotent.
- **Khởi động lại pool ở mọi sự kiện tải lại.** Một lần tải lại tệp phát ra sự kiện toàn bộ cấu hình ngay cả khi khóa bạn quan tâm không hề đổi. Hãy so sánh giá trị bạn đọc được với giá trị hiện tại trước khi hành động.
- **Để các singleton có trạng thái thay đổi đọc cấu hình trong hot path.** Hãy đọc một lần tại `onInit` và cập nhật bên trong `onChange`. Đọc lại ở mỗi lần gọi sẽ luôn phải chịu chi phí tra cứu.
- **Quên hủy đăng ký.** `onChange` trả về một hàm hủy (disposer); hãy gọi nó trong `onDestroy`.

→ Quay lại [Tổng quan về cấu hình](./overview.md).
