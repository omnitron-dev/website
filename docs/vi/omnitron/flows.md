---
id: "vi/omnitron/flows"
slug: "/vi/docs/omnitron/flows"
title: "Luồng sự kiện"
description: "Quan sát một host, mô hình hóa quyết định và điều phối thông báo, tác vụ bảo trì đã được rà soát hoặc công việc cho thành viên Studio."
locale: "vi"
canonicalId: "omnitron/flows"
canonicalSha256: "5eb0ca80671f4dff"
---

# Luồng sự kiện {#event-flows}

Một luồng biến một quan sát thành một quyết định trên controller sở hữu workspace đó. Quản trị viên có thể vẽ luồng trong **Flows**. Trưởng nhóm Studio có thể đề xuất cùng một đồ thị trong phòng làm việc nhóm. Cả hai đều mở trong cùng một trình chỉnh sửa, với cùng danh mục thành phần, trình xác thực và bản xem trước bằng sự kiện mẫu.

:::info{title="Xem trước tương tác"}
Hãy thử trình giám sát đĩa bên dưới với một sự kiện mẫu trước khi kích hoạt luồng trên một host.
:::

Điểm truy cập công khai `@omnitron-dev/omnitron/flows` cung cấp các kiểu đồ thị, hàm xác thực, registry và trình đánh giá xem trước được trình chỉnh sửa sử dụng. Bản xem trước tính toán các node được đi qua và các hiệu ứng được đề xuất. Việc kích hoạt sẽ cấp quyền cho controller phân phối các hiệu ứng đó. [Chỉ mục API](../reference/api-index.mdx)

## Xây dựng trình giám sát dung lượng đĩa {#disk-space}

Bắt đầu với mẫu giám sát dung lượng đĩa. Chọn một volume trên controller, thiết lập chu kỳ và nhập ngưỡng thấp cùng một ngưỡng phục hồi cao hơn. Các đầu ra mặc định sẽ ghi nhận một thông báo cục bộ khi dung lượng xuống thấp và một thông báo khác khi phục hồi.

Ví dụ được ghi lại bên dưới đi vào trạng thái thấp dưới 10 GiB và phục hồi ở mức 12 GiB. Di chuyển qua các quan sát để xem khi nào cần thực hiện hành động. Các mẫu này được đánh giá bởi engine luồng của Omnitron.

<DiskFlowTrace hydrate="visible" locale="vi" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Chọn nguồn, nhập một sự kiện mẫu và kiểm tra các kết nối được tô sáng. Bản xem trước liệt kê dữ liệu và các hiệu ứng sẽ đi tới từng đích đến. Lưu bản nháp, kiểm tra workspace đích và kích hoạt phiên bản đã được rà soát của nó. Controller ghi lại các quan sát và lượt phân phối tiếp theo vào lịch sử cục bộ của mình. Người vận hành dự án có thể xem trước một đề xuất của nhóm và sử dụng **Gửi để quản trị viên rà soát** (**Submit for administrator review**) để chia sẻ định nghĩa đó với các quản trị viên của controller này. Dự án và stack xác định nơi bản nháp xuất hiện và những hành động nào nó có thể nhắm tới. Người vận hành nhận được biên nhận cho phiên bản đó. Phòng riêng tư, các cuộc hội thoại với nhà cung cấp và các trình kết nối vẫn giữ lại cùng nhóm. Quản trị viên mở bản nháp đã gửi trong workspace đích và rà soát trước khi kích hoạt.

## Chọn hành động {#actions}

| Thành phần | Kết quả |
| --- | --- |
| Thông báo cục bộ | Ghi nhận một thông báo hiển thị cho người vận hành trong workspace của luồng. |
| Giao tác vụ Studio | Gửi phân công đã cấu hình tới đúng nhóm và thành viên cụ thể. Lượt phân phối xác định lượt xử lý kết quả. |
| Yêu cầu rà soát pipeline | Chuẩn bị phiên bản pipeline đã chọn để quản trị viên kiểm tra. |
| Chạy pipeline phát hành đã phê duyệt | Khởi chạy pipeline bảo trì dự án đã ghim bằng các bước phát hành cục bộ bị giới hạn. Chỉ số đĩa và các thông điệp đầu vào không bao giờ trở thành tham số lệnh. |

