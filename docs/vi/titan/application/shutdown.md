---
sidebar_position: 3
id: "vi/titan/application/shutdown"
slug: "/vi/docs/titan/application/shutdown"
title: "Tắt ứng dụng an toàn"
description: "Quy trình tắt ứng dụng theo giai đoạn với đảm bảo thoát cưỡng bức."
locale: "vi"
canonicalId: "titan/application/shutdown"
canonicalSha256: "e5834d4900fc2ccc"
---

# Tắt ứng dụng an toàn {#graceful-shutdown}

Các hệ thống production phải tắt một cách gọn gàng trong ba điều kiện:

1. Bộ điều phối (orchestrator) gửi tín hiệu `SIGTERM` (triển khai, thu gọn quy mô, khởi động lại).
2. Người vận hành nhấn Ctrl-C (`SIGINT`).
3. Trình giám sát tiến trình (process supervisor) gửi tín hiệu tải lại (`SIGHUP`).

Titan xử lý cả ba trường hợp bằng bộ điều phối tắt theo giai đoạn (phased shutdown coordinator) đảm bảo thoát cưỡng bức trong khoảng thời gian `gracefulShutdownTimeout`, bất kể có tác vụ nào đang chạy hay không.

## Tắt ứng dụng theo hook {#hook-driven-shutdown}

Đối với hầu hết các provider, bạn không cần đăng ký trực tiếp tác vụ tắt — hãy triển khai `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`) trên các provider, và `onStop(app)` trên các lớp `@Module` (hoặc `app.onStop(...)`) cho công việc dừng ở cấp độ module. (Nexus DI gọi `onDestroy()` / `dispose()` trên các provider `@Injectable()` / `@Service()`, không gọi `onStop()`, và nếu một provider định nghĩa cả `dispose()` và `onDestroy()`, chỉ `dispose()` được chạy.)

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

Bộ điều phối tắt sẽ rút cạn (drain) các tác vụ Netron đến, chạy các hook `app.onStop()` và các tác vụ tắt tùy chỉnh, giải phóng các thực thể DI provider (`onDestroy` / `dispose`) và chạy các hook `onStop` / `onDestroy` của module theo thứ tự phụ thuộc ngược lại, sau đó thực thi cơ chế đảm bảo thoát cưỡng bức cuối cùng.

## Kích hoạt tắt ứng dụng {#triggering-shutdown}

| Nguồn                      | Tác động                                                    |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Theo chương trình; lý do = `ShutdownReason.Manual`          |
| `SIGTERM`                  | Dừng chuẩn từ bộ điều phối; lý do = `SIGTERM`               |
| `SIGINT`                   | Ctrl-C; lý do = `SIGINT`                                    |
| `SIGHUP`                   | Tải lại; lý do = `SIGHUP`                                   |
| Ngoại lệ chưa được bắt     | lý do = `UncaughtException`                                 |
| Rejection chưa được xử lý  | lý do = `UnhandledRejection`                                |

