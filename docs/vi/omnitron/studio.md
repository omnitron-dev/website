---
id: "vi/omnitron/studio"
slug: "/vi/docs/omnitron/studio"
title: "Agent Studio và tự động hóa"
description: "Tạo nhóm với mô hình trưởng nhóm, kết nối các adapter cục bộ, chia sẻ công việc và xem xét các đề xuất tự động hóa trực tiếp trong trình chỉnh sửa luồng."
locale: "vi"
canonicalId: "omnitron/studio"
canonicalSha256: "0b2d8b47dd00480d"
---

# Agent Studio và tự động hóa {#agent-studio-and-automation}

:::info{title="Tính khả dụng"}
Omnitron 0.4.15 bao gồm các phòng làm việc nhóm, trình kết nối gói đăng ký cục bộ, trình chỉnh sửa luồng trực quan và các mẫu khởi tạo dự án mà bạn có thể xem xét trước khi tạo. Việc ủy quyền tác tử xuyên bộ điều khiển, ứng dụng di động gốc và các thao tác trên thiết bị là những mục tiêu thiết kế. [Ghi chú phát hành](../community/changelog.md)
:::

Điểm đầu vào `@omnitron-dev/omnitron/studio/mcp` cung cấp `openStudioMcp` cho một điểm cuối công cụ cục bộ có phạm vi theo lượt. Trình kết nối cung cấp hàm gọi và tín hiệu hủy. Phòng làm việc và lượt được ủy quyền của nó sẽ quyết định những yêu cầu nào được cấp phép. [Danh mục API](../reference/api-index.mdx)

## Làm việc theo nhóm {#team-room}

Mở **Agent Studio → New team** trong không gian làm việc của dự án. Đặt tên cho phòng. Chọn một trưởng nhóm có hỗ trợ công cụ phòng và chọn những nhà cung cấp nào khác được phép tham gia. Thiết lập số lượng thành viên tối đa, số lượt ủy quyền tối đa và bậc chi phí. Bạn có thể kiểm tra nhóm trống trước khi gửi tin nhắn đầu tiên.

Kết nối một adapter đã cài đặt bằng lệnh `omnitron studio connect <project> --account <id> --provider <name>`. Studio sẽ hiển thị lệnh tương ứng cho tài khoản và không gian làm việc đã chọn. Chạy `omnitron studio doctor` trên bộ điều khiển để kiểm tra mức độ sẵn sàng của chúng. Codex và các bản cài đặt Claude Code đã đăng nhập được hỗ trợ có thể đóng vai trò trưởng nhóm của phòng. Antigravity có thể hoàn thành nhiệm vụ được giao bằng adapter chạy nền nghiêm ngặt của nó. Kiểm tra Kimi tích hợp sẵn sẽ báo cáo xem bản cài đặt có khả dụng hay không. Để chạy Kimi trong phòng cần có trình kết nối đạt chuẩn cho bản cài đặt đó.

Để kết nối dịch vụ suy luận của riêng bạn, hãy chạy một trình kết nối trên bộ điều khiển dưới thẩm quyền của quản trị viên. Trình kết nối gọi `OmnitronStudio.connectAdapter` và công bố các mô hình của nó cho một tài khoản Console và dự án dưới một tên chẳng hạn như `example.org/research`. Chọn nó làm trưởng nhóm khi nó cung cấp các công cụ phòng, hoặc bật nó trong **Team limits → Allowed adapters** trước khi giao việc cho nó. Các nhóm hiện có vẫn giữ nguyên các nhà cung cấp đã được phê duyệt khi có trình kết nối mới tham gia.

| Bạn muốn | Thực hiện ở đâu | Điều bạn có thể kiểm chứng |
| --- | --- | --- |
| Gửi câu hỏi cho một thành viên | Chọn người nhận trong **Chat** | Nhật ký ghi rõ người gửi, người nhận và kết quả từ nhà cung cấp |
| Chia công việc giữa hai mô hình | **Members → Add member**, sau đó vào **Tasks**, hoặc yêu cầu trưởng nhóm ủy quyền | Các nhiệm vụ độc lập, trạng thái và kết quả trả về |
| Lưu giữ một ràng buộc đã thống nhất | **Memory → Add note** | Tác giả và phiên bản chỉnh sửa, bao gồm xung đột nếu có người đã sửa ghi chú trước đó |
| Biến một đề xuất thành tự động hóa | **Flows → Open in flow editor** | Không gian làm việc gốc, đồ thị có thể chỉnh sửa, sự kiện mẫu và các lượt gửi được đề xuất |

Trưởng nhóm có thể kiểm tra danh mục mô hình đang kết nối và yêu cầu bộ điều khiển huy động một chuyên gia đủ điều kiện. Việc lựa chọn mô hình tuân thủ giới hạn nhà cung cấp và giới hạn giá của phòng. Chỉ riêng tên mô hình mà trình kết nối công bố không cho biết thông tin gì về chi phí hay năng lực của mô hình đó. Khi các tác nhân được giao việc hoàn thành, kết quả của chúng sẽ được chuyển lại để trưởng nhóm tổng hợp ngay trong cuộc hội thoại gốc với nhà cung cấp.

Các thành viên trong nhóm có thể đọc những lượt trao đổi và ghi chú được chia sẻ tường minh. Các gói đăng ký cục bộ, cuộc hội thoại với nhà cung cấp và phiên làm việc của người vận hành vẫn giữ ở chế độ riêng tư. Để bàn giao một đề xuất cho quản trị viên khác, hãy chọn **Submit for administrator review** trong phòng và sao chép liên kết xem xét. Liên kết này sẽ mở đồ thị được chia sẻ trong không gian làm việc của dự án. Quản trị viên có thể kiểm tra các tham số và hiệu ứng mẫu của nó trước khi kích hoạt. [Xây dựng luồng kiểm tra dung lượng đĩa](./flows.md)

### CLI trình kết nối cục bộ, chính sách chọn mô hình và adapter tùy chỉnh {#studio-cli-and-model-policy}

Kiểm tra các CLI nhà cung cấp đã cài đặt và kết nối adapter gói đăng ký cục bộ từ
máy chủ bộ điều khiển:

```bash
omnitron studio doctor [--provider <name>] [--binary <path>]
omnitron studio connect [project] \
  --account <id> --provider <name> \
  [--planning] [--binary <path>] [--model-policy policy.json] [--jobs 2]
```

- **Giới hạn đồng thời và kích thước dữ liệu:** `--jobs` chấp nhận `1–8` lượt xử lý đồng thời
  (mặc định `1` đang chạy, `16` trong hàng đợi). Mỗi tin nhắn riêng lẻ và đoạn văn bản
  đính kèm bị giới hạn ở mức `32 KiB`. Các lượt bị gián đoạn cung cấp các nút điều khiển rõ ràng:
  **Stop turn**, **Retry same request** và **Withdraw request**.
