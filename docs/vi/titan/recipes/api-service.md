---
sidebar_position: 2
id: "vi/titan/recipes/api-service"
slug: "/vi/docs/titan/recipes/api-service"
title: "Ngăn xếp dịch vụ API"
description: "Kết hợp hạ tầng API với ranh giới rõ ràng cho xác thực, bộ nhớ đệm, kiểm tra tình trạng và đo lường."
locale: "vi"
canonicalId: "titan/recipes/api-service"
canonicalSha256: "b357f04172e32e06"
---

# Ngăn xếp dịch vụ API {#api-service-stack}

Hướng dẫn này kết hợp các provider cho một ứng dụng API. Việc import các module
không tự động mở máy chủ HTTP, cấp quyền cho request hay đo lường mọi phương thức.
Ứng dụng phải tự kết nối các provider đó vào tầng service và tầng truyền tải của mình.

## Cấu trúc {#shape}

| Yêu cầu | Ranh giới triển khai |
| --- | --- |
| Xác thực | Cấu hình xác thực Netron và phân quyền ứng dụng; `titan-auth` cung cấp các thành phần xác minh cơ bản |
| Cơ sở dữ liệu | Cung cấp kết nối, schema và chính sách repository |
| Bộ nhớ đệm | Bắt đầu với bộ nhớ đệm cục bộ; bộ nhớ đệm L2 dùng chung yêu cầu một `IL2CacheAdapter` |
| Giới hạn tần suất | Kiểm tra khóa được tạo từ danh tính người gọi đã xác minh; bộ lưu trữ dùng chung phải thực sự được kết nối |
| Tình trạng hệ thống | Đăng ký các chỉ báo phụ thuộc và mở các route thăm dò HTTP một cách tường minh |
| Chỉ số đo lường | Ghi nhận các quan sát của ứng dụng và chọn nơi lưu trữ lịch sử; đầu ra dạng văn bản tùy chọn được tách riêng |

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

Ứng dụng triển khai các luồng kết nối từ xử lý request đến giới hạn tần suất,
bộ nhớ đệm và chỉ số đo lường. Hãy cấu hình các chỉ báo tình trạng cho những thành phần phụ thuộc mà chính sách
readiness cần; việc import module không tự động đăng ký mọi thành phần phụ thuộc.

## `AppModule` {#appmodule}

Cấu hình provider này giả định PostgreSQL và Redis đã sẵn sàng. Nó sử dụng
bộ nhớ đệm và lịch sử chỉ số trong bộ nhớ để vòng đời của chúng được thể hiện rõ ràng.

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

Hãy xác thực các cấu hình bắt buộc trước khi khởi động. Đăng ký các service provider
của ứng dụng và cấu hình [xác thực Netron](../netron/authentication.md)
trước khi mở listener. Xem [auth](../modules/auth.mdx) để biết cách cấu hình
xác minh; chỉ import module đó thôi sẽ không tự động xác thực các lời gọi Netron.

