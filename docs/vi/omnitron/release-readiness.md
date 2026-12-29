---
id: "vi/omnitron/release-readiness"
slug: "/vi/docs/omnitron/release-readiness"
title: "Mức độ sẵn sàng phát hành"
description: "Kế hoạch triển khai và nghiệm thu theo thứ tự cho mặt phẳng điều khiển, thực thi, bảo mật, Console và tích hợp gói."
locale: "vi"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "0842e5c70084eb66"
---

# Mức độ sẵn sàng phát hành {#release-readiness}

Trang này định nghĩa các cổng kiểm soát triển khai và nghiệm thu. Đây không phải là báo cáo trạng thái phát hành trực tiếp. Mỗi cổng kiểm soát đều cần có mã nguồn, kiểm thử đối kháng, tài liệu và xác minh ở dạng đã đóng gói. Việc kích hoạt một bản cài đặt cần có hồ sơ đã được rà soát riêng. Hãy theo dõi riêng biệt các trạng thái **đã triển khai**, **đã xác minh** và **đã kích hoạt**: một bài kiểm thử mã nguồn vượt qua không chứng minh rằng cụm máy đang chạy đã nhận được bản sửa lỗi. Hãy sử dụng biên nhận thẩm định của ứng viên phát hành và trạng thái của từng bản cài đặt để đưa ra các quyết định đó.

Phạm vi này bao gồm các yếu tố chặn phát hành đã biết và những giới hạn sản phẩm đã được xác định trước đó. Không âm thầm trì hoãn một hạng mục bằng cách đổi tên nó thành tính năng theo lộ trình. Nếu một phần phụ thuộc bên ngoài ngăn cản việc hoàn tất, hãy ghi nhận chính xác phần phụ thuộc đó và giữ năng lực liên quan ở trạng thái không khả dụng hoặc bị giới hạn rõ ràng cho đến khi các tiêu chí nghiệm thu của nó đạt yêu cầu.

## Thẩm định npm cuối cùng {#final-npm-qualification}

