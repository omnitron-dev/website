---
id: "vi/omnitron/resilient-control-plane"
slug: "/vi/docs/omnitron/resilient-control-plane"
title: "Control plane có khả năng phục hồi"
description: "Kiến trúc mục tiêu cho môi trường, nâng cấp phiên bản đã xác minh, sắp đặt workload, phục hồi sự cố, mở rộng quy mô và vận hành hạ tầng được ủy quyền."
locale: "vi"
canonicalId: "omnitron/resilient-control-plane"
canonicalSha256: "f960e8899d1b565c"
---

# Control plane có khả năng phục hồi {#resilient-control-plane}

Omnitron nên chuyển hóa ý định vận hành thành trạng thái hạ tầng đã được xác minh. Nhà phát triển, người vận hành, kỹ sư bảo mật hoặc agent lựa chọn kết quả mong muốn và các ràng buộc được phép. Nền tảng chịu trách nhiệm lập kế hoạch, xét duyệt (admission), thực thi, phục hồi và lưu giữ bằng chứng. Việc thêm một nút bấm tiện lợi bọc quanh một lệnh shell không được theo dõi không đáp ứng hợp đồng này.

:::info{title="Trạng thái thiết kế — 31 tháng 10 năm 2026"}
Đây là kiến trúc mục tiêu và hợp đồng nghiệm thu triển khai. [Không gian làm việc topology](./topology.md) hiện triển khai việc quan sát, bản nháp mục tiêu khả chuyển, kiểm tra hợp lệ và chấp nhận bền vững. Cơ chế xác minh bản phát hành hiện có, quyền sở hữu tiến trình thường trú, thực thi qua Xec và giám sát là các nền tảng có thể tái sử dụng.

Việc tự động sắp đặt trên toàn cụm (fleet-wide), di trú topology đã được xét duyệt, thực thi qua agent được ủy quyền và chuyển đổi dự phòng có trạng thái (stateful failover) chưa được triển khai trong không gian làm việc đó. Các mô hình và chính sách sau đây đặc tả quá trình phát triển của chúng; chúng không phải là các tùy chọn cấu hình mới có thể bật sẵn trong `omnitron.config.ts`.
:::

## Một vòng đời thống nhất, trách nhiệm rõ ràng {#one-lifecycle-explicit-responsibility}

```mermaid
flowchart LR
  Sources["Code, Console, CLI, agents"] --> Intent["Versioned target intent"]
  Intent --> Plan["Validate and plan"]
  Evidence["Inventory, health, capacity, receipts"] --> Plan
  Policy["Identity, policy, budgets"] --> Admission["Admit exact plan"]
  Plan --> Admission
  Admission --> Journal["Durable operation and reservations"]
  Journal --> Execute["Fenced node and service adapters"]
  Execute --> Verify["Readiness and effect verification"]
  Verify --> Evidence
  Evidence --> Reconcile["Explain drift or propose repair"]
  Reconcile --> Plan
```

Vòng lặp đối soát hoạt động theo hướng sự kiện, kết hợp với việc sửa chữa kiểm kê định kỳ có giới hạn. Một sự kiện bị bỏ lỡ chỉ được làm chậm quá trình hội tụ chứ không được che giấu vĩnh viễn sự sai lệch (drift). Sự kiện đánh thức bộ điều khiển; trạng thái có thẩm quyền và nhật ký thao tác sẽ quyết định những gì nó được phép làm.

Mọi thay đổi đều tuân theo cùng một vòng đời. Các bộ điều hợp miền (domain adapter) xác định ý nghĩa của việc thực thi và xác minh. Việc khởi động lại tiến trình, thăng cấp PostgreSQL và thay đổi tuyến định tuyến chia sẻ chung cơ chế phân quyền, ghi nhật ký và khả năng quan sát; chúng không dùng chung một cơ chế rollback vạn năng giả tạo.

| Lớp | Đảm nhận | Không được trùng lặp |
| --- | --- | --- |
| Kysera | Giao dịch cơ sở dữ liệu, phương tiện truy vấn và cơ chế migration | Sắp đặt hạ tầng hoặc vòng đời node |
| Titan database | Tích hợp ứng dụng, vòng đời cơ sở dữ liệu, facade migration và năng lực của provider | Một engine migration thứ hai |
| Titan core / Netron | Hợp đồng, lan truyền principal, truyền tải, vòng đời, chẩn đoán và lập kế hoạch phụ thuộc tái sử dụng | Chính sách dự án/môi trường |
| Titan PM | Tiến trình cục bộ, pool, giám sát, trạng thái sẵn sàng (readiness) và workflow nội tiến trình | Lập lịch toàn cụm hoặc chuyển đổi dự phòng dữ liệu |
| Phương tiện workflow bền vững tùy chọn | Chuyển đổi thao tác được lưu bền vững, đối soát hiệu ứng, hợp đồng hủy bỏ và bù trừ | Quản lý SSH, SQL hoặc container đặc thù theo provider |
| Xec | Thực thi cục bộ/từ xa, SSH, streaming, script và hủy bỏ | Xét duyệt triển khai hoặc chính sách phân quyền |
| Omnitron | Ý định môi trường, tài nguyên, sắp đặt, xét duyệt phát hành, chính sách sửa chữa, adapter và mô hình đọc cho người vận hành | Một trình giám sát tiến trình, ngăn xếp SSH hoặc engine vai trò chung khác |
| Prism / Console / CLI | Tương tác dễ tiếp cận, xem xét, tiến độ và bằng chứng | Quyết định lập lịch hoặc phân quyền độc lập |
| Ứng dụng | Khai báo workload/tài nguyên, readiness, phục hồi theo miền và hợp đồng tương thích | Framework triển khai hoặc thử lại riêng biệt |

Hãy giữ các năng lực tùy chọn có thể import độc lập. Daemon cục bộ cơ bản không nên đòi hỏi dịch vụ đồng thuận, agent SDK, tài khoản cloud hay container runtime. Các năng lực không được hỗ trợ có thể phát hiện được và dẫn đến việc từ chối kế hoạch một cách chính xác.

## Đánh giá các nền tảng hiện có {#audit-of-the-existing-foundations}

Những phát hiện này quyết định trình tự triển khai thay vì xây dựng một nền tảng thay thế song song.

