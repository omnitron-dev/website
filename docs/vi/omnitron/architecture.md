---
sidebar_position: 2
id: "vi/omnitron/architecture"
slug: "/vi/docs/omnitron/architecture"
title: "Kiến trúc"
description: "Hướng dẫn minh họa về một node Omnitron, owner và guardian của nó, quản lý fleet riêng tư, các luồng dữ liệu và ranh giới cập nhật."
locale: "vi"
canonicalId: "omnitron/architecture"
canonicalSha256: "ec1dffaf3c549fa7"
---

# Bên trong một node. Trên toàn fleet của bạn. {#inside-a-node-across-your-fleet}

Một **node** là một máy đang chạy một thực thể Omnitron. Một **stack** là tập hợp
các ứng dụng và hạ tầng được chọn cho một dự án. Máy trạm của bạn có thể quản lý
các stack của riêng nó và các node từ xa; một máy chủ quản lý chuyên dụng cũng có
thể làm điều tương tự mà không phụ thuộc vào việc laptop phải mở.

Control plane thuộc về bản cài đặt của chính bạn. Không cần bất kỳ cloud nào do
Omnitron vận hành nằm giữa bạn và các máy đó. Xem [quyền riêng tư và quyền sở hữu](../foundations/privacy.md)
để biết dữ liệu vận hành đi đâu, và [bản đồ full-stack](../foundations/architecture.md)
để xem Titan, Netron, Prism và Lumen khớp với supervisor như thế nào.

## Một node, ba nhiệm vụ tách biệt {#component-map}

Ở **chế độ resident**, backend tiếp nhận các yêu cầu quản lý, owner giám sát các
ứng dụng, và guardian giám sát backend. Việc tách biệt các nhiệm vụ này cho phép
một bản cập nhật backend tương thích giữ nguyên được các tiến trình ứng dụng đang chạy.

```mermaid
flowchart TB
  Human["CLI / Console / agent"]
  subgraph Node["One machine under your control"]
    OS["OS service manager"]
    Guardian["Guardian"]
    Backend["Management backend"]
    Owner["Execution owner"]
    Apps["Services and workers"]
    State[("Control state and journals")]
    Infra[("Databases and storage")]
    OS -->|Independent service| Guardian
    OS -->|Independent service| Owner
    Guardian -->|Start and recover| Backend
    Backend -->|Fenced Netron RPC| Owner
    Owner -->|Start, observe and stop| Apps
    Backend --> State
    Owner --> State
    Backend -.->|Provision| Infra
    Apps -->|Application data| Infra
  end
  Human -->|Management API| Backend
```

Hình trụ trạng thái nhóm nhiều kho lưu trữ lại với nhau; đó không phải là một
transaction dùng chung. Mỗi thành phần tự sở hữu các bản ghi bền vững của riêng
mình. Docker, PostgreSQL và dữ liệu ứng dụng có vòng đời riêng.

| Thành phần | Nhiệm vụ dễ hiểu | Không có nghĩa là |
| --- | --- | --- |
| **Backend** | Tiếp nhận lệnh, kiểm tra thẩm quyền, quản lý dự án, bản phát hành và chẩn đoán | Tiến trình bắt buộc phải làm tiến trình cha của mọi ứng dụng |
| **Owner** | Nắm giữ các tiến trình ứng dụng, worker, pool và các watch phát triển | Một tài khoản quản trị viên hay chủ sở hữu dự án |
| **Guardian** | Duy trì giám sát thế hệ backend được chọn và điều phối việc thay thế nó | Một máy thứ hai hoặc một cụm high-availability |
| **Trình quản lý dịch vụ OS** | Giám sát độc lập owner và guardian trên host | Sự bảo vệ trước việc mất host hoặc mất ổ đĩa của nó |
| **Console** | Hiển thị các quan sát của backend và gửi các yêu cầu đã được cấp quyền | Một nguồn dữ liệu độc lập về trạng thái ứng dụng |

