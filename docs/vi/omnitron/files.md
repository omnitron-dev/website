---
id: "vi/omnitron/files"
slug: "/vi/docs/omnitron/files"
title: "Không gian làm việc tệp"
description: "Điều hướng, chỉnh sửa và truyền tệp giữa các nút Omnitron thông qua cùng một giao ước Console và CLI được kiểm toán."
locale: "vi"
canonicalId: "omnitron/files"
canonicalSha256: "6c07a0cf0c1b5f45"
---

# Không gian làm việc tệp {#file-workspace}

Mở **Files** trong Console. Cả hai khung **A** và **B** đều mở tại daemon cục bộ. Mỗi khung có thể chứa các thẻ cho vị trí cục bộ và vị trí từ xa. Việc mở Files không liên hệ tới hệ thống tệp từ xa. Một nút phải chạy daemon Omnitron tương thích. Sau khi nâng cấp nút hoặc thay đổi chính sách, hãy dùng nút **Refresh** của khung để tải lại các gốc khả dụng và danh sách thư mục của nút đó. Lỗi kết nối và lỗi quyền vẫn hiển thị cho đến khi thử lại thành công; một nút không khả dụng sẽ không bị coi là hệ thống tệp trống. Các thao tác tệp sử dụng mạng lưới Netron đã được xác thực; không cần máy chủ SFTP hay thông tin xác thực SSH lưu trên trình duyệt.

**Cục bộ có nghĩa là máy chủ chạy daemon.** Tải lên (Upload) và Tải xuống (Download) đề cập đến máy tính đang chạy trình duyệt của bạn. Việc chọn một dự án không giới hạn thẩm quyền đối với hệ thống tệp: đây là không gian làm việc dành cho quản trị viên.

## Bắt đầu với một vị trí {#start-with-a-location}

1. Để làm việc cục bộ, hãy điều hướng ngay trong một trong hai khung. Để mở vị trí khác, nhấn **+** trong khung đó và chọn một nút. Để so sánh hai thư mục trên cùng một nút, hãy chọn lại nút đó. Phím Escape hủy thao tác mà không mở thẻ hoặc đọc hệ thống tệp từ xa.
2. Một nút chỉ xuất ra một vùng tệp sẽ mở trực tiếp vùng đó. **Filesystem** mặc định là `/` trên máy chủ chạy daemon, trong phạm vi quyền của hệ điều hành. Nếu một nút xuất nhiều vùng, hãy chọn một vùng; các vùng chỉ đọc được đánh dấu. Thẻ giữ nguyên nút, vùng và lịch sử thư mục của nó. Để đổi nút hoặc vùng, hãy mở một thẻ khác. Nếu quyền truy cập vào một vùng bị thu hồi, thẻ sẽ báo điều đó và không chuyển sang vùng khác.
3. Mở thư mục bằng tên của nó, phím Enter hoặc mũi tên Phải. Mọi danh sách không phải thư mục gốc đều có mục **..**; nhấn Enter trên mục này hoặc phím mũi tên Trái để quay lại thư mục cha. Hàng thư mục cha vẫn khả dụng trong các thư mục trống hoặc đã lọc và không bao giờ là đối tượng được chọn hay thay đổi. Dùng chuỗi điều hướng đường dẫn (breadcrumbs), Back/Forward, Parent hoặc trình chỉnh sửa đường dẫn để điều hướng. Mỗi khung hỗ trợ tám thẻ có thể điều hướng độc lập.
4. Chọn các mục bằng hộp kiểm hoặc phím Space; Shift+click chọn một dải mục. Thanh công cụ điều hướng gọn nhẹ luôn hiển thị hướng sao chép là **A → B** hoặc **B → A**, cùng các nút biểu tượng có tên cho New folder, Upload và chuyển tiêu điểm khung. Thao tác sao chép cho xem trước chính xác nguồn và đích trước khi khởi chạy tác vụ daemon.
5. Mở **Transfers** để xem giai đoạn, tiến độ theo tệp/byte, đường dẫn hiện tại, các lỗi và Pause/Resume/Cancel. Đối với thư mục được chọn, hộp thoại sao chép cũng cung cấp Archive và Pack & restore. Hàng đợi phân biệt rõ các bước: ảnh chụp nhanh nguồn, mã hóa, truyền byte đã mã hóa, khôi phục và công bố; chỉ riêng số byte đã truyền không đồng nghĩa với việc đích đã sẵn sàng.

