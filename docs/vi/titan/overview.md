---
sidebar_position: 1
id: "vi/titan/overview"
slug: "/vi/docs/titan/overview"
title: "Framework Titan"
description: "Một backend framework TypeScript có khả năng kết hợp linh hoạt — DI, vòng đời ứng dụng, xác thực dữ liệu và tầng RPC độc lập với giao thức truyền tải."
locale: "vi"
canonicalId: "titan/overview"
canonicalSha256: "cc075064c446fd88"
---

# Framework Titan {#titan-framework}

Titan là **backend framework**. Nó chạy bên trong ứng dụng Node.js của bạn
và có thể khởi chạy trực tiếp bằng `node dist/main.js`. Hãy cài đặt các
dependency runtime của nó và cung cấp cấu hình cùng hạ tầng cần thiết cho các
module bạn chọn. Việc triển khai production cũng cần các quy trình riêng của
ứng dụng về tính sẵn sàng, bảo mật, di chuyển dữ liệu và khôi phục; xem
[tính sẵn sàng cho production](../deployment/production-readiness.md).

> **Titan hoạt động độc lập.** [Omnitron](../omnitron/overview.md)
> là một lớp tùy chọn riêng biệt ở phía trên — hữu ích cho các cụm
> đa ứng dụng, web console, cấp phát hạ tầng theo hướng khai báo
> và MCP server cho các AI agent. Đối với một dịch vụ backend đơn lẻ,
> bạn không cần đến nó. Xem [Titan và Omnitron](../foundations/titan-vs-omnitron.md)
> để biết ranh giới chính xác.

Nó được thiết kế có chủ đích với phần lõi nhỏ gọn và bề mặt mở rộng phong phú —
một nhân ứng dụng tập trung kết hợp cùng danh mục chuyên sâu các module tùy chọn.

## Titan là gì {#what-titan-is}

Một backend framework cung cấp cho bạn bốn thứ mà bình thường bạn sẽ phải tự xây dựng thủ công:

1. **Cách khai báo cấu trúc** — những service nào tồn tại, chúng phụ thuộc
   vào nhau ra sao, khi nào chúng khởi động và dừng lại.
2. **Cách công bố chúng** — qua mạng, đằng sau lớp xác thực,
   với khả năng quan sát (observability) được tích hợp sẵn.
3. **Cách vận hành** — cấu hình, ghi log, kiểm tra sức khỏe,
   metric, trace, các tác vụ định kỳ.
4. **Cách khôi phục** — lỗi có kiểu dữ liệu rõ ràng, tắt ứng dụng
   an toàn (graceful shutdown), thử lại, circuit breaker và lock.

Titan cung cấp cả bốn yếu tố này với một phần lõi tối giản có chủ đích
(`Application`, `Container`, `Lifecycle`) cùng thư viện các module có thể
kết hợp linh hoạt để tạo thành runtime mà bạn thực sự mong muốn.

## Titan không phải là gì {#what-titan-is-not}

- **Không phải một runtime "làm tất cả mọi thứ".** Các module là những
  workspace package có thể cài đặt riêng lẻ. Bạn có thể chạy một ứng dụng
  Titan chỉ với một trong số chúng.
- **Không phải không có quan điểm thiết kế.** Titan có quan điểm rõ ràng về
  tính tường minh: các provider được khai báo rõ ràng và quyền sở hữu vòng
  đời được xác định tường minh. Ngữ cảnh request sử dụng AsyncLocalStorage
  ở những nơi các API truyền tải và xác thực yêu cầu.
- **Không phải một API decorator có thể hoán đổi tùy ý.** Nexus cung cấp
  dependency injection cho Titan; Titan và Netron tự định nghĩa các contract
  về module, vòng đời và service của riêng mình. Hãy kiểm tra các ranh giới
  đó khi di chuyển một ứng dụng hiện có.
  [Hướng dẫn di chuyển từ NestJS](./migrations/from-nestjs.md) ánh xạ các API
  tương ứng; những điểm tương đồng không khẳng định nguồn gốc thiết kế của
  chúng. Xem [tính tương thích](../reference/compatibility.md) để biết thông
  tin hỗ trợ runtime.

## Mô hình tư duy {#the-mental-model}

