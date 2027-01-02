---
id: "vi/omnitron/release-readiness"
slug: "/vi/docs/omnitron/release-readiness"
title: "Mức độ sẵn sàng phát hành"
description: "Kế hoạch triển khai và nghiệm thu theo thứ tự cho control plane, lớp thực thi, bảo mật, Console và các tích hợp gói."
locale: "vi"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "f773a777ed84bbf8"
---

# Mức độ sẵn sàng phát hành {#release-readiness}

Trang này định nghĩa các cổng triển khai và nghiệm thu. Đây không phải là báo cáo
trạng thái phát hành trực tiếp. Mỗi cổng đều cần mã nguồn, kiểm thử đối kháng,
tài liệu và xác minh ở dạng đóng gói. Việc kích hoạt trên một bản cài đặt cần có
hồ sơ đã qua rà soát riêng. Hãy theo dõi riêng biệt các trạng thái **đã triển khai**,
**đã xác minh** và **đã kích hoạt**: một bài kiểm thử trên mã nguồn đạt yêu cầu
không chứng minh rằng hệ thống máy chủ đang chạy đã nhận được bản sửa lỗi. Hãy sử dụng
biên nhận thẩm định của bản ứng viên và trạng thái của từng bản cài đặt cho các quyết định đó.

Phạm vi bao gồm các yếu tố cản trở phát hành đã biết và các giới hạn sản phẩm đã
được xác định trước đó. Không âm thầm trì hoãn một hạng mục bằng cách đổi tên nó thành
tính năng lộ trình. Nếu một phụ thuộc bên ngoài ngăn cản việc hoàn thành, hãy ghi lại
chính xác phụ thuộc đó và giữ tính năng ở trạng thái không khả dụng hoặc giới hạn
tường minh cho đến khi đạt các tiêu chí nghiệm thu.

## Thẩm định npm cuối cùng {#final-npm-qualification}

