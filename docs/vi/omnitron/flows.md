---
id: "vi/omnitron/flows"
slug: "/vi/docs/omnitron/flows"
title: "Luồng sự kiện"
description: "Quan sát một máy chủ, mô hình hóa quyết định và gửi thông báo, tác vụ bảo trì đã qua xét duyệt hoặc công việc cho một thành viên Studio."
locale: "vi"
canonicalId: "omnitron/flows"
canonicalSha256: "25a9a6b25f3f7b9b"
---

# Luồng sự kiện {#event-flows}

Một luồng (flow) biến đổi một quan sát thành một quyết định trên controller sở hữu không gian làm việc. Quản trị viên có thể vẽ luồng trong **Flows**. Trưởng nhóm Studio có thể đề xuất cùng một đồ thị trong phòng nhóm. Cả hai đều mở trong cùng trình chỉnh sửa, với cùng danh mục thành phần, trình xác thực và bản xem trước sự kiện mẫu.

:::info{title="Xem trước tương tác"}
Hãy thử trình giám sát đĩa bên dưới với một sự kiện mẫu trước khi kích hoạt luồng trên một máy chủ.
:::

Điểm đầu vào công khai `@omnitron-dev/omnitron/flows` cung cấp các kiểu đồ thị, hàm xác thực, registry và trình đánh giá xem trước được trình chỉnh sửa sử dụng. Bản xem trước tính toán các node được đi qua và các hiệu ứng được đề xuất. Việc kích hoạt cho phép controller thực thi và phân phối chúng. [Chỉ mục API](../reference/api-index.mdx)

## Xây dựng trình giám sát dung lượng đĩa {#disk-space}

Bắt đầu với mẫu giám sát dung lượng đĩa. Chọn một phân vùng lưu trữ (volume) trên controller, đặt khoảng thời gian kiểm tra và nhập ngưỡng thấp cùng ngưỡng phục hồi cao hơn. Các đầu ra mặc định sẽ ghi nhận một thông báo cục bộ khi dung lượng xuống thấp và một thông báo khác khi phục hồi.

Ví dụ được ghi lại bên dưới chuyển sang trạng thái thấp khi dưới 10 GiB và phục hồi ở mức 12 GiB. Di chuyển qua các quan sát để xem khi nào cần thực hiện hành động. Các mẫu này được đánh giá bởi công cụ xử lý luồng của Omnitron.

<DiskFlowTrace hydrate="visible" locale="vi" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Chọn nguồn, nhập một sự kiện mẫu và kiểm tra các kết nối được tô sáng. Bản xem trước liệt kê dữ liệu và các hiệu ứng sẽ đi đến từng đích. Lưu bản nháp, kiểm tra không gian làm việc đích và kích hoạt phiên bản đã được xét duyệt của nó. Controller ghi lại các quan sát và lượt phân phối tiếp theo vào lịch sử cục bộ của mình. Người vận hành dự án có thể xem trước đề xuất của nhóm và dùng **Gửi để quản trị viên xét duyệt** để chia sẻ định nghĩa của luồng với các quản trị viên của controller này. Dự án và stack xác định nơi bản nháp xuất hiện và những hành động nào nó có thể nhắm tới. Người vận hành nhận được biên nhận cho phiên bản đó. Phòng riêng tư, các cuộc hội thoại với nhà cung cấp và trình kết nối vẫn ở lại với nhóm. Quản trị viên mở bản nháp đã gửi trong không gian làm việc đích và xét duyệt trước khi kích hoạt.

## Chọn hành động {#actions}

| Thành phần | Kết quả |
| --- | --- |
| Thông báo cục bộ | Ghi nhận một thông báo hiển thị cho người vận hành trong không gian làm việc của luồng. |
| Giao tác vụ Studio | Gửi phân công đã cấu hình tới đúng nhóm và thành viên cụ thể. Lượt phân phối sẽ xác định lượt xử lý tương ứng. |
| Yêu cầu xét duyệt pipeline | Chuẩn bị phiên bản pipeline đã chọn để quản trị viên kiểm tra. |
| Chạy pipeline phát hành đã phê duyệt | Khởi chạy pipeline bảo trì dự án đã được ghim bằng các bước phát hành cục bộ có giới hạn. Chỉ số đĩa và tin nhắn đầu vào không bao giờ trở thành tham số lệnh. |

Để tự động hóa việc dọn dẹp, trước tiên hãy xuất bản và thẩm định một tác vụ bảo trì dự án biết rõ dữ liệu nào thuộc quyền sở hữu của nó. Liên kết pipeline phát hành cục bộ và phiên bản của tác vụ đó vào nhánh dung lượng thấp. Một tín hiệu thứ hai trong cùng khoảng thời gian thiếu dung lượng sẽ giữ sự cố ở trạng thái mở. Lần dọn dẹp tiếp theo chỉ đủ điều kiện kích hoạt sau khi đã phục hồi và xuất hiện đợt giảm mới. Quản trị viên có thể tạm dừng luồng và kiểm tra từng lượt phân phối riêng lẻ. [Thực thi và khôi phục pipeline](./automation.md)

