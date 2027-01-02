---
id: "vi/omnitron/backend-handoff"
slug: "/vi/docs/omnitron/backend-handoff"
title: "Thay thế backend"
description: "Thay thế control plane trong khi một owner thường trú vẫn giữ các tiến trình ứng dụng."
locale: "vi"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "3f7f3cc649e155fc"
---

# Thay thế backend {#backend-replacement}

Thực thi thường trú tách biệt backend khỏi tiến trình sở hữu các ứng dụng. `omnitron backend upgrade` thay thế backend trong khi owner thường trú vẫn giữ nguyên PID ứng dụng, các pool, tuyến topology cục bộ, các watcher và cơ chế ghi log ra đĩa. Các yêu cầu từ CLI và Console sẽ tạm dừng trong quá trình thay thế và kết nối lại sau đó; đây không phải là tính khả dụng không gián đoạn của control plane.

Thực thi thường trú là tính năng tùy chọn bật trên POSIX. Tính năng này hỗ trợ vận hành không qua trình quản lý và các dịch vụ hệ điều hành riêng biệt cho execution owner và backend guardian. Bố cục một dịch vụ kế thừa sẽ bị từ chối: việc tách một tiến trình con không thiết lập quyền sở hữu dịch vụ độc lập. Việc thay thế owner hoặc Node runtime của nó vẫn yêu cầu một khoảng thời gian bảo trì ứng dụng.

Để có phần giới thiệu trực quan về owner, guardian, topology của node và các thuật ngữ Console, hãy bắt đầu với [hướng dẫn kiến trúc](./architecture.md).

## Chọn cơ chế cập nhật {#choose-the-update-mechanism}

