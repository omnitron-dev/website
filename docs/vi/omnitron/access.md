---
id: "vi/omnitron/access"
slug: "/vi/docs/omnitron/access"
title: "Quyền truy cập Console"
description: "Các vai trò người dùng, quyền RPC hiệu lực, quản trị tài khoản và thu hồi phiên được chia sẻ giữa Console và CLI."
locale: "vi"
canonicalId: "omnitron/access"
canonicalSha256: "aecd45a07803fa46"
---

# Quyền truy cập Console {#console-access}

Trang **Access** (`/access`) hiển thị các quyền của tài khoản hiện tại. Quản trị viên có thể tạo tài khoản, thay đổi vai trò và thu hồi phiên. Lệnh `omnitron access` gọi cùng dịch vụ `OmnitronAccess` đó. Dịch vụ này chạy trên một master cùng với PostgreSQL và dịch vụ kiểm toán (audit).

## Một chính sách thống nhất trên mọi giao diện {#one-policy-across-interfaces}

Daemon công bố các phương thức kèm siêu dữ liệu Titan `@Public({ auth: … })`. `OmnitronAccess.describe()` đọc siêu dữ liệu đó từ các dịch vụ thực sự được đăng ký trong Netron và đánh giá bằng trình xác thực truy cập cùng trình quản lý ủy quyền của Titan. Trình duyệt nhận một danh mục các khả năng `service.method`; trình duyệt không duy trì một ma trận ánh xạ vai trò sang hành động thứ hai.

| Vai trò | Mục đích sử dụng | Ví dụ |
| --- | --- | --- |
| `viewer` | Quan sát hạ tầng | Trạng thái, nhật ký (logs), chỉ số (metrics), tình trạng hoạt động và lịch sử triển khai |
| `operator` | Vận hành ứng dụng | Quyền đọc của viewer cộng với vòng đời ứng dụng, triển khai và các thao tác node được phép |
| `admin` | Quản trị control plane | Các thao tác của operator cộng với quản lý tài khoản, cấu hình, secret, terminal SSH và tự động hóa thực thi mã tùy ý |

Các thao tác đọc trace (`getTrace`, `queryTraces`, `getServiceMap`) cho phép viewer thực hiện.
Thao tác thu nạp trace (`ingestSpan`, `ingestBatch`) ghi dữ liệu giám sát và yêu cầu
`operator` hoặc `admin`; quyền truy cập của viewer không bao gồm việc gửi dữ liệu đo từ xa (telemetry).
Các phương thức RPC này không ngầm cấp quyền truy cập cho danh tính máy.

Đây là các vai trò daemon hiện có, được định nghĩa thông qua `@omnitron-dev/access/roles`. Quyền cấp phát chính xác đến từ từng phương thức RPC, không phải từ bảng tóm tắt này. `service_role` là một danh tính máy riêng biệt và không thể gán cho tài khoản người dùng.

Điểm nhập hẹp `@omnitron-dev/prism/auth` của Prism cung cấp các guard mà không cần nhập biểu mẫu hay bố cục xác thực. Console kiểm soát điều hướng, truy cập trang, các điều khiển thay đổi dữ liệu và hộp thoại dựa trên danh mục này. Danh mục được làm mới mỗi 15 giây khi trang đang hiển thị; nếu việc làm mới thất bại, các quyền hiệu lực sẽ bị xóa cho đến khi xác minh thành công trở lại. Việc thay đổi vai trò được máy chủ thực thi độc lập với chu kỳ làm mới này.

Một quyền cấp phát trong danh mục mô tả quy tắc ở mức phương thức. Quyền sở hữu tài nguyên, phiên đang hoạt động và các kiểm tra khác vẫn được áp dụng trong quá trình gọi hàm. Các chính sách động cần đối số lời gọi được đánh dấu là **Conditional**, và giao diện người dùng không cấp quyền dự đoán trước cho chúng. Một thành phần giao diện bị ẩn không bao giờ thay thế cho việc ủy quyền ở phía máy chủ.

