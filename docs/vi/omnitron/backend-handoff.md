---
id: "vi/omnitron/backend-handoff"
slug: "/vi/docs/omnitron/backend-handoff"
title: "Thay thế backend"
description: "Thay thế mặt phẳng điều khiển trong khi tiến trình chủ thường trú vẫn giữ các tiến trình ứng dụng."
locale: "vi"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "d0d6e784b5537060"
---

# Thay thế backend {#backend-replacement}

Thực thi thường trú tách backend khỏi tiến trình sở hữu các ứng dụng. `omnitron backend upgrade` thay thế backend trong khi tiến trình chủ thường trú vẫn giữ nguyên PID ứng dụng, các pool, tuyến cấu trúc liên kết cục bộ, watcher và cơ chế thu thập log ra đĩa. Các yêu cầu từ CLI và Console sẽ tạm dừng trong quá trình thay thế rồi kết nối lại sau đó; đây không phải là tính khả dụng liên tục không gián đoạn của mặt phẳng điều khiển.

Thực thi thường trú là cơ chế tùy chọn bật trên POSIX. Cơ chế này hỗ trợ vận hành không qua trình quản lý dịch vụ và các dịch vụ OS tách biệt cho tiến trình chủ thực thi và guardian của backend. Bố cục một dịch vụ kế thừa sẽ bị từ chối: việc tách một tiến trình con không thiết lập quyền sở hữu dịch vụ độc lập. Việc thay thế tiến trình chủ hoặc runtime Node của nó vẫn yêu cầu một cửa sổ bảo trì ứng dụng.

Để có phần giới thiệu trực quan về tiến trình chủ, guardian, cấu trúc liên kết nút và các thuật ngữ Console, hãy bắt đầu với [hướng dẫn kiến trúc](./architecture.md).

## Chọn cơ chế cập nhật {#choose-the-update-mechanism}

