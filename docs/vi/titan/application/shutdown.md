---
sidebar_position: 3
id: "vi/titan/application/shutdown"
slug: "/vi/docs/titan/application/shutdown"
title: "Tắt ứng dụng an toàn"
description: "Quy trình tắt theo từng pha với cam kết buộc thoát."
locale: "vi"
canonicalId: "titan/application/shutdown"
canonicalSha256: "f99875d408b51cd2"
---

# Tắt ứng dụng an toàn {#graceful-shutdown}

Các hệ thống production phải tắt một cách gọn gàng trong ba tình huống sau:

1. Trình điều phối gửi tín hiệu `SIGTERM` (triển khai, thu gọn quy mô, khởi động lại).
2. Người vận hành nhấn Ctrl-C (`SIGINT`).
3. Trình giám sát tiến trình gửi tín hiệu tải lại (`SIGHUP`).

Titan xử lý cả ba tình huống bằng bộ điều phối tắt theo từng pha, đảm bảo buộc thoát trong khoảng `gracefulShutdownTimeout`, bất kể các tác vụ đang xử lý dở dang.

## Tắt ứng dụng dựa trên hook {#hook-driven-shutdown}

Với hầu hết các provider, bạn không cần đăng ký trực tiếp tác vụ tắt — bạn chỉ cần triển khai `OnStop` và/hoặc `OnDestroy`:

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

Bộ điều phối tắt sẽ chạy `onStop` theo thứ tự phụ thuộc đảo ngược, sau đó chạy `onDestroy` theo cùng thứ tự đó, rồi thực thi cam kết buộc thoát cuối cùng.

## Kích hoạt tắt ứng dụng {#triggering-shutdown}

| Nguồn | Tác động |
| ----- | -------- |
| `await app.stop()` | Gọi qua mã nguồn; lý do = `ShutdownReason.Manual` |
| `SIGTERM` | Tắt tiêu chuẩn từ trình điều phối; lý do = `SIGTERM` |
| `SIGINT` | Ctrl-C; lý do = `SIGINT` |
| `SIGHUP` | Tải lại; lý do = `SIGHUP` |
| Ngoại lệ chưa được bắt | lý do = `UncaughtException` |
| Promise bị từ chối chưa xử lý | lý do = `UnhandledRejection` |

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

Lời gọi `app.stop()` trực tiếp luôn báo cáo `ShutdownReason.Manual` cho các hàm xử lý tác vụ tắt và sự kiện `ShutdownComplete`. Các biến thể lý do (`SIGTERM`, `Maintenance`, …) đến từ luồng tín hiệu hoặc luồng gọi nội bộ đi qua điểm vào `shutdown(reason)`, chứ không đến từ trường `reason` trên `stop()`.

Khi gọi trực tiếp `app.stop({ timeout })` với một giá trị `timeout` dương hữu hạn và `force` không được đặt hoặc bằng `false`, Titan tính toán một hạn chót đơn điệu duy nhất (`performance.now() + timeout`) và chia sẻ quỹ thời gian còn lại đó cho mọi pha dừng an toàn: xả lưu lượng Netron đầu vào, các hook dừng theo thứ tự đảo ngược (giới hạn ở mức `Math.min(remaining, hook.timeout)`), tác vụ tắt của người dùng, tháo dỡ các thực thể DI, `onStop` và `onDestroy` của module, dừng tầng truyền tải Netron, các hàm xử lý dọn dẹp và lượt đẩy log cuối cùng. Việc chặn đồng bộ event-loop làm cạn hạn chót sẽ được phát hiện ngay khi quyền điều khiển trả về; lỗi quá hạn trong quá trình hủy container, tháo dỡ module, dừng Netron hoặc dọn dẹp sẽ được ném ra thay vì bị nuốt mất, và các hàm dọn dẹp phía sau sẽ không khởi chạy. Truyền `force: true` sẽ giữ cơ chế timeout nỗ lực tối đa theo từng bước. Việc tắt theo tín hiệu tiếp tục sử dụng `gracefulShutdownTimeout` (mặc định `30_000` ms).

## Xả tác vụ Netron {#draining-netron-work}

Trước khi tháo dỡ provider, cổng đầu vào sẽ từ chối các lời gọi mới, thao tác đọc/ghi thuộc tính và tác vụ Netron với mã `SHUTTING_DOWN`. Các tác vụ đã được tiếp nhận vẫn được tính cho đến khi kết quả hoặc lỗi của chúng được ghi vào tầng truyền tải. Quá trình xả có hạn chót; nó không thể đảm bảo hoàn tất một thao tác kéo dài vượt quá thời gian tắt.

