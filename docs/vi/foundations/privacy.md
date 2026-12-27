---
id: "vi/foundations/privacy"
slug: "/vi/docs/foundations/privacy"
title: "Quyền riêng tư và quyền sở hữu"
description: "Nền tảng full-stack tự lưu trữ: nơi lưu giữ mã nguồn, dữ liệu vận hành, thông tin xác thực và mặt phẳng điều khiển của bạn, cùng các kết nối do bạn lựa chọn."
locale: "vi"
canonicalId: "foundations/privacy"
canonicalSha256: "6e225549c3965cca"
---

# Hệ thống của bạn. Ranh giới của bạn. {#your-system-your-boundary}

Omnitron ra đời dành cho những ai muốn xây dựng và vận hành một hệ thống hoàn chỉnh
mà không phải giao phó mặt phẳng điều khiển hay dữ liệu vận hành cho một nhà cung cấp phần mềm.
Bạn tự chọn máy chủ, hạ tầng lưu trữ, mạng và những người được phép quản trị hệ thống.
Mặt phẳng điều khiển chạy trên chính hạ tầng của bạn. Khi cài đặt SDK, trình quản lý gói sẽ gửi yêu cầu tải gói đến [registry của Omnitron](../getting-started/package-registry.md). Quá trình tải xuống là công khai. Hãy tách biệt thông tin xác thực phục vụ việc xuất bản gói khỏi môi trường cài đặt và môi trường runtime.

Đó là lý do cho một nền tảng full-stack. **Titan** chạy logic ứng dụng,
**Netron** kết nối hệ thống, **Prism** xây dựng giao diện, **Lumen** xuất bản tài liệu
tri thức, và **Omnitron supervisor** vận hành các tiến trình cùng hạ tầng.
Cùng một hệ thống có thể chạy trên máy phát triển, máy chủ riêng hoặc máy chủ đám mây
do bạn quản trị. Quyền lựa chọn nơi lưu trữ luôn thuộc về bạn.

## Quyền riêng tư là một ranh giới kiến trúc {#privacy-is-an-architectural-boundary}

```mermaid
flowchart TB
  Engineer["Engineer or authorised agent"]
  Visitor["Application user"]
  subgraph Boundary["Infrastructure and access policies you control"]
    Control["Omnitron CLI, Console and backend"]
    Runtime["Titan applications and Netron services"]
    Data[("Application data")]
    Operations[("Operational logs, metrics and history")]
    Artifacts[("Releases and backups")]
    Docs["Lumen documentation and local search"]
    Control -->|Manage| Runtime
    Runtime -->|Read and write| Data
    Runtime -->|Operational signals| Operations
    Control --> Artifacts
  end
  Engineer -->|Authenticated management| Control
  Visitor -->|Your application interface| Runtime
  Visitor -->|Read and search| Docs
```

Dữ liệu đo đạc vận hành tích hợp sẵn phục vụ **người vận hành của bạn**: nhật ký
ứng dụng, chỉ số tiến trình và lịch sử triển khai. Bộ chuyển tiếp cục bộ ghi dữ liệu
vào bộ thu thập nhật ký Omnitron đã cấu hình. Cơ chế sao chép cụm (fleet replication)
gửi bản ghi tới bộ điều khiển do bạn cấu hình. Những luồng này không yêu cầu tài khoản
phân tích sản phẩm hay endpoint thu thập nào do Omnitron vận hành.

Việc tự lưu trữ giúp ranh giới này có thể kiểm tra được; nó không tự động giữ
mọi ứng dụng ở trạng thái riêng tư. Mã nguồn ứng dụng, các tích hợp, nhà cung cấp
lưu trữ và chính sách mạng của bạn sẽ quyết định phần luồng dữ liệu còn lại.

## Nắm rõ nơi đi của từng loại dữ liệu {#know-where-each-kind-of-data-goes}

| Dữ liệu | Chủ sở hữu và đích đến | Điều bạn quyết định |
| --- | --- | --- |
| Bản ghi và tệp phương tiện của ứng dụng | Cơ sở dữ liệu và kho lưu trữ đối tượng (object storage) của ứng dụng | Quyền truy cập, thời gian lưu giữ, mã hóa và sao lưu |
| Đầu ra stdout, stderr và sự kiện vòng đời ứng dụng | Nhật ký gửi cục bộ, kho lưu trữ log đã cấu hình và sao chép cụm tùy chọn | Dữ liệu ứng dụng phát ra, ai được quyền đọc và thời gian lưu giữ |
| Chỉ số tiến trình và lịch sử điều khiển | Bộ nhớ của node và cơ sở dữ liệu bộ điều khiển đã cấu hình | Thành viên cụm, quyền truy cập và thời gian lưu giữ |
| Mã nguồn và artifact phát hành | Thư mục làm việc, thư mục runtime đã cài đặt và kho lưu trữ bản phát hành đã cấu hình | Registry, máy build, quyền truy cập artifact và lựa chọn bản phát hành |
| Bản sao lưu | Đích đến được chọn trong cấu hình sao lưu của bạn | Lịch trình, thời gian lưu giữ, quyền truy cập khôi phục và xóa |
| Thông tin xác thực | Nhà cung cấp secret đã cấu hình và thông tin xác thực mà các tiến trình được ủy quyền cần | Nhà cung cấp, khóa, cơ chế xoay vòng khóa và quyền truy cập của tiến trình |
| Tìm kiếm tài liệu | Chỉ mục tìm kiếm tĩnh trong trình duyệt của người đọc | Nội dung nào được xuất bản; nội dung riêng tư phải được loại trừ trước khi xuất bản |

