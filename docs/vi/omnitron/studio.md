---
id: "vi/omnitron/studio"
slug: "/vi/docs/omnitron/studio"
title: "Agent Studio và tự động hóa"
description: "Tạo một nhóm với mô hình điều phối chính, kết nối các adapter cục bộ, chia sẻ công việc và xem xét các đề xuất tự động hóa trực tiếp trong trình chỉnh sửa luồng."
locale: "vi"
canonicalId: "omnitron/studio"
canonicalSha256: "a484844c7120eae1"
---

# Agent Studio và tự động hóa {#agent-studio-and-automation}

:::info{title="Phạm vi hỗ trợ"}
Omnitron 0.4.15 bao gồm phòng làm việc nhóm, trình kết nối gói đăng ký cục bộ, trình chỉnh sửa luồng trực quan và các mẫu khởi tạo dự án mà bạn có thể xem trước khi tạo. Ủy quyền agent liên controller, ứng dụng di động gốc và thao tác trên thiết bị là các mục tiêu thiết kế tiếp theo. [Ghi chú phát hành](../community/changelog.md)
:::

Điểm truy cập `@omnitron-dev/omnitron/studio/mcp` cung cấp `openStudioMcp` cho một endpoint công cụ cục bộ theo phạm vi từng lượt xử lý. Trình kết nối cung cấp hàm gọi thực thi và tín hiệu hủy. Phòng làm việc và lượt được ủy quyền của nó sẽ quyết định những yêu cầu nào được cấp phép. [Chỉ mục API](../reference/api-index.mdx)

## Làm việc theo nhóm {#team-room}

Mở **Agent Studio → New team** trong không gian làm việc của dự án. Đặt tên cho phòng. Chọn một mô hình điều phối chính có hỗ trợ công cụ phòng và chọn những nhà cung cấp nào khác có thể tham gia. Thiết lập số lượng thành viên tối đa, số lượt ủy quyền tối đa và bậc chi phí. Bạn có thể kiểm tra nhóm trống trước khi gửi tin nhắn đầu tiên.

Kết nối một adapter đã cài đặt bằng lệnh `omnitron studio connect <project> --account <id> --provider <name>`. Studio hiển thị lệnh tương ứng cho tài khoản và không gian làm việc đã chọn. Chạy `omnitron studio doctor` trên controller để kiểm tra trạng thái sẵn sàng của chúng. Codex và các bản cài đặt Claude Code đã đăng nhập được hỗ trợ có thể đóng vai trò điều phối chính trong phòng. Antigravity có thể hoàn thành nhiệm vụ được giao bằng adapter headless nghiêm ngặt của nó. Bộ kiểm tra Kimi tích hợp sẵn sẽ báo cáo xem bản cài đặt có khả dụng hay không. Việc chạy Kimi trong phòng đòi hỏi một trình kết nối đạt chuẩn cho bản cài đặt đó.

Để kết nối dịch vụ suy luận của riêng bạn, hãy chạy một trình kết nối trên controller dưới quyền quản trị viên của controller đó. Trình kết nối gọi `OmnitronStudio.connectAdapter` và công bố các mô hình của nó cho một tài khoản Console và dự án dưới một tên định danh chẳng hạn như `example.org/research`. Hãy chọn nó làm mô hình điều phối chính khi nó cung cấp các công cụ phòng, hoặc bật nó trong **Team limits → Allowed adapters** trước khi giao việc. Các nhóm hiện có vẫn giữ nguyên các nhà cung cấp đã được phê duyệt khi có trình kết nối mới tham gia.

| Bạn muốn | Thực hiện ở đâu | Những gì bạn có thể xác minh |
| --- | --- | --- |
| Gửi câu hỏi cho một thành viên | Chọn người nhận trong **Chat** | Nhật ký ghi rõ tên người gửi, người nhận và kết quả từ nhà cung cấp |
| Chia nhỏ công việc giữa hai mô hình | **Members → Add member**, sau đó vào **Tasks**, hoặc yêu cầu mô hình điều phối chính ủy quyền | Các nhiệm vụ độc lập, trạng thái và kết quả trả về |
| Lưu giữ một ràng buộc đã thống nhất | **Memory → Add note** | Tác giả và phiên bản chỉnh sửa, bao gồm cả xung đột nếu có người sửa ghi chú trước đó |
| Biến một đề xuất thành luồng tự động hóa | **Flows → Open in flow editor** | Không gian làm việc gốc, đồ thị có thể chỉnh sửa, sự kiện mẫu và các đích gửi đề xuất |

Mô hình điều phối chính có thể kiểm tra danh mục các mô hình đã kết nối và yêu cầu controller điều động một chuyên gia phù hợp. Việc lựa chọn mô hình tuân thủ các giới hạn về nhà cung cấp và chi phí của phòng. Chỉ riêng tên mô hình được trình kết nối công bố không cung cấp thông tin gì về chi phí hay năng lực của nó. Khi các thành viên được giao việc hoàn tất, kết quả của họ sẽ sẵn sàng cho mô hình điều phối chính tổng hợp trong hội thoại gốc với nhà cung cấp của nó.

Các thành viên trong nhóm có thể đọc các lượt trao đổi và ghi chú được chia sẻ tường minh. Các gói đăng ký cục bộ, hội thoại với nhà cung cấp và phiên làm việc của người vận hành vẫn được giữ riêng tư. Để chuyển giao một đề xuất cho quản trị viên khác, hãy chọn **Submit for administrator review** trong phòng và sao chép liên kết xem xét. Liên kết này sẽ mở đồ thị được chia sẻ trong không gian làm việc của dự án. Quản trị viên có thể kiểm tra các tham số và tác động mẫu trước khi kích hoạt. [Xây dựng luồng kiểm tra dung lượng đĩa](./flows.md)

### CLI trình kết nối cục bộ, chính sách mô hình và adapter tùy chỉnh {#studio-cli-and-model-policy}

Kiểm tra các CLI nhà cung cấp đã cài đặt và kết nối một adapter gói đăng ký cục bộ từ máy chủ controller:

```bash
omnitron studio doctor [--provider <name>] [--binary <path>]
omnitron studio connect [project] \
  --account <id> --provider <name> \
  [--planning] [--binary <path>] [--model-policy policy.json] [--jobs 2]
```