Đóng băng một commit mã nguồn và chuẩn bị chính xác lô gói lưu trữ của nó. Kiểm tra các biên nhận bằng `--status`. Chỉ dành `--finish` cho [đơn vị phát hành được ủy quyền](../community/contributing.md#release-process) trên registry của Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
```

Quá trình chuẩn bị biên dịch và đóng gói một lần, sau đó giữ lại các gói lưu trữ trước khi kiểm tra ba bên tiêu thụ npm độc lập: runtime tối thiểu, toàn bộ các gói công khai cùng lúc và riêng Lumen. Mỗi bên tiêu thụ xác minh danh tính của các gói lưu trữ đã cài đặt và chạy kiểm toán; bên tiêu thụ Lumen còn kiểm tra thêm hành vi SSR, MCP và trình duyệt. `release.json` chỉ được ghi sau khi việc nghiệm thu và dọn dẹp thành công. Một bên tiêu thụ bị từ chối có thể thử nghiệm thu lại đối với cùng bên tạo gói và cùng chuỗi byte gói lưu trữ đó; các đầu vào đã thay đổi hoặc gói lưu trữ bị hỏng sẽ từ chối tái sử dụng.

`--status` và quá trình xuất bản xác minh danh mục gói lưu trữ đã được nghiệm thu, biên nhận chuẩn của bên tạo gói và biên nhận nghiệm thu, commit mã nguồn, công thức đóng gói, chính sách và tệp khóa phần phụ thuộc. Quá trình xuất bản không lặp lại việc biên dịch, kiểm tra bên tiêu thụ hay băm cây runtime. Tiến trình xuất bản có thể sử dụng phiên bản Node hoặc môi trường khác với bên tạo gói đã được ghi nhận. Thiếu nghiệm thu, dọn dẹp chưa hoàn tất hoặc bằng chứng bị thay đổi sẽ chặn việc xuất bản.

Thẩm định runtime là một thao tác riêng biệt:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Thao tác này xác minh bản chuẩn bị đã được nghiệm thu như bản biên dịch sạch đầu tiên, thực hiện bản biên dịch độc lập thứ hai, và yêu cầu có CI cùng quá trình chuyển đổi/khôi phục nguyên bản trên các phiên bản Node đã cấu hình. Quá trình đối chiếu, CI và thẩm định nguyên bản chạy đồng thời và lưu giữ bằng chứng riêng cho từng giai đoạn. Một giai đoạn thất bại hoặc không khả dụng vẫn giữ nguyên trạng thái thất bại hoặc không khả dụng; việc nghiệm thu npm không thay thế được cho nó. Các bản cập nhật runtime được quản lý bắt buộc phải có kết quả thẩm định này. Việc hoàn tất thẩm định runtime không phải là điều kiện tiên quyết để xuất bản npm.

Việc nghiệm thu runtime cũng bao gồm hợp đồng tiếp nhận của bản cài đặt đích:

1. Quá trình tiếp nhận bản phát hành từ xa sử dụng giao thức tiến trình chủ thường trú đã được xác minh và đúng mục tiêu Node mà bản cài đặt đó sẽ dùng. Một ứng dụng đã đóng băng tự sở hữu SDK của nó; việc trùng khớp với commit Git của tiến trình chủ không phải là hợp đồng tương thích. Thiếu danh tính, giao thức tiến trình chủ không được hỗ trợ, bao đóng chưa hoàn chỉnh hoặc khác mục tiêu đều phải từ chối bàn giao. Xem [tiếp nhận bản phát hành](./releases.md).
2. Các bước kiểm tra trình biên dịch và linter bao phủ mã nguồn chạy thực tế và toàn bộ các fixture kiểm thử. Các bài kiểm thử máy chủ của Omnitron kế thừa các tùy chọn backend nghiêm ngặt của nó; các bài kiểm thử Console sử dụng cấu hình trình duyệt của nó. Cả hai đều thuộc về bước kiểm tra kiểu dữ liệu thông thường của không gian làm việc.
3. Thẩm định nguyên bản bàn giao một ứng dụng được xây dựng bằng SDK ứng viên thông qua tiến trình chủ thực thi trước đó, xác minh đồ thị phần phụ thuộc riêng của nó, tái sử dụng bản cài đặt đã được xác minh và khôi phục lại ứng dụng được giữ lại. Chỉ riêng phiên bản bộ điều khiển trùng khớp không phải là bằng chứng về tính tương thích của ứng dụng. Hãy ghi nhận nghiệm thu CLI và Console tách biệt với các fixture cô lập.

Không tái sử dụng kết quả đạt từ một commit trước đó làm bằng chứng cho commit được chọn. Quá trình chuẩn bị và xuất bản không kích hoạt cụm máy đang chạy. Bất kỳ khoảng tạm dừng trực tiếp nào nếu cần đều phải có kế hoạch chuyển đổi, xác minh và khôi phục rõ ràng trước.

Để xuất SDK cho người bảo trì, hãy chạy cổng kiểm soát khả năng tái tạo từ kho mã nguồn:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Lệnh độc lập này chạy cài đặt đóng băng thông thường và biên dịch hoàn chỉnh trên hai bản checkout độc lập, sau đó đối chiếu cả runtime đã niêm phong lẫn từng gói lưu trữ đã chuẩn hóa. Đầu ra thành công bao gồm `runtime/`, `sdk/framework-manifest.json`, các gói lưu trữ SDK và `QUALIFICATION.json`. Hãy coi biên nhận thẩm định là dấu hiệu hoàn tất; một thư mục chưa đầy đủ không phải là bản xuất được chấp nhận. Nếu không có `--revision`, commit được chọn là `HEAD`.

[Quy trình phát hành của người bảo trì](../community/contributing.md#release-process) tái sử dụng bản chuẩn bị đã được nghiệm thu làm bản biên dịch tái tạo đầu tiên, trong khi lệnh độc lập tạo mới cả hai từ đầu. Hãy xuất từ các gói lưu trữ đã được xác minh. Trạng thái Git sạch không làm cho một thư mục build sẵn có trở thành bản chuẩn: quá trình xuất bản Console giữ lại các tài nguyên đã băm cũ hơn để các tab đang mở có thể tiếp tục tải các chunk của chúng. Các thế hệ đang được phục vụ đó không thuộc về một gói lưu trữ SDK mới. Không thay thế các gói lưu trữ chuẩn bị đã niêm phong bằng một lần đóng gói sau đó từ bản checkout đang làm việc.

## Các bất biến {#invariants}

- Một dự án sở hữu nhiều môi trường/stack; một phần cấp phát định danh dự án, stack, khối lượng công việc, phiên bản sửa đổi và thực thể nút hiện tại của nó. Tên hiển thị và địa chỉ mạng không xác lập quyền sở hữu.
- Kysera sở hữu các thành phần cơ bản về cơ sở dữ liệu và cơ chế di trú dữ liệu; Titan cung cấp vòng đời, chính sách, hợp đồng và tích hợp có thể tái sử dụng; Omnitron sở hữu ý định hạ tầng và vận hành. Xec sở hữu việc thực thi và SSH; Prism sở hữu tương tác có thể tái sử dụng.
- CLI, Console và các agent sử dụng chung hợp đồng máy chủ, quyền hạn, nhật ký thao tác và lý do chẩn đoán. Phía client không bao giờ tự quyết định xem một thao tác có an toàn hay không.
- Mọi thao tác thay đổi trạng thái đều được tiếp nhận dựa trên thẩm quyền hiện tại và chính xác các tài nguyên liên quan. Hết thời gian chờ đồng nghĩa với kết quả chưa xác định cho đến khi được đối soát, không phải thành công và cũng không phải sự cho phép để phát lại.
- Các ứng dụng đang chạy, các thử nghiệm đã ghim, dữ liệu và bằng chứng lịch sử vẫn được bảo toàn qua các đợt nâng cấp phát triển và nâng cấp backend. Việc thay thế tiến trình chủ yêu cầu kế hoạch tạm dừng và khôi phục đã được rà soát. Các bản biên dịch từ mã nguồn sử dụng đầu ra cô lập.
- Các tính năng tùy chọn vẫn có thể được import độc lập. Một daemon cơ bản không yêu cầu agent SDK, trình soạn thảo trên trình duyệt, tài khoản đám mây hay dịch vụ đồng thuận.

## Các cổng bàn giao theo thứ tự {#ordered-delivery-gates}

| Cổng | Ranh giới triển khai và kiến trúc | Bằng chứng nghiệm thu | Phụ thuộc |
| --- | --- | --- | --- |
| G00 — Đường cơ sở | Kiểm kê các bản sửa đổi mã nguồn, tạo tác đang hoạt động, tiến trình sở hữu, PID/thời gian khởi động ứng dụng, lược đồ cơ sở dữ liệu, biên nhận sao chép và môi trường thử nghiệm được ghim cố định. Thiết lập môi trường kiểm thử cô lập có thể tái lập cùng các fixture mô phỏng lỗi. | Bản kiểm kê trước/sau, các tạo tác khôi phục bất biến, không thay thế phần phụ thuộc đang chạy trong quá trình phát triển. | — |
| G01 — Thẩm quyền cụm | Loại bỏ thẩm quyền bầu chọn ẩn danh; gắn định danh máy với các thao tác được phép. Thay thế các giả định quyền lãnh đạo dễ mất mát bằng cơ chế điều phối bền vững, ngữ nghĩa lỗi tường minh và cơ chế rào chắn (fencing). Từ chối công bố mạng không an toàn kèm thông tin xác thực quản trị viên khởi tạo sẵn. Nêu chính xác mức độ sẵn sàng cơ sở dữ liệu/điều phối mà cụm yêu cầu. | Các bài kiểm thử giả mạo định danh, phát lại, epoch cũ, khởi động lại, bộ điều khiển đồng thời, phân mảnh mạng, mất cơ sở dữ liệu và phản hồi trễ. Không chấp nhận quyền lãnh đạo hay hiệu ứng nào khi thẩm quyền không chắc chắn. | G00 |
| G02 — Vòng đời stack | Dừng có xác nhận từ nút với quyền sở hữu chính xác theo dự án/stack/cấp phát, tuần tự hóa và định danh thao tác bền vững. Bảo toàn khả năng quan sát từ xa và hạ tầng khi xảy ra lỗi cục bộ. Xử lý thử lại, mất phản hồi, nút không thể tiếp cận và định danh triển khai kế thừa mà không làm dừng stack khác. | Kiểm thử đa nút với một nút không thể tiếp cận, lỗi dừng, incarnation cũ, khởi động lại bộ điều khiển và yêu cầu lặp lại. CLI/Console thống nhất về các kết quả đã dừng, cục bộ và không xác định. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` sở hữu phần triển khai giao thức đã được rà soát bắt nguồn từ `ssh2`, phần ghi công MIT của nó, các hợp đồng client, SFTP và hợp đồng thuê kết nối. Xec Core chuyển tiếp gói đó cho việc thực thi lệnh; các ứng dụng không được thêm client SSH hay chính sách giao thức nào khác. Kiểm toán các lỗi từ thượng nguồn và bản fork sở hữu; xác minh độ tin cậy, truyền luồng, PTY/thay đổi kích thước, chuyển tiếp, hủy bỏ và thời hạn. Các kiểu công khai và giao thức phải cài đặt và hoạt động từ cùng một gói lưu trữ. | Các fixture tương tác OpenSSH độc lập; xác thực bằng mật khẩu/khóa/agent; sai lệch khóa máy chủ; truyền dữ liệu Unicode/nhị phân; các kênh song song; áp lực ngược; truyền bị gián đoạn; hủy bỏ đường hầm; không rò rỉ tiến trình, bộ mô tả tệp hay bí mật. Kiểm tra ranh giới phụ thuộc phân biệt import trực tiếp với mục khóa bắc cầu. Tái lập các báo cáo thượng nguồn liên quan và ghi nhận biện pháp giảm thiểu. | G00; G02 trước khi kích hoạt toàn đội nút |
| G04 — Chính sách truy cập dùng chung | Hoàn thiện cấp quyền theo phạm vi tài nguyên, vai trò tùy chỉnh, từ chối tường minh, trần ủy quyền, thu hồi phiên và tạm ngưng tài khoản trong lớp chính sách dùng chung. Tách biệt định danh người dùng, dịch vụ và tác nhân; thông tin xác thực máy có đặc quyền không thể trở thành ủy quyền của người dùng. Thiết kế MFA/SSO dưới dạng bộ điều hợp định danh tùy chọn với quy trình đăng ký và khôi phục đã được kiểm thử. | Cùng một ma trận cho phép/từ chối qua HTTP, Netron, CLI và Console; cô lập giữa các dự án; thu hồi tức thời; kiểm thử leo thang đặc quyền và phiên cũ; kiểm thử tích hợp ứng dụng. | G01 |
| G05 — Giao dịch phát hành | Phát hiện tất cả các workspace có thể xuất bản; xác thực phần xuất và thứ tự phụ thuộc. Đảm bảo chế độ chạy thử chỉ đọc, thẻ tiền phát hành chính xác, thay đổi git đúng phạm vi, đẩy thẻ chính xác và việc xuất bản dở dang có thể tiếp tục lại mà không ghi đè các phiên bản đã xuất bản. Khắc phục các điểm vào xuất bản bị thiếu. | Registry sandbox và git remote bao phủ các tình huống xuất bản bị gián đoạn, phiên bản đã tồn tại, thẻ phân kỳ, cây thư mục bẩn, chạy lại và tiền phát hành; danh mục gói không bị bỏ sót. Việc xuất bản vẫn là một thao tác tách biệt do người vận hành thực hiện. | G00 |
| G06 — Tích hợp registry | Phát hành các tạo tác Xec/Kysera đã được xác minh, sử dụng các phiên bản từ registry trong các tệp kê khai của Omnitron và ứng dụng, đồng thời loại bỏ các đường dẫn ngang hàng/ghi đè vendor khi phát hành. Bảo toàn các workspace phát triển có chủ đích dưới dạng một chế độ tường minh. Giữ cho các quá trình di chuyển dữ liệu có thể truy cập qua lớp facade của Omnitron. | Cài đặt/biên dịch/kiểm thử sạch từ các tệp tarball khi không có các kho mã nguồn ngang hàng; tệp kê khai và tệp khóa khớp nhau; kiểm tra bao đóng thời gian chạy và di chuyển dữ liệu cho mọi ứng dụng. | G03, G04, G05 |
| G07 — Các cổng chất lượng bắt buộc | Khắc phục lỗi lint/kiểu dữ liệu, các fixture lỗi thời và các lệnh kiểm thử che giấu lỗi. Yêu cầu kiểm tra lint, trình biên dịch, kiểm thử đơn vị/tích hợp/bảo mật có giá trị thực tế, phần xuất của gói, tài liệu và cài đặt sạch trong CI. Cô lập các fixture dịch vụ và bảo toàn lỗi gốc khi dọn dẹp. | Bài kiểm thử lỗi làm thất bại CI; các fixture bắt buộc không khả dụng báo lỗi rõ ràng; ma trận Node/nền tảng được hỗ trợ vượt qua kiểm thử; trang web biên dịch thành công kèm kiểm tra liên kết/nội dung. | G01–G06; mở rộng cho mọi cổng sau này |
| G08 — Chẩn đoán bền vững | Hoàn thiện xác nhận nhật ký/chỉ số/kiểm toán, hàng đợi có giới hạn, báo hiệu lỗi và ngân sách truy vấn. Bảo toàn chính xác dấu thời gian/ranh giới nhiều dòng, định danh khử trùng lặp và các khoảng trống lịch sử tường minh. Bổ sung con trỏ có thể tiếp tục lại và bộ điều hợp thông báo Titan với khả năng gửi bền vững, thử lại và hiển thị thư chết. | Kiểm thử sập nguồn/hết thời gian/phát lại/tải cao, đối soát từ nguồn đến cơ sở dữ liệu, hành vi bộ nhớ/lưu trữ có giới hạn, mã chẩn đoán đồng nhất giữa CLI/Console. Các hiệu ứng nhạy cảm phải có bằng chứng kiểm toán bền vững hoặc bị từ chối. | G01, G02, G04 |
| G09 — Tôpô chuẩn tắc | Hoàn thiện các mô hình môi trường, cấp phát, liên kết tài nguyên và định tuyến, bao gồm Docker/máy vật lý/đa nút và các hợp đồng dịch vụ liên dự án được cô lập. Mở rộng trình chỉnh sửa tôpô và mô hình đọc hiện có; không tạo thêm sổ đăng ký dự án song song. | Cấu hình di động khứ hồi toàn vẹn; quyền sở hữu rõ ràng; cạnh phụ thuộc từ bằng chứng được khai báo và quan sát; phân biệt bằng chứng cũ/thiếu; trình chỉnh sửa dễ tiếp cận ở cả kích thước màn hình hẹp và rộng. | G02, G04, G08 |
| G10 — Thao tác bền vững và khôi phục | Tái sử dụng một vòng đời lập kế hoạch/tiếp nhận/thực thi/xác minh được lưu bền vững cho việc triển khai, di chuyển, thay thế và mở rộng quy mô. Bổ sung rào chắn node-incarnation, đặt trước dung lượng, miền lỗi, nhóm dự phòng, ngân sách sẵn sàng và cơ chế bù trừ. Khôi phục có trạng thái đòi hỏi hợp đồng dữ liệu và rào chắn đặc thù theo từng nhà cung cấp. | Sập bộ điều khiển tại mọi bước chuyển trạng thái; gửi trùng lặp; mất nút; cạn kiệt dung lượng; tiến trình sở hữu cũ; thay thế không trạng thái an toàn; diễn tập khôi phục và quay lui có trạng thái đặc thù theo nhà cung cấp. Không phát lại mù quáng hay chuyển đổi dự phòng dữ liệu tự động. | G01, G02, G08, G09 |
| G11 — Tự động hóa Xec | Lưu trữ các bản sửa đổi thực thi và đầu vào bất biến, hiển thị xác thực/tiến độ/đầu ra và bổ sung tiếp nhận lập lịch/webhook bền vững. Tách biệt công việc có thể khởi động lại khỏi các hiệu ứng cần đối soát. Việc thực thi không tin cậy sử dụng ranh giới cô lập thực sự kèm ngân sách tài nguyên và bí mật. | Tương đương giữa CLI/Console; từ chối tạo tác bị giả mạo; hành vi hủy/khởi động lại; khử trùng lặp kích hoạt; ranh giới ngăn thoát sandbox; đầu ra và mức tiêu thụ tài nguyên có giới hạn. | G03, G04, G08, G10 |
| G12 — Bộ điều hợp tác nhân | Các bộ điều hợp SDK nhà cung cấp tùy chọn sử dụng cùng định danh được ủy quyền và các hợp đồng thao tác đã qua rà soát. Hỗ trợ phân tích nhật ký, chỉ số, tôpô và cảnh báo trước khi thực thi có đặc quyền. Phân giải xác thực gói đăng ký/API từ hợp đồng nhà cung cấp được hỗ trợ, không kế thừa token quản trị viên. | Thực thi giới hạn theo từng công cụ, tài nguyên, thời gian và ngân sách trên máy chủ; quyền đã thu hồi sẽ chặn các hiệu ứng tiếp theo; phê duyệt đúng theo kế hoạch; kiểm toán có thể tái lập; không cho phép vượt rào qua terminal tùy ý. | G04, G08, G10, G11 |
| G13 — Tệp tin và terminal | Bảo toàn mô hình hai/đa khung đồng thời bổ sung luồng truyền Netron hiệu quả, sao chép giữa các nút có thể tiếp tục lại, kiểm tra xung đột/phiên bản, xem trước có giới hạn và chỉnh sửa an toàn. Hoàn thiện phản hồi vòng đời SSH và khả năng khôi phục/gắn lại phiên được ủy quyền tường minh. | Sao chép/chỉnh sửa trên nút thực tế kèm thay đổi quyền, hủy bỏ, kết nối lại, truyền dở dang và chỉnh sửa đồng thời; kiểm thử vượt rào đường dẫn/symlink; quyền sở hữu và thời hạn phiên; xác minh thao tác bàn phím và kích thước di động. | G03, G04, G08 |
| G14 — Tính nhất quán sản phẩm Console | Áp dụng một mô hình tương tác Prism thống nhất cho điều hướng, bảng, bộ lọc, menu, hộp thoại, nhật ký, tôpô, chỉ số, tệp tin và SSH. Xác nhận tức thì, tiến độ thao tác, thử lại/hủy và thông báo lỗi có hướng xử lý dùng chung trạng thái từ backend. Giới hạn phạm vi lệnh bàn phím mà không bẫy tiêu điểm; hiển thị các phím tắt dễ khám phá. Giảm kích thước gói tải ban đầu theo ranh giới năng lực. | Các luồng trình duyệt cho phạm vi quản trị viên/người vận hành/người xem/tùy chỉnh, sử dụng hoàn toàn bằng bàn phím, khôi phục tiêu điểm, nhãn trình đọc màn hình, khung nhìn hẹp/rộng, kết nối lại và các thao tác chậm/lỗi; ngân sách gói tải và kết xuất được đo lường. | G02, G04, G08–G13 |
| G15 — Nghiệm thu phối hợp | Biên dịch các bản ứng viên niêm phong, xác minh quá trình mở rộng di chuyển dữ liệu và quay lui, kích hoạt backend mà không thay đổi tiến trình sở hữu ứng dụng khi có thể, sau đó xác thực ứng dụng và các giao diện công khai. Xuất bản đầy đủ tài liệu gói/API/vận hành cùng ghi chú phát hành, nêu chính xác các ranh giới còn lại. | Bộ kiểm thử cài đặt sạch đầy đủ, biên dịch trang web, kiểm tra vai trò/SSH/tệp tin/triển khai qua CLI và Console thực tế, định danh ứng dụng ổn định, đối soát sao chép và biên nhận, các tạo tác thử nghiệm được bảo vệ không thay đổi. | G00–G14 |

G05 có thể được chuẩn bị khi chưa có thay đổi thời gian chạy nào đang chờ xử lý. G07 phát triển theo từng
cổng được triển khai; nó không bị trì hoãn đến cuối cùng. Tiến độ diễn ra thông qua các commit nhỏ,
có thể rà soát được. Các phiên bản gói chỉ trở thành ứng viên phát hành sau khi thời gian chạy,
các kiểu công khai và các tạo tác đóng gói của chúng vượt qua cùng các hợp đồng kiểm tra. Khả năng tương thích SDK
cũng đòi hỏi quá trình nâng cấp và quay lui ứng dụng thông qua cùng một tiến trình sở hữu thường trú,
bao gồm cả bản cài đặt phát triển có đường dẫn khởi động giữ nguyên không đổi. Ghi nhận
năng lực của tiến trình sở hữu `applicationRuntimeResolution: 1` tách biệt với phiên bản
backend. Việc khởi chạy tiến trình sở hữu mới và import trong shell mới không đủ điều kiện xác nhận chuyển đổi đó.

## Hợp đồng kích hoạt và khôi phục {#activation-and-rollback-contract}

Mỗi bản ghi kích hoạt nêu rõ mã băm hiện tại và ứng viên, các tiến trình bị ảnh hưởng,
các thay đổi cấu hình/lược đồ, câu lệnh chính xác, thời hạn sẵn sàng, các đầu dò nghiệm thu,
điều kiện kích hoạt quay lui và các lệnh quay lui. Hãy sao lưu trước khi chuyển đổi và xác minh
tạo tác khôi phục trước khi yêu cầu tạm dừng. Không coi việc chuyển giao chỉ ở backend là
sự cho phép thay thế tiến trình sở hữu thực thi hoặc khởi động lại ứng dụng.

Các thay đổi lược đồ bổ sung tương thích vẫn được giữ nguyên khi quay lui tệp nhị phân; việc quay lui
lược đồ mang tính phá hủy đòi hỏi một quyết định khôi phục dữ liệu riêng biệt. Xác minh cả tệp nhị phân cũ
và mới được hỗ trợ trên lược đồ đã mở rộng. Đối với các thay đổi vòng đời từ xa, hãy duy trì
khả năng quan sát và khôi phục ngay cả khi một nút không thể xác nhận hiệu ứng.

Bản ghi phát hành phải phân biệt rõ giữa lỗi, trạng thái chờ miền sẵn sàng và
bằng chứng không khả dụng. Nó không được tuyên bố thành công chỉ dựa vào chỉ báo tiến trình màu xanh,
che giấu cảnh báo bằng cách nới lỏng ngưỡng, hoặc suy diễn rằng một tiến trình không thể tiếp cận đã
dừng. Các định danh thử nghiệm hiện có và các khoảng trống lịch sử vẫn được giữ nguyên vẹn.

### Triển khai một nhóm thay đổi {#roll-out-a-group-of-changes}

Chọn một commit mã nguồn sạch cho lô thay đổi và chờ lượt chạy CI của nó. Biên dịch cho
từng hệ điều hành, kiến trúc và thời gian chạy Node mục tiêu. Ghi nhận tách biệt bản sửa đổi hiện tại của backend,
tiến trình sở hữu và Console, cùng với định danh ứng dụng
và tình trạng hoạt động. Một lần chuyển giao backend có thể nâng cấp bộ điều khiển trong khi tiến trình
sở hữu hiện tại vẫn tiếp tục chạy các ứng dụng.

Cập nhật một nút kiểm thử trước tiên. Trước khi chuyển sang nút tiếp theo, hãy kiểm tra RPC đã xác thực,
các xác nhận sao chép đang tiến triển, việc truyền tải một bản ghi nhật ký mới và
tình trạng ứng dụng so với đường cơ sở. Trên bộ điều khiển phục vụ Console,
cũng cần xác minh phiên bản tài nguyên đã xuất bản và kiểm tra trực tiếp giao diện người dùng bị ảnh hưởng. Nếu một
tính năng mới yêu cầu tiến trình sở hữu khác hoặc phải khởi động lại Console, hãy lập tài liệu về các tiến trình bị ảnh hưởng,
tiêu chí dừng, tạo tác khôi phục và ngân sách khôi phục trước khi mở
cửa sổ bảo trì đó. Ghi nhận bản sửa đổi được chấp nhận gần nhất cho từng thành phần và từng nút.

## Hợp đồng tài liệu {#documentation-contract}

Cập nhật tài liệu của tầng sở hữu cùng lúc với mã nguồn: Xec cho thực thi,
Kysera cho các thành phần cơ sở dữ liệu, Titan cho tích hợp tái sử dụng, Omnitron cho
vận hành và Console, và các kho lưu trữ ứng dụng cho hành vi đặc thù nghiệp vụ.
Hãy cung cấp trước một đường dẫn hoạt động ngắn gọn, sau đó đến cấu hình, ngữ nghĩa lỗi/phục hồi,
quyền hạn và các ví dụ. Tài liệu framework công khai sử dụng các dự án mẫu chung;
chi tiết triển khai riêng tư thuộc về bằng chứng của người vận hành bên ngoài gói.

Kiến trúc chi tiết vẫn nằm trong [Mặt phẳng điều khiển có khả năng phục hồi](./resilient-control-plane.md).
Kế hoạch này cung cấp thứ tự bàn giao và các cổng nghiệm thu, không phải một kiến trúc thay thế cạnh tranh.


## Bằng chứng triển khai hiện tại {#current-implementation-evidence}

CI so sánh các artifact phát hành từ hai bản checkout độc lập. Omnitron 0.4.43
sử dụng các hợp đồng Xec `^0.13.10` đã phát hành cho việc kiểm tra và chấm dứt tài nguyên
thực thi bền vững, tạo bản phát hành được lưu giữ và API `@xec-sh/ssh` tách biệt.
Tệp lockfile đã commit ghi lại các phiên bản được phân giải và tính toàn vẹn. Quá trình
chuẩn bị phát hành kiểm tra cả khai báo lẫn phiên bản đã cài đặt trước khi thay đổi
phiên bản hoặc build. Quá trình thẩm định kiểm tra các gói lưu trữ thực tế và đồ thị phụ thuộc
đã cài đặt; biên nhận của một bản phát hành trước đó không đủ điều kiện để thẩm định cho
một ứng viên đã thay đổi. Luồng bàn giao npm bao gồm:

1. Phát hành và xác minh các gói Xec cung cấp những hợp đồng đó.
2. Tạo lockfile registry thực tế và xác minh bản cài đặt Omnitron cố định (frozen).
   Các alias mã nguồn dùng trong kiểm thử cô lập không đáp ứng cổng kiểm soát này.
3. Chuẩn bị lô gói lưu trữ niêm phong của Omnitron và xác minh chính xác các npm consumer của nó.
   Chỉ phát hành sau khi nghiệm thu, dọn dẹp và các biên nhận chuẩn đã được xác nhận.
4. Thẩm định các consumer tài liệu dựa trên các phiên bản Lumen và Prism đã phát hành.

Trước khi cập nhật một runtime được quản lý, hãy hoàn tất riêng biệt việc so sánh build
độc lập, CI và quá trình chuyển đổi/khôi phục gốc trên các phiên bản Node đã chọn.
Chỉ tái sử dụng bằng chứng thông qua hợp đồng danh tính đầu vào đã được xác minh của recipe, sau đó
áp dụng kế hoạch chuyển đổi và khôi phục đã được rà soát của bản cài đặt. Quá trình thẩm định
có thể chạy song song với việc bàn giao npm; việc phát hành không chứng nhận rằng quá trình thẩm định đã đạt.

Đây là các yêu cầu về phụ thuộc và nghiệm thu, không phải khẳng định trực tiếp rằng một ứng viên
được chọn đã được phát hành, đủ điều kiện cho các thay đổi runtime hay đang hoạt động.

Chạy `pnpm audit --audit-level low` để kiểm tra các phụ thuộc runtime và phát triển,
và `pnpm check:packages` để xác minh mọi export công khai bên trong các gói lưu trữ đã đóng gói.
CI và khâu chuẩn bị phát hành còn cài đặt bổ sung các gói lưu trữ thực tế vào một
npm consumer độc lập và kiểm toán các phụ thuộc production của nó: các override trong workspace không bảo vệ được
một consumer đã phát hành. KB phát hành cây phụ thuộc trích xuất đã được kiểm thử của mình bằng các
phụ thuộc đóng gói kèm (bundled dependencies) chuẩn của npm. Cơ chế tiếp nhận của framework kiểm tra danh tính,
tệp và các cạnh phụ thuộc được khai báo của mọi gói đi kèm, cả trong bản cài đặt npm lẫn sau khi đồ thị
ứng dụng di động được hiện thực hóa. Các gói đóng gói kèm chưa khai báo, tệp bị sửa đổi, phụ thuộc bị thiếu
và liên kết lưu trữ vẫn sẽ bị từ chối.
Mỗi đích triển khai vẫn cần có danh tính runtime, bằng chứng khởi chạy và bản ghi triển khai (rollout) riêng.

G09 và G14 bao gồm bước kiểm tra trên Chromium đối với thành phần topology production và
routing worker của nó. Chạy `pnpm --filter @omnitron/console test:browser` sau khi cài đặt
Playwright Chromium. Bộ fixture kiểm thử các dịch vụ dùng chung ở các độ rộng 320, 768 và 1440 CSS
pixel. Toàn bộ các liên kết được khai báo phải được kết xuất, ranh giới của bảng điều khiển và trình kiểm tra phải vừa vặn, và
các vị trí đã thay đổi bằng con trỏ hoặc bàn phím phải được giữ nguyên sau khi tải lại trang. Trên một bản cài đặt
đang chạy, hãy so sánh thêm số lượng liên kết được kết xuất với danh mục tài nguyên (inventory) và mở
một kết nối để kiểm tra bằng chứng của nó. Xem [điều khiển topology](./console.md#topology).

Đối với [chế độ xem System](./console.md#system), hãy đọc một snapshot mới trên mỗi nút
báo cáo, sau đó so sánh tên máy chủ (hostname) và PID của daemon với cùng đích được chọn thông qua
controller trong CLI và Console. CI kiểm tra rằng một danh tính máy có thể báo cáo máy chủ của
chính nó và không thể sử dụng phương thức hướng người dùng để chuyển tiếp yêu cầu tới nút thứ ba.

Các bài kiểm thử nghiệm thu HTTP của daemon kiểm tra tính khả dụng (liveness) và mức độ sẵn sàng (readiness) công khai, lỗi xác thực cho năm Health RPC chi tiết, cũng như quyền truy cập đọc của con người và máy. Các bài kiểm thử nhân bản sử dụng một peer TCP thực tế phơi bày một outbox không được bảo vệ và xác minh rằng controller từ chối nó. Cơ chế xác nhận chỉ dành cho máy và đối soát quản trị có các bài kiểm thử riêng biệt. Các bài kiểm thử phục hồi WAL bao gồm mất xác nhận, phản hồi một phần, lỗi đĩa và loại bỏ do đầy dung lượng.

G05 sử dụng các thao tác phát hành của Xec cho việc khám phá workspace, chuẩn bị gói lưu trữ
bất biến, xác minh tag và đối soát registry. CI diễn tập các kịch bản phát hành bị gián đoạn,
tiếp tục lại, xung đột digest, kênh RC và tag không liên quan trên các endpoint
Git và npm cô lập. Xem [quy trình phát hành dành cho maintainer](../community/contributing.md#release-process).

G01 và G02 triển khai cơ chế tiếp nhận người nhận có chữ ký cho các thao tác dừng stack được quản lý và phục hồi các bản phát hành ứng dụng được lưu giữ. PostgreSQL
xác định leader hiện tại và SQLite lưu giữ epoch cao nhất của mỗi người nhận.
Bài kiểm thử tiếp quản chuyển giao quyền lãnh đạo sau bước ứng dụng và xác minh rằng
controller cũ không thể ngừng hoạt động hạ tầng, ngay cả sau khi tạo lại
người nhận. Các phương thức giao thức nút yêu cầu danh tính máy. Việc chuyển giao quyền lãnh đạo
yêu cầu quản trị viên. CLI và Console hiển thị nút, epoch và kết quả biên nhận.
Nghiệm thu phục hồi chuyển giao một lease PostgreSQL thực tế giữa các lần khởi chạy ứng dụng liên tiếp và kiểm tra rằng controller cũ không thể điều phối lần tiếp theo. Các bài kiểm thử phía owner kiểm tra các tiến trình thực tế và bằng chứng phát hành. Kích hoạt fleet và nghiệm thu đầu-cuối trực tiếp là các cổng kiểm soát riêng biệt. Các cấp phát trước đó
yêu cầu bằng chứng quyền sở hữu rõ ràng. Việc cấp phát tài nguyên, định tuyến và phục hồi có trạng thái
vẫn cần cơ chế fencing đặc thù theo từng thao tác.

Ứng viên Xec 0.13 của G03 chuyển phần triển khai giao thức vào `@xec-sh/ssh`.
Đây là một bản fork thuộc quyền sở hữu được tách nhánh từ `ssh2`, vẫn giữ nguyên ghi công MIT gốc;
đây không phải là một giao thức SSH được phát minh mới. Gói này sở hữu phần xác thực,
xác minh máy chủ, kênh, SFTP, chuyển tiếp cổng và lease kết nối. Core sở hữu
phần điều hợp thực thi và ánh xạ các lỗi từ xa vào hợp đồng kết quả chung của nó.
Các ứng dụng SSH trực tiếp nhập gói dùng chung này; phần tự động hóa của Omnitron sử dụng
bộ điều hợp của Core và trình điều khiển terminal của nó sử dụng `SSHClient`.

Chính sách tin cậy và xác thực là một phần của danh tính kết nối. Một kết nối trong
pool sẽ xác thực lại độ tin cậy trước một lần mượn mới; việc từ chối tin cậy ngăn chặn tác vụ
mới mà không âm thầm chấm dứt một lease khác đang hoạt động. Kiểm tra máy chủ nghiêm ngặt
là mặc định. Các lệnh, trình lắng nghe được chuyển tiếp và các tác vụ truyền tệp giữ nguyên giới hạn
yêu cầu và cơ chế hủy riêng. Sau khi một lệnh được gửi đi, việc mất kết nối truyền tải
có thể khiến kết quả của nó không xác định; việc hủy không phải là bằng chứng cho thấy tiến trình từ xa
đã dừng và không bao giờ cho phép tự động chạy lại. Các tunnel đang hoạt động giữ lại lease của chúng
qua các mốc thời gian nhàn rỗi và vòng đời. Quá trình dọn dẹp thông thường tiếp tục sau khi giải phóng, và
các lỗi dọn dẹp vẫn có thể quan sát được bởi owner.

Các bài kiểm thử peer độc lập và artifact đã cài đặt của gói bao phủ các gói tin sai
định dạng, tràn cửa sổ nhận, ghi vào bộ đệm trong khi đóng kênh, ghi
ChaCha lồng nhau, xử lý phản hồi và đóng SFTP, xác thực, độ tin cậy khóa máy chủ
và dọn dẹp có giới hạn. Thành công của kiểm thử mã nguồn là bằng chứng cho các đầu vào mã nguồn đó;
nó không xác lập sự nghiệm thu cho các gói lưu trữ npm trong tương lai. G03 và G06 yêu cầu
các bài kiểm thử tương tự và các lệnh import consumer công khai trên bao đóng gói Core/SSH
đã chọn, không có alias mã nguồn ngang hàng nào cung cấp bù cho một hợp đồng bị thiếu. Sau khi
kích hoạt, hãy ghi lại phiên bản đang chạy và lặp lại các bước kiểm tra vai trò, khóa máy chủ và phiên
thông qua CLI và Console trên các nút đích.
