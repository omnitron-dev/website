---
sidebar_position: 11
id: "vi/omnitron/console"
slug: "/vi/docs/omnitron/console"
title: "Bảng điều khiển web"
description: "Tìm đúng ứng dụng, đọc kết hợp trạng thái sẵn sàng và chỉ số, đồng thời đối chiếu giao diện Console với lệnh kiểm tra CLI chỉ đọc."
locale: "vi"
canonicalId: "omnitron/console"
canonicalSha256: "cac1d7ae68945a92"
---

# Bảng điều khiển web {#web-console}

Console giúp bạn trả lời hai câu hỏi khác nhau. **Tiến trình có đang trực tuyến không?**
Hãy kiểm tra thực thể (instance) và thế hệ (generation) của nó. **Nó có thể phục vụ lưu lượng truy cập không?** Hãy kiểm tra
các phép kiểm tra mức độ sẵn sàng (readiness checks) của ứng dụng cùng lần ghi nhận gần nhất của chúng.

Trên một bản cài đặt mà bạn vận hành, hãy chạy `omnitron webapp status` trước. Khi
Console đang chạy, hãy mở URL trong báo cáo đó và đăng nhập. Lối tắt
`omnitron webapp open` cũng có thể khởi động một phiên bản Console tạm thời nếu nó đang dừng.
Hãy dùng lệnh `status` để kiểm tra ở chế độ chỉ đọc.

