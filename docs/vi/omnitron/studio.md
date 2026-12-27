---
id: "vi/omnitron/studio"
slug: "/vi/docs/omnitron/studio"
title: "Agent Studio và tự động hóa"
description: "Tạo nhóm với một mô hình trưởng nhóm, kết nối các bộ điều hợp cục bộ, chia sẻ công việc và xem xét các đề xuất tự động hóa trực tiếp trong trình chỉnh sửa luồng."
locale: "vi"
canonicalId: "omnitron/studio"
canonicalSha256: "b7313d14fbd492fa"
---

# Agent Studio và tự động hóa {#agent-studio-and-automation}

:::info{title="Tính khả dụng"}
Omnitron 0.4.15 bao gồm phòng nhóm, trình kết nối gói đăng ký cục bộ, trình chỉnh sửa luồng trực quan và các mẫu khởi tạo dự án mà bạn có thể xem xét trước khi tạo. Việc ủy quyền tác nhân xuyên bộ điều khiển, ứng dụng di động gốc và các thao tác trên thiết bị là những mục tiêu thiết kế. [Ghi chú phát hành](../community/changelog.md)
:::

Điểm đầu vào `@omnitron-dev/omnitron/studio/mcp` cung cấp `openStudioMcp` cho một điểm cuối công cụ cục bộ theo phạm vi từng lượt chạy. Trình kết nối cung cấp hàm gọi thực thi và tín hiệu hủy. Phòng nhóm và lượt được ủy quyền của nó sẽ quyết định những yêu cầu nào được cấp phép. [Danh mục API](../reference/api-index.mdx)

## Làm việc theo nhóm {#team-room}

Mở **Agent Studio → Nhóm mới** trong không gian làm việc của dự án. Đặt tên cho phòng. Chọn một mô hình trưởng nhóm có hỗ trợ công cụ phòng và chọn những nhà cung cấp khác có thể tham gia. Thiết lập số lượng thành viên tối đa, số lần ủy quyền và mức chi phí. Bạn có thể kiểm tra nhóm trống trước khi gửi tin nhắn đầu tiên.

Kết nối bộ điều hợp đã cài đặt bằng lệnh `omnitron studio connect <project> --account <id> --provider <name>`. Studio hiển thị lệnh tương ứng với tài khoản và không gian làm việc đã chọn. Chạy `omnitron studio doctor` trên bộ điều khiển để kiểm tra tính khả dụng của chúng. Các bản cài đặt Codex và Claude Code đã đăng nhập được hỗ trợ có thể đóng vai trò trưởng nhóm trong phòng. Antigravity có thể hoàn thành nhiệm vụ được giao bằng bộ điều hợp chạy ngầm nghiêm ngặt của nó. Bộ kiểm tra Kimi tích hợp sẵn sẽ báo cáo liệu bản cài đặt có khả dụng hay không. Việc chạy Kimi trong một phòng yêu cầu trình kết nối đủ điều kiện cho bản cài đặt đó.

Để kết nối dịch vụ suy luận của riêng bạn, hãy chạy một trình kết nối trên bộ điều khiển dưới quyền hạn của quản trị viên. Trình kết nối gọi `OmnitronStudio.connectAdapter` và công bố các mô hình của nó cho một tài khoản Console và một dự án dưới tên gọi chẳng hạn như `example.org/research`. Hãy chọn nó làm trưởng nhóm khi nó cung cấp các công cụ phòng, hoặc bật nó trong mục **Giới hạn nhóm → Bộ điều hợp được phép** trước khi giao việc. Các nhóm hiện có vẫn giữ nguyên các nhà cung cấp đã được phê duyệt khi có trình kết nối mới tham gia.

| Bạn muốn | Thực hiện ở đâu | Những gì bạn có thể xác minh |
| --- | --- | --- |
| Gửi câu hỏi cho một thành viên | Chọn người nhận trong **Trò chuyện** | Nhật ký ghi rõ tên người gửi, người nhận và kết quả từ nhà cung cấp |
| Chia công việc giữa hai mô hình | **Thành viên → Thêm thành viên**, sau đó vào **Tác vụ**, hoặc yêu cầu trưởng nhóm ủy quyền | Các nhiệm vụ độc lập, trạng thái và kết quả trả về |
| Lưu giữ một ràng buộc đã thống nhất | **Bộ nhớ → Thêm ghi chú** | Tác giả và phiên bản sửa đổi, bao gồm cả xung đột nếu ai đó đã chỉnh sửa ghi chú trước |
| Biến một đề xuất thành quy trình tự động hóa | **Luồng → Mở trong trình chỉnh sửa luồng** | Không gian làm việc gốc, đồ thị có thể chỉnh sửa, sự kiện mẫu và các lượt gửi đề xuất |

Trưởng nhóm có thể kiểm tra danh mục các mô hình đã kết nối và yêu cầu bộ điều khiển huy động một chuyên gia đủ điều kiện. Việc lựa chọn mô hình tuân thủ các giới hạn về nhà cung cấp và chi phí của phòng. Chỉ riêng tên mô hình được trình kết nối công bố không cung cấp thông tin về chi phí hay năng lực của nó. Khi các thành viên được giao việc hoàn thành, kết quả của họ sẽ sẵn sàng để trưởng nhóm tổng hợp ngay trong cuộc hội thoại gốc với nhà cung cấp.

Các thành viên trong nhóm có thể đọc các lượt trao đổi và ghi chú được chia sẻ tường minh. Các gói đăng ký cục bộ, cuộc hội thoại với nhà cung cấp và phiên của người vận hành vẫn được giữ riêng tư. Để chuyển một đề xuất cho quản trị viên khác, hãy chọn **Gửi để quản trị viên xem xét** trong phòng và sao chép liên kết xem xét. Liên kết này mở đồ thị được chia sẻ trong không gian làm việc của dự án. Quản trị viên có thể kiểm tra các tham số và tác động mẫu của nó trước khi kích hoạt. [Xây dựng luồng kiểm tra dung lượng đĩa](./flows.md)

## Dùng thử Agent Studio {#try-agent-studio}