| Mục đích | Điểm vào | Ranh giới |
| --- | --- | --- |
| Cập nhật cơ chế giám sát cục bộ, Console và các stack đã ghi nhận | `runtime update prepare` / `apply` | Rà soát toàn bộ kế hoạch cục bộ và có thể khởi động lại các ứng dụng được liệt kê; xem [cập nhật runtime cục bộ](./cli.md#local-runtime-updates). |
| Thay thế resident backend cục bộ | `backend upgrade <sealed-dist>` thông qua supervisor cục bộ của nó | Giữ nguyên owner và các tiến trình ứng dụng. Fleet không thể cập nhật controller khởi tạo của chính nó. |
| Thay thế các backend được quản lý từ xa | `fleet rollout` hoặc Console **Nodes → Managed backend updates** | Sử dụng các bản build đã niêm phong và một biên nhận bền vững dùng chung giữa CLI và Console. |
| Khởi tạo một guardian độc lập phiên bản cũ hơn | `backend guardian prepare` gốc và `apply` đã được rà soát | Một khoảng thời gian riêng biệt, đã được kiểm định trước khi sử dụng `kernelHandoff@1`. Giữ nguyên backend và owner đã chọn. |
| Thay thế workspace bundle của một host gắn kết chặt | `fleet upgrade` hoặc Console **Advanced · workspace source bundle upgrades** | Sử dụng hợp đồng host/app kế thừa và có thể khởi động lại các ứng dụng. Các host được giám sát độc lập yêu cầu đường dẫn managed backend. |

Lần chuyển đổi đầu tiên từ một daemon gắn kết chặt sang một owner độc lập vẫn yêu cầu một khoảng thời gian bảo trì ứng dụng. Cả kế hoạch fleet lẫn bản cập nhật guardian đều không chuyển quyền sở hữu ứng dụng sang một tiến trình owner mới.

Đối với một bản cập nhật runtime cục bộ, trạng thái sức khỏe của từng ứng dụng được ghi nhận bởi `prepare` sẽ vẫn là ngưỡng chấp nhận tối thiểu xuyên suốt `apply` và bước nghiệm thu cuối cùng. Nếu kiểm tra lại thấy trạng thái sức khỏe kém hơn, bản cập nhật sẽ bị từ chối trước khi tiếp nhận hoặc thay đổi tiến trình và giữ nguyên kế hoạch đã rà soát. Riêng việc sức khỏe tốt hơn không làm thay đổi mã băm rà soát (review digest). Các bước kiểm tra generation, cấu hình, vai trò runtime và hạ tầng vẫn được áp dụng; việc xoay vòng worker vẫn có thể làm mất hiệu lực của generation hoặc danh mục đã rà soát.

Bước nghiệm thu cuối cùng bao quát tất cả các vai trò, mức độ sẵn sàng của ứng dụng, cơ chế theo dõi mã nguồn, các tiến trình khởi chạy được giữ lại, Console và hạ tầng gốc trong một thời hạn quan sát duy nhất. Trạng thái sẵn sàng khởi động tạm thời khác với xung đột quyền sở hữu và kết quả không xác định. Một phiên quan sát bị quá thời gian hoặc bị mất sẽ giữ nguyên biên nhận chưa được xác nhận; hãy sử dụng `runtime update reconcile <digest>` để chấp nhận một ứng viên đang phục vụ đã được quan sát đầy đủ mà không cần khởi động lại lần nữa. Xem [cập nhật runtime cục bộ](./cli.md#local-runtime-updates) để biết quyết định khôi phục và các lệnh liên quan.

Quá trình cài đặt dịch vụ gốc trả về kết quả trước khi backend RPC sẵn sàng. Trong suốt quá trình quan sát khởi động đã rà soát, JSON `status` báo cáo `DAEMON_UNAVAILABLE` cùng một trạng thái vắng mặt có cấu trúc (`stopped`, `stale`, `silent`, hoặc `unknown`). Ba trạng thái đầu tiên vẫn ở trạng thái chờ trong thời hạn dùng chung; các lỗi truyền tải không xác định và xung đột danh tính sẽ dừng quá trình nghiệm thu. Việc thiếu RPC không bao giờ được coi là thành công hoặc là quyền cho phép khởi động một owner khác.

Trên nhánh `main` hiện tại, khởi động nguội nắm quyền tạo Console thông qua cùng một dịch vụ vòng đời như các lệnh CLI tường minh. Kế hoạch đã rà soát chọn Console đích cho bản cập nhật và đúng Console trước đó để khôi phục, kể cả khi backend khôi phục tạm thời có một phiên bản khác. Một Console đã bị tắt trước đó vẫn sẽ tiếp tục bị tắt. Quá trình cập nhật runtime quan sát kết quả này thay vì khởi chạy một `webapp start` cạnh tranh. Các đợt bàn giao backend nóng giữ nguyên Console đang phục vụ. Khi quá trình khôi phục cần tài nguyên Console từ một bản phát hành khác, trình khởi động nguội phải công bố `coldConsoleProtocol: 1`. Quá trình khôi phục xác minh năng lực đó và artifact Console được giữ lại trước khi dừng ứng viên; một trình khởi động cũ hơn không được hỗ trợ sẽ giữ nguyên biên nhận và các tiến trình để phục vụ việc kiểm tra.

Quá trình khôi phục cũng phải hoạt động được khi backend chưa bao giờ đạt trạng thái sẵn sàng. `xec update local-stage` xây dựng và cài đặt một CLI sửa chữa đã niêm phong mà không chọn nó hoặc yêu cầu một backend đang phục vụ. CLI này có thể khôi phục một biên nhận chính xác cũ hơn mà không kích hoạt runtime của chính nó. Trên macOS, một đường dẫn khôi phục thu hẹp sẽ xác minh độc lập một owner ứng viên rỗng, nhàn rỗi và chưa có chủ sở hữu, guardian của nó, artifact đã chọn và bằng chứng tiến trình gốc. Nó ghi nhận owner đang thoái lui đó trước khi dừng các dịch vụ của nó, sau đó sử dụng phương án khôi phục của kế hoạch ban đầu. Một backend, ứng dụng, worker đang sống, thao tác đang chờ xử lý hoặc danh tính tiến trình không xác định sẽ từ chối đường dẫn này. Biên nhận không bao giờ được chỉnh sửa thủ công, và các bước kiểm tra khôi phục backend đang phục vụ thông thường vẫn được duy trì.

Cơ chế tiếp nhận sao lưu khi cập nhật cục bộ tuân theo biên nhận gốc bền vững xuyên suốt quá trình thay thế và khôi phục backend. Các lịch trình sẽ tiếp tục hoạt động sau khi một biên nhận trạng thái kết thúc được lưu trữ bền vững, mà không cần thông báo giải phóng riêng biệt. Các thao tác sao lưu không xác định vẫn giữ quyền chiếm giữ tài nguyên của chúng; một bản cập nhật runtime đã hoàn tất không tự động giải quyết chúng.

Hãy xác minh rằng công cụ cập nhật đang thực thi triển khai đúng hợp đồng này và kiểm tra các vai trò runtime được quan sát độc lập; chỉ riêng việc chuẩn bị hoặc cài đặt một artifact không tự động kích hoạt nó.

## Khả năng tương thích của owner {#owner-compatibility}

Một phong bì RPC tương thích không đồng nghĩa với hành vi vòng đời tương thích. Một backend đã niêm phong khai báo các hợp đồng owner mà nó yêu cầu; phía owner công bố các hợp đồng mà nó triển khai. Hợp đồng `stackControl@1` hiện tại bao gồm ý định stack bền vững, các rào chắn tiếp nhận (admission fences) và xác nhận kết thúc tiến trình. Lệnh dừng stack và cơ chế tiếp nhận khởi chạy bao phủ cùng một tiền tố stack đầy đủ, bao gồm cả các ứng dụng được giữ lại có tên lồng nhau theo kiểu kế thừa. Cơ chế theo dõi và khôi phục không thể khởi động lại một ứng dụng như vậy trong khi stack cha của nó đang bị rào chắn.

Hợp đồng owner tùy chọn `executionScopes@1` tái sử dụng cơ chế bền vững đó cho `{ project, stack, application? }`. Các thao tác Netron riêng tư `inspectExecution`, `stopExecution` và `enableExecution` ràng buộc một lệnh dừng ứng dụng với generation khởi chạy của nó và phiên bản sửa đổi (revision) của stack cha. Một rào chắn con tồn tại qua lần khởi động lại owner; việc kích hoạt lại stack cha không thể xóa bỏ nó. Việc tiếp tục tiến trình con đòi hỏi phiên bản sửa đổi ý định đã được quan sát của nó. Cơ chế khôi phục stack đã cài đặt sẽ từ chối một tiến trình con bị rào chắn riêng trước khi khởi chạy bất kỳ tiến trình nào. Các owner cũ hơn bị từ chối trước khi có bất kỳ thay đổi nào về RPC hoặc trạng thái khôi phục.

Hợp đồng này là một thành phần nguyên thủy (primitive) của owner. Thao tác `stop` có tên công khai vẫn điều khiển quá trình thực thi hiện tại mà không ghi nhận rào chắn con bền vững này; không được dùng nó để đảm bảo loại trừ sau khi khôi phục lúc khởi động. Ngoài ra cũng không có bộ chọn nào trên Console hoặc CLI để chuyển đổi một ứng dụng giữa cây thư mục làm việc của nó và một bản phát hành. Việc kích hoạt nó đòi hỏi một lần chuyển đổi owner, độc lập với một bản cập nhật backend. Trước khi hạ cấp owner, hãy đối soát tường minh các rào chắn con: một owner kế thừa không hiểu được chúng.

Hợp đồng tùy chọn `stoppedStackReconciliation@1` cho phép một lệnh khởi động stack cục bộ tường minh đối soát toàn bộ đồ thị ứng dụng của một stack đã dừng, bất kể nguồn của nó là một bản phát hành đã chọn hay cấu hình phát triển đã đăng ký. Owner xác thực phiên bản sửa đổi hiện tại của stack cha, mọi generation được giữ lại và sự vắng mặt của các handle tiến trình đang sống. Nó thu hồi các trình theo dõi mã nguồn lỗi thời và chỉ cho ngừng các đăng ký không có mặt trong đồ thị đã chọn. Nhật ký, kho lưu trữ phát hành, hạ tầng và các stack khác vẫn nguyên vẹn. Thao tác dừng và đối soát dùng chung một ranh giới thực thi đang diễn ra; một lệnh khởi động song song không thể mở lại stack.

Controller ghi nhận lựa chọn bản phát hành SQLite hiện có của nó phía sau rào chắn dừng bền vững. Một thao tác ghi thất bại, phản hồi bị mất hoặc lỗi watcher sẽ giữ stack ở trạng thái bị rào chắn để kiểm tra và thử lại hoặc hoàn tác một cách tường minh. Cơ chế tự động khởi động/tiếp tục không bao giờ cho ngừng các đăng ký được giữ lại. Hợp đồng này là tùy chọn đối với bàn giao backend; các owner cũ hơn tiếp tục hỗ trợ thành phần stack không đổi và từ chối thay đổi đồ thị trước khi controller thay đổi lựa chọn. Việc tự cập nhật owner vẫn cần một khoảng thời gian bảo trì ứng dụng. Xem [thay đổi ứng dụng của một stack cục bộ](./releases.md#changing-a-local-stacks-applications).

Chạy **CLI của ứng viên** với `backend upgrade <sealed-dist> --check` trước khi lập kế hoạch kích hoạt. Lệnh này xác thực danh tính và các hợp đồng owner của instance đã chọn trước khi ủy quyền cho một guardian hoặc rút tải (drain) backend. Việc kiểm tra chạy lại trước khi chuẩn bị bàn giao, và ứng viên sẽ xác minh độc lập owner của mình trước khi tiếp quản quyền điều khiển. Một owner cũ hơn không có khai báo năng lực không thể đáp ứng một yêu cầu mới. Sự không khớp phiên bản cũng bị từ chối; một số phiên bản lớn hơn không được mặc định là tương thích ngược.

`backend status --json` xuất ra trường `execution.ownerCapabilities`. Việc thiếu trường này có nghĩa là backend không báo cáo các hợp đồng này; một đối tượng rỗng có nghĩa là owner của nó không công bố hợp đồng nào. `handoffSupported: true` mô tả cơ chế chuyển giao, chứ không phải khả năng tương thích với mọi backend trong tương lai. Nếu thiếu một hợp đồng bắt buộc, hãy giữ backend hiện tại tiếp tục chạy và chuẩn bị một quá trình chuyển đổi owner có kiểm soát cùng với danh mục ứng dụng, ngân sách sẵn sàng (readiness budgets) và phương án hoàn tác. Không bao giờ bỏ qua sự từ chối bằng cách thay thế các tệp đang hoạt động hoặc sửa đổi một năng lực đã được công bố.

Bước kiểm tra trước (preflight) của ứng viên có thời hạn 30 giây. Các lỗi sẽ lưu giữ mã `BACKEND_PREFLIGHT_*` có cấu trúc kèm theo mã băm runtime, PID tiến trình con, thời gian đã trôi qua, pha nạp được báo cáo gần nhất, trạng thái thoát và stderr giới hạn dung lượng. CLI JSON giữ nguyên các chi tiết lỗi tương tự được truyền qua Netron. Thông điệp tiến độ nạp chỉ mang tính chất chẩn đoán: việc tiếp nhận vẫn yêu cầu một phản hồi giao thức thành công. Quá thời gian với pha `not-reported` có nghĩa là không nhận được tiến độ hợp lệ nào; nó không xác lập một nguyên nhân cụ thể hay biện minh cho việc kích hoạt ứng viên.

Một bản cập nhật nóng yêu cầu `backendHandoffReviewProtocol: 1` trên backend đang phục vụ và guardian của nó. `--check --json` trả về một bản tiếp nhận chỉ đọc chứa danh tính controller, mã băm cấu hình hiệu lực và các lượt thử sao lưu chính xác. Nó có thể kiểm tra một bản sao lưu thuộc quyền sở hữu đã biết trong khi quá trình khôi phục đang ở trạng thái `pending`; nó không phát hành chứng nhận sẵn sàng, không hủy công việc hay cho phép cho ngừng hoạt động. Các kết quả không xác định, thao tác khôi phục (restore) và các thao tác ngoại lai vẫn chặn quá trình rà soát.

Một lệnh `backend upgrade` độc lập là một thao tác tức thì: nó lấy một bản tiếp nhận mới ngay trong lần gọi đó. Lệnh `--check` riêng biệt chỉ là bước kiểm tra, không phải là một phê duyệt được lưu lại. Các kế hoạch fleet và local-sync giữ lại bản tiếp nhận đã rà soát của chúng xuyên suốt các lần gọi.

Việc áp dụng bản tiếp nhận sử dụng các bước kiểm tra phiên bản sửa đổi kiểu so sánh-và-gán (compare-and-set) của nhật ký thao tác sao lưu. Một lượt thử đã rà soát và hoàn tất được quan sát mà không phát lại. Một lượt thử mới hoặc phiên bản sửa đổi đang hoạt động bị thay đổi đòi hỏi một kế hoạch mới. Sau khi rút tải, controller đóng băng điểm kiểm tra (checkpoint) của nó và đối chiếu sổ đăng ký, các định nghĩa hiệu lực, các khai báo hạ tầng đã phân giải và các ID gốc, môi trường thực thi, quyền cấp từ owner và danh mục ứng dụng với bản rà soát. Ứng viên kiểm tra hạ tầng gốc dựa trên chính xác điểm kiểm tra đã đóng băng đó trước khi cho ngừng hoạt động. Một xác nhận chuẩn bị (prepare acknowledgement) bị mất sẽ không được thử lại: hãy kiểm tra phiếu gốc và điểm kiểm tra trước khi tiếp tục.

## Chuyển đổi lần đầu {#first-transition}

Chạy `omnitron backend status --json` trước khi lập kế hoạch cập nhật. `mode: coupled` có nghĩa là backend đang sở hữu trực tiếp các worker của nó. Các tiến trình fork và luồng (thread) đang chạy đó không thể được chuyển sang tiến trình cha khác mà không làm thay đổi vòng đời của chúng. **Quá trình chuyển đổi lần đầu đòi hỏi một lần khởi động lại ứng dụng có kiểm soát.** Lệnh nâng cấp sẽ từ chối daemon cũ trước khi xả tải (drain) hoặc dừng bất kỳ thành phần nào.

Trong khung thời gian bảo trì đã được phê duyệt, hãy bảo toàn cấu hình hiện tại, các đăng ký dự án, danh mục đang chạy và bản build trước đó. Hợp nhất nội dung sau vào cấu hình daemon hiện có; không thay thế các thiết lập xác thực hoặc quyền truy cập của nó:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Thư mục này phải thuộc quyền sở hữu của người dùng chạy daemon, có quyền truy cập `0700` và đủ ngắn cho đường dẫn Unix socket (socket dài nhất được tạo ra phải nằm gọn trong 100 byte). Các checkpoint và socket sử dụng quyền `0600`. Cấu hình phải có thể tuần tự hóa (serializable); các hook thực thi phải nằm trong các module khởi tạo (bootstrap) của ứng dụng.

Bắt đầu từ một artifact backend đã niêm phong và xác minh tình trạng sức khỏe ứng dụng, mức độ sẵn sàng (readiness), các PID con, tư cách thành viên trong pool và tính toàn vẹn của runtime đã đăng ký. Các worker khởi tạo ứng dụng sử dụng adapter Omnitron và thực thể Titan đã được cài đặt của chính ứng dụng đó, bảo toàn danh tính DI độc lập với cây phụ thuộc của backend. Một adapter không tương thích hoặc bị thiếu sẽ bị từ chối kèm thông báo lỗi tường minh.

## Xây dựng và niêm phong {#build-and-seal}

Xây dựng (build) và kiểm thử trong một bản checkout hoặc thư mục staging riêng biệt. Không bao giờ xây dựng lại các gói phụ thuộc bên dưới một ứng dụng đang chạy. Cây mã nguồn phải sạch và backend phải chứa tệp `BUILD.json` hợp lệ.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Trình đóng băng (freezer) sao chép toàn bộ cây phụ thuộc runtime đã cài đặt cùng tệp thực thi Node hiện tại vào một cây thư mục mới thuộc quyền sở hữu của tài khoản thực thể (sao chép các gói được đánh số với độ đồng thời 4 luồng, đồng thời giữ nguyên tệp nhị phân Node 22 và từ chối hợp nhất vào một thư mục gốc đã tồn tại), viết lại các liên kết gói bên trong artifact và ghi lại mã băm tệp vào `RUNTIME.json`. Công cụ này không chạy script cài đặt, không nâng cấp gói và không thực hiện thao tác mạng. Các tham số tùy chọn `package=compiled-package-directory` dùng để chọn rõ ràng các workspace package đã được biên dịch; phiên bản của chúng phải khớp với đồ thị phụ thuộc đã cài đặt. Hãy giữ lại artifact đã niêm phong hiện tại để rollback khi cần. Nếu gói bao gồm Console, đầu ra hoàn chỉnh của nó phải có mặt tại `webapp/dist/index.html`; thư mục `webapp` không đầy đủ sẽ bị từ chối. Các gói headless sẽ bỏ qua thư mục này. Hãy tích hợp phần frontend trước khi niêm phong thay vì chỉnh sửa một artifact đã cài đặt.

Sử dụng tệp thực thi Node và CLI của chính artifact đó khi khởi động bản phát hành đó:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Cài đặt cố định và khởi động nguội {#permanent-installation-and-cold-start}

`backend upgrade` cài đặt cả bản ứng viên (candidate) và bản khôi phục (rollback) vào kho lưu trữ cố định của thực thể trước khi xả tải backend. Mỗi thư mục được định danh bằng mã SHA-256 đầy đủ bên dưới `$OMNITRON_HOME/runtime/releases/`. Quá trình sao chép không bao giờ di chuyển hay ghi đè một bản phát hành đang chạy. Tệp thực thi Node, backend và toàn bộ cây phụ thuộc đã sao chép được xác thực lại trước khi công bố và thực thi; một thư mục đã tồn tại nhưng có nội dung khác biệt sẽ bị từ chối.

Bộ chọn khởi động (startup selector) được lưu trữ theo giao dịch trong `runtime/state.db`, sử dụng kho lưu trữ trạng thái daemon hiện có với đầy đủ tính bền vững của SQLite. Nó ghi lại bản phát hành hiện tại, bản phát hành trước đó, phiên bản bộ chọn (selector revision) và một bản phát hành launcher được ghim riêng. Một khóa thuê cài đặt độc quyền (exclusive installation lease) giúp ngăn chặn các tiến trình nâng cấp hoặc chọn phiên bản chạy đồng thời; khóa thuê từ một trình cài đặt đã chết có thể được thu hồi. Quá trình khởi động nguội dùng chung khóa thuê đó cho đến khi daemon khởi tạo xong, loại bỏ hoàn toàn điều kiện tranh chấp (race condition) giữa việc chọn phiên bản và tệp PID.

Sau lần nâng cấp thành công đầu tiên, hãy sử dụng điểm vào (entry point) ổn định:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Đối với một `OMNITRON_HOME` khác, launcher nằm trong thư mục `runtime/bin` của thực thể đó và lưu giữ đường dẫn của thực thể. Nó đi theo bản phát hành được chọn và sử dụng đúng phiên bản Node của bản phát hành đó. Các luồng khởi động nền (detached) và tiền cảnh (foreground) thông thường cũng tuân theo bộ chọn này. Một artifact được chọn bị thiếu, bị chỉnh sửa hoặc không tương thích sẽ gây lỗi, tuyệt đối không tự động lùi ngầm về bản source checkout.

Khởi động tiền cảnh giải phóng khóa thuê cài đặt sau khi khởi tạo xong trong khi vẫn giữ tiến trình daemon chạy. Một launcher chuyển tiếp (forward) sang runtime được chọn sẽ chờ tiến trình đó kết thúc và bảo toàn mã thoát (exit status) của nó. Bộ kiểm chuẩn CLI gốc bao gồm khởi động nền, khởi động tiền cảnh đã cài đặt và chuyển tiếp từ một runtime khác, bao gồm cả lệnh tắt qua RPC và việc gọi lặp lại đối với một daemon đang chạy sẵn.

Để chuẩn bị một bản cài đặt trong khi backend và execution owner đang dừng:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` chỉ sao chép và xác minh. `select` sẽ từ chối nếu backend hoặc owner đang chạy, có một quá trình kích hoạt chưa hoàn tất hoặc có sự chuyển đổi migration không tương thích. Hãy sử dụng `upgrade` đối với bản cài đặt thường trú đang chạy. Việc chọn một bản phát hành không phát lại (replay) checkpoint chuyển giao cũ: một lần khởi động nguội thông thường sẽ đọc sổ đăng ký dự án và cấu hình hiện tại. Một owner đang sống cùng các ứng dụng hiện có vẫn đòi hỏi quá trình khôi phục đã được xác thực thay vì đối soát khi khởi động.

Ý định kích hoạt được ghi nhận bền vững trước khi cho bản cũ ngừng hoạt động; bộ chọn chỉ commit sau khi vượt qua các bước kiểm tra tính sẵn sàng công khai và danh tính ứng dụng. Nếu bộ điều phối (coordinator) bị chết hoặc quá trình công bố thất bại, trạng thái kích hoạt chưa hoàn tất sẽ chặn khởi động nguội. `backend recover` có thể xác minh và xác nhận một tiến trình kế nhiệm đã sẵn sàng mà không cần khởi chạy bộ điều khiển thứ hai; nếu không, nó sẽ khôi phục bản rollback đã xác minh sau khi chứng minh backend không còn chạy và danh mục của owner không thay đổi. Các công cụ chẩn đoán và khôi phục quản trị vẫn truy cập được thông qua launcher ổn định trong trạng thái này. Sau một lần kích hoạt thành công, bản phát hành quản lý đã được chứng minh sẽ trở thành bộ khởi tạo khôi phục (recovery bootstrap); một bản ứng viên thất bại không thể thay thế nó. Một lần rollback về bản cũ hơn sau đó vẫn giữ lại bản phát hành quản lý có đủ năng lực đó.

`execution/active-backend.json` vẫn là một biên nhận chẩn đoán. Cơ sở dữ liệu cài đặt mới là bộ chọn khởi động. Không có cơ chế tự động xóa bản phát hành: hãy giữ lại các bản phát hành được chọn, rollback và launcher, cùng mọi artifact vẫn đang được một owner hoặc ứng dụng sử dụng. Cụ thể, việc cài đặt một backend cố định không di dời một owner đang chạy khỏi artifact gốc của nó.

## Thay thế backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` xác thực cả artifact ứng viên lẫn artifact rollback mà không xả tải các yêu cầu.
Bất cứ khi nào có hạ tầng được bảo toàn (bao gồm các thế hệ gateway từ project-checkout được giữ lại), quá trình thay thế sẽ xác minh việc tiếp nhận của **cả** bản ứng viên và bản rollback trước khi ủy quyền cho một guardian hiện có, và xác minh lại một lần nữa đối chiếu với checkpoint đã đóng băng trước khi cho bản cũ ngừng hoạt động, phân biệt rõ các trường hợp từ chối ở cấp container so với ở cấp peer thông qua các mã sự cố định kiểu (`inspection-unavailable`, `ownership-unverified`, `unhealthy`, `probe-unverified`, `peer-unverified`, `peer-unhealthy`). Ngoài ra, `omnitron backend select <sha256> --check` báo cáo `directPairRestartProtocol: 1` khi hỗ trợ thay thế nguội trực tiếp A→C và `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) đối với các ứng dụng do user-service controller quản lý cần thực hiện gửi lại hoặc kiểm tra biên nhận trước khi chuyển đổi owner. Quá trình kích hoạt lặp lại bước xác thực này trước khi cho bản cũ ngừng hoạt động. Các tệp migration cơ sở dữ liệu bị thay đổi sẽ bị từ chối theo mặc định. Việc mở rộng schema chính (master schema) tương thích đòi hỏi một kế hoạch riêng biệt, chính xác như mô tả bên dưới. Quá trình thay thế cũng kiểm tra nhật ký migration hiện có thông qua runner Kysera dùng chung của Omnitron trước khi mở cổng truy cập công khai. Các migration đang chờ, bị thay đổi hoặc không xác định và chưa được phê duyệt sẽ khiến bước kiểm tra sẵn sàng bị từ chối; bước kiểm tra này không bao giờ tạo lịch sử hay áp dụng migration. Các bản ghi cũ không có checksum vẫn được đánh dấu rõ là chưa được xác minh bởi `omnitron migrate verify --daemon`. Việc áp dụng một migration riêng lẻ không bỏ qua bước kiểm tra tính tương thích của artifact.

Quá trình thay thế diễn ra qua các ranh giới sau:

1. Từ chối các phiên SSH đang hoạt động, các tác vụ truyền tệp, pipeline và build phát hành. Xả tải các lời gọi RPC đã tiếp nhận, thao tác thuộc tính, tác vụ Netron và quá trình đối soát hạ tầng cho đến khi trả về đầy đủ phản hồi.
2. Xác minh và cài đặt các artifact ứng viên/rollback; xác thực danh tính và thông số kỹ thuật container gốc. Ghi nhận quyền sở hữu dự án, thời gian chờ thử lại (retry backoff), cấu hình giám sát và danh tính ứng dụng vào một checkpoint riêng.
3. Tạm dừng thu thập metric và đánh giá cảnh báo. Hoàn tất việc thu thập các mẫu từ tiến trình con đã yêu cầu và lưu trữ bền vững lô đã tiếp nhận. Chờ các tác vụ cảnh báo đang thực thi hoàn tất. Khi các bước này thành công, ghi nhận quyền cấp phép cho bộ điều khiển mới trước khi cho phép thao tác thay đổi trạng thái đầu tiên của nó. Owner sẽ kiểm tra epoch trên các thao tác ghi và xác nhận.
4. Chỉ cho ngừng hoạt động các dịch vụ backend. Owner tiếp tục vận hành các ứng dụng và thu thập log.
5. Khởi động bản ứng viên và tiếp nhận hạ tầng hiện có. Mở RPC công khai và tiếp tục thu thập metric ngay khi bản ứng viên sẵn sàng.
6. Xác minh tính sẵn sàng công khai, danh tính owner, epoch, PID ứng dụng, thời gian khởi động và số lần khởi động lại. Chỉ sau đó mới hoàn tất việc cho bản cũ ngừng hoạt động.

**Nếu quá trình chuyển giao hết thời gian chờ (timeout) trước khi ngừng bản cũ.** Backend đang phục vụ sẽ tiếp tục thu thập metric.
Kiểm tra `omnitron --json backend installation` để xem trạng thái kích hoạt chưa hoàn tất và
`omnitron --json status` để xem các thế hệ của owner và ứng dụng.
`omnitron --json metrics` hiển thị lần ghi đã commit gần nhất, các mẫu đang chờ trong hàng đợi và
số lượng đã bị loại bỏ trong tiến trình này.

Một backend đang phục vụ được build từ `0f4b697b` hoặc hậu duệ của nó sẽ báo cáo chính xác tác vụ mà nó đang
chờ tại mốc thời hạn 30 giây. Ví dụ, `child metric sampling` xác định một
lần lấy mẫu đang chờ xử lý, `metric storage flush` xác định thao tác ghi xuống bộ nhớ bền vững, và
`writing the firing delivery receipt` xác định một thao tác ghi cơ sở dữ liệu sau khi một cảnh báo
được gửi đi. `pendingSamples` và `writing` hiển thị hàng đợi metric tại thời điểm đó.
Quá trình lưu trữ metric có thể hoàn tất trong khi một thông báo vẫn đang được gửi đi.
Các bản build cũ hơn chỉ báo cáo một lỗi timeout metric chung cho tất cả các trạng thái chờ này.

Một pool có thể thay thế một worker sau khi chuyển giao theo chính sách tái tạo (recycling) thông thường của nó. Hãy đối chiếu danh mục được ghi lại tại thời điểm chuyển giao trước tiên. Đối với sự thay đổi PID xảy ra sau đó, hãy đối chiếu ID của worker trong log của owner với lý do tái tạo của nó (ví dụ: `max_lifetime`) và mã thoát của nó.

Một bản ứng viên thất bại sẽ bị dừng lại và artifact trước đó được khởi động dưới một epoch mới. Quá trình rollback không tái sử dụng quyền cấp phép cũ. Việc không thể chứng minh danh tính hoặc sự bảo toàn danh mục sẽ làm dừng quá trình khôi phục tự động thay vì phỏng đoán xem nên kết thúc hay khởi chạy lại tiến trình nào.

Một dịch vụ bị lỗi trước khi tạo container có thể chuyển giao trạng thái lỗi của nó khi quá trình kiểm tra Docker gốc xác nhận rằng container đó không tồn tại. Checkpoint ràng buộc sự vắng mặt đó tách biệt với dịch vụ mong muốn và lỗi của nó; bản ứng viên sẽ xác minh lại điều này và giữ nguyên trạng thái lỗi. Việc Docker daemon không khả dụng không phải là bằng chứng về sự vắng mặt của container. Một container từng được quan sát nhưng bị mất, danh tính/thông số kỹ thuật container bị thay đổi hoặc checkpoint cũ thiếu bằng chứng này vẫn sẽ bị từ chối chuyển giao. Quá trình chuyển giao không tự sửa chữa hạ tầng hay biến một dịch vụ đang lỗi thành khỏe mạnh.

### Xác minh biên nhận mount trước đó {#historical-mounts}

Một số backend cũ hơn ghi lại các điểm mount theo thứ tự do Docker trả về.
Trong quá trình chuyển giao, bản ứng viên kiểm tra mỗi container được giữ lại một lần. Nếu
phép so sánh chuẩn hóa (canonical) cho kết quả khác biệt, bản ứng viên có thể so sánh toàn bộ
biên nhận trước đó với cùng các kết quả quan sát theo thứ tự ban đầu của chúng.
Nó không thể trộn lẫn các định dạng so sánh giữa các dịch vụ hoặc thử các thứ tự thay thế khác.

Sau khi khớp, bộ giám sát (monitor) sẽ sử dụng các phép so sánh chuẩn hóa. Nó giữ lại phê duyệt
ban đầu cho mục đích khôi phục và kiểm tra lại tài nguyên khi quay trở lại. Nếu thiếu
bằng chứng bắt buộc, quá trình chuyển giao sẽ dừng lại. Một tệp gateway bị thay đổi cần có một
[bản cập nhật cấu hình đã được xem xét](./releases.md#prepare-gateway) riêng biệt. Chỉ riêng một
container đang chạy không thể chứng minh được các worker của nó đã nạp cấu hình nào.

## Khôi phục sau sự cố backend {#recovery-after-a-backend-crash}

Một backend thường trú đã đóng gói duy trì nhật ký khôi phục riêng ngay bên cạnh socket của owner, tại `execution/recovery.db`. Nó tái sử dụng kho lưu trữ SQLite của daemon với thiết lập `synchronous=FULL`. Trước khi thay đổi dữ liệu sổ sách quyền sở hữu, nó sẽ vô hiệu hóa chứng chỉ trước đó một cách bền vững; nếu thao tác ghi thất bại, phép biến đổi sẽ bị từ chối. Ảnh chụp gần nhất vẫn được lưu giữ riêng để phục vụ chẩn đoán nhưng không bao giờ được chấp nhận làm chứng chỉ khôi phục hiện hành.

Cứ mỗi năm giây, một backend đang ở trạng thái tĩnh sẽ đọc dữ liệu sổ sách của owner, registry dự án và hạ tầng mà không rút lưu lượng ingress, cấp phát container hay tạm dừng ứng dụng. Nó chỉ công bố một generation ổn định khi không có phép biến đổi thực thi hoặc thao tác vòng đời nào đang dang dở. Các phiên SSH, lượt truyền tải, pipeline và bản dựng đang hoạt động sẽ ngăn quá trình cấp chứng chỉ. Các snapshot không thay đổi sẽ không bị ghi lại. `execution.recovery` báo cáo trạng thái `pending`, `ready` hoặc `unavailable` kèm theo lý do; một thao tác đang chờ không phải là lỗi tình trạng hoạt động của ứng dụng.

Chạy `omnitron backend recover` không kèm checkpoint để khôi phục một backend bị sập từ chứng chỉ hiện tại của nó. Lệnh này từ chối thực hiện nếu phát hiện controller đang chạy, quá trình kích hoạt chưa hoàn tất, artifact được chọn chưa được xác minh hoặc khác biệt, registry dự án bị thay đổi từ bên ngoài, quyền cấp của owner/controller đã thay đổi hoặc có bất kỳ sai khác nào trong danh mục ứng dụng đã ghi nhận. Quá trình tiếp quản hạ tầng sẽ kiểm tra thông số container thực tế trước khi chuyển sang trạng thái sẵn sàng công khai. Quá trình khôi phục lấy một grant có cơ chế rào chắn (fenced grant) mới và đi theo đúng luồng thay thế đã được xác thực như một bản cập nhật theo kế hoạch; nó không bao giờ chạy lại quá trình khởi động ứng dụng hay các migration.

Sự cố sập xảy ra trong lúc thực hiện phép biến đổi có thể khiến trạng thái khôi phục chưa được chứng nhận. Danh mục tiến trình bị thay đổi, bao gồm cả việc ứng dụng khởi động lại sau thời điểm cấp chứng chỉ, cũng đòi hỏi phải đối soát thay vì tự động tiếp quản. Hãy sử dụng lý do được báo cáo và nhật ký riêng để điều tra; không được dừng một owner đang hoạt động chỉ để bước kiểm tra vượt qua. Nếu bản thân quá trình khôi phục bị gián đoạn sau khi đã chuẩn bị xong grant, bản cài đặt runtime sẽ ghi lại checkpoint bàn giao tường minh cho lệnh `omnitron backend recover /absolute/private/handoff-ID.json`.

Các tùy chọn điều khiển khôi phục và nâng cấp chuyên biệt bổ sung:

- **Khôi phục ngược về ứng viên đã chứng nhận (Certified-candidate rollback):** nếu một
  backend ứng viên đã công bố chứng chỉ khôi phục của riêng nó trước khi bước kiểm
  tra danh mục cuối cùng thất bại, hãy xem trước và áp dụng việc khôi phục ngược bằng
  `omnitron backend recover <checkpoint> --certified-candidate --check` và
  `--review <sha256>`.
- **Khôi phục nguội theo trạng thái hiện tại:** sau khi một tiến trình ghi đã được rà
  soát thoát ra dưới trạng thái giữ `unconfirmed`, hãy kiểm tra
  `omnitron backend installation --recovery` (`userServiceBinding`) và rà soát quá
  trình khôi phục bằng `omnitron backend recover --current-state --check`, tiếp theo
  là `--review <digest>`.
- **Checkpoint guardian & nâng cấp đã kiểm tra trước:** chuẩn bị thay thế guardian từ
  một checkpoint khôi phục hiện có bằng
  `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`,
  hoặc thực thi nâng cấp gắn với một tệp kiểm tra đã lưu bằng
  `omnitron backend upgrade <dist> --from-check <file>`.
- **Báo cáo tiến độ, tái xác thực & đồng bộ cục bộ tự động:** đặt
  `OMNITRON_UPDATE_PROGRESS=1` để truyền phát các sự kiện tiến độ phân tách bằng
  dòng mới trên stderr trong quá trình chạy `omnitron --json runtime update`. Đối với
  phạm vi phát triển cục bộ không thay đổi, hãy sử dụng
  `pnpm exec xec update local-auto --status` và
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (chờ tối đa 60 giây ở
  mỗi phía cho các chứng chỉ khôi phục `pending` tạm thời với `code: 'execution-busy'`
  trong quá trình tắt/khởi động; tái sử dụng runtime đã cài đặt được xác minh và kế
  hoạch đã chuẩn bị khớp từ lần chạy `--dry-run` trước đó, build tăng dần controller
  qua Turbo đồng thời phân giải trình xác minh controller từ chính package của nó, và
  tuân thủ `OMNITRON_DEV_BUILD_ENV` cho các biến môi trường trình biên dịch nằm trong
  danh sách cho phép tường minh),
  `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`
  (`stack revalidate --checkout-restart`) khi bắc cầu cho một backend cục bộ cũ có từ
  trước cơ chế khôi phục khởi động lại checkout gateway, hoặc
  `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct` cho các bản
  nâng cấp host (bao gồm cả các bàn giao thường trú `kind: 'user'` của user-manager
  trên Linux được dàn dựng bằng `xec host-operator --user-pair`, nơi
  `verifyManagedBoot` tái chứng minh các biên nhận đã cài đặt, tệp thực thi, hạ tầng
  và cây phát hành qua các lần khởi động lại thường trú).
- **Khả năng tương thích khi khôi phục ngược Studio và Flows:** trước khi đưa
  controller quay ngược về một bản phát hành đóng gói cũ hơn, hãy kiểm tra
  `shared/controller-journal-formats.json` (`studioProviders: 1`) và rút cạn hoặc rào
  chắn các lượt của nhóm Studio đang hoạt động, các phiên adapter đồng thời và các lượt
  truyền peer flow; một controller cũ ra đời trước một định dạng nhật ký sẽ không thể
  mở lại một cách an toàn các bản ghi phòng hoặc bản ghi truyền flow mới hơn.

Bản thân nhật ký này không tự cài đặt trình giám sát của hệ điều hành hay cam kết khôi phục được trước lỗi của owner/host. Chế độ không được quản lý vẫn cần người vận hành hoặc một controller bên ngoài kích hoạt khôi phục sau khi đã chứng minh được backend đã dừng hẳn.

## Giám sát hệ điều hành độc lập {#independent-os-supervision}

Khi bật `executionHost.enabled`, lệnh `omnitron service install --prepare` sẽ ghi một kế hoạch có thể rà soát vào `runtime/supervision-plan` mà không dừng các tiến trình hay nạp các dịch vụ hệ điều hành. Kế hoạch này chứa cấu hình runtime riêng tư cùng cả hai định nghĩa dịch vụ. Đối với một backend đang chạy, bước chuẩn bị yêu cầu chứng chỉ khôi phục hiện tại của nó và lấy môi trường từ tiến trình đó. Quá trình này chờ tối đa 15 giây cho một chứng chỉ đang chờ xử lý, đồng thời nhả quyền thuê (lease) cài đặt giữa các lần thử để bên phát hành có thể tiếp tục tiến trình. Mỗi lần thử đều lặp lại các bước kiểm tra tiếp nhận; chứng chỉ phải khớp với cả PID backend hiện tại lẫn runtime đã chọn. Nếu hết thời gian chờ, lệnh sẽ báo cáo lý do từ chối cụ thể và không phát hành kế hoạch dang dở. Khoảng chờ này không bao giờ dừng các tiến trình hay bỏ qua bước xác thực khôi phục. Quá trình cài đặt giữ nguyên môi trường đã chuẩn bị xuyên suốt khoảng tạm dừng thay vì thay thế bằng các giá trị của shell thực hiện cài đặt. Một owner không được quản lý đang hoạt động không thể thay đổi quyền sở hữu dịch vụ hệ điều hành tại chỗ: hãy hoàn tất một lần tắt có kiểm soát ban đầu trước khi chạy `omnitron service install`. Quá trình cài đặt sẽ từ chối nếu backend hoặc owner đang chạy thay vì tự động dừng chúng một cách ngầm định.

Kế hoạch mặc định ghim cả hai vai trò vào runtime đã chọn. Để chuẩn bị một owner đã cài đặt khác, hãy dùng `omnitron service install --prepare --owner-runtime <sha256>`. Trình xác minh artifact thông thường sẽ kiểm tra các byte đã niêm phong, khả năng tương thích native và năng lực thực thi của nó đối với backend đã chọn. Kế hoạch ghi lại cả hai giá trị hash và kết xuất từng vai trò từ tệp thực thi riêng của nó; quá trình cài đặt yêu cầu cùng các giá trị hash của owner, backend đã chọn và cùng phạm vi dịch vụ. Điều này cho phép kết hợp khôi phục đã được thẩm định tường minh mà không cần chỉnh sửa các tệp dịch vụ được tạo ra. Nó không khẳng định tính tương thích của ứng dụng hay schema dữ liệu: hãy thẩm định riêng những yếu tố đó, bao gồm mọi giới hạn của tính năng theo dõi mã nguồn (source-watch).

Sau khi dừng instance, hãy lặp lại lệnh `omnitron service install --prepare` để rà soát một owner đã cài đặt khác hoặc backend mới được chọn. Bước chuẩn bị sẽ xác thực cấu trúc, instance, thư mục thực thi, phạm vi dịch vụ và danh tính vai trò native của kế hoạch đã lưu. Nó sao chép chính xác môi trường riêng tư đã lưu, bao gồm cả các secret, ngay cả khi shell thực hiện chuẩn bị không có các biến tương ứng. Bản ghi đã lưu không hợp lệ sẽ bị từ chối; bước chuẩn bị không thay thế nó bằng các giá trị mặc định của shell. Hãy rà soát kế hoạch mới trước khi cài đặt. Quá trình cài đặt vẫn sẽ từ chối các lựa chọn owner hoặc backend đã thay đổi cho đến khi một bước chuẩn bị tường minh ghi nhận các ràng buộc đó.

Bước chuẩn bị và bước cài đặt dùng chung khóa thao tác runtime. Quá trình cài đặt cũng yêu cầu các job launchd phải được unload, hoặc các unit systemd phải ở trạng thái không hoạt động (inactive) và không có job nào đang xếp hàng, đồng thời kiểm tra lại bằng chứng tiến trình trước khi ghi các tệp đang hoạt động. Các kết quả truy vấn hệ điều hành không xác định sẽ khiến việc cài đặt bị từ chối. Đối với một cửa sổ bảo trì owner theo kế hoạch, trước tiên cần yêu cầu chứng chỉ khôi phục sẵn sàng, guardian sẵn sàng không có thao tác nào đang chờ xử lý, và lựa chọn runtime đã ổn định; một chứng chỉ có thể chuyển sang trạng thái sẵn sàng trước khi quá trình chuyển giao kết thúc.

Đối với cửa sổ bảo trì owner, hãy rà soát và dừng từng stack ứng dụng bằng `stack stop <project> <stack> --keep-infrastructure --dry-run`, sau đó thực thi cùng chế độ đó với mã digest rà soát tương ứng. Thao tác này giữ lại cơ sở dữ liệu, bộ nhớ đệm, các container khác của stack, quyền sở hữu và các bản phát hành đã chọn, đồng thời vô hiệu hóa bền vững việc tiếp tục ứng dụng và chặn các lần khởi động từ watcher/khôi phục. Hãy xác nhận các tiến trình đã thoát và kiểm tra từng biên nhận trên mỗi node trước khi tắt các dịch vụ owner native. Không được thay thế bằng lệnh dừng toàn bộ stack khi kế hoạch yêu cầu hạ tầng phải tiếp tục sẵn sàng. Chỉ riêng các container được giữ lại không chứng minh được mức độ an toàn khi khôi phục ứng dụng hay schema dữ liệu; hãy thẩm định riêng từng bản phát hành chính xác và khả năng khôi phục ở tầng domain. Sau khi owner mới được xác minh, hãy khởi động tường minh các bản phát hành đã rà soát và kiểm tra tình trạng hoạt động của chúng. Một lần khởi động lại backend hoặc owner không được âm thầm hoàn tác trạng thái dừng bảo trì này.

Owner chạy trong `dev.omnitron.owner` trên macOS hoặc `omnitron-owner.service` trên Linux. Dịch vụ daemon hiện có chạy một guardian, thực thể sở hữu tất cả các thế hệ backend. Nó sử dụng cùng các hàm thay thế và khôi phục có chứng nhận như CLI. Các thao tác nâng cấp và khôi phục từ CLI được ủy quyền thông qua Unix socket riêng tư của guardian, do đó một tiến trình kế nhiệm được khởi chạy từ shell không thể thoát khỏi sự giám sát của hệ điều hành. Danh tính điều khiển riêng tư của backend đã chọn sẽ xác định thư mục gốc (home) của instance trước khi tra cứu supervisor; một public socket tùy chỉnh không bao giờ bị chuyển hướng về instance mặc định của shell gọi lệnh. Quá trình khôi phục lấy thông tin instance từ checkpoint đã xác thực hoặc nhật ký (journal) đã được chứng nhận và kiểm tra thư mục thực thi của nó. Một guardian sẽ từ chối yêu cầu nâng cấp hoặc khôi phục của instance khác. Không có endpoint HTTP công khai nào phơi bày socket này.

Một lần kiểm tra tình trạng định kỳ của guardian không đại diện cho một thao tác của người vận hành. Một lệnh có thể giữ chỗ tiếp nhận trong khi lượt kiểm tra chỉ đọc đó hoàn tất, tối đa mười giây. Lệnh thứ hai, thao tác khôi phục đang hoạt động hoặc tắt hệ thống sẽ bị từ chối. Quy trình tiếp nhận lặp lại các bước kiểm tra cô lập trước khi bắt đầu công việc. Một lệnh đã quá thời gian chờ sẽ không bao giờ được thực thi về sau, và `operationPending` bao gồm cả lệnh đã giữ chỗ đó. Phần sửa lỗi nằm ở guardian: việc chỉ thay thế backend không thể cập nhật hành vi tiếp nhận của một guardian cũ hơn.

Trước khi chấp nhận owner được quản lý, backend sẽ xác minh các PID chính của launchd/systemd native, tiến trình cha guardian của nó và, trên Linux, các cgroup tách biệt giữa owner và backend. Chỉ riêng cấu hình hoặc các cờ môi trường không thể thiết lập sự cô lập. Các điểm đầu vào (entry point) của dịch vụ xác minh artifact đã ghim trước khi import runtime. Các ứng viên backend vẫn nằm trong nhóm tiến trình của guardian; các tiến trình owner và ứng dụng nằm trong dịch vụ riêng biệt của chúng.

Nếu backend bị chết, guardian chỉ khôi phục nó từ một checkpoint đã được chứng nhận hoặc một quá trình kích hoạt bị gián đoạn đã được ghi nhận. Nếu guardian bị chết, hệ điều hành sẽ khởi động lại nó và các bước kiểm tra quyền sở hữu tương tự được áp dụng. Các lần thử khôi phục lại sử dụng cơ chế lùi thời gian có giới hạn (bounded backoff) và bảo toàn lý do khi không thể chứng minh trạng thái. Lệnh `omnitron service status` đọc dữ liệu chẩn đoán của guardian ngay cả khi backend không khả dụng; các tệp riêng tư `execution/supervisor.log`, `supervisor-state.json` và `backend-startup.log` cung cấp bằng chứng nền tảng. Một backend đang sống nhưng chưa được xác minh không bao giờ bị nhân bản hoặc bị tắt tự động.

Dịch vụ owner chủ đích không tự khởi động lại sau sự cố sập trong cùng một lần khởi động máy chủ (host boot). Một số ứng dụng kiểu cũ sử dụng các nhóm tiến trình riêng biệt, vì vậy một owner mới không thể giả định rằng toàn bộ tiến trình của phiên bản tiền nhiệm đã biến mất. Một biên nhận bền vững phân biệt giữa tắt sạch, một lần khởi động máy chủ mới và quyền sở hữu không chắc chắn. Hãy đối soát (reconcile) các tiến trình còn sót lại trước khi khôi phục owner; chỉ thay đổi biên nhận không phải là đối soát. Lệnh `omnitron down` thông thường sẽ dừng cả hai dịch vụ và các ứng dụng, còn `omnitron up` sẽ khởi động lại chúng. Các lần khởi động lại từ hệ điều hành chỉ nhắm vào backend sẽ giữ lại các ứng dụng khi có sẵn một checkpoint đã được chứng nhận.

Đối với phạm vi hệ thống (system scope), hãy chuẩn bị dưới quyền tài khoản sở hữu instance không phải root bằng `omnitron service install --scope system --prepare`, sau đó nhờ quản trị viên cài đặt các tệp unit đã rà soát tại các đường dẫn được báo cáo. Các system unit sẽ chỉ định tường minh tài khoản đó. Không chuẩn bị runtime ứng dụng bằng quyền root hoặc sao chép secret vào các chỉ thị môi trường của unit. Bản ghi giám sát riêng tư lưu giữ các giá trị môi trường runtime bắt buộc; các định nghĩa unit chỉ mang đường dẫn instance.

### Di chuyển một node Linux hiện có {#migrating-an-existing-linux-node}

Một daemon gắn kết (coupled daemon) sở hữu các tiến trình ứng dụng của chính nó. Lần chuyển đổi đầu tiên sang các dịch vụ hệ thống độc lập đòi hỏi một lần khởi động lại ứng dụng có kiểm soát. Các lần thay thế **backend** tiếp theo sẽ giữ nguyên owner, các PID ứng dụng và các ràng buộc phụ thuộc runtime. Bản thân việc thay thế owner vẫn yêu cầu một cửa sổ bảo trì.

Hãy chuẩn bị một bản sao niêm phong sử dụng tệp thực thi Node và các dependency đã cài đặt của node đó. Trước khi dừng bất cứ thứ gì, hãy xác thực các trình đọc bootstrap ứng dụng, tình trạng vận hành, quyền truy cập socket riêng tư, danh tính supervisor native và môi trường đã lưu của node. Lưu lại cấu hình cũ, các định nghĩa unit, thông tin đăng ký dự án và các bản sao lưu SQLite trực tuyến; đồng thời chuẩn bị các unit owner/backend mới cùng quy trình khôi phục (rollback) cụ thể song song với bản cài đặt đang chạy.

Việc thay thế owner cũng đòi hỏi các bước kiểm tra khôi phục ứng dụng nguội (cold recovery) theo cả hai chiều. Hãy chạy quy trình tiếp nhận phát hành thông thường đối với các bản đăng ký dự án thực tế, dữ liệu đầu vào cấu hình và các gói lưu trữ đã chọn cho cả phiên bản ứng viên lẫn phiên bản rollback. Handle khởi chạy được giữ lại của một ứng dụng đang chạy không chứng minh được rằng một owner mới có thể nạp bản phát hành của nó sau khi các đầu vào đó thay đổi. Chỉ riêng các bước kiểm tra chuyển giao backend thành công không đủ để thẩm định quá trình khôi phục đó. Hãy xử lý sai lệch khai báo (declaration drift) trước cửa sổ bảo trì; không bỏ qua bước xác minh digest trong quá trình khôi phục.

Các tiến trình con bootstrap và các pool sử dụng `cwd` đã khai báo của ứng dụng, và quay về thư mục dự án nếu không có. Các tệp bền vững thuộc về vị trí đó hoặc một thư mục dữ liệu được cấu hình tường minh, tuyệt đối không nằm trong runtime owner đã niêm phong. Hãy xác thực ranh giới này bằng các tiến trình con thực tế; một giá trị hash gói không đổi không biện minh được cho các thao tác ghi bất thường vào cây thư mục runtime đã cài đặt.

Hãy giữ nguyên tài khoản instance hiện có, thư mục gốc (home) và các ràng buộc phụ thuộc ứng dụng. Việc đổi một bản cài đặt cũ thuộc quyền sở hữu của root sang tài khoản khác là một quá trình di chuyển riêng biệt: nó có thể ảnh hưởng đến các tệp ứng dụng, thông tin xác thực và quyền truy cập container. Luồng `service install --prepare` tự động vẫn tiếp tục yêu cầu tài khoản không phải root cho các bản cài đặt hệ thống mới. Một quá trình di chuyển được quản trị viên rà soát đối với instance thuộc quyền sở hữu root hiện có phải giữ lại tường minh danh tính đó cùng các đường dẫn điều khiển riêng tư; quá trình này không cho phép tạo thêm daemon thứ hai hay dùng chung socket.

Trong cửa sổ bảo trì đã phê duyệt, hãy tắt tính năng theo dõi tệp, dừng ứng dụng một cách duyên dáng (graceful), xác minh các tiến trình của chúng đã thoát, rồi mới cho dừng hẳn daemon cũ. Bật chế độ thực thi thường trú (resident execution), chọn runtime đã niêm phong và cài đặt hai dịch vụ được giám sát độc lập. Khởi động owner trước backend. Xác nhận danh mục ứng dụng ban đầu, tình trạng vận hành, chứng chỉ khôi phục sẵn sàng, các cgroup native tách biệt và việc chuyển giao log bền vững trước khi chuyển sang node khác.

Hãy lập kế hoạch riêng cho việc khởi động tiến trình và trạng thái sẵn sàng ở tầng domain. Một bộ xử lý luồng (stream processor) có thể đã trực tuyến trong khi vẫn đang tái tạo một cửa sổ quan sát hoàn chỉnh; một kết nối khỏe mạnh hay một PID đang chạy không phải là bằng chứng cho thấy đầu ra của nó đã sử dụng được. Hãy thiết lập ngân sách thời gian chấp nhận dựa trên yêu cầu dữ liệu thực tế, độ trễ khởi động và nhịp lấy mẫu của khối lượng công việc. Ví dụ, một cửa sổ dữ liệu đầu vào năm phút có thể cần thêm trọn vẹn một phút ở vùng biên. Một ngưỡng chờ kiểm tra tình trạng chung chung bốn phút sẽ ép phải rollback không cần thiết và tạo ra khoảng trống thứ hai trong dữ liệu đầu vào đó.

Ghi lại bước kiểm tra đang chờ mới nhất, lý do và thời gian chờ đã trôi qua. Một kết nối thành công sau đó sẽ thay thế lỗi socket trước đó trong kết quả chẩn đoán; đừng báo cáo lỗi cũ đó khi trạng thái sẵn sàng của domain mới là nguyên nhân chặn thực sự. Giữ nguyên kết quả kiểm tra tình trạng ban đầu và tạm giữ các đầu ra phụ thuộc cho đến khi bước kiểm tra này đạt. Tuyệt đối không ngụy tạo tính đầy đủ, phát lại dự báo bị bỏ lỡ, hay liên tục khởi động lại một bộ thu thập (collector) đang khỏe mạnh để xóa cảnh báo cửa sổ dữ liệu. Đưa các yêu cầu sẵn sàng tương tự vào bước xác minh rollback. Nếu việc khôi phục runtime đã thành công nhưng trạng thái sẵn sàng dữ liệu vẫn đang chờ, hãy báo cáo tách biệt hai trạng thái đó và xác minh quá trình phục hồi trước khi đóng hồ sơ bảo trì.

Thao tác rollback khôi phục lại quyền sở hữu dịch vụ, cấu hình và runtime được giữ lại. Trước tiên, nó phải chứng minh rằng owner mới và các tiến trình ứng dụng của nó đã dừng hẳn. Hãy giữ lại các bản log mới được ghi, các xác nhận nhân bản (replication acknowledgment) và dữ liệu ứng dụng: không được khôi phục bản chụp (snapshot) SQLite trước thời điểm chuyển đổi đè lên chúng. Giữ lại các tệp runtime và nhật ký thực thi của lần chuyển đổi thất bại để phục vụ chẩn đoán.

Quá trình triển khai ứng dụng từ xa nhận diện một backend được quản lý đã ổn định và niêm phong thông qua runtime đã chọn, tiến trình cha guardian native và các cgroup tách biệt giữa owner và backend. Một lựa chọn lỗi thời hoặc tiến trình không khớp sẽ bị từ chối. Quy trình `fleet upgrade` gắn kết sẽ từ chối một node được giám sát độc lập trước khi dừng hoặc gán lại bất kỳ ứng dụng nào. Hãy sử dụng `fleet rollout` cho các backend được quản lý từ xa đã đăng ký và `backend upgrade <sealed-runtime>/packages/0/dist` cho supervisor cục bộ. Hãy giữ lại các gói framework vẫn đang được ứng dụng tham chiếu.

## Siêu dữ liệu checksum trên các migration hiện có {#checksum-metadata-on-existing-migrations}

Việc thêm một checksum được khai báo vào một procedural migration hiện có không làm thay đổi thao tác schema của nó. Kiểm tra tương thích dùng chung bởi quá trình chọn lạnh (cold selection) và thay thế backend chỉ chấp nhận thay đổi này khi toàn bộ tệp và thư mục migration không thay đổi và cú pháp thực thi của registry giống hệt nhau sau khi loại bỏ các thuộc tính checksum literal đó. Tên, thứ tự, các binding `up`/`down` được import và các tham chiếu SQL migration phải giữ nguyên. Các mục động, phần thân bị thay đổi, hook, câu lệnh bổ sung và việc thay thế một checksum đã được khai báo trước đó đều bị từ chối. Quá trình kiểm tra phân tích cú pháp các registry mà không import chúng hay thực thi mã migration.

Một guardian cũ hơn vẫn so sánh toàn bộ registry theo từng byte. CLI của bản ứng viên giải thích giới hạn này trước khi thực hiện drain bất kỳ thứ gì. Hãy sử dụng [quá trình chuyển đổi guardian hiện có](#updating-the-guardian) để cài đặt một guardian có `migrationChecksumMetadata: 1`, trong khi vẫn giữ lại backend đã chọn, execution owner và các tiến trình ứng dụng. Sau đó lặp lại `backend upgrade --check` và quá trình chuyển đổi backend đã được rà soát. Việc này không yêu cầu thay thế owner; các thay đổi năng lực khác của owner vẫn là một thao tác bảo trì riêng biệt.

Không có dòng lịch sử migration nào bị ghi đè hoặc tiếp nhận lại bởi kiểm tra tương thích này. Các giá trị checksum null trong lịch sử vẫn giữ nguyên trạng thái không xác định, bao gồm cả thời điểm thực thi ban đầu của chúng. Việc rollback về một registry cũ hơn có thể loại bỏ các khai báo checksum, nhưng không bao giờ xóa các checksum đã được ghi nhận khỏi cơ sở dữ liệu. Runtime cũ hơn đó có thể không xác minh được các khai báo này; không được báo cáo nó như một bằng chứng toàn vẹn mới. SQL/schema bị thay đổi vẫn yêu cầu kế hoạch schema riêng bên dưới.

## Mở rộng schema tương thích {#compatible-schema-expansion}

Thay đổi schema và thay thế backend là các thao tác tách biệt. `omnitron backend schema prepare` đọc cơ sở dữ liệu của master đang chạy và lưu một kế hoạch riêng tư; `omnitron backend schema apply` áp dụng hoặc tiếp tục kế hoạch đó dưới cùng một advisory lock của Kysera như các migration Omnitron thông thường.

Nếu launcher đang hoạt động có trước các lệnh này, hãy gọi trực tiếp bản ứng viên đã xác minh: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Chỉ riêng việc cài đặt một artifact không chọn nó hay cập nhật launcher đang chạy. Sau khi kích hoạt backend thành công, launcher ổn định sẽ sử dụng bản phát hành đã chọn.

Trước khi chuẩn bị, hãy kích hoạt một cầu nối tương thích hỗ trợ giao thức mở rộng schema 1 trong khi vẫn giữ nguyên migration registry hiện tại. Đối với các dịch vụ độc lập, hãy cập nhật guardian lên bản phát hành hiểu được các kế hoạch schema. Cả hai bước đều bảo toàn execution owner và các tiến trình ứng dụng. Một backend cũ không có giao thức tương thích sẽ bị từ chối.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Quá trình chuẩn bị cài đặt bản ứng viên đã niêm phong mà không chọn hoặc chạy nó làm backend. Từ Omnitron 0.4.13, nó sử dụng cùng cơ chế rà soát quyền sở hữu mới như quá trình chuyển giao backend: một bản sao lưu đã biết, thuộc sở hữu cục bộ có thể tiếp tục chạy trong khi cơ sở dữ liệu được kiểm tra. Việc rà soát này không hủy bản sao lưu cũng như không chứng nhận khả năng khôi phục. Việc áp dụng schema vẫn yêu cầu một chứng chỉ khôi phục ở trạng thái rảnh còn hiệu lực; không có DDL nào được cấp phép chỉ riêng từ bước chuẩn bị. Kế hoạch xác định cả hai mã băm runtime đầy đủ, instance, danh tính cơ sở dữ liệu và schema PostgreSQL thực tế, phần thân migration không đổi, registry theo thứ tự, các checksum mới chính xác, lịch sử hiện tại và owner được giữ lại. Nó không chứa mật khẩu cơ sở dữ liệu. Chỉ những migration được khai báo rõ ràng là phần mở rộng tương thích ngược trong chính sách đã rà soát của bản ứng viên mới đủ điều kiện. Chỉ một tên tệp mới là chưa đủ. Chính sách 0.4.13 được công bố bao gồm các kết quả biên nhận sao chép, lịch sử chỉ số, cluster leases và các bản ghi tiếp nhận pipeline có thể null. Mỗi bản ứng viên khai báo các phần mở rộng được hỗ trợ của mình trong `schema-expansion-policy.ts`. Việc rollback runtime giữ lại các cột bổ sung và dữ liệu của chúng. Nó không được chạy một down migration mang tính phá hủy để xóa các yêu cầu đã được rà soát hoặc lịch sử khôi phục. Hãy kiểm định runtime rollback được giữ lại đối với schema đã mở rộng và phần chiếu DTO công khai của nó.

Bước Apply xác minh lại instance đang chạy và lựa chọn hiện tại. Nó công bố bền vững biên nhận tương thích chính xác **trước khi** thực thi DDL, sau đó kiểm tra lại lịch sử trên kết nối đang giữ khóa của Kysera. Việc lấy khóa cơ sở dữ liệu bị giới hạn ở năm giây cho mỗi khóa và từng câu lệnh đơn lẻ bị giới hạn ở sáu mươi giây; một cơ sở dữ liệu bị chặn sẽ tạo ra lỗi, chứ không chờ đợi schema vô thời hạn. Sự gián đoạn của coordinator có thể để lại một kế hoạch đã được phê duyệt: hãy chạy lại cùng lệnh `apply` đó. Các phần bổ sung đã commit được nhận diện thông qua checksum đã ghi nhận của chúng và không bị chạy lại. Các thay đổi lịch sử không liên quan, sai lệch (drift), thiếu định nghĩa hoặc một cơ sở dữ liệu khác sẽ dừng thao tác.

Daemon journal hiện lưu trữ các checksum nội dung mới thông qua cột checksum có thể null của Kysera. Tên, dấu thời gian hiện có và các checksum cũ chưa biết vẫn giữ nguyên; điều này không chứng thực ngược cho mã nguồn cũ. Việc kiểm tra chỉ đọc không bao giờ tạo cột này. Trong quá trình thiết lập migration, Kysera thêm cột đó trong khi đang giữ khóa hiện có của mình. Danh tính journal và khóa đã triển khai vẫn được giữ nguyên.

Một runtime tương thích chỉ chấp nhận lịch sử migration trong tương lai khi một biên nhận riêng tư khớp với artifact bất biến của chính nó, phần thân migration gốc, danh tính cơ sở dữ liệu và mọi checksum tương lai được quan sát thấy. Điều này cũng hỗ trợ khởi động lạnh sau khi một migration đã commit nhưng coordinator bị sập trước khi đánh dấu kế hoạch hoàn tất. Các dòng tương lai không xác định hoặc không có checksum đều bị từ chối. Một runtime tương thích không thể rollback các migration mà nó không sở hữu.

Trong các bản build có chứa `d52ccdde`, cảnh báo **Linux storage degraded** bổ sung migration PostgreSQL `018_host_storage_alert` trên master và migration `002_host_storage_alert` trên các node SQLite. Trước khi mở rộng, hãy chạy một backend tương thích có thể phân biệt giữa các cảnh báo được tạo cục bộ với các sự kiện nhận từ một node đã xác thực. Omnitron xác minh writer được giữ lại và phần thân migration chính xác. Một sự kiện trước đó không thể xác định nguồn gốc vẫn nằm trong lịch sử ở trạng thái chưa xác minh. Master gắn kết schema mới với cả hai runtime đã niêm phong trong biên nhận cục bộ của mình. Một node SQLite áp dụng migration của nó khi khởi động và có thể quay lại backend tương thích đó với lịch sử cục bộ còn nguyên vẹn.
[Chẩn đoán lưu trữ máy chủ](./diagnostics.md#host-storage-health)

Để quay lại cầu nối được giữ lại, hãy sử dụng `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Schema vẫn giữ ở trạng thái đã mở rộng. Cả quá trình nâng cấp và rollback đều xác thực lại kế hoạch đã áp dụng và cơ sở dữ liệu; `--schema-plan` không phải là một tùy chọn ghi đè tương thích tổng quát. Hãy giữ lại kế hoạch, biên nhận, chỉ mục biên nhận và cả hai bản phát hành đã niêm phong miễn là vẫn cần khả năng rollback.

Từ Omnitron 0.4.13, một instance được quản lý đang dừng có thể chọn một runtime đã cài đặt bằng cùng bằng chứng đã áp dụng:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Cơ sở dữ liệu được kiểm tra thông qua môi trường được quản lý riêng tư. Tệp nhị phân rollback ban đầu vẫn được ghim cố định; một bản ứng viên đã sửa lỗi phải giữ nguyên toàn bộ cây migration của master và node thuộc mục tiêu. Phê duyệt đã công bố, danh tính cơ sở dữ liệu, thứ tự registry, các checksum và lịch sử đều được xác thực lại. Quá trình kiểm tra sử dụng các phiên PostgreSQL chỉ đọc. Không có DDL hay phê duyệt mới nào được ngụ ý. Yêu cầu dịch vụ đang dừng thông thường và quá trình rà soát hạ tầng vẫn được áp dụng. Các định dạng lưu trữ bền vững khác, chẳng hạn như một bản sao lưu chưa biết đã được rà soát, có thể độc lập cấm một backend cũ hơn ngay cả khi schema SQL của nó tương thích.

Sau một lần rollback ở tầng ứng dụng, schema bổ sung có thể đã được commit sẵn. Đối với một bản ứng viên đã sửa lỗi có **các định nghĩa migration giống hệt nhau**, hãy chuẩn bị một gắn kết mới từ kế hoạch đã áp dụng được giữ lại:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Quá trình chuẩn bị xác minh các runtime đã niêm phong ban đầu, danh tính cơ sở dữ liệu, thứ tự registry, phần thân migration, checksum và toàn bộ lịch sử thực thi. Nó giữ lại đường cơ sở ban đầu; các checksum cũ chưa biết vẫn giữ nguyên trạng thái chưa biết. Việc áp dụng gắn kết mới lấy cùng khóa migration đó và không thực hiện DDL khi phần mở rộng đã rà soát đã hoàn tất. Một kế hoạch chưa hoàn tất phải được tiếp tục trước; một migration mới, lịch sử bị thay đổi hoặc runtime rollback từ bên ngoài sẽ bị từ chối. Kế hoạch và biên nhận ban đầu vẫn có sẵn cho mục đích kiểm tra và rollback.

Quy trình làm việc này hiện bao phủ các mở rộng PostgreSQL trên master. Các chuyển đổi SQLite trên node cục bộ, các thay đổi schema mang tính phá hủy, thay đổi thứ tự và chỉnh sửa phần thân migration đã triển khai cần một đợt triển khai riêng. Không có endpoint Console công khai nào có thể thực thi kế hoạch schema hoặc artifact cục bộ.

## Cập nhật guardian {#updating-the-guardian}

`omnitron backend guardian` quản lý guardian độc lập với việc lựa chọn backend và execution owner. Đối với các user service được hỗ trợ và các Linux system service thuộc quyền root đủ điều kiện, `omnitron backend guardian prepare` lưu một kế hoạch và `omnitron backend guardian apply` áp dụng hoặc tiếp tục thực thi kế hoạch đó:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Truyền thư mục gốc runtime đã niêm phong vào `guardian prepare`, chứ không phải thư mục con `packages/0/dist` của nó. Thư mục đã biên dịch đó là đầu vào cho `backend upgrade`; trình cài đặt guardian tự phân giải các tệp của mình từ manifest của runtime. Quá trình rollback đã được rà soát sẽ sử dụng artifact đã ghi nhận của từng vai trò khi các bản phát hành này khác nhau.

Hãy sử dụng management runtime có hỗ trợ `--check`. Lệnh này đọc kế hoạch đã chuẩn bị và kiểm tra lại backend đã chọn, owner, danh mục tài nguyên, các tác vụ đang chờ xử lý, native unit và ranh giới dừng trên Linux mà không bắt đầu quá trình chuyển đổi. Kiểm tra `phase: prepared` và `checked: true` trước khi phê duyệt. Một kế hoạch đã hoàn tất sẽ trả về biên nhận trước đó của nó với `checked: false`, đây không phải là một lượt kiểm tra độ sẵn sàng mới. Bước apply sẽ thực hiện lại các kiểm tra này dưới installation lease.

Sau khi rà soát các bằng chứng hiện tại, hãy áp dụng riêng chính kế hoạch đó.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Nếu trình khởi chạy đã cài đặt có từ trước khi các lệnh này ra đời, hãy gọi trực tiếp tệp thực thi `node` của phiên bản ứng viên và `packages/0/dist/cli/omnitron.js`. Bước chuẩn bị sẽ xác minh và cài đặt management runtime đã niêm phong, ghi nhận tệp unit đang được nạp cùng danh tính owner/ứng dụng hiện tại, và lưu một kế hoạch riêng tư. Bước này không dừng các dịch vụ. Bản ghi chứa cấu hình giám sát và unit gốc để phục vụ khôi phục; không được công khai nội dung của nó.

Backend đang phục vụ cung cấp đường dẫn socket công khai của nó thông qua dịch vụ điều khiển riêng tư đã xác thực. Việc đọc cấu hình này không yêu cầu chứng chỉ khôi phục. Với `backupHandoffProtocol: 1`, kế hoạch cũng ghi nhận chính xác các lượt sao lưu thuộc quyền sở hữu cục bộ mà quá trình chuyển đổi có thể hủy. Bước chuẩn bị và `--check` chỉ kiểm tra các tác vụ này. Các thao tác khôi phục (restore), tác vụ có kết quả chưa rõ và các tác vụ chưa được xác nhận quyền sở hữu cục bộ vẫn là tác nhân chặn (blocker).

Bước apply truyền các tham chiếu đã rà soát vào quy trình bàn giao backend thông thường. Trước khi chuẩn bị, và một lần nữa đối chiếu với checkpoint đã đóng băng trước khi cho guardian cũ ngừng hoạt động, quá trình chuyển đổi sẽ xác thực lại artifact backend đã chọn và hợp đồng tiếp nhận. Một lượt thử đã kết thúc sẽ chỉ được quan sát mà không phát lại; một lượt thử đang hoạt động mới hoặc đã thay đổi sẽ yêu cầu một kế hoạch mới. Sau khi rút cạn các bản sao lưu đã được phê duyệt, backend lấy checkpoint nghiêm ngặt của mình và ghi nhận ý định kích hoạt. Chỉ khi đó Omnitron mới dừng tác vụ OS gốc của guardian, thay thế unit và cấu hình riêng tư của nó, rồi khởi động guardian mới. Bản phát hành backend hiện có được khôi phục với một controller epoch mới. Các tiến trình owner và ứng dụng vẫn nằm trong tác vụ riêng của chúng. Các yêu cầu CLI và Console tạm dừng trong khi quyền điều khiển backend được khôi phục.

Nếu phản hồi của bước chuẩn bị bị mất, kế hoạch vẫn ở trạng thái `preparing` với giá trị SHA-256 `prepareBinding` được lưu bền vững, gắn chặt ID kế hoạch, mã băm runtime, PID, phiên bản lựa chọn (selection revision), quyền cấp cho controller và các bản tóm tắt cấu hình (được xóa khi hủy bỏ). Việc tiếp tục cùng kế hoạch đó phải quan sát được controller ticket gốc và binding khớp nhau; nó không bao giờ lặp lại một bước chuẩn bị chưa được xác nhận hoặc suy đoán là thành công khi thiếu phản hồi.

Một pool có thể tái chế (recycle) worker trong khi kế hoạch đang chờ rà soát. Nếu bước kiểm tra chỉ đọc từ chối một danh mục tài nguyên đã thay đổi trước khi cho ngừng hoạt động, hãy chuẩn bị một kế hoạch mới và rà soát PID cùng bằng chứng danh mục mới của nó. Hãy giữ nguyên biên nhận cũ. Một thay đổi xảy ra sau khi quá trình chuyển đổi đã bắt đầu đòi hỏi phải kiểm tra pha gốc và checkpoint của nó.

Kế hoạch có thể tiếp tục lại được: chạy lại cùng lệnh `apply` sau khi coordinator bị gián đoạn. Lệnh này sẽ từ chối nếu unit bị thay đổi, owner khác đi, danh mục ứng dụng thay đổi hoặc có một kích hoạt xung đột. Một kế hoạch đã hoàn tất sẽ trả về biên nhận gốc của nó mà không khởi động thêm tiến trình nào khác; dùng `omnitron backend status` để xem trạng thái hiện tại. Để quay lại một guardian trước đó, hãy chuẩn bị một kế hoạch mới cho runtime đã niêm phong được giữ lại của nó. Không có quá trình di trú cơ sở dữ liệu nào được thực hiện, và các kiểm tra tương thích cho backend ứng viên vẫn có hiệu lực.

Việc thay thế guardian hỗ trợ các dịch vụ launchd/systemd cấp người dùng và các dịch vụ hệ thống Linux thuộc quyền root có unit đã được nạp và có thể dừng độc lập. Đối với phạm vi hệ thống, bước chuẩn bị sẽ kiểm tra unit đã cài đặt, tệp thực thi của nó, cơ chế lan truyền lệnh dừng, các hook và các drop-in. Bước apply kiểm tra lại các thuộc tính này và giữ nguyên tài khoản, biến môi trường và thư mục làm việc của unit. Hãy chuẩn bị và rà soát một kế hoạch guardian riêng cho các bản cài đặt có từ trước cơ chế bàn giao cụm có rào chắn (fenced fleet handoff). Việc cập nhật runtime của execution owner vẫn yêu cầu một cửa sổ bảo trì ứng dụng.

Trên Linux, toàn bộ cgroup của guardian chỉ được phép chứa guardian và backend đã ghi nhận, không có tiến trình con cháu nào đang chiếm giữ. Một thông báo từ chối sẽ báo cáo nhóm tương đối và các PID kỳ vọng/quan sát được tách biệt với trạng thái nhóm bị đóng băng hoặc mơ hồ. Một lượt kiểm tra sức khỏe có thể tạm thời khởi chạy một tiến trình khác trong nhóm gốc. Trong bước chuẩn bị, Omnitron có thể chờ tối đa 1,5 giây giữa các lượt kiểm tra đầy đủ khi cả hai tiến trình gốc đều có mặt. Nó xác minh cùng vòng đời tiến trình và chỉ chấp nhận kế hoạch sau khi tiến trình phụ kia rời đi. Nếu việc từ chối vẫn tiếp diễn, hãy kiểm tra các PID được báo cáo. Một tiến trình bị thiếu, một nhánh con cháu đang bị chiếm giữ hoặc một trạng thái nhóm mơ hồ sẽ làm bước kiểm tra thất bại. Bước rà soát và bước apply kiểm tra phạm vi hiện tại ngay lập tức, bao gồm cả kiểm tra trước khi dừng unit.

Kernel định nghĩa `cgroup.procs` là một tập hợp tiến trình không có thứ tự và có thể lặp lại một PID trong lúc đọc. Trình đọc sẽ chuẩn hóa thứ tự và các mục lặp lại trong khi vẫn giữ nguyên việc từ chối nghiêm ngặt đối với các tiến trình thừa hoặc thiếu. Vòng đời tiến trình, danh tính tệp thực thi và tư cách thành viên cgroup được kiểm tra độc lập hai lần; việc chuẩn hóa không miễn trừ các kiểm tra đó. Xem [giao diện cgroup v2 của Linux](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Trình theo dõi checkpoint khôi phục thử lại một snapshot đang bận một lần sau 250 ms. Điều này giúp tránh lấy mẫu lặp đi lặp lại một đợt rút cạn chỉ số ngắn tại cùng một pha của chu kỳ năm giây dùng chung. Một owner đang bận không bao giờ được chứng nhận: thế hệ controller, các tác vụ đang thực thi và phiên bản quyền sở hữu vẫn phải khớp nhau. Trạng thái bận kéo dài sẽ vẫn ở mức `pending`, và việc dừng trình theo dõi sẽ hủy lần thử lại đã lên lịch.

## Ranh giới tắt owner {#owner-shutdown-boundaries}

Cập nhật owner là một tác vụ bảo trì tách biệt với bàn giao backend. Hãy rút cạn các ứng dụng thông qua dịch vụ điều khiển riêng tư của owner, xác minh các PID của chúng đã thoát, yêu cầu tắt owner một cách êm đẹp (graceful shutdown), và chờ biên nhận sạch được lưu bền vững trước khi gỡ nạp hoặc thay thế dịch vụ gốc. Hết thời gian chờ đồng nghĩa với chuyển đổi thất bại; không được khởi động thêm owner thứ hai hoặc tiếp tục sang máy chủ kế tiếp.

Các systemd owner unit mới sử dụng `SendSIGKILL=no` trong khi vẫn giữ lại cgroup của chúng và `Restart=no`. Thời gian chờ dừng bị hết sẽ để lại các tiến trình chưa được giải quyết cho việc khôi phục tường minh; nó không cho phép buộc kết thúc (forced kill). Các unit đã cài đặt trước đó giữ nguyên thiết lập cũ cho đến khi có một đợt cập nhật unit đã được rà soát. launchd vẫn giữ thời gian chờ hữu hạn của OS: hãy hoàn tất việc tắt êm đẹp riêng tư trước khi gỡ nạp tác vụ của nó, thay vì đặt thời gian chờ tắt hệ thống vô hạn.

Owner ghi log các giai đoạn tắt (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Lỗi khi dừng ứng dụng không làm bỏ qua nỗ lực chấm dứt trình quản lý tiến trình cuối cùng. Bất kỳ bước dừng ứng dụng, rút cạn trình quản lý, chấm dứt hay lưu trữ bền vững nào thất bại đều ngăn việc tạo biên nhận sạch; các lần gọi tắt lặp lại sẽ giữ nguyên kết quả thất bại đó. Vòng đời PID gốc và các nhóm tiến trình trống vẫn phải được xác minh độc lập. Lệnh công khai `stopAll` của ứng dụng giữ cho trình quản lý vẫn dùng được; chỉ có owner/vòng đời mới thực hiện việc tắt kết thúc (terminal shutdown) của nó. Hãy bảo toàn biên nhận không sạch và native journal. Việc khôi phục đòi hỏi bằng chứng về vòng đời owner đã ghi nhận, danh mục ứng dụng đã dừng và các nhóm tiến trình OS trống; việc chỉ thay đổi biên nhận không bao giờ là bằng chứng. Hãy giữ lại bằng chứng đó cùng biên nhận gốc khi ghi nhận một lần đối soát tường minh.

Cơ chế đối soát sự cố tường minh hỗ trợ launchd trên macOS và các systemd system service trên Linux. CLI niêm phong quan sát gốc trước khi thực hiện một đợt rút cạn được phê duyệt riêng, sau đó xác minh lại một lần nữa trước khi cấp xác nhận dùng một lần. Bước chuẩn bị yêu cầu chứng minh toàn bộ các danh tính owner trước đó đã ghi nhận đều không còn tồn tại và không có socket owner nào đang hoạt động. Một backend/guardian còn sống sót và socket của nó vẫn nằm trong danh mục đã niêm phong; chúng không ngăn cản việc chuẩn bị một kế hoạch có thể rà soát. Chúng phải được dừng lại, cùng với tất cả các tiến trình và socket ứng dụng đã ghi nhận, trước khi xác nhận. Bước chuẩn bị không bao giờ cho phép rút cạn hoặc khởi động một owner mới. Owner thay thế kiểm tra cùng bằng chứng đó dưới một khóa kernel có bộ mô tả được kế thừa (`lockf` trên macOS, `flock` trên Linux). Khi tiến trình phụ trợ thoát, khóa vẫn được giữ bởi Node; khi tiến trình chết, khóa sẽ tự giải phóng mà không cần xóa tệp khóa cũ. Biên nhận không sạch ban đầu vẫn được giữ nguyên vẹn, và một bản ghi tiêu thụ bền vững giúp ngăn chặn việc phát lại qua các lần công bố xác nhận bị gián đoạn.

Bằng chứng trên macOS gắn kết miền launchd và boot-session UUID, danh tính thời điểm khởi sinh PID, các tiến trình con cháu quan sát được, các nhóm tiến trình còn giữ lại và các Unix socket trong thư mục thực thi. Bằng chứng này bao gồm cả các worker không phải Node. Các hàng rào máy chủ và vòng đời tiến trình dùng chung `kern.bootsessionuuid` ổn định; chuỗi văn bản `kern.boottime` cũ bị thay đổi không bao giờ là bằng chứng của một lần khởi động lại. Một biên nhận cũ chưa sạch được bảo toàn và chỉ có thể gắn với UUID hiện tại thông qua đối soát niêm phong tường minh. Các biên nhận tắt máy cũ sạch vẫn hợp lệ cho quá trình khởi động thông thường; quá trình ghép log vẫn giữ lại các trình ghi cũ đang chạy không thể so sánh được. Thời điểm khởi sinh tiến trình được thu thập theo UTC thông qua một hợp đồng danh tính dùng chung cho khôi phục log, bằng chứng owner gốc và điều phối triển khai. Một danh tính theo giờ địa phương cũ vẫn mang tính mơ hồ khi PID của nó còn sống; việc thay đổi múi giờ của trình quan sát không thể chứng minh tiến trình đã chết hoặc giải phóng một hàng rào cập nhật. Các kế hoạch khôi phục macOS mới sử dụng giao thức 2, nên các công cụ khôi phục cũ hơn sẽ từ chối chúng thay vì hiểu sai danh tính UTC. Hãy dùng công cụ khôi phục và owner hiện tại cho kế hoạch như vậy; một owner cũ đòi hỏi quy trình khôi phục tương thích được rà soát riêng. Các rollout journal giữ lại một trường khởi sinh cũ mang giá trị null bên cạnh vòng đời chuẩn tắc để các backend cũ hơn giữ lại một trình ghi đang chạy một cách thận trọng trong lúc rollback. Khác với cgroup trên Linux, các nhóm tiến trình không thể phát hiện một tiến trình chưa được ghi nhận đã tách ra và đổi tiến trình cha (reparent) trước thời điểm quan sát. Hãy cung cấp đầy đủ nhóm đã ghi nhận và kiểm toán độc lập quá trình rút cạn; các quan sát gốc không đầy đủ sẽ làm từ chối khôi phục. Quá trình khôi phục không bao giờ gửi tín hiệu tới tiến trình hoặc tiếp nhận các handle của chúng. Xem [quy trình khôi phục qua CLI](./cli.md#recover-after-an-execution-owner-crash).

## Thay đổi định tuyến log của owner {#changing-owner-log-routing}

Một launchd unit được tạo bởi Omnitron hiện tại sẽ giữ lại stdout có cấu trúc cùng với stderr; systemd sử dụng native journal. Xem [journal của owner và supervisor](./observability.md#owner-and-supervisor-journals) để biết đường dẫn và ranh giới lưu giữ. Các launchd unit được tạo trước đây có thể vẫn chứa `StandardOutPath=/dev/null`.

Đối với một điều chỉnh chỉ liên quan đến ghi log, hãy giữ nguyên chính xác owner runtime, tệp thực thi Node, các tham số, môi trường và chính sách khởi động lại. Sao lưu unit đã cài đặt và chỉ thay đổi đích stdout của nó. Chuẩn bị sẵn bước rollback trước khi gỡ nạp tác vụ: việc chỉ thay đổi tệp plist trên đĩa không sửa được stdout của owner đang chạy. Dừng backend và owner một cách êm đẹp, xác minh biên nhận tắt sạch của owner, nạp lại tác vụ đã chỉnh sửa, sau đó khôi phục backend và chính xác danh mục ứng dụng. Xác nhận các bản ghi JSON mới và stderr đã đến được đích. Nếu quá trình khởi động hoặc sức khỏe ứng dụng thất bại, hãy dừng các tác vụ ứng viên một cách êm đẹp và nạp lại unit đã lưu với cùng runtime đã ghim. Bảo toàn cơ sở dữ liệu và dữ liệu thử nghiệm; không khôi phục một snapshot cơ sở dữ liệu cũ đè lên các dữ liệu mới ghi. Một lần tắt owner không chắc chắn đòi hỏi phải đối soát, chứ không tự động khởi động một owner thứ hai.

## Các client RPC tồn tại lâu dài {#long-lived-rpc-clients}

Backend cũng kết nối lại với execution owner thường trú sau khi một private socket bị ngắt. Mỗi kết nối đều kiểm tra lại quyền sở hữu và quyền truy cập của socket, sau đó xác minh danh tính owner trước khi gửi các con trỏ sự kiện được giữ lại, xác nhận (acknowledgment) hoặc các thay đổi trạng thái (mutation). Một owner khác không bao giờ được tiếp nhận tự động. Việc thăm dò quan sát (observation polling) sử dụng transport riêng với thời hạn yêu cầu là bốn giây; một yêu cầu giám sát chậm không thể tích tụ các lần thăm dò bị bỏ dở hoặc làm gián đoạn một thao tác ứng dụng chạy dài. Lỗi xác nhận phát sinh một chẩn đoán riêng biệt với lỗi quan sát. Cả hai đều được giải quyết sau khi thao tác tương ứng thành công.

Các yêu cầu quan sát đồng thời dùng chung một thao tác đang chờ xử lý. Việc kích hoạt phát lại (replay) sẽ chờ thao tác đó, bao gồm cả lưu trữ bền vững và xác nhận, thay vì trả về sớm chỉ vì một lần thăm dò định kỳ đang chạy. Việc ghi hoặc xác nhận thất bại vẫn để lại các bản ghi trong journal của owner và phát sinh chẩn đoán phân phối (delivery diagnostic); chỉ riêng việc hoàn tất quan sát không phải là bằng chứng về việc phân phối bền vững.

Các client được trả về bởi `createDaemonClient()` và fleet TCP client sẽ kết nối lại ở lần gọi tiếp theo sau khi backend ngắt kết nối. Các service handle lấy được qua `client.service(name)` vẫn tiếp tục dùng được: mỗi lần gọi sẽ phân giải dịch vụ trên kết nối hiện tại. Netron vẫn đảm nhận việc khám phá dịch vụ, tuần tự hóa, thuộc tính từ xa và truyền tải stream.

Các lời gọi `Netron.connect(address)` lặp lại hoặc đồng thời sẽ dùng chung một peer bền vững trên instance đó. Một lần thay thế tường minh sẽ hủy bỏ lịch kết nối lại đã lỗi thời. Các principal riêng biệt hoặc các kết nối được sở hữu độc lập đòi hỏi các instance Netron riêng biệt với ID duy nhất.

Quá trình bắt tay của binary transport có thời gian sống giới hạn. Việc ngắt kết nối sẽ từ chối ngay lập tức một kết nối chưa hoàn tất; việc dừng Netron sẽ hủy các quá trình bắt tay đang chờ và các bộ đếm thời gian kết nối lại. Một tín hiệu ngắt kết nối đến muộn từ kết nối trước không thể xóa bỏ peer thay thế có cùng danh tính.

Một lời gọi đã được gửi đi khi kết nối gặp sự cố sẽ bị từ chối ngay lập tức với `TransportLostError`, bao gồm cả `pendingPacketId` của nó. Đây là một kết quả không xác định, không phải lỗi hết thời gian chờ yêu cầu (request timeout). **Nó không bao giờ được phát lại tự động:** việc thiếu phản hồi không chứng minh rằng một thay đổi trạng thái (mutation) chưa được ghi nhận (commit). Hãy kiểm tra operation ID hoặc trạng thái hiện tại trước khi quyết định có gửi lại hay không. Các live stream và tham chiếu thuộc sở hữu của kết nối cũ phải được consumer mở lại.

Trong một lần chuyển giao có trật tự, các yêu cầu và tác vụ mới nhận được phản hồi từ chối tường minh `SHUTTING_DOWN` trong khi các công việc đã tiếp nhận được xử lý nốt (drain). Một lần ngắt kết nối cưỡng bức vẫn có thể khiến phản hồi không khả dụng. Việc phân phối log và metric đã lưu trữ là một giao thức riêng: các journal/outbox giữ lại ID gốc cho đến khi một lần commit cơ sở dữ liệu được xác nhận, nhờ đó các xác nhận bị mất có thể được phát lại an toàn. Xem [thu thập, lưu trữ bền vững và phát lại](./observability.md#capture-persistence-and-replay). Các lời gọi RPC thông thường, live stream và các trình xử lý sự kiện tùy ý không tự động có được khả năng phân phối bền vững từ việc kết nối lại transport.

Hãy cập nhật các consumer chạy dài sang client này trước khi dựa vào tính năng thay thế backend. Việc cập nhật backend không thể thay thế mã client đã được nạp trong một tiến trình khác; các consumer cũ hơn còn giữ một raw service proxy cần được khởi động lại có kiểm soát riêng với dependency đã cập nhật. Hãy ghim dependency đó độc lập với backend, đặc biệt đối với các ứng dụng có đăng ký kiểm tra tính toàn vẹn runtime.

## Thăm dò socket ngắn hạn {#short-lived-socket-probes}

Titan PM kiểm tra các tệp Unix socket cũ trước khi xem xét xóa bỏ. Một kết nối còn hoạt động sẽ được giữ mở cho đến khi nhận được lời chào (greeting) đầu tiên từ server, EOF hoặc hết thời hạn giới hạn 250 ms; chỉ khi có lỗi `ECONNREFUSED` tường minh trên một đường dẫn cũ không có chủ sở hữu mới cho phép xóa bỏ. Điều này tránh việc đóng kết nối ngay lập tức trước khi một ứng dụng được giữ lại kịp gửi lời chào của nó trong quá trình khởi động backend.

Netron cũng hủy lời chào chưa được gửi khi kết nối đóng lại và theo dõi kết quả ghi. Một lần đóng kết nối dự kiến trước khi bắt tay là một sự kiện debug; một lỗi ghi trên kết nối đang mở là một lỗi kèm theo `connectionId`, transport và `phase: handshake`. Không được chặn toàn bộ lỗi ghi của transport: một RPC ứng dụng bị lỗi đòi hỏi đánh giá phân phối riêng.

## Thao tác bị gián đoạn {#interrupted-operation}

Kiểm tra lỗi của lệnh ban đầu và thư mục thực thi riêng tư trước khi thực hiện hành động. Không bao giờ in hoặc công bố nội dung checkpoint: chúng chứa cấu hình đã phân giải và các biến môi trường.

| Trạng thái | Hành động |
| --- | --- |
| Cần kiểm tra trạng thái chỉ đọc khi public RPC ngừng hoạt động | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` báo cáo pha (phase), `previousAdoptionChecked` và `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` hoặc `unconfirmed`) mà không làm thay đổi trạng thái |
| Đã chuẩn bị, backend gốc chưa rút lui | `omnitron backend abort /absolute/private/handoff-ID.json` khôi phục hoạt động của nó |
| Backend đã rút lui hoặc bản ứng viên thất bại; không có backend nào còn sống | `omnitron backend recover /absolute/private/handoff-ID.json` khôi phục artifact trước đó với một epoch mới |
| Bản kế nhiệm đã sẵn sàng, nhưng việc công bố lựa chọn bị gián đoạn | `backend recover` xác thực artifact, owner, epoch và danh mục (inventory) của nó, sau đó xác nhận tiến trình hiện có đó |
| Trạng thái giữ `prepared` của người dùng macOS được quản lý sau khi nguồn được khôi phục đã công bố `ready` và thoát | `omnitron --json backend recover --certified-source --check`, sau đó chạy `--review <sha256>` để lưu trữ trạng thái giữ chưa được xác nhận và cấp phép tiếp tục cùng bản phát hành |
| Backend marker thuộc về một tiến trình đang sống không liên quan hoặc backend đang hoạt động ban đầu | Quá trình khôi phục từ chối tiếp quản; hãy kiểm tra nó hoặc hủy bỏ một quá trình chuẩn bị chưa rút lui |
| Owner đã chết, danh mục thay đổi hoặc checkpoint đã cũ | Quá trình khôi phục tự động bị từ chối; hãy đối chiếu trạng thái ứng dụng thực tế trước khi lên kế hoạch bảo trì |
| Trạng thái commit của journal không chắc chắn | Quá trình khôi phục đọc durable grant trước khi chuẩn bị một epoch khác |

Các checkpoint khôi phục mô tả một lần thay thế cụ thể, không phải bản sao lưu được cập nhật liên tục của trạng thái dự án. Không được phát lại chúng sau khi có các thay đổi cấu hình hoặc ứng dụng không liên quan.

Đối với các bản cài đặt người dùng macOS được quản lý nơi backend trước đó đã thoát trong khi owner vẫn ở trạng thái `prepared`, việc khôi phục nguồn đã chuẩn bị (prepared-source recovery) yêu cầu một guardian thay thế công bố `preparedSourceRecoveryProtocol: 1`. Việc thay thế guardian xác minh cả PID đã thoát lẫn giám sát launchd đã dỡ bỏ (unloaded) giữa `bootout` và `bootstrap`, đồng thời ghi nhận `started` trước `bootstrap` để việc tiếp tục một bước bị gián đoạn không bao giờ phát đi các lệnh gọi `bootout` hoặc `bootstrap` trùng lặp. Dưới một trạng thái giữ bền vững (durable hold), guardian chỉ hủy đúng ticket gốc chưa được commit và yêu cầu một ticket thay thế với `controllerId` đã được lưu bền vững của nó thay vì thử lại một xác nhận bị mất.

Khi xác minh hạ tầng đã khôi phục trên một lần chuyển giao `preparedSource`, một đầu dò kiểm tra sức khỏe Docker bị treo do hết thời gian chờ (`exitCode: -1`) chỉ có thể được thay thế bởi một đầu dò đạt chuẩn sau đó (`exitCode: 0`) khi và chỉ khi có cùng container ID, `startedAt`, trạng thái running/healthy và dấu thời gian tăng tiến nghiêm ngặt. `omnitron backend installation --recovery` tách biệt các kiểm tra môi trường khỏi các kiểm tra trình ghi (writer check) và báo cáo chính xác các danh mục `stateMismatch` (`readiness`, `probe-identity`, `probe-time`, `state` hoặc `missing`). Trong quá trình tiếp tục `--certified-source`, việc xoay vòng worker pool chỉ được phép khi thành phần ứng dụng, các generation, các watch và số lượng worker khớp nhau và việc tiếp nhận hạ tầng native được xác minh lại.

## Chẩn đoán và truy cập {#diagnostics-and-access}

`omnitron status --json` bao gồm `execution`; `omnitron backend status --json` báo cáo PID/danh tính của owner, epoch của controller, pha (phase), tuổi quan sát (observation age) và các yếu tố chặn (blocker). Việc thiếu kết nối tới owner khiến trạng thái ứng dụng trở nên không xác định. Backend không suy luận rằng các ứng dụng đã dừng từ một lỗi kênh điều khiển. `execution.connection` báo cáo `connected`, `unavailable` hoặc `owner-changed`, dấu thời gian quan sát thành công gần nhất và một lỗi cụ thể. Một quan sát cũ hơn năm giây sẽ được coi là không khả dụng ngay cả trước khi một yêu cầu thất bại trả về. `omnitron backend status` sử dụng endpoint trạng thái điều khiển độc lập nếu không thể đọc danh mục ứng dụng. Console Settings → General hiển thị cùng thông tin kết nối đó và PID của guardian giám sát độc lập; thanh trạng thái của nó gắn nhãn số lượng ứng dụng được giữ lại là cũ (stale) và kiểm tra khả năng kết nối tới backend một cách độc lập.

Khi cả owner và backend đều chứa `df0cf685`, các lần thăm dò trạng thái định kỳ và kiểm tra chuyển giao sẽ trao đổi danh tính tiến trình, tình trạng sức khỏe và con trỏ sự kiện. Yêu cầu lấy đầu ra gần đây của một ứng dụng sẽ đọc phần đuôi (tail) của nó theo yêu cầu. Trong quá trình nâng cấp cuốn chiếu (rolling upgrade), một peer cũ hơn tiếp tục sử dụng toàn bộ danh mục. Lệnh `omnitron logs` thông thường vẫn đọc các bản ghi đã thu thập, bao gồm cả lịch sử được giữ lại.

Bộ đệm quan sát trực tiếp có giới hạn của owner giữ lại 10.000 sự kiện. Nó không phải là kho lưu trữ log bền vững. Các cặp owner/backend đã được cập nhật sẽ thu thập đầy đủ bản ghi ứng dụng trong một journal SQLite riêng tư, sau đó chỉ xác nhận ID và nội dung chính xác sau khi đã commit vào cơ sở dữ liệu và chiếu ra tệp (file projection). `capture: legacy-owner` xác định đường dẫn không bền vững cũ hơn, nơi các thông điệp log trực tiếp có thể bị cắt ngắn còn 4.096 ký tự; việc chỉ cập nhật mỗi backend không thể khắc phục điều này. Các quan sát trực tiếp chưa được xác nhận có thể phát lại sau khi thay thế, và tình trạng tràn bộ đệm vẫn là một chẩn đoán hiển thị rõ ràng. Hãy sử dụng [trạng thái tiếp nhận](./observability.md#interpreting-diagnostics) và các biên nhận sao chép (replication receipt) để đánh giá việc phân phối bền vững độc lập với bộ đệm trực tiếp.

Các vai trò người xem (viewer), người vận hành (operator) và quản trị viên (administrator) là con người, cộng với danh tính mesh observer tường minh, có thể đọc trạng thái backend. Việc kích hoạt artifact yêu cầu Unix socket của quản trị viên cục bộ. Các quản trị viên qua HTTP không thể lấy được địa chỉ điều khiển riêng tư đó. Netron thực thi chính sách phương thức đối với danh tính của bên gọi. CLI cục bộ sử dụng danh tính quản trị viên được hệ điều hành cấp quyền trên Unix socket. Console sử dụng tài khoản đã đăng nhập trên HTTP và WebSocket. Các đường dẫn artifact thực thi chỉ được chấp nhận thông qua giao diện quản trị cục bộ.

Cấu trúc liên kết (topology) ứng dụng cục bộ nằm lại trong owner. Các transport công khai của backend tự động kết nối lại xuyên suốt quá trình cập nhật. Các consumer bên ngoài trực tiếp sử dụng dịch vụ ứng dụng được phơi bày trên Netron transport trước đây của daemon sẽ không được tự động chuyển tiếp tới owner; hãy kiểm chứng các tích hợp đó trước khi bật thực thi thường trú.

`OMNITRON_HOME=/absolute/instance` chọn một thư mục trạng thái daemon cô lập cho các bài kiểm thử hoặc một instance được cấu hình riêng biệt. Các container Console có tên và nhãn sở hữu riêng cho từng instance; instance mặc định vẫn giữ `omnitron-nginx`. Một container cũ phải chứng minh quyền sở hữu thông qua điểm gắn kết (mount) cấu hình của nó trước khi có thể bị thay thế hoặc dừng lại. Việc tắt một instance không bật Console sẽ không bao giờ xóa một container Console. Đường dẫn ứng dụng và hạ tầng stack không được ánh xạ lại; vẫn cần các listener và cấu hình hạ tầng riêng biệt. Không được thay đổi biến `HOME` của shell để cô lập một daemon.

## Nâng cấp cụm backend được quản lý {#upgrade-a-fleet-of-managed-backends}

Một controller độc lập có thể phân phối và kích hoạt một backend Omnitron trên tối đa 128 máy chủ Linux từ xa đã đăng ký với cơ chế giám sát systemd độc lập. Tất cả các máy đích phải có khóa máy chủ SSH (SSH host key) đã được ghim, một execution owner khỏe mạnh và một guardian công bố `kernelHandoff@1`. Controller cập nhật các máy chủ theo thứ tự đã yêu cầu và xác minh từng lần chuyển giao trước khi liên hệ với máy chủ tiếp theo để kích hoạt. Các tiến trình ứng dụng vẫn ở lại với owner hiện có của chúng.

Quá trình lập kế hoạch cho cụm chạy lệnh `backend upgrade --check` thông thường của bản ứng viên trên từng nút. Do đó, CLI, Console và quá trình nâng cấp cục bộ sử dụng cùng các hợp đồng owner, phạm vi cơ sở dữ liệu đã chứng thực và các quy tắc tương thích migration. Một worker độc lập kiểm tra registry SQLite của nó; một controller hoặc worker đã tham gia cũng kiểm tra registry PostgreSQL. Metadata checksum tương thích đòi hỏi một guardian có thể xác minh được nó. Các thay đổi schema thực tế vẫn yêu cầu quy trình chuyển đổi cơ sở dữ liệu riêng biệt; việc triển khai theo cụm không áp dụng các migration hay vượt qua sự từ chối của guardian. Supervisor xác thực lại danh tính bản ứng viên và danh tính đang chạy khi áp dụng kế hoạch đã được xem xét.

Đối với guardian cũ hơn, hãy kiểm định quá trình chuyển đổi của nó trên Linux gốc trước khoảng thời gian bảo trì. Chạy fixture của kho mã nguồn trên một máy chủ gốc cô lập hoặc sử dụng workflow **Qualify a managed backend handoff** với đầy đủ các commit đang phục vụ và bản ứng viên cùng phiên bản Node đích chính xác. Việc xuất bản lên GitHub và npm không bắt buộc để kiểm định từ các nguồn cục bộ đã xác minh. Kết quả phải xác định chính xác các artifact và vai trò runtime đang được kiểm thử; một bài kiểm thử chỉ dùng container không đủ điều kiện kiểm định cơ chế giám sát dịch vụ gốc. Bài kiểm thử khởi chạy một ứng dụng, thay thế guardian, xác minh danh tính owner và thực hiện cập nhật cũng như khôi phục backend trong khi kiểm tra các yêu cầu và nhật ký ứng dụng.
Kịch bản gốc đầy đủ nâng cấp guardian trước, sau đó xác minh việc thay thế và khôi phục backend dưới guardian đó, khôi phục sau sự cố, và khôi phục guardian khi coordinator bị gián đoạn. Kịch bản `--backend-only` riêng biệt chủ đích giữ lại guardian ban đầu và chỉ kiểm định thao tác hẹp hơn đó.

Cùng fixture gốc đó cũng kiểm định việc thay thế execution-owner bằng `--owner-roundtrip`. Nó xác minh rằng phạm vi đã xem xét chỉ chứa đúng ứng dụng bộ đếm riêng tư của nó và không có container thuộc quyền sở hữu nào, sau đó sử dụng thao tác dừng stack gắn với digest thông thường. Thao tác tương tự hoạt động với backend cũ được giữ lại và bản ứng viên; fixture này không kiểm định phần mở rộng giữ lại hạ tầng riêng biệt. Nó xác nhận owner cũ tắt sạch sẽ, chọn bản ứng viên thông qua CLI công khai, và khởi động lại các dịch vụ hệ điều hành kiểm thử duy nhất. Stack phải giữ nguyên trạng thái dừng cho đến khi có lệnh khởi động tường minh. Fixture lặp lại trình tự này cho quá trình khôi phục, so sánh chính xác nhật ký migration hiện có, và kiểm tra rằng mọi tiến trình kiểm thử được ghi nhận đều đã thoát. Nhật ký của producer được so sánh với các dòng log SQLite bền vững qua cả hai lần thay đổi owner: dấu thời gian và văn bản nhiều dòng phải khớp nhau, không bị mất hay trùng lặp. Mỗi dịch vụ owner/guardian Linux riêng tư được giới hạn ở mức 2 GiB bộ nhớ, một CPU và 128 tác vụ, bao gồm cả các tiến trình con cháu của nó.
Kịch bản này đòi hỏi phải tạm dừng ứng dụng trong một bản cài đặt thực tế; việc chuyển giao backend thành công không đồng nghĩa với việc thay thế owner đã đạt chuẩn kiểm định.

Execution owner, guardian và backend đang phục vụ có thể sử dụng ba runtime khác nhau. Hãy quan sát độc lập từng vai trò và kiểm định tổ hợp chính xác bằng `--initial-guardian` và `--initial-backend`; cả hai đều mặc định dùng artifact của owner nếu bị lược bỏ. Quá trình khôi phục sẽ đưa từng vai trò về bản gốc. Ví dụ, từ thư mục gốc của kho mã nguồn:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Để kiểm thử một stack phát triển và một bản phát hành ứng dụng đã được ghim qua cùng quy trình thay thế owner, hãy thêm `--application-sdk <installed-package>` và `--application-sdk-commit <full-sha>` vào lệnh. Lấy mã SHA từ bản phát hành ứng dụng đã được xem xét. Trước khi tạo các dịch vụ, fixture xác minh tên gói đã cài đặt, dấu bản dựng sạch và commit. Kết quả ghi nhận commit của framework ứng dụng cùng với commit và mã băm artifact của execution owner. Điều này hỗ trợ việc phát hành SDK ứng dụng độc lập với controller.

Hãy sử dụng các artifact dùng một lần đã được niêm phong, được dựng cho máy chủ và đúng phiên bản Node của nó. Fixture sử dụng dữ liệu ứng dụng riêng tư và các job launchd/systemd duy nhất. Linux yêu cầu quyền tạo các dịch vụ hệ thống cô lập của mình. Quy trình kiểm định gốc trên GitHub bao gồm việc thay thế và khôi phục owner với phiên bản trước đó và bản ứng viên đã chọn; một owner đang phục vụ có phiên bản tách biệt vẫn cần được kiểm tra tổ hợp vai trò chính xác trước khi kích hoạt.

Đối với dự án cần một controller MASTER, hãy sử dụng cùng fixture đó với `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Đây là một chế độ tách biệt với `--owner-roundtrip` và `--backend-only`. Tệp JSON phải thuộc quyền sở hữu hợp lệ, là tệp thông thường, có quyền 0600 và chứa các giá trị `port` và `httpPort` tường minh. Hãy chuẩn bị một cơ sở dữ liệu PostgreSQL loopback riêng biệt và truyền URL của nó qua `OMNITRON_DATABASE_URL`. Kịch bản này xuất `managedMasterScenario(context)`, sử dụng `context.createClient()` cho các dịch vụ công khai, đăng ký các PID con của nó bằng `context.track(...)`, và chỉ trả về `{ success: true }` sau khi các kiểm chứng của nó đạt yêu cầu. Fixture dùng chung quản lý vòng đời và việc dọn dẹp owner/guardian gốc; kịch bản không được khởi chạy thêm một daemon ẩn danh khác hay nhân bản các migration. Các fixture cơ sở dữ liệu/kho lưu trữ bên ngoài vẫn thuộc trách nhiệm của bên gọi. Một biến `DOCKER_HOST` Unix tường minh sẽ được chuyển tiếp tới runtime gốc sau khi đã xóa các bộ chọn Docker context/TLS xung đột.

Các tệp unit hệ điều hành của fixture được tạo độc quyền và theo dõi theo danh tính, nội dung và quyền truy cập. Một kế hoạch guardian đã kiểm tra chỉ cấp quyền thay thế chính xác cho bản thân nó; quá trình dọn dẹp sẽ từ chối một tệp đã bị tráo đổi. Điều này bảo vệ các dịch vụ không liên quan ngay cả khi quá trình thiết lập hoặc chuyển đổi bị gián đoạn. Đây là các công cụ kiểm định cô lập, không phải một lộ trình kích hoạt thay thế trên môi trường sản xuất.

Một lần thăm dò tính khả dụng thất bại sẽ ghi lại pha chuyển đổi, kết quả và thời lượng riêng biệt của HTTP và owner-RPC, danh tính tiến trình trả về, cùng độ trễ vòng lặp sự kiện (event-loop delay) của bộ quan sát. Hãy kiểm tra `availability-probe-failed` trong kết quả đầu ra của lần chạy và `probe-failures.jsonl` trong thư mục fixture được giữ lại. Ứng dụng cũng báo cáo các thao tác ghi chậm đối với bằng chứng nhật ký kỳ vọng của fixture. `availability-final` và tệp `availability-summary.json` được giữ lại vẫn bảo toàn số lần thăm dò ngay cả khi một pha sau đó thất bại. Coordinator bị gián đoạn lưu lại stdout, stderr và lỗi kết thúc của nó trong `coordinator-result.json`; ngân sách điểm kiểm tra 180 giây của nó bao gồm việc xác minh đầy đủ artifact. Lỗi tiến trình con được báo cáo ngay lập tức thay vì thử lại như kiểm tra mức độ sẵn sàng. Thời hạn chót cho các lần thăm dò HTTP và RPC không thay đổi. Lỗi tính khả dụng vẫn sẽ đánh trượt quá trình kiểm định ngay cả khi các bước chuyển đổi vòng đời thành công; việc lưu giữ đầy đủ nhật ký là một bước kiểm tra riêng biệt.
Hãy sử dụng [quy trình chuyển đổi guardian](#updating-the-guardian) cho lần cài đặt duy nhất ban đầu. Việc chuyển giao cụm chỉ bắt đầu sau khi guardian hỗ trợ giao thức này. Runtime quản lý đầu tiên phải được cài đặt thông qua một lộ trình gốc đã được kiểm định riêng, thay vì yêu cầu một guardian cũ hơn thực hiện một lần chuyển giao cụm không được hỗ trợ.

### Xuất bản lô bản dựng lên controller {#publish-the-batch-to-the-controller}

Biên dịch và kiểm chuẩn cùng một commit Git sạch cho từng kiến trúc Linux riêng biệt và đúng phiên bản Node đang chạy trong fleet. Nhập các thư mục đã niêm phong dưới tài khoản daemon của controller. Một release pipeline có thể thực hiện bước này một lần cho mỗi biến thể. Nhiều máy chủ có thể dùng chung một bản dựng.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Danh mục riêng ghi lại commit nguồn, nền tảng đích và phiên bản Node, mã SHA-256 của runtime, mã SHA-256 của gói lưu trữ nén và số byte. Việc nhập lặp lại cùng một bản dựng là an toàn. Nếu có một runtime khác cho cùng một commit và đích, bạn cần xử lý sự sai khác giữa các bản dựng trước. Trình xuất bản có thể tiếp nhận các kiến trúc ngoại lai mà không cần thực thi binary Node bên trong. Chỉ trình xuất bản cục bộ mới có thể cung cấp các đường dẫn hệ thống tệp.

Node tiếp nhận sẽ kiểm tra hợp lệ từng mục trong gói lưu trữ trước khi giải nén và khôi phục quyền truy cập của mỗi tệp thông thường đã xác thực trước khi kiểm tra mã băm runtime đã niêm phong. Các bit quyền thực thi vẫn giữ nguyên ngay cả khi dịch vụ sử dụng `umask 077`; bên nhận không làm thay đổi mask trên toàn tiến trình. Các bit chế độ đặc biệt, mục cho phép group/other ghi, liên kết trỏ ra ngoài cấu trúc gói lưu trữ đã xác thực và các thay đổi quyền sở hữu đều bị từ chối. Quá trình phân phối không thay đổi runtime đang được chọn và cũng không khởi chạy backend.

### Phân phối, rà soát và kích hoạt {#distribute-review-and-activate}

Đối với triển khai canary rồi mới đến production, hãy thay thế bằng mã commit 40 ký tự thực tế và tên các node đã đăng ký. Nếu không truyền tham số node nào, controller sẽ chọn toàn bộ các node từ xa đã đăng ký theo thứ tự tên. Controller cục bộ có quy trình bàn giao riêng.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Đối với một lô đã kiểm chuẩn trong khung thời gian đã lên lịch, việc phân phối, kiểm chuẩn và kích hoạt có thể được yêu cầu bằng một lệnh duy nhất.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Với `--stage`, controller sẽ đối chiếu từng runtime đang phục vụ với đúng một biến thể trong danh mục, truyền tải qua kết nối SSH đã ghi danh và yêu cầu bản cài đặt tiếp nhận xác minh rồi lưu trữ lại. Bước stage giữ nguyên lựa chọn đang hoạt động. Bỏ qua `--stage` nếu muốn kiểm tra các bản dựng đã được cài đặt sẵn qua `omnitron backend install <runtime>`. Chỉ cần một đích bị chặn là toàn bộ kế hoạch sẽ không thể kích hoạt. Một kế hoạch hợp lệ sẽ ghi lại chính xác artifact khôi phục, ứng viên thay thế, phiên bản lựa chọn hiện tại (`preflightSelectionRevision`, được in bởi `fleet rollout status` và hiển thị trong Console ở mục **Owner and rollback details**), PID của backend, chủ sở hữu và danh mục ứng dụng.
Nó cũng gắn kết digest cấu hình hiệu lực cùng ID và phiên bản chính xác của các thao tác sao lưu. CLI và Console hiển thị các quyền hủy đó trước khi áp dụng; các gói sao lưu đã hoàn tất sẽ được giữ lại. Nếu một quá trình chuyển đổi hệ thống Linux schema-5 chưa thực hiện đã được hoàn tất độc lập thông qua cài đặt trực tiếp, hãy đối soát bằng `fleet rollout system-transition observe-external <inboxId> --review <sha256>` và loại bỏ mục nhật ký `pending: 'prepare'` đã cũ bằng `pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>`.

Trong Console, mở **Nodes → Managed backend updates → Plan update**. Chọn một commit trong danh mục và chọn các máy chủ theo thứ tự canary, hoặc chọn tường minh **All registered remote nodes**. Việc để trống lựa chọn sẽ không cấp quyền cho toàn bộ fleet. Bật **Stage from controller catalog** nếu cần phân phối. Rà soát kết quả trên từng máy chủ và chọn **Apply reviewed plan**. Tham số `?rollout=<plan-id>` trên URL của Nodes và lệnh `fleet rollout status <plan-id>` cùng trỏ tới một thao tác đã được lưu bền vững. CLI và Console hiển thị trạng thái tổng thể của lô và kết quả của từng đích. Nếu bước chuẩn bị bị chặn, hãy kiểm tra đích bị ảnh hưởng trong Console hoặc trường `data.targets[].reason` trong `omnitron --json fleet rollout status <plan-id>`. Trường lý do sẽ mô tả bước kiểm tra bị lỗi. Ví dụ, nếu guardian báo có một thao tác đang chạy, hãy kiểm tra thao tác đó trước khi lập kế hoạch mới. Biên nhận gốc vẫn được giữ lại theo ID của nó.

Bảng điều khiển gói mã nguồn không gian làm việc nâng cao báo cáo một thao tác kế thừa riêng biệt.
Sau mỗi lần bàn giao thành công, controller kiểm tra trạng thái sẵn sàng của ứng dụng và danh tính chủ sở hữu rồi tiếp tục sang máy chủ kế tiếp. Nếu quy trình nghiệm thu của bạn cũng yêu cầu replication watermark tiến triển, một giao dịch công khai thành công hoặc người vận hành kiểm tra kết quả, hãy dùng một kế hoạch riêng cho canary. Hoàn tất kiểm tra đó trước khi gửi kế hoạch thứ hai cho các máy chủ còn lại. Các phiên quản trị có thể chuẩn bị, khởi chạy và đối soát một đợt rollout. Quyền đọc cho phép người vận hành và người xem theo dõi tiến độ. Mỗi thao tác trên máy chủ đều kiểm tra lại thẩm quyền của quản trị viên khởi tạo.

Một đợt xoay vòng pool bình thường có thể làm thay đổi PID hoặc digest danh mục ứng dụng sau bước kiểm chuẩn. Nếu quá trình điều phối chưa bắt đầu, hãy tạo một kế hoạch mới và rà soát các danh tính mới. Giữ lại biên nhận gốc để kiểm toán. Việc từ chối do dữ liệu cũ không phải là bằng chứng cho thấy quá trình kích hoạt đã diễn ra hay rollback đã chạy. Sau khi đã điều phối, hãy kiểm tra theo ID gốc. Theo dõi thao tác vẫn đang chạy và đối soát kết quả chưa chắc chắn trước khi tạo kế hoạch khác.

Quá trình khôi phục tự động tuân theo quyền cấp controller đã được chứng minh của tiến trình kế nhiệm và giữ nguyên cấu hình đã rà soát. Danh sách hủy của nó để trống: rollback không thể hủy các bản sao lưu được bắt đầu sau lần rà soát ban đầu. Một lần thử mới đang hoạt động phải kết thúc trước khi rollback có thể rút cạn trạng thái. Các kế hoạch lịch sử không có bước phê duyệt sao lưu đã rà soát vẫn có thể đọc được nhưng không thể kích hoạt; hãy chuẩn bị một kế hoạch mới cho giao thức hiện tại.

### Hoàn tác một node đã được chấp nhận {#reverse-an-accepted-node}

Hoàn tác một đích khỏe mạnh đã được chấp nhận thành công bằng một ID kế hoạch mới. Chỉ định chính xác một node và sử dụng đầy đủ mã commit nguồn trước đó của nó. Runtime được giữ lại của nó đã được cài đặt sẵn, nên hãy bỏ qua `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Kiểm tra kỹ đầu ra JSON trước khi áp dụng. Xác nhận có đúng một đích ở trạng thái sẵn sàng cùng danh tính chủ sở hữu và PID không đổi. Trường `previous` của nó phải khớp với runtime đã được chấp nhận. Trường `candidate` phải khớp với mã SHA-256 đầy đủ đã lưu cho node đó trong biên nhận cập nhật xuôi. JSON hiển thị đầy đủ toàn bộ mã băm.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Nếu trạng thái sẵn sàng đã suy giảm, hãy dừng mọi cập nhật tiếp theo và kiểm tra lại lựa chọn, chủ sở hữu cùng danh mục ứng dụng. Trước tiên hãy đối soát các biên nhận chưa chắc chắn. Quá trình đối soát chỉ quan sát kết quả mà không đảo ngược nó. Một kế hoạch hoàn tác bị từ chối đòi hỏi quy trình khôi phục có rào chắn được rà soát riêng.

### Theo dõi một lô hoặc khôi phục quá trình bàn giao bị gián đoạn {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Quá trình lập kế hoạch trả về một ID trong khi việc kiểm chuẩn vẫn tiếp tục. Với `--apply`, CLI sẽ chờ kiểm chuẩn xong trước khi gửi danh tính đã rà soát. Dùng `--json` cho tự động hóa và `--request-id <uuid>` khi bên gọi cần lập kế hoạch có tính lũy đẳng. Cùng một ID sẽ gắn kết commit được yêu cầu, lựa chọn node và tùy chọn stage. Việc đóng client sau khi gửi vẫn giữ các tác vụ đã được chấp nhận tiếp tục chạy trên controller.

Khi kích hoạt thất bại, controller dừng điều phối các node tiếp theo và ghi lại kết quả quan sát được. Trước khi điều phối, một sự từ chối sẽ giữ nguyên phiên bản đương nhiệm tại chỗ. Một đích ở trạng thái `failed` có thể mô tả runtime gốc, PID và phiên bản lựa chọn không thay đổi. Một đích ở trạng thái `rolled-back` đòi hỏi phải có bằng chứng về việc đã kích hoạt, sau đó quay trở lại runtime trước đó đã ghim. Chỉ thấy artifact trước đó thôi không đủ để chứng minh đã rollback.

Một ứng viên đã xác nhận nhưng không đạt trạng thái sẵn sàng có thể được bàn giao trả lại khi guardian vẫn xác minh được quyền sở hữu. Các node thành công trước đó vẫn giữ nguyên phiên bản đã được chấp nhận của chúng. Do đó, một lô có thể ở trạng thái `failed` trong khi một đích trước đó là `succeeded` và các đích sau chưa bao giờ được điều phối. CLI và Console lưu giữ các kết quả theo từng đích này, bao gồm cả kết quả đối soát có thẩm quyền khi lượt đọc theo dõi tiếp theo không khả dụng.

Một biên nhận `uncertain` sau khi điều phối sẽ chặn mọi đợt rollout mới cho đến khi quá trình đối soát kiểm tra được bằng chứng trực tiếp. Quá trình đối soát chỉ quan sát node mà không chạy lại quy trình bàn giao hay sửa chữa ứng dụng đang lỗi. Nếu không thể chứng minh danh tính, thao tác sẽ vẫn giữ trạng thái chưa chắc chắn. Sau khi rà soát kết quả cuối cùng, hãy tạo một kế hoạch mới cho các node còn lại.

Các cụm đa controller có bầu chọn leader đòi hỏi cơ chế rào chắn phía bên nhận giữa các leader; quy trình này sẽ từ chối điều phối trong cấu hình đó. Việc nâng cấp execution owner, thay đổi phiên bản Node hoặc áp dụng thay đổi schema đều đòi hỏi một quá trình chuyển đổi được kiểm chuẩn riêng. Container Console cục bộ tuân theo quy trình xuất bản của controller tương ứng.

### Bảo toàn tệp service unit {#service-unit-file-preservation}

Quá trình khôi phục systemd bảo toàn chủ sở hữu và các bit quyền của tệp service đã rà soát, kể cả dưới một umask tiến trình nghiêm ngặt. Nó ghi một tệp thông thường tạm thời độc quyền, đẩy dữ liệu xuống đĩa (flush), kiểm tra lại danh tính và nội dung gốc, rồi thay thế nguyên tử tệp đó và flush thư mục chứa nó. Nếu có symlink tại một trong hai đường dẫn hoặc có thay đổi đồng thời, việc thay thế sẽ bị từ chối thay vì đi theo liên kết.