```mermaid
flowchart TB
  subgraph App["Application (kernel)"]
    Bootstrap[Bootstrap]
    Container[Nexus DI Container]
    Lifecycle[Lifecycle State Machine]
    Events[Application Event Bus]
  end

  subgraph Modules["Your modules + ecosystem modules"]
    UserMod[User Modules]
    Auth[titan-auth]
    DB[titan-database]
    Cache[titan-cache]
    Etc[…]
  end

  subgraph Netron["Netron RPC Plane"]
    Services[Your @Service classes]
    Transports[HTTP / WS / TCP / Unix]
    Auth2[Authn + Authz]
    Middleware[Middleware Stack]
  end

  Bootstrap --> Container
  Container --> Modules
  Container --> Services
  Lifecycle --> Modules
  Modules --> Container
  Services --> Transports
  Auth2 --> Middleware
  Middleware --> Services
```

Nhân Application quản lý container, vòng đời và event bus. Các module đăng ký
provider vào container. Service là các provider đồng thời tự đăng ký bản thân
với Netron. Netron công bố chúng qua các giao thức truyền tải. Middleware bao
bọc mọi lời gọi.

Chỉ đơn giản vậy thôi. Mọi thứ khác — các module hệ sinh thái tùy chọn, các
decorator xác thực dữ liệu, các tiện ích tăng khả năng phục hồi — đều được
xây dựng trên nền tảng bốn thành phần cơ bản này.

## Nội dung của phần này {#what-this-section-covers}

Đây là phần tài liệu tham khảo cho chính Titan. Nội dung mang tính kỹ thuật
chuyên sâu và giả định rằng bạn đã đọc
[phần giới thiệu](../intro.md) cũng như đã thực hành qua
[hướng dẫn bắt đầu nhanh](../getting-started/quickstart.md).

| Lĩnh vực                                                       | Thời điểm nên đọc                                                |
| -------------------------------------------------------------- | ---------------------------------------------------------------- |
| [Khái niệm](./concepts/design-principles.md)                   | Trước khi thiết kế một hệ thống mới dựa trên Titan               |
| [Application](./application/bootstrap.md)                      | Khi bạn khởi chạy, dừng hoặc giám sát một ứng dụng               |
| [Modules](./modules-system/defining-modules.md)                | Khi bạn tổ chức các service thành những đơn vị tái sử dụng được  |
| [Dependency Injection](./di/overview.md)                       | Khi bạn cần kiểm soát cách các thành phần được khởi tạo          |
| [Decorators](./decorators/index.md)                            | Tài liệu tham khảo cho mọi decorator mà framework cung cấp       |
| [Xác thực dữ liệu](./validation/overview.md)                   | Khi dữ liệu đầu vào đi qua ranh giới tin cậy                     |
| [Lỗi](./errors/overview.md)                                    | Khi bạn cần các lỗi có kiểu rõ ràng và phân loại được            |
| [Netron RPC](./netron.md)                                      | Khi bạn công bố các service qua mạng                             |
| [Cấu hình](./configuration/overview.md)                        | Khi runtime cần đọc các thiết lập cấu hình                       |
| [Ghi log](./logging/overview.md)                               | Khi bạn cần log có cấu trúc và nhận biết ngữ cảnh                |
| [Tracing](./tracing.md)                                        | Khi bạn liên kết luồng xử lý xuyên suốt các service              |
| [Khả năng phục hồi](./resilience/overview.md)                  | Khi bạn phòng vệ trước các lỗi cục bộ                            |
| [Kiểm thử](./testing/overview.md)                              | Khi bạn viết các bài kiểm thử nhanh và mang tính tất định        |
| [Thực hành tốt nhất](./best-practices/structuring-services.md) | Khi bạn muốn đội ngũ thống nhất theo các quy ước chung           |
| [Danh mục Module](./modules/index.mdx)                         | Các module công khai và tích hợp của chúng                       |

## Đánh phiên bản và ranh giới công khai {#versioning-and-public-boundaries}

Titan hiện đang ở giai đoạn tiền 1.0. Hãy sử dụng các entry point được khai
báo của package, ghim cố định phiên bản và xác minh các bản nâng cấp đối
chiếu với những contract mà ứng dụng của bạn sử dụng. Một bản phát hành minor
có thể làm thay đổi public contract. Xem [tính tương thích](../reference/compatibility.md).

[Danh mục API](../reference/api-index.mdx) trích xuất các đường dẫn import từ
manifest của package và các symbol từ phần export của TypeScript. Các tệp
mã nguồn không thể truy cập thông qua những entry point đó là chi tiết cài
đặt nội bộ. Chỉ riêng một chú thích trong mã nguồn không biến một đường dẫn
deep import tùy ý thành phần được hỗ trợ.

Đọc tiếp: [Nguyên tắc thiết kế](./concepts/design-principles.md).
