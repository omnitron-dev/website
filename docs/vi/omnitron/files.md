---
id: "vi/omnitron/files"
slug: "/vi/docs/omnitron/files"
title: "Không gian làm việc tệp"
description: "Điều hướng, chỉnh sửa và truyền tệp qua các node Omnitron thông qua cùng một giao ước Console và CLI được kiểm toán."
locale: "vi"
canonicalId: "omnitron/files"
canonicalSha256: "360aee628c3d4629"
---

# Không gian làm việc tệp {#file-workspace}

Mở **Files** trong Console. Cả hai khung **A** và **B** đều mở trên daemon cục bộ. Mỗi khung có thể chứa các tab cho các vị trí cục bộ và từ xa. Việc mở Files không liên hệ đến hệ thống tệp từ xa. Một node phải chạy Omnitron daemon tương thích. Sau khi nâng cấp node hoặc thay đổi chính sách, hãy dùng nút **Refresh** của khung để tải lại các gốc khả dụng và danh sách thư mục của node đó. Lỗi kết nối và quyền truy cập vẫn hiển thị cho đến khi thử lại thành công; một node không khả dụng không bị coi là một hệ thống tệp trống. Các thao tác tệp sử dụng mạng lưới Netron đã xác thực; không cần máy chủ SFTP hoặc thông tin xác thực SSH lưu trên trình duyệt.

**Cục bộ nghĩa là máy chủ chạy daemon.** Tải lên (Upload) và Tải xuống (Download) đề cập đến máy tính đang chạy trình duyệt của bạn. Việc chọn một dự án không giới hạn thẩm quyền đối với hệ thống tệp: đây là không gian làm việc dành cho quản trị viên.

## Bắt đầu với một vị trí {#start-with-a-location}

1. Để làm việc cục bộ, hãy điều hướng ngay trong một trong hai khung. Để mở vị trí khác, nhấn **+** trong khung đó và chọn một node. Để so sánh hai thư mục trên cùng một node, hãy chọn lại node đó. Phím Escape hủy thao tác mà không mở tab hay đọc hệ thống tệp từ xa.
2. Một node xuất một vùng tệp duy nhất sẽ mở thẳng vùng đó. **Filesystem** mặc định là `/` trên máy chủ chạy daemon, trong phạm vi quyền hệ điều hành của daemon. Nếu một node xuất nhiều vùng, hãy chọn một vùng; các vùng chỉ đọc được đánh dấu rõ. Tab lưu giữ thông tin node, vùng và lịch sử thư mục của nó. Để đổi node hoặc vùng, hãy mở một tab khác. Nếu quyền truy cập vào một vùng bị thu hồi, tab sẽ báo lỗi đó và không tự chuyển sang vùng khác.
3. Mở một thư mục bằng tên của nó, phím Enter hoặc phím Mũi tên phải. Mỗi danh sách không phải thư mục gốc đều có mục **..**; nhấn Enter trên mục đó hoặc phím Mũi tên trái sẽ quay về thư mục cha. Hàng thư mục cha vẫn hiển thị trong các thư mục trống/đang lọc và không bao giờ là đối tượng được chọn hay bị thay đổi. Dùng thanh đường dẫn (breadcrumbs), Back/Forward, Parent hoặc trình chỉnh sửa đường dẫn để điều hướng. Mỗi khung hỗ trợ tối đa tám tab có thể điều hướng độc lập.
4. Chọn các mục bằng hộp kiểm hoặc phím Space; Shift+nhấp chuột để chọn một dải. Thanh công cụ điều hướng gọn nhẹ luôn hiển thị hướng sao chép là **A → B** hoặc **B → A**, cùng các nút biểu tượng có tên cho New folder, Upload và chuyển tiêu điểm khung. Thao tác sao chép xem xét chính xác nguồn và đích trước khi bắt đầu một tác vụ trên daemon.
5. Mở **Transfers** để xem giai đoạn, tiến độ tệp/byte, đường dẫn hiện tại, các lỗi và Pause/Resume/Cancel. Với thư mục đã chọn, hộp thoại sao chép cũng cung cấp Archive và Pack & restore. Hàng đợi phân biệt rõ các bước chụp nhanh nguồn (source snapshot), mã hóa, truyền byte đã mã hóa, khôi phục và phát hành; chỉ riêng số byte đã truyền không đồng nghĩa với việc đích đã sẵn sàng.

Trên các cửa sổ hẹp, nút chuyển A/B chỉ hiển thị từng khung một mà không hủy khung còn lại. Trên các cửa sổ rộng hơn, hãy kéo thanh phân cách hoặc đưa tiêu điểm vào nó rồi nhấn Mũi tên trái/phải để điều chỉnh độ rộng. Danh sách cuộn bên trong khung. Mỗi trang thư mục chứa tối đa 200 mục; **Load next 200 entries** sẽ tải thêm vào danh sách hiện tại. Việc lọc và sắp xếp áp dụng cho các mục đã tải; thư mục được sắp xếp lên trước. Các mục ẩn có thể bật từ menu của khung.

