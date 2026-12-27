---
id: "vi/omnitron/files"
slug: "/vi/docs/omnitron/files"
title: "Không gian làm việc tệp"
description: "Điều hướng, chỉnh sửa và truyền tệp trên các node Omnitron thông qua cùng một hợp đồng Console và CLI được kiểm toán."
locale: "vi"
canonicalId: "omnitron/files"
canonicalSha256: "22694c56932a3b14"
---

# Không gian làm việc tệp {#file-workspace}

Mở **Files** trong Console. Cả hai khung **A** và **B** đều mở trên daemon cục bộ. Mỗi khung có thể chứa các tab cho vị trí cục bộ và từ xa. Việc mở Files không kết nối tới hệ thống tệp từ xa. Một node phải chạy Omnitron daemon tương thích. Sau khi nâng cấp node hoặc thay đổi chính sách, hãy dùng nút **Refresh** của khung để tải lại các gốc khả dụng và danh sách thư mục. Lỗi kết nối và quyền truy cập vẫn hiển thị cho đến khi thử lại thành công; một node không khả dụng không bị coi là hệ thống tệp rỗng. Các thao tác tệp sử dụng mạng lưới Netron đã được xác thực; không cần máy chủ SFTP hay thông tin xác thực SSH lưu trên trình duyệt.

**Cục bộ (Local) nghĩa là máy chủ chạy daemon.** Tải lên (Upload) và Tải xuống (Download) đề cập đến máy tính đang chạy trình duyệt của bạn. Việc chọn một dự án không giới hạn thẩm quyền đối với hệ thống tệp: đây là không gian làm việc dành cho quản trị viên.

## Bắt đầu với một vị trí {#start-with-a-location}

1. Để làm việc cục bộ, hãy điều hướng ngay trong một trong hai khung. Để mở vị trí khác, nhấn **+** trong khung đó và chọn một node. Để so sánh hai thư mục trên cùng một node, hãy chọn lại node đó. Phím Escape sẽ hủy mà không mở tab hay đọc hệ thống tệp từ xa.
2. Một node xuất một vùng tệp sẽ mở trực tiếp vùng đó. **Filesystem** mặc định là `/` trên máy chủ chạy daemon, trong phạm vi quyền hệ điều hành của nó. Nếu một node xuất nhiều vùng, hãy chọn một vùng; các vùng chỉ đọc được đánh dấu rõ. Tab giữ nguyên node, vùng và lịch sử thư mục của nó. Để đổi node hoặc vùng, hãy mở một tab khác. Nếu quyền truy cập vào một vùng bị thu hồi, tab sẽ báo lỗi đó và không tự chuyển sang vùng khác.
3. Mở thư mục bằng tên thư mục, phím Enter hoặc Right. Mọi danh sách không phải thư mục gốc đều có **..**; nhấn Enter trên mục này hoặc phím Left để quay về thư mục cha. Hàng thư mục cha vẫn hiển thị trong các thư mục rỗng hoặc đang lọc và không bao giờ là đối tượng để chọn hay thay đổi. Dùng thanh đường dẫn (breadcrumbs), Back/Forward, Parent hoặc trình chỉnh sửa đường dẫn để điều hướng. Mỗi khung hỗ trợ tối đa tám tab có thể điều hướng độc lập.
4. Chọn các mục bằng hộp kiểm hoặc phím Space; Shift+nhấp chuột để chọn một dải. Thanh công cụ điều hướng gọn nhẹ luôn hiển thị hướng sao chép là **A → B** hoặc **B → A**, kèm các nút biểu tượng có tên cho New folder, Upload và tiêu điểm khung. Thao tác sao chép cho xem lại chính xác nguồn và đích trước khi bắt đầu một tác vụ trên daemon.
5. Mở **Transfers** để xem giai đoạn, tiến độ tệp/byte, đường dẫn hiện tại, lỗi và các nút Pause/Resume/Cancel. Với thư mục được chọn, hộp thoại sao chép cũng cung cấp tùy chọn Archive và Pack & restore. Hàng đợi phân biệt rõ các bước tạo snapshot nguồn, mã hóa, truyền byte đã mã hóa, khôi phục và xuất bản; chỉ riêng số byte đã truyền chưa có nghĩa là đích đã sẵn sàng.

