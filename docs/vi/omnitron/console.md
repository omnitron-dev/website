---
sidebar_position: 11
id: "vi/omnitron/console"
slug: "/vi/docs/omnitron/console"
title: "Bảng điều khiển web"
description: "Tìm đúng ứng dụng, đọc kết hợp trạng thái sẵn sàng và chỉ số, đồng thời đối chiếu chế độ xem trên Console với lệnh kiểm tra CLI chỉ đọc."
locale: "vi"
canonicalId: "omnitron/console"
canonicalSha256: "72416ecc39e01b49"
---

# Bảng điều khiển web {#web-console}

Console giúp bạn trả lời hai câu hỏi khác nhau. **Tiến trình có đang trực tuyến không?**
Hãy kiểm tra thực thể (instance) và thế hệ (generation) của nó. **Nó có thể phục vụ lưu lượng không?** Hãy kiểm tra các phép kiểm tra mức độ sẵn sàng của ứng dụng cùng kết quả quan sát gần nhất.

Trên bản cài đặt mà bạn vận hành, trước tiên hãy chạy `omnitron webapp status`. Khi Console đang chạy, hãy mở URL trong báo cáo đó và đăng nhập. Lệnh tắt `omnitron webapp open` cũng có thể khởi chạy một phiên bản Console tạm thời nếu nó đang dừng. Hãy dùng lệnh status để kiểm tra ở chế độ chỉ đọc.