- **Trách nhiệm và chính sách chọn mô hình:** mỗi nhiệm vụ Studio khai báo một
  trách nhiệm — `analyst` (`general`/`reasoning`), `engineer` (`code`), `reviewer`
  (`reasoning`/`code`), hoặc `operator` (`general`/`reasoning`).
  Các vai trò này xác định đầu ra kỳ vọng (`analysis`, `patch`, `review`,
  `runbook`) và không bao giờ thay thế RBAC của Omnitron. Các hàm trợ giúp dùng chung an toàn cho trình duyệt
  được xuất từ `@omnitron-dev/omnitron/dto/services`
  (`assertStudioAssignment`, `selectStudioModel`, `studioRoleRequirements`,
  `studioCatalogFromListing`, `createStudioProviderInput`, `studioUsageReport`)
  yêu cầu mức trần `maxPrice` hoặc `maxCostTier` tường minh để chọn tự động,
  phân giải các trường hợp ngang điểm theo thứ tự code-point của ID mô hình, giữ nguyên các bộ đếm token
  hoặc chi phí bị thiếu dưới dạng `null` (không bao giờ là `0`), và từ chối tự động chuyển dự phòng âm thầm khi thử lại.
- **Adapter nhà cung cấp tùy chỉnh:** một tiến trình quản trị viên cục bộ kết nối qua
  `UnixSocketTransport`, công bố tối đa `32` danh mục cho mỗi tài khoản dưới một
  ID nhà cung cấp có namespace (chẳng hạn như `example.org/research`), và chạy vòng lặp
  `connectAdapter` → `nextTurn` → `heartbeat` → `finishTurn` →
  `disconnectAdapter` trên `OmnitronStudio`, đồng thời phục vụ các công cụ có phạm vi theo lượt thông qua
  `openStudioMcp` → `OmnitronStudio.teamTool`.

## Trải nghiệm Agent Studio {#try-agent-studio}

1. Mở **Workspace → Agent Studio** với tư cách người vận hành hoặc quản trị viên. Chọn Codex hoặc Antigravity. Trong mục **Connection details**, sao chép lệnh kết nối và chạy nó trên máy chủ daemon dưới tài khoản người dùng hệ điều hành sở hữu gói đăng ký. Giữ nguyên tiến trình đó tiếp tục chạy.
2. Chọn **Plan a project** trong không gian làm việc hệ thống. Mô tả công việc và một kết quả mà bạn có thể quan sát được. Ví dụ: “Ghi lại kết quả của một lần kiểm tra cục bộ để tôi có thể xem lại vào ngày mai.” Tác nhân phân tích sẽ hỏi thêm các chi tiết còn thiếu như việc kiểm tra chạy theo yêu cầu hay cần một dịch vụ chạy thường trực.
3. Mở **Review project starter** khi đề xuất đã sẵn sàng. Biểu mẫu hiển thị đường dẫn đích trong không gian làm việc, các gói phụ thuộc chính xác, các lệnh, hiệu ứng và tệp mã nguồn. Bạn có thể thay đổi bất kỳ lựa chọn nào. Máy chủ sẽ tạo bản xem xét mới khi kế hoạch thay đổi.
4. Quản trị viên có thể chọn **Create project** để ghi và đăng ký các tệp đã xem xét. Tệp README được tạo ra cung cấp các lệnh cài đặt và chạy lần đầu. Biểu mẫu tương tự cũng có sẵn trực tiếp trong **Projects**.

Đối với một dự án hiện có đã đăng ký, hãy chọn không gian làm việc của dự án đó và mở một cuộc hội thoại tại đó. Trình kết nối sẽ khám phá các mô hình từ CLI nhà cung cấp đã cài đặt. Bạn có thể chọn một mô hình tường minh, hoặc cung cấp chính sách đủ điều kiện để định tuyến tự động theo tác vụ và ngân sách. Mỗi lượt hoàn thành sẽ ghi lại số lượng token mà nhà cung cấp báo cáo. Một thư mục làm việc tạm thời riêng biệt sẽ tách cuộc hội thoại khỏi các tệp của dự án. **Attach text** giúp thêm đoạn văn bản đã chọn vào prompt có thể chỉnh sửa. Nhà cung cấp nhận văn bản đã gửi thông qua tài khoản của người đăng ký.