Trên cửa sổ hẹp, nút chuyển A/B chỉ hiển thị một khung tại một thời điểm mà không hủy bỏ khung còn lại. Trên cửa sổ rộng hơn, hãy kéo thanh phân cách hoặc đặt tiêu điểm vào đó rồi nhấn Left/Right để điều chỉnh độ rộng. Danh sách cuộn bên trong khung. Mỗi trang thư mục chứa tối đa 200 mục; **Load next 200 entries** sẽ mở rộng danh sách hiện tại. Việc lọc và sắp xếp áp dụng cho các mục đã tải; thư mục luôn được xếp trước. Các mục ẩn có thể bật từ menu của khung.

| Phím tắt, khi tiêu điểm ở trong một khung | Hành động |
| --- | --- |
| Tab / Shift+Tab | Chuyển đổi giữa các khung tệp, sau khi vào bằng bàn phím hoặc con trỏ |
| Escape | Chuyển qua lại giữa danh sách và công cụ khung; Tab trong công cụ đi theo các điều khiển thông thường |
| F6 / Shift+F6 | Rời khung để chuyển sang vùng Console tiếp theo/trước đó |
| Enter / Space | Mở / chọn mục đang có tiêu điểm |
| Left / Right | Thư mục cha / mở thư mục đang có tiêu điểm |
| Up / Down | Di chuyển tiêu điểm theo hàng |
| Alt+Left / Alt+Right / Alt+Up | Quay lại / tiến tới / thư mục cha |
| Ctrl/Command+L | Chỉnh sửa đường dẫn tương đối theo thư mục gốc |
| F2 / F4 / F5 | Đổi tên / chỉnh sửa / xem lại thao tác sao chép sang khung còn lại |
| Delete | Xem lại việc chuyển các mục đã chọn vào thùng rác |

Việc di chuyển vào bằng bàn phím từ thanh bên sẽ đặt tiêu điểm vào cùng vị trí danh sách như khi dùng con trỏ. Nhấp vào trường nhập liệu hoặc bộ chọn vẫn giữ nguyên hành vi nhập gốc; các hộp thoại và trình chỉnh sửa tự quản lý phím tắt riêng. Con trỏ hoạt động chỉ hiển thị trong khung sở hữu nó, độc lập với các tệp đã chọn. Giữ các phím điều hướng sẽ lặp lại việc di chuyển hàng.

Menu của khung cũng cung cấp New file, New folder, Upload, Download và Restore from trash. Liên kết tượng trưng (symlink) được hiển thị nhưng không được đi theo; hãy điều hướng đến đường dẫn đích thực tế. Tệp đặc biệt, socket và thiết bị không được mở như nội dung thông thường.

## Chỉnh sửa mà không làm mất thay đổi từ tiến trình ghi khác {#edit-without-losing-another-writers-change}

Trình chỉnh sửa được tải theo nhu cầu và hỗ trợ tệp UTF-8 tối đa 1 MiB, tám bộ đệm (buffer), tìm kiếm/thay thế, hoàn tác, số dòng và tô sáng cú pháp JSON/JavaScript/TypeScript. Ctrl/Command+S lưu bộ đệm có quyền ghi đã thay đổi. Các thay đổi về giao diện, xuống dòng, nhãn ngôn ngữ và chế độ chỉ đọc đều giữ nguyên thực thể CodeMirror, vị trí con trỏ và lịch sử hoàn tác. Trình chỉnh sửa tự động đặt tiêu điểm vào tài liệu đang mở, hiển thị dòng/cột cùng độ dài vùng chọn, và cung cấp nút Wrap cho các dòng dài. F6 xoay vòng giữa các tab, công cụ và tài liệu bên trong hộp thoại; Escape có thể thu nhỏ trình chỉnh sửa mà không hủy các bộ đệm. Bộ đệm vẫn được giữ trong bộ nhớ khi thu nhỏ trình chỉnh sửa hoặc khi bạn chuyển sang phần khác của Console; khi rời trang sẽ có cảnh báo về các bộ đệm chưa lưu. Chúng bị xóa khi đăng xuất và không được lưu vào bộ nhớ trình duyệt.

