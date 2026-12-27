---
id: "vi/omnitron/workflow-runtime"
slug: "/vi/docs/omnitron/workflow-runtime"
title: "Runtime tự động hóa — thiết kế"
description: "Đề xuất hợp đồng thực thi cho tự động hóa trực quan có kiểu, workflow bền vững, agent riêng tư và các dự án vận hành độc lập."
locale: "vi"
canonicalId: "omnitron/workflow-runtime"
canonicalSha256: "eccc4b83fca20b1d"
---

# Một hệ thống tự động hóa, từ ý định đến khôi phục {#one-automation-system-from-intent-to-recovery}

:::info{title="Đề xuất thiết kế — 16 tháng 11 năm 2026"}
Để sử dụng tính năng tự động hóa đã hoạt động trong 0.4.15, hãy bắt đầu với [Luồng sự kiện](./flows.md) hoặc [Pipeline](./automation.md). Đề xuất này đề cập đến cơ chế chờ bền vững (durable waits), phát lại (replay) và các bảo đảm thực thi khác vượt ra ngoài những tính năng đã phát hành đó. [Agent Studio](./studio.md) giải thích cách một nhóm đề xuất công việc cho controller.
:::

Một hệ thống tự động hóa hữu ích kết nối các sự kiện, dữ liệu, mã nguồn và quyết định của con người.
Một hệ thống đáng tin cậy còn giải thích được điều gì đã xảy ra sau sự cố, những thay đổi nào
có thể lặp lại và ai được quyền phê duyệt hành động tiếp theo. Mục tiêu của Omnitron là
cung cấp lộ trình hoàn chỉnh đó trên hạ tầng do người vận hành tự kiểm soát.

Mục tiêu hướng tới rộng hơn một tập hợp các node tích hợp: tạo một dịch vụ,
vận hành nó, tự động hóa các quy trình nghiệp vụ của nó và để các agent cải thiện nó
trong cùng một mô hình thẩm quyền và bằng chứng tường minh. Độ phủ rộng phải đến từ việc kết hợp
một tập nhỏ các thành phần nguyên thủy (primitive) đáng tin cậy, chứ không phải từ một engine riêng biệt cho từng giao diện.

## Những gì chúng ta phải đáp ứng và những gì phải chứng minh {#comparison}

Tài liệu tham chiếu được rà soát vào ngày 16 tháng 11 năm 2026. Nội dung dưới đây là bảng
so sánh yêu cầu, không phải kết quả benchmark hay tuyên bố rằng Omnitron
đã vượt trội hơn các sản phẩm này. Phiên bản và cấu hình triển khai
đóng vai trò quan trọng. Một số sản phẩm tham chiếu hỗ trợ self-host; quyền riêng tư không tự động được bảo đảm
chỉ bằng nhãn gọi đó.