Chế độ **coupled mode** mặc định giữ phần thực thi nằm trong tiến trình backend.
Chế độ này không có khả năng thay thế backend mà vẫn giữ nguyên ứng dụng như chế độ
resident. Việc bật chế độ resident ban đầu đòi hỏi phải khởi động lại ứng dụng.
Cơ chế giám sát resident được quản lý hiện nhắm tới macOS và Linux. Hãy đọc
[hợp đồng bàn giao](./backend-handoff.md) trước khi chọn lộ trình cập nhật.

## Khám phá các ranh giới lỗi {#failure-boundaries}

<RuntimeArchitecture hydrate="visible" locale="vi" />

Đây là các kịch bản minh họa, không phải kết nối trực tiếp tới các máy của bạn.
Mất kết nối điều khiển có nghĩa là **không rõ**, chứ không phải đã dừng. Thay thế
owner là một thao tác tách biệt với việc chỉ thay thế backend và đòi hỏi một
cửa sổ bảo trì ứng dụng.

## Đọc thẻ thực thi trong Console {#console-execution-card}

Đối với một thẻ như `Owner PID 12871 · epoch 134 · active`:

| Trường | Ý nghĩa | Cách sử dụng |
| --- | --- | --- |
| **Owner PID** | ID tiến trình owner trên máy đó | Chẩn đoán tiến trình đó; chỉ riêng PID không phải là một định danh bền vững |
| **Epoch** | Một thế hệ của quyền cấp thẩm quyền owner/controller cục bộ | Phân biệt thẩm quyền cũ với quyền cấp hiện đang được chấp nhận; đây không phải phiên bản gói hay bộ đếm số lần khởi động lại ứng dụng |
| **Active** | Pha của quyền cấp điều khiển thực thi đó | Nó không chứng minh rằng mọi ứng dụng đều khỏe mạnh |
| **Giám sát OS độc lập** | Owner và guardian có dịch vụ giám sát tách biệt ở cấp host | Một lần khởi động lại backend không nhất thiết phải kéo sập cây tiến trình ứng dụng |
| **Guardian PID** | Tiến trình cục bộ giám sát các thế hệ backend | Chẩn đoán việc giám sát backend tách biệt với việc giám sát ứng dụng |
| **Quan sát owner gần nhất** | Thời điểm gần nhất backend thu được một quan sát từ owner | Đánh giá độ mới của dữ liệu; một quan sát cũ không phải là bằng chứng cho thấy các tiến trình đã dừng |

Tên ứng dụng và stack do chính dự án của chúng chọn. Chúng không phải là các
vai trò bổ sung trong sơ đồ này. Tình trạng sức khỏe ứng dụng, xác nhận bản phát
hành và kết nối tới controller là các quan sát tách biệt nhau.

## Từ một máy trạm đến một fleet riêng tư {#cluster-subsystem}

```mermaid
flowchart TB
  Engineer["Engineer: browser, CLI or mobile browser"]
  subgraph Control["Choose where management runs"]
    Workstation["Workstation controller"]
    Server["Always-on controller in management network"]
  end
  subgraph Fleet["Your enrolled nodes"]
    A["Node A: backend, owner, applications"]
    B["Node B: backend, owner, applications"]
    C["Node C: backend, owner, applications"]
  end
  Engineer -->|Option A| Workstation
  Engineer -->|Option B| Server
  Workstation -->|Configured authenticated connections| A
  Server -->|Configured authenticated connections| B
  Server -->|Configured authenticated connections| C
  A -.->|Configured operational data path| Storage
  B -.->|Configured operational data path| Storage
  C -.->|Configured operational data path| Storage
  Storage[("Your controller database and release storage")]
```

Đây là các tùy chọn bố trí vị trí, không phải chỉ dẫn tạo hai controller cạnh tranh
nhau. Hãy chọn một cấu trúc liên kết controller và chính sách thẩm quyền phù hợp.
Một controller đặt trong DMZ cần các tuyến tường lửa tường minh tới các node đã
tham gia; bản thân việc đặt một host vào DMZ không tự tạo ra ranh giới bảo mật.