Đóng băng một commit mã nguồn và chuẩn bị đúng lô tệp lưu trữ của commit đó. Kiểm tra
các biên nhận bằng `--status`. Chỉ dành `--finish` cho [nhà phát hành được ủy quyền](../community/contributing.md#release-process) trên registry Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
# Recover an interrupted GitHub preparation into a clean checkout (creates only the local tag):
pnpm exec xec release <version> --receive <run-id> --workspace /absolute/checkout --prepared-commit <sha>
```

Các artifact phát hành lớn của GitHub Actions (`8–160 MiB` trên `github.com`) được tải
xuống theo từng dải byte `1 MiB` qua tối đa `6` worker đồng thời (thời gian chờ mỗi
yêu cầu là `300 s`), giữ lại các dải đã xác minh trong bộ nhớ và giảm một nửa mức độ
đồng thời xuống còn `2` qua tối đa `2` lần thử lại khi gặp lỗi `GET failed` tạm thời;
bên nhận xác minh toàn bộ SHA-256 của tệp ZIP và đúng danh sách tệp được phép theo
kế hoạch trước khi ghi các tệp `0600` vào vùng dàn dựng `0700`.

Quá trình chuẩn bị build và đóng gói một lần, sau đó giữ lại các tệp lưu trữ trước
khi kiểm tra ba đối tượng tiêu thụ npm độc lập: runtime tối thiểu, tất cả các gói công
khai cùng nhau và riêng Lumen. Mỗi đối tượng xác minh danh tính các tệp lưu trữ đã
cài đặt và chạy kiểm tra bảo mật (audit); đối tượng tiêu thụ Lumen cũng kiểm tra hành
vi SSR, MCP và trình duyệt. `release.json` chỉ được ghi sau khi nghiệm thu và dọn dẹp
thành công. Một đối tượng tiêu thụ bị từ chối có thể thử lại quá trình nghiệm thu với
cùng producer và cùng các byte tệp lưu trữ; các đầu vào bị thay đổi hoặc tệp lưu trữ
bị hỏng sẽ bị từ chối tái sử dụng.

`--status` và quá trình xuất bản xác minh danh mục tệp lưu trữ đã được chấp nhận, các
biên nhận producer và nghiệm thu chuẩn tắc, commit mã nguồn, công thức (recipe), chính
sách và tệp khóa phụ thuộc. Quá trình xuất bản không lặp lại các bước build, kiểm tra
đối tượng tiêu thụ hay băm cây runtime. Tiến trình xuất bản có thể sử dụng phiên bản
Node hoặc môi trường khác với producer đã ghi nhận. Thiếu nghiệm thu, dọn dẹp chưa
hoàn tất hoặc bằng chứng bị thay đổi sẽ chặn quá trình xuất bản.

Thẩm định runtime là một thao tác tách biệt:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Thao tác này xác minh bản chuẩn bị đã được chấp nhận như bản build sạch đầu tiên, thực
hiện bản build độc lập thứ hai, và yêu cầu CI cùng quy trình chuyển đổi/khôi phục gốc
trên các phiên bản Node đã cấu hình. Các bước so sánh, CI và thẩm định gốc chạy đồng
thời và lưu giữ bằng chứng giai đoạn riêng của chúng. Một giai đoạn thất bại hoặc không
khả dụng vẫn giữ nguyên trạng thái thất bại hoặc không khả dụng; việc chấp nhận npm
không thay thế cho bước này. Các bản cập nhật runtime được quản lý bắt buộc phải có
thẩm định này. Việc hoàn tất thẩm định runtime không phải là điều kiện tiên quyết để
xuất bản npm.

Nghiệm thu runtime cũng bao gồm hợp đồng tiếp nhận của bản cài đặt đích:

1. Tiếp nhận bản phát hành từ xa sử dụng giao thức owner thường trú đã được xác minh
   và đúng đích Node mà bản cài đặt đó sẽ sử dụng. Một ứng dụng đã đóng băng tự sở hữu
   SDK của nó; việc khớp với Git commit của owner không phải là hợp đồng tương thích.
   Thiếu danh tính, giao thức owner không được hỗ trợ, closure chưa đầy đủ hoặc đích
   khác biệt đều phải từ chối phân phối. Xem [tiếp nhận bản phát hành](./releases.md).
2. Các kiểm tra trình biên dịch và linter bao phủ mã sản xuất và toàn bộ các fixture
   kiểm thử. Các kiểm thử server của Omnitron kế thừa các tùy chọn backend nghiêm ngặt
   của nó; các kiểm thử Console sử dụng cấu hình trình duyệt của nó. Cả hai đều thuộc
   về kiểm tra kiểu (typecheck) thông thường của workspace.
3. Thẩm định gốc phân phối một ứng dụng được build bằng SDK ứng viên thông qua execution
   owner trước đó, xác minh đồ thị phụ thuộc riêng tư của nó, tái sử dụng bản cài đặt
   đã xác minh và khôi phục ứng dụng được lưu giữ. Chỉ riêng phiên bản controller khớp
   nhau không phải là bằng chứng về tính tương thích của ứng dụng. Ghi nhận nghiệm thu
   CLI và Console tách biệt khỏi các fixture cô lập.

Không tái sử dụng kết quả đạt từ một commit trước đó làm bằng chứng cho commit được
chọn. Việc chuẩn bị và xuất bản không kích hoạt hệ thống máy chủ đang chạy. Mọi khoảng
tạm dừng trực tiếp bắt buộc đều cần một kế hoạch chuyển đổi, xác minh và khôi phục rõ
ràng trước tiên.

Để xuất SDK cho người bảo trì, hãy chạy cổng tái lập từ kho mã nguồn:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Lệnh độc lập này chạy quy trình cài đặt đóng băng thông thường và build đầy đủ trong
hai bản checkout độc lập, sau đó so sánh cả runtime đã niêm phong lẫn từng tệp lưu trữ
gói đã chuẩn hóa. Kết quả thành công chứa `runtime/`, `sdk/framework-manifest.json`,
các tệp lưu trữ SDK và `QUALIFICATION.json`. Hãy coi biên nhận thẩm định là dấu hiệu
hoàn tất; một thư mục chưa đầy đủ không phải là bản xuất được chấp nhận. Nếu không có
`--revision`, commit được chọn là `HEAD`.

[Quy trình phát hành cho người bảo trì](../community/contributing.md#release-process)
tái sử dụng bản chuẩn bị đã được chấp nhận làm bản build tái lập đầu tiên, trong khi
lệnh độc lập tạo mới cả hai từ đầu. Hãy xuất từ các tệp lưu trữ đã xác minh. Trạng
thái Git sạch không làm cho một thư mục build hiện có trở nên chuẩn tắc: quá trình xuất
bản Console giữ lại các tài nguyên đã băm cũ hơn để các tab đang mở có thể tiếp tục tải
các chunk của chúng. Các thế hệ đang được phục vụ đó không thuộc về một tệp lưu trữ SDK
mới. Không thay thế các tệp lưu trữ chuẩn bị đã niêm phong bằng một bản đóng gói sau đó
của một working checkout.

## Các bất biến {#invariants}

- Một dự án sở hữu nhiều môi trường/stack; một lượt cấp phát xác định dự án, stack,
  workload, bản sửa đổi và node incarnation của nó. Tên hiển thị và địa chỉ mạng không
  xác lập quyền sở hữu.
- Kysera sở hữu các thành phần cơ bản của cơ sở dữ liệu và cơ chế di trú; Titan cung
  cấp vòng đời, chính sách, hợp đồng và tích hợp có thể tái sử dụng; Omnitron sở hữu ý
  định hạ tầng và vận hành. Xec sở hữu lớp thực thi và SSH; Prism sở hữu tương tác có
  thể tái sử dụng.
- CLI, Console và các agent sử dụng cùng hợp đồng server, quyền hạn, nhật ký thao tác
  và lý do chẩn đoán. Client không bao giờ tự quyết định liệu một thao tác có an toàn
  hay không.
- Mọi thay đổi trạng thái (mutation) đều được tiếp nhận dựa trên thẩm quyền hiện tại
  và các tài nguyên chính xác. Hết thời gian chờ đồng nghĩa với kết quả chưa xác định
  cho đến khi được đối soát, không phải thành công và cũng không phải quyền phát lại.
- Các ứng dụng đang chạy, các thử nghiệm đã ghim, dữ liệu và bằng chứng lịch sử vẫn
  tồn tại qua các đợt nâng cấp phát triển và nâng cấp backend. Việc thay thế process-owner
  đòi hỏi một kế hoạch tạm dừng và khôi phục đã qua rà soát. Các bản build từ mã nguồn
  sử dụng đầu ra cô lập.
- Các tính năng tùy chọn vẫn có thể được import độc lập. Một daemon cơ bản không yêu
  cầu agent SDK, trình soạn thảo trên trình duyệt, tài khoản đám mây hay dịch vụ đồng
  thuận.

## Các cổng bàn giao theo thứ tự {#ordered-delivery-gates}

| Cổng | Ranh giới triển khai và kiến trúc | Bằng chứng nghiệm thu | Phụ thuộc vào |
| --- | --- | --- | --- |
| G00 — Đường cơ sở | Kiểm kê các bản sửa đổi mã nguồn, tạo phẩm đang hoạt động, chủ sở hữu, PID/thời điểm khởi chạy ứng dụng, lược đồ cơ sở dữ liệu, biên nhận nhân bản và môi trường thử nghiệm được ghim cố định. Thiết lập môi trường kiểm thử cô lập có thể tái lập và các fixture mô phỏng lỗi. | Bản kiểm kê trước/sau, các tạo phẩm khôi phục bất biến, không thay thế phần phụ thuộc đang chạy trong quá trình phát triển. | — |
| G01 — Thẩm quyền cụm | Loại bỏ thẩm quyền bầu chọn ẩn danh; ràng buộc danh tính máy với các thao tác được phép. Thay thế các giả định quyền lãnh đạo dễ bay hơi bằng cơ chế điều phối bền vững, ngữ nghĩa lỗi tường minh và cơ chế rào chắn (fencing). Từ chối công bố mạng không an toàn khi dùng thông tin xác thực quản trị viên khởi tạo sẵn. Nêu rõ mức độ sẵn sàng của cơ sở dữ liệu/điều phối mà cụm yêu cầu. | Các bài kiểm thử giả mạo danh tính, phát lại (replay), epoch cũ, khởi động lại, nhiều bộ điều phối đồng thời, phân mảnh mạng, mất cơ sở dữ liệu và phản hồi trễ. Không chấp nhận quyền lãnh đạo hoặc hiệu ứng nào khi thẩm quyền chưa chắc chắn. | G00 |
| G02 — Vòng đời stack | Dừng có xác nhận từ node với quyền sở hữu chính xác theo dự án/stack/phân bổ, tuần tự hóa và danh tính thao tác bền vững. Bảo toàn khả năng quan sát từ xa và hạ tầng khi xảy ra lỗi một phần. Xử lý thử lại, mất phản hồi, node không thể truy cập và danh tính triển khai cũ mà không làm dừng một stack khác. | Các bài kiểm thử đa node với một node không thể truy cập, lỗi dừng, incarnation cũ, khởi động lại bộ điều phối và yêu cầu lặp lại. CLI/Console thống nhất về các kết quả đã dừng, dừng một phần và không xác định. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` sở hữu bản triển khai giao thức đã được rà soát bắt nguồn từ `ssh2`, thông tin ghi nhận bản quyền MIT, hợp đồng client, SFTP và thuê kết nối (connection lease). Xec Core chuyển tiếp gói này sang thực thi lệnh; các ứng dụng không thêm SSH client hoặc chính sách giao thức nào khác. Kiểm tra các lỗi từ thượng nguồn và bản fork tự sở hữu; xác minh độ tin cậy, truyền luồng, PTY/thay đổi kích thước, chuyển tiếp cổng, hủy bỏ và thời hạn. Các kiểu công khai và giao thức phải cài đặt và hoạt động từ cùng một gói lưu trữ. | Các fixture tương thích OpenSSH độc lập; xác thực bằng mật khẩu/khóa/agent; sai lệch khóa máy chủ; truyền tải Unicode/nhị phân; các kênh song song; áp lực ngược (backpressure); truyền tải bị gián đoạn; hủy đường hầm (tunnel); không rò rỉ tiến trình, bộ mô tả tệp hay bí mật. Kiểm tra ranh giới phần phụ thuộc phân biệt import trực tiếp với mục khóa bắc cầu. Tái hiện các báo cáo thượng nguồn liên quan và ghi nhận biện pháp giảm thiểu. | G00; G02 trước khi kích hoạt toàn đội máy |
| G04 — Chính sách truy cập dùng chung | Hoàn thiện cấp quyền theo phạm vi tài nguyên, vai trò tùy chỉnh, từ chối tường minh, trần ủy quyền, thu hồi phiên và đình chỉ tài khoản trong tầng chính sách dùng chung. Tách biệt danh tính con người, dịch vụ và agent; thông tin xác thực máy có đặc quyền không thể trở thành ủy quyền người dùng. Thiết kế MFA/SSO như các bộ điều hợp danh tính tùy chọn kèm quy trình đăng ký và khôi phục đã được kiểm thử. | Cùng một ma trận cho phép/từ chối qua HTTP, Netron, CLI và Console; cô lập liên dự án; thu hồi tức thời; kiểm thử leo thang đặc quyền và phiên cũ; kiểm thử tích hợp ứng dụng. | G01 |
| G05 — Giao dịch phát hành | Khám phá tất cả các workspace có thể xuất bản; xác thực các điểm xuất (exports) và thứ tự phụ thuộc. Đảm bảo chạy thử (dry-run) chỉ đọc, thẻ tiền phát hành (prerelease) chính xác, thay đổi git đúng phạm vi, đẩy thẻ chính xác và xuất bản dở dang có thể tiếp tục lại mà không ghi đè các phiên bản đã xuất bản. Sửa chữa các điểm vào xuất bản bị thiếu. | Registry thử nghiệm (sandbox) và git remote bao phủ các tình huống xuất bản bị gián đoạn, phiên bản đã tồn tại, thẻ phân kỳ, cây thư mục chưa sạch, chạy lại và bản tiền phát hành; danh mục gói không bị bỏ sót. Việc xuất bản vẫn là một thao tác riêng biệt của người vận hành. | G00 |
| G06 — Tích hợp registry | Phát hành các tạo phẩm Xec/Kysera đã xác minh, sử dụng các phiên bản từ registry trong manifest của Omnitron và ứng dụng, đồng thời loại bỏ các đường dẫn anh em/ghi đè vendor tại thời điểm phát hành. Bảo toàn các workspace phát triển có chủ đích dưới dạng một chế độ tường minh. Giữ các bản di trú (migration) có thể truy cập qua lớp facade của Omnitron. | Cài đặt/dựng/kiểm thử sạch từ các tệp tarball khi không có kho lưu trữ anh em; manifest và tệp lock khớp nhau; kiểm tra bao đóng runtime và migration cho mọi ứng dụng. | G03, G04, G05 |
| G07 — Các cổng chất lượng bắt buộc | Sửa các lỗi lint/kiểu dữ liệu, các fixture lỗi thời và các lệnh kiểm thử che giấu lỗi. Yêu cầu kiểm tra lint, trình biên dịch, các bài kiểm thử đơn vị/tích hợp/bảo mật có ý nghĩa, điểm xuất gói, tài liệu và cài đặt sạch trong CI. Cô lập các fixture dịch vụ và bảo toàn lỗi gốc khi dọn dẹp. | Bài kiểm thử lỗi làm thất bại CI; các fixture bắt buộc không khả dụng báo lỗi rõ ràng; ma trận Node/nền tảng được hỗ trợ vượt qua kiểm tra; trang web dựng thành công kèm kiểm tra liên kết/nội dung. | G01–G06; mở rộng cho mọi cổng sau này |
| G08 — Chẩn đoán bền vững | Hoàn thiện xác nhận log/chỉ số/kiểm toán, hàng đợi có giới hạn, báo hiệu lỗi và ngân sách truy vấn. Bảo toàn chính xác dấu thời gian/ranh giới nhiều dòng, danh tính chống trùng lặp và các khoảng trống lịch sử tường minh. Bổ sung con trỏ có thể tiếp tục lại và bộ điều hợp thông báo Titan với khả năng gửi bền vững, thử lại và hiển thị thư chết (dead-letter). | Kiểm thử sập/hết thời gian/phát lại/tải cao, đối soát từ nguồn đến cơ sở dữ liệu, hành vi bộ nhớ/lưu trữ bị giới hạn, mã chẩn đoán giống hệt nhau trên CLI/Console. Các hiệu ứng nhạy cảm phải có bằng chứng kiểm toán bền vững hoặc bị từ chối. | G01, G02, G04 |
| G09 — Cấu trúc liên kết chuẩn | Hoàn thiện các mô hình môi trường, phân bổ, gắn kết tài nguyên và định tuyến, bao gồm Docker/bare-metal/đa node và các hợp đồng dịch vụ liên dự án được cô lập. Mở rộng trình chỉnh sửa cấu trúc liên kết (topology) và mô hình đọc hiện có; không tạo thêm một sổ đăng ký dự án song song. | Cấu hình khả chuyển khứ hồi (round-trip); quyền sở hữu rõ ràng; các cạnh phụ thuộc từ bằng chứng khai báo và quan sát được; phân biệt bằng chứng cũ/thiếu; trình chỉnh sửa dễ tiếp cận ở cả kích thước màn hình hẹp và rộng. | G02, G04, G08 |
| G10 — Thao tác bền vững và khôi phục | Tái sử dụng một vòng đời lập kế hoạch/tiếp nhận/thực thi/xác minh được lưu trữ bền vững cho việc triển khai, di trú, thay thế và mở rộng quy mô. Bổ sung rào chắn node-incarnation, đặt chỗ dung lượng, miền lỗi, nhóm dự phòng, ngân sách sẵn sàng và cơ chế bù trừ. Khôi phục có trạng thái (stateful) yêu cầu hợp đồng dữ liệu và rào chắn riêng theo nhà cung cấp. | Sập bộ điều phối ở mọi bước chuyển tiếp; gửi trùng lặp; mất node; cạn kiệt dung lượng; chủ sở hữu cũ; thay thế không trạng thái an toàn; diễn tập khôi phục và quay lui có trạng thái theo từng nhà cung cấp. Không phát lại mù quáng hoặc chuyển đổi dự phòng dữ liệu tự động. | G01, G02, G08, G09 |
| G11 — Tự động hóa Xec | Lưu trữ các bản sửa đổi thực thi và đầu vào bất biến, hiển thị xác thực/tiến độ/đầu ra, và bổ sung lập lịch bền vững/tiếp nhận webhook. Tách biệt công việc có thể khởi động lại khỏi các hiệu ứng cần đối soát. Thực thi không đáng tin cậy sử dụng ranh giới cô lập thực sự kèm ngân sách tài nguyên và bí mật. | Tương đương giữa CLI/Console; từ chối tạo phẩm bị chỉnh sửa trái phép; hành vi hủy/khởi động lại; chống trùng lặp kích hoạt; ranh giới ngăn thoát sandbox; đầu ra và mức tiêu thụ tài nguyên được giới hạn. | G03, G04, G08, G10 |
| G12 — Bộ điều hợp Agent | Các bộ điều hợp SDK nhà cung cấp tùy chọn sử dụng cùng các danh tính được ủy quyền và hợp đồng thao tác đã được rà soát. Hỗ trợ phân tích log, chỉ số, cấu trúc liên kết và cảnh báo trước khi thực thi đặc quyền. Phân giải xác thực gói đăng ký/API từ các hợp đồng nhà cung cấp được hỗ trợ mà không kế thừa token quản trị viên. | Thực thi giới hạn theo từng công cụ, tài nguyên, thời gian và ngân sách trên máy chủ; quyền đã thu hồi chặn các hiệu ứng tiếp theo; phê duyệt đúng theo kế hoạch; kiểm toán có thể tái lập; không cho phép vượt qua qua terminal tùy ý. | G04, G08, G10, G11 |
| G13 — Tệp và terminal | Bảo toàn mô hình hai/đa bảng điều khiển đồng thời bổ sung luồng truyền tải Netron hiệu quả, sao chép giữa các node có thể tiếp tục lại, kiểm tra xung đột/phiên bản, xem trước có giới hạn và chỉnh sửa an toàn. Hoàn thiện phản hồi vòng đời SSH và khôi phục/gắn kết lại phiên được ủy quyền tường minh. | Sao chép/chỉnh sửa trên node thực kèm thay đổi quyền, hủy bỏ, kết nối lại, truyền dở dang và chỉnh sửa đồng thời; kiểm thử thoát đường dẫn/symlink; quyền sở hữu và hết hạn phiên; xác minh bàn phím và kích thước di động. | G03, G04, G08 |
| G14 — Tính nhất quán sản phẩm Console | Áp dụng thống nhất một mô hình tương tác Prism cho điều hướng, bảng, bộ lọc, menu, hộp thoại, log, cấu trúc liên kết, chỉ số, tệp và SSH. Phản hồi xác nhận tức thì, tiến độ thao tác, thử lại/hủy và lỗi có hướng xử lý cùng chia sẻ trạng thái backend. Giới hạn phạm vi lệnh bàn phím mà không bẫy tiêu điểm (focus); hiển thị phím tắt dễ khám phá. Giảm kích thước gói tải ban đầu theo ranh giới năng lực. | Các luồng trình duyệt cho phạm vi quản trị viên/người vận hành/người xem/tùy chỉnh, sử dụng chỉ bằng bàn phím, khôi phục tiêu điểm, nhãn trình đọc màn hình, khung nhìn hẹp/rộng, kết nối lại và các thao tác chậm/lỗi; đo lường ngân sách gói tải và kết xuất. | G02, G04, G08–G13 |
| G15 — Nghiệm thu phối hợp | Dựng các bản ứng viên đóng kín, xác minh mở rộng và khôi phục migration, kích hoạt backend mà không thay đổi chủ sở hữu ứng dụng khi có thể, sau đó xác thực các ứng dụng và giao diện công khai. Công bố đầy đủ tài liệu gói/API/vận hành và ghi chú phát hành kèm các ranh giới còn lại được nêu chính xác. | Toàn bộ bộ kiểm thử cài đặt sạch, dựng trang web, kiểm tra vai trò/SSH/tệp/triển khai qua CLI và Console thực, danh tính ứng dụng ổn định, đối soát nhân bản và biên nhận, các tạo phẩm thử nghiệm được bảo vệ giữ nguyên không đổi. | G00–G14 |

G05 có thể được chuẩn bị trong khi chưa có thay đổi runtime nào đang chờ xử lý. G07 phát triển cùng với từng cổng được triển khai; nó không bị trì hoãn đến cuối cùng. Tiến độ diễn ra thông qua các commit nhỏ, dễ rà soát. Các phiên bản gói chỉ trở thành ứng viên phát hành sau khi runtime, các kiểu công khai và tạo phẩm đã đóng gói của chúng vượt qua cùng các hợp đồng. Khả năng tương thích SDK cũng đòi hỏi nâng cấp và khôi phục ứng dụng thông qua cùng một chủ sở hữu thường trú (resident owner), bao gồm cả bản cài đặt phát triển có đường dẫn khởi động giữ nguyên không đổi. Ghi nhận năng lực chủ sở hữu `applicationRuntimeResolution: 1` tách biệt khỏi phiên bản backend. Khởi động chủ sở hữu mới và import từ shell mới không đủ điều kiện để xác nhận chuyển đổi đó.

## Hợp đồng kích hoạt và khôi phục {#activation-and-rollback-contract}

Mỗi bản ghi kích hoạt nêu rõ mã băm (digest) hiện tại và ứng viên, các tiến trình bị ảnh hưởng, các thay đổi cấu hình/lược đồ, các lệnh chính xác, thời hạn sẵn sàng, các đầu dò nghiệm thu, điều kiện kích hoạt khôi phục và các lệnh khôi phục. Thực hiện sao lưu trước khi chuyển đổi và xác minh tạo phẩm khôi phục trước khi yêu cầu tạm dừng. Không coi việc bàn giao chỉ dành cho backend là sự cho phép thay thế chủ sở hữu thực thi hoặc khởi động lại các ứng dụng.

Các thay đổi lược đồ bổ sung tương thích vẫn giữ nguyên trong quá trình khôi phục nhị phân; việc khôi phục lược đồ mang tính phá hủy đòi hỏi một quyết định khôi phục dữ liệu riêng biệt. Xác minh cả tệp nhị phân cũ và mới được hỗ trợ trên lược đồ đã mở rộng. Đối với các thay đổi vòng đời từ xa, luôn duy trì khả năng quan sát và khôi phục ngay cả khi một node không thể xác nhận hiệu ứng.

Bản ghi phát hành phải phân biệt rõ giữa lỗi, trạng thái chờ sẵn sàng theo miền và bằng chứng không khả dụng. Bản ghi không được tuyên bố thành công chỉ từ chỉ báo tiến trình màu xanh, che giấu cảnh báo bằng cách nới lỏng ngưỡng, hoặc suy đoán rằng một tiến trình không thể truy cập đã dừng. Các danh tính thử nghiệm hiện có và các khoảng trống lịch sử vẫn được giữ nguyên vẹn.

### Triển khai một nhóm thay đổi {#roll-out-a-group-of-changes}

Chọn một commit nguồn sạch cho đợt thay đổi và chờ lượt chạy CI của nó hoàn tất. Dựng bản build cho từng hệ điều hành, kiến trúc và runtime Node đích. Ghi nhận riêng rẽ bản sửa đổi hiện tại của backend, chủ sở hữu tiến trình và Console, cùng với danh tính và tình trạng sức khỏe của ứng dụng. Việc bàn giao backend có thể nâng cấp bộ điều phối trong khi chủ sở hữu hiện tại vẫn tiếp tục chạy các ứng dụng.

Cập nhật một node kiểm thử trước tiên. Trước khi chuyển sang node tiếp theo, hãy kiểm tra RPC đã xác thực, các xác nhận nhân bản đang tiến triển, việc truyền tải một bản ghi log mới và tình trạng sức khỏe ứng dụng đối chiếu với đường cơ sở. Trên bộ điều phối phục vụ Console, cũng cần xác minh phiên bản tài nguyên đã công bố và kiểm tra giao diện người dùng bị ảnh hưởng. Nếu một tính năng mới đòi hỏi chủ sở hữu khác hoặc phải khởi động lại Console, hãy ghi lại các tiến trình bị ảnh hưởng, tiêu chí dừng, tạo phẩm khôi phục và ngân sách khôi phục trước khi mở cửa sổ bảo trì đó. Ghi nhận bản sửa đổi được chấp nhận gần nhất cho từng thành phần và từng node.

## Hợp đồng tài liệu {#documentation-contract}

Cập nhật tài liệu của lớp sở hữu cùng với mã nguồn: Xec cho thực thi, Kysera cho các thành phần cơ sở dữ liệu nguyên thủy, Titan cho tích hợp tái sử dụng, Omnitron cho vận hành và Console, và các kho lưu trữ ứng dụng cho hành vi đặc thù nghiệp vụ. Hãy cung cấp một lộ trình hoạt động ngắn gọn trước, sau đó đến cấu hình, ngữ nghĩa lỗi/khôi phục, quyền hạn và các ví dụ. Tài liệu framework công khai sử dụng các dự án mẫu chung; chi tiết triển khai riêng tư thuộc về bằng chứng vận hành bên ngoài gói.

Kiến trúc chi tiết vẫn nằm trong [Mặt phẳng điều khiển bền vững](./resilient-control-plane.md). Kế hoạch này cung cấp thứ tự bàn giao và các cổng nghiệm thu, không phải một kiến trúc cạnh tranh.


## Bằng chứng triển khai hiện tại {#current-implementation-evidence}

CI so sánh các artifact phát hành từ hai bản checkout độc lập. Omnitron 0.4.48 sử dụng các hợp đồng Xec `^0.13.11` đã phát hành để kiểm tra và chấm dứt tài nguyên thực thi bền vững, tạo bản phát hành được lưu giữ, và API `@xec-sh/ssh` riêng biệt (với `scripts/ci/workspace-build.mjs` xác minh đồ thị tác vụ Turbo và mã băm đầu vào, Xec xác thực source map tự chứa bên trong các tệp lưu trữ phát hành đã đóng gói, kiểm thử CI cài đặt kín cho `@omnitron-dev/omnitron/storage-bootstrap` và gắn kết mất lease thông qua `node test/runtime/storage-bootstrap.js dist`, cùng các kiểm tra phân trang S3 của `titan-storage` từ chối các danh sách không phải 200 một phần hoặc có cận dưới `StartAfter`/`Delimiter` trước khi quyết toán hạn mức). Tệp lockfile đã commit ghi lại các phiên bản đã phân giải và tính toàn vẹn. Quá trình chuẩn bị phát hành kiểm tra cả khai báo lẫn phiên bản đã cài đặt trước khi thay đổi phiên bản hoặc build. Quá trình đánh giá đủ điều kiện kiểm tra các tệp lưu trữ thực tế và đồ thị phụ thuộc đã cài đặt; biên nhận của một bản phát hành trước đó không đủ điều kiện cho một ứng viên đã thay đổi. Lộ trình phân phối npm bao gồm:

1. Phát hành và xác minh các gói Xec cung cấp những hợp đồng đó.
2. Tạo lockfile registry thực tế và xác minh bản cài đặt Omnitron cố định (frozen). Các bí danh nguồn được sử dụng trong các bài kiểm thử cô lập không đáp ứng cổng này.
3. Chuẩn bị lô tệp lưu trữ kín của Omnitron và xác minh chính xác các gói tiêu thụ npm của nó. Chỉ phát hành sau khi nghiệm thu, dọn dẹp và các biên nhận chuẩn tắc đã được xác nhận.
4. Đánh giá đủ điều kiện các gói tiêu thụ tài liệu đối chiếu với các phiên bản Lumen và Prism đã phát hành.

Trước khi cập nhật một runtime được quản lý, hãy hoàn thành riêng biệt việc so sánh build độc lập, CI và chuyển đổi/khôi phục gốc trên các phiên bản Node đã chọn. Chỉ tái sử dụng bằng chứng thông qua hợp đồng danh tính đầu vào đã xác minh của recipe, sau đó áp dụng kế hoạch chuyển đổi và khôi phục đã được rà soát của bản cài đặt. Quá trình đánh giá đủ điều kiện có thể chạy song song với phân phối npm; việc phát hành không chứng nhận rằng nó đã đạt.

Đây là các yêu cầu về phụ thuộc và nghiệm thu, không phải là khẳng định trực tiếp rằng một ứng viên được chọn đã được phát hành, đủ điều kiện cho các thay đổi runtime hoặc đang hoạt động.

Chạy `pnpm audit --audit-level low` để kiểm tra các phụ thuộc runtime và phát triển, và `pnpm check:packages` để xác minh mọi export công khai bên trong các tệp lưu trữ đã đóng gói. Ngoài ra, CI và quá trình chuẩn bị phát hành còn cài đặt các tệp lưu trữ thực tế vào một gói tiêu thụ npm độc lập và kiểm tra các phụ thuộc production của nó: các ghi đè workspace không bảo vệ được gói tiêu thụ đã phát hành. KB phát hành cây phụ thuộc trích xuất đã kiểm thử của mình bằng các bundled dependencies tiêu chuẩn của npm. Cơ chế tiếp nhận của framework kiểm tra danh tính, các tệp và các cạnh phụ thuộc đã khai báo của mọi gói đi kèm, cả trong bản cài đặt npm lẫn sau khi đồ thị ứng dụng khả chuyển được hiện thực hóa. Các bundle chưa khai báo, tệp bị thay đổi, phụ thuộc bị thiếu và liên kết lưu trữ vẫn bị từ chối.
Mỗi mục tiêu vẫn cần danh tính runtime, bằng chứng khởi chạy và hồ sơ triển khai riêng của nó.

G09 và G14 bao gồm kiểm tra bằng Chromium đối với thành phần topology production và worker định tuyến của nó. Chạy `pnpm --filter @omnitron/console test:browser` sau khi cài đặt Playwright Chromium. Fixture kiểm thử các dịch vụ dùng chung ở các kích thước 320, 768 và 1440 CSS pixel. Tất cả các liên kết đã khai báo phải được kết xuất, giới hạn của bảng điều khiển và trình kiểm tra (inspector) phải vừa vặn, và các vị trí được thay đổi bằng con trỏ hoặc bàn phím phải được giữ nguyên sau khi tải lại trang. Trên một bản cài đặt đang chạy, hãy so sánh số lượng liên kết đã kết xuất với danh mục tài nguyên và mở một kết nối để kiểm tra bằng chứng của nó. Xem [điều khiển topology](./console.md#topology).

Đối với [Chế độ xem Hệ thống](./console.md#system), hãy đọc một snapshot mới trên từng nút báo cáo, sau đó so sánh tên máy chủ (hostname) và PID daemon của nó với cùng mục tiêu được chọn thông qua bộ điều khiển trong CLI và Console. CI kiểm tra rằng một danh tính máy có thể báo cáo máy chủ của chính nó và không thể sử dụng phương thức hướng tới người dùng để chuyển tiếp yêu cầu đến một nút thứ ba.

Các bài kiểm thử nghiệm thu HTTP của daemon kiểm tra tính sẵn sàng (readiness) và hoạt động (liveness) công khai, lỗi xác thực cho năm Health RPC chi tiết, cùng quyền truy cập đọc của con người và máy. Các bài kiểm thử sao chép sử dụng một TCP peer thực tế để lộ một outbox không được bảo vệ và xác minh rằng bộ điều khiển từ chối nó. Xác nhận chỉ dành cho máy và đối soát quản trị có các bài kiểm thử riêng biệt. Các bài kiểm thử khôi phục WAL bao gồm mất xác nhận, phản hồi một phần, lỗi đĩa và loại bỏ do đầy dung lượng.

G05 sử dụng các thao tác phát hành của Xec để khám phá workspace, chuẩn bị tệp lưu trữ bất biến, xác minh tag và đối soát registry. CI diễn tập một lần phát hành bị gián đoạn, khôi phục tiếp tục, mã băm (digest) xung đột, kênh RC và một tag không liên quan trên các điểm cuối Git và npm cô lập. Xem [quy trình phát hành của maintainer](../community/contributing.md#release-process).

G01 và G02 triển khai cơ chế tiếp nhận bên nhận có chữ ký cho việc dừng stack được quản lý và khôi phục các bản phát hành ứng dụng được lưu giữ. PostgreSQL xác định leader hiện tại và SQLite lưu giữ epoch cao nhất của từng bên nhận. Bài kiểm thử tiếp quản chuyển giao quyền lãnh đạo sau bước ứng dụng và xác minh rằng bộ điều khiển trước đó không thể thu hồi hạ tầng, ngay cả sau khi tạo lại bên nhận. Các phương thức giao thức nút yêu cầu danh tính máy. Chuyển giao quyền lãnh đạo yêu cầu quản trị viên. CLI và Console hiển thị nút, epoch và kết quả biên nhận. Nghiệm thu khôi phục chuyển giao một lease PostgreSQL thực tế giữa các lần khởi chạy ứng dụng liên tiếp và kiểm tra rằng bộ điều khiển cũ không thể điều phối lần tiếp theo. Các bài kiểm thử chủ sở hữu thực thi trên các tiến trình thực tế và bằng chứng phát hành. Kích hoạt fleet và nghiệm thu đầu-cuối trực tiếp là các cổng riêng biệt. Các phân bổ trước đó yêu cầu bằng chứng sở hữu rõ ràng. Việc cấp phát, định tuyến và khôi phục có trạng thái vẫn cần cơ chế cách ly (fencing) đặc thù theo từng thao tác.

Ứng viên Xec 0.13 của G03 chuyển phần triển khai giao thức vào `@xec-sh/ssh`. Đây là một bản fork thuộc quyền sở hữu của dự án, bắt nguồn từ `ssh2` với ghi nhận bản quyền MIT gốc; không phải là một giao thức SSH mới được phát minh. Gói này sở hữu xác thực, xác minh máy chủ, kênh, SFTP, chuyển tiếp và lease kết nối. Core sở hữu lớp thích ứng thực thi và ánh xạ các lỗi từ xa vào hợp đồng kết quả chung của nó. Các ứng dụng SSH trực tiếp nhập gói dùng chung này; tự động hóa Omnitron sử dụng bộ điều hợp của Core và trình điều khiển terminal của nó sử dụng `SSHClient`.

Chính sách tin cậy và xác thực tạo thành một phần của danh tính kết nối. Một kết nối trong pool sẽ xác thực lại độ tin cậy trước mỗi lần mượn mới; việc từ chối tin cậy ngăn chặn công việc mới mà không âm thầm chấm dứt một lease đang hoạt động khác. Kiểm tra máy chủ nghiêm ngặt là mặc định. Các lệnh, trình lắng nghe chuyển tiếp và quá trình truyền tải giữ nguyên giới hạn yêu cầu và cơ chế hủy bỏ riêng. Sau khi một lệnh được điều phối, việc mất truyền tải có thể khiến kết quả của nó không xác định; việc hủy bỏ không phải là bằng chứng cho thấy tiến trình từ xa đã dừng và không bao giờ cho phép phát lại tự động. Các tunnel đang hoạt động giữ nguyên lease của chúng qua các thời hạn nhàn rỗi và vòng đời. Quá trình dọn dẹp bình thường tiếp tục sau khi giải phóng, và các lỗi dọn dẹp vẫn có thể quan sát được đối với chủ sở hữu.

Các bài kiểm thử peer độc lập và artifact đã cài đặt của gói bao gồm các gói tin sai định dạng, tràn cửa sổ nhận, ghi đệm trong khi đóng kênh, ghi ChaCha lồng nhau, xử lý phản hồi và đóng SFTP, xác thực, tin cậy khóa máy chủ và dọn dẹp có giới hạn. Thành công của kiểm thử mã nguồn là bằng chứng cho các đầu vào mã nguồn đó; nó không xác lập sự nghiệm thu đối với các tệp lưu trữ npm trong tương lai. G03 và G06 yêu cầu các bài kiểm thử tương tự và các lệnh import từ gói tiêu thụ công khai đối với bao đóng gói Core/SSH đã chọn, không có bí danh nguồn ngang hàng nào cung cấp hợp đồng bị thiếu. Sau khi kích hoạt, hãy ghi lại phiên bản đang chạy và lặp lại các kiểm tra vai trò, khóa máy chủ và phiên làm việc thông qua CLI và Console trên các nút mục tiêu.
