---
sidebar_position: 11
id: "vi/omnitron/console"
slug: "/vi/docs/omnitron/console"
title: "Bảng điều khiển web"
description: "Tìm đúng ứng dụng, đọc kết hợp trạng thái sẵn sàng và chỉ số đo lường, đồng thời đối chiếu chế độ xem trên Console với lệnh kiểm tra chỉ đọc qua CLI."
locale: "vi"
canonicalId: "omnitron/console"
canonicalSha256: "4e9cc27616ecb443"
---

# Bảng điều khiển web {#web-console}

Console giúp bạn trả lời hai câu hỏi khác nhau. **Tiến trình có đang trực tuyến không?**
Hãy kiểm tra thực thể (instance) và thế hệ (generation) của nó. **Nó có thể phục vụ lưu lượng truy cập không?** Hãy kiểm tra
các bước kiểm tra tính sẵn sàng (readiness check) của ứng dụng cùng kết quả quan sát gần nhất.

Trên bản cài đặt do bạn vận hành, hãy chạy `omnitron webapp status` trước tiên. Khi
Console đang chạy, mở URL trong báo cáo đó và đăng nhập. Lệnh tắt
`omnitron webapp open` cũng có thể khởi động một phiên Console tạm thời nếu nó đang dừng.
Hãy dùng lệnh status cho một phép kiểm tra chỉ đọc.