Trên các cửa sổ hẹp, nút chuyển A/B hiển thị mỗi lần một khung mà không hủy bỏ khung còn lại. Trên cửa sổ rộng hơn, kéo thanh phân cách, hoặc đặt tiêu điểm vào đó rồi nhấn Trái/Phải để điều chỉnh độ rộng. Danh sách cuộn bên trong khung. Mỗi trang thư mục chứa tối đa 200 mục; **Load next 200 entries** mở rộng danh sách hiện tại. Việc lọc và sắp xếp áp dụng cho các mục đã tải; thư mục được sắp xếp trước. Các mục ẩn có trong trình đơn của khung.

| Phím tắt, khi tiêu điểm nằm trong một khung | Hành động |
| --- | --- |
| Tab / Shift+Tab | Chuyển giữa các khung tệp, sau khi đi vào bằng bàn phím hoặc con trỏ |
| Escape | Chuyển đổi giữa danh sách và công cụ của khung; Tab trong phần công cụ tuân theo các điều khiển thông thường |
| F6 / Shift+F6 | Rời khỏi khung để chuyển tới vùng Console tiếp theo/trước đó |
| Enter / Space | Mở / chọn mục đang được đặt tiêu điểm |
| Left / Right | Thư mục cha / mở thư mục đang được đặt tiêu điểm |
| Up / Down | Di chuyển tiêu điểm hàng |
| Alt+Left / Alt+Right / Alt+Up | Quay lại / tiến tới / thư mục cha |
| Ctrl/Command+L | Chỉnh sửa đường dẫn tương đối theo gốc |
| F2 / F4 / F5 | Đổi tên / chỉnh sửa / xem trước sao chép sang khung bên kia |
| Delete | Xem trước việc chuyển các mục đã chọn vào thùng rác |

Việc đi vào bằng bàn phím từ thanh bên sẽ đặt tiêu điểm tại cùng mục tiêu danh sách như khi đi vào bằng con trỏ. Nhấp vào trường nhập liệu hoặc bộ chọn vẫn giữ hành vi nhập liệu gốc; các hộp thoại và trình chỉnh sửa tự quản lý phím bấm của chúng. Con trỏ hoạt động chỉ hiển thị trong khung sở hữu nó, độc lập với các tệp đã chọn. Giữ phím điều hướng sẽ lặp lại thao tác di chuyển hàng.

Trình đơn của khung cũng cung cấp New file, New folder, Upload, Download và Restore from trash. Liên kết tượng trưng (symlink) được hiển thị nhưng không được đi theo; hãy điều hướng đến đường dẫn đích thực tế. Tệp đặc biệt, socket và thiết bị không được mở như nội dung thông thường.

## Chỉnh sửa mà không làm mất thay đổi của người ghi khác {#edit-without-losing-another-writers-change}

Trình chỉnh sửa tải theo yêu cầu và hỗ trợ tệp UTF-8 tối đa 1 MiB, tám bộ đệm, tìm kiếm/thay thế, hoàn tác, số dòng và tô sáng cú pháp JSON/JavaScript/TypeScript. Ctrl/Command+S lưu bộ đệm có thể ghi đã thay đổi. Các thay đổi về giao diện, ngắt dòng, nhãn ngôn ngữ và chế độ chỉ đọc đều giữ nguyên thực thể CodeMirror, vị trí con trỏ và lịch sử hoàn tác. Trình chỉnh sửa đặt tiêu điểm vào tài liệu đang hoạt động, hiển thị dòng/cột và độ dài vùng chọn, đồng thời cung cấp nút điều khiển Wrap cho các dòng dài. F6 chuyển vòng qua các thẻ, công cụ và tài liệu bên trong hộp thoại; Escape có thể thu nhỏ trình chỉnh sửa mà không loại bỏ các bộ đệm. Bộ đệm vẫn được giữ trong bộ nhớ khi trình chỉnh sửa bị thu nhỏ hoặc khi bạn chuyển sang mục khác của Console; khi rời trang, trình duyệt sẽ cảnh báo về các bộ đệm chưa lưu. Chúng sẽ bị xóa khi đăng xuất và không được lưu trong bộ nhớ trình duyệt.

Việc lưu yêu cầu phiên bản được trả về từ thao tác đọc. Phiên bản cũ sẽ bị từ chối, giữ nguyên bộ đệm. **Save copy** tạo một tên tệp khác mà không ghi đè. **Reload** yêu cầu xác nhận trước khi thay thế bộ đệm hiện tại. Đóng một bộ đệm có thay đổi chưa lưu cũng yêu cầu xác nhận. Đổi tên tệp hoặc thư mục cha của nó trong không gian làm việc sẽ cập nhật vị trí bộ đệm đang mở mà không làm mất văn bản chưa lưu; một phiên bản vốn đã cũ vẫn tiếp tục ở trạng thái cũ. UTF-8 BOM và kiểu kết thúc dòng đồng nhất LF/CRLF/CR được giữ nguyên. Các tệp có kết thúc dòng hỗn hợp chỉ được xem trước ở chế độ chỉ đọc. Dữ liệu nhị phân và các tệp lớn hơn sử dụng chức năng truyền/tải xuống thay thế.