Việc lưu yêu cầu phiên bản được trả về từ lần đọc. Phiên bản cũ sẽ bị từ chối và giữ nguyên bộ đệm. **Save copy** tạo một tên tệp khác mà không ghi đè. **Reload** yêu cầu xác nhận trước khi thay thế bộ đệm hiện tại. Việc đóng một bộ đệm có thay đổi chưa lưu cũng yêu cầu xác nhận. Đổi tên một tệp hoặc thư mục cha của nó trong không gian làm việc sẽ cập nhật vị trí các bộ đệm đang mở mà không làm mất nội dung chưa lưu; phiên bản đã cũ vẫn giữ trạng thái cũ. UTF-8 BOM và kiểu kết thúc dòng đồng nhất LF/CRLF/CR được bảo toàn. Tệp có kiểu kết thúc dòng hỗn hợp chỉ được xem trước ở chế độ chỉ đọc. Dữ liệu nhị phân và các tệp lớn hơn sử dụng chức năng truyền/tải xuống thay thế.

Một tệp thông thường được chuẩn bị tạm thời (staged) sẽ được đồng bộ trước khi xuất bản nguyên tử. Các tệp văn bản hiện có giữ nguyên chủ sở hữu/nhóm và các bit quyền cơ bản. ACL, thuộc tính mở rộng, bố cục thưa (sparse layout) và liên kết cứng (hard-link) không được bảo toàn khi thay thế văn bản hoặc sao chép. Kiểm tra phiên bản giúp tuần tự hóa các thao tác ghi của Omnitron; chúng không phải cơ chế compare-and-swap ở cấp hệ điều hành đối với các tiến trình không liên quan. Tránh chỉnh sửa đồng thời một tệp qua một chương trình có đặc quyền khác.

## Cấu hình quyền truy cập theo từng node {#configure-access-per-node}

Việc xuất mặc định `/` không nâng quyền daemon lên root. Các thư mục và tệp không thể đọc sẽ trả về lỗi quyền truy cập. Hãy cấu hình độc lập từng node trong `~/.omnitron/config.json`, khởi động lại node theo quy trình triển khai có kiểm soát thông thường, rồi kiểm tra tại **Files → Node → Root**. Gộp trường `files` vào đối tượng JSON hiện có; giữ nguyên các thiết lập về vai trò, xác thực và truyền tải. Đây là cấu hình của daemon, không phải khối `daemon` trong `omnitron.config.ts` của dự án.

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
| Bỏ qua `files`, hoặc `files: { enabled: true }` | Quyền quản trị truy cập vào gốc hệ thống tệp `/` |
| `files.roots: [...]` | Thay thế mặc định bằng các vùng xuất tường minh, tối đa 32 gốc |
| `readOnly: true` trên một gốc | Từ chối chỉnh sửa, tải lên, đích sao chép, đổi tên, chuyển vào thùng rác và khôi phục |
| `files.roots: []` hoặc `files.enabled: false` | Không xuất thư mục nào |

ID gốc là các định danh API ổn định; nhãn chỉ dùng để hiển thị. Đường dẫn phải là đường dẫn tuyệt đối. Các đường dẫn yêu cầu tương đối theo gốc sẽ từ chối truy cập ngược (traversal), tên vùng tạm dành riêng, ký tự điều khiển và thành phần symlink. Các gốc được ghim vào đường dẫn chuẩn tắc và danh tính hệ thống tệp trong suốt vòng đời của daemon. Thay đổi một thư mục đã ghim đòi hỏi rà soát cấu hình và khởi động lại. Những kiểm tra này ràng buộc các client API; chúng không tạo thành hộp cát hệ điều hành chống lại một tiến trình cục bộ có đặc quyền cạnh tranh thay thế thư mục. Hãy dùng danh tính hệ điều hành hoặc cô lập mount cho các khối lượng công việc cục bộ không đáng tin cậy.

Tính an toàn cấu trúc được thực thi trên từng node, độc lập với Console. Gốc được xuất và các thư mục hệ thống trọng yếu cố định (bao gồm `/etc`, `/usr`, `/var`, `/System` và `/Users` trên macOS, cùng các bí danh cấu trúc/thư mục con của chúng) không thể bị đổi tên hoặc chuyển vào thùng rác. Thêm `protectedPaths` vào một gốc cho các mục riêng của ứng dụng bằng đường dẫn tương đối theo gốc. Một mục được bảo vệ và các thư mục tổ tiên của nó không thể bị di dời; các mục con thông thường vẫn có thể duyệt, chỉnh sửa và đổi tên theo quyền hiện có của gốc. Đây là bảo vệ về mặt cấu trúc, không phải khóa ghi toàn bộ hệ thống tệp hay hộp cát hệ điều hành. Các đường dẫn tùy chỉnh được bổ sung vào các lớp bảo vệ cố định.

