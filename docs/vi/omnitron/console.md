---
sidebar_position: 11
id: "vi/omnitron/console"
slug: "/vi/docs/omnitron/console"
title: "Giao diện web Console"
description: "Tìm đúng ứng dụng, đọc kết hợp trạng thái sẵn sàng và chỉ số, đồng thời đối chiếu chế độ xem trên Console với lệnh kiểm tra chỉ đọc qua CLI."
locale: "vi"
canonicalId: "omnitron/console"
canonicalSha256: "8f85991071dfe884"
---

# Giao diện web Console {#web-console}

Console giúp bạn trả lời hai câu hỏi khác nhau. **Tiến trình có đang chạy không?**
Hãy kiểm tra thực thể (instance) và thế hệ (generation) của nó. **Ứng dụng có thể
phục vụ lưu lượng không?** Hãy kiểm tra các phép kiểm tra mức độ sẵn sàng
(readiness check) của ứng dụng cùng kết quả quan sát gần nhất.

Trên bản cài đặt bạn đang vận hành, hãy chạy `omnitron webapp status` trước tiên.
Khi Console đang chạy, hãy mở URL trong báo cáo đó và đăng nhập. Lệnh tắt
`omnitron webapp open` cũng có thể khởi động một phiên bản Console tạm thời nếu
dịch vụ đang dừng. Hãy dùng lệnh status khi chỉ muốn kiểm tra ở chế độ chỉ đọc.

