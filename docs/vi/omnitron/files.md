---
id: "vi/omnitron/files"
slug: "/vi/docs/omnitron/files"
title: "Không gian làm việc tệp"
description: "Điều hướng, chỉnh sửa và truyền tải tệp trên các node Omnitron thông qua cùng một hợp đồng Console và CLI được kiểm toán."
locale: "vi"
canonicalId: "omnitron/files"
canonicalSha256: "6e49e64f20ff2a74"
---

# Không gian làm việc tệp {#file-workspace}

Mở **Files** trong Console. Cả hai khung **A** và **B** đều mở tại daemon cục bộ. Mỗi khung có thể chứa các tab cho vị trí cục bộ và vị trí từ xa. Việc mở Files không kết nối tới hệ thống tệp từ xa. Một node phải đang chạy Omnitron daemon tương thích. Sau khi nâng cấp node hoặc thay đổi chính sách, hãy dùng nút **Refresh** của khung để tải lại các gốc thư mục khả dụng và danh sách thư mục. Lỗi kết nối và lỗi quyền truy cập vẫn hiển thị cho đến khi thử lại thành công; một node không khả dụng không bị coi là hệ thống tệp trống. Các thao tác tệp sử dụng mạng lưới Netron đã xác thực; không cần máy chủ SFTP hay thông tin xác thực SSH lưu trên trình duyệt.

**Cục bộ có nghĩa là máy chủ chạy daemon.** Tải lên (Upload) và Tải xuống (Download) đề cập đến máy tính đang chạy trình duyệt của bạn. Việc chọn dự án không giới hạn thẩm quyền trên hệ thống tệp: đây là không gian làm việc dành cho quản trị viên.

## Bắt đầu với một vị trí {#start-with-a-location}

1. Để làm việc cục bộ, hãy điều hướng ngay trong một trong hai khung. Để mở vị trí khác, nhấn **+** trong khung đó và chọn một node. Để so sánh hai thư mục trên cùng một node, hãy chọn lại node đó. Phím Escape sẽ hủy thao tác mà không mở tab hay đọc hệ thống tệp từ xa.
2. Một node chỉ xuất một vùng tệp sẽ mở trực tiếp vùng đó. **Filesystem** mặc định là `/` trên máy chủ chạy daemon, trong phạm vi quyền của hệ điều hành. Nếu một node xuất nhiều vùng, hãy chọn một vùng; các vùng chỉ đọc sẽ được đánh dấu. Tab giữ nguyên thông tin node, vùng và lịch sử thư mục của nó. Để đổi node hoặc vùng, hãy mở một tab khác. Nếu quyền truy cập vào một vùng bị thu hồi, tab sẽ thông báo điều đó và không tự chuyển sang vùng khác.
3. Mở thư mục bằng cách chọn tên thư mục, nhấn Enter hoặc mũi tên Phải. Mọi danh sách không phải thư mục gốc đều có mục **..**; nhấn Enter trên mục đó hoặc mũi tên Trái sẽ quay về thư mục cha. Hàng thư mục cha vẫn hiển thị trong các thư mục trống hoặc đã lọc và không bao giờ là đối tượng để chọn hay thay đổi. Hãy dùng đường dẫn phân cấp (breadcrumbs), Quay lại/Tiến tới (Back/Forward), Thư mục cha (Parent), hoặc trình chỉnh sửa đường dẫn để điều hướng. Mỗi khung hỗ trợ tám tab có thể điều hướng độc lập.
4. Chọn các mục bằng hộp kiểm hoặc phím Space; Shift+nhấp chuột để chọn một dải. Thanh công cụ điều hướng gọn nhẹ luôn hiển thị hướng sao chép dạng **A → B** hoặc **B → A**, cùng các nút biểu tượng có tên cho Thư mục mới, Tải lên và chuyển tiêu điểm khung. Thao tác sao chép cho phép xem lại chính xác nguồn và đích trước khi bắt đầu tác vụ trên daemon.
5. Mở **Transfers** để xem giai đoạn, tiến độ tệp/byte, đường dẫn hiện tại, các lỗi và các nút Tạm dừng/Tiếp tục/Hủy (Pause/Resume/Cancel). Với thư mục được chọn, hộp thoại sao chép cũng cung cấp tùy chọn Archive và Pack & restore. Hàng đợi phân biệt rõ các bước: ảnh chụp nguồn, mã hóa, truyền byte đã mã hóa, khôi phục và xuất bản; chỉ riêng số byte đã truyền chưa có nghĩa là đích đã sẵn sàng.