Thao tác đổi tên thay đổi một tên trong cùng thư mục cha. Cả giao diện lẫn node đều từ chối tên rỗng/dành riêng, dấu gạch chéo, ký tự điều khiển và tên vượt quá 255 byte UTF-8. Biểu mẫu kiểm tra hợp lệ trước khi gửi; các yêu cầu API/CLI trực tiếp cũng chịu cùng các bước kiểm tra trên node. `protectedPaths` được trả về cùng các gốc chỉ là dữ liệu tham chiếu cho UI, không phải cơ chế phân quyền. Các node cũ hơn cần cập nhật backend để thực thi chính sách mới.

Các thao tác ghi tạm thời và thùng rác có thể khôi phục nằm trong thư mục riêng `.omnitron-files` bên trong thư mục cha của mục đó, trên hệ thống tệp đích. Thư mục này phải thuộc về người dùng chạy daemon và có mode 0700. Nó được ẩn khỏi danh sách và không thể truy cập qua API. Cách này cho phép xuất `/` mà không cần quyền ghi tại `/`, đồng thời tránh các vấn đề đổi tên nguyên tử xuyên hệ thống tệp.

## Giao thức truyền tải và khôi phục {#transfer-protocol-and-recovery}

`OmnitronFiles` là dịch vụ hướng tới người dùng được dùng chung bởi Console và CLI. Mọi phương thức công khai đều yêu cầu quyền `admin`; các lệnh gọi nhạy cảm sẽ xác thực lại phiên người dùng hiện tại độc lập với quyền ủy thác truyền tải đã lưu trong bộ nhớ đệm. Các thao tác đọc nội dung và ý định ghi dữ liệu đều được ghi nhận kiểm toán (audit). Việc lưu trữ ý định ghi bắt buộc sẽ từ chối an toàn (fail closed) nếu thất bại. Nội dung tệp và payload của các đoạn dữ liệu không được ghi vào chi tiết kiểm toán.

`OmnitronFileNode` là điểm cuối mesh đã xác thực. Nó yêu cầu danh tính `service_role` đã ký với chủ thể `mesh:` và chỉ chấp nhận union yêu cầu tệp v1 có kiểu định sẵn, không bao giờ chấp nhận tên RPC tùy ý hay lệnh shell. Peer ở tầng điều khiển phân vùng không gian tên cho danh tính tác nhân; các biên nhận tải lên và thùng rác thuộc quyền sở hữu của tác nhân đó. Master phân giải các ID node đã đăng ký thông qua `SlaveConnector` hiện có. Thông tin xác thực trình duyệt của người dùng không thể gọi điểm cuối nội bộ này. Tầng truyền tải TCP của fleet chuyển danh tính peer đã xác minh vào cùng ngữ cảnh thực thi được dùng bởi các lớp bảo vệ dịch vụ và kiểm toán; nếu thiếu danh tính, hệ thống sẽ từ chối an toàn.

Quá trình tiếp nhận tải lên sử dụng khóa idempotency do bên gọi tạo ra, được lưu trữ bền vững trước khi gửi yêu cầu bắt đầu từ xa để phản hồi bị mất không cấp phát thêm một phiên khác. Thao tác sao chép trước tiên tạo một manifest có giới hạn, sau đó truyền lần lượt từng khối dữ liệu đã xác minh. Node nhận đồng bộ hóa các byte xuống đĩa trước khi đẩy mốc xác nhận bền vững lên tiếp theo. Các khung dữ liệu trùng lặp chỉ được chấp nhận khi nội dung đã xác nhận trước đó khớp nhau. SHA-256 bảo vệ từng khối; thao tác commit ghi nhận mã băm hoàn chỉnh ở đích. Việc xuất bản tệp thông thường sử dụng liên kết không ghi đè từ vùng staging riêng tư, do đó các tệp chưa hoàn chỉnh sẽ không hiển thị dưới tên cuối cùng. Phản hồi commit bị mất được đối soát lại dựa trên inode đích và biên nhận đã ghi nhận, chứ không lặp lại một cách mù quáng như một bản sao mới.

Tầng truyền tải hiện tại sử dụng các khung base64 256 KiB qua Netron RPC hiện có. Cơ chế này cung cấp bộ nhớ có giới hạn và kiểm soát áp lực ngược (backpressure) rõ ràng với chi phí mã hóa khoảng một phần ba. Các byte truyền liên node hiện đi qua daemon điều phối, không đi qua trình duyệt. Luồng nhị phân trực tiếp giữa các peer và các làn truyền tải thích ứng song song là những tối ưu hóa giao thức trong tương lai, không phải cam kết hiện tại.

