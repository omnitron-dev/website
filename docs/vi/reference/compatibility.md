---
id: "vi/reference/compatibility"
slug: "/vi/docs/reference/compatibility"
title: "Tính tương thích và trạng thái"
description: "Yêu cầu runtime, ranh giới giữa các package, quy tắc đánh phiên bản và sự khác biệt giữa các API đã triển khai với các đề xuất thiết kế."
locale: "vi"
canonicalId: "reference/compatibility"
canonicalSha256: "21a21fd8dce5147d"
---

# Tính tương thích và trạng thái {#compatibility-and-status}

[Chỉ mục API](./api-index.mdx) ghi lại snapshot Git của các export công khai. Hãy đối chiếu commit hiển thị tại đó với bản build bạn đang dùng. Nếu cài đặt từ registry, hãy tham khảo các file declaration đi kèm và tag tương ứng chính xác với phiên bản package của bạn. [Ghi chú phát hành](../community/changelog.md) liên kết tới các tính năng đã phát hành cùng hướng dẫn tương ứng.

| Thành phần | Yêu cầu hoặc ranh giới |
| --- | --- |
| Titan | Node.js 22 trở lên, ESM |
| Omnitron CLI và daemon | Node.js 22.14+ trên nhánh 22.x, 23.6+ trên nhánh 23.x, hoặc 24+ ([yêu cầu cài đặt](../getting-started/installation.md#prerequisites)) |
| Workspace mã nguồn | pnpm 12.16.1; sử dụng phiên bản được khai báo trong trường `packageManager` ở thư mục gốc |
| Ứng dụng TypeScript | Legacy decorator và decorator metadata; xem [hướng dẫn nhanh](../getting-started/quickstart.md) |
| RPC trên trình duyệt | `netron-browser`; HTTP và WebSocket, độc lập với framework UI |
| Tích hợp React | `netron-react` và Prism; xem `peerDependencies` của chúng để biết các phụ thuộc React và UI |
| Các runtime khác | [Bộ kiểm thử đa runtime](../testing/cross-runtime.md) bao phủ một số package chọn lọc; chúng không đảm bảo hỗ trợ daemon trên Bun hay Deno |
| Daemon IPC | Unix socket; hãy kiểm chứng hệ điều hành và môi trường triển khai của bạn trước khi áp dụng daemon |
| Cấp phát hạ tầng | Docker cho hạ tầng chạy trên container; môi trường [bare-metal](../deployment/bare-metal.md) có các yêu cầu riêng |
| Trang tài liệu | Một ứng dụng tiêu thụ Lumen riêng biệt với manifest và phiên bản TypeScript riêng; sử dụng SDK bridge chuẩn cho mã nguồn chưa xuất bản và lockfile từ registry cho các package đã phát hành |

## API đã triển khai và bản thiết kế {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) và [Event flows](../omnitron/flows.md) bao gồm các luồng làm việc bạn có thể sử dụng ở phiên bản 0.4.15. Các trang được gắn nhãn **Design proposal** hoặc **Design RFC** mô tả những đảm bảo bổ sung hoặc hành vi ở tầng ứng dụng. Phần [phân quyền](../auth/index.md) có chứa các bản thiết kế như vậy; nó không phải là một công tắc để cài đặt hoàn chỉnh hệ thống phân quyền.

Daemon định nghĩa các vai trò vận hành gồm `admin`, `operator` và `viewer`. Quyền truy cập được kiểm tra dựa trên danh sách vai trò tường minh của từng phương thức. Thông tin xác thực của control-plane sử dụng một danh tính dịch vụ riêng biệt. Xem [Auth & RBAC](../omnitron/auth-rbac.md) để nắm rõ ranh giới; các ứng dụng tự định nghĩa vai trò cho người dùng cuối của riêng mình.

## Đánh phiên bản {#versioning}

Omnitron hiện đang ở giai đoạn trước 1.0 (pre-1.0). Một bản phát hành minor có thể làm thay đổi contract công khai. Trước khi nâng cấp:

1. Đọc [changelog](../community/changelog.md) và hướng dẫn nâng cấp liên quan.
2. Commit file lockfile của package và build từ đúng đồ thị phụ thuộc đó.
3. Biên dịch cả server và client theo contract dự kiến.
4. Chạy thử một lời gọi RPC thực tế, quy trình xác thực và quy trình khôi phục của bạn.
5. Lưu giữ artifact của ứng dụng trước đó cùng kế hoạch khôi phục cơ sở dữ liệu.

Một kiểu dữ liệu dùng chung giúp phát hiện mã nguồn không tương thích trong lúc biên dịch, nhưng không thể ngăn một client cũ đã triển khai từ trước gọi tới một server mới hơn. Hãy lên kế hoạch đảm bảo tương thích ngược hoặc triển khai đồng bộ cho trường hợp này.

## Báo cáo sự cố tương thích {#reporting-a-compatibility-problem}

Hãy đính kèm phiên bản package, phiên bản Node.js, hệ điều hành, phương thức truyền tải (transport), cấu hình trình biên dịch và một ví dụ tái hiện lỗi gọn nhẹ trong một [issue](https://github.com/omnitron-dev/omni/issues).
