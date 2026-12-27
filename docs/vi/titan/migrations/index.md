---
sidebar_position: 1
id: "vi/titan/migrations/index"
slug: "/vi/docs/titan/migrations"
title: "Hướng dẫn chuyển đổi"
description: "Chuyển đổi một service hiện có sang Titan — từng phần một."
locale: "vi"
canonicalId: "titan/migrations/index"
canonicalSha256: "088d37878bc1b182"
---

# Hướng dẫn chuyển đổi {#migration-guides}

Bạn đang chuyển từ một framework khác hoặc một hệ thống Node tự xây dựng? Các hướng dẫn này bao quát những điểm xuất phát phổ biến nhất và chỉ ra phần tương ứng trong Titan trông như thế nào.

Lời khuyên chung cho tất cả các trường hợp: **hãy chuyển đổi từng phần một**. Đừng cố gắng chuyển toàn bộ codebase sang Titan chỉ trong một PR. Hãy bắt đầu với một trong các hướng sau:

- Một feature module mới — viết theo phong cách Titan; mọi thứ khác giữ nguyên vị trí cũ.
- Một thành phần hiện có (xác thực, metrics, lập lịch) — chỉ thay thế đúng thành phần đó, giữ nguyên logic nghiệp vụ.
- Tầng khởi động (bootstrap) — đưa điểm khởi chạy ứng dụng vào `Application.create` của Titan; giữ các service hiện có dưới dạng các provider `@Injectable`.

## Các hướng dẫn {#guides}

| Nguồn                                            | Phần giữ lại, phần thay thế                                         |
| ------------------------------------------------ | ------------------------------------------------------------------- |
| [Từ NestJS](./from-nestjs.md)                    | Hầu hết khái niệm ánh xạ 1:1; khác biệt ở tên decorator, `Netron` cho RPC và vòng đời |
| [Từ Express / Fastify thuần](./from-express.md)  | Bổ sung cấu trúc: hệ thống module, DI container, vòng đời, RPC có kiểu dữ liệu |
| [Từ prom-client](./from-prom-client.md)          | Chỉ thay thế tầng metrics — giữ nguyên toàn bộ phần còn lại          |

## Các mẫu phổ biến bất kể mã nguồn gốc {#common-patterns-regardless-of-source}

### Strangler fig — chuyển đổi từng module {#strangler-fig--module-by-module}

Chiến lược chuyển đổi an toàn nhất là mẫu **strangler fig**:

```mermaid
flowchart LR
  subgraph T0["Today"]
    Old1[Legacy: auth]
    Old2[Legacy: orders]
    Old3[Legacy: payments]
    Old4[Legacy: notifications]
  end

  subgraph W1["Week 1"]
    New1[Titan: auth]
    Old2b[Legacy: orders]
    Old3b[Legacy: payments]
    Old4b[Legacy: notifications]
  end

  subgraph W4["Week 4"]
    New1c[Titan: auth]
    New2c[Titan: orders]
    Old3c[Legacy: payments]
    Old4c[Legacy: notifications]
  end

  subgraph W12["Week 12"]
    New1d[Titan: auth]
    New2d[Titan: orders]
    New3d[Titan: payments]
    New4d[Titan: notifications]
  end

  T0 --> W1 --> W4 --> W12
```

Tại mọi điểm kiểm tra, ứng dụng vẫn khởi động được, các bài kiểm thử đều đạt, và môi trường production vẫn hoạt động bình thường.

### Cầu nối khi khởi động {#boot-time-bridging}

Nếu ứng dụng cũ có quy trình khởi động riêng, hãy bọc nó bằng `Application.create({ providers: [...] })` của Titan:

```typescript
import { Application } from '@omnitron-dev/titan';
import { existingService } from './legacy/services.js';

const app = await Application.create({
  providers: [
    [EXISTING_SERVICE_TOKEN, { useValue: existingService }],
  ],
  modules: [
    NewFeatureModule,                          // new code lives here
  ],
});

await app.start();
```

Mã nguồn cũ vẫn tiếp tục hoạt động; các module Titan mới có thể `@Inject` vào nó; bạn có thể chuyển đổi theo tiến độ riêng của mình.

### Cầu nối hai chiều {#two-way-bridges}

Một service Titan có thể gọi một hàm cũ; một hàm cũ cũng có thể gọi một service Titan thông qua container. Hãy dùng cách này để chuyển đổi tăng dần mà không bị trùng lặp logic.

```typescript
// In a Titan service:
constructor(@Inject(LEGACY_PAYMENT_TOKEN) private readonly pay: any) {}

// Or from legacy code:
const titanService = container.resolve(NewService);
await titanService.doSomething();
```

## Kiểm thử trong quá trình chuyển đổi {#testing-during-migration}

Chạy mã nguồn mới dưới cùng bộ kiểm thử tích hợp của mã nguồn cũ. Nếu bạn có thể thay thế các triển khai (implementation) trong DI, bạn có thể:

1. Chạy các bài kiểm thử với triển khai cũ — xanh.
2. Chuyển đổi binding DI sang triển khai Titan — chạy lại kiểm thử — xanh.
3. Xóa mã nguồn cũ.

Cách này giúp phát hiện ngay lập tức sự sai lệch về hành vi.

## Xem thêm {#see-also}

- [Thực hành tốt / Cấu trúc service](../best-practices/structuring-services.md) — nơi đặt các service theo phong cách Titan
- [Hệ thống module / Định nghĩa module](../modules-system/defining-modules.md) — đơn vị cấu thành mới
- [Kiểm thử](../testing/overview.md) — cách xác minh quá trình chuyển đổi