1. Mở **Không gian làm việc → Agent Studio** với vai trò người vận hành hoặc quản trị viên. Chọn Codex hoặc Antigravity. Trong mục **Chi tiết kết nối**, sao chép lệnh kết nối và chạy lệnh đó trên máy chủ daemon dưới quyền người dùng hệ điều hành sở hữu gói đăng ký. Giữ cho tiến trình đó tiếp tục chạy.
2. Chọn **Lập kế hoạch dự án** trong không gian làm việc hệ thống. Mô tả công việc và một kết quả bạn có thể quan sát được. Ví dụ: “Ghi lại kết quả của một lượt kiểm tra cục bộ để tôi có thể xem lại vào ngày mai.” Tác nhân phân tích sẽ hỏi thêm các chi tiết còn thiếu như lượt kiểm tra chạy theo yêu cầu hay cần một dịch vụ thường trú.
3. Mở **Xem xét mẫu khởi tạo dự án** khi đề xuất đã sẵn sàng. Biểu mẫu hiển thị đích không gian làm việc, các gói phụ thuộc chính xác, câu lệnh, tác động và tệp mã nguồn. Bạn có thể thay đổi bất kỳ lựa chọn nào. Máy chủ sẽ tạo bản xem xét mới khi kế hoạch thay đổi.
4. Quản trị viên có thể chọn **Tạo dự án** để ghi và đăng ký các tệp đã xem xét. Tệp README được tạo ra sẽ cung cấp các lệnh cài đặt và chạy lần đầu. Biểu mẫu tương tự cũng có sẵn trực tiếp trong mục **Dự án**.

Đối với một dự án đã đăng ký từ trước, hãy chọn không gian làm việc của dự án đó và mở một cuộc hội thoại tại đây. Trình kết nối sẽ tự động phát hiện các mô hình từ CLI của nhà cung cấp đã cài đặt. Hãy chọn một mô hình cụ thể hoặc cung cấp một chính sách hợp lệ để tự động định tuyến theo tác vụ và ngân sách. Mỗi lượt hoàn thành sẽ ghi lại số lượng token mà nhà cung cấp báo cáo. Một thư mục làm việc tạm thời riêng tư giúp tách biệt cuộc hội thoại khỏi các tệp dự án. **Đính kèm văn bản** sẽ thêm phần văn bản đã chọn vào câu lệnh nhắc có thể chỉnh sửa. Nhà cung cấp nhận văn bản được gửi thông qua tài khoản của người đăng ký.

