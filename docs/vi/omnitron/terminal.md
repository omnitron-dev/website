---
id: "vi/omnitron/terminal"
slug: "/vi/docs/omnitron/terminal"
title: "Không gian làm việc SSH"
description: "Nhiều tab SSH thông qua Xec, với host key được ghim, phân quyền trực tiếp và các phiên giới hạn dùng chung với CLI."
locale: "vi"
canonicalId: "omnitron/terminal"
canonicalSha256: "617715a42e65b091"
---

# Không gian làm việc SSH {#ssh-workspace}

Mở **SSH workspace** từ thanh bên, hoặc **SSH** trên một node đã đăng ký. Mỗi tab tạo ra một shell tương tác độc lập sử dụng danh tính SSH được cấu hình cho node đó. Không gian làm việc hỗ trợ chế độ chia khung nhìn, tìm kiếm trong terminal, điều khiển phông chữ, sao chép vùng chọn, chế độ chỉ đọc cục bộ và xem xét lại trước khi dán ký tự xuống dòng hoặc ký tự điều khiển.

Dịch vụ chạy trên một master với xác thực và nhật ký kiểm toán dựa trên PostgreSQL. Daemon nắm giữ kết nối SSH. Thông tin xác thực được giữ trên máy chủ. Trình duyệt hiển thị terminal thông qua xterm.js được tải lười; CLI sử dụng cùng dịch vụ RPC `OmnitronTerminal`. Xec phụ trách xác thực SSH, truyền tải giao thức và vòng đời kênh.

## Ranh giới tích hợp {#integration-boundary}

Omnitron CLI được phát hành sử dụng `SSHClient` của Xec từ `@xec-sh/ssh`. [Omnitron 0.4.40](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/package.json) khai báo `^0.13.10` cho cả hai gói SSH và lõi Xec. [Danh sách kiểm tra phát hành](./release-readiness.md) giải thích cách kiểm định bản cập nhật runtime trước khi kích hoạt trên controller.

Driver terminal sử dụng các API kiểm tra host-key, `connect` và `requestShell` của client dùng chung. Tham chiếu kết nối của nó công khai các sự kiện vòng đời; việc thực thi truyền tải thô vẫn được giữ riêng tư. Các hợp đồng kênh SSH và SFTP thuộc về `@xec-sh/ssh`. Omnitron phụ trách phân quyền phiên, lựa chọn đích, kích thước PTY, sắp xếp thứ tự đầu vào và lưu giữ đầu ra. Nó không thêm client giao thức thứ hai hoặc lặp lại quy trình xác thực và vòng đời yêu cầu của Xec.

Các lệnh tự động và tác vụ tải lên sử dụng bộ điều hợp thực thi của Xec Core. Tải lên hàng loạt sở hữu một engine riêng để việc tắt quá trình truyền tải không thể đóng các kết nối điều khiển. Các tunnel mạng lưới nắm giữ lease trong pool của gói SSH: giới hạn nhàn rỗi hoặc thời gian sống không thể đóng kết nối đang có lease hoạt động. Khi tunnel cuối cùng đóng lại, cơ chế thu hồi thông thường sẽ tiếp tục. Lỗi khi đóng tunnel được trả về cho chủ sở hữu của nó; nó không được báo cáo là đã dọn dẹp thành công. Các phiên terminal tương tác giữ giới hạn phiên riêng dưới đây thay vì kế thừa chính sách nhàn rỗi của pool tự động hóa.

## Làm việc với các tab {#working-with-tabs}

Đường dẫn breadcrumb xác định không gian làm việc mà không lặp lại tiêu đề trang. Bộ chọn node và **New SSH tab** luôn hiển thị; **Workspace actions** chứa xác minh host-key, lệnh CLI tương đương và nhật ký kiểm toán.

