---
sidebar_position: 1
id: "vi/titan/recipes/index"
slug: "/vi/docs/titan/recipes"
title: "Các công thức mẫu"
description: "Các tổ hợp đa module đầu-cuối cho những kiến trúc backend phổ biến."
locale: "vi"
canonicalId: "titan/recipes/index"
canonicalSha256: "b202da88fce0e083"
---

# Các công thức mẫu {#recipes}

Các trang theo từng module trình bày nhiệm vụ của từng module riêng lẻ. Phần này trình bày cách chúng **kết hợp** với nhau — các stack thực tế cho những mô hình backend phổ biến nhất, kèm theo cấu hình `forRoot` đầy đủ và cách đấu nối liên module giúp chúng vận hành cùng nhau.

Mỗi công thức được đọc từ trên xuống dưới: chọn công thức phù hợp với workload của bạn, sao chép `AppModule`, thay thế các giá trị biến môi trường và triển khai.

## Danh sách công thức {#recipes-1}

| Công thức | Trường hợp sử dụng |
| --- | --- |
| [Stack dịch vụ API](./api-service.md) | API HTTP / WS công khai: xác thực, cơ sở dữ liệu, cache, giới hạn tốc độ, health, metrics |
| [Cụm worker](./worker-fleet.md) | Tác vụ nền trên nhiều pod: trình quản lý tiến trình, khóa phân tán, bộ lập lịch, metrics |
| [Stack quan sát hệ thống](./observability-stack.md) | Logs / metrics / traces / health, được gửi đi qua relay |
| [Đường ống thông báo](./notifications-pipeline.md) | Producer → queue → worker → channels, kèm giới hạn tốc độ + tùy chọn người dùng |
| [SaaS đa tenant](./multi-tenant-saas.md) | Cơ sở dữ liệu cô lập bằng RLS, tiêm phụ thuộc theo ngữ cảnh, giới hạn tốc độ theo phạm vi tenant |

## Cách đọc một công thức {#how-to-read-a-recipe}

Mỗi công thức đều có cấu trúc giống nhau:

1. **Mô hình** — đây là loại backend nào và khi nào nên sử dụng.
2. **Sơ đồ kiến trúc** — các module tham gia và cách chúng truyền dữ liệu cho nhau.
3. **`AppModule`** — module gốc chuẩn kèm mọi lệnh gọi `forRoot` bạn cần.
4. **Lưu ý đấu nối liên module** — những điểm không dễ thấy: token nào từ module A được module B sử dụng, thứ tự nào quan trọng, những giá trị cấu hình nào phải khớp với nhau.
5. **Danh sách kiểm tra trước khi chạy production** — những gì cần xác minh trước khi phát hành.

## Bản đồ phụ thuộc giữa các module {#module-dependency-map}

```mermaid
flowchart LR
  subgraph Foundation
    Redis[titan-redis]
    Logger[LoggerModule built-in]
    Config[ConfigModule built-in]
  end

  subgraph Storage
    DB[titan-database]
    Cache[titan-cache]
  end

  subgraph Coordination
    Lock[titan-lock]
    Discovery[titan-discovery]
    Scheduler[titan-scheduler]
  end

  subgraph Edge
    Auth[titan-auth]
    RateLimit[titan-ratelimit]
  end

  subgraph Workflows
    Events[titan-events]
    Notify[titan-notifications]
    PM[titan-pm]
  end

  subgraph Observability
    Health[titan-health]
    Metrics[titan-metrics]
    Relay[titan-telemetry-relay]
  end

  Cache -.L2.-> Redis
  Lock --> Redis
  Discovery --> Redis
  RateLimit -.optional.-> Redis
  Notify --> Redis
  Notify --> Events
  Scheduler -.distributed.-> Lock
  Health -.indicator.-> DB
  Health -.indicator.-> Redis
  Metrics -.ships via.-> Relay
```

Hãy dùng bản đồ này để lên kế hoạch cho stack của bạn: bắt đầu từ workload (API / worker / notifications) và lần theo các phụ thuộc.