Trên cửa sổ hẹp, nút chuyển A/B hiển thị từng khung một mà không loại bỏ khung còn lại. Trên cửa sổ rộng hơn, hãy kéo thanh ngăn cách, hoặc đưa tiêu điểm vào đó và nhấn Trái/Phải để điều chỉnh độ rộng. Danh sách cuộn bên trong khung. Mỗi trang thư mục chứa tối đa 200 mục; **Load next 200 entries** sẽ mở rộng danh sách hiện tại. Việc lọc và sắp xếp áp dụng cho các mục đã tải; thư mục luôn được sắp xếp trước. Các mục ẩn có thể truy cập từ menu của khung.

| Phím tắt khi tiêu điểm nằm trong một khung | Hành động |
| --- | --- |
| Tab / Shift+Tab | Chuyển đổi giữa các khung tệp, sau khi đã vào bằng bàn phím hoặc con trỏ |
| Escape | Chuyển đổi giữa danh sách và công cụ của khung; phím Tab trong phần công cụ tuân theo các điều khiển thông thường |
| F6 / Shift+F6 | Rời khỏi khung để sang vùng Console tiếp theo/trước đó |
| Enter / Space | Mở / chọn mục đang có tiêu điểm |
| Left / Right | Thư mục cha / mở thư mục đang có tiêu điểm |
| Up / Down | Di chuyển tiêu điểm theo hàng |
| Alt+Left / Alt+Right / Alt+Up | Quay lại / tiến tới / thư mục cha |
| Ctrl/Command+L | Chỉnh sửa đường dẫn tương đối theo thư mục gốc |
| F2 / F4 / F5 | Đổi tên / chỉnh sửa / xem trước sao chép sang khung bên kia |
| Delete | Xem lại thao tác chuyển các mục đã chọn vào thùng rác |

Khi điều hướng bằng bàn phím từ thanh bên, tiêu điểm sẽ rơi vào cùng mục tiêu danh sách như khi nhấp bằng con trỏ. Nhấp vào ô nhập liệu hoặc bộ chọn vẫn giữ hành vi nhập liệu gốc; các hộp thoại và trình soạn thảo tự quản lý phím tắt riêng. Con trỏ đang hoạt động chỉ hiển thị trong khung sở hữu nó, độc lập với các tệp đang được chọn. Giữ các phím điều hướng sẽ lặp lại việc di chuyển hàng.

Menu của khung cũng cung cấp các thao tác New file, New folder, Upload, Download và Restore from trash. Liên kết tượng trưng (symlink) được hiển thị nhưng không được đi theo; hãy điều hướng đến đường dẫn đích thực sự. Các tệp đặc biệt, socket và thiết bị không được mở như nội dung thông thường.

## Chỉnh sửa mà không làm mất thay đổi của tiến trình ghi khác {#edit-without-losing-another-writers-change}

Trình soạn thảo được tải theo nhu cầu và hỗ trợ tệp UTF-8 tối đa 1 MiB, tám bộ đệm (buffer), tìm kiếm/thay thế, hoàn tác, số dòng và tô sáng cú pháp JSON/JavaScript/TypeScript. Ctrl/Command+S lưu bộ đệm có quyền ghi đã thay đổi. Việc thay đổi giao diện, ngắt dòng, nhãn ngôn ngữ và chế độ chỉ đọc vẫn giữ nguyên thực thể CodeMirror, vị trí con trỏ và lịch sử hoàn tác. Trình soạn thảo tự động đặt tiêu điểm vào tài liệu đang mở, hiển thị dòng/cột cùng độ dài vùng chọn, và cung cấp nút điều khiển Wrap cho các dòng dài. Phím F6 chuyển vòng qua các tab, công cụ và tài liệu bên trong hộp thoại; phím Escape có thể thu nhỏ trình soạn thảo mà không hủy các bộ đệm. Các bộ đệm vẫn lưu trong bộ nhớ khi thu nhỏ trình soạn thảo hoặc khi bạn chuyển sang mục Console khác; khi tải lại hoặc đóng trang sẽ có cảnh báo về các bộ đệm chưa lưu. Chúng bị xóa khi đăng xuất và không được lưu vào bộ nhớ trình duyệt.

Việc lưu yêu cầu phiên bản được trả về từ thao tác đọc. Phiên bản cũ sẽ bị từ chối và giữ nguyên bộ đệm. **Save copy** tạo một tên tệp khác mà không ghi đè. **Reload** yêu cầu xác nhận trước khi thay thế bộ đệm hiện tại. Việc đóng một bộ đệm chưa lưu cũng yêu cầu xác nhận. Đổi tên tệp hoặc thư mục cha của nó trong không gian làm việc sẽ cập nhật vị trí bộ đệm đang mở mà không làm mất văn bản chưa lưu; phiên bản đã cũ trước đó vẫn giữ trạng thái cũ. Ký tự UTF-8 BOM và ký tự xuống dòng đồng nhất LF/CRLF/CR được bảo toàn. Các tệp có ký tự xuống dòng hỗn hợp được xem trước ở chế độ chỉ đọc. Dữ liệu nhị phân và các tệp lớn hơn sẽ dùng tính năng truyền/tải xuống thay thế.

