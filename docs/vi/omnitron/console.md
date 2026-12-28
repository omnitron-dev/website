---
sidebar_position: 11
id: "vi/omnitron/console"
slug: "/vi/docs/omnitron/console"
title: "Bảng điều khiển web"
description: "Tìm đúng ứng dụng, đọc cùng lúc trạng thái sẵn sàng và các chỉ số, đồng thời đối chiếu chế độ xem trên Console với lệnh kiểm tra CLI chỉ đọc."
locale: "vi"
canonicalId: "omnitron/console"
canonicalSha256: "1f83bd3986707b61"
---

# Bảng điều khiển web {#web-console}

Console giúp bạn trả lời hai câu hỏi khác nhau. **Tiến trình có đang hoạt động không?**
Hãy kiểm tra instance và generation của nó. **Ứng dụng có thể phục vụ lưu lượng truy cập không?** Hãy xem xét các
bước kiểm tra tính sẵn sàng (readiness check) của ứng dụng và kết quả quan sát gần nhất.

Trên hệ thống cài đặt do bạn vận hành, trước tiên hãy chạy `omnitron webapp status`. Khi
Console đang chạy, hãy mở URL trong báo cáo đó và đăng nhập. Lệnh tắt
`omnitron webapp open` cũng có thể khởi chạy một Console tạm thời nếu nó đang dừng.
Hãy dùng lệnh status để kiểm tra ở chế độ chỉ đọc.

