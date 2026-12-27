---
sidebar_position: 11
id: "vi/omnitron/console"
slug: "/vi/docs/omnitron/console"
title: "Bảng điều khiển web"
description: "Tìm đúng ứng dụng, đọc kết hợp trạng thái sẵn sàng và chỉ số đo lường, đồng thời đối chiếu chế độ xem trên Console với lệnh kiểm tra CLI chỉ đọc."
locale: "vi"
canonicalId: "omnitron/console"
canonicalSha256: "8266a06527f4155c"
---

# Bảng điều khiển web {#web-console}

Console giúp bạn trả lời hai câu hỏi khác nhau. **Tiến trình có đang hoạt động không?**
Hãy kiểm tra thực thể (instance) và thế hệ (generation) của nó. **Ứng dụng có thể phục vụ lưu lượng truy cập không?** Hãy kiểm tra
các bước kiểm tra tính sẵn sàng (readiness checks) của ứng dụng và kết quả quan sát gần nhất.

Trên hệ thống bạn đang vận hành, trước tiên hãy chạy `omnitron webapp status`. Khi
Console đang chạy, hãy mở URL hiển thị trong báo cáo đó và đăng nhập. Lệnh tắt
`omnitron webapp open` cũng có thể khởi động một phiên Console tạm thời nếu nó đang dừng.
Hãy dùng lệnh status để thực hiện kiểm tra ở chế độ chỉ đọc.