- **Giới hạn đồng thời và kích thước dữ liệu:** `--jobs` chấp nhận `1–8` lượt chạy đồng thời (mặc định `1` lượt đang chạy, `16` lượt trong hàng đợi). Từng tin nhắn riêng lẻ và đoạn văn bản đính kèm bị giới hạn ở mức `32 KiB`. Các lượt bị gián đoạn cung cấp các nút điều khiển tường minh: **Stop turn**, **Retry same request** và **Withdraw request**.
- **Vai trò trách nhiệm và chính sách chọn mô hình:** mọi nhiệm vụ trong Studio đều khai báo một vai trò trách nhiệm — `analyst` (`general`/`reasoning`), `engineer` (`code`), `reviewer` (`reasoning`/`code`), hoặc `operator` (`general`/`reasoning`). Các vai trò này xác định sản phẩm đầu ra kỳ vọng (`analysis`, `patch`, `review`, `runbook`) và không bao giờ thay thế Omnitron RBAC. Các hàm trợ giúp dùng chung an toàn trên trình duyệt (`assertStudioAssignment`, `selectStudioModel`, `studioRoleRequirements`, `studioCatalogFromListing`, `createStudioProviderInput`, `studioUsageReport`) yêu cầu mức trần `maxPrice` hoặc `maxCostTier` tường minh để lựa chọn tự động, xử lý trường hợp ngang bằng theo ID mô hình dựa trên thứ tự code-point, giữ nguyên các bộ đếm token hoặc chi phí bị thiếu dưới dạng `null` (không bao giờ là `0`), và từ chối tự động chuyển dự phòng âm thầm khi thử lại.
- **Adapter nhà cung cấp tùy chỉnh:** một tiến trình quản trị cục bộ kết nối qua `UnixSocketTransport`, công bố tối đa `32` danh mục trên mỗi tài khoản dưới một ID nhà cung cấp có namespace (chẳng hạn `example.org/research`), và chạy vòng lặp `connectAdapter` → `nextTurn` → `heartbeat` → `finishTurn` → `disconnectAdapter` trên `OmnitronStudio`, đồng thời phục vụ các công cụ theo phạm vi lượt chạy thông qua `openStudioMcp` → `OmnitronStudio.teamTool`.

## Dùng thử Agent Studio {#try-agent-studio}

1. Mở **Workspace → Agent Studio** với tư cách người vận hành hoặc quản trị viên. Chọn Codex hoặc Antigravity. Trong mục **Connection details**, sao chép lệnh kết nối và chạy nó trên máy chủ daemon dưới tài khoản người dùng hệ điều hành sở hữu gói đăng ký. Giữ nguyên tiến trình đó tiếp tục chạy.
2. Chọn **Plan a project** trong không gian làm việc hệ thống. Mô tả công việc và một kết quả bạn có thể quan sát được. Ví dụ: “Ghi lại kết quả của một lần kiểm tra cục bộ để tôi có thể xem vào ngày mai.” Chuyên viên phân tích sẽ hỏi thêm các chi tiết còn thiếu như việc kiểm tra chạy theo yêu cầu hay cần một dịch vụ chạy thường trú.
3. Mở **Review project starter** khi đề xuất đã sẵn sàng. Biểu mẫu hiển thị đích không gian làm việc, các gói phụ thuộc chính xác, các lệnh, tác động và tệp mã nguồn. Bạn có thể thay đổi bất kỳ lựa chọn nào. Máy chủ sẽ tạo bản xem xét mới khi kế hoạch thay đổi.
4. Quản trị viên có thể chọn **Create project** để ghi và đăng ký các tệp đã xem xét. Tệp README được tạo ra cung cấp các lệnh cài đặt và chạy lần đầu. Biểu mẫu tương tự cũng có sẵn trực tiếp trong **Projects**.

Đối với một dự án đã đăng ký sẵn có, hãy chọn không gian làm việc của dự án đó và mở một cuộc hội thoại tại đây. Trình kết nối sẽ khám phá các mô hình từ CLI của nhà cung cấp đã cài đặt. Hãy chọn trực tiếp một mô hình hoặc cung cấp chính sách phù hợp để tự động định tuyến theo tác vụ và ngân sách. Mỗi lượt hoàn thành sẽ ghi lại số lượng token do nhà cung cấp báo cáo. Một thư mục làm việc tạm thời riêng tư tách biệt cuộc hội thoại khỏi các tệp dự án. **Attach text** thêm đoạn văn bản đã chọn vào prompt có thể chỉnh sửa. Nhà cung cấp nhận văn bản được gửi thông qua tài khoản của người đăng ký gói.

