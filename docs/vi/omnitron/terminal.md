---
id: "vi/omnitron/terminal"
slug: "/vi/docs/omnitron/terminal"
title: "Không gian làm việc SSH"
description: "Nhiều tab SSH thông qua Xec, với khóa máy chủ được ghim, phân quyền trực tiếp và các phiên có giới hạn dùng chung với CLI."
locale: "vi"
canonicalId: "omnitron/terminal"
canonicalSha256: "4391ff912bf6ab06"
---

# Không gian làm việc SSH {#ssh-workspace}

Mở **SSH workspace** từ thanh bên, hoặc **SSH** trên một nút đã đăng ký. Mỗi tab tạo một shell tương tác độc lập sử dụng danh tính SSH được cấu hình cho nút đó. Không gian làm việc hỗ trợ chế độ chia đôi màn hình, tìm kiếm trong terminal, điều chỉnh phông chữ, sao chép vùng chọn, chế độ chỉ đọc cục bộ và xem lại trước khi dán ký tự xuống dòng hoặc ký tự điều khiển.

Dịch vụ chạy trên một master với xác thực và nhật ký kiểm toán được lưu trên PostgreSQL. Daemon nắm giữ kết nối SSH. Thông tin xác thực luôn nằm trên máy chủ. Trình duyệt hiển thị terminal thông qua xterm.js được tải lười (lazy-load); CLI sử dụng cùng dịch vụ RPC `OmnitronTerminal`. Xec đảm nhiệm việc xác thực SSH, truyền tải giao thức và vòng đời kênh.

## Ranh giới tích hợp {#integration-boundary}

Phiên bản Omnitron CLI đã phát hành sử dụng `SSHClient` của Xec từ `@xec-sh/ssh`. [Omnitron 0.4.42](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/package.json) khai báo `^0.13.10` cho cả hai gói SSH và Xec lõi. [Danh sách kiểm tra phát hành](./release-readiness.md) giải thích cách đánh giá đạt chuẩn một bản cập nhật runtime trước khi kích hoạt trên bộ điều khiển.

Trình điều khiển terminal sử dụng các API dò khóa máy chủ (host-key probe), `connect` và `requestShell` của client dùng chung. Tham chiếu kết nối của nó công khai các sự kiện vòng đời; việc thực thi truyền tải thô vẫn được giữ ở mức nội bộ. Các hợp đồng kênh SSH và SFTP thuộc về `@xec-sh/ssh`. Omnitron chịu trách nhiệm phân quyền phiên, chọn đích, kích thước PTY, sắp xếp thứ tự đầu vào và lưu giữ đầu ra. Nó không thêm một protocol client thứ hai hay sao chép lại quy trình xác thực và vòng đời yêu cầu của Xec.

Các lệnh tự động và tác vụ tải lên sử dụng bộ điều hợp thực thi của Xec Core. Tải lên hàng loạt sở hữu một engine riêng để việc tắt quá trình truyền tải không thể đóng các kết nối điều khiển. Các tunnel mesh giữ hợp đồng thuê (lease) trong pool của gói SSH: giới hạn nhàn rỗi hoặc thời gian sống không thể đóng một kết nối đang có lease hoạt động. Khi tunnel cuối cùng đóng lại, quá trình thu hồi thông thường sẽ tiếp tục. Lỗi khi đóng tunnel được trả về cho chủ sở hữu của nó; nó không được báo cáo là dọn dẹp thành công. Các phiên terminal tương tác duy trì các giới hạn phiên riêng bên dưới thay vì kế thừa chính sách nhàn rỗi của automation pool.

## Làm việc với các tab {#working-with-tabs}

Đường dẫn điều hướng (breadcrumb) xác định không gian làm việc mà không lặp lại tiêu đề trang. Bộ chọn nút và **New SSH tab** luôn hiển thị; **Workspace actions** chứa tính năng xác minh khóa máy chủ, lệnh CLI tương đương và nhật ký kiểm toán.