| Phím tắt, khi tiêu điểm ở bên trong một khung | Thao tác |
| --- | --- |
| Tab / Shift+Tab | Chuyển đổi giữa các khung tệp, sau khi đi vào bằng bàn phím hoặc con trỏ |
| Escape | Chuyển đổi giữa danh sách và thanh công cụ của khung; nhấn Tab trong công cụ sẽ đi theo các điều khiển thông thường |
| F6 / Shift+F6 | Rời khung để chuyển đến vùng Console tiếp theo/trước đó |
| Enter / Space | Mở / chọn mục đang có tiêu điểm |
| Left / Right | Thư mục cha / mở thư mục đang có tiêu điểm |
| Up / Down | Di chuyển tiêu điểm theo hàng |
| Alt+Left / Alt+Right / Alt+Up | Quay lại / tiến tới / thư mục cha |
| Ctrl/Command+L | Chỉnh sửa đường dẫn tương đối theo thư mục gốc |
| F2 / F4 / F5 | Đổi tên / chỉnh sửa / xem trước sao chép sang khung còn lại |
| Delete | Xem trước việc chuyển các mục đã chọn vào thùng rác |

Đi vào bằng bàn phím từ thanh bên sẽ đặt tiêu điểm tại cùng một mục tiêu danh sách như khi nhấp chuột. Nhấp vào một trường nhập liệu hoặc bộ chọn vẫn giữ hành vi nhập liệu gốc; các hộp thoại và trình soạn thảo tự quản lý phím bấm của riêng chúng. Con trỏ hoạt động chỉ hiển thị trong khung sở hữu nó, độc lập với các tệp đã chọn. Giữ các phím điều hướng sẽ lặp lại thao tác di chuyển hàng.

Menu của khung cũng cung cấp các mục New file, New folder, Upload, Download và Restore from trash. Liên kết tượng trưng (symlink) được hiển thị nhưng không được đi theo; hãy điều hướng đến đường dẫn đích thực tế. Các tệp đặc biệt, socket và thiết bị không được mở như nội dung thông thường.

## Chỉnh sửa mà không làm mất thay đổi của tiến trình ghi khác {#edit-without-losing-another-writers-change}

Trình soạn thảo được tải theo nhu cầu và hỗ trợ tệp UTF-8 tối đa 1 MiB, tám bộ đệm (buffer), tìm kiếm/thay thế, hoàn tác, số dòng và tô sáng cú pháp JSON/JavaScript/TypeScript. Ctrl/Command+S lưu bộ đệm có quyền ghi đã thay đổi. Việc thay đổi giao diện (theme), ngắt dòng, nhãn ngôn ngữ và chế độ chỉ đọc vẫn giữ nguyên thực thể CodeMirror, vị trí con trỏ và lịch sử hoàn tác. Trình soạn thảo đặt tiêu điểm vào tài liệu đang hoạt động, hiển thị dòng/cột và độ dài vùng chọn, đồng thời cung cấp nút điều khiển Wrap cho các dòng dài. F6 xoay vòng qua các tab, công cụ và tài liệu bên trong hộp thoại; Escape có thể thu nhỏ trình soạn thảo mà không hủy các bộ đệm. Các bộ đệm vẫn được giữ trong bộ nhớ khi trình soạn thảo bị thu nhỏ hoặc bạn điều hướng sang mục Console khác; khi tải lại hoặc đóng trang sẽ có cảnh báo về các bộ đệm chưa lưu. Chúng sẽ bị xóa khi đăng xuất và không được lưu trong bộ nhớ trình duyệt.

Thao tác lưu yêu cầu phiên bản được trả về từ lần đọc. Phiên bản cũ (stale) sẽ bị từ chối, giữ nguyên nội dung bộ đệm. **Save copy** tạo một tên tệp khác mà không ghi đè. **Reload** yêu cầu xác nhận trước khi thay thế bộ đệm hiện tại. Việc đóng một bộ đệm có thay đổi chưa lưu cũng yêu cầu xác nhận. Đổi tên một tệp hoặc thư mục cha của nó trong không gian làm việc sẽ cập nhật vị trí các bộ đệm đang mở mà không làm mất văn bản chưa lưu; phiên bản vốn đã cũ vẫn giữ trạng thái cũ. Ký tự UTF-8 BOM và kiểu xuống dòng đồng nhất LF/CRLF/CR được giữ nguyên. Các tệp có kiểu xuống dòng hỗn hợp được xem trước ở chế độ chỉ đọc. Dữ liệu nhị phân và các tệp lớn hơn sử dụng cơ chế truyền/tải xuống (transfers/download) thay thế.

