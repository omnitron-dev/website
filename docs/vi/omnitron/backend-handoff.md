---
id: "vi/omnitron/backend-handoff"
slug: "/vi/docs/omnitron/backend-handoff"
title: "Thay thế backend"
description: "Thay thế control plane trong khi một resident owner vẫn giữ các tiến trình ứng dụng."
locale: "vi"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "d50761b98fb312c1"
---

# Thay thế backend {#backend-replacement}

Thực thi thường trú (resident execution) tách rời backend khỏi tiến trình sở hữu các ứng dụng. `omnitron backend upgrade` thay thế backend trong khi resident owner giữ nguyên PID ứng dụng, các pool, tuyến topology cục bộ, các watcher và cơ chế ghi log ra đĩa. Các yêu cầu từ CLI và Console sẽ tạm dừng trong quá trình thay thế và kết nối lại sau đó; đây không phải là tính khả dụng liên tục không gián đoạn của control plane.

Thực thi thường trú là cơ chế tùy chọn (opt-in) trên POSIX. Cơ chế này hỗ trợ vận hành không qua trình quản lý dịch vụ cũng như các dịch vụ hệ điều hành riêng biệt cho execution owner và backend guardian. Bố cục một dịch vụ duy nhất kiểu cũ bị từ chối: việc tách một tiến trình con không thiết lập quyền sở hữu dịch vụ độc lập. Việc thay thế owner hoặc runtime Node của nó vẫn yêu cầu một khoảng thời gian bảo trì ứng dụng.

Để xem phần giới thiệu trực quan về owner, guardian, topology của node và thuật ngữ
Console, hãy bắt đầu với [hướng dẫn kiến trúc](./architecture.md).

## Chọn cơ chế cập nhật {#choose-the-update-mechanism}

