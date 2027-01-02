---
id: "vi/omnitron/release-readiness"
slug: "/vi/docs/omnitron/release-readiness"
title: "Mức độ sẵn sàng phát hành"
description: "Kế hoạch triển khai và nghiệm thu theo thứ tự cho mặt phẳng điều khiển, thực thi, bảo mật, Console và các tích hợp gói."
locale: "vi"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "27e53cd9bdc8cea6"
---

# Mức độ sẵn sàng phát hành {#release-readiness}

Trang này định nghĩa các cổng triển khai và nghiệm thu. Đây không phải là báo cáo
trạng thái phát hành trực tiếp. Mỗi cổng đòi hỏi mã nguồn, kiểm thử đối kháng, tài
liệu và xác minh dạng đóng gói. Việc kích hoạt một bản cài đặt cần có bản ghi đã
được rà soát riêng. Theo dõi riêng biệt **đã triển khai**, **đã xác minh** và **đã kích hoạt**:
một bài kiểm thử mã nguồn đạt yêu cầu không chứng minh được rằng cụm hệ thống
đang chạy đã nhận bản sửa lỗi. Hãy sử dụng biên nhận thẩm định của bản ứng viên
và trạng thái của từng bản cài đặt cho các quyết định đó.

Phạm vi bao gồm các tác nhân chặn phát hành đã biết và những giới hạn sản phẩm
đã được xác định trước đó. Không âm thầm trì hoãn một hạng mục bằng cách đổi tên
nó thành tính năng trong lộ trình. Nếu một phần phụ thuộc bên ngoài ngăn cản việc
hoàn tất, hãy ghi lại chính xác phần phụ thuộc đó và giữ năng lực ở trạng thái
không khả dụng hoặc giới hạn rõ ràng cho đến khi các tiêu chí nghiệm thu của nó đạt yêu cầu.

## Thẩm định npm cuối cùng {#final-npm-qualification}

