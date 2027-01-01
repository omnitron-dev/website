---
id: "vi/omnitron/flows"
slug: "/vi/docs/omnitron/flows"
title: "Luồng sự kiện"
description: "Quan sát một máy chủ, mô hình hóa quyết định và điều phối thông báo, tác vụ bảo trì đã được rà soát hoặc công việc cho thành viên Studio."
locale: "vi"
canonicalId: "omnitron/flows"
canonicalSha256: "9f19e2166849aab7"
---

# Luồng sự kiện {#event-flows}

Một luồng (flow) biến một quan sát thành một quyết định trên bộ điều khiển (controller) sở hữu không gian làm việc. Quản trị viên có thể vẽ nó trong **Flows**. Trưởng nhóm Studio có thể đề xuất đồ thị tương tự trong phòng làm việc nhóm. Cả hai đều mở trong cùng một trình chỉnh sửa, với cùng danh mục thành phần, bộ kiểm tra tính hợp lệ và chế độ xem trước sự kiện mẫu.

:::info{title="Xem trước tương tác"}
Hãy thử trình giám sát ổ đĩa dưới đây với một sự kiện mẫu trước khi kích hoạt luồng trên một máy chủ.
:::

Điểm truy cập công khai `@omnitron-dev/omnitron/flows` cung cấp các kiểu đồ thị, bộ kiểm tra tính hợp lệ, registry và bộ đánh giá xem trước được trình chỉnh sửa sử dụng. Chế độ xem trước tính toán các nút đã đi qua và các tác động dự kiến. Việc kích hoạt cho phép bộ điều khiển thực thi và phân phối các tác động đó. [Chỉ mục API](../reference/api-index.mdx)

## Xây dựng trình giám sát dung lượng ổ đĩa {#disk-space}

Bắt đầu với mẫu dung lượng ổ đĩa. Chọn một phân vùng trên bộ điều khiển, thiết lập chu kỳ kiểm tra và nhập ngưỡng thấp cùng một ngưỡng phục hồi cao hơn. Các đầu ra mặc định ghi nhận một thông báo cục bộ khi dung lượng xuống thấp và một thông báo khác khi phục hồi.

Ví dụ được ghi lại dưới đây đi vào trạng thái thấp khi dưới 10 GiB và phục hồi ở mức 12 GiB. Hãy di chuyển qua các quan sát để xem khi nào một hành động cần được thực hiện. Các mẫu này đã được đánh giá bởi công cụ xử lý luồng của Omnitron.

<DiskFlowTrace hydrate="visible" locale="vi" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Chọn nguồn sự kiện, nhập một sự kiện mẫu và kiểm tra các kết nối được tô sáng. Chế độ xem trước liệt kê dữ liệu và các tác động sẽ đến từng đích. Lưu bản nháp, kiểm tra không gian làm việc đích và kích hoạt phiên bản sửa đổi đã được rà soát của nó. Bộ điều khiển ghi lại các quan sát và lượt phân phối tiếp theo vào lịch sử cục bộ của mình. Người vận hành dự án có thể xem trước đề xuất của nhóm và sử dụng **Submit for administrator review** để chia sẻ định nghĩa của luồng với các quản trị viên của bộ điều khiển này. Dự án và stack xác định nơi bản nháp xuất hiện và những hành động mà nó có thể nhắm tới. Người vận hành nhận được biên nhận cho phiên bản sửa đổi đó. Phòng riêng tư, các cuộc hội thoại với nhà cung cấp (provider) và các trình kết nối vẫn thuộc về nhóm. Quản trị viên mở bản nháp đã gửi trong không gian làm việc đích và rà soát trước khi kích hoạt.

## Chọn một hành động {#actions}

| Thành phần | Kết quả |
| --- | --- |
| Thông báo cục bộ | Ghi nhận một thông báo hiển thị cho người vận hành trong không gian làm việc của luồng. |
| Giao tác vụ Studio | Gửi phân công đã cấu hình tới đúng nhóm và thành viên cụ thể. Lượt phân phối xác định lượt xử lý (turn) kết quả. |
| Yêu cầu rà soát pipeline | Chuẩn bị phiên bản sửa đổi pipeline đã chọn để quản trị viên kiểm tra. |
| Chạy pipeline phát hành đã được phê duyệt | Khởi chạy pipeline bảo trì dự án đã được ghim bằng các bước phát hành cục bộ có giới hạn. Chỉ số ổ đĩa và thông điệp đầu vào không bao giờ trở thành tham số dòng lệnh. |

