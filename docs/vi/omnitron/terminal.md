---
id: "vi/omnitron/terminal"
slug: "/vi/docs/omnitron/terminal"
title: "Không gian làm việc SSH"
description: "Nhiều tab SSH thông qua Xec, với khóa máy chủ được ghim, ủy quyền trực tiếp và các phiên có giới hạn dùng chung với CLI."
locale: "vi"
canonicalId: "omnitron/terminal"
canonicalSha256: "5e15ac964274292d"
---

# Không gian làm việc SSH {#ssh-workspace}

Mở **Không gian làm việc SSH** từ thanh bên, hoặc **SSH** trên một node đã đăng ký. Mỗi tab tạo ra một shell tương tác độc lập sử dụng danh tính SSH đã cấu hình cho node đó. Không gian làm việc hỗ trợ chế độ chia khung, tìm kiếm trong terminal, điều khiển phông chữ, sao chép vùng chọn, chế độ chỉ đọc cục bộ và kiểm tra lại trước khi dán ký tự xuống dòng hoặc ký tự điều khiển.

Dịch vụ chạy trên một node master với cơ chế xác thực và nhật ký kiểm tra lưu trên PostgreSQL. Daemon sở hữu kết nối SSH. Thông tin xác thực được giữ trên máy chủ. Trình duyệt kết xuất terminal thông qua xterm.js được tải lười (lazy-loaded); CLI sử dụng cùng dịch vụ RPC `OmnitronTerminal`. Xec đảm nhiệm xác thực SSH, truyền tải giao thức và vòng đời kênh.

## Ranh giới tích hợp {#integration-boundary}