Một tệp thông thường được chuẩn bị (staged) sẽ được đồng bộ xuống đĩa trước khi phát hành nguyên tử (atomic publication). Các tệp văn bản hiện có giữ nguyên chủ sở hữu/nhóm (owner/group) và các bit quyền cơ bản. ACL, thuộc tính mở rộng (extended attributes), cấu trúc tệp thưa (sparse layout) và liên kết cứng (hard-link) không được giữ lại khi thay thế văn bản hoặc sao chép. Kiểm tra phiên bản giúp tuần tự hóa các thao tác ghi của Omnitron; chúng không phải là phép so sánh-và-trao-đổi ở cấp hệ điều hành đối với các tiến trình không liên quan. Tránh chỉnh sửa đồng thời cùng một tệp thông qua một chương trình có đặc quyền khác.

## Cấu hình quyền truy cập trên từng node {#configure-access-per-node}

Cấu hình xuất `/` mặc định không nâng quyền của daemon lên root. Các thư mục và tệp không thể đọc sẽ trả về lỗi quyền truy cập. Hãy cấu hình độc lập từng node trong `~/.omnitron/config.json`, khởi động lại node thông qua quy trình triển khai có kiểm soát thông thường, rồi kiểm tra tại **Files → Node → Root**. Hợp nhất trường `files` vào đối tượng JSON hiện có; giữ nguyên các thiết lập vai trò, xác thực và truyền tải của nó. Đây là cấu hình của daemon, không phải khối `daemon` trong tệp `omnitron.config.ts` của một dự án.

```json
{
  "files": {
    "enabled": true,
    "roots": [
      { "id": "projects", "label": "Projects", "path": "/srv/projects", "protectedPaths": ["production/shared-data"] },
      { "id": "logs", "label": "Logs", "path": "/var/log", "readOnly": true }
    ]
  }
}
```

| Cấu hình | Tác dụng |
| --- | --- |
| Bỏ qua `files`, hoặc `files: { enabled: true }` | Quyền truy cập quản trị viên vào gốc hệ thống tệp `/` |
| `files.roots: [...]` | Thay thế mặc định bằng các thư mục xuất tường minh, tối đa 32 gốc |
| `readOnly: true` trên một gốc | Từ chối chỉnh sửa, tải lên, làm đích sao chép, đổi tên, chuyển vào thùng rác và khôi phục |
| `files.roots: []` hoặc `files.enabled: false` | Không xuất thư mục nào |

ID gốc là định danh API ổn định; nhãn chỉ dùng để hiển thị. Đường dẫn phải là đường dẫn tuyệt đối. Đường dẫn yêu cầu tương đối theo gốc từ chối truy ngược thư mục (traversal), tên vùng đệm (staging) dành riêng, ký tự điều khiển và các thành phần là symlink. Các gốc được ghim vào đường dẫn chuẩn hóa (canonical path) và danh tính hệ thống tệp của chúng trong suốt vòng đời của daemon. Việc thay đổi một thư mục đã ghim đòi hỏi rà soát cấu hình và khởi động lại. Các kiểm tra này ràng buộc máy khách API; chúng không tạo thành hộp cát (sandbox) ở cấp hệ điều hành để chống lại tiến trình cục bộ có đặc quyền cạnh tranh thay thế thư mục. Hãy sử dụng danh tính hệ điều hành/cô lập điểm gắn (mount isolation) cho các khối lượng công việc cục bộ không đáng tin cậy.

An toàn cấu trúc được thực thi trên từng node, độc lập với Console. Gốc được xuất và các thư mục hệ thống quan trọng cố định của máy chủ (bao gồm `/etc`, `/usr`, `/var`, `/System` và `/Users` trên macOS, cùng các bí danh cấu trúc/thư mục con của chúng) không thể bị đổi tên hoặc chuyển vào thùng rác. Thêm `protectedPaths` vào một gốc cho các mục đặc thù của ứng dụng, sử dụng đường dẫn tương đối theo gốc. Một mục được bảo vệ và các thư mục tổ tiên của nó không thể bị di dời; các mục con thông thường vẫn có thể duyệt, chỉnh sửa và đổi tên theo quyền hiện có của gốc. Đây là bảo vệ cấu trúc, không phải khóa ghi toàn bộ hệ thống tệp hay hộp cát hệ điều hành. Các đường dẫn tùy chỉnh được bổ sung thêm vào các biện pháp bảo vệ cố định.

Thao tác đổi tên thay đổi một tên trong cùng thư mục cha. Cả giao diện người dùng lẫn node đều từ chối tên trống/dành riêng, dấu gạch chéo, ký tự điều khiển và tên vượt quá 255 byte UTF-8. Biểu mẫu kiểm tra hợp lệ trước khi gửi; các yêu cầu API/CLI trực tiếp cũng nhận được cùng các kiểm tra đó trên node. `protectedPaths` được trả về cùng với danh sách gốc chỉ là thông tin tham chiếu cho giao diện người dùng, không phải cơ chế ủy quyền. Các node cũ hơn cần cập nhật backend để thực thi chính sách mới.

