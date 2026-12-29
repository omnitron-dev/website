---
id: "vi/omnitron/backend-handoff"
slug: "/vi/docs/omnitron/backend-handoff"
title: "Thay thế backend"
description: "Thay thế control plane trong khi một resident owner vẫn giữ lại các tiến trình ứng dụng."
locale: "vi"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "5c76075783cc6398"
---

# Thay thế backend {#backend-replacement}

Thực thi thường trú (resident execution) tách biệt backend khỏi tiến trình sở hữu các ứng dụng. `omnitron backend upgrade` thay thế backend trong khi resident owner vẫn giữ nguyên PID của ứng dụng, các pool, định tuyến topology cục bộ, các watcher và cơ chế ghi log ra đĩa. Các yêu cầu từ CLI và Console sẽ tạm dừng trong quá trình thay thế và kết nối lại sau đó; đây không phải là tính khả dụng liên tục không gián đoạn của control-plane.

Thực thi thường trú là tính năng tùy chọn (opt-in) trên POSIX. Nó hỗ trợ vận hành không qua quản lý (unmanaged) cũng như các dịch vụ hệ điều hành tách biệt cho execution owner và backend guardian. Bố cục dịch vụ đơn lẻ kiểu cũ sẽ bị từ chối: việc tách một tiến trình con (child) không tạo nên quyền sở hữu dịch vụ độc lập. Việc thay thế owner hoặc Node runtime của nó vẫn đòi hỏi một khung thời gian bảo trì ứng dụng.

Để có phần giới thiệu trực quan về owner, guardian, topology của node và thuật ngữ
Console, hãy bắt đầu với [hướng dẫn kiến trúc](./architecture.md).

## Chọn cơ chế cập nhật {#choose-the-update-mechanism}