Một tệp thông thường được dàn dựng tạm thời sẽ được đồng bộ hóa trước khi công bố nguyên tử. Các tệp văn bản hiện có giữ nguyên chủ sở hữu/nhóm và các bit quyền cơ bản. ACL, thuộc tính mở rộng, bố cục thưa (sparse layout) và quan hệ liên kết cứng (hard-link) không được bảo toàn khi thay thế văn bản hoặc sao chép. Kiểm tra phiên bản giúp tuần tự hóa các thao tác ghi của Omnitron; chúng không phải là cơ chế compare-and-swap ở cấp hệ điều hành đối với các tiến trình không liên quan. Tránh chỉnh sửa đồng thời một tệp thông qua chương trình đặc quyền khác.

## Cấu hình quyền truy cập theo từng nút {#configure-access-per-node}

Xuất mặc định `/` không nâng quyền daemon lên root. Các thư mục và tệp không thể đọc sẽ trả về lỗi quyền. Cấu hình độc lập từng nút trong `~/.omnitron/config.json`, khởi động lại nút theo quy trình triển khai có kiểm soát thông thường của bạn, và kiểm tra tại **Files → Node → Root**. Hợp nhất trường `files` vào đối tượng JSON hiện có; giữ nguyên các thiết lập về vai trò, xác thực và truyền tải của nó. Đây là cấu hình của daemon, không phải khối `daemon` trong tệp `omnitron.config.ts` của dự án.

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
| Bỏ qua `files`, hoặc `files: { enabled: true }` | Quyền truy cập quản trị viên tới gốc hệ thống tệp `/` |
| `files.roots: [...]` | Thay thế mặc định bằng các điểm xuất tường minh, tối đa 32 gốc |
| `readOnly: true` trên một gốc | Từ chối chỉnh sửa, tải lên, làm đích sao chép, đổi tên, chuyển vào thùng rác và khôi phục |
| `files.roots: []` hoặc `files.enabled: false` | Không xuất thư mục nào |

ID gốc là các định danh API ổn định; nhãn chỉ dùng cho mục đích hiển thị. Đường dẫn phải là đường dẫn tuyệt đối. Các đường dẫn yêu cầu tương đối theo gốc sẽ từ chối duyệt ngược thư mục (traversal), tên dàn dựng dành riêng, ký tự điều khiển và thành phần symlink. Các gốc được ghim vào đường dẫn chuẩn và danh tính hệ thống tệp của chúng trong suốt vòng đời daemon. Thay đổi một thư mục đã ghim đòi hỏi rà soát cấu hình và khởi động lại. Những kiểm tra này ràng buộc các client API; chúng không tạo thành sandbox của hệ điều hành chống lại một tiến trình cục bộ có đặc quyền chạy đua thay thế thư mục. Hãy dùng danh tính hệ điều hành hoặc cô lập điểm gắn kết cho các khối lượng công việc cục bộ không đáng tin cậy.

Tính an toàn cấu trúc được thực thi trên từng nút, độc lập với Console. Gốc được xuất và các thư mục máy chủ trọng yếu cố định (bao gồm `/etc`, `/usr`, `/var`, `/System` và `/Users` trên macOS, cùng các bí danh cấu trúc/thư mục con của chúng) không thể bị đổi tên hoặc chuyển vào thùng rác. Thêm `protectedPaths` vào một gốc cho các mục riêng của ứng dụng, sử dụng đường dẫn tương đối theo gốc. Một mục được bảo vệ và các thư mục tổ tiên của nó không thể bị di dời; các mục con thông thường vẫn có thể duyệt, chỉnh sửa và đổi tên theo quyền hiện có của gốc. Đây là cơ chế bảo vệ cấu trúc, không phải khóa ghi toàn bộ hệ thống tệp hay sandbox hệ điều hành. Các đường dẫn tùy chỉnh được bổ sung thêm vào các lớp bảo vệ cố định.

Thao tác đổi tên thay đổi một tên trong cùng thư mục cha. Cả giao diện người dùng và nút đều từ chối tên rỗng/tên dành riêng, dấu gạch chéo, ký tự điều khiển và tên vượt quá 255 byte UTF-8. Biểu mẫu xác thực trước khi gửi; các yêu cầu API/CLI trực tiếp nhận cùng các kiểm tra từ nút. `protectedPaths` trả về cùng danh sách gốc chỉ là thông tin tư vấn cho giao diện người dùng, không phải cơ chế phân quyền. Các nút cũ hơn cần cập nhật backend để thực thi chính sách mới.

