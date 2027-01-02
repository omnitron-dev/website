---
id: "vi/omnitron/terminal"
slug: "/vi/docs/omnitron/terminal"
title: "Không gian làm việc SSH"
description: "Nhiều tab SSH qua Xec, với khóa máy chủ được ghim, phân quyền trực tiếp và các phiên có giới hạn được chia sẻ với CLI."
locale: "vi"
canonicalId: "omnitron/terminal"
canonicalSha256: "dc1d90ee28ffb23d"
---

# Không gian làm việc SSH {#ssh-workspace}

Mở **SSH workspace** từ thanh bên hoặc **SSH** trên một node đã đăng ký. Mỗi tab tạo một shell tương tác độc lập bằng danh tính SSH đã cấu hình cho node đó. Không gian làm việc hỗ trợ chế độ chia đôi màn hình, tìm kiếm trong terminal, điều khiển phông chữ, sao chép vùng chọn, chế độ chỉ đọc cục bộ và xem lại trước khi dán ký tự xuống dòng hoặc ký tự điều khiển.

Dịch vụ chạy trên một master với xác thực và kiểm toán dựa trên PostgreSQL. Daemon nắm quyền sở hữu kết nối SSH. Thông tin xác thực luôn nằm trên máy chủ. Trình duyệt kết xuất terminal thông qua xterm.js được tải lười (lazy load); CLI sử dụng cùng dịch vụ RPC `OmnitronTerminal`. Xec phụ trách xác thực SSH, truyền tải giao thức và vòng đời kênh.

## Ranh giới tích hợp {#integration-boundary}

Omnitron CLI đã xuất bản sử dụng `SSHClient` của Xec từ `@xec-sh/ssh`. [Omnitron 0.4.49](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/package.json) khai báo `^0.13.11` cho cả hai gói SSH và lõi của Xec. [Danh sách kiểm tra phát hành](./release-readiness.md) giải thích cách đánh giá đạt chuẩn một bản cập nhật runtime trước khi kích hoạt nó trên controller.

Trình điều khiển terminal sử dụng các API thăm dò khóa máy chủ, `connect` và `requestShell` của client dùng chung. Tham chiếu kết nối của nó cung cấp các sự kiện vòng đời; việc thực thi truyền tải thô vẫn được giữ riêng tư. Các giao ước kênh SSH và SFTP thuộc về `@xec-sh/ssh`. Omnitron sở hữu quyền cấp phép phiên, chọn mục tiêu, kích thước PTY, sắp xếp thứ tự đầu vào và lưu giữ đầu ra. Nó không thêm một client giao thức thứ hai hay nhân bản vòng đời xác thực và yêu cầu của Xec.

Các lệnh tự động và tải lên sử dụng bộ điều hợp thực thi của Xec Core. Tải lên hàng loạt sở hữu một engine riêng biệt để việc tắt quá trình truyền tải không thể đóng các kết nối điều khiển. Các đường hầm mesh giữ hợp đồng thuê (lease) trong pool của gói SSH: giới hạn nhàn rỗi hoặc thời lượng không thể đóng một kết nối đang có lease hoạt động. Khi đường hầm cuối cùng đóng lại, quá trình thu hồi bình thường sẽ tiếp tục. Việc đóng đường hầm thất bại được trả về cho chủ sở hữu của nó; nó không được báo cáo là dọn dẹp thành công. Các phiên terminal tương tác giữ các giới hạn phiên riêng bên dưới thay vì kế thừa chính sách nhàn rỗi của một pool tự động hóa.

## Làm việc với các tab {#working-with-tabs}

Đường dẫn điều hướng (breadcrumb) xác định không gian làm việc mà không có tiêu đề trang trùng lặp. Bộ chọn node và **New SSH tab** luôn hiển thị; **Workspace actions** chứa xác minh khóa máy chủ, lệnh CLI tương đương và nhật ký kiểm toán.

