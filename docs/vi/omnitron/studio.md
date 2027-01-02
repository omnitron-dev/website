---
id: "vi/omnitron/studio"
slug: "/vi/docs/omnitron/studio"
title: "Agent Studio và tự động hóa"
description: "Tạo nhóm với mô hình trưởng nhóm, kết nối bộ điều hợp cục bộ, chia sẻ công việc và xem xét các đề xuất tự động hóa trực tiếp trong trình chỉnh sửa luồng."
locale: "vi"
canonicalId: "omnitron/studio"
canonicalSha256: "66d632bab9451b8b"
---

# Agent Studio và tự động hóa {#agent-studio-and-automation}

:::info{title="Phạm vi khả dụng"}
Omnitron 0.4.15 bao gồm phòng làm việc nhóm, trình kết nối thuê bao cục bộ, trình chỉnh sửa luồng trực quan và các mẫu khởi tạo dự án mà bạn có thể xem xét trước khi tạo. Ủy quyền tác nhân liên bộ điều khiển, ứng dụng di động gốc và các thao tác thiết bị là những mục tiêu thiết kế. [Ghi chú phát hành](../community/changelog.md)
:::

Điểm truy cập `@omnitron-dev/omnitron/studio/mcp` cung cấp `openStudioMcp` cho một endpoint công cụ cục bộ có phạm vi theo lượt. Trình kết nối cung cấp hàm gọi và tín hiệu hủy. Phòng và lượt được ủy quyền của phòng đó sẽ quyết định những yêu cầu nào được cấp phép. [Chỉ mục API](../reference/api-index.mdx)

## Làm việc theo nhóm {#team-room}

Mở **Agent Studio → Nhóm mới** trong không gian làm việc dự án. Đặt tên cho phòng. Chọn một trưởng nhóm có hỗ trợ công cụ phòng và chọn những nhà cung cấp khác được phép tham gia. Thiết lập số lượng thành viên tối đa, số lần ủy quyền tối đa và mức chi phí. Bạn có thể kiểm tra phòng trống trước khi gửi tin nhắn đầu tiên.

Kết nối một bộ điều hợp đã cài đặt bằng lệnh `omnitron studio connect <project> --account <id> --provider <name>`. Studio hiển thị lệnh cho tài khoản và không gian làm việc đã chọn. Chạy `omnitron studio doctor` trên bộ điều khiển để kiểm tra tình trạng sẵn sàng của chúng. Các bản cài đặt Codex và Claude Code đã đăng nhập được hỗ trợ có thể đóng vai trò trưởng nhóm của phòng. Antigravity có thể hoàn thành một nhiệm vụ được giao bằng bộ điều hợp headless nghiêm ngặt của mình. Công cụ kiểm tra Kimi tích hợp sẵn sẽ báo cáo xem một bản cài đặt có khả dụng hay không. Việc chạy Kimi trong phòng đòi hỏi một trình kết nối đủ tiêu chuẩn cho bản cài đặt đó.

Để kết nối dịch vụ suy luận của riêng bạn, hãy chạy một trình kết nối trên bộ điều khiển dưới thẩm quyền của quản trị viên bộ điều khiển đó. Trình kết nối gọi `OmnitronStudio.connectAdapter` và công bố các mô hình của nó cho một tài khoản Console và dự án dưới một tên chẳng hạn như `example.org/research`. Chọn nó làm trưởng nhóm khi nó cung cấp công cụ phòng, hoặc bật nó trong **Giới hạn nhóm → Bộ điều hợp được phép** trước khi giao việc cho nó. Các nhóm hiện có vẫn giữ nguyên các nhà cung cấp đã được phê duyệt khi có trình kết nối mới tham gia.

| Bạn muốn | Thực hiện ở đâu | Điều bạn có thể xác minh |
| --- | --- | --- |
| Gửi câu hỏi cho một thành viên | Chọn người nhận trong **Trò chuyện** | Nhật ký ghi rõ người gửi, người nhận và kết quả từ nhà cung cấp |
| Chia công việc giữa hai mô hình | **Thành viên → Thêm thành viên**, sau đó **Nhiệm vụ**, hoặc yêu cầu trưởng nhóm ủy quyền | Các nhiệm vụ độc lập, trạng thái và kết quả trả về |
| Lưu giữ một ràng buộc đã thống nhất | **Bộ nhớ → Thêm ghi chú** | Tác giả và phiên bản chỉnh sửa, bao gồm xung đột nếu có người đã sửa ghi chú trước đó |
| Biến một đề xuất thành quy trình tự động hóa | **Luồng → Mở trong trình chỉnh sửa luồng** | Không gian làm việc gốc, đồ thị có thể chỉnh sửa, sự kiện mẫu và các lượt gửi đề xuất |

Trưởng nhóm có thể kiểm tra danh mục mô hình đã kết nối và yêu cầu bộ điều khiển huy động một chuyên gia đủ tiêu chuẩn. Việc lựa chọn mô hình tuân thủ giới hạn nhà cung cấp và giới hạn giá của phòng. Chỉ riêng tên mô hình được trình kết nối công bố không cung cấp thông tin gì về chi phí hay năng lực của mô hình đó. Khi các worker được giao việc hoàn tất, kết quả của chúng sẽ sẵn sàng để trưởng nhóm tổng hợp trong cuộc hội thoại gốc với nhà cung cấp.

Các thành viên trong nhóm có thể đọc các lượt và ghi chú được chia sẻ tường minh. Các gói thuê bao cục bộ, cuộc hội thoại với nhà cung cấp và phiên làm việc của người vận hành vẫn được giữ riêng tư. Để chuyển một đề xuất cho một quản trị viên khác, hãy chọn **Gửi để quản trị viên xem xét** trong phòng và sao chép liên kết xem xét. Liên kết này mở đồ thị được chia sẻ trong không gian làm việc dự án. Quản trị viên có thể kiểm tra các tham số và tác động mẫu của đồ thị trước khi kích hoạt. [Xây dựng luồng kiểm tra dung lượng đĩa](./flows.md)

### CLI trình kết nối cục bộ, chính sách mô hình và bộ điều hợp tùy chỉnh {#studio-cli-and-model-policy}

Kiểm tra các CLI nhà cung cấp đã cài đặt và kết nối một bộ điều hợp thuê bao cục bộ từ
máy chủ bộ điều khiển:

```bash
omnitron studio doctor [--provider <name>] [--binary <path>]
omnitron studio connect [project] \
  --account <id> --provider <name> \
  [--planning] [--binary <path>] [--model-policy policy.json] [--jobs 2]
```

