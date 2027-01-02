---
id: "vi/omnitron/release-readiness"
slug: "/vi/docs/omnitron/release-readiness"
title: "Mức độ sẵn sàng phát hành"
description: "Kế hoạch triển khai và nghiệm thu theo trình tự cho control plane, thực thi, bảo mật, Console và các tích hợp gói."
locale: "vi"
canonicalId: "omnitron/release-readiness"
canonicalSha256: "05c065ab86797f86"
---

# Mức độ sẵn sàng phát hành {#release-readiness}

Trang này định nghĩa các cổng kiểm soát triển khai và nghiệm thu. Đây không phải là
báo cáo trạng thái phát hành trực tiếp. Mỗi cổng cần có mã nguồn, các bài kiểm thử đối kháng,
tài liệu và xác minh dạng đóng gói. Việc kích hoạt một bản cài đặt cần có bản ghi được rà soát riêng. Hãy theo dõi
**đã triển khai**, **đã xác minh** và **đã kích hoạt** một cách tách biệt: một bài kiểm thử mã nguồn vượt qua không chứng minh rằng hệ thống đang chạy
đã nhận được bản vá. Hãy sử dụng biên nhận thẩm định của ứng viên và trạng thái của từng
bản cài đặt cho các quyết định đó.

Phạm vi bao gồm các yếu tố chặn phát hành đã biết và các giới hạn sản phẩm được xác định trước đó.
Không âm thầm trì hoãn một hạng mục bằng cách đổi tên nó thành tính năng lộ trình. Nếu một
phụ thuộc bên ngoài cản trở việc hoàn thành, hãy ghi nhận chính xác phụ thuộc đó và giữ cho
tính năng ở trạng thái không khả dụng hoặc bị giới hạn rõ ràng cho đến khi các tiêu chí nghiệm thu của nó đạt yêu cầu.

## Thẩm định npm cuối cùng {#final-npm-qualification}