| Mục đích | Điểm vào | Phạm vi giới hạn |
| --- | --- | --- |
| Cập nhật cơ chế giám sát cục bộ, Console và các stack đã ghi nhận | `runtime update prepare` / `apply` | Xem xét toàn bộ kế hoạch cục bộ và có thể khởi động lại các ứng dụng được liệt kê; xem [cập nhật runtime cục bộ](./cli.md#local-runtime-updates). |
| Thay thế resident backend cục bộ | `backend upgrade <sealed-dist>` thông qua trình giám sát cục bộ của nó | Giữ nguyên owner và các tiến trình ứng dụng. Fleet không thể tự cập nhật controller khởi tạo lệnh. |
| Thay thế các managed backend từ xa | `fleet rollout` hoặc Console **Nodes → Managed backend updates** | Sử dụng các bản build đã niêm phong và một biên nhận bền vững dùng chung giữa CLI và Console. |
| Khởi tạo bước đầu cho một independent guardian đời cũ | `backend guardian prepare` gốc và `apply` đã được xem xét | Một khoảng thời gian riêng biệt, đã được kiểm chứng trước khi sử dụng `kernelHandoff@1`. Giữ lại backend và owner đã chọn. |
| Thay thế workspace bundle của một host ghép nối | `fleet upgrade` hoặc Console **Advanced · workspace source bundle upgrades** | Sử dụng hợp đồng host/ứng dụng kiểu cũ và có thể khởi động lại ứng dụng. Các host được giám sát độc lập yêu cầu đi theo luồng managed backend. |

Lần chuyển đổi đầu tiên từ một daemon ghép nối sang một independent owner vẫn yêu cầu
một khoảng thời gian bảo trì ứng dụng. Cả kế hoạch fleet lẫn bản cập nhật guardian đều không
chuyển quyền sở hữu ứng dụng sang một tiến trình owner mới.

Đối với một bản cập nhật runtime cục bộ, trạng thái sức khỏe của từng ứng dụng được `prepare` ghi nhận sẽ giữ vai trò là
ngưỡng chấp nhận tối thiểu xuyên suốt `apply` và bước chấp nhận cuối cùng. Nếu kiểm tra lại thấy trạng thái sức khỏe kém hơn,
bản cập nhật sẽ bị từ chối trước khi tiếp nhận hoặc thay đổi tiến trình và giữ nguyên kế hoạch đã xem xét.
Trạng thái sức khỏe tốt hơn đơn thuần không làm thay đổi review digest. Các kiểm tra về generation,
cấu hình, vai trò runtime và hạ tầng vẫn được áp dụng; việc luân chuyển worker
vẫn có thể làm mất hiệu lực của generation hoặc danh mục kiểm kê đã xem xét.

Bước chấp nhận cuối cùng bao gồm toàn bộ các vai trò, trạng thái sẵn sàng của ứng dụng, các source watch, các lượt khởi chạy được giữ lại,
Console và hạ tầng gốc trong cùng một thời hạn quan sát duy nhất.
Trạng thái sẵn sàng tạm thời khi khởi động khác với xung đột quyền sở hữu và kết quả
không xác định. Một quan sát bị quá thời gian hoặc bị mất sẽ bảo toàn biên nhận chưa được xác nhận; hãy dùng
`runtime update reconcile <digest>` để chấp nhận một ứng viên đang phục vụ đã được quan sát đầy đủ
mà không phải khởi động lại thêm lần nữa. Xem [cập nhật runtime cục bộ](./cli.md#local-runtime-updates)
để biết quyết định khôi phục và các lệnh liên quan.

Quá trình cài đặt dịch vụ gốc trả về trước khi RPC của backend sẵn sàng. Trong suốt
giai đoạn quan sát khởi động đã xem xét, `status` dạng JSON báo cáo `DAEMON_UNAVAILABLE` kèm theo một
trạng thái vắng mặt có cấu trúc (`stopped`, `stale`, `silent`, hoặc `unknown`). Ba trạng thái đầu tiên
vẫn ở trạng thái chờ xử lý trong phạm vi thời hạn dùng chung; các lỗi truyền tải không xác định và
danh tính xung đột sẽ dừng bước chấp nhận. Việc thiếu RPC không bao giờ được coi là thành công
hoặc là sự cho phép để khởi động một owner khác.

Trên `main` hiện tại, quá trình khởi động nguội sở hữu việc tạo Console thông qua cùng một dịch vụ vòng đời
như các lệnh CLI tường minh. Kế hoạch đã xem xét chọn Console đích
cho một bản cập nhật và đúng Console trước đó để khôi phục, kể cả khi
backend khôi phục tạm thời có phiên bản khác. Một Console đã bị tắt trước đó
vẫn tiếp tục bị tắt. Quá trình cập nhật runtime quan sát kết quả này thay vì khởi chạy một
`webapp start` cạnh tranh. Các lượt chuyển giao backend nóng vẫn giữ lại Console đang phục vụ.
Khi quá trình khôi phục cần tài nguyên Console từ một bản phát hành khác, trình khởi động nguội
phải công bố `coldConsoleProtocol: 1`. Quá trình khôi phục xác minh năng lực đó cùng với
artifact Console được giữ lại trước khi dừng ứng viên; một trình khởi động cũ không hỗ trợ
sẽ giữ nguyên biên nhận và các tiến trình để phục vụ việc kiểm tra.

Quá trình khôi phục cũng phải hoạt động được khi backend chưa từng đạt trạng thái sẵn sàng. `xec update local-stage`
xây dựng và cài đặt một CLI sửa chữa đã niêm phong mà không chọn kích hoạt nó hoặc yêu cầu một backend
đang phục vụ. CLI này có thể khôi phục một biên nhận chính xác cũ hơn mà không cần kích hoạt runtime của chính nó. Trên
macOS, một luồng khôi phục hẹp sẽ xác minh độc lập một candidate owner rỗng, nhàn rỗi, chưa có chủ quản,
guardian của nó, artifact đã chọn và bằng chứng tiến trình gốc.
Nó ghi nhận owner đang rút lui đó trước khi dừng các dịch vụ của mình, sau đó sử dụng
phương án khôi phục của kế hoạch ban đầu. Một backend đang hoạt động, ứng dụng, worker, tác vụ đang chờ xử lý
hoặc danh tính tiến trình không xác định sẽ từ chối luồng này. Biên nhận không bao giờ được
chỉnh sửa thủ công, và các bước kiểm tra khôi phục backend đang phục vụ thông thường vẫn được giữ nguyên.

Cơ chế tiếp nhận sao lưu của bản cập nhật cục bộ đi theo biên nhận gốc bền vững xuyên suốt quá trình
thay thế và khôi phục backend. Các lịch trình tiếp tục chạy sau khi một biên nhận kết thúc được
lưu bền vững, mà không cần thông báo giải phóng riêng. Các tác vụ sao lưu không xác định
vẫn giữ nguyên các yêu cầu tài nguyên của chúng; một bản cập nhật runtime đã hoàn tất không giải quyết các tác vụ đó.

Hãy xác minh rằng công cụ cập nhật đang thực thi triển khai hợp đồng này và kiểm tra
các vai trò runtime được quan sát độc lập;
chỉ chuẩn bị hoặc cài đặt một artifact thôi là chưa kích hoạt nó.

## Tính tương thích của owner {#owner-compatibility}

Một RPC envelope tương thích không đồng nghĩa với hành vi vòng đời tương thích. Một sealed
backend khai báo các hợp đồng owner mà nó yêu cầu; owner công bố các
hợp đồng mà nó triển khai. Hợp đồng `stackControl@1` hiện tại bao gồm ý định stack
bền vững, các rào chặn tiếp nhận và xác nhận kết thúc tiến trình.
Cơ chế tiếp nhận dừng và khởi chạy stack bao phủ cùng một tiền tố stack đầy đủ, bao gồm cả
các ứng dụng được giữ lại có tên lồng nhau kiểu cũ. Watch và khôi phục không thể khởi động lại
một ứng dụng như vậy khi stack cha của nó đang bị chặn.

Hợp đồng owner tùy chọn `executionScopes@1` tái sử dụng cơ chế bền vững đó cho
`{ project, stack, application? }`. Các thao tác Netron nội bộ
`inspectExecution`, `stopExecution` và `enableExecution` gắn kết một lượt dừng ứng dụng
với launch generation của nó và revision của stack cha. Một rào chặn con vẫn tồn tại qua một lượt
khởi động lại owner; việc bật lại cha không thể xóa rào chặn này. Việc tiếp tục chạy con yêu cầu
intent revision được quan sát của nó. Cơ chế khôi phục stack đã cài đặt từ chối một con bị chặn riêng lẻ
trước khi khởi chạy bất kỳ tiến trình nào. Các owner đời cũ hơn bị từ chối trước khi có bất kỳ thay đổi nào về RPC
hoặc trạng thái khôi phục.

Hợp đồng này là một nguyên thủy của owner. Thao tác `stop` có tên công khai vẫn
điều khiển quá trình thực thi hiện tại mà không ghi nhận rào chặn con bền vững này; không được
dùng nó để cam kết loại trừ sau khi khôi phục lúc khởi động. Ngoài ra, không có bộ chọn nào trên Console hoặc
CLI để chuyển đổi một ứng dụng riêng lẻ giữa cây thư mục làm việc và một bản phát hành.
Việc kích hoạt tính năng này yêu cầu một lượt chuyển đổi owner, độc lập với một bản cập nhật backend.
Trước khi hạ cấp owner, hãy đối soát các rào chặn con một cách tường minh: một owner kiểu cũ
không hiểu các rào chặn này.

Hợp đồng tùy chọn `stoppedStackReconciliation@1` cho phép một lượt khởi động stack cục bộ
tường minh đối soát toàn bộ đồ thị ứng dụng của một stack đã dừng, bất kể
nguồn của nó là một bản phát hành đã chọn hay cấu hình phát triển đã đăng ký.
Owner xác thực parent revision hiện tại, mọi generation được giữ lại và sự
vắng mặt của các handle tiến trình đang sống. Nó thu hồi các source watch lỗi thời và chỉ cho ngừng
những đăng ký không có mặt trong đồ thị đã chọn. Log, kho lưu trữ bản phát hành,
hạ tầng và các stack khác vẫn giữ nguyên vẹn. Thao tác dừng và đối soát dùng chung
một ranh giới thực thi đang diễn ra; một lượt khởi động song song không thể mở lại stack.

Controller ghi nhận lựa chọn bản phát hành SQLite hiện có của mình phía sau rào chặn dừng
bền vững. Một lượt ghi thất bại, phản hồi bị mất hoặc lỗi watcher sẽ giữ stack ở trạng thái bị chặn
để kiểm tra và thử lại hoặc hoàn tác một cách tường minh. Việc tự động khởi động/tiếp tục không bao giờ
cho ngừng các đăng ký được giữ lại. Hợp đồng này là tùy chọn đối với quá trình chuyển giao backend;
các owner cũ hơn tiếp tục hỗ trợ thành phần stack không đổi và từ chối một thay đổi đồ thị
trước khi controller thay đổi lựa chọn. Việc cập nhật chính owner
vẫn cần một khoảng thời gian bảo trì ứng dụng. Xem
[thay đổi ứng dụng của một stack cục bộ](./releases.md#changing-a-local-stacks-applications).

Chạy **CLI của ứng viên** với `backend upgrade <sealed-dist> --check` trước khi
lập kế hoạch kích hoạt. Lệnh này xác thực danh tính owner và các hợp đồng của instance đã chọn
trước khi ủy quyền cho guardian hoặc rút tải backend. Bước kiểm tra chạy
lại trước khi chuẩn bị chuyển giao, và ứng viên sẽ xác minh độc lập
owner của nó trước khi tiếp quản quyền điều khiển. Một owner đời cũ hơn không có khai báo năng lực
không thể đáp ứng một yêu cầu mới. Sự không khớp phiên bản cũng bị từ chối; một số phiên bản
lớn hơn không được mặc định là tương thích ngược.

`backend status --json` xuất ra `execution.ownerCapabilities`. Trường này vắng mặt
có nghĩa là backend không báo cáo các hợp đồng này; một đối tượng rỗng có nghĩa là owner của nó
không công bố hợp đồng nào. `handoffSupported: true` mô tả cơ chế chuyển giao,
không phải tính tương thích với mọi backend trong tương lai. Nếu thiếu một hợp đồng bắt buộc,
hãy giữ backend hiện tại tiếp tục chạy và chuẩn bị một lượt chuyển đổi owner có kiểm soát kèm theo
danh mục kiểm kê ứng dụng, ngân sách sẵn sàng và phương án hoàn tác. Không bao giờ vượt qua sự từ chối
bằng cách thay thế các tệp đang hoạt động hoặc thay đổi một năng lực được công bố.

Kiểm tra trước của ứng viên có thời hạn 30 giây. Các lỗi sẽ giữ lại mã có cấu trúc
`BACKEND_PREFLIGHT_*` cùng với mã băm runtime, PID tiến trình con, thời gian đã trôi qua, pha tải
được báo cáo cuối cùng, trạng thái thoát và stderr giới hạn độ dài. JSON của CLI giữ nguyên các
chi tiết lỗi giống như được truyền qua Netron. Thông điệp tiến trình tải chỉ mang tính chẩn đoán:
việc tiếp nhận vẫn yêu cầu một phản hồi giao thức thành công. Một lỗi quá thời gian với pha
`not-reported` có nghĩa là chưa nhận được tiến trình hợp lệ nào; nó không khẳng định một
nguyên nhân cụ thể nào hay là lý do để kích hoạt ứng viên.

Một bản cập nhật nóng yêu cầu `backendHandoffReviewProtocol: 1` trên backend đang phục vụ
và guardian của nó. `--check --json` trả về một kết quả tiếp nhận chỉ đọc chứa
danh tính controller, digest cấu hình hiệu lực và các lượt thử sao lưu chính xác.
Nó có thể kiểm tra một bản sao lưu đã biết thuộc quyền sở hữu trong khi quá trình khôi phục đang ở trạng thái `pending`; nó không
phát hành chứng chỉ sẵn sàng, hủy công việc hay cấp phép cho rút lui. Các kết quả không xác định,
lượt khôi phục và tác vụ ngoại lai vẫn chặn quá trình xem xét.

Một lệnh `backend upgrade` độc lập là một thao tác tức thời: nó lấy một lượt tiếp nhận
mới ngay trong lần gọi đó. Một lần chạy `--check` riêng chỉ là bước kiểm tra, không phải là phê duyệt
được lưu lại. Các kế hoạch fleet và local-sync vẫn giữ nguyên lượt tiếp nhận đã xem xét của chúng qua các lần gọi.

Việc áp dụng lượt tiếp nhận sử dụng các bước kiểm tra revision so sánh-và-đổi trong nhật ký tác vụ sao lưu.
Một lượt thử đã xem xét và hoàn tất được quan sát mà không cần phát lại. Một lượt thử
mới hoặc revision đang hoạt động bị thay đổi sẽ yêu cầu một kế hoạch mới. Sau khi rút tải,
controller đóng băng checkpoint của mình và so sánh registry, các định nghĩa hiệu lực,
các khai báo hạ tầng đã phân giải và ID gốc, môi trường thực thi, quyền cấp phát của owner
và danh mục kiểm kê ứng dụng với bản xem xét.
Ứng viên kiểm tra hạ tầng gốc đối chiếu với đúng checkpoint đã đóng băng đó
trước khi rút lui. Một xác nhận chuẩn bị bị mất sẽ không được thử lại: hãy kiểm tra
ticket gốc và checkpoint trước khi tiếp tục.

## Quá trình chuyển đổi đầu tiên {#first-transition}

Chạy `omnitron backend status --json` trước khi lập kế hoạch cập nhật. `mode: coupled` có nghĩa là backend đang trực tiếp sở hữu các worker của mình. Những fork và thread đang chạy đó không thể chuyển sang tiến trình cha khác mà không làm thay đổi vòng đời của chúng. **Quá trình chuyển đổi đầu tiên yêu cầu một lần khởi động lại ứng dụng có kiểm soát.** Lệnh nâng cấp sẽ từ chối một daemon kế thừa trước khi rút tải hoặc dừng bất kỳ thành phần nào.

Trong khung thời gian bảo trì đã được phê duyệt, hãy giữ nguyên cấu hình hiện tại, các đăng ký dự án, danh mục đang chạy và bản build trước đó. Hợp nhất nội dung sau vào cấu hình daemon hiện có; không thay thế các thiết lập xác thực hoặc quyền truy cập của nó:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Thư mục phải thuộc về người dùng daemon, có quyền `0700`, và đủ ngắn cho đường dẫn Unix socket (socket dài nhất được tạo ra phải nằm gọn trong 100 byte). Các checkpoint và socket sử dụng quyền `0600`. Cấu hình phải có thể tuần tự hóa được; các hook thực thi phải nằm trong các module khởi tạo ứng dụng.

Khởi chạy từ một artifact backend đã được niêm phong và xác minh trạng thái sức khỏe, mức độ sẵn sàng của ứng dụng, các PID con, tư cách thành viên pool và tính toàn vẹn của runtime đã đăng ký. Các worker khởi tạo ứng dụng sử dụng Omnitron adapter và thực thể Titan đã được cài đặt của ứng dụng đó, bảo toàn danh tính DI độc lập với cây phụ thuộc của backend. Một adapter không tương thích hoặc bị thiếu sẽ bị từ chối kèm theo lỗi rõ ràng.

## Build và niêm phong {#build-and-seal}

Build và kiểm thử trong một bản checkout riêng biệt hoặc thư mục staging. Không bao giờ build lại các phụ thuộc bên dưới một ứng dụng đang chạy. Cây mã nguồn phải sạch và backend phải chứa một tệp `BUILD.json` hợp lệ.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Trình đóng băng sao chép toàn bộ tập phụ thuộc runtime đã cài đặt và tệp thực thi Node hiện tại vào một cây thư mục mới thuộc quyền sở hữu của tài khoản instance, viết lại các liên kết gói bên trong artifact, và ghi lại mã băm của các tệp vào `RUNTIME.json`. Nó không thực thi các script cài đặt, nâng cấp gói hay thao tác mạng nào. Các tham số tùy chọn `package=compiled-package-directory` chọn các gói workspace đã được build tường minh; phiên bản của chúng phải khớp với đồ thị phụ thuộc đã cài đặt. Hãy giữ lại artifact đã niêm phong hiện tại để rollback. Nếu gói có bao gồm Console, đầu ra hoàn chỉnh của nó phải có mặt tại `webapp/dist/index.html`; một thư mục `webapp` không đầy đủ sẽ bị từ chối. Các gói headless bỏ qua thư mục này. Hãy đưa frontend vào trước khi niêm phong thay vì chỉnh sửa một artifact đã được cài đặt.

Sử dụng tệp thực thi Node và CLI của artifact đó khi khởi chạy bản phát hành tương ứng:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Cài đặt cố định và khởi động nguội {#permanent-installation-and-cold-start}

`backend upgrade` cài đặt cả bản ứng viên và bản rollback vào kho lưu trữ cố định của instance trước khi rút tải backend. Mỗi thư mục được định địa chỉ bằng mã SHA-256 đầy đủ dưới `$OMNITRON_HOME/runtime/releases/`. Việc sao chép không bao giờ di chuyển hay ghi đè một bản phát hành đang chạy. Tệp thực thi Node, backend và tập phụ thuộc đã sao chép được xác thực lại trước khi công bố và thực thi; một thư mục đã tồn tại với nội dung khác sẽ bị từ chối.

Bộ chọn khởi động được lưu trữ theo cơ chế giao dịch trong `runtime/state.db`, sử dụng kho lưu trữ trạng thái daemon hiện có với độ bền vững đầy đủ của SQLite. Nó ghi lại bản phát hành hiện tại, bản phát hành trước đó, phiên bản sửa đổi của bộ chọn và một bản phát hành launcher được ghim riêng biệt. Một lease cài đặt độc quyền ngăn chặn các tiến trình nâng cấp hoặc bộ chọn chạy đồng thời; lease của một trình cài đặt đã chết có thể được khôi phục. Quá trình khởi động nguội chia sẻ lease đó cho đến khi daemon khởi tạo xong, loại bỏ điều kiện tranh chấp giữa việc chọn phiên bản và tệp PID.

Sau lần nâng cấp thành công đầu tiên, hãy sử dụng điểm vào ổn định:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Đối với một `OMNITRON_HOME` khác, launcher nằm trong thư mục `runtime/bin` của instance đó và giữ nguyên đường dẫn instance. Nó đi theo bản phát hành đã chọn và sử dụng chính Node của bản phát hành đó. Các đường dẫn khởi động nền và tiền cảnh thông thường cũng tuân theo bộ chọn. Một artifact đã chọn bị thiếu, bị sửa đổi hoặc không tương thích sẽ gây ra lỗi, tuyệt đối không tự động quay về một bản checkout mã nguồn.

Khởi động tiền cảnh giải phóng lease cài đặt sau khi khởi tạo xong trong khi vẫn giữ tiến trình daemon tiếp tục chạy. Một launcher chuyển tiếp đến runtime đã chọn sẽ chờ tiến trình đó và bảo toàn mã thoát của nó. Quá trình kiểm định CLI gốc bao gồm khởi động nền, khởi động tiền cảnh đã cài đặt và chuyển tiếp từ một runtime khác, bao gồm cả tắt qua RPC và việc gọi lặp lại đối với một daemon đang chạy sẵn.

Để chuẩn bị một bản cài đặt trong khi backend và execution owner đang dừng:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` chỉ sao chép và xác minh. `select` từ chối một backend hoặc owner đang chạy, một quá trình kích hoạt chưa hoàn tất và một chuyển đổi migration không tương thích. Hãy dùng `upgrade` cho một bản cài đặt thường trú đang chạy. Việc chọn một bản phát hành không phát lại một checkpoint bàn giao cũ: quá trình khởi động nguội thông thường sẽ đọc sổ đăng ký dự án và cấu hình hiện tại. Một owner còn sống với các ứng dụng hiện có vẫn yêu cầu khôi phục có xác thực thay vì đối soát khi khởi động.

Ý định kích hoạt được lưu bền vững trước khi rút lui; bộ chọn chỉ commit sau khi hoàn tất các kiểm tra sẵn sàng công khai và danh tính ứng dụng. Nếu bộ điều phối bị chết hoặc việc công bố thất bại, quá trình kích hoạt chưa hoàn tất sẽ chặn khởi động nguội. `backend recover` có thể xác minh và xác nhận một bản kế nhiệm đã sẵn sàng mà không cần khởi chạy bộ điều khiển thứ hai; nếu không, nó sẽ khôi phục bản rollback đã được xác minh sau khi chứng minh được backend không còn tồn tại và danh mục của owner không thay đổi. Các công cụ chẩn đoán quản trị và khôi phục vẫn có thể truy cập thông qua launcher ổn định trong trạng thái này. Sau một lần kích hoạt thành công, bản phát hành quản lý đã được kiểm chứng sẽ trở thành bản khởi tạo khôi phục; một bản ứng viên thất bại không thể thay thế nó. Một lần rollback về bản kế thừa sau đó vẫn giữ lại bản phát hành quản lý có đủ năng lực đó.

`execution/active-backend.json` vẫn là một biên nhận chẩn đoán. Cơ sở dữ liệu cài đặt chính là bộ chọn khởi động. Không có cơ chế tự động xóa bản phát hành: hãy giữ lại các bản phát hành đã chọn, rollback và launcher, cùng mọi artifact vẫn đang được một owner hoặc ứng dụng sử dụng. Đặc biệt, việc cài đặt một backend cố định không di dời một owner đang chạy sẵn khỏi artifact ban đầu của nó.

## Thay thế backend {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` xác thực cả artifact ứng viên và artifact rollback mà không rút tải yêu cầu.
Bất cứ khi nào có hạ tầng được bảo toàn (bao gồm các thế hệ gateway từ checkout dự án được giữ lại), quá trình thay thế sẽ xác minh việc tiếp nhận của **cả** bản ứng viên và bản rollback trước khi ủy quyền cho guardian hiện có và xác minh lại một lần nữa dựa trên checkpoint đã đóng băng trước khi rút lui, phân biệt giữa từ chối từ container so với từ peer thông qua các mã sự cố định kiểu (`inspection-unavailable`, `ownership-unverified`, `unhealthy`, `probe-unverified`, `peer-unverified`, `peer-unhealthy`). `omnitron backend select <sha256> --check` còn báo cáo thêm `directPairRestartProtocol: 1` khi hỗ trợ thay thế nguội trực tiếp A→C và `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) đối với các ứng dụng do bộ điều khiển user-service quản lý cần phân phối lại mới hoặc kiểm tra biên nhận trước khi chuyển đổi owner. Quá trình kích hoạt lặp lại việc xác thực trước khi rút lui. Các tệp migration cơ sở dữ liệu bị thay đổi mặc định bị từ chối. Việc mở rộng schema chính tương thích đòi hỏi một kế hoạch riêng biệt, chính xác được mô tả bên dưới. Quá trình thay thế cũng kiểm tra nhật ký migration hiện có thông qua Kysera runner dùng chung của Omnitron trước khi mở ingress công khai. Các migration đang chờ, đã thay đổi hoặc chưa được phê duyệt không xác định sẽ từ chối trạng thái sẵn sàng; bước kiểm tra này không bao giờ tạo lịch sử hay áp dụng migration. Các bản ghi kế thừa không có checksum vẫn được đánh dấu rõ ràng là chưa xác minh bởi `omnitron migrate verify --daemon`. Việc áp dụng migration riêng lẻ không thể bỏ qua bước kiểm tra tính tương thích của artifact.

Quá trình thay thế diễn ra qua các ranh giới sau:

1. Từ chối các phiên SSH đang hoạt động, tác vụ truyền tệp, pipeline và build phát hành. Rút tải các lời gọi RPC đã tiếp nhận, thao tác thuộc tính, tác vụ Netron và đối soát hạ tầng cho đến khi trả về phản hồi của chúng.
2. Xác minh và cài đặt các artifact ứng viên/rollback; xác thực danh tính và thông số kỹ thuật container gốc. Ghi lại quyền sở hữu dự án, thời gian chờ thử lại, cấu hình giám sát và danh tính ứng dụng vào một checkpoint riêng tư.
3. Tạm dừng việc thu thập metric và đánh giá cảnh báo. Hoàn tất thu thập mọi mẫu từ tiến trình con đã yêu cầu và lưu bền vững lô đã chấp nhận. Chờ các tác vụ cảnh báo đang thực thi hoàn tất. Khi các bước này thành công, ghi nhận quyền cấp phép cho bộ điều khiển mới trước khi cho phép thao tác thay đổi trạng thái đầu tiên của nó. Owner sẽ kiểm tra epoch trên các thao tác ghi và xác nhận.
4. Chỉ dừng các dịch vụ backend. Owner tiếp tục vận hành các ứng dụng và thu thập log.
5. Khởi chạy bản ứng viên và tiếp nhận hạ tầng hiện có. Mở RPC công khai và tiếp tục thu thập metric ngay khi bản ứng viên sẵn sàng.
6. Xác minh mức độ sẵn sàng công khai, danh tính owner, epoch, các PID ứng dụng, thời gian khởi động và số lần khởi động lại. Chỉ sau đó mới hoàn tất quá trình rút lui.

**Nếu quá trình bàn giao bị quá thời gian trước khi rút lui.** Backend đang phục vụ sẽ tiếp tục thu thập metric.
Kiểm tra `omnitron --json backend installation` để xem có quá trình kích hoạt nào chưa hoàn tất không và
`omnitron --json status` để xem các thế hệ owner và ứng dụng.
`omnitron --json metrics` hiển thị lần ghi đã commit gần nhất, các mẫu đang trong hàng đợi và số lượng đã bị loại bỏ trong tiến trình này.

Một backend đang phục vụ được build từ `0f4b697b` trở về sau sẽ báo cáo rõ tác vụ mà nó đang chờ tại mốc giới hạn 30 giây. Ví dụ, `child metric sampling` xác định một lượt kéo dữ liệu chưa hoàn tất, `metric storage flush` xác định việc lưu bền vững, và `writing the firing delivery receipt` xác định một thao tác ghi cơ sở dữ liệu sau khi cảnh báo đã được gửi. `pendingSamples` và `writing` hiển thị hàng đợi metric tại thời điểm đó. Việc lưu bền vững metric có thể hoàn tất trong khi một thông báo vẫn đang được phân phối. Các bản build cũ hơn chỉ báo cáo một lỗi timeout metric chung cho tất cả các lượt chờ này.

Một pool có thể thay thế một worker sau khi bàn giao theo chính sách tái chế thông thường của nó. Hãy đối chiếu danh mục được ghi nhận tại thời điểm chuyển giao trước. Đối với sự thay đổi PID xảy ra sau đó, hãy khớp ID worker trong log của owner với lý do tái chế của nó (ví dụ: `max_lifetime`) và mã thoát tương ứng.

Một bản ứng viên thất bại sẽ bị dừng lại và artifact trước đó được khởi chạy dưới một epoch mới. Quá trình rollback không tái sử dụng quyền cấp phép cũ. Việc không thể chứng minh danh tính hoặc bảo toàn danh mục sẽ dừng khôi phục tự động thay vì phỏng đoán tiến trình nào cần hủy hoặc khởi chạy lại.

Một dịch vụ bị lỗi trước khi tạo container có thể chuyển giao trạng thái lỗi của nó khi bước kiểm tra Docker gốc xác nhận rằng container đó không tồn tại. Checkpoint gắn kết sự vắng mặt đó tách biệt với dịch vụ mong muốn và lỗi của nó; bản ứng viên xác minh lại điều đó và bảo toàn trạng thái lỗi. Một Docker daemon không khả dụng không phải là bằng chứng của sự vắng mặt. Một container từng được quan sát nhưng bị mất, danh tính/thông số container bị thay đổi hoặc checkpoint kế thừa không có bằng chứng này vẫn bị từ chối chuyển giao. Quá trình bàn giao không sửa chữa hạ tầng hay biến một dịch vụ lỗi thành khỏe mạnh.

### Xác minh biên nhận mount trước đó {#historical-mounts}

Một số backend cũ hơn ghi lại các điểm mount theo thứ tự do Docker trả về.
Trong quá trình bàn giao, bản ứng viên kiểm tra mỗi container được giữ lại một lần. Nếu phép so sánh chuẩn hóa có sự khác biệt, bản ứng viên có thể so sánh toàn bộ biên nhận trước đó với cùng các quan sát theo thứ tự ban đầu của chúng.
Nó không thể trộn lẫn các định dạng so sánh giữa các dịch vụ hoặc thử các thứ tự thay thế.

Sau khi khớp, trình giám sát sử dụng các phép so sánh chuẩn hóa. Nó giữ lại phê duyệt ban đầu để phục vụ khôi phục và kiểm tra lại các tài nguyên khi quay về. Nếu thiếu bằng chứng bắt buộc, quá trình bàn giao sẽ dừng lại. Một tệp gateway bị thay đổi cần một [bản cập nhật cấu hình đã được rà soát](./releases.md#prepare-gateway) riêng biệt. Bản thân một container đang chạy không thể chứng minh cấu hình nào mà các worker của nó đã nạp.

## Khôi phục sau sự cố backend {#recovery-after-a-backend-crash}

Một backend thường trú được niêm phong (sealed resident backend) duy trì một nhật ký khôi phục riêng nằm cạnh owner socket, tại `execution/recovery.db`. Nhật ký này tái sử dụng kho lưu trữ SQLite của daemon với thiết lập `synchronous=FULL`. Trước khi thay đổi dữ liệu sổ sách quyền sở hữu, nó sẽ vô hiệu hóa bền vững chứng chỉ trước đó; nếu thao tác ghi thất bại, thay đổi sẽ bị từ chối. Snapshot cuối cùng vẫn được lưu giữ riêng tư phục vụ chẩn đoán nhưng không bao giờ được chấp nhận làm chứng chỉ khôi phục hiện tại.

Mỗi năm giây, một backend ở trạng thái yên tĩnh sẽ đọc dữ liệu sổ sách về owner, sổ đăng ký dự án (project registry) và hạ tầng mà không cần xả lưu lượng ingress, cấp phát container hay tạm dừng ứng dụng. Nó chỉ công bố một generation ổn định khi không có thay đổi thực thi hoặc thao tác vòng đời nào đang dở dang. Các phiên SSH, luồng truyền tải (transfer), pipeline và quá trình build đang hoạt động sẽ ngăn việc cấp chứng chỉ. Các snapshot không thay đổi sẽ không bị ghi lại. `execution.recovery` báo cáo trạng thái `pending`, `ready` hoặc `unavailable` kèm theo lý do; một thao tác đang ở trạng thái `pending` không phải là lỗi sức khỏe của ứng dụng.

Chạy `omnitron backend recover` không kèm checkpoint để khôi phục một backend gặp sự cố từ chứng chỉ hiện tại của nó. Lệnh này sẽ từ chối nếu phát hiện một controller đang hoạt động, một quá trình kích hoạt chưa hoàn tất, một artifact được chọn chưa được xác minh hoặc khác biệt, sổ đăng ký dự án bị thay đổi từ bên ngoài, quyền cấp (grant) của owner/controller đã thay đổi hoặc bất kỳ sai khác nào trong danh mục ứng dụng đã ghi nhận. Quá trình tiếp nhận hạ tầng (infrastructure adoption) sẽ kiểm tra thông số container thực tế trước khi sẵn sàng phục vụ công khai. Quá trình khôi phục sẽ xin một fenced grant mới và sử dụng đúng luồng thay thế đã được xác thực như một bản cập nhật có kế hoạch; nó không bao giờ chạy lại bước khởi động ứng dụng hay các migration.

Sự cố xảy ra trong lúc thực hiện thay đổi có thể khiến trạng thái khôi phục không có chứng chỉ. Danh mục tiến trình bị thay đổi, bao gồm cả trường hợp ứng dụng khởi động lại sau khi cấp chứng chỉ, cũng đòi hỏi phải đối soát (reconciliation) thay vì tự động tiếp nhận. Hãy sử dụng lý do được báo cáo và nhật ký riêng để điều tra; đừng dừng một owner đang sống chỉ để vượt qua bước kiểm tra. Nếu bản thân quá trình khôi phục bị gián đoạn sau khi đã chuẩn bị grant, bản cài đặt runtime sẽ ghi lại checkpoint bàn giao tường minh cho lệnh `omnitron backend recover /absolute/private/handoff-ID.json`.

Các tùy chọn điều khiển khôi phục và nâng cấp chuyên biệt bổ sung:

- **Khôi phục ngược về candidate đã chứng nhận (Certified-candidate rollback):** nếu một backend ứng viên (candidate) đã kịp công bố chứng chỉ khôi phục của riêng nó trước khi bước kiểm tra danh mục cuối cùng thất bại, hãy xem trước và áp dụng khôi phục ngược bằng `omnitron backend recover <checkpoint> --certified-candidate --check` và `--review <sha256>`.
- **Khôi phục nguội từ trạng thái hiện tại (Cold current-state recovery):** sau khi một writer đã được rà soát thoát trong trạng thái giữ `unconfirmed`, hãy kiểm tra `omnitron backend installation --recovery` (`userServiceBinding`) và rà soát việc khôi phục bằng `omnitron backend recover --current-state --check`, tiếp theo là `--review <digest>`.
- **Checkpoint guardian & nâng cấp đã kiểm tra trước:** chuẩn bị thay thế guardian từ một checkpoint khôi phục sẵn có bằng `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`, hoặc thực thi nâng cấp gắn với tệp kiểm tra đã lưu bằng `omnitron backend upgrade <dist> --from-check <file>`.
- **Báo cáo tiến trình, tái xác thực & đồng bộ cục bộ tự động:** đặt `OMNITRON_UPDATE_PROGRESS=1` để stream các sự kiện tiến trình phân tách bằng ký tự xuống dòng ra stderr trong quá trình chạy `omnitron --json runtime update`. Đối với phạm vi phát triển cục bộ không thay đổi, hãy sử dụng `pnpm exec xec update local-auto --status` và `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (chờ tối đa 60 giây ở mỗi phía cho các chứng chỉ khôi phục tạm thời ở trạng thái `pending` với `code: 'execution-busy'` trong lúc tắt/khởi động), `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>` (`stack revalidate --checkout-restart`) khi kết nối với một backend cục bộ cũ có trước tính năng khôi phục khởi động lại checkout gateway, hoặc `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct` cho việc nâng cấp host.
- **Tính tương thích khi hạ phiên bản (rollback) Studio và Flows:** trước khi đưa một controller quay lại bản phát hành niêm phong cũ hơn, hãy kiểm tra `shared/controller-journal-formats.json` (`studioProviders: 1`) và xả (drain) hoặc rào chắn (fence) các lượt nhóm Studio đang hoạt động, các phiên adapter đồng thời và các luồng truyền peer flow; một controller cũ hơn định dạng nhật ký mới sẽ không thể mở lại an toàn các bản ghi phòng hoặc luồng truyền flow mới hơn.

Bản thân nhật ký này không tự cài đặt trình giám sát cấp hệ điều hành (OS supervisor) hay đảm bảo khôi phục khi xảy ra lỗi ở tầng owner hoặc host. Chế độ không được quản lý (unmanaged mode) vẫn cần người vận hành hoặc một controller bên ngoài kích hoạt lệnh khôi phục sau khi đã chứng minh được backend đã ngừng hoạt động.

## Giám sát hệ điều hành độc lập {#independent-os-supervision}

Khi bật `executionHost.enabled`, lệnh `omnitron service install --prepare` ghi một kế hoạch có thể xem xét tại `runtime/supervision-plan` mà không dừng tiến trình hay nạp dịch vụ hệ điều hành. Kế hoạch này chứa cấu hình runtime riêng tư và định nghĩa của cả hai dịch vụ. Đối với backend đang chạy, bước chuẩn bị yêu cầu chứng chỉ khôi phục hiện tại của nó và lấy môi trường từ tiến trình đó. Nó chờ tối đa 15 giây cho chứng chỉ đang chờ xử lý, đồng thời giải phóng lease cài đặt giữa các lần thử để tiến trình phát hành có thể tiếp tục. Mỗi lần thử đều lặp lại các bước kiểm tra tiếp nhận; chứng chỉ phải khớp với cả PID backend hiện tại và runtime đã chọn. Khi hết thời gian chờ, hệ thống báo cáo lý do từ chối cụ thể và không phát hành kế hoạch dở dang nào. Quá trình chờ này không bao giờ dừng tiến trình hay bỏ qua xác thực khôi phục. Bước cài đặt giữ nguyên môi trường đã chuẩn bị xuyên suốt khoảng dừng thay vì thay thế bằng các giá trị từ shell đang thực hiện cài đặt. Một owner chưa được quản lý đang hoạt động không thể thay đổi quyền sở hữu dịch vụ hệ điều hành tại chỗ: hãy hoàn tất tắt ban đầu có kiểm soát trước khi chạy `omnitron service install`. Bước cài đặt sẽ từ chối khi có backend hoặc owner đang chạy thay vì tự động dừng chúng ngầm.

Kế hoạch mặc định ghim cả hai vai trò vào runtime đã chọn. Để chuẩn bị một owner đã cài đặt khác, hãy dùng `omnitron service install --prepare --owner-runtime <sha256>`. Trình xác minh artifact thông thường kiểm tra các byte đã niêm phong, khả năng tương thích native và năng lực thực thi của nó so với backend đã chọn. Kế hoạch ghi lại cả hai mã băm và kết xuất từng vai trò từ tệp thực thi riêng của nó; bước cài đặt yêu cầu mã băm của owner, backend đã chọn và phạm vi dịch vụ phải khớp nhau. Điều này cho phép một tổ hợp khôi phục đã được thẩm định rõ ràng mà không cần chỉnh sửa các tệp dịch vụ được tạo sẵn. Tuy nhiên, nó không khẳng định khả năng tương thích của ứng dụng hay lược đồ dữ liệu: hãy thẩm định riêng các yếu tố đó, bao gồm mọi giới hạn về theo dõi mã nguồn.

Sau khi dừng instance, hãy chạy lại `omnitron service install --prepare` để xem xét một owner đã cài đặt khác hoặc backend mới được chọn. Bước chuẩn bị xác thực cấu trúc, instance, thư mục thực thi, phạm vi dịch vụ và danh tính vai trò native của kế hoạch đã lưu. Nó sao chép chính xác môi trường riêng tư đã lưu, bao gồm các secret của nó, ngay cả khi shell đang chạy chuẩn bị không có các biến tương ứng. Bản ghi đã lưu không hợp lệ sẽ bị từ chối; bước chuẩn bị không thay thế nó bằng giá trị mặc định của shell. Hãy xem xét kế hoạch mới trước khi cài đặt. Bước cài đặt vẫn từ chối các lựa chọn owner hoặc backend đã thay đổi cho đến khi một lần chuẩn bị tường minh ghi nhận các ràng buộc đó.

Bước chuẩn bị và bước cài đặt dùng chung khóa thao tác runtime. Bước cài đặt cũng yêu cầu các tác vụ launchd phải được unload, hoặc các unit systemd phải ở trạng thái inactive và không có tác vụ nào đang xếp hàng, đồng thời kiểm tra lại bằng chứng tiến trình trước khi ghi các tệp đang hoạt động. Kết quả truy vấn hệ điều hành không xác định sẽ làm bước cài đặt bị từ chối. Đối với một khoảng bảo trì owner theo kế hoạch, trước tiên cần yêu cầu chứng chỉ khôi phục đã sẵn sàng, guardian sẵn sàng không có thao tác đang chờ xử lý, và lựa chọn runtime đã ổn định; một chứng chỉ có thể trở nên sẵn sàng trước khi quá trình bàn giao kết thúc.

Đối với một khoảng bảo trì owner, hãy xem xét và dừng từng stack ứng dụng bằng `stack stop <project> <stack> --keep-infrastructure --dry-run`, sau đó thực thi cùng chế độ đó kèm digest xem xét của nó. Thao tác này giữ lại cơ sở dữ liệu, bộ nhớ đệm, các container khác của stack, quyền sở hữu và các bản phát hành đã chọn, đồng thời vô hiệu hóa bền vững việc tiếp tục chạy ứng dụng và chặn các lần khởi động từ watcher/khôi phục. Hãy xác nhận tiến trình đã thoát và kiểm tra mọi biên nhận trên từng nút trước khi tắt các dịch vụ owner native. Không thay thế bằng lệnh dừng toàn bộ stack khi kế hoạch yêu cầu hạ tầng vẫn phải sẵn sàng. Chỉ riêng các container được giữ lại không chứng minh được tính an toàn khôi phục của ứng dụng hoặc lược đồ dữ liệu; hãy thẩm định riêng các bản phát hành cụ thể và quá trình khôi phục nghiệp vụ. Sau khi owner mới được xác minh, hãy khởi động tường minh các bản phát hành đã xem xét và kiểm tra tình trạng hoạt động của chúng. Việc khởi động lại backend hoặc owner không được phép âm thầm hoàn tác lệnh dừng bảo trì.

Owner chạy trong `dev.omnitron.owner` trên macOS hoặc `omnitron-owner.service` trên Linux. Dịch vụ daemon hiện có chạy một guardian, thực thể sở hữu tất cả các thế hệ backend. Nó sử dụng các hàm thay thế và khôi phục có chứng chỉ giống như CLI. Các lệnh nâng cấp và khôi phục của CLI ủy quyền thông qua Unix socket riêng tư của nó, nên một tiến trình kế nhiệm khởi chạy từ shell không thể thoát khỏi sự giám sát của hệ điều hành. Danh tính điều khiển riêng tư của backend đã chọn sẽ xác định thư mục gốc instance của nó trước khi tra cứu supervisor; một socket công khai tùy chỉnh không bao giờ bị chuyển hướng sang instance mặc định của shell gọi lệnh. Quá trình khôi phục lấy instance từ checkpoint đã xác thực hoặc nhật ký có chứng chỉ và kiểm tra thư mục thực thi của nó. Guardian sẽ từ chối lệnh nâng cấp hoặc khôi phục của một instance khác. Không có endpoint HTTP công khai nào để lộ socket này.

Một lượt kiểm tra tình trạng định kỳ của guardian không đại diện cho thao tác của người vận hành. Một lệnh có thể giữ chỗ tiếp nhận trong khi lượt kiểm tra chỉ đọc đó hoàn tất, tối đa mười giây. Lệnh thứ hai, thao tác khôi phục chủ động hoặc lệnh tắt sẽ bị từ chối. Quá trình tiếp nhận lặp lại các bước kiểm tra cô lập trước khi bắt đầu công việc. Lệnh bị quá thời gian chờ sẽ không bao giờ được thực thi về sau, và `operationPending` bao gồm cả lệnh đã giữ chỗ đó. Bản sửa lỗi nằm trong guardian: chỉ thay thế backend không thể cập nhật hành vi tiếp nhận của một guardian cũ hơn.

Trước khi chấp nhận owner được quản lý, backend xác minh các PID chính của launchd/systemd native, tiến trình cha guardian của nó và, trên Linux, các cgroup tách biệt giữa owner/backend. Chỉ riêng cấu hình hoặc cờ môi trường không thể thiết lập sự cô lập. Các điểm đầu vào của dịch vụ xác minh artifact đã ghim của chúng trước khi import runtime. Các ứng viên backend vẫn nằm trong nhóm tiến trình của guardian; các tiến trình owner và ứng dụng vẫn nằm trong dịch vụ riêng của chúng.

Nếu một backend ngừng đột ngột, guardian chỉ khôi phục nó từ một checkpoint có chứng chỉ hoặc một lần kích hoạt bị gián đoạn đã được ghi nhận. Nếu guardian ngừng đột ngột, hệ điều hành sẽ khởi động lại nó và các bước kiểm tra quyền sở hữu tương tự được áp dụng. Các lần thử khôi phục lại sử dụng cơ chế backoff có giới hạn và giữ nguyên lý do khi không thể chứng minh trạng thái. Lệnh `omnitron service status` đọc dữ liệu chẩn đoán của guardian ngay cả khi backend không khả dụng; các tệp riêng tư `execution/supervisor.log`, `supervisor-state.json` và `backend-startup.log` cung cấp bằng chứng nền tảng. Một backend đang sống nhưng chưa được xác minh không bao giờ bị nhân bản hoặc bị tắt tự động.

Dịch vụ owner chủ đích không tự khởi động lại sau sự cố sập trong cùng một lần khởi động máy chủ. Một số ứng dụng cổ điển sử dụng các nhóm tiến trình riêng biệt, vì vậy một owner mới không thể giả định rằng mọi tiến trình của owner tiền nhiệm đều đã biến mất. Một biên nhận bền vững phân biệt giữa việc tắt sạch sẽ, lần khởi động máy chủ mới và quyền sở hữu không chắc chắn. Hãy đối soát các tiến trình còn sống trước khi khôi phục owner; chỉ thay đổi biên nhận không phải là đối soát. Lệnh `omnitron down` thông thường sẽ dừng cả dịch vụ lẫn ứng dụng, và `omnitron up` sẽ khởi động lại chúng. Các lần khởi động lại chỉ riêng backend từ hệ điều hành sẽ giữ lại các ứng dụng khi có sẵn checkpoint có chứng chỉ.

Đối với phạm vi hệ thống, hãy chuẩn bị bằng tài khoản chủ sở hữu instance không phải root với `omnitron service install --scope system --prepare`, sau đó nhờ quản trị viên cài đặt các tệp unit đã xem xét tại các đường dẫn được báo cáo. Các unit hệ thống nêu tên tài khoản đó một cách tường minh. Không chuẩn bị runtime ứng dụng bằng quyền root hoặc sao chép secret vào các chỉ thị môi trường của unit. Bản ghi giám sát riêng tư lưu giữ các giá trị môi trường runtime bắt buộc; các định nghĩa unit chỉ mang đường dẫn instance.

### Di chuyển một nút Linux hiện có {#migrating-an-existing-linux-node}

Một daemon gắn kết sở hữu các tiến trình ứng dụng của chính nó. Lần chuyển đổi đầu tiên của nó sang các dịch vụ hệ thống độc lập đòi hỏi một lần khởi động lại ứng dụng có kiểm soát. Các lần thay thế **backend** tiếp theo vẫn giữ nguyên owner, các PID ứng dụng và các ràng buộc phụ thuộc runtime. Bản thân việc thay thế owner vẫn yêu cầu một khoảng bảo trì.

Chuẩn bị một bản sao đã niêm phong bằng tệp thực thi Node và các gói phụ thuộc đã cài đặt của nút đó. Trước khi dừng bất cứ thứ gì, hãy xác thực các trình đọc bootstrap ứng dụng, tình trạng vận hành, quyền của socket riêng tư, danh tính supervisor native và môi trường đã lưu của nút. Lưu lại cấu hình cũ, các định nghĩa unit, đăng ký dự án và các bản sao lưu SQLite trực tuyến; chuẩn bị các unit owner/backend mới cùng một quy trình khôi phục (rollback) cụ thể song song với bản cài đặt đang chạy.

Việc thay thế owner cũng đòi hỏi kiểm tra khôi phục nguội ứng dụng theo cả hai chiều. Hãy chạy quy trình tiếp nhận bản phát hành thông thường đối với các đăng ký dự án thực tế, đầu vào cấu hình và các tệp lưu trữ đã chọn cho cả bản ứng viên và bản khôi phục. Launch handle được giữ lại của một ứng dụng đang chạy không chứng minh rằng một owner mới có thể nạp bản phát hành của nó sau khi các đầu vào đó thay đổi. Chỉ riêng các kiểm tra bàn giao backend thành công không đủ để thẩm định quá trình khôi phục đó. Hãy xử lý sai lệch khai báo trước khoảng bảo trì; không bỏ qua bước xác minh digest trong khi khôi phục.

Các tiến trình con bootstrap và các pool sử dụng `cwd` đã khai báo của ứng dụng, và quay về thư mục dự án của nó nếu không có. Các tệp bền vững thuộc về vị trí đó hoặc một thư mục dữ liệu được cấu hình tường minh, tuyệt đối không nằm trong runtime owner đã niêm phong. Hãy xác thực ranh giới này bằng các tiến trình con thực tế; mã băm gói không đổi không phải là lý do để bỏ qua các thao tác ghi ngoài ý muốn vào cây runtime đã cài đặt.

Giữ nguyên tài khoản instance hiện có, thư mục gốc và các ràng buộc phụ thuộc của ứng dụng. Việc chuyển một bản cài đặt cũ thuộc quyền sở hữu của root sang tài khoản khác là một quá trình di chuyển riêng biệt: nó có thể ảnh hưởng đến tệp ứng dụng, thông tin xác thực và quyền truy cập container. Luồng `service install --prepare` tự động vẫn tiếp tục yêu cầu một tài khoản không phải root đối với các bản cài đặt hệ thống mới. Một quá trình di chuyển do quản trị viên xem xét đối với instance thuộc quyền root hiện có phải giữ nguyên tường minh danh tính đó và các đường dẫn điều khiển riêng tư; nó không cho phép chạy một daemon thứ hai hoặc dùng chung socket.

Trong khoảng bảo trì đã phê duyệt, hãy tắt tính năng theo dõi tệp, dừng các ứng dụng một cách êm đẹp, xác minh rằng các tiến trình của chúng đã thoát, rồi cho daemon cũ ngừng hoạt động. Bật chế độ thực thi thường trú, chọn runtime đã niêm phong và cài đặt hai dịch vụ được giám sát độc lập. Khởi động owner trước backend. Xác nhận danh mục ứng dụng ban đầu, tình trạng vận hành, chứng chỉ khôi phục đã sẵn sàng, các cgroup native tách biệt và việc truyền nhật ký bền vững trước khi chuyển sang nút khác.

Lập kế hoạch tách biệt giữa việc khởi động tiến trình và trạng thái sẵn sàng về mặt nghiệp vụ. Một bộ xử lý luồng có thể đã trực tuyến trong khi nó vẫn đang tái tạo một cửa sổ quan sát hoàn chỉnh; một kết nối khỏe mạnh hay PID đang chạy không phải là bằng chứng cho thấy đầu ra của nó có thể sử dụng được. Hãy đặt ngân sách nghiệm thu dựa trên yêu cầu dữ liệu thực tế, độ trễ khởi động và nhịp lấy mẫu của khối lượng công việc. Ví dụ, một cửa sổ đầu vào năm phút có thể cần thêm trọn vẹn một phút ở vùng biên. Một ngưỡng chờ kiểm tra tình trạng chung chung bốn phút sẽ ép buộc phải rollback không cần thiết và tạo ra khoảng trống thứ hai trong dữ liệu đầu vào đó.

Ghi nhận lần kiểm tra đang chờ mới nhất, lý do của nó và thời gian chờ đã trôi qua. Một kết nối thành công sau đó sẽ thay thế lỗi socket trước đó trong kết quả chẩn đoán; đừng báo cáo lỗi cũ đó khi tình trạng sẵn sàng nghiệp vụ mới là yếu tố cản trở thực sự. Hãy giữ nguyên kết quả kiểm tra tình trạng gốc và giữ lại các đầu ra phụ thuộc cho đến khi kiểm tra đó đạt. Không bao giờ ngụy tạo tính đầy đủ, phát lại một dự báo đã lỡ, hay liên tục khởi động lại một bộ thu thập đang khỏe mạnh chỉ để xóa cảnh báo cửa sổ dữ liệu. Hãy đưa các yêu cầu sẵn sàng tương tự vào bước xác minh rollback. Nếu việc khôi phục runtime đã thành công nhưng trạng thái sẵn sàng dữ liệu vẫn đang chờ, hãy báo cáo tách biệt hai trạng thái đó và xác minh quá trình khôi phục trước khi đóng hồ sơ bảo trì.

Quá trình rollback khôi phục quyền sở hữu dịch vụ, cấu hình và runtime đã được giữ lại. Trước tiên, nó phải chứng minh rằng owner mới và các tiến trình ứng dụng của nó đã dừng hẳn. Hãy giữ lại các nhật ký mới ghi, các xác nhận sao chép (replication acknowledgments) và dữ liệu ứng dụng: không khôi phục bản chụp SQLite trước chuyển đổi đè lên chúng. Giữ lại các nhật ký runtime và thực thi của lần chuyển đổi thất bại để phục vụ chẩn đoán.

Quá trình triển khai ứng dụng từ xa nhận diện một backend được quản lý đã niêm phong và ổn định thông qua runtime đã chọn, tiến trình cha guardian native và các cgroup tách biệt giữa owner/backend. Một lựa chọn cũ lỗi thời hoặc tiến trình không khớp sẽ bị từ chối. Quy trình `fleet upgrade` dạng gắn kết sẽ từ chối một nút được giám sát độc lập trước khi dừng hoặc gắn kết lại bất kỳ ứng dụng nào. Hãy sử dụng `fleet rollout` cho các backend được quản lý từ xa đã đăng ký và `backend upgrade <sealed-runtime>/packages/0/dist` cho supervisor cục bộ. Giữ lại các gói framework vẫn đang được các ứng dụng tham chiếu.

## Metadata checksum trên các migration hiện có {#checksum-metadata-on-existing-migrations}

Việc thêm một checksum được khai báo vào một procedural migration hiện có không làm thay đổi thao tác schema của nó. Bước kiểm tra tương thích dùng chung cho cả quá trình chọn khi tắt (cold selection) và thay thế backend chỉ chấp nhận thay đổi này khi toàn bộ tệp và thư mục migration không thay đổi và cú pháp thực thi của registry là giống hệt nhau sau khi loại bỏ các thuộc tính checksum dạng literal đó. Tên, thứ tự, các binding `up`/`down` được import và các tham chiếu SQL migration phải giữ nguyên không đổi. Các mục động (dynamic entries), phần thân bị thay đổi, hook, các câu lệnh bổ sung và việc thay thế một checksum đã khai báo trước đó đều bị từ chối. Quá trình kiểm tra sẽ phân tích cú pháp các registry mà không import chúng hay thực thi mã migration.

Một guardian phiên bản cũ hơn vẫn so sánh toàn bộ registry theo từng byte. CLI của bản ứng viên (candidate) sẽ giải thích giới hạn này trước khi thực hiện drain bất kỳ thành phần nào. Hãy sử dụng [quy trình chuyển đổi guardian hiện có](#updating-the-guardian) để cài đặt một guardian có `migrationChecksumMetadata: 1`, đồng thời giữ nguyên backend đã chọn, execution owner và các tiến trình ứng dụng. Sau đó lặp lại `backend upgrade --check` và quá trình chuyển đổi backend đã được rà soát. Thao tác này không yêu cầu thay thế owner; các thay đổi năng lực owner khác vẫn là một thao tác bảo trì riêng biệt.

Không có hàng nào trong lịch sử migration bị viết lại hoặc tiếp nhận bởi bước kiểm tra tương thích này. Các checksum null trong lịch sử vẫn giữ trạng thái không xác định (unknown), bao gồm cả thời gian thực thi ban đầu của chúng. Việc rollback về một registry cũ hơn có thể loại bỏ các khai báo checksum, nhưng không bao giờ xóa các checksum đã được ghi nhận khỏi cơ sở dữ liệu. Runtime cũ hơn đó có thể không xác minh được các khai báo này; nó không được phép bị báo cáo như một bằng chứng toàn vẹn mới. Các thay đổi về SQL/schema vẫn yêu cầu schema plan riêng ở bên dưới.

## Mở rộng schema tương thích {#compatible-schema-expansion}

Thay đổi schema và thay thế backend là hai thao tác tách biệt. `omnitron backend schema prepare` đọc cơ sở dữ liệu của master đang chạy và lưu một plan riêng tư; `omnitron backend schema apply` áp dụng hoặc tiếp tục plan đó dưới cùng khóa tư vấn (advisory lock) Kysera như các migration Omnitron thông thường.

Nếu launcher đang hoạt động có từ trước khi có các lệnh này, hãy gọi trực tiếp bản ứng viên đã được xác minh: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Việc chỉ cài đặt một artifact không tự động chọn nó hoặc cập nhật launcher đang chạy. Sau khi kích hoạt backend thành công, launcher ổn định sẽ sử dụng bản phát hành đã chọn.

Trước khi chuẩn bị (prepare), hãy kích hoạt một cầu nối tương thích (compatibility bridge) hỗ trợ giao thức mở rộng schema phiên bản 1 trong khi vẫn giữ nguyên migration registry hiện có. Đối với các dịch vụ độc lập, hãy cập nhật guardian lên một bản phát hành hiểu được schema plan. Cả hai bước đều giữ nguyên execution owner và các tiến trình ứng dụng. Một backend cũ không có giao thức tương thích sẽ bị từ chối.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Quá trình chuẩn bị cài đặt bản ứng viên đã được niêm phong (sealed candidate) mà không chọn hay chạy nó làm backend. Từ Omnitron 0.4.13, quá trình này sử dụng cùng cơ chế rà soát quyền sở hữu mới nhất như bàn giao backend: một bản sao lưu đã biết thuộc sở hữu cục bộ có thể tiếp tục chạy trong khi cơ sở dữ liệu được kiểm tra. Bước rà soát này không hủy bản sao lưu cũng không chứng nhận khả năng khôi phục. Việc áp dụng schema vẫn yêu cầu một chứng chỉ khôi phục nhàn rỗi (idle recovery certificate) hiện hành; riêng bước chuẩn bị không cấp quyền thực thi bất kỳ DDL nào. Plan xác định cả hai mã băm runtime đầy đủ, thực thể (instance), danh tính cơ sở dữ liệu PostgreSQL và schema thực tế, các phần thân migration không đổi, registry theo đúng thứ tự, các checksum mới chính xác, lịch sử hiện tại và owner được giữ lại. Plan không chứa mật khẩu cơ sở dữ liệu. Chỉ những migration được khai báo tường minh là phần mở rộng tương thích ngược trong chính sách đã rà soát của bản ứng viên mới đủ điều kiện. Chỉ riêng tên tệp mới là chưa đủ. Chính sách 0.4.13 đã công bố bao gồm kết quả biên nhận sao chép (replication receipt outcomes), lịch sử chỉ số (metric history), cluster lease và các bản ghi tiếp nhận pipeline có thể null (nullable pipeline admission records). Mỗi bản ứng viên khai báo các phần mở rộng được hỗ trợ trong `schema-expansion-policy.ts`. Việc rollback runtime vẫn giữ lại các cột bổ sung và dữ liệu của chúng. Nó không được phép chạy một down migration mang tính phá hủy để xóa các yêu cầu đã rà soát hoặc lịch sử khôi phục. Hãy kiểm định (qualify) runtime rollback được giữ lại đối với schema đã mở rộng và phép chiếu DTO công khai của nó.

Bước áp dụng (apply) xác minh lại thực thể đang chạy và lựa chọn hiện tại. Nó công bố bền vững biên nhận tương thích chính xác **trước khi** thực thi DDL, sau đó kiểm tra lại lịch sử trên kết nối đang giữ khóa của Kysera. Thời gian chờ lấy khóa cơ sở dữ liệu được giới hạn 5 giây cho mỗi khóa và từng câu lệnh riêng lẻ được giới hạn 60 giây; một cơ sở dữ liệu bị chặn sẽ trả về lỗi, chứ không chờ đợi schema vô thời hạn. Sự gián đoạn của coordinator có thể để lại một plan đã được phê duyệt: hãy chạy lại đúng lệnh `apply` đó. Các phần bổ sung đã commit được nhận diện thông qua checksum đã ghi nhận và sẽ không bị chạy lại. Những thay đổi lịch sử không liên quan, sai lệch (drift), thiếu định nghĩa hoặc khác cơ sở dữ liệu sẽ làm dừng thao tác.

Nhật ký daemon (daemon journal) hiện lưu các checksum nội dung mới thông qua cột checksum có thể null của Kysera. Các tên, dấu thời gian hiện có và các checksum cũ không xác định vẫn giữ nguyên; điều này không chứng thực hồi tố cho mã nguồn cũ. Việc kiểm tra chỉ đọc không bao giờ tự tạo cột này. Trong quá trình thiết lập migration, Kysera sẽ thêm cột đó trong khi đang giữ khóa hiện có của nó. Nhật ký đã triển khai và danh tính khóa vẫn được giữ nguyên.

Một runtime tương thích chỉ chấp nhận lịch sử migration trong tương lai khi một biên nhận riêng tư khớp với artifact bất biến của chính nó, các phần thân migration gốc, danh tính cơ sở dữ liệu và mọi checksum tương lai được quan sát thấy. Cơ chế này cũng hỗ trợ khởi động lại nguội (cold restart) sau khi một migration đã commit nhưng coordinator bị dừng đột ngột trước khi đánh dấu plan hoàn tất. Các hàng tương lai không xác định hoặc không có checksum sẽ bị từ chối. Một runtime tương thích không thể rollback các migration mà nó không sở hữu.

Trong các bản dựng có chứa `d52ccdde`, cảnh báo **Linux storage degraded** bổ sung
PostgreSQL migration `018_host_storage_alert` trên master và migration
`002_host_storage_alert` trên các node SQLite. Trước khi mở rộng, hãy chạy một backend tương thích
có khả năng phân biệt các cảnh báo được tạo cục bộ với các sự kiện nhận từ
một node đã xác thực. Omnitron xác minh trình ghi (writer) được giữ lại và phần
thân migration chính xác. Một sự kiện trước đó không thể xác định được nguồn gốc sẽ vẫn nằm trong
lịch sử ở trạng thái chưa xác minh (unverified). Master gắn kết schema mới với cả hai runtime đã niêm phong
trong biên nhận cục bộ của nó. Một node SQLite áp dụng migration của mình khi khởi động và có thể
quay lại backend tương thích đó với lịch sử cục bộ vẫn nguyên vẹn.
[Chẩn đoán lưu trữ máy chủ](./diagnostics.md#host-storage-health)

Để quay lại cầu nối được giữ lại, hãy sử dụng `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Schema vẫn giữ nguyên trạng thái đã mở rộng. Cả nâng cấp lẫn rollback đều xác thực lại plan đã áp dụng và cơ sở dữ liệu; `--schema-plan` không phải là một tùy chọn ghi đè tương thích chung. Hãy giữ lại plan, biên nhận, chỉ mục biên nhận và cả hai bản phát hành đã niêm phong miễn là vẫn cần khả năng rollback.

Từ Omnitron 0.4.13, một thực thể được quản lý đang dừng có thể chọn một runtime đã cài đặt bằng chính bằng chứng đã áp dụng đó:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Cơ sở dữ liệu được kiểm tra thông qua môi trường quản lý riêng tư. Tệp nhị phân rollback ban đầu vẫn được ghim cố định; một bản ứng viên đã sửa lỗi phải giữ nguyên toàn bộ cây migration của master và node ở đích. Phê duyệt đã công bố, danh tính cơ sở dữ liệu, thứ tự registry, các checksum và lịch sử đều được xác thực lại. Quá trình kiểm tra sử dụng các phiên PostgreSQL chỉ đọc. Không có DDL hay phê duyệt mới nào được ngầm thực hiện. Yêu cầu dừng dịch vụ thông thường và bước rà soát hạ tầng vẫn được áp dụng. Các định dạng lưu trữ bền vững khác, chẳng hạn như một bản sao lưu không xác định đã rà soát, có thể tự động ngăn cản một backend cũ hơn ngay cả khi SQL schema của nó tương thích.

Sau một lần rollback ở cấp ứng dụng, schema bổ sung có thể đã được commit sẵn.
Đối với một bản ứng viên đã sửa lỗi có **các định nghĩa migration giống hệt nhau**, hãy chuẩn bị một
gắn kết (binding) mới từ plan đã áp dụng được giữ lại:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Quá trình chuẩn bị xác minh các runtime đã niêm phong ban đầu, danh tính cơ sở dữ liệu, thứ tự
registry, phần thân migration, các checksum và toàn bộ lịch sử thực thi. Nó giữ nguyên
mốc cơ sở (baseline) ban đầu; các checksum cũ không xác định vẫn giữ trạng thái không xác định. Việc áp dụng gắn kết mới
sẽ lấy cùng khóa migration đó và không thực hiện DDL khi phần mở rộng đã rà soát
đã hoàn tất trước đó. Một plan chưa hoàn thành phải được tiếp tục trước; một migration mới,
lịch sử bị thay đổi hoặc runtime rollback lạ sẽ bị từ chối. Plan gốc
và biên nhận ban đầu vẫn sẵn có để kiểm toán (audit) và rollback.

Quy trình này hiện chỉ bao phủ các phần mở rộng PostgreSQL trên master. Các chuyển đổi SQLite trên node cục bộ, thay đổi schema mang tính phá hủy, thay đổi thứ tự và chỉnh sửa phần thân các migration đã triển khai cần một đợt triển khai riêng. Không có endpoint Console công khai nào có thể thực thi schema plan hoặc các artifact cục bộ.

## Cập nhật guardian {#updating-the-guardian}

`omnitron backend guardian` quản lý guardian độc lập với lựa chọn backend và execution owner. Đối với các user service được hỗ trợ và các Linux system service thuộc quyền root đủ điều kiện, `omnitron backend guardian prepare` lưu một kế hoạch và `omnitron backend guardian apply` áp dụng hoặc tiếp tục kế hoạch đó:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Truyền thư mục gốc của runtime đã niêm phong (sealed runtime root) cho `guardian prepare`, không truyền thư mục con `packages/0/dist` của nó. Thư mục đã biên dịch đó là đầu vào cho `backend upgrade`; trình cài đặt guardian tự phân giải các tệp của riêng mình từ runtime manifest. Việc rollback đã được rà soát sẽ sử dụng artifact đã ghi nhận của từng vai trò khi các bản phát hành này khác nhau.

Sử dụng một management runtime có cung cấp `--check`. Tùy chọn này đọc kế hoạch đã chuẩn bị và kiểm tra lại backend đã chọn, owner, danh mục thành phần (inventory), các tác vụ đang chờ, native unit và ranh giới dừng trên Linux mà không bắt đầu quá trình chuyển đổi. Hãy kiểm tra `phase: prepared` và `checked: true` trước khi phê duyệt. Một kế hoạch đã hoàn tất sẽ trả về biên nhận trước đó với `checked: false`, đây không phải là một lần kiểm tra mức độ sẵn sàng mới. Bước apply sẽ thực hiện lại các kiểm tra này dưới quyền thuê cài đặt (installation lease).

Sau khi rà soát các bằng chứng hiện tại, hãy áp dụng riêng kế hoạch đó.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Nếu trình khởi chạy (launcher) đã cài đặt có từ trước các lệnh này, hãy gọi trực tiếp tệp thực thi `node` của bản ứng viên và `packages/0/dist/cli/omnitron.js`. Bước chuẩn bị sẽ xác minh và cài đặt management runtime đã niêm phong, ghi nhận tệp unit đang được nạp cùng các danh tính owner/ứng dụng hiện tại, và lưu một kế hoạch riêng tư. Bước này không dừng các dịch vụ. Bản ghi chứa cấu hình giám sát và unit gốc để phục vụ khôi phục; không công khai nội dung của nó.

Backend đang phục vụ cung cấp đường dẫn socket công khai của nó thông qua dịch vụ điều khiển riêng tư đã được xác thực. Việc đọc cấu hình này không yêu cầu chứng chỉ khôi phục. Với `backupHandoffProtocol: 1`, kế hoạch cũng ghi nhận chính xác các lượt sao lưu thuộc quyền sở hữu cục bộ mà quá trình chuyển đổi có thể hủy. Bước chuẩn bị và `--check` chỉ kiểm tra các tác vụ này. Các tác vụ khôi phục (restore), tác vụ có kết quả chưa xác định và các tác vụ chưa được xác nhận quyền sở hữu cục bộ vẫn là yếu tố chặn.

Bước apply truyền các tham chiếu đã được rà soát cho quy trình bàn giao backend thông thường. Trước khi chuẩn bị, và một lần nữa đối chiếu với checkpoint đã đóng băng trước khi cho guardian cũ ngừng hoạt động, quá trình chuyển đổi sẽ xác thực lại artifact backend đã chọn và hợp đồng tiếp nhận (adoption contract). Một lượt thực thi đã hoàn tất sẽ chỉ được ghi nhận mà không chạy lại; một lượt đang hoạt động mới hoặc đã thay đổi sẽ đòi hỏi một kế hoạch mới. Sau khi rút hết (drain) các bản sao lưu đã được phê duyệt, backend lấy checkpoint nghiêm ngặt và ghi nhận ý định kích hoạt (activation intent). Chỉ khi đó Omnitron mới dừng native OS job của guardian, thay thế unit và cấu hình riêng tư của nó, rồi khởi động guardian mới. Bản phát hành backend hiện có được khôi phục với một controller epoch mới. Các tiến trình owner và ứng dụng vẫn giữ nguyên trong job riêng của chúng. Các yêu cầu từ CLI và Console tạm dừng trong khi quyền điều khiển backend được khôi phục.

Nếu phản hồi của bước chuẩn bị bị mất, kế hoạch vẫn ở trạng thái `preparing` với một `prepareBinding` SHA-256 được lưu bền vững để ghim ID kế hoạch, mã băm runtime, PID, phiên bản lựa chọn (selection revision), quyền cấp từ controller (controller grant) và các digest cấu hình (sẽ bị xóa khi hủy bỏ). Việc tiếp tục cùng kế hoạch đó phải quan sát thấy controller ticket gốc và binding khớp với nó; hệ thống không bao giờ lặp lại một bước chuẩn bị chưa được xác nhận hay suy đoán thành công từ một phản hồi bị thiếu.

Một pool có thể tái tạo (recycle) một worker trong khi kế hoạch đang chờ rà soát. Nếu bước kiểm tra chỉ đọc từ chối một danh mục thành phần đã thay đổi trước khi cho ngừng hoạt động, hãy chuẩn bị một kế hoạch mới và rà soát PID cùng bằng chứng danh mục thành phần mới của nó. Hãy giữ lại biên nhận cũ. Một thay đổi xảy ra sau khi quá trình chuyển đổi đã bắt đầu đòi hỏi phải kiểm tra pha gốc và checkpoint của nó.

Kế hoạch có thể được tiếp tục: hãy chạy lại chính lệnh `apply` đó sau khi điều phối viên (coordinator) bị gián đoạn. Lệnh này sẽ từ chối các unit đã thay đổi, owner khác, danh mục ứng dụng đã thay đổi hoặc một lần kích hoạt xung đột. Một kế hoạch đã hoàn tất sẽ trả về biên nhận gốc mà không khởi động thêm tiến trình nào khác; hãy dùng `omnitron backend status` để xem trạng thái hiện tại. Để quay lại guardian trước đó, hãy chuẩn bị một kế hoạch mới cho runtime đã niêm phong được giữ lại của nó. Không có migration cơ sở dữ liệu nào được thực hiện, và các bước kiểm tra tính tương thích của backend ứng viên vẫn có hiệu lực.

Việc thay thế guardian hỗ trợ các user service launchd/systemd và các Linux system service thuộc quyền root có unit đã được nạp và có thể dừng độc lập. Đối với phạm vi hệ thống, bước chuẩn bị kiểm tra unit đã cài đặt, tệp thực thi của nó, cơ chế lan truyền lệnh dừng (stop propagation), các hook và drop-in. Bước apply kiểm tra lại các thuộc tính này và giữ nguyên tài khoản, môi trường và thư mục làm việc của unit. Hãy chuẩn bị và rà soát một kế hoạch guardian riêng cho các bản cài đặt có từ trước cơ chế bàn giao fleet được rào chắn (fenced fleet handoff). Việc cập nhật runtime của execution owner vẫn yêu cầu một cửa sổ bảo trì ứng dụng.

Trên Linux, toàn bộ cgroup của guardian chỉ được phép chứa guardian và backend đã ghi nhận, không có tiến trình con nào đang hoạt động bên trong. Khi từ chối, hệ thống báo cáo nhóm tương đối và các PID kỳ vọng/quan sát được tách biệt khỏi trạng thái nhóm bị đóng băng hoặc mơ hồ. Một lần kiểm tra sức khỏe (health inspection) có thể khởi tạo ngắn hạn một tiến trình khác trong nhóm gốc. Trong quá trình chuẩn bị, Omnitron có thể đợi tối đa 1,5 giây giữa các lần kiểm tra đầy đủ khi cả hai tiến trình gốc đều hiện diện. Nó xác minh cùng vòng đời tiến trình (process lifetime) và chỉ chấp nhận kế hoạch sau khi tiến trình phụ kia rời đi. Nếu việc từ chối vẫn tiếp diễn, hãy kiểm tra các PID được báo cáo. Một tiến trình bị thiếu, một tiến trình con đang chiếm dụng hoặc trạng thái nhóm mơ hồ sẽ làm kiểm tra thất bại. Bước rà soát và apply kiểm tra phạm vi hiện tại ngay lập tức, bao gồm cả lần kiểm tra trước khi dừng unit.

Kernel định nghĩa `cgroup.procs` là một tập tiến trình không có thứ tự và có thể lặp lại một PID trong quá trình đọc. Trình đọc sẽ chuẩn hóa thứ tự và các mục lặp lại trong khi vẫn duy trì việc từ chối nghiêm ngặt đối với các tiến trình thừa hoặc thiếu. Vòng đời tiến trình, danh tính tệp thực thi và tư cách thành viên cgroup được kiểm tra độc lập hai lần; việc chuẩn hóa không bỏ qua các bước kiểm tra đó. Xem [giao diện cgroup v2 của Linux](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Trình giám sát checkpoint khôi phục sẽ thử lại một snapshot đang bận một lần sau 250 ms. Điều này tránh việc lấy mẫu lặp đi lặp lại một đợt rút metrics ngắn tại cùng một pha của chu kỳ năm giây dùng chung. Một owner đang bận không bao giờ được chứng nhận: controller generation, các tác vụ đang xử lý (in-flight) và phiên bản quyền sở hữu (ownership revision) vẫn phải khớp nhau. Trạng thái bận kéo dài sẽ giữ nguyên ở mức `pending`, và việc dừng trình giám sát sẽ hủy lần thử lại đã lên lịch.

## Ranh giới tắt owner {#owner-shutdown-boundaries}

Cập nhật owner là một tác vụ bảo trì tách biệt với bàn giao backend. Hãy rút hết các ứng dụng thông qua dịch vụ điều khiển riêng tư của owner, xác minh các PID của chúng đã thoát, yêu cầu tắt owner một cách êm đẹp (graceful shutdown), và đợi biên nhận sạch bền vững (durable clean receipt) của nó trước khi gỡ nạp (unload) hoặc thay thế dịch vụ gốc (native service). Quá thời gian chờ (timeout) được coi là chuyển đổi thất bại; không khởi động owner thứ hai hay tiếp tục sang host kế tiếp.

Các unit owner systemd mới sử dụng `SendSIGKILL=no` trong khi vẫn giữ cgroup của chúng và `Restart=no`. Việc quá thời gian chờ khi dừng sẽ để lại các tiến trình chưa được giải quyết cho bước khôi phục tường minh; nó không cho phép buộc dừng (forced kill). Các unit đã cài đặt trước đó vẫn giữ nguyên cấu hình cũ cho đến khi có một bản cập nhật unit đã được rà soát. launchd vẫn giữ thời gian chờ hữu hạn của hệ điều hành: hãy hoàn tất việc tắt êm đẹp qua kênh riêng tư trước khi gỡ nạp job của nó, thay vì đặt thời gian chờ tắt hệ thống vô hạn.

Owner ghi log các giai đoạn tắt (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Lỗi khi dừng ứng dụng không làm bỏ qua nỗ lực chấm dứt trình quản lý tiến trình (process-manager) cuối cùng. Bất kỳ bước dừng ứng dụng, rút trình quản lý, chấm dứt tiến trình hoặc lưu trữ bền vững nào thất bại đều ngăn không cho tạo biên nhận sạch; các lệnh gọi tắt lặp lại sẽ giữ nguyên kết quả thất bại đó. Vòng đời PID gốc và các nhóm tiến trình trống vẫn phải được xác minh độc lập. Lệnh `stopAll` công khai của ứng dụng vẫn giữ cho trình quản lý có thể sử dụng được; chỉ owner/lifecycle mới thực hiện việc tắt kết thúc của nó. Hãy giữ lại biên nhận không sạch (unclean receipt) và nhật ký gốc (native journal). Việc khôi phục đòi hỏi bằng chứng về vòng đời owner đã ghi nhận, danh mục ứng dụng đã dừng và các nhóm tiến trình hệ điều hành trống; chỉ thay đổi một biên nhận không bao giờ là bằng chứng. Hãy giữ lại bằng chứng đó và biên nhận gốc khi ghi nhận một lần đối soát tường minh (explicit reconciliation).

Cơ chế đối soát sự cố tường minh hỗ trợ launchd trên macOS và các systemd system service trên Linux. CLI sẽ niêm phong quan sát gốc (native observation) trước khi thực hiện rút tiến trình được phê duyệt riêng, sau đó xác minh lại trước khi cấp xác nhận dùng một lần (one-use acknowledgment). Bước chuẩn bị yêu cầu tất cả danh tính owner trước đó đã được ghi nhận phải được chứng minh là không còn tồn tại và không có socket owner nào đang hoạt động. Một backend/guardian còn sống cùng socket của nó vẫn nằm trong danh mục đã niêm phong; chúng không ngăn cản việc chuẩn bị một kế hoạch có thể rà soát. Chúng phải được dừng lại, cùng với tất cả các tiến trình ứng dụng và socket đã ghi nhận, trước khi cấp xác nhận. Bước chuẩn bị không bao giờ cho phép rút tiến trình hay khởi động một owner mới. Owner thay thế kiểm tra cùng bằng chứng đó dưới một khóa kernel kế thừa descriptor (`lockf` trên macOS, `flock` trên Linux). Khi helper thoát, khóa vẫn được Node nắm giữ; khi tiến trình chết, khóa sẽ tự giải phóng mà không cần xóa tệp khóa cũ. Biên nhận không sạch ban đầu vẫn được giữ nguyên vẹn, và một bản ghi tiêu thụ bền vững (durable consumption record) sẽ ngăn chặn việc phát lại (replay) khi quá trình công bố xác nhận bị gián đoạn.

Bằng chứng trên macOS gắn kết launchd domain và boot-session UUID, danh tính khởi tạo PID (PID birth identities), các tiến trình con quan sát được, các nhóm tiến trình được giữ lại và các Unix socket trong thư mục thực thi. Nó bao gồm cả các worker không phải Node. Các hàng rào (fence) cấp host và vòng đời tiến trình dùng chung `kern.bootsessionuuid` ổn định; chuỗi văn bản `kern.boottime` cũ bị thay đổi không bao giờ là bằng chứng của một lần khởi động lại. Một biên nhận cũ chưa sạch (dirty legacy receipt) được giữ lại và chỉ có thể gắn với UUID hiện tại thông qua đối soát niêm phong tường minh. Các biên nhận tắt sạch cũ vẫn hợp lệ cho quá trình khởi động thông thường; việc tổng hợp log giữ lại các live legacy writer không thể so sánh trực tiếp. Thời điểm khởi tạo tiến trình được thu thập theo UTC thông qua một hợp đồng danh tính dùng chung cho khôi phục log, bằng chứng owner gốc và điều phối rollout. Một danh tính theo giờ địa phương cũ vẫn mang tính mơ hồ khi PID của nó còn sống; việc thay đổi múi giờ của bên quan sát không thể chứng minh tiến trình đã chết hay gỡ bỏ một hàng rào cập nhật. Các kế hoạch khôi phục macOS mới sử dụng protocol 2, nên các công cụ khôi phục cũ hơn sẽ từ chối chúng thay vì hiểu sai danh tính UTC. Hãy dùng công cụ khôi phục và owner hiện tại cho kế hoạch như vậy; một owner cũ đòi hỏi một quy trình khôi phục tương thích được rà soát riêng. Nhật ký rollout giữ một trường thời điểm khởi tạo cũ mang giá trị null bên cạnh vòng đời chuẩn tắc (canonical lifetime) để các backend cũ giữ lại một cách thận trọng các writer đang sống trong quá trình rollback. Khác với cgroup trên Linux, các nhóm tiến trình không thể phát hiện một tiến trình chưa được ghi nhận đã tách ra và đổi tiến trình cha (reparent) trước khi quan sát. Hãy cung cấp đầy đủ nhóm tiến trình đã ghi nhận và kiểm toán độc lập quá trình rút; các quan sát gốc không đầy đủ sẽ làm từ chối khôi phục. Quy trình khôi phục không bao giờ gửi tín hiệu tới các tiến trình hay tiếp quản handle của chúng. Xem [quy trình khôi phục qua CLI](./cli.md#recover-after-an-execution-owner-crash).

## Thay đổi định tuyến log của owner {#changing-owner-log-routing}

Một launchd unit do Omnitron hiện tại tạo ra sẽ giữ lại stdout có cấu trúc cùng với stderr; systemd sử dụng nhật ký gốc (native journal). Xem [nhật ký của owner và supervisor](./observability.md#owner-and-supervisor-journals) để biết các đường dẫn và ranh giới lưu giữ. Các launchd unit được tạo trước đây có thể vẫn chứa `StandardOutPath=/dev/null`.

Đối với chỉnh sửa chỉ liên quan đến ghi log, hãy giữ nguyên chính xác owner runtime, tệp thực thi Node, các tham số, môi trường và chính sách khởi động lại. Sao lưu unit đã cài đặt và chỉ thay đổi đích stdout của nó. Chuẩn bị sẵn rollback trước khi gỡ nạp job: chỉ thay đổi tệp plist trên đĩa không thể sửa được stdout của owner đang chạy. Dừng backend và owner một cách êm đẹp, xác minh biên nhận tắt owner sạch, nạp lại job đã chỉnh sửa, sau đó khôi phục backend và đúng danh mục ứng dụng đó. Xác nhận các bản ghi JSON mới và stderr đã tới được đích. Nếu khởi động hoặc sức khỏe ứng dụng thất bại, hãy dừng êm đẹp các job ứng viên và nạp lại unit đã lưu với cùng runtime đã ghim. Giữ nguyên cơ sở dữ liệu và dữ liệu thử nghiệm; không khôi phục một bản snapshot cơ sở dữ liệu cũ đè lên các lượt ghi mới. Một lần tắt owner không chắc chắn đòi hỏi phải đối soát, không tự động khởi động owner thứ hai.

## Các RPC client dài hạn {#long-lived-rpc-clients}

Backend cũng kết nối lại với execution owner thường trú sau khi private socket bị ngắt. Mỗi kết nối kiểm tra lại quyền sở hữu và quyền truy cập của socket, sau đó xác minh danh tính của owner trước khi gửi các con trỏ sự kiện được giữ lại, xác nhận (acknowledgment) hoặc các mutation. Một owner khác không bao giờ được tiếp nhận tự động. Việc polling quan sát sử dụng kênh truyền riêng với thời hạn yêu cầu 4 giây; một yêu cầu giám sát chậm không thể làm tích tụ các lần poll bị bỏ dở hoặc làm gián đoạn một thao tác ứng dụng chạy lâu. Lỗi xác nhận phát sinh một chẩn đoán riêng biệt với lỗi quan sát. Cả hai đều được giải quyết sau khi thao tác tương ứng thành công.

Các yêu cầu quan sát đồng thời dùng chung một thao tác đang chờ xử lý. Việc kích hoạt phát lại (replay) sẽ chờ thao tác đó hoàn tất, bao gồm cả việc lưu trữ bền vững và xác nhận, thay vì trả về sớm chỉ vì một lần poll định kỳ đang chạy. Thao tác ghi hoặc xác nhận thất bại vẫn để lại các bản ghi trong journal của owner và làm phát sinh chẩn đoán phân phối; chỉ riêng việc hoàn tất quan sát không phải là bằng chứng cho việc phân phối bền vững.

Các client được trả về bởi `createDaemonClient()` và fleet TCP client sẽ kết nối lại ở lần gọi tiếp theo sau khi backend ngắt kết nối. Các service handle lấy được từ `client.service(name)` vẫn sử dụng được: mỗi lần gọi sẽ phân giải service theo kết nối hiện tại. Netron vẫn đảm nhiệm việc khám phá, tuần tự hóa (serialization), thuộc tính từ xa và truyền tải luồng (stream transport).

Các lệnh gọi `Netron.connect(address)` lặp lại hoặc đồng thời dùng chung một peer bền vững trên instance đó. Một lần thay thế tường minh sẽ hủy bỏ lịch kết nối lại đã lỗi thời. Các principal tách biệt hoặc các kết nối thuộc quyền sở hữu độc lập yêu cầu các instance Netron riêng biệt với các ID duy nhất.

Các quá trình bắt tay (handshake) trên kênh truyền nhị phân có thời gian sống giới hạn. Ngắt kết nối sẽ từ chối ngay một kết nối chưa hoàn tất; dừng Netron sẽ hủy các handshake đang chờ và bộ đếm thời gian kết nối lại. Một tín hiệu ngắt kết nối đến muộn từ kết nối trước đó không thể xóa một peer thay thế có cùng danh tính.

Một lời gọi đã được gửi đi khi kết nối gặp sự cố sẽ bị từ chối ngay lập tức với `TransportLostError`, bao gồm cả `pendingPacketId` của nó. Đây là trạng thái kết quả không xác định, không phải hết thời gian chờ yêu cầu (request timeout). **Nó không bao giờ được tự động phát lại:** việc thiếu phản hồi không chứng minh rằng một mutation chưa được commit. Hãy kiểm tra ID thao tác hoặc trạng thái hiện tại trước khi quyết định có gửi lại hay không. Các luồng trực tiếp (live stream) và tham chiếu thuộc quyền sở hữu của kết nối cũ phải được consumer mở lại.

Trong quá trình bàn giao có trật tự, các yêu cầu và tác vụ mới sẽ nhận được từ chối `SHUTTING_DOWN` tường minh trong khi các công việc đã tiếp nhận được xử lý nốt (drain). Ngắt kết nối cưỡng bức vẫn có thể khiến phản hồi không khả dụng. Việc phân phối log và metric đã lưu trữ bền vững là một giao thức riêng: các journal/outbox giữ lại ID gốc cho đến khi commit cơ sở dữ liệu được xác nhận, nhờ đó các xác nhận bị mất có thể được phát lại một cách an toàn. Xem [thu thập, lưu trữ bền vững và phát lại](./observability.md#capture-persistence-and-replay). Các lệnh gọi RPC thông thường, luồng trực tiếp và trình xử lý sự kiện tùy ý không có được khả năng phân phối bền vững từ việc kết nối lại kênh truyền.

Hãy cập nhật các consumer chạy dài hạn lên client này trước khi dựa vào cơ chế thay thế backend. Việc cập nhật backend không thể thay thế mã client đã được nạp trong một tiến trình khác; các consumer cũ giữ một raw service proxy cần được khởi động lại có kiểm soát riêng với dependency đã cập nhật. Hãy ghim phiên bản dependency đó độc lập với backend, đặc biệt đối với các ứng dụng có đăng ký kiểm tra tính toàn vẹn lúc thực thi (runtime integrity check).

## Các probe socket ngắn hạn {#short-lived-socket-probes}

Titan PM kiểm tra các tệp Unix socket cũ trước khi cân nhắc việc xóa. Một kết nối đang hoạt động được giữ mở cho đến khi nhận được lời chào đầu tiên từ server, EOF hoặc giới hạn thời gian 250 ms; chỉ lỗi `ECONNREFUSED` tường minh trên một đường dẫn cũ không có chủ sở hữu mới cho phép xóa. Điều này tránh việc đóng kết nối ngay lập tức trước khi một ứng dụng được giữ lại gửi lời chào của nó trong quá trình khởi động backend.

Netron cũng hủy lời chào chưa kịp gửi khi kết nối đóng lại và theo dõi kết quả ghi. Một lần đóng kết nối trước khi bắt tay như dự kiến là một sự kiện debug; lỗi ghi trên một kết nối đang mở là một lỗi kèm `connectionId`, transport và `phase: handshake`. Không được chặn toàn bộ lỗi ghi kênh truyền: một RPC ứng dụng bị lỗi đòi hỏi phải có đánh giá phân phối riêng.

## Thao tác bị gián đoạn {#interrupted-operation}

Hãy kiểm tra lỗi của lệnh ban đầu và thư mục thực thi riêng tư trước khi thực hiện hành động. Không bao giờ in ra hoặc công khai nội dung checkpoint: chúng chứa cấu hình đã được phân giải và các biến môi trường.

| Trạng thái | Hành động |
| --- | --- |
| Cần xem trạng thái chỉ đọc khi RPC công khai bị sập | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` báo cáo giai đoạn (phase), `previousAdoptionChecked` và `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` hoặc `unconfirmed`) mà không làm thay đổi trạng thái |
| Đã chuẩn bị, backend ban đầu chưa rút lui | `omnitron backend abort /absolute/private/handoff-ID.json` tiếp tục chạy lại backend đó |
| Backend đã rút lui hoặc bản ứng viên thất bại; không có backend nào còn sống | `omnitron backend recover /absolute/private/handoff-ID.json` khôi phục artifact trước đó với một epoch mới |
| Tiến trình kế nhiệm đã sẵn sàng, nhưng việc công bố lựa chọn bị gián đoạn | `backend recover` xác thực artifact, owner, epoch và danh mục (inventory) của nó, sau đó xác nhận tiến trình đang tồn tại đó |
| Trạng thái giữ `prepared` của người dùng macOS được quản lý sau khi nguồn khôi phục đã công bố `ready` và thoát | `omnitron --json backend recover --certified-source --check`, sau đó dùng `--review <sha256>` để lưu trữ bản giữ chưa được xác nhận và cấp phép tiếp tục cùng bản phát hành |
| Dấu hiệu (marker) backend thuộc về một tiến trình sống không liên quan hoặc thuộc về backend đang hoạt động ban đầu | Quá trình khôi phục từ chối tiếp quản; hãy kiểm tra nó hoặc hủy bỏ một quá trình chuẩn bị chưa rút lui |
| Owner đã chết, danh mục (inventory) đã thay đổi hoặc checkpoint đã cũ | Khôi phục tự động bị từ chối; hãy đối chiếu trạng thái ứng dụng thực tế trước khi lên kế hoạch bảo trì |
| Trạng thái commit của journal không chắc chắn | Quá trình khôi phục đọc durable grant trước khi chuẩn bị một epoch khác |

Các checkpoint khôi phục mô tả một lần thay thế cụ thể, không phải bản sao lưu được cập nhật liên tục của trạng thái dự án. Không được phát lại chúng sau khi có các thay đổi cấu hình hoặc ứng dụng không liên quan.

Đối với các bản cài đặt người dùng macOS được quản lý mà backend trước đó đã thoát trong khi owner vẫn ở trạng thái `prepared`, quá trình khôi phục nguồn đã chuẩn bị yêu cầu một guardian thay thế công bố `preparedSourceRecoveryProtocol: 1`. Việc thay thế guardian sẽ xác minh cả PID đã thoát lẫn cơ chế giám sát launchd đã dỡ bỏ (unloaded) giữa `bootout` và `bootstrap`, đồng thời ghi nhận `started` trước `bootstrap` để việc tiếp tục một bước bị gián đoạn không bao giờ phát hành các lệnh `bootout` hoặc `bootstrap` trùng lặp. Trong trạng thái giữ bền vững (durable hold), guardian chỉ hủy chính xác ticket chưa commit ban đầu và yêu cầu một ticket thay thế kèm `controllerId` đã được lưu trữ bền vững của nó thay vì thử lại một xác nhận bị mất.

Khi xác minh hạ tầng đã khôi phục trong một lần bàn giao `preparedSource`, một Docker health probe bị treo do hết thời gian chờ (`exitCode: -1`) chỉ có thể được thay thế bởi một probe đạt sau đó (`exitCode: 0`) nếu cùng container ID, `startedAt`, trạng thái running/healthy và dấu thời gian tăng nghiêm ngặt. `omnitron backend installation --recovery` tách biệt các kiểm tra môi trường khỏi các kiểm tra trình ghi (writer) và báo cáo chính xác các phân loại `stateMismatch` (`readiness`, `probe-identity`, `probe-time`, `state` hoặc `missing`). Trong quá trình tiếp tục `--certified-source`, việc xoay vòng worker pool chỉ được phép khi thành viên ứng dụng, các generation, các watch và số lượng worker khớp nhau và việc tiếp nhận hạ tầng gốc (native infrastructure adoption) được xác minh lại.

## Chẩn đoán và quyền truy cập {#diagnostics-and-access}

`omnitron status --json` bao gồm `execution`; `omnitron backend status --json` báo cáo PID/danh tính của owner, epoch của controller, giai đoạn (phase), tuổi của dữ liệu quan sát và các yếu tố chặn (blocker). Việc thiếu kết nối tới owner khiến trạng thái ứng dụng không xác định được. Backend không suy diễn rằng ứng dụng đã dừng từ lỗi kênh điều khiển. `execution.connection` báo cáo `connected`, `unavailable` hoặc `owner-changed`, dấu thời gian quan sát thành công gần nhất và một lỗi cụ thể. Một quan sát cũ hơn năm giây bị coi là không khả dụng ngay cả trước khi yêu cầu lỗi trả về. `omnitron backend status` sử dụng endpoint control-status độc lập nếu không thể đọc được danh mục ứng dụng. Console Settings → General hiển thị cùng thông tin kết nối đó và PID của guardian giám sát độc lập; thanh trạng thái của nó gắn nhãn số lượng ứng dụng được giữ lại là cũ (stale) và kiểm tra khả năng kết nối tới backend một cách độc lập.

Khi cả owner và backend đều chứa `df0cf685`, các lần poll trạng thái định kỳ và kiểm tra bàn giao sẽ trao đổi danh tính tiến trình, tình trạng sức khỏe và con trỏ sự kiện. Một yêu cầu lấy đầu ra gần đây của ứng dụng sẽ đọc phần cuối (tail) theo nhu cầu. Trong quá trình nâng cấp cuốn chiếu (rolling upgrade), một peer cũ hơn tiếp tục sử dụng toàn bộ danh mục (inventory). Lệnh `omnitron logs` thông thường vẫn đọc các bản ghi đã thu thập, bao gồm cả lịch sử được giữ lại.

Bộ đệm quan sát trực tiếp có giới hạn của owner lưu giữ 10.000 sự kiện. Đây không phải là kho lưu trữ log bền vững. Các cặp owner/backend đã cập nhật sẽ thu thập đầy đủ bản ghi ứng dụng vào một SQLite journal riêng tư, sau đó chỉ xác nhận ID và nội dung chính xác sau khi commit cơ sở dữ liệu và chiếu ra tệp (file projection). `capture: legacy-owner` xác định đường dẫn không bền vững cũ hơn, nơi các thông điệp log trực tiếp có thể bị cắt ngắn xuống còn 4.096 ký tự; việc chỉ cập nhật mỗi backend không thể khắc phục điều này. Các quan sát trực tiếp chưa được xác nhận có thể được phát lại sau khi thay thế, và tình trạng tràn bộ đệm vẫn là một chẩn đoán hiển thị rõ ràng. Hãy sử dụng [trạng thái tiếp nhận dữ liệu](./observability.md#interpreting-diagnostics) và các biên nhận sao chép (replication receipt) để đánh giá việc phân phối bền vững độc lập với bộ đệm trực tiếp.

Các vai trò người xem (viewer), vận hành viên (operator) và quản trị viên (administrator), cùng với danh tính mesh observer tường minh, đều có thể đọc trạng thái backend. Việc kích hoạt artifact yêu cầu Unix socket quản trị cục bộ. Quản trị viên HTTP không thể lấy được địa chỉ điều khiển riêng tư đó. Netron thực thi chính sách phương thức cho danh tính của bên gọi. CLI cục bộ sử dụng danh tính quản trị viên được hệ điều hành cấp quyền trên Unix socket. Console sử dụng tài khoản đã đăng nhập trên HTTP và WebSocket. Các đường dẫn artifact thực thi chỉ được chấp nhận thông qua giao diện quản trị cục bộ.

Cấu trúc liên kết (topology) ứng dụng cục bộ vẫn nằm tại owner. Các kênh truyền công khai của backend sẽ kết nối lại xuyên suốt quá trình cập nhật. Các consumer bên ngoài trực tiếp của những dịch vụ ứng dụng được công bố trên kênh truyền Netron cũ của daemon sẽ không được tự động chuyển tiếp tới owner; hãy kiểm chứng các tích hợp đó trước khi bật thực thi thường trú.

`OMNITRON_HOME=/absolute/instance` chọn một thư mục trạng thái daemon cô lập cho các bài kiểm thử hoặc cho một instance được cấu hình riêng biệt. Các container Console có tên và nhãn sở hữu riêng cho từng instance; instance mặc định vẫn giữ tên `omnitron-nginx`. Một container cũ phải chứng minh quyền sở hữu thông qua mount cấu hình của nó trước khi có thể bị thay thế hoặc dừng lại. Việc tắt một instance không bật Console không bao giờ xóa một container Console. Đường dẫn ứng dụng và hạ tầng stack không được ánh xạ lại; vẫn cần các listener và cấu hình hạ tầng riêng biệt. Không được thay đổi biến `HOME` của shell để cô lập một daemon.

## Nâng cấp một cụm backend được quản lý {#upgrade-a-fleet-of-managed-backends}

Một controller độc lập có thể phân phối và kích hoạt backend Omnitron trên tối đa 128 máy chủ Linux từ xa đã đăng ký với cơ chế giám sát systemd độc lập. Tất cả các máy chủ đích đều phải có SSH host key được ghim, execution owner khỏe mạnh và guardian công bố `kernelHandoff@1`. Controller cập nhật các máy chủ theo đúng thứ tự được yêu cầu và xác minh từng bước bàn giao trước khi liên hệ với máy chủ tiếp theo để kích hoạt. Các tiến trình ứng dụng vẫn gắn với owner hiện có của chúng.

Việc lập kế hoạch cho cụm sẽ chạy lệnh `backend upgrade --check` thông thường của phiên bản ứng viên trên từng nút. Do đó, CLI, Console và quy trình nâng cấp cục bộ sử dụng cùng một bộ hợp đồng owner, phạm vi cơ sở dữ liệu đã được chứng thực và các quy tắc tương thích migration. Một worker độc lập sẽ kiểm tra registry SQLite của nó; một controller hoặc worker đã gia nhập cụm cũng sẽ kiểm tra thêm registry PostgreSQL. Siêu dữ liệu checksum tương thích đòi hỏi một guardian có khả năng xác minh nó. Những thay đổi schema thực tế vẫn yêu cầu bước chuyển đổi cơ sở dữ liệu riêng biệt; quy trình nâng cấp cụm không áp dụng các bản migration cũng như không bỏ qua sự từ chối của guardian. Tiến trình giám sát sẽ xác thực lại danh tính của bản ứng viên và bản đang chạy khi áp dụng kế hoạch đã được xem xét.

Đối với guardian phiên bản cũ hơn, hãy thẩm định quá trình chuyển đổi của nó trên môi trường Linux gốc trước khung giờ bảo trì. Chạy fixture của kho lưu trữ trên một máy chủ gốc cô lập hoặc sử dụng quy trình **Qualify a managed backend handoff** với đầy đủ mã commit đang phục vụ, mã commit ứng viên và đúng phiên bản Node đích. Không cần xuất bản lên GitHub hay npm để thẩm định từ các nguồn cục bộ đã được xác minh. Kết quả phải xác định chính xác các artifact và vai trò runtime đang được kiểm thử; một bài kiểm thử chỉ chạy trong container không đủ điều kiện để thẩm định cơ chế giám sát dịch vụ gốc. Bài kiểm thử sẽ khởi động một ứng dụng, thay thế guardian, xác minh danh tính owner và thực hiện cập nhật cũng như rollback backend trong khi kiểm tra các yêu cầu (request) và nhật ký (log) của ứng dụng.
Kịch bản gốc đầy đủ sẽ nâng cấp guardian trước, sau đó xác minh việc thay thế và rollback backend dưới guardian đó, khả năng khôi phục sau sự cố (crash recovery), và rollback guardian khi coordinator bị gián đoạn. Kịch bản `--backend-only` riêng biệt chủ ý giữ nguyên guardian ban đầu và chỉ thẩm định thao tác có phạm vi hẹp hơn đó.

Cùng fixture gốc này cũng thẩm định việc thay thế execution owner bằng cờ `--owner-roundtrip`. Nó xác minh rằng phạm vi dấu vết đã xem xét chỉ chứa đúng ứng dụng bộ đếm (counter) riêng tư của nó và không có container nào thuộc quyền sở hữu, sau đó sử dụng thao tác dừng stack thông thường có ràng buộc digest. Thao tác tương tự hoạt động với backend cũ được giữ lại và phiên bản ứng viên; fixture này không thẩm định phần mở rộng giữ lại hạ tầng riêng biệt. Nó xác nhận owner cũ đã tắt sạch sẽ, chọn bản ứng viên thông qua CLI công khai, và khởi động lại các dịch vụ hệ điều hành kiểm thử duy nhất. Stack phải duy trì trạng thái dừng cho đến khi có lệnh khởi động tường minh. Fixture lặp lại trình tự này cho quá trình rollback, so sánh chính xác nhật ký migration hiện có, và kiểm tra để đảm bảo mọi tiến trình kiểm thử đã ghi nhận đều đã thoát. Nhật ký từ phía tạo log (producer journal) được so sánh với các dòng log SQLite bền vững xuyên suốt cả hai lần thay đổi owner: dấu thời gian và văn bản nhiều dòng phải khớp hoàn toàn, không bị mất mát hay trùng lặp. Mỗi dịch vụ owner/guardian Linux riêng tư được giới hạn ở mức 2 GiB bộ nhớ, một CPU và 128 tác vụ, bao gồm cả các tiến trình con cháu của nó.
Kịch bản này đòi hỏi phải tạm dừng ứng dụng trong một bản cài đặt thực tế; một lần bàn giao backend thành công không đồng nghĩa với việc đã thẩm định xong việc thay thế owner.

Execution owner, guardian và backend đang phục vụ có thể sử dụng ba runtime khác nhau. Hãy theo dõi độc lập từng vai trò và thẩm định đúng tổ hợp đó bằng `--initial-guardian` và `--initial-backend`; cả hai đều mặc định sử dụng artifact của owner nếu bị lược bỏ. Quá trình rollback sẽ khôi phục lại từng vai trò ban đầu. Ví dụ, từ thư mục gốc của kho lưu trữ:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Để kiểm thử một stack phát triển cùng một bản phát hành ứng dụng đã được ghim qua cùng quy trình thay thế owner, hãy thêm `--application-sdk <installed-package>` và `--application-sdk-commit <full-sha>` vào câu lệnh. Lấy mã SHA từ bản phát hành ứng dụng đã được xem xét. Trước khi tạo các dịch vụ, fixture sẽ xác minh tên gói đã cài đặt, dấu bản dựng sạch (clean build stamp) và mã commit. Kết quả sẽ ghi lại mã commit của framework ứng dụng song song với mã commit và mã băm artifact của execution owner. Điều này hỗ trợ trường hợp SDK ứng dụng được phát hành độc lập với controller.

Hãy sử dụng các artifact dùng một lần đã được niêm phong, được biên dịch dành riêng cho máy chủ đó và đúng phiên bản Node của nó. Fixture sử dụng dữ liệu ứng dụng riêng tư và các tác vụ launchd/systemd duy nhất. Trên Linux, quy trình yêu cầu quyền để tạo các dịch vụ hệ thống cô lập của mình. Quy trình thẩm định gốc trên GitHub bao gồm thay thế và rollback owner với phiên bản trước đó và phiên bản ứng viên đã chọn; một serving owner được đánh phiên bản riêng vẫn cần được kiểm tra chính xác tổ hợp vai trò trước khi kích hoạt.

Đối với một dự án cần một controller MASTER, hãy sử dụng cùng fixture này với `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Đây là một chế độ tách biệt với `--owner-roundtrip` và `--backend-only`. Tệp JSON phải thuộc quyền sở hữu hợp lệ, là tệp thông thường, có quyền 0600 và chứa các giá trị `port` và `httpPort` tường minh. Hãy chuẩn bị một cơ sở dữ liệu PostgreSQL loopback riêng biệt và truyền URL của nó qua biến `OMNITRON_DATABASE_URL`. Kịch bản xuất hàm `managedMasterScenario(context)`, sử dụng `context.createClient()` cho các dịch vụ công khai, đăng ký các PID tiến trình con bằng `context.track(...)`, và chỉ trả về `{ success: true }` sau khi tất cả các xác nhận đã đạt. Fixture chung nắm quyền quản lý vòng đời owner/guardian gốc và dọn dẹp tài nguyên; kịch bản không được khởi chạy thêm daemon ẩn danh nào khác hay chạy trùng lặp các bản migration. Các fixture cơ sở dữ liệu/kho lưu trữ bên ngoài vẫn thuộc trách nhiệm của bên gọi. Biến `DOCKER_HOST` Unix tường minh được chuyển tiếp tới runtime gốc sau khi đã xóa các bộ chọn ngữ cảnh Docker/TLS xung đột.

Các tệp unit hệ điều hành của fixture được tạo độc quyền và được theo dõi theo danh tính, nội dung và quyền truy cập. Một kế hoạch guardian đã kiểm tra chỉ cấp phép cho đúng bản thay thế chính xác của nó; quá trình dọn dẹp sẽ từ chối một tệp đã bị tráo đổi. Điều này bảo vệ các dịch vụ không liên quan ngay cả khi quá trình thiết lập hoặc chuyển đổi bị gián đoạn. Đây là các công cụ thẩm định cô lập, không phải là một lộ trình kích hoạt thay thế cho môi trường production.

Một thăm dò tính khả dụng thất bại sẽ ghi lại pha chuyển đổi, kết quả và thời lượng riêng biệt của HTTP và owner-RPC, danh tính tiến trình trả về, và độ trễ vòng lặp sự kiện (event-loop delay) của bộ quan sát. Hãy kiểm tra `availability-probe-failed` trong đầu ra của lượt chạy và tệp `probe-failures.jsonl` trong thư mục fixture được giữ lại. Ứng dụng cũng báo cáo các thao tác ghi chậm đối với bằng chứng nhật ký kỳ vọng của fixture. `availability-final` và tệp `availability-summary.json` được giữ lại vẫn lưu trữ số liệu đếm thăm dò ngay cả khi một pha sau đó bị lỗi. Coordinator bị gián đoạn sẽ lưu stdout, stderr và lỗi kết thúc của nó trong `coordinator-result.json`; ngân sách điểm kiểm tra (checkpoint) 180 giây của nó bao gồm việc xác minh toàn bộ artifact. Lỗi ở tiến trình con được báo cáo ngay lập tức thay vì thử lại như kiểm tra mức độ sẵn sàng (readiness). Các giới hạn thời gian cho thăm dò HTTP và RPC không thay đổi. Một lỗi tính khả dụng vẫn sẽ đánh trượt quá trình thẩm định ngay cả khi các bước chuyển đổi vòng đời đều thành công; việc lưu giữ toàn vẹn nhật ký là một bước kiểm tra riêng.
Hãy sử dụng [quy trình chuyển đổi guardian](#updating-the-guardian) cho lần cài đặt một lần ban đầu. Quá trình bàn giao cụm chỉ bắt đầu sau khi guardian đã hỗ trợ giao thức này. Runtime quản lý đầu tiên phải được cài đặt thông qua một lộ trình gốc đã được thẩm định riêng, thay vì yêu cầu một guardian cũ thực hiện một lượt bàn giao cụm không được hỗ trợ.

### Xuất bản lô bản dựng lên controller {#publish-the-batch-to-the-controller}

Hãy biên dịch và thẩm định cùng một mã commit Git sạch cho từng kiến trúc Linux riêng biệt và đúng phiên bản Node tương ứng trong cụm. Nhập các thư mục đã được niêm phong dưới tài khoản daemon của controller. Một quy trình phát hành (release pipeline) có thể thực hiện bước này một lần cho mỗi biến thể. Nhiều máy chủ có thể tái sử dụng cùng một bản dựng.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Danh mục riêng tư ghi lại mã commit nguồn, nền tảng đích và phiên bản Node, mã SHA-256 của runtime, mã SHA-256 của tệp lưu trữ nén và số byte. Việc nhập lặp lại cùng một bản dựng là hoàn toàn an toàn. Nếu có một runtime khác cho cùng một commit và cùng đích, cần phải giải quyết sự sai lệch bản dựng đó. Trình xuất bản có thể tiếp nhận các kiến trúc ngoại lai mà không cần thực thi tệp nhị phân Node bên trong. Chỉ trình xuất bản cục bộ mới có thể cung cấp các đường dẫn hệ thống tệp.

Nút tiếp nhận sẽ xác thực các mục trong tệp lưu trữ trước khi giải nén và khôi phục quyền truy cập của từng tệp thông thường đã xác thực trước khi kiểm tra mã băm của runtime đã niêm phong. Các bit quyền thực thi vẫn được giữ nguyên ngay cả khi dịch vụ sử dụng `umask 077`; bên tiếp nhận không làm thay đổi mask trên toàn tiến trình. Các bit chế độ đặc biệt, các mục cho phép nhóm hoặc người dùng khác ghi, các liên kết trỏ ra ngoài cấu trúc lưu trữ đã xác thực và các thay đổi quyền sở hữu đều bị từ chối. Quá trình phân phối không làm thay đổi runtime đang được chọn cũng như không khởi động một backend nào.

### Phân phối, xem xét và kích hoạt {#distribute-review-and-activate}

Đối với kịch bản triển khai thử nghiệm (canary) rồi mới đến production, hãy thay thế bằng mã commit 40 ký tự thực tế và tên các nút đã đăng ký. Khi không truyền tham số nút nào, controller sẽ chọn tất cả các nút từ xa đã đăng ký theo thứ tự tên. Controller cục bộ có quy trình bàn giao riêng.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Đối với một lô bản dựng đã được thẩm định trong một khung giờ bảo trì đã lên lịch, việc phân phối, thẩm định và kích hoạt có thể được yêu cầu chỉ từ một câu lệnh.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Với `--stage`, controller đối khớp từng runtime đang phục vụ với đúng biến thể trong danh mục, truyền tải qua kết nối SSH đã đăng ký và yêu cầu bản cài đặt tiếp nhận xác minh rồi lưu trữ nó. Quá trình chuẩn bị trước (staging) giữ nguyên lựa chọn đang hoạt động. Bỏ qua `--stage` để kiểm tra các bản dựng đã được cài đặt sẵn thông qua `omnitron backend install <runtime>`. Chỉ một nút đích bị chặn cũng đủ ngăn cản việc kích hoạt toàn bộ kế hoạch. Một kế hoạch thành công sẽ ghi lại chính xác artifact dùng để rollback, bản ứng viên, phiên bản lựa chọn hiện tại, PID của backend, owner và danh mục ứng dụng. Nó cũng gắn kết digest cấu hình hiệu lực cùng mã định danh và phiên bản chính xác của các tác vụ sao lưu. CLI và Console hiển thị các quyền hủy bỏ đó trước khi áp dụng; các bản lưu trữ sao lưu đã hoàn tất vẫn được giữ lại.

Trong Console, hãy mở **Nodes → Managed backend updates → Plan update**. Chọn một mã commit trong danh mục và chọn các máy chủ theo thứ tự canary, hoặc chọn tường minh **All registered remote nodes**. Một lựa chọn rỗng không cấp phép cho toàn bộ cụm. Bật **Stage from controller catalog** nếu cần phân phối bản dựng. Xem xét kết quả trên từng máy chủ và chọn **Apply reviewed plan**. Tham số `?rollout=<plan-id>` trên URL của Nodes và lệnh `fleet rollout status <plan-id>` cùng trỏ tới một tác vụ đã được lưu trữ bền vững. CLI và Console hiển thị trạng thái chung của cả lô và kết quả của từng máy chủ đích. Nếu bước chuẩn bị bị chặn, hãy kiểm tra máy chủ đích bị ảnh hưởng trong Console hoặc trường `data.targets[].reason` trong `omnitron --json fleet rollout status <plan-id>`. Lý do sẽ mô tả bước kiểm tra bị lỗi. Ví dụ, nếu guardian báo cáo có một tác vụ đang diễn ra, hãy kiểm tra tác vụ đó trước khi chuẩn bị một kế hoạch mới. Biên nhận ban đầu vẫn có thể truy xuất dưới mã ID của nó.

Bảng điều khiển gói mã nguồn không gian làm việc nâng cao báo cáo một tác vụ kế thừa riêng biệt.
Sau mỗi lần bàn giao thành công, controller kiểm tra mức độ sẵn sàng của ứng dụng và danh tính owner rồi tiếp tục sang máy chủ kế tiếp. Nếu quy trình nghiệm thu của bạn cũng yêu cầu mốc nhân bản (replication watermark) phải tiến lên, một giao dịch công khai phải thành công hoặc người vận hành phải kiểm tra kết quả, hãy sử dụng một kế hoạch riêng cho canary. Hoàn tất bước kiểm tra đó trước khi gửi kế hoạch thứ hai cho các máy chủ còn lại. Các phiên quản trị có thể chuẩn bị, khởi chạy và đối soát một đợt triển khai (rollout). Quyền chỉ đọc cho phép người vận hành và người xem theo dõi tiến độ. Mỗi tác vụ trên máy chủ đều kiểm tra lại thẩm quyền của quản trị viên đã khởi tạo.

Một lần xoay vòng pool khỏe mạnh có thể làm thay đổi PID hoặc digest danh mục ứng dụng sau khi thẩm định. Nếu quá trình điều phối chưa bắt đầu, hãy tạo một kế hoạch mới và xem xét các danh tính mới của nó. Giữ lại biên nhận ban đầu để phục vụ kiểm toán. Một sự từ chối do dữ liệu cũ (stale refusal) không phải là bằng chứng cho thấy quá trình kích hoạt đã diễn ra hay rollback đã chạy. Sau khi đã điều phối, hãy kiểm tra mã ID ban đầu. Theo dõi tác vụ vẫn đang chạy và đối soát kết quả chưa chắc chắn trước khi tạo một kế hoạch khác.

Cơ chế khôi phục tự động tuân theo quyền cấp controller đã được chứng thực của phiên bản kế nhiệm và bảo toàn cấu hình đã xem xét. Danh sách hủy bỏ của nó rỗng: rollback không thể hủy các bản sao lưu được bắt đầu sau lần xem xét ban đầu. Một lượt thử đang hoạt động mới phải hoàn tất trước khi rollback có thể rút cạn tải (drain). Các kế hoạch lịch sử không có sự chấp thuận sao lưu đã xem xét vẫn có thể đọc được, nhưng không thể kích hoạt; hãy chuẩn bị một kế hoạch mới cho giao thức hiện tại.

### Hoàn tác một node đã được chấp nhận {#reverse-an-accepted-node}

Hoàn tác một target khỏe mạnh đã được chấp nhận thành công bằng một plan ID mới. Chỉ định chính xác một node và sử dụng mã source commit đầy đủ trước đó của nó. Runtime được giữ lại của nó đã được cài đặt sẵn, nên hãy bỏ qua `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Kiểm tra JSON trước khi áp dụng. Xác nhận chỉ có đúng một target ở trạng thái sẵn sàng cùng danh tính owner và PID không đổi. Trường `previous` của nó phải khớp với runtime đã được chấp nhận. Trường `candidate` của nó phải khớp với mã SHA-256 đầy đủ đã lưu cho node đó trong biên nhận chuyển tiếp (forward receipt). JSON cung cấp các mã băm đầy đủ.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Nếu mức độ sẵn sàng (readiness) bị suy giảm, hãy dừng các bản cập nhật tiếp theo và kiểm tra selection, owner cũng như inventory. Hãy đối soát (reconcile) biên nhận không chắc chắn trước. Quá trình đối soát chỉ quan sát kết quả mà không hoàn tác nó. Một kế hoạch hoàn tác bị từ chối đòi hỏi một quy trình khôi phục có rào chắn (fenced recovery) được xem xét riêng.

### Theo dõi một batch hoặc khôi phục bàn giao bị gián đoạn {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Việc lập kế hoạch trả về một ID trong khi quá trình kiểm định (qualification) vẫn tiếp tục. Với `--apply`, CLI sẽ chờ kiểm định hoàn tất trước khi gửi danh tính đã được xem xét. Dùng `--json` cho tự động hóa và `--request-id <uuid>` khi bên gọi cần lập kế hoạch lũy đẳng (idempotent). Cùng một ID sẽ ràng buộc commit được yêu cầu, lựa chọn node và tùy chọn staging. Đóng client sau khi gửi vẫn giữ lại các tác vụ đã được chấp nhận trên controller.

Khi kích hoạt thất bại, controller dừng điều phối tới các node tiếp theo và ghi lại kết quả quan sát được. Trước khi điều phối, một sự từ chối sẽ giữ nguyên phiên bản đương nhiệm tại chỗ. Một target `failed` có thể mô tả runtime gốc, PID và phiên bản selection không thay đổi. Một target `rolled-back` đòi hỏi bằng chứng về việc đã kích hoạt sau đó quay trở về runtime trước đó đã được ghim. Chỉ nhìn thấy artifact trước đó không chứng minh được quá trình rollback đã diễn ra.

Một candidate đã được xác nhận nhưng thất bại về mức độ sẵn sàng có thể được bàn giao lại khi guardian vẫn xác minh được quyền sở hữu. Các node đã thành công trước đó vẫn giữ nguyên phiên bản đã được chấp nhận. Do đó, một batch có thể ở trạng thái `failed` trong khi một target trước đó là `succeeded` và các target sau đó chưa bao giờ được điều phối. CLI và Console lưu giữ các kết quả theo từng target này, bao gồm cả kết quả đối soát có thẩm quyền trong khi thao tác đọc tiếp theo chưa khả dụng.

Một biên nhận `uncertain` sau khi điều phối sẽ chặn đợt triển khai mới cho đến khi quá trình đối soát kiểm tra bằng chứng trực tiếp. Quá trình đối soát quan sát node mà không phát lại (replay) quá trình bàn giao hay sửa chữa một ứng dụng không khỏe mạnh. Nếu không thể chứng minh được danh tính, thao tác sẽ vẫn giữ trạng thái không chắc chắn. Sau khi xem xét một kết quả cuối cùng (terminal result), hãy tạo một kế hoạch mới cho mọi node còn lại.

Các cụm đa controller được bầu chọn đòi hỏi cơ chế rào chắn phía bên nhận (recipient-side fencing) giữa các leader; quy trình làm việc này sẽ từ chối điều phối trong cấu hình đó. Nâng cấp execution owner, thay đổi phiên bản Node hoặc áp dụng thay đổi schema đều đòi hỏi một quá trình chuyển đổi được kiểm định riêng. Container Console cục bộ tuân theo quy trình xuất bản của controller tương ứng.

### Bảo toàn tệp service unit {#service-unit-file-preservation}

Quá trình khôi phục systemd bảo toàn thông tin chủ sở hữu (owner) và các bit quyền truy cập của tệp service đã được xem xét, kể cả khi tiến trình chạy dưới một umask hạn chế. Nó ghi một tệp thông thường tạm thời độc quyền, đẩy dữ liệu xuống đĩa (flush), kiểm tra lại danh tính và nội dung gốc, rồi thay thế tệp một cách nguyên tử và flush thư mục chứa nó. Nếu có symlink tại một trong hai đường dẫn hoặc có thay đổi đồng thời, quá trình thay thế sẽ bị từ chối thay vì đi theo liên kết đó.
