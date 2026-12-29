---
sidebar_position: 11
id: "vi/omnitron/console"
slug: "/vi/docs/omnitron/console"
title: "Bảng điều khiển web"
description: "Tìm đúng ứng dụng, đọc kết hợp trạng thái sẵn sàng và chỉ số, đồng thời đối chiếu chế độ xem Console với lệnh kiểm tra CLI chỉ đọc."
locale: "vi"
canonicalId: "omnitron/console"
canonicalSha256: "b5590473f3db9f96"
---

# Bảng điều khiển web {#web-console}

Console giúp bạn trả lời hai câu hỏi khác nhau. **Tiến trình có đang trực tuyến không?**
Hãy kiểm tra thực thể và thế hệ (generation) của nó. **Nó có thể phục vụ lưu lượng truy cập không?** Hãy kiểm tra các bước kiểm tra mức độ sẵn sàng (readiness check) của ứng dụng và kết quả quan sát gần nhất.

Trên một bản cài đặt mà bạn vận hành, hãy chạy `omnitron webapp status` trước. Khi
Console đang chạy, hãy mở URL trong báo cáo đó và đăng nhập. Phím tắt lệnh
`omnitron webapp open` cũng có thể khởi động một Console tạm thời nếu nó đang dừng.
Hãy dùng lệnh status cho một lần kiểm tra chỉ đọc.

