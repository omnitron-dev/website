---
sidebar_position: 3
id: "vi/titan/recipes/worker-fleet"
slug: "/vi/docs/titan/recipes/worker-fleet"
title: "Cụm worker"
description: "Xử lý tác vụ nền trên nhiều pod — trình quản lý tiến trình, khóa phân tán, bộ lập lịch, chỉ số."
locale: "vi"
canonicalId: "titan/recipes/worker-fleet"
canonicalSha256: "dccf9408940b1294"
---

# Cụm worker {#worker-fleet}

Sử dụng cơ chế điều phối của bộ lập lịch, lease Redis và các worker được giám sát để xử lý công việc nền.
Một lease chỉ điều phối một khung thời gian; nó không đảm bảo tác động nghiệp vụ chỉ xảy ra đúng một lần (exactly-once). Hãy lưu trữ trạng thái lũy đẳng (idempotency) và hoàn tất ngay tại kho dữ liệu sở hữu thao tác đó.

## Cấu trúc tổng thể {#shape}

- `titan-scheduler` đăng ký và thực thi các handler theo cron, interval và timeout.
- `titan-lock` có thể cung cấp lease điều phối cho từng lần kích hoạt của bộ lập lịch.
- `titan-pm` tạo các worker hoặc pool được giám sát thông qua các lời gọi API tường minh.
- `titan-metrics` ghi nhận các công việc được gắn đo lường tường minh và truy vấn lịch sử đã lưu.

Hãy đăng ký các handler ở mỗi lần khởi động. Trạng thái bộ lập lịch được tuần tự hóa không thể tái tạo lại các closure hàm tùy ý. Việc khởi động lại tiến trình có thể làm gián đoạn một job đã được tiếp nhận.

## Kiến trúc {#architecture}

```mermaid
flowchart TB
  subgraph "Pod A"
    SchedA[titan-scheduler<br/>cron tick]
    SchedA --> WL_A{distributed lock?}
    WL_A -- acquired --> RunA[run job]
    WL_A -- held --> SkipA[skip]
    RunA --> PoolA[titan-pm worker pool]
    PoolA --> WorkerA1[Worker]
    PoolA --> WorkerA2[Worker]
  end

  subgraph "Pod B"
    SchedB[titan-scheduler<br/>cron tick]
    SchedB --> WL_B{distributed lock?}
    WL_B -- held --> SkipB[skip]
  end

  WL_A -.atomic.-> Redis[(Redis)]
  WL_B -.atomic.-> Redis
  RunA --> Metrics[titan-metrics]
  Health[titan-health] -.indicators.-> Redis
```

## `AppModule` {#appmodule}

```typescript
import { Module } from '@omnitron-dev/titan';
import { TitanRedisModule } from '@omnitron-dev/titan-redis';
import { TitanLockModule, LOCK_SERVICE_TOKEN, type IDistributedLockService }
  from '@omnitron-dev/titan-lock';
import { SchedulerModule } from '@omnitron-dev/titan-scheduler';
import { ProcessManagerModule } from '@omnitron-dev/titan-pm';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    TitanRedisModule.forRoot({ config: { url: process.env.REDIS_URL } }),
    TitanLockModule.forRoot({ keyPrefix: 'worker-locks', defaultTtl: 60_000 }),
    SchedulerModule.forRootAsync({
      inject: [LOCK_SERVICE_TOKEN],
      useFactory: (lockProvider: IDistributedLockService) => ({
        enabled: true,
        timezone: 'UTC',
        distributed: { enabled: true, lockTTL: 60_000 },
        lockProvider,
        shutdownTimeout: 30_000,
      }),
    }),
    ProcessManagerModule.forRoot({ isolation: 'worker', handleSignals: false }),
    TitanMetricsModule.forRoot({ appName: 'worker-fleet', storage: { type: 'memory' } }),
  ],
})
export class AppModule {}
```

Thêm các provider cho job của bạn vào một feature module hoặc dùng `SchedulerModule.forFeature([...])`.
Ví dụ này cố ý sử dụng lịch sử chỉ số lưu tạm trong bộ nhớ: SQL cần có adapter/connection/schema được khai báo tường minh. Cơ chế lưu bền vững của bộ lập lịch trên Redis cũng cần một provider được khởi tạo tường minh và không biến các handler thành durable workflow.

## Tác vụ lập lịch có điều phối {#a-scheduled-task-exactly-once}

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { Schedulable, Cron, CronExpression } from '@omnitron-dev/titan-scheduler';

