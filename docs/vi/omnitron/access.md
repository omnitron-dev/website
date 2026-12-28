---
id: "vi/omnitron/access"
slug: "/vi/docs/omnitron/access"
title: "Quyền truy cập Console"
description: "Các vai trò người dùng, quyền RPC hiệu lực, quản trị tài khoản và thu hồi phiên dùng chung giữa Console và CLI."
locale: "vi"
canonicalId: "omnitron/access"
canonicalSha256: "16b40722e8bba52c"
---

# Quyền truy cập Console {#console-access}

Trang **Access** (`/access`) hiển thị các quyền của tài khoản hiện tại. Quản trị viên có thể tạo tài khoản, thay đổi vai trò và thu hồi phiên. Lệnh `omnitron access` gọi cùng dịch vụ `OmnitronAccess`. Dịch vụ này chạy trên master cùng với PostgreSQL và dịch vụ audit.

## Một chính sách thống nhất trên các giao diện {#one-policy-across-interfaces}

Daemon công bố các phương thức kèm metadata Titan `@Public({ auth: … })`. `OmnitronAccess.describe()` đọc metadata đó từ các dịch vụ thực sự được đăng ký trong Netron và đánh giá bằng trình xác thực quyền truy cập cùng trình quản lý phân quyền của Titan. Trình duyệt nhận được danh mục các năng lực `service.method`; nó không duy trì một ma trận ánh xạ vai trò-hành động thứ hai.

| Vai trò | Mục đích sử dụng | Ví dụ |
| --- | --- | --- |
| `viewer` | Quan sát hạ tầng | Trạng thái, log, số liệu, tình trạng sức khỏe và lịch sử triển khai |
| `operator` | Vận hành ứng dụng | Quyền đọc của viewer cộng với vòng đời, triển khai và các thao tác node được phép |
| `admin` | Quản trị control plane | Các hành động của operator cộng với tài khoản, cấu hình, secret, terminal SSH và tự động hóa mã tùy ý |

Các thao tác đọc trace (`getTrace`, `queryTraces`, `getServiceMap`) cho phép viewer thực hiện.
Thao tác ghi nhận trace (`ingestSpan`, `ingestBatch`) ghi dữ liệu giám sát và yêu cầu
`operator` hoặc `admin`; quyền viewer không bao gồm việc gửi dữ liệu telemetry.
Các phương thức RPC này không ngầm cấp quyền truy cập cho danh tính máy.

Đây là các vai trò daemon hiện có, được định nghĩa thông qua `@omnitron-dev/access/roles`. Quyền cấp cụ thể đến từ từng phương thức RPC, không phải từ bảng tóm tắt này. `service_role` là một danh tính máy riêng biệt và không thể gán cho tài khoản con người.

Điểm vào gọn nhẹ `@omnitron-dev/prism/auth` của Prism cung cấp các guard mà không import biểu mẫu hay bố cục xác thực. Console kiểm soát điều hướng, truy cập trang, các nút điều khiển thay đổi dữ liệu và hộp thoại dựa trên danh mục quyền. Nó tự làm mới mỗi 15 giây khi trang đang hiển thị; nếu lần làm mới thất bại, các quyền hiệu lực sẽ bị xóa cho đến khi xác minh thành công. Thay đổi vai trò được máy chủ thực thi độc lập với chu kỳ làm mới này.

Một quyền cấp trong danh mục mô tả quy tắc ở mức phương thức. Quyền sở hữu tài nguyên, phiên đang hoạt động và các kiểm tra khác vẫn được áp dụng trong lúc gọi. Các chính sách động cần tham số của lời gọi được đánh dấu là **Conditional**, và giao diện người dùng sẽ không cấp quyền suy đoán cho chúng. Một nút điều khiển bị ẩn không bao giờ thay thế cho bước phân quyền ở máy chủ.

## Quản lý tài khoản {#manage-accounts}