Điều khiển bố cục mặc định là **1 pane**: chỉ tab đang chọn được hiển thị. Việc chọn **2 panes** sẽ bật rõ ràng chế độ chia đôi màn hình, hiển thị tab đang chọn và phiên ghép cặp của nó. Chuyển đổi qua lại giữa hai khung nhìn đang hiển thị sẽ hoán đổi lựa chọn đang hoạt động trong cặp đó mà không kéo thêm tab thứ ba vào; khi trỏ vào khung nhìn phụ, khung này được kích hoạt gọn gàng, trong khi chỉ khung chính hoặc khung đơn mới tự động nhận tiêu điểm bàn phím khi khởi tạo hoặc thay đổi bố cục. Mỗi khung được gắn nhãn bằng tên tab ổn định của nó. Không gian làm việc chia sẻ phần diện tích khả dụng giữa hai phiên: đặt cạnh nhau khi vùng nội dung rộng ít nhất 960 px, hoặc xếp chồng lên nhau nếu hẹp hơn. Cả hai khung đều nằm gọn trong cửa sổ. Khi đóng chỉ còn một tab, bố cục sẽ đặt lại về một khung. Bộ đệm cuộn (scrollback) cuộn độc lập trong từng terminal, và việc thay đổi kích thước cửa sổ hoặc thanh bên sẽ cập nhật kích thước PTY từ xa. Các tab vẫn duy trì kết nối khi điều hướng trong Console, bao gồm cả qua breadcrumb.

Mỗi khung cung cấp chế độ nhập liệu, tìm kiếm và menu **Terminal actions**. **READ** vô hiệu hóa thao tác gõ phím và dán cục bộ; nó không thay đổi quyền của tài khoản từ xa. Mở tìm kiếm bằng biểu tượng kính lúp hoặc tổ hợp phím **Ctrl/⌘ + Shift + F**. Nhấn **Enter** để chuyển tới kết quả khớp tiếp theo, **Shift + Enter** cho kết quả trước đó và **Escape** để quay lại shell. Menu thao tác cung cấp chức năng sao chép vùng chọn và cỡ chữ từ 10 đến 24 px, với nút đặt lại về 14 px. Mỗi tab có nút đóng riêng. Nhấn **Delete** trên một tab đang được chọn (focus) cũng yêu cầu thao tác tương tự. Một phiên đang chạy yêu cầu xác nhận nêu rõ đích của nó, kể cả khi tab đó không ở trạng thái hoạt động. Một phiên đã được báo cáo là đã đóng sẽ được gỡ bỏ cục bộ mà không cần xác nhận hay gọi RPC thêm lần nào nữa. Nếu shell thoát trong lúc hộp thoại xác nhận đang mở, thao tác đang chờ sẽ chuyển thành dọn dẹp tab cục bộ. Đóng tab đang hoạt động sẽ chọn tab liền kề; đóng tab cuối cùng sẽ trả tiêu điểm về **New SSH tab**. Số thứ tự tab vẫn giữ nguyên ổn định khi một tab khác bị xóa.

## Phản hồi kết nối và đóng phiên {#connection-and-closure-feedback}

**New SSH tab** tạo ngay một tab đang chờ. Tab này hiển thị tên nút và danh tính SSH, thời gian đã chờ và vẫn phản hồi mượt mà trong khi daemon mở shell. Không có tỷ lệ phần trăm hay giai đoạn bắt tay giả lập nào được hiển thị. Nếu chuyển sang tab khác, lựa chọn đó vẫn được giữ nguyên khi kết nối mới hoàn tất. Các yêu cầu mở trùng lặp bị chặn cho đến khi lần thử hiện tại trả về kết quả.

Một kết nối bị từ chối sẽ hiển thị lý do trong tab của nó và cung cấp nút **Retry connection**. Ngược lại, khi quá hạn truyền tải, trạng thái sẽ hiển thị **unconfirmed**: thao tác từ xa có thể vẫn đã diễn ra. Các shell chưa gắn kết chịu sự chi phối của thời gian chờ ngắt kết nối client của daemon; một yêu cầu trình duyệt thất bại không phải là bằng chứng cho thấy phiên đã đóng. Việc khám phá nút/chính sách thất bại có cơ chế thử lại riêng và không để lại trạng thái đang tải vĩnh viễn.

Các khung đã đóng giữ lại bộ đệm cuộn, lý do thoát và mã thoát khi có sẵn. Sau một lỗi đọc/ghi, đầu vào dừng ngay lập tức và Console yêu cầu đóng phiên. Phiên được hiển thị là **State unknown** cho đến khi việc đóng phiên đó được xác nhận. Thao tác đóng thủ công thất bại sẽ giữ lại tab cùng hộp thoại xác nhận, kèm theo lý do hiển thị rõ và tùy chọn thử lại. Đóng thành công sẽ gỡ bỏ tab. Chế độ nhập liệu chỉ đọc không ghi đè lên một phiên đã đóng hoặc kết nối không khả dụng.

## Xác minh máy chủ trước khi kết nối {#verify-the-host-before-connecting}

