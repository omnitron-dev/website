---
id: "vi/omnitron/backend-handoff"
slug: "/vi/docs/omnitron/backend-handoff"
title: "Thay thế backend"
description: "Thay thế control plane trong khi resident owner giữ lại các tiến trình ứng dụng."
locale: "vi"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "9c5fa5ebfbad2af8"
---

# Thay thế backend {#backend-replacement}

Thực thi thường trú tách rời backend khỏi tiến trình sở hữu các ứng dụng. `omnitron backend upgrade` thay thế backend trong khi owner thường trú vẫn giữ nguyên PID ứng dụng, các pool, route topology cục bộ, các watcher và cơ chế ghi log ra đĩa. Các yêu cầu từ CLI và Console sẽ tạm dừng trong quá trình thay thế và kết nối lại sau đó; đây không phải là tính khả dụng liên tục không gián đoạn của control plane.

Thực thi thường trú là tùy chọn kích hoạt (opt-in) trên POSIX. Cơ chế này hỗ trợ vận hành không qua trình quản lý và các dịch vụ hệ điều hành tách biệt cho execution owner và backend guardian. Bố cục một dịch vụ kiểu cũ bị từ chối: việc tách một tiến trình con không thiết lập quyền sở hữu dịch vụ độc lập. Việc thay thế owner hoặc Node runtime của nó vẫn yêu cầu một khoảng thời gian bảo trì ứng dụng.

Để có phần giới thiệu trực quan về owner, guardian, topology của node và các thuật ngữ Console, hãy bắt đầu với [hướng dẫn kiến trúc](./architecture.md).

## Chọn cơ chế cập nhật {#choose-the-update-mechanism}

