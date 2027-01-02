---
sidebar_position: 9
id: "vi/titan/di/devtools"
slug: "/vi/docs/titan/di/devtools"
title: "Công cụ DevTools"
description: "Kiểm tra container trong thời gian chạy — đồ thị phụ thuộc, hiệu năng và ảnh chụp trạng thái."
locale: "vi"
canonicalId: "titan/di/devtools"
canonicalSha256: "221148b13507aad1"
---

# Kiểm tra nội bộ Container {#container-introspection}

> **Lịch sử.** Một trình gỡ lỗi thử nghiệm `DevToolsServer` / `DevToolsPlugin`
> (với giao thức truyền riêng) trước đây từng nằm trong
> `src/nexus/devtools.ts`. Nó không có bất kỳ người dùng nào và đã bị **gỡ bỏ**
> (NX-5); `NEXUS_FEATURES.DEVTOOLS` có giá trị `false`. Không tồn tại
> đường dẫn con `@omnitron-dev/titan/nexus/devtools`. Những gì còn được giữ lại —
> và cũng là nội dung được tài liệu hóa trên trang này — là phần xuất đồ thị
> phụ thuộc cùng với hệ thống lifecycle-observer, cả hai đều được cung cấp
> từ barrel chính `@omnitron-dev/titan/nexus`.

Bạn vẫn có thể kiểm tra bên trong một container đang chạy: những provider nào
đã được đăng ký, thành phần nào phụ thuộc vào thành phần nào, quá trình
phân giải mất bao lâu và đồ thị trong bộ nhớ trông như thế nào.

## Hai khía cạnh bạn có thể kiểm tra {#two-things-you-can-inspect}

1. **Đồ thị phụ thuộc** — `Container.exportGraph()` trả về đồ thị
   provider/phụ thuộc, có thể kết xuất dưới dạng DOT, Mermaid hoặc JSON.
2. **Sự kiện vòng đời** — hệ thống observer hiển thị thời gian phân giải,
   mức sử dụng bộ nhớ và nhật ký kiểm toán (audit trail).

## Đồ thị phụ thuộc — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

Container cung cấp trực tiếp phương thức `exportGraph(options?)`. Phương thức này
duyệt qua các đăng ký của container và trả về một `DependencyGraph` ổn định
(được định nghĩa trong `src/nexus/dependency-graph.ts`):

```typescript
import {
  exportToMermaid,
  exportToDot,
  exportToJson,
  focusGraph,
} from '@omnitron-dev/titan/nexus';

const graph = container.exportGraph();        // { includeParent?: boolean }

interface DependencyGraph {
  nodes: Array<{ id: string; label?: string; type?: string }>;
  edges: Array<{ from: string; to: string; type?: 'dependency' | 'parent' }>;
  roots?: string[];
  leaves?: string[];
}

// Optionally slice the graph around one provider ('ancestors' | 'descendants' | 'both'):
const focused = focusGraph(graph, 'OrdersService', 'both');

console.log(exportToMermaid(focused));        // also: exportToDot, exportToJson
```

Cùng cơ chế xuất này hỗ trợ cho lệnh `omnitron inspect <app> --graph`. Ba trình
định dạng (`exportToDot` / `exportToMermaid` / `exportToJson`) được export
từ barrel nexus, nhờ đó bạn có thể dựng đồ thị bằng Graphviz, Mermaid hoặc
chuyển tiếp JSON tới bất kỳ đâu.

## Các Observer {#observers}

DevTools được xây dựng dựa trên hệ thống quan sát vòng đời của Nexus. Ba
observer tích hợp sẵn được cung cấp trong `nexus/lifecycle.ts`:

| Observer                | Mục đích                                             |
| ----------------------- | ---------------------------------------------------- |
| `AuditObserver`         | Kiểm toán mọi sự kiện vòng đời của provider          |
| `MemoryObserver`        | Theo dõi mức tăng bộ nhớ theo từng provider          |
| `PerformanceObserver`   | Theo dõi thời gian phân giải                         |

Gắn trực tiếp các hook phân giải lên một `Container` đang hoạt động bằng
`container.on(event, hook)` / `container.off(event, hook)`:

```typescript
import {
  LifecycleEvent,
  type LifecycleEventData,
} from '@omnitron-dev/titan/nexus';

const onBeforeResolve = (data: LifecycleEventData) => {
  // inspect data.token / data.metadata / data.timestamp
};

container.on(LifecycleEvent.BeforeResolve, onBeforeResolve);
// Later:
container.off(LifecycleEvent.BeforeResolve, onBeforeResolve);
```

> **`LifecycleManager` hoạt động độc lập:** Mỗi `Container` sở hữu một
> `LifecycleManager` riêng tư và không cung cấp `getLifecycleManager()` hay
> `addObserver()` trong `v0.4.51`. Việc khởi tạo một `new LifecycleManager()`
> độc lập với `AuditObserver` / `MemoryObserver` / `PerformanceObserver` sẽ
> **không** tự động nhận được sự kiện từ một `Container` hiện có, trừ khi
> bạn chuyển tiếp các sự kiện từ `container.on(...)` vào đó.

Các sự kiện phân giải bao gồm `BeforeResolve` (`'resolve:before'`),
`AfterResolve` (`'resolve:after'`) và `ResolveFailed`
(`'resolve:failed'`) — xem bảng ánh xạ `LifecycleEvent` đầy đủ trong
`src/nexus/lifecycle.ts` cho các sự kiện container, instance, module, cache,
scope và middleware.

## Hướng dẫn sử dụng trên production {#production-guidance}

Chỉ bật các observer khi:

- Cần chẩn đoán một sự cố cụ thể (khởi động chậm, nghi ngờ rò rỉ bộ nhớ,
  phân giải bất thường).
- Đang chạy trong môi trường được kiểm soát với dư địa tài nguyên dự phòng.
- Trong một khoảng thời gian giới hạn, sau đó tắt đi.

Các observer làm tăng khối lượng xử lý trên mỗi lần phân giải và lưu giữ dữ liệu
sự kiện, nên chi phí hiệu năng là đáng kể. Các tiến trình production chạy dài hạn
có gắn observer ghi nhận chi tiết sẽ tích lũy bộ nhớ dần theo thời gian — hãy
chỉ gắn chúng trong một khoảng thời gian giới hạn, rồi gỡ bỏ.

## Các anti-pattern cần tránh {#anti-patterns}

- **Để bật mặc định các observer ghi nhận chi tiết trên production.**
  Đây là công cụ chẩn đoán, không phải thành phần bắt buộc lúc chạy.
- **Dùng dữ liệu kiểm tra nội bộ để điều hướng quyết định lúc chạy.** Dữ liệu
  đồ thị và observer là dành cho *con người chẩn đoán*, không phải để mã nguồn
  đọc và xử lý. Nếu ứng dụng của bạn cần biết về đồ thị DI của chính nó trong
  thời gian chạy, rất có thể bạn đã tái phát minh cơ chế cấu hình theo một
  cách tệ hơn.

→ Quay lại [Tổng quan về DI](./overview.md).