## Kết nối nguồn sự kiện {#sources}

Nguồn thủ công chấp nhận một dữ liệu đầu vào thử nghiệm. Nguồn sự kiện đến chọn một loại sự kiện. Các client Netron đã xác thực gửi một sự kiện đến một lượt kích hoạt cụ thể, và controller có thể quan sát trực tiếp các sự kiện vòng đời stack trong không gian làm việc của mình. Một controller ngoại tuyến sẽ bỏ lỡ các bản tin quảng bá cục bộ. Áp lực ngược (backpressure) trước khi tiếp nhận được controller báo cáo. Nguồn đĩa đọc số byte khả dụng của hệ thống tệp dưới tài khoản hệ điều hành của controller.

Một sự kiện xác định node nguồn, loại và các giá trị được đặt tên của nó. Sử dụng **Chọn trường** để giới hạn dữ liệu đi đến đầu ra. Các nhánh có thể hoạt động độc lập. Controller ghi nhận đồng thời sự kiện đã xử lý, điều kiện và các ID phân phối. Việc gửi lặp lại cùng một sự kiện đã gửi sẽ trả về biên nhận ban đầu. Việc thay đổi nội dung của sự kiện dưới cùng một danh tính sẽ gây ra xung đột.

## Giám sát mạng lưới từ một controller {#mesh}

Chọn **Node đã đăng ký** làm nguồn đĩa. Chọn node từ danh bạ cụm (fleet registry) và đúng điểm gắn (mount) được daemon của node đó báo cáo. Phiên bản luồng sẽ ràng buộc mã định danh node, điểm cuối quản lý và khóa máy chủ SSH đã được phê duyệt. Một chỉ số đọc mới, đã xác thực sẽ mang ID node, điểm gắn và số byte khả dụng vào đồ thị. Controller đã kích hoạt luồng sẽ sở hữu các ngưỡng, thông báo và biên nhận phân phối của luồng đó.

Một node ngang hàng bị ngắt kết nối, điểm gắn bị thiếu hoặc khóa máy chủ bị thay đổi sẽ xuất hiện dưới dạng lỗi nguồn. Trạng thái ngưỡng trước đó được giữ nguyên cho đến khi có mẫu hợp lệ mới đến. Việc thay thế đăng ký hoặc thay đổi danh tính tin cậy của node đòi hỏi một lượt xét duyệt mới. Nhiều luồng trên cùng một controller chia sẻ một ảnh chụp nhanh (snapshot) của node ngang hàng trong suốt một lượt lấy mẫu.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

Mở **Sự kiện gần đây** trên một luồng đã lưu để xem **Gián đoạn lấy mẫu** và **Tiếp tục lấy mẫu**. Quan sát thất bại đầu tiên sẽ mở ra một khoảng trống (gap). Các lần thất bại lặp lại giữ khoảng trống đó tiếp tục mở. Khi một controller khởi động lại sau khi bỏ qua một chu kỳ, lịch sử cũng ghi nhận mốc thời hạn đã bị bỏ lỡ. Phép đo hợp lệ tiếp theo sẽ dẫn dắt quyết định. Các giá trị lịch sử bên trong một khoảng trống là không xác định.

Hãy đặt trình giám sát đĩa và pipeline dọn dẹp đã được thẩm định của nó trên chính controller chứa phân vùng khi việc dọn dẹp cần tiếp tục ngay cả khi xảy ra phân tách mạng. Để giám sát tập trung, hãy chọn node ngang hàng đã đăng ký làm nguồn và giữ các thông báo trên controller của người vận hành. Việc triển khai và khôi phục trên toàn cụm có các biên nhận riêng cho từng đích. Mỗi phòng Studio và nhật ký luồng có một controller sở hữu duy nhất. [Kiến trúc node và cụm](./architecture.md)

