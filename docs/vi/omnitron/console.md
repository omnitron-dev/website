---
sidebar_position: 11
id: "vi/omnitron/console"
slug: "/vi/docs/omnitron/console"
title: "Bảng điều khiển web"
description: "Tìm đúng ứng dụng, đọc cùng lúc trạng thái sẵn sàng và chỉ số đo lường, đồng thời đối chiếu chế độ xem trên Console với lệnh kiểm tra CLI chỉ đọc."
locale: "vi"
canonicalId: "omnitron/console"
canonicalSha256: "38d4c9b0e8505df7"
---

# Bảng điều khiển web {#web-console}

Console giúp bạn trả lời hai câu hỏi khác nhau. **Tiến trình có đang trực tuyến không?**
Hãy kiểm tra thực thể (instance) và thế hệ (generation) của nó. **Ứng dụng có thể phục vụ lưu lượng truy cập không?** Hãy xem các
kiểm tra mức độ sẵn sàng của ứng dụng và quan sát gần đây nhất của chúng.

Trên một bản cài đặt do bạn vận hành, hãy chạy `omnitron webapp status` trước tiên. Khi
Console đang chạy, hãy mở URL trong báo cáo đó và đăng nhập. Lệnh tắt
`omnitron webapp open` cũng có thể khởi động một Console tạm thời nếu nó đang dừng.
Hãy dùng lệnh status để thực hiện kiểm tra chỉ đọc.