| Mục đích | Điểm vào | Phạm vi giới hạn |
| --- | --- | --- |
| Cập nhật giám sát cục bộ, Console và các stack đã ghi nhận | `runtime update prepare` / `apply` | Xem xét toàn bộ kế hoạch cục bộ và có thể khởi động lại các ứng dụng được liệt kê; xem [cập nhật runtime cục bộ](./cli.md#local-runtime-updates). |
| Thay thế backend thường trú cục bộ | `backend upgrade <sealed-dist>` thông qua trình giám sát cục bộ của nó | Giữ nguyên tiến trình chủ và các tiến trình ứng dụng. Fleet không thể tự cập nhật bộ điều khiển khởi tạo nó. |
| Thay thế các backend được quản lý từ xa | `fleet rollout` hoặc Console **Nodes → Managed backend updates** | Sử dụng các bản build đóng kín và một biên nhận bền vững dùng chung trên cả CLI và Console. |
| Khởi tạo một guardian độc lập cũ hơn | `backend guardian prepare` gốc và `apply` đã được xem xét | Một cửa sổ tách biệt, đủ điều kiện trước khi dùng `kernelHandoff@1`. Giữ lại backend và tiến trình chủ đã chọn. |
| Thay thế gói workspace của một máy chủ gắn kết | `fleet upgrade` hoặc Console **Advanced · workspace source bundle upgrades** | Sử dụng hợp đồng máy chủ/ứng dụng kế thừa và có thể khởi động lại các ứng dụng. Các máy chủ được giám sát độc lập yêu cầu luồng backend được quản lý. |

Lần chuyển đổi đầu tiên từ một daemon gắn kết sang tiến trình chủ độc lập vẫn yêu cầu một cửa sổ bảo trì ứng dụng. Cả kế hoạch fleet lẫn bản cập nhật guardian đều không chuyển giao quyền sở hữu ứng dụng sang một tiến trình chủ mới.

Đối với bản cập nhật runtime cục bộ, tình trạng sức khỏe của từng ứng dụng được `prepare` ghi nhận sẽ đóng vai trò mức sàn chấp nhận xuyên suốt `apply` đến bước nghiệm thu cuối cùng. Khi kiểm tra lại mà thấy tình trạng sức khỏe kém đi, bản cập nhật sẽ bị từ chối trước khi tiếp nhận hoặc thay đổi tiến trình, đồng thời giữ nguyên kế hoạch đã xem xét. Riêng việc sức khỏe cải thiện hơn không làm thay đổi mã băm xem xét. Các bước kiểm tra thế hệ, cấu hình, vai trò runtime và hạ tầng vẫn được áp dụng; việc xoay vòng worker vẫn có thể làm mất hiệu lực thế hệ hoặc danh mục đã xem xét.

Bước nghiệm thu cuối cùng bao quát tất cả các vai trò, mức độ sẵn sàng của ứng dụng, các theo dõi mã nguồn, các lượt khởi chạy được giữ lại, Console và hạ tầng gốc trong cùng một thời hạn quan sát duy nhất. Trạng thái sẵn sàng khởi động tạm thời khác với xung đột quyền sở hữu và kết quả không xác định. Một lượt quan sát bị quá hạn hoặc thất lạc sẽ giữ nguyên biên nhận chưa xác nhận; hãy dùng `runtime update reconcile <digest>` để chấp nhận một ứng viên đang phục vụ đã được quan sát đầy đủ mà không cần khởi động lại lần nữa. Xem [cập nhật runtime cục bộ](./cli.md#local-runtime-updates) để biết quyết định khôi phục và các lệnh liên quan.

Quá trình cài đặt dịch vụ gốc trả về kết quả trước khi backend RPC sẵn sàng. Trong quá trình quan sát khởi động đã xem xét, đầu ra JSON của `status` báo `DAEMON_UNAVAILABLE` cùng trạng thái vắng mặt có cấu trúc (`stopped`, `stale`, `silent`, hoặc `unknown`). Ba trạng thái đầu tiên tiếp tục ở trạng thái chờ trong phạm vi thời hạn dùng chung; các lỗi truyền tải không xác định và danh tính xung đột sẽ dừng quá trình nghiệm thu. Việc thiếu RPC không bao giờ được coi là thành công hay là quyền cho phép khởi chạy một tiến trình chủ khác.

Trên nhánh `main` hiện tại, quá trình khởi động nguội tự đảm nhiệm việc tạo Console thông qua cùng dịch vụ vòng đời như các lệnh CLI tường minh. Kế hoạch đã xem xét chọn Console đích cho bản cập nhật và đúng phiên bản Console trước đó cho quá trình khôi phục, kể cả khi backend khôi phục tạm thời mang phiên bản khác. Console đã bị tắt trước đó vẫn giữ nguyên trạng thái tắt. Bản cập nhật runtime chỉ quan sát kết quả này thay vì khởi chạy một lệnh `webapp start` cạnh tranh. Các lần chuyển giao backend nóng giữ lại Console đang phục vụ. Khi quá trình khôi phục cần tài nguyên Console từ một bản phát hành khác, trình khởi động nguội phải công bố `coldConsoleProtocol: 1`. Quá trình khôi phục xác minh năng lực đó và artifact Console được giữ lại trước khi dừng ứng viên; một trình khởi động cũ không hỗ trợ sẽ giữ nguyên biên nhận và các tiến trình để phục vụ việc kiểm tra.

Quá trình khôi phục cũng phải hoạt động được khi backend chưa từng sẵn sàng. `xec update local-stage` build và cài đặt một CLI sửa chữa đóng kín mà không chọn kích hoạt nó hay yêu cầu có backend đang phục vụ. CLI này có thể khôi phục một biên nhận chính xác cũ hơn mà không cần kích hoạt runtime của chính nó. Trên macOS, một nhánh khôi phục hẹp sẽ xác minh độc lập một tiến trình chủ ứng viên trống, nhàn rỗi, chưa có bên nhận quyền sở hữu, guardian của nó, artifact đã chọn và bằng chứng tiến trình gốc. Nó ghi nhận tiến trình chủ sắp rút lui đó trước khi dừng các dịch vụ của tiến trình ấy, rồi sử dụng phương án khôi phục của kế hoạch ban đầu. Một backend, ứng dụng, worker còn sống, thao tác đang chờ hoặc danh tính tiến trình không xác định sẽ từ chối nhánh này. Biên nhận không bao giờ được chỉnh sửa thủ công, và các bước kiểm tra khôi phục backend đang phục vụ thông thường vẫn được áp dụng.

Việc tiếp nhận sao lưu cho cập nhật cục bộ tuân theo biên nhận gốc bền vững xuyên suốt quá trình thay thế và khôi phục backend. Các lịch trình tiếp tục chạy sau khi biên nhận kết thúc được lưu bền vững, mà không cần thông báo giải phóng riêng. Các thao tác sao lưu không xác định kết quả vẫn giữ nguyên quyền chiếm dụng tài nguyên của chúng; một bản cập nhật runtime đã hoàn tất không tự giải quyết các thao tác đó.

Hãy xác minh rằng công cụ cập nhật đang thực thi có triển khai hợp đồng này và kiểm tra các vai trò runtime được quan sát độc lập; chỉ riêng việc chuẩn bị hoặc cài đặt một artifact không làm kích hoạt nó.

## Tương thích của tiến trình chủ {#owner-compatibility}

Một khung bao RPC tương thích không đồng nghĩa với hành vi vòng đời tương thích. Một backend đóng kín khai báo các hợp đồng tiến trình chủ mà nó yêu cầu; tiến trình chủ công bố các hợp đồng mà nó triển khai. Hợp đồng `stackControl@1` hiện tại bao gồm ý định stack bền vững, các rào chắn tiếp nhận và xác nhận chấm dứt tiến trình. Thao tác dừng stack và tiếp nhận khởi chạy bao phủ cùng một tiền tố stack hoàn chỉnh, bao gồm cả các ứng dụng được giữ lại có tên lồng nhau kế thừa. Theo dõi và khôi phục không thể khởi động lại một ứng dụng như vậy khi stack cha của nó đang bị dựng rào chắn.

Hợp đồng tiến trình chủ tùy chọn `executionScopes@1` tái sử dụng cơ chế bền vững đó cho `{ project, stack, application? }`. Các thao tác Netron nội bộ `inspectExecution`, `stopExecution` và `enableExecution` ràng buộc một lệnh dừng ứng dụng với thế hệ khởi chạy và phiên bản stack cha của nó. Một rào chắn con vẫn tồn tại sau khi tiến trình chủ khởi động lại; việc kích hoạt stack cha không thể xóa rào chắn này. Để tiếp tục chạy tiến trình con, cần có phiên bản ý định đã quan sát của nó. Quá trình khôi phục stack đã cài đặt sẽ từ chối một tiến trình con bị dựng rào chắn riêng trước khi khởi chạy bất kỳ tiến trình nào. Các tiến trình chủ cũ hơn sẽ bị từ chối trước khi thay đổi RPC hoặc trạng thái khôi phục.

Hợp đồng này là một nguyên thủy của tiến trình chủ. Thao tác `stop` công khai theo tên vẫn điều khiển quá trình thực thi hiện tại mà không ghi nhận rào chắn con bền vững này; không được dùng nó để đảm bảo loại trừ sau khi khôi phục lúc khởi động. Ngoài ra cũng chưa có bộ chọn nào trên Console hay CLI để chuyển đổi một ứng dụng giữa cây làm việc và một bản phát hành. Việc kích hoạt nó đòi hỏi một bước chuyển đổi tiến trình chủ, độc lập với bản cập nhật backend. Trước khi hạ cấp tiến trình chủ, hãy đối soát tường minh các rào chắn con: một tiến trình chủ kế thừa không hiểu được chúng.

Hợp đồng tùy chọn `stoppedStackReconciliation@1` cho phép một lệnh khởi động stack cục bộ tường minh đối soát toàn bộ đồ thị ứng dụng của một stack đã dừng, bất kể nguồn của nó là một bản phát hành đã chọn hay cấu hình phát triển đã đăng ký. Tiến trình chủ xác thực phiên bản cha hiện tại, mọi thế hệ được giữ lại và việc không còn handle tiến trình nào đang sống. Nó thu hồi các theo dõi mã nguồn lỗi thời và chỉ loại bỏ các đăng ký không có mặt trong đồ thị đã chọn. Log, kho lưu trữ bản phát hành, hạ tầng và các stack khác vẫn được giữ nguyên vẹn. Thao tác dừng và đối soát dùng chung một ranh giới thực thi đang chạy; một lệnh khởi động song song không thể mở lại stack.

Bộ điều khiển ghi nhận lựa chọn bản phát hành SQLite hiện có phía sau rào chắn dừng bền vững. Nếu ghi thất bại, thất lạc phản hồi hoặc watcher gặp lỗi, stack sẽ tiếp tục bị dựng rào chắn để phục vụ kiểm tra và thử lại hoặc khôi phục tường minh. Cơ chế tự động khởi động/tiếp tục không bao giờ loại bỏ các đăng ký được giữ lại. Hợp đồng này là tùy chọn đối với việc chuyển giao backend; các tiến trình chủ cũ hơn tiếp tục hỗ trợ thành phần stack không đổi và từ chối thay đổi đồ thị trước khi bộ điều khiển thay đổi lựa chọn. Bản thân việc cập nhật tiến trình chủ vẫn cần một cửa sổ bảo trì ứng dụng. Xem [thay đổi các ứng dụng của stack cục bộ](./releases.md#changing-a-local-stacks-applications).

Hãy chạy **CLI của ứng viên** với `backend upgrade <sealed-dist> --check` trước khi lên kế hoạch kích hoạt. Lệnh này xác thực danh tính và các hợp đồng tiến trình chủ của thực thể đã chọn trước khi ủy quyền cho guardian hoặc rút tải backend. Bước kiểm tra chạy lại trước khi chuẩn bị chuyển giao, và ứng viên tự xác minh độc lập tiến trình chủ của mình trước khi tiếp quản quyền điều khiển. Một tiến trình chủ cũ hơn không có khai báo năng lực sẽ không thể đáp ứng yêu cầu mới. Việc lệch phiên bản cũng bị từ chối; số phiên bản lớn hơn không mặc nhiên được coi là tương thích ngược.

`backend status --json` xuất ra trường `execution.ownerCapabilities`. Nếu trường này vắng mặt nghĩa là backend không báo cáo các hợp đồng đó; nếu là một đối tượng rỗng nghĩa là tiến trình chủ của nó không công bố hợp đồng nào. `handoffSupported: true` mô tả cơ chế chuyển giao, chứ không phải khả năng tương thích với mọi backend trong tương lai. Nếu thiếu một hợp đồng bắt buộc, hãy giữ nguyên backend hiện tại đang chạy và chuẩn bị chuyển đổi tiến trình chủ có kiểm soát kèm theo danh mục ứng dụng, ngân sách thời gian sẵn sàng và phương án khôi phục. Không bao giờ vượt qua cơ chế từ chối bằng cách thay thế các tệp đang hoạt động hoặc sửa đổi năng lực được công bố.

Bước kiểm tra sơ bộ ứng viên có thời hạn 30 giây. Các lỗi xảy ra sẽ lưu giữ mã `BACKEND_PREFLIGHT_*` có cấu trúc kèm theo mã băm runtime, PID tiến trình con, thời gian đã trôi qua, giai đoạn tải được báo cáo gần nhất, trạng thái thoát và stderr giới hạn dung lượng. JSON của CLI giữ nguyên chi tiết lỗi tương tự được truyền qua Netron. Thông điệp tiến độ tải chỉ mang tính chẩn đoán: việc tiếp nhận vẫn yêu cầu một phản hồi giao thức thành công. Một lỗi quá hạn với giai đoạn `not-reported` có nghĩa là không nhận được tiến độ hợp lệ nào; nó không xác định một nguyên nhân cụ thể nào hay biện minh cho việc kích hoạt ứng viên.

Một bản cập nhật nóng yêu cầu `backendHandoffReviewProtocol: 1` trên backend đang phục vụ và guardian của nó. `--check --json` trả về một thông tin tiếp nhận chỉ đọc chứa danh tính bộ điều khiển, mã băm cấu hình hiệu lực và các lần thử sao lưu chính xác. Nó có thể kiểm tra một bản sao lưu đã biết thuộc quyền sở hữu trong khi quá trình khôi phục đang ở trạng thái `pending`; nó không phát hành chứng chỉ sẵn sàng, không hủy tác vụ hay cho phép rút lui. Các kết quả không xác định, thao tác khôi phục và thao tác từ bên ngoài vẫn chặn bước xem xét này.

Một lệnh `backend upgrade` độc lập là thao tác tức thời: nó lấy một lượt tiếp nhận mới ngay trong lần gọi đó. Lệnh `--check` chạy riêng chỉ là bước kiểm tra, không phải phê duyệt được lưu lại. Các kế hoạch fleet và local-sync giữ lại thông tin tiếp nhận đã xem xét xuyên suốt các lần gọi.

Việc áp dụng thông tin tiếp nhận sử dụng cơ chế kiểm tra phiên bản so-sánh-và-gán (compare-and-set) trong nhật ký thao tác sao lưu. Một lần thử đã xem xét và hoàn tất sẽ được quan sát mà không cần chạy lại. Một lần thử mới hoặc phiên bản đang hoạt động bị thay đổi sẽ yêu cầu lập kế hoạch mới. Sau khi rút tải, bộ điều khiển đóng băng điểm kiểm tra của mình và đối chiếu sổ đăng ký, các định nghĩa hiệu lực, các khai báo hạ tầng đã phân giải cùng ID gốc, môi trường thực thi, quyền cấp từ tiến trình chủ và danh mục ứng dụng với bản xem xét.
Ứng viên kiểm tra hạ tầng gốc dựa trên đúng điểm kiểm tra đã đóng băng đó trước khi rút lui. Một xác nhận chuẩn bị bị thất lạc sẽ không được thử lại: hãy kiểm tra phiếu gốc và điểm kiểm tra trước khi tiếp tục.

## Quá trình chuyển đổi đầu tiên {#first-transition}

Chạy `omnitron backend status --json` trước khi lên kế hoạch cập nhật. `mode: coupled` có nghĩa là backend sở hữu trực tiếp các worker của nó. Các fork và thread đang chạy này không thể được chuyển sang tiến trình cha khác nếu không thay đổi vòng đời của chúng. **Quá trình chuyển đổi đầu tiên yêu cầu một lần khởi động lại ứng dụng có kiểm soát.** Lệnh nâng cấp sẽ từ chối daemon kế thừa trước khi rút tải (drain) hoặc dừng bất kỳ thành phần nào.

Trong khung thời gian bảo trì đã được phê duyệt, hãy giữ nguyên cấu hình hiện tại, các đăng ký dự án, danh mục đang chạy và bản dựng trước đó. Gộp cấu hình sau vào cấu hình daemon hiện có; không thay thế các thiết lập xác thực hoặc quyền truy cập của nó:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Thư mục phải thuộc về người dùng daemon, có quyền `0700` và đủ ngắn cho các đường dẫn Unix socket (socket dài nhất được tạo ra phải nằm gọn trong 100 byte). Các checkpoint và socket sử dụng quyền `0600`. Cấu hình phải có thể tuần tự hóa; các hook thực thi phải nằm trong các module khởi tạo (bootstrap) của ứng dụng.

Bắt đầu từ một artifact backend đã niêm phong (sealed) và xác minh tình trạng hoạt động (health), trạng thái sẵn sàng (readiness), các PID con, thành viên pool và tính toàn vẹn runtime đã đăng ký của ứng dụng. Các worker khởi tạo ứng dụng sử dụng Omnitron adapter và thực thể Titan đã được cài đặt của ứng dụng, bảo toàn danh tính DI độc lập với cây phụ thuộc của backend. Adapter không tương thích hoặc bị thiếu sẽ bị từ chối kèm thông báo lỗi rõ ràng.

## Dựng và niêm phong {#build-and-seal}

Thực hiện dựng và kiểm thử trong một bản checkout hoặc thư mục staging riêng biệt. Tuyệt đối không dựng lại các gói phụ thuộc bên dưới một ứng dụng đang chạy. Cây mã nguồn phải sạch và backend phải chứa tệp `BUILD.json` hợp lệ.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Trình đóng băng (freezer) sao chép tập phụ thuộc runtime đã cài đặt và tệp thực thi Node hiện tại vào một cây thư mục mới thuộc sở hữu của tài khoản thực thể, ghi lại các liên kết gói bên trong artifact và lưu mã băm của các tệp vào `RUNTIME.json`. Nó không chạy script cài đặt, không nâng cấp gói hay thực hiện thao tác mạng nào. Các tham số tùy chọn `package=compiled-package-directory` chọn các gói workspace đã dựng một cách tường minh; phiên bản của chúng phải khớp với đồ thị phụ thuộc đã cài đặt. Hãy giữ lại artifact đã niêm phong hiện tại để phục vụ khôi phục (rollback). Nếu gói bao gồm Console, kết quả đầu ra hoàn chỉnh của nó phải có mặt tại `webapp/dist/index.html`; một thư mục `webapp` không đầy đủ sẽ bị từ chối. Các gói headless bỏ qua thư mục này. Hãy đưa frontend vào trước khi niêm phong thay vì chỉnh sửa một artifact đã cài đặt.

Sử dụng tệp thực thi Node và CLI của chính artifact đó khi khởi chạy bản phát hành tương ứng:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Cài đặt cố định và khởi động nguội {#permanent-installation-and-cold-start}

`backend upgrade` cài đặt cả bản ứng viên (candidate) và bản khôi phục (rollback) vào kho lưu trữ cố định của thực thể trước khi rút tải backend. Mỗi thư mục được định danh bằng mã SHA-256 đầy đủ bên dưới `$OMNITRON_HOME/runtime/releases/`. Việc sao chép không bao giờ di chuyển hoặc ghi đè một bản phát hành đang chạy. Tệp thực thi Node, backend và tập phụ thuộc đã sao chép được xác thực lại trước khi công bố và thực thi; một thư mục đã tồn tại với nội dung khác sẽ bị từ chối.

Bộ chọn khởi động được lưu trữ theo giao dịch trong `runtime/state.db`, sử dụng kho trạng thái daemon hiện có với độ bền vững đầy đủ của SQLite. Nó ghi lại bản phát hành hiện tại, bản phát hành trước đó, phiên bản của bộ chọn (selector revision) và một bản phát hành launcher được ghim riêng. Một khóa thuê cài đặt độc quyền (exclusive installation lease) ngăn chặn nhiều tiến trình nâng cấp hoặc chọn bản phát hành chạy đồng thời; khóa thuê của một trình cài đặt đã chết có thể được khôi phục. Khởi động nguội dùng chung khóa thuê đó cho đến khi daemon khởi tạo xong, loại bỏ điều kiện tranh chấp giữa việc chọn phiên bản và tệp PID.

Sau lần nâng cấp thành công đầu tiên, hãy sử dụng điểm vào ổn định:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Đối với một `OMNITRON_HOME` khác, launcher nằm trong thư mục `runtime/bin` của thực thể đó và giữ nguyên đường dẫn thực thể. Nó đi theo bản phát hành đã chọn và sử dụng Node riêng của bản phát hành đó. Các luồng khởi động chạy nền (detached) và chạy trực tiếp (foreground) thông thường cũng tuân theo bộ chọn. Một artifact đã chọn bị thiếu, bị sửa đổi hoặc không tương thích sẽ gây ra lỗi, tuyệt đối không tự động quay về dùng mã nguồn checkout.

Khởi động trực tiếp (foreground) giải phóng khóa thuê cài đặt sau khi khởi tạo trong khi vẫn giữ tiến trình daemon chạy. Một launcher chuyển tiếp đến runtime đã chọn sẽ chờ tiến trình đó và bảo toàn mã thoát của nó. Bộ kiểm chuẩn CLI gốc bao gồm khởi động chạy nền, khởi động trực tiếp đã cài đặt và chuyển tiếp từ một runtime khác, kể cả tắt qua RPC và gọi lặp lại đối với một daemon đang chạy sẵn.

Để chuẩn bị một bản cài đặt trong khi backend và execution owner đang dừng:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` chỉ sao chép và xác minh. `select` từ chối backend hoặc owner đang chạy, một quá trình kích hoạt chưa hoàn tất và một chuyển đổi migration không tương thích. Hãy dùng `upgrade` cho một bản cài đặt thường trú đang chạy. Việc chọn một bản phát hành không phát lại (replay) checkpoint bàn giao cũ: một lần khởi động nguội bình thường sẽ đọc sổ đăng ký dự án và cấu hình hiện tại. Một owner đang sống cùng các ứng dụng hiện có vẫn đòi hỏi quá trình khôi phục đã được xác thực thay vì đối soát lúc khởi động.

Ý định kích hoạt được lưu bền vững trước khi ngừng hoạt động tiến trình cũ; bộ chọn chỉ commit sau khi vượt qua các bước kiểm tra trạng thái sẵn sàng công khai và danh tính ứng dụng. Nếu điều phối viên chết hoặc việc công bố thất bại, quá trình kích hoạt chưa hoàn tất sẽ chặn khởi động nguội. `backend recover` có thể xác minh và xác nhận một bản kế nhiệm đã sẵn sàng mà không cần khởi chạy bộ điều khiển thứ hai; nếu không, nó sẽ khôi phục bản rollback đã xác minh sau khi chứng minh rằng backend vắng mặt và danh mục của owner không thay đổi. Các công cụ chẩn đoán và khôi phục quản trị vẫn có thể truy cập thông qua launcher ổn định trong trạng thái này. Sau khi kích hoạt thành công, bản phát hành quản lý đã được chứng minh sẽ trở thành điểm khởi tạo khôi phục; một bản ứng viên thất bại không thể thay thế nó. Một lần rollback về bản cũ hơn sau đó vẫn giữ lại bản phát hành quản lý có đủ năng lực đó.

`execution/active-backend.json` vẫn là biên nhận chẩn đoán. Cơ sở dữ liệu cài đặt mới là bộ chọn khởi động. Không có cơ chế xóa bản phát hành tự động: hãy giữ lại các bản phát hành đã chọn, rollback và launcher, cùng mọi artifact vẫn đang được một owner hoặc ứng dụng sử dụng. Đặc biệt, việc cài đặt một backend cố định không di dời một owner đang chạy sẵn khỏi artifact ban đầu của nó.

## Thay thế backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` xác thực cả artifact ứng viên và rollback mà không rút tải các yêu cầu. Quá trình kích hoạt lặp lại việc xác thực trước khi ngừng tiến trình cũ. Các tệp migration cơ sở dữ liệu bị thay đổi sẽ bị từ chối theo mặc định. Một bản mở rộng schema chính tương thích đòi hỏi kế hoạch riêng biệt, chính xác được mô tả bên dưới. Một lần thay thế cũng kiểm tra nhật ký migration hiện có thông qua Kysera runner dùng chung của Omnitron trước khi mở luồng tiếp nhận công khai (public ingress). Các migration đang chờ xử lý, đã thay đổi hoặc chưa được phê duyệt sẽ khiến trạng thái sẵn sàng bị từ chối; kiểm tra này không bao giờ tạo lịch sử hay áp dụng migration. Các bản ghi cũ không có checksum vẫn ở trạng thái chưa được xác minh rõ ràng bởi `omnitron migrate verify --daemon`. Việc áp dụng một migration riêng lẻ không bỏ qua bước kiểm tra tính tương thích của artifact.

Quá trình thay thế diễn ra qua các ranh giới sau:

1. Từ chối các phiên SSH đang hoạt động, truyền tệp, pipeline và dựng bản phát hành. Rút tải các lệnh gọi RPC, thao tác thuộc tính, tác vụ Netron và quá trình đối soát hạ tầng đã tiếp nhận cho đến khi chúng hoàn tất phản hồi.
2. Xác minh và cài đặt các artifact ứng viên/rollback; xác thực danh tính và thông số kỹ thuật container gốc. Ghi lại quyền sở hữu dự án, thời gian chờ thử lại (retry backoff), cấu hình giám sát và danh tính ứng dụng vào một checkpoint riêng tư.
3. Tạm dừng thu thập metric và đánh giá cảnh báo. Hoàn tất việc thu thập mọi mẫu dữ liệu con đã yêu cầu và lưu bền vững lô dữ liệu đã chấp nhận. Chờ các tác vụ cảnh báo đang chạy dở ổn định xong. Khi các bước này thành công, ghi lại quyền cấp phát (grant) cho bộ điều khiển mới trước khi cho phép thao tác ghi thay đổi đầu tiên của nó. Owner kiểm tra epoch trên các lượt ghi và xác nhận.
4. Chỉ ngừng hoạt động các dịch vụ backend. Owner vẫn tiếp tục chạy các ứng dụng và thu thập log.
5. Khởi chạy bản ứng viên và tiếp quản hạ tầng hiện có. Mở RPC công khai và tiếp tục thu thập metric ngay khi bản ứng viên sẵn sàng.
6. Xác minh trạng thái sẵn sàng công khai, danh tính owner, epoch, PID ứng dụng, thời gian khởi động và số lần khởi động lại. Chỉ khi đó mới hoàn tất việc ngừng hoạt động tiến trình cũ.

**Nếu quá trình bàn giao hết thời gian chờ trước khi ngừng hoạt động tiến trình cũ.** Backend đang phục vụ sẽ tiếp tục thu thập metric.
Kiểm tra `omnitron --json backend installation` để xem có quá trình kích hoạt nào chưa hoàn tất hay không và
`omnitron --json status` để xem thế hệ của owner và ứng dụng.
`omnitron --json metrics` hiển thị lần ghi đã commit cuối cùng, các mẫu đang nằm trong hàng đợi và
số lượng đã bị loại bỏ trong tiến trình này.

Một backend đang phục vụ được dựng từ `0f4b697b` hoặc bản kế nhiệm sẽ báo cáo những gì nó đang
chờ tại mốc thời hạn 30 giây. Ví dụ: `child metric sampling` xác định một lượt lấy dữ liệu
chưa hoàn tất, `metric storage flush` xác định quá trình lưu bền vững và
`writing the firing delivery receipt` xác định một lượt ghi cơ sở dữ liệu sau khi một cảnh báo
được gửi đi. `pendingSamples` và `writing` hiển thị hàng đợi metric tại thời điểm đó.
Quá trình lưu metric có thể hoàn tất trong khi thông báo vẫn đang được chuyển đi.
Các bản dựng cũ hơn chỉ báo cáo một lỗi hết thời gian metric duy nhất cho tất cả các lượt chờ này.

Một pool có thể thay thế một worker sau khi bàn giao theo chính sách tái chế thông thường của nó. Hãy so sánh danh mục được ghi nhận tại thời điểm chuyển giao trước tiên. Đối với sự thay đổi PID xảy ra sau đó, hãy đối chiếu ID của worker trong log của owner với lý do tái chế của nó (ví dụ: `max_lifetime`) và mã thoát của nó.

Một bản ứng viên thất bại sẽ bị dừng và artifact trước đó được khởi chạy dưới một epoch mới. Quá trình rollback không tái sử dụng quyền cấp phát cũ. Việc không chứng minh được danh tính hoặc sự bảo toàn danh mục sẽ dừng quá trình khôi phục tự động thay vì đoán xem nên tắt hay khởi chạy lại tiến trình nào.

Một dịch vụ bị lỗi trước khi tạo container có thể chuyển giao trạng thái lỗi của nó khi việc kiểm tra Docker gốc xác nhận rằng container không tồn tại. Checkpoint gắn kết sự vắng mặt đó một cách tách biệt với dịch vụ mong muốn và lỗi của nó; bản ứng viên sẽ xác minh lại điều này và bảo toàn trạng thái lỗi. Một Docker daemon không khả dụng không phải là bằng chứng về sự vắng mặt. Một container từng được quan sát nhưng bị thiếu, danh tính/thông số kỹ thuật container bị thay đổi hoặc checkpoint cũ không có bằng chứng này vẫn sẽ bị từ chối chuyển giao. Quá trình bàn giao không sửa chữa hạ tầng hay biến một dịch vụ lỗi thành khỏe mạnh.

### Xác minh biên nhận mount trước đó {#historical-mounts}

Một số backend cũ hơn đã ghi nhận các mount theo thứ tự do Docker trả về.
Trong quá trình bàn giao, bản ứng viên kiểm tra từng container được giữ lại một lần. Nếu
phép so sánh chuẩn hóa (canonical) cho kết quả khác, bản ứng viên có thể so sánh toàn bộ
biên nhận trước đó với cùng các quan sát theo đúng thứ tự ban đầu của chúng.
Nó không thể trộn lẫn các định dạng so sánh giữa các dịch vụ hoặc thử các thứ tự thay thế khác.

Sau khi khớp, trình giám sát sử dụng các phép so sánh chuẩn hóa. Nó giữ lại phê duyệt
ban đầu để phục vụ khôi phục và kiểm tra lại các tài nguyên khi quay trở lại. Nếu thiếu
bằng chứng bắt buộc, quá trình bàn giao sẽ dừng lại. Một tệp gateway đã thay đổi cần có một
[bản cập nhật cấu hình đã được xem xét](./releases.md#prepare-gateway) riêng biệt. Bản thân một container
đang chạy không thể tự chứng minh cấu hình nào đã được các worker của nó nạp.

## Khôi phục sau sự cố backend {#recovery-after-a-backend-crash}

Một backend thường trú đã đóng kín duy trì một nhật ký khôi phục riêng bên cạnh socket của owner, tại `execution/recovery.db`. Nó tái sử dụng kho lưu trữ SQLite của daemon với `synchronous=FULL`. Trước khi thay đổi dữ liệu sổ sách về quyền sở hữu, nó vô hiệu hóa bền vững chứng chỉ trước đó; thao tác ghi thất bại sẽ từ chối biến đổi. Ảnh chụp nhanh cuối cùng vẫn khả dụng ở chế độ riêng tư để chẩn đoán nhưng không bao giờ được chấp nhận làm chứng chỉ khôi phục hiện tại.

Mỗi năm giây, một backend ở trạng thái yên tĩnh sẽ đọc dữ liệu sổ sách về owner, registry dự án và hạ tầng mà không xả cạn ingress, cấp phát container hay tạm dừng ứng dụng. Nó chỉ công bố một thế hệ ổn định không có biến đổi thực thi hoặc thao tác vòng đời nào chưa hoàn tất. Các phiên SSH, luồng truyền, pipeline và bản dựng đang hoạt động sẽ ngăn việc cấp chứng chỉ. Các ảnh chụp nhanh không đổi sẽ không bị ghi lại. `execution.recovery` báo cáo `pending`, `ready` hoặc `unavailable` kèm theo lý do; một thao tác đang chờ xử lý không phải là lỗi tình trạng hoạt động của ứng dụng.

Chạy `omnitron backend recover` không kèm checkpoint để khôi phục một backend gặp sự cố từ chứng chỉ hiện tại của nó. Lệnh này từ chối một controller đang chạy, một quá trình kích hoạt chưa hoàn tất, một artifact được chọn chưa xác minh hoặc khác biệt, một registry dự án đã bị thay đổi từ bên ngoài, một quyền cấp owner/controller đã thay đổi hoặc bất kỳ sai khác nào trong danh mục ứng dụng đã ghi nhận. Việc tiếp nhận hạ tầng kiểm tra các thông số kỹ thuật thực tế của container trước khi sẵn sàng công khai. Quá trình khôi phục lấy một quyền cấp có hàng rào bảo vệ mới và sử dụng cùng lộ trình thay thế đã được xác thực như một bản cập nhật có kế hoạch; nó không bao giờ phát lại quá trình khởi động ứng dụng hoặc các migration.

Sự cố xảy ra trong quá trình biến đổi có thể khiến việc khôi phục không có chứng chỉ. Danh mục tiến trình bị thay đổi, bao gồm cả việc ứng dụng khởi động lại sau khi cấp chứng chỉ, cũng đòi hỏi phải đối soát thay vì tự động tiếp nhận. Hãy sử dụng lý do được báo cáo và nhật ký riêng để điều tra; đừng dừng một owner đang chạy chỉ để phép kiểm tra vượt qua. Nếu bản thân quá trình khôi phục bị gián đoạn sau khi chuẩn bị quyền cấp của nó, bản cài đặt runtime sẽ ghi lại checkpoint bàn giao tường minh cho `omnitron backend recover /absolute/private/handoff-ID.json`.

Bản thân nhật ký không tự cài đặt trình giám sát của hệ điều hành hay cam kết khôi phục sau sự cố của owner hoặc máy chủ. Chế độ không được quản lý vẫn cần người vận hành hoặc controller bên ngoài gọi lệnh khôi phục sau khi chứng minh backend đã ngừng hoạt động.

## Giám sát hệ điều hành độc lập {#independent-os-supervision}

Với `executionHost.enabled`, lệnh `omnitron service install --prepare` ghi một kế hoạch có thể xem xét trước vào `runtime/supervision-plan` mà không dừng tiến trình hay tải các dịch vụ hệ điều hành. Kế hoạch này chứa cấu hình runtime riêng tư và định nghĩa của cả hai dịch vụ. Đối với một backend đang chạy, bước chuẩn bị yêu cầu chứng chỉ khôi phục hiện tại của nó và lấy môi trường từ tiến trình đó. Quá trình này chờ tối đa 15 giây cho một chứng chỉ đang chờ xử lý, đồng thời giải phóng quyền thuê cài đặt giữa các lần thử để bên phát hành có thể tiếp tục tiến trình. Mỗi lần thử đều lặp lại các bước kiểm tra tiếp nhận; chứng chỉ phải khớp với cả PID của backend hiện tại và runtime đã chọn. Khi hết thời gian chờ, hệ thống báo cáo lý do từ chối cụ thể và không xuất bản kế hoạch dở dang nào. Việc chờ đợi này không bao giờ dừng tiến trình hay bỏ qua bước xác thực khôi phục. Quá trình cài đặt giữ nguyên môi trường đã chuẩn bị xuyên suốt khoảng tạm dừng thay vì thay thế bằng các giá trị từ shell thực hiện cài đặt. Một owner đang hoạt động không được quản lý không thể thay đổi quyền sở hữu dịch vụ hệ điều hành tại chỗ: hãy hoàn tất việc tắt có kiểm soát ban đầu trước khi chạy `omnitron service install`. Quá trình cài đặt sẽ từ chối nếu backend hoặc owner đang chạy thay vì tự động dừng chúng.

Kế hoạch mặc định ghim cả hai vai trò vào runtime đã chọn. Để chuẩn bị một owner đã cài đặt khác, hãy dùng `omnitron service install --prepare --owner-runtime <sha256>`. Trình xác minh artifact thông thường sẽ kiểm tra các byte đã niêm phong, khả năng tương thích gốc và năng lực thực thi của nó đối chiếu với backend đã chọn. Kế hoạch ghi lại cả hai mã băm và kết xuất từng vai trò từ tệp thực thi riêng của vai trò đó; quá trình cài đặt yêu cầu cùng một mã băm của owner, mã băm của backend đã chọn và cùng phạm vi dịch vụ. Điều này cho phép một tổ hợp khôi phục đã được thẩm định rõ ràng mà không cần chỉnh sửa các tệp dịch vụ được tạo ra. Nó không khẳng định khả năng tương thích của ứng dụng hay lược đồ dữ liệu: hãy thẩm định riêng những yếu tố đó, bao gồm mọi giới hạn của tính năng theo dõi mã nguồn.

Sau khi dừng instance, hãy lặp lại lệnh `omnitron service install --prepare` để xem xét một owner đã cài đặt khác hoặc backend mới được chọn. Quá trình chuẩn bị xác thực cấu trúc của kế hoạch đã lưu, instance, thư mục thực thi, phạm vi dịch vụ và danh tính vai trò gốc. Nó sao chép chính xác môi trường riêng tư đã lưu, bao gồm cả các secret, ngay cả khi shell đang chạy chuẩn bị không có các biến tương ứng. Một bản ghi đã lưu không hợp lệ sẽ bị từ chối; quá trình chuẩn bị không thay thế nó bằng các giá trị mặc định của shell. Hãy xem xét kế hoạch mới trước khi cài đặt. Quá trình cài đặt vẫn sẽ từ chối các lựa chọn owner hoặc backend đã thay đổi cho đến khi một bước chuẩn bị tường minh ghi nhận các ràng buộc đó.

Quá trình chuẩn bị và cài đặt dùng chung khóa thao tác runtime. Quá trình cài đặt cũng yêu cầu các job launchd phải được gỡ tải, hoặc các unit systemd phải ở trạng thái không hoạt động và không có job nào đang xếp hàng, đồng thời kiểm tra lại bằng chứng tiến trình trước khi ghi các tệp đang hoạt động. Kết quả truy vấn hệ điều hành không xác định sẽ khiến việc cài đặt bị từ chối. Đối với một cửa sổ bảo trì owner theo kế hoạch, trước tiên cần đảm bảo có chứng chỉ khôi phục sẵn sàng, một guardian sẵn sàng không có thao tác nào đang chờ xử lý và lựa chọn runtime đã ổn định; một chứng chỉ có thể trở nên sẵn sàng trước khi quá trình bàn giao kết thúc.

Đối với một cửa sổ bảo trì owner, hãy xem xét và dừng từng stack ứng dụng bằng `stack stop <project> <stack> --keep-infrastructure --dry-run`, sau đó thực thi đúng chế độ đó kèm theo mã digest đã xem xét của nó. Thao tác này giữ lại cơ sở dữ liệu, bộ nhớ đệm, các container khác của stack, quyền sở hữu và các bản phát hành đã chọn, đồng thời vô hiệu hóa bền vững việc tiếp tục chạy ứng dụng và chặn các lần khởi động do watcher hoặc khôi phục kích hoạt. Hãy xác nhận tiến trình đã thoát và kiểm tra mọi biên nhận trên từng nút trước khi tắt các dịch vụ owner gốc. Không thay thế bằng lệnh dừng toàn bộ stack khi kế hoạch yêu cầu hạ tầng vẫn phải sẵn sàng. Chỉ riêng các container được giữ lại không chứng minh được tính an toàn khi khôi phục ứng dụng hoặc lược đồ dữ liệu; hãy thẩm định riêng các bản phát hành chính xác và khả năng khôi phục nghiệp vụ. Sau khi owner mới được xác minh, hãy khởi động tường minh các bản phát hành đã xem xét và kiểm tra tình trạng hoạt động của chúng. Việc khởi động lại backend hoặc owner không được âm thầm hủy bỏ trạng thái dừng bảo trì.

Owner chạy trong `dev.omnitron.owner` trên macOS hoặc `omnitron-owner.service` trên Linux. Dịch vụ daemon hiện có chạy một guardian, thực thể sở hữu tất cả các thế hệ backend. Nó sử dụng cùng các hàm thay thế và khôi phục có chứng chỉ như CLI. Các thao tác nâng cấp và khôi phục từ CLI được ủy quyền thông qua Unix socket riêng tư của nó, nhờ đó một tiến trình kế nhiệm được khởi chạy từ shell không thể thoát khỏi sự giám sát của hệ điều hành. Danh tính điều khiển riêng tư của backend đã chọn sẽ xác định thư mục gốc của instance trước khi tra cứu supervisor; một socket công khai tùy chỉnh không bao giờ bị chuyển hướng về instance mặc định của shell gọi lệnh. Quá trình khôi phục lấy thông tin instance từ checkpoint đã xác thực hoặc journal đã chứng nhận và kiểm tra thư mục thực thi của nó. Một guardian sẽ từ chối nâng cấp hoặc khôi phục của một instance khác. Không có endpoint HTTP công khai nào phơi bày socket này.

Một lần kiểm tra sức khỏe định kỳ của guardian không đại diện cho thao tác của người vận hành. Một lệnh có thể giữ chỗ tiếp nhận trong khi quá trình kiểm tra chỉ đọc đó hoàn tất, tối đa mười giây. Lệnh thứ hai, thao tác khôi phục chủ động hoặc tắt hệ thống sẽ bị từ chối. Cơ chế tiếp nhận lặp lại các bước kiểm tra cô lập trước khi bắt đầu công việc. Một lệnh đã quá thời gian chờ sẽ không bao giờ được thực thi sau đó, và `operationPending` bao gồm cả lệnh đã giữ chỗ. Bản sửa lỗi nằm trong guardian: chỉ thay thế backend không thể cập nhật hành vi tiếp nhận của một guardian cũ hơn.

Trước khi chấp nhận owner được quản lý, backend xác minh các PID chính của launchd/systemd gốc, tiến trình cha guardian của nó và, trên Linux, các cgroup riêng biệt giữa owner và backend. Chỉ riêng các cờ cấu hình hoặc biến môi trường không thể thiết lập sự cô lập. Các điểm vào dịch vụ xác minh artifact đã ghim trước khi import runtime. Các ứng viên backend vẫn nằm trong nhóm tiến trình của guardian; owner và các tiến trình ứng dụng vẫn nằm trong dịch vụ riêng của chúng.

Nếu một backend bị sập, guardian chỉ khôi phục nó từ một checkpoint đã chứng nhận hoặc một lần kích hoạt bị gián đoạn đã được ghi nhận. Nếu guardian bị sập, hệ điều hành sẽ khởi động lại nó và các kiểm tra quyền sở hữu tương tự được áp dụng. Các lần thử khôi phục sử dụng cơ chế lùi thời gian có giới hạn và giữ lại lý do khi không thể chứng minh trạng thái. Lệnh `omnitron service status` đọc thông tin chẩn đoán của guardian ngay cả khi backend không khả dụng; các tệp riêng tư `execution/supervisor.log`, `supervisor-state.json` và `backend-startup.log` cung cấp bằng chứng nền tảng. Một backend đang sống nhưng chưa được xác minh không bao giờ bị nhân bản hoặc bị tắt tự động.

Dịch vụ owner cố ý không tự khởi động lại sau khi gặp sự cố trong cùng một lần khởi động máy chủ. Một số ứng dụng kiểu cũ sử dụng các nhóm tiến trình riêng biệt, nên một owner mới không thể giả định rằng tất cả các tiến trình của bản tiền nhiệm đã biến mất. Một biên nhận bền vững giúp phân biệt giữa việc tắt sạch, một lần khởi động máy chủ mới và tình trạng quyền sở hữu không chắc chắn. Hãy đối soát các tiến trình còn sót lại trước khi khôi phục owner; chỉ thay đổi biên nhận không phải là đối soát. Lệnh `omnitron down` thông thường sẽ dừng cả hai dịch vụ và các ứng dụng, còn `omnitron up` sẽ khởi động lại chúng. Các lần hệ điều hành chỉ khởi động lại backend sẽ giữ nguyên các ứng dụng khi có sẵn một checkpoint đã chứng nhận.

Đối với phạm vi hệ thống, hãy chuẩn bị với tư cách tài khoản sở hữu instance không phải root bằng lệnh `omnitron service install --scope system --prepare`, sau đó nhờ quản trị viên cài đặt các tệp unit đã xem xét tại các đường dẫn được báo cáo. Các unit hệ thống chỉ định rõ tài khoản đó. Không chuẩn bị runtime ứng dụng bằng quyền root hoặc sao chép các secret vào các chỉ thị môi trường của unit. Bản ghi giám sát riêng tư lưu giữ các giá trị môi trường runtime cần thiết; các định nghĩa unit chỉ mang đường dẫn của instance.

### Di chuyển một nút Linux hiện có {#migrating-an-existing-linux-node}

Một daemon gắn kết trực tiếp sở hữu các tiến trình ứng dụng của nó. Lần chuyển đổi đầu tiên của nó sang các dịch vụ hệ thống độc lập đòi hỏi phải khởi động lại ứng dụng có kiểm soát. Những lần thay thế **backend** tiếp theo sẽ giữ nguyên owner, các PID ứng dụng và các liên kết phụ thuộc runtime. Bản thân việc thay thế owner vẫn yêu cầu một cửa sổ bảo trì.

Chuẩn bị một bản sao đã niêm phong sử dụng tệp thực thi Node và các gói phụ thuộc đã cài đặt của nút đó. Trước khi dừng bất cứ thứ gì, hãy xác thực các trình đọc khởi động ứng dụng, tình trạng vận hành, quyền của socket riêng tư, danh tính supervisor gốc và môi trường đã lưu của nút. Lưu lại cấu hình cũ, các định nghĩa unit, thông tin đăng ký dự án và các bản sao lưu SQLite trực tuyến; chuẩn bị các unit owner/backend mới cùng một quy trình khôi phục (rollback) cụ thể song song với bản cài đặt đang chạy.

Việc thay thế owner cũng yêu cầu các bước kiểm tra khôi phục nguội ứng dụng theo cả hai chiều. Hãy chạy quy trình tiếp nhận bản phát hành thông thường đối với các thông tin đăng ký dự án thực tế, đầu vào cấu hình và các gói lưu trữ đã chọn cho cả phiên bản ứng viên và phiên bản rollback. Một handle khởi chạy được giữ lại của ứng dụng đang chạy không chứng minh được rằng một owner mới có thể tải bản phát hành của nó sau khi các đầu vào đó thay đổi. Chỉ riêng các bước kiểm tra bàn giao backend thành công không đủ để thẩm định khả năng khôi phục đó. Hãy giải quyết sự sai lệch khai báo trước cửa sổ bảo trì; không bỏ qua bước xác minh digest trong quá trình khôi phục.

Các tiến trình con khởi động và các pool sử dụng `cwd` đã khai báo của ứng dụng, và quay về thư mục dự án của nó nếu không có. Các tệp bền vững thuộc về vị trí đó hoặc một thư mục dữ liệu được cấu hình tường minh, tuyệt đối không nằm trong runtime đã niêm phong của owner. Hãy xác thực ranh giới này bằng các tiến trình con thực tế; một mã băm gói không thay đổi không phải là lý do để bỏ qua các thao tác ghi bất thường vào cây runtime đã cài đặt.

Giữ nguyên tài khoản instance, thư mục home và các liên kết phụ thuộc ứng dụng hiện có. Việc chuyển một bản cài đặt cũ thuộc quyền sở hữu của root sang một tài khoản khác là một quá trình di chuyển riêng biệt: nó có thể ảnh hưởng đến các tệp ứng dụng, thông tin xác thực và quyền truy cập container. Luồng tự động `service install --prepare` vẫn tiếp tục yêu cầu tài khoản không phải root đối với các bản cài đặt hệ thống mới. Quá trình di chuyển một instance cũ thuộc sở hữu của root do quản trị viên xem xét phải giữ lại một cách tường minh danh tính đó và các đường dẫn điều khiển riêng tư; nó không cho phép chạy daemon thứ hai hoặc dùng chung socket.

Trong cửa sổ bảo trì đã được phê duyệt, hãy tắt tính năng theo dõi tệp, dừng các ứng dụng một cách nhẹ nhàng, xác minh các tiến trình của chúng đã thoát, rồi mới cho dừng hẳn daemon cũ. Bật chế độ thực thi thường trú, chọn runtime đã niêm phong và cài đặt hai dịch vụ được giám sát độc lập. Khởi động owner trước backend. Xác nhận danh sách ứng dụng ban đầu, tình trạng vận hành, chứng chỉ khôi phục sẵn sàng, các cgroup gốc tách biệt và khả năng chuyển giao log bền vững trước khi tiếp tục sang một nút khác.

Hãy lập kế hoạch riêng cho việc khởi động tiến trình và mức độ sẵn sàng nghiệp vụ. Một bộ xử lý luồng có thể đã trực tuyến trong khi vẫn đang tái tạo một cửa sổ quan sát hoàn chỉnh; một kết nối khỏe mạnh hay một PID đang chạy không phải là bằng chứng cho thấy đầu ra của nó đã sử dụng được. Hãy đặt ngưỡng thời gian nghiệm thu dựa trên yêu cầu dữ liệu thực tế, độ trễ khởi động và nhịp lấy mẫu của khối lượng công việc. Ví dụ, một cửa sổ đầu vào năm phút có thể cần thêm một phút trọn vẹn ở điểm ranh giới. Một ngưỡng timeout kiểm tra sức khỏe chung chung bốn phút sẽ ép buộc thực hiện một đợt rollback không cần thiết và tạo ra khoảng trống thứ hai trong dữ liệu đầu vào đó.

Ghi nhận bước kiểm tra đang chờ mới nhất, lý do của nó và thời gian chờ đã trôi qua. Một kết nối thành công về sau sẽ thay thế lỗi socket trước đó trong kết quả chẩn đoán; không báo cáo lại lỗi cũ đó khi tình trạng sức khỏe nghiệp vụ mới là yếu tố cản trở thực sự. Giữ nguyên kết quả kiểm tra sức khỏe ban đầu và tạm giữ các đầu ra phụ thuộc cho đến khi bước kiểm tra này đạt yêu cầu. Tuyệt đối không ngụy tạo tính đầy đủ, phát lại một dự báo đã lỡ, hoặc khởi động lại liên tục một bộ thu thập đang khỏe mạnh chỉ để xóa cảnh báo về cửa sổ dữ liệu. Hãy đưa các yêu cầu sẵn sàng tương tự vào quy trình xác minh rollback. Nếu việc khôi phục runtime đã thành công nhưng trạng thái sẵn sàng dữ liệu vẫn đang chờ, hãy báo cáo riêng hai trạng thái đó và xác minh quá trình phục hồi trước khi đóng hồ sơ bảo trì.

Quá trình rollback khôi phục quyền sở hữu dịch vụ, cấu hình và runtime được giữ lại. Trước tiên, nó phải chứng minh được rằng owner mới và các tiến trình ứng dụng của nó đã dừng. Hãy giữ lại các log mới ghi, các xác nhận sao chép (replication acknowledgment) và dữ liệu ứng dụng: không ghi đè một bản chụp nhanh SQLite trước khi chuyển đổi lên trên chúng. Giữ lại các journal runtime và thực thi của lần chuyển đổi thất bại để phục vụ chẩn đoán.

Việc triển khai ứng dụng từ xa nhận diện một backend được quản lý đã niêm phong và ổn định thông qua runtime đã chọn, tiến trình cha guardian gốc và các cgroup tách biệt giữa owner và backend. Một lựa chọn cũ hoặc tiến trình không khớp sẽ bị từ chối. Quy trình làm việc gắn kết `fleet upgrade` sẽ từ chối một nút được giám sát độc lập trước khi dừng hoặc gán lại bất kỳ ứng dụng nào. Hãy dùng `fleet rollout` cho các backend được quản lý từ xa đã đăng ký và `backend upgrade <sealed-runtime>/packages/0/dist` cho supervisor cục bộ. Giữ lại các gói framework vẫn đang được ứng dụng tham chiếu.

## Siêu dữ liệu checksum trên các migration hiện có {#checksum-metadata-on-existing-migrations}

Việc thêm một checksum được khai báo vào một procedural migration hiện có không làm thay đổi thao tác schema của nó. Quy trình kiểm tra tính tương thích dùng chung cho cả lựa chọn nguội và thay thế backend chỉ chấp nhận thay đổi này khi toàn bộ tệp và thư mục migration không đổi, đồng thời cú pháp thực thi của registry vẫn y hệt sau khi loại bỏ các thuộc tính checksum dạng hằng nguyên bản đó. Tên, thứ tự, các binding `up`/`down` được import và tham chiếu SQL migration phải giữ nguyên không đổi. Các mục động, phần thân bị thay đổi, hook, câu lệnh bổ sung và việc thay thế một checksum đã được khai báo trước đó đều bị từ chối. Quá trình kiểm tra phân tích cú pháp các registry mà không import chúng hay thực thi mã migration.

Guardian cũ hơn vẫn so sánh toàn bộ registry theo từng byte. CLI ứng viên sẽ giải thích giới hạn này trước khi thực hiện drain bất kỳ thành phần nào. Hãy sử dụng [quy trình chuyển đổi guardian hiện có](#updating-the-guardian) để cài đặt guardian có `migrationChecksumMetadata: 1`, giữ nguyên backend đang chọn, execution owner và các tiến trình ứng dụng. Sau đó lặp lại `backend upgrade --check` và quá trình chuyển đổi backend đã rà soát. Thao tác này không yêu cầu thay thế owner; các thay đổi năng lực khác của owner vẫn là một thao tác bảo trì riêng biệt.

Quy trình kiểm tra tính tương thích này không viết lại hay tiếp nhận bất kỳ dòng lịch sử migration nào. Các checksum null trong lịch sử vẫn giữ trạng thái chưa rõ, bao gồm cả thời điểm thực thi ban đầu của chúng. Việc rollback về một registry cũ hơn có thể gỡ bỏ các khai báo checksum, nhưng không bao giờ xóa các checksum đã ghi nhận khỏi cơ sở dữ liệu. Runtime cũ hơn đó có thể không xác minh được các khai báo đó; nó không được phép báo cáo kết quả như một bằng chứng toàn vẹn mới. Các thay đổi về SQL/schema vẫn yêu cầu kế hoạch schema riêng bên dưới.

## Mở rộng schema tương thích {#compatible-schema-expansion}

Thay đổi schema và thay thế backend là các thao tác tách biệt. `omnitron backend schema prepare` đọc cơ sở dữ liệu của master đang chạy và lưu một kế hoạch riêng tư; `omnitron backend schema apply` áp dụng hoặc tiếp tục kế hoạch đó dưới cùng Kysera advisory lock như các migration thông thường của Omnitron.

Nếu launcher đang hoạt động thuộc phiên bản trước khi có các lệnh này, hãy gọi trực tiếp ứng viên đã xác minh: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Chỉ riêng việc cài đặt artifact sẽ không chọn nó làm bản đang dùng hoặc cập nhật launcher đang chạy. Sau khi kích hoạt backend thành công, launcher ổn định sẽ sử dụng bản phát hành đã chọn.

Trước khi chuẩn bị, hãy kích hoạt một cầu nối tương thích hỗ trợ giao thức mở rộng schema 1 trong khi vẫn giữ nguyên migration registry hiện có. Đối với các dịch vụ độc lập, hãy cập nhật guardian lên phiên bản hiểu được kế hoạch schema. Cả hai bước đều giữ nguyên execution owner và các tiến trình ứng dụng. Một backend cũ không có giao thức tương thích sẽ bị từ chối.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Bước chuẩn bị sẽ cài đặt ứng viên đã niêm phong mà không chọn hay chạy nó làm backend. Từ Omnitron 0.4.13, bước này sử dụng cùng quy trình rà soát quyền sở hữu mới như khi bàn giao backend: một bản sao lưu đã biết thuộc quyền sở hữu cục bộ có thể tiếp tục chạy trong lúc cơ sở dữ liệu được kiểm tra. Việc rà soát này không hủy bản sao lưu cũng như không chứng nhận khả năng khôi phục. Việc áp dụng schema vẫn yêu cầu một chứng nhận khôi phục nhàn rỗi hiện hành; chỉ riêng bước chuẩn bị không cấp phép thực thi DDL. Kế hoạch xác định đầy đủ cả hai mã băm runtime, instance, danh tính cơ sở dữ liệu và schema PostgreSQL thực tế, phần thân migration không đổi, registry theo đúng thứ tự, các checksum mới chính xác, lịch sử hiện tại và owner được giữ lại. Nó không chứa mật khẩu cơ sở dữ liệu. Chỉ những migration được khai báo rõ ràng là các mở rộng tương thích ngược trong chính sách đã rà soát của ứng viên mới đủ điều kiện. Chỉ riêng tên tệp mới là không đủ. Chính sách 0.4.13 đã công bố bao gồm kết quả biên nhận sao chép, lịch sử chỉ số, cluster lease và các bản ghi tiếp nhận pipeline cho phép null. Mỗi ứng viên khai báo các mở rộng được hỗ trợ trong `schema-expansion-policy.ts`. Khi rollback runtime, các cột bổ sung và dữ liệu của chúng vẫn được giữ lại. Nó không được chạy down migration mang tính phá hủy để xóa các yêu cầu đã rà soát hoặc lịch sử khôi phục. Hãy kiểm định runtime rollback được giữ lại với schema đã mở rộng và public DTO projection của nó.

Lệnh apply xác minh lại instance đang chạy và lựa chọn hiện tại. Nó công bố bền vững đúng biên nhận tương thích **trước khi** thực thi DDL, sau đó kiểm tra lại lịch sử trên kết nối đang giữ khóa của Kysera. Thời gian chờ lấy khóa cơ sở dữ liệu bị giới hạn ở năm giây cho mỗi khóa và từng câu lệnh riêng lẻ ở sáu mươi giây; một cơ sở dữ liệu bị chặn sẽ trả về lỗi, chứ không chờ schema vô thời hạn. Sự cố gián đoạn ở coordinator có thể để lại một kế hoạch đã được phê duyệt: hãy chạy lại đúng lệnh `apply` đó. Các phần bổ sung đã commit được nhận diện thông qua checksum đã ghi nhận và sẽ không bị chạy lại. Các thay đổi lịch sử không liên quan, sai lệch cấu trúc, thiếu định nghĩa hoặc một cơ sở dữ liệu khác sẽ dừng thao tác.

Daemon journal hiện lưu các checksum nội dung mới thông qua cột checksum cho phép null của Kysera. Các tên, dấu thời gian hiện có và những checksum cũ chưa rõ vẫn giữ nguyên; điều này không chứng thực hồi tố cho mã nguồn cũ. Việc kiểm tra chỉ đọc không bao giờ tạo cột này. Trong quá trình thiết lập migration, Kysera sẽ thêm cột đó khi đang giữ khóa hiện có của mình. Journal đã triển khai và danh tính khóa vẫn được giữ nguyên.

Một runtime tương thích chỉ chấp nhận lịch sử migration tương lai khi một biên nhận riêng tư khớp với chính artifact bất biến của nó, các phần thân migration gốc, danh tính cơ sở dữ liệu và mọi checksum tương lai quan sát được. Cơ chế này cũng hỗ trợ khởi động nguội sau khi một migration đã commit nhưng coordinator bị dừng trước khi đánh dấu kế hoạch hoàn tất. Các dòng tương lai chưa rõ hoặc không có checksum sẽ bị từ chối. Một runtime tương thích không thể rollback các migration mà nó không sở hữu.

Trong các bản dựng chứa `d52ccdde`, cảnh báo **Linux storage degraded** bổ sung PostgreSQL migration `018_host_storage_alert` trên master và migration `002_host_storage_alert` trên các node SQLite. Trước khi mở rộng, hãy chạy một backend tương thích có khả năng phân biệt giữa cảnh báo được tạo cục bộ và sự kiện nhận từ một node đã xác thực. Omnitron xác minh trình ghi được giữ lại và chính xác phần thân migration. Một sự kiện trước đó không xác định được nguồn gốc sẽ vẫn nằm trong lịch sử ở trạng thái chưa xác minh. Master gắn kết schema mới với cả hai runtime đã niêm phong trong biên nhận cục bộ của nó. Một node SQLite áp dụng migration của mình khi khởi động và có thể quay lại backend tương thích đó với toàn bộ lịch sử cục bộ còn nguyên vẹn. [Chẩn đoán lưu trữ máy chủ](./diagnostics.md#host-storage-health)

Để quay lại cầu nối được giữ lại, hãy dùng `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Schema vẫn giữ nguyên trạng thái đã mở rộng. Cả nâng cấp và rollback đều xác thực lại kế hoạch đã áp dụng và cơ sở dữ liệu; `--schema-plan` không phải là tùy chọn ghi đè tương thích tổng quát. Hãy giữ lại kế hoạch, biên nhận, chỉ mục biên nhận và cả hai bản phát hành đã niêm phong chừng nào việc rollback vẫn còn cần thiết.

Từ Omnitron 0.4.13, một instance được quản lý đang dừng có thể chọn một runtime đã cài đặt bằng cách sử dụng cùng bằng chứng đã áp dụng đó:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Cơ sở dữ liệu được kiểm tra thông qua môi trường được quản lý riêng tư. Tệp nhị phân rollback ban đầu vẫn được ghim cố định; một ứng viên đã chỉnh sửa phải giữ nguyên toàn bộ cây migration cho master và node của đích. Phê duyệt đã công bố, danh tính cơ sở dữ liệu, thứ tự registry, các checksum và lịch sử đều được xác thực lại. Quá trình kiểm tra sử dụng các phiên PostgreSQL chỉ đọc. Không hàm ý bất kỳ DDL hay phê duyệt mới nào. Yêu cầu dịch vụ phải ở trạng thái dừng thông thường và quy trình rà soát hạ tầng vẫn được áp dụng. Các định dạng lưu trữ bền vững khác, chẳng hạn như một bản sao lưu chưa rõ đã được rà soát, có thể độc lập ngăn cản một backend cũ hơn ngay cả khi SQL schema của nó tương thích.

Sau một lần rollback ở cấp ứng dụng, schema bổ sung có thể đã được commit sẵn. Đối với một ứng viên đã chỉnh sửa có **định nghĩa migration y hệt**, hãy chuẩn bị một gắn kết mới từ kế hoạch đã áp dụng được giữ lại:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Bước chuẩn bị xác minh các runtime đã niêm phong ban đầu, danh tính cơ sở dữ liệu, thứ tự registry, phần thân migration, các checksum và toàn bộ lịch sử thực thi. Nó giữ lại đường cơ sở ban đầu; các checksum cũ chưa rõ vẫn giữ trạng thái chưa rõ. Việc áp dụng gắn kết mới sẽ lấy cùng khóa migration và không thực hiện DDL khi phần mở rộng đã rà soát đã hoàn tất sẵn. Một kế hoạch chưa hoàn thành phải được tiếp tục trước; migration mới, lịch sử bị thay đổi hoặc runtime rollback lạ đều bị từ chối. Kế hoạch và biên nhận ban đầu vẫn khả dụng cho mục đích kiểm toán và rollback.

Quy trình làm việc này hiện áp dụng cho các mở rộng PostgreSQL trên master. Các chuyển đổi SQLite cục bộ trên node, thay đổi schema mang tính phá hủy, thay đổi thứ tự và chỉnh sửa phần thân các migration đã triển khai cần một đợt triển khai riêng. Không có endpoint công khai nào của Console có thể thực thi các kế hoạch schema hoặc artifact cục bộ.

## Cập nhật guardian {#updating-the-guardian}

`omnitron backend guardian` quản lý guardian độc lập với lựa chọn backend và execution owner. Đối với các user service được hỗ trợ và các Linux system service thuộc quyền root đủ điều kiện, `omnitron backend guardian prepare` sẽ lưu một kế hoạch và `omnitron backend guardian apply` sẽ áp dụng hoặc tiếp tục kế hoạch đó:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Truyền thư mục gốc runtime đã niêm phong cho `guardian prepare`, không truyền thư mục con `packages/0/dist` của nó. Thư mục đã biên dịch đó là đầu vào cho `backend upgrade`; trình cài đặt guardian tự phân giải các tệp của nó từ runtime manifest. Việc rollback đã được rà soát sẽ sử dụng artifact đã ghi nhận của từng vai trò khi các bản phát hành này khác nhau.

Sử dụng một management runtime có cung cấp `--check`. Tùy chọn này đọc kế hoạch đã chuẩn bị và kiểm tra lại backend được chọn, owner, danh mục tài nguyên (inventory), các tác vụ đang chờ xử lý, native unit và ranh giới dừng trên Linux mà không bắt đầu quá trình chuyển đổi. Hãy rà soát `phase: prepared` và `checked: true` trước khi phê duyệt. Một kế hoạch đã hoàn tất sẽ trả về biên nhận trước đó của nó với `checked: false`, đây không phải là một lượt kiểm tra mức độ sẵn sàng mới. Bước apply sẽ thực hiện lại các kiểm tra này dưới khóa thuê cài đặt (installation lease).

Sau khi rà soát bằng chứng hiện tại, hãy áp dụng riêng chính kế hoạch đó.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Nếu trình khởi chạy đã cài đặt có phiên bản cũ hơn các lệnh này, hãy gọi trực tiếp tệp thực thi `node` của bản ứng viên và `packages/0/dist/cli/omnitron.js`. Bước chuẩn bị sẽ xác minh và cài đặt management runtime đã niêm phong, ghi nhận tệp unit đang được nạp cùng các danh tính owner/application hiện tại, và lưu một kế hoạch riêng tư. Bước này không dừng các dịch vụ. Bản ghi chứa cấu hình giám sát và unit gốc để phục vụ khôi phục; không công khai nội dung của nó.

Backend đang phục vụ cung cấp đường dẫn socket công khai của nó thông qua dịch vụ điều khiển riêng tư đã xác thực. Việc đọc cấu hình này không yêu cầu chứng chỉ khôi phục. Với `backupHandoffProtocol: 1`, kế hoạch cũng ghi nhận chính xác các lượt sao lưu thuộc quyền sở hữu cục bộ mà quá trình chuyển đổi có thể hủy. Bước chuẩn bị và `--check` chỉ kiểm tra các tác vụ này. Các tác vụ khôi phục dữ liệu (restore), tác vụ có kết quả chưa xác định và các tác vụ chưa được xác nhận quyền sở hữu cục bộ vẫn là tác nhân chặn (blocker).

Bước apply truyền các tham chiếu đã được rà soát cho quá trình chuyển giao backend thông thường. Một lượt thử đã kết thúc sẽ chỉ được quan sát mà không chạy lại; một lượt thử đang hoạt động mới hoặc đã thay đổi sẽ yêu cầu một kế hoạch mới. Sau khi rút cạn các bản sao lưu đã phê duyệt, backend lấy checkpoint nghiêm ngặt của nó và ghi nhận một ý định kích hoạt (activation intent). Chỉ khi đó Omnitron mới dừng job OS gốc của guardian, thay thế unit và cấu hình riêng tư của nó, rồi khởi động guardian mới. Bản phát hành backend hiện có được khôi phục với một controller epoch mới. Các tiến trình owner và ứng dụng vẫn giữ nguyên trong job riêng của chúng. Các yêu cầu từ CLI và Console tạm dừng trong khi quyền điều khiển backend được khôi phục.

Nếu phản hồi của bước chuẩn bị bị mất, kế hoạch vẫn ở trạng thái `preparing`. Việc tiếp tục cùng kế hoạch đó phải quan sát controller ticket ban đầu của nó; nó không bao giờ lặp lại một bước chuẩn bị chưa được xác nhận hoặc suy đoán thành công từ một phản hồi bị thiếu.

Một pool có thể tái chế worker trong khi kế hoạch đang chờ rà soát. Nếu lượt kiểm tra chỉ đọc từ chối một danh mục tài nguyên đã thay đổi trước khi thu hồi, hãy chuẩn bị một kế hoạch mới và rà soát PID cùng bằng chứng danh mục tài nguyên mới của nó. Hãy giữ lại biên nhận cũ. Một thay đổi xảy ra sau khi quá trình chuyển đổi đã bắt đầu đòi hỏi phải kiểm tra pha và checkpoint ban đầu của nó.

Kế hoạch có thể tiếp tục lại: hãy chạy lại đúng lệnh `apply` đó sau khi bộ điều phối bị gián đoạn. Lệnh này sẽ từ chối các unit đã thay đổi, một owner khác, danh mục ứng dụng đã thay đổi hoặc một lượt kích hoạt xung đột. Một kế hoạch đã hoàn tất sẽ trả về biên nhận ban đầu của nó mà không khởi chạy thêm tiến trình nào khác; hãy dùng `omnitron backend status` để xem trạng thái hiện tại. Để quay về một guardian trước đó, hãy chuẩn bị một kế hoạch mới cho runtime đã niêm phong được giữ lại của nó. Không có bước di trú cơ sở dữ liệu nào được thực hiện, và các kiểm tra tương thích của ứng viên backend vẫn có hiệu lực.

Việc thay thế guardian hỗ trợ các user service của launchd/systemd và các Linux system service thuộc quyền root có unit đã được nạp và có thể dừng độc lập. Đối với phạm vi hệ thống (system scope), bước chuẩn bị kiểm tra unit đã cài đặt, tệp thực thi của nó, cơ chế lan truyền lệnh dừng (stop propagation), các hook và drop-in. Bước apply kiểm tra lại các thuộc tính này và giữ nguyên tài khoản, môi trường và thư mục làm việc của unit. Hãy chuẩn bị và rà soát một kế hoạch guardian riêng cho các bản cài đặt có trước cơ chế chuyển giao fleet được rào chắn (fenced fleet handoff). Việc cập nhật runtime của execution owner vẫn yêu cầu một cửa sổ bảo trì ứng dụng.

Trên Linux, toàn bộ cgroup của guardian chỉ được phép chứa guardian và backend đã ghi nhận, không có tiến trình con nào đang chiếm giữ. Khi từ chối, hệ thống sẽ báo cáo nhóm tương đối và các PID kỳ vọng/quan sát được tách biệt khỏi trạng thái nhóm bị đóng băng hoặc mơ hồ. Một lượt kiểm tra sức khỏe có thể tạm thời khởi chạy một tiến trình khác trong nhóm gốc. Trong quá trình chuẩn bị, Omnitron có thể chờ tối đa 1,5 giây giữa các lượt kiểm tra toàn diện khi cả hai tiến trình ban đầu đều đang hiện diện. Nó xác minh cùng vòng đời tiến trình và chỉ chấp nhận kế hoạch sau khi tiến trình phát sinh thêm đã rời đi. Nếu sự từ chối vẫn tiếp diễn, hãy kiểm tra các PID được báo cáo. Một tiến trình bị thiếu, một tiến trình con đang chiếm giữ hoặc một trạng thái nhóm mơ hồ sẽ làm lượt kiểm tra thất bại. Các bước rà soát và apply sẽ kiểm tra phạm vi hiện tại ngay lập tức, bao gồm cả kiểm tra trước khi dừng unit.

Nhân Linux định nghĩa `cgroup.procs` là một tập hợp tiến trình không có thứ tự và có thể lặp lại một PID trong lúc đọc. Bộ đọc chuẩn hóa thứ tự và các mục bị lặp lại trong khi vẫn duy trì việc từ chối nghiêm ngặt đối với các tiến trình thừa hoặc thiếu. Vòng đời tiến trình, danh tính tệp thực thi và tư cách thành viên cgroup được kiểm tra độc lập hai lần; việc chuẩn hóa không bỏ qua các kiểm tra đó. Xem [giao diện cgroup v2 của Linux](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Trình theo dõi checkpoint khôi phục sẽ thử lại một snapshot đang bận một lần sau 250 ms. Điều này giúp tránh việc lấy mẫu lặp đi lặp lại một đợt rút cạn metrics ngắn ở cùng một pha của chu kỳ năm giây dùng chung. Một owner đang bận không bao giờ được chứng nhận: controller generation, các tác vụ đang xử lý (in-flight operations) và phiên bản quyền sở hữu (ownership revision) vẫn phải khớp nhau. Trạng thái bận kéo dài sẽ vẫn ở `pending`, và việc dừng trình theo dõi sẽ hủy lượt thử lại đã lên lịch.

## Ranh giới tắt owner {#owner-shutdown-boundaries}

Cập nhật owner là một thao tác bảo trì tách biệt với việc chuyển giao backend. Hãy rút cạn các ứng dụng thông qua dịch vụ điều khiển owner riêng tư, xác minh các PID của chúng đã thoát, yêu cầu tắt owner một cách nhẹ nhàng (graceful shutdown), và chờ biên nhận sạch bền vững của nó trước khi gỡ nạp (unload) hoặc thay thế dịch vụ gốc. Hết thời gian chờ (timeout) đồng nghĩa với một quá trình chuyển đổi thất bại; không khởi chạy owner thứ hai hoặc chuyển sang máy chủ tiếp theo.

Các systemd owner unit mới sử dụng `SendSIGKILL=no` trong khi vẫn giữ cgroup của chúng và `Restart=no`. Thời gian chờ dừng bị hết sẽ để lại các tiến trình chưa được giải quyết cho việc khôi phục tường minh; điều đó không cho phép cưỡng bức kết thúc (forced kill). Các unit đã cài đặt sẵn vẫn giữ nguyên thiết lập cũ cho đến khi có bản cập nhật unit được rà soát. launchd vẫn giữ thời gian chờ hữu hạn của OS: hãy hoàn tất việc tắt nhẹ nhàng riêng tư trước khi gỡ nạp job của nó, thay vì đặt thời gian chờ tắt hệ thống vô hạn.

Owner ghi nhật ký các giai đoạn tắt (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Các lỗi dừng ứng dụng không làm bỏ qua nỗ lực kết thúc trình quản lý tiến trình cuối cùng. Bất kỳ bước dừng ứng dụng, rút cạn trình quản lý, kết thúc hoặc lưu bền vững nào thất bại đều ngăn cản việc tạo biên nhận sạch; các lệnh gọi tắt lặp lại sẽ giữ nguyên kết quả thất bại đó. Vòng đời PID gốc và các nhóm tiến trình trống vẫn phải được xác minh độc lập. Phương thức công khai `stopAll` của ứng dụng giữ cho trình quản lý vẫn sử dụng được; chỉ owner/lifecycle mới thực hiện việc tắt kết thúc (terminal shutdown) của nó. Hãy bảo toàn biên nhận không sạch và nhật ký gốc (native journal). Việc khôi phục đòi hỏi bằng chứng về vòng đời owner đã ghi nhận, danh mục ứng dụng đã dừng và các nhóm tiến trình OS trống; chỉ riêng việc sửa đổi biên nhận không bao giờ là bằng chứng. Hãy giữ lại bằng chứng đó và biên nhận gốc khi ghi nhận một bước đối soát tường minh.

Cơ chế đối soát sự cố tường minh hỗ trợ launchd trên macOS và các systemd system service trên Linux. CLI niêm phong quan sát gốc trước một lượt rút cạn được phê duyệt riêng, sau đó xác minh lại một lần nữa trước khi cấp một xác nhận dùng một lần. Bước chuẩn bị yêu cầu tất cả danh tính owner trước đó đã ghi nhận phải được chứng minh là không còn tồn tại và không có socket owner nào đang hoạt động. Một backend/guardian còn tồn tại cùng socket của nó vẫn nằm trong danh mục đã niêm phong; chúng không ngăn cản việc chuẩn bị một kế hoạch có thể rà soát. Chúng phải được dừng lại, cùng với tất cả các tiến trình ứng dụng và socket đã ghi nhận, trước khi xác nhận. Bước chuẩn bị không bao giờ cấp phép rút cạn hoặc khởi chạy một owner mới. Owner thay thế kiểm tra cùng bằng chứng đó dưới một khóa hạt nhân kế thừa bộ mô tả (`lockf` trên macOS, `flock` trên Linux). Khi helper thoát, khóa vẫn được giữ bởi Node; khi tiến trình chết, khóa được giải phóng mà không cần xóa tệp khóa cũ. Biên nhận không sạch ban đầu vẫn được giữ nguyên vẹn, và một bản ghi tiêu thụ bền vững giúp ngăn chặn việc phát lại qua các lần công bố xác nhận bị gián đoạn.

Bằng chứng trên macOS gắn kết miền launchd và boot-session UUID, danh tính thời điểm sinh của PID, các tiến trình con quan sát được, các nhóm tiến trình được giữ lại và các Unix socket trong thư mục thực thi. Nó bao gồm cả các worker không phải Node. Các rào chắn máy chủ và vòng đời tiến trình dùng chung `kern.bootsessionuuid` ổn định; văn bản `kern.boottime` cũ bị thay đổi không bao giờ là bằng chứng của một lần khởi động lại. Một biên nhận cũ không sạch sẽ được bảo toàn và chỉ có thể gắn với UUID hiện tại thông qua đối soát niêm phong tường minh. Các biên nhận tắt máy cũ sạch sẽ vẫn hợp lệ cho quá trình khởi động thông thường; việc ghép nhật ký vẫn giữ lại các tiến trình ghi cũ đang sống không thể so sánh được. Thời điểm sinh tiến trình được thu thập theo UTC thông qua một hợp đồng danh tính dùng chung cho khôi phục nhật ký, bằng chứng owner gốc và điều phối triển khai. Một danh tính theo giờ địa phương cũ vẫn ở trạng thái mơ hồ khi PID của nó còn sống; việc thay đổi múi giờ của bên quan sát không thể chứng minh tiến trình đã chết hoặc giải phóng rào chắn cập nhật. Các kế hoạch khôi phục macOS mới sử dụng giao thức 2, do đó các công cụ khôi phục cũ hơn sẽ từ chối chúng thay vì hiểu sai danh tính UTC. Hãy sử dụng công cụ khôi phục và owner hiện tại cho một kế hoạch như vậy; một owner cũ đòi hỏi quy trình khôi phục tương thích được rà soát riêng. Nhật ký triển khai giữ lại một trường thời điểm sinh cũ có giá trị null bên cạnh vòng đời chuẩn để các backend cũ hơn thận trọng giữ lại tiến trình ghi đang sống trong quá trình rollback. Khác với cgroup trên Linux, các nhóm tiến trình không thể phát hiện một tiến trình chưa được ghi nhận đã tách ra và đổi tiến trình cha trước khi quan sát. Hãy cung cấp đầy đủ nhóm tiến trình đã ghi nhận và kiểm toán độc lập quá trình rút cạn; các quan sát gốc không đầy đủ sẽ làm từ chối khôi phục. Quá trình khôi phục không bao giờ gửi tín hiệu tới tiến trình hay tiếp nhận handle của chúng. Xem [quy trình khôi phục qua CLI](./cli.md#recover-after-an-execution-owner-crash).

## Thay đổi định tuyến nhật ký của owner {#changing-owner-log-routing}

Một launchd unit được tạo bởi Omnitron hiện tại sẽ giữ lại stdout có cấu trúc cùng với stderr; systemd sử dụng native journal. Xem [nhật ký của owner và supervisor](./observability.md#owner-and-supervisor-journals) để biết các đường dẫn và ranh giới lưu giữ. Các launchd unit được tạo trước đây có thể vẫn chứa `StandardOutPath=/dev/null`.

Đối với chỉnh sửa chỉ liên quan đến ghi nhật ký, hãy giữ nguyên chính xác owner runtime, tệp thực thi Node, các tham số, môi trường và chính sách khởi động lại. Sao lưu unit đã cài đặt và chỉ thay đổi đích stdout của nó. Chuẩn bị sẵn phương án rollback trước khi gỡ nạp job: chỉ thay đổi tệp plist trên đĩa không thể sửa được stdout của owner đang chạy. Dừng backend và owner một cách nhẹ nhàng, xác minh biên nhận tắt sạch của owner, nạp lại job đã chỉnh sửa, sau đó khôi phục backend và chính xác danh mục ứng dụng. Xác nhận các bản ghi JSON mới và stderr đã đi tới đích. Nếu quá trình khởi động hoặc sức khỏe ứng dụng thất bại, hãy dừng các job ứng viên một cách nhẹ nhàng và nạp lại unit đã lưu với cùng runtime đã ghim. Bảo toàn cơ sở dữ liệu và dữ liệu thử nghiệm; không khôi phục bản chụp (snapshot) cơ sở dữ liệu cũ đè lên các lượt ghi mới. Một lượt tắt owner không chắc chắn đòi hỏi phải đối soát, không phải tự động khởi chạy một owner thứ hai.

## Client RPC tồn tại lâu dài {#long-lived-rpc-clients}

Backend cũng tự động kết nối lại với owner thực thi thường trú sau khi socket riêng bị ngắt. Mỗi lần kết nối đều kiểm tra lại quyền sở hữu và quyền truy cập của socket, sau đó xác minh danh tính owner trước khi gửi các con trỏ sự kiện được giữ lại, xác nhận (acknowledgment) hoặc thay đổi trạng thái (mutation). Một owner khác không bao giờ được tự động tiếp nhận. Việc thăm dò quan sát sử dụng transport riêng với thời hạn yêu cầu bốn giây; một yêu cầu giám sát chậm không thể làm tích tụ các lượt thăm dò bị bỏ dở hoặc làm gián đoạn một tác vụ ứng dụng chạy dài. Lỗi xác nhận tạo ra một chẩn đoán tách biệt với lỗi quan sát. Cả hai đều được giải quyết sau khi tác vụ tương ứng thành công.

Các yêu cầu quan sát đồng thời dùng chung một tác vụ đang chờ xử lý. Việc kích hoạt phát lại (replay) sẽ chờ tác vụ đó hoàn tất, bao gồm cả bước lưu trữ bền vững và xác nhận, thay vì trả về sớm chỉ vì một lượt thăm dò định kỳ đang chạy. Việc ghi hoặc xác nhận thất bại vẫn để lại các bản ghi trong journal của owner và làm phát sinh chẩn đoán phân phối; riêng việc hoàn thành một lượt quan sát không phải là bằng chứng cho việc phân phối bền vững.

Các client do `createDaemonClient()` trả về và fleet TCP client sẽ kết nối lại ở lần gọi tiếp theo sau khi mất kết nối với backend. Các handle dịch vụ lấy qua `client.service(name)` vẫn tiếp tục dùng được: mỗi lần gọi sẽ phân giải dịch vụ trên kết nối hiện tại. Netron vẫn đảm nhiệm việc khám phá, tuần tự hóa, thuộc tính từ xa và truyền tải stream.

Các lời gọi `Netron.connect(address)` lặp lại hoặc đồng thời sẽ dùng chung một peer bền vững trên instance đó. Một lượt thay thế tường minh sẽ hủy bỏ lịch kết nối lại đã lỗi thời. Các chủ thể (principal) tách biệt hoặc các kết nối được sở hữu độc lập đòi hỏi những instance Netron riêng biệt với ID duy nhất.

Các bước bắt tay của transport nhị phân có thời gian sống giới hạn. Việc ngắt kết nối sẽ từ chối ngay một kết nối chưa hoàn tất; việc dừng Netron sẽ hủy các bước bắt tay đang chờ và bộ đếm thời gian kết nối lại. Một tín hiệu ngắt kết nối muộn từ kết nối trước đó không thể xóa một peer thay thế có cùng danh tính.

Một lời gọi đã được gửi đi khi kết nối gặp sự cố sẽ bị từ chối ngay lập tức với `TransportLostError`, kèm theo `pendingPacketId` của nó. Đây là một kết quả chưa xác định, không phải lỗi quá thời gian chờ yêu cầu. **Nó không bao giờ được tự động phát lại:** việc thiếu phản hồi không chứng minh rằng một thay đổi trạng thái (mutation) chưa được commit. Hãy kiểm tra ID tác vụ hoặc trạng thái hiện tại trước khi quyết định có gửi lại hay không. Các stream trực tiếp và tham chiếu thuộc sở hữu của kết nối cũ phải được consumer mở lại.

Trong quá trình bàn giao có trật tự, các yêu cầu và tác vụ mới sẽ nhận được thông báo từ chối `SHUTTING_DOWN` tường minh trong lúc các công việc đã tiếp nhận được xử lý nốt. Việc ngắt kết nối cưỡng bức vẫn có thể khiến phản hồi không khả dụng. Việc phân phối log và metric đã lưu trữ bền vững là một giao thức riêng: các journal/outbox giữ lại ID gốc cho đến khi commit cơ sở dữ liệu được xác nhận, nhờ đó các xác nhận bị mất có thể được phát lại an toàn. Xem [thu thập, lưu trữ bền vững và phát lại](./observability.md#capture-persistence-and-replay). Các lời gọi RPC thông thường, stream trực tiếp và trình xử lý sự kiện tùy ý không tự động có được khả năng phân phối bền vững nhờ việc kết nối lại transport.

Hãy cập nhật các consumer chạy dài hạn sang client này trước khi dựa vào cơ chế thay thế backend. Việc cập nhật backend không thể thay thế mã client đã được nạp trong một tiến trình khác; các consumer cũ vẫn giữ một service proxy thô cần được khởi động lại có kiểm soát riêng với dependency đã cập nhật. Hãy ghim (pin) dependency đó độc lập với backend, đặc biệt đối với các ứng dụng có đăng ký kiểm tra tính toàn vẹn lúc chạy (runtime integrity check).

## Các lượt thăm dò socket ngắn hạn {#short-lived-socket-probes}

Titan PM kiểm tra các tệp Unix socket cũ trước khi cân nhắc việc xóa bỏ. Một kết nối còn sống sẽ được giữ mở cho đến khi nhận được lời chào (greeting) đầu tiên từ máy chủ, EOF hoặc hết thời hạn giới hạn 250 ms; chỉ lỗi `ECONNREFUSED` tường minh trên một đường dẫn cũ không có chủ sở hữu mới cho phép xóa. Điều này giúp tránh việc đóng kết nối ngay lập tức trước khi một ứng dụng được giữ lại kịp gửi lời chào trong lúc backend khởi động.

Netron cũng hủy lời chào chưa gửi khi kết nối đóng lại và theo dõi kết quả ghi. Một lần đóng kết nối trước bước bắt tay như dự kiến là một sự kiện debug; lỗi ghi trên một kết nối đang mở là một lỗi kèm theo `connectionId`, transport và `phase: handshake`. Không được ẩn mọi lỗi ghi transport: một RPC ứng dụng bị lỗi đòi hỏi phải có đánh giá phân phối riêng.

## Thao tác bị gián đoạn {#interrupted-operation}

Hãy kiểm tra lỗi của lệnh ban đầu và thư mục thực thi riêng trước khi hành động. Không bao giờ in ra hoặc công khai nội dung của checkpoint: chúng chứa cấu hình đã phân giải và các biến môi trường.

| Trạng thái | Hành động |
| --- | --- |
| Đã chuẩn bị, backend ban đầu chưa ngừng hoạt động | `omnitron backend abort /absolute/private/handoff-ID.json` sẽ tiếp tục vận hành nó |
| Backend đã ngừng hoạt động hoặc bản ứng viên gặp lỗi; không còn backend nào đang chạy | `omnitron backend recover /absolute/private/handoff-ID.json` khôi phục artifact trước đó với một epoch mới |
| Bản kế nhiệm đã sẵn sàng, nhưng việc công bố lựa chọn bị gián đoạn | `backend recover` xác thực artifact, owner, epoch và danh mục của nó, sau đó xác nhận tiến trình hiện có đó |
| Dấu hiệu nhận biết backend thuộc về một tiến trình đang chạy không liên quan hoặc backend đang hoạt động ban đầu | Cơ chế khôi phục từ chối tiếp quản; hãy kiểm tra nó hoặc hủy bỏ một lượt chuẩn bị chưa ngừng hoạt động |
| Owner đã dừng đột ngột, danh mục thay đổi hoặc checkpoint đã lỗi thời | Khôi phục tự động bị từ chối; hãy đối soát trạng thái ứng dụng thực tế trước khi lên kế hoạch bảo trì |
| Trạng thái commit của journal không chắc chắn | Cơ chế khôi phục đọc quyền cấp bền vững (durable grant) trước khi chuẩn bị một epoch khác |

Các checkpoint khôi phục mô tả một lần thay thế cụ thể, không phải bản sao lưu được cập nhật liên tục của trạng thái dự án. Không được phát lại chúng sau khi có các thay đổi cấu hình hoặc ứng dụng không liên quan.

## Chẩn đoán và quyền truy cập {#diagnostics-and-access}

`omnitron status --json` bao gồm trường `execution`; `omnitron backend status --json` báo cáo PID/danh tính của owner, epoch của controller, giai đoạn, độ tuổi của quan sát và các yếu tố chặn. Việc thiếu kết nối tới owner khiến trạng thái ứng dụng trở thành không xác định. Backend không tự suy luận rằng các ứng dụng đã dừng chỉ từ một sự cố của kênh điều khiển. `execution.connection` báo cáo `connected`, `unavailable` hoặc `owner-changed`, dấu thời gian quan sát thành công gần nhất và một lỗi cụ thể. Một quan sát cũ hơn năm giây sẽ được coi là không khả dụng ngay cả trước khi yêu cầu bị lỗi trả về kết quả. `omnitron backend status` sử dụng endpoint trạng thái điều khiển độc lập nếu không thể đọc danh mục ứng dụng. Mục Settings → General trên Console hiển thị cùng thông tin kết nối và PID của guardian giám sát độc lập; thanh trạng thái của nó gắn nhãn các bộ đếm ứng dụng được giữ lại là đã cũ (stale) và kiểm tra khả năng kết nối tới backend một cách độc lập.

Khi cả owner và backend đều chứa `df0cf685`, các lượt thăm dò trạng thái định kỳ và
kiểm tra bàn giao sẽ trao đổi danh tính tiến trình, tình trạng sức khỏe và con trỏ sự kiện. Một yêu cầu
lấy đầu ra gần đây của ứng dụng sẽ đọc phần đuôi log theo nhu cầu. Trong quá trình nâng cấp
cuốn chiếu (rolling upgrade), một peer cũ hơn tiếp tục sử dụng toàn bộ danh mục. Lệnh
`omnitron logs` thông thường vẫn đọc các bản ghi đã thu thập, bao gồm cả lịch sử được giữ lại.

Bộ đệm quan sát trực tiếp có giới hạn của owner lưu giữ tối đa 10.000 sự kiện. Nó không phải là kho lưu trữ log bền vững. Các cặp owner/backend đã được cập nhật sẽ thu thập đầy đủ bản ghi ứng dụng vào một SQLite journal riêng, sau đó chỉ xác nhận chính xác ID và nội dung sau khi commit cơ sở dữ liệu và chiếu ra tệp (file projection). `capture: legacy-owner` xác định đường dẫn không bền vững cũ hơn, nơi các thông điệp log trực tiếp có thể bị cắt ngắn xuống còn 4.096 ký tự; việc chỉ cập nhật backend không thể khắc phục điều này. Các quan sát trực tiếp chưa được xác nhận có thể được phát lại sau khi thay thế, và tình trạng tràn bộ đệm vẫn là một chẩn đoán hiển thị rõ ràng. Hãy sử dụng [trạng thái tiếp nhận dữ liệu](./observability.md#interpreting-diagnostics) và các biên nhận sao chép (replication receipt) để đánh giá mức độ phân phối bền vững độc lập với bộ đệm trực tiếp.

Các vai trò người dùng viewer, operator và administrator, cùng với danh tính mesh observer tường minh, đều có thể đọc trạng thái backend. Việc kích hoạt artifact yêu cầu Unix socket quản trị cục bộ. Quản trị viên qua HTTP không thể lấy được địa chỉ điều khiển riêng đó. Netron thực thi chính sách phương thức dựa trên danh tính của bên gọi. CLI cục bộ sử dụng danh tính quản trị viên được hệ điều hành cấp phép trên Unix socket. Console sử dụng tài khoản đã đăng nhập trên HTTP và WebSocket. Đường dẫn artifact thực thi chỉ được chấp nhận thông qua giao diện quản trị cục bộ.

Cấu trúc liên kết (topology) ứng dụng cục bộ nằm lại trong owner. Các transport công khai của backend sẽ tự kết nối lại xuyên suốt quá trình cập nhật. Các consumer bên ngoài gọi trực tiếp tới những dịch vụ ứng dụng từng được phơi bày trên transport Netron trước đây của daemon sẽ không được tự động chuyển tiếp tới owner; hãy kiểm chứng các tích hợp đó trước khi bật chế độ thực thi thường trú.

`OMNITRON_HOME=/absolute/instance` chọn một thư mục trạng thái daemon cô lập dành cho kiểm thử hoặc cho một instance được cấu hình riêng biệt. Các container Console có tên và nhãn sở hữu riêng theo từng instance; instance mặc định vẫn giữ tên `omnitron-nginx`. Một container cũ phải chứng minh quyền sở hữu thông qua điểm gắn kết (mount) cấu hình của nó trước khi có thể bị thay thế hoặc dừng lại. Việc tắt một instance không bật Console sẽ không bao giờ xóa một container Console. Đường dẫn ứng dụng và hạ tầng stack không được ánh xạ lại; vẫn cần các listener và cấu hình hạ tầng tách biệt. Không được thay đổi biến `HOME` của shell để cô lập một daemon.

## Nâng cấp một cụm backend được quản lý {#upgrade-a-fleet-of-managed-backends}

Một controller độc lập có thể phân phối và kích hoạt backend Omnitron trên tối đa 128 máy chủ Linux từ xa đã đăng ký với cơ chế giám sát systemd độc lập. Tất cả các máy đích phải có khóa máy chủ SSH được ghim, một execution owner khỏe mạnh và một guardian công bố `kernelHandoff@1`. Controller cập nhật các máy chủ theo thứ tự được yêu cầu và xác minh từng lần chuyển giao trước khi liên hệ máy chủ tiếp theo để kích hoạt. Các tiến trình ứng dụng vẫn gắn với owner hiện có của chúng.

Quá trình lập kế hoạch cho cụm chạy lệnh `backend upgrade --check` thông thường của bản ứng viên trên từng node. Do đó, CLI, Console và bản nâng cấp cục bộ sử dụng chung các hợp đồng owner, phạm vi cơ sở dữ liệu được chứng thực và các quy tắc tương thích migration. Một worker độc lập kiểm tra registry SQLite của nó; một controller hoặc worker đã ghi danh cũng kiểm tra registry PostgreSQL. Metadata checksum tương thích đòi hỏi một guardian có thể xác minh được nó. Các thay đổi schema thực tế vẫn yêu cầu quá trình chuyển đổi cơ sở dữ liệu riêng biệt; việc cập nhật cụm không áp dụng migration hay bỏ qua sự từ chối của guardian. Supervisor xác thực lại danh tính bản ứng viên và danh tính đang chạy khi áp dụng kế hoạch đã được xem xét.

Đối với guardian cũ hơn, hãy thẩm định quá trình chuyển đổi của nó trên Linux gốc trước khung thời gian bảo trì. Chạy fixture của repository trên một máy chủ gốc cô lập hoặc sử dụng quy trình **Qualify a managed backend handoff** với đầy đủ commit đang phục vụ, commit ứng viên và phiên bản Node đích chính xác. Không cần xuất bản lên GitHub và npm để thẩm định từ các nguồn cục bộ đã xác minh. Kết quả phải xác định chính xác các artifact và vai trò runtime đang được kiểm thử; một bài kiểm thử chỉ chạy trong container không đủ điều kiện thẩm định cơ chế giám sát dịch vụ gốc. Bài kiểm thử khởi chạy một ứng dụng, thay thế guardian, xác minh danh tính owner và thực hiện cập nhật cũng như rollback backend trong khi kiểm tra các yêu cầu và nhật ký ứng dụng.
Kịch bản gốc đầy đủ nâng cấp guardian trước, sau đó xác minh việc thay thế và rollback backend dưới guardian đó, khả năng phục hồi sau sự cố và rollback guardian khi coordinator bị gián đoạn. Kịch bản `--backend-only` riêng biệt chủ ý giữ lại guardian ban đầu và chỉ thẩm định thao tác hẹp hơn đó.

Cùng fixture gốc đó cũng thẩm định việc thay thế execution owner bằng `--owner-roundtrip`. Nó xác minh rằng phạm vi dấu vết đã xem xét chứa chính xác ứng dụng counter riêng tư của nó và không có container nào thuộc quyền sở hữu, sau đó sử dụng lệnh dừng stack gắn với digest thông thường. Thao tác tương tự hoạt động với backend cũ được giữ lại và bản ứng viên; fixture này không thẩm định phần mở rộng giữ lại hạ tầng riêng biệt. Nó xác nhận owner cũ tắt sạch sẽ, chọn bản ứng viên thông qua CLI công khai và khởi động lại các dịch vụ OS kiểm thử duy nhất. Stack phải duy trì trạng thái dừng cho đến khi có lệnh khởi động tường minh. Fixture lặp lại trình tự này để rollback, so sánh chính xác nhật ký migration hiện có và kiểm tra rằng mọi tiến trình kiểm thử đã ghi nhận đều đã thoát. Nhật ký của producer được so sánh với các dòng log SQLite bền vững qua cả hai lần thay đổi owner: dấu thời gian và văn bản nhiều dòng phải khớp nhau, không mất mát hay trùng lặp. Mỗi dịch vụ owner/guardian Linux riêng tư được giới hạn ở mức 2 GiB bộ nhớ, một CPU và 128 tác vụ, bao gồm cả các tiến trình con cháu của nó.
Kịch bản này đòi hỏi phải tạm dừng ứng dụng trong một hệ thống cài đặt thực tế; một lần chuyển giao backend thành công không đồng nghĩa với việc đã thẩm định thay thế owner.

Execution owner, guardian và backend đang phục vụ có thể sử dụng ba runtime khác nhau. Hãy quan sát từng vai trò một cách độc lập và thẩm định đúng tổ hợp đó bằng `--initial-guardian` và `--initial-backend`; cả hai đều mặc định sử dụng artifact của owner khi bị bỏ qua. Quá trình rollback sẽ khôi phục từng vai trò ban đầu. Ví dụ, từ thư mục gốc của repository:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Để kiểm nghiệm một stack phát triển và một bản phát hành ứng dụng đã ghim qua cùng quy trình thay thế owner đó, hãy thêm `--application-sdk <installed-package>` và `--application-sdk-commit <full-sha>` vào lệnh. Lấy mã SHA từ bản phát hành ứng dụng đã được xem xét. Trước khi tạo các dịch vụ, fixture xác minh tên gói đã cài đặt, dấu bản dựng sạch và commit. Kết quả ghi nhận commit của framework ứng dụng cùng với commit và mã băm artifact của execution owner. Điều này hỗ trợ việc SDK ứng dụng được phát hành độc lập với controller.

Sử dụng các artifact dùng một lần đã niêm phong được dựng cho máy chủ và đúng phiên bản Node của nó. Fixture sử dụng dữ liệu ứng dụng riêng tư và các job launchd/systemd duy nhất. Linux yêu cầu quyền để tạo các dịch vụ hệ thống cô lập của nó. Quy trình thẩm định gốc trên GitHub bao gồm thay thế owner và rollback với các phiên bản trước đó và ứng viên đã chọn; một serving owner có phiên bản riêng vẫn cần kiểm tra chính xác tổ hợp vai trò của nó trước khi kích hoạt.

Đối với dự án cần một controller MASTER, hãy sử dụng cùng fixture đó với `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Đây là một chế độ riêng biệt với `--owner-roundtrip` và `--backend-only`. Tệp JSON phải thuộc quyền sở hữu hợp lệ, là tệp thông thường, có quyền 0600 và chứa các giá trị `port` và `httpPort` tường minh. Chuẩn bị một cơ sở dữ liệu PostgreSQL loopback riêng biệt và truyền URL của nó qua `OMNITRON_DATABASE_URL`. Kịch bản export hàm `managedMasterScenario(context)`, sử dụng `context.createClient()` cho các dịch vụ công khai, đăng ký các PID con của nó bằng `context.track(...)` và chỉ trả về `{ success: true }` sau khi các kiểm chứng của nó đạt. Fixture chung nắm quyền quản lý vòng đời owner/guardian gốc và dọn dẹp; kịch bản không được khởi chạy thêm daemon ẩn danh nào khác hoặc thực hiện lặp lại các migration. Các fixture cơ sở dữ liệu/kho lưu trữ bên ngoài vẫn thuộc trách nhiệm của bên gọi. Biến Unix `DOCKER_HOST` tường minh được chuyển tiếp tới runtime gốc sau khi đã xóa các bộ chọn ngữ cảnh/TLS Docker xung đột.

Các tệp unit của OS trong fixture được tạo độc quyền và theo dõi theo danh tính, nội dung và quyền truy cập. Một kế hoạch guardian đã kiểm tra chỉ ủy quyền cho đúng bản thay thế chính xác của nó; quá trình dọn dẹp từ chối tệp bị tráo đổi. Điều này bảo vệ các dịch vụ không liên quan ngay cả khi quá trình thiết lập hoặc chuyển đổi bị gián đoạn. Đây là các công cụ thẩm định cô lập, không phải là một đường dẫn kích hoạt thay thế cho môi trường production.

Một đầu dò tính sẵn sàng thất bại sẽ ghi lại giai đoạn chuyển đổi, kết quả và thời lượng riêng biệt của HTTP và owner-RPC, danh tính tiến trình trả về, và độ trễ vòng lặp sự kiện của observer. Hãy kiểm tra `availability-probe-failed` trong đầu ra của lần chạy và `probe-failures.jsonl` trong thư mục fixture được giữ lại. Ứng dụng cũng báo cáo các lần ghi chậm đối với bằng chứng nhật ký kỳ vọng của fixture. `availability-final` và tệp `availability-summary.json` được giữ lại vẫn lưu số lượng probe ngay cả khi một giai đoạn sau đó thất bại. Coordinator bị gián đoạn lưu stdout, stderr và lỗi kết thúc của nó trong `coordinator-result.json`; ngân sách điểm kiểm tra 180 giây của nó bao gồm việc xác minh đầy đủ artifact. Lỗi tiến trình con được báo cáo ngay lập tức thay vì thử lại như kiểm tra readiness. Thời hạn của probe HTTP và RPC không thay đổi. Lỗi tính sẵn sàng vẫn khiến việc thẩm định bị từ chối ngay cả khi các chuyển đổi vòng đời thành công; việc lưu giữ đầy đủ nhật ký là một bước kiểm tra riêng biệt.
Sử dụng [quy trình chuyển đổi guardian](#updating-the-guardian) cho lần cài đặt một lần. Quá trình chuyển giao cụm chỉ bắt đầu sau khi guardian đã hỗ trợ giao thức này. Runtime quản lý đầu tiên phải được cài đặt thông qua một đường dẫn gốc đã được thẩm định riêng, thay vì yêu cầu một guardian cũ hơn thực hiện một lần chuyển giao cụm không được hỗ trợ.

### Xuất bản lô bản dựng lên controller {#publish-the-batch-to-the-controller}

Dựng và thẩm định cùng một commit Git sạch cho từng kiến trúc Linux riêng biệt và đúng phiên bản Node có trong cụm. Nhập các thư mục đã niêm phong dưới tài khoản daemon của controller. Một pipeline phát hành có thể thực hiện bước này một lần cho mỗi biến thể. Nhiều máy chủ có thể dùng chung một bản dựng.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Danh mục riêng tư ghi nhận commit nguồn, nền tảng đích và phiên bản Node, SHA-256 của runtime, SHA-256 của bản lưu trữ nén và số byte. Việc nhập lặp lại cùng một bản dựng là an toàn. Một runtime khác cho cùng một commit và đích đòi hỏi phải giải quyết sự sai khác của bản dựng. Trình xuất bản có thể tiếp nhận các kiến trúc khác mà không cần thực thi tệp nhị phân Node bên trong. Chỉ trình xuất bản cục bộ mới có thể cung cấp các đường dẫn hệ thống tệp.

Node tiếp nhận xác thực các mục trong bản lưu trữ trước khi giải nén và khôi phục quyền của từng tệp thông thường đã xác thực trước khi kiểm tra mã băm runtime đã niêm phong. Các bit thực thi vẫn giữ nguyên ngay cả khi dịch vụ sử dụng `umask 077`; bên tiếp nhận không thay đổi mask trên toàn tiến trình. Các bit chế độ đặc biệt, các mục cho phép group/other ghi, các liên kết ra ngoài cấu trúc lưu trữ đã xác thực và các thay đổi quyền sở hữu đều bị từ chối. Quá trình phân phối không làm thay đổi runtime đang chọn và cũng không khởi động backend.

### Phân phối, xem xét và kích hoạt {#distribute-review-and-activate}

Đối với triển khai canary tiếp nối bằng production, hãy thay thế bằng commit 40 ký tự thực tế và tên các node đã đăng ký. Khi không có đối số node, controller sẽ chọn tất cả các node từ xa đã đăng ký theo thứ tự tên. Controller cục bộ có quy trình chuyển giao riêng của nó.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Đối với một lô đã được thẩm định trong khung thời gian đã lên lịch, việc phân phối, thẩm định và kích hoạt có thể được yêu cầu bằng một lệnh duy nhất.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Với `--stage`, controller đối khớp từng runtime đang phục vụ với đúng một biến thể trong danh mục, truyền nó qua kết nối SSH đã ghi danh và yêu cầu bản cài đặt tiếp nhận xác minh rồi lưu trữ. Việc chuẩn bị trước vẫn giữ nguyên lựa chọn đang hoạt động. Bỏ qua `--stage` để kiểm tra các bản dựng đã được cài đặt thông qua `omnitron backend install <runtime>`. Chỉ một máy đích bị chặn cũng ngăn việc kích hoạt toàn bộ kế hoạch. Một kế hoạch thành công sẽ ghi nhận chính xác artifact rollback, bản ứng viên, phiên bản lựa chọn hiện tại, PID của backend, owner và danh mục ứng dụng. Nó cũng gắn kết digest cấu hình hiệu lực cùng ID và phiên bản chính xác của các thao tác sao lưu. CLI và Console hiển thị các quyền hủy bỏ đó trước khi áp dụng; các bản lưu trữ sao lưu đã hoàn tất sẽ được giữ lại.

Trong Console, mở **Nodes → Managed backend updates → Plan update**. Chọn một commit trong danh mục và chọn các máy chủ theo thứ tự canary, hoặc chọn tường minh **All registered remote nodes**. Một lựa chọn trống không ủy quyền cho toàn bộ cụm. Bật **Stage from controller catalog** nếu cần phân phối. Xem xét kết quả trên từng máy chủ và chọn **Apply reviewed plan**. Tham số `?rollout=<plan-id>` trên URL của Nodes và lệnh `fleet rollout status <plan-id>` cùng trỏ đến một thao tác được lưu bền vững. CLI và Console hiển thị trạng thái tổng thể của lô và kết quả của từng máy đích. Nếu quá trình chuẩn bị bị chặn, hãy kiểm tra máy đích bị ảnh hưởng trong Console hoặc trường `data.targets[].reason` của nó trong `omnitron --json fleet rollout status <plan-id>`. Lý do đó mô tả bước kiểm tra bị lỗi. Ví dụ, nếu guardian báo cáo đang có một thao tác khác đang chạy, hãy kiểm tra thao tác đó trước khi lập một kế hoạch mới. Biên nhận gốc vẫn có sẵn dưới ID của nó.

Bảng điều khiển gói nguồn không gian làm việc nâng cao báo cáo một thao tác legacy riêng biệt.
Sau mỗi lần chuyển giao thành công, controller kiểm tra trạng thái sẵn sàng của ứng dụng và danh tính owner rồi tiếp tục sang máy chủ tiếp theo. Nếu quy trình nghiệm thu của bạn cũng yêu cầu mốc sao chép tiến triển, một giao dịch công khai thành công hoặc người vận hành kiểm tra kết quả, hãy dùng một kế hoạch riêng cho canary. Hoàn tất bước kiểm tra đó trước khi gửi kế hoạch thứ hai cho các máy chủ còn lại. Các phiên quản trị có thể chuẩn bị, khởi chạy và đối soát một đợt rollout. Quyền đọc cho phép người vận hành và người xem theo dõi tiến trình. Mỗi thao tác trên máy chủ đều kiểm tra lại thẩm quyền của quản trị viên khởi xướng.

Một lượt xoay vòng pool khỏe mạnh có thể làm thay đổi PID hoặc digest danh mục sau khi thẩm định. Nếu việc điều phối chưa bắt đầu, hãy tạo một kế hoạch mới và xem xét các danh tính mới của nó. Giữ lại biên nhận gốc để kiểm toán. Một sự từ chối do dữ liệu cũ không phải là bằng chứng cho thấy việc kích hoạt đã xảy ra hay rollback đã chạy. Sau khi điều phối, hãy kiểm tra ID gốc. Theo dõi thao tác vẫn đang chạy và đối soát bất kỳ kết quả nào chưa chắc chắn trước khi tạo một kế hoạch khác.

Quá trình phục hồi tự động tuân theo quyền cấp controller đã được chứng minh của bản kế nhiệm và giữ nguyên cấu hình đã xem xét. Danh sách hủy bỏ của nó trống: rollback không thể hủy các bản sao lưu bắt đầu sau lần xem xét ban đầu. Một lần thử đang hoạt động mới phải kết thúc trước khi rollback có thể rút cạn. Các kế hoạch lịch sử không có sự chấp thuận sao lưu đã xem xét vẫn có thể đọc được, nhưng không thể kích hoạt; hãy chuẩn bị một kế hoạch mới cho giao thức hiện tại.

### Hoàn tác một node đã được chấp nhận {#reverse-an-accepted-node}

Hoàn tác một mục tiêu đang hoạt động ổn định, đã được chấp nhận thành công bằng một ID kế hoạch mới. Chỉ định chính xác
một node và sử dụng đầy đủ commit nguồn trước đó của nó. Runtime được giữ lại của nó đã
được cài đặt sẵn, vì vậy hãy bỏ qua `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Kiểm tra JSON trước khi áp dụng. Xác nhận có chính xác một mục tiêu ở trạng thái sẵn sàng, đồng thời danh tính owner
và PID không thay đổi. Giá trị `previous` của nó phải khớp với runtime đã được chấp nhận. Giá trị
`candidate` của nó phải khớp với chuỗi SHA-256 đầy đủ đã được lưu cho node đó trong biên nhận chuyển tiếp.
JSON hiển thị đầy đủ các mã băm.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Nếu trạng thái sẵn sàng bị suy giảm, hãy dừng các bản cập nhật tiếp theo và kiểm tra vùng chọn (selection), owner cũng như
danh mục tài nguyên (inventory). Đối soát trước các biên nhận ở trạng thái chưa chắc chắn. Quá trình đối soát chỉ quan sát
kết quả mà không hoàn tác nó. Một kế hoạch hoàn tác bị từ chối đòi hỏi phải có một quy trình khôi phục cô lập (fenced recovery)
được rà soát riêng.

### Theo dõi một lô hoặc khôi phục quá trình chuyển giao bị gián đoạn {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Quá trình lập kế hoạch trả về một ID trong khi việc đánh giá điều kiện (qualification) vẫn tiếp tục. Với `--apply`, CLI
sẽ chờ quá trình đánh giá hoàn tất trước khi gửi danh tính đã được rà soát. Sử dụng `--json`
cho tự động hóa và `--request-id <uuid>` khi bên gọi cần lập kế hoạch có tính lũy đẳng (idempotent).
Cùng một ID đó sẽ gắn kết commit được yêu cầu, lựa chọn node và tùy chọn dàn dựng (staging).
Việc đóng client sau khi gửi sẽ vẫn giữ lại công việc đã được chấp nhận trên controller.

Khi kích hoạt thất bại, controller ngừng điều phối các node tiếp theo và ghi lại
kết quả quan sát được. Trước khi điều phối, một sự từ chối sẽ giữ nguyên phiên bản hiện hành.
Một mục tiêu ở trạng thái `failed` có thể mô tả runtime gốc, PID và phiên bản lựa chọn (selection revision)
không thay đổi. Một mục tiêu ở trạng thái `rolled-back` đòi hỏi bằng chứng về việc kích hoạt thành công sau đó quay trở lại
runtime trước đó đã được ghim. Chỉ nhìn thấy artifact trước đó không
chứng minh được việc đã rollback.

Một ứng viên đã được xác nhận nhưng không đạt trạng thái sẵn sàng có thể được bàn giao trả lại khi guardian
vẫn xác minh được quyền sở hữu. Các node thành công trước đó vẫn giữ nguyên phiên bản đã được chấp nhận của chúng.
Do đó, một lô có thể ở trạng thái `failed` trong khi một mục tiêu trước đó có trạng thái
`succeeded` và các mục tiêu sau đó chưa bao giờ được điều phối. CLI và Console lưu giữ các
kết quả theo từng mục tiêu này, bao gồm cả kết quả đối soát có thẩm quyền trong thời gian
việc đọc tiếp theo chưa khả dụng.

Một biên nhận `uncertain` sau khi điều phối sẽ chặn đợt triển khai mới cho đến khi quá trình đối soát
kiểm tra bằng chứng thực tế đang chạy. Quá trình đối soát quan sát node mà không phát lại
quá trình chuyển giao hay sửa chữa một ứng dụng đang không ổn định. Nếu không thể chứng minh danh tính,
thao tác vẫn giữ trạng thái chưa chắc chắn. Sau khi rà soát kết quả cuối cùng, hãy tạo một kế hoạch mới
cho bất kỳ node nào còn lại.

Các cụm đa controller có bầu chọn lãnh đạo yêu cầu cơ chế cô lập phía bên nhận (recipient-side fencing) giữa các leader;
quy trình này từ chối điều phối trong cấu hình đó. Việc nâng cấp execution
owner, thay đổi phiên bản Node hoặc áp dụng các thay đổi lược đồ (schema) đều đòi hỏi một
quá trình chuyển đổi được đánh giá điều kiện riêng biệt. Container Console cục bộ tuân theo
quy trình công bố (publication) của controller tương ứng.

### Bảo toàn tệp service unit {#service-unit-file-preservation}

Quá trình khôi phục Systemd bảo toàn chủ sở hữu và các bit quyền của tệp service đã được rà soát,
kể cả khi chịu ảnh hưởng của umask tiến trình nghiêm ngặt. Quá trình này ghi một tệp thông thường
tạm thời độc quyền, đẩy bộ đệm (flush), kiểm tra lại danh tính và nội dung ban đầu, rồi sau đó
thay thế tệp một cách nguyên tử (atomic) và đẩy bộ đệm thư mục chứa nó. Nếu phát hiện symlink ở một trong hai đường dẫn
hoặc có sự thay đổi đồng thời, quá trình sẽ từ chối thay thế thay vì đi theo liên kết đó.