Hướng dẫn này bám theo [Console 0.4.42](https://github.com/omnitron-dev/omni/tree/v0.4.42/apps/omnitron/webapp).
Nó sử dụng cùng các dịch vụ Netron RPC như CLI. Không gian làm việc (workspace) được chọn
và quyền hạn của bạn sẽ quyết định những dữ liệu và thao tác nào khả dụng.

## Đọc cảnh báo {#read-a-warning}

Các ảnh chụp màn hình sử dụng dữ liệu mẫu từ bản dựng xem trước của Console.
Hãy đối chiếu stack, trạng thái sẵn sàng và các chỉ số. Chọn một ảnh để mở ở kích thước đầy đủ.

<ConsoleGuide hydrate="visible" locale="vi" />

1. Trong **Sample → staging → Overview**, hãy đối chiếu **Process** và **Health**
   cho `search`. Cả bảy ứng dụng đều đang trực tuyến. Một ứng dụng báo cáo cảnh báo.
2. Mở **search → Overview**. Bốn trên năm bước kiểm tra đạt. Hàng đợi lập chỉ mục
   báo có 42 tài liệu đang chờ, với tài liệu lâu nhất được đưa vào hàng đợi cách đây 35 giây.
3. Mở **Metrics**. Ba yêu cầu đã trả về mã 5xx kể từ khi tiến trình
   khởi động. Ô độ trễ bao phủ 60 giây và các biểu đồ hiển thị năm
   phút. Chỉ riêng tổng số đó không thể cho bạn biết thời điểm xảy ra lỗi.
4. Dùng **View logs** trên trang tổng quan ứng dụng để kiểm tra khoảng thời gian
   xung quanh cảnh báo. Kiểm tra xem hàng đợi có đang
   được xử lý cạn dần hay không trước khi cân nhắc khởi động lại. Chỉ riêng số lượng không thể cho bạn biết
   liệu việc lập chỉ mục có bị đình trệ hay không.

Để có góc nhìn thứ hai về cùng stack đó, hãy sử dụng
[trình tạo lệnh chỉ đọc](./cli.md#inspect-one-stack) với dự án
`sample` và stack `staging`. Nếu một trong hai tên khác với mục tiêu hiện tại của bạn,
hãy chuyển không gian làm việc trước.

### Tôi đang đọc lần khởi chạy nào? {#which-launch}

Trong thẻ ứng dụng cục bộ, hãy đọc **Runtime → Generation** cùng với
handle của bộ điều khiển và ID tiến trình. Một ứng dụng có thể giữ nguyên tên qua các lần
khởi động lại. Hãy kiểm tra ba bảng điều khiển này trước khi đưa ra kết luận.

| Bảng điều khiển | Nội dung số liệu bao phủ | Việc cần làm tiếp theo |
| --- | --- | --- |
| **Overview** | Trạng thái tiến trình và tính sẵn sàng là tách biệt. Báo cáo từ một generation khác không thể xác minh lần khởi chạy này. | Hãy đọc cảnh báo và lỗi trước. Nếu báo cáo đã hết hạn hoặc làm mới thất bại, hãy kiểm tra dấu thời gian trước khi tin cậy vào các kết quả trước đó. |
| **Logs** | Luồng theo dõi (tail) bám theo handle ứng dụng cục bộ. Nó có thể kéo dài qua nhiều lần khởi chạy. | Đối chiếu thời gian với lần khởi chạy. Dùng **Pause** để đọc một khoảng ổn định và **Refresh logs** để nạp một lần. |
| **Metrics** | Số liệu tổng hợp dành cho handle cục bộ. Lịch sử CPU và bộ nhớ yêu cầu một quyền riêng biệt. | Chọn **History**, sau đó **Data** để xem các giá trị mới nhất, trung bình và đỉnh. Dấu gạch ngang nghĩa là hiện chưa có mẫu. Số không nghĩa là giá trị đo được bằng không. |

**View logs** chuyển tiêu điểm sang tab Logs. Bạn có thể đánh dấu trang URL ứng dụng
với `?tab=logs` hoặc `?tab=metrics`. Chuỗi tìm kiếm không được đưa vào URL.
Việc chuyển đổi bảng điều khiển sẽ dừng các lượt đọc nền của bảng điều khiển trước đó.

## Phạm vi không gian làm việc và stack {#workspace-and-stack-scope}

**Omnitron** hiển thị bộ điều khiển và các tiến trình cục bộ của nó. **Projects** mở danh mục đăng ký (registry). Chọn một dự án để làm việc với các stack, ứng dụng và bản triển khai của dự án đó. Các trang như **Logs** và **Topology** đều có sẵn trong cả hai không gian làm việc và hiển thị danh mục tài nguyên tương ứng.

Ví dụ, giả sử cả hai dự án `reports` và `billing` đều chạy một ứng dụng tên là `api` trong stack `dev`. Từ trang **Overview** của hệ thống, mở hàng `reports/dev/api`. Địa chỉ đích là `/projects/reports/apps/dev/api`. Phần đầu trang (header) xác định dự án và mục **Applications** được kích hoạt trong thanh bên. Nếu có quyền truy cập danh mục tài nguyên, breadcrumb cấp trên sẽ mở danh sách ứng dụng. Liên kết được chia sẻ, tab mới và thao tác tải lại trang đều trỏ đến cùng một ứng dụng. Nút Quay lại của trình duyệt sẽ đưa bạn về không gian làm việc bạn đã xuất phát.

Chọn **All stacks** để xem toàn bộ danh mục tài nguyên của dự án. Chọn một stack để thu hẹp danh sách, ví dụ `/projects/reports/apps?stack=dev`. Chi tiết stack có địa chỉ riêng, chẳng hạn `/projects/reports/stacks/dev`. Một bản phát hành (release) thuộc về dự án xây dựng nó và có thể có các quan sát từ nhiều stack. Việc chọn một stack sẽ thu hẹp các quan sát đó và đặt mục tiêu triển khai ban đầu.

Huy hiệu không gian làm việc đếm số lượng stack của dự án. Phần chân trang tóm tắt phạm vi hiện tại. Trên màn hình hẹp, phần đầu trang chỉ hiển thị riêng tên stack. Hãy mở bộ chọn để đọc đầy đủ tên dài.

## Bố trí thao tác nhất quán {#consistent-action-placement}

Các điều khiển theo hàng ngang trên thẻ và dòng đặt thao tác xóa ở cạnh đầu, với khoảng cách
rộng hơn trước các lệnh thông thường. Phần chân thẻ giữ các lệnh thông thường đó
cùng nhau ở cạnh cuối, và các nhóm sẽ tự động xuống dòng trên màn hình hẹp. Các điều khiển chỉ có biểu tượng
đều định danh thao tác và tài nguyên tương ứng cho công nghệ hỗ trợ (assistive technology).

Menu tràn (overflow menu) sử dụng thành phần dùng chung `RowActions`: các lệnh thông thường đứng trước,
các lệnh phá hủy đứng sau cùng phía sau đường phân tách. Điều hướng bằng bàn phím tuân theo thứ tự đó
và phím Escape đưa tiêu điểm về nút kích hoạt. Hộp thoại xác nhận đặt nút Cancel
trước nút xác nhận hành động phá hủy tường minh. Việc sắp xếp lại điều khiển không bao giờ loại bỏ
các bước kiểm tra vai trò, giới hạn quyền sở hữu, trạng thái vô hiệu hóa hay bước xác nhận.

## Một mô hình bàn phím thống nhất {#one-keyboard-model}

Console sử dụng ba cấp độ tiêu điểm: **Console → vùng không gian làm việc → điều khiển**.
Vòng tiêu điểm hiển thị rõ đánh dấu điều khiển đang hoạt động; việc chọn tệp độc lập với
con trỏ. Bảng lệnh (command palette) sử dụng cùng cấu trúc điều hướng được cấp quyền như thanh bên.
Các lệnh bàn phím gọi các thao tác hiện có và vẫn giữ nguyên kiểm tra quyền,
hộp thoại xác nhận và trạng thái vô hiệu hóa.

| Phạm vi | Phím | Thao tác |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Tìm trang hoặc lệnh khả dụng |
| Console | Ctrl/Cmd+/ | Mở hướng dẫn phím tắt |
| Vùng | F6 / Shift+F6 | Di chuyển tiến / lùi giữa thanh điều hướng, công cụ, bảng và không gian làm việc |
| Chế độ xem hiện tại | `/`, R | Đưa tiêu điểm vào ô tìm kiếm khả dụng; làm mới chế độ xem hiện tại |
| Điều khiển | Tab / Shift+Tab | Di chuyển giữa các điều khiển; phím mũi tên thao tác trên tab và menu |
| Bảng | Up/Down, Home/End, Page Up/Down | Duyệt các hàng; Enter để mở, Space để chọn, Escape quay lại khung nhìn |
| Danh sách tệp | Tab / Shift+Tab | Vào bảng ở danh sách tệp của nó; chuyển đổi A/B, kể cả trên màn hình hẹp |
| Tệp | Escape | Chuyển đổi giữa danh sách tệp và các điều khiển của nó |
| Danh sách tệp | Shift+Up/Down, Space, Ctrl/Cmd+A | Mở rộng vùng chọn, bật/tắt chọn một tệp, chọn các mục đã tải |
| Tệp | Enter, Left/Right, Alt+Left/Right | Mở, thư mục cha/được chọn, lịch sử thư mục |
| Tệp | Ctrl/Cmd+L | Chỉnh sửa đường dẫn hiện tại |
| Tệp | F2, F4, F5, Delete | Đổi tên, mở/chỉnh sửa, sao chép sang bảng kia, chuyển vào thùng rác |
| Nhật ký | Home | Nhảy đến các bản ghi nhật ký mới nhất đang hiển thị |
| Cấu trúc liên kết | 0, 1 | Thu gọn đồ thị vừa khung, khôi phục tỷ lệ dễ đọc |

Khi đi vào một bảng tệp bằng phím Tab từ thanh bên, phím F6 hoặc tiêu điểm lập trình, con trỏ tiêu điểm sẽ dừng ở
danh sách tệp của bảng đó, giống như khi chọn một hàng bằng con trỏ chuột. Sau đó nhấn Tab để chuyển giữa bảng A/B.
Nhấn Escape để chuyển vào phần công cụ của bảng, nơi có thể điều hướng bằng Tab thông thường; nhấn Escape lần nữa
để quay lại danh sách. Việc nhấp vào ô nhập liệu hoặc bộ chọn được giữ nguyên hành vi gốc một cách có chủ đích.
Phím F6 di chuyển giữa các vùng không gian làm việc, loại trừ các breadcrumb lồng nhau.
Phím này cũng giúp thoát khỏi vùng nhập SSH; trong hộp thoại trình soạn thảo, nó xoay vòng qua các tab, công cụ
và tài liệu của hộp thoại đó, tuyệt đối không chạm tới các điều khiển nền. Các phím tắt khác và việc nhập văn bản của chúng vẫn thuộc về bề mặt tương tác đó;
Console không chặn các lệnh đang gõ, văn bản đang tổ hợp bộ gõ hay các sự kiện phím đã được xử lý.
Các hộp thoại sẽ tạm ngưng các lệnh ở nền. Một không gian làm việc Files hoặc SSH được giữ lại ở trạng thái ẩn
không thể thực thi phím tắt cho trang khác.

Bảng lệnh sử dụng thành phần `CommandPalette` của Prism; hành vi bảng và tìm kiếm dùng chung
đến từ `TableViewport` và `SearchInput` của Prism. Các phần mới trong Console nên sử dụng
những thành phần cơ sở này cùng thuộc tính `data-keyboard-region` cho các vùng có ý nghĩa. Các nút
tìm kiếm/làm mới hiện có có thể gắn `data-console-command`; các không gian làm việc chuyên biệt
đăng ký thao tác theo ngữ cảnh bằng `useConsoleActions`, chỉ được bật khi đang hiển thị.
Tránh gắn thêm trình lắng nghe sự kiện `keydown` toàn cục khác. Hãy giữ hàm callback của mỗi lệnh
dùng chung với điều khiển con trỏ của nó, và kiểm tra lại quyền tại ranh giới RPC.

## Bằng chứng phụ thuộc trong cấu trúc liên kết {#dependency-evidence-in-topology}

Cấu trúc liên kết (Topology) kết hợp trạng thái tiến trình/container đo được với các mối quan hệ đã cấu hình.
`OmnitronProject.getTopology` sử dụng cùng định nghĩa ứng dụng, trình phân giải hạ tầng,
thứ tự ưu tiên môi trường và tham chiếu stack vault như trình tạo khởi chạy (launch builder).
Các chẩn đoán chỉ đọc sử dụng siêu dữ liệu khởi tạo đã thu thập và các tệp cấu hình;
chúng không bao giờ import mã khởi tạo ứng dụng hay biên dịch mã nguồn ứng dụng. Siêu dữ liệu
được bảo toàn xuyên suốt các lần chuyển giao backend. Khi không có khai báo đã thu thập,
các phụ thuộc từ tệp/môi trường vẫn được hiển thị và mức độ bao phủ được đánh dấu là chưa đầy đủ.
Nó trích xuất cơ sở dữ liệu, Redis, S3 và các endpoint dịch vụ đã khai báo cùng với `dependsOn`.
Không cần cấu hình đồ thị riêng biệt. Các dịch vụ dùng chung nhận liên kết từ
từng dịch vụ tiêu thụ; các endpoint bên ngoài là các nút riêng biệt với trạng thái **configured / unknown**
cho đến khi có bằng chứng runtime độc lập.
Một endpoint loopback cục bộ có thể khớp với một container dùng chung ở dự án khác trên
cùng daemon khi dịch vụ và cổng công khai (published port) của nó xác định chính xác một nhà cung cấp duy nhất.
Các địa chỉ loopback từ xa vẫn nằm trên nút vật lý của chúng; các trường hợp khớp mơ hồ vẫn giữ là
endpoint đã cấu hình. Chế độ xem hệ thống giới hạn các cảnh báo mức độ bao phủ theo ứng dụng vào
những ứng dụng mà nó hiển thị, trong khi chế độ xem dự án giữ nguyên mức độ bao phủ theo stack.

Chọn một nút và mở **Connections** để kiểm tra các nhà cung cấp, bên tiêu thụ và các
khóa cấu hình thiết lập từng mối quan hệ. Mũi tên hướng từ bên tiêu thụ tới
nhà cung cấp; liên kết sở hữu hiển thị **Provisioned for**. Các liên kết phụ thuộc nét đứt mô tả
cấu hình, không phải lưu lượng truy cập đo được. Thông tin người dùng (userinfo), đường dẫn URL, tham số truy vấn, mã băm (hash)
và thông tin xác thực không bao giờ xuất hiện trong phản hồi cấu trúc liên kết này. Việc thiếu định nghĩa hoặc
backend không hỗ trợ sẽ tạo ra thông báo dữ liệu chưa đầy đủ thay vì một
đồ thị trống trông như đã hoàn chỉnh.

Không gian làm việc hệ thống kết hợp các ứng dụng và container của daemon này với các quan sát
stack từ xa xuyên suốt các dự án; không gian làm việc dự án thu hẹp danh mục tài nguyên đó. Đây không phải là theo dõi gói tin: các kết nối
tùy ý chỉ được tạo bên trong mã nguồn ứng dụng sẽ không được suy diễn, và cấu hình hiện tại
có thể khác với một tiến trình chưa được khởi động lại. Một container màu xanh
xác nhận tình trạng sức khỏe mà nó báo cáo, không xác nhận kết nối của mọi bên tiêu thụ tới nó.

CLI trả về cùng bằng chứng đó:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Các làn bên tiêu thụ/nhà cung cấp chừa khoảng trống cho các liên kết và tự động gộp thành một cột trên màn hình
hẹp. Việc chọn một nút sẽ làm nổi bật các kết nối của nó; trình kiểm tra (inspector) cũng cung cấp
dạng biểu diễn bằng văn bản. Mặt phẳng điều khiển (control plane) xuất hiện một lần dưới dạng không gian làm việc hệ thống,
không phải dưới dạng một dự án ứng dụng trống. Định danh gói phân biệt nó với một ứng dụng
người dùng tình cờ được đặt tên là `omnitron`.

## Ngăn xếp công nghệ {#tech-stack}

| Tầng | Lựa chọn |
| ----- | ------ |
| Framework | React 19 |
| Build | Vite 8 với `@vitejs/plugin-react-swc` |
| Định tuyến | `react-router-dom` 7 |
| Thành phần UI | `@mui/material` (Emotion), cùng một số thành phần chọn lọc từ `@omnitron-dev/prism` |
| RPC client | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) qua HTTP + WebSocket |
| Biểu đồ | Prism `Chart` / `useChart` (ApexCharts tải trễ) |
| Đồ thị | `@xyflow/react` (cấu trúc liên kết, đồ thị phụ thuộc) |
| Trạng thái | Các store `zustand` trong `src/stores/` |
| Tách mã | `React.lazy()` theo từng trang; xterm tải cùng SSH; các thành phần Prism sử dụng đường dẫn con tường minh |

## Cấu trúc hệ thống tệp {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — tài nguyên tĩnh được phân phối nguyên trạng
- `src/`
  - `main.tsx` — điểm khởi đầu (entrypoint)
  - `app.tsx` — thành phần gốc <App/>
  - `routes/` — định nghĩa bộ định tuyến (router)
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — các phần của Console được tải trễ (lazy-loaded)
  - `components/` — các khối xây dựng UI dùng chung
  - `hooks/` — các React hook tùy chỉnh
  - `netron/` — Netron client và các liên kết dịch vụ daemon có kiểu dữ liệu (typed)
  - `auth/` — phiên làm việc, quyền hiệu lực và quyền truy cập trang
  - `stores/` — các store trạng thái zustand
  - `assets/` — biểu tượng (icons)
  - `utils/`
  - `stubs/` — các stub cho fs/path của các module Node tích hợp được Prism kéo vào
:::

## Bản đồ route {#route-map}

Thanh bên (sidebar) và bảng lệnh (command palette) sử dụng cùng các đích đến, quyền hạn và năm nhóm tác vụ (**Workspace**, **Delivery**, **Observability**, **Infrastructure** và **Administration**). Phần đầu trang (header) cung cấp nút kích hoạt có nhãn **Commands** (`Ctrl/Cmd+K`) và menu **Account** hiển thị tên người dùng và vai trò của bạn, các tùy chọn giao diện rõ ràng (**Light**, **Dark**, **Use system theme**), **Keyboard shortcuts** và **Sign out**. Daemon kiểm tra từng thao tác đọc hoặc hành động khi Console gọi tới. Sau khi đăng nhập, hãy mở một tài nguyên theo workspace và tên công khai của nó. Các địa chỉ không hợp lệ hoặc không được cấp quyền sẽ hiển thị thông báo không khả dụng kèm liên kết trực tiếp đến trang đích đầu tiên có thể truy cập mà không phát lại các truy vấn bị từ chối; các dấu trang (bookmark) đã lưu sẽ xác thực quyền hạn và các stack hiện có trước khi điều hướng.

| Phạm vi | Các mục | URL ví dụ |
| --- | --- | --- |
| Hệ thống (System) | Projects, Nodes, Backups, SSH workspace, Files, Traces, Alerts, Access, Audit, System, Settings và Owner recovery | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Dự án (Project) | Applications và Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Cả hai | Overview, Agent Studio, Flows, Releases, Deployments, Pipelines, Logs, Metrics, Topology, Containers và Dashboard Builder | `/` và `/projects/reports`, `/flows` và `/projects/reports/flows`, `/metrics` và `/projects/reports/metrics?stack=dev` |

Một ứng dụng dự án cục bộ sẽ mở trong mục **Applications** của dự án đó. Một bản triển khai từ xa (remote deployment) sẽ mở stack báo cáo nó. Một tiến trình độc lập thuộc về controller và có thể được kiểm tra từ mục **Overview** của hệ thống. Quyền kiểm tra một tiến trình và quyền khởi động hoặc dừng tiến trình đó của một tài khoản được kiểm tra riêng biệt.

## Chi tiết từng trang {#page-by-page}

### Tổng quan {#dashboard}

Chọn một dự án và stack để xem các ứng dụng của nó, bao gồm cả những ứng dụng được quan sát trên một node từ xa. Trong workspace hệ thống, danh mục tài nguyên bao gồm các tiến trình của daemon này. Phần tóm tắt đếm số ứng dụng đang trực tuyến và các stack đang chạy, đồng thời tính tổng CPU và bộ nhớ thường trú (resident memory) được báo cáo cho phần đã chọn.

Hãy đọc **Process** và **Health** cùng nhau. Một ứng dụng có thể đang trực tuyến trong khi đầu dò sức khỏe (health probe) của nó đang thất bại. **Health unknown** có nghĩa là controller không có dữ liệu quan sát nào. Các lỗi đã được xác nhận và ứng dụng bị suy giảm hiệu năng sẽ xuất hiện trước tiên. Sử dụng trường tìm kiếm ứng dụng (**Filter applications**, nhấn Escape để xóa nội dung nhưng vẫn giữ tiêu điểm) cùng với **Needs attention** để thu hẹp bảng. Các ứng dụng đã dừng sẽ ẩn các số giữ chỗ bằng 0 của CPU, bộ nhớ, thời gian hoạt động (uptime) và số lần khởi động lại; **Resource distribution** chỉ bao gồm các ứng dụng đang trực tuyến. Nếu URL chọn một stack không còn tồn tại trong dự án, trang Tổng quan sẽ hiển thị cảnh báo kèm nút **View all stacks**. **Metrics** cũng được liên kết trực tiếp từ workspace hệ thống. Với quyền truy cập phù hợp, tên cục bộ sẽ mở ứng dụng đó và tên từ xa sẽ mở stack đã báo cáo nó.

Mở rộng **Resource distribution** để so sánh sáu giá trị đo CPU hoặc bộ nhớ lớn nhất trong phần đã chọn. Từ Console 0.4.13, tiêu đề và mũi tên gập (chevron) dùng chung một nút bật/tắt. Người dùng bàn phím có thể di chuyển tiêu điểm vào đó bằng phím Tab và bật/tắt bằng phím Enter hoặc Space. Thang đo tuân theo giá trị đọc lớn nhất. CPU có thể vượt quá 100% khi nhiều lõi được sử dụng cùng lúc. Một lần làm mới thất bại sẽ xác định nguồn lỗi và giữ lại các giá trị đọc khả dụng gần nhất. Trước lần đọc danh mục thành công đầu tiên, Console sẽ hiển thị lỗi và cung cấp nút **Retry**. Quá trình thăm dò định kỳ sẽ tạm dừng khi tab bị ẩn.

### Danh sách & chi tiết ứng dụng {#apps-list--detail}

Mở **Applications** trong một dự án. Mỗi hàng xác định một bản triển khai cùng với stack, trạng thái tiến trình, tình trạng sức khỏe quan sát được, số lượng instance, PID, thời gian hoạt động (uptime), CPU và bộ nhớ của nó. Bạn có thể tìm kiếm theo tên ứng dụng hoặc stack, hoặc lọc theo trạng thái tiến trình. Xóa các bộ lọc đó sẽ khôi phục toàn bộ danh mục trong stack đã chọn.

Đối với ứng dụng cục bộ, **Overview** hiển thị các thông số đo lường tiến trình, các process pool đã khai báo và các kiểm tra sức khỏe (health check). **Logs** hiển thị các mục nhật ký và bộ lọc mức độ log, mở trực tiếp cho runtime đã chọn và giữ nguyên các bộ lọc danh sách trước đó khi bạn quay lại. **Metrics** tải dữ liệu lịch sử khi được mở. Người vận hành có quyền tương ứng có thể khởi động ứng dụng đã dừng, khởi động lại hoặc dừng ứng dụng đang chạy, hoặc làm mới dữ liệu quan sát. Mỗi hàng xác thực handle ứng dụng đủ điều kiện của nó và giữ một khóa đồng bộ đang xử lý (in-flight lock) theo từng handle để các lần nhấp đồng thời vào một tiến trình không thể nhân bản lệnh trong khi các hàng khác vẫn phản hồi bình thường; lỗi vẫn giới hạn trong phạm vi dự án, stack và handle đó. Nếu một lệnh bị hết thời gian chờ (timeout) hoặc mất xác nhận RPC, Console sẽ khuyến nghị kiểm tra tiến trình trước khi thử lại và làm mới danh mục thay vì báo cáo chắc chắn là đã thất bại. Các hành động vòng đời từ xa thuộc về stack đích.

### Các stack {#stacks}

**Stacks** hiển thị các thẻ (card) cho phạm vi hiện tại, bao gồm trạng thái runtime, số lượng ứng dụng đang trực tuyến và đã cấu hình, cùng số lượng node.

Mở một stack để kiểm tra runtime của nó. Phần tóm tắt hiển thị mức độ sẵn sàng, phạm vi bao phủ (bao gồm `X/Y nodes observed` khi danh mục ứng dụng chỉ có một phần), tình trạng sao chép dữ liệu (đánh dấu `Check replication on N node(s)` khi một node báo cáo mức độ nghiêm trọng hoặc một lỗi gần nhất ngay cả khi hàng đợi hiện tại vẫn hoạt động) và bất kỳ lỗi hoặc vấn đề bảo toàn nào được quan sát (`Not ready`). **Runtime** liệt kê các ứng dụng và hạ tầng cùng với nút bật/tắt **Process details** giữ các cột PID, thời gian hoạt động và single-instance ở trạng thái thu gọn cho đến khi được yêu cầu. **Releases & history** tải lười (lazy load) bằng chứng khởi chạy và kết quả đã ghi nhận khi được mở, đồng thời chỉ thăm dò trạng thái bản phát hành khi đang hoạt động. **Configuration** hiển thị phần khai báo và chính sách hạ tầng. Đối với người vận hành có quyền thay đổi được cấp phép, tab này là **Configuration & actions**. Các thao tác khởi động, triển khai và dừng đều sử dụng các luồng xem xét và phân quyền thông thường.

Một stack có lệnh dừng đã ký xác nhận sẽ cung cấp tùy chọn **Resume installed apps** cho người vận hành. Trang chi tiết hiển thị biên nhận (receipt), các ứng dụng đã xác nhận và lý do thất bại của từng mục tiêu. Sau khi khôi phục một phần hoặc gặp biên nhận cũ (legacy receipt), **Review new stop…** sẽ mở danh mục để xem xét lại từ đầu. Xem [Khôi phục các ứng dụng đã cài đặt](./projects.md#resume-installed-applications).

**Diagnose**, trên thẻ stack hoặc trang chi tiết của nó, sẽ mở báo cáo mức độ sẵn sàng theo yêu cầu. Thao tác này tách biệt với Start: nó không bao giờ cấp phát dịch vụ, khởi động ứng dụng, thực thi các lệnh kiểm tra sức khỏe container hay áp dụng migration. Chỉ báo tiến trình xuất hiện ngay lập tức; kết quả mang theo thời điểm quan sát, từng lý do riêng lẻ và các hành động tiếp theo. **Needs attention** ẩn đi các mục kiểm tra đã được xác minh. Một lần làm mới thất bại sẽ giữ lại báo cáo trước đó và đánh dấu là cũ (stale).

Báo cáo phân biệt rõ **Verified**, **Planned change**, **Blocked** và **Not verified**. Một container PostgreSQL chưa có mặt có thể là một thay đổi tạo mới theo kế hoạch; một tên thuộc sở hữu của stack khác hoặc một cổng (port) đang bị chiếm dụng là yếu tố chặn (blocker). Các image bị thiếu cần phải được kéo (pull) về; các named volume bị thiếu sẽ khởi động ở trạng thái rỗng. Các bind mount bị thiếu sẽ chặn quá trình khởi động thay vì bị coi là một thư mục cấu hình rỗng có thể sử dụng được.

Chẩn đoán chỉ đọc sử dụng các khai báo bootstrap đã lưu và cấu hình ứng dụng tĩnh hiện tại. Các khai báo bị thiếu hoặc đã thay đổi sẽ giữ trạng thái chưa được xác minh. Quản trị viên có thể sử dụng **Refresh declarations…**, thao tác này nhập (import) tường minh mã nguồn dự án đáng tin cậy trong các tiến trình cô lập, sau đó lặp lại quá trình chẩn đoán. Đây là một quyền độc lập với quyền xem báo cáo.

Phiên bản triển khai đầu tiên kiểm tra các điều kiện tiên quyết của Docker cục bộ. Đối với các stack từ xa, nó xác thực cấu hình và vị trí đặt (placement) nhưng để lại rõ ràng các điều kiện tiên quyết trên máy chủ đích ở trạng thái chưa xác minh; nó không bao giờ dùng Docker của máy trạm này làm bằng chứng cho một node từ xa. Hãy sử dụng công cụ chẩn đoán Nodes và `omnitron infra inspect project/stack` để lấy bằng chứng bổ sung về RPC và dịch vụ trên máy chủ (host-service). Thông tin xác thực cơ sở dữ liệu, schema, migration và việc ứng dụng khởi động thành công nằm ngoài phạm vi kiểm tra này.

Tỷ lệ stack và ứng dụng lần lượt có nghĩa là **đang chạy / đã cấu hình** và **bản triển khai trực tuyến / đã cấu hình**. Một dự án có một stack từ xa đang chạy và một stack cục bộ đã dừng sẽ hiển thị `1/2 stacks`, và sáu ứng dụng được khai báo trong cả hai stack sẽ hiển thị `6/12 apps`. Nếu chỉ chọn stack cục bộ thì kết quả là `0/1` và `0/6`. Phần chân trang (footer) và bảng điều khiển (dashboard) đọc dữ liệu stack và ứng dụng từ cùng một phản hồi danh mục; các phản hồi đến muộn không thể ghi đè bộ đếm của workspace khác. Các quan sát thất bại vẫn giữ nguyên số đếm kèm dấu hiệu cũ (stale). Menu workspace hiển thị tổng số stack đã cấu hình cho các dự án không hoạt động thay vì trình bày trạng thái chưa quan sát như trạng thái đang chạy trực tiếp.

Thẻ bản phát hành (release card) của một stack cục bộ gắn nhãn lựa chọn bền vững của nó là **Release for next start**. Mở **Deploy release…** để kiểm tra một bản phát hành. **Prepare release** xác minh các tệp của bản phát hành trước cửa sổ bảo trì. Nếu các khai báo của ứng viên bị thiếu hoặc đã cũ, quản trị viên có thể chọn **Update declarations…** cho bản phát hành và stack đó. Hộp thoại sẽ kiểm tra lại điều kiện tiếp nhận (admission) sau khi thu thập xong. **Inspect stack** mở mục tiêu khi các tiến trình hiện tại của nó bắt buộc phải dừng.
Sau khi xác nhận dừng, **Deploy** sẽ khởi chạy mã nguồn đã chọn. **Use working tree…** xuất hiện trên các stack cục bộ đã dừng cho phép khởi chạy từ mã nguồn. Nó khởi động stack từ thư mục đã đăng ký và thay đổi lựa chọn cho các lần khởi động lại sau này.

Trong **Review stop…**, bật **Keep infrastructure** để chỉ dừng các ứng dụng. Nút xác nhận trở thành **Stop applications**, và danh mục gắn nhãn các tài nguyên được giữ lại là **Containers kept**. Khi tùy chọn này tắt, **Stop stack** sẽ xóa các tài nguyên được liệt kê trong **Containers to remove** sau khi ứng dụng thoát. Việc chuyển đổi chế độ sẽ hủy bỏ bản xem xét trước đó và lấy một digest mới; nút xác nhận vẫn bị vô hiệu hóa trong khi bản xem xét thay thế đang tải, chưa hoàn tất hoặc không được controller hỗ trợ. Người xem (viewer) có thể kiểm tra cùng danh mục đó nhưng không thể thực thi bất kỳ lệnh dừng nào. Các container được giữ lại vẫn hiển thị trong phần chẩn đoán runtime ngay cả khi trạng thái ứng dụng là **Stopped**. Không chế độ nào xóa bỏ bản phát hành đã chọn, và cả hai đều vô hiệu hóa việc tự động khôi phục ứng dụng cho đến khi có một lệnh khởi động tường minh.

ID được chọn là ý định khởi chạy (launch intent). Tình trạng sức khỏe ứng dụng hiện tại và bất kỳ bằng chứng bản phát hành nào từ owner mới mô tả việc thực thi thực tế. Chỉ riêng một bản ghi truyền tải hoặc một ID được chọn không thể khẳng định rằng mọi tiến trình đang chạy đều đã nạp bản phát hành đó. Xem [Ghim một stack cục bộ](./releases.md#pin-a-local-stack) để biết các ranh giới về CLI và khôi phục dữ liệu.

### Nhật ký {#logs}

Trình xem toàn cục bao gồm nhật ký ứng dụng cục bộ và nhật ký đã nhân bản. Chọn chính xác một handle ứng dụng và tùy chọn một node từ xa đã đăng ký. Mặc định vẫn là nhật ký của daemon; chọn **Tất cả ứng dụng** sẽ xóa bộ lọc ứng dụng đó.

**Node → Chẩn đoán → Đang chạy trên node này → Nhật ký** chuyển cả ứng dụng lẫn node trong registry sang `/logs?app=…&node=…`. Điều này hoạt động ngay cả với những ứng dụng mà dự án production của chúng chưa được đăng ký trên máy cục bộ. Cùng phần chẩn đoán đó hiển thị đánh giá tình trạng và từng bước kiểm tra riêng lẻ của mỗi ứng dụng, tách biệt với trạng thái tiến trình: một tiến trình đang trực tuyến vẫn có thể có hàng đợi thư ở trạng thái không lành mạnh.

Phần chẩn đoán báo cáo riêng biệt lớp truyền tải RPC, xác thực, độ mới của heartbeat và thời điểm thử lại, tách khỏi hàng tồn đọng nhân bản và các xác nhận. Lỗi đọc vẫn giữ nguyên nguyên nhân thay vì hiển thị như một hàng đợi rỗng hoặc một node chưa được kiểm tra. Các lần sửa chữa lịch sử hiển thị riêng số lượng đã xác minh và đã khôi phục; nhật ký đối soát không thể đọc được vẫn giữ nguyên là một cảnh báo. Cách diễn giải tương tự cũng có qua `omnitron node check <id>`; xem [chẩn đoán vận hành](./diagnostics.md#rpc-connection-and-replication).

Phần chẩn đoán tách biệt kênh nhân bản khỏi bộ chuyển tiếp đo từ xa (telemetry relay) tùy chọn. Mọi node đã cập nhật đều cung cấp thông tin quan sát relay của nó: một controller có thể báo cáo bộ tổng hợp cơ sở dữ liệu cục bộ; một worker báo cáo rõ ràng là **không áp dụng** và trỏ tới cơ chế nhân bản bền vững. Một endpoint bị thiếu trên backend cũ hơn vẫn ở trạng thái **không khả dụng**, tương tự như các lỗi xác thực và kết nối. CLI và Console diễn giải cùng một giao ước; việc thiếu dữ liệu không bao giờ bị suy diễn thành trạng thái khỏe mạnh hoặc không mất mát.

Chế độ trực tiếp thăm dò định kỳ qua `OmnitronLogs.streamLogs`; các khoảng thời gian và các trang cũ hơn sử dụng `queryLogs`. Cả hai đều áp dụng cùng các bộ lọc node, ứng dụng, mức độ và nhãn. Phân trang lịch sử cố định cả hai cận `from` và `to` và đọc lại hàng ranh giới trên mỗi trang; nếu lịch sử dịch chuyển bên dưới con trỏ, Console sẽ nhắc bạn làm mới thay vì bỏ sót hoặc lặp lại mục ghi. Việc xóa bộ lọc vẫn giữ nguyên các tham số URL của dự án và stack đang chọn. Phần tìm kiếm ứng dụng, node và nội dung thông điệp vẫn luôn hiển thị. **Bộ lọc** mở rộng các tùy chọn nhãn, mức độ, khoảng thời gian và lệnh CLI có thể sao chép; bộ đếm của nó hiển thị số nhóm bộ lọc nâng cao đang bật ngay cả khi đang thu gọn. Thu gọn bảng này không đặt lại truy vấn. Trên màn hình hẹp, nội dung thông điệp nằm trên một dòng riêng và có thể mở rộng bằng phím Enter, Space hoặc con trỏ, bao gồm cả các mục không có siêu dữ liệu có cấu trúc. Màu chữ và màu mức độ nghiêm trọng tuân theo giao diện sáng hoặc tối đang kích hoạt. Tìm kiếm đối khớp chính xác chuỗi văn bản thông điệp trong các bản ghi đã lưu. Bộ lọc mức độ đối khớp chính xác từng mức đã chọn trong cả chế độ xem trực tiếp lẫn lịch sử. Chọn `unknown` để tìm các thông điệp có nguồn không cung cấp mức độ nghiêm trọng nhận diện được. Để lọc tương tự trên một node từ xa, dùng `omnitron logs <app> --node <node> --level unknown`. Bộ lọc CLI theo thứ bậc như `--level warn` cũng bao gồm các mức nghiêm trọng cao hơn. Mở rộng một hàng để kiểm tra node nguồn, siêu dữ liệu có cấu trúc và—khi có `traceId`—nhảy thẳng tới trace phân tán đó trong **Traces** mà không làm mất các bộ lọc nhật ký của bạn.

Nút sao chép cung cấp lệnh `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` cho phạm vi ứng dụng/node đã chọn. Các bộ lọc tìm kiếm, mức độ và thời gian không được đưa vào lệnh cơ bản đó; tham số `--grep` của CLI là một biểu thức chính quy.

### Chỉ số {#metrics}

**Chỉ số** sử dụng biểu đồ Prism cho CPU và bộ nhớ thường trú, với các khung thời gian 5 phút, 15 phút và 1 giờ. Các khoảng gộp (bucket) lần lượt là giá trị trung bình theo 10 giây, 30 giây và 1 phút. Nhãn thời gian dùng múi giờ cục bộ của trình duyệt; giá trị byte dùng đơn vị nhị phân (KiB, MiB, GiB). CPU không bị giới hạn trần ở 100%.

Trong không gian làm việc hệ thống, các thẻ tóm tắt tiến trình của controller. Trong một dự án, chúng đếm các ứng dụng thuộc các stack đã chọn, sử dụng cùng danh mục với mục **Ứng dụng**. Lịch sử giữ nguyên danh tính của chỉ số, ứng dụng và node báo cáo. Bí danh stack từ xa được phân giải từ các bản triển khai stack và registry node; một ứng dụng trùng tên trên máy khác sẽ không được tính vào. Tổng theo ứng dụng là mặc định; đường biểu diễn tiến trình con là tùy chọn bật thêm và không được cộng gộp vào tổng của tiến trình cha.

- Chọn thẻ chuỗi dữ liệu (series chip) bằng con trỏ hoặc bàn phím để ẩn/hiện nó, và so sánh trực tiếp các nguồn CPU và bộ nhớ đã gắn nhãn (bao gồm cả phần hiển thị gọn dễ truy cập trên màn hình di động).
- **Dữ liệu** mở ra bảng có thể cuộn bằng bàn phím hiển thị giá trị mới nhất, trung bình, đỉnh, số lượng mẫu và thời điểm lấy mẫu gần nhất. Giá trị trung bình và đỉnh mô tả trên các bucket trả về, không phải cực trị ở mức sự kiện thô.
- Các bucket bị thiếu sẽ làm đứt đoạn đường biểu đồ. Một khung thời gian rỗng và một truy vấn lỗi có trạng thái khác nhau; khi làm mới thất bại, biểu đồ trước đó vẫn được giữ lại kèm cảnh báo hiển thị rõ.
- **Trực tiếp** điều khiển chu kỳ thăm dò 10 giây. Nút làm mới thủ công vẫn luôn khả dụng. Thay đổi phạm vi hoặc khung thời gian sẽ tải lựa chọn đó một lần ngay cả khi chế độ Trực tiếp đang tạm dừng.
- Việc tiếp nhận nhật ký được định nghĩa rõ ràng là trên toàn daemon. Bảng **Kho nhật ký** tùy chọn hiển thị số lượng tích lũy cho tất cả dự án, độc lập với khung thời gian đang chọn. Quá trình quét kho chỉ chạy khi bảng đang được mở rộng, tự động tối đa một lần mỗi phút.

Sử dụng [Trình tạo bảng điều khiển](#dashboard-builder) ở một trong hai không gian làm việc để sắp xếp các bảng. Biểu đồ CPU và bộ nhớ của nó sử dụng cùng các quan sát được lưu giữ như trang **Chỉ số** của dự án.

### Cấu trúc liên kết {#topology}

Tác vụ **Không gian làm việc** mở [trình chỉnh sửa đích triển khai](./topology.md): bản nháp có phiên bản, kiểm tra hợp lệ vị trí đặt, bằng chứng kết nối và phê duyệt sau rà soát. Các đích đã chấp nhận tách biệt với cấu hình triển khai và khởi động lại; các thao tác di trú lúc chạy không được thực thi bởi trình chỉnh sửa này.

`/topology` là sơ đồ triển khai được dựng từ `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` và `OmnitronInfra.listContainers`. Sơ đồ hiển thị các máy, ứng dụng, dịch vụ đã cấp phát và gateway của stack đang chọn. Các cạnh biểu diễn quyền sở hữu/phụ thuộc dịch vụ được khai báo, không phải lưu lượng mạng quan sát được. Dữ liệu đọc chưa đầy đủ được gắn nhãn rõ ràng.

Biểu đồ mở ở tỷ lệ dễ đọc (100% khi vừa một thẻ), thay vì thu nhỏ mọi bản triển khai vào khung cửa sổ. Các thẻ Prism gọn nhẹ hiển thị tên, trạng thái và các chỉ số chính; danh sách tiến trình, mã định danh image và cấu hình đầy đủ nằm trong trình kiểm tra. Đồ thị phụ thuộc sử dụng các làn bên tiêu thụ/bên cung cấp với rãnh đi dây rõ ràng; trên màn hình hẹp chúng chuyển thành một cột. Đồ thị không có bằng chứng phụ thuộc sử dụng lưới gọn. Trình kiểm tra Kết nối giải thích bằng chứng cho từng liên kết.

Thanh công cụ cung cấp tìm kiếm node, chế độ xem đồ thị và danh sách, thu phóng, khóa vị trí, toàn màn hình và làm mới. **Vừa khung đồ thị** hiển thị mọi node. Nhấp vào tỷ lệ phần trăm để quay lại tỷ lệ dễ đọc. Kéo vùng vẽ để di chuyển, chụm tay để thu phóng hoặc giữ Ctrl/Command trong khi cuộn để thu phóng. Khi vùng vẽ đang có tiêu điểm, các phím mũi tên di chuyển vùng nhìn, `+` và `-` thu phóng, `0` căn vừa đồ thị và `1` khôi phục chế độ xem dễ đọc. Bản đồ thu nhỏ có viền lùi quanh khung nhìn của nó và xuất hiện khi vùng vẽ có đủ không gian, kể cả khi trình kiểm tra đang mở.

Kéo một thẻ để đặt lại vị trí của nó. Thẻ đang được chọn tiêu điểm có thể di chuyển bằng các phím mũi tên. Giữ Shift để di chuyển bước dài hơn. **Khóa vị trí node** ngăn việc dịch chuyển ngoài ý muốn. Vị trí sắp đặt được lưu bền vững qua các lần thăm dò và tải lại trên trình duyệt này cho dự án và stack đang chọn. **Sắp xếp node** xóa các vị trí đó và khôi phục bố cục thích ứng. Tìm kiếm hoặc chọn một node sẽ đưa nó vào vùng nhìn ở tỷ lệ dễ đọc. Di chuyển một thẻ chỉ thay đổi vị trí của nó trên bản đồ.

Các liên kết đã khai báo sử dụng các cổng riêng biệt và uốn vòng qua các thẻ nằm chắn giữa. Các phụ thuộc dùng chung sử dụng các đường dẫn tách biệt. Kết nối giữa các thẻ trong cùng một cột tận dụng khoảng trống bên cạnh chúng. Vùng vẽ rộng đặt các nhóm triển khai cạnh nhau. Màn hình hẹp hiển thị một cột. Chọn một node để làm nổi bật các liên kết trực tiếp của nó hoặc chọn **Tập trung liên kết** để cô lập chúng. Mở **Kết nối** để xem bằng chứng đã ghi nhận. Nếu một thẻ che khuất tuyến đường, mối quan hệ của nó vẫn khả dụng trong danh sách này.

Chọn một node sẽ mở trình kiểm tra bên cạnh đồ thị trên cửa sổ rộng và dạng trang hộp thoại trên cửa sổ hẹp. Các tab Prism cung cấp tổng quan, kết nối, cấu hình, chỉ số và nhật ký hiện có. Lịch sử CPU/bộ nhớ cho ứng dụng cục bộ lấy từ dịch vụ chỉ số, không phải từ mẫu giả lập khi ngăn kéo mở ra. Các thông số cập nhật theo chu kỳ thăm dò; thay đổi phạm vi sẽ xóa lựa chọn cũ. Dung lượng máy chủ không xác định sẽ không được hiển thị dưới dạng đồng hồ đo. Các điều khiển vòng đời cục bộ tuân theo quyền của Console; các ứng dụng từ xa vẫn được quản lý thông qua stack sở hữu chúng.

### Container {#containers}

`/containers` trong không gian làm việc Omnitron hiển thị danh mục Docker của controller này, bao gồm các container thuộc mặt phẳng điều khiển và các container chưa được gán. Trong một dự án, **Tất cả stack** hiển thị các container cục bộ thuộc sở hữu của dự án đó và liên kết đến các stack từ xa của nó. Chọn một stack cục bộ sẽ thu hẹp bảng theo các nhãn sở hữu đã đăng ký của stack đó. **Tổng cục bộ** đếm số hàng trong phạm vi đó.

Chọn một stack từ xa hoặc stack cụm sẽ hiển thị hạ tầng chỉ đọc được nhóm theo node, với cùng dữ liệu quan sát như trang chi tiết stack. Mỗi hàng khả dụng hiển thị dịch vụ và container, kèm theo các cổng, vòng đời, tình trạng và thiết lập đã báo cáo. Một node có thể báo cáo danh mục rỗng. Danh mục không khả dụng sẽ hiển thị phạm vi bao phủ và bất kỳ lý do nào được báo cáo. Mở rộng **Dịch vụ đã cấu hình** để kiểm tra các khai báo chưa quan sát được trạng thái lúc chạy.

Truy cập trực tiếp sẽ tải các vị trí stack còn thiếu thông qua kho dự án dùng chung. Các vị trí chưa rõ hiển thị trạng thái đang tải; các lần đọc thất bại giải thích lỗi và cung cấp nút Thử lại. Trang không bao giờ coi siêu dữ liệu stack không khả dụng là bằng chứng rằng không có stack từ xa nào tồn tại. Thanh trạng thái phụ trách việc làm mới liên tục, và các luồng đọc đồng thời dùng chung một yêu cầu.

Danh mục hiển thị trạng thái quan sát được, image, tình trạng, các cổng đã công bố và phạm vi. **Chưa báo cáo** không chứng minh trạng thái khỏe mạnh. Có thể kiểm tra nhật ký trực tiếp từ một hàng. Các thao tác khởi động, dừng, gỡ bỏ và tải nhật ký đều gắn chặt mỗi thay đổi với chính xác Docker ID của container đã rà soát (`expectedContainerId`), hiển thị tiến trình trên container bị tác động và ngăn chặn các thao tác trùng lặp đồng thời để một cú nhấp cũ không thể tác động nhầm lên container vừa được tạo lại. Sau một yêu cầu vòng đời, Console làm mới danh mục quan sát được trước khi bật lại thao tác khác. Hết thời gian chờ hoặc mất kết nối RPC đồng nghĩa với việc không có xác nhận: thao tác có thể đã hoàn tất trước đó. Console hiển thị trạng thái không chắc chắn đó và không bao giờ tự động chạy lại thay đổi. Nếu việc làm mới cũng thất bại, bảng sẽ giữ lại danh mục gần nhất kèm một lỗi đọc riêng; hãy kiểm tra trạng thái hiện tại trước khi thử lại. Các lỗi khác giữ nguyên lý do đã báo cáo. Các thao tác vòng đời vẫn tuân theo vai trò và quyền sở hữu. Chỉ báo **Chỉ đọc** giải thích các giới hạn của cụm hoặc nền tảng; hãy đưa tiêu điểm vào đó để xem lý do.

### Triển khai {#deployments}

Mở **Triển khai** trong không gian làm việc hệ thống để xem các lượt truyền tải và lượt khởi chạy đã ghi nhận trên các dự án. Chọn một dự án hoặc stack để thu hẹp bảng. Một stack đã ghi nhận có chủ sở hữu xác định sẽ liên kết tới stack của dự án đó. Mở **Stacks** để kiểm tra trạng thái hiện tại của nó, **Bản phát hành** để chọn một bản dựng, hoặc **Kiểm toán** để xem toàn bộ lịch sử sự kiện.

Bảng mặc định hiển thị lần khởi chạy gần nhất được ghi nhận của mỗi stack, bao gồm nguồn, tác nhân và bản phát hành nếu có ghi nhận. Điều này không chứng minh được phiên bản nào đang chạy ở hiện tại. Bảng ứng dụng kế thừa riêng biệt lưu giữ các bản ghi cũ hơn, nơi các nhãn phiên bản được yêu cầu và trạng thái thành công không xác lập một lần triển khai artifact. Đường dẫn thay đổi cũ của nó đã bị vô hiệu hóa cả trong RPC lẫn Console; hãy sử dụng quy trình bản phát hành/stack để triển khai hoặc quay lại bản phát hành trước đó.

Các quan sát truyền tải tuân theo dự án và stack đang chọn, bao gồm cả các cấu hình đã nhập. Mỗi hàng hiển thị node, ứng dụng, giai đoạn cuối cùng và thông điệp chẩn đoán. **Chi tiết truyền tải** cung cấp mã thao tác, thời điểm quan sát và mã bản phát hành nếu có. Một quan sát cũ hoặc bị gián đoạn cho thấy chưa rõ việc hoàn tất hay chưa. Các controller phiên bản cũ hơn có thể trả về các quan sát chưa gán định danh, được đặt trong một danh sách có thể mở rộng riêng. Trang chỉ yêu cầu các chế độ xem được phép đối với người dùng hiện tại. CLI cung cấp cùng các quan sát đó thông qua `omnitron stack progress`.

### Cảnh báo {#alerts}

Mở **Alerts** trong thanh điều hướng toàn cục để xem cảnh báo trên tất cả các workspace.
Khi thanh trạng thái hiển thị số lượng cảnh báo đang kích hoạt, hãy chọn vào đó để đi thẳng tới **Active Alerts** tại `/alerts#firing`. Thao tác này cũng hoạt động từ trong một project workspace. Liên kết trên thanh trạng thái yêu cầu quyền đọc tóm tắt cảnh báo, các cảnh báo đang hoạt động và các quy tắc.

Thông báo trên máy tính và thông báo âm thanh sử dụng quyền đọc cảnh báo đang hoạt động. Lần đọc thành công đầu tiên sẽ ghi nhận những gì đang kích hoạt sẵn. Các cảnh báo tiếp theo có mức độ nghiêm trọng từ mức đã chọn trong **Settings** trở lên có thể gửi thông báo cho bạn từ bất kỳ trang nào, bao gồm cả tab chạy nền. Việc thu hồi quyền truy cập hoặc đăng xuất sẽ hủy bỏ các lượt đọc đang chờ xử lý. Một phiên mới được cấp quyền sẽ bắt đầu với danh sách cảnh báo đang hoạt động riêng của nó.

Danh sách đang hoạt động hiển thị tối đa 100 cảnh báo đang kích hoạt gần nhất, kèm mức độ nghiêm trọng, thông điệp và thời điểm kích hoạt. Một cảnh báo đã được xác nhận vẫn nằm trong danh sách cho đến khi được giải quyết. Nếu các cảnh báo biến mất trước khi bạn mở liên kết, mục này sẽ hiển thị không có cảnh báo nào đang hoạt động. Việc xác nhận cảnh báo và chỉnh sửa quy tắc của cảnh báo đều yêu cầu quyền tương ứng; các thao tác cập nhật và xóa quy tắc sẽ truyền kèm `expectedRevision` theo cơ chế khóa lạc quan để các chỉnh sửa đồng thời thất bại một cách rõ ràng thay vì âm thầm ghi đè lẫn nhau.

Ngăn kéo **Notifications** hợp nhất (được xây dựng bằng `NotificationCenter` của Prism) kết hợp thông báo cảnh báo và thông báo flow trong cùng một luồng tin, đồng thời đồng bộ trạng thái đã đọc riêng tư theo từng tài khoản giữa các tab thông qua `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` và sự kiện đẩy `daemon.inbox_changed`. Các hộp thoại xem xét sử dụng `ReviewDialog` của Prism để tiêu đề và các hành động xác nhận luôn hiển thị trong tầm nhìn khi cuộn qua các danh sách kiểm kê dài.

### Các pipeline {#pipelines}

Mở **Pipelines** để chỉnh sửa các định nghĩa và **Runs** để kiểm tra các bước của một lượt chạy đã được ghi nhận. Workspace đang chọn sẽ lọc các định nghĩa theo target hiện tại của chúng và lọc các lượt chạy theo các target đã lưu tại thời điểm tiếp nhận; bạn có thể tìm kiếm trực tiếp các lượt chạy và kiểm tra tên tự động hóa gốc của từng lượt chạy cùng với phạm vi target của nó. Một định nghĩa có target nằm trên nhiều stack sẽ xuất hiện trong từng workspace tương ứng. Biên nhận cũ chỉ có project sẽ xuất hiện dưới mục **All stacks** của project đó. Từ một lượt chạy bị gián đoạn, hãy dùng **Inspect remote receipts** để kiểm tra target hoặc **Continue remaining steps** để tiếp tục phần công việc đã được xem xét.

### Truy vết {#traces}

`/traces` là trình xem truy vết phân tán ở phạm vi hệ thống, được cung cấp dữ liệu bởi `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` và `OmnitronTraces.getServiceMap`. Điều hướng từ `traceId` của một mục log sẽ mở và tải trực tiếp các trace khớp trong một truy vấn duy nhất mà vẫn giữ nguyên ngữ cảnh điều hướng. Cả hai RPC cho danh sách và bản đồ dịch vụ đều chạy song song qua `Promise.allSettled` theo chu kỳ thăm dò 15 giây (hỗ trợ làm mới thủ công qua nút trên thanh công cụ hoặc phím `R`), nên lỗi ở một endpoint chỉ hiển thị cảnh báo chứ không làm trắng phần hiển thị còn lại.

Lọc danh sách trace gần đây (tối đa 50 trace khớp, phân trang qua `AdminDataTable`) theo **Service**, **Operation** và **Min duration (ms)**, hoặc đặt lại toàn bộ bộ lọc chỉ với một lần nhấp. Khi mở rộng một hàng trace, hệ thống sẽ hiển thị cấu trúc phân cấp **SpanWaterfall** gồm service, operation, thanh dòng thời gian tương đối, thời lượng và nhãn trạng thái `ok` / `error` của từng span. Bên cạnh danh sách, **Service Map** lập bảng thống kê số lượt gọi từ nguồn đến đích, độ trễ trung bình và tỷ lệ lỗi theo phần trăm (được làm nổi bật khi tỷ lệ lỗi vượt quá 5%).

### Các node {#nodes}

`/nodes` — danh sách kiểm kê các node trong cụm máy. Đối với từng node:
- Trạng thái, hostname, dấu thời gian lần cuối được nhìn thấy.
- Thanh thời gian hoạt động (90 ngày với các đoạn màu xanh lá/vàng/đỏ — được cung cấp dữ liệu bởi `getUptimeBar`).
- Thời gian kiểm tra sức khỏe được ghi nhận gần nhất sẽ làm mới cùng trạng thái node, độc lập với quá trình tổng hợp lịch sử vốn chậm hơn. Nếu việc đọc lịch sử không khả dụng, hệ thống sẽ giữ lại bằng chứng gần nhất và hiển thị cảnh báo.
- Kiểm tra kết nối SSH.
- Các thao tác trên từng node: rút tải (drain), gỡ bỏ, chỉnh sửa.
- Việc chỉnh sửa host, cổng SSH, user hoặc phương thức xác thực của node sẽ xóa mọi bản nháp thông tin đăng nhập SSH đã nhập và chặn nút **Save** cho đến khi một khóa trong danh sách hoặc mật khẩu được chọn rõ ràng cho đích mới; các khóa được phát hiện sẽ không bao giờ được tự động chọn. Đổi tên node vẫn giữ nguyên thông tin đăng nhập đã lưu. Thay thế một khóa được mã hóa yêu cầu nhập cụm mật khẩu (passphrase) mới hoặc tích chọn rõ ràng tùy chọn xóa cụm mật khẩu đã lưu. Mất quyền truy cập phát hiện khóa chỉ xóa các trường khóa và cụm mật khẩu.
- **Diagnose** báo cáo trạng thái tham gia cluster, các ứng dụng node không khỏe mạnh (cho hết hạn các kiểm tra readiness cũ thay vì hiển thị kết quả đạt trước đây như trạng thái hiện tại) và các thao tác nhận (recipient operations) được backend đó công bố; bộ lọc node không khỏe mạnh vẫn giữ tiêu điểm khi điều tra chẩn đoán theo phạm vi. Nếu thiếu bằng chứng tham gia từ một daemon phiên bản cũ, trạng thái sẽ hiển thị là không xác định.

Trong **Nodes → Managed backend updates**, quản trị viên chọn bản dựng và thứ tự máy chủ. **Stage from controller catalog** phân phối runtime đóng gói (sealed runtime) tương ứng tới từng máy chủ. Quá trình chuẩn bị trả về một liên kết ngay lập tức và hiển thị tiến trình kiểm định. Hãy rà soát ứng viên, chủ sở hữu và mục tiêu khôi phục (rollback target) của từng máy chủ trước khi chọn **Apply reviewed plan**. Người xem có thể mở lại biên nhận để xem những gì đã hoàn tất và quá trình thực thi dừng ở đâu. Xem [bàn giao cụm máy](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) để biết cách chuẩn bị artifact, các lệnh CLI và quy trình khôi phục.

### Sao lưu {#backups}

Mở **Infrastructure → Backups** (`/backups`, phạm vi hệ thống) để kiểm tra mức độ bao phủ sao lưu, bản ghi lưu trữ và biên nhận thao tác mà không thực hiện thay đổi dữ liệu. Trang này yêu cầu ít nhất một trong các quyền `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` hoặc `OmnitronBackups.listOperations`. Mỗi tab tải độc lập khi mở kèm nút **Refresh** thủ công và ẩn các hàng trước đó nếu thao tác đọc gặp lỗi:

- **Coverage** (`getBackupStatus`): cảnh báo tạm dừng tiếp nhận hoặc thao tác chưa được xác nhận, các lịch trình đã cấu hình (lần chạy tiếp theo, kết quả lần đạt gần nhất, số lần thất bại, số lượng bị bỏ qua và loại trừ), các ngoại lệ theo lịch và mức độ bao phủ theo từng stack.
- **Archives** (`listBackups`): bảng có thể tìm kiếm theo nguồn gốc, cơ sở dữ liệu, bucket hoặc ID bản lưu trữ kèm ngày giờ UTC và kích thước, ghi chú rõ các nguồn gốc cũ chưa được ghi nhận và phạm vi nội dung đối tượng (object-body scope).
- **Operations** (`listOperations`): các biên nhận sao lưu/khôi phục đang chờ xử lý và đã được xem xét, bao gồm ID thao tác và trạng thái `Reviewed · outcome still unknown`.

Các bản ghi lưu trữ và tên lịch trình được hiển thị lấy từ chỉ mục của controller; chúng không xác minh khả năng kết nối tới đích lưu trữ hay chứng minh trạng thái sẵn sàng khôi phục. Hãy sử dụng [`omnitron backup`](./cli.md#backups) cho các thao tác thay đổi và khôi phục vận hành.

### Dự án {#projects}

`/projects` là sổ đăng ký project ở phạm vi hệ thống, được làm mới mỗi 15 giây khi tab đang hiển thị và được phản chiếu đồng bộ qua bộ chuyển workspace trên thanh tiêu đề. Tìm kiếm các project đã đăng ký theo tên hoặc đường dẫn; mỗi thẻ hiển thị tên hiển thị và mã định danh sổ đăng ký của project, số lượng stack đang hoạt động trên tổng số stack đã đăng ký (tách biệt nguồn cấu hình chính và nguồn cấu hình đã nhập), đường dẫn thư mục tuyệt đối, các stack đang bật và thời gian đã đăng ký; chọn thẻ sẽ mở workspace của project đó. Các chỉnh sửa thông tin đăng ký có cơ chế bảo vệ chống xem xét trên dữ liệu cũ khi siêu dữ liệu của project thay đổi đồng thời.

Các hành động khả dụng tuân theo quyền của `OmnitronProject`:

- **Create project** (`reviewProjectCreation` và `createProject`) — khởi tạo cấu trúc cho một project mẫu đã được xem xét.
- **Add existing project** (`addProject`) — đăng ký một thư mục repository có sẵn chứa cấu hình Omnitron (sau khi xem trước bằng `omnitron init --existing --check`).
- **Import stacks** (`importConfiguration`) — gắn các cấu hình stack trong thư mục con vào project đang chọn.
- **Project settings** (`updateProject`) — cập nhật đường dẫn repository đã đăng ký và liệt kê các cấu hình stack đã gắn.
- **Remove project** (`removeProject`) — hủy đăng ký project mà không xóa bất kỳ tệp nào trên đĩa. Thao tác gỡ bỏ bị vô hiệu hóa bất cứ khi nào `runningStacks > 0` cho đến khi tất cả các stack đang chạy trong project đó được dừng lại.

### Hệ thống {#system}

Mở `/system` để kiểm tra máy chủ đang chạy daemon. **Host** chọn daemon đang kết nối hoặc một node mesh đã đăng ký khi vai trò của bạn cho phép đọc từ xa. Node đã chọn và tab chi tiết được lưu trong URL. Mỗi chỉ số đọc đều xác định rõ máy chủ báo cáo, thời điểm thu thập và thời lượng. **Live** thăm dò dữ liệu mỗi năm giây khi tab đang hiển thị. Hãy tạm dừng chế độ này để so sánh các thông số hoặc dùng **Refresh system snapshot** để lấy một lần quan sát.

Trong Omnitron 0.4.15, **Inspect storage** mở các chỉ số phần cứng khi máy chủ được chọn báo cáo có lỗi. Trên tab **Storage**, trạng thái phần cứng và dung lượng hệ thống tệp vẫn hiển thị độc lập với nhau. Bạn có thể thấy có bao nhiêu thành viên mirror đang đồng bộ ngay cả khi hệ thống tệp vẫn còn rất nhiều dung lượng trống. Xem [Chẩn đoán mirror bị suy giảm](diagnostics.md#host-storage-health).

Controller yêu cầu node được chọn gửi bản chụp trạng thái (snapshot) của chính nó qua mạng mesh đã xác thực. Cả hai đầu đều phải hỗ trợ thao tác đọc này. Nếu một node phiên bản cũ từ chối thông tin xác thực mesh, trang sẽ nêu tên node và quyền cần kiểm tra. Người xem có thể chọn một node. Thông tin xác thực của node chỉ có thể phản hồi cho chính máy chủ của nó.

Tải CPU, bộ nhớ đã cấp phát (committed memory), điểm gắn kết (mount) đầy nhất và thông lượng mạng dùng chung một phần tóm tắt gọn nhẹ. **Overview** bao gồm thời gian hoạt động của máy chủ và daemon, bộ nhớ tiến trình, bản dựng được báo cáo và mức tải theo từng lõi có thể mở rộng. **Storage** liệt kê tất cả các điểm gắn kết được báo cáo theo mức sử dụng kèm số byte còn trống. **Network** liệt kê các giao diện mạng ngoài được báo cáo cùng cả hai họ địa chỉ IP và tốc độ liên kết. Trên các peer đã được cập nhật, tốc độ sẽ tổng hợp các giao diện mạng ngoài đang hoạt động ngay khi có mẫu dữ liệu. Các peer cũ hơn báo cáo theo phạm vi lấy mẫu mạng ban đầu của chúng.

Một bản chụp trạng thái không đầy đủ sẽ nêu tên từng bộ thu thập bị thiếu và lý do tương ứng. Một peer không khả dụng vẫn giữ lần quan sát gần nhất của riêng nó kèm cảnh báo. Chuyển đổi máy chủ sẽ xóa chỉ số đọc trước đó. Một bản chụp cũ hơn 15 giây sẽ bị đánh dấu là cũ (stale). Đồng hồ từ xa chạy nhanh hơn quá 15 giây sẽ được báo cáo riêng. CLI và các agent có thể lấy cùng bản chụp trạng thái này bằng lệnh `omnitron --json system --node <id>`.

### Trình tạo Dashboard {#dashboard-builder}

Mở `/dashboard-builder`, chọn một dashboard, sau đó chọn **Chỉnh sửa bố cục**. **Thêm panel** cho phép bạn chọn số lượng ứng dụng và tổng tài nguyên, lịch sử CPU hoặc bộ nhớ được lưu giữ, các lỗi và lượt khởi động lại, runtime của controller, hoặc các cảnh báo đang kích hoạt. Đặt tiêu đề, chiều rộng và tên ứng dụng chính xác (tùy chọn). Một panel ứng dụng sẽ theo dõi dự án và stack đã chọn. Các panel controller xác định phạm vi của chúng một cách tường minh.

Sử dụng các tùy chọn của một panel để chỉnh sửa, di chuyển nó lên trước hoặc ra sau (bao gồm cả việc di chuyển trực tiếp bằng bàn phím có cơ chế chống xung đột khi nhiều người chỉnh sửa bố cục đồng thời), hoặc xóa nó. Các thao tác này đều hoạt động được từ bàn phím. Các thẻ tự động sắp xếp lại thành một cột trên màn hình hẹp. Thao tác **Dữ liệu** của biểu đồ sẽ mở các quan sát chính xác đằng sau biểu đồ đó. Biểu đồ lịch sử sử dụng các mẫu được lưu giữ với dấu thời gian gốc của chúng. Các mẫu bị thiếu sẽ để lại khoảng trống. Một nguồn không khả dụng hoặc thiếu quyền sẽ hiển thị trên panel bị ảnh hưởng. Một yêu cầu cảnh báo bị lỗi không thể biến thành số đếm bằng 0.

Khi chế độ **Live** đang tạm dừng, việc chọn một nguồn dữ liệu hoặc cửa sổ lịch sử khác sẽ đọc dữ liệu đó một lần. **Làm mới** yêu cầu một quan sát khác.

**Tùy chọn dashboard → Cài đặt** thay đổi tên, chu kỳ làm mới và cửa sổ lịch sử. **Dashboard mới** bắt đầu một bảng trống. **Nhân bản** tạo một bố cục độc lập. **Xuất bố cục** và **Nhập bố cục** truyền JSON có đánh phiên bản giữa các trình duyệt. Thao tác nhập sẽ xác thực bố cục và tạo một dashboard riêng biệt. Các chỉnh sửa bố cục được lưu trong trình duyệt này. Nếu bộ nhớ lưu trữ từ chối ghi, hãy xuất bố cục phiên làm việc trước khi đóng. Tài liệu xuất ra chứa các định nghĩa panel và bộ lọc. Các số đo và quyền hạn đến từ Console tiếp nhận.

### Cài đặt {#settings}

`/settings` sử dụng bốn tab Prism cho tài khoản đã đăng nhập và các tùy chọn cảnh báo cục bộ trên trình duyệt:

- **Chung** — hiển thị hồ sơ tài khoản hiện tại (tên đăng nhập, tên hiển thị, vai trò, ID người dùng) cùng với thẻ **Backend runtime** (`BackendRuntimeCard`).
- **Bảo mật** — tự đổi mật khẩu được xác thực phía client bằng `consolePasswordError` trước khi gọi `OmnitronAuth.changePassword`.
- **Phiên** — liệt kê các phiên đang hoạt động từ `OmnitronAuth.getActiveSessions`, đánh dấu phiên `current`, thu hồi từng phiên không phải phiên hiện tại qua `OmnitronAuth.signOut` và cung cấp nút **Thu hồi tất cả phiên khác** khi có nhiều hơn một phiên khác đang hoạt động.
- **Thông báo** — các công tắc cục bộ trên trình duyệt (`localStorage`) cho thông báo trên máy tính (yêu cầu quyền `Notification` của trình duyệt khi bật), cảnh báo âm thanh và ngưỡng mức độ nghiêm trọng tối thiểu (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

Tùy chọn giao diện (**Sáng**, **Tối**, **Dùng giao diện hệ thống**) nằm trong menu **Tài khoản** ở phần đầu trang thay vì một tab Cài đặt riêng biệt.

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

Access token được lưu trong `sessionStorage` dưới khóa `omnitron_token` (thông qua `SessionTokenStorage` của Prism). Việc đăng xuất sẽ xóa token này và gọi `OmnitronAuth.signOut({ sessionId })`. Các phương thức `signIn`, `validateToken`, `validateSession`, `refreshSession` và `signOut` khai báo quyền truy cập transport ẩn danh. Session ID vẫn là thông tin xác thực dạng bearer; thao tác đăng xuất đã xác thực còn kiểm tra thêm quyền sở hữu.

## RBAC trong giao diện người dùng {#rbac-in-the-ui}

Ứng dụng web sử dụng ba vai trò người dùng của daemon (`viewer`, `operator`, `admin`) thông qua `OmnitronAccess.describe()`. Phản hồi được xây dựng từ các RPC decorator và quy tắc phân quyền đang hoạt động. Không có ma trận vai trò nào được duy trì độc lập trên trình duyệt.

| Bề mặt | Hành vi |
| --- | --- |
| Điều hướng và các trang được bảo vệ | Chỉ hiển thị khi phương thức đọc nền tảng được cấp quyền (`/audit` yêu cầu cả `OmnitronAudit.available` và `OmnitronAudit.list`; `/pipelines` của dự án yêu cầu `OmnitronPipelines.listWorkspace`; `/backups` yêu cầu bất kỳ quyền đọc `OmnitronBackups` nào) |
| Các điều khiển và hộp thoại thay đổi dữ liệu | Ẩn khi thiếu năng lực RPC tương ứng |
| Access | Hiển thị các quyền phương thức của tài khoản hiện tại; các điều khiển tài khoản quản trị viên yêu cầu quyền riêng của chúng |
| Không gian làm việc SSH | Chỉ dành cho quản trị viên, với các kiểm tra phiên trực tiếp và quyền sở hữu trên mọi thao tác |
| Cài đặt | Các tùy chọn tài khoản/phiên hiện tại và thay đổi mật khẩu |

`useAccess()` và `Can` sử dụng các năng lực `service.method` có kiểu dữ liệu; `AccessBoundary` sử dụng điểm vào xác thực chỉ bảo vệ (guard-only) của Prism. Việc thiếu xác minh hoặc xác minh thất bại sẽ không cấp bất kỳ quyền nào. Daemon thực thi kiểm tra độc lập mọi yêu cầu. Xem [Quyền truy cập Console](./access.md) để biết các giới hạn và điểm mở rộng.

## Luồng sự kiện thời gian thực {#real-time-event-flow}

Ứng dụng web sử dụng `OmnitronEvents` cho các cập nhật trực tiếp:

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

Console sử dụng hai transport cho cùng một Netron API. Các lời gọi có kiểu như `OmnitronLogs.queryLogs` và `OmnitronNodes.getKernelRollout` sử dụng HTTP transport tại `/netron/`. Các sự kiện đẩy sử dụng WebSocket transport tại `/ws`. Trình duyệt xác thực Netron peer của mình và đăng ký nhận sự kiện thông qua `OmnitronEvents`.

Ứng dụng web đăng ký thông qua một `DaemonWsClient` duy nhất (`src/netron/ws-client.ts`) để cấp dữ liệu cho store thời gian thực dùng chung. Thanh trạng thái duy trì một đăng ký xuyên suốt phiên Console đã xác thực, bao gồm cả việc truy cập trực tiếp vào Access, Files hoặc Terminal. Các đăng ký của từng trang dùng chung cùng một kết nối; việc rời khỏi một trang không làm ngắt kết nối của thanh trạng thái.

**Live** có nghĩa là cả quá trình xác thực và đăng ký sự kiện đều đã thành công. **Polling** có nghĩa là cơ chế đẩy không khả dụng và cơ chế thăm dò giới hạn sẽ cung cấp các bản cập nhật. Việc giải phóng consumer cuối cùng sẽ đặt lại trạng thái kết nối ngay lập tức; một trang đã kết nối trước đó không thể để lại chỉ báo Live bị cũ. Đăng xuất và các phiên bị thu hồi sẽ đóng các đăng ký của chúng. Các quy tắc này áp dụng cho mọi vai trò được cấp phép.

## Các chế độ build / chạy {#build--run-modes}

### Chế độ Dev {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

RPC client sử dụng `baseUrl` tương đối, vì vậy Vite dev server sẽ làm proxy tới daemon cho nó (xem `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP của daemon) và `/ws` → Netron WebSocket transport của daemon trên `:9802`. Daemon phải đang chạy sẵn (`omnitron up`).

Dev server được đặt có chủ đích tại `9810`, nằm ngoài dải `9800`–`9803`. Trước đây nó từng yêu cầu cổng `9802` — cổng WebSocket của daemon — nên không thể khởi động trong khi daemon mà nó cần giao tiếp đang chạy, và proxy `/ws` của chính nó lại trỏ ngược về chính mình. Hãy đăng nhập bằng cùng tài khoản bạn dùng cho bản production build — migration `001_initial_schema` khởi tạo sẵn một người dùng `admin` duy nhất với mật khẩu `admin` trong lần khởi động daemon đầu tiên, và mật khẩu này phải được đổi qua Cài đặt → Bảo mật trước khi phơi bày ra bên ngoài. Quá trình khởi động Console sẽ lùi về loopback trong khi tài khoản mặc định này vẫn đang được sử dụng. Một master sẽ từ chối đăng ký TCP/HTTP/WebSocket công khai cho đến khi kiểm tra thông tin xác thực xác nhận mật khẩu mặc định không còn được chấp nhận nữa; nếu việc kiểm tra không khả dụng thì việc công khai cũng bị từ chối.

### Bản build Production {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Bundle đã biên dịch được đặt trong `webapp/dist/`. Nó **không** được phục vụ trực tiếp bởi daemon — `omnitron webapp start` khởi chạy một container `omnitron-nginx` gắn `dist/`, phục vụ trên `:9800`, và reverse-proxy `/netron/*` tới trình lắng nghe HTTP của daemon (`:9801`) và `/ws` tới WebSocket transport của nó (`:9802`).

Một container nginx đang chạy có thể đọc trực tiếp thư mục này. Để xác thực trong khi Console đang phục vụ lưu lượng truy cập, hãy sử dụng [bản build cô lập](#publishing-console-updates) từ thư mục gốc của kho lưu trữ Omni. Thư mục đầu ra phải là thư mục mới.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Hãy kích hoạt backend và frontend cùng nhau khi một thay đổi bổ sung các dịch vụ RPC. `OmnitronAccess` và `OmnitronTerminal` được đăng ký trong quá trình khởi động master; việc sao chép tài nguyên trình duyệt không thể kích hoạt chúng. Lên kế hoạch khởi động lại daemon xung quanh các workload được giám sát, xác minh các dịch vụ mới thông qua CLI, sau đó chuyển đổi các tài nguyên được phục vụ. Giữ lại bản frontend trước đó để phục vụ rollback.

Trước khi khởi động lại, hãy ghi nhận trạng thái của từng ứng dụng và trạng thái tiến trình con, không chỉ số lượng trực tuyến tổng hợp. Kiểm tra xem các tệp thực thi native vẫn tồn tại, đồ thị phụ thuộc đã cài đặt phân giải đúng instance Titan dự kiến, và các kiểm tra runtime bất biến đều đạt. Các tiến trình chạy lâu có thể vẫn ở trạng thái khỏe mạnh sau khi các phụ thuộc trên đĩa của chúng đã trở nên không tương thích với một lần khởi động mới.

Bảo toàn backend, frontend, cấu hình, snapshot cơ sở dữ liệu nhất quán, các lockfile và các artifact phụ thuộc thực tế trước đó. Chỉ một bản sửa đổi mã nguồn hoặc một manifest mã băm thôi thì không thể tái tạo một runtime liên kết phát triển chưa được lưu trữ. Không thay thế mã băm toàn vẹn cũ của một thử nghiệm để tiếp nhận các phụ thuộc mới; hãy đăng ký một phần tiếp nối riêng biệt và giữ lại các kết quả trước đó của nó.

Sau khi kích hoạt, hãy xác minh các quyền hiệu lực bằng `omnitron access show`, so sánh mọi tiến trình từng chạy trước đó với mức cơ sở, và kiểm tra sức khỏe ứng dụng bên cạnh trạng thái tiến trình. Kiểm thử các góc nhìn của admin, operator và viewer, thao tác thu hồi phiên và một kết nối SSH được xác minh độc lập. Xác minh rằng các thay đổi về độ tin cậy và sự kiện vòng đời terminal xuất hiện trong Audit. Xóa các tài khoản thử nghiệm tạm thời và đóng các shell thử nghiệm sau khi xác minh.

### Mở ứng dụng web {#open-the-webapp}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron webapp build` | Biên dịch bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Khởi chạy container `omnitron-nginx` phục vụ tài nguyên tĩnh + gateway (`-f`/`--force` tạo lại container) |
| `omnitron webapp stop` | Dừng và xóa container nginx |
| `omnitron webapp status` | Báo cáo xem container console có đang chạy / khỏe mạnh hay không |
| `omnitron webapp open` | Mở ứng dụng web đang chạy trong trình duyệt hệ thống (khởi chạy trước nếu đang dừng) |

Tất cả các lệnh vòng đời của Console đều hỗ trợ `--json` với một kết quả có cấu trúc và không có văn bản tiến trình. Một bước tiếp theo bị lỗi sau khi khởi động thành công được báo cáo là `outcome: "applied"`, thay vì ngụ ý rằng Console đã bị dừng lại. Sử dụng `omnitron --json webapp status` để kiểm tra trạng thái container được quan sát; xem [Đầu ra CLI và kết quả vòng đời](./cli.md#webapp-console-ui).

## Bộ chuyển đổi dự án {#project-switcher}

Phần đầu trang hiển thị không gian làm việc được đặt tên theo URL hiện tại. Sử dụng menu không gian làm việc để truy cập lại một dự án. Việc mở liên kết tới một dự án khác sẽ đưa bạn tới chủ sở hữu của tài nguyên đó, ngay cả khi mở trong tab mới. Nút Quay lại của trình duyệt sẽ trở về địa chỉ trước đó cùng bộ lọc stack của nó.

## Dữ liệu trống và không khả dụng {#empty--error-states}

Một danh mục kiểm kê hoàn tất với không có mục nào sẽ hiển thị trạng thái trống. Một lỗi đọc ban đầu sẽ hiển thị lỗi tương ứng và thao tác thử lại. Khi việc làm mới thất bại sau một lần thành công trước đó, các trang giữ lại quan sát cuối cùng sẽ gắn nhãn nó là đã cũ. Việc bị từ chối quyền truy cập sẽ xóa các chỉ số được bảo vệ trong chế độ xem bị ảnh hưởng. Một phản hồi đến muộn từ chế độ xem trước đó không thể điền lại dữ liệu cho nó. Hãy kiểm tra không gian làm việc hiện tại và quyền hạn trước khi thử lại.

## Đặc điểm hiệu năng {#performance-characteristics}

- **Code-splitting** — mỗi trang được `React.lazy`.
- **HMR** — Vite + SWC; tức thì trong môi trường dev.
- **Polling + push** — các trang thăm dò daemon theo một chu kỳ và store thời gian thực `zustand` dùng chung sẽ áp dụng các sự kiện được đẩy xuống; không có lớp cache TanStack/React Query.
- **WebSocket** cho các subscriber của `OmnitronEvents` — một socket `DaemonWsClient` trên mỗi tab.

## Thêm trang mới {#adding-a-new-page}

1. Đặt trang dưới `src/pages/` và đăng ký route tải lười của nó trong `src/routes/index.tsx`.
2. Khai báo phạm vi hệ thống hoặc dự án của trang, các quyền RPC bắt buộc và hỗ trợ lọc theo stack trong `src/routes/navigation.tsx`. Thanh bên, bảng lệnh và route guard đều đọc cùng một định nghĩa này. Sử dụng trình tạo URL không gian làm việc dùng chung cho các liên kết tới tài nguyên.
3. Đọc thông qua dịch vụ Netron có kiểu dữ liệu trong `src/netron/client.ts`. Tái sử dụng danh mục kiểm kê dùng chung cho dữ liệu dự án và `usePolledResource` cho các chỉ số được làm mới độc lập.
4. Kiểm thử việc truy cập trực tiếp, thay đổi không gian làm việc và vai trò có quyền tối thiểu có thể sử dụng trang đó.

## Các mô hình cần tránh {#anti-patterns}

- **Lưu trữ bí mật trong `localStorage`.** Chỉ sử dụng cho auth token; đối với các bí mật thực sự, `OmnitronSecrets` của daemon mới là nơi phù hợp.
- **Thăm dò thay vì đăng ký.** Khi `OmnitronEvents` đã phát ra thay đổi đó, hãy sử dụng nó — giúp tiết kiệm rất nhiều lượt gọi RPC khứ hồi cho daemon.
- **Bỏ qua `AuthGuard`.** Mọi route được bảo vệ phải nằm bên dưới wrapper `<AuthGuard>`; các bước kiểm tra xác thực tùy biến trên từng trang sẽ dễ bị lệch chuẩn.
- **Gọi trực tiếp daemon bằng `fetch`.** Hãy sử dụng các service proxy có kiểu dữ liệu từ `src/netron/client.ts` — chúng mang theo bearer token và cung cấp cho bạn kiểu dữ liệu đầu cuối từ các DTO của daemon.

## Quản trị SSH và vai trò {#ssh-and-role-administration}

[Không gian làm việc SSH](./terminal.md) cung cấp các tab terminal độc lập, chế độ chia đôi màn hình, tìm kiếm, xem trước nội dung dán và vòng đời CLI/backend dùng chung thông qua Xec. Thành phần này được tải lười (lazy load) và vẫn được gắn kết (mounted) xuyên suốt quá trình điều hướng sau lần sử dụng đầu tiên.

[Quyền truy cập](./access.md) hiển thị chính sách của daemon đang chạy cho mọi vai trò người dùng. Quản trị viên có thể tạo tài khoản, thay đổi vai trò và thu hồi phiên đăng nhập. Các thay đổi tài khoản và các dòng nhật ký kiểm toán (audit) tương ứng được commit cùng nhau; các truy vấn danh bạ tài khoản không bao giờ trả về chuỗi băm mật khẩu hoặc bí mật xác thực hai yếu tố.

## Điều hướng gọn nhẹ và cuộn trang {#compact-navigation-and-scrolling}

Các trang của Console sử dụng một đường dẫn breadcrumb duy nhất để xác định vị trí và điều hướng. Một tiêu đề cấp một ẩn cùng với tiêu đề tab trình duyệt giữ lại tên trang nhằm phục vụ khả năng truy cập (accessibility). Các mục cha trong breadcrumb sử dụng định tuyến phía client, vì vậy việc điều hướng giữa các phần vẫn giữ nguyên các không gian làm việc đang gắn kết và các phiên SSH của chúng. Các hành động của trang vẫn nằm bên cạnh đường dẫn này; các tiêu đề nội dung vẫn dùng để xác định các thẻ và tiểu mục.

Mục đang hoạt động trên thanh bên (sidebar) xác định phần sở hữu tài nguyên đang mở. Các breadcrumb cha liên kết đến danh mục tài nguyên mà người vận hành có thể đọc. Nút Quay lại (Back) của trình duyệt khôi phục trang trước đó cùng với không gian làm việc và bộ lọc ban đầu.

Khung ứng dụng (application shell) chiếm toàn bộ khung nhìn (viewport) khả dụng. Phần đầu trang, thanh điều hướng và thanh trạng thái luôn nằm trong cửa sổ, trong khi các trang thông thường cuộn trong vùng nội dung chính. Các khung SSH và canvas sơ đồ topology tự quản lý việc cuộn bên trong. Thanh trạng thái ẩn dần các chi tiết phụ trên màn hình hẹp nhưng vẫn giữ lại thông tin kết nối và trạng thái hoạt động của ứng dụng. Các token chủ đề (theme token) của Prism cung cấp màu nền, văn bản, con trỏ và vùng chọn cho terminal.


### Phản hồi cho các thao tác {#feedback-for-operations}

Các tác vụ do người dùng kích hoạt sẽ phản hồi ngay tại điểm thao tác. Thành phần dùng chung `OperationStatus` của Console hiển thị tên thao tác, ngữ cảnh liên quan và thời gian đã chờ; các nút tải của MUI ngăn chặn việc gửi lặp lại nhiều lần. Sau mười giây, trạng thái sẽ nêu rõ là vẫn đang chờ xác nhận. Đây là các chỉ báo chờ, không phải ước tính tiến độ. Trình đọc màn hình nhận được trạng thái thao tác mà không bị đọc cập nhật mỗi giây; các tùy chọn giảm chuyển động (reduced-motion) cũng được tôn trọng.

Việc kết nối/đóng SSH, mở và lưu tệp, điều khiển truyền tải, thay đổi tài khoản và vai trò, nhập (import) stack, đọc/lập kế hoạch/thay đổi topology, lưu định nghĩa tự động hóa, dọn dẹp bản phát hành và làm mới node thủ công đều sử dụng cơ chế phản hồi này. Lỗi được giữ nguyên trong hộp thoại hoặc không gian làm việc nơi thao tác được yêu cầu. Các thao tác ghi (mutation) không được tự động thử lại. Thời gian chờ yêu cầu (timeout) không được mô tả như bằng chứng cho thấy thao tác từ xa đã thất bại hoặc bị hủy.

Trong quá trình làm mới ngầm, chế độ xem hiện tại đã được cấp quyền có thể giữ lại kết quả đọc thành công gần nhất. Thao tác làm mới tường minh sẽ hiển thị trạng thái chờ riêng. Các tác vụ truyền tải giữ tiến độ theo byte/tệp từ daemon; một lượt tải lên đang chờ xuất bản (publication) không đồng nghĩa với việc đã hoàn tất chỉ vì toàn bộ byte đã được truyền đi.

Quy ước thiết kế cho mọi hành động mới đều giống nhau: ghi nhận ngay lập tức, trạng thái chờ trung thực, kết quả được xác nhận hoặc lỗi có thể xử lý kèm chi tiết khi cần. Giữ phản hồi chính ngay bên cạnh điều khiển khởi tạo; tránh lặp lại biểu ngữ và hộp thoại. Trạng thái hoàn tất không xác định là một trạng thái riêng biệt, không bao giờ là thành công hay phần trăm giả lập. Tiêu điểm bàn phím (keyboard focus) và thông báo trạng thái hỗ trợ truy cập là một phần của hành động, không phải một chế độ tương tác bổ sung.

CLI và các agent phải nhận được cùng các nhóm kết quả và ID chẩn đoán như Console. Trong HTTP RPC, các mã lỗi số ổn định phân biệt rõ quyền truy cập bị từ chối (403), mất danh tính (401), xung đột (409) và cơ quan xác thực không khả dụng (503). Cả vòng xoay tải lẫn chuỗi lỗi tiếng Anh đều không phải là hợp đồng cho tự động hóa.

### Đọc một sự kiện log đã mở rộng {#reading-an-expanded-log-event}

Một sự kiện được mở rộng sẽ tiếp nối hàng đã chọn trên cùng một bề mặt, với dải màu nhấn hẹp theo mức độ (level) và ngữ cảnh được căn chỉnh, phân tách bằng các đường kẻ mảnh. Thông điệp nhiều dòng giữ nguyên ngắt dòng và các token dài tự động xuống dòng trong khung nhìn. Trên cửa sổ hẹp, nội dung thông điệp chuyển xuống bên dưới thời gian, ứng dụng và mức độ, còn các trường siêu dữ liệu (metadata) xếp chồng lên nhau.

Nhấn **Enter** hoặc **Space** trên hàng để mở rộng. Nhấn **Escape** để thu gọn sự kiện và đưa tiêu điểm trở lại nút mở rộng. Các trường ứng dụng, thời gian sự kiện và thời gian thu thập, luồng nguồn, trace và nhãn vẫn có thể đọc được mà không cần mở thẻ JSON. **Raw event** hiển thị bản ghi gốc đầy đủ, bao gồm thứ tự thu thập và siêu dữ liệu biên nhận. **Copy JSON** sao chép bản ghi đó và báo lỗi clipboard kèm phương án dự phòng dạng văn bản có thể chọn.

### Bảng, bộ lọc và lớp phủ {#tables-filters-and-overlays}

Các thành phần dùng chung `Table` và `AdminDataTable` của Prism gói gọn phần cuộn ngang bên trong `TableViewport`. Đưa tiêu điểm vào một vùng bảng có tên để cuộn bằng bàn phím; các hàng có `onRowClick` cũng chấp nhận phím Enter và Space mà không chặn các liên kết hoặc nút lồng bên trong. Thanh phân trang nằm bên ngoài các hàng cuộn và tự sắp xếp lại khi vùng chứa bị hẹp. `maxHeight` giới hạn chiều cao của các hàng chứ không giới hạn phần phân trang. Console cấp cho các bảng vận hành rộng một chiều rộng tối thiểu dễ đọc thay vì nén các cột cho vừa cửa sổ.

Audit là lịch sử chỉ dành cho quản trị viên ghi lại các hành động trên control-plane xuyên suốt các dự án; bộ chọn không gian làm việc không thu hẹp danh sách này. Các bộ lọc tài nguyên, hành động và tác nhân được thể hiện tường minh. Mỗi hàng hiển thị dấu thời gian gọn, hành động, kết quả và tác nhân. Mở rộng hàng bằng cách nhấp chuột, nhấn Enter hoặc Space để đọc thời gian chính xác, tài nguyên, nguồn gốc và chi tiết có cấu trúc thông qua cùng trình kết xuất trường như log ứng dụng. Nhấn Escape để thu gọn chi tiết. Các định danh dài tự động xuống dòng trong phạm vi hàng.

Huy hiệu tác nhân giữ nguyên sự phân biệt giữa **Local client** (`omnitron-local`, CLI hoặc MCP được tiếp nhận qua Unix socket riêng tư), **System** (hành động của chính daemon), **Service** (một thực thể xác thực khác của control-plane) và **User** (tài khoản Console). Danh tính được lưu trữ đầy đủ vẫn có sẵn trong phần chi tiết; huy hiệu không tự đặt tên người dùng hoặc gộp các thực thể xác thực riêng biệt.

**Load older** cố định trang đang hiển thị và lần theo ID của mục cuối cùng. Máy chủ sắp xếp các bản ghi trùng dấu thời gian theo ID và so sánh dấu thời gian bên trong PostgreSQL, nhờ đó độ chính xác dấu thời gian thấp hơn của JavaScript không thể làm sót bản ghi. **Resume** hoặc **Refresh** quay lại trang mới nhất. Con trỏ đã bị xóa yêu cầu làm mới; lịch sử không khả dụng sẽ không bị biểu diễn thành một chuỗi nhật ký trống bình thường. Chi tiết có cấu trúc được giới hạn kích thước và thông tin xác thực được ẩn bớt khi cả ghi lẫn đọc, bao gồm cả các mảng lồng nhau từ các bản ghi cũ hơn. Các trình giữ chỗ `[object]` trong lịch sử không thể khôi phục thông tin chưa từng được lưu trữ.

Mục Quyền truy cập (Access) sử dụng menu hành động tài khoản gọn nhẹ, bảng tham chiếu vai trò có thể thu gọn và ô tìm kiếm quyền có thể xóa nhanh cùng trạng thái không có kết quả rõ ràng. Các quyền vẫn tiếp tục được lấy từ daemon; việc sắp xếp lại giao diện không làm thay đổi chính sách.

Các biểu mẫu và menu kế thừa các tùy chỉnh MUI của Prism. Hộp thoại lấp đầy khung nhìn nhỏ bằng `100dvh`; nội dung của chúng cuộn được trong khi các nút hành động vẫn dễ tiếp cận. Nhãn menu dài tự động xuống dòng, các cặp trường biểu mẫu xếp chồng trên cửa sổ nhỏ và các hành động tài khoản phụ trả tiêu điểm bàn phím về nút kích hoạt khi đóng lại. Hãy mở hộp thoại xác nhận để rà soát một thao tác; chỉ việc mở menu hoặc biểu mẫu sẽ không thực thi thao tác đó.

Bộ chọn không gian làm việc sử dụng cùng menu MUI và khoảng cách của Prism như các hành động trên hàng, điều khiển Select và menu ngữ cảnh. Các nhóm menu có khoảng cách đường phân cách đối xứng, và menu cuộn trong khung nhìn như một vùng điều hướng bàn phím thống nhất. Các phím mũi tên di chuyển giữa các mục; phím Home/End nhảy tới đầu hoặc cuối danh sách. **Add project** mở biểu mẫu đăng ký hiện có và chỉ được cung cấp khi có quyền `OmnitronProject.addProject`; việc mở biểu mẫu không tự động đăng ký bất kỳ thứ gì.

Chạy toàn bộ các bài kiểm thử Console bằng lệnh `pnpm --dir apps/omnitron/webapp test`. Lệnh này bao gồm cả các bài kiểm thử trong `test/webapp` và các bài kiểm thử đặt cùng chỗ trong `webapp/src` sử dụng cùng các bí danh (alias) như bộ kiểm thử của gói, bao gồm cả các điểm kết nối node topology thực.

Console truyền `omnitronTheme` dùng chung từ Prism vào `PrismProvider`. Chủ đề này cung cấp các bề mặt sáng và tối, hình khối thành phần và các trạng thái tương tác.

## Không gian làm việc tự động hóa {#automation-workspace}

Quản trị viên sử dụng **Pipelines** để chỉnh sửa các phụ thuộc tác vụ, chọn đích thực thi và rà soát chính xác định nghĩa trước khi bắt đầu chạy. Mở một lượt chạy đã được ghi lại để kiểm tra các bước và đầu ra của nó. [Thực thi và khôi phục pipeline](./automation.md)

**Flows** kết nối các nguồn, nhánh quyết định và đầu ra. Quản trị viên có thể kiểm thử một sự kiện mẫu và kiểm tra tác động dự kiến trước khi kích hoạt đồ thị trong không gian làm việc đã chọn. [Xây dựng luồng sự kiện](./flows.md)

**Agent Studio** kết nối người vận hành với một nhóm thông qua các trình kết nối gói đăng ký cục bộ. Trong không gian làm việc hệ thống, một cuộc phỏng vấn có thể đề xuất mẫu khởi tạo dự án. Trong không gian làm việc của dự án, cuộc hội thoại thuộc về dự án đó và có thể được giới hạn trong một stack. Người vận hành xem xét đề xuất. Việc tạo tệp và triển khai sử dụng quyền hạn và quy trình rà soát của các dịch vụ tương ứng. [Dùng thử Agent Studio](./studio.md#try-agent-studio)

## Cấu hình theo dõi (Watch) {#watch-configuration}

Việc bật lại chế độ theo dõi (watch) sử dụng cấu hình khởi động hoặc nạp lại hợp lệ gần nhất của daemon, bao gồm cả cấu hình được chọn từ một dự án đã đăng ký. Cơ chế này không tự tìm kiếm lại một cấu hình không liên quan từ thư mục làm việc của tiến trình gọi. Các trình theo dõi bản dựng (build watcher) cho các ứng dụng đã đăng ký xuất hiện trong cùng trạng thái theo dõi với các trình theo dõi tệp truyền thống.

Các thao tác đọc định nghĩa, dựng bản đầu tiên và dựng lại khi theo dõi phân giải nhãn nguồn trình biên dịch và thông tin chẩn đoán tương đối theo điểm vào nguồn (source entry). Chúng không phụ thuộc vào thư mục làm việc của tiến trình bộ điều khiển. Mã nguồn gói trong không gian làm việc được biên dịch theo cùng chính sách phân giải này; các gói đã cài đặt giữ nguyên danh tính phụ thuộc khi chạy (runtime).


## Không gian làm việc tệp {#file-workspace}

[Tệp](./files.md) cung cấp hai vị trí node độc lập theo dạng tab, chỉnh sửa văn bản có kiểm tra phiên bản và sao chép bền vững giữa các node. Các tab và khung nhìn bảng của Prism dùng chung khung ứng dụng Console; CodeMirror chỉ tải khi một tài liệu được mở. Cửa sổ hẹp vẫn giữ cả hai khung sau một công tắc chuyển đổi A/B. Thư mục xuất mặc định là `/`, bị giới hạn bởi quyền quản trị viên và tài khoản hệ điều hành của daemon; cấu hình node có thể hạn chế thư mục gốc, đặt ở chế độ chỉ đọc hoặc vô hiệu hóa quyền truy cập. Khi chọn một thư mục, giao diện hiển thị rõ các chế độ nén tệp lưu trữ và đóng gói-khôi phục, với các định dạng được dò tìm trên các node đã chọn. Tiến độ truyền tải phân biệt giữa ảnh chụp nhanh (snapshot), mã hóa, byte mạng, khôi phục và xuất bản chưa hoàn tất; các lỗi dọn dẹp giữ lại một hành động thử lại chuyên biệt.


## Hợp đồng API dùng chung {#shared-api-contracts}

Console và CLI dùng chung các hợp đồng truyền dữ liệu được xuất bởi `@omnitron-dev/omnitron/dto/services`. Độ phủ sao lưu, truy vấn kiểm toán, trạng thái hoạt động của node, tiến độ triển khai dần (rollout) và tiến độ dựng bản phát hành đều được khai báo trong tầng DTO chung; các trình triển khai của daemon sử dụng chính các định nghĩa này. Các kiểu dịch vụ được xuất hiện có vẫn khả dụng để tương thích. Việc kiểm tra kiểu (typecheck) của Console không tải các trình triển khai daemon, cơ sở dữ liệu hay dịch vụ, và một bài kiểm thử hồi quy đồ thị trình biên dịch thực thi ranh giới này.

## Xuất bản các bản cập nhật Console {#publishing-console-updates}

Từ bản checkout mã nguồn, `pnpm --filter @omnitron/console build` thực hiện kiểm tra kiểu và
build vào một thư mục tạm trước khi xuất bản. `omnitron webapp build`
sử dụng cùng luồng này. Nó không bao giờ để Vite làm trống thư mục mà nginx đang phục vụ.

Các tài nguyên đã băm được nạp vào trước khi HTML mới được thay thế một cách nguyên tử, trong khi
thư mục được gắn kết vẫn giữ nguyên vị trí. Các URL hiện có không thể thay đổi byte của chúng.
Trình xuất bản lưu giữ ít nhất ba thế hệ và thời gian gia hạn bảy ngày;
quá trình dọn dẹp chỉ xóa các tệp được ghi nhận trong sổ cái xuất bản có nội dung byte không
thay đổi. Nó không bao giờ cắt bỏ các tệp không liên quan. Sổ cái và khóa ghi độc quyền
nằm cạnh `dist`, bên ngoài thư mục gốc web. Một trình xuất bản bị dừng đột ngột sẽ để lại khóa
kèm PID để kiểm tra; hãy xác minh tiến trình đã dừng trước khi xóa khóa đó.

Trình đóng băng runtime sẽ từ chối gói có chứa thư mục `webapp` nhưng không có
`webapp/dist/index.html`. Hãy bao gồm bản Console đã build sẵn hoàn chỉnh trước khi đóng băng;
một gói headless có chủ đích sẽ bỏ qua hoàn toàn thư mục `webapp`. Không bao giờ chỉnh sửa một
runtime đã niêm phong để thêm các tài nguyên còn thiếu: hãy chuẩn bị một artifact hoàn chỉnh, xác minh nó, sau đó
kích hoạt thông qua quy trình [chuyển giao backend](./backend-handoff.md) và
đối soát container Console bằng `omnitron webapp start`.

Chỉ các phản hồi tài nguyên thành công mới được lưu vào bộ nhớ đệm: các URL có băm nội dung là bất biến;
các tài nguyên không băm yêu cầu xác thực lại sau một giờ. Các phản hồi thất bại, bao gồm
các chunk bị thiếu (404), sử dụng `Cache-Control: no-store`. Điều này ngăn việc một tệp
bị thiếu tạm thời khiến trình duyệt bị kẹt ở một route lỗi sau khi khôi phục. Các trình duyệt
đã lưu bộ nhớ đệm những lỗi như vậy từ các phiên bản cũ hơn có thể cần tải lại cứng (hard reload).

Một tab đang mở vẫn giữ nguyên bản build đã tải. Console so sánh ID bản build của nó với
phiên bản trong `/console-version.json` bằng
[trình theo dõi cập nhật Prism](../frontend/prism/components.md#update-notices).
Hai thông báo sẽ hiển thị nút **Reload** vì các lý do khác nhau.

- **Console update available.** Máy chủ đã báo cáo một ID bản build khác.
- **This page could not load.** Không thể tải một tài nguyên. Hãy kiểm tra
  kết nối trước khi cho rằng đã có bản build mới.

Một route bị lỗi vẫn giữ các trình chỉnh sửa và terminal đang mở ở trạng thái được gắn kết. Hãy lưu bản nháp
và kiểm tra mọi thao tác đang chờ xử lý trước khi chọn **Reload**. Cơ chế bảo vệ thay đổi chưa lưu
của trình chỉnh sửa tệp cũng áp dụng cho thao tác tải lại tường minh. Console
không tự động làm mới trang hoặc lặp lại lệnh.

Từ thư mục gốc mã nguồn Omni, hãy dùng `pnpm exec xec build-console --out-dir`
với một đích đến mới để kiểm tra, đóng gói và đóng dấu cho một ứng viên phát hành. Để xuất bản
từ một bản checkout đã được rà soát, hãy chạy lệnh sau. Lệnh này sẽ build lại
và cập nhật `webapp/dist` của bản checkout đó.

```bash
pnpm exec xec build-console
```

Hãy giữ lại bản checkout đã rà soát trước đó, khóa và các tài nguyên để phục vụ khôi phục. Bản cập nhật chỉ dành cho Console không khởi động lại
daemon, các ứng dụng hay các worker thử nghiệm. Việc cập nhật mã backend vẫn là một
[thao tác bảo trì daemon](./daemon.md#updating-a-source-runtime) riêng biệt.

Console cấu hình engine biểu đồ mà Prism sử dụng với các trình kết xuất đường/vùng và cột,
chú giải, tương tác bàn phím, thanh công cụ, xuất dữ liệu và chú thích.
Các thành phần sử dụng Prism khác vẫn giữ nguyên engine mặc định của chúng. Hãy thêm các import biểu đồ khác vào
`src/charts.ts` của Console khi đưa vào một loại biểu đồ mới. Các chunk MUI/Emotion
giữ nguyên thứ tự khởi tạo mã nguồn; hãy kiểm thử ứng dụng đã build trên trình duyệt sau khi
thay đổi quy tắc chia chunk, đừng chỉ dựa vào mã thoát thành công của trình đóng gói.

Bộ kiểm thử hồi quy của trình xuất bản bao gồm việc thay thế HTML bị gián đoạn, tài nguyên
của các tab đang mở sẵn, xung đột URL bất biến và thời gian lưu giữ có giới hạn. Chạy bộ kiểm thử này bằng
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Độ phủ dữ liệu lịch sử trong chẩn đoán node {#historical-coverage-in-node-diagnostics}

Chỉ số sao chép tách biệt hàng đợi hiện tại đang khỏe mạnh khỏi độ phủ dữ liệu trước khi
có biên nhận bền vững. Mở rộng mục **History before receipts · coverage and gaps**
để xem từng dải nguồn đã kiểm toán, số hàng đã kiểm tra/kỳ vọng, các bản ghi hiện có và
đã khôi phục, thời điểm xác minh, độ chính xác được giữ lại và lịch sử trước đó không khả dụng.
Phần này sử dụng cùng bằng chứng với `omnitron node check`; xem
[quy trình khôi phục](./cluster.md#history-before-delivery-receipts).

Khi một quá trình khôi phục đã được rà soát đóng lại một khoảng trống đã biết, phần thông tin chi tiết sẽ hiển thị lời giải thích,
thời điểm xác minh và nguồn bằng chứng riêng biệt. Kết quả kiểm toán ban đầu vẫn còn;
không có cảnh báo chưa được giải quyết nào bị xóa bỏ chỉ vì chỉ số hàng đợi hiện tại thành công.


### Theo dõi log trực tiếp và lịch sử đầy đủ {#live-log-tail-and-complete-history}

Thẻ ứng dụng bắt đầu với tối đa 200 mục log. Với một con trỏ (cursor), luồng
theo dõi trực tiếp thực hiện truy vấn định kỳ mỗi hai giây với cửa sổ giới hạn tối đa 50
sự kiện khớp cho mỗi lần truy vấn và giữ tối đa 2.000 hàng trong trình duyệt. Một cửa sổ
bị đầy sẽ được đánh dấu rõ ràng: một đợt tăng đột biến có thể vượt quá những gì luồng theo dõi hiển thị. Hãy sử dụng
khoảng thời gian lịch sử và phân trang để xem toàn bộ bản ghi cơ sở dữ liệu được lưu giữ,
bao gồm các sự kiện đến muộn có dấu thời gian nguồn sớm hơn. Các chỉ báo ghi nhận thu thập/nhật ký (capture/journal)
và cơ sở dữ liệu mô tả quá trình lưu trữ bền vững độc lập với
phần hiển thị giới hạn này. Một chỉ báo tiếp nhận khỏe mạnh không đồng nghĩa với việc mọi
hàng đã lưu trữ đều đang hiển thị trên màn hình.


### Các bản phát hành và triển khai hiện tại {#releases-and-current-deployments}

Chế độ xem **Deployment state** trên trang Releases và chi tiết stack kết hợp
danh mục dự án hiện có với lịch sử triển khai. Nó hiển thị số lượng ứng dụng đang chạy/được cấu hình thực tế
của từng stack và khả năng kết nối đến các node. Lần triển khai được ghi nhận gần nhất
được ghi ngày và liên kết riêng. Số lượng artifact đã lưu trữ của bộ điều khiển
sử dụng bộ lọc dự án đang chọn. Việc build một artifact không khởi động stack.

**History: test** là một nhãn lịch sử trung tính. **Git: no remote branch** mô tả
một quan sát quản lý mã nguồn tại thời điểm build, không phải một bản triển khai cục bộ. Các tiến trình
không chứng thực bản phát hành hiện tại của chúng sẽ hiển thị **Current release not reported**. Các lượt đọc
thất bại và các node không thể truy cập vẫn ở trạng thái không xác định. Các lượt làm mới danh mục tái sử dụng
kho lưu trữ workspace dùng chung; việc chuyển đổi dự án sẽ loại bỏ các phản hồi đến muộn từ workspace cũ.

Biên nhận khởi chạy đã xác minh xuất hiện tách biệt khỏi lịch sử triển khai, kèm theo độ phủ theo từng node
và lý do cụ thể cho các bằng chứng bị thiếu hoặc xung đột. **Inspect
installed files** bắt đầu một phép so sánh chỉ đọc tường minh với các bản lưu trữ được giữ lại.
Thao tác này hiển thị tiến trình và giữ kết quả có gắn dấu thời gian tách biệt khỏi danh tính
khởi chạy: các tệp đã cài đặt bị chỉnh sửa, các bản phát hành nền mơ hồ và các backend node không được hỗ trợ
sẽ không trở thành một bản phát hành đang chạy đã được xác minh. Các điểm vào khớp nhau được
gắn nhãn là kiểm tra một phần, không phải tính toàn vẹn của toàn bộ bản cài đặt.

`omnitron release status <project>` sử dụng cùng mô hình đọc này; thêm
`--inspect-installed` để thực hiện cùng phép so sánh trên đĩa theo yêu cầu. Xem
[Các bản phát hành và xác minh](./releases.md#understand-what-is-built-and-what-is-running)
để biết ranh giới bằng chứng, định dạng JSON và các mã thoát.

## Xem thêm {#see-also}

- [CLI](./cli.md) — cùng giao diện vận hành từ terminal
- [Tham chiếu dịch vụ](./services-reference.md) — mọi RPC mà
  webapp sử dụng
- [Kiến trúc](./architecture.md) — vị trí của webapp trong hệ thống
- [Prism](../frontend/prism/index.md) — cung cấp client RPC
  `@omnitron-dev/prism/netron` mà webapp sử dụng, cùng với
  các thành phần UI chọn lọc (phần lớn UI dùng MUI)
- [netron-browser](../frontend/netron/browser.md) — lớp truyền tải
  RPC trình duyệt bên dưới mà netron client của Prism xây dựng trên đó