Điều khiển bố cục mặc định là **1 pane**: chỉ tab được chọn được hiển thị. Việc chọn **2 panes** sẽ bật rõ ràng chế độ chia khung nhìn, hiển thị tab được chọn và phiên ghép cặp tương ứng của nó. Chuyển đổi giữa hai khung nhìn đang hiển thị sẽ hoán đổi lựa chọn đang hoạt động trong cặp đó mà không kéo thêm tab thứ ba; việc đặt tiêu điểm vào khung thứ cấp sẽ kích hoạt nó gọn gàng, trong khi chỉ khung chính hoặc khung đơn mới tự động nhận tiêu điểm bàn phím khi gắn kết hoặc thay đổi bố cục. Mỗi khung được gắn nhãn theo tên tab ổn định của nó. Không gian làm việc chia sẻ không gian khả dụng giữa hai phiên: đặt cạnh nhau khi vùng nội dung rộng ít nhất 960 px, xếp chồng lên nhau trong các trường hợp khác. Cả hai khung đều nằm gọn trong cửa sổ. Khi đóng xuống còn một tab, bố cục sẽ đặt lại về một khung. Bộ đệm cuộn lùi cuộn độc lập trong từng terminal, và việc thay đổi kích thước cửa sổ hoặc thanh bên sẽ cập nhật kích thước PTY từ xa. Các tab vẫn duy trì kết nối khi điều hướng trong Console, bao gồm cả breadcrumb.

Mỗi khung cung cấp chế độ nhập, tìm kiếm và menu **Terminal actions**. **READ** vô hiệu hóa thao tác nhập bàn phím và dán cục bộ; nó không thay đổi quyền của tài khoản từ xa. Tìm kiếm mở bằng biểu tượng kính lúp hoặc **Ctrl/⌘ + Shift + F**. Dùng **Enter** cho kết quả tiếp theo, **Shift + Enter** cho kết quả trước đó và **Escape** để quay lại shell. Menu thao tác cung cấp tính năng sao chép vùng chọn và kích thước chữ từ 10 đến 24 px, với tùy chọn đặt lại về 14 px. Mỗi tab có nút đóng riêng. Phím **Delete** trên tab đang được tiêu điểm sẽ yêu cầu thao tác tương tự. Một phiên đang chạy yêu cầu xác nhận nêu rõ đích của nó, kể cả khi tab đó không hoạt động. Một phiên đã được báo cáo là đã đóng sẽ bị xóa cục bộ mà không cần xác nhận hay lời gọi RPC nào khác. Nếu shell thoát trong khi hộp thoại xác nhận đang mở, thao tác đang chờ sẽ trở thành dọn dẹp tab cục bộ. Đóng tab đang hoạt động sẽ chọn tab liền kề; đóng tab cuối cùng sẽ trả tiêu điểm về **New SSH tab**. Số thứ tự tab giữ nguyên ổn định khi một tab khác bị xóa.

## Phản hồi kết nối và đóng phiên {#connection-and-closure-feedback}

**New SSH tab** tạo ngay một tab đang chờ. Tab này hiển thị tên node và danh tính SSH, thời gian chờ đã trôi qua và vẫn phản hồi trong khi daemon mở shell. Không có phần trăm hay giai đoạn bắt tay giả lập nào. Chuyển sang một tab khác vẫn giữ nguyên lựa chọn đó khi kết nối mới hoàn tất. Các yêu cầu mở trùng lặp bị chặn cho đến khi nỗ lực hiện tại trả về kết quả.

Kết nối bị từ chối sẽ hiển thị lý do trong tab của nó và cung cấp nút **Retry connection**. Ngược lại, quá hạn truyền tải sẽ hiển thị là **unconfirmed**: thao tác từ xa có thể vẫn đã diễn ra. Các shell không được gắn kết chịu sự chi phối của thời gian chờ ngắt kết nối client của daemon; một yêu cầu trình duyệt thất bại không phải là bằng chứng cho thấy phiên đã đóng. Việc khám phá node/chính sách thất bại có nút thử lại riêng và không bị kẹt ở trạng thái đang tải vĩnh viễn.

Các khung đã đóng vẫn giữ lại bộ đệm cuộn lùi, lý do thoát và mã thoát khi có sẵn. Sau khi xảy ra lỗi đọc/ghi, việc nhập liệu dừng ngay lập tức và Console yêu cầu đóng phiên. Phiên được hiển thị là **State unknown** cho đến khi việc đóng đó được xác nhận. Việc đóng thủ công thất bại sẽ giữ lại tab và hộp thoại xác nhận, kèm theo lý do hiển thị và tùy chọn thử lại. Đóng thành công sẽ xóa tab. Chế độ nhập chỉ đọc không ghi đè trạng thái phiên đã đóng hoặc kết nối không khả dụng.

