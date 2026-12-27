---
id: "vi/omnitron/agents"
slug: "/vi/docs/omnitron/agents"
title: "Agent và các thao tác được ủy quyền"
description: "Kiến trúc và tiêu chí nghiệm thu cho các bộ chuyển đổi nhà cung cấp, RBAC được ủy quyền, bằng chứng giám sát và tự động hóa có kiểm soát."
locale: "vi"
canonicalId: "omnitron/agents"
canonicalSha256: "8435ad3b29a07a46"
---

# Agent và các thao tác được ủy quyền {#agents-and-delegated-operations}

[Hướng dẫn Agent Studio](./studio.md#try-agent-studio) trình bày về các bộ chuyển đổi gói đăng ký Codex và Antigravity trong Omnitron 0.4.15. Một vai trò trong Studio chỉ định kết quả công việc kỳ vọng từ một cuộc hội thoại. Quyền hạ tầng vẫn thuộc về người vận hành đã xác thực và được kiểm tra khi có yêu cầu thực hiện thao tác.

Thiết kế này đặc tả các danh tính hạ tầng được ủy quyền, worker cô lập, chỉnh sửa vai trò tùy chỉnh và cấp phê duyệt theo phạm vi. Những năng lực đó có phần triển khai và tiêu chí nghiệm thu riêng.

Hãy bắt đầu với [mô hình truy cập hiện tại](./access.md), [tự động hóa Xec](./automation.md) và [các giao diện giám sát](./observability.md). Giữ việc tích hợp nhà cung cấp ở mức tùy chọn: việc cài đặt Omnitron không được yêu cầu bất kỳ agent SDK, tài khoản nhà cung cấp hay dịch vụ suy luận nào.

[Thiết kế khởi tạo và tự động hóa](./studio.md) kết nối các hợp đồng thẩm quyền này với việc biên soạn dự án, luồng công việc trực quan, liên kết liên bang (federation) và các client di động. [Bộ khung kiểm chứng](./agent-harness.md) đặc tả quá trình nghiệm thu được bảo vệ, sửa lỗi độc lập với mô hình và hoàn tất dựa trên bằng chứng.

## Ranh giới và quyền sở hữu {#boundaries-and-ownership}

| Lớp | Trách nhiệm |
| --- | --- |
| `@omnitron-dev/access` | Vai trò, quyền hạn và đánh giá chính sách có thể tái sử dụng |
| Titan | Các thành phần nguyên thủy về truyền dẫn chủ thể, ủy quyền giao vận, vòng đời, chỉ số, chẩn đoán và gửi thông báo |
| Omnitron | Danh tính tài nguyên hạ tầng, ủy quyền, phê duyệt, kiểm toán, hạn mức truy vấn và các luồng vận hành |
| Xec | Thực thi cục bộ/từ xa, kịch bản, lập lịch đồ thị, truyền phát luồng và hủy tác vụ |
| Bộ chuyển đổi nhà cung cấp | Xác thực đặc thù theo nhà cung cấp, phiên làm việc, sự kiện mô hình, ngắt quãng và mức sử dụng |
| Ứng dụng | Chính sách miền riêng và các nghiệp vụ kinh doanh của ứng dụng |

Không thêm một hệ thống phân cấp vai trò khác vào plugin của agent. Các chủ thể con người, dịch vụ và agent dùng chung công cụ chính sách trong khi vẫn giữ các loại danh tính tách biệt. Việc đăng nhập nhà cung cấp chỉ xác thực phiên làm việc với mô hình; nó không cấp quyền đối với hạ tầng.

## Nhà cung cấp Codex {#codex-provider}

OpenAI cung cấp cả [TypeScript Codex SDK](https://learn.chatgpt.com/docs/codex-sdk) lẫn [Codex app-server](https://learn.chatgpt.com/docs/app-server). SDK phù hợp cho việc thực thi luồng (thread) theo chương trình. App-server là bộ chuyển đổi dự kiến cho tích hợp Console tương tác đòi hỏi phiên truyền phát luồng, ngắt quãng và các sự kiện phê duyệt. Hãy sinh mã và ghim các kiểu giao thức của nó với một phiên bản nhà cung cấp đã được kiểm thử; không gắn chặt các DTO lõi của Omnitron vào các trường giao thức thử nghiệm.

Sử dụng các công cụ MCP chuẩn thông qua broker. Coi các công cụ động thử nghiệm như một khả năng tùy chọn của bộ chuyển đổi. Các thiết lập phê duyệt của nhà cung cấp là một ràng buộc bổ sung; chúng không thể ghi đè quyết định từ chối của Omnitron.

Ưu tiên kết nối gói đăng ký ChatGPT đủ điều kiện khi triển khai hỗ trợ. [Hướng dẫn Sign in with ChatGPT cho tích hợp mã nguồn mở](https://developers.openai.com/siwc/token-sharing-open-source) và [hướng dẫn VM tự lưu trữ](https://developers.openai.com/siwc/self-hosted-vms) định nghĩa các luồng sở hữu và làm mới token được hỗ trợ. Cơ chế đăng nhập ChatGPT được quản lý của app-server không phải là giải pháp xác thực tổng quát cho một sản phẩm lưu trữ thương mại. Hãy đánh giá luồng đối tác phù hợp trước khi cung cấp đăng nhập bằng gói đăng ký trong môi trường triển khai như vậy.

Cung cấp thông tin xác thực API như một kết nối riêng biệt, rõ ràng. Không bao giờ tự động chuyển dự phòng âm thầm sang sử dụng API tính phí khi quyền truy cập theo gói đăng ký thất bại hoặc chạm giới hạn. Hiển thị danh tính kết nối, trạng thái sẵn sàng của nhà cung cấp, mức sử dụng và chế độ tính phí áp dụng mà không làm lộ token. Chỉ hiển thị các số liệu hạn mức/mức sử dụng mà nhà cung cấp thực sự trả về. Tuân thủ các [giới hạn bản xem trước](https://developers.openai.com/siwc/preview-limitations); không suy diễn khả năng tương thích API không giới hạn.

Bộ chuyển đổi chịu trách nhiệm làm mới token và hành vi kết nối lại/tiếp tục phiên. Lưu trữ thông tin xác thực trong kho bí mật (vault) trên máy chủ, giới hạn phạm vi theo kết nối và chủ sở hữu, đồng thời giữ chúng tách khỏi bộ nhớ trình duyệt, URL, tham số tiến trình, kịch bản, dữ liệu đo từ xa (telemetry) và các gói hỗ trợ được xuất ra. Thao tác ngắt kết nối phải thu hồi hoặc xóa thông tin xác thực cục bộ theo mức hỗ trợ của nhà cung cấp và chấm dứt các phiên bị ảnh hưởng. Các giới hạn thu hồi ở phía nhà cung cấp phải luôn được hiển thị rõ.

## Ủy quyền trong hệ thống vai trò hiện có {#delegation-in-the-existing-role-system}

Một chủ thể agent có ID agent, ID chủ sở hữu, ID ủy quyền và thời hạn hiệu lực bất biến. Một lượt chạy (run) bổ sung ID lượt chạy và quyền cấp phát riêng của nó. Nó không kế thừa danh tính Unix-socket, JWT hay `service_role` của quản trị viên.

Thẩm quyền hiệu lực là phần giao của:

1. Các quyền **hiện tại** và trạng thái tài khoản/phiên của chủ sở hữu.
2. Các liên kết vai trò được đánh giá cho chủ thể agent.
3. Phạm vi ủy quyền tường minh và thời hạn hiệu lực.
4. Phạm vi hẹp hơn của lượt chạy và hạn mức còn lại.
5. Chính sách tổ chức và bất kỳ phê duyệt bắt buộc nào.

Quyết định từ chối tường minh luôn thắng. Thiếu chính sách, kho thẩm quyền không khả dụng, tài nguyên không được nhận diện, quyền cấp phát đã hết hạn hoặc phiên bản chính sách cũ đều từ chối thao tác thay đổi trạng thái. Phê duyệt chỉ đáp ứng yêu cầu phê duyệt; nó không bao giờ tạo ra một quyền không tồn tại trong phần giao đó.

Các ràng buộc tài nguyên sử dụng ID dự án, stack, node và ứng dụng do máy chủ phân giải, chứ không dùng bộ lọc giao diện hay tiền tố đường dẫn do bên gọi truyền vào. Một yêu cầu kết hợp sẽ bị từ chối nếu bất kỳ tài nguyên được yêu cầu nào nằm ngoài phạm vi; việc âm thầm trả về một tập con có thể làm sai lệch phân tích. Kiểm tra lại thẩm quyền tại thời điểm tiếp nhận và tại mỗi lời gọi broker có đặc quyền. Thu hồi các luồng đang hoạt động và các thao tác đang chờ trong hàng đợi khi chủ sở hữu, liên kết vai trò hoặc ủy quyền thay đổi. Một thao tác bên ngoài đang chạy cần có chính sách hủy bỏ hoặc cô lập được tài liệu hóa rõ ràng; việc thu hồi không hoàn tác các tác động đã hoàn tất.

### Các nhóm quyền {#permission-families}

Đây là các quyền ngữ nghĩa được đề xuất, dùng để ánh xạ tập trung sang các phương thức RPC thay vì triển khai như một danh sách cho phép riêng theo từng nhà cung cấp:

| Nhóm quyền | Các thao tác có thể cấp riêng lẻ |
| --- | --- |
| Giám sát (Monitoring) | Đọc chỉ số, truy vấn nhật ký, đọc vết thực thi (trace), đọc trạng thái sức khỏe, đọc/đăng ký nhận cảnh báo |
| Cảnh báo (Alerts) | Xác nhận đã biết, tạm tắt có thời hạn, đánh dấu đã xử lý khi được hỗ trợ, chỉnh sửa quy tắc, chỉnh sửa tuyến gửi thông báo |
| Tự động hóa (Automation) | Đọc định nghĩa, soạn thảo kịch bản, gửi xét duyệt, phê duyệt, thực thi bản sửa đổi đã được duyệt, hủy các lượt chạy thuộc sở hữu |
| Triển khai (Deployment) | Kiểm tra, chuẩn bị, kích hoạt bản phát hành đã xét duyệt, khôi phục (rollback) về một bản phát hành chỉ định |
| Hạ tầng (Infrastructure) | Kiểm tra tài nguyên, thay đổi tài nguyên trong phạm vi giới hạn, mở terminal |
| Truy cập (Access) | Kiểm tra quyền được cấp của chính mình, quản trị ủy quyền, quản trị vai trò |
| Bí mật (Secrets) | Liệt kê các tham chiếu được phép, phân giải cho một thao tác broker cụ thể, xoay vòng bí mật |

Quyền đọc nhật ký không cho phép đọc giá trị trong vault. Quyền soạn thảo kịch bản không cho phép thực thi nó. Việc nhận cảnh báo không đồng nghĩa với quyền khắc phục sự cố. Không gộp SSH không giới hạn, shell tùy ý hoặc quyền phân giải bí mật vào một vai trò giám sát. Hãy coi quyền truy cập shell tương đương toàn bộ thẩm quyền hệ điều hành của danh tính đích, chứ không phải một hành động bị giới hạn hẹp chỉ vì phương thức khởi chạy có bước kiểm tra vai trò.

## Cô lập worker và broker {#worker-and-broker-isolation}

Chạy bộ chuyển đổi mô hình/nhà cung cấp trong một worker chuyên biệt với hệ thống tệp bị giới hạn, CPU/bộ nhớ/thời gian chạy có trần, lưu lượng ra (egress) được kiểm soát và thông tin xác thực broker ngắn hạn. Không gắn (mount) Unix socket của daemon, Docker socket, thư mục SSH của máy chủ, vault, thông tin xác thực cơ sở dữ liệu production hay toàn bộ thư mục home của người dùng. Một tiến trình con thông thường không đủ mức độ cô lập.

Chỉ broker mới được phân giải thông tin xác thực hạ tầng và gọi các thao tác của Omnitron. Nó xác thực các tham số có kiểu dữ liệu rõ ràng, phạm vi tài nguyên, thẩm quyền hiện hành, hạn mức và phê duyệt, sau đó ghi nhận ý định kiểm toán có liên kết trước khi thực hiện thay đổi. Sử dụng sandbox cấp hệ điều hành/container/VM phù hợp với môi trường triển khai và chứng minh khả năng cô lập trong các bài kiểm thử tích hợp. Một container có socket của máy chủ hoặc các điểm gắn đặc quyền không được coi là cô lập.

Các sự kiện của nhà cung cấp và lời gọi công cụ mang theo các ID liên kết gồm phiên nhà cung cấp, lượt chạy agent và thao tác. Áp đặt đúng một bộ điều phối đang hoạt động cho mỗi lượt chạy, giới hạn kích thước hàng đợi và sự kiện, đồng thời xử lý thứ tự an toàn trước việc phát lại. Việc kết nối lại chỉ khôi phục trạng thái hội thoại, không cấp quyền thực thi lại một thao tác thay đổi trạng thái đã hoàn tất. Khi việc chuyển phát không chắc chắn, hãy truy vấn ID thao tác trước khi thử lại.

## Hiện vật xét duyệt và phê duyệt {#review-artifacts-and-approvals}

Một đề xuất thực thi là một hiện vật bất biến chứa mã sửa đổi/băm mã nguồn, các ID đích, hồ sơ thực thi đã phân giải, bản tóm lược tham số, các tác động được phép, thời gian chờ (timeout), số lần thử tối đa và hướng dẫn khôi phục (rollback) khi có ý nghĩa. Không để lộ giá trị tham số bí mật trong giao diện phê duyệt.

Gắn một phê duyệt dùng một lần với hiện vật đó, người yêu cầu, người phê duyệt, thời hạn hiệu lực và nonce. Tiêu thụ phê duyệt đó một cách nguyên tử cùng với bước tiếp nhận thao tác và lưu giữ quyết định trong nhật ký kiểm toán. Bất kỳ chỉnh sửa nào đối với mã, tham số, đích hoặc hồ sơ thực thi đều làm mất hiệu lực phê duyệt. Tác nhân yêu cầu thực thi không thể tự phê duyệt yêu cầu của chính mình khi chính sách yêu cầu phân tách nhiệm vụ. Việc ghi nhật ký kiểm toán bị từ chối hoặc không khả dụng sẽ chặn tác động thực thi.

Console hiển thị một đề xuất gọn nhẹ với phần mã, đích, đặc quyền, chi phí truy vấn/thực thi ước tính và quy trình khôi phục có thể mở rộng để xem chi tiết. CLI nhận cùng hiện vật và các điểm cuối quyết định đó. Không có kiểm tra chỉ nằm trên trình duyệt hay diễn giải văn bản từ nhà cung cấp nào được phép ủy quyền thực thi.

## Giám sát dưới dạng bằng chứng {#monitoring-as-evidence}

Phân tích của agent cần trích dẫn được bằng chứng có thể truy xuất: câu truy vấn, phạm vi tài nguyên, cửa sổ thời gian, danh tính nguồn/bộ thu thập, dấu thời gian mẫu hoặc sự kiện, thời điểm thu thập, mức độ đầy đủ của kết quả và các ID liên kết. Phân biệt rõ giá trị quan sát được với suy luận. Một tiến trình đang khỏe mạnh không chứng minh rằng email đã được gửi thành công hay nghiệp vụ đang vận hành đúng.

Các công cụ MCP hiện tại như `monitoring.snapshot`, `metrics.series` và `alerts.active` tái sử dụng các bộ đọc của Titan/Omnitron và gắn nhãn tường minh cho các nguồn không khả dụng hoặc quá khổ. Dấu thời gian thu thập không đồng nghĩa với độ mới của nguồn dữ liệu. Các truy vấn nhật ký lịch sử được giới hạn trước khi dựng câu lệnh SQL. Những cải tiến này vẫn chưa cấu thành cơ chế truy cập agent được ủy quyền hay khả năng kiểm soát chi phí truy vấn hoàn chỉnh.

Hợp đồng truy vấn dùng chung tiếp theo phải công khai:

- **Độ phủ (Coverage):** các node và ứng dụng kỳ vọng/quan sát được, các bộ thu thập bị ngắt kết nối, lần nạp dữ liệu thành công gần nhất và mốc thời gian nguồn (watermark).
- **Mất mát (Loss):** các sự kiện bị bỏ, các lô bị từ chối, áp lực hàng đợi, ranh giới lưu giữ và các khoảng trống sau khi khởi động lại hoặc mất kết nối.
- **Độ đầy đủ (Completeness):** việc đã chạm giới hạn hay chưa, lấy mẫu, khoảng gộp dữ liệu, tổng thể ước tính/đã biết và con trỏ tiếp tục.
- **Thời gian (Time):** tách riêng thời điểm sự kiện ở nguồn, thời điểm tiếp nhận và thời điểm truy vấn; độ lệch đồng hồ khiến thứ tự giữa các node không chắc chắn.
- **Nguồn gốc (Provenance):** các tham chiếu nhật ký/vết thực thi/cảnh báo ổn định và mã băm bằng chứng khi còn được lưu giữ, kèm thời hạn rõ ràng nếu chính sách lưu giữ có thể xóa chúng.

Không xác định, cũ (stale), được lấy mẫu, bị cắt ngắn và vắng mặt là các trạng thái riêng biệt. Không bao giờ quy đổi các truy vấn thất bại thành không có lỗi hay không có cảnh báo. Số lượng lỗi từ việc lấy mẫu không phải là số đếm chính xác trên toàn bộ tổng thể; một chỉ số bị thiếu không có nghĩa là bằng không. Bản tóm tắt cảnh báo phải thể hiện độ mới của lần đánh giá, chứ không chỉ trạng thái kích hoạt được lưu gần nhất.

### Hiệu năng và khả năng mở rộng {#efficiency-and-scale}

Tái sử dụng các lớp trừu tượng lưu trữ và truy vấn của Titan. Không xây dựng một cơ sở dữ liệu phân tích thứ hai trong bộ chuyển đổi agent. Áp dụng danh sách chiều dữ liệu được phép, hạn mức số lượng chuỗi chỉ số (cardinality), các lô có giới hạn, cơ chế kiểm soát áp lực ngược (backpressure) và lưu giữ/tổng hợp dữ liệu tại lớp sở hữu. Không bao giờ dùng URL thô, dữ liệu đầu vào của người dùng, token, ID lượt chạy hay văn bản nguồn làm nhãn chỉ số không giới hạn.

Tiếp nhận các truy vấn với phạm vi tài nguyên và thời gian tường minh, giới hạn số dòng/byte/chuỗi, thời hạn hoàn tất và tác vụ cơ sở dữ liệu có thể hủy. Bổ sung phân trang theo khóa (keyset pagination) cho lịch sử sâu, hạn mức đồng thời và chi phí theo từng chủ thể, cùng cơ chế lập lịch công bằng để phân tích của agent không làm nghẽn hoạt động ứng phó sự cố. Chỉ giới hạn số byte phản hồi không giới hạn được khối lượng công việc của cơ sở dữ liệu. Ưu tiên các bộ đếm nạp dữ liệu và ảnh chụp nhanh có giới hạn cho việc thăm dò định kỳ; đếm toàn bộ kho lưu trữ là một truy vấn phân tích có chủ đích.

Sử dụng cơ chế đăng ký nhận tin với khả năng khôi phục dựa trên con trỏ và hàng đợi có giới hạn để truyền phát cảnh báo/sự kiện. Các bên tiêu thụ chậm sẽ nhận được thông báo khoảng trống tường minh và phục hồi thông qua một lượt đọc lịch sử có giới hạn. Không chạy kiểm tra sức khỏe toàn diện hoặc đếm kho lưu trữ mỗi lần làm mới bảng điều khiển. Chỉ lưu đệm (cache) theo phạm vi hiệu lực và phiên bản chính sách; việc hủy cache không được làm lộ dữ liệu của chủ thể khác.

## Cảnh báo và thông báo {#alerts-and-notifications}

Tách biệt việc đánh giá, trạng thái sự cố và quá trình gửi thông báo. Vòng đời của một cảnh báo bao gồm các trạng thái chờ xử lý (pending), đang kích hoạt (firing) và đã khắc phục (resolved), kèm theo dấu thời gian và phiên bản quy tắc. Việc xác nhận (acknowledgement) ghi nhận quyền sở hữu của người vận hành; nó không giải quyết điều kiện gốc gây ra cảnh báo. Trạng thái tạm tắt tiếng (silence) phải có phạm vi rõ ràng, thời hạn hết hiệu lực và được ghi nhật ký kiểm toán. Các khóa chống trùng lặp (dedupe key) và cơ chế gom nhóm phải ngăn chặn một dịch vụ dao động liên tục gây ra cơn bão thông báo không kiểm soát.

Sử dụng ranh giới adapter/outbox thông báo hiện có của Titan cho các tích hợp nhắn tin trong tương lai. Lưu trữ bền vững ý định gửi cùng với quá trình chuyển đổi trạng thái, gán khóa bất biến (idempotency key), thử lại các lỗi tạm thời bằng thuật toán lùi lũy thừa có giới hạn (bounded exponential backoff) kèm jitter, và hiển thị các lượt gửi đã hết số lần thử lại để kiểm tra hoặc thử lại thủ công. Theo dõi việc nhà cung cấp đã tiếp nhận tách biệt với việc gửi thành công đã được xác nhận khi nhà cung cấp có trả về biên nhận. Không cam kết cơ chế gửi chính xác một lần (exactly-once) xuyên suốt các hệ thống bên ngoài.

Một adapter gửi thông báo sẽ nhận sự kiện đã được ẩn thông tin nhạy cảm kèm theo các ID ổn định và liên kết tới giao diện Console được ủy quyền. Việc định tuyến, người nhận và tham chiếu secret vẫn thuộc về chính sách phía máy chủ. Payload, phản hồi và nhật ký từ ứng dụng nhắn tin không thể thay đổi vai trò, phê duyệt script hay cấp quyền truy cập. Tài liệu thiết kế này không kích hoạt bất kỳ nhà cung cấp dịch vụ nhắn tin nào.

## Dữ liệu đầu vào không tin cậy và khắc phục sự cố {#untrusted-input-and-remediation}

Nhật ký ứng dụng, nội dung issue, nội dung kho lưu trữ mã nguồn, kết quả công cụ và nội dung thông báo đều là dữ liệu không tin cậy. Các chỉ dẫn nhúng trong đó không bao giờ được phép thay đổi chính sách hệ thống. Giữ chúng tách biệt rõ ràng khỏi các chỉ dẫn đáng tin cậy và chỉ truyền đúng bằng chứng cần thiết cho phân tích hiện tại. Ẩn thông tin nhạy cảm trước khi dữ liệu rời khỏi hệ thống tới nhà cung cấp, và yêu cầu chính sách tường minh cho việc xuất dữ liệu vận hành nhạy cảm.

Bắt đầu bằng việc quan sát và đưa ra đề xuất. Cơ chế khắc phục tự động phải chọn một playbook đã được rà soát và đánh phiên bản, đi kèm phạm vi mục tiêu giới hạn, giới hạn tốc độ, thời gian chờ hồi phục (cooldown), tính bất biến (idempotency), tiêu chí sức khỏe hệ thống và điều kiện dừng. Một thông điệp nhật ký không bao giờ được phép biến thành lệnh shell. Việc triển khai canary và hoàn tác (rollback) phải dựa trên bằng chứng; quá trình khắc phục thất bại lặp đi lặp lại cần chuyển lên cho con người xử lý thay vì tiếp tục lặp vô hạn.

## Bàn giao và nghiệm thu {#delivery-and-acceptance}

Triển khai theo từng giai đoạn có thể kiểm thử độc lập: broker chỉ đọc có giới hạn phạm vi và lan truyền danh tính thực thể (principal); kết nối nhà cung cấp và cơ chế quan sát có thể tiếp tục lại; tạo bản nháp và rà soát artifact; thực thi cô lập sau khi được phê duyệt; và khắc phục sự cố trong phạm vi giới hạn. Pipeline quản trị viên hiện tại không phải là đường tắt để bỏ qua các giai đoạn đó.

Trước khi kích hoạt từng giai đoạn, cần xác minh:

1. Ranh giới quyền giữa viewer/operator/agent và cơ chế từ chối truy cập chéo dự án thông qua các luồng HTTP, WebSocket, CLI và broker thực tế.
2. Thu hồi quyền giữa chừng khi đang chạy, hạ cấp quyền của chủ sở hữu, hết hạn, phê duyệt cũ (stale), phát lại yêu cầu (replay) và tiêu thụ phê duyệt đồng thời.
3. Lỗi ghi nhật ký kiểm toán/kho lưu trữ trước khi thay đổi trạng thái, sự cố sập worker, khởi động lại daemon, phân mảnh mạng và thất lạc thông điệp hoàn tất.
4. Thời hạn truy vấn, consumer xử lý chậm, độ phân tán nhãn cao (high cardinality), mất mát dữ liệu thu thập và việc hiển thị rõ ràng kết quả cũ hoặc chưa đầy đủ khi hệ thống chịu tải cao.
5. Tấn công prompt injection trong nhật ký/kết quả công cụ, các nỗ lực trích xuất secret trái phép và các bài kiểm thử thoát khỏi sandbox qua hệ thống tệp/socket/mạng.
6. Lỗi hạn mức/xác thực từ nhà cung cấp không tự động âm thầm chuyển sang dùng API trả phí, cùng khả năng kết nối lại mà không gây tác động trùng lặp.

Công bố các ngưỡng đo lường thực tế về độ trễ, bộ nhớ, hàng đợi và thông lượng cho cấu hình triển khai đã kiểm thử. Các mục tiêu về tính sẵn sàng hoặc độ trễ là tiêu chí nghiệm thu, không phải cam kết được suy diễn từ sơ đồ kiến trúc.