Một tệp thông thường được chuẩn bị tạm (staged) sẽ được đồng bộ hóa trước khi xuất bản nguyên tử. Các tệp văn bản hiện có vẫn giữ nguyên chủ sở hữu/nhóm (owner/group) và các bit quyền cơ bản. ACL, thuộc tính mở rộng, bố cục tệp thưa (sparse) và liên kết cứng (hard-link) không được bảo toàn khi thay thế văn bản hoặc sao chép. Cơ chế kiểm tra phiên bản tuần tự hóa các thao tác ghi của Omnitron; chúng không phải là thao tác compare-and-swap ở cấp hệ điều hành đối với các tiến trình không liên quan. Tránh chỉnh sửa đồng thời một tệp thông qua chương trình có đặc quyền khác.

## Cấu hình quyền truy cập theo từng node {#configure-access-per-node}

Việc xuất mặc định `/` không nâng quyền daemon lên root. Các thư mục và tệp không thể đọc được sẽ trả về lỗi quyền truy cập. Hãy cấu hình độc lập từng node trong `~/.omnitron/config.json`, khởi động lại node theo quy trình triển khai có kiểm soát thông thường của bạn, và kiểm tra tại **Files → Node → Root**. Gộp trường `files` vào đối tượng JSON hiện có; giữ nguyên các thiết lập về vai trò, xác thực và truyền tải. Đây là cấu hình của daemon, không phải khối `daemon` trong `omnitron.config.ts` của dự án.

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
| `files` bị bỏ qua, hoặc `files: { enabled: true }` | Quyền truy cập quản trị đối với gốc hệ thống tệp `/` |
| `files.roots: [...]` | Thay thế mặc định bằng các thư mục xuất tường minh, tối đa 32 gốc |
| `readOnly: true` trên một gốc | Từ chối chỉnh sửa, tải lên, làm đích sao chép, đổi tên, chuyển vào thùng rác và khôi phục |
| `files.roots: []` hoặc `files.enabled: false` | Không xuất thư mục nào |

ID của gốc là định danh API ổn định; nhãn (label) chỉ dùng để hiển thị. Đường dẫn phải là đường dẫn tuyệt đối. Đường dẫn yêu cầu tương đối theo gốc sẽ từ chối truy cập ngược (traversal), tên dàn dựng dành riêng (reserved staging names), ký tự điều khiển và các thành phần symlink. Các gốc được ghim vào đường dẫn chuẩn hóa và định danh hệ thống tệp của chúng trong suốt vòng đời của daemon. Việc thay đổi một thư mục đã ghim đòi hỏi rà soát cấu hình và khởi động lại. Những kiểm tra này ràng buộc các client API; chúng không tạo thành sandbox của hệ điều hành để chống lại tiến trình cục bộ có đặc quyền đang tranh chấp thay thế thư mục. Hãy sử dụng danh tính hệ điều hành hoặc cô lập mount cho các tác vụ cục bộ không đáng tin cậy.

An toàn cấu trúc được thực thi trên từng node, độc lập với Console. Thư mục gốc
được xuất và các thư mục hệ thống trọng yếu cố định (bao gồm `/etc`, `/usr`, `/var`,
`/System` và `/Users` trên macOS, cùng các bí danh cấu trúc/thư mục con của chúng)
không thể bị đổi tên hoặc chuyển vào thùng rác. Hãy thêm `protectedPaths` vào một gốc
cho các mục riêng của ứng dụng bằng đường dẫn tương đối theo gốc. Một mục được bảo vệ
và các thư mục tổ tiên của nó không thể bị di dời; các mục con thông thường vẫn có thể
duyệt, chỉnh sửa và đổi tên theo quyền hiện có của gốc. Đây là cơ chế bảo vệ cấu trúc,
không phải khóa ghi toàn bộ hệ thống tệp hay sandbox của hệ điều hành. Các đường dẫn tùy
chỉnh được bổ sung thêm vào các lớp bảo vệ cố định.

