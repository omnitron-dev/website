---
sidebar_position: 11
id: "vi/omnitron/console"
slug: "/vi/docs/omnitron/console"
title: "Bảng điều khiển web"
description: "Tìm đúng ứng dụng, đọc kết hợp trạng thái sẵn sàng và các chỉ số, đồng thời so sánh chế độ xem trên Console với lệnh kiểm tra chỉ đọc qua CLI."
locale: "vi"
canonicalId: "omnitron/console"
canonicalSha256: "2c4ba039f41c1cdb"
---

# Bảng điều khiển web {#web-console}

Console giúp bạn trả lời hai câu hỏi khác nhau. **Tiến trình có đang trực tuyến không?**
Hãy kiểm tra thực thể (instance) và thế hệ (generation) của nó. **Nó có thể phục vụ lưu lượng truy cập không?** Hãy kiểm tra
các bước kiểm tra tính sẵn sàng (readiness checks) của ứng dụng và quan sát gần nhất của chúng.

Trên một bản cài đặt mà bạn vận hành, hãy chạy `omnitron webapp status` trước. Khi
Console đang chạy, hãy mở URL trong báo cáo đó và đăng nhập. Lệnh tắt
`omnitron webapp open` cũng có thể khởi động một phiên bản Console tạm thời nếu nó đang dừng.
Hãy dùng lệnh status để thực hiện kiểm tra chỉ đọc.

