---
sidebar_position: 11
id: "vi/omnitron/console"
slug: "/vi/docs/omnitron/console"
title: "Bảng điều khiển web"
description: "Tìm đúng ứng dụng, đọc đồng thời trạng thái sẵn sàng (readiness) và số liệu (metrics), đồng thời đối chiếu giao diện Console với lệnh kiểm tra CLI chỉ đọc."
locale: "vi"
canonicalId: "omnitron/console"
canonicalSha256: "a61177c13680448f"
---

# Bảng điều khiển web {#web-console}

Console giúp bạn trả lời hai câu hỏi khác nhau. **Tiến trình có đang trực tuyến không?**
Hãy kiểm tra instance và generation của nó. **Ứng dụng có thể phục vụ lưu lượng truy cập không?**
Hãy kiểm tra các bài kiểm tra readiness của ứng dụng và quan sát gần nhất của chúng.

Trên hệ thống bạn đang vận hành, hãy chạy `omnitron webapp status` trước. Khi
Console đang chạy, hãy mở URL trong báo cáo đó và đăng nhập. Lệnh tắt
`omnitron webapp open` cũng có thể khởi động một Console tạm thời nếu nó đang dừng.
Hãy dùng lệnh status để kiểm tra ở chế độ chỉ đọc.

Hướng dẫn này bám sát [Console 0.4.39](https://github.com/omnitron-dev/omni/tree/v0.4.39/apps/omnitron/webapp).
Nó sử dụng cùng các dịch vụ Netron RPC như CLI. Workspace được chọn
và quyền hạn của bạn sẽ quyết định dữ liệu và hành động nào khả dụng.

## Đọc cảnh báo {#read-a-warning}

Các ảnh chụp màn hình sử dụng dữ liệu mẫu từ bản dựng xem trước của Console.
Hãy đối chiếu stack, trạng thái sẵn sàng và số liệu. Chọn một ảnh để mở ở kích thước đầy đủ.

<ConsoleGuide hydrate="visible" locale="vi" />

1. Trong **Sample → staging → Overview**, hãy đối chiếu **Process** và **Health**
   cho `search`. Cả bảy ứng dụng đều đang trực tuyến. Một ứng dụng báo cáo cảnh báo.
2. Mở **search → Overview**. Bốn trên năm kiểm tra đạt yêu cầu. Hàng đợi chỉ mục (index queue)
   báo cáo có 42 tài liệu đang chờ, với tài liệu cũ nhất được đưa vào hàng đợi cách đây 35 giây.
3. Mở **Metrics**. Ba yêu cầu đã trả về mã lỗi 5xx kể từ khi tiến trình
   khởi động. Ô độ trễ (latency tile) bao phủ khoảng 60 giây và các biểu đồ hiển thị năm
   phút. Bạn không thể xác định thời điểm xảy ra lỗi chỉ từ tổng số đó.
4. Dùng **View logs** trên trang tổng quan ứng dụng để kiểm tra khoảng thời gian
   xung quanh thời điểm cảnh báo. Kiểm tra xem hàng đợi có đang
   giải phóng dần (draining) hay không trước khi cân nhắc khởi động lại. Chỉ riêng số lượng đếm không thể cho bạn biết
   liệu việc lập chỉ mục đã bị đình trệ hay chưa.

Để có góc nhìn thứ hai về cùng stack đó, hãy dùng
[trình tạo lệnh chỉ đọc](./cli.md#inspect-one-stack) với dự án
`sample` và stack `staging`. Nếu một trong hai tên khác với mục tiêu hiện tại của bạn,
hãy chuyển workspace trước.

### Tôi đang xem lần khởi chạy nào? {#which-launch}

Trong thẻ ứng dụng cục bộ, hãy đọc **Runtime → Generation** cùng với
handle của controller và ID tiến trình. Một ứng dụng có thể giữ nguyên tên của nó qua
các lần khởi động lại. Hãy kiểm tra ba bảng sau trước khi rút ra kết luận.

| Bảng | Nội dung số liệu bao phủ | Bước tiếp theo nên làm |
| --- | --- | --- |
| **Overview** | Trạng thái tiến trình và trạng thái sẵn sàng tách biệt nhau. Báo cáo từ một generation khác không thể xác minh lần khởi chạy này. | Đọc các cảnh báo và lỗi trước. Nếu báo cáo đã hết hạn hoặc quá trình làm mới thất bại, hãy kiểm tra dấu thời gian trước khi tin cậy các kết quả trước đó. |
| **Logs** | Phần log đuôi (tail) theo dõi handle của ứng dụng cục bộ. Nó có thể kéo dài qua nhiều lần khởi chạy. | Đối chiếu thời gian với lần khởi chạy. Dùng **Pause** để đọc một khoảng ổn định và **Refresh logs** để tải lại một lần. |
| **Metrics** | Số liệu tổng hợp áp dụng cho handle cục bộ. Lịch sử CPU và bộ nhớ yêu cầu một quyền riêng biệt. | Chọn **History**, sau đó chọn **Data** để xem giá trị mới nhất, trung bình và đỉnh. Dấu gạch ngang nghĩa là hiện chưa có mẫu nào. Số 0 nghĩa là giá trị đo được bằng 0. |

**View logs** chuyển tiêu điểm sang tab Logs. Hãy đánh dấu (bookmark) URL của ứng dụng
với `?tab=logs` hoặc `?tab=metrics`. Chuỗi tìm kiếm không được lưu vào URL.
Việc chuyển bảng sẽ dừng các tác vụ đọc nền của bảng trước đó.

## Phạm vi workspace và stack {#workspace-and-stack-scope}

**Omnitron** hiển thị controller và các tiến trình cục bộ của nó. **Projects** mở sổ đăng ký (registry). Chọn một dự án để làm việc với các stack, ứng dụng và bản triển khai (deployment) của nó. Các trang như **Logs** và **Topology** đều có sẵn trong cả hai workspace và hiển thị danh mục tài nguyên tương ứng.

Ví dụ, giả sử dự án `reports` và `billing` cùng chạy một ứng dụng tên `api` trong một stack `dev`. Từ **Overview** của hệ thống, mở hàng `reports/dev/api`. Đích đến là `/projects/reports/apps/dev/api`. Phần tiêu đề xác định dự án và mục **Applications** đang được kích hoạt ở thanh bên. Khi có quyền truy cập danh mục (inventory), breadcrumb cha sẽ mở danh sách ứng dụng. Một liên kết được chia sẻ, một tab mới và thao tác tải lại trang đều trỏ đến cùng một ứng dụng. Nút Quay lại (Back) của trình duyệt sẽ đưa bạn về workspace bạn đã rời đi.

Chọn **All stacks** để xem toàn bộ danh mục của một dự án. Chọn một stack để thu hẹp danh sách, ví dụ `/projects/reports/apps?stack=dev`. Chi tiết stack có địa chỉ riêng, chẳng hạn như `/projects/reports/stacks/dev`. Một bản phát hành (release) thuộc về dự án build của nó và có thể có các quan sát từ nhiều stack. Việc chọn một stack sẽ thu hẹp các quan sát đó và đặt mục tiêu triển khai ban đầu.

Huy hiệu (badge) của workspace đếm số lượng stack của dự án. Chân trang (footer) tóm tắt phạm vi hiện tại. Trên màn hình hẹp, phần tiêu đề chỉ hiển thị tên stack. Mở bộ chọn để đọc đầy đủ tên dài.

## Vị trí hành động nhất quán {#consistent-action-placement}

Các nút điều khiển theo chiều ngang trên thẻ và hàng đặt thao tác gỡ bỏ ở cạnh đầu, với khoảng cách
lớn hơn trước các lệnh thông thường. Chân thẻ giữ các lệnh thông thường đó
cùng nhau ở cạnh cuối, và các nhóm sẽ xuống dòng trên màn hình hẹp. Các nút điều khiển chỉ có biểu tượng
xác định hành động và tài nguyên của chúng cho công nghệ hỗ trợ (assistive technology).

Menu tràn (overflow menu) sử dụng thành phần `RowActions` dùng chung: các lệnh thông thường trước,
các lệnh có tính phá hủy (destructive) ở cuối phía sau một đường phân cách. Điều hướng bằng bàn phím tuân theo
thứ tự đó và phím Escape quay lại phần tử kích hoạt nó. Hộp thoại xác nhận giữ nút Cancel
trước xác nhận hành động phá hủy rõ ràng. Việc sắp xếp lại các nút điều khiển không bao giờ loại bỏ
kiểm tra vai trò, giới hạn quyền sở hữu, trạng thái vô hiệu hóa hoặc các bước xác nhận.

## Một mô hình bàn phím thống nhất {#one-keyboard-model}

Console sử dụng ba cấp độ tiêu điểm (focus): **Console → vùng workspace → nút điều khiển**.
Vòng tiêu điểm hiển thị rõ nét đánh dấu nút điều khiển đang hoạt động; việc chọn tệp độc lập với
con trỏ. Bảng lệnh (command palette) sử dụng cùng hệ thống điều hướng được cấp quyền như thanh bên.
Các lệnh bàn phím gọi các hành động hiện có và giữ nguyên kiểm tra quyền,
hộp thoại xác nhận và trạng thái vô hiệu hóa.

| Phạm vi | Phím | Hành động |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Tìm một trang hoặc lệnh khả dụng |
| Console | Ctrl/Cmd+/ | Mở hướng dẫn phím tắt |
| Vùng (Regions) | F6 / Shift+F6 | Di chuyển tiến / lùi giữa điều hướng, công cụ, bảng và workspace |
| Chế độ xem hiện tại | `/`, R | Đặt tiêu điểm vào ô tìm kiếm khả dụng; làm mới chế độ xem hiện tại |
| Điều khiển | Tab / Shift+Tab | Di chuyển giữa các nút điều khiển; phím mũi tên điều khiển tab và menu |
| Bảng | Up/Down, Home/End, Page Up/Down | Duyệt các hàng; Enter để mở, Space để chọn, Escape quay lại khung nhìn |
| Danh sách tệp | Tab / Shift+Tab | Vào một bảng tại danh sách tệp của nó; chuyển đổi A/B, kể cả trên màn hình hẹp |
| Tệp | Escape | Chuyển đổi qua lại giữa danh sách tệp và các nút điều khiển của nó |
| Danh sách tệp | Shift+Up/Down, Space, Ctrl/Cmd+A | Mở rộng vùng chọn, bật/tắt chọn một tệp, chọn các mục đã tải |
| Tệp | Enter, Left/Right, Alt+Left/Right | Mở, thư mục cha/thư mục đã chọn, lịch sử thư mục |
| Tệp | Ctrl/Cmd+L | Chỉnh sửa đường dẫn hiện tại |
| Tệp | F2, F4, F5, Delete | Đổi tên, mở/chỉnh sửa, sao chép sang bảng bên kia, chuyển vào thùng rác |
| Logs | Home | Nhảy đến các bản ghi log mới nhất đang hiển thị |
| Topology | 0, 1 | Căn vừa đồ thị, khôi phục tỷ lệ dễ đọc |

Khi vào một bảng tệp bằng phím Tab từ thanh bên, phím F6 hoặc tiêu điểm theo lập trình, con trỏ sẽ dừng ở
danh sách tệp của nó, giống như khi chọn một hàng bằng chuột. Phím Tab sau đó sẽ chuyển đổi giữa A/B.
Phím Escape đi vào phần công cụ của bảng, nơi điều hướng bằng Tab thông thường khả dụng; phím Escape
quay lại danh sách. Việc nhấp vào ô nhập liệu hoặc bộ chọn chủ đích giữ nguyên
hành vi gốc của nó. Phím F6 di chuyển giữa các vùng workspace, loại trừ các breadcrumb lồng nhau.
Nó cũng thoát khỏi vùng nhập liệu SSH; trong hộp thoại trình chỉnh sửa, nó xoay vòng qua các tab, công cụ
và tài liệu của hộp thoại đó, không bao giờ tác động đến các điều khiển nền. Các phím tắt khác và dữ liệu nhập văn bản của chúng vẫn thuộc về bề mặt đó;
Console không chặn các lệnh đang gõ, văn bản đang soạn (IME) hoặc các sự kiện phím đã được xử lý.
Hộp thoại sẽ tạm dừng các lệnh nền. Một workspace Files hoặc SSH được giữ lại ở trạng thái ẩn
không thể thực thi phím tắt cho trang khác.

Bảng lệnh sử dụng `CommandPalette` của Prism; hành vi bảng và tìm kiếm dùng chung
đến từ `TableViewport` và `SearchInput` của Prism. Các phần Console mới nên sử dụng
những thành phần cơ bản này và `data-keyboard-region` cho các vùng có ý nghĩa. Các nút
tìm kiếm/làm mới hiện có có thể gắn `data-console-command`; các workspace chuyên biệt
đăng ký hành động theo ngữ cảnh bằng `useConsoleActions`, chỉ được bật khi đang hiển thị.
Tránh cài đặt thêm trình lắng nghe keydown toàn cục khác. Giữ callback của mỗi lệnh
được dùng chung với nút điều khiển trỏ chuột của nó và kiểm tra lại quyền tại ranh giới RPC.

## Bằng chứng phụ thuộc trong topology {#dependency-evidence-in-topology}

Topology kết hợp trạng thái tiến trình/container đo được với các mối quan hệ được cấu hình.
`OmnitronProject.getTopology` sử dụng cùng định nghĩa ứng dụng, trình phân giải hạ tầng,
thứ tự ưu tiên biến môi trường và tham chiếu stack vault như trình tạo khởi chạy (launch builder).
Chẩn đoán chỉ đọc sử dụng siêu dữ liệu bootstrap đã ghi nhận và các tệp cấu hình;
chúng không bao giờ import mã bootstrap của ứng dụng hay biên dịch mã nguồn ứng dụng. Siêu dữ liệu
được bảo toàn qua các lần chuyển giao giữa các backend. Khi không có khai báo nào được ghi nhận,
các phụ thuộc tệp/môi trường vẫn được hiển thị và mức độ bao phủ được đánh dấu là chưa đầy đủ.
Nó trích xuất cơ sở dữ liệu, Redis, S3 và các điểm cuối dịch vụ đã khai báo cộng với `dependsOn`.
Không cần cấu hình đồ thị riêng. Các dịch vụ dùng chung nhận liên kết từ
mỗi bên tiêu thụ (consumer); các điểm cuối bên ngoài là các nút riêng biệt với trạng thái **configured / unknown**
cho đến khi có bằng chứng runtime độc lập.
Một điểm cuối loopback cục bộ có thể khớp với một container dùng chung trong dự án khác trên
cùng daemon khi dịch vụ và cổng công bố (published port) của nó xác định chính xác một nhà cung cấp (provider).
Các địa chỉ loopback từ xa giữ nguyên trên nút vật lý của chúng; các kết quả khớp mơ hồ vẫn giữ nguyên là
điểm cuối được cấu hình. Chế độ xem hệ thống giới hạn cảnh báo bao phủ theo từng ứng dụng cho
các ứng dụng mà nó hiển thị, trong khi chế độ xem dự án giữ nguyên phạm vi bao phủ stack của nó.

Chọn một nút và mở **Connections** để kiểm tra nhà cung cấp, bên tiêu thụ và các
khóa cấu hình thiết lập nên từng mối quan hệ. Mũi tên hướng từ bên tiêu thụ đến
nhà cung cấp; các liên kết sở hữu hiển thị **Provisioned for**. Các liên kết phụ thuộc nét đứt mô tả
cấu hình, không phải lưu lượng truy cập đo được. Thông tin người dùng (userinfo), đường dẫn URL, tham số truy vấn, hash
và thông tin xác thực không bao giờ đi vào phản hồi topology này. Thiếu định nghĩa hoặc
không có hỗ trợ từ backend sẽ tạo ra thông báo dữ liệu chưa đầy đủ thay vì một
đồ thị trống trông có vẻ hoàn chỉnh.

Workspace hệ thống kết hợp các ứng dụng và container của daemon này với các quan sát
stack từ xa giữa các dự án; workspace dự án thu hẹp danh mục đó lại. Đây không phải là bản ghi gói tin (packet trace): các kết nối
tùy ý chỉ được tạo bên trong mã ứng dụng sẽ không được suy luận, và cấu hình
hiện tại có thể khác với một tiến trình chưa được khởi động lại. Một container màu xanh
chỉ xác nhận tình trạng sức khỏe được báo cáo của chính nó, không xác nhận kết nối của mọi bên tiêu thụ tới nó.

CLI trả về cùng bằng chứng đó:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Các làn bên tiêu thụ/nhà cung cấp chừa không gian cho các liên kết và tự động xếp lại thành một cột trên màn hình
hẹp. Việc chọn một nút sẽ làm nổi bật các kết nối của nó; trình kiểm tra (inspector) cũng cung cấp
một biểu diễn dạng văn bản. Control plane xuất hiện một lần với tư cách là workspace hệ thống,
chứ không phải một dự án ứng dụng trống. Danh tính gói (package identity) phân biệt nó với một ứng dụng
của người dùng tình cờ có tên là `omnitron`.

## Công nghệ sử dụng {#tech-stack}

| Tầng | Lựa chọn |
| ----- | ------ |
| Framework | React 19 |
| Build | Vite 8 với `@vitejs/plugin-react-swc` |
| Định tuyến (Routing) | `react-router-dom` 7 |
| Thành phần giao diện (UI components) | `@mui/material` (Emotion), cùng các thành phần chọn lọc từ `@omnitron-dev/prism` |
| Máy khách RPC (RPC client) | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) qua HTTP + WebSocket |
| Biểu đồ (Charts) | Prism `Chart` / `useChart` (ApexCharts tải lười) |
| Đồ thị (Graphs) | `@xyflow/react` (topology, đồ thị phụ thuộc) |
| Quản lý trạng thái (State) | Các store `zustand` trong `src/stores/` |
| Tách mã (Code splitting) | `React.lazy()` theo từng trang; xterm tải cùng SSH; các thành phần Prism dùng subpath tường minh |

## Cấu trúc hệ thống tệp {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — tài nguyên tĩnh được đóng gói nguyên trạng
- `src/`
  - `main.tsx` — điểm khởi chạy (entrypoint)
  - `app.tsx` — thành phần gốc <App/>
  - `routes/` — định nghĩa bộ định tuyến (router)
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — các phần Console tải lười (lazy-loaded)
  - `components/` — các khối giao diện dùng chung
  - `hooks/` — các React hook tùy chỉnh
  - `netron/` — máy khách Netron và các binding dịch vụ daemon có kiểu dữ liệu
  - `auth/` — phiên đăng nhập, quyền hiệu lực và quyền truy cập trang
  - `stores/` — các state store zustand
  - `assets/` — biểu tượng
  - `utils/`
  - `stubs/` — các stub fs/path cho những module Node tích hợp sẵn do Prism kéo vào
:::

## Bản đồ định tuyến {#route-map}

Thanh bên và bảng lệnh sử dụng cùng một đích đến và quyền hạn. Daemon kiểm tra từng thao tác đọc hoặc hành động khi Console gọi tới. Sau khi đăng nhập, bạn có thể mở một tài nguyên theo không gian làm việc và tên công khai của nó.

| Vị trí | Mục | URL ví dụ |
| --- | --- | --- |
| Hệ thống | Dự án, Node, Không gian làm việc SSH, Tệp, Trace, Cảnh báo, Quyền truy cập, Kiểm toán, Hệ thống và Cài đặt | `/projects`, `/nodes`, `/audit` |
| Dự án | Ứng dụng và Stack | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Cả hai | Tổng quan, Agent Studio, Bản phát hành, Triển khai, Pipeline, Nhật ký, Chỉ số, Cấu trúc liên kết, Container và Trình tạo Dashboard | `/` và `/projects/reports`, `/metrics` và `/projects/reports/metrics?stack=dev` |

Một ứng dụng dự án cục bộ được mở trong mục **Ứng dụng** của dự án đó. Một bản triển khai từ xa sẽ mở stack báo cáo nó. Một tiến trình độc lập thuộc về controller và có thể được kiểm tra từ mục **Tổng quan** của hệ thống. Quyền kiểm tra một tiến trình và quyền khởi động hoặc dừng tiến trình đó của một tài khoản được kiểm tra riêng biệt.

## Chi tiết từng trang {#page-by-page}

### Tổng quan {#dashboard}

Chọn một dự án và stack để xem các ứng dụng của nó, bao gồm cả những ứng dụng được quan sát trên một node từ xa. Trong không gian làm việc hệ thống, danh sách kiểm kê bao gồm các tiến trình của daemon này. Phần tóm tắt đếm số ứng dụng đang trực tuyến và các stack đang chạy, đồng thời tính tổng CPU và bộ nhớ thường trú được báo cáo cho phần đã chọn.

Hãy đọc đồng thời cả **Tiến trình** và **Tình trạng**. Một ứng dụng có thể đang trực tuyến trong khi kiểm tra tình trạng của nó đang thất bại. **Không rõ tình trạng** có nghĩa là controller chưa có dữ liệu quan sát. Các lỗi đã xác nhận và ứng dụng bị suy giảm hiệu năng sẽ xuất hiện trước tiên. **Cần chú ý** lọc ra những hàng đó. Bảng đầy đủ cũng bao gồm thời gian hoạt động và số lần khởi động lại. Với quyền truy cập phù hợp, tên cục bộ sẽ mở ứng dụng đó và tên từ xa sẽ mở stack đã báo cáo nó.

Mở rộng mục **Phân bổ tài nguyên** để so sánh sáu mức đọc CPU hoặc bộ nhớ lớn nhất trong phần đã chọn. Từ Console 0.4.13, tiêu đề và biểu tượng mũi tên dùng chung một nút bật/tắt. Người dùng bàn phím có thể di chuyển tiêu điểm vào đó bằng phím Tab và bật/tắt bằng phím Enter hoặc Space. Thang đo tuân theo giá trị đọc lớn nhất. CPU có thể vượt quá 100% khi nhiều lõi đang được sử dụng. Khi làm mới thất bại, hệ thống sẽ xác định nguồn lỗi và giữ lại các giá trị đọc khả dụng gần nhất. Trước lần đọc danh sách kiểm kê thành công đầu tiên, Console sẽ hiển thị lỗi và cung cấp nút **Thử lại**. Quá trình thăm dò định kỳ sẽ tạm dừng khi tab bị ẩn.

### Danh sách & chi tiết ứng dụng {#apps-list--detail}

Mở mục **Ứng dụng** trong một dự án. Mỗi hàng xác định một bản triển khai cùng với stack, trạng thái tiến trình, tình trạng quan sát được, số thực thể, PID, thời gian hoạt động, CPU và bộ nhớ của nó. Tìm kiếm theo tên ứng dụng hoặc tên stack, hoặc lọc theo trạng thái tiến trình. Xóa các bộ lọc đó sẽ khôi phục danh sách kiểm kê trong stack đã chọn.

Đối với ứng dụng cục bộ, mục **Tổng quan** hiển thị các chỉ số đo lường tiến trình và kiểm tra tình trạng. **Nhật ký** hiển thị các bản ghi nhật ký và bộ lọc mức độ. **Chỉ số** tải dữ liệu lịch sử khi được mở. Người vận hành có quyền tương ứng có thể khởi động một ứng dụng đang dừng, khởi động lại hoặc dừng một ứng dụng đang chạy, hoặc làm mới các dữ liệu quan sát. Các hành động vòng đời từ xa thuộc về stack đích.

### Stack {#stacks}

**Stack** hiển thị các thẻ cho phạm vi hiện tại, bao gồm trạng thái runtime, số ứng dụng đang trực tuyến và đã cấu hình, cùng số lượng node.

Mở một stack để kiểm tra runtime của nó. Phần tóm tắt hiển thị mức độ sẵn sàng, phạm vi bao phủ và mọi lý do lỗi được quan sát thấy. **Runtime** liệt kê cả ứng dụng và hạ tầng cùng nhau. **Bản phát hành & lịch sử** tải bằng chứng khởi chạy và các kết quả đã ghi nhận khi được mở. **Cấu hình** hiển thị khai báo và chính sách hạ tầng. Đối với người vận hành được phép thực hiện thay đổi, tab này có tên là **Cấu hình & hành động**. Các thao tác khởi động, triển khai và dừng sử dụng các luồng xem xét và ủy quyền thông thường.

Một stack có lệnh dừng đã ký xác nhận sẽ cung cấp tùy chọn **Tiếp tục các ứng dụng đã cài đặt** cho người vận hành. Trang chi tiết hiển thị biên nhận của từng mục tiêu, các ứng dụng đã xác nhận và lý do lỗi. Sau khi khôi phục một phần hoặc gặp biên nhận cũ, **Xem xét lệnh dừng mới…** sẽ mở danh sách kiểm kê để xem xét lại từ đầu. Xem [Tiếp tục các ứng dụng đã cài đặt](./projects.md#resume-installed-applications).

**Chẩn đoán**, trên thẻ stack hoặc trang chi tiết của nó, sẽ mở một báo cáo mức độ sẵn sàng theo yêu cầu. Thao tác này tách biệt với Khởi động: nó không bao giờ cấp phát dịch vụ, khởi động ứng dụng, thực thi lệnh kiểm tra tình trạng container hay áp dụng migration. Chỉ báo tiến trình xuất hiện ngay lập tức; kết quả đi kèm thời gian quan sát, từng lý do cụ thể và các hành động tiếp theo. **Cần chú ý** ẩn đi các mục kiểm tra đã được xác minh. Khi làm mới thất bại, báo cáo trước đó sẽ được giữ lại và đánh dấu là cũ.

Báo cáo phân biệt rõ **Đã xác minh**, **Thay đổi theo kế hoạch**, **Bị chặn** và **Chưa được xác minh**. Một container PostgreSQL chưa tồn tại có thể là một thao tác tạo mới theo kế hoạch; một tên thuộc sở hữu của stack khác hoặc một cổng đang bị chiếm dụng là yếu tố gây chặn. Các image bị thiếu cần được pull về; các named volume bị thiếu sẽ khởi động ở trạng thái trống. Các bind mount bị thiếu sẽ chặn quá trình khởi động thay vì bị coi là một thư mục cấu hình trống có thể sử dụng được.

Chẩn đoán chỉ đọc sử dụng các khai báo bootstrap đã lưu và cấu hình ứng dụng tĩnh hiện tại. Các khai báo bị thiếu hoặc đã thay đổi sẽ giữ nguyên trạng thái chưa được xác minh. Quản trị viên có thể sử dụng **Làm mới khai báo…**, thao tác này nhập tường minh mã nguồn dự án đáng tin cậy trong các tiến trình cô lập, sau đó lặp lại quá trình chẩn đoán. Đây là một quyền độc lập với quyền xem báo cáo.

Phiên bản đầu tiên kiểm tra các điều kiện tiên quyết của Docker cục bộ. Đối với các stack từ xa, nó xác thực cấu hình và vị trí đặt nhưng để rõ các điều kiện tiên quyết trên máy chủ đích ở trạng thái chưa được xác minh; nó không bao giờ sử dụng Docker của máy trạm này làm bằng chứng cho một node từ xa. Hãy sử dụng phần chẩn đoán của Node và lệnh `omnitron infra inspect project/stack` để lấy bằng chứng bổ sung về RPC và dịch vụ trên máy chủ. Thông tin đăng nhập cơ sở dữ liệu, schema, migration và việc ứng dụng khởi động thành công vẫn nằm ngoài phạm vi kiểm tra này.

Tỷ lệ stack và ứng dụng lần lượt có nghĩa là **đang chạy / đã cấu hình** và **bản triển khai trực tuyến / đã cấu hình**. Một dự án có một stack từ xa đang chạy và một stack cục bộ đang dừng sẽ hiển thị `1/2 stacks`, và sáu ứng dụng được khai báo trong cả hai stack sẽ hiển thị `6/12 apps`. Khi chỉ chọn stack cục bộ sẽ cho kết quả `0/1` và `0/6`. Chân trang và bảng điều khiển đọc dữ liệu stack và ứng dụng từ cùng một phản hồi kiểm kê; các phản hồi đến muộn không thể ghi đè bộ đếm của không gian làm việc khác. Các quan sát thất bại sẽ giữ nguyên số đếm kèm dấu hiệu dữ liệu cũ. Menu không gian làm việc hiển thị tổng số stack đã cấu hình cho các dự án không hoạt động thay vì hiển thị trạng thái chưa quan sát được như thể đang hoạt động trực tiếp.

Thẻ bản phát hành của một stack cục bộ gắn nhãn lựa chọn bền vững của nó là **Đã chọn**. Mở **Triển khai bản phát hành…** để kiểm tra một bản phát hành. **Chuẩn bị bản phát hành** xác minh các tệp của nó trước khung thời gian bảo trì. Nếu khai báo của ứng viên bị thiếu hoặc đã cũ, quản trị viên có thể chọn **Cập nhật khai báo…** cho bản phát hành và stack đó. Hộp thoại sẽ kiểm tra lại điều kiện tiếp nhận sau khi thu thập. **Kiểm tra stack** mở mục tiêu khi các tiến trình hiện tại của nó phải dừng lại. Sau khi có xác nhận dừng, **Triển khai** sẽ khởi chạy mã nguồn đã chọn. **Sử dụng working tree…** xuất hiện trên các stack cục bộ đang dừng cho phép khởi chạy từ mã nguồn. Thao tác này khởi động stack từ thư mục đã đăng ký của nó và thay đổi lựa chọn cho các lần khởi động lại sau này.

Trong **Xem xét lệnh dừng…**, bật **Giữ lại hạ tầng** để chỉ dừng các ứng dụng. Nút xác nhận sẽ chuyển thành **Dừng các ứng dụng**, và danh sách kiểm kê sẽ gắn nhãn các tài nguyên được giữ lại là **Container được giữ lại**. Khi tắt tùy chọn này, **Dừng stack** sẽ xóa các mục được liệt kê trong **Container sẽ bị xóa** sau khi ứng dụng thoát. Việc chuyển đổi chế độ sẽ hủy bỏ bản xem xét trước đó và lấy một mã băm mới; nút xác nhận vẫn bị vô hiệu hóa trong khi bản xem xét thay thế đang tải, chưa hoàn tất hoặc không được controller hỗ trợ. Người xem có thể kiểm tra cùng danh sách kiểm kê đó nhưng không thể thực thi cả hai lệnh dừng. Các container được giữ lại vẫn hiển thị trong phần chẩn đoán runtime ngay cả khi trạng thái ứng dụng là **Đã dừng**. Không chế độ nào xóa bản phát hành đã chọn, và cả hai đều vô hiệu hóa việc tự động tiếp tục ứng dụng cho đến khi có lệnh khởi động tường minh.

ID đã chọn thể hiện ý định khởi chạy. Tình trạng ứng dụng hiện tại và mọi bằng chứng bản phát hành từ chủ sở hữu mô tả quá trình thực thi thực tế. Chỉ riêng một bản ghi chuyển giao hoặc một ID đã chọn không thể khẳng định rằng mọi tiến trình đang chạy đều đã nạp bản phát hành đó. Xem [Ghim một stack cục bộ](./releases.md#pin-a-local-stack) để biết ranh giới khôi phục dữ liệu và CLI.

### Nhật ký {#logs}

Trình xem toàn cục bao gồm nhật ký ứng dụng cục bộ và nhật ký được sao chép. Hãy chọn chính xác một định danh ứng dụng và tùy chọn thêm một node từ xa đã đăng ký. Mặc định vẫn là nhật ký của daemon; chọn **Tất cả ứng dụng** sẽ xóa bộ lọc ứng dụng đó.

**Node → Chẩn đoán → Đang chạy trên node này → Nhật ký** chuyển cả ứng dụng và node đăng ký vào `/logs?app=…&node=…`. Cách này hoạt động đối với các ứng dụng có dự án production không được đăng ký trên máy cục bộ. Cùng phần chẩn đoán này hiển thị đánh giá tình trạng của từng ứng dụng và các kiểm tra riêng lẻ, tách biệt với trạng thái tiến trình của nó: một tiến trình đang trực tuyến vẫn có thể có hàng đợi thư không khỏe mạnh.

Phần chẩn đoán báo cáo truyền tải RPC, xác thực, độ mới của heartbeat và thời gian thử lại tách biệt với tồn đọng sao chép và các xác nhận. Các lỗi đọc sẽ giữ nguyên nguyên nhân thay vì hiển thị như một hàng đợi trống hoặc một node chưa được kiểm tra. Các lần sửa chữa lịch sử hiển thị riêng số lượng đã xác minh/đã khôi phục; một nhật ký đối soát không đọc được vẫn giữ ở mức cảnh báo. Cách diễn giải tương tự cũng có sẵn thông qua `omnitron node check <id>`; xem [chẩn đoán vận hành](./diagnostics.md#rpc-connection-and-replication).

Phần chẩn đoán tách biệt kênh sao chép khỏi bộ chuyển tiếp đo từ xa tùy chọn. Mọi node đã cập nhật đều công khai dữ liệu quan sát chuyển tiếp của nó: một controller có thể báo cáo bộ tổng hợp cơ sở dữ liệu cục bộ; một worker báo cáo rõ ràng là **không áp dụng** và trỏ tới cơ chế sao chép bền vững. Một endpoint bị thiếu trên backend cũ hơn vẫn giữ trạng thái **không khả dụng**, tương tự như các lỗi xác thực và kết nối. CLI và Console diễn giải cùng một hợp đồng; sự vắng mặt dữ liệu không bao giờ bị biến thành một kết quả khỏe mạnh hay không mất mát được suy diễn.

Chế độ trực tiếp thăm dò `OmnitronLogs.streamLogs`; các khoảng thời gian và trang cũ hơn sử dụng `queryLogs`. Cả hai đều áp dụng cùng các bộ lọc node, ứng dụng, mức độ và nhãn. Thanh tìm kiếm ứng dụng, node và thông điệp vẫn luôn hiển thị. **Bộ lọc** mở rộng các nhãn, mức độ, khoảng thời gian và lệnh CLI có thể sao chép; số đếm của nó hiển thị các nhóm bộ lọc nâng cao đang hoạt động ngay cả khi đang thu gọn. Việc thu gọn bảng điều khiển này không đặt lại truy vấn. Thông điệp chiếm một dòng riêng trên màn hình hẹp và có thể mở rộng bằng phím Enter, Space hoặc con trỏ, bao gồm cả các mục không có siêu dữ liệu có cấu trúc. Màu chữ và màu mức độ nghiêm trọng tuân theo giao diện sáng hoặc tối đang kích hoạt.
Tìm kiếm khớp chính xác văn bản thông điệp theo nghĩa đen trong các bản ghi đã lưu trữ. Bộ lọc mức độ khớp chính xác từng mức độ đã chọn trong cả chế độ xem trực tiếp và lịch sử. Chọn `unknown` để tìm các thông điệp có nguồn không cung cấp mức độ nghiêm trọng có thể nhận diện được. Đối với lựa chọn tương tự trên một node từ xa, hãy dùng `omnitron logs <app> --node <node> --level unknown`. Một bộ lọc CLI xếp hạng như `--level warn` cũng bao gồm các mức độ nghiêm trọng cao hơn. Mở rộng một hàng để kiểm tra node nguồn và siêu dữ liệu có cấu trúc của nó.

Nút sao chép cung cấp lệnh `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` cho phạm vi ứng dụng/node đã chọn. Các bộ lọc tìm kiếm, mức độ và thời gian không được đưa vào lệnh cơ sở đó; tham số `--grep` của CLI là một biểu thức chính quy.

### Chỉ số {#metrics}

**Chỉ số** sử dụng biểu đồ Prism cho CPU và bộ nhớ thường trú (resident memory), với các khung thời gian 5 phút,
15 phút và 1 giờ. Các nhóm dữ liệu (bucket) lần lượt là giá trị trung bình trong
10 giây, 30 giây và 1 phút. Nhãn thời gian sử dụng múi giờ cục bộ của trình duyệt; giá trị byte
sử dụng đơn vị nhị phân (KiB, MiB, GiB). CPU không bị giới hạn trần ở mức 100%.

Trong không gian làm việc hệ thống, các thẻ tóm tắt các tiến trình của controller. Trong một dự án,
chúng thống kê các ứng dụng thuộc các stack đã chọn, sử dụng cùng danh mục với **Ứng dụng**. Lịch sử giữ nguyên danh tính của chỉ số, ứng dụng và
node báo cáo. Bí danh (alias) của stack từ xa được phân giải từ các bản triển khai stack
và sổ đăng ký node; một tên ứng dụng trùng khớp trên máy khác sẽ không
được tính vào. Tổng của ứng dụng là giá trị mặc định; các đường biểu diễn tiến trình con là tùy chọn bật thêm và
không được cộng vào tổng của tiến trình cha.

- Chọn một thẻ chuỗi dữ liệu (series chip) bằng con trỏ hoặc bàn phím để ẩn/hiện chuỗi đó.
- **Dữ liệu** mở một bảng có thể cuộn bằng bàn phím gồm giá trị mới nhất, trung bình, đỉnh, số lượng mẫu
  và thời điểm lấy mẫu cuối. Giá trị trung bình và đỉnh phản ánh các bucket được trả về, không phải
  các cực trị ở mức sự kiện thô.
- Các bucket bị thiếu sẽ làm đứt đoạn đường biểu đồ. Một khung thời gian trống và một truy vấn thất bại có các
  trạng thái khác nhau; các lần làm mới thất bại sẽ giữ lại biểu đồ trước đó kèm theo cảnh báo hiển thị rõ.
- **Trực tiếp** điều khiển chu kỳ thăm dò (poll) 10 giây. Tính năng làm mới thủ công vẫn khả dụng. Việc thay đổi
  phạm vi hoặc khung thời gian sẽ tải lựa chọn đó một lần ngay cả khi chế độ Trực tiếp đang tạm dừng.
- Quá trình thu nạp log áp dụng rõ ràng trên toàn daemon. Bảng **Kho lưu trữ log** tùy chọn hiển thị
  số lượng tích lũy cho tất cả dự án, độc lập với khung thời gian đã chọn.
  Quá trình quét kho lưu trữ của bảng này chỉ chạy khi đang được mở rộng, tự động tối đa mỗi phút một lần.

Sử dụng [Trình tạo bảng điều khiển](#dashboard-builder) ở một trong hai không gian làm việc để sắp xếp các bảng.
Các biểu đồ CPU và bộ nhớ của nó sử dụng cùng các dữ liệu quan sát được lưu giữ như trang **Chỉ số** của dự án.

### Sơ đồ liên kết {#topology}

Thao tác **Không gian làm việc** mở [trình chỉnh sửa mục tiêu](./topology.md): các bản nháp có phiên bản,
xác thực vị trí đặt, bằng chứng kết nối và phê duyệt sau rà soát. Các mục tiêu đã phê duyệt
tách biệt với cấu hình triển khai và khởi động lại; trình chỉnh sửa không thực thi
các quá trình di trú lúc chạy (runtime migration).

`/topology` là một sơ đồ triển khai được xây dựng từ `OmnitronProject.listStacks`,
`OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`,
`OmnitronDaemon.list` / `status` và `OmnitronInfra.listContainers`. Sơ đồ này hiển thị
các máy, ứng dụng, dịch vụ đã cấp phát và gateway của stack được chọn.
Các cạnh biểu diễn quyền sở hữu/phụ thuộc dịch vụ đã khai báo, không phải lưu lượng mạng
quan sát được. Một lượt đọc chưa hoàn chỉnh được gắn nhãn rõ ràng.

Đồ thị mở ra ở tỷ lệ dễ đọc (100% khi một thẻ vừa khung), thay vì
thu nhỏ mọi bản triển khai vào cửa sổ. Các thẻ Prism gọn nhẹ hiển thị tên,
trạng thái và các thông số chính; danh sách tiến trình, mã định danh image và cấu hình đầy đủ
nằm trong trình kiểm tra (inspector). Đồ thị phụ thuộc sử dụng các làn bên tiêu thụ/bên cung cấp với rãnh điều hướng rõ ràng;
trên màn hình hẹp, chúng chuyển thành một cột. Các đồ thị không có bằng chứng phụ thuộc
sử dụng lưới gọn nhẹ. Trình kiểm tra Kết nối giải thích bằng chứng cho từng liên kết.

Thanh công cụ cung cấp tìm kiếm node, chế độ xem đồ thị và danh sách, thu phóng, khóa vị trí,
toàn màn hình và làm mới. **Vừa đồ thị** hiển thị mọi node. Nhấp vào phần trăm để
quay lại tỷ lệ dễ đọc. Kéo vùng vẽ (canvas) để di chuyển khung nhìn, chụm để thu phóng, hoặc giữ
Ctrl/Command khi cuộn để thu phóng. Khi vùng vẽ đang được focus, các phím mũi tên dùng để di chuyển khung nhìn,
`+` và `-` để thu phóng, `0` để căn vừa đồ thị và `1` để khôi phục chế độ xem dễ đọc.
Bản đồ thu nhỏ (minimap) có phần lề bao quanh khung nhìn của nó và xuất hiện khi vùng vẽ có
đủ không gian, kể cả khi trình kiểm tra đang mở.

Kéo một thẻ để thay đổi vị trí của nó. Thẻ đang được focus có thể di chuyển bằng các phím mũi tên. Giữ
Shift để di chuyển xa hơn. **Khóa vị trí node** ngăn việc di chuyển ngoài ý muốn.
Vị trí đặt được lưu giữ qua các lần thăm dò và tải lại trong trình duyệt này cho dự án và stack đang chọn.
**Sắp xếp node** xóa các vị trí đó và khôi phục
bố cục thích ứng. Việc tìm kiếm hoặc chọn một node sẽ đưa node đó vào tầm nhìn ở tỷ lệ
dễ đọc. Di chuyển thẻ chỉ thay đổi vị trí của nó trên bản đồ.

Các liên kết đã khai báo sử dụng các cổng riêng biệt và uốn vòng qua các thẻ nằm xen giữa. Các phụ thuộc
dùng chung sử dụng các đường riêng biệt. Kết nối giữa các thẻ trong cùng một cột
tận dụng khoảng trống bên cạnh chúng. Vùng vẽ rộng đặt các nhóm triển khai cạnh
nhau. Màn hình hẹp hiển thị một cột. Chọn một node để làm nổi bật các liên kết trực tiếp của nó hoặc chọn **Tập trung liên kết**
để cô lập chúng. Mở **Kết nối** để xem bằng chứng đã ghi nhận. Nếu một thẻ
chặn đường nối, mối quan hệ của nó vẫn khả dụng trong danh sách này.

Chọn một node sẽ mở trình kiểm tra bên cạnh đồ thị trên cửa sổ rộng và dưới dạng trang modal (modal sheet)
trên cửa sổ hẹp. Các tab Prism cung cấp phần tổng quan, kết nối, cấu hình, chỉ số
và log hiện có. Lịch sử CPU/bộ nhớ cho các ứng dụng cục bộ lấy từ dịch vụ chỉ số, không phải
từ các mẫu được tạo ra khi mở ngăn kéo. Các thông số cập nhật theo chu kỳ thăm dò; thay đổi
phạm vi sẽ xóa lựa chọn cũ. Dung lượng máy chủ không xác định sẽ không được hiển thị dưới dạng đồng hồ đo (gauge).
Các điều khiển vòng đời cục bộ tuân theo quyền của Console; các ứng dụng từ xa vẫn
được quản lý thông qua stack sở hữu chúng.

### Container {#containers}

`/containers` trong không gian làm việc Omnitron hiển thị danh mục Docker của controller này,
bao gồm cả các container thuộc tầng điều khiển (control-plane) và các container chưa được gán. Trong một dự án,
**Tất cả stack** hiển thị các container cục bộ thuộc sở hữu của dự án đó và liên kết tới các
stack từ xa của nó. Việc chọn một stack cục bộ sẽ thu hẹp bảng theo các
nhãn sở hữu đã đăng ký của stack đó. **Tổng cục bộ** đếm số hàng trong phạm vi đó.

Việc chọn một stack từ xa hoặc stack cụm (cluster) sẽ hiển thị hạ tầng chỉ đọc được nhóm theo
node, với cùng các dữ liệu quan sát như trang chi tiết stack. Mỗi hàng khả dụng
hiển thị dịch vụ và container, cùng các cổng đã báo cáo, vòng đời, tình trạng (health) và
thiết lập của nó. Một node có thể báo cáo danh mục trống. Một danh mục không khả dụng sẽ hiển thị
phạm vi bao phủ của nó và bất kỳ lý do nào được báo cáo. Mở rộng **Dịch vụ đã cấu hình** để kiểm tra
các khai báo có trạng thái lúc chạy chưa được quan sát.

Truy cập trực tiếp sẽ tải các vị trí stack còn thiếu thông qua kho lưu trữ dự án dùng chung.
Các vị trí chưa biết hiển thị trạng thái đang tải; các lượt đọc thất bại sẽ giải thích lỗi và cung cấp
nút Thử lại. Trang này không bao giờ coi siêu dữ liệu stack không khả dụng là bằng chứng cho thấy không có stack từ xa nào
tồn tại. Thanh trạng thái đảm nhiệm việc tiếp tục làm mới, và các tiến trình đọc đồng thời dùng chung
một yêu cầu.

Danh mục hiển thị trạng thái quan sát được, image, tình trạng, cổng đã công bố và phạm vi.
**Không được báo cáo** không đồng nghĩa với việc xác nhận tình trạng hoạt động tốt. Kiểm tra log từ một hàng. Các thao tác khởi động, dừng,
xóa và tải log hiển thị tiến trình trên container bị ảnh hưởng và ngăn chặn
các thao tác trùng lặp đồng thời. Sau một yêu cầu vòng đời, Console làm mới
danh mục quan sát được trước khi cho phép thao tác khác. Lỗi quá thời gian (timeout) hoặc mất kết nối RPC
đồng nghĩa với việc không có xác nhận phản hồi: thao tác có thể đã hoàn tất.
Console hiển thị sự không chắc chắn đó và không bao giờ tự động phát lại thay đổi (mutation). Nếu
việc làm mới cũng thất bại, bảng sẽ giữ lại danh mục cuối cùng kèm một lỗi đọc
riêng; hãy kiểm tra trạng thái hiện tại trước khi thử lại. Các lỗi khác giữ nguyên lý do
đã báo cáo. Các thao tác vòng đời vẫn tuân theo vai trò và quyền sở hữu. Chỉ báo **Chỉ đọc**
giải thích các hạn chế của cụm hoặc nền tảng; hãy focus vào chỉ báo này để xem lý do.

### Triển khai {#deployments}

Mở **Triển khai** trong không gian làm việc hệ thống để xem các lượt truyền tải (transfer) và lượt khởi chạy đã ghi nhận trên các dự án. Chọn một dự án hoặc stack để thu hẹp bảng. Một stack đã ghi nhận với chủ sở hữu xác định sẽ liên kết tới stack của dự án đó. Mở **Stack** để kiểm tra trạng thái hiện tại của nó, **Bản phát hành** để chọn một bản dựng (build), hoặc **Kiểm toán** để xem toàn bộ lịch sử sự kiện.

Bảng mặc định hiển thị lượt khởi chạy được ghi nhận gần nhất cho mỗi stack, bao gồm
nguồn, tác nhân thực hiện (actor) và bản phát hành khi được ghi nhận. Bảng này không chứng minh những gì đang chạy hiện tại.
Bảng ứng dụng kế thừa (legacy) riêng biệt lưu giữ các bản ghi cũ hơn, nơi các nhãn phiên bản
được yêu cầu và trạng thái thành công không xác nhận việc triển khai tạo tác (artifact). Đường dẫn
thay đổi cũ của nó bị vô hiệu hóa cả trong RPC lẫn Console; hãy sử dụng quy trình bản phát hành/stack
để triển khai hoặc quay lại bản phát hành trước đó.

Các quan sát truyền tải tuân theo dự án và stack được chọn, bao gồm cả các cấu hình
đã nhập. Mỗi hàng hiển thị node, ứng dụng, giai đoạn cuối cùng và thông điệp chẩn đoán.
**Chi tiết truyền tải** hiển thị ID thao tác, thời điểm quan sát và bất kỳ ID bản phát hành
nào. Một quan sát cũ hoặc bị gián đoạn cho thấy trạng thái hoàn tất chưa xác định.
Các controller phiên bản trước có thể trả về các quan sát chưa gán thuộc tính, vốn có một danh sách
mở rộng riêng biệt. Trang chỉ yêu cầu các chế độ xem được phép đối với người dùng hiện tại.
CLI cung cấp cùng các quan sát này thông qua `omnitron stack progress`.

### Cảnh báo {#alerts}

Mở **Cảnh báo** trong thanh điều hướng toàn cục để xem cảnh báo trên tất cả không gian làm việc.
Khi thanh trạng thái hiển thị số lượng đang kích hoạt (firing), hãy chọn nó để đi thẳng tới **Cảnh báo
đang kích hoạt** tại `/alerts#firing`. Thao tác này cũng hoạt động từ không gian làm việc dự án. Liên kết
trên thanh trạng thái yêu cầu quyền đọc tóm tắt cảnh báo, cảnh báo đang kích hoạt
và các quy tắc.

Thông báo trên màn hình máy tính và âm thanh sử dụng quyền đọc cảnh báo đang kích hoạt. Lần
đọc thành công đầu tiên ghi nhận những gì đang kích hoạt sẵn. Các cảnh báo tiếp theo ở mức hoặc cao hơn
mức độ nghiêm trọng đã chọn trong **Cài đặt** có thể thông báo cho bạn từ bất kỳ trang nào, kể cả từ một
tab chạy nền. Việc thu hồi quyền truy cập hoặc đăng xuất sẽ hủy các lượt đọc đang chờ. Một phiên mới
được ủy quyền sẽ bắt đầu với danh sách cảnh báo đang kích hoạt riêng của nó.

Danh sách đang kích hoạt hiển thị tối đa 100 cảnh báo đang kích hoạt gần nhất, kèm mức độ
nghiêm trọng, thông điệp và thời điểm kích hoạt. Một cảnh báo đã xác nhận (acknowledged) vẫn nằm trong danh sách
cho đến khi được giải quyết. Nếu các cảnh báo tự xóa trước khi bạn mở liên kết, phần này
sẽ hiển thị rằng không có cảnh báo nào đang kích hoạt. Việc xác nhận cảnh báo và chỉnh sửa
quy tắc của nó đều yêu cầu quyền tương ứng.

### Pipeline {#pipelines}

Mở **Pipeline** để chỉnh sửa định nghĩa và **Lượt chạy** để kiểm tra các bước của một lượt chạy đã ghi nhận. Kể từ phiên bản 0.4.13, không gian làm việc được chọn sẽ lọc các định nghĩa theo mục tiêu hiện tại của chúng và lọc các lượt chạy theo các mục tiêu đã lưu tại thời điểm tiếp nhận. Một định nghĩa có mục tiêu ở nhiều stack sẽ xuất hiện trong từng không gian làm việc tương ứng. Một biên nhận kế thừa chỉ có dự án sẽ xuất hiện dưới **Tất cả stack** của dự án đó. Từ một lượt chạy bị gián đoạn, sử dụng **Kiểm tra biên nhận từ xa** để kiểm tra mục tiêu hoặc **Tiếp tục các bước còn lại** để tiếp tục công việc đã được rà soát.

### Truy vết {#traces}

`/traces` — trình xem dấu vết phân tán (distributed trace). Danh sách dấu vết kèm bộ lọc,
biểu đồ thác nước (waterfall) cho từng dấu vết đơn lẻ, chế độ xem bản đồ dịch vụ. Được hỗ trợ bởi
`OmnitronTraces`.

### Node {#nodes}

`/nodes` — danh mục node trong cụm máy chủ (fleet). Trên mỗi node:
- Trạng thái, tên máy chủ (hostname), dấu thời gian nhìn thấy lần cuối.
- Thanh thời gian hoạt động (90 ngày với các phân đoạn xanh lục/vàng/đỏ — được hỗ trợ bởi
  `getUptimeBar`).
- Thời điểm kiểm tra tình trạng được ghi nhận gần nhất làm mới cùng trạng thái node, độc lập với quá trình tổng hợp lịch sử chậm hơn. Một lượt đọc lịch sử không khả dụng sẽ giữ lại bằng chứng gần nhất và hiển thị cảnh báo.
- Kiểm tra kết nối SSH.
- Các thao tác trên từng node: rút tải (drain), xóa, chỉnh sửa.
- **Chẩn đoán** báo cáo sự tham gia cụm và các thao tác nhận được quảng bá bởi backend đó. Bằng chứng tham gia bị thiếu từ một daemon cũ hơn được hiển thị là không xác định.

Trong **Node → Cập nhật backend được quản lý**, quản trị viên chọn bản dựng và
thứ tự máy chủ. **Dàn dựng từ danh mục controller** phân phối một runtime đóng gói tương ứng
tới từng máy chủ. Quá trình chuẩn bị trả về một liên kết ngay lập tức và hiển thị tiến trình
thẩm định (qualification). Rà soát ứng viên, chủ sở hữu và mục tiêu khôi phục (rollback) của từng máy chủ trước khi chọn
**Áp dụng kế hoạch đã rà soát**. Người xem có thể mở lại biên nhận để xem những gì đã hoàn tất và
quá trình thực thi đã dừng lại ở đâu. Xem [bàn giao cụm máy chủ](./backend-handoff.md#upgrade-a-fleet-of-managed-backends)
để biết cách dàn dựng tạo tác (artifact staging), các lệnh CLI và khôi phục.

### Dự án {#projects}

`/projects` — danh sách dự án đã đăng ký. Thêm / quét / xóa
dự án. Bộ chuyển đổi trên thanh tiêu đề sẽ liệt kê các dự án này.

### Hệ thống {#system}

Mở `/system` để kiểm tra host đang chạy daemon. **Host** chọn daemon đang kết nối hoặc một node mesh đã đăng ký khi vai trò của bạn cho phép đọc từ xa. Node được chọn và tab chi tiết nằm trong URL. Mỗi lần đọc sẽ xác định host báo cáo, thời điểm thu thập và thời lượng. **Live** thăm dò năm giây một lần khi tab đang hiển thị. Tạm dừng nó để so sánh các con số hoặc dùng **Refresh system snapshot** để lấy một lần quan sát.

Trong Omnitron 0.4.15, **Inspect storage** mở các chỉ số phần cứng khi host được chọn báo cáo lỗi. Trên tab **Storage**, trạng thái phần cứng và dung lượng hệ thống tệp vẫn hiển thị độc lập với nhau. Bạn có thể xem có bao nhiêu thành viên mirror đang đồng bộ ngay cả khi hệ thống tệp còn nhiều dung lượng trống. Xem [Chẩn đoán mirror bị suy giảm](diagnostics.md#host-storage-health).

Controller yêu cầu node được chọn cung cấp snapshot của chính nó qua mesh đã xác thực. Cả hai đầu phải hỗ trợ thao tác đọc này. Nếu một node cũ hơn từ chối thông tin xác thực mesh, trang sẽ nêu tên node và quyền cần kiểm tra. Người dùng vai trò `viewer` có thể chọn một node. Thông tin xác thực của node chỉ có thể trả lời cho chính host của nó.

Tải CPU, bộ nhớ đã cấp phát (committed memory), mount đầy nhất và thông lượng mạng dùng chung một bản tóm tắt gọn. **Overview** bao gồm thời gian hoạt động của host và daemon, bộ nhớ tiến trình, bản build được báo cáo và tải theo từng lõi có thể mở rộng. **Storage** liệt kê tất cả các mount được báo cáo theo mức sử dụng cùng số byte còn trống. **Network** liệt kê các giao diện mạng ngoài được báo cáo với cả hai họ IP và tốc độ liên kết. Trên các peer đã cập nhật, tốc độ tổng hợp các giao diện ngoài đang hoạt động khi có mẫu dữ liệu. Các peer cũ hơn báo cáo theo phạm vi lấy mẫu mạng ban đầu của chúng.

Một snapshot không đầy đủ sẽ nêu tên từng collector bị thiếu và lý do. Một peer không khả dụng vẫn giữ lần quan sát cuối cùng của nó kèm cảnh báo. Chuyển đổi host sẽ xóa dữ liệu đọc trước đó. Snapshot cũ hơn 15 giây được đánh dấu là cũ (stale). Đồng hồ từ xa chạy nhanh hơn 15 giây được báo cáo riêng. CLI và các agent có thể lấy cùng snapshot đó bằng `omnitron --json system --node <id>`.

### Trình tạo Dashboard {#dashboard-builder}

Mở `/dashboard-builder`, chọn một dashboard, sau đó chọn **Edit layout**. **Add panel** cho phép bạn chọn số lượng ứng dụng và tổng tài nguyên, lịch sử CPU hoặc bộ nhớ được lưu giữ, lỗi và khởi động lại, runtime của controller, hoặc các cảnh báo đang kích hoạt. Đặt tiêu đề, độ rộng và tên ứng dụng chính xác (tùy chọn). Panel ứng dụng sẽ theo dự án và stack đang chọn. Các panel của controller xác định rõ ràng phạm vi của chúng.

Sử dụng các tùy chọn của panel để chỉnh sửa, di chuyển lên trước hoặc ra sau, hoặc xóa nó. Các thao tác này hoạt động được bằng bàn phím. Các thẻ tự động sắp xếp lại thành một cột trên màn hình hẹp. Hành động **Data** của biểu đồ sẽ mở chính xác các dữ liệu quan sát phía sau nó. Biểu đồ lịch sử sử dụng các mẫu được lưu giữ với dấu thời gian gốc của chúng. Các mẫu bị thiếu sẽ để lại khoảng trống. Nguồn không khả dụng hoặc thiếu quyền sẽ hiển thị trên panel bị ảnh hưởng. Yêu cầu cảnh báo thất bại không thể biến thành số đếm bằng không.

Khi **Live** đang tạm dừng, việc chọn nguồn dữ liệu hoặc cửa sổ lịch sử khác sẽ đọc dữ liệu đó một lần. **Refresh** yêu cầu một lần quan sát mới.

**Dashboard options → Settings** thay đổi tên, chu kỳ làm mới và cửa sổ lịch sử. **New dashboard** tạo một bảng trống. **Duplicate** tạo một bố cục độc lập. **Export layout** và **Import layout** truyền JSON có phiên bản giữa các trình duyệt. Thao tác nhập sẽ kiểm tra tính hợp lệ của bố cục và tạo một dashboard riêng. Các chỉnh sửa bố cục được lưu trong trình duyệt này. Nếu bộ nhớ trình duyệt từ chối ghi, hãy xuất bố cục phiên làm việc trước khi đóng. Tài liệu chứa các định nghĩa panel và bộ lọc. Các phép đo và quyền đến từ Console tiếp nhận.

### Cài đặt {#settings}

`/settings` — tài khoản hiện tại, đổi mật khẩu, tùy chọn
hệ thống.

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

Access token được lưu trong `sessionStorage` dưới khóa
`omnitron_token` (thông qua `SessionTokenStorage` của Prism). Khi đăng xuất,
khóa này sẽ bị xóa và gọi `OmnitronAuth.signOut({ sessionId })`. Các phương thức
`signIn`, `validateToken`, `validateSession`, `refreshSession` và `signOut` khai báo quyền truy cập transport ẩn danh. Session ID vẫn là thông tin xác thực dạng bearer; thao tác đăng xuất đã xác thực còn kiểm tra thêm quyền sở hữu.

## RBAC trong giao diện {#rbac-in-the-ui}

Webapp sử dụng ba vai trò người dùng của daemon (`viewer`, `operator`, `admin`) thông qua `OmnitronAccess.describe()`. Phản hồi được tạo từ các RPC decorator và quy tắc phân quyền đang hoạt động. Không có ma trận vai trò nào được duy trì độc lập trên trình duyệt.

| Bề mặt | Hành vi |
| --- | --- |
| Điều hướng và các trang được bảo vệ | Chỉ hiển thị khi phương thức đọc nền tảng được cấp quyền |
| Điều khiển thay đổi trạng thái và hộp thoại | Ẩn khi không có năng lực RPC tương ứng |
| Truy cập (Access) | Hiển thị các quyền phương thức của tài khoản hiện tại; các điều khiển tài khoản quản trị viên yêu cầu quyền riêng của chúng |
| Không gian làm việc SSH | Chỉ dành cho quản trị viên, có kiểm tra phiên đang hoạt động và quyền sở hữu trên mọi thao tác |
| Cài đặt (Settings) | Tùy chọn tài khoản/phiên hiện tại và đổi mật khẩu |

`useAccess()` và `Can` tiêu thụ các năng lực `service.method` định kiểu chặt; `AccessBoundary` sử dụng điểm vào xác thực chỉ bảo vệ (guard-only) của Prism. Việc xác minh bị thiếu hoặc thất bại sẽ không cấp bất kỳ quyền nào. Daemon thực thi độc lập mọi yêu cầu. Xem [Quyền truy cập Console](./access.md) để biết các giới hạn và điểm mở rộng.

## Luồng sự kiện thời gian thực {#real-time-event-flow}

Webapp sử dụng `OmnitronEvents` cho các cập nhật trực tiếp:

```mermaid
sequenceDiagram
  participant W as Webapp
  participant E as OmnitronEvents
  participant D as Daemon internals

  W->>E: subscribe({ channels: ['app.status', 'metric.tick', 'alert.fired'] })
  E-->>W: subscriberId
  loop while connected
    D->>E: pushEvent('app.status', { name: 'api', status: 'online' })
    E-->>W: push to socket
    W->>W: update the zustand realtime store
  end
  Note over W: last consumer unmounts or sign-out
  W->>E: unsubscribe(subscriberId)
```

Console sử dụng hai transport cho một Netron API. Các lời gọi định kiểu như `OmnitronLogs.queryLogs` và `OmnitronNodes.getKernelRollout` sử dụng HTTP transport dưới `/netron/`. Các sự kiện đẩy (push) sử dụng WebSocket transport tại `/ws`. Trình duyệt xác thực Netron peer của nó và đăng ký nhận sự kiện thông qua `OmnitronEvents`.

Webapp đăng ký thông qua một `DaemonWsClient` duy nhất
(`src/netron/ws-client.ts`) cung cấp dữ liệu cho realtime store dùng chung.
Thanh trạng thái giữ một đăng ký xuyên suốt Console đã xác thực,
bao gồm cả khi truy cập trực tiếp vào Access, Files hoặc Terminal. Các đăng ký theo trang dùng chung
một kết nối; việc rời khỏi trang không làm ngắt kết nối của thanh trạng thái.

**Live** có nghĩa là cả xác thực và đăng ký sự kiện đều đã thành công.
**Polling** có nghĩa là cơ chế đẩy không khả dụng và việc thăm dò có giới hạn cung cấp các bản cập nhật.
Khi giải phóng consumer cuối cùng, trạng thái kết nối được đặt lại ngay lập tức; một trang đã
kết nối trước đó không thể để lại chỉ báo Live cũ. Đăng xuất và các phiên bị thu hồi
sẽ đóng các đăng ký của chúng. Các quy tắc này áp dụng cho mọi vai trò được cấp quyền.

## Chế độ build / chạy {#build--run-modes}

### Chế độ dev {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

RPC client sử dụng `baseUrl` tương đối, vì vậy Vite dev server
proxy tới daemon cho nó (xem `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (daemon HTTP) và `/ws` → Netron WebSocket transport
của daemon trên `:9802`. Daemon phải đang chạy sẵn
(`omnitron up`).

Dev server được cố ý đặt tại cổng `9810`, nằm ngoài dải `9800`–`9803`.
Trước đây nó dùng cổng `9802` — cổng WebSocket của daemon — nên không
thể khởi động khi daemon mà nó cần giao tiếp đang chạy,
và proxy `/ws` của chính nó lại trỏ ngược về chính nó. Đăng nhập bằng cùng tài khoản bạn dùng cho
bản build production — migration `001_initial_schema` khởi tạo sẵn một
người dùng `admin` duy nhất với mật khẩu `admin` trong lần khởi động daemon đầu tiên, và
mật khẩu này phải được đổi qua Settings → Security trước khi mở truy cập ra bên ngoài. Khi khởi động, Console sẽ lùi về loopback trong lúc mật khẩu khởi tạo này vẫn còn được sử dụng. Một master sẽ từ chối đăng ký TCP/HTTP/WebSocket công khai cho đến khi kiểm tra thông tin xác thực xác nhận mật khẩu khởi tạo không còn được chấp nhận; nếu bước kiểm tra không khả dụng thì việc công bố cũng bị từ chối.

### Build production {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Bundle đã biên dịch nằm trong `webapp/dist/`. Nó **không** được phục vụ
trực tiếp bởi daemon — `omnitron webapp start` khởi chạy một
container `omnitron-nginx` mount thư mục `dist/`, phục vụ trên
`:9800`, và reverse-proxy `/netron/*` tới HTTP listener của daemon
(`:9801`) và `/ws` tới WebSocket transport của nó (`:9802`).

Một container nginx đang chạy có thể đọc trực tiếp thư mục này. Để xác thực
trong khi Console đang phục vụ lưu lượng, hãy sử dụng [build cô lập](#publishing-console-updates)
từ thư mục gốc của kho lưu trữ Omni. Thư mục đầu ra phải là thư mục mới.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Kích hoạt backend và frontend cùng lúc khi một thay đổi bổ sung các dịch vụ RPC.
`OmnitronAccess` và `OmnitronTerminal` được đăng ký trong quá trình khởi động master;
việc chỉ sao chép tài nguyên trình duyệt không thể kích hoạt chúng. Hãy lên kế hoạch khởi động lại daemon xung quanh
các workload đang được giám sát, xác minh các dịch vụ mới qua CLI, rồi chuyển đổi
tài nguyên được phục vụ. Giữ lại frontend trước đó để phục vụ rollback.

Trước khi khởi động lại, hãy ghi lại trạng thái của từng ứng dụng và trạng thái tiến trình con,
không chỉ tổng số đang trực tuyến. Kiểm tra xem các tệp thực thi native vẫn còn tồn tại,
đồ thị phụ thuộc đã cài đặt phân giải đúng instance Titan dự kiến, và
các kiểm tra runtime bất biến đều đạt. Các tiến trình chạy lâu có thể vẫn khỏe mạnh
ngay cả sau khi các phụ thuộc trên đĩa của chúng đã trở nên không tương thích với một lần khởi động mới.

Bảo toàn backend, frontend, cấu hình, snapshot cơ sở dữ liệu nhất quán,
các lockfile và các artifact phụ thuộc thực tế trước đó. Chỉ riêng một bản sửa đổi mã nguồn hoặc
bản kê hash không thể tái tạo lại một runtime liên kết phát triển chưa được lưu trữ.
Không thay thế hash toàn vẹn cũ của một thử nghiệm để chấp nhận các phụ thuộc mới;
hãy đăng ký một bản tiếp nối riêng biệt và giữ lại các kết quả trước đó.

Sau khi kích hoạt, xác minh các quyền hiệu lực bằng `omnitron access show`,
so sánh mọi tiến trình đang chạy trước đó với đường cơ sở, và kiểm tra tình trạng
sức khỏe ứng dụng bên cạnh trạng thái tiến trình. Kiểm thử các chế độ xem của `admin`, `operator` và `viewer`,
việc thu hồi phiên và một kết nối SSH được xác minh độc lập. Xác minh rằng
các thay đổi tin cậy và sự kiện vòng đời terminal xuất hiện trong Audit. Xóa các tài khoản
kiểm thử tạm thời và đóng các shell kiểm thử sau khi xác minh xong.

### Mở webapp {#open-the-webapp}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron webapp build` | Biên dịch bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Khởi chạy container `omnitron-nginx` phục vụ tệp tĩnh + gateway (`-f`/`--force` tạo lại container) |
| `omnitron webapp stop` | Dừng và xóa container nginx |
| `omnitron webapp status` | Báo cáo xem container console có đang chạy / khỏe mạnh hay không |
| `omnitron webapp open` | Mở webapp đang chạy trong trình duyệt hệ thống (tự khởi chạy trước nếu đang dừng) |

Tất cả các lệnh vòng đời của Console đều hỗ trợ `--json` với một kết quả có cấu trúc và
không kèm văn bản tiến trình. Một bước tiếp theo thất bại sau khi khởi động thành công được báo cáo là
`outcome: "applied"`, thay vì ngụ ý rằng Console đã bị dừng lại.
Sử dụng `omnitron --json webapp status` để kiểm tra trạng thái container quan sát được;
xem [Đầu ra CLI và kết quả vòng đời](./cli.md#webapp-console-ui).


## Bộ chuyển đổi dự án {#project-switcher}

Thanh tiêu đề hiển thị không gian làm việc được đặt tên theo URL hiện tại. Sử dụng menu không gian làm việc để truy cập lại một dự án. Mở một liên kết tới dự án khác sẽ đưa bạn tới chủ sở hữu của tài nguyên đó, ngay cả trong tab mới. Nút Quay lại của trình duyệt sẽ trở về địa chỉ trước đó cùng bộ lọc stack của nó.

## Dữ liệu trống và không khả dụng {#empty--error-states}

Một danh mục hoàn tất nhưng có không mục nào sẽ hiển thị trạng thái trống. Lỗi đọc ban đầu
sẽ hiển thị lỗi tương ứng và hành động thử lại. Khi một lần làm mới thất bại sau một
lần thành công trước đó, các trang giữ lại lần quan sát cuối cùng sẽ gắn nhãn là cũ (stale).
Việc bị từ chối quyền truy cập sẽ xóa các dữ liệu được bảo vệ trong chế độ xem bị ảnh hưởng. Một phản hồi đến muộn
từ chế độ xem trước đó không thể điền lại dữ liệu cho nó. Hãy kiểm tra không gian làm việc hiện tại
và quyền trước khi thử lại.

## Đặc tính hiệu năng {#performance-characteristics}

- **Code-splitting** — mỗi trang được bọc bằng `React.lazy`.
- **HMR** — Vite + SWC; tức thì trong môi trường dev.
- **Polling + push** — các trang thăm dò daemon theo chu kỳ và
  realtime store `zustand` dùng chung áp dụng các sự kiện được đẩy xuống; không
  có tầng cache TanStack/React Query.
- **WebSocket** cho các subscriber `OmnitronEvents` — một
  socket `DaemonWsClient` cho mỗi tab.

## Thêm trang mới {#adding-a-new-page}

1. Đặt trang trong thư mục `src/pages/` và đăng ký route tải lười (lazy route) của trang đó trong `src/routes/index.tsx`.
2. Khai báo phạm vi hệ thống hoặc dự án của trang, các quyền RPC bắt buộc và hỗ trợ lọc stack trong `src/routes/navigation.tsx`. Thanh bên, bảng lệnh (command palette) và route guard đều đọc cùng một định nghĩa này. Sử dụng trình tạo URL workspace dùng chung cho các liên kết tới tài nguyên.
3. Đọc dữ liệu thông qua dịch vụ Netron có kiểu dữ liệu rõ ràng trong `src/netron/client.ts`. Tái sử dụng danh mục tài nguyên dùng chung cho dữ liệu dự án và `usePolledResource` cho các chỉ số được làm mới độc lập.
4. Kiểm thử việc truy cập trực tiếp, thay đổi workspace và vai trò có quyền hạn tối thiểu có thể sử dụng trang.

## Các mẫu thiết kế cần tránh (Anti-patterns) {#anti-patterns}

- **Lưu trữ thông tin bí mật (secrets) trong `localStorage`.** Chỉ sử dụng
  token xác thực; đối với các thông tin bí mật thực sự, `OmnitronSecrets`
  của daemon mới là nơi phù hợp.
- **Thăm dò (polling) thay vì đăng ký nhận sự kiện (subscribing).** Khi
  `OmnitronEvents` đã phát ra thay đổi, hãy sử dụng nó — điều này giúp
  giảm đáng kể số lượt gọi RPC khứ hồi tới daemon.
- **Bỏ qua `AuthGuard`.** Mọi route được bảo vệ đều phải nằm bên trong
  lớp bọc `<AuthGuard>`; các bước kiểm tra xác thực rời rạc theo từng
  trang sẽ dễ bị lệch chuẩn theo thời gian.
- **Gọi trực tiếp daemon bằng `fetch`.** Hãy sử dụng các service proxy
  định kiểu từ `src/netron/client.ts` — chúng mang theo bearer token và
  cung cấp kiểu dữ liệu xuyên suốt từ các DTO của daemon.

## Quản trị SSH và vai trò {#ssh-and-role-administration}

[Không gian làm việc SSH](./terminal.md) cung cấp các tab terminal độc lập, chế độ chia đôi màn hình, tìm kiếm, xem lại nội dung dán và vòng đời CLI/backend dùng chung thông qua Xec. Trang này được tải lười (lazy-loaded) và giữ nguyên trạng thái mount xuyên suốt quá trình điều hướng sau lần sử dụng đầu tiên.

[Quyền truy cập](./access.md) hiển thị chính sách của daemon đang chạy cho mọi vai trò người dùng. Quản trị viên có thể tạo tài khoản, thay đổi vai trò và thu hồi phiên đăng nhập. Các thay đổi tài khoản và bản ghi kiểm toán (audit) tương ứng được commit cùng nhau; các truy vấn danh bạ tài khoản không bao giờ trả về mã băm mật khẩu hoặc bí mật xác thực hai yếu tố.

## Điều hướng gọn nhẹ và cuộn trang {#compact-navigation-and-scrolling}

Các trang Console sử dụng một chuỗi breadcrumb duy nhất để định vị và điều hướng. Một tiêu đề cấp một ẩn và tiêu đề tab trình duyệt giữ lại tên trang nhằm hỗ trợ khả năng tiếp cận (accessibility). Các mục breadcrumb cha sử dụng định tuyến phía client (client-side routing), do đó việc điều hướng giữa các phân khu sẽ bảo toàn các workspace đã mount cùng các phiên SSH của chúng. Các thao tác của trang vẫn nằm cạnh chuỗi breadcrumb; các tiêu đề nội dung vẫn định danh các thẻ (card) và tiểu mục.

Mục đang hoạt động trên thanh bên xác định phân khu sở hữu tài nguyên đang mở. Các breadcrumb cha liên kết tới những danh mục mà người vận hành có quyền đọc. Nút Quay lại (Back) của trình duyệt khôi phục trang nguồn cùng với workspace và bộ lọc ban đầu.

Khung ứng dụng (application shell) chiếm toàn bộ khung nhìn khả dụng. Phần đầu trang, điều hướng và thanh trạng thái nằm gọn trong cửa sổ, trong khi các trang thông thường cuộn trong vùng nội dung chính. Các khung SSH và canvas sơ đồ topology tự quản lý vùng cuộn nội bộ của riêng chúng. Thanh trạng thái ẩn dần các chi tiết phụ trên màn hình hẹp nhưng vẫn giữ lại trạng thái kết nối và sức khỏe ứng dụng. Các token chủ đề (theme token) của Prism cung cấp màu nền, văn bản, con trỏ và vùng chọn cho terminal.


### Phản hồi cho các thao tác {#feedback-for-operations}

Các tác vụ do người dùng kích hoạt phản hồi ngay lập tức tại điểm thực hiện
thao tác. Thành phần `OperationStatus` dùng chung của Console hiển thị tên
thao tác, ngữ cảnh liên quan và thời gian đã chờ; các nút tải (loading
button) của MUI ngăn chặn việc gửi lặp lại. Sau mười giây, trạng thái sẽ nêu
rõ rằng hệ thống vẫn đang chờ xác nhận. Đây là các chỉ báo đang chờ, không
phải ước tính tiến độ. Trình đọc màn hình nhận trạng thái thao tác mà không
phát thông báo bằng giọng nói mỗi giây; tùy chọn giảm chuyển động
(reduced-motion) được tôn trọng.

Việc kết nối/đóng SSH, mở và lưu tệp, điều khiển truyền tải tệp, thay đổi tài
khoản và vai trò, nhập stack, đọc/lập kế hoạch/thay đổi topology, lưu định
nghĩa tự động hóa, dọn dẹp bản phát hành và làm mới node thủ công đều sử dụng
cơ chế phản hồi này. Lỗi được giữ nguyên trong hộp thoại hoặc workspace nơi
thao tác được yêu cầu. Các thao tác ghi (mutation) không được tự động thử lại.
Tình trạng quá thời gian chờ yêu cầu (timeout) không được mô tả như bằng
chứng cho thấy thao tác từ xa đã thất bại hoặc bị hủy.

Trong quá trình làm mới nền, chế độ xem được cấp quyền hiện tại có thể giữ
lại kết quả đọc thành công gần nhất. Thao tác làm mới tường minh sẽ hiển thị
trạng thái chờ riêng. Các lượt truyền tải giữ nguyên tiến độ theo byte/tệp từ
daemon; một lượt tải lên đang chờ xuất bản (publication) không đồng nghĩa với
việc đã hoàn tất chỉ vì toàn bộ byte đã được truyền đi.

Quy ước thiết kế cho mọi thao tác mới đều giống nhau: ghi nhận ngay lập tức,
trạng thái chờ trung thực, kết quả đã xác nhận hoặc lỗi kèm hướng xử lý, và
chi tiết khi cần. Giữ phản hồi chính ngay bên cạnh điều khiển khởi phát;
tránh lặp lại banner và hộp thoại. Trạng thái hoàn tất chưa xác định là một
trạng thái riêng biệt, không bao giờ là thành công hay một tỷ lệ phần trăm bịa
đặt. Tiêu điểm bàn phím (keyboard focus) và thông báo trạng thái hỗ trợ tiếp
cận là một phần của thao tác, không phải một chế độ tương tác bổ sung.

CLI và các agent phải nhận được cùng các nhóm kết quả và mã chẩn đoán
(diagnostic ID) như Console. Trong HTTP RPC, các mã lỗi số ổn định phân biệt
rõ việc bị từ chối truy cập (403), mất danh tính xác thực (401), xung đột
(409) và cơ quan thẩm quyền không khả dụng (503). Cả biểu tượng xoay chờ
(spinner) lẫn chuỗi thông báo lỗi tiếng Anh đều không phải là giao ước tự
động hóa.

### Đọc sự kiện log ở chế độ mở rộng {#reading-an-expanded-log-event}

Một sự kiện được mở rộng sẽ nối tiếp hàng đã chọn trên cùng một bề mặt, với
dải màu mảnh biểu thị mức độ (level) và ngữ cảnh được căn thẳng hàng, ngăn
cách bởi các đường kẻ mảnh. Thông điệp nhiều dòng giữ nguyên ngắt dòng và các
token dài tự xuống dòng trong phạm vi khung nhìn. Trên cửa sổ hẹp, thông điệp
được chuyển xuống dưới thời gian, ứng dụng và mức độ, còn các trường siêu dữ
liệu (metadata) xếp chồng lên nhau.

Nhấn **Enter** hoặc **Space** trên hàng để mở rộng sự kiện. Nhấn **Escape** để
thu gọn sự kiện và trả tiêu điểm về nút đóng/mở. Các trường ứng dụng, thời
gian sự kiện và thời gian thu thập, luồng nguồn, trace và nhãn vẫn đọc được mà
không cần mở thẻ JSON. **Raw event** hiển thị toàn bộ bản ghi gốc, bao gồm
thứ tự thu thập và siêu dữ liệu tiếp nhận. **Copy JSON** sao chép bản ghi đó
và báo lỗi clipboard kèm phương án dự phòng dạng văn bản có thể bôi đen chọn.

### Bảng, bộ lọc và lớp phủ (overlays) {#tables-filters-and-overlays}

Các thành phần dùng chung `Table` và `AdminDataTable` của Prism chứa phần cuộn
ngang bên trong `TableViewport`. Đặt tiêu điểm vào một vùng bảng có tên để
cuộn bằng bàn phím; các hàng có `onRowClick` cũng chấp nhận phím Enter và
Space mà không chặn các liên kết hoặc nút lồng bên trong. Phần phân trang nằm
ngoài vùng các hàng cuộn và tự sắp xếp lại khi vùng chứa bị hẹp. `maxHeight`
giới hạn chiều cao của các hàng, không giới hạn phần phân trang. Console cấp
cho các bảng vận hành rộng một chiều rộng tối thiểu dễ đọc thay vì nén chặt
các cột vào vừa cửa sổ.

Kiểm toán (Audit) là lịch sử chỉ dành cho quản trị viên ghi lại các thao tác
trên control plane xuyên suốt các dự án; bộ chọn workspace không thu hẹp phạm
vi của mục này. Các bộ lọc tài nguyên, thao tác và chủ thể thực hiện (actor)
được tách bạch rõ ràng. Mỗi hàng hiển thị dấu thời gian gọn, thao tác, kết quả
và chủ thể thực hiện. Mở rộng hàng bằng cách nhấp chuột, nhấn Enter hoặc
Space để xem thời gian chính xác, tài nguyên, nguồn gốc và chi tiết có cấu
trúc thông qua cùng trình kết xuất trường như log ứng dụng. Nhấn Escape để
thu gọn phần chi tiết. Các định danh dài tự xuống dòng trong phạm vi hàng.

Các huy hiệu chủ thể (actor badge) giữ nguyên sự phân biệt giữa **Local client**
(`omnitron-local`, CLI hoặc MCP được tiếp nhận qua Unix socket riêng),
**System** (thao tác của chính daemon), **Service** (một chủ thể control-plane
khác) và **User** (một tài khoản Console). Danh tính đầy đủ được lưu trữ vẫn
sẵn có trong phần chi tiết; huy hiệu không tự bịa ra tên người dùng hoặc gộp
chung các chủ thể riêng biệt.

**Load older** cố định trang đang hiển thị và truy vấn tiếp theo ID của mục
cuối cùng. Máy chủ sắp xếp các bản ghi trùng dấu thời gian theo ID và so sánh
dấu thời gian bên trong PostgreSQL, nhờ đó độ chính xác dấu thời gian thấp hơn
của JavaScript không thể làm bỏ sót bản ghi. **Resume** hoặc **Refresh** đưa
về trang mới nhất. Con trỏ (cursor) đã bị xóa yêu cầu phải làm mới lại; lịch
sử không khả dụng không được thể hiện như một nhật ký trống bình thường. Chi
tiết có cấu trúc được giới hạn kích thước và thông tin xác thực được che giấu
(redact) ở cả lúc ghi lẫn lúc đọc, bao gồm cả các mảng lồng nhau từ những bản
ghi cũ hơn. Các trình giữ chỗ `[object]` trong dữ liệu lịch sử không thể khôi
phục thông tin vốn chưa từng được lưu trữ.

Trang Quyền truy cập (Access) sử dụng menu thao tác tài khoản gọn nhẹ, bảng
tra cứu vai trò có thể thu gọn và ô tìm kiếm quyền có thể xóa nhanh cùng trạng
thái không khớp rõ ràng. Các quyền tiếp tục được lấy từ daemon; việc sắp xếp
lại giao diện không làm thay đổi chính sách.

Biểu mẫu và menu kế thừa các cấu hình ghi đè MUI của Prism. Hộp thoại lấp đầy
các khung nhìn nhỏ bằng `100dvh`; nội dung bên trong cuộn được trong khi các
nút thao tác vẫn dễ dàng tiếp cận. Các nhãn menu dài tự xuống dòng, các cặp
trường biểu mẫu xếp chồng lên nhau trên cửa sổ nhỏ, và các thao tác tài khoản
phụ trả tiêu điểm bàn phím về phần tử kích hoạt khi đóng lại. Mở hộp thoại xác
nhận để xem xét một thao tác; chỉ riêng việc mở menu hoặc biểu mẫu không thực
thi thao tác đó.

Bộ chọn workspace sử dụng cùng menu MUI và khoảng cách của Prism như các thao
tác hàng, điều khiển Select và menu ngữ cảnh. Các nhóm menu có khoảng cách
đường phân cách đối xứng, và menu cuộn trong phạm vi khung nhìn như một vùng
điều hướng bàn phím duy nhất. Các phím mũi tên di chuyển giữa các mục; phím
Home/End nhảy tới đầu và cuối danh sách. **Add project** mở biểu mẫu đăng ký
hiện có và chỉ được hiển thị khi có quyền `OmnitronProject.addProject`; việc
mở biểu mẫu không tự động đăng ký bất kỳ thứ gì.

Chạy toàn bộ bài kiểm thử Console bằng lệnh `pnpm --dir apps/omnitron/webapp test`.
Lệnh này bao gồm cả các bài kiểm thử trong `test/webapp` và các bài kiểm thử
đặt cùng vị trí trong `webapp/src`, sử dụng cùng các alias như bộ kiểm thử của
gói, bao gồm cả các điểm kết nối node topology thực tế.

Console truyền `omnitronTheme` dùng chung từ Prism vào `PrismProvider`. Chủ đề này cung cấp các bề mặt sáng và tối, hình khối thành phần và các trạng thái tương tác.

## Không gian làm việc tự động hóa {#automation-workspace}

Quản trị viên sử dụng **Pipelines** để chỉnh sửa quan hệ phụ thuộc của tác vụ, chọn mục tiêu thực thi và xem xét định nghĩa chính xác trước khi bắt đầu một lượt chạy. Mở một lượt chạy đã ghi nhận để kiểm tra các bước và đầu ra của nó. [Thực thi và khôi phục pipeline](./automation.md)

**Flows** kết nối các nguồn, điểm quyết định và đầu ra. Quản trị viên có thể kiểm thử một sự kiện mẫu và kiểm tra tác động dự kiến trước khi kích hoạt đồ thị trong workspace đã chọn. [Xây dựng luồng sự kiện](./flows.md)

**Agent Studio** kết nối người vận hành với một nhóm thông qua các trình kết nối gói đăng ký cục bộ. Trong workspace hệ thống, một phiên hỏi đáp có thể đề xuất mẫu khởi tạo dự án. Trong workspace dự án, cuộc hội thoại thuộc về dự án đó và có thể được giới hạn trong một stack. Người vận hành xem xét đề xuất. Việc tạo tệp và triển khai sử dụng quyền hạn và quy trình phê duyệt của các dịch vụ tương ứng. [Trải nghiệm Agent Studio](./studio.md#try-agent-studio)

## Cấu hình theo dõi (Watch configuration) {#watch-configuration}

Việc bật lại chế độ theo dõi (watch) sử dụng cấu hình khởi động hoặc tải lại được chấp nhận gần nhất của daemon, bao gồm cả cấu hình được chọn từ một dự án đã đăng ký. Cơ chế này không tự dò lại một cấu hình không liên quan từ thư mục làm việc của bên gọi. Các trình theo dõi bản dựng (build watcher) cho ứng dụng đã đăng ký hiển thị trong cùng trạng thái theo dõi với các trình theo dõi tệp truyền thống.

Các thao tác đọc định nghĩa, dựng bản đầu tiên và dựng lại khi theo dõi phân
giải nhãn nguồn trình biên dịch và thông tin chẩn đoán theo vị trí tương đối
với điểm đầu vào nguồn. Chúng không phụ thuộc vào thư mục làm việc của tiến
trình bộ điều khiển. Mã nguồn gói trong workspace được biên dịch theo cùng
chính sách phân giải đó; các gói đã cài đặt giữ nguyên danh tính phụ thuộc lúc
chạy (runtime dependency identity) của chúng.


## Không gian làm việc tệp {#file-workspace}

[Tệp](./files.md) cung cấp hai vị trí node dạng tab độc lập, chỉnh sửa văn bản có kiểm tra phiên bản và sao chép bền vững giữa các node. Các tab và khung nhìn bảng của Prism dùng chung khung ứng dụng Console; CodeMirror chỉ được tải khi một tài liệu được mở. Các cửa sổ hẹp giữ cả hai bảng điều khiển phía sau một công tắc chuyển đổi A/B. Đường dẫn chia sẻ mặc định là `/`, bị giới hạn bởi quyền quản trị viên và tài khoản hệ điều hành của daemon; cấu hình node có thể giới hạn thư mục gốc, đặt ở chế độ chỉ đọc hoặc vô hiệu hóa quyền truy cập. Khi chọn một thư mục, giao diện hiển thị rõ các chế độ nén tệp lưu trữ (archive-file) và đóng gói-khôi phục (pack-and-restore), với các định dạng được dò trực tiếp trên các node đã chọn. Tiến trình truyền tải phân biệt rõ các giai đoạn chụp ảnh nhanh (snapshot), mã hóa, truyền byte qua mạng, khôi phục và xuất bản chưa hoàn tất; các lỗi dọn dẹp giữ lại một thao tác thử lại chuyên biệt.


## Giao ước API dùng chung {#shared-api-contracts}

Console và CLI dùng chung các giao ước truyền tải (wire contract) được xuất từ `@omnitron-dev/omnitron/dto/services`. Phạm vi sao lưu, truy vấn kiểm toán, sức khỏe node, tiến độ triển khai cuốn chiếu (rollout) và tiến độ dựng bản phát hành được khai báo ở tầng DTO chung; các phần triển khai của daemon sử dụng cùng các định nghĩa này. Các kiểu dịch vụ được xuất trước đây vẫn được giữ lại để đảm bảo tính tương thích. Quá trình kiểm tra kiểu của Console không tải các phần triển khai daemon, cơ sở dữ liệu hay dịch vụ, và một bài kiểm thử hồi quy đồ thị trình biên dịch (compiler-graph regression test) thực thi ranh giới này.

## Phát hành các bản cập nhật Console {#publishing-console-updates}

Từ bản checkout mã nguồn, `pnpm --filter @omnitron/console build` kiểm tra kiểu và
build vào một thư mục tạm trước khi phát hành. `omnitron webapp build` sử dụng cùng
đường dẫn đó. Lệnh này không bao giờ để Vite làm trống thư mục mà nginx đang phục vụ.

Các tài nguyên có hash được đưa vào trước khi HTML mới được thay thế nguyên tử, trong
khi thư mục được gắn kết vẫn giữ nguyên vị trí. Các URL hiện có không thể thay đổi nội
dung byte của chúng. Trình phát hành giữ lại ít nhất ba thế hệ và thời gian gia hạn
bảy ngày; quá trình dọn dẹp chỉ xóa các tệp được ghi nhận trong sổ cái phát hành của nó
có nội dung byte không thay đổi. Nó không bao giờ cắt bỏ các tệp không liên quan. Sổ cái
và khóa ghi độc quyền nằm cạnh `dist`, bên ngoài thư mục gốc web. Một trình phát hành
bị buộc dừng sẽ để lại khóa kèm PID để kiểm tra; hãy xác minh tiến trình đã dừng trước
khi xóa khóa đó.

Trình đóng băng runtime sẽ từ chối một gói chứa thư mục `webapp` nhưng không có
`webapp/dist/index.html`. Hãy bao gồm bản Console đã build sẵn hoàn chỉnh trước khi
đóng băng; một gói chủ đích chạy không giao diện (headless) sẽ lược bỏ hoàn toàn
`webapp`. Không bao giờ chỉnh sửa một runtime đã niêm phong để thêm tài nguyên bị thiếu:
hãy chuẩn bị một artifact hoàn chỉnh, xác minh nó, sau đó kích hoạt thông qua quy trình
[chuyển giao backend](./backend-handoff.md) và đối soát lại container Console bằng
`omnitron webapp start`.

Chỉ các phản hồi tài nguyên thành công mới được lưu cache: các URL có hash theo nội
dung là bất biến; các tài nguyên không có hash yêu cầu xác thực lại sau một giờ. Các
phản hồi lỗi, bao gồm cả các chunk bị thiếu (404), sử dụng `Cache-Control: no-store`.
Điều này ngăn việc một tệp tạm thời bị thiếu giữ trình duyệt ở tuyến đường lỗi sau khi
đã khôi phục. Các trình duyệt đã lưu cache những lỗi như vậy từ các phiên bản cũ hơn có
thể cần tải lại cứng (hard reload).

Một tab đang mở sẽ giữ nguyên bản build đã tải. Console so sánh ID bản build của nó với
phiên bản trong `/console-version.json` bằng
[trình theo dõi cập nhật Prism](../frontend/prism/components.md#update-notices).
Hai thông báo cung cấp nút **Reload** vì những lý do khác nhau.

- **Console update available.** Máy chủ đã báo cáo một ID bản build khác.
- **This page could not load.** Một tài nguyên không thể tải được. Hãy kiểm tra kết nối
  trước khi cho rằng có bản build mới.

Một tuyến đường bị lỗi vẫn giữ nguyên các trình soạn thảo và terminal đang mở ở trạng
thái được gắn kết. Hãy lưu bản nháp và kiểm tra mọi thao tác đang chờ xử lý trước khi
chọn **Reload**. Cơ chế bảo vệ thay đổi chưa lưu của trình soạn thảo tệp cũng áp dụng
cho thao tác tải lại chủ động. Console không tự động làm mới trang hay lặp lại lệnh.

Từ thư mục gốc mã nguồn Omni, sử dụng `pnpm exec xec build-console --out-dir`
với một đích mới để kiểm tra, đóng gói và đóng dấu cho một bản ứng viên. Để phát hành từ
một bản checkout đã được rà soát, hãy chạy lệnh sau. Lệnh này sẽ build lại và cập nhật
`webapp/dist` của bản checkout đó.

```bash
pnpm exec xec build-console
```

Hãy giữ lại bản checkout đã rà soát trước đó, tệp khóa và các tài nguyên để phục vụ khôi
phục. Một bản cập nhật chỉ dành cho Console sẽ không khởi động lại daemon, các ứng dụng
hoặc các worker thử nghiệm. Việc cập nhật mã backend vẫn là một
[thao tác bảo trì daemon](./daemon.md#updating-a-source-runtime) tách biệt.

Console cấu hình công cụ biểu đồ được Prism sử dụng với các trình kết xuất line/area và
bar, chú giải (legend), tương tác bàn phím, thanh công cụ, tính năng xuất dữ liệu và
chú thích. Các thành phần tiêu thụ Prism khác vẫn giữ công cụ mặc định của chúng. Hãy
thêm các import biểu đồ bổ sung vào `src/charts.ts` của Console khi đưa vào một loại
biểu đồ khác. Các chunk MUI/Emotion bảo toàn thứ tự khởi tạo của mã nguồn; hãy kiểm thử
ứng dụng đã build trên trình duyệt sau khi thay đổi quy tắc chia chunk, không chỉ dựa
vào mã thoát thành công của trình đóng gói.

Bộ kiểm thử hồi quy của trình phát hành bao gồm thay thế HTML bị gián đoạn, tài nguyên
của các tab đang mở, xung đột URL bất biến và thời gian lưu giữ có giới hạn. Chạy bộ
kiểm thử này bằng `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Phạm vi lịch sử trong chẩn đoán node {#historical-coverage-in-node-diagnostics}

Chỉ số sao chép tách biệt hàng đợi hiện tại đang khỏe mạnh khỏi phạm vi dữ liệu trước
khi có biên nhận bền vững. Mở rộng mục **History before receipts · coverage and gaps**
để xem từng phạm vi nguồn đã kiểm toán, số hàng đã kiểm tra/kỳ vọng, các bản ghi hiện
có và đã khôi phục, thời gian xác minh, độ chính xác được lưu giữ và lịch sử trước đó
không khả dụng. Phần này sử dụng cùng bằng chứng với `omnitron node check`; xem
[quy trình khôi phục](./cluster.md#history-before-delivery-receipts).

Khi một đợt khôi phục đã được rà soát lấp đầy một khoảng trống đã biết, phần hiển thị
chi tiết sẽ cho thấy giải thích, thời gian xác minh và nguồn bằng chứng riêng biệt. Kết
quả kiểm toán ban đầu vẫn còn nguyên; không có cảnh báo chưa được giải quyết nào bị xóa
bỏ chỉ nhờ chỉ số hàng đợi hiện tại thành công.


### Theo dõi log trực tiếp và lịch sử đầy đủ {#live-log-tail-and-complete-history}

Thẻ ứng dụng bắt đầu với tối đa 200 mục log. Khi có con trỏ, chế độ theo dõi trực tiếp
(live tail) thăm dò theo chu kỳ hai giây với cửa sổ giới hạn tối đa 50 sự kiện khớp cho
mỗi lần thăm dò và giữ lại tối đa 2.000 hàng trong trình duyệt. Một cửa sổ bị lấp đầy
được đánh dấu rõ ràng: một đợt tăng đột biến có thể vượt quá những gì live tail hiển thị.
Hãy sử dụng khoảng thời gian lịch sử và phân trang để xem đầy đủ bản ghi được lưu giữ
trong cơ sở dữ liệu, bao gồm các sự kiện đến muộn có dấu thời gian nguồn sớm hơn. Các chỉ
báo ghi nhận thu thập/journal và cơ sở dữ liệu mô tả việc lưu trữ bền vững độc lập với
phần hiển thị bị giới hạn này. Một chỉ báo tiếp nhận khỏe mạnh không đồng nghĩa với việc
mọi hàng đã lưu trữ đều đang xuất hiện trên màn hình.


### Các bản phát hành và triển khai hiện tại {#releases-and-current-deployments}

Chế độ xem **Deployment state** trên trang Releases và chi tiết stack kết hợp danh mục
dự án hiện có với lịch sử triển khai. Nó hiển thị số lượng ứng dụng đang chạy/đã cấu
hình thực tế của từng stack và khả năng kết nối tới các node. Lần triển khai được ghi
nhận gần nhất được gắn ngày tháng và liên kết riêng. Số lượng artifact được lưu trữ của
controller sử dụng bộ lọc dự án đang chọn. Việc build một artifact không khởi động một
stack.

**History: test** là một nhãn lịch sử trung tính. **Git: no remote branch** mô tả một
quan sát về quản lý mã nguồn tại thời điểm build, không phải một bản triển khai cục bộ.
Các tiến trình không chứng thực bản phát hành hiện tại của chúng sẽ hiển thị **Current
release not reported**. Các lần đọc thất bại và các node không thể truy cập vẫn ở trạng
thái không xác định. Các lượt làm mới danh mục tái sử dụng kho lưu trữ workspace dùng
chung; việc đổi dự án sẽ loại bỏ các phản hồi đến muộn từ workspace cũ.

Các biên nhận khởi chạy đã xác minh xuất hiện tách biệt khỏi lịch sử triển khai, kèm phạm
vi bao phủ theo từng node và lý do cụ thể cho các bằng chứng bị thiếu hoặc xung đột.
**Inspect installed files** bắt đầu một phép so sánh chỉ đọc chủ động với các bản lưu
trữ được giữ lại. Thao tác này hiển thị tiến trình và giữ kết quả có gắn dấu thời gian
tách biệt khỏi danh tính khởi chạy: các tệp đã cài đặt bị chỉnh sửa, các bản phát hành
nền tảng mơ hồ và các backend node không được hỗ trợ sẽ không trở thành một bản phát
hành đang chạy đã xác minh. Các điểm vào khớp nhau được gắn nhãn là kiểm tra một phần,
chứ không phải toàn vẹn cài đặt đầy đủ.

`omnitron release status <project>` sử dụng cùng mô hình đọc đó; thêm
`--inspect-installed` để thực hiện cùng phép so sánh đĩa theo yêu cầu. Xem
[Các bản phát hành và xác minh](./releases.md#understand-what-is-built-and-what-is-running)
để biết ranh giới bằng chứng, JSON và các mã thoát.

## Xem thêm {#see-also}

- [CLI](./cli.md) — cùng giao diện vận hành đó từ terminal
- [Tham chiếu dịch vụ](./services-reference.md) — mọi RPC mà webapp tiêu thụ
- [Kiến trúc](./architecture.md) — vị trí của webapp trong hệ thống
- [Prism](../frontend/prism/index.md) — cung cấp client RPC
  `@omnitron-dev/prism/netron` mà webapp sử dụng, cùng với các thành phần UI chọn lọc
  (phần lớn giao diện dùng MUI)
- [netron-browser](../frontend/netron/browser.md) — tầng truyền tải RPC trên trình duyệt
  làm nền tảng cho client netron của Prism