Nếu kết nối bị ngắt trước, các bên gọi đang chờ sẽ nhận được `TransportLostError` kèm ID gói tin thay vì phải đợi hết thời gian chờ của yêu cầu. Phản hồi bị mất không cho biết liệu một thay đổi dữ liệu đã được ghi nhận hay chưa. Netron không tự động phát lại yêu cầu đó. Hãy đối soát theo ID thao tác hoặc trạng thái, và chỉ thử lại theo hợp đồng tính bất biến (idempotency) do ứng dụng định nghĩa.

Việc dừng Netron cũng hủy các quá trình bắt tay chưa hoàn tất và các bộ đếm thời gian kết nối lại. Các luồng dài hạn và đăng ký sự kiện gắn với kết nối ban đầu của chúng và phải được mở lại một cách tường minh; hãy dùng nhật ký bền vững (durable journal) hoặc hộp thư đi (outbox) khi thông điệp cần tồn tại vượt qua kết nối đó.

## Các tác vụ tắt tùy chỉnh {#custom-shutdown-tasks}

Đối với các tác vụ không thuộc về riêng một provider nào, hãy đăng ký chúng trực tiếp với ứng dụng:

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

`ShutdownPriority` là một enum số (giá trị nhỏ hơn = chạy trước):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Hoàn tất và hạn chót {#completion-and-deadlines}

Một hàm xử lý tắt trả về reject được xem là đã kết thúc. Nếu tác vụ đó không mang tính trọng yếu, Titan ghi nhận lỗi và tiếp tục quá trình dọn dẹp. Ngược lại, một hàm xử lý hết hạn chót có thể vẫn đang ghi dữ liệu hoặc sử dụng các thành phần phụ thuộc. Kết quả đó là quá trình tắt chưa hoàn tất, ngay cả khi `critical` là false: các tác vụ tiếp theo và các pha hủy sẽ không khởi chạy, đồng thời quá trình tắt bị từ chối với `LifecycleTimeoutError`. Bộ điều khiển độc lập sẽ thoát với mã khác không. Các pha thất bại không phát ra sự kiện `phase-finish`.

Các tác vụ song song đã được tiếp nhận sẽ được chờ hợp nhất trong phạm vi quỹ thời gian của pha. Các tác vụ tuần tự nhận trực tiếp phần quỹ thời gian còn lại của pha (được giới hạn bởi bất kỳ timeout tác vụ nào ngắn hơn) dựa trên đồng hồ đơn điệu `performance.now()`; nếu quỹ thời gian của pha hết trước khi một tác vụ tuần tự bắt đầu, `LifecycleController` phát ra `phase-timeout` không có `taskName` và ném ra `LifecycleTimeoutError`, và việc chặn đồng bộ vượt quá giới hạn của tác vụ cũng được báo cáo tương tự khi kết thúc. Các lỗi trọng yếu giữ nguyên nguyên nhân gốc; nhiều lỗi được gom nhóm lại. Application sử dụng cùng kết quả từ bộ điều khiển này mà không dùng bộ đếm thứ hai hay suy luận từ các sự kiện telemetry. Bên gọi nhận cùng một hợp đồng hoàn tất dù sử dụng bộ điều khiển độc lập hay các tác vụ tắt của Application.

Hạn chót không thể chấm dứt mã JavaScript tùy ý hoặc rút lại một thao tác ghi từ xa. Các host nhúng phải xem việc tắt chưa hoàn tất là một lỗi và tránh tái sử dụng hoặc hủy các tài nguyên mà tác vụ chưa xong có thể vẫn đang truy cập. Chính sách buộc dừng tường minh tách biệt với việc hoàn tất an toàn. Không thử lại một tác vụ nghiệp vụ đã quá hạn nếu không có bằng chứng từ bên nhận hoặc hợp đồng tính bất biến.

## `LifecycleController` độc lập (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Các script và tiến trình worker không khởi chạy đầy đủ `Application` của Titan có thể dùng trực tiếp cùng bộ điều phối tắt theo pha từ `@omnitron-dev/titan/lifecycle` (`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecycleControllerOptions`, `LifecyclePhase`, `LifecyclePhaseEvent`):

```typescript
import {
  LifecycleController,
  LifecycleTimeoutError,
  bucketOf,
} from '@omnitron-dev/titan/lifecycle';

const lifecycle = new LifecycleController({
  bucketTimeoutMs: 10_000,
  totalTimeoutMs: 30_000,
  onPhaseEvent: (ev) => {
    console.info(ev.phase, ev.kind);
  },
});

const drainPhase = bucketOf(20); // maps numeric priority to its LifecyclePhase bucket
lifecycle.register({
  id: 'drain-worker',
  name: `drain-worker (${drainPhase})`,
  priority: 20,
  handler: async () => {
    // flush buffers and close connections
  },
});

lifecycle.installSignalHandlers();

export async function stopWorker() {
  try {
    await lifecycle.shutdown('manual');
  } catch (err) {
    if (err instanceof LifecycleTimeoutError) throw err;
    throw err;
  }
}
```

Hãy dùng `setExitOverride(fn)` trong kiểm thử để `LifecycleController` báo cáo mã thoát thay vì chấm dứt tiến trình chạy kiểm thử.

## Cam kết buộc thoát {#the-hard-exit-guarantee}

Bộ điều phối chạy một bộ đếm giám sát cho toàn bộ quá trình tắt:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Nếu bộ đếm kích hoạt trước khi quá trình tắt hoàn tất, tiến trình sẽ thoát với mã khác không. Một hàm xử lý hoạt động sai lệch không thể giữ tiến trình sống mãi.

> **Tại sao điều này quan trọng.** Chỉ một lệnh `await db.disconnect()` bị treo do kết nối đóng nửa chừng cũng có thể làm bế tắc toàn bộ tiến trình. Trong môi trường production, điều này khiến vòng lặp khởi động lại của trình điều phối bị đình trệ; quá trình triển khai bị treo; kỹ sư trực sự cố bị gọi cảnh báo. Buộc thoát hoàn toàn tốt hơn: thoát cưỡng bức có thể phục hồi được, còn treo vô thời hạn thì không.

## Vô hiệu hóa tự động gắn kết tín hiệu {#disabling-auto-binding}

Nếu bạn nhúng Titan bên trong một tiến trình Node.js lớn hơn (bộ khung kiểm thử, một framework khác, tiến trình renderer của Electron), hãy đặt `disableGracefulShutdown: true`. Titan sẽ không gắn kết các bộ xử lý tín hiệu; bạn tự gọi `app.stop()`.

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## Khả năng quan sát {#observability}

Bộ điều phối tắt phát ra các sự kiện sau thông qua bus sự kiện của Application:

| Sự kiện | Dữ liệu đi kèm (Payload) |
| ------- | ------------------------ |
| `ApplicationEvent.ShutdownStart` | `{ reason, details }` |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }` |
| `ApplicationEvent.ShutdownTaskError` | `{ task, error }` |
| `ApplicationEvent.ShutdownComplete` | `{ reason, success }` |
| `ApplicationEvent.ShutdownError` | `{ reason, error }` |

Thời gian đo đạc theo từng pha đi qua `ApplicationEvent.LifecyclePhaseEvent` (một `LifecyclePhaseEvent` chứa `phase`, `kind` và các trường thời gian), đây là nơi phù hợp để ghi nhận biểu đồ phân bố thời lượng (histogram). Hãy đăng ký lắng nghe trong môi trường production để lưu lại kết quả tắt ứng dụng:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Các mẫu thiết kế cần tránh {#anti-patterns}

- **Tác vụ chạy dài nằm ngoài `onStop`/`onDestroy`.** Mọi thứ cần dọn dẹp khi tắt phải được gắn vào thông qua các giao diện vòng đời, không khởi chạy bằng `setTimeout`.
- **Bắt lỗi trong tác vụ tắt rồi tiếp tục như bình thường.** Một tác vụ thất bại nên báo lỗi (để bộ điều phối tiếp tục hoặc leo thang xử lý), không nên âm thầm nuốt lỗi. Bộ điều phối vốn đã cô lập các lỗi này.
- **Tạo thêm tác vụ bất đồng bộ mới khi đang tắt.** Framework không thể chờ các promise mà bạn không trả về. Nếu bạn gọi `setTimeout` cho một việc gì đó trong lúc tắt, nó sẽ bị ngắt khi buộc thoát.
- **Mã đồng bộ chặn kéo dài.** Bộ điều phối chỉ có thể áp đặt timeout cho tác vụ bất đồng bộ. Một vòng lặp CPU đồng bộ kéo dài 30 giây sẽ không bị ngắt.