[Lựa chọn giữa Xec, Kysera và một service](./projects.md#choose-a-project) giải thích chính xác những gì mỗi mẫu khởi tạo sẽ chạy.

## Gửi luồng sang một controller khác để xem xét {#peer-flow-review}

Omnitron 0.4.15 hỗ trợ quy trình làm việc này. Cả hai controller đều phải chạy dịch vụ **Flows**, và controller gửi phải đã đăng ký controller nhận cũng như phê duyệt khóa máy chủ SSH của nó.

Quá trình truyền tải chấp nhận các đồ thị đã lưu có kích thước tối đa 64 KiB chứa các nút **Manual input** và **Local notification**. Quá trình này chia sẻ tên luồng, các nút, nội dung thông báo và các kết nối. Tin nhắn Studio, bộ nhớ và thông tin xác thực nhà cung cấp vẫn được giữ lại trên controller gốc. Đối với đề xuất Studio riêng tư, hãy sử dụng **Submit for administrator review** trước để quản trị viên cục bộ có thể mở phiên bản đã lưu.

1. **Quản trị viên gửi.** Mở luồng đã lưu trong dự án của nó và chọn **Share with a controller**. Chọn nút nhận, kiểm tra lại đồ thị, sau đó chọn **Prepare public offer**. Gửi đề nghị công khai cho quản trị viên nhận qua kênh liên lạc đã thiết lập của bạn.
2. **Quản trị viên nhận.** Mở **Flows** trong dự án có cùng tên và chọn cùng stack nếu phía nguồn có sử dụng. Chọn **Receive a flow**, dán đề nghị vào và đối chiếu ID truyền tải, thông tin đăng ký nguồn và mã băm đồ thị với bên gửi. Chọn **Issue invitation** và gửi lại lời mời công khai. Lời mời có hiệu lực trong mười phút và có thể thu hồi bằng **Revoke invitation** cho đến khi bản nháp được gửi tới.
3. **Quản trị viên gửi.** Dán lời mời vào, xác minh thông tin đăng ký bên nhận và chọn **Send reviewed graph**. Bên gửi xác thực bản cài đặt phát hành lời mời trên kết nối Netron đã xác thực trước khi gửi đồ thị được mã hóa. Mỗi bên tự kiểm tra thông tin đăng ký dự án của riêng mình.
4. **Quản trị viên nhận.** Sử dụng đề nghị ban đầu với **Check incoming transfer**, sau đó chọn **Open received draft**. Phía đích sẽ lưu một bản nháp chưa kích hoạt cùng biên nhận của nó. Xem trước đồ thị và phê duyệt kích hoạt riêng biệt trong một phiên cục bộ. Lúc này mỗi controller có thể chỉnh sửa và vận hành bản sao của riêng mình một cách độc lập.

Nếu phản hồi bị thất lạc, hãy mở lại luồng đã lưu ban đầu, chọn cùng nút đó, dán lời mời ban đầu và chọn **Check receipt**. Sau khi được chấp nhận, một phiên truyền tải sẽ luôn trả về ID bản nháp đích và phiên bản đầu tiên qua các lần khởi động lại, khi lời mời hết hạn và cả sau các chỉnh sửa tiếp theo. Nếu việc chuyển giao vẫn chưa được xác nhận, hãy giữ lại lời mời ban đầu cho lần kiểm tra tiếp theo. Một lời mời chưa sử dụng đã bị thu hồi hoặc hết hạn sẽ yêu cầu tạo một đề nghị mới.

## Các quy trình làm việc và giới hạn hiện tại {#the-everyday-experience}

| Quy trình làm việc | Đã có trong 0.4.15 | Những gì vẫn cần triển khai thêm |
| --- | --- | --- |
| Khởi tạo dự án | Thảo luận yêu cầu, kiểm tra các tệp và gói phụ thuộc của mẫu khởi tạo, và phê duyệt tạo dự án trong Projects | Agent chỉnh sửa trong một bản checkout cô lập kèm quy trình nghiệm thu độc lập |
| Thay đổi dự án hiện có | Mở phòng Studio của dự án, đính kèm đoạn văn bản đã chọn, chỉ định người đánh giá và ghi lại kết quả | Áp dụng bản vá do agent đề xuất vào cây làm việc |
| Tự động hóa một tác vụ | Vẽ đồ thị, xem trước mẫu, xem xét phiên bản và theo dõi biên nhận gửi | Chỉnh sửa và kích hoạt đồ thị của controller khác từ cùng một trình chỉnh sửa |
| Quan sát mạng mesh | Chọn một nút và điểm gắn kết đã đăng ký, quan sát dung lượng trống và kiểm tra các khoảng trống dữ liệu sau khi kết nối lại | Phát lại các mẫu dữ liệu chưa từng được controller giám sát tiếp nhận |
| Làm việc từ điện thoại | Sử dụng Console đáp ứng đa thiết bị để theo dõi tác vụ và xem xét đề xuất | Ứng dụng di động gốc và các thao tác trên thiết bị có sự đồng thuận |

## Nền tảng và các phần việc còn lại {#implementation-baseline}

Được rà soát dựa trên [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
và [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
vào ngày 16 tháng 11 năm 2026. Bảng dưới đây mô tả phần triển khai tại thời điểm lịch sử đó. Các hướng dẫn chi tiết ở trên mô tả các phòng nhóm (team room), MCP theo phạm vi lượt (turn-scoped MCP) và hộp thư luồng bền vững (persistent flow inbox) được phát hành sau đó.

| Phần triển khai hiện có | Khả năng tái sử dụng | Khoảng trống trước khi thiết kế này có thể phát hành |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) và Xec Pipeline | Kiểm tra tính hợp lệ của đồ thị, thực thi, hủy bỏ, kiểm tra phiên bản (revision) và bản ghi lượt chạy | Chỉ kích hoạt thủ công; khi khởi động lại sẽ đánh dấu các công việc chưa hoàn tất là bị gián đoạn; chưa phải là engine workflow tùy ý bền vững |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Truyền dữ liệu, sắp xếp thứ tự phụ thuộc và các phạm vi lệnh có chủ sở hữu | Trạng thái tác vụ được giữ trong bộ nhớ; các callback JavaScript không tự động phát lại (replay) được |
| Các thao tác phát hành (release) và sao lưu (backup) của Omnitron | Kế hoạch có phạm vi, định danh artifact, nhật ký thao tác được chọn và đối soát (reconciliation) | Chưa có hợp đồng thực thi chính xác một lần (exactly-once) phổ quát cho các tác động bên ngoài tùy ý |
| Netron, Titan và Access | Các thành phần cơ bản về giao tiếp, vòng đời, chủ thể (principal) và chính sách | Cơ chế ủy quyền agent theo phạm vi lượt chạy và thực thi kiểm soát tại mọi ranh giới công cụ |
| [MCP bridge](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Các công cụ cục bộ hiện có cho người vận hành | Vòng đời giao thức, kiểm tra hợp lệ, hủy bỏ và giới hạn đồng thời cần được đánh giá đạt chuẩn trước khi dùng làm broker hạn chế cho agent |
| Prism và Lumen | Giao diện người dùng dùng chung, tài liệu tương tác, tìm kiếm cục bộ và xuất bản tĩnh | Trình kết xuất di động gốc (native mobile) và công cụ thiết kế trực quan cho các thao tác workflow bổ sung |

MCP bridge tại phiên bản đó công bố một giao thức và phiên bản cũ cố định, tự gửi thông báo khởi tạo và bỏ qua các thông báo hủy bỏ. Không được biểu diễn quyền truy cập cục bộ hiện có của người vận hành như một danh tính agent chạy trong sandbox. Tài liệu [thiết kế bảo mật agent](./agents.md) vẫn là nguồn quy định chính thức về ủy quyền và cô lập; tài liệu này bổ sung ngữ nghĩa về khởi tạo, liên kết (federation) và workflow mà không định nghĩa một hệ thống phân quyền thứ hai.

## Tài liệu tham khảo về điều phối và tự động hóa {#reference-systems}

| Tài liệu tham khảo | Đầu vào thiết kế hữu ích | Quyết định của Omnitron |
| --- | --- | --- |
| [Kiến trúc T3 Code](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | Workspace do máy chủ sở hữu, trạng thái client dùng chung, ý định giao dịch (transactional intent) và xử lý tác động (effect) | Giữ nguyên các ranh giới này; sử dụng Netron/Titan và mô hình thao tác hiện có |
| [T3 connection runtime](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | Một vòng đời kết nối cho mỗi môi trường; tách biệt trạng thái kết nối truyền tải với độ mới của dữ liệu | Đặt cơ chế đồng bộ hóa dùng chung ở tầng client Netron, không đặt ở từng view riêng lẻ |
| [Impeccable](https://impeccable.style/docs/) | Ngữ cảnh sản phẩm, ngữ cảnh hệ thống thiết kế, đánh giá chuyên sâu (critique) có trọng tâm và kiểm tra thiết kế tất định | Tích hợp hướng dẫn chất lượng có quản lý phiên bản cùng các bước kiểm tra độc lập; đánh giá mang tính chủ quan vẫn được gắn nhãn là nhận định |
| [Claude Code teams](https://code.claude.com/docs/en/agent-teams) | Một trưởng nhóm (lead), các thành viên được đặt tên, một danh sách tác vụ và các thông điệp có địa chỉ đích | Mỗi thành viên trong phòng có thể sử dụng một adapter cục bộ và hội thoại provider khác nhau |
| [OpenAI agent orchestration](https://openai.github.io/openai-agents-python/multi_agent/) | Một quản lý có thể giữ trách nhiệm trong khi các chuyên viên thực hiện công việc | Gom kết quả của một nhóm phân công vào một lượt theo dõi tiếp theo cho cùng trưởng nhóm đó |
| [AutoGen selector teams](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) và [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Chọn vai trò và kết thúc tường minh | Gắn quyền tham gia vào các danh mục (catalog) đã xác minh và giới hạn công việc con trên mỗi yêu cầu của người vận hành |
| [Các khái niệm Node-RED](https://nodered.org/docs/user-guide/concepts) | Luồng hướng thông điệp, luồng con tái sử dụng và khả năng kết hợp dễ hiểu | Các cổng (port) định kiểu chặt chẽ cùng chính sách lưu trữ bền vững, điều tiết áp lực ngược (backpressure) và tác động tường minh |
| [Chế độ hàng đợi n8n](https://docs.n8n.io/hosting/scaling/queue-mode/) | Tách biệt tiếp nhận (ingress), công việc chờ trong hàng đợi và các worker | Hàng đợi theo dự án có giới hạn và tiếp nhận (admission) tường minh; việc thực thi vẫn nằm trong Xec |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Các bước agent tường minh, trạng thái luồng và quyết định của con người | Các bước agent sử dụng cùng hợp đồng tác vụ và trình xác minh như các điểm đầu vào khác |
| [Thực thi Temporal](https://docs.temporal.io/workflow-execution) và [Các hành động Restate](https://docs.restate.dev/foundations/actions) | Chuyển đổi trạng thái bền vững và kết quả bên ngoài được ghi nhận | Áp dụng ngữ nghĩa bền vững tường minh mà không âm thầm thêm một dịch vụ thực thi khác |

T3 Code có các [client di động Expo/React Native](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json) thực tế và một [vỏ ứng dụng desktop Electron](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json). Phần [phân tích sản phẩm](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md) và [ranh giới hệ thống tệp theo tài khoản máy chủ](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md) của nó không phải là cấu hình mặc định được đề xuất ở đây. Workspace agent của Omnitron phải được cô lập khỏi tài khoản controller và các dự án khác. Thiết kế này không yêu cầu bất kỳ dịch vụ phân tích nào của bên thứ ba.

Đây là các nghiên cứu tham khảo, không phải các phụ thuộc được chọn để sao chép. T3 Code sử dụng [giấy phép MIT](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE). [Giấy phép Apache-2.0](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE) của Impeccable và các thông báo đi kèm áp dụng cho phần tài nguyên được tái sử dụng. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md) và [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) có ranh giới cấp phép khác nhau tùy theo từng thành phần. Bất kỳ việc tái sử dụng mã nguồn nào đều cần được rà soát giấy phép theo từng tệp cụ thể và giữ nguyên các thông báo bản quyền.

## Một đường thực thi duy nhất {#one-execution-path}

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

| Tầng | Trách nhiệm đơn nhất |
| --- | --- |
| Netron | Truyền tải định kiểu chặt chẽ, yêu cầu đã xác thực, đăng ký theo dõi (subscription) và điều tiết áp lực ngược (backpressure); các giao thức bên ngoài được chuyển đổi ở tầng biên |
| Titan và Access | Vòng đời dịch vụ, lan truyền chủ thể (principal) và đánh giá chính sách dùng chung |
| Xec Core/Ops | Phạm vi thực thi, hủy bỏ, đích thực thi (target), kiểm tra hợp lệ đồ thị và các thành phần thực thi workflow có thể tái sử dụng |
| Omnitron | Dự án, bố trí (placement), tiếp nhận tác vụ, điều phối bền vững, biên nhận thao tác và đối soát đặc thù theo miền |
| Prism | Các thành phần điều khiển workbench nhất quán, chỉnh sửa đồ thị, giao diện rà soát, khả năng tiếp cận (accessibility) và design token dùng chung |
| Lumen | Tài liệu có quản lý phiên bản cho con người và agent, ví dụ và hướng dẫn kỹ thuật |
| Kysera/Titan Database | Repository giao dịch (transactional) và tiến hóa schema; không tạo tầng lưu trữ thứ hai tùy tiện |

Giữ các thao tác đồ thị tất định và ngữ nghĩa tác vụ khả chuyển (portable) trong Xec. Omnitron cung cấp các adapter về lưu trữ bền vững, chủ thể và tài nguyên cho engine đó. Không triển khai một bộ lập lịch thử lại riêng cho canvas, một bộ khác cho agent và một bộ thứ ba cho CLI. Không diễn giải một tập lệnh Xec tùy ý như một workflow có thể phát lại (replay) an toàn: nó là một hoạt động tường minh có khai báo các tác động (effect).

## Tác vụ, lượt chạy, lần thử và tác động {#task-run-attempt-and-effect}

Một **tác vụ (task)** nắm giữ kết quả mong muốn và hợp đồng nghiệm thu. Một **lượt chạy (run)** ghim cố định một kế hoạch, một bản chụp mã nguồn (source snapshot), chính sách và ngân sách. Một **lần thử (attempt)** là một lần thực thi của một bước. Một **tác động (effect)** định danh một thay đổi bên ngoài dự kiến xuyên suốt các lần thử lại. Cuộc hội thoại với provider được gắn vào một lượt chạy; nó không phải là trạng thái chính thức của lượt chạy đó.

Lưu trữ bền vững việc khử trùng lặp lệnh (deduplication), kiểm tra phiên bản kỳ vọng, chuyển đổi trạng thái và ý định outbox trong cùng một giao dịch. Một worker nhận xử lý một mục outbox dưới một hợp đồng thuê (lease) và thế hệ rào chắn (fencing generation). Một lệnh trùng lặp có cùng phạm vi tác nhân và mã băm payload sẽ trả về biên nhận ban đầu của nó; cùng một ID nhưng payload khác sẽ bị từ chối. Tuyệt đối không thực hiện I/O bên ngoài bên trong giao dịch đó.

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

Yêu cầu hủy bỏ không đồng nghĩa với đã hủy bỏ xong. Bù trừ (compensation) là một thao tác mới được cấp quyền với kết quả riêng của nó; nó không xóa bỏ lịch sử ban đầu. Khôi phục mã nguồn không hoàn tác được một email, một giao dịch thanh toán hay một lượt migration cơ sở dữ liệu. Quá trình khôi phục phải kiểm tra biên nhận của bên nhận trước khi thử lại một tác động chưa được xác nhận. Nếu không có hỗ trợ lũy đẳng (idempotency) hoặc đối soát, hãy dừng lại để chờ quyết định thay vì hứa hẹn thực thi chính xác một lần (exactly-once).

## Bản ghi bền vững và ranh giới giao thức {#durable-records}

Dưới đây là các bản ghi ngữ nghĩa được đề xuất, chưa phải là các kiểu SDK được export. Hãy định nghĩa các schema runtime một lần duy nhất và suy xuất các TypeScript DTO, biểu mẫu CLI, biểu mẫu Console và các adapter giao thức bên ngoài từ chúng.

| Bản ghi | Định danh và các ràng buộc bắt buộc |
| --- | --- |
| Hợp đồng tác vụ (Task contract) | ID tác vụ, chủ thể chịu trách nhiệm, phiên bản yêu cầu, phiên bản nghiệm thu, workspace và chính sách dữ liệu |
| Kế hoạch lượt chạy (Run plan) | ID lượt chạy, phiên bản tác vụ, mã băm mã nguồn/artifact, các bước định kiểu chặt chẽ, đích thực thi, phiên bản chính sách và phần giữ chỗ ngân sách |
| Quyền cấp (Grant) | Bên cấp, chủ thể nhận, đối tượng đích (audience), ủy quyền cha, các thao tác/tài nguyên được phép, thời hạn hết hiệu lực và thế hệ thu hồi |
| Quyết định (Decision) | Mã băm kế hoạch, tác nhân, quyết định, thời hạn hết hiệu lực, nonce dùng một lần và yêu cầu tách biệt nhiệm vụ (separation of duties) |
| Ý định tác động (Effect intent) | Các ID lượt chạy/bước/lần thử, ID tác động ổn định, bên nhận, mã băm đầu vào và phân loại phát lại (replay class) |
| Biên nhận (Receipt) | ID tác động, danh tính bên nhận, thế hệ thẩm quyền, kết quả quan sát được và các tham chiếu bằng chứng |
| Sự kiện (Event) | ID luồng, số thứ tự có thứ tự, phiên bản schema, các ID nhân quả/tương quan (causation/correlation) và tham chiếu payload có giới hạn |
| Bằng chứng (Evidence) | ID tiêu chí, danh tính/phiên bản trình xác minh, mã băm artifact/môi trường, kết quả, mức độ đầy đủ và các tham chiếu artifact được lưu giữ |

Một biên nhận không thể chứng minh nhiều hơn những gì bên nhận của nó quan sát được. Hãy sử dụng các trạng thái kết quả tách biệt cho đã tiếp nhận (accepted), đã bắt đầu (started), thành công (succeeded), thất bại (failed), đã hủy (cancelled) và chưa xác nhận (unconfirmed). Tuyệt đối không gộp tình huống hết thời gian chờ (timeout) hoặc mất phản hồi thành thất bại không gây tác động. Các số nguyên tuần tự hóa, đơn vị thời gian và các trường vắng mặt/không xác định đều có schema tường minh. Bảo toàn các lỗi có cấu trúc và dữ liệu chẩn đoán có giới hạn mà không gửi bí mật (secret) về phía client.

Giao thức ban đầu cần có các thao tác kiểm tra (inspect), xác thực (validate), chuẩn bị (prepare), tiếp nhận (admit), quan sát (observe), hủy bỏ (cancel), đối soát (reconcile) và bù trừ (compensate). Các phương thức chỉ đọc không được phép khởi tạo công việc. Thao tác chuẩn bị trả về chính xác các tác động và các yêu cầu chưa được giải quyết. Thao tác tiếp nhận so sánh một cách nguyên tử (atomically) mã băm đã được rà soát với các phiên bản liên quan hiện tại. Thao tác đối soát truy vấn thao tác hiện có; nó không âm thầm tạo ra một lượt chạy khác.

Lưu trữ bền vững trạng thái tác vụ/lượt chạy, các quyết định, biên nhận lệnh và các tác động đang chờ xử lý thông qua tầng trừu tượng hóa cơ sở dữ liệu hiện có. Các hợp đồng thuê tài nguyên (lease) và ràng buộc duy nhất (uniqueness constraint) bảo vệ quá trình tiếp nhận đồng thời. Giữ các nhật ký lớn, phương tiện truyền thông và artifact tách khỏi các hàng trạng thái nóng (hot state); lưu trữ các tham chiếu có kiểm soát kèm theo siêu dữ liệu về thời hạn lưu giữ và quyền truy cập. Việc giữ chỗ ngân sách mang tính giao dịch xuyên suốt cây tác vụ và chỉ được hoàn trả khi hoàn thành được xác nhận, không dựa trên ước tính của agent. Dành sẵn năng lực dự phòng cho khôi phục và chẩn đoán để các worker bị quá tải không thể tự chặn quá trình hủy bỏ chính mình.

Các đăng ký theo dõi (subscription) tiếp tục từ số thứ tự riêng của từng luồng và có bộ đệm giới hạn. Khi lịch sử đã được nén gọn (compact), hãy trả về một ranh giới bản chụp (snapshot boundary) tường minh; client không được gộp một bản phát lại không đầy đủ vào một phép chiếu (projection) mới hơn. Các thao tác sao lưu, khôi phục cơ sở dữ liệu và nén lịch sử phải bảo toàn các quyền cấp (grant) đang hoạt động, các tác động chưa hoàn tất và dữ liệu khử trùng lặp lệnh trong suốt khoảng thời gian lưu giữ đã công bố.

## Chương trình trực quan và mã nguồn là cùng một artifact {#visual-programs-and-source}

Sử dụng một biểu diễn trung gian có phiên bản và được xác thực bằng schema cho
tập con quy trình làm việc khả chuyển. Biểu diễn này chứa các ID nút ổn định,
cổng đầu vào/đầu ra định kiểu, cạnh phụ thuộc, lớp hiệu ứng, tham chiếu đích,
thời gian chờ, chính sách thử lại và bù trừ, phiên bản artifact và các yêu cầu
tài nguyên có giới hạn. Tọa độ trên canvas là siêu dữ liệu trình bày, không
phải ngữ nghĩa thực thi.

Khai báo TypeScript được sinh ra của tập con này và trình chỉnh sửa trực quan
phải chuyển đổi khứ hồi qua cùng một biểu diễn mà không làm mất ngữ nghĩa. Mã
TypeScript tùy ý vẫn là một hoạt động mã được ghim với đầu vào và đầu ra tường
minh; nó không bị dịch ngược âm thầm thành một đồ thị có thể chỉnh sửa. Các cấu
trúc không được hỗ trợ được hiển thị đúng như vậy, không bao giờ bị xấp xỉ hóa.

Các nút ban đầu gồm: đầu vào, phép biến đổi định kiểu, nhánh, ánh xạ song song
có giới hạn, tác vụ Xec, thao tác Netron, tác vụ agent, xác minh, quyết định
của con người, bộ hẹn giờ và đầu ra. Vòng lặp yêu cầu ngân sách số lần lặp hoặc
thời gian. Ngữ nghĩa hợp nhất phân biệt giữa tất cả kết quả, kết quả thành công
đầu tiên và kết quả đạt quorum. Các cạnh thất bại và hủy bỏ đều tường minh.
Secret sử dụng tham chiếu được phân giải ở phía máy chủ, không bao giờ dùng
trường văn bản trên canvas.

Một bản sửa đổi luồng là bất biến sau khi được tiếp nhận. Việc chỉnh sửa sẽ tạo
ra một bản sửa đổi mới. Các lượt chạy đang hoạt động vẫn giữ nguyên định nghĩa
đã ghim của chúng. Việc nâng cấp hoặc di chuyển một lượt chạy đang chờ là một
thao tác phải qua rà soát cùng các bước kiểm tra tính tương thích của schema
trạng thái. Các trình kích hoạt cron, webhook và sự kiện trong tương lai yêu
cầu con trỏ bền vững, khử trùng lặp, chính sách xử lý lỡ nhịp, hành vi múi
giờ/DST và xử lý quá tải trước khi phát hành.

Trình chỉnh sửa cung cấp danh sách bước có thể truy cập bằng bàn phím tương
đương với canvas, lỗi kết nối định kiểu, hoàn tác/làm lại, bản diff dễ đọc và
bằng chứng theo từng bước. Các đồ thị lớn tải chi tiết theo nhu cầu. Thiết bị
di động ban đầu dùng để kiểm tra và điều khiển các lượt chạy; màn hình nhỏ không
bị ép buộc tái tạo lại canvas trên máy tính để bàn.

Tài liệu [thiết kế runtime tự động hóa](./workflow-runtime.md) quy định ngữ
nghĩa dữ liệu và điều khiển, hợp đồng trình kết nối, lập lịch, gỡ lỗi và các
kịch bản nghiệm thu đối chiếu cho biểu diễn dùng chung này.

## Liên bang agent tuân theo thẩm quyền của con người {#agent-federation}

Mọi tác vụ đều có một con người chịu trách nhiệm hoặc một service principal
được quản trị tường minh. Một agent chỉ có thể tạo tác vụ con trong phạm vi cấp
quyền có thể ủy quyền. Tác vụ con nhận phần giao của thẩm quyền tác vụ cha hiện
tại, chính sách dự án, các đích đến được phép, phạm vi lượt chạy, thời hạn hết
hiệu lực và ngân sách còn lại. Việc ủy quyền không thể làm tăng quyền, đặt lại
ngân sách hay che giấu nguồn gốc.

Mỗi miền tin cậy tự xác thực việc tiếp nhận của riêng mình. Các thông điệp được
ký gắn kết người gửi, người nhận, ID tác vụ/lượt chạy, mã băm tải trọng, nonce
và thời hạn hết hiệu lực. Quảng bá năng lực của một nút từ xa chỉ mô tả tính
tương thích; đó không phải là một sự cấp quyền truy cập. Các nút đã ghi danh sẽ
ghim danh tính và duy trì cơ chế chống phát lại. Hành vi thu hồi quyền và phân
tách mạng đều tường minh: các đột biến mới yêu cầu thẩm quyền hợp lệ hiện tại;
các hiệu ứng đã được tiếp nhận đòi hỏi sự khoanh vùng có giới hạn.

Tính đồng thời được áp dụng theo từng không gian làm việc, stack hoặc tài nguyên
bị ảnh hưởng khác. Các dự án độc lập tiến triển đồng thời. Hai agent không thể
đồng thời thăng cấp các bản sửa đổi xung đột của cùng một dự án. Sắp xếp thứ tự
khóa nhất quán và sử dụng compare-and-set khi commit; sự tranh chấp hàng đợi
phải hiển thị rõ ràng. Một dự án bị treo không được phép giữ khóa phát hành trên
toàn hệ thống.

MCP phơi bày các công cụ,
[ACP](https://agentclientprotocol.com/get-started/introduction) điều hợp các
agent lập trình và [A2A](https://a2a-protocol.org/latest/specification/) có thể
cung cấp khả năng tương tác tác vụ bên ngoài. Chúng kết thúc tại một bộ điều
hợp nhận biết chính sách. Giao tiếp nội bộ vẫn là Netron. Token của nhà cung
cấp, phiên truyền tải và năng lực Omnitron là các thông tin xác thực tách biệt;
không cái nào được truyền xuyên qua để thay thế cho cái khác.

## Quyền riêng tư thuộc về từng cạnh {#privacy-on-each-edge}

Mã nguồn, nhật ký, ảnh chụp màn hình, ngữ cảnh mô hình và các artifact được tạo
ra đều mang chủ sở hữu, phân loại và các đích đến được phép. Chính sách tương
tự được áp dụng cho các lệnh gọi mô hình, ủy quyền agent, tải lên artifact, bản
xem trước và xuất dữ liệu hỗ trợ. Các bản tóm tắt dẫn xuất vẫn giữ nguyên các
hạn chế của nguồn trừ khi một thao tác biên tập che giấu/giải mật được ủy quyền
thiết lập một dạng được phép mới.

Các mô hình cục bộ và suy luận lưu trữ riêng là những đích đến hạng nhất. Một
mô hình đám mây là lựa chọn xuất dữ liệu ra ngoài có chủ đích, hiển thị rõ nhà
cung cấp, điểm cuối và phạm vi nội dung. Lỗi của mô hình cục bộ không bao giờ
âm thầm đẩy tác vụ của nó sang nhà cung cấp đám mây. Đầu ra của mô hình là
không đáng tin cậy ngay cả khi suy luận được thực hiện cục bộ.

Các worker của agent nhận một không gian làm việc có phạm vi giới hạn và các
công cụ được môi giới, chứ không phải Unix socket của daemon, Docker socket,
thư mục chính của máy chủ hay kho lưu trữ thông tin xác thực kế thừa. Quyền
truy cập shell không giới hạn dưới tài khoản controller sẽ vô hiệu hóa các quyền
dự án ở tầng logic. Từ chối gắn kết thư mục máy chủ và lưu lượng ra ngoài không
được khai báo trong môi trường worker thực tế; kiểm thử các đường thoát qua
symlink, tiến trình con và mạng. Hỗ trợ cô lập của hệ điều hành và container
phải được báo cáo theo từng nền tảng.

## Web, máy tính để bàn và di động {#clients-and-devices}

Chia sẻ schema giao thức, đồng bộ hóa, trạng thái miền đã chuẩn hóa, ID lệnh và
ngữ nghĩa lỗi. Cấp cho mỗi môi trường một chủ sở hữu kết nối với số lần thử
lại có giới hạn và khả năng khôi phục bằng phát lại/ảnh chụp nhanh. Máy khách
hiển thị riêng biệt tình trạng kết nối và độ tươi mới của dữ liệu. Việc chuyển
đổi môi trường không bao giờ âm thầm dự phòng sang một nút khác.

Web và máy tính để bàn sử dụng Prism/MUI. Trình kết xuất di động gốc phải dùng
chung các token và hợp đồng tương tác của Prism trong khi sử dụng các điều
khiển gốc của nền tảng; các thành phần DOM của MUI không phải là thành phần
React Native. Tách hành vi dùng chung trước khi tạo một trình kết xuất riêng.
Đánh giá lớp vỏ máy tính để bàn dựa trên các yêu cầu đo lường về khởi động, bộ
nhớ, cập nhật và sandbox thay vì lựa chọn vì yếu tố thương hiệu.

Các lượt chạy phía máy chủ vẫn tồn tại khi máy khách đóng hoặc chuyển sang chế
độ ngủ. Máy khách ngoại tuyến có thể đọc trạng thái bộ nhớ đệm đã gắn nhãn và
chỉnh sửa bản nháp. Các lệnh phá hủy không bị âm thầm xếp hàng đợi để thực thi
sau. Phê duyệt từ điện thoại sẽ xác thực lại chính xác mã băm kế hoạch, bản sửa
đổi đích, thẩm quyền người gọi và thời hạn hết hiệu lực tại máy chủ.

Thông báo chỉ chứa một tham chiếu sự kiện mờ, không chứa mã nguồn hay secret.
Thông báo đẩy gốc qua APNs/FCM đưa thêm các dịch vụ nền tảng và nguy cơ lộ siêu
dữ liệu vào hệ thống; hãy đặt tính năng này là tùy chọn và mô tả rõ ranh giới
đó. Các bản triển khai riêng tư có thể sử dụng đăng ký ở tiền cảnh hoặc một
tuyến thông báo riêng tư được cấu hình tường minh.

**Quản lý một thiết bị di động** khác với **sử dụng một máy khách di động**.
Việc ghi danh và bản kê năng lực thiết bị xác định các thao tác được phép. Tôn
trọng quyền hệ điều hành và sự đồng thuận; các API của iOS, Android, máy tính
để bàn và thiết bị được quản lý không cung cấp mức độ kiểm soát giống hệt nhau.
Các thao tác thiết bị không được hỗ trợ vẫn ở trạng thái không khả dụng.

## Tăng tốc thông qua tái sử dụng bằng chứng {#speed-through-evidence-reuse}

Bằng chứng đánh giá chất lượng chỉ có thể tái sử dụng cho chính xác artifact,
bao đóng phụ thuộc, phiên bản trình xác minh và môi trường thực thi liên quan
mà nó đã kiểm thử. Lưu trữ các định danh đó cùng với kết quả và chỉ vô hiệu hóa
đồ thị con phụ thuộc bị ảnh hưởng. Cây làm việc có thể thay đổi không bao giờ có
thể thay thế cho một artifact đã niêm phong. Các bước kiểm tra thẩm quyền đích
hiện tại, bản phát hành đã chọn và các hiệu ứng không thể đảo ngược vẫn phải
được thực hiện mới tại thời điểm tiếp nhận.

Xây dựng một lần; truyền tải các artifact được định địa chỉ theo nội dung; tái
sử dụng các bao đóng đã cài đặt và xác minh; tránh quét và sao chép phụ thuộc
lặp đi lặp lại. Lập kế hoạch sao lưu dựa trên sự thay đổi dữ liệu thực tế và
điểm khôi phục yêu cầu. Duy trì chính sách về độ mới và tính nhất quán của bản
sao lưu; không tắt sao lưu để đạt mục tiêu độ trễ. Chuẩn bị sẵn ứng viên trước
khi có bất kỳ gián đoạn dịch vụ nào.

Hồ sơ kiểm chuẩn đề xuất: một controller cục bộ, mười dự án độc lập, 100 lượt
chạy đang chờ, mười worker đang hoạt động, 10.000 bản ghi thao tác được lưu
giữ, SSD cục bộ và các đường dẫn LAN/WAN được đo riêng biệt. Đây là các mục
tiêu ban đầu, không phải tuyên bố hiệu năng hiện tại:

| Phép đo | Mục tiêu nghiệm thu |
| --- | --- |
| `--help` / `--version` được lưu đệm cục bộ | p95 dưới 100 ms; không quét controller hoặc cây gói |
| Tiếp nhận một thao tác cục bộ đã chuẩn bị | p95 dưới 250 ms, không bao gồm đầu vào của con người được yêu cầu tường minh |
| Phản hồi UI với đầu vào cục bộ | p95 dưới 100 ms; xử lý luồng không được chặn tương tác |
| Kết nối lại và thiết lập độ tươi mới trên mạng LAN | p95 dưới 2 giây với kích thước ảnh chụp nhanh có giới hạn |
| Can nhiễu giữa các dự án độc lập | Một lượt chạy bị chặn không tạo ra tuần tự hóa toàn cục đối với việc tiếp nhận không liên quan |
| Bản phát hành nhỏ đã đạt chuẩn, từ ứng viên đã cài đặt đến khi nút nghiệm thu | Mục tiêu 1–5 phút, với thời gian sao lưu, truyền tải và khởi động lại tách riêng |

Báo cáo các phép đo nguội và ấm, kích thước tải trọng, phần cứng, lỗi và thời
gian chờ hết hạn. Không loại trừ các lượt chạy không thành công hoặc đưa công
việc tiên quyết ra ngoài đường dẫn tính giờ để tạo ra sự cải thiện giả tạo.

## Quy tắc xử lý lỗi và tương thích {#failure-and-compatibility}

| Tình huống | Hành vi bắt buộc |
| --- | --- |
| Worker biến mất trước khi nhận việc | Một worker đủ điều kiện khác có thể nhận ý định không đổi đó |
| Worker biến mất sau khi điều phối | Cô lập hợp đồng thuê của nó; đối soát ID hiệu ứng ổn định trước khi điều phối lại |
| Controller không thể commit việc tiếp nhận | Không hiệu ứng nào được phép bắt đầu từ yêu cầu chưa được commit đó |
| Cơ sở dữ liệu trở nên không khả dụng trong lúc làm việc | Không tiếp nhận các đột biến mới; giữ lại các kết quả đã quan sát được để đối soát mà không tự tạo trạng thái thành công |
| Một nút bị phân tách mạng | Giới hạn công việc đã được tiếp nhận; không chuyển cùng một hiệu ứng không lũy đẳng sang nút khác nếu chưa cô lập bên nhận ban đầu |
| Máy khách hoặc mô hình ngắt kết nối | Công việc do máy chủ sở hữu và ngân sách của nó tiếp tục theo chính sách; việc kết nối lại lớp truyền tải không tạo ra tác vụ mới |
| Hai bản sửa đổi cạnh tranh cùng một không gian làm việc | Thực hiện compare-and-set cho một bản sửa đổi; bản còn lại nhận lỗi xung đột kèm yêu cầu rà soát mới |
| Runtime hoặc schema thay đổi | Kiểm tra các hợp đồng được hỗ trợ và các bản di chuyển trước khi kích hoạt; giữ lại các artifact khôi phục tương thích |
| Oracle thay đổi trong khi đang chạy | Giữ nguyên tiêu chí lượt chạy đã ghim; một chính sách nghiệm thu mới đòi hỏi một đánh giá mới tường minh |
| Một callback không thể tiếp tục một cách an toàn | Đánh dấu hiệu ứng của nó là chưa xác nhận hoặc bị gián đoạn và sử dụng cơ chế đối soát đã khai báo; không phát lại mã tùy ý |

Các cổng kiểm thử chèn lỗi phải bao phủ mọi ranh giới giữa ý định bền vững,
điều phối, hiệu ứng bên ngoài và commit biên nhận. Chạy chúng trên bên nhận và
worker thực tế, bao gồm cả các phản hồi bị trễ/đảo thứ tự và thông điệp trùng
lặp. Các kiểm thử cô lập liên dự án, hủy bỏ, thu hồi quyền và ngân sách cũng
phải được chạy trong điều kiện đồng thời. Việc chỉ vượt qua kiểm thử bằng mock
là không đủ.

## Thứ tự triển khai và các cổng phát hành {#implementation-order}

1. **Nền tảng thao tác dùng chung:** đánh giá đạt chuẩn vòng đời MCP và danh
   tính bị hạn chế, tập trung hóa các schema và biên nhận, bổ sung đối soát
   hiệu ứng bền vững và lập lịch theo phạm vi. Các kiểm thử chèn lỗi được thực
   hiện trước khi cấp quyền ghi cho agent.
2. **Studio dự án:** kiểm tra dự án hiện có và một mẫu dự án mới; bộ điều hợp
   mô hình cục bộ/riêng tư; chỉnh sửa cô lập, xem trước và nghiệm thu độc lập.
   Sử dụng [bộ khung xác minh](./agent-harness.md) làm hợp đồng thực thi.
3. **Tự động hóa trực quan:** phơi bày cùng một đồ thị Xec khả chuyển thông qua
   Prism; CLI và canvas tạo ra các bản sửa đổi chuẩn tắc và kết quả giống hệt
   nhau.
4. **Liên bang hóa:** bổ sung các kiểm thử tiếp nhận bên nhận, dự trữ ngân sách,
   thu hồi quyền và kết nối lại trên các nút Omnitron độc lập. Không cho phép
   agent từ xa không bị hạn chế.
5. **Máy khách:** trạng thái dùng chung cho web/máy tính để bàn trước, sau đó
   đến tính năng kiểm tra, quyết định và thông báo trên di động gốc; điều khiển
   thiết bị được phát hành theo từng năng lực đã xác thực.

Mỗi giai đoạn đều cung cấp một luồng dọc hoàn chỉnh kèm chẩn đoán và khôi phục.
Không phát hành các nút chưa hoàn thiện hoặc che giấu một hợp đồng máy chủ còn
thiếu đằng sau một bước kiểm tra chỉ có ở phía máy khách. Các thao tác ứng
dụng hiện có vẫn khả dụng trong khi các năng lực này được phát triển.

## Những ý tưởng cần chứng minh, không phải khẩu hiệu để phát hành {#ideas-to-prove}

- **Xem xét theo hệ quả:** hiển thị các tài nguyên bị ảnh hưởng, đích đến của dữ liệu,
  thời gian gián đoạn và các tác động không thể đảo ngược trước khi thực hiện thay đổi được đề xuất.
  Đối chiếu mô hình đó với biên nhận thao tác thực tế sau khi thực thi.
- **Xác minh lại có chọn lọc:** duy trì một đồ thị phụ thuộc từ các yêu cầu
  đến các tạo phẩm (artifact) và bằng chứng, sao cho khi một bất biến thay đổi sẽ vô hiệu hóa chính xác
  các bằng chứng phụ thuộc vào nó. Kiểm thử bộ vô hiệu hóa bằng các cạnh bị bỏ sót có chủ đích.
- **Bằng chứng di động với nội dung riêng tư:** một node khác có thể xác minh danh tính tạo phẩm
  và nguồn gốc chấp nhận mà không cần nhận mã nguồn hoặc nhật ký thô.
  Quyền truy cập vào phần thân bằng chứng là một quyền cấp riêng biệt; chữ ký chứng minh nguồn gốc,
  không chứng minh tính đúng đắn trong tuyên bố của một trình xác minh độc hại.
- **Quyền tự chủ đạt được trong một ranh giới:** việc đánh giá thành công lặp đi lặp lại có thể
  đề xuất một playbook hẹp hơn đã được phê duyệt trước. Cơ chế này không bao giờ tự cấp quyền hạn mới,
  thay đổi oracle hoặc tăng ngân sách.

Đây là những sự kết hợp được đề xuất từ các kỹ thuật đã được kiểm chứng. Giá trị của chúng phải
được đo lường so với một cách triển khai đơn giản hơn; tính mới mẻ và sự vượt trội tuyệt đối
không được mặc nhiên giả định.