Trình điều phối lưu trữ bền vững các manifest và tiến trình trong kho trạng thái daemon hiện có. Các tác vụ bị khởi động lại sẽ chuyển sang trạng thái **interrupted** (bị gián đoạn) và yêu cầu thao tác Resume (Tiếp tục) tường minh. Các tác vụ mới lưu trữ lại yêu cầu ban đầu của chúng, nhờ đó thao tác Resume tường minh có thể thử lại quá trình lập kế hoạch bị gián đoạn. Các tác vụ cũ không có yêu cầu đó buộc phải tạo một bản sao mới. Một kế hoạch lưu trữ đã lưu luôn tái sử dụng ảnh chụp nhanh bất biến đã được tiếp nhận trước đó, thay vì âm thầm chụp lại các tệp nguồn đã thay đổi. Tạm dừng (Pause) có hiệu lực tại điểm kiểm tra tiếp theo; khối đang truyền dở có thể hoàn tất. Quyền hạn hiện tại được kiểm tra lại trong quá trình lập kế hoạch và giữa các khối truyền tải. Hủy bỏ (Cancel) sẽ xóa vùng staging chưa hoàn tất khi kết quả đã được xác định; nó không bao giờ hoàn tác các tệp đã xuất bản. Một commit không rõ trạng thái phải được đối soát trước khi hủy.

Trong chế độ **Files** thông thường, các tệp đích đang tồn tại không bao giờ bị ghi đè và các thư mục đang tồn tại có thể nhận thêm các mục được sao chép. Sao chép là thao tác trên từng tệp, không phải ảnh chụp nhanh cây thư mục có tính giao dịch: những thay đổi ở nguồn sẽ làm thất bại bước kiểm tra phiên bản của tệp đó, còn các tệp đã hoàn tất trước đó vẫn được giữ nguyên. Một thư mục nguồn thay đổi sau khi tạo manifest không biến manifest thành một bản sao phản chiếu trực tiếp (live mirror).

| Giới hạn | Giá trị hiện tại |
| --- | --- |
| Trình soạn thảo văn bản | 1 MiB UTF-8, 8 bộ đệm trình duyệt |
| Thư mục | 10.000 mục; 200 mục mỗi trang |
| Manifest sao chép | 200 nguồn được chọn, 10.000 mục, 32 thành phần đường dẫn |
| Kích thước tệp / tải trọng sao chép | 100 GiB |
| Tác vụ điều phối đồng thời | 4 |
| Chuẩn bị / khôi phục tệp lưu trữ trên mỗi node | 2 / 2 |
| Yêu cầu node đồng thời / thao tác ghi chưa hoàn tất | 32 / 32 |
| Tác vụ được lưu giữ | 100; các tác vụ đã hoàn tất/đã hủy có xác nhận dọn dẹp sẽ nhường chỗ |
| Biên nhận tải lên/thùng rác trên node | 1.000 mỗi loại; thao tác ghi chưa hoàn tất và thùng rác chưa khôi phục không bao giờ tự động hết hạn |
| Tải xuống di động qua trình duyệt | 32 MiB; sử dụng CLI cho tệp lớn hơn |

Trình điều phối chỉ xác nhận các biên nhận cuối cùng sau khi lưu trữ bền vững con trỏ tiếp theo của nó; việc này giải phóng dung lượng biên nhận mà không xóa các tệp đã xuất bản. Các lượt tải lên từ trình duyệt và CLI xác nhận sau khi nhận được commit thành công. Các biên nhận đã hoàn tất/bị hủy bỏ nhưng chưa xác nhận có thể được thu hồi sau 30 ngày khi nhật ký đầy. Các biên nhận thùng rác đã khôi phục có thể được thu hồi khi đầy. Nếu chạm giới hạn mà không có bản ghi nào thu hồi được, thao tác sẽ báo lỗi tường minh; tệp không bao giờ bị xóa ngầm. Thao tác khôi phục sẽ đối soát một lượt di chuyển đã thành công trước khi xác nhận nhật ký bị lỗi bằng cách sử dụng danh tính hệ thống tệp gốc; một đích đến không liên quan vẫn bị coi là xung đột. Thùng rác tiêu tốn dung lượng đĩa cho đến khi được khôi phục hoặc được quản trị viên xử lý bên ngoài không gian làm việc. Tính năng xóa vĩnh viễn và hạn mức đĩa có thể cấu hình hiện chưa được triển khai. Không sử dụng không gian làm việc này làm hệ thống sao lưu.