| Thành phần hiện có | Tái sử dụng | Ranh giới cần đóng trước khi thực thi tự chủ |
| --- | --- | --- |
| Manifest phát hành, cổng kiểm duyệt, `verifiedOn`, chứng thực (attestation) và checksum của artifact | Thúc đẩy các artifact bất biến đã được xác minh | Chứng thực toàn bộ tổ hợp sắp đặt/runtime; chứng thực trên từng node hiện tại cố tình từ chối phạm vi đa node mà nó chưa đo lường |
| Chủ sở hữu thường trú và bàn giao backend | Giữ các tiến trình ứng dụng sống trong khi thay thế backend | Việc cách ly (fencing) chủ sở hữu cục bộ không phải bằng chứng cho thấy một máy chủ từ xa bị mất kết nối đã ngừng ghi dữ liệu |
| Triển khai stack và lease thực thi trên node | Tuần tự hóa các hiệu ứng triển khai host hiện có | Danh tính `project/deployed/app` cũ và cấu hình node theo từng dự án không thể cô lập các stack/phân bổ tùy ý trên cùng một host |
| Các pool của Titan PM | Đồng thời cục bộ, backoff và trạng thái sức khỏe | Các pool trên host không quyết định năng lực toàn cụm hoặc việc sắp đặt theo miền lỗi (failure-domain) |
| Các workflow của Titan PM | Các giai đoạn, thứ tự phụ thuộc và cơ chế bù trừ | Trạng thái thực thi nằm trong bộ nhớ; nó không phải nhật ký phục hồi bền vững |
| Thực thi pipeline | Các phiên bản đã xem xét, đầu ra có giới hạn, hủy bỏ và báo cáo lần chạy bị gián đoạn | Các hiệu ứng bên ngoài bị gián đoạn không thể tự động phát lại |
| Kho trạng thái SQLite và outbox telemetry | Độ bền cục bộ và phân phối có xác nhận độc lập | Biên nhận telemetry không phải là quorum của control-plane cũng không phải bằng chứng phục hồi cơ sở dữ liệu của workload |
| Lease cụm và đồng bộ cấu hình | Các epoch PostgreSQL, chuyển giao quyền lãnh đạo quản trị viên và dừng stack được quản lý có xác nhận từ bên nhận cũng như phục hồi các ứng dụng được giữ lại | Mỗi hiệu ứng bổ sung đòi hỏi sự xét duyệt từ chủ sở hữu tài nguyên của nó. Việc phân phối cấu hình và lịch sử lệnh có các yêu cầu riêng biệt. |
| Các vai trò hiện có và `@omnitron-dev/access` | Hệ thống phân cấp vai trò dùng chung và đối khớp quyền | Việc ủy quyền theo phạm vi tài nguyên, hạn mức trực tiếp và cấp quyền theo từng bước cần được thực thi cưỡng chế; chỉ riêng tên vai trò không cung cấp được điều đó |

Các ranh giới mã nguồn liên quan là `project/topology-control.ts`, `project/topology-state.ts`,
`project/stack-placement.ts`, `release/manifest.ts`, `services/node-deploy-lease.ts`,
`project/node-app-config.ts`, `cluster/leader-election.ts`, `cluster/cluster.rpc-service.ts`
và `packages/titan-pm/src/process-workflow.ts`.

Các hợp đồng `stack.stop` và `stack.resume-installed` có chữ ký, được rào chắn bằng lease và
được xác nhận bởi node đã được triển khai cho các node đã đăng ký (việc ngắt kết nối một peer
hoặc xóa trạng thái cục bộ không bao giờ được tính là đã dừng các tiến trình từ xa). Các phân bổ
không ràng buộc kiểu cũ và các thao tác thay đổi control-plane bổ sung (triển khai mới, cấp phát
hạ tầng và chuyển đổi dự phòng có trạng thái) vẫn cần các cổng xét duyệt riêng. Mọi chỉnh sửa
mục tiêu đã được chấp nhận vẫn được cô lập khỏi cấu hình thực thi cho đến khi một đường dẫn
thực thi đáp ứng được các ranh giới này.

## Mô hình tài nguyên {#resource-model}

Sử dụng một mô hình môi trường chuẩn thống nhất. Các stack hiện có trở thành bề mặt tương thích
của nó; không duy trì một bộ lập lịch môi trường không liên quan bên cạnh trình quản lý stack.

| Tài nguyên | Danh tính ổn định và ý nghĩa |
| --- | --- |
| Project | Ranh giới sở hữu; tên hiển thị có thể thay đổi mà không làm thay đổi danh tính |
| Environment | `dev`, `test`, `stage`, `prod` hoặc một tên khác; chính sách phát hành, hạn ngạch, liên kết và mục tiêu sẵn sàng |
| Workload | Ứng dụng/dịch vụ logic, tham chiếu artifact, runtime adapter, tài nguyên, mức độ sẵn sàng và hợp đồng trạng thái |
| Replica / allocation | Một phiên bản workload cụ thể được đặt trên một thực thể node (node incarnation) kèm theo các tài nguyên đặt trước |
| Node | Danh tính máy đã đăng ký, incarnation hiện tại, các năng lực đã xác minh và dung lượng đã đo lường; địa chỉ của nó có thể thay thế được |
| Node pool | Tài nguyên đủ điều kiện, miền lỗi, chính sách dự phòng, ranh giới tin cậy và ngân sách cấp phát |
| Service binding | Quan hệ consumer/provider logic được phân giải thành các endpoint thực tế và tham chiếu secret khi thực thi |
| Data resource | Danh tính lưu trữ, quyền sở hữu sao lưu/nhân bản, bằng chứng phục hồi, RPO và RTO |
| Route | Quan hệ lưu lượng hoặc công bố, chiến lược cập nhật và điều kiện sẵn sàng |
| Operation | Nỗ lực bền vững nhằm hiện thực hóa một kế hoạch đã xem xét, gồm các bước, biên nhận và trạng thái phục hồi |

Node ID, node incarnation, workload ID, replica slot và process PID là các khái niệm tách biệt.
Việc tái sử dụng một địa chỉ IP không được phép kế thừa quyền thực thi hoặc danh tính bên ghi
của một máy chủ đã chết. Một node thay thế phải đăng ký như một incarnation mới và được xác minh
trước khi xét duyệt.

Trạng thái mong muốn (desired), đã xét duyệt (admitted) và quan sát được (observed) là các
phiên bản riêng biệt:

- **Desired** mô tả mục tiêu mà một tác nhân được ủy quyền đã chấp nhận.
- **Admitted** xác định chính xác kế hoạch, tập artifact, phiên bản chính sách và các đặt trước
  tài nguyên được phép tạo ra hiệu ứng.
