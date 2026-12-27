---
sidebar_position: 2
id: "vi/foundations/architecture"
slug: "/vi/docs/foundations/architecture"
title: "Kiến trúc full-stack"
description: "Cách Omnitron kết hợp backend, giao tiếp, giao diện, tài liệu và vận hành trong hạ tầng do bạn kiểm soát."
locale: "vi"
canonicalId: "foundations/architecture"
canonicalSha256: "431b7ae774e42bad"
---

# Một nền tảng, từ ứng dụng đến vận hành {#one-platform-from-application-to-operation}

Omnitron là một nền tảng full-stack với các ranh giới rõ ràng. Bạn có thể phát
triển ứng dụng, kết nối các client, viết tài liệu cho các contract và vận hành
các tiến trình trên cùng một nền tảng. Bạn tự chọn nơi hệ thống chạy và nơi lưu
trữ dữ liệu. [Quyền riêng tư và quyền sở hữu](./privacy.md) giải thích lý do vì sao
đó là điểm khởi đầu của thiết kế này.

## Các tầng kiến trúc {#the-layers}

```mermaid
flowchart TB
  subgraph Product["The application you create"]
    UI["Prism: React interface"]
    Client["Netron browser client and React bindings"]
    Service["Titan: application lifecycle, modules and services"]
    Data[("Your database and storage")]
    UI --> Client
    Client -->|Typed RPC over HTTP or WebSocket| Service
    Service --> Data
  end
  subgraph Knowledge["The knowledge you publish"]
    Source["Documentation, examples and API references"]
    Lumen["Lumen: static pages, local search and tool-readable sources"]
    Source --> Lumen
  end
  subgraph Operations["The infrastructure you operate"]
    Operator["CLI, Console or authorised agent"]
    Backend["Omnitron backend"]
    Owner["Application owner"]
    Operator --> Backend
    Backend --> Owner
  end
  Owner -->|Supervise execution| Service
  Backend -.->|Provision declared resources| Data
```

**Titan chạy bên trong một ứng dụng. Omnitron giám sát các ứng dụng.** Netron
là lõi giao tiếp được sử dụng ở cả hai cấp độ, với các service và quyền hạn
khác nhau. Phiên làm việc ứng dụng của người dùng không cấp quyền truy cập vào
API quản lý. Lumen xuất bản tri thức một cách độc lập; việc đọc tài liệu hướng
dẫn tĩnh không yêu cầu một trình giám sát (supervisor) đang chạy.

Sơ đồ vận hành thể hiện quá trình thực thi thường trú. Tài liệu chi tiết về
[kiến trúc node và fleet](../omnitron/architecture.md) giải thích về backend,
owner, guardian, giám sát ở cấp hệ điều hành và các ranh giới cập nhật.

## Luồng một yêu cầu, từ đầu đến cuối {#a-request-end-to-end}

1. Giao diện Prism sử dụng Netron browser client, trực tiếp hoặc thông qua các React binding.
2. Client gửi một lời gọi service tới endpoint HTTP hoặc WebSocket đã được cấu hình của ứng dụng.
3. Ranh giới service xác thực bên gọi, phân quyền thao tác và kiểm tra dữ liệu đầu vào theo contract ứng dụng đã đăng ký.
4. Titan phân giải service cùng các dependency của nó; mã ứng dụng thực hiện công việc xử lý.
5. Netron trả về kết quả hoặc lỗi có cấu trúc. Các React binding cập nhật lại giao diện.

Một service interface TypeScript dùng chung cung cấp kiểu dữ liệu tại thời điểm
biên dịch cho bên gọi. Việc kiểm tra hợp lệ và phân quyền tại runtime vẫn cần
các schema và chính sách (policy) được cấu hình riêng. Chỉ riêng kiểu dữ liệu
không thể xác thực một thông điệp mạng bất kỳ. Phần
[bắt đầu nhanh](../getting-started/quickstart.md) cung cấp cấu hình đăng ký và
transport có thể chạy được ngay.

Một yêu cầu quản lý đi theo một luồng riêng biệt: operator → backend → owner hoặc
nhà cung cấp hạ tầng. Việc tách biệt hai luồng này cho phép quyền hạn ứng dụng và
quyền hạn hạ tầng phát triển độc lập với nhau.

## Trách nhiệm của từng gói {#where-each-package-lives-in-this-picture}

| Tầng | Gói | Phụ trách |
| --- | --- | --- |
| Runtime ứng dụng | `@omnitron-dev/titan` | Module, dependency injection, vòng đời và Netron phía server |
| Giao tiếp trình duyệt | `@omnitron-dev/netron-browser` | Các RPC transport trên trình duyệt và client contract |
| Tích hợp React | `@omnitron-dev/netron-react` | Các binding cho query, mutation và subscription |
| Giao diện | `@omnitron-dev/prism` | Các component dùng chung, theme, bố cục và mẫu tương tác |
| Tri thức | `@omnitron-dev/lumen` và các gói đi kèm | Biên dịch tài liệu, điều hướng, tìm kiếm cục bộ, interactive island và xuất bản |
| Vận hành | `@omnitron-dev/omnitron` | Dự án, stack, tiến trình, bản phát hành, hạ tầng, CLI, Console và MCP |
| Năng lực mở rộng | `@omnitron-dev/titan-*` | Các module tùy chọn về cơ sở dữ liệu, xác thực, lập lịch, metric và các module khác |
| Thành phần nền tảng dùng chung | Các gói common, CUID, events, MessagePack và kiểm thử | Các khối cấu trúc tái sử dụng xuyên suốt toàn nền tảng |

[Xec](https://xec.sh/) cung cấp nền tảng thực thi và tự động hóa được sử dụng
bởi các quy trình làm việc của Omnitron. Khả năng tích hợp cơ sở dữ liệu của
Titan sử dụng [Kysera](https://kysera.dev/) cho các lớp trừu tượng cơ sở dữ liệu.
Các dự án liên quan này có API và ranh giới phát hành riêng; chúng không yêu
cầu một control plane Omnitron được lưu trữ sẵn.

## Các contract xuyên suốt {#cross-cutting-concerns}

- **Quyền riêng tư:** các đích đến được cấu hình quyết định nơi dữ liệu đi tới;
  việc chạy control plane không yêu cầu công cụ phân tích của nhà cung cấp hay
  tài khoản đám mây.
- **Bảo mật:** API có định kiểu, kiểm tra tính hợp lệ đầu vào, xác thực và thẩm
  quyền thao tác phối hợp cùng nhau. Chỉ riêng mạng nội bộ không đồng nghĩa với
  phân quyền.
- **Độ tin cậy:** quyền sở hữu vòng đời, trạng thái sẵn sàng, trạng thái bền
  vững và kết quả khôi phục quan sát được đều có các contract riêng biệt. Khởi
  động một tiến trình không giống với việc chấp nhận một bản triển khai khỏe mạnh.
- **Tái sử dụng:** giao diện client, module server, bề mặt vận hành và tài liệu
  dùng chung cùng các thành phần nền tảng thay vì duy trì các bản triển khai độc
  lập cho contract của chúng.

Sử dụng [sơ đồ monorepo](./monorepo.md) để định vị các phần triển khai và
[Titan và Omnitron](./titan-vs-omnitron.md) để lựa chọn ranh giới giám sát.