Hướng dẫn này bám sát [Console 0.4.41](https://github.com/omnitron-dev/omni/tree/v0.4.41/apps/omnitron/webapp). Nó sử dụng cùng các dịch vụ Netron RPC như CLI. Không gian làm việc (workspace) được chọn và quyền hạn của bạn sẽ quyết định những dữ liệu và thao tác nào khả dụng.

## Đọc cảnh báo {#read-a-warning}

Các ảnh chụp màn hình sử dụng dữ liệu mẫu từ bản dựng xem trước của Console. Hãy đối chiếu stack, trạng thái sẵn sàng và các chỉ số. Chọn một ảnh để mở ở kích thước đầy đủ.

<ConsoleGuide hydrate="visible" locale="vi" />

1. Trong **Sample → staging → Overview**, hãy đối chiếu **Process** và **Health** cho `search`. Cả bảy ứng dụng đều đang trực tuyến. Một ứng dụng báo cáo cảnh báo.
2. Mở **search → Overview**. Bốn trên năm phép kiểm tra đạt. Hàng đợi lập chỉ mục báo cáo 42 tài liệu đang chờ, trong đó tài liệu cũ nhất đã xếp hàng từ 35 giây trước.
3. Mở **Metrics**. Ba yêu cầu đã trả về mã 5xx kể từ khi tiến trình khởi động. Ô hiển thị độ trễ bao phủ 60 giây và các biểu đồ hiển thị năm phút. Chỉ riêng tổng số đó không cho phép bạn xác định thời điểm xảy ra lỗi.
4. Dùng **View logs** trên trang tổng quan ứng dụng để kiểm tra khoảng thời gian xung quanh cảnh báo. Kiểm tra xem hàng đợi có đang rút bớt không trước khi cân nhắc khởi động lại. Chỉ riêng số lượng không thể cho bạn biết quá trình lập chỉ mục có bị đình trệ hay không.

Để có góc nhìn thứ hai về cùng stack đó, hãy dùng [trình tạo lệnh chỉ đọc](./cli.md#inspect-one-stack) với dự án `sample` và stack `staging`. Nếu một trong hai tên khác với mục tiêu hiện tại của bạn, hãy chuyển không gian làm việc trước.

### Tôi đang đọc lần khởi chạy nào? {#which-launch}

Trong thẻ ứng dụng cục bộ, hãy đọc **Runtime → Generation** cùng với handle của controller và ID tiến trình. Một ứng dụng có thể giữ nguyên tên qua các lần khởi động lại. Hãy kiểm tra ba bảng điều khiển sau trước khi rút ra kết luận.

| Bảng điều khiển | Phạm vi dữ liệu hiển thị | Việc cần làm tiếp theo |
| --- | --- | --- |
| **Overview** | Trạng thái tiến trình và mức độ sẵn sàng tách biệt nhau. Báo cáo từ một thế hệ (generation) khác không thể xác minh lần khởi chạy này. | Hãy đọc cảnh báo và lỗi trước tiên. Nếu báo cáo đã hết hạn hoặc làm mới thất bại, hãy kiểm tra dấu thời gian trước khi tin vào kết quả trước đó. |
| **Logs** | Luồng log nối tiếp bám theo handle ứng dụng cục bộ. Nó có thể kéo dài qua nhiều lần khởi chạy. | Hãy đối chiếu mốc thời gian với lần khởi chạy. Dùng **Pause** để đọc trong một khung ổn định và **Refresh logs** để tải một lần. |
| **Metrics** | Dữ liệu tổng hợp áp dụng cho handle cục bộ. Lịch sử CPU và bộ nhớ yêu cầu một quyền riêng biệt. | Chọn **History**, sau đó chọn **Data** để xem các giá trị mới nhất, trung bình và đỉnh. Dấu gạch ngang nghĩa là hiện chưa có mẫu đo. Số không nghĩa là giá trị đo được bằng không. |

**View logs** chuyển tiêu điểm sang tab Logs. Bạn có thể đánh dấu (bookmark) URL ứng dụng kèm `?tab=logs` hoặc `?tab=metrics`. Chuỗi tìm kiếm không được đưa vào URL. Việc chuyển bảng điều khiển sẽ dừng các tác vụ đọc nền của bảng điều khiển trước đó.

## Phạm vi không gian làm việc và stack {#workspace-and-stack-scope}

**Omnitron** hiển thị controller và các tiến trình cục bộ của nó. **Projects** mở danh mục dự án (registry). Chọn một dự án để làm việc với các stack, ứng dụng và bản triển khai của dự án đó. Các trang như **Logs** và **Topology** đều có sẵn trong cả hai không gian làm việc và hiển thị danh mục tài nguyên tương ứng.

Ví dụ: giả sử hai dự án `reports` và `billing` cùng chạy một ứng dụng tên `api` trong stack `dev`. Từ trang **Overview** của hệ thống, hãy mở dòng `reports/dev/api`. Đích đến là `/projects/reports/apps/dev/api`. Phần đầu trang xác định dự án và mục **Applications** được kích hoạt trên thanh bên. Nếu có quyền truy cập danh mục tài nguyên, mục breadcrumb cấp cha sẽ mở danh sách ứng dụng. Liên kết chia sẻ, tab mới và thao tác tải lại trang đều trỏ về cùng một ứng dụng. Nút Quay lại của trình duyệt sẽ đưa bạn về không gian làm việc trước đó.

Chọn **All stacks** để xem toàn bộ danh mục tài nguyên của một dự án. Chọn một stack để thu hẹp danh sách, ví dụ `/projects/reports/apps?stack=dev`. Chi tiết stack có địa chỉ riêng, chẳng hạn `/projects/reports/stacks/dev`. Một bản phát hành (release) thuộc về dự án xây dựng nó và có thể có các quan sát từ nhiều stack. Việc chọn một stack sẽ thu hẹp các quan sát đó và đặt mục tiêu triển khai ban đầu.

Huy hiệu không gian làm việc đếm số stack của dự án. Chân trang tóm tắt phạm vi hiện tại. Trên màn hình hẹp, phần đầu trang chỉ hiển thị riêng tên stack. Hãy mở bộ chọn để đọc đầy đủ tên dài.

## Vị trí thao tác nhất quán {#consistent-action-placement}

Các điều khiển dạng thẻ ngang và dạng hàng đặt thao tác xóa ở mép đầu, với khoảng cách rộng hơn trước các lệnh thông thường. Chân thẻ giữ các lệnh thông thường đó gần nhau ở mép cuối, và các nhóm sẽ tự xuống dòng trên màn hình hẹp. Các điều khiển chỉ có biểu tượng đều khai báo rõ thao tác và tài nguyên cho công nghệ hỗ trợ.

Menu tràn sử dụng thành phần dùng chung `RowActions`: các lệnh thông thường đặt trước, các lệnh mang tính phá hủy đặt sau cùng phía sau vạch ngăn cách. Điều hướng bàn phím tuân theo thứ tự đó và phím Escape đưa tiêu điểm về nút kích hoạt. Hộp thoại xác nhận đặt nút Cancel trước nút xác nhận thao tác phá hủy tường minh. Việc sắp xếp lại điều khiển không bao giờ loại bỏ các bước kiểm tra vai trò, giới hạn quyền sở hữu, trạng thái vô hiệu hóa hay bước xác nhận.

## Một mô hình bàn phím thống nhất {#one-keyboard-model}

Console sử dụng ba cấp độ tiêu điểm: **Console → vùng không gian làm việc → điều khiển**. Vòng tiêu điểm hiển thị đánh dấu điều khiển đang hoạt động; việc chọn tệp độc lập với con trỏ. Bảng lệnh (command palette) sử dụng cùng hệ thống điều hướng đã được cấp quyền như thanh bên. Các phím tắt kích hoạt những thao tác hiện có và vẫn giữ nguyên kiểm tra quyền, hộp thoại xác nhận và trạng thái vô hiệu hóa.

| Phạm vi | Phím | Thao tác |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Tìm một trang hoặc lệnh khả dụng |
| Console | Ctrl/Cmd+/ | Mở hướng dẫn phím tắt |
| Vùng | F6 / Shift+F6 | Di chuyển tiến / lùi giữa thanh điều hướng, công cụ, bảng và không gian làm việc |
| Chế độ xem hiện tại | `/`, R | Đưa tiêu điểm vào ô tìm kiếm khả dụng; làm mới chế độ xem hiện tại |
| Điều khiển | Tab / Shift+Tab | Di chuyển giữa các điều khiển; phím mũi tên điều khiển tab và menu |
| Bảng | Up/Down, Home/End, Page Up/Down | Duyệt các hàng; Enter để mở, Space để chọn, Escape đưa về khung nhìn bảng |
| Danh sách tệp | Tab / Shift+Tab | Vào một khung tại danh sách tệp của nó; chuyển đổi A/B, kể cả trên màn hình hẹp |
| Tệp | Escape | Chuyển đổi qua lại giữa danh sách tệp và các điều khiển của nó |
| Danh sách tệp | Shift+Up/Down, Space, Ctrl/Cmd+A | Mở rộng vùng chọn, bật/tắt chọn một tệp, chọn các mục đã tải |
| Tệp | Enter, Left/Right, Alt+Left/Right | Mở, thư mục cha/thư mục đã chọn, lịch sử thư mục |
| Tệp | Ctrl/Cmd+L | Chỉnh sửa đường dẫn hiện tại |
| Tệp | F2, F4, F5, Delete | Đổi tên, mở/chỉnh sửa, sao chép sang khung bên kia, chuyển vào thùng rác |
| Logs | Home | Nhảy tới các dòng log mới nhất đang hiển thị |
| Topology | 0, 1 | Vừa khung đồ thị, khôi phục tỷ lệ dễ đọc |

Khi đi vào một khung tệp bằng phím Tab từ thanh bên, phím F6 hoặc tiêu điểm lập trình, tiêu điểm sẽ đặt vào danh sách tệp của khung đó, giống như khi chọn một hàng bằng con trỏ. Sau đó nhấn Tab để chuyển đổi giữa A/B. Nhấn Escape để đi vào thanh công cụ của khung, nơi có thể điều hướng bằng Tab thông thường; nhấn Escape lần nữa để quay lại danh sách. Việc nhấp vào ô nhập liệu hoặc bộ chọn được giữ nguyên hành vi mặc định có chủ đích. F6 di chuyển giữa các vùng không gian làm việc, ngoại trừ các breadcrumb lồng nhau. Phím này cũng thoát khỏi vùng nhập SSH; trong hộp thoại trình soạn thảo, nó xoay vòng qua các tab, công cụ và tài liệu của hộp thoại đó chứ không bao giờ chạm tới các điều khiển nền. Các phím tắt khác và việc nhập văn bản của chúng vẫn thuộc về bề mặt đó; Console không chặn các lệnh đang gõ, văn bản đang soạn bộ gõ (composing text) hoặc các sự kiện phím đã được xử lý. Hộp thoại tạm ngưng các lệnh nền. Một không gian làm việc Files hoặc SSH được giữ lại ở trạng thái ẩn không thể thực thi phím tắt cho trang khác.

Bảng lệnh sử dụng `CommandPalette` của Prism; hành vi bảng và tìm kiếm dùng chung đến từ `TableViewport` và `SearchInput` của Prism. Các phần mới của Console nên sử dụng các thành phần cơ bản này cùng `data-keyboard-region` cho các vùng có ý nghĩa. Các nút tìm kiếm/làm mới hiện có có thể khai báo `data-console-command`; các không gian làm việc chuyên biệt đăng ký hành động theo ngữ cảnh bằng `useConsoleActions`, chỉ được bật khi đang hiển thị. Tránh gắn thêm trình lắng nghe sự kiện keydown toàn cục khác. Giữ cho callback của mỗi lệnh được dùng chung với điều khiển con trỏ tương ứng, và kiểm tra lại quyền tại ranh giới RPC.

## Bằng chứng phụ thuộc trong Topology {#dependency-evidence-in-topology}

Topology kết hợp trạng thái tiến trình/container đo được với các mối quan hệ được cấu hình. `OmnitronProject.getTopology` sử dụng cùng định nghĩa ứng dụng, bộ phân giải hạ tầng, thứ tự ưu tiên biến môi trường và tham chiếu vault của stack như trình dựng khởi chạy. Công cụ chẩn đoán chỉ đọc sử dụng siêu dữ liệu bootstrap đã thu thập và các tệp cấu hình; nó không bao giờ import mã bootstrap của ứng dụng hay biên dịch mã nguồn ứng dụng. Siêu dữ liệu được bảo toàn qua các lần chuyển giao backend. Khi không có khai báo đã thu thập nào khả dụng, các phụ thuộc tệp/môi trường vẫn được hiển thị và mức độ bao phủ được đánh dấu là chưa đầy đủ. Nó trích xuất cơ sở dữ liệu, Redis, S3 và các điểm cuối dịch vụ đã khai báo cùng với `dependsOn`. Không cần cấu hình đồ thị riêng. Các dịch vụ dùng chung nhận liên kết từ từng bên tiêu thụ; các điểm cuối bên ngoài là các nút riêng biệt với trạng thái **configured / unknown** cho đến khi có bằng chứng runtime độc lập. Một điểm cuối loopback cục bộ có thể khớp với một container dùng chung ở dự án khác trên cùng daemon khi dịch vụ và cổng công bố của nó xác định duy nhất một bên cung cấp. Các địa chỉ loopback từ xa vẫn nằm trên nút vật lý của chúng; các trường hợp khớp mơ hồ vẫn giữ là điểm cuối được cấu hình. Chế độ xem hệ thống giới hạn các cảnh báo bao phủ riêng theo ứng dụng cho các ứng dụng mà nó hiển thị, trong khi chế độ xem dự án giữ nguyên phạm vi bao phủ stack của dự án đó.

Chọn một nút và mở **Connections** để kiểm tra các bên cung cấp, bên tiêu thụ và các khóa cấu hình thiết lập từng mối quan hệ. Mũi tên trỏ từ bên tiêu thụ đến bên cung cấp; các liên kết sở hữu ghi **Provisioned for**. Các liên kết phụ thuộc nét đứt mô tả cấu hình, không phải lưu lượng đo được. Thông tin người dùng (userinfo), đường dẫn URL, tham số truy vấn, mã băm (hash) và thông tin xác thực không bao giờ đi vào phản hồi topology này. Định nghĩa bị thiếu hoặc hỗ trợ backend không khả dụng sẽ tạo ra thông báo dữ liệu chưa đầy đủ thay vì một đồ thị trống trông như đã hoàn chỉnh.

Không gian làm việc hệ thống kết hợp các ứng dụng và container của daemon này với các quan sát stack từ xa trên nhiều dự án; không gian làm việc dự án thu hẹp danh mục tài nguyên đó. Đây không phải là theo dõi gói tin (packet trace): các kết nối tùy ý chỉ được tạo bên trong mã ứng dụng không được suy luận, và cấu hình hiện tại có thể khác với một tiến trình chưa được khởi động lại. Một container màu xanh lá xác nhận trạng thái sức khỏe do chính nó báo cáo, không xác nhận kết nối của mọi bên tiêu thụ tới nó.

CLI trả về cùng bằng chứng đó:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Các làn bên tiêu thụ/bên cung cấp chừa khoảng trống cho liên kết và tự xếp lại thành một cột trên màn hình hẹp. Việc chọn một nút sẽ làm nổi bật các kết nối của nút đó; bảng kiểm tra cũng cung cấp biểu diễn dạng văn bản. Mặt phẳng điều khiển (control plane) chỉ xuất hiện một lần dưới dạng không gian làm việc hệ thống, không phải dưới dạng một dự án ứng dụng trống. Danh tính gói (package identity) phân biệt nó với một ứng dụng người dùng tình cờ được đặt tên là `omnitron`.

## Ngăn xếp công nghệ {#tech-stack}

| Lớp | Lựa chọn |
| ----- | ------ |
| Framework | React 19 |
| Công cụ build | Vite 8 với `@vitejs/plugin-react-swc` |
| Định tuyến | `react-router-dom` 7 |
| Thành phần UI | `@mui/material` (Emotion), cùng một số thành phần chọn lọc từ `@omnitron-dev/prism` |
| RPC client | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) qua HTTP + WebSocket |
| Biểu đồ | `Chart` / `useChart` của Prism (ApexCharts tải lười) |
| Đồ thị | `@xyflow/react` (topology, đồ thị phụ thuộc) |
| Trạng thái | Các store `zustand` trong `src/stores/` |
| Tách mã (Code splitting) | `React.lazy()` theo từng trang; xterm tải cùng SSH; các thành phần Prism dùng đường dẫn con tường minh |

## Bố cục hệ thống tệp {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — tài nguyên tĩnh được đóng gói nguyên trạng
- `src/`
  - `main.tsx` — điểm khởi chạy
  - `app.tsx` — gốc <App/>
  - `routes/` — định nghĩa router
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — các phần Console tải lười
  - `components/` — các khối xây dựng UI dùng chung
  - `hooks/` — các React hook tùy chỉnh
  - `netron/` — Netron client và các binding dịch vụ daemon có kiểu
  - `auth/` — phiên làm việc, quyền hiệu lực và quyền truy cập trang
  - `stores/` — các store trạng thái zustand
  - `assets/` — biểu tượng
  - `utils/`
  - `stubs/` — các stub fs/path cho những module tích hợp sẵn của Node mà Prism kéo vào
:::

## Sơ đồ điều hướng {#route-map}

Thanh bên và bảng lệnh sử dụng cùng một hệ thống đích đến, phân quyền và năm nhóm
tác vụ (**Không gian làm việc**, **Phân phối**, **Khả năng quan sát**, **Hạ tầng**
và **Quản trị**). Thanh tiêu đề cung cấp nút kích hoạt **Lệnh** (`Ctrl/Cmd+K`) và
menu **Tài khoản** hiển thị tên người dùng và vai trò của bạn, các tùy chọn giao
diện rõ ràng (**Sáng**, **Tối**, **Theo giao diện hệ thống**), **Phím tắt** và
**Đăng xuất**. Daemon sẽ kiểm tra từng lượt đọc hoặc hành động khi Console gọi
tới. Sau khi đăng nhập, bạn có thể mở tài nguyên theo không gian làm việc và tên
công khai của nó. Các địa chỉ không hợp lệ hoặc không có quyền truy cập sẽ hiển
thị thông báo không khả dụng kèm liên kết trực tiếp tới trang đích đầu tiên có
thể truy cập mà không chạy lại các truy vấn bị từ chối; các dấu trang đã lưu sẽ
xác thực quyền và các stack hiện có trước khi điều hướng.

| Phạm vi | Các mục | URL ví dụ |
| --- | --- | --- |
| Hệ thống | Dự án, Nút, Sao lưu, Không gian làm việc SSH, Tệp, Trace, Cảnh báo, Quyền truy cập, Nhật ký kiểm tra, Hệ thống và Cài đặt | `/projects`, `/nodes`, `/backups`, `/audit` |
| Dự án | Ứng dụng và Các stack | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Cả hai | Tổng quan, Agent Studio, Bản phát hành, Triển khai, Pipeline, Nhật ký, Chỉ số, Cấu trúc liên kết, Container và Trình tạo bảng điều khiển | `/` và `/projects/reports`, `/metrics` và `/projects/reports/metrics?stack=dev` |

Một ứng dụng thuộc dự án cục bộ sẽ mở trong mục **Ứng dụng** của dự án đó. Một
bản triển khai từ xa sẽ mở stack báo cáo nó. Một tiến trình độc lập thuộc về bộ
điều khiển và có thể được kiểm tra từ trang **Tổng quan** hệ thống. Quyền kiểm tra
tiến trình của một tài khoản và quyền khởi động hoặc dừng tiến trình đó được kiểm
tra tách biệt nhau.

## Chi tiết từng trang {#page-by-page}

### Tổng quan {#dashboard}

Chọn một dự án và một stack để xem các ứng dụng của nó, bao gồm cả những ứng
dụng được quan sát trên nút từ xa. Trong không gian làm việc hệ thống, danh mục
tài nguyên bao gồm các tiến trình của daemon này. Phần tóm tắt đếm số ứng dụng
đang trực tuyến và số stack đang chạy, đồng thời tính tổng CPU và bộ nhớ thường
trú (resident memory) được báo cáo cho lựa chọn hiện tại.

Hãy đọc cột **Tiến trình** và **Tình trạng** cùng nhau. Một ứng dụng có thể đang
trực tuyến trong khi đầu dò kiểm tra tình trạng của nó đang lỗi. **Chưa rõ tình
trạng** có nghĩa là bộ điều khiển chưa có dữ liệu quan sát. Các ứng dụng gặp lỗi
đã xác nhận và suy giảm hiệu năng sẽ hiển thị trước tiên. Sử dụng trường tìm kiếm
ứng dụng (**Lọc ứng dụng**, phím Escape xóa nội dung nhưng vẫn giữ tiêu điểm) cùng
với **Cần chú ý** để thu hẹp bảng. Các ứng dụng đã dừng sẽ ẩn các giá trị giữ
chỗ bằng 0 của CPU, bộ nhớ, thời gian hoạt động và số lần khởi động lại; **Phân
bổ tài nguyên** chỉ tính các ứng dụng đang trực tuyến. Nếu URL chọn một stack
không còn tồn tại trong dự án, trang Tổng quan sẽ hiển thị cảnh báo kèm nút
**Xem tất cả stack**. **Chỉ số** cũng được liên kết trực tiếp từ không gian làm
việc hệ thống. Với quyền truy cập phù hợp, tên cục bộ sẽ mở ứng dụng đó và tên
từ xa sẽ mở stack đã báo cáo nó.

Mở rộng **Phân bổ tài nguyên** để so sánh sáu mức sử dụng CPU hoặc bộ nhớ lớn
nhất trong lựa chọn hiện tại. Từ Console 0.4.13, tiêu đề và biểu tượng mũi tên
dùng chung một nút bật/tắt. Người dùng bàn phím có thể di chuyển tiêu điểm vào đó
bằng phím Tab và bật/tắt bằng phím Enter hoặc Space. Thang đo sẽ tự điều chỉnh
theo giá trị lớn nhất. CPU có thể vượt quá 100% khi nhiều nhân cùng hoạt động.
Khi làm mới thất bại, giao diện sẽ chỉ rõ nguồn lỗi và giữ lại các số liệu gần
nhất có sẵn. Trước khi lần đọc danh mục đầu tiên thành công, Console sẽ hiển thị
lỗi và cung cấp nút **Thử lại**. Quá trình thăm dò định kỳ sẽ tạm dừng khi tab bị
ẩn.

### Danh sách & chi tiết ứng dụng {#apps-list--detail}

Mở mục **Ứng dụng** trong một dự án. Mỗi hàng xác định một bản triển khai cùng
với stack, trạng thái tiến trình, tình trạng quan sát được, số thực thể, PID,
thời gian hoạt động, CPU và bộ nhớ của nó. Bạn có thể tìm kiếm theo tên ứng dụng
hoặc tên stack, hoặc lọc theo trạng thái tiến trình. Xóa các bộ lọc đó sẽ khôi
phục toàn bộ danh mục trong stack đã chọn.

Đối với một ứng dụng cục bộ, tab **Tổng quan** hiển thị các số đo tiến trình, các
nhóm tiến trình được khai báo và các kiểm tra tình trạng. Tab **Nhật ký** hiển
thị các bản ghi nhật ký và bộ lọc mức độ, mở trực tiếp cho runtime đã chọn và giữ
nguyên các bộ lọc danh sách trước đó khi bạn quay lại. Tab **Chỉ số** sẽ tải
lịch sử của ứng dụng khi được mở. Người vận hành có quyền tương ứng có thể khởi
động một ứng dụng đã dừng, khởi động lại hoặc dừng một ứng dụng đang chạy, hoặc
làm mới các quan sát. Mỗi hàng xác thực định danh ứng dụng đầy đủ của nó và giữ
một khóa đồng bộ đang xử lý theo từng định danh để các lần nhấp liên tiếp vào cùng
một tiến trình không tạo ra lệnh trùng lặp trong khi các hàng khác vẫn phản hồi
bình thường; mọi lỗi đều được giới hạn phạm vi trong dự án, stack và định danh đó.
Nếu một lệnh hết thời gian chờ hoặc mất xác nhận RPC, Console sẽ khuyên bạn kiểm
tra tiến trình trước khi thử lại và làm mới danh mục thay vì khẳng định chắc chắn
là thất bại. Các thao tác vòng đời từ xa thuộc về stack đích.

### Các stack {#stacks}

**Các stack** hiển thị các thẻ cho phạm vi hiện tại, bao gồm trạng thái runtime,
số ứng dụng đang trực tuyến so với số ứng dụng được cấu hình và số lượng nút.

Mở một stack để kiểm tra runtime của nó. Phần tóm tắt hiển thị mức độ sẵn sàng,
độ phủ (bao gồm `X/Y nodes observed` khi danh mục ứng dụng chỉ thu thập được một
phần), tình trạng sao chép (gắn cờ `Check replication on N node(s)` khi một nút
báo cáo mức độ nghiêm trọng hoặc lỗi gần nhất ngay cả khi hàng đợi hiện tại vẫn
ổn) và bất kỳ lỗi quan sát hoặc vấn đề bảo toàn nào (`Not ready`). Tab
**Runtime** liệt kê cả ứng dụng và hạ tầng cùng nút bật/tắt **Chi tiết tiến
trình** giúp thu gọn các cột PID, thời gian hoạt động và thực thể đơn lẻ cho đến
khi có yêu cầu hiển thị. Tab **Bản phát hành & lịch sử** tải bằng chứng khởi chạy
và kết quả đã ghi nhận theo kiểu trì hoãn khi được mở và chỉ thăm dò trạng thái
bản phát hành khi tab đang hoạt động. Tab **Cấu hình** hiển thị khai báo và chính
sách hạ tầng. Đối với người vận hành có quyền thay đổi, tab này có tên là **Cấu
hình & hành động**. Các thao tác khởi động, triển khai và dừng đều đi qua các quy
trình rà soát và cấp quyền thông thường.

Một stack có lệnh dừng đã ký được xác nhận sẽ cung cấp tùy chọn **Tiếp tục các
ứng dụng đã cài đặt** cho người vận hành. Trang chi tiết hiển thị biên nhận của
từng đích, các ứng dụng đã xác nhận và lý do lỗi. Sau khi khôi phục một phần hoặc
gặp biên nhận cũ, nút **Rà soát lệnh dừng mới…** sẽ mở danh mục để thực hiện một
đợt rà soát mới. Xem [Tiếp tục các ứng dụng đã cài đặt](./projects.md#resume-installed-applications).

**Chẩn đoán**, trên thẻ stack hoặc trang chi tiết của stack, sẽ mở một báo cáo
mức độ sẵn sàng theo yêu cầu. Tính năng này tách biệt với Khởi động: nó không bao
giờ cấp phát dịch vụ, khởi chạy ứng dụng, thực thi lệnh kiểm tra tình trạng
container hay áp dụng migration. Chỉ báo tiến trình xuất hiện ngay lập tức; kết
quả đi kèm thời điểm quan sát, từng lý do cụ thể và các hành động tiếp theo. **Cần
chú ý** ẩn đi các mục kiểm tra đã xác minh. Nếu làm mới thất bại, báo cáo trước
đó sẽ được giữ lại và đánh dấu là dữ liệu cũ.

Báo cáo phân biệt rõ **Đã xác minh**, **Thay đổi dự kiến**, **Bị chặn** và **Chưa
được xác minh**. Một container PostgreSQL chưa tồn tại có thể được xem là tạo mới
dự kiến; một tên thuộc quyền sở hữu của stack khác hoặc một cổng đang bị chiếm
dụng là yếu tố gây chặn. Các image còn thiếu cần phải được kéo về; các named
volume còn thiếu sẽ khởi tạo ở trạng thái trống. Các bind mount bị thiếu sẽ chặn
quá trình khởi động thay vì bị coi là thư mục cấu hình trống có thể sử dụng được.

Chẩn đoán chỉ đọc sử dụng các khai báo khởi tạo (bootstrap) đã lưu và cấu hình
ứng dụng tĩnh hiện tại. Các khai báo bị thiếu hoặc đã thay đổi sẽ giữ trạng thái
chưa được xác minh. Quản trị viên có thể dùng **Làm mới khai báo…** để nhập rõ
ràng mã dự án đáng tin cậy trong các tiến trình cô lập, sau đó chạy lại chẩn
đoán. Đây là một quyền độc lập với quyền xem báo cáo.

Phiên bản triển khai đầu tiên kiểm tra các điều kiện tiên quyết của Docker cục bộ.
Đối với các stack từ xa, nó xác thực cấu hình và vị trí đặt nhưng giữ nguyên
trạng thái chưa xác minh đối với các điều kiện tiên quyết trên máy chủ đích; công
cụ không bao giờ lấy Docker trên máy trạm này làm bằng chứng cho một nút từ xa.
Hãy dùng công cụ chẩn đoán Nút và `omnitron infra inspect project/stack` để thu
thập bằng chứng bổ sung về RPC và dịch vụ trên máy chủ. Thông tin xác thực cơ sở
dữ liệu, lược đồ, migration và việc ứng dụng khởi động thành công nằm ngoài phạm
vi kiểm tra này.

Tỷ lệ stack và ứng dụng lần lượt mang ý nghĩa là **đang chạy / đã cấu hình** và
**bản triển khai trực tuyến / đã cấu hình**. Một dự án có một stack từ xa đang
chạy và một stack cục bộ đã dừng sẽ hiển thị `1/2 stacks`, và sáu ứng dụng được
khai báo trong cả hai stack sẽ hiển thị `6/12 apps`. Nếu chỉ chọn stack cục bộ
thì kết quả sẽ là `0/1` và `0/6`. Chân trang và bảng điều khiển đọc thông tin
stack và ứng dụng từ cùng một phản hồi danh mục; các phản hồi đến muộn không thể
ghi đè bộ đếm của một không gian làm việc khác. Các quan sát thất bại sẽ giữ
nguyên số đếm kèm dấu hiệu dữ liệu cũ. Menu không gian làm việc hiển thị tổng số
stack đã cấu hình cho các dự án không hoạt động thay vì trình bày trạng thái chưa
quan sát như thể đang hoạt động trực tiếp.

Thẻ bản phát hành của một stack cục bộ gắn nhãn cho lựa chọn bền vững của nó là
**Bản phát hành cho lần khởi động tiếp theo**. Mở **Triển khai bản phát hành…**
để kiểm tra một bản phát hành. **Chuẩn bị bản phát hành** sẽ xác minh các tệp của
bản phát hành trước cửa sổ bảo trì. Nếu các khai báo của ứng viên bị thiếu hoặc
cũ, quản trị viên có thể chọn **Cập nhật khai báo…** cho bản phát hành và stack
đó. Hộp thoại sẽ kiểm tra điều kiện tiếp nhận lại sau khi thu thập xong. **Kiểm
tra stack** sẽ mở đích đến khi các tiến trình hiện tại của nó cần phải dừng lại.
Sau khi xác nhận dừng thành công, **Triển khai** sẽ khởi chạy mã đã chọn. **Dùng
cây làm việc…** xuất hiện trên các stack cục bộ đã dừng cho phép khởi chạy từ mã
nguồn. Tùy chọn này khởi động stack từ thư mục đã đăng ký của nó và thay đổi lựa
chọn cho các lần khởi động lại trong tương lai.

Trong **Rà soát lệnh dừng…**, hãy bật **Giữ hạ tầng** để chỉ dừng các ứng dụng.
Nút xác nhận sẽ đổi thành **Dừng các ứng dụng**, và danh mục sẽ gắn nhãn các tài
nguyên được giữ lại là **Container được giữ lại**. Khi tắt tùy chọn này, **Dừng
stack** sẽ xóa các mục trong danh sách **Container sẽ bị xóa** sau khi ứng dụng
thoát. Việc chuyển đổi chế độ sẽ hủy bỏ lượt rà soát trước đó và lấy một mã băm
(digest) mới; nút xác nhận sẽ bị vô hiệu hóa trong khi lượt rà soát thay thế đang
tải, chưa hoàn tất hoặc không được bộ điều khiển hỗ trợ. Người có quyền xem có thể
kiểm tra cùng danh mục đó nhưng không thể thực thi bất kỳ lệnh dừng nào. Các
container được giữ lại vẫn hiển thị trong phần chẩn đoán runtime ngay cả khi
trạng thái ứng dụng là **Đã dừng**. Không chế độ nào xóa bản phát hành đã chọn, và
cả hai đều vô hiệu hóa việc tự động tiếp tục ứng dụng cho đến khi có lệnh khởi
động tường minh.

ID được chọn là ý định khởi chạy. Tình trạng ứng dụng hiện tại và mọi bằng chứng
phát hành từ phía chủ sở hữu thực thi mô tả trạng thái chạy thực tế. Chỉ riêng bản
ghi truyền tải hoặc ID được chọn không thể chứng minh rằng mọi tiến trình đang
chạy đều đã nạp bản phát hành đó. Xem [Ghim một stack cục bộ](./releases.md#pin-a-local-stack)
để biết ranh giới về CLI và khôi phục dữ liệu.

### Nhật ký {#logs}

Trình xem toàn cục bao gồm cả nhật ký ứng dụng cục bộ và nhật ký được sao chép. Hãy chọn một định danh (handle) ứng dụng chính xác và tùy chọn thêm một node từ xa đã đăng ký. Mặc định vẫn là nhật ký của daemon; chọn **All Apps** sẽ xóa bộ lọc ứng dụng đó.

**Nodes → Diagnostics → Running on this node → Logs** truyền cả ứng dụng lẫn node trong registry vào `/logs?app=…&node=…`. Điều này hoạt động ngay cả với những ứng dụng có dự án production chưa được đăng ký trên máy cục bộ. Cùng phần chẩn đoán đó cũng hiển thị kết luận tình trạng (health verdict) và từng phép kiểm tra riêng lẻ của mỗi ứng dụng, tách biệt với trạng thái tiến trình: một tiến trình đang trực tuyến vẫn có thể có hàng đợi thư không khỏe mạnh.

Phần chẩn đoán báo cáo riêng biệt tầng truyền tải RPC, xác thực, độ mới của heartbeat và thời điểm thử lại, tách khỏi hàng đợi tồn đọng sao chép (replication backlog) và các xác nhận (acknowledgements). Lỗi đọc vẫn giữ nguyên nguyên nhân thay vì hiển thị như một hàng đợi trống hoặc một node chưa được kiểm tra. Các lần sửa chữa lịch sử hiển thị riêng số lượng đã xác minh/đã khôi phục; nhật ký đối soát không thể đọc được vẫn giữ ở mức cảnh báo. Cách diễn giải tương tự cũng có sẵn qua `omnitron node check <id>`; xem [chẩn đoán vận hành](./diagnostics.md#rpc-connection-and-replication).

Phần chẩn đoán tách biệt kênh sao chép khỏi bộ chuyển tiếp dữ liệu đo từ xa (telemetry relay) tùy chọn. Mọi node đã cập nhật đều cung cấp thông tin quan sát về relay của nó: controller có thể báo cáo bộ tổng hợp cơ sở dữ liệu cục bộ; worker báo cáo rõ ràng là **not applicable** và trỏ tới cơ chế sao chép bền vững. Một endpoint bị thiếu trên backend cũ hơn vẫn giữ trạng thái **unavailable**, tương tự với các lỗi xác thực và kết nối. CLI và Console diễn giải cùng một giao ước (contract); việc thiếu dữ liệu không bao giờ bị suy diễn thành chỉ số khỏe mạnh hoặc không mất mát.

Chế độ trực tiếp (Live) thăm dò `OmnitronLogs.streamLogs`; các khoảng thời gian và trang cũ hơn sử dụng `queryLogs`. Cả hai đều áp dụng cùng các bộ lọc node, ứng dụng, mức độ (level) và nhãn (label). Phân trang lịch sử cố định cả hai cận `from` và `to` và đọc lại dòng ranh giới trên mỗi trang; nếu lịch sử thay đổi bên dưới con trỏ, Console sẽ nhắc bạn làm mới thay vì bỏ qua hoặc lặp lại mục nhập. Thao tác xóa bộ lọc vẫn giữ lại các tham số URL của dự án và stack đang chọn. Ô tìm kiếm ứng dụng, node và thông điệp vẫn hiển thị. **Filters** mở rộng phần nhãn, mức độ, khoảng thời gian và lệnh CLI có thể sao chép; bộ đếm của nó hiển thị số nhóm bộ lọc nâng cao đang hoạt động ngay cả khi đang thu gọn. Việc thu gọn bảng này không đặt lại truy vấn. Thông điệp nằm trên một dòng riêng trên màn hình hẹp và có thể mở rộng bằng Enter, Space hoặc con trỏ, bao gồm cả các mục không có siêu dữ liệu có cấu trúc. Màu sắc chữ và mức độ nghiêm trọng tuân theo giao diện sáng hoặc tối đang kích hoạt.
Tìm kiếm khớp chính xác chuỗi văn bản thông điệp trong các bản ghi đã lưu. Bộ lọc mức độ khớp chính xác từng mức đã chọn trong cả chế độ xem trực tiếp và lịch sử. Chọn `unknown` để tìm các thông điệp có nguồn không cung cấp mức độ nghiêm trọng nhận dạng được. Để chọn tương tự trên một node từ xa, hãy dùng `omnitron logs <app> --node <node> --level unknown`. Bộ lọc CLI theo thứ bậc như `--level warn` cũng bao gồm các mức độ nghiêm trọng cao hơn. Mở rộng một dòng để kiểm tra node nguồn, siêu dữ liệu có cấu trúc và—khi có `traceId`—nhảy thẳng tới vết phân tán (distributed trace) đó trong **Traces** mà không làm mất các bộ lọc nhật ký của bạn.

Nút sao chép cung cấp lệnh `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` cho phạm vi ứng dụng/node đang chọn. Các bộ lọc tìm kiếm, mức độ và thời gian không được đưa vào lệnh cơ sở đó; tùy chọn `--grep` của CLI là một biểu thức chính quy (regular expression).

### Chỉ số {#metrics}

**Metrics** sử dụng biểu đồ Prism cho CPU và bộ nhớ thường trú (resident memory), với các khung thời gian 5 phút, 15 phút và 1 giờ. Các nhóm mẫu (bucket) lần lượt là giá trị trung bình trong 10 giây, 30 giây và 1 phút. Nhãn thời gian dùng múi giờ cục bộ của trình duyệt; giá trị byte dùng đơn vị nhị phân (KiB, MiB, GiB). CPU không bị giới hạn trần ở mức 100%.

Trong không gian làm việc hệ thống, các thẻ tóm tắt các tiến trình của controller. Trong một dự án, chúng đếm các ứng dụng thuộc các stack đã chọn, sử dụng cùng danh mục kiểm kê như **Applications**. Dữ liệu lịch sử bảo toàn danh tính của chỉ số, ứng dụng và node báo cáo. Bí danh stack từ xa được phân giải từ các bản triển khai stack và node registry; một ứng dụng trùng tên trên máy khác sẽ không được gộp vào. Tổng theo ứng dụng là mặc định; các đường biểu diễn tiến trình con là tùy chọn bật thêm và không được cộng vào tổng của tiến trình cha.

- Chọn một thẻ chuỗi dữ liệu (series chip) bằng con trỏ hoặc bàn phím để ẩn/hiện nó, và so sánh trực tiếp các nguồn CPU và bộ nhớ được gắn nhãn (bao gồm cả số liệu thu gọn dễ tiếp cận trên màn hình di động).
- **Data** mở một bảng có thể cuộn bằng bàn phím hiển thị giá trị mới nhất, trung bình, đỉnh, số lượng mẫu và thời điểm mẫu cuối cùng. Giá trị trung bình và đỉnh mô tả các bucket trả về, không phải cực trị ở mức sự kiện thô.
- Các bucket bị thiếu sẽ làm đứt đoạn đường biểu đồ. Một khung thời gian trống và một truy vấn thất bại có trạng thái khác nhau; các lần làm mới thất bại sẽ giữ lại biểu đồ trước đó kèm theo cảnh báo hiển thị rõ ràng.
- **Live** điều khiển chu kỳ thăm dò 10 giây. Thao tác làm mới thủ công vẫn khả dụng. Thay đổi phạm vi hoặc khung thời gian sẽ tải lựa chọn đó một lần ngay cả khi Live đang tạm dừng.
- Việc thu thập nhật ký áp dụng rõ ràng trên toàn daemon. Bảng **Log store** tùy chọn hiển thị số lượng tích lũy cho tất cả các dự án, độc lập với khung thời gian đang chọn. Quá trình quét kho lưu trữ của nó chỉ chạy khi đang mở rộng, tự động tối đa mỗi phút một lần.

Sử dụng [Trình tạo bảng điều khiển](#dashboard-builder) trong cả hai không gian làm việc để thiết kế các bảng biểu. Các biểu đồ CPU và bộ nhớ của nó sử dụng cùng dữ liệu quan sát được lưu giữ như trang **Metrics** của dự án.

### Cấu trúc liên kết {#topology}

Hành động **Workspace** mở [trình chỉnh sửa đích triển khai](./topology.md): bản nháp theo phiên bản, kiểm tra hợp lệ vị trí đặt, bằng chứng kết nối và phê duyệt sau rà soát. Các đích đã phê duyệt tách biệt với cấu hình triển khai và khởi động lại; trình chỉnh sửa không thực thi các quá trình di chuyển (migration) trong runtime.

`/topology` là sơ đồ triển khai được xây dựng từ `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` và `OmnitronInfra.listContainers`. Nó hiển thị các máy, ứng dụng, dịch vụ đã cấp phát và gateway của stack đang chọn. Các cạnh biểu diễn quyền sở hữu/phụ thuộc dịch vụ đã khai báo, không phải lưu lượng mạng quan sát được. Dữ liệu đọc chưa đầy đủ sẽ được gắn nhãn rõ ràng.

Đồ thị mở ở tỷ lệ dễ đọc (100% khi vừa một thẻ), thay vì thu nhỏ mọi bản triển khai vào trong cửa sổ. Các thẻ Prism thu gọn hiển thị tên, trạng thái và các chỉ số chính; danh sách tiến trình, mã định danh image và cấu hình đầy đủ nằm trong khung kiểm tra (inspector). Đồ thị phụ thuộc sử dụng các làn consumer/provider với rãnh định tuyến rõ ràng; trên màn hình hẹp chúng chuyển thành một cột. Các đồ thị không có bằng chứng phụ thuộc sử dụng lưới thu gọn. Khung kiểm tra Connections giải thích bằng chứng cho từng liên kết.

Thanh công cụ cung cấp tìm kiếm node, chế độ xem đồ thị và danh sách, thu phóng, khóa vị trí, toàn màn hình và làm mới. **Fit graph** hiển thị mọi node. Nhấp vào tỷ lệ phần trăm để quay lại tỷ lệ dễ đọc. Kéo vùng vẽ (canvas) để di chuyển, chụm tay để thu phóng, hoặc giữ Ctrl/Command trong khi cuộn để thu phóng. Khi vùng vẽ đang được chọn (focus), các phím mũi tên dùng để di chuyển, `+` và `-` để thu phóng, `0` để vừa khít đồ thị và `1` để khôi phục chế độ xem dễ đọc. Bản đồ thu nhỏ (minimap) có viền lùi vào quanh khung nhìn của nó và xuất hiện khi vùng vẽ có đủ không gian, kể cả khi khung kiểm tra đang mở.

Kéo một thẻ để đổi vị trí của nó. Thẻ đang được chọn di chuyển bằng các phím mũi tên. Giữ Shift để di chuyển xa hơn. **Lock node positions** ngăn ngừa việc di chuyển ngoài ý muốn. Vị trí sắp đặt được lưu bền vững qua các lần thăm dò và tải lại trang trên trình duyệt này cho dự án và stack đang chọn. **Arrange nodes** xóa các vị trí đó và khôi phục bố cục thích ứng (responsive). Tìm kiếm hoặc chọn một node sẽ đưa nó vào tầm nhìn ở tỷ lệ dễ đọc. Di chuyển một thẻ chỉ thay đổi vị trí của nó trên bản đồ.

Các liên kết đã khai báo sử dụng các cổng riêng biệt và uốn vòng quanh các thẻ nằm chắn giữa. Các phụ thuộc dùng chung sử dụng các đường dẫn tách biệt. Kết nối giữa các thẻ trong cùng một cột sử dụng khoảng trống bên cạnh chúng. Vùng vẽ rộng đặt các nhóm triển khai cạnh nhau. Màn hình hẹp hiển thị một cột. Chọn một node để làm nổi bật các liên kết trực tiếp của nó hoặc chọn **Focus links** để cô lập chúng. Mở **Connections** để xem bằng chứng đã ghi nhận. Nếu một thẻ che khuất tuyến đường, mối quan hệ của nó vẫn khả dụng trong danh sách này.

Chọn một node sẽ mở khung kiểm tra bên cạnh đồ thị trên cửa sổ rộng và dạng modal sheet trên cửa sổ hẹp. Các tab Prism cung cấp phần tổng quan, kết nối, cấu hình, chỉ số và nhật ký hiện có. Lịch sử CPU/bộ nhớ cho ứng dụng cục bộ lấy từ dịch vụ chỉ số (metrics service), không phải từ các mẫu tự tạo khi ngăn kéo mở ra. Các số liệu cập nhật theo chu kỳ thăm dò; thay đổi phạm vi sẽ xóa lựa chọn cũ. Dung lượng host chưa xác định không được hiển thị dưới dạng đồng hồ đo (gauge). Các điều khiển vòng đời cục bộ tuân theo quyền hạn trên Console; ứng dụng từ xa vẫn được quản lý thông qua stack sở hữu chúng.

### Container {#containers}

`/containers` trong không gian làm việc Omnitron hiển thị danh mục kiểm kê Docker của controller này, bao gồm cả các container thuộc control-plane và các container chưa được gán. Trong một dự án, **All stacks** hiển thị các container cục bộ thuộc sở hữu của dự án đó và liên kết tới các stack từ xa của nó. Lựa chọn một stack cục bộ sẽ thu hẹp bảng theo các nhãn sở hữu đã đăng ký của stack đó. **Local total** đếm số hàng trong phạm vi đó.

Chọn một stack từ xa hoặc stack cụm (cluster) sẽ hiển thị hạ tầng ở chế độ chỉ đọc được nhóm theo node, với cùng dữ liệu quan sát như trang chi tiết stack. Mỗi hàng khả dụng hiển thị dịch vụ và container, cùng với các cổng, vòng đời, tình trạng (health) và thiết lập được báo cáo. Một node có thể báo cáo danh mục kiểm kê trống. Danh mục kiểm kê không khả dụng sẽ hiển thị phạm vi bao phủ và mọi lý do được báo cáo. Mở rộng **Configured services** để kiểm tra các khai báo có trạng thái runtime chưa được quan sát thấy.

Việc truy cập trực tiếp sẽ tải các vị trí stack còn thiếu thông qua kho dự án dùng chung. Các vị trí chưa biết hiển thị trạng thái đang tải; các lần đọc thất bại giải thích lỗi và cung cấp nút Retry. Trang này không bao giờ coi siêu dữ liệu stack không khả dụng là bằng chứng cho thấy không có stack từ xa nào tồn tại. Thanh trạng thái phụ trách việc làm mới liên tục, và các trình đọc đồng thời dùng chung một yêu cầu.

Danh mục kiểm kê hiển thị trạng thái quan sát được, image, tình trạng, các cổng đã công bố (published ports) và phạm vi. **Not reported** không khẳng định tình trạng khỏe mạnh. Bạn có thể kiểm tra nhật ký từ từng hàng. Các thao tác khởi động, dừng, xóa và tải nhật ký gắn từng thay đổi vào đúng Docker ID của container đã xem xét (`expectedContainerId`), hiển thị tiến trình trên container bị ảnh hưởng và ngăn chặn các hành động trùng lặp đồng thời để một cú nhấp cũ không thể tác động lên container đã được tạo lại. Sau một yêu cầu vòng đời, Console làm mới danh mục kiểm kê quan sát được trước khi cho phép hành động tiếp theo. Lỗi quá thời gian hoặc mất kết nối RPC đồng nghĩa với việc không có xác nhận: thao tác có thể đã hoàn tất trước đó. Console hiển thị sự không chắc chắn đó và không bao giờ tự động chạy lại thay đổi. Nếu lần làm mới cũng thất bại, bảng sẽ giữ lại danh mục kiểm kê gần nhất kèm một lỗi đọc riêng biệt; hãy kiểm tra trạng thái hiện tại trước khi thử lại. Các lỗi khác giữ nguyên lý do được báo cáo. Các hành động vòng đời vẫn tuân theo vai trò và quyền sở hữu. Chỉ báo **Read only** giải thích các giới hạn của cụm hoặc nền tảng; hãy trỏ hoặc focus vào nó để kiểm tra lý do.

### Triển khai {#deployments}

Mở **Deployments** trong không gian làm việc hệ thống để xem các lượt truyền tải (transfer) và các lần khởi chạy đã ghi nhận trên các dự án. Chọn một dự án hoặc stack để thu hẹp bảng. Một stack đã ghi nhận có chủ sở hữu xác định sẽ liên kết tới stack của dự án đó. Mở **Stacks** để kiểm tra trạng thái hiện tại của nó, **Releases** để chọn một bản build, hoặc **Audit** để xem toàn bộ lịch sử sự kiện.

Bảng mặc định hiển thị lần khởi chạy gần nhất được ghi nhận cho mỗi stack, bao gồm nguồn, tác nhân thực hiện và bản phát hành (release) nếu có ghi nhận. Nó không chứng minh những gì đang chạy ở thời điểm hiện tại. Bảng ứng dụng cũ riêng biệt lưu giữ các bản ghi cũ hơn, nơi các nhãn phiên bản được yêu cầu và trạng thái thành công không xác lập một bản triển khai artifact. Đường dẫn thay đổi cũ của nó đã bị vô hiệu hóa ở cả RPC lẫn Console; hãy sử dụng quy trình release/stack để triển khai hoặc quay lại bản phát hành trước đó.

Các quan sát truyền tải bám theo dự án và stack đang chọn, bao gồm cả các cấu hình đã nhập (imported). Mỗi hàng hiển thị node, ứng dụng, pha cuối cùng và thông điệp chẩn đoán. **Transfer details** hiển thị ID thao tác, thời gian quan sát và ID bản phát hành nếu có. Một quan sát cũ hoặc bị gián đoạn sẽ hiển thị rằng trạng thái hoàn tất là chưa rõ. Các controller phiên bản cũ hơn có thể trả về các quan sát chưa gán thuộc tính (unattributed), vốn có một danh sách mở rộng riêng. Trang chỉ yêu cầu các chế độ xem được cấp phép cho người dùng hiện tại. CLI cung cấp cùng các quan sát đó thông qua `omnitron stack progress`.

### Cảnh báo {#alerts}

Mở **Alerts** trong thanh điều hướng toàn cục để xem cảnh báo trên tất cả workspace.
Khi thanh trạng thái hiển thị số lượng cảnh báo đang kích hoạt, hãy chọn vào đó
để đi thẳng tới **Active Alerts** tại `/alerts#firing`. Cách này cũng hoạt động
từ một project workspace. Liên kết trên thanh trạng thái yêu cầu quyền đọc tóm
tắt cảnh báo, các cảnh báo đang hoạt động và các quy tắc.

Thông báo trên desktop và thông báo âm thanh sử dụng quyền đọc cảnh báo đang hoạt
động. Lần đọc thành công đầu tiên sẽ ghi nhận những cảnh báo đang kích hoạt sẵn.
Các cảnh báo tiếp theo ở mức độ nghiêm trọng đã chọn trong **Settings** trở lên
có thể gửi thông báo cho bạn từ bất kỳ trang nào, bao gồm cả tab chạy nền. Việc
thu hồi quyền truy cập hoặc đăng xuất sẽ hủy bỏ các lần đọc đang chờ xử lý. Một
phiên được cấp quyền mới sẽ bắt đầu với danh sách cảnh báo đang hoạt động riêng
của nó.

Danh sách đang hoạt động hiển thị tối đa 100 cảnh báo đang kích hoạt gần nhất cùng
với mức độ nghiêm trọng, thông điệp và thời điểm kích hoạt. Cảnh báo đã được xác
nhận vẫn giữ nguyên trong danh sách cho đến khi được giải quyết. Nếu các cảnh báo
đã tự giải tỏa trước khi bạn mở liên kết, mục này sẽ hiển thị rằng không có cảnh
báo nào đang hoạt động. Việc xác nhận cảnh báo và chỉnh sửa quy tắc của nó đều
yêu cầu quyền tương ứng; các thao tác cập nhật và xóa quy tắc sẽ truyền
`expectedRevision` lạc quan để các chỉnh sửa đồng thời thất bại một cách rõ ràng
thay vì âm thầm ghi đè lên nhau.

Ngăn kéo **Notifications** hợp nhất (được xây dựng bằng `NotificationCenter`
của Prism) kết hợp thông báo cảnh báo và thông báo flow trong cùng một luồng
tin, đồng thời đồng bộ trạng thái đã đọc riêng theo từng tài khoản giữa các tab
thông qua `OmnitronAlerts.markNotificationsRead`,
`OmnitronFlows.markNotificationsRead` và sự kiện đẩy `daemon.inbox_changed`. Các
hộp thoại rà soát sử dụng `ReviewDialog` của Prism để tiêu đề và các nút xác
nhận luôn hiển thị trong tầm nhìn khi cuộn qua các danh sách kiểm kê dài.

### Pipeline {#pipelines}

Mở **Pipelines** để chỉnh sửa các định nghĩa và **Runs** để kiểm tra các bước của một lượt chạy đã được ghi nhận. Workspace đang chọn sẽ lọc các định nghĩa theo đích hiện tại của chúng và lọc các lượt chạy theo đích đã lưu tại thời điểm tiếp nhận; bạn có thể tìm kiếm trực tiếp các lượt chạy và xem tên tự động hóa gốc của từng lượt chạy cùng với phạm vi đích của nó. Một định nghĩa có đích nằm ở nhiều stack sẽ xuất hiện trong mỗi workspace tương ứng. Biên nhận cũ chỉ có thông tin project sẽ xuất hiện dưới mục **All stacks** của project đó. Từ một lượt chạy bị gián đoạn, hãy dùng **Inspect remote receipts** để kiểm tra đích hoặc **Continue remaining steps** để tiếp tục phần việc đã rà soát.

### Truy vết {#traces}

`/traces` là trình xem truy vết phân tán ở phạm vi hệ thống, được hỗ trợ bởi
`OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` và
`OmnitronTraces.getServiceMap`. Khi điều hướng từ `traceId` của một mục log,
trang sẽ mở và tải trực tiếp các trace tương ứng trong một truy vấn duy nhất mà
vẫn giữ nguyên ngữ cảnh điều hướng. Cả hai RPC lấy danh sách và sơ đồ dịch vụ
đều chạy song song qua `Promise.allSettled` theo chu kỳ thăm dò 15 giây (cùng tùy
chọn làm mới thủ công qua nút trên thanh công cụ hoặc phím `R`), nên nếu một
endpoint gặp lỗi thì hệ thống chỉ hiển thị cảnh báo mà không làm trắng khung
nhìn còn lại.

Lọc danh sách trace gần đây (tối đa 50 trace khớp điều kiện, phân trang qua
`AdminDataTable`) theo **Service**, **Operation** và **Min duration (ms)**, hoặc
đặt lại toàn bộ bộ lọc chỉ với một lần nhấp. Khi mở rộng một dòng trace, hệ
thống hiển thị cấu trúc phân cấp **SpanWaterfall** cho biết dịch vụ, thao tác,
thanh dòng thời gian tương đối, thời lượng và nhãn trạng thái `ok` / `error` của
từng span. Bên cạnh danh sách, **Service Map** tổng hợp thành bảng số lượng cuộc
gọi từ nguồn tới đích, độ trễ trung bình và tỷ lệ phần trăm lỗi (được làm nổi
bật khi tỷ lệ lỗi vượt quá 5%).

### Node {#nodes}

`/nodes` — danh sách kiểm kê các node trong cụm. Thông tin cho từng node:
- Trạng thái, hostname, dấu thời gian nhìn thấy gần nhất.
- Thanh uptime (90 ngày với các phân đoạn xanh lá/vàng/đỏ — được hỗ trợ bởi
  `getUptimeBar`).
- Thời gian kiểm tra sức khỏe được ghi nhận gần nhất sẽ làm mới cùng với trạng thái node, độc lập với quá trình tổng hợp lịch sử vốn chậm hơn. Nếu việc đọc lịch sử không khả dụng, hệ thống giữ lại bằng chứng gần nhất và hiển thị cảnh báo.
- Kiểm tra kết nối SSH.
- Các thao tác trên từng node: rút tải (drain), xóa (remove), chỉnh sửa (edit).
- Việc chỉnh sửa host, cổng SSH, người dùng hoặc phương thức xác thực của node sẽ xóa mọi bản nháp thông tin xác thực SSH đã nhập và chặn nút **Save** cho đến khi bạn chọn rõ ràng một khóa có trong danh sách hoặc mật khẩu cho đích mới; các khóa tự động phát hiện không bao giờ được chọn sẵn. Đổi tên node vẫn giữ nguyên thông tin xác thực đã lưu. Thay thế một khóa đã mã hóa yêu cầu nhập passphrase mới hoặc đánh dấu rõ tùy chọn xóa passphrase đã lưu. Mất quyền truy cập phát hiện khóa chỉ xóa các trường khóa và passphrase.
- **Diagnose** báo cáo việc tham gia cụm, các ứng dụng node không khỏe mạnh (cho hết hạn các kiểm tra mức độ sẵn sàng đã cũ thay vì hiển thị kết quả đạt cũ như hiện tại) và các thao tác đích nhận mà backend đó công bố; bộ lọc node không khỏe mạnh giữ nguyên tiêu điểm khi điều tra chẩn đoán theo phạm vi. Nếu thiếu bằng chứng tham gia cụm từ một daemon cũ hơn, trạng thái sẽ hiển thị là chưa rõ (unknown).

Trong **Nodes → Managed backend updates**, quản trị viên chọn bản dựng và thứ tự
máy chủ. **Stage from controller catalog** phân phối một runtime đã niêm phong
tương ứng tới từng máy chủ. Quá trình chuẩn bị trả về một liên kết ngay lập tức
và hiển thị tiến độ kiểm định. Hãy rà soát ứng viên, chủ sở hữu và mục tiêu khôi
phục (rollback) của từng máy chủ trước khi chọn **Apply reviewed plan**. Người
có quyền xem có thể mở lại biên nhận để xem phần nào đã hoàn tất và quá trình
thực thi đã dừng ở đâu. Xem [bàn giao cụm máy chủ](./backend-handoff.md#upgrade-a-fleet-of-managed-backends)
để biết cách chuẩn bị artifact, các lệnh CLI và quy trình khôi phục.

### Sao lưu {#backups}

Mở **Infrastructure → Backups** (`/backups`, phạm vi hệ thống) để kiểm tra độ
phủ sao lưu, bản ghi lưu trữ và biên nhận thao tác mà không thực hiện thay đổi
dữ liệu. Trang này yêu cầu ít nhất một trong các quyền
`OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` hoặc
`OmnitronBackups.listOperations`. Mỗi tab tự tải độc lập khi mở với nút
**Refresh** thủ công và ẩn các dòng trước đó nếu việc đọc thất bại:

- **Coverage** (`getBackupStatus`): cảnh báo tạm dừng tiếp nhận hoặc thao tác
  chưa được xác nhận, các lịch trình đã cấu hình (lần chạy tiếp theo, kết quả
  lần đạt gần nhất, số lần thất bại, số lượng bị bỏ qua và bị loại trừ), các
  mục loại trừ theo lịch và độ phủ trên từng stack.
- **Archives** (`listBackups`): bảng có thể tìm kiếm theo nguồn gốc, cơ sở dữ
  liệu, bucket hoặc ID bản lưu trữ kèm ngày UTC và dung lượng, ghi chú rõ các
  nguồn gốc cũ chưa được ghi nhận và phạm vi thân đối tượng (object-body).
- **Operations** (`listOperations`): biên nhận sao lưu/khôi phục đang chờ và đã
  rà soát, bao gồm ID thao tác và trạng thái `Reviewed · outcome still unknown`.

Các bản ghi lưu trữ và tên lịch trình được hiển thị lấy từ chỉ mục của
controller; chúng không xác minh khả năng kết nối tới đích lưu trữ hay chứng
minh trạng thái sẵn sàng khôi phục. Hãy dùng
[`omnitron backup`](./cli.md#backups) cho các thao tác thay đổi và khôi phục vận hành.

### Dự án {#projects}

`/projects` là sổ đăng ký dự án ở phạm vi hệ thống, được làm mới mỗi 15 giây
khi tab đang hiển thị và đồng bộ với trình chuyển đổi workspace trên thanh tiêu
đề. Bạn có thể tìm kiếm các dự án đã đăng ký theo tên hoặc đường dẫn; mỗi thẻ
hiển thị tên hiển thị và định danh đăng ký của dự án, số lượng stack đang hoạt
động trên tổng số stack đã đăng ký (tách riêng nguồn cấu hình chính và nguồn
được import), đường dẫn thư mục tuyệt đối, các stack đã bật và thời gian đã
đăng ký; chọn vào thẻ sẽ mở workspace của dự án đó. Các chỉnh sửa đăng ký có cơ
chế bảo vệ chống rà soát lỗi thời khi metadata của dự án thay đổi đồng thời.

Các thao tác khả dụng tuân theo quyền `OmnitronProject`:

- **Create project** (`reviewProjectCreation` và `createProject`) — khởi tạo
  khung một dự án mẫu đã được rà soát.
- **Add existing project** (`addProject`) — đăng ký một thư mục kho mã nguồn
  hiện có chứa cấu hình Omnitron (sau khi xem trước bằng
  `omnitron init --existing --check`).
- **Import stacks** (`importConfiguration`) — gắn các cấu hình stack trong thư
  mục con vào dự án đang chọn.
- **Project settings** (`updateProject`) — cập nhật đường dẫn kho mã nguồn đã
  đăng ký và liệt kê các cấu hình stack đang gắn kèm.
- **Remove project** (`removeProject`) — hủy đăng ký dự án mà không xóa bất kỳ
  tệp nào trên đĩa. Nút xóa sẽ bị vô hiệu hóa bất cứ khi nào
  `runningStacks > 0` cho đến khi tất cả các stack đang chạy trong dự án đó được
  dừng lại.

### Hệ thống {#system}

Mở `/system` để kiểm tra máy chủ đang chạy daemon. **Host** cho phép chọn daemon đang kết nối hoặc một node đã đăng ký trong mạng mesh khi vai trò của bạn cho phép đọc từ xa. Node đang chọn và tab chi tiết được lưu trong URL. Mỗi bản đọc đều xác định rõ máy chủ báo cáo, thời điểm thu thập và thời lượng thu thập. **Live** thăm dò dữ liệu mỗi năm giây khi tab đang hiển thị. Hãy tạm dừng nó để đối chiếu số liệu hoặc dùng **Refresh system snapshot** để lấy một lần quan sát.

Trong Omnitron 0.4.15, **Inspect storage** mở các chỉ số phần cứng khi máy chủ đang chọn báo lỗi. Trên tab **Storage**, trạng thái phần cứng và dung lượng hệ thống tệp vẫn hiển thị độc lập với nhau. Bạn có thể xem có bao nhiêu thành viên mirror đang đồng bộ ngay cả khi hệ thống tệp còn nhiều dung lượng trống. Xem [Chẩn đoán mirror bị suy giảm](diagnostics.md#host-storage-health).

Controller sẽ yêu cầu node đang chọn cung cấp snapshot của chính nó qua mạng mesh đã xác thực. Cả hai đầu đều phải hỗ trợ thao tác đọc này. Nếu một node cũ hơn từ chối thông tin xác thực mesh, trang sẽ nêu rõ tên node và quyền cần kiểm tra. Người dùng có quyền xem có thể chọn một node. Thông tin xác thực của node chỉ có thể trả lời cho chính máy chủ của nó.

Tải CPU, bộ nhớ đã cấp phát (committed memory), điểm gắn kết (mount) đầy nhất và thông lượng mạng dùng chung một phần tóm tắt gọn nhẹ. **Overview** bao gồm thời gian hoạt động của máy chủ và daemon, bộ nhớ tiến trình, bản dựng được báo cáo và tải theo từng lõi có thể mở rộng. **Storage** liệt kê tất cả các điểm gắn kết được báo cáo theo mức độ sử dụng kèm số byte còn trống. **Network** liệt kê các giao diện mạng ngoài được báo cáo với cả hai họ IP và tốc độ liên kết. Trên các peer đã cập nhật, tốc độ sẽ tổng hợp từ các giao diện ngoài đang hoạt động ngay khi có mẫu dữ liệu. Các peer cũ hơn báo cáo theo phạm vi lấy mẫu mạng ban đầu của chúng.

Một snapshot chưa đầy đủ sẽ nêu tên từng bộ thu thập bị thiếu và lý do tương ứng. Một peer không khả dụng vẫn giữ lại quan sát gần nhất của chính nó kèm cảnh báo. Việc chuyển đổi máy chủ sẽ xóa bản đọc trước đó. Snapshot cũ hơn 15 giây được đánh dấu là lỗi thời (stale). Đồng hồ từ xa chạy nhanh hơn quá 15 giây được báo cáo riêng. CLI và các agent có thể lấy cùng snapshot đó bằng lệnh `omnitron --json system --node <id>`.

### Trình tạo bảng điều khiển {#dashboard-builder}

Mở `/dashboard-builder`, chọn một bảng điều khiển, sau đó chọn **Edit layout**. **Add panel** cho phép bạn chọn số lượng ứng dụng và tổng tài nguyên, lịch sử CPU hoặc bộ nhớ được lưu giữ, các lỗi và lần khởi động lại, runtime của controller, hoặc các cảnh báo đang kích hoạt. Thiết lập tiêu đề, chiều rộng và tên ứng dụng chính xác (tùy chọn). Bảng ứng dụng sẽ theo dõi dự án và stack đang chọn. Các bảng controller xác định rõ phạm vi của chúng.

Sử dụng các tùy chọn của một bảng để chỉnh sửa, di chuyển nó lên trước hoặc ra sau (bao gồm cả thao tác di chuyển trực tiếp bằng bàn phím có cơ chế chống xung đột khi chỉnh sửa bố cục đồng thời), hoặc xóa bỏ nó. Các thao tác này đều hoạt động qua bàn phím. Các thẻ tự động sắp xếp lại thành một cột trên màn hình hẹp. Thao tác **Data** của biểu đồ sẽ mở các quan sát chính xác đứng sau biểu đồ đó. Biểu đồ lịch sử sử dụng các mẫu được lưu giữ cùng dấu thời gian gốc của chúng. Các mẫu bị thiếu sẽ để lại khoảng trống. Nguồn không khả dụng hoặc thiếu quyền sẽ hiển thị ngay trên bảng bị ảnh hưởng. Một yêu cầu cảnh báo thất bại không thể biến thành giá trị đếm bằng không.

Khi **Live** đang tạm dừng, việc chọn một nguồn dữ liệu hoặc khung thời gian lịch sử khác sẽ đọc dữ liệu một lần. **Refresh** yêu cầu một quan sát mới.

**Dashboard options → Settings** thay đổi tên, khoảng thời gian làm mới và khung thời gian lịch sử. **New dashboard** tạo một bảng trống mới. **Duplicate** tạo một bố cục độc lập. **Export layout** và **Import layout** chuyển tệp JSON có đánh phiên bản giữa các trình duyệt. Quá trình nhập sẽ xác thực bố cục và tạo một bảng điều khiển riêng biệt. Các chỉnh sửa bố cục được lưu trong trình duyệt này. Nếu bộ nhớ trình duyệt từ chối ghi, hãy xuất bố cục của phiên trước khi đóng. Tài liệu xuất ra chứa các định nghĩa bảng và bộ lọc. Các số liệu đo lường và quyền hạn đến từ Console tiếp nhận.

### Cài đặt {#settings}

`/settings` sử dụng bốn tab Prism cho tài khoản đang đăng nhập và các tùy chọn
cảnh báo cục bộ trên trình duyệt:

- **General** — hiển thị hồ sơ tài khoản hiện tại (tên đăng nhập, tên hiển thị,
  vai trò, ID người dùng) cùng với thẻ **Backend runtime** (`BackendRuntimeCard`).
- **Security** — tự đổi mật khẩu được xác thực phía client bằng
  `consolePasswordError` trước khi gọi `OmnitronAuth.changePassword`.
- **Sessions** — liệt kê các phiên đang hoạt động từ `OmnitronAuth.getActiveSessions`,
  đánh dấu phiên `current`, thu hồi từng phiên không phải hiện tại qua
  `OmnitronAuth.signOut` và cung cấp nút **Revoke All Others** khi có nhiều hơn
  một phiên khác đang hoạt động.
- **Notifications** — các nút bật/tắt cục bộ trên trình duyệt (`localStorage`) cho
  thông báo desktop (yêu cầu quyền `Notification` của trình duyệt khi bật), cảnh báo
  âm thanh và ngưỡng mức độ nghiêm trọng tối thiểu (`ALERT_SEVERITIES`: `info`,
  `warning`, `critical`).

Tùy chọn giao diện (**Light**, **Dark**, **Use system theme**) nằm trong menu
**Account** ở phần đầu trang thay vì một tab Cài đặt riêng.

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
sẽ xóa khóa này và gọi `OmnitronAuth.signOut({ sessionId })`. Các phương thức
`signIn`, `validateToken`, `validateSession`, `refreshSession` và `signOut` khai báo quyền truy cập truyền tải ẩn danh. Session ID vẫn đóng vai trò là thông tin xác thực bearer; thao tác đăng xuất có xác thực sẽ kiểm tra thêm quyền sở hữu.

## RBAC trong giao diện người dùng {#rbac-in-the-ui}

Ứng dụng web sử dụng ba vai trò người dùng của daemon (`viewer`, `operator`, `admin`) thông qua `OmnitronAccess.describe()`. Phản hồi được xây dựng từ các RPC decorator và quy tắc phân quyền đang hoạt động. Không có ma trận vai trò nào được duy trì độc lập trên trình duyệt.

| Bề mặt | Hành vi |
| --- | --- |
| Điều hướng và các trang được bảo vệ | Chỉ hiển thị khi phương thức đọc nền tảng được cấp quyền (`/audit` yêu cầu cả `OmnitronAudit.available` và `OmnitronAudit.list`; `/pipelines` của dự án yêu cầu `OmnitronPipelines.listWorkspace`; `/backups` yêu cầu bất kỳ quyền đọc `OmnitronBackups` nào) |
| Các nút điều khiển thay đổi dữ liệu và hộp thoại | Ẩn đi khi thiếu năng lực RPC tương ứng |
| Access | Hiển thị các quyền phương thức của tài khoản hiện tại; các điều khiển tài khoản quản trị viên yêu cầu quyền riêng |
| Không gian làm việc SSH | Chỉ dành cho quản trị viên, có kiểm tra phiên trực tiếp và quyền sở hữu trên mọi thao tác |
| Settings | Tùy chọn tài khoản/phiên hiện tại và thay đổi mật khẩu |

`useAccess()` và `Can` tiêu thụ các năng lực `service.method` có kiểu dữ liệu rõ ràng; `AccessBoundary` sử dụng điểm vào xác thực chỉ dành cho guard của Prism. Việc xác minh bị thiếu hoặc thất bại sẽ không cấp quyền nào cả. Daemon thực thi kiểm tra độc lập đối với mọi yêu cầu. Xem [Quyền truy cập Console](./access.md) để biết các giới hạn và điểm mở rộng.

## Luồng sự kiện thời gian thực {#real-time-event-flow}

Ứng dụng web sử dụng `OmnitronEvents` để cập nhật trực tiếp:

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

Console sử dụng hai giao thức truyền tải cho một Netron API. Các lời gọi có định kiểu như `OmnitronLogs.queryLogs` và `OmnitronNodes.getKernelRollout` sử dụng giao thức truyền tải HTTP dưới `/netron/`. Các sự kiện đẩy sử dụng giao thức truyền tải WebSocket tại `/ws`. Trình duyệt xác thực peer Netron của mình và đăng ký nhận sự kiện thông qua `OmnitronEvents`.

Ứng dụng web đăng ký thông qua một `DaemonWsClient` duy nhất
(`src/netron/ws-client.ts`) để cấp dữ liệu cho kho lưu trữ thời gian thực dùng chung.
Thanh trạng thái duy trì một đăng ký xuyên suốt Console đã xác thực,
bao gồm cả khi truy cập trực tiếp vào Access, Files hoặc Terminal. Các đăng ký của từng trang dùng chung
một kết nối; việc rời khỏi một trang không làm ngắt kết nối của thanh trạng thái.

**Live** nghĩa là cả quá trình xác thực lẫn đăng ký sự kiện đều đã thành công.
**Polling** nghĩa là cơ chế đẩy không khả dụng và việc thăm dò có giới hạn cung cấp các bản cập nhật.
Khi giải phóng consumer cuối cùng, trạng thái kết nối được đặt lại ngay lập tức; một trang đã
kết nối trước đó không thể để lại chỉ báo Live lỗi thời. Đăng xuất và các phiên bị thu hồi
sẽ đóng các đăng ký của chúng. Các quy tắc này áp dụng cho mọi vai trò được cấp quyền.

## Chế độ build / chạy {#build--run-modes}

### Chế độ phát triển {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

RPC client sử dụng một `baseUrl` tương đối, vì vậy máy chủ phát triển Vite
sẽ proxy đến daemon cho nó (xem `vite.config.ts`): `/netron/*` →
`http://localhost:9801` (HTTP của daemon) và `/ws` → giao thức truyền tải
Netron WebSocket của daemon trên `:9802`. Daemon phải đang chạy
sẵn (`omnitron up`).

Máy chủ phát triển cố tình chạy ở cổng `9810`, nằm ngoài dải `9800`–`9803`.
Trước đây nó từng yêu cầu cổng `9802` — cổng WebSocket của daemon — nên không thể
khởi động khi chính daemon mà nó cần giao tiếp đang chạy,
và proxy `/ws` của nó lại trỏ ngược về chính nó. Hãy đăng nhập bằng cùng tài khoản bạn dùng cho bản build
production — migration `001_initial_schema` khởi tạo sẵn một người dùng
`admin` duy nhất với mật khẩu `admin` ở lần khởi chạy daemon đầu tiên, và
mật khẩu này phải được đổi qua Settings → Security trước khi mở truy cập ra bên ngoài. Quá trình khởi động Console sẽ quay về loopback trong khi tài khoản mặc định này vẫn đang được sử dụng. Một master sẽ từ chối đăng ký TCP/HTTP/WebSocket công khai cho đến khi bước kiểm tra thông tin xác thực xác nhận tài khoản mặc định không còn được chấp nhận; nếu không thể thực hiện kiểm tra thì cũng từ chối công bố.

### Build production {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Gói biên dịch được xuất ra tại `webapp/dist/`. Nó **không** được phục vụ
trực tiếp bởi daemon — `omnitron webapp start` khởi chạy một container
`omnitron-nginx` để gắn kết `dist/`, phục vụ trên cổng
`:9800`, và reverse-proxy `/netron/*` tới trình lắng nghe HTTP của daemon
(`:9801`) cùng `/ws` tới giao thức truyền tải WebSocket của nó (`:9802`).

Một container nginx đang chạy có thể đọc trực tiếp thư mục này. Để kiểm thử
trong khi Console đang phục vụ lưu lượng, hãy sử dụng [bản build cô lập](#publishing-console-updates)
từ thư mục gốc của kho lưu trữ Omni. Thư mục đầu ra phải là thư mục mới.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Kích hoạt đồng thời cả backend và frontend khi một thay đổi có bổ sung các dịch vụ RPC.
`OmnitronAccess` và `OmnitronTerminal` được đăng ký trong quá trình khởi động master;
việc chỉ sao chép tài nguyên trình duyệt không thể kích hoạt chúng. Hãy lên kế hoạch khởi động lại daemon xoay quanh
các workload đang được giám sát, xác minh các dịch vụ mới qua CLI, rồi mới chuyển đổi tài nguyên được phục vụ. Giữ lại frontend trước đó để phục vụ rollback.

Trước khi khởi động lại, hãy ghi lại trạng thái của từng ứng dụng và trạng thái tiến trình con,
không chỉ tổng số lượng đang trực tuyến. Kiểm tra xem các tệp thực thi native vẫn tồn tại,
đồ thị phụ thuộc đã cài đặt phân giải đúng thực thể Titan dự kiến, và
các kiểm tra runtime bất biến đều đạt. Các tiến trình chạy dài vẫn có thể duy trì trạng thái khỏe mạnh
sau khi các phụ thuộc trên đĩa của chúng đã trở nên không tương thích với một lần khởi động mới.

Bảo toàn backend, frontend, cấu hình, bản chụp cơ sở dữ liệu nhất quán,
các tệp lockfile và các artifact phụ thuộc thực tế trước đó. Chỉ riêng mã phiên bản nguồn hoặc
tệp kê khai hàm băm không thể tái tạo lại một runtime liên kết phát triển chưa được lưu trữ.
Không thay thế mã băm toàn vẹn cũ của một thử nghiệm để tiếp nhận các phụ thuộc mới;
hãy đăng ký một nhánh tiếp nối riêng biệt và giữ lại các kết quả trước đó.

Sau khi kích hoạt, hãy xác minh các quyền hiệu lực bằng `omnitron access show`,
so sánh mọi tiến trình đang chạy trước đó với đường cơ sở, và kiểm tra tình trạng sức khỏe
của ứng dụng bên cạnh trạng thái tiến trình. Kiểm thử các giao diện admin, operator và viewer,
thao tác thu hồi phiên và một kết nối SSH được xác minh độc lập. Xác minh rằng
các thay đổi về độ tin cậy và sự kiện vòng đời terminal đều xuất hiện trong Audit. Xóa các tài khoản
kiểm thử tạm thời và đóng các shell kiểm thử sau khi xác minh xong.

### Mở ứng dụng web {#open-the-webapp}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron webapp build` | Biên dịch gói ứng dụng (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Khởi chạy container `omnitron-nginx` phục vụ tệp tĩnh + gateway (`-f`/`--force` tạo lại container) |
| `omnitron webapp stop` | Dừng và xóa container nginx |
| `omnitron webapp status` | Báo cáo xem container console có đang chạy / khỏe mạnh hay không |
| `omnitron webapp open` | Mở ứng dụng web đang chạy trong trình duyệt hệ thống (khởi chạy trước nếu đang dừng) |

Tất cả các lệnh vòng đời của Console đều hỗ trợ `--json` với một kết quả có cấu trúc và
không kèm văn bản tiến trình. Một thao tác tiếp nối bị lỗi sau khi khởi động thành công sẽ được báo cáo là
`outcome: "applied"`, thay vì ngụ ý rằng Console đã bị dừng trở lại.
Sử dụng `omnitron --json webapp status` để kiểm tra trạng thái container quan sát được;
xem [Đầu ra CLI và kết quả vòng đời](./cli.md#webapp-console-ui).


## Bộ chuyển đổi dự án {#project-switcher}

Phần đầu trang hiển thị không gian làm việc được đặt tên theo URL hiện tại. Sử dụng menu không gian làm việc để quay lại một dự án. Mở liên kết tới một dự án khác sẽ đưa bạn tới chủ sở hữu của tài nguyên đó, kể cả trong một tab mới. Nút Quay lại của trình duyệt sẽ trở về địa chỉ trước đó cùng bộ lọc stack của nó.

## Dữ liệu trống và không khả dụng {#empty--error-states}

Một danh sách kiểm kê hoàn tất với không mục nào sẽ hiển thị trạng thái trống. Lỗi đọc ban đầu
sẽ hiển thị thông báo lỗi cùng thao tác thử lại. Khi một lần làm mới thất bại sau một
lần thành công trước đó, các trang giữ lại quan sát gần nhất sẽ gắn nhãn dữ liệu đó là đã cũ (stale).
Việc bị từ chối truy cập sẽ xóa các số liệu được bảo vệ trong chế độ xem bị ảnh hưởng. Một phản hồi đến muộn
từ chế độ xem trước đó không thể điền lại dữ liệu vào nó. Hãy kiểm tra không gian làm việc hiện tại
và quyền hạn trước khi thử lại.

## Đặc điểm hiệu năng {#performance-characteristics}

- **Code-splitting** — mỗi trang đều được tải lười với `React.lazy`.
- **HMR** — Vite + SWC; tức thì trong môi trường dev.
- **Polling + push** — các trang thăm dò daemon theo định kỳ và
  kho lưu trữ thời gian thực `zustand` dùng chung sẽ áp dụng các sự kiện được đẩy xuống; không có
  lớp cache TanStack/React Query.
- **WebSocket** cho các trình đăng ký `OmnitronEvents` — một
  socket `DaemonWsClient` cho mỗi tab.

## Thêm trang mới {#adding-a-new-page}

1. Đặt trang dưới `src/pages/` và đăng ký route tải lười của nó trong `src/routes/index.tsx`.
2. Khai báo phạm vi hệ thống hoặc dự án của trang, các quyền RPC bắt buộc và hỗ trợ bộ lọc stack trong `src/routes/navigation.tsx`. Thanh bên, bảng lệnh và trình bảo vệ route đều đọc cùng một định nghĩa này. Sử dụng trình tạo URL không gian làm việc dùng chung cho các liên kết tới tài nguyên.
3. Đọc dữ liệu thông qua dịch vụ Netron có định kiểu trong `src/netron/client.ts`. Tái sử dụng danh sách kiểm kê dùng chung cho dữ liệu dự án và `usePolledResource` cho các số liệu được làm mới độc lập.
4. Kiểm thử việc truy cập trực tiếp, thay đổi không gian làm việc và vai trò có ít quyền nhất có thể sử dụng trang.

## Các anti-pattern {#anti-patterns}

- **Lưu bí mật trong `localStorage`.** Chỉ sử dụng khóa này cho auth token;
  đối với các bí mật thực sự, `OmnitronSecrets` của daemon mới là nơi
  phù hợp.
- **Thăm dò thay vì đăng ký.** Khi `OmnitronEvents`
  đã phát ra thay đổi đó, hãy sử dụng nó — giúp giảm rất nhiều vòng gọi
  RPC cho daemon.
- **Bỏ qua `AuthGuard`.** Mọi route được bảo vệ phải nằm
  bên dưới wrapper `<AuthGuard>`; các bước kiểm tra xác thực tùy biến ở từng trang
  dễ bị lệch chuẩn.
- **Gọi trực tiếp daemon bằng `fetch`.** Hãy sử dụng các proxy
  dịch vụ có định kiểu từ `src/netron/client.ts` — chúng tự động đính kèm
  bearer token và cung cấp kiểu dữ liệu đầu cuối từ các DTO của daemon.

## Quản trị SSH và vai trò {#ssh-and-role-administration}

[Không gian làm việc SSH](./terminal.md) cung cấp các tab terminal độc lập, chế độ chia đôi khung nhìn, tìm kiếm, xem lại nội dung dán và vòng đời CLI/backend dùng chung thông qua Xec. Nó được tải lười (lazy-loaded) và giữ nguyên trạng thái gắn kết (mounted) qua các lần điều hướng sau lần sử dụng đầu tiên.

[Quyền truy cập](./access.md) hiển thị chính sách của daemon đang chạy cho mọi vai trò người dùng. Quản trị viên có thể tạo tài khoản, thay đổi vai trò và thu hồi phiên. Các thay đổi tài khoản và các dòng nhật ký kiểm toán (audit) của chúng được commit cùng nhau; các truy vấn danh bạ tài khoản không bao giờ trả về mã băm mật khẩu hoặc bí mật xác thực hai yếu tố.

## Điều hướng gọn nhẹ và cuộn trang {#compact-navigation-and-scrolling}

Các trang Console sử dụng một dải breadcrumb duy nhất để định vị và điều hướng. Một tiêu đề cấp một ẩn và tiêu đề tab trình duyệt giữ lại tên trang nhằm hỗ trợ khả năng truy cập (accessibility). Các mục breadcrumb cha sử dụng định tuyến phía client, do đó việc điều hướng giữa các phần vẫn giữ nguyên các không gian làm việc đã gắn kết và các phiên SSH của chúng. Các tác vụ của trang vẫn nằm bên cạnh dải breadcrumb; các tiêu đề nội dung vẫn định danh cho các thẻ và tiểu mục.

Mục thanh bên đang hoạt động xác định phần sở hữu tài nguyên đang mở. Các breadcrumb cha liên kết tới danh mục tài nguyên mà người vận hành có quyền đọc. Nút Quay lại (Back) của trình duyệt khôi phục trang giới thiệu cùng với không gian làm việc và bộ lọc ban đầu của nó.

Khung ứng dụng (application shell) chiếm toàn bộ vùng hiển thị khả dụng. Phần đầu trang, thanh điều hướng và thanh trạng thái nằm cố định trong cửa sổ, trong khi các trang thông thường cuộn trong vùng nội dung chính. Các khung SSH và canvas cấu trúc liên kết (topology) tự quản lý việc cuộn bên trong của riêng chúng. Thanh trạng thái sẽ ẩn dần các chi tiết phụ trên màn hình hẹp nhưng vẫn giữ lại thông tin kết nối và tình trạng ứng dụng. Các token giao diện Prism cung cấp màu nền, văn bản, con trỏ và vùng chọn cho terminal.


### Phản hồi cho các thao tác {#feedback-for-operations}

Tác vụ do người dùng kích hoạt phản hồi ngay lập tức tại vị trí thực hiện thao tác. Thành phần `OperationStatus` dùng chung của Console hiển thị tên thao tác, ngữ cảnh liên quan và thời gian chờ đã trôi qua; các nút tải (loading buttons) của MUI ngăn việc gửi lặp lại. Sau mười giây, trạng thái sẽ nêu rõ rằng hệ thống vẫn đang chờ xác nhận. Đây là các chỉ báo chờ, không phải ước tính tiến độ. Trình đọc màn hình nhận trạng thái thao tác mà không phát thông báo bằng giọng nói mỗi giây; các tùy chọn giảm chuyển động (reduced-motion) được tôn trọng.

Việc kết nối/đóng SSH, mở và lưu tệp, điều khiển truyền tải, thay đổi tài khoản và vai trò, nhập stack, đọc/lập kế hoạch/thay đổi topology, lưu định nghĩa tự động hóa, dọn dẹp bản phát hành và làm mới node thủ công đều sử dụng cơ chế phản hồi này. Lỗi được giữ nguyên trong hộp thoại hoặc không gian làm việc nơi thao tác được yêu cầu. Các thao tác ghi (mutations) không được tự động thử lại. Việc hết thời gian chờ yêu cầu (request timeout) không được mô tả là bằng chứng cho thấy thao tác từ xa đã thất bại hoặc bị hủy.

Trong quá trình làm mới ngầm, chế độ xem hiện tại đã được cấp quyền có thể giữ lại kết quả đọc thành công gần nhất. Một lần làm mới tường minh sẽ hiển thị trạng thái chờ riêng của nó. Các tác vụ truyền tải giữ lại tiến độ byte/tệp từ daemon; một lần tải lên đang chờ xuất bản không đồng nghĩa với việc đã hoàn tất chỉ vì toàn bộ byte đã được truyền xong.

Giao ước thiết kế cho mọi hành động mới đều giống nhau: ghi nhận ngay lập tức, trạng thái chờ trung thực, kết quả được xác nhận hoặc lỗi có thể xử lý được, và chi tiết theo yêu cầu. Giữ phản hồi chính bên cạnh điều khiển khởi tạo; tránh các biểu ngữ và hộp thoại trùng lặp. Trạng thái hoàn thành không xác định là một trạng thái riêng biệt, không bao giờ là thành công hay một tỷ lệ phần trăm giả tạo. Tiêu điểm bàn phím và thông báo trạng thái hỗ trợ truy cập là một phần của hành động, không phải một chế độ tương tác bổ sung.

CLI và các agent phải nhận được cùng các phân loại kết quả và ID chẩn đoán như Console. Trong HTTP RPC, các mã lỗi số ổn định phân biệt giữa từ chối truy cập (403), mất danh tính (401), xung đột (409) và cơ quan xác thực không khả dụng (503). Cả biểu tượng xoay chờ (spinner) lẫn chuỗi lỗi tiếng Anh đều không phải là giao ước cho tự động hóa.

### Đọc sự kiện log đã mở rộng {#reading-an-expanded-log-event}

Một sự kiện được mở rộng tiếp nối hàng đã chọn trên cùng một bề mặt, với dải nhấn màu mảnh thể hiện mức độ và ngữ cảnh được căn chỉnh, phân cách bởi các đường kẻ mảnh. Thông điệp nhiều dòng giữ nguyên ngắt dòng và các chuỗi dài tự xuống dòng bên trong vùng hiển thị. Trên các cửa sổ hẹp, thông điệp di chuyển xuống dưới thời gian, ứng dụng và mức độ, còn các trường siêu dữ liệu được xếp chồng lên nhau.

Nhấn **Enter** hoặc **Space** trên hàng để mở rộng. Nhấn **Escape** để thu gọn sự kiện và đưa tiêu điểm trở lại nút mở rộng. Các trường ứng dụng, thời gian sự kiện và thời gian thu nhận, luồng nguồn, trace và nhãn vẫn đọc được mà không cần mở thẻ JSON. **Raw event** hiển thị bản ghi gốc đầy đủ, bao gồm thứ tự thu nhận và siêu dữ liệu biên nhận. **Copy JSON** sao chép bản ghi đó và báo cáo lỗi bảng nhớ tạm kèm giải pháp dự phòng là văn bản có thể chọn để sao chép.

### Bảng, bộ lọc và lớp phủ {#tables-filters-and-overlays}

Các thành phần Prism dùng chung `Table` và `AdminDataTable` gói gọn thao tác cuộn ngang bên trong `TableViewport`. Đặt tiêu điểm vào một vùng bảng có tên để cuộn bằng bàn phím; các hàng có `onRowClick` cũng chấp nhận phím Enter và Space mà không chặn các liên kết hay nút lồng bên trong. Phân trang nằm bên ngoài phần hàng cuộn và tự sắp xếp lại khi vùng chứa bị hẹp. `maxHeight` giới hạn phần hàng, không giới hạn phần phân trang. Console cấp cho các bảng vận hành rộng một chiều rộng tối thiểu dễ đọc thay vì ép các cột của chúng vào vừa cửa sổ.

Audit là lịch sử chỉ dành cho quản trị viên ghi lại các hành động trên control-plane xuyên suốt các dự án; bộ chọn không gian làm việc không thu hẹp phạm vi của nó. Các bộ lọc tài nguyên, hành động và tác nhân được hiển thị rõ ràng. Mỗi hàng hiển thị dấu thời gian gọn, hành động, kết quả và tác nhân. Mở rộng hàng bằng cách nhấp chuột, nhấn Enter hoặc Space để đọc thời gian chính xác, tài nguyên, nguồn gốc và chi tiết có cấu trúc thông qua cùng trình kết xuất trường như log ứng dụng. Nhấn Escape để thu gọn chi tiết. Các định danh dài tự xuống dòng trong phạm vi hàng.

Các huy hiệu tác nhân giữ nguyên sự phân biệt giữa **Local client** (`omnitron-local`, CLI hoặc MCP được cấp phép qua Unix socket riêng), **System** (hành động của chính daemon), **Service** (một thực thể control-plane khác) và **User** (một tài khoản Console). Danh tính đầy đủ được lưu trữ vẫn sẵn có trong phần chi tiết; huy hiệu không tự bịa ra tên người dùng hay gộp các thực thể khác nhau.

**Load older** đóng băng trang đang hiển thị và đi theo ID của mục cuối cùng. Máy chủ sắp xếp các dấu thời gian trùng nhau theo ID và so sánh dấu thời gian bên trong PostgreSQL, vì vậy độ chính xác dấu thời gian thấp hơn của JavaScript không thể làm bỏ sót bản ghi. **Resume** hoặc **Refresh** quay lại trang mới nhất. Con trỏ đã bị xóa yêu cầu phải làm mới; lịch sử không khả dụng không được thể hiện như một nhật ký trống bình thường. Các chi tiết có cấu trúc bị giới hạn kích thước và thông tin xác thực được ẩn bớt cả khi ghi lẫn khi đọc, bao gồm cả các mảng lồng nhau từ các bản ghi cũ hơn. Các trình giữ chỗ `[object]` trong dữ liệu lịch sử không thể khôi phục thông tin chưa từng được lưu trữ.

Trang Access sử dụng menu tác vụ tài khoản gọn nhẹ, bảng tham chiếu vai trò có thể thu gọn và ô tìm kiếm quyền có thể xóa nhanh kèm trạng thái không có kết quả khớp rõ ràng. Các quyền tiếp tục được lấy từ daemon; việc sắp xếp lại giao diện không làm thay đổi chính sách.

Biểu mẫu và menu kế thừa các cấu hình ghi đè MUI của Prism. Hộp thoại lấp đầy các vùng hiển thị nhỏ bằng `100dvh`; nội dung của chúng cuộn được trong khi các nút hành động vẫn dễ tiếp cận. Nhãn menu dài tự xuống dòng, các cặp trường biểu mẫu xếp chồng lên nhau trên cửa sổ nhỏ, và các thao tác tài khoản phụ trả tiêu điểm bàn phím về nút kích hoạt khi đóng. Mở hộp thoại xác nhận để xem lại một thao tác; việc chỉ mở menu hoặc biểu mẫu không thực thi thao tác đó.

Bộ chọn không gian làm việc sử dụng cùng menu MUI và khoảng cách Prism như các hành động trên hàng, điều khiển Select và menu ngữ cảnh. Các nhóm menu có khoảng cách đường phân cách đối xứng, và menu cuộn trong vùng hiển thị như một vùng bàn phím duy nhất. Các phím mũi tên di chuyển giữa các mục; phím Home/End đi tới hai đầu danh sách. **Add project** mở biểu mẫu đăng ký hiện có và chỉ được cung cấp khi có quyền `OmnitronProject.addProject`; việc mở biểu mẫu không đăng ký bất kỳ thứ gì.

Chạy tất cả bài kiểm thử Console bằng lệnh `pnpm --dir apps/omnitron/webapp test`. Lệnh này bao gồm cả các bài kiểm thử trong `test/webapp` và các bài kiểm thử đặt cùng chỗ trong `webapp/src` sử dụng cùng các bí danh (aliases) như bộ kiểm thử của gói, bao gồm cả các điểm kết nối node topology thực tế.

Console truyền `omnitronTheme` dùng chung từ Prism vào `PrismProvider`. Giao diện này cung cấp các bề mặt sáng và tối, hình học thành phần và các trạng thái tương tác.

## Không gian làm việc tự động hóa {#automation-workspace}

Quản trị viên sử dụng **Pipelines** để chỉnh sửa các phụ thuộc tác vụ, chọn đích thực thi và xem lại định nghĩa chính xác trước khi bắt đầu một lượt chạy. Mở một lượt chạy đã được ghi lại để kiểm tra các bước và đầu ra của nó. [Thực thi và khôi phục pipeline](./automation.md)

**Flows** kết nối các nguồn, điểm quyết định và đầu ra. Quản trị viên có thể kiểm thử một sự kiện mẫu và kiểm tra tác động được đề xuất trước khi kích hoạt đồ thị trong không gian làm việc đã chọn. [Xây dựng luồng sự kiện](./flows.md)

**Agent Studio** kết nối người vận hành với một nhóm thông qua các trình kết nối gói đăng ký cục bộ. Trong không gian làm việc hệ thống, một cuộc phỏng vấn có thể đề xuất mẫu khởi tạo dự án. Trong không gian làm việc dự án, cuộc hội thoại thuộc về dự án đó và có thể giới hạn trong một stack. Người vận hành xem xét đề xuất. Việc tạo tệp và triển khai sử dụng quyền và quy trình xem xét của các dịch vụ tương ứng. [Thử Agent Studio](./studio.md#try-agent-studio)

## Cấu hình theo dõi {#watch-configuration}

Việc bật lại chế độ theo dõi (watch) sử dụng cấu hình khởi động hoặc tải lại được chấp nhận gần nhất của daemon, bao gồm cả cấu hình được chọn từ một dự án đã đăng ký. Nó không tự tìm kiếm lại một cấu hình không liên quan từ thư mục làm việc của bên gọi. Trình theo dõi bản dựng (build watchers) cho các ứng dụng đã đăng ký xuất hiện trong cùng trạng thái theo dõi với các trình theo dõi tệp truyền thống.

Các thao tác đọc định nghĩa, bản dựng ban đầu và dựng lại khi theo dõi phân giải nhãn nguồn trình biên dịch và thông tin chẩn đoán tương đối theo điểm vào nguồn (source entry). Chúng không phụ thuộc vào thư mục làm việc của tiến trình điều khiển. Mã nguồn gói trong workspace được biên dịch theo cùng chính sách phân giải này; các gói đã cài đặt giữ nguyên danh tính phụ thuộc khi chạy (runtime dependency identity).


## Không gian làm việc tệp {#file-workspace}

[Tệp](./files.md) cung cấp hai vị trí node dạng tab độc lập, trình chỉnh sửa văn bản có kiểm tra phiên bản và thao tác sao chép xuyên node bền vững. Các tab Prism và vùng hiển thị bảng dùng chung khung giao diện Console; CodeMirror chỉ tải khi một tài liệu được mở. Các cửa sổ hẹp vẫn giữ cả hai bảng điều khiển thông qua nút chuyển A/B. Điểm xuất mặc định là `/`, bị giới hạn bởi quyền quản trị viên và tài khoản hệ điều hành của daemon; cấu hình node có thể giới hạn các thư mục gốc, đặt ở chế độ chỉ đọc hoặc vô hiệu hóa quyền truy cập. Việc chọn một thư mục sẽ hiển thị rõ ràng các chế độ tệp lưu trữ (archive-file) và đóng gói-khôi phục (pack-and-restore), với các định dạng được dò tìm trên các node đã chọn. Tiến độ truyền tải phân biệt rõ ảnh chụp nhanh (snapshots), mã hóa, byte mạng, khôi phục và xuất bản chưa hoàn tất; các lỗi dọn dẹp vẫn giữ một hành động thử lại riêng.


## Giao ước API dùng chung {#shared-api-contracts}

Console và CLI dùng chung các giao ước truyền tải (wire contracts) được xuất bởi `@omnitron-dev/omnitron/dto/services`. Độ phủ sao lưu, truy vấn kiểm toán, tình trạng node, tiến độ triển khai dần (rollout) và tiến độ dựng bản phát hành được khai báo ở tầng DTO chung; các phần triển khai của daemon sử dụng chính các định nghĩa đó. Các xuất kiểu dịch vụ hiện có vẫn được giữ lại để tương thích. Việc kiểm tra kiểu của Console không tải các phần triển khai daemon, cơ sở dữ liệu hoặc dịch vụ, và một bài kiểm thử hồi quy đồ thị trình biên dịch thực thi ranh giới đó.

## Phát hành bản cập nhật Console {#publishing-console-updates}

Từ bản checkout mã nguồn, lệnh `pnpm --filter @omnitron/console build` sẽ kiểm tra kiểu và
build vào một thư mục tạm trước khi phát hành. Lệnh `omnitron webapp build`
cũng sử dụng cùng đường dẫn đó. Quá trình này không bao giờ để Vite làm rỗng thư mục mà nginx đang phục vụ.

Các tài nguyên có mã băm (hashed assets) được đưa vào trước khi tệp HTML mới được thay thế nguyên tử (atomically), trong khi
thư mục được gắn (mounted) vẫn giữ nguyên tại chỗ. Các URL hiện có không thể thay đổi nội dung byte của chúng.
Trình phát hành giữ lại ít nhất ba thế hệ và thời gian gia hạn bảy ngày;
quá trình dọn dẹp chỉ xóa các tệp được ghi trong sổ cái phát hành có nội dung byte
không thay đổi. Nó không bao giờ xóa nhầm các tệp không liên quan. Sổ cái và khóa ghi
độc quyền nằm cạnh `dist`, bên ngoài thư mục gốc web. Nếu trình phát hành bị buộc dừng giữa chừng, nó sẽ để lại một tệp khóa
kèm PID để kiểm tra; hãy xác minh tiến trình đã dừng hẳn trước khi xóa khóa này.

Trình đóng băng runtime sẽ từ chối gói có chứa thư mục `webapp` nhưng thiếu
`webapp/dist/index.html`. Hãy đưa đầy đủ bản Console đã build sẵn vào trước khi đóng băng;
một gói chạy không giao diện (headless) có chủ đích sẽ bỏ qua hoàn toàn thư mục `webapp`. Không bao giờ chỉnh sửa một runtime
đã niêm phong để bổ sung tài nguyên còn thiếu: hãy chuẩn bị một artifact hoàn chỉnh, xác minh nó, sau đó
kích hoạt thông qua quy trình [chuyển giao backend](./backend-handoff.md) và
đồng bộ lại container Console bằng `omnitron webapp start`.

Chỉ các phản hồi tài nguyên thành công mới được lưu cache: các URL có mã băm nội dung là bất biến (immutable);
các tài nguyên không có mã băm yêu cầu xác thực lại sau một giờ. Các phản hồi lỗi, bao gồm cả
chunk bị thiếu (404), sử dụng `Cache-Control: no-store`. Điều này ngăn việc thiếu tệp
tạm thời khiến trình duyệt bị kẹt ở một route lỗi sau khi hệ thống đã khôi phục. Các trình duyệt
đã lưu cache những lỗi như vậy từ phiên bản cũ hơn có thể cần tải lại cứng (hard reload).

Một tab đang mở sẽ giữ nguyên bản build đã tải của nó. Console so sánh ID bản build của mình với
phiên bản trong `/console-version.json` bằng
[trình theo dõi cập nhật của Prism](../frontend/prism/components.md#update-notices).
Có hai thông báo cung cấp nút **Tải lại** vì những lý do khác nhau.

- **Đã có bản cập nhật Console.** Máy chủ đã báo cáo một ID bản build khác.
- **Không thể tải trang này.** Một tài nguyên đã tải thất bại. Hãy kiểm tra
  kết nối trước khi cho rằng đã có bản build mới.

Một route bị lỗi vẫn giữ nguyên các trình chỉnh sửa và terminal đang mở. Hãy lưu bản nháp
và kiểm tra mọi thao tác đang chờ xử lý trước khi chọn **Tải lại**. Cơ chế cảnh báo
thay đổi chưa lưu của trình chỉnh sửa tệp cũng áp dụng khi tải lại tường minh. Console
không tự động làm mới trang hay lặp lại lệnh.

Từ thư mục gốc mã nguồn Omni, hãy dùng `pnpm exec xec build-console --out-dir`
với một đích đến mới để kiểm tra, đóng gói và đóng dấu cho một bản ứng viên. Để phát hành
từ một bản checkout đã được rà soát, hãy chạy lệnh sau. Lệnh này sẽ build lại
và cập nhật `webapp/dist` của bản checkout đó.

```bash
pnpm exec xec build-console
```

Hãy giữ lại bản checkout đã rà soát trước đó, tệp khóa và các tài nguyên để phục vụ khôi phục. Một bản cập nhật chỉ dành cho Console không khởi động lại
daemon, các ứng dụng hay các experiment worker. Việc cập nhật mã backend vẫn là một
[thao tác bảo trì daemon](./daemon.md#updating-a-source-runtime) riêng biệt.

Console cấu hình engine biểu đồ mà Prism sử dụng với các trình kết xuất đường/vùng và cột,
chú giải, tương tác bàn phím, thanh công cụ, tính năng xuất và chú thích.
Các thành phần tiêu thụ Prism khác vẫn giữ engine mặc định của chúng. Hãy thêm các lệnh import biểu đồ bổ sung vào
`src/charts.ts` của Console khi đưa vào loại biểu đồ mới. Các chunk MUI/Emotion
bảo toàn thứ tự khởi tạo của mã nguồn; hãy kiểm thử ứng dụng đã build trên trình duyệt sau khi
thay đổi quy tắc chia chunk, chứ không chỉ dựa vào mã thoát thành công của bundler.

Bộ kiểm thử hồi quy của trình phát hành bao gồm các kịch bản thay thế HTML bị gián đoạn, tài nguyên của
tab đang mở sẵn, xung đột URL bất biến và lưu giữ có giới hạn. Chạy bộ kiểm thử này bằng
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Độ phủ lịch sử trong chẩn đoán node {#historical-coverage-in-node-diagnostics}

Số liệu nhân bản tách biệt hàng đợi hiện tại đang khỏe mạnh khỏi độ phủ trước khi
có biên nhận bền vững. Mở rộng mục **Lịch sử trước khi có biên nhận · độ phủ và khoảng trống**
để xem từng dải nguồn đã kiểm toán, số hàng đã kiểm tra/kỳ vọng, các bản ghi hiện có và đã khôi phục,
thời gian xác minh, độ chính xác được lưu giữ và phần lịch sử trước đó không khả dụng.
Phần này sử dụng cùng bằng chứng với `omnitron node check`; xem
[quy trình khôi phục](./cluster.md#history-before-delivery-receipts).

Khi một đợt khôi phục đã rà soát lấp đầy một khoảng trống đã biết, phần mở rộng sẽ hiển thị giải thích,
thời gian xác minh và nguồn bằng chứng riêng biệt của đợt khôi phục đó. Bản kiểm toán gốc vẫn được giữ nguyên;
không có cảnh báo chưa được giải quyết nào bị xóa bỏ chỉ vì chỉ số hàng đợi hiện tại báo thành công.


### Luồng log trực tiếp và lịch sử đầy đủ {#live-log-tail-and-complete-history}

Thẻ ứng dụng bắt đầu với tối đa 200 mục log. Khi có con trỏ (cursor), luồng
theo dõi trực tiếp (live tail) thăm dò theo chu kỳ hai giây với cửa sổ giới hạn tối đa 50
sự kiện khớp cho mỗi lần thăm dò và giữ lại tối đa 2.000 hàng trong trình duyệt. Một cửa sổ bị lấp đầy
được đánh dấu rõ ràng: một đợt tăng đột biến có thể vượt quá những gì luồng theo dõi hiển thị. Hãy sử dụng
khoảng thời gian lịch sử và phân trang để xem toàn bộ bản ghi cơ sở dữ liệu được lưu giữ,
bao gồm cả các sự kiện đến muộn có dấu thời gian nguồn sớm hơn. Các chỉ báo xác nhận thu thập/journal
và cơ sở dữ liệu mô tả việc lưu trữ bền vững độc lập với
màn hình hiển thị bị giới hạn này. Một chỉ báo tiếp nhận khỏe mạnh không khẳng định rằng mọi
hàng đã lưu trữ đều đang hiển thị trên màn hình.


### Bản phát hành và các triển khai hiện tại {#releases-and-current-deployments}

Chế độ xem **Trạng thái triển khai** trong trang Releases và chi tiết stack kết hợp danh mục
dự án hiện có với lịch sử triển khai. Nó hiển thị số lượng ứng dụng thực tế đang chạy/đã cấu hình
của mỗi stack và khả năng kết nối tới các node. Lần triển khai được ghi nhận gần nhất
được gắn ngày và liên kết riêng biệt. Số lượng artifact được lưu trữ của controller
sử dụng bộ lọc dự án đang chọn. Việc build một artifact không tự khởi chạy stack.

**Lịch sử: thử nghiệm** là một nhãn lịch sử trung lập. **Git: không có nhánh từ xa** mô tả
một quan sát về quản lý mã nguồn tại thời điểm build, không phải một bản triển khai cục bộ. Các tiến trình
không chứng thực bản phát hành hiện tại của chúng sẽ hiển thị **Chưa báo cáo bản phát hành hiện tại**. Các lần đọc
thất bại và node không thể truy cập vẫn ở trạng thái không xác định. Việc làm mới danh mục tái sử dụng
kho lưu trữ workspace dùng chung; việc chuyển đổi dự án sẽ hủy bỏ các phản hồi đến muộn từ workspace cũ.

Các biên nhận khởi chạy đã xác minh xuất hiện tách biệt khỏi lịch sử triển khai, với độ phủ theo từng node
và lý do cụ thể cho các bằng chứng bị thiếu hoặc xung đột. **Kiểm tra
các tệp đã cài đặt** bắt đầu một phép so sánh chỉ đọc tường minh với các bản lưu trữ được giữ lại.
Thao tác này hiển thị tiến trình và giữ kết quả có gắn dấu thời gian tách biệt khỏi danh tính
khởi chạy: các tệp đã cài đặt bị sửa đổi, bản phát hành cơ sở mơ hồ và backend của node
không được hỗ trợ sẽ không trở thành một bản phát hành đang chạy đã xác minh. Các điểm đầu vào (entry point) khớp nhau
được gắn nhãn là kiểm tra một phần, không phải toàn vẹn cài đặt đầy đủ.

`omnitron release status <project>` sử dụng cùng mô hình đọc này; thêm
`--inspect-installed` để thực hiện phép so sánh trên đĩa theo yêu cầu tương tự. Xem
[Bản phát hành và xác minh](./releases.md#understand-what-is-built-and-what-is-running)
để biết ranh giới bằng chứng, định dạng JSON và mã thoát.

## Xem thêm {#see-also}

- [CLI](./cli.md) — cùng bề mặt vận hành đó từ terminal
- [Tham chiếu dịch vụ](./services-reference.md) — mọi RPC mà
  webapp sử dụng
- [Kiến trúc](./architecture.md) — vị trí của webapp trong hệ thống
- [Prism](../frontend/prism/index.md) — cung cấp
  RPC client `@omnitron-dev/prism/netron` mà webapp sử dụng, cùng
  một số thành phần UI chọn lọc (phần lớn UI dùng MUI)
- [netron-browser](../frontend/netron/browser.md) — tầng truyền tải RPC trên trình duyệt
  bên dưới mà netron client của Prism xây dựng trên đó