- **Giới hạn đồng thời và tải trọng:** `--jobs` chấp nhận `1–8` lượt đồng thời
  (mặc định `1` lượt đang chạy; tổng cộng tối đa `16` lượt chờ cho mỗi trình kết nối, tính cả
  đang chạy và đang xếp hàng). Từng tin nhắn và đoạn văn bản đính kèm
  được giới hạn ở mức `32 KiB`. Các lượt bị gián đoạn cung cấp các điều khiển tường minh:
  **Dừng lượt**, **Thử lại cùng yêu cầu** và **Rút yêu cầu**.
- **Trách nhiệm và chính sách chọn mô hình:** mọi nhiệm vụ Studio đều
  khai báo một trách nhiệm — `analyst` (`general`/`reasoning`), `engineer`
  (`code`), `reviewer` (`reasoning`/`code`), hoặc `operator` (`general`/`reasoning`).
  Các trách nhiệm này xác định sản phẩm đầu ra dự kiến (`analysis`, `patch`, `review`,
  `runbook`) và không bao giờ thay thế Omnitron RBAC. Các hàm trợ giúp dùng chung an toàn cho trình duyệt
  được xuất từ `@omnitron-dev/omnitron/dto/services`
  (`assertStudioAssignment`, `selectStudioModel`, `studioRoleRequirements`,
  `studioCatalogFromListing`, `createStudioProviderInput`, `studioUsageReport`)
  yêu cầu một mức trần `maxPrice` hoặc `maxCostTier` tường minh để chọn tự động,
  phân xử hòa theo thứ tự mã ký tự (code-point) của ID mô hình, giữ nguyên các bộ đếm token
  hoặc chi phí bị thiếu dưới dạng `null` (không bao giờ là `0`), và từ chối dự phòng âm thầm khi thử lại.
- **Bộ điều hợp nhà cung cấp tùy chỉnh:** một tiến trình quản trị viên cục bộ kết nối qua
  `UnixSocketTransport`, đăng ký tối đa `32` nhà cung cấp được kết nối cho mỗi không gian làm việc
  Studio (giới hạn phạm vi theo tài khoản, dự án và thư mục) dưới một
  ID nhà cung cấp có không gian tên (chẳng hạn như `example.org/research`), và chạy vòng lặp
  `connectAdapter` → `nextTurn` → `heartbeat` → `finishTurn` →
  `disconnectAdapter` trên `OmnitronStudio`, phục vụ các công cụ có phạm vi theo lượt thông qua
  `openStudioMcp` → `OmnitronStudio.teamTool`.

## Trải nghiệm Agent Studio {#try-agent-studio}

1. Mở **Không gian làm việc → Agent Studio** với tư cách người vận hành hoặc quản trị viên. Chọn Codex hoặc Antigravity. Trong mục **Chi tiết kết nối**, sao chép lệnh kết nối và chạy lệnh đó trên máy chủ daemon với tư cách người dùng hệ điều hành sở hữu gói thuê bao. Giữ tiến trình đó tiếp tục chạy.
2. Chọn **Lên kế hoạch dự án** trong không gian làm việc hệ thống. Mô tả công việc và một kết quả bạn có thể quan sát được. Ví dụ: “Ghi lại kết quả của một lần kiểm tra cục bộ để tôi có thể kiểm tra vào ngày mai.” Chuyên viên phân tích sẽ hỏi thêm các chi tiết còn thiếu chẳng hạn như liệu việc kiểm tra chạy theo yêu cầu hay cần một dịch vụ thường trú.
3. Mở **Xem xét mẫu khởi tạo dự án** khi đề xuất đã sẵn sàng. Biểu mẫu hiển thị đích không gian làm việc, các phụ thuộc chính xác, các lệnh, tác động và tệp nguồn. Bạn có thể thay đổi bất kỳ lựa chọn nào. Máy chủ sẽ tạo ra một bản xem xét mới khi kế hoạch thay đổi.
4. Quản trị viên có thể chọn **Tạo dự án** để ghi và đăng ký các tệp đã xem xét. Tệp README được tạo ra cung cấp các lệnh cài đặt và chạy lần đầu. Biểu mẫu tương tự cũng có sẵn trực tiếp trong **Dự án**.

Đối với một dự án đã đăng ký sẵn, hãy chọn không gian làm việc của dự án đó và mở một cuộc hội thoại tại đó. Trình kết nối tự động phát hiện các mô hình từ CLI nhà cung cấp đã cài đặt. Chọn một mô hình một cách tường minh, hoặc cung cấp một chính sách đủ tiêu chuẩn để định tuyến tự động theo tác vụ và ngân sách. Mỗi lượt hoàn thành sẽ ghi lại số lượng token mà nhà cung cấp báo cáo. Một thư mục làm việc tạm thời riêng tư tách biệt cuộc hội thoại khỏi các tệp dự án. **Đính kèm văn bản** thêm đoạn văn bản đã chọn vào prompt có thể chỉnh sửa. Nhà cung cấp nhận đoạn văn bản được gửi thông qua tài khoản của người đăng ký thuê bao.