- **Observed** chứa bằng chứng từ chủ sở hữu/runtime, thời điểm quan sát và độ mới của dữ liệu.
  Bằng chứng bị thiếu là `unknown`, chứ không phải bằng không, khỏe mạnh hay đã dừng.

Mỗi tài nguyên có quyền sở hữu trường (field ownership) rõ ràng. Ý định được quản lý bởi Git
không thể bị ghi đè âm thầm bởi Console hoặc một agent. Console có thể đề xuất thay đổi đối với
nó, hoặc thao tác trên các trường được gán cho chính sách runtime. Quá trình xét duyệt giải quyết
xung đột thay vì dựa vào việc bộ điều khiển nào ghi sau cùng.

## Từ máy tính cá nhân đến môi trường production {#from-a-laptop-to-production}

Quá trình phát triển sử dụng mã nguồn cục bộ và phản hồi nhanh. Các môi trường test/stage/prod
tiêu thụ các bản phát hành bất biến theo chính sách môi trường. Việc nâng cấp lên production tham
chiếu cùng một danh tính artifact đã được xác minh thay vì build lại từ cây làm việc hiện tại của
nhà phát triển. Tái sử dụng các hợp đồng [manifest phát hành và xác minh](./releases.md) hiện có.

Một tập artifact phải xác định rõ các phiên bản mã nguồn, bản khóa phụ thuộc (dependency lock),
nền tảng/kiến trúc, khả năng tương thích runtime, artifact ứng dụng, tập migration và schema cấu
hình. Các secret vẫn là các tham chiếu có phiên bản. Việc xoay vòng secret hoặc thay đổi chính
sách có thể làm mất hiệu lực một kế hoạch đang chờ xử lý mà không làm lộ giá trị của chúng trong
digest hay UI.

Các frontend tĩnh đòi hỏi một lựa chọn rõ ràng: cấu hình lúc chạy (runtime configuration) với một
bundle bất biến duy nhất, hoặc các biến thể được build và chứng thực riêng biệt trong cùng một
release manifest. Một bundle kiểm thử có nhúng sẵn các endpoint không thể được coi là giống hệt
từng byte với một bundle production khác. Các bản build đa kiến trúc tương tự cũng giữ các
checksum riêng biệt trong cùng một bản phát hành.

Quá trình nâng cấp môi trường đi qua các cổng kiểm duyệt đặc thù theo môi trường: xác minh
artifact, dung lượng, khả năng tương thích dữ liệu, trạng thái sẵn sàng của ứng viên, kiểm thử
khói (smoke test) và kiểm tra lưu lượng. Kết quả từ một node không thể chứng thực cho mọi replica.
Hãy lưu bền vững các phép đo chính xác và điều kiện độ mới được dùng để xét duyệt môi trường
tiếp theo.

Chạy schema migration một lần theo hợp đồng điều phối Titan database/Kysera hiện có, không chạy
một lần trên mỗi replica. Ưu tiên các thay đổi mở rộng/thu gọn (expand/contract) cho phép các
phiên bản ứng dụng cũ và mới chạy gối đầu lên nhau. Việc rollback bản phát hành phải đánh giá rõ
ràng tính tương thích của schema và dữ liệu; việc đổi một symlink ứng dụng không thể hoàn tác một
migration không thể đảo ngược.

## Phân bổ vị trí và năng lực dự phòng {#placement-and-reserve-capacity}

