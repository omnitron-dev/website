---
id: "vi/omnitron/backend-handoff"
slug: "/vi/docs/omnitron/backend-handoff"
title: "Thay thế backend"
description: "Thay thế control plane trong khi tiến trình owner thường trú vẫn giữ lại các tiến trình ứng dụng."
locale: "vi"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "1c62a1ab46b304ea"
---

# Thay thế backend {#backend-replacement}

Thực thi thường trú tách biệt backend khỏi tiến trình sở hữu các ứng dụng. `omnitron backend upgrade` thay thế backend trong khi owner thường trú vẫn giữ lại PID ứng dụng, các pool, tuyến cấu trúc liên kết cục bộ, watcher và cơ chế ghi log ra đĩa. Các yêu cầu từ CLI và Console sẽ tạm dừng trong quá trình thay thế và kết nối lại sau đó; đây không phải là tính khả dụng không gián đoạn của control plane.

Thực thi thường trú là tính năng tùy chọn bật (opt-in) trên POSIX. Nó hỗ trợ vận hành không qua trình quản lý dịch vụ cũng như các dịch vụ hệ điều hành tách biệt cho execution owner và backend guardian. Bố cục một dịch vụ kiểu cũ bị từ chối: việc tách một tiến trình con không thiết lập quyền sở hữu dịch vụ độc lập. Việc thay thế owner hoặc Node runtime của nó vẫn yêu cầu một khung thời gian bảo trì ứng dụng.

Để có cái nhìn trực quan giới thiệu về các thuật ngữ owner, guardian, cấu trúc liên kết nút và Console, hãy bắt đầu với [hướng dẫn kiến trúc](./architecture.md).

## Chọn cơ chế cập nhật {#choose-the-update-mechanism}

