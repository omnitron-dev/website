---
id: "vi/omnitron/resilient-control-plane"
slug: "/vi/docs/omnitron/resilient-control-plane"
title: "Mặt phẳng điều khiển bền bỉ"
description: "Kiến trúc mục tiêu cho các môi trường, nâng cấp phiên bản đã xác thực, phân bổ vị trí chạy, phục hồi, mở rộng quy mô và các thao tác hạ tầng được ủy quyền."
locale: "vi"
canonicalId: "omnitron/resilient-control-plane"
canonicalSha256: "2c27fb0ba0b39d4e"
---

# Mặt phẳng điều khiển bền bỉ {#resilient-control-plane}

Omnitron cần biến ý định vận hành thành trạng thái hạ tầng đã được xác thực. Lập trình viên, người vận hành, kỹ sư bảo mật hoặc agent lựa chọn kết quả mong muốn cùng các ràng buộc được phép. Nền tảng sẽ đảm nhiệm việc lập kế hoạch, kiểm duyệt tiếp nhận (admission), thực thi, phục hồi và lưu giữ bằng chứng. Việc chỉ thêm một nút bấm tiện lợi bọc quanh một lệnh shell không được theo dõi không đáp ứng được giao ước này.

:::info{title="Trạng thái thiết kế — 31 tháng 10 năm 2026"}
Đây là kiến trúc mục tiêu và giao ước nghiệm thu triển khai. [Không gian làm việc topology](./topology.md) hiện thực hóa việc quan sát, các bản nháp mục tiêu khả chuyển, kiểm tra hợp lệ và chấp nhận bền vững. Cơ chế xác thực bản phát hành, quyền sở hữu tiến trình thường trú, thực thi qua Xec và giám sát hiện có là những nền tảng có thể tái sử dụng.

Việc tự động phân bổ vị trí chạy trên toàn cụm (fleet), di trú topology đã được kiểm duyệt tiếp nhận, thực thi ủy quyền qua agent và chuyển đổi dự phòng có trạng thái (stateful failover) chưa được triển khai trong không gian làm việc đó. Các mô hình và chính sách dưới đây đặc tả quá trình phát triển chúng; chúng không phải là các tùy chọn cấu hình mới đã có thể bật sẵn trong `omnitron.config.ts`.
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

Vòng lặp đối soát (reconciliation loop) hoạt động theo hướng sự kiện, kết hợp với cơ chế sửa chữa kiểm kê định kỳ có giới hạn. Một sự kiện bị bỏ lỡ chỉ được phép làm chậm quá trình hội tụ, chứ không được che giấu vĩnh viễn sự sai lệch cấu hình (drift). Sự kiện đánh thức bộ điều khiển; trạng thái chính thống và nhật ký thao tác (operation journal) sẽ quyết định những gì nó được phép thực hiện.

Mọi thay đổi đều tuân theo cùng một vòng đời. Các adapter theo từng miền nghiệp vụ xác định ý nghĩa của việc thực thi và xác thực. Thao tác khởi động lại tiến trình, thăng hạng PostgreSQL và thay đổi route dùng chung cơ chế phân quyền, ghi nhật ký thao tác và khả năng quan sát; chúng không dùng chung một cơ chế rollback vạn năng hư cấu nào cả.

| Lớp | Đảm nhiệm | Không được trùng lặp |
| --- | --- | --- |
| Kysera | Giao dịch cơ sở dữ liệu, các tiện ích truy vấn và cơ chế migration | Phân bổ vị trí hạ tầng hoặc vòng đời node |
| Titan database | Tích hợp ứng dụng, vòng đời cơ sở dữ liệu, facade migration và năng lực của provider | Một engine migration thứ hai |
| Titan core / Netron | Các giao ước (contract), lan truyền định danh thực thể (principal), truyền tải, vòng đời, chẩn đoán và lập kế hoạch phụ thuộc có thể tái sử dụng | Chính sách theo dự án/môi trường |
| Titan PM | Các tiến trình cục bộ, pool, giám sát tiến trình, kiểm tra sẵn sàng (readiness) và workflow trong tiến trình | Lập lịch toàn cụm (fleet) hoặc chuyển đổi dự phòng dữ liệu |
| Tiện ích workflow bền vững tùy chọn | Chuyển đổi trạng thái thao tác được lưu bền vững, đối soát hệ quả, hủy bỏ và giao ước bù trừ (compensation) | Quản lý SSH, SQL hoặc container đặc thù theo provider |
| Xec | Thực thi cục bộ/từ xa, SSH, streaming, script và hủy bỏ | Kiểm duyệt tiếp nhận triển khai hoặc chính sách phân quyền |
| Omnitron | Ý định môi trường, tài nguyên, phân bổ vị trí chạy, kiểm duyệt tiếp nhận bản phát hành, chính sách sửa chữa, các adapter và read model cho người vận hành | Một trình giám sát tiến trình, ngăn xếp SSH hoặc engine phân quyền chung khác |
| Prism / Console / CLI | Tương tác dễ tiếp cận, rà soát, tiến độ và bằng chứng | Tự ý ra quyết định lập lịch hoặc phân quyền độc lập |
| Ứng dụng | Khai báo workload/tài nguyên, readiness, phục hồi theo miền nghiệp vụ và giao ước tương thích | Framework triển khai hoặc thử lại riêng biệt |

Giữ cho các năng lực tùy chọn có thể được import độc lập. Daemon cục bộ cơ bản không nên đòi hỏi dịch vụ đồng thuận (consensus), agent SDK, tài khoản đám mây hay container runtime. Các năng lực không được hỗ trợ phải có thể phát hiện được và dẫn đến việc từ chối kế hoạch một cách chính xác.

## Kiểm toán các nền tảng hiện có {#audit-of-the-existing-foundations}

Những phát hiện này quyết định trình tự triển khai thay vì xây dựng một nền tảng thay thế song song.