Các bản ghi tạm thời và thùng rác có thể khôi phục nằm trong thư mục riêng `.omnitron-files` bên trong thư mục cha của mục đó, trên hệ thống tệp đích. Thư mục này phải thuộc về người dùng daemon và có chế độ quyền 0700. Nó bị ẩn khỏi danh sách hiển thị và không thể truy cập trực tiếp qua API. Điều này cho phép xuất `/` mà không cần quyền ghi tại `/`, đồng thời tránh các vấn đề đổi tên nguyên tử xuyên hệ thống tệp.

## Giao thức truyền tải và khôi phục {#transfer-protocol-and-recovery}

`OmnitronFiles` là service hướng người dùng được dùng chung bởi Console và CLI. Mọi phương thức công khai đều yêu cầu quyền `admin`; các lời gọi nhạy cảm sẽ xác thực lại phiên người dùng hiện tại độc lập với quyền ủy quyền truyền tải đã lưu trong bộ nhớ đệm. Các thao tác đọc nội dung và ý định ghi đều được ghi nhật ký kiểm toán. Việc lưu trữ bền vững ý định bắt buộc sẽ áp dụng cơ chế fail-closed (từ chối nếu thất bại). Nội dung tệp và payload của từng chunk không được ghi vào chi tiết kiểm toán.

`OmnitronFileNode` là endpoint mesh đã được xác thực. Nó yêu cầu một danh tính `service_role` đã ký với subject dạng `mesh:` và chỉ chấp nhận union yêu cầu tệp v1 định kiểu rõ ràng, không bao giờ chấp nhận tên RPC tùy ý hay lệnh shell. Peer thuộc control-plane sẽ phân tách không gian tên cho danh tính tác nhân (actor); biên nhận tải lên và thùng rác thuộc quyền sở hữu của tác nhân đó. Master phân giải các ID node đã đăng ký thông qua `SlaveConnector` hiện có. Thông tin xác thực trình duyệt của người dùng không thể gọi endpoint nội bộ này. Tầng truyền tải TCP của fleet mang danh tính peer đã xác minh vào cùng ngữ cảnh lời gọi mà các bộ bảo vệ service và hệ thống kiểm toán sử dụng; nếu thiếu danh tính, hệ thống sẽ áp dụng cơ chế fail-closed.

Quy trình tiếp nhận tải lên có một khóa bất biến (idempotency key) do bên gọi tạo ra, được lưu bền vững trước khi gửi yêu cầu bắt đầu từ xa để việc mất phản hồi không tạo thêm phiên mới. Một tác vụ sao chép trước tiên tạo một manifest giới hạn phạm vi, sau đó truyền từng khối đã xác minh một. Node nhận sẽ đồng bộ dữ liệu byte xuống đĩa trước khi tiến hành xác nhận bền vững tiếp theo. Các khung (frame) trùng lặp chỉ được chấp nhận khi nội dung của chúng khớp với phần đã được xác nhận trước đó. SHA-256 bảo vệ từng khối; bước commit ghi lại giá trị băm đầy đủ tại đích. Việc công bố tệp thông thường sử dụng liên kết không ghi đè từ vùng staging riêng tư, nhờ đó các tệp chưa hoàn chỉnh sẽ không hiển thị dưới tên cuối cùng. Phản hồi commit bị mất sẽ được đối soát với inode đích và biên nhận đã ghi lại, chứ không lặp lại một cách mù quáng như một bản sao chép mới.

Các tác vụ truyền tệp thông thường sử dụng các khung base64 tuần tự kích thước 256 KiB qua Netron RPC hiện có (`capacity = 1`), mang lại mức sử dụng bộ nhớ có giới hạn và cơ chế điều tiết áp lực ngược (backpressure) tường minh với chi phí phụ trội mã hóa khoảng một phần ba. Các tác vụ truyền tệp lưu trữ bất biến cục bộ đã được tiếp nhận sẽ thương lượng khung base64 lên tới 2 MiB (được pipeline tối đa `min(6, floor(4 MiB / limit))` RPC đang xử lý song song với việc chốt bền vững theo thứ tự) và cơ chế tái sử dụng thành phần TAR phía bên nhận chỉ dựa trên mã băm lên tới 8 MiB (`reuseArchiveChunk`). Dữ liệu byte giữa các node hiện tại đi qua daemon điều phối, không đi qua trình duyệt. Luồng nhị phân trực tiếp giữa các peer vẫn là hướng tối ưu hóa giao thức trong tương lai, chưa phải cam kết ở hiện tại.