Các bản ghi vận hành có thể chứa dữ liệu nhạy cảm. Một đích lưu trữ riêng tư không
biến mật khẩu thành thứ an toàn để ghi vào log. Hãy giới hạn việc thu thập ngay từ nguồn
và cấp quyền truy cập chẩn đoán một cách có chủ đích. Xem thêm [khả năng quan sát](../omnitron/observability.md),
[bí mật](../omnitron/cli.md#secrets-encrypted-at-rest) và [sao lưu](../omnitron/cli.md#backups).

## Kết nối là một phần của thiết kế {#connections-are-part-of-the-design}

Việc vận hành mặt phẳng điều khiển không yêu cầu liên hệ với bất kỳ đám mây Omnitron nào.
Các kết nối khác đều phục vụ những mục đích cụ thể:

- **Cài đặt và cấp phát (provisioning)** có thể tải xuống các gói, Node.js, mã nguồn hoặc
  container image từ các registry đã cấu hình và dịch vụ phân phối thượng nguồn.
  Một runtime tự lưu trữ không đồng nghĩa với trình cài đặt ngoại tuyến.
- **Quản trị từ xa** kết nối tới các node mà bạn đăng ký. Danh tính máy chủ SSH
  và thẩm quyền RPC là hai bước kiểm tra tách biệt. Chỉ đăng nhập SSH thành công
  không đồng nghĩa với việc được cấp phép thực hiện mọi thao tác trong Console.
- **Quan sát cụm (fleet observability)** kết nối các node tới bộ điều khiển và kho lưu trữ
  do bạn cấu hình. Bộ điều khiển có thể là một máy trạm hoặc một máy chủ trong mạng quản trị;
  vị trí của nó không bị áp đặt bởi nhà cung cấp phần mềm.
- **Các tích hợp tùy chọn** có thể liên hệ với dịch vụ mail, lưu trữ, giám sát hoặc
  dịch vụ ứng dụng bên ngoài khi được cấu hình. Hãy rà soát các đích đến này như một phần
  trong quy trình triển khai của riêng bạn.

Tài liệu hướng dẫn này phục vụ phông chữ và chỉ mục tìm kiếm đi kèm trực tiếp với trang web.
Tính năng tìm kiếm chạy cục bộ. Việc nhấn vào liên kết nguồn bên ngoài sẽ rời khỏi trang, và việc
mở một ví dụ bản đồ có thể liên hệ tới nhà cung cấp tile mà ví dụ đó chọn. Nền tảng lưu trữ tĩnh
cũng có chính sách ghi nhật ký truy cập riêng.

## Quyền điều khiển phải có trách nhiệm giải trình {#control-must-remain-accountable}

Quyền riêng tư, bảo mật và độ tin cậy giải quyết những câu hỏi khác nhau:

| Câu hỏi | Cơ chế |
| --- | --- |
| Ai nhận dữ liệu? | Các đích lưu trữ và đích mạng tường minh nằm dưới quyền kiểm soát của bạn |
| Ai được phép thay đổi hệ thống? | RPC đã xác thực, vai trò người vận hành, socket cục bộ riêng tư và danh tính node đáng tin cậy |
| Một thao tác thực sự đã thay đổi những gì? | Kế hoạch theo phạm vi, bản sửa đổi đã ghi nhận, danh tính bản phát hành và biên nhận thao tác |
| Điều gì vẫn tồn tại khi mặt phẳng điều khiển bị gián đoạn? | Ở chế độ resident, quyền sở hữu ứng dụng độc lập, nhật ký bền vững và khôi phục backend có giám sát |
| Làm thế nào để khôi phục sau một bản cập nhật? | Các artifact được giữ lại, cơ chế hoàn tác đã rà soát và trạng thái sẵn sàng được quan sát; quá trình di chuyển dữ liệu ứng dụng cần có kế hoạch khôi phục riêng |

CLI, Console và các tích hợp agent đều sử dụng chung các dịch vụ backend. Một agent
chỉ được nhận thẩm quyền phù hợp với tác vụ của nó. Việc kết nối một agent hay
sử dụng RPC có định kiểu không làm cho chỉ dẫn của nó trở nên đáng tin cậy tuyệt đối
hay hành động của nó không thể sai sót. [Mô hình truy cập](../omnitron/auth-rbac.md) và
[phạm vi thao tác](../omnitron/projects.md) định nghĩa rõ các ranh giới cụ thể đó.

## Full stack, nhưng không bắt buộc áp dụng mọi lớp {#full-stack-without-mandatory-adoption-of-every-layer}

Hãy sử dụng toàn bộ nền tảng khi bạn muốn một lộ trình thống nhất từ mã nguồn ứng dụng
đến khâu vận hành. Hãy sử dụng từng gói riêng lẻ khi chúng giải quyết một bài toán hẹp hơn:
một dịch vụ Titan có thể chạy trực tiếp dưới Node.js, và một tài liệu hướng dẫn Lumen có thể
được phục vụ dưới dạng tệp tĩnh. Trình giám sát (supervisor) là tùy chọn đối với những trường hợp đó.

Nền tảng sử dụng các thư viện phụ thuộc mã nguồn mở và tiện ích hệ thống; nó không
tuyên bố loại bỏ chuỗi cung ứng phần mềm hay nhu cầu bảo mật máy chủ.
Trách nhiệm của nó là làm cho các ranh giới của chính mình trở nên tường minh và có thể rà soát.
[Bản đồ full-stack](./architecture.md) cho thấy cách các gói phối hợp với nhau;
[bên trong một node](../omnitron/architecture.md) cho thấy nơi đặt quyền điều khiển và thực thi.