Hướng dẫn này bám theo [Console 0.4.40](https://github.com/omnitron-dev/omni/tree/v0.4.40/apps/omnitron/webapp).
Nó sử dụng cùng các dịch vụ Netron RPC như CLI. Không gian làm việc (workspace) được chọn
và quyền hạn của bạn sẽ quyết định dữ liệu và hành động nào khả dụng.

## Đọc cảnh báo {#read-a-warning}

Các ảnh chụp màn hình sử dụng dữ liệu mẫu từ bản dựng xem trước của Console.
Hãy đối chiếu stack, tính sẵn sàng và các chỉ số đo lường. Chọn một ảnh để mở ở kích thước đầy đủ.

<ConsoleGuide hydrate="visible" locale="vi" />

1. Trong **Sample → staging → Overview**, đối chiếu **Process** và **Health**
   cho `search`. Cả bảy ứng dụng đều đang trực tuyến. Một ứng dụng báo cáo cảnh báo.
2. Mở **search → Overview**. Bốn trên năm kiểm tra đạt yêu cầu. Hàng đợi chỉ mục (index queue)
   báo cáo có 42 tài liệu đang chờ, với tài liệu cũ nhất đã vào hàng đợi từ 35 giây trước.
3. Mở **Metrics**. Ba yêu cầu đã trả về mã 5xx kể từ khi tiến trình
   bắt đầu. Ô độ trễ (latency) bao phủ khoảng 60 giây và các biểu đồ hiển thị năm
   phút. Bạn không thể xác định thời điểm xảy ra lỗi chỉ từ con số tổng đó.
4. Dùng **View logs** trên trang tổng quan ứng dụng để kiểm tra khoảng thời gian
   xung quanh thời điểm cảnh báo. Kiểm tra xem hàng đợi có đang
   vơi dần hay không trước khi cân nhắc khởi động lại. Chỉ riêng số lượng không thể cho bạn biết
   liệu việc lập chỉ mục có bị kẹt hay không.

Để xem góc nhìn thứ hai về cùng stack đó, hãy dùng
[trình tạo lệnh chỉ đọc](./cli.md#inspect-one-stack) với dự án
`sample` và stack `staging`. Nếu một trong hai tên khác với đích hiện tại của bạn,
hãy chuyển đổi không gian làm việc trước.

### Tôi đang xem lần khởi chạy nào? {#which-launch}

Trong thẻ ứng dụng cục bộ, hãy đọc **Runtime → Generation** cùng với
handle của bộ điều khiển (controller handle) và ID tiến trình. Một ứng dụng có thể giữ nguyên tên qua các lần
khởi động lại. Hãy kiểm tra ba bảng điều khiển sau trước khi đưa ra kết luận.

| Bảng điều khiển | Phạm vi thông số hiển thị | Việc cần làm tiếp theo |
| --- | --- | --- |
| **Overview** | Trạng thái tiến trình và tính sẵn sàng là tách biệt. Báo cáo từ một thế hệ khác không thể xác minh lần khởi chạy này. | Đọc các cảnh báo và lỗi trước. Nếu báo cáo đã hết hạn hoặc quá trình làm mới thất bại, hãy kiểm tra dấu thời gian trước khi dựa vào kết quả trước đó. |
| **Logs** | Luồng nhật ký (tail) bám theo handle ứng dụng cục bộ. Nó có thể kéo dài qua nhiều lần khởi chạy. | Đối chiếu thời gian với lần khởi chạy. Dùng **Pause** để đọc một khung thời gian ổn định và **Refresh logs** để tải một lần. |
| **Metrics** | Dữ liệu tổng hợp dành cho handle cục bộ. Lịch sử CPU và bộ nhớ yêu cầu một quyền riêng biệt. | Chọn **History**, rồi **Data** để xem các giá trị mới nhất, trung bình và đỉnh. Dấu gạch ngang nghĩa là hiện không có mẫu nào. Số không nghĩa là giá trị đo được bằng không. |

**View logs** chuyển tiêu điểm sang tab Logs. Bạn có thể đánh dấu (bookmark) URL của ứng dụng
với `?tab=logs` hoặc `?tab=metrics`. Chuỗi tìm kiếm không được đưa vào URL.
Việc chuyển bảng điều khiển sẽ dừng các lượt đọc nền của bảng trước đó.

## Phạm vi không gian làm việc và stack {#workspace-and-stack-scope}

**Omnitron** hiển thị bộ điều khiển và các tiến trình cục bộ của nó. **Projects** mở sổ đăng ký (registry). Chọn một dự án để làm việc với các stack, ứng dụng và bản triển khai (deployment) của nó. Các trang như **Logs** và **Topology** khả dụng ở cả hai không gian làm việc và hiển thị danh mục tương ứng.

Ví dụ, giả sử cả hai dự án `reports` và `billing` đều chạy một ứng dụng tên là `api` trong một stack `dev`. Từ trang **Overview** hệ thống, mở hàng `reports/dev/api`. Đích đến là `/projects/reports/apps/dev/api`. Phần tiêu đề (header) xác định dự án và **Applications** được kích hoạt trong thanh bên. Nếu có quyền truy cập danh mục, breadcrumb cấp cha sẽ mở danh sách ứng dụng. Liên kết chia sẻ, tab mới và thao tác tải lại trang đều trỏ về cùng một ứng dụng. Nút Back của trình duyệt sẽ quay lại không gian làm việc nơi bạn đi tới.

Chọn **All stacks** để xem toàn bộ danh mục của một dự án. Chọn một stack để thu hẹp danh sách, ví dụ `/projects/reports/apps?stack=dev`. Chi tiết stack có địa chỉ riêng, chẳng hạn `/projects/reports/stacks/dev`. Một bản phát hành (release) thuộc về dự án xây dựng nó và có thể có các quan sát từ nhiều stack khác nhau. Việc chọn một stack sẽ thu hẹp các quan sát đó và đặt đích triển khai ban đầu.

Huy hiệu không gian làm việc (workspace badge) đếm số stack của dự án. Phần chân trang tóm tắt phạm vi hiện tại. Trên màn hình hẹp, phần tiêu đề chỉ hiển thị tên stack. Mở bộ chọn để đọc đầy đủ tên dài.

## Vị trí hành động nhất quán {#consistent-action-placement}

Các cụm điều khiển theo hàng ngang trên thẻ và hàng bảng đặt thao tác xóa ở cạnh đầu (leading edge), với khoảng cách rộng hơn
trước các lệnh thông thường. Chân thẻ giữ các lệnh thông thường đó
gần nhau ở cạnh cuối (trailing edge), và các nhóm sẽ tự xuống dòng trên màn hình hẹp. Các nút chỉ có biểu tượng
đều định danh hành động và tài nguyên của chúng cho công nghệ hỗ trợ tiếp cận (assistive technology).

Menu tràn (overflow menu) sử dụng thành phần dùng chung `RowActions`: các lệnh thông thường ở trước,
các lệnh có tính phá hủy ở cuối sau một đường phân cách. Điều hướng bằng bàn phím tuân theo
thứ tự đó và phím Escape quay lại phần tử kích hoạt. Hộp thoại xác nhận luôn giữ nút Cancel
trước nút xác nhận hành động phá hủy tường minh. Việc sắp xếp lại vị trí điều khiển không bao giờ loại bỏ
kiểm tra vai trò, giới hạn quyền sở hữu, trạng thái vô hiệu hóa hay các bước xác nhận.

## Một mô hình bàn phím thống nhất {#one-keyboard-model}

Console sử dụng ba cấp độ tiêu điểm (focus): **Console → vùng không gian làm việc → phần tử điều khiển**.
Vòng tiêu điểm hiển thị rõ đánh dấu phần tử điều khiển đang hoạt động; việc chọn tệp độc lập với
con trỏ. Bảng lệnh (command palette) sử dụng cùng cấu trúc điều hướng được cấp quyền như thanh bên.
Các lệnh bàn phím gọi các hành động hiện có và giữ nguyên kiểm tra quyền hạn,
hộp thoại xác nhận và trạng thái vô hiệu hóa.

| Phạm vi | Phím | Hành động |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Tìm một trang hoặc lệnh khả dụng |
| Console | Ctrl/Cmd+/ | Mở hướng dẫn bàn phím |
| Vùng | F6 / Shift+F6 | Di chuyển tiến / lùi giữa thanh điều hướng, công cụ, bảng và không gian làm việc |
| Chế độ xem hiện tại | `/`, R | Tập trung vào ô tìm kiếm khả dụng; làm mới chế độ xem hiện tại |
| Điều khiển | Tab / Shift+Tab | Di chuyển giữa các phần tử điều khiển; các phím mũi tên điều khiển tab và menu |
| Bảng | Up/Down, Home/End, Page Up/Down | Duyệt các hàng; Enter để mở, Space để chọn, Escape để quay lại khung nhìn |
| Danh sách tệp | Tab / Shift+Tab | Đi vào bảng điều khiển tại danh sách tệp của nó; chuyển đổi A/B, kể cả trên màn hình hẹp |
| Tệp | Escape | Chuyển đổi qua lại giữa danh sách tệp và các nút điều khiển của nó |
| Danh sách tệp | Shift+Up/Down, Space, Ctrl/Cmd+A | Mở rộng vùng chọn, bật/tắt chọn một tệp, chọn các mục đã tải |
| Tệp | Enter, Left/Right, Alt+Left/Right | Mở, thư mục cha/thư mục đang chọn, lịch sử thư mục |
| Tệp | Ctrl/Cmd+L | Chỉnh sửa đường dẫn hiện tại |
| Tệp | F2, F4, F5, Delete | Đổi tên, mở/chỉnh sửa, sao chép sang bảng bên kia, chuyển vào thùng rác |
| Logs | Home | Nhảy đến các dòng nhật ký mới nhất đang hiển thị |
| Topology | 0, 1 | Vừa khung đồ thị, khôi phục tỷ lệ dễ đọc |

Việc đi vào bảng điều khiển tệp bằng Tab từ thanh bên, F6 hoặc đặt tiêu điểm bằng chương trình sẽ dừng tại
danh sách tệp của nó, tương tự như chọn một hàng bằng con trỏ. Sau đó Tab sẽ chuyển đổi giữa A/B.
Escape đi vào thanh công cụ của bảng, nơi điều hướng Tab thông thường khả dụng; Escape
lại quay về danh sách. Nhấp vào ô nhập liệu hoặc bộ chọn sẽ chủ ý giữ nguyên
hành vi gốc của nó. F6 di chuyển giữa các vùng không gian làm việc, loại trừ các breadcrumb lồng nhau.
Nó cũng thoát khỏi ô nhập SSH; trong hộp thoại trình soạn thảo, nó xoay vòng qua các tab, công cụ
và tài liệu của hộp thoại đó, không bao giờ chạm tới các điều khiển nền. Các phím tắt khác và dữ liệu nhập văn bản của chúng vẫn thuộc về bề mặt đó;
Console không chặn các lệnh đang gõ, văn bản đang gõ tổ hợp (IME) hoặc các sự kiện phím đã được xử lý.
Hộp thoại sẽ tạm dừng các lệnh ở lớp nền. Một không gian làm việc Files hoặc SSH đang được giữ lại ở trạng thái ẩn
không thể thực thi phím tắt cho một trang khác.

Bảng lệnh sử dụng Prism `CommandPalette`; hành vi bảng và tìm kiếm dùng chung
đến từ Prism `TableViewport` và `SearchInput`. Các phần mới của Console nên sử dụng
các thành phần cơ sở này và `data-keyboard-region` cho các vùng có ý nghĩa. Các nút
tìm kiếm/làm mới hiện có có thể gắn `data-console-command`; các không gian làm việc chuyên biệt
đăng ký các hành động ngữ cảnh bằng `useConsoleActions`, chỉ kích hoạt khi đang hiển thị.
Tránh cài đặt thêm một trình lắng nghe `keydown` toàn cục khác. Giữ callback của mỗi lệnh
dùng chung với phần tử điều khiển bằng con trỏ của nó, và kiểm tra lại quyền tại ranh giới RPC.

## Bằng chứng phụ thuộc trong topology {#dependency-evidence-in-topology}

Topology kết hợp trạng thái tiến trình/container đo được với các mối quan hệ đã cấu hình.
`OmnitronProject.getTopology` sử dụng cùng các định nghĩa ứng dụng, trình phân giải hạ tầng,
thứ tự ưu tiên biến môi trường và tham chiếu stack vault như trình tạo lệnh khởi chạy (launch builder).
Chẩn đoán chỉ đọc sử dụng siêu dữ liệu bootstrap đã ghi nhận và các tệp cấu hình;
chúng không bao giờ import mã bootstrap của ứng dụng hay biên dịch mã nguồn ứng dụng. Siêu dữ liệu
được bảo toàn qua các bước bàn giao giữa các backend. Khi không có khai báo nào được ghi nhận,
các phụ thuộc tệp/môi trường vẫn được hiển thị và mức độ bao phủ được đánh dấu là chưa đầy đủ.
Nó trích xuất cơ sở dữ liệu, Redis, S3 và các điểm cuối dịch vụ được khai báo cùng với `dependsOn`.
Không cần cấu hình đồ thị riêng. Các dịch vụ dùng chung nhận liên kết từ
mỗi bên tiêu thụ (consumer); các điểm cuối bên ngoài là các nút riêng biệt với trạng thái **configured / unknown**
cho đến khi có bằng chứng thời gian chạy độc lập.
Một điểm cuối loopback cục bộ có thể khớp với một container dùng chung trong một dự án khác trên
cùng daemon khi dịch vụ và cổng công bố (published port) của nó xác định duy nhất một bên cung cấp (provider).
Các địa chỉ loopback từ xa giữ nguyên trên nút vật lý của chúng; các khớp nối mơ hồ vẫn giữ ở dạng
điểm cuối đã cấu hình. Chế độ xem hệ thống giới hạn các cảnh báo độ bao phủ theo từng ứng dụng cho
các ứng dụng mà nó hiển thị, trong khi chế độ xem dự án giữ nguyên độ bao phủ stack của chúng.

Chọn một nút và mở **Connections** để kiểm tra các bên cung cấp, bên tiêu thụ và các
khóa cấu hình thiết lập nên từng mối quan hệ. Mũi tên hướng từ bên tiêu thụ đến
bên cung cấp; các liên kết sở hữu ghi **Provisioned for**. Các liên kết phụ thuộc nét đứt mô tả
cấu hình, không phải lưu lượng đo được. Thông tin người dùng (userinfo), đường dẫn URL, tham số truy vấn, mã băm (hash)
và thông tin xác thực không bao giờ đi vào phản hồi topology này. Thiếu định nghĩa hoặc
thiếu hỗ trợ từ backend sẽ tạo ra thông báo dữ liệu chưa đầy đủ thay vì một
đồ thị trống trông như thể đã hoàn chỉnh.

Không gian làm việc hệ thống kết hợp các ứng dụng và container của daemon này với các quan sát
stack từ xa qua các dự án; không gian làm việc dự án thu hẹp danh mục đó. Đây không phải là công cụ bắt gói tin: các kết nối
tùy ý chỉ được tạo bên trong mã ứng dụng sẽ không được suy diễn, và cấu hình hiện tại
có thể khác với một tiến trình chưa được khởi động lại. Một container màu xanh
xác nhận trạng thái sức khỏe do chính nó báo cáo, không xác nhận kết nối của mọi bên tiêu thụ tới nó.

CLI trả về cùng bằng chứng đó:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Các làn bên tiêu thụ/bên cung cấp chừa khoảng trống cho các liên kết và tự xếp lại thành một cột trên màn hình
hẹp. Việc chọn một nút sẽ làm nổi bật các kết nối của nó; trình thanh tra (inspector) cũng cung cấp
dạng biểu diễn bằng văn bản. Control plane xuất hiện một lần với tư cách không gian làm việc hệ thống,
chứ không phải một dự án ứng dụng trống. Định danh gói (package identity) phân biệt nó với một ứng dụng
người dùng tình cờ được đặt tên là `omnitron`.

## Ngăn xếp công nghệ {#tech-stack}

| Lớp | Lựa chọn |
| ----- | ------ |
| Framework | React 19 |
| Trình dựng (Build) | Vite 8 với `@vitejs/plugin-react-swc` |
| Định tuyến | `react-router-dom` 7 |
| Thành phần UI | `@mui/material` (Emotion), cùng một số thành phần chọn lọc từ `@omnitron-dev/prism` |
| RPC client | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) qua HTTP + WebSocket |
| Biểu đồ | Prism `Chart` / `useChart` (ApexCharts tải lười) |
| Đồ thị | `@xyflow/react` (topology, đồ thị phụ thuộc) |
| Trạng thái | Các store `zustand` trong `src/stores/` |
| Tách mã (Code splitting) | `React.lazy()` theo từng trang; xterm tải kèm SSH; các thành phần Prism dùng đường dẫn con tường minh |

## Bố cục hệ thống tệp {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — tài nguyên tĩnh được đóng gói nguyên trạng
- `src/`
  - `main.tsx` — điểm khởi chạy
  - `app.tsx` — gốc <App/>
  - `routes/` — định nghĩa bộ định tuyến
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — các phần của Console được tải lười
  - `components/` — các khối xây dựng UI dùng chung
  - `hooks/` — các React hook tùy chỉnh
  - `netron/` — Netron client và các binding dịch vụ daemon có định kiểu
  - `auth/` — phiên đăng nhập, quyền hiệu lực và quyền truy cập trang
  - `stores/` — các store trạng thái zustand
  - `assets/` — biểu tượng
  - `utils/`
  - `stubs/` — các stub fs/path cho các module dựng sẵn của Node được Prism kéo vào
:::

## Sơ đồ route {#route-map}

Thanh bên (sidebar) và bảng lệnh (command palette) dùng chung các đích đến, quyền hạn và năm nhóm tác vụ (**Workspace**, **Delivery**, **Observability**, **Infrastructure** và **Administration**). Phần đầu trang cung cấp nút kích hoạt có nhãn **Commands** (`Ctrl/Cmd+K`) và menu **Account** hiển thị tên người dùng và vai trò của bạn, các tùy chọn giao diện rõ ràng (**Light**, **Dark**, **Use system theme**), **Keyboard shortcuts** và **Sign out**. Daemon kiểm tra từng thao tác đọc hoặc hành động khi Console gọi tới. Sau khi đăng nhập, bạn có thể mở một tài nguyên theo workspace và tên công khai của nó. Các địa chỉ không hợp lệ hoặc không có quyền truy cập sẽ hiển thị thông báo không khả dụng kèm liên kết trực tiếp đến trang đích đầu tiên có thể truy cập mà không phát lại các truy vấn bị từ chối; các dấu trang (bookmark) đã lưu sẽ xác thực quyền hạn và các stack hiện có trước khi điều hướng.

| Phạm vi | Các mục | URL ví dụ |
| --- | --- | --- |
| Hệ thống | Projects, Nodes, Backups, SSH workspace, Files, Traces, Alerts, Access, Audit, System và Settings | `/projects`, `/nodes`, `/backups`, `/audit` |
| Dự án | Applications và Stacks | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Cả hai | Overview, Agent Studio, Releases, Deployments, Pipelines, Logs, Metrics, Topology, Containers và Dashboard Builder | `/` và `/projects/reports`, `/metrics` và `/projects/reports/metrics?stack=dev` |

Một ứng dụng dự án cục bộ sẽ mở trong mục **Applications** của dự án đó. Một bản triển khai từ xa sẽ mở stack đã báo cáo về nó. Một tiến trình độc lập thuộc về controller và có thể được kiểm tra từ mục **Overview** của hệ thống. Quyền kiểm tra một tiến trình và quyền khởi động hoặc dừng tiến trình đó của một tài khoản được kiểm tra tách biệt.

## Chi tiết từng trang {#page-by-page}

### Tổng quan {#dashboard}

Chọn một dự án và một stack để xem các ứng dụng của nó, bao gồm cả những ứng dụng được quan sát trên một node từ xa. Trong workspace hệ thống, danh mục kiểm kê bao gồm các tiến trình của daemon này. Phần tóm tắt đếm số ứng dụng đang trực tuyến cùng các stack đang chạy, đồng thời tính tổng CPU và bộ nhớ thường trú (resident memory) được báo cáo cho lựa chọn hiện tại.

Hãy đọc kết hợp cả **Process** và **Health**. Một ứng dụng có thể đang trực tuyến trong khi đầu dò kiểm tra sức khỏe (health probe) của nó đang thất bại. **Health unknown** nghĩa là controller chưa có dữ liệu quan sát. Các lỗi đã xác nhận và ứng dụng bị suy giảm hiệu năng (degraded) sẽ xuất hiện trước tiên. Sử dụng trường tìm kiếm ứng dụng (**Filter applications**, phím Escape sẽ xóa nội dung trong khi vẫn giữ tiêu điểm) kết hợp với **Needs attention** để thu hẹp bảng. Các ứng dụng đã dừng sẽ ẩn các số liệu giữ chỗ bằng 0 của CPU, bộ nhớ, thời gian hoạt động và số lần khởi động lại; **Resource distribution** chỉ thống kê các ứng dụng đang trực tuyến. Nếu URL trỏ tới một stack không còn tồn tại trong dự án, trang Overview sẽ hiển thị cảnh báo kèm nút **View all stacks**. **Metrics** cũng được liên kết trực tiếp từ workspace hệ thống. Với quyền truy cập phù hợp, tên cục bộ sẽ mở ứng dụng đó và tên từ xa sẽ mở stack đã báo cáo về nó.

Mở rộng **Resource distribution** để so sánh sáu mức đọc CPU hoặc bộ nhớ lớn nhất trong lựa chọn. Từ Console 0.4.13, tiêu đề và mũi tên thu gọn/mở rộng dùng chung một nút chuyển đổi. Người dùng bàn phím có thể di chuyển tiêu điểm vào đó bằng phím Tab và bật/tắt bằng Enter hoặc Space. Thang đo sẽ bám theo giá trị đọc lớn nhất. CPU có thể vượt quá 100% khi nhiều nhân đang được sử dụng. Khi làm mới thất bại, hệ thống sẽ chỉ rõ nguồn lỗi và giữ lại các số liệu đọc được gần nhất. Trước lần đọc danh mục kiểm kê thành công đầu tiên, Console hiển thị lỗi và cung cấp nút **Retry**. Việc thăm dò định kỳ (polling) sẽ tạm dừng khi tab trình duyệt bị ẩn.

### Danh sách & chi tiết ứng dụng {#apps-list--detail}

Mở **Applications** trong một dự án. Mỗi hàng xác định một bản triển khai cùng stack, trạng thái tiến trình, tình trạng sức khỏe quan sát được, số thực thể (instances), PID, thời gian hoạt động, CPU và bộ nhớ của nó. Bạn có thể tìm kiếm theo tên ứng dụng hoặc tên stack, hoặc lọc theo trạng thái tiến trình. Xóa các bộ lọc đó sẽ khôi phục toàn bộ danh mục trong stack đã chọn.

Đối với một ứng dụng cục bộ, **Overview** hiển thị các chỉ số đo lường tiến trình và kết quả kiểm tra sức khỏe của nó. **Logs** hiển thị các bản ghi log và bộ lọc mức độ log. **Metrics** tải lịch sử số liệu khi được mở. Người vận hành có quyền tương ứng có thể khởi động một ứng dụng đang dừng, khởi động lại hoặc dừng một ứng dụng đang chạy, hoặc làm mới dữ liệu quan sát. Mỗi hàng đều xác thực handle ứng dụng đầy đủ (qualified application handle) của nó và giữ một khóa đồng bộ đang xử lý theo từng handle để các lần nhấp liên tiếp trên một tiến trình không thể tạo lệnh trùng lặp trong khi các hàng khác vẫn phản hồi bình thường; mọi lỗi đều được giới hạn phạm vi trong chính dự án, stack và handle đó. Nếu một lệnh hết thời gian chờ hoặc mất tín hiệu xác nhận RPC, Console sẽ khuyến nghị kiểm tra tiến trình trước khi thử lại và tự động làm mới danh mục thay vì khẳng định chắc chắn là thao tác đã thất bại. Các hành động vòng đời từ xa thuộc về stack đích.

### Quản lý Stack {#stacks}

**Stacks** hiển thị các thẻ cho phạm vi hiện tại, bao gồm trạng thái runtime, số ứng dụng đang trực tuyến và đã cấu hình, cùng số lượng node.

Mở một stack để kiểm tra runtime của nó. Phần tóm tắt hiển thị mức độ sẵn sàng, phạm vi bao phủ (bao gồm `X/Y nodes observed` khi danh mục ứng dụng chỉ thu thập được một phần), tình trạng sao chép dữ liệu (đánh dấu `Check replication on N node(s)` khi một node báo cáo mức độ nghiêm trọng hoặc lỗi gần nhất ngay cả khi hàng đợi hiện tại vẫn bình thường) và mọi sự cố lỗi hoặc bảo toàn dữ liệu quan sát được (`Not ready`). **Runtime** liệt kê các ứng dụng và hạ tầng cùng nút bật/tắt **Process details** giúp giữ các cột PID, thời gian hoạt động và thực thể đơn ở trạng thái thu gọn cho đến khi được yêu cầu mở. **Releases & history** chỉ tải bằng chứng khởi chạy và các kết quả đã ghi nhận khi được mở (lazy load) và chỉ thăm dò trạng thái bản phát hành khi đang hoạt động. **Configuration** hiển thị khai báo và chính sách hạ tầng. Đối với người vận hành có quyền thay đổi, tab này có tên là **Configuration & actions**. Các thao tác khởi động, triển khai và dừng đều đi qua quy trình xem xét và cấp quyền thông thường.

Một stack có lệnh dừng đã ký được xác nhận sẽ cung cấp tùy chọn **Resume installed apps** cho người vận hành. Trang chi tiết hiển thị biên nhận (receipt), các ứng dụng đã xác nhận và lý do lỗi của từng mục tiêu. Sau khi khôi phục một phần hoặc khi gặp biên nhận cũ (legacy receipt), nút **Review new stop…** sẽ mở danh mục kiểm kê để thực hiện lượt rà soát mới. Xem thêm [Khôi phục các ứng dụng đã cài đặt](./projects.md#resume-installed-applications).

Nút **Diagnose**, trên thẻ stack hoặc trang chi tiết của stack đó, sẽ mở báo cáo mức độ sẵn sàng theo yêu cầu. Thao tác này tách biệt hoàn toàn với Start: nó không bao giờ cấp phát dịch vụ, khởi động ứng dụng, thực thi lệnh kiểm tra sức khỏe container hay áp dụng migration. Chỉ báo tiến trình xuất hiện ngay lập tức; kết quả đi kèm thời điểm quan sát, từng lý do cụ thể và các hành động tiếp theo. **Needs attention** giúp ẩn đi các mục kiểm tra đã được xác minh. Khi làm mới thất bại, báo cáo trước đó sẽ được giữ lại và đánh dấu là dữ liệu cũ (stale).

Báo cáo phân biệt rõ **Verified**, **Planned change**, **Blocked** và **Not verified**. Một container PostgreSQL chưa tồn tại có thể là một thay đổi tạo mới theo kế hoạch; một tên bị stack khác sở hữu hoặc một cổng đang bị chiếm dụng là yếu tố chặn (blocker). Các image bị thiếu cần được pull về; các named volume bị thiếu sẽ khởi động ở trạng thái rỗng. Các bind mount bị thiếu sẽ chặn quá trình khởi động thay vì bị xem như một thư mục cấu hình rỗng có thể sử dụng được.

Chẩn đoán chỉ đọc sử dụng các khai báo khởi tạo (bootstrap declarations) đã lưu và cấu hình tĩnh hiện tại của ứng dụng. Các khai báo bị thiếu hoặc đã thay đổi sẽ vẫn ở trạng thái chưa xác minh. Quản trị viên có thể dùng **Refresh declarations…**, thao tác này chủ động nhập mã nguồn dự án tin cậy trong các tiến trình cô lập, sau đó chạy lại chẩn đoán. Đây là một quyền độc lập với quyền xem báo cáo.

Phiên bản triển khai đầu tiên kiểm tra các điều kiện tiên quyết của Docker cục bộ. Đối với các stack từ xa, tính năng này xác thực cấu hình và vị trí đặt (placement) nhưng chủ động để các điều kiện tiên quyết trên máy chủ đích ở trạng thái chưa xác minh; nó không bao giờ dùng Docker trên máy trạm này làm bằng chứng cho một node từ xa. Hãy sử dụng công cụ chẩn đoán Nodes và lệnh `omnitron infra inspect project/stack` để thu thập bằng chứng bổ sung về RPC và dịch vụ trên máy chủ. Thông tin đăng nhập cơ sở dữ liệu, schema, migration và việc ứng dụng khởi động thành công nằm ngoài phạm vi kiểm tra này.

Các tỷ lệ stack và ứng dụng lần lượt biểu thị **đang chạy / đã cấu hình** và **bản triển khai trực tuyến / đã cấu hình**. Một dự án có một stack từ xa đang chạy và một stack cục bộ đã dừng sẽ hiển thị `1/2 stacks`, và sáu ứng dụng được khai báo trong cả hai stack sẽ hiển thị `6/12 apps`. Nếu chỉ chọn stack cục bộ, kết quả sẽ là `0/1` và `0/6`. Thanh chân trang (footer) và bảng điều khiển (dashboard) đọc dữ liệu stack và ứng dụng từ cùng một phản hồi danh mục; các phản hồi đến muộn không thể ghi đè bộ đếm của một workspace khác. Các lượt quan sát thất bại vẫn giữ nguyên số lượng của chúng kèm dấu hiệu dữ liệu cũ. Menu workspace hiển thị tổng số stack đã cấu hình cho các dự án không hoạt động thay vì trình bày trạng thái chưa quan sát được như trạng thái trực tiếp.

Thẻ bản phát hành của một stack cục bộ gắn nhãn lựa chọn bền vững của nó là **Release for next start**. Mở **Deploy release…** để kiểm tra một bản phát hành. **Prepare release** xác minh các tệp của bản phát hành trước khung thời gian bảo trì. Nếu các khai báo của bản phát hành ứng viên bị thiếu hoặc đã lỗi thời, quản trị viên có thể chọn **Update declarations…** cho bản phát hành và stack đó. Hộp thoại sẽ kiểm tra lại điều kiện tiếp nhận (admission) sau khi thu thập xong. **Inspect stack** mở mục tiêu khi các tiến trình hiện tại của nó bắt buộc phải dừng. Sau khi xác nhận đã dừng, **Deploy** sẽ khởi chạy mã nguồn đã chọn. **Use working tree…** xuất hiện trên các stack cục bộ đã dừng có cho phép khởi chạy từ mã nguồn. Tùy chọn này khởi động stack từ thư mục đã đăng ký của nó và thay đổi lựa chọn cho các lần khởi động lại sau này.

Trong **Review stop…**, bật **Keep infrastructure** để chỉ dừng các ứng dụng. Nút xác nhận trở thành **Stop applications**, và danh mục kiểm kê gắn nhãn các tài nguyên được giữ lại là **Containers kept**. Khi tắt tùy chọn này, **Stop stack** sẽ xóa danh sách **Containers to remove** sau khi các ứng dụng thoát. Việc chuyển đổi chế độ sẽ hủy bỏ lượt rà soát trước đó và lấy một mã băm (digest) mới; nút xác nhận vẫn bị vô hiệu hóa trong khi lượt rà soát thay thế đang tải, chưa hoàn tất hoặc không được controller hỗ trợ. Người dùng có quyền xem (viewer) có thể kiểm tra cùng danh mục đó nhưng không thể thực thi bất kỳ lệnh dừng nào. Các container được giữ lại vẫn hiển thị trong phần chẩn đoán runtime ngay cả khi trạng thái ứng dụng là **Stopped**. Không chế độ nào xóa bản phát hành đã chọn, và cả hai đều vô hiệu hóa việc tự động khôi phục ứng dụng cho đến khi có lệnh khởi động tường minh.

ID được chọn chỉ thể hiện ý định khởi chạy (launch intent). Tình trạng sức khỏe hiện tại của ứng dụng và mọi bằng chứng bản phát hành từ chủ sở hữu thực thi (owner) mới mô tả quá trình thực thi thực tế. Chỉ riêng bản ghi truyền tải (transfer record) hoặc ID được chọn không thể khẳng định rằng mọi tiến trình đang chạy đều đã nạp bản phát hành đó. Xem thêm [Ghim một stack cục bộ](./releases.md#pin-a-local-stack) để biết các giới hạn về CLI và khôi phục dữ liệu.

### Nhật ký {#logs}

Trình xem toàn cục bao gồm nhật ký ứng dụng cục bộ và nhật ký được nhân bản. Hãy chọn một định danh (handle) ứng dụng cụ thể và, tùy chọn, một nút (node) từ xa đã đăng ký. Mặc định vẫn là nhật ký của daemon; chọn **All Apps** để gỡ bỏ bộ lọc ứng dụng đó.

**Nodes → Diagnostics → Running on this node → Logs** sẽ truyền cả ứng dụng lẫn nút trong registry vào `/logs?app=…&node=…`. Cơ chế này hoạt động ngay cả với những ứng dụng có dự án production chưa được đăng ký trên máy cục bộ. Cũng trong phần chẩn đoán đó, hệ thống hiển thị kết luận tình trạng (health verdict) và từng bước kiểm tra riêng lẻ của mỗi ứng dụng, tách biệt khỏi trạng thái tiến trình: một tiến trình đang trực tuyến vẫn có thể có hàng đợi thư không ổn định.

Phần chẩn đoán báo cáo riêng biệt lớp truyền tải RPC, xác thực, độ mới của heartbeat và thời gian thử lại tách khỏi hàng đợi tồn đọng nhân bản và các xác nhận đã nhận. Các lỗi đọc vẫn giữ nguyên nguyên nhân gốc thay vì hiển thị như một hàng đợi trống hoặc một nút chưa được kiểm tra. Các thao tác sửa chữa lịch sử hiển thị riêng số lượng đã xác minh và đã khôi phục; nhật ký đối soát không đọc được vẫn được giữ dưới dạng cảnh báo. Cách diễn giải tương tự cũng có sẵn thông qua lệnh `omnitron node check <id>`; xem thêm tại [chẩn đoán vận hành](./diagnostics.md#rpc-connection-and-replication).

Phần chẩn đoán tách biệt kênh nhân bản khỏi bộ chuyển tiếp đo lường từ xa (telemetry relay) tùy chọn. Mọi nút đã cập nhật đều công khai quan sát relay của nó: một controller có thể báo cáo bộ tổng hợp cơ sở dữ liệu cục bộ; một worker báo cáo rõ ràng là **không áp dụng** và trỏ về cơ chế nhân bản bền vững. Một endpoint bị thiếu trên backend phiên bản cũ vẫn giữ trạng thái **không khả dụng**, tương tự như các lỗi xác thực và kết nối. CLI và Console diễn giải cùng một hợp đồng dữ liệu; việc thiếu dữ liệu không bao giờ bị suy diễn thành trạng thái khỏe mạnh hay không mất mát dữ liệu.

Chế độ trực tiếp (Live) thăm dò định kỳ `OmnitronLogs.streamLogs`; các khoảng thời gian và các trang cũ hơn sử dụng `queryLogs`. Cả hai đều áp dụng cùng bộ lọc nút, ứng dụng, mức độ và nhãn. Phân trang lịch sử cố định cả hai cận `from` và `to`, đồng thời đọc lại dòng ranh giới ở mỗi trang; nếu lịch sử thay đổi bên dưới con trỏ, Console sẽ nhắc bạn làm mới thay vì bỏ sót hoặc lặp lại bản ghi. Thao tác xóa bộ lọc vẫn giữ nguyên các tham số URL của dự án và stack đang chọn. Các ô tìm kiếm ứng dụng, nút và nội dung thông điệp vẫn hiển thị. Mục **Filters** mở rộng phần nhãn, mức độ, khoảng thời gian và lệnh CLI có thể sao chép; bộ đếm của nó hiển thị số nhóm bộ lọc nâng cao đang bật ngay cả khi đang thu gọn. Việc thu gọn bảng này không đặt lại truy vấn. Trên màn hình hẹp, nội dung thông điệp chiếm một dòng riêng và có thể mở rộng bằng phím Enter, Space hoặc con trỏ, bao gồm cả các mục không có siêu dữ liệu có cấu trúc. Màu chữ và màu mức độ nghiêm trọng tuân theo giao diện sáng hoặc tối đang kích hoạt.
Tính năng tìm kiếm khớp nguyên văn chuỗi thông điệp trong các bản ghi đã lưu. Bộ lọc mức độ khớp chính xác từng mức đã chọn trong cả chế độ xem trực tiếp và lịch sử. Chọn `unknown` để tìm các thông điệp mà nguồn gửi không cung cấp mức độ nghiêm trọng nhận dạng được. Để thực hiện lựa chọn tương tự trên nút từ xa, hãy dùng `omnitron logs <app> --node <node> --level unknown`. Một bộ lọc CLI theo thứ bậc như `--level warn` cũng bao gồm các mức nghiêm trọng cao hơn. Hãy mở rộng một hàng để kiểm tra nút nguồn và siêu dữ liệu có cấu trúc của nó.

Nút sao chép cung cấp lệnh `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` cho phạm vi ứng dụng/nút đang chọn. Các bộ lọc tìm kiếm, mức độ và thời gian không được đưa vào lệnh cơ sở đó; tham số `--grep` của CLI là một biểu thức chính quy.

### Chỉ số {#metrics}

**Metrics** sử dụng biểu đồ Prism cho CPU và bộ nhớ thường trú, với các khung thời gian 5 phút, 15 phút và 1 giờ. Các khoảng gộp (bucket) tương ứng là giá trị trung bình 10 giây, 30 giây và 1 phút. Nhãn thời gian dùng múi giờ cục bộ của trình duyệt; giá trị byte dùng đơn vị nhị phân (KiB, MiB, GiB). Giá trị CPU không bị giới hạn ở mức 100%.

Trong không gian làm việc hệ thống, các thẻ tóm tắt các tiến trình của controller. Trong một dự án, chúng đếm số ứng dụng thuộc các stack đang chọn, sử dụng cùng danh mục kiểm kê với **Applications**. Dữ liệu lịch sử giữ nguyên danh tính của chỉ số, ứng dụng và nút báo cáo. Bí danh stack từ xa được phân giải từ các lần triển khai stack và node registry; một tên ứng dụng trùng khớp trên máy khác sẽ không được tính gộp vào. Giá trị tổng của ứng dụng là mặc định; các đường biểu diễn tiến trình con là tùy chọn bật thêm và không được cộng dồn vào tổng của tiến trình cha.

- Chọn thẻ chuỗi dữ liệu bằng con trỏ hoặc bàn phím để ẩn/hiện chuỗi đó.
- **Data** mở một bảng có thể cuộn bằng bàn phím gồm giá trị mới nhất, trung bình, đỉnh, số lượng mẫu và thời gian lấy mẫu cuối cùng. Giá trị trung bình và đỉnh phản ánh các khoảng gộp được trả về, không phải các cực trị ở mức sự kiện thô.
- Các khoảng gộp bị thiếu sẽ làm ngắt đoạn đường biểu đồ. Một khung thời gian trống và một truy vấn thất bại có trạng thái khác nhau; các lần làm mới thất bại sẽ giữ lại biểu đồ trước đó kèm theo cảnh báo hiển thị rõ.
- **Live** điều khiển chu kỳ thăm dò 10 giây. Thao tác làm mới thủ công vẫn luôn khả dụng. Việc thay đổi phạm vi hoặc khung thời gian sẽ tải lựa chọn đó một lần ngay cả khi Live đang tạm dừng.
- Quá trình thu nạp nhật ký áp dụng rõ ràng trên toàn daemon. Bảng **Log store** tùy chọn hiển thị số lượng tích lũy cho tất cả các dự án, độc lập với khung thời gian đang chọn. Quá trình quét kho lưu trữ của nó chỉ chạy khi bảng được mở rộng, tự động tối đa mỗi phút một lần.

Sử dụng [Trình tạo Bảng điều khiển](#dashboard-builder) trong bất kỳ không gian làm việc nào để kết hợp các bảng hiển thị. Các biểu đồ CPU và bộ nhớ của công cụ này sử dụng cùng dữ liệu quan sát được lưu giữ như trang **Metrics** của dự án.

### Cấu trúc liên kết {#topology}

Thao tác **Workspace** mở [trình chỉnh sửa mục tiêu](./topology.md): các bản nháp có phiên bản, xác thực vị trí đặt, bằng chứng kết nối và phê duyệt sau khi rà soát. Các mục tiêu đã phê duyệt tách biệt khỏi cấu hình triển khai và khởi động lại; trình chỉnh sửa không trực tiếp thực thi việc di chuyển ở thời điểm chạy.

`/topology` là sơ đồ triển khai được dựng từ `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` và `OmnitronInfra.listContainers`. Sơ đồ hiển thị các máy, ứng dụng, dịch vụ đã cấp phát và gateway của stack đang chọn. Các cạnh nối biểu thị quyền sở hữu/phụ thuộc dịch vụ được khai báo, không phải lưu lượng mạng quan sát thực tế. Một kết quả đọc chưa đầy đủ sẽ được gắn nhãn rõ ràng.

Đồ thị mở ra ở tỷ lệ dễ đọc (100% khi một thẻ vừa khung), thay vì thu nhỏ toàn bộ các phần triển khai vào trong cửa sổ. Các thẻ Prism gọn nhẹ hiển thị tên, trạng thái và các chỉ số chính; danh sách tiến trình, mã định danh image và cấu hình đầy đủ nằm trong trình kiểm tra. Đồ thị phụ thuộc sử dụng các làn bên tiêu thụ/bên cung cấp với rãnh định tuyến rõ ràng; trên màn hình hẹp, chúng chuyển thành một cột. Các đồ thị không có bằng chứng phụ thuộc sử dụng lưới gọn. Trình kiểm tra **Connections** giải thích bằng chứng cho từng liên kết.

Thanh công cụ cung cấp chức năng tìm kiếm nút, chế độ xem đồ thị và danh sách, thu phóng, khóa vị trí, toàn màn hình và làm mới. **Fit graph** hiển thị toàn bộ các nút. Nhấp vào tỷ lệ phần trăm để quay về mức tỷ lệ dễ đọc. Kéo vùng vẽ để di chuyển góc nhìn, chụm ngón tay để thu phóng, hoặc giữ phím Ctrl/Command trong khi cuộn chuột để thu phóng. Khi vùng vẽ đang được chọn tiêu điểm, các phím mũi tên dùng để di chuyển, `+` và `-` để thu phóng, `0` để căn vừa đồ thị và `1` để khôi phục chế độ xem dễ đọc. Bản đồ thu nhỏ có phần lề trong bao quanh khung nhìn và xuất hiện khi vùng vẽ có đủ không gian, kể cả khi trình kiểm tra đang mở.

Kéo một thẻ để thay đổi vị trí của nó. Thẻ đang được chọn tiêu điểm có thể di chuyển bằng các phím mũi tên. Giữ phím Shift để di chuyển bước xa hơn. **Lock node positions** ngăn việc dịch chuyển ngoài ý muốn. Vị trí sắp đặt được lưu giữ xuyên suốt các lần thăm dò và tải lại trang trên trình duyệt này cho dự án và stack đang chọn. **Arrange nodes** xóa các vị trí đã đặt đó và khôi phục bố cục thích ứng. Việc tìm kiếm hoặc chọn một nút sẽ đưa nút đó vào tầm nhìn ở tỷ lệ dễ đọc. Di chuyển một thẻ chỉ thay đổi vị trí của nó trên bản đồ.

Các liên kết được khai báo sử dụng các cổng riêng biệt và uốn vòng tránh các thẻ nằm chắn giữa. Các phụ thuộc dùng chung sử dụng các đường dẫn riêng. Kết nối giữa các thẻ trong cùng một cột tận dụng khoảng trống bên cạnh chúng. Vùng vẽ rộng xếp các nhóm triển khai cạnh nhau. Màn hình hẹp trình bày theo một cột. Chọn một nút để làm nổi bật các liên kết trực tiếp của nó hoặc chọn **Focus links** để cô lập chúng. Mở **Connections** để xem bằng chứng đã ghi nhận. Nếu một thẻ che khuất đường nối, mối quan hệ của nó vẫn xem được trong danh sách này.

Chọn một nút sẽ mở trình kiểm tra bên cạnh đồ thị trên cửa sổ rộng và dạng trang hộp thoại trên cửa sổ hẹp. Các tab Prism cung cấp tổng quan, kết nối, cấu hình, chỉ số và nhật ký hiện có. Lịch sử CPU/bộ nhớ cho các ứng dụng cục bộ lấy từ dịch vụ metrics, không phải từ các mẫu tự sinh ra khi ngăn kéo mở lên. Các chỉ số được cập nhật theo chu kỳ thăm dò; thay đổi phạm vi sẽ xóa lựa chọn cũ. Dung lượng máy chủ chưa xác định sẽ không được vẽ thành đồng hồ đo. Các điều khiển vòng đời cục bộ tuân theo quyền hạn trong Console; các ứng dụng từ xa vẫn được quản lý thông qua stack sở hữu chúng.

### Các container {#containers}

`/containers` trong không gian làm việc Omnitron hiển thị danh mục kiểm kê Docker của controller này, bao gồm các container thuộc control-plane và các container chưa được gán. Trong một dự án, **All stacks** hiển thị các container cục bộ thuộc sở hữu của dự án đó và các liên kết tới các stack từ xa của nó. Việc chọn một stack cục bộ sẽ thu hẹp bảng theo các nhãn sở hữu đã đăng ký của stack đó. **Local total** đếm số hàng trong phạm vi đó.

Khi chọn một stack từ xa hoặc stack cụm, hệ thống hiển thị hạ tầng ở chế độ chỉ đọc được nhóm theo nút, với cùng các quan sát như trang chi tiết stack. Mỗi hàng khả dụng hiển thị dịch vụ và container, kèm theo các cổng, vòng đời, tình trạng và thiết lập được báo cáo. Một nút có thể báo cáo danh mục kiểm kê trống. Danh mục kiểm kê không khả dụng sẽ hiển thị phạm vi bao phủ và mọi lý do được báo cáo. Mở rộng **Configured services** để kiểm tra các khai báo mà trạng thái thời điểm chạy của chúng chưa được quan sát thấy.

Việc truy cập trực tiếp sẽ tải các vị trí stack còn thiếu thông qua kho lưu trữ dự án dùng chung. Các vị trí chưa biết hiển thị trạng thái đang tải; các lần đọc thất bại sẽ giải thích lỗi và cung cấp nút Thử lại (Retry). Trang này không bao giờ coi siêu dữ liệu stack không khả dụng là bằng chứng cho thấy không có stack từ xa nào tồn tại. Thanh trạng thái đảm nhiệm việc làm mới liên tục, và các tác vụ đọc đồng thời dùng chung một yêu cầu.

Danh mục kiểm kê hiển thị trạng thái quan sát được, image, tình trạng, các cổng công khai và phạm vi. Trạng thái **Chưa báo cáo** (**Not reported**) không chứng minh được tình trạng hoạt động ổn định. Bạn có thể kiểm tra nhật ký trực tiếp từ từng hàng. Các thao tác khởi động, dừng, xóa và tải nhật ký đều hiển thị tiến trình trên container bị tác động và ngăn các hành động trùng lặp đồng thời. Sau một yêu cầu thay đổi vòng đời, Console làm mới danh mục kiểm kê quan sát được trước khi bật lại thao tác khác. Tình trạng hết thời gian chờ hoặc ngắt kết nối RPC nghĩa là không nhận được xác nhận hoàn tất: thao tác có thể đã thực thi xong rồi. Console hiển thị trạng thái không chắc chắn đó và không bao giờ tự động phát lại yêu cầu thay đổi. Nếu việc làm mới cũng thất bại, bảng sẽ giữ lại danh mục kiểm kê gần nhất kèm một thông báo lỗi đọc riêng biệt; hãy kiểm tra trạng thái hiện tại trước khi thử lại. Các lỗi khác giữ nguyên lý do đã báo cáo. Các thao tác vòng đời vẫn tuân thủ vai trò và quyền sở hữu. Chỉ báo **Read only** giải thích các hạn chế của cụm hoặc nền tảng; hãy đưa tiêu điểm vào đó để xem lý do.

### Triển khai {#deployments}

Mở **Deployments** trong không gian làm việc hệ thống để xem các lượt truyền tải và lượt khởi chạy đã được ghi nhận trên các dự án. Chọn một dự án hoặc stack để thu hẹp bảng. Một stack đã ghi nhận có chủ sở hữu xác định sẽ liên kết tới stack của dự án đó. Mở **Stacks** để kiểm tra trạng thái hiện tại, **Releases** để chọn bản dựng, hoặc **Audit** để xem toàn bộ lịch sử sự kiện.

Bảng mặc định hiển thị lượt khởi chạy mới nhất được ghi nhận cho mỗi stack, bao gồm nguồn, tác nhân thực hiện và bản phát hành nếu có ghi nhận. Điều này không chứng minh những gì đang chạy ở hiện tại. Bảng ứng dụng cũ tách riêng lưu giữ các bản ghi cũ hơn, nơi các nhãn phiên bản được yêu cầu và trạng thái thành công trước đây không xác lập một lần triển khai tạo tác. Luồng thay đổi cũ của nó đã bị vô hiệu hóa ở cả RPC lẫn Console; hãy sử dụng quy trình phát hành/stack để triển khai hoặc quay lại bản phát hành trước đó.

Các quan sát truyền tải bám theo dự án và stack đang chọn, bao gồm cả các cấu hình được nhập vào. Mỗi hàng hiển thị nút, ứng dụng, giai đoạn cuối cùng và thông điệp chẩn đoán. **Transfer details** cung cấp ID thao tác, thời điểm quan sát và ID bản phát hành nếu có. Một quan sát cũ hoặc bị gián đoạn cho thấy trạng thái hoàn tất là chưa xác định. Các controller phiên bản cũ hơn có thể trả về các quan sát chưa gán nguồn, nằm trong một danh sách mở rộng riêng. Trang chỉ yêu cầu các chế độ xem mà người dùng hiện tại được cấp phép. CLI cung cấp cùng các quan sát này thông qua lệnh `omnitron stack progress`.

### Cảnh báo {#alerts}

Mở **Alerts** trong thanh điều hướng toàn cục để xem cảnh báo trên tất cả các workspace.
Khi thanh trạng thái hiển thị số lượng cảnh báo đang kích hoạt, hãy chọn mục đó để đi thẳng tới **Active
Alerts** tại `/alerts#firing`. Cách này cũng hoạt động từ một workspace dự án. Liên kết
trên thanh trạng thái yêu cầu quyền đọc tóm tắt cảnh báo, cảnh báo đang hoạt động
và các quy tắc.

Thông báo trên máy tính và âm thanh sử dụng quyền đọc cảnh báo đang hoạt động. Lần đọc
thành công đầu tiên sẽ ghi nhận những cảnh báo đã đang kích hoạt. Các cảnh báo tiếp theo có mức độ nghiêm trọng
bằng hoặc cao hơn mức đã chọn trong **Settings** có thể thông báo cho bạn từ bất kỳ trang nào, bao gồm cả
tab chạy nền. Việc thu hồi quyền truy cập hoặc đăng xuất sẽ hủy bỏ các lượt đọc đang chờ xử lý. Một phiên
được cấp quyền mới sẽ bắt đầu với danh sách cảnh báo đang hoạt động riêng của nó.

Danh sách đang hoạt động hiển thị tối đa 100 cảnh báo đang kích hoạt gần nhất cùng với
mức độ nghiêm trọng, thông điệp và thời điểm kích hoạt. Một cảnh báo đã được xác nhận vẫn nằm trong danh sách
cho đến khi được giải quyết. Nếu các cảnh báo hết trước khi bạn mở liên kết, mục này sẽ
hiển thị rằng không có cảnh báo nào đang hoạt động. Việc xác nhận cảnh báo và chỉnh sửa
quy tắc của cảnh báo đều yêu cầu quyền tương ứng.

### Pipeline {#pipelines}

Mở **Pipelines** để chỉnh sửa các định nghĩa và **Runs** để kiểm tra các bước của một lượt chạy đã được ghi nhận. Từ phiên bản 0.4.13, workspace được chọn sẽ lọc các định nghĩa theo target hiện tại của chúng và lọc các lượt chạy theo những target được lưu tại thời điểm tiếp nhận. Một định nghĩa có target nằm trên nhiều stack sẽ xuất hiện trong từng workspace khớp tương ứng. Một biên nhận cũ chỉ có thông tin dự án sẽ xuất hiện dưới mục **All stacks** của dự án đó. Từ một lượt chạy bị gián đoạn, hãy dùng **Inspect remote receipts** để kiểm tra target hoặc **Continue remaining steps** để tiếp tục phần công việc đã được rà soát.

### Trace {#traces}

`/traces` — trình xem trace phân tán. Bao gồm danh sách trace kèm bộ lọc,
biểu đồ waterfall cho từng trace và chế độ xem bản đồ dịch vụ. Được cung cấp dữ liệu bởi
`OmnitronTraces`.

### Node {#nodes}

`/nodes` — danh mục các node trong fleet. Trên từng node:
- Trạng thái, hostname, dấu thời gian thấy lần cuối.
- Thanh uptime (90 ngày với các đoạn màu xanh lá/vàng/đỏ — được cung cấp dữ liệu bởi
  `getUptimeBar`).
- Thời điểm kiểm tra sức khỏe được ghi nhận gần nhất sẽ làm mới cùng trạng thái node, độc lập với quá trình tổng hợp lịch sử chậm hơn. Khi không đọc được lịch sử, hệ thống giữ lại bằng chứng gần nhất và hiển thị cảnh báo.
- Kiểm tra kết nối SSH.
- Các thao tác trên từng node: drain, xóa, chỉnh sửa.
- Khi chỉnh sửa host, cổng SSH, người dùng hoặc phương thức xác thực của một node, mọi bản nháp thông tin xác thực SSH đã nhập sẽ bị xóa và nút **Save** sẽ bị chặn cho đến khi một khóa trong danh sách hoặc mật khẩu được chọn tường minh cho đích mới; các khóa được phát hiện sẽ không bao giờ được tự động chọn. Đổi tên node vẫn giữ nguyên thông tin xác thực đã lưu. Thay thế một khóa đã mã hóa yêu cầu nhập passphrase mới hoặc đánh dấu tường minh tùy chọn xóa passphrase đã lưu. Mất quyền truy cập phát hiện khóa chỉ xóa các trường khóa và passphrase.
- **Diagnose** báo cáo trạng thái tham gia cluster và các thao tác nhận lệnh mà backend đó công bố. Dữ liệu tham gia bị thiếu từ daemon phiên bản cũ sẽ được hiển thị là không xác định.

Trong **Nodes → Managed backend updates**, quản trị viên chọn bản build và
thứ tự máy chủ. **Stage from controller catalog** phân phối một runtime đóng gói khớp tương ứng
đến từng máy chủ. Bước chuẩn bị trả về một liên kết ngay lập tức và hiển thị tiến trình
kiểm định. Hãy rà soát ứng viên, chủ sở hữu và đích khôi phục của từng máy chủ trước khi chọn
**Apply reviewed plan**. Người xem có thể mở lại biên nhận để xem phần nào đã hoàn tất và
quá trình thực thi đã dừng tại đâu. Xem [bàn giao fleet](./backend-handoff.md#upgrade-a-fleet-of-managed-backends)
để biết cách chuẩn bị artifact, các lệnh CLI và quy trình khôi phục.

### Sao lưu {#backups}

Mở **Infrastructure → Backups** (`/backups`, phạm vi hệ thống) để kiểm tra mức độ bao phủ
sao lưu, bản ghi lưu trữ và biên nhận thao tác mà không thực hiện thay đổi trạng thái. Trang này
yêu cầu ít nhất một trong các quyền `OmnitronBackups.getBackupStatus`,
`OmnitronBackups.listBackups` hoặc `OmnitronBackups.listOperations`. Mỗi tab tải
độc lập khi mở với nút **Refresh** thủ công và ẩn các dòng trước đó
nếu thao tác đọc thất bại:

- **Coverage** (`getBackupStatus`): cảnh báo tạm dừng tiếp nhận hoặc thao tác chưa được xác nhận,
  các lịch trình đã cấu hình (lần chạy tiếp theo, kết quả lần đạt gần nhất, số lượt thất bại,
  bị bỏ qua và bị loại trừ), các ngoại lệ theo lịch và mức độ bao phủ theo từng stack.
- **Archives** (`listBackups`): bảng có thể tìm kiếm theo origin, cơ sở dữ liệu, bucket hoặc
  archive ID kèm ngày UTC và kích thước, ghi chú rõ các origin cũ chưa được ghi nhận
  và phạm vi object-body.
- **Operations** (`listOperations`): các biên nhận sao lưu/khôi phục đang chờ xử lý và đã được rà soát,
  bao gồm mã thao tác và các trạng thái `Reviewed · outcome still unknown`.

Các bản ghi lưu trữ và tên lịch trình hiển thị được lấy từ chỉ mục của controller; chúng
không xác minh khả năng kết nối tới đích hay chứng minh mức độ sẵn sàng khôi phục. Hãy sử dụng
[`omnitron backup`](./cli.md#backups) để thực hiện thay đổi và khôi phục vận hành.

### Dự án {#projects}

`/projects` — danh sách các dự án đã đăng ký. Cho phép thêm / quét / xóa
dự án. Bộ chuyển đổi trên thanh tiêu đề sẽ liệt kê các dự án này.

### Hệ thống {#system}

Mở `/system` để kiểm tra host đang chạy daemon. **Host** chọn daemon đang kết nối hoặc một node mesh đã đăng ký khi vai trò của bạn cho phép đọc từ xa. Node được chọn và tab chi tiết nằm trong URL. Mỗi lần đọc xác định rõ host báo cáo, thời điểm thu thập và thời lượng. **Live** thực hiện thăm dò mỗi 5 giây khi tab đang hiển thị. Hãy tạm dừng chế độ này để so sánh số liệu hoặc dùng **Refresh system snapshot** để lấy một quan sát đơn lẻ.

Trong Omnitron 0.4.15, **Inspect storage** mở các chỉ số phần cứng khi host được chọn báo cáo lỗi. Trên tab **Storage**, trạng thái phần cứng và dung lượng hệ thống tệp vẫn hiển thị độc lập với nhau. Bạn có thể xem có bao nhiêu thành viên mirror đang đồng bộ ngay cả khi hệ thống tệp còn nhiều dung lượng trống. Xem [Chẩn đoán mirror bị suy giảm](diagnostics.md#host-storage-health).

Controller yêu cầu node được chọn cung cấp snapshot của chính nó qua mạng mesh đã xác thực. Cả hai đầu đều phải hỗ trợ thao tác đọc này. Nếu một node cũ từ chối thông tin xác thực mesh, trang sẽ nêu tên node và quyền cần kiểm tra. Vai trò viewer có thể chọn một node. Thông tin xác thực của node chỉ có thể trả lời cho chính host của nó.

Tải CPU, bộ nhớ đã cấp phát, điểm gắn kết đầy nhất và thông lượng mạng dùng chung một bản tóm tắt gọn nhẹ. **Overview** bao gồm thời gian hoạt động của host và daemon, bộ nhớ tiến trình, bản build được báo cáo và tải theo từng lõi có thể mở rộng. **Storage** liệt kê tất cả các điểm gắn kết được báo cáo theo mức độ sử dụng cùng số byte khả dụng. **Network** liệt kê các giao diện mạng ngoài được báo cáo với cả hai họ IP và tốc độ liên kết. Trên các peer đã cập nhật, tốc độ sẽ tổng hợp các giao diện mạng ngoài đang hoạt động ngay khi có mẫu dữ liệu. Các peer cũ hơn báo cáo phạm vi lấy mẫu mạng ban đầu của chúng.

Một snapshot không đầy đủ sẽ nêu tên từng collector bị thiếu cùng lý do. Một peer không khả dụng vẫn giữ quan sát cuối cùng của riêng nó kèm theo cảnh báo. Chuyển đổi host sẽ xóa kết quả đọc trước đó. Snapshot cũ hơn 15 giây sẽ được đánh dấu là cũ (stale). Đồng hồ từ xa chạy nhanh hơn quá 15 giây sẽ được báo cáo riêng. CLI và các agent có thể lấy cùng snapshot đó bằng lệnh `omnitron --json system --node <id>`.

### Trình tạo Dashboard {#dashboard-builder}

Mở `/dashboard-builder`, chọn một dashboard, sau đó chọn **Edit layout**. **Add panel** cho phép bạn chọn số lượng ứng dụng và tổng tài nguyên, lịch sử CPU hoặc bộ nhớ được lưu giữ, các lỗi và lượt khởi động lại, runtime của controller, hoặc các cảnh báo đang kích hoạt. Đặt tiêu đề, độ rộng và tên ứng dụng chính xác tùy chọn. Một panel ứng dụng sẽ đi theo dự án và stack đang được chọn. Các panel của controller xác định phạm vi của chúng một cách tường minh.

Sử dụng các tùy chọn của panel để chỉnh sửa, di chuyển lên trước hoặc ra sau, hoặc xóa panel đó. Các thao tác này hoạt động được bằng bàn phím. Các thẻ tự động sắp xếp lại thành một cột trên màn hình hẹp. Thao tác **Data** của biểu đồ mở ra chính xác các dữ liệu quan sát phía sau nó. Biểu đồ lịch sử sử dụng các mẫu được lưu giữ với dấu thời gian gốc. Các mẫu bị thiếu sẽ để lại khoảng trống. Nguồn không khả dụng hoặc thiếu quyền sẽ hiển thị trên panel bị ảnh hưởng. Một yêu cầu cảnh báo thất bại không thể biến thành số đếm bằng 0.

Khi **Live** đang tạm dừng, việc chọn một nguồn dữ liệu hoặc khung thời gian lịch sử khác sẽ đọc dữ liệu một lần. **Refresh** yêu cầu lấy thêm một quan sát mới.

**Dashboard options → Settings** thay đổi tên, chu kỳ làm mới và khung thời gian lịch sử. **New dashboard** khởi tạo một bảng trống. **Duplicate** tạo ra một bố cục độc lập. **Export layout** và **Import layout** chuyển đổi JSON có phiên bản giữa các trình duyệt. Thao tác nhập sẽ kiểm tra tính hợp lệ của bố cục và tạo một dashboard riêng biệt. Các chỉnh sửa bố cục được lưu trong trình duyệt này. Nếu bộ nhớ từ chối ghi, hãy xuất bố cục phiên làm việc trước khi đóng. Tài liệu xuất ra chứa định nghĩa panel và bộ lọc. Các số liệu đo lường và quyền hạn đến từ Console tiếp nhận.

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
`omnitron_token` (thông qua `SessionTokenStorage` của Prism). Đăng xuất
sẽ xóa khóa này và gọi `OmnitronAuth.signOut({ sessionId })`. Các
phương thức `signIn`, `validateToken`, `validateSession`, `refreshSession` và `signOut`
khai báo quyền truy cập truyền tải ẩn danh. Session ID vẫn là thông tin xác thực dạng bearer; thao tác đăng xuất đã xác thực sẽ kiểm tra thêm quyền sở hữu.

## RBAC trong giao diện người dùng {#rbac-in-the-ui}

Ứng dụng web sử dụng ba vai trò người dùng của daemon (`viewer`, `operator`, `admin`) thông qua `OmnitronAccess.describe()`. Phản hồi được xây dựng từ các RPC decorator và quy tắc phân quyền đang hoạt động. Không có ma trận vai trò nào được duy trì độc lập trên trình duyệt.

| Giao diện | Hành vi |
| --- | --- |
| Điều hướng và các trang được bảo vệ | Chỉ hiển thị khi phương thức đọc nền tảng được cấp quyền (`/audit` yêu cầu cả `OmnitronAudit.available` và `OmnitronAudit.list`; `/pipelines` của dự án yêu cầu `OmnitronPipelines.listWorkspace`; `/backups` yêu cầu bất kỳ quyền đọc nào của `OmnitronBackups`) |
| Các điều khiển và hộp thoại thay đổi dữ liệu | Ẩn đi khi không có quyền năng RPC tương ứng |
| Quyền truy cập | Hiển thị các quyền phương thức của tài khoản hiện tại; các điều khiển tài khoản quản trị viên yêu cầu quyền riêng |
| Workspace SSH | Chỉ dành cho quản trị viên, với kiểm tra phiên hoạt động trực tiếp và quyền sở hữu trên mọi thao tác |
| Cài đặt | Tùy chọn tài khoản/phiên hiện tại và đổi mật khẩu |

`useAccess()` và `Can` tiêu thụ các quyền năng `service.method` có kiểu định sẵn; `AccessBoundary` sử dụng điểm vào xác thực chỉ dành cho guard của Prism. Việc xác minh bị thiếu hoặc thất bại sẽ không cấp bất kỳ quyền nào. Daemon thực thi độc lập mọi yêu cầu. Xem [Quyền truy cập Console](./access.md) để biết các giới hạn và điểm mở rộng.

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

Console sử dụng hai phương thức truyền tải cho cùng một Netron API. Các lời gọi định kiểu như `OmnitronLogs.queryLogs` và `OmnitronNodes.getKernelRollout` sử dụng truyền tải HTTP dưới `/netron/`. Các sự kiện đẩy (push) sử dụng truyền tải WebSocket tại `/ws`. Trình duyệt xác thực peer Netron của mình và đăng ký nhận sự kiện thông qua `OmnitronEvents`.

Ứng dụng web đăng ký thông qua một `DaemonWsClient` duy nhất
(`src/netron/ws-client.ts`) cấp dữ liệu cho store thời gian thực dùng chung.
Thanh trạng thái duy trì một lượt đăng ký xuyên suốt phiên Console đã xác thực,
bao gồm cả khi truy cập trực tiếp vào Access, Files hoặc Terminal. Các lượt đăng ký của trang dùng chung
kết nối đó; việc rời khỏi một trang không làm ngắt kết nối của thanh trạng thái.

**Live** có nghĩa là cả quá trình xác thực và đăng ký sự kiện đều đã thành công.
**Polling** có nghĩa là cơ chế đẩy không khả dụng và việc thăm dò có giới hạn sẽ cung cấp các cập nhật.
Giải phóng consumer cuối cùng sẽ đặt lại trạng thái kết nối ngay lập tức; một trang đã
kết nối trước đó không thể để lại chỉ báo Live bị lỗi thời. Việc đăng xuất và các phiên
bị thu hồi sẽ đóng các lượt đăng ký của chúng. Các quy tắc này áp dụng cho mọi vai trò được cấp quyền.

## Các chế độ build / chạy {#build--run-modes}

### Chế độ dev {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

RPC client sử dụng `baseUrl` tương đối, nên Vite dev server
proxy daemon cho nó (xem `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP của daemon) và `/ws` → transport
Netron WebSocket của daemon trên `:9802`. Daemon phải đang
chạy sẵn (`omnitron up`).

Dev server được đặt có chủ đích tại cổng `9810`, nằm ngoài dải `9800`–`9803`.
Trước đây nó từng yêu cầu cổng `9802` — chính là cổng WebSocket của daemon — nên
không thể khởi động khi daemon mà nó kết nối tới đang chạy,
và proxy `/ws` của chính nó lại trỏ ngược về chính nó. Đăng nhập bằng cùng tài khoản bạn dùng cho
bản build production — migration `001_initial_schema` tạo sẵn một
người dùng `admin` duy nhất với mật khẩu `admin` trong lần khởi động daemon đầu tiên, và
mật khẩu phải được đổi qua Settings → Security trước khi mở ra bên ngoài. Quá trình khởi động Console sẽ quay về dùng loopback trong khi tài khoản seed này vẫn đang được sử dụng. Một master sẽ từ chối đăng ký TCP/HTTP/WebSocket công khai cho đến khi bước kiểm tra thông tin xác thực xác nhận seed không còn được chấp nhận; nếu bước kiểm tra không khả dụng thì việc công bố cũng bị từ chối.

### Bản build production {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Bundle đã biên dịch nằm trong `webapp/dist/`. Nó **không** được phục vụ
trực tiếp bởi daemon — `omnitron webapp start` khởi chạy một
container `omnitron-nginx` gắn `dist/`, phục vụ trên cổng
`:9800`, và reverse-proxy `/netron/*` tới HTTP listener của daemon
(`:9801`) và `/ws` tới transport WebSocket của daemon (`:9802`).

Một container nginx đang chạy có thể đọc trực tiếp thư mục này. Để xác thực
trong khi Console đang phục vụ lưu lượng truy cập, hãy sử dụng [bản build cô lập](#publishing-console-updates)
từ thư mục gốc của kho lưu trữ Omni. Thư mục đầu ra phải là thư mục mới.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Hãy kích hoạt backend và frontend cùng lúc khi một thay đổi bổ sung các dịch vụ RPC.
`OmnitronAccess` và `OmnitronTerminal` được đăng ký trong quá trình khởi động master;
chỉ sao chép các tài nguyên trình duyệt thì không thể kích hoạt chúng. Hãy lên kế hoạch khởi động lại daemon xung quanh
các workload được giám sát, xác minh các dịch vụ mới qua CLI, rồi mới chuyển đổi
các tài nguyên được phục vụ. Giữ lại frontend trước đó để có thể rollback.

Trước khi khởi động lại, hãy ghi lại trạng thái của từng ứng dụng và trạng thái tiến trình con,
không chỉ tổng số lượng đang online. Kiểm tra rằng các tệp thực thi native vẫn tồn tại,
đồ thị phụ thuộc đã cài đặt phân giải đúng instance Titan dự định, và
các kiểm tra runtime bất biến đều đạt. Các tiến trình chạy lâu có thể vẫn khỏe mạnh
sau khi các phụ thuộc trên đĩa của chúng đã trở nên không tương thích với một lần khởi động mới.

Bảo toàn backend, frontend, cấu hình trước đó, snapshot cơ sở dữ liệu nhất quán,
các tệp lockfile và các artifact phụ thuộc thực tế. Chỉ một bản sửa đổi mã nguồn hoặc một
manifest mã băm thôi thì không thể tái tạo một runtime liên kết phát triển chưa được lưu trữ.
Không thay thế mã băm toàn vẹn cũ của một thử nghiệm để nạp các phụ thuộc mới;
hãy đăng ký một nhánh tiếp nối riêng biệt và giữ lại các kết quả trước đó của nó.

Sau khi kích hoạt, hãy xác minh các quyền hiệu lực bằng `omnitron access show`,
so sánh mọi tiến trình đang chạy trước đó với đường cơ sở, và kiểm tra tình trạng sức khỏe của ứng dụng
bên cạnh trạng thái tiến trình. Kiểm thử các giao diện admin, operator và viewer,
việc thu hồi phiên làm việc và một kết nối SSH được xác minh độc lập. Xác minh rằng
các thay đổi tin cậy và sự kiện vòng đời terminal xuất hiện trong Audit. Xóa các tài khoản
kiểm thử tạm thời và đóng các shell kiểm thử sau khi xác minh.

### Mở webapp {#open-the-webapp}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron webapp build` | Biên dịch bundle (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Khởi chạy container `omnitron-nginx` phục vụ tệp tĩnh + gateway (`-f`/`--force` tạo lại container) |
| `omnitron webapp stop` | Dừng và xóa container nginx |
| `omnitron webapp status` | Báo cáo xem container console có đang chạy / khỏe mạnh hay không |
| `omnitron webapp open` | Mở webapp đang chạy trong trình duyệt hệ thống (khởi động trước nếu đang dừng) |

Mọi lệnh vòng đời Console đều hỗ trợ `--json` với một kết quả có cấu trúc duy nhất và
không có văn bản tiến trình. Một thao tác tiếp theo bị lỗi sau khi khởi động thành công được báo cáo là
`outcome: "applied"`, thay vì ngụ ý rằng Console đã bị dừng trở lại.
Dùng `omnitron --json webapp status` để kiểm tra trạng thái container quan sát được;
xem [Đầu ra CLI và kết quả vòng đời](./cli.md#webapp-console-ui).


## Bộ chuyển đổi dự án {#project-switcher}

Thanh tiêu đề hiển thị workspace được định danh bởi URL hiện tại. Sử dụng menu workspace để quay lại một dự án. Khi mở liên kết tới một dự án khác, bạn sẽ được đưa tới chủ sở hữu của tài nguyên đó, ngay cả khi mở trong tab mới. Nút Quay lại (Back) của trình duyệt sẽ trở về địa chỉ trước đó cùng bộ lọc stack của nó.

## Dữ liệu trống và không khả dụng {#empty--error-states}

Một bản kiểm kê hoàn tất với số lượng mục bằng không sẽ hiển thị trạng thái trống. Lỗi đọc ban đầu
sẽ hiển thị thông báo lỗi kèm hành động thử lại. Khi một lần làm mới thất bại sau khi
đã thành công trước đó, các trang giữ lại quan sát gần nhất sẽ gắn nhãn dữ liệu là cũ (stale).
Việc từ chối truy cập sẽ xóa các giá trị được bảo vệ trong chế độ xem bị ảnh hưởng. Một phản hồi đến muộn
từ chế độ xem trước đó không thể điền lại dữ liệu vào đó. Hãy kiểm tra workspace hiện tại
và quyền truy cập trước khi thử lại.

## Đặc điểm hiệu năng {#performance-characteristics}

- **Chia nhỏ mã (Code-splitting)** — mỗi trang được tải lười với `React.lazy`.
- **HMR** — Vite + SWC; phản hồi tức thì ở chế độ dev.
- **Polling + push** — các trang thăm dò (poll) daemon theo chu kỳ và
  store thời gian thực `zustand` dùng chung áp dụng các sự kiện được đẩy xuống; không có
  lớp cache TanStack/React Query.
- **WebSocket** cho các subscriber `OmnitronEvents` — một
  socket `DaemonWsClient` trên mỗi tab.

## Thêm một trang mới {#adding-a-new-page}

1. Đặt trang dưới `src/pages/` và đăng ký route tải lười của nó trong `src/routes/index.tsx`.
2. Khai báo phạm vi hệ thống hoặc dự án của trang, các quyền RPC bắt buộc và hỗ trợ bộ lọc stack trong `src/routes/navigation.tsx`. Thanh bên, bảng lệnh (command palette) và route guard đều đọc cùng một định nghĩa này. Sử dụng trình tạo URL workspace dùng chung cho các liên kết tới tài nguyên.
3. Đọc dữ liệu thông qua dịch vụ Netron có kiểu dữ liệu rõ ràng trong `src/netron/client.ts`. Tái sử dụng inventory dùng chung cho dữ liệu dự án và `usePolledResource` cho các dữ liệu được làm mới độc lập.
4. Kiểm thử việc truy cập trực tiếp, thay đổi workspace và vai trò có đặc quyền tối thiểu có thể sử dụng trang.

## Các anti-pattern cần tránh {#anti-patterns}

- **Lưu bí mật trong `localStorage`.** Chỉ sử dụng auth token;
  đối với các bí mật thực sự, `OmnitronSecrets` của daemon mới là nơi
  phù hợp.
- **Polling thay vì đăng ký lắng nghe (subscribe).** Khi `OmnitronEvents`
  đã phát ra sự kiện thay đổi, hãy dùng nó — giúp giảm rất nhiều
  lượt gọi RPC khứ hồi tới daemon.
- **Bỏ qua `AuthGuard`.** Mọi route được bảo vệ phải nằm
  bên dưới wrapper `<AuthGuard>`; các bước kiểm tra xác thực rời rạc ở từng trang
  sẽ dễ bị lệch nhau.
- **Gọi trực tiếp daemon bằng `fetch`.** Hãy dùng các proxy dịch vụ có định kiểu
  từ `src/netron/client.ts` — chúng mang theo
  bearer token và cung cấp cho bạn kiểu dữ liệu đầu-cuối từ các DTO của daemon.

## Quản trị SSH và vai trò {#ssh-and-role-administration}

[Không gian làm việc SSH](./terminal.md) cung cấp các tab terminal độc lập, chế độ chia khung (split view), tìm kiếm, xem xét nội dung dán và vòng đời CLI/backend dùng chung thông qua Xec. Nó được tải lười và giữ nguyên trạng thái được gắn (mounted) khi điều hướng qua lại sau lần sử dụng đầu tiên.

[Quản lý truy cập](./access.md) hiển thị chính sách của daemon đang chạy cho mọi vai trò người dùng. Quản trị viên có thể tạo tài khoản, thay đổi vai trò và thu hồi phiên làm việc. Các thay đổi tài khoản và các dòng audit của chúng được commit cùng nhau; các truy vấn danh bạ tài khoản không bao giờ trả về mã băm mật khẩu hay bí mật xác thực hai yếu tố.

## Điều hướng gọn nhẹ và thao tác cuộn {#compact-navigation-and-scrolling}

Các trang của Console sử dụng một đường dẫn breadcrumb duy nhất để xác định vị trí và điều hướng. Một tiêu đề cấp một ẩn và tiêu đề tab trình duyệt giữ lại tên trang nhằm hỗ trợ khả năng tiếp cận. Các breadcrumb cấp cha sử dụng định tuyến phía client, vì vậy việc chuyển đổi giữa các mục vẫn giữ nguyên các workspace đang gắn kết và các phiên SSH của chúng. Các thao tác của trang vẫn nằm cạnh đường dẫn breadcrumb; các tiêu đề nội dung vẫn định danh cho các thẻ và tiểu mục.

Mục đang hoạt động trên thanh bên xác định phần sở hữu tài nguyên đang mở. Các breadcrumb cấp cha liên kết đến các danh mục mà người vận hành có quyền đọc. Nút Quay lại của trình duyệt khôi phục trang nguồn với đúng workspace và bộ lọc ban đầu.

Khung ứng dụng chiếm toàn bộ khung nhìn khả dụng. Phần đầu trang, điều hướng và thanh trạng thái nằm gọn trong cửa sổ, trong khi các trang thông thường cuộn trong vùng chính. Các khung SSH và canvas topology tự quản lý thao tác cuộn bên trong. Thanh trạng thái sẽ ẩn dần các chi tiết phụ trên màn hình hẹp trong khi vẫn giữ lại trạng thái kết nối và tình trạng ứng dụng. Các token giao diện của Prism cung cấp màu nền terminal, màu chữ, con trỏ và vùng chọn.


### Phản hồi cho các thao tác {#feedback-for-operations}

Các tác vụ do người dùng kích hoạt sẽ phản hồi ngay lập tức tại vị trí thực hiện. `OperationStatus` dùng chung của Console hiển thị tên thao tác, ngữ cảnh liên quan và thời gian đã chờ; các nút tải của MUI ngăn chặn việc gửi yêu cầu lặp lại. Sau mười giây, trạng thái sẽ thông báo rõ rằng hệ thống vẫn đang chờ xác nhận. Đây là các chỉ báo trạng thái chờ, không phải ước lượng tiến độ. Trình đọc màn hình nhận trạng thái thao tác mà không phát thông báo mỗi giây; các tùy chọn giảm chuyển động cũng được tôn trọng.

Kết nối/đóng SSH, mở và lưu tệp, điều khiển truyền tải, thay đổi tài khoản và vai trò, nhập stack, đọc/lập kế hoạch/thay đổi topology, lưu định nghĩa tự động hóa, dọn dẹp bản phát hành và làm mới node thủ công đều sử dụng cơ chế phản hồi này. Lỗi vẫn hiển thị trong hộp thoại hoặc workspace nơi thao tác được yêu cầu. Các thao tác thay đổi dữ liệu không tự động thử lại. Thời gian chờ yêu cầu hết hạn không được mô tả là bằng chứng cho thấy thao tác từ xa đã thất bại hoặc bị hủy.

Trong quá trình làm mới nền, chế độ xem được cấp quyền hiện tại có thể giữ lại kết quả đọc thành công gần nhất. Một thao tác làm mới tường minh sẽ hiển thị trạng thái chờ riêng. Các tiến trình truyền tải giữ lại tiến độ byte/tệp từ daemon; một lần tải lên đang chờ công bố không đồng nghĩa với hoàn tất chỉ vì toàn bộ byte đã được truyền đi.

Hợp đồng thiết kế cho mọi thao tác mới đều giống nhau: ghi nhận ngay lập tức, trạng thái chờ trung thực, kết quả đã xác nhận hoặc lỗi có hướng xử lý, và chi tiết khi cần. Giữ phản hồi chính ngay cạnh phần tử điều khiển khởi tạo; tránh trùng lặp biểu ngữ và hộp thoại. Trạng thái hoàn tất chưa xác định là một trạng thái riêng biệt, không bao giờ là thành công hay một tỷ lệ phần trăm bịa đặt. Tiêu điểm bàn phím và thông báo trạng thái hỗ trợ tiếp cận là một phần của thao tác, không phải một chế độ tương tác bổ sung.

CLI và các agent phải nhận được cùng các nhóm kết quả và ID chẩn đoán như Console. Trong HTTP RPC, các mã lỗi số ổn định phân biệt giữa từ chối truy cập (403), mất danh tính (401), xung đột (409) và thẩm quyền không khả dụng (503). Cả biểu tượng xoay chờ lẫn chuỗi lỗi tiếng Anh đều không phải là hợp đồng cho tự động hóa.

### Đọc một sự kiện nhật ký mở rộng {#reading-an-expanded-log-event}

Một sự kiện mở rộng tiếp nối hàng đã chọn trên cùng một bề mặt, với dải màu nhấn cấp độ hẹp và ngữ cảnh được căn chỉnh, phân tách bằng các đường chia mảnh. Thông điệp nhiều dòng giữ nguyên dấu ngắt dòng và các chuỗi dài tự xuống dòng trong phạm vi khung nhìn. Trên cửa sổ hẹp, thông điệp chuyển xuống dưới phần thời gian, ứng dụng và cấp độ, còn các trường siêu dữ liệu được xếp chồng lên nhau.

Nhấn **Enter** hoặc **Space** trên hàng để mở rộng. Nhấn **Escape** để thu gọn sự kiện và đưa tiêu điểm trở lại nút đóng mở. Các trường ứng dụng, thời gian sự kiện và thời gian thu thập, luồng nguồn, trace và các nhãn vẫn đọc được mà không cần mở thẻ JSON. **Raw event** hiển thị đầy đủ bản ghi gốc, bao gồm số thứ tự thu thập và siêu dữ liệu tiếp nhận. **Copy JSON** sao chép bản ghi đó và báo lỗi clipboard kèm phương án dự phòng văn bản có thể bôi đen chọn.

### Bảng, bộ lọc và lớp phủ {#tables-filters-and-overlays}

`Table` và `AdminDataTable` dùng chung của Prism gói gọn thao tác cuộn ngang bên trong `TableViewport`. Đặt tiêu điểm vào một vùng bảng có tên để cuộn bằng bàn phím; các hàng có `onRowClick` cũng nhận phím Enter và Space mà không chặn các liên kết hoặc nút lồng bên trong. Phân trang nằm ngoài vùng các hàng cuộn và tự sắp xếp lại khi vùng chứa bị hẹp. `maxHeight` giới hạn chiều cao của các hàng, không giới hạn phần phân trang. Console cấp cho các bảng vận hành rộng một chiều rộng tối thiểu dễ đọc thay vì ép các cột vừa khít vào cửa sổ.

Audit là lịch sử các thao tác control-plane xuyên suốt các dự án, chỉ dành cho quản trị viên; bộ chọn workspace không thu hẹp phạm vi của nó. Các bộ lọc tài nguyên, thao tác và tác nhân được hiển thị tường minh. Mỗi hàng hiển thị dấu thời gian gọn nhẹ, thao tác, kết quả và tác nhân. Mở rộng hàng bằng cách nhấp chuột, nhấn Enter hoặc Space để xem thời gian chính xác, tài nguyên, nguồn gốc và chi tiết có cấu trúc thông qua cùng trình kết xuất trường như nhật ký ứng dụng. Nhấn Escape để thu gọn chi tiết. Các định danh dài tự xuống dòng bên trong hàng.

Huy hiệu tác nhân vẫn giữ sự phân biệt giữa **Local client** (`omnitron-local`, CLI hoặc MCP được tiếp nhận qua Unix socket riêng tư), **System** (hành động của chính daemon), **Service** (một thực thể control-plane khác) và **User** (một tài khoản Console). Danh tính đầy đủ được lưu trữ vẫn sẵn có trong phần chi tiết; huy hiệu không tự đặt ra tên người dùng hoặc gộp các thực thể khác nhau.

**Load older** cố định trang đang hiển thị và bám theo ID của mục cuối cùng. Máy chủ sắp xếp các mục trùng dấu thời gian theo ID và so sánh dấu thời gian bên trong PostgreSQL, nhờ vậy độ chính xác dấu thời gian thấp hơn của JavaScript không thể làm bỏ sót bản ghi. **Resume** hoặc **Refresh** quay lại trang mới nhất. Con trỏ đã bị xóa yêu cầu phải làm mới; một lịch sử không khả dụng sẽ không bị biểu diễn như một nhật ký trống hoạt động bình thường. Các chi tiết có cấu trúc được giới hạn kích thước và thông tin xác thực được ẩn bớt khi cả ghi lẫn đọc, bao gồm cả các mảng lồng nhau từ các bản ghi cũ hơn. Các phần giữ chỗ `[object]` từ dữ liệu lịch sử không thể khôi phục thông tin vốn chưa từng được lưu trữ.

Access sử dụng một menu thao tác tài khoản gọn nhẹ, bảng tham chiếu vai trò có thể thu gọn và ô tìm kiếm quyền có thể xóa nhanh kèm trạng thái không có kết quả khớp tường minh. Quyền hạn vẫn tiếp tục đến từ daemon; việc sắp xếp lại giao diện không làm thay đổi chính sách.

Biểu mẫu và menu kế thừa các tùy biến MUI của Prism. Hộp thoại lấp đầy các khung nhìn nhỏ bằng `100dvh`; nội dung bên trong cuộn được trong khi các nút thao tác vẫn dễ dàng tiếp cận. Các nhãn menu dài tự xuống dòng, các cặp trường biểu mẫu xếp chồng lên nhau trên cửa sổ nhỏ, và các thao tác tài khoản phụ trả tiêu điểm bàn phím về phần tử kích hoạt khi đóng. Mở hộp thoại xác nhận để rà soát một thao tác; việc chỉ mở menu hoặc biểu mẫu không thực thi thao tác đó.

Lựa chọn workspace sử dụng cùng menu MUI và khoảng cách của Prism như các thao tác trên hàng, điều khiển Select và menu ngữ cảnh. Các nhóm menu có khoảng cách đường phân chia đối xứng, và menu cuộn trong khung nhìn như một vùng điều hướng bàn phím duy nhất. Các phím mũi tên di chuyển giữa các mục; Home/End đi tới hai đầu danh sách. **Add project** mở biểu mẫu đăng ký hiện có và chỉ được cung cấp khi có quyền `OmnitronProject.addProject`; việc mở biểu mẫu không đăng ký bất cứ thứ gì.

Chạy toàn bộ kiểm thử của Console bằng lệnh `pnpm --dir apps/omnitron/webapp test`. Lệnh này bao gồm cả các kiểm thử trong `test/webapp` và các kiểm thử đặt cùng chỗ trong `webapp/src` sử dụng cùng các alias như bộ kiểm thử của gói, bao gồm cả các điểm kết nối node topology thực tế.

Console truyền `omnitronTheme` dùng chung từ Prism vào `PrismProvider`. Giao diện này cung cấp các bề mặt sáng và tối, hình khối thành phần và các trạng thái tương tác.

## Workspace tự động hóa {#automation-workspace}

Quản trị viên sử dụng **Pipelines** để chỉnh sửa các phụ thuộc tác vụ, chọn mục tiêu thực thi và rà soát định nghĩa chính xác trước khi bắt đầu một lượt chạy. Mở một lượt chạy đã ghi nhận để kiểm tra các bước và đầu ra của nó. [Thực thi và khôi phục pipeline](./automation.md)

**Flows** kết nối các nguồn, quyết định và đầu ra. Quản trị viên có thể kiểm thử một sự kiện mẫu và xem xét tác động đề xuất trước khi kích hoạt đồ thị trong workspace đã chọn. [Xây dựng luồng sự kiện](./flows.md)

**Agent Studio** kết nối người vận hành với một nhóm thông qua các trình kết nối gói đăng ký cục bộ. Trong workspace hệ thống, một buổi phỏng vấn có thể đề xuất mẫu khởi tạo dự án. Trong workspace dự án, cuộc hội thoại thuộc về dự án đó và có thể được giới hạn trong một stack. Người vận hành rà soát đề xuất. Việc tạo tệp và triển khai sử dụng quyền hạn và quy trình rà soát của các dịch vụ tương ứng. [Thử nghiệm Agent Studio](./studio.md#try-agent-studio)

## Cấu hình theo dõi {#watch-configuration}

Việc bật lại chế độ theo dõi sử dụng cấu hình khởi động hoặc tải lại được chấp nhận gần nhất của daemon, bao gồm cả cấu hình được chọn từ một dự án đã đăng ký. Nó không tự tìm kiếm lại một cấu hình không liên quan từ thư mục làm việc của bên gọi. Các trình theo dõi bản dựng cho các ứng dụng đã đăng ký xuất hiện trong cùng trạng thái theo dõi với các trình theo dõi tệp truyền thống.

Việc đọc định nghĩa, dựng bản dựng ban đầu và dựng lại khi theo dõi phân giải các nhãn nguồn trình biên dịch và thông tin chẩn đoán tương đối theo điểm vào nguồn. Chúng không phụ thuộc vào thư mục làm việc của tiến trình điều khiển. Mã nguồn gói trong workspace được biên dịch theo cùng chính sách phân giải đó; các gói đã cài đặt giữ nguyên danh tính phụ thuộc thời chạy của chúng.


## Workspace tệp {#file-workspace}

[Tệp](./files.md) cung cấp hai vị trí node độc lập theo dạng tab, chỉnh sửa văn bản có kiểm tra phiên bản và sao chép bền vững giữa các node. Các tab và khung nhìn bảng của Prism dùng chung khung ứng dụng Console; CodeMirror chỉ tải khi có tài liệu được mở. Các cửa sổ hẹp vẫn giữ cả hai bảng điều khiển sau một công tắc chuyển đổi A/B. Điểm xuất mặc định là `/`, bị giới hạn bởi quyền hạn quản trị viên và tài khoản hệ điều hành của daemon; cấu hình node có thể giới hạn thư mục gốc, đặt ở chế độ chỉ đọc hoặc vô hiệu hóa quyền truy cập. Việc chọn một thư mục sẽ hiển thị tường minh các chế độ tệp lưu trữ và đóng gói-và-khôi phục, với các định dạng được dò kiểm trên các node đã chọn. Tiến độ truyền tải phân biệt giữa ảnh chụp nhanh, mã hóa, byte mạng, khôi phục và công bố chưa hoàn tất; các lỗi dọn dẹp vẫn giữ một thao tác thử lại chuyên biệt.


## Hợp đồng API dùng chung {#shared-api-contracts}

Console và CLI dùng chung các hợp đồng truyền tải được xuất từ `@omnitron-dev/omnitron/dto/services`. Độ phủ sao lưu, truy vấn audit, tình trạng node, tiến độ triển khai và tiến độ dựng bản phát hành được khai báo trong tầng DTO chung; các phần triển khai của daemon sử dụng cùng các định nghĩa đó. Các xuất kiểu dịch vụ hiện có vẫn được giữ lại để tương thích. Việc kiểm tra kiểu của Console không nạp các phần triển khai của daemon, cơ sở dữ liệu hoặc dịch vụ, và một kiểm thử hồi quy đồ thị trình biên dịch thực thi ranh giới đó.

## Phát hành các bản cập nhật Console {#publishing-console-updates}

Từ bản checkout mã nguồn, `pnpm --filter @omnitron/console build` sẽ kiểm tra kiểu và
build vào một thư mục tạm trước khi phát hành. `omnitron webapp build`
cũng sử dụng cùng quy trình đó. Nó không bao giờ để Vite làm trống thư mục mà nginx đang phục vụ.

Các tài nguyên có mã băm (hashed assets) được đưa vào trước khi HTML mới được thay thế một cách nguyên tử, trong khi
thư mục được mount vẫn giữ nguyên tại chỗ. Các URL hiện có không thể thay đổi nội dung byte của chúng.
Trình phát hành giữ lại ít nhất ba thế hệ và thời gian ân hạn bảy ngày;
quá trình dọn dẹp chỉ xóa các tệp được ghi nhận trong sổ cái phát hành có nội dung byte
không thay đổi. Nó không bao giờ xóa các tệp không liên quan. Sổ cái và khóa ghi độc quyền
nằm cạnh `dist`, bên ngoài thư mục gốc web. Một trình phát hành bị buộc dừng sẽ để lại một khóa
kèm PID để kiểm tra; hãy xác minh tiến trình đã dừng trước khi xóa khóa đó.

Trình đóng băng runtime từ chối một gói có chứa thư mục `webapp` nhưng thiếu
`webapp/dist/index.html`. Hãy đính kèm đầy đủ Console đã được build sẵn trước khi đóng băng;
một gói không có giao diện (headless) có chủ đích sẽ bỏ qua hoàn toàn `webapp`. Không bao giờ chỉnh sửa một
runtime đã niêm phong để bổ sung các tài nguyên bị thiếu: hãy chuẩn bị một artifact hoàn chỉnh, xác minh nó, sau đó
kích hoạt nó thông qua quy trình [chuyển giao backend](./backend-handoff.md) và
đối chiếu lại container Console bằng `omnitron webapp start`.

Chỉ các phản hồi tài nguyên thành công mới được lưu vào bộ nhớ đệm: các URL có mã băm nội dung là bất biến;
các tài nguyên không có mã băm yêu cầu xác thực lại sau một giờ. Các phản hồi lỗi, bao gồm
các chunk bị thiếu (404), sử dụng `Cache-Control: no-store`. Điều này ngăn việc một tệp bị thiếu tạm thời
khiến trình duyệt bị kẹt ở một route lỗi sau khi khôi phục. Các trình duyệt
đã lưu bộ nhớ đệm những lỗi như vậy từ các phiên bản cũ hơn có thể cần tải lại hoàn toàn (hard reload).

Một tab đang mở sẽ giữ nguyên bản build đã tải của nó. Console so sánh ID bản build của mình với
phiên bản trong `/console-version.json` bằng
[trình theo dõi cập nhật Prism](../frontend/prism/components.md#update-notices).
Hai thông báo sau cung cấp **Reload** vì những lý do khác nhau.

- **Console update available.** Máy chủ đã báo cáo một ID bản build khác.
- **This page could not load.** Một tài nguyên không thể tải được. Hãy kiểm tra
  kết nối trước khi cho rằng đã có bản build mới.

Một route bị lỗi vẫn giữ nguyên các trình chỉnh sửa và terminal đang mở được mount. Hãy lưu bản nháp
và kiểm tra mọi thao tác đang chờ xử lý trước khi chọn **Reload**. Cơ chế bảo vệ thay đổi chưa lưu của trình chỉnh sửa tệp
cũng áp dụng cho việc tải lại chủ động. Console không tự động làm mới trang hoặc lặp lại một lệnh.

Từ thư mục gốc mã nguồn Omni, sử dụng `pnpm exec xec build-console --out-dir`
với một đường dẫn đích mới để kiểm tra, đóng gói và gắn dấu phiên bản cho một bản ứng viên. Để phát hành
từ một bản checkout đã được rà soát, hãy chạy lệnh sau. Lệnh này sẽ build lại
và cập nhật `webapp/dist` của bản checkout đó.

```bash
pnpm exec xec build-console
```

Giữ lại bản checkout đã được rà soát trước đó, tệp khóa và các tài nguyên để phục vụ khôi phục. Một bản cập nhật chỉ dành cho Console sẽ không khởi động lại
daemon, các ứng dụng hay các worker thử nghiệm. Việc cập nhật mã nguồn backend vẫn là một
[thao tác bảo trì daemon](./daemon.md#updating-a-source-runtime) riêng biệt.

Console cấu hình công cụ biểu đồ được Prism sử dụng với các trình kết xuất đường/miền (line/area) và cột (bar),
chú giải, tương tác bàn phím, thanh công cụ, tính năng xuất dữ liệu và chú thích.
Các thành phần tiêu dùng Prism khác vẫn giữ công cụ mặc định của chúng. Thêm các lệnh import biểu đồ bổ sung vào
`src/charts.ts` của Console khi đưa vào một loại biểu đồ khác. Các chunk MUI/Emotion
bảo toàn thứ tự khởi tạo mã nguồn; hãy kiểm thử ứng dụng đã build trên trình duyệt sau khi
thay đổi quy tắc chia chunk, chứ không chỉ dựa vào mã thoát thành công của trình đóng gói.

Bộ kiểm thử hồi quy của trình phát hành bao gồm thay thế HTML bị gián đoạn, tài nguyên trên các tab đang mở sẵn,
xung đột URL bất biến và lưu giữ có giới hạn. Chạy bộ kiểm thử này bằng
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Phạm vi dữ liệu lịch sử trong chẩn đoán node {#historical-coverage-in-node-diagnostics}

Chỉ số sao chép tách biệt một hàng đợi hiện tại đang khỏe mạnh khỏi phạm vi dữ liệu trước khi
biên nhận bền vững tồn tại. Mở rộng **History before receipts · coverage and gaps**
để xem từng dải nguồn đã kiểm toán, số hàng đã kiểm tra/kỳ vọng, các bản ghi hiện có và đã khôi phục,
thời gian xác minh, độ chính xác được lưu giữ và phần lịch sử trước đó không khả dụng.
Phần này sử dụng cùng bằng chứng với `omnitron node check`; xem
[quy trình khôi phục](./cluster.md#history-before-delivery-receipts).

Khi một quá trình khôi phục đã được rà soát khép lại một khoảng trống dữ liệu đã biết, phần thông tin mở rộng sẽ hiển thị lời giải thích,
thời gian xác minh và nguồn bằng chứng riêng biệt. Kết quả kiểm toán ban đầu vẫn khả dụng;
không có cảnh báo chưa được giải quyết nào bị xóa bỏ bởi một chỉ số hàng đợi hiện tại thành công.


### Theo dõi nhật ký trực tiếp và lịch sử đầy đủ {#live-log-tail-and-complete-history}

Thẻ ứng dụng khởi đầu với tối đa 200 mục nhật ký. Với một con trỏ (cursor), luồng
theo dõi trực tiếp thăm dò theo chu kỳ hai giây với một cửa sổ giới hạn tối đa 50
sự kiện khớp cho mỗi lần thăm dò và lưu giữ tối đa 2.000 hàng trong trình duyệt. Một cửa sổ đã đầy
sẽ được đánh dấu rõ ràng: một đợt tăng đột biến có thể vượt quá những gì luồng theo dõi trực tiếp hiển thị. Sử dụng
khoảng thời gian lịch sử và phân trang để xem đầy đủ bản ghi cơ sở dữ liệu được lưu giữ,
bao gồm các sự kiện đến muộn có dấu thời gian nguồn sớm hơn. Các chỉ báo xác nhận thu thập/nhật ký ghi (capture/journal)
và cơ sở dữ liệu mô tả khả năng lưu trữ bền vững độc lập với
phần hiển thị giới hạn này. Một chỉ báo tiếp nhận dữ liệu khỏe mạnh không phải là khẳng định rằng mọi
hàng đã lưu trữ đều đang hiển thị trên màn hình.


### Các bản phát hành và triển khai hiện tại {#releases-and-current-deployments}

Chế độ xem **Deployment state** trên trang Releases và chi tiết stack kết hợp danh mục
kiểm kê dự án hiện có với lịch sử triển khai. Nó hiển thị số lượng ứng dụng thực tế
đang chạy/đã cấu hình của từng stack và khả năng kết nối tới node. Lần triển khai
được ghi nhận gần nhất được ghi ngày và liên kết riêng biệt. Số lượng artifact được lưu trữ của controller
sử dụng bộ lọc dự án đang chọn. Việc build một artifact không khởi động một stack.

**History: test** là một nhãn lịch sử trung lập. **Git: no remote branch** mô tả
một quan sát quản lý mã nguồn tại thời điểm build, không phải là một bản triển khai cục bộ. Các tiến trình
không chứng thực bản phát hành hiện tại của chúng sẽ hiển thị **Current release not reported**. Các lần đọc thất bại
và node không thể truy cập vẫn ở trạng thái không xác định. Các lượt làm mới danh mục kiểm kê tái sử dụng
kho lưu trữ không gian làm việc dùng chung; việc chuyển đổi dự án sẽ loại bỏ các phản hồi đến muộn từ không gian làm việc cũ.

Các biên nhận khởi chạy đã xác minh xuất hiện tách biệt với lịch sử triển khai, với phạm vi bao phủ trên từng node
và các lý do cụ thể cho bằng chứng bị thiếu hoặc xung đột. **Inspect
installed files** bắt đầu một phép so sánh chỉ đọc chủ động với các bản lưu trữ được giữ lại.
Thao tác này hiển thị tiến trình và giữ kết quả có gắn dấu thời gian tách biệt với danh tính
khởi chạy: các tệp đã cài đặt bị sửa đổi, các bản phát hành nền tảng mơ hồ và các backend node
không được hỗ trợ sẽ không trở thành một bản phát hành đang chạy đã xác minh. Các điểm vào trùng khớp được gắn nhãn là
kiểm tra một phần, không phải tính toàn vẹn cài đặt đầy đủ.

`omnitron release status <project>` sử dụng cùng mô hình đọc dữ liệu; thêm
`--inspect-installed` để thực hiện cùng phép so sánh trên đĩa theo yêu cầu. Xem
[Các bản phát hành và xác minh](./releases.md#understand-what-is-built-and-what-is-running)
để biết ranh giới bằng chứng, JSON và mã thoát.

## Xem thêm {#see-also}

- [CLI](./cli.md) — cùng giao diện vận hành tương tự từ terminal
- [Tham chiếu dịch vụ](./services-reference.md) — mọi RPC mà
  ứng dụng web tiêu thụ
- [Kiến trúc](./architecture.md) — vị trí của ứng dụng web trong hệ thống
- [Prism](../frontend/prism/index.md) — cung cấp
  client RPC `@omnitron-dev/prism/netron` mà ứng dụng web sử dụng, cùng
  các thành phần UI chọn lọc (phần lớn UI là MUI)
- [netron-browser](../frontend/netron/browser.md) — lớp truyền tải
  RPC trên trình duyệt bên dưới mà netron client của Prism xây dựng trên đó