Đóng băng một commit mã nguồn và chuẩn bị lô lưu trữ chính xác của nó. Kiểm tra các biên nhận bằng `--status`. Dành riêng `--finish` cho [nhà phát hành được ủy quyền](../community/contributing.md#release-process) trên registry của Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
# Recover an interrupted GitHub preparation into a clean checkout (creates only the local tag):
pnpm exec xec release <version> --receive <run-id> --workspace /absolute/checkout --prepared-commit <sha>
```

Các tạo phẩm phát hành lớn của GitHub Actions (`8–160 MiB` trên `github.com`)
được truyền luồng qua một yêu cầu ZIP GET nguyên bản có giới hạn trong quá trình
thẩm định Linux, và chỉ dự phòng sang các dải byte `1 MiB` trên tối đa `6` worker
đồng thời (thời gian chờ mỗi yêu cầu `300 s`) nếu GET thất bại trước khi nhận
được byte nào. Các dải đã xác minh được giữ trong bộ nhớ, mức độ đồng thời giảm
một nửa xuống còn `2` qua các lần thử lại khi gặp lỗi `GET failed` tạm thời, và
một dải đơn lẻ bị kẹt sẽ hoàn tất bằng hai dải con mà không phát lại các lượt tải
đã xác minh. Truyền `--native-archive <file>` vào `xec update fetch` hoặc
`xec host-operator` để tái sử dụng tệp ZIP riêng tư đã xác minh sau khi truyền
tải thất bại (tự kiểm tra lại run ID và SHA-256 độc lập). Các tác vụ CI thất
bại được báo cáo rõ ràng trong quá trình chuẩn bị gói lưu trữ, và bên nhận xác
minh toàn bộ SHA-256 của ZIP cùng danh sách tệp cho phép dự kiến chính xác trước
khi ghi các tệp quyền `0600` vào vùng tạm quyền `0700`.

Quá trình chuẩn bị biên dịch và đóng gói một lần, sau đó giữ lại các gói lưu trữ
trước khi kiểm tra ba bên tiêu thụ npm độc lập: runtime tối thiểu, tất cả các gói
công khai cùng lúc và riêng Lumen. Mỗi bên đều xác minh danh tính gói lưu trữ đã
cài đặt và chạy kiểm toán; bên tiêu thụ Lumen cũng kiểm tra SSR, MCP và hành vi
trình duyệt. `release.json` chỉ được ghi sau khi việc nghiệm thu và dọn dẹp thành
công. Một bên tiêu thụ bị từ chối có thể thử nghiệm thu lại với cùng trình tạo và
các byte lưu trữ đó; đầu vào thay đổi hoặc gói lưu trữ bị hỏng sẽ từ chối tái sử dụng.

`--status` và quá trình phát hành xác minh danh mục gói lưu trữ đã được chấp
nhận, các biên nhận tạo và nghiệm thu chuẩn mực, commit mã nguồn, công thức dựng,
chính sách và tệp khóa phần phụ thuộc. Quá trình phát hành không lặp lại việc
biên dịch, kiểm tra bên tiêu thụ hay băm cây runtime. Tiến trình phát hành có thể
sử dụng phiên bản Node hoặc môi trường khác với trình tạo đã ghi nhận. Thiếu
nghiệm thu, dọn dẹp chưa hoàn tất hoặc bằng chứng bị thay đổi sẽ chặn việc phát hành.

Thẩm định runtime là một thao tác tách biệt:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Thao tác này xác minh bản chuẩn bị đã được chấp nhận như lần biên dịch sạch đầu
tiên, thực hiện lần biên dịch độc lập thứ hai, và yêu cầu CI kèm chuyển đổi/hoàn
tác nguyên bản trên các phiên bản Node đã cấu hình. Quá trình đối chiếu, CI và
thẩm định nguyên bản chạy đồng thời và lưu giữ bằng chứng giai đoạn riêng. Một
giai đoạn thất bại hoặc không khả dụng vẫn giữ nguyên trạng thái thất bại hoặc
không khả dụng; việc nghiệm thu npm không thay thế được nó. Các bản cập nhật
runtime được quản lý bắt buộc phải có thẩm định này. Việc hoàn tất thẩm định
runtime không phải là điều kiện tiên quyết để phát hành npm.

Nghiệm thu runtime cũng bao gồm hợp đồng tiếp nhận của bản cài đặt đích:

1. Việc tiếp nhận phát hành từ xa sử dụng giao thức chủ sở hữu thường trú đã xác
   minh và đúng mục tiêu Node mà bản cài đặt đó sẽ dùng. Một ứng dụng đã đóng
   băng tự sở hữu SDK của nó; việc trùng khớp với commit Git của chủ sở hữu không
   phải là hợp đồng tương thích. Thiếu danh tính, giao thức chủ sở hữu không được
   hỗ trợ, bao đóng chưa hoàn chỉnh hoặc khác mục tiêu phải từ chối bàn giao.
   Xem [tiếp nhận phát hành](./releases.md).
2. Các kiểm tra trình biên dịch và linter bao phủ mã nguồn chạy thực tế và toàn
   bộ mẫu thử nghiệm. Các bài kiểm thử máy chủ của Omnitron kế thừa các tùy chọn
   backend nghiêm ngặt của nó; các bài kiểm thử Console sử dụng cấu hình trình
   duyệt của nó. Cả hai đều thuộc quy trình kiểm tra kiểu dữ liệu thông thường
   của không gian làm việc.
3. Thẩm định nguyên bản bàn giao một ứng dụng được xây dựng bằng SDK ứng viên
   thông qua chủ sở hữu thực thi trước đó, xác minh đồ thị phần phụ thuộc riêng
   tư của nó, tái sử dụng bản cài đặt đã xác minh và khôi phục ứng dụng được giữ
   lại. Chỉ riêng việc khớp phiên bản bộ điều khiển không phải là bằng chứng về
   tính tương thích của ứng dụng. Ghi nhận nghiệm thu CLI và Console tách biệt
   với các mẫu thử nghiệm cô lập.

Không tái sử dụng kết quả đạt từ một commit trước đó làm bằng chứng cho commit
đã chọn. Việc chuẩn bị và phát hành không kích hoạt cụm hệ thống. Bất kỳ khoảng
tạm dừng trực tiếp nào nếu cần đều phải có kế hoạch chuyển đổi, xác minh và hoàn
tác rõ ràng trước.

Để xuất SDK cho người bảo trì, hãy chạy cổng khả năng tái tạo từ kho mã nguồn:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Lệnh độc lập này chạy cài đặt đóng băng thông thường và biên dịch hoàn chỉnh
trong hai bản checkout độc lập, sau đó đối chiếu cả runtime đã niêm phong lẫn
từng gói lưu trữ đã chuẩn hóa. Đầu ra thành công chứa `runtime/`,
`sdk/framework-manifest.json`, các gói lưu trữ SDK và `QUALIFICATION.json`. Hãy
xem biên nhận thẩm định là dấu hiệu hoàn tất; một thư mục chưa đầy đủ không phải
là bản xuất được chấp nhận. Nếu không có `--revision`, commit được chọn là `HEAD`.

[Quy trình phát hành của người bảo trì](../community/contributing.md#release-process)
tái sử dụng bản chuẩn bị đã được chấp nhận làm lần biên dịch tái tạo đầu tiên,
trong khi lệnh độc lập thực hiện cả hai lần từ đầu. Hãy xuất từ các gói lưu trữ
đã xác minh. Trạng thái Git sạch không khiến một thư mục biên dịch hiện có trở
thành chuẩn mực: việc phát hành Console giữ lại các tài nguyên băm cũ hơn để các
thẻ đang mở có thể tiếp tục tải các chunk của chúng. Các thế hệ đang được phục
vụ đó không thuộc về một gói lưu trữ SDK mới. Không thay thế các gói lưu trữ
chuẩn bị đã niêm phong bằng một lần đóng gói sau đó từ bản checkout đang làm việc.

## Các bất biến {#invariants}

- Một dự án sở hữu nhiều môi trường/stack; một cấp phát định danh dự án, stack,
  khối lượng công việc, bản sửa đổi và thực thể nút của nó. Tên hiển thị và địa
  chỉ mạng không xác lập quyền sở hữu.
- Kysera phụ trách các thành phần cơ sở dữ liệu và cơ chế di chuyển; Titan cung
  cấp vòng đời, chính sách, hợp đồng và tích hợp tái sử dụng được; Omnitron phụ
  trách ý định và vận hành hạ tầng. Xec phụ trách thực thi và SSH; Prism phụ trách
  tương tác tái sử dụng được.
- CLI, Console và các agent sử dụng cùng hợp đồng máy chủ, quyền hạn, nhật ký
  thao tác và lý do chẩn đoán. Phía client không bao giờ quyết định liệu một thao
  tác có an toàn hay không.
- Mọi thay đổi trạng thái đều được tiếp nhận dựa trên thẩm quyền hiện tại và tài
  nguyên chính xác. Hết thời gian chờ đồng nghĩa với kết quả chưa xác định cho
  đến khi được đối soát, không phải thành công và cũng không phải sự cho phép để phát lại.
- Các ứng dụng đang chạy, thí nghiệm đã ghim, dữ liệu và bằng chứng lịch sử vẫn
  tồn tại qua các đợt nâng cấp phát triển và backend. Việc thay thế chủ sở hữu
  tiến trình đòi hỏi kế hoạch tạm dừng và hoàn tác đã được rà soát. Các bản biên
  dịch từ mã nguồn sử dụng đầu ra cô lập.
- Các tính năng tùy chọn vẫn có thể import độc lập. Một daemon cơ bản không yêu
  cầu agent SDK, trình soạn thảo trên trình duyệt, tài khoản đám mây hay dịch vụ đồng thuận.

## Các cổng bàn giao theo thứ tự {#ordered-delivery-gates}

| Cổng | Ranh giới triển khai và kiến trúc | Bằng chứng nghiệm thu | Phụ thuộc vào |
| --- | --- | --- | --- |
| G00 — Đường cơ sở | Kiểm kê các bản sửa đổi mã nguồn, tạo phẩm đang hoạt động, tiến trình sở hữu, PID/thời gian khởi động của ứng dụng, lược đồ cơ sở dữ liệu, biên nhận sao chép và môi trường thử nghiệm được ghim cố định. Thiết lập môi trường kiểm thử cô lập có thể tái lập và các fixture lỗi. | Danh mục kiểm kê trước/sau, tạo phẩm khôi phục bất biến, không thay thế phần phụ thuộc đang chạy trực tiếp trong quá trình phát triển. | — |
| G01 — Thẩm quyền cụm | Loại bỏ thẩm quyền bầu chọn ẩn danh; gắn danh tính máy với các thao tác được phép. Thay thế các giả định về vai trò dẫn đầu dễ biến động bằng cơ chế điều phối bền vững, ngữ nghĩa lỗi tường minh và cơ chế rào chắn (fencing). Từ chối việc công bố mạng không an toàn bằng thông tin xác thực quản trị viên khởi tạo sẵn. Nêu chính xác mức độ sẵn sàng của cơ sở dữ liệu/điều phối mà cụm yêu cầu. | Các bài kiểm thử giả mạo danh tính, phát lại (replay), epoch cũ, khởi động lại, nhiều controller đồng thời, phân mảnh mạng, mất cơ sở dữ liệu và phản hồi trễ. Không chấp nhận vai trò dẫn đầu hoặc hiệu ứng nào khi thẩm quyền không chắc chắn. | G00 |
| G02 — Vòng đời stack | Dừng có xác nhận từ node với quyền sở hữu chính xác theo dự án/stack/cấp phát, tuần tự hóa và danh tính thao tác bền vững. Giữ nguyên khả năng quan sát từ xa và hạ tầng khi xảy ra lỗi cục bộ. Xử lý thử lại, mất phản hồi, node không thể truy cập và danh tính triển khai cũ mà không làm dừng một stack khác. | Kiểm thử đa node với một node không thể truy cập, lỗi khi dừng, phiên bản thực thể (incarnation) cũ, khởi động lại controller và yêu cầu lặp lại. CLI/Console thống nhất về các kết quả đã dừng, cục bộ và không xác định. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` sở hữu phần triển khai giao thức đã được rà soát bắt nguồn từ `ssh2`, thông tin ghi nhận giấy phép MIT của nó, các hợp đồng client, SFTP và hợp đồng thuê kết nối (connection lease). Xec Core điều chỉnh gói đó cho việc thực thi lệnh; các ứng dụng không thêm một SSH client hay chính sách giao thức nào khác. Kiểm toán các lỗi từ thượng nguồn và nhánh fork thuộc sở hữu; xác minh độ tin cậy, truyền luồng (streaming), PTY/thay đổi kích thước, chuyển tiếp cổng, hủy bỏ và thời hạn. Kiểu công khai và giao thức phải cài đặt và hoạt động từ cùng một gói lưu trữ. | Các fixture tương thích OpenSSH độc lập; xác thực bằng mật khẩu/khóa/agent; sai lệch host-key; truyền dữ liệu Unicode/nhị phân; các kênh song song; áp lực ngược (backpressure); truyền bị gián đoạn; giải phóng tunnel; không rò rỉ tiến trình, bộ mô tả tệp hay bí mật. Kiểm tra ranh giới phần phụ thuộc phân biệt giữa import trực tiếp và các mục khóa bắc cầu. Tái hiện các báo cáo lỗi thượng nguồn liên quan và ghi nhận biện pháp giảm thiểu. | G00; G02 trước khi kích hoạt trên toàn cụm máy |
| G04 — Chính sách truy cập dùng chung | Hoàn thiện cấp quyền theo phạm vi tài nguyên, vai trò tùy chỉnh, từ chối tường minh, trần ủy quyền, thu hồi phiên và đình chỉ tài khoản trong tầng chính sách dùng chung. Tách biệt danh tính con người, dịch vụ và agent; thông tin xác thực máy đặc quyền không thể trở thành ủy quyền người dùng. Thiết kế MFA/SSO như các bộ điều hợp danh tính tùy chọn kèm quy trình đăng ký và khôi phục đã được kiểm thử. | Ma trận cho phép/từ chối giống nhau qua HTTP, Netron, CLI và Console; cô lập liên dự án; thu hồi trực tiếp; kiểm thử leo thang đặc quyền và phiên cũ; kiểm thử tích hợp ứng dụng. | G01 |
| G05 — Giao dịch phát hành | Khám phá tất cả các workspace có thể xuất bản; xác thực các phần xuất (export) và thứ tự phụ thuộc. Đảm bảo chạy thử (dry-run) ở chế độ chỉ đọc, thẻ tiền phát hành (prerelease) chính xác, thay đổi git đúng phạm vi, đẩy thẻ chính xác và xuất bản cục bộ có thể tiếp tục lại mà không ghi đè các phiên bản đã xuất bản. Sửa chữa các điểm vào xuất bản bị thiếu. | Registry thử nghiệm (sandbox) và git remote bao phủ xuất bản bị gián đoạn, phiên bản đã tồn tại, thẻ phân kỳ, cây thư mục bẩn (dirty tree), chạy lại và tiền phát hành; danh mục gói không bỏ sót mục nào. Việc xuất bản vẫn là một thao tác riêng biệt của người vận hành. | G00 |
| G06 — Tích hợp registry | Phát hành các tạo phẩm Xec/Kysera đã xác minh, sử dụng các phiên bản từ registry trong bảng kê khai (manifest) của Omnitron và ứng dụng, đồng thời loại bỏ các đường dẫn anh em/ghi đè vendor tại thời điểm phát hành. Bảo lưu các workspace phát triển có chủ đích như một chế độ tường minh. Giữ cho các migration có thể truy cập thông qua lớp facade của Omnitron. | Cài đặt/xây dựng/kiểm thử sạch từ các tệp tarball khi không có các kho lưu trữ anh em; bảng kê khai và tệp khóa khớp nhau; kiểm tra bao đóng runtime và migration cho mọi ứng dụng. | G03, G04, G05 |
| G07 — Các cổng chất lượng bắt buộc | Sửa các lỗi lint/kiểu dữ liệu, fixture lỗi thời và các lệnh kiểm thử che giấu lỗi. Yêu cầu kiểm tra lint, trình biên dịch, kiểm thử đơn vị/tích hợp/bảo mật có ý nghĩa, phần xuất của gói, tài liệu và kiểm tra cài đặt sạch trong CI. Cô lập các fixture dịch vụ và giữ nguyên lỗi gốc khi dọn dẹp. | Các bài kiểm thử thất bại làm trượt CI; các fixture bắt buộc không khả dụng báo lỗi rõ ràng; ma trận Node/nền tảng được hỗ trợ vượt qua kiểm tra; trang web được xây dựng thành công cùng các kiểm tra liên kết/nội dung. | G01–G06; mở rộng cho mọi cổng tiếp theo |
| G08 — Chẩn đoán bền vững | Hoàn thiện xác nhận nhật ký/chỉ số/kiểm toán, hàng đợi giới hạn dung lượng, báo hiệu lỗi và ngân sách truy vấn. Bảo toàn chính xác dấu thời gian/ranh giới nhiều dòng, danh tính khử trùng lặp và các khoảng trống lịch sử tường minh. Thêm con trỏ có thể tiếp tục lại và bộ điều hợp thông báo Titan với khả năng gửi bền vững, thử lại và khả năng hiển thị thư chết (dead-letter). | Kiểm thử sập/quá thời gian/phát lại/tải cao, đối soát từ nguồn đến cơ sở dữ liệu, hành vi bộ nhớ/lưu trữ bị giới hạn, mã chẩn đoán giống hệt nhau trong CLI/Console. Các hiệu ứng nhạy cảm đều có bằng chứng kiểm toán bền vững hoặc bị từ chối. | G01, G02, G04 |
| G09 — Cấu trúc liên kết chuẩn | Hoàn thiện các mô hình môi trường, cấp phát, liên kết tài nguyên và định tuyến, bao gồm Docker/bare-metal/đa node và các hợp đồng dịch vụ liên dự án được cô lập. Mở rộng trình chỉnh sửa cấu trúc liên kết và mô hình đọc hiện có; không tạo thêm sổ đăng ký dự án song song. | Cấu hình di động khứ hồi (round-trip); quyền sở hữu rõ ràng không mơ hồ; các cạnh phụ thuộc từ bằng chứng khai báo và quan sát; phân biệt bằng chứng cũ/thiếu; trình chỉnh sửa truy cập được ở cả kích thước màn hình hẹp và rộng. | G02, G04, G08 |
| G10 — Thao tác bền vững và khôi phục | Tái sử dụng một vòng đời lập kế hoạch/tiếp nhận/thực thi/xác minh được lưu trữ bền vững cho triển khai, di chuyển, thay thế và mở rộng quy mô. Bổ sung rào chắn phiên bản thực thể node, giữ chỗ tài nguyên, miền lỗi, nhóm dự phòng, ngân sách sẵn sàng và cơ chế bù trừ. Khôi phục có trạng thái (stateful) yêu cầu hợp đồng dữ liệu và rào chắn đặc thù theo nhà cung cấp. | Controller sập ở mọi bước chuyển trạng thái; gửi trùng lặp; mất node; cạn kiệt dung lượng; tiến trình sở hữu cũ; thay thế không trạng thái an toàn; diễn tập khôi phục và quay lui có trạng thái đặc thù theo nhà cung cấp. Không phát lại mù quáng hay chuyển đổi dự phòng dữ liệu tự động. | G01, G02, G08, G09 |
| G11 — Tự động hóa Xec | Lưu trữ các bản sửa đổi thực thi và đầu vào bất biến, hiển thị xác thực/tiến độ/đầu ra, đồng thời bổ sung lập lịch bền vững/tiếp nhận webhook. Tách biệt công việc có thể khởi động lại khỏi các hiệu ứng cần đối soát. Thực thi không đáng tin cậy sử dụng ranh giới cô lập thực sự với ngân sách tài nguyên và bí mật. | Tương đồng giữa CLI/Console; từ chối tạo phẩm bị giả mạo; hành vi hủy/khởi động lại; khử trùng lặp kích hoạt; ranh giới chống thoát sandbox; giới hạn đầu ra và mức tiêu thụ tài nguyên. | G03, G04, G08, G10 |
| G12 — Bộ điều hợp agent | Các bộ điều hợp SDK nhà cung cấp tùy chọn sử dụng cùng danh tính được ủy quyền và hợp đồng thao tác đã được rà soát. Hỗ trợ phân tích nhật ký, chỉ số, cấu trúc liên kết và cảnh báo trước khi thực thi đặc quyền. Phân giải xác thực gói đăng ký/API từ các hợp đồng nhà cung cấp được hỗ trợ mà không kế thừa token quản trị viên. | Thực thi giới hạn theo công cụ, tài nguyên, thời gian và ngân sách trên máy chủ; quyền cấp bị thu hồi sẽ chặn các hiệu ứng tiếp theo; phê duyệt kế hoạch chính xác; kiểm toán có thể tái lập; không cho phép vượt rào terminal tùy ý. | G04, G08, G10, G11 |
| G13 — Tệp và terminal | Giữ nguyên mô hình hai/nhiều khung trong khi bổ sung các luồng truyền Netron hiệu quả, sao chép giữa các node có thể tiếp tục lại, kiểm tra xung đột/phiên bản, xem trước có giới hạn và chỉnh sửa an toàn. Hoàn thiện phản hồi vòng đời SSH và khôi phục/gắn lại phiên được ủy quyền tường minh. | Sao chép/chỉnh sửa trên node thực với thay đổi quyền, hủy bỏ, kết nối lại, truyền dở dang và chỉnh sửa đồng thời; kiểm thử thoát đường dẫn/symlink; quyền sở hữu và hết hạn phiên; xác minh bằng bàn phím và kích thước di động. | G03, G04, G08 |
| G14 — Tính nhất quán sản phẩm Console | Áp dụng một mô hình tương tác Prism thống nhất cho điều hướng, bảng, bộ lọc, menu, hộp thoại, nhật ký, cấu trúc liên kết, chỉ số, tệp và SSH. Xác nhận tức thì, tiến độ thao tác, thử lại/hủy và các lỗi có thể hành động cùng chia sẻ trạng thái backend. Giới hạn phạm vi lệnh bàn phím mà không bẫy tiêu điểm (focus); hiển thị các phím tắt dễ khám phá. Giảm kích thước gói tải ban đầu theo ranh giới năng lực. | Các luồng trình duyệt cho phạm vi quản trị viên/người vận hành/người xem/tùy chỉnh, sử dụng chỉ bằng bàn phím, khôi phục tiêu điểm, nhãn trình đọc màn hình, khung nhìn hẹp/rộng, kết nối lại và thao tác chậm/lỗi; đo lường ngân sách gói tải và kết xuất. | G02, G04, G08–G13 |
| G15 — Nghiệm thu phối hợp | Xây dựng các bản ứng viên đóng kín, xác minh mở rộng migration và quay lui, kích hoạt backend mà không thay đổi tiến trình sở hữu ứng dụng khi có thể, sau đó xác thực các ứng dụng và giao diện công khai. Xuất bản đầy đủ tài liệu gói/API/vận hành và ghi chú phát hành với các ranh giới còn lại được nêu chính xác. | Bộ kiểm thử cài đặt sạch đầy đủ, xây dựng trang web, kiểm tra vai trò/SSH/tệp/triển khai qua CLI và Console thực tế, danh tính ứng dụng ổn định, đối soát sao chép và biên nhận, các tạo phẩm thử nghiệm được bảo vệ không thay đổi. | G00–G14 |

G05 có thể được chuẩn bị trong khi không có thay đổi runtime nào đang chờ xử lý. G07 mở rộng
theo từng cổng được triển khai; nó không bị trì hoãn đến cuối cùng. Tiến độ diễn ra thông qua
các commit nhỏ, dễ rà soát. Các phiên bản gói chỉ trở thành ứng viên phát hành sau khi runtime,
kiểu công khai và các tạo phẩm đã đóng gói của chúng vượt qua cùng các hợp đồng. Tính tương thích
SDK cũng đòi hỏi việc nâng cấp và quay lui ứng dụng thông qua cùng tiến trình sở hữu thường trú,
bao gồm cả bản cài đặt phát triển có đường dẫn khởi động (bootstrap) giữ nguyên không đổi.
Ghi nhận năng lực `applicationRuntimeResolution: 1` của tiến trình sở hữu tách biệt với phiên bản
backend. Việc khởi động tiến trình sở hữu mới và import từ shell mới không đủ điều kiện xác nhận
quá trình chuyển đổi đó.

## Hợp đồng kích hoạt và quay lui {#activation-and-rollback-contract}

Mỗi bản ghi kích hoạt nêu tên digest hiện tại và ứng viên, các tiến trình bị ảnh hưởng,
thay đổi cấu hình/lược đồ, các lệnh chính xác, thời hạn sẵn sàng, các đầu dò nghiệm thu,
điều kiện kích hoạt quay lui và các lệnh quay lui. Thực hiện sao lưu trước khi chuyển đổi và
xác minh tạo phẩm quay lui trước khi yêu cầu tạm dừng. Không coi việc bàn giao chỉ riêng backend
là quyền để thay thế tiến trình sở hữu thực thi hoặc khởi động lại các ứng dụng.

Các thay đổi lược đồ bổ sung tương thích vẫn được giữ nguyên khi quay lui tệp nhị phân; việc
quay lui lược đồ mang tính phá hủy đòi hỏi một quyết định khôi phục dữ liệu riêng biệt. Xác minh
các tệp nhị phân cũ và mới được hỗ trợ trên lược đồ đã mở rộng. Đối với các thay đổi vòng đời
từ xa, hãy duy trì khả năng quan sát và khôi phục ngay cả khi một node không thể xác nhận hiệu ứng.

Bản ghi phát hành phải phân biệt rõ giữa lỗi, trạng thái chờ miền sẵn sàng và bằng chứng
không khả dụng. Bản ghi không được tuyên bố thành công chỉ từ một chỉ báo tiến trình màu xanh,
che giấu cảnh báo bằng cách hạ thấp ngưỡng, hoặc suy diễn rằng một tiến trình không thể truy cập
đã dừng lại. Các danh tính thử nghiệm hiện có và các khoảng trống lịch sử vẫn được giữ nguyên.

### Triển khai một nhóm thay đổi {#roll-out-a-group-of-changes}

Chọn một commit mã nguồn sạch cho đợt phát hành và chờ lượt chạy CI của nó. Xây dựng cho
từng hệ điều hành, kiến trúc và runtime Node mục tiêu. Ghi nhận riêng rẽ bản sửa đổi hiện tại
của backend, tiến trình sở hữu và Console, cùng với danh tính và tình trạng của ứng dụng. Việc
bàn giao backend có thể nâng cấp controller trong khi tiến trình sở hữu hiện tại vẫn tiếp tục
chạy các ứng dụng.

Cập nhật một node kiểm thử trước tiên. Trước khi chuyển sang node tiếp theo, hãy kiểm tra RPC
đã xác thực, các xác nhận sao chép đang tiến triển, việc truyền tải một bản ghi nhật ký mới và
tình trạng ứng dụng so với đường cơ sở. Trên một controller phục vụ Console, hãy xác minh thêm
phiên bản tài nguyên đã xuất bản và kiểm tra trực tiếp phần UI bị ảnh hưởng. Nếu một tính năng
mới yêu cầu một tiến trình sở hữu khác hoặc khởi động lại Console, hãy lập tài liệu về các tiến trình
bị ảnh hưởng, tiêu chí dừng, tạo phẩm quay lui và ngân sách khôi phục trước khi mở cửa sổ bảo trì đó.
Ghi nhận bản sửa đổi được chấp nhận gần nhất cho từng thành phần và từng node.

## Hợp đồng tài liệu {#documentation-contract}

Cập nhật tài liệu của lớp sở hữu cùng với mã nguồn: Xec cho thực thi,
Kysera cho các thành phần cơ sở dữ liệu, Titan cho tích hợp tái sử dụng, Omnitron cho
vận hành và Console, và các kho lưu trữ ứng dụng cho hành vi đặc thù miền.
Cung cấp trước một luồng chạy ngắn gọn, sau đó đến cấu hình, ngữ nghĩa lỗi/khôi phục,
quyền hạn và ví dụ. Tài liệu framework công khai sử dụng các dự án mẫu
chung; chi tiết triển khai riêng tư thuộc về bằng chứng vận hành bên ngoài gói.

Kiến trúc chi tiết vẫn nằm trong [Control plane có khả năng chống chịu](./resilient-control-plane.md).
Kế hoạch này cung cấp thứ tự bàn giao và các cổng nghiệm thu, không phải một kiến trúc thay thế.


## Bằng chứng triển khai hiện tại {#current-implementation-evidence}

CI so sánh các artifact phát hành từ hai bản checkout độc lập. Omnitron 0.4.49
sử dụng các hợp đồng Xec `^0.13.11` đã xuất bản cho việc kiểm tra và chấm dứt tài nguyên
thực thi bền vững, tạo bản phát hành được lưu giữ, và API `@xec-sh/ssh` riêng biệt
(với `scripts/ci/workspace-build.mjs` xác minh đồ thị tác vụ Turbo và mã băm đầu vào,
Xec xác thực source map tự chứa bên trong các tệp lưu trữ phát hành đã đóng gói,
phạm vi kiểm thử CI cài đặt khép kín đối với `@omnitron-dev/omnitron/storage-bootstrap`
và gắn kết mất lease thông qua `node test/runtime/storage-bootstrap.js dist`, cùng
các kiểm tra phân trang S3 của `titan-storage` từ chối danh sách trả về mã khác 200 một phần hoặc danh sách
`StartAfter`/`Delimiter` có cận dưới trước khi tất toán hạn mức).
Tệp lockfile đã commit ghi lại các phiên bản đã phân giải và tính toàn vẹn. Bước chuẩn bị
phát hành kiểm tra cả khai báo lẫn phiên bản đã cài đặt trước khi thay đổi
phiên bản hoặc build. Bước thẩm định kiểm tra các tệp lưu trữ thực tế và đồ thị phụ thuộc
đã cài đặt; biên nhận của một bản phát hành trước đó không đủ điều kiện thẩm định cho một
ứng viên đã thay đổi. Luồng bàn giao npm gồm:

1. Xuất bản và xác minh các gói Xec cung cấp các hợp đồng đó.
2. Tạo lockfile registry thực và xác minh bản cài đặt Omnitron đóng băng.
   Các alias mã nguồn được dùng trong kiểm thử cô lập không đáp ứng cổng này.
3. Chuẩn bị lô tệp lưu trữ khép kín của Omnitron và xác minh chính xác các consumer npm của nó.
   Chỉ xuất bản sau khi đã xác nhận nghiệm thu, dọn dẹp và các biên nhận chuẩn.
4. Thẩm định các consumer tài liệu dựa trên các phiên bản Lumen và Prism đã xuất bản.

Trước khi cập nhật một runtime được quản lý, hãy hoàn tất riêng biệt việc so sánh bản build
độc lập, CI và quá trình chuyển đổi/khôi phục gốc trên các phiên bản Node đã chọn.
Chỉ tái sử dụng bằng chứng thông qua hợp đồng danh tính đầu vào đã xác minh của recipe, sau đó
áp dụng kế hoạch chuyển đổi và khôi phục đã được rà soát của bản cài đặt. Quá trình thẩm định
có thể chạy song song với việc bàn giao npm; việc xuất bản không chứng nhận rằng quá trình thẩm định đã đạt.

Đây là các yêu cầu về phụ thuộc và nghiệm thu, không phải tuyên bố thực tế rằng một ứng viên
được chọn đã được xuất bản, đã được thẩm định cho các thay đổi runtime hoặc đang hoạt động.

Chạy `pnpm audit --audit-level low` để kiểm tra các phụ thuộc runtime và phát triển,
và `pnpm check:packages` để xác minh mọi export công khai bên trong các tệp lưu trữ đã đóng gói.
Ngoài ra, CI và bước chuẩn bị phát hành còn cài đặt các tệp lưu trữ thực tế vào một consumer npm
độc lập và kiểm toán các phụ thuộc production của nó: các ghi đè workspace không bảo vệ được
một consumer đã xuất bản. KB xuất bản cây phụ thuộc trích xuất đã được kiểm thử của nó bằng
bundled dependencies chuẩn của npm. Bước tiếp nhận của framework kiểm tra danh tính, tệp và
các cạnh phụ thuộc đã khai báo của mọi gói đi kèm, cả trong bản cài đặt npm lẫn sau khi đồ thị
ứng dụng di động được hiện thực hóa. Các gói gộp chưa khai báo, tệp bị thay đổi, phụ thuộc
bị thiếu và liên kết lưu trữ vẫn bị từ chối.
Mỗi đích vẫn cần danh tính runtime, bằng chứng khởi chạy và bản ghi triển khai riêng.

G09 và G14 bao gồm một kiểm tra bằng Chromium đối với thành phần tô-pô production và
worker định tuyến của nó. Chạy `pnpm --filter @omnitron/console test:browser` sau khi cài đặt
Playwright Chromium. Fixture kiểm thử các dịch vụ dùng chung ở các kích thước 320, 768 và 1440 pixel
CSS. Tất cả các liên kết được khai báo phải được kết xuất, ranh giới của bảng điều khiển và trình kiểm tra phải vừa khung, và
các vị trí được thay đổi bằng con trỏ hoặc bàn phím phải được giữ nguyên sau khi tải lại trang. Trên một bản cài đặt
đang chạy, hãy so sánh thêm số lượng liên kết được kết xuất với danh mục tài nguyên và mở
một kết nối để kiểm tra bằng chứng của nó. Xem [các điều khiển tô-pô](./console.md#topology).

Đối với [chế độ xem Hệ thống](./console.md#system), hãy đọc một snapshot mới trên từng node
báo cáo, sau đó so sánh hostname và PID của daemon với cùng đích đó được chọn thông qua
controller trong CLI và Console. CI kiểm tra rằng một danh tính máy có thể báo cáo
host của chính nó và không thể sử dụng phương thức hướng người dùng để chuyển tiếp yêu cầu tới node thứ ba.

Các kiểm thử nghiệm thu HTTP của daemon kiểm tra tính sẵn sàng và khả năng hoạt động công khai (liveness và readiness), lỗi xác thực cho năm Health RPC chi tiết, cũng như quyền đọc của con người và máy. Các kiểm thử sao chép sử dụng một peer TCP thực để lộ outbox không được bảo vệ và xác minh rằng controller từ chối nó. Xác nhận chỉ dành cho máy và đối soát quản trị có các kiểm thử riêng biệt. Các kiểm thử khôi phục WAL bao gồm mất xác nhận, phản hồi một phần, lỗi đĩa và loại bỏ do đầy dung lượng.

G05 sử dụng các thao tác phát hành của Xec cho việc khám phá workspace, chuẩn bị tệp lưu trữ
bất biến, xác minh tag và đối soát registry. CI diễn tập các kịch bản xuất bản bị gián đoạn,
tiếp tục lại, xung đột digest, kênh RC và tag không liên quan trên các endpoint Git và npm
cô lập. Xem [quy trình phát hành của người bảo trì](../community/contributing.md#release-process).

G01 và G02 triển khai cơ chế tiếp nhận người nhận có chữ ký cho các thao tác dừng stack được quản lý và khôi phục các bản phát hành ứng dụng được lưu giữ. PostgreSQL
xác định leader hiện tại và SQLite lưu giữ epoch cao nhất của mỗi người nhận.
Kiểm thử tiếp quản chuyển giao quyền lãnh đạo sau bước ứng dụng và xác minh rằng
controller cũ không thể thu hồi hạ tầng, ngay cả sau khi tạo lại
người nhận. Các phương thức giao thức node yêu cầu danh tính máy. Việc chuyển giao quyền lãnh đạo
yêu cầu quản trị viên. CLI và Console hiển thị node, epoch và kết quả biên nhận.
Nghiệm thu khôi phục chuyển giao một lease PostgreSQL thực giữa các lần khởi chạy ứng dụng liên tiếp và kiểm tra rằng controller cũ không thể điều phối lần khởi chạy tiếp theo. Các kiểm thử chủ sở hữu chạy trên các tiến trình thực và bằng chứng phát hành. Kích hoạt fleet và nghiệm thu đầu-cuối trực tiếp là các cổng riêng biệt. Các cấp phát trước đó
yêu cầu bằng chứng sở hữu rõ ràng. Việc cấp phát tài nguyên, định tuyến và khôi phục có trạng thái
vẫn cần cơ chế fencing đặc thù cho từng thao tác.

Ứng viên Xec 0.13 của G03 chuyển phần triển khai giao thức vào `@xec-sh/ssh`.
Đây là một fork thuộc sở hữu nội bộ có nguồn gốc từ `ssh2`, giữ nguyên ghi công MIT gốc;
đây không phải là một giao thức SSH mới được phát minh. Gói này sở hữu xác thực,
xác minh host, kênh, SFTP, chuyển tiếp cổng và các lease kết nối. Core sở hữu
lớp thích ứng thực thi và ánh xạ các lỗi từ xa vào hợp đồng kết quả chung của nó.
Các ứng dụng SSH trực tiếp nhập gói dùng chung này; tự động hóa của Omnitron sử dụng
adapter của Core và trình điều khiển terminal của nó sử dụng `SSHClient`.

Chính sách tin cậy và xác thực là một phần của danh tính kết nối. Một kết nối trong pool
sẽ xác thực lại độ tin cậy trước khi cho mượn mới; việc từ chối tin cậy sẽ ngăn công việc mới
mà không âm thầm chấm dứt một lease đang hoạt động khác. Kiểm tra host nghiêm ngặt
là mặc định. Các lệnh, listener chuyển tiếp và tác vụ truyền tải giữ nguyên
giới hạn yêu cầu và cơ chế hủy riêng của chúng. Sau khi một lệnh được gửi đi, việc mất kết nối truyền tải
có thể khiến kết quả của nó không xác định; việc hủy không phải là bằng chứng cho thấy tiến trình từ xa
đã dừng và không bao giờ cho phép tự động chạy lại. Các tunnel đang hoạt động giữ nguyên lease của chúng
qua các thời hạn nhàn rỗi và thời hạn vòng đời. Việc dọn dẹp thông thường tiếp tục sau khi giải phóng, và
các lỗi dọn dẹp vẫn có thể quan sát được đối với chủ sở hữu.

Các kiểm thử peer độc lập và artifact đã cài đặt của gói này bao phủ gói tin sai định dạng,
tràn cửa sổ nhận, ghi đệm trong lúc đóng kênh, ghi ChaCha lồng nhau,
xử lý phản hồi và đóng SFTP, xác thực, độ tin cậy khóa host
và dọn dẹp có giới hạn. Kết quả kiểm thử thành công trên mã nguồn là bằng chứng cho các đầu vào mã nguồn đó;
nó không xác lập việc nghiệm thu các tệp lưu trữ npm trong tương lai. G03 và G06 yêu cầu
các kiểm thử tương tự và các lệnh import consumer công khai đối với bao đóng gói Core/SSH đã chọn,
không có alias mã nguồn anh em nào cung cấp một hợp đồng bị thiếu. Sau khi
kích hoạt, hãy ghi lại phiên bản đang chạy và lặp lại các kiểm tra vai trò, khóa host và phiên
thông qua CLI và Console trên các node đích.