Bộ điều khiển bố cục mặc định hiển thị **1 pane**: chỉ tab đang chọn được hiển thị. Chọn **2 panes** sẽ bật rõ ràng chế độ chia đôi màn hình, hiển thị tab đang chọn và phiên ghép cặp tương ứng của nó. Chuyển đổi giữa hai khung hiển thị sẽ hoán đổi lựa chọn đang hoạt động trong cặp đó mà không kéo thêm tab thứ ba; đưa tiêu điểm vào khung phụ sẽ kích hoạt nó một cách gọn gàng, trong khi chỉ khung chính hoặc khung đơn mới tự động nhận tiêu điểm bàn phím khi khởi tạo (mount) hoặc thay đổi bố cục. Mỗi khung được gắn nhãn bằng tên tab ổn định của nó. Không gian làm việc chia sẻ không gian khả dụng giữa hai phiên: đặt cạnh nhau khi vùng nội dung rộng ít nhất 960 px, ngược lại thì xếp chồng lên nhau. Cả hai khung đều nằm gọn trong cửa sổ. Khi đóng xuống còn một tab, bố cục được đặt lại về một khung. Bộ đệm cuộn (scrollback) cuộn bên trong từng terminal, và việc thay đổi kích thước cửa sổ hoặc thanh bên sẽ cập nhật kích thước PTY từ xa. Các tab vẫn duy trì kết nối khi điều hướng trong Console, bao gồm cả đường dẫn điều hướng.

Mỗi khung hiển thị chế độ nhập liệu, tìm kiếm và menu **Terminal actions**. **READ** vô hiệu hóa thao tác bàn phím và dán cục bộ; nó không thay đổi quyền của tài khoản từ xa. Tính năng tìm kiếm mở bằng biểu tượng kính lúp hoặc **Ctrl/⌘ + Shift + F**. Dùng **Enter** cho kết quả khớp tiếp theo, **Shift + Enter** cho kết quả khớp trước đó và **Escape** để quay lại shell. Menu thao tác cung cấp tính năng sao chép vùng chọn và cỡ chữ từ 10 đến 24 px, với tùy chọn đặt lại về 14 px. Mỗi tab có nút đóng riêng. Nhấn **Delete** trên một tab đang có tiêu điểm sẽ yêu cầu hành động tương tự. Một phiên đang chạy yêu cầu xác nhận nêu rõ tên mục tiêu, kể cả khi tab của nó không hoạt động. Một phiên đã được báo cáo là đã đóng sẽ bị xóa cục bộ mà không cần xác nhận hoặc gọi RPC thêm lần nào nữa. Nếu shell thoát trong lúc hộp thoại xác nhận đang mở, hành động đang chờ sẽ chuyển thành dọn dẹp tab cục bộ. Đóng tab đang hoạt động sẽ chọn tab liền kề; đóng tab cuối cùng sẽ trả tiêu điểm về **New SSH tab**. Số thứ tự tab vẫn giữ nguyên ổn định khi một tab khác bị xóa.

## Phản hồi kết nối và đóng phiên {#connection-and-closure-feedback}

**New SSH tab** tạo ngay một tab đang chờ. Nó nêu tên node và danh tính SSH, hiển thị thời gian chờ đã trôi qua và duy trì khả năng phản hồi trong khi daemon mở shell. Không có phần trăm ước lượng hay giai đoạn bắt tay tự chế nào được hiển thị. Việc chuyển sang một tab khác vẫn giữ nguyên lựa chọn đó khi kết nối mới hoàn tất. Các yêu cầu mở trùng lặp bị chặn cho đến khi nỗ lực hiện tại trả về kết quả.

Kết nối bị từ chối sẽ hiển thị lý do trong tab của nó và cung cấp tùy chọn **Retry connection**. Ngược lại, khi quá thời hạn truyền tải, trạng thái hiển thị là **unconfirmed**: thao tác từ xa vẫn có thể đã xảy ra. Các shell chưa được gắn kết chịu sự chi phối của thời gian chờ ngắt kết nối client trên daemon; một yêu cầu trình duyệt thất bại không phải là bằng chứng cho thấy phiên đã đóng. Việc khám phá node/chính sách thất bại có cơ chế thử lại riêng và không để lại trạng thái đang tải vĩnh viễn.

Các khung đã đóng giữ lại bộ đệm cuộn, lý do thoát và mã thoát khi có sẵn. Sau một lỗi đọc/ghi, đầu vào dừng ngay lập tức và Console yêu cầu đóng phiên. Phiên được hiển thị là **State unknown** cho đến khi việc đóng đó được xác nhận. Thao tác đóng thủ công thất bại sẽ giữ lại tab và hộp thoại xác nhận, kèm theo lý do hiển thị rõ ràng và nút thử lại. Đóng thành công sẽ xóa tab. Chế độ nhập chỉ đọc không ghi đè lên một phiên đã đóng hoặc một kết nối không khả dụng.

## Xác minh máy chủ trước khi kết nối {#verify-the-host-before-connecting}

