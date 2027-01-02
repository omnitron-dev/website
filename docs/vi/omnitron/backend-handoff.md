---
id: "vi/omnitron/backend-handoff"
slug: "/vi/docs/omnitron/backend-handoff"
title: "Thay thế backend"
description: "Thay thế control plane trong khi resident owner vẫn giữ lại các tiến trình ứng dụng."
locale: "vi"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "f0c68dd51b8c6066"
---

# Thay thế backend {#backend-replacement}

Chế độ thực thi thường trú (resident execution) tách biệt backend khỏi tiến trình sở hữu các ứng dụng. `omnitron backend upgrade` thay thế backend trong khi resident owner vẫn giữ lại các PID ứng dụng, pool, tuyến topology cục bộ, trình theo dõi (watcher) và quá trình thu thập log trên đĩa. Các yêu cầu từ CLI và Console sẽ tạm dừng trong lúc thay thế rồi kết nối lại sau đó; đây không phải là tính khả dụng liên tục không gián đoạn của control plane.

Chế độ thực thi thường trú là tùy chọn kích hoạt (opt-in) trên POSIX. Cơ chế này hỗ trợ vận hành không qua trình quản lý (unmanaged) cũng như các dịch vụ HĐH tách biệt cho execution owner và backend guardian. Bố cục một dịch vụ cũ sẽ bị từ chối: việc tách một tiến trình con không thiết lập quyền sở hữu dịch vụ độc lập. Việc thay thế owner hoặc Node runtime của nó vẫn đòi hỏi một cửa sổ bảo trì ứng dụng.

Để có phần giới thiệu trực quan về các thuật ngữ owner, guardian, topology nút và Console, hãy bắt đầu với [hướng dẫn kiến trúc](./architecture.md).

## Chọn cơ chế cập nhật {#choose-the-update-mechanism}

