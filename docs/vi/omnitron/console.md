---
sidebar_position: 11
id: "vi/omnitron/console"
slug: "/vi/docs/omnitron/console"
title: "Bảng điều khiển web"
description: "Tìm đúng ứng dụng, đọc trạng thái sẵn sàng cùng các chỉ số đo lường và đối chiếu chế độ xem Console với lệnh kiểm tra CLI chỉ đọc."
locale: "vi"
canonicalId: "omnitron/console"
canonicalSha256: "a8c1f10d2ba67e43"
---

# Bảng điều khiển web {#web-console}

Console giúp bạn trả lời hai câu hỏi khác nhau. **Tiến trình có đang trực tuyến không?**
Hãy kiểm tra instance và generation của tiến trình. **Tiến trình có thể phục vụ lưu lượng truy cập không?** Hãy kiểm tra
các bài kiểm tra mức độ sẵn sàng (readiness check) của ứng dụng và kết quả quan sát gần nhất.

Trên hệ thống bạn vận hành, hãy chạy `omnitron webapp status` trước. Khi
Console đang chạy, hãy mở URL trong báo cáo đó và đăng nhập. Lệnh tắt
`omnitron webapp open` cũng có thể khởi động một Console tạm thời nếu nó đang dừng.
Hãy dùng lệnh status để thực hiện kiểm tra chỉ đọc.