Omnitron CLI đã phát hành sử dụng `SSHClient` của Xec từ `@xec-sh/ssh`. [Omnitron 0.4.39](https://github.com/omnitron-dev/omni/blob/v0.4.39/apps/omnitron/package.json) khai báo `^0.13.10` cho cả gói SSH và gói lõi Xec. [Danh sách kiểm tra phát hành](./release-readiness.md) giải thích cách kiểm định bản cập nhật runtime trước khi kích hoạt trên bộ điều khiển.

Trình điều khiển terminal sử dụng các API thăm dò khóa máy chủ, `connect` và `requestShell` của client dùng chung. Tham chiếu kết nối của nó phát ra các sự kiện vòng đời; việc thực thi tầng truyền tải thô được giữ ở mức nội bộ. Các giao ước kênh SSH và SFTP thuộc về `@xec-sh/ssh`. Omnitron quản lý việc ủy quyền phiên, chọn đích, kích thước PTY, sắp xếp thứ tự đầu vào và lưu giữ đầu ra. Nó không thêm một client giao thức thứ hai hay sao chép lại vòng đời xác thực và yêu cầu của Xec.

Các lệnh tự động và tác vụ tải lên sử dụng bộ điều hợp thực thi của Xec Core. Tác vụ tải lên hàng loạt sở hữu một engine riêng biệt để việc tắt truyền tải không thể đóng các kết nối điều khiển. Các đường hầm mesh giữ quyền thuê (lease) trong pool của gói SSH: các giới hạn nhàn rỗi hoặc thời gian sống không thể đóng một kết nối đang có lease hoạt động. Khi đường hầm cuối cùng đóng lại, quá trình thu hồi bình thường sẽ tiếp tục. Lỗi khi đóng đường hầm được trả về cho chủ sở hữu của nó; nó không được báo cáo là dọn dẹp thành công. Các phiên terminal tương tác giữ giới hạn phiên riêng dưới đây thay vì kế thừa chính sách nhàn rỗi của pool tự động hóa.

## Làm việc với các tab {#working-with-tabs}

Đường dẫn điều hướng (breadcrumb) xác định không gian làm việc mà không lặp lại tiêu đề trang. Bộ chọn node và **Tab SSH mới** luôn hiển thị; **Thao tác không gian làm việc** chứa phần xác minh khóa máy chủ, lệnh CLI tương đương và nhật ký kiểm tra.

Điều khiển bố cục mặc định hiển thị **1 khung**: chỉ tab đang được chọn được hiển thị. Việc chọn **2 khung** sẽ bật rõ ràng chế độ chia đôi màn hình, hiển thị tab đang chọn và một phiên đang mở khác. Mỗi khung được gắn nhãn bằng tên tab ổn định của nó. Không gian làm việc chia sẻ không gian khả dụng giữa hai phiên: đặt cạnh nhau khi vùng nội dung rộng tối thiểu 960 px, ngược lại sẽ xếp chồng lên nhau. Cả hai khung đều nằm gọn trong cửa sổ. Khi đóng chỉ còn lại một tab, bố cục sẽ đặt lại về một khung. Bộ đệm cuộn (scrollback) cuộn độc lập trong từng terminal, và việc thay đổi kích thước cửa sổ hoặc thanh bên sẽ cập nhật kích thước PTY ở máy từ xa. Các tab vẫn giữ kết nối khi bạn điều hướng trong Console, bao gồm cả qua breadcrumb.

Mỗi khung cung cấp chế độ nhập, tìm kiếm và menu **Thao tác terminal**. **READ** vô hiệu hóa bàn phím cục bộ và thao tác dán đầu vào; nó không thay đổi quyền của tài khoản từ xa. Tìm kiếm mở bằng biểu tượng kính lúp hoặc **Ctrl/⌘ + Shift + F**. Dùng **Enter** cho kết quả tiếp theo, **Shift + Enter** cho kết quả trước đó và **Escape** để quay lại shell. Menu thao tác cung cấp tính năng sao chép vùng chọn và cỡ chữ từ 10 đến 24 px, với nút đặt lại về 14 px. Mỗi tab có nút đóng riêng. Nhấn **Delete** trên tab đang được trỏ tới sẽ yêu cầu thao tác tương tự. Một phiên đang chạy yêu cầu xác nhận có nêu rõ đích của nó, kể cả khi tab đó không hoạt động. Một phiên đã được báo cáo là đã đóng sẽ bị xóa cục bộ mà không cần xác nhận hoặc gọi RPC thêm lần nào nữa. Nếu shell thoát trong khi hộp thoại xác nhận đang mở, thao tác đang chờ sẽ trở thành dọn dẹp tab cục bộ. Đóng tab đang hoạt động sẽ chọn tab liền kề; đóng tab cuối cùng sẽ đưa tiêu điểm trở lại **Tab SSH mới**. Số thứ tự tab vẫn giữ nguyên ổn định khi một tab khác bị xóa.

## Phản hồi kết nối và đóng phiên {#connection-and-closure-feedback}

**Tab SSH mới** tạo ngay lập tức một tab đang chờ. Nó nêu tên node và danh tính SSH, hiển thị thời gian chờ đã trôi qua và vẫn phản hồi mượt mà trong khi daemon mở shell. Không có tỷ lệ phần trăm giả lập hay giai đoạn bắt tay ước lượng nào. Khi chuyển sang tab khác, lựa chọn đó vẫn được giữ nguyên khi kết nối mới hoàn tất. Các yêu cầu mở trùng lặp bị chặn cho đến khi lần thử trước đó trả về kết quả.

Kết nối bị từ chối sẽ hiển thị lý do trong tab của nó và cung cấp nút **Thử kết nối lại**. Ngược lại, khi quá thời hạn truyền tải, trạng thái sẽ hiển thị **chưa được xác nhận**: thao tác từ xa có thể vẫn đã xảy ra. Các shell chưa được gắn kết chịu sự chi phối của thời gian chờ ngắt kết nối client của daemon; một yêu cầu trình duyệt thất bại không phải là bằng chứng cho thấy phiên đã đóng. Việc khám phá node/chính sách thất bại có nút thử lại riêng và không để lại trạng thái đang tải vĩnh viễn.

Các khung đã đóng giữ lại nội dung scrollback, lý do thoát và mã thoát khi có sẵn. Sau khi xảy ra lỗi đọc/ghi, đầu vào dừng ngay lập tức và Console yêu cầu đóng phiên. Phiên được hiển thị là **Trạng thái không xác định** cho đến khi việc đóng phiên được xác nhận. Việc đóng thủ công thất bại sẽ giữ lại tab và hộp thoại xác nhận, kèm theo lý do hiển thị rõ và nút thử lại. Đóng thành công sẽ xóa tab. Chế độ nhập chỉ đọc không ghi đè lên một phiên đã đóng hoặc một kết nối không khả dụng.

## Xác minh máy chủ trước khi kết nối {#verify-the-host-before-connecting}

1. Đăng ký một node với tên máy chủ SSH, cổng, người dùng và thông tin xác thực bằng các [lệnh node](./cli.md#nodes-infrastructure-machines).
2. Mở **Thao tác không gian làm việc** (dấu ba chấm bên cạnh bộ chọn node), sau đó chọn **Xác minh khóa máy chủ**. Daemon quan sát khóa của máy chủ trong một lần bắt tay không thực hiện xác thực.
3. So sánh dấu vân tay SHA256 với một nguồn đáng tin cậy độc lập, chẳng hạn như console cấp phát của máy chủ. Đối với máy chủ OpenSSH, quản trị viên có thể chạy:

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
   ```

4. Nhập dấu vân tay đã xác minh để lưu độ tin cậy, sau đó chọn **Tab SSH mới**.

Dấu vân tay quan sát được không phải là bằng chứng về danh tính máy chủ. Việc xác minh không được là sao chép khóa từ chính kết nối mạng chưa đáng tin cậy đó. Thay thế ghim (pin) sử dụng ghim trước đó làm điều kiện compare-and-swap và đóng các phiên của node đó. Một ghim áp dụng cho máy chủ, cổng và tên người dùng đã đăng ký; thay đổi đích đó đòi hỏi phải xác minh lại.

Cùng dấu vân tay đã đăng ký đó bảo vệ các lệnh tự động, tác vụ tải tệp lên và đường hầm mesh. Đối với một đích tự động hóa chưa được ghim, Xec có thể sử dụng một mục `known_hosts` đáng tin cậy hiện có trên bộ điều khiển. Các phiên tương tác yêu cầu phải có ghim đăng ký đã xác minh. Một stack chọn tài khoản hoặc cổng SSH khác phải tự cung cấp thông tin xác thực riêng.

Khi thay thế một máy chủ, cổng SSH hoặc tài khoản đã đăng ký, hãy cung cấp hoặc xóa rõ ràng thông tin xác thực của nó trong cùng bản cập nhật. Nếu lưu thông tin xác thực mới thất bại, bản đăng ký thay thế sẽ không có thông tin xác thực hoạt động. Hãy thử lại bản cập nhật trên bản đăng ký đó và xác minh dấu vân tay máy chủ của nó trước khi sử dụng. Một lệnh từ xa đã được gửi đi vẫn có thể hoàn tất sau khi có thay đổi về độ tin cậy.

Các ghim được lưu trữ trong kho trạng thái SQLite của daemon. Việc mở terminal yêu cầu khớp ghim chính xác trước khi xác thực. Thăm dò khóa máy chủ và mở terminal sử dụng vòng đời kết nối và yêu cầu shell có giới hạn của Xec. Các pool bộ điều hợp SSH giữ tách biệt các chính sách khóa máy chủ khác nhau và bảo toàn chúng trong quá trình kết nối lại.

## Quy trình CLI tương đương {#equivalent-cli-workflow}

```bash
omnitron node ssh-key edge-1
omnitron node ssh-key edge-1 --trust SHA256:<independently-verified-fingerprint>
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <session-id>
```

Bộ chọn node chấp nhận tên hoặc ID đã đăng ký. `Ctrl+]` đóng terminal CLI và khôi phục cài đặt terminal cục bộ. **Sao chép lệnh CLI** trong Console tạo ra cùng lệnh node đó.

Việc liệt kê và đóng terminal bị giới hạn trong danh tính chủ sở hữu của người gọi. Các phiên CLI cục bộ thuộc về danh tính daemon cục bộ được hệ điều hành ủy quyền; các phiên trình duyệt thuộc về tài khoản người dùng và phiên đã xác thực cụ thể của tài khoản đó. Một lần đăng nhập trình duyệt khác, ngay cả với cùng một tài khoản, cũng không thể đọc hoặc điều khiển một terminal đang tồn tại.

## Thời gian sống và giới hạn phiên {#session-lifetime-and-limits}

| Thiết lập | Mặc định |
| --- | --- |
| Đã bật | `true` trên một master |
| Số phiên hoạt động trên toàn daemon | 32 |
| Số phiên hoạt động trên mỗi chủ sở hữu | 8 |
| Nhàn rỗi không có đầu vào | 15 phút |
| Thời gian sống tuyệt đối | 8 giờ |
| Không có lượt đọc đầu ra từ client | 90 giây |
| Đầu ra lưu giữ trên máy chủ mỗi phiên | 256 KiB |
| Lần đọc đầu ra tối đa | 64 KiB |
| Đầu vào tối đa mỗi RPC | 8 KiB |
| Lưu giữ phiên đã đóng | 60 giây |

Cấu hình chính sách trong tệp cấu hình daemon:

```typescript
export default {
  daemon: {
    terminal: {
      enabled: true,
      maxSessions: 32,
      maxSessionsPerOwner: 8,
      idleTimeoutMs: 15 * 60_000,
      absoluteTimeoutMs: 8 * 60 * 60_000,
      disconnectTimeoutMs: 90_000,
    },
  },
};
```

Các giá trị đếm phải là số nguyên dương; cận trên được hỗ trợ là 128 trên toàn daemon và 32 trên mỗi chủ sở hữu. `enabled: false` vô hiệu hóa việc tạo terminal. Hãy biên dịch và khởi động lại daemon để áp dụng mã backend mới hoặc cấu hình khởi động; chỉ biên dịch lại frontend sẽ không đăng ký các dịch vụ RPC mới.

Đầu ra được truyền dưới dạng byte base64 cùng với con trỏ byte tuyệt đối, bảo toàn ranh giới UTF-8 và các giao thức terminal. Trình đọc chậm sẽ nhận được số lượng byte bị bỏ rơi rõ ràng. `hasMore` cho phép client rút hết phần đầu ra được lưu giữ sau khi shell đóng. Đầu vào được sắp xếp thứ tự và khử trùng lặp; lỗi ghi không rõ ràng sẽ đóng phiên thay vì phát lại lệnh.

Việc đóng phiên có tính lũy đẳng (idempotent) sau khi trạng thái lưu giữ trên máy chủ của nó hết hạn, nên một tab cũ vẫn có thể được xóa bỏ. Thao tác này vẫn yêu cầu quyền quản trị viên hiện tại. Một phiên đang hoạt động thuộc sở hữu của lần đăng nhập khác vẫn không thể truy cập được.

## Ủy quyền và nhật ký kiểm tra {#authorization-and-audit}

SSH yêu cầu vai trò quản trị viên và một phiên người dùng hiện tại, hoặc danh tính Unix-socket cục bộ đáng tin cậy. Một `service_role` của máy không thể mở terminal tương tác. Daemon kiểm tra lại quyền ủy quyền và quyền sở hữu trên mọi phương thức; vòng quét hai giây một lần của nó cũng đóng các phiên bị thu hồi, các đích đã bị xóa và các shell đã hết hạn.

Độ tin cậy máy chủ và việc mở terminal yêu cầu ghi nhật ký kiểm tra trước khi tiếp tục. Nhật ký kiểm tra ghi nhận danh tính đích, quyền sở hữu và các sự kiện vòng đời. Nó chủ ý không ghi lại các lệnh, đầu ra terminal, mật khẩu hay dữ liệu khóa. Sử dụng **Audit** hoặc `omnitron audit --resource terminal`. Nhật ký kiểm tra thời gian sống phiên không phải là bản ghi nội dung shell.

Hãy sử dụng HTTPS bên ngoài loopback. xterm.js chạy mà không tự động mở URL hoặc ghi bảng nhớ tạm OSC 52. Việc dán nhiều dòng/ký tự điều khiển yêu cầu xem lại trước. **Chỉ đọc** vô hiệu hóa đầu vào cho khung đó; đây là một điều khiển khả năng sử dụng cục bộ, không phải là một quyền riêng biệt trên máy chủ. Shell từ xa vẫn có đầy đủ quyền hệ điều hành của người dùng SSH đã đăng ký.

## Những gì được lưu giữ {#what-persists}

Các tab và đầu ra của chúng được giữ nguyên khi điều hướng bên trong Console hiện tại. Chúng không tồn tại qua lần tải lại trình duyệt hoặc khởi động lại daemon. Việc đóng trình duyệt sẽ kết thúc phiên sau thời gian chờ ngắt kết nối. Không có lệnh nào được tự động phát lại và không có shell nào được tự động gắn kết lại. Hãy sử dụng trình ghép kênh terminal từ xa khi bản thân khối lượng công việc phải tồn tại lâu hơn một kết nối.

Không gian làm việc này cung cấp các shell PTY tương tác. Truyền tệp, cấu hình jump-host, chuyển tiếp SSH agent, phiên dùng chung và ghi lại phiên bền vững không được cung cấp tại đây. Chúng đòi hỏi thiết kế quyền và vòng đời riêng biệt trước khi được bổ sung.

Xem [Quyền truy cập Console](./access.md), [Hướng dẫn bảo mật Xterm](https://xtermjs.org/docs/guides/security/) và [Kiểm tra dấu vân tay OpenSSH](https://man.openbsd.org/ssh-keygen.1).
