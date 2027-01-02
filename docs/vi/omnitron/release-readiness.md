---
id: "vi/omnitron/release-readiness"
slug: "/vi/docs/omnitron/release-readiness"
title: "Mức độ sẵn sàng phát hành"
description: "Kế hoạch triển khai và nghiệm thu theo thứ tự cho tầng điều khiển, thực thi, bảo mật, Console và tích hợp gói."
locale: "vi"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "22e9a2bc4f33007d"
---

# Mức độ sẵn sàng phát hành {#release-readiness}

Trang này định nghĩa các cổng triển khai và nghiệm thu. Đây không phải là báo cáo
trạng thái phát hành trực tiếp. Mỗi cổng cần có mã nguồn, bài kiểm thử đối kháng,
tài liệu và bước xác minh dạng đóng gói. Việc kích hoạt một bản cài đặt cần có
hồ sơ đã qua rà soát riêng. Hãy theo dõi riêng biệt các trạng thái **đã triển khai**,
**đã xác minh**, và **đã kích hoạt**: một bài kiểm thử mã nguồn đạt yêu cầu không chứng
minh rằng toàn bộ hệ thống đang chạy đã nhận được bản sửa lỗi. Hãy sử dụng biên nhận
thẩm định của ứng viên phát hành và trạng thái của từng bản cài đặt cho các quyết định đó.

Phạm vi bao gồm các lỗi chặn phát hành đã biết và các giới hạn sản phẩm đã được
xác định trước đó. Không âm thầm trì hoãn một hạng mục bằng cách đổi tên nó thành
tính năng lộ trình. Nếu một phụ thuộc bên ngoài ngăn cản việc hoàn tất, hãy ghi nhận
chính xác phụ thuộc đó và giữ năng lực ở trạng thái chưa khả dụng hoặc bị giới hạn
tường minh cho đến khi tiêu chí nghiệm thu của nó đạt yêu cầu.

## Thẩm định npm cuối cùng {#final-npm-qualification}