Các lý do (từ enum `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Tùy chọn `app.stop()` {#appstop-options}

`IShutdownOptions` có dạng `{ timeout?, drainTimeout?, force?, graceful?, signal? }`
(`drainTimeout` mặc định là `TITAN_DRAIN_TIMEOUT_MS` khi được thiết lập):

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

Một lời gọi `app.stop()` trực tiếp luôn báo cáo `ShutdownReason.Manual` cho
các trình xử lý tác vụ tắt và sự kiện `ShutdownComplete`. Các biến thể lý do
(`SIGTERM`, `Maintenance`, …) đến từ luồng tín hiệu/chương trình gọi đến
điểm vào nội bộ `shutdown(reason)`, chứ không phải từ trường `reason` trên `stop()`.

Khi gọi `app.stop({ timeout })` trực tiếp với `timeout` hữu hạn dương
và `force` không được đặt hoặc bằng `false`, Titan sẽ tính một thời hạn đơn điệu
duy nhất (`performance.now() + timeout`) và chia sẻ quỹ thời gian còn lại đó cho mọi
giai đoạn dừng an toàn: rút cạn Netron đến, các hook dừng theo thứ tự ngược lại (giới hạn ở
`Math.min(remaining, hook.timeout)`), các tác vụ tắt của người dùng, giải phóng thực thể DI,
`onStop` và `onDestroy` của module, dừng truyền tải Netron, các trình xử lý dọn dẹp và lượt
đẩy log (flush) cuối cùng. Việc chặn vòng lặp sự kiện đồng bộ làm cạn kiệt
thời hạn sẽ được phát hiện ngay khi quyền điều khiển trả về; lỗi quá hạn trong quá trình
giải phóng container, dỡ bỏ module, dừng Netron hoặc dọn dẹp sẽ thoát ra ngoài thay vì
bị nuốt mất, và các trình xử lý dọn dẹp sau đó sẽ không khởi chạy. Truyền `force: true`
sẽ giữ nguyên cơ chế timeout nỗ lực tối đa (best-effort) theo từng bước. Việc tắt theo tín hiệu tiếp tục sử dụng
`gracefulShutdownTimeout` (mặc định `30_000` ms).

## Rút cạn tác vụ Netron {#draining-netron-work}

Trước khi giải phóng provider, cổng vào (inbound gate) sẽ từ chối các lời gọi mới, thao tác đọc/ghi thuộc tính và các tác vụ Netron bằng lỗi `SHUTTING_DOWN`. Các tác vụ đã được tiếp nhận vẫn được tính cho đến khi kết quả hoặc lỗi của chúng được ghi ra tầng truyền tải (transport). Quá trình rút cạn có thời hạn; nó không thể hứa hẹn hoàn thành một thao tác kéo dài hơn thời gian tắt.

Nếu kết nối bị mất trước, các bên gọi đang chờ sẽ nhận được `TransportLostError` kèm theo ID gói tin thay vì phải đợi hết thời gian chờ yêu cầu (request timeout). Một phản hồi bị mất không cho biết liệu thao tác thay đổi dữ liệu đã được ghi nhận (commit) hay chưa. Netron không tự động phát lại nó. Hãy đối soát theo ID thao tác hoặc trạng thái, và chỉ thử lại theo hợp đồng bất biến (idempotency contract) do ứng dụng định nghĩa.

Việc dừng Netron cũng hủy bỏ các quá trình bắt tay (handshake) chưa hoàn tất và các bộ hẹn giờ kết nối lại. Các luồng dài hạn (long-lived streams) và đăng ký sự kiện thuộc về kết nối ban đầu của chúng và phải được mở lại một cách tường minh; hãy sử dụng nhật ký bền vững (durable journal) hoặc outbox khi thông điệp phải tồn tại qua kết nối đó.

## Tác vụ tắt tùy chỉnh {#custom-shutdown-tasks}

Đối với các tác vụ không thuộc về riêng một provider nào, hãy đăng ký chúng
trực tiếp với ứng dụng:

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

`ShutdownPriority` là một enum dạng số (càng thấp = chạy trước):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Hoàn tất và thời hạn {#completion-and-deadlines}

Một trình xử lý tắt bị reject được coi là đã kết thúc. Nếu nó không mang tính trọng yếu (noncritical), Titan sẽ ghi nhận
lỗi của nó và tiếp tục dọn dẹp. Một trình xử lý hết thời hạn có thể vẫn đang
ghi dữ liệu hoặc sử dụng các phụ thuộc. Kết quả đó là quá trình tắt chưa hoàn tất, ngay cả khi
`critical` là `false`: các tác vụ và giai đoạn giải phóng tiếp theo sẽ không khởi chạy, và quá trình
tắt bị reject với `LifecycleTimeoutError`. Một controller độc lập sẽ thoát
với mã khác 0. Các giai đoạn thất bại không phát ra `phase-finish`.

Các tác vụ song song đã được tiếp nhận được đợi gộp (join) trong phạm vi ngân sách thời gian của giai đoạn. Các tác vụ
tuần tự nhận trực tiếp ngân sách thời gian còn lại của giai đoạn (bị giới hạn bởi bất kỳ timeout tác vụ nào ngắn hơn)
bằng cách sử dụng đồng hồ đơn điệu `performance.now()`; nếu ngân sách giai đoạn hết
trước khi một tác vụ tuần tự bắt đầu, `LifecycleController` phát ra `phase-timeout`
không có `taskName` và ném `LifecycleTimeoutError`, và việc chặn đồng bộ
vượt quá giới hạn của một tác vụ cũng được báo cáo tương tự khi hoàn tất (settlement). Các lỗi trọng yếu
giữ nguyên nguyên nhân (cause) của chúng; nhiều lỗi được tổng hợp lại. Application
sử dụng cùng kết quả controller đó, không cần bộ đếm thời gian thứ hai hay suy luận từ
các sự kiện đo lường từ xa (telemetry). Bên gọi nhận được cùng một hợp đồng hoàn tất cho dù họ sử dụng
controller độc lập hay các tác vụ tắt của Application.

Thời hạn không thể chấm dứt mã JavaScript tùy ý hoặc rút lại một thao tác ghi từ xa.
Các host nhúng phải coi quá trình tắt chưa hoàn tất là một lỗi và tránh tái sử dụng hoặc
giải phóng các tài nguyên mà công việc chưa xong vẫn có thể truy cập. Chính sách ép dừng tường minh (explicit force-stop policy)
tách biệt với việc hoàn tất an toàn. Không thử lại một tác động nghiệp vụ đã quá hạn
nếu không có bằng chứng từ phía nhận hoặc một hợp đồng bất biến (idempotency contract).

## `LifecycleController` độc lập (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Các script và tiến trình worker không khởi động một `Application` Titan đầy đủ có thể sử dụng
trực tiếp cùng bộ điều phối tắt theo giai đoạn đó từ `@omnitron-dev/titan/lifecycle`
(`LifecycleController`, `LifecycleTimeoutError`, `bucketOf`, `LifecycleControllerOptions`,
`LifecyclePhase`, `LifecyclePhaseEvent`):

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

Sử dụng `setExitOverride(fn)` trong các bài kiểm thử để `LifecycleController` báo cáo mã thoát
của nó thay vì chấm dứt tiến trình chạy kiểm thử.

## Đảm bảo thoát cưỡng bức {#the-hard-exit-guarantee}

Bộ điều phối chạy một bộ đếm giám sát (watchdog timer) cho toàn bộ quá trình tắt:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Nếu bộ đếm kích hoạt trước khi quá trình tắt hoàn tất, tiến trình sẽ thoát
với mã khác 0. Một trình xử lý hoạt động sai lệch không thể giữ tiến trình
sống mãi mãi.

> **Tại sao điều này quan trọng.** Chỉ một lời gọi `await db.disconnect()` bị treo
> do kết nối ở trạng thái nửa đóng (half-closed) có thể làm deadlock toàn bộ
> tiến trình. Trong môi trường production, điều này có nghĩa là vòng lặp khởi động lại của bộ điều phối
> bị kẹt; quá trình triển khai bị treo; kỹ sư trực (on-call) nhận cảnh báo. Thoát cưỡng bức
> tốt hơn hẳn: một lần thoát cưỡng bức có thể phục hồi được, còn một lần treo vô thời hạn
> thì không.

## Tắt tự động gắn kết {#disabling-auto-binding}

Nếu bạn nhúng Titan bên trong một tiến trình Node.js lớn hơn (môi trường kiểm thử,
một framework khác, một renderer của Electron), hãy đặt `processHandlers: false` để Titan
không tự gắn vào `SIGTERM` / `SIGINT` / `SIGHUP` hoặc các trình xử lý lỗi nghiêm trọng (bạn tự gọi
`app.stop()`). `disableGracefulShutdown: true` là tùy chọn riêng biệt: nó chỉ
bỏ qua việc khởi tạo các tác vụ tắt mặc định của Titan (`flushLogs` và `StateSave`).

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## Khả năng quan sát {#observability}

Bộ điều phối tắt phát ra các sự kiện sau thông qua event bus của
Application:

| Sự kiện                                 | Dữ liệu kèm theo (Payload)                    |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

Thông tin thời gian theo từng giai đoạn đi qua `ApplicationEvent.LifecyclePhaseEvent`
(một `LifecyclePhaseEvent` với `phase`, `kind`, và các trường thời gian), đây
là nơi phù hợp cho các biểu đồ phân phối thời lượng (duration histograms). Đăng ký theo dõi trên môi trường production để ghi lại
kết quả của quá trình tắt:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## Các phản mẫu {#anti-patterns}

- **Công việc chạy dài bên ngoài `onStop`/`onDestroy`.** Bất cứ thứ gì
  cần dọn dẹp khi tắt nên được gắn vào thông qua các giao diện vòng đời,
  không nên khởi chạy bằng `setTimeout`.
- **Bắt lỗi trong tác vụ tắt rồi bỏ qua chạy tiếp.** Một tác vụ
  thất bại cần phải báo lỗi (và để bộ điều phối xử lý tiếp hoặc leo thang),
  không nên âm thầm nuốt lỗi. Bộ điều phối đã tự cô lập các lỗi rồi.
- **Tạo mới công việc bất đồng bộ khi đang tắt.** Framework không thể đợi
  các promise mà bạn không trả về. Nếu bạn gọi `setTimeout` cho việc gì đó
  trong khi tắt, nó sẽ bị ngắt khi thoát cưỡng bức.
- **Đoạn mã đồng bộ gây chặn (blocking) kéo dài.** Bộ điều phối chỉ có thể áp đặt timeout cho
  công việc bất đồng bộ. Một vòng lặp CPU đồng bộ kéo dài 30 giây sẽ không thể bị ngắt.
