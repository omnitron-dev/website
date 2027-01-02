---
sidebar_position: 11
id: "vi/omnitron/console"
slug: "/vi/docs/omnitron/console"
title: "Bảng điều khiển web"
description: "Tìm đúng ứng dụng, đọc trạng thái sẵn sàng cùng các chỉ số đo lường, và đối chiếu chế độ xem trên Console với lệnh kiểm tra CLI chỉ đọc."
locale: "vi"
canonicalId: "omnitron/console"
canonicalSha256: "28c47afd7cadf1e6"
---

# Bảng điều khiển web {#web-console}

Console giúp bạn trả lời hai câu hỏi khác nhau. **Tiến trình có đang trực tuyến không?**
Hãy kiểm tra thực thể (instance) và thế hệ (generation) của nó. **Ứng dụng có thể phục vụ lưu lượng truy cập không?**
Hãy kiểm tra các phép kiểm tra mức độ sẵn sàng của ứng dụng và kết quả quan sát gần nhất của chúng.

Trên bản cài đặt bạn vận hành, hãy chạy `omnitron webapp status` trước tiên. Khi
Console đang chạy, hãy mở URL trong báo cáo đó và đăng nhập. Lệnh tắt
`omnitron webapp open` cũng có thể khởi chạy một phiên bản Console tạm thời nếu nó đang dừng.
Hãy dùng lệnh status khi cần kiểm tra ở chế độ chỉ đọc.