Các thao tác ghi tạm thời và thùng rác có thể khôi phục nằm trong một thư mục riêng tư `.omnitron-files` bên trong thư mục cha của mục đó, trên hệ thống tệp đích. Thư mục này phải thuộc về người dùng chạy daemon và có chế độ quyền 0700. Nó được ẩn khỏi danh sách hiển thị và không thể truy cập trực tiếp qua API. Thiết kế này cho phép xuất `/` mà không cần quyền ghi tại `/`, đồng thời tránh được các vấn đề về đổi tên nguyên tử xuyên hệ thống tệp.

## Giao thức truyền tải và khôi phục {#transfer-protocol-and-recovery}

`OmnitronFiles` là dịch vụ hướng người dùng được dùng chung bởi Console và CLI. Mọi phương thức công khai đều yêu cầu quyền `admin`; các lời gọi nhạy cảm sẽ xác thực lại phiên người dùng hiện tại một cách độc lập với thông tin ủy quyền truyền tải đã được lưu cache. Các thao tác đọc nội dung và ý định ghi đều được ghi nhật ký kiểm toán. Việc lưu trữ bắt buộc các ý định ghi áp dụng cơ chế fail-closed (từ chối thực thi nếu lưu thất bại). Nội dung tệp và payload của các chunk không được ghi vào chi tiết nhật ký kiểm toán.

`OmnitronFileNode` là endpoint mesh đã xác thực. Endpoint này yêu cầu danh tính `service_role` có chữ ký với subject `mesh:` và chỉ chấp nhận union yêu cầu tệp v1 có kiểu định sẵn, tuyệt đối không chấp nhận tên RPC tùy ý hay lệnh shell. Peer thuộc control-plane sẽ phân tách không gian tên cho danh tính tác nhân; các biên nhận tải lên và thùng rác thuộc quyền sở hữu của tác nhân đó. Master phân giải các ID node đã đăng ký thông qua `SlaveConnector` hiện có. Thông tin xác thực trình duyệt của người dùng không thể gọi endpoint nội bộ này. Tầng truyền tải TCP của fleet mang theo danh tính peer đã xác minh vào cùng ngữ cảnh thực thi được dùng bởi các guard dịch vụ và hệ thống kiểm toán; nếu thiếu danh tính, hệ thống sẽ fail-closed.

Quá trình tiếp nhận tải lên sử dụng khóa lũy đẳng (idempotency key) do bên gọi tạo và lưu trữ bền vững trước khi gửi yêu cầu bắt đầu từ xa, nhờ đó việc mất phản hồi sẽ không cấp phát thêm một phiên mới. Một thao tác sao chép trước tiên sẽ tạo một manifest có giới hạn, sau đó truyền lần lượt từng khối đã được xác minh. Node nhận sẽ đồng bộ hóa các byte xuống đĩa trước khi tăng mốc xác nhận bền vững. Các frame trùng lặp chỉ được chấp nhận khi nội dung của chúng khớp với phần đã được xác nhận trước đó. SHA-256 bảo vệ từng khối; bước commit sẽ ghi lại mã băm hoàn chỉnh tại đích. Việc công bố tệp thông thường sử dụng liên kết không ghi đè từ vùng staging riêng tư, nên các tệp chưa hoàn chỉnh sẽ không hiển thị dưới tên cuối cùng. Nếu phản hồi commit bị mất, hệ thống sẽ đối soát dựa trên inode đích và biên nhận đã ghi lại, thay vì lặp lại một cách mù quáng như một bản sao mới.

Cơ chế truyền tải hiện tại sử dụng các frame base64 kích thước 256 KiB qua Netron RPC hiện có. Cơ chế này đảm bảo bộ nhớ có giới hạn và kiểm soát áp lực ngược (backpressure) tường minh với chi phí phụ trội mã hóa khoảng một phần ba. Dữ liệu byte giữa các node hiện đi qua daemon điều phối, không đi qua trình duyệt. Luồng nhị phân trực tiếp giữa các peer và các làn truyền tải song song thích ứng là những tối ưu hóa giao thức trong tương lai, không phải cam kết ở hiện tại.