Hướng dẫn này bám theo [Console 0.4.43](https://github.com/omnitron-dev/omni/tree/v0.4.43/apps/omnitron/webapp).
Nó sử dụng cùng các dịch vụ Netron RPC như CLI. Không gian làm việc được chọn
và quyền hạn của bạn sẽ quyết định dữ liệu và thao tác nào khả dụng.

## Đọc cảnh báo {#read-a-warning}

Các ảnh chụp màn hình sử dụng dữ liệu mẫu từ bản dựng xem trước của Console.
Hãy đối chiếu stack, trạng thái sẵn sàng và các chỉ số. Chọn một hình ảnh để mở ở kích thước đầy đủ.

<ConsoleGuide hydrate="visible" locale="vi" />

1. Trong **Sample → staging → Overview**, đối chiếu **Process** và **Health**
   của `search`. Cả bảy ứng dụng đều đang trực tuyến. Một ứng dụng báo cáo cảnh báo.
2. Mở **search → Overview**. Bốn trong số năm bước kiểm tra đều đạt. Hàng đợi chỉ mục
   báo cáo có 42 tài liệu đang chờ, với tài liệu cũ nhất đã vào hàng đợi từ 35 giây trước.
3. Mở **Metrics**. Ba yêu cầu đã trả về mã 5xx kể từ khi tiến trình
   khởi động. Ô độ trễ bao phủ 60 giây và các biểu đồ hiển thị năm
   phút. Bạn không thể xác định thời điểm xảy ra lỗi chỉ từ tổng số đó.
4. Dùng **View logs** trên trang tổng quan ứng dụng để kiểm tra khoảng thời gian
   xung quanh cảnh báo. Kiểm tra xem hàng đợi có đang
   rút dần hay không trước khi cân nhắc khởi động lại. Chỉ riêng số lượng không thể cho bạn biết
   việc lập chỉ mục có bị đình trệ hay không.

Để có góc nhìn thứ hai về cùng một stack, hãy sử dụng
[trình tạo lệnh chỉ đọc](./cli.md#inspect-one-stack) với dự án
`sample` và stack `staging`. Nếu một trong hai tên khác với đích hiện tại của bạn,
hãy chuyển không gian làm việc trước.

### Tôi đang xem lần khởi chạy nào? {#which-launch}

Trong thẻ ứng dụng cục bộ, hãy đọc **Runtime → Generation** cùng với
handle của bộ điều khiển và ID tiến trình. Một ứng dụng có thể giữ nguyên tên qua các lần
khởi động lại. Hãy kiểm tra ba bảng điều khiển sau trước khi đưa ra kết luận.

| Bảng điều khiển | Phạm vi số liệu hiển thị | Việc cần làm tiếp theo |
| --- | --- | --- |
| **Overview** | Trạng thái tiến trình và mức độ sẵn sàng tách biệt nhau. Báo cáo từ một thế hệ (generation) khác không thể xác minh lần khởi chạy này. | Đọc các cảnh báo và lỗi trước tiên. Nếu báo cáo đã hết hạn hoặc việc làm mới thất bại, hãy kiểm tra dấu thời gian trước khi dựa vào các kết quả trước đó. |
| **Logs** | Luồng nhật ký (tail) bám theo handle của ứng dụng cục bộ. Nó có thể kéo dài qua nhiều lần khởi chạy. | Đối chiếu thời gian với lần khởi chạy. Dùng **Pause** để đọc một cửa sổ ổn định và **Refresh logs** để tải lại một lần. |
| **Metrics** | Số liệu tổng hợp dành cho handle cục bộ. Lịch sử CPU và bộ nhớ yêu cầu một quyền riêng biệt. | Chọn **History**, sau đó chọn **Data** để xem các giá trị mới nhất, trung bình và đỉnh. Dấu gạch ngang nghĩa là hiện không có mẫu nào. Số 0 nghĩa là giá trị đo được bằng 0. |

**View logs** chuyển tiêu điểm sang tab Logs. Đánh dấu trang URL ứng dụng
với `?tab=logs` hoặc `?tab=metrics`. Văn bản tìm kiếm không được đưa vào URL.
Việc chuyển đổi giữa các bảng điều khiển sẽ dừng các lượt đọc nền của bảng trước đó.

## Phạm vi không gian làm việc và stack {#workspace-and-stack-scope}

**Omnitron** hiển thị bộ điều khiển và các tiến trình cục bộ của nó. **Projects** mở sổ đăng ký (registry). Chọn một dự án để làm việc với các stack, ứng dụng và bản triển khai của nó. Các trang như **Logs** và **Topology** khả dụng ở cả hai không gian làm việc và hiển thị danh mục tài nguyên tương ứng.

Ví dụ, giả sử hai dự án `reports` và `billing` đều chạy một ứng dụng tên `api` trong một stack `dev`. Từ trang hệ thống **Overview**, mở hàng `reports/dev/api`. Đích đến là `/projects/reports/apps/dev/api`. Phần đầu trang xác định dự án và **Applications** đang được kích hoạt trong thanh bên. Với quyền truy cập danh mục tài nguyên, breadcrumb cấp cha sẽ mở danh sách ứng dụng. Liên kết được chia sẻ, tab mới và thao tác tải lại trang đều xác định cùng một ứng dụng. Nút Back của trình duyệt sẽ quay lại không gian làm việc bạn đã xuất phát.

Chọn **All stacks** để xem toàn bộ danh mục của một dự án. Chọn một stack để thu hẹp danh sách, ví dụ `/projects/reports/apps?stack=dev`. Chi tiết stack có địa chỉ riêng, chẳng hạn `/projects/reports/stacks/dev`. Một bản phát hành (release) thuộc về dự án xây dựng nó và có thể có các quan sát từ nhiều stack khác nhau. Việc chọn một stack sẽ thu hẹp các quan sát đó và đặt đích triển khai ban đầu.

Huy hiệu không gian làm việc đếm số stack của dự án. Chân trang tóm tắt phạm vi hiện tại. Trên màn hình hẹp, phần đầu trang chỉ hiển thị tên stack. Mở bộ chọn để đọc đầy đủ tên dài.

## Bố trí thao tác nhất quán {#consistent-action-placement}

Các điều khiển ngang trên thẻ và hàng đặt thao tác gỡ bỏ ở cạnh đầu, với khoảng cách
rộng hơn trước các lệnh thông thường. Chân thẻ giữ các lệnh thông thường đó
gần nhau ở cạnh cuối, và các nhóm sẽ tự xuống dòng trên màn hình hẹp. Các điều khiển
chỉ có biểu tượng đều định danh rõ thao tác và tài nguyên cho công nghệ hỗ trợ.

Menu tràn sử dụng thành phần dùng chung `RowActions`: các lệnh thông thường đứng trước,
các lệnh mang tính phá hủy đứng sau một đường phân tách. Điều hướng bằng bàn phím tuân theo
thứ tự đó và Escape quay lại phần tử kích hoạt. Hộp thoại xác nhận giữ nút Cancel
trước nút xác nhận phá hủy rõ ràng. Việc sắp xếp lại các điều khiển không bao giờ loại bỏ
kiểm tra vai trò, giới hạn quyền sở hữu, trạng thái vô hiệu hóa hay các bước xác nhận.

## Một mô hình bàn phím thống nhất {#one-keyboard-model}

Console sử dụng ba cấp độ tiêu điểm: **Console → vùng không gian làm việc → điều khiển**.
Vòng tiêu điểm hiển thị rõ sẽ đánh dấu điều khiển đang hoạt động; việc chọn tệp độc lập với
con trỏ. Bảng lệnh sử dụng cùng cấu trúc điều hướng được cấp quyền như thanh bên.
Các lệnh bàn phím gọi các thao tác hiện có và giữ nguyên kiểm tra quyền,
hộp thoại xác nhận cũng như trạng thái vô hiệu hóa.

| Phạm vi | Phím | Thao tác |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Tìm một trang hoặc lệnh khả dụng |
| Console | Ctrl/Cmd+/ | Mở hướng dẫn phím tắt |
| Vùng | F6 / Shift+F6 | Di chuyển tiến / lùi giữa điều hướng, công cụ, bảng và không gian làm việc |
| Chế độ xem hiện tại | `/`, R | Đưa tiêu điểm vào ô tìm kiếm khả dụng; làm mới chế độ xem hiện tại |
| Điều khiển | Tab / Shift+Tab | Di chuyển giữa các điều khiển; phím mũi tên điều khiển tab và menu |
| Bảng | Up/Down, Home/End, Page Up/Down | Duyệt các hàng; Enter để mở, Space để chọn, Escape quay lại khung nhìn |
| Danh sách tệp | Tab / Shift+Tab | Vào bảng điều khiển tại danh sách tệp; chuyển đổi A/B, kể cả trên màn hình hẹp |
| Tệp | Escape | Chuyển đổi qua lại giữa danh sách tệp và các điều khiển của nó |
| Danh sách tệp | Shift+Up/Down, Space, Ctrl/Cmd+A | Mở rộng vùng chọn, bật/tắt chọn một tệp, chọn các mục đã tải |
| Tệp | Enter, Left/Right, Alt+Left/Right | Mở, thư mục cha/thư mục đang chọn, lịch sử thư mục |
| Tệp | Ctrl/Cmd+L | Chỉnh sửa đường dẫn hiện tại |
| Tệp | F2, F4, F5, Delete | Đổi tên, mở/chỉnh sửa, sao chép sang bảng kia, chuyển vào thùng rác |
| Logs | Home | Nhảy tới các nhật ký hiển thị mới nhất |
| Topology | 0, 1 | Căn vừa đồ thị, khôi phục tỷ lệ dễ đọc |

Khi vào một bảng tệp bằng phím Tab từ thanh bên, F6 hoặc tiêu điểm lập trình, tiêu điểm sẽ rơi vào
danh sách tệp của bảng đó, tương tự như chọn một hàng bằng con trỏ. Sau đó Tab sẽ chuyển đổi A/B.
Escape đi vào các công cụ của bảng, nơi điều hướng Tab thông thường khả dụng; Escape
quay lại danh sách. Nhấp chuột vào ô nhập liệu hoặc bộ chọn sẽ chủ ý giữ nguyên
hành vi gốc của nó. F6 di chuyển giữa các vùng không gian làm việc, loại trừ các breadcrumb lồng nhau.
Nó cũng thoát khỏi ô nhập liệu SSH; trong hộp thoại trình soạn thảo, nó xoay vòng qua các tab, công cụ
và tài liệu của hộp thoại đó, không bao giờ chạm tới các điều khiển nền. Các phím tắt khác và dữ liệu nhập văn bản của chúng vẫn thuộc về bề mặt đó;
Console không chặn các lệnh đang gõ, văn bản đang tổ hợp bộ gõ hay các sự kiện phím đã được xử lý.
Các hộp thoại sẽ tạm ngưng các lệnh nền. Một không gian làm việc Files hoặc SSH đang được giữ lại ở trạng thái ẩn
không thể thực thi phím tắt cho một trang khác.

Bảng lệnh sử dụng Prism `CommandPalette`; hành vi bảng và tìm kiếm dùng chung
đến từ Prism `TableViewport` và `SearchInput`. Các phần Console mới nên sử dụng
các thành phần cơ sở này và `data-keyboard-region` cho các vùng có ý nghĩa. Các nút
tìm kiếm/làm mới hiện có có thể gắn `data-console-command`; các không gian làm việc chuyên biệt
đăng ký thao tác theo ngữ cảnh với `useConsoleActions`, chỉ được bật khi đang hiển thị.
Tránh gắn thêm một trình lắng nghe keydown toàn cục khác. Giữ callback của mỗi lệnh
được dùng chung với điều khiển con trỏ tương ứng, và kiểm tra lại quyền ở ranh giới RPC.

## Bằng chứng phụ thuộc trong topology {#dependency-evidence-in-topology}

Topology kết hợp trạng thái tiến trình/container đo được với các mối quan hệ được cấu hình.
`OmnitronProject.getTopology` sử dụng cùng các định nghĩa ứng dụng, trình phân giải
hạ tầng, thứ tự ưu tiên môi trường và các tham chiếu vault của stack như trình tạo lệnh khởi chạy.
Chẩn đoán chỉ đọc sử dụng siêu dữ liệu bootstrap đã ghi nhận và các tệp cấu hình;
chúng không bao giờ import mã bootstrap của ứng dụng hay biên dịch mã nguồn ứng dụng. Siêu dữ liệu
được bảo toàn qua các lần chuyển giao backend. Khi không có khai báo nào được ghi nhận,
các phụ thuộc tệp/môi trường vẫn được hiển thị và mức độ bao phủ được đánh dấu là chưa đầy đủ.
Nó trích xuất cơ sở dữ liệu, Redis, S3 và các điểm cuối dịch vụ đã khai báo cùng với `dependsOn`.
Không cần cấu hình đồ thị riêng biệt. Các dịch vụ dùng chung nhận liên kết từ
từng bên tiêu thụ; các điểm cuối bên ngoài là các nút riêng biệt với trạng thái **configured / unknown**
cho đến khi có bằng chứng thời gian chạy độc lập.
Một điểm cuối loopback cục bộ có thể khớp với một container dùng chung trong một dự án khác trên
cùng daemon khi dịch vụ và cổng đã công bố của nó xác định chính xác một nhà cung cấp.
Các địa chỉ loopback từ xa vẫn nằm trên nút vật lý của chúng; các kết quả khớp mơ hồ vẫn là
điểm cuối được cấu hình. Chế độ xem hệ thống giới hạn các cảnh báo mức độ bao phủ đặc thù của ứng dụng
cho các ứng dụng mà nó hiển thị, trong khi chế độ xem dự án giữ nguyên mức độ bao phủ stack của mình.

Chọn một nút và mở **Connections** để kiểm tra các nhà cung cấp, bên tiêu thụ và các
khóa cấu hình thiết lập từng mối quan hệ. Mũi tên chỉ từ bên tiêu thụ đến
nhà cung cấp; các liên kết sở hữu ghi **Provisioned for**. Các liên kết phụ thuộc nét đứt mô tả
cấu hình, không phải lưu lượng đo được. Thông tin người dùng (userinfo), đường dẫn URL, tham số truy vấn, mã băm
và thông tin xác thực không bao giờ đi vào phản hồi topology này. Thiếu định nghĩa hoặc
không có hỗ trợ backend sẽ tạo ra thông báo dữ liệu chưa đầy đủ thay vì một
đồ thị trống có vẻ như đã hoàn chỉnh.

Không gian làm việc hệ thống kết hợp các ứng dụng và container của daemon này với các quan sát
stack từ xa trên khắp các dự án; không gian làm việc dự án thu hẹp danh mục đó lại. Đây không phải là một bản theo dõi gói tin: các kết nối
tùy ý chỉ được tạo bên trong mã ứng dụng sẽ không được suy diễn, và cấu hình hiện tại
có thể khác với một tiến trình chưa được khởi động lại. Một container màu xanh
xác nhận tình trạng sức khỏe mà nó tự báo cáo, chứ không xác nhận kết nối của mọi bên tiêu thụ tới nó.

CLI trả về cùng bằng chứng đó:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Các làn bên tiêu thụ/nhà cung cấp chừa không gian cho các liên kết và tự động xếp lại thành một cột trên màn hình
hẹp. Việc chọn một nút sẽ làm nổi bật các kết nối của nó; trình thanh tra cũng cung cấp
một biểu diễn dạng văn bản. Control plane xuất hiện một lần dưới dạng không gian làm việc hệ thống,
không phải dưới dạng một dự án ứng dụng trống. Danh tính gói phân biệt nó với một ứng dụng
người dùng tình cờ có tên là `omnitron`.

## Ngăn xếp công nghệ {#tech-stack}

| Tầng | Lựa chọn |
| ----- | ------ |
| Framework | React 19 |
| Công cụ build | Vite 8 với `@vitejs/plugin-react-swc` |
| Định tuyến | `react-router-dom` 7 |
| Thành phần UI | `@mui/material` (Emotion), với các thành phần chọn lọc từ `@omnitron-dev/prism` |
| RPC client | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) qua HTTP + WebSocket |
| Biểu đồ | Prism `Chart` / `useChart` (ApexCharts tải lười) |
| Đồ thị | `@xyflow/react` (topology, đồ thị phụ thuộc) |
| Trạng thái | Các store `zustand` trong `src/stores/` |
| Tách mã | `React.lazy()` theo từng trang; xterm tải kèm SSH; các thành phần Prism sử dụng các đường dẫn con tường minh |

## Bố cục hệ thống tệp {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — tài nguyên tĩnh được đóng gói nguyên trạng
- `src/`
  - `main.tsx` — điểm vào (entrypoint)
  - `app.tsx` — gốc <App/>
  - `routes/` — định nghĩa bộ định tuyến
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — các phần Console tải lười
  - `components/` — các khối xây dựng UI dùng chung
  - `hooks/` — các React hook tùy chỉnh
  - `netron/` — Netron client và các binding dịch vụ daemon có định kiểu
  - `auth/` — phiên làm việc, quyền hiệu lực và quyền truy cập trang
  - `stores/` — các store trạng thái zustand
  - `assets/` — biểu tượng
  - `utils/`
  - `stubs/` — các stub fs/path cho các module tích hợp sẵn của Node được Prism kéo vào
:::

## Sơ đồ tuyến đường {#route-map}

Thanh bên và bảng lệnh sử dụng cùng một hệ thống đích đến, quyền hạn và năm nhóm tác vụ (**Workspace**, **Delivery**, **Observability**, **Infrastructure** và **Administration**). Phần đầu trang cung cấp nút kích hoạt có nhãn **Commands** (`Ctrl/Cmd+K`) và menu **Account** hiển thị tên người dùng và vai trò của bạn, các tùy chọn giao diện rõ ràng (**Light**, **Dark**, **Use system theme**), **Keyboard shortcuts** và **Sign out**. Daemon sẽ kiểm tra từng thao tác đọc hoặc hành động khi Console gọi tới. Sau khi đăng nhập, bạn có thể mở một tài nguyên theo không gian làm việc và tên công khai của nó. Các địa chỉ không hợp lệ hoặc không có quyền truy cập sẽ hiển thị thông báo không khả dụng kèm liên kết trực tiếp đến trang đích đầu tiên có thể truy cập mà không phát lại các truy vấn bị từ chối; các dấu trang đã lưu sẽ xác thực quyền hạn và các stack hiện có trước khi điều hướng.

| Vị trí | Các mục | URL ví dụ |
| --- | --- | --- |
| Hệ thống | Projects, Nodes, Backups, SSH workspace, Files, Traces, Alerts, Access, Audit, System, Settings và Owner recovery | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Dự án | Applications và Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Cả hai | Overview, Agent Studio, Flows, Releases, Deployments, Pipelines, Logs, Metrics, Topology, Containers và Dashboard Builder | `/` và `/projects/reports`, `/flows` và `/projects/reports/flows`, `/metrics` và `/projects/reports/metrics?stack=dev` |

Một ứng dụng dự án cục bộ sẽ mở trong mục **Applications** của dự án đó. Một bản triển khai từ xa sẽ mở stack báo cáo nó. Một tiến trình độc lập thuộc về bộ điều khiển (controller) và có thể được kiểm tra từ trang **Overview** của hệ thống. Quyền kiểm tra tiến trình và quyền khởi động hoặc dừng tiến trình của một tài khoản được kiểm tra riêng biệt.

## Chi tiết từng trang {#page-by-page}

### Tổng quan {#dashboard}

Chọn một dự án và stack để xem các ứng dụng của nó, bao gồm cả những ứng dụng được quan sát trên node từ xa. Trong không gian làm việc hệ thống, danh mục tài nguyên bao gồm các tiến trình của daemon này. Phần tóm tắt đếm số ứng dụng đang trực tuyến cùng số stack đang chạy, đồng thời tính tổng CPU và bộ nhớ thường trú (resident memory) được báo cáo cho lựa chọn đó.

Hãy đọc kết hợp **Process** và **Health**. Một ứng dụng có thể đang trực tuyến trong khi đầu dò kiểm tra trạng thái hoạt động (health probe) của nó đang lỗi. **Health unknown** có nghĩa là bộ điều khiển chưa có dữ liệu quan sát. Các lỗi đã xác nhận và ứng dụng bị suy giảm hiệu năng sẽ hiển thị trước tiên. Sử dụng trường tìm kiếm ứng dụng (**Filter applications**, nhấn Escape để xóa nội dung tìm kiếm mà vẫn giữ tiêu điểm) cùng với bộ lọc **Needs attention** để thu hẹp bảng danh sách. Các ứng dụng đã dừng sẽ ẩn các giá trị giữ chỗ bằng 0 của CPU, bộ nhớ, thời gian hoạt động (uptime) và số lần khởi động lại; mục **Resource distribution** chỉ thống kê các ứng dụng đang trực tuyến. Nếu URL chọn một stack không còn tồn tại trong dự án, trang Overview sẽ hiển thị cảnh báo kèm nút **View all stacks**. Mục **Metrics** cũng được liên kết trực tiếp từ không gian làm việc hệ thống. Khi có quyền truy cập phù hợp, tên cục bộ sẽ mở ứng dụng đó và tên từ xa sẽ mở stack đã báo cáo nó.

Mở rộng mục **Resource distribution** để so sánh sáu mức sử dụng CPU hoặc bộ nhớ lớn nhất trong phạm vi đang chọn. Từ Console 0.4.13, tiêu đề và biểu tượng mũi tên dùng chung một nút bật/tắt. Người dùng bàn phím có thể di chuyển tiêu điểm vào nút này bằng phím Tab và đóng/mở bằng phím Enter hoặc Space. Thang đo sẽ tự điều chỉnh theo giá trị lớn nhất. CPU có thể vượt quá 100% khi nhiều lõi đang được sử dụng cùng lúc. Khi làm mới thất bại, hệ thống sẽ chỉ rõ nguồn lỗi và giữ lại các chỉ số khả dụng gần nhất. Trước lần đọc danh mục tài nguyên thành công đầu tiên, Console hiển thị lỗi và cung cấp nút **Retry**. Việc thăm dò định kỳ (periodic polling) sẽ tạm dừng khi tab trình duyệt bị ẩn.

### Danh sách & chi tiết ứng dụng {#apps-list--detail}

Mở mục **Applications** trong một dự án. Mỗi hàng xác định một bản triển khai cùng với stack, trạng thái tiến trình, tình trạng hoạt động quan sát được, số lượng thực thể (instances), PID, thời gian hoạt động, CPU và bộ nhớ của nó. Bạn có thể tìm kiếm theo tên ứng dụng hoặc tên stack, hoặc lọc theo trạng thái tiến trình. Xóa các bộ lọc đó sẽ khôi phục toàn bộ danh mục trong stack đang chọn.

Đối với một ứng dụng cục bộ, **Overview** hiển thị các thông số đo lường tiến trình, các process pool đã khai báo và các kiểm tra tình trạng hoạt động (health checks). **Logs** hiển thị các mục nhật ký và bộ lọc theo mức độ, mở trực tiếp cho runtime đang chọn và giữ nguyên các bộ lọc danh sách trước đó của bạn khi quay lại. **Metrics** tải dữ liệu lịch sử khi được mở. Người vận hành có quyền tương ứng có thể khởi động một ứng dụng đã dừng, khởi động lại hoặc dừng một ứng dụng đang chạy, hoặc làm mới dữ liệu quan sát. Mỗi hàng đều xác thực định danh ứng dụng đầy đủ (qualified application handle) và giữ một khóa đồng bộ đang xử lý theo từng định danh (per-handle in-flight lock) để các lần nhấp liên tiếp trên cùng một tiến trình không thể tạo ra lệnh trùng lặp trong khi các hàng khác vẫn phản hồi bình thường; lỗi phát sinh cũng được giới hạn phạm vi trong chính dự án, stack và định danh đó. Nếu một lệnh hết thời gian chờ hoặc mất xác nhận RPC, Console sẽ khuyến nghị kiểm tra lại tiến trình trước khi thử lại và làm mới danh mục tài nguyên thay vì khẳng định chắc chắn là đã thất bại. Các thao tác vòng đời từ xa thuộc về stack đích.

### Các stack {#stacks}

**Stacks** hiển thị các thẻ cho phạm vi hiện tại, bao gồm trạng thái runtime, số ứng dụng đang trực tuyến trên tổng số ứng dụng đã cấu hình, và số lượng node.

Mở một stack để kiểm tra runtime của nó. Phần tóm tắt hiển thị mức độ sẵn sàng, phạm vi bao phủ (bao gồm `X/Y nodes observed` khi danh mục ứng dụng chưa đầy đủ), tình trạng sao chép dữ liệu (đánh dấu `Check replication on N node(s)` khi một node báo cáo mức độ nghiêm trọng hoặc có lỗi gần nhất ngay cả khi hàng đợi vẫn cập nhật) và bất kỳ lỗi quan sát được hoặc sự cố bảo toàn trạng thái nào (`Not ready`). **Runtime** liệt kê các ứng dụng và hạ tầng kèm nút bật/tắt **Process details** giúp thu gọn các cột PID, thời gian hoạt động và thực thể đơn cho đến khi người dùng yêu cầu hiển thị. **Releases & history** tải lười (lazy load) bằng chứng khởi chạy và kết quả đã ghi nhận khi được mở, và chỉ thăm dò trạng thái bản phát hành khi đang hoạt động. **Configuration** hiển thị khai báo và chính sách hạ tầng. Đối với người vận hành có quyền thay đổi, tab này có tên là **Configuration & actions**. Các thao tác khởi động, triển khai và dừng đều đi qua quy trình rà soát và cấp quyền thông thường.

Một stack có lệnh dừng đã ký được xác nhận sẽ cung cấp tùy chọn **Resume installed apps** cho người vận hành. Trang chi tiết hiển thị biên nhận của từng đích, các ứng dụng đã xác nhận và lý do lỗi. Sau khi khôi phục một phần hoặc gặp biên nhận cũ, nút **Review new stop…** sẽ mở danh mục tài nguyên để thực hiện rà soát mới. Xem [Tiếp tục các ứng dụng đã cài đặt](./projects.md#resume-installed-applications).

**Diagnose**, trên thẻ stack hoặc trang chi tiết của nó, mở một báo cáo mức độ sẵn sàng theo yêu cầu. Thao tác này tách biệt hoàn toàn với Start: nó không bao giờ cấp phát dịch vụ, khởi động ứng dụng, thực thi lệnh kiểm tra tình trạng container hay áp dụng migration. Chỉ báo tiến trình xuất hiện ngay lập tức; kết quả đi kèm thời điểm quan sát, từng lý do cụ thể và các hành động tiếp theo. Bộ lọc **Needs attention** sẽ ẩn các mục kiểm tra đã xác minh. Nếu làm mới thất bại, báo cáo trước đó sẽ được giữ lại và đánh dấu là cũ (stale).

Báo cáo phân biệt rõ giữa **Verified**, **Planned change**, **Blocked** và **Not verified**. Một container PostgreSQL chưa tồn tại có thể được xem là tạo mới theo kế hoạch; một tên thuộc sở hữu của stack khác hoặc một cổng đang bị chiếm dụng là yếu tố chặn (blocker). Thiếu image sẽ yêu cầu pull; thiếu named volume thì volume sẽ khởi tạo ở trạng thái trống. Thiếu bind mount sẽ chặn quá trình khởi động thay vì bị coi như một thư mục cấu hình trống có thể dùng được.

Chẩn đoán chỉ đọc sử dụng các khai báo khởi tạo (bootstrap declarations) đã lưu và cấu hình ứng dụng tĩnh hiện tại. Các khai báo bị thiếu hoặc đã thay đổi vẫn ở trạng thái chưa được xác minh. Quản trị viên có thể sử dụng **Refresh declarations…** để nạp tường minh mã nguồn dự án đáng tin cậy trong các tiến trình cô lập, sau đó thực hiện lại chẩn đoán. Đây là một quyền độc lập với quyền xem báo cáo.

Bản triển khai đầu tiên kiểm tra các điều kiện tiên quyết của Docker cục bộ. Đối với các stack từ xa, nó xác thực cấu hình và vị trí bố trí nhưng để rõ trạng thái các điều kiện tiên quyết trên máy chủ đích ở mức chưa được xác minh; hệ thống không bao giờ dùng Docker của máy trạm này làm bằng chứng cho một node từ xa. Hãy sử dụng công cụ chẩn đoán Nodes và lệnh `omnitron infra inspect project/stack` để lấy thêm bằng chứng bổ sung về RPC và dịch vụ trên máy chủ. Thông tin xác thực cơ sở dữ liệu, lược đồ (schema), migration và việc ứng dụng khởi động thành công nằm ngoài phạm vi kiểm tra này.

Các tỷ lệ stack và ứng dụng lần lượt biểu thị **đang chạy / đã cấu hình** và **đang trực tuyến / số bản triển khai đã cấu hình**. Một dự án có một stack từ xa đang chạy và một stack cục bộ đã dừng sẽ hiển thị `1/2 stacks`, và sáu ứng dụng được khai báo trên cả hai stack sẽ hiển thị `6/12 apps`. Nếu chỉ chọn stack cục bộ, kết quả sẽ là `0/1` và `0/6`. Phần chân trang và bảng điều khiển đọc thông tin stack và ứng dụng từ cùng một phản hồi danh mục; các phản hồi đến trễ không thể ghi đè bộ đếm của một không gian làm việc khác. Các quan sát thất bại vẫn giữ nguyên số đếm kèm dấu hiệu dữ liệu cũ. Menu không gian làm việc hiển thị tổng số stack đã cấu hình cho các dự án không hoạt động thay vì trình bày trạng thái chưa được quan sát như thể đang hoạt động trực tiếp.

Thẻ bản phát hành của một stack cục bộ gắn nhãn cho lựa chọn bền vững của nó là **Release for next start**. Mở **Deploy release…** để kiểm tra một bản phát hành. **Prepare release** xác minh các tệp của bản phát hành đó trước khung thời gian bảo trì. Nếu các khai báo của bản ứng viên bị thiếu hoặc đã cũ, quản trị viên có thể chọn **Update declarations…** cho bản phát hành và stack đó. Hộp thoại sẽ kiểm tra lại điều kiện tiếp nhận (admission) sau khi thu thập xong. **Inspect stack** sẽ mở đích đến khi các tiến trình hiện tại của nó bắt buộc phải dừng lại. Sau khi xác nhận dừng, **Deploy** sẽ khởi chạy mã nguồn đã chọn. **Use working tree…** xuất hiện trên các stack cục bộ đã dừng có cho phép khởi chạy từ mã nguồn. Tùy chọn này khởi động stack từ thư mục đã đăng ký và thay đổi lựa chọn cho các lần khởi động lại về sau.

Trong **Review stop…**, bật **Keep infrastructure** để chỉ dừng các ứng dụng. Nút xác nhận sẽ chuyển thành **Stop applications**, và danh mục tài nguyên sẽ gắn nhãn các tài nguyên được giữ lại là **Containers kept**. Khi tắt tùy chọn này, **Stop stack** sẽ xóa các **Containers to remove** được liệt kê sau khi ứng dụng thoát. Việc chuyển đổi chế độ sẽ hủy bỏ bản rà soát trước đó và lấy một mã tóm tắt (digest) mới; nút xác nhận vẫn bị vô hiệu hóa trong lúc bản rà soát thay thế đang tải, chưa hoàn tất hoặc không được bộ điều khiển hỗ trợ. Người xem (viewer) có thể kiểm tra cùng danh mục tài nguyên đó nhưng không thể thực thi cả hai thao tác dừng. Các container được giữ lại vẫn hiển thị trong chẩn đoán runtime ngay cả khi trạng thái ứng dụng là **Stopped**. Cả hai chế độ đều không xóa bản phát hành đã chọn, và cả hai đều vô hiệu hóa việc tự động tiếp tục ứng dụng cho đến khi có lệnh khởi động tường minh.

ID được chọn chỉ thể hiện ý định khởi chạy. Tình trạng hoạt động hiện tại của ứng dụng và bất kỳ bằng chứng bản phát hành nào từ phía owner mới mô tả trạng thái thực thi thực tế. Chỉ riêng bản ghi truyền tải hoặc ID được chọn không thể khẳng định rằng mọi tiến trình đang chạy đều đã nạp bản phát hành đó. Xem [Ghim một stack cục bộ](./releases.md#pin-a-local-stack) để biết thêm về CLI và các ranh giới khôi phục dữ liệu.

### Nhật ký {#logs}

Trình xem toàn cục bao gồm nhật ký ứng dụng cục bộ và nhật ký được sao chép. Hãy chọn chính xác một handle ứng dụng và, nếu muốn, chọn thêm một node từ xa đã đăng ký. Mặc định vẫn là nhật ký của daemon; việc chọn **All Apps** sẽ gỡ bỏ bộ lọc ứng dụng đó.

**Nodes → Diagnostics → Running on this node → Logs** truyền cả ứng dụng và node trong registry vào `/logs?app=…&node=…`. Cách này hoạt động ngay cả với những ứng dụng có dự án production chưa được đăng ký trên máy cục bộ. Cùng màn hình chẩn đoán đó hiển thị kết luận tình trạng và từng mục kiểm tra riêng lẻ của mỗi ứng dụng, tách biệt với trạng thái tiến trình của nó: một tiến trình đang trực tuyến vẫn có thể có hàng đợi thư không khỏe mạnh.

Phần chẩn đoán báo cáo tầng truyền tải RPC, xác thực, độ mới của heartbeat và thời gian thử lại tách biệt với lượng tồn đọng sao chép và các xác nhận đã nhận. Lỗi đọc sẽ giữ nguyên nguyên nhân thay vì hiển thị như một hàng đợi trống hoặc một node chưa được kiểm tra. Quá trình sửa chữa lịch sử hiển thị riêng số lượng đã xác minh và đã khôi phục; nhật ký đối soát không đọc được vẫn là một cảnh báo. Cách diễn giải tương tự cũng có sẵn thông qua `omnitron node check <id>`; xem [chẩn đoán vận hành](./diagnostics.md#rpc-connection-and-replication).

Phần chẩn đoán tách biệt kênh sao chép khỏi bộ chuyển tiếp telemetry tùy chọn. Mọi node đã cập nhật đều công bố thông tin quan sát về bộ chuyển tiếp của mình: một controller có thể báo cáo bộ tổng hợp cơ sở dữ liệu cục bộ; một worker báo cáo rõ ràng là **not applicable** và trỏ tới cơ chế sao chép bền vững. Một endpoint bị thiếu trên backend cũ hơn vẫn giữ trạng thái **unavailable**, tương tự như các lỗi xác thực và kết nối. CLI và Console diễn giải cùng một hợp đồng dữ liệu; việc thiếu thông tin không bao giờ bị suy diễn thành chỉ số khỏe mạnh hoặc không mất dữ liệu.

Chế độ trực tiếp thăm dò `OmnitronLogs.streamLogs`; các khoảng thời gian và trang cũ hơn sử dụng `queryLogs`. Cả hai đều áp dụng cùng bộ lọc theo node, ứng dụng, mức độ và nhãn. Phân trang lịch sử cố định cả hai cận `from` và `to` rồi đọc lại dòng ranh giới trên mỗi trang; nếu dữ liệu lịch sử dịch chuyển bên dưới con trỏ, Console sẽ nhắc bạn làm mới thay vì bỏ sót hoặc lặp lại mục nhật ký. Thao tác xóa bộ lọc vẫn giữ nguyên các tham số URL của dự án và stack đang chọn. Ô tìm kiếm ứng dụng, node và nội dung thông điệp vẫn luôn hiển thị. **Filters** mở rộng phần nhãn, mức độ, khoảng thời gian và lệnh CLI có thể sao chép; bộ đếm của nó hiển thị số nhóm bộ lọc nâng cao đang hoạt động ngay cả khi bảng đang thu gọn. Việc thu gọn bảng này không đặt lại truy vấn. Trên màn hình hẹp, nội dung thông điệp nằm trên một dòng riêng và có thể mở rộng bằng phím Enter, Space hoặc con trỏ, bao gồm cả các mục không có siêu dữ liệu có cấu trúc. Màu chữ và màu mức độ nghiêm trọng tuân theo giao diện sáng hoặc tối đang dùng.
Tìm kiếm khớp chính xác chuỗi văn bản thông điệp trong các bản ghi đã lưu. Bộ lọc mức độ khớp chính xác từng mức độ đã chọn trong cả chế độ xem trực tiếp và lịch sử. Chọn `unknown` để tìm các thông điệp mà nguồn phát không cung cấp mức độ nghiêm trọng nhận diện được. Để chọn tương tự trên một node từ xa, hãy dùng `omnitron logs <app> --node <node> --level unknown`. Bộ lọc phân cấp trên CLI như `--level warn` cũng bao gồm các mức độ nghiêm trọng cao hơn. Mở rộng một hàng để kiểm tra node nguồn, siêu dữ liệu có cấu trúc và—khi có `traceId`—chuyển thẳng tới vết phân tán đó trong **Traces** mà không làm mất các bộ lọc nhật ký của bạn.

Nút sao chép cung cấp lệnh `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` cho phạm vi ứng dụng/node đang chọn. Các bộ lọc tìm kiếm, mức độ và thời gian không nằm trong lệnh cơ bản đó; tùy chọn `--grep` của CLI là một biểu thức chính quy. Dùng **Clear filters** để xóa các bộ lọc nhật ký đang bật mà không làm mất không gian làm việc đang chọn.

Quản trị viên có vai trò bao gồm `OmnitronTelemetry.previewReset` và `OmnitronTelemetry.resetHistory` cũng thấy **Reset history** trên **Logs**. Hộp thoại xác nhận sử dụng `ReviewDialog` của Prism yêu cầu nhập cụm từ xác nhận (`RESET LOGS` hoặc `RESET BOTH`) và cung cấp tùy chọn **Check audit record** nếu phản hồi xác nhận bị mất, tương ứng với [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Số liệu {#metrics}

**Metrics** sử dụng biểu đồ Prism cho CPU và bộ nhớ thường trú, với các cửa sổ thời gian 5 phút, 15 phút và 1 giờ. Các khoảng gộp tương ứng là giá trị trung bình 10 giây, 30 giây và 1 phút. Nhãn thời gian dùng múi giờ cục bộ của trình duyệt; giá trị byte dùng đơn vị nhị phân (KiB, MiB, GiB). CPU không bị giới hạn ở mức 100%.

Trong không gian làm việc hệ thống, các thẻ tóm tắt những tiến trình của controller. Trong một dự án, chúng thống kê các ứng dụng thuộc các stack đã chọn, sử dụng cùng danh mục kiểm kê như **Applications**. Dữ liệu lịch sử bảo toàn danh tính của số liệu, ứng dụng và node báo cáo. Bí danh stack từ xa được phân giải từ các bản triển khai stack và node registry; một ứng dụng trùng tên trên máy khác sẽ không được tính vào. Tổng theo ứng dụng là mặc định; các đường biểu diễn tiến trình con là tùy chọn bật thêm và không được cộng vào tổng của tiến trình cha.

- Chọn một thẻ chuỗi dữ liệu bằng con trỏ hoặc bàn phím để ẩn/hiện nó, và so sánh trực tiếp các nguồn CPU và bộ nhớ có nhãn (bao gồm các chỉ số rút gọn dễ tiếp cận trên màn hình di động).
- **Data** mở ra một bảng có thể cuộn bằng bàn phím hiển thị giá trị mới nhất, trung bình, đỉnh, số lượng mẫu và thời điểm lấy mẫu cuối cùng. Giá trị trung bình và đỉnh phản ánh các khoảng gộp được trả về, không phải cực trị ở mức sự kiện thô.
- Các khoảng gộp bị thiếu sẽ làm đứt đoạn đường biểu đồ. Một cửa sổ không có dữ liệu và một truy vấn thất bại có trạng thái khác nhau; các lần làm mới thất bại vẫn giữ lại biểu đồ trước đó kèm theo cảnh báo hiển thị rõ ràng.
- **Live** điều khiển chu kỳ thăm dò 10 giây. Thao tác làm mới thủ công vẫn luôn khả dụng. Việc thay đổi phạm vi hoặc cửa sổ thời gian sẽ tải lựa chọn đó một lần ngay cả khi Live đang tạm dừng.
- Việc tiếp nhận nhật ký được tính rõ ràng trên toàn daemon. Bảng **Log store** tùy chọn hiển thị số lượng tích lũy cho tất cả các dự án, độc lập với cửa sổ thời gian đang chọn. Quá trình quét kho lưu trữ chỉ chạy khi bảng đang mở rộng, tự động tối đa mỗi phút một lần.
- Quản trị viên có quyền `OmnitronTelemetry.previewReset` và `OmnitronTelemetry.resetHistory` có thể mở **Reset history** từ **Metrics** để xem trước và cắt bớt lịch sử số liệu của controller (`RESET METRICS` hoặc `RESET BOTH` trong `ReviewDialog`), kèm tùy chọn **Check audit record** nếu không rõ phản hồi.

Sử dụng [Trình tạo Dashboard](#dashboard-builder) trong một trong hai không gian làm việc để tạo các bảng hiển thị. Các biểu đồ CPU và bộ nhớ của nó sử dụng cùng các quan sát được lưu giữ như trang **Metrics** của dự án.

### Cấu trúc liên kết {#topology}

Thao tác **Workspace** mở [trình chỉnh sửa mục tiêu](./topology.md): các bản nháp có đánh phiên bản, kiểm tra tính hợp lệ của vị trí đặt, bằng chứng kết nối và bước chấp thuận sau rà soát. Các mục tiêu đã chấp thuận tách biệt với cấu hình triển khai và khởi động lại; trình chỉnh sửa này không thực thi việc di chuyển khi đang chạy.

`/topology` là sơ đồ triển khai được dựng từ `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` và `OmnitronInfra.listContainers`. Sơ đồ hiển thị các máy, ứng dụng, dịch vụ đã cấp phát và gateway của stack đang chọn. Các cạnh biểu diễn quyền sở hữu hoặc phụ thuộc dịch vụ đã khai báo, không phải lưu lượng mạng quan sát được. Kết quả đọc không đầy đủ sẽ được gắn nhãn rõ ràng.

Đồ thị mở ra ở tỷ lệ dễ đọc (100% khi vừa một thẻ), thay vì thu nhỏ mọi bản triển khai vào vừa cửa sổ. Các thẻ Prism nhỏ gọn hiển thị tên, trạng thái và các chỉ số chính; danh sách tiến trình, mã định danh image và cấu hình đầy đủ nằm trong trình kiểm tra. Đồ thị phụ thuộc sử dụng các làn bên tiêu thụ/bên cung cấp với rãnh định tuyến rõ ràng; trên màn hình hẹp chúng chuyển thành một cột. Các đồ thị không có bằng chứng phụ thuộc sử dụng lưới gọn. Trình kiểm tra Connections giải thích bằng chứng cho từng liên kết.

Thanh công cụ cung cấp tìm kiếm node, chế độ xem đồ thị và danh sách, thu phóng, khóa vị trí, toàn màn hình và làm mới. **Fit graph** hiển thị toàn bộ các node. Nhấp vào tỷ lệ phần trăm để quay lại mức thu phóng dễ đọc. Kéo vùng vẽ để di chuyển khung nhìn, chụm tay để thu phóng, hoặc giữ Ctrl/Command trong khi cuộn để thu phóng. Khi vùng vẽ đang được focus, các phím mũi tên dùng để di chuyển khung nhìn, `+` và `-` để thu phóng, `0` để thu vừa toàn bộ đồ thị và `1` để khôi phục chế độ xem dễ đọc. Bản đồ thu nhỏ có phần lề bao quanh khung nhìn của nó và xuất hiện khi vùng vẽ đủ chỗ, kể cả khi trình kiểm tra đang mở.

Kéo một thẻ để đặt lại vị trí. Một thẻ đang được focus có thể di chuyển bằng các phím mũi tên. Giữ phím Shift để di chuyển xa hơn. **Lock node positions** giúp tránh việc di chuyển ngoài ý muốn. Vị trí đặt được lưu giữ qua các lần thăm dò và tải lại trang trong trình duyệt này cho dự án và stack đang chọn. **Arrange nodes** xóa các vị trí đó và khôi phục bố cục thích ứng. Việc tìm kiếm hoặc chọn một node sẽ đưa nó vào khung nhìn ở tỷ lệ dễ đọc. Di chuyển thẻ chỉ thay đổi vị trí của nó trên bản đồ.

Các liên kết đã khai báo sử dụng các cổng riêng biệt và uốn vòng quanh các thẻ nằm chắn giữa. Các phụ thuộc dùng chung sử dụng các đường dẫn tách biệt. Kết nối giữa các thẻ trong cùng một cột tận dụng khoảng trống bên cạnh chúng. Vùng vẽ rộng đặt các nhóm triển khai cạnh nhau. Màn hình hẹp hiển thị thành một cột. Chọn một node để làm nổi bật các liên kết trực tiếp của nó hoặc chọn **Focus links** để cô lập chúng. Mở **Connections** để xem bằng chứng đã ghi nhận. Nếu một thẻ chắn đường nối, mối quan hệ của nó vẫn khả dụng trong danh sách này.

Việc chọn một node sẽ mở trình kiểm tra bên cạnh đồ thị trên cửa sổ rộng và dạng trang hộp thoại trên màn hình hẹp. Các tab Prism cung cấp thông tin tổng quan, kết nối, cấu hình, số liệu và nhật ký hiện có. Lịch sử CPU/bộ nhớ cho ứng dụng cục bộ lấy từ dịch vụ số liệu, không phải từ các mẫu được tạo giả khi ngăn kéo mở ra. Các chỉ số được cập nhật theo chu kỳ thăm dò; thay đổi phạm vi sẽ xóa lựa chọn cũ. Dung lượng máy chủ không xác định sẽ không được hiển thị dưới dạng đồng hồ đo. Các nút điều khiển vòng đời cục bộ tuân theo quyền của Console; ứng dụng từ xa vẫn được quản lý thông qua stack sở hữu chúng.

### Container {#containers}

`/containers` trong không gian làm việc Omnitron hiển thị danh mục Docker của bộ điều khiển (controller) này, bao gồm cả các container thuộc tầng điều khiển (control-plane) và các container chưa được gán. Trong một dự án, **All stacks** hiển thị các container cục bộ thuộc sở hữu của dự án đó và liên kết tới các stack từ xa của dự án. Việc chọn một stack cục bộ sẽ thu hẹp bảng theo các nhãn sở hữu đã đăng ký của stack đó. **Local total** đếm số hàng trong phạm vi đó.

Việc chọn một stack từ xa hoặc stack cụm (cluster) sẽ hiển thị hạ tầng chỉ đọc được nhóm theo node, với cùng các quan sát như trang chi tiết stack. Mỗi hàng khả dụng hiển thị dịch vụ và container cùng các cổng đã báo cáo, vòng đời, trạng thái sức khỏe và cấu hình thiết lập. Một node có thể báo cáo danh mục trống. Danh mục không khả dụng sẽ hiển thị phạm vi bao phủ và mọi lý do được báo cáo. Mở rộng **Configured services** để kiểm tra các khai báo có trạng thái runtime chưa được quan sát.

Truy cập trực tiếp sẽ tải các vị trí stack còn thiếu thông qua kho lưu trữ dự án dùng chung. Các vị trí chưa biết sẽ hiển thị trạng thái đang tải; các lượt đọc thất bại sẽ giải thích lỗi và cung cấp nút Retry. Trang không bao giờ coi siêu dữ liệu stack không khả dụng là bằng chứng cho thấy không có stack từ xa nào tồn tại. Thanh trạng thái phụ trách việc làm mới liên tục và các tiến trình đọc đồng thời sẽ dùng chung một yêu cầu.

Danh mục hiển thị trạng thái quan sát được, image, sức khỏe, các cổng đã publish và phạm vi. **Not reported** không đồng nghĩa với việc xác nhận tình trạng sức khỏe. Bạn có thể kiểm tra log từ một hàng. Các thao tác khởi động, dừng, xóa và tải log gắn mỗi thay đổi với đúng Docker ID của container đã xem xét (`expectedContainerId`), hiển thị tiến trình trên container bị ảnh hưởng và ngăn các hành động trùng lặp đồng thời để một cú nhấp chuột cũ không thể tác động lên container đã được tạo lại. Sau một yêu cầu vòng đời, Console sẽ làm mới danh mục quan sát được trước khi bật lại hành động khác. Việc hết thời gian chờ hoặc mất kết nối RPC đồng nghĩa với việc không có xác nhận phản hồi: thao tác có thể đã hoàn tất trước đó. Console hiển thị sự không chắc chắn đó và không bao giờ tự động chạy lại thay đổi. Nếu việc làm mới cũng thất bại, bảng sẽ giữ lại danh mục gần nhất kèm một lỗi đọc riêng biệt; hãy kiểm tra trạng thái hiện tại trước khi thử lại. Các lỗi khác vẫn giữ nguyên lý do đã báo cáo. Các hành động vòng đời vẫn tuân theo vai trò và quyền sở hữu. Chỉ báo **Read only** giải thích các giới hạn của cụm hoặc nền tảng; hãy focus vào chỉ báo đó để xem lý do.

### Triển khai {#deployments}

Mở **Deployments** trong không gian làm việc hệ thống để xem các lượt truyền tải và các lần khởi chạy đã được ghi nhận trên các dự án. Chọn một dự án hoặc stack để thu hẹp bảng. Một stack đã ghi nhận có chủ sở hữu xác định sẽ liên kết tới stack của dự án đó. Mở **Stacks** để kiểm tra trạng thái hiện tại của nó, **Releases** để chọn một bản dựng hoặc **Audit** để xem toàn bộ lịch sử sự kiện.

Bảng mặc định hiển thị lần khởi chạy được ghi nhận gần nhất cho mỗi stack, bao gồm nguồn, tác nhân thực hiện và bản phát hành (release) nếu có ghi nhận. Điều này không chứng minh được thành phần nào đang chạy ở thời điểm hiện tại. Bảng ứng dụng cũ riêng biệt lưu giữ các bản ghi cũ hơn, vốn chỉ có nhãn phiên bản được yêu cầu và trạng thái thành công mà không xác lập một đợt triển khai artifact thực sự. Đường dẫn thay đổi cũ của nó đã bị vô hiệu hóa ở cả RPC lẫn Console; hãy sử dụng quy trình release/stack để triển khai hoặc quay về bản phát hành trước đó.

Các quan sát truyền tải tuân theo dự án và stack đã chọn, bao gồm cả các cấu hình đã nhập. Mỗi hàng hiển thị node, ứng dụng, giai đoạn cuối cùng và thông điệp chẩn đoán. **Transfer details** cung cấp ID thao tác, thời điểm quan sát và ID bản phát hành (nếu có). Một quan sát bị cũ hoặc gián đoạn sẽ hiển thị rằng trạng thái hoàn tất chưa được xác định. Các bộ điều khiển đời cũ hơn có thể trả về các quan sát chưa gán nguồn, những mục này có một danh sách mở rộng riêng. Trang chỉ yêu cầu các chế độ xem mà người dùng hiện tại được phép truy cập. CLI cũng cung cấp các quan sát tương tự thông qua `omnitron stack progress`.

### Cảnh báo {#alerts}

Mở **Alerts** trên thanh điều hướng toàn cục để xem cảnh báo trên tất cả không gian làm việc. Khi thanh trạng thái hiển thị số lượng cảnh báo đang kích hoạt, hãy chọn vào đó để đi thẳng tới **Active Alerts** tại `/alerts#firing`. Thao tác này cũng hoạt động từ không gian làm việc của một dự án. Liên kết trên thanh trạng thái yêu cầu quyền đọc tóm tắt cảnh báo, cảnh báo đang hoạt động và các quy tắc.

Thông báo trên máy tính và âm thanh sử dụng quyền đọc cảnh báo đang hoạt động. Lần đọc thành công đầu tiên sẽ ghi nhận những cảnh báo nào đang được kích hoạt sẵn. Các cảnh báo tiếp theo có mức độ nghiêm trọng từ ngưỡng đã chọn trong **Settings** trở lên có thể thông báo cho bạn từ bất kỳ trang nào, kể cả từ một tab đang chạy nền. Việc thu hồi quyền truy cập hoặc đăng xuất sẽ hủy bỏ các lượt đọc đang chờ. Một phiên mới được cấp quyền sẽ bắt đầu với danh sách cảnh báo đang hoạt động riêng của nó.

Danh sách đang hoạt động hiển thị tối đa 100 cảnh báo kích hoạt gần nhất cùng mức độ nghiêm trọng, thông điệp và thời điểm kích hoạt. Một cảnh báo đã được xác nhận vẫn nằm trong danh sách cho đến khi được giải quyết. Nếu các cảnh báo đã tự kết thúc trước khi bạn mở liên kết, mục này sẽ hiển thị rằng không có cảnh báo nào đang hoạt động. Việc xác nhận cảnh báo và chỉnh sửa quy tắc của cảnh báo đều yêu cầu quyền tương ứng; các thao tác cập nhật và xóa quy tắc sẽ truyền `expectedRevision` mang tính lạc quan để các chỉnh sửa đồng thời thất bại một cách rõ ràng thay vì âm thầm ghi đè lên nhau.

Ngăn kéo **Notifications** hợp nhất (được xây dựng bằng `NotificationCenter` của Prism) kết hợp thông báo cảnh báo và thông báo luồng vào một bảng tin duy nhất và đồng bộ hóa trạng thái đã đọc riêng theo từng tài khoản giữa các tab thông qua `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` cùng sự kiện đẩy `daemon.inbox_changed`. Các hộp thoại xem xét sử dụng `ReviewDialog` của Prism để tiêu đề và các nút xác nhận luôn nằm trong tầm nhìn khi cuộn qua các danh mục dài.

### Pipeline {#pipelines}

Mở **Pipelines** để chỉnh sửa các định nghĩa và **Runs** để kiểm tra các bước của một lượt chạy đã được ghi nhận. Không gian làm việc được chọn sẽ lọc các định nghĩa theo mục tiêu hiện tại của chúng và lọc các lượt chạy theo mục tiêu đã lưu tại thời điểm tiếp nhận; bạn có thể tìm kiếm trực tiếp các lượt chạy và kiểm tra tên tự động hóa gốc của từng lượt chạy cùng với phạm vi mục tiêu của nó. Một định nghĩa có mục tiêu ở nhiều stack sẽ xuất hiện trong từng không gian làm việc khớp điều kiện. Biên nhận cũ chỉ có thông tin dự án sẽ xuất hiện dưới mục **All stacks** của dự án đó. Từ một lượt chạy bị gián đoạn, hãy dùng **Inspect remote receipts** để kiểm tra mục tiêu hoặc **Continue remaining steps** để tiếp tục phần công việc đã xem xét.

### Trace {#traces}

`/traces` là trình xem trace phân tán ở phạm vi hệ thống, được hỗ trợ bởi `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` và `OmnitronTraces.getServiceMap`. Việc điều hướng từ `traceId` của một mục nhật ký sẽ mở và tải trực tiếp các trace khớp trong một truy vấn duy nhất mà vẫn giữ nguyên ngữ cảnh điều hướng. Cả hai RPC danh sách và bản đồ dịch vụ đều chạy song song thông qua `Promise.allSettled` theo chu kỳ thăm dò 15 giây (hỗ trợ làm mới thủ công qua nút trên thanh công cụ hoặc phím `R`), nhờ đó lỗi ở một endpoint chỉ hiển thị cảnh báo chứ không làm trống chế độ xem còn lại.

Lọc danh sách trace gần đây (tối đa 50 trace khớp, được phân trang qua `AdminDataTable`) theo **Service**, **Operation** và **Min duration (ms)**, hoặc đặt lại toàn bộ bộ lọc chỉ với một cú nhấp chuột. Mở rộng một hàng trace sẽ mở hệ thống phân cấp **SpanWaterfall**, hiển thị dịch vụ, thao tác, thanh dòng thời gian tương đối, thời lượng và nhãn trạng thái `ok` / `error` của từng span. Bên cạnh danh sách, **Service Map** lập bảng số lượng lời gọi từ nguồn tới đích, độ trễ trung bình và tỷ lệ phần trăm lỗi (được làm nổi bật khi tỷ lệ lỗi vượt quá 5%).

### Node {#nodes}

`/nodes` — danh mục node trong cụm máy chủ. Đối với từng node:
- Trạng thái, hostname, dấu thời gian lần cuối được nhìn thấy.
- Thanh thời gian hoạt động (90 ngày với các phân đoạn xanh lá/vàng/đỏ — được hỗ trợ bởi `getUptimeBar`).
- Thời điểm kiểm tra sức khỏe được ghi nhận gần nhất sẽ làm mới cùng trạng thái node, độc lập với quá trình tổng hợp lịch sử chậm hơn. Nếu lượt đọc lịch sử không khả dụng, hệ thống sẽ giữ lại bằng chứng gần nhất và hiển thị cảnh báo.
- Kiểm tra kết nối SSH.
- Các hành động trên từng node: rút tải (drain), xóa, chỉnh sửa.
- Việc chỉnh sửa host, cổng SSH, người dùng hoặc phương thức xác thực của một node sẽ xóa mọi bản nháp thông tin đăng nhập SSH đã nhập và chặn nút **Save** cho đến khi một khóa trong danh sách hoặc mật khẩu được chọn tường minh cho đích mới; các khóa được phát hiện sẽ không bao giờ được tự động chọn. Đổi tên node vẫn giữ nguyên thông tin đăng nhập đã lưu. Việc thay thế một khóa đã mã hóa yêu cầu nhập cụm mật khẩu (passphrase) mới hoặc tích chọn tường minh tùy chọn xóa cụm mật khẩu đã lưu. Việc mất quyền truy cập khám phá khóa chỉ xóa các trường khóa và cụm mật khẩu.
- **Diagnose** báo cáo việc tham gia cụm, các ứng dụng node không khỏe mạnh (cho hết hạn các kiểm tra sẵn sàng cũ thay vì hiển thị các lần đạt trước đây như trạng thái hiện tại) và các thao tác nhận lệnh được backend đó công bố; bộ lọc node không khỏe mạnh vẫn giữ tiêu điểm khi điều tra chẩn đoán theo phạm vi. Thiếu bằng chứng tham gia từ một daemon cũ hơn sẽ được hiển thị là không xác định.

Trong **Nodes → Managed backend updates**, quản trị viên chọn bản dựng và thứ tự máy chủ. **Stage from controller catalog** phân phối một runtime niêm phong phù hợp tới từng máy chủ. Quá trình chuẩn bị trả về một liên kết ngay lập tức và hiển thị tiến trình thẩm định. Hãy xem xét ứng viên, chủ sở hữu và mục tiêu khôi phục của từng máy chủ trước khi chọn **Apply reviewed plan**. Người xem có thể mở lại biên nhận để xem phần nào đã hoàn tất và quá trình thực thi đã dừng ở đâu. Xem [bàn giao cụm máy chủ](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) để biết cách chuẩn bị artifact, các lệnh CLI và quy trình khôi phục.

### Sao lưu {#backups}

Mở **Infrastructure → Backups** (`/backups`, phạm vi hệ thống) để kiểm tra phạm vi bao phủ sao lưu, bản ghi lưu trữ và biên nhận thao tác mà không thực hiện thay đổi nào. Trang yêu cầu ít nhất một trong các quyền `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` hoặc `OmnitronBackups.listOperations`. Mỗi tab tải độc lập khi mở kèm nút **Refresh** thủ công và ẩn các hàng trước đó nếu lượt đọc thất bại:

- **Coverage** (`getBackupStatus`): cảnh báo tạm dừng tiếp nhận hoặc thao tác chưa được xác nhận, các lịch trình đã cấu hình (lần chạy tiếp theo, kết quả lần đạt gần nhất, số lần thất bại, số mục bị bỏ qua và loại trừ), các ngoại lệ theo lịch trình và phạm vi bao phủ theo từng stack.
- **Archives** (`listBackups`): bảng có thể tìm kiếm theo nguồn gốc, cơ sở dữ liệu, bucket hoặc ID bản lưu trữ kèm ngày giờ UTC và kích thước, ghi chú rõ các nguồn gốc cũ chưa được ghi nhận và phạm vi phần thân đối tượng.
- **Operations** (`listOperations`): các biên nhận sao lưu/khôi phục đang chờ và đã xem xét, bao gồm ID thao tác và các trạng thái `Reviewed · outcome still unknown`.

Các bản ghi lưu trữ và tên lịch trình được hiển thị lấy từ chỉ mục của bộ điều khiển; chúng không xác minh khả năng kết nối tới đích lưu trữ hay chứng minh khả năng sẵn sàng khôi phục. Hãy sử dụng [`omnitron backup`](./cli.md#backups) để thực hiện thay đổi và khôi phục vận hành.

### Dự án {#projects}

`/projects` là danh bạ dự án phạm vi toàn hệ thống, được làm mới mỗi 15 giây
khi tab đang hiển thị và được phản chiếu bởi trình chuyển đổi workspace trên
phần đầu trang. Tìm kiếm các dự án đã đăng ký theo tên hoặc đường dẫn; mỗi thẻ
hiển thị tên hiển thị và định danh danh bạ của dự án, số lượng stack đang hoạt
động so với tổng số stack đã đăng ký (tách riêng nguồn cấu hình chính và nguồn
cấu hình đã nhập), đường dẫn thư mục tuyệt đối, các stack đã bật và thời gian
đã đăng ký; chọn thẻ sẽ mở workspace của dự án đó. Các chỉnh sửa đăng ký có cơ
chế bảo vệ chống đánh giá cũ khi siêu dữ liệu dự án thay đổi đồng thời.

Các thao tác khả dụng tuân theo quyền hạn của `OmnitronProject`:

- **Tạo dự án** (`reviewProjectCreation` và `createProject`) — khởi tạo khung
  cho một dự án mẫu đã được xem xét.
- **Thêm dự án hiện có** (`addProject`) — đăng ký một thư mục kho lưu trữ hiện
  có chứa cấu hình Omnitron (sau khi xem trước bằng
  `omnitron init --existing --check`).
- **Nhập các stack** (`importConfiguration`) — đính kèm các cấu hình stack trong
  thư mục con vào dự án đã chọn.
- **Cài đặt dự án** (`updateProject`) — cập nhật đường dẫn kho lưu trữ đã đăng
  ký và liệt kê các cấu hình stack được đính kèm.
- **Xóa dự án** (`removeProject`) — hủy đăng ký dự án mà không xóa bất kỳ tệp
  nào trên đĩa. Thao tác xóa vẫn bị vô hiệu hóa khi `runningStacks > 0` cho đến
  khi tất cả các stack đang chạy trong dự án đó được dừng lại.

### Hệ thống {#system}

Mở `/system` để kiểm tra máy chủ đang chạy daemon. **Host** chọn daemon đang kết nối hoặc một node mesh đã đăng ký khi vai trò của bạn cho phép đọc từ xa. Node đã chọn và tab chi tiết được lưu trong URL. Mỗi kết quả đọc xác định máy chủ báo cáo, thời gian thu thập và thời lượng. **Live** thăm dò mỗi năm giây khi tab đang hiển thị. Tạm dừng nó để so sánh các con số hoặc dùng **Refresh system snapshot** để thực hiện một lần quan sát.

Trong Omnitron 0.4.15, **Inspect storage** mở các chỉ số phần cứng khi máy chủ được chọn báo cáo lỗi. Trên tab **Storage**, trạng thái phần cứng và dung lượng hệ thống tệp vẫn hiển thị độc lập. Bạn có thể thấy có bao nhiêu thành viên mirror đang đồng bộ ngay cả khi hệ thống tệp còn nhiều dung lượng trống. Xem [Chẩn đoán mirror bị suy giảm](diagnostics.md#host-storage-health).

Controller yêu cầu node đã chọn cung cấp snapshot của chính nó qua mesh đã xác thực. Cả hai đầu đều phải hỗ trợ thao tác đọc này. Nếu một node cũ hơn từ chối thông tin xác thực mesh, trang sẽ nêu tên node và quyền cần kiểm tra. Người dùng có vai trò viewer có thể chọn node. Thông tin xác thực của node chỉ có thể phản hồi cho chính máy chủ của nó.

Tải CPU, bộ nhớ đã cam kết, mount đầy nhất và thông lượng mạng dùng chung một phần tóm tắt gọn nhẹ. **Overview** bao gồm thời gian hoạt động của máy chủ và daemon, bộ nhớ tiến trình, bản build được báo cáo và tải từng nhân có thể mở rộng. **Storage** liệt kê tất cả các mount được báo cáo theo mức độ sử dụng cùng dung lượng byte khả dụng. **Network** liệt kê các giao diện mạng ngoài được báo cáo với cả hai họ IP và tốc độ liên kết. Trên các peer đã cập nhật, tốc độ tổng hợp các giao diện mạng ngoài đang hoạt động ngay khi có mẫu dữ liệu. Các peer cũ hơn báo cáo phạm vi lấy mẫu mạng ban đầu của chúng.

Một snapshot một phần sẽ nêu tên từng collector bị thiếu và lý do. Một peer không khả dụng giữ lại quan sát cuối cùng của chính nó kèm cảnh báo. Việc chuyển đổi máy chủ sẽ xóa kết quả đọc trước đó. Snapshot cũ hơn 15 giây được đánh dấu là cũ. Đồng hồ từ xa chạy nhanh hơn 15 giây sẽ được báo cáo riêng. CLI và các agent có thể lấy cùng snapshot đó bằng lệnh `omnitron --json system --node <id>`.

### Trình tạo Bảng điều khiển {#dashboard-builder}

Mở `/dashboard-builder`, chọn một bảng điều khiển, sau đó chọn **Edit layout**. **Add panel** cho phép bạn chọn số lượng ứng dụng và tổng tài nguyên, lịch sử CPU hoặc bộ nhớ được lưu giữ, lỗi và khởi động lại, runtime của controller, hoặc các cảnh báo đang kích hoạt. Đặt tiêu đề, chiều rộng và tên ứng dụng chính xác tùy chọn. Một bảng ứng dụng sẽ đi theo dự án và stack đã chọn. Các bảng controller xác định rõ phạm vi của chúng.

Sử dụng các tùy chọn của bảng để chỉnh sửa, di chuyển lên trước hoặc ra sau (bao gồm
di chuyển trực tiếp bằng bàn phím có bảo vệ xung đột trước các chỉnh sửa bố cục
đồng thời), hoặc xóa bỏ nó. Các thao tác này hoạt động được từ bàn phím. Các thẻ tự động sắp xếp lại thành một cột trên màn hình hẹp. Thao tác **Data** của biểu đồ mở ra các quan sát chính xác đằng sau nó. Biểu đồ lịch sử sử dụng các mẫu được lưu giữ với dấu thời gian gốc của chúng. Các mẫu bị thiếu sẽ để lại khoảng trống. Nguồn không khả dụng hoặc thiếu quyền sẽ hiển thị trên bảng bị ảnh hưởng. Một yêu cầu cảnh báo thất bại không thể biến thành số đếm bằng không.

Khi **Live** đang tạm dừng, việc chọn một nguồn dữ liệu hoặc cửa sổ lịch sử khác sẽ đọc dữ liệu đó một lần. **Refresh** yêu cầu một lần quan sát khác.

**Dashboard options → Settings** thay đổi tên, khoảng thời gian làm mới và cửa sổ lịch sử. **New dashboard** bắt đầu một bảng trống. **Duplicate** tạo một bố cục độc lập. **Export layout** và **Import layout** truyền tải JSON có phiên bản giữa các trình duyệt. Quá trình nhập sẽ xác thực bố cục và tạo một bảng điều khiển riêng biệt. Các chỉnh sửa bố cục được lưu trong trình duyệt này. Nếu bộ nhớ lưu trữ từ chối ghi, hãy xuất bố cục phiên làm việc trước khi đóng. Tài liệu chứa các định nghĩa bảng và bộ lọc. Các số đo và quyền hạn đến từ Console tiếp nhận.

### Cài đặt {#settings}

`/settings` sử dụng bốn tab Prism cho tài khoản đã đăng nhập và các tùy chọn cảnh
báo cục bộ trên trình duyệt:

- **General** — hiển thị hồ sơ tài khoản hiện tại (tên đăng nhập, tên hiển
  thị, vai trò, ID người dùng) cùng với thẻ **Backend runtime**
  (`BackendRuntimeCard`).
- **Security** — tự đổi mật khẩu được xác thực phía client bằng
  `consolePasswordError` trước khi gọi `OmnitronAuth.changePassword`.
- **Sessions** — liệt kê các phiên đang hoạt động từ
  `OmnitronAuth.getActiveSessions`, đánh dấu phiên `current`, thu hồi từng phiên
  không phải phiên hiện tại qua `OmnitronAuth.signOut` và cung cấp **Revoke All
  Others** khi có nhiều hơn một phiên khác đang hoạt động.
- **Notifications** — các nút bật/tắt cục bộ trên trình duyệt (`localStorage`)
  cho thông báo trên màn hình (yêu cầu quyền `Notification` của trình duyệt khi
  bật), cảnh báo âm thanh và ngưỡng mức độ nghiêm trọng tối thiểu
  (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

Lựa chọn giao diện (**Light**, **Dark**, **Use system theme**) nằm trong menu
**Account** trên phần đầu trang thay vì một tab Cài đặt riêng.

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

Token truy cập được lưu trong `sessionStorage` dưới khóa `omnitron_token` (thông
qua `SessionTokenStorage` của Prism). Đăng xuất sẽ xóa khóa này và gọi
`OmnitronAuth.signOut({ sessionId })`. Các phương thức `signIn`,
`validateToken`, `validateSession`, `refreshSession` và `signOut` khai báo quyền
truy cập transport ẩn danh. Session ID vẫn đóng vai trò thông tin xác thực
bearer; việc đăng xuất đã xác thực còn kiểm tra thêm quyền sở hữu.

## RBAC trong giao diện người dùng {#rbac-in-the-ui}

Ứng dụng web sử dụng ba vai trò người dùng của daemon (`viewer`, `operator`, `admin`) thông qua `OmnitronAccess.describe()`. Phản hồi được xây dựng từ các RPC decorator và quy tắc phân quyền đang hoạt động. Không có ma trận vai trò nào được duy trì độc lập trên trình duyệt.

| Bề mặt | Hành vi |
| --- | --- |
| Điều hướng và các trang được bảo vệ | Chỉ hiển thị khi phương thức đọc nền tảng được cấp quyền (`/audit` yêu cầu cả `OmnitronAudit.available` và `OmnitronAudit.list`; `/pipelines` của dự án yêu cầu `OmnitronPipelines.listWorkspace`; `/backups` yêu cầu bất kỳ quyền đọc `OmnitronBackups` nào) |
| Điều khiển thay đổi và hộp thoại | Ẩn khi năng lực RPC tương ứng không có mặt |
| Access | Hiển thị các quyền phương thức của tài khoản hiện tại; các điều khiển tài khoản quản trị viên yêu cầu quyền riêng của chúng |
| Không gian làm việc SSH | Chỉ dành cho quản trị viên, có kiểm tra phiên trực tiếp và quyền sở hữu trên mọi thao tác |
| Cài đặt | Các tùy chọn tài khoản/phiên hiện tại và thay đổi mật khẩu |

`useAccess()` và `Can` tiêu thụ các năng lực `service.method` định kiểu; `AccessBoundary` sử dụng điểm vào xác thực chỉ dành cho guard của Prism. Việc xác minh bị thiếu hoặc thất bại sẽ không cấp bất kỳ quyền nào. Daemon thực thi độc lập mọi yêu cầu. Xem [Quyền truy cập Console](./access.md) để biết các giới hạn và điểm mở rộng.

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

Các kênh được xác thực dựa trên `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'`, v.v. — các tên không hợp lệ trả về `400 Bad Request`), và `unsubscribe()` không nhận tham số vì nó giải phóng đăng ký của peer đang gọi. Console sử dụng hai transport cho một API Netron. Các lệnh gọi định kiểu như `OmnitronLogs.queryLogs` và `OmnitronNodes.getKernelRollout` sử dụng transport HTTP dưới `/netron/` (phân biệt giữa lỗi rớt transport mơ hồ và lỗi đã được xác nhận bằng `isLostRpcAcknowledgement` từ `@omnitron-dev/omnitron/dto/services`). Các sự kiện đẩy sử dụng transport WebSocket tại `/ws`. Trình duyệt xác thực peer Netron của mình và đăng ký thông qua `OmnitronEvents`.

Ứng dụng web đăng ký thông qua một `DaemonWsClient` duy nhất
(`src/netron/ws-client.ts`) cung cấp dữ liệu cho store thời gian thực dùng
chung. Thanh trạng thái giữ một đăng ký xuyên suốt Console đã xác thực, bao gồm
cả khi vào trực tiếp Access, Files hoặc Terminal. Các đăng ký trang dùng chung
cùng một kết nối; việc rời khỏi một trang không ngắt kết nối của thanh trạng thái.

**Live** có nghĩa là cả xác thực và đăng ký sự kiện đều đã thành công.
**Polling** có nghĩa là cơ chế đẩy không khả dụng và việc thăm dò có giới hạn
đang cung cấp các bản cập nhật. Việc giải phóng consumer cuối cùng sẽ đặt lại
trạng thái kết nối ngay lập tức; một trang đã kết nối trước đó không thể để lại
chỉ báo Live cũ. Việc đăng xuất và các phiên bị thu hồi sẽ đóng các đăng ký của
chúng. Các quy tắc này áp dụng cho mọi vai trò được ủy quyền.

## Các chế độ build / chạy {#build--run-modes}

### Chế độ dev {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

RPC client sử dụng `baseUrl` tương đối, vì vậy Vite dev server đóng vai trò proxy cho daemon (xem `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP của daemon) và `/ws` → transport Netron WebSocket của daemon trên `:9802`. Daemon phải đang chạy sẵn (`omnitron up`).

Dev server được đặt có chủ đích ở cổng `9810`, nằm ngoài dải `9800`–`9803`. Trước đây nó từng yêu cầu cổng `9802` — cổng WebSocket của daemon — nên không thể khởi động trong khi daemon mà nó kết nối tới đang chạy, và proxy `/ws` của chính nó lại trỏ ngược về chính nó. Hãy đăng nhập bằng cùng tài khoản bạn dùng cho bản production build — migration `001_initial_schema` khởi tạo sẵn một người dùng `admin` duy nhất với mật khẩu `admin` ở lần khởi chạy daemon đầu tiên, và mật khẩu này phải được đổi qua Settings → Security trước khi phơi ra bên ngoài. Quá trình khởi động Console sẽ lùi về loopback trong khi thông tin khởi tạo mặc định này vẫn còn được sử dụng. Một master sẽ từ chối đăng ký TCP/HTTP/WebSocket công khai cho đến khi bước kiểm tra thông tin xác thực xác nhận mật khẩu mặc định không còn được chấp nhận; nếu bước kiểm tra không khả dụng thì việc công bố cũng bị từ chối.

### Bản build production {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Bundle đã biên dịch được đặt trong `webapp/dist/`. Nó **không** được daemon phục vụ trực tiếp — `omnitron webapp start` khởi chạy một container `omnitron-nginx` mount `dist/`, phục vụ trên `:9800`, và reverse-proxy `/netron/*` tới HTTP listener của daemon (`:9801`) cũng như `/ws` tới WebSocket transport của nó (`:9802`).

Một container nginx đang chạy có thể đọc trực tiếp thư mục này. Để kiểm thử trong lúc Console đang phục vụ lưu lượng, hãy sử dụng [bản build cô lập](#publishing-console-updates) từ thư mục gốc của repository Omni. Thư mục đầu ra phải là thư mục mới.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Hãy kích hoạt backend và frontend cùng lúc khi một thay đổi bổ sung thêm các dịch vụ RPC. `OmnitronAccess` và `OmnitronTerminal` được đăng ký trong quá trình khởi động master; việc chỉ sao chép tài nguyên trình duyệt không thể kích hoạt chúng. Hãy lên kế hoạch khởi động lại daemon xoay quanh các workload đang được giám sát, xác minh các dịch vụ mới qua CLI, rồi mới chuyển đổi tài nguyên được phục vụ. Giữ lại bản frontend trước đó để có thể rollback.

Trước khi khởi động lại, hãy ghi nhận trạng thái của từng ứng dụng và trạng thái tiến trình con, không chỉ số lượng đang online tổng hợp. Kiểm tra xem các tệp thực thi native vẫn còn tồn tại, đồ thị phụ thuộc đã cài đặt phân giải đúng instance Titan dự kiến, và các bước kiểm tra runtime bất biến đều đạt. Các tiến trình chạy lâu vẫn có thể duy trì trạng thái khỏe mạnh sau khi các dependency trên đĩa của chúng đã trở nên không tương thích cho một lần khởi động mới.

Hãy lưu giữ bản backend, frontend, cấu hình trước đó, bản snapshot cơ sở dữ liệu nhất quán, các lockfile và các artifact phụ thuộc thực tế. Chỉ riêng một revision mã nguồn hoặc một manifest hash không thể tái dựng lại một runtime liên kết phát triển chưa được lưu trữ thành gói. Không thay thế integrity hash cũ của một thử nghiệm để tiếp nhận các dependency mới; hãy đăng ký một nhánh tiếp nối riêng biệt và giữ lại các kết quả trước đó của nó.

Sau khi kích hoạt, hãy xác minh các quyền hiệu lực bằng `omnitron access show`, đối chiếu mọi tiến trình đã chạy trước đó với mốc ban đầu, và kiểm tra tình trạng sức khỏe của ứng dụng bên cạnh trạng thái tiến trình. Kiểm thử các giao diện admin, operator và viewer, thao tác thu hồi phiên và một kết nối SSH được xác minh độc lập. Xác minh rằng các thay đổi tin cậy và sự kiện vòng đời terminal đều xuất hiện trong Audit. Xóa các tài khoản kiểm thử tạm thời và đóng các shell kiểm thử sau khi xác minh xong.

### Mở webapp {#open-the-webapp}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron webapp build` | Biên dịch bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Khởi chạy container `omnitron-nginx` phục vụ tệp tĩnh + gateway (`-f`/`--force` tạo lại container) |
| `omnitron webapp stop` | Dừng và xóa container nginx |
| `omnitron webapp status` | Báo cáo container console có đang chạy / khỏe mạnh hay không |
| `omnitron webapp open` | Mở webapp đang chạy trong trình duyệt hệ thống (tự khởi chạy trước nếu đang dừng) |

Tất cả các lệnh vòng đời của Console đều hỗ trợ `--json` với một kết quả có cấu trúc duy nhất và không có văn bản mô tả tiến trình. Một bước xử lý tiếp theo bị lỗi sau khi khởi chạy thành công được báo cáo là `outcome: "applied"`, thay vì ngụ ý rằng Console đã bị dừng trở lại. Hãy dùng `omnitron --json webapp status` để kiểm tra trạng thái container quan sát được; xem [Kết quả đầu ra CLI và trạng thái vòng đời](./cli.md#webapp-console-ui).


## Bộ chuyển đổi dự án {#project-switcher}

Phần tiêu đề hiển thị workspace được định danh bởi URL hiện tại. Sử dụng menu workspace để quay lại một dự án. Việc mở một liên kết tới dự án khác sẽ đưa bạn đến chủ sở hữu của tài nguyên đó, ngay cả khi mở trong tab mới. Nút Quay lại của trình duyệt sẽ đưa về địa chỉ trước đó cùng bộ lọc stack của nó.

## Dữ liệu trống và không khả dụng {#empty--error-states}

Một danh mục kiểm kê hoàn tất với không có mục nào sẽ hiển thị trạng thái trống. Lỗi đọc ban đầu sẽ hiển thị thông báo lỗi kèm thao tác thử lại. Khi một lần làm mới thất bại sau một lần thành công trước đó, các trang giữ lại dữ liệu quan sát cuối cùng sẽ gắn nhãn là dữ liệu cũ. Việc từ chối truy cập sẽ xóa các giá trị đọc được bảo vệ trong giao diện bị ảnh hưởng. Một phản hồi đến muộn từ giao diện trước đó không thể điền lại dữ liệu vào giao diện này. Hãy kiểm tra workspace hiện tại và quyền hạn trước khi thử lại.

## Đặc điểm hiệu năng {#performance-characteristics}

- **Code-splitting** — mỗi trang đều được tải lười bằng `React.lazy`.
- **HMR** — Vite + SWC; tức thì trong môi trường dev.
- **Polling + push** — các trang thăm dò daemon theo chu kỳ và kho lưu trữ thời gian thực `zustand` dùng chung sẽ áp dụng các sự kiện được đẩy xuống; không có tầng cache TanStack/React Query. `usePolledResource` và `usePollingEffect` gắn việc thăm dò trong `useLayoutEffect` (chỉ cập nhật các callback ref sau khi render đã commit) để React `<Suspense>` ngắt kết nối bộ đếm thời gian và tạm dừng các lượt đọc nền khi một giao diện bị tạm hoãn hoặc bị ẩn, đồng thời các trình đọc danh mục kiểm kê đang được mount vẫn sẵn sàng trong các lượt thăm dò ở pha layout.
- **WebSocket** cho các subscriber `OmnitronEvents` — một socket `DaemonWsClient` cho mỗi tab.

## Thêm một trang mới {#adding-a-new-page}

1. Đặt trang dưới `src/pages/` và đăng ký route tải lười của nó trong `src/routes/index.tsx`.
2. Khai báo phạm vi hệ thống hoặc dự án của trang, các quyền RPC bắt buộc và hỗ trợ bộ lọc stack trong `src/routes/navigation.tsx`. Thanh bên, bảng lệnh và route guard đều đọc cùng một định nghĩa này. Sử dụng trình tạo URL workspace dùng chung cho các liên kết tới tài nguyên.
3. Đọc dữ liệu thông qua dịch vụ Netron định kiểu sẵn trong `src/netron/client.ts`. Tái sử dụng danh mục kiểm kê dùng chung cho dữ liệu dự án và `usePolledResource` cho các giá trị đọc được làm mới độc lập.
4. Kiểm thử việc truy cập trực tiếp, thay đổi workspace và vai trò có quyền tối thiểu có thể sử dụng trang đó.

## Các mô hình cần tránh {#anti-patterns}

- **Lưu trữ secret trong `localStorage`.** Chỉ sử dụng auth token; đối với các secret thực sự, `OmnitronSecrets` của daemon mới là nơi lưu trữ phù hợp.
- **Thăm dò thay vì đăng ký nhận sự kiện.** Khi `OmnitronEvents` đã phát ra thay đổi đó rồi, hãy sử dụng nó — giúp daemon tiết kiệm được rất nhiều lượt gọi RPC khứ hồi.
- **Bỏ qua `AuthGuard`.** Mọi route được bảo vệ đều phải nằm dưới wrapper `<AuthGuard>`; các bước kiểm tra xác thực rời rạc theo từng trang dễ bị lệch chuẩn.
- **Gọi trực tiếp daemon bằng `fetch`.** Hãy sử dụng các proxy dịch vụ có kiểu tĩnh từ `src/netron/client.ts` — chúng mang theo bearer token và cung cấp kiểu dữ liệu đầu cuối từ các DTO của daemon.

## Quản trị SSH và vai trò {#ssh-and-role-administration}

[Không gian làm việc SSH](./terminal.md) cung cấp các tab terminal độc lập, chế độ chia khung nhìn, tìm kiếm, xem xét nội dung dán và vòng đời CLI/backend dùng chung thông qua Xec. Thành phần này được tải lười và vẫn giữ trạng thái mount xuyên suốt quá trình điều hướng sau lần sử dụng đầu tiên.

[Quyền truy cập](./access.md) hiển thị chính sách của daemon đang chạy cho mọi vai trò người dùng. Quản trị viên có thể tạo tài khoản, thay đổi vai trò và thu hồi phiên. Các thay đổi tài khoản và các dòng nhật ký kiểm toán tương ứng được commit cùng nhau; các truy vấn danh bạ tài khoản không bao giờ trả về mã băm mật khẩu hay secret xác thực hai yếu tố.

## Điều hướng gọn nhẹ và cuộn trang {#compact-navigation-and-scrolling}

Các trang của Console sử dụng một chuỗi breadcrumb duy nhất để hiển thị vị trí và điều hướng. Một tiêu đề cấp một ẩn và tiêu đề tab trình duyệt giữ lại tên trang nhằm đảm bảo khả năng truy cập (accessibility). Các mục breadcrumb cha sử dụng cơ chế định tuyến phía client (client-side routing), vì vậy việc điều hướng giữa các phần vẫn giữ nguyên các workspace đang mở và các phiên SSH của chúng. Các thao tác trang vẫn nằm cạnh chuỗi breadcrumb; các tiêu đề nội dung vẫn định danh cho từng thẻ và tiểu mục.

Mục đang hoạt động trên thanh bên (sidebar) xác định phần sở hữu tài nguyên đang mở. Các breadcrumb cha liên kết đến danh mục tài nguyên mà người vận hành có quyền đọc. Nút Back của trình duyệt khôi phục trang trước đó cùng với workspace và bộ lọc ban đầu.

Khung ứng dụng chiếm toàn bộ khung nhìn (viewport) khả dụng. Phần đầu trang (header), điều hướng và thanh trạng thái nằm cố định trong cửa sổ, trong khi các trang thông thường cuộn trong vùng nội dung chính. Các khung SSH và canvas cấu trúc liên kết (topology) tự quản lý phần cuộn bên trong của riêng mình. Thanh trạng thái tự động ẩn dần các chi tiết phụ trên màn hình hẹp nhưng vẫn giữ lại trạng thái kết nối và tình trạng ứng dụng. Các token giao diện của Prism cung cấp màu nền, chữ, con trỏ và vùng chọn cho terminal.


### Phản hồi cho các thao tác {#feedback-for-operations}

Các tác vụ do người dùng kích hoạt sẽ phản hồi ngay lập tức tại vị trí thực hiện thao tác. Thành phần dùng chung `OperationStatus` của Console hiển thị tên thao tác, ngữ cảnh liên quan và thời gian chờ đã trôi qua; các nút tải của MUI ngăn chặn việc gửi yêu cầu lặp lại. Sau mười giây, trạng thái sẽ nêu rõ rằng hệ thống vẫn đang chờ xác nhận. Đây là các chỉ báo chờ, không phải ước lượng tiến độ. Trình đọc màn hình nhận trạng thái thao tác mà không phải đọc cập nhật mỗi giây; tùy chọn giảm chuyển động (reduced-motion) cũng được tôn trọng.

Các thao tác kết nối/đóng SSH, mở và lưu tệp, điều khiển truyền tải, thay đổi tài khoản và vai trò, nhập stack, đọc/lập kế hoạch/thay đổi topology, lưu định nghĩa tự động hóa, dọn dẹp bản phát hành (release) và làm mới node thủ công đều sử dụng cơ chế phản hồi này. Lỗi vẫn hiển thị tại hộp thoại hoặc workspace nơi thao tác được yêu cầu. Các thao tác ghi dữ liệu (mutation) không được tự động thử lại. Tình trạng quá thời gian yêu cầu (timeout) không được mô tả như bằng chứng cho thấy thao tác từ xa đã thất bại hoặc bị hủy.

Trong quá trình làm mới nền, giao diện được cấp quyền hiện tại có thể giữ lại kết quả đọc thành công gần nhất. Một thao tác làm mới chủ động sẽ hiển thị trạng thái chờ riêng. Các tác vụ truyền tải giữ lại tiến độ theo byte/tệp từ daemon; một phiên tải lên đang chờ xuất bản (publication) không có nghĩa là đã hoàn tất chỉ vì toàn bộ các byte đã được truyền xong.

Quy ước thiết kế cho mọi thao tác mới đều giống nhau: ghi nhận ngay lập tức, trạng thái chờ trung thực, kết quả được xác nhận hoặc lỗi có thể xử lý được, và chi tiết khi cần. Hãy giữ phản hồi chính ngay bên cạnh điều khiển khởi tạo; tránh lặp lại banner và hộp thoại. Trạng thái hoàn tất chưa xác định là một trạng thái riêng biệt, không bao giờ là thành công hay một con số phần trăm giả tạo. Tiêu điểm bàn phím và thông báo trạng thái hỗ trợ truy cập là một phần của thao tác, không phải một chế độ tương tác bổ sung.

CLI và các agent phải nhận được cùng nhóm kết quả và mã chẩn đoán (diagnostic ID) như Console. Trong HTTP RPC, các mã lỗi số ổn định phân biệt rõ việc từ chối truy cập (403), mất danh tính xác thực (401), xung đột (409) và thẩm quyền không khả dụng (503). Cả biểu tượng xoay chờ lẫn chuỗi lỗi tiếng Anh đều không phải là giao ước dành cho tự động hóa.

### Đọc sự kiện log khi mở rộng {#reading-an-expanded-log-event}

Một sự kiện được mở rộng sẽ nối tiếp hàng đã chọn trên cùng một bề mặt, với dải màu nhấn hẹp theo mức độ (level) và phần ngữ cảnh căn thẳng hàng được ngăn cách bởi các đường kẻ mảnh. Thông điệp nhiều dòng giữ nguyên ngắt dòng và các token dài tự động xuống dòng bên trong khung nhìn. Trên cửa sổ hẹp, thông điệp di chuyển xuống bên dưới thời gian, ứng dụng và mức độ, còn các trường siêu dữ liệu (metadata) sẽ xếp chồng lên nhau.

Nhấn **Enter** hoặc **Space** trên hàng để mở rộng. Nhấn **Escape** để thu gọn sự kiện và đưa tiêu điểm bàn phím trở lại nút đóng/mở. Các trường ứng dụng, thời gian sự kiện và thời gian thu thập, luồng nguồn, trace và các nhãn vẫn đọc được mà không cần mở thẻ JSON. **Raw event** hiển thị đầy đủ bản ghi gốc, bao gồm thứ tự thu thập và siêu dữ liệu tiếp nhận. **Copy JSON** sao chép bản ghi đó và thông báo lỗi clipboard kèm phương án dự phòng là vùng văn bản có thể chọn.

### Bảng, bộ lọc và lớp phủ {#tables-filters-and-overlays}

Các thành phần dùng chung `Table` và `AdminDataTable` của Prism gói gọn phần cuộn ngang bên trong `TableViewport`. Đặt tiêu điểm vào vùng bảng có tên để cuộn bằng bàn phím; các hàng có `onRowClick` cũng chấp nhận phím Enter và Space mà không chặn các liên kết hoặc nút lồng bên trong. Phần phân trang nằm bên ngoài vùng cuộn các hàng và tự sắp xếp lại khi vùng chứa bị hẹp. `maxHeight` giới hạn chiều cao của các hàng, không giới hạn phần phân trang. Console cung cấp chiều rộng tối thiểu dễ đọc cho các bảng vận hành lớn thay vì ép các cột vừa khít vào cửa sổ.

Audit là lịch sử các thao tác trên control plane xuyên suốt các dự án, chỉ dành cho quản trị viên; bộ chọn workspace không thu hẹp phạm vi của mục này. Các bộ lọc theo tài nguyên, thao tác và tác nhân (actor) được hiển thị rõ ràng. Mỗi hàng hiển thị gọn mốc thời gian, thao tác, kết quả và tác nhân. Mở rộng hàng bằng cách nhấp chuột, nhấn Enter hoặc Space để xem thời gian chính xác, tài nguyên, nguồn gốc và chi tiết có cấu trúc thông qua cùng trình kết xuất trường như log ứng dụng. Nhấn Escape để thu gọn phần chi tiết. Các định danh dài tự động xuống dòng bên trong hàng.

Các huy hiệu tác nhân giữ nguyên sự phân biệt giữa **Local client** (`omnitron-local`, CLI hoặc MCP được cấp phép qua Unix socket riêng tư), **System** (thao tác của chính daemon), **Service** (một principal khác trên control plane) và **User** (một tài khoản Console). Danh tính đầy đủ đã lưu vẫn có sẵn trong phần chi tiết; huy hiệu không tự tạo tên người dùng hay gộp các principal riêng biệt.

**Load older** đóng băng trang đang hiển thị và truy vấn tiếp theo ID của mục cuối cùng. Máy chủ sắp xếp các mốc thời gian trùng nhau theo ID và so sánh mốc thời gian ngay bên trong PostgreSQL, nhờ đó độ chính xác thời gian thấp hơn của JavaScript không thể làm bỏ sót bản ghi. **Resume** hoặc **Refresh** đưa bạn trở lại trang mới nhất. Con trỏ đã bị xóa sẽ yêu cầu làm mới; phần lịch sử không khả dụng không được hiển thị như một nhật ký trống bình thường. Chi tiết có cấu trúc được giới hạn kích thước và thông tin xác thực được ẩn bớt (redact) cả khi ghi lẫn khi đọc, bao gồm cả các mảng lồng nhau từ những bản ghi cũ hơn. Các trình giữ chỗ `[object]` từ dữ liệu lịch sử không thể khôi phục thông tin vốn chưa từng được lưu.

Mục Access sử dụng menu thao tác tài khoản gọn nhẹ, bảng tham chiếu vai trò có thể thu gọn và ô tìm kiếm quyền có nút xóa nhanh cùng trạng thái không khớp rõ ràng. Quyền hạn vẫn tiếp tục được lấy từ daemon; việc sắp xếp lại giao diện không làm thay đổi chính sách.

Biểu mẫu và menu kế thừa các tùy chỉnh ghi đè MUI của Prism. Hộp thoại lấp đầy các khung nhìn nhỏ bằng `100dvh`; nội dung bên trong cuộn được trong khi các nút thao tác vẫn luôn dễ tiếp cận. Nhãn menu dài tự động xuống dòng, các cặp trường biểu mẫu xếp chồng trên cửa sổ nhỏ, và các thao tác tài khoản phụ trả tiêu điểm bàn phím về phần tử kích hoạt khi đóng. Hãy mở hộp thoại xác nhận để xem lại một thao tác; chỉ riêng việc mở menu hoặc biểu mẫu sẽ không thực thi thao tác đó.

Bộ chọn workspace sử dụng cùng menu MUI và khoảng cách Prism như thao tác trên hàng, điều khiển Select và menu ngữ cảnh. Các nhóm menu có khoảng cách đường phân cách đối xứng, và menu cuộn trong phạm vi khung nhìn như một vùng điều hướng bàn phím duy nhất. Các phím mũi tên di chuyển giữa các mục; phím Home/End nhảy đến đầu hoặc cuối danh sách. **Add project** mở biểu mẫu đăng ký hiện có và chỉ xuất hiện khi có quyền `OmnitronProject.addProject`; việc mở biểu mẫu không đăng ký bất kỳ thứ gì.

Chạy toàn bộ các bài kiểm thử Console bằng lệnh `pnpm --dir apps/omnitron/webapp test`. Lệnh này bao gồm cả các bài kiểm thử trong `test/webapp` và các bài kiểm thử đặt cùng vị trí trong `webapp/src` sử dụng cùng các bí danh (alias) như bộ kiểm thử của gói, bao gồm các điểm kết nối node topology thực tế.

Console truyền `omnitronTheme` dùng chung từ Prism vào `PrismProvider`. Giao diện này cung cấp các bề mặt sáng và tối, hình khối thành phần và các trạng thái tương tác.

## Workspace tự động hóa {#automation-workspace}

Quản trị viên sử dụng **Pipelines** để chỉnh sửa các phụ thuộc tác vụ, chọn đích thực thi và rà soát chính xác định nghĩa trước khi bắt đầu chạy. Mở một lần chạy đã được ghi lại để kiểm tra các bước và đầu ra của nó. [Thực thi và khôi phục pipeline](./automation.md)

**Flows** kết nối các nguồn, nhánh quyết định và đầu ra. Quản trị viên có thể kiểm thử một sự kiện mẫu và kiểm tra tác động dự kiến trước khi kích hoạt đồ thị trong workspace đã chọn. [Xây dựng luồng sự kiện](./flows.md)

**Agent Studio** kết nối người vận hành với một nhóm thông qua các trình kết nối gói đăng ký cục bộ. Trong workspace hệ thống, một phiên hỏi đáp có thể đề xuất mẫu khởi tạo dự án. Trong workspace dự án, cuộc hội thoại thuộc về dự án đó và có thể được giới hạn trong một stack. Người vận hành xem xét đề xuất. Việc tạo tệp và triển khai sử dụng quyền hạn và quy trình rà soát của các dịch vụ tương ứng. [Dùng thử Agent Studio](./studio.md#try-agent-studio)

## Cấu hình theo dõi (watch) {#watch-configuration}

Việc bật lại chế độ theo dõi (watch) sử dụng cấu hình khởi động hoặc tải lại được chấp nhận gần nhất của daemon, bao gồm cả cấu hình được chọn từ một dự án đã đăng ký. Hệ thống không tự dò tìm lại một cấu hình không liên quan từ thư mục làm việc của bên gọi. Các trình theo dõi bản dựng (build watcher) cho ứng dụng đã đăng ký xuất hiện trong cùng trạng thái theo dõi với các trình theo dõi tệp truyền thống.

Các thao tác đọc định nghĩa, dựng bản đầu tiên và dựng lại khi theo dõi đều phân giải nhãn nguồn trình biên dịch và thông tin chẩn đoán tương đối theo điểm vào mã nguồn (source entry). Chúng không phụ thuộc vào thư mục làm việc của tiến trình controller. Mã nguồn của gói trong workspace được biên dịch theo cùng chính sách phân giải này; các gói đã cài đặt vẫn giữ nguyên danh tính phụ thuộc lúc chạy (runtime dependency).


## Workspace tệp {#file-workspace}

[Tệp (Files)](./files.md) cung cấp hai vị trí node độc lập dạng tab, trình chỉnh sửa văn bản có kiểm tra phiên bản và sao chép bền vững giữa các node. Các tab của Prism và khung nhìn bảng dùng chung khung vỏ Console; CodeMirror chỉ được tải khi một tài liệu được mở. Cửa sổ hẹp vẫn giữ cả hai khung thông qua nút chuyển A/B. Thư mục xuất mặc định là `/`, bị giới hạn bởi quyền quản trị viên và tài khoản hệ điều hành của daemon; cấu hình node có thể giới hạn thư mục gốc, đặt ở chế độ chỉ đọc hoặc vô hiệu hóa truy cập. Khi chọn một thư mục, hệ thống hiển thị rõ các chế độ tệp lưu trữ (archive-file) và đóng gói-khôi phục (pack-and-restore), với các định dạng được dò tìm trên các node đã chọn. Tiến trình truyền tải phân biệt rõ ảnh chụp nhanh (snapshot), mã hóa, số byte qua mạng, khôi phục và xuất bản chưa hoàn tất; các lỗi dọn dẹp vẫn giữ một thao tác thử lại riêng.


## Giao ước API dùng chung {#shared-api-contracts}

Console và CLI dùng chung các giao ước truyền thông (wire contract) được xuất bởi `@omnitron-dev/omnitron/dto/services`. Phạm vi sao lưu, truy vấn audit, tình trạng node, tiến độ triển khai (rollout) và tiến độ dựng bản phát hành đều được khai báo trong tầng DTO chung; các phần triển khai của daemon cũng sử dụng chính những định nghĩa này. Các kiểu dịch vụ được xuất hiện có vẫn khả dụng để tương thích. Việc kiểm tra kiểu (typechecking) của Console không tải các phần triển khai của daemon, cơ sở dữ liệu hay dịch vụ, và một bài kiểm thử hồi quy đồ thị trình biên dịch thực thi ranh giới đó.

## Xuất bản các bản cập nhật Console {#publishing-console-updates}

Từ một bản checkout mã nguồn, `pnpm --filter @omnitron/console build` thực hiện kiểm tra kiểu (typecheck) và build vào một thư mục tạm thời trước khi xuất bản. `omnitron webapp build` sử dụng cùng quy trình đó. Nó không bao giờ để Vite làm rỗng thư mục mà nginx đang phục vụ.

Các tài nguyên (asset) có mã băm (hash) được đưa vào trước khi HTML mới được thay thế một cách nguyên tử (atomic), trong khi thư mục được gắn kết (mount) vẫn giữ nguyên tại chỗ. Các URL hiện có không thể thay đổi byte của chúng. Trình xuất bản giữ lại ít nhất ba thế hệ (generation) và thời gian ân hạn bảy ngày; quá trình dọn dẹp chỉ xóa các tệp được ghi trong sổ cái xuất bản (publication ledger) có nội dung byte không đổi. Nó không bao giờ cắt bỏ các tệp không liên quan. Sổ cái và một khóa ghi độc quyền (exclusive writer lock) nằm cạnh `dist`, bên ngoài web root. Một trình xuất bản bị buộc dừng (killed) sẽ để lại khóa kèm PID để kiểm tra; hãy xác minh tiến trình đã dừng trước khi xóa khóa đó.

Trình đóng băng runtime (runtime freezer) từ chối một gói có chứa thư mục `webapp` nhưng không có `webapp/dist/index.html`. Hãy bao gồm bản Console đã build sẵn hoàn chỉnh trước khi đóng băng; một gói không giao diện (headless) có chủ đích sẽ bỏ qua hoàn toàn `webapp`. Không bao giờ chỉnh sửa một runtime đã niêm phong để bổ sung các tài nguyên bị thiếu: hãy chuẩn bị một artifact hoàn chỉnh, xác minh nó, sau đó kích hoạt thông qua quy trình [bàn giao backend](./backend-handoff.md) và đối chiếu lại container Console bằng `omnitron webapp start`.

Chỉ các phản hồi tài nguyên thành công mới được lưu cache: các URL có mã băm theo nội dung là bất biến (immutable); các tài nguyên không có mã băm yêu cầu xác thực lại sau một giờ. Các phản hồi lỗi, bao gồm cả các chunk bị thiếu (404), sử dụng `Cache-Control: no-store`. Điều này ngăn một tệp bị thiếu tạm thời khiến trình duyệt bị kẹt ở một route lỗi sau khi khôi phục. Các trình duyệt đã lưu cache những lỗi như vậy từ các phiên bản cũ hơn có thể cần tải lại cứng (hard reload).

Một tab đang mở sẽ giữ nguyên bản build đã tải của nó. Console so sánh ID bản build của mình với phiên bản trong `/console-version.json` bằng cách sử dụng [bộ theo dõi cập nhật Prism](../frontend/prism/components.md#update-notices). Hai thông báo cung cấp nút **Tải lại** (**Reload**) vì các lý do khác nhau.

- **Đã có bản cập nhật Console (Console update available).** Máy chủ đã báo cáo một ID bản build khác.
- **Không thể tải trang này (This page could not load).** Một tài nguyên không tải được. Hãy kiểm tra kết nối trước khi cho rằng có bản build mới.

Một route bị lỗi vẫn giữ các trình chỉnh sửa và terminal đang mở ở trạng thái được gắn kết (mounted). Hãy lưu bản nháp và kiểm tra mọi thao tác đang chờ xử lý trước khi chọn **Tải lại** (**Reload**). Cơ chế bảo vệ thay đổi chưa lưu của trình chỉnh sửa tệp cũng áp dụng cho thao tác tải lại chủ động. Console không tự động làm mới trang hoặc lặp lại lệnh.

Từ thư mục gốc mã nguồn Omni, sử dụng `pnpm exec xec build-console --out-dir` với một đích mới để kiểm tra, đóng gói (bundle) và đóng dấu một bản ứng viên. Để xuất bản từ một bản checkout đã được rà soát, hãy chạy lệnh sau. Lệnh này sẽ build lại và cập nhật `webapp/dist` của bản checkout đó.

```bash
pnpm exec xec build-console
```

Hãy giữ lại bản checkout đã rà soát trước đó, tệp khóa và các tài nguyên để phục vụ việc khôi phục. Một bản cập nhật chỉ dành cho Console không khởi động lại daemon, các ứng dụng hay các worker thử nghiệm. Việc cập nhật mã nguồn backend vẫn là một [thao tác bảo trì daemon](./daemon.md#updating-a-source-runtime) riêng biệt.

Console cấu hình công cụ biểu đồ được Prism sử dụng với các trình kết xuất (renderer) biểu đồ đường/vùng và biểu đồ cột, chú giải (legend), tương tác bàn phím, thanh công cụ, tính năng xuất dữ liệu và chú thích (annotation). Các thành phần tiêu dùng Prism khác vẫn giữ công cụ mặc định của chúng. Hãy thêm các lệnh import biểu đồ bổ sung vào `src/charts.ts` của Console khi đưa vào một loại biểu đồ khác. Các chunk MUI/Emotion bảo toàn thứ tự khởi tạo mã nguồn; hãy kiểm thử ứng dụng đã build trên trình duyệt sau khi thay đổi các quy tắc chia chunk, chứ không chỉ dựa vào mã thoát thành công của trình đóng gói (bundler).

Bộ kiểm thử hồi quy của trình xuất bản bao gồm các kịch bản thay thế HTML bị gián đoạn, tài nguyên của các tab đang mở hiện có, xung đột URL bất biến và giới hạn lưu giữ. Hãy chạy bộ kiểm thử này bằng `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Độ phủ lịch sử trong chẩn đoán nút {#historical-coverage-in-node-diagnostics}

Thông số nhân bản (replication) tách biệt hàng đợi hiện tại đang khỏe mạnh khỏi độ phủ dữ liệu trước khi có biên nhận bền vững (durable receipts). Mở rộng mục **Lịch sử trước biên nhận · độ phủ và khoảng trống** (**History before receipts · coverage and gaps**) để xem từng phạm vi nguồn đã được kiểm toán, số hàng đã kiểm tra/kỳ vọng, các bản ghi hiện có và đã khôi phục, thời gian xác minh, độ chính xác được lưu giữ và phần lịch sử trước đó không khả dụng. Phần này sử dụng cùng bằng chứng với `omnitron node check`; xem [quy trình khôi phục](./cluster.md#history-before-delivery-receipts).

Khi một quá trình khôi phục đã được rà soát lấp đầy một khoảng trống đã biết, phần hiển thị chi tiết sẽ cho thấy giải thích, thời gian xác minh và nguồn bằng chứng riêng biệt. Kết quả kiểm toán ban đầu vẫn được giữ lại; không có cảnh báo chưa được giải quyết nào bị xóa bỏ chỉ nhờ chỉ số hàng đợi hiện tại thành công.


### Theo dõi nhật ký trực tiếp và lịch sử đầy đủ {#live-log-tail-and-complete-history}

Thẻ ứng dụng bắt đầu với tối đa 200 mục nhật ký (log). Với một con trỏ (cursor), luồng theo dõi trực tiếp (live tail) thực hiện truy vấn định kỳ (poll) mỗi hai giây với một cửa sổ giới hạn tối đa 50 sự kiện khớp cho mỗi lần truy vấn và lưu giữ tối đa 2.000 hàng trong trình duyệt. Một cửa sổ bị lấp đầy được đánh dấu rõ ràng: một đợt tăng đột biến (burst) có thể vượt quá những gì luồng theo dõi hiển thị. Hãy sử dụng khoảng thời gian lịch sử và phân trang để xem toàn bộ bản ghi cơ sở dữ liệu được lưu giữ, bao gồm cả các sự kiện đến muộn có dấu thời gian nguồn sớm hơn. Các chỉ báo thu thập/nhật ký ghi (capture/journal) và xác nhận cơ sở dữ liệu mô tả khả năng lưu trữ bền vững độc lập với phần hiển thị bị giới hạn này. Một chỉ báo tiếp nhận dữ liệu khỏe mạnh không đồng nghĩa với việc mọi hàng đã lưu trữ đều đang hiển thị trên màn hình.


### Các bản phát hành và triển khai hiện tại {#releases-and-current-deployments}

Chế độ xem **Trạng thái triển khai** (**Deployment state**) trên trang Releases (Các bản phát hành) và chi tiết stack kết hợp danh mục dự án hiện có với lịch sử triển khai. Nó hiển thị số lượng ứng dụng thực tế đang chạy/được cấu hình của mỗi stack và khả năng kết nối tới các nút (node reachability). Lần triển khai được ghi nhận gần nhất được ghi ngày và liên kết riêng biệt. Số lượng artifact được lưu trữ của bộ điều khiển sử dụng bộ lọc dự án đang chọn. Việc build một artifact không khởi động stack.

**Lịch sử: thử nghiệm** (**History: test**) là một nhãn lịch sử trung tính. **Git: không có nhánh từ xa** (**Git: no remote branch**) mô tả một ghi nhận về quản lý mã nguồn tại thời điểm build, không phải một bản triển khai cục bộ. Các tiến trình không chứng thực bản phát hành hiện tại của chúng sẽ hiển thị **Chưa báo cáo bản phát hành hiện tại** (**Current release not reported**). Các lượt đọc thất bại và các nút không thể kết nối vẫn ở trạng thái không xác định. Việc làm mới danh mục tái sử dụng kho lưu trữ không gian làm việc dùng chung; việc chuyển đổi dự án sẽ loại bỏ các phản hồi đến muộn từ không gian làm việc cũ.

Các biên nhận khởi chạy đã xác minh xuất hiện tách biệt với lịch sử triển khai, kèm theo độ phủ trên từng nút và các lý do cụ thể cho bằng chứng bị thiếu hoặc xung đột. **Kiểm tra các tệp đã cài đặt** (**Inspect installed files**) bắt đầu một phép so sánh chỉ đọc tường minh với các tệp lưu trữ (archive) được giữ lại. Thao tác này hiển thị tiến trình và giữ kết quả có gắn dấu thời gian tách biệt với danh tính khởi chạy: các tệp đã cài đặt bị chỉnh sửa, các bản phát hành nền tảng mơ hồ và các backend nút không được hỗ trợ sẽ không trở thành một bản phát hành đang chạy đã xác minh. Các điểm vào (entry point) khớp nhau được gắn nhãn là kiểm tra từng phần, không phải tính toàn vẹn cài đặt đầy đủ.

`omnitron release status <project>` sử dụng cùng mô hình đọc đó; thêm `--inspect-installed` để thực hiện cùng phép so sánh trên đĩa theo yêu cầu. Xem [Các bản phát hành và xác minh](./releases.md#understand-what-is-built-and-what-is-running) để biết ranh giới bằng chứng, định dạng JSON và các mã thoát.

## Xem thêm {#see-also}

- [CLI](./cli.md) — cùng bề mặt vận hành từ terminal
- [Tham chiếu dịch vụ](./services-reference.md) — mọi RPC mà ứng dụng web sử dụng
- [Kiến trúc](./architecture.md) — vị trí của ứng dụng web
- [Prism](../frontend/prism/index.md) — cung cấp client RPC `@omnitron-dev/prism/netron` mà ứng dụng web sử dụng, cùng một số thành phần UI chọn lọc (phần lớn UI sử dụng MUI)
- [netron-browser](../frontend/netron/browser.md) — tầng truyền tải RPC trên trình duyệt bên dưới mà client netron của Prism xây dựng trên đó