| Mục đích | Điểm khởi chạy | Phạm vi giới hạn |
| --- | --- | --- |
| Cập nhật giám sát cục bộ, Console và các stack đã ghi nhận | `runtime update prepare` / `apply` | Xem xét toàn bộ kế hoạch cục bộ và có thể khởi động lại các ứng dụng được liệt kê; xem [cập nhật runtime cục bộ](./cli.md#local-runtime-updates). |
| Thay thế resident backend cục bộ | `backend upgrade <sealed-dist>` thông qua supervisor cục bộ | Giữ nguyên owner và các tiến trình ứng dụng. Fleet không thể tự cập nhật controller khởi tạo nó. |
| Thay thế các managed backend từ xa | `fleet rollout` hoặc Console **Nodes → Managed backend updates** | Sử dụng các bản build niêm phong (sealed builds) và một biên nhận bền vững dùng chung giữa CLI và Console. |
| Khởi tạo (bootstrap) một independent guardian cũ hơn | Lệnh gốc `backend guardian prepare` và `apply` đã được xem xét | Là một khung thời gian tách biệt, đã được kiểm chứng trước khi sử dụng `kernelHandoff@1`. Giữ lại backend và owner đã chọn. |
| Thay thế workspace bundle của một host ghép nối (coupled host) | `fleet upgrade` hoặc Console **Advanced · workspace source bundle upgrades** | Sử dụng hợp đồng host/app kiểu cũ và có thể khởi động lại ứng dụng. Các host được giám sát độc lập bắt buộc dùng luồng managed backend. |

Quá trình chuyển đổi lần đầu từ daemon ghép nối sang một independent owner vẫn
đòi hỏi một khung thời gian bảo trì ứng dụng. Cả kế hoạch fleet lẫn bản cập
nhật guardian đều không chuyển giao quyền sở hữu ứng dụng sang một tiến trình
owner mới.

Đối với cập nhật runtime cục bộ, trạng thái sức khỏe của từng ứng dụng do
`prepare` ghi nhận sẽ là mức sàn chấp nhận (acceptance floor) xuyên suốt từ
`apply` đến bước chấp nhận cuối cùng. Nếu kiểm tra lại thấy sức khỏe tệ hơn,
hệ thống sẽ từ chối bản cập nhật trước khi cấp phép (admission) hoặc thay đổi
tiến trình, đồng thời giữ nguyên kế hoạch đã xem xét. Riêng việc sức khỏe tốt
hơn không làm thay đổi review digest. Các kiểm tra về thế hệ (generation), cấu
hình, vai trò runtime và hạ tầng vẫn được áp dụng; việc xoay vòng worker vẫn có
thể làm mất hiệu lực của generation hoặc inventory đã xem xét.

Bước chấp nhận cuối cùng bao quát tất cả các vai trò, mức độ sẵn sàng của ứng
dụng, các source watch, các lượt khởi chạy được giữ lại, Console và hạ tầng gốc
trong cùng một thời hạn quan sát duy nhất. Trạng thái sẵn sàng khởi động tạm
thời khác với xung đột quyền sở hữu và kết quả không xác định. Một lượt quan
sát bị quá thời gian (timed-out) hoặc bị mất sẽ vẫn giữ nguyên biên nhận chưa
được xác nhận; hãy dùng `runtime update reconcile <digest>` để chấp nhận một
ứng viên đang phục vụ đã được quan sát đầy đủ mà không cần khởi động lại thêm
lần nữa. Xem [cập nhật runtime cục bộ](./cli.md#local-runtime-updates) để biết
quyết định và các lệnh khôi phục.

Việc cài đặt dịch vụ gốc sẽ trả về kết quả trước khi backend RPC sẵn sàng.
Trong quá trình quan sát khởi động đã xem xét, `status` dạng JSON sẽ báo cáo
`DAEMON_UNAVAILABLE` kèm một trạng thái vắng mặt có cấu trúc (`stopped`,
`stale`, `silent`, hoặc `unknown`). Ba trạng thái đầu tiên vẫn ở trạng thái chờ
(pending) trong thời hạn dùng chung; lỗi transport không xác định và xung đột
danh tính sẽ dừng bước chấp nhận. Việc thiếu RPC không bao giờ được coi là
thành công hay là sự cho phép để khởi chạy một owner khác.

Trên `main` hiện tại, quá trình khởi động nguội (cold startup) sở hữu việc tạo
Console thông qua cùng một dịch vụ vòng đời như các lệnh CLI tường minh. Kế
hoạch đã xem xét sẽ chọn Console đích cho bản cập nhật và đúng Console trước
đó cho quá trình khôi phục, kể cả khi backend khôi phục tạm thời có phiên bản
khác. Một Console đã bị vô hiệu hóa trước đó sẽ tiếp tục bị vô hiệu hóa. Quá
trình cập nhật runtime quan sát kết quả này thay vì khởi chạy một lệnh
`webapp start` cạnh tranh. Các lượt bàn giao backend nóng (warm backend
handoffs) sẽ giữ lại Console đang phục vụ. Khi quá trình khôi phục cần tài
nguyên Console từ một bản phát hành khác, trình khởi động nguội phải công bố
`coldConsoleProtocol: 1`. Quá trình khôi phục sẽ xác minh năng lực đó cùng
artifact Console được giữ lại trước khi dừng ứng viên; một trình khởi động cũ
hơn không được hỗ trợ sẽ giữ nguyên biên nhận và các tiến trình để phục vụ kiểm
tra.

Quá trình khôi phục cũng phải hoạt động được khi backend chưa từng trở nên sẵn
sàng. `xec update local-stage` biên dịch và cài đặt một CLI sửa chữa niêm phong
mà không chọn nó hay yêu cầu phải có backend đang phục vụ. CLI này có thể khôi
phục một biên nhận chính xác cũ hơn mà không kích hoạt runtime của chính nó.
Trên macOS, một luồng khôi phục hẹp sẽ độc lập xác minh một candidate owner
trống, nhàn rỗi, chưa có chủ sở hữu (unclaimed), guardian của nó, artifact đã
chọn và bằng chứng tiến trình gốc. Nó ghi nhận owner sắp rút lui đó trước khi
dừng các dịch vụ của nó, rồi dùng bước khôi phục của kế hoạch ban đầu. Một
backend, ứng dụng, worker đang sống, thao tác đang chờ xử lý hoặc danh tính
tiến trình không xác định sẽ từ chối luồng này. Biên nhận không bao giờ được
chỉnh sửa thủ công, và các kiểm tra khôi phục backend đang phục vụ thông
thường vẫn được giữ nguyên.

Việc cấp phép sao lưu (backup admission) trong cập nhật cục bộ tuân theo biên
nhận gốc bền vững xuyên suốt quá trình thay thế và khôi phục backend. Các lịch
trình sẽ tiếp tục chạy sau khi một biên nhận kết thúc (terminal receipt) được
lưu bền vững, mà không cần thông báo giải phóng riêng biệt. Các thao tác sao
lưu không xác định vẫn giữ nguyên quyền giữ tài nguyên của chúng; một bản cập
nhật runtime đã hoàn tất không giải quyết các thao tác đó.

Hãy xác minh rằng công cụ cập nhật đang thực thi có triển khai hợp đồng này và
kiểm tra các vai trò runtime được quan sát độc lập;
chỉ chuẩn bị hoặc cài đặt một artifact thôi là chưa kích hoạt nó.

## Khả năng tương thích của owner {#owner-compatibility}

Một RPC envelope tương thích không đồng nghĩa với hành vi vòng đời tương thích.
Một sealed backend khai báo các hợp đồng owner mà nó yêu cầu; owner công bố
các hợp đồng mà nó triển khai. Hợp đồng `stackControl@1` hiện tại bao gồm ý
định stack bền vững (durable stack intent), các rào chắn cấp phép (admission
fences) và xác nhận kết thúc tiến trình. Việc dừng stack và cấp phép khởi chạy
bao phủ cùng một tiền tố stack đầy đủ, bao gồm các ứng dụng được giữ lại với
tên lồng nhau kiểu cũ. Cơ chế watch và khôi phục không thể khởi động lại một
ứng dụng như vậy trong khi stack cha của nó đang bị chặn bởi rào chắn (fenced).

Hợp đồng owner tùy chọn `executionScopes@1` tái sử dụng cơ chế bền vững đó cho
`{ project, stack, application? }`. Các thao tác Netron nội bộ `inspectExecution`,
`stopExecution` và `enableExecution` gắn kết một lần dừng ứng dụng với
generation khởi chạy của nó và revision của stack cha. Rào chắn ở cấp con
(child fence) tồn tại qua cả một lần khởi động lại owner; việc kích hoạt stack
cha không thể xóa bỏ nó. Việc tiếp tục chạy thực thể con đòi hỏi revision ý
định đã quan sát được của nó. Quá trình khôi phục stack đã cài đặt sẽ từ chối
một thực thể con bị chặn riêng biệt trước khi khởi chạy bất kỳ tiến trình nào.
Các owner cũ hơn sẽ bị từ chối trước khi có bất kỳ thay đổi RPC hoặc trạng
thái khôi phục nào.

Hợp đồng này là một thành phần nguyên thủy của owner. Thao tác công khai mang
tên `stop` vẫn điều khiển thực thi hiện tại mà không cam kết rào chắn con bền
vững này; không được dùng nó để đảm bảo loại trừ sau khi khôi phục khởi động
(boot recovery). Cũng không có bộ chọn Console hay CLI nào để chuyển đổi một
ứng dụng giữa working tree của nó và một bản phát hành (release). Việc kích
hoạt nó đòi hỏi một quá trình chuyển đổi owner, độc lập với bản cập nhật
backend. Trước khi hạ cấp owner, hãy đối soát (reconcile) tường minh các rào
chắn con: một owner kiểu cũ không hiểu được chúng.

Hợp đồng tùy chọn `stoppedStackReconciliation@1` cho phép một thao tác khởi
chạy stack cục bộ tường minh đối soát toàn bộ đồ thị ứng dụng của một stack đã
dừng, bất kể nguồn của nó là một bản phát hành đã chọn hay cấu hình phát triển
đã đăng ký. Owner xác thực revision cha hiện tại, mọi generation được giữ lại
và sự vắng mặt của các process handle đang chạy. Nó thu hồi các source watch
lỗi thời và chỉ rút lui các đăng ký không có mặt trong đồ thị đã chọn. Log, kho
lưu trữ bản phát hành, hạ tầng và các stack khác vẫn giữ nguyên vẹn. Thao tác
dừng và đối soát chia sẻ cùng một ranh giới thực thi đang diễn ra (in-flight);
một lượt khởi chạy song song không thể mở lại stack.

Controller cam kết lựa chọn bản phát hành SQLite hiện có của nó phía sau rào
chắn dừng bền vững. Một lần ghi thất bại, phản hồi bị mất hoặc lỗi watcher sẽ
để lại stack ở trạng thái bị chặn rào chắn để kiểm tra và thử lại hoặc khôi
phục (rollback) một cách tường minh. Cơ chế tự động boot/resume không bao giờ
rút lui các đăng ký được giữ lại. Hợp đồng này là tùy chọn cho quá trình bàn
giao backend; các owner cũ hơn tiếp tục hỗ trợ thành phần stack không đổi và
từ chối thay đổi đồ thị trước khi controller thay đổi lựa chọn. Bản thân việc
cập nhật owner vẫn cần một khung thời gian bảo trì ứng dụng. Xem
[thay đổi các ứng dụng của một stack cục bộ](./releases.md#changing-a-local-stacks-applications).

Hãy chạy **CLI của ứng viên** với `backend upgrade <sealed-dist> --check` trước
khi lập kế hoạch kích hoạt. Lệnh này xác thực danh tính và các hợp đồng owner
của thực thể đã chọn trước khi ủy quyền cho guardian hoặc rút tải (drain)
backend. Kiểm tra này chạy lại trước khi chuẩn bị bàn giao, và ứng viên sẽ độc
lập xác minh owner của nó trước khi giành quyền kiểm soát. Một owner cũ hơn
không có khai báo năng lực không thể đáp ứng yêu cầu mới. Sự không khớp phiên
bản cũng bị từ chối; một số phiên bản lớn hơn không được mặc định là tương
thích ngược.

`backend status --json` công bố `execution.ownerCapabilities`. Trường này vắng
mặt nghĩa là backend không báo cáo các hợp đồng này; một đối tượng rỗng nghĩa
là owner của nó không công bố hợp đồng nào. `handoffSupported: true` mô tả cơ
chế chuyển giao, không phải khả năng tương thích với mọi backend trong tương
lai. Nếu thiếu một hợp đồng bắt buộc, hãy giữ backend hiện tại tiếp tục chạy và
chuẩn bị một quá trình chuyển đổi owner có kiểm soát kèm danh mục ứng dụng,
ngân sách sẵn sàng và phương án rollback. Không bao giờ vượt qua sự từ chối
bằng cách thay thế các tệp đang hoạt động hoặc thay đổi một năng lực được công
bố.

Kiểm tra tiền điều kiện của ứng viên (candidate preflight) có thời hạn 30 giây.
Các lỗi sẽ giữ lại một mã có cấu trúc `BACKEND_PREFLIGHT_*` kèm runtime hash,
PID tiến trình con, thời gian đã trôi qua, pha nạp được báo cáo gần nhất, trạng
thái thoát và stderr giới hạn dung lượng. CLI JSON giữ nguyên cùng các chi
tiết lỗi đó được truyền qua Netron. Một thông điệp tiến trình nạp chỉ mang
tính chẩn đoán: việc cấp phép vẫn đòi hỏi một phản hồi giao thức thành công.
Một lần quá thời gian với pha `not-reported` nghĩa là không nhận được tiến
trình hợp lệ nào; nó không xác lập một nguyên nhân cụ thể hay biện minh cho
việc kích hoạt ứng viên.

Một bản cập nhật nóng (warm update) yêu cầu `backendHandoffReviewProtocol: 1`
trên backend đang phục vụ và guardian của nó. `--check --json` trả về một
chấp thuận chỉ đọc (read-only admission) chứa danh tính controller, effective
configuration digest và các lần thử sao lưu chính xác. Nó có thể kiểm tra một
bản sao lưu thuộc sở hữu đã biết trong khi quá trình khôi phục đang ở trạng
thái `pending`; nó không phát hành chứng chỉ sẵn sàng, hủy công việc hay cho
phép rút lui. Các kết quả không xác định, các thao tác khôi phục (restores) và
các thao tác ngoại lai vẫn chặn bước xem xét.

Một lệnh `backend upgrade` độc lập là một thao tác tức thời: nó nhận một cấp
phép mới ngay trong lần gọi đó. Một lệnh `--check` riêng lẻ chỉ là kiểm tra,
không phải phê duyệt đã lưu. Các kế hoạch fleet và local-sync vẫn giữ lại
chấp thuận đã xem xét của chúng xuyên suốt các lần gọi.

Việc áp dụng chấp thuận sử dụng các kiểm tra revision compare-and-set của nhật
ký thao tác sao lưu. Một lần thử đã xem xét và hoàn tất sẽ được quan sát mà
không chạy lại. Một lần thử mới hoặc active revision bị thay đổi đòi hỏi một kế
hoạch mới. Sau khi rút tải, controller đóng băng checkpoint của nó và đối
chiếu registry, các định nghĩa hiệu lực, các khai báo hạ tầng đã phân giải và
ID gốc, môi trường thực thi, quyền cấp cho owner và danh mục ứng dụng với bản
xem xét.
Ứng viên sẽ kiểm tra hạ tầng gốc dựa trên đúng checkpoint đã đóng băng đó trước
khi rút lui. Một xác nhận prepare bị mất sẽ không được thử lại: hãy kiểm tra
ticket và checkpoint ban đầu trước khi tiếp tục.

## Chuyển đổi lần đầu {#first-transition}

Hãy chạy `omnitron backend status --json` trước khi lập kế hoạch cập nhật. `mode: coupled` có nghĩa là backend sở hữu trực tiếp các worker của nó. Những fork và thread đang chạy đó không thể được chuyển sang một tiến trình cha khác mà không làm thay đổi vòng đời của chúng. **Quá trình chuyển đổi lần đầu đòi hỏi một lần khởi động lại ứng dụng có kiểm soát.** Lệnh nâng cấp sẽ từ chối một daemon kế thừa trước khi rút tải (drain) hoặc dừng bất kỳ thành phần nào.

Trong một khung thời gian bảo trì đã được phê duyệt, hãy bảo toàn cấu hình hiện tại, các đăng ký dự án, danh mục đang chạy và bản build trước đó. Hợp nhất các thiết lập sau vào cấu hình daemon hiện có; không thay thế các thiết lập xác thực hoặc quyền truy cập của nó:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Thư mục này phải thuộc quyền sở hữu của người dùng daemon, có quyền `0700`, và đủ ngắn cho các đường dẫn Unix socket (socket được tạo dài nhất phải nằm trong giới hạn 100 byte). Các checkpoint và socket sử dụng quyền `0600`. Cấu hình phải có thể tuần tự hóa (serializable); các hook thực thi được đặt trong các module khởi động (bootstrap) của ứng dụng.

Bắt đầu từ một artifact backend đã được niêm phong (sealed) và xác minh trạng thái hoạt động (health), trạng thái sẵn sàng (readiness), các PID con, tư cách thành viên pool và tính toàn vẹn runtime đã đăng ký của ứng dụng. Các worker khởi động ứng dụng sử dụng adapter Omnitron và thực thể Titan đã được cài đặt của ứng dụng, giúp bảo toàn danh tính DI độc lập với cây phụ thuộc của backend. Một adapter không tương thích hoặc bị thiếu sẽ bị từ chối kèm theo lỗi tường minh.

## Build và niêm phong {#build-and-seal}

Thực hiện build và kiểm thử trong một bản checkout riêng biệt hoặc thư mục staging. Không bao giờ build lại các dependency bên dưới một ứng dụng đang chạy. Cây mã nguồn phải sạch và backend phải chứa một tệp `BUILD.json` hợp lệ.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Công cụ freezer sẽ sao chép toàn bộ cây phụ thuộc runtime đã cài đặt và tệp thực thi Node hiện tại vào một cây thư mục mới thuộc sở hữu của tài khoản thực thể (instance), viết lại các liên kết gói bên trong artifact và ghi lại hàm băm của tệp vào `RUNTIME.json`. Nó không thực hiện bất kỳ script cài đặt, nâng cấp gói hay thao tác mạng nào. Các tham số tùy chọn `package=compiled-package-directory` giúp chọn các gói workspace đã được build tường minh; phiên bản của chúng phải khớp với đồ thị phụ thuộc đã cài đặt. Hãy giữ lại artifact đã niêm phong hiện tại để phục vụ rollback. Nếu gói có bao gồm Console, toàn bộ đầu ra của nó phải hiện diện tại `webapp/dist/index.html`; một thư mục `webapp` không đầy đủ sẽ bị từ chối. Các gói headless sẽ bỏ qua thư mục này. Hãy đóng gói frontend trước khi niêm phong thay vì chỉnh sửa một artifact đã được cài đặt.

Sử dụng tệp thực thi Node và CLI của chính artifact đó khi khởi động bản phát hành đó:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Cài đặt vĩnh viễn và khởi động nguội {#permanent-installation-and-cold-start}

`backend upgrade` cài đặt cả bản ứng viên (candidate) lẫn bản rollback vào kho lưu trữ vĩnh viễn của thực thể trước khi rút tải backend. Mỗi thư mục được định danh bằng mã SHA-256 đầy đủ bên dưới `$OMNITRON_HOME/runtime/releases/`. Việc sao chép không bao giờ di chuyển hay ghi đè một bản phát hành đang chạy. Tệp thực thi Node, backend và toàn bộ cây phụ thuộc đã sao chép được xác thực lại trước khi phát hành và thực thi; một thư mục đã tồn tại với nội dung khác biệt sẽ bị từ chối.

Bộ chọn khởi động (startup selector) được lưu trữ có tính giao dịch (transactional) trong `runtime/state.db`, sử dụng kho trạng thái daemon hiện có với độ bền vững SQLite đầy đủ. Nó ghi nhận bản phát hành hiện tại, bản phát hành trước đó, phiên bản sửa đổi của bộ chọn (selector revision) và một bản phát hành launcher được ghim riêng biệt. Một lease cài đặt độc quyền ngăn chặn các tiến trình nâng cấp hoặc bộ chọn chạy đồng thời; lease của một trình cài đặt đã chết có thể được thu hồi. Quá trình khởi động nguội (cold startup) dùng chung lease đó cho đến khi daemon khởi tạo xong, loại bỏ tình trạng tranh chấp (race condition) giữa việc chọn phiên bản và tệp PID.

Sau lần nâng cấp thành công đầu tiên, hãy sử dụng điểm vào ổn định:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Đối với một `OMNITRON_HOME` khác, launcher nằm trong thư mục `runtime/bin` của thực thể đó và lưu giữ đường dẫn của thực thể. Nó đi theo bản phát hành được chọn và sử dụng chính Node của bản phát hành đó. Các đường dẫn khởi động chạy nền (detached) và chạy trực tiếp (foreground) thông thường cũng tuân theo bộ chọn này. Một artifact được chọn bị thiếu, bị chỉnh sửa hoặc không tương thích sẽ gây ra lỗi, tuyệt đối không tự động lùi về sử dụng một bản checkout mã nguồn.

Quá trình khởi động chạy trực tiếp sẽ giải phóng lease cài đặt sau khi khởi tạo xong trong khi vẫn giữ tiến trình daemon chạy. Một launcher chuyển tiếp sang runtime được chọn sẽ chờ tiến trình đó và bảo toàn mã thoát (exit status) của nó. Bộ kiểm thử chất lượng CLI gốc (native CLI qualification) bao gồm khởi động chạy nền, khởi động chạy trực tiếp đã cài đặt và chuyển tiếp từ một runtime khác, bao gồm cả tắt máy qua RPC và việc gọi lặp lại đối với một daemon đang chạy sẵn.

Để chuẩn bị một bản cài đặt trong khi backend và execution owner đang dừng:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` chỉ sao chép và xác minh. `select` từ chối nếu có backend hoặc owner đang chạy, một quá trình kích hoạt chưa hoàn tất hoặc một chuyển đổi migration không tương thích. Hãy dùng `upgrade` cho một bản cài đặt thường trú đang chạy. Việc chọn một bản phát hành không phát lại một handoff checkpoint cũ: một lần khởi động nguội bình thường sẽ đọc danh bạ dự án và cấu hình hiện tại. Một owner đang sống cùng các ứng dụng hiện có vẫn đòi hỏi quá trình khôi phục đã được xác thực thay vì đối soát lúc khởi động.

Ý định kích hoạt (activation intent) được lưu bền vững trước khi cho nghỉ (retirement); bộ chọn chỉ commit sau khi các kiểm tra sẵn sàng công khai và danh tính ứng dụng thành công. Nếu bộ điều phối chết hoặc việc phát hành thất bại, trạng thái kích hoạt chưa hoàn tất sẽ chặn khởi động nguội. `backend recover` có thể xác minh và xác nhận một tiến trình kế nhiệm đã sẵn sàng mà không cần khởi chạy bộ điều phối thứ hai; nếu không, nó sẽ khôi phục bản rollback đã xác minh sau khi chứng minh được backend đã vắng mặt và danh mục của owner không thay đổi. Các công cụ chẩn đoán và khôi phục quản trị vẫn có thể truy cập thông qua launcher ổn định trong trạng thái này. Sau một lần kích hoạt thành công, bản phát hành quản lý đã được chứng minh sẽ trở thành bootstrap khôi phục; một bản ứng viên thất bại không thể thay thế nó. Một lần rollback về phiên bản kế thừa sau đó vẫn giữ lại bản phát hành quản lý đủ năng lực đó.

`execution/active-backend.json` vẫn là một biên nhận chẩn đoán. Cơ sở dữ liệu cài đặt là bộ chọn khởi động. Không có cơ chế tự động xóa bản phát hành: hãy giữ lại các bản phát hành đang chọn, rollback và launcher, cùng mọi artifact vẫn đang được một owner hoặc ứng dụng sử dụng. Cụ thể, việc cài đặt một backend vĩnh viễn không di dời một owner đang chạy sẵn khỏi artifact gốc của nó.

## Thay thế backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` xác thực cả hai artifact ứng viên và rollback mà không rút tải các yêu cầu.
Bất cứ khi nào có hạ tầng được bảo toàn (bao gồm các thế hệ gateway từ checkout
dự án được giữ lại), quá trình thay thế sẽ xác minh **cả** việc tiếp nhận của
bản ứng viên lẫn bản rollback trước khi ủy quyền cho một guardian hiện có, và
xác minh lại một lần nữa với checkpoint đã đóng băng trước khi cho nghỉ, phân biệt
giữa từ chối cấp container và cấp peer thông qua các mã lỗi định kiểu
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`, `peer-unverified`,
`peer-unhealthy`). Quá trình kích hoạt lặp lại việc xác thực trước khi cho nghỉ. Các tệp migration cơ sở dữ liệu bị thay đổi sẽ bị từ chối theo mặc định. Việc mở rộng schema master tương thích đòi hỏi kế hoạch riêng biệt, chính xác được mô tả bên dưới. Quá trình thay thế cũng kiểm tra nhật ký migration hiện có thông qua Kysera runner dùng chung của Omnitron trước khi mở lưu lượng truy cập công khai (public ingress). Các migration đang chờ, bị thay đổi hoặc không xác định chưa được phê duyệt sẽ khiến trạng thái sẵn sàng bị từ chối; bước kiểm tra này không bao giờ tạo lịch sử hay áp dụng migration. Các bản ghi kế thừa không có checksum vẫn bị đánh dấu là chưa được xác minh tường minh bởi `omnitron migrate verify --daemon`. Việc áp dụng một migration riêng lẻ không thể bỏ qua bước kiểm tra tương thích của artifact.

Quá trình thay thế diễn ra qua các ranh giới sau:

1. Từ chối các phiên SSH đang hoạt động, truyền tệp, pipeline và build bản phát hành. Rút tải cho đến khi hoàn tất phản hồi đối với các lệnh gọi RPC đã tiếp nhận, thao tác thuộc tính, tác vụ Netron và quá trình đối soát hạ tầng.
2. Xác minh và cài đặt các artifact ứng viên/rollback; xác thực danh tính và thông số kỹ thuật container gốc. Ghi nhận quyền sở hữu dự án, độ trễ thử lại (retry backoff), cấu hình giám sát và danh tính ứng dụng vào một checkpoint riêng tư.
3. Tạm dừng thu thập metric và đánh giá cảnh báo. Hoàn tất việc thu thập mọi mẫu từ tiến trình con đã yêu cầu và lưu bền vững lô dữ liệu đã chấp nhận. Chờ các tác vụ cảnh báo đang thực thi (in flight) hoàn tất. Khi các bước này thành công, ghi nhận quyền cấp phát cho bộ điều phối mới (controller grant) trước khi cho phép thao tác ghi đầu tiên của nó. Owner kiểm tra epoch trên các thao tác ghi và xác nhận.
4. Chỉ cho nghỉ các dịch vụ backend. Owner tiếp tục chạy các ứng dụng và thu thập log.
5. Khởi động bản ứng viên và tiếp nhận hạ tầng hiện có. Mở RPC công khai và tiếp tục thu thập metric ngay khi bản ứng viên sẵn sàng.
6. Xác minh trạng thái sẵn sàng công khai, danh tính owner, epoch, PID của các ứng dụng, thời gian khởi động và số lần khởi động lại. Chỉ sau đó mới hoàn tất quá trình cho nghỉ.

**Nếu handoff hết thời gian chờ (timeout) trước khi cho nghỉ.** Backend đang phục vụ sẽ tiếp tục thu thập metric.
Kiểm tra `omnitron --json backend installation` để xem có quá trình kích hoạt nào chưa hoàn tất không và
`omnitron --json status` để xem các thế hệ của owner và ứng dụng.
`omnitron --json metrics` hiển thị lần ghi đã commit gần nhất, các mẫu đang nằm trong hàng đợi và
số lượng đã bị loại bỏ trong tiến trình này.

Một backend đang phục vụ được build từ `0f4b697b` hoặc bản hậu duệ sẽ báo cáo tác vụ mà nó
đang chờ tại thời hạn 30 giây. Ví dụ: `child metric sampling` xác định một
lượt lấy dữ liệu đang chờ xử lý, `metric storage flush` xác định thao tác ghi xuống lưu trữ, và
`writing the firing delivery receipt` xác định một thao tác ghi cơ sở dữ liệu sau khi một cảnh báo
đã được gửi đi. `pendingSamples` và `writing` hiển thị trạng thái hàng đợi metric tại thời điểm đó.
Việc lưu bền vững metric có thể hoàn tất trong khi một thông báo vẫn đang được gửi đi.
Các bản build cũ hơn chỉ báo cáo một lỗi timeout metric duy nhất cho tất cả các lượt chờ này.

Một pool có thể thay thế một worker sau quá trình handoff theo chính sách tái chế (recycling) thông thường của nó. Trước tiên hãy so sánh danh mục được ghi nhận tại thời điểm bàn giao. Đối với một thay đổi PID sau đó, hãy đối chiếu worker ID trong log của owner với lý do tái chế của nó (ví dụ: `max_lifetime`) và mã thoát của nó.

Một bản ứng viên thất bại sẽ bị dừng lại và artifact trước đó được khởi động lại dưới một epoch mới. Rollback không tái sử dụng một grant cũ. Việc không chứng minh được danh tính hoặc bảo toàn danh mục sẽ dừng quá trình khôi phục tự động thay vì phỏng đoán tiến trình nào cần tắt hoặc khởi chạy lại.

Một dịch vụ bị lỗi trước khi tạo container có thể chuyển giao trạng thái lỗi của nó khi kết quả kiểm tra Docker gốc xác nhận rằng container đó không tồn tại. Checkpoint ràng buộc sự vắng mặt đó tách biệt khỏi dịch vụ mong muốn và lỗi của nó; bản ứng viên sẽ xác minh lại điều này và bảo toàn trạng thái lỗi. Một Docker daemon không khả dụng không phải là bằng chứng về sự vắng mặt. Một container từng được quan sát trước đó nhưng bị mất, danh tính/thông số kỹ thuật container bị thay đổi hoặc checkpoint kế thừa thiếu bằng chứng này vẫn sẽ bị từ chối chuyển giao. Handoff không sửa chữa hạ tầng hay biến một dịch vụ đang lỗi thành khỏe mạnh.

### Xác minh biên nhận mount trước đó {#historical-mounts}

Một số backend cũ hơn ghi nhận các mount theo đúng thứ tự do Docker trả về.
Trong quá trình handoff, bản ứng viên kiểm tra từng container được giữ lại một lần. Nếu phép
so sánh chuẩn hóa (canonical comparison) cho kết quả khác biệt, bản ứng viên có thể so sánh toàn bộ
biên nhận trước đó với chính các quan sát đó theo thứ tự ban đầu của chúng.
Nó không thể trộn lẫn các định dạng so sánh giữa các dịch vụ hoặc thử các thứ tự thay thế.

Sau khi khớp, bộ giám sát (monitor) sẽ sử dụng các phép so sánh chuẩn hóa. Nó giữ lại sự
phê duyệt ban đầu cho quá trình khôi phục và kiểm tra lại các tài nguyên khi quay lại. Nếu bằng chứng
bắt buộc bị thiếu, handoff sẽ dừng lại. Một tệp gateway đã thay đổi đòi hỏi một
[bản cập nhật cấu hình đã được rà soát](./releases.md#prepare-gateway) riêng biệt. Chỉ riêng một
container đang chạy không thể chứng minh được các worker của nó đã nạp cấu hình nào.

## Khôi phục sau sự cố sập backend {#recovery-after-a-backend-crash}

Một resident backend được niêm phong (sealed) duy trì một nhật ký khôi phục riêng tư bên cạnh owner socket, tại `execution/recovery.db`. Nó tái sử dụng kho lưu trữ SQLite của daemon với `synchronous=FULL`. Trước khi thay đổi dữ liệu sổ sách quyền sở hữu, nó sẽ vô hiệu hóa bền vững chứng chỉ trước đó; nếu thao tác ghi thất bại, thay đổi (mutation) sẽ bị từ chối. Bản chụp (snapshot) gần nhất vẫn được lưu riêng để phục vụ chẩn đoán nhưng không bao giờ được chấp nhận làm chứng chỉ khôi phục hiện tại.

Mỗi năm giây, một backend ở trạng thái yên tĩnh sẽ đọc thông tin sổ sách về owner, sổ đăng ký dự án (project registry) và hạ tầng mà không xả lưu lượng ingress, cấp phát container hay tạm dừng ứng dụng. Nó chỉ công bố một thế hệ (generation) ổn định khi không có thay đổi thực thi hoặc thao tác vòng đời nào chưa hoàn tất. Các phiên SSH, truyền tải, pipeline và bản dựng đang hoạt động sẽ ngăn quá trình cấp chứng chỉ. Các bản chụp không thay đổi sẽ không bị ghi lại. `execution.recovery` báo cáo `pending`, `ready` hoặc `unavailable` kèm lý do; một thao tác đang chờ xử lý không phải là lỗi sức khỏe của ứng dụng.

Chạy `omnitron backend recover` không kèm checkpoint để khôi phục một backend bị sập từ chứng chỉ hiện tại của nó. Lệnh này sẽ từ chối nếu controller vẫn đang sống, quá trình kích hoạt chưa hoàn tất, artifact được chọn chưa được xác minh hoặc bị khác đi, sổ đăng ký dự án bị thay đổi từ bên ngoài, quyền cấp (grant) của owner/controller đã thay đổi, hoặc có bất kỳ sai khác nào trong danh mục ứng dụng đã ghi nhận. Việc tiếp nhận hạ tầng sẽ kiểm tra đặc tả container thực tế trước khi chuyển sang trạng thái sẵn sàng công khai. Quá trình khôi phục xin một fenced grant mới và đi theo đúng luồng thay thế đã được xác thực như một bản cập nhật có kế hoạch; nó không bao giờ chạy lại quá trình khởi động ứng dụng hay các bước migration.

Sự cố sập xảy ra giữa một thay đổi có thể khiến trạng thái khôi phục chưa được cấp chứng chỉ. Danh mục tiến trình bị thay đổi, bao gồm cả việc ứng dụng khởi động lại sau khi cấp chứng chỉ, cũng đòi hỏi phải đối soát (reconciliation) thay vì tự động tiếp nhận. Hãy dựa vào lý do được báo cáo và nhật ký riêng tư để điều tra; không được dừng một owner đang sống chỉ để vượt qua bước kiểm tra. Nếu bản thân quá trình khôi phục bị gián đoạn sau khi đã chuẩn bị grant, bản cài đặt runtime sẽ ghi lại checkpoint bàn giao tường minh cho lệnh `omnitron backend recover /absolute/private/handoff-ID.json`.

Các tùy chọn điều khiển khôi phục và nâng cấp chuyên biệt bổ sung:

- **Khôi phục ngược về ứng viên đã có chứng chỉ (certified-candidate rollback):** nếu một backend ứng viên đã công bố chứng chỉ khôi phục của riêng nó trước khi bước kiểm tra danh mục cuối cùng thất bại, hãy xem trước và áp dụng việc khôi phục ngược bằng `omnitron backend recover <checkpoint> --certified-candidate --check` và `--review <sha256>`.
- **Khôi phục trạng thái hiện tại nguội (cold current-state recovery):** sau khi một tiến trình ghi đã được rà soát thoát trong trạng thái giữ `unconfirmed`, hãy kiểm tra `omnitron backend installation --recovery` (`userServiceBinding`) và rà soát khôi phục bằng `omnitron backend recover --current-state --check`, tiếp theo là `--review <digest>`.
- **Checkpoint guardian & nâng cấp đã kiểm tra trước:** chuẩn bị thay thế guardian từ một checkpoint khôi phục hiện có bằng `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`, hoặc thực thi nâng cấp gắn với một tệp kiểm tra đã lưu bằng `omnitron backend upgrade <dist> --from-check <file>`.
- **Báo cáo tiến trình & đồng bộ cục bộ tự động:** đặt `OMNITRON_UPDATE_PROGRESS=1` để truyền phát các sự kiện tiến trình phân tách bằng ký tự xuống dòng trên stderr trong khi chạy `omnitron --json runtime update`. Đối với phạm vi phát triển cục bộ không thay đổi, hãy dùng `pnpm exec xec update local-auto --status` và `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (hoặc `pnpm exec xec host-update` cho việc nâng cấp máy chủ).
- **Khả năng tương thích khi quay lui Studio và Flows:** trước khi quay lui một controller về bản phát hành niêm phong cũ hơn, hãy kiểm tra `shared/controller-journal-formats.json` (`studioProviders: 1`) và xả (drain) hoặc rào chắn (fence) các lượt nhóm Studio đang hoạt động, các phiên adapter đồng thời và các lượt truyền peer flow; một controller cũ ra đời trước một định dạng nhật ký sẽ không thể mở lại an toàn các bản ghi phòng hoặc truyền flow mới hơn.

Bản thân nhật ký không tự cài đặt trình giám sát cấp hệ điều hành hay cam kết khôi phục khỏi lỗi của owner hoặc máy chủ. Chế độ không quản lý (unmanaged) vẫn cần người vận hành hoặc controller bên ngoài gọi quy trình khôi phục sau khi đã chứng minh backend thực sự chết.

## Giám sát hệ điều hành độc lập {#independent-os-supervision}

Khi bật `executionHost.enabled`, lệnh `omnitron service install --prepare` sẽ ghi một kế hoạch có thể rà soát vào `runtime/supervision-plan` mà không dừng các tiến trình hay nạp các dịch vụ hệ điều hành. Kế hoạch này chứa cấu hình runtime riêng tư và định nghĩa của cả hai dịch vụ. Đối với một backend đang chạy, bước chuẩn bị yêu cầu chứng chỉ khôi phục hiện tại của backend đó và lấy môi trường từ tiến trình đó. Nó sẽ chờ tối đa 15 giây cho một chứng chỉ đang chờ xử lý, giải phóng khóa thuê cài đặt (installation lease) giữa các lần thử để bên phát hành có thể tiếp tục tiến trình. Mỗi lần thử đều lặp lại các bước kiểm tra tiếp nhận; chứng chỉ phải khớp với cả PID backend hiện tại lẫn runtime đã chọn. Nếu hết thời gian chờ, hệ thống sẽ báo cáo lý do từ chối cụ thể và không phát hành kế hoạch dang dở nào. Quá trình chờ này không bao giờ dừng tiến trình hay bỏ qua bước xác thực khôi phục. Quá trình cài đặt giữ nguyên môi trường đã chuẩn bị xuyên suốt khoảng dừng thay vì thay thế bằng các giá trị của shell đang thực hiện cài đặt. Một owner đang hoạt động nhưng không được quản lý không thể thay đổi quyền sở hữu dịch vụ hệ điều hành tại chỗ: hãy hoàn tất việc tắt có kiểm soát ban đầu trước khi chạy `omnitron service install`. Quá trình cài đặt sẽ từ chối khi backend hoặc owner đang chạy thay vì tự động dừng chúng.

Kế hoạch mặc định ghim cả hai vai trò vào runtime đã chọn. Để chuẩn bị một owner đã cài đặt khác, hãy dùng `omnitron service install --prepare --owner-runtime <sha256>`. Trình xác minh artifact thông thường sẽ kiểm tra các byte đã niêm phong, khả năng tương thích native và năng lực thực thi của nó đối chiếu với backend đã chọn. Kế hoạch ghi lại cả hai mã băm và kết xuất từng vai trò từ tệp thực thi riêng của nó; quá trình cài đặt yêu cầu mã băm của owner, mã băm của backend đã chọn và phạm vi dịch vụ phải khớp nhau. Điều này cho phép kết hợp khôi phục đã được thẩm định rõ ràng mà không cần chỉnh sửa các tệp dịch vụ được tạo ra. Tuy nhiên, nó không đảm bảo tính tương thích của ứng dụng hay lược đồ dữ liệu: hãy thẩm định riêng các yếu tố đó, bao gồm mọi giới hạn về theo dõi mã nguồn.

Sau khi dừng instance, hãy lặp lại `omnitron service install --prepare` để rà soát một owner đã cài đặt khác hoặc backend mới được chọn. Bước chuẩn bị sẽ xác thực cấu trúc, instance, thư mục thực thi, phạm vi dịch vụ và danh tính vai trò native của kế hoạch đã lưu. Nó sao chép chính xác môi trường riêng tư đã lưu, bao gồm cả các bí mật (secrets), ngay cả khi shell đang chuẩn bị không có các biến tương ứng. Bản ghi đã lưu không hợp lệ sẽ bị từ chối; bước chuẩn bị không thay thế nó bằng các giá trị mặc định của shell. Hãy rà soát kế hoạch mới trước khi cài đặt. Quá trình cài đặt vẫn từ chối các lựa chọn owner hoặc backend đã thay đổi cho đến khi một bước chuẩn bị tường minh ghi nhận các ràng buộc đó.

Bước chuẩn bị và cài đặt dùng chung khóa thao tác runtime. Quá trình cài đặt cũng yêu cầu các tác vụ launchd phải được gỡ nạp (unloaded), hoặc các unit systemd phải ở trạng thái không hoạt động và không có tác vụ nào đang xếp hàng, đồng thời kiểm tra lại bằng chứng tiến trình trước khi ghi các tệp đang hoạt động. Kết quả truy vấn hệ điều hành không xác định sẽ khiến việc cài đặt bị từ chối. Đối với một khung bảo trì owner đã lên kế hoạch, trước tiên phải yêu cầu có chứng chỉ khôi phục sẵn sàng, guardian sẵn sàng không có thao tác nào đang chờ xử lý, và lựa chọn runtime đã ổn định; một chứng chỉ có thể chuyển sang trạng thái sẵn sàng trước khi quá trình bàn giao kết thúc.

Đối với khung bảo trì owner, hãy rà soát và dừng từng stack ứng dụng bằng `stack stop <project> <stack> --keep-infrastructure --dry-run`, sau đó thực thi cùng chế độ đó kèm theo mã digest rà soát của nó. Thao tác này giữ lại cơ sở dữ liệu, bộ nhớ đệm, các container khác của stack, quyền sở hữu và các bản phát hành đã chọn, đồng thời vô hiệu hóa bền vững việc tiếp tục ứng dụng và rào chắn các lượt khởi động từ trình theo dõi/khôi phục. Hãy xác nhận tiến trình đã thoát và mọi biên nhận trên từng node trước khi tắt các dịch vụ owner native. Không thay thế bằng thao tác dừng toàn bộ stack khi kế hoạch yêu cầu hạ tầng vẫn phải khả dụng. Bản thân các container được giữ lại không chứng minh được tính an toàn khôi phục của ứng dụng hay lược đồ dữ liệu; hãy thẩm định riêng các bản phát hành chính xác và quy trình khôi phục theo miền nghiệp vụ. Sau khi owner mới được xác minh, hãy khởi động tường minh các bản phát hành đã rà soát và kiểm tra tình trạng hoạt động của chúng. Việc khởi động lại backend hoặc owner không được phép âm thầm hoàn tác lệnh dừng bảo trì.

Owner chạy trong `dev.omnitron.owner` trên macOS hoặc `omnitron-owner.service` trên Linux. Dịch vụ daemon hiện có chạy một guardian, thành phần nắm giữ mọi thế hệ backend. Nó sử dụng cùng các hàm thay thế và khôi phục có chứng nhận như CLI. Các thao tác nâng cấp và khôi phục qua CLI được ủy quyền thông qua Unix socket riêng tư của nó, nhờ đó một tiến trình kế nhiệm khởi chạy từ shell không thể thoát khỏi sự giám sát của hệ điều hành. Danh tính điều khiển riêng tư của backend đã chọn sẽ xác định thư mục gốc của instance trước khi tra cứu supervisor; một socket công khai tùy chỉnh không bao giờ bị chuyển hướng sang instance mặc định của shell gọi lệnh. Quá trình khôi phục lấy thông tin instance từ checkpoint đã xác thực hoặc nhật ký (journal) có chứng nhận và kiểm tra thư mục thực thi của nó. Guardian sẽ từ chối nâng cấp hoặc khôi phục của một instance khác. Không có endpoint HTTP công khai nào để lộ socket này.

Việc kiểm tra sức khỏe định kỳ của guardian không đại diện cho một thao tác của người vận hành. Một lệnh có thể giữ chỗ tiếp nhận trong khi quá trình kiểm tra chỉ đọc đó hoàn tất, tối đa mười giây. Lệnh thứ hai, quá trình khôi phục chủ động hoặc lệnh tắt hệ thống sẽ bị từ chối. Quá trình tiếp nhận lặp lại các bước kiểm tra cô lập trước khi bắt đầu công việc. Một lệnh đã hết thời gian chờ sẽ không bao giờ được thực thi sau đó, và `operationPending` bao gồm cả lệnh đã được giữ chỗ. Bản sửa lỗi nằm ở guardian: chỉ thay thế riêng backend không thể cập nhật hành vi tiếp nhận của một guardian cũ hơn.

Trước khi chấp nhận owner được quản lý, backend xác minh các PID chính của launchd/systemd native, tiến trình cha guardian của nó và, trên Linux, các cgroup riêng biệt giữa owner và backend. Chỉ riêng cấu hình hay các cờ môi trường không thể thiết lập sự cô lập. Các điểm đầu vào dịch vụ xác minh artifact đã ghim của chúng trước khi nạp runtime. Các ứng viên backend vẫn nằm trong nhóm tiến trình của guardian; các tiến trình owner và ứng dụng vẫn nằm trong dịch vụ riêng biệt của chúng.

Nếu backend bị sập, guardian chỉ khôi phục nó từ một checkpoint có chứng nhận hoặc một lượt kích hoạt bị gián đoạn đã được ghi nhận. Nếu guardian bị sập, hệ điều hành sẽ khởi động lại nó và các bước kiểm tra quyền sở hữu tương tự được áp dụng. Các lần thử lại khôi phục sử dụng thời gian chờ tăng dần có giới hạn (bounded backoff) và lưu giữ nguyên nhân khi không thể chứng minh được trạng thái. Lệnh `omnitron service status` đọc thông tin chẩn đoán của guardian ngay cả khi backend không khả dụng; các tệp riêng tư `execution/supervisor.log`, `supervisor-state.json` và `backend-startup.log` cung cấp bằng chứng nền tảng. Một backend đang sống nhưng chưa được xác minh sẽ không bao giờ bị nhân bản hay tự động kết liễu.

Dịch vụ owner cố tình không tự khởi động lại sau khi gặp sự cố trong cùng một lần khởi động máy chủ. Một số ứng dụng cổ điển sử dụng các nhóm tiến trình riêng biệt, vì vậy một owner mới không thể giả định rằng mọi tiến trình của owner tiền nhiệm đều đã biến mất. Một biên nhận bền vững sẽ phân biệt giữa việc tắt sạch sẽ, lần khởi động máy chủ mới và quyền sở hữu không chắc chắn. Hãy đối soát các tiến trình còn sót lại trước khi khôi phục owner; chỉ sửa biên nhận không phải là đối soát. Lệnh `omnitron down` thông thường sẽ dừng cả dịch vụ lẫn ứng dụng, và `omnitron up` sẽ khởi động lại chúng. Các lần khởi động lại từ hệ điều hành chỉ dành cho backend sẽ giữ lại các ứng dụng khi có sẵn checkpoint có chứng nhận.

Đối với phạm vi hệ thống (system), hãy chuẩn bị với tư cách tài khoản sở hữu instance không phải root bằng lệnh `omnitron service install --scope system --prepare`, sau đó nhờ quản trị viên cài đặt các tệp unit đã rà soát tại các đường dẫn được báo cáo. Các system unit sẽ nêu rõ tên tài khoản đó. Không chuẩn bị runtime ứng dụng bằng quyền root hay sao chép bí mật vào các chỉ thị môi trường của unit. Bản ghi giám sát riêng tư lưu giữ các giá trị môi trường runtime cần thiết; các định nghĩa unit chỉ mang đường dẫn instance.

### Di chuyển một node Linux hiện có {#migrating-an-existing-linux-node}

Một daemon gắn kết trực tiếp sẽ nắm giữ các tiến trình ứng dụng của nó. Lần chuyển đổi đầu tiên sang các dịch vụ hệ thống độc lập đòi hỏi phải khởi động lại ứng dụng có kiểm soát. Các lần thay thế **backend** tiếp theo sẽ giữ nguyên owner, PID của ứng dụng và các ràng buộc phụ thuộc runtime. Việc thay thế chính owner vẫn yêu cầu một khung bảo trì.

Hãy chuẩn bị một bản sao đã niêm phong sử dụng tệp thực thi Node và các gói phụ thuộc đã cài đặt của node đó. Trước khi dừng bất cứ thứ gì, hãy xác thực các trình đọc khởi tạo (bootstrap readers) của ứng dụng, tình trạng vận hành, quyền truy cập socket riêng tư, danh tính supervisor native và môi trường đã lưu. Lưu lại cấu hình cũ, định nghĩa unit, thông tin đăng ký dự án và các bản sao lưu SQLite trực tuyến; chuẩn bị các unit owner/backend mới cùng quy trình khôi phục lùi (rollback) cụ thể song song với bản cài đặt đang chạy.

Việc thay thế owner cũng đòi hỏi các bước kiểm tra khôi phục nguội (cold recovery) của ứng dụng theo cả hai chiều. Hãy chạy quy trình tiếp nhận bản phát hành thông thường đối với các bản đăng ký dự án thực tế, dữ liệu cấu hình đầu vào và các gói lưu trữ đã chọn cho cả phiên bản ứng viên lẫn phiên bản khôi phục lùi. Launch handle được giữ lại của một ứng dụng đang chạy không chứng minh được rằng một owner mới tinh có thể nạp bản phát hành của nó sau khi các đầu vào đó thay đổi. Chỉ riêng các bước kiểm tra bàn giao backend thành công không đủ để thẩm định khả năng khôi phục đó. Hãy xử lý sự sai lệch khai báo trước khung bảo trì; không bỏ qua bước xác minh mã digest trong quá trình khôi phục.

Các tiến trình con khởi tạo và các pool sử dụng `cwd` đã khai báo của ứng dụng, hoặc mặc định quay về thư mục dự án của nó. Các tệp bền vững thuộc về vị trí đó hoặc một thư mục dữ liệu được cấu hình tường minh, tuyệt đối không nằm trong runtime đã niêm phong của owner. Hãy xác thực ranh giới này bằng các tiến trình con thực tế; việc mã băm gói không thay đổi không phải là lý do để bỏ qua các thao tác ghi bất ngờ vào cây runtime đã cài đặt.

Hãy bảo toàn tài khoản của instance hiện có, thư mục gốc (home) và các ràng buộc phụ thuộc ứng dụng. Việc chuyển đổi một bản cài đặt kế thừa do root sở hữu sang một tài khoản khác là một đợt di chuyển riêng biệt: nó có thể ảnh hưởng đến tệp ứng dụng, thông tin xác thực và quyền truy cập container. Luồng `service install --prepare` tự động tiếp tục yêu cầu tài khoản không phải root cho các bản cài đặt hệ thống mới. Một đợt di chuyển do quản trị viên rà soát đối với instance hiện có thuộc quyền sở hữu của root phải giữ nguyên tường minh danh tính đó và các đường dẫn điều khiển riêng tư; nó không cho phép chạy thêm daemon thứ hai hay dùng chung socket.

Trong khung bảo trì đã được phê duyệt, hãy tắt tính năng theo dõi tệp, dừng các ứng dụng một cách êm đẹp, xác minh tiến trình của chúng đã thoát hết, rồi cho dừng hẳn daemon cũ. Bật chế độ thực thi thường trú, chọn runtime đã niêm phong và cài đặt hai dịch vụ được giám sát độc lập. Khởi động owner trước backend. Xác nhận danh mục ứng dụng ban đầu, tình trạng vận hành, chứng chỉ khôi phục sẵn sàng, các cgroup native riêng biệt và cơ chế truyền nhật ký bền vững trước khi chuyển sang node khác.

Hãy lên kế hoạch riêng cho việc khởi động tiến trình và trạng thái sẵn sàng theo miền nghiệp vụ. Một bộ xử lý luồng có thể đang trực tuyến trong khi vẫn đang tái tạo lại một cửa sổ quan sát hoàn chỉnh; một kết nối khỏe mạnh hay PID đang chạy không phải là bằng chứng cho thấy đầu ra của nó đã sử dụng được. Hãy thiết lập ngưỡng thời gian chấp nhận dựa trên yêu cầu dữ liệu thực tế, độ trễ khởi động và nhịp lấy mẫu của khối lượng công việc. Chẳng hạn, một cửa sổ đầu vào năm phút có thể cần thêm trọn một phút nữa tại ranh giới. Một ngưỡng timeout kiểm tra sức khỏe chung chung bốn phút sẽ ép phải khôi phục lùi không cần thiết và tạo ra khoảng trống thứ hai trong dữ liệu đầu vào đó.

Hãy ghi nhận lần kiểm tra đang chờ mới nhất, nguyên nhân và thời gian chờ đã trôi qua. Một kết nối thành công sau đó sẽ thay thế lỗi socket trước đó trong kết quả chẩn đoán; đừng báo cáo lỗi cũ đó khi tình trạng nghiệp vụ mới là tác nhân chặn thực sự. Hãy giữ nguyên kết quả kiểm tra sức khỏe gốc và tạm giữ các đầu ra phụ thuộc cho đến khi kiểm tra đạt yêu cầu. Tuyệt đối không ngụy tạo tính đầy đủ, phát lại một dự báo đã bỏ lỡ, hay liên tục khởi động lại một trình thu thập đang khỏe mạnh chỉ để xóa cảnh báo cửa sổ dữ liệu. Hãy đưa các yêu cầu sẵn sàng tương tự vào bước xác minh khôi phục lùi. Nếu việc khôi phục runtime đã thành công nhưng tính sẵn sàng dữ liệu vẫn đang chờ, hãy báo cáo riêng rẽ hai trạng thái đó và xác minh quá trình khôi phục trước khi đóng hồ sơ bảo trì.

Quá trình khôi phục lùi (rollback) khôi phục quyền sở hữu dịch vụ, cấu hình và runtime đã giữ lại. Trước tiên, nó phải chứng minh được rằng owner mới và các tiến trình ứng dụng của nó đã dừng hẳn. Hãy giữ lại các bản ghi nhật ký mới được ghi, xác nhận sao chép (replication acknowledgments) và dữ liệu ứng dụng: không khôi phục đè một ảnh chụp SQLite từ trước khi chuyển đổi lên chúng. Giữ lại các nhật ký runtime và thực thi của đợt chuyển đổi thất bại để phục vụ chẩn đoán.

Việc triển khai ứng dụng từ xa nhận diện một backend được quản lý đã niêm phong và ổn định thông qua runtime đã chọn, tiến trình cha guardian native và các cgroup owner/backend riêng biệt. Một lựa chọn cũ kỹ hoặc tiến trình không khớp sẽ bị từ chối. Quy trình `fleet upgrade` dạng gắn kết sẽ từ chối một node được giám sát độc lập trước khi dừng hoặc gắn lại bất kỳ ứng dụng nào. Hãy dùng `fleet rollout` cho các backend được quản lý từ xa đã đăng ký và `backend upgrade <sealed-runtime>/packages/0/dist` cho supervisor cục bộ. Giữ lại các gói framework vẫn đang được ứng dụng tham chiếu.

## Siêu dữ liệu checksum trên các migration hiện có {#checksum-metadata-on-existing-migrations}

Việc thêm một checksum được khai báo vào một procedural migration hiện có không làm thay đổi thao tác schema của nó. Bước kiểm tra tính tương thích dùng chung cho cả quá trình chọn nguội (cold selection) và thay thế backend chỉ chấp nhận thay đổi này khi toàn bộ tệp và thư mục migration không thay đổi, đồng thời cú pháp thực thi của registry hoàn toàn giống hệt nhau sau khi loại bỏ các thuộc tính checksum dạng hằng số (literal) đó. Tên, thứ tự, các liên kết `up`/`down` được import và các tham chiếu SQL migration phải giữ nguyên. Các mục động (dynamic entries), phần thân bị thay đổi, hook, câu lệnh bổ sung và việc thay thế một checksum đã được khai báo từ trước đều bị từ chối. Quá trình kiểm tra sẽ phân tích cú pháp các registry mà không import chúng hoặc thực thi mã migration.

Một guardian cũ hơn vẫn so sánh toàn bộ registry theo từng byte. CLI của bản ứng viên sẽ giải thích giới hạn này trước khi rút tải (drain) bất kỳ thành phần nào. Hãy sử dụng [quy trình chuyển đổi guardian hiện có](#updating-the-guardian) để cài đặt một guardian hỗ trợ `migrationChecksumMetadata: 1`, trong khi vẫn giữ nguyên backend đã chọn, execution owner và các tiến trình ứng dụng. Sau đó chạy lại `backend upgrade --check` và thực hiện quá trình chuyển đổi backend đã được rà soát. Thao tác này không yêu cầu thay thế owner; các thay đổi năng lực khác của owner vẫn là một thao tác bảo trì riêng biệt.

Bước kiểm tra tính tương thích này không viết lại hay tiếp nhận bất kỳ dòng lịch sử migration nào. Các checksum null trong lịch sử vẫn giữ trạng thái chưa xác định, bao gồm cả thời điểm thực thi ban đầu của chúng. Việc rollback về một registry cũ hơn có thể xóa bỏ các khai báo checksum, nhưng không bao giờ xóa các checksum đã được ghi nhận khỏi cơ sở dữ liệu. Runtime cũ hơn đó có thể không xác minh được các khai báo này; nó không được phép được báo cáo như bằng chứng toàn vẹn mới. Các thay đổi về SQL/schema vẫn yêu cầu kế hoạch schema riêng biệt bên dưới.

## Mở rộng schema tương thích {#compatible-schema-expansion}

Thay đổi schema và thay thế backend là hai thao tác tách biệt. `omnitron backend schema prepare` đọc cơ sở dữ liệu của master đang chạy và lưu một kế hoạch riêng; `omnitron backend schema apply` áp dụng hoặc tiếp tục kế hoạch đó dưới cùng một Kysera advisory lock như các migration Omnitron thông thường.

Nếu launcher đang hoạt động có từ trước khi có các lệnh này, hãy gọi trực tiếp bản ứng viên đã được xác minh: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Việc chỉ cài đặt một artifact không tự động chọn nó hay cập nhật launcher đang chạy. Sau khi kích hoạt backend thành công, launcher ổn định sẽ sử dụng bản phát hành đã chọn.

Trước khi chuẩn bị, hãy kích hoạt một cầu nối tương thích (compatibility bridge) hỗ trợ giao thức mở rộng schema phiên bản 1 trong khi vẫn giữ nguyên migration registry hiện có. Đối với các dịch vụ độc lập, hãy cập nhật guardian lên bản phát hành hiểu được các kế hoạch schema. Cả hai bước này đều giữ nguyên execution owner và các tiến trình ứng dụng. Một backend cũ không có giao thức tương thích sẽ bị từ chối.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Bước chuẩn bị cài đặt bản ứng viên đã đóng gói (sealed candidate) mà không chọn hoặc chạy nó làm backend. Từ Omnitron 0.4.13, bước này sử dụng cùng quy trình rà soát quyền sở hữu mới như khi bàn giao backend: một bản sao lưu đã biết do cục bộ sở hữu có thể tiếp tục chạy trong khi cơ sở dữ liệu được kiểm tra. Quá trình rà soát này không hủy bản sao lưu cũng không chứng nhận khả năng khôi phục. Việc áp dụng schema vẫn yêu cầu một chứng nhận khôi phục ở trạng thái nhàn rỗi (idle recovery certificate) hiện hành; riêng bước chuẩn bị không cấp quyền cho bất kỳ DDL nào. Kế hoạch xác định cả hai mã băm runtime đầy đủ, instance, danh tính cơ sở dữ liệu và schema PostgreSQL thực tế, phần thân migration không đổi, registry theo đúng thứ tự, các checksum mới chính xác, lịch sử hiện tại và owner được giữ lại. Kế hoạch không chứa mật khẩu cơ sở dữ liệu. Chỉ những migration được khai báo tường minh là phần mở rộng tương thích ngược trong chính sách đã được rà soát của bản ứng viên mới đủ điều kiện. Chỉ riêng tên tệp mới là chưa đủ. Chính sách 0.4.13 đã phát hành bao gồm kết quả biên nhận sao chép (replication receipt outcomes), lịch sử chỉ số (metric history), cluster lease và các bản ghi tiếp nhận pipeline có thể null (nullable pipeline admission records). Mỗi bản ứng viên khai báo các phần mở rộng được hỗ trợ trong `schema-expansion-policy.ts`. Một lần rollback runtime sẽ giữ nguyên các cột bổ sung cùng dữ liệu của chúng. Nó tuyệt đối không được chạy down migration mang tính phá hủy để xóa các yêu cầu đã rà soát hoặc lịch sử khôi phục. Hãy kiểm định (qualify) runtime rollback được giữ lại với schema đã mở rộng và phần ánh xạ DTO công khai của nó.

Lệnh áp dụng sẽ xác minh lại instance đang chạy và lựa chọn hiện tại. Nó ghi nhận bền vững biên nhận tương thích chính xác **trước khi** thực thi DDL, sau đó kiểm tra lại lịch sử trên kết nối đang giữ khóa của Kysera. Thời gian chờ lấy khóa cơ sở dữ liệu được giới hạn tối đa năm giây cho mỗi khóa và sáu mươi giây cho từng câu lệnh; một cơ sở dữ liệu bị nghẽn sẽ trả về lỗi chứ không chờ đợi schema vô thời hạn. Sự gián đoạn ở coordinator có thể để lại một kế hoạch đã được phê duyệt: hãy chạy lại chính lệnh `apply` đó. Các phần bổ sung đã commit sẽ được nhận diện qua checksum đã ghi nhận và không bị chạy lại. Những thay đổi lịch sử không liên quan, sự sai lệch (drift), định nghĩa bị thiếu hoặc một cơ sở dữ liệu khác sẽ dừng thao tác.

Daemon journal hiện lưu trữ các checksum nội dung mới thông qua cột checksum cho phép null của Kysera. Các tên hiện có, dấu thời gian và các checksum cũ chưa xác định vẫn được giữ nguyên; điều này không chứng thực hồi tố cho mã nguồn cũ. Việc kiểm tra chỉ đọc không bao giờ tạo cột này. Trong quá trình thiết lập migration, Kysera sẽ thêm cột này trong khi đang giữ khóa hiện có của nó. Journal đã triển khai và danh tính khóa được giữ nguyên.

Một runtime tương thích chỉ chấp nhận lịch sử migration trong tương lai khi có một biên nhận riêng khớp với artifact bất biến của chính nó, các phần thân migration gốc, danh tính cơ sở dữ liệu và mọi checksum tương lai được quan sát thấy. Cơ chế này cũng hỗ trợ khởi động nguội (cold restart) sau khi một migration đã commit nhưng coordinator bị dừng trước khi đánh dấu kế hoạch hoàn tất. Các dòng tương lai không xác định hoặc không có checksum đều bị từ chối. Một runtime tương thích không thể rollback các migration mà nó không sở hữu.

Trong các bản dựng chứa `d52ccdde`, cảnh báo **Linux storage degraded** bổ sung
PostgreSQL migration `018_host_storage_alert` trên master và migration
`002_host_storage_alert` trên các node SQLite. Trước khi mở rộng, hãy chạy một backend
tương thích có khả năng phân biệt các cảnh báo được tạo cục bộ với các sự kiện nhận từ
một node đã xác thực. Omnitron xác minh trình ghi (writer) được giữ lại và chính xác
phần thân migration. Một sự kiện trước đó không thể xác định nguồn gốc sẽ ở lại trong
lịch sử dưới dạng chưa xác minh. Master ràng buộc schema mới với cả hai sealed runtime
trong biên nhận cục bộ của nó. Một node SQLite áp dụng migration của mình khi khởi động và có thể
quay trở lại backend tương thích đó mà vẫn giữ nguyên vẹn lịch sử cục bộ.
[Chẩn đoán lưu trữ máy chủ](./diagnostics.md#host-storage-health)

Để quay về cầu nối được giữ lại, hãy dùng `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Schema vẫn giữ nguyên ở trạng thái đã mở rộng. Cả quá trình nâng cấp lẫn rollback đều xác thực lại kế hoạch đã áp dụng và cơ sở dữ liệu; `--schema-plan` không phải là một tùy chọn ghi đè tính tương thích tổng quát. Hãy giữ lại kế hoạch, biên nhận, chỉ mục biên nhận (receipt index) và cả hai bản phát hành đã đóng gói chừng nào vẫn còn cần khả năng rollback.

Từ Omnitron 0.4.13, một managed instance đang dừng có thể chọn một runtime đã cài đặt bằng chính bằng chứng đã áp dụng đó:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Cơ sở dữ liệu được kiểm tra thông qua môi trường được quản lý riêng tư. Tệp nhị phân rollback gốc vẫn được ghim cố định; một bản ứng viên đã sửa lỗi phải giữ nguyên toàn bộ cây migration của master và node thuộc mục tiêu. Phê duyệt đã công bố, danh tính cơ sở dữ liệu, thứ tự registry, checksum và lịch sử đều được xác thực lại. Việc kiểm tra sử dụng các phiên PostgreSQL chỉ đọc. Không có DDL hay phê duyệt mới nào được ngụ ý. Yêu cầu thông thường về dịch vụ đang dừng và quy trình rà soát hạ tầng vẫn được áp dụng. Các định dạng lưu trữ bền vững khác, chẳng hạn như một bản sao lưu chưa xác định đã được rà soát, có thể độc lập ngăn cản một backend cũ hơn ngay cả khi SQL schema của nó tương thích.

Sau một lần rollback ở cấp độ ứng dụng, schema bổ sung có thể đã được commit sẵn.
Đối với một bản ứng viên đã sửa lỗi có **các định nghĩa migration giống hệt nhau**, hãy chuẩn bị một
ràng buộc mới từ kế hoạch đã áp dụng được giữ lại:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Quá trình chuẩn bị xác minh các sealed runtime gốc, danh tính cơ sở dữ liệu, thứ tự
registry, phần thân migration, checksum và toàn bộ lịch sử thực thi. Nó giữ nguyên
mốc cơ sở (baseline) ban đầu; các checksum cũ chưa xác định vẫn giữ trạng thái chưa xác định. Việc áp dụng
ràng buộc mới lấy cùng một khóa migration và không thực hiện DDL khi phần mở rộng đã rà soát
đã hoàn tất trước đó. Một kế hoạch chưa hoàn thành phải được tiếp tục trước; một migration mới,
lịch sử bị thay đổi hoặc runtime rollback không tương ứng sẽ bị từ chối. Kế hoạch và biên nhận
gốc vẫn sẵn sàng cho việc kiểm toán và rollback.

Quy trình làm việc này hiện bao phủ các mở rộng PostgreSQL trên master. Các chuyển đổi SQLite trên node cục bộ, thay đổi schema mang tính phá hủy, thay đổi thứ tự và chỉnh sửa phần thân các migration đã triển khai cần một đợt triển khai riêng biệt. Không có endpoint Console công khai nào có thể thực thi kế hoạch schema hoặc các artifact cục bộ.

## Cập nhật guardian {#updating-the-guardian}

`omnitron backend guardian` quản lý guardian độc lập với việc lựa chọn backend và execution owner. Đối với các user service được hỗ trợ và các Linux system service thuộc quyền root đủ điều kiện, `omnitron backend guardian prepare` lưu một kế hoạch và `omnitron backend guardian apply` áp dụng hoặc tiếp tục kế hoạch đó:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Hãy truyền thư mục gốc của sealed runtime vào `guardian prepare`, không truyền thư mục con `packages/0/dist` của nó. Thư mục đã biên dịch đó là đầu vào cho `backend upgrade`; trình cài đặt guardian tự phân giải các tệp của riêng nó từ runtime manifest. Quá trình rollback đã được rà soát sẽ sử dụng artifact đã ghi nhận của từng vai trò khi các bản phát hành này khác nhau.

Hãy sử dụng một management runtime có cung cấp `--check`. Tùy chọn này đọc kế hoạch đã chuẩn bị và kiểm tra lại backend đã chọn, owner, danh mục tài nguyên, các thao tác đang chờ, native unit và ranh giới dừng trên Linux mà không bắt đầu quá trình chuyển đổi. Hãy kiểm tra `phase: prepared` và `checked: true` trước khi phê duyệt. Một kế hoạch đã hoàn tất sẽ trả về biên nhận trước đó của nó với `checked: false`, đây không phải là một lượt kiểm tra sẵn sàng mới. Lệnh apply sẽ thực hiện lại các kiểm tra này dưới installation lease.

Sau khi rà soát các bằng chứng hiện tại, hãy áp dụng riêng chính kế hoạch đó.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Nếu trình khởi chạy đã cài đặt có phiên bản cũ hơn các lệnh này, hãy gọi trực tiếp tệp thực thi `node` của bản ứng viên và `packages/0/dist/cli/omnitron.js`. Quá trình chuẩn bị sẽ xác minh và cài đặt sealed management runtime, ghi nhận tệp unit đang được nạp cùng danh tính owner/ứng dụng hiện tại, rồi lưu một kế hoạch riêng tư. Quá trình này không dừng các dịch vụ. Bản ghi chứa cấu hình giám sát và unit gốc để phục vụ khôi phục; không công khai nội dung của nó.

Backend đang phục vụ cung cấp đường dẫn socket công khai của nó thông qua dịch vụ điều khiển riêng tư có xác thực. Việc đọc cấu hình này không yêu cầu chứng chỉ khôi phục. Với `backupHandoffProtocol: 1`, kế hoạch cũng ghi nhận chính xác các lượt sao lưu thuộc sở hữu cục bộ mà quá trình chuyển đổi có thể hủy. Bước chuẩn bị và `--check` chỉ kiểm tra các thao tác này. Các thao tác khôi phục, kết quả không xác định và các thao tác chưa được xác nhận quyền sở hữu cục bộ vẫn là yếu tố chặn.

Lệnh apply truyền các tham chiếu đã rà soát sang quy trình chuyển giao backend thông thường. Trước khi chuẩn bị, và một lần nữa đối chiếu với checkpoint đã đóng băng trước khi cho guardian cũ ngừng hoạt động, quá trình chuyển đổi sẽ xác thực lại artifact backend đã chọn và hợp đồng tiếp quản. Một lượt đã hoàn tất sẽ được ghi nhận mà không chạy lại; một lượt đang hoạt động mới hoặc đã thay đổi sẽ yêu cầu một kế hoạch mới. Sau khi rút cạn các bản sao lưu đã phê duyệt, backend lấy checkpoint nghiêm ngặt của nó và ghi nhận một ý định kích hoạt. Chỉ đến lúc đó Omnitron mới dừng tác vụ OS gốc của guardian, thay thế unit và cấu hình riêng tư của nó, rồi khởi động guardian mới. Bản phát hành backend hiện có được khôi phục với một controller epoch mới. Các tiến trình owner và ứng dụng vẫn nằm trong tác vụ riêng của chúng. Các yêu cầu từ CLI và Console tạm dừng trong khi quyền điều khiển backend được khôi phục.

Nếu phản hồi của bước chuẩn bị bị thất lạc, kế hoạch vẫn giữ trạng thái `preparing` với giá trị SHA-256 `prepareBinding` được lưu bền vững nhằm ghim ID kế hoạch, mã băm runtime, PID, phiên bản lựa chọn, quyền cấp của controller và các bản tóm tắt cấu hình (được xóa khi hủy bỏ). Việc tiếp tục chính kế hoạch đó phải quan sát được ticket controller ban đầu và ràng buộc khớp nhau; nó không bao giờ lặp lại một bước chuẩn bị chưa được xác nhận hay suy đoán thành công từ một phản hồi bị thiếu.

Một pool có thể tái chế worker trong khi kế hoạch đang chờ rà soát. Nếu bước kiểm tra chỉ đọc từ chối danh mục tài nguyên đã thay đổi trước khi cho ngừng hoạt động, hãy chuẩn bị một kế hoạch mới và rà soát bằng chứng PID cùng danh mục mới của nó. Hãy giữ lại biên nhận cũ. Một thay đổi xảy ra sau khi quá trình chuyển đổi đã bắt đầu đòi hỏi phải kiểm tra pha ban đầu và checkpoint của nó.

Kế hoạch có thể tiếp tục lại được: hãy chạy cùng lệnh `apply` đó sau khi bộ điều phối bị gián đoạn. Lệnh này sẽ từ chối các unit đã thay đổi, một owner khác, danh mục ứng dụng đã thay đổi hoặc một lần kích hoạt xung đột. Một kế hoạch đã hoàn tất sẽ trả về biên nhận gốc của nó mà không khởi động thêm tiến trình nào khác; hãy dùng `omnitron backend status` để xem trạng thái hiện tại. Để quay lại một guardian trước đó, hãy chuẩn bị một kế hoạch mới cho sealed runtime đã giữ lại của nó. Không có quá trình di chuyển cơ sở dữ liệu nào được thực hiện, và các bước kiểm tra tương thích của ứng viên backend vẫn có hiệu lực.

Việc thay thế guardian hỗ trợ các dịch vụ user launchd/systemd và các dịch vụ hệ thống Linux thuộc quyền root có unit đã được nạp và có thể dừng độc lập. Đối với phạm vi hệ thống, bước chuẩn bị kiểm tra unit đã cài đặt, tệp thực thi của nó, cơ chế lan truyền lệnh dừng, các hook và drop-in. Lệnh apply kiểm tra lại các thuộc tính này và bảo toàn tài khoản, môi trường cùng thư mục làm việc của unit. Hãy chuẩn bị và rà soát một kế hoạch guardian riêng cho các bản cài đặt có từ trước cơ chế chuyển giao cụm có hàng rào bảo vệ. Việc cập nhật runtime của execution owner vẫn yêu cầu một khung thời gian bảo trì ứng dụng.

Trên Linux, toàn bộ cgroup của guardian chỉ được phép chứa guardian và backend đã ghi nhận, không có tiến trình con cháu nào đang chiếm giữ. Khi từ chối, hệ thống sẽ báo cáo nhóm tương đối và các PID kỳ vọng/quan sát được tách biệt khỏi trạng thái nhóm bị đóng băng hoặc mơ hồ. Một lượt kiểm tra sức khỏe có thể khởi chạy ngắn ngủi một tiến trình khác trong nhóm gốc. Trong quá trình chuẩn bị, Omnitron có thể chờ tối đa 1,5 giây giữa các lượt kiểm tra toàn phần khi cả hai tiến trình ban đầu đều hiện diện. Nó xác minh cùng vòng đời tiến trình và chỉ chấp nhận kế hoạch sau khi tiến trình phụ kia rời đi. Nếu việc từ chối vẫn tiếp diễn, hãy kiểm tra các PID được báo cáo. Một tiến trình bị thiếu, một nhánh con cháu đang có tiến trình hoặc trạng thái nhóm mơ hồ sẽ làm lượt kiểm tra thất bại. Bước rà soát và lệnh apply kiểm tra phạm vi hiện tại ngay lập tức, bao gồm cả lượt kiểm tra trước khi dừng unit.

Nhân hệ điều hành định nghĩa `cgroup.procs` là một tập tiến trình không có thứ tự và có thể lặp lại một PID trong quá trình đọc. Trình đọc chuẩn hóa thứ tự và các mục lặp lại trong khi vẫn giữ nguyên việc từ chối nghiêm ngặt đối với các tiến trình thừa hoặc thiếu. Vòng đời tiến trình, danh tính tệp thực thi và tư cách thành viên cgroup được kiểm tra độc lập hai lần; việc chuẩn hóa không miễn trừ các bước kiểm tra đó. Xem [giao diện cgroup v2 của Linux](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Trình giám sát checkpoint khôi phục thử lại một bản chụp đang bận một lần sau 250 ms. Điều này giúp tránh việc lấy mẫu lặp đi lặp lại một đợt rút cạn chỉ số ngắn tại cùng một pha của chu kỳ năm giây dùng chung. Một owner đang bận không bao giờ được chứng nhận: thế hệ controller, các thao tác đang chạy và phiên bản quyền sở hữu vẫn phải khớp nhau. Trạng thái bận dai dẳng vẫn giữ ở `pending`, và việc dừng trình giám sát sẽ hủy lần thử lại đã lên lịch.

## Ranh giới tắt owner {#owner-shutdown-boundaries}

Cập nhật owner là một thao tác bảo trì tách biệt với việc chuyển giao backend. Hãy rút cạn các ứng dụng thông qua dịch vụ điều khiển owner riêng tư, xác minh rằng các PID của chúng đã thoát, yêu cầu tắt owner đúng quy trình, và chờ biên nhận sạch bền vững của nó trước khi gỡ nạp hoặc thay thế dịch vụ gốc. Quá thời gian chờ là một quá trình chuyển đổi thất bại; không khởi động một owner thứ hai hay tiếp tục sang máy chủ tiếp theo.

Các unit owner systemd mới sử dụng `SendSIGKILL=no` trong khi vẫn giữ nguyên cgroup và `Restart=no`. Việc hết thời gian chờ dừng sẽ để lại các tiến trình chưa được giải quyết để phục vụ khôi phục tường minh; điều đó không cho phép buộc dừng bằng tín hiệu kill. Các unit đã cài đặt trước đó vẫn giữ nguyên cấu hình cũ cho đến khi có bản cập nhật unit được rà soát. launchd vẫn giữ thời gian chờ hữu hạn của hệ điều hành: hãy hoàn tất quá trình tắt riêng tư đúng quy trình trước khi gỡ nạp tác vụ của nó, thay vì đặt thời gian chờ tắt hệ thống vô hạn.

Owner ghi log các giai đoạn tắt (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Lỗi khi dừng ứng dụng không bỏ qua nỗ lực chấm dứt trình quản lý tiến trình cuối cùng. Bất kỳ bước dừng ứng dụng, rút cạn trình quản lý, chấm dứt hoặc lưu bền vững nào thất bại đều ngăn cản việc tạo biên nhận sạch; các lệnh gọi tắt lặp lại vẫn giữ nguyên kết quả thất bại đó. Vòng đời PID gốc và các nhóm tiến trình trống vẫn phải được xác minh độc lập. Lệnh `stopAll` công khai của ứng dụng vẫn giữ trình quản lý ở trạng thái dùng được; chỉ có owner/lifecycle mới thực hiện tắt hoàn toàn ở giai đoạn cuối. Hãy bảo toàn biên nhận chưa sạch và nhật ký hệ thống gốc. Quá trình khôi phục đòi hỏi bằng chứng về vòng đời owner đã ghi nhận, danh mục ứng dụng đã dừng và các nhóm tiến trình OS trống; chỉ thay đổi một biên nhận không bao giờ là bằng chứng. Hãy giữ lại bằng chứng đó và biên nhận gốc khi ghi nhận một lần đối soát tường minh.

Tính năng đối soát sự cố tường minh hỗ trợ launchd trên macOS và các dịch vụ hệ thống systemd trên Linux. CLI niêm phong kết quả quan sát gốc trước khi thực hiện lượt rút cạn được phê duyệt riêng, sau đó xác minh lại trước khi cấp xác nhận dùng một lần. Quá trình chuẩn bị yêu cầu tất cả danh tính owner trước đó đã được ghi nhận phải được chứng minh là đã biến mất và không còn socket owner nào đang hoạt động. Một backend/guardian còn tồn tại cùng socket của nó vẫn nằm trong danh mục đã niêm phong; chúng không cản trở việc chuẩn bị một kế hoạch có thể rà soát. Chúng phải được dừng lại, cùng với tất cả các tiến trình và socket ứng dụng đã ghi nhận, trước khi cấp xác nhận. Quá trình chuẩn bị không bao giờ cấp phép cho một lượt rút cạn hay khởi động một owner mới. Owner thay thế kiểm tra cùng bằng chứng đó dưới một khóa nhân theo bộ mô tả kế thừa (`lockf` trên macOS, `flock` trên Linux). Khi tiến trình phụ trợ thoát, khóa vẫn được giữ bởi Node; khi tiến trình chết, khóa được giải phóng mà không cần xóa tệp khóa cũ bị treo. Biên nhận chưa sạch ban đầu vẫn được giữ nguyên vẹn, và một bản ghi tiêu thụ bền vững ngăn chặn việc phát lại trong trường hợp quá trình công bố xác nhận bị gián đoạn.

Bằng chứng trên macOS ràng buộc miền launchd và UUID phiên khởi động, các danh tính thời điểm tạo PID, các tiến trình con cháu quan sát được, các nhóm tiến trình được giữ lại và các Unix socket trong thư mục thực thi. Nó bao gồm cả các worker không phải Node. Các hàng rào bảo vệ máy chủ và vòng đời tiến trình dùng chung giá trị `kern.bootsessionuuid` ổn định; chuỗi văn bản `kern.boottime` kiểu cũ thay đổi không bao giờ là bằng chứng cho việc khởi động lại. Một biên nhận kiểu cũ chưa sạch được bảo toàn và chỉ có thể được gắn với UUID hiện tại thông qua quy trình đối soát đã niêm phong tường minh. Các biên nhận tắt máy kiểu cũ sạch vẫn hợp lệ cho quá trình khởi động thông thường; quá trình ghép nối log vẫn giữ lại các trình ghi kiểu cũ đang chạy không thể so sánh trực tiếp. Thời điểm tạo tiến trình được thu thập theo UTC thông qua một hợp đồng danh tính dùng chung duy nhất cho khôi phục log, bằng chứng owner gốc và điều phối triển khai. Một danh tính theo giờ địa phương kiểu cũ vẫn mang tính mơ hồ khi PID của nó còn sống; việc thay đổi múi giờ của bên quan sát không thể chứng minh tiến trình đã chết hoặc giải phóng hàng rào cập nhật. Các kế hoạch khôi phục macOS mới sử dụng giao thức 2, vì vậy các công cụ khôi phục cũ hơn sẽ từ chối chúng thay vì hiểu sai danh tính UTC. Hãy sử dụng công cụ khôi phục và owner hiện tại cho kế hoạch như vậy; một owner kiểu cũ đòi hỏi một quy trình khôi phục tương thích được rà soát riêng. Nhật ký triển khai vẫn giữ trường thời điểm tạo kiểu cũ mang giá trị null song song với vòng đời chuẩn để các backend cũ hơn thận trọng giữ lại trình ghi đang hoạt động trong khi rollback. Khác với Linux cgroups, các nhóm tiến trình không thể phát hiện một tiến trình chưa được ghi nhận đã tách ra và đổi tiến trình cha trước khi quan sát. Hãy cung cấp đầy đủ tập hợp tiến trình đã ghi nhận và kiểm toán độc lập quá trình rút cạn; các quan sát gốc không đầy đủ sẽ từ chối khôi phục. Quá trình khôi phục không bao giờ gửi tín hiệu tới tiến trình hay tiếp quản handle của chúng. Xem [quy trình khôi phục CLI](./cli.md#recover-after-an-execution-owner-crash).

## Thay đổi định tuyến log của owner {#changing-owner-log-routing}

Một unit launchd do Omnitron hiện tại tạo ra sẽ giữ lại stdout có cấu trúc cùng với stderr; systemd sử dụng nhật ký gốc của hệ thống. Xem [nhật ký của owner và supervisor](./observability.md#owner-and-supervisor-journals) để biết đường dẫn và ranh giới lưu giữ. Các unit launchd được tạo trước đây có thể vẫn chứa `StandardOutPath=/dev/null`.

Đối với một chỉnh sửa chỉ liên quan đến ghi log, hãy giữ nguyên chính xác owner runtime, tệp thực thi Node, các tham số, môi trường và chính sách khởi động lại. Sao lưu unit đã cài đặt và chỉ thay đổi đích xuất stdout của nó. Chuẩn bị sẵn phương án rollback trước khi gỡ nạp tác vụ: chỉ thay đổi tệp plist trên đĩa không thể sửa được stdout của owner đang chạy. Dừng backend và owner đúng quy trình, xác minh biên nhận tắt owner sạch, nạp lại tác vụ đã chỉnh sửa, sau đó khôi phục backend cùng chính xác danh mục ứng dụng. Xác nhận các bản ghi JSON mới và stderr đã đi tới đúng đích. Nếu quá trình khởi động hoặc tình trạng ứng dụng thất bại, hãy dừng các tác vụ ứng viên đúng quy trình và nạp lại unit đã lưu với cùng runtime đã ghim. Bảo toàn cơ sở dữ liệu và dữ liệu thí nghiệm; không khôi phục bản chụp cơ sở dữ liệu cũ đè lên các lượt ghi mới. Một lượt tắt owner không chắc chắn đòi hỏi phải đối soát, không phải tự động khởi chạy một owner thứ hai.

## Các RPC client tồn tại lâu dài {#long-lived-rpc-clients}

Backend cũng kết nối lại với execution owner thường trú sau khi một private socket bị ngắt. Mỗi kết nối đều kiểm tra lại quyền sở hữu và quyền truy cập socket, sau đó xác minh danh tính của owner trước khi gửi các con trỏ sự kiện (event cursor) được giữ lại, xác nhận (acknowledgment) hoặc các thao tác thay đổi (mutation). Một owner khác sẽ không bao giờ được tiếp nhận tự động. Việc thăm dò quan sát (observation polling) sử dụng kênh truyền tải (transport) riêng với thời hạn yêu cầu 4 giây; một yêu cầu giám sát chậm không thể làm dồn ứ các lượt thăm dò bị bỏ dở hoặc làm gián đoạn một tác vụ ứng dụng đang chạy lâu. Lỗi xác nhận phát sinh một chẩn đoán (diagnostic) tách biệt với lỗi quan sát. Cả hai đều được giải quyết sau khi thao tác tương ứng thành công.

Các yêu cầu quan sát đồng thời dùng chung một tác vụ đang chờ xử lý. Việc kích hoạt phát lại (replay) sẽ chờ tác vụ đó hoàn tất, bao gồm cả lưu trữ bền vững và xác nhận, thay vì trả về sớm chỉ vì một lượt thăm dò định kỳ đang chạy. Việc ghi hoặc xác nhận thất bại vẫn để lại các bản ghi trong journal của owner và làm phát sinh chẩn đoán truyền tải; bản thân việc hoàn tất một lượt quan sát không phải là bằng chứng cho việc truyền tải bền vững.

Các client do `createDaemonClient()` trả về và fleet TCP client sẽ kết nối lại ở lần gọi tiếp theo sau khi backend ngắt kết nối. Các handle dịch vụ thu được qua `client.service(name)` vẫn sử dụng được: mỗi lần gọi sẽ phân giải dịch vụ trên kết nối hiện tại. Netron vẫn đảm nhiệm việc khám phá dịch vụ, tuần tự hóa (serialization), các thuộc tính từ xa (remote property) và truyền tải luồng (stream transport).

Các lần gọi `Netron.connect(address)` lặp lại hoặc đồng thời sẽ dùng chung một peer bền vững trên instance đó. Một thao tác thay thế tường minh sẽ hủy bỏ lượt kết nối lại đã lên lịch nhưng không còn hiệu lực. Các principal riêng biệt hoặc các kết nối được sở hữu độc lập đòi hỏi các instance Netron riêng biệt với ID duy nhất.

Các quá trình bắt tay (handshake) trên transport nhị phân có thời gian tồn tại giới hạn. Việc ngắt kết nối sẽ từ chối ngay lập tức một kết nối chưa hoàn tất; việc dừng Netron sẽ hủy các quá trình bắt tay đang chờ và bộ đếm thời gian kết nối lại. Một tín hiệu ngắt kết nối muộn từ kết nối trước đó không thể xóa bỏ peer thay thế có cùng danh tính.

Một lời gọi đã được gửi đi khi kết nối gặp sự cố sẽ bị từ chối ngay lập tức với `TransportLostError`, kèm theo `pendingPacketId` của nó. Đây là một kết quả chưa xác định, không phải lỗi quá thời gian chờ yêu cầu (request timeout). **Nó không bao giờ được tự động phát lại:** việc thiếu phản hồi không chứng minh rằng một thao tác thay đổi đã không được ghi nhận (commit). Hãy kiểm tra ID tác vụ hoặc trạng thái hiện tại trước khi quyết định có gửi lại hay không. Các luồng trực tiếp (live stream) và tham chiếu thuộc sở hữu của kết nối cũ phải được consumer của chúng mở lại.

Trong quá trình bàn giao có trật tự (orderly handoff), các yêu cầu và tác vụ mới sẽ nhận được thông báo từ chối tường minh `SHUTTING_DOWN` trong khi các công việc đã tiếp nhận được xử lý nốt (drain). Một kết nối bị ngắt cưỡng bức vẫn có thể khiến phản hồi không khả dụng. Việc truyền tải log và metric đã lưu trữ bền vững là một giao thức riêng: các journal/outbox giữ lại ID gốc cho đến khi xác nhận được việc commit cơ sở dữ liệu, nhờ đó các xác nhận bị mất có thể được phát lại một cách an toàn. Xem [thu thập, lưu trữ bền vững và phát lại](./observability.md#capture-persistence-and-replay). Các lệnh gọi RPC thông thường, luồng trực tiếp và các trình xử lý sự kiện tùy ý không tự động có được khả năng truyền tải bền vững từ việc kết nối lại transport.

Hãy cập nhật các consumer chạy dài hạn sang client này trước khi dựa vào cơ chế thay thế backend. Việc cập nhật backend không thể thay thế mã client đã được nạp trong một tiến trình khác; các consumer cũ hơn còn giữ một raw service proxy cần được khởi động lại có kiểm soát một cách riêng biệt với dependency đã cập nhật. Hãy ghim (pin) dependency đó độc lập với backend, đặc biệt đối với các ứng dụng có đăng ký kiểm tra tính toàn vẹn khi chạy (runtime integrity check).

## Thăm dò socket ngắn hạn {#short-lived-socket-probes}

Titan PM kiểm tra các tệp Unix socket cũ trước khi cân nhắc xóa bỏ. Một kết nối đang hoạt động sẽ được giữ mở cho đến khi nhận lời chào đầu tiên từ máy chủ, gặp EOF hoặc hết giới hạn thời gian 250 ms; chỉ lỗi `ECONNREFUSED` tường minh trên một đường dẫn cũ không có chủ sở hữu mới cho phép xóa. Điều này giúp tránh việc đóng kết nối ngay lập tức trước khi một ứng dụng được giữ lại gửi lời chào của nó trong quá trình khởi động backend.

Netron cũng hủy lời chào chưa được gửi khi kết nối đóng lại và theo dõi kết quả ghi. Việc đóng kết nối dự kiến trước khi bắt tay là một sự kiện debug; lỗi ghi trên một kết nối đang mở là một lỗi kèm theo `connectionId`, transport và `phase: handshake`. Không nên ẩn toàn bộ các lỗi ghi trên transport: một RPC ứng dụng bị lỗi đòi hỏi phải có đánh giá truyền tải riêng.

## Thao tác bị gián đoạn {#interrupted-operation}

Hãy kiểm tra lỗi của lệnh gốc và thư mục thực thi riêng tư trước khi hành động. Tuyệt đối không in hoặc công khai nội dung checkpoint: chúng chứa cấu hình đã phân giải và các biến môi trường.

| Trạng thái | Hành động |
| --- | --- |
| Cần xem trạng thái chỉ đọc khi public RPC đang ngừng hoạt động | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` báo cáo pha (phase), `previousAdoptionChecked` và `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` hoặc `unconfirmed`) mà không làm thay đổi trạng thái |
| Đã chuẩn bị, backend gốc chưa rút lui | `omnitron backend abort /absolute/private/handoff-ID.json` tiếp tục chạy lại backend gốc |
| Backend đã rút lui hoặc bản ứng viên thất bại; không có backend nào còn sống | `omnitron backend recover /absolute/private/handoff-ID.json` khôi phục artifact trước đó với một epoch mới |
| Tiến trình kế nhiệm đã sẵn sàng, nhưng việc công bố lựa chọn bị gián đoạn | `backend recover` xác thực artifact, owner, epoch và danh mục (inventory) của nó, sau đó xác nhận tiến trình hiện có đó |
| Trạng thái giữ `prepared` của người dùng macOS được quản lý sau khi nguồn được khôi phục đã công bố `ready` và thoát | `omnitron --json backend recover --certified-source --check`, sau đó dùng `--review <sha256>` để lưu trữ trạng thái giữ chưa xác nhận và cấp phép tiếp tục trên cùng bản phát hành |
| Dấu hiệu nhận diện (marker) của backend thuộc về một tiến trình đang chạy không liên quan hoặc thuộc về backend gốc đang hoạt động | Quá trình khôi phục từ chối tiếp quản; hãy kiểm tra tiến trình đó hoặc hủy bỏ quá trình chuẩn bị chưa rút lui |
| Owner đã chết, danh mục thay đổi hoặc checkpoint đã cũ | Tự động khôi phục bị từ chối; hãy đối chiếu trạng thái ứng dụng thực tế trước khi lên kế hoạch bảo trì |
| Việc commit journal không chắc chắn | Quá trình khôi phục đọc cấp phép bền vững (durable grant) trước khi chuẩn bị một epoch khác |

Các checkpoint khôi phục mô tả một lần thay thế cụ thể, không phải là bản sao lưu được cập nhật liên tục của trạng thái dự án. Không được phát lại chúng sau khi có các thay đổi cấu hình hoặc ứng dụng không liên quan.

Đối với các bản cài đặt cấp người dùng trên macOS được quản lý, nơi backend trước đó đã thoát trong khi owner vẫn ở trạng thái `prepared`, quá trình khôi phục nguồn đã chuẩn bị (prepared-source recovery) yêu cầu một guardian thay thế quảng bá `preparedSourceRecoveryProtocol: 1`. Quá trình thay thế guardian xác minh cả PID đã thoát lẫn cơ chế giám sát launchd đã được gỡ tải (unloaded) giữa `bootout` và `bootstrap`, đồng thời ghi nhận `started` trước khi chạy `bootstrap` để việc tiếp tục một bước bị gián đoạn không bao giờ phát hành trùng lặp các lệnh gọi `bootout` hoặc `bootstrap`. Trong trạng thái giữ bền vững (durable hold), guardian chỉ hủy đúng ticket gốc chưa được commit và yêu cầu một ticket thay thế với `controllerId` đã lưu trữ bền vững của nó thay vì thử lại một xác nhận đã mất.

Khi xác minh hạ tầng đã khôi phục trong một lần bàn giao `preparedSource`, một lượt kiểm tra sức khỏe Docker bị treo do hết thời gian chờ (`exitCode: -1`) chỉ có thể được thay thế bởi một lượt kiểm tra đạt sau đó (`exitCode: 0`) nếu có cùng container ID, `startedAt`, trạng thái đang chạy/khỏe mạnh và các dấu thời gian (timestamp) tăng tiến nghiêm ngặt. Lệnh `omnitron backend installation --recovery` tách biệt các kiểm tra môi trường khỏi các kiểm tra trình ghi (writer check) và báo cáo chính xác các danh mục `stateMismatch` (`readiness`, `probe-identity`, `probe-time`, `state` hoặc `missing`). Trong quá trình tiếp tục `--certified-source`, việc luân chuyển worker pool chỉ được phép khi danh sách ứng dụng thành viên, các thế hệ (generation), các watch và số lượng worker khớp nhau, đồng thời việc tiếp nhận hạ tầng gốc (native infrastructure) được xác minh lại.

## Chẩn đoán và quyền truy cập {#diagnostics-and-access}

`omnitron status --json` bao gồm trường `execution`; `omnitron backend status --json` báo cáo PID/danh tính của owner, controller epoch, pha (phase), tuổi của quan sát và các yếu tố chặn (blocker). Việc thiếu kết nối tới owner sẽ khiến trạng thái ứng dụng trở thành không xác định. Backend không suy diễn rằng các ứng dụng đã dừng từ một lỗi của kênh điều khiển. `execution.connection` báo cáo `connected`, `unavailable` hoặc `owner-changed`, dấu thời gian của lần quan sát thành công gần nhất và một lỗi cụ thể. Một quan sát cũ hơn 5 giây sẽ được coi là không khả dụng ngay cả trước khi một yêu cầu thất bại trả về kết quả. `omnitron backend status` sử dụng endpoint trạng thái điều khiển độc lập nếu không thể đọc được danh mục ứng dụng. Mục Console Settings → General hiển thị cùng thông tin kết nối đó cùng PID của guardian giám sát độc lập; thanh trạng thái của nó gắn nhãn số lượng ứng dụng được giữ lại là đã cũ (stale) và kiểm tra khả năng kết nối tới backend một cách độc lập.

Khi cả owner và backend đều chứa `df0cf685`, các lượt thăm dò trạng thái định kỳ và kiểm tra bàn giao sẽ trao đổi danh tính tiến trình, tình trạng sức khỏe và các con trỏ sự kiện. Một yêu cầu lấy đầu ra gần đây của ứng dụng sẽ đọc phần cuối (tail) theo yêu cầu. Trong quá trình nâng cấp cuốn chiếu (rolling upgrade), một peer cũ hơn vẫn tiếp tục sử dụng toàn bộ danh mục. Lệnh `omnitron logs` thông thường vẫn đọc các bản ghi đã thu thập, bao gồm cả lịch sử được giữ lại.

Bộ đệm quan sát trực tiếp có giới hạn của owner giữ lại 10.000 sự kiện. Đây không phải là kho lưu trữ log bền vững. Các cặp owner/backend đã được cập nhật sẽ ghi nhận đầy đủ các bản ghi ứng dụng vào một SQLite journal riêng tư, sau đó chỉ xác nhận chính xác ID và nội dung sau khi đã commit vào cơ sở dữ liệu và chiếu ra tệp (file projection). `capture: legacy-owner` xác định đường dẫn không bền vững cũ hơn, nơi các thông điệp log trực tiếp có thể bị cắt ngắn xuống còn 4.096 ký tự; việc chỉ cập nhật riêng backend không thể khắc phục điều này. Các quan sát trực tiếp chưa được xác nhận có thể được phát lại sau khi thay thế, và tình trạng tràn bộ đệm vẫn là một chẩn đoán hiển thị rõ ràng. Hãy sử dụng [trạng thái thu nhận dữ liệu](./observability.md#interpreting-diagnostics) và các biên nhận sao chép (replication receipt) để đánh giá việc truyền tải bền vững một cách độc lập với bộ đệm trực tiếp.

Các vai trò người xem (viewer), vận hành viên (operator) và quản trị viên (administrator) là con người, cộng với danh tính mesh observer tường minh, đều có thể đọc trạng thái backend. Việc kích hoạt artifact yêu cầu Unix socket của quản trị viên cục bộ. Các quản trị viên qua HTTP không thể lấy được địa chỉ điều khiển riêng tư đó. Netron thực thi chính sách phương thức đối với danh tính của bên gọi. CLI cục bộ sử dụng danh tính quản trị viên được hệ điều hành cấp phép trên Unix socket. Console sử dụng tài khoản đã đăng nhập trên HTTP và WebSocket. Các đường dẫn artifact thực thi chỉ được chấp nhận thông qua giao diện quản trị cục bộ.

Cấu trúc liên kết (topology) ứng dụng cục bộ nằm lại trong owner. Các transport backend công khai sẽ kết nối lại xuyên suốt quá trình cập nhật. Các consumer bên ngoài kết nối trực tiếp tới các dịch vụ ứng dụng được mở trên transport Netron trước đây của daemon sẽ không được tự động chuyển tiếp tới owner; hãy kiểm tra xác thực các tích hợp đó trước khi bật chế độ thực thi thường trú.

`OMNITRON_HOME=/absolute/instance` chọn một thư mục trạng thái daemon cô lập cho các bài kiểm thử hoặc một instance được cấu hình riêng biệt. Các container Console có tên và nhãn sở hữu riêng theo từng instance; instance mặc định vẫn giữ tên `omnitron-nginx`. Một container cũ phải chứng minh quyền sở hữu thông qua điểm gắn kết cấu hình (configuration mount) của nó trước khi có thể bị thay thế hoặc dừng lại. Việc tắt một instance không bật Console sẽ không bao giờ xóa một container Console. Đường dẫn ứng dụng và hạ tầng stack không bị ánh xạ lại; các listener và cấu hình hạ tầng riêng biệt vẫn là bắt buộc. Không được thay đổi biến `HOME` của shell để cô lập một daemon.

## Nâng cấp một cụm backend được quản lý {#upgrade-a-fleet-of-managed-backends}

Một controller độc lập có thể phân phối và kích hoạt một backend Omnitron trên tối đa
128 máy chủ Linux từ xa đã đăng ký với cơ chế giám sát systemd độc lập. Tất cả
mục tiêu phải có khóa máy chủ SSH được ghim (pinned), một execution owner hoạt động bình thường và một guardian
công bố `kernelHandoff@1`. Controller cập nhật các máy chủ theo đúng thứ tự được
yêu cầu và xác minh từng lần chuyển giao trước khi liên hệ máy chủ tiếp theo để kích hoạt.
Các tiến trình ứng dụng vẫn giữ nguyên owner hiện có của chúng.

Quá trình lập kế hoạch cho cụm (fleet planning) chạy lệnh `backend upgrade --check` thông thường của bản ứng viên trên từng
node. Do đó, CLI, Console và bản nâng cấp cục bộ sử dụng cùng một bộ hợp đồng owner,
phạm vi cơ sở dữ liệu được chứng thực (attested) và các quy tắc tương thích migration. Một worker độc lập
kiểm tra sổ đăng ký SQLite của nó; một controller hoặc worker đã gia nhập cụm cũng kiểm tra
sổ đăng ký PostgreSQL. Metadata checksum tương thích đòi hỏi một guardian có khả năng
xác minh nó. Các thay đổi schema thực tế vẫn yêu cầu quy trình chuyển đổi cơ sở dữ liệu riêng biệt;
việc nâng cấp cụm không áp dụng các migration hay bỏ qua sự từ chối của guardian. Supervisor
sẽ xác thực lại danh tính bản ứng viên và danh tính đang chạy khi áp dụng kế hoạch đã rà soát.

Đối với guardian cũ hơn, hãy kiểm định quá trình chuyển đổi của nó trên Linux gốc (native) trước khung giờ
bảo trì. Chạy fixture của repository trên một máy chủ native cô lập hoặc sử dụng
workflow **Qualify a managed backend handoff** với đầy đủ commit đang phục vụ, commit ứng viên
và phiên bản Node mục tiêu chính xác. Không bắt buộc phải phát hành lên GitHub và npm
để kiểm định từ các nguồn cục bộ đã xác minh. Kết quả phải xác định chính xác
các artifact và vai trò runtime đang được kiểm thử; một bài kiểm thử chỉ chạy trong container không đủ điều kiện kiểm định
cơ chế giám sát dịch vụ native. Bài kiểm thử khởi chạy một ứng dụng, thay thế guardian,
xác minh danh tính owner và thực hiện cập nhật cũng như khôi phục (rollback) backend trong khi kiểm tra
các yêu cầu và log của ứng dụng.
Kịch bản native đầy đủ sẽ nâng cấp guardian trước, sau đó xác minh việc thay thế và khôi phục backend dưới guardian đó, khôi phục sau sự cố (crash recovery), và khôi phục guardian khi coordinator bị gián đoạn. Kịch bản `--backend-only` riêng biệt chủ ý giữ lại guardian ban đầu và chỉ kiểm định thao tác hẹp hơn đó.

Cùng fixture native đó cũng kiểm định việc thay thế execution-owner với
`--owner-roundtrip`. Nó xác minh rằng phạm vi đã rà soát chứa chính xác
ứng dụng bộ đếm (counter) riêng của nó và không có container thuộc sở hữu nào, sau đó sử dụng thao tác dừng stack gắn với digest thông thường. Cùng thao tác này hoạt động với backend cũ được giữ lại
và bản ứng viên; fixture này không kiểm định phần mở rộng giữ lại hạ tầng riêng biệt. Nó xác nhận owner cũ tắt sạch sẽ, chọn bản ứng viên
thông qua CLI công khai, và khởi động lại các dịch vụ OS kiểm thử riêng biệt. Stack phải giữ nguyên
trạng thái dừng cho đến khi có lệnh khởi động tường minh. Fixture lặp lại trình tự này để khôi phục (rollback),
so sánh chính xác nhật ký migration hiện có, và kiểm tra rằng mọi
tiến trình kiểm thử đã ghi nhận đều đã thoát. Nhật ký của producer được so sánh với các hàng log SQLite bền vững
qua cả hai lần đổi owner: dấu thời gian và văn bản nhiều dòng phải khớp nhau,
không bị mất hay trùng lặp. Mỗi dịch vụ owner/guardian riêng tư trên Linux được giới hạn
ở mức 2 GiB bộ nhớ, một CPU và 128 tác vụ, bao gồm cả các tiến trình con của nó.
Kịch bản này đòi hỏi phải tạm dừng ứng dụng trong một cài đặt thực tế;
một lần chuyển giao backend thành công không đồng nghĩa với việc đã kiểm định thay thế owner.

Execution owner, guardian và backend đang phục vụ có thể sử dụng ba runtime khác
nhau. Quan sát độc lập từng vai trò và kiểm định tổ hợp chính xác bằng
`--initial-guardian` và `--initial-backend`; cả hai đều mặc định sử dụng artifact của owner
nếu bị bỏ qua. Thao tác khôi phục (rollback) sẽ khôi phục từng vai trò ban đầu. Ví dụ, từ thư mục
gốc của repository:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Để kiểm thử một stack phát triển và một bản phát hành ứng dụng đã ghim qua cùng
quy trình thay thế owner đó, hãy thêm `--application-sdk <installed-package>` và
`--application-sdk-commit <full-sha>` vào lệnh. Lấy mã SHA từ
bản phát hành ứng dụng đã rà soát. Trước khi tạo các dịch vụ, fixture sẽ xác minh
tên gói đã cài đặt, dấu bản dựng sạch (clean build stamp) và commit. Kết quả ghi nhận
commit của application framework cùng với commit và mã băm artifact của execution owner. Điều này hỗ trợ các SDK ứng dụng được phát hành độc lập với controller.

Sử dụng các artifact dùng một lần đã niêm phong được dựng cho máy chủ và đúng phiên bản Node của nó.
Fixture sử dụng dữ liệu ứng dụng riêng tư và các tác vụ launchd/systemd riêng biệt. Linux
yêu cầu quyền tạo các dịch vụ hệ thống cô lập của nó. Quy trình kiểm định native trên GitHub
bao gồm thay thế và khôi phục owner với phiên bản trước đó và phiên bản ứng viên đã chọn; một owner đang phục vụ có phiên bản riêng biệt vẫn cần được kiểm tra chính xác tổ hợp vai trò của nó trước khi kích hoạt.

Đối với dự án cần một controller MASTER, hãy sử dụng cùng fixture đó với
`--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root
--master-config /absolute/private-config.json`. Đây là một chế độ riêng biệt với
`--owner-roundtrip` và `--backend-only`. Tệp JSON phải thuộc quyền sở hữu hợp lệ, là tệp thông thường,
có quyền 0600 và chứa các giá trị `port` và `httpPort` tường minh. Chuẩn bị một cơ sở dữ liệu
PostgreSQL loopback riêng và truyền URL của nó qua `OMNITRON_DATABASE_URL`.
Kịch bản xuất ra `managedMasterScenario(context)`, sử dụng `context.createClient()`
cho các dịch vụ công khai, đăng ký các PID con của nó bằng `context.track(...)`, và chỉ trả về
`{ success: true }` sau khi các kiểm chứng (assertion) của nó đạt yêu cầu. Fixture dùng chung chịu trách nhiệm về
vòng đời và việc dọn dẹp owner/guardian native; kịch bản không được khởi chạy thêm một
daemon ẩn danh nào khác hoặc nhân đôi các migration. Các fixture cơ sở dữ liệu/kho lưu trữ bên ngoài vẫn thuộc
trách nhiệm của bên gọi. Một `DOCKER_HOST` Unix tường minh được chuyển tiếp tới
runtime native sau khi đã xóa các bộ chọn Docker context/TLS xung đột.

Các tệp unit của OS trong fixture được tạo độc quyền và được theo dõi theo danh tính, nội dung
và quyền truy cập. Một kế hoạch guardian đã kiểm tra chỉ cấp phép cho đúng bản thay thế của nó;
quá trình dọn dẹp sẽ từ chối một tệp đã bị tráo đổi. Điều này bảo vệ các dịch vụ không liên quan ngay cả khi
quá trình thiết lập hoặc chuyển đổi bị gián đoạn. Đây là các công cụ kiểm định cô lập,
không phải là một đường dẫn kích hoạt thay thế cho môi trường production.

Một lần thăm dò tính sẵn sàng (availability probe) thất bại sẽ ghi lại giai đoạn chuyển đổi, kết quả và thời lượng riêng biệt của HTTP và owner-RPC, danh tính tiến trình trả về, và độ trễ vòng lặp sự kiện (event-loop delay) của trình quan sát. Kiểm tra `availability-probe-failed` trong kết quả đầu ra của lần chạy và `probe-failures.jsonl` trong thư mục fixture được giữ lại. Ứng dụng cũng báo cáo các thao tác ghi chậm đối với bằng chứng log kỳ vọng của fixture. `availability-final` và tệp `availability-summary.json` được giữ lại vẫn lưu số lượng lượt thăm dò ngay cả khi một giai đoạn sau đó thất bại. Coordinator bị gián đoạn lưu giữ stdout, stderr và lỗi kết thúc của nó trong `coordinator-result.json`; ngân sách điểm kiểm tra (checkpoint) 180 giây của nó bao gồm việc xác minh đầy đủ artifact. Lỗi của tiến trình con được báo cáo ngay lập tức thay vì thử lại như kiểm tra readiness. Thời hạn cho các probe HTTP và RPC không thay đổi. Lỗi tính sẵn sàng vẫn khiến quá trình kiểm định bị từ chối ngay cả khi các chuyển đổi vòng đời thành công; việc lưu giữ log đầy đủ là một bước kiểm tra riêng biệt.
Hãy sử dụng [quy trình chuyển đổi guardian](#updating-the-guardian) cho lần
cài đặt một lần đầu tiên. Việc chuyển giao cụm chỉ bắt đầu sau khi guardian hỗ trợ
giao thức này. Runtime quản lý đầu tiên phải được cài đặt thông qua một đường dẫn native
được kiểm định riêng biệt, thay vì yêu cầu một guardian cũ thực hiện một
lần chuyển giao cụm không được hỗ trợ.

### Xuất bản lô phát hành lên controller {#publish-the-batch-to-the-controller}

Biên dịch và kiểm định cùng một Git commit sạch cho từng kiến trúc Linux riêng biệt
và đúng phiên bản Node trong cụm. Nhập (import) các thư mục đã niêm phong dưới
tài khoản daemon của controller. Một pipeline phát hành có thể thực hiện bước này một lần cho mỗi
biến thể. Nhiều máy chủ có thể tái sử dụng cùng một bản dựng.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Danh mục riêng (private catalog) ghi nhận commit nguồn, nền tảng mục tiêu và phiên bản Node,
mã SHA-256 của runtime, mã SHA-256 của gói nén và số lượng byte. Việc nhập lặp lại
cùng một bản dựng là an toàn. Một runtime khác cho cùng một commit và mục tiêu
đòi hỏi phải giải quyết sự sai khác của bản dựng. Trình xuất bản (publisher) có thể tiếp nhận các kiến trúc ngoại lai
mà không cần thực thi tệp nhị phân Node bên trong. Chỉ trình xuất bản cục bộ mới có thể cung cấp các đường dẫn hệ thống tệp.

Node nhận sẽ xác thực các mục trong gói nén trước khi giải nén và khôi phục quyền của từng tệp thông thường đã được xác thực trước khi xác minh mã băm runtime đã niêm phong. Các bit thực thi vẫn giữ nguyên ngay cả khi dịch vụ sử dụng `umask 077`; bên nhận không thay đổi mask trên toàn tiến trình. Các bit chế độ đặc biệt, mục cho phép group/other ghi, liên kết trỏ ra ngoài cấu trúc gói nén đã xác thực và thay đổi quyền sở hữu đều bị từ chối. Quá trình phân phối không làm thay đổi runtime đang được chọn cũng như không khởi động backend.

### Phân phối, rà soát và kích hoạt {#distribute-review-and-activate}

Đối với triển khai canary tiếp nối bởi production, hãy thay thế bằng commit 40 ký tự thực tế
và tên các node đã đăng ký. Nếu không truyền tham số node, controller sẽ chọn tất cả
các node từ xa đã đăng ký theo thứ tự tên. Controller cục bộ có quy trình chuyển giao
riêng của nó.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Đối với một lô đã kiểm định trong khung giờ bảo trì định kỳ, việc phân phối, kiểm định và
kích hoạt có thể được yêu cầu từ một lệnh duy nhất.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Với `--stage`, controller đối chiếu từng runtime đang phục vụ với một biến thể chính xác trong danh mục,
truyền tải nó qua kết nối SSH đã đăng ký và yêu cầu bản cài đặt bên nhận
xác minh và lưu trữ nó. Quá trình staging giữ nguyên lựa chọn đang hoạt động.
Bỏ qua `--stage` để kiểm tra các bản dựng đã được cài đặt thông qua
`omnitron backend install <runtime>`. Chỉ một mục tiêu bị chặn cũng ngăn việc kích hoạt
toàn bộ kế hoạch. Một kế hoạch thành công ghi nhận chính xác artifact khôi phục,
bản ứng viên, phiên bản (revision) lựa chọn hiện tại, PID của backend, owner và danh mục ứng dụng.
Nó cũng gắn kết digest cấu hình hiệu lực cùng các ID và phiên bản thao tác sao lưu chính xác. CLI và Console hiển thị các quyền hủy đó trước khi áp dụng;
các gói sao lưu đã hoàn thành sẽ được giữ lại.

Trong Console, mở **Nodes → Managed backend updates → Plan update**. Chọn một commit trong danh mục
và chọn các máy chủ theo thứ tự canary, hoặc chọn tường minh **All
registered remote nodes**. Một lựa chọn trống không cấp phép cho toàn bộ cụm.
Bật **Stage from controller catalog** nếu cần phân phối. Rà soát kết quả
theo từng máy chủ và chọn **Apply reviewed plan**. Tham số `?rollout=<plan-id>` trên URL của Nodes và lệnh `fleet rollout status <plan-id>` cùng trỏ đến một thao tác đã được lưu trữ. CLI và Console hiển thị trạng thái chung của lô
và kết quả của từng mục tiêu. Nếu quá trình chuẩn bị bị chặn, hãy kiểm tra mục tiêu bị ảnh hưởng trong Console hoặc trường `data.targets[].reason` trong `omnitron --json fleet rollout status <plan-id>`. Lý do này mô tả bước kiểm tra bị lỗi. Ví dụ, nếu guardian báo cáo có một thao tác đang diễn ra, hãy kiểm tra thao tác đó trước khi lập một kế hoạch mới. Biên nhận gốc vẫn khả dụng theo ID của nó.

Bảng điều khiển gói mã nguồn không gian làm việc nâng cao (advanced workspace source bundle panel)
báo cáo một thao tác cũ riêng biệt.
Sau mỗi lần chuyển giao thành công, controller kiểm tra mức độ sẵn sàng của ứng dụng và
danh tính owner rồi tiếp tục sang máy chủ tiếp theo. Nếu quy trình nghiệm thu của bạn
cũng yêu cầu watermark nhân bản (replication watermark) tiến triển, một giao dịch công khai
thành công hoặc người vận hành kiểm tra kết quả, hãy sử dụng một kế hoạch riêng cho canary.
Hoàn tất bước kiểm tra đó trước khi gửi kế hoạch thứ hai cho các máy chủ còn lại.
Các phiên quản trị có thể chuẩn bị, khởi chạy và đối soát một đợt triển khai (rollout). Quyền đọc
cho phép người vận hành và người xem theo dõi tiến độ. Mỗi thao tác trên máy chủ đều kiểm tra lại thẩm quyền của quản trị viên khởi tạo.

Một vòng xoay pool (pool rotation) bình thường có thể làm thay đổi PID hoặc digest danh mục sau khi kiểm định.
Nếu việc điều phối chưa bắt đầu, hãy tạo một kế hoạch mới và rà soát các danh tính mới của nó.
Giữ lại biên nhận gốc để kiểm toán (audit). Việc từ chối do dữ liệu cũ (stale refusal) không phải là bằng chứng cho thấy một
lần kích hoạt đã xảy ra hay quá trình khôi phục đã chạy. Sau khi đã điều phối, hãy kiểm tra ID
gốc. Theo dõi thao tác vẫn đang chạy và đối soát một kết quả chưa chắc chắn
trước khi tạo kế hoạch khác.

Quá trình khôi phục tự động tuân theo quyền cấp từ controller đã được chứng thực của phiên bản kế nhiệm và giữ nguyên
cấu hình đã rà soát. Danh sách hủy của nó để trống: thao tác khôi phục (rollback) không thể hủy
các bản sao lưu được bắt đầu sau lần rà soát ban đầu. Một nỗ lực đang hoạt động mới phải hoàn tất trước khi
quá trình khôi phục có thể rút cạn (drain). Các kế hoạch lịch sử không có sự chấp thuận sao lưu đã rà soát vẫn có thể đọc được, nhưng không thể kích hoạt; hãy chuẩn bị một kế hoạch mới cho giao thức hiện tại.

### Đảo ngược một node đã được chấp nhận {#reverse-an-accepted-node}

Đảo ngược một mục tiêu khỏe mạnh đã được chấp nhận thành công bằng một ID kế hoạch mới. Chỉ định chính xác
một node và sử dụng commit mã nguồn đầy đủ trước đó của nó. Runtime được giữ lại của nó đã được
cài đặt sẵn, vì vậy hãy bỏ qua `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Kiểm tra JSON trước khi áp dụng. Xác nhận có đúng một mục tiêu sẵn sàng cùng danh tính owner
và PID không đổi. Trường `previous` của nó phải khớp với runtime đã được chấp nhận. Trường
`candidate` của nó phải khớp với mã SHA-256 đầy đủ đã lưu cho node đó trong biên nhận chuyển tiếp.
JSON hiển thị các mã băm đầy đủ.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Nếu trạng thái sẵn sàng bị suy giảm, hãy dừng các bản cập nhật tiếp theo và kiểm tra vùng chọn, owner và
kho kiểm kê. Hãy đối soát biên nhận chưa chắc chắn trước. Quá trình đối soát chỉ quan sát
kết quả mà không đảo ngược nó. Một kế hoạch đảo ngược bị từ chối đòi hỏi một quy trình
khôi phục có rào chắn được xem xét riêng.

### Theo dõi một lô hoặc khôi phục bàn giao bị gián đoạn {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Việc lập kế hoạch trả về một ID trong khi quá trình thẩm định vẫn tiếp tục. Với `--apply`, CLI
sẽ chờ thẩm định hoàn tất trước khi gửi danh tính đã được xem xét. Sử dụng `--json`
cho tự động hóa và `--request-id <uuid>` khi bên gọi cần lập kế hoạch có tính lũy đẳng.
Cùng một ID đó sẽ ràng buộc commit được yêu cầu, lựa chọn node và tùy chọn dàn dựng.
Việc đóng client sau khi gửi vẫn giữ lại các công việc đã được chấp nhận trên controller.

Khi kích hoạt thất bại, controller dừng điều phối các node tiếp theo và ghi lại
kết quả quan sát được. Trước khi điều phối, một sự từ chối sẽ giữ nguyên phiên bản hiện hành tại chỗ.
Một mục tiêu `failed` có thể mô tả runtime gốc, PID và phiên bản lựa chọn không đổi.
Một mục tiêu `rolled-back` đòi hỏi bằng chứng về việc đã kích hoạt, sau đó quay trở về
runtime trước đó đã được ghim. Việc chỉ nhìn thấy artifact trước đó không
chứng minh được một quá trình rollback.

Một ứng viên đã được xác nhận nhưng trạng thái sẵn sàng thất bại có thể được bàn giao trả lại khi guardian
vẫn xác minh được quyền sở hữu. Các node thành công trước đó vẫn giữ nguyên các phiên bản đã được chấp nhận của chúng.
Do đó, một lô có thể ở trạng thái `failed` trong khi một mục tiêu trước đó ở trạng thái
`succeeded` và các mục tiêu sau đó chưa từng được điều phối. CLI và Console lưu giữ các kết quả
theo từng mục tiêu này, bao gồm cả kết quả đối soát có thẩm quyền khi không thể thực hiện thao tác đọc
theo dõi tiếp theo.

Một biên nhận `uncertain` sau điều phối sẽ chặn đợt triển khai mới cho đến khi quá trình đối soát
kiểm tra bằng chứng thực tế. Quá trình đối soát quan sát node mà không phát lại
bàn giao hay sửa chữa một ứng dụng không khỏe mạnh. Nếu không thể chứng minh danh tính, thao tác
sẽ vẫn giữ trạng thái chưa chắc chắn. Sau khi xem xét kết quả cuối cùng, hãy tạo một kế hoạch mới
cho bất kỳ node nào còn lại.

Các cụm đa controller được bầu chọn đòi hỏi cơ chế rào chắn ở phía bên nhận giữa các leader;
quy trình làm việc này từ chối điều phối trong cấu hình đó. Việc nâng cấp execution owner,
thay đổi phiên bản Node hoặc áp dụng các thay đổi lược đồ đều đòi hỏi một quá trình chuyển đổi
được thẩm định riêng biệt. Container Console cục bộ tuân theo quy trình xuất bản của
controller của nó.

### Bảo toàn tệp đơn vị dịch vụ {#service-unit-file-preservation}

Quá trình khôi phục Systemd bảo toàn chủ sở hữu và các bit quyền của tệp dịch vụ đã được xem xét,
kể cả trong điều kiện umask tiến trình bị hạn chế. Quá trình này ghi một tệp thông thường
tạm thời độc quyền, xả bộ đệm tệp đó, kiểm tra lại danh tính và nội dung gốc, rồi
thay thế tệp một cách nguyên tử và xả bộ đệm thư mục chứa nó. Một symlink ở một trong hai đường dẫn
hoặc một thay đổi đồng thời sẽ từ chối việc thay thế thay vì đi theo liên kết.
