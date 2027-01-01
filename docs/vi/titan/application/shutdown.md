---
sidebar_position: 3
id: "vi/titan/application/shutdown"
slug: "/vi/docs/titan/application/shutdown"
title: "Tắt ứng dụng an toàn (Graceful Shutdown)"
description: "Quy trình tắt ứng dụng theo từng giai đoạn với cơ chế đảm bảo thoát cưỡng bức."
locale: "vi"
canonicalId: "titan/application/shutdown"
canonicalSha256: "a4f7299161014eb5"
---

# Tắt ứng dụng an toàn (Graceful Shutdown) {#graceful-shutdown}

Các hệ thống production phải tắt một cách sạch sẽ trong ba trường hợp sau:

1. Bộ điều phối (orchestrator) gửi tín hiệu `SIGTERM` (triển khai mới, thu hẹp quy mô, khởi động lại).
2. Người vận hành nhấn Ctrl-C (`SIGINT`).
3. Trình giám sát tiến trình gửi tín hiệu tải lại (`SIGHUP`).

Titan xử lý cả ba trường hợp thông qua bộ điều phối tắt theo từng giai đoạn, đảm bảo thoát cưỡng bức trong khoảng thời gian `gracefulShutdownTimeout`, bất kể có tác vụ nào đang chạy dở hay không.

## Tắt ứng dụng theo hook {#hook-driven-shutdown}

Đối với hầu hết các provider, bạn không cần đăng ký trực tiếp các tác vụ tắt — hãy triển khai `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`) trên các provider, và `onStop(app)` trên các lớp `@Module` (hoặc `app.onStop(...)`) cho công việc dừng ở cấp độ module. (Nexus DI sẽ gọi `onDestroy()` / `dispose()` trên các provider `@Injectable()` / `@Service()`, không gọi `onStop()`, và nếu một provider định nghĩa cả `dispose()` lẫn `onDestroy()`, thì chỉ có `dispose()` được chạy.)

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

Bộ điều phối tắt sẽ xả các tác vụ Netron chiều vào, chạy các hook `app.onStop()` và các tác vụ tắt tùy chỉnh, giải phóng các thực thể provider DI (`onDestroy` / `dispose`) và chạy các hook `onStop` / `onDestroy` của module theo thứ tự phụ thuộc ngược lại, sau đó áp dụng cơ chế đảm bảo thoát cưỡng bức cuối cùng.

## Kích hoạt tắt ứng dụng {#triggering-shutdown}

| Nguồn                      | Tác động                                                                                                                  |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `await app.stop()`         | Gọi bằng mã nguồn; reason = `ShutdownReason.Manual`                                                                       |
| `SIGTERM`                  | Dừng chuẩn từ bộ điều phối (orchestrator); reason = `SIGTERM`                                                             |
| `SIGINT`                   | Ctrl-C; reason = `SIGINT`                                                                                                 |
| `SIGHUP`                   | Tải lại (reload); reason = `ShutdownReason.Reload` trên `Application` (`LifecycleController` độc lập dùng `'SIGHUP'`) |
| Ngoại lệ chưa được bắt     | reason = `UncaughtException`                                                                                              |
| Rejection chưa được xử lý  | reason = `UnhandledRejection`                                                                                             |