1. Đăng ký một node cùng với tên máy chủ SSH, cổng, người dùng và thông tin xác thực của nó bằng [các lệnh node](./cli.md#nodes-infrastructure-machines).
2. Mở **Workspace actions** (biểu tượng ba chấm bên cạnh bộ chọn node), sau đó chọn **Verify host key**. Daemon quan sát khóa của máy chủ trong một quá trình bắt tay không thực hiện xác thực.
3. So sánh dấu vân tay SHA256 với một nguồn tin cậy độc lập, chẳng hạn như console cấp phát của máy chủ. Đối với máy chủ OpenSSH, quản trị viên có thể chạy:

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
   ```

4. Nhập dấu vân tay đã xác minh để lưu trạng thái tin cậy, sau đó chọn **New SSH tab**.

Dấu vân tay quan sát được không phải là bằng chứng về danh tính máy chủ. Việc xác minh không được thực hiện bằng cách sao chép khóa từ chính kết nối mạng không đáng tin cậy đó. Thay thế ghim khóa sử dụng ghim trước đó làm điều kiện so sánh và hoán đổi (compare-and-swap) và đóng các phiên của node đó. Một ghim khóa áp dụng cho máy chủ, cổng và tên người dùng đã đăng ký; thay đổi mục tiêu đó đòi hỏi phải xác minh lại.

Cùng dấu vân tay đã đăng ký đó bảo vệ các lệnh tự động, tải lên tệp và tạo đường hầm mesh. Đối với một mục tiêu tự động hóa chưa được ghim, Xec có thể sử dụng một mục `known_hosts` đáng tin cậy hiện có trên controller. Các phiên tương tác yêu cầu một ghim đăng ký đã được xác minh. Một stack chọn tài khoản SSH hoặc cổng khác phải cung cấp thông tin xác thực riêng của nó.

Khi thay thế một máy chủ, cổng SSH hoặc tài khoản đã đăng ký, hãy cung cấp hoặc xóa rõ ràng thông tin xác thực của nó trong cùng một bản cập nhật. Nếu việc lưu thông tin xác thực mới thất bại, bản đăng ký thay thế vẫn ở trạng thái không có thông tin xác thực hoạt động. Hãy thử lại bản cập nhật trên bản đăng ký đó và xác minh dấu vân tay máy chủ của nó trước khi sử dụng. Một lệnh từ xa đã được gửi đi vẫn có thể hoàn tất sau khi thay đổi trạng thái tin cậy.

Các ghim khóa được lưu trữ trong kho trạng thái SQLite của daemon. Việc mở terminal yêu cầu khớp ghim chính xác trước khi xác thực. Thăm dò khóa máy chủ và mở terminal sử dụng vòng đời kết nối và yêu cầu shell có giới hạn của Xec. Các pool bộ điều hợp SSH giữ tách biệt các chính sách khóa máy chủ khác nhau và bảo toàn chúng trong quá trình kết nối lại.

## Quy trình CLI tương đương {#equivalent-cli-workflow}

```bash
omnitron node ssh-key edge-1
omnitron node ssh-key edge-1 --expect SHA256:<trusted-fingerprint>
omnitron node ssh-key edge-1 --trust SHA256:<independently-verified-fingerprint>
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <session-id>
```

Sử dụng `--expect <fingerprint>` trong các kiểm tra không tương tác để yêu cầu đầy đủ ID node đã đăng ký cùng với dấu vân tay SHA256 quan sát được và dấu vân tay tin cậy khớp nhau. Bộ chọn node chấp nhận tên hoặc ID đã đăng ký. `Ctrl+]` đóng terminal CLI và khôi phục cài đặt terminal cục bộ. **Copy CLI command** trong Console tạo ra cùng một lệnh node.

Việc liệt kê và đóng terminal bị giới hạn ở danh tính chủ sở hữu của người gọi. Các phiên CLI cục bộ thuộc về danh tính daemon cục bộ được hệ điều hành cấp phép; các phiên trình duyệt thuộc về tài khoản người dùng và phiên đã xác thực cụ thể của tài khoản đó. Một lần đăng nhập trình duyệt khác, ngay cả với cùng một tài khoản, cũng không thể đọc hoặc điều khiển một terminal đang tồn tại.

## Thời lượng và giới hạn phiên {#session-lifetime-and-limits}

| Thiết lập | Mặc định |
| --- | --- |
| Đã bật (Enabled) | `true` trên một master |
| Số phiên hoạt động trên toàn daemon | 32 |
| Số phiên hoạt động trên mỗi chủ sở hữu | 8 |
| Nhàn rỗi không có đầu vào | 15 phút |
| Thời lượng tối đa tuyệt đối | 8 giờ |
| Không có lượt đọc đầu ra từ client | 90 giây |
| Đầu ra máy chủ được giữ lại mỗi phiên | 256 KiB |
| Lượng đọc đầu ra tối đa | 64 KiB |
| Lượng đầu vào tối đa mỗi RPC | 8 KiB |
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

Số lượng phải là số nguyên dương; các giới hạn trên được hỗ trợ là 128 trên toàn daemon và 32 cho mỗi chủ sở hữu. `enabled: false` vô hiệu hóa việc tạo terminal. Hãy build và khởi động lại daemon để áp dụng mã backend mới hoặc cấu hình khởi động; chỉ build lại frontend thôi sẽ không đăng ký các dịch vụ RPC mới.

Đầu ra được truyền dưới dạng byte base64 kèm con trỏ byte tuyệt đối, bảo toàn ranh giới UTF-8 và các giao thức terminal. Một trình đọc chậm sẽ nhận được số lượng byte bị bỏ qua rõ ràng. `hasMore` cho phép client rút cạn đầu ra còn lưu giữ sau khi shell đóng. Đầu vào được đánh số thứ tự và khử trùng lặp; một lỗi ghi không rõ ràng sẽ đóng phiên thay vì phát lại lệnh.

Việc đóng phiên có tính lũy đẳng (idempotent) sau khi trạng thái được giữ lại trên máy chủ hết hạn, do đó một tab cũ vẫn có thể được xóa bỏ. Thao tác này vẫn yêu cầu thẩm quyền quản trị viên hiện tại. Một phiên đang hoạt động thuộc sở hữu của một lần đăng nhập khác vẫn không thể truy cập được.

## Phân quyền và kiểm toán {#authorization-and-audit}

SSH yêu cầu vai trò quản trị viên và một phiên người dùng hiện tại, hoặc danh tính Unix-socket cục bộ đáng tin cậy. Một `service_role` của máy không thể mở terminal tương tác. Daemon kiểm tra lại quyền hạn và quyền sở hữu trên mọi phương thức; chu kỳ quét hai giây một lần của nó cũng đóng các phiên bị thu hồi, các mục tiêu đã xóa và các shell đã hết hạn.

Việc tin cậy máy chủ và mở terminal yêu cầu ghi nhật ký kiểm toán trước khi tiếp tục. Nhật ký kiểm toán ghi lại danh tính mục tiêu, quyền sở hữu và các sự kiện vòng đời. Nó chủ đích không ghi lại các lệnh, đầu ra terminal, mật khẩu hoặc dữ liệu khóa. Hãy sử dụng **Audit** hoặc `omnitron audit --resource terminal`. Nhật ký kiểm toán về thời lượng phiên không phải là bản ghi nội dung shell.

Sử dụng HTTPS ngoài phạm vi loopback. xterm.js chạy mà không tự động mở URL hay ghi vào bảng tạm qua OSC 52. Việc dán nhiều dòng/ký tự điều khiển yêu cầu xem lại. **Read only** vô hiệu hóa đầu vào cho khung đó; đây là một điều khiển tiện ích cục bộ, không phải một quyền hạn máy chủ riêng biệt. Shell từ xa vẫn có đầy đủ quyền hệ điều hành của người dùng SSH đã đăng ký.

## Những gì được lưu giữ {#what-persists}

Các tab và đầu ra của chúng vẫn tồn tại khi điều hướng bên trong Console hiện tại. Chúng không tồn tại sau khi tải lại trình duyệt hoặc khởi động lại daemon. Việc đóng trình duyệt sẽ kết thúc phiên sau thời gian chờ ngắt kết nối. Không có lệnh nào được tự động phát lại và không có shell nào được tự động gắn kết lại. Hãy sử dụng trình ghép kênh terminal từ xa (terminal multiplexer) khi bản thân khối lượng công việc cần tồn tại lâu hơn một kết nối.

Không gian làm việc này cung cấp các shell PTY tương tác. Truyền tệp, cấu hình jump-host, chuyển tiếp SSH agent, chia sẻ phiên và ghi lại phiên bền vững không được cung cấp tại đây. Chúng đòi hỏi thiết kế phân quyền và vòng đời riêng biệt trước khi được bổ sung.

Xem [Quyền truy cập Console](./access.md), [Hướng dẫn bảo mật Xterm](https://xtermjs.org/docs/guides/security/) và [Kiểm tra dấu vân tay OpenSSH](https://man.openbsd.org/ssh-keygen.1).