**Fleet** cung cấp danh mục tài nguyên và các thao tác từ xa. **Điều phối cụm**
tùy chọn cung cấp một lease thẩm quyền dựa trên PostgreSQL. Cả hai đều không tự
động di chuyển cơ sở dữ liệu, di trú các tiến trình đang chạy sang host khác hay
khiến mọi thao tác an toàn khi mạng bị phân mảnh. Mỗi thao tác cần các bước kiểm
tra thẩm quyền ở phía nhận và một kết quả quan sát được. [Hướng dẫn cluster](./cluster.md)
mô tả các hợp đồng đã được triển khai.

Bản thân việc đóng trình duyệt hoặc mất kết nối từ máy trạm không làm dừng các
ứng dụng resident trên một node từ xa. Việc quản lý trực tiếp và theo dõi quan
sát cần kết nối được khôi phục. Các ứng dụng cũng vẫn phụ thuộc vào dữ liệu và
kết nối mạng của riêng chúng.

## Theo dấu một yêu cầu khởi chạy {#orchestrator-subsystem}

```mermaid
sequenceDiagram
  participant User as CLI / Console / agent
  participant Backend as Backend
  participant Owner as Resident owner
  participant App as Application
  User->>Backend: Start the selected project and stack
  Backend->>Backend: Check authority, configuration and release selection
  Backend->>Owner: Scoped launch request with current authority
  Owner->>Owner: Validate intent and launch generation
  Owner->>App: Start the selected runtime
  App-->>Owner: Process and declared readiness observations
  Owner-->>Backend: Observed execution result
  Backend-->>User: Result and release evidence
```

Orchestrator phân giải đồ thị ứng dụng được chọn và khởi chạy các tiến trình của
nó. Chế độ phát triển có thể biên dịch mã nguồn và theo dõi thay đổi; một bản phát
hành được chọn sẽ chạy artifact đã lưu giữ của nó. Một lần fork thành công, một
kiểm tra sức khỏe đạt yêu cầu và một bản phát hành được xác nhận là những khẳng
định khác nhau. Hãy dựa vào các quan sát kết quả thay vì coi một lệnh vừa gửi đi
là đã thành công.

## Kết nối tới node {#the-three-planes}

Netron cung cấp các hợp đồng RPC. Giao thức truyền tải và danh tính bên gọi quyết
định cách client tiếp cận chúng; một dịch vụ RPC của ứng dụng và API quản lý có
ranh giới thẩm quyền tách biệt.

### Socket quản lý cục bộ {#1-management-plane--unixomnitrondaemonsock}

Đường dẫn quản lý cục bộ thường là `~/.omnitron/daemon.sock`. Quyền trên hệ thống
tệp của nó giới hạn quyền truy cập chỉ cho tài khoản của thực thể đó. Quyền truy
cập socket cục bộ là đặc quyền cao; đừng chia sẻ nó với một tiến trình không đáng
tin cậy chỉ vì tiến trình đó chạy cục bộ.

### RPC từ xa {#2-public-tcp-plane--tcp00009700}

Trình lắng nghe TCP được cấu hình phục vụ các client từ xa đã xác thực. Thiết lập
host mặc định là `127.0.0.1`; một bản triển khai từ xa dùng được cần có cấu hình
listener và chính sách mạng có chủ đích. Xác thực RPC không phải là mã hóa đường
truyền: hãy cấu hình mạng an toàn hoặc lớp truyền tải bảo mật phù hợp với môi
trường triển khai.

### RPC từ trình duyệt {#3-http--ws-plane--http00009800}

Trong thiết lập Console được host tiêu chuẩn, nginx phục vụ gói web và proxy các
yêu cầu Netron HTTP và WebSocket tới backend. Với `httpPort: 9800`, Console công
khai chạy trên cổng `9800` và các cổng cầu nối của backend là `9801` và `9802`.
Hãy dùng [hướng dẫn cấu hình](./configuration.md) cho host và các cổng được chọn;
những con số này không ngầm định việc mở ra Internet công cộng.

### Xác thực và vai trò {#auth-model--three-roles}