Bộ điều phối lưu trữ bền vững các manifest và tiến trình trong kho trạng thái daemon hiện có. Các tác vụ bị khởi động lại sẽ chuyển sang trạng thái **bị gián đoạn** (interrupted) và yêu cầu thao tác Tiếp tục (Resume) tường minh. Các tác vụ mới lưu lại yêu cầu gốc của chúng, nhờ đó thao tác Tiếp tục tường minh có thể thử lại quá trình lập kế hoạch đã bị gián đoạn. Các tác vụ cũ không có yêu cầu gốc đó đòi hỏi phải tạo tác vụ sao chép mới. Một kế hoạch lưu trữ đã được lưu luôn tái sử dụng snapshot bất biến đã tiếp nhận của nó, thay vì âm thầm chụp lại các tệp nguồn đã thay đổi. Tạm dừng có hiệu lực tại điểm kiểm tra (checkpoint) tiếp theo; khối đang truyền dở có thể chạy cho đến khi hoàn tất. Quyền hạn hiện tại được kiểm tra lại trong quá trình lập kế hoạch và giữa các khối truyền. Hủy sẽ xóa phần staging chưa hoàn thành khi kết quả của nó đã được xác định rõ; thao tác này không bao giờ hoàn tác các tệp đã công bố. Một commit chưa rõ kết quả phải được đối soát trước khi hủy.

Ở chế độ **Tệp (Files)** thông thường, các tệp hiện có tại đích không bao giờ bị ghi đè và các thư mục hiện có có thể tiếp nhận thêm các mục được sao chép. Sao chép là thao tác trên từng tệp riêng lẻ, không phải một snapshot cây thư mục mang tính giao dịch: các thay đổi ở nguồn sẽ làm bước kiểm tra phiên bản của tệp đó thất bại, trong khi các tệp đã hoàn tất trước đó vẫn được giữ nguyên. Việc thư mục nguồn thay đổi sau khi manifest được tạo không biến manifest thành một bản sao phản chiếu trực tiếp.

| Giới hạn | Giá trị hiện tại |
| --- | --- |
| Trình soạn thảo văn bản | 1 MiB UTF-8, 8 bộ đệm trình duyệt |
| Thư mục | 10.000 mục; 200 mục mỗi trang |
| Manifest sao chép | 200 nguồn được chọn, 10.000 mục, 32 thành phần đường dẫn |
| Dung lượng tệp / dữ liệu sao chép | 100 GiB |
| Tác vụ điều phối đồng thời | 4 |
| Chuẩn bị / khôi phục lưu trữ mỗi node | 2 / 2 |
| Yêu cầu node đồng thời / lượt ghi chưa hoàn tất | 32 / 32 |
| Tác vụ được giữ lại | 100; các tác vụ đã hoàn tất/đã hủy có xác nhận dọn dẹp sẽ nhường chỗ |
| Biên nhận tải lên / thùng rác mỗi node | 1.000 mỗi loại; các lượt ghi chưa hoàn tất và thùng rác chưa khôi phục không bao giờ tự động hết hạn |
| Tải xuống di động qua trình duyệt | 32 MiB; sử dụng CLI cho các tệp lớn hơn |

Bộ điều phối chỉ xác nhận các biên nhận cuối cùng sau khi đã lưu bền vững con trỏ tiếp theo; điều này giải phóng dung lượng lưu biên nhận mà không xóa các tệp đã công bố. Các lượt tải lên từ trình duyệt và CLI sẽ xác nhận sau khi nhận được commit thành công. Các biên nhận đã hoàn tất/đã hủy bỏ nhưng chưa được xác nhận có thể được thu hồi sau 30 ngày khi nhật ký (journal) đầy. Các biên nhận thùng rác đã khôi phục có thể được thu hồi khi đầy. Nếu chạm giới hạn mà không có bản ghi nào thu hồi được, hệ thống sẽ báo lỗi tường minh; tệp không bao giờ bị xóa vĩnh viễn âm thầm. Thao tác khôi phục đối soát một lệnh di chuyển đã thành công trước khi phần xác nhận nhật ký của nó bị lỗi, sử dụng danh tính hệ thống tệp gốc; một đích không liên quan vẫn được coi là xung đột. Thùng rác vẫn chiếm dung lượng đĩa cho đến khi được khôi phục hoặc được quản trị viên xử lý bên ngoài workspace. Tính năng xóa vĩnh viễn và hạn mức đĩa có thể cấu hình hiện chưa được triển khai. Không sử dụng workspace làm hệ thống sao lưu.

