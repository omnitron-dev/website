---
sidebar_position: 2
id: "vi/omnitron/architecture"
slug: "/vi/docs/omnitron/architecture"
title: "Kiến trúc"
description: "Hướng dẫn minh họa về một node Omnitron, owner và guardian của node đó, quản lý fleet riêng, luồng dữ liệu và các ranh giới cập nhật."
locale: "vi"
canonicalId: "omnitron/architecture"
canonicalSha256: "66d8a820409a23ab"
---

# Bên trong một node. Trên toàn bộ fleet của bạn. {#inside-a-node-across-your-fleet}

Một **node** là một máy đang chạy một instance Omnitron. Một **stack** là tập hợp được chọn gồm các ứng dụng và hạ tầng cho một dự án. Máy trạm của bạn có thể quản lý các stack của chính nó và các node từ xa; một máy chủ quản lý chuyên dụng cũng có thể làm điều tương tự mà không phụ thuộc vào việc máy tính xách tay có đang mở hay không.

Control plane thuộc về hệ thống cài đặt của bạn. Không cần bất kỳ dịch vụ đám mây nào do Omnitron vận hành nằm giữa bạn và các máy đó. Xem [quyền riêng tư và quyền sở hữu](../foundations/privacy.md) để biết dữ liệu vận hành đi đâu, và [bản đồ full-stack](../foundations/architecture.md) để hiểu cách Titan, Netron, Prism và Lumen phối hợp xung quanh supervisor.

## Một node, ba nhiệm vụ riêng biệt {#component-map}

Trong **chế độ resident (resident mode)**, backend tiếp nhận các yêu cầu quản lý, owner giám sát các ứng dụng, và guardian giám sát backend. Việc tách riêng các nhiệm vụ này cho phép một bản cập nhật backend tương thích vẫn giữ nguyên được các tiến trình ứng dụng đang chạy.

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

Hình trụ trạng thái (state cylinder) gom nhóm nhiều kho lưu trữ khác nhau; đây không phải là một transaction dùng chung duy nhất. Mỗi thành phần sở hữu các bản ghi bền vững riêng của mình. Docker, PostgreSQL và dữ liệu ứng dụng đều có vòng đời riêng.

| Thành phần | Nhiệm vụ dễ hiểu | Không có nghĩa là |
| --- | --- | --- |
| **Backend** | Nhận lệnh, kiểm tra quyền hạn, quản lý dự án, bản phát hành và chẩn đoán | Tiến trình bắt buộc phải làm tiến trình cha của mọi ứng dụng |
| **Owner** | Nắm giữ các tiến trình ứng dụng, worker, pool và các tiến trình theo dõi phát triển | Tài khoản quản trị viên hoặc chủ sở hữu dự án |
| **Guardian** | Duy trì giám sát thế hệ backend được chọn và điều phối việc thay thế nó | Một máy thứ hai hoặc một cụm sẵn sàng cao |
| **Trình quản lý dịch vụ OS** | Giám sát độc lập owner và guardian trên máy chủ | Bảo vệ trước việc mất toàn bộ máy chủ hoặc ổ đĩa của nó |
| **Console** | Hiển thị các quan sát từ backend và gửi các yêu cầu đã được cấp quyền | Một nguồn trạng thái ứng dụng độc lập |

**Chế độ coupled (coupled mode)** mặc định giữ việc thực thi ngay trong tiến trình backend. Chế độ này không có khả năng thay thế backend mà vẫn giữ nguyên ứng dụng như chế độ resident. Việc bật chế độ resident ban đầu đòi hỏi phải khởi động lại ứng dụng. Cơ chế giám sát resident được quản lý hiện nhắm tới macOS và Linux. Hãy đọc [hợp đồng chuyển giao (handoff contract)](./backend-handoff.md) trước khi chọn hướng cập nhật.

## Khám phá các ranh giới lỗi {#failure-boundaries}

<RuntimeArchitecture hydrate="visible" locale="vi" />

Đây là các kịch bản minh họa, không phải kết nối trực tiếp tới các máy của bạn. Một kết nối điều khiển bị mất có nghĩa là **không xác định (unknown)**, chứ không phải là đã dừng. Thay thế owner là một thao tác tách biệt với việc chỉ thay thế backend và đòi hỏi một khoảng thời gian bảo trì ứng dụng.

## Đọc thẻ thực thi trong Console {#console-execution-card}

Đối với một thẻ như `Owner PID 12871 · epoch 134 · active`:

| Trường | Ý nghĩa | Cách sử dụng |
| --- | --- | --- |
| **Owner PID** | ID tiến trình của owner trên máy đó | Chẩn đoán tiến trình đó; chỉ riêng PID không phải là một định danh bền vững |
| **Epoch** | Một thế hệ của quyền cấp phép thực thi cục bộ giữa owner/controller | Phân biệt quyền hạn cũ với quyền cấp phép hiện đang được chấp nhận; đây không phải là phiên bản gói hay bộ đếm số lần khởi động lại ứng dụng |
| **Active** | Pha của quyền cấp phép điều khiển thực thi đó | Nó không chứng minh rằng mọi ứng dụng đều đang khỏe mạnh |
| **Independent OS supervision** | Owner và guardian có cơ chế giám sát dịch vụ cấp hệ điều hành riêng biệt | Một lần khởi động lại backend không nhất thiết phải kéo sập cây tiến trình ứng dụng |
| **Guardian PID** | Tiến trình cục bộ giám sát các thế hệ backend | Chẩn đoán việc giám sát backend tách biệt với việc giám sát ứng dụng |
| **Last owner observation** | Thời điểm gần nhất backend thu được một quan sát từ owner | Đánh giá độ mới của dữ liệu; một quan sát cũ không phải là bằng chứng cho thấy các tiến trình đã dừng |

Tên ứng dụng và tên stack do dự án của chúng tự chọn. Chúng không phải là các vai trò bổ sung trong sơ đồ này. Tình trạng sức khỏe ứng dụng, xác nhận bản phát hành và kết nối tới controller là các quan sát tách biệt nhau.

## Từ một máy trạm đến một fleet riêng {#cluster-subsystem}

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

Đây là các tùy chọn vị trí triển khai, không phải chỉ dẫn để tạo ra hai controller cạnh tranh nhau. Hãy chọn một kiến trúc topo controller và chính sách quyền hạn phù hợp. Một controller đặt trong DMZ cần các tuyến tường lửa tường minh tới các node đã đăng ký; bản thân việc đặt một máy chủ trong DMZ không tự tạo ra ranh giới bảo mật.

**Fleet** cung cấp danh mục tài nguyên và các thao tác từ xa. **Điều phối cụm (Cluster coordination)** tùy chọn cung cấp một lease quyền hạn được lưu trữ bằng PostgreSQL. Cả hai đều không tự động di chuyển cơ sở dữ liệu, di trú các tiến trình đang chạy sang máy chủ khác hoặc đảm bảo mọi thao tác đều an toàn khi mạng bị phân vùng. Mỗi thao tác đều cần kiểm tra quyền hạn ở phía nhận và có kết quả quan sát được. [Hướng dẫn cụm](./cluster.md) mô tả các hợp đồng đã được triển khai.

Việc đóng trình duyệt hoặc mất kết nối từ máy trạm tự thân nó không làm dừng các ứng dụng resident trên một node từ xa. Việc quản lý và quan sát trực tiếp đòi hỏi kết nối phải được khôi phục. Các ứng dụng cũng vẫn chịu sự phụ thuộc vào dữ liệu và mạng lưới của riêng chúng.

## Theo dõi một yêu cầu khởi chạy {#orchestrator-subsystem}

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

Orchestrator phân giải đồ thị ứng dụng đã chọn và khởi chạy các tiến trình của nó. Chế độ phát triển có thể biên dịch mã nguồn và theo dõi thay đổi; một bản phát hành được chọn sẽ chạy artifact đã lưu giữ của nó. Một lần fork thành công, một kiểm tra sức khỏe (health probe) đạt yêu cầu và một bản phát hành đã xác nhận là các khẳng định khác nhau. Hãy sử dụng các quan sát kết quả thay vì coi một lệnh đã gửi là thành công.

## Kết nối tới node {#the-three-planes}

Netron cung cấp các hợp đồng RPC. Giao thức truyền tải và danh tính bên gọi quyết định cách một client tiếp cận chúng; một dịch vụ RPC của ứng dụng và API quản lý có các ranh giới quyền hạn riêng biệt.

### Socket quản lý cục bộ {#1-management-plane--unixomnitrondaemonsock}

Đường dẫn quản lý cục bộ thông thường là `~/.omnitron/daemon.sock`. Quyền hệ thống tệp của nó giới hạn quyền truy cập cho tài khoản của instance. Quyền truy cập socket cục bộ là quyền đặc quyền; không chia sẻ nó cho một tiến trình không đáng tin cậy chỉ vì tiến trình đó chạy cục bộ.

### RPC từ xa {#2-public-tcp-plane--tcp00009700}