Hướng dẫn này bám sát [Console 0.4.42](https://github.com/omnitron-dev/omni/tree/v0.4.42/apps/omnitron/webapp).
Nó sử dụng cùng các dịch vụ Netron RPC như CLI. Không gian làm việc được chọn
và quyền hạn của bạn sẽ quyết định dữ liệu cũng như thao tác nào khả dụng.

## Đọc một cảnh báo {#read-a-warning}

Các ảnh chụp màn hình sử dụng dữ liệu mẫu từ một bản dựng xem trước của Console.
Hãy đối chiếu stack, mức độ sẵn sàng và các chỉ số đo lường. Chọn một hình ảnh để mở ở kích thước đầy đủ.

<ConsoleGuide hydrate="visible" locale="vi" />

1. Trong **Sample → staging → Overview**, hãy đối chiếu **Process** và **Health**
   cho `search`. Cả bảy ứng dụng đều đang trực tuyến. Một ứng dụng đang báo cáo cảnh báo.
2. Mở **search → Overview**. Bốn trên năm kiểm tra đạt. Hàng đợi lập chỉ mục
   báo cáo có 42 tài liệu đang chờ, trong đó tài liệu cũ nhất được đưa vào hàng đợi cách đây 35 giây.
3. Mở **Metrics**. Đã có ba yêu cầu trả về mã 5xx kể từ khi tiến trình
   khởi động. Ô độ trễ bao phủ 60 giây và các biểu đồ hiển thị năm
   phút. Chỉ riêng từ tổng số đó, bạn không thể xác định thời điểm xảy ra lỗi.
4. Dùng **View logs** trên trang tổng quan ứng dụng để kiểm tra khoảng thời gian
   xung quanh cảnh báo. Hãy kiểm tra xem hàng đợi có đang
   giảm dần hay không trước khi cân nhắc khởi động lại. Chỉ riêng số lượng đếm không thể cho bạn biết
   liệu việc lập chỉ mục có bị đình trệ hay không.

Để có một góc nhìn thứ hai về cùng stack đó, hãy sử dụng
[trình tạo lệnh chỉ đọc](./cli.md#inspect-one-stack) với dự án
`sample` và stack `staging`. Nếu một trong hai tên khác với đích hiện tại của bạn,
hãy chuyển không gian làm việc trước.

### Tôi đang đọc lần khởi chạy nào? {#which-launch}

Trong thẻ ứng dụng cục bộ, hãy đọc **Runtime → Generation** cùng với
handle của trình điều khiển và ID tiến trình. Một ứng dụng có thể giữ nguyên tên qua các lần
khởi động lại. Hãy kiểm tra ba bảng điều khiển sau trước khi đưa ra kết luận.

| Bảng | Nội dung số liệu bao phủ | Việc cần làm tiếp theo |
| --- | --- | --- |
| **Overview** | Trạng thái tiến trình và mức độ sẵn sàng là tách biệt nhau. Báo cáo từ một thế hệ (generation) khác không thể xác minh lần khởi chạy này. | Đọc các cảnh báo và lỗi trước tiên. Nếu báo cáo đã hết hạn hoặc việc làm mới thất bại, hãy kiểm tra dấu thời gian trước khi tin cậy vào các kết quả trước đó. |
| **Logs** | Luồng theo dõi cuối tệp (tail) bám theo handle ứng dụng cục bộ. Nó có thể kéo dài qua nhiều lần khởi chạy. | Đối chiếu thời gian với lần khởi chạy. Dùng **Pause** để đọc trong một cửa sổ ổn định và **Refresh logs** để tải lại một lần. |
| **Metrics** | Dữ liệu tổng hợp dành cho handle cục bộ. Lịch sử CPU và bộ nhớ yêu cầu một quyền riêng. | Chọn **History**, sau đó chọn **Data** để xem giá trị mới nhất, trung bình và đỉnh. Dấu gạch ngang nghĩa là hiện chưa có mẫu. Số không nghĩa là giá trị đo được bằng không. |

**View logs** chuyển tiêu điểm sang tab Logs. Bạn có thể đánh dấu trang (bookmark) URL ứng dụng
kèm `?tab=logs` hoặc `?tab=metrics`. Chuỗi tìm kiếm không được đưa vào URL.
Việc chuyển đổi giữa các bảng sẽ dừng các lượt đọc nền của bảng trước đó.

## Phạm vi không gian làm việc và stack {#workspace-and-stack-scope}

**Omnitron** hiển thị trình điều khiển và các tiến trình cục bộ của nó. **Projects** mở sổ đăng ký (registry). Chọn một dự án để làm việc với các stack, ứng dụng và bản triển khai của dự án đó. Các trang như **Logs** và **Topology** đều khả dụng trong cả hai không gian làm việc và hiển thị danh mục tài nguyên tương ứng.

Ví dụ, giả sử hai dự án `reports` và `billing` đều chạy một ứng dụng tên là `api` trong stack `dev`. Từ trang **Overview** của hệ thống, hãy mở hàng `reports/dev/api`. Đường dẫn đích là `/projects/reports/apps/dev/api`. Phần đầu trang xác định dự án và mục **Applications** đang được kích hoạt ở thanh bên. Khi có quyền truy cập danh mục, đường dẫn điều hướng (breadcrumb) cấp cha sẽ mở danh sách ứng dụng. Một liên kết được chia sẻ, một tab mới và thao tác tải lại trang đều xác định đúng cùng một ứng dụng. Nút Quay lại (Back) của trình duyệt sẽ đưa bạn về không gian làm việc trước đó.

Chọn **All stacks** để xem toàn bộ danh mục của một dự án. Chọn một stack để thu hẹp danh sách, ví dụ `/projects/reports/apps?stack=dev`. Thông tin chi tiết của stack có địa chỉ riêng, chẳng hạn `/projects/reports/stacks/dev`. Một bản phát hành thuộc về dự án xây dựng nó và có thể có các quan sát từ nhiều stack khác nhau. Việc chọn một stack sẽ thu hẹp các quan sát đó và thiết lập đích triển khai ban đầu.

Huy hiệu không gian làm việc đếm số lượng stack của dự án. Phần chân trang tóm tắt phạm vi hiện tại. Trên màn hình hẹp, phần đầu trang chỉ hiển thị tên stack. Hãy mở bộ chọn để đọc đầy đủ tên dài.

## Bố trí thao tác nhất quán {#consistent-action-placement}

Các điều khiển nằm ngang trên thẻ và hàng đặt nút gỡ bỏ ở cạnh đầu, kèm khoảng cách
rộng hơn trước các lệnh thông thường. Phần chân thẻ giữ các lệnh thông thường đó
cạnh nhau ở cạnh cuối, và các nhóm sẽ xuống dòng trên màn hình hẹp. Các nút điều khiển chỉ có biểu tượng
đều định danh rõ thao tác và tài nguyên của chúng cho công nghệ hỗ trợ (assistive technology).

Menu mở rộng sử dụng thành phần dùng chung `RowActions`: các lệnh thông thường đứng trước,
các lệnh mang tính hủy bỏ đứng sau một đường phân tách. Điều hướng bàn phím tuân theo
thứ tự đó và phím Escape quay lại phần tử kích hoạt. Hộp thoại xác nhận đặt nút Cancel
trước nút xác nhận hủy bỏ tường minh. Việc sắp xếp lại thứ tự điều khiển không bao giờ loại bỏ
bước kiểm tra vai trò, giới hạn quyền sở hữu, trạng thái vô hiệu hóa hay bước xác nhận.

## Một mô hình bàn phím thống nhất {#one-keyboard-model}

Console sử dụng ba cấp độ tiêu điểm: **Console → vùng không gian làm việc → điều khiển**.
Vòng tiêu điểm hiển thị rõ đánh dấu điều khiển đang hoạt động; việc chọn tệp độc lập với
vị trí con trỏ. Bảng lệnh (command palette) sử dụng cùng danh sách điều hướng được phân quyền như thanh bên.
Các lệnh bàn phím gọi những thao tác sẵn có và giữ nguyên việc kiểm tra quyền,
hộp thoại xác nhận và trạng thái vô hiệu hóa.

| Phạm vi | Phím | Thao tác |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Tìm một trang hoặc lệnh khả dụng |
| Console | Ctrl/Cmd+/ | Mở hướng dẫn phím tắt |
| Vùng | F6 / Shift+F6 | Di chuyển tiến / lùi giữa điều hướng, công cụ, bảng và không gian làm việc |
| Chế độ xem hiện tại | `/`, R | Đưa tiêu điểm vào ô tìm kiếm khả dụng; làm mới chế độ xem hiện tại |
| Điều khiển | Tab / Shift+Tab | Di chuyển giữa các điều khiển; phím mũi tên điều khiển tab và menu |
| Bảng | Up/Down, Home/End, Page Up/Down | Duyệt các hàng; Enter để mở, Space để chọn, Escape quay lại vùng hiển thị |
| Danh sách tệp | Tab / Shift+Tab | Vào một khung ở danh sách tệp của nó; chuyển đổi A/B, kể cả trên màn hình hẹp |
| Tệp | Escape | Chuyển qua lại giữa danh sách tệp và các điều khiển của nó |
| Danh sách tệp | Shift+Up/Down, Space, Ctrl/Cmd+A | Mở rộng vùng chọn, bật/tắt chọn một tệp, chọn các mục đã tải |
| Tệp | Enter, Left/Right, Alt+Left/Right | Mở, thư mục cha/thư mục đang chọn, lịch sử thư mục |
| Tệp | Ctrl/Cmd+L | Chỉnh sửa đường dẫn hiện tại |
| Tệp | F2, F4, F5, Delete | Đổi tên, mở/chỉnh sửa, sao chép sang khung bên kia, chuyển vào thùng rác |
| Nhật ký (Logs) | Home | Nhảy tới các dòng log mới nhất đang hiển thị |
| Topology | 0, 1 | Căn vừa đồ thị, khôi phục tỷ lệ dễ đọc |

Khi đi vào khung tệp bằng phím Tab từ thanh bên, phím F6 hoặc tiêu điểm theo lập trình, tiêu điểm sẽ đặt vào
danh sách tệp của khung đó, giống như khi chọn một hàng bằng con trỏ chuột. Sau đó nhấn Tab để chuyển đổi A/B.
Nhấn Escape để chuyển vào thanh công cụ của khung, nơi có thể điều hướng bằng Tab thông thường; nhấn Escape
lần nữa để quay lại danh sách. Nhấp vào ô nhập liệu hoặc bộ chọn sẽ chủ ý giữ nguyên
hành vi gốc của trình duyệt. Phím F6 di chuyển giữa các vùng không gian làm việc, loại trừ các đường dẫn điều hướng lồng nhau.
Phím này cũng thoát khỏi vùng nhập SSH; trong hộp thoại trình soạn thảo, nó xoay vòng qua các tab, công cụ
và tài liệu của chính hộp thoại đó, không bao giờ nhảy ra các điều khiển nền. Các phím tắt khác và thao tác nhập văn bản vẫn thuộc về bề mặt đó;
Console không chặn các lệnh đang gõ, văn bản đang soạn (IME) hoặc các sự kiện phím đã được xử lý.
Hộp thoại sẽ tạm dừng các lệnh nền. Một không gian làm việc Files hoặc SSH được giữ lại ở trạng thái ẩn
không thể thực thi phím tắt cho một trang khác.

Bảng lệnh sử dụng Prism `CommandPalette`; hành vi bảng và tìm kiếm dùng chung
đến từ Prism `TableViewport` và `SearchInput`. Các phần mới của Console nên sử dụng
các thành phần cơ sở này cùng thuộc tính `data-keyboard-region` cho những vùng có ý nghĩa. Các nút
tìm kiếm/làm mới hiện có có thể gắn `data-console-command`; các không gian làm việc chuyên biệt
đăng ký thao tác theo ngữ cảnh bằng `useConsoleActions`, chỉ kích hoạt khi đang hiển thị.
Tránh cài đặt thêm trình lắng nghe keydown toàn cục khác. Giữ hàm gọi lại (callback) của mỗi lệnh
dùng chung với điều khiển con trỏ tương ứng và kiểm tra lại quyền ở ranh giới RPC.

## Bằng chứng phụ thuộc trong topology {#dependency-evidence-in-topology}

Topology kết hợp trạng thái tiến trình/container đo được với các mối quan hệ được cấu hình.
`OmnitronProject.getTopology` sử dụng cùng các định nghĩa ứng dụng, trình phân giải hạ tầng,
thứ tự ưu tiên môi trường và tham chiếu stack vault như trình tạo khởi chạy.
Chẩn đoán chỉ đọc sử dụng siêu dữ liệu bootstrap đã thu thập và các tệp cấu hình;
chúng không bao giờ nhập trực tiếp mã bootstrap của ứng dụng hay biên dịch mã nguồn ứng dụng. Siêu dữ liệu
được bảo toàn xuyên suốt quá trình chuyển giao giữa các backend. Khi không có khai báo nào được thu thập,
các phụ thuộc tệp/môi trường vẫn được hiển thị và mức độ bao phủ được đánh dấu là chưa đầy đủ.
Nó trích xuất cơ sở dữ liệu, Redis, S3 và các điểm cuối dịch vụ đã khai báo cộng với `dependsOn`.
Không cần cấu hình đồ thị riêng biệt. Các dịch vụ dùng chung nhận liên kết từ
từng bên tiêu thụ; các điểm cuối bên ngoài là các nút riêng biệt với trạng thái **configured / unknown**
cho đến khi có bằng chứng thời gian chạy độc lập.
Một điểm cuối loopback cục bộ có thể khớp với một container dùng chung trong dự án khác trên
cùng daemon khi dịch vụ và cổng công bố của nó xác định chính xác một bên cung cấp.
Các địa chỉ loopback từ xa giữ nguyên trên nút vật lý của chúng; các trường hợp khớp mơ hồ vẫn là
các điểm cuối đã cấu hình. Chế độ xem hệ thống giới hạn các cảnh báo bao phủ theo từng ứng dụng cho
các ứng dụng mà nó hiển thị, trong khi chế độ xem dự án giữ nguyên mức độ bao phủ theo stack của mình.

Chọn một nút và mở **Connections** để kiểm tra các bên cung cấp, bên tiêu thụ và các
khóa cấu hình thiết lập từng mối quan hệ. Mũi tên hướng từ bên tiêu thụ đến
bên cung cấp; các liên kết sở hữu hiển thị nhãn **Provisioned for**. Các liên kết phụ thuộc nét đứt mô tả
cấu hình, không phải lưu lượng đo được. Thông tin người dùng (userinfo), đường dẫn URL, tham số truy vấn, mã băm (hash)
và thông tin xác thực không bao giờ đi vào phản hồi topology này. Định nghĩa bị thiếu hoặc
việc hỗ trợ backend không khả dụng sẽ tạo ra thông báo dữ liệu chưa đầy đủ thay vì một
đồ thị trống có vẻ hoàn chỉnh.

Không gian làm việc hệ thống kết hợp các ứng dụng và container của daemon này với các
quan sát stack từ xa trên nhiều dự án; không gian làm việc dự án sẽ thu hẹp danh mục đó. Đây không phải là theo dõi gói tin (packet trace): các kết nối tùy ý
chỉ được tạo bên trong mã ứng dụng sẽ không được suy luận, và cấu hình hiện tại
có thể khác với một tiến trình chưa được khởi động lại. Một container màu xanh
xác nhận tình trạng sức khỏe mà nó báo cáo, chứ không xác nhận kết nối của mọi bên tiêu thụ tới nó.

CLI trả về cùng bằng chứng đó:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Các làn bên tiêu thụ/bên cung cấp chừa không gian cho các liên kết và tự động sắp xếp lại thành một cột trên màn hình
hẹp. Việc chọn một nút sẽ làm nổi bật các kết nối của nút đó; trình kiểm tra (inspector) cũng cung cấp
dạng biểu diễn văn bản. Mặt phẳng điều khiển (control plane) xuất hiện một lần dưới dạng không gian làm việc hệ thống,
chứ không phải một dự án ứng dụng trống. Danh tính gói giúp phân biệt nó với một ứng dụng
của người dùng vô tình được đặt tên là `omnitron`.

## Nền tảng công nghệ {#tech-stack}

| Tầng | Lựa chọn |
| ----- | ------ |
| Framework | React 19 |
| Công cụ dựng | Vite 8 với `@vitejs/plugin-react-swc` |
| Định tuyến | `react-router-dom` 7 |
| Thành phần giao diện | `@mui/material` (Emotion), cùng một số thành phần chọn lọc từ `@omnitron-dev/prism` |
| RPC client | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) qua HTTP + WebSocket |
| Biểu đồ | Prism `Chart` / `useChart` (ApexCharts tải lười) |
| Đồ thị | `@xyflow/react` (topology, đồ thị phụ thuộc) |
| Trạng thái | Các store `zustand` trong `src/stores/` |
| Tách mã | `React.lazy()` theo từng trang; xterm được tải cùng SSH; các thành phần Prism sử dụng subpath tường minh |

## Cấu trúc hệ thống tệp {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — tài nguyên tĩnh được đóng gói nguyên trạng
- `src/`
  - `main.tsx` — điểm khởi chạy
  - `app.tsx` — thành phần gốc <App/>
  - `routes/` — định nghĩa bộ định tuyến
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — các phần của Console được tải lười
  - `components/` — các khối giao diện dùng chung
  - `hooks/` — các React hook tùy chỉnh
  - `netron/` — Netron client và các liên kết dịch vụ daemon định kiểu
  - `auth/` — phiên làm việc, quyền hiệu lực và quyền truy cập trang
  - `stores/` — các store trạng thái zustand
  - `assets/` — biểu tượng
  - `utils/`
  - `stubs/` — các stub fs/path cho các builtin của Node được Prism kéo vào
:::

## Bản đồ định tuyến {#route-map}

Thanh bên và bảng lệnh sử dụng cùng một hệ thống đích đến, quyền hạn và năm nhóm
tác vụ (**Workspace**, **Delivery**, **Observability**, **Infrastructure** và
**Administration**). Phần đầu trang cung cấp nút kích hoạt có nhãn **Commands**
(`Ctrl/Cmd+K`) cùng menu **Account** hiển thị tên người dùng và vai trò của bạn,
các tùy chọn giao diện rõ ràng (**Light**, **Dark**, **Use system theme**),
**Keyboard shortcuts** và **Sign out**. Daemon kiểm tra từng thao tác đọc hoặc
hành động khi Console gọi tới. Sau khi đăng nhập, hãy mở tài nguyên theo workspace
và tên công khai của tài nguyên đó. Các địa chỉ không hợp lệ hoặc không được cấp
quyền sẽ hiển thị thông báo không khả dụng kèm liên kết trực tiếp đến trang đích
khả dụng đầu tiên mà không phát lại các truy vấn bị từ chối; các dấu trang đã lưu
cũng kiểm tra quyền và các stack hiện có trước khi điều hướng.

| Phạm vi | Các mục | URL ví dụ |
| --- | --- | --- |
| Hệ thống | Projects, Nodes, Backups, SSH workspace, Files, Traces, Alerts, Access, Audit, System, Settings và Owner recovery | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Dự án | Applications và Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Cả hai | Overview, Agent Studio, Flows, Releases, Deployments, Pipelines, Logs, Metrics, Topology, Containers và Dashboard Builder | `/` và `/projects/reports`, `/flows` và `/projects/reports/flows`, `/metrics` và `/projects/reports/metrics?stack=dev` |

Ứng dụng dự án cục bộ sẽ mở trong mục **Applications** của dự án đó. Bản triển
khai từ xa sẽ mở stack đã báo cáo nó. Tiến trình độc lập thuộc về controller và
có thể được kiểm tra từ **Overview** của hệ thống. Quyền kiểm tra tiến trình và
quyền khởi động hoặc dừng tiến trình của một tài khoản được kiểm tra tách biệt.

## Chi tiết từng trang {#page-by-page}

### Tổng quan {#dashboard}

Chọn một dự án và stack để xem các ứng dụng của stack đó, bao gồm cả những ứng
dụng được quan sát trên node từ xa. Trong workspace hệ thống, danh mục bao gồm
các tiến trình của daemon này. Phần tóm tắt đếm số ứng dụng đang trực tuyến, số
stack đang chạy, đồng thời tính tổng CPU và bộ nhớ thường trú (resident memory)
được báo cáo cho phần đã chọn.

Hãy đọc **Process** và **Health** cùng nhau. Một ứng dụng có thể đang trực tuyến
trong khi đầu dò sức khỏe của nó đang thất bại. **Health unknown** nghĩa là
controller chưa có dữ liệu quan sát. Các lỗi đã xác nhận và ứng dụng bị suy giảm
hiệu năng sẽ xuất hiện trước. Sử dụng trường tìm kiếm ứng dụng (**Filter applications**,
phím Escape xóa nội dung mà vẫn giữ tiêu điểm) kết hợp với **Needs attention** để
thu hẹp bảng. Các ứng dụng đã dừng sẽ ẩn các giá trị giữ chỗ bằng 0 của CPU, bộ
nhớ, thời gian hoạt động và số lần khởi động lại; **Resource distribution** chỉ
bao gồm các ứng dụng đang trực tuyến. Nếu URL chọn một stack không còn tồn tại
trong dự án, trang Overview sẽ hiển thị cảnh báo kèm nút **View all stacks**.
**Metrics** cũng được liên kết trực tiếp từ workspace hệ thống. Với quyền truy
cập phù hợp, tên cục bộ sẽ mở ứng dụng đó và tên từ xa sẽ mở stack đã báo cáo
ứng dụng đó.

Mở rộng **Resource distribution** để so sánh sáu mức đọc CPU hoặc bộ nhớ lớn nhất
trong phần đã chọn. Từ Console 0.4.13, tiêu đề và mũi tên thu gọn dùng chung một
nút bật/tắt. Người dùng bàn phím có thể di chuyển tiêu điểm vào đó bằng phím Tab và
bật/tắt bằng phím Enter hoặc Space. Thang đo được căn theo mức đọc lớn nhất. CPU
có thể vượt quá 100% khi nhiều lõi đang được sử dụng. Khi làm mới thất bại, giao
diện sẽ chỉ rõ nguồn lỗi và giữ lại các số liệu khả dụng gần nhất. Trước lần đọc
danh mục thành công đầu tiên, Console hiển thị lỗi và cung cấp nút **Retry**. Việc
thăm dò định kỳ sẽ tạm dừng khi tab bị ẩn.

### Danh sách & chi tiết ứng dụng {#apps-list--detail}

Mở **Applications** trong một dự án. Mỗi hàng xác định một bản triển khai cùng
stack, trạng thái tiến trình, tình trạng sức khỏe quan sát được, số instance, PID,
thời gian hoạt động, CPU và bộ nhớ của bản triển khai đó. Tìm kiếm theo tên ứng
dụng hoặc stack, hoặc lọc theo trạng thái tiến trình. Xóa các bộ lọc này sẽ khôi
phục toàn bộ danh mục trong stack đã chọn.

Đối với ứng dụng cục bộ, **Overview** hiển thị các chỉ số đo tiến trình, các nhóm
tiến trình (process pool) đã khai báo và kiểm tra sức khỏe. **Logs** hiển thị các
mục nhật ký và bộ lọc mức độ, mở trực tiếp cho runtime đã chọn và giữ nguyên các
bộ lọc danh sách trước đó khi bạn quay lại. **Metrics** tải lịch sử khi được mở.
Người vận hành có quyền tương ứng có thể khởi động ứng dụng đã dừng, khởi động lại
hoặc dừng ứng dụng đang chạy, hoặc làm mới dữ liệu quan sát. Mỗi hàng xác thực định
danh ứng dụng đầy đủ (qualified application handle) của nó và giữ một khóa đồng bộ
đang xử lý theo từng handle để các lượt nhấp liên tiếp vào cùng một tiến trình
không thể nhân đôi lệnh trong khi các hàng khác vẫn phản hồi bình thường; lỗi được
giới hạn trong phạm vi dự án, stack và handle đó. Nếu một lệnh hết thời gian chờ
hoặc mất xác nhận RPC, Console khuyến nghị kiểm tra tiến trình trước khi thử lại
và làm mới danh mục thay vì khẳng định chắc chắn là thất bại. Các thao tác vòng
đời từ xa thuộc về stack đích.

### Các stack {#stacks}

**Stacks** hiển thị các thẻ cho phạm vi hiện tại, bao gồm trạng thái runtime, số
ứng dụng đang trực tuyến và đã cấu hình, cùng số lượng node.

Mở một stack để kiểm tra runtime của nó. Phần tóm tắt hiển thị mức độ sẵn sàng,
phạm vi bao phủ (bao gồm `X/Y nodes observed` khi danh mục ứng dụng chưa đầy đủ),
tình trạng sao chép (gắn cờ `Check replication on N node(s)` khi một node báo cáo
mức độ nghiêm trọng hoặc lỗi gần nhất ngay cả khi hàng đợi hiện tại vẫn bình
thường) và mọi sự cố quan sát được hoặc vấn đề bảo toàn (`Not ready`). **Runtime**
liệt kê các ứng dụng và hạ tầng cùng nút bật/tắt **Process details** giúp thu gọn
các cột PID, thời gian hoạt động và single-instance cho đến khi được yêu cầu mở.
**Releases & history** tải lười bằng chứng khởi chạy và kết quả đã ghi nhận khi
được mở, đồng thời chỉ thăm dò trạng thái bản phát hành khi đang hoạt động.
**Configuration** hiển thị phần khai báo và chính sách hạ tầng. Với người vận hành
được phép thay đổi, tab này có tên là **Configuration & actions**. Các thao tác
khởi động, triển khai và dừng đều đi qua quy trình rà soát và phân quyền thông thường.

Một stack có lệnh dừng đã ký được xác nhận sẽ cung cấp tùy chọn **Resume installed apps**
cho người vận hành. Trang chi tiết hiển thị biên nhận của từng mục tiêu, các ứng
dụng đã xác nhận và lý do thất bại. Sau khi khôi phục một phần hoặc gặp biên nhận
cũ, **Review new stop…** sẽ mở danh mục để rà soát lại từ đầu. Xem
[Khôi phục các ứng dụng đã cài đặt](./projects.md#resume-installed-applications).

**Diagnose**, trên thẻ stack hoặc trang chi tiết của stack, sẽ mở báo cáo mức độ
sẵn sàng theo yêu cầu. Thao tác này tách biệt với Start: nó không bao giờ cấp phát
dịch vụ, khởi động ứng dụng, thực thi lệnh kiểm tra sức khỏe container hay áp dụng
migration. Chỉ báo tiến trình xuất hiện ngay lập tức; kết quả đi kèm thời điểm
quan sát, từng lý do cụ thể và các hành động tiếp theo. **Needs attention** ẩn
các mục kiểm tra đã được xác minh. Nếu làm mới thất bại, giao diện giữ lại báo
cáo trước đó và đánh dấu là cũ (stale).

Báo cáo phân biệt các trạng thái **Verified**, **Planned change**, **Blocked** và
**Not verified**. Một container PostgreSQL chưa tồn tại có thể được xem là tạo
mới theo kế hoạch; tên thuộc sở hữu của stack khác hoặc cổng đang bị chiếm dụng
là yếu tố chặn. Image bị thiếu cần được pull về; named volume bị thiếu sẽ khởi tạo
rỗng. Bind mount bị thiếu sẽ chặn quá trình khởi động thay vì bị coi là thư mục
cấu hình rỗng có thể dùng được.

Chẩn đoán chỉ đọc sử dụng các khai báo bootstrap đã lưu và cấu hình ứng dụng tĩnh
hiện tại. Các khai báo bị thiếu hoặc đã thay đổi vẫn ở trạng thái chưa được xác
minh. Quản trị viên có thể dùng **Refresh declarations…**, thao tác này chủ động
nhập mã dự án đáng tin cậy trong các tiến trình cô lập, rồi chạy lại chẩn đoán.
Đây là quyền độc lập với quyền xem báo cáo.

Phiên bản triển khai đầu tiên kiểm tra các điều kiện tiên quyết của Docker cục bộ.
Với các stack từ xa, nó xác thực cấu hình và vị trí đặt nhưng chủ đích để các
điều kiện tiên quyết trên máy chủ đích ở trạng thái chưa xác minh; nó không bao
giờ dùng Docker của máy trạm hiện tại làm bằng chứng cho một node từ xa. Hãy dùng
chẩn đoán Nodes và lệnh `omnitron infra inspect project/stack` để có bằng chứng bổ
sung về RPC và dịch vụ trên host. Thông tin đăng nhập cơ sở dữ liệu, schema,
migration và việc ứng dụng khởi động thành công vẫn nằm ngoài phạm vi kiểm tra này.

Các tỷ lệ của stack và ứng dụng lần lượt biểu thị **đang chạy / đã cấu hình** và
**bản triển khai trực tuyến / đã cấu hình**. Một dự án có một stack từ xa đang chạy
và một stack cục bộ đã dừng sẽ hiển thị `1/2 stacks`, và sáu ứng dụng được khai
báo trong cả hai stack sẽ hiển thị `6/12 apps`. Nếu chỉ chọn stack cục bộ, kết
quả là `0/1` và `0/6`. Phần chân trang và bảng điều khiển đọc stack và ứng dụng
từ cùng một phản hồi danh mục; các phản hồi đến muộn không thể ghi đè bộ đếm của
workspace khác. Các lần quan sát thất bại giữ nguyên số đếm kèm dấu hiệu dữ liệu cũ.
Menu workspace hiển thị tổng số stack đã cấu hình cho các dự án không hoạt động
thay vì trình bày trạng thái chưa quan sát như đang hoạt động trực tiếp.

Thẻ phát hành của stack cục bộ gắn nhãn lựa chọn bền vững của nó là **Release for next start**.
Mở **Deploy release…** để kiểm tra một bản phát hành. **Prepare release** xác minh
các tệp của bản phát hành trước khung giờ bảo trì. Nếu các khai báo của bản ứng
viên bị thiếu hoặc đã cũ, quản trị viên có thể chọn **Update declarations…** cho
bản phát hành và stack đó. Hộp thoại sẽ kiểm tra lại điều kiện tiếp nhận sau khi
thu thập. **Inspect stack** mở mục tiêu khi các tiến trình hiện tại của nó buộc
phải dừng.
Sau khi lệnh dừng được xác nhận, **Deploy** sẽ khởi chạy mã nguồn đã chọn.
**Use working tree…** xuất hiện trên các stack cục bộ đã dừng cho phép khởi chạy
từ mã nguồn. Tùy chọn này khởi động stack từ thư mục đã đăng ký của nó và thay đổi
lựa chọn cho các lần khởi động lại sau.

Trong **Review stop…**, bật **Keep infrastructure** để chỉ dừng các ứng dụng. Nút
xác nhận trở thành **Stop applications**, và danh mục gắn nhãn các tài nguyên được
giữ lại là **Containers kept**. Khi tắt tùy chọn này, **Stop stack** sẽ xóa các
**Containers to remove** được liệt kê sau khi ứng dụng thoát. Việc chuyển đổi chế
độ sẽ hủy bản rà soát trước đó và lấy một digest mới; nút xác nhận vẫn bị vô hiệu
hóa trong khi bản rà soát thay thế đang tải, chưa hoàn tất hoặc không được
controller hỗ trợ. Người dùng có quyền xem (viewer) có thể kiểm tra cùng danh mục
đó nhưng không thể thực hiện bất kỳ thao tác dừng nào. Các container được giữ lại
vẫn hiển thị trong chẩn đoán runtime ngay cả khi trạng thái ứng dụng là **Stopped**.
Cả hai chế độ đều không xóa bản phát hành đã chọn, và đều tắt tính năng tự động
khôi phục ứng dụng cho đến khi có lệnh khởi động tường minh.

ID đã chọn chỉ là ý định khởi chạy. Tình trạng sức khỏe ứng dụng hiện tại và mọi
bằng chứng phát hành từ owner mới phản ánh quá trình thực thi thực tế. Chỉ riêng
bản ghi chuyển giao hoặc ID đã chọn không thể khẳng định rằng mọi tiến trình đang
chạy đều đã nạp bản phát hành đó. Xem
[Ghim stack cục bộ](./releases.md#pin-a-local-stack) để biết giới hạn của CLI và
khôi phục dữ liệu.

### Nhật ký {#logs}

Trình xem toàn cục bao gồm nhật ký ứng dụng cục bộ và nhật ký được sao chép. Chọn chính xác một handle ứng dụng và tùy chọn một nút (node) từ xa đã đăng ký. Mặc định vẫn là nhật ký của daemon; chọn **All Apps** sẽ gỡ bỏ bộ lọc ứng dụng đó.

**Nodes → Diagnostics → Running on this node → Logs** sẽ chuyển cả thông tin ứng dụng và nút trong registry sang `/logs?app=…&node=…`. Tính năng này hoạt động đối với cả những ứng dụng có dự án production chưa được đăng ký trên máy cục bộ. Phần chẩn đoán tương tự cũng hiển thị đánh giá tình trạng (health verdict) và từng bước kiểm tra riêng lẻ của mỗi ứng dụng, tách biệt với trạng thái tiến trình của nó: một tiến trình đang trực tuyến vẫn có thể có hàng đợi thư không ổn định.

Công cụ chẩn đoán báo cáo tầng truyền tải RPC, xác thực, độ mới của heartbeat và thời gian thử lại tách biệt với tồn đọng sao chép (replication backlog) và các xác nhận (acknowledgements). Lỗi đọc dữ liệu vẫn giữ nguyên nguyên nhân thay vì hiển thị như một hàng đợi trống hoặc một nút chưa được kiểm tra. Các thao tác sửa chữa lịch sử hiển thị riêng số lượng đã xác minh và đã khôi phục; nhật ký đối soát không đọc được vẫn được giữ ở mức cảnh báo. Cách diễn giải tương tự cũng khả dụng qua lệnh `omnitron node check <id>`; xem [chẩn đoán vận hành](./diagnostics.md#rpc-connection-and-replication).

Công cụ chẩn đoán tách biệt kênh sao chép khỏi bộ chuyển tiếp dữ liệu đo từ xa (telemetry relay) tùy chọn. Mọi nút đã cập nhật đều công bố trạng thái quan sát relay của mình: một controller có thể báo cáo bộ tổng hợp cơ sở dữ liệu cục bộ; một worker báo cáo rõ ràng là **not applicable** và trỏ tới cơ chế sao chép bền vững. Một endpoint bị thiếu trên backend cũ hơn vẫn giữ trạng thái **unavailable**, tương tự như các lỗi xác thực và kết nối. CLI và Console diễn giải cùng một giao ước; việc thiếu dữ liệu không bao giờ bị suy diễn thành chỉ số khỏe mạnh hoặc không mất mát.

Chế độ trực tiếp (Live) thăm dò `OmnitronLogs.streamLogs`; khoảng thời gian và các trang cũ hơn sử dụng `queryLogs`. Cả hai đều áp dụng cùng các bộ lọc nút, ứng dụng, mức độ và nhãn. Phân trang lịch sử cố định cả hai mốc `from` và `to` và đọc lại dòng ranh giới trên mỗi trang; nếu lịch sử dịch chuyển bên dưới con trỏ, Console sẽ nhắc bạn làm mới thay vì bỏ qua hoặc lặp lại bản ghi. Việc xóa bộ lọc vẫn giữ nguyên các tham số URL của dự án và stack đã chọn. Ô tìm kiếm ứng dụng, nút và thông điệp vẫn hiển thị. **Filters** mở rộng phần nhãn, mức độ, khoảng thời gian và lệnh CLI có thể sao chép; bộ đếm của nó hiển thị số nhóm bộ lọc nâng cao đang hoạt động ngay cả khi đang thu gọn. Thu gọn bảng này không đặt lại truy vấn. Trên màn hình hẹp, thông điệp nằm trên một dòng riêng và mở rộng bằng phím Enter, Space hoặc con trỏ, bao gồm cả các mục không có siêu dữ liệu có cấu trúc. Màu chữ và màu mức độ nghiêm trọng tuân theo giao diện sáng hoặc tối đang dùng.
Tìm kiếm khớp chính xác văn bản thông điệp nguyên văn trong các bản ghi đã lưu. Bộ lọc mức độ khớp chính xác từng mức đã chọn trong cả chế độ xem trực tiếp và lịch sử. Chọn `unknown` để tìm các thông điệp mà nguồn gửi không cung cấp mức độ nghiêm trọng nhận diện được. Đối với lựa chọn tương tự trên nút từ xa, hãy dùng `omnitron logs <app> --node <node> --level unknown`. Bộ lọc CLI theo thứ bậc như `--level warn` cũng bao gồm các mức độ nghiêm trọng cao hơn. Mở rộng một dòng để kiểm tra nút nguồn, siêu dữ liệu có cấu trúc và—khi có `traceId`—nhảy thẳng tới vết phân tán đó trong **Traces** mà không làm mất các bộ lọc nhật ký của bạn.

Nút sao chép cung cấp lệnh `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` cho phạm vi ứng dụng/nút đã chọn. Các bộ lọc tìm kiếm, mức độ và thời gian không nằm trong lệnh cơ bản đó; tùy chọn `--grep` của CLI là một biểu thức chính quy. Sử dụng **Clear filters** để xóa các bộ lọc nhật ký đang bật mà không làm mất không gian làm việc đã chọn.

Quản trị viên có vai trò bao gồm `OmnitronTelemetry.previewReset` và `OmnitronTelemetry.resetHistory` cũng sẽ thấy nút **Reset history** trên trang **Logs**. Hộp thoại xác nhận sử dụng `ReviewDialog` của Prism với cụm từ xác nhận phải tự nhập (`RESET LOGS` hoặc `RESET BOTH`) và cung cấp nút **Check audit record** nếu phản hồi xác nhận bị mất, khớp với [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Chỉ số {#metrics}

**Metrics** sử dụng biểu đồ Prism cho CPU và bộ nhớ thường trú, với các khung thời gian 5 phút, 15 phút và 1 giờ. Các khoảng gộp (bucket) lần lượt là giá trị trung bình 10 giây, 30 giây và 1 phút. Nhãn thời gian sử dụng múi giờ cục bộ của trình duyệt; giá trị byte sử dụng đơn vị nhị phân (KiB, MiB, GiB). CPU không bị giới hạn trần ở mức 100%.

Trong không gian làm việc hệ thống, các thẻ tóm tắt các tiến trình của controller. Trong một dự án, chúng đếm các ứng dụng trong các stack đã chọn, sử dụng cùng danh mục kiểm kê với **Applications**. Lịch sử giữ nguyên danh tính chỉ số, ứng dụng và nút báo cáo. Các bí danh stack từ xa được phân giải từ các bản triển khai stack và registry nút; một tên ứng dụng trùng khớp trên máy khác sẽ không bị gộp vào. Tổng mức ứng dụng là mặc định; các dòng tiến trình con là tùy chọn bật thêm và không được cộng dồn vào tổng của tiến trình cha.

- Chọn một chip chuỗi dữ liệu bằng con trỏ hoặc bàn phím để ẩn/hiện nó, và so sánh trực tiếp các nguồn CPU và bộ nhớ được gắn nhãn (bao gồm các chỉ số rút gọn hỗ trợ tiếp cận trên màn hình di động).
- **Data** mở một bảng có thể cuộn bằng bàn phím gồm giá trị mới nhất, trung bình, đỉnh, số lượng mẫu và thời gian lấy mẫu gần nhất. Giá trị trung bình và đỉnh mô tả các bucket trả về, không phải các cực trị ở cấp độ sự kiện thô.
- Các bucket bị thiếu sẽ ngắt đoạn đường biểu đồ. Một khung thời gian trống và một truy vấn thất bại có trạng thái khác nhau; các lần làm mới thất bại vẫn giữ lại đồ thị trước đó kèm theo cảnh báo hiển thị rõ ràng.
- **Live** điều khiển chu kỳ thăm dò 10 giây. Nút làm mới thủ công vẫn luôn khả dụng. Việc thay đổi phạm vi hoặc khung thời gian sẽ tải lựa chọn đó một lần ngay cả khi Live đang tạm dừng.
- Việc tiếp nhận nhật ký có phạm vi toàn daemon một cách rõ ràng. Bảng **Log store** tùy chọn hiển thị số lượng tích lũy cho tất cả các dự án, độc lập với khung thời gian đã chọn. Tác vụ quét kho lưu trữ chỉ chạy khi bảng được mở rộng, tự động tối đa mỗi phút một lần.
- Quản trị viên có quyền `OmnitronTelemetry.previewReset` và `OmnitronTelemetry.resetHistory` có thể mở **Reset history** từ **Metrics** để xem trước và cắt bớt lịch sử chỉ số của controller (`RESET METRICS` hoặc `RESET BOTH` trong `ReviewDialog`), với nút **Check audit record** khả dụng nếu không rõ kết quả phản hồi.

Sử dụng [Dashboard Builder](#dashboard-builder) trong bất kỳ không gian làm việc nào để tạo các bảng điều khiển. Các biểu đồ CPU và bộ nhớ của nó sử dụng cùng các quan sát đã lưu giữ như trang **Metrics** của dự án.

### Cấu trúc liên kết {#topology}

Thao tác **Workspace** mở [trình chỉnh sửa mục tiêu](./topology.md): các bản nháp có phiên bản, xác thực vị trí đặt, bằng chứng kết nối và phê duyệt sau rà soát. Các mục tiêu đã được chấp nhận tách biệt với cấu hình triển khai và khởi động lại; trình chỉnh sửa không thực thi các quá trình di chuyển runtime.

`/topology` là sơ đồ triển khai được dựng từ `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` và `OmnitronInfra.listContainers`. Sơ đồ hiển thị các máy, ứng dụng, dịch vụ đã cấp phát và cổng kết nối (gateway) của stack đã chọn. Các cạnh biểu diễn quyền sở hữu hoặc phụ thuộc dịch vụ đã khai báo, không phải lưu lượng mạng quan sát được. Dữ liệu đọc chưa đầy đủ được gắn nhãn rõ ràng.

Đồ thị mở ở tỷ lệ dễ đọc (100% khi một thẻ vừa khung nhìn), thay vì thu nhỏ toàn bộ các bản triển khai vào trong cửa sổ. Các thẻ Prism gọn nhẹ hiển thị tên, trạng thái và các chỉ số chính; danh sách tiến trình, mã định danh image và cấu hình đầy đủ nằm trong khung kiểm tra (inspector). Đồ thị phụ thuộc sử dụng các làn bên tiêu thụ/bên cung cấp với rãnh định tuyến rõ ràng; trên màn hình hẹp, chúng chuyển thành một cột. Các đồ thị không có bằng chứng phụ thuộc sử dụng lưới gọn. Khung kiểm tra Connections giải thích bằng chứng cho từng liên kết.

Thanh công cụ cung cấp tìm kiếm nút, chế độ xem đồ thị và danh sách, thu phóng, khóa vị trí, toàn màn hình và làm mới. **Fit graph** hiển thị mọi nút. Nhấp vào tỷ lệ phần trăm để quay lại mức thu phóng dễ đọc. Kéo vùng vẽ để di chuyển góc nhìn, chụm ngón tay để thu phóng, hoặc giữ phím Ctrl/Command khi cuộn để thu phóng. Khi vùng vẽ đang được focus, các phím mũi tên dùng để di chuyển, `+` và `-` để thu phóng, `0` để khớp toàn bộ đồ thị và `1` để khôi phục chế độ xem dễ đọc. Bản đồ thu nhỏ (minimap) có phần lề bao quanh khung nhìn và xuất hiện khi vùng vẽ có đủ không gian, kể cả khi khung kiểm tra đang mở.

Kéo một thẻ để đặt lại vị trí của nó. Thẻ đang được focus có thể di chuyển bằng các phím mũi tên. Giữ phím Shift để di chuyển xa hơn. **Lock node positions** giúp ngăn thao tác di chuyển ngoài ý muốn. Các vị trí đặt được lưu giữ qua các chu kỳ thăm dò và tải lại trang trên trình duyệt này cho dự án và stack đã chọn. **Arrange nodes** xóa các vị trí đó và khôi phục bố cục thích ứng. Việc tìm kiếm hoặc chọn một nút sẽ đưa nút đó vào tầm nhìn ở tỷ lệ dễ đọc. Di chuyển một thẻ chỉ thay đổi vị trí của nó trên bản đồ.

Các liên kết đã khai báo sử dụng các cổng riêng biệt và uốn vòng quanh các thẻ nằm chắn giữa. Các phụ thuộc dùng chung sử dụng các đường dẫn tách biệt. Kết nối giữa các thẻ trong cùng một cột tận dụng khoảng trống bên cạnh chúng. Vùng vẽ rộng đặt các nhóm triển khai cạnh nhau. Màn hình hẹp hiển thị thành một cột. Chọn một nút để làm nổi bật các liên kết trực tiếp của nó hoặc chọn **Focus links** để cô lập chúng. Mở **Connections** để xem bằng chứng đã ghi nhận. Nếu một thẻ che khuất tuyến kết nối, mối quan hệ của nó vẫn hiển thị đầy đủ trong danh sách này.

Chọn một nút sẽ mở khung kiểm tra bên cạnh đồ thị trên cửa sổ rộng và dạng bảng nổi (modal sheet) trên cửa sổ hẹp. Các tab Prism cung cấp phần tổng quan, kết nối, cấu hình, chỉ số và nhật ký hiện có. Lịch sử CPU/bộ nhớ cho ứng dụng cục bộ lấy từ dịch vụ chỉ số, không phải từ các mẫu dữ liệu tạo tạm khi ngăn kéo mở ra. Các chỉ số được cập nhật theo chu kỳ thăm dò; thay đổi phạm vi sẽ xóa lựa chọn cũ. Dung lượng máy chủ không xác định sẽ không được vẽ thành đồng hồ đo (gauge). Các điều khiển vòng đời cục bộ tuân theo quyền hạn trên Console; các ứng dụng từ xa vẫn được quản lý thông qua stack sở hữu chúng.

### Container {#containers}

`/containers` trong không gian làm việc Omnitron hiển thị danh mục Docker của
controller này, bao gồm cả các container thuộc control-plane và các container chưa được gán. Trong một dự án,
**All stacks** hiển thị các container cục bộ thuộc quyền sở hữu của dự án đó và liên kết đến các
stack từ xa của nó. Việc chọn một stack cục bộ sẽ thu hẹp bảng theo các nhãn
quyền sở hữu đã đăng ký của stack đó. **Local total** đếm số hàng trong phạm vi đó.

Khi chọn một stack từ xa hoặc stack cụm, trang sẽ hiển thị hạ tầng chỉ đọc được nhóm theo
node, với các quan sát giống như trang chi tiết stack. Mỗi hàng khả dụng
hiển thị dịch vụ và container, cùng các cổng, vòng đời, tình trạng sức khỏe và
thiết lập được báo cáo của nó. Một node có thể báo cáo danh mục trống. Một danh mục không khả dụng sẽ hiển thị
phạm vi bao phủ và mọi lý do được báo cáo. Mở rộng **Configured services** để kiểm tra
các khai báo có trạng thái runtime chưa được quan sát.

Truy cập trực tiếp sẽ tải các vị trí stack còn thiếu thông qua kho lưu trữ dự án dùng chung.
Các vị trí chưa xác định hiển thị trạng thái đang tải; các lần đọc thất bại giải thích lỗi và cung cấp
tùy chọn Thử lại (Retry). Trang không bao giờ coi siêu dữ liệu stack không khả dụng là bằng chứng rằng không có stack từ xa nào
tồn tại. Thanh trạng thái phụ trách việc làm mới liên tục, và các tác vụ đọc đồng thời dùng chung
một yêu cầu.

Danh mục hiển thị trạng thái quan sát được, image, tình trạng sức khỏe, các cổng đã publish và phạm vi.
**Not reported** không khẳng định tình trạng sức khỏe. Bạn có thể kiểm tra nhật ký từ một hàng. Các thao tác khởi động, dừng,
gỡ bỏ và tải nhật ký gắn từng thay đổi với chính xác
Docker ID (`expectedContainerId`) của container đã xem xét, hiển thị tiến trình trên container bị ảnh hưởng và
ngăn các hành động trùng lặp đồng thời để một cú nhấp cũ không thể tác động lên một container
đã được tạo lại. Sau một yêu cầu vòng đời, Console sẽ làm mới
danh mục quan sát được trước khi cho phép thực hiện hành động khác. Hết thời gian chờ hoặc RPC bị ngắt kết nối
có nghĩa là không có xác nhận phản hồi: thao tác có thể đã hoàn tất trước đó.
Console hiển thị sự không chắc chắn đó và không bao giờ tự động phát lại thay đổi. Nếu
việc làm mới cũng thất bại, bảng giữ lại danh mục gần nhất kèm một lỗi đọc
riêng; hãy kiểm tra trạng thái hiện tại trước khi thử lại. Các lỗi khác giữ nguyên
lý do được báo cáo. Các hành động vòng đời vẫn tuân theo vai trò và quyền sở hữu. Chỉ báo **Read only**
giải thích các hạn chế của cụm hoặc nền tảng; hãy trỏ vào chỉ báo đó để xem lý do.

### Triển khai {#deployments}

Mở **Deployments** trong không gian làm việc hệ thống để xem các lượt truyền tải và các lần khởi chạy được ghi nhận trên các dự án. Chọn một dự án hoặc stack để thu hẹp bảng. Một stack được ghi nhận với chủ sở hữu đã biết sẽ liên kết tới stack của dự án đó. Mở **Stacks** để kiểm tra trạng thái hiện tại của nó, **Releases** để chọn một bản dựng, hoặc **Audit** để xem toàn bộ lịch sử sự kiện.

Bảng mặc định hiển thị lần khởi chạy được ghi nhận mới nhất cho mỗi stack, bao gồm
nguồn, tác nhân và bản phát hành khi có ghi nhận. Điều này không chứng minh những gì đang chạy hiện tại.
Bảng ứng dụng kế thừa (legacy app) riêng biệt lưu giữ các bản ghi cũ hơn, trong đó các nhãn phiên bản được yêu cầu
và trạng thái thành công không xác lập một lượt triển khai artifact. Đường dẫn thay đổi cũ của nó
đã bị vô hiệu hóa trong cả RPC lẫn Console; hãy sử dụng quy trình phát hành/stack
để triển khai hoặc quay về một bản phát hành trước đó.

Các quan sát truyền tải đi theo dự án và stack đã chọn, bao gồm cả các cấu hình
được nhập. Mỗi hàng hiển thị node, ứng dụng, pha cuối cùng và thông điệp chẩn đoán.
**Transfer details** cung cấp ID thao tác, thời gian quan sát và ID bản phát hành
nếu có. Một quan sát cũ hoặc bị gián đoạn cho thấy trạng thái hoàn tất là chưa rõ.
Các controller phiên bản trước có thể trả về các quan sát chưa gán nguồn, vốn có một danh sách
mở rộng riêng. Trang chỉ yêu cầu các chế độ xem được cấp phép cho người dùng hiện tại.
CLI cung cấp các quan sát tương tự thông qua `omnitron stack progress`.

### Cảnh báo {#alerts}

Mở **Alerts** trên thanh điều hướng toàn cục để xem cảnh báo trên tất cả các không gian làm việc.
Khi thanh trạng thái hiển thị số lượng cảnh báo đang kích hoạt, hãy chọn vào đó để đi thẳng tới **Active
Alerts** tại `/alerts#firing`. Thao tác này cũng hoạt động từ không gian làm việc dự án. Liên kết trên
thanh trạng thái yêu cầu quyền đọc tóm tắt cảnh báo, các cảnh báo đang kích hoạt
và các quy tắc.

Thông báo trên máy tính và âm thanh sử dụng quyền đọc cảnh báo đang kích hoạt. Lần đọc thành công đầu tiên
ghi lại những cảnh báo đã đang kích hoạt sẵn. Các cảnh báo tiếp theo có mức độ nghiêm trọng bằng hoặc cao hơn
mức đã chọn trong **Settings** có thể gửi thông báo cho bạn từ bất kỳ trang nào, kể cả một
tab chạy nền. Thu hồi quyền truy cập hoặc đăng xuất sẽ hủy bỏ các lượt đọc đang chờ. Một phiên
mới được cấp quyền sẽ bắt đầu với danh sách cảnh báo đang kích hoạt riêng của nó.

Danh sách đang kích hoạt hiển thị tối đa 100 cảnh báo đang phát gần nhất, kèm mức độ
nghiêm trọng, thông điệp và thời điểm kích hoạt. Một cảnh báo đã được xác nhận vẫn nằm trong danh sách
cho đến khi được xử lý dứt điểm. Nếu các cảnh báo tự hết trước khi bạn mở liên kết, mục này
sẽ hiển thị rằng không có cảnh báo nào đang kích hoạt. Việc xác nhận cảnh báo và chỉnh sửa
quy tắc của nó đều yêu cầu quyền tương ứng; thao tác cập nhật và xóa quy tắc truyền
`expectedRevision` lạc quan để các chỉnh sửa đồng thời thất bại rõ ràng thay vì
âm thầm ghi đè lên nhau.

Ngăn kéo **Notifications** hợp nhất (được xây dựng bằng `NotificationCenter` của Prism)
kết hợp thông báo cảnh báo và thông báo luồng trong cùng một nguồn cấp và đồng bộ hóa biên nhận đã đọc
riêng theo từng tài khoản giữa các tab thông qua `OmnitronAlerts.markNotificationsRead`,
`OmnitronFlows.markNotificationsRead` và sự kiện đẩy `daemon.inbox_changed`.
Các hộp thoại rà soát sử dụng `ReviewDialog` của Prism để tiêu đề và các hành động xác nhận
luôn hiển thị trong tầm nhìn khi cuộn qua các danh mục dài.

### Pipeline {#pipelines}

Mở **Pipelines** để chỉnh sửa các định nghĩa và **Runs** để kiểm tra các bước của một lượt chạy đã ghi nhận. Không gian làm việc được chọn lọc các định nghĩa theo mục tiêu hiện tại của chúng và lọc các lượt chạy theo mục tiêu đã lưu tại thời điểm tiếp nhận; bạn có thể tìm kiếm trực tiếp các lượt chạy và kiểm tra tên tự động hóa gốc của từng lượt chạy cùng với phạm vi mục tiêu của nó. Một định nghĩa có mục tiêu ở nhiều stack sẽ xuất hiện trong mỗi không gian làm việc tương ứng. Một biên nhận kế thừa chỉ có dự án sẽ xuất hiện dưới **All stacks** của dự án đó. Từ một lượt chạy bị gián đoạn, hãy dùng **Inspect remote receipts** để kiểm tra mục tiêu hoặc **Continue remaining steps** để tiếp tục phần việc đã xem xét.

### Trace {#traces}

`/traces` là trình xem trace phân tán ở phạm vi hệ thống được hỗ trợ bởi
`OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` và
`OmnitronTraces.getServiceMap`. Điều hướng từ `traceId` của một mục nhật ký sẽ mở
và tải trực tiếp các trace khớp trong một truy vấn mà vẫn giữ nguyên ngữ cảnh điều hướng.
Cả hai RPC danh sách và bản đồ dịch vụ đều chạy song song qua `Promise.allSettled`
theo chu kỳ thăm dò 15 giây (kèm làm mới thủ công bằng nút trên thanh công cụ hoặc phím `R`), nên
lỗi ở một điểm cuối sẽ hiển thị cảnh báo mà không làm trắng chế độ xem còn lại.

Lọc danh sách trace gần đây (tối đa 50 trace khớp, phân trang qua
`AdminDataTable`) theo **Service**, **Operation** và **Min duration (ms)**, hoặc
đặt lại tất cả bộ lọc chỉ với một lần nhấp. Mở rộng một hàng trace sẽ mở hệ thống phân cấp **SpanWaterfall**
hiển thị dịch vụ, thao tác, thanh dòng thời gian tương đối,
thời lượng và thẻ trạng thái `ok` / `error` của từng span. Bên cạnh danh sách, **Service Map**
lập bảng số lượt gọi từ nguồn đến đích, độ trễ trung bình và tỷ lệ phần trăm lỗi
(được làm nổi bật khi tỷ lệ lỗi vượt quá 5%).

### Node {#nodes}

`/nodes` — danh mục node trong cụm máy chủ. Với mỗi node:
- Trạng thái, tên máy chủ (hostname), dấu thời gian nhìn thấy gần nhất.
- Thanh thời gian hoạt động (90 ngày gồm các đoạn xanh/vàng/đỏ — được hỗ trợ bởi
  `getUptimeBar`).
- Thời gian kiểm tra sức khỏe được ghi nhận gần nhất làm mới cùng trạng thái node, độc lập với quá trình tổng hợp lịch sử chậm hơn. Một lần đọc lịch sử không khả dụng sẽ giữ lại bằng chứng gần nhất và hiển thị cảnh báo.
- Kiểm tra kết nối SSH.
- Các hành động theo từng node: rút tải (drain), gỡ bỏ, chỉnh sửa.
- Chỉnh sửa máy chủ, cổng SSH, người dùng hoặc phương thức xác thực của node sẽ xóa mọi bản nháp thông tin xác thực SSH đã nhập và chặn **Save** cho đến khi một khóa trong danh sách hoặc mật khẩu được chọn rõ ràng cho đích mới; các khóa được phát hiện sẽ không bao giờ được tự động chọn. Đổi tên một node vẫn giữ nguyên thông tin xác thực đã lưu của nó. Thay thế một khóa được mã hóa yêu cầu nhập cụm mật khẩu mới hoặc chọn rõ ràng tùy chọn xóa cụm mật khẩu đã lưu. Mất quyền truy cập phát hiện khóa chỉ xóa các trường khóa và cụm mật khẩu.
- **Diagnose** báo cáo mức độ tham gia cụm, các ứng dụng node không khỏe mạnh (cho hết hạn các lượt kiểm tra mức độ sẵn sàng cũ thay vì hiển thị các lần đạt cũ như trạng thái hiện tại) và các thao tác nhận được quảng bá bởi backend đó; các bộ lọc node không khỏe mạnh vẫn giữ tiêu điểm trong khi điều tra chẩn đoán theo phạm vi. Bằng chứng tham gia bị thiếu từ một daemon cũ hơn được hiển thị là chưa rõ.

Trong **Nodes → Managed backend updates**, quản trị viên chọn bản dựng và
thứ tự máy chủ. **Stage from controller catalog** phân phối một runtime niêm phong phù hợp
tới từng máy chủ. Quá trình chuẩn bị trả về một liên kết ngay lập tức và hiển thị tiến trình
kiểm định. Hãy xem xét ứng viên, chủ sở hữu và mục tiêu khôi phục của từng máy chủ trước khi chọn
**Apply reviewed plan**. Người xem có thể mở lại biên nhận để xem những gì đã hoàn thành và
nơi quá trình thực thi dừng lại. Xem [bàn giao cụm máy chủ](./backend-handoff.md#upgrade-a-fleet-of-managed-backends)
để biết cách chuẩn bị artifact, các lệnh CLI và khôi phục.

### Sao lưu {#backups}

Mở **Infrastructure → Backups** (`/backups`, phạm vi hệ thống) để kiểm tra mức độ bao phủ sao lưu,
bản ghi lưu trữ và biên nhận thao tác mà không thực hiện thay đổi nào. Trang
yêu cầu ít nhất một trong các quyền `OmnitronBackups.getBackupStatus`,
`OmnitronBackups.listBackups` hoặc `OmnitronBackups.listOperations`. Mỗi tab tải
độc lập khi mở với nút **Refresh** thủ công và ẩn các hàng trước đó
nếu lần đọc thất bại:

- **Coverage** (`getBackupStatus`): cảnh báo tạm dừng tiếp nhận hoặc thao tác chưa được xác nhận,
  các lịch biểu đã cấu hình (lần chạy tiếp theo, kết quả lần đạt gần nhất, số lần thất bại, số lượng bị bỏ qua
  và bị loại trừ), các ngoại lệ theo lịch và mức độ bao phủ theo từng stack.
- **Archives** (`listBackups`): bảng có thể tìm kiếm theo nguồn gốc, cơ sở dữ liệu, bucket hoặc
  ID bản lưu trữ kèm ngày giờ UTC và kích thước, ghi chú rõ các nguồn gốc kế thừa chưa được ghi nhận
  và phạm vi phần thân đối tượng.
- **Operations** (`listOperations`): các biên nhận sao lưu/khôi phục đang chờ và đã rà soát,
  bao gồm ID thao tác và các trạng thái `Reviewed · outcome still unknown`.

Các bản ghi lưu trữ và tên lịch biểu được hiển thị đến từ chỉ mục của controller; chúng
không xác minh khả năng kết nối tới đích hoặc chứng minh mức độ sẵn sàng khôi phục. Hãy sử dụng
[`omnitron backup`](./cli.md#backups) cho các thay đổi và khôi phục vận hành.

### Dự án {#projects}

`/projects` là sổ đăng ký dự án ở phạm vi hệ thống, được làm mới mỗi 15 giây khi tab đang hiển thị và được đồng bộ với trình chuyển đổi không gian làm việc trên thanh tiêu đề. Bạn có thể tìm kiếm các dự án đã đăng ký theo tên hoặc đường dẫn; mỗi thẻ hiển thị tên hiển thị và định danh đăng ký của dự án, số lượng stack đang hoạt động trên tổng số stack đã đăng ký (tách riêng nguồn cấu hình chính và nguồn cấu hình đã nhập), đường dẫn thư mục tuyệt đối, các stack đã bật và thời gian đã đăng ký; chọn thẻ sẽ mở không gian làm việc của dự án đó. Các chỉnh sửa đăng ký được bảo vệ khỏi tình trạng xem xét dữ liệu cũ (stale review) khi siêu dữ liệu dự án thay đổi đồng thời.

Các thao tác khả dụng tuân theo quyền hạn của `OmnitronProject`:

- **Tạo dự án** (`reviewProjectCreation` và `createProject`) — khởi tạo khung một dự án mẫu đã qua xem xét.
- **Thêm dự án hiện có** (`addProject`) — đăng ký một thư mục kho lưu trữ hiện có chứa cấu hình Omnitron (sau khi xem trước bằng `omnitron init --existing --check`).
- **Nhập stack** (`importConfiguration`) — gắn các cấu hình stack trong thư mục con vào dự án đã chọn.
- **Cài đặt dự án** (`updateProject`) — cập nhật đường dẫn kho lưu trữ đã đăng ký và liệt kê các cấu hình stack được đính kèm.
- **Gỡ bỏ dự án** (`removeProject`) — hủy đăng ký dự án mà không xóa bất kỳ tệp nào trên đĩa. Thao tác gỡ bỏ sẽ bị vô hiệu hóa bất cứ khi nào `runningStacks > 0` cho đến khi tất cả các stack đang chạy trong dự án đó được dừng lại.

### Hệ thống {#system}

Mở `/system` để kiểm tra máy chủ đang chạy daemon. **Máy chủ** (**Host**) chọn daemon đang kết nối hoặc một node mesh đã đăng ký khi vai trò của bạn cho phép đọc từ xa. Node được chọn và tab chi tiết nằm trong URL. Mỗi kết quả đọc xác định máy chủ báo cáo, thời điểm thu thập và thời lượng. **Trực tiếp** (**Live**) thăm dò mỗi năm giây khi tab đang hiển thị. Hãy tạm dừng tính năng này để so sánh các chỉ số hoặc dùng **Làm mới ảnh chụp hệ thống** (**Refresh system snapshot**) để thực hiện một lần quan sát.

Trong Omnitron 0.4.15, **Kiểm tra lưu trữ** (**Inspect storage**) sẽ mở các thông số phần cứng khi máy chủ được chọn báo cáo sự cố. Trên tab **Lưu trữ** (**Storage**), trạng thái phần cứng và dung lượng hệ thống tệp vẫn hiển thị độc lập. Bạn có thể thấy có bao nhiêu thành viên mirror đang đồng bộ ngay cả khi hệ thống tệp còn nhiều dung lượng trống. Xem [Chẩn đoán mirror bị suy giảm](diagnostics.md#host-storage-health).

Bộ điều khiển yêu cầu node được chọn cung cấp ảnh chụp (snapshot) của chính nó qua mesh đã xác thực. Cả hai đầu đều phải hỗ trợ thao tác đọc này. Nếu một node cũ hơn từ chối thông tin xác thực mesh, trang sẽ nêu tên node và quyền cần kiểm tra. Vai trò `viewer` có thể chọn một node. Thông tin xác thực của node chỉ có thể trả lời cho chính máy chủ của nó.

Tải CPU, bộ nhớ đã cam kết, điểm gắn kết (mount) đầy nhất và thông lượng mạng dùng chung một bản tóm tắt gọn nhẹ. **Tổng quan** (**Overview**) bao gồm thời gian hoạt động của máy chủ và daemon, bộ nhớ tiến trình, bản dựng được báo cáo và tải theo từng lõi có thể mở rộng. **Lưu trữ** (**Storage**) liệt kê tất cả các điểm gắn kết được báo cáo theo mức độ sử dụng cùng số byte khả dụng của chúng. **Mạng** (**Network**) liệt kê các giao diện mạng ngoài được báo cáo với cả hai họ địa chỉ IP và tốc độ liên kết. Trên các peer đã cập nhật, tốc độ sẽ tổng hợp các giao diện mạng ngoài đang hoạt động ngay khi có mẫu dữ liệu. Các peer cũ hơn báo cáo theo phạm vi lấy mẫu mạng ban đầu của chúng.

Một ảnh chụp không đầy đủ sẽ nêu tên từng bộ thu thập bị thiếu và lý do tương ứng. Một peer không khả dụng sẽ giữ lại quan sát cuối cùng của chính nó kèm theo cảnh báo. Việc chuyển đổi máy chủ sẽ xóa kết quả đọc trước đó. Ảnh chụp cũ hơn 15 giây được đánh dấu là lỗi thời (stale). Đồng hồ từ xa chạy nhanh hơn 15 giây sẽ được báo cáo riêng. CLI và các agent có thể lấy cùng ảnh chụp đó bằng lệnh `omnitron --json system --node <id>`.

### Trình tạo bảng điều khiển {#dashboard-builder}

Mở `/dashboard-builder`, chọn một bảng điều khiển, sau đó chọn **Chỉnh sửa bố cục** (**Edit layout**). **Thêm bảng thông tin** (**Add panel**) cho phép bạn chọn số lượng ứng dụng và tổng tài nguyên, lịch sử CPU hoặc bộ nhớ được lưu giữ, các lỗi và lần khởi động lại, thời gian chạy của bộ điều khiển hoặc các cảnh báo đang kích hoạt. Thiết lập tiêu đề, chiều rộng và tên ứng dụng chính xác (tùy chọn). Một bảng thông tin ứng dụng sẽ đi theo dự án và stack đang chọn. Các bảng thông tin của bộ điều khiển xác định rõ phạm vi của chúng.

Sử dụng các tùy chọn của bảng thông tin để chỉnh sửa, di chuyển nó lên trước hoặc ra sau (bao gồm di chuyển trực tiếp bằng bàn phím có cơ chế chống xung đột với các chỉnh sửa bố cục đồng thời), hoặc xóa bỏ nó. Các thao tác này hoạt động được bằng bàn phím. Các thẻ tự động sắp xếp lại thành một cột duy nhất trên màn hình hẹp. Thao tác **Dữ liệu** (**Data**) của biểu đồ sẽ mở các quan sát chính xác đằng sau nó. Biểu đồ lịch sử sử dụng các mẫu được lưu giữ với dấu thời gian gốc của chúng. Các mẫu bị thiếu sẽ để lại khoảng trống. Nguồn không khả dụng hoặc thiếu quyền sẽ hiển thị trên bảng thông tin bị ảnh hưởng. Một yêu cầu cảnh báo thất bại không thể biến thành số đếm bằng không.

Khi **Trực tiếp** (**Live**) đang tạm dừng, việc chọn một nguồn dữ liệu hoặc khung thời gian lịch sử khác sẽ đọc dữ liệu đó một lần. **Làm mới** (**Refresh**) yêu cầu một quan sát khác.

**Tùy chọn bảng điều khiển → Cài đặt** (**Dashboard options → Settings**) thay đổi tên, khoảng thời gian làm mới và khung thời gian lịch sử. **Bảng điều khiển mới** (**New dashboard**) khởi tạo một bảng trống. **Nhân bản** (**Duplicate**) tạo một bố cục độc lập. **Xuất bố cục** (**Export layout**) và **Nhập bố cục** (**Import layout**) truyền JSON có phiên bản giữa các trình duyệt. Thao tác nhập sẽ xác thực bố cục và tạo một bảng điều khiển riêng biệt. Các chỉnh sửa bố cục được lưu trong trình duyệt này. Nếu bộ nhớ trình duyệt từ chối ghi, hãy xuất bố cục phiên làm việc trước khi đóng. Tài liệu chứa các định nghĩa bảng thông tin và bộ lọc. Các số liệu đo lường và quyền hạn đến từ Console tiếp nhận.

### Cài đặt {#settings}

`/settings` sử dụng bốn tab Prism cho tài khoản đã đăng nhập và các tùy chọn cảnh báo cục bộ trên trình duyệt:

- **Chung** (**General**) — hiển thị hồ sơ tài khoản hiện tại (tên người dùng, tên hiển thị, vai trò, ID người dùng) cùng với thẻ **Thời gian chạy backend** (**Backend runtime**, `BackendRuntimeCard`).
- **Bảo mật** (**Security**) — tự đổi mật khẩu được xác thực phía máy khách bằng `consolePasswordError` trước khi gọi `OmnitronAuth.changePassword`.
- **Phiên đăng nhập** (**Sessions**) — liệt kê các phiên đang hoạt động từ `OmnitronAuth.getActiveSessions`, đánh dấu phiên `current`, thu hồi từng phiên không phải phiên hiện tại qua `OmnitronAuth.signOut` và cung cấp nút **Thu hồi tất cả phiên khác** (**Revoke All Others**) khi có nhiều hơn một phiên khác đang hoạt động.
- **Thông báo** (**Notifications**) — các nút bật/tắt cục bộ trên trình duyệt (`localStorage`) cho thông báo trên màn hình nền (yêu cầu quyền `Notification` của trình duyệt khi bật), cảnh báo âm thanh và ngưỡng mức độ nghiêm trọng tối thiểu (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

Phần chọn giao diện (**Sáng** (**Light**), **Tối** (**Dark**), **Dùng giao diện hệ thống** (**Use system theme**)) nằm trong menu **Tài khoản** (**Account**) trên thanh tiêu đề thay vì một tab Cài đặt riêng biệt.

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

Token truy cập được lưu trong `sessionStorage` dưới khóa `omnitron_token` (thông qua `SessionTokenStorage` của Prism). Thao tác đăng xuất sẽ xóa khóa này và gọi `OmnitronAuth.signOut({ sessionId })`. Các phương thức `signIn`, `validateToken`, `validateSession`, `refreshSession` và `signOut` khai báo quyền truy cập truyền tải ẩn danh. ID phiên vẫn là thông tin xác thực dạng bearer; thao tác đăng xuất đã xác thực sẽ kiểm tra thêm quyền sở hữu.

## RBAC trong giao diện người dùng {#rbac-in-the-ui}

Ứng dụng web sử dụng ba vai trò người dùng của daemon (`viewer`, `operator`, `admin`) thông qua `OmnitronAccess.describe()`. Phản hồi được xây dựng từ các decorator RPC đang hoạt động và các quy tắc phân quyền. Không có ma trận vai trò nào được duy trì độc lập trên trình duyệt.

| Thành phần giao diện | Hành vi |
| --- | --- |
| Điều hướng và các trang được bảo vệ | Chỉ hiển thị khi phương thức đọc hỗ trợ được cấp quyền (`/audit` yêu cầu cả `OmnitronAudit.available` và `OmnitronAudit.list`; `/pipelines` của dự án yêu cầu `OmnitronPipelines.listWorkspace`; `/backups` yêu cầu bất kỳ quyền đọc `OmnitronBackups` nào) |
| Các nút điều khiển thay đổi dữ liệu và hộp thoại | Ẩn khi thiếu năng lực RPC tương ứng |
| Quyền truy cập | Hiển thị các quyền phương thức của tài khoản hiện tại; các điều khiển tài khoản quản trị viên yêu cầu quyền riêng của chúng |
| Không gian làm việc SSH | Chỉ dành cho quản trị viên, có kiểm tra phiên trực tiếp và quyền sở hữu trên mọi thao tác |
| Cài đặt | Tùy chọn tài khoản/phiên hiện tại và thay đổi mật khẩu |

`useAccess()` và `Can` sử dụng các năng lực `service.method` có kiểu tĩnh; `AccessBoundary` sử dụng điểm vào xác thực chỉ bảo vệ (guard-only) của Prism. Việc thiếu hoặc xác minh thất bại sẽ không cấp bất kỳ quyền nào. Daemon thực thi kiểm tra độc lập đối với mọi yêu cầu. Xem [Quyền truy cập Console](./access.md) để biết các giới hạn và điểm mở rộng.

## Luồng sự kiện thời gian thực {#real-time-event-flow}

Ứng dụng web sử dụng `OmnitronEvents` cho các bản cập nhật trực tiếp:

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

Console sử dụng hai giao thức truyền tải cho một Netron API duy nhất. Các lời gọi có định kiểu như `OmnitronLogs.queryLogs` và `OmnitronNodes.getKernelRollout` sử dụng giao thức truyền tải HTTP dưới đường dẫn `/netron/`. Các sự kiện đẩy sử dụng giao thức truyền tải WebSocket tại `/ws`. Trình duyệt xác thực peer Netron của mình và đăng ký nhận sự kiện thông qua `OmnitronEvents`.

Ứng dụng web đăng ký thông qua một `DaemonWsClient` duy nhất (`src/netron/ws-client.ts`) để cung cấp dữ liệu cho kho lưu trữ thời gian thực dùng chung. Thanh trạng thái giữ một đăng ký xuyên suốt phiên Console đã xác thực, bao gồm cả khi truy cập trực tiếp vào Access, Files hoặc Terminal. Các đăng ký của từng trang dùng chung một kết nối; việc rời khỏi một trang không làm ngắt kết nối của thanh trạng thái.

**Trực tiếp** (**Live**) có nghĩa là cả quá trình xác thực và đăng ký sự kiện đều đã thành công. **Thăm dò** (**Polling**) có nghĩa là cơ chế đẩy không khả dụng và việc thăm dò có giới hạn sẽ cung cấp các bản cập nhật. Việc giải phóng bên tiêu thụ cuối cùng sẽ đặt lại trạng thái kết nối ngay lập tức; một trang đã kết nối trước đó không thể để lại chỉ báo Live bị cũ. Đăng xuất và các phiên bị thu hồi sẽ đóng các đăng ký của chúng. Các quy tắc này áp dụng cho mọi vai trò được ủy quyền.

## Các chế độ build / chạy {#build--run-modes}

### Chế độ dev {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

RPC client sử dụng `baseUrl` tương đối, vì vậy Vite dev server đóng vai trò proxy tới daemon cho nó (xem `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP của daemon) và `/ws` → transport Netron WebSocket của daemon trên `:9802`. Daemon phải đang chạy sẵn (`omnitron up`).

Dev server được đặt có chủ đích ở cổng `9810`, nằm ngoài dải `9800`–`9803`. Trước đây nó từng yêu cầu cổng `9802` — cổng WebSocket của daemon — nên không thể khởi động trong khi daemon mà nó cần giao tiếp đang chạy, và proxy `/ws` của chính nó lại trỏ ngược về chính nó. Hãy đăng nhập bằng cùng tài khoản bạn dùng cho bản build production — migration `001_initial_schema` khởi tạo sẵn một người dùng `admin` duy nhất với mật khẩu `admin` trong lần khởi động daemon đầu tiên, và mật khẩu này phải được đổi qua Settings → Security trước khi mở ra bên ngoài. Khi khởi động, Console sẽ fallback về loopback chừng nào tài khoản khởi tạo mặc định này vẫn còn được sử dụng. Một master sẽ từ chối đăng ký TCP/HTTP/WebSocket công khai cho đến khi bước kiểm tra thông tin xác thực xác nhận mật khẩu mặc định không còn được chấp nhận; nếu bước kiểm tra không khả dụng thì việc công khai cũng bị từ chối.

### Bản build production {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Bundle đã biên dịch được đặt tại `webapp/dist/`. Nó **không** được daemon phục vụ trực tiếp — `omnitron webapp start` khởi chạy một container `omnitron-nginx` mount `dist/`, phục vụ trên `:9800`, đồng thời reverse-proxy `/netron/*` tới listener HTTP của daemon (`:9801`) và `/ws` tới transport WebSocket của nó (`:9802`).

Một container nginx đang chạy có thể đọc trực tiếp thư mục này. Để kiểm chứng trong lúc Console đang phục vụ lưu lượng, hãy dùng [bản build cô lập](#publishing-console-updates) từ thư mục gốc của repository Omni. Thư mục đầu ra phải là thư mục mới.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Hãy kích hoạt đồng thời backend và frontend khi một thay đổi có bổ sung các dịch vụ RPC. `OmnitronAccess` và `OmnitronTerminal` được đăng ký trong quá trình khởi động master; việc chỉ sao chép asset cho trình duyệt không thể kích hoạt chúng. Hãy lên kế hoạch khởi động lại daemon xoay quanh các workload đang được giám sát, xác minh các dịch vụ mới qua CLI, rồi mới chuyển đổi asset đang phục vụ. Giữ lại phiên bản frontend trước đó để có thể rollback.

Trước khi khởi động lại, hãy ghi nhận trạng thái của từng ứng dụng và trạng thái tiến trình con, không chỉ số lượng đang trực tuyến tổng hợp. Kiểm tra xem các tệp thực thi native vẫn còn tồn tại, đồ thị dependency đã cài đặt phân giải đúng instance Titan dự kiến, và các bước kiểm tra runtime bất biến đều đạt. Các tiến trình chạy dài có thể vẫn ở trạng thái khỏe mạnh sau khi các dependency trên đĩa của chúng đã trở nên không tương thích cho một lần khởi động mới.

Hãy bảo toàn backend, frontend, cấu hình, snapshot cơ sở dữ liệu nhất quán, các lockfile và artifact dependency thực tế trước đó. Chỉ riêng một revision mã nguồn hoặc một manifest hash không thể tái tạo lại một runtime liên kết phát triển chưa được lưu trữ. Đừng thay thế hash toàn vẹn cũ của một thử nghiệm để tiếp nhận các dependency mới; hãy đăng ký một bản tiếp nối riêng biệt và giữ lại các kết quả trước đó của nó.

Sau khi kích hoạt, hãy xác minh quyền hiệu lực bằng `omnitron access show`, đối chiếu mọi tiến trình đang chạy trước đó với mốc cơ sở, và kiểm tra tình trạng sức khỏe ứng dụng bên cạnh trạng thái tiến trình. Kiểm thử các giao diện của vai trò admin, operator và viewer, thao tác thu hồi phiên và một kết nối SSH được xác minh độc lập. Xác minh rằng các thay đổi tin cậy và sự kiện vòng đời terminal đều xuất hiện trong Audit. Xóa các tài khoản kiểm thử tạm thời và đóng các shell kiểm thử sau khi xác minh xong.

### Mở webapp {#open-the-webapp}

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron webapp build` | Biên dịch bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Khởi chạy container `omnitron-nginx` phục vụ static + gateway (`-f`/`--force` tạo lại container) |
| `omnitron webapp stop` | Dừng và xóa container nginx |
| `omnitron webapp status` | Báo cáo liệu container console có đang chạy / khỏe mạnh hay không |
| `omnitron webapp open` | Mở webapp đang chạy bằng trình duyệt hệ thống (tự khởi chạy trước nếu đang dừng) |

Tất cả các lệnh vòng đời Console đều hỗ trợ `--json` với một kết quả có cấu trúc duy nhất và không có văn bản mô tả tiến trình. Một bước tiếp theo bị lỗi sau khi khởi động thành công được báo cáo là `outcome: "applied"`, thay vì ngụ ý rằng Console đã bị dừng lại. Dùng `omnitron --json webapp status` để kiểm tra trạng thái container quan sát được; xem [Kết quả đầu ra CLI và trạng thái vòng đời](./cli.md#webapp-console-ui).


## Bộ chuyển đổi dự án {#project-switcher}

Phần đầu trang hiển thị workspace được đặt tên theo URL hiện tại. Sử dụng menu workspace để quay lại một dự án. Việc mở liên kết tới một dự án khác sẽ đưa bạn tới chủ sở hữu của tài nguyên đó, ngay cả khi mở trong tab mới. Nút Quay lại (Back) của trình duyệt sẽ đưa về địa chỉ trước đó cùng bộ lọc stack của nó.

## Dữ liệu trống và không khả dụng {#empty--error-states}

Một danh mục kiểm kê đã hoàn tất với không mục nào sẽ hiển thị trạng thái trống. Lỗi đọc ban đầu sẽ hiển thị thông báo lỗi và hành động thử lại. Khi lần làm mới thất bại sau một lần thành công trước đó, các trang giữ lại dữ liệu quan sát gần nhất sẽ gắn nhãn dữ liệu đó là đã cũ (stale). Việc từ chối truy cập sẽ xóa các giá trị đọc được bảo vệ trong giao diện bị ảnh hưởng. Một phản hồi đến muộn từ giao diện trước đó không thể điền lại dữ liệu vào giao diện hiện tại. Hãy kiểm tra workspace hiện tại và quyền hạn trước khi thử lại.

## Đặc điểm hiệu năng {#performance-characteristics}

- **Code-splitting** — mỗi trang đều được tách bằng `React.lazy`.
- **HMR** — Vite + SWC; tức thì trong chế độ dev.
- **Polling + push** — các trang thực hiện poll daemon theo chu kỳ và `zustand` realtime store dùng chung sẽ áp dụng các sự kiện được đẩy xuống; không dùng lớp cache TanStack/React Query. `usePolledResource` và `usePollingEffect` gắn polling trong `useLayoutEffect` (chỉ cập nhật callback ref sau các lần render đã commit) để React `<Suspense>` ngắt bộ định thời và tạm dừng các lượt đọc nền khi một giao diện bị treo hoặc bị ẩn, đồng thời các trình đọc danh mục kiểm kê đã mount vẫn khả dụng trong các lượt poll ở pha layout.
- **WebSocket** cho các subscriber của `OmnitronEvents` — mỗi tab dùng một socket `DaemonWsClient`.

## Thêm trang mới {#adding-a-new-page}

1. Đặt trang trong `src/pages/` và đăng ký lazy route của nó trong `src/routes/index.tsx`.
2. Khai báo phạm vi hệ thống hoặc dự án của trang, các quyền RPC bắt buộc và hỗ trợ bộ lọc stack trong `src/routes/navigation.tsx`. Thanh bên, command palette và route guard cùng đọc chung một định nghĩa này. Sử dụng trình tạo URL workspace dùng chung cho các liên kết tới tài nguyên.
3. Đọc dữ liệu thông qua dịch vụ Netron có định kiểu trong `src/netron/client.ts`. Tái sử dụng danh mục kiểm kê dùng chung cho dữ liệu dự án và dùng `usePolledResource` cho các dữ liệu đọc được làm mới độc lập.
4. Kiểm thử việc truy cập trực tiếp, chuyển đổi workspace và vai trò có đặc quyền tối thiểu có thể sử dụng trang.

## Các anti-pattern {#anti-patterns}

- **Lưu secret trong `localStorage`.** Chỉ lưu auth token; đối với các secret thực sự, `OmnitronSecrets` của daemon mới là nơi phù hợp.
- **Poll thay vì đăng ký lắng nghe.** Khi `OmnitronEvents` đã phát ra thay đổi, hãy sử dụng nó — giúp daemon tiết kiệm rất nhiều lượt gọi RPC qua lại.
- **Bỏ qua `AuthGuard`.** Mọi route được bảo vệ đều phải nằm dưới wrapper `<AuthGuard>`; các bước kiểm tra xác thực rời rạc theo từng trang dễ bị lệch chuẩn.
- **Gọi trực tiếp daemon bằng `fetch`.** Hãy sử dụng các service proxy có định kiểu từ `src/netron/client.ts` — chúng mang theo bearer token và cung cấp định kiểu xuyên suốt từ các DTO của daemon.

## Quản trị SSH và vai trò {#ssh-and-role-administration}

[Không gian làm việc SSH](./terminal.md) cung cấp các tab terminal độc lập, chế độ chia khung, tìm kiếm, xem lại nội dung dán và vòng đời CLI/backend dùng chung thông qua Xec. Thành phần này được tải lười (lazy-load) và vẫn giữ trạng thái mount xuyên suốt quá trình điều hướng sau lần sử dụng đầu tiên.

[Quyền truy cập](./access.md) hiển thị chính sách của daemon đang chạy cho mọi vai trò người dùng. Quản trị viên có thể tạo tài khoản, thay đổi vai trò và thu hồi phiên. Các thay đổi tài khoản và các dòng audit tương ứng được commit cùng nhau; các truy vấn danh bạ tài khoản không bao giờ trả về mã băm mật khẩu hay secret xác thực hai yếu tố.

## Điều hướng gọn nhẹ và cuộn trang {#compact-navigation-and-scrolling}

Các trang trong Console sử dụng một chuỗi breadcrumb duy nhất để hiển thị vị trí và điều hướng. Một tiêu đề cấp một ẩn và tiêu đề thẻ trình duyệt vẫn giữ tên trang nhằm đảm bảo khả năng tiếp cận (accessibility). Các mục breadcrumb cha sử dụng định tuyến phía client, vì vậy việc điều hướng giữa các phần vẫn giữ nguyên các workspace đã gắn và các phiên SSH của chúng. Các thao tác của trang vẫn nằm cạnh chuỗi breadcrumb; các tiêu đề nội dung vẫn dùng để xác định các thẻ (card) và các tiểu mục.

Mục thanh bên đang hoạt động xác định phần sở hữu tài nguyên đang mở. Các breadcrumb cha liên kết đến các danh mục (inventory) mà người vận hành có quyền đọc. Nút Back của trình duyệt khôi phục lại trang giới thiệu cùng với workspace và bộ lọc ban đầu của nó.

Khung ứng dụng (application shell) chiếm toàn bộ khung nhìn (viewport) khả dụng. Phần đầu trang, thanh điều hướng và thanh trạng thái nằm cố định trong cửa sổ, trong khi các trang thông thường cuộn trong vùng nội dung chính. Các khung SSH và canvas topology tự quản lý thao tác cuộn bên trong của riêng chúng. Thanh trạng thái sẽ ẩn dần các chi tiết phụ trên màn hình hẹp trong khi vẫn giữ lại trạng thái kết nối và tình trạng ứng dụng. Các token giao diện (theme token) của Prism cung cấp màu nền, chữ, con trỏ và vùng chọn cho terminal.


### Phản hồi cho các thao tác {#feedback-for-operations}

Các tác vụ do người dùng kích hoạt sẽ phản hồi ngay tại điểm thao tác. Thành phần `OperationStatus` dùng chung của Console hiển thị tên thao tác, ngữ cảnh liên quan và thời gian chờ đã trôi qua; các nút tải của MUI ngăn chặn việc gửi lặp lại. Sau mười giây, trạng thái sẽ nêu rõ rằng hệ thống vẫn đang chờ xác nhận. Đây là các chỉ báo trạng thái chờ, không phải ước tính tiến độ. Trình đọc màn hình nhận trạng thái thao tác mà không phải đọc cập nhật mỗi giây; các tùy chọn giảm chuyển động (reduced-motion) cũng được tôn trọng.

Kết nối/đóng SSH, mở và lưu tệp, điều khiển truyền tải, thay đổi tài khoản và vai trò, nhập stack, đọc/lập kế hoạch/thay đổi topology, lưu định nghĩa tự động hóa, dọn dẹp bản phát hành và làm mới node thủ công đều sử dụng cơ chế phản hồi này. Lỗi được giữ lại trong hộp thoại hoặc workspace nơi thao tác được yêu cầu. Các thao tác thay đổi trạng thái (mutation) không được tự động thử lại. Tình trạng quá thời gian chờ của yêu cầu (timeout) không được mô tả như bằng chứng cho thấy thao tác từ xa đã thất bại hoặc bị hủy.

Trong quá trình làm mới nền, chế độ xem hiện tại đã được cấp quyền có thể giữ lại kết quả đọc thành công gần nhất. Một thao tác làm mới chủ động sẽ hiển thị trạng thái chờ riêng. Các lượt truyền tải giữ nguyên tiến độ byte/tệp từ daemon; một lượt tải lên đang chờ xuất bản (publication) không đồng nghĩa với việc đã hoàn tất chỉ vì toàn bộ byte đã được truyền đi.

Quy ước thiết kế cho mọi thao tác mới đều giống nhau: ghi nhận ngay lập tức, trạng thái chờ trung thực, kết quả đã xác nhận hoặc lỗi có thể xử lý được, và chi tiết khi cần. Giữ phản hồi chính ngay bên cạnh điều khiển khởi tạo; tránh lặp lại banner và hộp thoại. Trạng thái hoàn thành chưa xác định là một trạng thái riêng biệt, không bao giờ là thành công hay một con số phần trăm bịa đặt. Tiêu điểm bàn phím (keyboard focus) và thông báo trạng thái hỗ trợ tiếp cận là một phần của thao tác, không phải một chế độ tương tác bổ sung.

CLI và các agent phải nhận được cùng các nhóm kết quả và mã chẩn đoán (diagnostic ID) như Console. Trong HTTP RPC, các mã lỗi số ổn định phân biệt rõ việc bị từ chối truy cập (403), mất danh tính xác thực (401), xung đột (409) và cơ quan có thẩm quyền không khả dụng (503). Cả vòng xoay chờ lẫn chuỗi lỗi tiếng Anh đều không phải là quy ước cho tự động hóa.

### Đọc một sự kiện log đã mở rộng {#reading-an-expanded-log-event}

Một sự kiện được mở rộng sẽ tiếp nối hàng đã chọn trên cùng một bề mặt, với thanh nhấn mức độ (level accent) mảnh và phần ngữ cảnh được căn chỉnh, ngăn cách bằng các đường chia mỏng. Thông điệp nhiều dòng giữ nguyên ngắt dòng và các token dài tự động xuống dòng trong khung nhìn. Trên cửa sổ hẹp, thông điệp được chuyển xuống dưới phần thời gian, ứng dụng và mức độ, còn các trường siêu dữ liệu được xếp chồng lên nhau.

Nhấn **Enter** hoặc **Space** trên hàng để mở rộng. Nhấn **Escape** để thu gọn sự kiện và đưa tiêu điểm trở lại nút mở rộng. Các trường ứng dụng, thời gian sự kiện và thời gian thu nhận, luồng nguồn, trace và các nhãn vẫn đọc được mà không cần mở thẻ JSON. **Raw event** hiển thị đầy đủ bản ghi gốc, bao gồm thứ tự thu nhận và siêu dữ liệu tiếp nhận. **Copy JSON** sao chép bản ghi đó và báo lỗi clipboard kèm phương án dự phòng là văn bản có thể bôi đen chọn.

### Bảng, bộ lọc và lớp phủ {#tables-filters-and-overlays}

Các thành phần `Table` và `AdminDataTable` dùng chung của Prism giới hạn thao tác cuộn ngang bên trong `TableViewport`. Đặt tiêu điểm vào một vùng bảng có tên để cuộn bằng bàn phím; các hàng có `onRowClick` cũng hỗ trợ Enter và Space mà không chặn các liên kết hay nút lồng bên trong. Phần phân trang nằm ngoài vùng các hàng cuộn và tự sắp xếp lại khi vùng chứa bị hẹp. `maxHeight` giới hạn chiều cao của các hàng, không giới hạn phần phân trang. Console gán chiều rộng tối thiểu dễ đọc cho các bảng vận hành rộng thay vì nén các cột của chúng vào vừa cửa sổ.

Audit là nhật ký lịch sử chỉ dành cho quản trị viên, ghi lại các thao tác trên control-plane xuyên suốt các dự án; bộ chọn workspace không thu hẹp phạm vi của nó. Các bộ lọc theo tài nguyên, thao tác và tác nhân được hiển thị rõ ràng. Mỗi hàng hiển thị gọn gàng dấu thời gian, thao tác, kết quả và tác nhân. Mở rộng hàng bằng cách nhấp chuột, nhấn Enter hoặc Space để đọc thời gian chính xác, tài nguyên, nguồn gốc và chi tiết có cấu trúc thông qua cùng trình kết xuất trường như log ứng dụng. Nhấn Escape để thu gọn chi tiết. Các mã định danh dài tự động xuống dòng trong phạm vi hàng.

Nhãn tác nhân (actor badge) giữ nguyên sự phân biệt giữa **Local client** (`omnitron-local`, CLI hoặc MCP được tiếp nhận qua Unix socket riêng), **System** (thao tác của chính daemon), **Service** (một thực thể control-plane khác) và **User** (tài khoản Console). Danh tính được lưu trữ đầy đủ vẫn hiển thị trong phần chi tiết; nhãn không tự tạo tên người dùng hay gộp các thực thể riêng biệt.

**Load older** cố định trang đang hiển thị và lấy tiếp theo ID của mục cuối cùng. Máy chủ sắp xếp các dấu thời gian trùng nhau theo ID và so sánh dấu thời gian bên trong PostgreSQL, nhờ đó độ chính xác dấu thời gian thấp hơn của JavaScript không thể làm bỏ sót bản ghi. **Resume** hoặc **Refresh** quay lại trang mới nhất. Con trỏ đã bị xóa yêu cầu phải làm mới; lịch sử không khả dụng không được thể hiện như một nhật ký trống bình thường. Chi tiết có cấu trúc được giới hạn kích thước và thông tin xác thực được ẩn bớt (redact) ở cả thao tác ghi và đọc, bao gồm cả các mảng lồng nhau từ các bản ghi cũ hơn. Các trình giữ chỗ `[object]` trong lịch sử không thể khôi phục thông tin vốn chưa từng được lưu trữ.

Mục Access sử dụng menu thao tác tài khoản gọn nhẹ, bảng tham chiếu vai trò có thể thu gọn và ô tìm kiếm quyền có nút xóa nhanh cùng trạng thái không khớp rõ ràng. Các quyền vẫn tiếp tục được lấy từ daemon; việc sắp xếp lại giao diện không làm thay đổi chính sách.

Các biểu mẫu và menu kế thừa các tùy biến ghi đè MUI của Prism. Hộp thoại lấp đầy khung nhìn nhỏ bằng `100dvh`; nội dung bên trong cuộn được trong khi các nút thao tác vẫn luôn dễ tiếp cận. Nhãn menu dài tự động xuống dòng, các cặp trường biểu mẫu xếp chồng trên cửa sổ nhỏ, và các thao tác tài khoản phụ trả tiêu điểm bàn phím về phần tử kích hoạt khi đóng lại. Hãy mở hộp thoại xác nhận để xem lại thao tác; việc chỉ mở menu hoặc biểu mẫu sẽ không thực thi thao tác đó.

Bộ chọn workspace sử dụng cùng menu MUI và khoảng cách Prism như các thao tác hàng, điều khiển Select và menu ngữ cảnh. Các nhóm menu có khoảng cách đường phân cách đối xứng, và menu cuộn trong khung nhìn như một vùng bàn phím duy nhất. Các phím mũi tên di chuyển giữa các mục; Home/End đi tới hai đầu danh sách. **Add project** mở biểu mẫu đăng ký hiện có và chỉ được cung cấp khi có quyền `OmnitronProject.addProject`; việc mở biểu mẫu không đăng ký bất kỳ thứ gì.

Chạy toàn bộ các bài kiểm thử Console bằng lệnh `pnpm --dir apps/omnitron/webapp test`. Lệnh này bao gồm cả các bài kiểm thử trong `test/webapp` và các bài kiểm thử đặt cùng chỗ trong `webapp/src` sử dụng cùng các alias như bộ kiểm thử của gói, bao gồm cả các điểm kết nối node topology thực tế.

Console truyền `omnitronTheme` dùng chung từ Prism vào `PrismProvider`. Giao diện này cung cấp các bề mặt sáng và tối, hình học thành phần và các trạng thái tương tác.

## Workspace tự động hóa {#automation-workspace}

Quản trị viên sử dụng **Pipelines** để chỉnh sửa các phụ thuộc tác vụ, chọn đích thực thi và rà soát định nghĩa chính xác trước khi bắt đầu một lượt chạy. Mở một lượt chạy đã được ghi lại để kiểm tra các bước và đầu ra của nó. [Thực thi và khôi phục pipeline](./automation.md)

**Flows** kết nối các nguồn, quyết định và đầu ra. Quản trị viên có thể kiểm thử một sự kiện mẫu và kiểm tra hiệu ứng đề xuất trước khi kích hoạt đồ thị trong workspace đã chọn. [Xây dựng luồng sự kiện](./flows.md)

**Agent Studio** kết nối người vận hành với một nhóm thông qua các trình kết nối đăng ký cục bộ (local subscription connector). Trong workspace hệ thống, một phiên hỏi đáp có thể gợi ý mẫu khởi tạo dự án. Trong workspace dự án, cuộc hội thoại thuộc về dự án đó và có thể được giới hạn trong một stack. Người vận hành xem xét đề xuất. Việc tạo tệp và triển khai sử dụng quyền hạn và quy trình rà soát của từng dịch vụ tương ứng. [Trải nghiệm Agent Studio](./studio.md#try-agent-studio)

## Cấu hình theo dõi {#watch-configuration}

Việc bật lại chế độ theo dõi (watch) sử dụng cấu hình khởi động hoặc tải lại được chấp nhận gần nhất của daemon, bao gồm cả cấu hình được chọn từ một dự án đã đăng ký. Hệ thống không tự dò tìm lại một cấu hình không liên quan từ thư mục làm việc của bên gọi. Các trình theo dõi bản dựng (build watcher) cho ứng dụng đã đăng ký xuất hiện trong cùng trạng thái theo dõi với các trình theo dõi tệp truyền thống.

Các thao tác đọc định nghĩa, bản dựng ban đầu và dựng lại khi theo dõi đều phân giải nhãn nguồn và thông tin chẩn đoán của trình biên dịch tương đối theo điểm vào nguồn (source entry). Chúng không phụ thuộc vào thư mục làm việc của tiến trình controller. Mã nguồn gói trong workspace được biên dịch theo cùng chính sách phân giải; các gói đã cài đặt vẫn giữ nguyên danh tính phụ thuộc lúc chạy (runtime dependency identity).


## Workspace tệp {#file-workspace}

[Files](./files.md) cung cấp hai vị trí node độc lập dạng thẻ (tab), trình chỉnh sửa văn bản có kiểm tra phiên bản và sao chép bền vững xuyên node. Các thẻ và khung nhìn bảng của Prism dùng chung khung Console; CodeMirror chỉ tải khi có tài liệu được mở. Cửa sổ hẹp vẫn giữ cả hai khung thông qua nút chuyển A/B. Điểm xuất mặc định là `/`, bị giới hạn bởi quyền quản trị viên và tài khoản hệ điều hành của daemon; cấu hình node có thể giới hạn các thư mục gốc, đặt ở chế độ chỉ đọc hoặc vô hiệu hóa quyền truy cập. Khi chọn một thư mục, hệ thống hiển thị rõ các chế độ tệp lưu trữ (archive-file) và đóng gói-khôi phục (pack-and-restore), với các định dạng được dò trực tiếp trên các node đã chọn. Tiến độ truyền tải phân biệt rõ các giai đoạn tạo snapshot, mã hóa, truyền byte qua mạng, khôi phục và xuất bản chưa hoàn tất; các lỗi dọn dẹp vẫn giữ một thao tác thử lại riêng.


## Quy ước API dùng chung {#shared-api-contracts}

Console và CLI dùng chung các quy ước truyền thông (wire contract) được xuất từ `@omnitron-dev/omnitron/dto/services`. Mức độ bao phủ sao lưu, truy vấn audit, tình trạng node, tiến độ triển khai cuốn chiếu (rollout) và tiến độ dựng bản phát hành được khai báo ở tầng DTO chung; các phần triển khai daemon sử dụng chính các định nghĩa đó. Các bản xuất kiểu dịch vụ hiện có vẫn được giữ lại để tương thích. Quá trình kiểm tra kiểu của Console không nạp phần triển khai của daemon, cơ sở dữ liệu hay dịch vụ, và một bài kiểm thử hồi quy đồ thị trình biên dịch thực thi ranh giới đó.

## Phát hành bản cập nhật Console {#publishing-console-updates}

Từ một bản checkout mã nguồn, `pnpm --filter @omnitron/console build` kiểm tra kiểu và
build vào một thư mục tạm trước khi phát hành. `omnitron webapp build`
sử dụng cùng đường dẫn đó. Quá trình này không bao giờ để Vite xóa trống thư mục mà nginx đang phục vụ.

Các tài nguyên đã băm được đưa vào trước khi HTML mới được thay thế một cách nguyên tử, trong khi
thư mục được gắn kết vẫn giữ nguyên vị trí. Các URL hiện có không thể thay đổi nội dung byte của chúng.
Trình phát hành giữ lại ít nhất ba thế hệ và thời gian ân hạn bảy ngày;
quá trình dọn dẹp chỉ xóa các tệp được ghi nhận trong sổ cái phát hành của nó có nội dung byte
không thay đổi. Nó không bao giờ cắt bỏ các tệp không liên quan. Sổ cái và khóa ghi
độc quyền nằm cạnh `dist`, bên ngoài thư mục gốc web. Nếu trình phát hành bị ngắt đột ngột, nó sẽ để lại một khóa
chứa PID để kiểm tra; hãy xác minh tiến trình đã dừng trước khi xóa khóa đó.

Trình đóng băng runtime từ chối gói chứa thư mục `webapp` nhưng thiếu
`webapp/dist/index.html`. Hãy bao gồm bản Console đã build sẵn đầy đủ trước khi đóng băng;
một gói chạy không giao diện có chủ đích sẽ bỏ qua hoàn toàn thư mục `webapp`. Không bao giờ chỉnh sửa một runtime
đã được niêm phong để thêm các tài nguyên còn thiếu: hãy chuẩn bị một artifact hoàn chỉnh, xác minh nó, sau đó
kích hoạt thông qua quy trình [chuyển giao backend](./backend-handoff.md) và
đối soát container Console bằng `omnitron webapp start`.

Chỉ các phản hồi tài nguyên thành công mới được lưu vào bộ nhớ đệm: các URL có băm nội dung là bất biến;
các tài nguyên không băm yêu cầu xác thực lại sau một giờ. Các phản hồi thất bại, bao gồm
các chunk bị thiếu (404), sử dụng `Cache-Control: no-store`. Điều này ngăn việc một tệp bị thiếu
tạm thời khiến trình duyệt bị kẹt ở một route lỗi sau khi hệ thống khôi phục. Các trình duyệt
đã lưu đệm những lỗi như vậy từ các phiên bản cũ hơn có thể cần tải lại cứng.

Một tab đang mở sẽ giữ nguyên bản build đã tải của nó. Console so sánh build ID của mình với
phiên bản trong `/console-version.json` bằng
[trình theo dõi cập nhật Prism](../frontend/prism/components.md#update-notices).
Hai thông báo cung cấp nút **Reload** vì những lý do khác nhau.

- **Console update available.** Máy chủ đã báo cáo một build ID khác.
- **This page could not load.** Không thể tải một tài nguyên. Hãy kiểm tra
  kết nối trước khi cho rằng có bản build mới.

Một route bị lỗi vẫn giữ nguyên các trình chỉnh sửa và terminal đang mở ở trạng thái được gắn kết. Hãy lưu bản nháp
và kiểm tra mọi thao tác đang chờ xử lý trước khi chọn **Reload**. Cơ chế bảo vệ thay đổi chưa lưu
của trình chỉnh sửa tệp cũng áp dụng cho thao tác tải lại chủ động. Console
không tự động làm mới trang hoặc lặp lại lệnh.

Từ thư mục gốc mã nguồn Omni, sử dụng `pnpm exec xec build-console --out-dir`
với một đích mới để kiểm tra, đóng gói và đóng dấu cho một bản ứng viên. Để phát hành
từ một bản checkout đã được xem xét, hãy chạy lệnh sau. Lệnh này sẽ build lại
và cập nhật `webapp/dist` của bản checkout đó.

```bash
pnpm exec xec build-console
```

Hãy giữ lại bản checkout đã được xem xét trước đó, khóa và các tài nguyên để phục hồi. Một bản cập nhật chỉ dành cho Console không khởi động lại
daemon, các ứng dụng hay các worker thử nghiệm. Việc cập nhật mã nguồn backend vẫn là một
[thao tác bảo trì daemon](./daemon.md#updating-a-source-runtime) riêng biệt.

Console cấu hình engine biểu đồ mà Prism sử dụng với các trình kết xuất đường/vùng và cột,
chú giải, tương tác bàn phím, thanh công cụ, xuất dữ liệu và chú thích.
Các thành phần tiêu thụ Prism khác giữ nguyên engine mặc định của chúng. Hãy thêm các import biểu đồ khác
trong `src/charts.ts` của Console khi đưa vào một loại biểu đồ mới. Các chunk MUI/Emotion
bảo toàn thứ tự khởi tạo mã nguồn; hãy kiểm thử ứng dụng đã build trên trình duyệt sau khi
thay đổi quy tắc chia chunk, chứ không chỉ dựa vào mã thoát thành công của trình đóng gói.

Bộ kiểm thử hồi quy của trình phát hành bao gồm việc thay thế HTML bị gián đoạn,
tài nguyên của các tab đang mở hiện có, xung đột URL bất biến và thời gian lưu giữ giới hạn. Chạy bộ kiểm thử này bằng
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Độ phủ lịch sử trong chẩn đoán node {#historical-coverage-in-node-diagnostics}

Chỉ số nhân bản tách biệt hàng đợi hiện tại khỏe mạnh khỏi độ phủ trước khi
có biên nhận bền vững. Mở rộng **History before receipts · coverage and gaps**
để xem từng dải nguồn đã kiểm toán, số hàng đã kiểm tra/kỳ vọng, các bản ghi hiện có và đã khôi phục,
thời gian xác minh, độ chính xác được giữ lại và phần lịch sử trước đó không khả dụng.
Phần này sử dụng cùng bằng chứng như `omnitron node check`; xem
[quy trình khôi phục](./cluster.md#history-before-delivery-receipts).

Khi một đợt khôi phục đã được xem xét khép lại một khoảng trống đã biết, phần thông tin mở rộng sẽ hiển thị lời giải thích,
thời gian xác minh và nguồn bằng chứng riêng biệt. Bản kiểm toán gốc vẫn khả dụng;
không có cảnh báo chưa được giải quyết nào bị xóa bỏ bởi kết quả đọc hàng đợi hiện tại thành công.


### Theo dõi log trực tiếp và lịch sử đầy đủ {#live-log-tail-and-complete-history}

Thẻ ứng dụng bắt đầu với tối đa 200 mục log. Với một con trỏ, luồng
theo dõi trực tiếp sẽ thăm dò theo chu kỳ hai giây với cửa sổ giới hạn tối đa 50
sự kiện khớp mỗi lần thăm dò và giữ lại tối đa 2.000 hàng trong trình duyệt. Một cửa sổ
bị lấp đầy được đánh dấu rõ ràng: một đợt tăng đột biến có thể vượt quá những gì luồng theo dõi trực tiếp hiển thị. Hãy sử dụng
khoảng thời gian lịch sử và phân trang để xem toàn bộ bản ghi cơ sở dữ liệu được lưu giữ,
bao gồm các sự kiện đến muộn có dấu thời gian nguồn sớm hơn. Các chỉ báo xác nhận thu thập/nhật ký
và cơ sở dữ liệu mô tả khả năng lưu trữ bền vững độc lập với
phần hiển thị giới hạn này. Một chỉ báo tiếp nhận khỏe mạnh không có nghĩa là mọi
hàng đã lưu trữ đều đang hiển thị trên màn hình.


### Bản phát hành và các triển khai hiện tại {#releases-and-current-deployments}

Chế độ xem **Deployment state** trên trang Releases và chi tiết stack kết hợp
kho kiểm kê dự án hiện có với lịch sử triển khai. Nó hiển thị số lượng ứng dụng đang chạy/đã cấu hình thực tế
của mỗi stack và khả năng kết nối tới node. Lần triển khai được ghi nhận gần nhất
được ghi ngày và liên kết riêng biệt. Số lượng artifact đã lưu của controller
sử dụng bộ lọc dự án đang chọn. Việc build một artifact không khởi động stack.

**History: test** là một nhãn lịch sử trung tính. **Git: no remote branch** mô tả
một quan sát kiểm soát mã nguồn tại thời điểm build, không phải là một triển khai cục bộ. Các tiến trình
không chứng thực bản phát hành hiện tại của chúng sẽ hiển thị **Current release not reported**. Các lượt đọc
thất bại và các node không thể truy cập vẫn ở trạng thái không xác định. Các lượt làm mới kiểm kê tái sử dụng
kho workspace dùng chung; việc chuyển đổi dự án sẽ hủy bỏ các phản hồi đến muộn từ workspace cũ.

Các biên nhận khởi chạy đã xác minh xuất hiện tách biệt khỏi lịch sử triển khai, với độ phủ
theo từng node và lý do cụ thể cho các bằng chứng bị thiếu hoặc xung đột. **Inspect
installed files** bắt đầu một phép so sánh chỉ đọc rõ ràng với các tệp lưu trữ được giữ lại.
Hành động này hiển thị tiến trình và giữ kết quả có gắn dấu thời gian tách biệt với danh tính
khởi chạy: các tệp đã cài đặt bị chỉnh sửa, các bản phát hành nền mơ hồ và các backend node
không được hỗ trợ sẽ không trở thành một bản phát hành đang chạy đã xác minh. Các điểm vào khớp nhau được gắn nhãn
là kiểm tra một phần, không phải tính toàn vẹn cài đặt đầy đủ.

`omnitron release status <project>` sử dụng cùng mô hình đọc; thêm
`--inspect-installed` để thực hiện cùng phép so sánh trên đĩa theo yêu cầu. Xem
[Bản phát hành và xác minh](./releases.md#understand-what-is-built-and-what-is-running)
để biết ranh giới bằng chứng, JSON và các mã thoát.

## Xem thêm {#see-also}

- [CLI](./cli.md) — cùng bề mặt vận hành đó từ terminal
- [Tham chiếu dịch vụ](./services-reference.md) — mọi RPC mà
  webapp tiêu thụ
- [Kiến trúc](./architecture.md) — nơi webapp được đặt
- [Prism](../frontend/prism/index.md) — cung cấp
  RPC client `@omnitron-dev/prism/netron` mà webapp sử dụng, cùng
  các thành phần UI chọn lọc (phần lớn UI sử dụng MUI)
- [netron-browser](../frontend/netron/browser.md) — lớp truyền tải RPC trên trình duyệt
  bên dưới mà netron client của Prism xây dựng dựa trên