| Mục đích | Điểm vào | Giới hạn phạm vi |
| --- | --- | --- |
| Cập nhật giám sát cục bộ, Console và các stack đã ghi nhận | `runtime update prepare` / `apply` | Xem xét toàn bộ kế hoạch cục bộ và có thể khởi động lại các ứng dụng được liệt kê; xem [cập nhật runtime cục bộ](./cli.md#local-runtime-updates). |
| Thay thế backend thường trú cục bộ | `backend upgrade <sealed-dist>` thông qua trình giám sát cục bộ của nó | Giữ nguyên owner và các tiến trình ứng dụng. Fleet không thể tự cập nhật controller khởi tạo nó. |
| Thay thế các backend được quản lý từ xa | `fleet rollout` hoặc Console **Nodes → Managed backend updates** | Sử dụng các bản dựng được đóng dấu kín (sealed builds) và một biên nhận bền vững dùng chung giữa CLI và Console. |
| Khởi tạo ban đầu cho một guardian độc lập phiên bản cũ hơn | Lệnh gốc `backend guardian prepare` và `apply` đã được xem xét | Một khung thời gian riêng biệt, đã được kiểm chứng trước khi sử dụng `kernelHandoff@1`. Giữ nguyên backend và owner đang chọn. |
| Thay thế workspace bundle của một host gắn kết trực tiếp | `fleet upgrade` hoặc Console **Advanced · workspace source bundle upgrades** | Sử dụng hợp đồng host/ứng dụng kiểu cũ và có thể khởi động lại ứng dụng. Các host được giám sát độc lập yêu cầu đi theo luồng quản lý backend. |

Lần chuyển đổi đầu tiên từ một daemon gắn kết sang một owner độc lập vẫn yêu cầu một khung thời gian bảo trì ứng dụng. Cả kế hoạch fleet lẫn bản cập nhật guardian đều không chuyển giao quyền sở hữu ứng dụng sang một tiến trình owner mới.

Đối với bản cập nhật runtime cục bộ, trạng thái sức khỏe của từng ứng dụng được `prepare` ghi lại sẽ là ngưỡng chấp nhận tối thiểu xuyên suốt quá trình `apply` và nghiệm thu cuối cùng. Khi kiểm tra lại mà sức khỏe kém đi, bản cập nhật sẽ bị từ chối trước bước tiếp nhận hoặc thay đổi tiến trình và giữ nguyên kế hoạch đã xem xét. Riêng việc sức khỏe tốt hơn không làm thay đổi mã băm xem xét (review digest). Các bước kiểm tra generation, cấu hình, vai trò runtime và hạ tầng vẫn được áp dụng; việc luân chuyển worker vẫn có thể làm mất hiệu lực generation hoặc danh mục đã xem xét.

Bước nghiệm thu cuối cùng bao quát tất cả các vai trò, mức độ sẵn sàng của ứng dụng, theo dõi mã nguồn (source watches), các phiên khởi chạy được giữ lại, Console và hạ tầng gốc trong một thời hạn quan sát duy nhất. Trạng thái sẵn sàng tạm thời lúc khởi động khác với xung đột quyền sở hữu và kết quả không xác định. Một phiên quan sát bị quá thời gian hoặc bị mất sẽ giữ nguyên biên nhận chưa được xác nhận; hãy dùng `runtime update reconcile <digest>` để chấp nhận một ứng viên đang phục vụ đã được quan sát đầy đủ mà không cần khởi động lại lần nữa. Xem [cập nhật runtime cục bộ](./cli.md#local-runtime-updates) để biết quyết định khôi phục và các lệnh tương ứng.

Quá trình cài đặt dịch vụ gốc trả về trước khi backend RPC sẵn sàng. Trong thời gian quan sát khởi động đã xem xét, đầu ra JSON của `status` báo cáo `DAEMON_UNAVAILABLE` cùng một trạng thái vắng mặt có cấu trúc (`stopped`, `stale`, `silent`, hoặc `unknown`). Ba trạng thái đầu tiên vẫn ở trạng thái chờ trong thời hạn dùng chung; các lỗi truyền tải không xác định và xung đột danh tính sẽ dừng việc nghiệm thu. Việc thiếu RPC không bao giờ được coi là thành công hoặc là quyền cho phép khởi chạy một owner khác.

Trên nhánh `main` hiện tại, quá trình khởi động nguội (cold startup) sở hữu việc tạo Console thông qua cùng một dịch vụ vòng đời như các lệnh CLI tường minh. Kế hoạch đã xem xét chọn Console đích cho bản cập nhật và đúng Console trước đó để khôi phục, kể cả khi backend khôi phục tạm thời có phiên bản khác. Một Console đã bị vô hiệu hóa trước đó vẫn tiếp tục bị vô hiệu hóa. Quá trình cập nhật runtime quan sát kết quả này thay vì khởi chạy một `webapp start` cạnh tranh. Các lần chuyển giao backend nóng (warm handoff) giữ nguyên Console đang phục vụ. Khi quá trình khôi phục cần tài nguyên Console từ một bản phát hành khác, trình khởi động nguội phải công bố `coldConsoleProtocol: 1`. Quá trình khôi phục xác minh năng lực đó và artifact Console được giữ lại trước khi dừng ứng viên; một trình khởi động cũ hơn không được hỗ trợ sẽ giữ nguyên biên nhận và các tiến trình để kiểm tra.

Quá trình khôi phục cũng phải hoạt động ngay cả khi backend chưa từng sẵn sàng. `xec update local-stage` dựng và cài đặt một CLI sửa chữa được đóng dấu kín mà không chọn kích hoạt nó hay yêu cầu một backend đang phục vụ. CLI này có thể khôi phục chính xác một biên nhận cũ hơn mà không kích hoạt runtime của riêng nó. Trên macOS, một luồng khôi phục hẹp sẽ độc lập xác minh một owner ứng viên trống, nhàn rỗi và chưa có chủ sở hữu, guardian của nó, artifact được chọn và bằng chứng tiến trình gốc. Nó ghi nhận owner đang chuẩn bị dừng đó trước khi dừng các dịch vụ của nó, sau đó sử dụng phần khôi phục của kế hoạch ban đầu. Một backend, ứng dụng, worker còn sống, một thao tác đang chờ hoặc danh tính tiến trình không xác định sẽ từ chối luồng này. Biên nhận không bao giờ được chỉnh sửa thủ công, và các bước kiểm tra khôi phục thông thường đối với backend đang phục vụ vẫn được giữ nguyên.

Quyền tiếp nhận sao lưu (backup admission) trong cập nhật cục bộ tuân theo biên nhận gốc bền vững xuyên suốt quá trình thay thế và khôi phục backend. Các lịch trình tiếp tục chạy sau khi một biên nhận kết thúc được lưu bền vững, mà không cần thông báo giải phóng riêng. Các thao tác sao lưu không rõ trạng thái vẫn giữ nguyên quyền chiếm dụng tài nguyên của chúng; một bản cập nhật runtime đã hoàn tất không tự giải quyết các thao tác đó.

Hãy xác minh rằng công cụ cập nhật đang thực thi có triển khai hợp đồng này và kiểm tra các vai trò runtime được quan sát độc lập; chỉ riêng việc chuẩn bị hoặc cài đặt một artifact không làm kích hoạt nó.

## Khả năng tương thích của owner {#owner-compatibility}

Một khung giao tiếp RPC tương thích không đồng nghĩa với hành vi vòng đời tương thích. Một backend đóng dấu kín khai báo các hợp đồng owner mà nó yêu cầu; owner công bố các hợp đồng mà nó triển khai. Hợp đồng `stackControl@1` hiện tại bao gồm ý định stack bền vững (durable stack intent), các rào chắn tiếp nhận (admission fences) và xác nhận kết thúc tiến trình. Việc dừng stack và tiếp nhận khởi chạy bao phủ cùng một tiền tố stack hoàn chỉnh, bao gồm các ứng dụng được giữ lại có tên lồng nhau kiểu cũ. Cơ chế theo dõi (watch) và khôi phục không thể khởi động lại một ứng dụng như vậy khi stack cha của nó đang bị rào chắn.

Hợp đồng owner tùy chọn `executionScopes@1` tái sử dụng cơ chế bền vững đó cho `{ project, stack, application? }`. Các thao tác Netron nội bộ `inspectExecution`, `stopExecution` và `enableExecution` gắn việc dừng một ứng dụng với generation khởi chạy của nó và phiên bản stack cha. Một rào chắn cấp con vẫn tồn tại sau khi owner khởi động lại; việc bật lại cấp cha không thể xóa rào chắn này. Để tiếp tục chạy cấp con, cần có phiên bản ý định (intent revision) đã quan sát của nó. Quá trình khôi phục stack đã cài đặt sẽ từ chối một cấp con bị rào chắn riêng trước khi khởi chạy bất kỳ tiến trình nào. Các owner phiên bản cũ hơn bị từ chối trước khi thay đổi RPC hoặc trạng thái khôi phục.

Hợp đồng này là một thành phần cơ bản (primitive) của owner. Thao tác `stop` công khai theo tên vẫn điều khiển quá trình thực thi hiện tại mà không ghi nhận rào chắn cấp con bền vững này; không được dùng nó để đảm bảo loại trừ sau khi khôi phục khởi động. Ngoài ra, không có bộ chọn nào trên Console hay CLI để chuyển đổi một ứng dụng giữa cây làm việc (working tree) và một bản phát hành. Việc kích hoạt nó đòi hỏi một quá trình chuyển đổi owner, độc lập với bản cập nhật backend. Trước khi hạ cấp owner, hãy đối soát tường minh các rào chắn cấp con: một owner kiểu cũ không hiểu chúng.

Hợp đồng tùy chọn `stoppedStackReconciliation@1` cho phép một lệnh khởi động stack cục bộ tường minh đối soát toàn bộ đồ thị ứng dụng của một stack đã dừng, bất kể nguồn của nó là một bản phát hành đã chọn hay cấu hình phát triển đã đăng ký. Owner xác thực phiên bản cấp cha hiện tại, mọi generation được giữ lại và sự vắng mặt của các handle tiến trình còn sống. Nó thu hồi các theo dõi mã nguồn lỗi thời và chỉ loại bỏ các bản đăng ký không có trong đồ thị đã chọn. Log, kho lưu trữ bản phát hành, hạ tầng và các stack khác vẫn được giữ nguyên vẹn. Thao tác dừng và đối soát dùng chung một ranh giới thực thi đang diễn ra; một lệnh khởi động song song không thể mở lại stack đó.

Controller ghi nhận lựa chọn bản phát hành SQLite hiện có của mình phía sau rào chắn dừng bền vững. Một lần ghi thất bại, phản hồi bị mất hoặc lỗi watcher sẽ giữ stack ở trạng thái bị rào chắn để kiểm tra và thử lại hoặc khôi phục tường minh. Quá trình tự động khởi động/tiếp tục không bao giờ loại bỏ các bản đăng ký được giữ lại. Hợp đồng này là tùy chọn cho quá trình chuyển giao backend; các owner cũ hơn tiếp tục hỗ trợ thành phần stack không đổi và từ chối thay đổi đồ thị trước khi controller thay đổi lựa chọn. Việc tự cập nhật chính owner vẫn cần một khung thời gian bảo trì ứng dụng. Xem [thay đổi các ứng dụng của một stack cục bộ](./releases.md#changing-a-local-stacks-applications).

Chạy **CLI của ứng viên** với `backend upgrade <sealed-dist> --check` trước khi lập kế hoạch kích hoạt. Lệnh này xác thực danh tính owner và các hợp đồng của thực thể đang chọn trước khi ủy quyền cho guardian hoặc rút tải (drain) backend. Kiểm tra này chạy lại trước khi chuẩn bị chuyển giao, và ứng viên độc lập xác minh owner của mình trước khi tiếp nhận quyền điều khiển. Một owner cũ hơn không có khai báo năng lực không thể đáp ứng một yêu cầu mới. Sự không khớp phiên bản cũng bị từ chối; một số phiên bản lớn hơn không được mặc định là tương thích ngược.

`backend status --json` cung cấp trường `execution.ownerCapabilities`. Nếu trường này vắng mặt, nghĩa là backend không báo cáo các hợp đồng này; một đối tượng rỗng nghĩa là owner của nó không công bố hợp đồng nào. `handoffSupported: true` mô tả cơ chế chuyển giao, không phải khả năng tương thích với mọi backend trong tương lai. Nếu thiếu một hợp đồng bắt buộc, hãy giữ backend hiện tại tiếp tục chạy và chuẩn bị một quá trình chuyển đổi owner có kiểm soát với danh mục ứng dụng, ngân sách thời gian sẵn sàng và phương án khôi phục. Không bao giờ vượt qua sự từ chối bằng cách thay thế các tệp đang hoạt động hoặc sửa đổi một năng lực được công bố.

Kiểm tra tiền khởi chạy (preflight) của ứng viên có thời hạn 30 giây. Các lỗi sẽ giữ lại mã có cấu trúc `BACKEND_PREFLIGHT_*` kèm theo mã băm runtime, PID tiến trình con, thời gian đã trôi qua, pha tải được báo cáo gần nhất, trạng thái thoát và stderr giới hạn dung lượng. JSON của CLI giữ nguyên cùng chi tiết lỗi được truyền qua Netron. Một thông điệp tiến trình tải chỉ mang tính chẩn đoán: việc tiếp nhận vẫn yêu cầu một phản hồi giao thức thành công. Một lần hết thời gian chờ với pha `not-reported` có nghĩa là không nhận được tiến trình hợp lệ nào; nó không xác định một nguyên nhân cụ thể hay biện minh cho việc kích hoạt ứng viên.

Một bản cập nhật nóng yêu cầu `backendHandoffReviewProtocol: 1` trên backend đang phục vụ và guardian của nó. `--check --json` trả về một bản tiếp nhận chỉ đọc chứa danh tính controller, mã băm cấu hình hiệu lực và các lần thử sao lưu chính xác. Nó có thể kiểm tra một bản sao lưu đã biết thuộc quyền sở hữu trong khi khôi phục đang ở trạng thái `pending`; nó không công bố chứng chỉ sẵn sàng, không hủy công việc hay cấp phép cho việc cho dừng hoạt động (retirement). Các kết quả không xác định, thao tác khôi phục dữ liệu và các thao tác ngoại lai vẫn chặn bước xem xét này.

Một lệnh `backend upgrade` độc lập là một thao tác tức thì: nó lấy một bản tiếp nhận mới ngay trong lần gọi đó. Lệnh `--check` riêng lẻ chỉ là kiểm tra, không phải sự phê duyệt được lưu lại. Các kế hoạch fleet và local-sync giữ lại bản tiếp nhận đã xem xét qua các lần gọi.

Việc áp dụng bản tiếp nhận sử dụng các bước kiểm tra phiên bản compare-and-set của nhật ký thao tác sao lưu. Một lần thử đã xem xét và hoàn tất được quan sát mà không phát lại. Một lần thử mới hoặc phiên bản đang hoạt động bị thay đổi yêu cầu một kế hoạch mới. Sau khi rút tải (drain), controller đóng băng điểm kiểm tra (checkpoint) của nó và đối chiếu registry, các định nghĩa hiệu lực, các khai báo hạ tầng đã phân giải và các ID gốc, môi trường thực thi, quyền cấp từ owner (owner grant) và danh mục ứng dụng với bản xem xét. Ứng viên kiểm tra hạ tầng gốc dựa trên chính xác điểm kiểm tra đã đóng băng đó trước khi cho dừng bản cũ. Một xác nhận chuẩn bị (prepare acknowledgement) bị mất sẽ không được thử lại: hãy kiểm tra ticket ban đầu và điểm kiểm tra trước khi tiếp tục.

## Chuyển đổi lần đầu {#first-transition}

Hãy chạy `omnitron backend status --json` trước khi lập kế hoạch cập nhật. `mode: coupled` có nghĩa là backend sở hữu trực tiếp các worker của nó. Những tiến trình fork và luồng đang chạy đó không thể được chuyển giao sang một tiến trình cha khác nếu không thay đổi vòng đời của chúng. **Quá trình chuyển đổi lần đầu yêu cầu một lần khởi động lại ứng dụng có kiểm soát.** Lệnh nâng cấp sẽ từ chối daemon cũ trước khi rút tải (drain) hoặc dừng bất kỳ thành phần nào.

Trong khoảng thời gian bảo trì đã được phê duyệt, hãy giữ nguyên cấu hình hiện tại, các đăng ký dự án, danh mục đang chạy và bản build trước đó. Hợp nhất phần sau vào cấu hình daemon hiện có; không thay thế các thiết lập xác thực hoặc quyền truy cập của nó:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Thư mục phải thuộc quyền sở hữu của người dùng daemon, có quyền `0700` và đủ ngắn cho đường dẫn Unix socket (socket dài nhất được tạo ra phải nằm trong giới hạn 100 byte). Các checkpoint và socket sử dụng quyền `0600`. Cấu hình phải có thể tuần tự hóa (serializable); các hook thực thi phải nằm trong các module khởi động (bootstrap) của ứng dụng.

Bắt đầu từ một artifact backend đã được niêm phong và xác minh tình trạng hoạt động (health), trạng thái sẵn sàng (readiness), các PID con, thành viên của pool và tính toàn vẹn của runtime đã đăng ký. Các worker khởi động ứng dụng sử dụng adapter Omnitron và instance Titan đã được cài đặt của chính ứng dụng đó, bảo toàn danh tính DI độc lập với cây phụ thuộc của backend. Adapter bị thiếu hoặc không tương thích sẽ bị từ chối kèm thông báo lỗi rõ ràng.

## Build và niêm phong {#build-and-seal}

Hãy build và kiểm thử trong một bản checkout riêng biệt hoặc thư mục staging. Không bao giờ build lại các phụ thuộc ngay bên dưới một ứng dụng đang chạy. Cây mã nguồn phải sạch và backend phải chứa một tệp `BUILD.json` hợp lệ.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Trình đóng băng (freezer) sao chép toàn bộ tập phụ thuộc runtime đã cài đặt và tệp thực thi Node hiện tại vào một cây thư mục mới thuộc sở hữu của tài khoản instance, viết lại các liên kết gói bên trong artifact và ghi lại mã băm của các tệp vào `RUNTIME.json`. Nó không chạy các script cài đặt, không nâng cấp gói hay thực hiện thao tác mạng nào. Các đối số tùy chọn `package=compiled-package-directory` dùng để chọn rõ ràng các gói workspace đã được build; phiên bản của chúng phải khớp với đồ thị phụ thuộc đã cài đặt. Hãy giữ lại artifact đã niêm phong hiện tại để phục vụ rollback. Nếu gói có bao gồm Console, đầu ra hoàn chỉnh của nó phải có mặt tại `webapp/dist/index.html`; một thư mục `webapp` không đầy đủ sẽ bị từ chối. Các gói headless sẽ bỏ qua thư mục này. Hãy đưa frontend vào trước khi niêm phong thay vì chỉnh sửa một artifact đã cài đặt.

Sử dụng tệp thực thi Node và CLI của chính artifact đó khi khởi động bản phát hành này:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Cài đặt cố định và khởi động nguội {#permanent-installation-and-cold-start}

`backend upgrade` cài đặt cả bản ứng viên (candidate) và bản rollback vào kho lưu trữ cố định của instance trước khi rút tải (drain) backend. Mỗi thư mục được định danh bằng mã SHA-256 đầy đủ của nó dưới `$OMNITRON_HOME/runtime/releases/`. Việc sao chép không bao giờ di chuyển hoặc ghi đè một bản phát hành đang chạy. Tệp thực thi Node, backend và tập phụ thuộc được sao chép sẽ được xác thực lại trước khi công bố và thực thi; một thư mục đã tồn tại với nội dung khác sẽ bị từ chối.

Bộ chọn khởi động (startup selector) được lưu trữ có tính giao dịch (transactional) trong `runtime/state.db`, sử dụng kho lưu trữ trạng thái daemon hiện có với đầy đủ độ bền vững của SQLite. Nó ghi lại bản phát hành hiện tại, bản phát hành trước đó, phiên bản sửa đổi của bộ chọn (selector revision) và một bản phát hành launcher được ghim riêng biệt. Một lease cài đặt độc quyền ngăn chặn các tiến trình nâng cấp hoặc chọn phiên bản chạy đồng thời; lease của một trình cài đặt đã chết có thể được thu hồi. Khởi động nguội (cold startup) chia sẻ lease đó cho đến khi daemon khởi tạo xong, loại bỏ điều kiện tranh chấp giữa việc chọn phiên bản và tệp PID.

Sau lần nâng cấp thành công đầu tiên, hãy sử dụng điểm vào (entry point) ổn định sau:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Đối với một `OMNITRON_HOME` khác, launcher nằm trong thư mục `runtime/bin` của instance đó và giữ nguyên đường dẫn instance. Nó đi theo bản phát hành đã chọn và sử dụng Node riêng của bản phát hành đó. Các đường dẫn khởi động chạy nền (detached) và chạy trực tiếp (foreground) thông thường cũng tuân theo bộ chọn này. Một artifact đã chọn bị thiếu, bị chỉnh sửa hoặc không tương thích sẽ gây ra lỗi, không bao giờ tự động lùi ngầm về bản checkout mã nguồn.

Khởi động trực tiếp (foreground) giải phóng lease cài đặt sau khi khởi tạo xong trong khi vẫn giữ tiến trình daemon chạy. Một launcher chuyển tiếp sang runtime đã chọn sẽ chờ tiến trình đó và bảo toàn mã thoát (exit status) của nó. Quy trình kiểm định CLI gốc bao gồm khởi động chạy nền, khởi động trực tiếp từ bản cài đặt và chuyển tiếp từ một runtime khác, bao gồm cả tắt qua RPC và việc gọi lặp lại đối với một daemon đang chạy sẵn.

Để chuẩn bị một bản cài đặt trong khi backend và execution owner đang dừng:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` chỉ sao chép và xác minh. `select` sẽ từ chối nếu backend hoặc owner đang chạy, có một quá trình kích hoạt chưa hoàn tất hoặc quá trình chuyển đổi migration không tương thích. Hãy sử dụng `upgrade` cho bản cài đặt đang chạy thường trú. Việc chọn một bản phát hành không phát lại (replay) checkpoint bàn giao cũ: một lần khởi động nguội thông thường sẽ đọc sổ đăng ký dự án và cấu hình hiện tại. Một owner đang sống cùng các ứng dụng hiện có vẫn yêu cầu khôi phục đã được xác thực thay vì đối chiếu lại lúc khởi động.

Ý định kích hoạt được lưu bền vững trước khi rút lui (retirement); bộ chọn chỉ commit sau khi hoàn tất các kiểm tra về trạng thái sẵn sàng công khai và danh tính ứng dụng. Nếu bộ điều phối (coordinator) bị chết hoặc việc công bố thất bại, quá trình kích hoạt chưa hoàn tất sẽ chặn khởi động nguội. `backend recover` có thể xác minh và xác nhận một tiến trình kế nhiệm đã sẵn sàng mà không cần khởi chạy bộ điều khiển thứ hai; nếu không, nó sẽ khôi phục bản rollback đã xác minh sau khi chứng minh được backend không còn tồn tại và danh mục của owner không thay đổi. Các công cụ chẩn đoán và khôi phục quản trị vẫn có thể truy cập qua launcher ổn định trong trạng thái này. Sau khi kích hoạt thành công, bản phát hành quản lý đã được chứng minh sẽ trở thành điểm khởi động khôi phục (recovery bootstrap); một bản ứng viên thất bại không thể thay thế nó. Một lần rollback về bản cũ hơn sau đó vẫn giữ lại bản phát hành quản lý đủ năng lực đó.

`execution/active-backend.json` vẫn giữ vai trò là một biên nhận chẩn đoán. Cơ sở dữ liệu cài đặt chính là bộ chọn khởi động. Không có cơ chế tự động xóa bản phát hành: hãy giữ lại các bản phát hành đang được chọn, bản rollback và bản launcher, cùng mọi artifact vẫn đang được một owner hoặc ứng dụng sử dụng. Đặc biệt, việc cài đặt một backend cố định không di dời một owner đang chạy khỏi artifact gốc của nó.

## Thay thế backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` xác thực cả artifact ứng viên lẫn artifact rollback mà không rút tải (drain) các yêu cầu. Quá trình kích hoạt lặp lại việc xác thực trước khi rút lui. Các tệp migration cơ sở dữ liệu bị thay đổi sẽ bị từ chối theo mặc định. Một đợt mở rộng schema chính (master schema) tương thích đòi hỏi kế hoạch riêng biệt, chính xác được mô tả bên dưới. Quá trình thay thế cũng kiểm tra nhật ký migration hiện có thông qua Kysera runner dùng chung của Omnitron trước khi mở cổng tiếp nhận lưu lượng công khai (public ingress). Các migration đang chờ, đã thay đổi hoặc chưa được phê duyệt/không xác định sẽ làm từ chối trạng thái sẵn sàng; bước kiểm tra này không bao giờ tạo lịch sử hay áp dụng migration. Các bản ghi cũ không có checksum vẫn được giữ ở trạng thái chưa xác minh rõ ràng bởi `omnitron migrate verify --daemon`. Việc áp dụng một migration riêng lẻ không thể bỏ qua bước kiểm tra tính tương thích của artifact.

Quá trình thay thế diễn ra qua các ranh giới sau:

1. Từ chối các phiên SSH đang hoạt động, tác vụ truyền tệp, pipeline và build phát hành. Rút tải (drain) các cuộc gọi RPC đã tiếp nhận, thao tác thuộc tính, tác vụ Netron và quá trình đối chiếu hạ tầng cho đến khi hoàn tất phản hồi.
2. Xác minh và cài đặt các artifact ứng viên/rollback; xác thực danh tính và thông số kỹ thuật của container gốc. Ghi lại quyền sở hữu dự án, thời gian chờ thử lại (retry backoff), cấu hình giám sát và danh tính ứng dụng vào một checkpoint riêng.
3. Tạm dừng thu thập metric và đánh giá cảnh báo. Hoàn tất việc thu thập bất kỳ mẫu con nào đã được yêu cầu và lưu trữ lô đã chấp nhận. Chờ các tác vụ cảnh báo đang xử lý hoàn tất. Khi các bước này thành công, ghi nhận quyền cấp phép cho bộ điều khiển mới (controller grant) trước khi cho phép thao tác thay đổi trạng thái đầu tiên của nó. Owner sẽ kiểm tra epoch trên các thao tác ghi và xác nhận.
4. Chỉ rút lui các dịch vụ backend. Owner vẫn tiếp tục chạy các ứng dụng và thu thập log.
5. Khởi chạy bản ứng viên và tiếp quản hạ tầng hiện có. Mở RPC công khai và tiếp tục thu thập metric ngay khi bản ứng viên sẵn sàng.
6. Xác minh trạng thái sẵn sàng công khai, danh tính owner, epoch, các PID ứng dụng, thời gian bắt đầu và số lần khởi động lại. Chỉ khi đó mới hoàn tất quá trình rút lui.

**Nếu quá trình bàn giao hết thời gian chờ (timeout) trước khi rút lui.** Backend đang phục vụ sẽ tiếp tục thu thập metric. Hãy kiểm tra `omnitron --json backend installation` để xem có quá trình kích hoạt nào chưa hoàn tất hay không và `omnitron --json status` để kiểm tra các thế hệ của owner và ứng dụng. `omnitron --json metrics` hiển thị lần ghi đã commit cuối cùng, các mẫu đang xếp hàng và số lượng đã bị loại bỏ trong tiến trình này.

Một backend đang phục vụ được build từ `0f4b697b` hoặc các bản kế nhiệm sẽ báo cáo chính xác tác vụ mà nó đang chờ tại mốc thời hạn 30 giây. Ví dụ, `child metric sampling` xác định một lượt lấy mẫu đang còn tồn đọng, `metric storage flush` xác định quá trình ghi lưu trữ, và `writing the firing delivery receipt` xác định một thao tác ghi cơ sở dữ liệu sau khi cảnh báo đã được gửi đi. `pendingSamples` và `writing` hiển thị trạng thái hàng đợi metric tại thời điểm đó. Quá trình lưu trữ metric có thể hoàn tất trong khi thông báo vẫn đang được chuyển phát. Các bản build cũ hơn chỉ báo cáo một lỗi timeout metric duy nhất cho tất cả các khoảng chờ này.

Một pool có thể thay thế một worker sau khi bàn giao theo chính sách tái chế (recycling) thông thường của nó. Hãy đối chiếu danh mục được ghi lại tại thời điểm chuyển giao trước. Đối với sự thay đổi PID xảy ra sau đó, hãy đối khớp worker ID trong log của owner với lý do tái chế của nó (ví dụ: `max_lifetime`) và mã thoát của nó.

Một bản ứng viên thất bại sẽ bị dừng và artifact trước đó sẽ được khởi chạy lại dưới một epoch mới. Quá trình rollback không tái sử dụng quyền cấp phép cũ. Việc không chứng minh được danh tính hoặc sự bảo toàn danh mục sẽ dừng quá trình khôi phục tự động thay vì phỏng đoán tiến trình nào cần kết thúc hoặc khởi chạy lại.

Một dịch vụ bị lỗi trước khi tạo container có thể chuyển giao trạng thái lỗi của nó khi kết quả kiểm tra Docker gốc xác nhận rằng container đó không tồn tại. Checkpoint gắn kết sự vắng mặt đó tách biệt với dịch vụ mong muốn và lỗi của nó; bản ứng viên sẽ xác minh lại điều này và giữ nguyên trạng thái lỗi. Một Docker daemon không khả dụng không phải là bằng chứng cho sự vắng mặt. Một container từng được ghi nhận nhưng nay bị mất, danh tính/thông số kỹ thuật container bị thay đổi hoặc checkpoint cũ không có bằng chứng này vẫn sẽ bị từ chối chuyển giao. Quá trình bàn giao không sửa chữa hạ tầng hay biến một dịch vụ đang lỗi thành khỏe mạnh.

### Xác minh biên nhận mount trước đó {#historical-mounts}

Một số backend cũ hơn ghi lại các mount theo thứ tự do Docker trả về. Trong quá trình bàn giao, bản ứng viên sẽ kiểm tra từng container được giữ lại một lần. Nếu phép so sánh chuẩn hóa (canonical) có sự khác biệt, bản ứng viên có thể so sánh toàn bộ biên nhận trước đó với chính các quan sát tương tự theo thứ tự ban đầu của chúng. Nó không thể trộn lẫn các định dạng so sánh giữa các dịch vụ hoặc thử các thứ tự thay thế khác.

Sau khi khớp, trình giám sát sẽ sử dụng các phép so sánh chuẩn hóa. Nó giữ lại phê duyệt ban đầu để phục vụ khôi phục và kiểm tra lại các tài nguyên khi quay trở lại. Nếu thiếu bằng chứng bắt buộc, quá trình bàn giao sẽ dừng lại. Một tệp gateway bị thay đổi cần một [bản cập nhật cấu hình đã được xét duyệt](./releases.md#prepare-gateway) riêng biệt. Bản thân một container đang chạy không thể chứng minh cấu hình nào đã được các worker của nó nạp vào.

## Khôi phục sau sự cố sập backend {#recovery-after-a-backend-crash}

Một backend thường trú đã đóng gói (sealed resident backend) duy trì nhật ký khôi phục riêng tư ngay bên cạnh owner socket, tại `execution/recovery.db`. Nó tái sử dụng kho lưu trữ SQLite của daemon với chế độ `synchronous=FULL`. Trước khi thay đổi sổ sách quyền sở hữu, nó vô hiệu hóa bền vững chứng chỉ trước đó; nếu thao tác ghi thất bại, quá trình đột biến (mutation) sẽ bị từ chối. Bản chụp nhanh gần nhất vẫn được lưu giữ riêng tư phục vụ chẩn đoán nhưng không bao giờ được chấp nhận làm chứng chỉ khôi phục hiện hành.

Cứ mỗi năm giây, một backend đang ở trạng thái tĩnh sẽ đọc thông tin owner, sổ đăng ký dự án (project registry) và sổ sách hạ tầng mà không xả lưu lượng ingress, cấp phát container hay tạm dừng ứng dụng. Nó chỉ công bố một thế hệ (generation) ổn định khi không có đột biến thực thi hay thao tác vòng đời nào chưa hoàn tất. Các phiên SSH, quá trình truyền tải, pipeline và bản dựng đang hoạt động sẽ ngăn việc cấp chứng chỉ. Các bản chụp nhanh không thay đổi sẽ không bị ghi lại. `execution.recovery` báo cáo `pending`, `ready` hoặc `unavailable` kèm theo lý do; một thao tác đang chờ xử lý không phải là lỗi sức khỏe của ứng dụng.

Chạy `omnitron backend recover` không kèm điểm kiểm tra (checkpoint) để khôi phục một backend bị sập từ chứng chỉ hiện tại của nó. Lệnh này sẽ từ chối nếu phát hiện controller đang hoạt động, quá trình kích hoạt chưa hoàn tất, artifact được chọn chưa xác minh hoặc khác biệt, sổ đăng ký dự án bị thay đổi từ bên ngoài, quyền cấp (grant) của owner/controller đã thay đổi, hoặc có bất kỳ sai khác nào trong danh mục ứng dụng đã ghi nhận. Quá trình tiếp quản hạ tầng sẽ kiểm tra thông số kỹ thuật container thực tế trước khi sẵn sàng công khai. Quá trình khôi phục lấy một fenced grant mới và sử dụng cùng lộ trình thay thế đã được kiểm chứng như một bản cập nhật theo kế hoạch; nó không bao giờ phát lại (replay) quá trình khởi động ứng dụng hoặc chạy lại migration.

Sự cố sập xảy ra trong lúc đột biến có thể khiến trạng thái khôi phục chưa được cấp chứng chỉ. Danh mục tiến trình bị thay đổi, bao gồm cả việc ứng dụng khởi động lại sau khi cấp chứng chỉ, cũng đòi hỏi phải đối soát (reconciliation) thay vì tự động tiếp quản. Hãy sử dụng lý do được báo cáo và nhật ký riêng tư để điều tra; không được dừng một owner đang sống chỉ để vượt qua bước kiểm tra. Nếu bản thân quá trình khôi phục bị gián đoạn sau khi chuẩn bị grant, bản cài đặt runtime sẽ ghi lại điểm kiểm tra bàn giao tường minh cho lệnh `omnitron backend recover /absolute/private/handoff-ID.json`.

Các tùy chọn kiểm soát khôi phục và nâng cấp chuyên biệt bổ sung:

- **Khôi phục phiên bản ứng viên đã cấp chứng chỉ (Certified-candidate rollback):** nếu một backend ứng viên đã công bố chứng chỉ khôi phục của riêng nó trước khi bước kiểm tra danh mục cuối cùng thất bại, hãy xem trước và áp dụng việc khôi phục với `omnitron backend recover <checkpoint> --certified-candidate --check` và `--review <sha256>`.
- **Khôi phục nguội từ trạng thái hiện tại (Cold current-state recovery):** sau khi một tiến trình ghi đã được rà soát (reviewed writer) thoát dưới trạng thái tạm giữ `unconfirmed`, hãy kiểm tra `omnitron backend installation --recovery` (`userServiceBinding`) và rà soát quá trình khôi phục bằng `omnitron backend recover --current-state --check` rồi tiếp theo là `--review <digest>`.
- **Điểm kiểm tra guardian & nâng cấp đã kiểm tra trước:** chuẩn bị thay thế guardian từ một điểm kiểm tra khôi phục hiện có bằng `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`, hoặc thực thi nâng cấp gắn với tệp kiểm tra đã lưu bằng `omnitron backend upgrade <dist> --from-check <file>`.
- **Báo cáo tiến độ & đồng bộ cục bộ tự động:** thiết lập `OMNITRON_UPDATE_PROGRESS=1` để truyền phát các sự kiện tiến độ phân tách bằng ký tự xuống dòng trên stderr trong khi chạy `omnitron --json runtime update`. Đối với phạm vi phát triển cục bộ không đổi, hãy dùng `pnpm exec xec update local-auto --status` và `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (hoặc `pnpm exec xec host-update` để nâng cấp host).
- **Tính tương thích khi khôi phục phiên bản (rollback) của Studio và Flows:** trước khi đưa một controller quay về bản phát hành đã đóng gói (sealed release) cũ hơn, hãy kiểm tra `shared/controller-journal-formats.json` (`studioProviders: 1`) và xả hoặc cô lập (fence) các lượt làm việc nhóm Studio đang hoạt động, các phiên adapter đồng thời và các luồng truyền tải ngang hàng (peer flow transfers); một controller cũ hơn định dạng nhật ký mới không thể mở lại một cách an toàn các bản ghi phòng (room) hoặc bản ghi truyền tải flow mới hơn.

Bản thân nhật ký không tự cài đặt trình giám sát cấp hệ điều hành (OS supervisor) hay đảm bảo khôi phục khỏi sự cố sập của owner/host. Chế độ không được quản lý (unmanaged mode) vẫn cần người vận hành hoặc controller bên ngoài gọi lệnh khôi phục sau khi đã chứng minh được backend thực sự ngừng hoạt động.

## Giám sát OS độc lập {#independent-os-supervision}

Khi bật `executionHost.enabled`, lệnh `omnitron service install --prepare` sẽ ghi một kế hoạch có thể rà soát vào `runtime/supervision-plan` mà không dừng các tiến trình hay nạp các dịch vụ OS. Kế hoạch này chứa cấu hình runtime riêng tư và định nghĩa của cả hai dịch vụ. Đối với một backend đang chạy, bước chuẩn bị yêu cầu chứng chỉ khôi phục hiện tại của nó và lấy môi trường từ tiến trình đó. Lệnh sẽ chờ tối đa 15 giây cho một chứng chỉ đang chờ xử lý, đồng thời giải phóng lease cài đặt giữa các lần thử để bên phát hành có thể tiếp tục tiến trình. Mỗi lần thử đều lặp lại các bước kiểm tra tiếp nhận; chứng chỉ phải khớp với cả PID backend hiện tại lẫn runtime đã chọn. Khi hết thời gian chờ, hệ thống sẽ báo cáo lý do từ chối cụ thể và không phát hành kế hoạch dang dở. Khoảng chờ này không bao giờ dừng các tiến trình hay bỏ qua bước xác thực khôi phục. Quá trình cài đặt sẽ giữ nguyên môi trường đã chuẩn bị xuyên suốt khoảng tạm dừng thay vì thay thế bằng các giá trị từ shell đang thực hiện cài đặt. Một owner không được quản lý đang hoạt động không thể thay đổi quyền sở hữu dịch vụ OS tại chỗ: hãy hoàn tất việc tắt có kiểm soát ban đầu trước khi chạy `omnitron service install`. Quá trình cài đặt sẽ từ chối nếu backend hoặc owner đang chạy thay vì ngầm dừng chúng.

Kế hoạch mặc định ghim cả hai vai trò vào runtime đã chọn. Để chuẩn bị một owner đã cài đặt khác, hãy dùng `omnitron service install --prepare --owner-runtime <sha256>`. Trình xác minh artifact thông thường sẽ kiểm tra các byte đã niêm phong, khả năng tương thích native và các năng lực thực thi của nó đối với backend đã chọn. Kế hoạch ghi lại cả hai mã hash và kết xuất từng vai trò từ tệp thực thi riêng của nó; quá trình cài đặt yêu cầu mã hash của owner, mã hash của backend đã chọn và phạm vi dịch vụ phải khớp nhau. Điều này cho phép kết hợp khôi phục đã được thẩm định rõ ràng mà không cần chỉnh sửa các tệp dịch vụ được sinh ra. Tuy nhiên, nó không xác lập tính tương thích của ứng dụng hay schema dữ liệu: hãy thẩm định riêng các yếu tố đó, bao gồm mọi giới hạn về theo dõi mã nguồn (source-watch).

Sau khi dừng instance, hãy lặp lại `omnitron service install --prepare` để rà soát một owner đã cài đặt khác hoặc backend mới được chọn. Bước chuẩn bị sẽ xác thực cấu trúc của kế hoạch đã lưu, instance, thư mục thực thi, phạm vi dịch vụ và danh tính vai trò native. Nó sao chép chính xác môi trường riêng tư đã lưu, bao gồm cả các secret, ngay cả khi shell thực hiện chuẩn bị không có các biến tương ứng. Bản ghi đã lưu không hợp lệ sẽ bị từ chối; bước chuẩn bị không thay thế nó bằng các giá trị mặc định của shell. Hãy rà soát kế hoạch mới trước khi cài đặt. Quá trình cài đặt vẫn sẽ từ chối các lựa chọn owner hoặc backend đã thay đổi cho đến khi một bước chuẩn bị tường minh ghi nhận các liên kết đó.

Bước chuẩn bị và bước cài đặt dùng chung khóa thao tác runtime. Quá trình cài đặt cũng yêu cầu các tác vụ launchd phải ở trạng thái unloaded, hoặc các systemd unit phải ở trạng thái inactive và không có tác vụ nào đang xếp hàng, đồng thời kiểm tra lại bằng chứng tiến trình trước khi ghi các tệp đang hoạt động. Kết quả truy vấn OS không xác định sẽ khiến quá trình cài đặt bị từ chối. Đối với cửa sổ bảo trì owner theo kế hoạch, trước tiên phải yêu cầu có một chứng chỉ khôi phục sẵn sàng, một guardian sẵn sàng không có thao tác đang chờ xử lý, và một lựa chọn runtime đã ổn định; một chứng chỉ có thể chuyển sang trạng thái sẵn sàng trước khi quá trình chuyển giao kết thúc.

Đối với cửa sổ bảo trì owner, hãy rà soát và dừng từng stack ứng dụng bằng `stack stop <project> <stack> --keep-infrastructure --dry-run`, sau đó thực thi cùng chế độ đó kèm theo digest rà soát của nó. Thao tác này giữ lại cơ sở dữ liệu, bộ nhớ đệm, các container khác của stack, quyền sở hữu và các bản phát hành đã chọn, đồng thời vô hiệu hóa bền vững việc tiếp tục chạy ứng dụng (application resume) và chặn các lượt khởi chạy từ watcher/khôi phục. Hãy xác nhận tiến trình đã thoát và kiểm tra mọi biên nhận trên từng nút trước khi tắt các dịch vụ owner native. Không thay thế bằng lệnh dừng toàn bộ stack khi kế hoạch yêu cầu hạ tầng phải tiếp tục sẵn sàng. Chỉ riêng các container được giữ lại không chứng minh được tính an toàn khi khôi phục ứng dụng hoặc schema dữ liệu; hãy thẩm định riêng các bản phát hành chính xác và khả năng khôi phục ở tầng nghiệp vụ (domain). Sau khi owner mới được xác minh, hãy khởi chạy tường minh các bản phát hành đã rà soát và kiểm tra tình trạng sức khỏe của chúng. Việc khởi động lại backend hoặc owner không được phép âm thầm đảo ngược trạng thái dừng bảo trì.

Owner chạy trong `dev.omnitron.owner` trên macOS hoặc `omnitron-owner.service` trên Linux. Dịch vụ daemon hiện có chạy một guardian, thực thể nắm giữ toàn bộ các thế hệ backend. Nó sử dụng cùng các hàm thay thế và khôi phục có chứng nhận như CLI. Các lệnh nâng cấp và khôi phục từ CLI được ủy quyền thông qua Unix socket riêng tư của nó, do đó một tiến trình kế nhiệm được khởi chạy từ shell không thể thoát khỏi sự giám sát của OS. Danh tính điều khiển riêng tư của backend đã chọn sẽ xác định instance home của nó trước khi tra cứu supervisor; một public socket tùy chỉnh không bao giờ bị chuyển hướng về instance mặc định của shell gọi lệnh. Quá trình khôi phục lấy instance từ checkpoint đã xác thực hoặc journal đã chứng nhận và kiểm tra thư mục thực thi của nó. Một guardian sẽ từ chối yêu cầu nâng cấp hoặc khôi phục của một instance khác. Không có endpoint HTTP công khai nào để lộ socket này.

Việc kiểm tra sức khỏe định kỳ của guardian không đại diện cho một thao tác của người vận hành. Một lệnh có thể giữ chỗ tiếp nhận (reserve admission) trong khi lượt kiểm tra chỉ đọc đó hoàn tất, tối đa mười giây. Lệnh thứ hai, thao tác khôi phục chủ động hoặc lệnh tắt sẽ bị từ chối. Quy trình tiếp nhận lặp lại các bước kiểm tra cô lập trước khi bắt đầu công việc. Một lệnh đã quá thời gian chờ sẽ không bao giờ được thực thi sau đó, và `operationPending` bao gồm cả lệnh đã giữ chỗ. Phần sửa lỗi nằm trong guardian: việc chỉ thay thế backend không thể cập nhật hành vi tiếp nhận của một guardian cũ hơn.

Trước khi chấp nhận owner được quản lý, backend sẽ xác minh các PID chính từ launchd/systemd native, tiến trình cha guardian của nó và, trên Linux, các cgroup tách biệt giữa owner và backend. Chỉ riêng các cờ cấu hình hoặc biến môi trường không thể xác lập sự cô lập. Các điểm đầu vào dịch vụ (service entry point) xác minh artifact đã ghim của chúng trước khi nạp runtime. Các ứng viên backend vẫn nằm trong nhóm tiến trình (process group) của guardian; các tiến trình owner và ứng dụng vẫn nằm trong dịch vụ tách biệt của chúng.

Nếu một backend bị sập, guardian chỉ khôi phục nó từ một checkpoint đã chứng nhận hoặc một lượt kích hoạt bị gián đoạn đã được ghi nhận. Nếu guardian bị sập, OS sẽ khởi động lại nó và các bước kiểm tra quyền sở hữu tương tự sẽ được áp dụng. Các lần thử khôi phục lại sử dụng cơ chế backoff có giới hạn và bảo toàn nguyên nhân khi không thể chứng minh trạng thái. Lệnh `omnitron service status` đọc dữ liệu chẩn đoán của guardian ngay cả khi backend không khả dụng; các tệp riêng tư `execution/supervisor.log`, `supervisor-state.json` và `backend-startup.log` cung cấp bằng chứng nền tảng. Một backend đang sống nhưng chưa được xác minh không bao giờ bị nhân bản hoặc bị tắt tự động.

Dịch vụ owner cố ý không tự khởi động lại sau khi gặp sự cố trong cùng một lần khởi động máy chủ (host boot). Một số ứng dụng kiểu cũ sử dụng các nhóm tiến trình riêng biệt, vì vậy một owner mới không thể giả định toàn bộ tiến trình của phiên bản tiền nhiệm đã biến mất. Một biên nhận bền vững (durable receipt) phân biệt giữa việc tắt sạch sẽ, một lần khởi động máy chủ mới và quyền sở hữu chưa chắc chắn. Hãy đối soát (reconcile) các tiến trình còn sống sót trước khi khôi phục owner; chỉ thay đổi biên nhận không phải là đối soát. Lệnh `omnitron down` thông thường sẽ dừng cả các dịch vụ lẫn các ứng dụng, và `omnitron up` khởi động lại chúng. Các lượt OS khởi động lại chỉ riêng backend sẽ giữ lại các ứng dụng khi có sẵn một checkpoint đã chứng nhận.

Đối với phạm vi system, hãy chuẩn bị với tư cách tài khoản sở hữu instance không phải root bằng `omnitron service install --scope system --prepare`, sau đó nhờ quản trị viên cài đặt các tệp unit đã rà soát tại các đường dẫn được báo cáo. Các system unit sẽ nêu rõ tên tài khoản đó. Không chuẩn bị runtime ứng dụng dưới quyền root hoặc sao chép secret vào các chỉ thị môi trường (environment directive) của unit. Bản ghi giám sát riêng tư lưu giữ các giá trị môi trường runtime bắt buộc; các định nghĩa unit chỉ mang đường dẫn instance.

### Di trú một nút Linux hiện có {#migrating-an-existing-linux-node}

Một daemon gắn kết chặt (coupled daemon) trực tiếp nắm giữ các tiến trình ứng dụng của nó. Lần chuyển đổi đầu tiên sang các dịch vụ hệ thống độc lập đòi hỏi một lượt khởi động lại ứng dụng có kiểm soát. Các lần thay thế **backend** tiếp theo sẽ giữ nguyên owner, các PID ứng dụng và các liên kết phụ thuộc runtime. Bản thân việc thay thế owner vẫn đòi hỏi một cửa sổ bảo trì.

Hãy chuẩn bị một bản sao đã niêm phong sử dụng tệp thực thi Node và các dependency đã cài đặt của nút đó. Trước khi dừng bất cứ thứ gì, hãy xác thực các trình đọc bootstrap ứng dụng, tình trạng sức khỏe vận hành, quyền truy cập private socket, danh tính supervisor native và môi trường đã lưu của nó. Lưu lại cấu hình cũ, các định nghĩa unit, thông tin đăng ký dự án và các bản sao lưu SQLite trực tuyến; chuẩn bị các unit owner/backend mới cùng một quy trình rollback cụ thể song song với bản cài đặt đang chạy.

Việc thay thế owner cũng đòi hỏi các bước kiểm tra khôi phục ứng dụng ở trạng thái nguội theo cả hai chiều. Hãy chạy quy trình tiếp nhận bản phát hành thông thường dựa trên các thông tin đăng ký dự án thực tế, đầu vào cấu hình và các gói lưu trữ đã chọn cho cả phiên bản ứng viên lẫn phiên bản rollback. Launch handle được giữ lại của một ứng dụng đang chạy không chứng minh được rằng một owner mới có thể nạp bản phát hành của nó sau khi các đầu vào đó thay đổi. Chỉ riêng các bước kiểm tra chuyển giao backend thành công không đủ để thẩm định khả năng khôi phục đó. Hãy giải quyết sai lệch khai báo (declaration drift) trước cửa sổ bảo trì; không bỏ qua bước xác minh digest trong quá trình khôi phục.

Các tiến trình con bootstrap và các pool sử dụng `cwd` đã khai báo của ứng dụng, và quay về thư mục dự án nếu không có. Các tệp bền vững thuộc về vị trí đó hoặc một thư mục dữ liệu được cấu hình tường minh, tuyệt đối không nằm trong runtime owner đã niêm phong. Hãy xác thực ranh giới này bằng các tiến trình con thực tế; một mã hash gói không thay đổi không biện minh được cho các thao tác ghi ngoài ý muốn vào cây thư mục runtime đã cài đặt.

Hãy bảo toàn tài khoản instance, thư mục home và các liên kết phụ thuộc ứng dụng hiện có. Việc chuyển đổi một bản cài đặt cũ do root sở hữu sang một tài khoản khác là một quá trình di trú riêng biệt: nó có thể ảnh hưởng đến các tệp ứng dụng, thông tin xác thực và quyền truy cập container. Luồng `service install --prepare` tự động vẫn tiếp tục yêu cầu tài khoản không phải root cho các bản cài đặt hệ thống mới. Quá trình di trú được quản trị viên rà soát đối với một instance hiện có do root sở hữu phải giữ lại tường minh danh tính đó và các đường dẫn điều khiển riêng tư; nó không cho phép chạy thêm daemon thứ hai hay dùng chung socket.

Trong cửa sổ bảo trì đã được phê duyệt, hãy tắt tính năng theo dõi tệp, dừng các ứng dụng một cách nhẹ nhàng (graceful), xác minh các tiến trình của chúng đã thoát, rồi mới cho dừng hẳn daemon cũ. Bật chế độ thực thi thường trú (resident execution), chọn runtime đã niêm phong và cài đặt hai dịch vụ được giám sát độc lập. Khởi động owner trước backend. Xác nhận lại danh mục ứng dụng ban đầu, tình trạng sức khỏe vận hành, chứng chỉ khôi phục đã sẵn sàng, các cgroup native tách biệt và cơ chế chuyển log bền vững trước khi chuyển sang nút khác.

Hãy lập kế hoạch riêng cho việc khởi động tiến trình và trạng thái sẵn sàng của miền nghiệp vụ (domain readiness). Một bộ xử lý luồng (stream processor) có thể đang trực tuyến trong khi vẫn đang tái tạo một cửa sổ quan sát hoàn chỉnh; một kết nối khỏe mạnh hoặc PID đang chạy không phải là bằng chứng cho thấy đầu ra của nó có thể sử dụng được. Hãy thiết lập ngân sách thời gian chấp nhận dựa trên yêu cầu dữ liệu thực tế, độ trễ khởi động và nhịp lấy mẫu của khối lượng công việc. Ví dụ, một cửa sổ đầu vào năm phút có thể cần thêm một phút trọn vẹn ở vùng biên. Một ngưỡng chờ kiểm tra sức khỏe chung chung là bốn phút sẽ ép buộc thực hiện rollback không cần thiết và tạo ra khoảng trống thứ hai trong luồng đầu vào đó.

Hãy ghi nhận lượt kiểm tra đang chờ mới nhất, lý do và thời gian chờ đã trôi qua. Một kết nối thành công sau đó sẽ thay thế lỗi socket trước đó trong kết quả chẩn đoán; không báo cáo lỗi cũ đó khi sức khỏe miền nghiệp vụ mới là yếu tố cản trở thực sự. Giữ nguyên kết quả kiểm tra sức khỏe ban đầu và tạm giữ các đầu ra phụ thuộc cho đến khi nó đạt yêu cầu. Tuyệt đối không ngụy tạo tính đầy đủ, phát lại dự báo bị bỏ lỡ, hoặc khởi động lại liên tục một collector đang khỏe mạnh chỉ để xóa cảnh báo cửa sổ dữ liệu. Hãy đưa các yêu cầu sẵn sàng tương tự vào bước xác minh rollback. Nếu việc khôi phục runtime đã thành công nhưng trạng thái sẵn sàng dữ liệu vẫn đang chờ, hãy báo cáo riêng hai trạng thái đó và xác minh khôi phục trước khi đóng hồ sơ bảo trì.

Thao tác rollback khôi phục lại quyền sở hữu dịch vụ, cấu hình và runtime đã giữ lại. Trước tiên, nó phải chứng minh được rằng owner mới và các tiến trình ứng dụng của nó đã dừng. Hãy giữ lại các log mới ghi, các xác nhận sao chép (replication acknowledgment) và dữ liệu ứng dụng: không khôi phục đè bản chụp nhanh (snapshot) SQLite trước thời điểm chuyển đổi lên trên chúng. Giữ lại runtime và các execution journal của lần chuyển đổi thất bại để phục vụ chẩn đoán.

Quá trình triển khai ứng dụng từ xa nhận diện một backend được quản lý, đã niêm phong và ổn định thông qua runtime đã chọn, tiến trình cha guardian native và các cgroup tách biệt giữa owner/backend. Một lựa chọn cũ lỗi thời hoặc tiến trình không khớp sẽ bị từ chối. Quy trình `fleet upgrade` gắn kết chặt (coupled) sẽ từ chối một nút được giám sát độc lập trước khi dừng hoặc liên kết lại bất kỳ ứng dụng nào. Hãy dùng `fleet rollout` cho các backend được quản lý từ xa đã đăng ký và dùng `backend upgrade <sealed-runtime>/packages/0/dist` cho supervisor cục bộ. Giữ lại các framework bundle vẫn đang được ứng dụng tham chiếu.

## Metadata checksum trên các migration hiện có {#checksum-metadata-on-existing-migrations}

Việc thêm một checksum được khai báo vào một procedural migration hiện có không làm thay đổi thao tác schema của nó. Kiểm tra tương thích dùng chung cho cả lựa chọn nguội (cold selection) và thay thế backend chỉ chấp nhận thay đổi này khi toàn bộ tệp và thư mục migration không đổi, đồng thời cú pháp thực thi của registry giống hệt nhau sau khi loại bỏ các thuộc tính checksum dạng literal đó. Tên, thứ tự, các binding `up`/`down` được import và các tham chiếu SQL migration phải giữ nguyên. Các entry động, phần thân bị thay đổi, hook, câu lệnh bổ sung và việc thay thế một checksum đã được khai báo từ trước đều bị từ chối. Quá trình kiểm tra phân tích cú pháp các registry mà không import chúng hay thực thi mã migration.

Một guardian phiên bản cũ hơn vẫn so sánh toàn bộ registry theo từng byte. CLI của bản ứng viên sẽ giải thích giới hạn này trước khi thực hiện drain bất kỳ thành phần nào. Hãy sử dụng [quy trình chuyển đổi guardian hiện có](#updating-the-guardian) để cài đặt một guardian hỗ trợ `migrationChecksumMetadata: 1`, giữ nguyên backend đã chọn, execution owner và các tiến trình ứng dụng. Sau đó chạy lại `backend upgrade --check` và thực hiện chuyển đổi backend đã được rà soát. Thao tác này không yêu cầu thay thế owner; các thay đổi năng lực khác của owner vẫn là một tác vụ bảo trì riêng biệt.

Không có hàng lịch sử migration nào bị ghi đè hoặc tiếp nhận lại bởi kiểm tra tương thích này. Các checksum null trong lịch sử vẫn giữ nguyên trạng thái chưa xác định, bao gồm cả thời gian thực thi ban đầu của chúng. Việc rollback về một registry cũ hơn có thể loại bỏ các khai báo checksum, nhưng không bao giờ xóa các checksum đã được ghi nhận khỏi cơ sở dữ liệu. Runtime cũ hơn đó có thể không xác minh được các khai báo này; nó không được phép báo cáo kết quả đó như một bằng chứng toàn vẹn mới. Các thay đổi về SQL/schema vẫn yêu cầu một schema plan riêng biệt như mô tả dưới đây.

## Mở rộng schema tương thích {#compatible-schema-expansion}

Thay đổi schema và thay thế backend là hai thao tác tách biệt. Lệnh `omnitron backend schema prepare` đọc cơ sở dữ liệu của master đang chạy và lưu lại một kế hoạch nội bộ (private plan); lệnh `omnitron backend schema apply` áp dụng hoặc tiếp tục kế hoạch đó dưới cùng một Kysera advisory lock như các migration thông thường của Omnitron.

Nếu launcher đang hoạt động có từ trước khi các lệnh này xuất hiện, hãy gọi trực tiếp bản ứng viên đã được xác minh: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Việc chỉ cài đặt một artifact không tự động chọn nó hoặc cập nhật launcher đang chạy. Sau khi kích hoạt backend thành công, launcher ổn định sẽ sử dụng bản phát hành đã được chọn.

Trước khi chuẩn bị, hãy kích hoạt một cầu nối tương thích (compatibility bridge) hỗ trợ giao thức mở rộng schema phiên bản 1 trong khi vẫn giữ nguyên migration registry hiện tại. Đối với các dịch vụ độc lập, hãy cập nhật guardian lên phiên bản hiểu được schema plan. Cả hai bước đều giữ nguyên execution owner và các tiến trình ứng dụng. Một backend cũ không có giao thức tương thích sẽ bị từ chối.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Bước chuẩn bị sẽ cài đặt bản ứng viên đã được niêm phong (sealed candidate) mà không chọn hay chạy nó làm backend. Từ Omnitron 0.4.13, bước này sử dụng cùng cơ chế rà soát quyền sở hữu mới nhất như bàn giao backend: một bản sao lưu đã biết thuộc quyền sở hữu cục bộ có thể tiếp tục chạy trong khi cơ sở dữ liệu được kiểm tra. Quá trình rà soát này không hủy bản sao lưu cũng không chứng nhận khả năng khôi phục. Việc áp dụng schema vẫn yêu cầu một chứng chỉ khôi phục trạng thái nhàn rỗi (idle recovery certificate) hiện hành; riêng bước chuẩn bị không cấp quyền thực thi bất kỳ DDL nào. Kế hoạch ghi nhận đầy đủ cả hai mã băm runtime, instance, danh tính cơ sở dữ liệu PostgreSQL và schema thực tế, các phần thân migration không đổi, registry theo đúng thứ tự, các checksum mới chính xác, lịch sử hiện tại và owner được giữ lại. Kế hoạch không chứa mật khẩu cơ sở dữ liệu. Chỉ những migration được khai báo rõ ràng là mở rộng tương thích ngược trong chính sách đã rà soát của bản ứng viên mới đạt điều kiện. Chỉ có tên tệp mới là chưa đủ. Chính sách phát hành của bản 0.4.13 bao gồm kết quả biên nhận sao chép (replication receipt outcomes), lịch sử chỉ số (metric history), cluster lease và các bản ghi tiếp nhận pipeline có thể null (nullable pipeline admission records). Mỗi bản ứng viên khai báo các phần mở rộng được hỗ trợ trong `schema-expansion-policy.ts`. Việc rollback runtime vẫn giữ lại các cột được thêm mới cùng dữ liệu của chúng. Nó không được phép chạy một down migration mang tính phá hủy để xóa các yêu cầu đã được rà soát hoặc lịch sử khôi phục. Hãy kiểm định runtime rollback được giữ lại dựa trên schema đã mở rộng và public DTO projection của nó.

Bước áp dụng (`apply`) xác minh lại instance đang chạy và lựa chọn hiện tại. Nó phát hành bền vững biên nhận tương thích chính xác **trước khi** thực thi DDL, sau đó kiểm tra lại lịch sử trên kết nối đã khóa của Kysera. Thời gian chờ lấy khóa cơ sở dữ liệu được giới hạn tối đa năm giây cho mỗi khóa và sáu mươi giây cho từng câu lệnh; một cơ sở dữ liệu bị chặn sẽ trả về lỗi chứ không chờ schema vô thời hạn. Nếu bộ điều phối bị gián đoạn, một kế hoạch đã được phê duyệt có thể vẫn còn lưu lại: hãy chạy lại đúng lệnh `apply` đó. Các phần bổ sung đã được commit sẽ được nhận diện qua checksum đã ghi nhận và không bị chạy lại. Các thay đổi lịch sử không liên quan, sai lệch (drift), thiếu định nghĩa hoặc khác cơ sở dữ liệu sẽ làm dừng thao tác.

Nhật ký daemon hiện lưu các checksum nội dung mới thông qua cột checksum có thể null của Kysera. Các tên, dấu thời gian hiện có và các checksum cũ chưa xác định vẫn giữ nguyên không đổi; điều này không chứng thực hồi tố cho mã nguồn cũ. Việc kiểm tra chỉ đọc không bao giờ tạo cột này. Trong quá trình thiết lập migration, Kysera sẽ thêm cột đó trong khi đang giữ khóa hiện có của mình. Nhật ký đã triển khai và danh tính khóa vẫn được giữ nguyên.

Một runtime tương thích chỉ chấp nhận lịch sử migration tương lai khi có một biên nhận nội bộ khớp với artifact bất biến của chính nó, các phần thân migration gốc, danh tính cơ sở dữ liệu và mọi checksum tương lai quan sát được. Cơ chế này cũng hỗ trợ khởi động nguội lại (cold restart) sau khi một migration đã commit nhưng bộ điều phối bị dừng trước khi đánh dấu kế hoạch hoàn tất. Các hàng tương lai không xác định hoặc thiếu checksum đều bị từ chối. Một runtime tương thích không thể rollback các migration không thuộc quyền sở hữu của nó.

Trong các bản build có chứa `d52ccdde`, cảnh báo **Linux storage degraded** bổ sung PostgreSQL migration `018_host_storage_alert` trên master và migration `002_host_storage_alert` trên các node SQLite. Trước khi mở rộng, hãy chạy một backend tương thích có khả năng phân biệt giữa các cảnh báo được tạo cục bộ và các sự kiện nhận từ một node đã xác thực. Omnitron sẽ xác minh thành phần ghi được giữ lại và phần thân migration chính xác. Một sự kiện trước đó không thể xác định được nguồn gốc sẽ vẫn nằm trong lịch sử với trạng thái chưa xác minh. Master ràng buộc schema mới với cả hai runtime đã niêm phong trong biên nhận cục bộ của nó. Một node SQLite áp dụng migration của mình khi khởi động và có thể quay lại backend tương thích đó với toàn bộ lịch sử cục bộ nguyên vẹn.
[Chẩn đoán lưu trữ máy chủ](./diagnostics.md#host-storage-health)

Để quay lại cầu nối được giữ lại, hãy dùng lệnh `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Schema vẫn giữ nguyên trạng thái đã mở rộng. Cả nâng cấp và rollback đều xác thực lại kế hoạch đã áp dụng và cơ sở dữ liệu; `--schema-plan` không phải là một tùy chọn ghi đè tương thích chung. Hãy lưu giữ kế hoạch, biên nhận, chỉ mục biên nhận và cả hai bản phát hành đã niêm phong chừng nào vẫn còn nhu cầu rollback.

Từ Omnitron 0.4.13, một managed instance đang dừng có thể chọn một runtime đã cài đặt bằng cách sử dụng cùng bằng chứng đã áp dụng đó:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Cơ sở dữ liệu được kiểm tra thông qua môi trường được quản lý nội bộ. Tệp nhị phân rollback gốc vẫn được ghim cố định; một bản ứng viên đã sửa lỗi phải giữ nguyên toàn bộ cây migration cho master và node của bản đích. Phê duyệt đã phát hành, danh tính cơ sở dữ liệu, thứ tự registry, các checksum và lịch sử đều được xác thực lại. Quá trình kiểm tra sử dụng các phiên PostgreSQL chỉ đọc. Không có DDL hay phê duyệt mới nào được ngầm định. Yêu cầu dịch vụ phải dừng như bình thường và quy trình rà soát hạ tầng vẫn được áp dụng. Các định dạng lưu trữ bền vững khác, chẳng hạn như một bản sao lưu chưa xác định đã được rà soát, có thể độc lập ngăn cản một backend cũ hơn ngay cả khi SQL schema của nó tương thích.

Sau một lần rollback ở tầng ứng dụng, schema bổ sung có thể đã được commit sẵn. Đối với một bản ứng viên đã sửa lỗi có **các định nghĩa migration giống hệt nhau**, hãy chuẩn bị một ràng buộc mới từ kế hoạch đã áp dụng được giữ lại:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Bước chuẩn bị sẽ xác minh các runtime đã niêm phong ban đầu, danh tính cơ sở dữ liệu, thứ tự registry, các phần thân migration, các checksum và toàn bộ lịch sử thực thi. Nó giữ nguyên đường cơ sở ban đầu; các checksum cũ chưa xác định vẫn giữ nguyên trạng thái chưa xác định. Việc áp dụng ràng buộc mới sẽ lấy cùng một khóa migration và không thực hiện DDL nào khi phần mở rộng đã được rà soát đã hoàn tất sẵn. Một kế hoạch chưa hoàn tất phải được tiếp tục trước; mọi migration mới, lịch sử bị thay đổi hoặc runtime rollback lạ đều bị từ chối. Kế hoạch và biên nhận ban đầu vẫn sẵn có để kiểm toán và rollback.

Quy trình làm việc này hiện chỉ bao phủ các mở rộng PostgreSQL trên master. Các chuyển đổi SQLite cục bộ trên node, các thay đổi schema mang tính phá hủy, thay đổi thứ tự và chỉnh sửa phần thân các migration đã triển khai cần một đợt triển khai riêng biệt. Không có endpoint Console công khai nào có thể thực thi các schema plan hoặc artifact cục bộ.

## Cập nhật guardian {#updating-the-guardian}

`omnitron backend guardian` quản lý guardian độc lập với việc chọn backend và execution owner. Đối với các user service được hỗ trợ và các Linux system service thuộc quyền root đã đạt chuẩn, `omnitron backend guardian prepare` lưu một kế hoạch và `omnitron backend guardian apply` áp dụng hoặc tiếp tục kế hoạch đó:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Hãy truyền thư mục gốc của runtime đã đóng gói (sealed runtime root) cho `guardian prepare`, không truyền thư mục con `packages/0/dist` của nó. Thư mục đã biên dịch đó là đầu vào cho `backend upgrade`; trình cài đặt guardian tự phân giải các tệp của riêng nó từ runtime manifest. Việc khôi phục (rollback) đã được rà soát sẽ sử dụng artifact được ghi nhận cho từng vai trò khi các bản phát hành này khác nhau.

Sử dụng management runtime có hỗ trợ `--check`. Lệnh này đọc kế hoạch đã chuẩn bị và kiểm tra lại backend được chọn, owner, danh mục ứng dụng (inventory), các tác vụ đang chờ xử lý, native unit và ranh giới dừng trên Linux mà không bắt đầu quá trình chuyển đổi. Hãy rà soát `phase: prepared` và `checked: true` trước khi phê duyệt. Một kế hoạch đã hoàn tất sẽ trả về biên nhận trước đó với `checked: false`, vốn không phải là một lượt kiểm tra mức độ sẵn sàng mới. Bước apply sẽ thực hiện lại các kiểm tra này dưới installation lease.

Sau khi rà soát bằng chứng hiện tại, hãy áp dụng riêng chính kế hoạch đó.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Nếu launcher đã cài đặt có từ trước khi các lệnh này ra đời, hãy gọi trực tiếp tệp thực thi `node` của bản ứng viên và `packages/0/dist/cli/omnitron.js`. Bước chuẩn bị sẽ xác minh và cài đặt management runtime đã đóng gói, ghi nhận tệp unit đang được nạp cùng các danh tính owner/ứng dụng hiện tại, rồi lưu một kế hoạch riêng tư. Bước này không dừng các dịch vụ. Bản ghi chứa cấu hình supervision và unit gốc để phục vụ khôi phục; không được công khai nội dung của nó.

Backend đang phục vụ cung cấp đường dẫn public socket của nó thông qua dịch vụ điều khiển riêng tư có xác thực. Việc đọc cấu hình này không yêu cầu chứng chỉ khôi phục. Với `backupHandoffProtocol: 1`, kế hoạch cũng ghi nhận chính xác các lượt sao lưu thuộc quyền sở hữu cục bộ mà quá trình chuyển đổi có thể hủy. Bước chuẩn bị và `--check` chỉ kiểm tra các tác vụ này. Các tác vụ khôi phục (restore), kết quả chưa xác định và các tác vụ chưa được xác nhận quyền sở hữu cục bộ vẫn là yếu tố chặn.

Bước apply truyền các tham chiếu đã được rà soát vào quy trình bàn giao backend thông thường. Một lượt thử đã kết thúc sẽ được ghi nhận trạng thái mà không chạy lại; một lượt thử đang hoạt động mới hoặc đã thay đổi sẽ đòi hỏi một kế hoạch mới. Sau khi rút cạn (drain) các bản sao lưu đã được phê duyệt, backend lấy checkpoint nghiêm ngặt của nó và ghi nhận một ý định kích hoạt (activation intent). Chỉ khi đó Omnitron mới dừng job OS gốc của guardian, thay thế unit và cấu hình riêng tư của nó, rồi khởi động guardian mới. Bản phát hành backend hiện tại được khôi phục với một controller epoch mới. Các tiến trình owner và ứng dụng vẫn giữ nguyên trong job riêng biệt của chúng. Các yêu cầu từ CLI và Console sẽ tạm dừng trong lúc quyền điều khiển backend được khôi phục.

Nếu phản hồi của bước chuẩn bị bị thất lạc, kế hoạch vẫn ở trạng thái `preparing`. Khi tiếp tục chính kế hoạch đó, hệ thống phải quan sát controller ticket gốc của nó; hệ thống không bao giờ lặp lại một bước chuẩn bị chưa được xác nhận hoặc suy diễn thành công từ việc thiếu phản hồi.

Một pool có thể tái tạo (recycle) một worker trong khi kế hoạch đang chờ rà soát. Nếu bước kiểm tra chỉ đọc từ chối danh mục đã thay đổi trước khi thu hồi (retirement), hãy chuẩn bị một kế hoạch mới và rà soát PID cùng bằng chứng danh mục mới của nó. Hãy giữ lại biên nhận cũ. Một thay đổi xảy ra sau khi quá trình chuyển đổi đã bắt đầu đòi hỏi phải kiểm tra pha và checkpoint ban đầu của nó.

Kế hoạch có thể tiếp tục lại được: hãy chạy lại đúng lệnh `apply` đó sau khi trình điều phối bị gián đoạn. Lệnh này từ chối các unit đã thay đổi, owner khác đi, danh mục ứng dụng thay đổi hoặc một lần kích hoạt xung đột. Một kế hoạch đã hoàn tất sẽ trả về biên nhận gốc mà không khởi chạy tiến trình khác; hãy dùng `omnitron backend status` để xem trạng thái hiện tại. Để quay lại một guardian trước đó, hãy chuẩn bị một kế hoạch mới cho sealed runtime được giữ lại của nó. Không có bước di chuyển cơ sở dữ liệu nào được thực hiện, và các kiểm tra tương thích của bản backend ứng viên vẫn có hiệu lực.

Việc thay thế guardian hỗ trợ các user service launchd/systemd và các Linux system service thuộc quyền root có unit đã được nạp và có thể dừng độc lập. Đối với phạm vi hệ thống (system scope), bước chuẩn bị kiểm tra unit đã cài đặt, tệp thực thi của nó, khả năng lan truyền tín hiệu dừng (stop propagation), các hook và drop-in. Bước apply kiểm tra lại các thuộc tính này và giữ nguyên tài khoản, môi trường và thư mục làm việc của unit. Hãy chuẩn bị và rà soát một kế hoạch guardian riêng cho các bản cài đặt có từ trước cơ chế bàn giao fleet có rào chắn (fenced fleet handoff). Việc cập nhật runtime của execution owner vẫn yêu cầu một khung thời gian bảo trì ứng dụng.

Trên Linux, toàn bộ cgroup của guardian chỉ được chứa guardian và backend đã ghi nhận, không có các nhóm con (descendant) đang có tiến trình. Một thông báo từ chối sẽ báo cáo nhóm tương đối và các PID kỳ vọng/quan sát được tách biệt với trạng thái nhóm bị đóng băng (frozen) hoặc mơ hồ. Một lượt kiểm tra sức khỏe có thể khởi tạo ngắn hạn một tiến trình khác trong nhóm gốc. Trong quá trình chuẩn bị, Omnitron có thể chờ tối đa 1,5 giây giữa các lần kiểm tra đầy đủ khi cả hai tiến trình ban đầu đều đang hiện diện. Hệ thống xác minh cùng vòng đời tiến trình (process lifetime) và chỉ chấp nhận kế hoạch sau khi tiến trình phụ kia rời đi. Nếu việc từ chối vẫn tiếp diễn, hãy kiểm tra các PID được báo cáo. Một tiến trình bị thiếu, một nhóm con đang có tiến trình hoặc trạng thái nhóm mơ hồ sẽ làm lượt kiểm tra thất bại. Bước rà soát và apply kiểm tra phạm vi hiện tại ngay lập tức, bao gồm cả kiểm tra trước khi dừng unit.

Nhân hệ điều hành định nghĩa `cgroup.procs` là một tập hợp tiến trình không có thứ tự và có thể lặp lại một PID trong lúc đọc. Trình đọc chuẩn hóa thứ tự và các mục bị lặp trong khi vẫn giữ nguyên việc từ chối nghiêm ngặt đối với các tiến trình thừa hoặc thiếu. Vòng đời tiến trình, danh tính tệp thực thi và tư cách thành viên cgroup được kiểm tra độc lập hai lần; việc chuẩn hóa không miễn trừ các kiểm tra đó. Xem [giao diện cgroup v2 của Linux](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Trình giám sát recovery checkpoint thử lại một lần sau 250 ms đối với snapshot đang bận. Điều này tránh việc lấy mẫu lặp đi lặp lại một đợt rút cạn metrics ngắn tại cùng một pha của chu kỳ năm giây dùng chung. Một owner đang bận không bao giờ được chứng nhận: thế hệ controller (controller generation), các tác vụ đang thực thi (in-flight operations) và phiên bản quyền sở hữu (ownership revision) vẫn phải khớp nhau. Trạng thái bận kéo dài vẫn giữ ở `pending`, và việc dừng trình giám sát sẽ hủy lần thử lại đã lên lịch.

## Ranh giới tắt owner {#owner-shutdown-boundaries}

Cập nhật owner là một tác vụ bảo trì tách biệt với bàn giao backend. Hãy rút cạn (drain) các ứng dụng thông qua dịch vụ điều khiển owner riêng tư, xác minh PID của chúng đã thoát, yêu cầu tắt owner một cách êm đẹp (graceful shutdown), và chờ biên nhận sạch bền vững (durable clean receipt) của nó trước khi gỡ nạp (unload) hoặc thay thế dịch vụ gốc của hệ điều hành. Hết thời gian chờ (timeout) là một quá trình chuyển đổi thất bại; không được khởi động owner thứ hai hoặc chuyển sang máy chủ tiếp theo.

Các unit owner systemd mới sử dụng `SendSIGKILL=no` trong khi vẫn giữ cgroup của chúng và `Restart=no`. Việc hết thời gian chờ dừng sẽ để lại các tiến trình chưa được xử lý cho quy trình khôi phục tường minh; điều đó không cho phép buộc dừng (forced kill). Các unit đã cài đặt trước đó vẫn giữ nguyên thiết lập cũ cho đến khi có bản cập nhật unit được rà soát. launchd giữ nguyên thời gian chờ hữu hạn của hệ điều hành: hãy hoàn tất bước tắt êm đẹp riêng tư trước khi gỡ nạp job của nó, thay vì đặt thời gian chờ tắt hệ thống vô hạn.

Owner ghi log các giai đoạn tắt (`watchers`, `applications`, `processes`, `state`,
`logs`, `rpc`, `storage`, `complete`). Lỗi khi dừng ứng dụng không làm bỏ qua nỗ lực chấm dứt trình quản lý tiến trình (process-manager) cuối cùng. Bất kỳ bước dừng ứng dụng, rút cạn trình quản lý, chấm dứt tiến trình hoặc lưu bền vững nào thất bại đều ngăn không cho tạo biên nhận sạch; các lần gọi tắt lặp lại vẫn giữ nguyên kết quả thất bại đó. Vòng đời PID gốc và các nhóm tiến trình trống vẫn phải được xác minh độc lập. Lời gọi `stopAll` công khai của ứng dụng vẫn giữ cho trình quản lý ở trạng thái dùng được; chỉ owner/lifecycle mới thực hiện việc tắt kết thúc vòng đời (terminal shutdown) của nó. Hãy giữ nguyên biên nhận không sạch và native journal. Quá trình khôi phục đòi hỏi bằng chứng về vòng đời owner đã ghi nhận, danh mục ứng dụng đã dừng và các nhóm tiến trình OS trống; chỉ thay đổi một biên nhận không bao giờ là bằng chứng. Hãy giữ lại bằng chứng đó và biên nhận gốc khi ghi nhận một lần đối soát tường minh (explicit reconciliation).

Tính năng đối soát sự cố tường minh (explicit crash reconciliation) hỗ trợ launchd trên macOS và các systemd system service trên Linux. CLI đóng dấu (seal) quan sát gốc từ hệ điều hành trước một đợt rút cạn được phê duyệt riêng, rồi xác minh lại nó trước khi cấp một xác nhận dùng một lần. Bước chuẩn bị yêu cầu mọi danh tính owner trước đó đã ghi nhận đều phải được chứng minh là đã kết thúc và không còn owner socket nào đang sống. Một backend/guardian còn tồn tại cùng socket của nó vẫn nằm trong danh mục đã đóng dấu; chúng không ngăn cản việc chuẩn bị một kế hoạch có thể rà soát. Chúng phải được dừng lại, cùng với tất cả tiến trình và socket ứng dụng đã ghi nhận, trước khi cấp xác nhận. Bước chuẩn bị không bao giờ cấp phép rút cạn hoặc khởi động một owner mới. Owner thay thế kiểm tra cùng bằng chứng đó dưới khóa nhân hệ điều hành theo bộ mô tả kế thừa (`lockf` trên macOS, `flock` trên Linux). Khi helper thoát, khóa vẫn được giữ bởi Node; khi tiến trình chết, khóa được giải phóng mà không cần xóa tệp khóa cũ (stale lock-file). Biên nhận không sạch ban đầu vẫn còn nguyên vẹn, và một bản ghi tiêu thụ bền vững (durable consumption record) ngăn chặn việc phát lại (replay) khi quá trình công bố xác nhận bị gián đoạn.

Bằng chứng trên macOS ràng buộc launchd domain và boot-session UUID, danh tính thời điểm sinh PID (PID birth identity), các tiến trình con/cháu quan sát được, các nhóm tiến trình còn giữ lại và các Unix socket trong thư mục thực thi. Nó bao gồm cả các worker không phải Node. Các rào chắn máy chủ và vòng đời tiến trình dùng chung `kern.bootsessionuuid` ổn định; chuỗi văn bản `kern.boottime` kiểu cũ thay đổi không bao giờ là bằng chứng cho việc khởi động lại máy. Một biên nhận bẩn (dirty receipt) kiểu cũ được giữ nguyên và chỉ có thể được gắn với UUID hiện tại thông qua đối soát đóng dấu tường minh. Các biên nhận tắt sạch kiểu cũ vẫn hợp lệ cho khởi động thông thường; quá trình ghép nối log vẫn giữ lại các trình ghi (writer) kiểu cũ đang sống không thể so sánh trực tiếp. Thời điểm sinh tiến trình được thu thập theo UTC thông qua một hợp đồng danh tính dùng chung cho khôi phục log, bằng chứng owner gốc và điều phối triển khai (rollout). Một danh tính theo giờ địa phương kiểu cũ vẫn mang tính mơ hồ khi PID của nó còn sống; việc thay đổi múi giờ của bên quan sát không thể chứng minh tiến trình đã chết hoặc giải phóng rào chắn cập nhật. Các kế hoạch khôi phục macOS mới sử dụng giao thức 2, vì vậy các công cụ khôi phục cũ hơn sẽ từ chối chúng thay vì diễn giải sai danh tính UTC. Hãy sử dụng công cụ khôi phục và owner hiện tại cho kế hoạch như vậy; một owner kiểu cũ đòi hỏi một quy trình khôi phục tương thích được rà soát riêng. Các rollout journal giữ lại một trường thời điểm sinh kiểu cũ mang giá trị null bên cạnh vòng đời chuẩn tắc để các backend cũ hơn vẫn thận trọng giữ lại một trình ghi đang sống trong lúc rollback. Khác với cgroup trên Linux, các nhóm tiến trình không thể phát hiện một tiến trình chưa được ghi nhận đã tách ra (detach) và đổi tiến trình cha (reparent) trước khi quan sát. Hãy cung cấp đầy đủ nhóm đối tượng đã ghi nhận và kiểm tra độc lập quá trình rút cạn; các quan sát gốc không đầy đủ sẽ từ chối việc khôi phục. Quá trình khôi phục không bao giờ gửi tín hiệu tới tiến trình hoặc nhận lại handle của chúng. Xem [quy trình khôi phục qua CLI](./cli.md#recover-after-an-execution-owner-crash).

## Thay đổi định tuyến log của owner {#changing-owner-log-routing}

Một launchd unit được tạo bởi Omnitron hiện tại sẽ giữ lại stdout có cấu trúc cùng với stderr; systemd sử dụng native journal. Xem [journal của owner và supervisor](./observability.md#owner-and-supervisor-journals) để biết các đường dẫn và ranh giới lưu giữ. Các launchd unit được tạo trước đây có thể vẫn chứa `StandardOutPath=/dev/null`.

Đối với chỉnh sửa chỉ liên quan đến ghi log, hãy giữ nguyên chính xác owner runtime, tệp thực thi Node, các tham số, môi trường và chính sách khởi động lại. Sao lưu unit đã cài đặt và chỉ thay đổi đích stdout của nó. Chuẩn bị sẵn phương án rollback trước khi gỡ nạp job: chỉ sửa tệp plist trên đĩa sẽ không khắc phục được stdout của owner đang chạy. Dừng backend và owner một cách êm đẹp, xác minh biên nhận tắt sạch của owner, nạp lại job đã sửa, rồi khôi phục backend và chính xác danh mục ứng dụng. Xác nhận các bản ghi JSON mới và stderr đã đi tới đích. Nếu quá trình khởi động hoặc sức khỏe ứng dụng gặp lỗi, hãy dừng các job ứng viên một cách êm đẹp và nạp lại unit đã lưu với cùng runtime đã ghim. Bảo toàn các cơ sở dữ liệu và dữ liệu thử nghiệm; không khôi phục bản chụp (snapshot) cơ sở dữ liệu cũ đè lên các lượt ghi mới. Một lần tắt owner không chắc chắn đòi hỏi phải đối soát, chứ không phải tự động khởi chạy một owner thứ hai.

## Các RPC client dài hạn {#long-lived-rpc-clients}

Backend cũng kết nối lại với execution owner thường trú sau khi một private socket bị ngắt. Mỗi kết nối sẽ kiểm tra lại quyền sở hữu và phân quyền của socket, sau đó xác minh danh tính owner trước khi gửi các con trỏ sự kiện được giữ lại, xác nhận (acknowledgment) hoặc các thao tác thay đổi trạng thái (mutation). Một owner khác không bao giờ được tiếp quản tự động. Quá trình poll quan sát (observation polling) sử dụng transport riêng với thời hạn yêu cầu (request deadline) là bốn giây; một yêu cầu giám sát chậm không thể tích tụ các lượt poll bị bỏ dở hoặc làm gián đoạn một thao tác ứng dụng chạy dài. Lỗi xác nhận sẽ phát sinh một chẩn đoán riêng biệt với lỗi quan sát. Cả hai đều được giải quyết sau khi thao tác tương ứng thành công.

Các yêu cầu quan sát đồng thời dùng chung một thao tác đang chờ. Việc kích hoạt phát lại (replay) sẽ chờ thao tác đó hoàn tất, bao gồm cả việc lưu trữ bền vững và xác nhận, thay vì trả về sớm chỉ vì một lượt poll định kỳ đã đang chạy. Một thao tác ghi hoặc xác nhận thất bại vẫn để lại bản ghi trong journal của owner và phát sinh chẩn đoán gửi dữ liệu (delivery diagnostic); chỉ riêng việc hoàn tất một lượt quan sát không phải là bằng chứng cho việc gửi dữ liệu bền vững.

Các client do `createDaemonClient()` trả về và fleet TCP client sẽ kết nối lại ở lần gọi tiếp theo sau khi backend ngắt kết nối. Các service handle lấy được bằng `client.service(name)` vẫn sử dụng được: mỗi lần gọi sẽ phân giải service trên kết nối hiện tại. Netron vẫn nắm quyền khám phá dịch vụ (discovery), tuần tự hóa (serialization), thuộc tính từ xa (remote properties) và transport luồng (stream transport).

Các lời gọi `Netron.connect(address)` lặp lại hoặc đồng thời sẽ dùng chung một peer bền vững trên instance đó. Một lần thay thế tường minh sẽ hủy bộ đếm kết nối lại đã lên lịch trước đó nhưng không còn hiệu lực. Các principal tách biệt hoặc các kết nối thuộc sở hữu độc lập đòi hỏi các instance Netron riêng biệt với ID duy nhất.

Quá trình bắt tay (handshake) của binary transport có thời gian tồn tại hữu hạn. Sự kiện ngắt kết nối sẽ từ chối ngay lập tức một kết nối chưa hoàn tất; việc dừng Netron sẽ hủy các quá trình handshake đang chờ và các bộ đếm kết nối lại. Một sự kiện ngắt kết nối đến muộn từ kết nối trước đó không thể xóa một peer thay thế có cùng danh tính.

Một lời gọi hàm (invocation) đã được gửi đi khi kết nối gặp sự cố sẽ bị từ chối ngay lập tức với `TransportLostError`, kèm theo `pendingPacketId` của nó. Đây là một kết quả không xác định, không phải lỗi quá thời gian chờ yêu cầu (request timeout). **Nó không bao giờ được tự động phát lại:** việc thiếu phản hồi không chứng minh rằng một thao tác thay đổi trạng thái (mutation) chưa được commit. Hãy kiểm tra ID thao tác hoặc trạng thái hiện tại trước khi quyết định có gửi lại hay không. Các luồng trực tiếp (live stream) và tham chiếu thuộc sở hữu của kết nối cũ phải được consumer của chúng mở lại.

Trong quá trình bàn giao có trật tự (orderly handoff), các yêu cầu và tác vụ mới sẽ nhận được thông báo từ chối `SHUTTING_DOWN` rõ ràng trong khi các công việc đã được tiếp nhận hoàn tất nốt (drain). Một lần ngắt kết nối cưỡng bức vẫn có thể khiến phản hồi không khả dụng. Việc gửi log và metric đã lưu trữ bền vững là một giao thức tách biệt: các journal/outbox giữ lại ID gốc cho đến khi commit cơ sở dữ liệu được xác nhận, nhờ đó các xác nhận bị mất có thể được phát lại một cách an toàn. Xem [thu thập, lưu trữ bền vững và phát lại](./observability.md#capture-persistence-and-replay). Các lời gọi RPC thông thường, luồng trực tiếp và các trình xử lý sự kiện tùy ý không tự động có được cơ chế gửi dữ liệu bền vững từ việc kết nối lại transport.

Hãy cập nhật các consumer chạy dài sang client này trước khi dựa vào tính năng thay thế backend. Việc cập nhật backend không thể thay thế mã client đã được nạp trong một tiến trình khác; các consumer cũ hơn còn giữ một service proxy thô cần được khởi động lại có kiểm soát riêng với dependency đã cập nhật. Hãy ghim dependency đó độc lập với backend, đặc biệt đối với các ứng dụng có đăng ký kiểm tra tính toàn vẹn lúc thực thi (runtime integrity check).

## Các probe socket ngắn hạn {#short-lived-socket-probes}

Titan PM kiểm tra các tệp Unix socket cũ trước khi cân nhắc xóa bỏ. Một kết nối đang hoạt động vẫn được giữ mở cho đến khi nhận được lời chào đầu tiên từ server, EOF hoặc quá thời hạn giới hạn 250 ms; chỉ một lỗi `ECONNREFUSED` tường minh trên một đường dẫn cũ không có tiến trình sở hữu mới cho phép xóa. Điều này tránh việc đóng kết nối ngay lập tức trước khi một ứng dụng được giữ lại kịp gửi lời chào trong quá trình khởi động backend.

Netron cũng hủy lời chào chưa gửi khi kết nối đóng và theo dõi kết quả ghi. Việc đóng kết nối dự kiến trước khi handshake là một sự kiện gỡ lỗi (debug event); lỗi ghi trên một kết nối đang mở là một lỗi kèm theo `connectionId`, transport và `phase: handshake`. Không được triệt tiêu tất cả các lỗi ghi transport: một RPC ứng dụng bị lỗi đòi hỏi quy trình đánh giá gửi dữ liệu (delivery assessment) riêng của nó.

## Thao tác bị gián đoạn {#interrupted-operation}

Kiểm tra lỗi của lệnh ban đầu và thư mục thực thi riêng tư trước khi thực hiện hành động. Tuyệt đối không in hoặc công bố nội dung checkpoint: chúng chứa cấu hình đã được phân giải và các biến môi trường.

| Trạng thái | Hành động |
| --- | --- |
| Cần xem trạng thái chỉ đọc khi RPC công khai bị sập | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` báo cáo phase, `previousAdoptionChecked` và `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` hoặc `unconfirmed`) mà không làm thay đổi trạng thái |
| Đã chuẩn bị xong (`prepared`), backend gốc chưa rút lui | `omnitron backend abort /absolute/private/handoff-ID.json` khôi phục hoạt động của nó |
| Backend đã rút lui hoặc bản ứng viên thất bại; không có backend nào còn sống | `omnitron backend recover /absolute/private/handoff-ID.json` khôi phục artifact trước đó với một epoch mới |
| Tiến trình kế nhiệm đã sẵn sàng, nhưng quá trình công bố lựa chọn (selection publication) bị gián đoạn | `backend recover` xác thực artifact, owner, epoch và inventory của nó, sau đó xác nhận tiến trình đang tồn tại đó |
| Trạng thái giữ `prepared` trên bản cài đặt người dùng macOS được quản lý sau khi source được khôi phục đã công bố `ready` và thoát | `omnitron --json backend recover --certified-source --check`, sau đó dùng `--review <sha256>` để lưu trữ bản giữ chưa được xác nhận và ủy quyền tiếp tục cùng bản phát hành |
| Marker của backend thuộc về một tiến trình đang chạy không liên quan hoặc backend đang hoạt động ban đầu | Quá trình khôi phục từ chối tiếp quản; hãy kiểm tra nó hoặc hủy bỏ (abort) một quá trình chuẩn bị chưa rút lui |
| Owner đã chết, inventory đã thay đổi hoặc checkpoint đã lỗi thời | Khôi phục tự động bị từ chối; hãy đối soát trạng thái ứng dụng thực tế trước khi lên kế hoạch bảo trì |
| Trạng thái commit của journal không chắc chắn | Quá trình khôi phục đọc durable grant trước khi chuẩn bị một epoch khác |

Các checkpoint khôi phục mô tả một lần thay thế cụ thể, không phải bản sao lưu trạng thái dự án được cập nhật liên tục. Chúng không được phép chạy lại sau khi có các thay đổi cấu hình hoặc ứng dụng không liên quan.

Đối với các bản cài đặt người dùng macOS được quản lý nơi backend trước đó đã thoát trong khi owner vẫn ở trạng thái `prepared`, việc khôi phục từ source đã chuẩn bị (prepared-source recovery) yêu cầu một guardian thay thế quảng bá `preparedSourceRecoveryProtocol: 1`. Quá trình thay thế guardian xác minh cả PID đã thoát và trạng thái giám sát launchd đã dỡ bỏ giữa `bootout` và `bootstrap`, đồng thời ghi nhận `started` trước khi gọi `bootstrap` để việc tiếp tục một bước bị gián đoạn không bao giờ phát hành các lệnh gọi `bootout` hoặc `bootstrap` trùng lặp. Dưới một trạng thái giữ bền vững (durable hold), guardian chỉ hủy đúng ticket gốc chưa được commit và yêu cầu một ticket thay thế với `controllerId` đã lưu trữ bền vững của nó thay vì thử lại một xác nhận bị mất.

Khi xác minh hạ tầng đã khôi phục trên một lần bàn giao `preparedSource`, một lượt kiểm tra sức khỏe Docker bị đóng băng do hết thời gian chờ (`exitCode: -1`) có thể được thay thế bởi một lượt kiểm tra đạt sau đó (`exitCode: 0`) chỉ khi có cùng container ID, `startedAt`, trạng thái đang chạy/khỏe mạnh và các mốc thời gian tiến tới một cách nghiêm ngặt. `omnitron backend installation --recovery` tách biệt các kiểm tra môi trường khỏi các kiểm tra tiến trình ghi (writer check) và báo cáo chính xác các danh mục `stateMismatch` (`readiness`, `probe-identity`, `probe-time`, `state` hoặc `missing`). Trong quá trình tiếp tục với `--certified-source`, việc xoay vòng worker pool chỉ được phép khi danh sách ứng dụng thành viên, thế hệ (generation), watch và số lượng worker khớp nhau và việc tiếp quản hạ tầng gốc (native infrastructure adoption) được xác minh lại.

## Chẩn đoán và quyền truy cập {#diagnostics-and-access}

`omnitron status --json` bao gồm trường `execution`; `omnitron backend status --json` báo cáo PID/danh tính của owner, epoch của controller, phase, tuổi của dữ liệu quan sát và các yếu tố chặn (blocker). Việc mất kết nối tới owner khiến trạng thái ứng dụng trở nên không xác định. Backend không suy đoán rằng các ứng dụng đã dừng dựa trên lỗi kênh điều khiển. `execution.connection` báo cáo `connected`, `unavailable` hoặc `owner-changed`, mốc thời gian quan sát thành công gần nhất và một lỗi cụ thể. Một dữ liệu quan sát cũ hơn năm giây sẽ được coi là không khả dụng ngay cả trước khi một yêu cầu thất bại trả về. `omnitron backend status` sử dụng endpoint kiểm soát trạng thái (control-status) độc lập nếu không thể đọc được inventory ứng dụng. Mục Settings → General của Console hiển thị cùng thông tin kết nối và PID của guardian giám sát độc lập; thanh trạng thái của nó gắn nhãn các số lượng ứng dụng được giữ lại là cũ (stale) và kiểm tra khả năng kết nối tới backend một cách độc lập.

Khi cả owner và backend đều chứa `df0cf685`, các lượt poll trạng thái định kỳ và các kiểm tra bàn giao sẽ trao đổi danh tính tiến trình, tình trạng sức khỏe và con trỏ sự kiện. Một yêu cầu lấy đầu ra gần đây của một ứng dụng sẽ đọc phần cuối (tail) theo yêu cầu. Trong quá trình nâng cấp cuốn chiếu (rolling upgrade), một peer cũ hơn vẫn tiếp tục sử dụng toàn bộ inventory. Lệnh `omnitron logs` thông thường vẫn đọc các bản ghi đã thu thập, bao gồm cả lịch sử được giữ lại.

Bộ đệm quan sát trực tiếp có giới hạn của owner lưu giữ 10.000 sự kiện. Nó không phải là kho lưu trữ log bền vững. Các cặp owner/backend đã cập nhật sẽ thu thập đầy đủ các bản ghi ứng dụng trong một SQLite journal riêng tư, sau đó chỉ xác nhận ID và nội dung chính xác sau khi đã commit cơ sở dữ liệu và chiếu ra tệp (file projection). `capture: legacy-owner` xác định đường dẫn không bền vững cũ hơn, nơi các thông điệp log trực tiếp có thể bị cắt ngắn xuống 4.096 ký tự; việc chỉ cập nhật mỗi backend không thể khắc phục điều này. Các quan sát trực tiếp chưa được xác nhận có thể được phát lại sau khi thay thế, và tình trạng tràn bộ đệm vẫn là một chẩn đoán hiển thị rõ. Hãy sử dụng [trạng thái tiếp nhận](./observability.md#interpreting-diagnostics) và các biên nhận sao chép (replication receipt) để đánh giá việc gửi dữ liệu bền vững một cách độc lập với bộ đệm trực tiếp.

Các vai trò người xem (viewer), người vận hành (operator) và quản trị viên (administrator) là con người, cùng với danh tính trình quan sát mesh tường minh, có thể đọc trạng thái backend. Việc kích hoạt artifact yêu cầu Unix socket quản trị cục bộ. Các quản trị viên qua HTTP không thể lấy được địa chỉ điều khiển riêng tư đó. Netron thực thi chính sách phương thức cho danh tính của bên gọi. CLI cục bộ sử dụng danh tính quản trị viên được hệ điều hành ủy quyền trên Unix socket. Console sử dụng tài khoản đã đăng nhập trên HTTP và WebSocket. Các đường dẫn artifact thực thi chỉ được chấp nhận thông qua giao diện quản trị cục bộ.

Topology ứng dụng cục bộ vẫn nằm lại trong owner. Các transport backend công khai kết nối lại xuyên suốt quá trình cập nhật. Các consumer bên ngoài kết nối trực tiếp tới các dịch vụ ứng dụng được phơi bày trên Netron transport trước đây của daemon sẽ không được tự động chuyển tiếp tới owner; hãy kiểm chứng các tích hợp đó trước khi bật chế độ thực thi thường trú (resident execution).

`OMNITRON_HOME=/absolute/instance` chọn một thư mục trạng thái daemon cô lập cho các bài kiểm thử hoặc một instance được cấu hình riêng biệt. Các container Console có tên và nhãn sở hữu riêng cho từng instance; instance mặc định giữ lại `omnitron-nginx`. Một container kế thừa (legacy container) phải chứng minh quyền sở hữu thông qua điểm gắn cấu hình (configuration mount) của nó trước khi có thể bị thay thế hoặc dừng. Việc tắt một instance không bật Console sẽ không bao giờ xóa một container Console. Đường dẫn ứng dụng và hạ tầng stack không được ánh xạ lại; vẫn bắt buộc phải có các listener và cấu hình hạ tầng riêng biệt. Không được thay đổi biến `HOME` của shell để cô lập một daemon.

## Nâng cấp một cụm backend được quản lý {#upgrade-a-fleet-of-managed-backends}

Một controller độc lập có thể phân phối và kích hoạt backend Omnitron trên tối đa 128 máy chủ Linux từ xa đã đăng ký với cơ chế giám sát systemd độc lập. Tất cả các máy đích phải có khóa máy chủ SSH (SSH host key) được ghim, execution owner đang hoạt động khỏe mạnh và guardian công bố giao thức `kernelHandoff@1`. Controller cập nhật các máy chủ theo đúng thứ tự được yêu cầu và xác minh từng bước bàn giao trước khi liên hệ máy chủ tiếp theo để kích hoạt. Các tiến trình ứng dụng vẫn giữ nguyên owner hiện tại của chúng.

Quá trình lập kế hoạch cho cụm (fleet planning) sẽ chạy lệnh `backend upgrade --check` thông thường của bản ứng viên trên từng node. Do đó, CLI, Console và bản nâng cấp cục bộ đều dùng chung các hợp đồng owner, phạm vi cơ sở dữ liệu được chứng thực và quy tắc tương thích migration. Một worker độc lập kiểm tra registry SQLite của nó; một controller hoặc worker đã gia nhập (enrolled worker) cũng kiểm tra thêm registry PostgreSQL. Metadata checksum tương thích đòi hỏi một guardian có khả năng xác minh nó. Các thay đổi schema thực tế vẫn yêu cầu bước chuyển đổi cơ sở dữ liệu riêng; cụm không tự áp dụng migration hay bỏ qua việc từ chối từ guardian. Supervisor sẽ xác thực lại danh tính của bản ứng viên và bản đang chạy khi áp dụng kế hoạch đã được xem xét.

Đối với guardian phiên bản cũ hơn, hãy thẩm định (qualify) quá trình chuyển đổi của nó trên Linux gốc (native Linux) trước cửa sổ bảo trì. Chạy fixture của repository trên một máy chủ native tách biệt hoặc sử dụng quy trình **Qualify a managed backend handoff** với đầy đủ commit đang phục vụ, commit ứng viên và chính xác phiên bản Node đích. Không cần xuất bản lên GitHub hay npm để thẩm định từ các nguồn cục bộ đã xác minh. Kết quả phải xác định chính xác các artifact và vai trò runtime đang được kiểm thử; một bài kiểm thử chỉ chạy trong container không đủ điều kiện thẩm định cơ chế giám sát dịch vụ native. Bài kiểm thử khởi chạy một ứng dụng, thay thế guardian, xác minh danh tính owner và thực hiện cập nhật cũng như khôi phục (rollback) backend trong khi kiểm tra các yêu cầu và nhật ký của ứng dụng.
Kịch bản native đầy đủ sẽ nâng cấp guardian trước, sau đó xác minh việc thay thế và rollback backend dưới guardian đó, khôi phục sau sự cố (crash recovery), và rollback guardian khi coordinator bị gián đoạn. Kịch bản `--backend-only` tách biệt chủ đích giữ lại guardian ban đầu và chỉ thẩm định thao tác hẹp hơn đó.

Cùng fixture native đó cũng thẩm định việc thay thế execution owner bằng cờ `--owner-roundtrip`. Nó xác minh rằng footprint đã xem xét chứa chính xác ứng dụng bộ đếm riêng tư của nó và không có container nào thuộc quyền sở hữu, sau đó sử dụng thao tác dừng stack gắn với digest thông thường. Thao tác tương tự hoạt động với backend cũ được giữ lại và bản ứng viên; fixture này không thẩm định phần mở rộng giữ lại hạ tầng riêng biệt. Nó xác nhận owner cũ tắt sạch sẽ, chọn bản ứng viên thông qua CLI công khai, và khởi động lại các dịch vụ OS kiểm thử duy nhất. Stack phải duy trì trạng thái dừng cho đến khi có lệnh khởi động tường minh. Fixture lặp lại trình tự này cho bước rollback, so sánh chính xác nhật ký migration hiện có, và kiểm tra mọi tiến trình kiểm thử đã ghi nhận đều đã thoát. Nhật ký của producer được so sánh với các dòng log SQLite bền vững qua cả hai lần thay đổi owner: dấu thời gian và văn bản nhiều dòng phải khớp nhau, không mất mát hay trùng lặp. Mỗi dịch vụ owner/guardian Linux riêng tư được giới hạn ở mức 2 GiB bộ nhớ, một CPU và 128 tác vụ, bao gồm cả các tiến trình con cháu.
Kịch bản này đòi hỏi phải tạm dừng ứng dụng trong một bản cài đặt thực tế; việc bàn giao backend thành công không đồng nghĩa với việc đã thẩm định thay thế owner.

Execution owner, guardian và backend đang phục vụ có thể sử dụng ba runtime khác nhau. Hãy quan sát độc lập từng vai trò và thẩm định đúng tổ hợp bằng `--initial-guardian` và `--initial-backend`; cả hai mặc định trỏ về artifact của owner nếu bị bỏ qua. Thao tác rollback sẽ khôi phục từng vai trò ban đầu. Ví dụ, từ thư mục gốc của repository:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Để kiểm tra một stack phát triển và một bản phát hành ứng dụng đã ghim qua cùng quy trình thay thế owner đó, hãy thêm `--application-sdk <installed-package>` và `--application-sdk-commit <full-sha>` vào câu lệnh. Lấy mã SHA từ bản phát hành ứng dụng đã được xem xét. Trước khi tạo các dịch vụ, fixture sẽ xác minh tên gói đã cài đặt, dấu bản dựng sạch (clean build stamp) và mã commit. Kết quả ghi nhận commit của framework ứng dụng song song với commit và mã băm artifact của execution owner. Điều này hỗ trợ một SDK ứng dụng được phát hành độc lập với controller.

Sử dụng các artifact dùng một lần đã niêm phong được dựng cho đúng máy chủ và chính xác phiên bản Node của nó. Fixture sử dụng dữ liệu ứng dụng riêng tư và các tác vụ launchd/systemd duy nhất. Linux yêu cầu quyền để tạo các dịch vụ hệ thống tách biệt của nó. Quy trình thẩm định native trên GitHub bao gồm thay thế và rollback owner với phiên bản trước đó và phiên bản ứng viên đã chọn; một owner đang phục vụ có phiên bản riêng biệt vẫn cần được kiểm tra đúng tổ hợp vai trò trước khi kích hoạt.

Đối với dự án cần một controller MASTER, hãy sử dụng cùng fixture đó với `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Đây là một chế độ riêng biệt với `--owner-roundtrip` và `--backend-only`. Tệp JSON phải thuộc quyền sở hữu hợp lệ, là tệp thông thường, có quyền 0600 và chứa các giá trị `port` và `httpPort` tường minh. Chuẩn bị một cơ sở dữ liệu PostgreSQL loopback riêng và truyền URL của nó qua `OMNITRON_DATABASE_URL`. Kịch bản này export hàm `managedMasterScenario(context)`, sử dụng `context.createClient()` cho các dịch vụ công khai, đăng ký các PID tiến trình con bằng `context.track(...)`, và chỉ trả về `{ success: true }` sau khi tất cả các kiểm tra khẳng định (assertion) đều đạt. Fixture dùng chung nắm quyền quản lý vòng đời owner/guardian native và dọn dẹp; kịch bản không được khởi chạy một daemon ẩn danh khác hoặc chạy lặp lại các migration. Các fixture cơ sở dữ liệu/lưu trữ bên ngoài vẫn thuộc trách nhiệm của bên gọi. Biến `DOCKER_HOST` Unix tường minh sẽ được chuyển tiếp tới runtime native với các bộ chọn context/TLS Docker xung đột đã được xóa.

Các tệp OS unit của fixture được tạo độc quyền và theo dõi theo danh tính, nội dung và quyền truy cập. Một kế hoạch guardian đã kiểm tra chỉ cấp phép đúng bản thay thế chính xác của nó; bước dọn dẹp sẽ từ chối một tệp đã bị tráo đổi. Điều này bảo vệ các dịch vụ không liên quan ngay cả khi quá trình thiết lập hoặc chuyển đổi bị gián đoạn. Đây là các công cụ thẩm định tách biệt, không phải một đường dẫn kích hoạt thay thế cho môi trường production.

Một đầu dò khả dụng (availability probe) thất bại sẽ ghi lại pha chuyển đổi, kết quả và thời lượng riêng biệt của HTTP và owner-RPC, danh tính tiến trình trả về, và độ trễ event-loop của tiến trình quan sát. Hãy kiểm tra `availability-probe-failed` trong đầu ra chạy và tệp `probe-failures.jsonl` trong thư mục fixture được giữ lại. Ứng dụng cũng báo cáo các thao tác ghi chậm đối với bằng chứng log kỳ vọng của fixture. `availability-final` và tệp `availability-summary.json` được giữ lại vẫn lưu trữ số đếm đầu dò ngay cả khi một pha sau đó thất bại. Coordinator bị gián đoạn giữ lại stdout, stderr và lỗi kết thúc trong `coordinator-result.json`; ngân sách điểm kiểm tra 180 giây của nó bao gồm việc xác minh đầy đủ artifact. Lỗi tiến trình con được báo cáo ngay lập tức thay vì thử lại như kiểm tra readiness. Thời hạn của đầu dò HTTP và RPC giữ nguyên không đổi. Lỗi khả dụng vẫn làm trượt quá trình thẩm định ngay cả khi các bước chuyển đổi vòng đời thành công; việc lưu giữ log đầy đủ là một kiểm tra riêng biệt.
Sử dụng [quy trình chuyển đổi guardian](#updating-the-guardian) cho lần cài đặt một lần. Bàn giao cụm chỉ bắt đầu sau khi guardian đã hỗ trợ giao thức. Runtime quản lý đầu tiên phải được cài đặt thông qua một đường dẫn native đã được thẩm định riêng, thay vì yêu cầu một guardian cũ hơn thực hiện bàn giao cụm không được hỗ trợ.

### Xuất bản lô bản dựng lên controller {#publish-the-batch-to-the-controller}

Dựng và thẩm định cùng một commit Git sạch cho từng kiến trúc Linux riêng biệt và chính xác từng phiên bản Node có trong cụm. Nhập các thư mục đã niêm phong dưới tài khoản daemon của controller. Một pipeline phát hành có thể thực hiện bước này một lần cho mỗi biến thể. Nhiều máy chủ có thể tái sử dụng một bản dựng.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Catalog riêng tư ghi lại commit nguồn, nền tảng đích và phiên bản Node, SHA-256 của runtime, SHA-256 của gói lưu trữ nén và số byte. Việc nhập lặp lại cùng một bản dựng là an toàn. Một runtime khác cho cùng commit và mục tiêu đòi hỏi phải giải quyết sự sai lệch bản dựng. Trình xuất bản (publisher) có thể tiếp nhận các kiến trúc ngoại lai mà không cần thực thi tệp nhị phân Node bên trong. Chỉ trình xuất bản cục bộ mới có thể cung cấp các đường dẫn hệ thống tệp.

Node tiếp nhận sẽ xác thực các mục trong gói lưu trữ trước khi giải nén và khôi phục quyền của từng tệp thông thường đã xác thực trước khi xác minh mã băm của runtime đã niêm phong. Các bit thực thi vẫn giữ nguyên ngay cả khi dịch vụ sử dụng `umask 077`; bên nhận không thay đổi mask trên toàn tiến trình. Các bit chế độ đặc biệt, các mục cho phép nhóm/người khác ghi, các liên kết trỏ ra ngoài cấu trúc gói lưu trữ đã xác thực và các thay đổi quyền sở hữu đều bị từ chối. Việc phân phối không làm thay đổi runtime đang được chọn cũng như không khởi động backend.

### Phân phối, xem xét và kích hoạt {#distribute-review-and-activate}

Đối với triển khai canary tiếp nối bởi production, hãy thay thế bằng mã commit 40 ký tự thực tế và tên các node đã đăng ký. Nếu không có tham số node nào, controller sẽ chọn tất cả các node từ xa đã đăng ký theo thứ tự tên. Controller cục bộ có quy trình bàn giao riêng.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Đối với một lô đã được thẩm định trong một cửa sổ thời gian đã lên lịch, việc phân phối, thẩm định và kích hoạt có thể được yêu cầu chỉ bằng một câu lệnh.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Với `--stage`, controller đối khớp từng runtime đang phục vụ với một biến thể catalog chính xác, truyền tải qua kết nối SSH đã đăng ký và yêu cầu bản cài đặt tiếp nhận xác minh và lưu trữ nó. Bước chuẩn bị (staging) bảo toàn lựa chọn đang hoạt động. Bỏ qua `--stage` để kiểm tra các bản dựng đã được cài đặt thông qua `omnitron backend install <runtime>`. Chỉ cần một máy đích bị chặn sẽ ngăn cản việc kích hoạt toàn bộ kế hoạch. Một kế hoạch thành công sẽ ghi lại chính xác artifact rollback, bản ứng viên, phiên bản lựa chọn hiện tại, PID backend, owner và danh mục ứng dụng. Nó cũng gắn kết digest cấu hình hiệu lực cùng ID và phiên bản chính xác của các thao tác sao lưu. CLI và Console hiển thị các quyền hủy bỏ đó trước khi áp dụng; các bản lưu trữ sao lưu đã hoàn tất vẫn được giữ lại.

Trong Console, mở **Nodes → Managed backend updates → Plan update**. Chọn một commit từ catalog và chọn các máy chủ theo thứ tự canary, hoặc chọn tường minh **All registered remote nodes**. Một lựa chọn trống không cấp phép cho toàn bộ cụm. Bật **Stage from controller catalog** nếu cần phân phối. Xem xét kết quả trên từng máy chủ và chọn **Apply reviewed plan**. Tham số `?rollout=<plan-id>` trên URL của Nodes và lệnh `fleet rollout status <plan-id>` trỏ tới cùng một thao tác đã lưu bền vững. CLI và Console hiển thị trạng thái tổng thể của lô và kết quả của từng máy đích. Nếu bước chuẩn bị bị chặn, hãy kiểm tra máy đích bị ảnh hưởng trong Console hoặc trường `data.targets[].reason` trong `omnitron --json fleet rollout status <plan-id>`. Lý do sẽ mô tả bước kiểm tra thất bại. Ví dụ, nếu guardian báo cáo có một thao tác đang diễn ra, hãy kiểm tra thao tác đó trước khi chuẩn bị một kế hoạch mới. Biên nhận gốc vẫn có sẵn theo ID của nó.

Bảng điều khiển gói mã nguồn không gian làm việc nâng cao báo cáo một thao tác kế thừa riêng biệt.
Sau mỗi lần bàn giao thành công, controller kiểm tra trạng thái sẵn sàng của ứng dụng và danh tính owner rồi tiếp tục sang máy chủ tiếp theo. Nếu quy trình nghiệm thu của bạn cũng yêu cầu mốc nhân bản (replication watermark) tiến lên, một giao dịch công khai thành công hoặc người vận hành kiểm tra kết quả, hãy dùng một kế hoạch riêng cho canary. Hoàn tất kiểm tra đó trước khi gửi kế hoạch thứ hai cho các máy chủ còn lại. Các phiên quản trị (administrative sessions) có thể chuẩn bị, bắt đầu và đối soát một đợt triển khai. Quyền đọc cho phép người vận hành và người xem theo dõi tiến độ. Mỗi thao tác trên máy chủ đều kiểm tra lại thẩm quyền của quản trị viên khởi tạo.

Một lần xoay vòng pool khỏe mạnh có thể làm thay đổi PID hoặc digest danh mục sau khi thẩm định. Nếu việc điều phối (dispatch) chưa bắt đầu, hãy tạo một kế hoạch mới và xem xét các danh tính mới của nó. Giữ lại biên nhận gốc để kiểm toán. Một từ chối do dữ liệu cũ (stale refusal) không phải là bằng chứng cho thấy việc kích hoạt đã diễn ra hay rollback đã chạy. Sau khi điều phối, hãy kiểm tra ID gốc. Theo dõi một thao tác vẫn đang chạy và đối soát kết quả chưa chắc chắn trước khi tạo kế hoạch khác.

Quá trình khôi phục tự động tuân theo quyền cấp controller đã được chứng minh của bản kế nhiệm và bảo toàn cấu hình đã xem xét. Danh sách hủy bỏ của nó rỗng: rollback không thể hủy các bản sao lưu được bắt đầu sau lần xem xét ban đầu. Một nỗ lực đang hoạt động mới phải kết thúc trước khi rollback có thể xả cạn (drain). Các kế hoạch lịch sử không có sự chấp thuận sao lưu đã xem xét vẫn có thể đọc được, nhưng không thể kích hoạt; hãy chuẩn bị một kế hoạch mới cho giao thức hiện tại.

### Đảo ngược một node đã được chấp nhận {#reverse-an-accepted-node}

Đảo ngược một đích (target) đang khỏe mạnh đã được chấp nhận thành công bằng một ID kế hoạch (plan ID) mới. Chỉ định chính xác một node và sử dụng mã commit nguồn đầy đủ trước đó của nó. Runtime được giữ lại của nó đã được cài đặt sẵn, vì vậy hãy bỏ qua `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Kiểm tra dữ liệu JSON trước khi áp dụng. Xác nhận có đúng một đích đã sẵn sàng cùng danh tính owner và PID không thay đổi. Trường `previous` của nó phải khớp với runtime đã được chấp nhận. Trường `candidate` của nó phải khớp với chuỗi SHA-256 đầy đủ đã lưu cho node đó trong biên nhận chuyển tiếp (forward receipt). Dữ liệu JSON hiển thị đầy đủ các mã băm.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Nếu trạng thái sẵn sàng (readiness) bị suy giảm, hãy dừng các bản cập nhật tiếp theo và kiểm tra lại vùng chọn (selection), owner và danh mục kiểm kê (inventory). Hãy đối soát biên nhận chưa chắc chắn (uncertain receipt) trước. Quá trình đối soát chỉ quan sát kết quả mà không đảo ngược nó. Một kế hoạch đảo ngược bị từ chối đòi hỏi một quy trình khôi phục có rào chắn (fenced recovery) được rà soát riêng biệt.

### Theo dõi một lô hoặc khôi phục quá trình chuyển giao bị gián đoạn {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Quá trình lập kế hoạch trả về một ID trong khi việc thẩm định vẫn tiếp tục. Với `--apply`, CLI sẽ chờ quá trình thẩm định hoàn tất trước khi gửi danh tính đã được rà soát. Sử dụng `--json` cho tự động hóa và `--request-id <uuid>` khi bên gọi cần lập kế hoạch bất biến (idempotent planning). Cùng một ID đó sẽ gắn kết commit được yêu cầu, lựa chọn node và tùy chọn staging. Việc đóng client sau khi gửi yêu cầu vẫn giữ lại tác vụ đã được chấp nhận trên controller.

Khi kích hoạt thất bại, controller sẽ ngừng điều phối các node tiếp theo và ghi nhận kết quả quan sát được. Trước khi điều phối, một sự từ chối sẽ giữ nguyên phiên bản hiện hành tại chỗ. Một đích ở trạng thái `failed` có thể biểu thị runtime ban đầu, PID và phiên bản chọn (selection revision) không thay đổi. Một đích ở trạng thái `rolled-back` đòi hỏi bằng chứng về việc đã kích hoạt và sau đó quay trở lại runtime trước đó đã được ghim. Chỉ nhìn thấy artifact trước đó không đủ để chứng minh việc khôi phục (rollback).

Một ứng viên đã được xác nhận nhưng không đạt trạng thái sẵn sàng có thể được chuyển giao lại khi guardian vẫn xác thực quyền sở hữu. Các node đã thành công trước đó vẫn giữ nguyên phiên bản đã được chấp nhận của chúng. Do đó, một lô có thể ở trạng thái `failed` trong khi một đích trước đó có trạng thái `succeeded` và các đích sau đó chưa từng được điều phối. CLI và Console lưu giữ các kết quả theo từng đích này, bao gồm cả kết quả đối soát chính thức (authoritative reconciliation result) khi lượt đọc tiếp theo chưa khả dụng.

Một biên nhận `uncertain` sau điều phối sẽ chặn đợt triển khai mới cho đến khi quá trình đối soát kiểm tra các bằng chứng thực tế đang chạy. Quá trình đối soát quan sát node mà không phát lại (replay) quá trình chuyển giao hay sửa chữa một ứng dụng không khỏe mạnh. Nếu không thể chứng minh danh tính, thao tác sẽ vẫn giữ trạng thái chưa chắc chắn (uncertain). Sau khi rà soát một kết quả kết thúc (terminal result), hãy tạo một kế hoạch mới cho mọi node còn lại.

Các cụm đa controller có bầu chọn (elected multi-controller clusters) yêu cầu cơ chế rào chắn phía bên nhận giữa các leader; quy trình này từ chối điều phối trong cấu hình đó. Việc nâng cấp execution owner, thay đổi phiên bản Node hoặc áp dụng các thay đổi lược đồ (schema) đều đòi hỏi một quá trình chuyển đổi được thẩm định riêng biệt. Container Console cục bộ tuân theo quy trình phát hành của controller tương ứng.

### Bảo toàn tệp service unit {#service-unit-file-preservation}

Quá trình khôi phục Systemd bảo toàn thông tin chủ sở hữu (owner) và các bit phân quyền của tệp service đã được rà soát, ngay cả khi tiến trình có umask hạn chế. Quá trình này ghi một tệp thông thường tạm thời độc quyền, xả bộ đệm (flush), kiểm tra lại danh tính và nội dung gốc, rồi thay thế tệp một cách nguyên tử (atomic) và xả bộ đệm thư mục chứa nó. Nếu có symlink tại một trong hai đường dẫn hoặc có thay đổi đồng thời xảy ra, việc thay thế sẽ bị từ chối thay vì đi theo liên kết.