Để tự động hóa việc dọn dẹp, trước tiên hãy xuất bản và thẩm định một tác vụ bảo trì dự án biết rõ dữ liệu nào thuộc quyền sở hữu của nó. Gắn pipeline phát hành cục bộ và phiên bản của nó vào nhánh thấp. Tín hiệu thứ hai trong cùng khoảng thời gian dung lượng thấp sẽ giữ cho sự cố tiếp tục mở. Lần dọn dẹp tiếp theo chỉ đủ điều kiện sau khi đã phục hồi và xảy ra một đợt sụt giảm mới. Quản trị viên có thể tạm dừng luồng và kiểm tra từng lượt phân phối riêng lẻ. [Thực thi và khôi phục pipeline](./automation.md)

## Kết nối nguồn sự kiện {#sources}

Nguồn thủ công chấp nhận một đầu vào kiểm thử. Nguồn sự kiện đầu vào chọn một loại sự kiện. Các client Netron đã xác thực gửi một sự kiện tới một lượt kích hoạt cụ thể, và controller có thể quan sát các sự kiện vòng đời stack trực tiếp trong workspace của mình. Một controller ngoại tuyến sẽ bỏ lỡ các bản phát cục bộ. Cơ chế điều tiết áp lực ngược trước khi tiếp nhận được báo cáo bởi controller. Nguồn đĩa đọc số byte khả dụng trên hệ thống tệp dưới tài khoản hệ điều hành của controller.

Một sự kiện xác định node nguồn, loại và các giá trị được đặt tên của nó. Sử dụng **Chọn trường** (**Select fields**) để giới hạn dữ liệu đi tới đầu ra. Các nhánh có thể hành động độc lập. Controller cam kết đồng thời sự kiện đã xử lý, điều kiện và các ID phân phối. Việc lặp lại cùng một sự kiện đã gửi sẽ trả về biên nhận ban đầu. Việc thay đổi nội dung dưới cùng một danh tính sẽ gây ra xung đột.

## Giám sát mesh từ một controller {#mesh}

Chọn **Node đã ghi danh** (**Enrolled node**) làm nguồn đĩa. Chọn node từ fleet registry và đúng điểm gắn kết do daemon của node đó báo cáo. Phiên bản sẽ gắn định danh node, điểm cuối quản lý và khóa host SSH đã được phê duyệt. Một chỉ số đọc mới và đã xác thực sẽ đưa ID node, điểm gắn kết và số byte khả dụng vào đồ thị. Controller đã kích hoạt luồng sẽ sở hữu các ngưỡng, thông báo và biên nhận phân phối của luồng đó.

Một peer mất kết nối, một điểm gắn kết bị thiếu hoặc một khóa host bị thay đổi sẽ xuất hiện dưới dạng lỗi nguồn. Trạng thái ngưỡng trước đó được giữ nguyên cho đến khi có mẫu hợp lệ mới đến. Việc thay thế bản đăng ký hoặc thay đổi danh tính tin cậy của nó đòi hỏi một lượt rà soát mới. Nhiều luồng trên cùng một controller dùng chung một ảnh chụp peer trong cùng một lượt lấy mẫu. Trên các peer Linux, `mesh.disk@1` đo `/` thông qua `OmnitronInfra.inspectHostServices` đã ghim (xác minh `/etc/os-release` neo vào điểm gắn kết `/`) và đọc các điểm gắn kết không phải root thông qua `OmnitronSystemInfo.getSnapshot({ fresh: true, section: 'disks' })` gọn nhẹ.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

Mở **Sự kiện gần đây** (**Recent events**) trên một luồng đã lưu để xem **Lấy mẫu bị gián đoạn** (**Sampling interrupted**) và **Lấy mẫu đã tiếp tục** (**Sampling resumed**). Lần quan sát thất bại đầu tiên sẽ mở ra một khoảng trống dữ liệu. Các lần thất bại lặp lại giữ cho khoảng trống đó tiếp tục mở. Khi một controller khởi động lại sau khi bỏ lỡ một chu kỳ, lịch sử cũng xác định thời hạn bị bỏ lỡ. Phép đo hợp lệ tiếp theo sẽ dẫn dắt quyết định. Các giá trị lịch sử nằm trong khoảng trống là không xác định.