Thao tác đổi tên thay đổi một tên trong cùng thư mục cha. Cả giao diện lẫn node đều
từ chối tên rỗng/tên dành riêng, dấu gạch chéo, ký tự điều khiển và tên vượt quá
255 byte UTF-8. Biểu mẫu kiểm tra hợp lệ trước khi gửi; các yêu cầu API/CLI trực tiếp
cũng nhận các bước kiểm tra tương tự trên node. `protectedPaths` được trả về cùng với
các gốc chỉ là thông tin tham chiếu cho giao diện, không phải cơ chế phân quyền. Các
node cũ hơn cần được cập nhật backend để thực thi chính sách mới.

Các tệp ghi tạm thời và thùng rác có thể khôi phục nằm trong thư mục riêng tư `.omnitron-files` bên trong thư mục cha của mục đó, trên hệ thống tệp đích. Thư mục này phải thuộc về người dùng chạy daemon và có quyền (mode) 0700. Nó được ẩn khỏi danh sách và không thể truy cập thông qua API. Điều này cho phép xuất `/` mà không cần quyền ghi tại `/`, đồng thời tránh được các vấn đề đổi tên nguyên tử xuyên hệ thống tệp.

## Giao thức truyền tải và khôi phục {#transfer-protocol-and-recovery}

`OmnitronFiles` là dịch vụ hướng tới người dùng được dùng chung bởi Console và CLI. Mọi phương thức công khai đều yêu cầu quyền `admin`; các lời gọi nhạy cảm sẽ xác thực lại phiên người dùng hiện tại độc lập với quyền ủy quyền truyền tải đã lưu cache. Thao tác đọc nội dung và các ý định ghi đều được ghi nhật ký kiểm toán. Việc lưu bền vững các ý định bắt buộc sẽ áp dụng cơ chế fail-closed. Nội dung tệp và payload của các chunk không được ghi vào chi tiết kiểm toán.

`OmnitronFileNode` là điểm cuối mesh được xác thực. Nó yêu cầu một danh tính `service_role` đã ký với chủ thể `mesh:` và cung cấp `invoke` (union các yêu cầu tệp v1 có kiểu rõ ràng, không bao giờ là tên RPC tùy ý hay lệnh shell) cùng `confirmArchiveRetirement` (thông báo nhận chỉ dành cho slave nhằm xác minh các bản lưu trữ truyền tải đã thu hồi sau khi xác nhận nâng cấp bản phát hành trên controller). Peer ở tầng điều khiển sẽ phân vùng không gian tên cho danh tính tác nhân; biên lai tải lên và thùng rác thuộc quyền sở hữu của tác nhân đó. Master phân giải các ID node đã đăng ký thông qua `SlaveConnector` hiện có. Thông tin xác thực trình duyệt của người dùng không thể gọi điểm cuối mesh này. Tầng truyền tải TCP của fleet mang danh tính peer đã xác minh vào cùng ngữ cảnh thực thi được dùng bởi các guard dịch vụ và kiểm toán; thiếu danh tính sẽ bị fail-closed.

Việc tiếp nhận tải lên có một khóa idempotency do phía gọi tạo ra, được lưu bền vững trước yêu cầu bắt đầu từ xa để phản hồi bị mất không cấp phát thêm phiên khác. Một thao tác sao chép trước tiên tạo ra một manifest giới hạn, sau đó truyền từng khối đã xác minh tại một thời điểm. Node nhận sẽ đồng bộ hóa các byte trước khi tiến bước xác nhận bền vững. Các frame trùng lặp chỉ được chấp nhận khi nội dung đã xác nhận trước đó của chúng khớp nhau. SHA-256 bảo vệ từng khối; bước commit ghi lại mã băm đích hoàn chỉnh. Việc xuất bản tệp thông thường sử dụng liên kết không ghi đè từ vùng staging riêng tư, nhờ đó các tệp chưa hoàn chỉnh không hiển thị dưới tên cuối cùng. Phản hồi commit bị mất được đối soát dựa trên inode đích và biên lai đã ghi nhận, chứ không lặp lại một cách mù quáng như một bản sao chép mới.

Truyền tải tệp thông thường sử dụng các frame base64 256 KiB tuần tự qua Netron RPC hiện có (`capacity = 1`), cung cấp bộ nhớ giới hạn và cơ chế backpressure tường minh với mức phụ trội mã hóa khoảng một phần ba. Các lượt truyền tải bản lưu trữ bất biến cục bộ đã được tiếp nhận sẽ thương lượng các frame base64 lên tới 2 MiB (xếp đường ống tối đa `min(6, floor(4 MiB / limit))` RPC đang xử lý với thứ tự thu hồi bền vững) và tái sử dụng thành phần TAR chỉ dùng digest phía node nhận lên tới 8 MiB (`reuseArchiveChunk`). Các byte liên node hiện đi qua daemon điều phối, không qua trình duyệt. Luồng nhị phân trực tiếp giữa các peer vẫn là tối ưu hóa giao thức trong tương lai, chưa phải đảm bảo ở hiện tại.