Đóng băng một commit mã nguồn và chuẩn bị chính xác lô lưu trữ của nó. Kiểm tra các biên nhận bằng `--status`. Chỉ sử dụng `--finish` cho [nhà phát hành được ủy quyền](../community/contributing.md#release-process) trên registry Omnitron.

```sh
pnpm exec xec release <version> --prepare
pnpm exec xec release <version> --status
pnpm exec xec release <version> --finish
```

Quá trình chuẩn bị sẽ build và đóng gói một lần, sau đó giữ lại các gói lưu trữ trước khi kiểm tra
ba consumer npm độc lập: runtime tối thiểu, toàn bộ các gói công khai
cùng lúc và riêng Lumen. Mỗi consumer sẽ xác minh danh tính của các gói lưu trữ đã cài đặt và
chạy kiểm tra audit; consumer Lumen cũng kiểm tra hành vi SSR, MCP và trình duyệt.
`release.json` chỉ được ghi sau khi việc nghiệm thu và dọn dẹp thành công. Một consumer bị từ chối
có thể thử nghiệm thu lại đối với cùng producer và các byte lưu trữ đó;
đầu vào thay đổi hoặc các gói lưu trữ bị hỏng sẽ bị từ chối tái sử dụng.

`--status` và quá trình phát hành sẽ xác minh danh mục lưu trữ đã được nghiệm thu, các biên nhận producer
và nghiệm thu chuẩn tắc, commit mã nguồn, công thức (recipe), chính sách và lockfile phụ thuộc.
Quá trình phát hành không lặp lại các bước build, kiểm tra consumer hay băm cây runtime.
Quy trình phát hành có thể sử dụng phiên bản Node hoặc môi trường khác
với producer đã ghi nhận. Thiếu nghiệm thu, dọn dẹp chưa hoàn tất hoặc bằng chứng bị thay đổi
sẽ chặn việc phát hành.

Thẩm định runtime là một thao tác tách biệt:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Thao tác này xác minh bản chuẩn bị đã được nghiệm thu như bản build sạch đầu tiên, thực hiện một bản build
độc lập thứ hai, và yêu cầu CI cùng quy trình chuyển đổi/khôi phục nguyên bản (native transition/rollback) trên các phiên bản
Node đã cấu hình. Việc đối chiếu, CI và thẩm định nguyên bản chạy đồng thời và giữ lại
bằng chứng giai đoạn riêng. Một giai đoạn thất bại hoặc không khả dụng vẫn giữ nguyên trạng thái thất bại hoặc
không khả dụng; việc nghiệm thu npm không thay thế cho nó. Các bản cập nhật runtime được quản lý yêu cầu
bước thẩm định này. Việc hoàn tất thẩm định runtime không phải là điều kiện tiên quyết để phát hành npm.

Nghiệm thu runtime cũng bao gồm hợp đồng tiếp nhận của bản cài đặt đích:

1. Tiếp nhận bản phát hành từ xa sử dụng giao thức owner thường trú đã xác minh và
   đích Node chính xác mà bản cài đặt đó sẽ dùng. Một ứng dụng đã đóng băng tự sở hữu
   SDK của nó; việc trùng khớp với commit Git của owner không phải là hợp đồng tương thích.
   Thiếu danh tính, giao thức owner không được hỗ trợ, bao đóng chưa hoàn chỉnh hoặc một
   đích khác biệt phải từ chối bàn giao. Xem [tiếp nhận bản phát hành](./releases.md).
2. Kiểm tra trình biên dịch và linter bao phủ mã production và tất cả fixture kiểm thử.
   Các bài kiểm thử máy chủ của Omnitron kế thừa các tùy chọn backend nghiêm ngặt của nó; các bài kiểm thử Console sử dụng
   cấu hình trình duyệt của nó. Cả hai đều thuộc về kiểm tra kiểu (typecheck) thông thường của workspace.
3. Thẩm định nguyên bản bàn giao một ứng dụng được build bằng SDK ứng viên
   thông qua execution owner trước đó, xác minh đồ thị phụ thuộc riêng của nó,
   tái sử dụng bản cài đặt đã xác minh và khôi phục ứng dụng được giữ lại.
   Chỉ riêng phiên bản controller trùng khớp không phải là bằng chứng về khả năng tương thích của ứng dụng.
   Hãy ghi nhận việc nghiệm thu CLI và Console tách biệt với các fixture cô lập.

Không tái sử dụng kết quả đạt từ một commit trước đó làm bằng chứng cho commit được chọn.
Việc chuẩn bị và phát hành không kích hoạt hệ thống đang chạy. Bất kỳ lần tạm dừng hệ thống trực tiếp nào được yêu cầu
trước tiên đều cần một kế hoạch chuyển đổi, xác minh và khôi phục rõ ràng.

Để xuất SDK cho maintainer, hãy chạy cổng kiểm tra khả năng tái lập từ kho mã nguồn:

```sh
pnpm check:reproducibility --revision <full-commit> --out /absolute/new/qualification
```

Lệnh độc lập này chạy quy trình cài đặt đóng băng thông thường và build đầy đủ trong
hai bản checkout độc lập, sau đó đối chiếu cả runtime đã niêm phong lẫn mọi
gói lưu trữ đã chuẩn hóa. Đầu ra thành công bao gồm `runtime/`,
`sdk/framework-manifest.json`, các gói lưu trữ SDK và `QUALIFICATION.json`. Coi
biên nhận thẩm định là dấu mốc hoàn tất; một thư mục chưa đầy đủ không phải là
bản xuất được chấp nhận. Nếu không có `--revision`, commit được chọn là `HEAD`.

[Quy trình phát hành dành cho maintainer](../community/contributing.md#release-process)
tái sử dụng bản chuẩn bị đã được nghiệm thu làm bản build tái lập đầu tiên, trong khi
lệnh độc lập tạo mới cả hai từ đầu. Hãy xuất từ các gói lưu trữ đã được xác minh.
Trạng thái Git sạch không khiến một thư mục build hiện có trở thành chuẩn tắc: việc phát hành Console
giữ lại các tài nguyên đã băm cũ hơn để các tab đang mở có thể tiếp tục tải các
chunk của chúng. Những thế hệ đang được phục vụ đó không thuộc về một gói lưu trữ SDK mới. Không
thay thế các gói lưu trữ chuẩn bị đã niêm phong bằng bản đóng gói sau đó của một bản checkout đang làm việc.

## Các bất biến {#invariants}

- Một dự án sở hữu nhiều môi trường/stack; một cấp phát (allocation) xác định
  dự án, stack, workload, bản sửa đổi (revision) và hiện thân node (node incarnation) của nó. Tên hiển thị và địa chỉ mạng
  không xác lập quyền sở hữu.
- Kysera sở hữu các thành phần cơ sở dữ liệu và cơ chế di trú (migration); Titan cung cấp
  vòng đời, chính sách, hợp đồng và tích hợp có thể tái sử dụng; Omnitron sở hữu ý định
  và vận hành hạ tầng. Xec sở hữu thực thi và SSH; Prism sở hữu tương tác có thể tái sử dụng.
- CLI, Console và các agent sử dụng cùng hợp đồng máy chủ, quyền hạn, nhật ký thao tác
  và lý do chẩn đoán. Client không bao giờ tự quyết định xem một thao tác có an toàn hay không.
- Mọi thao tác thay đổi trạng thái (mutation) đều được tiếp nhận dựa trên thẩm quyền hiện tại và tài nguyên chính xác. Một lần quá thời gian chờ (timeout)
  có nghĩa là kết quả chưa xác định cho đến khi được đối soát, không phải thành công và không phải quyền được phát lại (replay).
- Các ứng dụng đang chạy, thử nghiệm được ghim, dữ liệu và bằng chứng lịch sử vẫn tồn tại xuyên suốt
  các bản nâng cấp phát triển và backend. Việc thay thế process-owner đòi hỏi một kế hoạch tạm dừng
  và khôi phục đã được rà soát. Các bản build mã nguồn sử dụng đầu ra cô lập.
- Các tính năng tùy chọn vẫn có thể import độc lập. Một daemon cơ bản không yêu cầu
  agent SDK, trình chỉnh sửa trên trình duyệt, tài khoản đám mây hay dịch vụ đồng thuận.

## Các cổng bàn giao theo thứ tự {#ordered-delivery-gates}

| Cổng | Phạm vi triển khai và ranh giới kiến trúc | Bằng chứng nghiệm thu | Phụ thuộc |
| --- | --- | --- | --- |
| G00 — Đường cơ sở | Kiểm kê các phiên bản mã nguồn, artifact đang hoạt động, chủ sở hữu, PID/thời điểm khởi chạy ứng dụng, lược đồ cơ sở dữ liệu, biên nhận sao chép (replication receipt) và môi trường thử nghiệm đã ghim. Thiết lập môi trường kiểm thử cô lập có thể tái lập và các fixture lỗi. | Bảng kiểm kê trước/sau, artifact rollback bất biến, không thay thế phần phụ thuộc đang chạy trực tiếp trong quá trình phát triển. | — |
| G01 — Thẩm quyền cụm | Loại bỏ thẩm quyền bầu chọn ẩn danh; gắn kết danh tính máy với các thao tác được phép. Thay thế các giả định lãnh đạo dễ bay hơi bằng cơ chế điều phối bền vững, ngữ nghĩa lỗi tường minh và cơ chế cô lập (fencing). Từ chối công bố mạng không an toàn khi sử dụng thông tin xác thực quản trị viên được khởi tạo sẵn. Nêu rõ mức độ sẵn sàng cơ sở dữ liệu/điều phối mà cụm yêu cầu. | Các bài kiểm thử giả mạo danh tính, phát lại (replay), epoch cũ, khởi động lại, nhiều controller đồng thời, phân tách mạng, mất cơ sở dữ liệu và phản hồi trễ. Không chấp nhận quyền lãnh đạo hoặc hiệu ứng khi thẩm quyền chưa chắc chắn. | G00 |
| G02 — Vòng đời stack | Thao tác dừng được node xác nhận với quyền sở hữu chính xác theo project/stack/allocation, tuần tự hóa và danh tính thao tác bền vững. Giữ nguyên khả năng quan sát từ xa và hạ tầng khi xảy ra lỗi cục bộ. Xử lý các lần thử lại, phản hồi bị mất, node không thể truy cập và danh tính triển khai cũ mà không làm dừng một stack khác. | Các bài kiểm thử đa node với một node không thể truy cập, lỗi dừng, incarnation cũ, khởi động lại controller và yêu cầu lặp lại. CLI/Console thống nhất về các trạng thái đã dừng, cục bộ và không xác định. | G01 |
| G03 — Xec SSH | `@xec-sh/ssh` sở hữu phần triển khai giao thức đã được rà soát bắt nguồn từ `ssh2`, phần ghi công MIT tương ứng, hợp đồng client, SFTP và các lease kết nối. Xec Core điều hợp gói đó cho việc thực thi lệnh; các ứng dụng không tự thêm một SSH client hay chính sách giao thức khác. Kiểm toán các lỗi từ upstream và bản fork thuộc sở hữu; xác minh độ tin cậy, truyền luồng (streaming), PTY/thay đổi kích thước, chuyển tiếp cổng (forwarding), hủy bỏ và thời hạn (deadlines). Các kiểu công khai và giao thức phải cài đặt và hoạt động từ cùng một gói lưu trữ. | Các fixture tương tác độc lập với OpenSSH; xác thực bằng mật khẩu/khóa/agent; sai lệch host-key; truyền dữ liệu Unicode/nhị phân; các kênh song song; điều tiết lưu lượng (backpressure); truyền tải bị gián đoạn; giải phóng tunnel; không rò rỉ tiến trình, bộ mô tả tệp hay bí mật. Kiểm tra ranh giới phụ thuộc phân biệt giữa import trực tiếp và các mục bắc cầu trong lockfile. Tái hiện các báo cáo lỗi upstream liên quan và ghi nhận biện pháp giảm thiểu. | G00; G02 trước khi kích hoạt trên toàn cụm máy (fleet) |
| G04 — Chính sách truy cập dùng chung | Hoàn thiện quyền cấp theo phạm vi tài nguyên, vai trò tùy chỉnh, từ chối tường minh, trần ủy quyền, thu hồi phiên và tạm ngưng tài khoản trong tầng chính sách dùng chung. Tách biệt danh tính con người, dịch vụ và agent; thông tin xác thực máy có đặc quyền không thể trở thành ủy quyền người dùng. Thiết kế MFA/SSO như các bộ điều hợp danh tính tùy chọn kèm quy trình đăng ký và khôi phục đã được kiểm thử. | Cùng một ma trận cho phép/từ chối xuyên suốt HTTP, Netron, CLI và Console; cô lập chéo giữa các dự án; thu hồi tức thời; kiểm thử leo thang đặc quyền và phiên cũ; kiểm thử tích hợp ứng dụng. | G01 |
| G05 — Giao dịch phát hành | Khám phá toàn bộ các workspace có thể xuất bản; xác thực các phần export và thứ tự phụ thuộc. Đảm bảo chế độ chạy thử (dry-run) chỉ đọc, thẻ prerelease chính xác, thay đổi git được giới hạn đúng phạm vi, đẩy thẻ (tag push) chính xác và quá trình xuất bản dở dang có thể tiếp tục lại mà không ghi đè các phiên bản đã xuất bản. Sửa chữa các điểm vào (entry point) xuất bản bị thiếu. | Registry thử nghiệm (sandbox) và git remote bao phủ các kịch bản xuất bản bị gián đoạn, phiên bản đã tồn tại, thẻ phân kỳ, cây thư mục bẩn (dirty tree), chạy lại và prerelease; danh mục gói không có thiếu sót. Việc xuất bản vẫn là một thao tác riêng biệt của người vận hành. | G00 |
| G06 — Tích hợp registry | Phát hành các artifact Xec/Kysera đã xác minh, sử dụng các phiên bản từ registry trong manifest của Omnitron và ứng dụng, đồng thời loại bỏ các đường dẫn anh em (sibling paths)/ghi đè vendor tại thời điểm phát hành. Giữ lại các workspace phát triển có chủ đích dưới dạng một chế độ tường minh. Duy trì khả năng truy cập các migration thông qua facade của Omnitron. | Cài đặt/build/kiểm thử sạch từ các tệp tarball khi không có sẵn các kho mã nguồn anh em; manifest và lockfile khớp nhau; kiểm tra bao đóng runtime (runtime closure) và migration cho mọi ứng dụng. | G03, G04, G05 |
| G07 — Các cổng chất lượng bắt buộc | Sửa các lỗi lint/kiểu dữ liệu, các fixture lỗi thời và các lệnh kiểm thử che giấu lỗi. Yêu cầu chạy lint, trình biên dịch, kiểm thử đơn vị/tích hợp/bảo mật có giá trị, kiểm tra export của gói, tài liệu và cài đặt sạch trong CI. Cô lập các fixture dịch vụ và giữ nguyên lỗi gốc khi dọn dẹp. | Các bài kiểm thử thất bại (red tests) làm hỏng CI; các fixture bắt buộc không khả dụng báo lỗi rõ ràng; vượt qua ma trận Node/nền tảng được hỗ trợ; trang web build thành công kèm kiểm tra liên kết/nội dung. | G01–G06; mở rộng cho mọi cổng tiếp theo |
| G08 — Chẩn đoán bền vững | Hoàn thiện xác nhận nhật ký/chỉ số/kiểm toán (log/metric/audit), hàng đợi có giới hạn, phát tín hiệu lỗi và ngân sách truy vấn. Bảo toàn chính xác dấu thời gian/ranh giới đa dòng, danh tính khử trùng lặp và các khoảng trống lịch sử tường minh. Bổ sung con trỏ có thể tiếp tục (resumable cursors) và một bộ điều hợp thông báo Titan với cơ chế bàn giao bền vững, thử lại và khả năng quan sát dead-letter. | Kiểm thử sự cố/hết thời gian/phát lại/tải cao, đối soát từ nguồn đến cơ sở dữ liệu, hành vi bộ nhớ/lưu trữ bị giới hạn, mã chẩn đoán đồng nhất trên CLI/Console. Các hiệu ứng nhạy cảm phải có bằng chứng kiểm toán bền vững hoặc bị từ chối. | G01, G02, G04 |
| G09 — Topology chuẩn tắc | Hoàn thiện các mô hình môi trường, cấp phát (allocation), ràng buộc tài nguyên và định tuyến, bao gồm Docker/bare-metal/đa node và các hợp đồng dịch vụ cô lập chéo dự án. Mở rộng trình chỉnh sửa topology và mô hình đọc hiện có; không đưa vào một sổ đăng ký dự án (project registry) song song. | Cấu hình khả chuyển khứ hồi (round-trip); quyền sở hữu rõ ràng không nhập nhằng; các cạnh phụ thuộc từ bằng chứng khai báo và quan sát được; phân biệt bằng chứng cũ/thiếu; trình chỉnh sửa dễ tiếp cận ở cả kích thước màn hình hẹp và rộng. | G02, G04, G08 |
| G10 — Thao tác bền vững và khôi phục | Tái sử dụng một vòng đời lập kế hoạch/tiếp nhận/thực thi/xác minh được lưu trữ bền vững cho việc triển khai, di chuyển (migration), thay thế và mở rộng quy mô. Bổ sung cơ chế fencing theo node-incarnation, giữ chỗ năng lực (capacity reservations), miền lỗi (failure domains), nhóm dự phòng (reserve pools), ngân sách sẵn sàng và cơ chế bù trừ (compensation). Việc khôi phục có trạng thái đòi hỏi hợp đồng dữ liệu và fencing đặc thù theo nhà cung cấp. | Controller gặp sự cố ở mọi điểm chuyển tiếp; bàn giao trùng lặp; mất node; cạn kiệt năng lực; chủ sở hữu cũ; thay thế phi trạng thái an toàn; diễn tập khôi phục và rollback có trạng thái đặc thù theo nhà cung cấp. Không phát lại mù quáng hay chuyển đổi dự phòng dữ liệu tự động. | G01, G02, G08, G09 |
| G11 — Tự động hóa Xec | Lưu trữ các phiên bản thực thi và đầu vào bất biến, hiển thị trạng thái xác thực/tiến độ/đầu ra và bổ sung tiếp nhận lập lịch/webhook bền vững. Tách biệt công việc có thể khởi động lại khỏi các hiệu ứng cần đối soát. Quá trình thực thi không đáng tin cậy phải sử dụng ranh giới cô lập thực sự kèm ngân sách tài nguyên và bí mật. | Đồng bộ giữa CLI/Console; từ chối artifact bị giả mạo; hành vi hủy/khởi động lại; khử trùng lặp kích hoạt (trigger); các ranh giới chống thoát sandbox; giới hạn đầu ra và mức tiêu thụ tài nguyên. | G03, G04, G08, G10 |
| G12 — Bộ điều hợp agent | Các bộ điều hợp SDK nhà cung cấp tùy chọn sử dụng cùng danh tính được ủy quyền và các hợp đồng thao tác đã được rà soát. Hỗ trợ phân tích nhật ký, chỉ số, topology và cảnh báo trước khi thực thi có đặc quyền. Phân giải xác thực gói thuê bao/API từ các hợp đồng nhà cung cấp được hỗ trợ, không kế thừa token quản trị viên. | Thực thi giới hạn theo từng công cụ, tài nguyên, thời gian và ngân sách ở phía máy chủ; quyền cấp bị thu hồi sẽ chặn các hiệu ứng tiếp theo; phê duyệt theo đúng kế hoạch chính xác; kiểm toán có thể tái lập; không có đường vòng terminal tùy ý. | G04, G08, G10, G11 |
| G13 — Tệp và terminal | Giữ nguyên mô hình hai/đa khung (dual/multi-panel) đồng thời bổ sung các luồng truyền tải Netron hiệu quả, sao chép giữa các node có thể tiếp tục lại, kiểm tra xung đột/phiên bản, xem trước có giới hạn và chỉnh sửa an toàn. Hoàn thiện phản hồi vòng đời SSH và cơ chế khôi phục/gắn lại phiên được ủy quyền tường minh. | Sao chép/chỉnh sửa trên node thực tế có thay đổi quyền, hủy bỏ, kết nối lại, truyền tải dở dang và chỉnh sửa đồng thời; kiểm thử vượt thoát đường dẫn/symlink; quyền sở hữu và thời hạn phiên; kiểm chứng bàn phím và kích thước di động. | G03, G04, G08 |
| G14 — Tính nhất quán sản phẩm Console | Áp dụng một mô hình tương tác Prism thống nhất cho điều hướng, bảng, bộ lọc, menu, hộp thoại, nhật ký, topology, chỉ số, tệp và SSH. Phản hồi xác nhận tức thì, tiến độ thao tác, thử lại/hủy và lỗi có thể hành động cùng dùng chung trạng thái backend. Giới hạn phạm vi lệnh bàn phím mà không làm kẹt tiêu điểm (focus); hiển thị các phím tắt dễ khám phá. Giảm kích thước bundle ban đầu theo ranh giới năng lực. | Các luồng trình duyệt cho phạm vi quản trị viên/người vận hành/người xem/tùy chỉnh, thao tác chỉ dùng bàn phím, khôi phục tiêu điểm, nhãn trình đọc màn hình, khung nhìn hẹp/rộng, kết nối lại và các thao tác chậm/lỗi; ngân sách bundle và kết xuất đã đo đạc. | G02, G04, G08–G13 |
| G15 — Nghiệm thu đồng bộ | Build các ứng viên đã niêm phong (sealed candidates), xác minh mở rộng migration và rollback, kích hoạt backend mà không thay đổi chủ sở hữu ứng dụng khi có thể, sau đó xác thực các ứng dụng và giao diện công khai. Xuất bản đầy đủ tài liệu gói/API/vận hành và ghi chú phát hành kèm các ranh giới còn lại được nêu chính xác. | Bộ kiểm thử cài đặt sạch đầy đủ, build trang web, kiểm tra vai trò/SSH/tệp/triển khai qua CLI và Console thực tế, danh tính ứng dụng ổn định, đối soát sao chép và biên nhận, các artifact thử nghiệm được bảo vệ không thay đổi. | G00–G14 |

G05 có thể được chuẩn bị trong khi không có thay đổi runtime nào đang chờ xử lý. G07 phát triển theo từng cổng được triển khai; nó không bị trì hoãn đến cuối cùng. Tiến độ diễn ra thông qua các commit nhỏ, có thể rà soát được. Các phiên bản gói chỉ trở thành ứng viên phát hành (release candidate) sau khi runtime, các kiểu công khai và artifact đã đóng gói của chúng vượt qua cùng một tập hợp hợp đồng. Khả năng tương thích SDK cũng đòi hỏi một quy trình nâng cấp và rollback ứng dụng thông qua cùng một chủ sở hữu thường trú (resident owner), bao gồm cả bản cài đặt phát triển có đường dẫn khởi tạo (bootstrap path) giữ nguyên không đổi. Ghi nhận năng lực của chủ sở hữu `applicationRuntimeResolution: 1` tách biệt với phiên bản backend. Việc khởi chạy chủ sở hữu mới tinh và các lần import từ shell mới không đủ điều kiện xác nhận quá trình chuyển đổi đó.

## Hợp đồng kích hoạt và rollback {#activation-and-rollback-contract}

Mỗi bản ghi kích hoạt nêu rõ mã băm (digest) hiện tại và ứng viên, các tiến trình bị ảnh hưởng, thay đổi cấu hình/lược đồ, các lệnh chính xác, thời hạn sẵn sàng, các đầu dò nghiệm thu, điều kiện kích hoạt rollback và các lệnh rollback. Hãy sao lưu trước khi chuyển đổi và xác minh artifact rollback trước khi yêu cầu tạm dừng. Không coi việc bàn giao chỉ riêng backend là sự cho phép thay thế một chủ sở hữu thực thi (execution owner) hoặc khởi động lại các ứng dụng.

Các thay đổi lược đồ bổ sung tương thích vẫn được giữ nguyên trong quá trình rollback tệp nhị phân; việc rollback lược đồ mang tính phá hủy đòi hỏi một quyết định khôi phục dữ liệu riêng biệt. Xác minh cả tệp nhị phân cũ và mới được hỗ trợ trên lược đồ đã mở rộng. Đối với các thay đổi vòng đời từ xa, hãy duy trì khả năng quan sát và khôi phục ngay cả khi một node không thể xác nhận hiệu ứng.

Bản ghi phát hành phải phân biệt rõ giữa các lỗi, trạng thái chờ mức độ sẵn sàng của miền và bằng chứng không khả dụng. Bản ghi không được tuyên bố thành công chỉ dựa trên chỉ báo tiến trình màu xanh, không được che giấu cảnh báo bằng cách nới lỏng ngưỡng của nó, hoặc suy diễn rằng một tiến trình không thể truy cập đã dừng lại. Các danh tính thử nghiệm hiện có và các khoảng trống lịch sử vẫn được giữ nguyên vẹn.

### Triển khai một nhóm thay đổi {#roll-out-a-group-of-changes}

Chọn một commit mã nguồn sạch cho lô thay đổi và chờ lượt chạy CI của nó. Build cho từng hệ điều hành, kiến trúc và runtime Node mục tiêu. Ghi nhận riêng rẽ phiên bản hiện tại của backend, chủ sở hữu tiến trình và Console, cùng với danh tính và tình trạng sức khỏe của ứng dụng. Việc bàn giao backend có thể nâng cấp controller trong khi chủ sở hữu hiện tại vẫn tiếp tục vận hành các ứng dụng.

Cập nhật một node kiểm thử trước tiên. Trước khi chuyển sang node tiếp theo, hãy kiểm tra RPC đã xác thực, các xác nhận sao chép đang tiến triển, việc bàn giao một bản ghi nhật ký mới và tình trạng sức khỏe ứng dụng so với đường cơ sở. Trên một controller phục vụ Console, hãy xác minh thêm phiên bản tài nguyên (asset) đã xuất bản và kiểm tra trực tiếp giao diện người dùng bị ảnh hưởng. Nếu một tính năng mới yêu cầu một chủ sở hữu khác hoặc cần khởi động lại Console, hãy lập tài liệu về các tiến trình bị ảnh hưởng, tiêu chí dừng, artifact rollback và ngân sách khôi phục trước khi mở cửa sổ bảo trì đó. Ghi nhận phiên bản được chấp nhận gần nhất cho từng thành phần và từng node.

## Hợp đồng tài liệu {#documentation-contract}

Cập nhật tài liệu của tầng sở hữu cùng với mã nguồn: Xec cho phần thực thi,
Kysera cho các thành phần cơ sở dữ liệu nguyên thủy, Titan cho tích hợp tái sử dụng, Omnitron cho
vận hành và Console, và các kho lưu trữ ứng dụng cho hành vi đặc thù miền.
Cung cấp một luồng hoạt động ngắn gọn trước, sau đó đến cấu hình, ngữ nghĩa lỗi/phục hồi,
quyền hạn và các ví dụ. Tài liệu framework công khai sử dụng các dự án mẫu
chung; chi tiết triển khai riêng tư thuộc về bằng chứng của người vận hành bên ngoài gói.

Kiến trúc chi tiết vẫn nằm trong [Mặt phẳng điều khiển có khả năng phục hồi](./resilient-control-plane.md).
Kế hoạch này cung cấp thứ tự bàn giao và các cổng nghiệm thu, không phải một kiến trúc cạnh tranh.


## Bằng chứng triển khai hiện tại {#current-implementation-evidence}

CI so sánh các artifact phát hành từ hai bản checkout độc lập. Omnitron 0.4.47
sử dụng các hợp đồng Xec `^0.13.11` đã xuất bản cho việc kiểm tra và kết thúc
tài nguyên thực thi bền vững, tạo bản phát hành được lưu giữ, và API `@xec-sh/ssh` riêng biệt
(với `scripts/ci/workspace-build.mjs` xác minh đồ thị tác vụ Turbo và các giá trị băm đầu vào,
còn Xec xác thực source map tự chứa bên trong các tệp lưu trữ phát hành đã đóng gói).
Lockfile đã commit ghi lại các phiên bản đã phân giải và tính toàn vẹn. Quá trình chuẩn bị
phát hành kiểm tra cả khai báo lẫn các phiên bản đã cài đặt trước khi thay đổi
phiên bản hoặc build. Quá trình thẩm định kiểm tra các tệp lưu trữ thực tế và đồ thị phụ thuộc
đã cài đặt; biên nhận của một bản phát hành trước đó không đủ điều kiện cho một ứng viên
đã thay đổi. Lộ trình phân phối qua npm là:

1. Xuất bản và xác minh các gói Xec cung cấp những hợp đồng đó.
2. Tạo lockfile registry thực tế và xác minh bản cài đặt Omnitron cố định.
   Các bí danh mã nguồn dùng trong các bài kiểm thử cô lập không đáp ứng cổng kiểm soát này.
3. Chuẩn bị lô tệp lưu trữ niêm phong của Omnitron và xác minh chính xác các gói tiêu thụ npm của nó.
   Chỉ xuất bản sau khi nghiệm thu, dọn dẹp và các biên nhận chuẩn đã được xác nhận.
4. Thẩm định các gói tiêu thụ tài liệu dựa trên các phiên bản Lumen và Prism đã xuất bản.

Trước khi cập nhật một runtime được quản lý, hãy hoàn thành riêng biệt việc so sánh
build độc lập, CI và chuyển đổi/hoàn nguyên gốc trên các phiên bản Node đã chọn.
Chỉ tái sử dụng bằng chứng thông qua hợp đồng danh tính đầu vào đã được xác minh của recipe, sau đó
áp dụng kế hoạch chuyển đổi và hoàn nguyên đã được rà soát của bản cài đặt. Quá trình thẩm định
có thể chạy song song với phân phối npm; việc xuất bản không chứng nhận rằng quá trình này đã đạt.

Đây là các yêu cầu về phụ thuộc và nghiệm thu, không phải khẳng định trực tiếp rằng một ứng viên
được chọn đã được xuất bản, đủ điều kiện cho các thay đổi runtime hay đang hoạt động.

Chạy `pnpm audit --audit-level low` để kiểm tra các phụ thuộc runtime và phát triển,
và `pnpm check:packages` để xác minh mọi export công khai bên trong các tệp lưu trữ đã đóng gói.
CI và quá trình chuẩn bị phát hành còn cài đặt các tệp lưu trữ thực tế vào một gói tiêu thụ npm
độc lập và kiểm toán các phụ thuộc production của nó: các ghi đè workspace không bảo vệ
một gói tiêu thụ đã xuất bản. KB xuất bản cây phụ thuộc trích xuất đã kiểm thử của mình bằng cách sử dụng
bundled dependencies tiêu chuẩn của npm. Cơ chế tiếp nhận của framework kiểm tra danh tính,
tệp và các cạnh phụ thuộc đã khai báo của mọi gói đi kèm, cả trong bản cài đặt npm lẫn sau khi đồ thị
ứng dụng khả chuyển được hiện thực hóa. Các gói gộp không khai báo, tệp bị chỉnh sửa, phụ thuộc bị thiếu
và liên kết lưu trữ vẫn bị từ chối.
Mỗi đích triển khai vẫn cần danh tính runtime, bằng chứng khởi chạy và hồ sơ triển khai riêng.

G09 và G14 bao gồm bước kiểm tra trên Chromium đối với thành phần tô-pô production và
routing worker của nó. Chạy `pnpm --filter @omnitron/console test:browser` sau khi cài đặt
Playwright Chromium. Bộ fixture kiểm thử các dịch vụ dùng chung ở các kích thước 320, 768 và 1440 CSS
pixel. Tất cả các liên kết đã khai báo phải được kết xuất, giới hạn của bảng điều khiển và trình kiểm tra phải vừa vặn, và
các vị trí đã thay đổi bằng con trỏ hoặc bàn phím phải được giữ nguyên sau khi tải lại. Trên một bản cài đặt
đang chạy, cũng hãy so sánh số lượng liên kết đã kết xuất với danh mục và mở
một kết nối để kiểm tra bằng chứng của nó. Xem [các điều khiển tô-pô](./console.md#topology).

Đối với [chế độ xem System](./console.md#system), đọc một snapshot mới trên mỗi nút báo cáo,
sau đó so sánh hostname và PID daemon của nó với cùng đích đã chọn thông qua
bộ điều khiển trong CLI và Console. CI kiểm tra rằng một danh tính máy có thể báo cáo
máy chủ của chính nó và không thể sử dụng phương thức hướng người dùng để chuyển tiếp yêu cầu tới nút thứ ba.

Các bài kiểm thử nghiệm thu HTTP của daemon kiểm tra tính sẵn sàng (readiness) và trạng thái sống (liveness) công khai, lỗi xác thực cho năm Health RPC chi tiết, cùng quyền truy cập đọc của con người và máy. Các bài kiểm thử sao chép sử dụng một TCP peer thực tế phơi bày một outbox không được bảo vệ và xác minh rằng bộ điều khiển từ chối nó. Xác nhận chỉ dành cho máy và đối soát quản trị có các bài kiểm thử riêng. Các bài kiểm thử phục hồi WAL bao gồm mất xác nhận, phản hồi một phần, lỗi đĩa và loại bỏ do đầy dung lượng.

G05 sử dụng các thao tác phát hành của Xec cho việc khám phá workspace, chuẩn bị tệp lưu trữ
bất biến, xác minh tag và đối soát registry. CI diễn tập một
lần xuất bản bị gián đoạn, tiếp tục lại, xung đột digest, kênh RC và một
tag không liên quan trên các điểm cuối Git và npm cô lập. Xem
[quy trình phát hành dành cho người bảo trì](../community/contributing.md#release-process).

G01 và G02 triển khai cơ chế tiếp nhận bên nhận có chữ ký cho các lệnh dừng stack được quản lý và phục hồi các bản phát hành ứng dụng được lưu giữ. PostgreSQL
xác định nút dẫn đầu hiện tại và SQLite lưu giữ epoch cao nhất của mỗi bên nhận.
Bài kiểm thử tiếp quản chuyển giao quyền dẫn đầu sau bước ứng dụng và xác minh rằng
bộ điều khiển trước đó không thể thu hồi hạ tầng, ngay cả sau khi tạo lại
bên nhận. Các phương thức giao thức nút yêu cầu danh tính máy. Việc chuyển giao quyền dẫn đầu
yêu cầu quản trị viên. CLI và Console hiển thị nút, epoch và kết quả biên nhận.
Nghiệm thu phục hồi chuyển giao một lease PostgreSQL thực tế giữa các lần khởi chạy ứng dụng liên tiếp và kiểm tra rằng bộ điều khiển cũ không thể điều phối lần tiếp theo. Các bài kiểm thử của thành phần sở hữu thực thi các tiến trình thực tế và bằng chứng phát hành. Kích hoạt cụm máy và nghiệm thu đầu-cuối trực tiếp là các cổng riêng biệt. Các phân bổ trước đó
yêu cầu bằng chứng sở hữu rõ ràng. Việc cấp phát, định tuyến và phục hồi có trạng thái
vẫn cần cơ chế rào chắn (fencing) đặc thù theo từng thao tác.

Ứng viên Xec 0.13 của G03 chuyển phần triển khai giao thức vào `@xec-sh/ssh`.
Đây là một nhánh fork thuộc quyền sở hữu được dẫn xuất từ `ssh2`, giữ nguyên ghi nhận bản quyền MIT gốc;
nó không phải là một giao thức SSH mới được phát minh. Gói này sở hữu xác thực,
xác minh máy chủ, kênh, SFTP, chuyển tiếp và lease kết nối. Core sở hữu
lớp thích ứng thực thi và ánh xạ các lỗi từ xa vào hợp đồng kết quả chung của nó.
Các ứng dụng SSH trực tiếp nhập gói dùng chung này; hệ thống tự động hóa của Omnitron sử dụng
bộ thích ứng của Core và trình điều khiển terminal của nó sử dụng `SSHClient`.

Chính sách tin cậy và xác thực tạo thành một phần của danh tính kết nối. Một kết nối
trong pool xác thực lại độ tin cậy trước mỗi lần mượn mới; việc từ chối tin cậy ngăn cản
tác vụ mới mà không âm thầm chấm dứt một lease đang hoạt động khác. Kiểm tra máy chủ nghiêm ngặt
là mặc định. Các lệnh, trình lắng nghe chuyển tiếp và quá trình truyền tải giữ nguyên
giới hạn yêu cầu và cơ chế hủy riêng. Sau khi một lệnh được điều phối, việc mất kết nối vận chuyển
có thể khiến kết quả của nó không xác định; việc hủy không phải là bằng chứng cho thấy tiến trình từ xa
đã dừng và không bao giờ cho phép tự động chạy lại. Các đường hầm đang hoạt động giữ nguyên lease của chúng
qua các mốc thời gian rảnh và thời gian sống. Quá trình dọn dẹp thông thường tiếp tục sau khi giải phóng, và
lỗi dọn dẹp vẫn có thể quan sát được đối với bên sở hữu.

Các bài kiểm thử peer độc lập và artifact đã cài đặt của gói bao gồm các gói tin
sai định dạng, tràn cửa sổ nhận, ghi dữ liệu đệm trong lúc đóng kênh, ghi ChaCha lồng nhau,
xử lý phản hồi và đóng SFTP, xác thực, tin cậy khóa máy chủ
và dọn dẹp có giới hạn. Thành công của bài kiểm thử mã nguồn là bằng chứng cho các đầu vào mã nguồn đó;
nó không xác lập sự nghiệm thu cho các tệp lưu trữ npm trong tương lai. G03 và G06 yêu cầu
cùng các bài kiểm thử và lệnh nhập gói tiêu thụ công khai đó đối với bao đóng gói Core/SSH đã chọn,
không có bí danh mã nguồn ngang hàng nào cung cấp hợp đồng bị thiếu. Sau khi
kích hoạt, hãy ghi lại phiên bản đang chạy và lặp lại các kiểm tra vai trò, khóa máy chủ và phiên
thông qua CLI và Console trên các nút đích.
