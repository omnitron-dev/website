---
sidebar_position: 1
id: "vi/intro"
slug: "/vi/docs/intro"
title: "Giới thiệu"
description: "Chọn bài hướng dẫn, kiểm tra một node đang chạy, theo dõi quá trình triển khai hoặc tìm kiếm API công khai."
locale: "vi"
canonicalId: "intro"
canonicalSha256: "d2e2f69bd6d8d16b"
---

# Bắt đầu với Omnitron {#get-started-with-omnitron}

Xây dựng dịch vụ TypeScript, kết nối client hoặc tự vận hành dịch vụ trên máy của bạn. Bắt đầu với [hướng dẫn nhanh](./getting-started/quickstart.md) để xem client gọi `signals.read()` qua HTTP. Chạy ví dụ trực tiếp trên máy với Node.js và npm mà không cần tài khoản, cơ sở dữ liệu, Docker hay daemon.

## Chọn điểm bắt đầu {#choose-a-starting-point}

| Tôi muốn… | Bắt đầu tại đây | Kiểm tra kết quả |
| --- | --- | --- |
| Cài đặt một package | [Registry package](./getting-started/package-registry.md) | Đọc một phiên bản Titan cụ thể mà không cần đăng nhập |
| Học qua thực hành | [Hướng dẫn xây dựng ứng dụng](./tutorial/index.md) | Gọi một dịch vụ từ React client |
| Kiểm tra một node đang chạy | [Trạng thái CLI](./omnitron/cli.md#check-a-running-node) | Đối chiếu owner, bản build và các tiến trình con |
| Kiểm tra chi tiết một stack | [Xây dựng lệnh chỉ đọc](./omnitron/cli.md#inspect-one-stack) | So sánh tình trạng ứng dụng với mức độ sẵn sàng của hạ tầng |
| Theo dõi một bản phát hành | [Kiểm tra triển khai](./omnitron/cli.md#trace-a-deployment) | Xác minh bản phát hành được chọn và từng generation đang chạy |
| Tìm package hoặc symbol | [Chỉ mục API](./reference/api-index.mdx) | So sánh đường dẫn import và mã nguồn với bản build của bạn |
| Quyết định nơi vận hành hệ thống | [Quyền riêng tư và quyền sở hữu](./foundations/privacy.md) | Xác định từng kho dữ liệu và kết nối ra bên ngoài |

## Các thành phần nền tảng {#the-stack}

[Titan](./titan/overview.md) vận hành dịch vụ của bạn. [Netron](./titan/netron.md) kết nối dịch vụ đó tới client trình duyệt qua HTTP hoặc WebSocket. [Prism](./frontend/prism/index.md) cung cấp các component React. [Lumen](./lumen/overview.md) xuất bản tài liệu.

[Trình giám sát Omnitron](./omnitron/overview.md) là thành phần tùy chọn, dùng để quản lý tiến trình và hạ tầng thông qua CLI và Console. Xem [Khám phá một node](./omnitron/architecture.md) để theo dõi luồng xử lý một lệnh đi qua backend, owner và guardian.

## Contract qua mạng {#contracts-across-the-wire}

Việc dùng chung kiểu dữ liệu TypeScript giúp phát hiện lỗi ngay khi cả hai phía biên dịch dựa trên cùng một contract. Tại runtime, hãy [kiểm tra hợp lệ dữ liệu đầu vào](./titan/validation/overview.md), [xác thực bên gọi](./titan/netron/authentication.md) và [quản lý phiên bản dịch vụ](./titan/netron/services.md) khi các dịch vụ được triển khai độc lập.

## Bổ sung tính năng có chủ đích {#add-capabilities-deliberately}

Chọn tác vụ tiếp theo từ [bản đồ dành cho nhà phát triển](./getting-started/developer-map.md). Tài liệu này gắn kết mỗi bài hướng dẫn với một bước kiểm tra cụ thể. Để xem yêu cầu vòng đời và cấu hình của từng package riêng lẻ, hãy sử dụng [bản đồ module Titan](./titan/modules/module-map.mdx).

## Kiểm tra trạng thái triển khai trước khi áp dụng một thiết kế {#read-implementation-status-before-adopting-a-design}

Một **Design RFC** chỉ mô tả đề xuất thiết kế. Ví dụ, [thiết kế phân quyền](./auth/index.md) bao quát nhiều hơn so với các [vai trò vận hành](./omnitron/auth-rbac.md) của trình giám sát. Hãy kiểm tra [tài liệu tương thích](./reference/compatibility.md) và [ghi chú phát hành](./community/changelog.md) cho phiên bản bạn đang chạy.

## Làm việc từ mã nguồn {#work-from-source}

[Nền tảng](https://github.com/omnitron-dev/omni) và [tài liệu](https://github.com/omnitron-dev/website) nằm ở các repository riêng biệt. [Hướng dẫn đóng góp](./community/contributing.md) giải thích cách kiểm tra cả hai.