Hướng dẫn này dựa trên [Console 0.4.47](https://github.com/omnitron-dev/omni/tree/v0.4.47/apps/omnitron/webapp).
Console sử dụng cùng các dịch vụ Netron RPC như CLI. Không gian làm việc được chọn
và quyền hạn của bạn sẽ quyết định dữ liệu và hành động nào khả dụng.

## Đọc cảnh báo {#read-a-warning}

Các ảnh chụp màn hình sử dụng dữ liệu mẫu từ một bản dựng xem trước của Console.
Hãy đối chiếu stack, mức độ sẵn sàng và các chỉ số. Chọn một ảnh để mở ở kích thước đầy đủ.

<ConsoleGuide hydrate="visible" locale="vi" />

1. Trong **Sample → staging → Overview**, hãy đối chiếu **Process** và **Health**
   cho `search`. Cả bảy ứng dụng đều đang trực tuyến. Một ứng dụng báo cáo cảnh báo.
2. Mở **search → Overview**. Bốn trên năm phép kiểm tra đạt. Hàng đợi lập chỉ mục
   báo cáo có 42 tài liệu đang chờ, trong đó tài liệu cũ nhất đã vào hàng đợi cách đây 35 giây.
3. Mở **Metrics**. Đã có ba yêu cầu trả về mã 5xx kể từ khi tiến trình
   khởi động. Ô độ trễ bao phủ khoảng thời gian 60 giây và các biểu đồ hiển thị năm
   phút. Bạn không thể xác định thời điểm xảy ra lỗi chỉ dựa trên tổng số đó.
4. Dùng **View logs** trên trang tổng quan ứng dụng để kiểm tra khoảng thời gian
   xung quanh cảnh báo. Hãy kiểm tra xem hàng đợi có đang rút bớt hay không
   trước khi cân nhắc khởi động lại. Chỉ riêng con số đếm không thể cho bạn biết
   liệu quá trình lập chỉ mục có bị đình trệ hay không.

Để có góc nhìn thứ hai về cùng stack đó, hãy sử dụng
[trình tạo lệnh chỉ đọc](./cli.md#inspect-one-stack) với dự án
`sample` và stack `staging`. Nếu một trong hai tên khác với mục tiêu hiện tại
của bạn, hãy chuyển đổi không gian làm việc trước.

### Tôi đang đọc lần khởi chạy nào? {#which-launch}

Trong thẻ ứng dụng cục bộ, hãy đọc **Runtime → Generation** cùng với
handle của trình điều khiển và ID tiến trình. Một ứng dụng có thể giữ nguyên tên qua các lần
khởi động lại. Hãy kiểm tra ba bảng điều khiển này trước khi đưa ra kết luận.

| Bảng | Phạm vi của thông số đọc được | Bước tiếp theo |
| --- | --- | --- |
| **Overview** | Trạng thái tiến trình và mức độ sẵn sàng là tách biệt nhau. Báo cáo từ một thế hệ khác không thể xác minh lần khởi chạy này. | Đọc các cảnh báo và lỗi trước. Nếu báo cáo đã hết hạn hoặc làm mới thất bại, hãy kiểm tra dấu thời gian trước khi dựa vào các kết quả trước đó. |
| **Logs** | Phần đuôi nhật ký theo dõi handle ứng dụng cục bộ. Nó có thể kéo dài qua nhiều lần khởi chạy. | Đối chiếu thời gian với lần khởi chạy. Dùng **Pause** để đọc một cửa sổ ổn định và **Refresh logs** để tải một lần. |
| **Metrics** | Số liệu tổng hợp áp dụng cho handle cục bộ. Lịch sử CPU và bộ nhớ yêu cầu quyền riêng biệt. | Chọn **History**, sau đó chọn **Data** để xem giá trị mới nhất, trung bình và đỉnh. Dấu gạch ngang nghĩa là hiện không có mẫu nào. Số không nghĩa là giá trị đo được bằng không. |

**View logs** chuyển tiêu điểm sang tab Logs. Bạn có thể đánh dấu trang URL ứng dụng
với `?tab=logs` hoặc `?tab=metrics`. Văn bản tìm kiếm không nằm trong URL.
Việc chuyển đổi bảng sẽ dừng các tác vụ đọc nền của bảng trước đó.

## Phạm vi không gian làm việc và stack {#workspace-and-stack-scope}

**Omnitron** hiển thị trình điều khiển và các tiến trình cục bộ của nó. **Projects** mở danh mục dự án. Chọn một dự án để làm việc với các stack, ứng dụng và bản triển khai của dự án đó. Các trang như **Logs** và **Topology** có mặt ở cả hai không gian làm việc và hiển thị danh mục tài nguyên tương ứng.

Ví dụ, giả sử cả hai dự án `reports` và `billing` đều chạy một ứng dụng tên `api` trong stack `dev`. Từ trang **Overview** hệ thống, hãy mở hàng `reports/dev/api`. Đích đến là `/projects/reports/apps/dev/api`. Phần đầu trang xác định rõ dự án và mục **Applications** được kích hoạt trong thanh bên. Với quyền truy cập danh mục tài nguyên, liên kết breadcrumb cha sẽ mở danh sách ứng dụng. Một liên kết được chia sẻ, một tab mới và thao tác tải lại trang đều xác định cùng một ứng dụng. Nút Quay lại của trình duyệt sẽ đưa bạn trở về không gian làm việc trước đó.

Chọn **All stacks** để xem toàn bộ danh mục tài nguyên của dự án. Chọn một stack để thu hẹp danh sách, ví dụ `/projects/reports/apps?stack=dev`. Chi tiết stack có địa chỉ riêng, chẳng hạn `/projects/reports/stacks/dev`. Một bản phát hành thuộc về dự án xây dựng nó và có thể có các quan sát từ nhiều stack khác nhau. Việc chọn một stack sẽ thu hẹp các quan sát đó và đặt mục tiêu triển khai ban đầu.

Huy hiệu không gian làm việc đếm số lượng stack của dự án. Chân trang tóm tắt phạm vi hiện tại. Trên màn hình hẹp, phần đầu trang chỉ hiển thị tên stack. Hãy mở bộ chọn để đọc đầy đủ tên dài.

## Vị trí hành động nhất quán {#consistent-action-placement}

Các nút điều khiển trên thẻ ngang và hàng đặt thao tác xóa ở cạnh đầu, với khoảng cách
rộng hơn trước các lệnh thông thường. Chân thẻ giữ các lệnh thông thường đó sát nhau
ở cạnh cuối, và các nhóm sẽ tự xuống dòng trên màn hình hẹp. Các nút điều khiển chỉ có biểu tượng
đều gắn nhãn hành động và tài nguyên tương ứng cho công nghệ hỗ trợ.

Các menu tràn sử dụng thành phần dùng chung `RowActions`: các lệnh thông thường đứng trước,
các lệnh mang tính hủy bỏ đứng sau một dấu phân cách. Điều hướng bằng bàn phím tuân theo
thứ tự đó và phím Escape quay trở lại nút kích hoạt. Các hộp thoại xác nhận luôn đặt Cancel
trước nút xác nhận hành động hủy bỏ rõ ràng. Việc sắp xếp lại vị trí nút điều khiển không bao giờ
loại bỏ các bước kiểm tra vai trò, giới hạn quyền sở hữu, trạng thái vô hiệu hóa hay bước xác nhận.

## Một mô hình bàn phím thống nhất {#one-keyboard-model}

Console sử dụng ba cấp độ tiêu điểm: **Console → vùng không gian làm việc → phần tử điều khiển**.
Vòng tiêu điểm hiển thị rõ ràng đánh dấu phần tử điều khiển đang hoạt động; việc chọn tệp độc lập với
con trỏ. Bảng lệnh sử dụng cùng cấu trúc điều hướng đã được phân quyền như thanh bên.
Các lệnh bàn phím gọi các hành động hiện có và giữ nguyên các bước kiểm tra quyền,
hộp thoại xác nhận cũng như trạng thái vô hiệu hóa.

| Phạm vi | Phím tắt | Hành động |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Tìm một trang hoặc lệnh khả dụng |
| Console | Ctrl/Cmd+/ | Mở hướng dẫn bàn phím |
| Vùng | F6 / Shift+F6 | Di chuyển tiến / lùi giữa điều hướng, công cụ, bảng và các không gian làm việc |
| Chế độ xem hiện tại | `/`, R | Đặt tiêu điểm vào ô tìm kiếm khả dụng; làm mới chế độ xem hiện tại |
| Phần tử điều khiển | Tab / Shift+Tab | Di chuyển giữa các phần tử điều khiển; các phím mũi tên điều khiển tab và menu |
| Bảng | Up/Down, Home/End, Page Up/Down | Duyệt các hàng; Enter để mở, Space để chọn, Escape để quay lại khung nhìn |
| Danh sách tệp | Tab / Shift+Tab | Vào một bảng ở danh sách tệp của nó; chuyển đổi A/B, kể cả trên màn hình hẹp |
| Tệp | Escape | Chuyển đổi giữa danh sách tệp và các nút điều khiển của nó |
| Danh sách tệp | Shift+Up/Down, Space, Ctrl/Cmd+A | Mở rộng vùng chọn, bật/tắt chọn một tệp, chọn các mục đã tải |
| Tệp | Enter, Left/Right, Alt+Left/Right | Mở, thư mục cha/thư mục đang chọn, lịch sử thư mục |
| Tệp | Ctrl/Cmd+L | Chỉnh sửa đường dẫn hiện tại |
| Tệp | F2, F4, F5, Delete | Đổi tên, mở/chỉnh sửa, sao chép sang bảng kia, chuyển vào thùng rác |
| Logs | Home | Nhảy tới các dòng nhật ký mới nhất đang hiển thị |
| Topology | 0, 1 | Căn vừa đồ thị, khôi phục tỷ lệ dễ đọc |

Khi đi vào bảng tệp bằng phím Tab từ thanh bên, F6 hoặc đặt tiêu điểm theo chương trình, tiêu điểm sẽ rơi vào
danh sách tệp của bảng đó, giống như khi chọn một hàng bằng con trỏ. Sau đó nhấn Tab để chuyển đổi A/B.
Phím Escape đi vào thanh công cụ của bảng, nơi có thể điều hướng bằng Tab thông thường; nhấn Escape
để quay lại danh sách. Việc nhấp vào ô nhập liệu hoặc bộ chọn được thiết kế để giữ nguyên
hành vi gốc của chúng. Phím F6 di chuyển giữa các vùng không gian làm việc, ngoại trừ các breadcrumb lồng nhau.
Phím này cũng thoát khỏi vùng nhập liệu SSH; trong hộp thoại trình soạn thảo, nó xoay vòng qua các tab, công cụ
và tài liệu của hộp thoại đó, không bao giờ chạm tới các nút điều khiển nền. Các phím tắt khác và việc nhập văn bản của chúng vẫn gắn với bề mặt đó;
Console không chặn các lệnh đang gõ, văn bản đang gõ tổ hợp hoặc các sự kiện phím đã được xử lý.
Hộp thoại sẽ tạm dừng các lệnh nền. Một không gian làm việc Files hoặc SSH được giữ lại ở trạng thái ẩn
không thể thực thi phím tắt cho trang khác.

Bảng lệnh sử dụng `CommandPalette` của Prism; hành vi bảng và tìm kiếm dùng chung
đến từ `TableViewport` và `SearchInput` của Prism. Các phần mới của Console nên sử dụng
các thành phần cơ sở này cùng thuộc tính `data-keyboard-region` cho các vùng có ý nghĩa. Các nút
tìm kiếm/làm mới hiện có có thể khai báo `data-console-command`; các không gian làm việc chuyên biệt
đăng ký hành động theo ngữ cảnh bằng `useConsoleActions`, chỉ được bật khi đang hiển thị.
Tránh gắn thêm trình lắng nghe sự kiện keydown toàn cục khác. Hãy giữ hàm callback của mỗi lệnh
dùng chung với nút điều khiển con trỏ tương ứng, và kiểm tra lại quyền hạn ở ranh giới RPC.

## Bằng chứng phụ thuộc trong sơ đồ topology {#dependency-evidence-in-topology}

Topology kết hợp trạng thái tiến trình/container đo được với các mối quan hệ đã cấu hình.
`OmnitronProject.getTopology` sử dụng cùng định nghĩa ứng dụng, trình phân giải
hạ tầng, thứ tự ưu tiên biến môi trường và tham chiếu vault của stack như trình dựng lệnh khởi chạy.
Công cụ chẩn đoán chỉ đọc sử dụng siêu dữ liệu bootstrap đã thu thập và các tệp cấu hình;
chúng không bao giờ nhập trực tiếp mã bootstrap của ứng dụng hay biên dịch mã nguồn ứng dụng. Siêu dữ liệu
được bảo toàn xuyên suốt các lần bàn giao giữa các backend. Khi không có khai báo đã thu thập nào khả dụng,
các phụ thuộc tệp/môi trường vẫn được hiển thị và phạm vi bao phủ được đánh dấu là chưa đầy đủ.
Nó trích xuất các điểm cuối cơ sở dữ liệu, Redis, S3 và dịch vụ đã khai báo cùng với `dependsOn`.
Không cần cấu hình đồ thị riêng biệt. Các dịch vụ dùng chung nhận liên kết từ
từng thành phần tiêu thụ; các điểm cuối bên ngoài là các nút riêng biệt với trạng thái **configured / unknown**
cho đến khi có bằng chứng runtime độc lập.
Một điểm cuối loopback cục bộ có thể khớp với một container dùng chung ở dự án khác trên
cùng một daemon khi dịch vụ và cổng đã công bố của nó xác định duy nhất một nhà cung cấp.
Các địa chỉ loopback từ xa vẫn nằm trên nút vật lý của chúng; các trường hợp khớp không rõ ràng vẫn giữ nguyên
là điểm cuối đã cấu hình. Chế độ xem hệ thống giới hạn các cảnh báo bao phủ theo ứng dụng vào
những ứng dụng mà nó hiển thị, trong khi chế độ xem dự án giữ nguyên phạm vi bao phủ của stack.

Chọn một nút và mở **Connections** để kiểm tra các nhà cung cấp, thành phần tiêu thụ và các
khóa cấu hình thiết lập nên từng mối quan hệ. Mũi tên hướng từ thành phần tiêu thụ đến
nhà cung cấp; các liên kết sở hữu hiển thị nhãn **Provisioned for**. Các liên kết phụ thuộc nét đứt mô tả
cấu hình, không phải lưu lượng đo được. Thông tin người dùng, đường dẫn URL, tham số truy vấn, hash
và thông tin xác thực không bao giờ đi vào phản hồi topology này. Định nghĩa bị thiếu hoặc
backend không hỗ trợ sẽ tạo ra thông báo dữ liệu chưa đầy đủ thay vì một
đồ thị trống có vẻ như đã hoàn chỉnh.

Không gian làm việc hệ thống kết hợp các ứng dụng và container của daemon này với các
quan sát stack từ xa trên nhiều dự án; một không gian làm việc dự án sẽ thu hẹp danh mục tài nguyên đó. Đây không phải là trình theo dõi gói tin: các kết nối tùy ý
chỉ được tạo bên trong mã ứng dụng sẽ không được suy luận, và cấu hình hiện tại
có thể khác với một tiến trình chưa được khởi động lại. Một container màu xanh lá
xác nhận trạng thái sức khỏe do chính nó báo cáo, không xác nhận kết nối của mọi thành phần tiêu thụ tới nó.

CLI trả về cùng một bằng chứng:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Các làn thành phần tiêu thụ/nhà cung cấp chừa khoảng trống cho các liên kết và tự động xếp thành một cột trên màn hình
hẹp. Việc chọn một nút sẽ làm nổi bật các kết nối của nó; trình kiểm tra cũng cung cấp
dạng biểu diễn bằng văn bản. Mặt phẳng điều khiển xuất hiện một lần dưới dạng không gian làm việc hệ thống,
không phải dưới dạng một dự án ứng dụng trống. Định danh gói phân biệt nó với một ứng dụng
người dùng tình cờ có tên là `omnitron`.

## Ngăn xếp công nghệ {#tech-stack}

| Lớp | Lựa chọn |
| ----- | ------ |
| Khung | React 19 |
| Công cụ dựng | Vite 8 với `@vitejs/plugin-react-swc` |
| Định tuyến | `react-router-dom` 7 |
| Thành phần giao diện | `@mui/material` (Emotion), cùng một số thành phần chọn lọc từ `@omnitron-dev/prism` |
| Máy khách RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) qua HTTP + WebSocket |
| Biểu đồ | Prism `Chart` / `useChart` (tải lười ApexCharts) |
| Đồ thị | `@xyflow/react` v13 (sơ đồ topology, đồ thị phụ thuộc) |
| Trạng thái | Các store `zustand` trong `src/stores/` |
| Tách mã | `React.lazy()` theo từng trang; xterm tải kèm SSH; các thành phần Prism dùng đường dẫn con tường minh |

## Cấu trúc hệ thống tệp {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — tài nguyên tĩnh được đóng gói nguyên trạng
- `src/`
  - `main.tsx` — điểm vào
  - `app.tsx` — gốc <App/>
  - `routes/` — định nghĩa bộ định tuyến
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — các phần của Console được tải lười
  - `components/` — các khối giao diện dùng chung
  - `hooks/` — các React hook tùy chỉnh
  - `netron/` — máy khách Netron và các binding dịch vụ daemon có kiểu dữ liệu
  - `auth/` — phiên đăng nhập, quyền hạn hiệu lực và quyền truy cập trang
  - `stores/` — các store trạng thái zustand
  - `assets/` — biểu tượng
  - `utils/`
  - `stubs/` — các stub fs/path cho các module tích hợp sẵn của Node do Prism kéo vào
:::

## Sơ đồ định tuyến {#route-map}

Thanh bên (sidebar) và bảng lệnh (command palette) sử dụng cùng các đích đến, quyền hạn và năm nhóm tác vụ (**Không gian làm việc**, **Phân phối**, **Giám sát**, **Hạ tầng** và **Quản trị**). Phần đầu trang cung cấp nút kích hoạt có nhãn **Commands** (`Ctrl/Cmd+K`) và menu **Tài khoản** hiển thị tên người dùng cùng vai trò của bạn, các lựa chọn giao diện tường minh (**Sáng**, **Tối**, **Theo giao diện hệ thống**), **Phím tắt** và **Đăng xuất**. Daemon sẽ kiểm tra từng thao tác đọc hoặc hành động khi Console gọi đến. Sau khi đăng nhập, hãy mở tài nguyên theo không gian làm việc và tên công khai của nó. Các địa chỉ không hợp lệ hoặc không có quyền truy cập sẽ hiển thị thông báo không khả dụng kèm liên kết trực tiếp đến trang đích khả dụng đầu tiên mà không gửi lại các truy vấn đã bị từ chối; các dấu trang (bookmark) đã lưu sẽ xác thực quyền và các stack hiện có trước khi điều hướng.

| Phạm vi | Các mục | URL ví dụ |
| --- | --- | --- |
| Hệ thống | Dự án, Nút, Bản sao lưu, Không gian làm việc SSH, Tệp, Trace, Cảnh báo, Quyền truy cập, Kiểm toán, Hệ thống, Cài đặt và Khôi phục chủ sở hữu | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Dự án | Ứng dụng và Stack | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Cả hai | Tổng quan, Agent Studio, Luồng, Bản phát hành, Triển khai, Pipeline, Nhật ký, Chỉ số, Cấu trúc liên kết, Container và Trình tạo bảng điều khiển | `/` và `/projects/reports`, `/flows` và `/projects/reports/flows`, `/metrics` và `/projects/reports/metrics?stack=dev` |

Một ứng dụng dự án cục bộ sẽ mở trong mục **Ứng dụng** của dự án đó. Một bản triển khai từ xa sẽ mở stack đã báo cáo về nó. Một tiến trình độc lập thuộc về controller và có thể được kiểm tra từ trang **Tổng quan** của hệ thống. Quyền kiểm tra một tiến trình và quyền khởi động hoặc dừng tiến trình đó của một tài khoản được kiểm tra riêng biệt.

## Chi tiết từng trang {#page-by-page}

### Tổng quan {#dashboard}

Chọn một dự án và stack để xem các ứng dụng của nó, bao gồm cả những ứng dụng được quan sát trên nút từ xa. Trong không gian làm việc hệ thống, danh mục bao gồm các tiến trình của daemon này, được nhóm theo dự án đã đăng ký trong các hàng **Theo dự án** có thể thu gọn (hiển thị số lượng sự cố và tổng số đang trực tuyến theo từng dự án, cùng một nhóm **Tiến trình chưa gán** riêng biệt) và nút chuyển **Danh sách** để so sánh song song mức sử dụng tài nguyên của mọi ứng dụng. Khi quay lại từ trang chi tiết ứng dụng, giao diện sẽ khôi phục không gian làm việc, hàng đã chọn, bộ lọc/tìm kiếm, chế độ xem và trạng thái thu gọn của các nhóm.
Phần tóm tắt đếm số ứng dụng đang trực tuyến và các stack đang chạy, đồng thời tính tổng CPU và bộ nhớ thường trú (resident memory) được báo cáo cho phần đã chọn.

Hãy đọc cột **Tiến trình** và **Tình trạng** cùng với nhau. Một ứng dụng có thể vẫn đang trực tuyến trong khi kiểm tra tình trạng (health probe) của nó đang thất bại. **Không rõ tình trạng** có nghĩa là controller chưa có dữ liệu quan sát. Các lỗi đã xác nhận và ứng dụng bị suy giảm hiệu năng sẽ xuất hiện trước tiên. Sử dụng ô tìm kiếm ứng dụng (**Lọc ứng dụng**, phím Escape để xóa nội dung nhưng vẫn giữ tiêu điểm) kết hợp với **Cần chú ý** để thu hẹp bảng. Các ứng dụng đã dừng sẽ ẩn các giá trị giữ chỗ bằng 0 cho CPU, bộ nhớ, thời gian hoạt động và số lần khởi động lại; mục **Phân bổ tài nguyên** chỉ bao gồm các ứng dụng đang trực tuyến. Nếu URL trỏ đến một stack không còn tồn tại trong dự án, trang Tổng quan sẽ hiển thị cảnh báo kèm nút **Xem tất cả stack**. **Chỉ số** cũng được liên kết trực tiếp từ không gian làm việc hệ thống. Với quyền truy cập phù hợp, tên ứng dụng cục bộ sẽ mở ứng dụng đó và tên từ xa sẽ mở stack đã báo cáo về nó.

Mở rộng mục **Phân bổ tài nguyên** để so sánh sáu chỉ số CPU hoặc bộ nhớ lớn nhất trong phần đã chọn. Từ Console 0.4.13, tiêu đề và mũi tên thu gọn dùng chung một nút bật/tắt. Người dùng bàn phím có thể di chuyển tiêu điểm vào đó bằng phím Tab và bật/tắt bằng phím Enter hoặc Space. Thang đo được tính theo chỉ số lớn nhất. CPU có thể vượt quá 100% khi nhiều nhân đang được sử dụng. Khi làm mới thất bại, hệ thống sẽ chỉ rõ nguồn lỗi và giữ lại các số liệu khả dụng gần nhất. Trước lần đọc danh mục thành công đầu tiên, Console sẽ hiển thị lỗi và cung cấp nút **Thử lại**. Quá trình thăm dò định kỳ sẽ tạm dừng khi tab trình duyệt bị ẩn.

### Danh sách & chi tiết ứng dụng {#apps-list--detail}

Mở mục **Ứng dụng** trong một dự án. Mỗi hàng xác định một bản triển khai cùng với stack, trạng thái tiến trình, tình trạng quan sát được, số phiên bản (instance), PID, thời gian hoạt động, CPU và bộ nhớ của nó. Bạn có thể tìm kiếm theo tên ứng dụng hoặc tên stack, hoặc lọc theo trạng thái tiến trình. Xóa các bộ lọc đó sẽ khôi phục toàn bộ danh mục trong stack đã chọn.

Đối với ứng dụng cục bộ, **Tổng quan** hiển thị các chỉ số đo lường tiến trình, các nhóm tiến trình (process pool) đã khai báo, trạng thái dựng theo dõi (**Tắt theo dõi**, **Theo dõi chưa xác nhận**, lần thử dựng so với thế hệ đã được chấp nhận, và **Bản cập nhật thất bại gần nhất ghi nhận tại đây** sau khi khôi phục) cùng các kiểm tra tình trạng. **Nhật ký** hiển thị các bản ghi nhật ký và bộ lọc mức độ, mở trực tiếp cho runtime đã chọn và giữ nguyên các bộ lọc danh sách trước đó khi bạn quay lại. **Chỉ số** sẽ tải lịch sử khi được mở. Người vận hành có quyền tương ứng có thể khởi động ứng dụng đã dừng, khởi động lại hoặc dừng ứng dụng đang chạy, hoặc làm mới các dữ liệu quan sát. Một cơ chế bảo vệ lệnh đang chờ dùng chung trong cùng tab bao phủ cả **Ứng dụng**, trang chi tiết ứng dụng và **Cấu trúc liên kết** (giữ khóa đang xử lý theo từng handle để các lần nhấp đồng thời vào cùng một tiến trình không thể gửi trùng lặp lệnh, và yêu cầu một thế hệ khởi chạy mới — không chỉ đơn thuần là thay đổi PID — để xác nhận **Khởi động lại**); các lỗi được giới hạn phạm vi trong đúng dự án, stack và handle đó. Nếu một lệnh hết thời gian chờ hoặc mất xác nhận RPC, Console sẽ khuyến nghị kiểm tra tiến trình trước khi thử lại và làm mới danh mục thay vì kết luận chắc chắn là thất bại. Các hành động vòng đời từ xa thuộc về stack đích.

### Stack {#stacks}

**Stack** hiển thị các thẻ cho phạm vi hiện tại, bao gồm trạng thái runtime, số ứng dụng đang trực tuyến so với số lượng đã cấu hình và số lượng nút.

Mở một stack để kiểm tra runtime của nó. Phần tóm tắt hiển thị mức độ sẵn sàng, phạm vi bao phủ (bao gồm `X/Y nodes observed` khi danh mục ứng dụng chỉ mới thu thập một phần), tình trạng sao chép dữ liệu (gắn cờ `Check replication on N node(s)` khi một nút báo cáo mức độ nghiêm trọng hoặc lỗi gần nhất ngay cả khi hàng đợi hiện tại vẫn bình thường) và mọi lỗi hoặc vấn đề bảo toàn trạng thái được ghi nhận (`Not ready`). **Runtime** liệt kê các ứng dụng và hạ tầng cùng với nút bật/tắt **Chi tiết tiến trình** để thu gọn các cột PID, thời gian hoạt động và đơn phiên bản cho đến khi được yêu cầu mở. **Bản phát hành & lịch sử** tải chậm bằng chứng khởi chạy và kết quả đã ghi nhận khi tab được mở, đồng thời chỉ thăm dò trạng thái bản phát hành khi đang hoạt động. **Cấu hình** hiển thị phần khai báo và chính sách hạ tầng. Đối với người vận hành có quyền thay đổi, tab này có tên là **Cấu hình & hành động**. Các thao tác khởi động, triển khai và dừng đều đi qua quy trình rà soát và cấp quyền thông thường.

Một stack có lệnh dừng đã ký được xác nhận sẽ cung cấp tùy chọn **Tiếp tục chạy các ứng dụng đã cài đặt** cho người vận hành. Trang chi tiết hiển thị biên nhận của từng đích, các ứng dụng đã xác nhận và lý do thất bại. Sau khi khôi phục một phần hoặc gặp biên nhận cũ, **Rà soát lệnh dừng mới…** sẽ mở danh mục để thực hiện một lượt rà soát mới. Xem [Tiếp tục chạy các ứng dụng đã cài đặt](./projects.md#resume-installed-applications).

**Chẩn đoán**, trên thẻ stack hoặc trang chi tiết của nó, sẽ mở báo cáo mức độ sẵn sàng theo yêu cầu. Tính năng này tách biệt với Khởi động: nó không bao giờ cấp phát dịch vụ, khởi chạy ứng dụng, thực thi lệnh kiểm tra tình trạng container hay áp dụng migration. Chỉ báo tiến trình xuất hiện ngay lập tức; kết quả đi kèm thời điểm quan sát, từng lý do cụ thể và các hành động tiếp theo. **Cần chú ý** sẽ ẩn các kiểm tra đã được xác minh. Khi làm mới thất bại, hệ thống giữ lại báo cáo trước đó và đánh dấu là dữ liệu cũ.

Báo cáo phân biệt rõ giữa **Đã xác minh**, **Thay đổi dự kiến**, **Bị chặn** và **Chưa xác minh**. Một container PostgreSQL chưa tồn tại có thể được xem là một hạng mục dự kiến tạo mới; một tên thuộc sở hữu của stack khác hoặc một cổng đang bị chiếm dụng là yếu tố gây chặn. Các image bị thiếu cần được kéo (pull) về; các named volume bị thiếu sẽ khởi tạo ở trạng thái rỗng. Các bind mount bị thiếu sẽ chặn quá trình khởi động thay vì bị coi là một thư mục cấu hình rỗng có thể sử dụng được.

Chẩn đoán chỉ đọc sử dụng các khai báo khởi tạo (bootstrap declaration) đã lưu và cấu hình tĩnh hiện tại của ứng dụng. Các khai báo bị thiếu hoặc đã thay đổi sẽ giữ trạng thái chưa xác minh. Quản trị viên có thể sử dụng **Làm mới khai báo…** để nhập tường minh mã nguồn dự án đáng tin cậy trong các tiến trình cô lập, sau đó thực hiện lại chẩn đoán. Đây là một quyền độc lập với quyền xem báo cáo.

Phiên bản triển khai đầu tiên kiểm tra các điều kiện tiên quyết của Docker cục bộ. Đối với các stack từ xa, nó xác thực cấu hình và vị trí phân bổ nhưng giữ nguyên trạng thái chưa xác minh đối với các điều kiện tiên quyết trên máy chủ đích; nó không bao giờ dùng Docker của máy trạm hiện tại làm bằng chứng cho một nút từ xa. Hãy sử dụng công cụ chẩn đoán Nút và lệnh `omnitron infra inspect project/stack` để thu thập thêm bằng chứng RPC và dịch vụ máy chủ bổ sung. Thông tin xác thực cơ sở dữ liệu, lược đồ (schema), migration và việc ứng dụng khởi động thành công nằm ngoài phạm vi kiểm tra này.

Tỷ lệ stack và ứng dụng lần lượt biểu thị **đang chạy / đã cấu hình** và **đang trực tuyến / bản triển khai đã cấu hình**. Một dự án có một stack từ xa đang chạy và một stack cục bộ đã dừng sẽ hiển thị `1/2 stacks`, và sáu ứng dụng được khai báo trong cả hai stack sẽ hiển thị `6/12 apps`. Nếu chỉ chọn stack cục bộ, tỷ lệ sẽ là `0/1` và `0/6`. Chân trang và bảng điều khiển đọc thông tin stack và ứng dụng từ cùng một phản hồi danh mục; các phản hồi đến muộn không thể ghi đè bộ đếm của không gian làm việc khác. Các lần quan sát thất bại vẫn giữ nguyên số đếm kèm dấu hiệu dữ liệu cũ. Menu không gian làm việc hiển thị tổng số stack đã cấu hình đối với các dự án không hoạt động thay vì hiển thị trạng thái chưa được quan sát như thể đang chạy trực tiếp.

Thẻ bản phát hành của một stack cục bộ gắn nhãn lựa chọn bền vững là **Bản phát hành cho lần khởi động tiếp theo**. Mở **Triển khai bản phát hành…** để kiểm tra một bản phát hành. **Chuẩn bị bản phát hành** sẽ xác minh các tệp của nó trước khung thời gian bảo trì. Nếu các khai báo của bản ứng viên bị thiếu hoặc cũ, quản trị viên có thể chọn **Cập nhật khai báo…** cho bản phát hành và stack đó. Hộp thoại sẽ kiểm tra lại điều kiện tiếp nhận sau khi thu thập xong. **Kiểm tra stack** sẽ mở đích đến khi các tiến trình hiện tại của nó bắt buộc phải dừng lại.
Sau khi lệnh dừng được xác nhận, **Triển khai** sẽ khởi chạy mã nguồn đã chọn. Để ngăn chặn việc khởi động trùng lặp hoặc thử lại ngoài ý muốn khi một lệnh khởi động đang được thực thi, hộp thoại triển khai bản phát hành kết hợp một tham chiếu điều phối đồng bộ (synchronous dispatch ref) với một dấu đánh dấu `sessionStorage` theo từng tab và từng người vận hành (`omnitron.submitted.*`), đồng thời hiển thị bộ đếm thời gian trôi qua trực tiếp (`role="timer"` với `aria-live="off"`, thông báo các giai đoạn chưa chắc chắn thông qua `aria-valuetext`). Khi một lần khởi động trả về `outcome.state === 'unconfirmed'`, hộp thoại sẽ ghi lại một `DeploymentObservation` gắn với chuỗi 64 ký tự hex `review.digest`, `nodeId`, `releaseId`, `rollbackRelease`, `recoveryRunId` và `manifestSha256`, thăm dò trạng thái stack mỗi 5 giây và cung cấp nút **Kiểm tra trạng thái khởi chạy** để xác minh stack đang chạy mà không gửi lại lệnh khởi động. **Sử dụng cây làm việc…** xuất hiện trên các stack cục bộ đã dừng cho phép khởi chạy từ mã nguồn. Tùy chọn này khởi động stack từ thư mục đã đăng ký của nó và thay đổi lựa chọn cho các lần khởi động lại sau này.

Trong **Rà soát lệnh dừng…**, bật **Giữ lại hạ tầng** để chỉ dừng các ứng dụng. Nút xác nhận sẽ đổi thành **Dừng ứng dụng**, và danh mục sẽ gắn nhãn các tài nguyên được giữ lại là **Container được giữ lại**. Khi tùy chọn này tắt, **Dừng stack** sẽ xóa các tài nguyên được liệt kê trong mục **Container cần xóa** sau khi ứng dụng thoát. Việc chuyển đổi chế độ sẽ hủy bỏ lượt rà soát trước đó và lấy một digest mới; nút xác nhận sẽ bị vô hiệu hóa trong khi lượt rà soát thay thế đang tải, chưa hoàn tất hoặc không được controller hỗ trợ. Người xem có thể kiểm tra cùng danh mục đó nhưng không thể thực thi bất kỳ lệnh dừng nào. Các container được giữ lại vẫn hiển thị trong phần chẩn đoán runtime ngay cả khi trạng thái ứng dụng là **Đã dừng**. Cả hai chế độ đều không xóa bản phát hành đã chọn và đều vô hiệu hóa tính năng tự động chạy lại ứng dụng cho đến khi có lệnh khởi động tường minh.

ID đã chọn thể hiện ý định khởi chạy. Tình trạng ứng dụng hiện tại và mọi bằng chứng bản phát hành từ trình sở hữu (owner) mới mô tả quá trình thực thi thực tế. Chỉ riêng bản ghi chuyển giao hoặc ID đã chọn không thể khẳng định rằng mọi tiến trình đang chạy đều đã nạp bản phát hành đó. Xem [Ghim một stack cục bộ](./releases.md#pin-a-local-stack) để biết ranh giới giữa CLI và khôi phục dữ liệu.

### Nhật ký {#logs}

Trình xem toàn cục bao gồm cả nhật ký ứng dụng cục bộ và nhật ký được sao chép. Hãy chọn một mã định danh ứng dụng chính xác và, tùy chọn, một node từ xa đã đăng ký. Mặc định vẫn là nhật ký của daemon; chọn **Tất cả ứng dụng** sẽ bỏ bộ lọc ứng dụng đó.

**Node → Chẩn đoán → Đang chạy trên node này → Nhật ký** sẽ chuyển cả ứng dụng lẫn node trong registry vào `/logs?app=…&node=…`. Cách này hoạt động ngay cả với những ứng dụng có dự án production chưa được đăng ký trên máy cục bộ. Cũng trong phần chẩn đoán đó, hệ thống hiển thị kết luận tình trạng và từng mục kiểm tra riêng lẻ của mỗi ứng dụng, tách biệt khỏi trạng thái tiến trình: một tiến trình đang trực tuyến vẫn có thể có hàng đợi thư không ổn định.

Phần chẩn đoán báo cáo riêng biệt lớp truyền tải RPC, xác thực, độ mới của heartbeat và thời gian thử lại khỏi tồn đọng sao chép và các xác nhận đã nhận. Lỗi đọc vẫn giữ nguyên nguyên nhân thay vì hiển thị như một hàng đợi trống hoặc một node chưa được kiểm tra. Các lần sửa chữa lịch sử hiển thị tách biệt số lượng đã xác minh và số lượng đã khôi phục; nhật ký đối soát không đọc được vẫn được giữ ở mức cảnh báo. Cách diễn giải tương tự cũng có sẵn thông qua `omnitron node check <id>`; xem [chẩn đoán vận hành](./diagnostics.md#rpc-connection-and-replication).

Phần chẩn đoán tách biệt kênh sao chép khỏi bộ chuyển tiếp telemetry tùy chọn. Mọi node đã cập nhật đều cung cấp quan sát về bộ chuyển tiếp của nó: một controller có thể báo cáo bộ tổng hợp cơ sở dữ liệu cục bộ; một worker báo cáo rõ ràng là **không áp dụng** và trỏ tới cơ chế sao chép bền vững. Endpoint bị thiếu trên backend cũ hơn vẫn ở trạng thái **không khả dụng**, tương tự như các lỗi xác thực và kết nối. CLI và Console diễn giải cùng một giao ước; việc thiếu dữ liệu không bao giờ bị suy diễn thành trạng thái khỏe mạnh hay chỉ số không mất mát.

Chế độ trực tiếp thăm dò định kỳ `OmnitronLogs.streamLogs`; các khoảng thời gian và các trang cũ hơn sử dụng `queryLogs`. Cả hai đều áp dụng cùng các bộ lọc node, ứng dụng, mức độ và nhãn. Phân trang lịch sử cố định cả hai cận `from` và `to` và đọc lại hàng ranh giới trên mỗi trang; nếu lịch sử dịch chuyển bên dưới con trỏ, Console sẽ nhắc bạn làm mới thay vì bỏ sót hoặc lặp lại mục ghi. Thao tác xóa bộ lọc vẫn giữ nguyên các tham số URL của dự án và stack đã chọn. Ô tìm kiếm ứng dụng, node và thông điệp vẫn luôn hiển thị. **Bộ lọc** mở rộng phần chọn nhãn, mức độ, khoảng thời gian và lệnh CLI có thể sao chép; bộ đếm của nó hiển thị số nhóm bộ lọc nâng cao đang hoạt động ngay cả khi đang thu gọn. Thu gọn bảng này không đặt lại truy vấn. Trên màn hình hẹp, thông điệp nằm trên một dòng riêng và có thể mở rộng bằng phím Enter, Space hoặc con trỏ, kể cả các mục không có siêu dữ liệu có cấu trúc. Màu sắc chữ và mức độ nghiêm trọng tuân theo giao diện sáng hoặc tối đang dùng.
Tính năng tìm kiếm khớp chính xác chuỗi văn bản thông điệp nguyên văn trong các bản ghi đã lưu. Bộ lọc mức độ khớp chính xác từng mức đã chọn ở cả chế độ xem trực tiếp lẫn lịch sử. Chọn `unknown` để tìm các thông điệp mà nguồn phát không cung cấp mức độ nghiêm trọng có thể nhận diện được. Để lọc tương tự trên một node từ xa, hãy dùng `omnitron logs <app> --node <node> --level unknown`. Bộ lọc CLI theo thứ bậc như `--level warn` cũng bao gồm các mức độ nghiêm trọng cao hơn. Mở rộng một hàng để kiểm tra node nguồn, siêu dữ liệu có cấu trúc và—khi có `traceId`—nhảy thẳng tới trace phân tán đó trong **Truy vết** mà không làm mất bộ lọc nhật ký của bạn.

Nút sao chép cung cấp lệnh `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` cho phạm vi ứng dụng/node đang chọn. Các bộ lọc tìm kiếm, mức độ và thời gian không được đưa vào lệnh cơ bản đó; tùy chọn `--grep` của CLI là một biểu thức chính quy. Dùng **Xóa bộ lọc** để xóa các bộ lọc nhật ký đang bật mà không làm mất không gian làm việc đã chọn.

Quản trị viên có vai trò bao gồm `OmnitronTelemetry.previewReset` và `OmnitronTelemetry.resetHistory` cũng sẽ thấy **Đặt lại lịch sử** trên trang **Nhật ký**. Hộp thoại xác nhận sử dụng `ReviewDialog` của Prism với cụm từ xác nhận phải nhập tay (`RESET LOGS` hoặc `RESET BOTH`) và cung cấp nút **Kiểm tra bản ghi kiểm toán** nếu phản hồi xác nhận bị thất lạc, khớp với [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Chỉ số {#metrics}

**Chỉ số** sử dụng biểu đồ của Prism cho CPU và bộ nhớ thường trú, với các cửa sổ thời gian 5 phút, 15 phút và 1 giờ. Các bucket tương ứng là giá trị trung bình 10 giây, 30 giây và 1 phút. Nhãn thời gian dùng múi giờ cục bộ của trình duyệt; giá trị byte dùng đơn vị nhị phân (KiB, MiB, GiB). CPU không bị giới hạn ở mức 100%.

Trong không gian làm việc hệ thống, các thẻ tóm tắt tiến trình của controller. Trong một dự án, chúng đếm các ứng dụng thuộc các stack đã chọn, sử dụng cùng danh mục kiểm kê với **Ứng dụng**. Dữ liệu lịch sử giữ nguyên danh tính của chỉ số, ứng dụng và node báo cáo. Bí danh stack từ xa được phân giải từ các bản triển khai stack và node registry; ứng dụng trùng tên trên máy khác sẽ không được tính vào. Tổng theo ứng dụng là mặc định; các đường của tiến trình con chỉ hiển thị khi chọn thêm và không được cộng gộp vào tổng của tiến trình cha.

- Chọn một chip chuỗi dữ liệu bằng con trỏ hoặc bàn phím để ẩn/hiện nó, và so sánh trực tiếp các nguồn CPU và bộ nhớ đã gắn nhãn (bao gồm các số liệu rút gọn dễ tiếp cận trên màn hình di động).
- **Dữ liệu** mở ra một bảng có thể cuộn bằng bàn phím gồm giá trị mới nhất, trung bình, đỉnh, số lượng mẫu và thời điểm lấy mẫu cuối cùng. Giá trị trung bình và đỉnh phản ánh các bucket được trả về, không phải cực trị ở mức sự kiện thô.
- Các bucket bị thiếu sẽ làm ngắt đoạn đường biểu đồ. Một cửa sổ trống và một truy vấn thất bại có trạng thái khác nhau; các lần làm mới thất bại vẫn giữ lại biểu đồ trước đó kèm theo cảnh báo hiển thị rõ ràng. Chẩn đoán lưu trữ cũng tách biệt việc điều tiết lưu trữ có chủ đích khi đĩa chịu áp lực (`sampledOut`, hiển thị trong chi tiết trạng thái mà không kèm cảnh báo) khỏi tình trạng mất dữ liệu do tràn bộ đệm (`droppedSamples`).
- **Trực tiếp** điều khiển chu kỳ thăm dò 10 giây. Nút làm mới thủ công vẫn khả dụng. Việc thay đổi phạm vi hoặc cửa sổ thời gian sẽ tải lựa chọn đó một lần ngay cả khi chế độ Trực tiếp đang tạm dừng.
- Việc tiếp nhận nhật ký được định nghĩa rõ ràng là ở phạm vi toàn daemon. Bảng **Kho nhật ký** tùy chọn hiển thị số lượng tích lũy cho tất cả dự án, độc lập với cửa sổ thời gian đã chọn. Quá trình quét kho lưu trữ của nó chỉ chạy khi bảng đang mở rộng, tự động tối đa mỗi phút một lần.
- Quản trị viên có quyền `OmnitronTelemetry.previewReset` và `OmnitronTelemetry.resetHistory` có thể mở **Đặt lại lịch sử** từ **Chỉ số** để xem trước và cắt gọn lịch sử chỉ số của controller (`RESET METRICS` hoặc `RESET BOTH` trong `ReviewDialog`), với nút **Kiểm tra bản ghi kiểm toán** khả dụng nếu không rõ kết quả phản hồi.

Sử dụng [Trình tạo bảng điều khiển](#dashboard-builder) trong cả hai không gian làm việc để tạo các bảng hiển thị. **Chỉ số** và **Trình tạo bảng điều khiển** dùng chung một trình đọc lịch sử duy nhất, vì vậy việc thay đổi khoảng thời gian không tải lại danh mục tiến trình, số lượng nhật ký hay trạng thái lưu trữ.

### Cấu trúc liên kết {#topology}

Tác vụ **Không gian làm việc** mở [trình chỉnh sửa đích triển khai](./topology.md): các bản nháp có phiên bản, kiểm tra hợp lệ vị trí đặt, bảng **Sức chứa bản sao** (kèm **Thêm bản sao vào bản nháp** khi `capacity` của stack được khai báo), bằng chứng kết nối và phê duyệt sau rà soát. Các đích đã được chấp nhận tách biệt khỏi cấu hình triển khai và khởi động lại; các bước di chuyển khi chạy thực tế không do trình chỉnh sửa này thực thi.

`/topology` là sơ đồ triển khai được xây dựng từ `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` và `OmnitronInfra.listContainers`. Nó hiển thị các máy chủ, ứng dụng, dịch vụ đã cấp phát và gateway của stack đang chọn. Các cạnh nối biểu diễn quyền sở hữu hoặc phụ thuộc dịch vụ đã khai báo, không phải lưu lượng mạng quan sát được. Dữ liệu đọc chưa đầy đủ sẽ được gắn nhãn rõ ràng.

Đồ thị mở ra ở tỷ lệ dễ đọc (100% khi một thẻ vừa khung), thay vì thu nhỏ toàn bộ các bản triển khai vào cửa sổ. Các thẻ Prism gọn nhẹ hiển thị tên, trạng thái và các chỉ số chính; danh sách tiến trình, mã định danh image và cấu hình đầy đủ nằm trong trình kiểm tra chi tiết. Đồ thị phụ thuộc sử dụng các làn bên tiêu thụ/bên cung cấp với rãnh đi tuyến rõ ràng; trên màn hình hẹp chúng chuyển thành một cột. Các đồ thị không có bằng chứng phụ thuộc sử dụng dạng lưới gọn. Trình kiểm tra Kết nối giải thích bằng chứng cho từng liên kết.

Thanh công cụ cung cấp tìm kiếm node, chế độ xem đồ thị và danh sách, thu phóng, khóa vị trí, toàn màn hình và làm mới. **Vừa đồ thị** hiển thị toàn bộ các node. Nhấp vào tỷ lệ phần trăm để quay lại tỷ lệ dễ đọc. Kéo vùng vẽ để di chuyển, chụm tay để thu phóng, hoặc giữ Ctrl/Command khi cuộn chuột để thu phóng. Khi vùng vẽ đang được tiêu điểm, các phím mũi tên dùng để di chuyển, `+` và `-` để thu phóng, `0` để thu vừa đồ thị và `1` để khôi phục chế độ xem dễ đọc. Bản đồ thu nhỏ có phần lề quanh khung nhìn và xuất hiện khi vùng vẽ đủ không gian, kể cả khi trình kiểm tra chi tiết đang mở.

Kéo một thẻ để thay đổi vị trí của nó. Một thẻ đang được chọn tiêu điểm sẽ di chuyển bằng các phím mũi tên. Giữ Shift để di chuyển xa hơn. **Khóa vị trí node** ngăn việc dịch chuyển ngoài ý muốn. Vị trí sắp đặt được lưu giữ qua các lần thăm dò và tải lại trang trong trình duyệt này cho dự án và stack đang chọn. **Sắp xếp các node** xóa các vị trí đã đặt đó và khôi phục bố cục thích ứng. Tìm kiếm hoặc chọn một node sẽ đưa nó vào vùng nhìn ở tỷ lệ dễ đọc. Di chuyển thẻ chỉ thay đổi vị trí của nó trên bản đồ.

Các liên kết đã khai báo sử dụng các cổng riêng biệt và uốn vòng qua các thẻ nằm chắn giữa. Các phụ thuộc dùng chung sử dụng các đường dẫn riêng. Kết nối giữa các thẻ trong cùng một cột sử dụng khoảng trống bên cạnh chúng. Vùng vẽ rộng đặt các nhóm triển khai cạnh nhau. Màn hình hẹp hiển thị một cột. Chọn một node để làm nổi bật các liên kết trực tiếp của nó hoặc chọn **Tập trung liên kết** để tách riêng chúng. Mở **Kết nối** để xem bằng chứng đã ghi nhận. Nếu một thẻ che khuất tuyến đường nối, mối quan hệ của nó vẫn có sẵn trong danh sách này.

Chọn một node sẽ mở trình kiểm tra chi tiết bên cạnh đồ thị trên cửa sổ rộng và dạng trang trượt modal trên cửa sổ hẹp. Các tab Prism cung cấp các mục hiện có gồm tổng quan, kết nối, cấu hình, chỉ số và nhật ký. Lịch sử CPU/bộ nhớ cho ứng dụng cục bộ đến từ dịch vụ chỉ số, không phải từ mẫu dữ liệu tự tạo khi ngăn kéo mở ra. Các số liệu cập nhật theo chu kỳ thăm dò; thay đổi phạm vi sẽ xóa lựa chọn cũ. Dung lượng máy chủ không xác định sẽ không được vẽ thành đồng hồ đo. Các điều khiển vòng đời cục bộ tuân theo quyền hạn của Console; ứng dụng từ xa vẫn được quản lý thông qua stack sở hữu chúng.

### Container {#containers}

`/containers` trong không gian làm việc Omnitron hiển thị danh mục kiểm kê Docker của controller này, bao gồm các container thuộc mặt phẳng điều khiển và các container chưa được gán. Trong một dự án, **Tất cả stack** hiển thị các container cục bộ thuộc sở hữu của dự án đó và các liên kết đến những stack từ xa của nó. Việc chọn một stack cục bộ sẽ thu hẹp bảng theo các nhãn sở hữu đã đăng ký của stack đó. **Tổng cục bộ** đếm số hàng trong phạm vi đó.

Chọn một stack từ xa hoặc stack cụm sẽ hiển thị hạ tầng chỉ đọc được nhóm theo node, với cùng các quan sát như trang chi tiết stack. Mỗi hàng khả dụng hiển thị dịch vụ và container, kèm theo các cổng, vòng đời, tình trạng sức khỏe và thiết lập đã báo cáo. Một node có thể báo cáo danh mục kiểm kê trống. Danh mục kiểm kê không khả dụng sẽ hiển thị mức độ bao phủ và mọi lý do được báo cáo. Mở rộng **Dịch vụ đã cấu hình** để kiểm tra các khai báo mà trạng thái thực thi vẫn chưa được quan sát.

Việc truy cập trực tiếp sẽ tải các vị trí stack còn thiếu thông qua kho dự án dùng chung. Các vị trí chưa biết hiển thị trạng thái đang tải; các lần đọc thất bại giải thích lỗi và cung cấp nút Thử lại. Trang không bao giờ coi siêu dữ liệu stack không khả dụng là bằng chứng cho thấy không có stack từ xa nào tồn tại. Thanh trạng thái phụ trách việc làm mới liên tục, và các trình đọc đồng thời dùng chung một yêu cầu.

Danh mục kiểm kê hiển thị trạng thái quan sát được, image, tình trạng sức khỏe, các cổng đã công bố và phạm vi. **Chưa báo cáo** không đồng nghĩa với tình trạng khỏe mạnh, và **Chưa sẵn sàng** kiểm tra probe container gốc mới nhất (`probeIssue`) độc lập với trạng thái sức khỏe tổng hợp của Docker. Mở **Kiểm tra dung lượng** để xem phần dự phòng volume của máy chủ, giới hạn ghi MinIO (kèm cơ chế bảo vệ ảnh chụp hết hạn để các ước tính cũ không thể bị dùng lại) và các phần đặt trước theo lô lưu trữ đang hoạt động hoặc tạm dừng. Có thể xem nhật ký ngay từ một hàng. Các thao tác khởi động, dừng, gỡ bỏ và tải nhật ký đều gắn chặt từng thay đổi với Docker ID chính xác của container đang xem xét (`expectedContainerId`), hiển thị tiến trình trên container bị ảnh hưởng, đối soát các phản hồi chưa được xác nhận qua các lần làm mới và ngăn các thao tác trùng lặp đồng thời để một cú nhấp cũ không thể tác động lên container đã được tạo lại. Sau một yêu cầu vòng đời, Console làm mới danh mục kiểm kê quan sát được trước khi bật lại tác vụ khác. Lỗi hết thời gian chờ hoặc mất kết nối RPC có nghĩa là không có xác nhận phản hồi: thao tác đó có thể đã hoàn tất rồi. Console hiển thị sự không chắc chắn đó và không bao giờ tự động phát lại thay đổi. Nếu việc làm mới cũng thất bại, bảng sẽ giữ lại danh mục kiểm kê gần nhất kèm một lỗi đọc riêng biệt; hãy kiểm tra trạng thái hiện tại trước khi thử lại. Các lỗi khác giữ nguyên lý do đã báo cáo. Các tác vụ vòng đời vẫn tuân theo vai trò và quyền sở hữu. Chỉ báo **Chỉ đọc** giải thích các giới hạn của cụm hoặc nền tảng; hãy đưa tiêu điểm vào đó để xem lý do.

### Triển khai {#deployments}

Mở **Deployments** trong không gian làm việc hệ thống để xem các lượt truyền tải và các lần khởi chạy đã được ghi nhận trên khắp các dự án. Chọn một dự án hoặc stack để thu hẹp bảng dữ liệu. Một stack đã được ghi nhận với chủ sở hữu xác định sẽ liên kết tới stack của dự án đó. Mở **Stacks** để kiểm tra trạng thái hiện tại, **Releases** để chọn bản dựng, hoặc **Audit** để xem toàn bộ lịch sử sự kiện.

Bảng mặc định hiển thị lần khởi chạy được ghi nhận gần nhất cho mỗi stack, bao gồm nguồn, tác nhân thực hiện và bản phát hành khi được ghi nhận. Thông tin này không chứng minh những gì đang chạy ở hiện tại. Bảng ứng dụng kế thừa riêng biệt lưu giữ các bản ghi cũ hơn, nơi các nhãn phiên bản được yêu cầu và trạng thái thành công trước đây không xác lập một lần triển khai artifact. Đường dẫn thay đổi cũ của nó đã bị vô hiệu hóa cả trong RPC lẫn Console; hãy sử dụng quy trình release/stack để triển khai hoặc quay về bản phát hành trước đó.

Các quan sát truyền tải đi theo dự án và stack đã chọn, bao gồm cả các cấu hình đã nhập. Mỗi hàng hiển thị node, ứng dụng, pha cuối cùng và thông điệp chẩn đoán. **Transfer details** hiển thị ID thao tác, thời điểm quan sát và bất kỳ ID bản phát hành nào. Một quan sát cũ hoặc bị gián đoạn sẽ cho thấy trạng thái hoàn tất là chưa xác định. Các controller phiên bản trước có thể trả về các quan sát chưa được gán nguồn, được hiển thị trong một danh sách có thể mở rộng riêng biệt. Trang chỉ yêu cầu các chế độ xem được cấp phép cho người dùng hiện tại. CLI cũng cung cấp các quan sát tương tự thông qua `omnitron stack progress`.

### Cảnh báo {#alerts}

Mở **Alerts** trên thanh điều hướng toàn cục để xem cảnh báo trên tất cả các không gian làm việc. Khi thanh trạng thái hiển thị số lượng cảnh báo đang kích hoạt, hãy chọn vào đó để đi thẳng tới **Active Alerts** tại `/alerts#firing`. Thao tác này cũng hoạt động từ không gian làm việc của một dự án. Liên kết trên thanh trạng thái yêu cầu quyền đọc tóm tắt cảnh báo, cảnh báo đang hoạt động và quy tắc.

Thông báo trên desktop và âm thanh sử dụng quyền đọc cảnh báo đang hoạt động. Lần đọc thành công đầu tiên sẽ ghi nhận những gì đang kích hoạt sẵn. Các cảnh báo tiếp theo ở mức độ nghiêm trọng bằng hoặc cao hơn mức đã chọn trong **Settings** có thể thông báo cho bạn từ bất kỳ trang nào, kể cả từ một tab đang chạy nền. Việc thu hồi quyền truy cập hoặc đăng xuất sẽ hủy bỏ các lượt đọc đang chờ. Một phiên mới được cấp quyền sẽ bắt đầu với danh sách cảnh báo đang hoạt động của riêng nó.

Danh sách đang hoạt động hiển thị tối đa 100 cảnh báo đang kích hoạt gần nhất, kèm theo mức độ nghiêm trọng, thông điệp và thời điểm kích hoạt. Một cảnh báo đã được xác nhận vẫn nằm trong danh sách cho đến khi được giải quyết. Nếu các cảnh báo tự hết trước khi bạn mở liên kết, mục này sẽ hiển thị rằng không có cảnh báo nào đang hoạt động. Việc xác nhận cảnh báo và chỉnh sửa quy tắc của nó đều yêu cầu quyền tương ứng; các thao tác cập nhật và xóa quy tắc truyền vào `expectedRevision` theo cơ chế khóa lạc quan để các chỉnh sửa đồng thời thất bại một cách rõ ràng thay vì âm thầm ghi đè lên nhau.

Ngăn kéo **Notifications** hợp nhất (được xây dựng bằng `NotificationCenter` của Prism) kết hợp thông báo cảnh báo và thông báo luồng công việc vào một nguồn cấp dữ liệu duy nhất và đồng bộ hóa trạng thái đã đọc riêng tư theo từng tài khoản giữa các tab thông qua `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` và sự kiện đẩy `daemon.inbox_changed`. Các hộp thoại xem xét sử dụng `ReviewDialog` của Prism để tiêu đề và các hành động xác nhận luôn hiển thị trong khung nhìn khi cuộn qua danh sách tài nguyên dài.

### Pipeline {#pipelines}

Mở **Pipelines** để chỉnh sửa các định nghĩa và **Runs** để kiểm tra các bước của một lượt chạy đã được ghi nhận. Không gian làm việc đang chọn sẽ lọc các định nghĩa theo mục tiêu hiện tại của chúng và lọc các lượt chạy theo mục tiêu đã lưu tại thời điểm tiếp nhận; bạn có thể tìm kiếm trực tiếp các lượt chạy và kiểm tra tên tự động hóa gốc của từng lượt chạy cùng với phạm vi mục tiêu của nó. Một định nghĩa có mục tiêu nằm ở nhiều stack sẽ xuất hiện trong từng không gian làm việc tương ứng. Một biên nhận kế thừa chỉ có thông tin dự án sẽ xuất hiện dưới mục **All stacks** của dự án đó. Các lượt đọc thất bại ở những trang sau vẫn giữ nguyên giá trị `page` hiện tại trong `AdminDataTable` để nút **Previous page** luôn truy cập được. Từ một lượt chạy bị gián đoạn, hãy sử dụng **Inspect remote receipts** để kiểm tra đích đến hoặc **Continue remaining steps** để tiếp tục phần công việc đã được xem xét.

### Trace phân tán {#traces}

`/traces` là trình xem trace phân tán phạm vi hệ thống, được hỗ trợ bởi `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` và `OmnitronTraces.getServiceMap`. Việc điều hướng từ `traceId` của một mục log sẽ mở và tải trực tiếp các trace khớp trong một truy vấn duy nhất trong khi vẫn giữ nguyên ngữ cảnh điều hướng. Danh sách trace tự động thăm dò `queryTraces` mỗi 15 giây (tạm dừng khi hộp thoại chi tiết trace đang mở, kèm khả năng làm mới thủ công qua nút trên thanh công cụ hoặc phím `R`).

Lọc danh sách trace gần đây (tối đa 50 trace khớp, phân trang 10 hàng mỗi trang thông qua `AdminDataTable`) theo **Service**, **Operation** và **Min duration (ms)**, hoặc đặt lại toàn bộ bộ lọc chỉ với một cú nhấp chuột. Chọn một hàng trace sẽ mở hộp thoại modal **Trace details** hiển thị **`TraceTimeline`**, cho thấy service, operation, thanh dòng thời gian tương đối, thời lượng và nhãn trạng thái `ok` / `error` của từng span. Phía trên danh sách, mục **Service map** mặc định được thu gọn sau nút bật/tắt; khi mở rộng, nó chạy chu kỳ thăm dò `getServiceMap` 15 giây riêng biệt và lập bảng thống kê số lượng lời gọi từ nguồn tới đích, độ trễ trung bình và tỷ lệ phần trăm lỗi (được làm nổi bật bất cứ khi nào `row.errorRate > 0`).

### Các node {#nodes}

`/nodes` — danh mục các node trong đội máy. Đối với mỗi node:
- Trạng thái, hostname, dấu thời gian nhìn thấy lần cuối.
- Thanh uptime (90 ngày với các phân đoạn xanh lá/vàng/đỏ — được cung cấp bởi `getUptimeBar`).
- Thời điểm kiểm tra sức khỏe được ghi nhận gần nhất sẽ làm mới cùng trạng thái node, độc lập với quá trình tổng hợp lịch sử chậm hơn. Nếu lượt đọc lịch sử không khả dụng, hệ thống giữ lại bằng chứng gần nhất và hiển thị cảnh báo.
- Kiểm tra kết nối SSH.
- Các hành động trên từng node: rút tải, xóa, chỉnh sửa.
- Chỉnh sửa host, cổng SSH, người dùng hoặc phương thức xác thực của một node sẽ xóa mọi bản nháp thông tin xác thực SSH đã nhập và chặn nút **Save** cho đến khi một khóa trong danh sách hoặc mật khẩu được chọn tường minh cho đích mới; các khóa được phát hiện không bao giờ bị tự động chọn. Đổi tên một node vẫn giữ nguyên thông tin xác thực đã lưu. Thay thế một khóa có mã hóa yêu cầu nhập cụm mật khẩu mới hoặc đánh dấu tường minh tùy chọn xóa cụm mật khẩu đã lưu. Việc mất quyền truy cập khám phá khóa chỉ xóa các trường khóa và cụm mật khẩu.
- **Diagnose** báo cáo mức độ tham gia cụm, các ứng dụng trên node không khỏe mạnh (hết hạn các lượt kiểm tra sẵn sàng cũ thay vì hiển thị kết quả đạt cũ như hiện tại) và các thao tác người nhận do backend đó công bố; bộ lọc node không khỏe mạnh vẫn giữ tiêu điểm trong khi điều tra các chẩn đoán theo phạm vi. Bằng chứng tham gia bị thiếu từ một daemon cũ hơn sẽ được hiển thị là chưa xác định.

Trong **Nodes → Managed backend updates**, quản trị viên chọn bản dựng và thứ tự máy chủ. **Stage from controller catalog** phân phối một runtime được niêm phong tương thích tới từng máy chủ. Quá trình chuẩn bị trả về một liên kết ngay lập tức và hiển thị tiến độ thẩm định, bộ đếm thời gian trôi qua trực tiếp, các thẻ **Current at preflight**, và `preflightSelectionRevision` trong mục **Owner and rollback details**. Xem xét ứng viên, chủ sở hữu và đích khôi phục của từng máy chủ trước khi chọn **Apply reviewed plan**. Các tham số URL `?rollout=` bị lặp hoặc để trống sẽ bị từ chối kèm nút đặt lại **Latest rollout**; cơ chế bảo vệ theo từng tab bằng `sessionStorage` kết hợp bộ chặn yêu cầu đang chạy sẽ ngăn các cú nhấp trùng lặp vào plan/apply trong lúc đối soát, loại bỏ các biên nhận cũ hoặc thụt lùi (`discardSuperseded`), cung cấp các nút điều khiển **Check status** và **Follow request**, đồng thời tự động làm mới bảng node ngay khi một đợt rollout đạt tới trạng thái kết thúc. Người xem có thể mở lại biên nhận để xem phần nào đã hoàn tất và quá trình thực thi dừng ở đâu. Xem [bàn giao đội máy](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) để biết cách dàn dựng artifact, các lệnh CLI và quy trình khôi phục.

### Sao lưu {#backups}

Mở **Infrastructure → Backups** (`/backups`, phạm vi hệ thống) để kiểm tra mức độ bao phủ sao lưu, bản ghi lưu trữ và biên nhận thao tác mà không thực hiện các thay đổi dữ liệu. Trang này yêu cầu ít nhất một trong các quyền `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` hoặc `OmnitronBackups.listOperations`. Cả **Backups** (`/backups?tab=archives|operations`) lẫn **Settings** (`/settings?tab=sessions|security|notifications`) đều hỗ trợ các URL `?tab=` có thể đánh dấu trang, lịch sử Back/Forward của trình duyệt và cơ chế dự phòng theo quyền; **Settings** tải các phiên đang hoạt động theo nhu cầu. Mỗi tab tải độc lập khi mở với nút **Refresh** thủ công và ẩn các hàng trước đó nếu lượt đọc thất bại:

- **Coverage** (`getBackupStatus`): cảnh báo tạm dừng tiếp nhận hoặc thao tác chưa xác nhận, các lịch trình đã cấu hình (lần chạy tiếp theo, kết quả lượt chạy gần nhất, số lần thất bại, số lượng bị bỏ qua và loại trừ), các mục loại trừ theo lịch trình và phạm vi bao phủ theo từng stack.
- **Archives** (`listBackups`): bảng có thể tìm kiếm theo nguồn gốc, cơ sở dữ liệu, bucket hoặc ID bản lưu trữ kèm ngày UTC và kích thước, ghi chú rõ ràng các nguồn gốc cũ chưa được ghi nhận và phạm vi thân đối tượng.
- **Operations** (`listOperations`): các biên nhận sao lưu/khôi phục đang chờ xử lý và đã được xem xét, bao gồm ID thao tác và trạng thái `Reviewed · outcome still unknown`.

Các bản ghi lưu trữ và tên lịch trình hiển thị được lấy từ chỉ mục của controller; chúng không xác minh khả năng kết nối tới đích hay chứng minh mức độ sẵn sàng khôi phục. Hãy sử dụng [`omnitron backup`](./cli.md#backups) cho các thao tác thay đổi dữ liệu và khôi phục vận hành.

### Dự án {#projects}

`/projects` là sổ đăng ký dự án phạm vi hệ thống, được làm mới mỗi 15 giây khi tab đang hiển thị và được phản chiếu bởi trình chuyển đổi không gian làm việc trên thanh tiêu đề. Tìm kiếm các dự án đã đăng ký theo tên hoặc đường dẫn; mỗi thẻ hiển thị tên hiển thị của dự án và mã định danh sổ đăng ký, số lượng stack đang hoạt động trên tổng số stack đã đăng ký (tách biệt nguồn cấu hình chính và nguồn cấu hình đã nhập), đường dẫn thư mục tuyệt đối, các stack đã bật và thời gian đã đăng ký; chọn vào thẻ sẽ mở không gian làm việc của dự án đó. Các chỉnh sửa thông tin đăng ký đều có cơ chế bảo vệ chống lại các lượt xem xét cũ khi siêu dữ liệu dự án bị thay đổi đồng thời.

Các hành động khả dụng tuân theo quyền `OmnitronProject`:

- **Create project** (`reviewProjectCreation` và `createProject`) — khởi tạo khung một dự án mẫu đã qua xem xét.
- **Add existing project** (`addProject`) — đăng ký một thư mục kho mã có sẵn chứa cấu hình Omnitron (sau khi xem trước bằng `omnitron init --existing --check`).
- **Import stacks** (`importConfiguration`) — gắn các cấu hình stack trong thư mục con vào dự án đã chọn.
- **Project settings** (`updateProject`) — cập nhật đường dẫn kho mã đã đăng ký và liệt kê các cấu hình stack đã gắn.
- **Remove registration** (`removeProject`) — hủy đăng ký dự án mà không xóa bất kỳ tệp hay tài nguyên được giữ lại nào trên đĩa, đồng thời hiển thị các lý do chặn (bao gồm `runningStacks > 0`) khi thao tác gỡ bỏ bị chặn.

### Hệ thống {#system}

Mở `/system` để kiểm tra máy chủ đang chạy daemon. **Host** chọn daemon đang kết nối hoặc một node mesh đã đăng ký khi vai trò của bạn cho phép đọc từ xa. Node được chọn và tab chi tiết nằm trong URL. Mỗi bản đọc xác định máy chủ báo cáo, thời gian thu thập và thời lượng. **Live** thăm dò năm giây một lần khi tab đang hiển thị. Tạm dừng nó để so sánh các con số hoặc dùng **Refresh system snapshot** cho một lần quan sát.

Trong Omnitron 0.4.15, **Inspect storage** mở các thông số phần cứng khi máy chủ được chọn báo lỗi. Trên tab **Storage**, trạng thái phần cứng và dung lượng hệ thống tệp vẫn hiển thị độc lập. Bạn có thể xem có bao nhiêu thành viên mirror đang đồng bộ ngay cả khi hệ thống tệp vẫn còn nhiều dung lượng trống. Xem [Chẩn đoán mirror bị suy giảm](diagnostics.md#host-storage-health).

Controller yêu cầu node được chọn cung cấp snapshot của chính nó qua mesh đã xác thực. Cả hai đầu phải hỗ trợ thao tác đọc này. Nếu một node cũ hơn từ chối thông tin xác thực mesh, trang sẽ nêu tên node và quyền cần kiểm tra. Một viewer có thể chọn node. Thông tin xác thực của node chỉ có thể trả lời cho máy chủ của chính nó.

Tải CPU, bộ nhớ đã cấp phát, điểm gắn đầy nhất và thông lượng mạng dùng chung một bản tóm tắt gọn. **Overview** bao gồm thời gian hoạt động của máy chủ và daemon, bộ nhớ tiến trình, bản build được báo cáo và tải theo từng lõi có thể mở rộng. **Storage** liệt kê tất cả các điểm gắn được báo cáo theo mức sử dụng cùng số byte khả dụng của chúng. **Network** liệt kê các giao diện mạng ngoài được báo cáo với cả hai họ IP và tốc độ liên kết. Trên các peer đã cập nhật, tốc độ tổng hợp các giao diện mạng ngoài đang hoạt động ngay khi có mẫu dữ liệu. Các peer cũ hơn báo cáo phạm vi lấy mẫu mạng ban đầu của chúng.

Một snapshot không đầy đủ sẽ nêu tên từng collector bị thiếu và lý do. Một peer không khả dụng giữ lại quan sát cuối cùng của chính nó kèm cảnh báo. Chuyển đổi máy chủ sẽ xóa bản đọc trước đó. Snapshot cũ hơn 15 giây được đánh dấu là cũ (stale). Đồng hồ từ xa chạy nhanh hơn 15 giây được báo cáo riêng. CLI và các agent có thể lấy cùng snapshot đó bằng `omnitron --json system --node <id>`.

### Trình tạo Dashboard {#dashboard-builder}

Mở `/dashboard-builder`, chọn một dashboard, rồi chọn **Edit layout**. **Add panel** cho phép bạn chọn số lượng ứng dụng và tổng tài nguyên, lịch sử CPU hoặc bộ nhớ được lưu giữ, lỗi và khởi động lại, runtime của controller, hoặc các cảnh báo đang kích hoạt. Đặt tiêu đề, độ rộng và tên ứng dụng chính xác tùy chọn. Một panel ứng dụng đi theo dự án và stack đang chọn. Các panel của controller xác định rõ phạm vi của chúng.

Dùng tùy chọn của panel để chỉnh sửa, di chuyển lên trước hoặc ra sau (bao gồm cả
di chuyển trực tiếp bằng bàn phím có bảo vệ xung đột khi nhiều chỉnh sửa bố cục
diễn ra đồng thời), hoặc xóa nó. Các thao tác này đều hoạt động từ bàn phím. Các thẻ tự động sắp xếp lại thành một cột trên màn hình hẹp. Thao tác **Data** của biểu đồ mở chính xác các quan sát đằng sau nó. Biểu đồ lịch sử sử dụng các mẫu được lưu giữ với dấu thời gian gốc. Các mẫu bị thiếu sẽ để lại khoảng trống. Nguồn không khả dụng hoặc thiếu quyền sẽ hiển thị trên panel bị ảnh hưởng. Một yêu cầu cảnh báo thất bại không thể biến thành số đếm bằng không.

Khi **Live** đang tạm dừng, việc chọn nguồn dữ liệu hoặc cửa sổ lịch sử khác sẽ đọc dữ liệu đó một lần. **Refresh** yêu cầu một lần quan sát khác.

**Dashboard options → Settings** thay đổi tên, khoảng thời gian làm mới và cửa sổ lịch sử. **New dashboard** bắt đầu một bảng trống. **Duplicate** tạo một bố cục độc lập. **Export layout** và **Import layout** truyền JSON có phiên bản giữa các trình duyệt. Thao tác nhập xác thực bố cục và tạo một dashboard riêng biệt. Các chỉnh sửa bố cục được lưu trong trình duyệt này. Nếu bộ nhớ trình duyệt từ chối ghi, hãy xuất bố cục phiên trước khi đóng. Tài liệu chứa các định nghĩa panel và bộ lọc. Số liệu đo và quyền đến từ Console tiếp nhận.

### Cài đặt {#settings}

`/settings` sử dụng bốn tab Prism cho tài khoản đã đăng nhập và tùy chọn cảnh báo
cục bộ trên trình duyệt:

- **General** — hiển thị hồ sơ tài khoản hiện tại (tên người dùng, tên hiển thị,
  vai trò, ID người dùng) cùng với thẻ **Backend runtime** (`BackendRuntimeCard`).
- **Security** — tự đổi mật khẩu được xác thực phía client bằng
  `consolePasswordError` trước khi gọi `OmnitronAuth.changePassword`.
- **Sessions** — liệt kê các phiên đang hoạt động từ `OmnitronAuth.getActiveSessions`,
  đánh dấu phiên `current`, thu hồi từng phiên không phải phiên hiện tại qua
  `OmnitronAuth.signOut` và cung cấp **Revoke All Others** khi có nhiều hơn một
  phiên khác đang hoạt động.
- **Notifications** — các công tắc cục bộ trên trình duyệt (`localStorage`) cho thông báo
  trên màn hình (yêu cầu quyền `Notification` của trình duyệt khi bật), cảnh báo
  âm thanh và ngưỡng mức độ nghiêm trọng tối thiểu (`ALERT_SEVERITIES`: `info`,
  `warning`, `critical`).

Tùy chọn giao diện (**Light**, **Dark**, **Use system theme**) nằm trong menu
**Account** ở thanh đầu trang thay vì một tab Settings riêng.

## Luồng xác thực {#auth-flow}

```mermaid
sequenceDiagram
  participant U as User
  participant W as Webapp
  participant D as Daemon
  participant A as OmnitronAuth

  U->>W: visit /
  W->>W: AuthGuard checks token
  alt no token
    W->>U: redirect to /auth/sign-in
    U->>W: enter credentials
    W->>D: HTTP POST /netron/...
    D->>A: signIn(credentials)
    A-->>D: { token, sessionId, roles }
    D-->>W: response
    W->>W: store token<br/>redirect to /
  end
  W->>D: every subsequent call carries Authorization: Bearer ...
  D->>A: validateToken(token)
  A-->>D: claims | reject
```

Access token được giữ trong `sessionStorage` dưới khóa
`omnitron_token` (thông qua `SessionTokenStorage` của Prism). Đăng xuất
sẽ xóa khóa này và gọi `OmnitronAuth.signOut({ sessionId })`. Các phương thức
`signIn`, `validateToken`, `validateSession`, `refreshSession` và `signOut` khai báo quyền truy cập truyền tải ẩn danh. Session ID vẫn là thông tin xác thực bearer; thao tác đăng xuất đã xác thực còn kiểm tra thêm quyền sở hữu.

## RBAC trong giao diện người dùng {#rbac-in-the-ui}

Ứng dụng web sử dụng ba vai trò người dùng của daemon (`viewer`, `operator`, `admin`) thông qua `OmnitronAccess.describe()`. Phản hồi được xây dựng từ các decorator RPC và quy tắc phân quyền đang hoạt động. Không có ma trận vai trò nào được duy trì độc lập trên trình duyệt.

| Bề mặt | Hành vi |
| --- | --- |
| Điều hướng và các trang được bảo vệ | Chỉ hiển thị khi phương thức đọc nền tảng được cấp quyền (`/audit` yêu cầu cả `OmnitronAudit.available` và `OmnitronAudit.list`; `/pipelines` của dự án yêu cầu `OmnitronPipelines.listWorkspace`; `/backups` yêu cầu bất kỳ quyền đọc `OmnitronBackups` nào) |
| Điều khiển thay đổi và hộp thoại | Ẩn khi thiếu năng lực RPC tương ứng |
| Access | Hiển thị các quyền phương thức của tài khoản hiện tại; các điều khiển tài khoản quản trị viên yêu cầu quyền riêng của chúng |
| Không gian làm việc SSH | Chỉ dành cho quản trị viên, có kiểm tra phiên trực tiếp và quyền sở hữu trên mọi thao tác |
| Cài đặt | Tùy chọn tài khoản/phiên hiện tại và thay đổi mật khẩu |

`useAccess()` và `Can` sử dụng các năng lực `service.method` có kiểu; `AccessBoundary` dùng điểm vào xác thực chỉ bảo vệ của Prism. Thiếu hoặc xác minh thất bại sẽ không cấp quyền gì. Daemon thực thi kiểm tra độc lập mọi yêu cầu. Xem [Quyền truy cập Console](./access.md) để biết các giới hạn và điểm mở rộng.

## Luồng sự kiện thời gian thực {#real-time-event-flow}

Ứng dụng web sử dụng `OmnitronEvents` cho các cập nhật trực tiếp:

```mermaid
sequenceDiagram
  participant W as Webapp
  participant E as OmnitronEvents
  participant D as Daemon internals

  W->>E: subscribe({ channels: ['app.started', 'app.health_changed', 'metrics.collected', 'alert.fired'] })
  E-->>W: subscriberId
  loop while connected
    D->>E: pushEvent('app.health_changed', { name: 'api', status: 'online' })
    E-->>W: push to socket
    W->>W: update the zustand realtime store
  end
  Note over W: last consumer unmounts or sign-out
  W->>E: unsubscribe()
```

Các kênh được xác thực với `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'`, v.v. — tên không xác định trả về `400 Bad Request`), và `unsubscribe()` không nhận tham số nào vì nó giải phóng đăng ký của peer đang gọi. Console sử dụng hai giao thức truyền tải cho một Netron API. Các lời gọi có kiểu như `OmnitronLogs.queryLogs` và `OmnitronNodes.getKernelRollout` sử dụng truyền tải HTTP dưới `/netron/` (phân biệt giữa rớt kết nối truyền tải mơ hồ với lỗi đã xác nhận bằng `isLostRpcAcknowledgement` từ `@omnitron-dev/omnitron/dto/services`). Các sự kiện đẩy (push) sử dụng truyền tải WebSocket tại `/ws`. Trình duyệt xác thực Netron peer của mình và đăng ký thông qua `OmnitronEvents`.

Ứng dụng web đăng ký thông qua một `DaemonWsClient` duy nhất
(`src/netron/ws-client.ts`) cấp dữ liệu cho kho trạng thái thời gian thực dùng chung.
Thanh trạng thái giữ một đăng ký xuyên suốt Console đã xác thực,
kể cả khi truy cập trực tiếp vào Access, Files hoặc Terminal. Các đăng ký theo trang dùng chung
một kết nối; rời khỏi trang không làm ngắt kết nối thanh trạng thái.

**Live** có nghĩa là cả xác thực và đăng ký sự kiện đều đã thành công.
**Polling** có nghĩa là cơ chế đẩy không khả dụng và việc thăm dò có giới hạn cung cấp các bản cập nhật.
Giải phóng consumer cuối cùng sẽ đặt lại trạng thái kết nối ngay lập tức; một trang đã kết nối
trước đó không thể để lại chỉ báo Live bị lỗi thời. Đăng xuất và các phiên bị thu hồi
sẽ đóng các đăng ký của chúng. Những quy tắc này áp dụng cho mọi vai trò được cấp quyền.

## Chế độ build / chạy {#build--run-modes}

### Chế độ Dev {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

RPC client sử dụng `baseUrl` tương đối, nên máy chủ dev Vite
proxy tới daemon giúp nó (xem `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP của daemon) và `/ws` → truyền tải
Netron WebSocket của daemon trên `:9802`. Daemon phải đang chạy
sẵn (`omnitron up`).

Máy chủ dev cố ý nằm ở `9810`, ngoài dải `9800`–`9803`.
Trước đây nó từng yêu cầu cổng `9802` — cổng WebSocket của daemon — nên
nó không thể khởi động khi daemon mà nó kết nối tới đang chạy,
và proxy `/ws` của chính nó lại trỏ ngược về chính mình. Hãy đăng nhập bằng cùng tài khoản bạn dùng cho
bản build production — migration `001_initial_schema` khởi tạo sẵn một
người dùng `admin` với mật khẩu `admin` ở lần khởi động daemon đầu tiên, và
mật khẩu phải được đổi qua Settings → Security trước khi phơi bày ra bên ngoài. Quá trình khởi động Console lùi về loopback khi thông tin khởi tạo này vẫn đang được sử dụng. Một master sẽ từ chối đăng ký TCP/HTTP/WebSocket công khai cho đến khi bước kiểm tra thông tin xác thực xác nhận mật khẩu khởi tạo không còn được chấp nhận; nếu bước kiểm tra không khả dụng thì việc công bố cũng bị từ chối.

### Bản build Production {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Gói đã biên dịch nằm trong `webapp/dist/`. Nó **không** được phục vụ
trực tiếp bởi daemon — `omnitron webapp start` khởi chạy một
container `omnitron-nginx` gắn `dist/`, phục vụ nó trên
`:9800`, và reverse-proxy `/netron/*` tới trình lắng nghe HTTP của daemon
(`:9801`) và `/ws` tới truyền tải WebSocket của nó (`:9802`).

Một container nginx đang chạy có thể đọc trực tiếp thư mục này. Để kiểm thử
trong khi Console đang phục vụ lưu lượng, hãy dùng [bản build cô lập](#publishing-console-updates)
từ thư mục gốc của kho Omni. Thư mục đầu ra phải là thư mục mới.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Hãy kích hoạt đồng thời backend và frontend khi một thay đổi bổ sung các dịch vụ RPC.
`OmnitronAccess` và `OmnitronTerminal` được đăng ký trong quá trình khởi động master;
chỉ sao chép tài nguyên trình duyệt sẽ không thể kích hoạt chúng. Lên kế hoạch khởi động lại daemon xoay quanh
các workload được giám sát, xác minh các dịch vụ mới qua CLI, rồi chuyển đổi
tài nguyên được phục vụ. Giữ lại bản frontend trước đó để có thể quay lui (rollback).

Trước khi khởi động lại, hãy ghi lại trạng thái của từng ứng dụng và trạng thái tiến trình con,
không chỉ số lượng đang trực tuyến tổng hợp. Kiểm tra xem các tệp thực thi native vẫn tồn tại,
đồ thị phụ thuộc đã cài đặt phân giải đúng instance Titan dự kiến, và
các kiểm tra runtime bất biến đều đạt. Các tiến trình chạy lâu có thể vẫn khỏe mạnh
ngay cả sau khi các phần phụ thuộc trên đĩa của chúng đã trở nên không tương thích với một lần khởi động mới.

Giữ lại backend, frontend, cấu hình, snapshot cơ sở dữ liệu nhất quán,
lockfile và các artifact phụ thuộc thực tế trước đó. Chỉ riêng một bản sửa đổi mã nguồn hoặc
bảng kê mã băm không thể tái tạo lại một runtime liên kết phát triển chưa được lưu trữ.
Đừng thay thế mã băm toàn vẹn cũ của một thử nghiệm để tiếp nhận các phần phụ thuộc mới;
hãy đăng ký một bản tiếp nối riêng biệt và giữ lại các kết quả trước đó của nó.

Sau khi kích hoạt, hãy xác minh quyền hiệu lực bằng `omnitron access show`,
so sánh mọi tiến trình đang chạy trước đó với mốc cơ sở, và kiểm tra sức khỏe ứng dụng
bên cạnh trạng thái tiến trình. Thử nghiệm các góc nhìn admin, operator và viewer,
thao tác thu hồi phiên và một kết nối SSH được xác minh độc lập. Xác minh rằng
các thay đổi về độ tin cậy và sự kiện vòng đời terminal xuất hiện trong Audit. Xóa các tài khoản
thử nghiệm tạm thời và đóng các shell thử nghiệm sau khi xác minh.

### Mở ứng dụng web {#open-the-webapp}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron webapp build` | Biên dịch gói (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Khởi động container `omnitron-nginx` phục vụ tệp tĩnh + gateway (`-f`/`--force` tạo lại container) |
| `omnitron webapp stop` | Dừng và xóa container nginx |
| `omnitron webapp status` | Báo cáo xem container console có đang chạy / khỏe mạnh hay không |
| `omnitron webapp open` | Mở ứng dụng web đang chạy trong trình duyệt hệ thống (khởi động nó trước nếu đang dừng) |

Tất cả các lệnh vòng đời của Console đều hỗ trợ `--json` với một kết quả có cấu trúc và
không có văn bản tiến trình. Một thao tác tiếp theo bị lỗi sau khi khởi động thành công được báo cáo là
`outcome: "applied"`, thay vì ngụ ý rằng Console đã bị dừng lại.
Dùng `omnitron --json webapp status` để kiểm tra trạng thái container được quan sát;
xem [Đầu ra CLI và kết quả vòng đời](./cli.md#webapp-console-ui).

## Bộ chuyển đổi dự án {#project-switcher}

Thanh tiêu đề hiển thị không gian làm việc được đặt tên theo URL hiện tại. Sử dụng menu không gian làm việc để truy cập lại một dự án. Khi mở một liên kết đến dự án khác, bạn sẽ được đưa đến chủ sở hữu của tài nguyên đó, ngay cả khi mở trong tab mới. Nút Quay lại (Back) của trình duyệt sẽ đưa bạn trở về địa chỉ trước đó cùng bộ lọc stack của nó.

## Dữ liệu trống và không khả dụng {#empty--error-states}

Danh mục kiểm kê đã hoàn tất với không mục nào sẽ hiển thị trạng thái trống. Lỗi đọc ban đầu sẽ hiển thị thông báo lỗi và hành động thử lại. Khi làm mới thất bại sau một lần thành công trước đó, các trang giữ lại kết quả quan sát cuối cùng sẽ gắn nhãn dữ liệu đó là đã cũ (stale). Việc từ chối quyền truy cập sẽ xóa các giá trị đọc được bảo vệ trong chế độ xem bị ảnh hưởng. Một phản hồi đến muộn từ chế độ xem trước đó không thể điền lại dữ liệu cho nó. Hãy kiểm tra không gian làm việc hiện tại và quyền hạn trước khi thử lại.

## Đặc điểm hiệu năng {#performance-characteristics}

- **Tách mã (Code-splitting)** — mỗi trang được bọc bằng `React.lazy`.
- **HMR** — Vite + SWC; tức thì trong môi trường phát triển.
- **Thăm dò (Polling) + đẩy (push)** — các trang thăm dò daemon theo chu kỳ và kho lưu trữ thời gian thực `zustand` dùng chung sẽ áp dụng các sự kiện được đẩy xuống; không có lớp bộ nhớ đệm TanStack/React Query. `usePolledResource` và `usePollingEffect` ràng buộc việc thăm dò trong `useLayoutEffect` (chỉ cập nhật các tham chiếu callback sau các lần render đã được commit) để React `<Suspense>` ngắt bộ đếm thời gian và tạm dừng các lượt đọc nền khi một chế độ xem bị tạm ngưng hoặc ẩn đi, đồng thời các trình đọc danh mục đã được gắn (mounted) vẫn khả dụng trong các lần thăm dò ở pha bố cục (layout-phase).
- **WebSocket** cho các trình đăng ký `OmnitronEvents` — một socket `DaemonWsClient` trên mỗi tab.

## Thêm một trang mới {#adding-a-new-page}

1. Đặt trang trong thư mục `src/pages/` và đăng ký route tải lười (lazy route) của nó trong `src/routes/index.tsx`.
2. Khai báo phạm vi hệ thống hoặc dự án của trang, các quyền RPC bắt buộc và hỗ trợ bộ lọc stack trong `src/routes/navigation.tsx`. Thanh bên, bảng lệnh (command palette) và trình bảo vệ route (route guard) đều đọc cùng một định nghĩa này. Sử dụng trình tạo URL không gian làm việc dùng chung cho các liên kết đến tài nguyên.
3. Đọc dữ liệu thông qua dịch vụ Netron định kiểu sẵn trong `src/netron/client.ts`. Tái sử dụng danh mục dùng chung cho dữ liệu dự án và `usePolledResource` cho các giá trị đọc được làm mới độc lập.
4. Kiểm thử việc truy cập trực tiếp, thay đổi không gian làm việc và vai trò có ít quyền nhất có thể sử dụng trang.

## Các phản mẫu (Anti-patterns) {#anti-patterns}

- **Lưu trữ bí mật trong `localStorage`.** Chỉ sử dụng token xác thực; đối với các bí mật thực sự, `OmnitronSecrets` của daemon mới là nơi phù hợp.
- **Thăm dò thay vì đăng ký sự kiện.** Khi `OmnitronEvents` đã phát ra thay đổi, hãy sử dụng nó — điều này giúp daemon tiết kiệm rất nhiều lượt gọi RPC khứ hồi.
- **Bỏ qua `AuthGuard`.** Mọi route được bảo vệ phải nằm bên dưới wrapper `<AuthGuard>`; việc kiểm tra xác thực tùy biến trên từng trang sẽ gây sai lệch.
- **Gọi trực tiếp daemon bằng `fetch`.** Hãy sử dụng các proxy dịch vụ định kiểu sẵn từ `src/netron/client.ts` — chúng mang theo bearer token và cung cấp cho bạn kiểu dữ liệu đầu cuối từ các DTO của daemon.

## Quản trị SSH và vai trò {#ssh-and-role-administration}

[Không gian làm việc SSH](./terminal.md) cung cấp các tab terminal độc lập, chế độ xem chia đôi, tìm kiếm, xem lại nội dung dán và vòng đời CLI/backend dùng chung thông qua Xec. Nó được tải lười và giữ trạng thái gắn (mounted) xuyên suốt quá trình điều hướng sau lần sử dụng đầu tiên.

[Quyền truy cập](./access.md) hiển thị chính sách của daemon đang chạy cho mọi vai trò người dùng. Quản trị viên có thể tạo tài khoản, thay đổi vai trò và thu hồi phiên đăng nhập. Các thay đổi tài khoản và các dòng nhật ký kiểm toán của chúng được commit cùng nhau; các truy vấn thư mục tài khoản không bao giờ trả về mã băm mật khẩu hoặc bí mật xác thực hai yếu tố.

## Điều hướng gọn nhẹ và cuộn trang {#compact-navigation-and-scrolling}

Các trang Console sử dụng một đường dẫn breadcrumb duy nhất cho vị trí và điều hướng. Một tiêu đề cấp một bị ẩn và tiêu đề tab trình duyệt giữ lại tên trang để hỗ trợ khả năng tiếp cận (accessibility). Các mục breadcrumb cha sử dụng định tuyến phía client, vì vậy việc điều hướng giữa các phần vẫn giữ nguyên các không gian làm việc đã gắn và các phiên SSH của chúng. Các hành động của trang vẫn nằm cạnh đường dẫn breadcrumb; các tiêu đề nội dung vẫn định danh cho các thẻ và tiểu mục.

Mục thanh bên đang hoạt động xác định phần sở hữu tài nguyên đang mở. Các breadcrumb cha liên kết đến những danh mục mà người vận hành có thể đọc. Nút Quay lại của trình duyệt khôi phục trang giới thiệu với không gian làm việc và bộ lọc ban đầu của nó.

Khung ứng dụng (application shell) chiếm toàn bộ khung nhìn (viewport) khả dụng. Phần đầu trang, thanh điều hướng và thanh trạng thái nằm gọn trong cửa sổ, trong khi các trang thông thường cuộn trong vùng chính. Các khung SSH và canvas cấu trúc liên kết (topology canvas) tự quản lý việc cuộn bên trong của chúng. Thanh trạng thái ẩn dần các chi tiết phụ trên màn hình hẹp nhưng vẫn giữ lại trạng thái kết nối và tình trạng ứng dụng. Các token giao diện Prism cung cấp màu nền, văn bản, con trỏ và vùng chọn cho terminal.


### Phản hồi cho các thao tác {#feedback-for-operations}

Các tác vụ do người dùng kích hoạt phản hồi ngay lập tức tại điểm thực hiện hành động. Thành phần `OperationStatus` dùng chung của Console hiển thị tên thao tác, ngữ cảnh liên quan và thời gian chờ đã trôi qua; các nút tải (loading button) của MUI ngăn việc gửi lặp lại. Sau mười giây, trạng thái sẽ nêu rõ rằng hệ thống vẫn đang chờ xác nhận. Đây là các chỉ báo đang chờ, không phải ước tính tiến độ. Trình đọc màn hình nhận trạng thái thao tác mà không đọc cập nhật mỗi giây; tùy chọn giảm chuyển động (reduced-motion) cũng được tôn trọng.

Việc kết nối/đóng SSH, mở và lưu tệp, điều khiển truyền tải, thay đổi tài khoản và vai trò, nhập stack, đọc/lập kế hoạch/thay đổi cấu trúc liên kết, lưu định nghĩa tự động hóa, dọn dẹp bản phát hành và làm mới node thủ công đều sử dụng cơ chế phản hồi này. Lỗi vẫn hiển thị trong hộp thoại hoặc không gian làm việc nơi thao tác được yêu cầu. Các thao tác ghi (mutation) không được tự động thử lại. Việc hết thời gian chờ yêu cầu (request timeout) không được mô tả là bằng chứng cho thấy thao tác từ xa đã thất bại hoặc bị hủy.

Trong quá trình làm mới nền, chế độ xem được cấp quyền hiện tại có thể giữ lại giá trị đọc thành công cuối cùng. Một lần làm mới tường minh sẽ hiển thị trạng thái chờ riêng của nó. Các tác vụ truyền tải giữ tiến độ byte/tệp từ daemon; một lượt tải lên đang chờ xuất bản không đồng nghĩa với việc đã hoàn tất chỉ vì toàn bộ byte đã được truyền đi.

Hợp đồng thiết kế cho mọi hành động mới đều giống nhau: ghi nhận ngay lập tức, trạng thái chờ trung thực, kết quả đã xác nhận hoặc lỗi có thể xử lý được, và chi tiết khi cần. Giữ phản hồi chính ngay bên cạnh điều khiển khởi tạo; tránh các biểu ngữ và hộp thoại trùng lặp. Trạng thái hoàn thành chưa xác định là một trạng thái riêng biệt, không bao giờ là thành công hay một tỷ lệ phần trăm bịa đặt. Tiêu điểm bàn phím (keyboard focus) và thông báo trạng thái hỗ trợ tiếp cận là một phần của hành động, không phải là một chế độ tương tác bổ sung.

CLI và các agent phải nhận được cùng các danh mục kết quả và ID chẩn đoán như Console. Trong HTTP RPC, các mã lỗi số ổn định phân biệt quyền truy cập bị từ chối (403), mất danh tính (401), xung đột (409) và cơ quan cấp phép không khả dụng (503). Cả biểu tượng xoay (spinner) lẫn chuỗi lỗi tiếng Anh đều không phải là hợp đồng tự động hóa.

### Đọc một sự kiện nhật ký đã mở rộng {#reading-an-expanded-log-event}

Một sự kiện được mở rộng sẽ tiếp nối hàng đã chọn trên cùng một bề mặt, với điểm nhấn mức độ hẹp và ngữ cảnh được căn chỉnh, ngăn cách bởi các đường phân cách mảnh. Thông điệp nhiều dòng giữ nguyên ngắt dòng và các token dài tự xuống dòng bên trong khung nhìn. Trên cửa sổ hẹp, thông điệp di chuyển xuống dưới thời gian, ứng dụng và mức độ của nó, còn các trường siêu dữ liệu được xếp chồng lên nhau.

Nhấn **Enter** hoặc **Space** trên hàng sẽ mở rộng nó. Nhấn **Escape** sẽ thu gọn sự kiện và trả lại tiêu điểm về nút mở rộng (disclosure). Các trường ứng dụng, thời gian sự kiện và thời gian thu thập, luồng nguồn, dấu vết (trace) và nhãn vẫn có thể đọc được mà không cần mở thẻ JSON. **Raw event** hiển thị bản ghi gốc hoàn chỉnh, bao gồm thứ tự thu thập và siêu dữ liệu tiếp nhận. **Copy JSON** sao chép bản ghi đó và báo cáo lỗi bảng nhớ tạm (clipboard) kèm phương án dự phòng dạng văn bản có thể chọn.

### Bảng, bộ lọc và lớp phủ {#tables-filters-and-overlays}

Các thành phần `Table` và `AdminDataTable` dùng chung của Prism chứa phần cuộn ngang bên trong `TableViewport`. Hãy đưa tiêu điểm vào vùng bảng có tên để cuộn bằng bàn phím; các hàng có `onRowClick` cũng chấp nhận phím Enter và Space mà không chặn các liên kết hoặc nút lồng bên trong. Phân trang nằm bên ngoài các hàng cuộn và tự sắp xếp lại khi vùng chứa của nó bị hẹp. `maxHeight` giới hạn các hàng, không giới hạn phần phân trang. Console cung cấp cho các bảng vận hành rộng một chiều rộng tối thiểu dễ đọc thay vì nén các cột của chúng vào trong cửa sổ.

Nhật ký kiểm toán (Audit) là lịch sử chỉ dành cho quản trị viên về các hành động trên mặt phẳng điều khiển xuyên suốt các dự án; bộ chọn không gian làm việc không thu hẹp phạm vi của nó. Các bộ lọc tài nguyên, hành động và tác nhân được hiển thị tường minh. Mỗi hàng hiển thị dấu thời gian gọn, hành động, kết quả và tác nhân. Mở rộng hàng bằng cách nhấp chuột, nhấn Enter hoặc Space để đọc thời gian chính xác, tài nguyên, nguồn gốc và chi tiết có cấu trúc thông qua cùng trình kết xuất trường như nhật ký ứng dụng. Phím Escape thu gọn phần chi tiết. Các định danh dài tự xuống dòng bên trong hàng.

Huy hiệu tác nhân giữ nguyên sự phân biệt giữa **Local client** (`omnitron-local`, CLI hoặc MCP được cấp phép qua Unix socket riêng tư), **System** (hành động của chính daemon), **Service** (một chủ thể mặt phẳng điều khiển khác) và **User** (một tài khoản Console). Danh tính đầy đủ được lưu trữ vẫn có sẵn trong phần chi tiết; huy hiệu không tự bịa ra tên người dùng hoặc gộp các chủ thể khác nhau.

**Load older** đóng băng trang đang hiển thị và đi theo ID của mục cuối cùng. Máy chủ sắp xếp các dấu thời gian trùng nhau theo ID và so sánh dấu thời gian bên trong PostgreSQL, nhờ đó độ chính xác dấu thời gian thấp hơn của JavaScript không thể làm bỏ sót bản ghi. **Resume** hoặc **Refresh** quay trở lại trang mới nhất. Con trỏ đã bị xóa yêu cầu làm mới; lịch sử không khả dụng không được thể hiện như một dấu vết trống hợp lệ. Các chi tiết có cấu trúc được giới hạn kích thước và thông tin xác thực được ẩn bớt khi cả ghi và đọc, bao gồm cả các mảng lồng nhau từ các bản ghi cũ hơn. Các trình giữ chỗ `[object]` trong lịch sử không thể khôi phục thông tin chưa từng được lưu trữ.

Quyền truy cập sử dụng menu thao tác tài khoản gọn nhẹ, bảng tham chiếu vai trò có thể thu gọn và ô tìm kiếm quyền có thể xóa nhanh với trạng thái không khớp tường minh. Các quyền vẫn tiếp tục đến từ daemon; việc sắp xếp lại giao diện không làm thay đổi chính sách.

Các biểu mẫu và menu kế thừa các phần ghi đè MUI của Prism. Hộp thoại lấp đầy các khung nhìn nhỏ bằng `100dvh`; nội dung của chúng cuộn được trong khi các nút hành động vẫn dễ tiếp cận. Nhãn menu dài tự xuống dòng, các cặp biểu mẫu xếp chồng trên cửa sổ nhỏ, và các thao tác tài khoản phụ trả lại tiêu điểm bàn phím về phần tử kích hoạt khi đóng. Mở hộp thoại xác nhận để xem lại thao tác; chỉ riêng việc mở menu hoặc biểu mẫu sẽ không thực thi nó.

Việc chọn không gian làm việc sử dụng cùng menu MUI và khoảng cách Prism như các hành động hàng, điều khiển Select và menu ngữ cảnh. Các nhóm menu có khoảng cách đường phân cách đối xứng, và menu cuộn trong khung nhìn như một vùng điều hướng bàn phím duy nhất. Các phím mũi tên di chuyển giữa các mục; Home/End đi tới hai đầu danh sách. **Add project** mở biểu mẫu đăng ký hiện có và chỉ được cung cấp khi có quyền `OmnitronProject.addProject`; việc mở biểu mẫu không đăng ký bất kỳ thứ gì.

Chạy toàn bộ các bài kiểm thử Console bằng lệnh `pnpm --dir apps/omnitron/webapp test`. Lệnh này bao gồm cả các bài kiểm thử trong `test/webapp` và các bài kiểm thử đặt cùng chỗ trong `webapp/src` sử dụng cùng các bí danh (alias) như bộ kiểm thử của gói, bao gồm cả các điểm kết nối node cấu trúc liên kết thực tế.

Console truyền `omnitronTheme` dùng chung từ Prism vào `PrismProvider`. Giao diện này cung cấp các bề mặt sáng và tối, hình học thành phần và các trạng thái tương tác.

## Không gian làm việc tự động hóa {#automation-workspace}

Quản trị viên sử dụng **Pipelines** để chỉnh sửa các phụ thuộc tác vụ, chọn đích thực thi và xem xét định nghĩa chính xác trước khi bắt đầu một lượt chạy. Mở một lượt chạy đã được ghi lại để kiểm tra các bước và đầu ra của nó. [Thực thi và khôi phục Pipeline](./automation.md)

**Flows** kết nối các nguồn, quyết định và đầu ra. Quản trị viên có thể kiểm thử một sự kiện mẫu và kiểm tra hiệu ứng đề xuất trước khi kích hoạt đồ thị trong không gian làm việc đã chọn. [Xây dựng luồng sự kiện](./flows.md)

**Agent Studio** kết nối người vận hành với một nhóm thông qua các trình kết nối gói đăng ký cục bộ. Trong không gian làm việc hệ thống, một cuộc phỏng vấn có thể đề xuất mẫu khởi tạo dự án. Trong không gian làm việc dự án, cuộc trò chuyện thuộc về dự án đó và có thể được giới hạn trong một stack. Bản nháp, tệp đính kèm và các tin nhắn đang chờ gửi vẫn được cô lập trong cuộc trò chuyện gốc của chúng, và các ID đích truy vấn bị trùng lặp sẽ bị từ chối. Người vận hành xem xét đề xuất. Việc tạo tệp và triển khai sử dụng quyền hạn và quy trình xem xét của các dịch vụ tương ứng. [Thử nghiệm Agent Studio](./studio.md#try-agent-studio)

## Cấu hình theo dõi {#watch-configuration}

Việc bật lại chế độ theo dõi sử dụng cấu hình khởi động hoặc nạp lại gần nhất đã được daemon chấp nhận, bao gồm cấu hình được chọn từ một project đã đăng ký. Nó không tự tìm lại một cấu hình không liên quan từ thư mục làm việc của bên gọi. Các bộ theo dõi bản dựng cho ứng dụng đã đăng ký xuất hiện trong cùng trạng thái theo dõi với các bộ theo dõi tệp cổ điển.

Các thao tác đọc định nghĩa, dựng bản dựng ban đầu và dựng lại khi có thay đổi phân giải nhãn nguồn và thông tin chẩn đoán của trình biên dịch tương đối theo điểm vào nguồn. Chúng không phụ thuộc vào thư mục làm việc của tiến trình controller. Mã nguồn của package trong workspace được biên dịch theo cùng chính sách phân giải này; các package đã cài đặt vẫn giữ nguyên danh tính phụ thuộc lúc chạy.


## Không gian làm việc tệp {#file-workspace}

[Tệp](./files.md) cung cấp hai vị trí node độc lập theo dạng tab, khả năng chỉnh sửa văn bản có kiểm tra phiên bản và sao chép bền vững giữa các node. Các tab Prism và viewport bảng dùng chung shell của Console; CodeMirror chỉ được tải khi một tài liệu được mở. Các cửa sổ hẹp vẫn giữ cả hai bảng điều khiển thông qua công tắc chuyển đổi A/B. Đường dẫn xuất mặc định là `/`, bị giới hạn bởi quyền quản trị viên và tài khoản OS của daemon; cấu hình node có thể giới hạn các thư mục gốc, đặt ở chế độ chỉ đọc hoặc vô hiệu hóa quyền truy cập. Khi chọn một thư mục, giao diện hiển thị rõ hai chế độ: tệp lưu trữ (archive-file) và đóng gói-khôi phục (pack-and-restore), với các định dạng được thăm dò trên các node đã chọn. Tiến trình truyền tải phân tách rõ giữa snapshot, mã hóa, byte mạng, khôi phục và trạng thái xuất bản chưa hoàn tất; khi dọn dẹp thất bại, hệ thống vẫn giữ một thao tác thử lại riêng biệt.


## Giao ước API dùng chung {#shared-api-contracts}

Console và CLI dùng chung các wire contract được export bởi `@omnitron-dev/omnitron/dto/services`. Phạm vi sao lưu, truy vấn kiểm toán, tình trạng node, tiến trình triển khai dần (rollout) và tiến trình dựng bản phát hành đều được khai báo trong tầng DTO chung; các phần triển khai daemon sử dụng cùng các định nghĩa đó. Các export kiểu dịch vụ hiện có vẫn được giữ lại để tương thích. Việc kiểm tra kiểu của Console không tải các phần triển khai daemon, cơ sở dữ liệu hay dịch vụ, và một bài kiểm thử hồi quy đồ thị trình biên dịch sẽ đảm bảo ranh giới này.

## Xuất bản các bản cập nhật Console {#publishing-console-updates}

Từ một bản checkout mã nguồn, `pnpm --filter @omnitron/console build` thực hiện kiểm tra kiểu và build vào một thư mục tạm thời trước khi xuất bản. `omnitron webapp build` cũng đi theo cùng luồng này. Nó không bao giờ để Vite làm trống thư mục mà nginx đang phục vụ.

Các tài nguyên đã băm được đưa vào trước khi HTML mới được thay thế một cách nguyên tử, trong khi thư mục được gắn kết vẫn giữ nguyên tại chỗ. Các URL hiện có không thể thay đổi nội dung byte của chúng. Trình xuất bản giữ lại ít nhất ba thế hệ và thời gian ân hạn bảy ngày; việc dọn dẹp chỉ xóa các tệp được ghi nhận trong sổ cái xuất bản có nội dung byte không đổi. Nó không bao giờ cắt bỏ các tệp không liên quan. Sổ cái và một khóa ghi độc quyền nằm cạnh `dist`, bên ngoài thư mục gốc web. Một trình xuất bản bị dừng đột ngột sẽ để lại khóa kèm PID để kiểm tra; hãy xác minh tiến trình đã dừng trước khi xóa khóa đó.

Trình đóng băng runtime sẽ từ chối một package có thư mục `webapp` nhưng thiếu `webapp/dist/index.html`. Hãy đưa vào bản Console đã build sẵn đầy đủ trước khi đóng băng; một package không có giao diện (headless) có chủ đích sẽ bỏ hoàn toàn `webapp`. Không bao giờ chỉnh sửa một runtime đã niêm phong để thêm tài nguyên bị thiếu: hãy chuẩn bị một artifact hoàn chỉnh, xác minh nó, sau đó kích hoạt thông qua quy trình [chuyển giao backend](./backend-handoff.md) và đồng bộ lại container Console bằng `omnitron webapp start`.

Chỉ các phản hồi tài nguyên thành công mới được lưu vào bộ nhớ đệm: các URL có mã băm nội dung là bất biến; các tài nguyên không có mã băm yêu cầu xác thực lại sau một giờ. Các phản hồi lỗi, bao gồm các chunk bị thiếu (404), sử dụng `Cache-Control: no-store`. Điều này ngăn tình trạng một tệp tạm thời bị thiếu khiến trình duyệt bị kẹt ở một route lỗi sau khi hệ thống phục hồi. Các trình duyệt đã lưu cache những lỗi như vậy từ các phiên bản cũ hơn có thể cần tải lại cứng.

Một tab đang mở vẫn giữ nguyên bản build đã tải của nó. Console so sánh build ID của mình với phiên bản trong `/console-version.json` bằng [trình theo dõi cập nhật Prism](../frontend/prism/components.md#update-notices). Có hai thông báo cung cấp nút **Reload** vì các lý do khác nhau.

- **Console update available.** Máy chủ đã báo cáo một build ID khác.
- **This page could not load.** Một tài nguyên không tải được. Hãy kiểm tra kết nối trước khi cho rằng có bản build mới.

Một route bị lỗi vẫn giữ các trình soạn thảo và terminal đang mở ở trạng thái được gắn. Hãy lưu bản nháp của bạn và kiểm tra mọi thao tác đang chờ trước khi chọn **Reload**. Cơ chế bảo vệ thay đổi chưa lưu của trình soạn thảo tệp cũng áp dụng cho thao tác tải lại chủ động. Console không tự động làm mới trang hay lặp lại một lệnh.

Từ thư mục gốc mã nguồn Omni, hãy dùng `pnpm exec xec build-console --out-dir` với một đích mới để kiểm tra, đóng gói và đóng dấu một bản ứng viên. Để xuất bản từ một bản checkout đã được rà soát, hãy chạy lệnh sau. Lệnh này sẽ build lại và cập nhật `webapp/dist` của bản checkout đó.

```bash
pnpm exec xec build-console
```

Hãy giữ lại bản checkout đã rà soát trước đó, tệp khóa và các tài nguyên để phục hồi khi cần. Một bản cập nhật chỉ dành cho Console không khởi động lại daemon, các ứng dụng hay các worker thử nghiệm. Việc cập nhật mã backend vẫn là một [thao tác bảo trì daemon](./daemon.md#updating-a-source-runtime) riêng biệt.

Console cấu hình engine biểu đồ được Prism sử dụng với các trình kết xuất đường/vùng và cột, chú giải, tương tác bàn phím, thanh công cụ, tính năng xuất dữ liệu và chú thích. Các bên tiêu thụ Prism khác vẫn giữ engine mặc định của chúng. Hãy thêm các import biểu đồ bổ sung vào `src/charts.ts` của Console khi đưa vào một loại biểu đồ mới. Các chunk MUI/Emotion giữ nguyên thứ tự khởi tạo của mã nguồn; hãy kiểm thử ứng dụng đã build trên trình duyệt sau khi thay đổi quy tắc chia chunk, đừng chỉ dựa vào mã thoát thành công của bundler.

Bộ kiểm thử hồi quy của trình xuất bản bao gồm các trường hợp thay thế HTML bị gián đoạn, tài nguyên của tab đang mở sẵn, xung đột URL bất biến và thời gian lưu giữ có giới hạn. Hãy chạy bộ kiểm thử này bằng `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Phạm vi lịch sử trong chẩn đoán node {#historical-coverage-in-node-diagnostics}

Chỉ số sao chép tách biệt hàng đợi hiện tại khỏe mạnh khỏi phạm vi dữ liệu trước khi có biên nhận bền vững. Mở rộng mục **History before receipts · coverage and gaps** để xem từng dải nguồn đã kiểm toán, số hàng đã kiểm tra/kỳ vọng, các bản ghi hiện có và đã khôi phục, thời điểm xác minh, độ chính xác được giữ lại và phần lịch sử trước đó không khả dụng. Phần này sử dụng cùng bằng chứng với `omnitron node check`; xem [quy trình khôi phục](./cluster.md#history-before-delivery-receipts).

Khi một đợt khôi phục đã được rà soát lấp đầy một khoảng trống đã biết, phần hiển thị chi tiết sẽ cho thấy giải thích, thời điểm xác minh và nguồn chứng minh riêng biệt. Bản kiểm toán gốc vẫn được giữ lại; không có cảnh báo chưa giải quyết nào bị xóa chỉ vì chỉ số hàng đợi hiện tại đang ở trạng thái thành công.


### Theo dõi log trực tiếp và lịch sử đầy đủ {#live-log-tail-and-complete-history}

Thẻ ứng dụng bắt đầu với tối đa 200 mục log. Khi có con trỏ, luồng theo dõi trực tiếp thăm dò mỗi hai giây một lần với cửa sổ giới hạn tối đa 50 sự kiện khớp cho mỗi lượt thăm dò và giữ tối đa 2.000 hàng trong trình duyệt. Một cửa sổ đã đầy được đánh dấu rõ ràng: một đợt tăng đột biến có thể vượt quá những gì luồng theo dõi trực tiếp hiển thị. Hãy sử dụng khoảng thời gian lịch sử và phân trang để xem toàn bộ bản ghi được lưu giữ trong cơ sở dữ liệu, bao gồm các sự kiện đến muộn có dấu thời gian nguồn sớm hơn. Các chỉ báo xác nhận thu thập/nhật ký và cơ sở dữ liệu mô tả trạng thái lưu trữ bền vững độc lập với phần hiển thị giới hạn này. Một chỉ báo tiếp nhận khỏe mạnh không đồng nghĩa với việc mọi hàng đã lưu trữ đều đang hiển thị trên màn hình.


### Bản phát hành và các triển khai hiện tại {#releases-and-current-deployments}

Chế độ xem **Deployment state** trên trang Releases và chi tiết stack kết hợp danh mục project hiện có với lịch sử triển khai. Nó hiển thị số lượng ứng dụng đang chạy/đã cấu hình thực tế của từng stack và khả năng kết nối tới node. Lần triển khai được ghi nhận gần nhất được ghi ngày và liên kết riêng. Số lượng artifact được lưu trữ trên controller sử dụng bộ lọc project đang chọn. Việc build một artifact không khởi động stack. Quản trị viên có thể mở **Releases → Prune** để xem trước thao tác dọn dẹp theo phạm vi project hoặc toàn hệ thống (bảo vệ các lựa chọn stack đang hoạt động) và xác nhận xóa bằng mã băm SHA-256 `review` đã được rà soát từ bản xem trước.

**History: test** là một nhãn lịch sử trung tính. **Git: no remote branch** mô tả một quan sát từ hệ thống quản lý mã nguồn tại thời điểm build, không phải một triển khai cục bộ. Các tiến trình không chứng thực bản phát hành hiện tại của chúng sẽ hiển thị **Current release not reported**. Các thao tác đọc thất bại và các node không thể truy cập vẫn ở trạng thái không xác định. Các lượt làm mới danh mục tái sử dụng store workspace dùng chung; việc chuyển đổi project sẽ loại bỏ các phản hồi đến muộn từ workspace cũ.

Các biên nhận khởi chạy đã xác minh xuất hiện tách biệt với lịch sử triển khai, kèm phạm vi phủ sóng theo từng node và lý do cụ thể cho các bằng chứng bị thiếu hoặc xung đột. **Inspect installed files** bắt đầu một thao tác so sánh chỉ đọc rõ ràng với các bản lưu trữ được giữ lại. Thao tác này hiển thị tiến trình và giữ kết quả có dấu thời gian của nó tách biệt khỏi danh tính khởi chạy: các tệp đã cài đặt bị chỉnh sửa, các bản phát hành nền tảng mơ hồ và các backend node không được hỗ trợ sẽ không trở thành một bản phát hành đang chạy đã xác minh. Các điểm vào khớp được gắn nhãn là kiểm tra một phần, không phải toàn vẹn cài đặt đầy đủ.

`omnitron release status <project>` sử dụng cùng mô hình đọc này; thêm `--inspect-installed` để thực hiện cùng thao tác so sánh trên đĩa theo yêu cầu. Xem [Bản phát hành và xác minh](./releases.md#understand-what-is-built-and-what-is-running) để biết ranh giới bằng chứng, định dạng JSON và mã thoát.

## Xem thêm {#see-also}

- [CLI](./cli.md) — bề mặt thao tác tương tự từ terminal
- [Tham chiếu dịch vụ](./services-reference.md) — mọi RPC mà webapp sử dụng
- [Kiến trúc](./architecture.md) — vị trí của webapp trong hệ thống
- [Prism](../frontend/prism/index.md) — cung cấp client RPC `@omnitron-dev/prism/netron` mà webapp sử dụng, cùng một số thành phần UI chọn lọc (phần lớn UI dùng MUI)
- [netron-browser](../frontend/netron/browser.md) — tầng truyền tải RPC trên trình duyệt làm nền tảng cho client netron của Prism
