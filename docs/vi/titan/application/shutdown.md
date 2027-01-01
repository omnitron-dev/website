---
sidebar_position: 3
id: "vi/titan/application/shutdown"
slug: "/vi/docs/titan/application/shutdown"
title: "Tắt ứng dụng an toàn"
description: "Tắt ứng dụng theo từng pha với cơ chế đảm bảo thoát cưỡng bức."
locale: "vi"
canonicalId: "titan/application/shutdown"
canonicalSha256: "d0fad211651e770b"
---

# Tắt ứng dụng an toàn {#graceful-shutdown}

Các hệ thống production phải tắt một cách sạch sẽ trong ba điều kiện:

1. Orchestrator gửi tín hiệu `SIGTERM` (triển khai, thu hẹp quy mô, khởi động lại).
2. Người vận hành nhấn Ctrl-C (`SIGINT`).
3. Trình giám sát tiến trình gửi tín hiệu tải lại (`SIGHUP`).

Titan xử lý cả ba trường hợp bằng bộ điều phối tắt theo từng pha, đảm bảo
thoát cưỡng bức trong khoảng thời gian `gracefulShutdownTimeout`, bất kể
có tác vụ nào đang chạy dở hay không.

## Tắt ứng dụng dựa trên hook {#hook-driven-shutdown}

