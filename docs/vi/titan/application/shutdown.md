---
sidebar_position: 3
id: "vi/titan/application/shutdown"
slug: "/vi/docs/titan/application/shutdown"
title: "Tắt ứng dụng an toàn"
description: "Tắt ứng dụng theo giai đoạn với đảm bảo thoát cưỡng bức."
locale: "vi"
canonicalId: "titan/application/shutdown"
canonicalSha256: "62ecab78fe7b508c"
---

# Tắt ứng dụng an toàn {#graceful-shutdown}

Các hệ thống production phải tắt một cách sạch sẽ trong ba tình huống:

1. Trình điều phối gửi `SIGTERM` (triển khai mới, thu hẹp quy mô, khởi động lại).
2. Người vận hành nhấn Ctrl-C (`SIGINT`).
3. Trình giám sát tiến trình gửi tín hiệu tải lại (`SIGHUP`).

Titan xử lý cả ba tình huống bằng một bộ điều phối tắt theo giai đoạn đảm bảo thoát cưỡng bức trong phạm vi `gracefulShutdownTimeout`, bất kể các tác vụ đang xử lý dở dang.

## Tắt ứng dụng dựa trên hook {#hook-driven-shutdown}

Đối với hầu hết các provider, bạn không đăng ký tác vụ tắt trực tiếp — bạn triển khai `OnStop` và/hoặc `OnDestroy`:

```typescript
@Service({ name: 'Orders' })
export class OrdersService implements OnStop, OnDestroy {
  async onStop()    { await this.queue.drain(); }
  async onDestroy() { await this.metrics.flush(); }
}
```

Bộ điều phối tắt chạy `onStop` theo thứ tự phụ thuộc ngược, sau đó chạy `onDestroy` theo cùng thứ tự đó, rồi đưa ra đảm bảo thoát cưỡng bức cuối cùng.

## Kích hoạt quá trình tắt {#triggering-shutdown}

| Nguồn                        | Tác động                                                   |
| ---------------------------- | ---------------------------------------------------------- |
| `await app.stop()`           | Theo lập trình; lý do = `ShutdownReason.Manual`            |
| `SIGTERM`                    | Lệnh dừng tiêu chuẩn từ orchestrator; lý do = `SIGTERM`    |
| `SIGINT`                     | Ctrl-C; lý do = `SIGINT`                                   |
| `SIGHUP`                     | Tải lại; lý do = `SIGHUP`                                  |
| Ngoại lệ chưa được bắt       | lý do = `UncaughtException`                                |
| Promise bị reject chưa xử lý | lý do = `UnhandledRejection`                               |

Các lý do (từ enum `ShutdownReason`): `Manual`, `SIGTERM`, `SIGINT`,
`SIGHUP`, `Signal`, `UncaughtException`, `UnhandledRejection`,
`Timeout`, `Error`, `Reload`, `Upgrade`, `Maintenance`.

## Các tùy chọn của `app.stop()` {#appstop-options}

`IShutdownOptions` là `{ timeout?, force?, graceful?, signal? }`:

```typescript
await app.stop({
  timeout:  10_000,   // override gracefulShutdownTimeout for this call
  force:    false,    // true → swallow hook/task/module errors, push to Stopped
  graceful: true,     // false → a module-stop error aborts (unless force)
});
```

Lệnh gọi trực tiếp `app.stop()` luôn báo cáo `ShutdownReason.Manual` cho các handler tác vụ tắt và sự kiện `ShutdownComplete`. Các biến thể lý do (`SIGTERM`, `Maintenance`, …) đến từ luồng tín hiệu hoặc lập trình gọi tới điểm vào nội bộ `shutdown(reason)`, chứ không phải từ trường `reason` trên `stop()`.

