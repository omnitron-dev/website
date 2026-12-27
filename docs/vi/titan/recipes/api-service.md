---
sidebar_position: 2
id: "vi/titan/recipes/api-service"
slug: "/vi/docs/titan/recipes/api-service"
title: "Ngăn xếp dịch vụ API"
description: "Kết hợp hạ tầng API với các ranh giới rõ ràng cho xác thực, bộ nhớ đệm, kiểm tra sức khỏe và đo lường."
locale: "vi"
canonicalId: "titan/recipes/api-service"
canonicalSha256: "c99eacfb70c5a8b5"
---

# Ngăn xếp dịch vụ API {#api-service-stack}

Hướng dẫn này kết hợp các provider cho một ứng dụng API. Việc import các module
không tự động mở một HTTP server, cấp quyền cho các request hay gắn đo lường cho mọi phương thức.
Ứng dụng phải tự kết nối các provider đó vào các luồng dịch vụ và truyền tải của mình.

## Cấu trúc tổng quan {#shape}

| Yêu cầu | Ranh giới triển khai |
| --- | --- |
| Xác thực | Cấu hình xác thực Netron và phân quyền ứng dụng; `titan-auth` cung cấp các thành phần xác minh cơ bản |
| Cơ sở dữ liệu | Cung cấp kết nối, schema và chính sách repository |
| Bộ nhớ đệm | Bắt đầu với bộ nhớ đệm cục bộ; L2 dùng chung yêu cầu một `IL2CacheAdapter` |
| Giới hạn tần suất | Kiểm tra khóa được tạo từ danh tính người gọi đã xác minh; bộ lưu trữ dùng chung phải thực sự được kết nối |
| Kiểm tra sức khỏe | Đăng ký các bộ chỉ báo phụ thuộc và mở công khai mọi route kiểm tra HTTP một cách tường minh |
| Chỉ số đo lường | Ghi nhận các quan sát của ứng dụng và chọn nơi lưu trữ lịch sử; đầu ra dạng văn bản tùy chọn được xử lý riêng |

## Kiến trúc {#architecture}

```mermaid
flowchart LR
  Client[Client] --> Boundary[Configured Netron authentication]
  Boundary --> API[Application authorization and service methods]
  API --> Limit[RateLimitService]
  API --> Cache[Local cache]
  API --> DB[DatabaseManager and repositories]
  API --> Metrics[MetricsService]
  Limit --> Redis[(Configured Redis client)]
  DB --> PG[(PostgreSQL)]
  Metrics --> History[(Selected metric history store)]
  Probe[Application HTTP probe route] --> Health[HealthService indicators]
```

Ứng dụng triển khai các luồng đi từ bước xử lý request tới giới hạn tần suất,
bộ nhớ đệm và chỉ số đo lường. Hãy cấu hình các bộ chỉ báo sức khỏe cho những thành phần phụ thuộc mà chính sách sẵn sàng
yêu cầu; việc import module không tự động đăng ký mọi thành phần phụ thuộc.

## `AppModule` {#appmodule}

Cấu hình provider này giả định PostgreSQL và Redis đã sẵn sàng. Nó sử dụng
bộ nhớ đệm trong bộ nhớ và lịch sử chỉ số để vòng đời của chúng được kiểm soát tường minh.

```typescript
import { Module } from '@omnitron-dev/titan';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';
import { TitanRedisModule } from '@omnitron-dev/titan-redis';
import { TitanDatabaseModule } from '@omnitron-dev/titan-database';
import { TitanCacheModule } from '@omnitron-dev/titan-cache';
import { TitanRateLimitModule } from '@omnitron-dev/titan-ratelimit';
import { TitanHealthModule } from '@omnitron-dev/titan-health';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    LoggerModule.forRoot({ level: 'info', redact: ['password', 'token'] }),
    TitanRedisModule.forRoot({
      config: { host: 'localhost', port: 6379, db: 0 },
    }),
    TitanDatabaseModule.forRoot({
      connection: {
        dialect: 'postgres',
        connection: process.env.DATABASE_URL!,
      },
    }),
    TitanCacheModule.forRoot({ maxSize: 5_000, defaultTtl: 60, evictionPolicy: 'lru' }),
    TitanRateLimitModule.forRoot({
      storageType: 'redis',
      strategy: 'sliding-window',
      defaultLimit: 100,
      defaultWindowMs: 60_000,
    }),
    TitanHealthModule.forRoot({
      enableMemoryIndicator: true,
      enableEventLoopIndicator: true,
      timeout: 3_000,
    }),
    TitanMetricsModule.forRoot({
      appName: 'my-api',
      collection: { process: true, system: false, interval: 10_000 },
      storage: { type: 'memory', batchSize: 500, flushInterval: 10_000 },
    }),
  ],
})
export class AppModule {}
```

Hãy kiểm tra tính hợp lệ của các cấu hình bắt buộc trước khi khởi động. Đăng ký các service provider
của ứng dụng và cấu hình [xác thực Netron](../netron/authentication.md)
trước khi mở listener. Xem [auth](../modules/auth.mdx) để biết cấu hình
xác minh; chỉ riêng việc import module đó sẽ không tự động xác thực các lời gọi Netron.