Để tự động hóa việc dọn dẹp, trước tiên hãy xuất bản và thẩm định một tác vụ bảo trì dự án biết rõ dữ liệu nào thuộc quyền sở hữu của nó. Gắn pipeline phát hành cục bộ và phiên bản sửa đổi của nó vào nhánh thấp. Tín hiệu thứ hai trong cùng khoảng thời gian thiếu dung lượng sẽ giữ sự cố ở trạng thái mở. Lần dọn dẹp tiếp theo chỉ đủ điều kiện thực hiện sau khi phục hồi và có một đợt sụt giảm mới. Quản trị viên có thể tạm dừng luồng và kiểm tra từng lượt phân phối riêng lẻ. [Thực thi và phục hồi pipeline](./automation.md)

## Kết nối nguồn sự kiện {#sources}

Nguồn thủ công tiếp nhận một đầu vào thử nghiệm. Nguồn sự kiện đầu vào chọn một loại sự kiện. Các client Netron đã xác thực gửi sự kiện tới một phiên bản kích hoạt cụ thể, và bộ điều khiển có thể quan sát các sự kiện vòng đời stack trực tiếp trong không gian làm việc của nó. Bộ điều khiển ngoại tuyến sẽ bỏ lỡ các bản tin quảng bá cục bộ. Áp lực ngược (backpressure) trước khi tiếp nhận được bộ điều khiển báo cáo lại. Nguồn ổ đĩa đọc số byte khả dụng của hệ thống tệp dưới tài khoản hệ điều hành của bộ điều khiển.

Một sự kiện xác định nút nguồn, loại sự kiện và các giá trị được đặt tên của nó. Sử dụng **Select fields** để giới hạn dữ liệu đi đến một đầu ra. Các nhánh có thể hoạt động độc lập. Bộ điều khiển ghi nhận đồng thời sự kiện đã xử lý, điều kiện và các ID phân phối cùng nhau. Việc gửi lại cùng một sự kiện đã gửi sẽ trả về biên nhận gốc. Thay đổi nội dung của nó dưới cùng một danh tính sẽ gây ra xung đột.

## Giám sát một mesh từ một bộ điều khiển {#mesh}

Chọn **Enrolled node** làm nguồn ổ đĩa. Chọn nút từ sổ đăng ký đội máy (fleet registry) và đúng điểm gắn (mount) do daemon của nút đó báo cáo. Phiên bản sửa đổi ràng buộc định danh nút, điểm cuối quản lý và khóa máy chủ SSH đã được phê duyệt. Một kết quả đo mới và đã xác thực sẽ mang ID nút, điểm gắn và số byte khả dụng vào đồ thị. Bộ điều khiển đã kích hoạt luồng sở hữu các ngưỡng, thông báo và biên nhận phân phối của luồng đó.

Một peer bị ngắt kết nối, một điểm gắn bị thiếu hoặc một khóa máy chủ bị thay đổi sẽ hiển thị dưới dạng lỗi nguồn. Trạng thái ngưỡng trước đó được giữ nguyên cho đến khi có một mẫu hợp lệ mới gửi tới. Việc thay thế bản đăng ký hoặc thay đổi danh tính tin cậy của nó đòi hỏi một lần rà soát mới. Nhiều luồng trên cùng một bộ điều khiển dùng chung một ảnh chụp peer trong cùng một lượt lấy mẫu. Trên các peer Linux, `mesh.disk@1` đo `/` thông qua `OmnitronInfra.inspectHostServices` đã được ghim (xác minh `/etc/os-release` neo vào điểm gắn `/`) và đọc các điểm gắn không phải root qua `OmnitronSystemInfo.getSnapshot({ fresh: true, section: 'disks' })` gọn nhẹ.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

Mở **Recent events** trên một luồng đã lưu để xem **Sampling interrupted** và **Sampling resumed**. Quan sát thất bại đầu tiên sẽ mở ra một khoảng trống dữ liệu (gap). Các lần thất bại lặp lại giữ khoảng trống đó tiếp tục mở. Khi một bộ điều khiển khởi động lại sau khi bỏ lỡ một chu kỳ, lịch sử cũng xác định mốc thời hạn bị lỡ. Phép đo hợp lệ tiếp theo sẽ điều khiển quyết định. Các giá trị lịch sử nằm trong khoảng trống là không xác định.

Hãy đặt trình giám sát ổ đĩa và pipeline dọn dẹp đã thẩm định của nó trên chính bộ điều khiển của phân vùng đó khi việc dọn dẹp phải tiếp tục diễn ra ngay cả khi mạng bị phân mảnh. Để giám sát tập trung, hãy chọn peer đã đăng ký làm nguồn và giữ các thông báo trên bộ điều khiển của người vận hành. Việc triển khai và phục hồi trên đội máy có các biên nhận riêng theo từng đích. Mỗi phòng Studio và nhật ký luồng có một bộ điều khiển sở hữu duy nhất. [Kiến trúc nút và đội máy](./architecture.md)