Hãy tách biệt tính khả thi khỏi việc xếp hạng. Một máy có tải nhẹ nhưng không tương thích không phải là ứng viên hợp lệ. Sự phân tách này cũng xuất hiện trong [mô hình lập lịch của Nomad](https://developer.hashicorp.com/nomad/docs/concepts/scheduling/how-scheduling-works): tác vụ logic và phân bổ trên node là riêng biệt, các ràng buộc ứng viên đi trước bước chấm điểm, và các kế hoạch đồng thời đòi hỏi kiểm tra xung đột tiếp nhận.

Các bước kiểm tra tính khả thi bao gồm:

- Quyền trên môi trường/pool, danh tính và incarnation của node, trạng thái bảo trì/cách ly.
- Hệ điều hành, kiến trúc, phiên bản runtime và các năng lực thực thi/lưu trữ/mạng bắt buộc.
- CPU, bộ nhớ, đĩa, I/O và các tài nguyên được khai báo khác, bao gồm cả các phần giữ chỗ đang chờ xử lý.
- Khả năng kết nối tới các dịch vụ bắt buộc, tính cục bộ dữ liệu và các ràng buộc gắn kết lưu trữ.
- Phân tán theo miền lỗi, anti-affinity, yêu cầu đồng vị trí (co-location), cổng mạng và ngân sách khả dụng.
- Bằng chứng về năng lực và tình trạng sức khỏe đủ mới; việc thiếu số đo không có nghĩa là máy đang rảnh.

Chỉ xếp hạng các ứng viên khả thi bằng một chính sách tất định có đánh phiên bản. Xem xét dư địa hiệu dụng, mức độ áp lực tài nguyên, tính cục bộ, phân tán miền lỗi, chi phí khởi động dự kiến và chi phí vận hành. Công khai từng thành phần điểm số và ràng buộc bị từ chối trong kế hoạch. Cơ chế phân định hòa ổn định giúp ngăn chặn việc di chuyển khó giải thích giữa các node tương đương.

Việc hạch toán tài nguyên phải phân biệt giữa phần giữ chỗ được quản lý và tải không được quản lý. Không trừ cả phần giữ chỗ lẫn mức sử dụng thực tế hai lần cho cùng một workload. Dành sẵn dư địa cho hệ điều hành và tính đến phần chồng lấn tạm thời trong quá trình triển khai cuốn chiếu (rollout). Làm mới số đo tải không được quản lý và từ chối các kế hoạch cũ trước khi xác nhận giữ chỗ vào kho lưu trữ thẩm quyền.

Chỉ riêng tỷ lệ phần trăm CPU là không đủ: 90% trên các số lượng nhân khác nhau không phải là cùng một năng lực, và một dịch vụ bị giới hạn bộ nhớ không thể được đặt vào chỉ vì CPU đang rảnh. Phân biệt giữa cưỡng chế cứng (hard enforcement) và hạch toán mang tính tham khảo. Một node không có năng lực cô lập/cưỡng chế tài nguyên bắt buộc không thể chạy một workload có chính sách đòi hỏi đảm bảo đó.

Các node dự phòng nóng (warm reserve) đã được đăng ký, xác thực, khỏe mạnh, tương thích và nằm trong danh mục kiểm kê trước khi sự cố xảy ra. Các máy nguội/không thể kết nối không phải là năng lực có thể sử dụng ngay lập tức. Chính sách pool phân biệt giữa dự phòng khẩn cấp và năng lực mở rộng thông thường, đồng thời ghi nhận khi quá trình khôi phục tiêu thụ phần dự phòng này.

Nếu không có node ưu tiên nào đạt điều kiện, một chính sách khẩn cấp có giới hạn có thể cho phép đặt tạm thời trên một node đủ điều kiện khác kèm theo thời hạn hết hiệu lực định danh, trần tài nguyên và tác vụ khắc phục. Nó vẫn phải thỏa mãn các ràng buộc về bảo mật, dữ liệu và độ khả dụng tối thiểu. Không bao giờ âm thầm trục xuất một dịch vụ quan trọng khác hoặc vượt quá hạn mức của nó chỉ để làm cho kế hoạch trông có vẻ thành công.

## Khôi phục không xung đột chủ sở hữu {#recovery-without-competing-owners}

Mất RPC đồng nghĩa với mất khả năng quan sát. Một sự cố phân mảnh mạng có thể khiến ứng dụng gốc vẫn đang phục vụ người dùng hoặc ghi vào cơ sở dữ liệu của nó. Việc khởi chạy một thực thể ghi đơn (single writer) thay thế chỉ dựa trên bằng chứng đó là không an toàn. Kubernetes cũng ghi nhận rủi ro danh tính tương tự khi [buộc xóa một stateful instance không thể liên lạc](https://kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/).

Trình tự khôi phục được quy định tường minh:

1. Phát hiện vi phạm SLO hoặc quan sát cũ; phân loại lỗi tiến trình, lỗi máy chủ, lỗi thành phần phụ thuộc, lỗi control plane hoặc mất kết nối không rõ nguyên nhân.
2. Áp dụng debounce, backoff và ngân sách lỗi dùng chung. Cách ly một phiên bản bị sập liên tục hoặc thành phần phụ thuộc bị lỗi thay vì lặp đi lặp lại việc di dời mọi ứng dụng phụ thuộc.
3. Giành lấy thẩm quyền theo yêu cầu trong hợp đồng trạng thái của workload. Cô lập (fence) thực thể ghi trước đó khi cần thiết; chỉ riêng việc hết hạn lease của bộ điều khiển không chứng minh rằng tiến trình hoặc thao tác ghi ra ngoài của nó đã dừng lại.
4. Chọn và giữ chỗ nguyên tử một phân bổ thay thế khả thi.
5. Hiện thực hóa các artifact và cấu hình đã xác minh. Chỉ khôi phục/gắn kết dữ liệu thông qua adapter sở hữu và bằng chứng khôi phục đã khai báo của nó.
6. Khởi chạy và xác minh trạng thái sẵn sàng, danh tính, các thành phần phụ thuộc và tính nhất quán dữ liệu.
7. Công bố các tuyến/endpoint, rút lưu lượng cũ ở nơi có thể kết nối và xác nhận thay đổi.
8. Ghi nhận kết quả quan sát được, giải phóng các phần giữ chỗ lỗi thời và báo cáo mọi tài nguyên còn giữ lại hoặc hiệu ứng chưa được giải quyết. Việc dọn dẹp là một hành động được tiếp nhận độc lập.

Một node cũ quay trở lại sau phân mảnh mạng sẽ bị cách ly để đối soát. Nó không thể đòi lại phân bổ cũ hay quyền ghi chỉ vì có cùng địa chỉ. Tránh dao động failback tự động; việc di chuyển từ vị trí đặt khẩn cấp về vị trí đích cuối cùng đòi hỏi một kế hoạch khác và bước kiểm tra ngân sách khả dụng.

### Hợp đồng trạng thái {#state-contracts}

| Lớp workload | Bằng chứng khôi phục bắt buộc |
| --- | --- |
| Trình xử lý yêu cầu phi trạng thái (stateless) | Artifact đã xác minh, bản sao sẵn sàng, tư cách thành viên định tuyến và hành vi yêu cầu an toàn khi trùng lặp |
| Worker hàng đợi/định kỳ | Quyền sở hữu lease/claim, ngữ nghĩa xác nhận (acknowledgment) và tính lũy đẳng hoặc khử trùng lặp cho các hiệu ứng |
| Thực thể ghi đơn (single writer) | Bằng chứng fencing được thẩm quyền dữ liệu/tài nguyên chấp nhận trước khi một thực thể ghi khác khởi chạy |
| Cơ sở dữ liệu nhân bản | Nhiệm kỳ/leader được adapter xác nhận, vị trí nhân bản, chính sách quorum và fencing primary cũ |
| Dịch vụ khôi phục từ sao lưu | Bản sao lưu/checksum đã xác minh, hoàn tất khôi phục, vị trí phát lại (replay) và giới hạn mất dữ liệu được chấp nhận tường minh |
| Trạng thái cục bộ trên node không có nguồn khôi phục | Chặn phân bổ vị trí kèm lý do thiếu dữ liệu chính xác |

RPO và RTO là các mục tiêu được khai báo, không phải lời hứa suy ra từ tình trạng sức khỏe của một container. Hãy đo lường khả năng khôi phục đạt được so với các mục tiêu đó. PostgreSQL, Redis, object storage và các dịch vụ có trạng thái khác giữ nguyên giao thức khôi phục riêng của chúng. Đừng thay thế các giao thức đó bằng thao tác sao chép volume chung chung hoặc nhầm lẫn việc nhân bản dữ liệu giám sát với nhân bản dữ liệu ứng dụng.

## Mở rộng quy mô ở đúng cấp độ {#scaling-at-the-correct-level}

Titan PM kiểm soát mức độ đồng thời của pool cục bộ. Omnitron kiểm soát phân bổ trên toàn đội máy và năng lực workload tổng hợp. Mỗi biến quyết định có một chủ sở hữu duy nhất. Chính sách đội máy đặt ra ngân sách worker cho mỗi phân bổ để các bộ điều khiển cục bộ và toàn cục độc lập không thể nhân bội quyết định mở rộng của nhau.

Sử dụng cả các tín hiệu workload lẫn áp lực tài nguyên: các phân vị độ trễ, tuổi/độ sâu hàng đợi, thông lượng, mức bão hòa event-loop, chi phí khởi động và ngân sách lỗi. Các chính sách giới hạn số bản sao tối thiểu và tối đa, tốc độ thay đổi, cửa sổ ổn định, thời gian chờ nguội (cooldown) và tổng chi phí tài nguyên. Một hàng đợi phình to do cơ sở dữ liệu không khả dụng không được phép kích hoạt số lượng worker không giới hạn.

Các chỉ số không xác định/cũ sẽ chặn việc thu hẹp quy mô (scale-down). Thời gian làm nóng (warm-up) và trạng thái sẵn sàng quyết định liệu một bản sao mới có đủ điều kiện để đưa vào đo lường hay không. Nhiều tín hiệu đòi hỏi các quy tắc kết hợp tường minh. Kubernetes HPA cung cấp một [tài liệu tham khảo hữu ích về sự thận trọng khi thiếu chỉ số và cơ chế ổn định](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/); Omnitron phải công khai các đầu vào và giới hạn quyết định của riêng mình thay vì sao chép mù quáng một công thức phần trăm.

Tách biệt việc mở rộng quy mô workload khỏi việc bổ sung node. Trước tiên sử dụng năng lực đã đăng ký phù hợp; sau đó mới tiêu thụ phần dự phòng đã phê duyệt. Việc cấp phát máy đặc thù theo nhà cung cấp là tùy chọn và đòi hỏi chính sách riêng về chi phí, thông tin xác thực và miền lỗi. Các workload trên máy vật lý (bare-metal), máy ảo và container vẫn có thể được diễn đạt đầy đủ mà không cần tích hợp đám mây bắt buộc.

## Thao tác bền vững và độ khả dụng của control plane {#durable-operations-and-control-plane-availability}

Nhật ký thao tác (operation journal) ghi lại ý định bất biến và mọi chuyển đổi trạng thái. Bản ghi tối thiểu bao gồm ID thao tác/bước, tác nhân/ủy quyền, ID đích và incarnation, thế hệ (generation) mong muốn, mã băm artifact và tham số, phiên bản chính sách, các phần giữ chỗ tài nguyên, epoch thẩm quyền, hạn chót, lần thử, các hiệu ứng kỳ vọng và hợp đồng khôi phục.

Lưu trữ bền vững việc tiếp nhận, các phần giữ chỗ, trạng thái thao tác và bản ghi dispatch-outbox một cách nguyên tử. Phản hồi bị mất được đối soát bằng ID thao tác. Việc thử lại truyền tải ở tầng giao vận có thể lặp lại một yêu cầu; biên nhận bền vững của node giúp phân biệt điều đó với một hiệu ứng mới. Đừng hứa hẹn thực thi bên ngoài chính xác một lần (exactly-once): các adapter phải khử trùng lặp dựa trên một ID hiệu ứng ổn định hoặc xác định kết quả đã tồn tại của nó trước khi thử lại.

Các trạng thái thao tác hữu ích là `planned`, `admitted`, `executing`, `verifying`, `succeeded`, `failed`, `cancelling`, `cancelled`, `compensating`, `compensated`, `unknown` và `needs-intervention`. Việc quá hạn chót có thể tạo ra `unknown`. Hủy bỏ chỉ là một yêu cầu cho đến khi bộ thực thi xác nhận những gì đã dừng lại. Bù trừ (compensation) là một thao tác riêng biệt với các biên nhận và lỗi của chính nó; nó không được chạy đồng thời với một hiệu ứng chưa được phân giải.

Tái sử dụng và trích xuất các cơ chế workflow hiện có của Titan thành một tiện ích thực thi bền vững tùy chọn khi các hợp đồng lưu trữ/đối soát của chúng được triển khai. Giữ cho facade PM nội tiến trình hiện tại luôn tương thích. Không đưa thêm một bộ chạy DAG khác vào Omnitron, một bộ lập lịch khác vào Console, hay một cam kết workflow bền vững nhưng lại dựa trên một in-memory map.

Kho lưu trữ thẩm quyền hỗ trợ hai chế độ tường minh:

| Chế độ | Đảm bảo và giới hạn |
| --- | --- |
| Cục bộ / bộ điều khiển đơn | Giao dịch SQLite và các biên nhận bền vững trên một thẩm quyền duy nhất; các workload hiện có vẫn tồn tại qua quá trình khởi động lại bộ điều khiển, nhưng mất máy thẩm quyền đòi hỏi phải khôi phục từ bản sao lưu |
| Bộ điều khiển HA | Một lịch sử giao dịch thẩm quyền duy nhất, tiếp nhận theo kiểu compare-and-swap, các epoch fencing đơn điệu tăng và ngữ nghĩa chuyển đổi dự phòng (failover) được chứng nhận; không có biến đổi nào được phép thực hiện nếu thiếu thẩm quyền |

Nhà cung cấp HA có thể sử dụng một cụm PostgreSQL vận hành độc lập thông qua cơ sở dữ liệu Titan/Kysera khi cấu hình nhân bản/failover của nó đáp ứng hợp đồng đó. Một nhà cung cấp dựa trên đồng thuận đã được kiểm chứng là một bản triển khai tùy chọn khác, không phải một phụ thuộc bắt buộc mới. Đừng xây dựng một thuật toán đồng thuận đơn giản hóa thứ hai xoay quanh lớp bầu chọn hiện tại. Năng lực của kho lưu trữ phải được xác minh, không suy diễn từ tên sản phẩm. [Các đảm bảo được tài liệu hóa của etcd](https://etcd.io/docs/v3.6/learning/api_guarantees/) minh họa lý do tại sao đọc thẩm quyền, ghi đã xác nhận và theo dõi bất đồng bộ là những đảm bảo khác nhau.

Các epoch thực thi được kiểm tra và lưu trữ bền vững bởi chủ sở hữu hiệu ứng. Một JWT hợp lệ hoặc niềm tin của bộ điều khiển rằng nó là leader là chưa đủ. Việc khôi phục trạng thái về mốc cũ trên một node, khôi phục kho lưu trữ thẩm quyền và đăng ký lại node đều đòi hỏi đối soát incarnation/epoch tường minh. Kho lưu trữ điều khiển và đường dẫn khởi mồi (bootstrap) của nó không thể chỉ phụ thuộc vào một ứng dụng mà bộ điều khiển đang không khả dụng phải khởi chạy trước.

## Bảo mật và sự tương đương cho tác tử {#security-and-agent-parity}

Mở rộng hệ thống vai trò/quyền hạn hiện có; không thêm danh sách cho phép chỉ dành riêng cho tác tử (agent). Phạm vi tài nguyên bao gồm tổ chức/dự án, môi trường, workload, pool node, tài nguyên dữ liệu và thao tác. Các năng lực phân biệt rõ giữa đọc, thiết kế, tiếp nhận, thực thi, hủy bỏ, thăng cấp, rút tải (drain), thay đổi chính sách và hủy các tài nguyên còn giữ lại.

Thẩm quyền hiệu lực của một tác tử là giao của các quyền hiện tại của chủ sở hữu, ủy quyền, phạm vi riêng của lượt chạy, thời hạn hết hiệu lực, ngân sách và chính sách. Phê duyệt chỉ đáp ứng một điều kiện phê duyệt bắt buộc; nó không cấp thêm quyền còn thiếu. Kiểm tra lại thẩm quyền tại thời điểm tiếp nhận và ở mọi hiệu ứng đặc quyền. Việc thu hồi quyền ngăn chặn các hiệu ứng trong tương lai và kích hoạt chính sách khoanh vùng đã khai báo đối với công việc đang thực thi. Xem [thao tác được ủy quyền](./agents.md).

Node đăng ký bằng danh tính máy và một mối quan hệ tin cậy đã xác minh. Gắn kết danh tính tầng giao vận với ID node gửi; xác thực các thông điệp bầu chọn/điều khiển; giới hạn phạm vi thông tin xác thực thực thi ngắn hạn theo đối tượng tiếp nhận (audience), tài nguyên, thao tác và epoch. Loại bỏ sự phụ thuộc vào các tuyên bố thành viên ẩn danh và các bí mật ký node có thể tái sử dụng rộng rãi trước khi tự động hóa HA.

Các kế hoạch công khai hiệu ứng và danh tính tài nguyên mà không làm lộ giá trị bí mật. Các bí mật được phân giải bởi broker đặc quyền tại thời điểm thực thi và được che giấu khỏi nhật ký, biên nhận và dữ liệu xuất. Một thao tác SSH/script tùy ý mang theo thẩm quyền hệ điều hành của tài khoản đích; nó không thể thừa hưởng một quyền hạn hẹp kiểu “sửa một dịch vụ” chỉ bằng cách được bọc trong một lời gọi API.

Ý định kiểm toán (audit) đi trước các hiệu ứng và kết quả đi sau bước xác minh. Một bản sao kiểm toán có thể tìm kiếm có thể tạm thời không khả dụng nếu nhật ký thẩm quyền bền vững đã ghi lại thao tác; lỗi của nhật ký thẩm quyền sẽ chặn các hiệu ứng mới. Xuất dữ liệu kiểm toán bảo mật ra một đích lưu trữ độc lập theo chính sách lưu giữ. Một bảng chỉ ghi nối thêm (append-only) cục bộ không có khả năng chống giả mạo trước quản trị viên máy chủ.

## Tương tác sản phẩm {#product-interaction}

Không gian làm việc môi trường của Console cần hiển thị rõ phạm vi, thế hệ mong muốn và trạng thái sức khỏe hiện tại mà không lặp lại các tiêu đề lớn. Cung cấp các chế độ xem workload logic, vị trí triển khai vật lý, phụ thuộc dữ liệu và định tuyến trên cùng một mô hình tài nguyên. Kiểu đường nối và bằng chứng trong trình kiểm tra giúp phân biệt các mối quan hệ được khai báo, được quan sát và chưa xác định.

Khi chọn một môi trường, giao diện hiển thị bản phát hành đã xác minh, mức độ khả dụng, áp lực dung lượng/dự trữ và các thao tác đang hoạt động. Việc chỉnh sửa workload sẽ mở một trình kiểm tra gọn nhẹ cho số bản sao, yêu cầu tài nguyên, runtime, các liên kết và chính sách. Kéo thả một vị trí triển khai sẽ tạo ra đề xuất nháp; chỉ kế hoạch đã được rà soát và phê duyệt mới có thể thực thi thay đổi đó.

Phần rà soát trình bày các nút được chọn và bị từ chối, chênh lệch tài nguyên, lưu lượng bị ảnh hưởng, tác động đến tính khả dụng, yêu cầu khôi phục dữ liệu và giới hạn hoàn tác. Quá trình thực thi hiển thị tiến độ bước thực tế, dấu thời gian và biên nhận. Tác vụ có trạng thái chưa xác định vẫn được hiển thị kèm theo hành động chẩn đoán an toàn tiếp theo. Không hiển thị phần trăm giả lập cho các thao tác không thể ước tính thời lượng.

Sử dụng cơ chế quản lý tiêu điểm của Prism/MUI, trình kiểm tra đáp ứng linh hoạt và các lệnh bàn phím. Các ID thao tác ngữ nghĩa và lỗi có cấu trúc giống nhau điều khiển cả đầu ra CLI JSON lẫn công cụ của agent. Chế độ xem đã lưu, phím tắt và bố cục topo là tùy chọn cá nhân của người dùng; chúng không làm biến đổi hạ tầng. Ưu tiên cập nhật sự kiện tăng dần và gộp các lượt đọc danh mục thay vì thăm dò toàn bộ cụm máy chủ một cách riêng lẻ từ từng bảng.

## Ingress phân tán và công bố dịch vụ {#distributed-ingress-and-service-publication}

Mô hình hỗ trợ gateway, dịch vụ gốc, worker bảo vệ và bộ điều khiển công bố như các workload và mối quan hệ định kiểu thông thường. Tách biệt biên lưu lượng khỏi biên điều khiển/công bố: trình công bố Onionbalance không phải là một HTTP proxy nằm trên đường đi của yêu cầu. [Thiết kế](https://tpo.pages.torproject.net/onion-services/onionbalance/design/) của nó định hình ranh giới bộ chuyển đổi đó. Cơ chế phòng vệ điểm giới thiệu của Tor và thử thách proof-of-work HTTP là các cơ chế khác nhau, với chỉ số và chính sách khác nhau.

Các bộ chuyển đổi định tuyến khai báo kiểm tra cập nhật/khôi phục an toàn, lan truyền và trạng thái sẵn sàng. Dung lượng dự trữ và các miền lỗi độc lập cũng áp dụng cho worker bảo vệ. Tải bảo vệ không được tiêu thụ những tài nguyên cuối cùng của control plane hoặc âm thầm bỏ qua cơ chế cô lập dịch vụ gốc. Mỗi bộ chuyển đổi tùy chọn báo cáo đúng các năng lực mà nó thực sự triển khai.

## Các cổng kiểm soát bàn giao {#delivery-gates}

| Giai đoạn | Kết quả bắt buộc trước khi kích hoạt |
| --- | --- |
| Quan sát và không gian làm việc đích | Bằng chứng gắn định danh nút; các trạng thái chưa xác định; lược đồ đóng; bảo vệ chỉnh sửa đồng thời; không tự ý biến đổi runtime ngầm |
| Thực thi bền vững | Nhân quy trình dùng chung, lưu trữ bền vững các bước/outbox/biên nhận, trạng thái bất định tường minh, quyền sở hữu hiệu ứng được xác thực theo nút, tên an toàn cấp phát và vòng đời từ xa có phạm vi |
| Triển khai và sửa chữa phi trạng thái | Giữ chỗ tài nguyên, dung lượng mới nhất, các miền lỗi, trạng thái sẵn sàng/định tuyến, thực thi có rào chắn, sử dụng dự trữ có giới hạn và khôi phục sau khởi động lại |
| Khôi phục có trạng thái | Bộ chuyển đổi theo từng dịch vụ; bản sao lưu/nhân bản đã kiểm thử; bằng chứng RPO/RTO; rào chắn trình ghi cũ; từ chối khi bằng chứng không đủ |
| Thẩm quyền HA | Ngữ nghĩa kho lưu trữ được chứng nhận, kiểm thử tranh chấp đa bộ điều khiển, epoch bền vững, xử lý phân tách mạng và khởi tạo/khôi phục độc lập |
| Mở rộng thích ứng và cấp phát thêm | Chính sách đa tín hiệu ổn định, điều phối ngân sách cục bộ/toàn cục, giới hạn chi phí, thu hẹp an toàn và quyết định có thể giải thích |

Mặc định chỉ thực hiện quan sát và dùng các kế hoạch đã rà soát. Chỉ bật các hành động tự động có giới hạn cho từng môi trường sau khi bộ chuyển đổi và chính sách tương ứng vượt qua cổng kiểm soát của chúng. Một thao tác không được hỗ trợ vẫn là một sự từ chối năng lực tường minh, chứ không phải một lần triển khai “thành công” nhưng dang dở.

Ma trận xác minh phải bao gồm mất yêu cầu/phản hồi, gửi trùng lặp, sập trước/sau khi ghi nhận, thay thế nút tại cùng địa chỉ, phân tách mạng và leader cũ, lệch đồng hồ, đầy đĩa, quyền cấp hết hạn/bị thu hồi, chỉ số lỗi thời, xung đột cổng, giữ chỗ đồng thời, artifact hỏng, migration thất bại, trình xử lý đến muộn, hoàn tác thất bại và sự quay lại của một trình ghi cũ. Thực thi các kịch bản tương tự qua CLI và Console, đồng thời chứng minh các ứng dụng không liên quan vẫn tiếp tục chạy trong quá trình nâng cấp control plane.

Một bản triển khai ban đầu sẵn sàng phát hành khi tập năng lực công bố đã được xác minh, các trường hợp chưa hỗ trợ được nêu rõ ràng và quy trình khôi phục tái tạo lại được bằng chứng đã lưu. Chất lượng công nghiệp nằm ở sức mạnh và sự rõ ràng của các cam kết đó, không phải ở số lượng điều khiển hay bộ chuyển đổi được phơi bày cùng lúc.

## Kiểm toán và thiết kế triển khai đa dự án {#multi-project-deployment-audit-and-design}

Control plane sử dụng đăng ký dự án để xác định quyền sở hữu, stack cho môi trường đích dự kiến, mã băm manifest cho artifact, cùng danh tính nút và owner epoch cho quá trình thực thi. Người vận hành và các agent sử dụng cùng những phương thức Netron đã xác thực. Một đích triển khai có thể chứa nhiều dự án. Hạ tầng dùng chung cần khai báo rõ chủ sở hữu và các bên sử dụng.

| Ranh giới | Hành vi đã triển khai | Hệ quả vận hành |
| --- | --- | --- |
| Mã nguồn và bản dựng | Bản dựng được gửi lên ghim cố định phiên bản dự án và SDK. Bộ điều khiển lập lịch các dự án riêng biệt vào các khe có giới hạn. Mỗi tác vụ sở hữu nhật ký, quyền hủy và thư mục dựng riêng. | Một nhóm khác có thể gửi yêu cầu trong khi bản dựng đang chạy. Yêu cầu gửi trùng cho cùng một dự án sẽ trỏ tới tác vụ hiện có của nó. |
| Năng lực trình dựng | Các tác vụ chờ theo thứ tự FIFO trên bộ điều khiển khi các khe đã đầy. Bản ghi tác vụ tồn tại qua sự kiện thay thế bộ điều khiển. | CLI và Console hiển thị các kết quả đang xếp hàng, đang chạy, đã dừng, thất bại, bị gián đoạn và hoàn tất. Nếu thiếu biên nhận hoàn tất, cần kiểm tra trực tiếp. |
| Vận chuyển artifact | Bản dựng trên bộ điều khiển có thể công bố các artifact đã kiểm tra lên kho lưu trữ tương thích S3 đã cấu hình và ghi lại mã băm chỉ mục. Thao tác kéo về sẽ xác minh tệp theo chỉ mục và phê duyệt manifest trước khi hiển thị bản phát hành trong danh mục đích. | Trình dựng và bộ điều khiển triển khai phải truy cập được vào cùng một kho lưu trữ. Một điểm cuối MinIO loopback trên mỗi máy chủ có thể trỏ đến các bucket khác nhau. |
| Phê duyệt tại đích | Kiểm tra bản phát hành và khởi chạy stack dùng chung các kiểm tra về nguồn, cổng kiểm soát, runtime và vị trí triển khai. Một ứng dụng đóng băng tự cung cấp SDK của riêng nó. | Môi trường kiểm thử và sản xuất có thể có vị trí triển khai khác nhau. Hãy chẩn đoán tình trạng thiếu dữ liệu bản phát hành, khác biệt đầu vào nguồn và runtime không tương thích trước khi thay đổi tiến trình. |
| Quyền sở hữu biến đổi | Bộ điều khiển xin các hợp đồng thuê triển khai có thể gia hạn cho các nút bị ảnh hưởng. Một lệnh từ xa chưa rõ kết quả vẫn giữ rào chắn thực thi qua lần mất kết nối. | Các nút riêng biệt cho phép các trình ghi độc lập. Các biến đổi gốc trên một máy chủ dùng chung hiện được tuần tự hóa. Một triển khai bất biến có thể chờ bên đang nắm giữ được xác định trong khi giải phóng tất cả lease đích khác. Khi quá thời gian chờ, cần quan sát lại thao tác trước đó. |
| Dữ liệu và khôi phục | Tổng kiểm tra của migration, lịch sử triển khai, bằng chứng khởi chạy runtime và trạng thái sẵn sàng của ứng dụng là các quan sát tách biệt. | Chỉ áp dụng lại artifact đã xác minh trước đó sau khi kiểm tra tính tương thích dữ liệu. Một migration chỉ bổ sung có thể vẫn tồn tại sau khi khôi phục. Tiến trình cũ không có chứng thực được hiển thị là chưa báo cáo. |
| Giám sát | Trình sở hữu thường trú giữ cho các tiến trình ứng dụng tiếp tục sống qua quá trình chuyển giao backend tương thích. Việc thay thế trình sở hữu có vòng đời và các kiểm tra năng lực riêng. | Một nhóm ứng dụng có thể triển khai lên nút tương thích trong khi nhóm khác đánh giá bản cập nhật nền tảng. Việc thay thế trình sở hữu dùng chung đòi hỏi khung bảo trì được rà soát riêng. |

### Cô lập trên máy chủ dùng chung {#isolation-on-a-shared-host}

Nút nhận lưu giữ khai báo hạ tầng, trạng thái quan sát được và thông tin xác thực dịch vụ cho từng dự án và stack. Các bộ điều khiển hiện tại chỉ yêu cầu thông tin xác thực cơ sở dữ liệu, bộ nhớ đệm và lưu trữ đã được khai báo cho lần triển khai đó. Yêu cầu cấp thông tin xác thực không có phạm vi sẽ bị từ chối trên nút đang chứa nhiều phân bổ. Tên container, cổng công bố trùng lặp và nguồn gắn kết dùng chung có người dùng được phép ghi sẽ xung đột với các phân bổ đã đăng ký khác. Các điểm gắn kết chỉ đọc dùng chung vẫn sử dụng được. Một thực thể hạ tầng đơn phạm vi đã xác minh được kế thừa khi chuyển giao có thể tiếp tục phục vụ stack ban đầu của nó.

Một khe dựng cô lập việc lập lịch, hủy bỏ và thư mục dựng. Mã nguồn của dự án đã đăng ký vẫn thực thi dưới tài khoản hệ điều hành của trình dựng. Hãy sử dụng trình dựng và tài nguyên kiểm thử riêng cho các dự án không tin cậy lẫn nhau. Vai trò người vận hành bộ điều khiển hiện trải rộng trên các dự án đã đăng ký. Việc cấp phát nút và hạ tầng có thể ghi vẫn sử dụng lease ở cấp máy chủ. Quá trình khôi phục ứng dụng được giữ lại trong một cụm đã đăng ký có các thao tác ký số riêng biệt. Bộ chuyển đổi triển khai của nó yêu cầu rào chắn phía nhận trước khi có thể phê duyệt một bản phát hành từ xa mới.

### Yêu cầu đối với các thao tác độc lập trên máy chủ dùng chung {#requirements-for-independent-operations-on-a-shared-host}

Lease ghi gốc độc quyền hiện tại cũng bảo vệ các thao tác toàn máy chủ như cấp phát dịch vụ thực thi hoặc thay đổi ingress. Để rút ngắn phạm vi lease này một cách an toàn, bên nhận phải chứng minh tập ghi của mọi biến đổi. Khe ứng dụng và thông tin xác thực thuộc về một dự án và stack. Một cổng công bố thuộc về một địa chỉ gắn kết và giao thức. Một migration cơ sở dữ liệu thuộc về một cơ sở dữ liệu vật lý và không gian tên migration. Một dịch vụ hệ thống hoặc ổ đĩa dùng chung có một chủ sở hữu được khai báo duy nhất. Nhiều bộ điều khiển phải giành quyền các tài nguyên đó theo một thứ tự tất định và xác thực lại quyền sở hữu tại bên nhận trước khi áp dụng biến đổi.

Một thao tác triển khai cần lưu giữ danh tính chủ thể khởi tạo đã xác thực, dự án và stack, manifest bất biến và lựa chọn trước đó, owner epoch quan sát được, tập tài nguyên và biên nhận theo từng pha. Quá trình khôi phục trước hết quan sát từng hiệu ứng đã hoàn tất. Một worker có thể thử lại thao tác đọc hoặc tải lên định địa chỉ theo nội dung. Việc lặp lại một migration chưa chắc chắn, lệnh dừng tiến trình hoặc chuyển mạch lưu lượng đòi hỏi phải đối soát với dịch vụ sở hữu. Client có thể kết nối lại an toàn tới cùng một ID thao tác.

Bản dựng hiện tại chạy trên bộ điều khiển hoặc trên một trình dựng CI gốc được cấu hình tường minh. Việc tự động điều hướng bản dựng tới một worker Linux đã đăng ký đòi hỏi môi trường dựng được khai báo, chính sách tin cậy, giới hạn tài nguyên và phiên bản mã nguồn có thể di chuyển. Máy phát triển có thể là nguồn duy nhất chứa một commit riêng tư. Worker phải xác minh phiên bản Git và khóa registry được cung cấp trước khi thực thi mã dự án trong môi trường dựng của nó. Thông tin xác thực ứng dụng đang hoạt động phải được giữ bên ngoài môi trường đó.

### Các kịch bản nghiệm thu {#acceptance-scenarios}

* Gửi hai dự án, hủy một tác vụ thứ ba đang xếp hàng, và quan sát tiến độ cùng trạng thái kết thúc độc lập trên CLI và Console.
* Thay thế bộ điều khiển sau khi manifest cuối cùng đã được ghi và trước khi kết quả tác vụ được trả về. Khôi phục kết quả từ manifest. Nếu manifest không tồn tại, hiển thị trạng thái gián đoạn.
* Thử thực hiện lượt ghi thứ hai vào một đích đang bị chiếm giữ. Báo cáo bên đang nắm giữ và phạm vi mà không phát hành thêm biến đổi nào khác. Một lần triển khai tới đích tách rời vẫn có thể tiếp tục.
* Ngắt liên kết RPC sau một yêu cầu thay đổi trạng thái và trước khi nhận phản hồi. Giữ nguyên rào chắn, kết nối lại và kiểm tra hiệu ứng đã được ghi nhận trước khi tiếp tục.
* Thực thi các chuyển đổi xuôi và ngược trên tệp thực thi Node và ABI thực tế. Xác minh độc lập artifact đã phê duyệt, trạng thái sẵn sàng của ứng dụng, sổ cái migration cơ sở dữ liệu và lưu lượng đã khôi phục.