Để một controller thứ hai sở hữu luồng thông báo thủ công, hãy gửi cho nó một bản nháp chưa kích hoạt để xét duyệt cục bộ. Quản trị viên tại đích sẽ quyết định có kích hoạt luồng đó hay không. [Gửi luồng tới một controller khác](./studio.md#peer-flow-review)

## Mở rộng một controller {#components}

Mỗi thành phần khai báo phiên bản, các trường và các cổng đầu ra của nó. Nhà phát triển có thể cài đặt một gói thành phần JSON có giới hạn tại `$OMNITRON_HOME/flow-components.json` (thuộc sở hữu của tài khoản daemon, không có quyền ghi cho nhóm hoặc người dùng khác; tối đa `64` thành phần) và tải nó khi controller khởi động:

```json
{
  "version": 1,
  "components": [
    {
      "name": "disk.reserve",
      "version": 1,
      "title": "Disk reserve",
      "fields": [
        { "name": "below", "type": "number", "required": true },
        { "name": "rearmAt", "type": "number", "required": true }
      ],
      "steps": [
        { "use": "transform.pick@1", "bind": { "fields": ["freeBytes"] } },
        { "use": "logic.threshold@1", "bind": { "field": "freeBytes", "below": "$field:below", "rearmAt": "$field:rearmAt" } }
      ]
    }
  ]
}
```

Kết hợp các phép biến đổi trường tích hợp sẵn và một quyết định cuối cùng tùy chọn. Thành phần kết quả sẽ xuất hiện trong trình chỉnh sửa cho người dùng và danh mục MCP của trưởng nhóm. Dấu vân tay (fingerprint) của nó đóng góp vào phiên bản luồng được xét duyệt.

Ví dụ, thành phần **Dự trữ đĩa** ở trên chọn `freeBytes` và áp dụng một ngưỡng với giá trị sàn và giá trị phục hồi do người vận hành xác định. Nó cung cấp cùng hai cổng **low** và **recovered** trong mọi dự án. Một gói bị sai định dạng sẽ tạo ra chẩn đoán lỗi trong khi các thành phần tích hợp sẵn vẫn khả dụng. Registry theo phiên bản cũng khả dụng cho các máy chủ tùy chỉnh thông qua `@omnitron-dev/omnitron/flows`.

Qua RPC, `OmnitronFlows` cung cấp `submitProposal({ project, threadId, proposalId })` để chuyển giao các đề xuất Studio cho quản trị viên dự án, `list` phân trang theo con trỏ, và `markNotificationsRead` (cùng `inboxFor` trên `notifications`) để đồng bộ biên nhận đã đọc theo từng người dùng song song với `OmnitronAlerts`. Khi khôi phục (rollback) một controller về bản phát hành đã niêm phong cũ hơn, trước tiên hãy đảm bảo các lượt chuyển giao luồng đang hoạt động và các bản ghi nhật ký mới hơn tương thích với runtime đích. [Làm việc với nhóm Studio](./studio.md#team-room)

## API luồng theo lập trình — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

Xác thực, biên dịch và xem trước các luồng ngoại tuyến mà không cần khởi động daemon bằng
`@omnitron-dev/omnitron/flows` (đồ thị hỗ trợ tối đa `maxFlowNodes` = `64`
node không chu trình và `128` cạnh):

```typescript
import {
  diskSpaceFlow,
  validateFlow,
  compileFlow,
  evaluateFlow,
  validateFlowEvent,
  isNativeFlowEvent,
  defaultFlowRegistry,
  flowCatalog,
  checkFlowConfig,
  maxFlowNodes,
  type FlowEvent,
} from '@omnitron-dev/omnitron/flows';

const GiB = 1024 ** 3;
const flow = diskSpaceFlow('/', 10 * GiB, 12 * GiB, 60_000);
validateFlow(flow, defaultFlowRegistry);

const run = compileFlow(flow, defaultFlowRegistry);
const sample: FlowEvent = {
  id: 'sample-1',
  source: 'disk',
  type: 'host.disk.sample',
  data: { freeBytes: 8 * GiB, totalBytes: 100 * GiB },
};
validateFlowEvent(sample);

const preview = run(sample);
// preview.visited -> ['disk', 'threshold', 'low']
// preview.effects -> [{ nodeId: 'low', kind: 'notification', ... }]
// evaluateFlow(flow, sample, preview.state) evaluates one-shot with carried state.
```

| Thành phần xuất | Vai trò |
| --- | --- |
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | Xây dựng trình giám sát đĩa bốn node tiêu chuẩn (`host.disk@1` → `logic.threshold@1` → hai nhánh `output.notify@1`) |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | Xác thực cấu trúc, giới hạn node (`maxFlowNodes = 64`), tính không chu trình và lược đồ trường theo từng thành phần |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | Biên dịch chỉ mục kề một lần hoặc chạy xem trước một lần trả về `{ state, visited, traversed, effects }` |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | Xác thực danh tính sự kiện/giới hạn dữ liệu vô hướng (tối đa 32 khóa, 16 KiB) và kiểm tra các loại sự kiện daemon dành riêng (`host.disk.sample`, `mesh.disk.sample`, `stack.started`, `stack.stopped`, `flow.source.unavailable`, `flow.source.resumed`) |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | Đăng ký các thành phần tùy chỉnh theo phiên bản (`name@version`) và kiểm tra các bộ mô tả node khả dụng (`FlowNodeDescriptor`) |