| Thành phần triển khai hiện có | Tái sử dụng | Ranh giới cần khép kín trước khi thực thi tự chủ |
| --- | --- | --- |
| Release manifest, các gate, `verifiedOn`, chứng thực (attestation) và checksum của artifact | Thúc đẩy (promote) các artifact bất biến đã được xác thực | Chứng thực toàn bộ tổ hợp vị trí chạy/runtime; cơ chế chứng thực trên từng node hiện tại chủ ý từ chối phạm vi đa node mà nó chưa đo lường |
| Tiến trình chủ quản thường trú (resident owner) và bàn giao backend | Giữ cho các tiến trình ứng dụng tiếp tục chạy trong khi thay thế backend | Cơ chế cô lập (fencing) của owner cục bộ không phải là bằng chứng cho thấy một máy chủ từ xa bị mất kết nối đã ngừng ghi dữ liệu |
| Triển khai stack và lease thực thi trên node | Tuần tự hóa các tác động triển khai hiện có trên host | Định danh `project/deployed/app` cũ và cấu hình node theo từng dự án không thể cô lập các stack/allocation tùy ý trên cùng một host |
| Titan PM pools | Đồng thời cục bộ, backoff và trạng thái sức khỏe (health) | Pool trên từng host không quyết định năng lực toàn cụm (fleet) hay phân bổ vị trí theo miền lỗi (failure domain) |
| Titan PM workflows | Các giai đoạn (stage), thứ tự phụ thuộc và cơ chế bù trừ (compensation) | Trạng thái thực thi nằm trong bộ nhớ; nó không phải là một nhật ký phục hồi bền vững |
| Thực thi pipeline | Các phiên bản đã được rà soát, đầu ra có giới hạn, hủy bỏ và báo cáo lần chạy bị gián đoạn | Các tác động bên ngoài bị gián đoạn không tự động chạy lại (replay) được |
| Kho lưu trữ trạng thái SQLite và outbox dữ liệu đo từ xa (telemetry) | Tính bền vững cục bộ và gửi dữ liệu có xác nhận độc lập | Biên nhận telemetry không phải là quorum của control plane cũng không phải bằng chứng về việc phục hồi cơ sở dữ liệu của workload |
| Cluster lease và đồng bộ cấu hình | Các epoch PostgreSQL, chuyển giao quyền điều phối quản trị (administrator leadership) và dừng managed stack có xác thực từ phía nhận cũng như phục hồi các ứng dụng được giữ lại | Mỗi tác động bổ sung đòi hỏi sự kiểm duyệt tiếp nhận từ chủ sở hữu tài nguyên của nó. Việc phân phối cấu hình và lịch sử lệnh có các yêu cầu tách biệt. |
| Các vai trò hiện có và `@omnitron-dev/access` | Phân cấp vai trò dùng chung và khớp quyền hạn | Ủy quyền theo phạm vi tài nguyên, ngân sách thực thi trực tiếp và cấp quyền theo từng bước cần được cưỡng chế; chỉ riêng tên vai trò không cung cấp được các cơ chế này |

Các ranh giới mã nguồn liên quan gồm `project/topology-control.ts`, `project/topology-state.ts`,
`project/stack-placement.ts`, `release/manifest.ts`, `services/node-deploy-lease.ts`,
`project/node-app-config.ts`, `cluster/leader-election.ts`, `cluster/cluster.rpc-service.ts`
và `packages/titan-pm/src/process-workflow.ts`.

Luồng dừng tiến trình từ xa hiện tại cũng cần một giao ước vòng đời được xác nhận từ node: việc ngắt kết nối peer của master hoặc xóa trạng thái cục bộ của nó không thể được tính là đã dừng các tiến trình từ xa. Không một quá trình di trú tự động nào được phép phụ thuộc vào lối tắt đó. Mọi chỉnh sửa mục tiêu đã chấp nhận đều được cô lập khỏi cấu hình thực thi cho đến khi có một luồng thực thi đáp ứng đầy đủ các ranh giới này.

## Mô hình tài nguyên {#resource-model}

Sử dụng một mô hình môi trường chuẩn hóa duy nhất. Các stack hiện có trở thành lớp tương thích của nó; không duy trì một bộ lập lịch môi trường không liên quan nằm song song bên cạnh trình quản lý stack.

| Tài nguyên | Định danh ổn định và ý nghĩa |
| --- | --- |
| Project | Ranh giới sở hữu; tên hiển thị có thể thay đổi mà không làm đổi định danh |
| Environment | `dev`, `test`, `stage`, `prod` hoặc một tên khác; chính sách phát hành, hạn mức (quota), binding và mục tiêu tính sẵn sàng |
| Workload | Ứng dụng/dịch vụ logic, tham chiếu artifact, runtime adapter, tài nguyên, readiness và giao ước trạng thái |
| Replica / allocation | Một phiên bản (revision) workload cụ thể được đặt trên một thể hiện node (node incarnation) kèm theo phần dự trữ tài nguyên |
| Node | Định danh máy đã đăng ký, thể hiện (incarnation) hiện tại, các năng lực đã xác thực và dung lượng đo được; địa chỉ của nó có thể thay thế |
| Node pool | Tài nguyên đủ điều kiện, miền lỗi (failure domain), chính sách dự phòng, ranh giới tin cậy và ngân sách cấp phát thêm (acquisition budget) |
| Service binding | Mối quan hệ consumer/provider logic được phân giải thành các endpoint thực tế và tham chiếu secret tại thời điểm thực thi |
| Data resource | Định danh lưu trữ, quyền sở hữu sao lưu/nhân bản, bằng chứng phục hồi, RPO và RTO |
| Route | Mối quan hệ lưu lượng truy cập hoặc xuất bản, chiến lược cập nhật và các điều kiện readiness |
| Operation | Nỗ lực bền vững nhằm hiện thực hóa một kế hoạch đã được rà soát, kèm theo các bước, biên nhận và trạng thái phục hồi |

Node ID, node incarnation, workload ID, replica slot và process PID là các thực thể tách biệt. Việc tái sử dụng một địa chỉ IP không được phép kế thừa thẩm quyền thực thi hay định danh ghi dữ liệu (writer identity) của một máy chủ đã chết. Một node thay thế phải đăng ký dưới dạng một incarnation mới và được xác thực trước khi kiểm duyệt tiếp nhận.

Trạng thái mong muốn (desired), đã kiểm duyệt tiếp nhận (admitted) và quan sát được (observed) là các phiên bản tách biệt:

- **Desired** mô tả mục tiêu mà một chủ thể có thẩm quyền đã chấp nhận.
- **Admitted** xác định chính xác kế hoạch, tập artifact, phiên bản chính sách và các phần dự trữ tài nguyên được phép tạo ra tác động.
- **Observed** chứa bằng chứng từ một chủ thể sở hữu (owner)/runtime, thời điểm quan sát và độ tươi mới của dữ liệu. Bằng chứng bị thiếu mang giá trị `unknown`, chứ không phải bằng 0, khỏe mạnh (healthy) hay đã dừng.

Mỗi tài nguyên có quyền sở hữu rõ ràng ở mức trường dữ liệu. Ý định được quản lý bởi Git không thể bị Console hoặc một agent âm thầm ghi đè. Console có thể đề xuất thay đổi đối với ý định đó, hoặc thao tác trên các trường được gán cho chính sách runtime. Quá trình kiểm duyệt tiếp nhận sẽ phân giải xung đột thay vì phó mặc cho bộ điều khiển nào ghi sau cùng.

