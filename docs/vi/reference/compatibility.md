---
id: "vi/reference/compatibility"
slug: "/vi/docs/reference/compatibility"
title: "Tính tương thích và trạng thái"
description: "Yêu cầu runtime, ranh giới gói, quy tắc đánh phiên bản và sự khác biệt giữa các API đã triển khai với các đề xuất thiết kế."
locale: "vi"
canonicalId: "reference/compatibility"
canonicalSha256: "b42719a612b51724"
---

# Tính tương thích và trạng thái {#compatibility-and-status}

[Chỉ mục API](./api-index.mdx) ghi lại một snapshot Git của các export công khai. Hãy đối chiếu commit hiển thị tại đó với bản build bạn đang sử dụng. Nếu cài đặt từ registry, hãy tham khảo các file khai báo đi kèm và tag ứng với đúng phiên bản gói của bạn. [Ghi chú phát hành](../community/changelog.md) có liên kết tới các tính năng đã ra mắt cùng tài liệu hướng dẫn tương ứng.

| Thành phần | Yêu cầu hoặc ranh giới |
| --- | --- |
| Titan | Node.js 22 trở lên (tùy chọn Bun `>=1.2.0`), ESM |
| Lumen, `titan-lumen`, `netron-react` và `testing` | Node.js 22.12 trở lên (`>=22.12.0`) |
| Omnitron CLI và daemon | Node.js 22.14+ trên nhánh 22.x, 23.6+ trên nhánh 23.x, hoặc 24+ ([yêu cầu cài đặt](../getting-started/installation.md#prerequisites)) |
| Nhật ký tác vụ lưu trữ (`openStorageJournal`) | Máy chủ POSIX và `node:sqlite` của Node.js có hỗ trợ `enableDefensive` cùng `StatementSync.prototype.iterate` (mốc đã kiểm thử: Node.js 24.13.0) |
| Workspace mã nguồn | pnpm 12.31.0; sử dụng đúng phiên bản được khai báo trong trường `packageManager` ở thư mục gốc |
| Ứng dụng TypeScript | Legacy decorator và decorator metadata; xem [hướng dẫn bắt đầu nhanh](../getting-started/quickstart.md) |
| RPC trên trình duyệt | `netron-browser`; HTTP và WebSocket, độc lập với framework UI |
| Tích hợp React | `netron-react` và Prism; tham khảo `peerDependencies` của từng gói để biết các phụ thuộc React và UI |
| Các runtime khác | [Kiểm thử đa runtime](../testing/cross-runtime.md) chỉ áp dụng cho một số gói nhất định; không đồng nghĩa với việc hỗ trợ chạy daemon trên Bun hoặc Deno |
| Daemon IPC | Unix socket; hãy kiểm tra hệ điều hành và môi trường triển khai mục tiêu trước khi sử dụng daemon |
| Cấp phát hạ tầng | Dùng Docker cho hạ tầng chạy trên container; triển khai [bare-metal](../deployment/bare-metal.md) có các yêu cầu riêng |
| Trang tài liệu | Một ứng dụng dùng Lumen độc lập với manifest và phiên bản TypeScript riêng; sử dụng SDK bridge chuẩn cho mã nguồn chưa phát hành và registry lock cho các gói đã phát hành |

## API đã triển khai so với thiết kế {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) và [Luồng sự kiện](../omnitron/flows.md) bao gồm các quy trình làm việc đã có từ phiên bản 0.4.15 (bản phát hành hiện tại: `0.4.47`). Các trang được gắn nhãn **Design proposal** hoặc **Design RFC** mô tả những đảm bảo bổ sung hoặc hành vi ở cấp độ ứng dụng. [Phần phân quyền](../auth/index.md) cũng bao gồm các thiết kế như vậy; đây không phải là một công tắc để cài đặt sẵn toàn bộ hệ thống phân quyền.

Daemon định nghĩa các vai trò vận hành gồm `admin`, `operator` và `viewer`. Quyền truy cập được kiểm tra dựa trên danh sách vai trò tường minh của từng phương thức. Thông tin xác thực của control-plane sử dụng một danh tính dịch vụ riêng biệt. Xem [Xác thực & RBAC](../omnitron/auth-rbac.md) để nắm rõ các ranh giới; từng ứng dụng sẽ tự định nghĩa vai trò cho người dùng cuối của mình.

## Đánh số phiên bản {#versioning}

Omnitron đang ở giai đoạn trước 1.0. Một bản phát hành minor vẫn có thể làm thay đổi contract công khai.
Trước khi nâng cấp:

1. Đọc [nhật ký thay đổi](../community/changelog.md) và tài liệu hướng dẫn chuyển đổi tương ứng.
2. Commit file lock của gói và build từ đúng đồ thị phụ thuộc đó.
3. Biên dịch cả server và client theo đúng contract dự kiến.
4. Chạy thử một lời gọi RPC thực tế, quy trình xác thực và quy trình khôi phục của bạn.
5. Lưu giữ artifact của phiên bản ứng dụng trước đó cùng kế hoạch khôi phục cơ sở dữ liệu.

Kiểu dữ liệu dùng chung giúp phát hiện mã nguồn không tương thích ngay trong quá trình biên dịch, nhưng không thể ngăn một client phiên bản cũ đã triển khai từ trước gọi tới một server phiên bản mới hơn. Hãy lên kế hoạch tương thích ngược hoặc triển khai đồng bộ cho trường hợp đó.

## Báo cáo sự cố tương thích {#reporting-a-compatibility-problem}

Hãy cung cấp phiên bản gói, phiên bản Node.js, hệ điều hành, transport, cấu hình trình biên dịch và một ví dụ tái hiện tối giản khi tạo [issue](https://github.com/omnitron-dev/omni/issues).