Tài liệu hướng dẫn này bám sát [Console 0.4.46](https://github.com/omnitron-dev/omni/tree/v0.4.46/apps/omnitron/webapp).
Giao diện sử dụng cùng các dịch vụ Netron RPC như CLI. Không gian làm việc
được chọn và quyền hạn của bạn sẽ quyết định dữ liệu cũng như thao tác nào khả dụng.

## Đọc cảnh báo {#read-a-warning}

Các ảnh chụp màn hình sử dụng dữ liệu mẫu từ bản dựng xem trước (preview) của Console.
Hãy đối chiếu stack, trạng thái sẵn sàng và các chỉ số. Chọn một ảnh để mở ở kích thước đầy đủ.

<ConsoleGuide hydrate="visible" locale="vi" />

1. Trong **Sample → staging → Overview**, hãy so sánh **Process** và **Health**
   cho `search`. Cả bảy ứng dụng đều đang hoạt động. Một ứng dụng báo cảnh báo.
2. Mở **search → Overview**. Bốn trên năm phép kiểm tra đạt. Hàng đợi lập chỉ
   mục báo cáo có 42 tài liệu đang chờ, với tài liệu lâu nhất đã vào hàng đợi
   từ 35 giây trước.
3. Mở **Metrics**. Ba yêu cầu đã trả về mã 5xx kể từ khi tiến trình khởi động.
   Ô độ trễ thống kê trong 60 giây và các biểu đồ hiển thị dữ liệu trong năm phút.
   Chỉ dựa vào tổng số đó, bạn chưa thể xác định thời điểm xảy ra lỗi.
4. Dùng **View logs** trên trang tổng quan ứng dụng để kiểm tra khoảng thời gian
   quanh lúc xuất hiện cảnh báo. Hãy xem hàng đợi có đang được xử lý dần hay không
   trước khi cân nhắc khởi động lại. Chỉ nhìn vào số lượng chờ thì không thể kết
   luận việc lập chỉ mục đã bị đình trệ hay chưa.

Để xem cùng stack đó từ một góc nhìn khác, hãy dùng
[trình tạo lệnh chỉ đọc](./cli.md#inspect-one-stack) với dự án
`sample` và stack `staging`. Nếu một trong hai tên khác với đích hiện tại của bạn,
hãy chuyển không gian làm việc trước.

### Tôi đang xem lần khởi chạy nào? {#which-launch}

Trong thẻ ứng dụng cục bộ, hãy đọc mục **Runtime → Generation** cùng với
handle của controller và mã tiến trình (process ID). Một ứng dụng có thể giữ nguyên
tên qua các lần khởi động lại. Hãy kiểm tra ba bảng sau trước khi đưa ra kết luận.

| Bảng | Phạm vi dữ liệu hiển thị | Bước tiếp theo nên làm |
| --- | --- | --- |
| **Overview** | Trạng thái tiến trình và mức độ sẵn sàng tách biệt nhau. Báo cáo từ một thế hệ (generation) khác không thể xác thực lần khởi chạy này. | Hãy đọc các cảnh báo và lỗi trước. Nếu báo cáo đã hết hạn hoặc quá trình làm mới thất bại, hãy kiểm tra dấu thời gian trước khi tin cậy vào các kết quả cũ. |
| **Logs** | Luồng theo dõi (tail) bám theo handle của ứng dụng cục bộ. Nó có thể trải dài qua nhiều lần khởi chạy. | Hãy đối chiếu mốc thời gian với lần khởi chạy. Dùng **Pause** để đọc một khung log ổn định và **Refresh logs** để tải lại một lần. |
| **Metrics** | Số liệu tổng hợp áp dụng cho handle cục bộ. Lịch sử CPU và bộ nhớ yêu cầu một quyền riêng biệt. | Chọn **History**, sau đó chọn **Data** để xem giá trị mới nhất, trung bình và đỉnh. Dấu gạch ngang nghĩa là hiện chưa có mẫu dữ liệu. Số 0 nghĩa là giá trị đo được thực sự bằng không. |

**View logs** chuyển tiêu điểm sang tab Logs. Bạn có thể đánh dấu trang URL ứng dụng
với `?tab=logs` hoặc `?tab=metrics`. Chuỗi tìm kiếm sẽ không lưu trong URL.
Việc chuyển đổi giữa các bảng sẽ dừng các tác vụ đọc nền của bảng trước đó.

## Phạm vi không gian làm việc và stack {#workspace-and-stack-scope}

**Omnitron** hiển thị controller và các tiến trình cục bộ của nó. **Projects** mở danh bạ dự án (registry). Chọn một dự án để làm việc với các stack, ứng dụng và bản triển khai của dự án đó. Các trang như **Logs** và **Topology** đều có mặt ở cả hai không gian làm việc và hiển thị danh mục tài nguyên tương ứng.

Ví dụ, giả sử hai dự án `reports` và `billing` đều chạy một ứng dụng tên `api` trong stack `dev`. Từ trang **Overview** hệ thống, mở hàng `reports/dev/api`. Đích đến sẽ là `/projects/reports/apps/dev/api`. Phần đầu trang xác định dự án và mục **Applications** được kích hoạt trên thanh bên. Nếu có quyền truy cập danh mục, liên kết breadcrumb cấp cha sẽ mở danh sách ứng dụng. Liên kết chia sẻ, tab mới và thao tác tải lại trang đều trỏ tới cùng một ứng dụng. Nút Back của trình duyệt sẽ đưa bạn quay lại không gian làm việc trước đó.

Chọn **All stacks** để xem toàn bộ danh mục của dự án. Chọn một stack để thu hẹp danh sách, ví dụ `/projects/reports/apps?stack=dev`. Chi tiết stack có địa chỉ riêng, chẳng hạn `/projects/reports/stacks/dev`. Một bản phát hành (release) thuộc về dự án xây dựng của nó và có thể có các quan sát từ nhiều stack khác nhau. Việc chọn một stack sẽ thu hẹp các quan sát đó và đặt đích triển khai ban đầu.

Huy hiệu không gian làm việc đếm số lượng stack của dự án. Chân trang tóm tắt phạm vi hiện tại. Trên màn hình hẹp, phần đầu trang chỉ hiển thị tên stack. Hãy mở bộ chọn để đọc đầy đủ các tên dài.

## Bố trí thao tác nhất quán {#consistent-action-placement}

Các điều khiển dạng hàng và thẻ theo chiều ngang đặt nút xóa ở cạnh đầu (leading edge),
kèm khoảng trống lớn hơn trước các lệnh thông thường. Chân thẻ giữ các lệnh thông thường
đó gần nhau ở cạnh cuối (trailing edge), và các nhóm nút sẽ tự xuống dòng trên màn hình hẹp.
Các nút chỉ có biểu tượng đều khai báo rõ thao tác và tài nguyên cho công nghệ hỗ trợ tiếp cận.

Menu tràn (overflow menu) sử dụng component `RowActions` dùng chung: các lệnh thông thường
nằm trước, các lệnh mang tính phá hủy nằm sau cùng bên dưới đường phân tách. Điều hướng bằng
bàn phím tuân theo thứ tự đó và phím Escape đưa tiêu điểm trở về nút kích hoạt. Hộp thoại
xác nhận luôn đặt nút Cancel trước nút xác nhận hành động phá hủy rõ ràng. Việc sắp xếp lại
vị trí điều khiển không bao giờ bỏ qua bước kiểm tra vai trò, giới hạn quyền sở hữu,
trạng thái vô hiệu hóa hay các bước xác nhận.

## Một mô hình bàn phím thống nhất {#one-keyboard-model}

Console sử dụng ba cấp độ tiêu điểm: **Console → vùng không gian làm việc → điều khiển**.
Vòng viền tiêu điểm hiển thị rõ điều khiển đang hoạt động; việc chọn tệp độc lập với
con trỏ. Bảng lệnh (command palette) dùng cùng hệ thống điều hướng đã phân quyền như thanh bên.
Các lệnh bàn phím gọi thẳng những thao tác hiện có và giữ nguyên kiểm tra quyền hạn,
hộp thoại xác nhận cũng như trạng thái vô hiệu hóa.

| Phạm vi | Phím | Thao tác |
| --- | --- | --- |
| Console | Ctrl/Cmd+K | Tìm trang hoặc lệnh khả dụng |
| Console | Ctrl/Cmd+/ | Mở hướng dẫn phím tắt |
| Vùng | F6 / Shift+F6 | Di chuyển tiến / lùi giữa thanh điều hướng, công cụ, bảng và không gian làm việc |
| Chế độ xem hiện tại | `/`, R | Đưa tiêu điểm vào ô tìm kiếm khả dụng; làm mới chế độ xem hiện tại |
| Điều khiển | Tab / Shift+Tab | Di chuyển giữa các điều khiển; phím mũi tên điều khiển tab và menu |
| Bảng | Up/Down, Home/End, Page Up/Down | Duyệt các hàng; Enter để mở, Space để chọn, Escape quay về khung nhìn bảng |
| Danh sách tệp | Tab / Shift+Tab | Vào một bảng ở danh sách tệp; chuyển đổi A/B, kể cả trên màn hình hẹp |
| Tệp | Escape | Chuyển qua lại giữa danh sách tệp và các nút điều khiển của nó |
| Danh sách tệp | Shift+Up/Down, Space, Ctrl/Cmd+A | Mở rộng vùng chọn, bật/tắt chọn một tệp, chọn các mục đã tải |
| Tệp | Enter, Left/Right, Alt+Left/Right | Mở, lên thư mục cha/vào thư mục đang chọn, lịch sử thư mục |
| Tệp | Ctrl/Cmd+L | Chỉnh sửa đường dẫn hiện tại |
| Tệp | F2, F4, F5, Delete | Đổi tên, mở/chỉnh sửa, sao chép sang bảng bên kia, chuyển vào thùng rác |
| Nhật ký (Logs) | Home | Nhảy tới các dòng log mới nhất đang hiển thị |
| Tôpô (Topology) | 0, 1 | Thu gọn vừa đồ thị, khôi phục tỷ lệ dễ đọc |

Khi đi vào một bảng tệp bằng phím Tab từ thanh bên, phím F6 hoặc tiêu điểm lập trình,
tiêu điểm sẽ dừng tại danh sách tệp của bảng đó, tương tự như khi bạn chọn một hàng
bằng chuột. Sau đó phím Tab sẽ chuyển giữa bảng A/B. Nhấn Escape để đi vào thanh công cụ
của bảng, nơi bạn có thể dùng Tab thông thường; nhấn Escape lần nữa để quay lại danh sách.
Việc nhấp vào ô nhập liệu hoặc bộ chọn được giữ nguyên hành vi mặc định. Phím F6 di chuyển
giữa các vùng không gian làm việc, loại trừ các breadcrumb lồng nhau. Phím này cũng thoát
khỏi vùng nhập liệu SSH; trong hộp thoại trình chỉnh sửa, F6 luân chuyển giữa các tab,
công cụ và tài liệu của hộp thoại đó chứ không chạm tới các điều khiển ở nền sau. Các phím
tắt khác và thao tác nhập văn bản vẫn thuộc về bề mặt đang hoạt động đó; Console không chặn
các lệnh đang gõ, bộ gõ đang soạn thảo hoặc các sự kiện phím đã được xử lý. Các hộp thoại
sẽ tạm ngưng các lệnh nền. Một không gian làm việc Files hoặc SSH được giữ lại ở trạng thái
ẩn không thể thực thi phím tắt dành cho trang khác.

Bảng lệnh sử dụng `CommandPalette` của Prism; hành vi bảng và tìm kiếm dùng chung
đến từ `TableViewport` và `SearchInput` của Prism. Các phần mới của Console nên dùng
những thành phần cơ sở này cùng thuộc tính `data-keyboard-region` cho các vùng có ý nghĩa.
Các nút tìm kiếm/làm mới hiện có có thể khai báo `data-console-command`; các không gian
làm việc chuyên biệt đăng ký thao tác theo ngữ cảnh bằng `useConsoleActions` và chỉ kích
hoạt khi đang hiển thị. Tránh gắn thêm trình lắng nghe keydown toàn cục khác. Hãy dùng chung
callback giữa lệnh bàn phím và điều khiển chuột tương ứng, đồng thời kiểm tra lại quyền hạn
ở ranh giới RPC.

## Bằng chứng phụ thuộc trong tôpô {#dependency-evidence-in-topology}

Tôpô kết hợp trạng thái tiến trình/container đo được thực tế với các mối quan hệ đã cấu hình.
`OmnitronProject.getTopology` sử dụng cùng định nghĩa ứng dụng, bộ phân giải hạ tầng,
thứ tự ưu tiên biến môi trường và tham chiếu vault của stack như trình tạo lệnh khởi chạy.
Các chẩn đoán chỉ đọc dùng siêu dữ liệu khởi tạo (bootstrap metadata) đã thu thập và các tệp
cấu hình; chúng không bao giờ import mã khởi tạo hay biên dịch mã nguồn ứng dụng. Siêu dữ liệu
được bảo toàn xuyên suốt quá trình chuyển giao giữa các backend. Khi không có khai báo thu thập
sẵn, các phụ thuộc từ tệp/môi trường vẫn được hiển thị và mức độ bao phủ được đánh dấu là
chưa đầy đủ. Cơ chế này trích xuất các endpoint cơ sở dữ liệu, Redis, S3, dịch vụ đã khai báo
cùng với `dependsOn`. Không cần cấu hình đồ thị riêng. Các dịch vụ dùng chung nhận liên kết
từ từng bên tiêu thụ; các endpoint bên ngoài là các nút riêng biệt với trạng thái
**configured / unknown** cho đến khi có bằng chứng chạy thực tế độc lập.
Một endpoint loopback cục bộ có thể khớp với một container dùng chung ở dự án khác trên cùng
daemon khi dịch vụ và cổng công khai của nó xác định chính xác một nhà cung cấp duy nhất.
Địa chỉ loopback từ xa vẫn nằm trên nút vật lý của chúng; các trường hợp khớp mơ hồ vẫn giữ
nguyên là endpoint đã cấu hình. Chế độ xem hệ thống giới hạn cảnh báo độ phủ theo ứng dụng
cho các ứng dụng đang hiển thị, trong khi chế độ xem dự án giữ nguyên độ phủ theo stack của mình.

Chọn một nút và mở **Connections** để kiểm tra các nhà cung cấp, bên tiêu thụ và các khóa
cấu hình thiết lập từng mối quan hệ. Mũi tên hướng từ bên tiêu thụ tới nhà cung cấp; các liên
kết sở hữu hiển thị nhãn **Provisioned for**. Các liên kết phụ thuộc nét đứt mô tả cấu hình,
không phải lưu lượng đo được. Thông tin người dùng (userinfo), đường dẫn URL, tham số truy vấn,
mã băm và thông tin xác thực không bao giờ lọt vào phản hồi tôpô này. Thiếu định nghĩa hoặc
backend chưa hỗ trợ sẽ tạo ra thông báo dữ liệu chưa đầy đủ thay vì một đồ thị trống trông
có vẻ hoàn chỉnh.

Không gian làm việc hệ thống kết hợp các ứng dụng và container của daemon hiện tại với các
quan sát stack từ xa trên nhiều dự án; không gian làm việc dự án thu hẹp danh mục đó lại.
Đây không phải là dấu vết gói tin (packet trace): các kết nối tùy ý chỉ được tạo bên trong mã
nguồn ứng dụng sẽ không được suy luận, và cấu hình hiện tại có thể khác với một tiến trình chưa
được khởi động lại. Một container màu xanh xác nhận tình trạng sức khỏe mà nó tự báo cáo, chứ
không đảm bảo kết nối của mọi bên tiêu thụ tới nó đều thông suốt.

CLI cũng trả về cùng bằng chứng đó:

```bash
omnitron project topology
omnitron project topology sample --stack dev
omnitron --json project topology sample
```

Các làn bên tiêu thụ/nhà cung cấp chừa khoảng trống cho đường liên kết và tự động xếp thành
một cột trên màn hình hẹp. Khi chọn một nút, các kết nối của nút đó sẽ được làm nổi bật;
bảng thanh tra (inspector) cũng cung cấp dạng biểu diễn bằng văn bản. Control plane chỉ xuất
hiện một lần dưới dạng không gian làm việc hệ thống, chứ không phải một dự án ứng dụng trống.
Định danh gói giúp phân biệt nó với một ứng dụng của người dùng tình cờ có tên `omnitron`.

## Ngăn xếp công nghệ {#tech-stack}

| Tầng | Lựa chọn |
| ----- | ------ |
| Framework | React 19 |
| Đóng gói (Build) | Vite 8 cùng `@vitejs/plugin-react-swc` |
| Định tuyến (Routing) | `react-router-dom` 7 |
| Thành phần giao diện (UI) | `@mui/material` (Emotion), cùng một số component chọn lọc từ `@omnitron-dev/prism` |
| RPC client | `@omnitron-dev/prism/netron` (`createMultiBackendClient`) qua HTTP + WebSocket |
| Biểu đồ | Prism `Chart` / `useChart` (ApexCharts tải lười) |
| Đồ thị | `@xyflow/react` v13 (tôpô, đồ thị phụ thuộc) |
| Quản lý trạng thái | Các store `zustand` trong `src/stores/` |
| Tách mã (Code splitting) | `React.lazy()` theo từng trang; xterm tải kèm SSH; các component Prism sử dụng đường dẫn con tường minh |

## Cấu trúc thư mục {#filesystem-layout}

:::filetree{title="webapp/"}
- `index.html`
- `vite.config.ts`
- `package.json`
- `public/` — tài nguyên tĩnh được phân phối nguyên trạng
- `src/`
  - `main.tsx` — điểm khởi chạy (entrypoint)
  - `app.tsx` — gốc <App/>
  - `routes/` — định nghĩa bộ định tuyến (router)
  - `layouts/` — ConsoleLayout, AuthLayout
  - `pages/` — các phần Console tải lười (lazy-loaded)
  - `components/` — các khối giao diện dùng chung
  - `hooks/` — các React hook tùy chỉnh
  - `netron/` — Netron client và các binding dịch vụ daemon có định kiểu
  - `auth/` — phiên đăng nhập, quyền hiệu lực và quyền truy cập trang
  - `stores/` — các store trạng thái zustand
  - `assets/` — biểu tượng (icon)
  - `utils/`
  - `stubs/` — các stub fs/path cho những module tích hợp sẵn của Node mà Prism kéo vào
:::

## Bản đồ định tuyến {#route-map}

Thanh bên và bảng lệnh sử dụng cùng các đích đến, quyền hạn và năm nhóm tác vụ (**Không gian làm việc**, **Phân phối**, **Khả năng quan sát**, **Hạ tầng** và **Quản trị**). Phần đầu trang cung cấp nút kích hoạt có nhãn **Lệnh** (`Ctrl/Cmd+K`) và menu **Tài khoản** hiển thị tên người dùng và vai trò của bạn, các tùy chọn giao diện rõ ràng (**Sáng**, **Tối**, **Dùng giao diện hệ thống**), **Phím tắt** và **Đăng xuất**. Daemon sẽ kiểm tra từng thao tác đọc hoặc hành động khi Console gọi tới. Sau khi đăng nhập, hãy mở tài nguyên theo không gian làm việc và tên công khai của nó. Các địa chỉ không hợp lệ hoặc không được cấp quyền sẽ hiển thị thông báo không khả dụng kèm liên kết trực tiếp đến trang đích đầu tiên có thể truy cập mà không phát lại các truy vấn bị từ chối; các dấu trang đã lưu sẽ xác thực quyền hạn và các stack hiện có trước khi điều hướng.

| Phạm vi | Các mục | URL ví dụ |
| --- | --- | --- |
| Hệ thống | Dự án, Node, Sao lưu, Không gian làm việc SSH, Tệp, Trace, Cảnh báo, Quyền truy cập, Nhật ký kiểm toán, Hệ thống, Cài đặt và Khôi phục chủ sở hữu | `/projects`, `/nodes`, `/backups`, `/audit`, `/auth/owner-recovery/enroll`, `/auth/owner-recovery` |
| Dự án | Ứng dụng và Stack | `/projects/reports/apps`, `/projects/reports/stacks/dev` |
| Cả hai | Tổng quan, Agent Studio, Luồng, Bản phát hành, Triển khai, Pipeline, Nhật ký, Chỉ số, Cấu trúc liên kết, Container và Trình tạo bảng điều khiển | `/` và `/projects/reports`, `/flows` và `/projects/reports/flows`, `/metrics` và `/projects/reports/metrics?stack=dev` |

Một ứng dụng dự án cục bộ sẽ mở trong mục **Ứng dụng** của dự án đó. Một bản triển khai từ xa sẽ mở stack báo cáo nó. Một tiến trình độc lập thuộc về bộ điều khiển (controller) và có thể được kiểm tra từ mục **Tổng quan** của hệ thống. Quyền kiểm tra một tiến trình và quyền khởi động hoặc dừng tiến trình đó của một tài khoản được kiểm tra riêng biệt.

## Chi tiết từng trang {#page-by-page}

### Tổng quan {#dashboard}

Chọn một dự án và stack để xem các ứng dụng của nó, bao gồm cả những ứng dụng được quan sát trên một node từ xa. Trong không gian làm việc hệ thống, danh mục bao gồm các tiến trình của daemon này, được nhóm theo dự án đã đăng ký trong các hàng **Theo dự án** có thể thu gọn (hiển thị số lượng sự cố theo từng dự án và tổng số đang trực tuyến, cùng một nhóm **Tiến trình chưa được gán** riêng biệt) và nút chuyển đổi **Danh sách** để so sánh trực tiếp mức sử dụng tài nguyên của từng ứng dụng. Khi quay lại từ trang chi tiết ứng dụng, giao diện sẽ khôi phục không gian làm việc, hàng, tìm kiếm/bộ lọc, chế độ xem và các nhóm đã thu gọn.
Phần tóm tắt đếm số ứng dụng đang trực tuyến và số stack đang chạy, đồng thời tính tổng CPU và bộ nhớ thường trú được báo cáo cho phần đã chọn.

Hãy xem cùng lúc **Tiến trình** và **Tình trạng sức khỏe**. Một ứng dụng có thể đang trực tuyến trong khi kiểm tra sức khỏe của nó đang thất bại. **Không rõ tình trạng sức khỏe** có nghĩa là bộ điều khiển chưa có dữ liệu quan sát. Các lỗi đã xác nhận và các ứng dụng suy giảm hiệu năng sẽ xuất hiện trước tiên. Sử dụng trường tìm kiếm ứng dụng (**Lọc ứng dụng**, nhấn Escape để xóa nội dung nhưng vẫn giữ tiêu điểm) cùng với **Cần chú ý** để thu hẹp bảng. Các ứng dụng đã dừng sẽ ẩn các số liệu giữ chỗ bằng 0 cho CPU, bộ nhớ, thời gian hoạt động và số lần khởi động lại; **Phân bổ tài nguyên** chỉ áp dụng cho các ứng dụng đang trực tuyến. Nếu URL chọn một stack không còn tồn tại trong dự án, trang Tổng quan sẽ hiển thị cảnh báo kèm nút **Xem tất cả các stack**. **Chỉ số** cũng được liên kết trực tiếp từ không gian làm việc hệ thống. Với quyền truy cập phù hợp, tên cục bộ sẽ mở ứng dụng đó và tên từ xa sẽ mở stack đã báo cáo ứng dụng đó.

Mở rộng mục **Phân bổ tài nguyên** để so sánh sáu giá trị đo CPU hoặc bộ nhớ lớn nhất trong phần đã chọn. Từ Console 0.4.13, tiêu đề và biểu tượng mũi tên dùng chung một nút bật/tắt. Người dùng bàn phím có thể di chuyển tiêu điểm vào đó bằng phím Tab và bật/tắt bằng phím Enter hoặc Space. Thang đo tuân theo giá trị đo lớn nhất. CPU có thể vượt quá 100% khi nhiều nhân đang được sử dụng. Khi làm mới thất bại, giao diện sẽ xác định nguồn lỗi và giữ lại các giá trị đo khả dụng gần nhất. Trước lần đọc danh mục thành công đầu tiên, Console hiển thị lỗi và cung cấp nút **Thử lại**. Việc thăm dò định kỳ sẽ tạm dừng khi thẻ trình duyệt bị ẩn.

### Danh sách và chi tiết ứng dụng {#apps-list--detail}

Mở mục **Ứng dụng** trong một dự án. Mỗi hàng xác định một bản triển khai cùng với stack, trạng thái tiến trình, tình trạng sức khỏe quan sát được, số lượng thực thể, PID, thời gian hoạt động, CPU và bộ nhớ của nó. Tìm kiếm theo tên ứng dụng hoặc tên stack, hoặc lọc theo trạng thái tiến trình. Xóa các bộ lọc đó sẽ khôi phục danh mục trong stack đã chọn.

Đối với ứng dụng cục bộ, **Tổng quan** hiển thị các thông số đo tiến trình, các process pool đã khai báo, trạng thái watch build (**Tắt watch**, **Watch chưa được xác nhận**, lần thử build so với thế hệ được chấp nhận, và **Bản cập nhật thất bại gần nhất ghi nhận tại đây** sau khi khôi phục) cùng các kiểm tra sức khỏe. **Nhật ký** hiển thị các mục nhật ký và bộ lọc mức độ, mở trực tiếp cho runtime đã chọn và giữ nguyên các bộ lọc danh sách trước đó của bạn khi bạn quay lại. **Chỉ số** tải lịch sử của ứng dụng khi được mở. Người vận hành có quyền tương ứng có thể khởi động một ứng dụng đã dừng, khởi động lại hoặc dừng một ứng dụng đang chạy, hoặc làm mới các dữ liệu quan sát. Một cơ chế bảo vệ lệnh đang chờ dùng chung trong thẻ trình duyệt trải rộng trên **Ứng dụng**, chi tiết ứng dụng và **Cấu trúc liên kết** (giữ khóa đang thực thi theo từng handle để các lần nhấp đồng thời vào một tiến trình không thể gửi trùng lặp lệnh, và yêu cầu một thế hệ khởi chạy mới — chứ không chỉ thay đổi PID đơn thuần — để xác nhận **Khởi động lại**); các lỗi được giới hạn phạm vi trong dự án, stack và handle đó. Nếu một lệnh hết thời gian chờ hoặc mất xác nhận RPC, Console khuyên bạn nên kiểm tra tiến trình trước khi thử lại và làm mới danh mục thay vì báo cáo lỗi như một điều chắc chắn. Các hành động vòng đời từ xa thuộc về stack đích.

### Stack {#stacks}

**Stack** hiển thị các thẻ cho phạm vi hiện tại, bao gồm trạng thái runtime, số ứng dụng đang trực tuyến và đã cấu hình, cùng số lượng node.

Mở một stack để kiểm tra runtime của nó. Phần tóm tắt hiển thị mức độ sẵn sàng, phạm vi bao phủ (bao gồm `X/Y nodes observed` khi danh mục ứng dụng chỉ thu thập được một phần), tình trạng sao chép (gắn cờ `Check replication on N node(s)` khi một node báo cáo mức độ nghiêm trọng hoặc lỗi gần nhất ngay cả khi hàng đợi hiện tại bình thường) và mọi lỗi quan sát được hoặc vấn đề bảo toàn (`Not ready`). **Runtime** liệt kê các ứng dụng và hạ tầng cùng với nút bật/tắt **Chi tiết tiến trình** giúp giữ các cột PID, thời gian hoạt động và thực thể đơn thu gọn cho đến khi được yêu cầu. **Bản phát hành & lịch sử** tải chậm bằng chứng khởi chạy và kết quả đã ghi lại khi được mở và chỉ thăm dò trạng thái phát hành khi đang hoạt động. **Cấu hình** hiển thị phần khai báo và chính sách hạ tầng. Đối với người vận hành có quyền thay đổi được phép, thẻ này là **Cấu hình & hành động**. Các thao tác khởi động, triển khai và dừng sử dụng các luồng xem xét và ủy quyền thông thường.

Một stack có lệnh dừng đã ký được xác nhận sẽ cung cấp tùy chọn **Tiếp tục các ứng dụng đã cài đặt** cho người vận hành. Trang chi tiết hiển thị biên nhận của từng đích, các ứng dụng đã xác nhận và lý do lỗi. Sau khi khôi phục một phần hoặc gặp biên nhận cũ, **Xem xét lệnh dừng mới…** sẽ mở danh mục để xem xét lại từ đầu. Xem [Tiếp tục các ứng dụng đã cài đặt](./projects.md#resume-installed-applications).

**Chẩn đoán**, trên thẻ stack hoặc trang chi tiết của nó, mở một báo cáo mức độ sẵn sàng theo yêu cầu. Thao tác này tách biệt với Khởi động: nó không bao giờ cấp phát dịch vụ, khởi động ứng dụng, thực thi lệnh kiểm tra sức khỏe container hay áp dụng migration. Chỉ báo tiến trình xuất hiện ngay lập tức; kết quả đi kèm thời gian quan sát, lý do riêng lẻ và các hành động tiếp theo. **Cần chú ý** sẽ ẩn các kiểm tra đã được xác minh. Khi làm mới thất bại, giao diện giữ lại báo cáo trước đó và đánh dấu là đã cũ.

Báo cáo phân biệt các trạng thái **Đã xác minh**, **Thay đổi dự kiến**, **Bị chặn** và **Chưa xác minh**. Một container PostgreSQL chưa tồn tại có thể là một thao tác tạo dự kiến; một tên thuộc sở hữu của stack khác hoặc một cổng đã bị chiếm dụng là yếu tố chặn. Các image bị thiếu cần được pull về; các named volume bị thiếu sẽ khởi động ở trạng thái trống. Các bind mount bị thiếu sẽ chặn quá trình khởi động thay vì bị coi là một thư mục cấu hình trống có thể sử dụng được.

Chẩn đoán chỉ đọc sử dụng các khai báo bootstrap đã lưu và cấu hình ứng dụng tĩnh hiện tại. Các khai báo bị thiếu hoặc đã thay đổi sẽ vẫn ở trạng thái chưa xác minh. Quản trị viên có thể sử dụng **Làm mới khai báo…**, thao tác này nhập tường minh mã dự án đáng tin cậy trong các tiến trình cô lập, rồi lặp lại quá trình chẩn đoán. Đây là một quyền độc lập với quyền xem báo cáo.

Phiên bản triển khai đầu tiên kiểm tra các điều kiện tiên quyết của Docker cục bộ. Đối với các stack từ xa, nó xác thực cấu hình và vị trí đặt nhưng để các điều kiện tiên quyết trên máy chủ đích ở trạng thái chưa xác minh một cách rõ ràng; nó không bao giờ dùng Docker của máy trạm này làm bằng chứng cho một node từ xa. Hãy sử dụng công cụ chẩn đoán Node và lệnh `omnitron infra inspect project/stack` để thu thập bằng chứng bổ sung về RPC và dịch vụ máy chủ. Thông tin đăng nhập cơ sở dữ liệu, schema, migration và việc ứng dụng khởi động thành công vẫn nằm ngoài phạm vi kiểm tra này.

Tỷ lệ stack và ứng dụng lần lượt có nghĩa là **đang chạy / đã cấu hình** và **bản triển khai trực tuyến / đã cấu hình**. Một dự án có một stack từ xa đang chạy và một stack cục bộ đã dừng sẽ hiển thị `1/2 stacks`, và sáu ứng dụng được khai báo trong cả hai stack sẽ hiển thị `6/12 apps`. Chỉ chọn stack cục bộ sẽ cho kết quả `0/1` và `0/6`. Phần chân trang và bảng điều khiển đọc các stack và ứng dụng từ cùng một phản hồi danh mục; các phản hồi đến muộn không thể ghi đè bộ đếm của không gian làm việc khác. Các lần quan sát thất bại vẫn giữ nguyên số đếm kèm dấu hiệu đã cũ. Menu không gian làm việc hiển thị tổng số stack đã cấu hình cho các dự án không hoạt động thay vì trình bày trạng thái chưa quan sát được như đang hoạt động trực tiếp.

Thẻ phát hành của một stack cục bộ gắn nhãn cho lựa chọn bền vững của nó là **Bản phát hành cho lần khởi động tiếp theo**. Mở **Triển khai bản phát hành…** để kiểm tra một bản phát hành. **Chuẩn bị bản phát hành** sẽ xác minh các tệp của nó trước khung thời gian bảo trì. Nếu các khai báo của ứng viên bị thiếu hoặc đã cũ, quản trị viên có thể chọn **Cập nhật khai báo…** cho bản phát hành và stack đó. Hộp thoại sẽ kiểm tra lại điều kiện tiếp nhận sau khi ghi nhận. **Kiểm tra stack** mở đích đến khi các tiến trình hiện tại của nó phải dừng lại.
Sau khi lệnh dừng được xác nhận, **Triển khai** sẽ khởi chạy mã nguồn đã chọn. **Sử dụng working tree…** xuất hiện trên các stack cục bộ đã dừng cho phép khởi chạy từ mã nguồn. Thao tác này khởi động stack từ thư mục đã đăng ký của nó và thay đổi lựa chọn cho các lần khởi động lại sau này.

Trong **Xem xét dừng…**, bật **Giữ hạ tầng** để chỉ dừng các ứng dụng. Nút xác nhận sẽ chuyển thành **Dừng ứng dụng**, và danh mục sẽ gắn nhãn các tài nguyên được giữ lại là **Container được giữ lại**. Khi tùy chọn này tắt, **Dừng stack** sẽ xóa các mục được liệt kê trong **Container sẽ bị xóa** sau khi ứng dụng thoát. Việc chuyển đổi chế độ sẽ hủy bỏ bản xem xét trước đó và lấy một mã tóm tắt (digest) mới; nút xác nhận vẫn bị vô hiệu hóa trong khi bản xem xét thay thế đang tải, chưa hoàn tất hoặc không được bộ điều khiển hỗ trợ. Người xem có thể kiểm tra cùng danh mục đó nhưng không thể thực thi bất kỳ thao tác dừng nào. Các container được giữ lại vẫn hiển thị trong chẩn đoán runtime ngay cả khi trạng thái ứng dụng là **Đã dừng**. Không chế độ nào xóa bản phát hành đã chọn, và cả hai đều vô hiệu hóa tính năng tự động tiếp tục ứng dụng cho đến khi có lệnh khởi động tường minh.

ID đã chọn thể hiện ý định khởi chạy. Tình trạng sức khỏe hiện tại của ứng dụng và mọi bằng chứng phát hành từ chủ sở hữu mô tả quá trình thực thi thực tế. Chỉ riêng bản ghi truyền tải hoặc ID đã chọn không thể khẳng định rằng mọi tiến trình đang chạy đều đã nạp bản phát hành đó. Xem [Ghim một stack cục bộ](./releases.md#pin-a-local-stack) để biết các ranh giới về CLI và khôi phục dữ liệu.

### Nhật ký {#logs}

Trình xem toàn cục bao gồm nhật ký ứng dụng cục bộ và nhật ký được sao chép. Hãy chọn chính xác một handle ứng dụng và, nếu muốn, một node từ xa đã đăng ký. Mặc định vẫn là nhật ký của daemon; việc chọn **All Apps** sẽ gỡ bỏ bộ lọc ứng dụng đó.

Đường dẫn **Nodes → Diagnostics → Running on this node → Logs** chuyển cả ứng dụng lẫn node trong registry vào `/logs?app=…&node=…`. Cách này hoạt động ngay cả với các ứng dụng có dự án production chưa được đăng ký trên máy cục bộ. Cùng mục chẩn đoán đó cũng hiển thị kết luận tình trạng (health verdict) và từng bước kiểm tra riêng lẻ của mỗi ứng dụng, tách biệt với trạng thái tiến trình: một tiến trình đang trực tuyến vẫn có thể có hàng đợi thư (mail queue) không ổn định.

Mục chẩn đoán (Diagnostics) báo cáo lớp truyền tải RPC, xác thực, độ mới của heartbeat và thời điểm thử lại tách biệt khỏi hàng đợi tồn đọng sao chép (replication backlog) và các xác nhận (acknowledgement). Lỗi đọc sẽ giữ nguyên nguyên nhân gốc thay vì hiển thị như một hàng đợi rỗng hoặc một node chưa được kiểm tra. Các thao tác sửa chữa lịch sử hiển thị riêng số lượng đã xác minh và đã khôi phục; nhật ký đối soát không đọc được vẫn được giữ ở mức cảnh báo. Cách diễn giải tương tự cũng có sẵn thông qua `omnitron node check <id>`; xem [chẩn đoán vận hành](./diagnostics.md#rpc-connection-and-replication).

Mục chẩn đoán tách biệt kênh sao chép khỏi telemetry relay tùy chọn. Mọi node đã cập nhật đều công khai quan sát về relay của nó: một controller có thể báo cáo bộ tổng hợp cơ sở dữ liệu cục bộ; một worker báo cáo rõ trạng thái **not applicable** (không áp dụng) và trỏ về cơ chế sao chép bền vững (durable replication). Một endpoint bị thiếu trên backend cũ hơn vẫn giữ trạng thái **unavailable** (không khả dụng), tương tự như các lỗi xác thực và kết nối. CLI và Console diễn giải cùng một hợp đồng dữ liệu; việc thiếu dữ liệu không bao giờ bị suy diễn thành trạng thái khỏe mạnh hay chỉ số không mất mát giả tạo.

Chế độ trực tiếp (Live) thực hiện poll `OmnitronLogs.streamLogs`; các khoảng thời gian và các trang cũ hơn sử dụng `queryLogs`. Cả hai đều áp dụng cùng bộ lọc node, ứng dụng, mức độ (level) và nhãn (label). Việc phân trang lịch sử cố định cả hai cận `from` và `to` và đọc lại hàng ranh giới trên mỗi trang; nếu lịch sử thay đổi bên dưới con trỏ, Console sẽ nhắc bạn làm mới thay vì bỏ sót hoặc lặp lại mục ghi. Thao tác xóa bộ lọc vẫn giữ nguyên các tham số URL của dự án và stack đang chọn. Phần tìm kiếm ứng dụng, node và nội dung thông điệp vẫn luôn hiển thị. Nút **Filters** mở rộng phần nhãn, mức độ, khoảng thời gian và lệnh CLI có thể sao chép; bộ đếm của nó hiển thị số nhóm bộ lọc nâng cao đang kích hoạt ngay cả khi bảng này đang thu gọn. Thu gọn bảng này không làm đặt lại truy vấn. Các thông điệp chiếm một dòng riêng trên màn hình hẹp và có thể mở rộng bằng phím Enter, Space hoặc con trỏ, bao gồm cả các mục không có metadata có cấu trúc. Màu chữ và màu mức độ nghiêm trọng tuân theo giao diện sáng hoặc tối đang dùng.
Tìm kiếm khớp chính xác chuỗi văn bản nguyên văn của thông điệp trong các bản ghi đã lưu. Bộ lọc mức độ khớp chính xác từng mức độ được chọn ở cả chế độ xem trực tiếp và lịch sử. Chọn `unknown` để tìm các thông điệp mà nguồn phát không cung cấp mức độ nghiêm trọng có thể nhận diện được. Để chọn tương tự trên một node từ xa, hãy dùng `omnitron logs <app> --node <node> --level unknown`. Bộ lọc CLI theo thứ hạng như `--level warn` cũng bao gồm cả các mức độ nghiêm trọng cao hơn. Mở rộng một hàng để kiểm tra node nguồn, metadata có cấu trúc và—khi có `traceId`—nhảy thẳng tới trace phân tán đó trong **Traces** mà không làm mất các bộ lọc nhật ký của bạn.

Nút sao chép cung cấp lệnh `omnitron logs '<project>/<stack>/<app>' --node '<id>' -n 100` cho phạm vi ứng dụng/node đang chọn. Các bộ lọc tìm kiếm, mức độ và thời gian không nằm trong lệnh cơ bản đó; tùy chọn `--grep` của CLI là một biểu thức chính quy (regular expression). Dùng **Clear filters** để xóa các bộ lọc nhật ký đang hoạt động mà không làm mất workspace đang chọn.

Quản trị viên có vai trò bao gồm `OmnitronTelemetry.previewReset` và `OmnitronTelemetry.resetHistory` cũng sẽ thấy nút **Reset history** trên **Logs**. Bước xác nhận sử dụng `ReviewDialog` của Prism với cụm từ xác nhận phải nhập tay (`RESET LOGS` hoặc `RESET BOTH`) và cung cấp nút **Check audit record** nếu phản hồi xác nhận bị thất lạc, tương ứng với [`omnitron telemetry reset`](./cli.md#telemetry-reset).

### Chỉ số {#metrics}

**Metrics** sử dụng biểu đồ Prism cho CPU và bộ nhớ thường trú (resident memory), với các khung thời gian 5 phút, 15 phút và 1 giờ. Các bucket tương ứng là giá trị trung bình trong 10 giây, 30 giây và 1 phút. Nhãn thời gian dùng múi giờ cục bộ của trình duyệt; giá trị byte dùng đơn vị nhị phân (KiB, MiB, GiB). CPU không bị giới hạn trần ở 100%.

Trong system workspace, các thẻ tóm tắt các tiến trình của controller. Trong một dự án, chúng thống kê các ứng dụng thuộc các stack đã chọn, sử dụng cùng danh mục kiểm kê như **Applications**. Dữ liệu lịch sử bảo toàn danh tính của chỉ số, ứng dụng và node báo cáo. Các alias của stack từ xa được phân giải từ thông tin triển khai stack và node registry; một ứng dụng trùng tên trên máy khác sẽ không bị tính gộp vào. Tổng mức của ứng dụng là chế độ mặc định; các đường biểu diễn tiến trình con là tùy chọn bật thêm và không được cộng vào tổng của tiến trình cha.

- Chọn một chip chuỗi dữ liệu bằng con trỏ hoặc bàn phím để ẩn/hiện nó, và so sánh trực tiếp các nguồn CPU và bộ nhớ đã gắn nhãn (bao gồm cả các số liệu thu gọn dễ tiếp cận trên màn hình di động).
- **Data** mở bảng có thể cuộn bằng bàn phím hiển thị giá trị mới nhất, trung bình, đỉnh, số lượng mẫu và thời điểm lấy mẫu cuối cùng. Giá trị trung bình và đỉnh phản ánh các bucket được trả về, không phải cực trị ở mức sự kiện thô.
- Các bucket bị thiếu sẽ làm ngắt đoạn đường biểu đồ. Một khung thời gian trống và một truy vấn thất bại có trạng thái khác nhau; các lần làm mới thất bại vẫn giữ lại biểu đồ trước đó kèm theo cảnh báo hiển thị rõ ràng. Chẩn đoán lưu trữ cũng tách biệt việc chủ động tiết lưu lưu trữ khi chịu áp lực dung lượng đĩa (`sampledOut`, hiển thị trong chi tiết trạng thái mà không có cảnh báo) khỏi tình trạng mất dữ liệu do tràn bộ đệm (`droppedSamples`).
- **Live** điều khiển chu kỳ poll 10 giây. Nút làm mới thủ công vẫn luôn khả dụng. Khi thay đổi phạm vi hoặc khung thời gian, lựa chọn đó sẽ được tải một lần ngay cả khi Live đang tạm dừng.
- Việc tiếp nhận nhật ký áp dụng rõ ràng trên toàn phạm vi daemon. Bảng tùy chọn **Log store** hiển thị số đếm tích lũy cho tất cả các dự án, độc lập với khung thời gian đang chọn. Tác vụ quét kho lưu trữ chỉ chạy khi bảng được mở rộng, tự động tối đa mỗi phút một lần.
- Quản trị viên có quyền `OmnitronTelemetry.previewReset` và `OmnitronTelemetry.resetHistory` có thể mở **Reset history** từ **Metrics** để xem trước và xóa bớt lịch sử chỉ số của controller (nhập `RESET METRICS` hoặc `RESET BOTH` trong `ReviewDialog`), kèm theo **Check audit record** khả dụng nếu không rõ kết quả phản hồi.

Sử dụng [Trình tạo bảng điều khiển](#dashboard-builder) trong bất kỳ workspace nào để sắp xếp các bảng hiển thị. **Metrics** và **Dashboard Builder** dùng chung một trình đọc lịch sử duy nhất, do đó việc thay đổi khoảng thời gian sẽ không tải lại danh mục tiến trình, số lượng nhật ký hay trạng thái lưu trữ.

### Cấu trúc liên kết {#topology}

Thao tác **Workspace** mở [trình chỉnh sửa mục tiêu](./topology.md): các bản nháp có phiên bản, xác thực vị trí đặt (placement), bảng **Replica capacity** (kèm **Add replicas to draft** khi stack có khai báo `capacity`), bằng chứng kết nối và phê duyệt có rà soát. Các mục tiêu đã được chấp nhận tách biệt với cấu hình triển khai và khởi động lại; các tác vụ di chuyển runtime (runtime migration) không được thực hiện bởi trình chỉnh sửa này.

`/topology` là sơ đồ triển khai được dựng từ `OmnitronProject.listStacks`, `OmnitronProject.getTopology`, `OmnitronProject.getTopologyInventory`, `OmnitronDaemon.list` / `status` và `OmnitronInfra.listContainers`. Sơ đồ hiển thị các máy, ứng dụng, dịch vụ đã cấp phát và gateway của stack đang chọn. Các cạnh biểu diễn quyền sở hữu/phụ thuộc dịch vụ đã khai báo, không phải lưu lượng mạng quan sát được. Kết quả đọc không đầy đủ sẽ được gắn nhãn rõ ràng.

Đồ thị mở ở tỷ lệ dễ đọc (100% khi vừa một thẻ), thay vì thu nhỏ mọi triển khai vào vừa khung cửa sổ. Các thẻ Prism gọn nhẹ hiển thị tên, trạng thái và các thông số chính; danh sách tiến trình, mã định danh image và cấu hình đầy đủ nằm trong bảng kiểm tra (inspector). Đồ thị phụ thuộc sử dụng các làn consumer/provider với rãnh định tuyến rõ ràng; trên màn hình hẹp, chúng chuyển thành một cột. Đồ thị không có bằng chứng phụ thuộc sử dụng lưới gọn. Bảng kiểm tra Connections giải thích bằng chứng cho từng liên kết.

Thanh công cụ cung cấp tìm kiếm node, chế độ xem đồ thị và danh sách, thu phóng, khóa vị trí, toàn màn hình và làm mới. **Fit graph** hiển thị toàn bộ các node. Nhấp vào tỷ lệ phần trăm để quay lại mức thu phóng dễ đọc. Kéo vùng vẽ (canvas) để di chuyển khung nhìn, chụm tay để thu phóng, hoặc giữ Ctrl/Command khi cuộn chuột để thu phóng. Khi vùng vẽ đang được focus, các phím mũi tên dùng để di chuyển khung nhìn, `+` và `-` để thu phóng, `0` để căn vừa đồ thị và `1` để khôi phục chế độ xem dễ đọc. Bản đồ thu nhỏ (minimap) có phần lề bao quanh khung nhìn của nó và xuất hiện khi vùng vẽ có đủ không gian, kể cả khi bảng kiểm tra đang mở.

Kéo một thẻ để thay đổi vị trí của nó. Thẻ đang được focus có thể di chuyển bằng các phím mũi tên. Giữ Shift để di chuyển bước xa hơn. **Lock node positions** ngăn ngừa việc dịch chuyển ngoài ý muốn. Các vị trí đã sắp xếp được lưu bền vững qua các lần poll và tải lại trang trong trình duyệt này cho dự án và stack đang chọn. **Arrange nodes** xóa các vị trí đó và khôi phục bố cục thích ứng. Việc tìm kiếm hoặc chọn một node sẽ đưa nó vào tầm nhìn ở tỷ lệ dễ đọc. Di chuyển một thẻ chỉ thay đổi vị trí của nó trên bản đồ.

Các liên kết đã khai báo sử dụng các cổng riêng biệt và uốn vòng qua các thẻ nằm chen giữa. Các phụ thuộc dùng chung sử dụng các đường dẫn tách biệt. Kết nối giữa các thẻ trong cùng một cột tận dụng khoảng trống bên cạnh chúng. Vùng vẽ rộng đặt các nhóm triển khai cạnh nhau. Màn hình hẹp hiển thị một cột. Chọn một node để làm nổi bật các liên kết trực tiếp của nó hoặc chọn **Focus links** để cô lập chúng. Mở **Connections** để xem bằng chứng đã ghi nhận. Nếu một thẻ che khuất tuyến kết nối, mối quan hệ của nó vẫn khả dụng trong danh sách này.

Việc chọn một node sẽ mở bảng kiểm tra bên cạnh đồ thị trên cửa sổ rộng và dạng modal sheet trên cửa sổ hẹp. Các tab Prism cung cấp các mục khả dụng gồm tổng quan, kết nối, cấu hình, chỉ số và nhật ký. Lịch sử CPU/bộ nhớ cho ứng dụng cục bộ lấy từ dịch vụ metrics, không phải từ mẫu dữ liệu giả lập khi mở ngăn kéo (drawer). Các số liệu được cập nhật theo chu kỳ poll; thay đổi phạm vi sẽ xóa lựa chọn cũ. Dung lượng host chưa xác định sẽ không được hiển thị dưới dạng đồng hồ đo. Các điều khiển vòng đời cục bộ tuân theo quyền của Console; ứng dụng từ xa vẫn được quản lý thông qua stack sở hữu nó.

### Container {#containers}

`/containers` trong workspace Omnitron hiển thị danh mục kiểm kê Docker của controller này, bao gồm các container thuộc control-plane và các container chưa được gán. Trong một dự án, **All stacks** hiển thị các container cục bộ thuộc sở hữu của dự án đó và liên kết tới các stack từ xa của nó. Việc chọn một stack cục bộ sẽ thu hẹp bảng theo các nhãn sở hữu đã đăng ký của stack đó. **Local total** đếm số hàng trong phạm vi đó.

Khi chọn một stack từ xa hoặc stack cụm (cluster), trang sẽ hiển thị hạ tầng ở chế độ chỉ đọc được nhóm theo node, với cùng các quan sát như trên trang chi tiết stack. Mỗi hàng khả dụng hiển thị dịch vụ và container, kèm theo cổng được báo cáo, vòng đời, tình trạng sức khỏe (health) và cấu hình thiết lập. Một node có thể báo cáo danh mục kiểm kê rỗng. Danh mục kiểm kê không khả dụng sẽ hiển thị phạm vi bao phủ và mọi lý do được báo cáo. Mở rộng **Configured services** để kiểm tra các khai báo có trạng thái runtime chưa được quan sát thấy.

Khi truy cập trực tiếp, trang sẽ tải các vị trí stack còn thiếu thông qua kho lưu trữ dự án dùng chung. Các vị trí chưa rõ sẽ hiển thị trạng thái đang tải; các lần đọc thất bại sẽ giải thích nguyên nhân lỗi và cung cấp tùy chọn Retry (Thử lại). Trang không bao giờ coi metadata stack không khả dụng là bằng chứng cho thấy không có stack từ xa nào tồn tại. Thanh trạng thái đảm nhận việc làm mới liên tục và các tiến trình đọc đồng thời sẽ dùng chung một yêu cầu.

Danh mục kiểm kê hiển thị trạng thái quan sát được, image, tình trạng sức khỏe, các cổng đã publish và phạm vi. Trạng thái **Not reported** không đồng nghĩa với tình trạng khỏe mạnh, và **Not ready** kiểm tra probe container gốc mới nhất (`probeIssue`) độc lập với trạng thái sức khỏe tổng hợp của Docker. Mở **Check space** để kiểm tra dung lượng dự phòng của volume trên host, giới hạn ghi MinIO (kèm cơ chế bảo vệ chống snapshot hết hạn để các ước lượng cũ không bị tái sử dụng) và các lượt đặt trước lưu trữ theo lô (storage batch reservation) đang hoạt động hoặc tạm dừng. Có thể xem nhật ký trực tiếp từ từng hàng. Các thao tác khởi động, dừng, xóa và tải nhật ký gắn chặt từng thay đổi với Docker ID chính xác của container đang xem xét (`expectedContainerId`), hiển thị tiến trình trên container bị ảnh hưởng, đối soát các phản hồi chưa được xác nhận qua các lần làm mới và ngăn chặn các thao tác trùng lặp đồng thời để một cú nhấp cũ không thể tác động lên container đã được tạo lại. Sau một yêu cầu vòng đời, Console sẽ làm mới danh mục kiểm kê quan sát được trước khi cho phép thực hiện thao tác khác. Lỗi quá thời gian chờ (timeout) hoặc ngắt kết nối RPC đồng nghĩa với việc không có xác nhận: thao tác có thể đã hoàn tất. Console hiển thị sự không chắc chắn đó và không bao giờ tự động phát lại thao tác thay đổi. Nếu lần làm mới cũng thất bại, bảng vẫn giữ lại danh mục kiểm kê gần nhất kèm một lỗi đọc riêng biệt; hãy kiểm tra trạng thái hiện tại trước khi thử lại. Các lỗi khác giữ nguyên lý do đã báo cáo. Các thao tác vòng đời vẫn tuân thủ vai trò và quyền sở hữu. Chỉ báo **Read only** giải thích các giới hạn của cụm hoặc nền tảng; hãy focus vào nó để xem lý do chi tiết.

### Triển khai {#deployments}

Mở **Deployments** trong không gian làm việc hệ thống để xem các quá trình truyền tải (transfer) và lượt khởi chạy đã được ghi nhận trên các dự án. Chọn một dự án hoặc stack để thu hẹp bảng dữ liệu. Một stack đã ghi nhận có chủ sở hữu xác định sẽ liên kết tới stack của dự án đó. Mở **Stacks** để kiểm tra trạng thái hiện tại của nó, **Releases** để chọn một bản dựng (build), hoặc **Audit** để xem toàn bộ lịch sử sự kiện.

Bảng mặc định hiển thị lượt khởi chạy được ghi nhận gần nhất cho mỗi stack, bao gồm nguồn, tác nhân thực hiện và release khi được ghi nhận. Bảng này không chứng minh trạng thái hiện đang chạy thực tế. Bảng ứng dụng kế thừa (legacy) riêng biệt lưu giữ các bản ghi cũ hơn, nơi các nhãn phiên bản được yêu cầu và trạng thái thành công của chúng không xác lập một lượt triển khai artifact. Đường dẫn thay đổi (mutation path) cũ của bảng này đã bị vô hiệu hóa trong cả RPC lẫn Console; hãy sử dụng quy trình release/stack để triển khai hoặc quay về một release trước đó.

Các quan sát quá trình truyền tải (transfer observation) tuân theo dự án và stack đã chọn, bao gồm cả các cấu hình được nhập vào. Mỗi hàng hiển thị node, ứng dụng, pha cuối cùng và thông điệp chẩn đoán. **Transfer details** hiển thị ID thao tác, thời điểm quan sát và bất kỳ ID release nào. Một quan sát bị cũ hoặc bị gián đoạn sẽ hiển thị rằng trạng thái hoàn tất là chưa xác định. Các controller phiên bản trước có thể trả về các quan sát chưa được quy thuộc, vốn có một danh sách có thể mở rộng riêng biệt. Trang này chỉ yêu cầu các chế độ xem được cấp phép cho người dùng hiện tại. CLI cung cấp cùng các quan sát đó thông qua `omnitron stack progress`.

### Cảnh báo {#alerts}

Mở **Alerts** trên thanh điều hướng toàn cục để xem cảnh báo trên tất cả các không gian làm việc. Khi thanh trạng thái hiển thị số lượng cảnh báo đang kích hoạt, hãy chọn vào đó để đi thẳng tới **Active Alerts** tại `/alerts#firing`. Thao tác này cũng hoạt động từ bên trong một không gian làm việc dự án. Liên kết trên thanh trạng thái yêu cầu quyền đọc tóm tắt cảnh báo, các cảnh báo đang kích hoạt và các quy tắc cảnh báo.

Thông báo trên màn hình (desktop) và âm thanh sử dụng quyền đọc cảnh báo đang kích hoạt. Lần đọc thành công đầu tiên sẽ ghi nhận những gì đang kích hoạt sẵn. Các cảnh báo tiếp theo có mức độ nghiêm trọng từ mức đã chọn trong **Settings** trở lên có thể thông báo cho bạn từ bất kỳ trang nào, kể cả khi tab đang chạy nền. Việc thu hồi quyền truy cập hoặc đăng xuất sẽ hủy bỏ các lượt đọc đang chờ xử lý. Một phiên mới được cấp quyền sẽ bắt đầu với danh sách cảnh báo đang kích hoạt riêng của nó.

Danh sách đang kích hoạt hiển thị tối đa 100 cảnh báo đang kích hoạt gần nhất, kèm theo mức độ nghiêm trọng, thông điệp và thời điểm kích hoạt. Một cảnh báo đã được xác nhận vẫn nằm trong danh sách cho đến khi được giải quyết. Nếu các cảnh báo được xóa trước khi bạn mở liên kết, mục này sẽ hiển thị rằng không có cảnh báo nào đang hoạt động. Việc xác nhận cảnh báo và chỉnh sửa quy tắc của cảnh báo đều yêu cầu quyền tương ứng; các thao tác cập nhật và xóa quy tắc truyền theo `expectedRevision` theo cơ chế lạc quan để các chỉnh sửa đồng thời thất bại một cách rõ ràng thay vì âm thầm ghi đè lên nhau.

Ngăn kéo **Notifications** hợp nhất (được xây dựng bằng `NotificationCenter` của Prism) kết hợp thông báo cảnh báo và thông báo luồng trong cùng một nguồn cấp dữ liệu và đồng bộ hóa trạng thái đã đọc riêng tư theo từng tài khoản giữa các tab thông qua `OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead` và sự kiện đẩy `daemon.inbox_changed`. Các hộp thoại xem xét sử dụng `ReviewDialog` của Prism để tiêu đề và các hành động xác nhận luôn nằm trong tầm nhìn khi cuộn qua các danh sách kiểm kê dài.

### Các pipeline {#pipelines}

Mở **Pipelines** để chỉnh sửa các định nghĩa và **Runs** để kiểm tra từng bước của một lượt chạy đã ghi nhận. Không gian làm việc đang chọn sẽ lọc các định nghĩa theo mục tiêu hiện tại của chúng và lọc các lượt chạy theo mục tiêu đã lưu tại thời điểm tiếp nhận; bạn có thể tìm kiếm trực tiếp các lượt chạy và kiểm tra tên tự động hóa gốc của từng lượt chạy cùng với phạm vi mục tiêu của nó. Một định nghĩa có mục tiêu ở nhiều stack sẽ xuất hiện trong từng không gian làm việc khớp. Một biên nhận kế thừa chỉ có thông tin dự án sẽ xuất hiện dưới mục **All stacks** của dự án đó. Từ một lượt chạy bị gián đoạn, hãy sử dụng **Inspect remote receipts** để kiểm tra mục tiêu hoặc **Continue remaining steps** để tiếp tục phần công việc đã được xem xét.

### Truy vết phân tán {#traces}

`/traces` là trình xem dấu vết phân tán ở phạm vi hệ thống, được hỗ trợ bởi `OmnitronTraces.queryTraces`, `OmnitronTraces.getTrace` và `OmnitronTraces.getServiceMap`. Việc điều hướng từ `traceId` của một mục nhật ký sẽ mở và tải trực tiếp các trace khớp trong một truy vấn duy nhất mà vẫn giữ nguyên ngữ cảnh điều hướng. Cả hai RPC lấy danh sách và bản đồ dịch vụ đều chạy song song qua `Promise.allSettled` theo chu kỳ thăm dò 15 giây (kèm tùy chọn làm mới thủ công bằng nút trên thanh công cụ hoặc phím `R`), nhờ đó lỗi ở một endpoint sẽ hiển thị cảnh báo mà không làm trắng khung nhìn còn lại.

Lọc danh sách trace gần đây (tối đa 50 trace khớp, phân trang qua `AdminDataTable`) theo **Service**, **Operation** và **Min duration (ms)**, hoặc đặt lại toàn bộ bộ lọc chỉ với một cú nhấp chuột. Mở rộng một hàng trace sẽ mở hệ thống phân cấp **SpanWaterfall**, hiển thị dịch vụ, thao tác, thanh dòng thời gian tương đối, thời lượng và nhãn trạng thái `ok` / `error` của từng span. Bên cạnh danh sách, **Service Map** thống kê số lượng cuộc gọi từ nguồn tới đích, độ trễ trung bình và tỷ lệ phần trăm lỗi (được tô sáng khi tỷ lệ lỗi vượt quá 5%).

### Các node {#nodes}

`/nodes` — danh sách kiểm kê các node trong cụm máy chủ. Đối với mỗi node:
- Trạng thái, tên máy chủ (hostname), dấu thời gian nhìn thấy lần cuối.
- Thanh thời gian hoạt động (90 ngày với các đoạn màu xanh lục/vàng/đỏ — được cung cấp bởi `getUptimeBar`).
- Thời điểm kiểm tra sức khỏe được ghi nhận gần nhất được làm mới cùng trạng thái node, độc lập với quá trình tổng hợp lịch sử chậm hơn. Khi việc đọc dữ liệu lịch sử không khả dụng, hệ thống sẽ giữ lại bằng chứng gần nhất và hiển thị cảnh báo.
- Kiểm tra kết nối SSH.
- Các hành động trên từng node: rút tải (drain), xóa (remove), chỉnh sửa (edit).
- Chỉnh sửa máy chủ, cổng SSH, người dùng hoặc phương thức xác thực của một node sẽ xóa mọi bản nháp thông tin đăng nhập SSH đã nhập và chặn nút **Save** cho đến khi một khóa hoặc mật khẩu trong danh sách được chọn rõ ràng cho đích mới; các khóa được phát hiện không bao giờ được tự động chọn. Đổi tên một node vẫn giữ nguyên thông tin đăng nhập đã lưu của nó. Thay thế một khóa đã mã hóa yêu cầu nhập cụm mật khẩu (passphrase) mới hoặc tích chọn rõ ràng tùy chọn xóa cụm mật khẩu đã lưu. Việc mất quyền truy cập phát hiện khóa chỉ xóa các trường khóa và cụm mật khẩu.
- **Diagnose** báo cáo trạng thái tham gia cụm, các ứng dụng không khỏe mạnh trên node (hết hạn các kiểm tra độ sẵn sàng cũ thay vì hiển thị kết quả đạt trước đó như trạng thái hiện tại) và các thao tác nhận được backend đó quảng bá; các bộ lọc node không khỏe mạnh giữ nguyên tiêu điểm trong khi điều tra chẩn đoán theo phạm vi. Dữ liệu tham gia cụm bị thiếu từ một daemon phiên bản cũ hơn sẽ được hiển thị là chưa xác định.

Trong **Nodes → Managed backend updates**, quản trị viên chọn bản dựng và thứ tự máy chủ. **Stage from controller catalog** phân phối một runtime đã niêm phong tương ứng tới từng máy chủ. Quá trình chuẩn bị trả về một liên kết ngay lập tức và hiển thị tiến độ đánh giá đủ điều kiện. Xem xét ứng viên, chủ sở hữu và mục tiêu khôi phục của từng máy chủ trước khi chọn **Apply reviewed plan**. Người xem có thể mở lại biên nhận để xem phần nào đã hoàn tất và quá trình thực thi dừng lại ở đâu. Xem [bàn giao cụm máy chủ](./backend-handoff.md#upgrade-a-fleet-of-managed-backends) để biết cách chuẩn bị artifact, các lệnh CLI và quy trình khôi phục.

### Sao lưu {#backups}

Mở **Infrastructure → Backups** (`/backups`, phạm vi hệ thống) để kiểm tra mức độ bao phủ sao lưu, các bản ghi lưu trữ và biên nhận thao tác mà không thực thi các thay đổi. Trang này yêu cầu ít nhất một trong các quyền `OmnitronBackups.getBackupStatus`, `OmnitronBackups.listBackups` hoặc `OmnitronBackups.listOperations`. Cả **Backups** (`/backups?tab=archives|operations`) và **Settings** (`/settings?tab=sessions|security|notifications`) đều hỗ trợ URL `?tab=` có thể đánh dấu trang, lịch sử Back/Forward của trình duyệt và cơ chế dự phòng nhận biết quyền hạn; **Settings** tải các phiên đang hoạt động theo nhu cầu. Mỗi tab tải độc lập khi mở với một nút **Refresh** thủ công và ẩn các hàng trước đó nếu lượt đọc thất bại:

- **Coverage** (`getBackupStatus`): cảnh báo tạm dừng tiếp nhận hoặc thao tác chưa được xác nhận, các lịch trình đã cấu hình (lần chạy tiếp theo, kết quả lần đạt gần nhất, số lượt thất bại, số lượng bị bỏ qua và bị loại trừ), các mục loại trừ theo lịch trình và phạm vi bao phủ theo từng stack.
- **Archives** (`listBackups`): bảng có thể tìm kiếm theo nguồn gốc, cơ sở dữ liệu, bucket hoặc ID bản lưu trữ kèm ngày giờ UTC và kích thước, ghi chú rõ ràng các nguồn gốc chưa được ghi nhận từ phiên bản cũ và phạm vi nội dung đối tượng (object-body).
- **Operations** (`listOperations`): các biên nhận sao lưu/khôi phục đang chờ xử lý và đã được xem xét, bao gồm ID thao tác và các trạng thái `Reviewed · outcome still unknown`.

Các bản ghi lưu trữ và tên lịch trình được hiển thị lấy từ chỉ mục của controller; chúng không xác minh khả năng kết nối tới đích hoặc chứng minh tính sẵn sàng khôi phục. Sử dụng [`omnitron backup`](./cli.md#backups) cho các thao tác thay đổi và khôi phục vận hành.

### Dự án {#projects}

`/projects` là sổ đăng ký dự án ở phạm vi hệ thống, được làm mới mỗi 15 giây khi tab đang hiển thị và được phản chiếu bởi bộ chuyển đổi không gian làm việc trên thanh tiêu đề. Tìm kiếm các dự án đã đăng ký theo tên hoặc đường dẫn; mỗi thẻ hiển thị tên hiển thị và mã định danh sổ đăng ký của dự án, số lượng stack đang hoạt động so với tổng số stack đã đăng ký (tách riêng nguồn cấu hình chính và nguồn cấu hình được nhập vào), đường dẫn thư mục tuyệt đối, các stack đã bật và thời gian đã đăng ký; chọn vào thẻ sẽ mở không gian làm việc của dự án đó. Các chỉnh sửa thông tin đăng ký bảo vệ chống lại các bản xem xét đã cũ khi siêu dữ liệu dự án thay đổi đồng thời.

Các hành động khả dụng tuân theo quyền `OmnitronProject`:

- **Create project** (`reviewProjectCreation` và `createProject`) — khởi tạo khung một dự án mẫu đã được xem xét.
- **Add existing project** (`addProject`) — đăng ký một thư mục kho mã nguồn hiện có chứa cấu hình Omnitron (sau khi xem trước bằng `omnitron init --existing --check`).
- **Import stacks** (`importConfiguration`) — gắn các cấu hình stack trong thư mục con vào dự án đang chọn.
- **Project settings** (`updateProject`) — cập nhật đường dẫn kho mã nguồn đã đăng ký và liệt kê các cấu hình stack đã gắn.
- **Remove registration** (`removeProject`) — hủy đăng ký dự án mà không xóa bất kỳ tệp hoặc tài nguyên được giữ lại nào trên đĩa, đồng thời hiển thị các lý do chặn (bao gồm `runningStacks > 0`) khi việc gỡ bỏ bị chặn.

### Hệ thống {#system}

Mở `/system` để kiểm tra máy chủ đang chạy daemon. **Host** chọn daemon đã kết nối hoặc một node mesh đã đăng ký khi vai trò của bạn cho phép đọc từ xa. Node được chọn và tab chi tiết nằm trong URL. Mỗi kết quả đo xác định host báo cáo, thời gian thu thập và khoảng thời gian thực hiện. **Live** thăm dò năm giây một lần khi tab đang hiển thị. Hãy tạm dừng để so sánh các số liệu hoặc dùng **Refresh system snapshot** để lấy một lần quan sát.

Trong Omnitron 0.4.15, **Inspect storage** mở các chỉ số phần cứng khi host được chọn báo lỗi. Trên tab **Storage**, trạng thái phần cứng và dung lượng hệ thống tệp vẫn hiển thị độc lập với nhau. Bạn có thể thấy có bao nhiêu thành viên mirror đang đồng bộ ngay cả khi hệ thống tệp vẫn còn nhiều dung lượng trống. Xem [Chẩn đoán mirror bị suy giảm](diagnostics.md#host-storage-health).

Controller yêu cầu node được chọn cung cấp bản chụp của chính nó qua mesh đã xác thực. Cả hai đầu đều phải hỗ trợ thao tác đọc này. Nếu một node cũ hơn từ chối thông tin xác thực mesh, trang sẽ nêu tên node và quyền cần kiểm tra. Vai trò viewer có thể chọn một node. Thông tin xác thực của node chỉ có thể trả lời cho chính host của nó.

Tải CPU, bộ nhớ đã cấp phát (committed memory), điểm gắn kết (mount) đầy nhất và thông lượng mạng dùng chung một bản tóm tắt gọn nhẹ. **Overview** bao gồm thời gian hoạt động của host và daemon, bộ nhớ tiến trình, bản build được báo cáo và tải theo từng lõi có thể mở rộng. **Storage** liệt kê tất cả các mount được báo cáo theo mức sử dụng cùng số byte khả dụng. **Network** liệt kê các giao diện mạng ngoài được báo cáo với cả hai họ IP và tốc độ liên kết. Trên các peer đã cập nhật, tốc độ tổng hợp các giao diện mạng ngoài đang hoạt động ngay khi có mẫu dữ liệu. Các peer cũ hơn báo cáo phạm vi lấy mẫu mạng ban đầu của chúng.

Một bản chụp một phần sẽ nêu tên từng bộ thu thập (collector) bị thiếu và lý do. Một peer không khả dụng sẽ giữ lại lần quan sát cuối cùng của riêng nó kèm theo cảnh báo. Việc chuyển đổi host sẽ xóa kết quả đọc trước đó. Một bản chụp cũ hơn 15 giây được đánh dấu là lỗi thời (stale). Đồng hồ từ xa chạy nhanh hơn 15 giây sẽ được báo cáo riêng. CLI và các agent có thể lấy cùng bản chụp đó bằng lệnh `omnitron --json system --node <id>`.

### Trình tạo bảng điều khiển {#dashboard-builder}

Mở `/dashboard-builder`, chọn một bảng điều khiển, sau đó chọn **Edit layout**. **Add panel** cho phép bạn chọn số lượng ứng dụng và tổng tài nguyên, lịch sử CPU hoặc bộ nhớ được lưu giữ, các lỗi và lần khởi động lại, runtime của controller hoặc các cảnh báo đang kích hoạt. Đặt tiêu đề, độ rộng và tên ứng dụng chính xác (tùy chọn). Bảng điều khiển ứng dụng tuân theo dự án và stack đã chọn. Các bảng điều khiển controller xác định rõ phạm vi của chúng.

Sử dụng các tùy chọn của một bảng điều khiển (panel) để chỉnh sửa, di chuyển nó lên trước hoặc ra sau (bao gồm cả thao tác di chuyển trực tiếp bằng bàn phím có bảo vệ xung đột đối với các chỉnh sửa bố cục đồng thời), hoặc xóa nó. Các thao tác này đều hoạt động bằng bàn phím. Các thẻ tự động sắp xếp lại thành một cột duy nhất trên màn hình hẹp. Thao tác **Data** của biểu đồ mở chính xác các quan sát đằng sau nó. Biểu đồ lịch sử sử dụng các mẫu được lưu giữ với dấu thời gian gốc của chúng. Các mẫu bị thiếu sẽ để lại khoảng trống. Nguồn không khả dụng hoặc thiếu quyền sẽ hiển thị trên panel bị ảnh hưởng. Một yêu cầu cảnh báo thất bại không thể bị biến thành số đếm bằng không.

Khi **Live** đang tạm dừng, việc chọn một nguồn dữ liệu hoặc khung thời gian lịch sử khác sẽ đọc dữ liệu đó một lần. **Refresh** yêu cầu một lần quan sát khác.

**Dashboard options → Settings** thay đổi tên, khoảng thời gian làm mới và khung thời gian lịch sử. **New dashboard** bắt đầu một bảng trống. **Duplicate** tạo một bố cục độc lập. **Export layout** và **Import layout** chuyển dữ liệu JSON có phiên bản giữa các trình duyệt. Thao tác nhập sẽ xác thực bố cục và tạo một bảng điều khiển riêng biệt. Các chỉnh sửa bố cục được lưu trong trình duyệt này. Nếu bộ nhớ trình duyệt từ chối ghi, hãy xuất bố cục phiên làm việc trước khi đóng. Tài liệu chứa định nghĩa panel và bộ lọc. Các số đo và quyền hạn đến từ Console tiếp nhận.

### Cài đặt {#settings}

`/settings` sử dụng bốn tab Prism cho tài khoản đã đăng nhập và các tùy chọn cảnh báo cục bộ trên trình duyệt:

- **General** — hiển thị hồ sơ tài khoản hiện tại (tên người dùng, tên hiển thị, vai trò, ID người dùng) cùng với thẻ **Backend runtime** (`BackendRuntimeCard`).
- **Security** — tự đổi mật khẩu được xác thực phía máy khách bằng `consolePasswordError` trước khi gọi `OmnitronAuth.changePassword`.
- **Sessions** — liệt kê các phiên đang hoạt động từ `OmnitronAuth.getActiveSessions`, đánh dấu phiên `current`, thu hồi từng phiên không phải phiên hiện tại qua `OmnitronAuth.signOut` và cung cấp **Revoke All Others** khi có nhiều hơn một phiên khác đang hoạt động.
- **Notifications** — các nút bật/tắt cục bộ trên trình duyệt (`localStorage`) cho thông báo màn hình (yêu cầu quyền `Notification` của trình duyệt khi bật), cảnh báo âm thanh và ngưỡng mức độ nghiêm trọng tối thiểu (`ALERT_SEVERITIES`: `info`, `warning`, `critical`).

Lựa chọn giao diện (**Light**, **Dark**, **Use system theme**) nằm trong menu **Account** ở thanh tiêu đề thay vì một tab riêng trong Cài đặt.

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

Mã thông báo truy cập (access token) được lưu trong `sessionStorage` dưới khóa `omnitron_token` (thông qua `SessionTokenStorage` của Prism). Thao tác đăng xuất sẽ xóa nó và gọi `OmnitronAuth.signOut({ sessionId })`. Các phương thức `signIn`, `validateToken`, `validateSession`, `refreshSession` và `signOut` khai báo quyền truy cập truyền tải ẩn danh. Session ID vẫn là thông tin xác thực dạng bearer; thao tác đăng xuất đã xác thực còn kiểm tra thêm quyền sở hữu.

## RBAC trong giao diện người dùng {#rbac-in-the-ui}

Ứng dụng web sử dụng ba vai trò người dùng của daemon (`viewer`, `operator`, `admin`) thông qua `OmnitronAccess.describe()`. Phản hồi được xây dựng từ các RPC decorator đang hoạt động và các quy tắc phân quyền. Không có ma trận vai trò nào được duy trì độc lập trên trình duyệt.

| Giao diện | Hành vi |
| --- | --- |
| Điều hướng và các trang được bảo vệ | Chỉ hiển thị khi phương thức đọc hỗ trợ được cấp quyền (`/audit` yêu cầu cả `OmnitronAudit.available` và `OmnitronAudit.list`; `/pipelines` của dự án yêu cầu `OmnitronPipelines.listWorkspace`; `/backups` yêu cầu bất kỳ quyền đọc `OmnitronBackups` nào) |
| Các điều khiển thay đổi dữ liệu và hộp thoại | Ẩn khi không có năng lực RPC tương ứng |
| Access | Hiển thị các quyền phương thức của tài khoản hiện tại; các điều khiển tài khoản quản trị viên yêu cầu quyền riêng của chúng |
| Không gian làm việc SSH | Chỉ dành cho quản trị viên, có kiểm tra phiên hoạt động trực tiếp và quyền sở hữu trên mọi thao tác |
| Settings | Tùy chọn tài khoản/phiên hiện tại và đổi mật khẩu |

`useAccess()` và `Can` sử dụng các năng lực `service.method` có kiểu dữ liệu; `AccessBoundary` sử dụng điểm vào xác thực chỉ bảo vệ (guard-only) của Prism. Việc thiếu xác minh hoặc xác minh thất bại sẽ không cấp bất kỳ quyền nào. Daemon thực thi độc lập mọi yêu cầu. Xem [Quyền truy cập Console](./access.md) để biết các giới hạn và điểm mở rộng.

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

Các kênh được xác thực theo `ALL_EVENT_CHANNELS` (`'app.*'`, `'metrics.*'`, `'alert.*'`, `'*'`, v.v. — các tên không xác định trả về `400 Bad Request`), và `unsubscribe()` không nhận tham số vì nó giải phóng đăng ký của peer đang gọi. Console sử dụng hai phương thức truyền tải cho một Netron API. Các lời gọi có kiểu như `OmnitronLogs.queryLogs` và `OmnitronNodes.getKernelRollout` sử dụng truyền tải HTTP dưới đường dẫn `/netron/` (phân biệt giữa lỗi rớt kết nối truyền tải mơ hồ với lỗi đã xác nhận bằng `isLostRpcAcknowledgement` từ `@omnitron-dev/omnitron/dto/services`). Các sự kiện đẩy (push events) sử dụng truyền tải WebSocket tại `/ws`. Trình duyệt xác thực peer Netron của mình và đăng ký qua `OmnitronEvents`.

Ứng dụng web đăng ký thông qua một `DaemonWsClient` duy nhất (`src/netron/ws-client.ts`) để cung cấp dữ liệu cho kho lưu trữ thời gian thực dùng chung. Thanh trạng thái duy trì một đăng ký xuyên suốt Console đã xác thực, bao gồm cả khi truy cập trực tiếp vào Access, Files hoặc Terminal. Các đăng ký của từng trang dùng chung cùng một kết nối; việc rời khỏi một trang không ngắt kết nối của thanh trạng thái.

**Live** có nghĩa là cả xác thực và đăng ký sự kiện đều đã thành công. **Polling** có nghĩa là cơ chế đẩy (push) không khả dụng và việc thăm dò có giới hạn cung cấp các bản cập nhật. Giải phóng đối tượng tiêu thụ cuối cùng sẽ đặt lại trạng thái kết nối ngay lập tức; một trang đã kết nối trước đó không thể để lại chỉ báo Live bị lỗi thời. Thao tác đăng xuất và các phiên bị thu hồi sẽ đóng các đăng ký của chúng. Các quy tắc này áp dụng cho mọi vai trò được ủy quyền.

## Chế độ build / chạy {#build--run-modes}

### Chế độ dev {#dev-mode}

```bash
cd apps/omnitron/webapp
pnpm dev                    # Vite dev server with HMR (port 9810)
```

RPC client sử dụng `baseUrl` tương đối, do đó máy chủ dev Vite đóng vai trò proxy tới daemon cho nó (xem `vite.config.ts`): `/netron/*` → `http://localhost:9801` (HTTP của daemon) và `/ws` → truyền tải Netron WebSocket của daemon trên `:9802`. Daemon phải đang chạy sẵn (`omnitron up`).

Máy chủ dev được đặt có chủ đích tại `9810`, nằm ngoài dải `9800`–`9803`. Trước đây nó từng yêu cầu cổng `9802` — cổng WebSocket của daemon — nên không thể khởi động trong khi daemon mà nó cần giao tiếp đang chạy, và proxy `/ws` của chính nó lại trỏ ngược về chính nó. Hãy đăng nhập bằng cùng tài khoản bạn dùng cho bản build production — bản di trú `001_initial_schema` khởi tạo sẵn một người dùng `admin` duy nhất với mật khẩu `admin` trong lần đầu khởi động daemon, và mật khẩu này phải được thay đổi qua Settings → Security trước khi mở truy cập ra bên ngoài. Quá trình khởi động Console lùi về loopback trong khi tài khoản mặc định này vẫn đang được sử dụng. Một master sẽ từ chối đăng ký TCP/HTTP/WebSocket công khai cho đến khi bước kiểm tra thông tin xác thực xác nhận mật khẩu mặc định không còn được chấp nhận; nếu bước kiểm tra không khả dụng thì việc công khai cũng bị từ chối.

### Bản build production {#production-build}

```bash
cd apps/omnitron/webapp
pnpm build                  # Xec checks, bundles, stamps and publishes to dist/
```

Gói đã biên dịch được xuất ra tại `webapp/dist/`. Nó **không** được daemon phục vụ trực tiếp — `omnitron webapp start` khởi chạy một container `omnitron-nginx` gắn kết `dist/`, phục vụ trên `:9800`, và cấu hình reverse-proxy `/netron/*` tới trình lắng nghe HTTP của daemon (`:9801`) và `/ws` tới truyền tải WebSocket của nó (`:9802`).

Một container nginx đang chạy có thể đọc trực tiếp thư mục này. Để xác thực trong khi Console đang phục vụ lưu lượng, hãy sử dụng [bản build cô lập](#publishing-console-updates) từ thư mục gốc của kho lưu trữ Omni. Thư mục đầu ra phải là thư mục mới.

```bash
pnpm exec xec build-console --out-dir /absolute/path/to/candidate
```

Hãy kích hoạt đồng thời backend và frontend khi một thay đổi bổ sung các dịch vụ RPC. `OmnitronAccess` và `OmnitronTerminal` được đăng ký trong quá trình khởi động master; việc chỉ sao chép tài nguyên trình duyệt không thể kích hoạt chúng. Lên kế hoạch khởi động lại daemon xung quanh các khối lượng công việc được giám sát, xác minh các dịch vụ mới qua CLI, sau đó chuyển đổi tài nguyên được phục vụ. Giữ lại frontend trước đó để có thể khôi phục (rollback).

Trước khi khởi động lại, hãy ghi nhận trạng thái của từng ứng dụng và trạng thái tiến trình con, không chỉ số lượng đang trực tuyến tổng hợp. Kiểm tra xem các tệp thực thi native vẫn còn tồn tại, đồ thị phụ thuộc đã cài đặt phân giải đúng thực thể Titan dự định, và các bước kiểm tra runtime bất biến đều đạt. Các tiến trình chạy lâu có thể vẫn hoạt động bình thường sau khi các phụ thuộc trên đĩa của chúng đã trở nên không tương thích với một lần khởi động mới.

Lưu giữ lại backend, frontend, cấu hình, bản chụp cơ sở dữ liệu nhất quán, các tệp khóa (lockfile) và các tạo phẩm phụ thuộc thực tế trước đó. Chỉ riêng một bản sửa đổi mã nguồn hay một bản kê khai mã băm không thể tái tạo lại một runtime liên kết phát triển chưa được lưu trữ. Không thay thế mã băm toàn vẹn cũ của một thử nghiệm để tiếp nhận các phụ thuộc mới; hãy đăng ký một phần tiếp nối riêng biệt và giữ lại các kết quả trước đó của nó.

Sau khi kích hoạt, hãy xác minh các quyền hiệu lực bằng `omnitron access show`, so sánh mọi tiến trình đang chạy trước đó với mốc cơ sở, và kiểm tra tình trạng sức khỏe của ứng dụng bên cạnh trạng thái tiến trình. Kiểm thử các góc nhìn của admin, operator và viewer, thao tác thu hồi phiên và một kết nối SSH được xác minh độc lập. Xác minh rằng các thay đổi về độ tin cậy (trust) và các sự kiện vòng đời terminal xuất hiện trong Audit. Xóa các tài khoản kiểm thử tạm thời và đóng các shell kiểm thử sau khi xác minh.

### Mở ứng dụng web {#open-the-webapp}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron webapp build` | Biên dịch gói (`vite build` → `dist/`) |
| `omnitron webapp start [-f]` | Khởi chạy container `omnitron-nginx` phục vụ tệp tĩnh + gateway (`-f`/`--force` tạo lại container) |
| `omnitron webapp stop` | Dừng và xóa container nginx |
| `omnitron webapp status` | Báo cáo xem container console có đang chạy / khỏe mạnh hay không |
| `omnitron webapp open` | Mở ứng dụng web đang chạy trong trình duyệt hệ thống (tự động khởi chạy trước nếu đang dừng) |

Tất cả các lệnh vòng đời của Console đều hỗ trợ `--json` với một kết quả có cấu trúc và không kèm văn bản tiến trình. Một bước tiếp theo bị lỗi sau khi khởi động thành công được báo cáo là `outcome: "applied"`, thay vì ngụ ý rằng Console đã bị dừng trở lại. Dùng `omnitron --json webapp status` để kiểm tra trạng thái container quan sát được; xem [Đầu ra CLI và kết quả vòng đời](./cli.md#webapp-console-ui).

## Bộ chuyển đổi dự án {#project-switcher}

Phần tiêu đề đầu trang hiển thị không gian làm việc được đặt tên theo URL hiện tại. Sử dụng menu không gian làm việc để truy cập lại một dự án. Mở liên kết đến một dự án khác sẽ đưa bạn đến chủ sở hữu của tài nguyên đó, ngay cả khi mở trong tab mới. Nút Quay lại của trình duyệt sẽ đưa bạn về địa chỉ trước đó cùng bộ lọc stack của nó.

## Dữ liệu trống và không khả dụng {#empty--error-states}

Một danh mục kiểm kê đã hoàn tất với không có mục nào sẽ hiển thị trạng thái trống. Lỗi đọc ban đầu sẽ hiển thị thông báo lỗi kèm hành động thử lại. Khi lần làm mới thất bại sau một lần thành công trước đó, các trang giữ lại kết quả quan sát gần nhất sẽ gắn nhãn dữ liệu đó là đã cũ (stale). Việc bị từ chối quyền truy cập sẽ xóa các giá trị đọc được bảo vệ trong chế độ xem bị ảnh hưởng. Phản hồi đến muộn từ chế độ xem trước đó không thể điền lại dữ liệu vào đó. Hãy kiểm tra không gian làm việc hiện tại và quyền hạn trước khi thử lại.

## Đặc tính hiệu năng {#performance-characteristics}

- **Tách mã (Code-splitting)** — mỗi trang đều được tải lười bằng `React.lazy`.
- **HMR** — Vite + SWC; cập nhật tức thì trong môi trường phát triển.
- **Thăm dò định kỳ + đẩy sự kiện (Polling + push)** — các trang thăm dò daemon theo chu kỳ và store thời gian thực `zustand` dùng chung sẽ áp dụng các sự kiện được đẩy xuống; không sử dụng tầng bộ nhớ đệm TanStack/React Query. `usePolledResource` và `usePollingEffect` gắn kết việc thăm dò trong `useLayoutEffect` (chỉ cập nhật các tham chiếu callback sau khi quá trình render đã được commit) để React `<Suspense>` ngắt kết nối các bộ định thời và tạm dừng việc đọc nền khi một chế độ xem bị tạm ngừng hoặc bị ẩn, đồng thời các trình đọc danh mục đã gắn kết vẫn khả dụng trong các lần thăm dò ở pha layout.
- **WebSocket** cho các thuê bao `OmnitronEvents` — một socket `DaemonWsClient` cho mỗi tab.

## Thêm trang mới {#adding-a-new-page}

1. Đặt trang dưới `src/pages/` và đăng ký route tải lười của nó trong `src/routes/index.tsx`.
2. Khai báo phạm vi hệ thống hoặc dự án của trang, các quyền RPC bắt buộc và hỗ trợ bộ lọc stack trong `src/routes/navigation.tsx`. Thanh bên, bảng lệnh (command palette) và bộ bảo vệ route (route guard) đều đọc cùng một định nghĩa này. Sử dụng trình tạo URL không gian làm việc dùng chung cho các liên kết đến tài nguyên.
3. Đọc dữ liệu thông qua dịch vụ Netron đã định kiểu trong `src/netron/client.ts`. Tái sử dụng danh mục dùng chung cho dữ liệu dự án và `usePolledResource` cho các giá trị đọc được làm mới độc lập.
4. Kiểm thử việc truy cập trực tiếp qua URL, thay đổi không gian làm việc và vai trò có quyền tối thiểu có thể sử dụng trang.

## Các mẫu thiết kế cần tránh {#anti-patterns}

- **Lưu trữ bí mật trong `localStorage`.** Chỉ sử dụng cho token xác thực; đối với các bí mật thực sự, `OmnitronSecrets` của daemon mới là nơi phù hợp.
- **Thăm dò định kỳ thay vì đăng ký nhận sự kiện.** Khi `OmnitronEvents` đã phát ra thay đổi, hãy sử dụng nó — điều này giúp tiết kiệm cho daemon rất nhiều lượt khứ hồi RPC.
- **Bỏ qua `AuthGuard`.** Mọi route được bảo vệ phải nằm bên dưới wrapper `<AuthGuard>`; việc kiểm tra xác thực tùy biến theo từng trang dễ gây sai lệch theo thời gian.
- **Gọi trực tiếp daemon bằng `fetch`.** Hãy sử dụng các proxy dịch vụ đã định kiểu từ `src/netron/client.ts` — chúng mang theo bearer token và cung cấp cho bạn kiểu dữ liệu đầu-cuối (end-to-end) từ các DTO của daemon.

## Quản trị SSH và vai trò {#ssh-and-role-administration}

[Không gian làm việc SSH](./terminal.md) cung cấp các tab terminal độc lập, chế độ xem chia đôi, tìm kiếm, xem lại nội dung dán và vòng đời CLI/backend dùng chung thông qua Xec. Thành phần này được tải lười và duy trì trạng thái gắn kết xuyên suốt quá trình điều hướng sau lần sử dụng đầu tiên.

[Quyền truy cập](./access.md) hiển thị chính sách của daemon đang chạy cho mọi vai trò người dùng. Quản trị viên có thể tạo tài khoản, thay đổi vai trò và thu hồi phiên. Các thay đổi tài khoản và các dòng nhật ký kiểm toán tương ứng được commit cùng nhau; các truy vấn danh bạ tài khoản không bao giờ trả về giá trị băm mật khẩu hoặc bí mật xác thực hai yếu tố.

## Điều hướng gọn nhẹ và cuộn trang {#compact-navigation-and-scrolling}

Các trang của Console sử dụng một chuỗi đường dẫn điều hướng (breadcrumb) duy nhất để xác định vị trí và điều hướng. Một tiêu đề cấp một ẩn và tiêu đề tab trình duyệt giữ lại tên trang nhằm đảm bảo khả năng truy cập (accessibility). Các mục đường dẫn cha sử dụng định tuyến phía client, vì vậy việc điều hướng giữa các phần vẫn giữ nguyên các không gian làm việc đã gắn kết và các phiên SSH của chúng. Các hành động của trang nằm cạnh chuỗi breadcrumb; các tiêu đề nội dung vẫn định danh cho các thẻ và tiểu mục.

Mục thanh bên đang hoạt động xác định phần sở hữu tài nguyên đang mở. Các mục breadcrumb cha liên kết đến các danh mục mà người vận hành có quyền đọc. Nút Quay lại của trình duyệt khôi phục trang nguồn với không gian làm việc và bộ lọc ban đầu của nó.

Khung ứng dụng chiếm toàn bộ khung nhìn khả dụng. Phần đầu trang, thanh điều hướng và thanh trạng thái luôn nằm gọn trong cửa sổ, trong khi các trang thông thường cuộn trong vùng nội dung chính. Các khung SSH và canvas sơ đồ cấu trúc (topology) tự quản lý việc cuộn bên trong của chúng. Thanh trạng thái sẽ ẩn dần các chi tiết thứ cấp trên màn hình hẹp nhưng vẫn giữ lại trạng thái kết nối và tình trạng ứng dụng. Các token giao diện Prism cung cấp màu nền, văn bản, con trỏ và vùng chọn cho terminal.


### Phản hồi cho các thao tác {#feedback-for-operations}

Tác vụ do người dùng kích hoạt phản hồi ngay lập tức tại điểm thực hiện hành động. Thành phần `OperationStatus` dùng chung của Console hiển thị tên thao tác, ngữ cảnh liên quan và thời gian chờ đã trôi qua; các nút tải (loading button) của MUI ngăn chặn việc gửi lặp lại. Sau mười giây, trạng thái sẽ nêu rõ rằng hệ thống vẫn đang chờ xác nhận. Đây là các chỉ báo chờ, không phải ước tính tiến độ. Trình đọc màn hình nhận trạng thái thao tác mà không cần đọc cập nhật mỗi giây; tùy chọn giảm chuyển động (reduced-motion) cũng được tôn trọng.

Kết nối/đóng SSH, mở và lưu tệp, điều khiển truyền tải, thay đổi tài khoản và vai trò, nhập stack, đọc/lập kế hoạch/thay đổi topology, lưu định nghĩa tự động hóa, dọn dẹp bản phát hành và làm mới node thủ công đều sử dụng cơ chế phản hồi này. Lỗi được giữ lại trong hộp thoại hoặc không gian làm việc nơi thao tác được yêu cầu. Các thao tác thay đổi dữ liệu (mutation) không được tự động thử lại. Tình trạng hết thời gian chờ yêu cầu (timeout) không được mô tả như bằng chứng cho thấy thao tác từ xa đã thất bại hoặc bị hủy.

Trong quá trình làm mới nền, chế độ xem được cấp quyền hiện tại có thể giữ lại giá trị đọc thành công gần nhất. Lệnh làm mới chủ động hiển thị trạng thái chờ riêng của nó. Các quá trình truyền tải giữ nguyên tiến độ theo byte/tệp từ daemon; một lượt tải lên đang chờ xuất bản không đồng nghĩa với việc đã hoàn tất chỉ vì toàn bộ byte đã được truyền xong.

Quy ước thiết kế cho mọi hành động mới đều giống nhau: ghi nhận ngay lập tức, trạng thái chờ trung thực, kết quả đã xác nhận hoặc lỗi có thể xử lý được, và chi tiết khi có yêu cầu. Giữ phản hồi chính bên cạnh điều khiển khởi tạo; tránh các biểu ngữ và hộp thoại trùng lặp. Trạng thái hoàn tất không xác định là một trạng thái riêng biệt, không bao giờ là thành công hay một tỷ lệ phần trăm bịa đặt. Tiêu điểm bàn phím và thông báo trạng thái hỗ trợ tiếp cận là một phần của hành động, không phải một chế độ tương tác bổ sung.

CLI và các agent phải nhận được cùng các danh mục kết quả và ID chẩn đoán như Console. Trong HTTP RPC, các mã lỗi số ổn định phân biệt rõ quyền truy cập bị từ chối (403), mất danh tính (401), xung đột (409) và thẩm quyền không khả dụng (503). Cả vòng xoay chờ lẫn chuỗi lỗi tiếng Anh đều không phải là hợp đồng cho tự động hóa.

### Đọc sự kiện nhật ký đã mở rộng {#reading-an-expanded-log-event}

Một sự kiện được mở rộng tiếp nối hàng đã chọn trên cùng một bề mặt, với thanh nhấn mức độ hẹp và ngữ cảnh được căn thẳng hàng phân tách bởi các đường kẻ mảnh. Thông điệp nhiều dòng giữ nguyên dấu ngắt dòng và các token dài tự động xuống dòng trong khung nhìn. Trên các cửa sổ hẹp, thông điệp được chuyển xuống bên dưới thời gian, ứng dụng và mức độ, còn các trường siêu dữ liệu được xếp chồng lên nhau.

Nhấn **Enter** hoặc **Space** trên hàng để mở rộng sự kiện. Nhấn **Escape** để thu gọn sự kiện và trả tiêu điểm về nút đóng/mở. Các trường ứng dụng, thời gian sự kiện và thời gian thu thập, luồng nguồn, trace và nhãn vẫn đọc được mà không cần mở thẻ JSON. **Raw event** hiển thị đầy đủ bản ghi gốc, bao gồm thứ tự thu thập và siêu dữ liệu tiếp nhận. **Copy JSON** sao chép bản ghi đó và báo lỗi clipboard kèm phương án dự phòng văn bản có thể bôi đen chọn.

### Bảng, bộ lọc và lớp phủ {#tables-filters-and-overlays}

Các thành phần `Table` và `AdminDataTable` dùng chung của Prism chứa phần cuộn ngang bên trong `TableViewport`. Đặt tiêu điểm vào một vùng bảng có tên để cuộn bằng bàn phím; các hàng có `onRowClick` cũng chấp nhận phím Enter và Space mà không chặn các liên kết hoặc nút lồng bên trong. Phần phân trang nằm ngoài vùng các hàng cuộn và tự sắp xếp lại khi vùng chứa bị hẹp. `maxHeight` giới hạn các hàng, không giới hạn phần phân trang. Console cấp cho các bảng vận hành rộng một chiều rộng tối thiểu dễ đọc thay vì ép các cột của chúng vào vừa cửa sổ.

Nhật ký kiểm toán (Audit) là lịch sử dành riêng cho quản trị viên ghi lại các hành động của control-plane trên toàn bộ dự án; bộ chọn không gian làm việc không thu hẹp phạm vi của nó. Các bộ lọc tài nguyên, hành động và tác nhân được hiển thị rõ ràng. Mỗi hàng hiển thị dấu thời gian gọn, hành động, kết quả và tác nhân. Mở rộng hàng bằng cách nhấp chuột, nhấn Enter hoặc Space để đọc thời gian chính xác, tài nguyên, nguồn gốc và chi tiết có cấu trúc thông qua cùng trình kết xuất trường như nhật ký ứng dụng. Nhấn Escape để thu gọn chi tiết. Các mã định danh dài tự xuống dòng trong phạm vi hàng.

Huy hiệu tác nhân giữ nguyên sự phân biệt giữa **Local client** (`omnitron-local`, CLI hoặc MCP được chấp nhận thông qua Unix socket riêng tư), **System** (hành động của chính daemon), **Service** (một principal khác của control-plane) và **User** (một tài khoản Console). Toàn bộ danh tính được lưu trữ vẫn sẵn có trong phần chi tiết; huy hiệu không tự bịa ra tên người dùng hay gộp các principal khác nhau.

**Load older** đóng băng trang đang hiển thị và tiếp tục theo ID của mục cuối cùng. Máy chủ sắp xếp các dấu thời gian trùng nhau theo ID và so sánh dấu thời gian bên trong PostgreSQL, vì vậy độ chính xác dấu thời gian thấp hơn của JavaScript không thể làm bỏ sót bản ghi. **Resume** hoặc **Refresh** quay lại trang mới nhất. Con trỏ đã bị xóa yêu cầu phải làm mới; lịch sử không khả dụng không được thể hiện như một nhật ký trống bình thường. Chi tiết có cấu trúc được giới hạn kích thước và thông tin xác thực được ẩn bớt ở cả thao tác ghi và đọc, bao gồm cả các mảng lồng nhau từ các bản ghi cũ hơn. Các trình giữ chỗ `[object]` trong dữ liệu lịch sử không thể khôi phục thông tin chưa từng được lưu trữ.

Trang Access sử dụng menu hành động tài khoản gọn nhẹ, bảng tham chiếu vai trò có thể thu gọn và ô tìm kiếm quyền có thể xóa nhanh kèm trạng thái không khớp rõ ràng. Các quyền vẫn tiếp tục được cung cấp từ daemon; việc sắp xếp lại giao diện trực quan không làm thay đổi chính sách.

Biểu mẫu và menu kế thừa các phần ghi đè MUI của Prism. Hộp thoại lấp đầy các khung nhìn nhỏ bằng `100dvh`; nội dung của chúng cuộn được trong khi các nút hành động vẫn luôn nằm trong tầm thao tác. Các nhãn menu dài tự động xuống dòng, các cặp trường biểu mẫu xếp chồng lên nhau trên cửa sổ nhỏ và các hành động tài khoản thứ cấp trả tiêu điểm bàn phím về phần tử kích hoạt khi được đóng lại. Mở hộp thoại xác nhận để xem lại thao tác; việc chỉ mở một menu hay biểu mẫu sẽ không thực thi thao tác đó.

Bộ chọn không gian làm việc sử dụng cùng menu MUI và khoảng cách Prism như các hành động trên hàng, điều khiển Select và menu ngữ cảnh. Các nhóm menu có khoảng cách đường phân cách đối xứng, và menu cuộn trong khung nhìn như một vùng điều hướng bàn phím duy nhất. Các phím mũi tên di chuyển giữa các mục; phím Home/End đi tới đầu hoặc cuối danh sách. **Add project** mở biểu mẫu đăng ký hiện có và chỉ được cung cấp khi có quyền `OmnitronProject.addProject`; việc mở biểu mẫu không tự động đăng ký bất kỳ thứ gì.

Chạy toàn bộ các bài kiểm thử Console bằng lệnh `pnpm --dir apps/omnitron/webapp test`. Lệnh này bao gồm cả các bài kiểm thử trong `test/webapp` lẫn các bài kiểm thử đặt cùng chỗ trong `webapp/src` sử dụng cùng các bí danh (alias) như bộ kiểm thử của gói, bao gồm cả các điểm kết nối node topology thực tế.

Console truyền `omnitronTheme` dùng chung từ Prism vào `PrismProvider`. Chủ đề (theme) này cung cấp các bề mặt sáng và tối, hình học thành phần và các trạng thái tương tác.

## Không gian làm việc tự động hóa {#automation-workspace}

Quản trị viên sử dụng **Pipelines** để chỉnh sửa các phụ thuộc tác vụ, chọn đích thực thi và xem lại định nghĩa chính xác trước khi bắt đầu một lượt chạy. Mở một lượt chạy đã được ghi lại để kiểm tra các bước và đầu ra của nó. [Thực thi và khôi phục Pipeline](./automation.md)

**Flows** kết nối các nguồn, quyết định và đầu ra. Quản trị viên có thể kiểm thử một sự kiện mẫu và kiểm tra tác động dự kiến trước khi kích hoạt đồ thị trong không gian làm việc đã chọn. [Xây dựng luồng sự kiện](./flows.md)

**Agent Studio** kết nối người vận hành với một nhóm thông qua các trình kết nối gói đăng ký cục bộ. Trong không gian làm việc hệ thống, một cuộc phỏng vấn có thể đề xuất dự án khởi đầu. Trong không gian làm việc dự án, cuộc hội thoại thuộc về dự án đó và có thể được giới hạn trong một stack. Bản nháp, tệp đính kèm và các tin nhắn đang chờ gửi luôn được cô lập trong cuộc hội thoại gốc của chúng, và các ID đích truy vấn trùng lặp sẽ bị từ chối. Người vận hành xem xét đề xuất. Việc tạo tệp và triển khai sử dụng quyền hạn và quy trình xét duyệt của các dịch vụ tương ứng. [Trải nghiệm Agent Studio](./studio.md#try-agent-studio)

## Cấu hình theo dõi {#watch-configuration}

Việc bật lại chế độ theo dõi sẽ sử dụng cấu hình khởi động hoặc tải lại được chấp nhận gần nhất của daemon, bao gồm cả cấu hình được chọn từ một dự án đã đăng ký. Hệ thống không tự động tìm lại một cấu hình không liên quan từ thư mục làm việc của tiến trình gọi. Các trình theo dõi bản dựng (build watcher) cho các ứng dụng đã đăng ký sẽ xuất hiện trong cùng trạng thái theo dõi với các trình theo dõi tệp cổ điển.

Các thao tác đọc định nghĩa, dựng bản dựng ban đầu và dựng lại khi theo dõi đều phân giải nhãn nguồn trình biên dịch và thông tin chẩn đoán theo đường dẫn tương đối với điểm vào mã nguồn. Chúng không phụ thuộc vào thư mục làm việc của tiến trình bộ điều khiển. Mã nguồn của các gói trong workspace được biên dịch theo cùng chính sách phân giải này; các gói đã cài đặt giữ nguyên định danh phụ thuộc khi chạy (runtime dependency identity).


## Không gian làm việc tệp {#file-workspace}

[Tệp](./files.md) cung cấp hai vị trí node độc lập theo dạng thẻ, trình chỉnh sửa văn bản có kiểm tra phiên bản và sao chép bền vững giữa các node. Các thẻ Prism và khung nhìn bảng dùng chung vỏ giao diện Console; CodeMirror chỉ được tải khi một tài liệu được mở. Các cửa sổ hẹp vẫn giữ cả hai bảng điều khiển thông qua nút chuyển đổi A/B. Điểm xuất mặc định là `/`, bị giới hạn bởi quyền quản trị viên và tài khoản hệ điều hành của daemon; cấu hình node có thể giới hạn các thư mục gốc, đặt ở chế độ chỉ đọc hoặc vô hiệu hóa quyền truy cập. Khi chọn một thư mục, giao diện sẽ hiển thị rõ các chế độ tệp lưu trữ (archive-file) và đóng gói-khôi phục (pack-and-restore), với các định dạng được dò tìm trên các node đã chọn. Tiến trình truyền tải phân tách rõ các giai đoạn chụp nhanh (snapshot), mã hóa, byte mạng, khôi phục và phát hành chưa hoàn tất; các lỗi dọn dẹp vẫn giữ lại một hành động thử lại riêng biệt.


## Hợp đồng API dùng chung {#shared-api-contracts}

Console và CLI dùng chung các hợp đồng truyền tải (wire contract) được xuất bởi `@omnitron-dev/omnitron/dto/services`. Phạm vi sao lưu, truy vấn kiểm toán, trạng thái hoạt động của node, tiến trình triển khai và tiến trình dựng bản phát hành đều được khai báo trong tầng DTO chung; phần triển khai của daemon cũng sử dụng cùng các định nghĩa đó. Các bản xuất kiểu dịch vụ hiện có vẫn được duy trì để đảm bảo tương thích. Quá trình kiểm tra kiểu (typecheck) của Console không tải các phần triển khai daemon, cơ sở dữ liệu hay dịch vụ, và một bài kiểm tra hồi quy đồ thị trình biên dịch (compiler-graph regression test) sẽ thực thi ranh giới này.

## Phát hành các bản cập nhật Console {#publishing-console-updates}

Từ một bản checkout mã nguồn, `pnpm --filter @omnitron/console build` thực hiện kiểm tra kiểu và
dựng vào một thư mục tạm trước khi phát hành. `omnitron webapp build`
sử dụng cùng đường dẫn đó. Quá trình này không bao giờ để Vite làm trống thư mục mà nginx đang phục vụ.

Các tài nguyên có băm (hashed asset) được đưa vào trước khi tệp HTML mới được thay thế một cách nguyên tử,
trong khi thư mục được gắn kết (mounted directory) vẫn giữ nguyên vị trí. Các URL hiện có không thể thay đổi nội dung byte của chúng.
Trình phát hành lưu giữ ít nhất ba thế hệ và thời gian ân hạn bảy ngày;
quá trình dọn dẹp chỉ xóa các tệp được ghi nhận trong sổ cái phát hành (publication ledger) có nội dung byte
không thay đổi. Trình này không bao giờ cắt bỏ các tệp không liên quan. Sổ cái và khóa ghi độc quyền
nằm cạnh `dist`, bên ngoài thư mục gốc web. Một trình phát hành bị ngắt đột ngột sẽ để lại khóa
kèm PID để kiểm tra; hãy xác minh tiến trình đã dừng trước khi xóa khóa đó.

Trình đóng băng runtime sẽ từ chối một gói có chứa thư mục `webapp` nhưng thiếu
`webapp/dist/index.html`. Hãy đưa vào bản Console đã dựng sẵn hoàn chỉnh trước khi đóng băng;
một gói không giao diện (headless) có chủ đích sẽ bỏ qua hoàn toàn thư mục `webapp`. Không bao giờ chỉnh sửa một runtime đã được niêm phong
để thêm tài nguyên bị thiếu: hãy chuẩn bị một tạo tác hoàn chỉnh, xác minh nó, sau đó
kích hoạt thông qua quy trình [bàn giao backend](./backend-handoff.md) và
đối soát container Console bằng lệnh `omnitron webapp start`.

Chỉ các phản hồi tài nguyên thành công mới được lưu vào bộ nhớ đệm: các URL có băm theo nội dung là bất biến;
các tài nguyên không có băm yêu cầu xác thực lại sau một giờ. Các phản hồi thất bại, bao gồm cả
các chunk bị thiếu (404), sử dụng `Cache-Control: no-store`. Điều này ngăn tình trạng một
tệp tạm thời bị thiếu khiến trình duyệt kẹt ở một tuyến đường lỗi sau khi đã khôi phục. Các trình duyệt
đã lưu bộ nhớ đệm cho các lỗi như vậy từ phiên bản cũ có thể cần tải lại cứng (hard reload).

Một thẻ đang mở vẫn giữ bản dựng đã tải của nó. Console so sánh ID bản dựng của mình với
phiên bản trong `/console-version.json` bằng
[trình theo dõi cập nhật Prism](../frontend/prism/components.md#update-notices).
Hai thông báo sẽ hiển thị nút **Reload** vì những lý do khác nhau.

- **Console update available.** Máy chủ đã báo cáo một ID bản dựng khác.
- **This page could not load.** Một tài nguyên không thể tải được. Hãy kiểm tra
  kết nối trước khi cho rằng có bản dựng mới.

Một tuyến đường lỗi vẫn giữ nguyên các trình chỉnh sửa và terminal đang mở. Hãy lưu bản nháp
và kiểm tra mọi thao tác đang chờ xử lý trước khi chọn **Reload**. Cơ chế bảo vệ thay đổi chưa lưu của trình chỉnh sửa
tệp cũng áp dụng cho thao tác tải lại chủ động. Console
không tự động làm mới trang hay lặp lại một lệnh.

Từ thư mục gốc mã nguồn Omni, sử dụng `pnpm exec xec build-console --out-dir`
với một đích mới để kiểm tra, đóng gói và đóng dấu một bản ứng viên. Để phát hành
từ một bản checkout đã được rà soát, hãy chạy lệnh sau. Lệnh này sẽ dựng lại
và cập nhật thư mục `webapp/dist` của bản checkout đó.

```bash
pnpm exec xec build-console
```

Hãy giữ lại bản checkout đã rà soát, khóa và các tài nguyên trước đó để phục vụ khôi phục. Một bản cập nhật chỉ dành cho Console sẽ không khởi động lại
daemon, các ứng dụng hay các worker thử nghiệm. Việc cập nhật mã backend vẫn là một
[thao tác bảo trì daemon](./daemon.md#updating-a-source-runtime) riêng biệt.

Console cấu hình công cụ biểu đồ do Prism sử dụng với các trình kết xuất đường/vùng (line/area) và cột (bar),
chú giải, tương tác bàn phím, thanh công cụ, tính năng xuất và chú thích.
Các thành phần tiêu thụ Prism khác vẫn giữ công cụ mặc định của chúng. Hãy thêm các phần nhập biểu đồ bổ sung vào
tệp `src/charts.ts` của Console khi đưa vào một loại biểu đồ mới. Các chunk MUI/Emotion
bảo toàn thứ tự khởi tạo mã nguồn; hãy kiểm thử ứng dụng đã dựng trong trình duyệt sau khi
thay đổi quy tắc chia chunk, chứ không chỉ dựa vào mã thoát thành công của trình đóng gói.

Bộ kiểm thử hồi quy của trình phát hành bao gồm các kịch bản thay thế HTML bị gián đoạn, tài nguyên của
các thẻ đang mở, xung đột URL bất biến và giới hạn lưu giữ. Hãy chạy bộ kiểm thử này bằng
`pnpm --filter @omnitron-dev/omnitron test:console-publication`.

### Phạm vi lịch sử trong chẩn đoán node {#historical-coverage-in-node-diagnostics}

Số liệu sao chép tách biệt hàng đợi hiện tại đang khỏe mạnh khỏi phạm vi dữ liệu trước khi
có biên nhận bền vững (durable receipt). Hãy mở rộng mục **History before receipts · coverage and gaps**
để xem từng dải nguồn đã kiểm toán, số hàng đã kiểm tra/kỳ vọng, các bản ghi hiện có và đã khôi phục,
thời gian xác minh, độ chính xác được lưu giữ và phần lịch sử trước đó không khả dụng.
Phần này sử dụng cùng bằng chứng với `omnitron node check`; xem
[quy trình khôi phục](./cluster.md#history-before-delivery-receipts).

Khi một lần khôi phục đã được rà soát lấp đầy một khoảng trống đã biết, phần hiển thị chi tiết sẽ cho thấy giải thích,
thời gian xác minh và nguồn bằng chứng riêng biệt. Kết quả kiểm toán ban đầu vẫn khả dụng;
không có cảnh báo chưa được giải quyết nào bị xóa bỏ chỉ nhờ số liệu hàng đợi hiện tại thành công.


### Theo dõi nhật ký trực tiếp và lịch sử đầy đủ {#live-log-tail-and-complete-history}

Thẻ ứng dụng bắt đầu với tối đa 200 mục nhật ký. Khi có con trỏ (cursor), luồng
theo dõi trực tiếp sẽ thăm dò theo chu kỳ hai giây với cửa sổ giới hạn tối đa 50
sự kiện khớp mỗi lần thăm dò và lưu giữ tối đa 2.000 hàng trong trình duyệt. Một cửa sổ bị đầy
sẽ được đánh dấu rõ ràng: một đợt tăng đột biến (burst) có thể vượt quá những gì luồng theo dõi trực tiếp hiển thị. Hãy sử dụng
khoảng thời gian lịch sử và phân trang để xem toàn bộ bản ghi được lưu trữ trong cơ sở dữ liệu,
bao gồm các sự kiện đến muộn có dấu thời gian nguồn sớm hơn. Các chỉ báo thu thập/nhật ký (capture/journal)
và xác nhận cơ sở dữ liệu mô tả trạng thái lưu trữ bền vững độc lập với
màn hình hiển thị bị giới hạn này. Một chỉ báo tiếp nhận khỏe mạnh không đồng nghĩa với việc mọi
hàng đã lưu trữ đều đang hiển thị trên màn hình.


### Bản phát hành và các triển khai hiện tại {#releases-and-current-deployments}

Chế độ xem **Deployment state** trên trang Releases và chi tiết stack kết hợp danh mục
dự án hiện có với lịch sử triển khai. Chế độ này hiển thị số lượng ứng dụng đang chạy/đã cấu hình thực tế của từng stack
và khả năng kết nối tới các node. Lần triển khai được ghi nhận gần nhất
được gắn ngày và liên kết riêng. Số lượng tạo tác được lưu trữ của bộ điều khiển
sử dụng bộ lọc dự án đang chọn. Việc dựng một tạo tác không khởi động stack.
Quản trị viên có thể mở **Releases → Prune** để xem trước thao tác dọn dẹp theo phạm vi dự án hoặc
toàn hệ thống (bảo vệ các lựa chọn stack đang hoạt động) và xác nhận xóa
bằng mã băm SHA-256 `review` đã được rà soát từ bản xem trước.

**History: test** là một nhãn lịch sử trung tính. **Git: no remote branch** mô tả
một quan sát về quản lý mã nguồn tại thời điểm dựng, không phải một triển khai cục bộ. Các tiến trình không
chứng thực bản phát hành hiện tại của chúng sẽ hiển thị **Current release not reported**. Các lần đọc thất bại
và các node không thể truy cập vẫn giữ trạng thái chưa xác định. Các lượt làm mới danh mục sẽ tái sử dụng
kho lưu trữ workspace dùng chung; việc chuyển đổi dự án sẽ hủy bỏ các phản hồi đến muộn từ workspace cũ.

Các biên nhận khởi chạy đã xác minh xuất hiện tách biệt với lịch sử triển khai, với phạm vi bao phủ
trên từng node và lý do cụ thể cho các bằng chứng bị thiếu hoặc xung đột. **Inspect
installed files** bắt đầu một phép so sánh chỉ đọc rõ ràng với các bản lưu trữ được giữ lại.
Hành động này hiển thị tiến trình và giữ kết quả có dấu thời gian của nó tách biệt khỏi danh tính khởi chạy:
các tệp đã cài đặt bị sửa đổi, các bản phát hành nền tảng mơ hồ và các backend node không được hỗ trợ
sẽ không trở thành một bản phát hành đang chạy đã xác minh. Các điểm vào khớp được gắn nhãn là
kiểm tra một phần, không phải toàn vẹn cài đặt đầy đủ.

`omnitron release status <project>` sử dụng cùng mô hình đọc đó; thêm
`--inspect-installed` để thực hiện cùng phép so sánh trên đĩa theo yêu cầu. Xem
[Bản phát hành và xác minh](./releases.md#understand-what-is-built-and-what-is-running)
để biết các ranh giới bằng chứng, định dạng JSON và mã thoát.

## Xem thêm {#see-also}

- [CLI](./cli.md) — cùng bề mặt thao tác cho người vận hành từ terminal
- [Tham chiếu dịch vụ](./services-reference.md) — mọi RPC mà
  webapp tiêu thụ
- [Kiến trúc](./architecture.md) — vị trí của webapp trong hệ thống
- [Prism](../frontend/prism/index.md) — cung cấp trình khách RPC
  `@omnitron-dev/prism/netron` mà webapp sử dụng, cùng
  một số thành phần giao diện được chọn lọc (phần lớn giao diện dùng MUI)
- [netron-browser](../frontend/netron/browser.md) — lớp truyền tải RPC
  trên trình duyệt làm nền tảng cho trình khách netron của Prism