Trình điều phối lưu trữ bền vững các manifest và tiến trình trong kho trạng thái daemon hiện có. Các tác vụ được khởi động lại sẽ chuyển sang trạng thái **interrupted** và yêu cầu thực hiện Resume tường minh. Các tác vụ mới lưu lại yêu cầu ban đầu của chúng, vì vậy Resume tường minh có thể thử lại quá trình lập kế hoạch bị gián đoạn. Các tác vụ cũ không có yêu cầu này sẽ cần tạo một thao tác sao chép mới. Một kế hoạch lưu trữ đã được lưu luôn tái sử dụng snapshot bất biến đã được tiếp nhận, thay vì âm thầm chụp lại các tệp nguồn đã thay đổi. Thao tác Tạm dừng (Pause) có hiệu lực tại checkpoint tiếp theo; khối đang truyền dở có thể tiếp tục hoàn tất. Quyền hạn hiện tại được kiểm tra lại trong quá trình lập kế hoạch và giữa các khối truyền tải. Thao tác Hủy (Cancel) sẽ xóa phần staging chưa hoàn thành khi kết quả đã được xác định rõ; thao tác này không bao giờ hoàn tác các tệp đã được công bố. Một commit chưa rõ trạng thái phải được đối soát trước khi hủy.

Ở chế độ **Files** thông thường, các tệp hiện có ở đích không bao giờ bị ghi đè và các thư mục hiện có có thể nhận thêm các mục được sao chép. Sao chép là thao tác theo từng tệp, không phải một snapshot cây thư mục có tính giao dịch: nếu nguồn thay đổi, bước kiểm tra phiên bản của tệp đó sẽ thất bại, còn các tệp đã hoàn tất trước đó vẫn được giữ nguyên. Việc thư mục nguồn thay đổi sau khi tạo manifest không biến manifest thành một bản phản chiếu trực tiếp.

| Giới hạn | Giá trị hiện tại |
| --- | --- |
| Trình soạn thảo văn bản | 1 MiB UTF-8, 8 buffer trình duyệt |
| Thư mục | 10.000 mục; 200 mục mỗi trang |
| Manifest sao chép | 200 nguồn được chọn, 10.000 mục, 32 thành phần đường dẫn |
| Kích thước tệp / payload sao chép | 100 GiB |
| Tác vụ điều phối đồng thời | 4 |
| Chuẩn bị / khôi phục gói lưu trữ trên mỗi node | 2 / 2 |
| Yêu cầu đồng thời / thao tác ghi chưa hoàn tất trên mỗi node | 32 / 32 |
| Tác vụ được lưu giữ | 100; các tác vụ đã hoàn thành/đã hủy và đã xác nhận dọn dẹp sẽ nhường chỗ |
| Biên nhận tải lên / thùng rác trên node | 1.000 mỗi loại; các thao tác ghi chưa hoàn tất và mục thùng rác chưa khôi phục không bao giờ tự động hết hạn |
| Tải xuống qua trình duyệt | 32 MiB; sử dụng CLI cho các tệp lớn hơn |

Trình điều phối chỉ xác nhận các biên nhận cuối cùng sau khi đã lưu bền vững con trỏ tiếp theo; điều này giúp giải phóng sức chứa biên nhận mà không xóa các tệp đã công bố. Các thao tác tải lên từ trình duyệt và CLI sẽ xác nhận sau khi nhận được commit thành công. Các biên nhận đã hoàn thành/đã hủy bỏ nhưng chưa được xác nhận có thể được thu hồi sau 30 ngày khi journal đầy. Các biên nhận thùng rác đã được khôi phục có thể được thu hồi khi đầy. Nếu chạm giới hạn mà không có bản ghi nào có thể thu hồi, hệ thống sẽ báo lỗi tường minh; tệp không bị âm thầm xóa bỏ. Thao tác khôi phục sẽ đối soát một lần di chuyển đã thành công trước khi bước xác nhận journal bị lỗi, bằng cách sử dụng danh tính hệ thống tệp ban đầu; nếu đích là một đối tượng không liên quan thì vẫn được coi là xung đột. Thùng rác tiếp tục chiếm dung lượng đĩa cho đến khi được khôi phục hoặc được quản trị viên xử lý bên ngoài không gian làm việc. Tính năng xóa vĩnh viễn và hạn mức đĩa cấu hình được hiện chưa được triển khai. Không sử dụng không gian làm việc này như một hệ thống sao lưu.

Tiến trình tải lên/tải xuống trên trình duyệt gắn với trang hiện tại; việc rời khỏi hoặc đóng trang có thể làm gián đoạn các thao tác này, và việc gỡ bỏ không gian làm việc (bao gồm cả sau khi bị thu hồi quyền truy cập) sẽ đóng quyền tiếp nhận truyền tải một cách đồng bộ để các promise đang chờ không phát sinh thêm các lời gọi tiếp theo. Thao tác chuyển nhiều mục vào thùng rác sẽ báo cáo chính xác tiến trình từng phần (`Moved to trash: X of Y confirmed... Z not attempted`) nếu có một mục thất bại giữa chừng. Tải xuống qua trình duyệt luôn đọc và xác minh chunk đầu tiên ngay cả đối với tệp rỗng (0-byte) với kiểm tra EOF nghiêm ngặt và giới hạn kích thước. Các tác vụ truyền tải giữa các node thuộc quyền sở hữu của daemon. Sau khi một lần tải lên từ trình duyệt bị mất phản hồi công bố, hãy kiểm tra biên nhận hiển thị trước khi thử lại. Đừng mặc định rằng lỗi mạng đồng nghĩa với việc không có tệp nào được công bố.