Đối với hầu hết các provider, bạn không cần đăng ký trực tiếp các tác vụ tắt —
hãy triển khai `OnDestroy` (`onDestroy()` / `dispose()` / `@PreDestroy`) trên
các provider, và `onStop(app)` trên các lớp `@Module` (hoặc `app.onStop(...)`) cho
công việc dừng ở cấp độ module. (Nexus DI gọi `onDestroy()` / `dispose()` trên
các provider `@Injectable()` / `@Service()`, chứ không gọi `onStop()`, và nếu một provider
định nghĩa cả `dispose()` lẫn `onDestroy()`, thì chỉ có `dispose()` được chạy.)

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnDestroy {
  async onDestroy() {
    await this.queue.drain();
    await this.metrics.flush();
  }
}
```

Bộ điều phối tắt sẽ xả các tác vụ Netron đến, chạy các hook `app.onStop()`
và các tác vụ tắt tùy chỉnh, giải phóng các thực thể provider DI (`onDestroy` /
`dispose`) và chạy các hook `onStop` / `onDestroy` của module theo thứ tự phụ thuộc
ngược, sau đó thực thi cơ chế đảm bảo thoát cưỡng bức cuối cùng.

## Kích hoạt tắt ứng dụng {#triggering-shutdown}

| Nguồn                      | Tác động                                                    |
| -------------------------- | ----------------------------------------------------------- |
| `await app.stop()`         | Theo chương trình; lý do = `ShutdownReason.Manual`          |
| `SIGTERM`                  | Dừng chuẩn từ orchestrator; lý do = `SIGTERM`               |
| `SIGINT`                   | Ctrl-C; lý do = `SIGINT`                                    |
| `SIGHUP`                   | Tải lại; lý do = `SIGHUP`                                   |
| Ngoại lệ chưa được bắt     | lý do = `UncaughtException`                                 |
| Promise rejection chưa xử lý | lý do = `UnhandledRejection`                              |

Các lý do (từ enum `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Các tùy chọn của `app.stop()` {#appstop-options}

`IShutdownOptions` là `{ timeout?, drainTimeout?, force?, graceful?, signal? }`
(`drainTimeout` mặc định là `TITAN_DRAIN_TIMEOUT_MS` khi được thiết lập):

```typescript
await app.stop({
  timeout:      10_000, // override gracefulShutdownTimeout for this call
  drainTimeout: 5_000,  // bound inbound Netron drain wait
  force:        false,  // true → swallow hook/task/module errors, push to Stopped
  graceful:     true,   // false → a module-stop error aborts (unless force)
});
```

Lời gọi trực tiếp `app.stop()` luôn báo cáo `ShutdownReason.Manual` tới
các trình xử lý tác vụ tắt và sự kiện `ShutdownComplete`. Các biến thể lý do
khác (`SIGTERM`, `Maintenance`, …) đến từ luồng tín hiệu/chương trình gọi tới
điểm vào nội bộ `shutdown(reason)`, chứ không đến từ trường `reason` trên
`stop()`.

Khi gọi trực tiếp `app.stop({ timeout })` với một giá trị `timeout` dương hữu hạn
và `force` không được đặt hoặc là `false`, Titan sẽ tính một hạn chót đơn điệu duy nhất
(`performance.now() + timeout`) và chia sẻ quỹ thời gian còn lại đó cho mọi
pha dừng an toàn: xả lưu lượng Netron đến, các hook dừng theo thứ tự ngược (giới hạn ở
`Math.min(remaining, hook.timeout)`), các tác vụ tắt của người dùng, giải phóng thực thể DI,
`onStop` và `onDestroy` của module, dừng tầng truyền tải Netron, các trình xử lý dọn dẹp và
lượt xả logger cuối cùng. Việc chặn event-loop đồng bộ làm cạn kiệt hạn chót sẽ được
phát hiện ngay khi quyền điều khiển trả về; các lỗi quá hạn trong quá trình giải phóng
container, dọn dẹp module, dừng Netron hoặc dọn dẹp sẽ thoát ra ngoài thay vì
bị nuốt mất, và các trình xử lý dọn dẹp sau đó sẽ không được khởi chạy. Việc truyền `force: true`
sẽ giữ lại cơ chế timeout nỗ lực tối đa theo từng bước. Việc tắt theo tín hiệu tiếp tục sử dụng
`gracefulShutdownTimeout` (mặc định `30_000` ms).

## Xả các tác vụ Netron đang xử lý {#draining-netron-work}

Trước khi giải phóng provider, cổng tiếp nhận sẽ từ chối các lời gọi mới, thao tác đọc/ghi thuộc tính và các tác vụ Netron mới với mã lỗi `SHUTTING_DOWN`. Các tác vụ đã được tiếp nhận vẫn tiếp tục được tính cho đến khi kết quả hoặc lỗi của chúng được ghi ra tầng truyền tải. Quá trình xả có thời hạn; nó không thể hứa hẹn hoàn thành một thao tác kéo dài hơn thời gian tắt.

Nếu kết nối bị ngắt trước, các bên gọi đang chờ sẽ nhận `TransportLostError` kèm ID gói tin thay vì phải đợi hết thời gian chờ của yêu cầu. Một phản hồi bị mất không cho biết liệu thao tác ghi dữ liệu đã được cam kết hay chưa. Netron không tự động phát lại yêu cầu đó. Hãy đối soát theo ID thao tác hoặc trạng thái, và chỉ thử lại theo hợp đồng lũy đẳng (idempotency) do ứng dụng định nghĩa.

Việc dừng Netron cũng hủy bỏ các quá trình bắt tay chưa hoàn tất và các bộ hẹn giờ kết nối lại. Các luồng dữ liệu dài hạn và đăng ký sự kiện thuộc về kết nối ban đầu của chúng và phải được mở lại một cách tường minh; hãy sử dụng nhật ký bền vững (durable journal) hoặc outbox khi thông điệp phải tồn tại qua kết nối đó.

## Tác vụ tắt ứng dụng tùy chỉnh {#custom-shutdown-tasks}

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

`ShutdownPriority` là một enum số (giá trị nhỏ hơn = chạy trước):
`First (0)`, `VeryHigh (10)`, `High (20)`, `AboveNormal (30)`,
`Normal (50)`, `BelowNormal (70)`, `Low (80)`, `VeryLow (90)`,
`Last (100)`.

### Hoàn tất và thời hạn xử lý {#completion-and-deadlines}

Một trình xử lý tắt bị reject được coi là đã kết thúc. Nếu nó không mang tính trọng yếu (noncritical), Titan sẽ ghi nhận
lỗi của nó và tiếp tục dọn dẹp. Một trình xử lý hết thời hạn có thể vẫn đang
ghi dữ liệu hoặc sử dụng các thành phần phụ thuộc. Kết quả đó là quá trình tắt chưa hoàn tất, ngay cả khi
`critical` là false: các tác vụ tiếp theo và các pha giải phóng sẽ không bắt đầu, và quá trình
tắt sẽ reject với lỗi `LifecycleTimeoutError`. Một bộ điều khiển độc lập sẽ thoát
với mã thoát khác 0. Các pha thất bại sẽ không phát ra sự kiện `phase-finish`.

Các tác vụ song song đã được tiếp nhận sẽ được chờ hoàn tất trong phạm vi ngân sách thời gian của pha. Các tác vụ
tuần tự nhận trực tiếp ngân sách thời gian còn lại của pha (được giới hạn bởi bất kỳ timeout tác vụ nào
ngắn hơn) bằng cách đo thời gian đơn điệu `performance.now()`; nếu ngân sách thời gian của pha hết
trước khi một tác vụ tuần tự bắt đầu, `LifecycleController` sẽ phát sự kiện `phase-timeout`
không có `taskName` và ném ra `LifecycleTimeoutError`, đồng thời việc chặn đồng bộ vượt quá
giới hạn của tác vụ cũng được báo cáo tương tự khi kết thúc. Các lỗi trọng yếu
giữ nguyên nguyên nhân của chúng; nhiều lỗi sẽ được tổng hợp lại. Application
sử dụng cùng một kết quả từ bộ điều khiển, không cần bộ hẹn giờ thứ hai hay suy luận từ
các sự kiện telemetry. Bên gọi nhận được cùng một hợp đồng hoàn tất cho dù họ sử dụng
bộ điều khiển độc lập hay các tác vụ tắt của Application.

Thời hạn xử lý không thể chấm dứt mã JavaScript tùy ý hoặc rút lại một thao tác ghi từ xa.
Các máy chủ nhúng phải coi việc tắt chưa hoàn tất là một lỗi và tránh tái sử dụng hoặc
giải phóng các tài nguyên mà tác vụ chưa hoàn thành có thể vẫn đang truy cập. Chính sách ép buộc dừng
tường minh tách biệt với việc hoàn tất an toàn. Không thử lại một tác động nghiệp vụ đã quá hạn
mà không có bằng chứng từ bên nhận hoặc hợp đồng lũy đẳng.

## `LifecycleController` độc lập (`@omnitron-dev/titan/lifecycle`) {#standalone-lifecycle-controller}

Các script và tiến trình worker không khởi động một `Application` Titan đầy đủ có thể sử dụng
trực tiếp cùng bộ điều phối tắt theo pha từ `@omnitron-dev/titan/lifecycle`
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

Hãy sử dụng `setExitOverride(fn)` trong các bài kiểm thử để `LifecycleController` báo cáo mã thoát của nó
thay vì chấm dứt tiến trình chạy kiểm thử.

### Kiểm soát tác vụ đã chuẩn bị (`PreparedWork`) {#prepared-work-gating}

`@omnitron-dev/titan/lifecycle` cũng xuất ra `PreparedWork` và
`PreparedOperation` để kiểm soát các tác vụ nền có hiệu ứng phụ phía sau trạng thái sẵn sàng của thế hệ phục vụ đã được xác minh
(được sử dụng bởi hook tiến trình `activation: 'after-ready'` của Omnitron là `hooks.prepare(app, signal)`):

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
`PreparedOperation` được trả về (`operationId`, `claim`, `activate`, `drain`), và
tự động xả khi gặp lỗi. Hãy gọi `await work.claim()` trước
`await work.activate()` để chỉ thế hệ phục vụ đã được xác nhận mới kích hoạt
thao tác đó (các lời gọi RPC lặp lại sẽ nhập chung vào cùng một kết quả), và gọi
`await work.drain()` trước khi giải phóng provider để các tác vụ đã chuẩn bị hoặc đang hoạt động
kết thúc gọn gàng trong quá trình tắt.

## Cơ chế đảm bảo thoát cưỡng bức {#the-hard-exit-guarantee}

Bộ điều phối chạy một bộ hẹn giờ giám sát (watchdog timer) cho toàn bộ quá trình tắt:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Nếu bộ hẹn giờ kích hoạt trước khi quá trình tắt hoàn tất, tiến trình sẽ thoát
với mã khác 0. Một trình xử lý hoạt động sai cách không thể giữ tiến trình
sống mãi mãi.

> **Tại sao điều này quan trọng.** Chỉ cần một lệnh `await db.disconnect()` bị treo
> do kết nối ở trạng thái đóng một nửa (half-closed) cũng có thể làm bế tắc toàn bộ
> tiến trình. Trong môi trường production, điều này khiến vòng lặp khởi động lại của orchestrator
> bị đình trệ; quá trình triển khai bị treo; kỹ sư trực chiến bị báo động. Thoát cưỡng bức
> tốt hơn hẳn: một lần thoát bị ép buộc có thể phục hồi được, còn việc bị treo vô thời hạn
> thì không.

## Tắt cơ chế tự động gắn trình xử lý {#disabling-auto-binding}

Nếu bạn nhúng Titan vào bên trong một tiến trình Node.js lớn hơn (bộ khung kiểm thử,
một framework khác, một Electron renderer), hãy đặt `processHandlers: false` để Titan
không gắn các trình xử lý `SIGTERM` / `SIGINT` / `SIGHUP` hoặc trình xử lý lỗi nghiêm trọng (bạn sẽ tự gọi
`app.stop()`). `disableGracefulShutdown: true` là một tùy chọn riêng biệt: nó chỉ
bỏ qua việc khởi tạo sẵn các tác vụ tắt mặc định của Titan (`flushLogs` và `StateSave`).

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

| Sự kiện                              | Dữ liệu kèm theo                              |
| ------------------------------------ | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`     | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                 |
| `ApplicationEvent.ShutdownTaskError` | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`  | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`     | `{ reason, error }`                           |

Thời gian theo từng pha đi qua `ApplicationEvent.LifecyclePhaseEvent`
(một `LifecyclePhaseEvent` chứa `phase`, `kind` và các trường thời gian), đây
là nơi phù hợp để ghi nhận biểu đồ phân bố thời lượng. Đăng ký theo dõi trong môi trường production để ghi lại
kết quả tắt ứng dụng:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.recordTyped('counter', 'app_shutdown_total', {
    app:     'my-api',
    reason,
    success: String(success),
  }, 1);
});
```

## Các mẫu thiết kế cần tránh {#anti-patterns}

- **Tác vụ chạy dài bên ngoài `onStop`/`onDestroy`.** Bất kỳ thứ gì
  cần dọn dẹp khi tắt ứng dụng đều phải được gắn qua các giao diện vòng đời,
  không được khởi chạy bằng `setTimeout`.
- **Bắt lỗi trong các tác vụ tắt rồi tiếp tục như bình thường.** Một tác vụ
  thất bại cần phải báo lỗi (và để bộ điều phối tiếp tục xử lý hoặc leo thang),
  không được âm thầm nuốt lỗi. Bộ điều phối vốn đã cô lập các lỗi đó.
- **Tạo mới tác vụ bất đồng bộ trong lúc tắt.** Framework không thể chờ
  những promise mà bạn không trả về. Nếu bạn gọi `setTimeout` cho một việc gì đó
  trong quá trình tắt, nó sẽ bị chấm dứt khi thoát cưỡng bức.
- **Mã đồng bộ chặn event-loop quá lâu.** Bộ điều phối chỉ có thể áp đặt timeout
  đối với tác vụ bất đồng bộ. Một vòng lặp CPU đồng bộ kéo dài 30 giây sẽ không bị ngắt.