Khi gọi trực tiếp `app.stop({ timeout })` với giá trị `timeout` dương hữu hạn và `force` không được thiết lập hoặc bằng `false`, Titan tính toán một hạn chót đơn điệu duy nhất (`performance.now() + timeout`) và chia sẻ quỹ thời gian còn lại đó cho mọi giai đoạn dừng tuần tự: rút cạn Netron chiều đến, các stop hook theo thứ tự ngược (giới hạn ở `Math.min(remaining, hook.timeout)`), các tác vụ tắt của người dùng, hủy các instance DI, `onStop` và `onDestroy` của module, dừng transport Netron, các handler dọn dẹp và lượt xả logger cuối cùng. Tình trạng chặn event-loop đồng bộ làm cạn kiệt hạn chót sẽ được phát hiện ngay khi luồng điều khiển quay trở lại; các lỗi quá hạn trong quá trình hủy container, tháo dỡ module, dừng Netron hoặc dọn dẹp sẽ thoát ra ngoài thay vì bị nuốt mất, và các handler dọn dẹp tiếp theo sẽ không bắt đầu. Việc truyền `force: true` giữ nguyên cơ chế timeout nỗ lực tối đa cho từng bước. Quá trình tắt do tín hiệu kích hoạt vẫn tiếp tục sử dụng `gracefulShutdownTimeout` (mặc định `30_000` ms).

## Rút cạn công việc trên Netron {#draining-netron-work}

Trước khi tháo dỡ provider, cổng chiều đến sẽ từ chối các lệnh gọi mới, thao tác đọc/ghi thuộc tính và các tác vụ Netron với mã `SHUTTING_DOWN`. Các công việc đã được tiếp nhận vẫn được giữ nguyên bộ đếm cho đến khi kết quả hoặc lỗi của chúng được ghi ra transport. Quá trình rút cạn có hạn chót; nó không thể hứa hẹn hoàn thành một thao tác có thời gian sống vượt quá quá trình tắt.

Nếu kết nối bị ngắt trước, các bên gọi đang chờ sẽ nhận được `TransportLostError` kèm ID gói tin thay vì phải đợi hết thời gian chờ của yêu cầu. Một phản hồi bị mất không cho biết liệu một thay đổi đã được ghi nhận hay chưa. Netron không tự động phát lại yêu cầu đó. Hãy đối soát theo ID thao tác hoặc trạng thái, và chỉ thử lại theo một hợp đồng lũy đẳng do ứng dụng định nghĩa.

Việc dừng Netron cũng hủy các quá trình bắt tay chưa hoàn tất và các bộ đếm thời gian kết nối lại. Các stream dài hạn và đăng ký sự kiện thuộc về kết nối ban đầu của chúng và phải được mở lại một cách tường minh; hãy sử dụng nhật ký bền vững hoặc outbox khi thông điệp phải tồn tại qua kết nối đó.

## Tác vụ tắt tùy chỉnh {#custom-shutdown-tasks}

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

### Hoàn thành và hạn chót {#completion-and-deadlines}

Một handler tắt bị reject tức là đã kết thúc. Nếu nó không phải tác vụ quan trọng, Titan ghi nhận lỗi và tiếp tục dọn dẹp. Một handler đã hết hạn chót có thể vẫn đang ghi dữ liệu hoặc sử dụng các dependency. Kết quả đó là quá trình tắt chưa hoàn chỉnh, ngay cả khi `critical` là false: các tác vụ và giai đoạn hủy tiếp theo sẽ không bắt đầu, và quá trình tắt sẽ reject với `LifecycleTimeoutError`. Một controller độc lập sẽ thoát với mã khác không. Các giai đoạn thất bại sẽ không phát sự kiện `phase-finish`.

Các tác vụ song song đã được tiếp nhận sẽ được chờ gộp trong phạm vi quỹ thời gian của giai đoạn. Các tác vụ tuần tự nhận trực tiếp quỹ thời gian còn lại của giai đoạn (được giới hạn bởi bất kỳ timeout ngắn hơn nào của tác vụ) bằng phép đo thời gian đơn điệu `performance.now()`; nếu quỹ thời gian của giai đoạn hết trước khi một tác vụ tuần tự bắt đầu, `LifecycleController` sẽ phát `phase-timeout` không có `taskName` và ném ra `LifecycleTimeoutError`, và việc chặn đồng bộ vượt quá giới hạn của tác vụ cũng được báo cáo tương tự khi kết thúc. Các lỗi nghiêm trọng giữ nguyên nguyên nhân gốc; nhiều lỗi sẽ được tổng hợp lại. Application sử dụng cùng kết quả của controller đó, không dùng bộ đếm thời gian thứ hai hay suy luận từ các sự kiện đo đạc. Các bên gọi nhận được cùng một hợp đồng hoàn thành bất kể họ sử dụng controller độc lập hay các tác vụ tắt của Application.

