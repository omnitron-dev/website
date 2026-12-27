---
id: "vi/foundations/composition"
slug: "/vi/docs/foundations/composition"
title: "Tổ hợp gói và ranh giới build"
description: "Ưu tiên chọn các primitive nhỏ gọn trước, sau đó mới bổ sung lớp truyền tải, giao diện người dùng và hạ tầng một cách có chủ đích."
locale: "vi"
canonicalId: "foundations/composition"
canonicalSha256: "d544ffbebc48c110"
---

# Tổ hợp gói và ranh giới build {#composition-and-build-boundaries}

Hãy chọn package theo đúng trách nhiệm. Một chính sách miền (domain policy)
dùng chung cần chạy được mà không cần server container; một component trình
duyệt không nên import mã cơ sở dữ liệu hay JWT. Hãy giữ danh mục ứng dụng,
các bất biến nghiệp vụ và quyền sở hữu dữ liệu ở phía ứng dụng. Chỉ thêm
các framework adapter tại ranh giới thực sự cần chúng.

| Nhu cầu | Bề mặt liên quan nhỏ nhất | Bổ sung khi cần |
| --- | --- | --- |
| Vai trò và quyết định phân quyền | `@omnitron-dev/access` | Preset nền tảng, bộ xác minh phiên, adapter tài nguyên |
| RPC trên trình duyệt | `@omnitron-dev/netron-browser/client` | Binding cho React và devtools |
| Các primitive giao diện React | `@omnitron-dev/prism/ui` | Bản đồ, trình soạn thảo, đồ thị tri thức và các entry point CSS tương ứng |
| Tiến trình dịch vụ và DI | `@omnitron-dev/titan/application` | Xác thực, cơ sở dữ liệu, bộ nhớ đệm và các module khác |
| Dữ liệu byte đối tượng | `@omnitron-dev/titan-storage` | Metadata ứng dụng, hạn mức, quyền sở hữu và chia sẻ |
| Giám sát tiến trình | `@omnitron-dev/omnitron` | Triển khai, telemetry và các quy trình vận hành |

## Giữ chính sách có tính di động {#keep-policy-portable}

Đặt định nghĩa vai trò và danh mục quyền trong một package ứng dụng dùng chung.
Server dùng nó để thực thi kiểm soát; UI dùng nó để hiển thị các thành phần
tương tác phù hợp. Bộ cấp phát và bộ xác minh token cũng sử dụng cùng cơ chế
mở rộng đó. Hãy tách biệt cấp bậc (rank) khỏi kế thừa (inheritance) để các
năng lực độc lập không bị gộp thành một thang bậc duy nhất.
[Hướng dẫn chính sách truy cập](../auth/access-policy.md) chứa các primitive
có thể chạy trực tiếp.

Các adapter chuyển đổi ngữ cảnh đã xác thực và trạng thái miền thành chính
sách đó. Chúng chịu trách nhiệm về cô lập tenant, ranh giới giao dịch, vô hiệu
hóa cache và hành vi khi xảy ra lỗi. Một lượt tra cứu thất bại tuyệt đối
không được vô tình tạo ra tập quyền không giới hạn. Không biến tên dịch vụ
hoặc schema của ứng dụng thành giá trị mặc định của framework.

## Đặt các tính năng nặng sau một ranh giới import {#keep-expensive-features-behind-an-import-boundary}

Import các primitive UI của Prism từ `/ui`. Nạp bản đồ, trình soạn thảo
nghiên cứu hoặc đồ thị tri thức từ entry point công khai riêng của từng tính
năng tại đúng nơi sử dụng tính năng đó. Import stylesheet của nó một cách
tường minh. [Hướng dẫn Prism](../frontend/prism/index.md) và
[chỉ mục API](../reference/api-index.mdx) liệt kê các đường dẫn được hỗ trợ.

Sử dụng `import type` cho các contract dùng chung. Tránh tạo một barrel dùng
chung export lại cả chính sách trình duyệt lẫn adapter Node: việc thực thi
barrel đó có thể kéo mã phía server vào bản build trình duyệt. Trường `exports`
trong manifest của package mới là ranh giới được hỗ trợ; một thư mục mã nguồn
không tự động trở thành đường dẫn import công khai.

## Xác minh artifact {#verify-the-artifact}

Kiểm tra kiểu (typecheck) chứng minh tính tương thích về kiểu. Ngoài ra, hãy
build các entry point thực tế cho trình duyệt và server, kiểm tra các module
cấu thành chúng và kiểm thử package đã đóng gói trong môi trường consumer.
Đo lường riêng biệt các fixture cô lập và toàn bộ chunk của ứng dụng. Duy trì
ngưỡng hồi quy cho các primitive nhỏ và xác nhận khả năng tree shaking thay vì
mặc định cho rằng `sideEffects: false` đảm bảo tối ưu bundle cho mọi consumer.

Sử dụng workspace dependency trong quá trình phát triển framework. Đối với
consumer trước khi xuất bản lên registry, một bản lưu trữ package được commit
kèm mã băm nội dung và lockfile sẽ đảm bảo tính di động giữa các máy. Một
symlink tuyệt đối cục bộ chỉ là tiện ích khi phát triển, không phải là một
dependency phát hành có thể tái lập.
