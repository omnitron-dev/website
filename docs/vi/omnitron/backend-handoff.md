---
id: "vi/omnitron/backend-handoff"
slug: "/vi/docs/omnitron/backend-handoff"
title: "Thay thế backend"
description: "Thay thế control plane trong khi tiến trình chủ thường trú vẫn giữ lại các tiến trình ứng dụng."
locale: "vi"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "729a057e8c859993"
---

# Thay thế backend {#backend-replacement}

Thực thi thường trú tách rời backend khỏi tiến trình sở hữu các ứng dụng. `omnitron backend upgrade` thay thế backend trong khi tiến trình chủ thường trú vẫn giữ nguyên các PID ứng dụng, pool, tuyến topology cục bộ, watcher và cơ chế ghi log xuống đĩa. Các yêu cầu từ CLI và Console sẽ tạm dừng trong quá trình thay thế và kết nối lại sau đó; đây không phải là tính khả dụng liên tục không gián đoạn của control plane.

Thực thi thường trú là cơ chế tùy chọn (opt-in) trên POSIX. Cơ chế này hỗ trợ vận hành không qua trình quản lý (unmanaged) cũng như các dịch vụ hệ điều hành riêng biệt cho tiến trình chủ thực thi (execution owner) và backend guardian. Bố cục một dịch vụ kiểu cũ sẽ bị từ chối: việc tách (detach) một tiến trình con không thiết lập quyền sở hữu dịch vụ độc lập. Việc thay thế tiến trình chủ hoặc runtime Node của nó vẫn cần một khung thời gian bảo trì ứng dụng.

Để xem phần giới thiệu trực quan về tiến trình chủ, guardian, topology node và các thuật ngữ của Console, hãy bắt đầu với [hướng dẫn kiến trúc](./architecture.md).

## Chọn cơ chế cập nhật {#choose-the-update-mechanism}