Trong **Access → Console accounts**, hãy tạo một tài khoản định danh với vai trò có ít đặc quyền nhất phù hợp. Khi tạo mặc định sẽ là viewer. Tên người dùng cho phép 1–128 ký tự chữ cái, chữ số và `. _ @ + -`, bắt đầu bằng chữ cái hoặc chữ số. Mật khẩu ban đầu và các lần đổi mật khẩu sau đó dùng chung quy tắc kiểm tra: ít nhất 15 ký tự Unicode và tối đa 256 byte UTF-8. Secret không bao giờ xuất hiện trong danh sách tài khoản hay chi tiết audit.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access create deployer --role operator --display-name 'Deployment operator' --password-stdin
```

Trên terminal, `--password-stdin` mở một lời nhắc ẩn. Đầu vào qua pipe được đọc cho đến EOF. Không đặt mật khẩu trong tham số shell hoặc các script được commit vào mã nguồn. Việc tạo tài khoản trên trình duyệt yêu cầu HTTPS, ngoại trừ loopback dùng cho phát triển cục bộ.

Danh sách tài khoản chứa tối đa 100 mục và một con trỏ tiếp nối. Dùng `omnitron access users --after <id>` để lấy trang tiếp theo. Cờ toàn cục `--json` được hỗ trợ.

### Đăng nhập đồng thời {#concurrent-sign-ins}

Các lần kiểm tra mật khẩu thất bại cho cùng một tài khoản được tích lũy trong PostgreSQL ngay cả khi nhiều yêu cầu đến cùng lúc. Khi đã bị khóa, tài khoản sẽ từ chối các lượt đăng nhập mới cho đến thời hạn đã ghi nhận. Một lần đăng nhập thành công sẽ kiểm tra lại bản ghi mật khẩu hiện tại, trạng thái khóa và vai trò, sau đó tạo phiên và đặt lại bộ đếm trong cùng một transaction. Lỗi cơ sở dữ liệu sẽ rollback cả hai thao tác ghi. Chính sách tương tự được áp dụng khi yêu cầu Console đi đến dịch vụ qua HTTP hoặc WebSocket.

## Thay đổi vai trò và thu hồi phiên {#change-roles-and-revoke-sessions}

Kiểm tra vai trò hiện tại trước, sau đó gửi giá trị đó làm giá trị trước đó dự kiến:

```bash
omnitron access role <account-id> operator --expect viewer
omnitron access revoke <account-id>
```

Các thay đổi vai trò được tuần tự hóa trong PostgreSQL và xác thực lại tác nhân thực hiện bên trong transaction. Giá trị vai trò dự kiến đã cũ sẽ thất bại thay vì ghi đè thay đổi của một quản trị viên khác. Không thể giáng cấp quản trị viên cuối cùng. Một quản trị viên con người không thể tự thay đổi vai trò của chính mình; hãy nhờ một quản trị viên khác. CLI cục bộ chỉ dành cho chủ sở hữu vẫn giữ đường dẫn khôi phục được hệ điều hành ủy quyền.

Thay đổi vai trò sẽ xóa các phiên của tài khoản đó và ghi lại `account.role.change` trong cùng transaction. Tạo tài khoản ghi lại `account.create`; thu hồi tường minh ghi lại `account.sessions.revoke`. Nếu thao tác ghi audit thất bại, transaction sẽ rollback. Xem các sự kiện trong **Audit** hoặc bằng lệnh `omnitron audit --resource account`.

Nhật ký audit phân biệt giữa người gọi là con người hoặc CLI cục bộ (`user`), một peer thuộc control-plane (`service`) và tác vụ tự động của daemon (`system`). Một service giữ nguyên subject ID đã xác thực của nó; có ID không biến nó thành con người. Console và CLI hiển thị loại service bên cạnh ID đó. Các dòng audit hiện có giữ nguyên bằng chứng ban đầu và không bị gắn nhãn lại về sau.

Sau khi commit, daemon vô hiệu hóa các token đã cache và gỡ bỏ quyền hạn khỏi các peer kết nối bền vững đã được chấp nhận. Một quá trình xác thực đang diễn ra không thể khôi phục quyền đã cache sau khi bị thu hồi. SSH kiểm tra phiên đang hoạt động trên mọi thao tác và trong chu kỳ quét vòng đời hai giây. Tài khoản cần đăng nhập lại để nhận vai trò mới.

Mọi lời gọi HTTP, WebSocket và TCP đã xác thực cũng kiểm tra danh tính được chấp nhận của nó. JWT của con người yêu cầu một phiên master đang hoạt động (`sid`); một vai trò đã ký nhưng không có phiên là không đủ. Thay đổi vai trò sẽ từ chối một peer đang tồn tại thay vì thay đổi quyền của nó sau cổng kiểm tra phương thức. Một JWT hết hạn phải được gia hạn ngay cả khi socket vẫn giữ kết nối. Sự cố kho lưu trữ phiên trả về `503 SESSION_STORE_UNAVAILABLE`, chứ không phải thu hồi giả.

Các đăng ký nhận sự kiện kiểm tra lại quyền hạn trước mỗi lần gửi. Mỗi peer có một lượt gửi đang diễn ra, tối đa 256 sự kiện trong hàng đợi và 1 MiB payload trong hàng đợi; mỗi sự kiện đơn lẻ bị giới hạn ở 256 KiB. Lỗi phân quyền, quá thời gian gửi hoặc tràn hàng đợi sẽ đóng luồng để Console quay lại cơ chế polling. Đây là luồng thông báo trực tiếp, không phải nhật ký sự kiện có thể phát lại; kết nối lại sẽ làm mới trạng thái có thẩm quyền.

Thu hồi chỉ kết thúc các phiên; nó không vô hiệu hóa tài khoản hay đổi mật khẩu. Chủ sở hữu có thể đăng nhập lại. Đổi mật khẩu của chính mình sẽ giữ lại phiên của người gọi và thu hồi các phiên khác. Đăng xuất cũng vô hiệu hóa quyền đã cache cho phiên bị ảnh hưởng.

## Phạm vi và điểm mở rộng {#scope-and-extension-points}

Các vai trò Console quản trị hạ tầng. Người dùng ứng dụng, tư cách thành viên tổ chức và các chính sách đặc thù theo tenant thuộc về lớp truy cập của ứng dụng; xem [Xác thực và phân quyền](../auth/index.md). Việc chọn một dự án trong Console chỉ lọc không gian làm việc và **không phải** ranh giới bảo mật tenant.

Phiên bản này quản lý ba vai trò daemon cố định. Nó không bổ sung chỉnh sửa vai trò tùy chỉnh, cấp quyền theo từng dự án, lời mời, tạm ngưng tài khoản, SSO, passkey đăng nhập cho người dùng Console thông thường hay đăng ký MFA (việc khôi phục chủ sở hữu cài đặt sử dụng nghi thức đăng ký passkey được ủy nhiệm riêng tại `/auth/owner-recovery/enroll`; xem [Khôi phục chủ sở hữu cài đặt](./auth-rbac.md#installation-owner-recovery)). Chỉ riêng các trường xác thực hai yếu tố trong cơ sở dữ liệu không kích hoạt các luồng đó. Hãy bổ sung các tính năng như vậy thông qua chính sách truy cập dùng chung và phân quyền phía máy chủ trước khi hiển thị điều khiển trên Console.

## Kích hoạt {#activation}

Cập nhật backend của master và Console trong cùng một bản phát hành. Trước khi chuyển đổi
frontend đang phục vụ, hãy kiểm tra `omnitron access show` đối với master vừa khởi động lại.
Một daemon cũ hơn không có `OmnitronAccess` không thể cung cấp danh mục quyền;
khi đó giao diện mới sẽ từ chối truy cập thay vì tự suy diễn quyền cấp. Xem
[quy trình build Console](./console.md#production-build) để biết cách kiểm chứng các
tài sản dựng trước mà không thay thế frontend đang chạy.

## Triển khai và kiểm chứng {#implementation-and-validation}

Phần triển khai nằm trong `apps/omnitron/src/services/access.rpc-service.ts`, `shared/roles.ts`, `shared/dto/access.ts` và `webapp/src/auth/access.tsx`. Các phương thức công khai mới tự động xuất hiện trong danh mục; các hành động giao diện mới phải sử dụng quyền RPC được định kiểu tương ứng của chúng.

Các bài kiểm thử tích hợp thực thi transaction PostgreSQL thật và phân quyền HTTP: ranh giới vai trò, chỉnh sửa cũ lỗi thời, bảo vệ admin cuối cùng, rollback khi ghi audit thất bại và thu hồi token đã cache. Một bài kiểm thử hồi quy HTTP riêng biệt xác minh rằng viewer có thể đọc trace nhưng không thể
gửi span hoặc batch, và các lời gọi bị từ chối không bao giờ chạm tới collector.
Các bài kiểm thử trình duyệt bao phủ quyền đang chờ xử lý, làm mới thất bại, thay đổi tài khoản và cô lập viewer. Xem [Không gian làm việc SSH](./terminal.md) để biết quyền sở hữu và giới hạn riêng của terminal.

## Tự động hóa và agent trong tương lai {#automation-and-future-agents}

Các phương thức pipeline Xec yêu cầu `admin`, bao gồm cả đọc định nghĩa và lịch sử chạy. Một lượt chạy xác thực lại phiên con người và yêu cầu một ý định audit bền vững cùng phiên bản định nghĩa đã được rà soát. Quyền vòng đời ứng dụng của operator không cấp quyền thực thi shell tùy ý. Xem [Tự động hóa Xec](./automation.md).

Các bản build phát hành tuân theo cùng ranh giới đó: operator build mã dự án đã đăng ký
bằng các thiết lập đã khai báo của nó. Một nguồn SDK tường minh hoặc phần ghi đè môi trường
khác rỗng yêu cầu một quản trị viên được xác thực lại và một ý định audit bền vững trước khi
thực thi. Cả hai đều có thể thay đổi công cụ mã nguồn nào được thực thi. Bản ghi audit chỉ lưu
tên biến môi trường, không lưu giá trị; việc thu hồi trong lúc ghi audit sẽ
ngăn bản build bắt đầu.

Máy chủ MCP cục bộ sử dụng Unix socket quản trị của chủ sở hữu daemon. Việc chọn công cụ trong một client agent không làm giảm quyền hạn nền tảng đó. Đây không phải danh tính được ủy quyền. Các agent nhúng yêu cầu một broker, các worker cô lập và các quyền cấp theo phạm vi tài nguyên được đánh giá bởi cùng lớp truy cập này; tài liệu [thiết kế agent](./agents.md) mô tả ranh giới và các bài kiểm thử nghiệm thu. Đường dẫn ủy quyền đó hiện chưa được bật.