[Chọn Xec, Kysera và một dịch vụ](./projects.md#choose-a-project) giải thích chính xác những gì mỗi mẫu khởi tạo chạy.

## Gửi luồng sang bộ điều khiển khác để xem xét {#peer-flow-review}

Omnitron 0.4.15 bao gồm quy trình làm việc này. Cả hai bộ điều khiển đều phải lưu trữ **Luồng**, và bộ điều khiển gửi phải đã đăng ký bên nhận và phê duyệt khóa máy chủ SSH của bên đó.

Quá trình truyền tải chấp nhận các đồ thị đã lưu có kích thước tối đa 64 KiB chứa các nút **Đầu vào thủ công** và **Thông báo cục bộ**. Quá trình này chia sẻ tên luồng, các nút, nội dung thông báo và các kết nối. Tin nhắn Studio, bộ nhớ và thông tin xác thực nhà cung cấp vẫn ở lại trên bộ điều khiển gốc. Đối với một đề xuất Studio riêng tư, hãy sử dụng **Gửi để quản trị viên xem xét** trước để quản trị viên cục bộ có thể mở phiên bản đã lưu.

1. **Quản trị viên gửi.** Mở luồng đã lưu trong dự án của luồng đó và chọn **Chia sẻ với bộ điều khiển**. Chọn nút nhận, xem xét đồ thị, sau đó chọn **Chuẩn bị đề nghị công khai**. Cung cấp đề nghị công khai cho quản trị viên nhận qua kênh liên lạc đã thiết lập của bạn.
2. **Quản trị viên nhận.** Mở **Luồng** trong dự án có cùng tên và chọn cùng stack nếu bên nguồn có sử dụng. Chọn **Nhận luồng**, dán đề nghị vào và xác minh ID truyền tải, thông tin đăng ký nguồn và mã băm (digest) đồ thị với bên gửi. Chọn **Cấp lời mời** và gửi lại lời mời công khai. Lời mời có hiệu lực trong mười phút và có thể được rút lại bằng **Thu hồi lời mời** cho đến khi bản nháp được gửi đến.
3. **Quản trị viên gửi.** Dán lời mời, xác minh thông tin đăng ký bên nhận và chọn **Gửi đồ thị đã xem xét**. Bên gửi xác minh bản cài đặt cấp lời mời trên kết nối Netron đã xác thực trước khi gửi đồ thị được mã hóa. Mỗi bên tự kiểm tra thông tin đăng ký dự án của mình.
4. **Quản trị viên nhận.** Sử dụng đề nghị ban đầu với **Kiểm tra truyền đến**, sau đó **Mở bản nháp đã nhận**. Bên đích ghi lại một bản nháp chưa kích hoạt cùng biên nhận của nó. Xem trước đồ thị và phê duyệt kích hoạt riêng trong một phiên cục bộ. Giờ đây, mỗi bộ điều khiển có thể chỉnh sửa và vận hành bản sao của riêng mình một cách độc lập.

Nếu phản hồi bị mất, hãy mở lại luồng đã lưu ban đầu, chọn cùng một nút, dán lời mời ban đầu và chọn **Kiểm tra biên nhận**. Sau khi được chấp nhận, một lần truyền tải sẽ trả về ID và phiên bản bản nháp đích đầu tiên xuyên suốt các lần khởi động lại, khi lời mời hết hạn và các lần chỉnh sửa sau đó. Nếu việc chuyển giao vẫn chưa được xác nhận, hãy giữ lại lời mời ban đầu cho lần kiểm tra tiếp theo. Một lời mời chưa sử dụng đã bị thu hồi hoặc hết hạn sẽ yêu cầu một đề nghị mới.

## Các quy trình làm việc và giới hạn hiện tại {#the-everyday-experience}

| Quy trình làm việc | Khả dụng trong 0.4.15 | Phần vẫn cần triển khai |
| --- | --- | --- |
| Bắt đầu một dự án | Thảo luận yêu cầu, kiểm tra các tệp và phụ thuộc của mẫu khởi tạo, và phê duyệt tạo mới trong Dự án | Tác nhân chỉnh sửa trong một bản checkout cô lập với bước nghiệm thu độc lập |
| Thay đổi một dự án hiện có | Mở phòng Studio của dự án, đính kèm văn bản đã chọn, chỉ định người xem xét và ghi lại kết quả | Áp dụng bản vá do tác nhân đề xuất vào cây làm việc |
| Tự động hóa một thao tác | Vẽ đồ thị, xem trước mẫu, xem xét phiên bản và theo dõi biên nhận gửi | Chỉnh sửa và kích hoạt đồ thị của bộ điều khiển khác từ cùng trình chỉnh sửa |
| Quan sát một mesh | Chọn một nút và điểm gắn đã đăng ký, quan sát dung lượng trống và kiểm tra các khoảng trống sau khi kết nối lại | Phát lại các mẫu chưa từng được bộ điều khiển giám sát nhận được |
| Làm việc từ điện thoại | Sử dụng Console tương thích đa màn hình để theo dõi nhiệm vụ và xem xét đề xuất | Ứng dụng di động gốc và các thao tác thiết bị có sự đồng thuận |

## Nền tảng hiện có và phần việc còn lại {#implementation-baseline}

Được rà soát đối chiếu với [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
và [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
vào ngày 16 tháng 11 năm 2026. Bảng dưới đây mô tả phần triển khai tại thời điểm lịch sử đó. Các phần hướng dẫn phía trên mô tả những tính năng được phát hành sau đó gồm phòng làm việc nhóm (team rooms), MCP theo lượt (turn-scoped MCP) và hộp thư luồng bền vững (persistent flow inbox).

| Phần triển khai hiện có | Tái sử dụng | Khoảng trống trước khi có thể phát hành thiết kế này |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) và Xec Pipeline | Kiểm tra hợp lệ đồ thị, thực thi, hủy, kiểm tra phiên bản sửa đổi và bản ghi lần chạy | Chỉ kích hoạt thủ công; khởi động lại sẽ đánh dấu công việc chưa hoàn thành là bị gián đoạn; chưa phải là engine workflow bền vững cho tác vụ tùy ý |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Truyền dữ liệu, sắp xếp thứ tự phụ thuộc và các phạm vi lệnh sở hữu | Trạng thái tác vụ được giữ trong bộ nhớ; các callback JavaScript không tự động phát lại (replay) được |
| Các thao tác phát hành và sao lưu của Omnitron | Kế hoạch theo phạm vi, danh tính artifact, nhật ký thao tác được chọn và đối soát | Chưa có hợp đồng chính xác một lần (exactly-once) tổng quát cho các hiệu ứng ngoài tùy ý |
| Netron, Titan và Access | Các thành phần nguyên thủy về giao tiếp, vòng đời, chủ thể (principal) và chính sách | Ủy quyền agent theo phạm vi lần chạy và thực thi kiểm soát tại mọi ranh giới công cụ |
| [MCP bridge](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Các công cụ vận hành cục bộ hiện có | Vòng đời giao thức, kiểm tra hợp lệ, hủy và xử lý đồng thời có giới hạn cần được kiểm định trước khi dùng làm broker hạn chế cho agent |
| Prism và Lumen | Giao diện dùng chung, tài liệu tương tác, tìm kiếm cục bộ và xuất bản tĩnh | Trình kết xuất di động gốc (native mobile) và công cụ soạn thảo trực quan cho các thao tác workflow bổ sung |

Tại phiên bản sửa đổi đó, MCP bridge công bố một giao thức và phiên bản cũ cố định, tự gửi
thông báo khởi tạo và bỏ qua các thông báo hủy.
Quyền truy cập của người vận hành cục bộ hiện có không được phép biểu diễn như một danh tính
agent trong sandbox. Tài liệu [thiết kế bảo mật agent](./agents.md) vẫn là nguồn quy chuẩn cho
ủy quyền và cô lập; tài liệu này bổ sung ngữ nghĩa về khởi tạo, liên kết (federation) và workflow
mà không định nghĩa một hệ thống phân quyền thứ hai.

## Tham chiếu điều phối và tự động hóa {#reference-systems}

| Tài liệu tham chiếu | Gợi ý thiết kế hữu ích | Quyết định của Omnitron |
| --- | --- | --- |
| [Kiến trúc T3 Code](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | Workspace do máy chủ sở hữu, trạng thái client dùng chung, ý định giao dịch và xử lý hiệu ứng | Giữ các ranh giới này; sử dụng Netron/Titan và mô hình thao tác hiện có |
| [T3 connection runtime](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | Một vòng đời kết nối cho mỗi môi trường; tách biệt trạng thái truyền tải khỏi độ mới của dữ liệu | Đặt cơ chế đồng bộ dùng chung ở tầng client của Netron, không đặt trong từng view riêng lẻ |
| [Impeccable](https://impeccable.style/docs/) | Ngữ cảnh sản phẩm, ngữ cảnh hệ thống thiết kế, đánh giá có trọng tâm và các kiểm tra thiết kế tất định | Hướng dẫn chất lượng tích hợp theo phiên bản kèm các kiểm tra độc lập; phần đánh giá chủ quan vẫn được gắn nhãn nhận định |
| [Claude Code teams](https://code.claude.com/docs/en/agent-teams) | Một trưởng nhóm, các thành viên được đặt tên, một danh sách tác vụ và tin nhắn định danh người nhận | Mỗi thành viên trong phòng có thể dùng một adapter cục bộ và hội thoại nhà cung cấp khác nhau |
| [OpenAI agent orchestration](https://openai.github.io/openai-agents-python/multi_agent/) | Người quản lý có thể giữ trách nhiệm trong khi các chuyên gia làm việc | Gom kết quả của một nhóm giao việc thành một bước theo dõi tiếp theo cho cùng trưởng nhóm |
| [AutoGen selector teams](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) và [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Chọn vai trò và kết thúc tường minh | Gắn quyền tham gia vào danh mục đã xác minh và giới hạn công việc con theo từng yêu cầu của người vận hành |
| [Các khái niệm Node-RED](https://nodered.org/docs/user-guide/concepts) | Luồng hướng thông điệp, luồng con tái sử dụng được và cách kết hợp dễ hiểu | Các cổng định kiểu (typed ports) cùng chính sách lưu trữ bền vững, áp suất ngược (backpressure) và hiệu ứng tường minh |
| [Chế độ hàng đợi n8n](https://docs.n8n.io/hosting/scaling/queue-mode/) | Tách biệt đầu vào, công việc trong hàng đợi và các worker | Hàng đợi dự án có giới hạn và tiếp nhận (admission) tường minh; phần thực thi vẫn nằm ở Xec |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Các bước agent tường minh, trạng thái luồng và quyết định của con người | Các bước agent dùng chung hợp đồng tác vụ và trình xác minh như mọi điểm đầu vào khác |
| [Thực thi Temporal](https://docs.temporal.io/workflow-execution) và [hành động Restate](https://docs.restate.dev/foundations/actions) | Chuyển đổi trạng thái bền vững và ghi nhận kết quả bên ngoài | Áp dụng ngữ nghĩa bền vững tường minh mà không âm thầm thêm một dịch vụ thực thi khác |

T3 Code có các [ứng dụng di động Expo/React Native thực thụ](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)
và một [ứng dụng desktop Electron](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json).
Phần [phân tích sản phẩm](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
và [ranh giới hệ thống tệp tài khoản máy chủ](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
của nó không phải là mặc định được đề xuất ở đây. Workspace agent của Omnitron phải được cô lập
khỏi tài khoản controller và các dự án khác. Thiết kế này không yêu cầu bất kỳ
dịch vụ phân tích nào của bên cung cấp.

Đây là các nghiên cứu tham khảo, không phải các phụ thuộc được chọn để sao chép. T3 Code sử dụng
[giấy phép MIT](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE).
[Giấy phép Apache-2.0](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE) của Impeccable
và các thông báo đi kèm áp dụng cho phần tài liệu/mã nguồn được tái sử dụng. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
và [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) có
ranh giới cấp phép khác nhau theo từng thành phần. Mọi việc tái sử dụng mã nguồn đều cần
rà soát giấy phép theo từng tệp cụ thể và giữ nguyên các thông báo bản quyền.

## Một đường thực thi thống nhất {#one-execution-path}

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
| Netron | Truyền tải định kiểu, các yêu cầu đã xác thực, đăng ký theo dõi (subscriptions) và áp suất ngược; các giao thức ngoài được chuyển đổi ở tầng biên |
| Titan và Access | Vòng đời dịch vụ, lan truyền chủ thể (principal) và đánh giá chính sách dùng chung |
| Xec Core/Ops | Phạm vi thực thi, hủy, đích thực thi (targets), kiểm tra hợp lệ đồ thị và các thành phần thực thi workflow tái sử dụng được |
| Omnitron | Dự án, bố trí tài nguyên (placement), tiếp nhận tác vụ, điều phối bền vững, biên nhận thao tác và đối soát đặc thù theo miền |
| Prism | Các điều khiển bàn làm việc nhất quán, chỉnh sửa đồ thị, giao diện rà soát, khả năng truy cập (accessibility) và design tokens dùng chung |
| Lumen | Tài liệu theo phiên bản cho con người và agent, ví dụ và hướng dẫn kỹ thuật |
| Kysera/Titan Database | Các repository có giao dịch và tiến hóa lược đồ (schema evolution); không có tầng lưu trữ bền vững thứ hai mang tính chắp vá |

Giữ các thao tác đồ thị tất định và ngữ nghĩa tác vụ khả chuyển trong Xec.
Omnitron cung cấp tầng lưu trữ bền vững cùng các adapter chủ thể và tài nguyên cho engine đó.
Không triển khai một bộ lập lịch thử lại riêng cho canvas, một bộ khác cho agent và
một bộ thứ ba cho CLI. Không diễn giải một script Xec tùy ý như một workflow có thể phát lại
an toàn: nó là một hoạt động tường minh với các hiệu ứng được khai báo.

## Tác vụ, lần chạy, lượt thử và hiệu ứng {#task-run-attempt-and-effect}

Một **task** (tác vụ) sở hữu kết quả mong muốn và hợp đồng nghiệm thu. Một **run** (lần chạy) chốt cố định một
kế hoạch, ảnh chụp mã nguồn, chính sách và ngân sách. Một **attempt** (lượt thử) là một lần thực thi của một
bước. Một **effect** (hiệu ứng) định danh một thay đổi bên ngoài có chủ đích xuyên suốt các lần thử lại.
Một hội thoại nhà cung cấp được gắn với một lần chạy; nó không phải là trạng thái lần chạy
có thẩm quyền.

Lưu trữ bền vững việc khử trùng lặp lệnh, kiểm tra phiên bản sửa đổi kỳ vọng, chuyển đổi trạng thái và
ý định outbox trong cùng một giao dịch. Một worker nhận xử lý một mục outbox dưới một hợp đồng thuê (lease)
và thế hệ rào chắn (fencing generation). Một lệnh trùng lặp có cùng phạm vi tác nhân và
bản tóm tắt tải trọng (payload digest) sẽ trả về biên nhận gốc; cùng ID nhưng tải trọng
khác sẽ bị từ chối. Tuyệt đối không thực hiện I/O bên ngoài bên trong giao dịch đó.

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

Yêu cầu hủy không đồng nghĩa với đã hủy xong. Bù trừ (compensation) là một thao tác mới,
được ủy quyền với kết quả riêng; nó không xóa lịch sử ban đầu.
Khôi phục mã nguồn không hoàn tác một email, một khoản thanh toán hay một lượt di trú
cơ sở dữ liệu. Quá trình khôi phục phải kiểm tra biên nhận của bên nhận trước khi thử lại
một hiệu ứng chưa được xác nhận. Khi không có hỗ trợ tính lũy đẳng (idempotency) hoặc đối soát, hãy dừng lại để chờ
quyết định thay vì hứa hẹn thực thi chính xác một lần.

## Bản ghi bền vững và ranh giới giao thức {#durable-records}

Dưới đây là các bản ghi ngữ nghĩa được đề xuất, chưa phải các kiểu SDK được export ở thời điểm hiện tại. Định nghĩa
lược đồ runtime một lần rồi suy xuất các TypeScript DTO, biểu mẫu CLI, biểu mẫu Console và
các adapter giao thức ngoài từ đó.

| Bản ghi | Danh tính và các ràng buộc bắt buộc |
| --- | --- |
| Hợp đồng tác vụ (Task contract) | Task ID, chủ thể chịu trách nhiệm, phiên bản sửa đổi yêu cầu, phiên bản sửa đổi nghiệm thu, workspace và chính sách dữ liệu |
| Kế hoạch chạy (Run plan) | Run ID, phiên bản sửa đổi tác vụ, bản tóm tắt mã nguồn/artifact, các bước định kiểu, đích thực thi, phiên bản sửa đổi chính sách và phần ngân sách đặt trước |
| Cấp quyền (Grant) | Bên cấp, chủ thể, đối tượng tiếp nhận, ủy quyền cha, các thao tác/tài nguyên được phép, thời hạn và thế hệ thu hồi |
| Quyết định (Decision) | Bản tóm tắt kế hoạch, tác nhân, quyết định, thời hạn, nonce dùng một lần và yêu cầu phân tách nhiệm vụ |
| Ý định hiệu ứng (Effect intent) | Các ID lần chạy/bước/lượt thử, effect ID ổn định, bên nhận, bản tóm tắt đầu vào và lớp phát lại |
| Biên nhận (Receipt) | Effect ID, danh tính bên nhận, thế hệ thẩm quyền, kết quả quan sát được và các tham chiếu bằng chứng |
| Sự kiện (Event) | Stream ID, số thứ tự có trật tự, phiên bản lược đồ, các ID nhân quả/tương quan và tham chiếu tải trọng có giới hạn |
| Bằng chứng (Evidence) | Criterion ID, danh tính/phiên bản trình xác minh, bản tóm tắt artifact/môi trường, kết quả, mức độ đầy đủ và các tham chiếu artifact được lưu giữ |

Một biên nhận không thể chứng minh nhiều hơn những gì bên nhận đã quan sát được. Sử dụng các kết quả tách biệt
cho đã tiếp nhận (accepted), đã bắt đầu (started), thành công (succeeded), thất bại (failed), đã hủy (cancelled) và chưa xác nhận (unconfirmed). Không bao giờ
gộp tình huống quá thời gian chờ hoặc mất phản hồi thành thất bại không có hiệu ứng. Số nguyên tuần tự hóa,
đơn vị thời gian và các trường vắng mặt/chưa rõ đều có lược đồ tường minh. Bảo toàn lỗi có cấu trúc
và dữ liệu chẩn đoán có giới hạn mà không gửi bí mật (secrets) về phía client.

Giao thức ban đầu cần có các thao tác inspect, validate, prepare, admit, observe, cancel,
reconcile và compensate. Các phương thức chỉ đọc không khởi động công việc.
Prepare trả về chính xác các hiệu ứng và các yêu cầu chưa được giải quyết. Admit so sánh
bản tóm tắt đã rà soát với các phiên bản sửa đổi liên quan hiện tại một cách nguyên tử. Reconcile
truy vấn thao tác hiện có; nó không âm thầm tạo ra một lần chạy khác.

Lưu trữ bền vững trạng thái tác vụ/lần chạy, các quyết định, biên nhận lệnh và các hiệu ứng đang chờ thông qua
tầng trừu tượng cơ sở dữ liệu hiện có. Hợp đồng thuê tài nguyên (resource leases) và các ràng buộc duy nhất
bảo vệ quá trình tiếp nhận đồng thời. Tách nhật ký lớn, phương tiện và artifact ra khỏi các hàng trạng thái
nóng; lưu các tham chiếu được kiểm soát kèm siêu dữ liệu lưu giữ và truy cập.
Việc đặt trước ngân sách mang tính giao dịch xuyên suốt cây tác vụ và được hoàn trả khi
hoàn tất có xác nhận, không dựa trên ước lượng của agent. Dự trữ năng lực cho khôi phục
và chẩn đoán để các worker quá tải không thể tự chặn thao tác hủy chính mình.

Các đăng ký theo dõi tiếp tục từ một số thứ tự theo từng luồng và có bộ đệm giới hạn.
Khi lịch sử đã được nén gọn, trả về một ranh giới ảnh chụp (snapshot boundary) tường minh; client
không được phép gộp một phần phát lại chưa đầy đủ vào một bản chiếu (projection) mới hơn. Sao lưu cơ sở dữ liệu,
khôi phục và nén lịch sử phải bảo toàn các cấp quyền đang hoạt động, các hiệu ứng chưa giải quyết
và dữ liệu khử trùng lặp lệnh trong suốt khoảng thời gian lưu giữ đã công bố.

## Chương trình trực quan và mã nguồn là cùng một tạo tác {#visual-programs-and-source}

Sử dụng một biểu diễn trung gian có phiên bản và được xác thực theo lược đồ cho tập con quy trình làm việc di động. Nó chứa các ID nút ổn định, cổng đầu vào/đầu ra định kiểu, cạnh phụ thuộc, lớp hiệu ứng, tham chiếu đích, thời gian chờ (timeout), chính sách thử lại và bù trừ, phiên bản tạo tác và yêu cầu tài nguyên giới hạn. Tọa độ canvas là siêu dữ liệu trình bày, không phải ngữ nghĩa thực thi.

Khai báo TypeScript được sinh ra từ tập con này và trình chỉnh sửa trực quan phải chuyển đổi qua lại (round-trip) qua cùng một biểu diễn mà không làm mất ngữ nghĩa. Mã TypeScript tùy ý vẫn là một hoạt động mã được ghim với đầu vào và đầu ra tường minh; nó không bị dịch ngược âm thầm thành một đồ thị có thể chỉnh sửa. Các cấu trúc không được hỗ trợ phải được hiển thị đúng như vậy, tuyệt đối không xấp xỉ.

Các nút ban đầu gồm: đầu vào, biến đổi định kiểu, rẽ nhánh, ánh xạ song song giới hạn, tác vụ Xec, thao tác Netron, tác vụ agent, xác minh, quyết định của con người, bộ định thời và đầu ra. Vòng lặp yêu cầu ngân sách số lần lặp hoặc thời gian. Ngữ nghĩa hợp nhất (join) phân biệt kết quả tất cả, thành công đầu tiên và đủ số lượng (quorum). Các cạnh lỗi và hủy bỏ phải tường minh. Bí mật sử dụng tham chiếu do máy chủ phân giải, tuyệt đối không dùng trường văn bản trên canvas.

Một bản sửa đổi luồng là bất biến sau khi được tiếp nhận. Việc chỉnh sửa sẽ tạo một bản sửa đổi mới. Các lượt chạy đang hoạt động giữ nguyên định nghĩa đã ghim của chúng. Nâng cấp hoặc di chuyển một lượt chạy đang chờ là một thao tác được xem xét với các kiểm tra tương thích lược đồ trạng thái. Các trình kích hoạt cron, webhook và sự kiện trong tương lai yêu cầu con trỏ bền vững, khử trùng lặp, chính sách xử lý bỏ lỡ kích hoạt, hành vi múi giờ/DST và xử lý quá tải trước khi phát hành.

Trình chỉnh sửa cung cấp danh sách bước có thể truy cập bằng bàn phím tương đương với canvas, lỗi kết nối định kiểu, hoàn tác/làm lại, diff dễ đọc và bằng chứng theo từng bước. Các đồ thị lớn tải chi tiết theo yêu cầu. Thiết bị di động ban đầu kiểm tra và điều khiển các lượt chạy; màn hình nhỏ không bị ép tái tạo lại canvas của máy tính để bàn.

Tài liệu [thiết kế runtime tự động hóa](./workflow-runtime.md) quy định ngữ nghĩa dữ liệu và điều khiển, hợp đồng trình kết nối, lập lịch, gỡ lỗi và các kịch bản nghiệm thu so sánh cho biểu diễn dùng chung này.

## Liên kết agent tuân theo thẩm quyền con người {#agent-federation}

Mỗi tác vụ đều có một con người chịu trách nhiệm hoặc một chủ thể dịch vụ (service principal) được quản trị tường minh. Một agent chỉ có thể tạo tác vụ con trong phạm vi quyền cấp có thể ủy quyền. Tác vụ con nhận phần giao của thẩm quyền tác vụ cha hiện tại, chính sách dự án, đích đến được phép, phạm vi chạy, thời hạn hết hiệu lực và ngân sách còn lại. Việc ủy quyền không thể tăng quyền hạn, đặt lại ngân sách hoặc che giấu nguồn gốc.

Mỗi miền tin cậy tự xác thực việc tiếp nhận của mình. Các thông điệp có chữ ký ràng buộc người gửi, người nhận, ID tác vụ/lượt chạy, hàm băm nội dung tải, nonce và thời hạn hết hiệu lực. Quảng bá năng lực của một nút từ xa mô tả khả năng tương thích; đó không phải là quyền cấp truy cập. Các nút đã đăng ký ghim danh tính và duy trì bảo vệ chống phát lại. Hành vi thu hồi quyền và phân mảnh mạng phải tường minh: các thay đổi mới yêu cầu thẩm quyền hiện hành hợp lệ; các hiệu ứng đã được tiếp nhận yêu cầu khoanh vùng có giới hạn.

Tính đồng thời được áp dụng theo từng không gian làm việc, stack hoặc tài nguyên bị ảnh hưởng khác. Các dự án độc lập tiến triển đồng thời. Hai agent không thể đồng thời nâng cấp các bản sửa đổi xung đột của cùng một dự án. Sắp xếp thứ tự khóa nhất quán và sử dụng compare-and-set khi commit; tình trạng tranh chấp hàng đợi phải hiển thị rõ ràng. Một dự án bị treo không được phép giữ khóa phát hành trên toàn hệ thống.

MCP cung cấp các công cụ, [ACP](https://agentclientprotocol.com/get-started/introduction) điều hợp các agent lập trình, và [A2A](https://a2a-protocol.org/latest/specification/) có thể cung cấp khả năng tương tác tác vụ bên ngoài. Chúng kết thúc tại một bộ điều hợp nhận biết chính sách. Giao tiếp nội bộ vẫn là Netron. Token nhà cung cấp, phiên truyền tải và năng lực Omnitron là các thông tin xác thực tách biệt; không loại nào được truyền xuyên qua để thay thế cho loại khác.

## Quyền riêng tư thuộc về từng cạnh kết nối {#privacy-on-each-edge}

Mã nguồn, nhật ký, ảnh chụp màn hình, ngữ cảnh mô hình và các tạo tác được sinh ra đều mang thông tin chủ sở hữu, phân loại và các đích đến được phép. Chính sách tương tự áp dụng cho các cuộc gọi mô hình, ủy quyền agent, tải lên tạo tác, bản xem trước và xuất dữ liệu hỗ trợ. Các bản tóm tắt dẫn xuất giữ nguyên các hạn chế của nguồn trừ khi một thao tác biên tập ẩn thông tin/giải mật được ủy quyền thiết lập một dạng được phép mới.

Các mô hình cục bộ và suy luận lưu trữ riêng tư là những mục tiêu hạng nhất. Mô hình đám mây là một lựa chọn xuất dữ liệu ra ngoài có chủ đích, hiển thị rõ nhà cung cấp, điểm cuối và phạm vi nội dung. Lỗi của một mô hình cục bộ tuyệt đối không âm thầm xuất tác vụ của nó sang nhà cung cấp đám mây. Đầu ra của mô hình là không đáng tin cậy ngay cả khi suy luận chạy cục bộ.

Các worker của agent nhận một không gian làm việc có phạm vi giới hạn và các công cụ qua môi giới, chứ không phải Unix socket của daemon, Docker socket, thư mục gốc của máy chủ hay kho lưu trữ thông tin xác thực kế thừa. Quyền truy cập shell không giới hạn dưới tài khoản bộ điều khiển sẽ vô hiệu hóa các quyền dự án logic. Từ chối gắn kết máy chủ và kết nối ra ngoài không khai báo trong môi trường worker thực tế; kiểm thử các đường dẫn thoát qua symlink, tiến trình con và mạng. Hỗ trợ cô lập của hệ điều hành và container phải được báo cáo theo từng nền tảng.

## Web, máy tính để bàn và di động {#clients-and-devices}

Chia sẻ chung lược đồ giao thức, đồng bộ hóa, trạng thái miền chuẩn hóa, ID lệnh và ngữ nghĩa lỗi. Cung cấp cho mỗi môi trường một chủ sở hữu kết nối duy nhất với số lần thử lại giới hạn và khả năng khôi phục qua phát lại/ảnh chụp nhanh. Máy khách hiển thị riêng biệt tình trạng kết nối và độ mới của dữ liệu. Việc chuyển đổi môi trường tuyệt đối không âm thầm quay về một nút khác.

Web và máy tính để bàn sử dụng Prism/MUI. Trình kết xuất di động gốc phải chia sẻ các token và hợp đồng tương tác của Prism trong khi sử dụng các điều khiển gốc của nền tảng; các thành phần DOM của MUI không phải là thành phần React Native. Tách phần hành vi dùng chung trước khi tạo trình kết xuất riêng biệt. Đánh giá vỏ ứng dụng máy tính để bàn dựa trên các yêu cầu đo lường được về khởi động, bộ nhớ, cập nhật và sandbox thay vì lựa chọn theo thương hiệu.

Các lượt chạy phía máy chủ vẫn tiếp tục tồn tại khi máy khách đóng hoặc chuyển sang chế độ ngủ. Máy khách ngoại tuyến có thể đọc trạng thái lưu đệm có gắn nhãn và chỉnh sửa bản nháp. Các lệnh mang tính phá hủy không được âm thầm xếp hàng để thực thi sau. Việc phê duyệt từ điện thoại sẽ xác thực lại chính xác hàm băm kế hoạch, bản sửa đổi đích, thẩm quyền người gọi và thời hạn hết hiệu lực tại máy chủ.

Thông báo chỉ chứa một tham chiếu sự kiện mờ, không chứa mã nguồn hay bí mật. Thông báo đẩy gốc qua APNs/FCM kéo theo dịch vụ nền tảng và nguy cơ lộ siêu dữ liệu; hãy đặt tính năng này là tùy chọn và mô tả rõ ranh giới đó. Các triển khai riêng tư có thể sử dụng đăng ký tiền cảnh hoặc một tuyến thông báo riêng tư được cấu hình tường minh.

**Quản lý thiết bị di động** khác biệt với **sử dụng máy khách di động**. Việc đăng ký thiết bị và bản kê khai năng lực thiết bị xác định các thao tác được phép. Tôn trọng quyền hệ điều hành và sự đồng ý của người dùng; các API của iOS, Android, máy tính để bàn và thiết bị được quản lý không cung cấp mức độ kiểm soát giống hệt nhau. Các thao tác thiết bị không được hỗ trợ sẽ vẫn ở trạng thái không khả dụng.

## Tăng tốc thông qua tái sử dụng bằng chứng {#speed-through-evidence-reuse}

Bằng chứng đánh giá chất lượng chỉ có thể tái sử dụng cho chính xác tạo tác, bao đóng phụ thuộc, phiên bản trình xác minh và môi trường thực thi liên quan mà nó đã kiểm thử. Lưu trữ các danh tính đó cùng với kết quả và chỉ vô hiệu hóa đồ thị con phụ thuộc bị ảnh hưởng. Cây làm việc có thể thay đổi tuyệt đối không thể thay thế cho một tạo tác đã niêm phong. Các kiểm tra về thẩm quyền đích hiện tại, bản phát hành được chọn và các hiệu ứng không thể đảo ngược vẫn phải được thực hiện mới tại thời điểm tiếp nhận.

Biên dịch một lần; truyền tải các tạo tác định địa chỉ theo nội dung; tái sử dụng các bao đóng đã cài đặt được xác minh; tránh quét lặp lại và sao chép phần phụ thuộc dư thừa. Lập kế hoạch sao lưu theo sự thay đổi dữ liệu thực tế và điểm khôi phục yêu cầu. Giữ nguyên chính sách về độ mới và tính nhất quán của bản sao lưu; không tắt sao lưu để đạt mục tiêu độ trễ. Chuẩn bị sẵn ứng viên trước bất kỳ gián đoạn dịch vụ nào.

Hồ sơ đo hiệu năng đề xuất: một bộ điều khiển cục bộ, mười dự án độc lập, 100 lượt chạy đang chờ, mười worker đang hoạt động, 10.000 bản ghi thao tác được lưu giữ, SSD cục bộ và các đường dẫn LAN/WAN được đo riêng biệt. Đây là các mục tiêu ban đầu, không phải tuyên bố hiện tại:

| Phép đo | Mục tiêu nghiệm thu |
| --- | --- |
| `--help` / `--version` được lưu đệm cục bộ | p95 dưới 100 ms; không quét bộ điều khiển hoặc cây gói |
| Tiếp nhận một thao tác cục bộ đã chuẩn bị sẵn | p95 dưới 250 ms, không tính đầu vào bắt buộc tường minh từ con người |
| Phản hồi UI với đầu vào cục bộ | p95 dưới 100 ms; xử lý luồng không được chặn tương tác |
| Kết nối lại và thiết lập độ mới trên LAN | p95 dưới 2 s với kích thước ảnh chụp nhanh có giới hạn |
| Can thiệp giữa các dự án độc lập | Một lượt chạy bị chặn không gây tuần tự hóa toàn cục cho việc tiếp nhận không liên quan |
| Bản phát hành nhỏ đủ điều kiện, từ ứng viên đã cài đặt đến nghiệm thu nút | Mục tiêu 1–5 phút, với thời gian sao lưu, truyền tải và khởi động lại tách biệt |

Báo cáo các phép đo nguội và nóng, kích thước tải trọng, phần cứng, lỗi và thời gian chờ. Không loại trừ các lượt chạy không thành công hoặc chuyển công việc tiên quyết ra ngoài đường dẫn tính giờ để tạo ra sự cải thiện giả tạo.

## Quy tắc lỗi và khả năng tương thích {#failure-and-compatibility}

| Tình huống | Hành vi bắt buộc |
| --- | --- |
| Worker biến mất trước khi nhận việc | Một worker đủ điều kiện khác có thể nhận ý định không thay đổi đó |
| Worker biến mất sau khi điều phối | Cô lập hợp đồng thuê (lease) của nó; đối soát ID hiệu ứng ổn định trước khi điều phối lại |
| Bộ điều khiển không thể commit việc tiếp nhận | Không hiệu ứng nào được phép bắt đầu từ yêu cầu chưa commit đó |
| Cơ sở dữ liệu không khả dụng trong quá trình xử lý | Không tiếp nhận các thay đổi mới; giữ lại các kết quả đã quan sát được để đối soát mà không tự tạo trạng thái thành công |
| Một nút bị phân mảnh mạng | Giới hạn công việc đã được tiếp nhận; không chuyển cùng một hiệu ứng không lũy đẳng sang nút khác khi chưa cô lập bên nhận ban đầu |
| Máy khách hoặc mô hình ngắt kết nối | Công việc do máy chủ sở hữu và ngân sách của nó tiếp tục theo chính sách; kết nối lại đường truyền không tạo tác vụ mới |
| Hai bản sửa đổi cạnh tranh cho một không gian làm việc | Compare-and-set một bản sửa đổi; bản còn lại nhận lỗi xung đột kèm yêu cầu xem xét mới |
| Runtime hoặc lược đồ thay đổi | Kiểm tra các hợp đồng được hỗ trợ và các bản di chuyển trước khi kích hoạt; giữ lại các tạo tác khôi phục tương thích |
| Oracle thay đổi trong quá trình chạy | Giữ nguyên tiêu chí lượt chạy đã ghim; chính sách nghiệm thu mới đòi hỏi một đánh giá mới tường minh |
| Không thể tiếp tục một callback một cách an toàn | Đánh dấu hiệu ứng của nó là chưa xác nhận hoặc bị gián đoạn và sử dụng cơ chế đối soát đã khai báo; không phát lại mã tùy ý |

Các cổng kiểm thử chèn lỗi phải bao phủ mọi ranh giới giữa ý định bền vững, điều phối, hiệu ứng bên ngoài và commit biên nhận. Chạy chúng trên bên nhận và worker thực tế, bao gồm các phản hồi bị trễ/đảo thứ tự và các thông điệp trùng lặp. Các bài kiểm thử cô lập liên dự án, hủy bỏ, thu hồi quyền và ngân sách cũng phải chạy dưới điều kiện đồng thời. Kết quả chỉ đạt với mock là không đủ.

## Thứ tự triển khai và cổng phát hành {#implementation-order}

1. **Nền tảng thao tác dùng chung:** đánh giá chất lượng vòng đời MCP và danh tính hạn chế, tập trung hóa lược đồ và biên nhận, bổ sung đối soát hiệu ứng bền vững và lập lịch theo phạm vi. Các bài kiểm thử chèn lỗi phải đi trước quyền ghi của agent.
2. **Studio dự án:** kiểm tra dự án hiện có và một mẫu dự án mới; bộ điều hợp mô hình cục bộ/riêng tư; chỉnh sửa cô lập, xem trước và nghiệm thu độc lập. Sử dụng [bộ công cụ kiểm chứng](./agent-harness.md) làm hợp đồng thực thi.
3. **Tự động hóa trực quan:** cung cấp cùng một đồ thị Xec di động thông qua Prism; CLI và canvas tạo ra các bản sửa đổi chuẩn tắc và kết quả giống hệt nhau.
4. **Liên kết:** bổ sung tiếp nhận bên nhận, đặt trước ngân sách, thu hồi quyền và kiểm thử kết nối lại trên các nút Omnitron độc lập. Không có agent từ xa không bị hạn chế.
5. **Máy khách:** trạng thái web/máy tính để bàn dùng chung trước, sau đó đến kiểm tra, ra quyết định và thông báo trên di động gốc; điều khiển thiết bị chỉ phát hành theo từng năng lực đã được xác thực.

Mỗi giai đoạn cung cấp một luồng dọc hoàn chỉnh kèm chẩn đoán và khôi phục. Không phát hành các nút bấm chưa hoàn thiện hoặc che giấu một hợp đồng máy chủ bị thiếu đằng sau một kiểm tra chỉ ở phía máy khách. Các thao tác ứng dụng hiện có vẫn khả dụng trong khi các năng lực này được phát triển.

## Những ý tưởng cần chứng minh, không phải khẩu hiệu để ra mắt {#ideas-to-prove}

- **Xem xét theo hệ quả:** hiển thị các tài nguyên bị ảnh hưởng, đích đến của dữ liệu,
  thời gian ngừng hoạt động và các tác động không thể đảo ngược trước khi thực hiện một thay đổi được đề xuất.
  So sánh mô hình đó với biên nhận thao tác thực tế sau khi thực thi.
- **Xác minh lại có chọn lọc:** duy trì đồ thị phụ thuộc từ các yêu cầu đến artifact
  và bằng chứng, để một bất biến (invariant) thay đổi sẽ vô hiệu hóa chính xác các
  bằng chứng từng phụ thuộc vào nó. Kiểm thử bộ vô hiệu hóa bằng các cạnh bị bỏ sót có chủ đích.
- **Bằng chứng di động với nội dung riêng tư:** một node khác có thể xác minh danh tính artifact
  và nguồn gốc chấp nhận mà không cần nhận mã nguồn hoặc nhật ký thô.
  Quyền truy cập vào phần thân bằng chứng là một cấp phép riêng biệt; chữ ký chứng minh nguồn gốc,
  chứ không chứng minh tính xác thực cho tuyên bố của một trình xác minh độc hại.
- **Quyền tự chủ đạt được trong một ranh giới:** việc đánh giá thành công lặp đi lặp lại
  có thể đề xuất một playbook hẹp hơn đã được phê duyệt trước. Nó không bao giờ tự động cấp quyền mới,
  thay đổi oracle hoặc tăng ngân sách.

Đây là những sự kết hợp được đề xuất từ các kỹ thuật đã được kiểm chứng. Giá trị của chúng
phải được đo lường khi đặt cạnh một cách triển khai đơn giản hơn; tính mới lạ và sự vượt trội phổ quát
không được mặc định.
