---
sidebar_position: 9
id: "vi/titan/di/devtools"
slug: "/vi/docs/titan/di/devtools"
title: "Công cụ phát triển (DevTools)"
description: "Kiểm tra container trong thời gian chạy — đồ thị phụ thuộc, hiệu năng và ảnh chụp trạng thái."
locale: "vi"
canonicalId: "titan/di/devtools"
canonicalSha256: "4eab4b0ec2a7a95f"
---

# Kiểm tra nội tại Container {#container-introspection}

> **Lịch sử.** Một trình gỡ lỗi thử nghiệm `DevToolsServer` / `DevToolsPlugin`
> (với giao thức truyền tải riêng) từng nằm trong `src/nexus/devtools.ts`.
> Nó không có thành phần tiêu thụ nào và đã bị **loại bỏ** (NX-5);
> `NEXUS_FEATURES.DEVTOOLS` có giá trị là `false`. Không tồn tại subpath
> `@omnitron-dev/titan/nexus/devtools`. Những gì được giữ lại — và được
> tài liệu hóa trên trang này — là tính năng xuất đồ thị phụ thuộc cùng
> hệ thống quan sát vòng đời, cả hai đều được xuất ra từ barrel chính
> `@omnitron-dev/titan/nexus`.

Bạn vẫn có thể kiểm tra nội tại của một container đang chạy: những provider
nào đã được đăng ký, thành phần nào phụ thuộc vào thành phần nào, thời gian
phân giải mất bao lâu, và đồ thị trong bộ nhớ trông như thế nào.

## Hai thành phần bạn có thể kiểm tra {#two-things-you-can-inspect}

1. **Đồ thị phụ thuộc** — `Container.exportGraph()` trả về đồ thị
   provider/phụ thuộc, có thể kết xuất dưới dạng DOT, Mermaid hoặc JSON.
2. **Sự kiện vòng đời** — hệ thống observer hiển thị thời gian phân giải,
   bộ nhớ và nhật ký kiểm toán.

## Đồ thị phụ thuộc — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

Container cung cấp trực tiếp `exportGraph(options?)`. Phương thức này duyệt
qua các đăng ký của container và trả về một `DependencyGraph` ổn định
(được định nghĩa trong `src/nexus/dependency-graph.ts`):

```typescript
import { exportToMermaid, exportToDot, exportToJson } from '@omnitron-dev/titan/nexus';

const graph = container.exportGraph();        // { includeParent?: boolean }

interface DependencyGraph {
  nodes: Array<{ id: string; label?: string; type?: string }>;
  edges: Array<{ from: string; to: string; type?: 'dependency' | 'parent' }>;
  roots?: string[];
  leaves?: string[];
}

console.log(exportToMermaid(graph));          // also: exportToDot, exportToJson
```

Chính kết quả xuất này là nền tảng cho lệnh `omnitron inspect <app> --graph`.
Ba trình định dạng (`exportToDot` / `exportToMermaid` / `exportToJson`)
được xuất từ barrel nexus, vì vậy bạn có thể kết xuất đồ thị bằng Graphviz,
Mermaid hoặc chuyển dữ liệu JSON đi bất cứ đâu.

## Observer {#observers}

DevTools được xây dựng dựa trên hệ thống quan sát vòng đời của Nexus. Ba
observer tích hợp sẵn được cung cấp trong `nexus/lifecycle.ts`:

| Observer                | Mục đích                                                |
| ----------------------- | ------------------------------------------------------- |
| `AuditObserver`         | Kiểm toán mọi sự kiện vòng đời của provider             |
| `MemoryObserver`        | Theo dõi mức tăng trưởng bộ nhớ theo từng provider      |
| `PerformanceObserver`   | Theo dõi thời gian phân giải                            |

Gắn các observer thông qua `LifecycleManager`:

```typescript
import {
  LifecycleManager,
  AuditObserver,
  PerformanceObserver,
  type LifecycleEvent,
  type LifecycleEventData,
  type LifecycleObserver,
} from '@omnitron-dev/titan/nexus';

const manager = new LifecycleManager();
manager.addObserver(new AuditObserver());
manager.addObserver(new PerformanceObserver());

manager.on(LifecycleEvent.BeforeResolve, (data: LifecycleEventData) => {
  // …
});
```

Các sự kiện phân giải bao gồm `BeforeResolve` (`'resolve:before'`),
`AfterResolve` (`'resolve:after'`), và `ResolveFailed` (`'resolve:failed'`)
— xem bản đồ `LifecycleEvent` đầy đủ trong `src/nexus/lifecycle.ts` để biết
các sự kiện của container, instance, module, cache, scope và middleware.

## Hướng dẫn cho môi trường production {#production-guidance}

Chỉ bật observer khi:

- Đang chẩn đoán một sự cố cụ thể (khởi động chậm, nghi ngờ rò rỉ bộ nhớ,
  phân giải bất thường).
- Đang chạy trong môi trường được kiểm soát có dư tài nguyên.
- Bật trong một khoảng thời gian giới hạn, sau đó tắt đi.

Observer bổ sung thêm công việc cho mỗi lần phân giải và lưu giữ dữ liệu
sự kiện, do đó chi phí phụ trội là khác không. Các tiến trình production
chạy dài có gắn observer chi tiết sẽ tích tụ dần bộ nhớ — hãy gắn chúng
trong một khoảng thời gian giới hạn, sau đó gỡ bỏ.

## Các anti-pattern cần tránh {#anti-patterns}

- **Bật mặc định các observer chi tiết trên môi trường production.**
  Đây là công cụ chẩn đoán, không phải yêu cầu vận hành runtime.
- **Sử dụng dữ liệu kiểm tra nội tại để điều khiển quyết định lúc runtime.**
  Đồ thị và dữ liệu observer dành cho *con người chẩn đoán*, không phải để
  code đọc. Nếu ứng dụng của bạn cần biết về đồ thị DI của chính nó lúc
  runtime, rất có thể bạn đã tạo lại cơ chế cấu hình theo một cách tệ hơn.

→ Quay lại [Tổng quan về DI](./overview.md).