Tiến trình tải lên/tải xuống trên trình duyệt gắn liền với trang đó; việc rời khỏi hoặc đóng trang có thể làm gián đoạn các thao tác này, và việc gỡ gắn kết workspace (bao gồm cả sau khi bị thu hồi quyền truy cập) sẽ đóng quyền tiếp nhận truyền tải một cách đồng bộ để các promise đang chờ không phát đi các lời gọi tiếp theo. Thao tác chuyển nhiều mục vào thùng rác báo cáo chính xác tiến trình từng phần (`Moved to trash: X of Y confirmed... Z not attempted`) nếu một mục bị lỗi giữa lô. Tải xuống trên trình duyệt đọc và xác minh chunk đầu tiên ngay cả đối với các tệp rỗng (0 byte) với giới hạn EOF và kích thước nghiêm ngặt. Các tác vụ truyền giữa các node thuộc quyền sở hữu của daemon. Sau khi một lượt tải lên trên trình duyệt bị mất phản hồi công bố, hãy kiểm tra biên nhận hiển thị trước khi thử lại. Đừng mặc định rằng lỗi mạng đồng nghĩa với việc chưa có tệp nào được công bố.

## Sao chép thư mục thông qua tệp lưu trữ {#copy-a-directory-through-an-archive}

Chọn đúng một thư mục, chọn đích ở khung còn lại và mở hộp thoại Sao chép (Copy).
Chế độ đầu ra được chỉ định tường minh:

| Chế độ | Kết quả |
| --- | --- |
| **Tệp (Files)** | Sao chép đệ quy thông thường; mỗi tệp được công bố riêng lẻ |
| **Lưu trữ (Archive)** | Tạo một tệp lưu trữ mới tại đích, không giải nén |
| **Đóng gói & khôi phục (Pack & restore)** | Tệp lưu trữ từ nguồn được truyền tải và xác minh, sau đó khôi phục vào một thư mục đích mới |

Bộ chọn định dạng xuất hiện sau khi hệ thống thăm dò khả năng hỗ trợ trên các node đã chọn. Các bộ điều hợp được hỗ trợ bao gồm TAR, gzip/bzip2/xz/Zstandard TAR, ZIP và 7-Zip khi các codec bắt buộc vượt qua bước thăm dò. Tính khả dụng của việc đóng gói lưu trữ được kiểm tra trên node nguồn; việc khôi phục cũng yêu cầu bộ giải mã tại node đích. Phép thăm dò đích hiện tại đòi hỏi một cặp bộ mã hóa/giải mã cục bộ hoạt động bình thường; các bản cài đặt chỉ có bộ giải mã sẽ không được thông báo là khả dụng. 7-Zip hiện chỉ hỗ trợ tạo tệp lưu trữ. Các định dạng không bao giờ được suy luận từ phần mở rộng tệp hay hiển thị là khả dụng chỉ vì tồn tại một tệp thực thi. Tên tệp lưu trữ được chọn phải kết thúc bằng phần mở rộng của định dạng đó; thư mục được khôi phục sử dụng một tên thuần túy đã qua xác thực. Danh sách khả năng hiển thị thời điểm quan sát và có thể thử lại sau khi một node không khả dụng; chế độ sao chép thông thường vẫn luôn khả dụng.

Node nguồn tạo một snapshot riêng tư kèm manifest giới hạn phạm vi, xác minh từng tệp và kiểm tra lại cây thư mục trước khi mã hóa. Chỉ các tệp thông thường và thư mục mới được chấp nhận: không chấp nhận symlink, tệp thiết bị, thư mục gốc được xuất hoặc các cây cấu trúc được bảo vệ. Các giới hạn là 10.000 mục, 32 thành phần đường dẫn và tối đa 100 GiB cho mỗi loại dữ liệu nguồn và dữ liệu đã mã hóa. Bộ nhớ snapshot nguồn và dữ liệu đã mã hóa sẽ chiếm dụng đĩa cho đến khi hoàn tất hoặc bị hủy. Tạm dừng sẽ dừng công việc của bộ điều phối tại các điểm kiểm tra; tác vụ snapshot/khôi phục đã được tiếp nhận trên một node vẫn có thể chạy đến khi xong. Các tác vụ lưu trữ gốc đang hoạt động cũng chặn quá trình chuyển giao backend; khi tắt hệ thống, chúng sẽ bị hủy và xả hết trước khi giải phóng nhật ký. Thao tác Hủy gửi yêu cầu dọn dẹp và giữ lại phần công bố chưa được giải quyết để phục vụ khôi phục tường minh.