| Mục đích | Điểm khởi đầu | Phạm vi giới hạn |
| --- | --- | --- |
| Cập nhật giám sát cục bộ, Console và các stack đã ghi nhận | `runtime update prepare` / `apply` | Xem xét toàn bộ kế hoạch cục bộ và có thể khởi động lại các ứng dụng được liệt kê; xem [cập nhật runtime cục bộ](./cli.md#local-runtime-updates). |
| Thay thế backend thường trú cục bộ | `backend upgrade <sealed-dist>` thông qua trình giám sát cục bộ | Giữ nguyên tiến trình chủ và các tiến trình ứng dụng. Fleet không thể tự cập nhật controller khởi tạo nó. |
| Thay thế các backend được quản lý từ xa | `fleet rollout` hoặc Console **Nodes → Managed backend updates** | Sử dụng các bản build đóng gói kín (sealed build) và một biên nhận bền vững dùng chung giữa CLI và Console. |
| Khởi tạo (bootstrap) một guardian độc lập phiên bản cũ hơn | `backend guardian prepare` gốc và `apply` đã được xem xét | Một khung thời gian riêng biệt đã được kiểm định trước khi sử dụng `kernelHandoff@1`. Giữ nguyên backend và tiến trình chủ đã chọn. |
| Thay thế gói workspace của một host ghép cặp (coupled host) | `fleet upgrade` hoặc Console **Advanced · workspace source bundle upgrades** | Sử dụng hợp đồng host/app kiểu cũ và có thể khởi động lại ứng dụng. Các host được giám sát độc lập bắt buộc phải dùng đường dẫn managed backend. |

Lần chuyển đổi đầu tiên từ một daemon ghép cặp sang một tiến trình chủ độc lập vẫn cần một khung thời gian bảo trì ứng dụng. Cả kế hoạch fleet lẫn bản cập nhật guardian đều không chuyển giao quyền sở hữu ứng dụng sang một tiến trình chủ mới.

Đối với cập nhật runtime cục bộ, tình trạng sức khỏe của từng ứng dụng được `prepare` ghi lại sẽ đóng vai trò là ngưỡng chấp nhận tối thiểu xuyên suốt quá trình `apply` cho đến nghiệm thu cuối cùng. Khi kiểm tra lại mà phát hiện tình trạng sức khỏe kém đi, bản cập nhật sẽ bị từ chối trước bước tiếp nhận hoặc thay đổi tiến trình, đồng thời giữ nguyên kế hoạch đã xem xét. Riêng việc tình trạng sức khỏe tốt hơn không làm thay đổi mã băm xem xét (review digest). Các bước kiểm tra generation, cấu hình, vai trò runtime và hạ tầng vẫn được áp dụng; việc xoay vòng worker vẫn có thể làm mất hiệu lực của generation hoặc danh mục kiểm kê đã xem xét.

Quá trình nghiệm thu cuối cùng bao quát tất cả các vai trò, trạng thái sẵn sàng của ứng dụng, trình theo dõi mã nguồn (source watch), các lượt khởi chạy được giữ lại, Console và hạ tầng gốc trong cùng một thời hạn quan sát. Trạng thái sẵn sàng tạm thời khi khởi động khác với xung đột quyền sở hữu và kết quả không xác định. Một lượt quan sát bị hết thời gian chờ hoặc thất lạc sẽ giữ nguyên biên nhận chưa xác nhận; hãy dùng `runtime update reconcile <digest>` để chấp nhận một ứng viên đang phục vụ đã được quan sát đầy đủ mà không phải khởi động lại lần nữa. Xem [cập nhật runtime cục bộ](./cli.md#local-runtime-updates) để biết quyết định và các lệnh khôi phục.

Quá trình cài đặt dịch vụ gốc trả về kết quả trước khi backend RPC sẵn sàng. Trong thời gian quan sát khởi động đã xem xét, JSON `status` báo cáo `DAEMON_UNAVAILABLE` cùng một trạng thái vắng mặt có cấu trúc (`stopped`, `stale`, `silent`, hoặc `unknown`). Ba trạng thái đầu vẫn ở trạng thái chờ trong phạm vi thời hạn dùng chung; các lỗi truyền tải không xác định và xung đột danh tính sẽ dừng việc nghiệm thu. Việc thiếu RPC không bao giờ được coi là thành công hoặc là quyền cho phép khởi chạy một tiến trình chủ khác.

Trên nhánh `main` hiện tại, quá trình khởi động nguội (cold startup) đảm nhận việc khởi tạo Console thông qua cùng một dịch vụ vòng đời như các lệnh CLI tường minh. Kế hoạch đã xem xét chọn Console đích cho bản cập nhật và đúng Console trước đó cho quá trình khôi phục, kể cả khi backend khôi phục tạm thời mang phiên bản khác. Console đã bị vô hiệu hóa trước đó vẫn tiếp tục bị vô hiệu hóa. Quá trình cập nhật runtime quan sát kết quả này thay vì khởi chạy một lệnh `webapp start` cạnh tranh. Các lần chuyển giao backend nóng (warm backend handoff) giữ lại Console đang phục vụ. Khi quá trình khôi phục cần tài nguyên Console từ một bản phát hành khác, trình khởi động nguội phải công bố `coldConsoleProtocol: 1`. Quá trình khôi phục xác minh năng lực đó và artifact Console được giữ lại trước khi dừng ứng viên; một trình khởi động cũ không hỗ trợ sẽ giữ nguyên biên nhận và các tiến trình để phục vụ việc kiểm tra.

Quá trình khôi phục cũng phải hoạt động ngay cả khi backend chưa từng đạt trạng thái sẵn sàng. `xec update local-stage` build và cài đặt một CLI sửa chữa đóng gói kín mà không chọn kích hoạt nó hoặc yêu cầu một backend đang phục vụ. CLI này có thể khôi phục chính xác một biên nhận cũ hơn mà không cần kích hoạt runtime của chính nó. Trên macOS, một lộ trình khôi phục hẹp sẽ xác minh độc lập một tiến trình chủ ứng viên trống, nhàn rỗi, chưa có chủ quản, guardian của nó, artifact đã chọn và bằng chứng tiến trình gốc. Nó ghi nhận tiến trình chủ đang thu hồi đó trước khi dừng các dịch vụ liên quan, sau đó áp dụng phương án khôi phục của kế hoạch ban đầu. Một backend, ứng dụng, worker còn sống, thao tác đang chờ xử lý hoặc danh tính tiến trình không xác định sẽ khiến lộ trình này bị từ chối. Biên nhận không bao giờ được chỉnh sửa thủ công, và các bước kiểm tra khôi phục backend đang phục vụ thông thường vẫn được duy trì.

Việc tiếp nhận sao lưu (backup admission) của bản cập nhật cục bộ tuân theo biên nhận gốc bền vững xuyên suốt quá trình thay thế và khôi phục backend. Các lịch trình sẽ tiếp tục chạy sau khi một biên nhận kết thúc được lưu bền vững, mà không cần thông báo giải phóng riêng biệt. Các thao tác sao lưu không rõ kết quả vẫn giữ nguyên quyền chiếm giữ tài nguyên của chúng; một bản cập nhật runtime đã hoàn tất không tự động giải quyết các thao tác này.

Hãy xác minh rằng công cụ cập nhật đang thực thi có triển khai hợp đồng này và kiểm tra các vai trò runtime được quan sát độc lập; chỉ riêng việc chuẩn bị hoặc cài đặt một artifact không tự động kích hoạt nó.

## Tính tương thích của tiến trình chủ {#owner-compatibility}

Một RPC envelope tương thích không đồng nghĩa với hành vi vòng đời tương thích. Một backend đóng gói kín sẽ khai báo các hợp đồng tiến trình chủ mà nó yêu cầu; tiến trình chủ sẽ công bố các hợp đồng mà nó triển khai. Hợp đồng `stackControl@1` hiện tại bao gồm ý định stack bền vững (durable stack intent), hàng rào tiếp nhận (admission fence) và xác nhận chấm dứt tiến trình. Thao tác dừng stack và tiếp nhận khởi chạy bao phủ cùng một tiền tố stack đầy đủ, bao gồm cả các ứng dụng được giữ lại có tên lồng nhau kiểu cũ. Cơ chế theo dõi (watch) và khôi phục không thể khởi động lại một ứng dụng như vậy trong khi stack cha của nó đang bị rào chắn (fenced).

Hợp đồng tiến trình chủ tùy chọn `executionScopes@1` tái sử dụng cơ chế bền vững đó cho `{ project, stack, application? }`. Các thao tác Netron nội bộ `inspectExecution`, `stopExecution` và `enableExecution` gắn kết việc dừng một ứng dụng với generation khởi chạy của nó và revision của stack cha. Hàng rào ở cấp con vẫn tồn tại sau khi khởi động lại tiến trình chủ; việc bật lại cấp cha không thể xóa hàng rào này. Để tiếp tục chạy ứng dụng con, cần có đúng revision ý định đã quan sát của nó. Quá trình khôi phục stack đã cài đặt sẽ từ chối một ứng dụng con bị rào chắn riêng trước khi khởi chạy bất kỳ tiến trình nào. Các tiến trình chủ phiên bản cũ hơn sẽ bị từ chối trước khi có bất kỳ thay đổi nào về RPC hoặc trạng thái khôi phục.

Hợp đồng này là một thành phần nguyên thủy của tiến trình chủ. Thao tác `stop` công khai theo tên vẫn điều khiển quá trình thực thi hiện tại mà không ghi nhận hàng rào cấp con bền vững này; không được dùng nó để đảm bảo loại trừ sau khi khôi phục khởi động. Ngoài ra cũng không có bộ chọn trên Console hay CLI để chuyển đổi một ứng dụng giữa cây thư mục làm việc (working tree) và một bản phát hành. Việc kích hoạt tính năng này đòi hỏi một quá trình chuyển đổi tiến trình chủ, độc lập với bản cập nhật backend. Trước khi hạ cấp tiến trình chủ, hãy đối soát tường minh các hàng rào cấp con: một tiến trình chủ kiểu cũ không hiểu được chúng.

Hợp đồng tùy chọn `stoppedStackReconciliation@1` cho phép một lệnh khởi động stack cục bộ tường minh đối soát toàn bộ đồ thị ứng dụng của một stack đã dừng, bất kể nguồn của nó là một bản phát hành đã chọn hay cấu hình phát triển đã đăng ký. Tiến trình chủ xác thực revision hiện tại của cấp cha, mọi generation được giữ lại và sự vắng mặt của các handle tiến trình đang chạy. Nó thu hồi các trình theo dõi mã nguồn lỗi thời và chỉ loại bỏ các đăng ký không có mặt trong đồ thị đã chọn. Log, kho lưu trữ phát hành, hạ tầng và các stack khác vẫn được giữ nguyên vẹn. Thao tác dừng và đối soát dùng chung một ranh giới thực thi đang diễn ra; một lệnh khởi động song song không thể mở lại stack đó.

Controller ghi nhận lựa chọn bản phát hành SQLite hiện có của nó ở phía sau hàng rào dừng bền vững. Một lỗi ghi, phản hồi bị mất hoặc lỗi watcher sẽ để lại stack ở trạng thái bị rào chắn để phục vụ kiểm tra và thử lại hoặc hoàn tác tường minh. Cơ chế tự động khởi động/tiếp tục không bao giờ loại bỏ các đăng ký được giữ lại. Hợp đồng này là tùy chọn đối với việc chuyển giao backend; các tiến trình chủ cũ hơn vẫn tiếp tục hỗ trợ tập thành viên stack không đổi và từ chối thay đổi đồ thị trước khi controller thay đổi lựa chọn. Bản thân việc cập nhật tiến trình chủ vẫn cần một khung thời gian bảo trì ứng dụng. Xem [thay đổi các ứng dụng của một stack cục bộ](./releases.md#changing-a-local-stacks-applications).

Hãy chạy **CLI của ứng viên** với lệnh `backend upgrade <sealed-dist> --check` trước khi lên kế hoạch kích hoạt. Lệnh này xác thực danh tính và các hợp đồng của tiến trình chủ thuộc instance đã chọn trước khi ủy quyền cho guardian hoặc rút tải (drain) backend. Kiểm tra này chạy lại một lần nữa trước khi chuẩn bị chuyển giao, và ứng viên sẽ xác minh độc lập tiến trình chủ của nó trước khi tiếp nhận quyền điều khiển. Một tiến trình chủ cũ không có khai báo năng lực không thể đáp ứng yêu cầu mới. Sự không khớp phiên bản cũng bị từ chối; số phiên bản lớn hơn không mặc nhiên được coi là tương thích ngược.

`backend status --json` cung cấp trường `execution.ownerCapabilities`. Nếu trường này vắng mặt, điều đó có nghĩa là backend không báo cáo các hợp đồng này; một đối tượng rỗng nghĩa là tiến trình chủ của nó không công bố hợp đồng nào. `handoffSupported: true` mô tả cơ chế chuyển giao, chứ không phải tính tương thích với mọi backend tương lai. Nếu thiếu một hợp đồng bắt buộc, hãy giữ nguyên backend hiện tại đang chạy và chuẩn bị một quá trình chuyển đổi tiến trình chủ có kiểm soát kèm theo danh mục kiểm kê ứng dụng, ngân sách thời gian sẵn sàng và phương án hoàn tác. Không bao giờ vượt qua sự từ chối bằng cách thay thế các tệp đang hoạt động hoặc sửa đổi năng lực được công bố.

Bước kiểm tra trước của ứng viên (candidate preflight) có thời hạn 30 giây. Các lỗi xảy ra sẽ lưu giữ mã `BACKEND_PREFLIGHT_*` có cấu trúc kèm theo mã băm runtime, PID tiến trình con, thời gian đã trôi qua, pha nạp được báo cáo gần nhất, trạng thái thoát và stderr giới hạn độ dài. JSON của CLI giữ lại cùng chi tiết lỗi được truyền qua Netron. Thông báo tiến trình nạp chỉ mang tính chất chẩn đoán: việc tiếp nhận vẫn yêu cầu một phản hồi giao thức thành công. Lỗi hết thời gian chờ với pha `not-reported` có nghĩa là không nhận được tiến trình hợp lệ nào; nó không xác định một nguyên nhân cụ thể hay biện minh cho việc kích hoạt ứng viên.

Một bản cập nhật nóng yêu cầu `backendHandoffReviewProtocol: 1` trên cả backend đang phục vụ và guardian của nó. `--check --json` trả về một bản tiếp nhận chỉ đọc chứa danh tính controller, mã băm cấu hình hiệu lực và các lượt thử sao lưu chính xác. Nó có thể kiểm tra một bản sao lưu thuộc quyền sở hữu đã biết trong khi quá trình khôi phục đang ở trạng thái `pending`; nó không công bố chứng nhận sẵn sàng, không hủy tác vụ hay cấp phép thu hồi. Các kết quả không xác định, thao tác khôi phục dữ liệu (restore) và các thao tác ngoại lai vẫn sẽ chặn quá trình xem xét.

Một lệnh `backend upgrade` độc lập là một thao tác tức thời: nó lấy một bản tiếp nhận mới ngay trong lần gọi đó. Lệnh `--check` riêng biệt chỉ là bước kiểm tra, không phải là một sự phê duyệt được lưu lại. Các kế hoạch fleet và local-sync lưu giữ bản tiếp nhận đã xem xét của chúng xuyên suốt các lần gọi.

Việc áp dụng bản tiếp nhận sử dụng các kiểm tra revision compare-and-set trong nhật ký thao tác sao lưu. Một lượt thử đã xem xét và hoàn tất được quan sát mà không chạy lại (replay). Một lượt thử mới hoặc revision đang hoạt động bị thay đổi đòi hỏi một kế hoạch mới. Sau khi rút tải, controller đóng băng điểm kiểm tra (checkpoint) của nó và đối chiếu registry, các định nghĩa hiệu lực, các khai báo hạ tầng đã phân giải và ID gốc, môi trường thực thi, quyền cấp cho tiến trình chủ (owner grant) và danh mục kiểm kê ứng dụng với bản xem xét. Ứng viên kiểm tra hạ tầng gốc dựa trên đúng điểm kiểm tra đã đóng băng đó trước khi thu hồi. Một xác nhận chuẩn bị (prepare acknowledgement) bị mất sẽ không được thử lại: hãy kiểm tra ticket gốc và điểm kiểm tra trước khi tiếp tục.

## Quá trình chuyển đổi đầu tiên {#first-transition}

Chạy `omnitron backend status --json` trước khi lập kế hoạch cập nhật. `mode: coupled` nghĩa là backend trực tiếp sở hữu các worker của nó. Những fork và thread đang chạy đó không thể được chuyển giao sang tiến trình cha khác mà không thay đổi vòng đời của chúng. **Quá trình chuyển đổi đầu tiên yêu cầu một lần khởi động lại ứng dụng có kiểm soát.** Lệnh nâng cấp sẽ từ chối một daemon cũ trước khi rút cạn lưu lượng hoặc dừng bất kỳ thành phần nào.

Trong khung thời gian bảo trì đã được phê duyệt, hãy giữ nguyên cấu hình hiện tại, các đăng ký dự án, danh mục tiến trình đang chạy và bản build trước đó. Gộp phần sau đây vào cấu hình daemon hiện có; không thay thế các thiết lập xác thực hoặc quyền truy cập của nó:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Thư mục phải thuộc quyền sở hữu của người dùng daemon, có quyền `0700` và đủ ngắn cho đường dẫn Unix socket (socket được tạo dài nhất phải nằm gọn trong 100 byte). Các checkpoint và socket sử dụng quyền `0600`. Cấu hình phải có thể tuần tự hóa; các hook thực thi phải nằm trong các module khởi tạo (bootstrap) của ứng dụng.

Bắt đầu từ một artifact backend đã được đóng gói niêm phong và xác minh trạng thái sức khỏe, độ sẵn sàng, các PID tiến trình con, thành viên trong pool và tính toàn vẹn của runtime đã đăng ký. Các worker khởi tạo ứng dụng sử dụng adapter Omnitron và thực thể Titan được cài đặt của chính ứng dụng đó, giữ nguyên danh tính DI độc lập với cây phụ thuộc của backend. Nếu adapter không tương thích hoặc bị thiếu, hệ thống sẽ từ chối kèm thông báo lỗi rõ ràng.

## Build và đóng gói niêm phong {#build-and-seal}

Thực hiện build và kiểm thử trong một bản checkout riêng biệt hoặc thư mục staging. Không bao giờ build lại các dependency ngay bên dưới một ứng dụng đang chạy. Cây mã nguồn phải sạch và backend phải chứa tệp `BUILD.json` hợp lệ.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Trình đóng gói (freezer) sao chép tập bao đóng phụ thuộc runtime đã cài đặt và tệp thực thi Node hiện tại vào một cây thư mục mới thuộc sở hữu của tài khoản thực thể, ghi lại các liên kết gói bên trong artifact và lưu mã băm tệp vào `RUNTIME.json`. Quá trình này không chạy script cài đặt, không nâng cấp gói hay thực hiện thao tác mạng nào. Các đối số tùy chọn `package=compiled-package-directory` chọn các gói workspace đã được build tường minh; phiên bản của chúng phải khớp với đồ thị phụ thuộc đã cài đặt. Hãy giữ lại artifact đã niêm phong hiện tại để phục vụ rollback. Nếu gói có bao gồm Console, kết quả đầu ra đầy đủ của nó phải có mặt tại `webapp/dist/index.html`; thư mục `webapp` không đầy đủ sẽ bị từ chối. Các gói headless sẽ bỏ qua thư mục này. Hãy đưa frontend vào trước khi đóng gói niêm phong thay vì chỉnh sửa một artifact đã cài đặt.

Sử dụng tệp thực thi Node và CLI của chính artifact khi khởi động bản phát hành đó:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Cài đặt cố định và khởi động nguội {#permanent-installation-and-cold-start}

`backend upgrade` cài đặt cả bản ứng viên (candidate) và bản rollback vào kho lưu trữ cố định của thực thể trước khi rút cạn lưu lượng backend. Mỗi thư mục được định danh bằng mã SHA-256 đầy đủ bên dưới `$OMNITRON_HOME/runtime/releases/`. Việc sao chép không bao giờ di chuyển hoặc ghi đè một bản phát hành đang chạy. Tệp thực thi Node, backend và tập bao đóng phụ thuộc đã sao chép được xác thực lại trước khi công bố và thực thi; một thư mục đã tồn tại với nội dung khác sẽ bị từ chối.

Bộ chọn khởi động được lưu trữ theo giao dịch trong `runtime/state.db`, sử dụng kho lưu trữ trạng thái daemon hiện có với độ bền vững SQLite đầy đủ. Nó ghi lại bản phát hành hiện tại, bản phát hành trước đó, phiên bản sửa đổi của bộ chọn và một bản phát hành trình khởi chạy (launcher) được ghim riêng. Một hợp đồng thuê cài đặt độc quyền (exclusive installation lease) ngăn chặn các tiến trình nâng cấp hoặc bộ chọn chạy đồng thời; hợp đồng thuê của trình cài đặt đã chết có thể được khôi phục. Quá trình khởi động nguội dùng chung hợp đồng thuê đó cho đến khi daemon khởi tạo xong, loại bỏ tình trạng tranh chấp giữa chọn phiên bản và tệp PID.

Sau lần nâng cấp thành công đầu tiên, hãy sử dụng điểm vào ổn định:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Đối với một `OMNITRON_HOME` khác, trình khởi chạy nằm trong thư mục `runtime/bin` của thực thể đó và giữ nguyên đường dẫn thực thể. Nó tuân theo bản phát hành đã chọn và sử dụng Node riêng của bản phát hành đó. Các luồng khởi động nền và tiền cảnh thông thường cũng tuân theo bộ chọn này. Một artifact đã chọn bị thiếu, bị chỉnh sửa hoặc không tương thích sẽ gây ra lỗi, tuyệt đối không tự động lùi ngầm về bản checkout mã nguồn.

Khởi động tiền cảnh sẽ giải phóng hợp đồng thuê cài đặt sau khi khởi tạo xong trong khi vẫn giữ tiến trình daemon chạy. Trình khởi chạy chuyển tiếp sang runtime đã chọn sẽ chờ tiến trình đó và bảo toàn mã trạng thái thoát của nó. Bộ kiểm chuẩn CLI gốc bao gồm khởi động nền, khởi động tiền cảnh đã cài đặt và chuyển tiếp từ một runtime khác, bao gồm cả tắt máy qua RPC và lời gọi lặp lại đối với một daemon đang chạy sẵn.

Để chuẩn bị một bản cài đặt trong khi backend và chủ sở hữu thực thi (execution owner) đang dừng:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` chỉ sao chép và xác minh. `select` từ chối nếu backend hoặc chủ sở hữu đang chạy, có một quá trình kích hoạt chưa hoàn tất hoặc có chuyển đổi migration không tương thích. Hãy dùng `upgrade` cho một bản cài đặt thường trú đang chạy. Việc chọn một bản phát hành không phát lại (replay) checkpoint chuyển giao cũ: quá trình khởi động nguội thông thường sẽ đọc sổ đăng ký dự án và cấu hình hiện tại. Một chủ sở hữu đang sống với các ứng dụng hiện có vẫn yêu cầu khôi phục đã được xác thực thay vì đối soát khi khởi động.

Ý định kích hoạt được lưu bền vững trước khi rút lui phiên bản cũ; bộ chọn chỉ commit sau khi hoàn tất kiểm tra độ sẵn sàng công khai và danh tính ứng dụng. Nếu bộ điều phối chết hoặc việc công bố thất bại, quá trình kích hoạt dang dở sẽ chặn khởi động nguội. `backend recover` có thể xác minh và xác nhận một tiến trình kế nhiệm đã sẵn sàng mà không cần khởi chạy bộ điều khiển thứ hai; nếu không, nó sẽ khôi phục bản rollback đã được xác minh sau khi chứng minh backend không tồn tại và danh mục của chủ sở hữu không thay đổi. Các thao tác chẩn đoán và khôi phục quản trị vẫn truy cập được thông qua trình khởi chạy ổn định trong trạng thái này. Sau khi kích hoạt thành công, bản phát hành quản lý đã được kiểm chứng sẽ trở thành trình khởi tạo khôi phục; một bản ứng viên thất bại không thể thay thế nó. Một lần rollback về bản cũ sau đó vẫn giữ lại bản phát hành quản lý đủ năng lực đó.

`execution/active-backend.json` vẫn đóng vai trò là biên nhận chẩn đoán. Cơ sở dữ liệu cài đặt mới là bộ chọn khởi động. Không có cơ chế tự động xóa bản phát hành: giữ lại các bản phát hành đang chọn, rollback và trình khởi chạy, cùng mọi artifact vẫn đang được chủ sở hữu hoặc ứng dụng sử dụng. Cụ thể, việc cài đặt một backend cố định không di dời một chủ sở hữu đang chạy sẵn khỏi artifact ban đầu của nó.

## Thay thế backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` xác thực cả artifact ứng viên lẫn rollback mà không rút cạn các yêu cầu. Quá trình kích hoạt lặp lại bước xác thực trước khi rút lui bản cũ. Các tệp migration cơ sở dữ liệu bị thay đổi sẽ bị từ chối theo mặc định. Việc mở rộng schema chính tương thích đòi hỏi kế hoạch riêng biệt, chính xác như mô tả bên dưới. Quá trình thay thế cũng kiểm tra nhật ký migration hiện có thông qua trình chạy Kysera dùng chung của Omnitron trước khi mở lưu lượng truy cập công khai. Các migration đang chờ, bị thay đổi hoặc không rõ nguồn gốc chưa được phê duyệt sẽ khiến trạng thái sẵn sàng bị từ chối; bước kiểm tra này không bao giờ tạo lịch sử hay áp dụng migration. Các bản ghi cũ không có checksum vẫn được giữ trạng thái chưa xác minh rõ ràng bởi `omnitron migrate verify --daemon`. Việc áp dụng migration riêng lẻ không bỏ qua được bước kiểm tra tính tương thích của artifact.

Quá trình thay thế diễn ra qua các ranh giới sau:

1. Từ chối các phiên SSH đang hoạt động, các lượt truyền tệp, pipeline và quá trình build phát hành. Xử lý nốt các lời gọi RPC, thao tác thuộc tính, tác vụ Netron và đối soát hạ tầng đã được tiếp nhận cho đến khi trả về phản hồi.
2. Xác minh và cài đặt các artifact ứng viên/rollback; xác thực danh tính và đặc tả container gốc. Ghi lại quyền sở hữu dự án, thời gian chờ thử lại (retry backoff), cấu hình giám sát và danh tính ứng dụng vào một checkpoint riêng tư.
3. Tạm dừng thu thập metric định kỳ và đánh giá cảnh báo. Hoàn tất việc thu thập mọi mẫu dữ liệu tiến trình con đã yêu cầu và lưu bền vững lô dữ liệu đã chấp nhận. Chờ các tác vụ cảnh báo đang thực thi hoàn tất ổn định. Khi các bước này thành công, ghi nhận quyền cấp phép bộ điều khiển mới trước khi cho phép thao tác ghi thay đổi đầu tiên của nó. Chủ sở hữu kiểm tra epoch trên các lượt ghi và xác nhận.
4. Chỉ cho rút lui các dịch vụ backend. Chủ sở hữu vẫn tiếp tục chạy các ứng dụng và thu thập log.
5. Khởi động bản ứng viên và tiếp quản hạ tầng hiện có. Mở RPC công khai và tiếp tục thu thập metric khi bản ứng viên đã sẵn sàng.
6. Xác minh độ sẵn sàng công khai, danh tính chủ sở hữu, epoch, PID ứng dụng, thời gian khởi động và số lần khởi động lại. Chỉ khi đó mới hoàn tất việc rút lui bản cũ.

**Nếu quá trình chuyển giao bị quá thời gian trước khi rút lui.** Backend đang phục vụ sẽ tiếp tục thu thập metric.
Kiểm tra `omnitron --json backend installation` để xem có quá trình kích hoạt chưa hoàn tất hay không và
`omnitron --json status` để xem thế hệ của chủ sở hữu và ứng dụng.
`omnitron --json metrics` hiển thị lần ghi đã commit gần nhất, các mẫu đang chờ trong hàng đợi và
số lượng đã bị loại bỏ trong tiến trình này.

Một backend đang phục vụ được build từ `0f4b697b` hoặc các phiên bản hậu duệ sẽ báo cáo chính xác nó đang
chờ gì tại mốc thời hạn 30 giây. Ví dụ, `child metric sampling` xác định một lượt lấy mẫu đang
tồn đọng, `metric storage flush` xác định quá trình ghi bền vững, và
`writing the firing delivery receipt` xác định một thao tác ghi cơ sở dữ liệu sau khi cảnh báo
đã được gửi. `pendingSamples` và `writing` hiển thị hàng đợi metric tại thời điểm đó.
Quá trình lưu bền vững metric có thể hoàn tất trong khi thông báo vẫn đang được chuyển phát.
Các bản build cũ hơn chỉ báo cáo một lỗi quá thời gian metric chung cho tất cả các khoảng chờ này.

Một pool có thể thay thế worker sau khi chuyển giao theo chính sách tái chế thông thường của nó. Hãy đối chiếu danh mục được ghi lại tại thời điểm chuyển giao trước tiên. Đối với thay đổi PID xảy ra sau đó, hãy đối khớp ID worker trong log của chủ sở hữu với lý do tái chế của nó (ví dụ: `max_lifetime`) và mã thoát của nó.

Một bản ứng viên thất bại sẽ bị dừng và artifact trước đó được khởi động lại dưới một epoch mới. Quá trình rollback không tái sử dụng quyền cấp phép cũ. Việc không chứng minh được danh tính hoặc bảo toàn danh mục sẽ dừng khôi phục tự động thay vì phỏng đoán tiến trình nào cần kết thúc hoặc khởi chạy lại.

Một dịch vụ đã thất bại trước khi tạo container có thể chuyển giao trạng thái thất bại của nó khi bước kiểm tra Docker gốc xác nhận rằng container đó không tồn tại. Checkpoint ràng buộc sự vắng mặt đó tách biệt với dịch vụ mong muốn và lỗi của nó; bản ứng viên sẽ xác minh lại lần nữa và giữ nguyên trạng thái thất bại. Một Docker daemon không khả dụng không phải là bằng chứng về sự vắng mặt. Một container từng được quan sát thấy nay bị mất, danh tính/đặc tả container bị thay đổi hoặc checkpoint cũ không có bằng chứng này vẫn sẽ bị từ chối chuyển giao. Chuyển giao không sửa chữa hạ tầng hay biến một dịch vụ đang lỗi thành khỏe mạnh.

### Xác minh biên nhận mount trước đó {#historical-mounts}

Một số backend cũ hơn đã ghi nhận các mount theo đúng thứ tự do Docker trả về.
Trong quá trình chuyển giao, bản ứng viên kiểm tra từng container được giữ lại một lần. Nếu phép
so sánh chuẩn hóa (canonical comparison) có sai khác, bản ứng viên có thể đối chiếu toàn bộ
biên nhận trước đó với cùng các quan sát theo thứ tự ban đầu của chúng.
Nó không thể trộn lẫn các định dạng so sánh giữa các dịch vụ hoặc thử các thứ tự thay thế khác.

Sau khi khớp, bộ giám sát sẽ sử dụng các phép so sánh chuẩn hóa. Nó giữ lại phê duyệt
ban đầu cho quá trình khôi phục và kiểm tra lại các tài nguyên khi quay trở lại. Nếu thiếu
bằng chứng bắt buộc, quá trình chuyển giao sẽ dừng. Một tệp gateway bị thay đổi cần một
[bản cập nhật cấu hình đã được rà soát](./releases.md#prepare-gateway) riêng biệt. Chỉ riêng một
container đang chạy không thể chứng minh được các worker của nó đã nạp cấu hình nào.

## Khôi phục sau sự cố sập backend {#recovery-after-a-backend-crash}

Một backend thường trú đã đóng kín duy trì một nhật ký khôi phục riêng tư bên cạnh socket chủ sở hữu, tại `execution/recovery.db`. Nó tái sử dụng kho lưu trữ SQLite của daemon với `synchronous=FULL`. Trước khi thay đổi sổ sách theo dõi quyền sở hữu, nó làm mất hiệu lực chứng chỉ trước đó một cách bền vững; nếu ghi thất bại, thao tác thay đổi sẽ bị từ chối. Ảnh chụp nhanh cuối cùng vẫn được giữ lại riêng tư để chẩn đoán nhưng không bao giờ được chấp nhận làm chứng chỉ khôi phục hiện tại.

Cứ mỗi năm giây, một backend ở trạng thái yên tĩnh sẽ đọc sổ sách theo dõi chủ sở hữu, sổ đăng ký dự án và hạ tầng của mình mà không làm cạn lưu lượng đi vào, cấp phát container hay tạm dừng ứng dụng. Nó chỉ công bố một thế hệ ổn định không còn thao tác thay đổi thực thi hay thao tác vòng đời nào chưa hoàn tất. Các phiên SSH, luồng truyền tải, pipeline và bản dựng đang hoạt động sẽ ngăn cản việc cấp chứng chỉ. Các ảnh chụp nhanh không thay đổi sẽ không được ghi lại. `execution.recovery` báo cáo `pending`, `ready` hoặc `unavailable` kèm theo lý do; một thao tác đang chờ xử lý không phải là lỗi sức khỏe của ứng dụng.

Chạy `omnitron backend recover` không kèm điểm kiểm tra để khôi phục một backend bị sập từ chứng chỉ hiện tại của nó. Lệnh này từ chối bộ điều khiển đang sống, quá trình kích hoạt chưa hoàn tất, tạo tác được chọn chưa được xác minh hoặc khác biệt, sổ đăng ký dự án bị thay đổi từ bên ngoài, quyền cấp cho chủ sở hữu/bộ điều khiển bị thay đổi, hoặc bất kỳ sự khác biệt nào trong danh mục ứng dụng đã ghi nhận. Quá trình tiếp nhận hạ tầng kiểm tra thông số container thực tế trước khi sẵn sàng công khai. Quá trình khôi phục lấy một quyền cấp có rào chắn mới và sử dụng cùng đường dẫn thay thế đã được xác thực như một bản cập nhật có kế hoạch; nó không bao giờ phát lại quá trình khởi động ứng dụng hoặc di trú dữ liệu.

Sự cố sập trong quá trình thay đổi có thể khiến trạng thái khôi phục chưa được chứng nhận. Danh mục tiến trình bị thay đổi, bao gồm cả việc ứng dụng khởi động lại sau khi cấp chứng chỉ, cũng đòi hỏi phải đối soát thay vì tự động tiếp nhận. Hãy sử dụng lý do được báo cáo và nhật ký riêng tư để điều tra; không được dừng một chủ sở hữu đang sống chỉ để vượt qua kiểm tra. Nếu bản thân quá trình khôi phục bị gián đoạn sau khi chuẩn bị quyền cấp, bản cài đặt runtime sẽ ghi lại điểm kiểm tra bàn giao tường minh cho `omnitron backend recover /absolute/private/handoff-ID.json`.

Bản thân nhật ký không tự cài đặt trình giám sát của hệ điều hành hay cam kết khôi phục sau sự cố chủ sở hữu/máy chủ. Chế độ không được quản lý vẫn cần người vận hành hoặc bộ điều khiển bên ngoài gọi lệnh khôi phục sau khi chứng minh được backend đã ngừng hoạt động.

## Giám sát hệ điều hành độc lập {#independent-os-supervision}

Khi bật `executionHost.enabled`, lệnh `omnitron service install --prepare` ghi một kế hoạch có thể xem xét trước vào `runtime/supervision-plan` mà không dừng các tiến trình hay nạp các dịch vụ hệ điều hành. Kế hoạch này chứa cấu hình runtime riêng tư và định nghĩa của cả hai dịch vụ. Đối với một backend đang chạy, bước chuẩn bị yêu cầu chứng chỉ khôi phục hiện tại của nó và lấy biến môi trường từ tiến trình đó. Nó chờ tối đa 15 giây cho một chứng chỉ đang chờ xử lý, đồng thời giải phóng quyền thuê cài đặt giữa các lần thử để tiến trình phát hành có thể tiếp tục chạy. Mỗi lần thử đều lặp lại các bước kiểm tra tiếp nhận; chứng chỉ phải khớp với cả PID backend hiện tại lẫn runtime đã chọn. Nếu hết thời gian chờ, hệ thống sẽ báo cáo lý do từ chối cụ thể và không xuất bản kế hoạch dở dang nào. Quá trình chờ này không bao giờ dừng tiến trình hay bỏ qua bước xác thực khôi phục. Quá trình cài đặt sẽ giữ nguyên môi trường đã chuẩn bị xuyên suốt khoảng tạm dừng thay vì thay thế bằng các giá trị từ shell thực hiện cài đặt. Một owner chưa được quản lý đang hoạt động không thể thay đổi quyền sở hữu dịch vụ hệ điều hành tại chỗ: hãy thực hiện tắt hệ thống ban đầu có kiểm soát trước khi chạy `omnitron service install`. Quá trình cài đặt từ chối khi phát hiện backend hoặc owner đang chạy thay vì ngầm dừng chúng.

Kế hoạch mặc định gắn cả hai vai trò vào runtime đã chọn. Để chuẩn bị một
owner đã cài đặt khác, hãy dùng `omnitron service install --prepare --owner-runtime <sha256>`.
Trình xác minh artifact thông thường sẽ kiểm tra các byte đã niêm phong, khả năng tương thích gốc và
năng lực thực thi của nó so với backend đã chọn. Kế hoạch ghi lại cả hai mã băm
và kết xuất từng vai trò từ tệp thực thi riêng của nó; quá trình cài đặt yêu cầu cùng mã băm của owner,
mã băm của backend đã chọn và phạm vi dịch vụ. Điều này cho phép một tổ hợp khôi phục
đã được thẩm định rõ ràng mà không cần chỉnh sửa các tệp dịch vụ được tạo ra. Nó không thiết lập tính tương thích của ứng dụng hay lược đồ
dữ liệu: hãy thẩm định riêng những yếu tố đó, bao gồm mọi giới hạn của tính năng theo dõi mã nguồn.

Sau khi dừng instance, hãy chạy lại `omnitron service install --prepare` để
xem xét một owner đã cài đặt khác hoặc backend mới được chọn. Bước chuẩn bị sẽ xác thực
cấu trúc, instance, thư mục thực thi, phạm vi dịch vụ và danh tính vai trò gốc của
kế hoạch đã lưu. Nó sao chép chính xác môi trường riêng tư đã lưu, bao gồm cả các
secret, ngay cả khi shell đang chạy chuẩn bị không có các biến tương ứng. Bản ghi
đã lưu không hợp lệ sẽ bị từ chối; bước chuẩn bị không thay thế nó bằng các giá trị mặc định của shell.
Hãy xem xét kế hoạch mới trước khi cài đặt. Quá trình cài đặt vẫn sẽ từ chối các lựa chọn owner
hoặc backend đã thay đổi cho đến khi một bước chuẩn bị tường minh ghi nhận các ràng buộc đó.

Bước chuẩn bị và bước cài đặt dùng chung khóa thao tác runtime. Quá trình cài đặt cũng
yêu cầu các job launchd phải ở trạng thái đã gỡ nạp, hoặc các unit systemd phải ở trạng thái không hoạt động và không có job nào
đang chờ trong hàng đợi, đồng thời kiểm tra lại bằng chứng tiến trình trước khi ghi các tệp đang hoạt động. Kết quả truy vấn hệ điều hành
không xác định sẽ khiến cài đặt bị từ chối. Đối với một khung bảo trì owner theo kế hoạch, trước tiên phải đảm bảo có sẵn
chứng chỉ khôi phục ở trạng thái sẵn sàng, guardian ở trạng thái sẵn sàng không có thao tác nào đang chờ xử lý, và lựa chọn
runtime đã ổn định; một chứng chỉ có thể chuyển sang trạng thái sẵn sàng trước khi quá trình bàn giao hoàn tất.

Đối với khung bảo trì owner, hãy xem xét và dừng từng stack ứng dụng bằng lệnh
`stack stop <project> <stack> --keep-infrastructure --dry-run`, sau đó thực thi
cùng chế độ đó kèm theo mã digest đánh giá của nó. Thao tác này giữ lại các cơ sở dữ liệu, bộ nhớ đệm, các container khác của
stack, quyền sở hữu và các bản phát hành đã chọn, đồng thời vô hiệu hóa bền vững việc tiếp tục chạy
ứng dụng và chặn các lượt khởi động watcher/khôi phục. Hãy xác nhận tiến trình đã thoát và kiểm tra mọi
biên nhận trên từng node trước khi tắt các dịch vụ owner gốc. Không thay thế bằng lệnh
dừng toàn bộ stack khi kế hoạch yêu cầu hạ tầng phải tiếp tục sẵn sàng.
Bản thân các container được giữ lại không chứng minh được độ an toàn khi khôi phục ứng dụng hay lược đồ dữ liệu;
hãy thẩm định riêng từng bản phát hành chính xác và quy trình khôi phục miền nghiệp vụ. Sau khi owner mới được
xác minh, hãy khởi động tường minh các bản phát hành đã xem xét và kiểm tra tình trạng hoạt động của chúng. Việc khởi động lại backend
hoặc owner không được phép âm thầm hoàn tác trạng thái dừng bảo trì.

Owner chạy trong `dev.omnitron.owner` trên macOS hoặc `omnitron-owner.service` trên Linux. Dịch vụ daemon hiện có chạy một guardian, thực thể sở hữu tất cả các thế hệ backend. Nó sử dụng cùng các hàm thay thế và khôi phục có chứng nhận như CLI. Các thao tác nâng cấp và khôi phục từ CLI được ủy quyền thông qua Unix socket riêng tư của nó, nhờ vậy một tiến trình kế nhiệm khởi chạy từ shell không thể thoát khỏi sự giám sát của hệ điều hành. Danh tính điều khiển riêng tư của backend đã chọn sẽ xác định thư mục gốc instance của nó trước khi tra cứu supervisor; một socket công khai tùy chỉnh không bao giờ bị chuyển hướng về instance mặc định của shell gọi lệnh. Quá trình khôi phục lấy thông tin instance từ checkpoint đã xác thực hoặc nhật ký đã được chứng nhận và kiểm tra thư mục thực thi của nó. Guardian từ chối yêu cầu nâng cấp hoặc khôi phục của một instance khác. Không có endpoint HTTP công khai nào để lộ socket này.

Một lượt kiểm tra tình trạng định kỳ của guardian không đại diện cho thao tác của người vận hành. Một lệnh có thể giữ chỗ tiếp nhận trong khi lượt kiểm tra chỉ đọc đó hoàn tất, tối đa mười giây. Lệnh thứ hai, quá trình khôi phục đang hoạt động hoặc lệnh tắt sẽ bị từ chối. Quy trình tiếp nhận lặp lại các bước kiểm tra cô lập trước khi bắt đầu công việc. Một lệnh đã quá thời gian chờ sẽ không bao giờ được thực thi sau đó, và `operationPending` bao gồm cả lệnh đang giữ chỗ. Bản sửa lỗi nằm trong bản thân guardian: chỉ thay thế backend không thể cập nhật hành vi tiếp nhận của một guardian phiên bản cũ hơn.

Trước khi chấp nhận owner được quản lý, backend xác minh các PID chính của launchd/systemd gốc, tiến trình cha guardian của nó và trên Linux là các cgroup riêng biệt giữa owner và backend. Chỉ riêng cấu hình hoặc cờ môi trường không thể thiết lập sự cô lập. Các điểm đầu vào dịch vụ xác minh artifact được gắn cố định trước khi import runtime. Các backend ứng viên vẫn nằm trong nhóm tiến trình của guardian; các tiến trình owner và ứng dụng vẫn nằm trong dịch vụ riêng của chúng.

Nếu backend bị chết, guardian chỉ khôi phục nó từ một checkpoint đã được chứng nhận hoặc một lượt kích hoạt bị gián đoạn đã được ghi nhận. Nếu guardian bị chết, hệ điều hành sẽ khởi động lại nó và các bước kiểm tra quyền sở hữu tương tự được áp dụng. Các lần thử khôi phục sử dụng thời gian chờ lùi có giới hạn và giữ nguyên lý do khi không thể chứng minh được trạng thái. `omnitron service status` đọc dữ liệu chẩn đoán của guardian ngay cả khi backend không khả dụng; các tệp riêng tư `execution/supervisor.log`, `supervisor-state.json` và `backend-startup.log` cung cấp bằng chứng nền tảng. Một backend đang sống nhưng chưa được xác minh sẽ không bao giờ bị nhân bản hay bị tắt tự động.

Dịch vụ owner chủ đích không tự khởi động lại sau sự cố sập trong cùng một lần khởi động máy chủ. Một số ứng dụng kiểu cũ sử dụng các nhóm tiến trình riêng biệt, do đó một owner mới không thể mặc định rằng toàn bộ tiến trình của phiên bản tiền nhiệm đã biến mất. Một biên nhận bền vững phân biệt giữa tắt sạch sẽ, một lần khởi động máy chủ mới và quyền sở hữu không chắc chắn. Hãy đối soát các tiến trình còn sống trước khi khôi phục owner; chỉ thay đổi biên nhận không phải là đối soát. Lệnh `omnitron down` thông thường dừng cả hai dịch vụ lẫn các ứng dụng, và `omnitron up` khởi động lại chúng. Các lượt khởi động lại của hệ điều hành chỉ dành cho backend sẽ giữ lại các ứng dụng khi có sẵn một checkpoint đã được chứng nhận.

Đối với phạm vi hệ thống, hãy chuẩn bị bằng tài khoản owner của instance không có quyền root với `omnitron service install --scope system --prepare`, sau đó nhờ quản trị viên cài đặt các tệp unit đã xem xét vào đúng các đường dẫn được báo cáo. Các unit hệ thống chỉ định tường minh tài khoản đó. Không chuẩn bị runtime ứng dụng dưới quyền root hoặc sao chép secret vào các chỉ thị biến môi trường của unit. Bản ghi giám sát riêng tư giữ lại các giá trị biến môi trường runtime cần thiết; các định nghĩa unit chỉ mang đường dẫn của instance.

### Di chuyển một node Linux hiện có {#migrating-an-existing-linux-node}

Một daemon gắn kết tự sở hữu các tiến trình ứng dụng của nó. Lần chuyển đổi đầu tiên sang các dịch vụ hệ thống độc lập đòi hỏi phải khởi động lại ứng dụng có kiểm soát. Các lần thay thế **backend** tiếp theo giữ nguyên owner, các PID ứng dụng và các ràng buộc phụ thuộc runtime. Bản thân việc thay thế owner vẫn yêu cầu một khung bảo trì.

Chuẩn bị một bản sao đã niêm phong sử dụng tệp thực thi Node và các gói phụ thuộc đã cài đặt của node đó. Trước khi dừng bất cứ thứ gì, hãy xác thực các trình đọc bootstrap ứng dụng, tình trạng vận hành, quyền truy cập socket riêng tư, danh tính supervisor gốc và môi trường đã lưu. Lưu lại cấu hình cũ, các định nghĩa unit, đăng ký dự án và các bản sao lưu SQLite trực tuyến; chuẩn bị các unit owner/backend mới cùng một quy trình rollback cụ thể song song với bản cài đặt đang chạy.

Việc thay thế owner cũng yêu cầu kiểm tra khả năng khôi phục nguội của ứng dụng theo cả hai
chiều. Hãy chạy bước tiếp nhận bản phát hành thông thường dựa trên các đăng ký dự án
thực tế, đầu vào cấu hình và các gói lưu trữ đã chọn cho cả bản ứng viên lẫn
bản rollback. Launch handle được giữ lại của một ứng dụng đang chạy không chứng minh được rằng một
owner mới có thể nạp bản phát hành của nó sau khi các đầu vào đó thay đổi. Chỉ riêng các kiểm tra
bàn giao backend thành công không đủ để thẩm định khả năng khôi phục đó. Hãy xử lý sự sai lệch khai báo
trước khung bảo trì; không bỏ qua bước xác minh mã digest trong quá trình khôi phục.

Các tiến trình con bootstrap và các pool sử dụng `cwd` đã khai báo của ứng dụng, quay về
thư mục dự án nếu không có. Các tệp bền vững thuộc về vị trí đó hoặc một thư mục
dữ liệu được cấu hình tường minh, tuyệt đối không nằm trong runtime đã niêm phong của owner. Hãy xác thực
ranh giới này bằng các tiến trình con thực tế; một mã băm gói không đổi không phải là lý do để chấp nhận
các lượt ghi ngoài ý muốn vào cây thư mục runtime đã cài đặt.

Giữ nguyên tài khoản instance hiện có, thư mục home và các ràng buộc phụ thuộc của ứng dụng. Việc chuyển đổi một bản cài đặt cũ thuộc quyền sở hữu của root sang tài khoản khác là một quá trình di chuyển tách biệt: nó có thể ảnh hưởng đến tệp ứng dụng, thông tin xác thực và quyền truy cập container. Luồng tự động `service install --prepare` tiếp tục yêu cầu một tài khoản không có quyền root cho các bản cài đặt hệ thống mới. Một quá trình di chuyển có quản trị viên xem xét đối với instance hiện có thuộc quyền sở hữu của root phải giữ lại tường minh danh tính đó và các đường dẫn điều khiển riêng tư; nó không cho phép chạy daemon thứ hai hay dùng chung socket.

Trong khung bảo trì đã được phê duyệt, hãy tắt tính năng theo dõi tệp, dừng các ứng dụng một cách nhẹ nhàng, xác minh các tiến trình của chúng đã thoát, sau đó ngừng hoạt động daemon cũ. Bật chế độ thực thi thường trú, chọn runtime đã niêm phong và cài đặt hai dịch vụ được giám sát độc lập. Khởi động owner trước backend. Xác nhận danh mục ứng dụng ban đầu, tình trạng vận hành, chứng chỉ khôi phục đã sẵn sàng, các cgroup gốc tách biệt và việc chuyển giao nhật ký bền vững trước khi chuyển sang một node khác.

Lập kế hoạch riêng cho việc khởi động tiến trình và trạng thái sẵn sàng của miền nghiệp vụ. Một bộ xử lý luồng có thể
đang trực tuyến trong khi vẫn đang tái tạo một cửa sổ quan sát hoàn chỉnh; một kết nối khỏe mạnh
hay một PID đang chạy không phải là bằng chứng cho thấy đầu ra của nó đã sử dụng được. Hãy thiết lập ngân sách
nghiệm thu dựa trên yêu cầu dữ liệu thực tế, độ trễ khởi động và nhịp lấy mẫu của khối lượng công việc.
Ví dụ, một cửa sổ đầu vào năm phút có thể cần thêm trọn vẹn một phút
ở ranh giới. Một ngưỡng timeout kiểm tra tình trạng chung chung bốn phút sẽ ép phải
rollback không cần thiết và tạo ra một khoảng trống thứ hai trong dữ liệu đầu vào đó.

Ghi lại lượt kiểm tra đang chờ mới nhất, lý do của nó và thời gian chờ đã trôi qua. Một kết nối
thành công sau đó sẽ thay thế lỗi socket trước đó trong phần chẩn đoán; đừng
báo cáo lỗi cũ đó khi tình trạng miền nghiệp vụ mới là yếu tố chặn thực sự. Hãy giữ nguyên
kết quả kiểm tra tình trạng ban đầu và tạm giữ các đầu ra phụ thuộc cho đến khi kiểm tra đạt. Không bao giờ
ngụy tạo tính đầy đủ, phát lại một dự báo đã lỡ, hoặc liên tục khởi động lại một bộ thu thập
đang khỏe mạnh chỉ để xóa cảnh báo cửa sổ dữ liệu. Hãy đưa cùng các yêu cầu về trạng thái sẵn sàng đó
vào bước xác minh rollback. Nếu việc khôi phục runtime đã thành công nhưng trạng thái sẵn sàng dữ liệu
vẫn đang chờ, hãy báo cáo tách biệt hai trạng thái đó và xác minh việc khôi phục trước khi đóng
hồ sơ bảo trì.

Thao tác rollback khôi phục lại quyền sở hữu dịch vụ, cấu hình và runtime được giữ lại. Trước tiên nó phải chứng minh được rằng owner mới và các tiến trình ứng dụng của nó đã dừng hẳn. Hãy giữ lại các nhật ký mới được ghi, các xác nhận sao chép và dữ liệu ứng dụng: không khôi phục đè bản chụp nhanh SQLite trước khi chuyển đổi lên chúng. Giữ lại các nhật ký runtime và nhật ký thực thi của lần chuyển đổi thất bại để phục vụ chẩn đoán.

Việc triển khai ứng dụng từ xa nhận diện một backend được quản lý đã niêm phong và ổn định thông qua runtime đã chọn, tiến trình cha guardian gốc và các cgroup owner/backend tách biệt. Một lựa chọn cũ hoặc tiến trình không khớp sẽ bị từ chối. Quy trình `fleet upgrade` dạng gắn kết sẽ từ chối một node được giám sát độc lập trước khi dừng hoặc gắn lại bất kỳ ứng dụng nào. Hãy sử dụng `fleet rollout` cho các backend được quản lý từ xa đã đăng ký và `backend upgrade <sealed-runtime>/packages/0/dist` cho supervisor cục bộ. Giữ lại các gói framework vẫn đang được các ứng dụng tham chiếu.

## Metadata checksum trên các migration hiện có {#checksum-metadata-on-existing-migrations}

Việc thêm một checksum được khai báo vào một procedural migration hiện có không làm thay đổi thao tác schema của nó. Bước kiểm tra tương thích dùng chung cho cả lựa chọn nguội (cold selection) và thay thế backend chỉ chấp nhận thay đổi này khi toàn bộ tệp và thư mục migration không đổi và cú pháp thực thi của registry giống hệt nhau sau khi loại bỏ các thuộc tính checksum dạng literal đó. Tên, thứ tự, các binding `up`/`down` được import và các tham chiếu SQL migration phải giữ nguyên. Các mục động, thân hàm bị thay đổi, hook, câu lệnh bổ sung và việc thay thế một checksum đã được khai báo từ trước đều bị từ chối. Quá trình kiểm tra phân tích cú pháp các registry mà không import chúng hay thực thi mã migration.

Một guardian phiên bản cũ hơn vẫn so sánh toàn bộ registry từng byte một. CLI của bản ứng viên sẽ giải thích giới hạn này trước khi thực hiện drain bất kỳ thành phần nào. Hãy sử dụng [quy trình chuyển đổi guardian hiện có](#updating-the-guardian) để cài đặt một guardian có `migrationChecksumMetadata: 1`, đồng thời giữ nguyên backend đang chọn, execution owner và các tiến trình ứng dụng. Sau đó chạy lại `backend upgrade --check` và quy trình chuyển đổi backend đã được rà soát. Thao tác này không yêu cầu thay thế owner; các thay đổi năng lực owner khác vẫn là một thao tác bảo trì riêng biệt.

Không có hàng nào trong lịch sử migration bị ghi đè hay tiếp nhận bởi bước kiểm tra tương thích này. Các checksum giá trị null trong lịch sử vẫn giữ trạng thái chưa xác định, bao gồm cả thời điểm thực thi ban đầu của chúng. Việc rollback về một registry cũ hơn có thể loại bỏ các khai báo checksum, nhưng không bao giờ xóa các checksum đã được ghi nhận trong cơ sở dữ liệu. Runtime cũ hơn đó có thể không xác minh được các khai báo này; nó không được phép được báo cáo như bằng chứng toàn vẹn mới. Các thay đổi về SQL/schema vẫn yêu cầu schema plan riêng ở bên dưới.

## Mở rộng schema tương thích {#compatible-schema-expansion}

Thay đổi schema và thay thế backend là các thao tác tách biệt. `omnitron backend schema prepare` đọc cơ sở dữ liệu của master đang chạy và lưu một plan riêng tư; `omnitron backend schema apply` áp dụng hoặc tiếp tục plan đó dưới cùng một advisory lock của Kysera như các migration thông thường của Omnitron.

Nếu launcher đang hoạt động có từ trước khi có các lệnh này, hãy gọi trực tiếp bản ứng viên đã được xác minh: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Chỉ riêng việc cài đặt một artifact không tự động chọn nó hay cập nhật launcher đang chạy. Sau khi kích hoạt backend thành công, launcher ổn định sẽ sử dụng bản phát hành đã chọn.

Trước khi prepare, hãy kích hoạt một cầu nối tương thích (compatibility bridge) hỗ trợ giao thức mở rộng schema phiên bản 1 trong khi vẫn giữ nguyên migration registry hiện có. Đối với các dịch vụ độc lập, hãy cập nhật guardian lên một bản phát hành hiểu được schema plan. Cả hai bước đều giữ nguyên execution owner và các tiến trình ứng dụng. Một backend cũ không có giao thức tương thích sẽ bị từ chối.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Quá trình chuẩn bị (prepare) cài đặt bản ứng viên đã được niêm phong (sealed candidate) mà không chọn hoặc chạy nó làm backend. Từ Omnitron 0.4.13, bước này sử dụng cùng quy trình rà soát quyền sở hữu mới nhất như bàn giao backend: một bản sao lưu đã biết thuộc sở hữu cục bộ có thể tiếp tục chạy trong khi cơ sở dữ liệu được kiểm tra. Bước rà soát này không hủy bản sao lưu cũng như không chứng nhận khả năng khôi phục. Việc áp dụng schema vẫn yêu cầu một chứng chỉ khôi phục trạng thái rảnh (idle recovery certificate) hiện hành; chỉ riêng bước chuẩn bị không cấp phép chạy bất kỳ DDL nào. Plan xác định đầy đủ mã băm của cả hai runtime, instance, định danh cơ sở dữ liệu và schema PostgreSQL thực tế, phần thân migration không đổi, registry theo thứ tự, các checksum mới chính xác, lịch sử hiện tại và owner được giữ lại. Plan không chứa mật khẩu cơ sở dữ liệu. Chỉ những migration được khai báo tường minh là phần mở rộng tương thích ngược trong chính sách đã rà soát của bản ứng viên mới đủ điều kiện. Chỉ một tên tệp mới thôi là chưa đủ. Chính sách 0.4.13 được công bố bao gồm kết quả biên nhận sao chép (replication receipt outcomes), lịch sử chỉ số (metric history), cluster lease và các bản ghi tiếp nhận pipeline có thể null (nullable pipeline admission records). Mỗi bản ứng viên khai báo các phần mở rộng được hỗ trợ trong `schema-expansion-policy.ts`. Việc rollback runtime giữ lại các cột được thêm bổ sung và dữ liệu của chúng. Nó không được chạy down migration mang tính phá hủy để xóa các yêu cầu đã rà soát hoặc lịch sử khôi phục. Hãy kiểm định runtime rollback được giữ lại với schema đã mở rộng và public DTO projection của nó.

Bước apply xác minh lại instance đang chạy và lựa chọn hiện tại một lần nữa. Nó phát hành bền vững biên nhận tương thích chính xác **trước khi** thực thi DDL, sau đó kiểm tra lại lịch sử trên kết nối đang giữ khóa của Kysera. Thời gian chờ lấy khóa cơ sở dữ liệu được giới hạn tối đa 5 giây cho mỗi khóa và 60 giây cho từng câu lệnh riêng lẻ; cơ sở dữ liệu bị chặn sẽ trả về lỗi, không chờ schema vô thời hạn. Sự gián đoạn ở coordinator có thể để lại một plan đã được phê duyệt: hãy chạy lại chính lệnh `apply` đó. Các bổ sung đã commit được nhận diện qua checksum đã ghi nhận của chúng và sẽ không bị chạy lại. Các thay đổi lịch sử không liên quan, tình trạng lệch cấu trúc (drift), thiếu định nghĩa hoặc một cơ sở dữ liệu khác sẽ dừng thao tác.

Nhật ký daemon (daemon journal) hiện lưu trữ các checksum nội dung mới thông qua cột checksum có thể null của Kysera. Tên hiện có, dấu thời gian và các checksum cũ chưa xác định vẫn giữ nguyên; điều này không chứng thực hồi tố cho mã nguồn cũ. Việc kiểm tra chỉ đọc không bao giờ tạo cột này. Trong quá trình thiết lập migration, Kysera thêm cột này trong khi đang giữ khóa hiện có của nó. Nhật ký đã triển khai và định danh khóa được giữ nguyên.

Một runtime tương thích chỉ chấp nhận lịch sử migration trong tương lai khi một biên nhận riêng tư khớp với artifact bất biến của chính nó, phần thân migration gốc, định danh cơ sở dữ liệu và mọi checksum tương lai được quan sát thấy. Điều này cũng hỗ trợ khởi động nguội (cold restart) sau khi một migration đã commit nhưng coordinator bị dừng trước khi đánh dấu plan hoàn tất. Các hàng tương lai không rõ nguồn gốc hoặc không có checksum đều bị từ chối. Một runtime tương thích không thể rollback các migration mà nó không sở hữu.

Trong các bản build chứa `d52ccdde`, cảnh báo **Linux storage degraded** bổ sung PostgreSQL migration `018_host_storage_alert` trên master và migration `002_host_storage_alert` trên các node SQLite. Trước khi mở rộng, hãy chạy một backend tương thích có khả năng phân biệt các cảnh báo được tạo cục bộ với các sự kiện nhận từ một node đã xác thực. Omnitron xác minh thành phần ghi được giữ lại và phần thân migration chính xác. Một sự kiện trước đó không thể xác định được nguồn gốc sẽ vẫn nằm trong lịch sử với trạng thái chưa xác minh. Master ràng buộc schema mới vào cả hai runtime đã niêm phong trong biên nhận cục bộ của nó. Một node SQLite áp dụng migration của mình khi khởi động và có thể quay trở lại backend tương thích đó với lịch sử cục bộ nguyên vẹn. [Chẩn đoán lưu trữ máy chủ](./diagnostics.md#host-storage-health)

Để quay trở lại cầu nối được giữ lại, hãy sử dụng `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Schema vẫn giữ nguyên trạng thái đã mở rộng. Cả nâng cấp và rollback đều xác thực lại plan đã áp dụng và cơ sở dữ liệu; `--schema-plan` không phải là tùy chọn ghi đè tương thích tổng quát. Hãy giữ lại plan, biên nhận, chỉ mục biên nhận và cả hai bản phát hành đã niêm phong chừng nào vẫn còn cần khả năng rollback.

Từ Omnitron 0.4.13, một instance được quản lý đang dừng có thể chọn một runtime đã cài đặt bằng cùng bằng chứng đã áp dụng đó:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Cơ sở dữ liệu được kiểm tra thông qua môi trường được quản lý riêng tư. Tệp nhị phân rollback gốc vẫn được ghim cố định; một bản ứng viên đã sửa lỗi phải giữ nguyên toàn bộ cây migration cho master và node của bản đích. Phê duyệt đã công bố, định danh cơ sở dữ liệu, thứ tự registry, các checksum và lịch sử đều được xác thực lại. Quá trình kiểm tra sử dụng các phiên PostgreSQL chỉ đọc. Không có DDL hay phê duyệt mới nào được ngầm định. Yêu cầu thông thường về việc dừng dịch vụ và rà soát hạ tầng vẫn được áp dụng. Các định dạng lưu trữ bền vững khác, chẳng hạn như một bản sao lưu chưa xác định đã được rà soát, có thể tự mình ngăn cản một backend cũ hơn ngay cả khi SQL schema của nó tương thích.

Sau một lần rollback ở tầng ứng dụng, schema bổ sung có thể đã được commit sẵn. Đối với một bản ứng viên đã sửa lỗi có **các định nghĩa migration giống hệt**, hãy chuẩn bị một ràng buộc mới từ plan đã được áp dụng và giữ lại:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Bước chuẩn bị xác minh các runtime đã niêm phong ban đầu, định danh cơ sở dữ liệu, thứ tự registry, phần thân migration, các checksum và toàn bộ lịch sử thực thi. Nó giữ nguyên đường cơ sở (baseline) ban đầu; các checksum cũ chưa xác định vẫn giữ trạng thái chưa xác định. Việc áp dụng ràng buộc mới lấy cùng khóa migration đó và không thực hiện DDL khi phần mở rộng đã rà soát đã hoàn tất sẵn. Một plan chưa hoàn thành phải được tiếp tục trước; một migration mới, lịch sử bị thay đổi hoặc runtime rollback lạ đều bị từ chối. Plan và biên nhận ban đầu vẫn khả dụng cho mục đích kiểm tra đối soát (audit) và rollback.

Quy trình làm việc này hiện áp dụng cho các phần mở rộng PostgreSQL trên master. Các chuyển đổi SQLite trên node cục bộ, thay đổi schema mang tính phá hủy, thay đổi thứ tự và chỉnh sửa phần thân của các migration đã triển khai cần một đợt triển khai riêng. Không có endpoint Console công khai nào có thể thực thi schema plan hoặc các artifact cục bộ.

## Cập nhật guardian {#updating-the-guardian}

`omnitron backend guardian` quản lý guardian độc lập với việc lựa chọn backend và execution owner. Đối với các user service được hỗ trợ và các Linux system service thuộc quyền root đủ điều kiện, `omnitron backend guardian prepare` lưu một kế hoạch và `omnitron backend guardian apply` áp dụng hoặc tiếp tục kế hoạch đó:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Truyền thư mục gốc runtime đã niêm phong cho `guardian prepare`, không phải thư mục con `packages/0/dist` của nó. Thư mục đã biên dịch đó là đầu vào cho `backend upgrade`; trình cài đặt guardian tự phân giải các tệp của chính nó từ runtime manifest. Việc khôi phục đã được rà soát sẽ sử dụng artifact đã ghi nhận của từng vai trò khi các bản phát hành này khác nhau.

Sử dụng một management runtime có cung cấp `--check`. Tùy chọn này đọc kế hoạch đã chuẩn bị và kiểm tra lại backend đã chọn, owner, danh mục thành phần, các tác vụ đang chờ xử lý, native unit và ranh giới dừng trên Linux mà không bắt đầu quá trình chuyển đổi. Hãy rà soát `phase: prepared` và `checked: true` trước khi phê duyệt. Một kế hoạch đã hoàn tất sẽ trả về biên nhận trước đó của nó với `checked: false`, đây không phải là một lần kiểm tra mức độ sẵn sàng mới. Bước apply thực hiện lại các kiểm tra này dưới installation lease.

Sau khi rà soát bằng chứng hiện tại, hãy áp dụng riêng chính kế hoạch đó.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Nếu launcher đã cài đặt có phiên bản cũ hơn các lệnh này, hãy gọi trực tiếp tệp thực thi `node` của bản ứng viên và `packages/0/dist/cli/omnitron.js`. Bước chuẩn bị sẽ xác minh và cài đặt sealed management runtime, ghi nhận tệp unit đang nạp cùng các danh tính owner/ứng dụng hiện tại, rồi lưu một kế hoạch riêng tư. Bước này không dừng các dịch vụ. Bản ghi chứa cấu hình giám sát và unit gốc phục vụ cho việc khôi phục; không công khai nội dung của nó.

Backend đang phục vụ cung cấp đường dẫn public socket của nó thông qua dịch vụ điều khiển riêng tư đã xác thực. Việc đọc cấu hình này không yêu cầu chứng chỉ khôi phục. Với `backupHandoffProtocol: 1`, kế hoạch cũng ghi nhận chính xác các lượt sao lưu thuộc quyền sở hữu cục bộ mà quá trình chuyển đổi có thể hủy. Bước chuẩn bị và `--check` chỉ kiểm tra các tác vụ này. Các tác vụ khôi phục, kết quả không xác định và các tác vụ chưa được xác nhận quyền sở hữu cục bộ vẫn là các yếu tố chặn.

Bước apply truyền các tham chiếu đã rà soát tới quy trình bàn giao backend thông thường. Một lượt đã hoàn tất trước đó được ghi nhận quan sát mà không chạy lại; một lượt đang hoạt động mới hoặc đã thay đổi sẽ đòi hỏi một kế hoạch mới. Sau khi rút cạn các bản sao lưu đã phê duyệt, backend thu nhận checkpoint nghiêm ngặt của nó và ghi nhận một activation intent. Chỉ khi đó Omnitron mới dừng native OS job của guardian, thay thế unit và cấu hình riêng tư của nó, rồi khởi động guardian mới. Bản phát hành backend hiện có được khôi phục với một controller epoch mới. Các tiến trình owner và ứng dụng vẫn nằm trong job riêng của chúng. Các yêu cầu từ CLI và Console tạm dừng trong khi quyền điều khiển backend được khôi phục.

Nếu phản hồi chuẩn bị bị thất lạc, kế hoạch vẫn ở trạng thái `preparing`. Việc tiếp tục chính kế hoạch đó phải quan sát được controller ticket gốc của nó; hệ thống không bao giờ lặp lại một bước chuẩn bị chưa được xác nhận hoặc suy đoán là thành công từ một phản hồi bị thiếu.

Một pool có thể tái chế một worker trong lúc kế hoạch đang chờ rà soát. Nếu kiểm tra chỉ đọc từ chối một danh mục thành phần đã thay đổi trước khi ngừng hoạt động, hãy chuẩn bị một kế hoạch mới và rà soát PID cùng bằng chứng danh mục mới của nó. Hãy giữ lại biên nhận cũ. Một thay đổi xảy ra sau khi quá trình chuyển đổi đã bắt đầu đòi hỏi phải kiểm tra phase và checkpoint gốc của nó.

Kế hoạch có thể được tiếp tục lại: hãy chạy cùng lệnh `apply` đó sau khi coordinator bị gián đoạn. Lệnh này sẽ từ chối các unit đã thay đổi, một owner khác, danh mục ứng dụng đã thay đổi hoặc một lượt kích hoạt xung đột. Một kế hoạch đã hoàn tất sẽ trả về biên nhận gốc của nó mà không khởi động thêm tiến trình nào khác; hãy dùng `omnitron backend status` để xem trạng thái hiện tại. Để quay về một guardian trước đó, hãy chuẩn bị một kế hoạch mới cho sealed runtime được giữ lại của nó. Không có bước di trú cơ sở dữ liệu nào được thực hiện, và các kiểm tra tương thích của backend ứng viên vẫn có hiệu lực.

Việc thay thế guardian hỗ trợ các dịch vụ user launchd/systemd và các Linux system service thuộc quyền root với một unit đã được nạp và có thể dừng độc lập. Đối với phạm vi hệ thống, bước chuẩn bị kiểm tra unit đã cài đặt, tệp thực thi của nó, cơ chế lan truyền lệnh dừng, các hook và drop-in. Bước apply kiểm tra lại các thuộc tính này và bảo toàn tài khoản, môi trường cùng thư mục làm việc của unit. Hãy chuẩn bị và rà soát một kế hoạch guardian riêng cho các bản cài đặt có trước cơ chế fenced fleet handoff. Việc cập nhật runtime của execution owner vẫn yêu cầu một khoảng thời gian bảo trì ứng dụng.

Trên Linux, toàn bộ cgroup của guardian chỉ được phép chứa guardian và backend đã ghi nhận, không có bất kỳ tiến trình con cháu nào đang chiếm giữ. Khi từ chối, hệ thống báo cáo group tương đối và các PID kỳ vọng/quan sát được tách biệt khỏi trạng thái group bị đóng băng hoặc mơ hồ. Một lần kiểm tra sức khỏe có thể khởi chạy thoáng qua một tiến trình khác trong root group. Trong bước chuẩn bị, Omnitron có thể chờ tối đa 1,5 giây giữa các lần kiểm tra đầy đủ khi cả hai tiến trình gốc đều có mặt. Nó xác minh cùng vòng đời tiến trình và chỉ chấp nhận kế hoạch sau khi tiến trình phát sinh thêm đã thoát. Nếu sự từ chối vẫn tiếp diễn, hãy kiểm tra các PID được báo cáo. Một tiến trình bị thiếu, một tiến trình con cháu đang chiếm giữ hoặc một trạng thái group mơ hồ đều khiến kiểm tra thất bại. Bước rà soát và apply kiểm tra phạm vi hiện tại ngay lập tức, bao gồm cả kiểm tra trước khi dừng unit.

Kernel định nghĩa `cgroup.procs` là một tập tiến trình không có thứ tự và có thể lặp lại một PID trong quá trình đọc. Trình đọc chuẩn hóa thứ tự và các mục lặp lại trong khi vẫn giữ nguyên việc từ chối nghiêm ngặt đối với các tiến trình thừa hoặc thiếu. Vòng đời tiến trình, danh tính tệp thực thi và tư cách thành viên cgroup được kiểm tra độc lập hai lần; việc chuẩn hóa không miễn trừ các kiểm tra đó. Xem [giao diện Linux cgroup v2](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Trình theo dõi recovery checkpoint thử lại một snapshot đang bận một lần sau 250 ms. Điều này tránh việc lấy mẫu lặp đi lặp lại một đợt xả metrics ngắn tại cùng một pha của chu kỳ năm giây dùng chung. Một owner đang bận không bao giờ được chứng nhận: controller generation, các tác vụ đang thực thi và phiên bản quyền sở hữu vẫn phải khớp nhau. Trạng thái bận kéo dài sẽ vẫn ở mức `pending`, và việc dừng trình theo dõi sẽ hủy lần thử lại đã lên lịch.

## Ranh giới tắt owner {#owner-shutdown-boundaries}

Cập nhật owner là một tác vụ bảo trì tách biệt với bàn giao backend. Hãy rút cạn các ứng dụng thông qua dịch vụ điều khiển owner riêng tư, xác minh các PID của chúng đã thoát, yêu cầu tắt owner một cách êm đẹp, và chờ biên nhận sạch bền vững trước khi gỡ nạp hoặc thay thế native service. Hết thời gian chờ đồng nghĩa với một quá trình chuyển đổi thất bại; không khởi động một owner thứ hai hoặc chuyển sang máy chủ tiếp theo.

Các systemd owner unit mới sử dụng `SendSIGKILL=no` trong khi vẫn giữ cgroup của chúng và `Restart=no`. Việc hết thời gian chờ dừng sẽ để lại các tiến trình chưa được giải quyết cho bước khôi phục tường minh; nó không cho phép buộc dừng. Các unit đã cài đặt trước đó giữ nguyên thiết lập cũ cho đến khi có một bản cập nhật unit đã được rà soát. launchd vẫn giữ thời gian chờ hữu hạn của hệ điều hành: hãy hoàn tất quá trình tắt êm đẹp riêng tư trước khi gỡ nạp job của nó, thay vì đặt thời gian chờ tắt hệ thống vô hạn.

Owner ghi nhật ký các giai đoạn tắt (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Lỗi khi dừng ứng dụng không làm bỏ qua nỗ lực kết thúc trình quản lý tiến trình cuối cùng. Bất kỳ lỗi nào ở bước dừng ứng dụng, rút cạn trình quản lý, kết thúc hoặc lưu trữ bền vững đều ngăn cản việc cấp biên nhận sạch; các lệnh gọi tắt lặp lại sẽ giữ nguyên kết quả thất bại đó. Vòng đời PID gốc và các nhóm tiến trình trống vẫn phải được xác minh độc lập. Hàm công khai `stopAll` của ứng dụng giữ cho trình quản lý vẫn có thể sử dụng được; chỉ có owner/vòng đời mới thực hiện bước tắt kết thúc của nó. Hãy bảo toàn biên nhận không sạch và native journal. Quá trình khôi phục đòi hỏi bằng chứng về vòng đời owner đã ghi nhận, danh mục ứng dụng đã dừng và các nhóm tiến trình hệ điều hành trống; chỉ riêng việc sửa đổi biên nhận không bao giờ là bằng chứng. Hãy giữ lại bằng chứng đó và biên nhận gốc khi ghi nhận một bước đối soát tường minh.

Bước đối soát sự cố tường minh hỗ trợ launchd trên macOS và systemd system service trên Linux. CLI niêm phong dữ liệu quan sát tự nhiên trước một đợt rút cạn được phê duyệt riêng, sau đó xác minh lại trước khi cấp xác nhận dùng một lần. Bước chuẩn bị yêu cầu tất cả danh tính owner trước đó đã ghi nhận phải được chứng minh là không còn tồn tại và không có owner socket nào đang hoạt động. Một backend/guardian còn tồn tại cùng socket của nó vẫn nằm trong danh mục đã niêm phong; chúng không ngăn cản việc chuẩn bị một kế hoạch có thể rà soát. Chúng phải được dừng lại, cùng với tất cả các tiến trình và socket ứng dụng đã ghi nhận, trước khi xác nhận. Bước chuẩn bị không bao giờ cấp phép rút cạn hoặc khởi động một owner mới. Owner thay thế kiểm tra cùng bằng chứng đó dưới một khóa kernel kế thừa bộ mô tả (`lockf` trên macOS, `flock` trên Linux). Khi helper thoát, khóa vẫn được giữ bởi Node; khi tiến trình chết, khóa được giải phóng mà không cần xóa tệp khóa cũ. Biên nhận không sạch ban đầu vẫn được giữ nguyên vẹn, và một bản ghi tiêu thụ bền vững ngăn chặn việc phát lại qua các lần công bố xác nhận bị gián đoạn.

Bằng chứng trên macOS ràng buộc launchd domain và boot-session UUID, các danh tính khởi sinh PID, các tiến trình con cháu quan sát được, các nhóm tiến trình được giữ lại và các Unix socket trong thư mục thực thi. Nó bao gồm cả các worker không phải Node. Hàng rào máy chủ và vòng đời tiến trình dùng chung `kern.bootsessionuuid` ổn định; chuỗi văn bản `kern.boottime` cũ thay đổi không bao giờ là bằng chứng của một lần khởi động lại. Một biên nhận cũ chưa sạch được bảo toàn và chỉ có thể được gắn vào UUID hiện tại thông qua bước đối soát đã niêm phong tường minh. Các biên nhận tắt máy cũ sạch sẽ vẫn hợp lệ cho việc khởi động thông thường; quá trình ghép nhật ký vẫn giữ lại các trình ghi cũ đang chạy không thể so sánh được. Thời điểm khởi sinh tiến trình được thu thập theo UTC thông qua một hợp đồng danh tính dùng chung duy nhất cho khôi phục nhật ký, bằng chứng owner tự nhiên và điều phối triển khai. Một danh tính theo giờ địa phương cũ vẫn mang tính mơ hồ khi PID của nó còn sống; việc thay đổi múi giờ của trình quan sát không thể chứng minh tiến trình đã chết hoặc giải phóng một update fence. Các kế hoạch khôi phục macOS mới sử dụng giao thức 2, vì vậy các công cụ khôi phục trước đó sẽ từ chối chúng thay vì hiểu sai danh tính UTC. Hãy sử dụng công cụ khôi phục và owner hiện tại cho kế hoạch như vậy; một owner cũ đòi hỏi một quy trình khôi phục tương thích được rà soát riêng. Nhật ký triển khai giữ lại một trường khởi sinh cũ có giá trị null bên cạnh vòng đời chuẩn tắc để các backend cũ hơn thận trọng giữ lại trình ghi đang chạy trong quá trình khôi phục. Khác với cgroup trên Linux, các nhóm tiến trình không thể phát hiện một tiến trình chưa được ghi nhận đã tách ra và đổi tiến trình cha trước khi quan sát. Hãy cung cấp đầy đủ nhóm đã ghi nhận và kiểm toán độc lập quá trình rút cạn; các quan sát tự nhiên không đầy đủ sẽ bị từ chối khôi phục. Quá trình khôi phục không bao giờ gửi tín hiệu tới tiến trình hoặc tiếp quản handle của chúng. Xem [quy trình khôi phục CLI](./cli.md#recover-after-an-execution-owner-crash).

## Thay đổi định tuyến nhật ký của owner {#changing-owner-log-routing}

Một launchd unit được tạo bởi Omnitron hiện tại giữ lại stdout có cấu trúc cùng với stderr; systemd sử dụng native journal. Xem [nhật ký của owner và supervisor](./observability.md#owner-and-supervisor-journals) để biết các đường dẫn và ranh giới lưu giữ. Các launchd unit được tạo trước đây có thể vẫn chứa `StandardOutPath=/dev/null`.

Đối với việc chỉnh sửa chỉ liên quan đến ghi nhật ký, hãy giữ nguyên chính xác owner runtime, tệp thực thi Node, các tham số, môi trường và chính sách khởi động lại. Sao lưu unit đã cài đặt và chỉ thay đổi đích stdout của nó. Chuẩn bị phương án khôi phục trước khi gỡ nạp job: chỉ thay đổi tệp plist trên đĩa không thể sửa stdout của owner đang chạy. Dừng backend và owner một cách êm đẹp, xác minh biên nhận tắt owner sạch, nạp lại job đã chỉnh sửa, sau đó khôi phục backend và đúng danh mục ứng dụng đó. Xác nhận các bản ghi JSON mới và stderr đi tới đúng đích. Nếu quá trình khởi động hoặc sức khỏe ứng dụng thất bại, hãy dừng các job ứng viên một cách êm đẹp và nạp lại unit đã lưu với cùng runtime đã ghim. Bảo toàn các cơ sở dữ liệu và dữ liệu thử nghiệm; không khôi phục bản chụp cơ sở dữ liệu cũ đè lên các dữ liệu mới ghi. Một lần tắt owner không chắc chắn đòi hỏi phải đối soát, không tự động khởi chạy một owner thứ hai.

## Các RPC client kết nối dài hạn {#long-lived-rpc-clients}

Backend cũng kết nối lại với execution owner thường trú sau khi private socket bị đứt. Mỗi kết nối đều kiểm tra lại quyền sở hữu và quyền truy cập của socket, sau đó xác minh danh tính owner trước khi gửi các event cursor, xác nhận (acknowledgment) hoặc thay đổi (mutation) đang được giữ lại. Một owner khác không bao giờ được tiếp nhận tự động. Việc polling quan sát (observation polling) sử dụng transport riêng với thời hạn yêu cầu (request deadline) là bốn giây; một yêu cầu giám sát chậm không thể tích tụ các lần poll bị bỏ dở hoặc làm gián đoạn một tác vụ ứng dụng đang chạy lâu. Lỗi xác nhận tạo ra một chẩn đoán (diagnostic) riêng biệt với lỗi quan sát. Cả hai đều được giải tỏa sau khi thao tác tương ứng thành công.

Các yêu cầu quan sát đồng thời dùng chung một thao tác đang chờ xử lý. Việc kích hoạt replay sẽ chờ thao tác đó hoàn tất, bao gồm cả việc lưu trữ bền vững và xác nhận, thay vì trả về sớm chỉ vì một lượt poll định kỳ đang chạy. Việc ghi hoặc xác nhận thất bại vẫn để lại các bản ghi trong journal của owner và phát sinh chẩn đoán phân phối (delivery diagnostic); chỉ riêng việc hoàn thành một lần quan sát không phải là bằng chứng cho việc phân phối bền vững.

Các client được trả về bởi `createDaemonClient()` và fleet TCP client sẽ kết nối lại ở lần gọi tiếp theo sau khi backend ngắt kết nối. Các service handle lấy qua `client.service(name)` vẫn tiếp tục sử dụng được: mỗi lần gọi sẽ phân giải service theo kết nối hiện tại. Netron vẫn đảm nhiệm việc khám phá (discovery), tuần tự hóa (serialization), thuộc tính từ xa (remote properties) và truyền tải stream.

Các lời gọi `Netron.connect(address)` lặp lại hoặc đồng thời sẽ dùng chung một peer bền vững trên instance đó. Một thao tác thay thế tường minh sẽ hủy bỏ lịch kết nối lại đã lỗi thời. Các principal tách biệt hoặc các kết nối được sở hữu độc lập đòi hỏi các instance Netron riêng biệt với ID duy nhất.

Quá trình bắt tay (handshake) của binary transport có thời gian tồn tại giới hạn. Việc ngắt kết nối sẽ từ chối ngay lập tức một kết nối chưa hoàn tất; việc dừng Netron sẽ hủy các handshake đang chờ và các bộ đếm thời gian kết nối lại. Một sự kiện ngắt kết nối đến muộn từ kết nối trước đó không thể xóa một peer thay thế có cùng danh tính.

Một lời gọi đã được gửi đi khi kết nối gặp sự cố sẽ bị từ chối ngay lập tức với `TransportLostError`, bao gồm cả `pendingPacketId` của nó. Đây là trạng thái kết quả không xác định (unknown outcome), không phải lỗi hết thời gian chờ yêu cầu (request timeout). **Nó không bao giờ được phát lại (replay) tự động:** việc thiếu phản hồi không chứng minh rằng một thay đổi đã không được commit. Hãy kiểm tra ID thao tác hoặc trạng thái hiện tại trước khi quyết định có gửi lại hay không. Các live stream và tham chiếu thuộc sở hữu của kết nối cũ phải được consumer của chúng mở lại.

Trong quá trình bàn giao có trật tự (orderly handoff), các yêu cầu và tác vụ mới sẽ nhận được từ chối tường minh `SHUTTING_DOWN` trong khi các công việc đã tiếp nhận được xử lý nốt (drain). Việc ngắt kết nối cưỡng bức vẫn có thể khiến phản hồi không khả dụng. Việc phân phối log và metric đã lưu trữ bền vững là một giao thức riêng: các journal/outbox giữ lại ID gốc cho đến khi xác nhận được commit vào cơ sở dữ liệu, nhờ đó các xác nhận bị mất có thể được phát lại một cách an toàn. Xem [thu thập, lưu trữ bền vững và phát lại](./observability.md#capture-persistence-and-replay). Các lời gọi RPC thông thường, live stream và event handler tùy ý không tự có được tính năng phân phối bền vững từ việc kết nối lại transport.

Hãy cập nhật các consumer chạy dài hạn lên client này trước khi dựa vào cơ chế thay thế backend. Việc cập nhật backend không thể thay thế mã client đã được nạp trong một tiến trình khác; các consumer cũ hơn còn giữ một raw service proxy cần một lần khởi động lại có kiểm soát riêng biệt với dependency đã cập nhật. Hãy cố định phiên bản dependency đó độc lập với backend, đặc biệt đối với các ứng dụng có đăng ký kiểm tra tính toàn vẹn lúc thực thi (runtime integrity checks).

## Các probe socket ngắn hạn {#short-lived-socket-probes}

Titan PM kiểm tra các tệp Unix socket cũ trước khi cân nhắc xóa bỏ. Một kết nối đang sống vẫn được giữ mở cho đến lời chào (greeting) đầu tiên từ server, EOF hoặc giới hạn thời gian 250 ms; chỉ lỗi `ECONNREFUSED` tường minh trên một đường dẫn cũ không còn chủ sở hữu mới cho phép xóa. Điều này giúp tránh đóng kết nối ngay trước khi một ứng dụng được giữ lại kịp gửi lời chào của nó trong quá trình khởi động backend.

Netron cũng hủy lời chào chưa gửi khi kết nối đóng và theo dõi kết quả ghi. Một lần đóng kết nối dự kiến trước handshake là một sự kiện debug; một lỗi ghi trên kết nối đang mở là một lỗi kèm theo `connectionId`, transport và `phase: handshake`. Không được triệt tiêu toàn bộ các lỗi ghi transport: một RPC ứng dụng thất bại đòi hỏi đánh giá phân phối riêng của chính nó.

## Thao tác bị gián đoạn {#interrupted-operation}

Hãy kiểm tra lỗi của lệnh gốc và thư mục thực thi riêng tư trước khi hành động. Không bao giờ in ra hoặc công khai nội dung checkpoint: chúng chứa cấu hình đã phân giải và các biến môi trường.

| Trạng thái | Hành động |
| --- | --- |
| Cần trạng thái chỉ đọc trong khi RPC công khai bị sập | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` báo cáo pha, `previousAdoptionChecked` và `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` hoặc `unconfirmed`) mà không làm thay đổi trạng thái |
| Đã chuẩn bị xong (`prepared`), backend gốc chưa rút lui (retire) | `omnitron backend abort /absolute/private/handoff-ID.json` tiếp tục chạy lại backend gốc |
| Backend đã rút lui hoặc ứng viên thay thế thất bại; không có backend nào đang sống | `omnitron backend recover /absolute/private/handoff-ID.json` khôi phục artifact trước đó với một epoch mới |
| Backend kế nhiệm đã sẵn sàng, nhưng việc công bố lựa chọn (selection publication) bị gián đoạn | `backend recover` xác thực artifact, owner, epoch và danh sách kiểm kê (inventory) của nó, sau đó xác nhận tiến trình hiện có đó |
| Trạng thái giữ `prepared` của bản cài đặt người dùng macOS được quản lý sau khi nguồn khôi phục đã công bố `ready` và thoát | `omnitron --json backend recover --certified-source --check`, sau đó `--review <sha256>` để lưu trữ bản giữ chưa xác nhận (unconfirmed hold) và cấp quyền tiếp tục cùng bản phát hành |
| Marker của backend thuộc về một tiến trình đang sống không liên quan hoặc thuộc về backend gốc đang hoạt động | Quá trình khôi phục từ chối tiếp quản; hãy kiểm tra tiến trình đó hoặc hủy bỏ quá trình chuẩn bị chưa rút lui |
| Owner đã chết, danh sách kiểm kê thay đổi hoặc checkpoint đã cũ | Khôi phục tự động bị từ chối; hãy đối chiếu trạng thái ứng dụng thực tế trước khi lên kế hoạch bảo trì |
| Trạng thái commit vào journal không chắc chắn | Quá trình khôi phục đọc durable grant trước khi chuẩn bị một epoch khác |

Các recovery checkpoint mô tả một lần thay thế cụ thể, không phải bản sao lưu được cập nhật liên tục cho trạng thái dự án. Không được phát lại chúng sau khi có các thay đổi không liên quan về cấu hình hoặc ứng dụng.

Đối với các bản cài đặt người dùng macOS được quản lý mà backend trước đó đã thoát trong khi owner vẫn ở trạng thái `prepared`, quá trình khôi phục prepared-source yêu cầu một guardian thay thế quảng bá `preparedSourceRecoveryProtocol: 1`. Việc thay thế guardian xác minh cả PID đã thoát lẫn cơ chế giám sát launchd đã được unload giữa `bootout` và `bootstrap`, đồng thời ghi nhận `started` trước `bootstrap` để việc tiếp tục một bước bị gián đoạn không bao giờ phát hành các lời gọi `bootout` hoặc `bootstrap` trùng lặp. Trong trạng thái giữ bền vững (durable hold), guardian chỉ hủy đúng ticket gốc chưa được commit và yêu cầu một ticket thay thế với `controllerId` đã lưu trữ bền vững của nó thay vì thử lại một xác nhận bị mất.

Khi xác minh hạ tầng đã được khôi phục trong một lần bàn giao `preparedSource`, một probe kiểm tra sức khỏe Docker bị treo hết thời gian chờ (`exitCode: -1`) chỉ có thể được thay thế bởi một probe đạt sau đó (`exitCode: 0`) khi có cùng container ID, `startedAt`, trạng thái running/healthy và các mốc thời gian (timestamp) tăng dần nghiêm ngặt. `omnitron backend installation --recovery` tách biệt các kiểm tra môi trường khỏi các kiểm tra trình ghi (writer checks) và báo cáo chính xác các phân loại `stateMismatch` (`readiness`, `probe-identity`, `probe-time`, `state` hoặc `missing`). Trong quá trình tiếp tục `--certified-source`, việc xoay vòng worker pool chỉ được phép khi thành viên ứng dụng, các generation, các watch và số lượng worker khớp nhau và việc tiếp nhận hạ tầng gốc (native infrastructure adoption) được xác minh lại.

## Chẩn đoán và quyền truy cập {#diagnostics-and-access}

`omnitron status --json` bao gồm `execution`; `omnitron backend status --json` báo cáo PID/danh tính của owner, controller epoch, pha, độ trễ quan sát (observation age) và các tác nhân chặn (blocker). Việc thiếu kết nối tới owner khiến trạng thái ứng dụng trở thành không xác định (unknown). Backend không suy luận rằng các ứng dụng đã dừng từ một lỗi kênh điều khiển. `execution.connection` báo cáo `connected`, `unavailable` hoặc `owner-changed`, mốc thời gian quan sát thành công gần nhất và một lỗi cụ thể. Một quan sát cũ hơn năm giây sẽ bị coi là không khả dụng ngay cả trước khi yêu cầu thất bại trả về. `omnitron backend status` sử dụng endpoint control-status độc lập nếu không thể đọc được danh sách kiểm kê ứng dụng. Mục Console Settings → General hiển thị thông tin kết nối tương tự và PID của guardian giám sát độc lập; thanh trạng thái của nó gắn nhãn các số đếm ứng dụng được giữ lại là đã cũ (stale) và kiểm tra khả năng kết nối tới backend một cách độc lập.

Khi cả owner và backend đều chứa `df0cf685`, các lượt poll trạng thái định kỳ và các bước kiểm tra bàn giao sẽ trao đổi danh tính tiến trình, tình trạng sức khỏe và các event cursor. Một yêu cầu lấy đầu ra gần đây của ứng dụng sẽ đọc phần cuối (tail) theo nhu cầu. Trong quá trình nâng cấp cuốn chiếu (rolling upgrade), một peer cũ hơn vẫn tiếp tục sử dụng toàn bộ danh sách kiểm kê. Lệnh `omnitron logs` thông thường vẫn đọc các bản ghi đã thu thập, bao gồm cả lịch sử được giữ lại.

Bộ đệm quan sát trực tiếp có giới hạn (bounded live observation buffer) của owner giữ lại 10.000 sự kiện. Nó không phải là kho lưu trữ log bền vững. Các cặp owner/backend đã được cập nhật sẽ thu thập đầy đủ bản ghi ứng dụng vào một SQLite journal riêng tư, sau đó chỉ xác nhận chính xác ID và nội dung sau khi commit cơ sở dữ liệu và chiếu ra tệp (file projection). `capture: legacy-owner` xác định đường dẫn không bền vững cũ hơn, nơi các thông điệp log trực tiếp có thể bị cắt ngắn còn 4.096 ký tự; chỉ cập nhật riêng backend không thể khắc phục điều này. Các quan sát trực tiếp chưa được xác nhận có thể phát lại sau khi thay thế, và tình trạng tràn bộ đệm vẫn là một chẩn đoán hiển thị rõ ràng. Hãy sử dụng [trạng thái tiếp nhận dữ liệu (ingestion status)](./observability.md#interpreting-diagnostics) và các biên nhận sao chép (replication receipt) để đánh giá việc phân phối bền vững độc lập với bộ đệm trực tiếp.

Các vai trò viewer, operator và administrator của con người, cùng với danh tính mesh observer tường minh, đều có thể đọc trạng thái backend. Việc kích hoạt artifact yêu cầu Unix socket quản trị viên cục bộ. Các quản trị viên qua HTTP không thể lấy được địa chỉ điều khiển riêng tư đó. Netron thực thi chính sách phương thức (method policy) cho danh tính của bên gọi. CLI cục bộ sử dụng danh tính quản trị viên được hệ điều hành cấp quyền trên Unix socket. Console sử dụng tài khoản đã đăng nhập trên HTTP và WebSocket. Các đường dẫn artifact thực thi chỉ được chấp nhận thông qua giao diện quản trị cục bộ.

Cấu trúc liên kết (topology) ứng dụng cục bộ nằm lại trong owner. Các transport công khai của backend sẽ kết nối lại xuyên suốt quá trình cập nhật. Các consumer bên ngoài trực tiếp của những dịch vụ ứng dụng được phơi bày trên Netron transport trước đây của daemon sẽ không được tự động chuyển tiếp tới owner; hãy kiểm chứng các tích hợp đó trước khi bật cơ chế thực thi thường trú (resident execution).

`OMNITRON_HOME=/absolute/instance` chọn một thư mục trạng thái daemon cô lập cho các bài kiểm thử hoặc cho một instance được cấu hình riêng biệt. Các container Console có tên và nhãn sở hữu (ownership label) riêng theo từng instance; instance mặc định giữ tên `omnitron-nginx`. Một container cũ (legacy container) phải chứng minh quyền sở hữu thông qua mount cấu hình của nó trước khi có thể bị thay thế hoặc dừng lại. Việc tắt một instance không bật Console sẽ không bao giờ xóa một container Console. Đường dẫn ứng dụng và hạ tầng stack không được ánh xạ lại; vẫn cần các listener và cấu hình hạ tầng riêng biệt. Không được thay đổi biến `HOME` của shell để cô lập một daemon.

## Nâng cấp một cụm backend được quản lý {#upgrade-a-fleet-of-managed-backends}

Một controller độc lập có thể phân phối và kích hoạt backend Omnitron trên tối đa 128 máy chủ Linux từ xa đã đăng ký với cơ chế giám sát systemd độc lập. Tất cả các máy đích phải có khóa máy chủ SSH được ghim (pinned), một execution owner khỏe mạnh và một guardian công bố `kernelHandoff@1`. Controller cập nhật các máy chủ theo thứ tự được yêu cầu và xác minh từng lần chuyển giao (handoff) trước khi liên hệ với máy chủ tiếp theo để kích hoạt. Các tiến trình ứng dụng vẫn tiếp tục chạy với owner hiện có của chúng.

Quá trình lập kế hoạch cụm chạy lệnh `backend upgrade --check` thông thường của bản ứng viên trên từng node. Do đó, CLI, Console và bản nâng cấp cục bộ đều sử dụng chung các hợp đồng owner, phạm vi cơ sở dữ liệu đã chứng thực và quy tắc tương thích migration. Một worker độc lập kiểm tra sổ đăng ký SQLite của nó; một controller hoặc worker đã tham gia cụm cũng kiểm tra thêm sổ đăng ký PostgreSQL. Siêu dữ liệu checksum tương thích đòi hỏi một guardian có thể xác minh được nó. Các thay đổi schema thực tế vẫn yêu cầu quy trình chuyển đổi cơ sở dữ liệu riêng biệt; việc triển khai cụm không tự áp dụng migration hoặc bỏ qua từ chối của guardian. Trình giám sát xác thực lại danh tính bản ứng viên và bản đang chạy khi áp dụng kế hoạch đã rà soát.

Đối với guardian cũ hơn, hãy thẩm định (qualify) quá trình chuyển đổi của nó trên Linux gốc (native) trước khung thời gian bảo trì. Chạy fixture trong kho mã nguồn trên một máy chủ native cô lập hoặc sử dụng quy trình **Qualify a managed backend handoff** với đầy đủ commit đang phục vụ, commit ứng viên và phiên bản Node đích chính xác. Không bắt buộc phải xuất bản lên GitHub và npm để thẩm định từ các nguồn cục bộ đã xác minh. Kết quả phải xác định chính xác các artifact và vai trò runtime đang được kiểm thử; một bài kiểm thử chỉ chạy trong container không đủ điều kiện để thẩm định giám sát dịch vụ native. Bài kiểm thử khởi chạy một ứng dụng, thay thế guardian, xác minh danh tính owner và thực hiện cập nhật cũng như rollback backend trong khi kiểm tra các yêu cầu và log của ứng dụng.
Kịch bản native đầy đủ sẽ nâng cấp guardian trước, sau đó xác minh việc thay thế và rollback backend dưới guardian đó, khôi phục sau sự cố (crash recovery), và rollback guardian khi coordinator bị gián đoạn. Kịch bản `--backend-only` tách biệt sẽ chủ đích giữ nguyên guardian ban đầu và chỉ thẩm định thao tác hẹp hơn đó.

Cùng fixture native đó cũng thẩm định việc thay thế execution owner bằng `--owner-roundtrip`. Nó xác minh rằng phạm vi đã rà soát chỉ chứa duy nhất ứng dụng bộ đếm riêng tư của nó và không có container nào thuộc quyền sở hữu, sau đó sử dụng thao tác dừng stack gắn digest thông thường. Thao tác tương tự hoạt động với backend cũ được giữ lại và bản ứng viên; fixture này không thẩm định phần mở rộng giữ lại hạ tầng riêng biệt. Nó xác nhận việc tắt sạch sẽ của owner cũ, chọn bản ứng viên thông qua CLI công khai và khởi động lại các dịch vụ OS kiểm thử duy nhất. Stack phải giữ trạng thái dừng cho đến khi có lệnh khởi động tường minh. Fixture lặp lại trình tự này cho rollback, so sánh chính xác nhật ký migration hiện có và kiểm tra xem mọi tiến trình kiểm thử đã ghi nhận đều đã thoát. Nhật ký của producer được so sánh với các dòng log SQLite bền vững qua cả hai lần thay đổi owner: dấu thời gian và văn bản nhiều dòng phải khớp nhau, không bị mất mát hay trùng lặp. Mỗi dịch vụ owner/guardian riêng tư trên Linux được giới hạn ở mức 2 GiB bộ nhớ, một CPU và 128 tác vụ, bao gồm cả các tiến trình con cháu của nó.
Kịch bản này đòi hỏi phải tạm dừng ứng dụng trong một bản cài đặt thực tế; một lần chuyển giao backend thành công không đồng nghĩa với việc đã thẩm định thay thế owner.

Execution owner, guardian và backend đang phục vụ có thể sử dụng ba runtime khác nhau. Hãy quan sát độc lập từng vai trò và thẩm định tổ hợp chính xác bằng `--initial-guardian` và `--initial-backend`; cả hai mặc định dùng artifact của owner nếu bị bỏ qua. Rollback sẽ khôi phục lại từng vai trò ban đầu. Ví dụ, từ thư mục gốc của kho mã nguồn:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Để kiểm thử một stack phát triển và một bản phát hành ứng dụng đã ghim thông qua cùng quy trình thay thế owner đó, hãy thêm `--application-sdk <installed-package>` và `--application-sdk-commit <full-sha>` vào câu lệnh. Lấy mã SHA từ bản phát hành ứng dụng đã rà soát. Trước khi tạo các dịch vụ, fixture sẽ xác minh tên gói đã cài đặt, dấu build sạch và commit. Kết quả ghi nhận commit của framework ứng dụng cùng với commit của execution owner và mã băm artifact. Điều này hỗ trợ SDK ứng dụng được phát hành độc lập với controller.

Sử dụng các artifact dùng một lần đã niêm phong (sealed) được build cho máy chủ đó và đúng phiên bản Node của nó. Fixture sử dụng dữ liệu ứng dụng riêng tư và các tác vụ launchd/systemd duy nhất. Linux yêu cầu quyền để tạo các dịch vụ hệ thống cô lập của nó. Quy trình thẩm định native trên GitHub bao gồm thay thế và rollback owner với phiên bản trước đó và phiên bản ứng viên đã chọn; một owner đang phục vụ có phiên bản riêng biệt vẫn cần được kiểm tra tổ hợp vai trò chính xác trước khi kích hoạt.

Đối với dự án cần một controller MASTER, hãy sử dụng cùng fixture đó với `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Đây là một chế độ tách biệt với `--owner-roundtrip` và `--backend-only`. Tệp JSON phải thuộc quyền sở hữu hợp lệ, là tệp thông thường, có quyền 0600 và chứa các giá trị `port` và `httpPort` tường minh. Chuẩn bị một cơ sở dữ liệu PostgreSQL loopback riêng biệt và truyền URL của nó qua `OMNITRON_DATABASE_URL`. Kịch bản xuất ra `managedMasterScenario(context)`, sử dụng `context.createClient()` cho các dịch vụ công khai, đăng ký PID tiến trình con với `context.track(...)` và chỉ trả về `{ success: true }` sau khi các khẳng định kiểm thử đều đạt. Fixture dùng chung sở hữu vòng đời và việc dọn dẹp của owner/guardian native; kịch bản không được khởi chạy thêm một daemon ẩn danh nào khác hoặc chạy trùng lặp các migration. Các fixture cơ sở dữ liệu/kho lưu trữ bên ngoài vẫn thuộc trách nhiệm của bên gọi. Biến Unix `DOCKER_HOST` tường minh được chuyển tiếp tới runtime native cùng với việc xóa các bộ chọn ngữ cảnh/TLS Docker xung đột.

Các tệp unit của OS trong fixture được tạo độc quyền và theo dõi theo danh tính, nội dung và quyền truy cập. Một kế hoạch guardian đã kiểm tra chỉ ủy quyền đúng bản thay thế chính xác của nó; quá trình dọn dẹp sẽ từ chối một tệp đã bị tráo đổi. Điều này bảo vệ các dịch vụ không liên quan ngay cả khi quá trình thiết lập hoặc chuyển đổi bị gián đoạn. Đây là các công cụ thẩm định cô lập, không phải một luồng kích hoạt production thay thế.

Một đầu dò tính sẵn sàng (availability probe) thất bại sẽ ghi lại pha chuyển đổi, các kết quả và thời lượng riêng biệt của HTTP và owner-RPC, danh tính tiến trình trả về, và độ trễ event-loop của trình quan sát. Kiểm tra `availability-probe-failed` trong đầu ra chạy lệnh và `probe-failures.jsonl` trong thư mục fixture được giữ lại. Ứng dụng cũng báo cáo các thao tác ghi chậm đối với bằng chứng log kỳ vọng của fixture. `availability-final` và tệp `availability-summary.json` được giữ lại vẫn lưu giữ số lượng probe ngay cả khi một pha sau đó thất bại. Coordinator bị gián đoạn giữ lại stdout, stderr và lỗi kết thúc trong `coordinator-result.json`; ngân sách điểm kiểm tra 180 giây của nó bao gồm việc xác minh toàn bộ artifact. Lỗi tiến trình con được báo cáo ngay lập tức thay vì thử lại như kiểm tra readiness. Thời hạn (deadline) của các probe HTTP và RPC không thay đổi. Một lỗi tính sẵn sàng vẫn làm từ chối kết quả thẩm định ngay cả khi các bước chuyển đổi vòng đời thành công; việc lưu giữ log đầy đủ là một bước kiểm tra riêng biệt.
Sử dụng [quy trình chuyển đổi guardian](#updating-the-guardian) cho lần cài đặt một lần duy nhất. Việc chuyển giao cụm chỉ bắt đầu sau khi guardian hỗ trợ giao thức này. Runtime quản lý đầu tiên phải được cài đặt thông qua một luồng native đã thẩm định riêng, thay vì yêu cầu một guardian cũ hơn thực hiện một thao tác chuyển giao cụm không được hỗ trợ.

### Xuất bản gói phát hành lên controller {#publish-the-batch-to-the-controller}

Build và thẩm định cùng một commit Git sạch cho từng kiến trúc Linux riêng biệt và từng phiên bản Node chính xác trong cụm. Nhập (import) các thư mục đã niêm phong dưới tài khoản daemon của controller. Một pipeline phát hành có thể thực hiện bước này một lần cho mỗi biến thể. Nhiều máy chủ có thể dùng chung một bản build.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Danh mục riêng tư (private catalog) ghi nhận commit nguồn, nền tảng đích và phiên bản Node, mã SHA-256 của runtime, mã SHA-256 của tệp nén lưu trữ và số byte. Việc nhập lại cùng một bản build là an toàn. Một runtime khác biệt cho cùng một commit và máy đích đòi hỏi phải giải quyết sự sai lệch của bản build. Trình xuất bản có thể tiếp nhận các kiến trúc ngoại lai (foreign architectures) mà không cần thực thi tệp nhị phân Node bên trong. Chỉ trình xuất bản cục bộ mới có thể cung cấp đường dẫn hệ thống tệp.

Node tiếp nhận xác thực các mục trong tệp lưu trữ trước khi giải nén và khôi phục quyền của từng tệp thông thường đã xác thực trước khi xác minh mã băm của runtime đã niêm phong. Các bit thực thi vẫn giữ nguyên ngay cả khi dịch vụ sử dụng `umask 077`; bên tiếp nhận không thay đổi mask trên toàn tiến trình. Các bit chế độ đặc biệt, các mục có quyền ghi cho group/other, các liên kết ra ngoài cấu trúc tệp lưu trữ đã xác thực và các thay đổi quyền sở hữu đều bị từ chối. Việc phân phối không làm thay đổi runtime đang được chọn cũng như không khởi động backend.

### Phân phối, rà soát và kích hoạt {#distribute-review-and-activate}

Đối với triển khai canary tiếp theo là production, hãy thay thế bằng commit 40 ký tự thực tế và tên các node đã đăng ký. Nếu không có tham số node nào, controller sẽ chọn tất cả các node từ xa đã đăng ký theo thứ tự tên. Controller cục bộ có quy trình chuyển giao riêng của nó.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Đối với một lô đã thẩm định trong một khung thời gian bảo trì đã lên lịch, việc phân phối, thẩm định và kích hoạt có thể được yêu cầu chỉ bằng một câu lệnh.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Với `--stage`, controller đối chiếu từng runtime đang phục vụ với một biến thể chính xác trong danh mục, truyền nó qua kết nối SSH đã đăng ký và yêu cầu bản cài đặt tiếp nhận xác minh và lưu trữ nó. Việc staging vẫn giữ nguyên lựa chọn đang hoạt động. Bỏ qua `--stage` để kiểm tra các bản build đã được cài đặt thông qua `omnitron backend install <runtime>`. Chỉ một máy đích bị chặn cũng sẽ ngăn việc kích hoạt toàn bộ kế hoạch. Một kế hoạch thành công sẽ ghi lại chính xác artifact rollback, bản ứng viên, phiên bản lựa chọn hiện tại, PID của backend, owner và danh mục ứng dụng. Nó cũng ràng buộc digest cấu hình hiệu lực cùng các ID và phiên bản thao tác sao lưu (backup) chính xác. CLI và Console hiển thị các quyền hủy đó trước khi áp dụng; các bản lưu trữ backup đã hoàn tất được giữ lại.

Trong Console, mở **Nodes → Managed backend updates → Plan update**. Chọn một commit trong danh mục và chọn các máy chủ theo thứ tự canary, hoặc chọn tường minh **All registered remote nodes**. Lựa chọn trống sẽ không cấp quyền cho toàn cụm. Bật **Stage from controller catalog** nếu cần phân phối. Rà soát kết quả trên từng máy chủ và chọn **Apply reviewed plan**. Tham số `?rollout=<plan-id>` trên URL của Nodes và lệnh `fleet rollout status <plan-id>` cùng trỏ tới một thao tác đã lưu trữ bền vững. CLI và Console hiển thị trạng thái chung của lô triển khai và kết quả của từng máy đích. Nếu quá trình chuẩn bị bị chặn, hãy kiểm tra máy đích bị ảnh hưởng trong Console hoặc trường `data.targets[].reason` trong `omnitron --json fleet rollout status <plan-id>`. Lý do sẽ mô tả bước kiểm tra bị lỗi. Ví dụ, nếu guardian báo cáo đang có một thao tác khác chạy dở, hãy kiểm tra thao tác đó trước khi lập một kế hoạch mới. Biên nhận gốc vẫn khả dụng dưới ID của nó.

Bảng điều khiển gói mã nguồn không gian làm việc nâng cao (advanced workspace source bundle panel) báo cáo một thao tác kế thừa (legacy) riêng biệt.
Sau mỗi lần chuyển giao thành công, controller kiểm tra trạng thái sẵn sàng của ứng dụng và danh tính owner rồi tiếp tục sang máy chủ tiếp theo. Nếu quy trình nghiệm thu của bạn cũng yêu cầu mốc đồng bộ replication (watermark) phải tiến thêm, một giao dịch công khai phải thành công hoặc một người vận hành phải kiểm tra kết quả, hãy dùng một kế hoạch riêng cho canary. Hoàn tất bước kiểm tra đó trước khi gửi kế hoạch thứ hai cho các máy chủ còn lại. Các phiên quản trị (administrative sessions) có thể chuẩn bị, bắt đầu và đối soát (reconcile) một đợt triển khai. Quyền đọc cho phép người vận hành và người xem theo dõi tiến trình. Mỗi thao tác trên máy chủ đều kiểm tra lại thẩm quyền của quản trị viên khởi tạo.

Một vòng xoay pool (pool rotation) bình thường có thể làm thay đổi PID hoặc digest danh mục sau khi thẩm định. Nếu việc điều phối (dispatch) chưa bắt đầu, hãy tạo kế hoạch mới và rà soát các danh tính mới của nó. Giữ lại biên nhận gốc để phục vụ kiểm toán. Một từ chối do dữ liệu cũ (stale refusal) không phải là bằng chứng cho thấy quá trình kích hoạt đã diễn ra hay rollback đã chạy. Sau khi đã điều phối, hãy kiểm tra ID gốc. Theo dõi một thao tác vẫn đang chạy và đối soát kết quả chưa chắc chắn trước khi tạo một kế hoạch khác.

Khôi phục tự động tuân theo quyền cấp phép controller đã được chứng minh của bản kế nhiệm và giữ nguyên cấu hình đã rà soát. Danh sách hủy của nó để trống: rollback không thể hủy các bản sao lưu được bắt đầu sau lần rà soát ban đầu. Một lượt chạy mới đang hoạt động phải hoàn tất trước khi rollback có thể xả (drain). Các kế hoạch lịch sử không có phê duyệt sao lưu đã rà soát vẫn có thể đọc được, nhưng không thể kích hoạt; hãy chuẩn bị một kế hoạch mới cho giao thức hiện tại.

### Hoàn tác một node đã được chấp nhận {#reverse-an-accepted-node}

Hoàn tác một target khỏe mạnh đã được chấp nhận thành công bằng một plan ID mới. Chỉ định chính xác một node và sử dụng full source commit trước đó của nó. Runtime được giữ lại của nó đã được cài đặt sẵn, vì vậy hãy bỏ qua `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Kiểm tra JSON trước khi áp dụng. Xác nhận có chính xác một target ở trạng thái sẵn sàng cùng danh tính owner và PID không thay đổi. Giá trị `previous` của nó phải khớp với runtime đã được chấp nhận. Giá trị `candidate` của nó phải khớp với mã băm SHA-256 đầy đủ đã được lưu cho node đó trong biên nhận chuyển tiếp. JSON hiển thị đầy đủ các mã băm.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Nếu trạng thái sẵn sàng bị suy giảm, hãy dừng các bản cập nhật tiếp theo và kiểm tra selection, owner và inventory. Đối soát một biên nhận không chắc chắn trước tiên. Quá trình đối soát chỉ quan sát kết quả mà không hoàn tác nó. Một kế hoạch hoàn tác bị từ chối đòi hỏi một quy trình khôi phục có rào chắn được rà soát riêng biệt.

### Theo dõi một batch hoặc khôi phục bàn giao bị gián đoạn {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Quá trình lập kế hoạch trả về một ID trong khi việc kiểm định vẫn tiếp diễn. Với `--apply`, CLI chờ kiểm định hoàn tất trước khi gửi danh tính đã được rà soát. Sử dụng `--json` cho tự động hóa và `--request-id <uuid>` khi caller cần lập kế hoạch có tính lũy đẳng. Cùng một ID sẽ gắn kết commit được yêu cầu, lựa chọn node và tùy chọn staging. Đóng client sau khi gửi vẫn giữ lại các tác vụ đã được chấp nhận trên controller.

Khi kích hoạt thất bại, controller dừng điều phối các node tiếp theo và ghi nhận kết quả quan sát được. Trước khi điều phối, một sự từ chối sẽ giữ nguyên phiên bản đương nhiệm tại chỗ. Một target `failed` có thể mô tả một runtime gốc, PID và selection revision không thay đổi. Một target `rolled-back` đòi hỏi bằng chứng về việc đã kích hoạt, theo sau bởi sự quay trở lại runtime trước đó đã được ghim. Chỉ nhìn thấy artifact trước đó không đủ để chứng minh quá trình rollback đã diễn ra.

Một candidate đã được xác nhận nhưng thất bại về trạng thái sẵn sàng có thể được bàn giao lại khi guardian vẫn xác minh được quyền sở hữu. Các node đã thành công trước đó vẫn giữ nguyên các phiên bản đã được chấp nhận của chúng. Do đó, một batch có thể ở trạng thái `failed` trong khi một target trước đó là `succeeded` và các target sau đó chưa bao giờ được điều phối. CLI và Console lưu giữ các kết quả theo từng target này, bao gồm cả kết quả đối soát có thẩm quyền khi thao tác đọc theo dõi chưa khả dụng.

Một biên nhận `uncertain` sau điều phối sẽ chặn một đợt triển khai mới cho đến khi quá trình đối soát kiểm tra bằng chứng thực tế. Quá trình đối soát quan sát node mà không phát lại bàn giao hoặc sửa chữa một ứng dụng không khỏe mạnh. Nếu không thể chứng minh danh tính, thao tác sẽ vẫn ở trạng thái không chắc chắn. Sau khi rà soát một kết quả cuối cùng, hãy tạo một kế hoạch mới cho bất kỳ node nào còn lại.

Các cụm đa controller có bầu chọn yêu cầu cơ chế fencing ở phía bên nhận giữa các leader; quy trình làm việc này từ chối điều phối trong cấu hình đó. Việc nâng cấp execution owner, thay đổi phiên bản Node hoặc áp dụng các thay đổi schema đều đòi hỏi một quá trình chuyển đổi được kiểm định riêng biệt. Container Console cục bộ tuân theo quy trình phát hành của controller tương ứng.

### Bảo toàn tệp service unit {#service-unit-file-preservation}

Quá trình khôi phục systemd bảo toàn chủ sở hữu và các bit quyền của tệp service đã được rà soát, kể cả dưới một process umask hạn chế. Nó ghi một tệp thông thường tạm thời độc quyền, đẩy dữ liệu xuống đĩa, kiểm tra lại danh tính và nội dung gốc, sau đó thay thế tệp một cách nguyên tử và flush thư mục chứa nó. Một symlink tại một trong hai đường dẫn hoặc một thay đổi đồng thời sẽ từ chối việc thay thế thay vì đi theo liên kết đó.