Đóng băng một commit mã nguồn và chuẩn bị đúng lô lưu trữ của nó. Kiểm tra các biên nhận
bằng `--status`. Chỉ dành `--finish` cho [nhà xuất bản được ủy quyền](../community/contributing.md#release-process) trên registry của Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
# Recover an interrupted GitHub preparation into a clean checkout (creates only the local tag):
pnpm exec xec release <version> --receive <run-id> --workspace /absolute/checkout --prepared-commit <sha>
```

Các lượt truyền tải trên GitHub Actions công khai áp dụng đồng nhất giới hạn tệp lưu trữ
gốc `160 MiB` ở cả bước kiểm tra trước và bước chọn tải xuống. Đối với thẩm định phát hành,
`xec update qualify`, `xec update fetch` và `xec host-operator`, các tệp lưu trữ
`>= 8 MiB` được tải xuống theo các dải byte `1 MiB` song song trên tối đa `6` worker đồng thời
(thời gian chờ mỗi yêu cầu là `300 s`). Ở lượt đầu tiên, khi có `5` (`width - 1`) dải bị treo
và được hoãn lại, bộ điều phối sẽ thử lại các dải bị treo đó trước khi quá trình truyền tải
suy giảm thành một worker duy nhất tuần tự hóa phần đuôi; các dải đã xác minh được giữ trong
bộ nhớ, mức độ đồng thời giảm một nửa dần xuống `2` qua các lần thử lại khi gặp lỗi
`GET failed` tạm thời, và một dải đơn lẻ bị kẹt sẽ được tách thành hai dải con mà không phát
lại các phần tải xuống đã xác minh. Các tệp lưu trữ nhỏ (`< 8 MiB`) và quá trình khôi phục CI
sử dụng một yêu cầu GET tệp ZIP gốc có giới hạn, chịu sự chi phối của thời hạn truyền tải tổng
cộng thêm bộ giám sát không hoạt động 5 phút (`300 s`) (báo cáo tiến trình mỗi `16 MiB`, từ chối
phần thân chưa hoàn chỉnh, và chỉ thử lại theo từng dải trong cùng thời hạn nếu lỗi xảy ra trước
khi có bất kỳ byte nào đến sau khi xác minh lại lựa chọn artifact). `xec host-operator` ghi tiến
trình truyền tải ra `stderr` và giữ biên nhận JSON trên `stdout`. Truyền `--native-archive <file>`
cho `xec update fetch` hoặc `xec host-operator` để tái sử dụng tệp ZIP riêng tư đã xác minh sau
một lần truyền tải thất bại (kiểm tra lại run ID và SHA-256 một cách độc lập). Các job CI thất
bại được báo cáo tường minh trong quá trình chuẩn bị tệp lưu trữ, và bên nhận xác minh toàn bộ
SHA-256 của tệp ZIP cùng danh sách tệp được phép đúng như kế hoạch trước khi ghi các tệp `0600`
trong vùng dàn dựng `0700`.

Quá trình chuẩn bị chỉ build và đóng gói một lần, sau đó giữ lại các tệp lưu trữ trước khi kiểm
tra ba consumer npm độc lập: runtime tối thiểu, tất cả các gói công khai cùng nhau và riêng Lumen.
Mỗi consumer xác minh danh tính của các tệp lưu trữ đã cài đặt và chạy audit; consumer Lumen
còn kiểm tra thêm hành vi SSR, MCP và trình duyệt. `release.json` chỉ được ghi sau khi quá trình
nghiệm thu và dọn dẹp thành công. Một consumer bị từ chối có thể thử lại bước nghiệm thu với cùng
producer và các byte lưu trữ đó; đầu vào thay đổi hoặc tệp lưu trữ hư hỏng sẽ bị từ chối tái sử dụng.

`--status` và quá trình xuất bản xác minh danh mục tệp lưu trữ đã nghiệm thu, các biên nhận
producer và nghiệm thu chuẩn tắc, commit mã nguồn, công thức, chính sách và lockfile phụ thuộc.
Quá trình xuất bản không lặp lại các bước build, kiểm tra consumer hay băm cây runtime. Tiến trình
xuất bản có thể sử dụng phiên bản Node hoặc môi trường khác với producer đã ghi nhận. Thiếu bước
nghiệm thu, dọn dẹp chưa hoàn tất hoặc bằng chứng bị thay đổi đều sẽ chặn việc xuất bản.

Thẩm định runtime là một tác vụ tách biệt:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Tác vụ này xác minh bản chuẩn bị đã nghiệm thu như bản build sạch đầu tiên, thực hiện một bản
build độc lập thứ hai, và yêu cầu kiểm tra CI cùng chuyển tiếp/khôi phục gốc trên các phiên bản
Node đã cấu hình. Các bước so sánh, CI và thẩm định gốc chạy đồng thời và giữ lại bằng chứng riêng
của từng giai đoạn. Một giai đoạn thất bại hoặc không khả dụng vẫn giữ nguyên trạng thái thất bại
hoặc không khả dụng; việc nghiệm thu npm không thay thế cho nó. Các bản cập nhật runtime được
quản lý bắt buộc phải có bước thẩm định này. Việc hoàn tất thẩm định runtime không phải là điều kiện
tiên quyết để xuất bản npm.

Nghiệm thu runtime cũng bao gồm hợp đồng tiếp nhận của bản cài đặt đích:

1. Tiếp nhận bản phát hành từ xa sử dụng giao thức owner thường trú đã xác minh và đúng mục tiêu
   Node mà bản cài đặt đó sẽ dùng. Một ứng dụng đã đóng băng tự sở hữu SDK của nó; sự trùng khớp
   với commit Git của owner không phải là hợp đồng tương thích. Thiếu danh tính, giao thức owner
   không được hỗ trợ, bao đóng chưa hoàn chỉnh hoặc mục tiêu khác biệt phải từ chối phân phối.
   Xem [tiếp nhận bản phát hành](./releases.md).
2. Các bước kiểm tra trình biên dịch và linter bao phủ mã nguồn sản xuất và toàn bộ fixture kiểm
   thử. Các bài kiểm thử máy chủ của Omnitron kế thừa các tùy chọn backend nghiêm ngặt của nó;
   các bài kiểm thử Console sử dụng cấu hình trình duyệt của nó. Cả hai đều thuộc về kiểm tra kiểu
   thông thường của workspace.
3. Thẩm định gốc phân phối một ứng dụng được build bằng SDK ứng viên thông qua execution owner
   trước đó, xác minh đồ thị phụ thuộc riêng tư của nó, tái sử dụng bản cài đặt đã xác minh và
   khôi phục ứng dụng được giữ lại. Chỉ riêng phiên bản bộ điều khiển khớp nhau không phải là bằng
   chứng về tính tương thích của ứng dụng. Ghi nhận nghiệm thu CLI và Console tách biệt với các
   fixture cô lập.

Không tái sử dụng kết quả đạt từ một commit trước đó làm bằng chứng cho commit đang chọn. Việc chuẩn
bị và xuất bản không kích hoạt toàn bộ hệ thống. Bất kỳ lần tạm dừng trực tiếp bắt buộc nào đều
cần có kế hoạch chuyển tiếp, xác minh và khôi phục tường minh trước tiên.

Đối với việc xuất SDK của người duy trì, hãy chạy cổng tái lập từ kho mã nguồn:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Lệnh độc lập này chạy quy trình cài đặt đóng băng thông thường và build hoàn chỉnh trên hai bản
checkout độc lập, sau đó so sánh cả runtime đã niêm phong và từng tệp lưu trữ gói đã chuẩn hóa.
Kết quả thành công bao gồm `runtime/`, `sdk/framework-manifest.json`, các tệp lưu trữ SDK và
`QUALIFICATION.json`. Hãy coi biên nhận thẩm định là dấu hiệu hoàn tất; một thư mục chưa đầy đủ
không phải là bản xuất được nghiệm thu. Nếu không có `--revision`, commit được chọn là `HEAD`.

[Quy trình phát hành dành cho người duy trì](../community/contributing.md#release-process) tái sử
dụng bản chuẩn bị đã nghiệm thu làm bản build tái lập đầu tiên, trong khi lệnh độc lập tạo mới cả
hai bản từ đầu. Hãy xuất từ các tệp lưu trữ đã xác minh. Trạng thái Git sạch không biến một thư
mục build hiện có thành bản chuẩn tắc: việc xuất bản Console giữ lại các tài nguyên đã băm cũ hơn
để các tab đang mở có thể tiếp tục tải các chunk của chúng. Những thế hệ đang được phục vụ đó không
thuộc về tệp lưu trữ SDK mới. Không thay thế các tệp lưu trữ chuẩn bị đã niêm phong bằng một lần
đóng gói sau đó của bản checkout đang làm việc.

## Các bất biến {#invariants}

- Một dự án sở hữu nhiều môi trường/stack; một cấp phát xác định dự án, stack, workload, bản sửa
  đổi và thực thể nút của nó. Tên hiển thị và địa chỉ mạng không xác lập quyền sở hữu.
- Kysera sở hữu các thành phần cơ bản của cơ sở dữ liệu và cơ chế migration; Titan cung cấp vòng
  đời, chính sách, hợp đồng và tích hợp có thể tái sử dụng; Omnitron sở hữu ý định hạ tầng và các
  thao tác vận hành. Xec sở hữu việc thực thi và SSH; Prism sở hữu tương tác có thể tái sử dụng.
- CLI, Console và các agent sử dụng cùng hợp đồng máy chủ, quyền hạn, nhật ký thao tác và lý do
  chẩn đoán. Client không bao giờ quyết định xem một thao tác có an toàn hay không.
- Mọi thay đổi đều được tiếp nhận dựa trên thẩm quyền hiện tại và tài nguyên chính xác. Hết thời
  gian chờ đồng nghĩa với kết quả chưa xác định cho đến khi được đối chiếu, chứ không phải thành
  công và không phải quyền được phát lại.
- Các ứng dụng đang chạy, thử nghiệm đã ghim, dữ liệu và bằng chứng lịch sử vẫn tồn tại qua các
  lần nâng cấp phát triển và backend. Việc thay thế process-owner đòi hỏi một kế hoạch tạm dừng và
  khôi phục đã được rà soát. Các bản build từ mã nguồn sử dụng đầu ra cô lập.
- Các tính năng tùy chọn vẫn có thể import độc lập. Một daemon cơ bản không yêu cầu agent SDK,
  trình chỉnh sửa trên trình duyệt, tài khoản đám mây hoặc dịch vụ đồng thuận.

## Các cổng bàn giao theo thứ tự {#ordered-delivery-gates}

| Cổng | Ranh giới triển khai và kiến trúc | Bằng chứng nghiệm thu | Phụ thuộc vào |
| --- | --- | --- | --- |
| G00 — Đường cơ sở | Kiểm kê các bản sửa đổi mã nguồn, tạo phẩm đang hoạt động, chủ sở hữu tiến trình, PID/thời điểm khởi chạy ứng dụng, lược đồ cơ sở dữ liệu, biên nhận nhân bản và môi trường thử nghiệm được ghim cố định. Thiết lập môi trường kiểm thử cô lập có thể tái lập cùng các fixture mô phỏng sự cố. | Bảng kiểm kê trước/sau, các tạo phẩm khôi phục bất biến, không thay thế phần phụ thuộc đang chạy trực tiếp trong quá trình phát triển. | — |
| G01 — Thẩm quyền cụm | Loại bỏ thẩm quyền bầu chọn ẩn danh; gắn định danh máy với các thao tác được phép. Thay thế các giả định về vai trò điều phối chính tạm thời bằng cơ chế điều phối bền vững, ngữ nghĩa lỗi tường minh và cơ chế rào chắn (fencing). Từ chối công bố mạng không an toàn khi dùng thông tin xác thực quản trị viên khởi tạo sẵn. Nêu rõ mức độ sẵn sàng của cơ sở dữ liệu/điều phối mà cụm yêu cầu. | Các bài kiểm thử giả mạo định danh, phát lại yêu cầu, epoch cũ, khởi động lại, nhiều controller chạy đồng thời, phân mảnh mạng, mất cơ sở dữ liệu và phản hồi chậm. Không chấp nhận vai trò điều phối chính hay bất kỳ tác động nào khi thẩm quyền không chắc chắn. | G00 |
| G02 — Vòng đời stack | Dừng có xác nhận từ nút với quyền sở hữu chính xác theo project/stack/allocation, tuần tự hóa thao tác và định danh thao tác bền vững. Giữ nguyên khả năng quan sát từ xa và hạ tầng khi xảy ra lỗi cục bộ. Xử lý các lần thử lại, phản hồi bị mất, nút không thể kết nối và định danh triển khai cũ mà không làm dừng một stack khác. | Các bài kiểm thử đa nút với một nút không thể kết nối, lỗi dừng, incarnation cũ, khởi động lại controller và yêu cầu lặp lại. CLI/Console thống nhất về các trạng thái đã dừng, hoàn tất một phần và không xác định. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` sở hữu phần triển khai giao thức đã được rà soát bắt nguồn từ `ssh2`, phần ghi công MIT của nó, các hợp đồng client, SFTP và hợp đồng thuê kết nối. Xec Core tích hợp gói đó cho việc thực thi lệnh; các ứng dụng không được thêm một SSH client hay chính sách giao thức nào khác. Kiểm toán các lỗi từ thượng nguồn và nhánh fork thuộc sở hữu; xác minh độ tin cậy, truyền luồng, PTY/đổi kích thước, chuyển tiếp cổng, hủy thao tác và thời hạn. Các kiểu công khai và giao thức phải cài đặt và hoạt động từ cùng các gói lưu trữ. | Các fixture tương thích độc lập với OpenSSH; xác thực bằng mật khẩu/khóa/agent; sai lệch host-key; truyền dữ liệu Unicode/nhị phân; các kênh song song; điều tiết áp lực ngược (backpressure); truyền dữ liệu bị gián đoạn; hủy bỏ đường hầm; không rò rỉ tiến trình, bộ mô tả tệp hoặc bí mật. Kiểm tra ranh giới phụ thuộc để phân biệt lệnh import trực tiếp với các mục bắc cầu trong lockfile. Tái hiện các báo cáo lỗi liên quan từ thượng nguồn và ghi nhận biện pháp giảm thiểu. | G00; G02 trước khi kích hoạt trên toàn cụm nút |
| G04 — Chính sách truy cập dùng chung | Hoàn thiện cơ chế cấp quyền theo phạm vi tài nguyên, vai trò tùy chỉnh, từ chối tường minh, trần ủy quyền, thu hồi phiên và tạm ngưng tài khoản trong tầng chính sách dùng chung. Tách biệt định danh con người, dịch vụ và agent; thông tin xác thực máy đặc quyền không thể trở thành ủy quyền người dùng. Thiết kế MFA/SSO như các bộ điều hợp định danh tùy chọn kèm quy trình đăng ký và khôi phục đã được kiểm thử. | Cùng một ma trận cho phép/từ chối qua HTTP, Netron, CLI và Console; cô lập giữa các dự án; thu hồi trực tiếp; các bài kiểm thử leo thang đặc quyền và phiên cũ; các bài kiểm thử tích hợp ứng dụng. | G01 |
| G05 — Giao dịch phát hành | Phát hiện toàn bộ workspace có thể xuất bản; xác thực các điểm xuất (exports) và thứ tự phụ thuộc. Đảm bảo chế độ chạy thử chỉ đọc, thẻ bản tiền phát hành chính xác, thay đổi git được giới hạn phạm vi, đẩy thẻ chính xác và quá trình xuất bản dở dang có thể tiếp tục lại mà không ghi đè các phiên bản đã xuất bản. Khắc phục các điểm vào xuất bản bị thiếu. | Registry thử nghiệm và git remote bao phủ các kịch bản xuất bản bị gián đoạn, phiên bản đã tồn tại, thẻ phân kỳ, cây thư mục chưa sạch, chạy lại và bản tiền phát hành; danh mục gói không bị bỏ sót. Việc xuất bản vẫn là một thao tác tách biệt của người vận hành. | G00 |
| G06 — Tích hợp registry | Phát hành các tạo phẩm Xec/Kysera đã xác minh, sử dụng các phiên bản từ registry trong tệp kê khai của Omnitron và ứng dụng, đồng thời loại bỏ đường dẫn ngang hàng/ghi đè vendor khi phát hành. Bảo toàn các workspace phát triển có chủ đích như một chế độ tường minh. Giữ các bản di chuyển dữ liệu (migration) có thể truy cập thông qua lớp facade của Omnitron. | Cài đặt sạch/biên dịch/kiểm thử từ các tệp tarball khi không có kho lưu trữ ngang hàng; tệp kê khai và lockfile khớp nhau; kiểm tra gói thực thi khép kín và kiểm tra migration cho mọi ứng dụng. | G03, G04, G05 |
| G07 — Các cổng chất lượng bắt buộc | Sửa các lỗi lint/kiểu dữ liệu, các fixture lỗi thời và các lệnh kiểm thử che giấu lỗi. Yêu cầu kiểm tra lint, trình biên dịch, các bài kiểm thử đơn vị/tích hợp/bảo mật có giá trị thực chất, điểm xuất gói, tài liệu và cài đặt sạch trong CI. Cô lập các fixture dịch vụ và giữ nguyên lỗi gốc khi dọn dẹp. | Bài kiểm thử đỏ làm CI thất bại; các fixture bắt buộc không khả dụng báo lỗi rõ ràng; ma trận Node/nền tảng được hỗ trợ vượt qua kiểm tra; trang web được xây dựng thành công kèm kiểm tra liên kết/nội dung. | G01–G06; mở rộng cho mọi cổng về sau |
| G08 — Chẩn đoán bền vững | Hoàn thiện xác nhận nhật ký/chỉ số/kiểm toán, hàng đợi có giới hạn, tín hiệu báo lỗi và ngân sách truy vấn. Bảo toàn chính xác dấu thời gian/ranh giới nhiều dòng, định danh khử trùng lặp và các khoảng trống lịch sử tường minh. Bổ sung con trỏ có thể tiếp tục và bộ điều hợp thông báo Titan với khả năng gửi bền vững, thử lại và khả năng quan sát hàng đợi thư chết (dead-letter). | Các bài kiểm thử sập tiến trình/quá thời gian/phát lại/tải cao, đối chiếu từ nguồn đến cơ sở dữ liệu, hành vi bộ nhớ/lưu trữ có giới hạn, mã chẩn đoán đồng nhất giữa CLI/Console. Các tác động nhạy cảm phải có bằng chứng kiểm toán bền vững hoặc bị từ chối. | G01, G02, G04 |
| G09 — Topo chuẩn tắc | Hoàn thiện các mô hình môi trường, phân bổ, ràng buộc tài nguyên và định tuyến, bao gồm Docker/bare-metal/đa nút và các hợp đồng dịch vụ liên dự án được cô lập. Mở rộng trình chỉnh sửa topo và mô hình đọc hiện có; không đưa thêm một sổ đăng ký dự án song song. | Cấu hình di động khứ hồi nhất quán; quyền sở hữu rõ ràng không nhập nhằng; các cạnh phụ thuộc từ bằng chứng khai báo và quan sát được; phân biệt rõ bằng chứng cũ/thiếu; trình chỉnh sửa dễ tiếp cận ở cả kích thước màn hình hẹp và rộng. | G02, G04, G08 |
| G10 — Thao tác bền vững và khôi phục | Tái sử dụng một vòng đời lập kế hoạch/tiếp nhận/thực thi/xác minh được lưu bền vững duy nhất cho việc triển khai, di chuyển, thay thế và mở rộng quy mô. Bổ sung rào chắn node-incarnation, đặt trước tài nguyên, miền lỗi, nhóm dự phòng, ngân sách sẵn sàng và cơ chế bù trừ. Khôi phục có trạng thái đòi hỏi hợp đồng dữ liệu và rào chắn riêng cho từng nhà cung cấp. | Controller sập tại mọi bước chuyển trạng thái; gửi trùng lặp; mất nút; cạn kiệt tài nguyên; chủ sở hữu cũ; thay thế phi trạng thái an toàn; diễn tập khôi phục và quay lui có trạng thái theo từng nhà cung cấp. Không phát lại mù quáng hay tự động chuyển đổi dự phòng dữ liệu. | G01, G02, G08, G09 |
| G11 — Tự động hóa Xec | Lưu trữ các bản sửa đổi thực thi và dữ liệu đầu vào bất biến, hiển thị kết quả xác thực/tiến độ/đầu ra, đồng thời bổ sung cơ chế lập lịch và tiếp nhận webhook bền vững. Tách biệt công việc có thể khởi động lại khỏi các tác động cần đối chiếu. Việc thực thi không tin cậy sử dụng ranh giới cô lập thực sự với ngân sách tài nguyên và bí mật. | Tính tương đương giữa CLI/Console; từ chối tạo phẩm bị giả mạo; hành vi hủy/khởi động lại; khử trùng lặp trình kích hoạt; kiểm tra ranh giới thoát sandbox; đầu ra và mức tiêu thụ tài nguyên có giới hạn. | G03, G04, G08, G10 |
| G12 — Bộ điều hợp agent | Các bộ điều hợp SDK nhà cung cấp tùy chọn sử dụng cùng định danh được ủy quyền và các hợp đồng thao tác đã rà soát. Hỗ trợ phân tích nhật ký, chỉ số, topo và cảnh báo trước khi thực thi đặc quyền. Phân giải xác thực gói thuê bao/API từ các hợp đồng nhà cung cấp được hỗ trợ, không kế thừa token quản trị viên. | Thực thi giới hạn theo từng công cụ, tài nguyên, thời gian và ngân sách ở phía máy chủ; các quyền bị thu hồi chặn đứng mọi tác động tiếp theo; phê duyệt theo đúng kế hoạch; kiểm toán có thể tái lập; không cho phép vượt qua qua terminal tùy ý. | G04, G08, G10, G11 |
| G13 — Tệp và terminal | Giữ nguyên mô hình hai/nhiều khung trong khi bổ sung luồng truyền dữ liệu Netron hiệu quả, sao chép giữa các nút có thể tiếp tục lại, kiểm tra xung đột/phiên bản, xem trước có giới hạn và chỉnh sửa an toàn. Hoàn thiện phản hồi vòng đời SSH và cơ chế khôi phục/gắn lại phiên được cấp phép tường minh. | Sao chép/chỉnh sửa trên nút thật kèm thay đổi quyền, hủy bỏ, kết nối lại, truyền dở dang và chỉnh sửa đồng thời; kiểm thử thoát đường dẫn/symlink; quyền sở hữu và thời hạn phiên; xác minh bằng bàn phím và kích thước màn hình di động. | G03, G04, G08 |
| G14 — Tính nhất quán sản phẩm Console | Áp dụng một mô hình tương tác Prism thống nhất cho điều hướng, bảng, bộ lọc, trình đơn, hộp thoại, nhật ký, topo, chỉ số, tệp và SSH. Xác nhận tức thì, tiến độ thao tác, thử lại/hủy và thông báo lỗi có hướng xử lý đều dùng chung trạng thái từ backend. Giới hạn phạm vi lệnh bàn phím mà không làm kẹt tiêu điểm; hiển thị các phím tắt dễ khám phá. Giảm kích thước gói tải ban đầu theo ranh giới năng lực. | Các luồng trình duyệt cho phạm vi quản trị viên/người vận hành/người xem/tùy chỉnh, thao tác hoàn toàn bằng bàn phím, khôi phục tiêu điểm, nhãn trình đọc màn hình, khung nhìn hẹp/rộng, kết nối lại và các thao tác chậm/lỗi; ngân sách gói tải và kết xuất đã được đo đạc. | G02, G04, G08–G13 |
| G15 — Nghiệm thu phối hợp | Xây dựng các bản ứng viên được niêm phong, xác minh mở rộng và khôi phục migration, kích hoạt backend mà không thay đổi chủ sở hữu ứng dụng khi có thể, sau đó xác thực các ứng dụng và giao diện công khai. Xuất bản đầy đủ tài liệu gói/API/vận hành và ghi chú phát hành trong đó nêu chính xác các giới hạn còn lại. | Toàn bộ bộ kiểm thử cài đặt sạch, xây dựng trang web, kiểm tra vai trò/SSH/tệp/triển khai qua CLI và Console thực tế, định danh ứng dụng ổn định, đối chiếu nhân bản và biên nhận, các tạo phẩm thử nghiệm được bảo vệ không bị thay đổi. | G00–G14 |

Có thể chuẩn bị G05 trong thời gian chưa có thay đổi runtime nào đang chờ xử lý. G07
mở rộng cùng với từng cổng được triển khai; cổng này không bị trì hoãn đến cuối
cùng. Tiến độ được thực hiện thông qua các commit nhỏ, dễ rà soát. Các phiên bản
gói chỉ trở thành ứng viên phát hành sau khi runtime, các kiểu công khai và tạo phẩm
đã đóng gói của chúng cùng vượt qua các hợp đồng giống nhau. Khả năng tương thích
SDK cũng đòi hỏi một lượt nâng cấp và khôi phục ứng dụng thông qua cùng một chủ sở
hữu thường trú, bao gồm cả bản cài đặt phát triển có đường dẫn khởi động không đổi.
Ghi nhận năng lực của chủ sở hữu `applicationRuntimeResolution: 1` tách biệt với
phiên bản backend. Việc khởi chạy chủ sở hữu mới và lệnh import trong shell mới
không đủ điều kiện xác nhận bước chuyển đổi đó.

## Hợp đồng kích hoạt và khôi phục {#activation-and-rollback-contract}

Mỗi bản ghi kích hoạt nêu rõ mã băm hiện tại và mã băm ứng viên, các tiến trình bị
ảnh hưởng, các thay đổi cấu hình/lược đồ, các câu lệnh chính xác, thời hạn sẵn
sàng, các đầu dò nghiệm thu, điều kiện kích hoạt khôi phục và các lệnh khôi phục.
Thực hiện sao lưu trước khi chuyển đổi và xác minh tạo phẩm khôi phục trước khi
yêu cầu tạm dừng. Không coi một lượt bàn giao chỉ riêng backend là quyền thay thế
chủ sở hữu thực thi hoặc khởi động lại các ứng dụng.

Các thay đổi lược đồ bổ sung tương thích vẫn được giữ nguyên trong quá trình khôi
phục tệp nhị phân; việc khôi phục lược đồ mang tính phá hủy đòi hỏi một quyết định
khôi phục dữ liệu riêng biệt. Xác minh cả tệp nhị phân cũ và mới được hỗ trợ trên
lược đồ đã mở rộng. Đối với các thay đổi vòng đời từ xa, luôn duy trì khả năng
quan sát và khôi phục ngay cả khi một nút không thể xác nhận tác động.

Bản ghi phát hành phải phân biệt rõ giữa lỗi, trạng thái chờ miền sẵn sàng và
bằng chứng không khả dụng. Bản ghi này không được tuyên bố thành công chỉ dựa
trên đèn báo tiến trình màu xanh, che giấu cảnh báo bằng cách nới lỏng ngưỡng,
hay suy diễn rằng một tiến trình không thể kết nối đã dừng hoạt động. Các định
danh thử nghiệm hiện có và các khoảng trống lịch sử vẫn được giữ nguyên vẹn.

### Triển khai một nhóm thay đổi {#roll-out-a-group-of-changes}

Chọn một commit mã nguồn sạch duy nhất cho đợt thay đổi và chờ lượt chạy CI của
nó. Biên dịch cho từng hệ điều hành, kiến trúc và Node runtime đích. Ghi nhận
riêng rẽ bản sửa đổi hiện tại của backend, chủ sở hữu tiến trình và Console,
cùng với định danh và tình trạng sức khỏe của ứng dụng. Một lượt bàn giao backend
có thể nâng cấp controller trong khi chủ sở hữu hiện tại vẫn tiếp tục chạy các
ứng dụng.

Cập nhật trước một nút thử nghiệm. Trước khi chuyển sang nút tiếp theo, kiểm tra
RPC đã xác thực, các xác nhận nhân bản đang tiến triển, việc chuyển giao một bản
ghi nhật ký mới và tình trạng sức khỏe ứng dụng so với đường cơ sở. Trên
controller phục vụ Console, cũng cần xác minh phiên bản tài nguyên đã xuất bản và
kiểm tra trực tiếp phần giao diện bị ảnh hưởng. Nếu một tính năng mới yêu cầu
chủ sở hữu khác hoặc khởi động lại Console, hãy ghi thành tài liệu các tiến trình
bị ảnh hưởng, tiêu chí dừng, tạo phẩm khôi phục và ngân sách khôi phục trước khi
mở cửa sổ bảo trì đó. Ghi nhận bản sửa đổi được chấp nhận gần nhất cho từng
thành phần và từng nút.

## Hợp đồng tài liệu {#documentation-contract}

Cập nhật tài liệu của tầng sở hữu cùng với mã nguồn: Xec cho thực thi,
Kysera cho các thành phần cơ sở dữ liệu nguyên thủy, Titan cho tích hợp tái sử dụng, Omnitron cho
vận hành và Console, và các kho lưu trữ ứng dụng cho hành vi đặc thù miền.
Trước tiên hãy cung cấp một luồng chạy ngắn gọn, sau đó là cấu hình, ngữ nghĩa lỗi/khôi phục,
quyền hạn và ví dụ. Tài liệu framework công khai sử dụng các dự án mẫu chung;
chi tiết triển khai riêng tư thuộc về bằng chứng của người vận hành bên ngoài gói.

Kiến trúc chi tiết vẫn nằm trong [Mặt phẳng điều khiển có khả năng phục hồi](./resilient-control-plane.md).
Kế hoạch này cung cấp thứ tự bàn giao và các cổng nghiệm thu, không phải một kiến trúc cạnh tranh khác.


## Bằng chứng triển khai hiện tại {#current-implementation-evidence}

CI so sánh các artifact phát hành từ hai bản checkout độc lập. Omnitron 0.4.51
sử dụng các hợp đồng Xec `^0.13.11` đã xuất bản để kiểm tra và chấm dứt tài nguyên thực thi bền vững,
tạo bản phát hành được giữ lại, và API `@xec-sh/ssh` tách biệt
(với `scripts/ci/workspace-build.mjs` xác minh đồ thị tác vụ Turbo và mã băm đầu vào,
`Workspace tests (application-1..3)` chia bộ kiểm thử của Omnitron qua ba phân mảnh CI
với xác minh độ phủ 100% danh sách tệp Vitest và diễn tập `application-closure.mjs`
trên `application-2`, Xec xác thực source map tự chứa bên trong
các gói nén phát hành đã đóng gói, kiểm thử CI cài đặt kín đối với
`@omnitron-dev/omnitron/storage-bootstrap` và khôi phục nhật ký bền vững độc quyền
trên Node 24 qua `node test/runtime/storage-bootstrap.js dist "$GITHUB_SHA" --require-journal`,
và kiểm tra phân trang S3 của `titan-storage` từ chối các danh sách một phần không phải 200 hoặc có cận dưới
`StartAfter`/`Delimiter` trước khi quyết toán hạn mức).
Lockfile đã commit ghi lại các phiên bản được phân giải và tính toàn vẹn. Quá trình chuẩn bị phát hành
kiểm tra cả khai báo lẫn phiên bản đã cài đặt trước khi thay đổi phiên bản hoặc build.
Việc đánh giá đạt chuẩn kiểm tra các gói nén thực tế và đồ thị phụ thuộc đã cài đặt;
biên nhận của một bản phát hành trước đó không thể chứng nhận cho một ứng viên đã thay đổi. Luồng bàn giao npm như sau:

1. Xuất bản và xác minh các gói Xec cung cấp những hợp đồng đó.
2. Tạo lockfile registry thực và xác minh bản cài đặt Omnitron cố định.
   Các bí danh mã nguồn dùng trong kiểm thử cô lập không đáp ứng cổng này.
3. Chuẩn bị lô gói nén kín của Omnitron và xác minh chính xác các gói tiêu thụ npm của nó.
   Chỉ xuất bản sau khi nghiệm thu, dọn dẹp và các biên nhận chuẩn đã được xác nhận.
4. Đánh giá đạt chuẩn các gói tiêu thụ tài liệu đối chiếu với các phiên bản Lumen và Prism đã xuất bản.

Trước khi cập nhật một runtime được quản lý, hãy hoàn tất riêng rẽ việc so sánh bản build độc lập,
CI và quá trình chuyển đổi/hoàn tác gốc trên các phiên bản Node đã chọn.
Chỉ tái sử dụng bằng chứng thông qua hợp đồng danh tính đầu vào đã xác minh của công thức, sau đó
áp dụng kế hoạch chuyển đổi và hoàn tác đã được rà soát của bản cài đặt. Quá trình đánh giá đạt chuẩn
có thể chạy song song với việc bàn giao npm; việc xuất bản không chứng nhận rằng quá trình đó đã đạt.

Đây là các yêu cầu về phụ thuộc và nghiệm thu, không phải tuyên bố trực tiếp rằng một ứng viên được chọn
đã được xuất bản, đủ điều kiện cho các thay đổi runtime hay đang hoạt động.

Chạy `pnpm audit --audit-level low` để kiểm tra các phụ thuộc runtime và phát triển,
và `pnpm check:packages` để xác minh mọi export công khai bên trong các gói nén đã đóng gói.
CI và quá trình chuẩn bị phát hành đồng thời cài đặt các gói nén thực tế vào một trình tiêu thụ npm độc lập
và kiểm toán các phụ thuộc production của nó: cơ chế ghi đè trong workspace không bảo vệ được
một trình tiêu thụ đã xuất bản. KB xuất bản cây phụ thuộc trích xuất đã được kiểm thử của mình bằng các phụ thuộc
đóng gói kèm chuẩn của npm. Cơ chế tiếp nhận của framework kiểm tra danh tính,
tệp và các cạnh phụ thuộc được khai báo của mọi gói đi kèm, cả trong bản cài đặt npm lẫn sau khi
đồ thị ứng dụng di động được hiện thực hóa. Các gói đính kèm không khai báo, tệp bị sửa đổi, phụ thuộc bị thiếu
và liên kết lưu trữ vẫn bị từ chối.
Mỗi đích vẫn cần danh tính runtime, bằng chứng khởi chạy và hồ sơ triển khai riêng.

G09 và G14 bao gồm bước kiểm tra bằng Chromium đối với thành phần tô-pô production và
routing worker của nó. Chạy `pnpm --filter @omnitron/console test:browser` sau khi cài đặt
Playwright Chromium. Bộ thử nghiệm kiểm tra các dịch vụ dùng chung ở mức 320, 768 và 1440 CSS
pixel. Tất cả các liên kết được khai báo phải hiển thị, giới hạn của bảng điều khiển và trình kiểm tra phải vừa khung, và
các vị trí được thay đổi bằng con trỏ hoặc bàn phím phải được giữ nguyên sau khi tải lại. Trên một bản cài đặt
đang chạy, hãy so sánh thêm số lượng liên kết hiển thị với danh mục kiểm kê và mở
một kết nối để kiểm tra bằng chứng của nó. Xem [điều khiển tô-pô](./console.md#topology).

Đối với [chế độ xem System](./console.md#system), hãy đọc một snapshot mới trên từng node báo cáo,
sau đó so sánh hostname và PID daemon của nó với cùng đích được chọn thông qua
bộ điều khiển trong CLI và Console. CI kiểm tra rằng một danh tính máy có thể báo cáo máy chủ
của chính nó và không thể sử dụng phương thức hướng người dùng để chuyển tiếp yêu cầu tới một node thứ ba.

Các bài kiểm thử nghiệm thu HTTP của daemon kiểm tra trạng thái sống và sẵn sàng công khai, lỗi xác thực cho năm Health RPC chi tiết, cùng quyền truy cập đọc của người dùng và máy. Các bài kiểm thử nhân bản sử dụng một peer TCP thực phơi bày một outbox không được bảo vệ và xác minh rằng bộ điều khiển từ chối nó. Xác nhận chỉ dành cho máy và đối soát quản trị có các bài kiểm thử riêng biệt. Các bài kiểm thử khôi phục WAL bao gồm mất xác nhận, phản hồi một phần, lỗi đĩa và loại bỏ do đầy dung lượng.

G05 sử dụng các thao tác phát hành của Xec để khám phá workspace, chuẩn bị gói nén bất biến,
xác minh thẻ và đối soát registry. CI diễn tập một lần xuất bản bị gián đoạn,
khôi phục tiếp tục, xung đột digest, kênh RC và một thẻ không liên quan
trên các điểm cuối Git và npm cô lập. Xem
[quy trình phát hành của người bảo trì](../community/contributing.md#release-process).

G01 và G02 triển khai cơ chế tiếp nhận bên nhận có chữ ký cho việc dừng stack được quản lý và khôi phục các bản phát hành ứng dụng được giữ lại. PostgreSQL
xác định leader hiện tại và SQLite lưu giữ epoch cao nhất của mỗi bên nhận.
Bài kiểm thử tiếp quản chuyển giao quyền lãnh đạo sau bước ứng dụng và xác minh rằng
bộ điều khiển trước đó không thể cho hạ tầng ngừng hoạt động, ngay cả sau khi tạo lại
bên nhận. Các phương thức giao thức node yêu cầu danh tính máy. Việc chuyển giao quyền lãnh đạo
yêu cầu quản trị viên. CLI và Console hiển thị node, epoch và kết quả biên nhận.
Nghiệm thu khôi phục chuyển giao một hợp đồng thuê PostgreSQL thực giữa các lần khởi chạy ứng dụng liên tiếp và kiểm tra rằng bộ điều khiển cũ không thể điều phối lần tiếp theo. Các bài kiểm thử chủ sở hữu vận hành trên tiến trình thực và bằng chứng phát hành. Kích hoạt đội máy và nghiệm thu đầu-cuối trực tiếp là các cổng riêng biệt. Các phân bổ trước đó
yêu cầu bằng chứng sở hữu tường minh. Việc cấp phát, định tuyến và khôi phục có trạng thái
vẫn cần cơ chế rào chắn đặc thù theo từng thao tác.

Ứng viên Xec 0.13 của G03 chuyển phần triển khai giao thức vào `@xec-sh/ssh`.
Đây là một bản fork thuộc quyền sở hữu phát triển từ `ssh2`, giữ nguyên ghi công MIT gốc;
không phải một giao thức SSH được phát minh mới. Gói này sở hữu xác thực,
xác minh máy chủ, kênh, SFTP, chuyển tiếp và hợp đồng thuê kết nối. Core sở hữu
phần thích ứng thực thi và ánh xạ các lỗi từ xa vào hợp đồng kết quả chung của nó.
Các ứng dụng SSH trực tiếp nhập gói dùng chung này; tự động hóa Omnitron sử dụng
bộ thích ứng của Core và trình điều khiển terminal của nó sử dụng `SSHClient`.

Chính sách tin cậy và xác thực tạo thành một phần của danh tính kết nối. Một kết nối trong pool
xác thực lại độ tin cậy trước một lần mượn mới; việc từ chối tin cậy ngăn chặn công việc mới
mà không âm thầm chấm dứt một hợp đồng thuê đang hoạt động khác. Kiểm tra máy chủ nghiêm ngặt
là mặc định. Các lệnh, trình lắng nghe chuyển tiếp và truyền tệp giữ nguyên giới hạn
yêu cầu và cơ chế hủy riêng. Sau khi một lệnh được gửi đi, việc mất kết nối vận chuyển
có thể khiến kết quả của nó không xác định; việc hủy không phải là bằng chứng cho thấy tiến trình từ xa
đã dừng và không bao giờ cho phép tự động chạy lại. Các tunnel đang hoạt động giữ hợp đồng thuê của chúng
qua các thời hạn nhàn rỗi và vòng đời. Quá trình dọn dẹp bình thường tiếp tục sau khi giải phóng, và
các lỗi dọn dẹp vẫn có thể quan sát được đối với chủ sở hữu.

Các bài kiểm thử peer độc lập và artifact đã cài đặt của gói bao phủ các gói tin sai định dạng,
tràn cửa sổ nhận, ghi đệm trong lúc đóng kênh, ghi ChaCha lồng nhau,
xử lý phản hồi và đóng SFTP, xác thực, tin cậy khóa máy chủ
và dọn dẹp có giới hạn. Thành công của kiểm thử mã nguồn là bằng chứng cho các đầu vào mã nguồn đó;
nó không xác lập sự nghiệm thu cho các gói nén npm trong tương lai. G03 và G06 yêu cầu
các bài kiểm thử và câu lệnh import của trình tiêu thụ công khai tương tự đối với bao đóng gói Core/SSH
đã chọn, không có bí danh mã nguồn đồng cấp nào cung cấp hợp đồng bị thiếu. Sau khi
kích hoạt, hãy ghi lại phiên bản đang chạy và lặp lại các bước kiểm tra vai trò, khóa máy chủ và phiên
qua CLI và Console trên các node đích.