Hướng dẫn này bám sát [Console 0.4.40](https://github.com/omnitron-dev/omni/tree/v0.4.40/apps/omnitron/webapp).
Giao diện sử dụng cùng các dịch vụ Netron RPC như CLI. Không gian làm việc (workspace) được chọn
và quyền hạn của bạn sẽ quyết định những dữ liệu và thao tác nào khả dụng.

## Đọc cảnh báo {#read-a-warning}

Các ảnh chụp màn hình sử dụng dữ liệu mẫu từ bản dựng xem trước (preview) của Console.
Hãy đối chiếu stack, trạng thái sẵn sàng và các chỉ số. Chọn một hình ảnh để mở ở kích thước đầy đủ.

<ConsoleGuide hydrate="visible" locale="vi" />

1. Trong **Sample → staging → Overview**, hãy đối chiếu **Process** và **Health**
   cho `search`. Cả bảy ứng dụng đều đang trực tuyến. Một ứng dụng báo cáo cảnh báo.
2. Mở **search → Overview**. Bốn trong số năm bước kiểm tra đều đạt. Hàng đợi lập chỉ mục
   báo cáo có 42 tài liệu đang chờ, trong đó tài liệu cũ nhất đã nằm trong hàng đợi từ 35 giây trước.
3. Mở **Metrics**. Đã có ba yêu cầu trả về mã lỗi 5xx kể từ khi tiến trình
   khởi chạy. Ô độ trễ thống kê trong 60 giây gần nhất và các biểu đồ hiển thị dữ liệu trong
   năm phút. Bạn không thể xác định thời điểm xảy ra lỗi chỉ dựa vào tổng số đó.
4. Dùng **View logs** trên trang tổng quan ứng dụng để kiểm tra khoảng thời gian
   xung quanh cảnh báo. Kiểm tra xem hàng đợi có đang giảm dần không
   trước khi cân nhắc khởi động lại. Chỉ riêng số lượng hiện tại không thể cho bạn biết
   quá trình lập chỉ mục có bị đình trệ hay không.

Để có góc nhìn thứ hai về cùng stack đó, hãy sử dụng
[trình tạo lệnh chỉ đọc](./cli.md#inspect-one-stack) với dự án
`sample` và stack `staging`. Nếu một trong hai tên khác với đích hiện tại của bạn,
hãy chuyển không gian làm việc trước.

### Tôi đang xem lần khởi chạy nào? {#which-launch}

Trong thẻ ứng dụng cục bộ, hãy đọc mục **Runtime → Generation** cùng với
handle của controller và ID tiến trình. Một ứng dụng có thể giữ nguyên tên qua các lần
khởi động lại. Hãy kiểm tra ba bảng thông tin sau trước khi đưa ra kết luận.

| Bảng | Phạm vi dữ liệu hiển thị | Bước tiếp theo |
| --- | --- | --- |
| **Overview** | Trạng thái tiến trình và tính sẵn sàng được tách riêng. Báo cáo từ một thế hệ (generation) khác không thể xác minh lần khởi chạy này. | Đọc các cảnh báo và lỗi trước tiên. Nếu báo cáo đã hết hạn hoặc làm mới thất bại, hãy kiểm tra dấu thời gian trước khi tin cậy vào các kết quả trước đó. |
| **Logs** | Luồng theo dõi log bám theo handle ứng dụng cục bộ. Dữ liệu có thể kéo dài qua nhiều lần khởi chạy. | Đối chiếu mốc thời gian với lần khởi chạy. Dùng **Pause** để đọc một khung thời gian cố định và **Refresh logs** để tải mới một lần. |
| **Metrics** | Dữ liệu tổng hợp áp dụng cho handle cục bộ. Lịch sử CPU và bộ nhớ yêu cầu quyền riêng biệt. | Chọn **History**, sau đó chọn **Data** để xem các giá trị mới nhất, trung bình và đỉnh. Dấu gạch ngang nghĩa là hiện không có mẫu dữ liệu. Giá trị 0 nghĩa là kết quả đo được bằng 0. |

**View logs** chuyển tiêu điểm sang tab Logs. Hãy đánh dấu trang (bookmark) URL ứng dụng
kèm `?tab=logs` hoặc `?tab=metrics`. Nội dung tìm kiếm không được đưa vào URL.
Việc chuyển đổi giữa các bảng sẽ dừng các tác vụ đọc nền của bảng trước đó.

## Phạm vi không gian làm việc và stack {#workspace-and-stack-scope}

**Omnitron** hiển thị controller và các tiến trình cục bộ của nó. **Projects** mở danh bạ dự án (registry). Chọn một dự án để làm việc với các stack, ứng dụng và bản triển khai của dự án đó. Các trang như **Logs** và **Topology** đều có sẵn trong cả hai không gian làm việc và hiển thị danh mục tài nguyên tương ứng.

Ví dụ: giả sử hai dự án `reports` và `billing` đều chạy một ứng dụng tên `api` trong stack `dev`. Từ trang **Overview** của hệ thống, mở dòng `reports/dev/api`. Đích đến là `/projects/reports/apps/dev/api`. Phần đầu trang xác định dự án và mục **Applications** được kích hoạt trên thanh bên. Khi có quyền truy cập danh mục, đường dẫn điều hướng (breadcrumb) cấp cha sẽ mở danh sách ứng dụng. Liên kết chia sẻ, tab mới và thao tác tải lại trang đều trỏ tới cùng một ứng dụng. Nút Quay lại (Back) của trình duyệt sẽ đưa bạn về không gian làm việc trước đó.

Chọn **All stacks** để xem toàn bộ danh mục của một dự án. Chọn một stack cụ thể để thu hẹp danh sách, ví dụ `/projects/reports/apps?stack=dev`. Trang chi tiết stack có địa chỉ riêng, chẳng hạn `/projects/reports/stacks/dev`. Một bản phát hành (release) thuộc về dự án xây dựng (build project) của nó và có thể có các quan sát từ nhiều stack khác nhau. Việc chọn một stack sẽ thu hẹp các quan sát đó và đặt đích triển khai ban đầu.

Huy hiệu không gian làm việc hiển thị số lượng stack của dự án. Phần chân trang tóm tắt phạm vi hiện tại. Trên màn hình hẹp, phần đầu trang chỉ hiển thị tên stack. Mở bộ chọn để đọc đầy đủ tên dài.

## Bố trí thao tác nhất quán {#consistent-action-placement}

Các điều khiển trên thẻ ngang và hàng đặt thao tác xóa ở cạnh đầu, với khoảng cách
thêm trước các lệnh thông thường. Chân thẻ giữ các lệnh thông thường đó
cùng nhau ở cạnh cuối, và các nhóm sẽ tự động xuống dòng trên màn hình hẹp. Các nút điều khiển
chỉ có biểu tượng đều mô tả rõ thao tác và tài nguyên của chúng cho công nghệ hỗ trợ (trình đọc màn hình).

Các trình đơn mở rộng sử dụng thành phần `RowActions` dùng chung: các lệnh thông thường ở đầu,
các lệnh mang tính hủy diệt ở cuối phía sau vạch ngăn cách. Điều hướng bằng bàn phím tuân theo
thứ tự đó và phím Escape quay lại nút kích hoạt ban đầu. Các hộp thoại xác nhận đặt nút Cancel
trước nút xác nhận hành động hủy diệt tường minh. Việc sắp xếp lại các điều khiển không bao giờ bỏ qua
các bước kiểm tra vai trò, giới hạn quyền sở hữu, trạng thái vô hiệu hóa hoặc bước xác nhận.

## Mô hình bàn phím thống nhất {#one-keyboard-model}

Console sử dụng ba cấp độ tiêu điểm (focus): **Console → vùng không gian làm việc → điều khiển**.
Vòng tiêu điểm hiển thị rõ đánh dấu điều khiển đang hoạt động; việc chọn tệp độc lập với
con trỏ. Bảng lệnh (command palette) sử dụng cùng cấu trúc điều hướng được phân quyền như thanh bên.
Các phím tắt gọi đến các thao tác hiện có và giữ nguyên kiểm tra quyền hạn,
hộp thoại xác nhận cũng như trạng thái vô hiệu hóa.

| Phạm vi | Phím | Thao tác |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Tìm trang hoặc lệnh khả dụng |
| Console | Ctrl/Cmd+/ | Mở hướng dẫn phím tắt |
| Vùng làm việc | F6 / Shift+F6 | Di chuyển tiến / lùi giữa thanh điều hướng, công cụ, bảng và không gian làm việc |
| Chế độ xem hiện tại | `/`, R | Đặt tiêu điểm vào ô tìm kiếm khả dụng; làm mới chế độ xem hiện tại |
| Điều khiển | Tab / Shift+Tab | Di chuyển giữa các điều khiển; các phím mũi tên điều khiển tab và trình đơn |
| Bảng | Up/Down, Home/End, Page Up/Down | Duyệt qua các hàng; Enter để mở, Space để chọn, Escape quay lại khung nhìn |
| Danh sách tệp | Tab / Shift+Tab | Đi vào bảng tại danh sách tệp; chuyển đổi qua lại giữa khung A/B, kể cả trên màn hình hẹp |
| Tệp | Escape | Chuyển đổi giữa danh sách tệp và thanh công cụ điều khiển |
| Danh sách tệp | Shift+Up/Down, Space, Ctrl/Cmd+A | Mở rộng vùng chọn, bật/tắt chọn một tệp, chọn các mục đã tải |
| Tệp | Enter, Left/Right, Alt+Left/Right | Mở, chuyển tới thư mục cha/thư mục đã chọn, lịch sử thư mục |
| Tệp | Ctrl/Cmd+L | Chỉnh sửa đường dẫn hiện tại |
| Tệp | F2, F4, F5, Delete | Đổi tên, mở/chỉnh sửa, sao chép sang bảng bên kia, chuyển vào thùng rác |
| Logs | Home | Nhảy tới các dòng log hiển thị mới nhất |
| Topology | 0, 1 | Thu gọn vừa đồ thị, khôi phục tỷ lệ dễ đọc |

Khi đi vào bảng tệp bằng phím Tab từ thanh bên, phím F6 hoặc tiêu điểm lập trình, tiêu điểm sẽ rơi vào
danh sách tệp, giống như khi chọn một hàng bằng con trỏ chuột. Sau đó nhấn Tab để chuyển đổi giữa khung A/B.
Phím Escape đi vào thanh công cụ của bảng, nơi có thể điều hướng bằng Tab thông thường; nhấn Escape
lần nữa để quay lại danh sách. Nhấp vào ô nhập liệu hoặc bộ chọn vẫn giữ nguyên
hành vi gốc của trình duyệt. Phím F6 di chuyển giữa các vùng không gian làm việc, ngoại trừ các breadcrumb lồng nhau.
Phím này cũng thoát khỏi vùng nhập SSH; trong hộp thoại trình soạn thảo, nó xoay vòng qua các tab, công cụ
và tài liệu của hộp thoại đó chứ không bao giờ chạm tới các điều khiển nền. Các phím tắt khác và thao tác nhập văn bản vẫn thuộc về bề mặt đó;
Console không chặn các lệnh đang gõ, văn bản đang soạn (IME) hoặc các sự kiện phím đã được xử lý.
Các hộp thoại sẽ tạm ngưng các lệnh nền. Một không gian làm việc Files hoặc SSH được giữ lại ở trạng thái ẩn
không thể thực thi phím tắt cho trang khác.

Bảng lệnh sử dụng `CommandPalette` của Prism; hành vi bảng và tìm kiếm dùng chung
đến từ `TableViewport` và `SearchInput` của Prism. Các phần mới của Console nên sử dụng
các thành phần cơ bản này cùng thuộc tính `data-keyboard-region` cho các vùng chức năng rõ ràng. Các nút
tìm kiếm/làm mới hiện có có thể gắn `data-console-command`; các không gian làm việc chuyên biệt
đăng ký thao tác ngữ cảnh qua `useConsoleActions` và chỉ bật khi đang hiển thị.
Tránh gắn thêm trình lắng nghe sự kiện `keydown` toàn cục khác. Hãy dùng chung hàm callback của mỗi lệnh
với nút điều khiển chuột tương ứng và kiểm tra lại quyền hạn ở ranh giới RPC.

## Bằng chứng phụ thuộc trong sơ đồ kết nối (topology) {#dependency-evidence-in-topology}

Topology kết hợp trạng thái tiến trình/container đo được với các mối quan hệ được cấu hình.
`OmnitronProject.getTopology` sử dụng cùng định nghĩa ứng dụng, trình phân giải hạ tầng,
thứ tự ưu tiên biến môi trường và tham chiếu vault của stack như trình tạo lệnh khởi chạy.
Công cụ chẩn đoán chỉ đọc sử dụng siêu dữ liệu bootstrap đã ghi nhận và các tệp cấu hình;
nó không bao giờ import mã bootstrap ứng dụng hay biên dịch mã nguồn ứng dụng. Siêu dữ liệu
được bảo toàn qua các lần chuyển giao backend. Khi không có khai báo nào được ghi nhận,
các phụ thuộc tệp/môi trường vẫn được hiển thị và mức độ bao phủ được đánh dấu là chưa đầy đủ.
Nó trích xuất cơ sở dữ liệu, Redis, S3, các điểm cuối dịch vụ đã khai báo cùng `dependsOn`.
Không cần cấu hình đồ thị riêng biệt. Các dịch vụ dùng chung nhận liên kết từ
mỗi bên tiêu thụ; các điểm cuối bên ngoài là các nút riêng biệt với trạng thái **configured / unknown**
cho đến khi có bằng chứng runtime độc lập.
Một điểm cuối loopback cục bộ có thể khớp với một container dùng chung trong dự án khác trên
cùng daemon khi dịch vụ và cổng công bố của nó xác định duy nhất một nhà cung cấp.
Các địa chỉ loopback từ xa vẫn nằm trên nút vật lý của chúng; các trường hợp khớp mơ hồ vẫn giữ nguyên là
điểm cuối đã cấu hình. Chế độ xem hệ thống giới hạn các cảnh báo bao phủ theo từng ứng dụng cho
các ứng dụng đang hiển thị, trong khi chế độ xem dự án vẫn giữ nguyên mức độ bao phủ của stack.

Chọn một nút và mở **Connections** để kiểm tra các nhà cung cấp, bên tiêu thụ và
các khóa cấu hình thiết lập từng mối quan hệ. Mũi tên hướng từ bên tiêu thụ tới
nhà cung cấp; các liên kết sở hữu hiển thị nhãn **Provisioned for**. Các liên kết phụ thuộc nét đứt mô tả
cấu hình, không phải lưu lượng đo được. Thông tin người dùng (userinfo), đường dẫn URL, tham số truy vấn, mã băm (hash)
và thông tin xác thực không bao giờ lọt vào phản hồi topology này. Thiếu định nghĩa hoặc
thiếu hỗ trợ từ backend sẽ tạo ra thông báo dữ liệu chưa đầy đủ thay vì một
đồ thị trống có vẻ như đã hoàn chỉnh.

Không gian làm việc hệ thống kết hợp các ứng dụng và container của daemon này với các quan sát
stack từ xa trên nhiều dự án; không gian làm việc dự án thu hẹp danh mục đó lại. Đây không phải là công cụ dò gói tin: các kết nối tùy ý
chỉ được tạo bên trong mã ứng dụng sẽ không được suy diễn, và cấu hình hiện tại
có thể khác với một tiến trình chưa được khởi động lại. Một container màu xanh
xác nhận tình trạng sức khỏe được báo cáo của chính nó, không xác nhận kết nối của mọi bên tiêu thụ tới nó.

CLI trả về cùng bằng chứng đó:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Các làn bên tiêu thụ/nhà cung cấp chừa khoảng trống cho các liên kết và tự động xếp thành một cột trên màn hình
hẹp. Chọn một nút sẽ làm nổi bật các kết nối của nó; bảng kiểm tra (inspector) cũng cung cấp
dạng biểu diễn văn bản. Control plane chỉ xuất hiện một lần dưới dạng không gian làm việc hệ thống,
không phải dưới dạng một dự án ứng dụng trống. Định danh gói (package identity) giúp phân biệt nó với một
ứng dụng người dùng tình cờ được đặt tên là `omnitron`.

## Ngăn xếp công nghệ {#tech-stack}

| Tầng | Công nghệ lựa chọn |
| ----- | ------ |
| Framework | React 19 |
| Đóng gói | Vite 8 cùng `@vitejs/plugin-react-swc` |
| Định tuyến | `react-router-dom` 7 |
| Thành phần UI | `@mui/material` (Emotion), cùng một số thành phần chọn lọc từ `@omnitron-dev/prism` |
| RPC client | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) qua HTTP + WebSocket |
| Biểu đồ | Prism `Chart` / `useChart` (ApexCharts tải lười) |
| Đồ thị | `@xyflow/react` (topology, đồ thị phụ thuộc) |
| Trạng thái | Các store `zustand` trong `src/stores/` |
| Tách mã | `React.lazy()` theo từng trang; xterm tải kèm SSH; các thành phần Prism sử dụng đường dẫn con tường minh |

## Cấu trúc thư mục {#filesystem-layout}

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
  - `components/` — các khối dựng UI dùng chung
  - `hooks/` — các React hook tùy chỉnh
  - `netron/` — Netron client và các binding dịch vụ daemon có định kiểu
  - `auth/` — phiên làm việc, quyền hiệu lực và quyền truy cập trang
  - `stores/` — các store quản lý trạng thái zustand
  - `assets/` — biểu tượng
  - `utils/`
  - `stubs/` — các stub fs/path cho các mô-đun dựng sẵn của Node được Prism kéo vào
:::

## Sơ đồ định tuyến {#route-map}

Thanh bên và bảng lệnh sử dụng cùng các đích đến, quyền hạn và năm nhóm tác vụ (**Workspace**, **Delivery**, **Observability**, **Infrastructure** và **Administration**). Thanh tiêu đề cung cấp nút kích hoạt có nhãn **Commands** (`Ctrl/Cmd+K`) và menu **Account** hiển thị tên người dùng cùng vai trò của bạn, các lựa chọn giao diện tường minh (**Light**, **Dark**, **Use system theme**), **Keyboard shortcuts** và **Sign out**. Daemon kiểm tra từng thao tác đọc hoặc hành động khi Console gọi tới. Sau khi đăng nhập, bạn có thể mở một tài nguyên theo workspace và tên công khai của nó. Các địa chỉ không hợp lệ hoặc không được cấp quyền sẽ hiển thị thông báo không khả dụng kèm liên kết trực tiếp tới trang đích đầu tiên có thể truy cập mà không phát lại các truy vấn bị từ chối; các dấu trang đã lưu sẽ xác thực quyền hạn và các stack hiện có trước khi điều hướng.

| Phạm vi | Các mục | URL ví dụ |
| --- | --- | --- |
| Hệ thống | Projects, Nodes, Backups, SSH workspace, Files, Traces, Alerts, Access, Audit, System và Settings | `/projects`, `/nodes`, `/backups`, `/audit` |
| Dự án | Applications và Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Cả hai | Overview, Agent Studio, Releases, Deployments, Pipelines, Logs, Metrics, Topology, Containers và Dashboard Builder | `/` và `/projects/reports`, `/metrics` và `/projects/reports/metrics?stack=dev` |

Một ứng dụng dự án cục bộ sẽ mở trong mục **Applications** của dự án đó. Một bản triển khai từ xa sẽ mở stack báo cáo về nó. Một tiến trình độc lập thuộc về controller và có thể được kiểm tra từ **Overview** của hệ thống. Quyền kiểm tra một tiến trình và quyền khởi động hoặc dừng tiến trình đó của một tài khoản được kiểm tra tách biệt.

## Chi tiết từng trang {#page-by-page}

### Tổng quan {#dashboard}

Chọn một dự án và stack để xem các ứng dụng của nó, bao gồm cả những ứng dụng được quan sát trên một node từ xa. Trong workspace hệ thống, danh mục tài nguyên bao gồm các tiến trình của daemon này. Phần tóm tắt đếm số ứng dụng đang trực tuyến cùng các stack đang chạy, đồng thời tính tổng CPU và bộ nhớ thường trú được báo cáo cho phần đã chọn.

Hãy đọc kết hợp **Process** và **Health**. Một ứng dụng có thể đang trực tuyến trong khi đầu dò kiểm tra sức khỏe của nó đang thất bại. **Health unknown** có nghĩa là controller chưa có dữ liệu quan sát. Các lỗi đã xác nhận và các ứng dụng suy giảm hiệu năng sẽ xuất hiện trước. Sử dụng trường tìm kiếm ứng dụng (**Filter applications**, nhấn Escape để xóa nội dung mà vẫn giữ tiêu điểm) kết hợp với **Needs attention** để thu hẹp bảng. Các ứng dụng đã dừng sẽ ẩn các giá trị giữ chỗ bằng không cho CPU, bộ nhớ, thời gian hoạt động và số lần khởi động lại; **Resource distribution** chỉ bao gồm các ứng dụng đang trực tuyến. Nếu URL chọn một stack không còn tồn tại trong dự án, trang Overview sẽ hiển thị cảnh báo kèm nút **View all stacks**. **Metrics** cũng được liên kết trực tiếp từ workspace hệ thống. Với quyền truy cập phù hợp, tên cục bộ sẽ mở ứng dụng đó và tên từ xa sẽ mở stack đã báo cáo về nó.

Mở rộng **Resource distribution** để so sánh sáu mức sử dụng CPU hoặc bộ nhớ lớn nhất trong phần đã chọn. Từ Console 0.4.13, tiêu đề và biểu tượng mũi tên chữ V dùng chung một nút bật/tắt. Người dùng bàn phím có thể điều hướng tới bằng Tab và bật/tắt bằng Enter hoặc Space. Thang đo sẽ tự điều chỉnh theo mức lớn nhất. CPU có thể vượt quá 100% khi nhiều nhân đang được sử dụng. Khi làm mới thất bại, giao diện sẽ xác định rõ nguồn lỗi và giữ lại các số liệu khả dụng gần nhất. Trước lần đọc danh mục thành công đầu tiên, Console hiển thị lỗi và cung cấp nút **Retry**. Việc thăm dò định kỳ sẽ tạm dừng khi tab đang bị ẩn.

### Danh sách và chi tiết ứng dụng {#apps-list--detail}

Mở mục **Applications** trong một dự án. Mỗi hàng xác định một bản triển khai cùng stack, trạng thái tiến trình, sức khỏe quan sát được, số thực thể, PID, thời gian hoạt động, CPU và bộ nhớ của nó. Bạn có thể tìm kiếm theo tên ứng dụng hoặc tên stack, hoặc lọc theo trạng thái tiến trình. Xóa các bộ lọc đó sẽ khôi phục danh mục trong phạm vi stack đã chọn.

Đối với ứng dụng cục bộ, **Overview** hiển thị các chỉ số đo lường tiến trình và kiểm tra sức khỏe. **Logs** hiển thị các mục nhật ký và bộ lọc mức độ log. **Metrics** sẽ tải dữ liệu lịch sử khi được mở. Người vận hành có quyền tương ứng có thể khởi động ứng dụng đã dừng, khởi động lại hoặc dừng ứng dụng đang chạy, hoặc làm mới dữ liệu quan sát. Mỗi hàng sẽ xác thực handle ứng dụng đầy đủ và giữ một khóa đồng bộ đang xử lý theo từng handle để các lần nhấp liên tiếp trên cùng một tiến trình không tạo lệnh trùng lặp trong khi các hàng khác vẫn phản hồi bình thường; lỗi được giới hạn phạm vi trong đúng dự án, stack và handle đó. Nếu một lệnh hết thời gian chờ hoặc mất xác nhận RPC, Console sẽ khuyên kiểm tra tiến trình trước khi thử lại và làm mới danh mục thay vì khẳng định chắc chắn là thất bại. Các thao tác vòng đời từ xa thuộc về stack đích.

### Các stack {#stacks}

**Stacks** hiển thị các thẻ cho phạm vi hiện tại, bao gồm trạng thái runtime, số lượng ứng dụng đang trực tuyến và đã cấu hình, cùng số lượng node.

Mở một stack để kiểm tra runtime của nó. Phần tóm tắt hiển thị mức độ sẵn sàng, độ phủ (bao gồm `X/Y nodes observed` khi danh mục ứng dụng mới thu thập được một phần), tình trạng nhân bản (gắn cờ `Check replication on N node(s)` khi một node báo cáo mức độ nghiêm trọng hoặc lỗi gần nhất ngay cả khi hàng đợi hiện tại vẫn bình thường) và mọi lỗi quan sát được hoặc sự cố bảo toàn trạng thái (`Not ready`). **Runtime** liệt kê các ứng dụng và hạ tầng cùng nút bật/tắt **Process details** giúp thu gọn các cột PID, thời gian hoạt động và thực thể đơn cho đến khi được yêu cầu. **Releases & history** tải lười bằng chứng khởi chạy và các kết quả đã ghi nhận khi được mở, đồng thời chỉ thăm dò trạng thái bản phát hành khi đang hoạt động. **Configuration** hiển thị khai báo và chính sách hạ tầng. Đối với người vận hành có quyền thực hiện thay đổi, tab này có tên là **Configuration & actions**. Các thao tác khởi động, triển khai và dừng đều đi qua quy trình rà soát và cấp phép thông thường.

Một stack có lệnh dừng đã ký xác nhận sẽ cung cấp tùy chọn **Resume installed apps** cho người vận hành. Trang chi tiết hiển thị biên nhận của từng đích, các ứng dụng đã xác nhận và lý do thất bại. Sau khi khôi phục một phần hoặc khi gặp biên nhận cũ, nút **Review new stop…** sẽ mở danh mục để rà soát mới. Xem [Khôi phục các ứng dụng đã cài đặt](./projects.md#resume-installed-applications).

Nút **Diagnose** trên thẻ stack hoặc trang chi tiết của stack sẽ mở báo cáo mức độ sẵn sàng theo yêu cầu. Thao tác này tách biệt với Start: nó không bao giờ cấp phát dịch vụ, khởi động ứng dụng, thực thi lệnh kiểm tra sức khỏe container hay áp dụng migration. Chỉ báo tiến trình xuất hiện ngay lập tức; kết quả đi kèm thời điểm quan sát, từng lý do cụ thể và các hành động tiếp theo. **Needs attention** ẩn các mục kiểm tra đã được xác minh. Khi làm mới thất bại, báo cáo trước đó được giữ lại và đánh dấu là dữ liệu cũ.

Báo cáo phân biệt các trạng thái **Verified**, **Planned change**, **Blocked** và **Not verified**. Một container PostgreSQL chưa tồn tại có thể là một thay đổi tạo mới theo kế hoạch; một tên thuộc sở hữu của stack khác hoặc một cổng đang bị chiếm dụng là yếu tố chặn. Các image bị thiếu cần được kéo về; các named volume bị thiếu sẽ khởi tạo ở trạng thái rỗng. Các bind mount bị thiếu sẽ chặn quá trình khởi động thay vì bị coi như một thư mục cấu hình rỗng có thể dùng được.

Chẩn đoán chỉ đọc sử dụng các khai báo bootstrap đã lưu và cấu hình ứng dụng tĩnh hiện tại. Các khai báo bị thiếu hoặc đã thay đổi sẽ giữ nguyên trạng thái chưa được xác minh. Quản trị viên có thể sử dụng **Refresh declarations…**, thao tác này nhập tường minh mã dự án đáng tin cậy trong các tiến trình cô lập rồi lặp lại chẩn đoán. Đây là một quyền độc lập với quyền xem báo cáo.

Phiên bản triển khai đầu tiên kiểm tra các điều kiện tiên quyết của Docker cục bộ. Đối với các stack từ xa, nó xác thực cấu hình và vị trí đặt nhưng để rõ các điều kiện tiên quyết trên máy chủ đích ở trạng thái chưa xác minh; nó không bao giờ dùng Docker của máy trạm hiện tại làm bằng chứng cho một node từ xa. Hãy sử dụng công cụ chẩn đoán Nodes và lệnh `omnitron infra inspect project/stack` để lấy bằng chứng bổ sung về RPC và dịch vụ trên host. Thông tin đăng nhập cơ sở dữ liệu, schema, migration và việc ứng dụng khởi động thành công vẫn nằm ngoài phạm vi kiểm tra này.

Tỷ lệ của stack và ứng dụng lần lượt mang nghĩa **đang chạy / đã cấu hình** và **bản triển khai trực tuyến / đã cấu hình**. Một dự án có một stack từ xa đang chạy và một stack cục bộ đã dừng sẽ hiển thị `1/2 stacks`, và sáu ứng dụng được khai báo trong cả hai stack sẽ hiển thị `6/12 apps`. Nếu chỉ chọn stack cục bộ, kết quả sẽ là `0/1` và `0/6`. Chân trang và bảng điều khiển đọc dữ liệu stack và ứng dụng từ cùng một phản hồi danh mục; các phản hồi đến muộn không thể ghi đè bộ đếm của workspace khác. Các lần quan sát thất bại sẽ giữ nguyên số đếm kèm dấu hiệu dữ liệu cũ. Menu workspace hiển thị tổng số stack đã cấu hình cho các dự án không hoạt động thay vì trình bày trạng thái chưa quan sát được như trạng thái trực tiếp.

Thẻ bản phát hành của một stack cục bộ gắn nhãn lựa chọn bền vững của nó là **Release for next start**. Mở **Deploy release…** để kiểm tra một bản phát hành. **Prepare release** xác minh các tệp của bản phát hành trước khung thời gian bảo trì. Nếu các khai báo của ứng viên bị thiếu hoặc cũ, quản trị viên có thể chọn **Update declarations…** cho bản phát hành và stack đó. Hộp thoại sẽ kiểm tra lại điều kiện tiếp nhận sau khi thu thập. **Inspect stack** mở đích đến khi các tiến trình hiện tại của nó phải dừng lại. Sau khi xác nhận dừng, **Deploy** sẽ khởi chạy mã nguồn đã chọn. **Use working tree…** xuất hiện trên các stack cục bộ đã dừng có cho phép khởi chạy từ mã nguồn. Nó khởi động stack từ thư mục đã đăng ký và thay đổi lựa chọn cho các lần khởi động lại sau này.

Trong **Review stop…**, bật **Keep infrastructure** để chỉ dừng các ứng dụng. Nút xác nhận trở thành **Stop applications**, và danh mục gắn nhãn các tài nguyên được giữ lại là **Containers kept**. Khi tắt tùy chọn này, **Stop stack** sẽ xóa danh sách **Containers to remove** sau khi ứng dụng thoát. Việc chuyển đổi chế độ sẽ hủy bản rà soát trước đó và lấy một digest mới; nút xác nhận vẫn bị vô hiệu hóa trong khi bản rà soát thay thế đang tải, chưa hoàn tất hoặc không được controller hỗ trợ. Người xem có thể kiểm tra cùng danh mục đó nhưng không thể thực thi bất kỳ thao tác dừng nào. Các container được giữ lại vẫn hiển thị trong chẩn đoán runtime ngay cả khi trạng thái ứng dụng là **Stopped**. Cả hai chế độ đều không xóa bản phát hành đã chọn, và cả hai đều vô hiệu hóa việc tự động khôi phục ứng dụng cho đến khi có lệnh khởi động tường minh.

ID được chọn chỉ là ý định khởi chạy. Sức khỏe ứng dụng hiện tại và mọi bằng chứng bản phát hành từ chủ sở hữu mới mô tả quá trình thực thi thực tế. Chỉ riêng bản ghi chuyển giao hoặc một ID được chọn không thể chứng minh rằng mọi tiến trình đang chạy đều đã nạp bản phát hành đó. Xem [Ghim một stack cục bộ](./releases.md#pin-a-local-stack) để biết ranh giới CLI và khôi phục dữ liệu.

### Nhật ký {#logs}

Trình xem toàn cục bao gồm nhật ký ứng dụng cục bộ và nhật ký đã được sao chép. Hãy chọn chính xác một handle ứng dụng và, nếu muốn, một node từ xa đã đăng ký. Mặc định vẫn là nhật ký của daemon; việc chọn **Tất cả ứng dụng** sẽ bỏ bộ lọc ứng dụng đó.

**Node → Chẩn đoán → Đang chạy trên node này → Nhật ký** sẽ đưa cả ứng dụng và node đăng ký vào `/logs?app=…&node=…`. Cơ chế này hoạt động đối với các ứng dụng có dự án production chưa được đăng ký trên máy cục bộ. Cùng phần chẩn đoán đó hiển thị kết luận tình trạng và từng bước kiểm tra riêng lẻ của mỗi ứng dụng, tách biệt với trạng thái tiến trình của nó: một tiến trình đang trực tuyến vẫn có thể có hàng đợi thư không khỏe mạnh.

Phần chẩn đoán báo cáo truyền tải RPC, xác thực, độ mới của heartbeat và thời gian thử lại tách biệt với lượng tồn đọng sao chép và các xác nhận đã nhận. Lỗi đọc giữ nguyên nguyên nhân của chúng thay vì hiển thị như một hàng đợi trống hoặc một node chưa được kiểm tra. Các lần sửa chữa lịch sử hiển thị riêng số lượng đã xác minh và đã khôi phục; nhật ký đối soát không đọc được vẫn là một cảnh báo. Cách diễn giải tương tự cũng khả dụng thông qua `omnitron node check <id>`; xem [chẩn đoán vận hành](./diagnostics.md#rpc-connection-and-replication).

Phần chẩn đoán tách biệt kênh sao chép khỏi bộ chuyển tiếp đo lường từ xa (telemetry relay) tùy chọn. Mọi node đã cập nhật đều công khai quan sát chuyển tiếp của mình: một controller có thể báo cáo bộ tổng hợp cơ sở dữ liệu cục bộ; một worker báo cáo rõ ràng là **không áp dụng** và trỏ tới sao chép bền vững. Điểm cuối bị thiếu trên backend cũ hơn vẫn giữ trạng thái **không khả dụng**, tương tự như các lỗi xác thực và kết nối. CLI và Console diễn giải cùng một hợp đồng; sự vắng mặt không bao giờ bị biến thành chỉ số khỏe mạnh hoặc không mất dữ liệu tự suy diễn.

Chế độ trực tiếp thăm dò `OmnitronLogs.streamLogs`; các khoảng thời gian và các trang cũ hơn sử dụng `queryLogs`. Cả hai đều áp dụng cùng các bộ lọc node, ứng dụng, mức độ và nhãn. Phân trang lịch sử đóng băng cả hai cận `from` và `to` và đọc lại dòng ranh giới trên mỗi trang; nếu lịch sử dịch chuyển bên dưới con trỏ, Console sẽ nhắc bạn làm mới thay vì bỏ qua hoặc lặp lại mục nhập. Việc xóa bộ lọc vẫn giữ nguyên các tham số URL của dự án và stack đã chọn. Ô tìm kiếm ứng dụng, node và thông điệp vẫn hiển thị. **Bộ lọc** mở rộng phần nhãn, mức độ, khoảng thời gian và lệnh CLI có thể sao chép; bộ đếm của nó hiển thị số nhóm bộ lọc nâng cao đang hoạt động ngay cả khi đang thu gọn. Việc thu gọn bảng điều khiển này không đặt lại truy vấn. Các thông điệp chiếm một dòng riêng trên màn hình hẹp và có thể mở rộng bằng phím Enter, Space hoặc con trỏ, bao gồm cả các mục không có siêu dữ liệu có cấu trúc. Màu văn bản và màu mức độ nghiêm trọng tuân theo giao diện sáng hoặc tối đang hoạt động.
Tìm kiếm khớp chính xác văn bản thông điệp nguyên văn trong các bản ghi đã lưu. Bộ lọc mức độ khớp chính xác từng mức độ đã chọn trong cả chế độ xem trực tiếp và lịch sử. Chọn `unknown` để tìm các thông điệp mà nguồn của chúng không cung cấp mức độ nghiêm trọng có thể nhận diện được. Đối với cùng lựa chọn đó trên một node từ xa, hãy dùng `omnitron logs <app> --node <node> --level unknown`. Bộ lọc CLI theo thứ bậc chẳng hạn như `--level warn` cũng bao gồm các mức độ nghiêm trọng cao hơn. Mở rộng một dòng để kiểm tra node nguồn và siêu dữ liệu có cấu trúc của nó.

Nút sao chép cung cấp lệnh `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` cho phạm vi ứng dụng/node đã chọn. Các bộ lọc tìm kiếm, mức độ và thời gian không được bao gồm trong lệnh cơ bản đó; tùy chọn `--grep` của CLI là một biểu thức chính quy.

### Chỉ số {#metrics}

**Chỉ số** sử dụng biểu đồ Prism cho CPU và bộ nhớ thường trú, với các cửa sổ 5 phút, 15 phút và 1 giờ. Các khoảng gộp (bucket) lần lượt là giá trị trung bình 10 giây, 30 giây và 1 phút. Nhãn thời gian sử dụng múi giờ cục bộ của trình duyệt; các giá trị byte sử dụng đơn vị nhị phân (KiB, MiB, GiB). CPU không bị giới hạn ở mức 100%.

Trong không gian làm việc hệ thống, các thẻ tóm tắt các tiến trình của controller. Trong một dự án, chúng đếm các ứng dụng trong các stack đã chọn, sử dụng cùng danh mục kiểm kê như **Ứng dụng**. Dữ liệu lịch sử bảo toàn danh tính của chỉ số, ứng dụng và node báo cáo. Bí danh stack từ xa được phân giải từ các lần triển khai stack và sổ đăng ký node; một tên ứng dụng trùng khớp trên máy khác sẽ không được tính vào. Tổng của ứng dụng là mặc định; các đường của tiến trình con chỉ hiển thị khi người dùng chủ động bật và không được cộng vào tổng của tiến trình cha.

- Chọn một thẻ chuỗi dữ liệu (series chip) bằng con trỏ hoặc bàn phím để ẩn/hiện chuỗi đó.
- **Dữ liệu** mở ra một bảng có thể cuộn bằng bàn phím gồm giá trị mới nhất, giá trị trung bình, giá trị đỉnh, số lượng mẫu và thời điểm lấy mẫu cuối cùng. Giá trị trung bình và giá trị đỉnh mô tả các bucket trả về, không phải các cực trị thô ở mức sự kiện.
- Các bucket bị thiếu sẽ làm đứt đoạn đường biểu đồ. Một cửa sổ trống và một truy vấn thất bại có các trạng thái khác nhau; các lần làm mới thất bại vẫn giữ lại đồ thị trước đó kèm theo cảnh báo hiển thị rõ.
- **Trực tiếp** điều khiển chu kỳ thăm dò 10 giây. Tính năng làm mới thủ công vẫn luôn khả dụng. Việc thay đổi phạm vi hoặc cửa sổ sẽ tải lựa chọn đó một lần ngay cả khi chế độ Trực tiếp đang tạm dừng.
- Việc thu nhận nhật ký diễn ra rõ ràng trên toàn bộ daemon. Bảng **Kho nhật ký** tùy chọn hiển thị số lượng tích lũy cho tất cả các dự án, độc lập với cửa sổ thời gian đã chọn. Quá trình quét kho lưu trữ của nó chỉ chạy khi bảng đang mở rộng, tự động tối đa một lần mỗi phút.

Sử dụng [Trình tạo bảng điều khiển](#dashboard-builder) trong một trong hai không gian làm việc để kết hợp các bảng hiển thị. Các biểu đồ CPU và bộ nhớ của nó sử dụng cùng các quan sát đã lưu giữ như trang **Chỉ số** của dự án.

### Cấu trúc liên kết {#topology}

Thao tác **Không gian làm việc** mở [trình chỉnh sửa mục tiêu](./topology.md): các bản nháp có phiên bản, xác thực vị trí đặt, bằng chứng kết nối và phê duyệt đã rà soát. Các mục tiêu đã được phê duyệt tách biệt với cấu hình triển khai và khởi động lại; các quá trình di chuyển trong runtime không được thực thi bởi trình chỉnh sửa.

`/topology` là một sơ đồ triển khai được xây dựng từ `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` và `OmnitronInfra.listContainers`. Nó hiển thị các máy, ứng dụng, dịch vụ đã cấp phát và gateway của stack đã chọn. Các cạnh biểu thị quyền sở hữu hoặc phụ thuộc dịch vụ đã khai báo, không phải lưu lượng mạng quan sát được. Một lượt đọc không đầy đủ sẽ được gắn nhãn rõ ràng.

Đồ thị mở ở tỷ lệ dễ đọc (100% khi vừa một thẻ), thay vì thu nhỏ mọi bản triển khai vào trong cửa sổ. Các thẻ Prism gọn nhẹ hiển thị tên, trạng thái và các chỉ số chính; danh sách tiến trình, mã định danh image và cấu hình đầy đủ nằm trong trình kiểm tra. Đồ thị phụ thuộc sử dụng các làn bên tiêu thụ/bên cung cấp với rãnh định tuyến rõ ràng; trên màn hình hẹp, chúng chuyển thành một cột. Các đồ thị không có bằng chứng phụ thuộc sử dụng lưới gọn. Trình kiểm tra Kết nối giải thích bằng chứng cho từng liên kết.

Thanh công cụ cung cấp chức năng tìm kiếm node, chế độ xem đồ thị và danh sách, thu phóng, khóa vị trí, toàn màn hình và làm mới. **Vừa đồ thị** hiển thị mọi node. Nhấp vào tỷ lệ phần trăm để quay lại tỷ lệ dễ đọc. Kéo vùng vẽ (canvas) để di chuyển, chụm tay để thu phóng hoặc giữ phím Ctrl/Command trong khi cuộn để thu phóng. Khi vùng vẽ đang có tiêu điểm (focus), các phím mũi tên dùng để di chuyển, `+` và `-` để thu phóng, `0` để vừa đồ thị và `1` để khôi phục chế độ xem dễ đọc. Bản đồ thu nhỏ có phần lề trong xung quanh khung nhìn của nó và xuất hiện khi vùng vẽ có đủ không gian, kể cả khi trình kiểm tra đang mở.

Kéo một thẻ để định vị lại nó. Một thẻ đang có tiêu điểm có thể di chuyển bằng các phím mũi tên. Giữ phím Shift để di chuyển xa hơn. **Khóa vị trí node** ngăn ngừa việc di chuyển ngoài ý muốn. Các vị trí được lưu giữ qua các lần thăm dò và tải lại trang trong trình duyệt này cho dự án và stack đã chọn. **Sắp xếp các node** xóa các vị trí đó và khôi phục bố cục thích ứng. Việc tìm kiếm hoặc chọn một node sẽ đưa node đó vào tầm nhìn ở tỷ lệ dễ đọc. Di chuyển một thẻ chỉ làm thay đổi vị trí của nó trên bản đồ.

Các liên kết đã khai báo sử dụng các cổng riêng biệt và uốn vòng qua các thẻ nằm chắn giữa. Các phụ thuộc dùng chung sử dụng các đường dẫn riêng. Các kết nối giữa các thẻ trong cùng một cột tận dụng khoảng trống bên cạnh chúng. Vùng vẽ rộng đặt các nhóm triển khai cạnh nhau. Màn hình hẹp hiển thị một cột. Chọn một node để làm nổi bật các liên kết trực tiếp của nó hoặc chọn **Tập trung liên kết** để cô lập chúng. Mở **Kết nối** để xem bằng chứng đã ghi nhận. Nếu một thẻ che khuất đường nối, mối quan hệ của nó vẫn có sẵn trong danh sách này.

Việc chọn một node sẽ mở trình kiểm tra bên cạnh đồ thị trên cửa sổ rộng và một bảng nổi (modal sheet) trên cửa sổ hẹp. Các tab Prism cung cấp tổng quan, kết nối, cấu hình, chỉ số và nhật ký hiện có. Lịch sử CPU/bộ nhớ cho các ứng dụng cục bộ lấy từ dịch vụ chỉ số, không phải từ các mẫu được tạo giả khi ngăn kéo mở ra. Các chỉ số được cập nhật theo chu kỳ thăm dò; việc thay đổi phạm vi sẽ xóa lựa chọn cũ. Dung lượng máy chủ không xác định sẽ không được hiển thị dưới dạng đồng hồ đo. Các điều khiển vòng đời cục bộ tuân theo quyền của Console; các ứng dụng từ xa vẫn được quản lý thông qua stack sở hữu chúng.

### Container {#containers}

`/containers` trong không gian làm việc Omnitron hiển thị danh mục Docker của controller này, bao gồm các container thuộc control-plane và các container chưa được gán. Trong một dự án, **Tất cả stack** hiển thị các container cục bộ thuộc sở hữu của dự án đó và liên kết tới các stack từ xa của nó. Lựa chọn một stack cục bộ sẽ thu hẹp bảng xuống các nhãn sở hữu đã đăng ký của stack đó. **Tổng cục bộ** đếm số dòng trong phạm vi đó.

Việc chọn một stack từ xa hoặc stack cụm (cluster) sẽ hiển thị hạ tầng ở chế độ chỉ đọc được nhóm theo node, với cùng các quan sát như trang chi tiết stack. Mỗi dòng khả dụng hiển thị dịch vụ và container, cùng các cổng, vòng đời, tình trạng sức khỏe và thiết lập đã báo cáo. Một node có thể báo cáo danh mục trống. Một danh mục không khả dụng hiển thị phạm vi bao phủ và bất kỳ lý do nào được báo cáo. Mở rộng **Dịch vụ đã cấu hình** để kiểm tra các khai báo mà trạng thái runtime của chúng vẫn chưa được quan sát.

Truy cập trực tiếp sẽ tải các vị trí stack bị thiếu thông qua kho lưu trữ dự án dùng chung. Các vị trí chưa biết hiển thị trạng thái đang tải; các lượt đọc thất bại sẽ giải thích lỗi và cung cấp nút Thử lại. Trang này không bao giờ coi siêu dữ liệu stack không khả dụng là bằng chứng cho thấy không có stack từ xa nào tồn tại. Thanh trạng thái đảm nhận việc làm mới liên tục, và các trình đọc đồng thời dùng chung một yêu cầu.

Danh mục hiển thị trạng thái quan sát được, image, tình trạng sức khỏe, các cổng đã công khai và phạm vi. Trạng thái **Chưa được báo cáo** không chứng minh tình trạng khỏe mạnh. Có thể kiểm tra nhật ký trực tiếp từ một dòng. Các thao tác khởi động, dừng, xóa và tải nhật ký hiển thị tiến trình trên container bị ảnh hưởng và ngăn chặn các thao tác trùng lặp đồng thời. Sau một yêu cầu vòng đời, Console làm mới danh mục quan sát được trước khi cho phép thao tác tiếp theo. Lỗi hết thời gian chờ hoặc mất kết nối RPC có nghĩa là không có xác nhận phản hồi: thao tác có thể đã hoàn tất. Console hiển thị sự không chắc chắn đó và không bao giờ tự động phát lại thay đổi. Nếu việc làm mới cũng thất bại, bảng sẽ giữ lại danh mục gần nhất kèm theo một lỗi đọc riêng biệt; hãy kiểm tra trạng thái hiện tại trước khi thử lại. Các lỗi khác giữ nguyên lý do đã báo cáo. Các thao tác vòng đời vẫn tuân thủ vai trò và quyền sở hữu. Chỉ báo **Chỉ đọc** giải thích các hạn chế của cụm hoặc nền tảng; hãy trỏ tiêu điểm vào nó để xem lý do.

### Triển khai {#deployments}

Mở **Triển khai** trong không gian làm việc hệ thống để xem các lượt truyền tải và các lần khởi chạy đã được ghi nhận trên các dự án. Chọn một dự án hoặc stack để thu hẹp bảng. Một stack đã ghi nhận có chủ sở hữu xác định sẽ liên kết đến stack của dự án đó. Mở **Stack** để kiểm tra trạng thái hiện tại của nó, **Bản phát hành** để chọn một bản dựng, hoặc **Kiểm toán** để xem toàn bộ lịch sử sự kiện.

Bảng mặc định hiển thị lần khởi chạy mới nhất đã được ghi nhận cho mỗi stack, bao gồm nguồn, tác nhân và bản phát hành khi được ghi nhận. Điều này không chứng minh những gì đang chạy ở hiện tại. Bảng ứng dụng kế thừa (legacy) riêng biệt lưu giữ các bản ghi cũ hơn, mà nhãn phiên bản được yêu cầu và trạng thái thành công của chúng chưa cấu thành một bản triển khai tạo tác (artifact). Đường dẫn thay đổi cũ của nó đã bị vô hiệu hóa cả trong RPC lẫn Console; hãy sử dụng quy trình bản phát hành/stack để triển khai hoặc quay lại bản phát hành trước đó.

Các quan sát truyền tải tuân theo dự án và stack đã chọn, bao gồm cả các cấu hình đã nhập. Mỗi dòng hiển thị node, ứng dụng, pha cuối cùng và thông điệp chẩn đoán. **Chi tiết truyền tải** hiển thị ID thao tác, thời điểm quan sát và bất kỳ ID bản phát hành nào. Một quan sát cũ hoặc bị gián đoạn sẽ cho thấy trạng thái hoàn tất là không xác định. Các controller phiên bản cũ hơn có thể trả về các quan sát chưa gán thuộc tính, vốn có một danh sách có thể mở rộng riêng biệt. Trang này chỉ yêu cầu các chế độ xem được phép đối với người dùng hiện tại. CLI cung cấp cùng các quan sát đó thông qua `omnitron stack progress`.

### Cảnh báo {#alerts}

Mở **Alerts** trong thanh điều hướng toàn cục để xem cảnh báo trên tất cả các workspace.
Khi thanh trạng thái hiển thị số lượng đang kích hoạt, hãy chọn vào đó để đi thẳng tới **Active
Alerts** tại `/alerts#firing`. Thao tác này cũng hoạt động từ workspace của một project. Liên kết
trên thanh trạng thái yêu cầu quyền đọc tóm tắt cảnh báo, các cảnh báo đang hoạt động
và các quy tắc.

Thông báo trên máy tính và âm thanh sử dụng quyền đọc cảnh báo đang hoạt động. Lần đọc thành công
đầu tiên sẽ ghi nhận những gì đang kích hoạt sẵn. Các cảnh báo tiếp theo có mức độ nghiêm trọng
từ mức được chọn trong **Settings** trở lên có thể thông báo cho bạn từ bất kỳ trang nào, kể cả
tab đang chạy nền. Việc thu hồi quyền truy cập hoặc đăng xuất sẽ hủy các lượt đọc đang chờ. Một phiên
được cấp quyền mới sẽ bắt đầu với danh sách cảnh báo đang hoạt động riêng của nó.

Danh sách đang hoạt động hiển thị tối đa 100 cảnh báo đang kích hoạt gần nhất cùng với mức độ
nghiêm trọng, nội dung thông báo và thời điểm kích hoạt. Một cảnh báo đã được xác nhận vẫn nằm trong danh sách
cho đến khi được giải quyết. Nếu các cảnh báo tự hết trước khi bạn mở liên kết, mục này
sẽ hiển thị rằng không có cảnh báo nào đang hoạt động. Việc xác nhận cảnh báo và chỉnh sửa quy tắc
của cảnh báo đều yêu cầu quyền tương ứng.

### Pipeline {#pipelines}

Mở **Pipelines** để chỉnh sửa các định nghĩa và **Runs** để kiểm tra các bước của một lượt chạy đã được ghi nhận. Từ phiên bản 0.4.13, workspace được chọn sẽ lọc các định nghĩa theo các target hiện tại của chúng và lọc các lượt chạy theo các target đã lưu tại thời điểm tiếp nhận. Một định nghĩa có target nằm trên nhiều stack sẽ xuất hiện trong từng workspace tương ứng. Một biên nhận cũ chỉ có project sẽ xuất hiện dưới mục **All stacks** của project đó. Từ một lượt chạy bị gián đoạn, hãy dùng **Inspect remote receipts** để kiểm tra target hoặc **Continue remaining steps** để tiếp tục phần công việc đã được rà soát.

### Truy vết {#traces}

`/traces` là trình xem dấu vết phân tán ở phạm vi hệ thống, được hỗ trợ bởi
`OmnitronTraces.queryTraces` và `OmnitronTraces.getServiceMap`. Cả hai RPC chạy
song song qua `Promise.allSettled` theo chu kỳ thăm dò 15 giây (kèm tùy chọn làm mới thủ công
qua nút trên thanh công cụ hoặc phím `R`), nhờ đó lỗi ở một endpoint sẽ hiển thị cảnh báo
mà không làm trống khung nhìn còn lại.

Lọc danh sách trace gần đây (tối đa 50 trace khớp điều kiện, phân trang qua
`AdminDataTable`) theo **Service**, **Operation** và **Min duration (ms)**, hoặc
đặt lại toàn bộ bộ lọc chỉ bằng một cú nhấp chuột. Mở rộng một hàng trace sẽ mở hệ thống phân cấp **SpanWaterfall**
hiển thị service, operation, thanh dòng thời gian tương đối,
thời lượng và nhãn trạng thái `ok` / `error` của từng span. Bên cạnh danh sách, **Service Map**
thống kê số lượt gọi từ nguồn tới đích, độ trễ trung bình và tỷ lệ phần trăm lỗi
(được làm nổi bật khi tỷ lệ lỗi vượt quá 5%).

### Các node {#nodes}

`/nodes` — danh mục các node trong fleet. Trên từng node:
- Trạng thái, hostname, dấu thời gian lần cuối được ghi nhận.
- Thanh uptime (90 ngày với các phân đoạn xanh lá/vàng/đỏ — được cung cấp bởi
  `getUptimeBar`).
- Thời gian kiểm tra sức khỏe được ghi nhận mới nhất sẽ tự làm mới cùng với trạng thái node, độc lập với quá trình tổng hợp lịch sử chậm hơn. Nếu việc đọc lịch sử không khả dụng, hệ thống sẽ giữ lại bằng chứng gần nhất và hiển thị cảnh báo.
- Kiểm tra kết nối SSH.
- Các thao tác trên từng node: drain, xóa, chỉnh sửa.
- Chỉnh sửa host, cổng SSH, người dùng hoặc phương thức xác thực của một node sẽ xóa mọi bản nháp thông tin xác thực SSH đã nhập và chặn **Save** cho đến khi một khóa trong danh sách hoặc mật khẩu được chọn rõ ràng cho đích mới; các khóa được phát hiện sẽ không bao giờ được tự động chọn. Đổi tên một node vẫn giữ nguyên thông tin xác thực đã lưu của nó. Thay thế một khóa đã mã hóa yêu cầu nhập cụm mật khẩu mới hoặc tích chọn rõ ràng tùy chọn xóa cụm mật khẩu đã lưu. Mất quyền truy cập khám phá khóa sẽ chỉ xóa các trường khóa và cụm mật khẩu.
- **Diagnose** báo cáo trạng thái tham gia cluster và các thao tác phía nhận được backend đó công bố. Bằng chứng tham gia bị thiếu từ một daemon cũ hơn sẽ được hiển thị là không xác định.

Trong **Nodes → Managed backend updates**, quản trị viên chọn bản dựng và
thứ tự máy chủ. **Stage from controller catalog** phân phối một runtime đóng gói khớp yêu cầu
tới từng máy chủ. Quá trình chuẩn bị trả về một liên kết ngay lập tức và hiển thị tiến trình
đánh giá đạt chuẩn. Hãy rà soát ứng viên, chủ sở hữu và đích khôi phục của từng máy chủ trước khi chọn
**Apply reviewed plan**. Người xem có thể mở lại biên nhận để xem những gì đã hoàn thành và
quá trình thực thi đã dừng ở đâu. Xem [bàn giao fleet](./backend-handoff.md#upgrade-a-fleet-of-managed-backends)
để biết cách dàn dựng artifact, các lệnh CLI và quy trình khôi phục.

### Sao lưu {#backups}

Mở **Infrastructure → Backups** (`/backups`, phạm vi hệ thống) để kiểm tra mức độ bao phủ sao lưu,
các bản ghi lưu trữ và biên nhận thao tác mà không thực hiện thay đổi trạng thái. Trang này
yêu cầu ít nhất một trong các quyền `OmnitronBackups.getBackupStatus`,
`OmnitronBackups.listBackups` hoặc `OmnitronBackups.listOperations`. Mỗi tab tự tải
độc lập khi mở với nút **Refresh** thủ công và ẩn các hàng trước đó
nếu lượt đọc thất bại:

- **Coverage** (`getBackupStatus`): cảnh báo tạm dừng tiếp nhận hoặc thao tác chưa được xác nhận,
  các lịch trình đã cấu hình (lần chạy tiếp theo, kết quả lần chạy gần nhất, số lượt thất bại, số lượng bị bỏ qua
  và bị loại trừ), các ngoại lệ theo lịch trình và mức độ bao phủ trên từng stack.
- **Archives** (`listBackups`): bảng có thể tìm kiếm theo nguồn gốc, cơ sở dữ liệu, bucket hoặc
  archive ID kèm ngày theo giờ UTC và kích thước, ghi chú rõ các nguồn gốc cũ chưa được ghi nhận
  và phạm vi nội dung đối tượng.
- **Operations** (`listOperations`): các biên nhận sao lưu/khôi phục đang chờ xử lý và đã được rà soát,
  bao gồm ID thao tác và các trạng thái `Reviewed · outcome still unknown`.

Các bản ghi lưu trữ và tên lịch trình được hiển thị lấy từ chỉ mục của controller; chúng
không xác minh khả năng kết nối tới đích hay chứng minh mức độ sẵn sàng khôi phục. Hãy sử dụng
[`omnitron backup`](./cli.md#backups) cho các thao tác thay đổi trạng thái và khôi phục vận hành.

### Dự án {#projects}

`/projects` là sổ đăng ký project ở phạm vi hệ thống, được làm mới mỗi 15 giây
trong khi tab đang hiển thị và được phản chiếu bởi bộ chuyển đổi workspace trên thanh tiêu đề. Mỗi
thẻ hiển thị tên hiển thị và định danh đăng ký của project, số lượng stack đang hoạt động so với
tổng số stack đã đăng ký (tách biệt nguồn cấu hình chính và nguồn cấu hình được import),
đường dẫn thư mục tuyệt đối, các stack đã bật và thời gian đã đăng ký; chọn
vào thẻ sẽ mở workspace của project đó.

Các thao tác khả dụng tuân theo các quyền `OmnitronProject`:

- **Create project** (`reviewProjectCreation` và `createProject`) — khởi tạo bộ khung một
  project mẫu đã được rà soát.
- **Add existing project** (`addProject`) — đăng ký một thư mục repository hiện có
  chứa cấu hình Omnitron (sau khi xem trước bằng
  `omnitron init --existing --check`).
- **Import stacks** (`importConfiguration`) — gắn các cấu hình stack trong thư mục con
  vào project đã chọn.
- **Project settings** (`updateProject`) — cập nhật đường dẫn repository đã đăng ký
  và liệt kê các cấu hình stack đã gắn.
- **Remove project** (`removeProject`) — hủy đăng ký project mà không
  xóa bất kỳ tệp nào trên đĩa. Thao tác gỡ bỏ vẫn bị vô hiệu hóa bất cứ khi nào
  `runningStacks > 0` cho đến khi toàn bộ các stack đang chạy trong project đó được dừng lại.

### Hệ thống {#system}

Mở `/system` để kiểm tra máy chủ đang chạy một daemon. **Host** chọn daemon đã kết nối hoặc một node mesh đã đăng ký khi vai trò của bạn cho phép đọc từ xa. Node và tab chi tiết đang chọn được lưu trong URL. Mỗi kết quả đo xác định máy chủ báo cáo, thời điểm thu thập và thời lượng. **Live** thăm dò dữ liệu mỗi năm giây trong khi tab đang hiển thị. Tạm dừng nó để so sánh các con số hoặc dùng **Refresh system snapshot** để lấy một lượt quan sát.

Trong Omnitron 0.4.15, **Inspect storage** mở các chỉ số phần cứng khi máy chủ được chọn báo lỗi. Trên tab **Storage**, trạng thái phần cứng và dung lượng hệ thống tệp vẫn hiển thị độc lập. Bạn có thể thấy có bao nhiêu thành viên mirror đang đồng bộ ngay cả khi hệ thống tệp vẫn còn nhiều dung lượng trống. Xem [Chẩn đoán sức khỏe mirror bị suy giảm](diagnostics.md#host-storage-health).

Controller yêu cầu node được chọn cung cấp snapshot của chính nó qua mesh đã xác thực. Cả hai đầu đều phải hỗ trợ lượt đọc này. Nếu một node cũ hơn từ chối thông tin xác thực mesh, trang sẽ nêu tên node và quyền cần kiểm tra. Người dùng có vai trò viewer có thể chọn một node. Thông tin xác thực của node chỉ có thể trả lời cho chính máy chủ của nó.

Tải CPU, bộ nhớ đã cam kết, điểm gắn kết đầy nhất và thông lượng mạng chia sẻ cùng một phần tóm tắt gọn. **Overview** bao gồm thời gian hoạt động của máy chủ và daemon, bộ nhớ tiến trình, bản dựng được báo cáo và tải theo từng lõi có thể mở rộng. **Storage** liệt kê tất cả các điểm gắn kết được báo cáo theo mức sử dụng kèm số byte khả dụng. **Network** liệt kê các giao diện mạng ngoài được báo cáo cùng cả hai họ địa chỉ IP và tốc độ liên kết. Trên các peer đã cập nhật, tốc độ sẽ tổng hợp các giao diện ngoài đang hoạt động ngay khi có mẫu dữ liệu. Các peer cũ hơn báo cáo theo phạm vi lấy mẫu mạng ban đầu của chúng.

Một snapshot không đầy đủ sẽ nêu tên từng bộ thu thập bị thiếu và lý do. Một peer không khả dụng vẫn giữ lại lượt quan sát cuối cùng của chính nó kèm cảnh báo. Chuyển đổi máy chủ sẽ xóa kết quả đọc trước đó. Một snapshot cũ hơn 15 giây sẽ bị đánh dấu là cũ. Đồng hồ từ xa chạy nhanh hơn quá 15 giây sẽ được báo cáo riêng. CLI và các agent có thể lấy cùng snapshot đó bằng lệnh `omnitron --json system --node <id>`.

### Trình tạo bảng điều khiển {#dashboard-builder}

Mở `/dashboard-builder`, chọn một bảng điều khiển, sau đó chọn **Edit layout**. **Add panel** cho phép bạn chọn số lượng ứng dụng và tổng tài nguyên, lịch sử CPU hoặc bộ nhớ được lưu giữ, lỗi và lượt khởi động lại, runtime của controller hoặc các cảnh báo đang kích hoạt. Đặt tiêu đề, chiều rộng và tùy chọn tên ứng dụng chính xác. Một panel ứng dụng sẽ đi theo project và stack đang được chọn. Các panel của controller xác định rõ phạm vi của chúng.

Sử dụng các tùy chọn của panel để chỉnh sửa, di chuyển lên trước hoặc ra sau, hoặc xóa panel đó. Các thao tác này hoạt động được bằng bàn phím. Các thẻ tự động sắp xếp lại thành một cột trên màn hình hẹp. Thao tác **Data** của biểu đồ sẽ mở các quan sát chính xác đứng sau nó. Biểu đồ lịch sử sử dụng các mẫu được lưu giữ cùng dấu thời gian gốc của chúng. Các mẫu bị thiếu sẽ để lại khoảng trống. Nguồn không khả dụng hoặc thiếu quyền sẽ hiển thị trên panel bị ảnh hưởng. Một yêu cầu lấy cảnh báo thất bại không thể biến thành số đếm bằng không.

Khi **Live** đang tạm dừng, việc chọn nguồn dữ liệu hoặc cửa sổ lịch sử khác sẽ đọc dữ liệu một lần. **Refresh** yêu cầu một lượt quan sát khác.

**Dashboard options → Settings** thay đổi tên, khoảng thời gian làm mới và cửa sổ lịch sử. **New dashboard** bắt đầu một bảng trống. **Duplicate** tạo một bố cục độc lập. **Export layout** và **Import layout** chuyển dữ liệu JSON có phiên bản giữa các trình duyệt. Quá trình nhập sẽ xác thực bố cục và tạo một bảng điều khiển riêng biệt. Các chỉnh sửa bố cục được lưu trong trình duyệt này. Nếu bộ nhớ lưu trữ từ chối ghi, hãy xuất bố cục phiên làm việc trước khi đóng. Tài liệu chứa các định nghĩa panel và bộ lọc. Các số liệu đo đạc và quyền hạn đến từ Console tiếp nhận.

### Cài đặt {#settings}

`/settings` sử dụng bốn tab Prism cho tài khoản đang đăng nhập và các tùy chọn cảnh báo cục bộ trên trình duyệt:

- **General** — hiển thị hồ sơ tài khoản hiện tại (tên người dùng, tên hiển thị,
  vai trò, user ID) cùng với thẻ **Backend runtime** (`BackendRuntimeCard`).
- **Security** — tự đổi mật khẩu, được xác thực phía client bằng
  `consolePasswordError` trước khi gọi `OmnitronAuth.changePassword`.
- **Sessions** — liệt kê các phiên đang hoạt động từ `OmnitronAuth.getActiveSessions`,
  đánh dấu phiên `current`, thu hồi từng phiên không phải phiên hiện tại qua
  `OmnitronAuth.signOut` và cung cấp nút **Revoke All Others** khi có nhiều hơn một
  phiên khác đang hoạt động.
- **Notifications** — các nút bật/tắt lưu cục bộ trên trình duyệt (`localStorage`) cho thông báo trên máy tính
  (yêu cầu quyền `Notification` của trình duyệt khi bật), cảnh báo âm thanh
  và ngưỡng mức độ nghiêm trọng tối thiểu (`ALERT_SEVERITIES`: `info`,
  `warning`, `critical`).

Lựa chọn giao diện (**Light**, **Dark**, **Use system theme**) nằm trong menu
**Account** trên thanh tiêu đề thay vì một tab riêng trong Settings.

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
token này bị xóa và gọi `OmnitronAuth.signOut({ sessionId })`. Các phương thức
`signIn`, `validateToken`, `validateSession`, `refreshSession` và `signOut` khai báo quyền truy cập giao vận ẩn danh. Các Session ID vẫn là thông tin xác thực dạng bearer; việc đăng xuất đã xác thực còn kiểm tra thêm quyền sở hữu.

## RBAC trong giao diện người dùng {#rbac-in-the-ui}

Ứng dụng web sử dụng ba vai trò người dùng của daemon (`viewer`, `operator`, `admin`) thông qua `OmnitronAccess.describe()`. Phản hồi được tạo từ các decorator RPC đang hoạt động và các quy tắc phân quyền. Không có ma trận vai trò nào được duy trì độc lập trên trình duyệt.

| Bề mặt | Hành vi |
| --- | --- |
| Điều hướng và các trang được bảo vệ | Chỉ hiển thị khi phương thức đọc tương ứng được cấp quyền (`/audit` yêu cầu cả `OmnitronAudit.available` và `OmnitronAudit.list`; `/pipelines` của dự án yêu cầu `OmnitronPipelines.listWorkspace`; `/backups` yêu cầu bất kỳ quyền đọc `OmnitronBackups` nào) |
| Điều khiển thay đổi dữ liệu và hộp thoại | Ẩn khi không có quyền năng RPC tương ứng |
| Truy cập (Access) | Hiển thị các quyền phương thức của tài khoản hiện tại; các điều khiển tài khoản quản trị viên yêu cầu quyền riêng của chúng |
| Không gian làm việc SSH | Chỉ dành cho quản trị viên, có kiểm tra phiên đang hoạt động và quyền sở hữu trên mọi thao tác |
| Cài đặt (Settings) | Tùy chọn tài khoản/phiên hiện tại và thay đổi mật khẩu |

`useAccess()` và `Can` sử dụng các quyền năng `service.method` có định kiểu; `AccessBoundary` sử dụng điểm vào xác thực chỉ bảo vệ của Prism. Nếu thiếu hoặc xác minh thất bại thì không cấp bất kỳ quyền nào. Daemon thực thi kiểm tra độc lập đối với mọi yêu cầu. Xem [Quyền truy cập Console](./access.md) để biết các giới hạn và điểm mở rộng.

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

Console sử dụng hai phương thức truyền tải cho một Netron API. Các lời gọi có định kiểu như `OmnitronLogs.queryLogs` và `OmnitronNodes.getKernelRollout` sử dụng truyền tải HTTP dưới `/netron/`. Các sự kiện đẩy sử dụng truyền tải WebSocket tại `/ws`. Trình duyệt xác thực peer Netron của mình và đăng ký nhận qua `OmnitronEvents`.

Ứng dụng web đăng ký thông qua một `DaemonWsClient` duy nhất
(`src/netron/ws-client.ts`) để cấp dữ liệu cho store thời gian thực dùng chung.
Thanh trạng thái duy trì một đăng ký xuyên suốt Console đã xác thực,
bao gồm cả khi truy cập trực tiếp vào Access, Files hoặc Terminal. Các đăng ký theo trang dùng chung
một kết nối; việc rời khỏi trang không làm ngắt kết nối của thanh trạng thái.

**Live** nghĩa là cả quá trình xác thực và đăng ký sự kiện đều đã thành công.
**Polling** nghĩa là cơ chế đẩy không khả dụng và việc thăm dò có giới hạn sẽ cung cấp các cập nhật.
Việc giải phóng consumer cuối cùng sẽ đặt lại trạng thái kết nối ngay lập tức; một trang đã kết nối
trước đó không thể để lại chỉ báo Live lỗi thời. Việc đăng xuất và các phiên bị thu hồi
sẽ đóng các đăng ký của chúng. Các quy tắc này áp dụng cho mọi vai trò được ủy quyền.

## Các chế độ biên dịch / chạy {#build--run-modes}

### Chế độ phát triển (Dev mode) {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Client RPC sử dụng một `baseUrl` tương đối, vì vậy máy chủ phát triển Vite
sẽ proxy daemon cho nó (xem `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP của daemon) và `/ws` → truyền tải Netron WebSocket
của daemon trên `:9802`. Daemon phải đang chạy sẵn
(`omnitron up`).

Máy chủ phát triển được đặt có chủ đích ở cổng `9810`, nằm ngoài dải `9800`–`9803`.
Trước đây nó từng yêu cầu cổng `9802` — cổng WebSocket của daemon — nên nó
không thể khởi động trong khi daemon mà nó cần giao tiếp đang chạy,
và proxy `/ws` của chính nó lại trỏ ngược về chính nó. Hãy đăng nhập bằng cùng tài khoản bạn dùng cho
bản dựng production — migration `001_initial_schema` tạo sẵn một người dùng
`admin` duy nhất với mật khẩu `admin` ở lần khởi động daemon đầu tiên, và
mật khẩu phải được đổi qua Settings → Security trước khi mở ra bên ngoài. Quá trình khởi động Console sẽ lùi về loopback trong khi tài khoản khởi tạo mặc định này vẫn đang được sử dụng. Một master sẽ từ chối đăng ký TCP/HTTP/WebSocket công khai cho đến khi kiểm tra thông tin xác thực khẳng định giá trị mặc định không còn được chấp nhận; nếu không thể kiểm tra thì việc công bố cũng bị từ chối.

### Bản dựng Production {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Gói đã biên dịch nằm trong `webapp/dist/`. Nó **không** được
daemon phục vụ trực tiếp — `omnitron webapp start` khởi chạy một
container `omnitron-nginx` gắn kết `dist/`, phục vụ trên
`:9800`, và reverse-proxy `/netron/*` tới trình lắng nghe HTTP của daemon
(`:9801`) và `/ws` tới truyền tải WebSocket của nó (`:9802`).

Một container nginx đang chạy có thể đọc trực tiếp thư mục này. Để xác thực
trong khi Console đang phục vụ lưu lượng truy cập, hãy sử dụng [bản dựng cô lập](#publishing-console-updates)
từ thư mục gốc của kho lưu trữ Omni. Thư mục đầu ra phải là thư mục mới.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Hãy kích hoạt đồng thời backend và frontend khi một thay đổi có bổ sung các dịch vụ RPC.
`OmnitronAccess` và `OmnitronTerminal` được đăng ký trong quá trình khởi động master;
việc sao chép tài nguyên trình duyệt không thể kích hoạt chúng. Hãy lên kế hoạch khởi động lại daemon xoay quanh
các workload được giám sát, xác minh các dịch vụ mới qua CLI, rồi mới chuyển đổi
các tài nguyên đang phục vụ. Giữ lại bản frontend trước đó để có thể khôi phục.

Trước khi khởi động lại, hãy ghi lại trạng thái của từng ứng dụng và trạng thái tiến trình con,
không chỉ riêng tổng số đang trực tuyến. Kiểm tra rằng các tệp thực thi native vẫn tồn tại,
đồ thị phụ thuộc đã cài đặt phân giải đúng thực thể Titan mong muốn, và
các kiểm tra runtime bất biến đều đạt. Các tiến trình chạy lâu có thể vẫn khỏe mạnh
ngay cả sau khi các phần phụ thuộc trên đĩa của chúng đã trở nên không tương thích với một lần khởi động mới.

Bảo toàn backend, frontend, cấu hình, bản chụp cơ sở dữ liệu nhất quán,
các lockfile và các artifact phụ thuộc thực tế trước đó. Chỉ riêng một bản sửa đổi mã nguồn hay một
tệp kê khai hàm băm không thể tái tạo lại một runtime được liên kết phát triển chưa lưu trữ.
Không thay thế mã băm toàn vẹn cũ của một thử nghiệm để tiếp nhận các phụ thuộc mới;
hãy đăng ký một phần tiếp nối riêng biệt và giữ lại các kết quả trước đó của nó.

Sau khi kích hoạt, hãy xác minh các quyền hiệu lực bằng `omnitron access show`,
so sánh mọi tiến trình đang chạy trước đó với đường cơ sở, và kiểm tra tình trạng sức khỏe
ứng dụng bên cạnh trạng thái tiến trình. Kiểm thử các chế độ xem admin, operator và viewer,
thao tác thu hồi phiên và một kết nối SSH được xác minh độc lập. Xác minh rằng
các thay đổi về độ tin cậy và các sự kiện vòng đời terminal xuất hiện trong Audit. Xóa các tài khoản
thử nghiệm tạm thời và đóng các shell thử nghiệm sau khi xác minh.

### Mở ứng dụng web {#open-the-webapp}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron webapp build` | Biên dịch gói (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Khởi động container `omnitron-nginx` phục vụ tệp tĩnh + cổng kết nối (`-f`/`--force` tạo lại container) |
| `omnitron webapp stop` | Dừng và xóa container nginx |
| `omnitron webapp status` | Báo cáo liệu container console có đang chạy / khỏe mạnh hay không |
| `omnitron webapp open` | Mở ứng dụng web đang chạy trong trình duyệt hệ thống (khởi động trước nếu đang dừng) |

Tất cả các lệnh vòng đời Console đều hỗ trợ `--json` với một kết quả có cấu trúc và
không kèm văn bản tiến độ. Một bước tiếp theo bị lỗi sau khi khởi động thành công được báo cáo là
`outcome: "applied"`, thay vì ngụ ý rằng Console đã bị dừng lại.
Sử dụng `omnitron --json webapp status` để kiểm tra trạng thái container quan sát được;
xem [Đầu ra CLI và kết quả vòng đời](./cli.md#webapp-console-ui).


## Trình chuyển đổi dự án {#project-switcher}

Phần đầu trang hiển thị không gian làm việc được đặt tên bởi URL hiện tại. Sử dụng menu không gian làm việc để truy cập lại một dự án. Mở một liên kết tới dự án khác sẽ đưa bạn tới chủ sở hữu của tài nguyên đó, ngay cả trong một tab mới. Nút Quay lại của trình duyệt sẽ trở về địa chỉ trước đó cùng bộ lọc stack của nó.

## Dữ liệu trống và không khả dụng {#empty--error-states}

Một danh mục hoàn chỉnh nhưng có không mục nào sẽ hiển thị trạng thái trống. Lỗi đọc ban đầu
sẽ hiển thị lỗi và hành động thử lại. Khi việc làm mới thất bại sau một
lần thành công trước đó, các trang giữ lại dữ liệu quan sát cuối cùng sẽ gắn nhãn là đã cũ (stale).
Việc bị từ chối truy cập sẽ xóa các giá trị đọc được bảo vệ trong khung nhìn bị ảnh hưởng. Phản hồi đến muộn
từ khung nhìn trước không thể điền lại vào nó. Hãy kiểm tra không gian làm việc hiện tại
và quyền hạn trước khi thử lại.

## Đặc điểm hiệu năng {#performance-characteristics}

- **Tách mã (Code-splitting)** — mỗi trang đều được tải lười bằng `React.lazy`.
- **HMR** — Vite + SWC; tức thì trong môi trường phát triển.
- **Thăm dò + đẩy (Polling + push)** — các trang thăm dò daemon theo định kỳ và
  store thời gian thực `zustand` dùng chung sẽ áp dụng các sự kiện được đẩy; không có
  tầng bộ nhớ đệm TanStack/React Query.
- **WebSocket** cho các bên đăng ký `OmnitronEvents` — một
  socket `DaemonWsClient` cho mỗi tab.

## Thêm trang mới {#adding-a-new-page}

1. Đặt trang trong `src/pages/` và đăng ký route tải lười của nó trong `src/routes/index.tsx`.
2. Khai báo phạm vi hệ thống hoặc dự án của trang, các quyền RPC bắt buộc và hỗ trợ bộ lọc stack trong `src/routes/navigation.tsx`. Thanh bên, bảng lệnh và trình bảo vệ route đều đọc cùng một định nghĩa này. Sử dụng trình tạo URL không gian làm việc dùng chung cho các liên kết đến tài nguyên.
3. Đọc dữ liệu thông qua dịch vụ Netron có định kiểu trong `src/netron/client.ts`. Tái sử dụng danh mục dùng chung cho dữ liệu dự án và `usePolledResource` cho các giá trị đọc được làm mới độc lập.
4. Kiểm thử việc truy cập trực tiếp, thay đổi không gian làm việc và vai trò có ít đặc quyền nhất có thể sử dụng trang.

## Các phản mẫu cần tránh {#anti-patterns}

- **Lưu trữ bí mật trong `localStorage`.** Chỉ sử dụng token xác thực;
  đối với các bí mật thực sự, `OmnitronSecrets` của daemon mới là nơi
  phù hợp.
- **Thăm dò (polling) thay vì đăng ký (subscribing).** Khi `OmnitronEvents`
  đã phát ra thay đổi, hãy sử dụng nó — điều này giúp daemon tiết kiệm rất nhiều
  lượt gọi RPC qua lại.
- **Bỏ qua `AuthGuard`.** Mọi route được bảo vệ đều phải nằm
  bên dưới wrapper `<AuthGuard>`; việc kiểm tra xác thực tùy biến trên từng trang
  rất dễ bị lệch chuẩn.
- **Gọi trực tiếp daemon bằng `fetch`.** Hãy sử dụng các proxy dịch vụ
  có định kiểu từ `src/netron/client.ts` — chúng mang theo
  bearer token và cung cấp cho bạn kiểu dữ liệu đầu-cuối từ các DTO của daemon.

## Quản trị SSH và vai trò {#ssh-and-role-administration}

[Không gian làm việc SSH](./terminal.md) cung cấp các tab terminal độc lập, chế độ xem chia đôi, tìm kiếm, xem lại nội dung dán và vòng đời CLI/backend dùng chung thông qua Xec. Nó được tải lười và vẫn giữ nguyên trạng thái gắn kết xuyên suốt quá trình điều hướng sau lần sử dụng đầu tiên.

[Truy cập](./access.md) hiển thị chính sách của daemon đang chạy cho mọi vai trò người dùng. Quản trị viên có thể tạo tài khoản, thay đổi vai trò và thu hồi phiên. Các thay đổi tài khoản và các dòng nhật ký kiểm toán tương ứng được commit cùng nhau; các truy vấn danh mục tài khoản không bao giờ trả về mã băm mật khẩu hay bí mật xác thực hai yếu tố.

## Điều hướng gọn nhẹ và cuộn trang {#compact-navigation-and-scrolling}

Các trang Console sử dụng một đường dẫn breadcrumb duy nhất để xác định vị trí và điều hướng. Một tiêu đề cấp một ẩn và tiêu đề tab trình duyệt giữ lại tên trang nhằm hỗ trợ khả năng truy cập. Các mục breadcrumb cha sử dụng định tuyến phía client, do đó việc điều hướng giữa các phần vẫn giữ nguyên các workspace đã gắn và các phiên SSH của chúng. Các hành động của trang vẫn nằm bên cạnh đường dẫn; các tiêu đề nội dung vẫn định danh cho các thẻ và tiểu mục.

Mục thanh bên đang hoạt động xác định phần sở hữu tài nguyên đang mở. Các breadcrumb cha liên kết tới các danh mục tài nguyên mà người vận hành có quyền đọc. Nút Quay lại của trình duyệt khôi phục trang giới thiệu cùng với workspace và bộ lọc ban đầu của nó.

Khung ứng dụng chiếm toàn bộ khung nhìn khả dụng. Phần đầu trang, thanh điều hướng và thanh trạng thái nằm cố định trong cửa sổ, trong khi các trang thông thường cuộn trong vùng nội dung chính. Các khung SSH và khung vẽ topology tự quản lý việc cuộn bên trong. Thanh trạng thái sẽ ẩn dần các chi tiết phụ trên màn hình hẹp nhưng vẫn giữ lại trạng thái kết nối và tình trạng ứng dụng. Các token giao diện Prism cung cấp màu nền, chữ, con trỏ và vùng chọn cho terminal.


### Phản hồi cho các thao tác {#feedback-for-operations}

Tác vụ do người dùng kích hoạt phản hồi ngay lập tức tại điểm thao tác. Thành phần dùng chung
`OperationStatus` của Console hiển thị tên thao tác, ngữ cảnh liên quan và thời gian chờ
đã trôi qua; các nút tải của MUI ngăn việc gửi lặp lại. Sau mười giây, trạng thái sẽ nêu
rõ rằng hệ thống vẫn đang chờ xác nhận. Đây là các chỉ báo chờ, không phải ước tính tiến độ.
Trình đọc màn hình nhận trạng thái thao tác mà không đọc cập nhật mỗi giây; các tùy chọn
giảm chuyển động được tôn trọng.

Việc kết nối/đóng SSH, mở và lưu tệp, điều khiển truyền tải, thay đổi tài khoản và vai trò,
nhập stack, đọc/lập kế hoạch/thay đổi topology, lưu định nghĩa tự động hóa, dọn dẹp bản phát
hành và làm mới node thủ công đều sử dụng cơ chế phản hồi này. Lỗi được giữ lại trong hộp
thoại hoặc workspace nơi thao tác được yêu cầu. Các thao tác thay đổi trạng thái không được
tự động thử lại. Thời gian chờ yêu cầu hết hạn không được mô tả như bằng chứng cho thấy thao
tác từ xa đã thất bại hoặc bị hủy.

Trong quá trình làm mới nền, chế độ xem được cấp quyền hiện tại có thể giữ lại kết quả đọc
thành công gần nhất. Một lần làm mới tường minh sẽ hiển thị trạng thái chờ riêng. Các lượt
truyền tải giữ lại tiến độ byte/tệp từ daemon; một lượt tải lên đang chờ công bố không đồng
nghĩa với việc đã hoàn tất chỉ vì toàn bộ byte đã được truyền đi.

Hợp đồng thiết kế cho mọi hành động mới đều giống nhau: xác nhận tiếp nhận ngay lập tức,
trạng thái chờ trung thực, kết quả được xác nhận hoặc lỗi có hướng xử lý rõ ràng, và chi
tiết khi cần. Giữ phản hồi chính bên cạnh nút điều khiển khởi tạo; tránh lặp lại biểu ngữ
và hộp thoại. Trạng thái hoàn tất chưa xác định là một trạng thái riêng biệt, tuyệt đối không
phải là thành công hay một tỷ lệ phần trăm bịa đặt. Tiêu điểm bàn phím và thông báo trạng
thái hỗ trợ khả năng truy cập là một phần của hành động, không phải một chế độ tương tác
bổ sung.

CLI và các agent phải nhận được cùng các nhóm kết quả và ID chẩn đoán như Console. Trong
HTTP RPC, các mã lỗi số ổn định phân biệt giữa từ chối truy cập (403), mất danh tính (401),
xung đột (409) và thẩm quyền không khả dụng (503). Cả vòng xoay chờ lẫn chuỗi lỗi tiếng Anh
đều không phải là hợp đồng cho tự động hóa.

### Đọc một sự kiện log đã mở rộng {#reading-an-expanded-log-event}

Một sự kiện được mở rộng tiếp nối hàng đã chọn trên cùng một bề mặt, với dải màu nhấn hẹp
theo mức độ và ngữ cảnh được căn chỉnh, ngăn cách bởi các đường phân cách mảnh. Thông điệp
nhiều dòng giữ nguyên ngắt dòng và các token dài tự xuống dòng trong khung nhìn. Trên cửa sổ
hẹp, thông điệp được chuyển xuống dưới thời gian, ứng dụng và mức độ, còn các trường siêu dữ
liệu xếp chồng lên nhau.

Nhấn **Enter** hoặc **Space** trên hàng để mở rộng. Nhấn **Escape** để thu gọn sự kiện và
trả tiêu điểm về nút đóng mở. Các trường ứng dụng, thời gian sự kiện và thời gian thu thập,
luồng nguồn, trace và nhãn vẫn đọc được mà không cần mở thẻ JSON. **Raw event** hiển thị bản
ghi gốc đầy đủ, bao gồm thứ tự thu thập và siêu dữ liệu tiếp nhận. **Copy JSON** sao chép bản
ghi đó và báo lỗi bảng nhớ tạm kèm giải pháp dự phòng là văn bản có thể chọn.

### Bảng, bộ lọc và lớp phủ {#tables-filters-and-overlays}

Thành phần dùng chung `Table` và `AdminDataTable` của Prism gói gọn việc cuộn ngang bên
trong `TableViewport`. Đặt tiêu điểm vào một vùng bảng có tên để cuộn bằng bàn phím; các
hàng có `onRowClick` cũng chấp nhận Enter và Space mà không chặn các liên kết hay nút lồng
bên trong. Phân trang nằm ngoài vùng hàng cuộn và tự sắp xếp lại khi vùng chứa bị hẹp.
`maxHeight` giới hạn phần các hàng, không giới hạn phần phân trang. Console cấp cho các bảng
vận hành rộng một chiều rộng tối thiểu dễ đọc thay vì nén các cột vào vừa cửa sổ.

Audit là lịch sử chỉ dành cho quản trị viên ghi lại các hành động của control-plane trên
toàn bộ các dự án; bộ chọn workspace không thu hẹp phạm vi này. Các bộ lọc tài nguyên, hành
động và tác nhân được tách biệt rõ ràng. Mỗi hàng hiển thị dấu thời gian gọn, hành động, kết
quả và tác nhân. Mở rộng hàng bằng cách nhấp chuột, nhấn Enter hoặc Space để đọc thời gian
chính xác, tài nguyên, nguồn gốc và chi tiết có cấu trúc thông qua cùng bộ kết xuất trường
như log ứng dụng. Nhấn Escape để thu gọn phần chi tiết. Các định danh dài tự xuống dòng trong
phạm vi hàng.

Huy hiệu tác nhân giữ nguyên sự phân biệt giữa **Local client** (`omnitron-local`, CLI hoặc
MCP được chấp nhận qua Unix socket riêng), **System** (hành động của chính daemon), **Service**
(một chủ thể control-plane khác) và **User** (một tài khoản Console). Danh tính đầy đủ được
lưu trữ vẫn có sẵn trong phần chi tiết; huy hiệu không tự tạo tên người dùng hay gộp các chủ
thể riêng biệt.

**Load older** đóng băng trang đang hiển thị và lần theo ID của mục cuối cùng. Máy chủ sắp
xếp các dấu thời gian trùng nhau theo ID và so sánh dấu thời gian bên trong PostgreSQL, nhờ
đó độ chính xác dấu thời gian thấp hơn của JavaScript không thể làm bỏ sót bản ghi. **Resume**
hoặc **Refresh** quay lại trang mới nhất. Con trỏ đã bị xóa yêu cầu làm mới lại; lịch sử
không khả dụng không được thể hiện như một nhật ký trống bình thường. Chi tiết có cấu trúc
được giới hạn kích thước và thông tin xác thực được che giấu ở cả lúc ghi lẫn lúc đọc, bao
gồm cả các mảng lồng nhau từ các bản ghi cũ hơn. Các trình giữ chỗ `[object]` trong lịch sử
không thể khôi phục thông tin chưa từng được lưu.

Access sử dụng menu hành động tài khoản gọn nhẹ, bảng tham chiếu vai trò có thể thu gọn và ô
tìm kiếm quyền có thể xóa nhanh với trạng thái không có kết quả rõ ràng. Quyền hạn vẫn tiếp
tục đến từ daemon; việc sắp xếp lại giao diện không làm thay đổi chính sách.

Biểu mẫu và menu kế thừa các ghi đè MUI của Prism. Hộp thoại lấp đầy các khung nhìn nhỏ bằng
`100dvh`; nội dung của chúng cuộn trong khi các nút hành động vẫn dễ tiếp cận. Nhãn menu dài
tự xuống dòng, các cặp biểu mẫu xếp chồng trên cửa sổ nhỏ, và các hành động tài khoản phụ
trả tiêu điểm bàn phím về nút kích hoạt khi đóng. Mở hộp thoại xác nhận để xem xét thao tác;
chỉ riêng việc mở menu hoặc biểu mẫu không thực thi thao tác đó.

Việc chọn workspace sử dụng cùng menu MUI và khoảng cách Prism như các hành động trên hàng,
điều khiển Select và menu ngữ cảnh. Các nhóm menu có khoảng cách đường phân cách đối xứng,
và menu cuộn trong khung nhìn như một vùng điều hướng bàn phím duy nhất. Các phím mũi tên di
chuyển giữa các mục; Home/End đi tới hai đầu danh sách. **Add project** mở biểu mẫu đăng ký
hiện có và chỉ được cung cấp khi có quyền `OmnitronProject.addProject`; việc mở biểu mẫu
không đăng ký bất kỳ thứ gì.

Chạy toàn bộ kiểm thử Console bằng lệnh `pnpm --dir apps/omnitron/webapp test`. Lệnh này
bao gồm cả `test/webapp` và các bài kiểm thử đặt cùng chỗ trong `webapp/src` sử dụng cùng
các bí danh như bộ kiểm thử của gói, bao gồm cả các điểm kết nối node topology thực tế.

Console truyền `omnitronTheme` dùng chung từ Prism vào `PrismProvider`. Giao diện này cung cấp các bề mặt sáng và tối, hình học thành phần và các trạng thái tương tác.

## Workspace tự động hóa {#automation-workspace}

Quản trị viên sử dụng **Pipelines** để chỉnh sửa các phụ thuộc tác vụ, chọn mục tiêu thực thi và rà soát định nghĩa chính xác trước khi bắt đầu một lượt chạy. Mở một lượt chạy đã ghi lại để kiểm tra các bước và đầu ra của nó. [Thực thi và khôi phục Pipeline](./automation.md)

**Flows** kết nối các nguồn, quyết định và đầu ra. Quản trị viên có thể kiểm thử một sự kiện mẫu và kiểm tra tác động dự kiến trước khi kích hoạt đồ thị trong workspace đã chọn. [Xây dựng luồng sự kiện](./flows.md)

**Agent Studio** kết nối người vận hành với một nhóm thông qua các trình kết nối đăng ký cục bộ. Trong workspace hệ thống, một phiên hỏi đáp có thể đề xuất mẫu khởi tạo dự án. Trong workspace dự án, cuộc hội thoại thuộc về dự án đó và có thể được giới hạn trong một stack. Người vận hành rà soát đề xuất. Việc tạo tệp và triển khai sử dụng quyền hạn và quy trình xét duyệt của các dịch vụ tương ứng. [Dùng thử Agent Studio](./studio.md#try-agent-studio)

## Cấu hình theo dõi {#watch-configuration}

Việc bật lại chế độ theo dõi sử dụng cấu hình khởi động hoặc tải lại được chấp nhận gần nhất của daemon, bao gồm cả cấu hình được chọn từ một dự án đã đăng ký. Hệ thống không tự dò tìm lại một cấu hình không liên quan từ thư mục làm việc của bên gọi. Các trình theo dõi bản dựng cho ứng dụng đã đăng ký xuất hiện trong cùng trạng thái theo dõi với các trình theo dõi tệp cổ điển.

Việc đọc định nghĩa, dựng bản đầu tiên và dựng lại khi theo dõi phân giải nhãn nguồn trình
biên dịch và thông tin chẩn đoán tương đối theo điểm vào nguồn. Chúng không phụ thuộc vào
thư mục làm việc của tiến trình controller. Mã nguồn gói trong workspace được biên dịch theo
cùng chính sách phân giải; các gói đã cài đặt giữ nguyên danh tính phụ thuộc runtime của chúng.


## Workspace tệp {#file-workspace}

[Files](./files.md) cung cấp hai vị trí node độc lập theo tab, trình chỉnh sửa văn bản có kiểm tra phiên bản và sao chép bền vững giữa các node. Các tab và khung nhìn bảng của Prism dùng chung khung Console; CodeMirror chỉ tải khi một tài liệu được mở. Cửa sổ hẹp giữ lại cả hai bảng điều khiển sau công tắc chuyển đổi A/B. Đường dẫn xuất mặc định là `/`, bị giới hạn bởi quyền quản trị viên và tài khoản hệ điều hành của daemon; cấu hình node có thể giới hạn thư mục gốc, đặt ở chế độ chỉ đọc hoặc vô hiệu hóa truy cập. Việc chọn một thư mục sẽ hiển thị rõ ràng các chế độ tệp lưu trữ và đóng gói-khôi phục, với các định dạng được dò trên những node đã chọn. Tiến độ truyền tải phân biệt rõ giữa ảnh chụp nhanh, mã hóa, byte mạng, khôi phục và công bố chưa hoàn tất; các lỗi dọn dẹp giữ lại một hành động thử lại riêng biệt.


## Hợp đồng API dùng chung {#shared-api-contracts}

Console và CLI dùng chung các hợp đồng truyền tải được xuất bởi `@omnitron-dev/omnitron/dto/services`. Phạm vi sao lưu, truy vấn kiểm toán, tình trạng node, tiến độ triển khai cuốn chiếu và tiến độ dựng bản phát hành được khai báo ở lớp DTO chung; các phần triển khai daemon sử dụng cùng các định nghĩa đó. Các bản xuất kiểu dịch vụ hiện có vẫn khả dụng để tương thích. Việc kiểm tra kiểu của Console không tải các phần triển khai daemon, cơ sở dữ liệu hay dịch vụ, và một bài kiểm thử hồi quy đồ thị trình biên dịch đảm bảo ranh giới đó.

## Phát hành bản cập nhật Console {#publishing-console-updates}

Từ bản checkout mã nguồn, `pnpm --filter @omnitron/console build` kiểm tra kiểu và build vào một thư mục tạm trước khi phát hành. `omnitron webapp build` sử dụng cùng đường dẫn đó. Quá trình này không bao giờ để Vite xóa trống thư mục mà nginx đang phục vụ.

Các tài nguyên đã băm được đưa vào trước khi tệp HTML mới được thay thế nguyên tử, trong khi thư mục được gắn kết vẫn giữ nguyên tại chỗ. Các URL hiện có không thể thay đổi nội dung byte của chúng. Trình phát hành giữ lại ít nhất ba thế hệ và thời gian ân hạn bảy ngày; quá trình dọn dẹp chỉ xóa các tệp được ghi nhận trong sổ cái phát hành có nội dung byte không đổi. Nó không bao giờ xóa các tệp không liên quan. Sổ cái và khóa ghi độc quyền nằm cạnh `dist`, bên ngoài thư mục gốc web. Một trình phát hành bị dừng đột ngột sẽ để lại khóa kèm PID để kiểm tra; hãy xác minh tiến trình đã dừng trước khi xóa khóa đó.

Trình đóng băng runtime sẽ từ chối gói có chứa thư mục `webapp` nhưng không có `webapp/dist/index.html`. Hãy đưa đầy đủ bản Console đã build sẵn vào trước khi đóng băng; một gói headless có chủ đích sẽ bỏ qua hoàn toàn thư mục `webapp`. Không bao giờ chỉnh sửa một runtime đã niêm phong để thêm các tài nguyên bị thiếu: hãy chuẩn bị một artifact hoàn chỉnh, xác minh nó, sau đó kích hoạt thông qua quy trình [chuyển giao backend](./backend-handoff.md) và đối soát container Console bằng `omnitron webapp start`.

Chỉ các phản hồi tài nguyên thành công mới được lưu vào bộ nhớ đệm: các URL băm theo nội dung là bất biến; các tài nguyên không băm yêu cầu xác thực lại sau một giờ. Các phản hồi lỗi, bao gồm cả các chunk bị thiếu (404), sử dụng `Cache-Control: no-store`. Điều này ngăn tình trạng tệp bị thiếu tạm thời khiến trình duyệt bị kẹt ở một route lỗi sau khi khôi phục. Các trình duyệt đã lưu bộ nhớ đệm những lỗi như vậy từ các phiên bản cũ hơn có thể cần tải lại cứng.

Một tab đang mở vẫn giữ nguyên bản build đã tải của nó. Console so sánh build ID của mình với phiên bản trong `/console-version.json` thông qua [trình giám sát cập nhật Prism](../frontend/prism/components.md#update-notices). Có hai thông báo cung cấp nút **Tải lại** vì những lý do khác nhau.

- **Có bản cập nhật Console.** Máy chủ đã báo cáo một build ID khác.
- **Không thể tải trang này.** Một tài nguyên không tải được. Hãy kiểm tra kết nối trước khi cho rằng đã có bản build mới.

Một route bị lỗi vẫn giữ nguyên các trình soạn thảo và terminal đang mở ở trạng thái được gắn kết. Hãy lưu bản nháp và kiểm tra mọi thao tác đang chờ xử lý trước khi chọn **Tải lại**. Cơ chế bảo vệ thay đổi chưa lưu của trình soạn thảo tệp cũng áp dụng cho thao tác tải lại chủ động. Console không tự động làm mới trang hoặc lặp lại lệnh.

Từ thư mục gốc mã nguồn Omni, sử dụng `pnpm exec xec build-console --out-dir` với một thư mục đích mới để kiểm tra, đóng gói và đóng dấu cho một bản ứng viên. Để phát hành từ một bản checkout đã được rà soát, hãy chạy lệnh sau. Lệnh này sẽ build lại và cập nhật `webapp/dist` của bản checkout đó.

```bash
pnpm exec xec build-console
```

Hãy giữ lại bản checkout đã rà soát trước đó, tệp khóa và các tài nguyên để phục vụ khôi phục. Bản cập nhật chỉ dành cho Console không khởi động lại daemon, các ứng dụng hay các worker thử nghiệm. Việc cập nhật mã backend vẫn là một [thao tác bảo trì daemon](./daemon.md#updating-a-source-runtime) riêng biệt.

Console cấu hình engine biểu đồ mà Prism sử dụng với các trình kết xuất đường/vùng và cột, chú giải, tương tác bàn phím, thanh công cụ, tính năng xuất và chú thích. Các thành phần sử dụng Prism khác vẫn giữ engine mặc định của chúng. Hãy thêm các phần nhập biểu đồ bổ sung vào tệp `src/charts.ts` của Console khi đưa vào một loại biểu đồ khác. Các chunk MUI/Emotion bảo toàn thứ tự khởi tạo của mã nguồn; hãy kiểm thử ứng dụng đã build trên trình duyệt sau khi thay đổi quy tắc chia chunk, chứ không chỉ dựa vào mã thoát thành công của trình đóng gói.

Bộ kiểm thử hồi quy của trình phát hành bao gồm các kịch bản thay thế HTML bị gián đoạn, tài nguyên của tab đang mở sẵn, xung đột URL bất biến và lưu giữ có giới hạn. Chạy bộ kiểm thử này bằng `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Độ phủ lịch sử trong chẩn đoán node {#historical-coverage-in-node-diagnostics}

Chỉ số sao chép tách biệt hàng đợi hiện tại đang khỏe mạnh khỏi độ phủ trước khi có biên nhận bền vững. Mở rộng mục **Lịch sử trước biên nhận · độ phủ và khoảng trống** để xem từng dải nguồn đã kiểm tra, số hàng đã kiểm tra/kỳ vọng, các bản ghi hiện có và đã khôi phục, thời điểm xác minh, độ chính xác được lưu giữ và phần lịch sử trước đó không khả dụng. Phần này sử dụng cùng bằng chứng như `omnitron node check`; xem [quy trình khôi phục](./cluster.md#history-before-delivery-receipts).

Khi một lần khôi phục đã được rà soát lấp đầy một khoảng trống đã biết, phần hiển thị chi tiết sẽ cho thấy giải thích, thời điểm xác minh và nguồn bằng chứng riêng biệt. Kết quả kiểm tra ban đầu vẫn được giữ lại; không có cảnh báo chưa được giải quyết nào bị xóa chỉ nhờ chỉ số hàng đợi hiện tại thành công.


### Theo dõi nhật ký trực tiếp và lịch sử đầy đủ {#live-log-tail-and-complete-history}

Thẻ ứng dụng bắt đầu với tối đa 200 mục nhật ký. Khi có con trỏ, luồng theo dõi trực tiếp sẽ thăm dò theo chu kỳ hai giây với cửa sổ giới hạn tối đa 50 sự kiện khớp mỗi lần thăm dò và giữ lại tối đa 2.000 hàng trong trình duyệt. Một cửa sổ bị lấp đầy sẽ được đánh dấu rõ ràng: một đợt tăng đột biến có thể vượt quá những gì luồng theo dõi trực tiếp hiển thị. Hãy sử dụng khoảng thời gian lịch sử và phân trang để xem toàn bộ bản ghi cơ sở dữ liệu được lưu giữ, bao gồm cả các sự kiện đến muộn có dấu thời gian nguồn sớm hơn. Các chỉ báo ghi nhận thu thập/nhật ký và xác nhận cơ sở dữ liệu mô tả khả năng lưu trữ bền vững độc lập với khung hiển thị giới hạn này. Chỉ báo nạp dữ liệu khỏe mạnh không có nghĩa là mọi hàng đã lưu đều đang hiển thị trên màn hình.


### Bản phát hành và các triển khai hiện tại {#releases-and-current-deployments}

Chế độ xem **Trạng thái triển khai** trên trang Bản phát hành và chi tiết stack kết hợp danh mục dự án hiện có với lịch sử triển khai. Nó hiển thị số lượng ứng dụng đang chạy/đã cấu hình thực tế của từng stack và khả năng kết nối tới node. Lần triển khai được ghi nhận gần nhất được gắn ngày và liên kết riêng. Số lượng artifact được lưu trữ của controller sử dụng bộ lọc dự án đang chọn. Việc build một artifact không khởi động stack.

**History: test** là một nhãn lịch sử trung lập. **Git: no remote branch** mô tả một quan sát về hệ thống quản lý mã nguồn tại thời điểm build, không phải một triển khai cục bộ. Các tiến trình không chứng thực bản phát hành hiện tại của chúng sẽ hiển thị **Current release not reported**. Các lượt đọc lỗi và node không thể truy cập vẫn ở trạng thái không xác định. Các lượt làm mới danh mục tái sử dụng kho lưu trữ workspace dùng chung; việc chuyển đổi dự án sẽ loại bỏ các phản hồi đến muộn từ workspace cũ.

Các biên nhận khởi chạy đã xác minh xuất hiện tách biệt với lịch sử triển khai, kèm độ phủ theo từng node và lý do cụ thể cho bằng chứng bị thiếu hoặc xung đột. **Kiểm tra tệp đã cài đặt** bắt đầu một phép so sánh chỉ đọc tường minh với các bản lưu trữ được giữ lại. Thao tác này hiển thị tiến độ và giữ kết quả có gắn dấu thời gian tách biệt với danh tính khởi chạy: các tệp đã cài đặt bị chỉnh sửa, các bản phát hành nền mơ hồ và các backend node không được hỗ trợ sẽ không trở thành một bản phát hành đang chạy đã được xác minh. Các điểm vào khớp nhau được gắn nhãn là kiểm tra một phần, không phải tính toàn vẹn toàn bộ cài đặt.

`omnitron release status <project>` sử dụng cùng mô hình đọc đó; thêm `--inspect-installed` để thực hiện phép so sánh trên đĩa theo yêu cầu tương tự. Xem [Bản phát hành và xác minh](./releases.md#understand-what-is-built-and-what-is-running) để biết ranh giới bằng chứng, định dạng JSON và mã thoát.

## Xem thêm {#see-also}

- [CLI](./cli.md) — cùng giao diện vận hành đó từ terminal
- [Tham chiếu dịch vụ](./services-reference.md) — mọi RPC mà ứng dụng web sử dụng
- [Kiến trúc](./architecture.md) — vị trí của ứng dụng web trong hệ thống
- [Prism](../frontend/prism/index.md) — cung cấp RPC client `@omnitron-dev/prism/netron` mà ứng dụng web sử dụng, cùng các thành phần UI chọn lọc (phần lớn UI sử dụng MUI)
- [netron-browser](../frontend/netron/browser.md) — tầng truyền tải RPC trên trình duyệt làm nền tảng cho netron client của Prism