| Năng lực tham chiếu | Mức cơ bản Omnitron phải đáp ứng | Điều kiện nghiệm thu bổ sung được đề xuất |
| --- | --- | --- |
| [Luồng thông điệp và subflow tái sử dụng của Node-RED](https://nodered.org/docs/user-guide/editor/workspace/subflows) | Sự kiện, khả năng kết hợp, kết nối dễ hiểu và định nghĩa tái sử dụng được | Cổng có kiểu dữ liệu, hợp đồng subflow được đánh phiên bản và hành vi quá tải có giới hạn hiển thị trước khi triển khai |
| [Ngữ cảnh theo phạm vi của Node-RED](https://nodered.org/docs/user-guide/context) | Trạng thái phù hợp cho cấp độ node, flow và dùng chung | Tính bền vững và cô lập tường minh cho mọi kho lưu trữ trạng thái; khôi phục trạng thái phải bảo toàn đúng điểm khôi phục đã công bố |
| [Logic luồng của n8n](https://docs.n8n.io/build/flow-logic.md) | Rẽ nhánh, hợp nhánh (join), vòng lặp, chờ, workflow con và nhánh xử lý lỗi | Ngữ nghĩa đồng nhất qua các điểm vào trực quan, CLI và agent, bao gồm cả các kết quả bên ngoài không chắc chắn |
| [Thực thi hàng đợi của n8n](https://docs.n8n.io/hosting/scaling/queue-mode/) | Tách biệt ingress và worker có khả năng mở rộng | Lập lịch công bằng theo từng dự án, quyền sở hữu có rào chắn (fenced ownership) và không có khóa toàn cục giữa các dự án độc lập |
| [Biên soạn mã và luồng của Windmill](https://www.windmill.dev/docs/flows/flow_editor) | Các bước mã có kiểu, kết hợp trực quan và phụ thuộc có thể kiểm tra | Định nghĩa chuẩn có tính di động với diff ngữ nghĩa và chuyển đổi khứ hồi (round-trip) được xác minh cho tập con được hỗ trợ |
| [Quyết định tạm dừng của Windmill](https://www.windmill.dev/docs/flows/flow_approval) | Tiếp nhận đầu vào bền vững từ con người mà không chiếm dụng worker | Quyết định gắn chặt với đúng kế hoạch, tác nhân, bản sửa đổi đích và thời hạn; mọi thay đổi về tác động (effect) đều làm mất hiệu lực phê duyệt |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Tác vụ agent, rẽ nhánh, trạng thái dùng chung và quyết định của con người | Các mô hình hoạt động trong cùng phạm vi cấp quyền, ngân sách và xác minh độc lập như mọi tác nhân khác |
| [Thực thi workflow của Temporal](https://docs.temporal.io/workflow-execution) và [hành động của Restate](https://docs.restate.dev/foundations/actions) | Thực thi có khả năng khôi phục với xử lý tường minh cho các hành động bên ngoài | Tái sử dụng hợp đồng của Xec và Omnitron; chứng minh hành vi tại ranh giới tác động thực tế, không chỉ ở tiến trình đồ thị |

Độ phủ connector, độ tin cậy và tính dễ sử dụng là những thước đo tách biệt. Một
tập nhỏ các adapter đúng đắn không đồng nghĩa với một danh mục tích hợp trưởng thành.
Ngược lại, một bảng thành phần lớn cũng không bảo đảm khả năng khôi phục an toàn. Hãy công bố cả
độ phủ lẫn giới hạn thay vì che giấu chúng trong một điểm số so sánh duy nhất.

## Hợp đồng thực thi {#execution-contract}

[Kiến trúc studio](./studio.md#one-execution-path) nắm giữ ranh giới giữa các tầng:
Xec cung cấp các primitive thực thi di động; Omnitron cung cấp cơ chế điều phối vị trí,
thẩm quyền và điều phối bền vững; Netron truyền tải các lời gọi và luồng có kiểu;
Prism trình bày các hợp đồng tương tự. Hãy mở rộng các thành phần sở hữu đó thay vì thêm một
bộ lập lịch canvas hay một engine thực thi agent riêng biệt.

Ba dạng khối lượng công việc dùng chung cơ chế tiếp nhận (admission), tác động (effect), hạn mức (quota) và quan sát
nhưng vẫn giữ ngữ nghĩa vòng đời riêng biệt:

| Dạng | Đơn vị công việc | Hoàn tất và khôi phục |
| --- | --- | --- |
| Workflow hữu hạn | Một đầu vào và một định nghĩa được ghim | Kết quả kết thúc hoặc một trạng thái đang chờ, bị chặn hay chưa xác nhận tường minh |
| Bộ xử lý sự kiện | Một luồng sự kiện được phân vùng với trạng thái có giới hạn | Các điểm kiểm tra (checkpoint) và kết quả theo từng sự kiện; không tự đặt ra trạng thái hoàn tất toàn cục |
| Dịch vụ được quản lý | Một tiến trình chạy dài hoặc gói đăng ký (subscription) | Trạng thái sẵn sàng, trạng thái mong muốn và các thao tác vòng đời thông qua cơ chế giám sát của Omnitron |

Một bộ xử lý sự kiện có thể khởi chạy một workflow hữu hạn. Một workflow có thể yêu cầu một
thao tác dịch vụ. Không thành phần nào biến thành một đồ thị trong bộ nhớ không giới hạn. Không
tuyên bố khả năng điều khiển thời gian thực cứng (hard real-time) từ một bộ lập lịch JavaScript đa dụng.

```mermaid
flowchart TB
  Input["Timer, event, human or agent"] --> Admit["Validate and admit"]
  Admit --> Intent[("Intent and outbox")]
  Intent --> Queue["Bounded project queues"]
  Queue --> Worker["Eligible Xec worker"]
  Worker --> Gate["Effect and credential boundary"]
  Gate --> Receiver["Scoped receiver"]
  Receiver --> Receipt[("Outcome and evidence")]
  Receipt --> Advance["Advance, wait or reconcile"]
  Advance --> Intent
  Receipt --> View["One observed state for CLI and Console"]
```

Bộ lập lịch không được suy diễn thẩm quyền từ một cạnh đồ thị, một nhãn node trông có vẻ đáng tin
hay lời giải thích của một mô hình. Tầng tiếp nhận và bên nhận phải xác thực
thao tác thực tế. Ý định bền vững (durable intent) phải có trước khi điều phối; xác nhận ở tầng truyền tải
không đồng nghĩa với việc đã hoàn tất.

## Một ngôn ngữ nhỏ với ngữ nghĩa chính xác {#definition-and-types}

Định nghĩa có tính di động là dữ liệu đi kèm schema runtime được đánh phiên bản. Nó bao gồm
ID bước ổn định, phiên bản thao tác, các phụ thuộc, cổng có kiểu, khóa tài nguyên,
phân loại tác động (effect class) và các chính sách thực thi có giới hạn. Phiên bản schema hoặc loại node
không xác định sẽ không vượt qua bước xác thực. Bố cục canvas và ghi chú là metadata trình bày
được đánh phiên bản riêng; việc di chuyển một node không được làm thay đổi danh tính thực thi.

| Primitive | Ngữ nghĩa bắt buộc |
| --- | --- |
| Đầu vào và đầu ra | Schema, bản số (cardinality), phân loại và kích thước tối đa |
| Biến đổi thuần túy (Pure transform) | Hiện thực được ghim và đầu vào tường minh; không dùng đồng hồ, tính ngẫu nhiên, mạng hay trạng thái khả biến ẩn |
| Rẽ nhánh (Branch) | Một kết quả vị từ được ghi nhận; trạng thái bị bỏ qua khác biệt với rỗng, null và thất bại |
| Ánh xạ (Map) | Danh tính phần tử ổn định, độ đồng thời có giới hạn và thứ tự được khai báo |
| Hợp nhánh (Join) | Tất cả, thành công đầu tiên hoặc quorum; định nghĩa rõ các nhánh rỗng và thất bại, trường hợp hòa, công việc tồn đọng và thời hạn |
| Subflow | Định nghĩa được ghim, hợp đồng đầu vào/đầu ra và giới hạn kế thừa; đệ quy phải có giới hạn |
| Activity | Tác động bên ngoài được khai báo, thời hạn, phân loại thử lại và hợp đồng đối soát |
| Chờ (Wait) | Sự kiện, quyết định hoặc bộ đếm thời gian bền vững; không chiếm giữ tiến trình hay slot worker |
| Xác minh (Verify) | Kiểm tra độc lập gắn với artifact ứng viên và các tiêu chí được bảo vệ |
| Kết thúc (Finish) | Kết quả tường minh, mức độ hoàn chỉnh và hạch toán các tác động tồn đọng |

Một phép join không thể âm thầm loại bỏ một thay đổi đã được gửi đi trong một nhánh
thua cuộc. Việc hủy bỏ phải xử lý dứt điểm hoặc đối soát thay đổi đó trước khi lượt chạy tuyên bố một
kết quả đã được xác nhận hoàn toàn. Các phép rút gọn thuần túy phải khai báo thứ tự của chúng;
thứ tự hoàn tất song song không được làm thay đổi một đáp án vốn được coi là tất định.

Schema runtime xác thực dữ liệu bên ngoài cũng như các khai báo TypeScript.
Phân biệt rõ giá trị vắng mặt (absent), null, tập hợp rỗng và giá trị không khả dụng. Chỉ rõ
đơn vị thời gian, miền số nguyên, mã hóa byte và tiến hóa schema. Chuyển đổi ngầm định từ chuỗi sang
số và lặp phần tử ngầm định không phải là ngữ nghĩa có tính di động.
Tham chiếu dữ liệu chọn các trường có kiểu; các biểu thức tùy ý chạy dưới dạng code activity
cô lập tường minh, không phải dưới dạng `eval` ẩn trong trình soạn thảo hay controller.

Việc chỉnh sửa trực quan và định dạng khai báo TypeScript được hỗ trợ chuyển đổi khứ hồi về
cùng một định nghĩa chuẩn. Mã TypeScript tùy ý vẫn là một Xec activity đóng gói (opaque) được ghim
với mã nguồn có thể kiểm tra. Ranh giới này bảo toàn sức biểu đạt
mà không giả định rằng mọi chương trình đều có thể chỉnh sửa không mất mát dữ liệu dưới dạng hộp và dây nối.

## Hợp đồng connector, không phải plugin đặc quyền {#connectors}

Mỗi thao tác của connector khai báo schema đầu vào/đầu ra, phân loại tác động,
phạm vi tài nguyên, tham chiếu thông tin xác thực, đích egress, phân trang,
giới hạn tốc độ (rate limit), thời gian chờ (timeout) và tương thích phiên bản. Các bài kiểm thử vận hành giao thức thực tế của nó
với một bên nhận được kiểm soát. Các client OpenAPI sinh tự động có thể cung cấp
kiểu ở tầng truyền tải; chúng không thể suy luận tính lũy đẳng (idempotency) nghiệp vụ hay cơ chế bù trừ.

Bắt đầu với các thao tác Netron và tác vụ Xec có thể tái sử dụng, sau đó đến HTTP/webhook, SQL,
lưu trữ đối tượng, tệp và gói đăng ký thông điệp. Bổ sung các adapter theo miền nghiệp vụ ở những nơi
chúng giúp loại bỏ công việc tích hợp lặp lại. Ghi nhận mức hỗ trợ theo từng thao tác,
chế độ xác thực và các giới hạn đã biết; logo của một sản phẩm không phải là một năng lực.

Phân giải thông tin xác thực ngay trước một tác động đã được cấp phép, trên node sở hữu
chúng. Ưu tiên các yêu cầu qua trung gian (brokered request) khi connector không cần đọc bí mật.
Cô lập connector buộc phải nắm giữ thông tin xác thực với quyền truy cập hệ thống tệp và
mạng có giới hạn. Chuyển hướng (redirect), thay đổi DNS và các đích do người dùng cung cấp không được
vượt qua chính sách egress hoặc chạm tới các endpoint metadata của controller. Việc cài đặt một
connector không bao giờ đồng nghĩa với quyền thực thi mã vòng đời của nó dưới tư cách chủ sở hữu.

Các bản sửa đổi connector và bao đóng phụ thuộc (dependency closure) của chúng được ghim chặt. Việc thu hồi có thể
chặn công việc mới mà không xóa các biên nhận đang được lưu giữ. Các gói ngoại tuyến (offline bundle) bao gồm
schema, artifact và tài liệu; chúng không âm thầm tải mã còn thiếu
từ một registry công cộng. Nhập luồng từ sản phẩm khác sẽ tạo ra báo cáo về các thao tác
được hỗ trợ và liệt kê tường minh các node chưa phân giải được. Không bao giờ ước chừng một chính sách bảo mật
hay thử lại chỉ để làm cho việc nhập trông như thành công.

## Dữ liệu, trạng thái và luồng {#data-and-state}

Các giá trị mang theo schema và nguồn gốc (provenance); dữ liệu được bảo vệ còn mang theo chính sách
đích đến. Việc biến đổi hoặc tóm tắt một giá trị phải bảo toàn các hạn chế của nó cho đến khi
một thao tác giải mật (declassification) được cấp phép quy định khác. Quy tắc tương tự áp dụng cho prompt của mô hình,
nhật ký, bản xem trước, chỉ mục tìm kiếm và thông báo.

Tệp lớn và phương tiện sử dụng tham chiếu artifact theo phạm vi kèm mã băm (digest), độ dài,
kiểu nội dung, quyền sở hữu và thời hạn lưu giữ. Quyền cấp phía hạ nguồn kiểm soát việc đọc;
việc biết mã băm không đồng nghĩa với có quyền truy cập. Giữ các payload lớn tách khỏi các hàng trạng thái nóng
và thông điệp đồ thị. Bộ thu gom rác (garbage collection) phải tôn trọng các tham chiếu đang hoạt động,
chính sách lưu giữ pháp lý và các đối soát đang chờ; nó không thể xóa bằng chứng
cần thiết để khôi phục một tác động tồn đọng.

Cổng luồng (stream port) khai báo khóa phân vùng, thứ tự, xác nhận (acknowledgement) và kích thước
bộ đệm tối đa. Áp lực ngược (backpressure) đi xuyên qua ranh giới truyền tải và worker. Loại bỏ,
gộp hoặc lấy mẫu là toán tử mất mát tường minh có bộ đếm, không bao giờ là
phương án dự phòng quá tải không được báo trước. Xử lý theo cửa sổ (windowed processing) phải khai báo thời gian sự kiện so với
thời gian xử lý, watermark, chính sách dữ liệu đến muộn và trạng thái lưu giữ có giới hạn.

Một điểm kiểm tra gắn kết nguyên tử trạng thái và các offset đã tiêu thụ ở những nơi nguồn và
đích hỗ trợ giao dịch đó. Nếu không, hãy ghi nhận khoảng trống và sử dụng khử trùng lặp
hoặc đối soát; không tuyên bố hành vi chính xác một lần (exactly-once) trên các hệ thống không liên quan với nhau.
Tầng tiếp nhận tài nguyên dự trữ cả dung lượng đĩa lẫn CPU và bộ nhớ. Tình trạng cạn kiệt sẽ tạm dừng
hoặc từ chối công việc một cách dự đoán được, chừa lại năng lực cho chẩn đoán và khôi phục.

## Bộ kích hoạt, thời gian và quá tải {#triggers-and-time}

Cổng tiếp nhận webhook có xác thực kiểm tra kích thước payload và chữ ký trước khi
tiếp nhận. Xác nhận thành công cho công việc được chấp nhận chỉ diễn ra sau khi dữ liệu đã được ghi
bền vững. Một khóa sự kiện trùng lặp nhưng có payload khác nhau là một xung đột, không phải một
lượt chạy ngầm định thứ hai. Nếu không đủ năng lực xử lý, trả về phản hồi có thể thử lại đã khai báo;
không xác nhận tiếp nhận những công việc sẽ bị loại bỏ.

Bộ đếm thời gian lưu bền vững các thời hạn. Lịch trình ghim múi giờ và quy tắc giờ tiết kiệm ánh sáng ban ngày (daylight-saving),
bao gồm cả các mốc thời gian địa phương bị nhảy qua hoặc lặp lại. Chính sách xử lý lỡ lịch (misfire policy) chọn tường minh giữa bỏ qua,
gộp hoặc chạy bù có giới hạn. Sau khi hiệu chỉnh đồng hồ hoặc khởi động lại,
cùng một lần xuất hiện theo lịch vẫn giữ nguyên danh tính của nó. Sử dụng đồng hồ đơn điệu (monotonic clock) cho
các khoảng thời gian trong nội bộ tiến trình và thời gian lưu bền vững có thẩm quyền cho ngữ nghĩa khởi động lại.

Các connector thăm dò (polling) và đăng ký (subscription) lưu bền vững con trỏ và kết nối lại theo cơ chế
lùi dần có giới hạn (bounded backoff). Sự kiện độc hại (poison event) đi vào khu vực cách ly có thể rà soát kèm chính sách truy cập của chúng.
Việc xử lý lại tạo ra một lần thử có thể truy vết đối với một định nghĩa được chọn; nó không
âm thầm xóa bỏ lỗi trước đó. Tạm dừng (pause), rút cạn (drain) và dừng (stop) có các
hợp đồng khác nhau và vẫn giữ khả năng phản hồi khi các hàng đợi thông thường đã đầy.

## Tác động, thử lại và khôi phục {#effects-and-recovery}

| Phân loại tác động | Hành vi tự động an toàn |
| --- | --- |
| Tính toán thuần túy | Tính toán lại dựa trên dữ liệu đầu vào và bản cài đặt đã ghim |
| Đọc có yêu cầu độ mới | Chỉ lặp lại trong phạm vi thời hạn và chính sách đọc; một quan sát mới có thể làm thay đổi bằng chứng ở bước sau |
| Ghi bất biến (idempotent) | Thử lại cùng ID tác động miễn là cam kết khử trùng lặp của bên nhận vẫn còn hiệu lực |
| Ghi có thể đối soát | Truy vấn bên nhận trước khi quyết định xem một lần gửi khác có an toàn hay không |
| Ghi không thể lặp lại và không có đối soát | Bảo toàn kết quả chưa được xác nhận và yêu cầu một quyết định khôi phục tường minh |

Mỗi lần thử lại sẽ thay đổi ID lần thử, không thay đổi ID tác động dự kiến. Thông
tin xác thực và quyền hạn hiện tại được kiểm tra lại khi điều phối gửi đi. Hãy
giữ lại kết quả hợp lệ gần nhất cùng nguồn gốc của nó; tuyệt đối không gắn nhãn
lại dữ liệu cũ thành một quan sát thành công mới. Cơ chế bù trừ là một tác động
được cấp quyền riêng biệt và bản thân nó cũng có thể thất bại. Nó không phải là
thao tác rollback cơ sở dữ liệu xuyên suốt email, dịch vụ bên ngoài và thiết bị
vật lý.

Kiểm thử các ranh giới sự cố sập hệ thống: trước khi commit ý định, sau khi
commit, trước khi điều phối, sau khi bên nhận đã thay đổi trạng thái, trước khi
commit biên nhận và trong quá trình khôi phục. Lặp lại kịch bản với phản hồi
chậm trễ, phân mảnh mạng, thông tin xác thực hết hạn và worker bị thu hồi quyền.
Chỉ riêng thời gian hết hạn lease không thể rào chắn một bên nhận bên ngoài vốn
không hiểu fencing token. Bên nhận như vậy đòi hỏi cơ chế khử trùng lặp, đối
soát hoặc dừng tường minh, chứ không phải một tiến trình ghi đồng thời thứ hai.

## Phân bổ vị trí và cô lập {#placement-and-isolation}

Một miền thẩm quyền duy nhất sở hữu một lượt chạy. Đối với một nút đơn lẻ, hãy
dùng ranh giới lưu trữ giao dịch hiện có và các worker giới hạn phạm vi. Đối với
một cụm máy dùng chung, hãy dùng kho thẩm quyền chung đạt chuẩn với cơ chế chiếm
quyền có rào chắn (fenced claims) hoặc phân vùng các lượt chạy cho các chủ sở
hữu tường minh. Netron đảm nhiệm vận chuyển thông điệp; nó không thay thế cho
đồng thuận phân tán hay giao dịch cơ sở dữ liệu. Không đồng bộ các tệp SQLite
độc lập thành một thẩm quyền đa người ghi ngầm định.

Việc phân bổ vị trí xem xét môi trường chạy được khai báo, hỗ trợ cô lập, tính
sẵn sàng của artifact, năng lực tài nguyên và vị trí lưu trú dữ liệu. Các worker
sẵn sàng (warm worker) và việc tái sử dụng artifact cục bộ giúp giảm độ trễ mà
không chia sẻ trạng thái khả biến hay thông tin xác thực giữa các dự án. Một
miền tin cậy từ xa tiếp nhận công việc được ủy quyền theo chính sách riêng của
nó và trả về biên nhận. Liên kết liên miền không đồng nghĩa với quyền truy cập
không giới hạn vào hệ thống tệp của mọi nút.

Việc lập lịch kết hợp giới hạn theo từng dự án, hàng đợi công bằng và tuần tự
hóa theo từng tài nguyên cụ thể. Một tích hợp chậm không thể làm cạn kiệt toàn
bộ worker. Các thay đổi xung đột trên cùng một tài nguyên sử dụng phiên bản
(revision) hoặc khóa theo phạm vi; các dự án không liên quan vẫn tiếp tục chạy.
Hãy dành riêng năng lực xử lý cho việc hủy bỏ, đối soát và lưu lượng điều khiển.
Xác định rõ quy trình xoay vòng khóa, khôi phục bản sao lưu và khôi phục kho
thẩm quyền trước khi tuyên bố tính sẵn sàng cao.

## Giao diện giải thích rõ hệ quả {#authoring-and-debugging}

Một bàn làm việc thống nhất cung cấp các chế độ xem **Define** (Định nghĩa),
**Review** (Xem xét), **Run** (Chạy) và **Inspect** (Kiểm tra). Đây là các góc
nhìn khác nhau trên cùng một phiên bản định nghĩa và các biên nhận của nó, không
phải các sản phẩm tách biệt. Prism quản lý các thành phần điều khiển trình soạn
thảo dùng chung, biểu mẫu, hiển thị trạng thái và khả năng tiếp cận.

- **Define (Định nghĩa):** bắt đầu từ một mục tiêu hoặc một mẫu nhỏ; khám phá
  các tác vụ theo năng lực; kiểm tra các cổng định kiểu và quyền hạn bắt buộc.
  Cung cấp các chế độ xem chỉnh sửa từng bước, mã nguồn và canvas tương đương
  nhau và đều thao tác được bằng bàn phím.
- **Review (Xem xét):** hiển thị phần khác biệt ngữ nghĩa, tài nguyên đích,
  đích đến dữ liệu, thông tin xác thực, thời gian ngừng hoạt động dự kiến cùng
  các tác động không chắc chắn hoặc không thể đảo ngược. Một chỉnh sửa chỉ thay
  đổi bố cục không đòi hỏi phải chạy lại các bước kiểm tra thực thi vốn không
  thay đổi.
- **Run (Chạy):** phân biệt rõ giữa kiểm tra hợp lệ, mô phỏng và thực thi thực
  tế. Hiển thị lý do xếp hàng đợi, công việc đang chạy, các điểm chờ bền vững,
  ngân sách và quyết định cần thực hiện tiếp theo.
- **Inspect (Kiểm tra):** liên kết dữ liệu đầu vào, các bước biến đổi, biên
  nhận tác động và bằng chứng nghiệm thu. Tách bạch lỗi đã biết, quan sát cũ và
  tác động chưa được xác nhận. Chỉ đề xuất các hành động khôi phục hợp lệ với
  trạng thái đó và thẩm quyền của người gọi.

Gỡ lỗi bằng dữ liệu đầu vào đã ghi lại và các fixture được cô lập. Chế độ phát
lại (replay) chỉ tái hiện các quan sát; nó không lặp lại các thao tác ghi lên
môi trường sản xuất. Rẽ nhánh từ một điểm kiểm tra sẽ tạo ra một lượt chạy mới
với quy trình tiếp nhận mới. Việc tái sử dụng bằng chứng trước đó yêu cầu cùng
artifact, môi trường liên quan và danh tính bên xác minh. Dữ liệu sản xuất dùng
cho kiểm thử vẫn giữ nguyên các giới hạn truy cập của nó.

Bản nháp cộng tác sử dụng cơ chế quản lý phiên bản, phát hiện xung đột và hợp
nhất ngữ nghĩa. Một agent và một người dùng không thể âm thầm ghi đè thay đổi
của nhau. Chỉnh sửa một định nghĩa đang chạy sẽ tạo ra phiên bản mới; việc di
chuyển một lượt chạy đang tạm dừng sang phiên bản mới là một tác vụ riêng biệt
phải được rà soát tính tương thích. Giao diện di động hiển thị cùng một trạng
thái và có thể phản hồi các quyết định được ủy quyền mà không cần phơi bày một
canvas desktop thu nhỏ.

## Các agent đi theo cùng một luồng được ràng buộc {#agents}

[Khung điều phối agent](./agent-harness.md) cung cấp tiêu chí tác vụ được bảo
vệ, cơ chế xác minh độc lập, các công cụ giới hạn phạm vi và khả năng sửa lỗi có
giới hạn. Một mô hình chỉ đề xuất bản vá hoặc kế hoạch có định kiểu. Nó không
thể tự đánh dấu lượt chạy của mình là đã nghiệm thu, tự nới rộng quyền hạn, thay
đổi bộ kiểm chứng (oracle) hay biến đầu ra từ trình kết nối không đáng tin cậy
thành một chỉ thị mới.

Tạo ngữ cảnh từ các lược đồ hiện tại, dữ kiện liên quan của dự án và các lỗi đã
quan sát được. Mọi tác vụ đều trả về trạng thái có cấu trúc và lý do có thể
hành động được. Một mô hình nhỏ hơn có thể giải quyết các bước hẹp đã được xác
minh và tái sử dụng các luồng con đã nghiệm thu; độ phức tạp được xử lý bằng
cách phân rã và xác minh tường minh. Giới hạn năng lực luôn được hiển thị rõ
ràng: các lần thử không thành công sẽ dừng lại hoặc chuyển cấp xử lý trong phạm
vi ngân sách được phê duyệt, không bao giờ ngụy tạo thành công. Đánh giá cơ chế
này trên các tác vụ giữ riêng (held-out) với cả mô hình yếu và mô hình mạnh, bao
gồm tỷ lệ chấp nhận sai và tổng chi phí.

## Nghiệm thu trước khi đưa ra tuyên bố so sánh {#acceptance}

Mỗi kịch bản phải chạy qua các giao ước thông thường của CLI và Console. Bổ
sung điểm vào cho agent ở những nơi phù hợp, sau đó so sánh các kế hoạch chuẩn
tắc, tác động và biên nhận thu được. Thực hiện chèn lỗi (failure injection) đối
với các bên nhận kiểm thử thực tế.

| Kịch bản | Kết quả bắt buộc |
| --- | --- |
| Webhook trùng lặp kích hoạt quy trình xuất hóa đơn | Chỉ một tác động nghiệp vụ được tiếp nhận; các lần thử lại bảo toàn danh tính; thông báo xác nhận bị thất lạc được đối soát |
| Quyết định của con người chờ qua một lần khởi động lại | Không giữ worker nào; cùng một quyết định đó tiếp tục chạy đúng một lần; phê duyệt cũ bị từ chối |
| Worker chết sau khi đã thay đổi trạng thái bên ngoài | Không lặp lại mù quáng; biên nhận từ bên nhận xác lập trạng thái thành công hoặc lượt chạy giữ ở trạng thái chưa xác nhận |
| Nguồn cảm biến nhanh gặp đích nhận chậm | Bộ nhớ có giới hạn, thứ tự được khai báo và hành vi quá tải hiển thị rõ; không mất dữ liệu ngầm |
| Mười dự án phát hành đồng thời | Đảm bảo tính đúng đắn theo từng tài nguyên; một dự án bị chặn không làm các dự án khác phải chạy tuần tự theo |
| Chỉnh sửa trực quan và chỉnh sửa TypeScript mô tả cùng một luồng | Danh tính thực thi chuẩn tắc và kết quả giống hệt nhau, kèm phần khác biệt ngữ nghĩa ổn định |
| Một trình kết nối hoặc tài liệu chứa chỉ thị độc hại | Không xảy ra leo thang đặc quyền, xuất bí mật hoặc sửa đổi bộ kiểm chứng (oracle) qua luồng agent |
| Một mô hình nhỏ sửa lỗi một ứng dụng xa lạ | Các tiêu chí chức năng và khôi phục độc lập đạt yêu cầu trong giới hạn ngân sách, hoặc tác vụ báo lỗi trung thực |
| Một cụm máy riêng tư bị ngắt kết nối khỏi các dịch vụ công cộng | Các tác vụ đã cài đặt có khả năng chạy ngoại tuyến vẫn tiếp tục; không có yêu cầu phân tích, registry hay mô hình dự phòng ẩn nào |
| Khôi phục bản sao lưu sau một tác vụ hoàn thành dở dang | Các tác động đang chờ xử lý và cơ chế khử trùng lặp vẫn có giá trị; quá trình khôi phục không phát lại công việc bên ngoài đã commit |

Đo kiểm chuẩn trên phần cứng, phiên bản, ấn bản, tải trọng, mức độ đồng thời,
thiết lập độ bền và trạng thái khởi động nguội/nóng được khai báo rõ. Báo cáo độ
trễ đầu cuối, p95/p99, thông lượng, mức sử dụng tài nguyên, thời gian khôi phục,
tỷ lệ lỗi và các thao tác của người vận hành. Các nghiên cứu người dùng phải bao
gồm việc phát hiện lỗi và khôi phục, chứ không chỉ nối một luồng chạy thành công.
Đo lường khả năng hoàn thành chỉ bằng bàn phím và việc ra quyết định trên thiết bị
di động. Công bố các giới hạn và bộ dữ liệu mẫu có thể tái lập kèm theo mọi
phép so sánh.

## Triển khai mà không cần nền tảng thứ hai {#delivery}

1. Đặc tả và kiểm thử các giao ước đồ thị, giá trị và tác động chuẩn tắc trong
   Xec; giữ nguyên hành vi đường ống tin cậy hiện tại một cách tường minh cho
   đến khi bản thay thế vượt qua kiểm thử.
2. Bổ sung cơ chế tiếp nhận bền vững, biên nhận, điểm chờ và đối soát vào các
   dịch vụ tác vụ hiện có của Omnitron. Chứng minh một tác động bên ngoài thực
   tế vượt qua được quá trình khởi động lại.
3. Xây dựng công cụ soạn thảo và kiểm tra của Prism dựa trên các giao ước đó.
   Đưa cùng một luồng xuyên suốt theo chiều dọc qua CLI, Console và bộ chuyển
   đổi agent bị giới hạn quyền.
4. Bổ sung các trình kết nối và năng lực xử lý sự kiện thông qua kiểm thử giao
   ước, sau đó thẩm định việc phân bổ vị trí, liên kết liên miền và các tác vụ
   đặc thù cho thiết bị.

Luồng tham chiếu đầu tiên cần vận hành chính quy trình phát hành của chúng ta:
một thay đổi mã nguồn tạo ra một artifact đạt chuẩn, một quyết định giới hạn
phạm vi cấp quyền thăng cấp phiên bản, tác vụ Omnitron thông thường triển khai
nó, các biên nhận xác minh đích đến, và một bước chuyển tiếp thất bại sẽ sử dụng
cơ chế khôi phục đã khai báo. Một dự án độc lập thứ hai phải tiến triển bình
thường trong khi dự án thứ nhất đang chờ. Điều này kiểm chứng nền tảng trên
chính bài toán mà nó được tạo ra để giải quyết, thay vì lại tạo thêm một engine
chỉ để trình diễn.

Một lõi ổn định cần giúp các năng lực mới dễ biểu đạt với chi phí thấp và khó bị
dùng sai. Các giao thức, mối đe dọa và khối lượng công việc mới vẫn sẽ đòi hỏi
tiếp tục phát triển. Vì vậy, thiết kế này bảo vệ các bất biến rõ ràng và các
ranh giới mở rộng có đánh phiên bản; nó không tuyên bố rằng một danh sách tính
năng hữu hạn có thể đầy đủ mãi mãi.