Bộ điều phối lưu bền vững manifest và tiến trình trong kho trạng thái daemon hiện có. Các tác vụ bị khởi động lại sẽ chuyển sang trạng thái **interrupted** và yêu cầu Resume tường minh. Các tác vụ mới lưu bền vững yêu cầu gốc của chúng, nên thao tác Resume tường minh có thể thử lại quá trình lập kế hoạch bị gián đoạn. Các tác vụ cũ không có yêu cầu đó đòi hỏi một lượt sao chép mới. Một kế hoạch lưu trữ đã được lưu luôn tái sử dụng bản chụp bất biến đã được tiếp nhận của nó, thay vì âm thầm chụp lại các tệp nguồn đã thay đổi. Pause có hiệu lực tại điểm kiểm tra tiếp theo; khối đang truyền dở có thể hoàn tất. Quyền hạn hiện tại được kiểm tra lại trong quá trình lập kế hoạch và giữa các khối truyền tải. Cancel xóa vùng staging chưa hoàn tất khi kết quả của nó đã rõ; thao tác này không bao giờ hoàn tác các tệp đã xuất bản. Một commit mơ hồ phải được đối soát trước khi hủy.

Trong chế độ **Files** thông thường, các tệp đích hiện có không bao giờ bị ghi đè và các thư mục hiện có có thể nhận thêm các mục được sao chép. Sao chép là thao tác trên từng tệp, không phải bản chụp cây thư mục có tính giao dịch: thay đổi ở nguồn sẽ khiến kiểm tra phiên bản của tệp đó thất bại, và các tệp đã hoàn thành trước đó vẫn được giữ nguyên. Một thư mục nguồn thay đổi sau khi tạo manifest không biến manifest đó thành bản phản chiếu trực tiếp.

| Giới hạn | Giá trị hiện tại |
| --- | --- |
| Trình soạn thảo văn bản | 1 MiB UTF-8, 8 bộ đệm trình duyệt |
| Thư mục | 10.000 mục; 200 mục mỗi trang |
| Manifest sao chép | 200 nguồn được chọn, 10.000 mục, 32 thành phần đường dẫn |
| Tải trọng tệp / sao chép | 100 GiB |
| Tác vụ điều phối đồng thời | 4 |
| Chuẩn bị / khôi phục bản lưu trữ mỗi node | 2 / 2 |
| Yêu cầu node / lượt ghi chưa hoàn tất đồng thời | 32 / 32 |
| Tác vụ được giữ lại | 100; các tác vụ hoàn thành/đã hủy có xác nhận dọn dẹp sẽ nhường chỗ (biên lai truyền tải thư mục đang chờ được bảo toàn khi thu hồi) |
| Biên lai tải lên/thùng rác của node | 1.000 mỗi loại; lượt ghi chưa hoàn tất và thùng rác chưa khôi phục không bao giờ tự động hết hạn |
| Tải xuống di động qua trình duyệt | 32 MiB; dùng CLI cho tệp lớn hơn |

Bộ điều phối chỉ xác nhận các biên lai cuối cùng sau khi lưu bền vững con trỏ tiếp theo của nó; việc này giải phóng dung lượng biên lai mà không xóa các tệp đã xuất bản. Lượt tải lên từ trình duyệt và CLI được xác nhận sau khi nhận được commit thành công. Các biên lai đã hoàn thành/bị hủy bỏ chưa được xác nhận có thể được thu hồi sau 30 ngày khi journal đầy. Các biên lai thùng rác đã khôi phục có thể được thu hồi khi đầy. Khi chạm giới hạn mà không có bản ghi nào thu hồi được, hệ thống sẽ báo lỗi tường minh; tệp không bị xóa ngầm. Thao tác khôi phục sẽ đối soát một lượt di chuyển đã thành công trước khi xác nhận journal bị lỗi, bằng cách sử dụng danh tính hệ thống tệp gốc; một đích đến không liên quan vẫn bị coi là xung đột. Thùng rác tiêu tốn dung lượng đĩa cho đến khi được khôi phục hoặc được quản trị viên xử lý bên ngoài không gian làm việc. Tính năng xóa vĩnh viễn và hạn mức đĩa có thể cấu hình hiện chưa được triển khai. Không sử dụng không gian làm việc làm hệ thống sao lưu.