## Từ máy tính cá nhân đến môi trường production {#from-a-laptop-to-production}

Môi trường phát triển sử dụng mã nguồn cục bộ và vòng phản hồi nhanh. Các môi trường test/stage/prod tiêu thụ các bản phát hành bất biến theo chính sách môi trường. Việc nâng cấp (promotion) lên production tham chiếu tới cùng một định danh artifact đã được xác thực thay vì build lại từ cây làm việc hiện tại của lập trình viên. Hãy tái sử dụng các giao ước [release manifest và xác thực](./releases.md) hiện có.

Một tập artifact phải xác định rõ phiên bản mã nguồn, tệp khóa phụ thuộc (dependency lock), nền tảng/kiến trúc, khả năng tương thích runtime, artifact ứng dụng, tập migration và schema cấu hình. Các secret vẫn là tham chiếu có phiên bản. Việc xoay vòng (rotation) secret hoặc thay đổi chính sách có thể làm mất hiệu lực một kế hoạch đang chờ xử lý mà không làm lộ giá trị trong digest hay giao diện người dùng.

Các frontend tĩnh đòi hỏi một lựa chọn tường minh: cấu hình tại thời điểm chạy (runtime configuration) với một bundle bất biến duy nhất, hoặc các biến thể được build và chứng thực riêng biệt trong cùng một release manifest. Một bundle dùng cho test đã nhúng sẵn endpoint không thể được tuyên bố là giống hệt từng byte với một bundle production khác. Tương tự, các bản build đa kiến trúc cũng lưu giữ các checksum riêng biệt trong cùng một bản phát hành.

Quá trình nâng cấp phiên bản đi qua các cổng kiểm soát (gate) đặc thù theo từng môi trường: xác thực artifact, dung lượng, tương thích dữ liệu, readiness của phiên bản ứng viên, smoke test và kiểm tra lưu lượng truy cập. Kết quả từ một node không thể chứng thực cho mọi replica. Cần lưu bền vững chính xác các số đo và điều kiện độ tươi mới đã dùng để kiểm duyệt tiếp nhận cho môi trường tiếp theo.

Chạy schema migration một lần duy nhất theo giao ước điều phối giữa Titan database và Kysera hiện có, không chạy lại ở từng replica. Ưu tiên các thay đổi theo mô hình expand/contract cho phép phiên bản ứng dụng cũ và mới chạy chồng lấn nhau. Thao tác rollback một bản phát hành phải đánh giá tường minh tính tương thích của schema và dữ liệu; việc đổi một symlink ứng dụng không thể hoàn tác một bản migration không thể đảo ngược.

## Phân bổ vị trí và dung lượng dự phòng {#placement-and-reserve-capacity}