| Mục đích | Điểm vào | Phạm vi giới hạn |
| --- | --- | --- |
| Cập nhật cơ chế giám sát cục bộ, Console và các stack đã ghi nhận | `runtime update prepare` / `apply` | Xem xét toàn bộ kế hoạch cục bộ và có thể khởi động lại các ứng dụng được liệt kê; xem [cập nhật runtime cục bộ](./cli.md#local-runtime-updates). |
| Thay thế resident backend cục bộ | `backend upgrade <sealed-dist>` thông qua trình giám sát cục bộ của nó | Giữ lại owner và các tiến trình ứng dụng. Fleet không thể tự cập nhật controller khởi tạo lệnh. |
| Thay thế các backend được quản lý từ xa | `fleet rollout` hoặc Console **Nodes → Managed backend updates** | Sử dụng các bản build đã đóng gói kín và một biên nhận bền vững dùng chung giữa CLI và Console. |
| Khởi tạo một guardian độc lập phiên bản cũ hơn | Lệnh gốc `backend guardian prepare` và `apply` đã được xem xét | Một cửa sổ riêng biệt đã được kiểm định trước khi sử dụng `kernelHandoff@1`. Giữ lại backend và owner đã chọn. |
| Thay thế gói workspace của host gắn kết | `fleet upgrade` hoặc Console **Advanced · workspace source bundle upgrades** | Sử dụng hợp đồng host/app kiểu cũ và có thể khởi động lại các ứng dụng. Các host được giám sát độc lập bắt buộc dùng luồng managed backend. |

Lần chuyển đổi đầu tiên từ một daemon gắn kết sang một owner độc lập vẫn yêu cầu một khoảng thời gian bảo trì ứng dụng. Cả kế hoạch fleet lẫn cập nhật guardian đều không chuyển giao quyền sở hữu ứng dụng sang một tiến trình owner mới.

Đối với bản cập nhật runtime cục bộ, trạng thái sức khỏe của từng ứng dụng do `prepare` ghi nhận sẽ là mức sàn nghiệm thu xuyên suốt quá trình `apply` cho đến nghiệm thu cuối cùng. Khi kiểm tra lại mà sức khỏe kém hơn, bản cập nhật sẽ bị từ chối trước bước cấp phép hoặc thay đổi tiến trình và giữ nguyên kế hoạch đã xem xét. Riêng việc sức khỏe tốt hơn không làm thay đổi mã băm xem xét. Các kiểm tra về generation, cấu hình, vai trò runtime và hạ tầng vẫn được áp dụng; việc xoay vòng worker vẫn có thể làm mất hiệu lực của generation hoặc danh mục đã xem xét.

Bước nghiệm thu cuối cùng bao quát tất cả các vai trò, trạng thái sẵn sàng của ứng dụng, các cơ chế theo dõi mã nguồn, các lượt khởi chạy được giữ lại, Console và hạ tầng gốc dưới một thời hạn quan sát duy nhất. Trạng thái sẵn sàng tạm thời khi khởi động khác với xung đột quyền sở hữu và kết quả không xác định. Một lượt quan sát bị hết thời gian chờ hoặc thất lạc sẽ giữ nguyên biên nhận chưa được xác nhận; hãy dùng `runtime update reconcile <digest>` để chấp nhận một ứng viên đang phục vụ đã được quan sát đầy đủ mà không cần khởi động lại lần nữa. Xem [cập nhật runtime cục bộ](./cli.md#local-runtime-updates) để biết quyết định khôi phục và các lệnh liên quan.

Việc cài đặt dịch vụ gốc trả về kết quả trước khi backend RPC sẵn sàng. Trong quá trình quan sát khởi động đã được xem xét, JSON `status` báo cáo `DAEMON_UNAVAILABLE` kèm một trạng thái vắng mặt có cấu trúc (`stopped`, `stale`, `silent` hoặc `unknown`). Ba trạng thái đầu tiên tiếp tục ở trạng thái chờ trong thời hạn dùng chung; các lỗi truyền tải không xác định và xung đột danh tính sẽ làm dừng quá trình nghiệm thu. Việc thiếu RPC không bao giờ được xem là thành công hay là sự cho phép để khởi chạy một owner khác.

Trên nhánh `main` hiện tại, quá trình khởi động nguội đảm nhiệm việc tạo Console thông qua cùng một dịch vụ vòng đời như các lệnh CLI tường minh. Kế hoạch đã xem xét sẽ chọn Console đích cho bản cập nhật và đúng Console trước đó cho quá trình khôi phục, kể cả khi backend khôi phục tạm thời có phiên bản khác. Một Console đã bị vô hiệu hóa trước đó vẫn giữ nguyên trạng thái vô hiệu hóa. Quá trình cập nhật runtime sẽ quan sát kết quả này thay vì khởi chạy một lệnh `webapp start` cạnh tranh. Các lượt bàn giao backend nóng giữ nguyên Console đang phục vụ. Khi quá trình khôi phục cần tài nguyên Console từ một bản phát hành khác, trình khởi động nguội phải công bố `coldConsoleProtocol: 1`. Quá trình khôi phục sẽ xác minh khả năng đó và artifact Console được giữ lại trước khi dừng ứng viên; một trình khởi động cũ hơn không hỗ trợ sẽ giữ nguyên biên nhận và các tiến trình để phục vụ việc kiểm tra.

Quá trình khôi phục cũng phải hoạt động được khi backend chưa bao giờ đạt trạng thái sẵn sàng. `xec update local-stage` xây dựng và cài đặt một CLI sửa chữa đã đóng gói kín mà không cần chọn nó làm mặc định hay yêu cầu một backend đang phục vụ. CLI này có thể khôi phục chính xác một biên nhận cũ hơn mà không cần kích hoạt runtime của chính nó. Trên macOS, một nhánh khôi phục hẹp sẽ xác minh độc lập một candidate owner đang trống, nhàn rỗi và chưa có chủ, guardian của nó, artifact đã chọn và bằng chứng tiến trình gốc. Nó ghi nhận owner sắp rút lui đó trước khi dừng các dịch vụ của nó, sau đó sử dụng phương án khôi phục của kế hoạch ban đầu. Một backend, ứng dụng, worker đang sống, thao tác đang chờ xử lý hoặc danh tính tiến trình không xác định sẽ từ chối nhánh này. Biên nhận không bao giờ được chỉnh sửa thủ công, và các bước kiểm tra khôi phục backend đang phục vụ thông thường vẫn được giữ nguyên.

Việc cấp phép sao lưu cho bản cập nhật cục bộ tuân theo biên nhận gốc bền vững xuyên suốt quá trình thay thế và khôi phục backend. Các lịch trình sẽ tiếp tục chạy lại sau khi một biên nhận ở trạng thái kết thúc được lưu bền vững, mà không cần thông báo giải phóng riêng biệt. Các thao tác sao lưu không rõ kết quả vẫn giữ nguyên quyền giữ tài nguyên của chúng; một bản cập nhật runtime đã hoàn tất không giải quyết các thao tác đó.

Hãy xác minh rằng công cụ cập nhật đang thực thi có triển khai hợp đồng này và kiểm tra các vai trò runtime được quan sát độc lập; chỉ riêng việc chuẩn bị hoặc cài đặt một artifact không tự động kích hoạt nó.

## Khả năng tương thích của owner {#owner-compatibility}

Một phong bì RPC tương thích không đồng nghĩa với hành vi vòng đời tương thích. Một backend đóng gói kín sẽ khai báo các hợp đồng owner mà nó yêu cầu; còn owner sẽ công bố các hợp đồng mà nó triển khai. Hợp đồng `stackControl@1` hiện tại bao gồm ý định stack bền vững, các hàng rào cấp phép và xác nhận kết thúc tiến trình. Lệnh dừng stack và cấp phép khởi chạy bao phủ cùng một tiền tố stack hoàn chỉnh, bao gồm cả các ứng dụng được giữ lại có tên lồng nhau kiểu cũ. Cơ chế theo dõi và khôi phục không thể khởi động lại một ứng dụng như vậy khi stack cha của nó đang bị rào chắn.

Hợp đồng owner tùy chọn `executionScopes@1` tái sử dụng cơ chế bền vững đó cho `{ project, stack, application? }`. Các thao tác Netron nội bộ `inspectExecution`, `stopExecution` và `enableExecution` ràng buộc việc dừng một ứng dụng với launch generation của nó và bản sửa đổi của stack cha. Một hàng rào cấp con vẫn tồn tại qua lần khởi động lại owner; việc kích hoạt lại cấp cha không thể xóa hàng rào đó. Để tiếp tục chạy cấp con cần có bản sửa đổi ý định đã được quan sát của nó. Cơ chế khôi phục stack đã cài đặt sẽ từ chối một cấp con bị rào chắn riêng trước khi khởi chạy bất kỳ tiến trình nào. Các owner cũ hơn sẽ bị từ chối trước khi có thay đổi về RPC hoặc trạng thái khôi phục.

Hợp đồng này là một thành phần nguyên thủy của owner. Thao tác `stop` công khai theo tên vẫn điều khiển quá trình thực thi hiện tại mà không ghi nhận hàng rào cấp con bền vững này; không được dùng nó để đảm bảo loại trừ sau khi khôi phục khởi động. Cũng không có bộ chọn nào trên Console hoặc CLI để chuyển đổi một ứng dụng giữa cây làm việc và một bản phát hành. Việc kích hoạt nó đòi hỏi phải chuyển đổi owner, độc lập với một bản cập nhật backend. Trước khi hạ cấp owner, hãy đối soát tường minh các hàng rào cấp con: một owner kiểu cũ không hiểu các hàng rào này.

Hợp đồng tùy chọn `stoppedStackReconciliation@1` cho phép một lệnh khởi động stack cục bộ tường minh đối soát toàn bộ đồ thị ứng dụng của một stack đã dừng, bất kể nguồn của nó là một bản phát hành đã chọn hay cấu hình phát triển đã đăng ký. Owner sẽ xác thực bản sửa đổi hiện tại của cấp cha, mọi generation được giữ lại và sự vắng mặt của các handle tiến trình đang chạy. Nó thu hồi các source watch lỗi thời và chỉ rút lui các đăng ký không có mặt trong đồ thị đã chọn. Log, kho lưu trữ bản phát hành, hạ tầng và các stack khác vẫn được giữ nguyên vẹn. Thao tác dừng và đối soát dùng chung một ranh giới thực thi đang diễn ra; một lệnh khởi động song song không thể mở lại stack.

Controller ghi nhận lựa chọn bản phát hành SQLite hiện có của nó đằng sau hàng rào dừng bền vững. Lỗi ghi, mất phản hồi hoặc lỗi watcher sẽ giữ stack ở trạng thái bị rào chắn để kiểm tra và thử lại hoặc khôi phục tường minh. Cơ chế tự động khởi động/tiếp tục không bao giờ rút lui các đăng ký được giữ lại. Hợp đồng này là tùy chọn đối với quá trình bàn giao backend; các owner cũ hơn tiếp tục hỗ trợ thành phần stack không đổi và từ chối thay đổi đồ thị trước khi controller thay đổi lựa chọn. Việc tự cập nhật chính owner vẫn cần một khoảng thời gian bảo trì ứng dụng. Xem [thay đổi các ứng dụng của một stack cục bộ](./releases.md#changing-a-local-stacks-applications).

Hãy chạy **CLI của ứng viên** với lệnh `backend upgrade <sealed-dist> --check` trước khi lập kế hoạch kích hoạt. Lệnh này xác thực danh tính và các hợp đồng owner của instance đã chọn trước khi ủy quyền cho guardian hoặc xả tải backend. Kiểm tra này chạy lại một lần nữa trước khi chuẩn bị bàn giao, và ứng viên sẽ xác minh độc lập owner của mình trước khi giành quyền kiểm soát. Một owner cũ hơn không có khai báo khả năng không thể đáp ứng một yêu cầu mới. Sự không khớp phiên bản cũng bị từ chối; một số phiên bản lớn hơn không được mặc định là tương thích ngược.

`backend status --json` trả về trường `execution.ownerCapabilities`. Nếu trường này vắng mặt nghĩa là backend không báo cáo các hợp đồng này; một object rỗng nghĩa là owner của nó không công bố hợp đồng nào. `handoffSupported: true` mô tả cơ chế chuyển giao, chứ không phải khả năng tương thích với mọi backend trong tương lai. Nếu một hợp đồng bắt buộc bị thiếu, hãy giữ backend hiện tại tiếp tục chạy và chuẩn bị một quá trình chuyển đổi owner có kiểm soát cùng với danh mục ứng dụng, ngân sách thời gian sẵn sàng và phương án khôi phục. Không bao giờ vượt qua sự từ chối bằng cách thay thế các tệp đang hoạt động hoặc sửa đổi khả năng được công bố.

Kiểm tra tiền điều kiện của ứng viên có thời hạn 30 giây. Các lỗi sẽ lưu giữ mã `BACKEND_PREFLIGHT_*` có cấu trúc kèm mã băm runtime, PID tiến trình con, thời gian đã trôi qua, giai đoạn tải được báo cáo gần nhất, trạng thái thoát và stderr giới hạn độ dài. JSON của CLI giữ nguyên cùng chi tiết lỗi được truyền qua Netron. Thông báo tiến trình tải chỉ mang tính chất chẩn đoán: việc cấp phép vẫn yêu cầu một phản hồi giao thức thành công. Lỗi hết thời gian chờ với giai đoạn `not-reported` nghĩa là không nhận được tiến trình hợp lệ nào; nó không xác định một nguyên nhân cụ thể hay biện minh cho việc kích hoạt ứng viên.

Một bản cập nhật nóng yêu cầu `backendHandoffReviewProtocol: 1` trên backend đang phục vụ và guardian của nó. `--check --json` trả về một cấp phép chỉ đọc chứa danh tính controller, mã băm cấu hình hiệu lực và các lần thử sao lưu chính xác. Nó có thể kiểm tra một bản sao lưu đã biết thuộc quyền sở hữu trong khi quá trình khôi phục đang ở trạng thái `pending`; nó không phát hành chứng chỉ sẵn sàng, hủy công việc hay cho phép rút lui. Các kết quả không xác định, thao tác khôi phục và các thao tác ngoại lai vẫn chặn quá trình xem xét.

Một lệnh `backend upgrade` độc lập là một thao tác tức thời: nó lấy một cấp phép mới ngay trong lần gọi đó. Lệnh `--check` tách riêng chỉ là kiểm tra, không phải sự phê duyệt được lưu lại. Các kế hoạch fleet và local-sync giữ lại cấp phép đã xem xét của chúng qua các lần gọi.

Việc áp dụng cấp phép sử dụng các bước kiểm tra bản sửa đổi kiểu compare-and-set trong nhật ký thao tác sao lưu. Một lần thử đã xem xét và hoàn tất sẽ được quan sát mà không cần phát lại. Một lần thử mới hoặc bản sửa đổi đang hoạt động bị thay đổi sẽ đòi hỏi một kế hoạch mới. Sau khi xả tải, controller đóng băng điểm kiểm tra của nó và đối chiếu registry, các định nghĩa hiệu lực, các khai báo hạ tầng đã phân giải và ID gốc, môi trường thực thi, quyền cấp từ owner và danh mục ứng dụng với bản xem xét. Ứng viên sẽ kiểm tra hạ tầng gốc đối chiếu với chính điểm kiểm tra đã đóng băng đó trước khi rút lui. Một xác nhận chuẩn bị bị thất lạc sẽ không được thử lại: hãy kiểm tra ticket và điểm kiểm tra ban đầu trước khi tiếp tục.

## Chuyển đổi lần đầu {#first-transition}

Chạy `omnitron backend status --json` trước khi lập kế hoạch cập nhật. `mode: coupled` có nghĩa là backend sở hữu trực tiếp các worker của nó. Các tiến trình fork và luồng (thread) đang chạy đó không thể được chuyển sang một tiến trình cha khác nếu không thay đổi vòng đời của chúng. **Quá trình chuyển đổi lần đầu yêu cầu một lần khởi động lại ứng dụng có kiểm soát.** Lệnh nâng cấp sẽ từ chối một daemon kế thừa trước khi rút tải (drain) hoặc dừng bất cứ thứ gì.

Trong cửa sổ bảo trì đã được phê duyệt, hãy bảo toàn cấu hình hiện tại, thông tin đăng ký dự án, danh mục tiến trình đang chạy và bản build trước đó. Hợp nhất các mục sau vào cấu hình daemon hiện có; không thay thế các thiết lập xác thực hoặc quyền truy cập của nó:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Thư mục này phải thuộc về người dùng chạy daemon, có quyền `0700` và đủ ngắn cho đường dẫn Unix socket (socket dài nhất được tạo ra phải nằm trong giới hạn 100 byte). Các checkpoint và socket sử dụng quyền `0600`. Cấu hình phải tuần tự hóa được (serializable); các hook thực thi phải nằm trong các module khởi tạo (bootstrap) của ứng dụng.

Bắt đầu từ một artifact backend đã niêm phong và xác minh tình trạng hoạt động (health), trạng thái sẵn sàng (readiness), các PID con, tư cách thành viên pool và tính toàn vẹn của runtime đã đăng ký. Các worker khởi tạo ứng dụng sử dụng bộ chuyển đổi Omnitron và thực thể Titan đã cài đặt của chính ứng dụng đó, giữ nguyên danh tính DI độc lập với cây phụ thuộc của backend (các entry dạng class module cũng nhận đúng hàm tạo `RootModule` đã nạp trong `afterCreate(app, RootModule)`, và các owner đáng tin cậy sẽ gắn các executor lưu trữ chuyên dụng một quyền sở hữu thông qua `@omnitron-dev/omnitron/storage-bootstrap`). Một adapter không tương thích hoặc bị thiếu sẽ bị từ chối kèm theo lỗi rõ ràng.

## Build và niêm phong {#build-and-seal}

Thực hiện build và kiểm thử trong một bản checkout riêng hoặc thư mục staging. Không bao giờ build lại các gói phụ thuộc ngay bên dưới một ứng dụng đang chạy. Cây mã nguồn phải sạch và backend phải chứa một tệp `BUILD.json` hợp lệ.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Trình đóng băng (freezer) sao chép tập phụ thuộc runtime đã cài đặt và tệp thực thi Node hiện tại vào một cây thư mục mới thuộc sở hữu của tài khoản thực thể (sao chép các gói đã đánh số với độ đồng thời 4 luồng trong khi giữ nguyên tệp nhị phân Node 22 và từ chối hợp nhất vào một thư mục gốc đã tồn tại), viết lại các liên kết gói bên trong artifact và ghi lại mã băm tệp vào `RUNTIME.json`. Quá trình này không chạy script cài đặt, không nâng cấp gói hay thực hiện thao tác mạng nào. Các đối số tùy chọn `package=compiled-package-directory` dùng để chọn các workspace package đã được build tường minh; phiên bản của chúng phải khớp với đồ thị phụ thuộc đã cài đặt. Giữ lại artifact đã niêm phong hiện tại để phục vụ khôi phục (rollback). Nếu gói bao gồm Console, đầu ra hoàn chỉnh của nó phải có mặt tại `webapp/dist/index.html`; thư mục `webapp` không đầy đủ sẽ bị từ chối. Các gói headless sẽ bỏ qua thư mục này. Hãy đưa frontend vào trước khi niêm phong thay vì chỉnh sửa một artifact đã cài đặt.

Sử dụng tệp thực thi Node và CLI của artifact khi khởi chạy bản phát hành đó:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Cài đặt cố định và khởi động nguội {#permanent-installation-and-cold-start}

`backend upgrade` cài đặt cả bản ứng viên (candidate) và bản khôi phục (rollback) vào kho lưu trữ cố định của thực thể trước khi rút tải backend. Mỗi thư mục được định danh bằng chuỗi SHA-256 đầy đủ dưới `$OMNITRON_HOME/runtime/releases/`. Việc sao chép không bao giờ di chuyển hay ghi đè một bản phát hành đang chạy. Tệp thực thi Node, backend và tập phụ thuộc đã sao chép được xác thực lại trước khi công bố và thực thi; một thư mục đã tồn tại nhưng có nội dung khác sẽ bị từ chối.

Bộ chọn khởi động (startup selector) được lưu trữ theo cơ chế giao dịch trong `runtime/state.db`, sử dụng kho trạng thái daemon hiện có với độ bền vững SQLite đầy đủ. Nó ghi nhận bản phát hành hiện tại, bản phát hành trước đó, phiên bản bộ chọn và một bản phát hành launcher được ghim riêng. Một hợp đồng thuê cài đặt độc quyền (exclusive installation lease) ngăn chặn các tiến trình nâng cấp hoặc bộ chọn chạy đồng thời; hợp đồng thuê của một trình cài đặt đã chết có thể được thu hồi. Quá trình khởi động nguội dùng chung hợp đồng thuê đó cho đến khi daemon khởi tạo xong, loại bỏ tình trạng tranh chấp giữa việc chọn phiên bản và tệp PID.

Sau lần nâng cấp thành công đầu tiên, hãy sử dụng điểm vào ổn định:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Đối với một `OMNITRON_HOME` khác, launcher nằm trong thư mục `runtime/bin` của thực thể đó và giữ nguyên đường dẫn thực thể. Nó đi theo bản phát hành đã chọn và sử dụng chính Node của bản phát hành đó. Các luồng khởi động chạy nền (detached) và tiền cảnh (foreground) thông thường cũng tuân theo bộ chọn này. Một artifact đã chọn bị thiếu, bị sửa đổi hoặc không tương thích sẽ gây ra lỗi, tuyệt đối không tự động lùi ngầm về bản checkout mã nguồn.

Khởi động ở chế độ tiền cảnh sẽ giải phóng hợp đồng thuê cài đặt sau khi khởi tạo xong trong khi vẫn giữ tiến trình daemon chạy. Một launcher chuyển tiếp sang runtime đã chọn sẽ chờ tiến trình đó và bảo toàn mã thoát của nó. Bộ kiểm chuẩn CLI gốc bao gồm khởi động chạy nền, khởi động tiền cảnh từ bản cài đặt và chuyển tiếp từ một runtime khác, kể cả tắt qua RPC và gọi lặp lại đối với một daemon đang chạy sẵn.

Để chuẩn bị một bản cài đặt khi backend và execution owner đang dừng:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` chỉ sao chép và xác minh. `select` từ chối khi có backend hoặc owner đang chạy, một quá trình kích hoạt chưa hoàn tất và một chuyển đổi di trú không tương thích. Sử dụng `upgrade` cho một bản cài đặt thường trú đang chạy. Việc chọn một bản phát hành không phát lại checkpoint chuyển giao cũ: một lần khởi động nguội thông thường sẽ đọc sổ đăng ký dự án và cấu hình hiện tại. Một owner đang sống cùng các ứng dụng hiện có vẫn đòi hỏi quá trình khôi phục đã xác thực thay vì đối chiếu khi khởi động.

Ý định kích hoạt (activation intent) được ghi bền vững trước khi rút lui (retirement); bộ chọn chỉ commit sau khi hoàn tất các kiểm tra sẵn sàng công khai và danh tính ứng dụng. Nếu bộ điều phối chết hoặc việc công bố thất bại, quá trình kích hoạt chưa hoàn tất sẽ chặn khởi động nguội. `backend recover` có thể xác minh và xác nhận một tiến trình kế nhiệm đã sẵn sàng mà không cần khởi chạy bộ điều khiển thứ hai; nếu không, nó sẽ khôi phục bản rollback đã xác minh sau khi chứng minh backend không còn hoạt động và danh mục owner không thay đổi. Các công cụ chẩn đoán quản trị và khôi phục vẫn có thể truy cập thông qua launcher ổn định trong trạng thái này. Sau khi kích hoạt thành công, bản phát hành quản lý đã được chứng minh sẽ trở thành bản khởi tạo khôi phục; một bản ứng viên thất bại không thể thay thế nó. Một lần rollback về phiên bản kế thừa sau đó vẫn giữ lại bản phát hành quản lý đủ năng lực đó.

`execution/active-backend.json` vẫn giữ vai trò là biên nhận chẩn đoán. Cơ sở dữ liệu cài đặt mới là bộ chọn khởi động. Không có cơ chế tự động xóa bản phát hành: hãy giữ lại các bản phát hành đã chọn, bản rollback và bản launcher, cùng mọi artifact vẫn đang được một owner hoặc ứng dụng sử dụng. Cụ thể, việc cài đặt một backend cố định không di dời một owner đang chạy sẵn khỏi artifact gốc của nó.

## Thay thế backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` xác thực cả artifact ứng viên (candidate) và artifact rollback mà không rút cạn các request.
Bất cứ khi nào có hạ tầng được bảo toàn (bao gồm các thế hệ gateway từ checkout
dự án được giữ lại), quá trình thay thế sẽ xác minh việc tiếp nhận **cả** ứng viên lẫn rollback
trước khi ủy quyền cho guardian hiện có và xác minh lại một lần nữa với checkpoint
đã đóng băng trước khi cho ngừng hoạt động (retirement), đồng thời phân biệt từ chối từ container với từ chối từ peer thông qua
các mã vấn đề định kiểu (`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`). Trong quá trình
nghiệm thu sau khi khởi động trên một allocation đang chạy không đổi và khớp hoàn toàn,
`probe-pending` (probe gốc bị cũ hoặc thất bại trên một thế hệ vẫn đang khỏe mạnh)
sẽ trì hoãn việc nghiệm thu trong thời hạn quan sát thay vì báo lỗi ngay lập tức.
`omnitron backend select <sha256> --check`
hỗ trợ thêm `--check-return <selected-sha256>` (không tương thích với
`--schema-plan`) để xác minh runtime triển khai và runtime quay lại, các migration
hai chiều và bản xem trước hạ tầng khởi động nguội trực tiếp trong một lần kiểm tra
chỉ đọc (`returnCheck`), đồng thời báo cáo `directPairRestartProtocol: 1` khi
hỗ trợ thay thế nguội trực tiếp A→C và `infrastructure.ownerActions`
(`redeliver` / `inspect-receipt`) cho các ứng dụng được quản lý bởi controller của user-service
cần một lượt phân phối mới hoặc kiểm tra biên nhận trước khi chuyển đổi owner.
`omnitron --json backend install` báo cáo `receiverRetentionProtocol: 1` trên
các bản cài đặt receiver quản trị và phát ra `RuntimeCopyRefused`
(`kind: 'runtime-copy-refused'`) khi các bước kiểm tra dự phòng trước khi sao chép từ chối trước lúc sao chép. Quá trình kích hoạt lặp lại bước xác thực trước khi cho ngừng hoạt động. Các tệp database migration bị thay đổi sẽ bị từ chối theo mặc định. Một bản mở rộng schema chính tương thích đòi hỏi kế hoạch riêng biệt, chính xác được mô tả bên dưới. Quá trình thay thế cũng kiểm tra nhật ký migration hiện có thông qua runner Kysera dùng chung của Omnitron trước khi mở public ingress. Các migration đang chờ xử lý, đã thay đổi hoặc chưa được phê duyệt sẽ từ chối trạng thái sẵn sàng; bước kiểm tra này không bao giờ tạo lịch sử hay áp dụng migration. Các bản ghi cũ không có checksum vẫn được đánh dấu rõ ràng là chưa xác minh bởi `omnitron migrate verify --daemon`. Việc áp dụng migration riêng lẻ không bỏ qua được bước kiểm tra tính tương thích của artifact.

Quá trình thay thế diễn ra qua các ranh giới sau:

1. Từ chối các phiên SSH đang hoạt động, truyền tệp, pipeline và bản dựng phát hành (release build). Rút cạn các lời gọi RPC đã tiếp nhận, thao tác thuộc tính, tác vụ Netron và quá trình đối soát hạ tầng cho đến khi hoàn tất phản hồi.
2. Xác minh và cài đặt các artifact ứng viên/rollback; xác thực danh tính và thông số kỹ thuật của container gốc. Ghi lại quyền sở hữu dự án, retry backoff, cấu hình giám sát và danh tính ứng dụng vào một checkpoint riêng tư.
3. Tạm dừng thu thập metric và đánh giá cảnh báo. Hoàn tất việc thu thập mọi mẫu tiến trình con đã yêu cầu và lưu bền vững lô đã chấp nhận. Chờ các tác vụ cảnh báo đang thực thi ổn định hoàn toàn. Sau khi các bước này thành công, ghi nhận grant mới của controller trước khi cho phép thao tác thay đổi trạng thái đầu tiên của nó. Owner sẽ kiểm tra epoch trên các thao tác ghi và xác nhận.
4. Chỉ cho ngừng hoạt động các dịch vụ backend. Owner tiếp tục chạy các ứng dụng và ghi nhận log.
5. Khởi động ứng viên và tiếp nhận hạ tầng hiện có. Mở public RPC và tiếp tục thu thập metric ngay khi ứng viên sẵn sàng.
6. Xác minh trạng thái sẵn sàng công khai, danh tính owner, epoch, PID ứng dụng, thời gian khởi động và số lần khởi động lại. Chỉ sau đó mới hoàn tất việc ngừng hoạt động.

**Nếu quá trình bàn giao hết thời gian chờ trước khi ngừng hoạt động.** Backend đang phục vụ sẽ tiếp tục thu thập metric.
Kiểm tra `omnitron --json backend installation` để xem có quá trình kích hoạt nào chưa hoàn tất không và
`omnitron --json status` để xem các thế hệ owner và ứng dụng.
`omnitron --json metrics` hiển thị lần ghi đã commit gần nhất, các mẫu đang chờ trong hàng đợi và
số lượng mẫu đã bị loại bỏ trong tiến trình này.

Một backend đang phục vụ được dựng từ `0f4b697b` hoặc bản kế nhiệm sẽ báo cáo cụ thể tác vụ mà nó đang chờ tại mốc giới hạn 30 giây. Ví dụ, `child metric sampling` xác định một lượt lấy mẫu đang tồn đọng, `metric storage flush` xác định quá trình ghi bền vững, và `writing the firing delivery receipt` xác định một thao tác ghi cơ sở dữ liệu sau khi cảnh báo được gửi đi. `pendingSamples` và `writing` hiển thị hàng đợi metric tại thời điểm đó. Việc lưu trữ metric có thể hoàn tất trong khi thông báo vẫn đang được gửi đi. Các bản dựng cũ hơn chỉ báo cáo một lỗi timeout metric duy nhất cho tất cả các lượt chờ này.

Một pool có thể thay thế worker sau khi bàn giao theo chính sách tái chế thông thường của nó. Hãy đối chiếu bảng kê (inventory) được ghi lại tại thời điểm chuyển giao trước tiên. Đối với sự thay đổi PID xảy ra sau đó, hãy đối chiếu ID worker trong log của owner với lý do tái chế của nó (ví dụ: `max_lifetime`) và mã thoát (exit code).

Ứng viên thất bại sẽ bị dừng lại và artifact trước đó được khởi động lại dưới một epoch mới. Rollback không tái sử dụng grant cũ. Việc không chứng minh được danh tính hoặc sự bảo toàn bảng kê sẽ dừng quá trình khôi phục tự động thay vì phỏng đoán tiến trình nào cần hủy hoặc khởi chạy lại.

Một dịch vụ gặp lỗi trước khi tạo container có thể chuyển giao trạng thái lỗi của nó khi kết quả kiểm tra Docker gốc xác nhận rằng container không tồn tại. Checkpoint gắn kết sự vắng mặt đó tách biệt khỏi dịch vụ mong muốn và lỗi của nó; ứng viên xác minh lại điều này và giữ nguyên trạng thái lỗi. Docker daemon không khả dụng không phải là bằng chứng về sự vắng mặt. Container từng được ghi nhận nhưng bị mất, danh tính/thông số container bị thay đổi hoặc checkpoint cũ không có bằng chứng này vẫn sẽ từ chối chuyển giao. Quá trình bàn giao không sửa chữa hạ tầng hay biến một dịch vụ đang lỗi thành khỏe mạnh.

### Xác minh biên nhận mount trước đó {#historical-mounts}

Một số backend cũ hơn đã ghi nhận các mount theo thứ tự do Docker trả về.
Trong quá trình bàn giao, ứng viên kiểm tra từng container được giữ lại một lần. Nếu
phép so sánh chuẩn hóa (canonical comparison) cho kết quả khác biệt, ứng viên có thể đối chiếu toàn bộ
biên nhận trước đó với cùng các quan sát theo đúng thứ tự ban đầu của chúng.
Nó không thể trộn lẫn các định dạng so sánh giữa các dịch vụ hoặc thử các thứ tự thay thế.

Sau khi khớp, bộ giám sát sẽ sử dụng các phép so sánh chuẩn hóa. Nó giữ nguyên phê duyệt
ban đầu cho mục đích khôi phục và kiểm tra lại tài nguyên khi quay trở lại. Nếu thiếu
bằng chứng bắt buộc, quá trình bàn giao sẽ dừng lại. Một tệp gateway bị thay đổi cần có một
[bản cập nhật cấu hình đã được xét duyệt](./releases.md#prepare-gateway) riêng biệt. Chỉ riêng một
container đang chạy không thể chứng minh các worker của nó đã nạp cấu hình nào.

## Khôi phục sau sự cố backend {#recovery-after-a-backend-crash}

Một resident backend được niêm phong duy trì một nhật ký khôi phục riêng tư bên cạnh owner socket, tại `execution/recovery.db`. Nó tái sử dụng kho lưu trữ SQLite của daemon với `synchronous=FULL`. Trước khi thay đổi sổ sách ghi nhận quyền sở hữu, nó vô hiệu hóa bền vững chứng chỉ trước đó; một thao tác ghi thất bại sẽ từ chối thay đổi. Snapshot cuối cùng vẫn được giữ riêng tư cho mục đích chẩn đoán nhưng không bao giờ được chấp nhận làm chứng chỉ khôi phục hiện hành.

Mỗi năm giây, một backend ở trạng thái yên tĩnh sẽ đọc sổ sách của owner, project registry và hạ tầng mà không cần rút cạn ingress, cấp phát container hay tạm dừng ứng dụng. Nó chỉ công bố một thế hệ ổn định không có thao tác thay đổi thực thi hay thao tác vòng đời nào đang dang dở. Các phiên SSH đang hoạt động, truyền tệp, pipeline và bản dựng sẽ ngăn việc cấp chứng chỉ. Các snapshot không đổi không bị ghi lại. `execution.recovery` báo cáo `pending`, `ready` hoặc `unavailable` kèm lý do; một thao tác đang chờ xử lý không phải là lỗi sức khỏe của ứng dụng.

Chạy `omnitron backend recover` không kèm checkpoint để khôi phục một backend gặp sự cố từ chứng chỉ hiện tại của nó. Lệnh này từ chối nếu có một controller đang chạy, một quá trình kích hoạt chưa hoàn tất, một artifact được chọn chưa xác minh hoặc khác biệt, một project registry bị thay đổi từ bên ngoài, một grant của owner/controller đã thay đổi hoặc bất kỳ sự khác biệt nào trong bảng kê ứng dụng đã ghi nhận. Việc tiếp nhận hạ tầng sẽ kiểm tra thông số container thực tế trước khi mở trạng thái sẵn sàng công khai. Quá trình khôi phục lấy một grant được rào chắn mới và đi theo cùng lộ trình thay thế đã được xác thực như một bản cập nhật có kế hoạch; nó không bao giờ phát lại quá trình khởi động ứng dụng hay migration.

Một sự cố xảy ra trong lúc thay đổi trạng thái có thể khiến trạng thái khôi phục chưa được chứng nhận. Bảng kê tiến trình bị thay đổi, bao gồm cả việc ứng dụng khởi động lại sau khi cấp chứng chỉ, cũng đòi hỏi đối soát thay vì tiếp nhận tự động. Hãy sử dụng lý do được báo cáo và nhật ký riêng tư để điều tra; không dừng một owner đang hoạt động chỉ để làm cho bước kiểm tra vượt qua. Nếu bản thân quá trình khôi phục bị gián đoạn sau khi chuẩn bị grant, bản cài đặt runtime sẽ ghi lại checkpoint bàn giao tường minh cho lệnh `omnitron backend recover /absolute/private/handoff-ID.json`.

Các cơ chế kiểm soát khôi phục và nâng cấp chuyên biệt bổ sung:

- **Rollback ứng viên đã chứng nhận:** nếu một backend ứng viên đã kịp công bố
  chứng chỉ khôi phục của riêng nó trước khi bước kiểm tra bảng kê cuối cùng thất bại,
  hãy xem trước và áp dụng rollback bằng
  `omnitron backend recover <checkpoint> --certified-candidate --check` và
  `--review <sha256>`.
- **Khôi phục nguội theo trạng thái hiện tại:** sau khi một writer đã được xét duyệt
  thoát ra dưới trạng thái giữ `unconfirmed`, hãy kiểm tra `omnitron backend installation --recovery`
  (`userServiceBinding`) và xét duyệt quá trình khôi phục bằng
  `omnitron backend recover --current-state --check`, tiếp theo là
  `--review <digest>`.
- **Checkpoint của guardian & nâng cấp đã kiểm tra trước:** chuẩn bị thay thế guardian
  từ một checkpoint khôi phục hiện có bằng
  `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`,
  hoặc thực thi một bản nâng cấp gắn với tệp kiểm tra đã lưu bằng
  `omnitron backend upgrade <dist> --from-check <file>`.
- **Báo cáo tiến độ, tái xác thực & đồng bộ cục bộ tự động:** đặt
  `OMNITRON_UPDATE_PROGRESS=1` để phát trực tuyến các sự kiện tiến độ phân tách theo dòng mới trên
  stderr trong khi chạy `omnitron --json runtime update`. Đối với phạm vi phát triển cục bộ
  không thay đổi, sử dụng `pnpm exec xec update local-auto --status` và
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (chờ tối đa 60 giây
  ở mỗi phía cho các chứng chỉ khôi phục `pending` tạm thời với
  `code: 'execution-busy'` trong quá trình tắt/khởi động; tái sử dụng runtime đã cài đặt
  được xác minh và kế hoạch đã chuẩn bị khớp từ lệnh `--dry-run` trước đó, build
  controller tăng dần qua Turbo trong khi phân giải trình xác minh controller
  từ chính package của nó, tuân thủ `OMNITRON_DEV_BUILD_ENV` cho các biến môi trường
  trình biên dịch được đưa vào danh sách cho phép tường minh, và sau khi nghiệm thu sẽ giao việc dọn dẹp
  cho một worker nền tách rời được ghi nhận trong `runtime/accepted-cleanup.json`
  đồng thời chỉ giải phóng các tham chiếu vai trò lỗi thời trong `runtime/local-updates/`
  xuyên suốt một chuỗi liên tục các lượt bàn giao owner đã được nghiệm thu),
  `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`
  (`stack revalidate --checkout-restart`) khi bắc cầu qua một backend cục bộ trước đó
  vốn có từ trước khi có cơ chế khôi phục khởi động lại checkout gateway, hoặc
  `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct` cho các nâng cấp host
  (bao gồm các lượt bàn giao resident `kind: 'user'` của Linux user-manager được chuẩn bị
  bằng `xec host-operator --user-pair`, nơi `verifyManagedBoot` chứng minh lại các biên nhận
  đã cài đặt, tệp thực thi, hạ tầng và cây phát hành qua các lần khởi động lại resident).
- **Tính tương thích rollback của Studio và Flows:** trước khi rollback controller về
  một bản phát hành được niêm phong cũ hơn, hãy kiểm tra `shared/controller-journal-formats.json`
  (`studioProviders: 1`) và rút cạn hoặc rào chắn các lượt nhóm Studio đang hoạt động,
  các phiên adapter đồng thời và các lượt truyền peer flow; một controller cũ hơn có từ trước
  định dạng nhật ký mới sẽ không thể mở lại một cách an toàn các bản ghi phòng hoặc bản ghi truyền flow mới hơn.

Bản thân nhật ký không tự cài đặt trình giám sát hệ điều hành (OS supervisor) hay đảm bảo khôi phục khi xảy ra lỗi owner/host. Chế độ không được quản lý vẫn cần người vận hành hoặc một controller bên ngoài gọi lệnh khôi phục sau khi chứng minh được backend đã ngừng hoạt động.

## Giám sát OS độc lập {#independent-os-supervision}

Với `executionHost.enabled`, `omnitron service install --prepare` ghi một kế hoạch có thể xem xét vào `runtime/supervision-plan` mà không dừng các tiến trình hoặc nạp các dịch vụ OS. Kế hoạch này chứa cấu hình runtime riêng tư và cả hai định nghĩa dịch vụ. Đối với một backend đang chạy, bước chuẩn bị yêu cầu chứng chỉ khôi phục hiện tại của nó và lấy môi trường từ tiến trình đó. Quá trình này chờ tối đa 15 giây cho một chứng chỉ đang chờ xử lý, đồng thời giải phóng khóa thuê cài đặt giữa các lần thử để bên phát hành có thể tiếp tục tiến trình. Mỗi lần thử đều lặp lại các kiểm tra tiếp nhận; chứng chỉ phải khớp với cả PID backend hiện tại và runtime đã chọn. Khi hết thời gian chờ, hệ thống báo cáo lý do từ chối cụ thể và không phát hành kế hoạch bán phần. Khoảng chờ này không bao giờ dừng tiến trình hay bỏ qua bước xác thực khôi phục. Quá trình cài đặt giữ nguyên môi trường đã chuẩn bị qua khoảng tạm dừng thay vì thay thế bằng các giá trị của shell đang thực hiện cài đặt. Một owner không được quản lý đang hoạt động không thể thay đổi quyền sở hữu dịch vụ OS tại chỗ: hãy hoàn tất một lần tắt ban đầu có kiểm soát trước khi chạy `omnitron service install`. Quá trình cài đặt sẽ từ chối khi có backend hoặc owner đang chạy thay vì ngầm dừng chúng.

Kế hoạch mặc định ghim cả hai vai trò vào runtime đã chọn. Để chuẩn bị một owner đã cài đặt khác, hãy dùng `omnitron service install --prepare --owner-runtime <sha256>`. Trình xác minh artifact thông thường sẽ kiểm tra các byte đã niêm phong, khả năng tương thích native và năng lực thực thi của nó đối với backend đã chọn. Kế hoạch ghi lại cả hai giá trị băm và kết xuất từng vai trò từ tệp thực thi riêng của nó; quá trình cài đặt yêu cầu cùng các giá trị băm của owner và backend đã chọn cũng như cùng phạm vi dịch vụ. Điều này cho phép một tổ hợp khôi phục đã được thẩm định tường minh mà không cần chỉnh sửa các tệp dịch vụ được tạo ra. Nó không chứng minh khả năng tương thích của ứng dụng hoặc lược đồ dữ liệu: hãy thẩm định riêng những phần đó, bao gồm mọi giới hạn về theo dõi mã nguồn.

Sau khi dừng instance, hãy lặp lại `omnitron service install --prepare` để xem xét một owner đã cài đặt khác hoặc backend mới được chọn. Bước chuẩn bị xác thực cấu trúc của kế hoạch đã lưu, instance, thư mục thực thi, phạm vi dịch vụ và danh tính vai trò native. Nó sao chép chính xác môi trường riêng tư đã lưu, bao gồm cả các secret, ngay cả khi shell đang chuẩn bị không có các biến tương ứng. Một bản ghi đã lưu không hợp lệ sẽ bị từ chối; bước chuẩn bị không thay thế nó bằng các giá trị mặc định của shell. Hãy xem xét kế hoạch mới trước khi cài đặt. Quá trình cài đặt vẫn sẽ từ chối các lựa chọn owner hoặc backend đã thay đổi cho đến khi một bước chuẩn bị tường minh ghi nhận các ràng buộc đó.

Bước chuẩn bị và bước cài đặt dùng chung khóa thao tác runtime. Quá trình cài đặt cũng yêu cầu các tác vụ launchd phải được hủy nạp, hoặc các unit systemd phải ở trạng thái không hoạt động và không có tác vụ đang xếp hàng, đồng thời kiểm tra lại bằng chứng tiến trình trước khi ghi các tệp đang hoạt động. Các kết quả truy vấn OS không xác định sẽ khiến quá trình cài đặt bị từ chối. Đối với một cửa sổ bảo trì owner có kế hoạch, trước tiên cần có chứng chỉ khôi phục sẵn sàng, một guardian sẵn sàng không có thao tác đang chờ xử lý, và một lựa chọn runtime đã ổn định; một chứng chỉ có thể trở nên sẵn sàng trước khi quá trình chuyển giao hoàn tất.

Đối với một cửa sổ bảo trì owner, hãy xem xét và dừng từng stack ứng dụng bằng `stack stop <project> <stack> --keep-infrastructure --dry-run`, sau đó thực thi cùng chế độ đó với mã băm xem xét tương ứng. Thao tác này giữ lại cơ sở dữ liệu, bộ nhớ đệm, các container khác của stack, quyền sở hữu và các bản phát hành đã chọn trong khi vô hiệu hóa bền vững việc tiếp tục ứng dụng và chặn các lần khởi động trình theo dõi/khôi phục. Hãy xác nhận tiến trình đã thoát và mọi biên nhận trên từng nút trước khi tắt các dịch vụ owner native. Không được thay thế bằng lệnh dừng toàn bộ stack khi kế hoạch yêu cầu hạ tầng phải tiếp tục khả dụng. Bản thân các container được giữ lại không chứng minh được tính an toàn khôi phục của ứng dụng hay lược đồ dữ liệu; hãy thẩm định riêng các bản phát hành chính xác và quy trình khôi phục theo miền nghiệp vụ. Sau khi owner mới được xác minh, hãy khởi động tường minh các bản phát hành đã xem xét và kiểm tra tình trạng hoạt động của chúng. Việc khởi động lại backend hoặc owner không được âm thầm hoàn tác trạng thái dừng bảo trì.

Owner chạy trong `dev.omnitron.owner` trên macOS hoặc `omnitron-owner.service` trên Linux. Dịch vụ daemon hiện có chạy một guardian, thực thể sở hữu tất cả các thế hệ backend. Nó sử dụng cùng các hàm thay thế và khôi phục có chứng nhận như CLI. Các lệnh nâng cấp và khôi phục của CLI ủy quyền qua Unix socket riêng tư của nó, nên một tiến trình kế nhiệm được khởi chạy từ shell không thể thoát khỏi sự giám sát của OS. Danh tính điều khiển riêng tư của backend đã chọn sẽ xác định thư mục gốc của instance trước khi tra cứu supervisor; một socket công khai tùy chỉnh không bao giờ được chuyển hướng về instance mặc định của shell gọi lệnh. Quá trình khôi phục lấy instance từ checkpoint đã xác thực hoặc nhật ký đã chứng nhận và kiểm tra thư mục thực thi của nó. Một guardian sẽ từ chối nâng cấp hoặc khôi phục của instance khác. Không có endpoint HTTP công khai nào để lộ socket này.

Một lần kiểm tra sức khỏe định kỳ của guardian không đại diện cho một thao tác của người vận hành. Một lệnh có thể đặt chỗ tiếp nhận trong khi lần kiểm tra chỉ đọc đó hoàn tất, tối đa mười giây. Lệnh thứ hai, quá trình khôi phục đang hoạt động hoặc việc tắt hệ thống sẽ bị từ chối. Bước tiếp nhận lặp lại các kiểm tra cô lập trước khi bắt đầu công việc. Một lệnh quá thời gian chờ không bao giờ được thực thi sau đó, và `operationPending` bao gồm cả lệnh đã đặt chỗ. Phần sửa lỗi nằm trong guardian: việc chỉ thay thế backend không thể cập nhật hành vi tiếp nhận của một guardian cũ hơn.

Trước khi chấp nhận owner được quản lý, backend sẽ xác minh các PID chính của launchd/systemd native, tiến trình cha guardian của nó và, trên Linux, các cgroup riêng biệt giữa owner và backend. Chỉ riêng cấu hình hoặc các cờ môi trường không thể thiết lập sự cô lập. Các điểm vào dịch vụ xác minh artifact đã ghim của chúng trước khi import runtime. Các ứng viên backend vẫn nằm trong nhóm tiến trình của guardian; các tiến trình owner và ứng dụng vẫn nằm trong dịch vụ riêng của chúng.

Nếu một backend chết, guardian chỉ khôi phục nó từ một checkpoint đã chứng nhận hoặc một lần kích hoạt bị gián đoạn đã được ghi nhận. Nếu guardian chết, OS sẽ khởi động lại nó và các kiểm tra quyền sở hữu tương tự được áp dụng. Các lần thử khôi phục sử dụng thời gian chờ tăng dần có giới hạn và bảo toàn lý do khi không thể chứng minh trạng thái. `omnitron service status` đọc các chẩn đoán của guardian ngay cả khi backend không khả dụng; các tệp riêng tư `execution/supervisor.log`, `supervisor-state.json` và `backend-startup.log` cung cấp bằng chứng nền tảng. Một backend đang sống nhưng chưa được xác minh không bao giờ bị nhân bản hoặc bị chấm dứt tự động.

Dịch vụ owner cố ý không tự khởi động lại sau sự cố trong cùng một lần khởi động máy chủ. Một số ứng dụng cổ điển sử dụng các nhóm tiến trình riêng biệt, vì vậy một owner mới không thể giả định rằng tất cả tiến trình của thực thể tiền nhiệm đã biến mất. Một biên nhận bền vững phân biệt giữa tắt sạch, lần khởi động máy chủ mới và quyền sở hữu không chắc chắn. Hãy đối soát các tiến trình còn sót lại trước khi khôi phục owner; việc chỉ thay đổi biên nhận không phải là đối soát. Lệnh `omnitron down` thông thường dừng cả hai dịch vụ và các ứng dụng, còn `omnitron up` khởi động lại chúng. Các lần OS khởi động lại chỉ riêng backend sẽ giữ lại các ứng dụng khi có sẵn checkpoint đã chứng nhận.

Đối với phạm vi system, hãy chuẩn bị bằng tài khoản chủ sở hữu instance không phải root với `omnitron service install --scope system --prepare`, sau đó nhờ quản trị viên cài đặt các tệp unit đã xem xét tại các đường dẫn được báo cáo. Các system unit nêu tên tài khoản đó một cách tường minh. Không chuẩn bị runtime ứng dụng bằng quyền root hoặc sao chép các secret vào các chỉ thị môi trường của unit. Bản ghi giám sát riêng tư lưu giữ các giá trị môi trường runtime bắt buộc; các định nghĩa unit chỉ mang đường dẫn instance.

### Di chuyển một nút Linux hiện có {#migrating-an-existing-linux-node}

Một daemon gắn kết sở hữu các tiến trình ứng dụng của nó. Lần chuyển đổi đầu tiên sang các dịch vụ hệ thống độc lập đòi hỏi một lần khởi động lại ứng dụng có kiểm soát. Các lần thay thế **backend** tiếp theo vẫn giữ nguyên owner, các PID ứng dụng và các ràng buộc phụ thuộc runtime. Việc tự thay thế owner vẫn đòi hỏi một cửa sổ bảo trì.

Chuẩn bị một bản sao đã niêm phong bằng tệp thực thi Node và các phụ thuộc đã cài đặt của nút đó. Trước khi dừng bất cứ thứ gì, hãy xác thực các trình đọc bootstrap ứng dụng, tình trạng vận hành, quyền của socket riêng tư, danh tính supervisor native và môi trường đã lưu. Lưu lại cấu hình cũ, các định nghĩa unit, các bản đăng ký dự án và các bản sao lưu SQLite trực tuyến; chuẩn bị các unit owner/backend mới cùng một quy trình rollback cụ thể song song với bản cài đặt đang chạy.

Việc thay thế owner cũng đòi hỏi các kiểm tra khôi phục ứng dụng nguội theo cả hai chiều. Hãy chạy quy trình tiếp nhận bản phát hành thông thường đối với các bản đăng ký dự án thực tế, các đầu vào cấu hình và các tệp lưu trữ đã chọn cho cả bản ứng viên và bản khôi phục. Việc một ứng dụng đang chạy còn giữ handle khởi chạy không chứng minh được rằng một owner mới có thể nạp bản phát hành của nó sau khi các đầu vào đó thay đổi. Chỉ riêng các kiểm tra chuyển giao backend thành công không đủ để thẩm định quá trình khôi phục đó. Hãy giải quyết sự sai lệch khai báo trước cửa sổ bảo trì; không bỏ qua bước xác minh digest trong quá trình khôi phục.

Các tiến trình con bootstrap và các pool sử dụng `cwd` đã khai báo của ứng dụng, và mặc định lùi về thư mục dự án của nó nếu không có. Các tệp bền vững thuộc về vị trí đó hoặc một thư mục dữ liệu được cấu hình tường minh, không bao giờ nằm trong runtime owner đã niêm phong. Hãy xác thực ranh giới này bằng các tiến trình con thực tế; một giá trị băm gói không thay đổi không biện minh cho các thao tác ghi ngoài ý muốn vào cây runtime đã cài đặt.

Bảo toàn tài khoản instance hiện có, thư mục gốc và các ràng buộc phụ thuộc ứng dụng. Việc chuyển một bản cài đặt cũ thuộc sở hữu root sang một tài khoản khác là một quá trình di chuyển riêng biệt: nó có thể ảnh hưởng đến các tệp ứng dụng, thông tin xác thực và quyền truy cập container. Luồng `service install --prepare` tự động tiếp tục yêu cầu một tài khoản không phải root cho các bản cài đặt hệ thống mới. Một cuộc di chuyển có quản trị viên xem xét đối với instance thuộc sở hữu root hiện có phải giữ nguyên tường minh danh tính đó và các đường dẫn điều khiển riêng tư; nó không cho phép chạy một daemon thứ hai hoặc dùng chung socket.

Trong cửa sổ đã phê duyệt, hãy tắt tính năng theo dõi tệp, dừng các ứng dụng một cách êm đẹp, xác minh các tiến trình của chúng đã thoát, rồi cho ngừng hoạt động daemon cũ. Bật thực thi thường trú, chọn runtime đã niêm phong và cài đặt hai dịch vụ được giám sát độc lập. Khởi động owner trước backend. Xác nhận danh mục ứng dụng ban đầu, tình trạng vận hành, chứng chỉ khôi phục sẵn sàng, các cgroup native riêng biệt và việc chuyển giao log bền vững trước khi chuyển sang nút khác.

Hãy lập kế hoạch riêng cho việc khởi động tiến trình và mức độ sẵn sàng của miền nghiệp vụ. Một bộ xử lý luồng có thể đã trực tuyến trong khi đang tái tạo một cửa sổ quan sát hoàn chỉnh; một kết nối khỏe mạnh hoặc PID đang chạy không phải là bằng chứng cho thấy đầu ra của nó đã sử dụng được. Hãy đặt ngân sách thời gian chấp nhận dựa trên yêu cầu dữ liệu thực tế của khối lượng công việc, độ trễ khởi động và nhịp độ lấy mẫu. Ví dụ, một cửa sổ đầu vào năm phút có thể đòi hỏi thêm một phút đầy đủ tại ranh giới. Một ngưỡng timeout sức khỏe chung bốn phút sẽ buộc phải rollback không cần thiết và tạo ra khoảng trống thứ hai trong dữ liệu đầu vào đó.

Ghi nhận lần kiểm tra đang chờ gần nhất, lý do của nó và thời gian chờ đã trôi qua. Một kết nối thành công sau đó sẽ thay thế lỗi socket trước đó trong chẩn đoán; không báo cáo lỗi cũ đó khi tình trạng sức khỏe miền nghiệp vụ mới là tác nhân chặn thực sự. Bảo toàn kết quả sức khỏe gốc và giữ lại các đầu ra phụ thuộc cho đến khi kiểm tra đạt. Không bao giờ ngụy tạo tính đầy đủ, phát lại một dự báo đã lỡ, hoặc liên tục khởi động lại một bộ thu thập khỏe mạnh chỉ để xóa cảnh báo cửa sổ dữ liệu. Hãy đưa cùng các yêu cầu về mức độ sẵn sàng đó vào bước xác minh rollback. Nếu việc khôi phục runtime đã thành công nhưng mức độ sẵn sàng dữ liệu đang chờ xử lý, hãy báo cáo riêng các trạng thái đó và xác minh quá trình khôi phục trước khi đóng hồ sơ bảo trì.

Quá trình rollback khôi phục quyền sở hữu dịch vụ, cấu hình và runtime được giữ lại. Trước tiên nó phải chứng minh rằng owner mới và các tiến trình ứng dụng của nó đã dừng. Hãy giữ lại các log mới được ghi, các xác nhận sao chép và dữ liệu ứng dụng: không khôi phục bản chụp SQLite trước chuyển đổi đè lên chúng. Giữ lại các nhật ký runtime và nhật ký thực thi của quá trình chuyển đổi thất bại để phục vụ chẩn đoán.

Việc triển khai ứng dụng từ xa nhận diện một backend được quản lý đã niêm phong và ổn định thông qua runtime đã chọn, tiến trình cha guardian native và các cgroup riêng biệt giữa owner và backend. Một lựa chọn lỗi thời hoặc tiến trình không khớp sẽ bị từ chối. Quy trình `fleet upgrade` gắn kết sẽ từ chối một nút được giám sát độc lập trước khi dừng hoặc ràng buộc lại bất kỳ ứng dụng nào. Hãy sử dụng `fleet rollout` cho các backend được quản lý từ xa đã đăng ký và `backend upgrade <sealed-runtime>/packages/0/dist` cho supervisor cục bộ. Giữ lại các gói framework vẫn đang được các ứng dụng tham chiếu.

## Siêu dữ liệu checksum trên các migration hiện có {#checksum-metadata-on-existing-migrations}

Việc thêm một checksum được khai báo vào một migration dạng thủ tục hiện có không làm thay đổi thao tác schema của nó. Quy trình kiểm tra tính tương thích dùng chung cho cả lựa chọn nguội và thay thế backend chỉ chấp nhận thay đổi này khi mọi tệp và thư mục migration đều không đổi và cú pháp thực thi của registry hoàn toàn giống nhau sau khi loại bỏ các thuộc tính checksum dạng hằng số đó. Tên, thứ tự, các binding `up`/`down` được import và các tham chiếu SQL migration phải giữ nguyên. Các mục động, phần thân bị thay đổi, hook, câu lệnh bổ sung và việc thay thế một checksum đã khai báo trước đó đều bị từ chối. Quá trình kiểm tra phân tích cú pháp các registry mà không import chúng hay thực thi mã migration.

Một guardian phiên bản cũ hơn vẫn so sánh toàn bộ registry theo từng byte. CLI của bản ứng viên sẽ giải thích giới hạn này trước khi thực hiện rút tải (drain) bất kỳ thành phần nào. Hãy sử dụng [quá trình chuyển đổi guardian hiện có](#updating-the-guardian) để cài đặt một guardian có `migrationChecksumMetadata: 1`, đồng thời giữ nguyên backend đã chọn, execution owner và các tiến trình ứng dụng. Sau đó, thực hiện lại `backend upgrade --check` và quá trình chuyển đổi backend đã được rà soát. Thao tác này không yêu cầu thay thế owner; các thay đổi năng lực khác của owner vẫn là một thao tác bảo trì riêng biệt.

Không có hàng lịch sử migration nào bị ghi đè hoặc tiếp nhận lại bởi bước kiểm tra tính tương thích này. Các checksum giá trị null trong lịch sử vẫn giữ trạng thái chưa xác định, bao gồm cả thời điểm thực thi ban đầu của chúng. Việc rollback về một registry cũ hơn có thể xóa bỏ các khai báo checksum, nhưng không bao giờ xóa các checksum đã được ghi nhận trong cơ sở dữ liệu. Runtime cũ hơn đó có thể không xác minh được các khai báo này; nó không được phép báo cáo kết quả đó như một bằng chứng toàn vẹn mới. Các thay đổi về SQL/schema vẫn yêu cầu một kế hoạch schema riêng bên dưới.

## Mở rộng schema tương thích {#compatible-schema-expansion}

Thay đổi schema và thay thế backend là hai thao tác tách biệt. Lệnh `omnitron backend schema prepare` đọc cơ sở dữ liệu của master đang chạy và lưu một kế hoạch riêng tư; lệnh `omnitron backend schema apply` áp dụng hoặc tiếp tục thực hiện kế hoạch đó dưới cùng khóa tư vấn (advisory lock) của Kysera như các migration Omnitron thông thường.

Nếu launcher đang hoạt động có từ trước khi các lệnh này ra đời, hãy gọi trực tiếp bản ứng viên đã được xác minh: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Việc chỉ cài đặt một artifact sẽ không tự chọn nó hoặc cập nhật launcher đang chạy. Sau khi kích hoạt backend thành công, launcher ổn định sẽ sử dụng bản phát hành đã chọn.

Trước khi chuẩn bị, hãy kích hoạt một cầu nối tương thích (compatibility bridge) hỗ trợ giao thức mở rộng schema 1 trong khi vẫn giữ nguyên migration registry hiện có. Đối với các dịch vụ độc lập, hãy cập nhật guardian lên một bản phát hành hiểu được các kế hoạch schema. Cả hai bước đều giữ nguyên execution owner và các tiến trình ứng dụng. Một backend cũ không có giao thức tương thích sẽ bị từ chối.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Bước chuẩn bị sẽ cài đặt bản ứng viên đã niêm phong mà không chọn hoặc chạy nó làm backend. Từ Omnitron 0.4.13, bước này sử dụng cùng cơ chế rà soát quyền sở hữu mới nhất như bàn giao backend: một bản sao lưu đã biết thuộc quyền sở hữu cục bộ vẫn có thể tiếp tục chạy trong khi cơ sở dữ liệu được kiểm tra. Quá trình rà soát này không hủy bỏ bản sao lưu và cũng không chứng nhận khả năng khôi phục. Việc áp dụng schema vẫn yêu cầu một chứng chỉ khôi phục nhàn rỗi (idle recovery certificate) hiện hành; bản thân bước chuẩn bị không cấp quyền cho bất kỳ thao tác DDL nào. Kế hoạch sẽ xác định cả hai mã băm runtime hoàn chỉnh, thực thể (instance), danh tính cơ sở dữ liệu và schema PostgreSQL thực tế, phần thân migration không đổi, registry theo đúng thứ tự, các checksum mới chính xác, lịch sử hiện tại và owner được giữ lại. Kế hoạch không chứa mật khẩu cơ sở dữ liệu. Chỉ những migration được khai báo tường minh là phần mở rộng tương thích ngược trong chính sách đã rà soát của bản ứng viên mới đủ điều kiện. Chỉ riêng tên tệp mới là chưa đủ. Chính sách 0.4.13 đã phát hành bao gồm kết quả biên nhận nhân bản (replication receipt outcomes), lịch sử chỉ số (metric history), hợp đồng thuê cụm (cluster leases) và các bản ghi tiếp nhận pipeline cho phép null. Mỗi bản ứng viên khai báo các phần mở rộng được hỗ trợ trong `schema-expansion-policy.ts`. Khi rollback runtime, các cột bổ sung và dữ liệu của chúng vẫn được giữ lại. Nó không được phép chạy một down migration mang tính phá hủy để xóa các yêu cầu đã rà soát hoặc lịch sử khôi phục. Hãy kiểm định runtime rollback được giữ lại dựa trên schema đã mở rộng và hình chiếu (projection) DTO công khai của nó.

Bước áp dụng (apply) sẽ xác minh lại thực thể đang chạy và lựa chọn hiện tại. Nó xuất bản bền vững biên nhận tương thích chính xác **trước khi** thực thi DDL, sau đó kiểm tra lại lịch sử trên kết nối đã khóa của Kysera. Thời gian chờ lấy khóa cơ sở dữ liệu bị giới hạn ở mức 5 giây cho mỗi khóa và 60 giây cho từng câu lệnh riêng lẻ; cơ sở dữ liệu bị chặn sẽ trả về lỗi chứ không chờ đợi schema vô thời hạn. Việc gián đoạn bộ điều phối có thể để lại một kế hoạch đã được phê duyệt: hãy chạy lại chính lệnh `apply` đó. Các phần bổ sung đã commit sẽ được nhận diện qua checksum đã ghi nhận và không bị chạy lại. Những thay đổi lịch sử không liên quan, sự sai lệch (drift), định nghĩa bị thiếu hoặc một cơ sở dữ liệu khác sẽ dừng thao tác này lại.

Nhật ký (journal) của daemon hiện lưu trữ các checksum nội dung mới thông qua cột checksum cho phép null của Kysera. Tên, dấu thời gian hiện có và các checksum cũ chưa xác định vẫn giữ nguyên; điều này không chứng thực hồi tố cho mã nguồn cũ. Việc kiểm tra chỉ đọc không bao giờ tạo cột này. Trong quá trình thiết lập migration, Kysera sẽ thêm cột đó trong khi giữ khóa hiện có của mình. Nhật ký đã triển khai và danh tính khóa vẫn được giữ nguyên.

Một runtime tương thích chỉ chấp nhận lịch sử migration tương lai khi một biên nhận riêng tư khớp với artifact bất biến của chính nó, các phần thân migration gốc, danh tính cơ sở dữ liệu và mọi checksum tương lai được quan sát thấy. Cơ chế này cũng hỗ trợ khởi động nguội sau khi một migration đã commit nhưng bộ điều phối gặp sự cố trước khi đánh dấu kế hoạch hoàn tất. Các hàng tương lai không xác định hoặc không có checksum đều bị từ chối. Một runtime tương thích không thể rollback những migration mà nó không sở hữu.

Trong các bản dựng chứa `d52ccdde`, cảnh báo **Linux storage degraded** sẽ bổ sung PostgreSQL migration `018_host_storage_alert` trên master và migration `002_host_storage_alert` trên các nút SQLite. Trước khi mở rộng, hãy chạy một backend tương thích có khả năng phân biệt giữa các cảnh báo được tạo cục bộ và các sự kiện nhận từ một nút đã xác thực. Omnitron sẽ xác minh trình ghi được giữ lại và phần thân migration chính xác. Một sự kiện trước đó không thể xác định nguồn gốc sẽ lưu lại trong lịch sử ở trạng thái chưa xác minh. Master gắn kết schema mới với cả hai runtime đã niêm phong trong biên nhận cục bộ của nó. Một nút SQLite áp dụng migration của mình khi khởi động và có thể quay lại backend tương thích đó với lịch sử cục bộ còn nguyên vẹn. [Chẩn đoán lưu trữ máy chủ](./diagnostics.md#host-storage-health)

Để quay lại cầu nối được giữ lại, hãy dùng `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Schema vẫn ở trạng thái đã mở rộng. Cả thao tác nâng cấp và rollback đều xác thực lại kế hoạch đã áp dụng và cơ sở dữ liệu; `--schema-plan` không phải là một tùy chọn ghi đè tính tương thích tổng quát. Hãy giữ lại kế hoạch, biên nhận, chỉ mục biên nhận và cả hai bản phát hành đã niêm phong của nó chừng nào vẫn còn nhu cầu rollback.

Từ Omnitron 0.4.13, một thực thể được quản lý ở trạng thái đã dừng có thể chọn một runtime đã cài đặt bằng chính bằng chứng đã áp dụng đó:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Cơ sở dữ liệu được kiểm tra thông qua môi trường được quản lý riêng tư. Tệp nhị phân rollback ban đầu vẫn được ghim cố định; một bản ứng viên đã sửa lỗi phải giữ nguyên toàn bộ cây migration của master và nút thuộc bản đích. Phê duyệt đã xuất bản, danh tính cơ sở dữ liệu, thứ tự registry, các checksum và lịch sử đều được xác thực lại. Quá trình kiểm tra sử dụng các phiên PostgreSQL chỉ đọc. Không có DDL hay phê duyệt mới nào được ngầm định. Yêu cầu dịch vụ đã dừng thông thường và quy trình rà soát hạ tầng vẫn được áp dụng. Các định dạng lưu trữ bền vững khác, chẳng hạn như một bản sao lưu chưa xác định đã được rà soát, có thể tự ngăn cản một backend cũ hơn ngay cả khi SQL schema của nó tương thích.

Sau một lần rollback ở cấp ứng dụng, schema bổ sung có thể đã được commit. Đối với một bản ứng viên đã sửa lỗi có **các định nghĩa migration giống hệt nhau**, hãy chuẩn bị một gắn kết (binding) mới từ kế hoạch đã áp dụng được giữ lại:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Bước chuẩn bị xác minh các runtime đã niêm phong ban đầu, danh tính cơ sở dữ liệu, thứ tự registry, phần thân migration, các checksum và toàn bộ lịch sử thực thi. Nó giữ nguyên đường cơ sở (baseline) ban đầu; các checksum cũ chưa xác định vẫn giữ trạng thái chưa xác định. Việc áp dụng gắn kết mới sẽ lấy cùng khóa migration đó và không thực hiện DDL khi phần mở rộng đã rà soát đã hoàn tất. Một kế hoạch chưa hoàn thành phải được tiếp tục trước; mọi migration mới, lịch sử bị thay đổi hoặc runtime rollback lạ đều bị từ chối. Kế hoạch và biên nhận ban đầu vẫn sẵn có để kiểm toán và rollback.

Quy trình làm việc này hiện bao phủ các phần mở rộng PostgreSQL trên master. Các chuyển đổi SQLite cục bộ trên nút, thay đổi schema mang tính phá hủy, thay đổi thứ tự và chỉnh sửa phần thân migration đã triển khai cần một đợt triển khai riêng. Không có endpoint Console công khai nào có thể thực thi các kế hoạch schema hoặc các artifact cục bộ.

## Cập nhật guardian {#updating-the-guardian}

`omnitron backend guardian` quản lý guardian độc lập với việc lựa chọn backend và execution owner. Đối với các dịch vụ người dùng được hỗ trợ và các dịch vụ hệ thống Linux thuộc quyền root đủ điều kiện, `omnitron backend guardian prepare` lưu một kế hoạch và `omnitron backend guardian apply` áp dụng hoặc tiếp tục thực hiện kế hoạch đó:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Truyền thư mục gốc runtime đã đóng gói cho `guardian prepare`, chứ không phải thư mục con `packages/0/dist` của nó. Thư mục đã biên dịch đó là đầu vào cho `backend upgrade`; trình cài đặt guardian tự phân giải các tệp của riêng nó từ runtime manifest. Việc khôi phục (rollback) đã được rà soát sẽ sử dụng artifact đã ghi nhận của từng vai trò khi các bản phát hành này khác nhau.

Sử dụng một runtime quản lý có hỗ trợ `--check`. Lệnh này đọc kế hoạch đã chuẩn bị và kiểm tra lại backend đã chọn, owner, danh mục, các tác vụ đang chờ xử lý, unit gốc của hệ điều hành và ranh giới dừng trên Linux mà không bắt đầu quá trình chuyển đổi. Hãy rà soát `phase: prepared` và `checked: true` trước khi phê duyệt. Một kế hoạch đã hoàn tất sẽ trả về biên nhận trước đó với `checked: false`, đây không phải là một lần kiểm tra mức độ sẵn sàng mới. Bước apply sẽ thực hiện lại các bước kiểm tra này dưới quyền thuê cài đặt (installation lease).

Sau khi rà soát bằng chứng hiện tại, hãy áp dụng riêng chính kế hoạch đó.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Nếu trình khởi chạy đã cài đặt có từ trước khi có các lệnh này, hãy gọi trực tiếp tệp thực thi `node` của bản ứng viên và `packages/0/dist/cli/omnitron.js`. Quá trình chuẩn bị sẽ xác minh và cài đặt runtime quản lý đã đóng gói, ghi nhận tệp unit đang được nạp cùng danh tính owner/ứng dụng hiện tại, rồi lưu một kế hoạch riêng tư. Quá trình này không dừng các dịch vụ. Bản ghi chứa cấu hình giám sát và unit gốc để phục vụ khôi phục; không được công khai nội dung của bản ghi này.

Backend đang phục vụ cung cấp đường dẫn socket công khai của nó thông qua dịch vụ điều khiển riêng tư đã xác thực. Việc đọc cấu hình này không yêu cầu chứng chỉ khôi phục. Với `backupHandoffProtocol: 1`, kế hoạch cũng ghi nhận chính xác các lượt sao lưu thuộc quyền sở hữu cục bộ mà quá trình chuyển đổi có thể hủy. Quá trình chuẩn bị và `--check` chỉ kiểm tra các tác vụ này. Các tác vụ khôi phục, kết quả chưa xác định và các tác vụ chưa được xác nhận quyền sở hữu cục bộ vẫn là tác nhân chặn.

Bước apply truyền các tham chiếu đã được rà soát tới quy trình bàn giao backend thông thường. Trước khi chuẩn bị, và một lần nữa đối chiếu với checkpoint đã đóng băng trước khi cho guardian cũ ngừng hoạt động, quá trình chuyển đổi sẽ xác thực lại artifact backend đã chọn và hợp đồng tiếp nhận. Một lượt thực thi đã hoàn tất sẽ được ghi nhận trạng thái mà không chạy lại; một lượt đang hoạt động mới hoặc đã thay đổi sẽ yêu cầu một kế hoạch mới. Sau khi rút cạn các bản sao lưu đã được phê duyệt, backend lấy checkpoint nghiêm ngặt của nó và ghi nhận ý định kích hoạt. Chỉ khi đó Omnitron mới dừng tác vụ gốc trên hệ điều hành của guardian, thay thế unit và cấu hình riêng tư của nó, rồi khởi động guardian mới. Bản phát hành backend hiện có được khôi phục với một controller epoch mới. Các tiến trình owner và ứng dụng vẫn giữ nguyên trong tác vụ riêng của chúng. Các yêu cầu từ CLI và Console tạm dừng trong khi quyền điều khiển backend được khôi phục.

Nếu phản hồi của bước chuẩn bị bị mất, kế hoạch vẫn ở trạng thái `preparing` với một giá trị SHA-256 `prepareBinding` được lưu bền vững, ghim chặt ID kế hoạch, mã băm runtime, PID, phiên bản lựa chọn, quyền cấp của controller và các giá trị băm cấu hình (được xóa khi hủy bỏ). Việc tiếp tục cùng kế hoạch đó bắt buộc phải quan sát được ticket controller gốc và binding khớp nhau; nó không bao giờ lặp lại một bước chuẩn bị chưa được xác nhận hay suy diễn thành công từ việc thiếu phản hồi.

Một pool có thể tái chế một worker trong lúc kế hoạch đang chờ rà soát. Nếu bước kiểm tra chỉ đọc từ chối danh mục đã thay đổi trước khi cho ngừng hoạt động, hãy chuẩn bị một kế hoạch mới và rà soát PID cùng bằng chứng danh mục mới. Giữ lại biên nhận cũ. Một thay đổi xảy ra sau khi quá trình chuyển đổi đã bắt đầu đòi hỏi phải kiểm tra pha và checkpoint ban đầu của nó.

Kế hoạch này có thể tiếp tục lại được: hãy chạy lại đúng lệnh `apply` đó sau khi trình điều phối bị gián đoạn. Lệnh sẽ từ chối nếu unit đã thay đổi, owner khác đi, danh mục ứng dụng thay đổi hoặc có một kích hoạt xung đột. Một kế hoạch đã hoàn tất sẽ trả về biên nhận gốc mà không khởi chạy tiến trình khác; hãy dùng `omnitron backend status` để xem trạng thái hiện tại. Để quay lại một guardian trước đó, hãy chuẩn bị một kế hoạch mới cho runtime đã đóng gói còn được lưu giữ của nó. Không có quá trình di trú cơ sở dữ liệu nào được thực hiện, và các bước kiểm tra tính tương thích của backend ứng viên vẫn có hiệu lực.

Việc thay thế guardian hỗ trợ các dịch vụ launchd/systemd cấp người dùng và các dịch vụ hệ thống Linux thuộc quyền root có unit đang được nạp và có thể dừng độc lập. Đối với phạm vi hệ thống, quá trình chuẩn bị kiểm tra unit đã cài đặt, tệp thực thi của nó, cơ chế lan truyền lệnh dừng, các hook và các tệp drop-in. Bước apply kiểm tra lại các thuộc tính này và bảo toàn tài khoản, biến môi trường cùng thư mục làm việc của unit. Hãy chuẩn bị và rà soát một kế hoạch guardian riêng cho các bản cài đặt có từ trước cơ chế bàn giao cụm có hàng rào bảo vệ. Việc cập nhật runtime của execution owner vẫn yêu cầu một khung thời gian bảo trì ứng dụng.

Trên Linux, toàn bộ cgroup của guardian chỉ được phép chứa đúng guardian và backend đã ghi nhận, không có các tiến trình con/cháu đang chiếm giữ. Khi từ chối, hệ thống sẽ báo cáo nhóm tương đối và các PID kỳ vọng/quan sát được tách biệt với trạng thái nhóm bị đóng băng hoặc mơ hồ. Một lượt kiểm tra sức khỏe có thể khởi chạy chớp nhoáng một tiến trình khác trong nhóm gốc. Trong quá trình chuẩn bị và tại bước kiểm tra ranh giới dừng sau khi rút cạn trong `applySupervisorTransition`, Omnitron có thể chờ tối đa 1,5 giây giữa các lần kiểm tra toàn diện khi cả hai tiến trình gốc đều đang hiện diện (`observeServiceFence` với callback `revalidate`). Nó xác minh lại cùng vòng đời tiến trình và xác thực lại danh mục owner, bản ghi khởi động, kế hoạch chuyển đổi, lựa chọn và trạng thái kích hoạt sau khi tiến trình con thoáng qua kết thúc, trước khi dừng unit guardian (không bao giờ lặp lại bước prepare, kích hoạt hay cho ngừng hoạt động). Nếu việc từ chối vẫn tiếp diễn, hãy kiểm tra các PID được báo cáo. Thiếu tiến trình, có tiến trình con/cháu đang chiếm giữ hoặc trạng thái nhóm mơ hồ đều làm kiểm tra thất bại. Bước rà soát và bước apply đều kiểm tra phạm vi hiện tại ngay lập tức, bao gồm cả bước kiểm tra trước khi dừng unit.

Kernel định nghĩa `cgroup.procs` là một tập tiến trình không có thứ tự và có thể lặp lại một PID trong quá trình đọc. Trình đọc chuẩn hóa thứ tự và các mục lặp lại trong khi vẫn giữ nguyên việc từ chối nghiêm ngặt nếu có thêm hoặc thiếu tiến trình. Vòng đời tiến trình, danh tính tệp thực thi và tư cách thành viên cgroup được kiểm tra độc lập hai lần; việc chuẩn hóa không miễn trừ các bước kiểm tra đó. Xem [giao diện cgroup v2 của Linux](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Trình giám sát checkpoint khôi phục thử lại một bản chụp đang bận một lần sau 250 ms. Điều này tránh việc lấy mẫu lặp đi lặp lại một lượt rút cạn số liệu ngắn tại cùng một pha của chu kỳ năm giây dùng chung. Một owner đang bận không bao giờ được chứng nhận: thế hệ controller, các tác vụ đang xử lý và phiên bản quyền sở hữu vẫn phải khớp nhau. Trạng thái bận kéo dài sẽ giữ nguyên là `pending`, và việc dừng trình giám sát sẽ hủy lượt thử lại đã lên lịch.

## Ranh giới tắt owner {#owner-shutdown-boundaries}

Cập nhật owner là một tác vụ bảo trì tách biệt với việc bàn giao backend. Hãy rút cạn các ứng dụng thông qua dịch vụ điều khiển owner riêng tư, xác minh các PID của chúng đã thoát, yêu cầu tắt owner một cách an toàn, và chờ biên nhận sạch được lưu bền vững trước khi gỡ nạp hoặc thay thế dịch vụ gốc trên hệ điều hành. Hết thời gian chờ được coi là một chuyển đổi thất bại; không được khởi động owner thứ hai hoặc tiếp tục sang máy chủ kế tiếp.

Các unit owner systemd mới sử dụng `SendSIGKILL=no` trong khi vẫn giữ nguyên cgroup và `Restart=no`. Việc hết thời gian chờ dừng sẽ để lại các tiến trình chưa được xử lý cho bước khôi phục tường minh; nó không cho phép buộc dừng. Các unit đã cài đặt trước đó vẫn giữ thiết lập cũ cho đến khi có bản cập nhật unit đã được rà soát. launchd vẫn giữ thời gian chờ hữu hạn của hệ điều hành: hãy hoàn tất quá trình tắt an toàn riêng tư trước khi gỡ nạp tác vụ của nó, thay vì đặt thời gian chờ tắt hệ thống vô hạn.

Owner ghi nhật ký các giai đoạn tắt (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Lỗi khi dừng ứng dụng không làm bỏ qua nỗ lực kết thúc trình quản lý tiến trình cuối cùng. Bất kỳ lỗi nào ở bước dừng ứng dụng, rút cạn trình quản lý, kết thúc tiến trình hay lưu trữ bền vững đều ngăn không cho tạo biên nhận sạch; các lệnh gọi tắt lặp lại sẽ giữ nguyên kết quả thất bại đó. Vòng đời PID gốc và các nhóm tiến trình trống vẫn phải được xác minh độc lập. Lệnh `stopAll` công khai của ứng dụng vẫn giữ cho trình quản lý ở trạng thái sử dụng được; chỉ có owner/lifecycle mới thực hiện tắt hoàn toàn. Hãy bảo toàn biên nhận không sạch và nhật ký gốc của hệ điều hành. Việc khôi phục đòi hỏi bằng chứng về vòng đời owner đã ghi nhận, danh mục ứng dụng đã dừng và các nhóm tiến trình hệ điều hành đã trống; chỉ thay đổi biên nhận không bao giờ là bằng chứng. Hãy lưu giữ bằng chứng đó cùng biên nhận gốc khi ghi nhận một lượt đối soát tường minh.

Cơ chế đối soát sự cố tường minh hỗ trợ launchd trên macOS và các dịch vụ hệ thống systemd trên Linux. CLI niêm phong dữ liệu quan sát từ hệ điều hành trước một lượt rút cạn được phê duyệt riêng, sau đó xác minh lại một lần nữa trước khi cấp xác nhận dùng một lần. Quá trình chuẩn bị yêu cầu mọi danh tính owner trước đó đã được ghi nhận phải được chứng minh là đã kết thúc và không còn socket owner nào đang hoạt động. Một backend/guardian còn sót lại cùng socket của nó vẫn nằm trong danh mục được niêm phong; chúng không ngăn cản việc chuẩn bị một kế hoạch có thể rà soát. Chúng phải được dừng lại, cùng với tất cả các tiến trình và socket ứng dụng đã ghi nhận, trước khi xác nhận. Quá trình chuẩn bị không bao giờ cấp phép rút cạn hay khởi động một owner mới. Owner thay thế kiểm tra cùng bằng chứng đó dưới một khóa kernel kế thừa bộ mô tả (`lockf` trên macOS, `flock` trên Linux). Khi tiến trình trợ giúp thoát, khóa vẫn được Node nắm giữ; khi tiến trình chết, khóa sẽ tự được giải phóng mà không cần xóa tệp khóa cũ. Biên nhận không sạch ban đầu được giữ nguyên vẹn, và một bản ghi tiêu thụ bền vững ngăn chặn việc phát lại khi quá trình công bố xác nhận bị gián đoạn.

Bằng chứng trên macOS gắn kết miền launchd và UUID phiên khởi động, danh tính thời điểm tạo PID, các tiến trình con/cháu quan sát được, các nhóm tiến trình còn tồn tại và các Unix socket trong thư mục thực thi. Nó bao gồm cả các worker không phải Node. Các hàng rào bảo vệ máy chủ và vòng đời tiến trình dùng chung `kern.bootsessionuuid` ổn định; sự thay đổi chuỗi văn bản `kern.boottime` kiểu cũ không bao giờ là bằng chứng của việc khởi động lại. Một biên nhận bẩn kiểu cũ được bảo toàn và chỉ có thể gắn vào UUID hiện tại thông qua đối soát niêm phong tường minh. Các biên nhận tắt sạch kiểu cũ vẫn hợp lệ cho khởi động thông thường; quá trình ghép nhật ký vẫn giữ lại các trình ghi kiểu cũ đang hoạt động không thể so sánh được. Thời điểm tạo tiến trình được thu thập theo UTC thông qua một hợp đồng danh tính thống nhất dùng chung cho khôi phục nhật ký, bằng chứng owner gốc của hệ điều hành và điều phối triển khai. Một danh tính theo giờ địa phương kiểu cũ vẫn ở trạng thái mơ hồ chừng nào PID của nó còn sống; việc đổi múi giờ của bên quan sát không thể chứng minh tiến trình đã chết hoặc giải phóng hàng rào cập nhật. Các kế hoạch khôi phục macOS mới sử dụng giao thức 2, nên các công cụ khôi phục cũ hơn sẽ từ chối chúng thay vì hiểu sai danh tính UTC. Hãy sử dụng công cụ khôi phục và owner hiện tại cho kế hoạch như vậy; một owner kiểu cũ đòi hỏi một quy trình khôi phục tương thích được rà soát riêng. Nhật ký triển khai giữ lại một trường thời điểm tạo kiểu cũ có giá trị null bên cạnh vòng đời chuẩn tắc để các backend cũ hơn thận trọng giữ lại trình ghi đang hoạt động trong khi khôi phục. Không giống cgroup trên Linux, các nhóm tiến trình không thể phát hiện một tiến trình chưa được ghi nhận đã tách ra và chuyển tiến trình cha trước khi quan sát. Hãy cung cấp đầy đủ tập hợp tiến trình đã ghi nhận và kiểm toán độc lập quá trình rút cạn; các quan sát hệ điều hành không đầy đủ sẽ khiến khôi phục bị từ chối. Quá trình khôi phục không bao giờ gửi tín hiệu tới các tiến trình hoặc tiếp nhận handle của chúng. Xem [quy trình khôi phục qua CLI](./cli.md#recover-after-an-execution-owner-crash).

## Thay đổi định tuyến nhật ký của owner {#changing-owner-log-routing}

Một unit launchd được tạo bởi Omnitron hiện tại sẽ giữ lại stdout có cấu trúc cùng với stderr; systemd sử dụng nhật ký gốc của hệ điều hành. Xem [nhật ký của owner và supervisor](./observability.md#owner-and-supervisor-journals) để biết đường dẫn và giới hạn lưu giữ. Các unit launchd được tạo trước đây có thể vẫn chứa `StandardOutPath=/dev/null`.

Đối với việc chỉnh sửa chỉ liên quan đến ghi nhật ký, hãy giữ nguyên chính xác runtime của owner, tệp thực thi Node, các tham số, biến môi trường và chính sách khởi động lại. Sao lưu unit đã cài đặt và chỉ thay đổi đích đến của stdout. Chuẩn bị phương án khôi phục trước khi gỡ nạp tác vụ: chỉ thay đổi tệp plist trên đĩa sẽ không khắc phục được stdout của owner đang chạy. Dừng backend và owner một cách an toàn, xác minh biên nhận tắt sạch của owner, nạp lại tác vụ đã chỉnh sửa, sau đó khôi phục backend và đúng danh mục ứng dụng ban đầu. Xác nhận các bản ghi JSON mới và stderr đã đến đúng đích. Nếu quá trình khởi động hoặc kiểm tra sức khỏe ứng dụng thất bại, hãy dừng các tác vụ ứng viên một cách an toàn và nạp lại unit đã lưu với cùng runtime đã ghim. Bảo toàn các cơ sở dữ liệu và dữ liệu thử nghiệm; không khôi phục bản chụp cơ sở dữ liệu cũ đè lên các lượt ghi mới. Một trạng thái tắt owner không chắc chắn đòi hỏi phải đối soát, chứ không tự động khởi động một owner thứ hai.

## Các RPC client dài hạn {#long-lived-rpc-clients}

Backend cũng kết nối lại với execution owner thường trú sau khi private socket bị gián đoạn. Mọi kết nối đều kiểm tra lại quyền sở hữu và phân quyền của socket, sau đó xác minh danh tính owner trước khi gửi các con trỏ sự kiện được giữ lại, các xác nhận (acknowledgment) hoặc các thao tác thay đổi trạng thái (mutation). Một owner khác không bao giờ được tiếp nhận tự động. Việc thăm dò quan sát (observation polling) sử dụng giao vận riêng với thời hạn yêu cầu là 4 giây; một yêu cầu giám sát chậm không thể tích tụ các lượt thăm dò bị bỏ dở hoặc làm gián đoạn một tác vụ ứng dụng chạy dài. Lỗi xác nhận tạo ra một chẩn đoán riêng biệt với lỗi quan sát. Cả hai đều được giải quyết sau khi thao tác tương ứng thành công.

Các yêu cầu quan sát đồng thời dùng chung một thao tác đang chờ xử lý. Việc kích hoạt phát lại (replay) sẽ chờ thao tác đó, bao gồm cả bước lưu bền vững và xác nhận, thay vì trả về sớm chỉ vì một lượt thăm dò định kỳ đang chạy. Việc ghi hoặc xác nhận thất bại vẫn để lại các bản ghi trong journal của owner và kích hoạt chẩn đoán gửi dữ liệu; riêng việc hoàn tất một lượt quan sát không phải là bằng chứng cho việc gửi dữ liệu bền vững.

Các client được trả về bởi `createDaemonClient()` và fleet TCP client sẽ kết nối lại ở lần gọi tiếp theo sau khi mất kết nối backend. Các handle dịch vụ lấy được qua `client.service(name)` vẫn tiếp tục sử dụng được: mỗi lần gọi sẽ phân giải dịch vụ trên kết nối hiện tại. Netron vẫn đảm nhiệm việc khám phá dịch vụ, tuần tự hóa, thuộc tính từ xa và giao vận stream.

Các lệnh gọi `Netron.connect(address)` lặp lại hoặc đồng thời sẽ dùng chung một peer bền vững trên instance đó. Một lần thay thế tường minh sẽ hủy bỏ lịch kết nối lại đã lỗi thời. Các principal riêng biệt hoặc các kết nối được sở hữu độc lập yêu cầu các instance Netron riêng biệt với ID duy nhất.

Các bước bắt tay giao vận nhị phân (binary transport handshake) có thời hạn giới hạn. Việc ngắt kết nối sẽ từ chối ngay lập tức một kết nối chưa hoàn tất; việc dừng Netron sẽ hủy các bước bắt tay đang chờ và các bộ đếm thời gian kết nối lại. Một sự kiện ngắt kết nối đến muộn từ kết nối trước đó không thể xóa một peer thay thế có cùng danh tính.

Một lệnh gọi đã được gửi đi khi kết nối gặp sự cố sẽ bị từ chối ngay lập tức với lỗi `TransportLostError`, kèm theo `pendingPacketId` của nó. Đây là một kết quả chưa rõ ràng, không phải lỗi hết thời gian chờ yêu cầu (request timeout). **Lệnh gọi này không bao giờ được tự động phát lại:** việc thiếu phản hồi không chứng minh rằng một thay đổi trạng thái chưa được commit. Hãy kiểm tra ID thao tác hoặc trạng thái hiện tại trước khi quyết định có gửi lại hay không. Các live stream và tham chiếu thuộc sở hữu của kết nối cũ phải được consumer của chúng mở lại.

Trong quá trình chuyển giao có trật tự, các yêu cầu và tác vụ mới nhận được thông báo từ chối tường minh `SHUTTING_DOWN` trong khi các công việc đã tiếp nhận hoàn tất nốt. Một lần ngắt kết nối cưỡng bức vẫn có thể khiến phản hồi không khả dụng. Việc gửi log và metric được lưu bền vững là một giao thức riêng: các journal/outbox giữ lại ID gốc cho đến khi xác nhận được commit vào cơ sở dữ liệu, nhờ đó các xác nhận bị mất có thể được phát lại một cách an toàn. Xem [thu thập, lưu trữ bền vững và phát lại](./observability.md#capture-persistence-and-replay). Các lệnh gọi RPC thông thường, live stream và trình xử lý sự kiện tùy ý không tự động có được khả năng gửi dữ liệu bền vững nhờ việc kết nối lại giao vận.

Hãy cập nhật các consumer chạy dài sang client này trước khi phụ thuộc vào việc thay thế backend. Việc cập nhật backend không thể thay thế mã client đã được nạp sẵn trong một tiến trình khác; các consumer cũ vẫn giữ một proxy dịch vụ thô cần được khởi động lại có kiểm soát một cách riêng biệt với dependency đã cập nhật. Hãy ghim dependency đó độc lập với backend, đặc biệt đối với các ứng dụng có đăng ký kiểm tra tính toàn vẹn lúc thực thi (runtime integrity check).

## Các lượt thăm dò socket ngắn hạn {#short-lived-socket-probes}

Titan PM kiểm tra các tệp Unix socket cũ trước khi cân nhắc xóa bỏ. Một kết nối còn hoạt động sẽ được giữ mở cho đến lời chào đầu tiên từ máy chủ, EOF hoặc thời hạn tối đa 250 ms; chỉ có lỗi `ECONNREFUSED` tường minh trên một đường dẫn cũ không có chủ sở hữu mới cho phép xóa tệp. Điều này tránh việc đóng kết nối ngay trước khi một ứng dụng được giữ lại kịp gửi lời chào của nó trong quá trình khởi động backend.

Netron cũng hủy bỏ lời chào chưa được gửi khi kết nối đóng lại và theo dõi kết quả ghi. Một lần đóng kết nối dự kiến trước khi bắt tay là một sự kiện debug; lỗi ghi trên một kết nối đang mở là một lỗi kèm theo `connectionId`, giao vận và `phase: handshake`. Không được ẩn mọi lỗi ghi giao vận: một lệnh gọi RPC ứng dụng thất bại đòi hỏi đánh giá việc gửi dữ liệu riêng.

## Thao tác bị gián đoạn {#interrupted-operation}

Hãy kiểm tra lỗi của lệnh ban đầu và thư mục thực thi riêng tư trước khi thực hiện hành động. Không bao giờ in ra hoặc công khai nội dung checkpoint: chúng bao gồm cấu hình đã phân giải và các biến môi trường.

| Trạng thái | Hành động |
| --- | --- |
| Cần xem trạng thái chỉ đọc khi RPC công khai đang ngừng hoạt động | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` báo cáo giai đoạn, `previousAdoptionChecked` và `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` hoặc `unconfirmed`) mà không làm thay đổi trạng thái |
| Đã chuẩn bị, backend ban đầu chưa rút lui | `omnitron backend abort /absolute/private/handoff-ID.json` khôi phục lại backend đó |
| Backend đã rút lui hoặc bản ứng viên thất bại; không có backend nào đang hoạt động | `omnitron backend recover /absolute/private/handoff-ID.json` khôi phục artifact trước đó với một epoch mới |
| Bản kế nhiệm đã sẵn sàng, nhưng việc công bố lựa chọn bị gián đoạn | `backend recover` xác thực artifact, owner, epoch và danh mục ứng dụng của nó, sau đó xác nhận tiến trình đang tồn tại đó |
| Trạng thái giữ `prepared` của người dùng macOS được quản lý sau khi nguồn được khôi phục đã công bố `ready` và thoát | `omnitron --json backend recover --certified-source --check`, sau đó dùng `--review <sha256>` để lưu trữ trạng thái giữ chưa xác nhận và cấp quyền tiếp tục cùng bản phát hành |
| Dấu đánh dấu backend thuộc về một tiến trình đang chạy không liên quan hoặc backend hoạt động ban đầu | Cơ chế khôi phục từ chối tiếp quản; hãy kiểm tra tiến trình đó hoặc hủy bỏ quá trình chuẩn bị chưa rút lui |
| Owner đã dừng, danh mục ứng dụng đã thay đổi hoặc checkpoint đã cũ | Khôi phục tự động bị từ chối; hãy đối soát trạng thái ứng dụng thực tế trước khi lên kế hoạch bảo trì |
| Trạng thái commit vào journal không chắc chắn | Cơ chế khôi phục đọc durable grant trước khi chuẩn bị một epoch khác |

Các checkpoint khôi phục mô tả một lần thay thế cụ thể, không phải một bản sao lưu trạng thái dự án được cập nhật liên tục. Không được phát lại chúng sau khi có các thay đổi cấu hình hoặc ứng dụng không liên quan.

Đối với các bản cài đặt người dùng macOS được quản lý mà backend trước đó đã thoát trong khi owner vẫn ở trạng thái `prepared`, quá trình khôi phục prepared-source yêu cầu một guardian thay thế công bố `preparedSourceRecoveryProtocol: 1`. Việc thay thế guardian sẽ xác minh cả PID đã thoát lẫn giám sát launchd đã được gỡ nạp giữa `bootout` và `bootstrap`, đồng thời ghi nhận `started` trước `bootstrap` để việc tiếp tục một bước bị gián đoạn không bao giờ phát hành trùng lặp các lệnh gọi `bootout` hoặc `bootstrap`. Trong trạng thái giữ bền vững (durable hold), guardian chỉ hủy đúng ticket gốc chưa được commit và yêu cầu một ticket thay thế với `controllerId` đã lưu của nó thay vì thử lại một xác nhận bị mất.

Khi xác minh hạ tầng được khôi phục trong một lần chuyển giao `preparedSource`, một lượt kiểm tra sức khỏe Docker bị treo quá thời gian (`exitCode: -1`) chỉ có thể được thay thế bởi một lượt kiểm tra đạt sau đó (`exitCode: 0`) nếu có cùng container ID, `startedAt`, trạng thái đang chạy/khỏe mạnh và dấu thời gian tăng tiến chặt chẽ. Lệnh `omnitron backend installation --recovery` tách biệt các kiểm tra môi trường khỏi các kiểm tra quyền ghi và báo cáo chính xác các phân loại `stateMismatch` (`readiness`, `probe-identity`, `probe-time`, `state` hoặc `missing`). Trong quá trình tiếp tục `--certified-source`, việc xoay vòng worker pool chỉ được phép khi danh sách thành viên ứng dụng, các generation, các watch và số lượng worker khớp nhau, đồng thời việc tiếp nhận hạ tầng gốc được xác minh lại.

## Chẩn đoán và quyền truy cập {#diagnostics-and-access}

`omnitron status --json` bao gồm trường `execution`; `omnitron backend status --json` báo cáo PID/danh tính của owner, controller epoch, giai đoạn, độ trễ của lần quan sát và các tác nhân chặn. Việc thiếu kết nối tới owner khiến trạng thái ứng dụng trở thành không xác định. Backend không suy luận rằng các ứng dụng đã dừng từ lỗi kênh điều khiển. `execution.connection` báo cáo `connected`, `unavailable` hoặc `owner-changed`, dấu thời gian của lần quan sát thành công gần nhất và một lỗi cụ thể. Một lần quan sát cũ hơn 5 giây được coi là không khả dụng ngay cả trước khi yêu cầu thất bại trả về kết quả. `omnitron backend status` sử dụng endpoint trạng thái điều khiển độc lập nếu không thể đọc danh mục ứng dụng. Mục Console Settings → General hiển thị cùng thông tin kết nối đó và PID của guardian giám sát độc lập; thanh trạng thái của nó gắn nhãn số lượng ứng dụng được giữ lại là cũ (stale) và kiểm tra khả năng kết nối tới backend một cách độc lập.

Khi cả owner và backend đều chứa `df0cf685`, các lượt thăm dò trạng thái định kỳ và kiểm tra chuyển giao sẽ trao đổi danh tính tiến trình, tình trạng sức khỏe và con trỏ sự kiện. Một yêu cầu lấy đầu ra gần đây của ứng dụng sẽ đọc phần đuôi (tail) theo nhu cầu. Trong quá trình nâng cấp cuốn chiếu (rolling upgrade), một peer cũ hơn tiếp tục sử dụng toàn bộ danh mục ứng dụng. Lệnh `omnitron logs` thông thường vẫn đọc các bản ghi đã thu thập, bao gồm cả lịch sử được giữ lại.

Bộ đệm quan sát trực tiếp có giới hạn của owner giữ lại 10.000 sự kiện. Đây không phải là kho lưu trữ log bền vững. Các cặp owner/backend đã cập nhật sẽ thu thập đầy đủ bản ghi ứng dụng vào một SQLite journal riêng tư, sau đó chỉ xác nhận ID và nội dung chính xác sau khi commit cơ sở dữ liệu và chiếu ra tệp (file projection). `capture: legacy-owner` xác định đường dẫn không bền vững cũ hơn, nơi các thông điệp log trực tiếp có thể bị cắt ngắn xuống 4.096 ký tự; việc chỉ cập nhật backend không thể khắc phục điều này. Các quan sát trực tiếp chưa được xác nhận có thể phát lại sau khi thay thế, và tình trạng tràn bộ đệm vẫn là một chẩn đoán hiển thị rõ. Hãy sử dụng [trạng thái tiếp nhận](./observability.md#interpreting-diagnostics) và các biên nhận sao chép (replication receipt) để đánh giá việc gửi dữ liệu bền vững một cách độc lập với bộ đệm trực tiếp.

Các vai trò người xem (viewer), người vận hành (operator) và quản trị viên (administrator), cùng với danh tính mesh observer tường minh, đều có thể đọc trạng thái backend. Việc kích hoạt artifact yêu cầu Unix socket quản trị viên cục bộ. Các quản trị viên qua HTTP không thể lấy được địa chỉ điều khiển riêng tư đó. Netron thực thi chính sách phương thức cho danh tính của bên gọi. CLI cục bộ sử dụng danh tính quản trị viên được hệ điều hành ủy quyền trên Unix socket. Console sử dụng tài khoản đã đăng nhập qua HTTP và WebSocket. Các đường dẫn artifact thực thi chỉ được chấp nhận thông qua giao diện quản trị cục bộ.

Cấu trúc liên kết (topology) ứng dụng cục bộ nằm lại trong owner. Các giao vận backend công khai tự động kết nối lại xuyên suốt quá trình cập nhật. Các consumer bên ngoài trực tiếp của những dịch vụ ứng dụng từng được công bố trên giao vận Netron trước đây của daemon sẽ không được tự động chuyển tiếp tới owner; hãy kiểm tra lại các tích hợp đó trước khi bật thực thi thường trú.

`OMNITRON_HOME=/absolute/instance` chọn một thư mục trạng thái daemon cô lập cho các bài kiểm thử hoặc cho một instance được cấu hình riêng biệt. Các container Console có tên và nhãn sở hữu riêng theo từng instance; instance mặc định vẫn giữ tên `omnitron-nginx`. Một container kế thừa (legacy) phải chứng minh quyền sở hữu thông qua mount cấu hình của nó trước khi có thể bị thay thế hoặc dừng lại. Việc tắt một instance không bật Console sẽ không bao giờ xóa một container Console. Đường dẫn ứng dụng và hạ tầng stack không được ánh xạ lại; các listener và cấu hình hạ tầng riêng biệt vẫn là bắt buộc. Không được thay đổi biến `HOME` của shell để cô lập một daemon.

## Nâng cấp một cụm backend được quản lý {#upgrade-a-fleet-of-managed-backends}

Một controller độc lập có thể phân phối và kích hoạt một backend Omnitron trên tối đa 128 máy chủ Linux từ xa đã đăng ký với cơ chế giám sát systemd độc lập. Tất cả các máy chủ đích phải có khóa máy chủ SSH được ghim (pinned SSH host key), một execution owner đang hoạt động ổn định và một guardian công bố `kernelHandoff@1`. Controller cập nhật các máy chủ theo thứ tự được yêu cầu và xác minh từng bước bàn giao trước khi liên hệ máy chủ tiếp theo để kích hoạt. Các tiến trình ứng dụng vẫn tiếp tục chạy với owner hiện tại của chúng.

Quá trình lập kế hoạch nâng cấp cụm sẽ chạy lệnh `backend upgrade --check` thông thường của phiên bản ứng viên trên từng node. Do đó, CLI, Console và quá trình nâng cấp cục bộ đều sử dụng chung các hợp đồng owner, phạm vi cơ sở dữ liệu đã được chứng thực và các quy tắc tương thích migration. Một worker độc lập sẽ kiểm tra registry SQLite của nó; một controller hoặc worker đã đăng ký tham gia cụm cũng sẽ kiểm tra registry PostgreSQL. Metadata checksum tương thích đòi hỏi một guardian có khả năng xác minh nó. Các thay đổi schema thực tế vẫn yêu cầu quy trình chuyển đổi cơ sở dữ liệu riêng biệt; quá trình nâng cấp cụm không tự áp dụng các bản migration hay bỏ qua sự từ chối của guardian. Supervisor sẽ xác thực lại danh tính của phiên bản ứng viên và phiên bản đang chạy khi áp dụng kế hoạch đã được xem xét.

Đối với guardian phiên bản cũ hơn, hãy kiểm định quá trình chuyển đổi của nó trên môi trường Linux gốc (native Linux) trước khung thời gian bảo trì. Chạy fixture của repository trên một máy chủ gốc cô lập hoặc sử dụng workflow **Qualify a managed backend handoff** với đầy đủ mã commit đang phục vụ, commit ứng viên và chính xác phiên bản Node đích. Việc xuất bản lên GitHub và npm là không bắt buộc để kiểm định từ các nguồn cục bộ đã được xác minh. Kết quả phải xác định chính xác các artifact và vai trò runtime đang được kiểm thử; một bài kiểm thử chỉ chạy trong container không đủ điều kiện để kiểm định cơ chế giám sát dịch vụ gốc. Bài kiểm thử sẽ khởi động một ứng dụng, thay thế guardian, xác minh danh tính owner và thực hiện cập nhật cũng như rollback backend trong khi kiểm tra các yêu cầu và nhật ký của ứng dụng.
Kịch bản native đầy đủ sẽ nâng cấp guardian trước, sau đó xác minh việc thay thế và rollback backend dưới guardian đó, khả năng phục hồi sau sự cố, và rollback guardian khi coordinator bị gián đoạn. Kịch bản `--backend-only` riêng biệt chủ đích giữ nguyên guardian ban đầu và chỉ kiểm định thao tác thu hẹp đó.

Chính fixture native đó cũng kiểm định việc thay thế execution owner bằng tùy chọn `--owner-roundtrip`. Nó xác minh rằng phạm vi ảnh hưởng đã xem xét chỉ chứa đúng ứng dụng bộ đếm riêng của nó và không có container nào thuộc quyền sở hữu, sau đó sử dụng thao tác dừng stack thông thường có ràng buộc theo digest. Thao tác tương tự cũng hoạt động với backend cũ được giữ lại và phiên bản ứng viên; fixture này không kiểm định phần mở rộng giữ lại hạ tầng riêng biệt. Nó xác nhận owner cũ đã tắt sạch sẽ, chọn phiên bản ứng viên thông qua CLI công khai, và khởi động lại các dịch vụ hệ điều hành kiểm thử duy nhất. Stack phải duy trì trạng thái dừng cho đến khi có lệnh khởi động tường minh. Fixture lặp lại trình tự này cho quá trình rollback, so sánh chính xác nhật ký migration hiện có, và kiểm tra rằng mọi tiến trình kiểm thử được ghi nhận đều đã thoát. Nhật ký của producer được so sánh với các dòng log lưu trữ bền vững trong SQLite qua cả hai lần thay đổi owner: dấu thời gian và văn bản nhiều dòng phải khớp nhau, không bị mất hay trùng lặp. Mỗi dịch vụ owner/guardian Linux riêng tư được giới hạn ở mức 2 GiB bộ nhớ, một CPU và 128 tác vụ, bao gồm cả các tiến trình con của nó.
Kịch bản này đòi hỏi phải tạm dừng ứng dụng trong một môi trường cài đặt thực tế; một lần bàn giao backend thành công không thay thế cho việc kiểm định thay thế owner.

Execution owner, guardian và backend đang phục vụ có thể sử dụng ba runtime khác nhau. Hãy quan sát độc lập từng vai trò và kiểm định tổ hợp chính xác bằng `--initial-guardian` và `--initial-backend`; cả hai đều mặc định sử dụng artifact của owner nếu bị bỏ qua. Quá trình rollback sẽ khôi phục lại từng vai trò ban đầu. Ví dụ, từ thư mục gốc của repository:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Để kiểm thử một stack phát triển và một bản phát hành ứng dụng đã được ghim phiên bản thông qua cùng một quy trình thay thế owner đó, hãy thêm `--application-sdk <installed-package>` và `--application-sdk-commit <full-sha>` vào câu lệnh. Lấy mã SHA từ bản phát hành ứng dụng đã được xem xét. Trước khi tạo các dịch vụ, fixture sẽ xác minh tên gói đã cài đặt, dấu bản dựng sạch và mã commit. Kết quả sẽ ghi lại commit của framework ứng dụng cùng với commit của execution owner và mã băm artifact. Điều này hỗ trợ việc phát hành SDK ứng dụng độc lập với controller.

Sử dụng các artifact dùng một lần đã được đóng kín được dựng riêng cho máy chủ và đúng phiên bản Node của nó. Fixture sử dụng dữ liệu ứng dụng riêng và các job launchd/systemd duy nhất. Linux yêu cầu quyền để tạo các dịch vụ hệ thống cô lập của nó. Quy trình kiểm định native trên GitHub bao gồm thay thế và rollback owner với phiên bản trước đó và phiên bản ứng viên đã chọn; một serving owner được đánh phiên bản riêng vẫn cần kiểm tra chính xác tổ hợp vai trò của nó trước khi kích hoạt.

Đối với dự án cần một controller MASTER, hãy sử dụng cùng fixture đó với `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Đây là một chế độ riêng biệt với `--owner-roundtrip` và `--backend-only`. Tệp JSON phải thuộc quyền sở hữu của người chạy, là tệp thông thường, có quyền 0600 và chứa các giá trị `port` và `httpPort` tường minh. Chuẩn bị một cơ sở dữ liệu PostgreSQL loopback riêng biệt và truyền URL của nó qua `OMNITRON_DATABASE_URL`. Kịch bản này export hàm `managedMasterScenario(context)`, sử dụng `context.createClient()` cho các dịch vụ công khai, đăng ký các PID tiến trình con với `context.track(...)`, và chỉ trả về `{ success: true }` sau khi các kiểm chứng của nó đạt yêu cầu. Fixture dùng chung nắm quyền quản lý vòng đời và dọn dẹp owner/guardian gốc; kịch bản không được khởi chạy thêm một daemon ẩn danh khác hoặc chạy trùng lặp các migration. Các fixture cơ sở dữ liệu/kho lưu trữ bên ngoài vẫn thuộc trách nhiệm của bên gọi. Một biến `DOCKER_HOST` Unix tường minh sẽ được chuyển tiếp tới runtime gốc sau khi các bộ chọn Docker context/TLS xung đột đã được xóa.

Các tệp OS unit của fixture được tạo độc quyền và được theo dõi theo danh tính, nội dung và quyền truy cập. Một kế hoạch guardian đã được kiểm tra chỉ cấp phép cho chính xác bản thay thế của nó; quá trình dọn dẹp sẽ từ chối một tệp đã bị tráo đổi. Điều này bảo vệ các dịch vụ không liên quan ngay cả khi quá trình thiết lập hoặc chuyển đổi bị gián đoạn. Đây là các công cụ kiểm định cô lập, không phải là một đường dẫn kích hoạt thay thế cho môi trường production.

Một lần thăm dò tính khả dụng thất bại sẽ ghi lại giai đoạn chuyển đổi, kết quả và thời lượng riêng biệt của HTTP và owner-RPC, danh tính tiến trình trả về, và độ trễ event-loop của bộ quan sát. Hãy kiểm tra `availability-probe-failed` trong đầu ra của lần chạy và `probe-failures.jsonl` trong thư mục fixture được giữ lại. Ứng dụng cũng báo cáo các thao tác ghi chậm đối với bằng chứng nhật ký kỳ vọng của fixture. `availability-final` và tệp `availability-summary.json` được giữ lại vẫn lưu trữ số lần thăm dò ngay cả khi một giai đoạn sau đó thất bại. Coordinator bị gián đoạn sẽ lưu stdout, stderr và lỗi kết thúc của nó trong `coordinator-result.json`; ngân sách điểm kiểm tra 180 giây của nó bao gồm việc xác minh đầy đủ artifact. Lỗi ở tiến trình con được báo cáo ngay lập tức thay vì thử lại như kiểm tra readiness. Thời hạn chót của các thăm dò HTTP và RPC vẫn giữ nguyên. Một lỗi về tính khả dụng vẫn sẽ làm trượt quá trình kiểm định ngay cả khi các chuyển đổi vòng đời thành công; việc lưu giữ đầy đủ nhật ký là một bước kiểm tra riêng biệt.
Sử dụng [quy trình chuyển đổi guardian](#updating-the-guardian) cho lần cài đặt một lần duy nhất. Quá trình bàn giao cụm chỉ bắt đầu sau khi guardian hỗ trợ giao thức này. Runtime quản lý đầu tiên phải được cài đặt thông qua một đường dẫn native được kiểm định riêng biệt, thay vì yêu cầu một guardian cũ thực hiện một thao tác bàn giao cụm không được hỗ trợ.

### Phát hành lô bản dựng lên bộ điều khiển {#publish-the-batch-to-the-controller}

Biên dịch và kiểm chuẩn cùng một commit Git sạch cho từng kiến trúc Linux riêng biệt và phiên bản Node chính xác trong toàn cụm máy chủ. Nhập các thư mục đã niêm phong dưới tài khoản daemon của bộ điều khiển. Một pipeline phát hành có thể thực hiện bước này một lần cho mỗi biến thể. Nhiều máy chủ có thể dùng lại cùng một bản dựng.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Danh mục riêng tư ghi lại commit nguồn, nền tảng đích và phiên bản Node, SHA-256 của runtime, SHA-256 của tệp lưu trữ nén và số byte. Việc nhập lặp lại cùng một bản dựng là an toàn. Nếu có một runtime khác cho cùng một commit và đích triển khai, bạn cần giải quyết sự sai khác giữa các bản dựng. Trình phát hành có thể tiếp nhận các kiến trúc ngoại lai mà không cần thực thi tệp nhị phân Node bên trong. Chỉ trình phát hành cục bộ mới có thể cung cấp các đường dẫn hệ thống tệp.

Node tiếp nhận sẽ xác thực các mục trong tệp lưu trữ trước khi giải nén và khôi phục quyền của từng tệp thông thường đã được xác thực trước khi kiểm tra mã băm của runtime đã niêm phong. Các bit thực thi vẫn giữ nguyên ngay cả khi dịch vụ sử dụng `umask 077`; bên tiếp nhận không thay đổi mặt nạ quyền ở cấp toàn tiến trình. Các bit chế độ đặc biệt, các mục cho phép nhóm hoặc người dùng khác ghi, các liên kết ra ngoài cấu trúc lưu trữ đã được xác thực và các thay đổi về quyền sở hữu đều bị từ chối. Quá trình phân phối không làm thay đổi runtime đang được chọn và cũng không khởi động backend.

### Phân phối, xem xét và kích hoạt {#distribute-review-and-activate}

Đối với triển khai canary rồi mới đến production, hãy thay bằng commit 40 ký tự thực tế và tên các node đã đăng ký. Khi không có đối số node nào, bộ điều khiển sẽ chọn tất cả các node từ xa đã đăng ký theo thứ tự tên. Bộ điều khiển cục bộ có quy trình bàn giao riêng.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Đối với một lô bản dựng đã được kiểm chuẩn trong khung thời gian đã lên lịch, có thể yêu cầu thực hiện phân phối, kiểm chuẩn và kích hoạt chỉ bằng một lệnh.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Với `--stage`, bộ điều khiển sẽ đối chiếu từng runtime đang phục vụ với một biến thể chính xác trong danh mục, truyền tải qua kết nối SSH đã ghi danh và yêu cầu bản cài đặt tiếp nhận xác minh rồi lưu trữ. Việc chuẩn bị trước (staging) vẫn giữ nguyên lựa chọn đang hoạt động. Bỏ qua `--stage` để kiểm tra các bản dựng đã được cài đặt thông qua `omnitron backend install <runtime>`. Chỉ cần một đích bị chặn là toàn bộ kế hoạch sẽ không được kích hoạt. Một kế hoạch thành công sẽ ghi lại chính xác artifact khôi phục, ứng viên thay thế, bản sửa đổi lựa chọn hiện tại (`preflightSelectionRevision`, được in bởi `fleet rollout status` và hiển thị trong Console ở mục **Chi tiết chủ sở hữu và khôi phục**), PID của backend, chủ sở hữu và danh mục ứng dụng.
Nó cũng gắn kết mã băm cấu hình hiệu lực cùng ID và bản sửa đổi chính xác của các tác vụ sao lưu. CLI và Console hiển thị các quyền hủy đó trước khi áp dụng; các tệp lưu trữ sao lưu đã hoàn tất vẫn được giữ lại. Nếu một quá trình chuyển đổi hệ thống Linux schema-5 chưa từng được thử đã hoàn thành độc lập thông qua cài đặt trực tiếp, hãy đối soát nó bằng `fleet rollout system-transition observe-external <inboxId> --review <sha256>` và loại bỏ mục nhật ký `pending: 'prepare'` đã lỗi thời bằng `pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>`.

Trong Console, hãy mở **Nodes → Cập nhật backend được quản lý → Lập kế hoạch cập nhật**. Chọn một commit trong danh mục và chọn các máy chủ theo thứ tự canary, hoặc chọn rõ ràng **Tất cả các node từ xa đã đăng ký**. Một lựa chọn trống không cấp phép cho toàn bộ cụm máy chủ. Bật **Chuẩn bị từ danh mục bộ điều khiển** nếu cần phân phối. Xem xét kết quả trên từng máy chủ và chọn **Áp dụng kế hoạch đã xem xét**. Tham số `?rollout=<plan-id>` trên URL của Nodes và lệnh `fleet rollout status <plan-id>` cùng trỏ tới một tác vụ đã được lưu bền vững. CLI và Console hiển thị trạng thái tổng thể của lô và kết quả của từng đích. Nếu quá trình chuẩn bị bị chặn, hãy kiểm tra đích bị ảnh hưởng trong Console hoặc trường `data.targets[].reason` trong `omnitron --json fleet rollout status <plan-id>`. Lý do này mô tả bước kiểm tra bị lỗi. Ví dụ, nếu guardian báo cáo có một tác vụ đang diễn ra, hãy kiểm tra tác vụ đó trước khi lập kế hoạch mới. Biên nhận ban đầu vẫn khả dụng dưới ID của nó.

Bảng gói mã nguồn không gian làm việc nâng cao báo cáo một tác vụ kế thừa riêng biệt. Sau mỗi lần bàn giao thành công, bộ điều khiển kiểm tra mức độ sẵn sàng của ứng dụng và danh tính chủ sở hữu rồi tiếp tục sang máy chủ kế tiếp. Nếu quy trình nghiệm thu của bạn còn yêu cầu mốc sao chép (replication watermark) tiến lên, một giao dịch công khai thành công hoặc người vận hành kiểm tra kết quả, hãy dùng riêng một kế hoạch cho canary. Hoàn tất bước kiểm tra đó trước khi gửi kế hoạch thứ hai cho các máy chủ còn lại. Các phiên quản trị có thể chuẩn bị, khởi chạy và đối soát một đợt triển khai. Quyền đọc cho phép người vận hành và người xem theo dõi tiến độ. Mỗi tác vụ trên máy chủ đều kiểm tra lại thẩm quyền của quản trị viên khởi tạo.

Một lượt luân chuyển pool lành mạnh có thể làm thay đổi PID hoặc mã băm danh mục ứng dụng sau khi kiểm chuẩn. Nếu quá trình điều phối chưa bắt đầu, hãy tạo một kế hoạch mới và xem xét các danh tính mới của nó. Giữ lại biên nhận gốc để phục vụ kiểm toán. Việc bị từ chối do dữ liệu lỗi thời không phải là bằng chứng cho thấy quá trình kích hoạt đã diễn ra hay quá trình khôi phục đã chạy. Sau khi đã điều phối, hãy kiểm tra ID ban đầu. Theo dõi tác vụ vẫn đang chạy và đối soát kết quả chưa chắc chắn trước khi tạo kế hoạch khác.

Quá trình khôi phục tự động tuân theo quyền cấp phép bộ điều khiển đã được chứng minh của tiến trình kế nhiệm và bảo toàn cấu hình đã xem xét. Danh sách hủy của nó để trống: quá trình khôi phục không thể hủy các bản sao lưu được bắt đầu sau lần xem xét ban đầu. Một lượt thử đang hoạt động mới phải hoàn tất trước khi quá trình khôi phục có thể rút cạn (drain). Các kế hoạch lịch sử không có sự chấp thuận sao lưu đã xem xét vẫn có thể đọc được nhưng không thể kích hoạt; hãy chuẩn bị một kế hoạch mới cho giao thức hiện tại.

### Hoàn tác một node đã được chấp nhận {#reverse-an-accepted-node}

Hoàn tác một đích lành mạnh đã được chấp nhận thành công bằng một ID kế hoạch mới. Chỉ định chính xác một node và sử dụng commit nguồn đầy đủ trước đó của nó. Runtime được giữ lại của nó đã được cài đặt sẵn, vì vậy hãy bỏ qua `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Kiểm tra dữ liệu JSON trước khi áp dụng. Xác nhận có đúng một đích ở trạng thái sẵn sàng, đồng thời danh tính chủ sở hữu và PID không thay đổi. Trường `previous` phải khớp với runtime đã được chấp nhận. Trường `candidate` phải khớp với mã SHA-256 đầy đủ được lưu cho node đó trong biên nhận triển khai xuôi. Dữ liệu JSON hiển thị đầy đủ các mã băm.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Nếu mức độ sẵn sàng bị suy giảm, hãy dừng các bản cập nhật tiếp theo và kiểm tra lựa chọn hiện tại, chủ sở hữu cũng như danh mục ứng dụng. Hãy đối soát biên nhận chưa chắc chắn trước. Quá trình đối soát chỉ quan sát kết quả chứ không đảo ngược nó. Một kế hoạch hoàn tác bị từ chối đòi hỏi phải có quy trình khôi phục cô lập (fenced recovery) được xem xét riêng.

### Theo dõi một lô hoặc khôi phục quá trình bàn giao bị gián đoạn {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Quá trình lập kế hoạch trả về một ID trong khi việc kiểm chuẩn vẫn tiếp tục. Với `--apply`, CLI sẽ chờ kiểm chuẩn hoàn tất trước khi gửi danh tính đã xem xét. Dùng `--json` cho tự động hóa và `--request-id <uuid>` khi bên gọi cần lập kế hoạch có tính bất biến (idempotent). Cùng một ID sẽ ràng buộc commit được yêu cầu, tập node được chọn và tùy chọn staging. Đóng client sau khi gửi yêu cầu vẫn giữ lại công việc đã được chấp nhận trên bộ điều khiển.

Khi kích hoạt thất bại, bộ điều khiển ngừng điều phối các node tiếp theo và ghi lại kết quả quan sát được. Trước khi điều phối, việc từ chối sẽ giữ nguyên phiên bản hiện hành tại chỗ. Một đích ở trạng thái `failed` có thể phản ánh runtime gốc, PID và bản sửa đổi lựa chọn không thay đổi. Một đích ở trạng thái `rolled-back` đòi hỏi phải có bằng chứng về việc kích hoạt đã diễn ra và sau đó quay trở lại runtime trước đó đã ghim. Chỉ nhìn thấy artifact trước đó không chứng minh được rằng quá trình khôi phục đã diễn ra.

Một ứng viên đã được xác nhận nhưng kiểm tra mức độ sẵn sàng thất bại có thể được bàn giao ngược lại khi guardian vẫn xác minh được quyền sở hữu. Các node thành công trước đó vẫn giữ nguyên phiên bản đã được chấp nhận của chúng. Do đó, một lô có thể ở trạng thái `failed` trong khi một đích trước đó ở trạng thái `succeeded` và các đích sau đó chưa từng được điều phối. CLI và Console lưu giữ các kết quả theo từng đích này, bao gồm cả kết quả đối soát có thẩm quyền trong thời gian chưa thể đọc lại trạng thái kế tiếp.

Một biên nhận `uncertain` sau khi điều phối sẽ chặn mọi đợt triển khai mới cho đến khi quá trình đối soát kiểm tra bằng chứng trực tiếp. Quá trình đối soát quan sát node mà không phát lại quá trình bàn giao hoặc sửa chữa một ứng dụng không lành mạnh. Nếu không thể chứng minh danh tính, tác vụ vẫn giữ trạng thái chưa chắc chắn. Sau khi xem xét kết quả cuối cùng, hãy tạo một kế hoạch mới cho bất kỳ node nào còn lại.

Các cụm đa bộ điều khiển có bầu chọn (elected multi-controller) đòi hỏi cơ chế cô lập phía bên nhận giữa các leader; quy trình làm việc này từ chối điều phối trong cấu hình đó. Việc nâng cấp chủ sở hữu thực thi, thay đổi phiên bản Node hoặc áp dụng thay đổi schema đều đòi hỏi một quá trình chuyển đổi được kiểm chuẩn riêng biệt. Container Console cục bộ tuân theo quy trình phát hành của bộ điều khiển tương ứng.

### Bảo toàn tệp đơn vị dịch vụ (service unit file) {#service-unit-file-preservation}

Quá trình khôi phục systemd bảo toàn chủ sở hữu và các bit quyền của tệp dịch vụ đã được xem xét, kể cả dưới một umask tiến trình hạn chế. Nó ghi ra một tệp thông thường tạm thời độc quyền, xả bộ đệm (flush), kiểm tra lại danh tính và nội dung gốc, rồi thay thế tệp một cách nguyên tử và xả bộ đệm thư mục chứa nó. Nếu có symlink tại một trong hai đường dẫn hoặc có thay đổi đồng thời, quá trình thay thế sẽ bị từ chối thay vì đi theo liên kết đó.