Tiến trình tải lên/tải xuống trên trình duyệt thuộc về trang đó; việc rời khỏi hoặc đóng trang có thể làm gián đoạn các thao tác này. Các lượt truyền tải giữa node với node do daemon sở hữu. Sau khi một lượt tải lên qua trình duyệt bị mất phản hồi xuất bản, hãy kiểm tra biên nhận hiển thị trước khi thử lại. Đừng cho rằng lỗi mạng đồng nghĩa với việc không có tệp nào được xuất bản.

## Sao chép thư mục thông qua tệp lưu trữ {#copy-a-directory-through-an-archive}

Chọn đúng một thư mục, chọn đích đến ở bảng điều khiển bên kia và mở Copy.
Chế độ đầu ra được chỉ định rõ ràng:

| Chế độ | Kết quả |
| --- | --- |
| **Files** | Sao chép đệ quy thông thường; mỗi tệp được xuất bản riêng lẻ |
| **Archive** | Tạo một tệp lưu trữ mới tại đích đến, không giải nén |
| **Pack & restore** | Một tệp lưu trữ nguồn được truyền và xác minh, sau đó khôi phục vào một thư mục đích mới |

Bộ chọn định dạng xuất hiện sau khi thăm dò khả năng trên các node đã chọn. Các bộ điều hợp được hỗ trợ bao gồm TAR, gzip/bzip2/xz/Zstandard TAR, ZIP và 7-Zip khi các codec cần thiết vượt qua bước thăm dò. Tính khả dụng của việc tạo tệp lưu trữ được kiểm tra trên nguồn; việc khôi phục cũng yêu cầu bộ giải mã ở đích. Bước thăm dò đích hiện tại đòi hỏi một cặp mã hóa/giải mã cục bộ hoạt động bình thường; các cài đặt chỉ có bộ giải mã sẽ không được công bố. 7-Zip hiện chỉ tạo tệp lưu trữ. Các định dạng không bao giờ được suy đoán từ phần mở rộng tệp hay hiển thị là khả dụng chỉ vì có tệp thực thi tồn tại. Tên tệp lưu trữ được chọn phải kết thúc bằng phần mở rộng của định dạng đó; thư mục được khôi phục sử dụng một tên thuần hợp lệ. Thông tin khả năng hiển thị thời điểm quan sát và có thể thử lại sau khi một node không khả dụng; chế độ sao chép thông thường vẫn khả dụng.

Nguồn tạo một ảnh chụp nhanh riêng tư với manifest có giới hạn, xác minh từng tệp và kiểm tra lại cây thư mục trước khi mã hóa. Chỉ các tệp thông thường và thư mục mới được chấp nhận: không chấp nhận symlink, thiết bị, thư mục gốc đã xuất hoặc các cây cấu trúc được bảo vệ. Các giới hạn là 10.000 mục, 32 thành phần đường dẫn và 100 GiB cho cả dung lượng nguồn và byte sau mã hóa. Vùng lưu trữ ảnh chụp nhanh nguồn và dữ liệu đã mã hóa tiêu tốn dung lượng đĩa cho đến khi hoàn tất hoặc bị hủy. Tạm dừng sẽ dừng công việc của trình điều phối tại các điểm kiểm tra; các tác vụ tạo ảnh chụp nhanh/khôi phục đã được tiếp nhận trên một node có thể hoàn tất. Các tác vụ lưu trữ gốc đang hoạt động cũng chặn quá trình bàn giao backend; khi tắt máy, hệ thống sẽ hủy và chờ chúng rút hết trước khi giải phóng nhật ký. Hủy bỏ sẽ yêu cầu dọn dẹp và bảo lưu quá trình xuất bản chưa được giải quyết để phục vụ khôi phục tường minh.