Tài liệu hướng dẫn này bám sát [Console 0.4.49](https://github.com/omnitron-dev/omni/tree/v0.4.49/apps/omnitron/webapp).
Nó sử dụng cùng các dịch vụ Netron RPC như CLI. Không gian làm việc (workspace) được chọn
và quyền hạn của bạn sẽ quyết định dữ liệu và hành động nào khả dụng.

## Đọc một cảnh báo {#read-a-warning}

Các ảnh chụp màn hình sử dụng dữ liệu mẫu từ bản dựng xem trước của Console.
Hãy đối chiếu stack, trạng thái sẵn sàng và các chỉ số. Chọn một hình ảnh để mở ở kích thước đầy đủ.

<ConsoleGuide hydrate="visible" locale="vi" />

1. Trong **Sample → staging → Overview**, hãy so sánh **Process** và **Health**
   của `search`. Cả bảy ứng dụng đều đang trực tuyến. Một ứng dụng báo cáo cảnh báo.
2. Mở **search → Overview**. Bốn trên năm kiểm tra đều đạt. Hàng đợi lập chỉ mục (index queue)
   báo có 42 tài liệu đang chờ, với tài liệu cũ nhất đã vào hàng đợi từ 35 giây trước.
3. Mở **Metrics**. Có ba yêu cầu đã trả về mã 5xx kể từ khi tiến trình
   khởi động. Ô độ trễ (latency) bao phủ khoảng 60 giây và các biểu đồ hiển thị năm
   phút. Bạn không thể xác định thời điểm xảy ra lỗi chỉ từ tổng số đó.
4. Dùng **View logs** trên trang tổng quan ứng dụng để kiểm tra khoảng thời gian
   xung quanh cảnh báo. Kiểm tra xem hàng đợi có đang
   giảm dần (draining) hay không trước khi cân nhắc khởi động lại. Riêng số lượng đếm được không thể cho bạn biết
   liệu quá trình lập chỉ mục có bị đình trệ hay không.

Để có góc nhìn thứ hai về cùng stack đó, hãy sử dụng
[trình tạo lệnh chỉ đọc](./cli.md#inspect-one-stack) với dự án
`sample` và stack `staging`. Nếu một trong hai tên khác với đích hiện tại của bạn,
hãy chuyển đổi workspace trước.

### Tôi đang xem lần khởi chạy nào? {#which-launch}

Trong thẻ ứng dụng cục bộ, hãy đọc **Runtime → Generation** cùng với
handle của controller và process ID. Một ứng dụng có thể giữ nguyên tên của nó qua các lần
khởi động lại. Hãy kiểm tra ba bảng điều khiển này trước khi đưa ra kết luận.

| Bảng điều khiển | Phạm vi số liệu bao phủ | Việc cần làm tiếp theo |
| --- | --- | --- |
| **Overview** | Trạng thái tiến trình và mức độ sẵn sàng là tách biệt. Báo cáo từ một generation khác không thể xác thực lần khởi chạy này. | Đọc các cảnh báo và lỗi trước. Nếu báo cáo đã hết hạn hoặc việc làm mới thất bại, hãy kiểm tra dấu thời gian trước khi dựa vào các kết quả trước đó. |
| **Logs** | Luồng log (tail) theo dõi handle của ứng dụng cục bộ. Nó có thể kéo dài qua nhiều lần khởi chạy. | So sánh thời gian với lần khởi chạy. Dùng **Pause** để đọc một cửa sổ ổn định và **Refresh logs** để lấy dữ liệu một lần. |
| **Metrics** | Số liệu tổng hợp áp dụng cho handle cục bộ. Lịch sử CPU và bộ nhớ yêu cầu một quyền riêng biệt. | Chọn **History**, sau đó chọn **Data** để xem các giá trị mới nhất, trung bình và đỉnh. Dấu gạch ngang nghĩa là hiện không có mẫu nào. Số 0 nghĩa là giá trị đo được bằng 0. |

**View logs** chuyển tiêu điểm (focus) sang tab Logs. Hãy đánh dấu trang (bookmark) URL của ứng dụng
với `?tab=logs` hoặc `?tab=metrics`. Văn bản tìm kiếm không được đưa vào URL.
Việc chuyển đổi giữa các bảng điều khiển sẽ dừng các lượt đọc nền của bảng trước đó.

## Phạm vi workspace và stack {#workspace-and-stack-scope}

**Omnitron** hiển thị controller và các tiến trình cục bộ của nó. **Projects** mở danh mục đăng ký (registry). Chọn một dự án để làm việc với các stack, ứng dụng và bản triển khai của nó. Các trang như **Logs** và **Topology** khả dụng ở cả hai workspace và hiển thị danh mục tài nguyên tương ứng.

Ví dụ, giả sử hai dự án `reports` và `billing` cùng chạy một ứng dụng tên là `api` trong một stack `dev`. Từ **Overview** hệ thống, hãy mở hàng `reports/dev/api`. Đích đến là `/projects/reports/apps/dev/api`. Phần đầu trang xác định dự án và mục **Applications** đang được kích hoạt ở thanh bên. Khi có quyền truy cập danh mục tài nguyên, breadcrumb cha sẽ mở danh sách ứng dụng. Một liên kết được chia sẻ, một tab mới và thao tác tải lại trang đều trỏ tới cùng một ứng dụng. Nút Back của trình duyệt sẽ đưa bạn trở về workspace trước đó.

Chọn **All stacks** để xem toàn bộ danh mục của một dự án. Chọn một stack để thu hẹp danh sách, ví dụ `/projects/reports/apps?stack=dev`. Chi tiết stack có địa chỉ riêng, chẳng hạn `/projects/reports/stacks/dev`. Một bản phát hành (release) thuộc về dự án xây dựng của nó và có thể có dữ liệu quan sát từ nhiều stack. Việc chọn một stack sẽ thu hẹp các quan sát đó và thiết lập đích triển khai ban đầu.

Huy hiệu workspace đếm số stack của dự án. Chân trang tóm tắt phạm vi hiện tại. Trên màn hình hẹp, phần đầu trang chỉ hiển thị tên stack. Mở bộ chọn để đọc đầy đủ tên dài.

## Vị trí hành động nhất quán {#consistent-action-placement}

Các điều khiển ngang trên thẻ và hàng đặt thao tác gỡ bỏ ở cạnh đầu, có thêm
khoảng trống trước các lệnh thông thường. Chân thẻ giữ các lệnh thông thường đó
cùng nhau ở cạnh cuối, và các nhóm sẽ tự động xuống dòng trên màn hình hẹp. Các điều khiển chỉ có biểu tượng
xác định rõ hành động và tài nguyên của chúng cho công nghệ hỗ trợ (assistive technology).

Các menu tràn (overflow menu) sử dụng thành phần dùng chung `RowActions`: các lệnh thông thường trước,
các lệnh mang tính phá hủy ở cuối sau một đường phân cách. Điều hướng bàn phím tuân theo thứ tự đó
và phím Escape quay trở lại nút kích hoạt. Các hộp thoại xác nhận giữ nút Cancel
trước nút xác nhận hành động phá hủy tường minh. Việc sắp xếp lại điều khiển không bao giờ loại bỏ
kiểm tra vai trò, giới hạn quyền sở hữu, trạng thái vô hiệu hóa hay các bước xác nhận.

## Một mô hình bàn phím thống nhất {#one-keyboard-model}

Console sử dụng ba cấp độ tiêu điểm: **Console → vùng workspace → điều khiển**.
Vòng tiêu điểm hiển thị đánh dấu điều khiển đang hoạt động; việc chọn tệp độc lập với
con trỏ. Bảng lệnh (command palette) sử dụng cùng cấu trúc điều hướng được cấp quyền như thanh bên.
Các lệnh bàn phím gọi các hành động hiện có và giữ nguyên kiểm tra quyền,
hộp thoại xác nhận và trạng thái vô hiệu hóa.

| Phạm vi | Phím | Hành động |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Tìm trang hoặc lệnh khả dụng |
| Console | Ctrl/Cmd+/ | Mở hướng dẫn phím tắt |
| Vùng (Regions) | F6 / Shift+F6 | Di chuyển tiến / lùi giữa thanh điều hướng, công cụ, bảng và các workspace |
| Chế độ xem hiện tại | `/`, R | Đưa tiêu điểm vào ô tìm kiếm khả dụng; làm mới chế độ xem hiện tại |
| Điều khiển | Tab / Shift+Tab | Di chuyển giữa các điều khiển; phím mũi tên thao tác với tab và menu |
| Bảng | Up/Down, Home/End, Page Up/Down | Duyệt các hàng; Enter để mở, Space để chọn, Escape để quay về khung nhìn |
| Danh sách tệp | Tab / Shift+Tab | Vào một bảng điều khiển tại danh sách tệp của nó; chuyển đổi A/B, kể cả trên màn hình hẹp |
| Tệp | Escape | Chuyển đổi giữa danh sách tệp và các điều khiển của nó |
| Danh sách tệp | Shift+Up/Down, Space, Ctrl/Cmd+A | Mở rộng vùng chọn, bật/tắt chọn một tệp, chọn các mục đã tải |
| Tệp | Enter, Left/Right, Alt+Left/Right | Mở, thư mục cha/thư mục đang chọn, lịch sử thư mục |
| Tệp | Ctrl/Cmd+L | Chỉnh sửa đường dẫn hiện tại |
| Tệp | F2, F4, F5, Delete | Đổi tên, mở/chỉnh sửa, sao chép sang bảng điều khiển kia, chuyển vào thùng rác |
| Nhật ký (Logs) | Home | Nhảy tới các nhật ký hiển thị mới nhất |
| Cấu trúc liên kết (Topology) | 0, 1 | Căn vừa đồ thị, khôi phục tỷ lệ dễ đọc |

Khi vào bảng điều khiển tệp bằng phím Tab từ thanh bên, phím F6 hoặc tiêu điểm theo lập trình, tiêu điểm sẽ đặt vào
danh sách tệp của nó, giống hệt như khi chọn một hàng bằng con trỏ chuột. Sau đó Tab sẽ chuyển đổi A/B.
Escape đi vào các công cụ của bảng điều khiển, nơi thao tác điều hướng Tab thông thường khả dụng; Escape
lại quay về danh sách. Việc nhấp vào ô nhập liệu hoặc bộ chọn sẽ chủ ý giữ nguyên
hành vi gốc của nó. F6 di chuyển giữa các vùng workspace, ngoại trừ các breadcrumb lồng nhau.
Nó cũng thoát khỏi ô nhập SSH; trong hộp thoại trình chỉnh sửa, nó chuyển vòng qua các tab, công cụ
và tài liệu của hộp thoại đó, không bao giờ chạm tới các điều khiển nền. Các phím tắt khác và việc nhập văn bản của chúng vẫn thuộc về bề mặt đó;
Console không chặn các lệnh đang gõ, văn bản đang soạn (IME) hoặc các sự kiện phím đã được xử lý.
Hộp thoại sẽ tạm dừng các lệnh nền. Một workspace Files hoặc SSH được giữ lại nhưng đang bị ẩn
không thể thực thi phím tắt cho một trang khác.

Bảng lệnh sử dụng Prism `CommandPalette`; hành vi bảng và tìm kiếm dùng chung
đến từ Prism `TableViewport` và `SearchInput`. Các phần Console mới nên sử dụng
các thành phần cơ sở này và `data-keyboard-region` cho các vùng có ý nghĩa. Các nút tìm kiếm/làm mới hiện có
có thể gắn `data-console-command`; các workspace chuyên biệt
đăng ký hành động ngữ cảnh bằng `useConsoleActions`, chỉ được bật khi đang hiển thị.
Tránh cài đặt thêm một trình lắng nghe keydown toàn cục khác. Giữ callback của mỗi lệnh
được chia sẻ với điều khiển con trỏ tương ứng, và kiểm tra lại quyền tại ranh giới RPC.

## Bằng chứng phụ thuộc trong cấu trúc liên kết {#dependency-evidence-in-topology}

Topology kết hợp trạng thái tiến trình/container đo được với các mối quan hệ đã cấu hình.
`OmnitronProject.getTopology` sử dụng cùng định nghĩa ứng dụng, trình phân giải hạ tầng,
thứ tự ưu tiên biến môi trường và tham chiếu stack vault như trình tạo khởi chạy (launch builder).
Chẩn đoán chỉ đọc sử dụng siêu dữ liệu bootstrap đã thu thập và các tệp cấu hình;
chúng không bao giờ import mã nguồn bootstrap của ứng dụng hay biên dịch mã nguồn ứng dụng. Siêu dữ liệu
được bảo toàn qua các lần chuyển tiếp backend (backend handoff). Khi không có khai báo thu thập sẵn nào khả dụng,
các phụ thuộc tệp/môi trường vẫn được hiển thị và mức độ bao phủ được đánh dấu là chưa đầy đủ.
Nó trích xuất cơ sở dữ liệu, Redis, S3 và các endpoint dịch vụ đã khai báo cùng với `dependsOn`.
Không cần cấu hình đồ thị riêng. Các dịch vụ dùng chung nhận liên kết từ
từng thành phần tiêu thụ; các endpoint bên ngoài là các nút riêng biệt với trạng thái **configured / unknown**
cho đến khi có bằng chứng thời gian chạy (runtime) độc lập.
Một endpoint loopback cục bộ có thể khớp với một container dùng chung ở dự án khác trên
cùng daemon khi dịch vụ và cổng đã công bố của nó xác định chính xác một nhà cung cấp.
Các địa chỉ loopback từ xa vẫn nằm trên nút vật lý của chúng; các kết quả khớp mơ hồ vẫn giữ là
endpoint đã cấu hình. Chế độ xem hệ thống giới hạn các cảnh báo bao phủ theo từng ứng dụng vào
những ứng dụng mà nó hiển thị, trong khi chế độ xem dự án giữ nguyên mức độ bao phủ theo stack của chúng.

Chọn một nút và mở **Connections** để kiểm tra các nhà cung cấp, thành phần tiêu thụ và
các khóa cấu hình thiết lập từng mối quan hệ. Mũi tên trỏ từ thành phần tiêu thụ đến
nhà cung cấp; liên kết sở hữu hiển thị là **Provisioned for**. Liên kết phụ thuộc nét đứt mô tả
cấu hình, chứ không phải lưu lượng đo được. Thông tin người dùng (userinfo), đường dẫn URL, tham số truy vấn, mã băm (hash)
và thông tin xác thực không bao giờ đi vào phản hồi topology này. Định nghĩa bị thiếu hoặc
hỗ trợ backend không khả dụng sẽ tạo ra thông báo dữ liệu chưa đầy đủ thay vì một
đồ thị trống có vẻ như đã hoàn chỉnh.

Workspace hệ thống kết hợp các ứng dụng và container của daemon này với các quan sát
stack từ xa trên các dự án; workspace dự án thu hẹp danh mục tài nguyên đó. Đây không phải là bản theo dõi gói tin (packet trace): các kết nối
tùy ý chỉ được tạo bên trong mã ứng dụng sẽ không được suy luận, và cấu hình hiện tại
có thể khác với một tiến trình chưa được khởi động lại. Một container màu xanh
xác nhận trạng thái sức khỏe do chính nó báo cáo, chứ không xác nhận kết nối của mọi thành phần tiêu thụ tới nó.

CLI trả về cùng bằng chứng đó:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Các làn thành phần tiêu thụ/nhà cung cấp chừa khoảng trống cho các liên kết và tự động xếp thành một cột trên màn hình
hẹp. Việc chọn một nút sẽ làm nổi bật các kết nối của nó; trình kiểm tra (inspector) cũng cung cấp
dạng biểu diễn bằng văn bản. Control plane xuất hiện một lần dưới dạng workspace hệ thống,
chứ không phải một dự án ứng dụng trống. Danh tính gói (package identity) phân biệt nó với một ứng dụng người dùng
tình cờ có tên là `omnitron`.

## Ngăn xếp công nghệ {#tech-stack}

| Tầng | Lựa chọn |
| ----- | ------ |
| Framework | React 19 |
| Công cụ dựng (Build) | Vite 8 với `@vitejs/plugin-react-swc` |
| Định tuyến | `react-router-dom` 7 |
| Thành phần giao diện | `@mui/material` (Emotion), cùng một số thành phần từ `@omnitron-dev/prism` |
| Máy khách RPC | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) qua HTTP + WebSocket |
| Biểu đồ | Prism `Chart` / `useChart` (ApexCharts tải lười) |
| Đồ thị | `@xyflow/react` v13 (cấu trúc liên kết, đồ thị phụ thuộc) |
| Trạng thái | Các store `zustand` trong `src/stores/` |
| Tách mã (Code splitting) | `React.lazy()` theo từng trang; xterm tải kèm SSH; các thành phần Prism sử dụng subpath tường minh |

## Bố cục hệ thống tệp {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — tài nguyên tĩnh được đóng gói nguyên trạng
- `src/`
  - `main.tsx` — điểm khởi đầu (entrypoint)
  - `app.tsx` — gốc <App/>
  - `routes/` — định nghĩa router
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — các phần Console được tải lười
  - `components/` — các khối dựng giao diện dùng chung
  - `hooks/` — các React hook tùy chỉnh
  - `netron/` — máy khách Netron và các binding dịch vụ daemon có kiểu
  - `auth/` — phiên làm việc, quyền hiệu lực và quyền truy cập trang
  - `stores/` — các store trạng thái zustand
  - `assets/` — biểu tượng
  - `utils/`
  - `stubs/` — các stub fs/path cho những module tích hợp sẵn của Node được Prism kéo vào
:::

## Bản đồ tuyến đường {#route-map}

Thanh bên và bảng lệnh (command palette) sử dụng cùng danh sách đích đến, quyền hạn và năm nhóm tác vụ (**Workspace**, **Delivery**, **Observability**, **Infrastructure** và **Administration**). Phần đầu trang cung cấp nút kích hoạt có nhãn **Commands** (`Ctrl/Cmd+K`) và menu **Account** hiển thị tên người dùng cùng vai trò của bạn, các tùy chọn giao diện rõ ràng (**Light**, **Dark**, **Use system theme**), **Keyboard shortcuts** và **Sign out**. Daemon kiểm tra từng thao tác đọc hoặc hành động khi Console gọi tới. Sau khi đăng nhập, bạn có thể mở một tài nguyên theo workspace và tên công khai của nó. Các địa chỉ không hợp lệ hoặc không có quyền truy cập sẽ hiển thị thông báo không khả dụng kèm liên kết trực tiếp đến trang đích khả dụng đầu tiên mà không phát lại các truy vấn bị từ chối; các dấu trang (bookmark) đã lưu sẽ xác thực quyền hạn và các stack hiện có trước khi điều hướng.

| Phạm vi | Các mục | URL mẫu |
| --- | --- | --- |
| Hệ thống | Projects, Nodes, Backups, SSH workspace, Files, Traces, Alerts, Access, Audit, System, Settings và Owner recovery | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Dự án | Applications và Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Cả hai | Overview, Agent Studio, Flows, Releases, Deployments, Pipelines, Logs, Metrics, Topology, Containers và Dashboard Builder | `/` và `/projects/reports`, `/flows` và `/projects/reports/flows`, `/metrics` và `/projects/reports/metrics?stack=dev` |

Một ứng dụng thuộc dự án cục bộ sẽ mở trong mục **Applications** của dự án đó. Một bản triển khai từ xa sẽ mở stack đã báo cáo nó. Một tiến trình độc lập thuộc về controller và có thể được kiểm tra từ trang **Overview** của hệ thống. Quyền kiểm tra một tiến trình và quyền khởi động hoặc dừng tiến trình đó của một tài khoản được kiểm tra tách biệt.

## Chi tiết từng trang {#page-by-page}

### Tổng quan {#dashboard}

Chọn một dự án và stack để xem các ứng dụng của nó, bao gồm cả những ứng dụng được quan sát trên một node từ xa. Trong workspace hệ thống, danh mục tài nguyên bao gồm các tiến trình của daemon này, được nhóm theo dự án đã đăng ký trong các hàng thu gọn được **By project** (hiển thị số lượng sự cố và tổng số đang trực tuyến theo từng dự án, kèm nhóm **Unassigned processes** riêng biệt) cùng nút chuyển chế độ **List** để so sánh trực tiếp mức sử dụng tài nguyên của mọi ứng dụng. Khi quay lại từ trang chi tiết ứng dụng, giao diện sẽ khôi phục workspace, hàng đã chọn, tìm kiếm/bộ lọc, chế độ xem và trạng thái các nhóm đang thu gọn.
Phần tóm tắt đếm số ứng dụng đang trực tuyến, số stack đang chạy và tính tổng mức sử dụng CPU cùng bộ nhớ thường trú (resident memory) được báo cáo cho lựa chọn hiện tại.

Hãy đọc kết hợp cả **Process** và **Health**. Một ứng dụng có thể đang trực tuyến trong khi kiểm tra tình trạng (health probe) của nó đang thất bại. **Health unknown** có nghĩa là controller chưa có dữ liệu quan sát nào. Các lỗi đã được xác nhận và các ứng dụng suy giảm hiệu năng sẽ xuất hiện trước. Sử dụng ô tìm kiếm ứng dụng (**Filter applications**, nhấn Escape để xóa nội dung nhưng vẫn giữ con trỏ) kết hợp với **Needs attention** để thu hẹp bảng. Các ứng dụng đã dừng sẽ ẩn các giá trị giữ chỗ bằng 0 của CPU, bộ nhớ, thời gian hoạt động và số lần khởi động lại; **Resource distribution** chỉ thống kê các ứng dụng đang trực tuyến. Nếu URL chọn một stack không còn tồn tại trong dự án, trang Overview sẽ hiển thị cảnh báo kèm nút **View all stacks**. **Metrics** cũng được liên kết trực tiếp từ workspace hệ thống. Với quyền truy cập phù hợp, tên ứng dụng cục bộ sẽ mở ứng dụng đó và tên ứng dụng từ xa sẽ mở stack đã báo cáo nó.

Mở rộng **Resource distribution** để so sánh sáu mức đọc CPU hoặc bộ nhớ lớn nhất trong lựa chọn hiện tại. Từ Console 0.4.13, tiêu đề và biểu tượng mũi tên (chevron) dùng chung một nút bật/tắt. Người dùng bàn phím có thể di chuyển tiêu điểm vào đó bằng phím Tab và bật/tắt bằng Enter hoặc Space. Thang đo được tính theo mức đọc lớn nhất. CPU có thể vượt quá 100% khi nhiều lõi đang được sử dụng. Khi làm mới thất bại, giao diện sẽ chỉ rõ nguồn lỗi và giữ lại các số liệu gần nhất hiện có. Trước lần đọc danh mục thành công đầu tiên, Console sẽ hiển thị lỗi và cung cấp nút **Retry**. Quá trình thăm dò định kỳ (polling) sẽ tạm dừng khi tab bị ẩn.

### Danh sách & chi tiết ứng dụng {#apps-list--detail}

Mở **Applications** trong một dự án. Mỗi hàng xác định một bản triển khai cùng với stack, trạng thái tiến trình, tình trạng được quan sát, số lượng instance, PID, thời gian hoạt động, CPU và bộ nhớ của nó. Bạn có thể tìm kiếm theo tên ứng dụng hoặc tên stack, hoặc lọc theo trạng thái tiến trình. Xóa các bộ lọc đó sẽ khôi phục toàn bộ danh mục trong stack đã chọn.

Đối với ứng dụng cục bộ, **Overview** hiển thị các thông số đo tiến trình, các process pool đã khai báo, trạng thái watch build (**Watch off**, **Watch unconfirmed**, lần thử build so với generation đã được chấp nhận, và **Last failed update seen here** sau khi khôi phục) cùng các kiểm tra tình trạng (health checks). **Logs** hiển thị các mục nhật ký và bộ lọc cấp độ log, mở trực tiếp cho runtime đã chọn và giữ nguyên các bộ lọc danh sách trước đó khi bạn quay lại. **Metrics** tải dữ liệu lịch sử khi được mở. Người vận hành có quyền tương ứng có thể khởi động ứng dụng đã dừng, khởi động lại hoặc dừng ứng dụng đang chạy, hoặc làm mới dữ liệu quan sát. Một cơ chế bảo vệ lệnh đang chờ xử lý dùng chung trong cùng tab hoạt động xuyên suốt **Applications**, chi tiết ứng dụng và **Topology** (giữ khóa đang thực thi theo từng handle để các lần nhấp đồng thời vào cùng một tiến trình không thể tạo ra lệnh trùng lặp, và yêu cầu một launch generation mới — chứ không chỉ là sự thay đổi PID — để xác nhận **Restart**); các lỗi được giới hạn phạm vi theo dự án, stack và handle đó. Nếu một lệnh hết thời gian chờ hoặc mất gói xác nhận RPC, Console khuyến nghị kiểm tra tiến trình trước khi thử lại và làm mới danh mục thay vì khẳng định chắc chắn là thất bại. Các thao tác vòng đời từ xa thuộc về stack đích.

### Stacks {#stacks}

**Stacks** hiển thị các thẻ cho phạm vi hiện tại, bao gồm trạng thái runtime, số ứng dụng đang trực tuyến và đã cấu hình, cùng số lượng node.

Mở một stack để kiểm tra runtime của nó. Phần tóm tắt hiển thị mức độ sẵn sàng, độ phủ quan sát (bao gồm `X/Y nodes observed` khi danh mục ứng dụng mới chỉ thu thập được một phần), tình trạng sao chép (gắn cờ `Check replication on N node(s)` khi một node báo cáo mức độ nghiêm trọng hoặc lỗi gần nhất ngay cả khi hàng đợi vẫn cập nhật) và mọi lỗi quan sát được hoặc sự cố bảo toàn trạng thái (`Not ready`). **Runtime** liệt kê các ứng dụng và hạ tầng cùng với nút bật/tắt **Process details** giúp thu gọn các cột PID, thời gian hoạt động và single-instance cho đến khi người dùng yêu cầu hiển thị. **Releases & history** tải bằng chứng khởi chạy và kết quả đã ghi nhận theo cơ chế lazy khi được mở và chỉ thăm dò trạng thái bản phát hành khi đang hoạt động. **Configuration** hiển thị khai báo và chính sách hạ tầng. Đối với người vận hành có quyền thực hiện thay đổi, tab này là **Configuration & actions**. Các thao tác khởi động, triển khai và dừng đều đi qua quy trình rà soát và cấp phép thông thường.

Một stack có bản dừng đã ký được xác nhận sẽ cung cấp tùy chọn **Resume installed apps** cho người vận hành. Trang chi tiết hiển thị biên nhận của từng đích, các ứng dụng đã được xác nhận và lý do thất bại. Sau khi khôi phục một phần hoặc gặp biên nhận phiên bản cũ, **Review new stop…** sẽ mở danh mục để thực hiện một đợt rà soát mới. Xem [Khôi phục các ứng dụng đã cài đặt](./projects.md#resume-installed-applications).

**Diagnose**, trên thẻ stack hoặc trang chi tiết của nó, sẽ mở báo cáo mức độ sẵn sàng theo yêu cầu. Tính năng này tách biệt với thao tác Start: nó không bao giờ cấp phát dịch vụ, khởi động ứng dụng, thực thi lệnh kiểm tra tình trạng container hay áp dụng migration. Chỉ báo tiến trình xuất hiện ngay lập tức; kết quả đi kèm thời điểm quan sát, từng lý do cụ thể và các hành động tiếp theo. **Needs attention** ẩn các kiểm tra đã được xác minh. Khi làm mới thất bại, báo cáo trước đó sẽ được giữ lại và đánh dấu là dữ liệu cũ (stale).

Báo cáo phân biệt các trạng thái **Verified**, **Planned change**, **Blocked** và **Not verified**. Một container PostgreSQL chưa tồn tại có thể là một thay đổi tạo mới theo kế hoạch; một tên bị stack khác sở hữu hoặc một cổng đang bị chiếm dụng là yếu tố chặn. Các image bị thiếu cần được pull về; các named volume bị thiếu sẽ khởi tạo ở trạng thái rỗng. Các bind mount bị thiếu sẽ chặn quá trình khởi động thay vì bị coi là một thư mục cấu hình rỗng có thể sử dụng được.

Chẩn đoán chỉ đọc sử dụng các khai báo bootstrap đã lưu và cấu hình ứng dụng tĩnh hiện tại. Các khai báo bị thiếu hoặc đã thay đổi vẫn ở trạng thái chưa được xác minh. Quản trị viên có thể dùng **Refresh declarations…**, thao tác này nhập tường minh mã dự án đáng tin cậy trong các tiến trình cô lập, sau đó chạy lại chẩn đoán. Đây là một quyền độc lập với quyền xem báo cáo.

Phiên bản triển khai đầu tiên kiểm tra các điều kiện tiên quyết của Docker cục bộ. Đối với các stack từ xa, nó xác thực cấu hình và vị trí đặt (placement) nhưng để rõ các điều kiện tiên quyết trên máy chủ đích ở trạng thái chưa xác minh; nó không bao giờ dùng Docker trên máy trạm này làm bằng chứng cho một node từ xa. Hãy sử dụng công cụ chẩn đoán Nodes và lệnh `omnitron infra inspect project/stack` để thu thập bằng chứng bổ sung về RPC và dịch vụ trên host. Thông tin xác thực cơ sở dữ liệu, schema, migration và việc ứng dụng khởi động thành công nằm ngoài phạm vi kiểm tra này.

Tỷ lệ stack và ứng dụng lần lượt có nghĩa là **đang chạy / đã cấu hình** và **bản triển khai trực tuyến / đã cấu hình**. Một dự án có một stack từ xa đang chạy và một stack cục bộ đã dừng sẽ hiển thị `1/2 stacks`, và sáu ứng dụng được khai báo trong cả hai stack sẽ hiển thị `6/12 apps`. Nếu chỉ chọn stack cục bộ, kết quả là `0/1` và `0/6`. Chân trang và bảng điều khiển đọc thông tin stack và ứng dụng từ cùng một phản hồi danh mục; các phản hồi đến muộn không thể ghi đè bộ đếm của workspace khác. Các lần quan sát thất bại giữ lại số đếm kèm dấu hiệu dữ liệu cũ. Menu workspace hiển thị tổng số stack đã cấu hình cho các dự án không hoạt động thay vì trình bày trạng thái chưa được quan sát như thể đang hoạt động trực tiếp.

Thẻ bản phát hành của một stack cục bộ gắn nhãn cho lựa chọn bền vững của nó là **Release for next start**. Mở **Deploy release…** để kiểm tra một bản phát hành. **Prepare release** xác minh các tệp của bản phát hành trước cửa sổ bảo trì. Nếu các khai báo của ứng viên bị thiếu hoặc đã cũ, quản trị viên có thể chọn **Update declarations…** cho bản phát hành và stack đó. Hộp thoại sẽ kiểm tra điều kiện chấp nhận (admission) lại sau khi thu thập. **Inspect stack** mở đích khi các tiến trình hiện tại của nó cần phải dừng.
Sau một lần dừng đã được xác nhận, **Deploy** khởi chạy mã nguồn đã chọn. Để ngăn việc khởi động trùng lặp hoặc thử lại ngoài ý muốn trong khi lệnh khởi động đang được xử lý, hộp thoại triển khai bản phát hành kết hợp một ref điều phối đồng bộ với một dấu đánh dấu `sessionStorage` theo từng tab, từng người vận hành (`omnitron.submitted.*`) và hiển thị bộ đếm thời gian đã trôi qua trực tiếp (`role="timer"` với `aria-live="off"`, thông báo các giai đoạn chưa chắc chắn qua `aria-valuetext`). Khi thao tác khởi động trả về `outcome.state === 'unconfirmed'`, hộp thoại ghi nhận một `DeploymentObservation` gắn với `review.digest` 64 ký tự hex, `nodeId`, `releaseId`, `rollbackRelease`, `recoveryRunId` và `manifestSha256`, thăm dò trạng thái stack mỗi 5 giây và cung cấp nút **Check launch status** để xác minh stack đang chạy mà không gửi lại lệnh khởi động. Các commit thăm dò khôi phục sau ghi (post-write recovery probe) chấp nhận đầy đủ Git OID viết thường (SHA-1 40 ký tự hoặc SHA-256 64 ký tự), và cả **Stack filter** trên phần đầu trang lẫn các ô nhập khôi phục đều sử dụng chiều cao và khoảng cách theo đơn vị `rem` để nhãn không bị cắt xén ở mức phóng chữ 200% của trình duyệt. **Use working tree…** xuất hiện trên các stack cục bộ đã dừng có cho phép khởi chạy từ mã nguồn. Thao tác này khởi động stack từ thư mục đã đăng ký của nó và thay đổi lựa chọn cho các lần khởi động lại sau này.

Trong **Review stop…**, hãy bật **Keep infrastructure** để chỉ dừng các ứng dụng. Nút xác nhận trở thành **Stop applications**, và danh mục gắn nhãn các tài nguyên được giữ lại là **Containers kept**. Khi tắt tùy chọn này, **Stop stack** sẽ gỡ bỏ các mục được liệt kê trong **Containers to remove** sau khi ứng dụng thoát. Việc chuyển đổi chế độ sẽ hủy bỏ bản rà soát trước đó và lấy một digest mới; nút xác nhận vẫn bị vô hiệu hóa trong khi bản rà soát thay thế đang tải, chưa hoàn tất hoặc không được controller hỗ trợ. Người dùng có quyền xem (viewer) có thể kiểm tra cùng danh mục đó nhưng không thể thực thi bất kỳ lệnh dừng nào. Các container được giữ lại vẫn hiển thị trong chẩn đoán runtime ngay cả khi trạng thái ứng dụng là **Stopped**. Không chế độ nào xóa bản phát hành đã chọn, và cả hai đều vô hiệu hóa việc tự động khôi phục ứng dụng cho đến khi có lệnh khởi động tường minh.

ID được chọn thể hiện ý định khởi chạy. Tình trạng hiện tại của ứng dụng và mọi bằng chứng bản phát hành từ chủ sở hữu thực thi (owner) mới mô tả quá trình thực thi thực tế. Chỉ riêng bản ghi truyền tải hoặc ID được chọn không thể khẳng định rằng mọi tiến trình đang chạy đều đã nạp bản phát hành đó. Xem [Ghim một stack cục bộ](./releases.md#pin-a-local-stack) để biết các ranh giới về CLI và khôi phục dữ liệu.

### Nhật ký {#logs}

Trình xem toàn cục bao gồm cả nhật ký ứng dụng cục bộ và nhật ký đã sao chép. Hãy chọn một định danh (handle) ứng dụng cụ thể và tùy chọn thêm một nút (node) từ xa đã đăng ký. Mặc định vẫn là nhật ký của daemon; việc chọn **Tất cả ứng dụng** sẽ gỡ bỏ bộ lọc ứng dụng đó.

**Nút → Chẩn đoán → Đang chạy trên nút này → Nhật ký** sẽ mang cả thông tin ứng dụng và nút trong sổ đăng ký (registry) sang `/logs?app=…&node=…`. Điều này hoạt động ngay cả với các ứng dụng có dự án production chưa được đăng ký trên máy cục bộ. Cũng trong phần chẩn đoán đó, kết luận tình trạng (health verdict) và từng bước kiểm tra riêng lẻ của mỗi ứng dụng được hiển thị tách biệt với trạng thái tiến trình: một tiến trình đang trực tuyến vẫn có thể có hàng đợi thư (mail queue) không ổn định.

Phần Chẩn đoán báo cáo tầng truyền tải RPC, xác thực, độ mới của heartbeat và thời điểm thử lại tách biệt với lượng tồn đọng sao chép (replication backlog) và các xác nhận (acknowledgement). Các lỗi đọc vẫn giữ nguyên nguyên nhân thay vì hiển thị như một hàng đợi trống hoặc một nút chưa được kiểm tra. Các thao tác sửa chữa lịch sử hiển thị riêng số lượng đã xác minh và số lượng đã khôi phục; nhật ký đối soát không thể đọc được vẫn được giữ ở mức cảnh báo. Cách diễn giải tương tự cũng có sẵn thông qua `omnitron node check <id>`; xem [chẩn đoán vận hành](./diagnostics.md#rpc-connection-and-replication).

Phần Chẩn đoán tách biệt kênh sao chép khỏi bộ chuyển tiếp dữ liệu từ xa (telemetry relay) tùy chọn. Mọi nút đã cập nhật đều công khai quan sát về bộ chuyển tiếp của nó: một bộ điều khiển (controller) có thể báo cáo bộ tổng hợp cơ sở dữ liệu cục bộ; một worker báo cáo rõ ràng là **không áp dụng** và trỏ tới cơ chế sao chép bền vững. Một endpoint bị thiếu trên backend cũ hơn sẽ giữ trạng thái **không khả dụng**, tương tự như các lỗi xác thực và kết nối. CLI và Console diễn giải cùng một hợp đồng dữ liệu; việc thiếu dữ liệu không bao giờ bị biến thành một chỉ số khỏe mạnh hay không mất dữ liệu được suy diễn ra.

Chế độ trực tiếp (Live) thăm dò `OmnitronLogs.streamLogs`; các khoảng thời gian và các trang cũ hơn sử dụng `queryLogs`. Cả hai đều áp dụng cùng các bộ lọc nút, ứng dụng, mức độ (level) và nhãn (label). Phân trang lịch sử đóng băng cả hai cận `from` và `to`, đồng thời đọc lại hàng ranh giới trên mỗi trang; nếu dữ liệu lịch sử thay đổi bên dưới con trỏ, Console sẽ nhắc bạn làm mới thay vì bỏ qua hoặc lặp lại các mục. Việc xóa bộ lọc vẫn giữ nguyên các tham số URL của dự án và stack đang chọn. Phần tìm kiếm ứng dụng, nút và nội dung thông điệp vẫn luôn hiển thị. **Bộ lọc** mở rộng các nhãn, mức độ, khoảng thời gian và lệnh CLI có thể sao chép; bộ đếm của nó hiển thị số nhóm bộ lọc nâng cao đang hoạt động ngay cả khi đang thu gọn. Việc thu gọn bảng này không đặt lại truy vấn. Các thông điệp nằm trên một dòng riêng ở màn hình hẹp và có thể mở rộng bằng phím Enter, Space hoặc con trỏ, bao gồm cả những mục không có siêu dữ liệu có cấu trúc. Màu chữ và màu mức độ nghiêm trọng tuân theo giao diện sáng hoặc tối đang kích hoạt.

Tìm kiếm khớp theo văn bản thông điệp nguyên văn trong các bản ghi đã lưu trữ. Bộ lọc mức độ khớp chính xác từng mức độ được chọn ở cả chế độ trực tiếp và lịch sử. Chọn `unknown` để tìm các thông điệp mà nguồn phát không cung cấp mức độ nghiêm trọng có thể nhận diện. Để chọn tương tự trên một nút từ xa, hãy dùng `omnitron logs <app> --node <node> --level unknown`. Bộ lọc CLI theo thứ bậc như `--level warn` cũng bao gồm các mức độ nghiêm trọng cao hơn. Mở rộng một hàng để kiểm tra nút nguồn, siêu dữ liệu có cấu trúc và—khi có `traceId`—nhảy thẳng tới dấu vết phân tán đó trong **Traces** mà không làm mất các bộ lọc nhật ký của bạn.

Nút sao chép cung cấp lệnh `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` cho phạm vi ứng dụng/nút đang chọn. Các bộ lọc tìm kiếm, mức độ và thời gian không được đưa vào lệnh cơ bản đó; cờ `--grep` của CLI là một biểu thức chính quy. Sử dụng **Xóa bộ lọc** để xóa các bộ lọc nhật ký đang hoạt động mà không làm mất không gian làm việc đã chọn.

Quản trị viên có vai trò bao gồm `OmnitronTelemetry.previewReset` và `OmnitronTelemetry.resetHistory` cũng sẽ thấy nút **Đặt lại lịch sử** trên trang **Nhật ký**. Hộp thoại xác nhận sử dụng `ReviewDialog` của Prism với cụm từ xác nhận phải tự nhập (`RESET LOGS` hoặc `RESET BOTH`) và cung cấp **Kiểm tra bản ghi kiểm toán** nếu phản hồi xác nhận bị thất lạc, tương ứng với [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Chỉ số {#metrics}

**Chỉ số** sử dụng biểu đồ Prism cho CPU và bộ nhớ thường trú (resident memory), với các khung thời gian 5 phút, 15 phút và 1 giờ. Các khoảng gộp (bucket) lần lượt là giá trị trung bình 10 giây, 30 giây và 1 phút. Nhãn thời gian dùng múi giờ cục bộ của trình duyệt; giá trị byte dùng đơn vị nhị phân (KiB, MiB, GiB). CPU không bị giới hạn ở mức 100%.

Trong không gian làm việc hệ thống, các thẻ tóm tắt các tiến trình của bộ điều khiển. Trong một dự án, chúng đếm các ứng dụng thuộc các stack đã chọn, sử dụng cùng danh mục kiểm kê như **Ứng dụng**. Dữ liệu lịch sử bảo toàn danh tính của chỉ số, ứng dụng và nút báo cáo. Bí danh stack từ xa được phân giải từ các bản triển khai stack và sổ đăng ký nút; một ứng dụng trùng tên trên máy khác sẽ không được tính vào. Tổng theo ứng dụng là mặc định; các đường biểu diễn tiến trình con là tùy chọn bật thêm và không được cộng vào tổng của tiến trình cha.

- Chọn thẻ chuỗi dữ liệu (series chip) bằng con trỏ hoặc bàn phím để ẩn/hiện và so sánh trực tiếp các nguồn CPU và bộ nhớ đã gắn nhãn (bao gồm cả phần hiển thị gọn dễ truy cập trên màn hình di động).
- **Dữ liệu** mở ra một bảng có thể cuộn bằng bàn phím hiển thị giá trị mới nhất, trung bình, đỉnh, số lượng mẫu và thời gian lấy mẫu cuối cùng. Giá trị trung bình và đỉnh mô tả các khoảng gộp trả về, không phải các cực trị thô ở cấp sự kiện.
- Các khoảng gộp bị thiếu sẽ làm ngắt quãng đường biểu đồ. Một khung thời gian trống và một truy vấn thất bại có trạng thái khác nhau; các lần làm mới thất bại vẫn giữ lại biểu đồ trước đó kèm theo cảnh báo hiển thị rõ. Chẩn đoán lưu trữ cũng tách biệt việc điều tiết lưu trữ có chủ đích khi đĩa chịu áp lực (`sampledOut`, hiển thị trong chi tiết trạng thái mà không kèm cảnh báo) khỏi tình trạng mất mẫu do tràn bộ đệm (`droppedSamples`).
- **Trực tiếp** điều khiển chu kỳ thăm dò 10 giây. Nút làm mới thủ công vẫn luôn khả dụng. Việc thay đổi phạm vi hoặc khung thời gian sẽ tải lựa chọn đó một lần ngay cả khi chế độ Trực tiếp đang tạm dừng.
- Việc thu nhận nhật ký được định nghĩa rõ ràng ở phạm vi toàn daemon. Bảng **Kho nhật ký** tùy chọn hiển thị số lượng tích lũy cho tất cả dự án, độc lập với khung thời gian đang chọn. Quá trình quét kho chỉ chạy khi bảng đang mở rộng, tối đa tự động một lần mỗi phút.
- Quản trị viên có quyền `OmnitronTelemetry.previewReset` và `OmnitronTelemetry.resetHistory` có thể mở **Đặt lại lịch sử** từ **Chỉ số** để xem trước và cắt gọn lịch sử chỉ số của bộ điều khiển (`RESET METRICS` hoặc `RESET BOTH` trong `ReviewDialog`), kèm tùy chọn **Kiểm tra bản ghi kiểm toán** nếu phản hồi không xác định.

Hãy dùng [Trình tạo bảng điều khiển](#dashboard-builder) ở một trong hai không gian làm việc để tự ghép các bảng. **Chỉ số** và **Trình tạo bảng điều khiển** dùng chung một trình đọc lịch sử, vì vậy việc thay đổi khoảng thời gian không tải lại danh mục tiến trình, số lượng nhật ký hay trạng thái lưu trữ.

### Cấu trúc liên kết {#topology}

Thao tác **Không gian làm việc** mở [trình chỉnh sửa đích triển khai](./topology.md): các bản nháp có phiên bản, kiểm tra hợp lệ vị trí đặt, bảng **Sức chứa bản sao** (kèm **Thêm bản sao vào bản nháp** khi stack khai báo `capacity`), bằng chứng kết nối và bước phê duyệt sau rà soát. Các đích đã phê duyệt được tách biệt khỏi cấu hình triển khai và khởi động lại; trình chỉnh sửa không thực thi các thao tác di chuyển (migration) lúc chạy.

`/topology` là sơ đồ triển khai được dựng từ `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` và `OmnitronInfra.listContainers`. Sơ đồ hiển thị các máy, ứng dụng, dịch vụ đã cấp phát và gateway của stack đang chọn. Các cạnh biểu diễn quyền sở hữu hoặc phụ thuộc dịch vụ đã khai báo, không phải lưu lượng mạng quan sát được. Một lượt đọc chưa hoàn tất sẽ được gắn nhãn rõ ràng.

Đồ thị mở ra ở tỷ lệ dễ đọc (100% khi vừa một thẻ), thay vì thu nhỏ mọi triển khai vào vừa cửa sổ. Các thẻ Prism gọn nhẹ hiển thị tên, trạng thái và các chỉ số chính; danh sách tiến trình, mã định danh image và cấu hình đầy đủ nằm trong trình kiểm tra (inspector). Đồ thị phụ thuộc sử dụng các làn bên tiêu thụ/bên cung cấp với rãnh điều hướng rõ ràng; trên màn hình hẹp chúng chuyển thành một cột. Các đồ thị không có bằng chứng phụ thuộc sử dụng lưới gọn. Trình kiểm tra Kết nối giải thích bằng chứng cho từng liên kết.

Thanh công cụ cung cấp chức năng tìm kiếm nút, chế độ xem đồ thị và danh sách, thu phóng, khóa vị trí, toàn màn hình và làm mới. **Vừa khung đồ thị** hiển thị mọi nút. Nhấp vào tỷ lệ phần trăm để quay lại tỷ lệ dễ đọc. Kéo vùng vẽ (canvas) để di chuyển khung nhìn, chụm tay để thu phóng hoặc giữ Ctrl/Command trong khi cuộn chuột để thu phóng. Khi vùng vẽ đang được focus, các phím mũi tên dùng để di chuyển, `+` và `-` để thu phóng, `0` để căn vừa đồ thị và `1` để khôi phục góc nhìn dễ đọc. Bản đồ thu nhỏ (minimap) có phần lề bao quanh khung nhìn và xuất hiện khi vùng vẽ có đủ không gian, kể cả khi trình kiểm tra đang mở.

Kéo một thẻ để thay đổi vị trí của nó. Một thẻ đang được focus sẽ di chuyển bằng các phím mũi tên. Giữ Shift để di chuyển xa hơn. **Khóa vị trí nút** giúp ngăn việc di chuyển ngoài ý muốn. Vị trí đặt được lưu giữ qua các lần thăm dò và tải lại trên trình duyệt này cho dự án và stack đang chọn. **Sắp xếp lại nút** xóa các vị trí đã lưu đó và khôi phục bố cục thích ứng. Tìm kiếm hoặc chọn một nút sẽ đưa nút đó vào vùng nhìn ở tỷ lệ dễ đọc. Di chuyển thẻ chỉ thay đổi vị trí của nó trên bản đồ.

Các liên kết đã khai báo sử dụng các cổng riêng biệt và uốn vòng qua các thẻ nằm chắn giữa. Các phụ thuộc dùng chung sử dụng các đường dẫn tách biệt. Kết nối giữa các thẻ trong cùng một cột tận dụng khoảng trống bên cạnh chúng. Vùng vẽ rộng đặt các nhóm triển khai cạnh nhau. Màn hình hẹp hiển thị một cột. Chọn một nút để làm nổi bật các liên kết trực tiếp của nó hoặc chọn **Tập trung liên kết** để cô lập chúng. Mở **Kết nối** để xem bằng chứng đã ghi nhận. Nếu một thẻ che khuất đường nối, mối quan hệ của nó vẫn khả dụng trong danh sách này.

Chọn một nút sẽ mở trình kiểm tra bên cạnh đồ thị trên cửa sổ rộng và dạng hộp thoại trượt (modal sheet) trên cửa sổ hẹp. Các tab Prism cung cấp phần tổng quan, kết nối, cấu hình, chỉ số và nhật ký khả dụng. Lịch sử CPU/bộ nhớ cho các ứng dụng cục bộ lấy từ dịch vụ chỉ số, không phải từ các mẫu giả định khi ngăn kéo mở ra. Các số đo được cập nhật theo chu kỳ thăm dò; thay đổi phạm vi sẽ xóa lựa chọn cũ. Sức chứa máy chủ chưa xác định sẽ không được vẽ thành đồng hồ đo (gauge). Các điều khiển vòng đời cục bộ tuân theo quyền hạn của Console; các ứng dụng từ xa vẫn được quản lý thông qua stack sở hữu chúng.

### Container {#containers}

`/containers` trong không gian làm việc Omnitron hiển thị danh mục kiểm kê Docker của bộ điều khiển này, bao gồm cả các container thuộc tầng điều khiển và các container chưa được gán. Trong một dự án, **Tất cả stack** hiển thị các container cục bộ thuộc sở hữu của dự án đó và liên kết tới các stack từ xa của nó. Việc chọn một stack cục bộ sẽ thu hẹp bảng theo các nhãn sở hữu đã đăng ký của stack đó. **Tổng cục bộ** đếm số hàng trong phạm vi đó.

Chọn một stack từ xa hoặc stack cụm (cluster) sẽ hiển thị hạ tầng ở chế độ chỉ đọc được nhóm theo nút, với cùng các quan sát như trang chi tiết stack. Mỗi hàng khả dụng hiển thị dịch vụ và container, cùng với các cổng, vòng đời, tình trạng (health) và thiết lập được báo cáo. Một nút có thể báo cáo danh mục kiểm kê trống. Một danh mục kiểm kê không khả dụng sẽ hiển thị phạm vi phủ sóng của nó và mọi lý do được báo cáo. Mở rộng **Dịch vụ đã cấu hình** để kiểm tra các khai báo mà trạng thái lúc chạy vẫn chưa được quan sát.

Việc truy cập trực tiếp sẽ tải các vị trí stack còn thiếu thông qua kho dự án dùng chung. Các vị trí chưa rõ hiển thị trạng thái đang tải; các lần đọc thất bại giải thích nguyên nhân lỗi và cung cấp nút Thử lại. Trang không bao giờ coi siêu dữ liệu stack không khả dụng là bằng chứng cho thấy không có stack từ xa nào tồn tại. Thanh trạng thái đảm nhận việc làm mới liên tục và các trình đọc đồng thời dùng chung một yêu cầu.

Danh mục kiểm kê hiển thị trạng thái quan sát được, image, tình trạng, các cổng đã công bố và phạm vi. **Chưa báo cáo** không đồng nghĩa với tình trạng khỏe mạnh, và **Chưa sẵn sàng** kiểm tra đầu dò container gốc mới nhất (`probeIssue`) độc lập với tình trạng tổng hợp của Docker. Mở **Kiểm tra dung lượng** để kiểm tra phần dự phòng của volume trên máy chủ, giới hạn ghi MinIO (kèm cơ chế bảo vệ ảnh chụp hết hạn để không thể tái sử dụng các ước tính cũ) và các phần đặt trước theo lô lưu trữ đang hoạt động hoặc tạm dừng. Kiểm tra nhật ký trực tiếp từ một hàng. Các thao tác khởi động, dừng, xóa và tải nhật ký đều gắn chặt từng thay đổi với đúng Docker ID của container đã xem xét (`expectedContainerId`), hiển thị tiến trình trên container bị ảnh hưởng, đối soát các phản hồi chưa xác nhận qua các lần làm mới và ngăn chặn các hành động trùng lặp đồng thời để một cú nhấp chuột cũ không thể tác động lên container đã được tạo lại. Sau một yêu cầu vòng đời, Console làm mới danh mục kiểm kê quan sát được trước khi bật lại thao tác khác. Lỗi quá thời gian hoặc mất kết nối RPC đồng nghĩa với việc không có xác nhận: thao tác có thể đã hoàn tất. Console hiển thị sự không chắc chắn đó và không bao giờ tự động phát lại thay đổi. Nếu việc làm mới cũng thất bại, bảng sẽ giữ lại danh mục kiểm kê gần nhất kèm theo một lỗi đọc riêng; hãy kiểm tra trạng thái hiện tại trước khi thử lại. Các lỗi khác giữ nguyên lý do được báo cáo. Các thao tác vòng đời vẫn tuân theo vai trò và quyền sở hữu. Chỉ báo **Chỉ đọc** giải thích các hạn chế của cụm hoặc nền tảng; hãy focus vào đó để xem lý do.

### Triển khai {#deployments}

Mở **Deployments** trong workspace hệ thống để xem các lượt truyền tải (transfer) và các lần khởi chạy đã được ghi nhận trên khắp các dự án. Chọn một dự án hoặc stack để thu hẹp bảng dữ liệu. Một stack đã ghi nhận có chủ sở hữu xác định sẽ liên kết tới stack của dự án đó. Mở **Stacks** để kiểm tra trạng thái hiện tại của nó, **Releases** để chọn một bản dựng (build), hoặc **Audit** để xem toàn bộ lịch sử sự kiện.

Bảng mặc định hiển thị lần khởi chạy được ghi nhận gần nhất của mỗi stack, bao gồm nguồn, tác nhân thực hiện và bản phát hành (release) nếu được ghi nhận. Bảng này không chứng minh tiến trình nào đang chạy ở thời điểm hiện tại. Bảng ứng dụng kế thừa (legacy app) riêng biệt lưu giữ các bản ghi cũ hơn, vốn có nhãn phiên bản được yêu cầu và trạng thái thành công nhưng không xác lập một lượt triển khai artifact thực sự. Đường dẫn thay đổi dữ liệu (mutation) cũ của bảng này đã bị vô hiệu hóa cả trong RPC lẫn Console; hãy sử dụng quy trình release/stack để triển khai hoặc quay lại bản phát hành trước đó.

Các quan sát truyền tải (transfer observations) bám theo dự án và stack đã chọn, bao gồm cả các cấu hình được nhập (imported). Mỗi hàng hiển thị node, ứng dụng, giai đoạn cuối cùng và thông điệp chẩn đoán. **Transfer details** cung cấp ID thao tác, thời điểm quan sát và ID bản phát hành (nếu có). Một quan sát bị cũ (stale) hoặc bị gián đoạn sẽ hiển thị rằng trạng thái hoàn tất là chưa xác định. Các controller phiên bản trước có thể trả về các quan sát chưa được gán thuộc tính, những mục này có một danh sách mở rộng riêng. Trang chỉ yêu cầu những chế độ xem được cấp phép cho người dùng hiện tại. CLI cũng cung cấp các quan sát tương tự thông qua lệnh `omnitron stack progress`.

### Cảnh báo {#alerts}

Mở **Alerts** trên thanh điều hướng toàn cục để xem cảnh báo trên tất cả các workspace. Khi thanh trạng thái hiển thị số lượng cảnh báo đang kích hoạt (firing), hãy chọn vào đó để đi thẳng tới **Active Alerts** tại `/alerts#firing`. Thao tác này cũng hoạt động từ bên trong một workspace dự án. Liên kết trên thanh trạng thái yêu cầu quyền đọc tóm tắt cảnh báo, cảnh báo đang kích hoạt và các quy tắc.

Thông báo trên máy tính (desktop) và thông báo âm thanh sử dụng quyền đọc cảnh báo đang kích hoạt. Lần đọc thành công đầu tiên sẽ ghi nhận những gì đang kích hoạt sẵn. Các cảnh báo tiếp theo có mức độ nghiêm trọng bằng hoặc cao hơn mức đã chọn trong **Settings** có thể gửi thông báo cho bạn từ bất kỳ trang nào, kể cả tab chạy nền. Việc thu hồi quyền truy cập hoặc đăng xuất sẽ hủy bỏ các lượt đọc đang chờ xử lý. Một phiên được cấp phép mới sẽ bắt đầu với danh sách cảnh báo đang kích hoạt riêng của nó.

Danh sách đang kích hoạt hiển thị tối đa 100 cảnh báo kích hoạt gần nhất, kèm theo mức độ nghiêm trọng, thông điệp và thời điểm kích hoạt. Một cảnh báo đã được xác nhận (acknowledged) vẫn nằm trong danh sách cho đến khi được giải quyết. Nếu các cảnh báo đã tự giải tỏa trước khi bạn mở liên kết, phần này sẽ hiển thị rằng không có cảnh báo nào đang kích hoạt. Việc xác nhận cảnh báo và chỉnh sửa quy tắc của cảnh báo đó đều yêu cầu quyền tương ứng; các thao tác cập nhật và xóa quy tắc sẽ truyền kèm `expectedRevision` theo cơ chế lạc quan (optimistic) để các chỉnh sửa đồng thời thất bại một cách rõ ràng thay vì âm thầm ghi đè lên nhau.

Ngăn kéo **Notifications** hợp nhất (được xây dựng bằng `NotificationCenter` của Prism) kết hợp thông báo cảnh báo và thông báo luồng (flow) vào chung một nguồn cấp dữ liệu và đồng bộ hóa trạng thái đã đọc riêng tư theo từng tài khoản giữa các tab thông qua `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` và sự kiện đẩy `daemon.inbox_changed`. Các hộp thoại xem xét sử dụng `ReviewDialog` của Prism để tiêu đề và các hành động xác nhận luôn nằm trong tầm nhìn khi cuộn qua các danh sách kiểm kê dài.

### Các pipeline {#pipelines}

Mở **Pipelines** để chỉnh sửa các định nghĩa và **Runs** để kiểm tra các bước của một lượt chạy đã ghi nhận. Workspace đang chọn sẽ lọc các định nghĩa theo mục tiêu (target) hiện tại của chúng và lọc các lượt chạy theo mục tiêu đã lưu tại thời điểm tiếp nhận; bạn có thể tìm kiếm trực tiếp các lượt chạy và kiểm tra tên tự động hóa gốc của từng lượt chạy cùng với phạm vi mục tiêu của nó. Một định nghĩa có mục tiêu nằm trên nhiều stack sẽ xuất hiện trong từng workspace tương ứng. Một biên nhận kế thừa chỉ có thông tin dự án sẽ xuất hiện dưới mục **All stacks** của dự án đó. Các lượt đọc thất bại ở những trang sau sẽ giữ nguyên giá trị `page` hiện tại trong `AdminDataTable` để nút **Previous page** vẫn truy cập được.

**Cancel run** hiển thị cảnh báo trước khi hủy để nhắc nhở người vận hành rằng một tiến trình từ xa có thể vẫn tiếp tục chạy sau khi hủy và thao tác hủy không hoàn tác các thay đổi ở máy từ xa. Nếu phản hồi RPC của lệnh hủy bị mất hoặc thất bại, Console sẽ làm mới ID lượt chạy gốc và pipeline (không bao giờ tự động thử lại lệnh hủy) và hiển thị trạng thái quan sát được hoặc tình trạng không khả dụng kèm theo cảnh báo kiểm tra công việc từ xa trên node. Cả các hàng trong lịch sử lượt chạy (ngay cả khi không có quyền xem chi tiết) lẫn phần chi tiết lượt chạy đều hiển thị cảnh báo kiểm tra công việc từ xa đối với các lượt chạy có trạng thái `cancelling`, `cancelled` và `interrupted`. Các lượt chạy có bất kỳ bước nào báo cáo `remoteOutcome === 'unconfirmed'` sẽ hạ cấp xuống trạng thái cảnh báo, giữ lại chưa cấp các biên nhận xác nhận build và triển khai (hiển thị **Unconfirmed** trong hoạt động triển khai), loại trừ các bước build chưa xác nhận khỏi bước build hoàn tất gần nhất, và gắn nhãn kết quả cho từng bước (`· Script exited`, `· Remote command exited`, hoặc `· Remote command unconfirmed`). Từ một lượt chạy bị gián đoạn, hãy dùng **Inspect remote receipts** để kiểm tra mục tiêu hoặc **Continue remaining steps** để tiếp tục phần công việc đã xem xét. Việc đóng ngăn kéo chi tiết lượt chạy sẽ khôi phục tiêu điểm bàn phím (focus) về khung nhìn bảng lịch sử lượt chạy (hoặc ô tìm kiếm) khi cơ chế thăm dò nền (background polling) loại bỏ lượt chạy đó khỏi bộ lọc đang hoạt động, đồng thời bỏ qua hiệu ứng trượt khi `prefers-reduced-motion: reduce` được bật.

### Truy vết {#traces}

`/traces` là trình xem trace phân tán phạm vi hệ thống được hỗ trợ bởi `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` và `OmnitronTraces.getServiceMap`. Việc điều hướng từ `traceId` của một mục nhật ký (log) sẽ mở và tải trực tiếp các trace khớp trong một truy vấn duy nhất mà vẫn giữ nguyên ngữ cảnh điều hướng. Danh sách trace thăm dò `queryTraces` mỗi 15 giây (tạm dừng khi hộp thoại chi tiết trace đang mở, kèm khả năng làm mới thủ công qua nút trên thanh công cụ hoặc phím `R`).

Lọc danh sách trace gần đây (tối đa 50 trace khớp, phân trang 10 hàng mỗi trang thông qua `AdminDataTable`) theo **Service**, **Operation** và **Min duration (ms)**, hoặc đặt lại toàn bộ bộ lọc chỉ bằng một cú nhấp chuột. Chọn một hàng trace sẽ mở hộp thoại modal **Trace details** hiển thị **`TraceTimeline`**, cho biết dịch vụ, thao tác, thanh dòng thời gian tương đối, thời lượng và nhãn trạng thái `ok` / `error` của từng span. Phía trên danh sách, **Service map** mặc định được thu gọn sau nút bật/tắt; khi được mở rộng, mục này chạy chu kỳ thăm dò `getServiceMap` 15 giây riêng và lập bảng thống kê số lượt gọi từ nguồn tới đích, độ trễ trung bình và tỷ lệ phần trăm lỗi (được làm nổi bật bất cứ khi nào `row.errorRate > 0`).

### Các node {#nodes}

`/nodes` — danh sách kiểm kê node trong cụm máy chủ (fleet). Đối với mỗi node:
- Trạng thái, tên máy chủ (hostname), dấu thời gian lần cuối được nhìn thấy.
- Thanh thời gian hoạt động / uptime (90 ngày gồm các đoạn xanh lá/vàng/đỏ — được hỗ trợ bởi `getUptimeBar`).
- Thời điểm kiểm tra sức khỏe (health-check) được ghi nhận gần nhất được làm mới cùng với trạng thái node, độc lập với quá trình tổng hợp lịch sử vốn chậm hơn. Lượt đọc lịch sử không khả dụng sẽ giữ nguyên bằng chứng gần nhất và hiển thị cảnh báo.
- Kiểm tra kết nối SSH.
- Các hành động trên từng node: rút tải (drain), xóa, chỉnh sửa.
- Khi chỉnh sửa host, cổng SSH, người dùng hoặc phương thức xác thực của node, mọi bản nháp thông tin xác thực SSH đã nhập sẽ bị xóa và nút **Save** sẽ bị chặn cho đến khi một khóa trong danh sách hoặc mật khẩu được chọn tường minh cho đích đến mới; các khóa được phát hiện sẽ không bao giờ được tự động chọn. Việc đổi tên node vẫn giữ nguyên thông tin xác thực đã lưu. Thay thế một khóa được mã hóa đòi hỏi phải nhập mật khẩu cụm từ (passphrase) mới hoặc đánh dấu tường minh tùy chọn xóa passphrase đã lưu. Mất quyền truy cập khám phá khóa sẽ chỉ xóa các trường khóa và passphrase.
- **Diagnose** báo cáo mức độ tham gia cụm (cluster participation), các ứng dụng trên node không khỏe mạnh (cho hết hạn các kiểm tra sẵn sàng đã cũ thay vì hiển thị kết quả đạt cũ như thể còn hiệu lực hiện tại) và các thao tác tiếp nhận được quảng bá bởi backend đó; các bộ lọc node không khỏe mạnh vẫn giữ tiêu điểm khi điều tra chẩn đoán theo phạm vi. Thiếu bằng chứng tham gia từ một daemon cũ hơn sẽ được hiển thị là chưa xác định (unknown).

Trong **Nodes → Managed backend updates**, quản trị viên chọn bản dựng và thứ tự máy chủ. **Stage from controller catalog** phân phối một runtime đóng gói (sealed runtime) tương ứng tới từng máy chủ. Quá trình chuẩn bị trả về một liên kết ngay lập tức và hiển thị tiến độ kiểm định (qualification), bộ đếm thời gian trôi qua trực tiếp, các thẻ **Current at preflight** và `preflightSelectionRevision` trong mục **Owner and rollback details**. Hãy xem xét ứng viên, chủ sở hữu và mục tiêu khôi phục (rollback) của từng máy chủ trước khi chọn **Apply reviewed plan**. Các tham số URL `?rollout=` bị lặp hoặc trống sẽ bị từ chối kèm nút đặt lại **Latest rollout**; cơ chế bảo vệ `sessionStorage` theo từng tab + trạng thái đang xử lý (in-flight) sẽ chặn các cú nhấp lập kế hoạch/áp dụng trùng lặp trong khi đang đối chiếu, loại bỏ các biên nhận cũ hoặc thụt lùi (`discardSuperseded`), cung cấp các điều khiển **Check status** và **Follow request**, đồng thời tự động làm mới bảng node ngay khi một đợt triển khai đạt đến trạng thái kết thúc. Người xem có thể mở lại biên nhận để xem phần nào đã hoàn tất và quá trình thực thi dừng lại ở đâu. Xem [bàn giao cụm máy chủ (fleet handoff)](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) để biết cách chuẩn bị artifact, các lệnh CLI và quy trình khôi phục.

### Sao lưu {#backups}

Mở **Infrastructure → Backups** (`/backups`, phạm vi hệ thống) để kiểm tra mức độ bao phủ sao lưu, các bản ghi lưu trữ (archive) và biên nhận thao tác mà không thực hiện thay đổi dữ liệu. Trang này yêu cầu ít nhất một trong các quyền `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` hoặc `OmnitronBackups.listOperations`. Cả **Backups** (`/backups?tab=archives|operations`) và **Settings** (`/settings?tab=sessions|security|notifications`) đều hỗ trợ URL `?tab=` có thể đánh dấu trang, lịch sử Back/Forward của trình duyệt và cơ chế dự phòng theo quyền hạn; **Settings** tải các phiên đang hoạt động theo nhu cầu. Mỗi tab tải độc lập khi mở với nút **Refresh** thủ công và ẩn các hàng trước đó nếu lượt đọc thất bại:

- **Coverage** (`getBackupStatus`): cảnh báo tạm dừng tiếp nhận hoặc thao tác chưa được xác nhận, các lịch trình đã cấu hình (lần chạy tiếp theo, kết quả lần đạt gần nhất, số lượt thất bại, số lượng bị bỏ qua và bị loại trừ), các mục loại trừ theo lịch trình và phạm vi bao phủ theo từng stack.
- **Archives** (`listBackups`): bảng có thể tìm kiếm theo nguồn gốc (origin), cơ sở dữ liệu, bucket hoặc ID bản lưu trữ kèm ngày giờ UTC và kích thước, ghi chú rõ ràng các nguồn gốc chưa được ghi nhận từ phiên bản cũ và phạm vi đối tượng dữ liệu (object-body).
- **Operations** (`listOperations`): các biên nhận sao lưu/khôi phục đang chờ xử lý và đã được xem xét, bao gồm ID thao tác và trạng thái `Reviewed · outcome still unknown`.

Các bản ghi lưu trữ và tên lịch trình hiển thị được lấy từ chỉ mục của controller; chúng không xác minh khả năng truy cập đích đến hay chứng minh mức độ sẵn sàng khôi phục. Sử dụng [`omnitron backup`](./cli.md#backups) cho các thao tác thay đổi dữ liệu và khôi phục vận hành.

### Dự án {#projects}

`/projects` là sổ đăng ký dự án ở phạm vi hệ thống, được làm mới mỗi 15 giây khi tab đang hiển thị và được phản ánh qua bộ chuyển đổi không gian làm việc trên thanh tiêu đề. Bạn có thể tìm kiếm các dự án đã đăng ký theo tên hoặc đường dẫn; mỗi thẻ hiển thị tên hiển thị và mã định danh sổ đăng ký của dự án, số lượng stack đang hoạt động so với tổng số stack đã đăng ký (tách biệt nguồn cấu hình chính và nguồn cấu hình đã nhập), đường dẫn thư mục tuyệt đối, các stack đã bật và thời gian đã đăng ký; khi chọn thẻ, không gian làm việc của dự án đó sẽ được mở. Các thao tác chỉnh sửa đăng ký có cơ chế bảo vệ chống đánh giá dữ liệu cũ khi siêu dữ liệu dự án thay đổi đồng thời.

Các hành động khả dụng tuân theo quyền `OmnitronProject`:

- **Tạo dự án** (`reviewProjectCreation` và `createProject`) — khởi tạo khung dự án mẫu đã được xem xét.
- **Thêm dự án có sẵn** (`addProject`) — đăng ký một thư mục kho mã có sẵn chứa cấu hình Omnitron (sau khi xem trước bằng `omnitron init --existing --check`).
- **Nhập stack** (`importConfiguration`) — gắn các cấu hình stack trong thư mục con vào dự án đã chọn.
- **Cài đặt dự án** (`updateProject`) — cập nhật đường dẫn kho mã đã đăng ký và liệt kê các cấu hình stack được gắn kèm.
- **Xóa đăng ký** (`removeProject`) — hủy đăng ký dự án mà không xóa bất kỳ tệp hay tài nguyên được lưu giữ nào trên đĩa, đồng thời hiển thị các lý do chặn (bao gồm `runningStacks > 0`) khi thao tác xóa bị chặn.

### Hệ thống {#system}

Mở `/system` để kiểm tra máy chủ đang chạy một daemon. **Máy chủ (Host)** chọn daemon đang kết nối hoặc một node mesh đã đăng ký khi vai trò của bạn cho phép đọc từ xa. Node được chọn và tab chi tiết được lưu trong URL. Mỗi bản ghi chỉ số đều xác định máy chủ báo cáo, thời gian thu thập và thời lượng. **Live** thăm dò mỗi năm giây khi tab đang hiển thị. Hãy tạm dừng tính năng này để so sánh các con số hoặc dùng **Làm mới ảnh chụp hệ thống** để lấy một lần quan sát.

Trong Omnitron 0.4.15, **Kiểm tra lưu trữ** mở các chỉ số phần cứng khi máy chủ được chọn báo cáo lỗi. Trên tab **Lưu trữ**, trạng thái phần cứng và dung lượng hệ thống tệp vẫn hiển thị độc lập. Bạn có thể xem có bao nhiêu thành viên mirror đang đồng bộ ngay cả khi hệ thống tệp còn nhiều dung lượng trống. Xem [Chẩn đoán mirror bị suy giảm](diagnostics.md#host-storage-health).

Bộ điều khiển yêu cầu node được chọn cung cấp ảnh chụp của chính nó qua mesh đã xác thực. Cả hai đầu đều phải hỗ trợ thao tác đọc này. Nếu một node cũ hơn từ chối thông tin xác thực mesh, trang sẽ nêu tên node và quyền cần kiểm tra. Một người dùng có quyền xem có thể chọn node. Thông tin xác thực của node chỉ có thể trả lời cho chính máy chủ của nó.

Tải CPU, bộ nhớ đã cam kết, điểm gắn kết đầy nhất và thông lượng mạng dùng chung một phần tóm tắt gọn. **Tổng quan** bao gồm thời gian hoạt động của máy chủ và daemon, bộ nhớ tiến trình, bản dựng được báo cáo và tải theo từng lõi có thể mở rộng. **Lưu trữ** liệt kê tất cả các điểm gắn kết được báo cáo theo mức sử dụng kèm dung lượng khả dụng tính bằng byte. **Mạng** liệt kê các giao diện mạng ngoài được báo cáo với cả hai họ địa chỉ IP và tốc độ liên kết. Trên các peer đã cập nhật, tốc độ tổng hợp các giao diện ngoài đang hoạt động ngay khi có mẫu dữ liệu. Các peer cũ hơn báo cáo phạm vi lấy mẫu mạng ban đầu của chúng.

Một ảnh chụp một phần sẽ nêu tên từng bộ thu thập bị thiếu cùng lý do. Một peer không khả dụng sẽ giữ lại quan sát cuối cùng của chính nó kèm theo cảnh báo. Việc chuyển đổi máy chủ sẽ xóa chỉ số trước đó. Ảnh chụp cũ hơn 15 giây được đánh dấu là đã cũ. Đồng hồ từ xa chạy nhanh hơn 15 giây được báo cáo riêng. CLI và các agent có thể lấy cùng ảnh chụp đó bằng `omnitron --json system --node <id>`.

### Trình tạo bảng điều khiển {#dashboard-builder}

Mở `/dashboard-builder`, chọn một bảng điều khiển, rồi chọn **Chỉnh sửa bố cục**. **Thêm bảng** cho phép bạn chọn số lượng ứng dụng và tổng tài nguyên, lịch sử CPU hoặc bộ nhớ được lưu giữ, lỗi và lượt khởi động lại, runtime bộ điều khiển hoặc các cảnh báo đang kích hoạt. Đặt tiêu đề, độ rộng và tên ứng dụng chính xác tùy chọn. Một bảng ứng dụng sẽ theo dự án và stack đang chọn. Các bảng bộ điều khiển xác định rõ ràng phạm vi của chúng.

Sử dụng các tùy chọn của bảng để chỉnh sửa, di chuyển lên trước hoặc ra sau (bao gồm cả thao tác di chuyển trực tiếp bằng bàn phím có cơ chế chống xung đột với các chỉnh sửa bố cục đồng thời), hoặc xóa bảng đó. Các hành động này hoạt động được từ bàn phím. Các thẻ tự động sắp xếp thành một cột trên màn hình hẹp. Hành động **Dữ liệu** của biểu đồ sẽ mở chính xác các quan sát đằng sau biểu đồ đó. Biểu đồ lịch sử sử dụng các mẫu được lưu giữ với dấu thời gian gốc của chúng. Các mẫu bị thiếu sẽ để lại khoảng trống. Nguồn không khả dụng hoặc thiếu quyền sẽ hiển thị trên bảng bị ảnh hưởng. Một yêu cầu cảnh báo thất bại không thể bị biến thành số đếm bằng không.

Khi **Live** đang tạm dừng, việc chọn một nguồn dữ liệu hoặc cửa sổ lịch sử khác sẽ đọc dữ liệu đó một lần. **Làm mới** yêu cầu một lần quan sát khác.

**Tùy chọn bảng điều khiển → Cài đặt** thay đổi tên, khoảng thời gian làm mới và cửa sổ lịch sử. **Bảng điều khiển mới** tạo một bảng trống. **Nhân bản** tạo một bố cục độc lập. **Xuất bố cục** và **Nhập bố cục** truyền tệp JSON có phiên bản giữa các trình duyệt. Thao tác nhập sẽ xác thực bố cục và tạo một bảng điều khiển riêng biệt. Các chỉnh sửa bố cục được lưu trong trình duyệt này. Nếu bộ lưu trữ từ chối thao tác ghi, hãy xuất bố cục phiên làm việc trước khi đóng. Tài liệu chứa các định nghĩa bảng và bộ lọc. Các số đo và quyền hạn đến từ Console tiếp nhận.

### Cài đặt {#settings}

`/settings` sử dụng bốn tab Prism cho tài khoản đã đăng nhập và các tùy chọn cảnh báo cục bộ trên trình duyệt:

- **Chung** — hiển thị hồ sơ tài khoản hiện tại (tên người dùng, tên hiển thị, vai trò, ID người dùng) cùng với thẻ **Backend runtime** (`BackendRuntimeCard`).
- **Bảo mật** — tự đổi mật khẩu được xác thực phía client bằng `consolePasswordError` trước khi gọi `OmnitronAuth.changePassword`.
- **Phiên** — liệt kê các phiên đang hoạt động từ `OmnitronAuth.getActiveSessions`, đánh dấu phiên `current`, thu hồi từng phiên không phải phiên hiện tại qua `OmnitronAuth.signOut` và cung cấp nút **Thu hồi tất cả phiên khác** khi có nhiều hơn một phiên khác đang hoạt động.
- **Thông báo** — các công tắc bật/tắt cục bộ trên trình duyệt (`localStorage`) cho thông báo trên màn hình (yêu cầu quyền `Notification` của trình duyệt khi bật), cảnh báo âm thanh và ngưỡng mức độ nghiêm trọng tối thiểu (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

Lựa chọn giao diện (**Sáng**, **Tối**, **Dùng giao diện hệ thống**) nằm trong menu **Tài khoản** trên thanh tiêu đề thay vì một tab Cài đặt riêng.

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

Access token được lưu trong `sessionStorage` dưới khóa `omnitron_token` (thông qua `SessionTokenStorage` của Prism). Thao tác đăng xuất sẽ xóa khóa đó và gọi `OmnitronAuth.signOut({ sessionId })`. Các phương thức `signIn`, `validateToken`, `validateSession`, `refreshSession` và `signOut` khai báo quyền truy cập truyền tải ẩn danh. Session ID vẫn là thông tin xác thực dạng bearer; thao tác đăng xuất đã xác thực còn kiểm tra thêm quyền sở hữu.

## RBAC trong giao diện người dùng {#rbac-in-the-ui}

Ứng dụng web sử dụng ba vai trò người dùng của daemon (`viewer`, `operator`, `admin`) thông qua `OmnitronAccess.describe()`. Phản hồi được xây dựng từ các decorator RPC đang hoạt động và các quy tắc phân quyền. Không có ma trận vai trò nào được duy trì độc lập trên trình duyệt.

| Bề mặt | Hành vi |
| --- | --- |
| Điều hướng và các trang được bảo vệ | Chỉ hiển thị khi phương thức đọc nền tảng được cấp quyền (`/audit` yêu cầu cả `OmnitronAudit.available` và `OmnitronAudit.list`; `/pipelines` của dự án yêu cầu `OmnitronPipelines.listWorkspace`; `/backups` yêu cầu bất kỳ quyền đọc `OmnitronBackups` nào) |
| Các điều khiển thay đổi dữ liệu và hộp thoại | Ẩn khi năng lực RPC tương ứng không có |
| Access | Hiển thị các quyền phương thức của tài khoản hiện tại; các điều khiển tài khoản quản trị viên yêu cầu quyền riêng của chúng |
| Không gian làm việc SSH | Chỉ dành cho quản trị viên, có kiểm tra phiên trực tiếp và quyền sở hữu trên mọi thao tác |
| Settings | Tùy chọn tài khoản/phiên hiện tại và thay đổi mật khẩu |

`useAccess()` và `Can` tiêu thụ các năng lực `service.method` có kiểu; `AccessBoundary` sử dụng điểm vào xác thực chỉ-bảo-vệ của Prism. Việc xác minh bị thiếu hoặc thất bại sẽ không cấp bất kỳ quyền nào. Daemon thực thi độc lập mọi yêu cầu. Xem [Quyền truy cập Console](./access.md) để biết các giới hạn và điểm mở rộng.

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

Các kênh được xác thực dựa trên `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'`, v.v. — các tên không xác định trả về `400 Bad Request`), và `unsubscribe()` không nhận tham số vì nó giải phóng đăng ký của peer đang gọi. Console sử dụng hai giao thức truyền tải cho một API Netron. Các lời gọi có kiểu như `OmnitronLogs.queryLogs` và `OmnitronNodes.getKernelRollout` sử dụng giao thức truyền tải HTTP dưới `/netron/` (phân biệt giữa rớt kết nối truyền tải mơ hồ với lỗi đã xác nhận bằng `isLostRpcAcknowledgement` từ `@omnitron-dev/omnitron/dto/services`). Các sự kiện đẩy sử dụng giao thức truyền tải WebSocket tại `/ws`. Trình duyệt xác thực peer Netron của nó và đăng ký qua `OmnitronEvents`.

Ứng dụng web đăng ký thông qua một `DaemonWsClient` duy nhất (`src/netron/ws-client.ts`) cấp dữ liệu cho kho lưu trữ thời gian thực dùng chung. Thanh trạng thái giữ một đăng ký xuyên suốt Console đã xác thực, bao gồm cả khi vào trực tiếp Access, Files hoặc Terminal. Các đăng ký của trang dùng chung cùng một kết nối; việc rời khỏi một trang không ngắt kết nối thanh trạng thái.

**Live** có nghĩa là cả xác thực và đăng ký sự kiện đều đã thành công. **Polling** có nghĩa là cơ chế đẩy không khả dụng và cơ chế thăm dò giới hạn đang cung cấp các bản cập nhật. Việc giải phóng consumer cuối cùng sẽ đặt lại trạng thái kết nối ngay lập tức; một trang đã kết nối trước đó không thể để lại chỉ báo Live bị cũ. Đăng xuất và các phiên bị thu hồi sẽ đóng các đăng ký của chúng. Các quy tắc này áp dụng cho mọi vai trò được cấp quyền.

## Chế độ build / chạy {#build--run-modes}

### Chế độ dev {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

RPC client sử dụng `baseUrl` tương đối, vì vậy máy chủ dev Vite
proxy các yêu cầu tới daemon cho nó (xem `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP của daemon) và `/ws` → transport WebSocket
Netron của daemon trên cổng `:9802`. Daemon phải đang chạy sẵn (`omnitron up`).

Máy chủ dev được đặt có chủ đích ở cổng `9810`, nằm ngoài dải `9800`–`9803`.
Trước đây nó từng yêu cầu cổng `9802` — chính là cổng WebSocket của daemon — nên không thể khởi động khi daemon mà nó kết nối tới đang chạy, và proxy `/ws` của chính nó lại trỏ ngược về chính nó. Hãy đăng nhập bằng cùng tài khoản bạn sử dụng trên bản build production — migration `001_initial_schema` tạo sẵn một người dùng `admin` duy nhất với mật khẩu `admin` ở lần khởi động daemon đầu tiên, và mật khẩu này phải được đổi qua Cài đặt → Bảo mật trước khi mở truy cập ra bên ngoài. Quá trình khởi động Console sẽ fallback về loopback chừng nào thông tin đăng nhập mặc định này còn hiệu lực. Một master sẽ từ chối đăng ký TCP/HTTP/WebSocket công khai cho đến khi bước kiểm tra thông tin xác thực xác nhận mật khẩu mặc định không còn được chấp nhận; nếu bước kiểm tra không khả dụng thì việc công bố cũng bị từ chối.

### Bản build production {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Bundle đã biên dịch nằm trong `webapp/dist/`. Nó **không** được phục vụ trực tiếp bởi daemon — `omnitron webapp start` sẽ khởi chạy một container `omnitron-nginx` mount thư mục `dist/`, phục vụ trên cổng `:9800`, đồng thời reverse-proxy `/netron/*` tới HTTP listener của daemon (`:9801`) và `/ws` tới transport WebSocket của nó (`:9802`).

Một container nginx đang chạy có thể đọc trực tiếp thư mục này. Để kiểm thử trong khi Console đang phục vụ lưu lượng thực tế, hãy sử dụng [bản build tách biệt](#publishing-console-updates) từ thư mục gốc của repo Omni. Thư mục đầu ra bắt buộc phải là thư mục mới.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Hãy kích hoạt backend và frontend cùng lúc khi một thay đổi có bổ sung các dịch vụ RPC.
`OmnitronAccess` và `OmnitronTerminal` được đăng ký trong quá trình khởi động master;
việc chỉ sao chép tài nguyên trình duyệt sẽ không thể kích hoạt chúng. Hãy lên kế hoạch khởi động lại daemon xoay quanh các workload đang được giám sát, xác minh các dịch vụ mới qua CLI, rồi mới chuyển đổi các tài nguyên được phục vụ. Giữ lại bản frontend trước đó để phục vụ rollback.

Trước khi khởi động lại, hãy ghi lại trạng thái của từng ứng dụng và trạng thái tiến trình con, không chỉ dựa vào tổng số lượng đang online. Kiểm tra xem các tệp thực thi native vẫn tồn tại hay không, đồ thị phụ thuộc đã cài đặt có phân giải đúng thực thể Titan dự kiến hay không, và các kiểm tra runtime bất biến đều đạt. Các tiến trình chạy lâu có thể vẫn duy trì trạng thái khỏe mạnh ngay cả sau khi các phụ thuộc trên đĩa của chúng đã trở nên không tương thích với một lần khởi động mới.

Hãy bảo toàn backend, frontend, cấu hình, snapshot cơ sở dữ liệu nhất quán, các lockfile và các artifact phụ thuộc thực tế trước đó. Chỉ riêng mã nguồn ở một revision hoặc một manifest chứa hash không thể tái tạo lại một runtime liên kết phát triển chưa được lưu trữ. Đừng thay thế mã hash toàn vẹn cũ của một thử nghiệm để nạp các phụ thuộc mới; hãy đăng ký một nhánh kế tiếp riêng biệt và giữ lại các kết quả trước đó của nó.

Sau khi kích hoạt, hãy xác minh quyền hiệu lực bằng `omnitron access show`,
so sánh từng tiến trình đã chạy trước đó với mốc cơ sở, và kiểm tra tình trạng sức khỏe của ứng dụng bên cạnh trạng thái tiến trình. Kiểm thử các chế độ xem của admin, operator và viewer, thao tác thu hồi phiên và một kết nối SSH được xác minh độc lập. Xác minh rằng các thay đổi về độ tin cậy và sự kiện vòng đời terminal xuất hiện trong Audit. Xóa các tài khoản kiểm thử tạm thời và đóng các shell kiểm thử sau khi xác minh xong.

### Mở ứng dụng web {#open-the-webapp}

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron webapp build` | Biên dịch bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Khởi chạy container `omnitron-nginx` phục vụ static + gateway (`-f`/`--force` sẽ tạo lại container) |
| `omnitron webapp stop` | Dừng và xóa container nginx |
| `omnitron webapp status` | Báo cáo xem container console có đang chạy / khỏe mạnh hay không |
| `omnitron webapp open` | Mở ứng dụng web đang chạy trong trình duyệt hệ thống (khởi chạy trước nếu đang dừng) |

Tất cả các lệnh vòng đời của Console đều hỗ trợ `--json` với một kết quả có cấu trúc duy nhất và không có văn bản mô tả tiến trình. Một bước tiếp theo bị lỗi sau khi khởi động thành công được báo cáo là `outcome: "applied"`, thay vì ngụ ý rằng Console đã bị dừng trở lại.
Sử dụng `omnitron --json webapp status` để kiểm tra trạng thái container quan sát được;
xem [Đầu ra CLI và kết quả vòng đời](./cli.md#webapp-console-ui).


## Bộ chuyển đổi dự án {#project-switcher}

Thanh tiêu đề hiển thị workspace được định danh bởi URL hiện tại. Sử dụng menu workspace để truy cập lại một dự án. Việc mở liên kết tới một dự án khác sẽ đưa bạn tới thực thể sở hữu tài nguyên đó, ngay cả khi mở trong tab mới. Nút Back của trình duyệt sẽ quay lại địa chỉ trước đó cùng bộ lọc stack của nó.

## Dữ liệu trống và không khả dụng {#empty--error-states}

Một danh mục kiểm kê đã hoàn tất nhưng có số lượng mục bằng 0 sẽ hiển thị trạng thái trống. Lỗi đọc ban đầu sẽ hiển thị thông báo lỗi kèm hành động thử lại. Khi một lần làm mới thất bại sau một lần thành công trước đó, các trang giữ lại dữ liệu quan sát gần nhất sẽ gắn nhãn dữ liệu đó là đã cũ.
Việc bị từ chối quyền truy cập sẽ xóa các giá trị được bảo vệ trong chế độ xem bị ảnh hưởng. Một phản hồi đến muộn từ chế độ xem trước đó không thể điền lại dữ liệu vào đó. Hãy kiểm tra workspace hiện tại và quyền hạn trước khi thử lại.

## Đặc điểm hiệu năng {#performance-characteristics}

- **Tách mã nguồn (Code-splitting)** — mỗi trang được bọc bằng `React.lazy`.
- **HMR** — Vite + SWC; tức thì trong môi trường dev.
- **Polling + đẩy sự kiện (push)** — các trang poll daemon theo chu kỳ và
  `zustand` realtime store dùng chung sẽ áp dụng các sự kiện được đẩy xuống; không dùng
  lớp cache TanStack/React Query. `usePolledResource` và
  `usePollingEffect` gắn việc polling trong `useLayoutEffect` (chỉ cập nhật các callback ref
  sau các lần render đã commit) để React `<Suspense>` ngắt bộ đếm thời gian và
  tạm dừng các lượt đọc nền khi một chế độ xem bị tạm ngừng hoặc ẩn, đồng thời các trình đọc danh mục đã mount vẫn sẵn sàng trong các lượt poll ở pha layout.
- **WebSocket** cho các subscriber của `OmnitronEvents` — một
  socket `DaemonWsClient` trên mỗi tab.

## Thêm trang mới {#adding-a-new-page}

1. Đặt trang trong `src/pages/` và đăng ký lazy route của nó trong `src/routes/index.tsx`.
2. Khai báo phạm vi hệ thống hoặc dự án của trang, các quyền RPC yêu cầu và hỗ trợ lọc stack trong `src/routes/navigation.tsx`. Thanh bên, command palette và route guard đều đọc cùng một định nghĩa này. Sử dụng trình tạo URL workspace dùng chung cho các liên kết tới tài nguyên.
3. Đọc dữ liệu thông qua dịch vụ Netron có kiểu tĩnh trong `src/netron/client.ts`. Tái sử dụng danh mục dùng chung cho dữ liệu dự án và `usePolledResource` cho các lượt đọc được làm mới độc lập.
4. Kiểm thử việc truy cập trực tiếp, chuyển đổi workspace và vai trò có ít đặc quyền nhất được phép sử dụng trang.

## Các anti-pattern {#anti-patterns}

- **Lưu bí mật trong `localStorage`.** Chỉ sử dụng token xác thực;
  đối với các bí mật thực sự, `OmnitronSecrets` của daemon mới là nơi phù hợp.
- **Polling thay vì đăng ký nhận sự kiện.** Khi `OmnitronEvents`
  đã phát ra sự kiện thay đổi, hãy dùng nó — giúp tiết kiệm cho daemon rất nhiều
  vòng khứ hồi RPC.
- **Đi vòng qua `AuthGuard`.** Mọi route được bảo vệ phải nằm
  bên dưới wrapper `<AuthGuard>`; việc kiểm tra xác thực rời rạc theo từng trang
  dễ bị lệch chuẩn.
- **Gọi trực tiếp daemon bằng `fetch`.** Hãy sử dụng các proxy dịch vụ có kiểu tĩnh từ `src/netron/client.ts` — chúng mang sẵn bearer token và cung cấp kiểu dữ liệu đầu-cuối từ các DTO của daemon.

## Quản trị SSH và vai trò {#ssh-and-role-administration}

[Không gian làm việc SSH](./terminal.md) cung cấp các tab terminal độc lập, chế độ chia khung nhìn, tìm kiếm, xem xét nội dung dán và vòng đời CLI/backend dùng chung thông qua Xec. Nó được tải lười và giữ trạng thái đã mount xuyên suốt quá trình điều hướng sau lần sử dụng đầu tiên.

[Quyền truy cập](./access.md) hiển thị chính sách của daemon đang chạy cho mọi vai trò người dùng. Quản trị viên có thể tạo tài khoản, thay đổi vai trò và thu hồi phiên. Các thay đổi tài khoản và các dòng kiểm toán tương ứng của chúng được commit cùng nhau; các truy vấn danh bạ tài khoản không bao giờ trả về hash mật khẩu hoặc bí mật xác thực hai yếu tố.

## Điều hướng gọn nhẹ và cuộn trang {#compact-navigation-and-scrolling}

Các trang của Console sử dụng một chuỗi breadcrumb duy nhất để xác định vị trí và điều hướng. Một tiêu đề cấp một ẩn cùng với tiêu đề tab của trình duyệt giữ lại tên trang nhằm đảm bảo khả năng truy cập. Các mục breadcrumb cha sử dụng định tuyến phía client, vì vậy việc điều hướng giữa các phần vẫn giữ nguyên các không gian làm việc đã gắn kết và các phiên SSH của chúng. Các tác vụ của trang vẫn nằm cạnh chuỗi breadcrumb; các tiêu đề nội dung vẫn dùng để nhận diện các thẻ và các mục con.

Mục thanh bên đang hoạt động xác định phần sở hữu tài nguyên đang mở. Các breadcrumb cha liên kết đến các danh mục kiểm kê mà người vận hành có thể đọc. Nút Quay lại của trình duyệt khôi phục trang giới thiệu trước đó cùng với không gian làm việc và bộ lọc ban đầu của nó.

Khung ứng dụng chiếm toàn bộ khung nhìn khả dụng. Phần đầu trang, điều hướng và thanh trạng thái nằm gọn trong cửa sổ, trong khi các trang thông thường cuộn trong vùng nội dung chính. Các khung SSH và canvas cấu trúc liên kết tự quản lý việc cuộn bên trong của riêng chúng. Thanh trạng thái ẩn dần các chi tiết phụ trên màn hình hẹp nhưng vẫn giữ lại trạng thái kết nối và tình trạng ứng dụng. Các token chủ đề của Prism cung cấp màu nền, chữ, con trỏ và vùng chọn cho terminal.


### Phản hồi cho các thao tác {#feedback-for-operations}

Tác vụ do người dùng kích hoạt sẽ phản hồi ngay lập tức tại vị trí thực hiện thao tác. Thành phần dùng chung
`OperationStatus` của Console hiển thị tên thao tác, ngữ cảnh liên quan và thời gian chờ đã
trôi qua; các nút tải của MUI ngăn chặn việc gửi lặp lại. Sau mười giây, trạng thái
sẽ thông báo rõ rằng hệ thống vẫn đang chờ xác nhận. Đây là các chỉ báo chờ, không
phải ước tính tiến độ. Trình đọc màn hình nhận trạng thái thao tác mà không đọc cập nhật
mỗi giây; các tùy chọn giảm chuyển động được tôn trọng.

Việc kết nối/đóng SSH, mở và lưu tệp, điều khiển truyền tải, thay đổi tài khoản và
vai trò, nhập stack, đọc/lập kế hoạch/thay đổi topology, lưu định nghĩa tự động hóa,
dọn dẹp bản phát hành và làm mới node thủ công đều sử dụng cơ chế phản hồi này. Lỗi
vẫn hiển thị ngay trong hộp thoại hoặc không gian làm việc nơi thao tác được yêu cầu. Các thao tác ghi không được
tự động thử lại. Thời gian chờ yêu cầu không được mô tả là bằng chứng cho thấy
thao tác từ xa đã thất bại hoặc bị hủy.

Trong quá trình làm mới ngầm, chế độ xem hiện tại đã được cấp quyền có thể giữ lại kết quả đọc
thành công gần nhất. Thao tác làm mới tường minh sẽ hiển thị trạng thái chờ riêng. Các tiến trình truyền tải
giữ nguyên tiến độ byte/tệp từ daemon; một lượt tải lên đang chờ phát hành
không có nghĩa là đã hoàn tất chỉ vì toàn bộ byte đã được truyền xong.

Quy ước thiết kế cho mọi hành động mới đều giống nhau: xác nhận tiếp nhận ngay lập tức,
trạng thái chờ trung thực, kết quả đã xác nhận hoặc lỗi có thể xử lý được, và chi tiết
khi cần. Giữ phản hồi chính ngay bên cạnh điều khiển khởi tạo; tránh lặp lại
banner và hộp thoại. Trạng thái hoàn tất không xác định là một trạng thái riêng biệt, tuyệt đối không phải là thành công hay
tỷ lệ phần trăm giả tạo. Tiêu điểm bàn phím và thông báo trạng thái hỗ trợ tiếp cận là
một phần của hành động, không phải một chế độ tương tác bổ sung.

CLI và các agent phải nhận được cùng các nhóm kết quả và ID chẩn đoán như
Console. Trong HTTP RPC, các mã lỗi số ổn định phân biệt rõ quyền truy cập bị từ chối (403), mất
danh tính (401), xung đột (409) và cơ quan xác thực không khả dụng (503). Cả biểu tượng xoay chờ
lẫn chuỗi lỗi tiếng Anh đều không phải là giao ước tự động hóa.

### Đọc một sự kiện nhật ký đã mở rộng {#reading-an-expanded-log-event}

Một sự kiện được mở rộng sẽ nối tiếp hàng đã chọn trên cùng một bề mặt, với điểm nhấn hẹp theo mức độ
và ngữ cảnh được căn chỉnh, ngăn cách bởi các đường phân cách mảnh. Thông điệp nhiều dòng vẫn giữ nguyên
ngắt dòng và các chuỗi dài tự xuống dòng bên trong khung nhìn. Trên cửa sổ hẹp,
thông điệp được chuyển xuống bên dưới thời gian, ứng dụng và mức độ, còn các trường siêu dữ liệu xếp chồng lên nhau.

Nhấn **Enter** hoặc **Space** trên hàng để mở rộng nó. Nhấn **Escape** để thu gọn sự kiện và
trả tiêu điểm về nút mở rộng. Các trường ứng dụng, thời gian sự kiện và thời gian thu thập,
luồng nguồn, trace và nhãn vẫn đọc được mà không cần mở thẻ JSON.
**Sự kiện thô** (**Raw event**) hiển thị toàn bộ bản ghi gốc, bao gồm thứ tự thu thập
và siêu dữ liệu biên nhận. **Sao chép JSON** (**Copy JSON**) sao chép bản ghi đó và báo lỗi clipboard
kèm phương án dự phòng là văn bản có thể chọn.

### Bảng, bộ lọc và lớp phủ {#tables-filters-and-overlays}

Các thành phần dùng chung `Table` và `AdminDataTable` của Prism chứa phần cuộn ngang bên trong
`TableViewport`. Đưa tiêu điểm vào một vùng bảng có tên để cuộn bằng bàn phím; các hàng có
`onRowClick` cũng chấp nhận phím Enter và Space mà không chặn các liên kết hay
nút lồng bên trong. Phần phân trang nằm bên ngoài các hàng cuộn và tự sắp xếp lại khi vùng chứa
hẹp. `maxHeight` giới hạn chiều cao của các hàng, không giới hạn phần phân trang. Console cấp cho
các bảng vận hành rộng một chiều rộng tối thiểu dễ đọc thay vì nén các
cột của chúng vào vừa cửa sổ.

Nhật ký kiểm toán (Audit) là lịch sử chỉ dành cho quản trị viên ghi lại các hành động trên control-plane xuyên suốt các dự án;
bộ chọn không gian làm việc không thu hẹp phạm vi của nó. Các bộ lọc tài nguyên, hành động và tác nhân
được hiển thị tường minh. Mỗi hàng hiển thị ngắn gọn dấu thời gian, hành động, kết quả và tác nhân.
Mở rộng hàng bằng cách nhấp chuột, nhấn Enter hoặc Space để đọc chính xác thời gian, tài nguyên, nguồn gốc và
chi tiết có cấu trúc thông qua cùng trình kết xuất trường như nhật ký ứng dụng. Escape
thu gọn phần chi tiết. Các mã định danh dài tự xuống dòng trong hàng.

Các huy hiệu tác nhân giữ nguyên sự phân biệt giữa **Local client** (`omnitron-local`,
CLI hoặc MCP được cấp quyền qua Unix socket riêng), **System** (hành động của chính
daemon), **Service** (một thực thể control-plane khác) và **User** (một tài khoản
Console). Toàn bộ danh tính được lưu trữ vẫn có sẵn trong phần chi tiết; huy hiệu không
tự bịa ra tên người dùng hay gộp các thực thể khác nhau.

**Tải cũ hơn** (**Load older**) đóng băng trang đang hiển thị và theo dõi ID của mục cuối cùng.
Máy chủ sắp xếp các dấu thời gian trùng nhau theo ID và so sánh dấu thời gian bên trong PostgreSQL,
nhờ đó độ chính xác dấu thời gian thấp hơn của JavaScript không thể làm bỏ sót bản ghi. **Tiếp tục** (**Resume**) hoặc
**Làm mới** (**Refresh**) quay lại trang mới nhất. Con trỏ đã bị xóa yêu cầu phải làm mới;
lịch sử không khả dụng không được thể hiện như một dấu vết trống rỗng bình thường. Chi tiết có cấu trúc
được giới hạn kích thước và thông tin xác thực được ẩn bớt khi cả ghi lẫn đọc,
bao gồm các mảng lồng nhau từ các bản ghi cũ hơn. Các phần giữ chỗ `[object]` trong lịch sử
không thể khôi phục thông tin chưa từng được lưu trữ.

Mục Quyền truy cập (Access) sử dụng menu tác vụ tài khoản gọn nhẹ, bảng tham chiếu vai trò có thể thu gọn và
ô tìm kiếm quyền có thể xóa nhanh cùng trạng thái không khớp tường minh. Các quyền vẫn tiếp tục
đến từ daemon; việc sắp xếp lại giao diện không làm thay đổi chính sách.

Các biểu mẫu và menu kế thừa các phần ghi đè MUI của Prism. Hộp thoại lấp đầy các khung nhìn nhỏ bằng
`100dvh`; nội dung của chúng cuộn được trong khi các nút hành động vẫn dễ tiếp cận. Các nhãn menu
dài tự xuống dòng, các cặp trường biểu mẫu xếp chồng trên cửa sổ nhỏ, và các tác vụ tài khoản phụ
trả tiêu điểm bàn phím về phần tử kích hoạt khi đóng lại. Mở hộp thoại xác nhận để
xem xét thao tác; chỉ riêng việc mở một menu hay biểu mẫu sẽ không thực thi thao tác đó.

Bộ chọn không gian làm việc sử dụng cùng menu MUI và khoảng cách Prism như các tác vụ hàng,
điều khiển Select và menu ngữ cảnh. Các nhóm menu có khoảng cách đường phân cách đối xứng,
và menu cuộn trong khung nhìn như một vùng điều khiển bàn phím duy nhất. Các phím mũi tên
di chuyển giữa các mục; Home/End đi tới hai đầu danh sách. **Thêm dự án** (**Add project**) mở
biểu mẫu đăng ký hiện có và chỉ được cung cấp khi có quyền `OmnitronProject.addProject`; việc mở
biểu mẫu không đăng ký bất kỳ thứ gì.

Chạy toàn bộ các bài kiểm thử Console bằng lệnh `pnpm --dir apps/omnitron/webapp test`. Lệnh này
bao gồm cả các bài kiểm thử trong `test/webapp` và các bài kiểm thử đặt cùng vị trí trong `webapp/src` sử dụng cùng các bí danh
như bộ kiểm thử của gói, bao gồm các điểm kết nối node topology thực tế.

Console truyền `omnitronTheme` dùng chung từ Prism vào `PrismProvider`. Chủ đề này cung cấp các bề mặt sáng và tối, hình học thành phần và các trạng thái tương tác.

## Không gian làm việc tự động hóa {#automation-workspace}

Quản trị viên sử dụng **Pipelines** để chỉnh sửa các phụ thuộc tác vụ, chọn đích thực thi và xem xét định nghĩa chính xác trước khi bắt đầu một lượt chạy. Mở một lượt chạy đã ghi nhận để kiểm tra các bước và đầu ra của nó. [Thực thi và khôi phục pipeline](./automation.md)

**Flows** kết nối các nguồn, quyết định và đầu ra. Quản trị viên có thể kiểm thử một sự kiện mẫu và kiểm tra hiệu ứng đề xuất trước khi kích hoạt đồ thị trong không gian làm việc đã chọn. [Xây dựng luồng sự kiện](./flows.md)

**Agent Studio** kết nối người vận hành với một nhóm thông qua các trình kết nối gói đăng ký cục bộ. Trong không gian làm việc hệ thống, một cuộc phỏng vấn có thể đề xuất mẫu khởi tạo dự án. Trong không gian làm việc của dự án, cuộc hội thoại thuộc về dự án đó và có thể được giới hạn trong một stack. Bản nháp, tệp đính kèm và các tin nhắn đang chờ gửi vẫn được cô lập với cuộc hội thoại ban đầu của chúng, và các ID đích truy vấn trùng lặp sẽ bị từ chối. Người vận hành xem xét đề xuất. Việc tạo tệp và triển khai sử dụng quyền hạn và quy trình phê duyệt của các dịch vụ tương ứng. [Thử Agent Studio](./studio.md#try-agent-studio)

## Cấu hình theo dõi {#watch-configuration}

Việc bật lại chế độ theo dõi sử dụng cấu hình khởi động hoặc tải lại được chấp nhận gần nhất của daemon, bao gồm cả cấu hình được chọn từ một dự án đã đăng ký. Nó không tự tìm kiếm lại một cấu hình không liên quan từ thư mục làm việc của bên gọi. Các trình theo dõi bản dựng cho ứng dụng đã đăng ký xuất hiện trong cùng trạng thái theo dõi với các trình theo dõi tệp cổ điển.

Các thao tác đọc định nghĩa, dựng bản đầu tiên và dựng lại khi theo dõi đều phân giải nhãn nguồn trình biên dịch
và thông tin chẩn đoán tương đối theo điểm vào nguồn. Chúng không phụ thuộc vào
thư mục làm việc của tiến trình bộ điều khiển. Mã nguồn gói trong workspace được biên dịch
theo cùng chính sách phân giải; các gói đã cài đặt vẫn giữ nguyên danh tính
phụ thuộc runtime của chúng.


## Không gian làm việc tệp {#file-workspace}

[Tệp](./files.md) cung cấp hai vị trí node độc lập theo dạng tab, khả năng chỉnh sửa văn bản có kiểm tra phiên bản và sao chép bền vững giữa các node. Các tab của Prism và khung nhìn bảng dùng chung khung ứng dụng Console; CodeMirror chỉ được tải khi một tài liệu được mở. Các cửa sổ hẹp vẫn giữ cả hai bảng điều khiển thông qua nút chuyển A/B. Đường dẫn xuất mặc định là `/`, bị giới hạn bởi quyền quản trị viên và tài khoản hệ điều hành của daemon; cấu hình node có thể giới hạn thư mục gốc, đặt ở chế độ chỉ đọc hoặc vô hiệu hóa truy cập. Khi chọn một thư mục, giao diện hiển thị rõ các chế độ tệp lưu trữ và đóng gói-khôi phục, với các định dạng được thăm dò trên các node đã chọn. Tiến trình truyền tải phân biệt rõ các giai đoạn chụp nhanh, mã hóa, byte mạng, khôi phục và phát hành chưa hoàn tất; các lỗi dọn dẹp vẫn giữ một tác vụ thử lại riêng biệt.


## Giao ước API dùng chung {#shared-api-contracts}

Console và CLI dùng chung các giao ước truyền tải được xuất bởi `@omnitron-dev/omnitron/dto/services`, cùng với các giao ước khởi chạy dịch vụ nội bộ tách biệt (`InternalServicePlan`, `InternalGroupPin`, `InternalProcessPin` trong `shared/dto/internal-service.ts`). Phạm vi sao lưu, truy vấn kiểm toán, tình trạng node, tiến độ triển khai và tiến độ dựng bản phát hành được khai báo ở tầng DTO chung; các phần triển khai của daemon cũng sử dụng chính các định nghĩa đó. Các phần xuất kiểu dịch vụ hiện có vẫn khả dụng để đảm bảo tính tương thích. Việc kiểm tra kiểu của Console không tải các mô-đun daemon, cơ sở dữ liệu, lệnh, dịch vụ hay triển khai runtime, và một bài kiểm thử hồi quy đồ thị trình biên dịch sẽ xác minh toàn bộ đồ thị tệp đã phân giải của Console bằng chính trình biên dịch `@typescript/native` được gọi bởi `build-console`.

## Xuất bản bản cập nhật Console {#publishing-console-updates}

Từ một bản checkout mã nguồn, `pnpm --filter @omnitron/console build` thực hiện kiểm tra kiểu và build vào một thư mục tạm trước khi xuất bản. `omnitron webapp build` sử dụng cùng luồng này. Nó không bao giờ để Vite làm trống thư mục mà nginx đang phục vụ.

Các tài nguyên có mã băm (hashed assets) được đưa vào trước khi HTML mới được thay thế một cách nguyên tử, trong khi thư mục được gắn kết vẫn giữ nguyên vị trí. Các URL hiện có không thể thay đổi byte của chúng. Trình xuất bản lưu giữ ít nhất ba thế hệ và thời gian gia hạn bảy ngày; quá trình dọn dẹp chỉ xóa các tệp được ghi nhận trong sổ cái xuất bản có nội dung byte không thay đổi. Nó không bao giờ cắt bỏ các tệp không liên quan. Sổ cái và khóa ghi độc quyền nằm cạnh `dist`, bên ngoài web root. Một trình xuất bản bị buộc dừng sẽ để lại khóa kèm PID của nó để kiểm tra; hãy xác minh tiến trình đã dừng trước khi xóa khóa này.

Trình đóng băng runtime từ chối gói chứa thư mục `webapp` nhưng không có `webapp/dist/index.html`. Hãy đưa vào Console đã được build sẵn đầy đủ trước khi đóng băng; một gói headless có chủ đích sẽ bỏ qua hoàn toàn `webapp`. Không bao giờ chỉnh sửa một runtime đã niêm phong để thêm tài nguyên bị thiếu: hãy chuẩn bị một artifact hoàn chỉnh, xác minh nó, sau đó kích hoạt thông qua quy trình [chuyển giao backend](./backend-handoff.md) và đối soát container Console bằng `omnitron webapp start`.

Chỉ các phản hồi tài nguyên thành công mới được lưu vào bộ nhớ đệm: các URL có mã băm theo nội dung là bất biến; các tài nguyên không có mã băm yêu cầu xác thực lại sau một giờ. Các phản hồi thất bại, bao gồm cả các chunk bị thiếu (404), sử dụng `Cache-Control: no-store`. Điều này ngăn việc một tệp bị thiếu tạm thời khiến trình duyệt bị kẹt ở route lỗi sau khi khôi phục. Các trình duyệt đã lưu đệm những lỗi như vậy từ các phiên bản cũ hơn có thể cần tải lại cứng (hard reload).

Một tab đang mở sẽ giữ nguyên bản build đã tải. Console so sánh build ID của nó với phiên bản trong `/console-version.json` bằng [trình theo dõi cập nhật Prism](../frontend/prism/components.md#update-notices). Hai thông báo cung cấp nút **Reload** vì những lý do khác nhau.

- **Console update available.** Máy chủ đã báo cáo một build ID khác.
- **This page could not load.** Không thể tải một tài nguyên. Hãy kiểm tra kết nối trước khi cho rằng có bản build mới.

Một route bị lỗi vẫn giữ nguyên các trình soạn thảo và terminal đang mở được gắn trên trang. Hãy lưu bản nháp và kiểm tra mọi thao tác đang chờ xử lý trước khi chọn **Reload**. Cơ chế bảo vệ thay đổi chưa lưu của trình soạn thảo tệp cũng áp dụng cho thao tác tải lại chủ động. Console không tự động làm mới trang hoặc lặp lại lệnh.

Từ thư mục gốc mã nguồn Omni, sử dụng `pnpm exec xec build-console --out-dir` với một đích mới để kiểm tra, đóng gói và đóng dấu một bản ứng viên. Để xuất bản từ một bản checkout đã được rà soát, hãy chạy lệnh sau. Lệnh này sẽ build lại và cập nhật `webapp/dist` của bản checkout đó.

```bash
pnpm exec xec build-console
```

Giữ lại bản checkout đã được rà soát, khóa và các tài nguyên trước đó để phục vụ khôi phục. Một bản cập nhật chỉ dành cho Console không khởi động lại daemon, các ứng dụng hay các worker thử nghiệm. Việc cập nhật mã backend vẫn là một [thao tác bảo trì daemon](./daemon.md#updating-a-source-runtime) riêng biệt.

Console cấu hình engine biểu đồ mà Prism sử dụng với các trình kết xuất đường/vùng và cột, chú giải, tương tác bàn phím, thanh công cụ, xuất dữ liệu và chú thích. Các thành phần tiêu thụ Prism khác vẫn giữ nguyên engine mặc định của chúng. Hãy thêm các lệnh import biểu đồ bổ sung trong `src/charts.ts` của Console khi giới thiệu một loại biểu đồ khác. Các chunk MUI/Emotion bảo toàn thứ tự khởi tạo của mã nguồn; hãy kiểm thử ứng dụng đã build trên trình duyệt sau khi thay đổi quy tắc chia chunk, không chỉ dựa vào mã thoát thành công của trình đóng gói.

Bộ kiểm thử hồi quy của trình xuất bản bao gồm các trường hợp thay thế HTML bị gián đoạn, tài nguyên của các tab đang mở, xung đột URL bất biến và lưu giữ có giới hạn. Chạy bộ kiểm thử này bằng lệnh `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Độ phủ lịch sử trong chẩn đoán node {#historical-coverage-in-node-diagnostics}

Chỉ số sao chép tách biệt hàng đợi hiện tại đang khỏe mạnh khỏi độ phủ dữ liệu trước khi có biên nhận bền vững. Mở rộng mục **History before receipts · coverage and gaps** để xem từng dải nguồn đã kiểm toán, số hàng đã kiểm tra/kỳ vọng, các bản ghi hiện có và đã khôi phục, thời gian xác minh, độ chính xác được lưu giữ và phần lịch sử trước đó không khả dụng. Phần này sử dụng cùng bằng chứng như `omnitron node check`; xem [quy trình khôi phục](./cluster.md#history-before-delivery-receipts).

Khi một lần khôi phục đã được rà soát lấp đầy một khoảng trống đã biết, phần mở rộng sẽ hiển thị lời giải thích, thời gian xác minh và nguồn bằng chứng riêng biệt. Kết quả kiểm toán ban đầu vẫn còn; không có cảnh báo chưa được giải quyết nào bị xóa bỏ bởi một chỉ số hàng đợi hiện tại thành công.


### Theo dõi log trực tiếp và lịch sử đầy đủ {#live-log-tail-and-complete-history}

Thẻ ứng dụng bắt đầu với tối đa 200 mục log. Với một con trỏ, luồng theo dõi trực tiếp thăm dò theo chu kỳ hai giây với cửa sổ giới hạn tối đa 50 sự kiện khớp cho mỗi lần thăm dò và giữ lại tối đa 2.000 hàng trong trình duyệt. Một cửa sổ đã đầy sẽ được đánh dấu rõ ràng: một đợt tăng đột biến có thể vượt quá những gì luồng theo dõi hiển thị. Hãy sử dụng khoảng thời gian lịch sử và phân trang để xem toàn bộ bản ghi được lưu giữ trong cơ sở dữ liệu, bao gồm các sự kiện đến muộn có dấu thời gian nguồn sớm hơn. Các chỉ báo xác nhận thu thập/journal và cơ sở dữ liệu mô tả quá trình lưu trữ bền vững độc lập với phần hiển thị bị giới hạn này. Một chỉ báo tiếp nhận khỏe mạnh không đồng nghĩa với việc mọi hàng đã lưu trữ đều đang hiển thị trên màn hình.


### Bản phát hành và các triển khai hiện tại {#releases-and-current-deployments}

Chế độ xem **Deployment state** trên trang Releases và chi tiết stack kết hợp danh mục dự án hiện có với lịch sử triển khai. Nó hiển thị số lượng ứng dụng đang chạy/đã cấu hình thực tế của từng stack và khả năng kết nối tới node. Lần triển khai được ghi nhận gần nhất được ghi ngày và liên kết riêng biệt. Số lượng artifact đã lưu trữ của controller sử dụng bộ lọc dự án đang chọn. Việc build một artifact không khởi động stack. Quản trị viên có thể mở **Releases → Prune** để xem trước việc dọn dẹp theo phạm vi dự án hoặc toàn hệ thống (bảo vệ các lựa chọn stack đang hoạt động) và xác nhận xóa bằng mã băm `review` SHA-256 đã rà soát từ bản xem trước. **Releases → Build** (`Project commit` và `Compare with`) cùng bước chuẩn bị phát hành của issuer sẽ xác thực toàn bộ Git OID viết thường (SHA-1 40 ký tự hoặc SHA-256 64 ký tự), yêu cầu định dạng đối tượng Git khớp nhau giữa commit dự án và cơ sở so sánh, và giữ lại chưa cấp biên nhận build hoặc triển khai nếu các bước của chúng báo cáo `remoteOutcome === 'unconfirmed'`.

**History: test** là một nhãn lịch sử trung tính. **Git: no remote branch** mô tả một quan sát về kiểm soát mã nguồn tại thời điểm build, không phải là một triển khai cục bộ. Các tiến trình không chứng thực bản phát hành hiện tại của chúng sẽ hiển thị **Current release not reported**. Các lần đọc thất bại và các node không thể truy cập vẫn ở trạng thái không xác định. Việc làm mới danh mục tái sử dụng kho lưu trữ workspace dùng chung; việc chuyển đổi dự án sẽ loại bỏ các phản hồi đến muộn từ workspace cũ.

Các biên nhận khởi chạy đã được xác minh xuất hiện tách biệt với lịch sử triển khai, kèm độ phủ theo từng node và lý do cụ thể cho bằng chứng bị thiếu hoặc xung đột. **Inspect installed files** bắt đầu một phép so sánh chỉ đọc chủ động với các bản lưu trữ được giữ lại. Hành động này hiển thị tiến trình và giữ kết quả có gắn dấu thời gian tách biệt với danh tính khởi chạy: các tệp đã cài đặt bị chỉnh sửa, các bản phát hành cơ sở mơ hồ và các backend node không được hỗ trợ sẽ không trở thành một bản phát hành đang chạy đã được xác minh. Các điểm vào khớp nhau được gắn nhãn là kiểm tra một phần, không phải toàn vẹn cài đặt đầy đủ.

`omnitron release status <project>` sử dụng cùng mô hình đọc này; thêm `--inspect-installed` để thực hiện cùng phép so sánh trên đĩa theo yêu cầu. Xem [Bản phát hành và xác minh](./releases.md#understand-what-is-built-and-what-is-running) để biết ranh giới bằng chứng, định dạng JSON và các mã thoát.

## Xem thêm {#see-also}

- [CLI](./cli.md) — cùng bề mặt thao tác cho người vận hành từ terminal
- [Tham chiếu dịch vụ](./services-reference.md) — mọi RPC mà webapp sử dụng
- [Kiến trúc](./architecture.md) — vị trí của webapp trong hệ thống
- [Prism](../frontend/prism/index.md) — cung cấp client RPC `@omnitron-dev/prism/netron` mà webapp sử dụng, cùng các thành phần UI chọn lọc (phần lớn UI sử dụng MUI)
- [netron-browser](../frontend/netron/browser.md) — lớp truyền tải RPC trên trình duyệt làm nền tảng cho client netron của Prism