Factory giới hạn tần suất sử dụng dịch vụ Redis mặc định khi `storageType: 'redis'`
được cấu hình. Nếu không có Titan Redis client mặc định nào được đăng ký, factory sẽ ném lỗi
(nó **không** tự động chuyển về lưu trữ trong bộ nhớ), vì vậy hãy đăng ký `TitanRedisModule` trước khi
sử dụng giới hạn tần suất dựa trên Redis. Tên Redis không tự động gán client
cho các module khác. Thêm lưu trữ chỉ số bền vững trên SQL bằng [giao ước storage adapter](../modules/metrics.mdx#storage-and-commit-boundaries).

## Một `@Service` điển hình {#a-typical-service}

Một service có thể tạo bộ đọc này một lần và gọi nó sau bước phân quyền và giới hạn
tần suất. Bên gọi cung cấp bộ nhớ đệm, provider chỉ số và hàm tra cứu repository;
helper này là mã nguồn của ứng dụng, không phải thành phần được Titan export.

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

Đối với kết quả phụ thuộc vào tenant, hãy đưa tenant đã xác minh vào trong khóa và thực thi
chính sách truy cập của repository trước khi trả về dữ liệu. Không lưu kết quả vào bộ nhớ đệm dưới
một khóa dùng chung cho các bên gọi có phạm vi hiển thị khác nhau. Hãy vô hiệu hóa các khóa bị ảnh hưởng sau
khi ghi thành công. Helper này chỉ gộp các lượt tải đồng thời trong phạm vi một thực thể helper;
nó không phải là giao dịch phân tán hay sổ cái chống trùng lặp (idempotency ledger).

`recordTyped` cập nhật registry và đưa một mẫu lịch sử vào hàng đợi. Ngược lại, `@Metrics`
yêu cầu `attachMetricsService(instance, service)` và chỉ cập nhật registry.
Không có đường dẫn nào trong hai cách này được `collection.rpc` tự động cài đặt.

## Lưu ý kết nối liên module {#cross-module-wiring-notes}

| Hạng mục | Kết nối bắt buộc |
| --- | --- |
| Bộ nhớ đệm dùng chung | Triển khai/cung cấp `IL2CacheAdapter`; một `ioredis` client thuần không đáp ứng giao ước cache adapter |
| Tình trạng cơ sở dữ liệu | Cung cấp `execute`, `raw` hoặc `query` thông qua một adapter; không thể truyền trực tiếp đối tượng Kysely |
| Tình trạng Redis | Truyền tường minh client đã chọn vào chỉ báo |
| Thu hồi JWT | Thời hạn bộ nhớ đệm xác minh không phải là thu hồi token; hãy triển khai riêng chính sách thu hồi/phiên làm việc cần thiết |
| Decorator xác thực phương thức | `@RequireAuth` cần `__authMiddleware__` và một tham số giống request có chứa headers; các tham số RPC tùy ý không cung cấp ngữ cảnh đó |
| Decorator giới hạn tần suất | Phân giải `__rateLimitService__` hoặc dịch vụ đã cấu hình trong ngữ cảnh; nếu thiếu dịch vụ thì lời gọi vẫn được phép đi qua. Hãy dùng danh tính đã xác minh làm khóa |
| Endpoint kiểm tra tình trạng | `HealthService` cung cấp kết quả; các route của ứng dụng quyết định mã trạng thái HTTP, quyền truy cập và chính sách liveness/readiness |
| Dọn dẹp tài nguyên | Dừng các producer và chờ lưu trữ bền vững hoàn tất; gọi tường minh thao tác dọn dẹp theo yêu cầu của [giao ước vòng đời](../modules/lifecycle-reference.mdx) |

## Danh sách kiểm tra cho môi trường production {#production-checklist}

- Kiểm tra luồng client đã xác thực và khả năng từ chối các thao tác không có quyền.
- Kiểm thử trường hợp hụt bộ nhớ đệm (cache miss), thao tác ghi, vô hiệu hóa khóa và tách biệt giữa các tenant thông qua service.
- Kiểm tra giới hạn tần suất trên nhiều thực thể ứng dụng bằng backend dùng chung thực tế.
- Đăng ký và kiểm thử các chỉ báo tình trạng phụ thuộc; không đánh dấu trạng thái sẵn sàng (readiness) chỉ dựa vào kiểm tra bộ nhớ.
- Ghi nhận, đẩy dữ liệu (flush) và truy vấn một chỉ số đã biết; lịch sử trong bộ nhớ sẽ mất khi khởi động lại.
- Kiểm thử quá trình tắt ứng dụng và khôi phục với đúng các thành phần lưu trữ và quản lý kết nối đã chọn.

Các module này không tích hợp sẵn HTTP listener cho `/metrics`, `/healthz` hoặc `/readyz`.
Hãy tự mở và bảo mật các route mà môi trường triển khai thực sự cần.

## Xem thêm {#see-also}

- [Đội ngũ worker](./worker-fleet.md) — khi khối lượng công việc là các tác vụ
  bất đồng bộ, không phải trình xử lý request
- [Ngăn xếp khả năng quan sát](./observability-stack.md) — vượt ra ngoài chỉ số đo lường:
  traces + telemetry-relay để truyền dữ liệu giữa các pod
- [SaaS đa thuê bao](./multi-tenant-saas.md) — mở rộng ngăn xếp này
  với cơ chế cô lập tenant dựa trên RLS