Tiến trình tải lên/tải xuống trên trình duyệt thuộc về trang đó; việc rời khỏi hoặc đóng trang có thể làm gián đoạn các thao tác này, và việc gỡ gắn không gian làm việc (kể cả sau khi bị thu hồi quyền truy cập) sẽ đóng tiếp nhận truyền tải một cách đồng bộ để các promise đang chờ không phát sinh thêm lời gọi tiếp theo. Thao tác chuyển nhiều mục vào thùng rác báo cáo chính xác tiến trình một phần (`Moved to trash: X of Y confirmed... Z not attempted`) nếu một mục gặp lỗi giữa lô. Lượt tải xuống trên trình duyệt đọc và xác minh chunk đầu tiên ngay cả đối với tệp rỗng (0 byte) với giới hạn kích thước và EOF nghiêm ngặt. Các lượt truyền tải giữa node với node do daemon quản lý. Sau khi lượt tải lên trên trình duyệt bị mất phản hồi xuất bản, hãy kiểm tra biên lai được hiển thị trước khi thử lại. Đừng cho rằng lỗi mạng đồng nghĩa với việc không có tệp nào được xuất bản.

## Sao chép thư mục thông qua bản lưu trữ {#copy-a-directory-through-an-archive}

Chọn chính xác một thư mục, chọn đích ở bảng điều khiển còn lại và mở Copy.
Chế độ đầu ra được chỉ định tường minh:

| Chế độ | Kết quả |
| --- | --- |
| **Files** | Sao chép đệ quy thông thường; mỗi tệp được xuất bản riêng lẻ |
| **Archive** | Một tệp lưu trữ mới tại đích, không giải nén |
| **Pack & restore** | Bản lưu trữ nguồn được truyền và xác minh, sau đó khôi phục vào một thư mục đích mới |

Bộ chọn định dạng xuất hiện sau khi thăm dò năng lực trên các node đã chọn. Các bộ điều hợp được hỗ trợ bao gồm TAR, gzip/bzip2/xz/Zstandard TAR, ZIP và 7-Zip khi các codec cần thiết vượt qua bước thăm dò. Tính khả dụng của bản lưu trữ được kiểm tra trên nguồn; việc khôi phục đòi hỏi node đích cũng phải có bộ giải mã. Bước thăm dò node đích hiện tại yêu cầu một cặp mã hóa/giải mã cục bộ hoạt động bình thường; các cài đặt chỉ có bộ giải mã sẽ không được công bố. 7-Zip hiện chỉ tạo tệp lưu trữ. Định dạng không bao giờ được suy đoán từ phần mở rộng tệp hoặc hiển thị là khả dụng chỉ vì tệp thực thi tồn tại. Tên tệp lưu trữ được chọn phải kết thúc bằng phần mở rộng của định dạng; thư mục được khôi phục sử dụng một tên thuần túy đã được xác thực. Năng lực hiển thị thời điểm quan sát của chúng và có thể thử lại sau khi một node không khả dụng; thao tác sao chép thông thường vẫn khả dụng.

Nguồn tạo một bản chụp riêng tư với manifest giới hạn, xác minh từng tệp và kiểm tra lại cây thư mục trước khi mã hóa. Chỉ tệp thông thường và thư mục được chấp nhận: không chấp nhận symlink, thiết bị, gốc được xuất hoặc các cây cấu trúc được bảo vệ. Các giới hạn gồm 10.000 mục, 32 thành phần đường dẫn và 100 GiB cho mỗi phần dữ liệu nguồn và dữ liệu đã mã hóa. Bộ lưu trữ bản chụp nguồn và dữ liệu đã mã hóa tiêu tốn dung lượng đĩa cho đến khi hoàn tất hoặc hủy bỏ. Pause dừng công việc của bộ điều phối tại các điểm kiểm tra; các tác vụ chụp/khôi phục đã được tiếp nhận trên node vẫn có thể hoàn tất. Các tác vụ lưu trữ gốc đang chạy cũng chặn quá trình bàn giao backend; quá trình tắt máy sẽ hủy và rút cạn chúng trước khi giải phóng journal của chúng. Cancel yêu cầu dọn dẹp và bảo toàn một lượt xuất bản chưa được giải quyết để phục hồi tường minh.

