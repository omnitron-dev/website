---
sidebar_position: 3
id: "vi/titan/application/shutdown"
slug: "/vi/docs/titan/application/shutdown"
title: "Tắt ứng dụng an toàn"
description: "Quy trình tắt theo từng giai đoạn với đảm bảo buộc thoát."
locale: "vi"
canonicalId: "titan/application/shutdown"
canonicalSha256: "822c61fd9223dc66"
---

# Tắt ứng dụng an toàn {#graceful-shutdown}

Các hệ thống production phải tắt một cách sạch sẽ trong ba trường hợp:

1. Trình điều phối (orchestrator) gửi `SIGTERM` (triển khai, thu hẹp quy mô, khởi động lại).
2. Người vận hành nhấn Ctrl-C (`SIGINT`).
3. Trình giám sát tiến trình gửi tín hiệu tải lại (`SIGHUP`).

Titan xử lý cả ba trường hợp thông qua bộ điều phối tắt theo từng giai đoạn,
đảm bảo buộc thoát trong khoảng thời gian `gracefulShutdownTimeout`, bất kể
các tác vụ đang xử lý dở dang.

## Tắt dựa trên hook {#hook-driven-shutdown}

Đối với hầu hết các provider, bạn không cần đăng ký trực tiếp tác vụ tắt —
bạn chỉ cần triển khai `OnStop` và/hoặc `OnDestroy`:

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

Bộ điều phối tắt sẽ chạy `onStop` theo thứ tự phụ thuộc ngược,
sau đó chạy `onDestroy` theo cùng thứ tự đó, rồi thực thi cơ chế
đảm bảo buộc thoát cuối cùng.

## Kích hoạt quá trình tắt {#triggering-shutdown}

| Nguồn                        | Tác động                                                    |
| ---------------------------- | ----------------------------------------------------------- |
| `await app.stop()`           | Gọi theo chương trình; lý do = `ShutdownReason.Manual`      |
| `SIGTERM`                    | Lệnh dừng tiêu chuẩn từ orchestrator; lý do = `SIGTERM`     |
| `SIGINT`                     | Ctrl-C; lý do = `SIGINT`                                    |
| `SIGHUP`                     | Tải lại; lý do = `SIGHUP`                                   |
| Ngoại lệ chưa được bắt       | lý do = `UncaughtException`                                 |
| Rejection chưa được xử lý    | lý do = `UnhandledRejection`                                |

