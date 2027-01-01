---
id: "vi/reference/compatibility"
slug: "/vi/docs/reference/compatibility"
title: "Tính tương thích và trạng thái"
description: "Yêu cầu runtime, ranh giới package, quản lý phiên bản và sự phân biệt giữa các API đã triển khai với các đề xuất thiết kế."
locale: "vi"
canonicalId: "reference/compatibility"
canonicalSha256: "e9b7107871f25403"
---

# Tính tương thích và trạng thái {#compatibility-and-status}

[Chỉ mục API](./api-index.mdx) ghi lại một snapshot Git của các phần export công khai. Hãy kiểm tra commit được hiển thị ở đó đối chiếu với bản dựng bạn đang dùng. Đối với bản cài đặt từ registry, hãy tham khảo các file khai báo (declaration) đi kèm và tag ứng với đúng phiên bản package của bạn. [Ghi chú phát hành](../community/changelog.md) liên kết tới các tính năng đã phát hành cùng hướng dẫn tương ứng.

| Bề mặt | Yêu cầu hoặc ranh giới |
| --- | --- |
| Titan | Node.js 22 trở lên (tùy chọn Bun `>=1.2.0`), ESM |
| Lumen, `titan-lumen`, `netron-react` và `testing` | Node.js 22.12 trở lên (`>=22.12.0`) |
| Omnitron CLI và daemon | Node.js 22.14+ trên nhánh 22.x, 23.6+ trên nhánh 23.x, hoặc 24+ ([yêu cầu cài đặt](../getting-started/installation.md#prerequisites)) |
| Workspace mã nguồn | pnpm 12.31.0; sử dụng đúng phiên bản trong trường `packageManager` ở thư mục gốc |
| Ứng dụng TypeScript | Legacy decorator và decorator metadata; xem [hướng dẫn nhanh](../getting-started/quickstart.md) |
| RPC trên trình duyệt | `netron-browser`; HTTP và WebSocket, độc lập với framework UI |
| Tích hợp React | `netron-react` và Prism; tham khảo `peerDependencies` của chúng để biết các phụ thuộc React và UI |
| Các runtime khác | [Kiểm thử đa runtime](../testing/cross-runtime.md) bao phủ một số package được chọn; chúng không xác lập hỗ trợ daemon trên Bun hay Deno |
| Daemon IPC | Unix socket; kiểm chứng hệ điều hành và môi trường triển khai mục tiêu trước khi áp dụng daemon |
| Cấp phát hạ tầng | Docker cho hạ tầng chạy trên container; [bare-metal](../deployment/bare-metal.md) có các yêu cầu riêng |
| Trang tài liệu | Một consumer Lumen độc lập với manifest và phiên bản TypeScript riêng; dùng bridge SDK chuẩn cho mã nguồn chưa xuất bản và lock từ registry cho các package đã phát hành |

## API đã triển khai và thiết kế đề xuất {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) và [Event flows](../omnitron/flows.md) bao gồm các quy trình làm việc khả dụng từ phiên bản 0.4.15 (bản phát hành hiện tại: `0.4.45`). Các trang được đánh dấu **Design proposal** hoặc **Design RFC** mô tả các đảm bảo bổ sung hoặc hành vi ở cấp độ ứng dụng.
[Mục phân quyền](../auth/index.md) bao gồm các thiết kế như vậy; đó không phải là
một công tắc để cài đặt hoàn chỉnh cả một hệ thống phân quyền.

Daemon định nghĩa các vai trò vận hành `admin`, `operator` và `viewer`. Quyền truy cập được
kiểm tra dựa trên danh sách vai trò tường minh của từng phương thức. Thông tin xác thực của control-plane
sử dụng một danh tính dịch vụ riêng biệt. Xem [Auth & RBAC](../omnitron/auth-rbac.md)
để biết các ranh giới; các ứng dụng tự định nghĩa vai trò cho người dùng cuối của riêng mình.

## Quản lý phiên bản {#versioning}

Omnitron đang ở giai đoạn tiền 1.0 (pre-1.0). Một bản phát hành minor có thể thay đổi contract công khai.
Trước khi nâng cấp:

1. Đọc [changelog](../community/changelog.md) và hướng dẫn di chuyển (migration guide) liên quan.
2. Commit lockfile của package và dựng ứng dụng từ đúng đồ thị phụ thuộc đó.
3. Biên dịch cả phía server lẫn client theo contract dự kiến.
4. Chạy thử một lệnh gọi RPC thực tế, quá trình xác thực và quy trình khôi phục của bạn.
5. Giữ lại artifact của ứng dụng trước đó và phương án khôi phục cơ sở dữ liệu.

Kiểu dữ liệu dùng chung giúp phát hiện mã không tương thích trong lúc biên dịch. Nó không thể
ngăn một client cũ đã triển khai từ trước gọi tới một server mới hơn.
Hãy lập kế hoạch cho tính tương thích ngược hoặc triển khai đồng bộ trong trường hợp đó.

## Báo cáo sự cố tương thích {#reporting-a-compatibility-problem}

Hãy đính kèm phiên bản package, phiên bản Node.js, hệ điều hành, transport,
cấu hình trình biên dịch và một bản tái hiện lỗi nhỏ vào một
[issue](https://github.com/omnitron-dev/omni/issues).