Tệp lưu trữ sử dụng biên lai xuất bản tệp nguyên tử thông thường. Thư mục được khôi phục sử dụng cơ chế giữ chỗ đích độc quyền và danh tính hệ thống tệp đã ghi nhận: các mục hiện có không bao giờ bị thay thế, và thư mục có thể trở nên hiển thị trong khi nội dung đã xác minh của nó đang được xuất bản. Đây **không phải** là thao tác đổi tên cây thư mục nguyên tử. Các lượt tải lên thư mục qua mesh đã được xác nhận vào `~/.omnitron/releases/<release>` (khi `OMNITRON_RELEASES_DIR` chưa được thiết lập) cũng ghi lại các biên lai xuất bản vật lý riêng tư (`files:release-ack:<uploadId>`) để controller sau này có thể thông báo cho các slave đang nhàn rỗi thông qua `OmnitronFileNode.confirmArchiveRetirement` nhằm thu hồi an toàn các bản lưu trữ phát hành đã bị thay thế sau khi xác nhận nâng cấp. Hàng đợi đánh dấu lượt xuất bản chưa hoàn thành; Resume sẽ đối soát cùng biên lai đó thay vì bắt đầu một bản sao chép khác. Các thành phần tiêu thụ phải chờ trạng thái **completed** trước khi sử dụng thư mục đó. Các tiện ích lưu trữ chỉ phát ra byte; chúng không chọn đường dẫn hệ thống tệp hay giải nén các mục lưu trữ vào các thư mục công khai. Manifest đã được tiếp nhận quyết định đường dẫn, độ dài và mã băm. Các tệp được khôi phục giữ lại các bit quyền cơ bản của manifest. Cơ chế mã hóa lưu trữ di động bảo toàn các bit thực thi/nhóm/mọi người đồng thời đảm bảo quyền đọc cho chủ sở hữu đối với tệp và quyền đọc/ghi/tìm kiếm cho chủ sở hữu đối với thư mục; quyền sở hữu, ACL và thuộc tính mở rộng không được truyền tải.

Nếu quá trình sao chép hoặc hủy bỏ đã hoàn tất nhưng việc xóa bản chụp nguồn hoặc dọn dẹp biên lai đích không thể được xác nhận, kết quả vẫn ở trạng thái hoàn tất/đã hủy với **cleanup pending**. **Retry cleanup** (CLI `files resume`) chỉ thử lại thao tác dọn dẹp đó. Nó không lặp lại quá trình truyền tải hay ghi đè đích đến. Những tác vụ như vậy được giữ lại cho đến khi việc dọn dẹp được xác nhận.

## CLI {#cli}

`omnitron files` sử dụng cùng dịch vụ đó. Mọi lệnh đều hỗ trợ chế độ `--json` toàn cục. CLI cục bộ mang danh tính socket cục bộ đáng tin cậy; nó không kế thừa tài khoản trình duyệt, do đó quyền sở hữu lượt truyền tải/thùng rác của nó là riêng biệt.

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

`files list --after <name> --revision <version>` yêu cầu trang thư mục tiếp theo. `files save <path> --from <local-file> --version <version>` thực hiện lưu có kiểm tra; `--version new` tạo mới mà không thay thế. Lệnh `omnitron --json files save` thành công sẽ trả về siêu dữ liệu tệp cùng phiên bản mới của nó. Hãy dùng phiên bản đó cho lần chỉnh sửa có kiểm tra tiếp theo. `files rename <path> --to <root-relative-path> --version <version>` và `files trash <path> --version <version>` yêu cầu một phiên bản đã quan sát tường minh; đích đổi tên phải giữ nguyên cùng thư mục cha. Dùng `files trash-list --root <id>` và `files restore <trash-id> --node <id>` để khôi phục. `files mkdir <path> --root <id>` tạo một thư mục.

`files upload <path> --from <local-file> --root <id>` truyền luồng các chunk đã được xác minh. `files download <path> --to <new-local-file> --root <id>` lưu tạm cục bộ và từ chối ghi đè. Sau một lượt tải lên mơ hồ, `files upload-status <id>`, `files upload-finish <id>` và `files upload-abort <id>` kiểm tra/đối soát biên lai của nó trên `--node` đã chọn. Lệnh finish không thể xuất bản dữ liệu chưa hoàn chỉnh; lệnh abort không thể loại bỏ một biên lai đang commit chưa được giải quyết.

## API client có định kiểu {#typed-api-clients}

Dịch vụ đã xác thực tương tự cũng khả dụng thông qua `IOmnitronFilesService` từ
`@omnitron-dev/omnitron/dto/services`. Lấy proxy `OmnitronFiles` của nó thông qua
kết nối Netron đã xác thực hiện có của bạn; các lời gọi từ người dùng yêu cầu cùng phiên quản trị đang hoạt động
như Console. Không gọi trực tiếp endpoint mesh nội bộ.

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

Tác vụ trả về là kết quả tiếp nhận, không phải biên nhận hoàn tất. Đọc `transfers`
và sử dụng `controlTransfer` để tạm dừng, tiếp tục hoặc hủy. Chờ trạng thái **completed** và
kiểm tra riêng `cleanupPending`; việc `bytes === totalBytes` không xác nhận quá trình
khôi phục hay công bố đã xong. Các khả năng hỗ trợ có thể thay đổi sau khi quan sát, vì vậy bước tiếp nhận
và bước thực thi sẽ xác thực lại định dạng đã chọn.