Các tệp lưu trữ sử dụng biên nhận xuất bản tệp nguyên tử thông thường. Các thư mục được khôi phục sử dụng cơ chế đặt chỗ đích độc quyền và danh tính hệ thống tệp đã ghi nhận: các mục hiện có không bao giờ bị thay thế, và thư mục có thể trở nên hiển thị trong khi nội dung đã xác minh của nó đang được xuất bản. Đây **không** phải là thao tác đổi tên cây thư mục nguyên tử. Hàng đợi đánh dấu quá trình xuất bản chưa hoàn chỉnh; thao tác Resume sẽ đối soát cùng một biên nhận đó thay vì bắt đầu một bản sao khác. Các bên tiêu thụ phải chờ trạng thái **completed** trước khi sử dụng thư mục đó. Các công cụ lưu trữ chỉ xuất ra các byte; chúng không tự chọn đường dẫn hệ thống tệp hay giải nén các mục lưu trữ vào thư mục công khai. Manifest đã tiếp nhận quyết định đường dẫn, độ dài và mã băm. Các tệp được khôi phục giữ lại các bit quyền cơ bản từ manifest. Quá trình mã hóa lưu trữ di động bảo toàn các bit thực thi/nhóm/mọi người trong khi vẫn đảm bảo quyền đọc của chủ sở hữu đối với tệp và quyền đọc/ghi/tìm kiếm của chủ sở hữu đối với thư mục; quyền sở hữu, ACL và các thuộc tính mở rộng không được truyền tải.

Nếu quá trình sao chép hoặc hủy bỏ đã hoàn tất nhưng không thể xác nhận việc xóa ảnh chụp nhanh nguồn hoặc dọn dẹp biên nhận đích, kết quả vẫn ở trạng thái hoàn tất/đã hủy kèm theo **cleanup pending** (đang chờ dọn dẹp). **Retry cleanup** (trên CLI là `files resume`) chỉ thử lại thao tác dọn dẹp đó. Nó không lặp lại quá trình truyền tải hay ghi đè đích đến. Những tác vụ như vậy được giữ lại cho đến khi việc dọn dẹp được xác nhận.

## CLI {#cli}

`omnitron files` sử dụng cùng một dịch vụ. Mọi lệnh đều hỗ trợ chế độ `--json` toàn cục. CLI cục bộ có danh tính socket cục bộ đáng tin cậy; nó không kế thừa tài khoản trình duyệt, vì vậy quyền sở hữu truyền tải/thùng rác của nó tách biệt.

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

`files list --after <name> --revision <version>` yêu cầu trang thư mục tiếp theo. `files save <path> --from <local-file> --version <version>` thực hiện lưu có kiểm tra phiên bản; `--version new` tạo mới mà không thay thế. Một lệnh `omnitron --json files save` thành công sẽ trả về siêu dữ liệu tệp cùng phiên bản mới của nó. Hãy dùng phiên bản đó cho lần chỉnh sửa có kiểm tra tiếp theo. `files rename <path> --to <root-relative-path> --version <version>` và `files trash <path> --version <version>` yêu cầu phiên bản đã quan sát một cách tường minh; đích đổi tên phải giữ nguyên thư mục cha. Sử dụng `files trash-list --root <id>` và `files restore <trash-id> --node <id>` để khôi phục. `files mkdir <path> --root <id>` tạo một thư mục.

`files upload <path> --from <local-file> --root <id>` truyền luồng các đoạn dữ liệu đã xác minh. `files download <path> --to <new-local-file> --root <id>` chuẩn bị cục bộ và từ chối ghi đè. Sau một lượt tải lên không rõ trạng thái, các lệnh `files upload-status <id>`, `files upload-finish <id>` và `files upload-abort <id>` dùng để kiểm tra/đối soát biên nhận trên `--node` đã chọn. Lệnh finish không thể xuất bản dữ liệu chưa hoàn chỉnh; lệnh abort không thể hủy bỏ một biên nhận đang trong quá trình commit chưa được giải quyết.

## Các API client định kiểu {#typed-api-clients}

Dịch vụ đã xác thực tương tự cũng khả dụng thông qua `IOmnitronFilesService` từ `@omnitron-dev/omnitron/dto/services`. Lấy proxy `OmnitronFiles` thông qua kết nối Netron đã xác thực hiện có của bạn; các lệnh gọi từ người dùng yêu cầu cùng phiên quản trị trực tiếp như Console. Không gọi trực tiếp điểm cuối mesh nội bộ.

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

Tác vụ trả về là một kết quả tiếp nhận, không phải biên nhận hoàn tất. Hãy đọc `transfers` và sử dụng `controlTransfer` để tạm dừng, tiếp tục hoặc hủy bỏ. Chờ trạng thái **completed** và kiểm tra riêng `cleanupPending`; `bytes === totalBytes` không xác nhận quá trình khôi phục hay xuất bản đã xong. Khả năng của node có thể thay đổi sau thời điểm quan sát, vì vậy quá trình tiếp nhận và thực thi sẽ xác thực lại định dạng đã chọn.