Để cho phép một bộ điều khiển thứ hai sở hữu luồng thông báo thủ công, hãy gửi cho nó một bản nháp chưa kích hoạt để rà soát cục bộ. Quản trị viên tại đích sẽ chọn có kích hoạt luồng đó hay không. [Gửi một luồng tới bộ điều khiển khác](./studio.md#peer-flow-review)

## Mở rộng một bộ điều khiển {#components}

Mỗi thành phần khai báo phiên bản, các trường và các cổng đầu ra của nó. Nhà phát triển có thể cài đặt một gói thành phần JSON có giới hạn tại `$OMNITRON_HOME/flow-components.json` (thuộc sở hữu của tài khoản daemon, không có quyền ghi cho group hoặc world; tối đa `64` thành phần) và nạp nó khi bộ điều khiển khởi động:

```json
{
  "version": 1,
  "components": [
    {
      "type": "operations.disk-reserve@1",
      "label": "Disk reserve",
      "fields": [
        { "key": "below", "label": "Low threshold (bytes)", "type": "number" },
        { "key": "rearmAt", "label": "Recovery threshold (bytes)", "type": "number" }
      ],
      "steps": [
        { "type": "data.select@1", "config": { "fields": ["freeBytes"] } },
        {
          "type": "logic.threshold@1",
          "config": { "field": "freeBytes" },
          "bind": { "below": "below", "rearmAt": "rearmAt" }
        }
      ]
    }
  ]
}
```

Kết hợp các phép biến đổi trường tích hợp sẵn và một quyết định cuối cùng tùy chọn. Thành phần kết quả sẽ xuất hiện trong trình chỉnh sửa cho người dùng và danh mục MCP của trưởng nhóm. Dấu vân tay (fingerprint) của nó đóng góp vào phiên bản sửa đổi luồng đã được rà soát.

Ví dụ, thành phần **Disk reserve** ở trên chọn `freeBytes` và áp dụng một ngưỡng với giá trị sàn và giá trị phục hồi do người vận hành định nghĩa. Nó cung cấp cùng các cổng **low** và **recovered** trong mọi dự án. Một gói bị sai định dạng sẽ tạo ra thông báo chẩn đoán trong khi các thành phần tích hợp sẵn vẫn khả dụng. Registry có phiên bản cũng khả dụng cho các máy chủ tùy chỉnh thông qua `@omnitron-dev/omnitron/flows`.

Qua RPC, `OmnitronFlows` cung cấp `submitProposal({ project, threadId, proposalId })` để bàn giao các đề xuất từ Studio cho quản trị viên dự án, `list` phân trang theo con trỏ (cursor), và `markNotificationsRead` (với `inboxFor` trên `notifications`) để đồng bộ biên nhận đã đọc theo từng người dùng cùng với `OmnitronAlerts`. Khi quay ngược (rollback) một bộ điều khiển về bản phát hành đã niêm phong cũ hơn, hãy đảm bảo các chuyển giao luồng đang hoạt động và các bản ghi nhật ký mới hơn tương thích với runtime đích trước. [Làm việc với nhóm Studio](./studio.md#team-room)

## API luồng theo chương trình — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

Kiểm tra tính hợp lệ, biên dịch và xem trước các luồng ngoại tuyến mà không cần khởi động daemon bằng `@omnitron-dev/omnitron/flows` (đồ thị hỗ trợ tối đa `maxFlowNodes` = `64` nút không chu trình và `128` cạnh):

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

| Thành phần xuất (Export) | Vai trò |
| --- | --- |
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | Xây dựng trình giám sát ổ đĩa bốn nút tiêu chuẩn (`host.disk@1` → `logic.threshold@1` → hai nhánh `output.notify@1`) |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | Kiểm tra cấu trúc, giới hạn nút (`maxFlowNodes = 64`), tính không chu trình và lược đồ trường theo từng thành phần |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | Biên dịch chỉ mục kề một lần hoặc chạy xem trước một lần trả về `{ state, visited, traversed, effects }` |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | Kiểm tra danh tính sự kiện/giới hạn dữ liệu vô hướng (tối đa 32 khóa, 16 KiB) và kiểm tra các loại sự kiện daemon dành riêng (`host.disk.sample`, `mesh.disk.sample`, `stack.started`, `stack.stopped`, `flow.source.unavailable`, `flow.source.resumed`) |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | Đăng ký các thành phần tùy chỉnh có phiên bản (`name@version`) và kiểm tra các bộ mô tả nút khả dụng (`FlowNodeDescriptor`) |