## Xác minh host trước khi kết nối {#verify-the-host-before-connecting}

1. Đăng ký một node với tên máy chủ SSH, cổng, người dùng và thông tin xác thực bằng các [lệnh node](./cli.md#nodes-infrastructure-machines).
2. Mở **Workspace actions** (dấu ba chấm bên cạnh bộ chọn node), sau đó chọn **Verify host key**. Daemon quan sát khóa của máy chủ trong một quá trình bắt tay không thực hiện xác thực.
3. So sánh dấu vân tay SHA256 với một nguồn đáng tin cậy độc lập, chẳng hạn như console cấp phát của máy chủ. Đối với máy chủ OpenSSH, quản trị viên có thể chạy:

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
   ```

4. Nhập dấu vân tay đã xác minh để lưu độ tin cậy, sau đó chọn **New SSH tab**.

Dấu vân tay quan sát được không phải là bằng chứng về danh tính host. Việc xác minh không được phép chỉ là sao chép khóa từ chính kết nối mạng chưa đáng tin cậy đó. Thay thế pin sử dụng pin trước đó làm điều kiện compare-and-swap và đóng các phiên cho node đó. Một pin áp dụng cho host, cổng và tên người dùng đã đăng ký; thay đổi đích đó đòi hỏi phải xác minh lại.

Cùng một dấu vân tay đã đăng ký đó bảo vệ các lệnh tự động, tải tệp lên và đường hầm mạng lưới. Đối với đích tự động hóa chưa được ghim, Xec có thể sử dụng một mục `known_hosts` đáng tin cậy hiện có trên controller. Các phiên tương tác yêu cầu một pin đăng ký đã được xác minh. Một stack chọn tài khoản SSH hoặc cổng khác phải tự cung cấp thông tin xác thực của mình.

Khi thay thế host, cổng SSH hoặc tài khoản đã đăng ký, hãy cung cấp hoặc xóa rõ ràng thông tin xác thực của nó trong cùng một bản cập nhật. Nếu lưu thông tin xác thực mới thất bại, bản đăng ký thay thế vẫn tồn tại mà không có thông tin xác thực hoạt động. Hãy thử lại bản cập nhật trên đăng ký đó và xác minh dấu vân tay host của nó trước khi sử dụng. Một lệnh từ xa đã được gửi đi vẫn có thể hoàn tất sau khi thay đổi độ tin cậy.

Các pin được lưu trữ trong kho trạng thái SQLite của daemon. Mở terminal yêu cầu khớp pin chính xác trước khi xác thực. Việc dò tìm host-key và mở terminal sử dụng vòng đời kết nối và yêu cầu shell có giới hạn của Xec. Các pool bộ điều hợp SSH giữ các chính sách host-key khác nhau tách biệt và bảo toàn chúng khi kết nối lại.

## Quy trình CLI tương đương {#equivalent-cli-workflow}

```bash
omnitron node ssh-key edge-1
omnitron node ssh-key edge-1 --trust SHA256:<independently-verified-fingerprint>
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <session-id>
```

Bộ chọn node chấp nhận tên hoặc ID đã đăng ký. `Ctrl+]` đóng terminal CLI và khôi phục cài đặt terminal cục bộ. **Copy CLI command** trong Console tạo ra cùng lệnh node đó.

Việc liệt kê và đóng terminal bị giới hạn trong danh tính chủ sở hữu của bên gọi. Các phiên CLI cục bộ thuộc về danh tính daemon cục bộ được hệ điều hành cấp quyền; các phiên trình duyệt thuộc về tài khoản người dùng và phiên đã xác thực cụ thể của tài khoản đó. Một lần đăng nhập trình duyệt khác, ngay cả với cùng tài khoản, không thể đọc hoặc điều khiển một terminal đang tồn tại.

## Thời gian sống và giới hạn phiên {#session-lifetime-and-limits}

| Cài đặt | Mặc định |
| --- | --- |
| Enabled | `true` trên master |
| Phiên hoạt động trên toàn daemon | 32 |
| Phiên hoạt động mỗi chủ sở hữu | 8 |
| Nhàn rỗi không có đầu vào | 15 phút |
| Thời gian sống tuyệt đối | 8 giờ |
| Không có lượt đọc đầu ra từ client | 90 giây |
| Đầu ra máy chủ được giữ lại mỗi phiên | 256 KiB |
| Lượt đọc đầu ra tối đa | 64 KiB |
| Đầu vào tối đa mỗi RPC | 8 KiB |
| Thời gian giữ lại phiên đã đóng | 60 giây |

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

Các giá trị đếm phải là số nguyên dương; giới hạn trên được hỗ trợ là 128 trên toàn daemon và 32 cho mỗi chủ sở hữu. `enabled: false` vô hiệu hóa việc tạo terminal. Hãy build và khởi động lại daemon để áp dụng mã backend mới hoặc cấu hình khởi động; chỉ build lại frontend sẽ không đăng ký các dịch vụ RPC mới.

Đầu ra được truyền dưới dạng byte base64 với con trỏ byte tuyệt đối, bảo toàn ranh giới UTF-8 và các giao thức terminal. Client đọc chậm sẽ nhận được số lượng byte bị bỏ qua rõ ràng. `hasMore` cho phép client rút cạn đầu ra còn giữ lại sau khi shell đóng. Đầu vào được đánh số thứ tự và khử trùng lặp; lỗi ghi không rõ ràng sẽ đóng phiên thay vì phát lại lệnh.

Việc đóng phiên có tính lũy đẳng sau khi trạng thái được giữ lại trên máy chủ hết hạn, do đó một tab cũ vẫn có thể được xóa. Thao tác này vẫn yêu cầu quyền quản trị viên hiện tại. Một phiên đang chạy thuộc về lần đăng nhập khác vẫn không thể truy cập được.

## Phân quyền và kiểm toán {#authorization-and-audit}

SSH yêu cầu vai trò quản trị viên và một phiên người dùng hiện tại, hoặc danh tính Unix-socket cục bộ đáng tin cậy. Một `service_role` của máy không thể mở terminal tương tác. Daemon kiểm tra lại quyền và quyền sở hữu trên mọi phương thức; lượt quét mỗi hai giây của nó cũng đóng các phiên bị thu hồi, các đích đã bị xóa và các shell đã hết hạn.

Độ tin cậy của host và việc mở terminal yêu cầu ghi nhật ký kiểm toán trước khi tiếp tục. Nhật ký kiểm toán ghi lại danh tính đích, quyền sở hữu và các sự kiện vòng đời. Nó cố ý không ghi lại các lệnh, đầu ra terminal, mật khẩu hoặc dữ liệu khóa. Dùng **Audit** hoặc `omnitron audit --resource terminal`. Nhật ký kiểm toán vòng đời phiên không phải là bản ghi chép nội dung shell.

Hãy sử dụng HTTPS bên ngoài loopback. xterm.js chạy mà không tự động mở URL hay ghi khay nhớ tạm qua OSC 52. Thao tác dán nhiều dòng hoặc chứa ký tự điều khiển cần được xem xét lại. **Read only** vô hiệu hóa nhập liệu cho khung đó; đây là một điều khiển khả dụng cục bộ, không phải quyền máy chủ riêng biệt. Shell từ xa vẫn có đầy đủ quyền hệ điều hành của người dùng SSH đã đăng ký.

## Những gì được lưu giữ {#what-persists}

Các tab và đầu ra của chúng tồn tại xuyên suốt quá trình điều hướng bên trong Console hiện tại. Chúng không tồn tại qua lần tải lại trình duyệt hoặc khởi động lại daemon. Đóng trình duyệt sẽ kết thúc phiên sau thời gian chờ ngắt kết nối. Không có lệnh nào được tự động chạy lại và không có shell nào được tự động gắn kết lại. Hãy sử dụng trình ghép kênh terminal từ xa khi chính khối lượng công việc cần tồn tại lâu hơn một kết nối.

Không gian làm việc này cung cấp các shell PTY tương tác. Truyền tệp, cấu hình jump-host, chuyển tiếp SSH agent, phiên dùng chung và ghi lại phiên bền vững không được cung cấp tại đây. Chúng đòi hỏi thiết kế phân quyền và vòng đời riêng trước khi được bổ sung.

Xem thêm [Quyền truy cập Console](./access.md), [Hướng dẫn bảo mật Xterm](https://xtermjs.org/docs/guides/security/) và [Kiểm tra dấu vân tay OpenSSH](https://man.openbsd.org/ssh-keygen.1).
