---
sidebar_position: 1
id: "vi/tutorial/index"
slug: "/vi/docs/tutorial"
title: "Tổng quan"
description: "Hướng dẫn 6 bước — từ thư mục trống đến ứng dụng được triển khai."
locale: "vi"
canonicalId: "tutorial/index"
canonicalSha256: "b5ce82eed75c60aa"
---

# Hướng dẫn — từ con số không đến triển khai hoàn chỉnh {#tutorial-from-zero-to-deployed}

Xây dựng tiếp từ [lệnh gọi HTTP đầu tiên](../getting-started/quickstart.md#inside-the-call).
Mỗi bước bổ sung một tầng và có phần kiểm tra trước khi bạn chuyển sang bước tiếp theo. Hãy sử dụng cùng một phiên bản phát hành Omnitron SDK xuyên suốt workspace. Các ví dụ này nhắm tới phiên bản 0.4.45.

Khi hoàn thành, bạn sẽ có:
- Một backend Titan với xác thực + cơ sở dữ liệu.
- Một frontend React + Prism + netron-react.
- Các bài kiểm thử từ unit / integration / E2E.
- Một hệ thống triển khai Docker Compose trên một máy chủ đơn (single-host).

## Các bước thực hiện {#the-steps}

| Bước | Nội dung xây dựng | Thời gian |
| ---- | -------------- | ---- |
| [1. Khởi tạo khung](./01-scaffold.md) | Monorepo trống → ứng dụng Titan đầu tiên chào thế giới | 10 phút |
| [2. Dịch vụ](./02-service.md) | Một dịch vụ RPC có kiểu dữ liệu được hỗ trợ bởi cơ sở dữ liệu thực | 20 phút |
| [3. Xác thực](./03-auth.md) | Đăng nhập JWT, phiên làm việc, các phương thức giới hạn theo vai trò | 25 phút |
| [4. Giao diện Frontend](./04-frontend.md) | Giao diện React + Prism + netron-react gọi dịch vụ của bạn | 30 phút |
| [5. Kiểm thử](./05-tests.md) | Độ phủ kiểm thử unit / module / integration / E2E | 25 phút |
| [6. Triển khai](./06-deploy.md) | Đưa stack Docker Compose lên máy chủ | 30 phút |

Tổng thời gian: ~2,5 giờ tính từ lúc bắt đầu từ đầu.

## Quy ước {#conventions}

- Bắt đầu mỗi bước tại thư mục gốc của workspace. Tạo các thư mục cha cho những tệp được nêu và thay thế mọi phần giữ chỗ được đánh dấu `<like this>`.
- Mỗi bước bắt đầu từ trạng thái kết thúc của bước trước đó.
- Mã nguồn hoàn chỉnh nằm tại `apps/api/` + `apps/web/` trong monorepo của bạn.

## Điều kiện tiên quyết {#prerequisites}

- [Node.js cho dịch vụ và supervisor](../getting-started/installation.md#prerequisites)
- pnpm 12 cùng với [định tuyến registry của dự án](../getting-started/package-registry.md#pnpm)
- Docker cho PostgreSQL cục bộ và bước triển khai
- Client `psql` cho các tệp SQL ở bước 2 và bước 3
- Trình soạn thảo mã nguồn (khuyên dùng VS Code cho TypeScript)

## Kiến thức giả định cho hướng dẫn này {#what-this-tutorial-assumes-you-know}

- TypeScript ở mức "Tôi đã từng phát hành một ứng dụng thực tế".
- React ở mức "useState + useEffect".
- Một chút kiến thức SQL.
- Git cơ bản.

Những gì bạn **không** cần biết trước:

- Kinh nghiệm về DI (chúng tôi sẽ giới thiệu khi cần).
- Các framework RPC (Netron sẽ tự giải thích cách hoạt động).
- Decorator (ở mức độ TypeScript, sẽ nắm bắt thông qua ví dụ).

## Sau khi hoàn thành {#when-youre-done}

Bạn sẽ biết cách:
- Định nghĩa một dịch vụ Titan và phơi bày nó qua Netron.
- Sử dụng DI container một cách hiệu quả.
- Kết nối xác thực + RLS.
- Xây dựng giao diện React với kiểu dữ liệu đầu-cuối (end-to-end).
- Kiểm thử ở mọi tầng.
- Đưa sản phẩm lên môi trường production.

Sau đó đào sâu hơn với [tài liệu tham khảo](../intro.md) — đầy đủ mọi module, mọi API và mọi công thức triển khai.