| Hợp đồng | Ý nghĩa |
| --- | --- |
| `FileLocation` | Node đã đăng ký, thư mục gốc đã xuất và đường dẫn tương đối theo gốc |
| `FileRoot`, `FileEntry` | Chính sách thư mục gốc và siêu dữ liệu/phiên bản đã quan sát; siêu dữ liệu không cấp quyền hạn |
| `FileDocument` | Nội dung UTF-8 có giới hạn, BOM và phiên bản dùng cho các lượt lưu có kiểm tra |
| `FileArchiveCapabilities` | Các định dạng đã quan sát trên node, chế độ đầu ra được hỗ trợ và các giới hạn |
| `FileTransfer` | Giai đoạn bền vững, tiến trình, bằng chứng xuất bản, lỗi và trạng thái dọn dẹp |

`FILE_ARCHIVE_FORMATS` liệt kê các định dạng của giao thức; nó không khẳng định chúng đã được cài đặt trên một node. `fileNameError` và `fileStructureError` hỗ trợ xác thực giao diện người dùng mang tính khuyến nghị; node sẽ tự thực thi độc lập các bước kiểm tra tên, cấu trúc và quyền hạn.

## Tài liệu tham khảo thiết kế và điểm mở rộng {#design-references-and-extension-points}

Mô hình tương tác đối chiếu các trình quản lý tệp tiêu biểu trên môi trường desktop, terminal và trình duyệt; đây không phải danh sách liệt kê toàn bộ mọi trình quản lý tệp.

| Tài liệu tham khảo | Nguyên tắc áp dụng |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) và [hàng đợi truyền tải](https://winscp.net/eng/docs/ui_queue) | Các khung (pane) độc lập, nguồn/đích rõ ràng, tiến trình chạy nền |
| [Total Commander](https://www.ghisler.com/featurel.htm) | Thao tác hai khung và làm việc trực tiếp giữa hai máy chủ |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Điều hướng bằng bàn phím hiệu quả và chỉnh sửa tích hợp |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Các tab, điều hướng nhanh và hiển thị chi tiết tăng dần |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Nguồn/đích rõ ràng và các khung xem độc lập |
| [File Browser](https://github.com/filebrowser/filebrowser) và [Filestash](https://www.filestash.app/sftp-client.html) | Không gian làm việc trên trình duyệt kết hợp điều hướng, truyền tải và chỉnh sửa |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Hiển thị rõ danh tính máy từ xa trong lúc chỉnh sửa |

Prism cung cấp các tab với nút đóng riêng lẻ, khung nhìn bảng, hộp thoại xác nhận, theme và bố cục ứng dụng. MUI cung cấp bảng, menu, breadcrumb, hộp thoại responsive và các thành phần điều khiển hỗ trợ trợ năng. CodeMirror cung cấp engine chỉnh sửa mã nguồn được tải lười (lazy-loaded) thay vì phải thêm một trình soạn thảo văn bản đa định dạng thứ hai. Không có package dùng chung nào của Titan/Prism phải build lại để bổ sung không gian làm việc này.

Các hạng mục phát triển trong tương lai được tách biệt có chủ đích khỏi hợp đồng v1: truyền tệp nhị phân trực tiếp có xác thực, đối soát tải lên từ trình duyệt bền vững, so sánh/đồng bộ thư mục, tìm kiếm đệ quy có lập chỉ mục, cấu hình thời gian lưu giữ/hạn mức thùng rác, các bộ giải mã xem trước phong phú hơn và tùy chọn cấp quyền ủy nhiệm theo từng thư mục gốc cho agent. Quyền truy cập của agent phải là sự thu hẹp có chủ đích từ thẩm quyền của con người, chứ không phải một token quản trị trao cho SDK của nhà cung cấp. Xem [kiến trúc agent](./agents.md) và [quyền truy cập](./access.md).

Các tác vụ tạo bản chụp lưu trữ (archive snapshot) và khôi phục đang hoạt động sẽ chặn quá trình chuyển giao backend cho đến khi hoàn tất. Khi tắt daemon, các tiến trình con của chúng sẽ bị hủy và rút cạn trước khi đóng kho lưu trữ tạm (staging store) riêng tư.