Các vai trò `viewer`, `operator` và `admin` của daemon kiểm soát các phương thức
quản lý. Các endpoint xác thực có chính sách riêng. Các bước kiểm tra backend
giống hệt nhau đều được áp dụng bất kể yêu cầu xuất phát từ CLI, Console hay một
agent adapter. Xem [xác thực và RBAC](./auth-rbac.md).

## Khởi động, thay thế và khôi phục {#daemon-lifecycle}

Một lần khởi động resident sẽ thiết lập owner, guardian và backend được chọn,
đối soát ý định dự án bền vững và quan sát các ứng dụng. Một quá trình bàn giao
backend tương thích sẽ kiểm tra ứng viên, ghi lại checkpoint, chuyển giao quyền
điều khiển và xác minh khôi phục trong khi owner vẫn đang sống.

Một lần **cập nhật owner** sẽ dừng và tạo lại host thực thi ứng dụng. Kế hoạch
của nó phải nêu rõ các stack cần khởi động lại, những stack giữ nguyên trạng
thái dừng, hạ tầng cần giữ lại và các artifact trước đó cần cho việc khôi phục.
Việc rollback backend không thể hoàn tác một lần migration cơ sở dữ liệu ứng dụng.
Sự cố sập toàn bộ host đòi hỏi khôi phục lại host cùng dữ liệu bền vững của nó,
không chỉ đơn giản là kết nối lại Console.

### Danh tính tiến trình {#pid-manager}

Các tệp PID và bản ghi runtime riêng định danh các tiến trình cục bộ. Các thao
tác cũng gắn với danh tính owner, thế hệ thẩm quyền và bằng chứng runtime. Một
PID được cấp phát lại không được coi là bằng chứng cho thấy tiến trình trước đó
vẫn còn sống.

### Trạng thái bền vững {#state-store--statejson}

Trạng thái điều khiển được lưu trữ trên nền SQLite. Tệp `data/daemon-state.db`
của backend lưu các registry và ý định; phần thực thi resident có
`execution/state.db` riêng. Bộ chọn runtime có `runtime/state.db` tách biệt. Cơ
chế chuyển phát log sử dụng các journal riêng. Thiết lập `state.json` cũ là đường
dẫn nhập cho trạng thái kế thừa, không phải mô hình lưu trữ chuẩn hiện tại.

Ý định đã lưu cho biết thứ gì nên chạy. Các quan sát tiến trình cho biết thứ gì
thực sự đã được nhìn thấy. Một quan sát đã lưu không thể chứng minh tiến trình đó
hiện vẫn đang sống. Đừng xóa trạng thái điều khiển để xử lý một kết quả không rõ.

### Tác vụ định kỳ {#daemon-scheduler}

Các tác vụ chẩn đoán, sao lưu và đối soát theo lịch đều có chi phí thực thi và
tài nguyên riêng. Khâu xét duyệt cập nhật kiểm tra các thao tác đang dang dở trước
khi cho controller của chúng nghỉ. Công việc chạy dài cần thời gian thực thi có
giới hạn và kết quả được ghi nhận; chỉ riêng bộ đếm thời gian định kỳ không phải
là lập lịch bền vững.

## Hạ tầng giữ vòng đời tách biệt {#infrastructure-subsystem}

Backend phân giải các tài nguyên được khai báo và gọi nhà cung cấp hạ tầng của
chúng. Docker quản lý các container và volume; cơ sở dữ liệu tự quản lý các bản
ghi bền vững của riêng nó. Application owner quản lý việc thực thi ứng dụng.

Một lần khởi động lại ứng dụng đã được rà soát có thể giữ nguyên các container và
dữ liệu hiện có. Một thay đổi trong khai báo hạ tầng có thể đòi hỏi một lần cập
nhật container tách biệt. Hãy kiểm tra danh tính tài nguyên gốc, việc giữ lại
volume và khả năng khôi phục bản sao lưu trong kế hoạch thay vì giả định mọi lần
khởi động lại đều có tác dụng như nhau. Xem [hạ tầng](./infrastructure.md) và
[mức sẵn sàng phát hành](./release-readiness.md).

## Dịch vụ vận hành và Console {#built-in-rpc-services}