1. Đăng ký một nút với tên máy chủ SSH, cổng, người dùng và thông tin xác thực bằng các [lệnh quản lý nút](./cli.md#nodes-infrastructure-machines).
2. Mở **Workspace actions** (biểu tượng dấu ba chấm bên cạnh bộ chọn nút), sau đó chọn **Verify host key**. Daemon quan sát khóa của máy chủ trong một quá trình bắt tay không thực hiện xác thực.
3. So sánh dấu vân tay SHA256 với một nguồn tin cậy độc lập, chẳng hạn như bảng điều khiển cấp phát của máy chủ. Đối với máy chủ OpenSSH, quản trị viên có thể chạy:

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
   ```

4. Nhập dấu vân tay đã xác minh để lưu trạng thái tin cậy, sau đó chọn **New SSH tab**.

Một dấu vân tay quan sát được không phải là bằng chứng về danh tính máy chủ. Việc xác minh không được phép chỉ là sao chép khóa từ cùng một kết nối mạng không đáng tin cậy. Thao tác thay thế mã ghim (pin) sử dụng mã ghim trước đó làm điều kiện so sánh và hoán đổi (compare-and-swap) và đóng các phiên cho nút đó. Một mã ghim áp dụng cho máy chủ, cổng và tên người dùng đã đăng ký; việc thay đổi đích đó đòi hỏi phải xác minh lại.

Cùng một dấu vân tay đã đăng ký đó sẽ bảo vệ các lệnh tự động, tải tệp lên và tạo tunnel mesh. Đối với một đích tự động hóa chưa được ghim, Xec có thể sử dụng một mục `known_hosts` đáng tin cậy hiện có trên controller. Các phiên tương tác bắt buộc phải có mã ghim đăng ký đã được xác minh. Một stack chọn tài khoản SSH hoặc cổng khác phải cung cấp thông tin xác thực riêng của nó.

Khi thay thế một máy chủ, cổng SSH hoặc tài khoản đã đăng ký, hãy cung cấp hoặc xóa rõ ràng thông tin xác thực của nó trong cùng bản cập nhật đó. Nếu việc lưu thông tin xác thực mới thất bại, bản đăng ký thay thế sẽ vẫn ở trạng thái không có thông tin xác thực hoạt động. Hãy thử cập nhật lại bản đăng ký đó và xác minh dấu vân tay máy chủ của nó trước khi sử dụng. Một lệnh từ xa đã được gửi đi trước đó vẫn có thể hoàn tất sau khi thay đổi độ tin cậy.

Các mã ghim được lưu trữ trong kho lưu trữ trạng thái SQLite của daemon. Việc mở terminal yêu cầu mã ghim khớp chính xác trước khi xác thực. Quá trình dò khóa máy chủ và mở terminal sử dụng kết nối có giới hạn và vòng đời yêu cầu shell của Xec. Các pool bộ điều hợp SSH tách biệt các chính sách khóa máy chủ khác nhau và bảo toàn chúng trong quá trình kết nối lại.

## Quy trình CLI tương đương {#equivalent-cli-workflow}

```bash
omnitron node ssh-key edge-1
omnitron node ssh-key edge-1 --trust SHA256:<independently-verified-fingerprint>
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <session-id>
```

Bộ chọn nút chấp nhận tên hoặc ID đã đăng ký. `Ctrl+]` đóng terminal CLI và khôi phục cài đặt terminal cục bộ. **Copy CLI command** trong Console tạo ra cùng một lệnh nút đó.

Việc liệt kê và đóng terminal bị giới hạn theo danh tính chủ sở hữu của bên gọi. Các phiên CLI cục bộ thuộc về danh tính daemon cục bộ được hệ điều hành ủy quyền; các phiên trình duyệt thuộc về tài khoản người dùng và phiên đã xác thực cụ thể của tài khoản đó. Một lần đăng nhập trình duyệt khác, ngay cả với cùng một tài khoản, cũng không thể đọc hoặc điều khiển một terminal đang tồn tại.

## Thời gian sống và giới hạn của phiên {#session-lifetime-and-limits}

| Thiết lập | Mặc định |
| --- | --- |
| Kích hoạt | `true` trên một master |
| Số phiên hoạt động trên toàn daemon | 32 |
| Số phiên hoạt động trên mỗi chủ sở hữu | 8 |
| Nhàn rỗi không có đầu vào | 15 phút |
| Thời gian sống tuyệt đối | 8 giờ |
| Không có lượt đọc đầu ra nào từ client | 90 giây |
| Đầu ra máy chủ được giữ lại mỗi phiên | 256 KiB |
| Dung lượng đọc đầu ra tối đa | 64 KiB |
| Dung lượng đầu vào tối đa mỗi RPC | 8 KiB |
| Thời gian giữ lại phiên đã đóng | 60 giây |

Tùy chỉnh `TerminalPolicy` theo lập trình thông qua `IDaemonConfig.terminal` (ví dụ trong `DaemonStartOptions`; `terminal` không được đọc từ `omnitron.config.ts` hay `~/.omnitron/config.json`):

```typescript
const terminalPolicy = {
  enabled: true,
  maxSessions: 32,
  maxSessionsPerOwner: 8,
  idleTimeoutMs: 15 * 60_000,
  absoluteTimeoutMs: 8 * 60 * 60_000,
  disconnectTimeoutMs: 90_000,
};
```

Các giá trị đếm phải là số nguyên dương; cận trên được hỗ trợ là 128 trên toàn daemon và 32 trên mỗi chủ sở hữu. `enabled: false` vô hiệu hóa việc tạo terminal. Hãy build và khởi động lại daemon để áp dụng mã backend hoặc cấu hình khởi động mới; việc chỉ build lại frontend sẽ không đăng ký các dịch vụ RPC mới.

Đầu ra được truyền dưới dạng byte base64 kèm con trỏ byte tuyệt đối, bảo toàn các ranh giới UTF-8 và giao thức terminal. Một tiến trình đọc chậm sẽ nhận được số lượng byte bị bỏ sót tường minh. `hasMore` cho phép client rút hết phần đầu ra được lưu giữ sau khi shell đóng. Đầu vào được đánh số thứ tự và khử trùng lặp; một lỗi ghi mơ hồ sẽ đóng phiên thay vì phát lại lệnh.

Thao tác đóng phiên có tính lũy đẳng (idempotent) sau khi trạng thái được lưu giữ trên máy chủ của nó hết hạn, do đó một tab cũ vẫn có thể được gỡ bỏ. Thao tác này vẫn yêu cầu quyền quản trị viên hiện tại. Một phiên đang hoạt động thuộc quyền sở hữu của lần đăng nhập khác vẫn không thể truy cập được.

## Phân quyền và kiểm toán {#authorization-and-audit}

SSH yêu cầu vai trò quản trị viên và một phiên người dùng hiện tại, hoặc danh tính Unix-socket cục bộ đáng tin cậy. Một `service_role` của máy không thể mở terminal tương tác. Daemon kiểm tra lại quyền hạn và quyền sở hữu trên mọi phương thức; chu kỳ quét hai giây một lần của nó cũng đóng các phiên bị thu hồi, các đích đã bị xóa và các shell đã hết hạn.

Việc thiết lập tin cậy máy chủ và mở terminal yêu cầu ghi nhật ký kiểm toán trước khi tiếp tục. Bản ghi kiểm toán lưu lại danh tính đích, quyền sở hữu và các sự kiện vòng đời. Nó chủ đích không ghi lại các lệnh, đầu ra terminal, mật khẩu hay dữ liệu khóa. Sử dụng **Audit** hoặc `omnitron audit --resource terminal`. Nhật ký kiểm toán vòng đời phiên không phải là bản ghi nội dung phiên shell.

Hãy sử dụng HTTPS bên ngoài giao diện loopback. xterm.js chạy mà không tự động mở URL hay ghi vào clipboard qua OSC 52. Việc dán nhiều dòng hoặc có chứa ký tự điều khiển đòi hỏi phải xem lại trước. **Read only** vô hiệu hóa nhập liệu cho khung đó; đây là một tùy chọn kiểm soát khả năng sử dụng cục bộ, không phải một quyền riêng biệt trên máy chủ. Shell từ xa vẫn có đầy đủ các quyền hệ điều hành của người dùng SSH đã đăng ký.

## Những gì được lưu giữ {#what-persists}

Các tab và đầu ra của chúng vẫn tồn tại khi điều hướng bên trong Console hiện tại. Chúng không tồn tại sau khi tải lại trình duyệt hoặc khởi động lại daemon. Đóng trình duyệt sẽ kết thúc phiên sau khoảng thời gian chờ ngắt kết nối. Không có lệnh nào được tự động chạy lại và không có shell nào được tự động gắn kết lại. Hãy sử dụng một trình ghép kênh terminal từ xa (terminal multiplexer) khi bản thân tác vụ cần tồn tại lâu hơn một kết nối.

Không gian làm việc này cung cấp các shell PTY tương tác. Truyền tệp, cấu hình jump-host, chuyển tiếp SSH agent, chia sẻ phiên và ghi hình phiên bền vững không được cung cấp tại đây. Chúng đòi hỏi thiết kế riêng về phân quyền và vòng đời trước khi được bổ sung.

Xem [Quyền truy cập Console](./access.md), [Hướng dẫn bảo mật Xterm](https://xtermjs.org/docs/guides/security/) và [Kiểm tra dấu vân tay OpenSSH](https://man.openbsd.org/ssh-keygen.1).