[Lựa chọn Xec, Kysera và một dịch vụ](./projects.md#choose-a-project) giải thích chính xác những gì mỗi mẫu khởi tạo sẽ chạy.

## Gửi luồng sang bộ điều khiển khác để xem xét {#peer-flow-review}

Omnitron 0.4.15 đã bao gồm quy trình làm việc này. Cả hai bộ điều khiển đều phải bật **Flows**, và bộ điều khiển gửi phải đã kết nạp bộ điều khiển nhận cũng như phê duyệt khóa máy chủ SSH của nó.

Quá trình truyền tải chấp nhận các đồ thị đã lưu có dung lượng tối đa 64 KiB chứa các nút **Manual input** và **Local notification**. Nó chia sẻ tên luồng, các nút, nội dung thông báo và các kết nối. Tin nhắn Studio, bộ nhớ và thông tin xác thực nhà cung cấp vẫn ở lại trên bộ điều khiển gốc. Đối với một đề xuất Studio riêng tư, hãy sử dụng **Submit for administrator review** trước để quản trị viên cục bộ có thể mở phiên bản đã lưu.

1. **Quản trị viên gửi.** Mở luồng đã lưu trong dự án của nó và chọn **Share with a controller**. Chọn nút nhận, xem lại đồ thị, sau đó chọn **Prepare public offer**. Gửi đề nghị công khai cho quản trị viên nhận qua kênh liên lạc đã thiết lập của bạn.
2. **Quản trị viên nhận.** Mở **Flows** trong dự án có cùng tên và chọn cùng stack nếu bên nguồn có sử dụng stack. Chọn **Receive a flow**, dán đề nghị vào và đối chiếu ID truyền tải, thông tin đăng ký nguồn và mã băm đồ thị với bên gửi. Chọn **Issue invitation** và gửi lại lời mời công khai. Lời mời có hiệu lực trong mười phút và có thể thu hồi bằng **Revoke invitation** cho đến khi bản nháp được gửi tới.
3. **Quản trị viên gửi.** Dán lời mời vào, xác minh thông tin đăng ký bên nhận và chọn **Send reviewed graph**. Bên gửi sẽ xác minh bản cài đặt phát hành lời mời trên kết nối Netron đã xác thực trước khi truyền đồ thị đã mã hóa. Mỗi bên tự kiểm tra thông tin đăng ký dự án của mình.
4. **Quản trị viên nhận.** Sử dụng đề nghị ban đầu cùng với **Check incoming transfer**, sau đó chọn **Open received draft**. Đích nhận sẽ ghi lại một bản nháp chưa kích hoạt cùng biên nhận của nó. Xem trước đồ thị và phê duyệt kích hoạt riêng trong một phiên cục bộ. Giờ đây mỗi bộ điều khiển có thể chỉnh sửa và vận hành bản sao của riêng mình một cách độc lập.

Nếu phản hồi bị thất lạc, hãy mở lại luồng đã lưu ban đầu, chọn lại cùng nút đó, dán lời mời ban đầu và chọn **Check receipt**. Một khi đã được chấp nhận, quá trình truyền tải sẽ luôn trả về ID và phiên bản bản nháp đầu tiên ở đích qua các lần khởi động lại, khi lời mời hết hạn và sau các lần chỉnh sửa về sau. Nếu việc bàn giao vẫn chưa được xác nhận, hãy giữ lại lời mời ban đầu cho lần kiểm tra tiếp theo. Một lời mời chưa sử dụng đã bị thu hồi hoặc hết hạn sẽ yêu cầu tạo đề nghị mới.

## Các quy trình làm việc và giới hạn hiện tại {#the-everyday-experience}

| Quy trình | Có sẵn trong 0.4.15 | Phần vẫn cần triển khai |
| --- | --- | --- |
| Khởi tạo dự án | Thảo luận yêu cầu, kiểm tra các tệp và gói phụ thuộc của mẫu khởi tạo, rồi phê duyệt tạo mới trong Projects | Tác tử chỉnh sửa trong một bản checkout cô lập với bước nghiệm thu độc lập |
| Thay đổi dự án hiện có | Mở phòng Studio của dự án, đính kèm văn bản đã chọn, chỉ định người đánh giá và ghi nhận kết quả | Áp dụng bản vá do tác tử đề xuất vào cây thư mục làm việc |
| Tự động hóa thao tác | Vẽ đồ thị, xem trước mẫu chạy, xem xét phiên bản và theo dõi biên nhận bàn giao | Chỉnh sửa và kích hoạt đồ thị của một bộ điều khiển khác từ cùng trình chỉnh sửa |
| Quan sát mạng lưới | Chọn một nút và điểm gắn kết đã kết nạp, theo dõi dung lượng trống và kiểm tra các khoảng gián đoạn sau khi kết nối lại | Phát lại các mẫu dữ liệu chưa từng được bộ điều khiển giám sát tiếp nhận |
| Làm việc từ điện thoại | Sử dụng Console tương thích đa màn hình để theo dõi tác vụ và xem xét đề xuất | Ứng dụng di động gốc và các thao tác thiết bị có sự đồng thuận |

## Nền tảng hiện có và phần việc còn lại {#implementation-baseline}

Được rà soát đối chiếu với [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
và [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
vào ngày 16 tháng 11 năm 2026. Bảng dưới đây mô tả phần triển khai tại thời điểm lịch sử đó. Các hướng dẫn chi tiết ở trên mô tả các tính năng được phát hành sau đó gồm phòng làm việc nhóm (team room), MCP theo phạm vi lượt (turn-scoped MCP) và hộp thư luồng bền vững (persistent flow inbox).

| Triển khai hiện có | Phần tái sử dụng | Khoảng trống trước khi thiết kế này có thể phát hành |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) và Xec Pipeline | Kiểm tra hợp lệ đồ thị, thực thi, hủy bỏ, kiểm tra phiên bản (revision) và bản ghi lượt chạy | Chỉ kích hoạt thủ công; khởi động lại sẽ đánh dấu công việc chưa hoàn tất là bị gián đoạn; chưa phải một engine quy trình làm việc (workflow) tùy ý có tính bền vững |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Truyền dữ liệu, sắp xếp thứ tự phụ thuộc và phạm vi lệnh thuộc quyền sở hữu | Trạng thái tác vụ được giữ trong bộ nhớ; các hàm callback JavaScript không tự động phát lại (replay) được |
| Các thao tác phát hành và sao lưu của Omnitron | Kế hoạch theo phạm vi, danh tính artifact, nhật ký thao tác được chọn và đối soát | Chưa có hợp đồng thực thi chính xác một lần (exactly-once) phổ quát cho các hiệu ứng bên ngoài tùy ý |
| Netron, Titan và Access | Các thành phần cơ sở về giao tiếp, vòng đời, chủ thể (principal) và chính sách | Ủy quyền agent theo phạm vi lượt chạy và thực thi kiểm soát tại mọi ranh giới công cụ |
| [MCP bridge](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Các công cụ vận hành cục bộ hiện có | Vòng đời giao thức, kiểm tra hợp lệ, hủy bỏ và tính đồng thời có giới hạn cần được kiểm định trước khi dùng làm agent broker bị giới hạn quyền |
| Prism và Lumen | Giao diện dùng chung, tài liệu tương tác, tìm kiếm cục bộ và xuất bản tĩnh | Bộ kết xuất di động gốc (native mobile) và trình soạn thảo trực quan cho các thao tác quy trình làm việc bổ sung |

Tại phiên bản đó, MCP bridge quảng bá một giao thức và phiên bản cũ cố định, tự
gửi thông báo khởi tạo và bỏ qua các thông báo hủy bỏ. Quyền truy cập vận hành
cục bộ hiện có không được phép biểu diễn như một danh tính agent chạy trong
sandbox. Tài liệu [thiết kế bảo mật agent](./agents.md) vẫn là nguồn chuẩn mực cho
việc ủy quyền và cô lập; tài liệu này bổ sung ngữ nghĩa về khởi tạo, liên kết
(federation) và quy trình làm việc mà không định nghĩa một hệ thống phân quyền thứ hai.

## Tham chiếu về điều phối và tự động hóa {#reference-systems}

| Tài liệu tham chiếu | Gợi ý thiết kế hữu ích | Quyết định của Omnitron |
| --- | --- | --- |
| [Kiến trúc T3 Code](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | Không gian làm việc do máy chủ sở hữu, trạng thái client dùng chung, ý định giao dịch và xử lý hiệu ứng | Giữ các ranh giới này; sử dụng Netron/Titan và mô hình thao tác hiện có |
| [T3 connection runtime](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | Một vòng đời kết nối cho mỗi môi trường; tách biệt trạng thái truyền tải khỏi độ mới của dữ liệu | Đặt phần đồng bộ hóa dùng chung ở tầng Netron client, không đặt trong từng view riêng lẻ |
| [Impeccable](https://impeccable.style/docs/) | Ngữ cảnh sản phẩm, ngữ cảnh hệ thống thiết kế, đánh giá chuyên sâu và các bước kiểm tra thiết kế mang tính xác định | Tích hợp hướng dẫn chất lượng có quản lý phiên bản cùng các bước kiểm tra độc lập; các nhận xét chủ quan vẫn được gắn nhãn là đánh giá |
| [Claude Code teams](https://code.claude.com/docs/en/agent-teams) | Một trưởng nhóm, các thành viên được đặt tên, một danh sách tác vụ và các thông điệp có địa chỉ người nhận | Mỗi thành viên trong phòng có thể sử dụng một adapter cục bộ và hội thoại nhà cung cấp khác nhau |
| [Điều phối agent của OpenAI](https://openai.github.io/openai-agents-python/multi_agent/) | Một người quản lý có thể giữ trách nhiệm trong khi các chuyên gia làm việc | Gom kết quả của một nhóm phân công vào một lượt theo dõi tiếp theo cho cùng trưởng nhóm đó |
| [AutoGen selector teams](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) và [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Lựa chọn vai trò và kết thúc tường minh | Ràng buộc quyền tham gia vào các danh mục đã xác minh và giới hạn công việc con trên mỗi yêu cầu của người vận hành |
| [Các khái niệm Node-RED](https://nodered.org/docs/user-guide/concepts) | Luồng hướng thông điệp, luồng con tái sử dụng được và cách tổ hợp dễ hiểu | Các cổng định kiểu rõ ràng cùng chính sách lưu trữ bền vững, điều tiết áp lực ngược (backpressure) và hiệu ứng tường minh |
| [Chế độ hàng đợi n8n](https://docs.n8n.io/hosting/scaling/queue-mode/) | Tách biệt tiếp nhận đầu vào, công việc trong hàng đợi và các worker | Hàng đợi dự án có giới hạn và cơ chế tiếp nhận tường minh; việc thực thi vẫn nằm trong Xec |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Các bước agent tường minh, trạng thái luồng và quyết định của con người | Các bước agent sử dụng cùng hợp đồng tác vụ và trình xác minh như các điểm vào khác |
| [Thực thi Temporal](https://docs.temporal.io/workflow-execution) và [hành động Restate](https://docs.restate.dev/foundations/actions) | Chuyển đổi trạng thái bền vững và ghi nhận kết quả bên ngoài | Áp dụng ngữ nghĩa bền vững tường minh mà không âm thầm bổ sung thêm một dịch vụ thực thi khác |

T3 Code có các [ứng dụng di động Expo/React Native](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)
thực tế và một [desktop shell Electron](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json).
Phần [phân tích sản phẩm](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
và [ranh giới hệ thống tệp theo tài khoản máy chủ](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
của nó không phải là mặc định được đề xuất ở đây. Không gian làm việc agent của Omnitron
phải được cô lập khỏi tài khoản controller và các dự án khác. Thiết kế này không yêu cầu
bất kỳ dịch vụ phân tích nào của bên thứ ba.

Đây là các nghiên cứu tham khảo, không phải các phụ thuộc được chọn để sao chép.
T3 Code được cấp phép theo [giấy phép MIT](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE).
[Giấy phép Apache-2.0](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE)
của Impeccable cùng các thông báo bản quyền áp dụng cho các tài nguyên được tái sử dụng.
[n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md) và [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md)
có ranh giới cấp phép khác nhau theo từng thành phần. Mọi việc tái sử dụng mã nguồn
đều cần rà soát giấy phép theo từng tệp cụ thể và giữ nguyên các thông báo bản quyền.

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
| Netron | Truyền tải định kiểu rõ ràng, yêu cầu đã xác thực, đăng ký theo dõi (subscription) và điều tiết áp lực ngược (backpressure); các giao thức bên ngoài được chuyển đổi tại biên |
| Titan và Access | Vòng đời dịch vụ, lan truyền chủ thể (principal) và đánh giá chính sách dùng chung |
| Xec Core/Ops | Phạm vi thực thi, hủy bỏ, đích thực thi (target), kiểm tra hợp lệ đồ thị và các thành phần thực thi quy trình làm việc có thể tái sử dụng |
| Omnitron | Dự án, bố trí (placement), tiếp nhận tác vụ, điều phối bền vững, biên nhận thao tác và đối soát đặc thù theo miền nghiệp vụ |
| Prism | Các thành phần điều khiển workbench nhất quán, chỉnh sửa đồ thị, giao diện rà soát, khả năng tiếp cận (accessibility) và các design token dùng chung |
| Lumen | Tài liệu có quản lý phiên bản cho người dùng và agent, các ví dụ và hướng dẫn kỹ thuật |
| Kysera/Titan Database | Các repository có giao dịch và tiến hóa lược đồ (schema); không có tầng lưu trữ bền vững thứ hai mang tính chắp vá |

Giữ các thao tác đồ thị mang tính xác định và ngữ nghĩa tác vụ có tính di động trong Xec.
Omnitron cung cấp các adapter về lưu trữ bền vững, chủ thể và tài nguyên cho engine đó.
Không triển khai một bộ lập lịch thử lại riêng cho canvas, một bộ khác cho agent và một
bộ thứ ba cho CLI. Không diễn giải một tập lệnh Xec tùy ý như một quy trình làm việc
có thể phát lại (replay) an toàn: đó là một hoạt động tường minh có khai báo hiệu ứng.

## Tác vụ, lượt chạy, lần thử và hiệu ứng {#task-run-attempt-and-effect}

Một **tác vụ (task)** nắm giữ kết quả mong muốn và hợp đồng nghiệm thu. Một **lượt chạy (run)**
cố định một kế hoạch, ảnh chụp mã nguồn (snapshot), chính sách và ngân sách. Một **lần thử (attempt)**
là một lần thực thi của một bước. Một **hiệu ứng (effect)** định danh một thay đổi bên ngoài
dự kiến xuyên suốt các lần thử lại. Hội thoại với nhà cung cấp được gắn vào một lượt chạy;
nó không phải là trạng thái gốc mang tính quyết định của lượt chạy.

Lưu trữ bền vững việc khử trùng lặp lệnh, kiểm tra phiên bản (revision) kỳ vọng,
chuyển đổi trạng thái và ý định outbox trong cùng một giao dịch. Một worker nhận xử lý
một mục outbox dưới cơ chế cấp quyền thuê (lease) và thế hệ rào chắn (fencing generation).
Một lệnh trùng lặp có cùng phạm vi tác nhân và mã băm (digest) payload sẽ trả về biên nhận
ban đầu của nó; cùng một ID nhưng payload khác sẽ bị từ chối. Không bao giờ thực hiện
I/O bên ngoài bên trong giao dịch đó.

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

Yêu cầu hủy bỏ không đồng nghĩa với đã hủy bỏ hoàn tất. Bù trừ (compensation) là một
thao tác mới được ủy quyền với kết quả riêng; nó không xóa lịch sử ban đầu. Khôi phục
mã nguồn không hoàn tác được một email đã gửi, một khoản thanh toán hay một lần di trú
(migration) cơ sở dữ liệu. Quá trình khôi phục phải kiểm tra biên nhận của bên nhận trước
khi thử lại một hiệu ứng chưa được xác nhận. Nếu không có hỗ trợ tính lũy đẳng (idempotency)
hoặc đối soát, hãy dừng lại để chờ quyết định thay vì hứa hẹn thực thi chính xác một lần (exactly-once).

## Bản ghi bền vững và ranh giới giao thức {#durable-records}

Dưới đây là các bản ghi ngữ nghĩa được đề xuất, chưa phải các kiểu dữ liệu SDK được
xuất (export) ra ngoài. Định nghĩa lược đồ runtime một lần duy nhất và dẫn xuất các
TypeScript DTO, biểu mẫu CLI, biểu mẫu Console và các adapter giao thức bên ngoài từ chúng.

| Bản ghi | Định danh và các ràng buộc bắt buộc |
| --- | --- |
| Hợp đồng tác vụ | ID tác vụ, chủ thể (principal) chịu trách nhiệm, phiên bản yêu cầu, phiên bản nghiệm thu, không gian làm việc và chính sách dữ liệu |
| Kế hoạch lượt chạy | ID lượt chạy, phiên bản tác vụ, mã băm (digest) mã nguồn/artifact, các bước định kiểu rõ ràng, các đích thực thi (target), phiên bản chính sách và phần ngân sách đặt giữ trước |
| Quyền cấp (Grant) | Bên cấp, chủ thể nhận, đối tượng áp dụng (audience), ủy quyền cha, các thao tác/tài nguyên được phép, thời hạn hết hiệu lực và thế hệ thu hồi |
| Quyết định | Mã băm kế hoạch, tác nhân, quyết định, thời hạn hết hiệu lực, nonce dùng một lần và yêu cầu tách biệt nhiệm vụ |
| Ý định hiệu ứng | Các ID lượt chạy/bước/lần thử, ID hiệu ứng ổn định, bên nhận, mã băm đầu vào và phân loại phát lại (replay class) |
| Biên nhận | ID hiệu ứng, danh tính bên nhận, thế hệ thẩm quyền, kết quả quan sát được và các tham chiếu bằng chứng |
| Sự kiện | ID luồng, số thứ tự tuần tự, phiên bản lược đồ, các ID nhân quả/tương quan và tham chiếu payload có giới hạn |
| Bằng chứng | ID tiêu chí, danh tính/phiên bản trình xác minh, mã băm artifact/môi trường, kết quả, mức độ đầy đủ và các tham chiếu artifact được lưu giữ |

Một biên nhận không thể chứng minh nhiều hơn những gì bên nhận quan sát được.
Sử dụng các trạng thái kết quả tách biệt cho đã chấp nhận, đã bắt đầu, đã thành công,
đã thất bại, đã hủy và chưa xác nhận. Không bao giờ gộp chung lỗi hết thời gian chờ
(timeout) hoặc mất phản hồi thành thất bại-không-có-hiệu-ứng. Các số nguyên tuần tự hóa,
đơn vị thời gian và các trường vắng mặt/không xác định đều có lược đồ tường minh.
Giữ lại lỗi có cấu trúc và dữ liệu chẩn đoán có giới hạn kích thước mà không gửi bí mật
(secret) về phía client.

Giao thức ban đầu cần các thao tác inspect (kiểm tra), validate (xác thực hợp lệ),
prepare (chuẩn bị), admit (tiếp nhận), observe (quan sát), cancel (hủy bỏ),
reconcile (đối soát) và compensate (bù trừ). Các phương thức chỉ đọc không khởi chạy
công việc. Prepare trả về chính xác các hiệu ứng và các yêu cầu chưa được giải quyết.
Admit so sánh mã băm đã rà soát với các phiên bản liên quan hiện tại một cách nguyên tử
(atomic). Reconcile truy vấn thao tác hiện có; nó không âm thầm tạo ra một lượt chạy khác.

Lưu trữ bền vững trạng thái tác vụ/lượt chạy, các quyết định, biên nhận lệnh và các
hiệu ứng đang chờ xử lý thông qua lớp trừu tượng cơ sở dữ liệu hiện có. Cơ chế cấp quyền
thuê tài nguyên (resource lease) và các ràng buộc duy nhất bảo vệ việc tiếp nhận đồng thời.
Giữ các bản ghi nhật ký lớn, tệp phương tiện và artifact bên ngoài các hàng trạng thái nóng
(hot state row); lưu trữ các tham chiếu có kiểm soát kèm siêu dữ liệu về lưu giữ và truy cập.
Việc đặt giữ ngân sách mang tính giao dịch xuyên suốt cây tác vụ và chỉ được hoàn trả khi
xác nhận hoàn tất, không dựa trên ước lượng của agent. Dự phòng năng lực cho việc khôi phục
và chẩn đoán để các worker bị quá tải không thể tự chặn thao tác hủy bỏ của chính mình.

Các đăng ký theo dõi (subscription) tiếp tục lại từ một số thứ tự theo từng luồng và
có bộ đệm giới hạn. Khi lịch sử đã được nén gọn (compacted), hãy trả về một ranh giới
ảnh chụp (snapshot boundary) tường minh; client không được gộp một lượt phát lại (replay)
chưa đầy đủ vào một hình chiếu (projection) mới hơn. Việc sao lưu, khôi phục cơ sở dữ liệu
và nén gọn lịch sử phải bảo toàn các quyền cấp (grant) đang hoạt động, các hiệu ứng còn
tồn đọng và dữ liệu khử trùng lặp lệnh trong suốt khoảng thời gian lưu giữ đã công bố.

## Chương trình trực quan và mã nguồn là cùng một tạo tác {#visual-programs-and-source}

Sử dụng một biểu diễn trung gian có đánh phiên bản và được xác thực bằng schema cho tập con luồng công việc khả chuyển. Biểu diễn này chứa các ID nút ổn định, các cổng đầu vào/đầu ra có định kiểu, các cạnh phụ thuộc, lớp hiệu ứng, tham chiếu đích, thời gian chờ, chính sách thử lại và bù trừ, phiên bản tạo tác và các yêu cầu tài nguyên có giới hạn. Tọa độ canvas là siêu dữ liệu trình bày, không phải ngữ nghĩa thực thi.

Khai báo TypeScript được sinh ra từ tập con này và trình soạn thảo trực quan phải chuyển đổi qua lại qua cùng một biểu diễn đó mà không làm mất ngữ nghĩa. Mã TypeScript tùy ý vẫn là một hoạt động mã được ghim với đầu vào và đầu ra tường minh; nó không bị dịch ngược âm thầm thành đồ thị có thể chỉnh sửa. Các cấu trúc không được hỗ trợ phải được hiển thị đúng như vậy, tuyệt đối không xấp xỉ.

Các nút ban đầu gồm: đầu vào, biến đổi có định kiểu, rẽ nhánh, ánh xạ song song có giới hạn, tác vụ Xec, thao tác Netron, tác vụ tác tử, xác minh, quyết định của con người, bộ hẹn giờ và đầu ra. Vòng lặp yêu cầu ngân sách số lần lặp hoặc thời gian. Ngữ nghĩa hợp nhất phân biệt giữa tất cả kết quả, kết quả thành công đầu tiên và kết quả theo đa số tối thiểu (quorum). Các cạnh thất bại và hủy bỏ được khai báo tường minh. Bí mật sử dụng tham chiếu do máy chủ phân giải, không bao giờ dùng trường văn bản trên canvas.

Một bản sửa đổi luồng là bất biến sau khi được tiếp nhận. Việc chỉnh sửa sẽ tạo ra một bản sửa đổi mới. Các lượt chạy đang hoạt động vẫn giữ nguyên định nghĩa đã ghim của chúng. Việc nâng cấp hoặc di chuyển một lượt chạy đang chờ là thao tác cần được xem xét kèm các bước kiểm tra tính tương thích của schema trạng thái. Các trình kích hoạt cron, webhook và sự kiện trong tương lai yêu cầu con trỏ bền vững, khử trùng lặp, chính sách xử lý bỏ lỡ lịch (misfire), hành vi múi giờ/DST và xử lý quá tải trước khi phát hành.

Trình soạn thảo cung cấp danh sách bước có thể truy cập bằng bàn phím tương đương với canvas, lỗi kết nối có định kiểu, hoàn tác/làm lại, bản so sánh thay đổi dễ đọc và bằng chứng theo từng bước. Đồ thị lớn tải chi tiết theo nhu cầu. Thiết bị di động ban đầu tập trung vào kiểm tra và điều khiển các lượt chạy; màn hình nhỏ không bị ép tái tạo lại canvas của máy tính để bàn.

[Thiết kế runtime tự động hóa](./workflow-runtime.md) quy định ngữ nghĩa dữ liệu và điều khiển, hợp đồng trình kết nối, lập lịch, gỡ lỗi và các kịch bản nghiệm thu đối chiếu cho biểu diễn dùng chung này.

## Liên kết tác tử tuân theo thẩm quyền con người {#agent-federation}

Mỗi tác vụ đều có một con người chịu trách nhiệm hoặc một định danh dịch vụ được quản trị tường minh. Một tác tử chỉ có thể tạo tác vụ con trong phạm vi quyền được ủy quyền. Tác vụ con nhận phần giao của thẩm quyền hiện tại từ tác vụ cha, chính sách dự án, các đích được phép, phạm vi lượt chạy, thời hạn hiệu lực và ngân sách còn lại. Việc ủy quyền không thể làm tăng quyền hạn, đặt lại ngân sách hoặc che giấu nguồn gốc kế thừa.

Mỗi miền tin cậy tự xác thực việc tiếp nhận của riêng mình. Các thông điệp đã ký ràng buộc người gửi, người nhận, ID tác vụ/lượt chạy, giá trị băm payload, nonce và thời hạn hết hạn. Thông báo năng lực của một nút từ xa chỉ mô tả tính tương thích; đó không phải là giấy phép truy cập. Các nút đã ghi danh ghim chặt danh tính và duy trì cơ chế chống phát lại (replay protection). Hành vi thu hồi quyền và phân mảnh mạng được quy định tường minh: các thay đổi mới đòi hỏi thẩm quyền hợp lệ hiện hành; các hiệu ứng đã được tiếp nhận đòi hỏi cơ chế cô lập có giới hạn.

Tính đồng thời được áp dụng theo từng không gian làm việc, stack hoặc tài nguyên bị ảnh hưởng khác. Các dự án độc lập tiến triển song song. Hai tác tử không thể đồng thời nâng cấp các bản sửa đổi xung đột nhau của cùng một dự án. Sắp xếp khóa nhất quán và sử dụng compare-and-set khi ghi nhận (commit); sự tranh chấp hàng đợi phải hiển thị rõ ràng. Một dự án bị treo không được phép giữ khóa phát hành trên toàn cụm.

MCP công bố các công cụ, [ACP](https://agentclientprotocol.com/get-started/introduction) điều phối các tác tử lập trình, và [A2A](https://a2a-protocol.org/latest/specification/) có thể cung cấp khả năng tương tác tác vụ bên ngoài. Chúng đều kết thúc tại một bộ điều hợp nhận biết chính sách. Giao tiếp nội bộ vẫn sử dụng Netron. Token của nhà cung cấp, phiên truyền tải và năng lực Omnitron là các thông tin xác thực tách biệt; không thông tin nào được chuyển tiếp để thay thế cho thông tin khác.

## Quyền riêng tư thuộc về từng cạnh kết nối {#privacy-on-each-edge}

Mã nguồn, nhật ký, ảnh chụp màn hình, ngữ cảnh mô hình và các tạo tác được sinh ra đều mang thông tin chủ sở hữu, mức độ phân loại và các đích đến được phép. Chính sách tương tự áp dụng cho lời gọi mô hình, ủy quyền tác tử, tải lên tạo tác, bản xem trước và xuất dữ liệu hỗ trợ. Các bản tóm tắt dẫn xuất vẫn giữ nguyên các hạn chế của nguồn gốc trừ khi một thao tác biên tập ẩn thông tin/giải mật được ủy quyền thiết lập một dạng thức mới được phép.

Các mô hình cục bộ và dịch vụ suy luận lưu trữ riêng là đích đến hạng nhất. Mô hình đám mây là một lựa chọn truyền dữ liệu ra ngoài (egress) có chủ đích, hiển thị rõ nhà cung cấp, điểm cuối và phạm vi nội dung. Lỗi của một mô hình cục bộ không bao giờ âm thầm chuyển tác vụ của nó sang nhà cung cấp đám mây. Đầu ra của mô hình luôn không được tin cậy ngay cả khi quá trình suy luận diễn ra cục bộ.

Các worker của tác tử chỉ nhận một không gian làm việc có phạm vi giới hạn và các công cụ được môi giới, không nhận Unix socket của daemon, Docker socket, thư mục home của máy chủ vật lý hay kho thông tin xác thực kế thừa. Quyền truy cập shell không giới hạn dưới tài khoản bộ điều khiển sẽ vô hiệu hóa các quyền logic của dự án. Từ chối gắn kết thư mục máy chủ (host mount) và luồng ra ngoài chưa khai báo trong môi trường worker thực tế; kiểm thử các đường thoát qua symlink, tiến trình con và mạng. Mức độ hỗ trợ cô lập của hệ điều hành và container phải được báo cáo theo từng nền tảng.

## Web, máy tính để bàn và thiết bị di động {#clients-and-devices}

Chia sẻ schema giao thức, đồng bộ hóa, trạng thái miền chuẩn hóa, ID lệnh và ngữ nghĩa lỗi. Cấp cho mỗi môi trường một chủ sở hữu kết nối duy nhất với số lần thử lại có giới hạn và cơ chế khôi phục bằng phát lại/ảnh chụp (replay/snapshot). Các ứng dụng khách hiển thị riêng biệt tình trạng kết nối và độ tươi mới của dữ liệu. Việc chuyển đổi môi trường không bao giờ âm thầm dự phòng sang một nút khác.

Nền tảng web và máy tính để bàn sử dụng Prism/MUI. Trình kết xuất di động gốc phải dùng chung các token và hợp đồng tương tác của Prism trong khi sử dụng các điều khiển gốc của nền tảng; các thành phần DOM của MUI không phải là thành phần React Native. Hãy trích xuất hành vi dùng chung trước khi tạo một trình kết xuất riêng biệt. Đánh giá khung ứng dụng máy tính để bàn dựa trên các yêu cầu đo lường về thời gian khởi động, bộ nhớ, cập nhật và sandbox thay vì chọn vì thương hiệu.

Các lượt chạy phía máy chủ vẫn tồn tại ngay cả khi ứng dụng khách đóng lại hoặc chuyển sang chế độ ngủ. Ứng dụng khách ngoại tuyến có thể đọc trạng thái bộ nhớ đệm đã gắn nhãn và chỉnh sửa bản nháp. Các lệnh mang tính phá hủy không được âm thầm xếp hàng đợi để thực thi sau. Phê duyệt từ điện thoại sẽ xác thực lại tại máy chủ chính xác giá trị băm kế hoạch, bản sửa đổi đích, thẩm quyền người gọi và thời hạn hiệu lực.

Thông báo chỉ chứa một tham chiếu sự kiện mờ (opaque), không chứa mã nguồn hay bí mật. Thông báo đẩy gốc qua APNs/FCM kéo theo các dịch vụ nền tảng và nguy cơ lộ siêu dữ liệu; hãy đặt tính năng này làm tùy chọn và mô tả rõ ranh giới đó. Các bản triển khai riêng tư có thể sử dụng cơ chế đăng ký tiền cảnh hoặc một tuyến thông báo riêng được cấu hình tường minh.

**Quản lý một thiết bị di động** khác biệt với **sử dụng một ứng dụng khách di động**. Việc ghi danh và bản kê khai năng lực thiết bị xác định các thao tác được phép. Tuân thủ quyền hạn của hệ điều hành và sự đồng thuận; các API của iOS, Android, máy tính để bàn và thiết bị được quản lý không cung cấp mức độ kiểm soát giống hệt nhau. Các thao tác thiết bị không được hỗ trợ sẽ vẫn ở trạng thái không khả dụng.

## Tốc độ nhờ tái sử dụng bằng chứng {#speed-through-evidence-reuse}

Bằng chứng thẩm định chỉ có thể tái sử dụng cho đúng tạo tác, bao đóng phụ thuộc, phiên bản trình xác minh và môi trường thực thi liên quan mà nó đã kiểm thử. Lưu trữ các định danh đó cùng với kết quả và chỉ vô hiệu hóa đồ thị con phụ thuộc bị ảnh hưởng. Cây làm việc có thể thay đổi không bao giờ có thể thay thế cho một tạo tác đã niêm phong. Các kiểm tra về thẩm quyền đích hiện hành, bản phát hành được chọn và các hiệu ứng không thể đảo ngược phải luôn mới tại thời điểm tiếp nhận.

Biên dịch một lần; truyền tải các tạo tác định địa chỉ theo nội dung; tái sử dụng các bao đóng đã cài đặt và xác minh; tránh quét lặp lại và sao chép phần phụ thuộc dư thừa. Lập kế hoạch sao lưu dựa trên sự thay đổi dữ liệu thực tế và điểm khôi phục yêu cầu. Giữ nguyên chính sách về độ tươi mới và tính nhất quán của bản sao lưu; không tắt sao lưu chỉ để đạt mục tiêu độ trễ. Chuẩn bị sẵn ứng viên phát hành trước bất kỳ gián đoạn dịch vụ nào.

Hồ sơ đo chuẩn đề xuất: một bộ điều khiển cục bộ, mười dự án độc lập, 100 lượt chạy đang chờ, mười worker đang hoạt động, 10.000 bản ghi thao tác được lưu giữ, ổ SSD cục bộ và các đường truyền LAN/WAN được đo riêng biệt. Đây là các mục tiêu ban đầu, không phải cam kết hiện tại:

| Phép đo | Mục tiêu nghiệm thu |
| --- | --- |
| Lệnh cục bộ dùng cache `--help` / `--version` | p95 dưới 100 ms; không quét bộ điều khiển hay cây gói |
| Tiếp nhận một thao tác cục bộ đã chuẩn bị | p95 dưới 250 ms, không tính đầu vào từ con người được yêu cầu tường minh |
| Phản hồi giao diện người dùng với đầu vào cục bộ | p95 dưới 100 ms; việc xử lý luồng dữ liệu không được chặn tương tác |
| Kết nối lại và thiết lập độ tươi mới trên LAN | p95 dưới 2 s với kích thước ảnh chụp có giới hạn |
| Can thiệp giữa các dự án độc lập | Một lượt chạy bị chặn không gây tuần tự hóa toàn cục cho việc tiếp nhận không liên quan |
| Bản phát hành nhỏ đã thẩm định, từ ứng viên đã cài đặt đến nghiệm thu nút | Mục tiêu 1–5 phút, với thời gian sao lưu, truyền tải và khởi động lại tách biệt |

Báo cáo các phép đo ở trạng thái nguội và nóng, kích thước payload, phần cứng, các lỗi và tình trạng hết thời gian chờ. Không loại trừ các lượt chạy thất bại hoặc chuyển công việc tiên quyết ra khỏi đường đo thời gian nhằm tạo ra sự cải thiện giả tạo.

## Quy tắc xử lý lỗi và tương thích {#failure-and-compatibility}

| Tình huống | Hành vi bắt buộc |
| --- | --- |
| Worker biến mất trước khi nhận việc | Một worker đủ điều kiện khác có thể nhận ý định không thay đổi đó |
| Worker biến mất sau khi điều phối | Phong tỏa (fence) hợp đồng thuê của nó; đối soát ID hiệu ứng ổn định trước khi điều phối lại |
| Bộ điều khiển không thể ghi nhận (commit) việc tiếp nhận | Không hiệu ứng nào được phép bắt đầu từ yêu cầu chưa được ghi nhận đó |
| Cơ sở dữ liệu không khả dụng trong lúc thực hiện | Không tiếp nhận thêm thay đổi mới; lưu giữ các kết quả đã quan sát để đối soát mà không tự tạo trạng thái thành công giả |
| Một nút bị phân mảnh mạng | Giới hạn công việc đã được tiếp nhận; không chuyển cùng một hiệu ứng phi lũy đẳng sang nút khác khi chưa phong tỏa nút nhận ban đầu |
| Ứng dụng khách hoặc mô hình mất kết nối | Công việc do máy chủ sở hữu và ngân sách của nó tiếp tục theo chính sách; kết nối lại giao vận không tạo ra tác vụ mới |
| Hai bản sửa đổi tranh chấp một không gian làm việc | Dùng compare-and-set cho một bản sửa đổi; bản còn lại nhận lỗi xung đột kèm yêu cầu xem xét lại |
| Runtime hoặc schema thay đổi | Kiểm tra các hợp đồng được hỗ trợ và các bước di chuyển dữ liệu trước khi kích hoạt; giữ lại các tạo tác khôi phục tương thích |
| Bộ thẩm định (oracle) thay đổi trong khi đang chạy | Giữ nguyên tiêu chí lượt chạy đã ghim; chính sách nghiệm thu mới đòi hỏi một đánh giá mới tường minh |
| Một callback không thể tiếp tục an toàn | Đánh dấu hiệu ứng của nó là chưa xác nhận hoặc bị gián đoạn và dùng cơ chế đối soát đã khai báo; không phát lại mã tùy ý |

Các cổng kiểm thử tiêm lỗi (fault-injection) phải bao phủ mọi ranh giới giữa ý định bền vững, điều phối, hiệu ứng bên ngoài và ghi nhận biên lai. Chạy chúng trên bộ nhận và worker thực tế, bao gồm các phản hồi bị trễ/đảo thứ tự và các thông điệp trùng lặp. Các bài kiểm thử cô lập liên dự án, hủy bỏ, thu hồi quyền và ngân sách cũng phải chạy dưới điều kiện đồng thời. Việc chỉ vượt qua trên môi trường giả lập (mock) là không đủ.

## Thứ tự triển khai và cổng phát hành {#implementation-order}

1. **Nền tảng thao tác dùng chung:** thẩm định vòng đời MCP và danh tính bị giới hạn, tập trung hóa schema và biên lai, bổ sung đối soát hiệu ứng bền vững và lập lịch theo phạm vi. Các bài kiểm thử tiêm lỗi phải có trước khi cấp quyền ghi cho tác tử.
2. **Studio dự án:** kiểm tra dự án hiện có và một mẫu dự án mới; bộ điều hợp mô hình cục bộ/riêng tư; chỉnh sửa cô lập, xem trước và nghiệm thu độc lập. Sử dụng [khung kiểm thử xác minh](./agent-harness.md) làm hợp đồng thực thi.
3. **Tự động hóa trực quan:** công bố cùng một đồ thị Xec khả chuyển thông qua Prism; CLI và canvas tạo ra các bản sửa đổi chuẩn hóa và kết quả giống hệt nhau.
4. **Liên kết (Federation):** bổ sung kiểm thử tiếp nhận nút nhận, giữ chỗ ngân sách, thu hồi quyền và kết nối lại giữa các nút Omnitron độc lập. Không cho phép tác tử từ xa không bị giới hạn.
5. **Ứng dụng khách:** ưu tiên trạng thái web/máy tính để bàn dùng chung trước, sau đó là kiểm tra trên di động gốc, quyết định phê duyệt và thông báo; quyền điều khiển thiết bị được phát hành theo từng năng lực đã xác thực.

Mỗi giai đoạn mang lại một luồng dọc hoàn chỉnh kèm chẩn đoán và khôi phục. Không công bố các nút bấm chưa hoàn thiện hoặc che giấu một hợp đồng máy chủ còn thiếu phía sau một kiểm tra chỉ ở ứng dụng khách. Các thao tác ứng dụng hiện có vẫn duy trì khả dụng trong khi các năng lực này đang được phát triển.

## Những ý tưởng cần chứng minh, không phải khẩu hiệu để phát hành {#ideas-to-prove}

- **Xem xét theo hệ quả:** hiển thị các tài nguyên bị ảnh hưởng, đích đến của dữ liệu,
  thời gian ngừng hoạt động và các tác động không thể đảo ngược trước khi thực hiện một thay đổi được đề xuất.
  So sánh mô hình đó với biên nhận thao tác thực tế sau khi thực thi.
- **Tái xác minh có chọn lọc:** duy trì đồ thị phụ thuộc từ các yêu cầu
  đến các tạo phẩm và bằng chứng, sao cho khi một bất biến thay đổi thì chỉ làm mất hiệu lực chính xác
  những minh chứng phụ thuộc vào nó. Kiểm thử bộ làm mất hiệu lực bằng cách cố tình bỏ sót các cạnh.
- **Bằng chứng di động với nội dung riêng tư:** một nút khác có thể xác minh danh tính
  tạo phẩm và nguồn gốc nghiệm thu mà không cần nhận mã nguồn thô hay nhật ký.
  Quyền truy cập vào phần nội dung bằng chứng là một lượt cấp quyền riêng biệt; chữ ký chứng minh nguồn gốc xuất xứ,
  chứ không chứng minh tính xác thực cho tuyên bố của một bộ xác minh độc hại.
- **Quyền tự chủ đạt được trong một ranh giới:** việc đánh giá thành công lặp đi lặp lại có thể
  đề xuất một playbook hẹp hơn đã được phê duyệt trước. Cơ chế này không bao giờ tự động cấp thẩm quyền mới,
  thay đổi tiêu chuẩn đối chiếu (oracle) hay tự ý tăng ngân sách.

Đây là những sự kết hợp được đề xuất từ các kỹ thuật đã được kiểm chứng. Giá trị của chúng phải được
đo lường khi đặt cạnh một cách triển khai đơn giản hơn; tính mới mẻ và sự vượt trội toàn diện
không được mặc nhiên thừa nhận.