[Chọn giữa Xec, Kysera và dịch vụ](./projects.md#choose-a-project) giải thích chính xác những gì mỗi mẫu khởi tạo sẽ chạy.

## Gửi luồng sang bộ điều khiển khác để xem xét {#peer-flow-review}

Omnitron 0.4.15 bao gồm quy trình làm việc này. Cả hai bộ điều khiển phải chạy dịch vụ **Luồng**, và bộ điều khiển gửi phải đã đăng ký bộ điều khiển nhận cũng như phê duyệt khóa máy chủ SSH của nó.

Quá trình chuyển giao chấp nhận các đồ thị đã lưu có dung lượng tối đa 64 KiB chứa các nút **Đầu vào thủ công** và **Thông báo cục bộ**. Quá trình này chia sẻ tên luồng, các nút, nội dung thông báo và các kết nối. Tin nhắn Studio, bộ nhớ và thông tin xác thực nhà cung cấp vẫn nằm lại trên bộ điều khiển nguồn. Đối với đề xuất Studio riêng tư, hãy sử dụng **Gửi để quản trị viên xem xét** trước để quản trị viên cục bộ có thể mở phiên bản đã lưu.

1. **Quản trị viên gửi.** Mở luồng đã lưu trong dự án của nó và chọn **Chia sẻ với bộ điều khiển**. Chọn nút nhận, xem xét đồ thị, sau đó chọn **Chuẩn bị đề nghị công khai**. Gửi đề nghị công khai đó cho quản trị viên nhận qua kênh liên lạc đã thiết lập của bạn.
2. **Quản trị viên nhận.** Mở **Luồng** trong dự án có cùng tên và chọn cùng stack nếu bên nguồn có sử dụng. Chọn **Nhận luồng**, dán đề nghị vào và đối chiếu ID chuyển giao, thông tin đăng ký nguồn và mã băm đồ thị với bên gửi. Chọn **Cấp lời mời** và gửi lại lời mời công khai. Lời mời này có hiệu lực trong mười phút và có thể thu hồi bằng **Thu hồi lời mời** cho đến khi bản nháp được gửi tới.
3. **Quản trị viên gửi.** Dán lời mời, xác minh thông tin đăng ký của bên nhận và chọn **Gửi đồ thị đã xem xét**. Bên gửi xác minh bản cài đặt đã phát hành lời mời trên kết nối Netron đã xác thực trước khi gửi đồ thị được mã hóa. Mỗi bên tự kiểm tra thông tin đăng ký dự án của mình.
4. **Quản trị viên nhận.** Sử dụng đề nghị ban đầu cùng với **Kiểm tra chuyển giao đến**, sau đó chọn **Mở bản nháp đã nhận**. Bên đích sẽ ghi nhận đồng thời một bản nháp ở trạng thái chưa kích hoạt và biên nhận của nó. Xem trước đồ thị và phê duyệt kích hoạt riêng biệt trong một phiên cục bộ. Giờ đây, mỗi bộ điều khiển có thể chỉnh sửa và vận hành độc lập bản sao của riêng mình.

Nếu phản hồi bị thất lạc, hãy mở lại luồng đã lưu ban đầu, chọn cùng nút đó, dán lời mời ban đầu và chọn **Kiểm tra biên nhận**. Sau khi đã được chấp nhận, một lượt chuyển giao sẽ trả về ID bản nháp đích và phiên bản đầu tiên bất chấp việc khởi động lại, hết hạn lời mời hay các chỉnh sửa về sau. Nếu việc chuyển giao vẫn chưa được xác nhận, hãy giữ lại lời mời ban đầu cho lần kiểm tra tiếp theo. Lời mời đã bị thu hồi hoặc hết hạn mà chưa sử dụng sẽ cần một đề nghị mới.

## Các quy trình làm việc và giới hạn hiện tại {#the-everyday-experience}

| Quy trình làm việc | Đã có trong bản 0.4.15 | Những phần vẫn cần triển khai |
| --- | --- | --- |
| Khởi tạo dự án | Thảo luận yêu cầu, kiểm tra các tệp và gói phụ thuộc của mẫu khởi tạo, đồng thời phê duyệt việc tạo trong mục Dự án | Tác nhân chỉnh sửa trong một bản checkout cô lập với cơ chế nghiệm thu độc lập |
| Thay đổi dự án hiện có | Mở phòng Studio của dự án, đính kèm văn bản đã chọn, chỉ định người xem xét và ghi lại kết quả | Áp dụng bản vá do tác nhân đề xuất vào cây làm việc |
| Tự động hóa một thao tác | Vẽ đồ thị, xem trước mẫu, xem xét phiên bản sửa đổi và theo dõi biên nhận gửi | Chỉnh sửa và kích hoạt đồ thị của bộ điều khiển khác từ cùng một trình chỉnh sửa |
| Giám sát hệ thống mạng lưới | Chọn một nút và điểm gắn kết đã đăng ký, theo dõi dung lượng trống và kiểm tra các khoảng trống dữ liệu sau khi kết nối lại | Phát lại các mẫu dữ liệu chưa từng được gửi tới bộ điều khiển giám sát |
| Làm việc từ điện thoại | Sử dụng Console tương thích đa màn hình để theo dõi tác vụ và xem xét các đề xuất | Ứng dụng di động gốc và các thao tác trên thiết bị có sự đồng thuận |

## Nền tảng và các hạng mục còn lại {#implementation-baseline}

Được đối chiếu với [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
và [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
vào ngày 16 tháng 11 năm 2026. Bảng dưới đây mô tả bản triển khai tại thời điểm lịch sử đó. Các phần hướng dẫn ở trên mô tả phòng nhóm, MCP theo phạm vi từng lượt chạy và hộp thư đến luồng bền vững được phát hành sau đó.

| Bản triển khai hiện có | Tái sử dụng | Khoảng trống trước khi thiết kế này có thể phát hành |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) và Xec Pipeline | Kiểm tra tính hợp lệ của đồ thị, thực thi, hủy bỏ, kiểm tra phiên bản sửa đổi và bản ghi lượt chạy | Chỉ kích hoạt thủ công; việc khởi động lại đánh dấu công việc chưa hoàn thành là bị gián đoạn; chưa phải là bộ thực thi quy trình tùy ý bền vững |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Truyền dữ liệu, sắp xếp thứ tự phụ thuộc và các phạm vi lệnh sở hữu | Trạng thái tác vụ được giữ trong bộ nhớ; các hàm callback JavaScript không tự động phát lại được |
| Các thao tác phát hành và sao lưu của Omnitron | Kế hoạch theo phạm vi, định danh tạo phẩm, nhật ký thao tác chọn lọc và đối soát | Chưa có cam kết thực thi chính xác một lần phổ quát cho các tác động bên ngoài tùy ý |
| Netron, Titan và Access | Các thành phần cơ bản về giao tiếp, vòng đời, chủ thể và chính sách | Ủy quyền tác nhân theo phạm vi lượt chạy và thực thi kiểm soát tại mọi ranh giới công cụ |
| [MCP bridge](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Các công cụ cục bộ hiện có cho người vận hành | Vòng đời giao thức, xác thực, hủy bỏ và mức độ đồng thời giới hạn cần được kiểm định trước khi dùng làm trình trung gian tác nhân bị giới hạn |
| Prism và Lumen | Giao diện dùng chung, tài liệu tương tác, tìm kiếm cục bộ và xuất bản tĩnh | Trình kết xuất di động gốc và công cụ biên soạn trực quan cho các thao tác quy trình bổ sung |

Cầu nối MCP tại phiên bản đó công bố một giao thức và phiên bản cũ cố định, tự gửi thông báo khởi tạo và bỏ qua các thông báo hủy. Quyền truy cập cục bộ hiện có của người vận hành không được phép đại diện như một danh tính tác nhân được chạy trong sandbox. [Thiết kế bảo mật tác nhân](./agents.md) vẫn là tài liệu quy chuẩn cho việc ủy quyền và cô lập; tài liệu này bổ sung ngữ nghĩa về khởi tạo, liên kết giữa các bộ điều khiển và quy trình làm việc mà không định nghĩa một hệ thống phân quyền thứ hai.

## Tài liệu tham khảo về điều phối và tự động hóa {#reference-systems}

| Tài liệu tham khảo | Đầu vào thiết kế hữu ích | Quyết định của Omnitron |
| --- | --- | --- |
| [Kiến trúc T3 Code](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | Workspace thuộc sở hữu của máy chủ, trạng thái client dùng chung, ý định giao dịch và xử lý hiệu ứng | Giữ nguyên các ranh giới này; sử dụng Netron/Titan và mô hình thao tác hiện có |
| [Runtime kết nối T3](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | Một vòng đời kết nối cho mỗi môi trường; tách biệt trạng thái truyền tải khỏi độ tươi mới của dữ liệu | Đặt logic đồng bộ hóa dùng chung ở tầng client Netron, không đặt trong từng view riêng lẻ |
| [Impeccable](https://impeccable.style/docs/) | Ngữ cảnh sản phẩm, ngữ cảnh hệ thống thiết kế, đánh giá có trọng tâm và các kiểm tra thiết kế mang tính xác định | Hướng dẫn chất lượng có phiên bản tích hợp sẵn cùng các kiểm tra độc lập; đánh giá chủ quan vẫn được gắn nhãn là nhận định |
| [Nhóm Claude Code](https://code.claude.com/docs/en/agent-teams) | Một trưởng nhóm, các thành viên được đặt tên, một danh sách tác vụ và các thông điệp có địa chỉ người nhận | Mỗi thành viên trong room có thể sử dụng một adapter cục bộ và hội thoại nhà cung cấp khác nhau |
| [Điều phối agent của OpenAI](https://openai.github.io/openai-agents-python/multi_agent/) | Một manager có thể giữ trách nhiệm trong khi các specialist thực hiện công việc | Thu thập kết quả của một nhóm phân công thành một lượt theo dõi tiếp theo cho cùng lead đó |
| [Nhóm bộ chọn AutoGen](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) và [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Lựa chọn vai trò và kết thúc tường minh | Ràng buộc quyền tham gia vào danh mục đã xác minh và giới hạn công việc con theo mỗi yêu cầu của người vận hành |
| [Khái niệm Node-RED](https://nodered.org/docs/user-guide/concepts) | Các luồng hướng thông điệp, subflow tái sử dụng được và cách kết hợp dễ hiểu | Cổng có kiểu dữ liệu cùng chính sách lưu trữ bền vững, backpressure và hiệu ứng tường minh |
| [Chế độ hàng đợi n8n](https://docs.n8n.io/hosting/scaling/queue-mode/) | Tách biệt tiếp nhận đầu vào, công việc xếp hàng và các worker | Hàng đợi dự án có giới hạn và cơ chế cấp phép đầu vào tường minh; việc thực thi vẫn nằm trong Xec |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Các bước agent tường minh, trạng thái luồng và quyết định của con người | Các bước agent sử dụng cùng hợp đồng tác vụ và trình xác minh như các điểm đầu vào khác |
| [Thực thi Temporal](https://docs.temporal.io/workflow-execution) và [Hành động Restate](https://docs.restate.dev/foundations/actions) | Chuyển đổi trạng thái bền vững và kết quả bên ngoài được ghi nhận | Áp dụng ngữ nghĩa bền vững tường minh mà không âm thầm thêm một dịch vụ thực thi khác |

T3 Code có các [client di động Expo/React Native](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json) thực tế và một [ứng dụng desktop Electron](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json). Phần [phân tích sản phẩm](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md) và [ranh giới hệ thống tệp tài khoản máy chủ](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md) của nó không phải là cấu hình mặc định được đề xuất ở đây. Workspace agent của Omnitron phải được cô lập khỏi tài khoản controller và các dự án khác. Thiết kế này không yêu cầu bất kỳ dịch vụ phân tích nào của bên thứ ba.

Đây là các nghiên cứu tham khảo, không phải các dependency được chọn để sao chép. T3 Code sử dụng [giấy phép MIT](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE). [Giấy phép Apache-2.0](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE) của Impeccable và các thông báo bản quyền áp dụng cho phần nội dung được tái sử dụng. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md) và [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) có ranh giới cấp phép khác nhau theo từng thành phần. Mọi việc tái sử dụng mã nguồn đều cần rà soát giấy phép theo từng tệp cụ thể và giữ nguyên các thông báo bản quyền.

## Một đường dẫn thực thi duy nhất {#one-execution-path}

```mermaid
flowchart TB
  subgraph Clients["Engineer-owned clients"]
    Web["Prism web / desktop"]
    Mobile["Mobile client"]
    CLI["CLI / agent adapters"]
  end
  Netron["Netron contracts"]
  Policy["Policy and admission"]
  Journal[("Intent and evidence")]
  subgraph Workers["Isolated execution under Omnitron"]
    Agent["Agent worker"]
    Verifier["Independent verifier"]
    Xec["Xec execution"]
  end
  Targets["Scoped targets"]
  Web --> Netron
  Mobile --> Netron
  CLI --> Netron
  Netron --> Policy
  Policy -->|Commit intent before effects| Journal
  Journal -->|Admitted work| Workers
  Agent -->|Proposed tool call| Policy
  Verifier -->|Evidence| Journal
  Xec -->|Authorised effect| Targets
  Targets -->|Observed result| Journal
```

| Tầng | Trách nhiệm duy nhất |
| --- | --- |
| Netron | Truyền tải có kiểu dữ liệu, yêu cầu đã xác thực, subscription và backpressure; các giao thức bên ngoài được chuyển đổi ở lớp biên |
| Titan và Access | Vòng đời dịch vụ, lan truyền principal và đánh giá chính sách dùng chung |
| Xec Core/Ops | Phạm vi thực thi, hủy bỏ, target, kiểm tra đồ thị hợp lệ và các primitive thực thi quy trình làm việc có thể tái sử dụng |
| Omnitron | Dự án, bố trí tài nguyên, tiếp nhận tác vụ, điều phối bền vững, biên nhận thao tác và đối soát đặc thù theo miền |
| Prism | Các thành phần điều khiển workbench nhất quán, trình chỉnh sửa đồ thị, giao diện rà soát, khả năng tiếp cận và design token dùng chung |
| Lumen | Tài liệu có phiên bản dành cho con người và agent, ví dụ và hướng dẫn kỹ thuật |
| Kysera/Titan Database | Repository có giao dịch và tiến hóa schema; không tạo tầng lưu trữ bền vững thứ hai mang tính chắp vá |

Giữ các thao tác đồ thị mang tính xác định và ngữ nghĩa tác vụ khả chuyển trong Xec. Omnitron cung cấp các adapter về lưu trữ bền vững, principal và tài nguyên cho engine đó. Không triển khai một bộ lập lịch thử lại cho canvas, một bộ khác cho agent và một bộ thứ ba cho CLI. Không diễn giải một script Xec tùy ý như một quy trình làm việc có thể phát lại an toàn: nó là một hoạt động tường minh với các hiệu ứng đã được khai báo.

## Tác vụ, lần chạy, lượt thử và hiệu ứng {#task-run-attempt-and-effect}

Một **tác vụ (task)** nắm giữ kết quả mong muốn và hợp đồng nghiệm thu. Một **lần chạy (run)** ghim cố định một kế hoạch, snapshot mã nguồn, chính sách và ngân sách. Một **lượt thử (attempt)** là một lần thực thi của một bước. Một **hiệu ứng (effect)** định danh một thay đổi bên ngoài dự kiến xuyên suốt các lần thử lại. Một hội thoại với nhà cung cấp được gắn vào một lần chạy; nó không phải là trạng thái gốc có thẩm quyền của lần chạy đó.

Lưu trữ việc khử trùng lặp lệnh, kiểm tra phiên bản kỳ vọng, chuyển đổi trạng thái và ý định outbox trong cùng một giao dịch. Một worker nhận xử lý một mục outbox theo cơ chế lease và fencing generation. Một lệnh trùng lặp có cùng phạm vi tác nhân và mã băm payload sẽ trả về biên nhận gốc; cùng ID nhưng khác payload sẽ bị từ chối. Tuyệt đối không thực hiện I/O ra bên ngoài bên trong giao dịch đó.

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Validated: contracts and policy pass
  Validated --> AwaitingApproval: policy requires a decision
  Validated --> Admitted: existing grant is sufficient
  AwaitingApproval --> Admitted: matching unexpired approval
  Admitted --> Running: worker claim committed
  Running --> Verifying: effects observed
  Verifying --> Succeeded: acceptance evidence passes
  Verifying --> Failed: criteria fail
  Running --> Waiting: durable timer, event or human input
  Waiting --> Running: accepted resume event
  Running --> Reconciling: outcome is unconfirmed
  Reconciling --> Verifying: result established
  Reconciling --> Blocked: evidence insufficient
  Running --> Cancelling: cancellation requested
  Cancelling --> Cancelled: termination confirmed
  Cancelling --> Reconciling: termination unconfirmed
```

Yêu cầu hủy bỏ không đồng nghĩa với việc hủy bỏ đã hoàn tất. Bù trừ (compensation) là một thao tác mới đã được cấp phép với kết quả riêng; nó không xóa bỏ lịch sử ban đầu. Khôi phục mã nguồn không hoàn tác được một email đã gửi, một khoản thanh toán hay một lượt migration cơ sở dữ liệu. Quá trình khôi phục phải kiểm tra biên nhận của bên nhận trước khi thử lại một hiệu ứng chưa được xác nhận. Nếu không có hỗ trợ tính lũy đẳng (idempotency) hoặc đối soát, hãy dừng lại để chờ quyết định thay vì hứa hẹn thực thi chính xác một lần.

## Bản ghi bền vững và ranh giới giao thức {#durable-records}

Dưới đây là các bản ghi ngữ nghĩa được đề xuất, chưa phải là các kiểu SDK đã xuất bản. Hãy định nghĩa schema runtime một lần rồi suy xuất ra các TypeScript DTO, biểu mẫu CLI, biểu mẫu Console và các adapter giao thức bên ngoài từ đó.

| Bản ghi | Định danh và ràng buộc bắt buộc |
| --- | --- |
| Hợp đồng tác vụ | ID tác vụ, principal chịu trách nhiệm, phiên bản yêu cầu, phiên bản nghiệm thu, chính sách workspace và dữ liệu |
| Kế hoạch chạy | ID lần chạy, phiên bản tác vụ, mã băm mã nguồn/artifact, các bước có kiểu dữ liệu, target, phiên bản chính sách và phần dự trữ ngân sách |
| Ủy quyền (Grant) | Bên cấp, chủ thể, đối tượng tiếp nhận, ủy quyền cha, các thao tác/tài nguyên được phép, thời hạn và thế hệ thu hồi |
| Quyết định | Mã băm kế hoạch, tác nhân, quyết định, thời hạn, nonce dùng một lần và yêu cầu phân tách nhiệm vụ |
| Ý định hiệu ứng | Các ID lần chạy/bước/lượt thử, ID hiệu ứng ổn định, bên nhận, mã băm đầu vào và lớp phát lại |
| Biên nhận | ID hiệu ứng, định danh bên nhận, thế hệ thẩm quyền, kết quả quan sát được và các tham chiếu bằng chứng |
| Sự kiện | ID luồng, số thứ tự có trật tự, phiên bản schema, các ID nhân quả/tương quan và tham chiếu payload có giới hạn |
| Bằng chứng | ID tiêu chí, định danh/phiên bản trình xác minh, mã băm artifact/môi trường, kết quả, mức độ đầy đủ và các tham chiếu artifact được lưu giữ |

Một biên nhận không thể chứng minh nhiều hơn những gì bên nhận đã quan sát được. Hãy sử dụng các trạng thái kết quả tách biệt cho: đã tiếp nhận, đã bắt đầu, thành công, thất bại, đã hủy và chưa xác nhận. Không bao giờ gộp chung tình huống hết thời gian chờ (timeout) hoặc mất phản hồi thành thất bại-không-có-hiệu-ứng. Số nguyên tuần tự hóa, đơn vị thời gian và các trường vắng mặt/không xác định đều phải có schema tường minh. Bảo toàn các lỗi có cấu trúc và dữ liệu chẩn đoán có giới hạn mà không gửi bí mật về phía client.

Giao thức ban đầu cần có các thao tác kiểm tra (inspect), xác thực (validate), chuẩn bị (prepare), cấp phép đầu vào (admit), quan sát (observe), hủy (cancel), đối soát (reconcile) và bù trừ (compensate). Các phương thức chỉ đọc không được khởi chạy công việc. Thao tác chuẩn bị trả về chính xác các hiệu ứng và những yêu cầu chưa được giải quyết. Thao tác cấp phép đầu vào so sánh mã băm đã rà soát với các phiên bản liên quan hiện tại một cách nguyên tử. Thao tác đối soát truy vấn thao tác đang tồn tại; nó không âm thầm tạo thêm một lần chạy khác.

Lưu trữ trạng thái tác vụ/lần chạy, các quyết định, biên nhận lệnh và các hiệu ứng đang chờ xử lý thông qua lớp trừu tượng cơ sở dữ liệu hiện có. Cơ chế lease tài nguyên và ràng buộc duy nhất sẽ bảo vệ quá trình cấp phép đầu vào đồng thời. Giữ các tệp log lớn, media và artifact tách khỏi các hàng trạng thái nóng; lưu các tham chiếu có kiểm soát kèm siêu dữ liệu về thời gian lưu giữ và quyền truy cập. Việc giữ chỗ ngân sách mang tính giao dịch xuyên suốt cây tác vụ và được hoàn trả khi xác nhận hoàn tất, chứ không dựa vào ước tính của agent. Dành riêng một phần năng lực cho khôi phục và chẩn đoán để các worker bị quá tải không tự chặn chính thao tác hủy của chúng.

Các subscription tiếp tục từ số thứ tự riêng theo từng luồng và có bộ đệm giới hạn. Khi lịch sử đã được nén gọn, hãy trả về một ranh giới snapshot tường minh; client không được gộp một bản phát lại không đầy đủ vào một bản chiếu (projection) mới hơn. Sao lưu cơ sở dữ liệu, khôi phục và nén lịch sử phải bảo toàn các quyền cấp còn hiệu lực, các hiệu ứng tồn đọng và dữ liệu khử trùng lặp lệnh trong suốt khoảng thời gian lưu giữ đã công bố.

## Chương trình trực quan và mã nguồn là cùng một artifact {#visual-programs-and-source}

Sử dụng một biểu diễn trung gian có phiên bản và được xác thực theo schema cho tập con quy trình làm việc khả chuyển. Biểu diễn này chứa các ID nút ổn định, các cổng đầu vào/đầu ra có kiểu dữ liệu, các cạnh phụ thuộc, lớp hiệu ứng, tham chiếu target, thời gian chờ, chính sách thử lại và bù trừ, phiên bản artifact và các yêu cầu tài nguyên có giới hạn. Tọa độ trên canvas chỉ là siêu dữ liệu trình bày, không mang ý nghĩa thực thi.

Khai báo TypeScript được sinh ra của tập con này và trình chỉnh sửa trực quan phải chuyển đổi qua lại hai chiều qua cùng một biểu diễn mà không làm mất ngữ nghĩa. Mã TypeScript tùy ý vẫn là một hoạt động mã được ghim với đầu vào và đầu ra tường minh; nó không bị dịch ngược âm thầm thành một đồ thị có thể chỉnh sửa. Các cấu trúc không được hỗ trợ phải được hiển thị đúng như vậy, tuyệt đối không xấp xỉ hóa.

Các nút ban đầu gồm: đầu vào, biến đổi có kiểu dữ liệu, rẽ nhánh, ánh xạ song song có giới hạn, tác vụ Xec, thao tác Netron, tác vụ agent, xác minh, quyết định của con người, bộ hẹn giờ và đầu ra. Vòng lặp yêu cầu giới hạn số lần lặp hoặc ngân sách thời gian. Ngữ nghĩa hợp nhất (join) phân biệt rõ kết quả tất cả, thành công đầu tiên và theo đa số tối thiểu (quorum). Các cạnh thất bại và hủy bỏ đều được khai báo tường minh. Các bí mật sử dụng tham chiếu do máy chủ phân giải, không bao giờ dùng trường văn bản trên canvas.

Một phiên bản luồng sẽ bất biến ngay khi được cấp phép đầu vào. Việc chỉnh sửa sẽ tạo ra một phiên bản mới. Các lần chạy đang hoạt động vẫn giữ nguyên định nghĩa đã ghim của chúng. Nâng cấp hoặc di chuyển một lần chạy đang chờ là một thao tác cần rà soát kèm các bước kiểm tra tính tương thích schema trạng thái. Các bộ kích hoạt cron, webhook và sự kiện trong tương lai đòi hỏi con trỏ bền vững, khử trùng lặp, chính sách xử lý bỏ lỡ lịch (misfire), hành vi múi giờ/giờ mùa hè (DST) và xử lý quá tải trước khi phát hành.

Trình chỉnh sửa cung cấp một danh sách bước có thể thao tác bằng bàn phím tương đương với canvas, báo lỗi kết nối theo kiểu dữ liệu, hoàn tác/làm lại, bản so sánh (diff) dễ đọc và bằng chứng theo từng bước. Các đồ thị lớn sẽ tải chi tiết theo nhu cầu. Thiết bị di động ban đầu chỉ kiểm tra và điều khiển các lần chạy; màn hình nhỏ không bị ép phải tái hiện lại canvas của máy tính để bàn.

Tài liệu [thiết kế runtime tự động hóa](./workflow-runtime.md) đặc tả ngữ nghĩa dữ liệu và điều khiển, hợp đồng connector, lập lịch, gỡ lỗi và các kịch bản nghiệm thu đối chiếu cho biểu diễn dùng chung này.

## Liên kết tác nhân tuân theo thẩm quyền con người {#agent-federation}

Mỗi tác vụ đều có một con người chịu trách nhiệm hoặc một service principal được quản trị tường minh. Một tác nhân chỉ có thể tạo tác vụ con trong phạm vi quyền cấp có thể ủy quyền. Tác vụ con nhận phần giao của thẩm quyền hiện tại từ tác vụ cha, chính sách dự án, các đích đến được phép, phạm vi chạy, thời hạn hiệu lực và ngân sách còn lại. Việc ủy quyền không thể làm tăng quyền, đặt lại ngân sách hay che giấu nguồn gốc phả hệ.

Mỗi miền tin cậy tự xác thực việc tiếp nhận của mình. Các thông điệp đã ký ràng buộc người gửi, người nhận, các ID tác vụ/lượt chạy, bản tóm lược payload, nonce và thời hạn hiệu lực. Quảng bá năng lực của một nút từ xa chỉ mô tả tính tương thích; nó không phải là một quyền cấp truy cập. Các nút đã đăng ký ghim chặt danh tính và duy trì cơ chế chống phát lại. Hành vi thu hồi quyền và phân vùng mạng được quy định tường minh: các thay đổi mới đòi hỏi thẩm quyền hiện hành hợp lệ; các hiệu ứng đã được tiếp nhận đòi hỏi cơ chế cô lập có giới hạn.

Tính đồng thời được áp dụng theo từng không gian làm việc, stack hoặc tài nguyên bị ảnh hưởng khác. Các dự án độc lập tiến triển song song với nhau. Hai tác nhân không thể đồng thời nâng cấp các phiên bản xung đột của cùng một dự án. Sắp xếp thứ tự khóa một cách nhất quán và sử dụng compare-and-set khi commit; tình trạng tranh chấp hàng đợi phải được hiển thị rõ ràng. Một dự án bị treo không được phép giữ khóa phát hành trên toàn hệ thống.

MCP phơi bày các công cụ, [ACP](https://agentclientprotocol.com/get-started/introduction)
điều phối các tác nhân lập trình, và [A2A](https://a2a-protocol.org/latest/specification/)
có thể cung cấp khả năng tương tác tác vụ bên ngoài. Chúng kết thúc tại một bộ điều hợp nhận thức chính sách. Giao tiếp nội bộ vẫn sử dụng Netron. Token của nhà cung cấp, phiên truyền tải và các năng lực Omnitron là các thông tin xác thực tách biệt; không thành phần nào được chuyển tiếp để thay thế cho thành phần khác.

## Quyền riêng tư thuộc về từng biên {#privacy-on-each-edge}

Mã nguồn, nhật ký, ảnh chụp màn hình, ngữ cảnh mô hình và các tạo phẩm được tạo ra đều mang thông tin chủ sở hữu, phân loại và các đích đến được phép. Chính sách tương tự áp dụng cho các lệnh gọi mô hình, ủy quyền tác nhân, tải lên tạo phẩm, bản xem trước và xuất dữ liệu hỗ trợ. Các bản tóm tắt phái sinh giữ nguyên các ràng buộc của nguồn trừ khi một thao tác biên tập ẩn thông tin hoặc giải mật được ủy quyền thiết lập một dạng thức mới được cho phép.

Các mô hình cục bộ và suy luận được lưu trữ riêng tư là các mục tiêu hạng nhất. Mô hình đám mây là một lựa chọn xuất dữ liệu ra ngoài có chủ đích, hiển thị rõ nhà cung cấp, điểm cuối và phạm vi nội dung. Lỗi của mô hình cục bộ không bao giờ âm thầm xuất tác vụ của nó sang một nhà cung cấp đám mây. Đầu ra của mô hình luôn không đáng tin cậy ngay cả khi suy luận được thực hiện cục bộ.

Các worker tác nhân chỉ nhận một không gian làm việc có phạm vi giới hạn và các công cụ qua môi giới, chứ không nhận Unix socket của daemon, Docker socket, thư mục gốc của máy chủ hoặc kho lưu trữ thông tin xác thực kế thừa. Quyền truy cập shell không hạn chế dưới tài khoản bộ điều khiển sẽ vô hiệu hóa các quyền logic của dự án. Từ chối việc gắn kết thư mục máy chủ và các kết nối ra ngoài không khai báo trong môi trường worker thực tế; kiểm thử các đường thoát qua symlink, tiến trình con và mạng. Mức độ hỗ trợ cô lập của hệ điều hành và container phải được báo cáo theo từng nền tảng.

## Web, máy tính để bàn và thiết bị di động {#clients-and-devices}

Chia sẻ các lược đồ giao thức, cơ chế đồng bộ hóa, trạng thái miền đã chuẩn hóa, ID lệnh và ngữ nghĩa lỗi. Cung cấp cho mỗi môi trường một chủ sở hữu kết nối duy nhất với số lần thử lại có giới hạn và khả năng khôi phục bằng phát lại/ảnh chụp nhanh. Máy khách hiển thị riêng biệt tình trạng kết nối và độ mới của dữ liệu. Việc chuyển đổi môi trường không bao giờ âm thầm dự phòng sang một nút khác.

Web và máy tính để bàn sử dụng Prism/MUI. Trình kết xuất di động gốc phải dùng chung các token và hợp đồng tương tác của Prism trong khi sử dụng các điều khiển gốc của nền tảng; các thành phần DOM của MUI không phải là thành phần React Native. Tách phần hành vi dùng chung trước khi tạo trình kết xuất riêng biệt. Đánh giá shell máy tính để bàn dựa trên các số đo về khởi động, bộ nhớ, cập nhật và yêu cầu hộp cát thay vì chọn theo thương hiệu.

Các lượt chạy phía máy chủ vẫn tiếp tục tồn tại khi máy khách đóng hoặc ngủ. Máy khách ngoại tuyến có thể đọc trạng thái bộ nhớ đệm đã gắn nhãn và chỉnh sửa bản nháp. Các lệnh có tính phá hủy không bị âm thầm đưa vào hàng đợi để thực thi sau. Việc phê duyệt từ điện thoại sẽ xác thực lại chính xác bản tóm lược kế hoạch, phiên bản đích, thẩm quyền của người gọi và thời hạn hiệu lực tại máy chủ.

Thông báo chỉ chứa một tham chiếu sự kiện mờ, không chứa mã nguồn hay bí mật. Thông báo đẩy gốc qua APNs/FCM kéo theo các dịch vụ nền tảng và nguy cơ lộ siêu dữ liệu; hãy đặt tính năng này ở dạng tùy chọn và mô tả rõ ranh giới đó. Các bản triển khai riêng tư có thể sử dụng đăng ký tiền cảnh hoặc một tuyến thông báo riêng tư được cấu hình tường minh.

**Quản lý thiết bị di động** khác với **sử dụng máy khách di động**. Việc đăng ký thiết bị và bản kê khai năng lực thiết bị định nghĩa các thao tác được phép. Tôn trọng quyền hệ điều hành và sự đồng thuận của người dùng; các API của iOS, Android, máy tính để bàn và thiết bị được quản lý không cung cấp mức kiểm soát giống nhau. Các thao tác thiết bị không được hỗ trợ sẽ vẫn ở trạng thái không khả dụng.

## Tốc độ nhờ tái sử dụng bằng chứng {#speed-through-evidence-reuse}

Bằng chứng kiểm định chỉ có thể tái sử dụng cho chính xác tạo phẩm, tập đóng phụ thuộc, phiên bản trình xác minh và môi trường thực thi liên quan mà nó đã kiểm thử. Lưu trữ các danh tính đó cùng với kết quả và chỉ vô hiệu hóa đồ thị con phụ thuộc bị ảnh hưởng. Một cây làm việc có thể thay đổi không bao giờ có thể thay thế cho một tạo phẩm đã niêm phong. Các kiểm tra về thẩm quyền đích hiện tại, bản phát hành được chọn và các hiệu ứng không thể đảo ngược luôn phải được kiểm tra mới tại thời điểm tiếp nhận.

Biên dịch một lần; truyền tải các tạo phẩm được định địa chỉ theo nội dung; tái sử dụng các tập đóng đã cài đặt được xác minh; tránh quét lặp lại và sao chép phần phụ thuộc nhiều lần. Lập kế hoạch sao lưu dựa trên thay đổi dữ liệu thực tế và điểm khôi phục yêu cầu. Giữ nguyên chính sách về độ mới và tính nhất quán của bản sao lưu; không tắt sao lưu để đạt mục tiêu độ trễ. Chuẩn bị sẵn bản ứng viên trước khi xảy ra bất kỳ gián đoạn dịch vụ nào.

Cấu hình đánh giá hiệu năng đề xuất: một bộ điều khiển cục bộ, mười dự án độc lập, 100 lượt chạy đang chờ, mười worker đang hoạt động, 10.000 bản ghi thao tác được lưu giữ, ổ SSD cục bộ và các đường dẫn LAN/WAN được đo riêng biệt. Đây là các mục tiêu ban đầu, không phải tuyên bố về hiệu năng hiện tại:

| Phép đo | Mục tiêu chấp nhận |
| --- | --- |
| `--help` / `--version` từ bộ nhớ đệm cục bộ | p95 dưới 100 ms; không quét bộ điều khiển hoặc cây gói |
| Tiếp nhận một thao tác cục bộ đã chuẩn bị sẵn | p95 dưới 250 ms, không bao gồm phần nhập liệu bắt buộc tường minh từ con người |
| Phản hồi giao diện người dùng với thao tác nhập cục bộ | p95 dưới 100 ms; việc xử lý luồng dữ liệu không được làm nghẽn tương tác |
| Kết nối lại và thiết lập độ mới dữ liệu trên LAN | p95 dưới 2 giây với kích thước ảnh chụp nhanh có giới hạn |
| Ảnh hưởng giữa các dự án độc lập | Một lượt chạy bị chặn không tạo ra tuần tự hóa toàn cục đối với việc tiếp nhận không liên quan |
| Bản phát hành nhỏ đã kiểm định, từ ứng viên đã cài đặt đến khi nút chấp nhận | Mục tiêu 1–5 phút, với thời gian sao lưu, truyền tải và khởi động lại được đo riêng |

Báo cáo cả các phép đo nguội và đo nóng, kích thước payload, phần cứng, các lỗi và tình trạng hết thời gian chờ. Không loại trừ các lượt chạy không thành công hoặc chuyển công việc tiên quyết ra ngoài đường dẫn được tính giờ để tạo ra sự cải thiện giả tạo.

## Quy tắc xử lý lỗi và tương thích {#failure-and-compatibility}

| Tình huống | Hành vi bắt buộc |
| --- | --- |
| Worker biến mất trước khi nhận việc | Một worker đủ điều kiện khác có thể nhận ý định chưa thay đổi đó |
| Worker biến mất sau khi điều phối | Phong tỏa hợp đồng thuê của nó; đối soát ID hiệu ứng ổn định trước khi điều phối lại |
| Bộ điều khiển không thể commit việc tiếp nhận | Không được phép bắt đầu bất kỳ hiệu ứng nào từ yêu cầu chưa commit đó |
| Cơ sở dữ liệu mất kết nối trong khi đang thực hiện | Không tiếp nhận các thay đổi mới; lưu giữ các kết quả đã quan sát được để đối soát mà không tự tạo trạng thái thành công giả |
| Một nút bị phân vùng mạng | Giới hạn công việc đã được tiếp nhận; không chuyển cùng một hiệu ứng không bất biến sang nút khác khi chưa phong tỏa bên nhận ban đầu |
| Máy khách hoặc mô hình mất kết nối | Công việc do máy chủ sở hữu và ngân sách của nó tiếp tục chạy theo chính sách; việc kết nối lại tầng truyền tải không tạo tác vụ mới |
| Hai phiên bản cạnh tranh cùng một không gian làm việc | Thực hiện compare-and-set cho một phiên bản; phiên bản còn lại nhận lỗi xung đột kèm yêu cầu xem xét mới |
| Runtime hoặc lược đồ thay đổi | Kiểm tra các hợp đồng được hỗ trợ và các bản di trú trước khi kích hoạt; giữ lại các tạo phẩm khôi phục tương thích |
| Oracle thay đổi trong quá trình chạy | Giữ nguyên các tiêu chí chạy đã ghim; một chính sách chấp nhận mới đòi hỏi một lần đánh giá mới tường minh |
| Một callback không thể tiếp tục một cách an toàn | Đánh dấu hiệu ứng của nó là chưa xác nhận hoặc bị gián đoạn và sử dụng cơ chế đối soát đã khai báo của nó; không phát lại mã tùy ý |

Các cổng kiểm thử chèn lỗi phải bao phủ mọi ranh giới giữa ý định bền vững, điều phối, hiệu ứng bên ngoài và commit biên nhận. Chạy chúng trên bên nhận và worker thực tế, bao gồm cả các phản hồi bị trễ/đảo thứ tự và thông điệp trùng lặp. Các bài kiểm thử cô lập liên dự án, hủy bỏ, thu hồi quyền và ngân sách cũng phải được chạy trong điều kiện đồng thời. Việc chỉ vượt qua bằng mô phỏng là không đủ.

## Thứ tự triển khai và các cổng phát hành {#implementation-order}

1. **Nền tảng thao tác dùng chung:** kiểm định vòng đời MCP và danh tính bị giới hạn, tập trung hóa các lược đồ và biên nhận, bổ sung đối soát hiệu ứng bền vững và lập lịch theo phạm vi. Các bài kiểm thử chèn lỗi phải đi trước quyền ghi của tác nhân.
2. **Studio dự án:** kiểm tra dự án hiện có và một mẫu dự án mới; bộ điều hợp mô hình cục bộ/riêng tư; chỉnh sửa cô lập, xem trước và chấp nhận độc lập. Sử dụng [bộ khung xác minh](./agent-harness.md) làm hợp đồng thực thi.
3. **Tự động hóa trực quan:** cung cấp cùng đồ thị Xec di động đó thông qua Prism; CLI và bảng vẽ tạo ra các phiên bản chuẩn tắc và kết quả giống hệt nhau.
4. **Liên kết:** bổ sung các bài kiểm thử tiếp nhận bên nhận, giữ chỗ ngân sách, thu hồi quyền và kết nối lại trên các nút Omnitron độc lập. Không cho phép tác nhân từ xa không bị giới hạn.
5. **Máy khách:** ưu tiên trạng thái dùng chung trên web/máy tính để bàn trước, sau đó là kiểm tra, quyết định và thông báo trên di động gốc; tính năng điều khiển thiết bị được phát hành theo từng năng lực đã xác thực.

Mỗi giai đoạn cung cấp một luồng dọc hoàn chỉnh kèm chẩn đoán và khôi phục. Không xuất bản các nút bấm chưa hoàn thiện hoặc che giấu một hợp đồng máy chủ còn thiếu đằng sau một bước kiểm tra chỉ ở phía máy khách. Các thao tác ứng dụng hiện có vẫn tiếp tục hoạt động bình thường trong khi các năng lực này được phát triển.

## Những ý tưởng cần chứng minh, không phải khẩu hiệu để phát hành {#ideas-to-prove}

- **Xem xét theo hệ quả:** hiển thị các tài nguyên bị ảnh hưởng, đích đến dữ liệu, thời gian ngừng hoạt động và các hiệu ứng không thể đảo ngược trước một thay đổi được đề xuất. So sánh mô hình đó với biên nhận thao tác thực tế sau khi thực thi.
- **Xác minh lại có chọn lọc:** duy trì một đồ thị phụ thuộc từ các yêu cầu đến các tạo phẩm và bằng chứng, nhờ đó một bất biến bị thay đổi chỉ làm mất hiệu lực chính xác các chứng minh phụ thuộc vào nó. Kiểm thử bộ làm mất hiệu lực bằng các cạnh cố tình bỏ sót.
- **Bằng chứng di động với nội dung riêng tư:** một nút khác có thể xác minh danh tính tạo phẩm và nguồn gốc chấp nhận mà không cần nhận mã nguồn thô hoặc nhật ký. Quyền truy cập vào phần thân bằng chứng là một quyền cấp riêng biệt; chữ ký chứng minh nguồn gốc, chứ không chứng minh tính xác thực cho tuyên bố của một trình xác minh độc hại.
- **Quyền tự chủ đạt được trong ranh giới:** việc đánh giá thành công lặp đi lặp lại có thể đề xuất một kịch bản vận hành hẹp hơn đã được phê duyệt trước. Cơ chế này không bao giờ tự cấp thẩm quyền mới, tự thay đổi oracle hoặc tự tăng ngân sách.

Đây là những sự kết hợp được đề xuất từ các kỹ thuật đã được kiểm chứng. Giá trị của chúng phải được đo lường so với một cách triển khai đơn giản hơn; không mặc định rằng tính mới mẻ hay sự vượt trội phổ quát là điều hiển nhiên.