Hướng dẫn này bám sát [Console 0.4.51](https://github.com/omnitron-dev/omni/tree/v0.4.51/apps/omnitron/webapp).
Nó sử dụng cùng các dịch vụ RPC của Netron như CLI. Không gian làm việc được chọn
và quyền hạn của bạn sẽ quyết định dữ liệu và hành động nào khả dụng.

## Đọc một cảnh báo {#read-a-warning}

Các ảnh chụp màn hình sử dụng dữ liệu mẫu từ bản dựng xem trước của Console.
Hãy so sánh stack, tính sẵn sàng và các chỉ số. Chọn một ảnh để mở ở kích thước đầy đủ.

<ConsoleGuide hydrate="visible" locale="vi" />

1. Trong **Sample → staging → Overview**, hãy so sánh **Process** và **Health**
   cho `search`. Cả bảy ứng dụng đều đang trực tuyến. Một ứng dụng báo cáo cảnh báo.
2. Mở **search → Overview**. Bốn trên năm bước kiểm tra đạt. Hàng đợi chỉ mục
   báo cáo có 42 tài liệu đang chờ, với tài liệu cũ nhất được đưa vào hàng đợi từ 35 giây trước.
3. Mở **Metrics**. Có ba yêu cầu đã trả về mã 5xx kể từ khi tiến trình
   khởi động. Ô độ trễ bao phủ khoảng thời gian 60 giây và các biểu đồ hiển thị năm
   phút. Bạn không thể xác định thời điểm xảy ra lỗi chỉ dựa trên tổng số đó.
4. Sử dụng **View logs** trên trang tổng quan ứng dụng để kiểm tra khoảng thời gian
   xung quanh cảnh báo. Hãy kiểm tra xem hàng đợi có đang
   giảm dần không trước khi cân nhắc khởi động lại. Chỉ riêng số lượng không thể cho bạn biết
   quá trình lập chỉ mục có bị đình trệ hay không.

Để có góc nhìn thứ hai về cùng stack đó, hãy sử dụng
[trình tạo lệnh chỉ đọc](./cli.md#inspect-one-stack) với dự án
`sample` và stack `staging`. Nếu một trong hai tên khác với đích hiện tại của bạn,
hãy chuyển không gian làm việc trước.

### Tôi đang xem lần khởi chạy nào? {#which-launch}

Trong thẻ ứng dụng cục bộ, hãy đọc **Runtime → Generation** cùng với
handle của bộ điều khiển và ID tiến trình. Một ứng dụng có thể giữ nguyên tên của nó qua một
lần khởi động lại. Hãy kiểm tra ba bảng điều khiển sau trước khi đưa ra kết luận.

| Bảng | Nội dung chỉ số bao phủ | Việc cần làm tiếp theo |
| --- | --- | --- |
| **Overview** | Trạng thái tiến trình và tính sẵn sàng là tách biệt. Một báo cáo từ thế hệ khác không thể xác minh lần khởi chạy này. | Hãy đọc cảnh báo và lỗi trước. Nếu báo cáo đã hết hạn hoặc việc làm mới thất bại, hãy kiểm tra dấu thời gian trước khi dựa vào các kết quả trước đó. |
| **Logs** | Phần đuôi nhật ký theo dõi handle ứng dụng cục bộ. Nó có thể kéo dài qua nhiều lần khởi chạy. | So sánh thời gian với lần khởi chạy. Dùng **Pause** để đọc một cửa sổ ổn định và **Refresh logs** để lấy dữ liệu một lần. |
| **Metrics** | Dữ liệu tổng hợp áp dụng cho handle cục bộ. Lịch sử CPU và bộ nhớ yêu cầu một quyền riêng biệt. | Chọn **History**, sau đó chọn **Data** để xem các giá trị mới nhất, trung bình và đỉnh. Dấu gạch ngang nghĩa là hiện không có mẫu nào. Số không nghĩa là giá trị đo được bằng không. |

**View logs** chuyển tiêu điểm sang thẻ Logs. Hãy đánh dấu trang URL ứng dụng
với `?tab=logs` hoặc `?tab=metrics`. Văn bản tìm kiếm không được đưa vào URL.
Việc chuyển đổi giữa các bảng sẽ dừng các lượt đọc nền của bảng trước đó.

## Phạm vi không gian làm việc và stack {#workspace-and-stack-scope}

**Omnitron** hiển thị bộ điều khiển và các tiến trình cục bộ của nó. **Projects** mở sổ đăng ký (registry). Chọn một dự án để làm việc với các stack, ứng dụng và bản triển khai của nó. Các trang như **Logs** và **Topology** khả dụng ở cả hai không gian làm việc và hiển thị danh mục tài nguyên tương ứng.

Ví dụ, giả sử cả hai dự án `reports` và `billing` đều chạy một ứng dụng tên là `api` trong một stack `dev`. Từ **Overview** của hệ thống, mở hàng `reports/dev/api`. Đích đến là `/projects/reports/apps/dev/api`. Tiêu đề xác định dự án và **Applications** đang hoạt động trong thanh bên. Với quyền truy cập danh mục, đường dẫn điều hướng (breadcrumb) cha sẽ mở danh sách ứng dụng. Một liên kết được chia sẻ, một thẻ mới và một lần tải lại trang đều trỏ đến cùng một ứng dụng đó. Nút Back của trình duyệt sẽ quay lại không gian làm việc bạn vừa rời đi.

Chọn **All stacks** để xem toàn bộ danh mục của một dự án. Chọn một stack để thu hẹp danh sách, ví dụ `/projects/reports/apps?stack=dev`. Chi tiết stack có địa chỉ riêng, chẳng hạn `/projects/reports/stacks/dev`. Một bản phát hành (release) thuộc về dự án xây dựng của nó và có thể có các quan sát từ nhiều stack. Việc chọn một stack sẽ thu hẹp các quan sát đó và đặt đích triển khai ban đầu.

Huy hiệu của không gian làm việc đếm số lượng stack của dự án. Chân trang tóm tắt phạm vi hiện tại. Trên màn hình hẹp, tiêu đề chỉ hiển thị tên stack. Mở bộ chọn để đọc đầy đủ tên dài.

## Vị trí hành động nhất quán {#consistent-action-placement}

Các điều khiển thẻ và hàng ngang đặt nút xóa ở cạnh đầu, với khoảng cách thêm
trước các lệnh thông thường. Chân thẻ giữ các lệnh thông thường đó
cùng nhau ở cạnh cuối, và các nhóm sẽ tự xuống dòng trên màn hình hẹp. Các điều khiển chỉ có biểu tượng
xác định rõ hành động và tài nguyên của chúng cho công nghệ hỗ trợ.

Các menu tràn sử dụng thành phần `RowActions` dùng chung: các lệnh thông thường ở trước,
các lệnh mang tính hủy diệt ở sau một đường phân tách. Điều hướng bằng bàn phím tuân theo
thứ tự đó và phím Escape quay về nút kích hoạt của nó. Các hộp thoại xác nhận giữ nút Cancel
trước xác nhận hủy diệt tường minh. Việc sắp xếp lại các điều khiển không bao giờ loại bỏ
kiểm tra vai trò, giới hạn quyền sở hữu, trạng thái vô hiệu hóa hoặc các bước xác nhận.

## Một mô hình bàn phím thống nhất {#one-keyboard-model}

Console sử dụng ba cấp độ tiêu điểm: **Console → vùng không gian làm việc → điều khiển**.
Vòng tiêu điểm hiển thị đánh dấu điều khiển đang hoạt động; việc chọn tệp độc lập với
con trỏ. Bảng lệnh (command palette) sử dụng cùng điều hướng được phân quyền như thanh bên.
Các lệnh bàn phím gọi các hành động hiện có và giữ nguyên các bước kiểm tra quyền,
hộp thoại xác nhận và trạng thái vô hiệu hóa.

| Phạm vi | Phím | Hành động |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Tìm một trang hoặc lệnh khả dụng |
| Console | Ctrl/Cmd+/ | Mở hướng dẫn bàn phím |
| Vùng | F6 / Shift+F6 | Di chuyển tiến / lùi giữa điều hướng, công cụ, bảng và các không gian làm việc |
| Chế độ xem hiện tại | `/`, R | Tập trung vào ô tìm kiếm khả dụng; làm mới chế độ xem hiện tại |
| Điều khiển | Tab / Shift+Tab | Di chuyển giữa các điều khiển; phím mũi tên điều khiển thẻ và menu |
| Bảng | Up/Down, Home/End, Page Up/Down | Duyệt các hàng; Enter mở, Space chọn, Escape quay lại khung nhìn |
| Danh sách tệp | Tab / Shift+Tab | Vào một bảng điều khiển tại danh sách tệp của nó; chuyển đổi A/B, kể cả trên màn hình hẹp |
| Tệp | Escape | Chuyển đổi giữa danh sách tệp và các điều khiển của nó |
| Danh sách tệp | Shift+Up/Down, Space, Ctrl/Cmd+A | Mở rộng vùng chọn, bật/tắt chọn một tệp, chọn các mục đã tải |
| Tệp | Enter, Left/Right, Alt+Left/Right | Mở, thư mục cha/thư mục đã chọn, lịch sử thư mục |
| Tệp | Ctrl/Cmd+L | Chỉnh sửa đường dẫn hiện tại |
| Tệp | F2, F4, F5, Delete | Đổi tên, mở/chỉnh sửa, sao chép sang bảng bên kia, chuyển vào thùng rác |
| Nhật ký | Home | Nhảy tới các dòng nhật ký được hiển thị mới nhất |
| Topology | 0, 1 | Căn vừa đồ thị, khôi phục tỷ lệ dễ đọc |

Việc vào bảng tệp bằng phím Tab từ thanh bên, F6 hoặc tiêu điểm theo lập trình sẽ đặt tiêu điểm lên
danh sách tệp của nó, giống như chọn một hàng bằng con trỏ chuột. Sau đó phím Tab sẽ chuyển đổi A/B.
Phím Escape đi vào các công cụ của bảng, nơi điều hướng Tab thông thường khả dụng; nhấn Escape
lần nữa để quay lại danh sách. Nhấp vào một ô nhập liệu hoặc bộ chọn sẽ chủ ý giữ nguyên
hành vi gốc của nó. Phím F6 di chuyển giữa các vùng không gian làm việc, loại trừ các đường dẫn điều hướng lồng nhau.
Nó cũng thoát khỏi đầu vào SSH; trong hộp thoại trình soạn thảo, nó xoay vòng qua các thẻ, công cụ
và tài liệu của hộp thoại đó, không bao giờ chạm tới các điều khiển nền. Các phím tắt khác và đầu vào văn bản của chúng vẫn thuộc về bề mặt đó;
Console không chặn các lệnh đang gõ, văn bản đang soạn hoặc các sự kiện phím đã được xử lý.
Các hộp thoại sẽ tạm dừng các lệnh nền. Một không gian làm việc Files hoặc SSH được giữ lại ở trạng thái ẩn
không thể thực thi phím tắt cho một trang khác.

Bảng lệnh sử dụng `CommandPalette` của Prism; hành vi bảng và tìm kiếm dùng chung
đến từ `TableViewport` và `SearchInput` của Prism. Các phần mới của Console nên sử dụng
các thành phần cơ bản này và `data-keyboard-region` cho các vùng có ý nghĩa. Các nút tìm kiếm/làm mới
hiện có có thể gắn `data-console-command`; các không gian làm việc chuyên biệt
đăng ký hành động theo ngữ cảnh với `useConsoleActions`, chỉ được bật khi đang hiển thị.
Tránh gắn thêm trình lắng nghe keydown toàn cục khác. Hãy giữ hàm callback của mỗi lệnh
dùng chung với điều khiển con trỏ tương ứng và kiểm tra lại quyền ở ranh giới RPC.

## Bằng chứng phụ thuộc trong topology {#dependency-evidence-in-topology}

Topology kết hợp trạng thái tiến trình/container đo được với các mối quan hệ đã cấu hình.
`OmnitronProject.getTopology` sử dụng cùng các định nghĩa ứng dụng, trình phân giải
hạ tầng, thứ tự ưu tiên môi trường và tham chiếu vault của stack như trình tạo khởi chạy.
Chẩn đoán chỉ đọc sử dụng siêu dữ liệu bootstrap đã thu thập và các tệp cấu hình;
chúng không bao giờ nhập mã bootstrap của ứng dụng hay biên dịch mã nguồn ứng dụng. Siêu dữ liệu
được bảo toàn qua các lần chuyển giao backend. Khi không có khai báo nào được thu thập sẵn,
các phụ thuộc tệp/môi trường vẫn được hiển thị và phạm vi bao phủ được đánh dấu là chưa hoàn chỉnh.
Nó trích xuất cơ sở dữ liệu, Redis, S3 và các điểm cuối dịch vụ đã khai báo cùng với `dependsOn`.
Không cần cấu hình đồ thị riêng biệt. Các dịch vụ dùng chung nhận liên kết từ
mỗi bên tiêu thụ; các điểm cuối bên ngoài là các nút riêng biệt với trạng thái **configured / unknown**
cho đến khi có bằng chứng thời gian chạy độc lập.
Một điểm cuối loopback cục bộ có thể khớp với một container dùng chung trong dự án khác trên
cùng một daemon khi dịch vụ và cổng công bố của nó xác định chính xác một bên cung cấp.
Các địa chỉ loopback từ xa vẫn nằm trên nút vật lý của chúng; các kết quả khớp mơ hồ vẫn là
các điểm cuối đã cấu hình. Chế độ xem hệ thống giới hạn các cảnh báo bao phủ dành riêng cho ứng dụng ở
những ứng dụng mà nó hiển thị, trong khi chế độ xem dự án giữ nguyên mức bao phủ của stack.

Chọn một nút và mở **Connections** để kiểm tra các bên cung cấp, bên tiêu thụ và
các khóa cấu hình thiết lập từng mối quan hệ. Mũi tên chỉ từ bên tiêu thụ đến
bên cung cấp; các liên kết sở hữu ghi **Provisioned for**. Các liên kết phụ thuộc nét đứt mô tả
cấu hình, không phải lưu lượng đo được. Thông tin người dùng, đường dẫn URL, tham số truy vấn, mã băm
và thông tin xác thực không bao giờ đi vào phản hồi topology này. Các định nghĩa bị thiếu hoặc
sự hỗ trợ backend không khả dụng sẽ tạo ra thông báo thiếu dữ liệu thay vì một
đồ thị trống có vẻ như đã hoàn chỉnh.

Không gian làm việc hệ thống kết hợp các ứng dụng và container của daemon này với các quan sát
stack từ xa trên khắp các dự án; một không gian làm việc dự án sẽ thu hẹp danh mục đó. Đây không phải là bản theo dõi gói tin: các kết nối
tùy ý chỉ được tạo bên trong mã ứng dụng sẽ không được suy luận, và cấu hình hiện tại
có thể khác với một tiến trình chưa được khởi động lại. Một container màu xanh lá
xác nhận trạng thái sức khỏe do nó báo cáo, không xác nhận kết nối của mọi bên tiêu thụ tới nó.

CLI trả về cùng bằng chứng đó:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Các làn bên tiêu thụ/bên cung cấp chừa khoảng trống cho các liên kết và tự động xếp thành một cột trên màn hình
hẹp. Việc chọn một nút sẽ làm nổi bật các kết nối của nó; trình kiểm tra cũng cung cấp
biểu diễn dạng văn bản. Mặt phẳng điều khiển chỉ xuất hiện một lần dưới dạng không gian làm việc hệ thống,
không phải dưới dạng một dự án ứng dụng trống. Định danh gói phân biệt nó với một ứng dụng
người dùng tình cờ được đặt tên là `omnitron`.

## Ngăn xếp công nghệ {#tech-stack}

| Lớp | Lựa chọn |
| ----- | ------ |
| Framework | React 19 |
| Công cụ build | Vite 8 với `@vitejs/plugin-react-swc` |
| Định tuyến | `react-router-dom` 7 |
| Thành phần UI | `@mui/material` (Emotion), cùng các thành phần chọn lọc từ `@omnitron-dev/prism` |
| Client RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) qua HTTP + WebSocket |
| Biểu đồ | `Chart` / `useChart` của Prism (ApexCharts tải lười) |
| Đồ thị | `@xyflow/react` v13 (topology, đồ thị phụ thuộc) |
| Trạng thái | các store `zustand` trong `src/stores/` |
| Tách mã | `React.lazy()` theo từng trang; xterm tải cùng SSH; các thành phần Prism sử dụng các đường dẫn con tường minh |

## Bố cục hệ thống tệp {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — tài nguyên tĩnh được đóng gói nguyên trạng
- `src/`
  - `main.tsx` — điểm khởi đầu
  - `app.tsx` — gốc <App/>
  - `routes/` — định nghĩa bộ định tuyến
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — các phần của Console được tải lười
  - `components/` — các khối xây dựng UI dùng chung
  - `hooks/` — các React hook tùy chỉnh
  - `netron/` — client Netron và các binding dịch vụ daemon có kiểu dữ liệu
  - `auth/` — phiên làm việc, quyền hiệu lực và quyền truy cập trang
  - `stores/` — các store trạng thái zustand
  - `assets/` — biểu tượng
  - `utils/`
  - `stubs/` — các stub fs/path cho những module tích hợp sẵn của Node được Prism kéo vào
:::

## Bản đồ định tuyến {#route-map}

Thanh bên và bảng lệnh sử dụng cùng các đích đến, quyền hạn và năm nhóm tác vụ (**Không gian làm việc**, **Triển khai**, **Giám sát**, **Hạ tầng** và **Quản trị**). Thanh tiêu đề cung cấp nút kích hoạt có nhãn **Lệnh** (`Ctrl/Cmd+K`) và menu **Tài khoản** hiển thị tên người dùng và vai trò của bạn, các tùy chọn giao diện rõ ràng (**Sáng**, **Tối**, **Dùng giao diện hệ thống**), **Phím tắt** và **Đăng xuất**. Daemon sẽ kiểm tra từng thao tác đọc hoặc hành động khi Console gọi đến. Sau khi đăng nhập, hãy mở tài nguyên theo không gian làm việc và tên công khai của nó. Các địa chỉ không hợp lệ hoặc không được cấp quyền sẽ hiển thị thông báo không khả dụng kèm liên kết trực tiếp đến trang đích đầu tiên có thể truy cập mà không phát lại các truy vấn bị từ chối; các dấu trang đã lưu sẽ xác thực quyền và các stack hiện có trước khi điều hướng.

| Phạm vi | Các mục | URL ví dụ |
| --- | --- | --- |
| Hệ thống | Dự án, Node, Sao lưu, Không gian làm việc SSH, Tệp, Trace, Cảnh báo, Quyền truy cập, Nhật ký kiểm tra, Hệ thống, Cài đặt và Khôi phục chủ sở hữu | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Dự án | Ứng dụng và Stack | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Cả hai | Tổng quan, Agent Studio, Luồng, Bản phát hành, Triển khai, Pipeline, Nhật ký, Chỉ số, Cấu trúc liên kết, Container và Trình tạo bảng điều khiển | `/` và `/projects/reports`, `/flows` và `/projects/reports/flows`, `/metrics` và `/projects/reports/metrics?stack=dev` |

Một ứng dụng dự án cục bộ sẽ mở trong mục **Ứng dụng** của dự án đó. Một bản triển khai từ xa sẽ mở stack đã báo cáo nó. Một tiến trình độc lập thuộc về bộ điều khiển và có thể được kiểm tra từ trang **Tổng quan** của hệ thống. Quyền kiểm tra một tiến trình và quyền khởi động hoặc dừng tiến trình đó của một tài khoản được kiểm tra tách biệt.

## Chi tiết từng trang {#page-by-page}

### Tổng quan {#dashboard}

Chọn một dự án và một stack để xem các ứng dụng của nó, bao gồm cả những ứng dụng được quan sát trên một node từ xa. Trong không gian làm việc hệ thống, danh mục kiểm kê bao gồm các tiến trình của daemon này, được nhóm theo dự án đã đăng ký trong các hàng thu gọn được **Theo dự án** (hiển thị số lượng sự cố và tổng số đang trực tuyến theo từng dự án, cùng nhóm **Tiến trình chưa gán** riêng biệt) và nút chuyển **Danh sách** để so sánh song song mức sử dụng tài nguyên của mọi ứng dụng. Khi quay lại từ trang chi tiết ứng dụng, giao diện sẽ khôi phục không gian làm việc, hàng, tìm kiếm/bộ lọc, chế độ xem và các nhóm đã thu gọn.
Phần tóm tắt đếm số ứng dụng đang trực tuyến, số stack đang chạy và tính tổng CPU cùng bộ nhớ thường trú được báo cáo cho phần đã chọn.

Hãy đọc **Tiến trình** và **Tình trạng** cùng nhau. Một ứng dụng có thể đang trực tuyến trong khi đầu dò kiểm tra tình trạng của nó đang thất bại. **Không rõ tình trạng** nghĩa là bộ điều khiển chưa có quan sát nào. Các lỗi đã xác nhận và các ứng dụng bị suy giảm hiệu năng sẽ hiển thị trước tiên. Sử dụng trường tìm kiếm ứng dụng (**Lọc ứng dụng**, phím Escape sẽ xóa nội dung nhưng vẫn giữ tiêu điểm) kết hợp với **Cần chú ý** để thu hẹp bảng. Các ứng dụng đã dừng sẽ ẩn các giá trị giữ chỗ bằng 0 của CPU, bộ nhớ, thời gian hoạt động và số lần khởi động lại; **Phân bổ tài nguyên** chỉ tính các ứng dụng đang trực tuyến. Nếu URL chọn một stack không còn tồn tại trong dự án, trang Tổng quan sẽ hiển thị cảnh báo kèm nút **Xem tất cả stack**. **Chỉ số** cũng được liên kết trực tiếp từ không gian làm việc hệ thống. Với quyền truy cập phù hợp, tên cục bộ sẽ mở ứng dụng đó và tên từ xa sẽ mở stack đã báo cáo nó.

Mở rộng **Phân bổ tài nguyên** để so sánh sáu mức đọc CPU hoặc bộ nhớ lớn nhất trong phần đã chọn. Từ Console 0.4.13, tiêu đề và mũi tên gập dùng chung một nút bật/tắt. Người dùng bàn phím có thể di chuyển tiêu điểm vào đó bằng phím Tab và bật/tắt bằng phím Enter hoặc Space. Thang đo sẽ tự điều chỉnh theo mức đọc lớn nhất. CPU có thể vượt quá 100% khi nhiều lõi đang được sử dụng. Khi làm mới thất bại, hệ thống sẽ chỉ rõ nguồn lỗi và giữ lại các chỉ số khả dụng gần nhất. Trước lần đọc danh mục thành công đầu tiên, Console sẽ hiển thị lỗi và cung cấp nút **Thử lại**. Quá trình thăm dò định kỳ sẽ tạm dừng khi tab bị ẩn.

### Danh sách và chi tiết ứng dụng {#apps-list--detail}

Mở **Ứng dụng** trong một dự án. Mỗi hàng xác định một bản triển khai cùng stack, trạng thái tiến trình, tình trạng quan sát được, số phiên bản, PID, thời gian hoạt động, CPU và bộ nhớ của nó. Tìm kiếm theo tên ứng dụng hoặc tên stack, hoặc lọc theo trạng thái tiến trình. Xóa các bộ lọc đó sẽ khôi phục toàn bộ danh mục trong stack đã chọn.

Đối với ứng dụng cục bộ, **Tổng quan** hiển thị các phép đo tiến trình, các nhóm tiến trình đã khai báo, trạng thái watch build (**Tắt watch**, **Watch chưa xác nhận**, lần thử build so với thế hệ đã chấp nhận và **Lần cập nhật thất bại gần nhất ghi nhận tại đây** sau khi khôi phục) cùng các kiểm tra tình trạng. **Nhật ký** hiển thị các mục nhật ký và bộ lọc mức độ, mở trực tiếp cho runtime đã chọn và giữ nguyên các bộ lọc danh sách trước đó khi bạn quay lại. **Chỉ số** sẽ tải lịch sử của ứng dụng khi được mở. Người vận hành có quyền tương ứng có thể khởi động ứng dụng đã dừng, khởi động lại hoặc dừng ứng dụng đang chạy, hoặc làm mới các quan sát. Cơ chế bảo vệ lệnh đang chờ xử lý dùng chung trong cùng một tab trải dài trên **Ứng dụng**, chi tiết ứng dụng và **Cấu trúc liên kết** (giữ một khóa đang thực thi theo từng handle để các lần nhấp đồng thời vào một tiến trình không thể tạo lệnh trùng lặp, và yêu cầu một thế hệ khởi chạy mới — không chỉ riêng việc thay đổi PID — để xác nhận **Khởi động lại**); các lỗi được giới hạn phạm vi trong dự án, stack và handle đó. Nếu một lệnh bị hết thời gian chờ hoặc mất xác nhận RPC, Console sẽ khuyến nghị kiểm tra tiến trình trước khi thử lại và làm mới danh mục thay vì khẳng định chắc chắn là thất bại. Các hành động vòng đời từ xa thuộc về stack đích.

### Stack {#stacks}

**Stack** hiển thị các thẻ cho phạm vi hiện tại, bao gồm trạng thái runtime, số ứng dụng đang trực tuyến và đã cấu hình, cùng số lượng node.

Mở một stack để kiểm tra runtime của nó. Phần tóm tắt hiển thị mức độ sẵn sàng, phạm vi bao phủ (bao gồm `X/Y nodes observed` khi danh mục ứng dụng chỉ có một phần), tình trạng sao chép (gắn cờ `Check replication on N node(s)` khi một node báo cáo mức độ nghiêm trọng hoặc lỗi gần nhất ngay cả khi hàng đợi hiện tại vẫn hoạt động) và mọi sự cố lỗi hoặc bảo toàn quan sát được (`Not ready`). **Runtime** liệt kê các ứng dụng và hạ tầng cùng nút bật/tắt **Chi tiết tiến trình** giúp thu gọn các cột PID, thời gian hoạt động và single-instance cho đến khi được yêu cầu. **Bản phát hành & lịch sử** tải bằng chứng khởi chạy và kết quả đã ghi nhận theo cơ chế lười khi được mở và chỉ thăm dò trạng thái phát hành khi đang hoạt động. **Cấu hình** hiển thị khai báo và chính sách hạ tầng. Đối với người vận hành có quyền thay đổi, tab này là **Cấu hình & hành động**. Các thao tác khởi động, triển khai và dừng đều sử dụng các luồng xem xét và phân quyền thông thường.

Một stack có lệnh dừng đã ký được xác nhận sẽ cung cấp tùy chọn **Tiếp tục các ứng dụng đã cài đặt** cho người vận hành. Trang chi tiết hiển thị biên nhận của từng đích, các ứng dụng đã xác nhận và lý do thất bại. Sau khi khôi phục một phần hoặc gặp biên nhận cũ, nút **Xem xét lệnh dừng mới…** sẽ mở danh mục để rà soát lại từ đầu. Xem [Tiếp tục các ứng dụng đã cài đặt](./projects.md#resume-installed-applications).

**Chẩn đoán**, trên thẻ stack hoặc trang chi tiết của nó, sẽ mở báo cáo mức độ sẵn sàng theo yêu cầu. Tính năng này tách biệt với Khởi động: nó không bao giờ cấp phát dịch vụ, khởi động ứng dụng, thực thi lệnh kiểm tra tình trạng container hay áp dụng migration. Chỉ báo tiến trình xuất hiện ngay lập tức; kết quả đi kèm thời điểm quan sát, từng lý do cụ thể và các hành động tiếp theo. **Cần chú ý** sẽ ẩn các kiểm tra đã được xác minh. Khi làm mới thất bại, báo cáo trước đó sẽ được giữ lại và đánh dấu là cũ.

Báo cáo phân biệt giữa **Đã xác minh**, **Thay đổi dự kiến**, **Bị chặn** và **Chưa xác minh**. Một container PostgreSQL chưa tồn tại có thể là một tạo mới dự kiến; một tên thuộc sở hữu của stack khác hoặc một cổng đang bị chiếm dụng là yếu tố chặn. Các image bị thiếu cần được pull; các named volume bị thiếu sẽ khởi tạo rỗng. Các bind mount bị thiếu sẽ chặn quá trình khởi động thay vì bị coi là một thư mục cấu hình rỗng có thể dùng được.

Chẩn đoán chỉ đọc sử dụng các khai báo khởi tạo đã lưu và cấu hình ứng dụng tĩnh hiện tại. Các khai báo bị thiếu hoặc đã thay đổi vẫn ở trạng thái chưa xác minh. Quản trị viên có thể sử dụng **Làm mới khai báo…**, thao tác này nhập tường minh mã dự án đáng tin cậy trong các tiến trình cô lập, sau đó lặp lại quá trình chẩn đoán. Đây là một quyền độc lập với quyền xem báo cáo.

Phiên bản triển khai đầu tiên kiểm tra các điều kiện tiên quyết của Docker cục bộ. Đối với các stack từ xa, nó xác thực cấu hình và vị trí đặt nhưng để rõ ràng các điều kiện tiên quyết trên máy chủ đích ở trạng thái chưa xác minh; nó không bao giờ dùng Docker của máy trạm này làm bằng chứng cho một node từ xa. Hãy sử dụng chẩn đoán Node và lệnh `omnitron infra inspect project/stack` để thu thập bằng chứng bổ sung về RPC và dịch vụ trên máy chủ. Thông tin xác thực cơ sở dữ liệu, schema, migration và việc ứng dụng khởi động thành công vẫn nằm ngoài phạm vi kiểm tra này.

Tỷ lệ stack và ứng dụng lần lượt có nghĩa là **đang chạy / đã cấu hình** và **bản triển khai trực tuyến / đã cấu hình**. Một dự án có một stack từ xa đang chạy và một stack cục bộ đã dừng sẽ hiển thị `1/2 stacks`, và sáu ứng dụng được khai báo trong cả hai stack sẽ hiển thị `6/12 apps`. Nếu chỉ chọn stack cục bộ, kết quả sẽ là `0/1` và `0/6`. Chân trang và bảng điều khiển đọc thông tin stack và ứng dụng từ cùng một phản hồi danh mục; các phản hồi đến muộn không thể ghi đè bộ đếm của không gian làm việc khác. Các quan sát thất bại giữ nguyên số lượng kèm dấu hiệu dữ liệu cũ. Menu không gian làm việc hiển thị tổng số stack đã cấu hình cho các dự án không hoạt động thay vì trình bày trạng thái chưa quan sát như trạng thái đang chạy.

Thẻ bản phát hành của một stack cục bộ gắn nhãn cho lựa chọn bền vững của nó là **Bản phát hành cho lần khởi động tiếp theo**. Mở **Triển khai bản phát hành…** để kiểm tra một bản phát hành. **Chuẩn bị bản phát hành** sẽ xác minh các tệp của nó trước khung thời gian bảo trì. Nếu các khai báo của bản ứng viên bị thiếu hoặc cũ, quản trị viên có thể chọn **Cập nhật khai báo…** cho bản phát hành và stack đó. Hộp thoại sẽ kiểm tra lại điều kiện tiếp nhận sau khi ghi nhận. **Kiểm tra stack** mở đích đến khi các tiến trình hiện tại của nó cần phải dừng.
Sau khi dừng được xác nhận, **Triển khai** sẽ khởi chạy mã đã chọn. Để ngăn việc khởi động trùng lặp hoặc thử lại ngoài ý muốn trong khi quá trình khởi động đang diễn ra, hộp thoại triển khai bản phát hành kết hợp một tham chiếu điều phối đồng bộ với một dấu đánh dấu `sessionStorage` theo từng tab và từng người vận hành (`omnitron.submitted.*`), đồng thời hiển thị bộ đếm thời gian đã trôi qua trực tiếp (`role="timer"` với `aria-live="off"`, thông báo các giai đoạn chưa chắc chắn qua `aria-valuetext`). Khi một thao tác khởi động trả về `outcome.state === 'unconfirmed'`, hộp thoại ghi nhận một `DeploymentObservation` gắn với chuỗi hex 64 ký tự `review.digest`, `nodeId`, `releaseId`, `rollbackRelease`, `recoveryRunId` và `manifestSha256`, thăm dò trạng thái stack mỗi 5 giây và cung cấp nút **Kiểm tra trạng thái khởi chạy** để xác minh stack đang chạy mà không gửi lại lệnh khởi động. Các commit thăm dò khôi phục sau ghi chấp nhận đầy đủ Git OID viết thường (SHA-1 40 ký tự hoặc SHA-256 64 ký tự), và cả **Bộ lọc stack** trên thanh tiêu đề lẫn các ô nhập liệu khôi phục đều sử dụng chiều cao và khoảng cách co giãn theo `rem` để các nhãn không bị cắt xén ở cỡ chữ trình duyệt 200%. **Dùng cây làm việc…** xuất hiện trên các stack cục bộ đã dừng cho phép khởi chạy từ mã nguồn. Thao tác này khởi động stack từ thư mục đã đăng ký của nó và thay đổi lựa chọn cho các lần khởi động lại sau.

Trong **Xem xét lệnh dừng…**, bật **Giữ lại hạ tầng** để chỉ dừng các ứng dụng. Xác nhận sẽ đổi thành **Dừng ứng dụng**, và danh mục gắn nhãn các tài nguyên được giữ lại là **Các container được giữ lại**. Khi tùy chọn này tắt, **Dừng stack** sẽ xóa danh sách **Các container cần xóa** sau khi ứng dụng thoát. Việc chuyển đổi chế độ sẽ hủy bản xem xét trước đó và lấy một digest mới; nút xác nhận vẫn bị vô hiệu hóa trong khi bản xem xét thay thế đang tải, chưa hoàn tất hoặc không được bộ điều khiển hỗ trợ. Người xem có thể kiểm tra cùng danh mục đó nhưng không thể thực thi cả hai thao tác dừng. Các container được giữ lại vẫn hiển thị trong chẩn đoán runtime ngay cả khi trạng thái ứng dụng là **Đã dừng**. Cả hai chế độ đều không xóa bản phát hành đã chọn, và cả hai đều vô hiệu hóa việc tự động tiếp tục ứng dụng cho đến khi có thao tác khởi động tường minh.

ID đã chọn chỉ thể hiện ý định khởi chạy. Tình trạng ứng dụng hiện tại và mọi bằng chứng phát hành từ chủ sở hữu mới mô tả quá trình thực thi thực tế. Chỉ riêng bản ghi truyền tải hoặc ID đã chọn không thể khẳng định rằng mọi tiến trình đang chạy đều đã nạp bản phát hành đó. Xem [Ghim một stack cục bộ](./releases.md#pin-a-local-stack) để biết các giới hạn về CLI và khôi phục dữ liệu.

### Nhật ký {#logs}

Trình xem toàn cục bao gồm cả nhật ký ứng dụng cục bộ và nhật ký được sao chép. Hãy chọn chính xác một mã định danh ứng dụng và, tùy chọn, một nút từ xa đã đăng ký. Giá trị mặc định vẫn là nhật ký của daemon; việc chọn **All Apps** (Tất cả ứng dụng) sẽ gỡ bỏ bộ lọc ứng dụng đó.

**Nodes → Diagnostics → Running on this node → Logs** chuyển cả thông tin ứng dụng và nút trong sổ đăng ký vào `/logs?app=…&node=…`. Tính năng này hoạt động ngay cả với các ứng dụng có dự án production chưa được đăng ký trên máy cục bộ. Cùng màn hình chẩn đoán đó cũng hiển thị đánh giá tình trạng tổng thể và từng bước kiểm tra riêng lẻ của mỗi ứng dụng, tách biệt với trạng thái tiến trình: một tiến trình đang trực tuyến vẫn có thể có hàng đợi thư không khỏe mạnh.

Phần chẩn đoán báo cáo tầng truyền tải RPC, xác thực, độ mới của heartbeat và thời điểm thử lại một cách tách biệt với hàng đợi tồn đọng của quá trình sao chép và các xác nhận đã nhận. Lỗi đọc giữ nguyên nguyên nhân gốc thay vì hiển thị như một hàng đợi trống hoặc một nút chưa được kiểm tra. Các thao tác sửa chữa lịch sử hiển thị riêng số lượng đã xác minh và đã khôi phục; nhật ký đối soát không đọc được vẫn được giữ ở mức cảnh báo. Cách diễn giải tương tự cũng có sẵn qua lệnh `omnitron node check <id>`; xem [chẩn đoán vận hành](./diagnostics.md#rpc-connection-and-replication).

Phần chẩn đoán tách biệt kênh sao chép khỏi bộ chuyển tiếp đo lường từ xa tùy chọn. Mọi nút đã được cập nhật đều công khai trạng thái quan sát bộ chuyển tiếp của mình: một controller có thể báo cáo bộ tổng hợp cơ sở dữ liệu cục bộ; một worker báo cáo rõ ràng là **không áp dụng** và trỏ tới cơ chế sao chép bền vững. Một endpoint bị thiếu trên backend phiên bản cũ sẽ giữ trạng thái **không khả dụng**, tương tự như các lỗi xác thực và kết nối. CLI và Console diễn giải cùng một giao ước; dữ liệu thiếu không bao giờ bị suy diễn thành chỉ số khỏe mạnh hay không mất dữ liệu.

Chế độ trực tiếp thăm dò `OmnitronLogs.streamLogs`; các khoảng thời gian và trang cũ hơn sử dụng `queryLogs`. Cả hai đều áp dụng cùng các bộ lọc nút, ứng dụng, mức độ và nhãn. Phân trang lịch sử đóng băng cả hai cận `from` và `to` và đọc lại hàng ranh giới trên mỗi trang; nếu lịch sử dịch chuyển bên dưới con trỏ, Console sẽ nhắc bạn làm mới thay vì bỏ sót hoặc lặp lại các mục. Việc xóa bộ lọc vẫn giữ nguyên các tham số URL của dự án và stack đang chọn. Ô tìm kiếm ứng dụng, nút và nội dung thông điệp vẫn luôn hiển thị. **Filters** (Bộ lọc) mở rộng phần nhãn, mức độ, khoảng thời gian và lệnh CLI có thể sao chép; bộ đếm của nó hiển thị số nhóm bộ lọc nâng cao đang hoạt động ngay cả khi đang thu gọn. Việc thu gọn bảng điều khiển này không đặt lại truy vấn. Trên màn hình hẹp, nội dung thông điệp nằm trên một dòng riêng và có thể mở rộng bằng phím Enter, Space hoặc con trỏ, kể cả với các mục không có siêu dữ liệu có cấu trúc. Màu chữ và màu mức độ nghiêm trọng tuân theo giao diện sáng hoặc tối đang kích hoạt.
Tìm kiếm khớp chính xác chuỗi văn bản thông điệp theo nghĩa đen trong các bản ghi đã lưu. Bộ lọc mức độ khớp chính xác từng mức đã chọn trong cả chế độ xem trực tiếp và lịch sử. Chọn `unknown` để tìm các thông điệp có nguồn không cung cấp mức độ nghiêm trọng nhận diện được. Để lọc tương tự trên một nút từ xa, hãy dùng `omnitron logs <app> --node <node> --level unknown`. Bộ lọc CLI theo thứ bậc như `--level warn` cũng bao gồm các mức nghiêm trọng cao hơn. Mở rộng một hàng để kiểm tra nút nguồn, siêu dữ liệu có cấu trúc và—khi có `traceId`—chuyển thẳng tới dấu vết phân tán tương ứng trong **Dấu vết** (Traces) mà không làm mất bộ lọc nhật ký của bạn.

Nút sao chép cung cấp lệnh `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` cho phạm vi ứng dụng/nút đang chọn. Các bộ lọc tìm kiếm, mức độ và thời gian không được đưa vào lệnh cơ bản đó; tùy chọn `--grep` của CLI là một biểu thức chính quy. Sử dụng **Clear filters** (Xóa bộ lọc) để xóa các bộ lọc nhật ký đang áp dụng mà không làm mất không gian làm việc đang chọn.

Quản trị viên có vai trò bao gồm `OmnitronTelemetry.previewReset` và `OmnitronTelemetry.resetHistory` cũng sẽ thấy nút **Reset history** (Đặt lại lịch sử) trên trang **Nhật ký**. Hộp thoại xác nhận sử dụng `ReviewDialog` của Prism kèm cụm từ xác nhận phải nhập tay (`RESET LOGS` hoặc `RESET BOTH`) và cung cấp tùy chọn **Check audit record** (Kiểm tra bản ghi kiểm toán) nếu phản hồi xác nhận bị thất lạc, tương ứng với [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Chỉ số {#metrics}

**Chỉ số** sử dụng biểu đồ Prism cho CPU và bộ nhớ thường trú, với các khung thời gian 5 phút, 15 phút và 1 giờ. Các khoảng gộp dữ liệu lần lượt là giá trị trung bình mỗi 10 giây, 30 giây và 1 phút. Nhãn thời gian dùng múi giờ cục bộ của trình duyệt; giá trị byte dùng đơn vị nhị phân (KiB, MiB, GiB). Chỉ số CPU không bị giới hạn trần ở mức 100%.

Trong không gian làm việc hệ thống, các thẻ tóm tắt tiến trình của controller. Trong một dự án, chúng đếm các ứng dụng thuộc những stack đang chọn, sử dụng cùng danh mục kiểm kê với **Ứng dụng** (Applications). Lịch sử giữ nguyên danh tính của chỉ số, ứng dụng và nút báo cáo. Bí danh stack từ xa được phân giải từ các bản triển khai stack và sổ đăng ký nút; một tên ứng dụng trùng khớp trên máy khác sẽ không được tính vào. Tổng theo ứng dụng là chế độ mặc định; các đường biểu diễn tiến trình con chỉ hiển thị khi người dùng bật thêm và không được cộng dồn vào tổng của tiến trình cha.

- Chọn một thẻ chuỗi dữ liệu bằng con trỏ hoặc bàn phím để ẩn/hiện nó, đồng thời so sánh trực tiếp các nguồn CPU và bộ nhớ đã gắn nhãn (bao gồm cả chế độ hiển thị thu gọn dễ tiếp cận trên màn hình di động).
- **Data** (Dữ liệu) mở một bảng có thể cuộn bằng bàn phím hiển thị giá trị mới nhất, trung bình, đỉnh, số lượng mẫu và thời điểm lấy mẫu cuối. Giá trị trung bình và đỉnh phản ánh các khoảng gộp được trả về, không phải cực trị thô ở mức từng sự kiện.
- Các khoảng gộp bị thiếu sẽ làm ngắt đoạn đường biểu đồ. Một khung thời gian trống và một truy vấn thất bại có trạng thái khác nhau; các lần làm mới thất bại vẫn giữ lại biểu đồ trước đó kèm cảnh báo hiển thị rõ ràng. Phần chẩn đoán lưu trữ cũng tách biệt việc chủ động giảm tần suất lưu trữ khi dung lượng đĩa chịu áp lực (`sampledOut`, hiển thị trong chi tiết trạng thái mà không phát cảnh báo) khỏi tình trạng mất dữ liệu do tràn bộ đệm (`droppedSamples`).
- **Live** điều khiển chu kỳ thăm dò 10 giây. Nút làm mới thủ công vẫn luôn khả dụng. Khi thay đổi phạm vi hoặc khung thời gian, dữ liệu cho lựa chọn mới sẽ được tải một lần ngay cả khi chế độ Live đang tạm dừng.
- Việc tiếp nhận nhật ký được thiết kế rõ ràng trên phạm vi toàn daemon. Bảng tùy chọn **Log store** (Kho nhật ký) hiển thị tổng số lượng tích lũy cho mọi dự án, độc lập với khung thời gian đang chọn. Quá trình quét kho lưu trữ chỉ chạy khi bảng này đang mở rộng, tối đa một lần mỗi phút một cách tự động.
- Quản trị viên có quyền `OmnitronTelemetry.previewReset` và `OmnitronTelemetry.resetHistory` có thể mở **Reset history** (Đặt lại lịch sử) từ **Chỉ số** để xem trước và cắt gọn lịch sử chỉ số của controller (`RESET METRICS` hoặc `RESET BOTH` trong `ReviewDialog`), với nút **Check audit record** (Kiểm tra bản ghi kiểm toán) khả dụng nếu không rõ kết quả phản hồi.

Sử dụng [Trình tạo bảng điều khiển](#dashboard-builder) trong bất kỳ không gian làm việc nào để kết hợp các bảng hiển thị. **Chỉ số** và **Trình tạo bảng điều khiển** dùng chung một trình đọc lịch sử, vì vậy việc thay đổi khoảng thời gian sẽ không phải nạp lại danh mục tiến trình, số lượng nhật ký hoặc trạng thái lưu trữ.

### Cấu trúc liên kết {#topology}

Hành động **Workspace** (Không gian làm việc) mở [trình chỉnh sửa đích triển khai](./topology.md): các bản nháp có phiên bản, xác thực vị trí đặt, bảng **Replica capacity** (Sức chứa replica, kèm nút **Add replicas to draft** khi `capacity` của stack được khai báo), bằng chứng kết nối và quy trình phê duyệt sau rà soát. Các đích đã được chấp nhận tách biệt khỏi cấu hình triển khai và khởi động lại; trình chỉnh sửa này không thực thi việc di trú trong runtime.

`/topology` là sơ đồ triển khai được dựng từ `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` và `OmnitronInfra.listContainers`. Nó hiển thị các máy, ứng dụng, dịch vụ đã cấp phát và cổng kết nối của stack đang chọn. Các cạnh biểu diễn quyền sở hữu/phụ thuộc dịch vụ đã khai báo, chứ không phải lưu lượng mạng quan sát được. Kết quả đọc chưa đầy đủ sẽ được gắn nhãn rõ ràng.

Đồ thị mở ra ở tỷ lệ dễ đọc (100% khi một thẻ vừa khung hình), thay vì thu nhỏ mọi bản triển khai vào vừa cửa sổ. Các thẻ Prism thu gọn hiển thị tên, trạng thái và các chỉ số chính; danh sách tiến trình, mã định danh image và cấu hình đầy đủ nằm trong trình kiểm tra. Đồ thị phụ thuộc sử dụng các làn bên tiêu thụ/bên cung cấp với rãnh định tuyến rõ ràng; trên màn hình hẹp chúng chuyển thành một cột. Các đồ thị không có bằng chứng phụ thuộc sử dụng lưới thu gọn. Trình kiểm tra Kết nối (Connections) giải thích bằng chứng cho từng liên kết.

Thanh công cụ cung cấp chức năng tìm kiếm nút, chế độ xem đồ thị và danh sách, thu phóng, khóa vị trí, toàn màn hình và làm mới. **Fit graph** (Vừa khung đồ thị) hiển thị mọi nút. Nhấp vào tỷ lệ phần trăm để quay lại mức tỷ lệ dễ đọc. Kéo vùng vẽ để di chuyển khung nhìn, chụm tay để thu phóng, hoặc giữ Ctrl/Command khi cuộn để thu phóng. Khi vùng vẽ đang được tiêu điểm, các phím mũi tên dùng để di chuyển khung nhìn, `+` và `-` để thu phóng, `0` để thu vừa đồ thị và `1` để khôi phục góc nhìn dễ đọc. Bản đồ thu nhỏ có phần lề bao quanh khung nhìn và xuất hiện khi vùng vẽ có đủ không gian, kể cả khi trình kiểm tra đang mở.

Kéo một thẻ để thay đổi vị trí của nó. Thẻ đang được chọn tiêu điểm có thể di chuyển bằng các phím mũi tên. Giữ Shift để di chuyển bước xa hơn. **Lock node positions** (Khóa vị trí nút) giúp tránh việc dịch chuyển ngoài ý muốn. Vị trí sắp đặt được lưu bền vững qua các lần thăm dò và tải lại trang trên trình duyệt này cho dự án và stack đang chọn. **Arrange nodes** (Sắp xếp nút) xóa các vị trí đã lưu đó và khôi phục bố cục thích ứng. Việc tìm kiếm hoặc chọn một nút sẽ đưa nó vào tầm nhìn ở tỷ lệ dễ đọc. Di chuyển thẻ chỉ thay đổi vị trí của nó trên bản đồ.

Các liên kết đã khai báo sử dụng các cổng riêng biệt và uốn vòng tránh các thẻ nằm chắn giữa. Các phụ thuộc dùng chung sử dụng các đường dẫn tách biệt. Kết nối giữa các thẻ trong cùng một cột tận dụng khoảng trống bên cạnh chúng. Vùng vẽ rộng đặt các nhóm triển khai cạnh nhau. Màn hình hẹp hiển thị thành một cột. Chọn một nút để làm nổi bật các liên kết trực tiếp của nó hoặc chọn **Focus links** (Tập trung liên kết) để cô lập chúng. Mở **Connections** (Kết nối) để xem bằng chứng đã ghi nhận. Nếu một thẻ che khuất đường nối, mối quan hệ của nó vẫn khả dụng trong danh sách này.

Chọn một nút sẽ mở trình kiểm tra bên cạnh đồ thị trên cửa sổ rộng và dạng trang hộp thoại trên cửa sổ hẹp. Các tab Prism cung cấp thông tin tổng quan, kết nối, cấu hình, chỉ số và nhật ký hiện có. Lịch sử CPU/bộ nhớ cho các ứng dụng cục bộ được lấy từ dịch vụ chỉ số, không phải từ các mẫu tự tạo khi ngăn kéo mở ra. Các chỉ số cập nhật theo chu kỳ thăm dò; thay đổi phạm vi sẽ xóa lựa chọn cũ. Dung lượng máy chủ không xác định sẽ không được hiển thị dưới dạng đồng hồ đo. Các nút điều khiển vòng đời cục bộ tuân theo quyền của Console; ứng dụng từ xa vẫn được quản lý thông qua stack sở hữu chúng.

### Container {#containers}

`/containers` trong không gian làm việc Omnitron hiển thị danh mục Docker của controller này, bao gồm cả các container thuộc tầng điều khiển và những container chưa được gán. Trong một dự án, **All stacks** (Tất cả stack) hiển thị các container cục bộ thuộc sở hữu của dự án đó và liên kết tới các stack từ xa của nó. Việc chọn một stack cục bộ sẽ thu hẹp bảng theo các nhãn sở hữu đã đăng ký của stack đó. **Local total** (Tổng cục bộ) đếm số hàng trong phạm vi đó.

Khi chọn một stack từ xa hoặc stack cụm, hệ thống hiển thị hạ tầng ở chế độ chỉ đọc được nhóm theo nút, với cùng dữ liệu quan sát như trang chi tiết stack. Mỗi hàng khả dụng hiển thị dịch vụ và container, kèm theo các cổng được báo cáo, vòng đời, tình trạng sức khỏe và thiết lập. Một nút có thể báo cáo danh mục trống. Một danh mục không khả dụng sẽ hiển thị phạm vi bao phủ của nó và mọi lý do được báo cáo. Mở rộng **Configured services** (Dịch vụ đã cấu hình) để kiểm tra các khai báo mà trạng thái runtime vẫn chưa được quan sát.

Truy cập trực tiếp sẽ tải các vị trí stack còn thiếu thông qua kho dự án dùng chung. Các vị trí chưa xác định sẽ hiển thị trạng thái đang tải; lỗi đọc sẽ giải thích nguyên nhân thất bại và cung cấp nút Thử lại. Trang này không bao giờ coi siêu dữ liệu stack không khả dụng là bằng chứng cho thấy không có stack từ xa nào tồn tại. Thanh trạng thái phụ trách việc làm mới liên tục, và các tác vụ đọc đồng thời dùng chung một yêu cầu.

Danh mục hiển thị trạng thái quan sát được, image, tình trạng sức khỏe, các cổng đã công khai và phạm vi. Trạng thái **Chưa được báo cáo** (Not reported) không đồng nghĩa với việc khỏe mạnh, và **Chưa sẵn sàng** (Not ready) kiểm tra đầu dò container gốc mới nhất (`probeIssue`) độc lập với tình trạng sức khỏe tổng hợp của Docker. Mở **Check space** (Kiểm tra dung lượng) để xem mức dự phòng ổ đĩa máy chủ, giới hạn ghi MinIO (có cơ chế bảo vệ ảnh chụp hết hạn để không thể tái sử dụng các ước tính cũ) và các lượt giữ chỗ lô lưu trữ đang hoạt động hoặc tạm dừng. Bạn có thể xem nhật ký trực tiếp từ một hàng. Các thao tác khởi động, dừng, gỡ bỏ và tải nhật ký đều gắn kết từng thay đổi với chính xác Docker ID của container đã được rà soát (`expectedContainerId`), hiển thị tiến trình trên container bị ảnh hưởng, đối soát các phản hồi chưa được xác nhận qua các lần làm mới và ngăn chặn các thao tác trùng lặp đồng thời để một cú nhấp chuột cũ không thể tác động lên container vừa được tạo lại. Sau một yêu cầu vòng đời, Console làm mới danh mục quan sát được trước khi cho phép thao tác tiếp theo. Lỗi hết thời gian chờ hoặc mất kết nối RPC có nghĩa là không có xác nhận phản hồi: thao tác có thể đã hoàn tất trước đó. Console hiển thị sự không chắc chắn này và không bao giờ tự động phát lại thay đổi. Nếu lần làm mới đó cũng thất bại, bảng sẽ giữ lại danh mục gần nhất kèm một thông báo lỗi đọc riêng biệt; hãy kiểm tra trạng thái hiện tại trước khi thử lại. Các lỗi khác giữ nguyên lý do đã báo cáo. Các hành động vòng đời vẫn tuân thủ phân quyền vai trò và quyền sở hữu. Chỉ báo **Chỉ đọc** (Read only) giải thích các hạn chế của cụm hoặc nền tảng; hãy đưa tiêu điểm vào chỉ báo đó để xem lý do.

### Triển khai {#deployments}

Mở **Deployments** trong không gian làm việc hệ thống để xem các lượt truyền tải và lần khởi chạy đã được ghi nhận trên các dự án. Chọn một dự án hoặc stack để thu hẹp bảng. Một stack đã được ghi nhận với chủ sở hữu xác định sẽ liên kết tới stack của dự án đó. Mở **Stacks** để kiểm tra trạng thái hiện tại, **Releases** để chọn bản dựng hoặc **Audit** để xem toàn bộ lịch sử sự kiện.

Bảng mặc định hiển thị lần khởi chạy được ghi nhận gần nhất cho mỗi stack, bao gồm nguồn, tác nhân và bản phát hành khi được ghi nhận. Điều này không chứng minh những gì đang chạy ở thời điểm hiện tại. Bảng ứng dụng cũ (legacy) riêng biệt lưu giữ các bản ghi cũ hơn, nơi các nhãn phiên bản được yêu cầu và trạng thái thành công chưa thiết lập nên một lượt triển khai artifact thực sự. Đường dẫn thay đổi dữ liệu cũ của bảng này đã bị vô hiệu hóa trong cả RPC lẫn Console; hãy sử dụng quy trình phát hành/stack để triển khai hoặc quay lại bản phát hành trước đó.

Các quan sát truyền tải bám theo dự án và stack đã chọn, bao gồm cả các cấu hình đã nhập (imported). Mỗi hàng hiển thị node, ứng dụng, pha cuối cùng và thông báo chẩn đoán. **Transfer details** hiển thị ID thao tác, thời điểm quan sát và bất kỳ ID bản phát hành nào (nếu có). Một quan sát cũ hoặc bị gián đoạn sẽ hiển thị rằng trạng thái hoàn tất là không xác định. Các controller phiên bản cũ hơn có thể trả về các quan sát chưa được gán nguồn, những quan sát này có một danh sách mở rộng riêng. Trang chỉ yêu cầu các chế độ xem được cấp phép cho người dùng hiện tại. CLI cung cấp cùng các quan sát đó thông qua `omnitron stack progress`.

### Cảnh báo {#alerts}

Mở **Alerts** trên thanh điều hướng toàn cục để xem cảnh báo trên tất cả các không gian làm việc. Khi thanh trạng thái hiển thị số lượng cảnh báo đang kích hoạt, hãy chọn vào đó để đi thẳng tới **Active Alerts** tại `/alerts#firing`. Thao tác này cũng hoạt động từ trong một không gian làm việc của dự án. Liên kết trên thanh trạng thái yêu cầu quyền đọc tóm tắt cảnh báo, cảnh báo đang kích hoạt và các quy tắc.

Thông báo trên desktop và âm thanh sử dụng quyền đọc cảnh báo đang kích hoạt. Lần đọc thành công đầu tiên sẽ ghi lại những gì vốn đã đang kích hoạt. Các cảnh báo tiếp theo có mức độ nghiêm trọng bằng hoặc cao hơn mức đã chọn trong **Settings** có thể thông báo cho bạn từ bất kỳ trang nào, kể cả thẻ trình duyệt chạy nền. Việc thu hồi quyền truy cập hoặc đăng xuất sẽ hủy bỏ các lượt đọc đang chờ. Một phiên được cấp quyền mới sẽ bắt đầu với danh sách cảnh báo đang kích hoạt riêng.

Danh sách đang kích hoạt hiển thị tối đa 100 cảnh báo kích hoạt gần nhất cùng mức độ nghiêm trọng, thông điệp và thời điểm kích hoạt. Một cảnh báo đã được xác nhận (acknowledged) vẫn nằm trong danh sách cho đến khi được giải quyết. Nếu các cảnh báo đã tự hết trước khi bạn mở liên kết, mục này sẽ hiển thị không có cảnh báo nào đang kích hoạt. Việc xác nhận cảnh báo và chỉnh sửa quy tắc của nó đều yêu cầu quyền tương ứng; các thao tác cập nhật và xóa quy tắc sẽ truyền `expectedRevision` lạc quan (optimistic) để các chỉnh sửa đồng thời thất bại một cách rõ ràng thay vì âm thầm ghi đè lẫn nhau.

Ngăn kéo **Notifications** hợp nhất (được xây dựng bằng `NotificationCenter` của Prism) kết hợp thông báo cảnh báo và luồng xử lý (flow) vào một nguồn cấp dữ liệu duy nhất và đồng bộ hóa trạng thái đã đọc riêng tư theo từng tài khoản giữa các thẻ trình duyệt thông qua `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` và sự kiện đẩy `daemon.inbox_changed`. Các hộp thoại rà soát sử dụng `ReviewDialog` của Prism để tiêu đề và các thao tác xác nhận luôn nằm trong tầm nhìn khi cuộn qua các danh mục dài.

### Pipeline {#pipelines}

Mở **Pipelines** để chỉnh sửa các định nghĩa và **Runs** để kiểm tra từng bước của một lượt chạy đã được ghi nhận. Không gian làm việc được chọn sẽ lọc các định nghĩa theo đích (target) hiện tại của chúng và lọc các lượt chạy theo các đích đã lưu tại thời điểm tiếp nhận; bạn có thể tìm kiếm trực tiếp các lượt chạy và kiểm tra tên tự động hóa gốc của từng lượt chạy cùng với phạm vi đích của nó. Một định nghĩa có đích nằm ở nhiều stack sẽ xuất hiện trong từng không gian làm việc tương ứng. Một biên nhận cũ (legacy) chỉ có dự án sẽ xuất hiện dưới mục **All stacks** của dự án đó. Các lượt đọc thất bại ở những trang sau vẫn giữ nguyên `page` hiện tại trong `AdminDataTable` để nút **Previous page** luôn có thể truy cập được.

**Cancel run** hiển thị cảnh báo trước khi hủy để nhắc người vận hành rằng tiến trình từ xa vẫn có thể tiếp tục chạy sau khi hủy và việc hủy không hoàn tác các thay đổi từ xa. Nếu phản hồi RPC hủy bị mất hoặc thất bại, Console sẽ làm mới ID lượt chạy và pipeline gốc (không bao giờ tự động thử lại thao tác hủy) và hiển thị trạng thái quan sát được hoặc tình trạng không khả dụng kèm theo cảnh báo kiểm tra tác vụ từ xa trên node. Cả các hàng trong lịch sử lượt chạy (ngay cả khi không có quyền xem chi tiết) lẫn chi tiết lượt chạy đều hiển thị cảnh báo kiểm tra tác vụ từ xa đối với các lượt chạy ở trạng thái `cancelling`, `cancelled` và `interrupted`. Các lượt chạy có bất kỳ bước nào báo cáo `remoteOutcome === 'unconfirmed'` sẽ hạ cấp xuống trạng thái cảnh báo, giữ lại chưa cấp biên nhận xác nhận dựng và triển khai (hiển thị **Unconfirmed** trong hoạt động triển khai), loại trừ các bước dựng chưa được xác nhận khỏi bước dựng hoàn tất gần nhất, và gắn nhãn kết quả bước (`· Script exited`, `· Remote command exited`, hoặc `· Remote command unconfirmed`). Từ một lượt chạy bị gián đoạn, hãy dùng **Inspect remote receipts** để kiểm tra đích hoặc **Continue remaining steps** để tiếp tục phần công việc đã được rà soát. Khi đóng ngăn kéo chi tiết lượt chạy, tiêu điểm bàn phím được khôi phục về khung nhìn bảng lịch sử lượt chạy (hoặc ô tìm kiếm) trong trường hợp quá trình polling nền đã loại lượt chạy đó khỏi bộ lọc đang hoạt động, đồng thời bỏ qua hiệu ứng trượt khi có `prefers-reduced-motion: reduce`.

### Truy vết {#traces}

`/traces` là trình xem dấu vết phân tán ở phạm vi hệ thống được hỗ trợ bởi `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` và `OmnitronTraces.getServiceMap`. Khi điều hướng từ `traceId` của một mục nhật ký, hệ thống sẽ mở và tải trực tiếp các dấu vết khớp trong một truy vấn duy nhất mà vẫn giữ nguyên ngữ cảnh điều hướng. Danh sách dấu vết gọi thăm dò (poll) `queryTraces` mỗi 15 giây (tạm dừng khi hộp thoại chi tiết dấu vết đang mở, hỗ trợ làm mới thủ công qua nút trên thanh công cụ hoặc phím `R`).

Lọc danh sách dấu vết gần đây (tối đa 50 dấu vết khớp, phân trang 10 hàng mỗi trang qua `AdminDataTable`) theo **Service**, **Operation** và **Min duration (ms)**, hoặc đặt lại toàn bộ bộ lọc chỉ bằng một cú nhấp. Chọn một hàng dấu vết sẽ mở hộp thoại modal **Trace details** hiển thị **`TraceTimeline`**, cho thấy dịch vụ, thao tác, thanh dòng thời gian tương đối, thời lượng và nhãn trạng thái `ok` / `error` của từng span. Phía trên danh sách, **Service map** mặc định được thu gọn sau nút bật/tắt; khi mở rộng, mục này chạy chu kỳ thăm dò `getServiceMap` 15 giây riêng và lập bảng số lượt gọi từ nguồn tới đích, độ trễ trung bình và tỷ lệ phần trăm lỗi (được làm nổi bật bất cứ khi nào `row.errorRate > 0`).

### Node {#nodes}

`/nodes` — danh mục node trong cụm máy chủ (fleet). Đối với mỗi node:
- Trạng thái, hostname, dấu thời gian xuất hiện gần nhất.
- Thanh thời gian hoạt động (90 ngày với các đoạn xanh lục/vàng/đỏ — được cung cấp bởi `getUptimeBar`).
- Thời điểm kiểm tra sức khỏe (health-check) được ghi nhận gần nhất sẽ làm mới cùng trạng thái node, độc lập với quá trình tổng hợp lịch sử chậm hơn. Lượt đọc lịch sử không khả dụng sẽ giữ lại bằng chứng gần nhất và hiển thị cảnh báo.
- Kiểm tra kết nối SSH.
- Các thao tác trên từng node: rút tải (drain), gỡ bỏ, chỉnh sửa.
- Khi chỉnh sửa host, cổng SSH, người dùng hoặc phương thức xác thực của một node, mọi bản nháp thông tin xác thực SSH đã nhập sẽ bị xóa và nút **Save** bị chặn cho đến khi một khóa trong danh sách hoặc mật khẩu được chọn tường minh cho đích mới; các khóa được phát hiện không bao giờ được tự động chọn. Đổi tên node vẫn giữ nguyên thông tin xác thực đã lưu. Thay thế một khóa có mã hóa yêu cầu nhập cụm mật khẩu (passphrase) mới hoặc đánh dấu tường minh tùy chọn xóa cụm mật khẩu đã lưu. Mất quyền truy cập khám phá khóa sẽ chỉ xóa các trường khóa và cụm mật khẩu.
- **Diagnose** báo cáo mức độ tham gia cụm (cluster), các ứng dụng node không khỏe mạnh (cho hết hạn các lượt kiểm tra sẵn sàng cũ thay vì hiển thị kết quả đạt cũ như hiện tại) và các thao tác tiếp nhận (recipient operations) được backend đó công bố; bộ lọc node không khỏe mạnh vẫn giữ tiêu điểm trong khi điều tra chẩn đoán theo phạm vi. Bằng chứng tham gia bị thiếu từ daemon phiên bản cũ hơn được hiển thị là không xác định.

- **Install Omnitron** (`InitialInstallDialog`, `OmnitronNodes.installInitialNode` / `getInitialNodeInstall`): hiển thị cho người dùng `admin` trên các node Linux x86-64 không phải cục bộ đang ngắt kết nối và chưa có Omnitron hoạt động (chuyển sang **Installation status** khi đang có yêu cầu thực thi). Việc mở hộp thoại sẽ đọc thụ động bản ghi `InitialNodeInstall` hiện có của controller mà không làm thay đổi bất kỳ dữ liệu nào; khi xác nhận **Install**, hệ thống chỉ gửi `nodeId` đã đăng ký và một ID yêu cầu UUIDv4 do client tạo (không bao giờ gửi đường dẫn, lệnh, tài khoản hay URL) và không cài đặt ứng dụng nào. Controller chọn bản phân phối Linux x64 `v24.10.0` đã phát hành từ chính commit sạch của nó (`xec publish-initial-runtime`), kiểm tra các gói/tài khoản/đĩa/systemd, cài đặt và xác minh `Owner PID`, `Guardian PID` và `Backend PID` cùng cơ chế cập nhật được quản lý, đồng thời bật khởi động cùng hệ thống. Hộp thoại theo dõi yêu cầu đang hoạt động trong `sessionStorage` theo từng thẻ trình duyệt (yêu cầu ngữ cảnh bảo mật), thăm dò mỗi 2 giây qua các pha (`inspecting` → `preparing` → `transferring` → `installing` → `registering` → `starting` → `verifying` → `ready` / `blocked`), chỉ hiển thị **Retry** khi có từ chối `retryable: true` trước giai đoạn chuẩn bị, giữ mục thu gọn **Installation details** (`Node`, `Request`, `Commit`, `Artifact SHA-256`, `Updated`), bảo toàn quá trình cài đặt đang chạy khi đóng hộp thoại (mở lại sẽ đọc bản ghi gốc trên controller), cung cấp **Check status** khi có cảnh báo/chặn và tự động làm mới danh mục node khi hoàn tất.

Trong **Nodes → Managed backend updates**, quản trị viên chọn bản dựng và thứ tự máy chủ. **Stage from controller catalog** phân phối runtime niêm phong (sealed runtime) tương ứng tới từng máy chủ. Quá trình chuẩn bị trả về một liên kết ngay lập tức và hiển thị tiến trình thẩm định (qualification), bộ đếm thời gian đã trôi qua trực tiếp, các chip **Current at preflight**, và `preflightSelectionRevision` dưới mục **Owner and rollback details**. Hãy rà soát ứng viên, chủ sở hữu và đích quay lui (rollback) của từng máy chủ trước khi chọn **Apply reviewed plan**. Bố cục hẹp sẽ tự xuống dòng các chip trạng thái triển khai và đích có nội dung dài (`multilineChipSx`), đặt **Check status** trước **Latest rollout**, và đưa tiêu điểm bàn phím về tiêu đề **Managed backend updates** trước khi **Apply reviewed plan** hoặc **Reconcile node status** bị vô hiệu hóa hoặc biến mất khi gửi (ngăn phím Enter bị giữ làm kích hoạt phần tử điều khiển kế bên). Các tham số URL `?rollout=` lặp lại hoặc bỏ trống sẽ bị từ chối kèm đặt lại **Latest rollout**; một lớp bảo vệ gồm `sessionStorage` theo từng thẻ trình duyệt + trạng thái đang thực thi (in-flight) sẽ chặn các cú nhấp lập kế hoạch/áp dụng trùng lặp trong khi đối soát, loại bỏ các biên nhận cũ hoặc lùi phiên bản (`discardSuperseded`), cung cấp các nút điều khiển **Check status** và **Follow request**, và tự động làm mới bảng node khi đợt triển khai đạt trạng thái kết thúc. Người có quyền xem có thể mở lại biên nhận để xem phần nào đã hoàn tất và quá trình thực thi dừng lại ở đâu. Xem [bàn giao cụm máy chủ](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) để biết cách chuẩn bị (staging) artifact, các lệnh CLI và quy trình khôi phục.

### Sao lưu {#backups}

Mở **Hạ tầng → Sao lưu** (`/backups`, phạm vi hệ thống) để kiểm tra mức độ bao phủ sao lưu, bản ghi lưu trữ và biên nhận tác vụ mà không chạy các thao tác thay đổi trạng thái. Trang này yêu cầu ít nhất một trong các quyền `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` hoặc `OmnitronBackups.listOperations`. Cả **Sao lưu** (`/backups?tab=archives|operations`) và **Cài đặt** (`/settings?tab=sessions|security|notifications`) đều hỗ trợ URL `?tab=` có thể đánh dấu trang, lịch sử Tiến/Lùi của trình duyệt và cơ chế dự phòng theo quyền; **Cài đặt** tải các phiên đang hoạt động theo yêu cầu. Mỗi tab tải độc lập khi mở kèm nút **Làm mới** thủ công và ẩn các hàng trước đó nếu thao tác đọc thất bại:

- **Mức độ bao phủ** (`getBackupStatus`): cảnh báo tạm dừng tiếp nhận hoặc tác vụ chưa được xác nhận, các lịch trình đã cấu hình (lần chạy tiếp theo, kết quả lần chạy gần nhất, số lần thất bại, số lượng bị bỏ qua và bị loại trừ), các mục loại trừ theo lịch trình và mức độ bao phủ theo từng stack.
- **Bản lưu trữ** (`listBackups`): bảng có thể tìm kiếm theo nguồn gốc, cơ sở dữ liệu, bucket hoặc ID bản lưu trữ với ngày theo UTC và kích thước, ghi rõ các nguồn gốc cũ chưa được ghi nhận và phạm vi thân đối tượng.
- **Tác vụ** (`listOperations`): các biên nhận sao lưu/khôi phục đang chờ xử lý và đã rà soát, bao gồm ID tác vụ và trạng thái `Reviewed · outcome still unknown`.

Các bản ghi lưu trữ và tên lịch trình được hiển thị lấy từ chỉ mục của bộ điều khiển; chúng không xác minh khả năng kết nối tới đích hay chứng minh mức độ sẵn sàng khôi phục. Hãy sử dụng [`omnitron backup`](./cli.md#backups) cho các thao tác thay đổi trạng thái và khôi phục vận hành.

### Dự án {#projects}

`/projects` là sổ đăng ký dự án ở phạm vi hệ thống, được làm mới mỗi 15 giây khi tab đang hiển thị và được phản chiếu bởi bộ chuyển đổi không gian làm việc trên thanh tiêu đề. Tìm kiếm các dự án đã đăng ký theo tên hoặc đường dẫn; mỗi thẻ hiển thị tên hiển thị và định danh sổ đăng ký của dự án, số lượng stack đang hoạt động trên tổng số stack đã đăng ký (tách riêng nguồn cấu hình chính và nguồn nhập), đường dẫn thư mục tuyệt đối, các stack đã bật và thời gian đã đăng ký; chọn thẻ sẽ mở không gian làm việc của dự án đó. Các thao tác chỉnh sửa đăng ký có cơ chế bảo vệ chống rà soát lỗi thời khi siêu dữ liệu dự án thay đổi đồng thời.

Các hành động khả dụng tuân theo quyền `OmnitronProject`:

- **Tạo dự án** (`reviewProjectCreation` và `createProject`) — khởi tạo khung một dự án mẫu đã được rà soát.
- **Thêm dự án hiện có** (`addProject`) — đăng ký một thư mục kho lưu trữ hiện có chứa cấu hình Omnitron (sau khi xem trước bằng `omnitron init --existing --check`).
- **Nhập stack** (`importConfiguration`) — gắn các cấu hình stack trong thư mục con vào dự án đã chọn.
- **Cài đặt dự án** (`updateProject`) — cập nhật đường dẫn kho lưu trữ đã đăng ký và liệt kê các cấu hình stack đã gắn.
- **Gỡ đăng ký** (`removeProject`) — hủy đăng ký dự án mà không xóa bất kỳ tệp hay tài nguyên lưu giữ nào trên đĩa, đồng thời hiển thị lý do chặn (bao gồm `runningStacks > 0`) khi việc gỡ bỏ bị chặn.

### Hệ thống {#system}

Mở `/system` để kiểm tra máy chủ đang chạy daemon. **Host** chọn daemon đã kết nối hoặc một node mesh đã đăng ký khi vai trò của bạn cho phép đọc từ xa. Node đã chọn và tab chi tiết nằm trong URL. Mỗi kết quả đo xác định máy chủ báo cáo, thời điểm thu thập và thời lượng. **Live** thăm dò mỗi năm giây khi tab đang hiển thị. Hãy tạm dừng nó để so sánh các số liệu hoặc dùng **Làm mới ảnh chụp hệ thống** để lấy một lần quan sát.

Trong Omnitron 0.4.15, **Kiểm tra lưu trữ** mở các chỉ số phần cứng khi máy chủ đã chọn báo lỗi. Trên tab **Lưu trữ**, trạng thái phần cứng và dung lượng hệ thống tệp vẫn hiển thị độc lập. Bạn có thể thấy có bao nhiêu thành viên mirror đang đồng bộ ngay cả khi hệ thống tệp còn nhiều dung lượng trống. Xem [Chẩn đoán mirror bị suy giảm](diagnostics.md#host-storage-health).

Bộ điều khiển yêu cầu node đã chọn cung cấp ảnh chụp của chính nó qua mesh đã xác thực. Cả hai đầu đều phải hỗ trợ thao tác đọc này. Nếu một node cũ hơn từ chối thông tin xác thực mesh, trang sẽ nêu tên node và quyền cần kiểm tra. Người dùng vai trò xem có thể chọn một node. Thông tin xác thực của node chỉ có thể trả lời cho chính máy chủ của nó.

Tải CPU, bộ nhớ đã cam kết, điểm gắn kết đầy nhất và thông lượng mạng dùng chung một bản tóm tắt gọn. **Tổng quan** bao gồm thời gian hoạt động của máy chủ và daemon, bộ nhớ tiến trình, bản dựng được báo cáo và tải theo từng lõi có thể mở rộng. **Lưu trữ** liệt kê tất cả các điểm gắn kết được báo cáo theo mức độ sử dụng kèm số byte khả dụng. **Mạng** liệt kê các giao diện ngoài được báo cáo với cả hai họ IP và tốc độ liên kết. Trên các peer đã cập nhật, tốc độ sẽ tổng hợp các giao diện ngoài đang hoạt động ngay khi có mẫu dữ liệu. Các peer cũ hơn báo cáo phạm vi lấy mẫu mạng ban đầu của chúng.

Một ảnh chụp không đầy đủ sẽ nêu tên từng bộ thu thập bị thiếu và lý do. Một peer không khả dụng sẽ giữ lại lần quan sát cuối cùng của chính nó kèm cảnh báo. Chuyển đổi máy chủ sẽ xóa kết quả đo trước đó. Ảnh chụp cũ hơn 15 giây được đánh dấu là lỗi thời. Đồng hồ từ xa chạy nhanh hơn 15 giây được báo cáo riêng. CLI và các agent có thể lấy cùng ảnh chụp đó bằng `omnitron --json system --node <id>`.

### Trình tạo bảng điều khiển {#dashboard-builder}

Mở `/dashboard-builder`, chọn một bảng điều khiển, sau đó chọn **Chỉnh sửa bố cục**. **Thêm bảng** cho phép bạn chọn số lượng ứng dụng và tổng tài nguyên, lịch sử CPU hoặc bộ nhớ được lưu giữ, lỗi và lần khởi động lại, thời gian chạy bộ điều khiển hoặc các cảnh báo đang kích hoạt. Đặt tiêu đề, độ rộng và tên ứng dụng chính xác tùy chọn. Bảng ứng dụng sẽ theo dự án và stack đã chọn. Các bảng bộ điều khiển xác định rõ phạm vi của chúng.

Sử dụng các tùy chọn của bảng để chỉnh sửa, di chuyển lên trước hoặc ra sau (bao gồm di chuyển trực tiếp bằng bàn phím có cơ chế chống xung đột với các chỉnh sửa bố cục đồng thời) hoặc xóa bảng. Các hành động này hoạt động được từ bàn phím. Các thẻ tự động xếp lại thành một cột trên màn hình hẹp. Hành động **Dữ liệu** của biểu đồ mở chính xác các quan sát phía sau nó. Biểu đồ lịch sử sử dụng các mẫu được lưu giữ với dấu thời gian gốc. Các mẫu bị thiếu sẽ để lại khoảng trống. Nguồn không khả dụng hoặc thiếu quyền sẽ hiển thị trên bảng bị ảnh hưởng. Yêu cầu cảnh báo thất bại không thể biến thành số đếm bằng không.

Khi **Live** đang tạm dừng, việc chọn nguồn dữ liệu hoặc khung lịch sử khác sẽ đọc dữ liệu một lần. **Làm mới** yêu cầu một lần quan sát khác.

**Tùy chọn bảng điều khiển → Cài đặt** thay đổi tên, khoảng thời gian làm mới và khung lịch sử. **Bảng điều khiển mới** tạo một bảng trống. **Nhân bản** tạo một bố cục độc lập. **Xuất bố cục** và **Nhập bố cục** truyền JSON có phiên bản giữa các trình duyệt. Thao tác nhập sẽ xác thực bố cục và tạo một bảng điều khiển riêng biệt. Các chỉnh sửa bố cục được lưu trong trình duyệt này. Nếu bộ nhớ từ chối ghi, hãy xuất bố cục phiên trước khi đóng. Tài liệu chứa các định nghĩa bảng và bộ lọc. Số liệu đo và quyền đến từ Console tiếp nhận.

### Cài đặt {#settings}

`/settings` sử dụng bốn tab Prism cho tài khoản đang đăng nhập và các tùy chọn cảnh báo cục bộ trên trình duyệt:

- **Chung** — hiển thị hồ sơ tài khoản hiện tại (tên người dùng, tên hiển thị, vai trò, ID người dùng) cùng với thẻ **Backend runtime** (`BackendRuntimeCard`).
- **Bảo mật** — tự đổi mật khẩu được xác thực phía client bằng `consolePasswordError` trước khi gọi `OmnitronAuth.changePassword`.
- **Phiên** — liệt kê các phiên đang hoạt động từ `OmnitronAuth.getActiveSessions`, đánh dấu phiên `current`, thu hồi từng phiên không phải phiên hiện tại qua `OmnitronAuth.signOut` và cung cấp **Thu hồi tất cả phiên khác** khi có nhiều hơn một phiên khác đang hoạt động.
- **Thông báo** — các công tắc cục bộ trên trình duyệt (`localStorage`) cho thông báo màn hình (yêu cầu quyền `Notification` của trình duyệt khi bật), cảnh báo âm thanh và ngưỡng mức độ nghiêm trọng tối thiểu (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

Tùy chọn giao diện (**Sáng**, **Tối**, **Dùng giao diện hệ thống**) nằm trong menu **Tài khoản** trên thanh tiêu đề thay vì một tab Cài đặt riêng.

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

Access token được lưu trong `sessionStorage` dưới khóa `omnitron_token` (thông qua `SessionTokenStorage` của Prism). Đăng xuất sẽ xóa khóa này và gọi `OmnitronAuth.signOut({ sessionId })`. Các phương thức `signIn`, `validateToken`, `validateSession`, `refreshSession` và `signOut` khai báo quyền truy cập truyền tải ẩn danh. ID phiên vẫn là thông tin xác thực dạng bearer; thao tác đăng xuất đã xác thực còn kiểm tra thêm quyền sở hữu.

## RBAC trong giao diện người dùng {#rbac-in-the-ui}

Ứng dụng web sử dụng ba vai trò người dùng của daemon (`viewer`, `operator`, `admin`) thông qua `OmnitronAccess.describe()`. Phản hồi được xây dựng từ các decorator RPC đang hoạt động và các quy tắc phân quyền. Không có ma trận vai trò nào được duy trì độc lập trong trình duyệt.

| Bề mặt | Hành vi |
| --- | --- |
| Điều hướng và các trang được bảo vệ | Chỉ hiển thị khi phương thức đọc nền tảng được cấp quyền (`/audit` yêu cầu cả `OmnitronAudit.available` và `OmnitronAudit.list`; `/pipelines` của dự án yêu cầu `OmnitronPipelines.listWorkspace`; `/backups` yêu cầu bất kỳ quyền đọc nào của `OmnitronBackups`) |
| Điều khiển thay đổi trạng thái và hộp thoại | Ẩn khi không có năng lực RPC tương ứng |
| Quyền truy cập | Hiển thị các quyền phương thức của tài khoản hiện tại; các điều khiển tài khoản quản trị viên yêu cầu quyền riêng của chúng |
| Không gian làm việc SSH | Chỉ dành cho quản trị viên, có kiểm tra phiên trực tiếp và quyền sở hữu trên mọi tác vụ |
| Cài đặt | Tùy chọn tài khoản/phiên hiện tại và thay đổi mật khẩu |

`useAccess()` và `Can` sử dụng các năng lực `service.method` có kiểu dữ liệu; `AccessBoundary` sử dụng điểm vào xác thực chỉ bảo vệ của Prism. Việc xác minh bị thiếu hoặc thất bại sẽ không cấp bất kỳ quyền nào. Daemon thực thi độc lập mọi yêu cầu. Xem [Quyền truy cập Console](./access.md) để biết các giới hạn và điểm mở rộng.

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

Các kênh được xác thực dựa trên `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'`, v.v. — các tên không xác định trả về `400 Bad Request`), và `unsubscribe()` không nhận tham số vì nó giải phóng đăng ký của peer đang gọi. Console sử dụng hai giao thức truyền tải cho một API Netron. Các lời gọi có kiểu như `OmnitronLogs.queryLogs` và `OmnitronNodes.getKernelRollout` sử dụng truyền tải HTTP dưới `/netron/` (phân biệt giữa rớt kết nối truyền tải mơ hồ với lỗi đã xác nhận bằng `isLostRpcAcknowledgement` từ `@omnitron-dev/omnitron/dto/services`). Các sự kiện đẩy sử dụng truyền tải WebSocket tại `/ws`. Trình duyệt xác thực peer Netron của mình và đăng ký thông qua `OmnitronEvents`.

Ứng dụng web đăng ký thông qua một `DaemonWsClient` duy nhất (`src/netron/ws-client.ts`) để cấp dữ liệu cho kho lưu trữ thời gian thực dùng chung. Thanh trạng thái giữ một đăng ký xuyên suốt Console đã xác thực, bao gồm cả khi vào trực tiếp Quyền truy cập, Tệp hoặc Terminal. Các đăng ký theo trang dùng chung cùng một kết nối; rời khỏi một trang không ngắt kết nối thanh trạng thái.

**Live** có nghĩa là cả xác thực và đăng ký sự kiện đều đã thành công. **Polling** có nghĩa là cơ chế đẩy không khả dụng và việc thăm dò có giới hạn cung cấp các cập nhật. Giải phóng đối tượng tiêu thụ cuối cùng sẽ đặt lại trạng thái kết nối ngay lập tức; một trang đã kết nối trước đó không thể để lại chỉ báo Live lỗi thời. Đăng xuất và các phiên bị thu hồi sẽ đóng các đăng ký của chúng. Các quy tắc này áp dụng cho mọi vai trò được ủy quyền.

## Các chế độ build / chạy {#build--run-modes}

### Chế độ dev {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

RPC client sử dụng `baseUrl` tương đối, nên máy chủ dev Vite làm proxy đến daemon cho client (xem `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP của daemon) và `/ws` → tầng truyền tải WebSocket Netron của daemon trên `:9802`. Daemon phải đang chạy sẵn (`omnitron up`).

Máy chủ dev chủ động đặt ở cổng `9810`, nằm ngoài dải `9800`–`9803`. Trước đây nó từng yêu cầu cổng `9802` — cổng WebSocket của daemon — nên không thể khởi động trong khi chính daemon mà nó cần giao tiếp đang chạy, và proxy `/ws` của nó lại trỏ ngược về chính nó. Hãy đăng nhập bằng cùng tài khoản bạn dùng cho bản build production — migration `001_initial_schema` khởi tạo sẵn một người dùng `admin` duy nhất với mật khẩu `admin` ở lần khởi chạy daemon đầu tiên, và mật khẩu này phải được đổi qua Settings → Security trước khi phơi bày ra bên ngoài. Quá trình khởi động Console sẽ lùi về loopback trong khi tài khoản mặc định này vẫn còn được sử dụng. Tiến trình master từ chối đăng ký TCP/HTTP/WebSocket công khai cho đến khi bước kiểm tra thông tin xác thực xác nhận tài khoản mặc định không còn được chấp nhận; nếu bước kiểm tra không khả dụng thì việc công khai cũng bị từ chối.

### Bản build production {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Gói bundle đã biên dịch được đặt tại `webapp/dist/`. Nó **không** được daemon phục vụ trực tiếp — `omnitron webapp start` khởi chạy một container `omnitron-nginx` gắn `dist/`, phục vụ trên `:9800`, và reverse-proxy `/netron/*` đến trình lắng nghe HTTP của daemon (`:9801`) cũng như `/ws` đến tầng truyền tải WebSocket của daemon (`:9802`).

Một container nginx đang chạy có thể đọc trực tiếp thư mục này. Để kiểm thử trong khi Console đang phục vụ lưu lượng, hãy dùng [bản build cô lập](#publishing-console-updates) từ thư mục gốc của kho lưu trữ Omni. Thư mục đầu ra phải là thư mục mới.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Hãy kích hoạt đồng thời cả backend và frontend khi có thay đổi bổ sung dịch vụ RPC. `OmnitronAccess` và `OmnitronTerminal` được đăng ký trong quá trình khởi động master; việc chỉ sao chép tài nguyên trình duyệt sẽ không thể kích hoạt chúng. Lên kế hoạch khởi động lại daemon xoay quanh các workload đang được giám sát, xác minh các dịch vụ mới qua CLI, sau đó mới chuyển đổi tài nguyên đang phục vụ. Giữ lại bản frontend trước đó để có thể rollback.

Trước khi khởi động lại, hãy ghi lại trạng thái của từng ứng dụng và tình trạng tiến trình con, chứ không chỉ mỗi tổng số lượng đang online. Kiểm tra xem các tệp thực thi native có còn tồn tại không, đồ thị phụ thuộc đã cài đặt có phân giải đúng thực thể Titan dự kiến không, và các bước kiểm tra runtime bất biến có đạt không. Các tiến trình chạy dài có thể vẫn duy trì trạng thái khỏe mạnh ngay cả sau khi các phần phụ thuộc trên đĩa của chúng đã trở nên không tương thích với một lần khởi động mới.

Bảo lưu bản backend, frontend, cấu hình, bản chụp (snapshot) cơ sở dữ liệu nhất quán, các lockfile và các tạo phẩm phụ thuộc thực tế trước đó. Chỉ riêng một bản sửa đổi mã nguồn hoặc một bản kê khai mã băm không thể tái tạo lại một runtime liên kết phát triển chưa được lưu trữ. Đừng thay thế mã băm toàn vẹn cũ của một thử nghiệm để tiếp nhận các phụ thuộc mới; hãy đăng ký một phần tiếp nối riêng biệt và giữ nguyên các kết quả trước đó của nó.

Sau khi kích hoạt, hãy xác minh quyền hiệu lực bằng `omnitron access show`, đối chiếu mọi tiến trình đang chạy trước đó với mốc cơ sở, và kiểm tra sức khỏe ứng dụng bên cạnh trạng thái tiến trình. Kiểm thử các giao diện admin, operator và viewer, thao tác thu hồi phiên và một kết nối SSH được xác minh độc lập. Xác minh rằng các thay đổi về độ tin cậy và sự kiện vòng đời terminal đều xuất hiện trong Audit. Xóa các tài khoản thử nghiệm tạm thời và đóng các shell kiểm thử sau khi hoàn tất xác minh.

### Mở webapp {#open-the-webapp}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron webapp build` | Biên dịch gói bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Khởi động container `omnitron-nginx` phục vụ tệp tĩnh + gateway (`-f`/`--force` sẽ tạo lại container) |
| `omnitron webapp stop` | Dừng và xóa container nginx |
| `omnitron webapp status` | Báo cáo xem container console có đang chạy / khỏe mạnh hay không |
| `omnitron webapp open` | Mở webapp đang chạy bằng trình duyệt hệ thống (nếu đang dừng thì khởi động trước) |

Tất cả các lệnh vòng đời của Console đều hỗ trợ `--json` với một kết quả có cấu trúc duy nhất và không có văn bản tiến trình. Một bước tiếp theo bị lỗi sau khi khởi động thành công sẽ được báo cáo là `outcome: "applied"`, thay vì ngụ ý rằng Console đã bị dừng lại. Dùng `omnitron --json webapp status` để kiểm tra trạng thái container quan sát được; xem [Kết quả đầu ra CLI và vòng đời](./cli.md#webapp-console-ui).


## Trình chuyển đổi dự án {#project-switcher}

Phần đầu trang hiển thị workspace được đặt tên theo URL hiện tại. Sử dụng menu workspace để quay lại một dự án. Việc mở liên kết đến một dự án khác sẽ đưa bạn tới chủ sở hữu của tài nguyên đó, kể cả khi mở trong tab mới. Nút Quay lại của trình duyệt sẽ trở về địa chỉ trước đó cùng bộ lọc stack của nó.

## Dữ liệu trống và không khả dụng {#empty--error-states}

Một danh mục kiểm kê hoàn tất với 0 mục sẽ hiển thị trạng thái trống. Lỗi đọc ban đầu sẽ hiển thị thông báo lỗi và nút thử lại. Khi một lần làm mới thất bại sau một lần thành công trước đó, các trang giữ lại dữ liệu quan sát cuối cùng sẽ gắn nhãn nó là lỗi thời (stale). Việc bị từ chối truy cập sẽ xóa các giá trị đọc được bảo vệ trong khung nhìn bị ảnh hưởng. Một phản hồi đến muộn từ khung nhìn trước đó không thể điền lại dữ liệu cho nó. Hãy kiểm tra workspace hiện tại và quyền hạn trước khi thử lại.

## Đặc tính hiệu năng {#performance-characteristics}

- **Code-splitting** — mỗi trang đều được tải qua `React.lazy`.
- **HMR** — Vite + SWC; tức thì trong môi trường dev.
- **Polling + push** — các trang thăm dò (poll) daemon theo chu kỳ và kho lưu trữ thời gian thực dùng chung `zustand` sẽ áp dụng các sự kiện được đẩy về; không có tầng cache TanStack/React Query. `usePolledResource` và `usePollingEffect` gắn việc polling vào `useLayoutEffect` (chỉ cập nhật các callback ref sau các lần render đã commit) để React `<Suspense>` ngắt bộ đếm thời gian và tạm dừng các lượt đọc nền trong khi một khung nhìn bị treo hoặc ẩn, đồng thời các trình đọc danh mục kiểm kê đã mount vẫn khả dụng trong các lượt poll ở pha layout.
- **WebSocket** cho các thuê bao `OmnitronEvents` — một socket `DaemonWsClient` cho mỗi tab.

## Thêm một trang mới {#adding-a-new-page}

1. Đặt trang mới dưới `src/pages/` và đăng ký route tải lười của nó trong `src/routes/index.tsx`.
2. Khai báo phạm vi hệ thống hoặc dự án của trang, các quyền RPC bắt buộc và hỗ trợ bộ lọc stack trong `src/routes/navigation.tsx`. Thanh bên, bảng lệnh và route guard đều đọc cùng một định nghĩa này. Sử dụng trình tạo URL workspace dùng chung cho các liên kết tới tài nguyên.
3. Đọc dữ liệu thông qua dịch vụ Netron định kiểu trong `src/netron/client.ts`. Tái sử dụng danh mục kiểm kê dùng chung cho dữ liệu dự án và `usePolledResource` cho các giá trị đọc được làm mới độc lập.
4. Kiểm thử việc truy cập trực tiếp, thay đổi workspace và vai trò có đặc quyền tối thiểu có thể sử dụng trang.

## Các mẫu thiết kế cần tránh {#anti-patterns}

- **Lưu trữ bí mật trong `localStorage`.** Chỉ dùng cho auth token; đối với các bí mật thực sự, `OmnitronSecrets` của daemon mới là nơi phù hợp.
- **Polling thay vì đăng ký nhận sự kiện.** Khi `OmnitronEvents` đã phát ra thay đổi đó, hãy dùng nó — giúp daemon tiết kiệm rất nhiều lượt gọi RPC khứ hồi.
- **Bỏ qua `AuthGuard`.** Mọi route được bảo vệ đều phải nằm bên trong wrapper `<AuthGuard>`; các bước kiểm tra xác thực rời rạc theo từng trang rất dễ bị lệch nhau.
- **Gọi trực tiếp daemon bằng `fetch`.** Hãy sử dụng các proxy dịch vụ định kiểu từ `src/netron/client.ts` — chúng mang sẵn bearer token và cung cấp cho bạn kiểu dữ liệu đầu cuối từ các DTO của daemon.

## Quản trị SSH và vai trò {#ssh-and-role-administration}

[Không gian làm việc SSH](./terminal.md) cung cấp các tab terminal độc lập, chia khung nhìn, tìm kiếm, xem xét nội dung dán và vòng đời CLI/backend dùng chung thông qua Xec. Thành phần này được tải lười và duy trì trạng thái mount xuyên suốt quá trình điều hướng sau lần sử dụng đầu tiên.

[Quyền truy cập](./access.md) hiển thị chính sách của daemon đang chạy cho mọi vai trò người dùng. Quản trị viên có thể tạo tài khoản, thay đổi vai trò và thu hồi phiên. Các thay đổi tài khoản và các dòng nhật ký kiểm toán tương ứng được commit cùng nhau; các truy vấn danh bạ tài khoản không bao giờ trả về mã băm mật khẩu hay bí mật xác thực hai yếu tố.

## Điều hướng gọn nhẹ và cuộn trang {#compact-navigation-and-scrolling}

Các trang trong Console sử dụng một đường dẫn breadcrumb duy nhất để xác định vị trí và điều hướng. Một tiêu đề cấp một ẩn cùng tiêu đề tab trình duyệt giữ lại tên trang nhằm đảm bảo khả năng truy cập (accessibility). Các mục breadcrumb cha sử dụng định tuyến phía client (client-side routing), vì vậy việc điều hướng giữa các phần vẫn bảo toàn các workspace đã gắn kết (mounted) và các phiên SSH của chúng. Các thao tác của trang vẫn nằm bên cạnh đường dẫn này; các tiêu đề nội dung vẫn dùng để định danh các thẻ (card) và mục con.

Mục đang hoạt động trên thanh bên (sidebar) xác định phần sở hữu tài nguyên đang mở. Các breadcrumb cha liên kết đến danh mục tài nguyên (inventory) mà người vận hành có quyền đọc. Nút Quay lại (Back) của trình duyệt sẽ khôi phục trang trước đó cùng workspace và bộ lọc ban đầu.

Khung ứng dụng (application shell) chiếm toàn bộ khung nhìn (viewport) khả dụng. Phần đầu trang, điều hướng và thanh trạng thái luôn nằm cố định trong cửa sổ, trong khi các trang thông thường cuộn trong vùng nội dung chính. Các khung SSH và khung vẽ topo (topology canvas) tự quản lý việc cuộn bên trong. Thanh trạng thái sẽ ẩn dần các chi tiết phụ trên màn hình hẹp nhưng vẫn giữ lại trạng thái kết nối và tình trạng ứng dụng. Các token giao diện của Prism cung cấp màu nền, văn bản, con trỏ và vùng chọn cho terminal.


### Phản hồi cho các thao tác {#feedback-for-operations}

Các tác vụ do người dùng kích hoạt sẽ phản hồi ngay lập tức tại vị trí thao tác. Thành phần dùng chung `OperationStatus` của Console hiển thị tên thao tác, ngữ cảnh liên quan và thời gian chờ đã trôi qua; các nút tải (loading button) của MUI ngăn chặn việc gửi lặp lại. Sau mười giây, trạng thái sẽ thông báo rõ rằng vẫn đang chờ xác nhận. Đây là các chỉ báo đang chờ, không phải ước tính tiến độ. Trình đọc màn hình nhận trạng thái thao tác mà không bị đọc cập nhật mỗi giây; các tùy chọn giảm chuyển động (reduced-motion) cũng được tôn trọng.

Các thao tác kết nối/đóng SSH, mở và lưu tệp, điều khiển truyền tải, thay đổi tài khoản và vai trò, nhập stack, đọc/lập kế hoạch/thay đổi topo, lưu định nghĩa tự động hóa, dọn dẹp bản phát hành (release) và làm mới node thủ công đều sử dụng cơ chế phản hồi này. Lỗi vẫn nằm trong hộp thoại hoặc workspace nơi thao tác được yêu cầu. Các thao tác thay đổi trạng thái (mutation) không được tự động thử lại. Tình trạng hết thời gian chờ yêu cầu (timeout) không được mô tả như bằng chứng cho thấy thao tác từ xa đã thất bại hoặc bị hủy.

Trong quá trình làm mới nền, chế độ xem hiện tại đã được cấp quyền có thể giữ lại kết quả đọc thành công gần nhất. Thao tác làm mới chủ động sẽ hiển thị trạng thái chờ riêng. Quá trình truyền tải giữ nguyên tiến độ byte/tệp từ daemon; một lần tải lên đang chờ xuất bản (publication) không đồng nghĩa với việc đã hoàn tất chỉ vì toàn bộ byte đã được truyền đi.

Giao ước thiết kế cho mọi hành động mới đều giống nhau: ghi nhận ngay lập tức, trạng thái chờ trung thực, kết quả đã xác nhận hoặc lỗi có thể xử lý được, và hiển thị chi tiết khi cần. Giữ phản hồi chính ngay bên cạnh điều khiển khởi phát; tránh tạo các biểu ngữ (banner) và hộp thoại trùng lặp. Trạng thái hoàn tất không xác định là một trạng thái riêng biệt, tuyệt đối không coi là thành công hay hiển thị phần trăm giả tạo. Tiêu điểm bàn phím (keyboard focus) và thông báo trạng thái hỗ trợ truy cập là một phần của hành động, không phải một chế độ tương tác bổ sung.

CLI và các agent phải nhận được cùng các nhóm kết quả và ID chẩn đoán như Console. Trong HTTP RPC, các mã lỗi số ổn định phân biệt rõ quyền truy cập bị từ chối (403), mất danh tính (401), xung đột (409) và cơ quan thẩm quyền không khả dụng (503). Cả vòng xoay tải (spinner) lẫn chuỗi lỗi tiếng Anh đều không phải là giao ước tự động hóa.

### Đọc một sự kiện log đã mở rộng {#reading-an-expanded-log-event}

Một sự kiện đã mở rộng nối tiếp hàng được chọn trên cùng một bề mặt, với dải nhấn mức độ hẹp và phần ngữ cảnh được căn chỉnh, ngăn cách bằng các đường phân cách mảnh. Thông điệp nhiều dòng giữ nguyên ngắt dòng và các token dài sẽ tự xuống dòng trong khung nhìn. Trên cửa sổ hẹp, thông điệp di chuyển xuống dưới thời gian, ứng dụng và mức độ, đồng thời các trường metadata xếp chồng lên nhau.

Nhấn **Enter** hoặc **Space** trên hàng để mở rộng. Nhấn **Escape** để thu gọn sự kiện và đưa tiêu điểm bàn phím trở lại nút đóng/mở. Các trường ứng dụng, thời gian sự kiện và thời gian thu thập, luồng nguồn, trace và nhãn vẫn đọc được mà không cần mở thẻ JSON. **Sự kiện thô** hiển thị bản ghi gốc đầy đủ, bao gồm thứ tự thu thập và metadata biên nhận. **Sao chép JSON** sao chép bản ghi đó và thông báo nếu ghi vào clipboard thất bại kèm phương án dự phòng là văn bản có thể bôi đen chọn.

### Bảng, bộ lọc và lớp phủ {#tables-filters-and-overlays}

Các thành phần dùng chung `Table` và `AdminDataTable` của Prism chứa vùng cuộn ngang bên trong `TableViewport`. Đặt tiêu điểm vào một vùng bảng được đặt tên để cuộn bằng bàn phím; các hàng có `onRowClick` cũng chấp nhận phím Enter và Space mà không chặn các liên kết hay nút lồng bên trong. Phần phân trang nằm ngoài vùng các hàng cuộn và tự sắp xếp lại khi vùng chứa hẹp. `maxHeight` giới hạn chiều cao của các hàng, không giới hạn phần phân trang. Console cung cấp chiều rộng tối thiểu dễ đọc cho các bảng vận hành lớn thay vì nén chặt các cột vào vừa cửa sổ.

Nhật ký kiểm tra (Audit) là lịch sử các thao tác trên control plane xuyên suốt các dự án, chỉ dành riêng cho quản trị viên; bộ chọn workspace không thu hẹp phạm vi của nó. Các bộ lọc tài nguyên, thao tác và chủ thể thực hiện (actor) được tách bạch rõ ràng. Mỗi hàng hiển thị gọn gàng dấu thời gian, thao tác, kết quả và chủ thể. Mở rộng hàng bằng cách nhấp chuột, nhấn Enter hoặc Space để đọc thời gian chính xác, tài nguyên, nguồn gốc và chi tiết có cấu trúc thông qua cùng trình kết xuất trường như log ứng dụng. Nhấn Escape để thu gọn phần chi tiết. Các định danh dài sẽ tự xuống dòng bên trong hàng.

Các huy hiệu chủ thể (actor badge) giữ nguyên sự phân biệt giữa **Client cục bộ** (`omnitron-local`, CLI hoặc MCP được cấp phép qua Unix socket riêng tư), **Hệ thống** (thao tác của chính daemon), **Dịch vụ** (một thực thể chính khác trên control plane) và **Người dùng** (một tài khoản Console). Danh tính đầy đủ được lưu trữ vẫn có sẵn trong phần chi tiết; huy hiệu không tự bịa ra tên người dùng hay gộp các thực thể riêng biệt.

**Tải cũ hơn** đóng băng trang đang hiển thị và truy vết theo ID của mục cuối cùng. Máy chủ sắp xếp các bản ghi có cùng dấu thời gian theo ID và so sánh dấu thời gian ngay trong PostgreSQL, nhờ đó độ chính xác dấu thời gian thấp hơn của JavaScript không thể làm bỏ sót bản ghi. **Tiếp tục** hoặc **Làm mới** sẽ đưa về trang mới nhất. Con trỏ đã bị xóa đòi hỏi phải làm mới; lịch sử không khả dụng không được biểu thị như một nhật ký trống bình thường. Chi tiết có cấu trúc được giới hạn kích thước và thông tin xác thực được ẩn bớt (redact) ở cả lúc ghi lẫn lúc đọc, bao gồm cả các mảng lồng nhau từ các bản ghi cũ hơn. Các trình giữ chỗ `[object]` trong lịch sử không thể khôi phục thông tin vốn chưa từng được lưu trữ.

Phần Quyền truy cập (Access) sử dụng menu thao tác tài khoản gọn nhẹ, bảng tham chiếu vai trò có thể thu gọn và ô tìm kiếm quyền có nút xóa nhanh cùng trạng thái không khớp kết quả rõ ràng. Các quyền vẫn tiếp tục được lấy từ daemon; việc sắp xếp lại giao diện không làm thay đổi chính sách.

Các biểu mẫu và menu kế thừa các phần ghi đè MUI của Prism. Hộp thoại lấp đầy khung nhìn nhỏ bằng `100dvh`; nội dung bên trong cuộn được trong khi các nút thao tác vẫn dễ dàng tiếp cận. Nhãn menu dài tự động xuống dòng, các cặp trường biểu mẫu xếp chồng trên cửa sổ nhỏ, và các thao tác tài khoản phụ trả lại tiêu điểm bàn phím về nút kích hoạt khi đóng. Mở hộp thoại xác nhận để xem lại một thao tác; chỉ riêng việc mở menu hoặc biểu mẫu sẽ không thực thi thao tác đó.

Bộ chọn workspace sử dụng cùng menu MUI và khoảng cách của Prism như các thao tác trên hàng, điều khiển Select và menu ngữ cảnh. Các nhóm menu có khoảng cách đường phân cách đối xứng, và menu cuộn trong khung nhìn như một vùng điều hướng bàn phím thống nhất. Các phím mũi tên di chuyển giữa các mục; phím Home/End đi tới hai đầu danh sách. **Thêm dự án** mở biểu mẫu đăng ký hiện có và chỉ xuất hiện khi có quyền `OmnitronProject.addProject`; việc mở biểu mẫu không đăng ký bất cứ thứ gì.

Chạy toàn bộ các bài kiểm thử Console bằng lệnh `pnpm --dir apps/omnitron/webapp test`. Lệnh này bao gồm cả các bài kiểm thử trong `test/webapp` và các bài kiểm thử đặt cùng chỗ trong `webapp/src` sử dụng cùng các alias như bộ kiểm thử của gói, bao gồm cả các điểm kết nối node topo thực tế.

Console truyền `omnitronTheme` dùng chung từ Prism vào `PrismProvider`. Giao diện (theme) này cung cấp các bề mặt sáng và tối, hình học thành phần và các trạng thái tương tác.

## Workspace tự động hóa {#automation-workspace}

Quản trị viên sử dụng **Pipelines** để chỉnh sửa các phụ thuộc tác vụ, chọn mục tiêu thực thi và xem lại định nghĩa chính xác trước khi bắt đầu một lượt chạy. Mở một lượt chạy đã được ghi lại để kiểm tra các bước và đầu ra của nó. [Thực thi và khôi phục pipeline](./automation.md)

**Flows** kết nối các nguồn, điểm quyết định và đầu ra. Quản trị viên có thể kiểm thử một sự kiện mẫu và xem trước hiệu ứng đề xuất trước khi kích hoạt đồ thị trong workspace đã chọn. [Xây dựng luồng sự kiện](./flows.md)

**Agent Studio** kết nối người vận hành với một nhóm thông qua các trình kết nối gói đăng ký cục bộ (local subscription connector). Trong workspace hệ thống, một phiên hỏi đáp có thể đề xuất mẫu khởi tạo dự án. Trong workspace dự án, cuộc hội thoại thuộc về dự án đó và có thể giới hạn trong một stack. Bản nháp, tệp đính kèm và các mục đang chờ gửi được cô lập trong cuộc hội thoại gốc của chúng, đồng thời các ID mục tiêu truy vấn trùng lặp sẽ bị từ chối. Người vận hành xem xét đề xuất. Việc tạo tệp và triển khai sử dụng quyền hạn và quy trình phê duyệt của các dịch vụ tương ứng. [Trải nghiệm Agent Studio](./studio.md#try-agent-studio)

## Cấu hình theo dõi (Watch) {#watch-configuration}

Việc bật lại chế độ theo dõi (watch) sử dụng cấu hình khởi động hoặc tải lại được chấp nhận gần nhất của daemon, bao gồm cả cấu hình được chọn từ một dự án đã đăng ký. Nó không tự tìm kiếm lại một cấu hình không liên quan từ thư mục làm việc của bên gọi. Các trình theo dõi bản dựng (build watcher) cho ứng dụng đã đăng ký xuất hiện trong cùng trạng thái watch với các trình theo dõi tệp truyền thống.

Các thao tác đọc định nghĩa, bản dựng ban đầu và dựng lại khi watch đều phân giải nhãn nguồn trình biên dịch và thông tin chẩn đoán tương đối theo điểm vào mã nguồn (source entry). Chúng không phụ thuộc vào thư mục làm việc của tiến trình điều khiển (controller). Mã nguồn của gói trong workspace được biên dịch theo cùng chính sách phân giải đó; các gói đã cài đặt vẫn giữ nguyên danh tính phụ thuộc runtime của chúng.


## Workspace tệp tin {#file-workspace}

[Tệp tin](./files.md) cung cấp hai vị trí node độc lập theo dạng tab, trình chỉnh sửa văn bản có kiểm tra phiên bản và sao chép bền vững giữa các node. Các tab và khung nhìn bảng của Prism dùng chung khung Console; CodeMirror chỉ được tải khi một tài liệu được mở. Các cửa sổ hẹp giữ lại cả hai bảng điều khiển phía sau nút chuyển đổi A/B. Điểm xuất mặc định là `/`, bị giới hạn bởi quyền quản trị viên và tài khoản hệ điều hành của daemon; cấu hình node có thể giới hạn thư mục gốc, đặt ở chế độ chỉ đọc hoặc tắt quyền truy cập. Khi chọn một thư mục, giao diện hiển thị rõ các chế độ tệp lưu trữ (archive-file) và đóng gói-khôi phục (pack-and-restore), với định dạng được thăm dò trực tiếp trên các node đã chọn. Tiến độ truyền tải phân biệt rõ các giai đoạn: ảnh chụp nhanh (snapshot), mã hóa, byte mạng, khôi phục và xuất bản chưa hoàn tất; các lỗi dọn dẹp vẫn giữ lại nút thử lại riêng biệt.


## Giao ước API dùng chung {#shared-api-contracts}

Console và CLI dùng chung các giao ước truyền tải (wire contract) được xuất từ `@omnitron-dev/omnitron/dto/services`, cùng với các giao ước khởi chạy dịch vụ nội bộ cô lập (`InternalServicePlan`, `InternalGroupPin`, `InternalProcessPin` trong `shared/dto/internal-service.ts`). Độ bao phủ sao lưu, truy vấn kiểm tra (audit), tình trạng node, tiến độ triển khai (rollout) và tiến độ dựng bản phát hành đều được khai báo ở tầng DTO chung; các phần triển khai trên daemon cũng sử dụng chính những định nghĩa này. Các kiểu dịch vụ đã xuất trước đây vẫn được giữ lại để tương thích. Việc kiểm tra kiểu (typechecking) của Console không tải các module daemon, cơ sở dữ liệu, lệnh, dịch vụ hay triển khai runtime, và một bài kiểm thử hồi quy đồ thị trình biên dịch sẽ xác minh toàn bộ đồ thị tệp đã phân giải của Console bằng chính trình biên dịch `@typescript/native` được gọi bởi `build-console`.

## Xuất bản các bản cập nhật Console {#publishing-console-updates}

Từ bản checkout mã nguồn, `pnpm --filter @omnitron/console build` thực hiện kiểm tra kiểu (typecheck) và build vào một thư mục tạm thời trước khi xuất bản. `omnitron webapp build` cũng sử dụng cùng quy trình này. Nó không bao giờ để Vite xóa trống thư mục mà nginx đang phục vụ.

Các tài nguyên đã băm (hashed assets) được đưa vào trước khi HTML mới được thay thế một cách nguyên tử (atomically), trong khi thư mục được gắn kết (mounted directory) vẫn giữ nguyên tại chỗ. Các URL hiện có không thể thay đổi nội dung byte của chúng. Trình xuất bản lưu giữ ít nhất ba thế hệ (generations) và thời gian ân hạn bảy ngày; quá trình dọn dẹp chỉ xóa các tệp được ghi nhận trong sổ cái xuất bản (publication ledger) có nội dung byte không đổi. Nó không bao giờ cắt bỏ các tệp không liên quan. Sổ cái và một khóa ghi độc quyền (exclusive writer lock) nằm cạnh `dist`, bên ngoài thư mục gốc web (web root). Một trình xuất bản bị dừng đột ngột (killed) sẽ để lại khóa kèm theo PID của nó để kiểm tra; hãy xác minh tiến trình đã dừng trước khi xóa khóa này.

Trình đóng băng runtime (runtime freezer) sẽ từ chối một gói chứa thư mục `webapp` nhưng không có `webapp/dist/index.html`. Hãy bao gồm bản Console đã được build sẵn đầy đủ trước khi đóng băng; một gói cố ý chạy không giao diện (headless) sẽ bỏ qua hoàn toàn `webapp`. Không bao giờ chỉnh sửa một runtime đã được niêm phong để bổ sung tài nguyên bị thiếu: hãy chuẩn bị một artifact hoàn chỉnh, xác minh nó, sau đó kích hoạt thông qua quy trình [chuyển giao backend](./backend-handoff.md) và đồng bộ lại container Console bằng `omnitron webapp start`.

Chỉ các phản hồi tài nguyên thành công mới được lưu cache: các URL có băm nội dung là bất biến (immutable); các tài nguyên không băm yêu cầu xác thực lại sau một giờ. Các phản hồi thất bại, bao gồm các chunk bị thiếu (404), sử dụng `Cache-Control: no-store`. Điều này ngăn việc một tệp bị thiếu tạm thời khiến trình duyệt bị kẹt trên một route lỗi sau khi hệ thống khôi phục. Các trình duyệt đã lưu cache các lỗi như vậy từ các phiên bản cũ hơn có thể cần tải lại cứng (hard reload).

Một tab đang mở vẫn giữ bản build đã tải của nó. Console so sánh ID bản build của nó với phiên bản trong `/console-version.json` bằng cách sử dụng [bộ theo dõi cập nhật Prism](../frontend/prism/components.md#update-notices). Hai thông báo sẽ hiển thị nút **Reload** vì những lý do khác nhau.

- **Console update available.** Máy chủ đã báo cáo một ID bản build khác.
- **This page could not load.** Một tài nguyên không thể tải được. Hãy kiểm tra kết nối trước khi cho rằng có bản build mới.

Một route bị lỗi vẫn giữ nguyên các trình soạn thảo và terminal đang mở ở trạng thái được gắn kết (mounted). Hãy lưu bản nháp và kiểm tra mọi thao tác đang chờ xử lý trước khi chọn **Reload**. Cơ chế bảo vệ thay đổi chưa lưu của trình soạn thảo tệp cũng áp dụng cho thao tác tải lại tường minh. Console không tự động làm mới trang hoặc lặp lại một lệnh.

Từ thư mục gốc mã nguồn Omni, sử dụng `pnpm exec xec build-console --out-dir` với một đích mới để kiểm tra, đóng gói (bundle) và đóng dấu một bản ứng viên. Để xuất bản từ một bản checkout đã được rà soát, hãy chạy lệnh sau. Lệnh này sẽ build lại và cập nhật `webapp/dist` của bản checkout đó.

```bash
pnpm exec xec build-console
```

Hãy giữ lại bản checkout đã rà soát, khóa và các tài nguyên trước đó để phục hồi. Bản cập nhật chỉ dành riêng cho Console sẽ không khởi động lại daemon, các ứng dụng hay các worker thử nghiệm. Việc cập nhật mã backend vẫn là một [thao tác bảo trì daemon](./daemon.md#updating-a-source-runtime) riêng biệt.

Console cấu hình engine biểu đồ mà Prism sử dụng với các trình kết xuất đường/vùng (line/area) và cột (bar), chú giải (legends), tương tác bàn phím, thanh công cụ, xuất dữ liệu và chú thích (annotations). Các bên sử dụng Prism khác giữ nguyên engine mặc định của chúng. Hãy thêm các import biểu đồ khác vào `src/charts.ts` của Console khi đưa vào một loại biểu đồ mới. Các chunk MUI/Emotion giữ nguyên thứ tự khởi tạo mã nguồn; hãy kiểm tra ứng dụng đã build trong trình duyệt sau khi thay đổi các quy tắc chia chunk, chứ không chỉ dựa vào mã thoát thành công của trình đóng gói.

Bộ kiểm thử hồi quy của trình xuất bản bao gồm kịch bản thay thế HTML bị gián đoạn, các tài nguyên trên tab đang mở hiện có, xung đột URL bất biến và lưu giữ có giới hạn. Chạy bộ kiểm thử này bằng `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Phạm vi dữ liệu lịch sử trong chẩn đoán node {#historical-coverage-in-node-diagnostics}

Chỉ số sao chép (replication reading) tách biệt hàng đợi hiện tại khỏe mạnh khỏi phạm vi dữ liệu trước khi có biên nhận bền vững (durable receipts). Mở rộng mục **History before receipts · coverage and gaps** để xem từng dải nguồn đã được kiểm toán, số hàng đã kiểm tra/kỳ vọng, các bản ghi hiện có và đã khôi phục, thời gian xác minh, độ chính xác được lưu giữ và lịch sử trước đó không khả dụng. Dữ liệu này sử dụng cùng bằng chứng với `omnitron node check`; xem [quy trình khôi phục](./cluster.md#history-before-delivery-receipts).

Khi một lần khôi phục đã được rà soát giúp đóng lại một khoảng trống đã biết, phần công bố chi tiết sẽ hiển thị giải thích, thời gian xác minh và nguồn bằng chứng riêng biệt của nó. Bản kiểm toán gốc vẫn khả dụng; không có cảnh báo chưa được giải quyết nào bị xóa bỏ chỉ nhờ một chỉ số hàng đợi hiện tại thành công.


### Theo dõi log trực tiếp và lịch sử đầy đủ {#live-log-tail-and-complete-history}

Thẻ ứng dụng bắt đầu với tối đa 200 mục log. Khi có con trỏ (cursor), tính năng theo dõi trực tiếp (live tail) sẽ thăm dò theo chu kỳ hai giây với cửa sổ giới hạn tối đa 50 sự kiện khớp cho mỗi lần thăm dò và giữ lại tối đa 2.000 hàng trong trình duyệt. Một cửa sổ bị đầy sẽ được đánh dấu rõ ràng: một đợt tăng đột biến (burst) có thể vượt quá những gì luồng theo dõi hiển thị. Hãy sử dụng khoảng thời gian lịch sử và phân trang để xem toàn bộ bản ghi cơ sở dữ liệu được lưu giữ, bao gồm các sự kiện đến muộn có dấu thời gian nguồn sớm hơn. Các chỉ báo thu thập/nhật ký (capture/journal) và xác nhận cơ sở dữ liệu mô tả quá trình lưu trữ bền vững một cách độc lập với màn hình hiển thị giới hạn này. Một chỉ báo tiếp nhận (ingestion) khỏe mạnh không khẳng định rằng mọi hàng đã lưu trữ đều đang hiển thị trên màn hình.


### Bản phát hành và các triển khai hiện tại {#releases-and-current-deployments}

Chế độ xem **Deployment state** trên trang Releases và chi tiết stack kết hợp kho lưu trữ dự án hiện có với lịch sử triển khai. Nó hiển thị số lượng ứng dụng đang chạy/được cấu hình thực tế của từng stack và khả năng kết nối tới node. Lần triển khai được ghi nhận gần nhất được ghi ngày và liên kết riêng biệt. Số lượng artifact được lưu trữ của bộ điều khiển (controller) sử dụng bộ lọc dự án đã chọn. Việc build một artifact không tự động khởi chạy một stack. Quản trị viên có thể mở **Releases → Prune** để xem trước việc dọn dẹp theo phạm vi dự án hoặc toàn hệ thống (bảo vệ các lựa chọn stack đang hoạt động) và xác nhận xóa bằng mã băm `review` SHA-256 đã được rà soát từ bản xem trước. **Releases → Build** (`Project commit` và `Compare with`) và quy trình chuẩn bị bản phát hành của bên cấp phát (issuer) xác thực đầy đủ các Git OID viết thường (SHA-1 40 ký tự hoặc SHA-256 64 ký tự), yêu cầu định dạng đối tượng Git khớp nhau giữa commit dự án và cơ sở so sánh, đồng thời giữ lại không cấp các biên nhận build hoặc triển khai có các bước báo cáo `remoteOutcome === 'unconfirmed'`.

**History: test** là một nhãn lịch sử trung lập. **Git: no remote branch** mô tả một quan sát quản lý mã nguồn tại thời điểm build, không phải là một triển khai cục bộ. Các tiến trình không chứng thực (attest) bản phát hành hiện tại của chúng sẽ hiển thị **Current release not reported**. Các lần đọc thất bại và các node không thể truy cập vẫn ở trạng thái không xác định. Các lần làm mới kho lưu trữ (inventory refreshes) tái sử dụng kho workspace dùng chung; việc chuyển đổi dự án sẽ loại bỏ các phản hồi đến muộn từ workspace cũ.

Các biên nhận khởi chạy đã xác minh xuất hiện tách biệt khỏi lịch sử triển khai, kèm theo phạm vi bao phủ trên từng node và các lý do cụ thể cho bằng chứng bị thiếu hoặc xung đột. **Inspect installed files** bắt đầu một phép so sánh chỉ đọc tường minh với các bản lưu trữ (archives) được giữ lại. Thao tác này hiển thị tiến trình và giữ kết quả có gắn dấu thời gian tách biệt khỏi danh tính khởi chạy (launch identity): các tệp đã cài đặt bị chỉnh sửa, các bản phát hành nền tảng mơ hồ và các backend node không được hỗ trợ sẽ không trở thành một bản phát hành đang chạy đã xác minh. Các điểm đầu vào (entry points) khớp nhau được gắn nhãn là kiểm tra một phần, chứ không phải toàn vẹn cài đặt đầy đủ.

`omnitron release status <project>` sử dụng cùng mô hình đọc này; thêm `--inspect-installed` để thực hiện cùng phép so sánh trên đĩa theo yêu cầu. Xem [Bản phát hành và xác minh](./releases.md#understand-what-is-built-and-what-is-running) để biết ranh giới bằng chứng, JSON và các mã thoát.

## Xem thêm {#see-also}

- [CLI](./cli.md) — cùng bề mặt thao tác cho người vận hành từ terminal
- [Tham chiếu dịch vụ](./services-reference.md) — mọi RPC mà webapp tiêu thụ
- [Kiến trúc](./architecture.md) — vị trí của webapp trong hệ thống
- [Prism](../frontend/prism/index.md) — cung cấp client RPC `@omnitron-dev/prism/netron` mà webapp sử dụng, cùng với các thành phần UI chọn lọc (phần lớn giao diện sử dụng MUI)
- [netron-browser](../frontend/netron/browser.md) — tầng truyền tải RPC trên trình duyệt làm nền tảng cho client netron của Prism