Hãy đặt trình giám sát đĩa và pipeline dọn dẹp đã được thẩm định của nó trên chính controller của volume đó khi việc dọn dẹp phải tiếp tục ngay cả khi xảy ra phân mảnh mạng. Để giám sát tập trung, hãy chọn peer đã ghi danh làm nguồn và giữ các thông báo trên controller của người vận hành. Quá trình triển khai và khôi phục trên fleet có các biên nhận riêng cho từng đích. Mỗi phòng Studio và nhật ký luồng có một controller sở hữu duy nhất. [Kiến trúc node và fleet](./architecture.md)

Để cho phép một controller thứ hai sở hữu một luồng thông báo thủ công, hãy gửi cho nó một bản nháp chưa kích hoạt để rà soát cục bộ. Quản trị viên đích sẽ quyết định có kích hoạt nó hay không. [Gửi luồng tới controller khác](./studio.md#peer-flow-review)

## Mở rộng controller {#components}

Mỗi thành phần khai báo phiên bản, các trường và các cổng đầu ra của mình. Nhà phát triển có thể cài đặt một gói thành phần JSON bị giới hạn tại `$OMNITRON_HOME/flow-components.json` (thuộc quyền sở hữu của tài khoản daemon, không có quyền ghi cho group hoặc world; tối đa `64` thành phần) và nạp gói đó khi controller khởi động:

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

Kết hợp các phép biến đổi trường tích hợp sẵn và một quyết định cuối cùng tùy chọn. Thành phần tạo ra sẽ xuất hiện trong trình chỉnh sửa cho người dùng và trong danh mục MCP của trưởng nhóm. Dấu vân tay của nó đóng góp vào phiên bản luồng đã được rà soát.

Ví dụ, thành phần **Dự trữ đĩa** (**Disk reserve**) ở trên chọn `freeBytes` và áp dụng một ngưỡng với các giá trị sàn và phục hồi do người vận hành định nghĩa. Nó phơi bày cùng các cổng **low** và **recovered** trong mọi dự án. Một gói sai định dạng sẽ tạo ra một thông báo chẩn đoán trong khi các thành phần tích hợp sẵn vẫn khả dụng. Registry có phiên bản cũng khả dụng cho các host tùy chỉnh thông qua `@omnitron-dev/omnitron/flows`.

Qua RPC, `OmnitronFlows` cung cấp `submitProposal({ project, threadId, proposalId })` để bàn giao các đề xuất Studio cho quản trị viên dự án, `list` phân trang theo con trỏ, và `markNotificationsRead` (cùng `inboxFor` trên `notifications`) để đồng bộ hóa biên nhận đã đọc theo từng người dùng song song với `OmnitronAlerts`. Khi khôi phục một controller về một bản phát hành đóng gói cũ hơn, trước tiên hãy đảm bảo các lượt chuyển giao luồng đang hoạt động và các bản ghi nhật ký mới hơn tương thích với runtime đích. [Làm việc với nhóm Studio](./studio.md#team-room)

## API luồng theo chương trình — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

Xác thực, biên dịch và xem trước các luồng ngoại tuyến mà không cần khởi động daemon bằng `@omnitron-dev/omnitron/flows` (đồ thị hỗ trợ tối đa `maxFlowNodes` = `64` node phi chu trình và `128` cạnh):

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
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | Xác thực cấu trúc, giới hạn số node (`maxFlowNodes = 64`), tính phi chu trình và schema trường của từng thành phần |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | Biên dịch chỉ mục kề một lần hoặc chạy xem trước một lần trả về `{ state, visited, traversed, effects }` |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | Xác thực danh tính sự kiện/giới hạn dữ liệu vô hướng (tối đa 32 khóa, 16 KiB) và kiểm tra các loại sự kiện daemon dành riêng (`host.disk.sample`, `mesh.disk.sample`, `stack.started`, `stack.stopped`, `flow.source.unavailable`, `flow.source.resumed`) |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | Đăng ký các thành phần tùy chỉnh có phiên bản (`name@version`) và kiểm tra các bộ mô tả node khả dụng (`FlowNodeDescriptor`) |