## Sao chép thư mục thông qua gói lưu trữ {#copy-a-directory-through-an-archive}

Chọn chính xác một thư mục, chọn đích ở bảng điều khiển còn lại và mở Copy.
Chế độ đầu ra được chọn tường minh:

| Chế độ | Kết quả |
| --- | --- |
| **Files** | Sao chép đệ quy thông thường; mỗi tệp được công bố riêng lẻ |
| **Archive** | Tạo một tệp lưu trữ mới tại đích, không giải nén |
| **Pack & restore** | Tạo gói lưu trữ từ nguồn, truyền tải và xác minh, sau đó khôi phục vào một thư mục đích mới |

Bộ chọn định dạng sẽ xuất hiện sau khi thăm dò khả năng trên các node đã chọn. Các adapter được hỗ trợ bao gồm TAR, gzip/bzip2/xz/Zstandard TAR, ZIP và 7-Zip khi các codec bắt buộc vượt qua bước kiểm tra. Khả năng tạo gói lưu trữ được kiểm tra trên node nguồn; việc khôi phục yêu cầu node đích cũng phải có bộ giải mã tương ứng. Bước thăm dò node đích hiện tại yêu cầu một cặp bộ mã hóa/giải mã cục bộ hoạt động bình thường; các môi trường chỉ cài đặt bộ giải mã sẽ không được quảng bá khả năng hỗ trợ. 7-Zip hiện chỉ hỗ trợ tạo tệp lưu trữ. Các định dạng không bao giờ được suy diễn từ phần mở rộng tệp hoặc hiển thị là khả dụng chỉ vì tồn tại tệp thực thi. Tên tệp lưu trữ được chọn phải kết thúc bằng phần mở rộng của định dạng đó; thư mục được khôi phục sử dụng tên thông thường đã qua xác thực. Các khả năng được hiển thị kèm thời điểm quan sát và có thể thử kiểm tra lại sau khi node từng không khả dụng hoạt động trở lại; thao tác sao chép thông thường vẫn luôn khả dụng.

Node nguồn tạo một snapshot riêng tư với manifest có giới hạn, xác minh từng tệp và kiểm tra lại cây thư mục trước khi mã hóa. Chỉ các tệp thông thường và thư mục được chấp nhận: không hỗ trợ symlink, thiết bị, thư mục gốc được xuất hoặc các cây cấu trúc được bảo vệ. Giới hạn là 10.000 mục, 32 thành phần đường dẫn và tối đa 100 GiB cho cả dữ liệu nguồn lẫn dữ liệu sau mã hóa. Bộ lưu trữ snapshot nguồn và dữ liệu đã mã hóa sẽ chiếm dụng đĩa cho đến khi hoàn thành hoặc bị hủy. Thao tác Tạm dừng (Pause) dừng công việc của trình điều phối tại các checkpoint; các tác vụ snapshot/khôi phục đã được tiếp nhận trên một node vẫn có thể chạy đến khi xong. Các tác vụ lưu trữ native đang hoạt động cũng chặn việc chuyển giao backend; quá trình tắt hệ thống sẽ hủy và chờ chúng rút cạn trước khi giải phóng journal của chúng. Thao tác Hủy (Cancel) yêu cầu dọn dẹp và giữ lại phần công bố chưa được giải quyết để phục vụ khôi phục tường minh.

Các tệp lưu trữ sử dụng biên nhận công bố tệp nguyên tử thông thường. Các thư mục được khôi phục sử dụng cơ chế đặt chỗ đích độc quyền và danh tính hệ thống tệp đã ghi nhận: các mục hiện có không bao giờ bị thay thế, và thư mục có thể hiển thị trong khi nội dung đã xác minh của nó đang được công bố. Đây **không** phải là một thao tác đổi tên cây thư mục nguyên tử. Hàng đợi sẽ đánh dấu phần công bố chưa hoàn tất; Resume sẽ đối soát cùng một biên nhận đó thay vì bắt đầu một bản sao mới. Bên sử dụng phải chờ trạng thái **completed** trước khi dùng thư mục đó. Các tiện ích lưu trữ chỉ xuất ra luồng byte; chúng không chọn đường dẫn hệ thống tệp hay giải nén các mục lưu trữ vào các thư mục công khai. Manifest đã được tiếp nhận sẽ quyết định đường dẫn, độ dài và mã băm. Các tệp được khôi phục giữ lại các bit quyền cơ bản từ manifest. Quá trình mã hóa gói lưu trữ di động bảo toàn các bit executable/group/world đồng thời đảm bảo quyền đọc cho chủ sở hữu đối với tệp và quyền đọc/ghi/duyệt đối với thư mục; quyền sở hữu, ACL và thuộc tính mở rộng không được truyền tải.

