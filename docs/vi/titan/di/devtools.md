---
sidebar_position: 9
id: "vi/titan/di/devtools"
slug: "/vi/docs/titan/di/devtools"
title: "Công cụ phát triển (DevTools)"
description: "Kiểm tra container tại runtime — đồ thị phụ thuộc, hiệu năng và ảnh chụp trạng thái."
locale: "vi"
canonicalId: "titan/di/devtools"
canonicalSha256: "f883838676f1eb8f"
---

# Kiểm tra Container (Introspection) {#container-introspection}

> **Lịch sử.** Một trình gỡ lỗi thử nghiệm `DevToolsServer` / `DevToolsPlugin`
> (với giao thức truyền tải riêng) từng tồn tại trong
> `src/nexus/devtools.ts`. Vì không có người dùng nào sử dụng nên nó đã bị **gỡ bỏ**
> (NX-5); `NEXUS_FEATURES.DEVTOOLS` có giá trị `false`. Không tồn tại
> subpath `@omnitron-dev/titan/nexus/devtools`. Những gì được giữ lại — và
> cũng là nội dung mà trang này trình bày — là tính năng xuất đồ thị phụ thuộc cùng với
> hệ thống quan sát vòng đời (lifecycle observer), cả hai đều được đóng gói sẵn từ barrel chính
> `@omnitron-dev/titan/nexus`.

Bạn vẫn có thể kiểm tra trực tiếp một container đang chạy: những provider nào đã được
đăng ký, thành phần nào phụ thuộc vào thành phần nào, thời gian phân giải mất bao lâu, và
đồ thị trong bộ nhớ trông như thế nào.

## Hai thứ bạn có thể kiểm tra {#two-things-you-can-inspect}

1. **Đồ thị phụ thuộc** — `Container.exportGraph()` trả về
   đồ thị provider/phụ thuộc, có thể kết xuất dưới dạng DOT, Mermaid hoặc JSON.
2. **Các sự kiện vòng đời (Lifecycle events)** — hệ thống observer cung cấp thông tin về thời gian
   phân giải, bộ nhớ và nhật ký kiểm toán (audit trail).

## Đồ thị phụ thuộc — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

Container cung cấp trực tiếp phương thức `exportGraph(options?)`. Phương thức này duyệt qua
các đăng ký của container và trả về một `DependencyGraph` ổn định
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

Cùng một cơ chế xuất này hỗ trợ cho lệnh `omnitron inspect <app> --graph`. Ba
hàm định dạng (`exportToDot` / `exportToMermaid` / `exportToJson`) được
export từ barrel nexus, nhờ đó bạn có thể kết xuất đồ thị bằng
Graphviz, Mermaid hoặc chuyển tiếp (pipe) dữ liệu JSON đi bất cứ đâu.

## Các Observer {#observers}

DevTools được xây dựng dựa trên hệ thống quan sát vòng đời của Nexus. Có ba
observer tích hợp sẵn đi kèm trong `nexus/lifecycle.ts`:

| Observer                | Mục đích                                             |
| ----------------------- | ---------------------------------------------------- |
| `AuditObserver`         | Kiểm toán mọi sự kiện vòng đời của provider          |
| `MemoryObserver`        | Theo dõi mức tăng trưởng bộ nhớ trên từng provider   |
| `PerformanceObserver`   | Theo dõi thời gian phân giải                         |

Gắn trực tiếp các hook phân giải vào một `Container` đang chạy bằng
`container.on(event, hook)` / `container.off(event, hook)` (hoặc
`container.addLifecycleHook(...)`):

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
> `LifecycleManager` riêng tư (private) và không công khai `getLifecycleManager()` hay
> `addObserver()` trong `v0.4.48`. Việc khởi tạo một
> `new LifecycleManager()` độc lập cùng `AuditObserver` / `MemoryObserver` /
> `PerformanceObserver` sẽ **không** tự động nhận sự kiện từ một
> `Container` đang có sẵn, trừ khi bạn chuyển tiếp (forward) các sự kiện từ `container.on(...)` vào
> đó.

Các sự kiện phân giải bao gồm `BeforeResolve` (`'resolve:before'`),
`AfterResolve` (`'resolve:after'`), và `ResolveFailed`
(`'resolve:failed'`) — xem bảng ánh xạ `LifecycleEvent` đầy đủ trong
`src/nexus/lifecycle.ts` để biết thêm các sự kiện về container, instance, module, cache,
scope và middleware.

## Hướng dẫn cho môi trường Production {#production-guidance}

Chỉ bật các observer khi:

- Đang chẩn đoán một sự cố cụ thể (khởi động chậm, nghi ngờ rò rỉ bộ nhớ,
  hoặc lỗi phân giải bất thường).
- Đang chạy trong một môi trường được kiểm soát với tài nguyên dự phòng dồi dào.
- Sử dụng trong một khoảng thời gian giới hạn, sau đó tắt đi.

Các observer bổ sung thêm tác vụ trên mỗi lần phân giải và lưu giữ dữ liệu sự kiện, nên
chi phí hiệu năng (overhead) là không hề nhỏ. Các tiến trình production chạy dài ngày có gắn observer ghi log chi tiết
sẽ dần tích lũy bộ nhớ — hãy chỉ gắn chúng trong một
khoảng thời gian giới hạn rồi gỡ bỏ.

## Các mẫu phản thiết kế (Anti-patterns) {#anti-patterns}

- **Mặc định để các observer chi tiết luôn bật trên production.**
  Đây là công cụ chẩn đoán, không phải yêu cầu bắt buộc khi vận hành.
- **Dùng dữ liệu kiểm tra nội bộ để điều hướng quyết định tại runtime.** Đồ thị
  và dữ liệu từ observer là dành cho *con người chẩn đoán*, không phải để mã nguồn đọc và xử lý.
  Nếu ứng dụng của bạn cần biết về đồ thị DI của chính nó tại runtime,
  rất có thể bạn đang tự phát minh lại cơ chế cấu hình theo một cách tệ hơn.

→ Quay lại [Tổng quan về DI](./overview.md).