Hướng dẫn này bám theo [Console 0.4.45](https://github.com/omnitron-dev/omni/tree/v0.4.45/apps/omnitron/webapp).
Nó sử dụng cùng các dịch vụ Netron RPC như CLI. Không gian làm việc (workspace) được chọn
và quyền hạn của bạn sẽ quyết định dữ liệu và thao tác nào khả dụng.

## Đọc cảnh báo {#read-a-warning}

Các ảnh chụp màn hình sử dụng dữ liệu mẫu từ bản dựng xem trước của Console.
Hãy đối chiếu stack, trạng thái sẵn sàng và các chỉ số. Chọn một ảnh để mở ở kích thước đầy đủ.

<ConsoleGuide hydrate="visible" locale="vi" />

1. Trong **Sample → staging → Overview**, hãy đối chiếu **Process** và **Health**
   cho `search`. Cả bảy ứng dụng đều đang trực tuyến. Một ứng dụng báo cáo cảnh báo.
2. Mở **search → Overview**. Bốn trong năm phép kiểm tra đạt. Hàng đợi lập chỉ mục
   báo cáo 42 tài liệu đang chờ, với tài liệu cũ nhất được xếp hàng từ 35 giây trước.
3. Mở **Metrics**. Ba yêu cầu đã trả về mã 5xx kể từ khi tiến trình
   bắt đầu. Ô độ trễ bao phủ 60 giây và các biểu đồ hiển thị năm
   phút. Bạn không thể xác định thời điểm xảy ra lỗi chỉ từ tổng số đó.
4. Dùng **View logs** trên trang tổng quan ứng dụng để kiểm tra khoảng thời gian
   xung quanh cảnh báo. Kiểm tra xem hàng đợi có đang
   xả dần không trước khi cân nhắc khởi động lại. Chỉ riêng số lượng không thể cho bạn biết
   việc lập chỉ mục có bị đình trệ hay không.

Để xem góc nhìn thứ hai về cùng stack đó, hãy dùng
[trình tạo lệnh chỉ đọc](./cli.md#inspect-one-stack) với dự án
`sample` và stack `staging`. Nếu một trong hai tên khác với đích hiện tại
của bạn, hãy chuyển không gian làm việc trước.

### Tôi đang xem lần khởi chạy nào? {#which-launch}

Trong thẻ ứng dụng cục bộ, hãy đọc **Runtime → Generation** cùng với
handle của controller và ID tiến trình. Một ứng dụng có thể giữ nguyên tên qua một lần
khởi động lại. Hãy kiểm tra ba bảng điều khiển này trước khi đưa ra kết luận.

| Bảng điều khiển | Phạm vi số liệu bao phủ | Việc cần làm tiếp theo |
| --- | --- | --- |
| **Overview** | Trạng thái tiến trình và mức độ sẵn sàng tách biệt nhau. Báo cáo từ một thế hệ khác không thể xác minh lần khởi chạy này. | Đọc các cảnh báo và lỗi trước tiên. Nếu báo cáo đã hết hạn hoặc lần làm mới thất bại, hãy kiểm tra dấu thời gian trước khi dựa vào kết quả trước đó. |
| **Logs** | Luồng theo dõi (tail) bám theo handle ứng dụng cục bộ. Nó có thể kéo dài qua nhiều lần khởi chạy. | Đối chiếu thời gian với lần khởi chạy. Dùng **Pause** để đọc một khoảng ổn định và **Refresh logs** để nạp lại một lần. |
| **Metrics** | Số liệu tổng hợp áp dụng cho handle cục bộ. Lịch sử CPU và bộ nhớ yêu cầu một quyền riêng biệt. | Chọn **History**, sau đó chọn **Data** để xem giá trị mới nhất, trung bình và đỉnh. Dấu gạch ngang nghĩa là hiện chưa có mẫu đo. Số 0 nghĩa là giá trị đo được bằng 0. |

**View logs** chuyển tiêu điểm sang tab Logs. Hãy đánh dấu trang (bookmark) URL ứng dụng
với `?tab=logs` hoặc `?tab=metrics`. Văn bản tìm kiếm không nằm trong URL.
Việc chuyển bảng điều khiển sẽ dừng các lượt đọc nền của bảng điều khiển trước đó.

## Phạm vi không gian làm việc và stack {#workspace-and-stack-scope}

**Omnitron** hiển thị controller và các tiến trình cục bộ của nó. **Projects** mở sổ đăng ký (registry). Chọn một dự án để làm việc với các stack, ứng dụng và bản triển khai (deployment) của nó. Các trang như **Logs** và **Topology** khả dụng ở cả hai không gian làm việc và hiển thị danh mục tương ứng.

Ví dụ, giả sử hai dự án `reports` và `billing` đều chạy một ứng dụng tên `api` trong một stack `dev`. Từ **Overview** của hệ thống, mở hàng `reports/dev/api`. Đích đến là `/projects/reports/apps/dev/api`. Phần đầu trang (header) xác định dự án và mục **Applications** đang được kích hoạt ở thanh bên. Khi có quyền truy cập danh mục, breadcrumb cha sẽ mở danh sách ứng dụng. Một liên kết được chia sẻ, một tab mới và thao tác tải lại trang đều xác định cùng một ứng dụng. Nút Quay lại (Back) của trình duyệt sẽ đưa bạn về không gian làm việc trước đó.

Chọn **All stacks** để xem toàn bộ danh mục của dự án. Chọn một stack để thu hẹp danh sách, ví dụ `/projects/reports/apps?stack=dev`. Chi tiết của stack có địa chỉ riêng, chẳng hạn `/projects/reports/stacks/dev`. Một bản phát hành (release) thuộc về dự án xây dựng nó và có thể có các ghi nhận từ nhiều stack khác nhau. Việc chọn một stack sẽ thu hẹp các ghi nhận đó và thiết lập đích triển khai ban đầu.

Huy hiệu không gian làm việc đếm số lượng stack của dự án. Chân trang tóm tắt phạm vi hiện tại. Trên màn hình hẹp, phần đầu trang chỉ hiển thị tên stack. Mở bộ chọn để đọc đầy đủ tên dài.

## Vị trí đặt thao tác nhất quán {#consistent-action-placement}

Các điều khiển ngang trên thẻ và hàng đặt thao tác gỡ bỏ ở cạnh đầu (leading edge), với khoảng cách
lớn hơn trước các lệnh thông thường. Chân thẻ giữ các lệnh thông thường đó
cùng nhau ở cạnh cuối (trailing edge), và các nhóm sẽ tự xuống dòng trên màn hình hẹp. Các điều khiển chỉ có biểu tượng
xác định rõ hành động và tài nguyên của chúng cho công nghệ hỗ trợ (assistive technology).

Menu tràn (overflow menu) sử dụng thành phần `RowActions` dùng chung: lệnh thông thường đứng trước,
lệnh phá hủy (destructive) đứng sau ngăn cách bởi một đường phân cách. Điều hướng bàn phím tuân theo thứ tự đó
và phím Escape đưa tiêu điểm về nút kích hoạt. Hộp thoại xác nhận đặt Cancel
trước nút xác nhận hành động phá hủy rõ ràng. Việc sắp xếp lại vị trí điều khiển không bao giờ loại bỏ
kiểm tra vai trò, ràng buộc quyền sở hữu, trạng thái vô hiệu hóa hoặc các bước xác nhận.

## Một mô hình bàn phím thống nhất {#one-keyboard-model}

Console sử dụng ba cấp tiêu điểm (focus): **Console → vùng không gian làm việc → điều khiển**.
Vòng tiêu điểm hiển thị đánh dấu điều khiển đang hoạt động; việc chọn tệp độc lập với
con trỏ. Bảng lệnh (command palette) sử dụng cùng cấu trúc điều hướng được phân quyền như thanh bên.
Các lệnh bàn phím gọi tới các thao tác hiện có và bảo toàn kiểm tra quyền,
hộp thoại xác nhận cũng như trạng thái vô hiệu hóa.

| Phạm vi | Phím | Hành động |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Tìm trang hoặc lệnh khả dụng |
| Console | Ctrl/Cmd+/ | Mở hướng dẫn bàn phím |
| Vùng (Regions) | F6 / Shift+F6 | Di chuyển tiến / lùi giữa thanh điều hướng, công cụ, bảng và không gian làm việc |
| Khung nhìn hiện tại | `/`, R | Đưa tiêu điểm vào ô tìm kiếm khả dụng; làm mới khung nhìn hiện tại |
| Điều khiển | Tab / Shift+Tab | Di chuyển giữa các điều khiển; phím mũi tên điều khiển tab và menu |
| Bảng | Up/Down, Home/End, Page Up/Down | Duyệt hàng; Enter để mở, Space để chọn, Escape quay lại vùng nhìn (viewport) |
| Danh sách tệp | Tab / Shift+Tab | Vào một bảng điều khiển tại danh sách tệp của nó; chuyển qua lại A/B, kể cả trên màn hình hẹp |
| Tệp | Escape | Chuyển đổi qua lại giữa danh sách tệp và các điều khiển của nó |
| Danh sách tệp | Shift+Up/Down, Space, Ctrl/Cmd+A | Mở rộng vùng chọn, bật/tắt chọn một tệp, chọn các mục đã nạp |
| Tệp | Enter, Left/Right, Alt+Left/Right | Mở, thư mục cha/thư mục đang chọn, lịch sử thư mục |
| Tệp | Ctrl/Cmd+L | Chỉnh sửa đường dẫn hiện tại |
| Tệp | F2, F4, F5, Delete | Đổi tên, mở/chỉnh sửa, sao chép sang bảng bên kia, chuyển vào thùng rác |
| Nhật ký (Logs) | Home | Nhảy tới các dòng nhật ký hiển thị mới nhất |
| Topology | 0, 1 | Căn vừa đồ thị, khôi phục tỷ lệ dễ đọc |

Khi đi vào một bảng tệp bằng phím Tab từ thanh bên, phím F6 hoặc tiêu điểm theo lập trình, vị trí dừng sẽ ở
danh sách tệp của nó, giống như khi chọn một hàng bằng con trỏ. Sau đó nhấn Tab để chuyển qua lại A/B.
Nhấn Escape để vào thanh công cụ của bảng, nơi điều hướng Tab thông thường khả dụng; nhấn Escape
để quay lại danh sách. Nhấp chuột vào ô nhập liệu hoặc bộ chọn sẽ chủ đích giữ nguyên hành vi
gốc của nó. Phím F6 di chuyển giữa các vùng không gian làm việc, loại trừ các breadcrumb lồng nhau.
Nó cũng thoát khỏi vùng nhập liệu SSH; trong hộp thoại trình soạn thảo, nó xoay vòng qua các tab, công cụ
và tài liệu của chính hộp thoại đó, không bao giờ chạm tới các điều khiển nền. Các phím tắt khác và dữ liệu nhập văn bản của chúng vẫn thuộc về bề mặt đó;
Console không chặn các lệnh đang gõ, văn bản đang tổ hợp bộ gõ (IME) hoặc các sự kiện phím đã được xử lý.
Hộp thoại sẽ tạm dừng các lệnh nền. Một không gian làm việc Files hoặc SSH được giữ lại nhưng đang ẩn
không thể thực thi phím tắt cho một trang khác.

Bảng lệnh sử dụng Prism `CommandPalette`; hành vi bảng và tìm kiếm dùng chung
đến từ Prism `TableViewport` và `SearchInput`. Các phần Console mới nên dùng
các thành phần cơ sở này và `data-keyboard-region` cho các vùng có ý nghĩa. Các nút tìm kiếm/làm mới
hiện có có thể gắn `data-console-command`; các không gian làm việc chuyên biệt
đăng ký thao tác theo ngữ cảnh bằng `useConsoleActions`, chỉ được bật khi đang hiển thị.
Tránh gắn thêm một trình lắng nghe `keydown` toàn cục khác. Giữ callback của mỗi lệnh
được dùng chung với điều khiển con trỏ tương ứng và kiểm tra lại quyền ở ranh giới RPC.

## Bằng chứng phụ thuộc trong topology {#dependency-evidence-in-topology}

Topology kết hợp trạng thái tiến trình/container đo được với các mối quan hệ đã cấu hình.
`OmnitronProject.getTopology` sử dụng cùng định nghĩa ứng dụng, trình phân giải hạ tầng,
thứ tự ưu tiên biến môi trường và tham chiếu vault của stack như trình tạo lệnh khởi chạy.
Chẩn đoán chỉ đọc sử dụng siêu dữ liệu bootstrap đã thu thập và các tệp cấu hình;
chúng không bao giờ import mã bootstrap của ứng dụng hay biên dịch mã nguồn ứng dụng. Siêu dữ liệu
được bảo toàn qua các lần chuyển giao backend. Khi không có khai báo đã thu thập nào khả dụng,
các phụ thuộc tệp/môi trường vẫn được hiển thị và mức độ bao phủ được đánh dấu là chưa đầy đủ.
Nó trích xuất cơ sở dữ liệu, Redis, S3 và các điểm cuối dịch vụ đã khai báo cùng `dependsOn`.
Không cần cấu hình đồ thị riêng biệt. Các dịch vụ dùng chung nhận liên kết từ
từng bên tiêu thụ; các điểm cuối bên ngoài là các nút riêng biệt với trạng thái **configured / unknown**
cho đến khi có bằng chứng thời gian chạy độc lập.
Một điểm cuối loopback cục bộ có thể khớp với một container dùng chung trong dự án khác trên
cùng daemon khi dịch vụ và cổng đã công bố của nó xác định chính xác một nhà cung cấp.
Các địa chỉ loopback từ xa vẫn nằm trên nút vật lý của chúng; các trường hợp khớp mơ hồ vẫn là
điểm cuối đã cấu hình. Chế độ xem hệ thống giới hạn cảnh báo độ bao phủ theo từng ứng dụng cho
những ứng dụng mà nó hiển thị, trong khi chế độ xem dự án giữ nguyên độ bao phủ của stack.

Chọn một nút và mở **Connections** để kiểm tra các nhà cung cấp, bên tiêu thụ và
các khóa cấu hình thiết lập từng mối quan hệ. Mũi tên trỏ từ bên tiêu thụ tới
nhà cung cấp; các liên kết sở hữu ghi nhãn **Provisioned for**. Các liên kết phụ thuộc nét đứt mô tả
cấu hình, không phải lưu lượng đo được. Thông tin người dùng (userinfo), đường dẫn URL, tham số truy vấn, mã băm (hash)
và thông tin xác thực không bao giờ đi vào phản hồi topology này. Thiếu định nghĩa hoặc
không có hỗ trợ từ backend sẽ tạo ra thông báo dữ liệu chưa đầy đủ thay vì một
đồ thị trống có vẻ như hoàn chỉnh.

Không gian làm việc hệ thống kết hợp các ứng dụng và container của daemon này với các ghi nhận
stack từ xa trên nhiều dự án; một không gian làm việc dự án sẽ thu hẹp danh mục đó. Đây không phải là bản dấu vết gói tin (packet trace): các kết nối
tùy ý chỉ được tạo bên trong mã ứng dụng sẽ không được suy diễn, và cấu hình hiện tại
có thể khác với một tiến trình chưa được khởi động lại. Một container màu xanh
xác nhận tình trạng sức khỏe do chính nó báo cáo, chứ không xác nhận kết nối của mọi bên tiêu thụ tới nó.

CLI trả về cùng bằng chứng đó:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Các làn bên tiêu thụ/nhà cung cấp chừa không gian cho các liên kết và tự động xếp thành một cột trên màn hình hẹp.
Việc chọn một nút sẽ làm nổi bật các kết nối của nó; bảng kiểm tra (inspector) cũng cung cấp
dạng biểu diễn văn bản. Mặt phẳng điều khiển (control plane) xuất hiện một lần với tư cách là không gian làm việc hệ thống,
chứ không phải một dự án ứng dụng trống. Định danh gói phân biệt nó với một ứng dụng
người dùng tình cờ có tên là `omnitron`.

## Ngăn xếp công nghệ {#tech-stack}

| Tầng | Lựa chọn |
| ----- | ------ |
| Framework | React 19 |
| Công cụ dựng (Build) | Vite 8 với `@vitejs/plugin-react-swc` |
| Định tuyến (Routing) | `react-router-dom` 7 |
| Thành phần UI | `@mui/material` (Emotion), cùng một số thành phần chọn lọc từ `@omnitron-dev/prism` |
| RPC client | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) qua HTTP + WebSocket |
| Biểu đồ | Prism `Chart` / `useChart` (ApexCharts nạp lười) |
| Đồ thị | `@xyflow/react` v13 (topology, đồ thị phụ thuộc) |
| Trạng thái | Các store `zustand` trong `src/stores/` |
| Tách mã (Code splitting) | `React.lazy()` theo từng trang; xterm nạp cùng SSH; các thành phần Prism dùng đường dẫn con tường minh |

## Cấu trúc hệ thống tệp {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — tài nguyên tĩnh được đóng gói nguyên trạng
- `src/`
  - `main.tsx` — điểm khởi chạy
  - `app.tsx` — nút gốc <App/>
  - `routes/` — định nghĩa bộ định tuyến
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — Các phần của Console được nạp lười
  - `components/` — các khối giao diện dùng chung
  - `hooks/` — các React hook tùy chỉnh
  - `netron/` — Netron client và các binding dịch vụ daemon có định kiểu
  - `auth/` — phiên làm việc, quyền hiệu lực và quyền truy cập trang
  - `stores/` — các store trạng thái zustand
  - `assets/` — biểu tượng
  - `utils/`
  - `stubs/` — các stub fs/path cho những module tích hợp sẵn của Node do Prism kéo vào
:::

## Bản đồ định tuyến {#route-map}

Thanh bên và bảng lệnh sử dụng cùng một hệ thống đích đến, quyền truy cập và năm nhóm tác vụ (**Không gian làm việc**, **Phân phối**, **Khả năng quan sát**, **Hạ tầng** và **Quản trị**). Phần đầu trang cung cấp nút kích hoạt **Lệnh** có nhãn (`Ctrl/Cmd+K`) và menu **Tài khoản** hiển thị tên người dùng cùng vai trò của bạn, các tùy chọn giao diện rõ ràng (**Sáng**, **Tối**, **Dùng giao diện hệ thống**), **Phím tắt** và **Đăng xuất**. Daemon sẽ kiểm tra từng thao tác đọc hoặc hành động khi Console gọi tới. Sau khi đăng nhập, hãy mở một tài nguyên theo không gian làm việc và tên công khai của nó. Các địa chỉ không hợp lệ hoặc không được cấp quyền sẽ hiển thị thông báo không khả dụng kèm liên kết trực tiếp đến trang đích đầu tiên có thể truy cập mà không phát lại các truy vấn bị từ chối; các dấu trang đã lưu sẽ xác thực quyền và các stack hiện có trước khi điều hướng.

| Vị trí | Các mục | URL ví dụ |
| --- | --- | --- |
| Hệ thống | Dự án, Nút, Bản sao lưu, Không gian làm việc SSH, Tệp, Dấu vết, Cảnh báo, Quyền truy cập, Kiểm toán, Hệ thống, Cài đặt và Khôi phục chủ sở hữu | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Dự án | Ứng dụng và Stack | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Cả hai | Tổng quan, Agent Studio, Luồng, Bản phát hành, Triển khai, Đường ống, Nhật ký, Chỉ số, Cấu trúc liên kết, Container và Trình tạo bảng điều khiển | `/` và `/projects/reports`, `/flows` và `/projects/reports/flows`, `/metrics` và `/projects/reports/metrics?stack=dev` |

Một ứng dụng dự án cục bộ sẽ mở trong mục **Ứng dụng** của dự án đó. Một bản triển khai từ xa sẽ mở stack đã báo cáo nó. Một tiến trình độc lập thuộc về bộ điều khiển và có thể được kiểm tra từ **Tổng quan** hệ thống. Quyền kiểm tra một tiến trình và quyền khởi động hoặc dừng tiến trình đó của một tài khoản được kiểm tra riêng biệt.

## Chi tiết từng trang {#page-by-page}

### Tổng quan {#dashboard}

Chọn một dự án và stack để xem các ứng dụng của nó, bao gồm cả những ứng dụng được quan sát trên một nút từ xa. Trong không gian làm việc hệ thống, danh mục bao gồm các tiến trình của daemon này, được nhóm theo dự án đã đăng ký trong các hàng **Theo dự án** có thể thu gọn (hiển thị số lượng sự cố theo từng dự án và tổng số đang trực tuyến, kèm theo một nhóm **Tiến trình chưa được gán** riêng biệt) và nút chuyển đổi **Danh sách** để so sánh mọi ứng dụng cạnh nhau theo mức sử dụng tài nguyên. Khi quay lại từ trang chi tiết ứng dụng, trạng thái không gian làm việc, hàng, tìm kiếm/bộ lọc, chế độ xem và các nhóm đã thu gọn sẽ được khôi phục.
Phần tóm tắt đếm số ứng dụng đang trực tuyến, số stack đang chạy và tính tổng CPU cùng bộ nhớ thường trú được báo cáo cho lựa chọn hiện tại.

Hãy đọc **Tiến trình** và **Tình trạng** cùng nhau. Một ứng dụng có thể đang trực tuyến trong khi đầu dò kiểm tra tình trạng của nó đang thất bại. **Chưa rõ tình trạng** có nghĩa là bộ điều khiển chưa có dữ liệu quan sát. Các lỗi đã được xác nhận và ứng dụng bị suy giảm hiệu năng sẽ xuất hiện trước. Sử dụng trường tìm kiếm ứng dụng (**Lọc ứng dụng**, phím Escape sẽ xóa nội dung trong khi vẫn giữ tiêu điểm) cùng với **Cần chú ý** để thu hẹp bảng. Các ứng dụng đã dừng sẽ ẩn các số liệu giữ chỗ bằng không cho CPU, bộ nhớ, thời gian hoạt động và số lần khởi động lại; **Phân bổ tài nguyên** chỉ bao gồm các ứng dụng đang trực tuyến. Nếu URL chọn một stack không còn tồn tại trong dự án, trang Tổng quan sẽ hiển thị cảnh báo kèm nút **Xem tất cả stack**. **Chỉ số** cũng được liên kết trực tiếp từ không gian làm việc hệ thống. Với quyền truy cập phù hợp, tên cục bộ sẽ mở ứng dụng đó và tên từ xa sẽ mở stack đã báo cáo nó.

Mở rộng **Phân bổ tài nguyên** để so sánh sáu mức đọc CPU hoặc bộ nhớ lớn nhất trong lựa chọn. Từ Console 0.4.13, tiêu đề và mũi tên mở rộng dùng chung một nút chuyển đổi. Người dùng bàn phím có thể trỏ tới bằng phím Tab và bật/tắt bằng phím Enter hoặc Space. Thang đo đi theo mức đọc lớn nhất. CPU có thể vượt quá 100% khi có nhiều lõi đang được sử dụng. Lần làm mới thất bại sẽ xác định nguồn lỗi và giữ lại các chỉ số khả dụng gần nhất. Trước lần đọc danh mục thành công đầu tiên, Console hiển thị lỗi và cung cấp nút **Thử lại**. Việc thăm dò định kỳ sẽ tạm dừng khi thẻ trình duyệt bị ẩn.

### Danh sách & chi tiết ứng dụng {#apps-list--detail}

Mở **Ứng dụng** trong một dự án. Mỗi hàng xác định một bản triển khai cùng với stack, trạng thái tiến trình, tình trạng quan sát được, số thực thể, PID, thời gian hoạt động, CPU và bộ nhớ của nó. Tìm kiếm theo tên ứng dụng hoặc tên stack, hoặc lọc theo trạng thái tiến trình. Xóa các bộ lọc đó sẽ khôi phục lại danh mục trong stack đã chọn.

Đối với một ứng dụng cục bộ, **Tổng quan** hiển thị các chỉ số đo lường tiến trình, các nhóm tiến trình được khai báo, trạng thái bản dựng theo dõi (**Tắt theo dõi**, **Theo dõi chưa được xác nhận**, lần thử dựng so với thế hệ được chấp nhận, và **Bản cập nhật thất bại gần nhất được ghi nhận tại đây** sau khi khôi phục) cùng các kiểm tra tình trạng. **Nhật ký** hiển thị các mục nhật ký và bộ lọc mức độ, mở trực tiếp cho runtime đã chọn và giữ nguyên các bộ lọc danh sách trước đó của bạn khi bạn quay lại. **Chỉ số** sẽ tải lịch sử của nó khi được mở. Người vận hành có quyền tương ứng có thể khởi động ứng dụng đã dừng, khởi động lại hoặc dừng ứng dụng đang chạy, hoặc làm mới các quan sát. Một bộ bảo vệ lệnh đang chờ xử lý dùng chung trong thẻ trình duyệt trải rộng trên **Ứng dụng**, chi tiết ứng dụng và **Cấu trúc liên kết** (giữ một khóa đang thực thi cho từng handle để các lần nhấp đồng thời trên một tiến trình không thể nhân đôi lệnh, và yêu cầu một thế hệ khởi chạy mới — không chỉ đơn thuần là thay đổi PID — để xác nhận **Khởi động lại**); các lỗi vẫn được giới hạn trong phạm vi dự án, stack và handle đó. Nếu một lệnh hết thời gian chờ hoặc mất xác nhận RPC, Console khuyến nghị kiểm tra tiến trình trước khi thử lại và làm mới danh mục thay vì báo cáo thất bại như một điều chắc chắn. Các hành động vòng đời từ xa thuộc về stack đích.

### Stack {#stacks}

**Stack** hiển thị các thẻ cho phạm vi hiện tại, bao gồm trạng thái runtime, số ứng dụng đang trực tuyến và đã cấu hình, cùng số lượng nút.

Mở một stack để kiểm tra runtime của nó. Phần tóm tắt hiển thị mức độ sẵn sàng, phạm vi bao phủ (bao gồm `X/Y nodes observed` khi danh mục ứng dụng chưa đầy đủ), tình trạng sao chép (gắn cờ `Check replication on N node(s)` khi một nút báo cáo mức độ nghiêm trọng hoặc lỗi gần nhất ngay cả khi hàng đợi đang cập nhật) và bất kỳ sự cố thất bại hoặc bảo toàn nào được quan sát (`Not ready`). **Runtime** liệt kê các ứng dụng và hạ tầng cùng nhau với nút chuyển đổi **Chi tiết tiến trình** giúp giữ các cột PID, thời gian hoạt động và thực thể đơn ở trạng thái thu gọn cho đến khi được yêu cầu. **Bản phát hành & lịch sử** tải bằng chứng khởi chạy và kết quả đã ghi nhận một cách lười biếng khi được mở và chỉ thăm dò trạng thái bản phát hành khi đang hoạt động. **Cấu hình** hiển thị bản khai báo và chính sách hạ tầng. Đối với người vận hành có quyền thay đổi hợp lệ, thẻ này là **Cấu hình & hành động**. Khởi động, triển khai và dừng đều sử dụng các luồng xem xét và ủy quyền thông thường.

Một stack có lệnh dừng đã ký được xác nhận sẽ cung cấp tùy chọn **Tiếp tục các ứng dụng đã cài đặt** cho người vận hành. Trang chi tiết hiển thị biên nhận của từng mục tiêu, các ứng dụng đã xác nhận và lý do thất bại. Sau một lần khôi phục một phần hoặc một biên nhận cũ, **Xem xét lệnh dừng mới…** sẽ mở danh mục để xem xét lại từ đầu. Xem [Tiếp tục các ứng dụng đã cài đặt](./projects.md#resume-installed-applications).

**Chẩn đoán**, trên thẻ stack hoặc trang chi tiết của nó, mở một báo cáo mức độ sẵn sàng theo yêu cầu. Nó tách biệt với Khởi động: nó không bao giờ cấp phát dịch vụ, khởi động ứng dụng, thực thi lệnh kiểm tra tình trạng container hay áp dụng di trú dữ liệu. Chỉ báo tiến trình xuất hiện ngay lập tức; kết quả mang theo thời gian quan sát, các lý do riêng lẻ và các hành động tiếp theo. **Cần chú ý** sẽ ẩn các kiểm tra đã được xác minh. Lần làm mới thất bại giữ lại báo cáo trước đó và đánh dấu là cũ.

Báo cáo phân biệt rõ **Đã xác minh**, **Thay đổi dự kiến**, **Bị chặn** và **Chưa được xác minh**. Một container PostgreSQL vắng mặt có thể là một khởi tạo dự kiến; một tên thuộc sở hữu của stack khác hoặc một cổng đang bị chiếm dụng là một yếu tố gây chặn. Các image bị thiếu cần được kéo về; các volume có tên bị thiếu sẽ khởi động ở trạng thái rỗng. Các bind mount bị thiếu sẽ chặn việc khởi động thay vì bị coi là một thư mục cấu hình rỗng có thể sử dụng được.

Quá trình chẩn đoán chỉ đọc sử dụng các khai báo bootstrap đã lưu và cấu hình ứng dụng tĩnh hiện tại. Các khai báo bị thiếu hoặc đã thay đổi vẫn ở trạng thái chưa được xác minh. Quản trị viên có thể sử dụng **Làm mới khai báo…**, thao tác này nhập mã dự án đáng tin cậy một cách tường minh trong các tiến trình cô lập, rồi lặp lại quá trình chẩn đoán. Đây là một quyền độc lập với quyền xem báo cáo.

Bản triển khai đầu tiên kiểm tra các điều kiện tiên quyết của Docker cục bộ. Đối với các stack từ xa, nó xác thực cấu hình và vị trí đặt nhưng chủ đích giữ các điều kiện tiên quyết trên máy chủ đích ở trạng thái chưa được xác minh; nó không bao giờ sử dụng Docker của máy trạm này làm bằng chứng cho một nút từ xa. Hãy sử dụng phần chẩn đoán Nút và lệnh `omnitron infra inspect project/stack` để có bằng chứng bổ sung về RPC và dịch vụ máy chủ. Thông tin xác thực cơ sở dữ liệu, lược đồ, các bước di trú và việc khởi động ứng dụng thành công vẫn nằm ngoài phạm vi kiểm tra này.

Tỷ lệ stack và ứng dụng lần lượt biểu thị **đang chạy / đã cấu hình** và **bản triển khai trực tuyến / đã cấu hình**. Một dự án có một stack từ xa đang chạy và một stack cục bộ đã dừng sẽ hiển thị `1/2 stacks`, và sáu ứng dụng được khai báo trong cả hai stack sẽ hiển thị `6/12 apps`. Việc chỉ chọn stack cục bộ sẽ cho kết quả `0/1` và `0/6`. Phần chân trang và bảng điều khiển đọc thông tin stack và ứng dụng từ cùng một phản hồi danh mục; các câu trả lời đến muộn không thể ghi đè bộ đếm của không gian làm việc khác. Các quan sát thất bại giữ nguyên số đếm của chúng kèm theo dấu hiệu dữ liệu cũ. Menu không gian làm việc hiển thị tổng số stack đã cấu hình cho các dự án không hoạt động thay vì trình bày trạng thái chưa được quan sát như thể đang hoạt động.

Thẻ phát hành của một stack cục bộ gắn nhãn cho lựa chọn bền vững của nó là **Bản phát hành cho lần khởi động tiếp theo**. Mở **Triển khai bản phát hành…** để kiểm tra một bản phát hành. **Chuẩn bị bản phát hành** xác minh các tệp của nó trước cửa sổ bảo trì. Nếu các khai báo của ứng viên bị thiếu hoặc đã cũ, quản trị viên có thể chọn **Cập nhật khai báo…** cho bản phát hành và stack đó. Hộp thoại kiểm tra lại điều kiện chấp nhận sau khi thu thập. **Kiểm tra stack** mở mục tiêu khi các tiến trình hiện tại của nó phải dừng lại.
Sau khi có lệnh dừng đã được xác nhận, **Triển khai** sẽ khởi chạy mã nguồn đã chọn. **Dùng cây làm việc…** xuất hiện trên các stack cục bộ đã dừng cho phép khởi chạy từ mã nguồn. Nó khởi động stack từ thư mục đã đăng ký của nó và thay đổi lựa chọn cho các lần khởi động lại trong tương lai.

Trong **Xem xét dừng…**, hãy bật **Giữ lại hạ tầng** để chỉ dừng các ứng dụng. Xác nhận sẽ trở thành **Dừng ứng dụng**, và danh mục gắn nhãn các tài nguyên được giữ lại là **Các container được giữ lại**. Khi tắt tùy chọn này, **Dừng stack** sẽ xóa các **Container cần xóa** được liệt kê sau khi ứng dụng thoát. Việc chuyển đổi chế độ sẽ hủy bỏ bản xem xét trước đó và lấy một mã băm mới; nút xác nhận vẫn bị vô hiệu hóa trong khi bản xem xét thay thế đang tải, chưa hoàn tất hoặc không được bộ điều khiển hỗ trợ. Người xem có thể kiểm tra cùng danh mục đó nhưng không thể thực thi bất kỳ lệnh dừng nào. Các container được giữ lại vẫn hiển thị trong chẩn đoán runtime ngay cả khi trạng thái ứng dụng là **Đã dừng**. Không chế độ nào xóa bản phát hành đã chọn, và cả hai đều vô hiệu hóa việc tự động tiếp tục ứng dụng cho đến khi có một lệnh khởi động tường minh.

ID được chọn thể hiện ý định khởi chạy. Tình trạng ứng dụng hiện tại và bất kỳ bằng chứng phát hành nào từ chủ sở hữu mô tả quá trình thực thi thực tế. Chỉ riêng một bản ghi truyền tải hoặc một ID được chọn không thể khẳng định rằng mọi tiến trình đang chạy đều đã nạp bản phát hành đó. Xem [Ghim một stack cục bộ](./releases.md#pin-a-local-stack) để biết các ranh giới về CLI và khôi phục dữ liệu.

### Nhật ký {#logs}

Trình xem toàn cục bao gồm nhật ký ứng dụng cục bộ và nhật ký được sao chép. Hãy chọn một handle ứng dụng cụ thể và, nếu muốn, một node từ xa đã đăng ký. Mặc định vẫn là nhật ký của daemon; chọn **Tất cả ứng dụng** sẽ gỡ bỏ bộ lọc ứng dụng đó.

**Nút → Chẩn đoán → Đang chạy trên nút này → Nhật ký** mang cả thông tin ứng dụng và node đăng ký vào `/logs?app=…&node=…`. Tính năng này hoạt động đối với các ứng dụng có dự án production chưa được đăng ký trên máy cục bộ. Cùng màn hình chẩn đoán đó cũng hiển thị kết luận trạng thái sức khỏe và từng bước kiểm tra riêng lẻ của mỗi ứng dụng, tách biệt với trạng thái tiến trình: một tiến trình đang trực tuyến vẫn có thể có hàng đợi thư không khỏe mạnh.

Phần chẩn đoán báo cáo kênh truyền tải RPC, xác thực, độ mới của heartbeat và thời gian thử lại tách biệt với lượng tồn đọng sao chép và các xác nhận. Lỗi đọc giữ nguyên nguyên nhân thay vì hiển thị như một hàng đợi trống hoặc một node chưa được kiểm tra. Các lần sửa chữa lịch sử hiển thị riêng số lượng đã xác minh/đã khôi phục; nhật ký đối soát không thể đọc được vẫn được giữ làm cảnh báo. Cách diễn giải tương tự cũng có sẵn thông qua `omnitron node check <id>`; xem [chẩn đoán vận hành](./diagnostics.md#rpc-connection-and-replication).

Phần chẩn đoán tách biệt kênh sao chép khỏi bộ chuyển tiếp telemetry tùy chọn. Mọi node đã cập nhật đều công khai quan sát chuyển tiếp của nó: một controller có thể báo cáo bộ tổng hợp cơ sở dữ liệu cục bộ; một worker báo cáo rõ ràng là **không áp dụng** và trỏ tới cơ chế sao chép bền vững. Một endpoint bị thiếu trên backend cũ hơn vẫn ở trạng thái **không khả dụng**, tương tự với các lỗi xác thực và kết nối. CLI và Console diễn giải cùng một giao ước; việc thiếu dữ liệu không bao giờ biến thành một giá trị đo đạc giả định là khỏe mạnh hoặc không mất dữ liệu.

Chế độ trực tiếp thăm dò `OmnitronLogs.streamLogs`; các khoảng thời gian và các trang cũ hơn sử dụng `queryLogs`. Cả hai đều áp dụng cùng các bộ lọc node, ứng dụng, mức độ và nhãn. Phân trang lịch sử cố định cả hai cận `from` và `to` và đọc lại dòng ranh giới trên mỗi trang; nếu lịch sử dịch chuyển bên dưới con trỏ, Console sẽ nhắc bạn làm mới thay vì bỏ qua hoặc lặp lại mục nhập. Việc xóa bộ lọc vẫn giữ nguyên các tham số URL của dự án và stack đã chọn. Tìm kiếm ứng dụng, node và thông điệp vẫn hiển thị. **Bộ lọc** mở rộng các nhãn, mức độ, khoảng thời gian và lệnh CLI có thể sao chép; bộ đếm của nó hiển thị các nhóm bộ lọc nâng cao đang hoạt động ngay cả khi đang thu gọn. Thu gọn bảng này không đặt lại truy vấn. Các thông điệp chiếm một dòng riêng trên màn hình hẹp và mở rộng bằng phím Enter, Space hoặc con trỏ, bao gồm cả các mục không có siêu dữ liệu có cấu trúc. Màu văn bản và mức độ nghiêm trọng tuân theo giao diện sáng hoặc tối đang hoạt động.
Tìm kiếm khớp với văn bản thông điệp theo nghĩa đen trong các bản ghi đã lưu. Bộ lọc mức độ khớp chính xác từng mức độ đã chọn trong cả chế độ xem trực tiếp và lịch sử. Chọn `unknown` để tìm các thông điệp mà nguồn của chúng không cung cấp mức độ nghiêm trọng nhận diện được. Đối với cùng lựa chọn đó trên một node từ xa, hãy dùng `omnitron logs <app> --node <node> --level unknown`. Một bộ lọc CLI có phân hạng như `--level warn` cũng bao gồm các mức độ nghiêm trọng cao hơn. Mở rộng một dòng để kiểm tra node nguồn, siêu dữ liệu có cấu trúc và—khi có `traceId`—nhảy thẳng tới trace phân tán đó trong **Truy vết** mà không làm mất bộ lọc nhật ký của bạn.

Nút điều khiển sao chép cung cấp lệnh `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` cho phạm vi ứng dụng/node đã chọn. Bộ lọc tìm kiếm, mức độ và thời gian không được đưa vào lệnh cơ sở đó; tùy chọn `--grep` của CLI là một biểu thức chính quy. Dùng **Xóa bộ lọc** để xóa các bộ lọc nhật ký đang hoạt động mà không làm mất không gian làm việc đã chọn.

Quản trị viên có vai trò bao gồm `OmnitronTelemetry.previewReset` và `OmnitronTelemetry.resetHistory` cũng sẽ thấy **Đặt lại lịch sử** trong **Nhật ký**. Hộp thoại xác nhận sử dụng `ReviewDialog` của Prism với cụm từ xác nhận cần nhập (`RESET LOGS` hoặc `RESET BOTH`) và cung cấp **Kiểm tra bản ghi kiểm toán** nếu phản hồi xác nhận bị mất, khớp với [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Chỉ số {#metrics}

**Chỉ số** sử dụng biểu đồ Prism cho CPU và bộ nhớ thường trú, với các cửa sổ 5 phút, 15 phút và 1 giờ. Các khoảng gộp lần lượt là trung bình 10 giây, 30 giây và 1 phút. Nhãn thời gian sử dụng múi giờ cục bộ của trình duyệt; giá trị byte sử dụng đơn vị nhị phân (KiB, MiB, GiB). CPU không bị giới hạn ở mức 100%.

Trong không gian làm việc hệ thống, các thẻ tóm tắt các tiến trình của controller. Trong một dự án, chúng đếm các ứng dụng trong các stack đã chọn của dự án đó, sử dụng cùng danh mục kiểm kê như **Ứng dụng**. Lịch sử bảo toàn danh tính của chỉ số, ứng dụng và node báo cáo. Bí danh stack từ xa được phân giải từ các bản triển khai stack và sổ đăng ký node; một tên ứng dụng trùng khớp trên máy khác sẽ không được đưa vào. Tổng mức của ứng dụng là mặc định; các đường của tiến trình con là tùy chọn bật thêm và không được cộng vào tổng của tiến trình cha.

- Chọn một chip chuỗi dữ liệu bằng con trỏ hoặc bàn phím để ẩn/hiện nó, và so sánh trực tiếp các nguồn CPU và bộ nhớ đã gắn nhãn (bao gồm cả các chỉ số đọc gọn dễ tiếp cận trên khung nhìn di động).
- **Dữ liệu** mở ra một bảng có thể cuộn bằng bàn phím gồm giá trị mới nhất, trung bình, đỉnh, số lượng mẫu và thời gian lấy mẫu cuối cùng. Giá trị trung bình và đỉnh mô tả các khoảng gộp được trả về, không phải các cực trị ở mức sự kiện thô.
- Các khoảng gộp bị thiếu sẽ làm ngắt quãng đường biểu đồ. Một cửa sổ trống và một truy vấn thất bại có các trạng thái khác nhau; các lần làm mới thất bại vẫn giữ lại biểu đồ trước đó kèm theo cảnh báo hiển thị rõ ràng.
- **Trực tiếp** điều khiển chu kỳ thăm dò 10 giây. Làm mới thủ công vẫn khả dụng. Việc thay đổi phạm vi hoặc cửa sổ sẽ tải lựa chọn đó một lần ngay cả khi Trực tiếp đang tạm dừng.
- Việc tiếp nhận nhật ký rõ ràng mang phạm vi toàn daemon. Bảng **Kho lưu trữ nhật ký** tùy chọn hiển thị số lượng tích lũy cho tất cả dự án, độc lập với cửa sổ thời gian đã chọn. Quá trình quét kho lưu trữ của nó chỉ chạy khi đang mở rộng, tối đa một lần mỗi phút một cách tự động.
- Quản trị viên có quyền `OmnitronTelemetry.previewReset` và `OmnitronTelemetry.resetHistory` có thể mở **Đặt lại lịch sử** từ **Chỉ số** để xem trước và cắt bớt lịch sử chỉ số của controller (`RESET METRICS` hoặc `RESET BOTH` trong `ReviewDialog`), với **Kiểm tra bản ghi kiểm toán** khả dụng nếu phản hồi không xác định.

Sử dụng [Trình tạo bảng điều khiển](#dashboard-builder) trong một trong hai không gian làm việc để kết hợp các bảng thông tin. **Chỉ số** và **Trình tạo bảng điều khiển** dùng chung một trình đọc lịch sử duy nhất, vì vậy việc thay đổi khoảng thời gian sẽ không nạp lại danh mục tiến trình, số lượng nhật ký hoặc trạng thái lưu trữ.

### Cấu trúc liên kết {#topology}

Hành động **Không gian làm việc** mở [trình chỉnh sửa đích](./topology.md): các bản nháp có phiên bản, kiểm tra hợp lệ vị trí đặt, bảng **Dung lượng bản sao** (với **Thêm bản sao vào bản nháp** khi `capacity` của stack được khai báo), bằng chứng kết nối và bước chấp nhận đã được rà soát. Các đích đã chấp nhận tách biệt với cấu hình triển khai và khởi động lại; các quá trình di chuyển runtime không được thực thi bởi trình chỉnh sửa.

`/topology` là sơ đồ triển khai được xây dựng từ `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` và `OmnitronInfra.listContainers`. Sơ đồ hiển thị các máy, ứng dụng, dịch vụ được cấp phát và gateway của stack đã chọn. Các cạnh biểu diễn quyền sở hữu/phụ thuộc dịch vụ được khai báo, không phải lưu lượng mạng quan sát được. Một lượt đọc chưa hoàn chỉnh sẽ được gắn nhãn rõ ràng.

Biểu đồ mở ở tỷ lệ dễ đọc (100% khi một thẻ vừa khung hình), thay vì thu nhỏ mọi bản triển khai vào trong cửa sổ. Các thẻ Prism gọn nhẹ hiển thị tên, trạng thái và các chỉ số đọc chính; danh sách tiến trình, mã định danh image và cấu hình đầy đủ vẫn nằm trong trình thanh tra. Biểu đồ phụ thuộc sử dụng các làn bên tiêu thụ/bên cung cấp với rãnh định tuyến rõ ràng; trên màn hình hẹp chúng trở thành một cột. Các biểu đồ không có bằng chứng phụ thuộc sử dụng lưới gọn nhẹ. Trình thanh tra Kết nối giải thích bằng chứng cho từng liên kết.

Thanh công cụ cung cấp tìm kiếm node, chế độ xem biểu đồ và danh sách, thu phóng, khóa vị trí, toàn màn hình và làm mới. **Vừa khung biểu đồ** hiển thị mọi node. Nhấp vào phần trăm để quay về tỷ lệ dễ đọc. Kéo canvas để lia, chụm để thu phóng hoặc giữ Ctrl/Command trong khi cuộn để thu phóng. Khi canvas có tiêu điểm, các phím mũi tên để lia, `+` và `-` để thu phóng, `0` để vừa khung biểu đồ và `1` để khôi phục chế độ xem dễ đọc. Bản đồ thu nhỏ có phần lề trong xung quanh khung nhìn của nó và xuất hiện khi canvas có đủ không gian, kể cả khi trình thanh tra đang mở.

Kéo một thẻ để thay đổi vị trí của nó. Thẻ đang có tiêu điểm di chuyển bằng các phím mũi tên. Giữ Shift để di chuyển nó xa hơn. **Khóa vị trí node** ngăn việc di chuyển ngoài ý muốn. Vị trí đặt được lưu bền vững qua các lần thăm dò và tải lại trong trình duyệt này cho dự án và stack đã chọn. **Sắp xếp các node** xóa các vị trí đặt đó và khôi phục bố cục đáp ứng. Tìm kiếm hoặc chọn một node sẽ đưa nó vào tầm nhìn ở tỷ lệ dễ đọc. Di chuyển một thẻ chỉ thay đổi vị trí của nó trên bản đồ.

Các liên kết đã khai báo sử dụng các cổng riêng biệt và uốn cong vòng qua các thẻ nằm chen giữa. Các phụ thuộc dùng chung sử dụng các đường dẫn riêng biệt. Kết nối giữa các thẻ trong cùng một cột sử dụng khoảng trống bên cạnh chúng. Canvas rộng đặt các nhóm triển khai cạnh nhau. Màn hình hẹp trình bày một cột. Chọn một node để làm nổi bật các liên kết trực tiếp của nó hoặc chọn **Tập trung liên kết** để cô lập chúng. Mở **Kết nối** để xem bằng chứng đã ghi nhận. Nếu một thẻ chặn đường đi, mối quan hệ của nó vẫn khả dụng trong danh sách này.

Chọn một node sẽ mở trình thanh tra bên cạnh biểu đồ trên cửa sổ rộng và dạng trang phương thức trên cửa sổ hẹp. Các tab Prism cung cấp tổng quan, kết nối, cấu hình, chỉ số và nhật ký khả dụng. Lịch sử CPU/bộ nhớ cho các ứng dụng cục bộ lấy từ dịch vụ chỉ số, không phải từ các mẫu được tạo giả khi ngăn kéo mở ra. Các chỉ số đọc cập nhật theo chu kỳ thăm dò; thay đổi phạm vi sẽ xóa lựa chọn cũ. Dung lượng máy chủ không xác định không được hiển thị dưới dạng đồng hồ đo. Các điều khiển vòng đời cục bộ tuân theo quyền hạn của Console; các ứng dụng từ xa vẫn được quản lý thông qua stack sở hữu chúng.

### Container {#containers}

`/containers` trong không gian làm việc Omnitron hiển thị danh mục kiểm kê Docker của controller này, bao gồm cả các container của control-plane và các container chưa được gán. Trong một dự án, **Tất cả stack** hiển thị các container cục bộ thuộc sở hữu của dự án đó và liên kết tới các stack từ xa của nó. Việc chọn một stack cục bộ sẽ thu hẹp bảng về các nhãn sở hữu đã đăng ký của stack đó. **Tổng cục bộ** đếm số dòng trong phạm vi đó.

Chọn một stack từ xa hoặc cụm sẽ hiển thị hạ tầng chỉ đọc được nhóm theo node, với cùng các quan sát như trang chi tiết stack. Mỗi dòng khả dụng hiển thị dịch vụ và container, kèm theo các cổng đã báo cáo, vòng đời, trạng thái sức khỏe và thiết lập. Một node có thể báo cáo danh mục kiểm kê trống. Một danh mục kiểm kê không khả dụng sẽ hiển thị phạm vi bao phủ của nó và bất kỳ lý do nào được báo cáo. Mở rộng **Dịch vụ đã cấu hình** để kiểm tra các khai báo có trạng thái runtime chưa được quan sát thấy.

Truy cập trực tiếp sẽ tải các vị trí stack còn thiếu thông qua kho dự án dùng chung. Các vị trí không xác định hiển thị trạng thái đang tải; các lần đọc thất bại giải thích lỗi và cung cấp nút Thử lại. Trang này không bao giờ coi siêu dữ liệu stack không khả dụng là bằng chứng cho thấy không có stack từ xa nào tồn tại. Thanh trạng thái đảm nhiệm việc làm mới liên tục, và các trình đọc đồng thời dùng chung một yêu cầu.

Danh mục kiểm kê hiển thị trạng thái quan sát được, image, sức khỏe, các cổng đã công bố và phạm vi. **Chưa được báo cáo** không chứng minh trạng thái khỏe mạnh, và **Chưa sẵn sàng** kiểm tra probe container gốc mới nhất (`probeIssue`) độc lập với sức khỏe Docker tổng hợp. Mở **Kiểm tra dung lượng** để kiểm tra biên dung lượng ổ đĩa máy chủ, giới hạn ghi MinIO (với các cơ chế bảo vệ ảnh chụp hết hạn để không thể tái sử dụng các ước tính cũ) và các phần đặt trước lô lưu trữ đang hoạt động hoặc tạm dừng. Kiểm tra nhật ký từ một dòng. Các thao tác khởi động, dừng, gỡ bỏ và tải nhật ký gắn kết từng thay đổi với Docker ID chính xác của container đã rà soát (`expectedContainerId`), hiển thị tiến trình trên container bị ảnh hưởng, đối soát các phản hồi chưa được xác nhận qua các lần làm mới và ngăn chặn các hành động trùng lặp đồng thời để một cú nhấp chuột cũ không thể tác động lên một container đã được tạo lại. Sau một yêu cầu vòng đời, Console làm mới danh mục kiểm kê quan sát được trước khi bật hành động tiếp theo. Hết thời gian chờ hoặc mất kết nối RPC có nghĩa là xác nhận không khả dụng: thao tác có thể đã hoàn tất. Console hiển thị sự không chắc chắn đó và không bao giờ tự động phát lại thay đổi. Nếu lần làm mới đó cũng thất bại, bảng vẫn giữ lại danh mục kiểm kê cuối cùng kèm theo một lỗi đọc riêng biệt; hãy kiểm tra trạng thái hiện tại trước khi thử lại. Các lỗi khác giữ nguyên lý do được báo cáo. Các hành động vòng đời vẫn tuân theo vai trò và quyền sở hữu. Chỉ báo **Chỉ đọc** giải thích các hạn chế của cụm hoặc nền tảng; hãy đưa tiêu điểm vào chỉ báo đó để kiểm tra lý do.

### Triển khai {#deployments}

Mở **Deployments** trong workspace hệ thống để xem các lượt truyền tải và các lần khởi chạy đã được ghi nhận trên khắp các dự án. Chọn một dự án hoặc stack để thu hẹp bảng. Một stack đã được ghi nhận có chủ sở hữu xác định sẽ liên kết tới stack của dự án đó. Mở **Stacks** để kiểm tra trạng thái hiện tại, **Releases** để chọn bản dựng, hoặc **Audit** để xem toàn bộ lịch sử sự kiện.

Bảng mặc định hiển thị lần khởi chạy gần nhất được ghi nhận cho mỗi stack, bao gồm nguồn, tác nhân thực hiện và bản phát hành khi có ghi nhận. Điều này không chứng minh được phiên bản nào đang chạy ở thời điểm hiện tại. Bảng ứng dụng cũ tách biệt lưu giữ các bản ghi trước đây, vốn có nhãn phiên bản được yêu cầu và trạng thái thành công nhưng không xác lập một lần triển khai artifact thực tế. Đường dẫn thay đổi cũ của nó đã bị vô hiệu hóa cả trong RPC lẫn Console; hãy sử dụng quy trình release/stack để triển khai hoặc quay về bản phát hành trước.

Các quan sát truyền tải bám theo dự án và stack đã chọn, bao gồm cả các cấu hình được nhập vào. Mỗi hàng hiển thị node, ứng dụng, giai đoạn cuối cùng và thông báo chẩn đoán. **Transfer details** cung cấp ID thao tác, thời điểm quan sát và ID bản phát hành nếu có. Một quan sát đã cũ hoặc bị gián đoạn sẽ hiển thị rằng trạng thái hoàn tất là không xác định. Các controller đời trước có thể trả về các quan sát chưa được gán nguồn, nằm trong một danh sách có thể mở rộng riêng biệt. Trang chỉ yêu cầu các chế độ xem mà người dùng hiện tại được cấp quyền. CLI cũng cung cấp các quan sát tương tự thông qua `omnitron stack progress`.

### Cảnh báo {#alerts}

Mở **Alerts** trong thanh điều hướng toàn cục để xem cảnh báo trên tất cả các workspace. Khi thanh trạng thái hiển thị số lượng cảnh báo đang kích hoạt, hãy chọn mục đó để đi thẳng tới **Active Alerts** tại `/alerts#firing`. Cách này cũng hoạt động từ bên trong một workspace dự án. Liên kết trên thanh trạng thái yêu cầu quyền đọc tóm tắt cảnh báo, các cảnh báo đang kích hoạt và các quy tắc.

Thông báo trên màn hình và âm thanh sử dụng quyền đọc cảnh báo đang kích hoạt. Lần đọc thành công đầu tiên sẽ ghi nhận những gì đang kích hoạt sẵn. Các cảnh báo tiếp theo có mức độ nghiêm trọng bằng hoặc cao hơn mức đã chọn trong **Settings** có thể thông báo cho bạn từ bất kỳ trang nào, kể cả thẻ trình duyệt chạy nền. Việc thu hồi quyền truy cập hoặc đăng xuất sẽ hủy các lượt đọc đang chờ. Một phiên được cấp quyền mới sẽ bắt đầu với danh sách cảnh báo đang kích hoạt riêng của phiên đó.

Danh sách đang kích hoạt hiển thị tối đa 100 cảnh báo kích hoạt gần nhất cùng mức độ nghiêm trọng, nội dung thông báo và thời điểm kích hoạt. Một cảnh báo đã được xác nhận vẫn nằm trong danh sách cho đến khi được xử lý dứt điểm. Nếu các cảnh báo đã tự hết trước khi bạn mở liên kết, mục này sẽ hiển thị không có cảnh báo nào đang kích hoạt. Việc xác nhận cảnh báo và chỉnh sửa quy tắc của cảnh báo đều yêu cầu quyền tương ứng; các thao tác cập nhật và xóa quy tắc truyền vào `expectedRevision` lạc quan để các chỉnh sửa đồng thời thất bại một cách rõ ràng thay vì âm thầm ghi đè lên nhau.

Ngăn kéo **Notifications** hợp nhất (được xây dựng bằng `NotificationCenter` của Prism) kết hợp thông báo cảnh báo và thông báo flow trong cùng một luồng và đồng bộ hóa trạng thái đã đọc riêng tư theo từng tài khoản giữa các thẻ thông qua `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` và sự kiện đẩy `daemon.inbox_changed`. Các hộp thoại rà soát sử dụng `ReviewDialog` của Prism để tiêu đề và các nút xác nhận luôn hiển thị trong tầm nhìn khi cuộn qua các danh mục dài.

### Pipeline {#pipelines}

Mở **Pipelines** để chỉnh sửa các định nghĩa và **Runs** để kiểm tra từng bước của một lượt chạy đã được ghi nhận. Workspace đang chọn sẽ lọc các định nghĩa theo đích hiện tại của chúng và lọc các lượt chạy theo đích đã được lưu tại thời điểm tiếp nhận; bạn có thể tìm kiếm trực tiếp các lượt chạy và kiểm tra tên tự động hóa gốc của từng lượt chạy cùng với phạm vi đích của nó. Một định nghĩa có đích nằm ở nhiều stack sẽ xuất hiện trong từng workspace khớp tương ứng. Một biên nhận cũ chỉ gắn với một dự án sẽ xuất hiện dưới mục **All stacks** của dự án đó. Từ một lượt chạy bị gián đoạn, hãy dùng **Inspect remote receipts** để kiểm tra đích hoặc **Continue remaining steps** để tiếp tục phần công việc đã được rà soát.

### Trace {#traces}

`/traces` là trình xem trace phân tán ở phạm vi hệ thống được hỗ trợ bởi `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` và `OmnitronTraces.getServiceMap`. Khi điều hướng từ `traceId` của một mục nhật ký, trang sẽ mở và tải trực tiếp các trace khớp trong một truy vấn duy nhất đồng thời giữ nguyên ngữ cảnh điều hướng. Cả hai RPC lấy danh sách và bản đồ dịch vụ đều chạy song song qua `Promise.allSettled` theo chu kỳ thăm dò 15 giây (kèm làm mới thủ công qua nút trên thanh công cụ hoặc phím `R`), nhờ đó lỗi ở một endpoint sẽ hiển thị cảnh báo mà không làm trắng chế độ xem còn lại.

Lọc danh sách trace gần đây (tối đa 50 trace khớp, phân trang qua `AdminDataTable`) theo **Service**, **Operation** và **Min duration (ms)**, hoặc đặt lại toàn bộ bộ lọc chỉ bằng một cú nhấp chuột. Mở rộng một hàng trace sẽ hiển thị cấu trúc phân cấp **SpanWaterfall** cho thấy dịch vụ, thao tác, thanh dòng thời gian tương đối, thời lượng và nhãn trạng thái `ok` / `error` của từng span. Bên cạnh danh sách, **Service Map** lập bảng số lượt gọi từ nguồn đến đích, độ trễ trung bình và tỷ lệ lỗi phần trăm (được tô sáng khi tỷ lệ lỗi vượt quá 5%).

### Node {#nodes}

`/nodes` — danh mục các node trong cụm. Thông tin cho từng node:
- Trạng thái, hostname, dấu thời gian thấy lần cuối.
- Thanh thời gian hoạt động (90 ngày với các đoạn xanh lục/vàng/đỏ — được hỗ trợ bởi `getUptimeBar`).
- Thời điểm kiểm tra sức khỏe gần nhất được ghi nhận sẽ làm mới cùng trạng thái node, độc lập với quá trình tổng hợp lịch sử chậm hơn. Khi không thể đọc lịch sử, giao diện giữ lại bằng chứng gần nhất và hiển thị cảnh báo.
- Kiểm tra kết nối SSH.
- Các thao tác trên từng node: rút tải (drain), xóa, chỉnh sửa.
- Việc chỉnh sửa host, cổng SSH, người dùng hoặc phương thức xác thực của node sẽ xóa mọi bản nháp thông tin xác thực SSH đã nhập và khóa nút **Save** cho đến khi một khóa trong danh sách hoặc mật khẩu được chọn tường minh cho đích mới; các khóa tự động phát hiện không bao giờ được tự động chọn. Đổi tên node sẽ giữ nguyên thông tin xác thực đã lưu. Thay thế một khóa đã mã hóa yêu cầu nhập cụm mật khẩu mới hoặc chọn tường minh tùy chọn xóa cụm mật khẩu đã lưu. Mất quyền truy cập phát hiện khóa chỉ xóa các trường khóa và cụm mật khẩu.
- **Diagnose** báo cáo trạng thái tham gia cụm, các ứng dụng node không khỏe mạnh (cho hết hạn các lượt kiểm tra mức độ sẵn sàng đã cũ thay vì hiển thị kết quả đạt cũ như hiện tại) và các thao tác nhận lệnh mà backend đó công bố; bộ lọc node không khỏe mạnh giữ nguyên tiêu điểm khi điều tra chẩn đoán theo phạm vi. Nếu thiếu bằng chứng tham gia từ một daemon cũ hơn, trạng thái sẽ hiển thị là không xác định.

Trong **Nodes → Managed backend updates**, quản trị viên chọn bản dựng và thứ tự máy chủ. **Stage from controller catalog** phân phối một runtime niêm phong khớp tương ứng tới từng máy chủ. Quá trình chuẩn bị trả về một liên kết ngay lập tức và hiển thị tiến trình kiểm định. Hãy rà soát ứng viên, chủ sở hữu và đích khôi phục của từng máy chủ trước khi chọn **Apply reviewed plan**. Người xem có thể mở lại biên nhận để xem phần nào đã hoàn tất và quá trình thực thi dừng lại ở đâu. Xem [bàn giao cụm máy chủ](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) để biết cách chuẩn bị artifact, các lệnh CLI và quy trình khôi phục.

### Sao lưu {#backups}

Mở **Infrastructure → Backups** (`/backups`, phạm vi hệ thống) để kiểm tra mức độ bao phủ sao lưu, các bản ghi lưu trữ và biên nhận thao tác mà không thực hiện thay đổi nào. Trang yêu cầu ít nhất một trong các quyền `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` hoặc `OmnitronBackups.listOperations`. Cả **Backups** (`/backups?tab=archives|operations`) và **Settings** (`/settings?tab=sessions|security|notifications`) đều hỗ trợ URL `?tab=` có thể đánh dấu trang, lịch sử Quay lại/Tiến tới của trình duyệt và cơ chế dự phòng theo quyền; **Settings** tải các phiên đang hoạt động theo nhu cầu. Mỗi thẻ tải độc lập khi mở cùng nút **Refresh** thủ công và ẩn các hàng trước đó nếu lượt đọc thất bại:

- **Coverage** (`getBackupStatus`): các cảnh báo tạm dừng tiếp nhận hoặc thao tác chưa xác nhận, lịch trình đã cấu hình (lần chạy tiếp theo, kết quả lần đạt gần nhất, số lần thất bại, số mục bị bỏ qua và bị loại trừ), các ngoại lệ theo lịch trình và mức độ bao phủ theo từng stack.
- **Archives** (`listBackups`): bảng có thể tìm kiếm theo nguồn gốc, cơ sở dữ liệu, bucket hoặc ID bản lưu trữ kèm ngày UTC và kích thước, ghi chú rõ các nguồn gốc cũ chưa được ghi nhận và phạm vi nội dung đối tượng.
- **Operations** (`listOperations`): các biên nhận sao lưu/khôi phục đang chờ xử lý và đã rà soát, bao gồm ID thao tác và các trạng thái `Reviewed · outcome still unknown`.

Các bản ghi lưu trữ và tên lịch trình hiển thị được lấy từ chỉ mục của controller; chúng không xác minh khả năng kết nối tới đích hay chứng minh mức độ sẵn sàng khôi phục. Hãy dùng [`omnitron backup`](./cli.md#backups) cho các thao tác thay đổi và khôi phục vận hành.

### Dự án {#projects}

`/projects` là sổ đăng ký dự án ở phạm vi hệ thống, được làm mới mỗi 15 giây khi thẻ đang hiển thị và được phản chiếu bởi bộ chuyển workspace trên thanh đầu trang. Tìm kiếm các dự án đã đăng ký theo tên hoặc đường dẫn; mỗi thẻ hiển thị tên hiển thị và định danh đăng ký của dự án, số lượng stack đang hoạt động trên tổng số stack đã đăng ký (tách biệt nguồn cấu hình chính và nguồn cấu hình nhập vào), đường dẫn thư mục tuyệt đối, các stack đã bật và thời gian đã đăng ký; chọn thẻ sẽ mở workspace của dự án đó. Các chỉnh sửa đăng ký bảo vệ khỏi tình trạng rà soát lỗi thời khi siêu dữ liệu dự án thay đổi đồng thời.

Các thao tác khả dụng tuân theo quyền `OmnitronProject`:

- **Create project** (`reviewProjectCreation` và `createProject`) — khởi tạo khung một dự án mẫu đã được rà soát.
- **Add existing project** (`addProject`) — đăng ký một thư mục kho mã hiện có chứa cấu hình Omnitron (sau khi xem trước bằng `omnitron init --existing --check`).
- **Import stacks** (`importConfiguration`) — gắn các cấu hình stack trong thư mục con vào dự án đã chọn.
- **Project settings** (`updateProject`) — cập nhật đường dẫn kho mã đã đăng ký và liệt kê các cấu hình stack đã gắn.
- **Remove registration** (`removeProject`) — hủy đăng ký dự án mà không xóa bất kỳ tệp hay tài nguyên lưu giữ nào trên đĩa, đồng thời hiển thị lý do chặn (bao gồm `runningStacks > 0`) khi việc gỡ bỏ bị chặn.

### Hệ thống {#system}

Mở `/system` để kiểm tra máy chủ (host) đang chạy daemon. **Host** chọn daemon đang kết nối hoặc một node mesh đã đăng ký khi vai trò của bạn cho phép đọc từ xa. Node được chọn và tab chi tiết được lưu trong URL. Mỗi kết quả đọc xác định máy chủ báo cáo, thời điểm thu thập và thời lượng. **Live** thăm dò (poll) mỗi năm giây trong khi tab đang hiển thị. Hãy tạm dừng nó để so sánh các con số hoặc dùng **Refresh system snapshot** cho một lần quan sát.

Trong Omnitron 0.4.15, **Inspect storage** mở các thông số phần cứng khi máy chủ được chọn báo cáo lỗi. Trên tab **Storage**, trạng thái phần cứng và dung lượng hệ thống tệp vẫn hiển thị độc lập. Bạn có thể thấy có bao nhiêu thành viên mirror đang đồng bộ ngay cả khi hệ thống tệp còn nhiều dung lượng trống. Xem [Chẩn đoán mirror bị suy giảm](diagnostics.md#host-storage-health).

Controller yêu cầu node được chọn cung cấp snapshot của chính nó qua mesh đã xác thực. Cả hai đầu phải hỗ trợ thao tác đọc này. Nếu một node cũ hơn từ chối thông tin xác thực mesh, trang sẽ nêu tên node và quyền cần kiểm tra. Người dùng có vai trò viewer có thể chọn node. Thông tin xác thực của node chỉ có thể trả lời cho chính máy chủ của nó.

Tải CPU, bộ nhớ đã cấp phát (committed memory), mount đầy nhất và thông lượng mạng chia sẻ một phần tóm tắt gọn nhẹ. **Overview** bao gồm thời gian hoạt động (uptime) của máy chủ và daemon, bộ nhớ tiến trình, bản build được báo cáo và tải theo từng lõi có thể mở rộng. **Storage** liệt kê tất cả các mount được báo cáo theo mức độ sử dụng kèm dung lượng khả dụng theo byte. **Network** liệt kê các giao diện mạng ngoài được báo cáo với cả hai họ IP và tốc độ liên kết. Trên các peer đã cập nhật, tốc độ tổng hợp các giao diện ngoài đang hoạt động ngay khi có mẫu dữ liệu. Các peer cũ hơn báo cáo theo phạm vi lấy mẫu mạng ban đầu của chúng.

Một snapshot không đầy đủ sẽ nêu tên từng bộ thu thập (collector) bị thiếu và lý do. Một peer không khả dụng giữ nguyên quan sát gần nhất của chính nó kèm theo cảnh báo. Việc chuyển đổi máy chủ sẽ xóa kết quả đọc trước đó. Một snapshot cũ hơn 15 giây sẽ được đánh dấu là cũ (stale). Đồng hồ từ xa chạy nhanh hơn 15 giây sẽ được báo cáo riêng. CLI và các agent có thể lấy cùng snapshot đó bằng lệnh `omnitron --json system --node <id>`.

### Trình tạo Dashboard {#dashboard-builder}

Mở `/dashboard-builder`, chọn một dashboard, sau đó chọn **Edit layout**. **Add panel** cho phép bạn chọn số lượng ứng dụng và tổng tài nguyên, lịch sử CPU hoặc bộ nhớ được lưu giữ, lỗi và khởi động lại, runtime của controller, hoặc các cảnh báo đang kích hoạt. Đặt tiêu đề, chiều rộng và tên ứng dụng chính xác (tùy chọn). Một panel ứng dụng sẽ đi theo dự án và stack đang được chọn. Các panel của controller xác định rõ ràng phạm vi của chúng.

Sử dụng các tùy chọn của panel để chỉnh sửa, di chuyển nó lên trước hoặc ra sau (bao gồm di chuyển trực tiếp bằng bàn phím có bảo vệ xung đột đối với các chỉnh sửa bố cục đồng thời), hoặc xóa nó. Các thao tác này hoạt động được từ bàn phím. Các thẻ (card) tự động xếp lại thành một cột trên màn hình hẹp. Thao tác **Data** của biểu đồ mở các quan sát chính xác phía sau biểu đồ đó. Biểu đồ lịch sử sử dụng các mẫu được lưu giữ với dấu thời gian gốc của chúng. Các mẫu bị thiếu sẽ để lại khoảng trống. Một nguồn không khả dụng hoặc thiếu quyền sẽ hiển thị trên panel bị ảnh hưởng. Một yêu cầu cảnh báo thất bại không thể biến thành số đếm bằng không.

Khi **Live** đang tạm dừng, việc chọn nguồn dữ liệu hoặc cửa sổ lịch sử khác sẽ đọc dữ liệu đó một lần. **Refresh** yêu cầu một lần quan sát khác.

**Dashboard options → Settings** thay đổi tên, khoảng thời gian làm mới và cửa sổ lịch sử. **New dashboard** bắt đầu một bảng trống. **Duplicate** tạo một bố cục độc lập. **Export layout** và **Import layout** chuyển dữ liệu JSON có phiên bản giữa các trình duyệt. Quá trình nhập (import) xác thực bố cục và tạo một dashboard riêng biệt. Các chỉnh sửa bố cục được lưu trong trình duyệt này. Nếu bộ nhớ trình duyệt từ chối ghi, hãy xuất bố cục phiên làm việc trước khi đóng. Tài liệu chứa các định nghĩa panel và bộ lọc. Các số đo và quyền hạn đến từ Console tiếp nhận.

### Cài đặt {#settings}

`/settings` sử dụng bốn tab Prism cho tài khoản đã đăng nhập và các tùy chọn cảnh báo cục bộ trên trình duyệt:

- **General** — hiển thị hồ sơ tài khoản hiện tại (tên người dùng, tên hiển thị, vai trò, ID người dùng) cùng với thẻ **Backend runtime** (`BackendRuntimeCard`).
- **Security** — tự đổi mật khẩu được xác thực ở phía client bằng `consolePasswordError` trước khi gọi `OmnitronAuth.changePassword`.
- **Sessions** — liệt kê các phiên đang hoạt động từ `OmnitronAuth.getActiveSessions`, đánh dấu phiên `current`, thu hồi từng phiên không phải hiện tại thông qua `OmnitronAuth.signOut` và cung cấp **Revoke All Others** khi có nhiều hơn một phiên khác đang hoạt động.
- **Notifications** — các nút bật/tắt cục bộ trên trình duyệt (`localStorage`) cho thông báo trên máy tính (yêu cầu quyền `Notification` của trình duyệt khi bật), cảnh báo âm thanh và ngưỡng mức độ nghiêm trọng tối thiểu (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

Lựa chọn giao diện (**Light**, **Dark**, **Use system theme**) nằm trong menu **Account** ở thanh tiêu đề thay vì một tab riêng trong Settings.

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

Access token được lưu trong `sessionStorage` dưới khóa `omnitron_token` (thông qua `SessionTokenStorage` của Prism). Đăng xuất sẽ xóa khóa này và gọi `OmnitronAuth.signOut({ sessionId })`. Các phương thức `signIn`, `validateToken`, `validateSession`, `refreshSession` và `signOut` khai báo quyền truy cập truyền tải ẩn danh (anonymous transport access). Session ID vẫn là thông tin xác thực dạng bearer; việc đăng xuất đã xác thực còn kiểm tra thêm quyền sở hữu.

## RBAC trên giao diện người dùng {#rbac-in-the-ui}

Ứng dụng web sử dụng ba vai trò người dùng của daemon (`viewer`, `operator`, `admin`) thông qua `OmnitronAccess.describe()`. Phản hồi được xây dựng từ các RPC decorator đang hoạt động và các quy tắc phân quyền. Không có ma trận vai trò nào được duy trì độc lập trên trình duyệt.

| Thành phần giao diện | Hành vi |
| --- | --- |
| Điều hướng và các trang được bảo vệ | Chỉ hiển thị khi phương thức đọc nền tảng được cấp quyền (`/audit` yêu cầu cả `OmnitronAudit.available` và `OmnitronAudit.list`; `/pipelines` của dự án yêu cầu `OmnitronPipelines.listWorkspace`; `/backups` yêu cầu bất kỳ quyền đọc `OmnitronBackups` nào) |
| Các điều khiển thay đổi dữ liệu và hộp thoại | Ẩn khi năng lực RPC tương ứng không tồn tại |
| Access | Hiển thị các quyền phương thức của tài khoản hiện tại; các điều khiển tài khoản quản trị viên yêu cầu quyền riêng của chúng |
| Không gian làm việc SSH | Chỉ dành cho quản trị viên, có kiểm tra phiên hoạt động và quyền sở hữu trên mọi thao tác |
| Settings | Tùy chọn tài khoản/phiên hiện tại và thay đổi mật khẩu |

`useAccess()` và `Can` tiêu thụ các năng lực `service.method` có kiểu dữ liệu; `AccessBoundary` sử dụng điểm vào xác thực chỉ bảo vệ (guard-only) của Prism. Việc xác minh bị thiếu hoặc thất bại sẽ không cấp bất kỳ quyền nào. Daemon tự thực thi kiểm tra độc lập trên mọi yêu cầu. Xem [Quyền truy cập Console](./access.md) để biết các giới hạn và điểm mở rộng.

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

Các kênh được xác thực dựa trên `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'`, v.v. — tên không hợp lệ trả về `400 Bad Request`), và `unsubscribe()` không nhận tham số vì nó giải phóng đăng ký của peer đang gọi. Console sử dụng hai phương thức truyền tải cho cùng một Netron API. Các lời gọi có kiểu dữ liệu như `OmnitronLogs.queryLogs` và `OmnitronNodes.getKernelRollout` sử dụng truyền tải HTTP dưới `/netron/` (phân biệt giữa rớt kết nối truyền tải mơ hồ và lỗi đã xác nhận bằng `isLostRpcAcknowledgement` từ `@omnitron-dev/omnitron/dto/services`). Các sự kiện đẩy (push) sử dụng truyền tải WebSocket tại `/ws`. Trình duyệt xác thực peer Netron của mình và đăng ký thông qua `OmnitronEvents`.

Ứng dụng web đăng ký thông qua một `DaemonWsClient` duy nhất (`src/netron/ws-client.ts`) cấp dữ liệu cho kho lưu trữ thời gian thực dùng chung. Thanh trạng thái duy trì một đăng ký xuyên suốt Console đã xác thực, bao gồm cả khi truy cập trực tiếp vào Access, Files hoặc Terminal. Các đăng ký của trang dùng chung cùng một kết nối; việc rời khỏi một trang không làm ngắt kết nối của thanh trạng thái.

**Live** có nghĩa là cả xác thực và đăng ký sự kiện đều đã thành công. **Polling** có nghĩa là cơ chế đẩy không khả dụng và việc thăm dò có giới hạn đang cung cấp các bản cập nhật. Việc giải phóng consumer cuối cùng sẽ đặt lại trạng thái kết nối ngay lập tức; một trang đã kết nối trước đó không thể để lại chỉ báo Live bị cũ phía sau. Đăng xuất và các phiên bị thu hồi sẽ đóng các đăng ký của chúng. Các quy tắc này áp dụng cho mọi vai trò được ủy quyền.

## Chế độ build / chạy {#build--run-modes}

### Chế độ Dev {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

Client RPC sử dụng `baseUrl` tương đối, do đó máy chủ dev Vite ủy quyền (proxy) cho daemon (xem `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP của daemon) và `/ws` → giao thức truyền tải Netron WebSocket của daemon trên `:9802`. Daemon phải đang chạy sẵn (`omnitron up`).

Máy chủ dev được đặt chủ ý ở cổng `9810`, nằm ngoài dải `9800`–`9803`. Trước đây nó từng yêu cầu cổng `9802` — cổng WebSocket của daemon — nên không thể khởi động trong khi daemon mà nó cần giao tiếp đang chạy, và proxy `/ws` của chính nó lại trỏ ngược về chính nó. Hãy đăng nhập bằng cùng tài khoản bạn sử dụng với bản build production — migration `001_initial_schema` tạo sẵn một người dùng `admin` duy nhất với mật khẩu `admin` trong lần khởi động daemon đầu tiên, và mật khẩu này phải được đổi qua Settings → Security trước khi phơi bày ra bên ngoài. Quá trình khởi động Console sẽ quay về loopback trong khi mật khẩu khởi tạo này vẫn đang được sử dụng. Một master sẽ từ chối đăng ký TCP/HTTP/WebSocket công khai cho đến khi bước kiểm tra thông tin xác thực xác nhận mật khẩu khởi tạo không còn được chấp nhận; nếu không thể thực hiện kiểm tra thì việc công bố (publication) cũng bị từ chối.

### Bản build Production {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Gói đã biên dịch nằm trong `webapp/dist/`. Nó **không** được phục vụ trực tiếp bởi daemon — `omnitron webapp start` khởi chạy một container `omnitron-nginx` gắn kết (mount) `dist/`, phục vụ trên `:9800`, và reverse-proxy `/netron/*` tới trình lắng nghe HTTP của daemon (`:9801`) và `/ws` tới truyền tải WebSocket của daemon (`:9802`).

Một container nginx đang chạy có thể đọc trực tiếp thư mục này. Để xác thực trong khi Console đang phục vụ lưu lượng truy cập, hãy sử dụng [bản build cô lập](#publishing-console-updates) từ thư mục gốc của kho lưu trữ Omni. Thư mục đầu ra phải là thư mục mới.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Hãy kích hoạt backend và frontend cùng nhau khi một thay đổi bổ sung các dịch vụ RPC. `OmnitronAccess` và `OmnitronTerminal` được đăng ký trong quá trình khởi động master; việc sao chép tài nguyên trình duyệt không thể kích hoạt chúng. Hãy lên kế hoạch khởi động lại daemon xoay quanh các workload được giám sát, xác minh các dịch vụ mới qua CLI, sau đó chuyển đổi các tài nguyên được phục vụ. Giữ lại frontend trước đó để phục hồi (rollback).

Trước khi khởi động lại, hãy ghi lại trạng thái của từng ứng dụng và trạng thái tiến trình con, không chỉ số lượng đang trực tuyến tổng hợp. Kiểm tra xem các tệp thực thi gốc vẫn tồn tại, đồ thị phụ thuộc đã cài đặt phân giải đúng thực thể Titan dự kiến, và các kiểm tra runtime bất biến đều đạt. Các tiến trình chạy lâu có thể vẫn khỏe mạnh sau khi các phần phụ thuộc trên đĩa của chúng đã trở nên không tương thích với một lần khởi động mới.

Hãy bảo toàn backend, frontend, cấu hình, snapshot cơ sở dữ liệu nhất quán, các lockfile và các artifact phụ thuộc thực tế trước đó. Chỉ một bản sửa đổi mã nguồn hoặc một manifest hàm băm (hash manifest) không thể tái tạo lại một runtime được liên kết phát triển chưa được lưu trữ. Không thay thế hash toàn vẹn cũ của một thử nghiệm để tiếp nhận các phần phụ thuộc mới; hãy đăng ký một bản tiếp nối (continuation) riêng biệt và giữ lại các kết quả trước đó của nó.

Sau khi kích hoạt, hãy xác minh các quyền hiệu lực bằng `omnitron access show`, so sánh mọi tiến trình từng chạy trước đó với đường cơ sở (baseline), và kiểm tra tình trạng ứng dụng ngoài trạng thái tiến trình. Thử nghiệm các chế độ xem của admin, operator và viewer, thu hồi phiên và một kết nối SSH được xác minh độc lập. Xác minh rằng các thay đổi tin cậy (trust) và các sự kiện vòng đời terminal xuất hiện trong Audit. Xóa các tài khoản kiểm thử tạm thời và đóng các shell kiểm thử sau khi xác minh.

### Mở ứng dụng web {#open-the-webapp}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron webapp build` | Biên dịch gói (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Khởi động container `omnitron-nginx` phục vụ tĩnh + gateway (`-f`/`--force` tạo lại container) |
| `omnitron webapp stop` | Dừng và xóa container nginx |
| `omnitron webapp status` | Báo cáo xem container console có đang chạy / khỏe mạnh hay không |
| `omnitron webapp open` | Mở ứng dụng web đang chạy trong trình duyệt hệ thống (tự khởi động trước nếu đang dừng) |

Tất cả các lệnh vòng đời Console đều hỗ trợ `--json` với một kết quả có cấu trúc và không có văn bản tiến trình. Một bước tiếp theo bị lỗi sau khi khởi động thành công được báo cáo là `outcome: "applied"`, thay vì ngụ ý rằng Console đã bị dừng trở lại. Sử dụng `omnitron --json webapp status` để kiểm tra trạng thái container được quan sát; xem [Đầu ra CLI và kết quả vòng đời](./cli.md#webapp-console-ui).

## Bộ chuyển đổi dự án {#project-switcher}

Thanh tiêu đề hiển thị không gian làm việc được đặt tên theo URL hiện tại. Sử dụng menu không gian làm việc để truy cập lại một dự án. Khi mở liên kết đến một dự án khác, bạn sẽ được đưa tới chủ sở hữu của tài nguyên đó, ngay cả khi mở trong tab mới. Nút Quay lại (Back) của trình duyệt sẽ trở về địa chỉ trước đó cùng bộ lọc stack của nó.

## Dữ liệu trống và không khả dụng {#empty--error-states}

Một danh mục kiểm kê đã hoàn tất nhưng không có mục nào sẽ hiển thị trạng thái trống. Lỗi đọc ban đầu sẽ hiển thị thông báo lỗi và hành động thử lại. Khi việc làm mới thất bại sau một lần thành công trước đó, các trang giữ lại kết quả quan sát gần nhất sẽ gắn nhãn dữ liệu đó là đã cũ (stale). Việc bị từ chối quyền truy cập sẽ xóa các chỉ số được bảo vệ trong chế độ xem bị ảnh hưởng. Một phản hồi đến muộn từ chế độ xem trước đó không thể điền lại dữ liệu vào chế độ xem hiện tại. Hãy kiểm tra không gian làm việc hiện tại và quyền hạn trước khi thử lại.

## Đặc điểm hiệu năng {#performance-characteristics}

- **Phân tách mã (Code-splitting)** — mỗi trang được tải lười bằng `React.lazy`.
- **HMR** — Vite + SWC; tức thì trong môi trường phát triển.
- **Polling + push** — các trang thăm dò (poll) daemon theo chu kỳ và kho lưu trữ thời gian thực `zustand` dùng chung sẽ áp dụng các sự kiện được đẩy về; không sử dụng lớp bộ nhớ đệm TanStack/React Query. `usePolledResource` và `usePollingEffect` gắn kết cơ chế polling trong `useLayoutEffect` (chỉ cập nhật các callback ref sau khi render đã được commit) để React `<Suspense>` ngắt các bộ hẹn giờ và tạm dừng các lượt đọc chạy nền trong khi một chế độ xem bị tạm ngưng hoặc bị ẩn, đồng thời các trình đọc danh mục đã gắn (mounted) vẫn khả dụng trong các lượt poll ở pha layout.
- **WebSocket** cho các trình đăng ký `OmnitronEvents` — mỗi tab dùng một socket `DaemonWsClient`.

## Thêm trang mới {#adding-a-new-page}

1. Đặt trang vào thư mục `src/pages/` và đăng ký route tải lười (lazy route) của nó trong `src/routes/index.tsx`.
2. Khai báo phạm vi hệ thống hoặc dự án của trang, các quyền RPC bắt buộc và hỗ trợ bộ lọc stack trong `src/routes/navigation.tsx`. Thanh bên, bảng lệnh (command palette) và trình bảo vệ route (route guard) đều đọc cùng một định nghĩa này. Sử dụng trình tạo URL không gian làm việc dùng chung cho các liên kết tới tài nguyên.
3. Đọc dữ liệu thông qua dịch vụ Netron có định kiểu trong `src/netron/client.ts`. Tái sử dụng danh mục dùng chung cho dữ liệu dự án và `usePolledResource` cho các chỉ số được làm mới độc lập.
4. Kiểm thử việc truy cập trực tiếp, thay đổi không gian làm việc và vai trò có đặc quyền tối thiểu có thể sử dụng trang.

## Các phản mẫu cần tránh {#anti-patterns}

- **Lưu trữ bí mật trong `localStorage`.** Chỉ lưu token xác thực; đối với các bí mật thực sự, `OmnitronSecrets` của daemon mới là nơi phù hợp.
- **Polling thay vì đăng ký nhận sự kiện.** Khi `OmnitronEvents` đã phát ra thay đổi, hãy sử dụng nó — điều này giúp daemon tiết kiệm rất nhiều lượt khứ hồi RPC.
- **Bỏ qua `AuthGuard`.** Mọi route được bảo vệ phải nằm bên trong trình bao `<AuthGuard>`; các kiểm tra xác thực tùy biến trên từng trang rất dễ bị sai lệch theo thời gian.
- **Gọi trực tiếp daemon bằng `fetch`.** Hãy sử dụng các proxy dịch vụ có định kiểu từ `src/netron/client.ts` — chúng mang theo bearer token và cung cấp cho bạn kiểu dữ liệu đầu cuối (end-to-end) từ các DTO của daemon.

## Quản trị SSH và vai trò {#ssh-and-role-administration}

[Không gian làm việc SSH](./terminal.md) cung cấp các tab terminal độc lập, chế độ chia đôi màn hình, tìm kiếm, xem lại nội dung dán và vòng đời CLI/backend dùng chung thông qua Xec. Nó được tải lười và duy trì trạng thái gắn (mounted) xuyên suốt quá trình điều hướng sau lần sử dụng đầu tiên.

[Quyền truy cập](./access.md) hiển thị chính sách của daemon đang chạy cho mọi vai trò người dùng. Quản trị viên có thể tạo tài khoản, thay đổi vai trò và thu hồi phiên. Các thay đổi tài khoản và các dòng nhật ký kiểm toán tương ứng được ghi (commit) cùng nhau; các truy vấn danh bạ tài khoản không bao giờ trả về mã băm mật khẩu hay bí mật xác thực hai yếu tố.

## Điều hướng gọn nhẹ và cuộn trang {#compact-navigation-and-scrolling}

Các trang Console sử dụng một đường dẫn điều hướng (breadcrumb) duy nhất để xác định vị trí và điều hướng. Một tiêu đề cấp một ẩn và tiêu đề tab trình duyệt giữ lại tên trang nhằm phục vụ khả năng truy cập (accessibility). Các mục breadcrumb cha sử dụng định tuyến phía client, do đó việc điều hướng giữa các phần vẫn giữ nguyên các không gian làm việc đã gắn và các phiên SSH của chúng. Các hành động của trang vẫn nằm cạnh đường dẫn điều hướng; các tiêu đề nội dung vẫn định danh cho các thẻ và tiểu mục.

Mục đang hoạt động trên thanh bên xác định phần sở hữu tài nguyên đang mở. Các breadcrumb cha liên kết đến các danh mục mà người vận hành có thể đọc. Nút Quay lại của trình duyệt khôi phục trang giới thiệu ban đầu cùng với không gian làm việc và bộ lọc gốc của nó.

Khung ứng dụng (application shell) chiếm toàn bộ khung nhìn khả dụng. Thanh tiêu đề, điều hướng và thanh trạng thái của nó nằm cố định trong cửa sổ, trong khi các trang thông thường cuộn trong vùng nội dung chính. Các khung SSH và khung vẽ cấu trúc liên kết (topology canvas) có cơ chế cuộn nội bộ riêng. Thanh trạng thái sẽ ẩn dần các chi tiết phụ trên màn hình hẹp trong khi vẫn giữ lại trạng thái kết nối và sức khỏe ứng dụng. Các token chủ đề của Prism cung cấp màu nền terminal, màu chữ, con trỏ và vùng chọn.


### Phản hồi cho các thao tác {#feedback-for-operations}

Các tác vụ do người dùng kích hoạt sẽ phản hồi ngay lập tức tại điểm thao tác. Thành phần `OperationStatus` dùng chung của Console hiển thị tên thao tác, ngữ cảnh liên quan và thời gian chờ đã trôi qua; các nút tải (loading button) của MUI ngăn việc gửi trùng lặp nhiều lần. Sau mười giây, trạng thái sẽ nêu rõ rằng hệ thống vẫn đang chờ xác nhận. Đây là các chỉ báo chờ, không phải ước tính tiến độ. Trình đọc màn hình nhận trạng thái thao tác mà không đọc cập nhật từng giây; các tùy chọn giảm chuyển động (reduced-motion) cũng được tôn trọng.

Kết nối/đóng SSH, mở và lưu tệp, điều khiển truyền tải, thay đổi tài khoản và vai trò, nhập stack, đọc/lập kế hoạch/thay đổi cấu trúc liên kết (topology), lưu định nghĩa tự động hóa, dọn dẹp bản phát hành và làm mới nút thủ công đều sử dụng cơ chế phản hồi này. Lỗi được giữ nguyên trong hộp thoại hoặc không gian làm việc nơi thao tác được yêu cầu. Các thao tác ghi (mutation) không tự động thử lại. Hết thời gian chờ yêu cầu (request timeout) không được mô tả như bằng chứng cho thấy thao tác từ xa đã thất bại hoặc bị hủy.

Trong quá trình làm mới chạy nền, chế độ xem được cấp quyền hiện tại có thể giữ lại kết quả đọc thành công gần nhất. Một thao tác làm mới chủ động sẽ hiển thị trạng thái chờ riêng của nó. Các quá trình truyền tải giữ nguyên tiến độ theo byte/tệp từ daemon; một lượt tải lên đang chờ xuất bản không có nghĩa là đã hoàn tất chỉ vì toàn bộ các byte đã được truyền đi.

Quy ước thiết kế cho mọi hành động mới đều giống nhau: ghi nhận ngay lập tức, trạng thái chờ trung thực, kết quả được xác nhận hoặc lỗi có thể xử lý được, và chi tiết khi cần. Giữ phản hồi chính ngay bên cạnh điều khiển khởi tạo; tránh các biểu ngữ và hộp thoại trùng lặp. Trạng thái hoàn thành chưa xác định là một trạng thái riêng biệt, không bao giờ là thành công hay một tỷ lệ phần trăm bịa đặt. Tiêu điểm bàn phím (keyboard focus) và thông báo trạng thái hỗ trợ truy cập là một phần của hành động, chứ không phải một chế độ tương tác bổ sung.

CLI và các agent phải nhận được cùng các danh mục kết quả và ID chẩn đoán như Console. Trong HTTP RPC, các mã lỗi số ổn định phân biệt giữa từ chối truy cập (403), mất danh tính (401), xung đột (409) và cơ quan thẩm quyền không khả dụng (503). Cả vòng xoay chờ (spinner) lẫn chuỗi lỗi tiếng Anh đều không phải là một giao ước tự động hóa.

### Đọc sự kiện nhật ký đã mở rộng {#reading-an-expanded-log-event}

Một sự kiện đã mở rộng sẽ tiếp nối hàng được chọn trên cùng một bề mặt, với thanh nhấn màu hẹp thể hiện mức độ và ngữ cảnh được căn chỉnh, ngăn cách bởi các đường phân cách mảnh. Các thông điệp nhiều dòng giữ nguyên ngắt dòng và các token dài tự động xuống dòng trong khung nhìn. Trên các cửa sổ hẹp, thông điệp sẽ chuyển xuống bên dưới thời gian, ứng dụng và mức độ, còn các trường siêu dữ liệu được xếp chồng lên nhau.

Nhấn **Enter** hoặc **Space** trên hàng để mở rộng sự kiện. Nhấn **Escape** để thu gọn sự kiện và trả tiêu điểm về nút mở rộng. Các trường ứng dụng, thời gian sự kiện và thời gian thu thập, luồng nguồn, trace và các nhãn vẫn đọc được mà không cần mở thẻ JSON. **Raw event** hiển thị toàn bộ bản ghi gốc, bao gồm số thứ tự thu thập và siêu dữ liệu tiếp nhận. **Copy JSON** sao chép bản ghi đó và báo lỗi bảng nhớ tạm kèm vùng văn bản có thể chọn để sao chép thủ công nếu thất bại.

### Bảng, bộ lọc và lớp phủ {#tables-filters-and-overlays}

Các thành phần dùng chung `Table` và `AdminDataTable` của Prism gói gọn thao tác cuộn ngang bên trong `TableViewport`. Đặt tiêu điểm vào một vùng bảng được đặt tên để cuộn bằng bàn phím; các hàng có `onRowClick` cũng chấp nhận phím Enter và Space mà không chặn các liên kết hoặc nút lồng bên trong. Phần phân trang nằm ngoài vùng các hàng cuộn và tự sắp xếp lại khi vùng chứa bị hẹp. `maxHeight` giới hạn chiều cao của các hàng, không giới hạn phần phân trang. Console cung cấp chiều rộng tối thiểu dễ đọc cho các bảng vận hành rộng thay vì nén các cột của chúng vào vừa cửa sổ.

Nhật ký kiểm toán (Audit) là lịch sử chỉ dành cho quản trị viên ghi lại các hành động trên mặt phẳng điều khiển (control-plane) xuyên suốt các dự án; bộ chọn không gian làm việc không thu hẹp phạm vi của nó. Các bộ lọc tài nguyên, hành động và tác nhân được hiển thị rõ ràng. Mỗi hàng hiển thị dấu thời gian gọn, hành động, kết quả và tác nhân. Mở rộng hàng bằng cách nhấp chuột, nhấn Enter hoặc Space để đọc thời gian chính xác, tài nguyên, nguồn gốc và chi tiết có cấu trúc thông qua cùng trình kết xuất trường như nhật ký ứng dụng. Nhấn Escape để thu gọn phần chi tiết. Các định danh dài sẽ tự động xuống dòng trong phạm vi hàng.

Huy hiệu tác nhân giữ nguyên sự phân biệt giữa **Local client** (`omnitron-local`, CLI hoặc MCP được tiếp nhận thông qua Unix socket riêng tư), **System** (hành động của chính daemon), **Service** (một thực thể chính khác trên mặt phẳng điều khiển) và **User** (một tài khoản Console). Danh tính đầy đủ được lưu trữ vẫn có sẵn trong phần chi tiết; huy hiệu không tự bịa ra tên người dùng hay gộp các thực thể chính riêng biệt lại với nhau.

**Load older** đóng băng trang đang hiển thị và theo dõi ID của mục cuối cùng. Máy chủ sắp xếp các bản ghi có cùng dấu thời gian theo ID và so sánh dấu thời gian bên trong PostgreSQL, nhờ đó độ chính xác dấu thời gian thấp hơn của JavaScript không thể làm bỏ sót bản ghi. **Resume** hoặc **Refresh** quay lại trang mới nhất. Con trỏ đã bị xóa yêu cầu phải làm mới lại; một lịch sử không khả dụng không được thể hiện như một dấu vết trống bình thường. Chi tiết có cấu trúc bị giới hạn kích thước và thông tin xác thực được ẩn bớt (redact) cả khi ghi lẫn khi đọc, bao gồm cả các mảng lồng nhau từ các bản ghi cũ hơn. Các trình giữ chỗ `[object]` trong lịch sử không thể khôi phục thông tin vốn chưa từng được lưu trữ.

Trang Quyền truy cập (Access) sử dụng menu thao tác tài khoản gọn nhẹ, bảng tham chiếu vai trò có thể thu gọn và ô tìm kiếm quyền có thể xóa nhanh kèm trạng thái không có kết quả khớp rõ ràng. Các quyền vẫn tiếp tục đến từ daemon; việc sắp xếp lại giao diện trực quan không làm thay đổi chính sách.

Các biểu mẫu và menu kế thừa các ghi đè MUI của Prism. Hộp thoại lấp đầy các khung nhìn nhỏ bằng `100dvh`; nội dung của chúng có thể cuộn trong khi các nút hành động vẫn dễ tiếp cận. Các nhãn menu dài tự xuống dòng, các cặp trường biểu mẫu xếp chồng trên cửa sổ nhỏ, và các thao tác tài khoản phụ trả tiêu điểm bàn phím về nút kích hoạt khi đóng lại. Mở hộp thoại xác nhận để xem lại một thao tác; việc chỉ mở một menu hoặc biểu mẫu sẽ không thực thi thao tác đó.

Bộ chọn không gian làm việc sử dụng cùng menu MUI và khoảng cách của Prism như các hành động trên hàng, điều khiển Select và menu ngữ cảnh. Các nhóm menu có khoảng cách đường phân chia đối xứng và menu cuộn trong khung nhìn như một vùng bàn phím duy nhất. Các phím mũi tên di chuyển giữa các mục; phím Home/End đi tới hai đầu của menu. **Add project** mở biểu mẫu đăng ký hiện có và chỉ được cung cấp khi có quyền `OmnitronProject.addProject`; việc mở biểu mẫu không đăng ký bất kỳ thứ gì.

Chạy toàn bộ các bài kiểm thử Console bằng lệnh `pnpm --dir apps/omnitron/webapp test`. Lệnh này bao gồm cả các bài kiểm thử trong `test/webapp` và các bài kiểm thử đặt cùng chỗ trong `webapp/src` sử dụng cùng các bí danh (alias) như bộ kiểm thử của gói, bao gồm cả các điểm kết nối nút cấu trúc liên kết thực tế.

Console truyền `omnitronTheme` dùng chung từ Prism vào `PrismProvider`. Chủ đề này cung cấp các bề mặt sáng và tối, hình học thành phần và các trạng thái tương tác.

## Không gian làm việc tự động hóa {#automation-workspace}

Quản trị viên sử dụng **Pipelines** để chỉnh sửa các phụ thuộc tác vụ, chọn đích thực thi và xem xét định nghĩa chính xác trước khi bắt đầu một lượt chạy. Mở một lượt chạy đã được ghi lại để kiểm tra các bước và đầu ra của nó. [Thực thi và khôi phục pipeline](./automation.md)

**Flows** kết nối các nguồn, quyết định và đầu ra. Quản trị viên có thể kiểm thử một sự kiện mẫu và kiểm tra tác động được đề xuất trước khi kích hoạt đồ thị trong không gian làm việc đã chọn. [Xây dựng luồng sự kiện](./flows.md)

**Agent Studio** kết nối người vận hành với một nhóm thông qua các trình kết nối gói đăng ký cục bộ. Trong không gian làm việc hệ thống, một buổi phỏng vấn có thể đề xuất mẫu khởi tạo dự án. Trong không gian làm việc dự án, cuộc hội thoại thuộc về dự án đó và có thể được giới hạn trong một stack. Bản nháp, tệp đính kèm và các tin nhắn đang chờ gửi được cô lập trong cuộc hội thoại gốc của chúng, và các ID đích truy vấn trùng lặp sẽ bị từ chối. Người vận hành xem xét đề xuất. Việc tạo tệp và triển khai sử dụng quyền hạn cũng như quy trình xem xét của các dịch vụ tương ứng. [Dùng thử Agent Studio](./studio.md#try-agent-studio)

## Cấu hình watch {#watch-configuration}

Việc bật lại chế độ watch sử dụng cấu hình khởi động hoặc nạp lại được chấp nhận gần nhất của daemon, bao gồm cả cấu hình được chọn từ một dự án đã đăng ký. Daemon không tìm lại một cấu hình không liên quan từ thư mục làm việc của bên gọi. Các trình theo dõi build (build watcher) cho các ứng dụng đã đăng ký xuất hiện trong cùng trạng thái watch với các trình theo dõi tệp (file watcher) truyền thống.

Việc đọc định nghĩa, các lần build ban đầu và các lần build lại khi watch đều phân giải nhãn nguồn và thông tin chẩn đoán của trình biên dịch theo vị trí tương đối so với điểm vào nguồn (source entry). Chúng không phụ thuộc vào thư mục làm việc của tiến trình controller. Mã nguồn gói workspace được biên dịch theo cùng chính sách phân giải đó; các gói đã cài đặt vẫn giữ nguyên danh tính phụ thuộc runtime của chúng.


## Không gian làm việc tệp {#file-workspace}

[Tệp](./files.md) cung cấp hai vị trí node độc lập theo dạng tab, chỉnh sửa văn bản có kiểm tra phiên bản và sao chép bền vững giữa các node. Các tab và khung nhìn bảng của Prism dùng chung shell Console; CodeMirror chỉ tải khi có tài liệu được mở. Các cửa sổ hẹp giữ lại cả hai bảng điều khiển phía sau một nút chuyển A/B. Điểm xuất mặc định là `/`, bị giới hạn bởi quyền quản trị viên và tài khoản hệ điều hành của daemon; cấu hình node có thể giới hạn các thư mục gốc, đặt chúng ở chế độ chỉ đọc hoặc vô hiệu hóa quyền truy cập. Việc chọn một thư mục sẽ hiển thị rõ ràng các chế độ tệp lưu trữ (archive-file) và đóng gói-khôi phục (pack-and-restore), với các định dạng được dò tìm trên các node đã chọn. Tiến trình truyền tải phân biệt rõ các giai đoạn chụp ảnh nhanh (snapshot), mã hóa, byte mạng, khôi phục và xuất bản chưa hoàn tất; các lỗi dọn dẹp vẫn giữ lại một hành động thử lại chuyên biệt.


## Hợp đồng API dùng chung {#shared-api-contracts}

Console và CLI dùng chung các hợp đồng truyền tải (wire contract) được xuất bởi `@omnitron-dev/omnitron/dto/services`. Phạm vi sao lưu, truy vấn kiểm toán (audit), tình trạng sức khỏe node, tiến độ rollout và tiến độ build bản phát hành đều được khai báo trong tầng DTO chung; các phần triển khai daemon cũng sử dụng chính những định nghĩa đó. Các kiểu dịch vụ đã xuất hiện có vẫn khả dụng để đảm bảo tính tương thích. Quá trình kiểm tra kiểu (typecheck) của Console không tải các phần triển khai daemon, cơ sở dữ liệu hay dịch vụ, và một bài kiểm thử hồi quy đồ thị trình biên dịch (compiler-graph regression test) sẽ thực thi nghiêm ngặt ranh giới đó.

## Xuất bản các bản cập nhật Console {#publishing-console-updates}

Từ một bản checkout mã nguồn, lệnh `pnpm --filter @omnitron/console build` thực hiện kiểm tra kiểu và build vào một thư mục tạm trước khi xuất bản. `omnitron webapp build` sử dụng cùng đường dẫn này. Nó không bao giờ để Vite làm trống thư mục mà nginx đang phục vụ.

Các tài nguyên (asset) đã băm (hashed) được đưa vào trước khi tệp HTML mới được thay thế một cách nguyên tử (atomically), trong khi thư mục được gắn (mount) vẫn giữ nguyên tại chỗ. Các URL hiện có không thể bị thay đổi nội dung byte. Trình xuất bản giữ lại ít nhất ba thế hệ (generation) và thời gian ân hạn bảy ngày; quá trình dọn dẹp chỉ xóa những tệp được ghi nhận trong sổ cái xuất bản (publication ledger) có nội dung byte không thay đổi. Nó không bao giờ xóa bớt các tệp không liên quan. Sổ cái và khóa ghi độc quyền (exclusive writer lock) nằm bên cạnh `dist`, bên ngoài thư mục gốc web. Một trình xuất bản bị buộc dừng (killed) sẽ để lại một khóa kèm PID của nó để kiểm tra; hãy xác minh tiến trình đã dừng hẳn trước khi xóa khóa đó.

Trình đóng băng runtime (runtime freezer) sẽ từ chối một gói có chứa thư mục `webapp` nhưng không có `webapp/dist/index.html`. Hãy bao gồm bản Console đã build sẵn hoàn chỉnh trước khi đóng băng; một gói không giao diện (headless) có chủ đích sẽ bỏ qua hoàn toàn `webapp`. Không bao giờ chỉnh sửa một runtime đã niêm phong để bổ sung các tài nguyên bị thiếu: hãy chuẩn bị một artifact hoàn chỉnh, xác minh nó, sau đó kích hoạt thông qua quy trình [bàn giao backend](./backend-handoff.md) và đối chiếu lại container Console bằng lệnh `omnitron webapp start`.

Chỉ các phản hồi tài nguyên thành công mới được lưu vào bộ nhớ đệm (cache): các URL có băm theo nội dung (content-hashed) là bất biến; các tài nguyên không băm yêu cầu xác thực lại sau một giờ. Các phản hồi thất bại, bao gồm cả các chunk bị thiếu (404), sử dụng `Cache-Control: no-store`. Điều này ngăn việc một tệp bị thiếu tạm thời khiến trình duyệt bị kẹt trên một tuyến đường (route) lỗi sau khi đã khôi phục. Các trình duyệt đã lưu cache những lỗi như vậy từ các phiên bản cũ hơn có thể cần thực hiện tải lại cứng (hard reload).

Một tab đang mở sẽ giữ nguyên bản build đã tải của nó. Console so sánh build ID của mình với phiên bản trong `/console-version.json` bằng [trình theo dõi cập nhật của Prism](../frontend/prism/components.md#update-notices). Có hai thông báo cung cấp nút **Tải lại** (**Reload**) vì những lý do khác nhau.

- **Console update available.** (Đã có bản cập nhật Console.) Máy chủ đã báo cáo một build ID khác.
- **This page could not load.** (Không thể tải trang này.) Một tài nguyên đã tải thất bại. Hãy kiểm tra kết nối trước khi cho rằng đã có bản build mới.

Một tuyến đường (route) bị lỗi vẫn giữ nguyên các trình chỉnh sửa và terminal đang mở ở trạng thái được gắn (mounted). Hãy lưu bản nháp và kiểm tra mọi thao tác đang chờ xử lý trước khi chọn **Tải lại** (**Reload**). Cơ chế bảo vệ thay đổi chưa lưu của trình chỉnh sửa tệp cũng áp dụng cho thao tác tải lại chủ động. Console không tự động làm mới trang hay lặp lại một lệnh.

Từ thư mục gốc mã nguồn Omni, hãy dùng `pnpm exec xec build-console --out-dir` với một đích đến mới để kiểm tra, đóng gói và đóng dấu một bản ứng viên. Để xuất bản từ một bản checkout đã được rà soát, hãy chạy lệnh sau. Lệnh này sẽ build lại và cập nhật thư mục `webapp/dist` của bản checkout đó.

```bash
pnpm exec xec build-console
```

Hãy giữ lại bản checkout đã rà soát trước đó, tệp khóa và các tài nguyên để phục vụ khôi phục. Một bản cập nhật chỉ dành cho Console không khởi động lại daemon, các ứng dụng hay các worker thử nghiệm. Việc cập nhật mã nguồn backend vẫn là một [thao tác bảo trì daemon](./daemon.md#updating-a-source-runtime) riêng biệt.

Console cấu hình bộ máy biểu đồ được Prism sử dụng với các trình kết xuất đường/vùng (line/area) và cột (bar), chú giải (legend), tương tác bàn phím, thanh công cụ, tính năng xuất (export) và chú thích (annotation). Các bên sử dụng Prism khác vẫn giữ nguyên bộ máy mặc định của chúng. Hãy bổ sung thêm các lệnh import biểu đồ vào tệp `src/charts.ts` của Console khi đưa vào một loại biểu đồ mới. Các chunk MUI/Emotion bảo toàn thứ tự khởi tạo của mã nguồn; hãy kiểm thử ứng dụng đã build trên trình duyệt sau khi thay đổi các quy tắc chia chunk, chứ không chỉ dựa vào mã thoát thành công của trình đóng gói.

Bộ kiểm thử hồi quy của trình xuất bản bao gồm các tình huống thay thế HTML bị gián đoạn, tài nguyên của các tab đang mở sẵn, xung đột URL bất biến và thời gian lưu giữ có giới hạn. Chạy bộ kiểm thử này bằng lệnh `pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Phạm vi bao phủ lịch sử trong chẩn đoán node {#historical-coverage-in-node-diagnostics}

Số liệu sao chép (replication) tách biệt hàng đợi hiện tại đang khỏe mạnh khỏi phạm vi bao phủ trước khi có biên nhận bền vững (durable receipt). Hãy mở rộng mục **History before receipts · coverage and gaps** (Lịch sử trước khi có biên nhận · phạm vi bao phủ và khoảng trống) để xem từng khoảng nguồn đã kiểm toán, số hàng đã kiểm tra/kỳ vọng, các bản ghi hiện có và đã khôi phục, thời gian xác minh, độ chính xác được giữ lại và phần lịch sử trước đó không khả dụng. Phần này sử dụng cùng bằng chứng với `omnitron node check`; xem thêm [quy trình khôi phục](./cluster.md#history-before-delivery-receipts).

Khi một lần khôi phục đã được rà soát lấp đầy một khoảng trống đã biết, phần hiển thị chi tiết sẽ cho thấy giải thích, thời gian xác minh và nguồn bằng chứng riêng biệt của lần khôi phục đó. Bản kiểm toán gốc vẫn được giữ lại; không có cảnh báo chưa được giải quyết nào bị xóa bỏ chỉ nhờ một chỉ số hàng đợi hiện tại thành công.


### Theo dõi log trực tiếp và lịch sử đầy đủ {#live-log-tail-and-complete-history}

Thẻ ứng dụng bắt đầu với tối đa 200 mục log. Khi có con trỏ (cursor), tính năng theo dõi trực tiếp (live tail) thăm dò theo chu kỳ hai giây với một cửa sổ giới hạn tối đa 50 sự kiện khớp cho mỗi lần thăm dò và giữ lại tối đa 2.000 hàng trong trình duyệt. Một cửa sổ bị đầy sẽ được đánh dấu rõ ràng: một đợt tăng đột biến (burst) có thể vượt quá lượng mà live tail hiển thị. Hãy sử dụng khoảng thời gian lịch sử và phân trang để xem toàn bộ bản ghi được lưu giữ trong cơ sở dữ liệu, bao gồm các sự kiện đến muộn có dấu thời gian nguồn sớm hơn. Các chỉ báo xác nhận thu thập/nhật ký (capture/journal) và cơ sở dữ liệu mô tả khả năng lưu trữ bền vững một cách độc lập với màn hình hiển thị giới hạn này. Một chỉ báo tiếp nhận (ingestion) khỏe mạnh không đồng nghĩa rằng mọi hàng đã lưu trữ đều đang hiển thị trên màn hình.


### Bản phát hành và các bản triển khai hiện tại {#releases-and-current-deployments}

Chế độ xem **Deployment state** (Trạng thái triển khai) trên trang Releases và chi tiết stack kết hợp danh mục dự án hiện có với lịch sử triển khai. Nó hiển thị số lượng ứng dụng đang chạy/đã cấu hình thực tế của từng stack và khả năng kết nối tới các node. Lần triển khai được ghi nhận gần nhất được gắn ngày và liên kết riêng. Số lượng artifact được lưu trữ trên controller sử dụng bộ lọc dự án đang chọn. Việc build một artifact không khởi động stack. Quản trị viên có thể mở **Releases → Prune** để xem trước việc dọn dẹp theo phạm vi dự án hoặc toàn hệ thống (bảo vệ các lựa chọn stack đang hoạt động) và xác nhận xóa bằng mã băm SHA-256 `review` đã được rà soát từ bản xem trước.

**History: test** là một nhãn lịch sử trung tính. **Git: no remote branch** mô tả một quan sát kiểm soát mã nguồn tại thời điểm build, không phải một bản triển khai cục bộ. Các tiến trình không chứng thực bản phát hành hiện tại của chúng sẽ hiển thị **Current release not reported**. Các lần đọc thất bại và các node không thể truy cập vẫn giữ trạng thái chưa xác định. Các lần làm mới danh mục sử dụng lại kho lưu trữ workspace dùng chung; việc chuyển đổi dự án sẽ loại bỏ các phản hồi đến muộn từ workspace cũ.

Các biên nhận khởi chạy đã xác minh xuất hiện tách biệt khỏi lịch sử triển khai, kèm theo phạm vi bao phủ trên từng node và lý do cụ thể cho các bằng chứng bị thiếu hoặc xung đột. **Inspect installed files** (Kiểm tra các tệp đã cài đặt) bắt đầu một phép so sánh chỉ đọc tường minh với các bản lưu trữ được giữ lại. Hành động này hiển thị tiến độ và giữ kết quả có dấu thời gian của nó tách biệt khỏi danh tính khởi chạy: các tệp đã cài đặt bị sửa đổi, các bản phát hành nền tảng mơ hồ và các backend node không được hỗ trợ sẽ không trở thành một bản phát hành đang chạy đã xác minh. Các điểm vào (entry point) khớp nhau được gắn nhãn là kiểm tra từng phần, không phải tính toàn vẹn của toàn bộ bản cài đặt.

`omnitron release status <project>` sử dụng cùng mô hình đọc này; hãy thêm `--inspect-installed` để thực hiện cùng phép so sánh trên đĩa theo yêu cầu. Xem [Bản phát hành và xác minh](./releases.md#understand-what-is-built-and-what-is-running) để biết các ranh giới bằng chứng, định dạng JSON và mã thoát.

## Xem thêm {#see-also}

- [CLI](./cli.md) — cùng giao diện vận hành từ terminal
- [Tham chiếu dịch vụ](./services-reference.md) — mọi RPC mà webapp sử dụng
- [Kiến trúc](./architecture.md) — vị trí của webapp trong hệ thống
- [Prism](../frontend/prism/index.md) — cung cấp RPC client `@omnitron-dev/prism/netron` mà webapp sử dụng, cùng một số thành phần UI chọn lọc (phần lớn UI sử dụng MUI)
- [netron-browser](../frontend/netron/browser.md) — lớp truyền tải RPC trình duyệt nền tảng mà netron client của Prism xây dựng trên đó