Nếu quá trình sao chép hoặc hủy đã hoàn tất nhưng không thể xác nhận việc xóa snapshot nguồn hoặc dọn dẹp biên nhận ở đích, kết quả vẫn ở trạng thái hoàn thành/đã hủy với dấu hiệu **cleanup pending**. **Retry cleanup** (CLI `files resume`) chỉ thử lại bước dọn dẹp đó, không lặp lại việc truyền tải hay ghi đè lên đích. Các tác vụ như vậy được giữ lại cho đến khi việc dọn dẹp được xác nhận.

## CLI {#cli}

`omnitron files` sử dụng cùng dịch vụ này. Mọi lệnh đều hỗ trợ chế độ `--json` toàn cục. CLI cục bộ sử dụng danh tính socket cục bộ đáng tin cậy; nó không kế thừa tài khoản trình duyệt, do đó quyền sở hữu tác vụ truyền tải và thùng rác là tách biệt.

```bash
omnitron --json files roots --node local
omnitron --json files list srv --node local --root system
omnitron --json files stat srv/project/config.json --root system
omnitron --json files read srv/project/config.json --root system
omnitron --json files copy srv/project --root system \
  --to-node <registered-node-id> --to-root system --to-path srv/staging
omnitron --json files archive-formats --node <source-node> --to-node <destination-node>
omnitron --json files copy srv/project --node <source-node> --root system \
  --to-node <destination-node> --to-root system --to-path srv/staging \
  --archive-format tar.gz --archive-output archive --archive-name project.tar.gz
omnitron --json files copy srv/project --node <source-node> --root system \
  --to-node <destination-node> --to-root system --to-path srv/staging \
  --archive-format tar.gz --archive-output directory --archive-name restored-project
omnitron --json files transfers
omnitron --json files pause <transfer-id>
omnitron --json files resume <transfer-id>
omnitron --json files cancel <transfer-id>
```

`files list --after <name> --revision <version>` yêu cầu trang tiếp theo của thư mục. `files save <path> --from <local-file> --version <version>` thực hiện lưu có kiểm tra phiên bản; `--version new` tạo tệp mới mà không thay thế tệp cũ. Lệnh `omnitron --json files save` thành công sẽ trả về metadata tệp kèm revision mới. Hãy dùng revision đó cho lần chỉnh sửa có kiểm tra tiếp theo. `files rename <path> --to <root-relative-path> --version <version>` và `files trash <path> --version <version>` yêu cầu một phiên bản quan sát được tường minh; đích đổi tên phải giữ nguyên cùng thư mục cha. Sử dụng `files trash-list --root <id>` và `files restore <trash-id> --node <id>` để khôi phục. `files mkdir <path> --root <id>` tạo một thư mục mới.

`files upload <path> --from <local-file> --root <id>` truyền luồng các chunk đã được xác minh. `files download <path> --to <new-local-file> --root <id>` lưu tạm cục bộ và từ chối ghi đè. Sau một lần tải lên chưa rõ kết quả, `files upload-status <id>`, `files upload-finish <id>` và `files upload-abort <id>` dùng để kiểm tra/đối soát biên nhận trên `--node` đã chọn. Lệnh finish không thể công bố dữ liệu chưa hoàn chỉnh; lệnh abort không thể hủy bỏ một biên nhận đang commit chưa được giải quyết.

## API client định kiểu {#typed-api-clients}

Cùng dịch vụ đã xác thực này cũng khả dụng thông qua `IOmnitronFilesService` từ
`@omnitron-dev/omnitron/dto/services`. Hãy lấy proxy `OmnitronFiles` thông qua
kết nối Netron đã xác thực hiện có của bạn; các lời gọi từ người dùng yêu cầu cùng một phiên
admin đang hoạt động như Console. Không gọi trực tiếp endpoint mesh nội bộ.

```typescript
import type {
  IOmnitronFilesService,
  FileLocation,
  FileArchiveFormat,
  FileArchiveOptions,
  FileTransfer,
} from '@omnitron-dev/omnitron/dto/services';

async function copyFolder(
  files: IOmnitronFilesService,
  source: FileLocation,
  destination: FileLocation,
  format: FileArchiveFormat,
  name: string,
  output: FileArchiveOptions['output'],
): Promise<FileTransfer> {
  const entry = await files.stat(source);
  if (entry.kind !== 'directory') throw new Error('Select one directory');
  const capabilities = await files.archiveFormats({
    nodeId: source.nodeId, destinationNodeId: destination.nodeId,
  });
  if (!capabilities.formats.some(item => item.format === format && item.outputs.includes(output))) {
    throw new Error('The selected node pair does not support this format and output');
  }
  return files.copy({
    sources: [{ ...source, version: entry.version }],
    destination,
    archive: { format, name, output },
  });
}
```