Các lý do (từ enum `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Các tùy chọn của `app.stop()` {#appstop-options}

`IShutdownOptions` có dạng `{ timeout?, drainTimeout?, force?, graceful?, signal? }`
(`drainTimeout` mặc định là `TITAN_DRAIN_TIMEOUT_MS` khi biến này được thiết lập):

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

Khi gọi trực tiếp `app.stop()`, giá trị `ShutdownReason.Manual` luôn được báo cáo cho các trình xử lý tác vụ tắt và sự kiện `ShutdownComplete`. Các biến thể lý do khác (`SIGTERM`, `Maintenance`, …) đến từ luồng tín hiệu hoặc gọi nội bộ thông qua điểm vào `shutdown(reason)`, chứ không đến từ trường `reason` trên `stop()`.

Khi gọi trực tiếp `app.stop({ timeout })` với giá trị `timeout` dương hữu hạn và `force` chưa được thiết lập hoặc bằng `false`, Titan sẽ tính một mốc thời hạn đơn điệu duy nhất (`performance.now() + timeout`) và chia sẻ quỹ thời gian còn lại đó cho mọi giai đoạn dừng an toàn: xả Netron chiều vào, các hook dừng theo thứ tự ngược lại (được giới hạn ở `Math.min(remaining, hook.timeout)`), các tác vụ tắt của người dùng, giải phóng thực thể DI, `onStop` và `onDestroy` của module, dừng tầng truyền tải Netron, các trình xử lý dọn dẹp và lượt đẩy log cuối cùng. Việc chặn vòng lặp sự kiện đồng bộ làm cạn kiệt thời hạn sẽ được phát hiện ngay khi quyền điều khiển trả về; các lỗi quá hạn trong quá trình giải phóng container, dọn dẹp module, dừng Netron hoặc dọn dẹp sẽ thoát ra ngoài thay vì bị nuốt mất, và các trình xử lý dọn dẹp phía sau sẽ không khởi chạy. Truyền `force: true` sẽ giữ nguyên timeout theo từng bước trên cơ sở nỗ lực tối đa. Quá trình tắt do tín hiệu kích hoạt vẫn tiếp tục sử dụng `gracefulShutdownTimeout` (mặc định `30_000` ms).

## Xả các tác vụ Netron đang chờ {#draining-netron-work}

Trước khi giải phóng provider, cổng chiều vào sẽ từ chối các lệnh gọi mới, thao tác đọc/ghi thuộc tính và các tác vụ Netron với mã lỗi `SHUTTING_DOWN`. Các tác vụ đã được tiếp nhận trước đó vẫn tiếp tục được tính cho đến khi kết quả hoặc lỗi của chúng được ghi ra tầng truyền tải. Quá trình xả có thời hạn; nó không thể hứa hẹn hoàn tất một thao tác kéo dài vượt quá thời gian tắt ứng dụng.

Nếu kết nối bị mất trước, các bên gọi đang chờ sẽ nhận được `TransportLostError` kèm ID gói tin thay vì phải đợi hết timeout của yêu cầu. Phản hồi bị mất không cho biết liệu một thay đổi dữ liệu đã được ghi nhận hay chưa. Netron không tự động phát lại yêu cầu đó. Hãy đối chiếu theo ID thao tác hoặc trạng thái, và chỉ thử lại theo một hợp đồng lũy đẳng (idempotency contract) do ứng dụng định nghĩa.

Việc dừng Netron cũng hủy bỏ các quá trình bắt tay chưa hoàn tất và các bộ định thời kết nối lại. Các luồng dài hạn và đăng ký sự kiện thuộc về kết nối ban đầu của chúng và phải được mở lại một cách tường minh; hãy sử dụng nhật ký bền vững (durable journal) hoặc outbox khi thông điệp phải tồn tại qua vòng đời của kết nối đó.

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

`ShutdownPriority` là một enum dạng số (giá trị nhỏ hơn = chạy trước):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Hoàn tất và thời hạn {#completion-and-deadlines}

Một trình xử lý tắt bị reject được xem là đã kết thúc. Nếu nó không mang tính thiết yếu (noncritical), Titan ghi nhận lỗi đó và tiếp tục dọn dẹp. Một trình xử lý hết thời hạn có thể vẫn đang ghi dữ liệu hoặc sử dụng các phần phụ thuộc. Kết quả đó là quá trình tắt chưa hoàn tất, ngay cả khi `critical` là `false`: các tác vụ và giai đoạn giải phóng tiếp theo sẽ không khởi chạy, và quá trình tắt bị reject với `LifecycleTimeoutError`. Một controller độc lập sẽ thoát với mã lỗi khác 0. Các giai đoạn thất bại sẽ không phát sự kiện `phase-finish`.

Các tác vụ song song đã được tiếp nhận sẽ được chờ hoàn tất trong phạm vi ngân sách của giai đoạn. Các tác vụ tuần tự nhận trực tiếp phần ngân sách còn lại của giai đoạn (được giới hạn bởi bất kỳ timeout ngắn hơn nào của tác vụ) sử dụng bộ định thời đơn điệu `performance.now()`; nếu ngân sách giai đoạn hết trước khi một tác vụ tuần tự bắt đầu, `LifecycleController` sẽ phát sự kiện `phase-timeout` không kèm `taskName` và ném ra `LifecycleTimeoutError`, đồng thời việc chặn đồng bộ vượt quá giới hạn của tác vụ cũng được báo cáo khi hoàn tất. Các lỗi thiết yếu (critical) giữ nguyên nguyên nhân gốc; nhiều lỗi xảy ra sẽ được tổng hợp lại. Application sử dụng cùng kết quả controller đó, không dùng bộ định thời thứ hai hay suy luận từ các sự kiện telemetry. Bên gọi nhận được cùng một hợp đồng hoàn tất cho dù họ sử dụng controller độc lập hay các tác vụ tắt của Application.

Thời hạn không thể chấm dứt đoạn mã JavaScript tùy ý hoặc thu hồi một thao tác ghi từ xa. Các môi trường nhúng phải coi việc tắt chưa hoàn tất là một lỗi và tránh tái sử dụng hoặc giải phóng các tài nguyên mà tác vụ chưa hoàn thành có thể vẫn đang truy cập. Chính sách dừng cưỡng bức tường minh tách biệt với việc hoàn tất nhẹ nhàng. Không thử lại một tác vụ nghiệp vụ đã quá hạn nếu không có bằng chứng từ bên nhận hoặc hợp đồng lũy đẳng.

## `LifecycleController` độc lập (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Các script và tiến trình worker không khởi động một `Application` Titan đầy đủ có thể sử dụng trực tiếp chính bộ điều phối tắt theo từng giai đoạn đó từ `@omnitron-dev/titan/lifecycle`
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

Truyền `exitOverride: (code) => false` vào `new LifecycleController({ exitOverride: (code) => false })`
trong các bài kiểm thử để `LifecycleController` báo cáo mã thoát của nó thay vì chấm dứt tiến trình chạy test.

### Kiểm soát tác vụ đã chuẩn bị (`PreparedWork`) {#prepared-work-gating}

`@omnitron-dev/titan/lifecycle` cũng xuất ra `PreparedWork` và
`PreparedOperation` để kiểm soát các tác vụ nền có tác dụng phụ phía sau trạng thái sẵn sàng đã được xác minh của thế hệ đang phục vụ (được sử dụng bởi hook tiến trình `activation: 'after-ready'` của Omnitron là `hooks.prepare(app, signal)`):

```typescript
import { PreparedWork, type PreparedOperation } from '@omnitron-dev/titan/lifecycle';

export async function runPreparedPoller(operationId: string) {
  const work = await PreparedWork.prepare(async (): Promise<PreparedOperation> => ({
    operationId,
    claim:    async () => 'claimed',
    activate: async () => { /* start polling once all workers & probes pass */ },
    drain:    async () => { /* stop accepting work & await active cycle */ },
  }));

  await work.claim();
  await work.activate();
  await work.drain();
}
```

`PreparedWork.prepare(fn)` cung cấp một `AbortSignal` cho `fn`, xác thực
`PreparedOperation` được trả về (`operationId`, `claim`, `activate`, `drain`), và tự động xả (drain) khi thất bại. Hãy gọi `await work.claim()` trước
`await work.activate()` để chỉ thế hệ đang phục vụ đã được xác nhận mới kích hoạt thao tác (các lệnh gọi RPC lặp lại sẽ dùng chung một kết quả), và gọi
`await work.drain()` trước khi giải phóng provider để các tác vụ đã chuẩn bị hoặc đang hoạt động ổn định và kết thúc sạch sẽ trong quá trình tắt.

## Đảm bảo thoát cưỡng bức {#the-hard-exit-guarantee}

Bộ điều phối chạy một bộ định thời giám sát (watchdog timer) cho toàn bộ quá trình tắt:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Nếu bộ định thời kích hoạt trước khi quá trình tắt hoàn tất, tiến trình sẽ thoát với mã khác 0. Một trình xử lý hoạt động sai lệch không thể giữ tiến trình sống mãi mãi.

> **Tại sao điều này quan trọng.** Chỉ một lệnh `await db.disconnect()` bị treo do kết nối đóng nửa chừng (half-closed) có thể làm deadlock toàn bộ tiến trình. Trong môi trường production, điều này đồng nghĩa với việc vòng lặp khởi động lại của bộ điều phối bị đình trệ; quá trình triển khai bị treo; kỹ sư trực sẽ nhận cảnh báo khẩn. Thoát cưỡng bức tốt hơn hẳn: một lần thoát cưỡng bức có thể phục hồi được, còn việc treo vô thời hạn thì không.

## Tắt tự động gắn handler {#disabling-auto-binding}

Nếu bạn nhúng Titan vào bên trong một tiến trình Node.js lớn hơn (bộ khung kiểm thử, một framework khác, một Electron renderer), hãy đặt `processHandlers: false` để Titan không tự gắn các handler `SIGTERM` / `SIGINT` / `SIGHUP` hoặc trình xử lý lỗi nghiêm trọng (bạn tự gọi `app.stop()`). `disableGracefulShutdown: true` là tùy chọn tách biệt: nó chỉ bỏ qua việc nạp sẵn ba tác vụ tắt mặc định của Titan (`flush-logs` ở mức `ShutdownPriority.Last`, `close-connections` ở mức `ShutdownPriority.High`, và `save-state` ở mức `ShutdownPriority.VeryHigh`).

```typescript
const app = await Application.create({
  modules:                 [AppModule],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

## Khả năng quan sát (Observability) {#observability}

Bộ điều phối tắt phát ra các sự kiện sau thông qua bus sự kiện của Application:

| Sự kiện                                 | Payload                 |
| --------------------------------------- | ----------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`   |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`              |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`       |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`   |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`     |

Thông tin thời gian theo từng giai đoạn đi qua `ApplicationEvent.LifecyclePhaseEvent`
(một `LifecyclePhaseEvent` gồm `phase`, `kind`, và các trường đo thời gian), đây là nơi phù hợp để ghi nhận biểu đồ phân bố thời lượng (duration histograms). Hãy đăng ký lắng nghe trong môi trường production để ghi lại kết quả tắt ứng dụng:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## Các phản mẫu (Anti-patterns) {#anti-patterns}

- **Tác vụ chạy dài bên ngoài `onStop`/`onDestroy`.** Bất kỳ thứ gì cần dọn dẹp khi tắt phải được gắn vào thông qua các giao diện vòng đời, không được khởi tạo bằng `setTimeout`.
- **Bắt lỗi trong tác vụ tắt rồi bỏ qua để chạy tiếp.** Một tác vụ thất bại phải báo lỗi (và để bộ điều phối tiếp tục hoặc leo thang xử lý), không được âm thầm nuốt lỗi. Bộ điều phối đã tự động cô lập các lỗi sẵn rồi.
- **Sinh thêm tác vụ bất đồng bộ mới trong lúc tắt.** Framework không thể chờ các promise mà bạn không trả về. Nếu bạn gọi `setTimeout` cho một việc gì đó trong lúc tắt, nó sẽ bị ngắt khi thoát cưỡng bức.
- **Đoạn mã đồng bộ chặn luồng kéo dài.** Bộ điều phối chỉ có thể áp dụng timeout cho tác vụ bất đồng bộ. Một vòng lặp CPU đồng bộ kéo dài 30 giây sẽ không thể bị ngắt giữa chừng.