Tệp lưu trữ sử dụng biên nhận công bố tệp nguyên tử thông thường. Thư mục được khôi phục sử dụng cơ chế đặt chỗ đích độc quyền và danh tính hệ thống tệp đã ghi nhận: các mục hiện có không bao giờ bị thay thế, và thư mục có thể xuất hiện ngay trong khi nội dung đã xác minh của nó đang được công bố. Đây **không phải** là thao tác đổi tên cây thư mục nguyên tử. Hàng đợi sẽ đánh dấu việc công bố chưa hoàn tất; thao tác Tiếp tục (Resume) sẽ đối soát lại chính biên nhận đó thay vì bắt đầu một bản sao mới. Các bên sử dụng phải chờ đến trạng thái **hoàn tất** (completed) trước khi dùng thư mục đó. Các tiện ích lưu trữ chỉ xuất ra luồng byte; chúng không tự chọn đường dẫn hệ thống tệp hay giải nén các mục lưu trữ trực tiếp vào thư mục công khai. Manifest đã được tiếp nhận sẽ quyết định đường dẫn, độ dài và mã băm. Các tệp được khôi phục giữ lại các bit quyền cơ bản từ manifest. Quá trình mã hóa lưu trữ di động bảo toàn các bit thực thi/nhóm/người dùng khác đồng thời đảm bảo quyền đọc cho chủ sở hữu đối với tệp và quyền đọc/ghi/tìm kiếm cho chủ sở hữu đối với thư mục; quyền sở hữu, ACL và thuộc tính mở rộng không được truyền theo.

Nếu việc sao chép hoặc hủy đã hoàn tất nhưng không thể xác nhận việc xóa snapshot nguồn hoặc dọn dẹp biên nhận đích, kết quả vẫn ở trạng thái hoàn tất/đã hủy kèm nhãn **đang chờ dọn dẹp** (cleanup pending). **Thử lại dọn dẹp** (CLI `files resume`) chỉ thử lại phần dọn dẹp đó. Nó không lặp lại việc truyền tải hay ghi đè đích. Những tác vụ như vậy được giữ lại cho đến khi việc dọn dẹp được xác nhận.

## CLI {#cli}

`omnitron files` sử dụng cùng một service đó. Mọi lệnh đều hỗ trợ chế độ `--json` toàn cục. CLI cục bộ có danh tính socket cục bộ đáng tin cậy; nó không kế thừa tài khoản trình duyệt, vì vậy quyền sở hữu tác vụ truyền tải/thùng rác của nó là tách biệt.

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

`files list --after <name> --revision <version>` yêu cầu trang thư mục tiếp theo. `files save <path> --from <local-file> --version <version>` thực hiện lưu có kiểm tra phiên bản; `--version new` tạo mới mà không thay thế tệp cũ. Lệnh `omnitron --json files save` thành công sẽ trả về siêu dữ liệu tệp cùng phiên bản mới của nó. Hãy dùng phiên bản đó cho lần chỉnh sửa có kiểm tra tiếp theo. `files rename <path> --to <root-relative-path> --version <version>` và `files trash <path> --version <version>` yêu cầu phiên bản đã quan sát một cách tường minh; đích đổi tên phải giữ nguyên cùng thư mục cha. Sử dụng `files trash-list --root <id>` và `files restore <trash-id> --node <id>` để khôi phục. `files mkdir <path> --root <id>` tạo một thư mục.

`files upload <path> --from <local-file> --root <id>` truyền luồng các chunk đã được xác minh. `files download <path> --to <new-local-file> --root <id>` lưu tạm cục bộ và từ chối ghi đè. Sau một lượt tải lên chưa rõ kết quả, `files upload-status <id>`, `files upload-finish <id>` và `files upload-abort <id>` dùng để kiểm tra/đối soát biên nhận trên `--node` đã chọn. Lệnh finish không thể công bố dữ liệu chưa hoàn chỉnh; lệnh abort không thể loại bỏ một biên nhận đang commit chưa được phân giải.

## API client định kiểu {#typed-api-clients}

Cùng một service đã xác thực đó cũng khả dụng thông qua `IOmnitronFilesService` từ
`@omnitron-dev/omnitron/dto/services`. Hãy lấy proxy `OmnitronFiles` của nó thông qua kết nối
Netron đã xác thực hiện có của bạn; các lời gọi từ người dùng yêu cầu cùng một phiên admin
đang hoạt động như Console. Không gọi trực tiếp endpoint mesh nội bộ.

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