## Quản lý tài khoản {#manage-accounts}

Trong **Access → Console accounts**, tạo một tài khoản định danh với vai trò có ít quyền nhất nhưng vẫn phù hợp. Khi tạo mới, vai trò mặc định là viewer. Tên người dùng cho phép 1–128 chữ cái, chữ số và các ký tự `. _ @ + -`, bắt đầu bằng một chữ cái hoặc chữ số. Mật khẩu ban đầu và các lần đổi mật khẩu sau đều sử dụng cùng quy tắc kiểm tra: ít nhất 15 ký tự Unicode và tối đa 256 byte UTF-8. Thông tin bí mật (secret) không bao giờ xuất hiện trong danh sách tài khoản hay chi tiết kiểm toán.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access create deployer --role operator --display-name 'Deployment operator' --password-stdin
```

Trên terminal, `--password-stdin` mở một dấu nhắc ẩn. Dữ liệu từ pipe được đọc cho đến EOF. Không đặt mật khẩu trong đối số shell hoặc các script được lưu vào mã nguồn. Việc tạo tài khoản trên trình duyệt yêu cầu HTTPS, ngoại trừ địa chỉ loopback phục vụ phát triển cục bộ.

Danh sách tài khoản chứa tối đa 100 mục và một con trỏ tiếp tục (continuation cursor). Sử dụng `omnitron access users --after <id>` để xem trang tiếp theo. Cờ toàn cục `--json` được hỗ trợ.

### Đăng nhập đồng thời {#concurrent-sign-ins}

Các lần kiểm tra mật khẩu thất bại cho cùng một tài khoản được tích lũy trong PostgreSQL ngay cả khi nhiều yêu cầu đến cùng lúc. Một khi bị khóa, tài khoản sẽ từ chối các lượt đăng nhập mới cho đến thời hạn được ghi nhận. Một lần đăng nhập thành công sẽ kiểm tra lại bản ghi mật khẩu hiện tại, trạng thái khóa và vai trò, sau đó tạo phiên và đặt lại bộ đếm trong một giao dịch (transaction) duy nhất. Lỗi cơ sở dữ liệu sẽ hoàn tác (rollback) cả hai thao tác ghi. Chính sách tương tự cũng được áp dụng khi yêu cầu Console đi tới dịch vụ qua HTTP hoặc WebSocket.

## Thay đổi vai trò và thu hồi phiên {#change-roles-and-revoke-sessions}

Trước tiên hãy xem lại vai trò hiện tại, sau đó gửi vai trò đó làm giá trị kỳ vọng trước đó:

```bash
omnitron access role <account-id> operator --expect viewer
omnitron access revoke <account-id>
```

Các thay đổi vai trò được tuần tự hóa (serialize) trong PostgreSQL và xác thực lại tác nhân thực hiện bên trong giao dịch. Một giá trị vai trò kỳ vọng đã cũ sẽ thất bại thay vì ghi đè thay đổi của quản trị viên khác. Không thể giáng cấp quản trị viên cuối cùng. Một quản trị viên là con người không thể tự thay đổi vai trò của chính mình; hãy nhờ một quản trị viên khác thực hiện. CLI cục bộ chỉ dành cho chủ sở hữu vẫn giữ nguyên luồng khôi phục được hệ điều hành ủy quyền.

Việc thay đổi vai trò sẽ xóa các phiên của tài khoản đó và ghi nhận `account.role.change` trong cùng một giao dịch. Tạo tài khoản ghi nhận `account.create`; thu hồi phiên tường minh ghi nhận `account.sessions.revoke`. Nếu thao tác chèn bản ghi kiểm toán thất bại, giao dịch sẽ được hoàn tác. Xem các sự kiện trong **Audit** hoặc bằng lệnh `omnitron audit --resource account`.

Nhật ký kiểm toán (audit trail) phân biệt giữa bên gọi là con người hoặc CLI cục bộ (`user`), một peer thuộc control-plane (`service`) và tác vụ daemon tự trị (`system`). Một dịch vụ giữ nguyên subject ID đã xác thực của nó; việc có ID không biến nó thành tài khoản con người. Console và CLI hiển thị loại dịch vụ bên cạnh ID đó. Các dòng kiểm toán hiện có giữ nguyên bằng chứng ban đầu và không bị gán nhãn lại về sau.

Sau khi commit, daemon vô hiệu hóa các token được lưu trong bộ nhớ đệm (cache) và tước bỏ thẩm quyền khỏi các persistent peer đã được chấp nhận. Một quá trình xác thực đang diễn ra không thể khôi phục quyền được lưu đệm sau khi đã bị thu hồi. SSH kiểm tra phiên đang hoạt động trên mọi thao tác và trong chu kỳ quét vòng đời hai giây. Tài khoản cần đăng nhập lại để nhận vai trò mới.

Mọi lời gọi HTTP, WebSocket và TCP đã xác thực cũng đều kiểm tra danh tính được chấp nhận của nó. JWT của người dùng yêu cầu một phiên master đang hoạt động (`sid`); một vai trò đã ký nhưng không có phiên là không đủ. Việc thay đổi vai trò sẽ từ chối một peer hiện có thay vì thay đổi quyền của nó sau cổng kiểm tra phương thức. JWT hết hạn phải được gia hạn ngay cả khi socket của nó vẫn giữ kết nối. Sự cố kho lưu trữ phiên sẽ trả về `503 SESSION_STORE_UNAVAILABLE`, chứ không trả về lỗi thu hồi giả.

Các đăng ký nhận sự kiện (event subscription) kiểm tra lại thẩm quyền trước mỗi lần gửi. Mỗi peer có một lượt gửi đang thực thi, tối đa 256 sự kiện trong hàng đợi và 1 MiB tải trọng (payload) hàng đợi; mỗi sự kiện riêng lẻ bị giới hạn ở 256 KiB. Lỗi ủy quyền, hết thời gian gửi hoặc tràn hàng đợi sẽ đóng luồng (stream) để Console quay lại cơ chế thăm dò (polling). Đây là luồng thông báo trực tiếp, không phải nhật ký sự kiện có thể phát lại; việc kết nối lại sẽ làm mới trạng thái chuẩn xác từ máy chủ.

Thu hồi sẽ chấm dứt các phiên; thao tác này không vô hiệu hóa tài khoản hay thay đổi mật khẩu. Chủ sở hữu có thể đăng nhập lại. Việc tự đổi mật khẩu sẽ giữ nguyên phiên của người gọi và thu hồi các phiên còn lại. Đăng xuất cũng làm mất hiệu lực thẩm quyền được lưu đệm cho phiên bị ảnh hưởng.

## Phạm vi và điểm mở rộng {#scope-and-extension-points}

Các vai trò của Console quản lý việc quản trị hạ tầng. Người dùng ứng dụng, thành viên tổ chức và các chính sách riêng theo tenant thuộc về tầng truy cập của ứng dụng; xem [Xác thực và ủy quyền](../auth/index.md). Việc chọn một dự án trong Console chỉ lọc không gian làm việc và **không phải** là ranh giới bảo mật giữa các tenant.

Phiên bản phát hành này quản lý ba vai trò daemon cố định. Phiên bản chưa bổ sung tính năng chỉnh sửa vai trò tùy chỉnh, cấp quyền theo từng dự án, lời mời, tạm ngưng tài khoản, SSO, passkey hoặc đăng ký MFA. Chỉ riêng các trường xác thực hai yếu tố trong cơ sở dữ liệu không tự kích hoạt các luồng đó. Hãy bổ sung các tính năng như vậy thông qua chính sách truy cập dùng chung và ủy quyền phía máy chủ trước khi hiển thị các điều khiển trên Console.

## Kích hoạt {#activation}

Cập nhật backend master và Console thành một bản phát hành thống nhất. Trước khi chuyển đổi
frontend đang phục vụ, hãy kiểm tra `omnitron access show` với master đã được khởi động lại.
Một daemon cũ hơn không có `OmnitronAccess` không thể cung cấp danh mục quyền;
khi đó giao diện mới sẽ từ chối truy cập thay vì tự suy diễn quyền cấp phát. Xem
[quy trình build Console](./console.md#production-build) để chuẩn bị tài nguyên kiểm thử
trước khi thay thế frontend đang chạy.

## Triển khai và kiểm thử {#implementation-and-validation}

Phần triển khai nằm trong `apps/omnitron/src/services/access.rpc-service.ts`, `shared/roles.ts`, `shared/dto/access.ts` và `webapp/src/auth/access.tsx`. Các phương thức công khai mới tự động xuất hiện trong danh mục; các hành động UI mới phải sử dụng quyền RPC được định kiểu tương ứng.

Các bài kiểm thử tích hợp kiểm tra giao dịch PostgreSQL thực tế và ủy quyền HTTP: ranh giới vai trò, chỉnh sửa dữ liệu cũ (stale edit), bảo vệ quản trị viên cuối cùng, hoàn tác khi ghi kiểm toán lỗi và thu hồi token được lưu đệm. Một bài kiểm thử hồi quy HTTP riêng xác minh rằng viewer có thể đọc trace nhưng không thể
thu nạp span hay batch, và các lời gọi bị từ chối không bao giờ chạm tới collector.
Các bài kiểm thử trình duyệt bao phủ các quyền đang chờ cấp, lỗi làm mới, thay đổi tài khoản và cô lập quyền của viewer. Xem [không gian làm việc SSH](./terminal.md) để biết quyền sở hữu và giới hạn riêng của terminal.

## Tự động hóa và các agent tương lai {#automation-and-future-agents}

Các phương thức pipeline của Xec yêu cầu vai trò `admin`, bao gồm cả việc đọc định nghĩa và lịch sử chạy. Một lượt chạy sẽ xác thực lại phiên của người dùng và yêu cầu một ý định kiểm toán bền vững (durable audit intent) cùng phiên bản định nghĩa đã được rà soát. Quyền quản lý vòng đời ứng dụng của operator không cấp quyền thực thi shell tùy ý. Xem [tự động hóa Xec](./automation.md).

Các bản build phát hành tuân theo cùng ranh giới đó: operator build mã dự án đã đăng ký
bằng các thiết lập đã khai báo của nó. Việc chỉ định rõ nguồn SDK hoặc ghi đè biến môi trường không rỗng
yêu cầu quản trị viên được xác thực lại và có ý định kiểm toán bền vững trước khi
thực thi. Cả hai thao tác này đều có thể làm thay đổi mã nguồn mà các công cụ thực thi. Bản ghi kiểm toán chỉ bao gồm
tên biến môi trường, không lưu giá trị của chúng; việc thu hồi phiên trong lúc ghi kiểm toán
sẽ ngăn quá trình build bắt đầu.

Máy chủ MCP cục bộ sử dụng Unix socket quản trị của chủ sở hữu daemon. Việc chọn công cụ trong một agent client không làm giảm thẩm quyền nền tảng đó. Đây không phải là danh tính được ủy quyền. Các agent nhúng yêu cầu một broker, các worker cô lập và các quyền cấp phát theo phạm vi tài nguyên được đánh giá bởi cùng tầng truy cập này; tài liệu [thiết kế agent](./agents.md) mô tả ranh giới và các bài kiểm thử chấp nhận. Luồng ủy quyền đó hiện chưa được kích hoạt.