Factory giới hạn tần suất sử dụng dịch vụ Redis mặc định. Nếu không thể lấy được
client, factory có thể chuyển về dùng bộ nhớ, vì vậy hãy xác minh bộ lưu trữ được chọn trong
ứng dụng đang chạy. Tên Redis không tự động gán client cho các module
khác. Thêm tính năng lưu trữ chỉ số vào SQL bằng [hợp đồng storage adapter](../modules/metrics.mdx#storage-and-commit-boundaries).

## Một `@Service` điển hình {#a-typical-service}

Một dịch vụ có thể khởi tạo reader này một lần và gọi nó sau bước phân quyền và giới hạn
tần suất. Bên gọi sẽ cung cấp bộ nhớ đệm, metrics provider và thao tác tra cứu repository;
helper này là mã nguồn của ứng dụng, không phải export từ Titan.

```typescript
import { createCacheGetOrSet, type ICache } from '@omnitron-dev/titan-cache';
import type { IMetricsService } from '@omnitron-dev/titan-metrics';

export function createCachedReader<T>(
  cache: ICache<T>,
  metrics: IMetricsService,
  load: (id: string) => Promise<T>,
) {
  const getOrSet = createCacheGetOrSet(cache);
  return async (id: string): Promise<T> => {
    const started = performance.now();
    const labels = { app: 'my-api', operation: 'read' };
    try {
      return await getOrSet(`record:${id}`, () => load(id), { ttl: 60 });
    } finally {
      metrics.recordTyped('histogram', 'api_read_duration_seconds', labels,
        (performance.now() - started) / 1000);
    }
  };
}
```

Đối với các kết quả phụ thuộc vào tenant, hãy đưa tenant đã được xác minh vào trong khóa và thực thi
chính sách truy cập của repository trước khi trả về dữ liệu. Không lưu vào bộ nhớ đệm một kết quả dưới
khóa dùng chung bởi các bên gọi có phạm vi hiển thị khác nhau. Hãy vô hiệu hóa các khóa bị ảnh hưởng sau
một thao tác ghi thành công. Helper này chỉ gộp các lượt tải đồng thời trong phạm vi instance của chính helper đó;
nó không phải là một giao dịch phân tán hay một sổ cái đảm bảo tính lũy đẳng.

`recordTyped` cập nhật registry và đưa một mẫu lịch sử vào hàng đợi. Ngược lại, `@Metrics`
yêu cầu `attachMetricsService(instance, service)` và chỉ cập nhật registry.
Không có đường dẫn nào trong hai cách này được `collection.rpc` tự động cài đặt.

## Lưu ý kết nối giữa các module {#cross-module-wiring-notes}

| Vấn đề | Kết nối bắt buộc |
| --- | --- |
| Bộ nhớ đệm dùng chung | Triển khai/cung cấp `IL2CacheAdapter`; một client `ioredis` thô không đáp ứng hợp đồng cache adapter |
| Kiểm tra sức khỏe cơ sở dữ liệu | Cung cấp `execute`, `raw` hoặc `query` thông qua một adapter; không thể truyền trực tiếp một đối tượng Kysely |
| Kiểm tra sức khỏe Redis | Truyền tường minh client đã chọn vào bộ chỉ báo |
| Thu hồi JWT | Thời hạn hết hạn của cache xác minh không phải là thu hồi token; hãy triển khai riêng chính sách thu hồi/phiên làm việc bắt buộc |
| Decorator xác thực phương thức | `@RequireAuth` cần `__authMiddleware__` và một tham số giống request có chứa headers; các tham số RPC tùy ý không cung cấp ngữ cảnh đó |
| Decorator giới hạn tần suất | Phân giải `__rateLimitService__` hoặc dịch vụ đã cấu hình trong ngữ cảnh; nếu thiếu dịch vụ, lời gọi sẽ được cho phép đi qua. Hãy dùng danh tính đã xác minh cho khóa |
| Các endpoint kiểm tra sức khỏe | `HealthService` cung cấp kết quả; các route của ứng dụng chọn mã trạng thái HTTP, quyền truy cập và chính sách liveness/readiness |
| Dọn dẹp | Dừng các producer và chờ hoàn tất lưu trữ; gọi tường minh hàm dọn dẹp theo yêu cầu của [hợp đồng vòng đời](../modules/lifecycle-reference.mdx) |

## Danh sách kiểm tra trước khi chạy production {#production-checklist}

- Xác minh luồng client đã xác thực và việc từ chối các thao tác không được phép.
- Kiểm thử các tình huống cache miss, ghi dữ liệu, vô hiệu hóa cache và tách biệt dữ liệu theo tenant thông qua dịch vụ.
- Xác minh giới hạn tần suất trên nhiều instance ứng dụng bằng backend dùng chung thực tế.
- Đăng ký và kiểm thử các bộ chỉ báo sức khỏe cho thành phần phụ thuộc; không đánh dấu trạng thái sẵn sàng chỉ dựa trên kiểm tra bộ nhớ.
- Ghi nhận, đẩy dữ liệu (flush) và truy vấn một chỉ số đã biết; lịch sử lưu trong bộ nhớ sẽ mất khi khởi động lại.
- Kiểm thử quá trình tắt và khôi phục bằng bộ lưu trữ và các đối tượng quản lý kết nối đã chọn.

Không có HTTP listener `/metrics`, `/healthz` hay `/readyz` tích hợp sẵn trong các
module này. Hãy mở và bảo mật các route mà môi trường triển khai thực sự cần.

## Xem thêm {#see-also}

- [Đội worker](./worker-fleet.md) — khi khối lượng công việc là các tác vụ
  bất đồng bộ, không phải các handler xử lý request
- [Ngăn xếp khả năng quan sát](./observability-stack.md) — vượt ra ngoài các chỉ số đo lường:
  trace + telemetry-relay để gửi dữ liệu xuyên pod
- [SaaS đa tenant](./multi-tenant-saas.md) — mở rộng ngăn xếp này
  với cơ chế cô lập tenant dựa trên RLS