TCP listener được cấu hình phục vụ các client từ xa đã xác thực. Khi bỏ qua `host`, `effectiveBindHost()` mặc định là `127.0.0.1` cho `master` (vai trò mặc định) và `0.0.0.0` cho `slave`; một triển khai từ xa sử dụng được cần có listener và chính sách mạng được thiết lập có chủ đích. Xác thực RPC không phải là mã hóa đường truyền: hãy cấu hình mạng an toàn hoặc lớp truyền tải bảo mật phù hợp với môi trường triển khai.

### RPC trên trình duyệt {#3-http--ws-plane--http00009800}

Trong thiết lập Console lưu trữ tiêu chuẩn, nginx phục vụ gói web và proxy các yêu cầu Netron HTTP và WebSocket tới backend. Với `httpPort: 9800`, Console công khai nằm trên cổng `9800` và các cổng cầu nối backend là `9801` và `9802`. Sử dụng [hướng dẫn cấu hình](./configuration.md) cho host và các cổng được chọn; các con số này không quy định việc phải mở công khai ra Internet.

### Xác thực và vai trò {#auth-model--three-roles}

Các vai trò `viewer`, `operator` và `admin` của daemon kiểm soát các phương thức quản lý. Các endpoint xác thực có chính sách riêng. Các bước kiểm tra backend giống hệt nhau đều được áp dụng bất kể yêu cầu xuất phát từ CLI, Console hay một agent adapter. Xem [xác thực và RBAC](./auth-rbac.md).

## Khởi động, thay thế và khôi phục {#daemon-lifecycle}

Một lần khởi động resident sẽ thiết lập owner, guardian và backend được chọn, đối soát ý định dự án bền vững và quan sát các ứng dụng. Một lần chuyển giao backend tương thích sẽ kiểm tra bản ứng viên, ghi nhận checkpoint, chuyển giao quyền điều khiển và xác minh quá trình khôi phục trong khi owner vẫn đang chạy.

Một bản **cập nhật owner** sẽ dừng và tạo lại máy chủ thực thi ứng dụng. Kế hoạch cập nhật phải nêu rõ các stack cần khởi động lại, các stack cần giữ nguyên trạng thái dừng, hạ tầng cần giữ lại và các artifact trước đó cần thiết để khôi phục. Một lần rollback backend không thể hoàn tác một bản di trú cơ sở dữ liệu của ứng dụng. Sự cố sập toàn bộ máy chủ đòi hỏi phải khôi phục máy chủ và dữ liệu bền vững của nó, chứ không chỉ kết nối lại Console.

### Danh tính tiến trình {#pid-manager}

Các tệp PID và bản ghi runtime riêng biệt giúp nhận diện các tiến trình cục bộ. Các thao tác cũng gắn với danh tính owner, thế hệ quyền hạn và bằng chứng runtime. Một PID được tái sử dụng không bao giờ được coi là bằng chứng cho thấy tiến trình trước đó vẫn còn sống.

### Trạng thái bền vững {#state-store--statejson}

Trạng thái điều khiển được lưu trữ dựa trên SQLite. Tệp `data/daemon-state.db` của backend lưu các registry và ý định; quá trình thực thi resident có tệp `execution/state.db` riêng. Trình chọn runtime có tệp `runtime/state.db` riêng biệt. Việc gửi log sử dụng các journal riêng. Thiết lập `state.json` cũ là đường dẫn nhập cho trạng thái kế thừa, không phải mô hình lưu trữ chuẩn xác hiện tại.

Ý định được lưu trữ cho biết thứ gì nên chạy. Quan sát tiến trình cho biết thứ gì thực sự đã được nhìn thấy. Một quan sát đã lưu không thể chứng minh một tiến trình hiện tại vẫn đang sống. Không xóa trạng thái điều khiển để giải quyết một kết quả không xác định.

### Công việc định kỳ {#daemon-scheduler}

Các tác vụ chẩn đoán, sao lưu và đối soát định kỳ có chi phí thực thi và tài nguyên riêng. Bước kiểm tra tiếp nhận cập nhật sẽ kiểm tra các thao tác đang dang dở trước khi cho controller của chúng ngừng hoạt động. Các công việc chạy dài cần có giới hạn thực thi rõ ràng và một kết quả được ghi nhận; chỉ riêng một bộ hẹn giờ định kỳ không phải là lập lịch bền vững.

## Hạ tầng giữ một vòng đời riêng {#infrastructure-subsystem}

Backend phân giải các tài nguyên đã khai báo và gọi nhà cung cấp hạ tầng của chúng. Docker quản lý các container và volume; cơ sở dữ liệu quản lý các bản ghi bền vững của riêng nó. Application owner quản lý việc thực thi ứng dụng.