Tác vụ được trả về là kết quả tiếp nhận, không phải biên nhận hoàn tất. Hãy đọc `transfers`
và sử dụng `controlTransfer` để tạm dừng, tiếp tục hoặc hủy. Hãy chờ trạng thái **hoàn tất** (completed) và
kiểm tra riêng `cleanupPending`; `bytes === totalBytes` không xác nhận rằng việc khôi phục
hay công bố đã xong. Khả năng hỗ trợ có thể thay đổi sau thời điểm quan sát, vì vậy bước tiếp nhận
và bước thực thi sẽ xác thực lại định dạng đã chọn.

| Hợp đồng (Contract) | Ý nghĩa |
| --- | --- |
| `FileLocation` | Node đã đăng ký, thư mục gốc được xuất và đường dẫn tương đối theo thư mục gốc |
| `FileRoot`, `FileEntry` | Chính sách thư mục gốc và siêu dữ liệu/phiên bản đã quan sát; siêu dữ liệu không cấp quyền truy cập |
| `FileDocument` | Nội dung UTF-8 giới hạn kích thước, BOM và phiên bản dùng cho các lượt lưu có kiểm tra |
| `FileArchiveCapabilities` | Các định dạng quan sát được trên node, chế độ đầu ra được hỗ trợ và các giới hạn |
| `FileTransfer` | Pha bền vững, tiến trình, bằng chứng công bố, lỗi và trạng thái dọn dẹp |

`FILE_ARCHIVE_FORMATS` liệt kê các định dạng của giao thức; nó không khẳng định rằng chúng đã được cài đặt
trên một node. `fileNameError` và `fileStructureError` hỗ trợ xác thực mang tính khuyến nghị trên giao diện người dùng;
node sẽ tự thực thi độc lập các bước kiểm tra tên, cấu trúc và quyền hạn.

## Tham chiếu thiết kế và điểm mở rộng {#design-references-and-extension-points}

Mô hình tương tác đối chiếu các trình quản lý tiêu biểu trên môi trường desktop, terminal và trình duyệt; đây không phải là tuyên bố liệt kê toàn bộ mọi trình quản lý tệp.

| Tham chiếu | Nguyên tắc được áp dụng |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) và [hàng đợi truyền tệp](https://winscp.net/eng/docs/ui_queue) | Các khung độc lập, nguồn/đích rõ ràng, tiến trình chạy nền |
| [Total Commander](https://www.ghisler.com/featurel.htm) | Thao tác hai bảng và làm việc giữa máy chủ với máy chủ |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Điều hướng bàn phím hiệu quả và chỉnh sửa tích hợp |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Các tab, điều hướng nhanh và hiển thị chi tiết tăng dần |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Rõ ràng giữa nguồn/đích và các khung nhìn độc lập |
| [File Browser](https://github.com/filebrowser/filebrowser) và [Filestash](https://www.filestash.app/sftp-client.html) | Không gian làm việc trên trình duyệt kết hợp điều hướng, truyền tệp và chỉnh sửa |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Hiển thị rõ định danh từ xa trong khi chỉnh sửa |

Prism cung cấp các tab với nút đóng riêng lẻ, khung nhìn bảng, hộp thoại xác nhận, giao diện chủ đề và bố cục ứng dụng. MUI cung cấp bảng, menu, đường dẫn điều hướng (breadcrumbs), hộp thoại đáp ứng và các điều khiển hỗ trợ khả năng truy cập. CodeMirror cung cấp công cụ chỉnh sửa mã nguồn được tải lười thay vì một trình soạn thảo văn bản đa dạng thức thứ hai. Không có gói Titan/Prism dùng chung nào bị xây dựng lại để thêm không gian làm việc này.

Các hạng mục tương lai được tách biệt có chủ đích khỏi hợp đồng v1: truyền nhị phân có xác thực trực tiếp, đối soát tải lên trình duyệt bền vững, so sánh/đồng bộ hóa thư mục, tìm kiếm đệ quy có lập chỉ mục, cấu hình thời gian lưu giữ/hạn mức thùng rác, các codec xem trước phong phú hơn và tùy chọn cấp quyền ủy quyền cho agent theo từng gốc. Quyền truy cập của agent phải là sự thu hẹp rõ ràng từ thẩm quyền của con người, không phải một token quản trị được trao cho SDK của nhà cung cấp. Xem [kiến trúc agent](./agents.md) và [quyền truy cập](./access.md).

Các tác vụ chụp ảnh nhanh lưu trữ (archive snapshot) và khôi phục đang hoạt động sẽ chặn quá trình bàn giao backend cho đến khi hoàn tất ổn định. Khi daemon tắt, nó sẽ hủy và rút cạn các tiến trình con của những tác vụ đó trước khi đóng kho lưu trữ tạm riêng tư.