Các lý do (từ enum `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Các tùy chọn của `app.stop()` {#appstop-options}

`IShutdownOptions` có dạng `{ timeout?, force?, graceful?, signal? }`:

```typescript
await app.stop({
  timeout:  10_000,   // override gracefulShutdownTimeout for this call
  force:    false,    // true → swallow hook/task/module errors, push to Stopped
  graceful: true,     // false → a module-stop error aborts (unless force)
});
```

Lời gọi `app.stop()` trực tiếp luôn báo cáo `ShutdownReason.Manual` tới
các handler tác vụ tắt và sự kiện `ShutdownComplete`. Các biến thể lý do
khác (`SIGTERM`, `Maintenance`, …) đến từ luồng tín hiệu hoặc gọi theo
chương trình thông qua điểm vào nội bộ `shutdown(reason)`, chứ không phải
từ trường `reason` trên `stop()`.

## Xử lý nốt tác vụ Netron (Draining) {#draining-netron-work}

Trước khi dọn dẹp provider, cổng tiếp nhận đầu vào (inbound gate) sẽ từ chối các lời gọi mới, thao tác đọc/ghi thuộc tính và các tác vụ Netron với mã `SHUTTING_DOWN`. Các tác vụ đã được tiếp nhận vẫn tiếp tục được tính cho đến khi kết quả hoặc lỗi của chúng được ghi vào tầng truyền tải (transport). Quá trình drain có thời hạn (deadline); nó không thể cam kết hoàn tất một thao tác kéo dài hơn thời gian tắt.

Nếu kết nối bị mất trước, các bên gọi đang chờ sẽ nhận `TransportLostError` kèm ID gói tin thay vì phải đợi hết thời gian chờ yêu cầu (request timeout). Một phản hồi bị mất không cho biết liệu thao tác thay đổi dữ liệu (mutation) đã được commit hay chưa. Netron không tự động phát lại (replay) thao tác đó. Hãy đối soát theo ID thao tác hoặc trạng thái, và chỉ thử lại khi có hợp đồng lũy đẳng (idempotency) do ứng dụng định nghĩa.

Việc dừng Netron cũng hủy các quá trình bắt tay (handshake) chưa hoàn tất và các bộ đếm thời gian kết nối lại. Các luồng (stream) sống lâu và các đăng ký sự kiện (event subscription) thuộc về kết nối ban đầu của chúng và phải được mở lại một cách tường minh; hãy sử dụng journal bền vững hoặc outbox khi thông điệp cần tồn tại vượt qua vòng đời kết nối đó.

## Tác vụ tắt tùy chỉnh {#custom-shutdown-tasks}

Đối với các tác vụ không thuộc về riêng một provider nào, hãy đăng ký
chúng trực tiếp với ứng dụng:

```typescript
import { ShutdownPriority } from '@omnitron-dev/titan';

app.registerShutdownTask({
  id:       'audit.flush',
  name:     'Flush audit log',
  priority: ShutdownPriority.High,
  timeout:  5_000,
  handler:  async () => {
    await auditClient.flush();
  },
});

// Later, if you no longer want this task:
app.unregisterShutdownTask('audit.flush');
```

`ShutdownPriority` là một enum dạng số (giá trị nhỏ hơn = chạy trước):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Hoàn tất và thời hạn {#completion-and-deadlines}

Một handler tắt bị reject được xem là đã kết thúc. Nếu không mang tính chất quan trọng (noncritical), Titan ghi nhận lỗi đó và tiếp tục dọn dẹp. Ngược lại, một handler hết thời hạn (deadline) có thể vẫn đang ghi dữ liệu hoặc sử dụng các phụ thuộc. Kết quả đó là quá trình tắt chưa hoàn tất, ngay cả khi `critical` là false: các tác vụ tiếp theo và các pha giải phóng tài nguyên (disposal) sẽ không bắt đầu, và quá trình tắt bị reject với `LifecycleTimeoutError`. Một controller độc lập sẽ thoát với mã khác 0. Các pha thất bại không phát sự kiện `phase-finish`.

Các tác vụ song song đã được tiếp nhận sẽ được chờ hoàn tất (join) trong phạm vi ngân sách thời gian của pha. Các lỗi nghiêm trọng (critical) giữ nguyên nguyên nhân gốc; nhiều lỗi sẽ được tổng hợp lại. Application sử dụng cùng kết quả từ controller đó, không dùng bộ đếm thời gian thứ hai hay suy luận từ các sự kiện telemetry. Bên gọi nhận cùng một hợp đồng hoàn tất cho dù họ dùng controller độc lập hay các tác vụ tắt của Application.

Thời hạn không thể ngắt ngang mã JavaScript tùy ý hoặc rút lại một thao tác ghi từ xa. Các host nhúng phải coi quá trình tắt chưa hoàn tất là một lỗi và tránh tái sử dụng hoặc giải phóng các tài nguyên mà tác vụ chưa xong có thể vẫn đang truy cập. Chính sách buộc dừng tường minh (explicit force-stop) tách biệt với việc hoàn tất an toàn. Đừng thử lại một hiệu ứng nghiệp vụ đã hết thời gian chờ nếu không có bằng chứng từ bên nhận hoặc hợp đồng lũy đẳng.

## Đảm bảo buộc thoát {#the-hard-exit-guarantee}

Bộ điều phối chạy một bộ đếm thời gian giám sát (watchdog timer) cho toàn bộ quá trình tắt:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Nếu bộ đếm thời gian kích hoạt trước khi quá trình tắt hoàn tất, tiến trình
sẽ thoát với mã khác 0. Một handler hoạt động sai cách không thể giữ
tiến trình sống mãi được.

> **Tại sao điều này quan trọng.** Chỉ một lệnh `await db.disconnect()` bị treo
> do kết nối đóng một nửa (half-closed) có thể làm deadlock toàn bộ tiến trình.
> Trên production, điều này khiến vòng lặp khởi động lại của orchestrator bị
> đình trệ; quá trình triển khai bị treo; nhân sự trực sự cố (on-call) bị báo động.
> Buộc thoát tốt hơn hẳn: việc thoát cưỡng bức có thể phục hồi được, còn việc
> treo vô thời hạn thì không.

## Tắt tự động gắn kết tín hiệu {#disabling-auto-binding}

Nếu bạn nhúng Titan vào bên trong một tiến trình Node.js lớn hơn (bộ chạy kiểm thử,
một framework khác, một Electron renderer), hãy đặt
`disableGracefulShutdown: true`. Titan sẽ không gắn các signal handler;
bạn tự gọi `app.stop()`.

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## Khả năng quan sát {#observability}

Bộ điều phối tắt phát ra các sự kiện sau thông qua event bus của Application:

| Sự kiện                                 | Dữ liệu kèm theo (Payload)                    |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

Thông tin thời gian theo từng pha đi qua `ApplicationEvent.LifecyclePhaseEvent`
(một `LifecyclePhaseEvent` với `phase`, `kind`, và các trường đo thời gian), đó là
nơi phù hợp để ghi nhận biểu đồ phân bố thời lượng (duration histogram). Hãy đăng ký
lắng nghe trên production để ghi lại kết quả tắt ứng dụng:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Các phản mẫu (Anti-patterns) {#anti-patterns}

- **Tác vụ chạy dài bên ngoài `onStop`/`onDestroy`.** Bất cứ thứ gì
  cần dọn dẹp khi tắt nên được gắn thông qua các giao diện vòng đời,
  không phải khởi chạy bằng `setTimeout`.
- **Bắt lỗi trong tác vụ tắt rồi bỏ qua tiếp tục.** Một tác vụ thất bại
  nên báo lỗi (để bộ điều phối xử lý tiếp hoặc leo thang), chứ không
  âm thầm nuốt lỗi. Bộ điều phối đã tự cô lập các lỗi rồi.
- **Tạo thêm tác vụ bất đồng bộ mới trong khi tắt.** Framework không thể
  chờ các promise mà bạn không trả về. Nếu bạn gọi `setTimeout` cho thứ
  gì đó trong quá trình tắt, nó sẽ bị ngắt khi buộc thoát.
- **Mã đồng bộ chặn luồng kéo dài.** Bộ điều phối chỉ có thể áp dụng
  timeout cho tác vụ bất đồng bộ. Một vòng lặp CPU đồng bộ kéo dài 30 giây
  sẽ không bị ngắt.