Tác vụ trả về là kết quả tiếp nhận, không phải biên nhận hoàn tất. Hãy đọc `transfers`
và dùng `controlTransfer` để tạm dừng, tiếp tục hoặc hủy. Hãy chờ trạng thái **completed** và
kiểm tra riêng `cleanupPending`; `bytes === totalBytes` không đồng nghĩa với việc xác nhận
đã khôi phục hoặc công bố xong. Các khả năng hỗ trợ có thể thay đổi sau thời điểm quan sát, do đó bước tiếp nhận
và bước thực thi sẽ xác thực lại định dạng đã chọn.

| Hợp đồng | Ý nghĩa |
| --- | --- |
| `FileLocation` | Node đã đăng ký, thư mục gốc được xuất và đường dẫn tương đối theo thư mục gốc |
| `FileRoot`, `FileEntry` | Chính sách thư mục gốc và metadata/phiên bản quan sát được; metadata không cấp quyền truy cập |
| `FileDocument` | Nội dung UTF-8 có giới hạn, BOM và phiên bản dùng cho thao tác lưu có kiểm tra |
| `FileArchiveCapabilities` | Các định dạng quan sát được trên node, chế độ đầu ra được hỗ trợ và các giới hạn |
| `FileTransfer` | Giai đoạn bền vững, tiến trình, bằng chứng công bố, lỗi và trạng thái dọn dẹp |

`FILE_ARCHIVE_FORMATS` liệt kê các định dạng của giao thức; hằng số này không khẳng định rằng chúng đã được cài đặt
trên một node. `fileNameError` và `fileStructureError` hỗ trợ kiểm tra hợp lệ mang tính gợi ý trên giao diện;
node sẽ thực thi độc lập các bước kiểm tra tên, cấu trúc và ủy quyền.

## Tài liệu tham chiếu thiết kế và điểm mở rộng {#design-references-and-extension-points}

Mô hình tương tác đối chiếu các trình quản lý tiêu biểu trên các môi trường desktop, terminal và trình duyệt; đây không phải là danh sách thống kê toàn bộ mọi trình quản lý tệp.

| Tài liệu tham chiếu | Nguyên tắc áp dụng |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) và [hàng đợi truyền tải](https://winscp.net/eng/docs/ui_queue) | Các khung độc lập, nguồn/đích tường minh, tiến trình chạy nền |
| [Total Commander](https://www.ghisler.com/featurel.htm) | Thao tác hai bảng và làm việc trực tiếp giữa các máy chủ |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Điều hướng bàn phím hiệu quả và chỉnh sửa tích hợp |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Tab, điều hướng nhanh và hiển thị chi tiết tăng dần |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Nguồn/đích rõ ràng và các chế độ xem độc lập |
| [File Browser](https://github.com/filebrowser/filebrowser) và [Filestash](https://www.filestash.app/sftp-client.html) | Không gian làm việc trên trình duyệt kết hợp điều hướng, truyền tải và chỉnh sửa |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Hiển thị rõ danh tính máy từ xa trong khi chỉnh sửa |

Prism cung cấp các tab với nút đóng riêng lẻ, viewport dạng bảng, hộp thoại xác nhận, theme và bố cục ứng dụng. MUI cung cấp bảng, menu, breadcrumb, hộp thoại đáp ứng (responsive) và các điều khiển hỗ trợ khả năng tiếp cận. CodeMirror cung cấp engine chỉnh sửa mã được tải lười (lazy-loaded) thay vì một trình soạn thảo văn bản đa định dạng thứ hai. Không có gói Titan/Prism dùng chung nào cần được build lại để thêm không gian làm việc này.

Các hạng mục mở rộng trong tương lai được tách biệt có chủ đích khỏi hợp đồng v1: truyền tải nhị phân có xác thực trực tiếp, đối soát tải lên bền vững từ trình duyệt, so sánh/đồng bộ hóa thư mục, tìm kiếm đệ quy có lập chỉ mục, cấu hình thời gian lưu giữ/hạn mức thùng rác, bộ giải mã xem trước phong phú hơn và cấp quyền ủy thác tùy chọn cho agent theo từng thư mục gốc. Quyền truy cập của agent phải là sự thu hẹp tường minh từ thẩm quyền của con người, chứ không phải trao một admin token cho SDK của nhà cung cấp. Xem [kiến trúc agent](./agents.md) và [quyền truy cập](./access.md).

Các bản chụp lưu trữ (archive snapshot) và tác vụ khôi phục đang hoạt động sẽ chặn quá trình bàn giao backend cho đến khi chúng hoàn tất. Khi daemon tắt, hệ thống sẽ hủy và xả sạch các tiến trình con của chúng trước khi đóng kho lưu trữ tạm riêng tư.