Các dịch vụ dự án, bản phát hành, sao lưu, tệp tin, terminal và giám sát phơi bày
các thao tác backend theo phạm vi quyền hạn. [Tài liệu tham khảo dịch vụ](./services-reference.md)
liệt kê các hợp đồng phương thức của chúng; mức độ khả dụng phụ thuộc vào vai trò
và cấu hình của daemon.

### Lưu trữ và phục vụ Console {#webapp-host}

Console là một client Prism/React. Phần frontend của nó có thể được thay thế độc
lập với bản phát hành ứng dụng, nhưng hợp đồng giữa frontend và backend vẫn phải
tương thích. Các bảng và thẻ sức khỏe trên đó hiển thị các quan sát từ backend,
bao gồm cả việc các quan sát đó có còn mới hay không.

## Theo dấu dữ liệu vận hành {#data-flow--log-shipping}

```mermaid
flowchart LR
  App["Application output"] --> Journal[("Local delivery journal")]
  Journal --> Files["Rotated log files"]
  Journal --> Backend["Backend collector"]
  Backend --> Store[("Configured log storage")]
  Store -.->|Optional fleet replication| Controller[("Your controller database")]
```

Các consumer tiếp nhận tự xác nhận tiến trình của riêng mình. Các bản ghi phải
được giữ lại cho đến khi các consumer bắt buộc xác nhận đã nhận. Do đó, một
collector bị mất kết nối có thể để lại hàng tồn đọng và tiêu tốn dung lượng đĩa.
Đây là dữ liệu vận hành nằm dưới chính sách lưu trữ của bạn, không phải luồng phân
tích bắt buộc gửi về nhà cung cấp.

### Số liệu {#data-flow--metrics-aggregation}

Các quan sát tiến trình đi vào lịch sử cục bộ và một outbox nhân bản. Controller
kéo các bản ghi đang chờ và lưu bền vững lịch sử thu được. Một biểu đồ cần phân
biệt được mẫu bị thiếu với giá trị 0 bình thường. [Hướng dẫn khả năng quan sát](./observability.md)
trình bày về thu thập, lưu giữ và chẩn đoán lưu trữ.

### Thẩm quyền cụm {#data-flow--leader-election-cluster-mode}

Khi được bật, PostgreSQL tuần tự hóa việc giành và gia hạn lease của controller.
Epoch của nó thuộc về thẩm quyền cụm và tách biệt với owner epoch cục bộ hiển
thị trong Console. Các bên nhận được hỗ trợ sẽ xác thực thẩm quyền trước khi thực
hiện các tác động được bảo vệ. Đây không phải là một quorum đồng thuận độc lập
hay một sự đảm bảo chung cho việc tự động chuyển đổi dự phòng. Xem
[thẩm quyền và cô lập tác động](./cluster.md#authority-and-effect-fencing).

### Lưu trữ điều khiển và lưu trữ ứng dụng {#database-and-diagnostics-boundaries}

Cơ sở dữ liệu của control-plane lưu trữ các thao tác và quan sát. Cơ sở dữ liệu
ứng dụng lưu trữ các bản ghi của ứng dụng đó. Hãy chọn đúng dự án và stack khi
chẩn đoán cơ sở dữ liệu; một cơ sở dữ liệu controller báo xanh không đồng nghĩa
rằng cơ sở dữ liệu của dự án có thể kết nối tới, đang khỏe mạnh hay đã được sao lưu.

## Ghép nối các mảnh ghép lại với nhau {#putting-it-together}

Hãy bắt đầu với [cấu hình](./configuration.md) và [mô hình dự án/stack](./projects.md),
sau đó chọn một [quy trình phát hành](./releases.md). Sử dụng [thay thế backend](./backend-handoff.md)
cho các bản cập nhật controller và quy trình chuyển đổi owner tách biệt của nó khi
cần thay đổi host thực thi. Tài liệu [thiết kế control-plane bền bỉ](./resilient-control-plane.md)
đánh dấu rõ ràng các đề xuất và khoảng trống năng lực; đó không phải danh sách
các cam kết đã được cung cấp sẵn bởi mọi bản cài đặt.