Hạn chót không thể chấm dứt mã JavaScript tùy ý hoặc rút lại một thao tác ghi từ xa. Các host nhúng phải coi quá trình tắt chưa hoàn chỉnh là một thất bại và tránh tái sử dụng hoặc hủy các tài nguyên mà công việc chưa hoàn thành vẫn có thể truy cập. Chính sách dừng cưỡng bức tường minh tách biệt với việc hoàn thành tuần tự. Không thử lại một hiệu ứng nghiệp vụ đã quá hạn khi chưa có bằng chứng từ bên nhận hoặc hợp đồng lũy đẳng.

## Đảm bảo thoát cưỡng bức {#the-hard-exit-guarantee}

Bộ điều phối chạy một bộ đếm thời gian giám sát cho toàn bộ quá trình tắt:

```typescript
gracefulShutdownTimeout: 30_000  // default
```

Nếu bộ đếm thời gian kích hoạt trước khi quá trình tắt hoàn tất, tiến trình sẽ thoát với mã khác không. Một handler hoạt động sai lệch không thể giữ tiến trình sống mãi mãi.

> **Tại sao điều này quan trọng.** Chỉ một lệnh `await db.disconnect()` bị treo vì kết nối ở trạng thái đóng một nửa cũng có thể làm bế tắc toàn bộ tiến trình. Trong môi trường production, điều này khiến vòng lặp khởi động lại của orchestrator bị đình trệ; quá trình triển khai bị treo; kỹ sư trực bị gọi xử lý sự cố. Thoát cưỡng bức tốt hơn hẳn: thoát bị ép buộc có thể phục hồi được, còn treo vô thời hạn thì không.

## Vô hiệu hóa tự động gắn kết {#disabling-auto-binding}

Nếu bạn nhúng Titan bên trong một tiến trình Node.js lớn hơn (bộ khung kiểm thử, một framework khác, hoặc renderer của Electron), hãy đặt `disableGracefulShutdown: true`. Titan sẽ không gắn các signal handler; bạn tự gọi `app.stop()`.

```typescript
const app = await Application.create({
  modules: [AppModule],
  disableGracefulShutdown: true,
});
```

## Khả năng quan sát {#observability}

Bộ điều phối tắt phát ra các sự kiện sau thông qua event bus của Application:

| Sự kiện                                 | Dữ liệu (Payload)                             |
| --------------------------------------- | --------------------------------------------- |
| `ApplicationEvent.ShutdownStart`        | `{ reason, details }`                         |
| `ApplicationEvent.ShutdownTaskComplete` | `{ task }`                                    |
| `ApplicationEvent.ShutdownTaskError`    | `{ task, error }`                             |
| `ApplicationEvent.ShutdownComplete`     | `{ reason, success }`                         |
| `ApplicationEvent.ShutdownError`        | `{ reason, error }`                           |

Thời gian của từng giai đoạn đi qua `ApplicationEvent.LifecyclePhaseEvent` (một `LifecyclePhaseEvent` gồm `phase`, `kind` và các trường thời gian), đây là nơi phù hợp để ghi nhận biểu đồ tần suất thời lượng. Đăng ký lắng nghe trong môi trường production để ghi lại kết quả tắt ứng dụng:

```typescript
app.on(ApplicationEvent.ShutdownComplete, ({ reason, success }) => {
  metrics.counter('app.shutdown', { reason, success: String(success) }).inc();
});
```

## Các phản mẫu {#anti-patterns}

- **Công việc chạy dài bên ngoài `onStop`/`onDestroy`.** Bất cứ thứ gì cần dọn dẹp khi tắt phải được gắn vào thông qua các interface vòng đời, không được khởi chạy bằng `setTimeout`.
- **Bắt lỗi trong tác vụ tắt rồi tiếp tục.** Một tác vụ thất bại nên báo lỗi (và để bộ điều phối tiếp tục hoặc leo thang xử lý), không âm thầm nuốt lỗi. Bộ điều phối đã tự động cô lập các lỗi rồi.
- **Tạo ra công việc bất đồng bộ mới trong khi tắt.** Framework không thể chờ các promise mà bạn không trả về. Nếu bạn gọi `setTimeout` cho việc gì đó trong quá trình tắt, nó sẽ bị ngắt khi thoát cưỡng bức.
- **Mã đồng bộ chặn kéo dài.** Bộ điều phối chỉ có thể áp dụng timeout cho công việc bất đồng bộ. Một vòng lặp CPU đồng bộ kéo dài 30 giây sẽ không bị ngắt.