| Mục đích | Điểm truy cập | Ranh giới |
| --- | --- | --- |
| Cập nhật giám sát cục bộ, Console và các stack đã ghi nhận | `runtime update prepare` / `apply` | Xem xét toàn bộ kế hoạch cục bộ và có thể khởi động lại các ứng dụng được liệt kê; xem [cập nhật runtime cục bộ](./cli.md#local-runtime-updates). |
| Thay thế resident backend cục bộ | `backend upgrade <sealed-dist>` thông qua supervisor cục bộ | Giữ nguyên owner và các tiến trình ứng dụng. Fleet không thể tự cập nhật controller khởi xướng nó. |
| Thay thế các backend được quản lý từ xa | `fleet rollout` hoặc Console **Nodes → Managed backend updates** | Sử dụng các bản dựng đóng gói kín (sealed build) và một biên nhận bền vững (durable receipt) dùng chung giữa CLI và Console. |
| Khởi tạo (bootstrap) một guardian độc lập phiên bản cũ hơn | Lệnh native `backend guardian prepare` và `apply` đã được rà soát | Một cửa sổ tách biệt, đã được kiểm chứng trước khi sử dụng `kernelHandoff@1`. Giữ lại backend và owner đã chọn. |
| Thay thế gói mã nguồn workspace của một host ghép nối | `fleet upgrade` hoặc Console **Advanced · workspace source bundle upgrades** | Sử dụng hợp đồng host/app cũ và có thể khởi động lại các ứng dụng. Các host được giám sát độc lập yêu cầu luồng managed backend. |

Lần chuyển đổi đầu tiên từ một daemon ghép nối sang một owner độc lập vẫn đòi hỏi một cửa sổ bảo trì ứng dụng. Cả kế hoạch fleet lẫn bản cập nhật guardian đều không chuyển giao quyền sở hữu ứng dụng sang một tiến trình owner mới.

Đối với cập nhật runtime cục bộ, trạng thái sức khỏe của từng ứng dụng được `prepare` ghi lại sẽ vẫn là ngưỡng chấp nhận tối thiểu xuyên suốt `apply` và bước nghiệm thu cuối cùng; quá trình xác minh artifact runtime phục vụ rollback chạy gối đầu với bước rà soát SDK phía consumer và source-watch để các artifact được giữ lại luôn được xác minh mà không cần tuần tự hóa việc kiểm tra. Nếu kiểm tra lại thấy sức khỏe kém đi, bản cập nhật sẽ bị từ chối trước khi tiếp nhận (admission) hoặc thay đổi tiến trình, đồng thời giữ nguyên kế hoạch đã rà soát. Riêng việc sức khỏe tốt hơn không làm thay đổi mã băm rà soát (review digest). Các bước kiểm tra generation, cấu hình, vai trò runtime và hạ tầng vẫn được áp dụng; việc luân chuyển worker vẫn có thể làm mất hiệu lực generation hoặc danh mục (inventory) đã rà soát.

Bước nghiệm thu cuối cùng bao quát tất cả các vai trò, mức độ sẵn sàng của ứng dụng, source watch, các lượt khởi chạy được giữ lại, Console và hạ tầng native trong cùng một thời hạn quan sát. Trạng thái sẵn sàng khởi động tạm thời khác với xung đột quyền sở hữu và kết quả không xác định. Một lượt quan sát bị quá giờ hoặc thất lạc vẫn giữ nguyên biên nhận chưa xác nhận; hãy dùng `runtime update reconcile <digest>` để chấp nhận một ứng viên đang phục vụ đã được quan sát đầy đủ mà không cần khởi động lại lần nữa. Xem [cập nhật runtime cục bộ](./cli.md#local-runtime-updates) để biết quyết định khôi phục và các lệnh tương ứng.

Việc cài đặt dịch vụ native trả về kết quả trước khi backend RPC sẵn sàng. Trong quá trình quan sát khởi động đã rà soát, `status` dạng JSON sẽ báo cáo `DAEMON_UNAVAILABLE` kèm trạng thái vắng mặt có cấu trúc (`stopped`, `stale`, `silent`, hoặc `unknown`). Ba trạng thái đầu tiên tiếp tục ở trạng thái chờ trong thời hạn dùng chung; các lỗi truyền tải không xác định và xung đột danh tính sẽ làm dừng quá trình nghiệm thu. Việc thiếu RPC không bao giờ được coi là thành công hay là sự cho phép để khởi chạy một owner khác.

Trên nhánh `main` hiện tại, quá trình khởi động nguội (cold startup) đảm nhiệm việc tạo Console thông qua cùng một dịch vụ vòng đời với các lệnh CLI tường minh. Kế hoạch đã rà soát sẽ chọn Console đích cho bản cập nhật và chính xác Console trước đó để khôi phục, kể cả khi backend khôi phục tạm thời có phiên bản khác. Console đã bị vô hiệu hóa trước đó sẽ tiếp tục bị vô hiệu hóa. Quá trình cập nhật runtime quan sát kết quả này thay vì khởi chạy một lệnh `webapp start` cạnh tranh. Các lần chuyển giao backend nóng (warm backend handoff) giữ nguyên Console đang phục vụ. Khi quá trình khôi phục cần tài nguyên Console từ một bản phát hành khác, trình khởi động nguội phải công bố `coldConsoleProtocol: 1`. Quá trình khôi phục sẽ xác minh năng lực đó và artifact Console được giữ lại trước khi dừng ứng viên; một trình khởi động cũ không được hỗ trợ sẽ giữ nguyên biên nhận và các tiến trình để phục vụ kiểm tra.

Quá trình khôi phục cũng phải hoạt động ngay cả khi backend chưa từng sẵn sàng. `xec update local-stage` dựng và cài đặt một CLI sửa chữa đóng gói kín mà không chọn nó hay yêu cầu một backend đang phục vụ. CLI này có thể khôi phục chính xác một biên nhận cũ hơn mà không cần kích hoạt runtime của chính nó. Trên macOS, một nhánh khôi phục hẹp sẽ xác minh độc lập một owner ứng viên trống, nhàn rỗi, chưa có chủ sở hữu, cùng guardian của nó, artifact đã chọn và bằng chứng tiến trình native. Nó ghi nhận owner đang thu hồi đó trước khi dừng các dịch vụ của nó, rồi dùng cơ chế khôi phục của kế hoạch gốc. Một backend, ứng dụng, worker còn sống, thao tác đang chờ hoặc danh tính tiến trình không xác định sẽ từ chối nhánh này. Biên nhận không bao giờ được chỉnh sửa thủ công, và các bước kiểm tra khôi phục thông thường với backend đang phục vụ vẫn được giữ nguyên.

Việc tiếp nhận sao lưu khi cập nhật cục bộ bám theo biên nhận native bền vững xuyên suốt quá trình thay thế và khôi phục backend. Các lịch trình sẽ tiếp tục sau khi một biên nhận kết thúc (terminal receipt) được lưu trữ bền vững, mà không cần thông báo giải phóng riêng. Các thao tác sao lưu không rõ trạng thái vẫn giữ nguyên quyền chiếm dụng tài nguyên của chúng; một bản cập nhật runtime đã hoàn tất không giải quyết các thao tác đó.

Hãy xác minh rằng công cụ cập nhật đang thực thi có triển khai hợp đồng này và kiểm tra các vai trò runtime được quan sát độc lập; chỉ riêng việc chuẩn bị hoặc cài đặt một artifact không kích hoạt nó.

## Tính tương thích của owner {#owner-compatibility}

Một phong bì RPC tương thích không đồng nghĩa với hành vi vòng đời tương thích. Một backend đóng gói kín sẽ khai báo các hợp đồng owner mà nó yêu cầu; owner sẽ công bố các hợp đồng mà nó triển khai. Hợp đồng `stackControl@1` hiện tại bao gồm ý định stack bền vững (durable stack intent), hàng rào tiếp nhận (admission fence) và xác nhận kết thúc tiến trình. Việc dừng stack và tiếp nhận khởi chạy bao phủ cùng một tiền tố stack đầy đủ, bao gồm cả các ứng dụng được giữ lại có tên lồng nhau theo kiểu cũ. Cơ chế watch và khôi phục không thể khởi động lại một ứng dụng như vậy khi stack cha của nó đang bị rào (fenced).

Hợp đồng owner tùy chọn `executionScopes@1` tái sử dụng cơ chế bền vững đó cho `{ project, stack, application? }`. Các thao tác Netron nội bộ `inspectExecution`, `stopExecution` và `enableExecution` gắn việc dừng một ứng dụng với generation khởi chạy của nó và bản sửa đổi (revision) của stack cha. Hàng rào của thành phần con tồn tại qua lần khởi động lại owner; việc bật lại thành phần cha không thể xóa hàng rào này. Để tiếp tục thành phần con cần có bản sửa đổi ý định (intent revision) đã quan sát được của nó. Quá trình khôi phục stack đã cài đặt sẽ từ chối một thành phần con bị rào riêng trước khi khởi chạy bất kỳ tiến trình nào. Các owner cũ hơn bị từ chối trước khi có bất kỳ thay đổi nào về RPC hoặc trạng thái khôi phục.

Hợp đồng này là một thành phần cơ bản (primitive) của owner. Thao tác công khai mang tên `stop` vẫn điều khiển quá trình thực thi hiện tại mà không ghi nhận hàng rào con bền vững này; không được dùng nó để đảm bảo loại trừ sau khi khôi phục lúc khởi động. Ngoài ra cũng không có bộ chọn nào trên Console hay CLI để chuyển đổi một ứng dụng giữa cây làm việc (working tree) và một bản phát hành. Việc kích hoạt nó đòi hỏi một quá trình chuyển đổi owner, độc lập với bản cập nhật backend. Trước khi hạ cấp owner, hãy đối soát tường minh các hàng rào con: một owner cũ không hiểu chúng.

Hợp đồng tùy chọn `stoppedStackReconciliation@1` cho phép một lệnh khởi động stack cục bộ tường minh đối soát toàn bộ đồ thị ứng dụng của một stack đã dừng, bất kể nguồn của nó là một bản phát hành đã chọn hay cấu hình phát triển đã đăng ký. Owner sẽ xác thực bản sửa đổi cha hiện tại, mọi generation được giữ lại và sự vắng mặt của các handle tiến trình đang sống. Nó thu hồi các source watch lỗi thời và chỉ loại bỏ các đăng ký không còn trong đồ thị đã chọn. Log, kho lưu trữ phát hành, hạ tầng và các stack khác vẫn được giữ nguyên vẹn. Thao tác dừng và đối soát dùng chung một ranh giới thực thi đang diễn ra (in-flight); một lệnh khởi động song song không thể mở lại stack.

Controller ghi nhận lựa chọn phát hành SQLite hiện có của nó phía sau hàng rào dừng bền vững. Một lỗi ghi, phản hồi bị mất hoặc lỗi watcher sẽ để lại stack ở trạng thái bị rào để kiểm tra và thử lại hoặc rollback tường minh. Quá trình tự động khởi động/tiếp tục không bao giờ loại bỏ các đăng ký được giữ lại. Hợp đồng này là tùy chọn đối với chuyển giao backend; các owner cũ hơn tiếp tục hỗ trợ danh sách thành viên stack không đổi và từ chối thay đổi đồ thị trước khi controller thay đổi lựa chọn. Bản thân việc cập nhật owner vẫn cần một cửa sổ bảo trì ứng dụng. Xem [thay đổi các ứng dụng của một stack cục bộ](./releases.md#changing-a-local-stacks-applications).

Hãy chạy **CLI của ứng viên** với `backend upgrade <sealed-dist> --check` trước khi lên kế hoạch kích hoạt. Lệnh này xác thực danh tính owner và các hợp đồng của thực thể đã chọn trước khi ủy quyền cho guardian hoặc rút cạn tải (drain) backend. Việc kiểm tra chạy lại trước khi chuẩn bị chuyển giao, và ứng viên sẽ xác minh độc lập owner của mình trước khi tiếp nhận quyền điều khiển. Một owner cũ hơn không có khai báo năng lực sẽ không thể đáp ứng yêu cầu mới. Sự không khớp phiên bản cũng bị từ chối; số phiên bản lớn hơn không được mặc định là tương thích ngược.

`backend status --json` hiển thị `execution.ownerCapabilities`. Một trường vắng mặt nghĩa là backend không báo cáo các hợp đồng này; một đối tượng rỗng nghĩa là owner của nó không công bố hợp đồng nào. `handoffSupported: true` mô tả cơ chế chuyển giao, chứ không phải tính tương thích với mọi backend trong tương lai. Nếu thiếu một hợp đồng bắt buộc, hãy giữ nguyên backend hiện tại đang chạy và chuẩn bị một quá trình chuyển đổi owner có kiểm soát kèm danh mục ứng dụng, ngân sách thời gian sẵn sàng (readiness budget) và phương án rollback. Không bao giờ vượt qua sự từ chối bằng cách thay thế các tệp đang hoạt động hoặc sửa đổi năng lực được công bố.

Bước kiểm tra tiền điều kiện (preflight) của ứng viên có thời hạn 30 giây. Các lỗi sẽ giữ lại mã có cấu trúc `BACKEND_PREFLIGHT_*` kèm mã băm runtime, PID tiến trình con, thời gian đã trôi qua, pha nạp được báo cáo gần nhất, mã thoát và phần stderr giới hạn độ dài. JSON của CLI giữ nguyên cùng các chi tiết lỗi được truyền qua Netron. Thông báo tiến trình nạp chỉ mang tính chẩn đoán: việc tiếp nhận vẫn yêu cầu một phản hồi giao thức thành công. Một lỗi quá giờ với pha `not-reported` nghĩa là không nhận được tiến trình hợp lệ nào; nó không xác định một nguyên nhân cụ thể nào hay biện minh cho việc kích hoạt ứng viên.

Một bản cập nhật nóng yêu cầu `backendHandoffReviewProtocol: 1` trên backend đang phục vụ và guardian của nó. `--check --json` trả về một kết quả tiếp nhận chỉ đọc (read-only admission) chứa danh tính controller, mã băm cấu hình hiệu lực và các lần thử sao lưu chính xác. Lệnh này có thể kiểm tra một bản sao lưu thuộc quyền sở hữu đã biết trong khi quá trình khôi phục đang ở trạng thái `pending`; nó không phát hành chứng chỉ sẵn sàng, không hủy tác vụ hay cấp quyền thu hồi. Các kết quả không xác định, thao tác khôi phục (restore) và thao tác ngoại lai vẫn sẽ chặn việc rà soát.

Một lệnh `backend upgrade` độc lập là một thao tác tức thời: nó lấy một chấp thuận tiếp nhận mới ngay trong lần gọi đó. Một lần gọi `--check` riêng lẻ chỉ là kiểm tra, không phải sự phê duyệt được lưu lại. Các kế hoạch fleet và local-sync mới giữ lại chấp thuận tiếp nhận đã rà soát qua các lần gọi.

Việc áp dụng chấp thuận tiếp nhận sử dụng các bước kiểm tra bản sửa đổi kiểu compare-and-set trong nhật ký thao tác sao lưu. Một lần thử đã rà soát và hoàn tất sẽ được quan sát mà không cần chạy lại. Một lần thử mới hoặc bản sửa đổi đang hoạt động bị thay đổi đòi hỏi một kế hoạch mới. Sau khi rút cạn tải, controller đóng băng checkpoint của nó và đối chiếu sổ đăng ký (registry), các định nghĩa hiệu lực, các khai báo hạ tầng đã phân giải cùng ID native, môi trường thực thi, quyền cấp từ owner và danh mục ứng dụng với bản rà soát. Ứng viên kiểm tra hạ tầng native dựa trên chính xác checkpoint đã đóng băng đó trước khi thu hồi bản cũ. Một xác nhận chuẩn bị (prepare acknowledgement) bị mất sẽ không được thử lại: hãy kiểm tra ticket gốc và checkpoint trước khi tiếp tục.

## Chuyển đổi lần đầu {#first-transition}

Chạy `omnitron backend status --json` trước khi lập kế hoạch cập nhật. `mode: coupled` nghĩa là backend sở hữu trực tiếp các worker của nó. Những tiến trình fork và thread đang chạy đó không thể được chuyển sang tiến trình cha khác mà không thay đổi vòng đời của chúng. **Quá trình chuyển đổi lần đầu yêu cầu một lần khởi động lại ứng dụng có kiểm soát.** Lệnh nâng cấp sẽ từ chối một daemon cũ trước khi xả tải (drain) hoặc dừng bất kỳ thành phần nào.

Trong khung thời gian bảo trì đã được phê duyệt, hãy giữ nguyên cấu hình hiện tại, danh sách đăng ký dự án, danh mục tiến trình đang chạy và bản build trước đó. Hợp nhất các mục sau vào cấu hình daemon hiện có; không thay thế các thiết lập xác thực hoặc truy cập của nó:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Thư mục này phải thuộc quyền sở hữu của người dùng chạy daemon, có quyền `0700` và đủ ngắn cho các đường dẫn Unix socket (socket được tạo dài nhất phải nằm gọn trong 100 byte). Các checkpoint và socket sử dụng quyền `0600`. Cấu hình phải có thể tuần tự hóa (serializable); các hook thực thi nằm trong các module khởi động (bootstrap) của ứng dụng.

Khởi chạy từ một artifact backend đã được niêm phong (sealed) và xác minh trạng thái hoạt động (health), độ sẵn sàng (readiness), PID tiến trình con, thành viên pool và tính toàn vẹn của runtime đã đăng ký. Các worker khởi động ứng dụng sử dụng adapter Omnitron và thực thể Titan được cài đặt trong chính ứng dụng đó, bảo toàn danh tính DI độc lập với cây phụ thuộc của backend (các mục nhập class module cũng nhận đúng constructor `RootModule` đã tải trong `afterCreate(app, RootModule)`, và các chủ sở hữu đáng tin cậy gắn các storage executor đơn-quyền chuyên dụng thông qua `@omnitron-dev/omnitron/storage-bootstrap`). Adapter không tương thích hoặc bị thiếu sẽ bị từ chối với lỗi tường minh.

## Build và niêm phong {#build-and-seal}

Build và kiểm thử trong một checkout riêng hoặc thư mục staging. Tuyệt đối không build lại các phụ thuộc bên dưới một ứng dụng đang chạy. Cây mã nguồn phải sạch và backend phải chứa tệp `BUILD.json` hợp lệ.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Trình đóng băng (freezer) sao chép bao đóng phụ thuộc runtime đã cài đặt và tệp thực thi Node hiện tại vào một cây thư mục mới thuộc sở hữu của tài khoản instance (sao chép các package đã đánh số với mức đồng thời 4 luồng, đồng thời giữ nguyên tệp nhị phân Node 22 và từ chối hợp nhất vào một thư mục gốc đã tồn tại), viết lại các liên kết package bên trong artifact và ghi lại các mã băm tệp vào `RUNTIME.json`. Quá trình này không thực hiện bất kỳ script cài đặt, nâng cấp package hay thao tác mạng nào. Các tham số tùy chọn `package=compiled-package-directory` dùng để chọn các workspace package được build tường minh; phiên bản của chúng phải khớp với đồ thị đã cài đặt. Hãy giữ lại artifact đã niêm phong hiện tại để phục vụ rollback. Nếu package bao gồm Console, toàn bộ đầu ra của nó phải có mặt tại `webapp/dist/index.html`; một thư mục `webapp` không đầy đủ sẽ bị từ chối. Các package headless bỏ qua thư mục này. Hãy đưa frontend vào trước khi niêm phong thay vì chỉnh sửa một artifact đã cài đặt.

Sử dụng tệp thực thi Node và CLI của chính artifact đó khi khởi chạy bản phát hành tương ứng:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Cài đặt cố định và khởi động nguội {#permanent-installation-and-cold-start}

`backend upgrade` cài đặt cả bản ứng viên (candidate) và bản rollback vào kho lưu trữ cố định của instance trước khi xả tải backend. Mỗi thư mục được định danh bằng mã SHA-256 đầy đủ của nó trong `$OMNITRON_HOME/runtime/releases/`. Việc sao chép không bao giờ di chuyển hay ghi đè một bản phát hành đang chạy. Tệp thực thi Node, backend và bao đóng phụ thuộc đã sao chép được xác thực lại trước khi công bố (publication) và thực thi; một thư mục đã tồn tại nhưng có nội dung khác sẽ bị từ chối.

Bộ chọn khởi động (startup selector) được lưu trữ có giao dịch (transactional) trong `runtime/state.db`, sử dụng kho lưu trữ trạng thái daemon hiện có với độ bền vững SQLite đầy đủ. Nó ghi lại bản phát hành hiện tại, bản phát hành trước đó, phiên bản bộ chọn (selector revision) và một bản phát hành launcher được ghim riêng. Một hợp đồng khóa cài đặt độc quyền (exclusive installation lease) ngăn chặn các tiến trình nâng cấp hoặc bộ chọn chạy đồng thời; khóa của một trình cài đặt đã chết có thể được thu hồi. Quá trình khởi động nguội (cold startup) dùng chung khóa này cho đến khi daemon khởi tạo xong, loại bỏ tình trạng tranh chấp (race) giữa việc chọn phiên bản và tệp PID.

Sau lần nâng cấp thành công đầu tiên, hãy sử dụng điểm vào ổn định:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Đối với một `OMNITRON_HOME` khác, launcher nằm trong thư mục `runtime/bin` của instance đó và giữ nguyên đường dẫn instance. Nó đi theo bản phát hành đã chọn và sử dụng Node của chính bản phát hành đó. Các luồng khởi động nền (detached) và tiền cảnh (foreground) thông thường cũng tuân theo bộ chọn này. Một artifact đã chọn bị thiếu, bị chỉnh sửa hoặc không tương thích sẽ gây ra lỗi, tuyệt đối không tự động lùi ngầm về một source checkout.

Quá trình khởi động tiền cảnh giải phóng khóa cài đặt sau khi khởi tạo xong trong khi vẫn giữ tiến trình daemon tiếp tục chạy. Một launcher chuyển tiếp (forward) tới runtime đã chọn sẽ chờ tiến trình đó và giữ nguyên mã thoát của nó. Bộ kiểm thử chuẩn hóa (qualification) cho native CLI bao gồm khởi động nền, khởi động tiền cảnh đã cài đặt và chuyển tiếp từ một runtime khác, kể cả tắt máy qua RPC và việc gọi lặp lại đối với một daemon đang chạy.

Để chuẩn bị một bản cài đặt trong khi backend và execution owner đang dừng:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` chỉ sao chép và xác minh. `select` từ chối backend hoặc owner đang chạy, một quá trình kích hoạt chưa hoàn tất và một chuyển đổi di trú (migration) không tương thích. Hãy dùng `upgrade` cho một bản cài đặt thường trú (resident) đang chạy. Việc chọn một bản phát hành không phát lại (replay) checkpoint bàn giao (handoff) cũ: một lần khởi động nguội thông thường sẽ đọc danh sách đăng ký dự án và cấu hình hiện tại. Một owner đang sống với các ứng dụng hiện có vẫn yêu cầu phục hồi có xác thực thay vì đối soát khi khởi động.

Ý định kích hoạt (activation intent) được ghi bền vững trước khi cho bản cũ nghỉ hưu; bộ chọn chỉ commit sau các bước kiểm tra độ sẵn sàng công khai và danh tính ứng dụng. Nếu coordinator bị chết hoặc việc công bố thất bại, quá trình kích hoạt dở dang sẽ chặn việc khởi động nguội. `backend recover` có thể xác minh và xác nhận một tiến trình kế nhiệm đã sẵn sàng mà không cần khởi chạy controller thứ hai; ngược lại, nó sẽ khôi phục bản rollback đã xác minh sau khi chứng minh được backend không còn chạy và danh mục của owner không thay đổi. Các công cụ chẩn đoán quản trị và phục hồi vẫn có thể truy cập thông qua launcher ổn định trong trạng thái này. Sau một lần kích hoạt thành công, bản phát hành quản lý đã được chứng minh sẽ trở thành recovery bootstrap; một bản ứng viên thất bại không thể thay thế nó. Một lần rollback về bản cũ sau này vẫn giữ lại bản phát hành quản lý có năng lực đó.

`execution/active-backend.json` vẫn là một biên nhận chẩn đoán (diagnostic receipt). Cơ sở dữ liệu cài đặt chính là bộ chọn khởi động. Không có cơ chế tự động xóa bản phát hành: hãy giữ lại các bản phát hành đã chọn, rollback và launcher, cùng mọi artifact vẫn đang được một owner hoặc ứng dụng sử dụng. Cụ thể, việc cài đặt một backend cố định không di dời một owner đang chạy khỏi artifact ban đầu của nó.

## Thay thế backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` xác thực cả artifact ứng viên (candidate) lẫn artifact hoàn tác (rollback) mà không cần rút lưu lượng yêu cầu (drain).
Bất cứ khi nào có hạ tầng được bảo toàn (bao gồm các thế hệ gateway từ bản checkout dự án được giữ lại), quá trình thay thế sẽ xác minh việc tiếp nhận (adoption) của **cả** ứng viên lẫn bản hoàn tác trước khi ủy quyền cho một guardian hiện có và kiểm tra lại một lần nữa đối chiếu với checkpoint đã đóng băng trước khi cho ngừng hoạt động (retirement), đồng thời phân biệt giữa từ chối từ container với từ chối từ peer thông qua các mã vấn đề định kiểu (`inspection-unavailable`, `ownership-unverified`, `unhealthy`, `probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`). Trong giai đoạn chấp nhận sau khởi động trên một phân bổ đang chạy khớp hoàn toàn và không thay đổi, `probe-pending` (probe gốc bị cũ hoặc thất bại trên một thế hệ vẫn đang khỏe mạnh) sẽ trì hoãn việc chấp nhận trong giới hạn thời gian quan sát thay vì báo lỗi ngay lập tức. `omnitron backend select <sha256> --check` hỗ trợ thêm `--check-return <selected-sha256>` (không tương thích với `--schema-plan`) để xác minh cả runtime triển khai và runtime quay lại, các migration hai chiều và bản xem trước hạ tầng khởi động nguội trực tiếp trong cùng một lần kiểm tra chỉ đọc (`returnCheck`), đồng thời báo cáo `directPairRestartProtocol: 1` khi hỗ trợ thay thế nguội trực tiếp A→C và `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) cho các ứng dụng do controller quản lý dưới dạng user-service cần gửi lại bản phân phối mới hoặc kiểm tra biên nhận trước khi chuyển đổi owner. `omnitron --json backend install` báo cáo `receiverRetentionProtocol: 1` trên các bản cài đặt receiver quản trị và phát ra `RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`) khi kiểm tra dự phòng trước khi sao chép từ chối trước lúc thực hiện sao chép. Quá trình kích hoạt lặp lại việc xác thực trước khi cho ngừng hoạt động. Các tệp migration cơ sở dữ liệu bị thay đổi sẽ bị từ chối theo mặc định. Một bản mở rộng schema chính (master schema) tương thích đòi hỏi kế hoạch tách biệt, chính xác được mô tả bên dưới. Quá trình thay thế cũng kiểm tra nhật ký migration hiện có thông qua runner Kysera dùng chung của Omnitron trước khi mở ingress công khai. Các migration đang chờ xử lý, bị thay đổi hoặc không rõ nguồn gốc chưa được phê duyệt sẽ khiến trạng thái sẵn sàng bị từ chối; bước kiểm tra này không bao giờ tạo lịch sử hay áp dụng migration. Các bản ghi cũ không có checksum vẫn được `omnitron migrate verify --daemon` đánh dấu rõ ràng là chưa được xác minh. Việc áp dụng riêng lẻ một migration không thể vượt qua bước kiểm tra tính tương thích của artifact.

Quá trình thay thế diễn ra qua các ranh giới sau:

1. Từ chối các phiên SSH đang hoạt động, các lượt truyền tệp, pipeline và bản dựng phát hành (release build). Rút cạn các lời gọi RPC đã tiếp nhận, thao tác thuộc tính, tác vụ Netron và quá trình đối soát hạ tầng cho đến khi trả về phản hồi.
2. Xác minh và cài đặt các artifact ứng viên/hoàn tác; xác thực danh tính và đặc tả container gốc. Ghi lại quyền sở hữu dự án, khoảng chờ thử lại (retry backoff), cấu hình giám sát và danh tính ứng dụng vào một checkpoint riêng tư.
3. Tạm dừng thu thập metric và đánh giá cảnh báo. Hoàn tất việc thu thập mọi mẫu tiến trình con đã yêu cầu và lưu bền vững lô mẫu đã chấp nhận. Chờ các tác vụ cảnh báo đang chạy dở ổn định xong. Sau khi các bước này thành công, ghi nhận quyền cấp phép (grant) cho controller mới trước khi cho phép thao tác thay đổi trạng thái đầu tiên của nó. Owner sẽ kiểm tra epoch trên các thao tác ghi và xác nhận.
4. Chỉ cho ngừng các dịch vụ backend. Owner vẫn tiếp tục chạy các ứng dụng và thu thập log.
5. Khởi động ứng viên và tiếp nhận hạ tầng hiện có. Mở RPC công khai và tiếp tục thu thập metric ngay khi ứng viên sẵn sàng.
6. Xác minh trạng thái sẵn sàng công khai, danh tính owner, epoch, PID của các ứng dụng, thời gian khởi động và số lần khởi động lại. Chỉ khi đó mới hoàn tất quá trình ngừng hoạt động của bản cũ.

**Nếu quá trình bàn giao bị quá thời gian trước khi ngừng hoạt động.** Backend đang phục vụ sẽ tiếp tục thu thập metric trở lại.
Kiểm tra `omnitron --json backend installation` để tìm quá trình kích hoạt chưa hoàn tất và
`omnitron --json status` để xem thế hệ của owner và ứng dụng.
`omnitron --json metrics` hiển thị lần ghi đã commit gần nhất, các mẫu đang nằm trong hàng đợi và
số lượng đã bị loại bỏ trong tiến trình này.

Một backend đang phục vụ được dựng từ `0f4b697b` trở về sau sẽ báo cáo rõ tác vụ mà nó đang
chờ tại thời hạn 30 giây. Ví dụ, `child metric sampling` cho biết có một
lượt kéo dữ liệu chưa xong, `metric storage flush` cho biết thao tác ghi bền vững vào kho lưu trữ, và
`writing the firing delivery receipt` cho biết thao tác ghi cơ sở dữ liệu sau khi một cảnh báo
đã được gửi đi. `pendingSamples` và `writing` hiển thị hàng đợi metric tại thời điểm đó.
Quá trình lưu bền vững metric có thể hoàn tất trong khi thông báo vẫn đang được gửi đi.
Các bản dựng cũ hơn chỉ báo cáo một lỗi quá thời gian metric chung cho tất cả các khoảng chờ này.

Một pool có thể thay thế worker sau khi bàn giao theo chính sách tái chế thông thường của nó. Hãy đối chiếu bảng kiểm kê đã ghi nhận tại thời điểm chuyển giao trước tiên. Đối với sự thay đổi PID diễn ra sau đó, hãy đối chiếu ID của worker trong log của owner với lý do tái chế của nó (ví dụ: `max_lifetime`) và mã thoát của nó.

Một ứng viên thất bại sẽ bị dừng lại và artifact trước đó được khởi động lại dưới một epoch mới. Việc hoàn tác không tái sử dụng quyền cấp phép cũ. Nếu không thể chứng minh được danh tính hoặc sự bảo toàn bảng kiểm kê, quá trình khôi phục tự động sẽ dừng lại thay vì phỏng đoán xem cần kết thúc hay khởi chạy lại tiến trình nào.

Một dịch vụ gặp lỗi trước khi tạo được container có thể chuyển giao trạng thái lỗi đó khi kiểm tra Docker gốc xác nhận rằng container không tồn tại. Checkpoint gắn kết trạng thái vắng mặt này tách biệt với dịch vụ mong muốn và lỗi của nó; ứng viên xác minh lại điều đó và giữ nguyên trạng thái lỗi. Docker daemon không khả dụng không phải là bằng chứng cho sự vắng mặt. Một container từng được quan sát thấy nhưng nay bị mất, danh tính/đặc tả container bị thay đổi hoặc checkpoint cũ không có bằng chứng này vẫn sẽ bị từ chối chuyển giao. Quá trình bàn giao không tự sửa chữa hạ tầng hay biến một dịch vụ đang lỗi thành khỏe mạnh.

### Xác minh biên nhận gắn kết trước đây {#historical-mounts}

Một số backend cũ hơn đã ghi nhận các điểm gắn kết (mount) theo đúng thứ tự do Docker trả về.
Trong quá trình bàn giao, ứng viên sẽ kiểm tra mỗi container được giữ lại một lần. Nếu
phép so sánh chuẩn hóa (canonical) cho kết quả khác biệt, ứng viên có thể đối chiếu toàn bộ
biên nhận trước đây với các quan sát tương ứng theo đúng thứ tự ban đầu của chúng.
Nó không thể trộn lẫn các định dạng so sánh giữa các dịch vụ hoặc thử các thứ tự thay thế khác.

Sau khi khớp, bộ giám sát sẽ sử dụng các phép so sánh chuẩn hóa. Nó giữ lại phê duyệt
ban đầu để phục vụ khôi phục và kiểm tra lại tài nguyên khi quay trở lại. Nếu thiếu
bằng chứng bắt buộc, quá trình bàn giao sẽ dừng lại. Một tệp gateway bị thay đổi cần một
[bản cập nhật cấu hình đã được rà soát](./releases.md#prepare-gateway) riêng biệt. Chỉ riêng
một container đang chạy không thể chứng minh các worker của nó đã nạp cấu hình nào.

## Khôi phục sau sự cố sập backend {#recovery-after-a-backend-crash}

Một backend thường trú đã niêm phong (sealed resident) duy trì một nhật ký khôi phục riêng tư ngay cạnh socket của owner, tại `execution/recovery.db`. Nó tái sử dụng kho lưu trữ SQLite của daemon với thiết lập `synchronous=FULL`. Trước khi thay đổi dữ liệu sổ sách quyền sở hữu, nó vô hiệu hóa bền vững chứng chỉ trước đó; nếu thao tác ghi thất bại, thay đổi trạng thái sẽ bị từ chối. Bản chụp (snapshot) cuối cùng vẫn được lưu giữ riêng để phục vụ chẩn đoán nhưng không bao giờ được chấp nhận làm chứng chỉ khôi phục hiện hành.

Mỗi năm giây, một backend ở trạng thái yên tĩnh sẽ đọc sổ sách về owner, danh bộ dự án (project registry) và hạ tầng mà không cần rút ingress, cấp phát container hay tạm dừng ứng dụng. Nó chỉ công bố một thế hệ ổn định khi không có thay đổi thực thi hay thao tác vòng đời nào đang dở dang. Các phiên SSH, lượt truyền tệp, pipeline và bản dựng đang hoạt động sẽ ngăn việc cấp chứng chỉ. Các bản chụp không thay đổi sẽ không bị ghi đè lại. `execution.recovery` báo cáo `pending`, `ready` hoặc `unavailable` kèm theo lý do; một thao tác đang chờ (`pending`) không phải là lỗi sức khỏe của ứng dụng.

Chạy `omnitron backend recover` không kèm checkpoint để khôi phục một backend bị sập từ chứng chỉ hiện tại của nó. Lệnh này sẽ từ chối nếu còn controller đang chạy, quá trình kích hoạt chưa hoàn tất, artifact được chọn chưa được xác minh hoặc khác biệt, danh bộ dự án bị thay đổi từ bên ngoài, quyền cấp phép owner/controller thay đổi hoặc có bất kỳ sai khác nào trong bảng kiểm kê ứng dụng đã ghi nhận. Việc tiếp nhận hạ tầng sẽ kiểm tra đặc tả container thực tế trước khi mở trạng thái sẵn sàng công khai. Quá trình khôi phục xin cấp một quyền có rào chắn (fenced grant) mới và đi theo đúng lộ trình thay thế đã được xác thực như một bản cập nhật có kế hoạch; nó không bao giờ phát lại quá trình khởi động ứng dụng hay migration.

Sự cố sập xảy ra trong lúc thay đổi trạng thái có thể khiến trạng thái khôi phục chưa được chứng nhận. Bảng kiểm kê tiến trình bị thay đổi, bao gồm việc ứng dụng khởi động lại sau khi cấp chứng chỉ, cũng đòi hỏi phải đối soát thay vì tiếp nhận tự động. Hãy sử dụng lý do được báo cáo và nhật ký riêng tư để điều tra; không được dừng một owner đang sống chỉ để vượt qua bước kiểm tra. Nếu bản thân quá trình khôi phục bị gián đoạn sau khi chuẩn bị quyền cấp phép, bản cài đặt runtime sẽ ghi lại checkpoint bàn giao tường minh cho lệnh `omnitron backend recover /absolute/private/handoff-ID.json`.

Các tùy chọn điều khiển khôi phục và nâng cấp chuyên biệt bổ sung:

- **Hoàn tác ứng viên đã được chứng nhận:** nếu một backend ứng viên đã kịp công bố
  chứng chỉ khôi phục của riêng nó trước khi bước kiểm tra bảng kiểm kê cuối cùng thất bại, hãy xem trước và
  áp dụng hoàn tác bằng
  `omnitron backend recover <checkpoint> --certified-candidate --check` và
  `--review <sha256>`.
- **Khôi phục trạng thái hiện tại nguội:** sau khi một tiến trình ghi đã rà soát thoát dưới trạng thái
  tạm giữ `unconfirmed`, hãy kiểm tra `omnitron backend installation --recovery`
  (`userServiceBinding`) và rà soát việc khôi phục bằng
  `omnitron backend recover --current-state --check` rồi tiếp theo là
  `--review <digest>`.
- **Checkpoint guardian & nâng cấp đã kiểm tra trước:** chuẩn bị thay thế guardian
  từ một checkpoint khôi phục hiện có bằng
  `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`,
  hoặc thực thi một bản nâng cấp gắn với tệp kiểm tra đã lưu bằng
  `omnitron backend upgrade <dist> --from-check <file>`.
- **Báo cáo tiến độ, tái xác thực & đồng bộ cục bộ tự động:** đặt
  `OMNITRON_UPDATE_PROGRESS=1` để truyền phát các sự kiện tiến độ phân tách theo dòng trên
  stderr trong quá trình chạy `omnitron --json runtime update`. Đối với phạm vi phát triển
  cục bộ không thay đổi, hãy sử dụng `pnpm exec xec update local-auto --status` và
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (chờ tối đa 60 giây
  ở mỗi đầu cho các chứng chỉ khôi phục `pending` tạm thời với
  `code: 'execution-busy'` trong lúc tắt/khởi động; tái sử dụng runtime đã cài đặt
  được xác minh và kế hoạch đã chuẩn bị khớp từ lần `--dry-run` trước đó, xác minh bất kỳ
  bàn giao `stack-reattest` (`scopedReview`) nào đã được chấp nhận riêng cho một commit
  consumer sạch đã thay đổi thông qua `omnitron --json sdk status --project-dir <root> --stack <stack>`
  trước khi chuẩn bị và một lần nữa trước khi kích hoạt, dựng
  controller tăng dần (incremental) qua Turbo trong khi phân giải trình xác minh controller
  từ chính gói của nó, tuân thủ `OMNITRON_DEV_BUILD_ENV` cho các biến môi trường
  trình biên dịch nằm trong danh sách cho phép tường minh, và sau khi chấp nhận sẽ chuyển việc dọn dẹp
  cho một worker chạy nền tách rời được ghi nhận trong `runtime/accepted-cleanup.json`,
  đồng thời chỉ giải phóng các tham chiếu vai trò lỗi thời trong `runtime/local-updates/`
  trên một chuỗi bàn giao owner được chấp nhận không đứt đoạn, báo cáo các lý do giữ lại có cấu trúc
  dưới `policy` / `reasons` và cho ngừng các tham chiếu Console bị thay thế sau khi xác minh),
  `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`
  (`stack revalidate --checkout-restart`) khi bắc cầu qua một backend cục bộ trước đó
  vốn có từ trước khi có cơ chế khôi phục khởi động lại gateway checkout, hoặc
  `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct` cho các bản nâng cấp
  máy chủ (bao gồm các bàn giao thường trú `kind: 'user'` của trình quản lý người dùng Linux được dàn sẵn
  bằng `xec host-operator --user-pair`, nơi `verifyManagedBoot` chứng minh lại
  các biên nhận đã cài đặt, tệp thực thi, hạ tầng và cây phát hành qua các lần
  khởi động lại thường trú; sau các bản cập nhật nguội phạm vi hệ thống hoặc người dùng Linux đã được xác nhận,
  controller tự động điều phối một hợp đồng giữ lại (retention lease) tách biệt để cho ngừng
  các runtime bị thay thế sau khi xác minh cả bốn kho lưu trữ SQLite cục bộ và kiểm toán
  `node.runtime.retention`).
- **Tính tương thích khi hoàn tác Studio và Flows:** trước khi hoàn tác một controller về
  bản phát hành niêm phong cũ hơn, hãy kiểm tra `shared/controller-journal-formats.json`
  (`studioProviders: 1`) và rút cạn hoặc rào chắn các lượt nhóm Studio đang hoạt động, các phiên
  adapter đồng thời và các lượt chuyển giao luồng (flow) ngang hàng; một controller cũ hơn định dạng
  nhật ký mới không thể mở lại một cách an toàn các bản ghi phòng hoặc bản ghi chuyển giao luồng mới hơn.

Bản thân nhật ký không tự cài đặt trình giám sát hệ điều hành (OS supervisor) hay đảm bảo khôi phục khi owner hoặc máy chủ gặp sự cố. Chế độ không được quản lý (unmanaged) vẫn cần người vận hành hoặc một controller bên ngoài gọi lệnh khôi phục sau khi chứng minh được backend đã ngừng hoạt động.

## Giám sát hệ điều hành độc lập {#independent-os-supervision}

Khi bật `executionHost.enabled`, `omnitron service install --prepare` ghi một kế hoạch có thể xem xét tại `runtime/supervision-plan` mà không dừng tiến trình hay nạp các dịch vụ của hệ điều hành. Kế hoạch chứa cấu hình runtime riêng tư và cả hai định nghĩa dịch vụ. Đối với backend đang chạy, bước chuẩn bị yêu cầu chứng chỉ khôi phục hiện tại của nó và lấy môi trường từ tiến trình đó. Quá trình này chờ tối đa 15 giây cho chứng chỉ đang chờ xử lý, đồng thời giải phóng quyền thuê cài đặt giữa các lần thử để bên phát hành có thể tiếp tục tiến trình. Mỗi lần thử đều lặp lại các bước kiểm tra chấp nhận; chứng chỉ phải khớp với cả PID backend hiện tại lẫn runtime đã chọn. Nếu hết thời gian chờ, hệ thống sẽ báo cáo lý do từ chối cụ thể và không phát hành kế hoạch dở dang nào. Việc chờ này không bao giờ dừng tiến trình hoặc bỏ qua bước xác thực khôi phục. Quá trình cài đặt giữ nguyên môi trường đã chuẩn bị xuyên suốt khoảng tạm dừng thay vì thay thế bằng các giá trị từ shell đang thực hiện cài đặt. Một owner đang hoạt động nhưng không được quản lý không thể đổi quyền sở hữu dịch vụ hệ điều hành tại chỗ: hãy hoàn tất việc tắt có kiểm soát ban đầu trước khi chạy `omnitron service install`. Lệnh cài đặt sẽ từ chối nếu backend hoặc owner đang chạy thay vì ngầm dừng chúng.

Kế hoạch mặc định ghim cả hai vai trò vào runtime đã chọn. Để chuẩn bị một owner đã cài đặt khác, hãy dùng `omnitron service install --prepare --owner-runtime <sha256>`. Trình xác minh artifact thông thường sẽ kiểm tra các byte đã niêm phong, tính tương thích native và khả năng thực thi của nó đối với backend đã chọn. Kế hoạch ghi lại cả hai giá trị hash và kết xuất từng vai trò từ tệp thực thi riêng của nó; quá trình cài đặt yêu cầu cùng giá trị hash của owner, backend đã chọn và phạm vi dịch vụ. Điều này cho phép tạo ra một tổ hợp khôi phục được thẩm định rõ ràng mà không cần chỉnh sửa các tệp dịch vụ được sinh ra. Tuy nhiên, nó không chứng minh tính tương thích của ứng dụng hay schema dữ liệu: hãy thẩm định riêng những yếu tố đó, bao gồm mọi giới hạn của cơ chế theo dõi mã nguồn.

Sau khi dừng instance, hãy chạy lại `omnitron service install --prepare` để xem xét một owner đã cài đặt khác hoặc backend mới được chọn. Bước chuẩn bị xác thực cấu trúc của kế hoạch đã lưu, instance, thư mục thực thi, phạm vi dịch vụ và danh tính vai trò native. Nó sao chép chính xác môi trường riêng tư đã lưu, bao gồm cả các secret của môi trường đó, ngay cả khi shell đang chạy chuẩn bị không có các biến tương ứng. Bản ghi đã lưu không hợp lệ sẽ bị từ chối; bước chuẩn bị không thay thế bản ghi đó bằng giá trị mặc định của shell. Hãy xem xét kế hoạch mới trước khi cài đặt. Quá trình cài đặt vẫn sẽ từ chối các lựa chọn owner hoặc backend đã thay đổi cho đến khi một bước chuẩn bị tường minh ghi nhận các liên kết đó.

Bước chuẩn bị và bước cài đặt dùng chung khóa thao tác runtime. Quá trình cài đặt cũng yêu cầu các tác vụ launchd phải ở trạng thái chưa nạp, hoặc các unit systemd phải ở trạng thái không hoạt động và không có tác vụ nào đang xếp hàng, đồng thời kiểm tra lại bằng chứng tiến trình trước khi ghi các tệp đang hoạt động. Kết quả truy vấn hệ điều hành không xác định sẽ khiến cài đặt bị từ chối. Đối với một cửa sổ bảo trì owner theo kế hoạch, trước tiên cần yêu cầu có chứng chỉ khôi phục sẵn sàng, guardian sẵn sàng không có thao tác đang chờ, và lựa chọn runtime đã ổn định; một chứng chỉ có thể trở nên sẵn sàng trước khi quá trình bàn giao kết thúc.

Đối với cửa sổ bảo trì owner, hãy xem xét và dừng từng stack ứng dụng bằng `stack stop <project> <stack> --keep-infrastructure --dry-run`, sau đó thực thi cùng chế độ đó với mã digest xem xét của nó. Thao tác này giữ lại các cơ sở dữ liệu, bộ nhớ đệm, các container khác của stack, quyền sở hữu và các bản phát hành đã chọn, đồng thời vô hiệu hóa bền vững việc tiếp tục chạy ứng dụng và chặn khởi chạy watcher/khôi phục. Hãy xác nhận tiến trình đã thoát và mọi biên nhận trên từng node trước khi tắt các dịch vụ owner native. Không được thay thế bằng lệnh dừng toàn bộ stack khi kế hoạch yêu cầu hạ tầng phải tiếp tục sẵn sàng. Việc giữ lại container tự nó không chứng minh tính an toàn khôi phục của ứng dụng hay schema dữ liệu; hãy thẩm định riêng các bản phát hành chính xác và khả năng khôi phục nghiệp vụ. Sau khi owner mới được xác minh, hãy khởi động tường minh các bản phát hành đã xem xét và kiểm tra tình trạng hoạt động của chúng. Việc khởi động lại backend hoặc owner không được âm thầm hoàn tác lệnh dừng bảo trì.

Owner chạy trong `dev.omnitron.owner` trên macOS hoặc `omnitron-owner.service` trên Linux. Dịch vụ daemon hiện có chạy một guardian, thực thể này sở hữu toàn bộ các thế hệ backend. Nó sử dụng cùng các hàm thay thế và khôi phục đã được chứng nhận như CLI. Các thao tác nâng cấp và khôi phục qua CLI đều ủy quyền qua Unix socket riêng tư của nó, nhờ vậy tiến trình kế nhiệm được khởi chạy từ shell không thể thoát khỏi sự giám sát của hệ điều hành. Danh tính điều khiển riêng tư của backend đã chọn sẽ xác định thư mục gốc instance của nó trước khi tra cứu trình giám sát; một socket công khai tùy chỉnh không bao giờ bị chuyển hướng về instance mặc định của shell gọi lệnh. Quá trình khôi phục lấy instance từ checkpoint đã xác thực hoặc nhật ký đã chứng nhận và kiểm tra thư mục thực thi của nó. Một guardian sẽ từ chối nâng cấp hoặc khôi phục của một instance khác. Không có endpoint HTTP công khai nào phơi bày socket này.

Một lần kiểm tra sức khỏe định kỳ của guardian không đại diện cho thao tác của người vận hành. Một lệnh có thể đặt chỗ tiếp nhận trong khi quá trình kiểm tra chỉ đọc đó hoàn tất, tối đa mười giây. Lệnh thứ hai, quá trình khôi phục chủ động hoặc lệnh tắt sẽ bị từ chối. Quá trình tiếp nhận lặp lại các kiểm tra cô lập trước khi bắt đầu công việc. Một lệnh đã quá thời gian chờ không bao giờ được thực thi sau đó, và `operationPending` bao gồm cả lệnh đã đặt chỗ. Phần sửa lỗi nằm trong guardian: chỉ thay thế backend sẽ không thể cập nhật hành vi tiếp nhận của một guardian cũ hơn.

Trước khi chấp nhận owner được quản lý, backend xác minh các PID chính của launchd/systemd native, tiến trình cha guardian của nó và, trên Linux, các cgroup tách biệt giữa owner/backend. Chỉ riêng cấu hình hay các cờ môi trường không thể thiết lập sự cô lập. Các điểm đầu vào của dịch vụ xác minh artifact đã ghim của chúng trước khi nạp runtime. Các ứng viên backend vẫn nằm trong nhóm tiến trình của guardian; các tiến trình owner và ứng dụng vẫn nằm trong dịch vụ riêng của chúng.

Nếu một backend chết, guardian chỉ khôi phục nó từ một checkpoint đã chứng nhận hoặc một lần kích hoạt bị gián đoạn đã được ghi nhận. Nếu guardian chết, hệ điều hành sẽ khởi động lại nó và các kiểm tra quyền sở hữu tương tự sẽ được áp dụng. Các lần thử khôi phục lại sử dụng cơ chế backoff có giới hạn và giữ nguyên lý do khi trạng thái không thể chứng minh được. `omnitron service status` đọc thông tin chẩn đoán của guardian ngay cả khi backend không khả dụng; các tệp riêng tư `execution/supervisor.log`, `supervisor-state.json` và `backend-startup.log` cung cấp bằng chứng nền tảng. Một backend đang sống nhưng chưa được xác minh không bao giờ bị nhân bản hay tự động kết thúc.

Dịch vụ owner cố ý không tự khởi động lại sau khi gặp sự cố trong cùng một lần khởi động máy chủ. Một số ứng dụng cổ điển sử dụng các nhóm tiến trình riêng biệt, vì vậy một owner mới không thể giả định rằng toàn bộ tiến trình của phiên bản tiền nhiệm đã biến mất. Một biên nhận bền vững phân biệt giữa việc tắt sạch, một lần khởi động máy chủ mới và quyền sở hữu không chắc chắn. Hãy đối soát các tiến trình còn sống trước khi khôi phục owner; chỉ thay đổi biên nhận thôi không phải là đối soát. Lệnh `omnitron down` thông thường sẽ dừng cả dịch vụ lẫn ứng dụng, và `omnitron up` khởi động lại chúng. Các lần hệ điều hành chỉ khởi động lại backend sẽ giữ nguyên các ứng dụng khi có sẵn một checkpoint đã chứng nhận.

Đối với phạm vi hệ thống, hãy chuẩn bị với tư cách tài khoản sở hữu instance không phải root bằng lệnh `omnitron service install --scope system --prepare`, sau đó nhờ quản trị viên cài đặt các tệp unit đã xem xét tại các đường dẫn được báo cáo. Các unit hệ thống nêu tên tài khoản đó một cách tường minh. Không chuẩn bị runtime ứng dụng bằng quyền root hoặc sao chép secret vào các chỉ thị môi trường của unit. Bản ghi giám sát riêng tư giữ lại các giá trị môi trường runtime bắt buộc; các định nghĩa unit chỉ mang đường dẫn của instance.

### Di trú một node Linux hiện có {#migrating-an-existing-linux-node}

Một daemon ghép cặp sở hữu các tiến trình ứng dụng của nó. Lần chuyển đổi đầu tiên sang các dịch vụ hệ thống độc lập đòi hỏi phải khởi động lại ứng dụng có kiểm soát. Các lần thay thế **backend** tiếp theo sẽ giữ nguyên owner, các PID ứng dụng và các liên kết phụ thuộc runtime. Việc thay thế chính owner vẫn yêu cầu một cửa sổ bảo trì.

Chuẩn bị một bản sao đã niêm phong bằng tệp thực thi Node và các phụ thuộc đã cài đặt của node đó. Trước khi dừng bất cứ thứ gì, hãy xác thực các trình đọc khởi tạo ứng dụng, tình trạng vận hành, quyền hạn socket riêng tư, danh tính trình giám sát native và môi trường đã lưu. Lưu lại cấu hình cũ, các định nghĩa unit, đăng ký dự án và các bản sao lưu SQLite trực tuyến; chuẩn bị các unit owner/backend mới cùng một quy trình khôi phục (rollback) cụ thể song song với bản cài đặt đang chạy.

Việc thay thế owner cũng đòi hỏi kiểm tra khôi phục ứng dụng nguội theo cả hai chiều. Hãy chạy quy trình tiếp nhận phát hành thông thường đối với các đăng ký dự án thực tế, đầu vào cấu hình và các gói lưu trữ đã chọn cho cả phiên bản ứng viên lẫn phiên bản khôi phục (rollback). Handle khởi chạy được giữ lại của một ứng dụng đang chạy không chứng minh rằng một owner mới có thể nạp bản phát hành của nó sau khi các đầu vào đó thay đổi. Chỉ riêng các kiểm tra bàn giao backend thành công không đủ để thẩm định khả năng khôi phục đó. Hãy xử lý sai lệch khai báo trước cửa sổ bảo trì; không bỏ qua bước xác minh digest trong quá trình khôi phục.

Các tiến trình con khởi tạo và các pool sử dụng `cwd` đã khai báo của ứng dụng, quay về thư mục dự án của nó nếu không có. Các tệp bền vững thuộc về vị trí đó hoặc nằm trong một thư mục dữ liệu được cấu hình tường minh, tuyệt đối không nằm trong runtime owner đã niêm phong. Hãy xác thực ranh giới này bằng các tiến trình con thực tế; giá trị hash gói không đổi không thể biện minh cho các thao tác ghi ngoài ý muốn vào cây runtime đã cài đặt.

Giữ nguyên tài khoản instance hiện có, thư mục gốc và các liên kết phụ thuộc ứng dụng. Việc đổi một bản cài đặt kế thừa do root sở hữu sang tài khoản khác là một đợt di trú riêng biệt: nó có thể ảnh hưởng đến các tệp ứng dụng, thông tin xác thực và quyền truy cập container. Luồng tự động `service install --prepare` vẫn tiếp tục yêu cầu một tài khoản không phải root đối với các bản cài đặt hệ thống mới. Một đợt di trú do quản trị viên xem xét đối với instance hiện có thuộc sở hữu root phải giữ lại tường minh danh tính đó và các đường dẫn điều khiển riêng tư; điều này không cấp phép cho một daemon thứ hai hay các socket dùng chung.

Trong cửa sổ bảo trì đã được phê duyệt, hãy tắt tính năng theo dõi tệp, dừng các ứng dụng một cách êm đẹp, xác minh tiến trình của chúng đã thoát, rồi cho ngừng daemon cũ. Bật thực thi thường trú, chọn runtime đã niêm phong và cài đặt hai dịch vụ được giám sát độc lập. Khởi động owner trước backend. Xác nhận danh mục ứng dụng ban đầu, tình trạng vận hành, chứng chỉ khôi phục sẵn sàng, các cgroup native tách biệt và việc chuyển giao nhật ký bền vững trước khi chuyển sang node khác.

Hãy lập kế hoạch riêng cho việc khởi động tiến trình và trạng thái sẵn sàng nghiệp vụ. Một bộ xử lý luồng có thể đã trực tuyến trong khi vẫn đang tái tạo một cửa sổ quan sát hoàn chỉnh; một kết nối khỏe mạnh hoặc PID đang chạy không phải là bằng chứng cho thấy đầu ra của nó đã sử dụng được. Hãy thiết lập ngân sách chấp nhận dựa trên nhu cầu dữ liệu thực tế, độ trễ khởi động và nhịp lấy mẫu của khối lượng công việc. Chẳng hạn, một cửa sổ đầu vào năm phút có thể cần thêm trọn một phút ở ranh giới. Một ngưỡng timeout kiểm tra sức khỏe chung chung bốn phút sẽ buộc phải rollback không cần thiết và tạo ra khoảng trống thứ hai trong dữ liệu đầu vào đó.

Ghi nhận kiểm tra đang chờ gần nhất, lý do của nó và thời gian chờ đã trôi qua. Một kết nối thành công sau đó sẽ thay thế lỗi socket trước đó trong chẩn đoán; đừng báo cáo lỗi cũ đó khi tình trạng sức khỏe nghiệp vụ mới là yếu tố cản trở thực sự. Giữ nguyên kết quả kiểm tra sức khỏe gốc và tạm giữ các đầu ra phụ thuộc cho đến khi nó đạt. Tuyệt đối không ngụy tạo tính đầy đủ, phát lại một dự báo đã lỡ, hoặc liên tục khởi động lại một collector khỏe mạnh để xóa cảnh báo cửa sổ dữ liệu. Hãy đưa cùng các yêu cầu sẵn sàng đó vào bước xác minh rollback. Nếu việc khôi phục runtime đã thành công nhưng trạng thái sẵn sàng dữ liệu vẫn đang chờ, hãy báo cáo tách biệt hai trạng thái đó và xác minh quá trình khôi phục trước khi đóng hồ sơ bảo trì.

Quá trình rollback khôi phục quyền sở hữu dịch vụ, cấu hình và runtime được giữ lại. Trước tiên nó phải chứng minh rằng owner mới và các tiến trình ứng dụng của nó đã dừng. Giữ nguyên các nhật ký mới ghi, các xác nhận sao chép (replication acknowledgment) và dữ liệu ứng dụng: không khôi phục bản chụp nhanh SQLite trước chuyển đổi đè lên chúng. Giữ lại các nhật ký runtime và nhật ký thực thi của lần chuyển đổi thất bại để phục vụ chẩn đoán.

Triển khai ứng dụng từ xa nhận diện một backend được quản lý đã niêm phong và ổn định thông qua runtime đã chọn, tiến trình cha guardian native và các cgroup owner/backend tách biệt. Một lựa chọn lỗi thời hoặc tiến trình không khớp sẽ bị từ chối. Quy trình `fleet upgrade` dạng ghép cặp sẽ từ chối một node được giám sát độc lập trước khi dừng hoặc gán lại bất kỳ ứng dụng nào. Hãy dùng `fleet rollout` cho các backend được quản lý từ xa đã đăng ký và `backend upgrade <sealed-runtime>/packages/0/dist` cho trình giám sát cục bộ. Giữ lại các gói framework vẫn đang được các ứng dụng tham chiếu.

## Siêu dữ liệu checksum trên các migration hiện có {#checksum-metadata-on-existing-migrations}

Việc thêm một checksum được khai báo vào một migration dạng thủ tục hiện có không làm thay đổi thao tác schema của nó. Kiểm tra tương thích dùng chung cho cả việc chọn bản phát hành khi khởi động nguội và thay thế backend chỉ chấp nhận thay đổi này khi toàn bộ tệp và thư mục migration không đổi và cú pháp thực thi của registry giống hệt nhau sau khi loại bỏ các thuộc tính checksum dạng literal đó. Tên, thứ tự, các binding `up`/`down` đã import và tham chiếu SQL migration phải giữ nguyên không đổi. Các mục động, phần thân bị thay đổi, hook, câu lệnh bổ sung và việc thay thế một checksum đã được khai báo trước đó đều bị từ chối. Quá trình kiểm tra phân tích cú pháp các registry mà không import chúng hay thực thi mã migration.

Guardian phiên bản cũ hơn vẫn so sánh toàn bộ registry từng byte một. CLI của bản ứng viên sẽ giải thích giới hạn này trước khi thực hiện drain bất kỳ thành phần nào. Hãy sử dụng [quy trình chuyển đổi guardian hiện có](#updating-the-guardian) để cài đặt một guardian có `migrationChecksumMetadata: 1`, đồng thời giữ nguyên backend đã chọn, execution owner và các tiến trình ứng dụng. Sau đó lặp lại lệnh `backend upgrade --check` và quá trình chuyển đổi backend đã rà soát. Thao tác này không yêu cầu thay thế owner; các thay đổi năng lực owner khác vẫn là một thao tác bảo trì riêng biệt.

Không có hàng lịch sử migration nào bị ghi đè hoặc tiếp nhận lại bởi kiểm tra tương thích này. Các checksum lịch sử mang giá trị null vẫn giữ nguyên trạng thái không xác định, bao gồm cả thời điểm thực thi ban đầu của chúng. Việc rollback về một registry cũ hơn có thể loại bỏ các khai báo checksum, nhưng không bao giờ xóa các checksum đã ghi nhận khỏi cơ sở dữ liệu. Runtime cũ hơn đó có thể không xác minh được các khai báo này; nó không được phép báo cáo kết quả đó như một bằng chứng toàn vẹn mới. Các thay đổi về SQL/schema vẫn yêu cầu kế hoạch schema riêng bên dưới.

## Mở rộng schema tương thích {#compatible-schema-expansion}

Thay đổi schema và thay thế backend là các thao tác tách biệt. `omnitron backend schema prepare` đọc cơ sở dữ liệu của master đang chạy và lưu một kế hoạch riêng tư; `omnitron backend schema apply` áp dụng hoặc tiếp tục kế hoạch đó dưới cùng cơ chế advisory lock của Kysera như các migration Omnitron thông thường.

Nếu launcher đang hoạt động có từ trước khi có các lệnh này, hãy gọi trực tiếp bản ứng viên đã được xác minh: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Chỉ riêng việc cài đặt artifact không chọn bản phát hành đó và cũng không cập nhật launcher đang chạy. Sau khi kích hoạt backend thành công, launcher ổn định sẽ sử dụng bản phát hành đã chọn.

Trước khi chuẩn bị, hãy kích hoạt một cầu nối tương thích hỗ trợ giao thức mở rộng schema 1 trong khi vẫn giữ nguyên migration registry hiện có. Đối với các dịch vụ độc lập, hãy cập nhật guardian lên một bản phát hành hiểu được kế hoạch schema. Cả hai bước đều giữ nguyên execution owner và các tiến trình ứng dụng. Backend cũ không có giao thức tương thích sẽ bị từ chối.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Bước chuẩn bị cài đặt bản ứng viên đã niêm phong mà không chọn hay chạy nó làm backend. Từ Omnitron 0.4.13, bước này sử dụng cùng quy trình rà soát quyền sở hữu mới như bàn giao backend: một bản sao lưu đã biết thuộc quyền sở hữu cục bộ có thể tiếp tục chạy trong khi cơ sở dữ liệu được kiểm tra. Việc rà soát này không hủy bản sao lưu cũng không chứng nhận khả năng khôi phục. Việc áp dụng schema vẫn yêu cầu một chứng chỉ khôi phục ở trạng thái rảnh còn hiệu lực; riêng bước chuẩn bị không cấp quyền thực thi bất kỳ DDL nào. Kế hoạch xác định cả hai mã băm runtime đầy đủ, instance, danh tính cơ sở dữ liệu PostgreSQL và schema thực tế, phần thân migration không đổi, registry theo đúng thứ tự, các checksum mới chính xác, lịch sử hiện tại và owner được giữ lại. Kế hoạch không chứa mật khẩu cơ sở dữ liệu. Chỉ những migration được khai báo tường minh là phần mở rộng tương thích ngược trong chính sách đã rà soát của bản ứng viên mới đủ điều kiện. Chỉ riêng một tên tệp mới là không đủ. Chính sách đã công bố của bản 0.4.13 bao gồm kết quả biên nhận nhân bản, lịch sử chỉ số, cluster lease và các bản ghi tiếp nhận pipeline cho phép giá trị null. Mỗi bản ứng viên khai báo các phần mở rộng được hỗ trợ trong `schema-expansion-policy.ts`. Việc rollback runtime giữ nguyên các cột bổ sung cùng dữ liệu của chúng. Nó tuyệt đối không được chạy down migration mang tính phá hủy để xóa các yêu cầu đã rà soát hoặc lịch sử khôi phục. Hãy kiểm định runtime rollback được giữ lại với schema đã mở rộng và phần ánh xạ DTO công khai của nó.

Bước áp dụng xác minh lại instance đang chạy và lựa chọn hiện tại. Nó phát hành bền vững biên nhận tương thích chính xác **trước khi** thực thi DDL, sau đó kiểm tra lại lịch sử trên kết nối đã khóa của Kysera. Thời gian chờ lấy khóa cơ sở dữ liệu được giới hạn tối đa năm giây cho mỗi khóa và sáu mươi giây cho từng câu lệnh riêng lẻ; cơ sở dữ liệu bị chặn sẽ trả về lỗi chứ không chờ đợi schema vô thời hạn. Sự gián đoạn ở coordinator có thể để lại một kế hoạch đã được phê duyệt: hãy chạy lại chính lệnh `apply` đó. Các phần bổ sung đã commit được nhận diện thông qua checksum đã ghi nhận và sẽ không bị chạy lại. Các thay đổi lịch sử không liên quan, sai lệch, thiếu định nghĩa hoặc khác cơ sở dữ liệu sẽ làm dừng thao tác.

Nhật ký daemon hiện lưu các checksum nội dung mới thông qua cột checksum cho phép giá trị null của Kysera. Các tên, dấu thời gian hiện có và các checksum cũ chưa biết vẫn giữ nguyên; điều này không chứng thực hồi tố cho mã nguồn cũ. Kiểm tra chỉ đọc không bao giờ tạo cột này. Trong quá trình thiết lập migration, Kysera sẽ thêm cột này trong khi đang giữ khóa hiện có của nó. Danh tính nhật ký đã triển khai và danh tính khóa được giữ nguyên.

Một runtime tương thích chỉ chấp nhận lịch sử migration tương lai khi có một biên nhận riêng tư khớp với artifact bất biến của chính nó, các phần thân migration gốc, danh tính cơ sở dữ liệu và mọi checksum tương lai được quan sát thấy. Cơ chế này cũng hỗ trợ khởi động nguội lại sau khi một migration đã commit nhưng coordinator bị dừng đột ngột trước khi đánh dấu kế hoạch hoàn tất. Các hàng tương lai không xác định hoặc không có checksum đều bị từ chối. Một runtime tương thích không thể rollback các migration mà nó không sở hữu.

Trong các bản dựng chứa `d52ccdde`, cảnh báo **Linux storage degraded** bổ sung PostgreSQL migration `018_host_storage_alert` trên master và migration `002_host_storage_alert` trên các node SQLite. Trước khi mở rộng, hãy chạy một backend tương thích có khả năng phân biệt các cảnh báo được tạo cục bộ với các sự kiện nhận từ một node đã xác thực. Omnitron xác minh trình ghi được giữ lại và phần thân migration chính xác. Một sự kiện trước đó không thể xác định nguồn gốc sẽ lưu lại trong lịch sử ở trạng thái chưa xác minh. Master gắn kết schema mới với cả hai runtime đã niêm phong trong biên nhận cục bộ của nó. Một node SQLite áp dụng migration của nó khi khởi động và có thể quay trở lại backend tương thích đó mà vẫn giữ nguyên vẹn lịch sử cục bộ. [Chẩn đoán lưu trữ máy chủ](./diagnostics.md#host-storage-health)

Để quay lại cầu nối được giữ lại, hãy sử dụng `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Schema vẫn giữ ở trạng thái đã mở rộng. Cả thao tác nâng cấp và rollback đều xác thực lại kế hoạch đã áp dụng và cơ sở dữ liệu; `--schema-plan` không phải là tùy chọn ghi đè tương thích tổng quát. Hãy lưu giữ kế hoạch, biên nhận, chỉ mục biên nhận và cả hai bản phát hành đã niêm phong chừng nào vẫn còn cần khả năng rollback.

Từ Omnitron 0.4.13, một instance được quản lý đã dừng có thể chọn một runtime đã cài đặt bằng cùng bằng chứng đã áp dụng đó:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Cơ sở dữ liệu được kiểm tra thông qua môi trường được quản lý riêng tư. Tệp nhị phân rollback ban đầu vẫn được ghim cố định; một bản ứng viên đã sửa lỗi phải giữ nguyên toàn bộ cây migration của master và node của đích. Phê duyệt đã công bố, danh tính cơ sở dữ liệu, thứ tự registry, checksum và lịch sử đều được xác thực lại. Việc kiểm tra sử dụng các phiên PostgreSQL chỉ đọc. Không có DDL hay phê duyệt mới nào được ngầm định. Yêu cầu dừng dịch vụ thông thường và quy trình rà soát hạ tầng vẫn được áp dụng. Các định dạng lưu trữ bền vững khác, chẳng hạn như một bản sao lưu chưa biết đã rà soát, có thể độc lập ngăn cấm sử dụng backend cũ hơn ngay cả khi SQL schema của nó tương thích.

Sau một lần rollback ở cấp ứng dụng, schema bổ sung có thể đã được commit sẵn. Đối với một bản ứng viên đã sửa lỗi có **các định nghĩa migration giống hệt nhau**, hãy chuẩn bị một gắn kết mới từ kế hoạch đã áp dụng được giữ lại:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Bước chuẩn bị xác minh các runtime đã niêm phong ban đầu, danh tính cơ sở dữ liệu, thứ tự registry, phần thân migration, checksum và toàn bộ lịch sử thực thi. Nó giữ nguyên đường cơ sở ban đầu; các checksum cũ chưa biết vẫn giữ trạng thái chưa biết. Việc áp dụng gắn kết mới lấy cùng khóa migration đó và không thực hiện DDL khi phần mở rộng đã rà soát đã hoàn tất. Một kế hoạch chưa hoàn tất phải được tiếp tục hoàn thành trước; một migration mới, lịch sử bị thay đổi hoặc runtime rollback lạ đều bị từ chối. Kế hoạch và biên nhận ban đầu vẫn sẵn có cho mục đích kiểm toán và rollback.

Quy trình này hiện bao phủ các phần mở rộng PostgreSQL trên master. Các chuyển đổi SQLite cục bộ trên node, thay đổi schema mang tính phá hủy, thay đổi thứ tự và chỉnh sửa phần thân migration đã triển khai cần một đợt triển khai riêng. Không có endpoint Console công khai nào có thể thực thi kế hoạch schema hoặc các artifact cục bộ.

## Cập nhật guardian {#updating-the-guardian}

`omnitron backend guardian` quản lý guardian độc lập với lựa chọn backend và execution owner. Đối với các dịch vụ cấp người dùng được hỗ trợ và các dịch vụ hệ thống Linux thuộc quyền root đủ điều kiện, `omnitron backend guardian prepare` lưu một kế hoạch và `omnitron backend guardian apply` áp dụng hoặc tiếp tục kế hoạch đó:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Hãy truyền thư mục gốc của runtime đã đóng gói cho `guardian prepare`, chứ không phải
thư mục con `packages/0/dist` của nó. Thư mục đã biên dịch đó là đầu vào cho
`backend upgrade`; trình cài đặt guardian tự phân giải các tệp của riêng nó từ
manifest của runtime. Khi các bản phát hành này khác nhau, quá trình khôi phục đã
qua rà soát sẽ sử dụng artifact đã ghi nhận của từng vai trò.

Sử dụng một management runtime có hỗ trợ `--check`. Tùy chọn này đọc kế hoạch đã
chuẩn bị và kiểm tra lại backend đã chọn, owner, danh mục tài nguyên, các thao tác
đang chờ xử lý, unit gốc của hệ điều hành và ranh giới dừng trên Linux mà không
bắt đầu quá trình chuyển đổi. Hãy rà soát `phase: prepared` và `checked: true`
trước khi phê duyệt. Một kế hoạch đã hoàn tất sẽ trả về biên nhận trước đó với
`checked: false`, đây không phải là một lần kiểm tra mức độ sẵn sàng mới. Bước
apply sẽ thực hiện lại các kiểm tra này dưới installation lease.

Sau khi rà soát các bằng chứng hiện tại, hãy áp dụng riêng chính kế hoạch đó.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Nếu trình khởi chạy đã cài đặt có từ trước khi các lệnh này ra đời, hãy gọi trực tiếp tệp thực thi `node` của bản ứng viên và `packages/0/dist/cli/omnitron.js`. Quá trình chuẩn bị sẽ xác minh và cài đặt management runtime đã đóng gói, ghi nhận tệp unit đang nạp cùng danh tính owner/ứng dụng hiện tại, và lưu một kế hoạch riêng tư. Quá trình này không dừng các dịch vụ. Bản ghi chứa cấu hình giám sát và unit gốc để phục vụ khôi phục; không công khai nội dung của nó.

Backend đang phục vụ cung cấp đường dẫn socket công khai của nó thông qua dịch vụ
điều khiển riêng tư có xác thực. Việc đọc cấu hình này không yêu cầu chứng chỉ
khôi phục. Với `backupHandoffProtocol: 1`, kế hoạch cũng ghi nhận chính xác các lượt
sao lưu thuộc quyền sở hữu cục bộ mà quá trình chuyển đổi có thể hủy. Quá trình
chuẩn bị và `--check` chỉ kiểm tra các thao tác này. Các thao tác khôi phục, kết
quả chưa xác định và các thao tác chưa được xác nhận quyền sở hữu cục bộ vẫn là
tác nhân chặn.

Lệnh apply truyền các tham chiếu đã qua rà soát vào quy trình bàn giao backend
thông thường. Trước khi chuẩn bị, và một lần nữa đối chiếu với checkpoint đã đóng
băng trước khi cho guardian cũ ngừng hoạt động, quá trình chuyển đổi sẽ xác thực
lại artifact backend đã chọn và hợp đồng tiếp quản. Một lượt sao lưu đã hoàn tất
sẽ chỉ được ghi nhận trạng thái mà không chạy lại; một lượt đang hoạt động mới
hoặc đã thay đổi sẽ yêu cầu lập kế hoạch mới. Sau khi rút cạn các bản sao lưu đã
phê duyệt, backend lấy checkpoint nghiêm ngặt của mình và ghi nhận một ý định
kích hoạt (activation intent). Chỉ khi đó Omnitron mới dừng tác vụ hệ điều hành gốc
của guardian, thay thế unit và cấu hình riêng tư của nó, rồi khởi động guardian
mới. Bản phát hành backend hiện có được khôi phục với một controller epoch mới.
Các tiến trình của owner và ứng dụng vẫn giữ nguyên trong tác vụ riêng biệt của
chúng. Các yêu cầu từ CLI và Console sẽ tạm dừng trong khi quyền điều khiển
backend được khôi phục.

Nếu phản hồi của bước chuẩn bị bị mất, kế hoạch vẫn ở trạng thái `preparing` với
một giá trị SHA-256 `prepareBinding` đã lưu bền vững nhằm ghim chặt ID kế hoạch,
mã băm runtime, PID, phiên bản lựa chọn, controller grant và các mã băm cấu hình
(sẽ bị xóa khi hủy bỏ). Việc tiếp tục cùng một kế hoạch bắt buộc phải quan sát
thấy controller ticket ban đầu và binding khớp nhau; nó không bao giờ lặp lại một
bước chuẩn bị chưa được xác nhận hay suy đoán thành công từ việc thiếu phản hồi.

Một pool có thể tái chế worker trong khi kế hoạch đang chờ rà soát. Nếu bước
kiểm tra chỉ đọc từ chối danh mục tài nguyên đã thay đổi trước khi cho ngừng hoạt
động, hãy chuẩn bị một kế hoạch mới và rà soát PID mới cùng bằng chứng danh mục
tài nguyên của nó. Hãy giữ lại biên nhận cũ. Một thay đổi xảy ra sau khi quá trình
chuyển đổi đã bắt đầu đòi hỏi phải kiểm tra pha và checkpoint ban đầu của nó.

Kế hoạch có thể tiếp tục lại: hãy chạy lại chính lệnh `apply` đó sau khi điều phối viên bị gián đoạn. Lệnh này sẽ từ chối các unit đã thay đổi, một owner khác, danh mục ứng dụng đã thay đổi hoặc một lần kích hoạt xung đột. Một kế hoạch đã hoàn tất sẽ trả về biên nhận gốc mà không khởi chạy tiến trình khác; hãy dùng `omnitron backend status` để xem trạng thái hiện tại. Để quay về một guardian trước đó, hãy chuẩn bị kế hoạch mới cho runtime đã đóng gói còn được lưu giữ của bản đó. Không có di trú cơ sở dữ liệu nào được thực hiện, và các kiểm tra tính tương thích của ứng viên backend vẫn có hiệu lực.

Việc thay thế guardian hỗ trợ các dịch vụ launchd/systemd cấp người dùng và các
dịch vụ hệ thống Linux thuộc quyền root có unit đã nạp và có thể dừng độc lập.
Đối với phạm vi hệ thống, quá trình chuẩn bị kiểm tra unit đã cài đặt, tệp thực
thi, cơ chế lan truyền lệnh dừng, các hook và các tệp drop-in của nó. Bước apply
kiểm tra lại các thuộc tính này và giữ nguyên tài khoản, môi trường và thư mục
làm việc của unit. Hãy chuẩn bị và rà soát một kế hoạch guardian riêng cho các bản
cài đặt có từ trước cơ chế bàn giao fleet được rào chắn (fenced fleet handoff).
Việc cập nhật runtime của execution owner vẫn yêu cầu một khung thời gian bảo trì
ứng dụng.

Trên Linux, toàn bộ cgroup của guardian chỉ được phép chứa guardian và backend đã
ghi nhận, không có tiến trình con nào đang tồn tại bên dưới. Khi từ chối, hệ
thống sẽ báo cáo nhóm tương đối và các PID kỳ vọng/quan sát được tách biệt với
trạng thái nhóm bị đóng băng hoặc mơ hồ. Một lượt kiểm tra sức khỏe có thể tạm thời
khởi chạy một tiến trình khác trong nhóm gốc. Trong quá trình chuẩn bị và tại bước
kiểm tra ranh giới dừng sau khi rút cạn trong `applySupervisorTransition`,
Omnitron có thể chờ tối đa 1,5 giây giữa các lần kiểm tra toàn diện khi cả hai
tiến trình gốc đều đang hiện diện (`observeServiceFence` với callback `revalidate`).
Nó xác minh cùng vòng đời tiến trình và xác thực lại danh mục owner, bản ghi khởi
động, kế hoạch chuyển đổi, lựa chọn và kích hoạt sau khi tiến trình con thoáng qua
thoát ra trước khi dừng unit của guardian (không bao giờ lặp lại bước chuẩn bị,
kích hoạt hay cho ngừng hoạt động). Nếu việc từ chối vẫn tiếp diễn, hãy kiểm tra
các PID được báo cáo. Thiếu tiến trình, có tiến trình con đang tồn tại hoặc trạng
thái nhóm mơ hồ đều làm kiểm tra thất bại. Cả bước rà soát và bước apply đều kiểm
tra phạm vi hiện tại ngay lập tức, bao gồm cả bước kiểm tra trước khi dừng unit.

Nhân hệ điều hành định nghĩa `cgroup.procs` là một tập hợp tiến trình không có
thứ tự và có thể lặp lại một PID trong lúc đọc. Trình đọc chuẩn hóa thứ tự và các
mục bị lặp trong khi vẫn giữ nguyên cơ chế từ chối nghiêm ngặt đối với các tiến
trình thừa hoặc thiếu. Vòng đời tiến trình, danh tính tệp thực thi và tư cách thành
viên cgroup được kiểm tra độc lập hai lần; việc chuẩn hóa không miễn trừ các kiểm
tra đó. Xem [giao diện cgroup v2 của Linux](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Bộ giám sát checkpoint khôi phục sẽ thử lại một lần sau 250 ms khi gặp ảnh chụp
đang bận. Điều này tránh việc lấy mẫu lặp đi lặp lại một đợt rút cạn chỉ số ngắn
tại cùng một pha của chu kỳ năm giây dùng chung. Một owner đang bận không bao giờ
được chứng nhận: controller generation, các thao tác đang diễn ra và phiên bản sở
hữu vẫn phải khớp nhau. Trạng thái bận kéo dài sẽ giữ nguyên là `pending`, và việc
dừng bộ giám sát sẽ hủy lần thử lại đã lên lịch.

## Ranh giới tắt owner {#owner-shutdown-boundaries}

Việc cập nhật owner là một thao tác bảo trì tách biệt với việc bàn giao backend.
Hãy rút cạn các ứng dụng thông qua dịch vụ điều khiển riêng tư của owner, xác minh
các PID của chúng đã thoát, yêu cầu tắt owner một cách êm đẹp và chờ biên nhận sạch
được lưu bền vững trước khi gỡ nạp hoặc thay thế dịch vụ gốc của hệ điều hành. Quá
thời gian chờ đồng nghĩa với chuyển đổi thất bại; không khởi chạy owner thứ hai
hoặc chuyển sang máy chủ tiếp theo.

Các unit owner systemd mới sử dụng `SendSIGKILL=no` trong khi vẫn giữ nguyên cgroup
của chúng và `Restart=no`. Việc hết thời gian chờ dừng sẽ để lại các tiến trình chưa
được giải quyết cho quy trình khôi phục tường minh; điều này không cho phép cưỡng
bức dừng (forced kill). Các unit đã cài đặt sẵn vẫn giữ các thiết lập cũ cho đến
khi có một bản cập nhật unit đã qua rà soát. launchd giữ nguyên thời gian chờ hữu
hạn của hệ điều hành: hãy hoàn tất việc tắt êm đẹp qua kênh riêng tư trước khi gỡ
nạp tác vụ của nó, thay vì đặt thời gian chờ tắt hệ thống vô hạn.

Owner ghi nhận các giai đoạn tắt (`watchers`, `applications`, `processes`, `state`,
`logs`, `rpc`, `storage`, `complete`). Lỗi khi dừng ứng dụng không làm bỏ qua nỗ lực
kết thúc trình quản lý tiến trình cuối cùng. Bất kỳ bước dừng ứng dụng, rút cạn trình
quản lý, kết thúc tiến trình hay lưu trữ bền vững nào thất bại đều ngăn không cho tạo
biên nhận sạch; các lệnh gọi tắt lặp lại sẽ giữ nguyên kết quả thất bại đó. Vòng đời
PID gốc và các nhóm tiến trình trống vẫn phải được xác minh độc lập. Phương thức công
khai `stopAll` của ứng dụng giữ cho trình quản lý vẫn có thể sử dụng được; chỉ có
owner/vòng đời mới thực hiện tắt hoàn toàn trình quản lý đó. Hãy bảo toàn biên nhận
không sạch và nhật ký gốc của hệ điều hành. Quá trình khôi phục đòi hỏi bằng chứng về
vòng đời owner đã ghi nhận, danh mục ứng dụng đã dừng và các nhóm tiến trình hệ điều
hành trống; chỉ sửa đổi một biên nhận không bao giờ là bằng chứng. Hãy giữ lại bằng
chứng đó cùng biên nhận gốc khi ghi nhận một lần đối soát tường minh.

Tính năng đối soát sự cố tường minh hỗ trợ launchd trên macOS và các dịch vụ hệ
thống systemd trên Linux. CLI niêm phong dữ liệu quan sát từ hệ điều hành gốc
trước một lượt rút cạn được phê duyệt riêng, sau đó xác minh lại trước khi cấp một
xác nhận dùng một lần. Quá trình chuẩn bị yêu cầu mọi danh tính owner trước đó đã
ghi nhận phải được chứng minh là không còn tồn tại và không có socket owner nào
đang hoạt động. Một backend/guardian còn sống cùng socket của nó vẫn nằm trong danh
mục đã niêm phong; chúng không cản trở việc chuẩn bị một kế hoạch có thể rà soát.
Chúng phải được dừng lại, cùng với tất cả các tiến trình và socket ứng dụng đã ghi
nhận, trước khi cấp xác nhận. Quá trình chuẩn bị không bao giờ cho phép rút cạn hay
khởi chạy một owner mới. Owner thay thế kiểm tra cùng bằng chứng đó dưới một khóa
nhân hệ điều hành kế thừa bộ mô tả (`lockf` trên macOS, `flock` trên Linux). Khi
tiến trình trợ giúp thoát, khóa vẫn được giữ bởi Node; khi tiến trình chết, khóa tự
động được giải phóng mà không cần xóa tệp khóa cũ. Biên nhận không sạch ban đầu được
giữ nguyên vẹn, và một bản ghi tiêu thụ bền vững ngăn chặn việc phát lại qua quá
trình công bố xác nhận bị gián đoạn.

Bằng chứng trên macOS ràng buộc miền launchd và UUID phiên khởi động, danh tính thời
điểm sinh PID, các tiến trình con quan sát được, các nhóm tiến trình còn giữ lại và
các Unix socket trong thư mục thực thi. Nó bao gồm cả các worker không phải Node. Các
rào chắn máy chủ và vòng đời tiến trình dùng chung `kern.bootsessionuuid` ổn định;
chuỗi văn bản `kern.boottime` cũ thay đổi không bao giờ là bằng chứng của một lần
khởi động lại. Một biên nhận cũ chưa sạch được bảo toàn và chỉ có thể được gắn với
UUID hiện tại thông qua đối soát niêm phong tường minh. Các biên nhận tắt máy cũ sạch
sẽ vẫn hợp lệ cho khởi động thông thường; việc ghép nhật ký vẫn giữ lại các trình ghi
cũ đang hoạt động không thể so sánh trực tiếp. Thời điểm sinh tiến trình được thu
thập theo UTC thông qua một hợp đồng danh tính dùng chung cho khôi phục nhật ký, bằng
chứng owner gốc và điều phối triển khai. Một danh tính theo giờ địa phương cũ vẫn mang
tính mơ hồ khi PID của nó còn sống; việc thay đổi múi giờ của bên quan sát không thể
chứng minh tiến trình đã chết hoặc giải phóng rào chắn cập nhật. Các kế hoạch khôi
phục macOS mới sử dụng giao thức 2, do đó các công cụ khôi phục cũ hơn sẽ từ chối
chúng thay vì hiểu sai danh tính UTC. Hãy sử dụng công cụ khôi phục và owner hiện tại
cho kế hoạch như vậy; một owner cũ đòi hỏi quy trình khôi phục tương thích được rà
soát riêng. Nhật ký triển khai giữ lại một trường thời điểm sinh cũ có giá trị null
bên cạnh vòng đời chuẩn để các backend cũ giữ lại một cách thận trọng trình ghi đang
sống trong quá trình khôi phục bản cũ. Khác với cgroup trên Linux, các nhóm tiến
trình không thể phát hiện một tiến trình chưa được ghi nhận đã tách ra và đổi tiến
trình cha trước khi quan sát. Hãy cung cấp đầy đủ tập hợp tiến trình đã ghi nhận và
kiểm toán độc lập quá trình rút cạn; các quan sát gốc chưa đầy đủ sẽ từ chối khôi
phục. Quá trình khôi phục không bao giờ gửi tín hiệu tới tiến trình hay tiếp nhận
handle của chúng. Xem [quy trình khôi phục CLI](./cli.md#recover-after-an-execution-owner-crash).

## Thay đổi định tuyến nhật ký của owner {#changing-owner-log-routing}

Một unit launchd do Omnitron hiện tại tạo ra giữ lại stdout có cấu trúc cùng với
stderr; systemd sử dụng nhật ký gốc của hệ thống. Xem
[nhật ký của owner và supervisor](./observability.md#owner-and-supervisor-journals)
để biết đường dẫn và giới hạn lưu giữ. Các unit launchd được tạo trước đây có thể
vẫn chứa `StandardOutPath=/dev/null`.

Đối với một chỉnh sửa chỉ liên quan đến ghi nhật ký, hãy giữ nguyên chính xác
runtime của owner, tệp thực thi Node, các tham số, môi trường và chính sách khởi
động lại. Sao lưu unit đã cài đặt và chỉ thay đổi đích stdout của nó. Chuẩn bị
phương án khôi phục trước khi gỡ nạp tác vụ: chỉ thay đổi tệp plist trên đĩa sẽ
không sửa được stdout của owner đang chạy. Dừng backend và owner một cách êm đẹp,
xác minh biên nhận tắt sạch của owner, nạp lại tác vụ đã sửa, sau đó khôi phục
backend và chính xác danh mục ứng dụng. Xác nhận các bản ghi JSON mới và stderr đã
đến đích. Nếu quá trình khởi động hoặc sức khỏe ứng dụng thất bại, hãy dừng các tác
vụ ứng viên một cách êm đẹp và nạp lại unit đã lưu với cùng runtime đã ghim. Bảo
toàn cơ sở dữ liệu và dữ liệu thử nghiệm; không khôi phục bản chụp cơ sở dữ liệu cũ
đè lên các dữ liệu mới ghi. Một lần tắt owner không chắc chắn đòi hỏi phải đối
soát, chứ không tự động khởi chạy một owner thứ hai.

## Các RPC client dài hạn {#long-lived-rpc-clients}

Backend cũng tự kết nối lại với execution owner thường trú sau khi một socket riêng tư bị ngắt. Mỗi kết nối đều kiểm tra lại quyền sở hữu và phân quyền của socket, sau đó xác minh danh tính của owner trước khi gửi các con trỏ sự kiện được giữ lại, các xác nhận (acknowledgment) hoặc các mutation. Một owner khác không bao giờ được tiếp nhận tự động. Hoạt động polling quan sát sử dụng transport riêng với thời hạn yêu cầu (request deadline) là bốn giây; một yêu cầu giám sát chậm không thể tích tụ các lượt poll bị bỏ dở hoặc làm gián đoạn một thao tác ứng dụng chạy dài. Lỗi xác nhận phát sinh một chẩn đoán tách biệt với lỗi quan sát. Cả hai đều được giải quyết sau khi thao tác tương ứng thành công.

Các yêu cầu quan sát đồng thời dùng chung một thao tác đang chờ xử lý. Việc kích hoạt phát lại (replay) sẽ chờ thao tác đó, bao gồm cả bước lưu bền vững và xác nhận, thay vì trả về sớm chỉ vì một lượt poll định kỳ đang chạy. Việc ghi hoặc xác nhận thất bại vẫn để lại các bản ghi trong journal của owner và làm phát sinh chẩn đoán phân phối; chỉ riêng việc hoàn tất một lượt quan sát không phải là bằng chứng cho việc phân phối bền vững.

Các client được trả về bởi `createDaemonClient()` và fleet TCP client sẽ kết nối lại ở lần gọi tiếp theo sau khi backend ngắt kết nối. Các service handle lấy được từ `client.service(name)` vẫn có thể sử dụng: mỗi lần gọi sẽ phân giải service dựa trên kết nối hiện tại. Netron vẫn nắm quyền quản lý discovery, serialization, remote property và stream transport.

Các lần gọi `Netron.connect(address)` lặp lại hoặc đồng thời sẽ dùng chung một peer bền vững trên instance đó. Việc thay thế tường minh sẽ hủy bỏ một lần kết nối lại đã lên lịch nhưng đã lỗi thời. Các principal tách biệt hoặc các kết nối được sở hữu độc lập đòi hỏi các instance Netron riêng biệt với ID duy nhất.

Các handshake của binary transport có thời gian sống giới hạn. Việc ngắt kết nối sẽ từ chối ngay lập tức một kết nối chưa hoàn tất; việc dừng Netron sẽ hủy các handshake đang chờ và các bộ đếm thời gian kết nối lại. Một sự kiện ngắt kết nối đến muộn từ kết nối trước đó không thể xóa một peer thay thế có cùng danh tính.

Một lệnh gọi đã được gửi đi khi kết nối gặp sự cố sẽ bị từ chối ngay lập tức với `TransportLostError`, kèm theo `pendingPacketId` của nó. Đây là một kết quả chưa xác định, không phải lỗi quá thời gian yêu cầu. **Nó không bao giờ được tự động phát lại:** việc thiếu phản hồi không chứng minh rằng một mutation chưa được commit. Hãy kiểm tra ID thao tác hoặc trạng thái hiện tại trước khi quyết định có gửi lại hay không. Các live stream và tham chiếu thuộc sở hữu của kết nối cũ phải được consumer của chúng mở lại.

Trong một lần bàn giao có trật tự, các yêu cầu và tác vụ mới sẽ nhận được thông báo từ chối `SHUTTING_DOWN` tường minh trong khi các công việc đã tiếp nhận được xử lý nốt. Một lần ngắt kết nối cưỡng bức vẫn có thể khiến phản hồi không khả dụng. Việc phân phối log và metric đã lưu bền vững là một giao thức riêng biệt: các journal/outbox giữ lại ID gốc cho đến khi một commit cơ sở dữ liệu được xác nhận, nhờ đó các xác nhận bị mất có thể được phát lại an toàn. Xem [thu thập, lưu trữ bền vững và phát lại](./observability.md#capture-persistence-and-replay). Các lệnh gọi RPC thông thường, live stream và các trình xử lý sự kiện tùy ý không tự động có được khả năng phân phối bền vững từ việc kết nối lại transport.

Hãy cập nhật các consumer chạy dài sang client này trước khi dựa vào cơ chế thay thế backend. Việc cập nhật backend không thể thay thế mã client đã được nạp trong một tiến trình khác; các consumer cũ hơn còn giữ một raw service proxy cần một lần khởi động lại có kiểm soát riêng biệt với dependency đã cập nhật. Hãy ghim dependency đó độc lập với backend, đặc biệt đối với các ứng dụng có đăng ký kiểm tra tính toàn vẹn lúc thực thi.

## Thăm dò socket ngắn hạn {#short-lived-socket-probes}

Titan PM kiểm tra các tệp Unix socket cũ trước khi cân nhắc xóa bỏ. Một kết nối đang hoạt động vẫn được giữ mở cho đến khi có server greeting đầu tiên, EOF hoặc hết thời hạn giới hạn 250 ms; chỉ khi nhận được `ECONNREFUSED` tường minh trên một đường dẫn cũ không có chủ sở hữu thì mới được phép xóa. Điều này tránh việc đóng kết nối ngay trước khi một ứng dụng được giữ lại kịp gửi lời chào của nó trong quá trình khởi động backend.

Netron cũng hủy lời chào chưa gửi khi kết nối đóng lại và quan sát kết quả ghi. Việc đóng kết nối dự kiến trước handshake là một sự kiện debug; lỗi ghi trên một kết nối đang mở là một lỗi kèm theo `connectionId`, transport và `phase: handshake`. Không được triệt tiêu tất cả các lỗi ghi transport: một RPC ứng dụng bị lỗi đòi hỏi đánh giá phân phối riêng.

## Thao tác bị gián đoạn {#interrupted-operation}

Kiểm tra lỗi của lệnh gốc và thư mục thực thi riêng tư trước khi thực hiện hành động. Không bao giờ in ra hoặc công khai nội dung checkpoint: chúng bao gồm cấu hình đã phân giải và các biến môi trường.

| Trạng thái | Hành động |
| --- | --- |
| Cần trạng thái chỉ đọc khi RPC công khai bị sập | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` báo cáo phase, `previousAdoptionChecked` và `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` hoặc `unconfirmed`) mà không làm thay đổi trạng thái |
| Đã chuẩn bị xong, backend gốc chưa rút lui | `omnitron backend abort /absolute/private/handoff-ID.json` khôi phục hoạt động của nó |
| Backend đã rút lui hoặc bản ứng viên thất bại; không có backend nào còn sống | `omnitron backend recover /absolute/private/handoff-ID.json` khôi phục artifact trước đó với một epoch mới |
| Bản kế nhiệm đã sẵn sàng, nhưng việc công bố lựa chọn bị gián đoạn | `backend recover` xác thực artifact, owner, epoch và danh mục của nó, sau đó xác nhận tiến trình hiện có đó |
| Trạng thái giữ `prepared` của người dùng macOS được quản lý sau khi nguồn được khôi phục đã công bố `ready` và thoát | `omnitron --json backend recover --certified-source --check`, sau đó `--review <sha256>` để lưu trữ trạng thái giữ chưa xác nhận và cấp quyền tiếp tục cùng phiên bản phát hành |
| Dấu đánh dấu của backend thuộc về một tiến trình đang sống không liên quan hoặc backend gốc đang hoạt động | Tiến trình khôi phục từ chối tiếp quản; hãy kiểm tra nó hoặc hủy bỏ một quá trình chuẩn bị chưa rút lui |
| Owner đã chết, danh mục thay đổi hoặc checkpoint đã cũ | Khôi phục tự động bị từ chối; hãy đối chiếu trạng thái ứng dụng thực tế trước khi lập kế hoạch bảo trì |
| Commit của journal không chắc chắn | Tiến trình khôi phục đọc durable grant trước khi chuẩn bị một epoch khác |

Các checkpoint khôi phục mô tả một lần thay thế cụ thể, không phải một bản sao lưu được cập nhật liên tục của trạng thái dự án. Chúng không được phép phát lại sau các thay đổi cấu hình hoặc ứng dụng không liên quan.

Đối với các bản cài đặt người dùng macOS được quản lý mà trong đó backend trước đó đã thoát trong khi owner vẫn ở trạng thái `prepared`, việc khôi phục prepared-source đòi hỏi một guardian thay thế công bố `preparedSourceRecoveryProtocol: 1`. Quá trình thay thế guardian xác minh cả PID đã thoát lẫn cơ chế giám sát launchd đã được hủy nạp giữa `bootout` và `bootstrap`, đồng thời ghi nhận `started` trước `bootstrap` để việc tiếp tục một bước bị gián đoạn không bao giờ phát hành các lệnh gọi `bootout` hoặc `bootstrap` trùng lặp. Dưới một trạng thái giữ bền vững, guardian chỉ hủy đúng ticket gốc chưa được commit và yêu cầu một ticket thay thế với `controllerId` đã lưu bền vững của nó thay vì thử lại một xác nhận bị mất.

Khi xác minh hạ tầng đã được khôi phục trên một lần bàn giao `preparedSource`, một lượt thăm dò sức khỏe Docker bị treo quá hạn (`exitCode: -1`) chỉ có thể bị thay thế bởi một lượt thăm dò đạt chuẩn sau đó (`exitCode: 0`) khi có cùng container ID, `startedAt`, trạng thái đang chạy/khỏe mạnh và các dấu thời gian tăng tiến chặt chẽ. `omnitron backend installation --recovery` tách biệt các kiểm tra môi trường khỏi các kiểm tra trình ghi và báo cáo chính xác các danh mục `stateMismatch` (`readiness`, `probe-identity`, `probe-time`, `state` hoặc `missing`). Trong quá trình tiếp tục `--certified-source`, việc xoay vòng worker pool chỉ được phép khi danh sách thành viên ứng dụng, các thế hệ, các watch và số lượng worker khớp nhau và việc tiếp nhận hạ tầng gốc được xác minh lại.

## Chẩn đoán và quyền truy cập {#diagnostics-and-access}

`omnitron status --json` bao gồm trường `execution`; `omnitron backend status --json` báo cáo PID/danh tính của owner, epoch của controller, phase, tuổi của lần quan sát và các yếu tố chặn. Việc thiếu kết nối tới owner khiến trạng thái ứng dụng trở thành không xác định. Backend không suy luận rằng các ứng dụng đã dừng từ một sự cố kênh điều khiển. `execution.connection` báo cáo `connected`, `unavailable` hoặc `owner-changed`, dấu thời gian quan sát thành công gần nhất và một lỗi cụ thể. Một lần quan sát cũ hơn năm giây được coi là không khả dụng ngay cả trước khi một yêu cầu thất bại trả về kết quả. `omnitron backend status` sử dụng endpoint trạng thái điều khiển độc lập nếu không thể đọc danh mục ứng dụng. Mục Console Settings → General hiển thị cùng thông tin kết nối đó và PID của guardian giám sát độc lập; thanh trạng thái của nó gắn nhãn các số lượng ứng dụng được giữ lại là cũ và kiểm tra khả năng kết nối tới backend một cách độc lập.

Khi cả owner và backend đều chứa `df0cf685`, các lượt poll trạng thái thường kỳ và các kiểm tra bàn giao sẽ trao đổi danh tính tiến trình, tình trạng sức khỏe và con trỏ sự kiện. Một yêu cầu lấy đầu ra gần đây của ứng dụng sẽ đọc phần đuôi của nó theo nhu cầu. Trong quá trình nâng cấp cuốn chiếu, một peer cũ hơn tiếp tục sử dụng toàn bộ danh mục. Lệnh `omnitron logs` thông thường vẫn đọc các bản ghi đã thu thập, bao gồm cả lịch sử được giữ lại.

Bộ đệm quan sát trực tiếp có giới hạn của owner giữ lại 10.000 sự kiện. Nó không phải là kho lưu trữ log bền vững. Các cặp owner/backend đã cập nhật sẽ thu thập đầy đủ bản ghi ứng dụng vào một SQLite journal riêng tư, sau đó chỉ xác nhận chính xác ID và nội dung sau khi đã commit vào cơ sở dữ liệu và xuất chiếu ra tệp. `capture: legacy-owner` xác định đường dẫn không bền vững cũ hơn, nơi các thông điệp log trực tiếp có thể bị cắt ngắn xuống còn 4.096 ký tự; việc chỉ cập nhật riêng backend không thể khắc phục điều này. Các quan sát trực tiếp chưa được xác nhận có thể phát lại sau khi thay thế, và tình trạng tràn bộ đệm vẫn là một chẩn đoán hiển thị rõ ràng. Hãy sử dụng [trạng thái tiếp nhận](./observability.md#interpreting-diagnostics) và các biên nhận sao chép để đánh giá việc phân phối bền vững một cách độc lập với bộ đệm trực tiếp.

Các vai trò người xem, người vận hành và quản trị viên của người dùng, cùng với danh tính quan sát viên mesh tường minh, đều có thể đọc trạng thái backend. Việc kích hoạt artifact yêu cầu Unix socket quản trị viên cục bộ. Các quản trị viên qua HTTP không thể lấy được địa chỉ điều khiển riêng tư đó. Netron thực thi chính sách phương thức cho danh tính của bên gọi. CLI cục bộ sử dụng danh tính quản trị viên được hệ điều hành cấp quyền trên Unix socket. Console sử dụng tài khoản đã đăng nhập trên HTTP và WebSocket. Đường dẫn artifact thực thi chỉ được chấp nhận thông qua giao diện quản trị cục bộ.

Cấu trúc liên kết ứng dụng cục bộ nằm lại trong owner. Các transport backend công khai tự kết nối lại xuyên suốt một lần cập nhật. Các consumer bên ngoài kết nối trực tiếp tới các dịch vụ ứng dụng được công khai trên Netron transport trước đây của daemon sẽ không được tự động chuyển tiếp tới owner; hãy xác thực các tích hợp đó trước khi bật thực thi thường trú.

`OMNITRON_HOME=/absolute/instance` chọn một thư mục trạng thái daemon cô lập cho các bài kiểm thử hoặc một instance được cấu hình riêng biệt. Các container Console có tên và nhãn sở hữu riêng theo từng instance; instance mặc định giữ tên `omnitron-nginx`. Một container cũ phải chứng minh quyền sở hữu thông qua điểm gắn kết cấu hình của nó trước khi có thể bị thay thế hoặc dừng lại. Việc tắt một instance không bật Console sẽ không bao giờ xóa một container Console. Đường dẫn ứng dụng và hạ tầng stack không được ánh xạ lại; vẫn bắt buộc phải có các listener và cấu hình hạ tầng riêng biệt. Không được thay đổi biến `HOME` của shell để cô lập một daemon.

## Nâng cấp cụm backend được quản lý {#upgrade-a-fleet-of-managed-backends}

Một controller độc lập có thể phân phối và kích hoạt một backend Omnitron trên tối đa
128 máy chủ Linux từ xa đã đăng ký với cơ chế giám sát systemd độc lập. Tất cả
các máy chủ đích đều phải có SSH host key được ghim sẵn, một execution owner hoạt động khỏe mạnh và một guardian
công bố hỗ trợ `kernelHandoff@1`. Controller cập nhật các máy chủ theo đúng thứ tự
được yêu cầu và xác minh từng bước chuyển giao trước khi liên hệ máy chủ tiếp theo để kích hoạt.
Các tiến trình ứng dụng vẫn giữ nguyên với owner hiện tại của chúng.

Quá trình lập kế hoạch cho cụm chạy lệnh `backend upgrade --check` thông thường của bản ứng viên trên từng
node. Do đó, CLI, Console và quá trình nâng cấp cục bộ đều sử dụng chung các hợp đồng của owner,
phạm vi cơ sở dữ liệu đã được chứng thực và quy tắc tương thích migration. Một worker độc lập
kiểm tra registry SQLite của nó; một controller hoặc worker đã gia nhập cụm cũng kiểm tra thêm
registry PostgreSQL. Metadata checksum tương thích đòi hỏi một guardian có khả năng
xác minh nó. Các thay đổi schema thực tế vẫn yêu cầu bước chuyển đổi cơ sở dữ liệu riêng biệt;
quá trình nâng cấp cụm không áp dụng migration hay vượt qua sự từ chối của guardian. Supervisor
xác thực lại danh tính của bản ứng viên và bản đang chạy khi áp dụng kế hoạch đã được xem xét.

Đối với guardian phiên bản cũ hơn, hãy kiểm định quá trình chuyển đổi của nó trên Linux gốc trước khung thời gian
bảo trì. Chạy fixture của repository trên một máy chủ gốc cô lập hoặc sử dụng workflow
**Qualify a managed backend handoff** với đầy đủ mã commit đang phục vụ, mã commit ứng viên
và chính xác phiên bản Node đích. Việc phát hành lên GitHub và npm không bắt buộc
đối với quy trình kiểm định từ nguồn cục bộ đã xác minh. Kết quả phải xác định chính xác
các artifact và vai trò runtime đang được kiểm thử; một bài kiểm thử chỉ chạy trong container không đủ điều kiện để kiểm định
cơ chế giám sát dịch vụ gốc. Bài kiểm thử sẽ khởi chạy một ứng dụng, thay thế guardian,
xác minh danh tính owner, đồng thời thực hiện cập nhật và rollback backend trong khi kiểm tra
các yêu cầu và log của ứng dụng.
Kịch bản gốc đầy đủ sẽ nâng cấp guardian trước, sau đó xác minh việc thay thế và rollback backend dưới guardian đó, khả năng phục hồi sau sự cố, và việc rollback guardian khi coordinator bị gián đoạn. Kịch bản `--backend-only` riêng biệt chủ ý giữ nguyên guardian ban đầu và chỉ kiểm định thao tác thu hẹp đó.

Cùng fixture gốc đó cũng kiểm định việc thay thế execution owner bằng
`--owner-roundtrip`. Nó xác minh rằng phạm vi đã xem xét chỉ chứa đúng
ứng dụng bộ đếm riêng của mình và không có container nào thuộc quyền sở hữu, sau đó sử dụng thao tác dừng stack
ràng buộc theo digest thông thường. Thao tác tương tự hoạt động với cả backend cũ được giữ lại
lẫn bản ứng viên; fixture này không kiểm định phần mở rộng giữ lại hạ tầng
riêng biệt. Nó xác nhận owner cũ tắt hoàn toàn và sạch sẽ, chọn bản ứng viên
thông qua CLI công khai, rồi khởi động lại các dịch vụ hệ điều hành kiểm thử duy nhất. Stack phải duy trì
trạng thái dừng cho đến khi có lệnh khởi động tường minh. Fixture lặp lại trình tự này cho bước rollback,
so sánh chính xác nhật ký migration hiện có, và kiểm tra để chắc chắn mọi tiến trình
kiểm thử đã ghi nhận đều đã thoát. Nhật ký từ phía producer được đối chiếu với các hàng log bền vững
trong SQLite xuyên suốt cả hai lần thay đổi owner: dấu thời gian và nội dung nhiều dòng phải khớp nhau hoàn toàn,
không mất mát hay trùng lặp. Mỗi dịch vụ owner/guardian riêng trên Linux bị giới hạn
ở mức 2 GiB bộ nhớ, một CPU và 128 tác vụ, bao gồm cả các tiến trình con của nó.
Kịch bản này đòi hỏi phải tạm dừng ứng dụng trong một môi trường cài đặt
thực tế; một bước chuyển giao backend thành công không thay thế cho việc kiểm định thay thế owner.

Execution owner, guardian và backend đang phục vụ có thể sử dụng ba runtime khác nhau.
Hãy quan sát độc lập từng vai trò và kiểm định chính xác tổ hợp đó bằng
`--initial-guardian` và `--initial-backend`; cả hai đều mặc định dùng artifact của owner
nếu bị bỏ qua. Quá trình rollback sẽ khôi phục từng vai trò ban đầu. Ví dụ, từ
thư mục gốc của repository:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Để kiểm thử một stack phát triển và một bản phát hành ứng dụng đã được ghim phiên bản thông qua
cùng quy trình thay thế owner, hãy thêm `--application-sdk <installed-package>` và
`--application-sdk-commit <full-sha>` vào câu lệnh. Lấy mã SHA từ
bản phát hành ứng dụng đã được xem xét. Trước khi tạo các dịch vụ, fixture sẽ xác minh
tên gói đã cài đặt, dấu bản build sạch và mã commit. Kết quả sẽ ghi lại
commit của application framework cùng với commit và mã hash artifact của execution owner.
Điều này hỗ trợ các SDK ứng dụng được phát hành độc lập với controller.

Hãy sử dụng các artifact dùng một lần đã được niêm phong, được build dành riêng cho máy chủ và đúng phiên bản Node của nó.
Fixture sử dụng dữ liệu ứng dụng riêng tư và các job launchd/systemd duy nhất. Linux
yêu cầu quyền để tạo các dịch vụ hệ thống cô lập của nó. Quy trình kiểm định gốc trên GitHub
bao gồm cả việc thay thế và rollback owner với phiên bản trước đó và phiên bản ứng viên
đã chọn; một serving owner có phiên bản tách biệt vẫn cần được
kiểm tra chính xác tổ hợp vai trò trước khi kích hoạt.

Đối với dự án cần một MASTER controller, hãy sử dụng cùng fixture đó với
`--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root
--master-config /absolute/private-config.json`. Đây là một chế độ riêng biệt với
`--owner-roundtrip` và `--backend-only`. Tệp JSON phải thuộc quyền sở hữu hợp lệ, là tệp thông thường,
có quyền 0600 và chứa các giá trị `port` và `httpPort` tường minh. Chuẩn bị một cơ sở dữ liệu
PostgreSQL loopback riêng biệt và truyền URL của nó qua `OMNITRON_DATABASE_URL`.
Kịch bản sẽ export `managedMasterScenario(context)`, sử dụng `context.createClient()`
cho các dịch vụ công khai, đăng ký các PID tiến trình con với `context.track(...)`, và chỉ trả về
`{ success: true }` sau khi các kiểm chứng của nó đạt yêu cầu. Fixture dùng chung chịu trách nhiệm quản lý
vòng đời và dọn dẹp của owner/guardian gốc; kịch bản không được tự khởi chạy thêm
daemon ẩn danh nào khác hoặc thực hiện trùng lặp các migration. Các fixture cơ sở dữ liệu/kho lưu trữ bên ngoài vẫn
thuộc trách nhiệm của bên gọi. Biến `DOCKER_HOST` Unix tường minh được chuyển tiếp tới
runtime gốc sau khi đã xóa các bộ chọn Docker context/TLS xung đột.

Các tệp OS unit của fixture được tạo độc quyền và theo dõi theo danh tính, nội dung
và quyền truy cập. Một kế hoạch guardian đã kiểm tra chỉ cấp quyền cho đúng bản thay thế của chính nó;
quá trình dọn dẹp sẽ từ chối một tệp đã bị tráo đổi. Điều này bảo vệ các dịch vụ không liên quan ngay cả khi
quá trình thiết lập hoặc chuyển đổi bị gián đoạn. Đây là các công cụ kiểm định cô lập,
không phải là một đường dẫn kích hoạt thay thế cho môi trường production.

Một phép thăm dò tính khả dụng thất bại sẽ ghi lại giai đoạn chuyển đổi, kết quả và thời lượng riêng biệt của HTTP và owner-RPC, danh tính tiến trình trả về, cũng như độ trễ event-loop của bộ quan sát. Hãy kiểm tra `availability-probe-failed` trong đầu ra của lần chạy và `probe-failures.jsonl` trong thư mục fixture được giữ lại. Ứng dụng cũng báo cáo các thao tác ghi chậm đối với bằng chứng log kỳ vọng của fixture. `availability-final` và tệp `availability-summary.json` được giữ lại vẫn bảo toàn số lượng phép thăm dò ngay cả khi một giai đoạn sau đó bị lỗi. Coordinator bị gián đoạn lưu lại stdout, stderr và lỗi kết thúc của nó trong `coordinator-result.json`; ngân sách điểm kiểm tra 180 giây của nó bao gồm cả việc xác minh toàn bộ artifact. Lỗi từ tiến trình con được báo cáo ngay lập tức thay vì thử lại như kiểm tra readiness. Thời hạn của các phép thăm dò HTTP và RPC vẫn giữ nguyên. Một lỗi về tính khả dụng vẫn khiến quá trình kiểm định bị từ chối ngay cả khi các bước chuyển đổi vòng đời thành công; việc bảo toàn toàn bộ log là một bước kiểm tra riêng biệt.
Sử dụng [quy trình chuyển đổi guardian](#updating-the-guardian) cho
lần cài đặt một lần ban đầu. Quá trình chuyển giao cụm chỉ bắt đầu sau khi guardian đã hỗ trợ
giao thức này. Runtime quản lý đầu tiên phải được cài đặt thông qua một đường dẫn gốc
đã được kiểm định riêng biệt, thay vì yêu cầu một guardian cũ hơn thực hiện thao tác
chuyển giao cụm không được hỗ trợ.

### Phát hành batch lên controller {#publish-the-batch-to-the-controller}

Biên dịch và thẩm định cùng một commit Git sạch cho từng kiến trúc Linux riêng biệt và phiên bản Node chính xác trong fleet. Nhập các thư mục đã đóng gói niêm phong (sealed directories) dưới tài khoản daemon của controller. Một release pipeline có thể thực hiện bước này một lần cho mỗi biến thể. Nhiều máy chủ có thể dùng lại một bản build.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Catalog riêng lưu lại commit nguồn, nền tảng đích và phiên bản Node, mã SHA-256 của runtime, mã SHA-256 của gói lưu trữ nén và số lượng byte. Việc nhập lặp lại cùng một bản build là an toàn. Một runtime khác cho cùng một commit và đích đòi hỏi phải giải quyết sự sai lệch của bản build. Trình phát hành (publisher) có thể tiếp nhận các kiến trúc khác mà không cần thực thi binary Node bên trong. Chỉ trình phát hành cục bộ mới có thể cung cấp đường dẫn hệ thống tệp.

Node nhận sẽ xác thực các mục trong gói lưu trữ trước khi giải nén và khôi phục quyền của từng tệp thông thường đã được xác thực trước khi kiểm tra mã hash của runtime đã niêm phong. Các bit thực thi vẫn giữ nguyên ngay cả khi dịch vụ sử dụng `umask 077`; bên nhận không thay đổi mask trên toàn tiến trình. Các bit chế độ đặc biệt, các mục cho phép group/other ghi, các liên kết ra ngoài cấu trúc gói lưu trữ đã xác thực và các thay đổi quyền sở hữu đều bị từ chối. Quá trình phân phối không làm thay đổi runtime đang được chọn và cũng không khởi động backend.

### Phân phối, rà soát và kích hoạt {#distribute-review-and-activate}

Đối với triển khai canary rồi đến production, hãy thay thế bằng commit 40 ký tự thực tế và tên các node đã đăng ký. Nếu không có tham số node, controller sẽ chọn tất cả các node từ xa đã đăng ký theo thứ tự tên. Controller cục bộ có quy trình bàn giao (handoff) riêng.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Đối với một batch đã được thẩm định trong khung thời gian định trước, việc phân phối, thẩm định và kích hoạt có thể được yêu cầu chỉ bằng một lệnh.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Với `--stage`, controller đối chiếu từng runtime đang phục vụ với một biến thể chính xác trong catalog, truyền nó qua kết nối SSH đã đăng ký và yêu cầu bản cài đặt bên nhận xác minh và lưu trữ nó. Quá trình staging giữ nguyên lựa chọn đang hoạt động. Bỏ qua `--stage` để kiểm tra các bản build đã được cài đặt sẵn thông qua `omnitron backend install <runtime>`. Chỉ một đích bị chặn cũng sẽ ngăn việc kích hoạt toàn bộ kế hoạch. Một kế hoạch thành công sẽ ghi lại chính xác artifact rollback, ứng viên (candidate), bản sửa đổi lựa chọn hiện tại (`preflightSelectionRevision`, được in bởi `fleet rollout status` và hiển thị trong Console tại mục **Chi tiết owner và rollback**), PID của backend, owner và danh mục ứng dụng (application inventory).
Nó cũng ràng buộc digest cấu hình đang có hiệu lực cùng các ID và bản sửa đổi chính xác của các tác vụ sao lưu. CLI và Console hiển thị các quyền hủy đó trước khi áp dụng; các bản lưu trữ sao lưu đã hoàn tất sẽ được giữ lại. Nếu một chuyển đổi hệ thống Linux schema-5 chưa được thử đã hoàn tất độc lập bằng cách cài đặt trực tiếp, hãy đối soát nó bằng `fleet rollout system-transition observe-external <inboxId> --review <sha256>` và loại bỏ mục nhật ký `pending: 'prepare'` đã cũ bằng `pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>`.

Trong Console, mở **Nodes → Cập nhật backend được quản lý → Lập kế hoạch cập nhật**. Chọn một commit trong catalog và chọn các máy chủ theo thứ tự canary, hoặc chọn rõ ràng **Tất cả các node từ xa đã đăng ký**. Việc để trống lựa chọn không cấp quyền cho toàn bộ fleet. Bật **Stage từ catalog của controller** nếu cần phân phối. Rà soát kết quả trên từng máy chủ và chọn **Áp dụng kế hoạch đã rà soát**. Tham số `?rollout=<plan-id>` trên URL của trang Nodes và lệnh `fleet rollout status <plan-id>` trỏ đến cùng một tác vụ đã được lưu bền vững. CLI và Console hiển thị trạng thái tổng thể của batch và kết quả của từng đích. Nếu quá trình chuẩn bị bị chặn, hãy kiểm tra đích bị ảnh hưởng trong Console hoặc trường `data.targets[].reason` trong `omnitron --json fleet rollout status <plan-id>`. Lý do đó mô tả bước kiểm tra bị lỗi. Ví dụ, nếu guardian báo cáo có một tác vụ đang chạy, hãy kiểm tra tác vụ đó trước khi chuẩn bị một kế hoạch mới. Biên nhận gốc vẫn khả dụng dưới ID của nó.

Bảng điều khiển gói mã nguồn workspace nâng cao báo cáo một tác vụ kế thừa riêng biệt.
Sau mỗi lần bàn giao thành công, controller kiểm tra mức độ sẵn sàng của ứng dụng và danh tính owner rồi tiếp tục sang máy chủ tiếp theo. Nếu quy trình nghiệm thu của bạn cũng yêu cầu replication watermark tiến lên, một giao dịch công khai thành công hoặc một người vận hành kiểm tra kết quả, hãy dùng một kế hoạch riêng cho canary. Hoàn tất bước kiểm tra đó trước khi gửi kế hoạch thứ hai cho các máy chủ còn lại. Các phiên quản trị có thể chuẩn bị, khởi chạy và đối soát một đợt rollout. Quyền đọc cho phép người vận hành và người xem theo dõi tiến độ. Mỗi tác vụ trên máy chủ đều kiểm tra lại thẩm quyền của quản trị viên khởi tạo.

Một đợt luân chuyển pool khỏe mạnh có thể làm thay đổi PID hoặc digest danh mục (inventory digest) sau khi thẩm định. Nếu việc điều phối (dispatch) chưa bắt đầu, hãy tạo một kế hoạch mới và rà soát các danh tính mới của nó. Giữ lại biên nhận gốc để kiểm toán. Một từ chối do dữ liệu cũ không phải là bằng chứng cho thấy việc kích hoạt đã diễn ra hay rollback đã chạy. Sau khi đã điều phối, hãy kiểm tra ID gốc. Theo dõi tác vụ vẫn đang chạy và đối soát kết quả không chắc chắn trước khi tạo kế hoạch khác.

Quá trình khôi phục tự động tuân theo quyền cấp từ controller đã được chứng minh của tiến trình kế nhiệm và giữ nguyên cấu hình đã rà soát. Danh sách hủy của nó trống: rollback không thể hủy các bản sao lưu được bắt đầu sau lần rà soát ban đầu. Một lần thử mới đang hoạt động phải hoàn tất trước khi rollback có thể xả (drain). Các kế hoạch lịch sử không có tiếp nhận sao lưu đã rà soát vẫn có thể đọc được, nhưng không thể kích hoạt; hãy chuẩn bị một kế hoạch mới cho giao thức hiện tại.

### Đảo ngược một node đã được chấp nhận {#reverse-an-accepted-node}

Đảo ngược một đích đang khỏe mạnh đã được chấp nhận thành công bằng một ID kế hoạch mới. Chỉ định chính xác một node và sử dụng commit nguồn đầy đủ trước đó của nó. Runtime được giữ lại của nó đã được cài đặt sẵn, vì vậy hãy bỏ qua `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Kiểm tra JSON trước khi áp dụng. Xác nhận có chính xác một đích sẵn sàng cùng danh tính owner và PID không thay đổi. Trường `previous` của nó phải khớp với runtime đã được chấp nhận. Trường `candidate` của nó phải khớp với mã SHA-256 đầy đủ đã lưu cho node đó trong biên nhận chiều đi. JSON cung cấp các mã hash đầy đủ.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Nếu mức độ sẵn sàng bị suy giảm, hãy dừng các bản cập nhật tiếp theo và kiểm tra lựa chọn, owner cũng như danh mục ứng dụng. Đối soát biên nhận không chắc chắn trước tiên. Việc đối soát chỉ quan sát kết quả mà không đảo ngược nó. Một kế hoạch đảo ngược bị từ chối đòi hỏi một quy trình khôi phục cô lập (fenced recovery) được rà soát riêng.

### Theo dõi batch hoặc khôi phục bàn giao bị gián đoạn {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Việc lập kế hoạch trả về một ID trong khi quá trình thẩm định vẫn tiếp tục. Với `--apply`, CLI chờ quá trình thẩm định hoàn tất trước khi gửi danh tính đã rà soát. Dùng `--json` cho tự động hóa và `--request-id <uuid>` khi bên gọi cần lập kế hoạch lũy đẳng (idempotent). Cùng một ID sẽ ràng buộc commit được yêu cầu, lựa chọn node và tùy chọn staging. Đóng client sau khi gửi vẫn giữ lại phần việc đã được chấp nhận trên controller.

Khi kích hoạt thất bại, controller dừng điều phối các node tiếp theo và ghi lại kết quả quan sát được. Trước khi điều phối, một từ chối sẽ giữ nguyên phiên bản hiện hành. Một đích `failed` có thể mô tả runtime gốc, PID và bản sửa đổi lựa chọn không thay đổi. Một đích `rolled-back` đòi hỏi bằng chứng đã kích hoạt sau đó quay trở về runtime trước đó được ghim. Chỉ nhìn thấy artifact trước đó không chứng minh được rằng quá trình rollback đã diễn ra.

Một ứng viên đã được xác nhận nhưng thất bại về mức độ sẵn sàng có thể được bàn giao trả lại khi guardian vẫn xác minh được quyền sở hữu. Các node thành công trước đó vẫn giữ các phiên bản đã được chấp nhận của chúng. Do đó, một batch có thể ở trạng thái `failed` trong khi một đích trước đó là `succeeded` và các đích sau đó chưa từng được điều phối. CLI và Console lưu giữ các kết quả theo từng đích này, bao gồm cả kết quả đối soát có thẩm quyền khi không thể đọc dữ liệu theo dõi tiếp theo.

Một biên nhận `uncertain` sau khi điều phối sẽ chặn rollout mới cho đến khi quá trình đối soát kiểm tra bằng chứng trực tiếp. Việc đối soát quan sát node mà không chạy lại bàn giao hay sửa chữa một ứng dụng không khỏe mạnh. Nếu không thể chứng minh danh tính, tác vụ vẫn ở trạng thái uncertain. Sau khi rà soát kết quả cuối cùng, hãy tạo một kế hoạch mới cho bất kỳ node nào còn lại.

Các cụm đa controller bầu chọn lãnh đạo (elected multi-controller clusters) yêu cầu cơ chế cô lập phía bên nhận (recipient-side fencing) giữa các leader; quy trình này từ chối điều phối trong cấu hình đó. Việc nâng cấp execution owner, thay đổi phiên bản Node hoặc áp dụng các thay đổi schema đều đòi hỏi một chuyển đổi được thẩm định riêng biệt. Container Console cục bộ tuân theo quy trình phát hành của controller tương ứng.

### Bảo toàn tệp unit dịch vụ {#service-unit-file-preservation}

Quá trình khôi phục systemd bảo toàn owner và các bit quyền của tệp dịch vụ đã được rà soát, kể cả dưới một umask tiến trình hạn chế. Nó ghi một tệp thông thường tạm thời độc quyền, xả bộ đệm (flush), kiểm tra lại danh tính và nội dung gốc, sau đó thay thế tệp một cách nguyên tử (atomic) và flush thư mục của tệp đó. Một symlink tại bất kỳ đường dẫn nào hoặc một thay đổi đồng thời sẽ từ chối việc thay thế thay vì đi theo liên kết.