Tách biệt tính khả thi khỏi việc xếp hạng. Một máy có tải nhẹ nhưng không tương thích không phải
là ứng viên. Sự phân biệt này cũng xuất hiện trong [mô hình lập lịch của Nomad](https://developer.hashicorp.com/nomad/docs/concepts/scheduling/how-scheduling-works):
công việc logic và phần cấp phát trên nút tách biệt nhau, các ràng buộc ứng viên được kiểm tra trước khi chấm điểm,
và các kế hoạch đồng thời đòi hỏi kiểm tra xung đột tiếp nhận.

Các bước kiểm tra tính khả thi bao gồm:

- Quyền hạn môi trường/nhóm tài nguyên (pool), danh tính và hóa thân (incarnation) của nút, trạng thái bảo trì/cách ly.
- Hệ điều hành, kiến trúc, phiên bản runtime và các năng lực thực thi/lưu trữ/mạng bắt buộc.
- CPU, bộ nhớ, đĩa, I/O và các tài nguyên đã khai báo khác, bao gồm cả các phần đặt chỗ đang chờ xử lý.
- Khả năng kết nối tới các dịch vụ bắt buộc, tính cục bộ của dữ liệu và các ràng buộc gắn kết lưu trữ.
- Phân tán miền lỗi, quy tắc chống đồng vị trí (anti-affinity), yêu cầu đặt cùng vị trí (co-location), cổng mạng và ngân sách khả dụng.
- Bằng chứng về dung lượng và tình trạng sức khỏe đủ mới; việc thiếu số đo không đồng nghĩa với nhàn rỗi.

Chỉ xếp hạng các ứng viên khả thi bằng một chính sách tất định và có phiên bản. Cân nhắc
khoảng dự phòng hiệu dụng, áp lực tài nguyên, tính cục bộ, phân tán miền lỗi, chi phí khởi động dự kiến
và chi phí vận hành. Công khai từng thành phần điểm số và ràng buộc bị từ chối trong kế hoạch.
Cơ chế phân xử hòa ổn định giúp ngăn chặn sự dịch chuyển không rõ nguyên nhân giữa các nút tương đương.

Việc hạch toán tài nguyên phải phân biệt giữa phần đặt chỗ được quản lý và tải không được quản lý. Không
trừ hai lần cả phần đặt chỗ lẫn mức sử dụng cho cùng một khối lượng công việc. Dành sẵn khoảng dự phòng
cho hệ điều hành và tính đến sự chồng chéo tạm thời trong quá trình triển khai cuốn chiếu. Làm mới số đo
tải không được quản lý và từ chối các kế hoạch cũ trước khi xác nhận đặt chỗ trong kho lưu trữ thẩm quyền.

Chỉ riêng tỷ lệ phần trăm CPU là không đủ: mức 90% trên số lượng lõi khác nhau không đại diện cho
cùng một dung lượng, và một dịch vụ bị giới hạn bộ nhớ không thể được phân bổ chỉ vì CPU đang rảnh. Phân biệt
giữa thực thi cưỡng chế cứng với hạch toán mang tính khuyến nghị. Một nút không có năng lực cô lập/thực thi
tài nguyên bắt buộc không thể lưu trữ khối lượng công việc có chính sách đòi hỏi đảm bảo đó.

Các nút dự phòng ấm đã được đăng ký, xác thực, khỏe mạnh, tương thích và đưa vào
danh mục kiểm kê trước khi sự cố xảy ra. Các máy nguội/không thể kết nối không phải là dung lượng
có thể sử dụng ngay lập tức. Chính sách nhóm tài nguyên phân biệt dự phòng khẩn cấp với dung lượng mở rộng thông thường
và ghi nhận lại khi quá trình khôi phục tiêu thụ phần dự phòng này.

Nếu không có nút ưu tiên nào đủ điều kiện, một chính sách khẩn cấp có giới hạn có thể cho phép phân bổ tạm thời
trên một nút hợp lệ khác kèm theo thời hạn cụ thể, trần tài nguyên và tác vụ khắc phục.
Nó vẫn phải đáp ứng các ràng buộc về bảo mật, dữ liệu và độ khả dụng tối thiểu. Không bao giờ âm thầm
thu hồi một dịch vụ quan trọng khác hoặc vượt quá hạn mức của nó chỉ để khiến kế hoạch có vẻ thành công.

## Khôi phục không xung đột chủ sở hữu {#recovery-without-competing-owners}

Mất kết nối RPC đồng nghĩa với mất khả năng quan sát. Một phân vùng mạng có thể để lại ứng dụng ban đầu
vẫn đang phục vụ người dùng hoặc ghi vào cơ sở dữ liệu của nó. Chỉ dựa vào bằng chứng đó để khởi chạy
một thực thể ghi đơn thay thế là không an toàn. Kubernetes cũng ghi nhận rủi ro danh tính tương tự
khi [cưỡng chế xóa một thực thể có trạng thái không thể liên lạc](https://kubernetes.io/docs/tasks/run-application/force-delete-stateful-set-pod/).

Trình tự khôi phục được quy định rõ ràng:

1. Phát hiện SLO không đạt hoặc quan sát đã lỗi thời; phân loại lỗi tiến trình, lỗi máy chủ,
   lỗi thành phần phụ thuộc, lỗi mặt phẳng điều khiển hoặc kết nối không xác định.
2. Áp dụng khử nhiễu (debounce), giãn thời gian thử lại (backoff) và ngân sách lỗi dùng chung. Cách ly một bản sửa đổi liên tục gặp sự cố
   hoặc thành phần phụ thuộc bị lỗi thay vì liên tục di chuyển mọi ứng dụng phụ thuộc.
3. Giành quyền thẩm quyền theo yêu cầu của hợp đồng trạng thái khối lượng công việc. Cô lập (fence) thực thể ghi trước đó
   khi cần thiết; chỉ riêng việc hết hạn thuê bao (lease) của bộ điều khiển không chứng minh được rằng tiến trình
   hay thao tác ghi bên ngoài của nó đã dừng.
4. Chọn và đặt chỗ nguyên tử một phần cấp phát thay thế khả thi.
5. Hiện thực hóa các tạo phẩm (artifact) và cấu hình đã xác minh. Chỉ khôi phục/gắn dữ liệu thông qua
   bộ điều hợp sở hữu và bằng chứng khôi phục đã khai báo của nó.
6. Khởi chạy và xác minh trạng thái sẵn sàng, danh tính, các thành phần phụ thuộc và tính nhất quán dữ liệu.
7. Công bố định tuyến/điểm cuối, rút lưu lượng cũ ở nơi có thể tiếp cận và xác nhận thay đổi.
8. Ghi nhận kết quả quan sát được, giải phóng các phần đặt chỗ lỗi thời và báo cáo mọi tài nguyên
   được giữ lại hoặc tác động chưa được giải quyết. Việc dọn dẹp là một hành động được tiếp nhận độc lập.

Một nút cũ quay trở lại sau sự cố phân vùng mạng sẽ bị cách ly để đối soát. Nó không thể
tự động đòi lại phần cấp phát cũ hoặc quyền ghi chỉ vì có cùng địa chỉ.
Tránh dao động chuyển ngược tự động (failback oscillation); việc di chuyển từ vị trí khẩn cấp về vị trí đích cuối cùng
đòi hỏi một kế hoạch khác và kiểm tra lại ngân sách khả dụng.

### Hợp đồng trạng thái {#state-contracts}

| Loại khối lượng công việc | Bằng chứng khôi phục bắt buộc |
| --- | --- |
| Trình xử lý yêu cầu phi trạng thái | Tạo phẩm đã xác minh, bản sao sẵn sàng, tư cách thành viên định tuyến và hành vi yêu cầu an toàn khi trùng lặp |
| Worker hàng đợi/định kỳ | Quyền sở hữu thuê bao/chiếm quyền (lease/claim), ngữ nghĩa xác nhận (acknowledgment) và tính bất biến (idempotency) hoặc khử trùng lặp cho các tác động |
| Thực thể ghi đơn | Bằng chứng cô lập (fencing) được cơ quan thẩm quyền dữ liệu/tài nguyên chấp nhận trước khi thực thể ghi khác khởi chạy |
| Cơ sở dữ liệu nhân bản | Nhiệm kỳ/nút trưởng được bộ điều hợp xác nhận, vị trí nhân bản, chính sách đa số (quorum) và cô lập nút chính cũ |
| Dịch vụ khôi phục từ bản sao lưu | Bản sao lưu/mã kiểm tra (checksum) đã xác minh, hoàn tất khôi phục, vị trí phát lại và giới hạn mất dữ liệu được chấp nhận rõ ràng |
| Trạng thái cục bộ trên nút không có nguồn khôi phục | Chặn phân bổ kèm lý do thiếu dữ liệu chính xác |

RPO và RTO là các mục tiêu được khai báo, không phải lời hứa suy diễn từ tình trạng sức khỏe của một container.
Hãy đo lường khả năng khôi phục thực tế dựa trên chúng. PostgreSQL, Redis, lưu trữ đối tượng và các dịch vụ
có trạng thái khác đều giữ giao thức khôi phục riêng. Đừng thay thế các giao thức đó bằng việc sao chép
phân vùng lưu trữ chung chung hoặc nhầm lẫn giữa nhân bản giám sát với nhân bản dữ liệu ứng dụng.

## Mở rộng quy mô ở đúng cấp độ {#scaling-at-the-correct-level}

Titan PM kiểm soát mức độ đồng thời của nhóm tài nguyên cục bộ. Omnitron kiểm soát các phần cấp phát trên toàn cụm máy và
tổng dung lượng khối lượng công việc. Mỗi biến quyết định chỉ có một chủ sở hữu. Chính sách cụm máy
thiết lập ngân sách worker cho mỗi phần cấp phát để các bộ điều khiển cục bộ và toàn cục độc lập không thể
nhân chồng các quyết định mở rộng của nhau.

Sử dụng tín hiệu khối lượng công việc song song với áp lực tài nguyên: các phân vị độ trễ, tuổi/độ sâu hàng đợi,
thông lượng, độ bão hòa vòng lặp sự kiện, chi phí khởi động và ngân sách lỗi. Các chính sách giới hạn số bản sao
tối thiểu và tối đa, tốc độ thay đổi, cửa sổ ổn định, thời gian làm nguội (cooldown) và tổng chi phí tài nguyên.
Một hàng đợi tăng cao do cơ sở dữ liệu không khả dụng không được phép kích hoạt tạo worker không giới hạn.

Các chỉ số không xác định/lỗi thời sẽ chặn việc thu hẹp quy mô. Quá trình làm nóng và trạng thái sẵn sàng quyết định liệu một bản sao mới
có đủ điều kiện để đo lường hay không. Nhiều tín hiệu đòi hỏi các quy tắc kết hợp rõ ràng.
Kubernetes HPA cung cấp một [tài liệu tham khảo hữu ích về sự thận trọng khi thiếu chỉ số và cơ chế ổn định](https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/);
Omnitron phải công khai các đầu vào quyết định và giới hạn của riêng mình thay vì sao chép mù quáng một công thức phần trăm.

Tách biệt việc mở rộng khối lượng công việc khỏi việc thu nạp nút mới. Trước tiên hãy dùng dung lượng đã đăng ký phù hợp;
sau đó tiêu thụ phần dự phòng được phê duyệt. Việc cấp phát máy theo nhà cung cấp cụ thể là tùy chọn và
đòi hỏi chính sách chi phí, thông tin xác thực và miền lỗi riêng. Các khối lượng công việc trên máy vật lý (bare-metal), máy ảo và
nền tảng container vẫn có thể biểu diễn được mà không bắt buộc tích hợp đám mây.

## Thao tác bền vững và tính sẵn sàng của mặt phẳng điều khiển {#durable-operations-and-control-plane-availability}

Nhật ký thao tác ghi lại ý định bất biến và mọi bước chuyển trạng thái. Bản ghi tối thiểu
bao gồm ID thao tác/bước, tác nhân/ủy quyền, ID và hóa thân (incarnation) mục tiêu, thế hệ (generation) mong muốn,
mã băm (digest) tạo phẩm và đối số, phiên bản chính sách, các phần đặt chỗ tài nguyên,
kỷ nguyên thẩm quyền (authority epoch), thời hạn, lần thử, các tác động dự kiến và hợp đồng khôi phục.

Lưu trữ nguyên tử việc tiếp nhận, đặt chỗ, trạng thái thao tác và mục hộp thư đi điều phối (dispatch-outbox).
Phản hồi bị mất được đối soát bằng ID thao tác. Việc thử lại truyền tải qua mạng có thể lặp lại một
yêu cầu; biên nhận bền vững của nút giúp phân biệt điều đó với một tác động mới.
Không hứa hẹn thực thi bên ngoài chính xác một lần (exactly-once): các bộ điều hợp phải khử trùng lặp một
ID tác động ổn định hoặc xác định kết quả hiện có của nó trước khi thử lại lần nữa.

Các trạng thái thao tác hữu ích là `planned`, `admitted`, `executing`, `verifying`, `succeeded`,
`failed`, `cancelling`, `cancelled`, `compensating`, `compensated`, `unknown` và
`needs-intervention`. Quá thời hạn có thể dẫn đến trạng thái `unknown`. Việc hủy bỏ chỉ là một yêu cầu cho đến khi
bộ thực thi xác nhận những gì đã dừng. Bồi hoàn là một thao tác tách biệt với biên nhận và lỗi riêng;
nó không được phép chạy đồng thời với một tác động chưa được giải quyết.

Tái sử dụng và tách các cơ chế quy trình công việc (workflow) hiện có của Titan thành một tiện ích thực thi bền vững
tùy chọn khi các hợp đồng lưu trữ/đối soát của chúng được triển khai. Giữ cho lớp giao diện PM trong tiến trình
hiện tại tương thích. Không đưa thêm một trình chạy DAG khác vào Omnitron, một bộ lập lịch khác vào Console,
hoặc một tuyên bố quy trình bền vững nhưng lại được hậu thuẫn bằng một bảng ánh xạ trong bộ nhớ.

Kho lưu trữ thẩm quyền hỗ trợ hai chế độ rõ ràng:

| Chế độ | Đảm bảo và giới hạn |
| --- | --- |
| Cục bộ / bộ điều khiển đơn | Giao dịch SQLite và biên nhận bền vững trên một thẩm quyền; các khối lượng công việc hiện có vẫn tồn tại khi bộ điều khiển khởi động lại, nhưng mất máy thẩm quyền đòi hỏi phải khôi phục |
| Bộ điều khiển HA | Một lịch sử giao dịch có thẩm quyền duy nhất, tiếp nhận so sánh-và-tráo (compare-and-swap), các kỷ nguyên cô lập (fencing epoch) đơn điệu và ngữ nghĩa chuyển đổi dự phòng được chứng nhận; không thay đổi trạng thái nếu không có thẩm quyền |

Nhà cung cấp HA có thể sử dụng một hệ thống PostgreSQL vận hành độc lập thông qua
Titan database/Kysera khi cấu hình nhân bản/chuyển đổi dự phòng của nó đáp ứng hợp đồng đó.
Một nhà cung cấp dựa trên đồng thuận đã được khẳng định (tùy chọn) là một bản triển khai khác, không phải một
thành phần phụ thuộc bắt buộc mới. Đừng xây dựng một thuật toán đồng thuận đơn giản hóa thứ hai xoay quanh
lớp bầu chọn hiện tại. Năng lực của kho lưu trữ phải được xác minh, không suy diễn từ
tên sản phẩm. [Các đảm bảo được ghi nhận của etcd](https://etcd.io/docs/v3.6/learning/api_guarantees/)
minh họa lý do tại sao đọc có thẩm quyền, ghi đã xác nhận và theo dõi bất đồng bộ là những đảm bảo khác nhau.

Các kỷ nguyên thực thi được kiểm tra và lưu giữ bởi chủ sở hữu tác động. Một JWT hợp lệ hoặc
niềm tin của bộ điều khiển rằng nó là nút trưởng là không đủ. Việc khôi phục trạng thái trên một nút,
khôi phục kho lưu trữ thẩm quyền và đăng ký lại nút đòi hỏi đối soát hóa thân/kỷ nguyên rõ ràng.
Kho điều khiển và đường dẫn khởi tạo (bootstrap) của nó không thể chỉ phụ thuộc vào một
ứng dụng mà bộ điều khiển đang không khả dụng phải khởi chạy trước tiên.

## Bảo mật và ngang bằng quyền với tác tử {#security-and-agent-parity}

Mở rộng hệ thống vai trò/quyền hạn hiện có; không thêm danh sách cho phép chỉ dành riêng cho tác tử (agent). Phạm vi tài nguyên
bao gồm tổ chức/dự án, môi trường, khối lượng công việc, nhóm nút (node pool), tài nguyên dữ liệu và
thao tác. Các năng lực phân biệt giữa đọc, thiết kế, tiếp nhận, thực thi, hủy bỏ,
nâng cấp (promote), rút tải (drain), thay đổi chính sách và hủy bỏ các tài nguyên được giữ lại.

Thẩm quyền hiệu lực của một tác tử là phần giao của các quyền hiện tại của chủ sở hữu,
sự ủy quyền, phạm vi theo từng lượt chạy, thời hạn, ngân sách và chính sách. Sự phê duyệt đáp ứng một điều kiện
phê duyệt bắt buộc; nó không cấp thêm quyền bị thiếu. Kiểm tra lại thẩm quyền tại thời điểm tiếp nhận
và ở mọi tác động đặc quyền. Việc thu hồi ngăn chặn các tác động trong tương lai và kích hoạt chính sách
kiềm chế đã khai báo đối với công việc đang thực thi. Xem [các thao tác được ủy quyền](./agents.md).

Nút đăng ký bằng danh tính máy và một mối quan hệ tin cậy đã được xác minh. Gắn kết danh tính truyền tải
với ID nút gửi; xác thực các thông điệp bầu chọn/điều khiển; giới hạn phạm vi thông tin xác thực
thực thi ngắn hạn theo đối tượng tiếp nhận (audience), tài nguyên, thao tác và kỷ nguyên. Thay thế sự phụ thuộc vào
các tuyên bố thành viên ẩn danh và bí mật ký nút tái sử dụng rộng rãi trước khi tự động hóa HA.

Các kế hoạch công khai tác động và danh tính tài nguyên mà không kèm giá trị bí mật. Các bí mật được giải quyết
bởi broker đặc quyền khi thực thi và được che giấu khỏi nhật ký, biên nhận và dữ liệu xuất. Một
thao tác SSH/script tùy ý mang theo thẩm quyền hệ điều hành của tài khoản mục tiêu; nó không thể
kế thừa quyền hạn hẹp “sửa một dịch vụ” chỉ nhờ được bọc bên trong một lời gọi API.

Nhật ký kiểm toán ý định đi trước tác động và kết quả đi sau bước xác minh. Một bản sao kiểm toán có thể tìm kiếm
có thể tạm thời không khả dụng nếu nhật ký thẩm quyền bền vững đã ghi nhận thao tác;
sự cố của nhật ký thẩm quyền sẽ chặn các tác động mới. Xuất nhật ký kiểm toán bảo mật tới một
đích độc lập theo chính sách lưu giữ. Một bảng chỉ nối thêm (append-only) cục bộ không thể chống giả mạo
trước quản trị viên máy chủ.

## Tương tác sản phẩm {#product-interaction}

Không gian làm việc môi trường trong Console cần hiển thị liên tục phạm vi, generation mong muốn và trạng thái sức khỏe hiện tại mà không lặp lại các tiêu đề lớn. Cung cấp các góc nhìn về workload logic, vị trí triển khai vật lý, phụ thuộc dữ liệu và định tuyến trên cùng một mô hình tài nguyên. Kiểu đường nối và bằng chứng trong trình kiểm tra (inspector) giúp phân biệt rõ các mối quan hệ đã khai báo, đã quan sát và chưa xác định.

Khi chọn một môi trường, giao diện sẽ hiển thị bản phát hành đã xác minh, tính khả dụng, áp lực dung lượng/dự phòng và các thao tác đang hoạt động. Việc chỉnh sửa một workload sẽ mở một trình kiểm tra gọn nhẹ cho replicas, yêu cầu tài nguyên, runtime, bindings và chính sách. Thao tác kéo thả vị trí triển khai sẽ tạo ra một đề xuất nháp; chỉ kế hoạch đã được rà soát và chấp nhận mới có thể thực thi thay đổi đó.

Phần rà soát trình bày các node được chọn và bị loại, mức chênh lệch tài nguyên, lưu lượng bị ảnh hưởng, tác động đến tính khả dụng, yêu cầu khôi phục dữ liệu và giới hạn hoàn tác bù trừ (compensation). Quá trình thực thi hiển thị tiến độ bước thực tế, dấu thời gian và biên nhận. Các tác vụ chưa rõ trạng thái vẫn được giữ hiển thị cùng hành động chẩn đoán an toàn tiếp theo. Không hiển thị phần trăm giả cho những thao tác không thể ước lượng thời lượng.

Sử dụng cơ chế quản lý tiêu điểm (focus) của Prism/MUI, các trình kiểm tra đáp ứng linh hoạt và lệnh bàn phím. Cùng một hệ thống ID thao tác ngữ nghĩa và lỗi có cấu trúc sẽ điều khiển cả CLI JSON và công cụ agent. Các góc nhìn đã lưu, phím tắt và bố cục topo là tùy chọn người dùng; chúng không làm biến đổi hạ tầng. Ưu tiên cập nhật sự kiện tăng dần và các lượt đọc danh mục được gộp lại thay vì thăm dò toàn bộ cụm máy chủ một cách riêng lẻ từ từng bảng điều khiển.

## Ingress phân tán và công bố dịch vụ {#distributed-ingress-and-service-publication}

Mô hình hỗ trợ gateway, dịch vụ gốc (origin), worker bảo vệ và bộ điều khiển công bố như các workload và mối quan hệ định kiểu thông thường. Tách biệt biên lưu lượng (traffic edge) khỏi biên điều khiển/công bố (control/publication edge): bộ công bố Onionbalance không phải là một HTTP proxy nằm trên đường đi của request. Tài liệu [thiết kế](https://tpo.pages.torproject.net/onion-services/onionbalance/design/) của nó định hình ranh giới adapter đó. Cơ chế phòng vệ introduction-point của Tor và thử thách HTTP proof-of-work là hai cơ chế khác nhau, với các chỉ số đo lường và chính sách riêng biệt.

Các adapter định tuyến khai báo các bước kiểm tra cập nhật/khôi phục an toàn, lan truyền và mức độ sẵn sàng. Dung lượng dự phòng và miền lỗi độc lập cũng được áp dụng cho các worker bảo vệ. Tải bảo vệ không được phép tiêu thụ hết tài nguyên cuối cùng của control plane hoặc âm thầm bỏ qua cơ chế cô lập dịch vụ gốc. Mỗi adapter tùy chọn phải báo cáo chính xác các năng lực mà nó thực sự triển khai.

## Các cổng bàn giao {#delivery-gates}

| Giai đoạn | Kết quả bắt buộc trước khi kích hoạt |
| --- | --- |
| Quan sát và không gian làm việc đích | Bằng chứng gắn định danh node; trạng thái chưa xác định; schema đóng; bảo vệ chỉnh sửa đồng thời; không biến đổi runtime ngầm định |
| Thực thi bền vững | Nhân workflow dùng chung, các bước/outbox/biên nhận được lưu bền vững, trạng thái bất định tường minh, quyền sở hữu hiệu ứng được xác thực theo node, tên an toàn khi cấp phát và vòng đời từ xa có phạm vi rõ ràng |
| Triển khai vị trí và sửa chữa không trạng thái | Đặt chỗ trước (reservation), dung lượng cập nhật mới, miền lỗi, mức độ sẵn sàng/định tuyến, thực thi có hàng rào chặn (fenced), sử dụng dự phòng có giới hạn và khôi phục khi khởi động lại |
| Khôi phục có trạng thái | Adapter theo từng dịch vụ; bản sao lưu/nhân bản đã kiểm thử; bằng chứng RPO/RTO; cô lập tiến trình ghi cũ (fencing); từ chối khi bằng chứng chưa đủ |
| Thẩm quyền HA | Ngữ nghĩa lưu trữ đã chứng nhận, kiểm thử tranh chấp đa controller, epoch bền vững, xử lý phân mảnh mạng và khởi tạo/khôi phục độc lập |
| Mở rộng thích ứng và cấp phát thêm tài nguyên | Chính sách đa tín hiệu đã ổn định, điều phối ngân sách cục bộ/toàn cục, giới hạn chi phí, an toàn khi thu hẹp và các quyết định có thể giải thích |

Mặc định chỉ thực hiện quan sát và các kế hoạch đã rà soát. Chỉ bật các hành động tự động có giới hạn cho từng môi trường sau khi adapter và chính sách tương ứng đã vượt qua cổng kiểm soát của mình. Một thao tác không được hỗ trợ phải là một lời từ chối năng lực tường minh, không phải một lần triển khai “thành công” dang dở.

Ma trận xác minh phải bao gồm các tình huống: mất request/response, gửi trùng lặp, sập hệ thống trước/sau khi commit, thay thế node tại cùng địa chỉ, phân mảnh mạng và leader cũ lỗi thời, lệch đồng hồ hệ thống, đầy đĩa, quyền cấp phát hết hạn/bị thu hồi, chỉ số lỗi thời, xung đột cổng, đặt chỗ đồng thời, artifact lỗi, migration thất bại, handler phản hồi trễ, hoàn tác bù trừ thất bại và sự quay lại của một tiến trình ghi cũ. Thực hành cùng các kịch bản này qua cả CLI và Console, đồng thời chứng minh các ứng dụng không liên quan vẫn tiếp tục chạy trong quá trình nâng cấp control plane.

Một bản triển khai ban đầu có thể phát hành khi tập năng lực được công bố đã được xác minh, các trường hợp chưa hỗ trợ được nêu rõ ràng và quy trình khôi phục tái lập được bằng chứng đã lưu. Chất lượng công nghiệp nằm ở sức mạnh và sự minh bạch của các đảm bảo đó, chứ không phải số lượng nút điều khiển hay adapter được mở ra cùng một lúc.

## Kiểm toán và thiết kế triển khai đa dự án {#multi-project-deployment-audit-and-design}

Control plane sử dụng đăng ký dự án để xác định quyền sở hữu, stack cho môi trường dự kiến, mã băm (digest) của manifest cho artifact, cùng danh tính node và owner epoch cho quá trình thực thi. Người vận hành và agent đều sử dụng chung các phương thức Netron đã xác thực. Một máy đích có thể lưu trữ nhiều dự án. Hạ tầng dùng chung cần có chủ sở hữu và các bên sử dụng được khai báo tường minh.

| Ranh giới | Hành vi đã triển khai | Hệ quả vận hành |
| --- | --- | --- |
| Mã nguồn và bản dựng | Một yêu cầu dựng (build) được gửi lên sẽ ghim phiên bản của dự án và SDK. Controller lập lịch các dự án khác nhau vào các khe (slot) có giới hạn. Mỗi tác vụ tự quản lý log, thao tác hủy và thư mục dựng của riêng mình. | Một nhóm khác có thể gửi yêu cầu trong khi một bản dựng đang chạy. Việc gửi trùng lặp cho cùng một dự án sẽ trỏ tới tác vụ hiện có của nó. |
| Năng lực bộ dựng | Các tác vụ chờ theo thứ tự FIFO trên controller khi các khe đã đầy. Bản ghi tác vụ tồn tại xuyên suốt quá trình thay thế controller. | CLI và Console hiển thị các trạng thái: đang xếp hàng, đang chạy, đã dừng, thất bại, bị gián đoạn và đã hoàn thành. Khi thiếu biên nhận hoàn thành thì cần kiểm tra lại. |
| Truyền tải artifact | Bản dựng trên controller có thể công bố các artifact đã kiểm tra lên kho lưu trữ tương thích S3 được cấu hình và ghi lại mã băm chỉ mục. Quá trình kéo về sẽ xác minh tệp dựa trên chỉ mục và chấp nhận manifest trước khi hiển thị bản phát hành trong danh mục tiếp nhận. | Bộ dựng và controller triển khai phải có quyền truy cập vào cùng một kho lưu trữ. Một endpoint MinIO loopback trên từng máy chủ có thể trỏ tới các bucket khác nhau. |
| Chấp nhận tại máy đích | Bước kiểm tra bản phát hành và khởi chạy stack dùng chung các bước kiểm tra mã nguồn, cổng kiểm soát, runtime và vị trí triển khai. Một ứng dụng đóng băng sẽ tự cung cấp SDK riêng. | Môi trường kiểm thử và sản xuất có thể có vị trí triển khai khác nhau. Cần chẩn đoán tình trạng thiếu dữ liệu bản phát hành, đầu vào mã nguồn khác nhau và runtime không tương thích trước khi thay đổi tiến trình. |
| Quyền sở hữu biến đổi | Controller lấy các hợp đồng thuê triển khai (lease) có thể gia hạn cho các node bị ảnh hưởng. Một lệnh từ xa chưa rõ kết quả vẫn giữ hàng rào thực thi (execution fence) xuyên suốt khi mất kết nối. | Các node riêng biệt cho phép các tiến trình ghi độc lập. Các biến đổi gốc (native) trên một máy chủ dùng chung hiện được tuần tự hóa. Một triển khai bất biến có thể chờ bên đang nắm giữ được xác định trong khi giải phóng toàn bộ lease của các máy đích khác. Khi quá thời gian chờ, cần quan sát trạng thái của thao tác trước đó. |
| Dữ liệu và hoàn nguyên | Checksum của migration, lịch sử triển khai, bằng chứng khởi chạy runtime và mức độ sẵn sàng của ứng dụng là các quan sát tách biệt nhau. | Chỉ áp dụng lại một artifact đã xác minh trước đó sau khi kiểm tra tính tương thích dữ liệu của nó. Một migration dạng bổ sung (additive) có thể vẫn tồn tại sau khi hoàn nguyên. Một tiến trình cũ không có chứng thực sẽ hiển thị là chưa báo cáo. |
| Giám sát tiến trình | Một owner thường trú duy trì các tiến trình ứng dụng sống xuyên suốt quá trình chuyển giao backend tương thích. Việc thay thế owner có vòng đời và các bước kiểm tra năng lực riêng. | Một nhóm ứng dụng có thể triển khai lên node tương thích trong khi nhóm khác đánh giá bản cập nhật nền tảng. Việc thay thế một owner dùng chung đòi hỏi khung bảo trì riêng đã được rà soát. |

### Cô lập trên máy chủ dùng chung {#isolation-on-a-shared-host}

Node tiếp nhận lưu giữ khai báo hạ tầng, trạng thái quan sát và thông tin xác thực dịch vụ cho từng dự án và stack. Các controller hiện tại chỉ yêu cầu thông tin xác thực cơ sở dữ liệu, bộ nhớ đệm và lưu trữ đã được khai báo cho đợt triển khai đó. Một yêu cầu thông tin xác thực không có phạm vi (scope) sẽ bị từ chối trên node đang lưu trữ nhiều cấp phát. Tên container, các cổng công bố bị trùng lặp và nguồn gắn kết (mount source) dùng chung với người dùng có quyền ghi sẽ xung đột với cấp phát đã đăng ký khác. Các điểm gắn kết chỉ đọc dùng chung vẫn có thể sử dụng. Một thực thể hạ tầng đơn phạm vi đã xác minh được kế thừa khi chuyển giao có thể tiếp tục phục vụ stack ban đầu của nó.

Một khe dựng cô lập việc lập lịch, hủy bỏ và thư mục dựng. Mã nguồn dự án đã đăng ký vẫn chạy dưới tài khoản hệ điều hành của bộ dựng. Hãy sử dụng các bộ dựng và tài nguyên kiểm thử tách biệt cho những dự án không tin cậy lẫn nhau. Vai trò vận hành controller hiện bao trùm các dự án đã đăng ký. Việc cấp phát node và hạ tầng có quyền ghi vẫn sử dụng lease ở cấp máy chủ. Cơ chế khôi phục ứng dụng được giữ lại trong một cụm đã đăng ký có các thao tác được ký tách biệt. Adapter triển khai của nó yêu cầu hàng rào chặn phía nhận (recipient fencing) trước khi có thể chấp nhận một bản phát hành từ xa mới.

### Yêu cầu cho các thao tác độc lập trên máy chủ dùng chung {#requirements-for-independent-operations-on-a-shared-host}

Lease ghi gốc (native) độc quyền hiện tại cũng bảo vệ các thao tác toàn cục trên máy chủ như cấp phát dịch vụ thực thi hoặc thay đổi ingress. Để rút ngắn phạm vi khóa này một cách an toàn, bên nhận phải chứng minh được tập ghi (write set) của mọi biến đổi. Các khe ứng dụng và thông tin xác thực thuộc về một dự án và stack. Một cổng công bố thuộc về một địa chỉ gắn kết và giao thức cụ thể. Một migration cơ sở dữ liệu thuộc về một cơ sở dữ liệu vật lý và không gian tên migration. Một dịch vụ hệ thống hoặc volume dùng chung có một chủ sở hữu được khai báo. Nhiều controller phải giành quyền các tài nguyên đó theo một thứ tự tất định và xác thực lại quyền sở hữu tại bên nhận trước khi áp dụng biến đổi.

Một thao tác triển khai cần lưu giữ danh tính khởi tạo đã xác thực, dự án và stack, manifest bất biến và lựa chọn trước đó, owner epoch đã quan sát, tập tài nguyên và các biên nhận theo từng pha. Quá trình khôi phục trước tiên sẽ quan sát từng hiệu ứng đã hoàn tất. Một worker có thể thử lại thao tác đọc hoặc tải lên định địa chỉ theo nội dung (content-addressed). Việc lặp lại một migration, dừng tiến trình hay chuyển đổi lưu lượng chưa chắc chắn đòi hỏi phải đối soát với dịch vụ sở hữu. Client có thể kết nối lại an toàn vào cùng một ID thao tác.

Quá trình dựng hiện tại chạy trên controller hoặc trong một bộ dựng CI gốc (native) được cấu hình tường minh. Để tự động điều hướng một bản dựng tới một worker Linux đã đăng ký, cần có môi trường dựng được khai báo, chính sách tin cậy, giới hạn tài nguyên và một phiên bản mã nguồn có tính di động. Máy phát triển có thể là nguồn duy nhất chứa một commit riêng tư. Worker phải xác minh phiên bản Git và khóa registry được cung cấp trước khi thực thi mã dự án trong môi trường dựng của mình. Thông tin xác thực đang hoạt động của ứng dụng phải nằm ngoài môi trường đó.

### Các kịch bản nghiệm thu {#acceptance-scenarios}

* Gửi hai dự án, hủy tác vụ thứ ba đang xếp hàng, và quan sát tiến trình cũng như trạng thái thoát độc lập trên CLI và Console.
* Thay thế controller sau khi manifest cuối cùng đã được ghi và trước khi kết quả tác vụ được trả về. Khôi phục kết quả từ manifest. Nếu manifest không tồn tại, hiển thị trạng thái gián đoạn.
* Thử thực hiện một thao tác ghi thứ hai vào một máy đích đang bị chiếm giữ. Báo cáo bên đang nắm giữ và phạm vi mà không phát hành thêm biến đổi nào khác. Một đợt triển khai tới máy đích tách rời vẫn có thể tiếp tục.
* Ngắt liên kết RPC sau khi gửi yêu cầu thay đổi trạng thái và trước khi nhận phản hồi. Giữ nguyên hàng rào chặn (fence), kết nối lại và kiểm tra hiệu ứng đã ghi nhận trước khi tiếp tục.
* Thực thi các bước chuyển đổi xuôi và ngược trên tệp thực thi Node và ABI thực tế. Xác minh độc lập artifact đã chấp nhận, mức độ sẵn sàng của ứng dụng, sổ cái migration cơ sở dữ liệu và lưu lượng đã được khôi phục.