@Injectable()
@Schedulable()
class CleanupTasks {
  @Cron(CronExpression.EVERY_HOUR, { name: 'cleanup:hourly', timezone: 'UTC' })
  async hourlyCleanup() {
    await deleteExpiredRecords(); // application operation with idempotent effects
  }
}
```

Với `distributed.enabled` và `lockProvider` được cấu hình như trên, các lần kích hoạt theo lịch sẽ cạnh tranh một khóa được suy xuất từ tên job và khung thời gian. Bộ lập lịch giữ lease đó cho đến khi hết TTL thay vì giải phóng ngay sau khi một handler chạy nhanh kết thúc. Một `@WithDistributedLock` thông thường sẽ giải phóng khóa khi hàm trả về, nên một pod đến sau có thể chiếm được khóa và chạy lại trong cùng giờ đó. Cả hai cách đều không đảm bảo exactly-once: tình trạng tạm dừng tiến trình, hết hạn TTL, side effect thất bại và việc pod giữ khóa bị sập vẫn đòi hỏi logic khôi phục. Lời gọi `triggerJob` thủ công sẽ bỏ qua cơ chế điều phối kích hoạt theo lịch.

## Một worker pool cho tác vụ nặng CPU {#a-cpu-bound-worker-pool}

Hãy tạo pool một lần và tái sử dụng xuyên suốt các request. Bản thân pool chính là service proxy; hãy gọi phương thức public của worker trực tiếp trên nó:

```typescript
import { Process, Public, ProcessManager } from '@omnitron-dev/titan-pm';

@Process({ name: 'calculation-worker' })
export class CalculationWorker {
  @Public()
  sumSquares(limit: number): number {
    if (!Number.isInteger(limit) || limit < 0 || limit > 100_000) {
      throw new RangeError('limit must be an integer from 0 to 100000');
    }
    let total = 0;
    for (let i = 0; i < limit; i++) total += i * i;
    return total;
  }
}

export async function createCalculationPool(pm: ProcessManager) {
  return pm.pool(CalculationWorker, { size: 2 });
}
```

Đặt các lớp worker trong những module có thể import được theo đúng [yêu cầu về entry-point của PM](../modules/pm.mdx). Host sẽ ngừng tiếp nhận tác vụ mới và chờ `pm.shutdown()` hoàn tất trong khi các dependency vẫn còn khả dụng. `ProcessManagerModule` không tự cài đặt cầu nối tắt tiến trình đó; `handleSignals: true` là một tùy chọn bật riêng biệt. Không tạo mới một pool cho mỗi request.

## Lưu ý khi kết nối liên module {#cross-module-wiring-notes}

| Vấn đề | Hành vi bắt buộc |
| --- | --- |
| Điều phối bộ lập lịch | Cung cấp lock provider và bật chế độ phân tán; chỉ riêng kết nối Redis là không đủ |
| Khôi phục handler | Đăng ký các handler có thể gọi được ở mỗi lần khởi động; cơ chế lưu bền vững không thể khôi phục closure |
| Tác động nghiệp vụ | Lưu trạng thái lũy đẳng/hoàn tất trong transaction; quyền giữ lease không phải là biên nhận hoàn thành |
| Tắt PM | Host chờ `shutdown`; các signal handler là tùy chọn bật thêm |
| Giới hạn tài nguyên | Kiểm chứng cơ chế thực thi của spawner được chọn; `resources.maxCpu` không phải là một cài đặt hạn mức CPU |
| Chỉ số (Metrics) | Cung cấp các nhãn `app` tùy chỉnh và gắn đo lường tường minh; cấu hình adapter SQL để lưu bền vững |

## Danh sách kiểm tra trước khi chạy production {#production-checklist}

- Kiểm thử luồng kích hoạt theo lịch trên các node cạnh tranh nhau, bao gồm cả trường hợp node giữ lease bị treo.
- Kiểm chứng khả năng khôi phục sau khi khởi động lại và tính lũy đẳng của chính thao tác nghiệp vụ.
- Đăng ký lại các handler khi khởi động và quan sát để chắc chắn các job kỳ vọng đã được phát hiện.
- Tái sử dụng các pool, ngừng tiếp nhận tác vụ mới, chờ PM shutdown rồi mới đóng các kết nối dùng chung.
- Kiểm chứng lịch sử chỉ số qua các bước ghi nhận, đẩy xuống lưu trữ (flush) và truy vấn; kiểm tra lỗi hoặc mất dữ liệu lưu trữ.
- Thiết lập giới hạn tài nguyên ở mức host/container tại những nơi cần hạn mức của hệ điều hành.

## Xem thêm {#see-also}

- [`titan-scheduler`](../modules/scheduler.mdx) — tài liệu tham chiếu đầy đủ về bộ lập lịch
- [`titan-lock`](../modules/lock.mdx) — ngữ nghĩa của khóa phân tán
- [`titan-pm`](../modules/pm.mdx) — tài liệu tham chiếu đầy đủ về trình quản lý tiến trình
- [Khả năng phục hồi / Thử lại](../resilience/retry.md) — kết hợp với cơ chế thử lại cho các lỗi tạm thời