Một lần khởi động lại ứng dụng đã được rà soát có thể giữ lại các container và dữ liệu hiện có. Một thay đổi trong khai báo hạ tầng có thể đòi hỏi một bản cập nhật container riêng biệt. Hãy kiểm tra danh tính tài nguyên gốc, việc giữ lại volume và khả năng khôi phục bản sao lưu trong kế hoạch thay vì mặc định rằng mọi lần khởi động lại đều có tác dụng như nhau. Xem [hạ tầng](./infrastructure.md) và [mức độ sẵn sàng phát hành](./release-readiness.md).

## Dịch vụ vận hành và Console {#built-in-rpc-services}

Các dịch vụ dự án, phát hành, sao lưu, tệp, terminal và giám sát cung cấp các thao tác backend theo phạm vi. [Tài liệu tham chiếu dịch vụ](./services-reference.md) liệt kê các hợp đồng phương thức của chúng; tính khả dụng phụ thuộc vào vai trò daemon và cấu hình.

### Lưu trữ và phục vụ Console {#webapp-host}

Console là một client Prism/React. Frontend của nó có thể được thay thế độc lập với một bản phát hành ứng dụng, nhưng hợp đồng giữa frontend và backend phải vẫn tương thích. Các bảng và thẻ trạng thái sức khỏe của nó hiển thị các quan sát từ backend, bao gồm cả việc các quan sát đó có còn mới hay không.

## Theo dõi dữ liệu vận hành {#data-flow--log-shipping}

```mermaid
flowchart LR
  App["Application output"] --> Journal[("Local delivery journal")]
  Journal --> Files["Rotated log files"]
  Journal --> Backend["Backend collector"]
  Backend --> Store[("Configured log storage")]
  Store -.->|Optional fleet replication| Controller[("Your controller database")]
```

Các consumer tiếp nhận dữ liệu tự xác nhận tiến độ của riêng mình. Các bản ghi phải được giữ lại cho đến khi các consumer bắt buộc xác nhận đã nhận. Do đó, một collector bị mất kết nối có thể để lại tồn đọng và tiêu tốn dung lượng đĩa. Đây là dữ liệu vận hành thuộc chính sách lưu trữ của bạn, không phải một luồng phân tích bắt buộc gửi về nhà cung cấp.

### Số liệu {#data-flow--metrics-aggregation}

Các quan sát tiến trình đi vào lịch sử cục bộ và một replication outbox. Controller kéo các bản ghi đang chờ và lưu trữ bền vững lịch sử thu được. Một biểu đồ nên phân biệt rõ giữa các mẫu bị thiếu với giá trị bằng không khỏe mạnh. [Hướng dẫn khả năng quan sát](./observability.md) trình bày về thu thập, lưu giữ và chẩn đoán lưu trữ.

### Quyền hạn cụm {#data-flow--leader-election-cluster-mode}

Khi được bật, PostgreSQL tuần tự hóa việc chiếm giữ và gia hạn lease của controller. Epoch của nó thuộc về quyền hạn cụm và tách biệt với owner epoch cục bộ hiển thị trên Console. Các bên nhận được hỗ trợ sẽ xác thực quyền hạn trước khi thực hiện các hiệu ứng được bảo vệ. Đây không phải là một quorum đồng thuận độc lập hay một đảm bảo chung cho việc tự động chuyển đổi dự phòng. Xem [quyền hạn và hàng rào hiệu ứng](./cluster.md#authority-and-effect-fencing).

### Lưu trữ điều khiển và lưu trữ ứng dụng {#database-and-diagnostics-boundaries}

Cơ sở dữ liệu control-plane lưu trữ các thao tác và quan sát. Cơ sở dữ liệu ứng dụng lưu trữ các bản ghi của chính ứng dụng đó. Hãy chọn đúng dự án và stack khi chẩn đoán cơ sở dữ liệu; một cơ sở dữ liệu controller có trạng thái xanh không chứng minh được rằng cơ sở dữ liệu của dự án có thể truy cập được, khỏe mạnh hoặc đã được sao lưu.

## Kết hợp các mảnh ghép lại với nhau {#putting-it-together}

Bắt đầu với [cấu hình](./configuration.md) và [mô hình dự án/stack](./projects.md), sau đó chọn một [quy trình phát hành](./releases.md). Sử dụng [thay thế backend](./backend-handoff.md) cho các bản cập nhật controller và quy trình chuyển tiếp owner riêng biệt của nó khi cần phải thay đổi máy chủ thực thi. [Thiết kế control-plane bền bỉ](./resilient-control-plane.md) đánh dấu rõ ràng các đề xuất và khoảng trống năng lực; đó không phải là danh sách các đảm bảo đã được cung cấp sẵn bởi mọi hệ thống cài đặt.