| Hợp đồng | Ý nghĩa |
| --- | --- |
| `FileLocation` | Node đã đăng ký, root được export và đường dẫn tương đối theo root |
| `FileRoot`, `FileEntry` | Chính sách của root và metadata/phiên bản quan sát được; metadata không cấp quyền |
| `FileDocument` | Nội dung UTF-8 có giới hạn kích thước, BOM và phiên bản dùng cho các thao tác lưu có kiểm tra |
| `FileArchiveCapabilities` | Các định dạng quan sát được trên node, chế độ đầu ra được hỗ trợ và các giới hạn |
| `FileTransfer` | Pha bền vững, tiến trình, bằng chứng công bố, lỗi và trạng thái dọn dẹp |

`FILE_ARCHIVE_FORMATS` liệt kê các định dạng của giao thức; danh sách này không khẳng định chúng đã được cài đặt
trên một node. `fileNameError` và `fileStructureError` hỗ trợ kiểm tra hợp lệ mang tính khuyến nghị trên UI;
node sẽ tự thực thi độc lập các bước kiểm tra tên, cấu trúc và phân quyền.

## Tham chiếu thiết kế và các điểm mở rộng {#design-references-and-extension-points}

Mô hình tương tác đối chiếu các trình quản lý tiêu biểu trên các môi trường desktop, terminal và trình duyệt; đây không phải là tuyên bố liệt kê đầy đủ mọi trình quản lý tệp.

| Tham chiếu | Nguyên tắc áp dụng |
| --- | --- |
| [WinSCP Commander](https://winscp.net/eng/docs/ui_commander) và [hàng đợi truyền tải](https://winscp.net/eng/docs/ui_queue) | Các khung độc lập, nguồn/đích rõ ràng, tiến trình chạy nền |
| [Total Commander](https://www.ghisler.com/featurel.htm) | Thao tác hai khung và xử lý giữa các máy chủ (server-to-server) |
| [Midnight Commander](https://source.midnight-commander.org/man/mc.html) | Điều hướng bàn phím hiệu quả và chỉnh sửa tích hợp |
| [Yazi](https://yazi-rs.github.io/docs/quick-start/) | Các tab, điều hướng nhanh và hiển thị chi tiết tăng dần |
| [Directory Opus](https://docs.dopus.com/doku.php?id=basic_concepts:the_lister) | Nguồn/đích rõ ràng và các góc nhìn độc lập |
| [File Browser](https://github.com/filebrowser/filebrowser) và [Filestash](https://www.filestash.app/sftp-client.html) | Không gian làm việc trên trình duyệt kết hợp điều hướng, truyền tải và chỉnh sửa |
| [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh) | Hiển thị rõ danh tính máy từ xa trong khi chỉnh sửa |

Prism cung cấp các tab với nút đóng riêng lẻ, khung hiển thị bảng, hộp thoại xác nhận, giao diện và bố cục ứng dụng. MUI cung cấp bảng, menu, breadcrumbs, hộp thoại đáp ứng và các thành phần điều khiển hỗ trợ khả năng tiếp cận. CodeMirror cung cấp bộ máy chỉnh sửa mã nguồn được tải lười thay vì một trình soạn thảo văn bản đa định dạng thứ hai. Không có gói Titan/Prism dùng chung nào cần phải xây dựng lại để bổ sung không gian làm việc này.

Các tính năng tương lai được tách biệt có chủ đích khỏi hợp đồng v1: truyền tải nhị phân có xác thực trực tiếp, đối soát tải lên từ trình duyệt bền vững, so sánh/đồng bộ thư mục, tìm kiếm đệ quy có lập chỉ mục, thời gian lưu giữ/hạn mức thùng rác có thể cấu hình, các codec xem trước phong phú hơn và tùy chọn cấp quyền ủy thác cho agent theo từng root. Quyền truy cập của agent phải là sự thu hẹp tường minh từ thẩm quyền của con người, không phải một token quản trị trao cho SDK của nhà cung cấp. Xem [kiến trúc agent](./agents.md) và [quyền truy cập](./access.md).

Các bản chụp lưu trữ và tác vụ khôi phục đang hoạt động sẽ chặn quá trình bàn giao backend cho đến khi chúng hoàn tất ổn định. Khi daemon tắt, nó sẽ hủy và rút cạn các tiến trình con của chúng trước khi đóng kho lưu trữ tạm riêng tư.
