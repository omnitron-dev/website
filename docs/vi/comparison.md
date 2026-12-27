---
sidebar_position: 2
id: "vi/comparison"
slug: "/vi/docs/comparison"
title: "So sánh với các giải pháp thay thế"
description: "Đánh giá kiến trúc Omnitron dựa trên các yêu cầu của một ứng dụng hiện có."
locale: "vi"
canonicalId: "comparison"
canonicalSha256: "10ab680a08779cda"
---

# So sánh với các giải pháp thay thế {#vs-alternatives}

Hãy sử dụng các yêu cầu của ứng dụng để so sánh các stack công nghệ. Các contract dưới đây mô tả chính Omnitron; chúng không xác định nguồn gốc thiết kế hay mối liên hệ lịch sử với bất kỳ dự án nào khác. Những API tương đồng không phải là bằng chứng của sự kế thừa.

Nếu bạn đang chuyển đổi từ một trong những công nghệ này, các [hướng dẫn chuyển đổi](./titan/migrations) sẽ trình bày chi tiết phần kỹ thuật thực thi. Trang này tập trung vào **mức độ phù hợp**.

## Bức tranh tổng thể {#the-big-picture}

Omnitron được tổ chức xoay quanh các trách nhiệm tách biệt:

```mermaid
flowchart TB
  Nexus["Nexus: dependency injection"] --> Titan["Titan: modules and lifecycle"]
  Titan --> Services["Application services"]
  Netron["Netron: typed RPC and transports"] --> Services
  Omnitron["Omnitron: supervision and control plane"] --> Titan
  Client["Application clients"] --> Netron
```

Titan kết hợp các provider và các lifecycle hook của ứng dụng. Netron mở ra các service method thông qua các transport được cấu hình. Omnitron quản lý các tiến trình của ứng dụng và cung cấp các operational API. Một ứng dụng Titan có thể chạy mà không cần Omnitron daemon. Xem [kiến trúc](./foundations/architecture.md) để nắm rõ ranh giới giữa các package.

## So sánh với NestJS {#vs-nestjs}

Khi đánh giá một ứng dụng đang sử dụng NestJS, hãy ánh xạ các contract của nó sang Titan một cách tường minh thay vì mặc định rằng các decorator có tên tương tự sẽ tương thích với nhau.

| Khía cạnh | Contract của Omnitron | Điểm cần kiểm tra khi chuyển đổi |
| --- | --- | --- |
| Injection | Các token, provider và scope của Nexus | Phạm vi hiển thị của provider và request context |
| Cấu trúc ứng dụng | Các Titan module và dynamic factory | Thứ tự khởi tạo và tắt ứng dụng |
| Công bố service | Các Netron service và public method | Client contract, transport và xác thực |
| Kiểm thử dữ liệu | Các validation decorator và schema của Titan | Kiểm tra dữ liệu đầu vào/đầu ra và chuyển đổi lỗi |
| Hạ tầng | [Các module Titan](./titan/modules) tùy chọn | Các tùy chọn thực tế, adapter và quyền sở hữu kết nối |
| Vận hành | Omnitron daemon tùy chọn | Cấu hình tiến trình và yêu cầu triển khai |

Không có bất kỳ sự xếp hạng nào về footprint hay throughput được ngụ ý ở đây. Hãy đo đạc cùng một workload với các dependency, transport và thiết lập production mà ứng dụng sẽ sử dụng.

### Chọn NestJS khi… {#pick-nestjs-when}

Việc giữ lại một ứng dụng NestJS hiện có giúp tránh phải chuyển đổi khi hành vi hiện tại của nó đã đáp ứng đủ các yêu cầu. Hãy kiểm kê các tích hợp và quy trình vận hành của ứng dụng trước khi ước tính chi phí thay thế.

### Chọn Omnitron khi… {#pick-omnitron-when}

Hãy đánh giá Titan khi ứng dụng cần các module/DI contract của nó, mô hình Netron service hoặc khả năng kiểm soát tiến trình của Omnitron. Hãy chạy thử một endpoint đại diện cùng luồng khởi động/tắt của nó trước khi chuyển đổi phần còn lại.

→ Chuyển đổi: [từ NestJS](./titan/migrations/from-nestjs.md)

## So sánh với tRPC {#vs-trpc}

Đối với một dự án đang dùng tRPC, hãy so sánh service contract và các yêu cầu phía client. Các Netron client sử dụng các TypeScript service interface dùng chung; cấu hình transport, xác thực và serialization vẫn là những phần tường minh của ứng dụng.

| Khía cạnh | Hướng tiếp cận Netron/Titan cần đánh giá |
| --- | --- |
| Contract | Các service interface dùng chung và public method |
| Transport | Các bản triển khai HTTP, WebSocket, TCP và Unix; kiểm tra tính năng cần thiết trên transport được chọn |
| Streaming | Các lời gọi streaming được hỗ trợ và hành vi hủy bỏ |
| Xác thực | Xác thực Netron được cấu hình kết hợp với phân quyền ở tầng ứng dụng |
| React client | Các provider, hook và query cache của `netron-react` |
| Cấu trúc server | Netron độc lập hoặc các service do Titan quản lý |

Xem [Netron](./titan/netron.md) và [tích hợp React](./frontend/netron/react.md). Đây là các lựa chọn về mặt kiến trúc, không phải cam kết tương thích với các API của tRPC.

### Chọn tRPC khi… {#pick-trpc-when}

Đối với một ứng dụng tRPC hiện có, hãy đánh giá xem việc thay đổi ranh giới RPC có giải quyết được một yêu cầu cụ thể nào hay không. Hãy tính cả các client hook, middleware, error contract và subscription vào chi phí chuyển đổi.

### Chọn Omnitron khi… {#pick-omnitron-when-1}

Hãy đánh giá Netron khi mô hình service hoặc transport bắt buộc của nó phù hợp với ứng dụng. Bổ sung Titan cho DI và quản lý lifecycle, sau đó chọn các infrastructure module theo hành vi mà chúng triển khai. Omnitron daemon là một lựa chọn vận hành tách biệt.

## So sánh với Fastify / Express / Hono {#vs-fastify--express--hono}

Hãy so sánh HTTP contract mà ứng dụng cần với service-method contract của Netron. Một API định hướng theo path và một RPC method interface có những yêu cầu khác nhau về client, xác thực và xử lý lỗi.

Omnitron không khẳng định lợi thế về throughput hay kích thước bundle so với các dự án này. Hãy sử dụng một benchmark có thể tái lập với cùng cấu hình routing, validation, serialization và kết nối trước khi đưa ra bất kỳ tuyên bố nào về hiệu năng.

### Chọn HTTP server khi… {#pick-the-http-server-when}

Hãy giữ nguyên ranh giới HTTP hiện tại khi các route và middleware của nó đã triển khai đầy đủ contract yêu cầu. Hãy tính đến các client bên ngoài vốn phụ thuộc vào path, status code, header và định dạng body.

### Chọn Omnitron khi… {#pick-omnitron-when-2}

Hãy đánh giá ranh giới Netron service khi các client có thể sử dụng các RPC method có kiểu dữ liệu chặt chẽ. Titan có thể quản lý các provider và lifecycle của service. Hãy kiểm thử riêng các hành vi HTTP tùy chỉnh ở những nơi ứng dụng vẫn cần đến chúng.

## So sánh với PM2 / systemd / Docker Compose {#vs-pm2--systemd--docker-compose}

Omnitron cung cấp khả năng giám sát tiến trình và các operational RPC API. Cấu hình, lifecycle của ứng dụng và cơ chế kiểm soát truy cập của nó phải được đánh giá đối chiếu với trình quản lý triển khai hiện có; sự tương đồng về trách nhiệm quản lý tiến trình không đồng nghĩa với việc dùng chung nguồn gốc thiết kế.

Hãy kiểm tra chính sách khởi động lại, thời hạn tắt tiến trình, cách truyền biến môi trường, xử lý log, giới hạn tài nguyên, tính bền vững và khả năng phục hồi sau sự cố trên đúng luồng triển khai thực tế. Việc một tùy chọn có mặt trong định nghĩa kiểu dữ liệu không chứng minh rằng nó được thực thi ở runtime.

### Chọn PM2 khi… {#pick-pm2-when}

Nếu hệ thống triển khai hiện tại đang sử dụng PM2, hãy kiểm kê các định nghĩa tiến trình và hành vi khởi động lại của nó trước khi thay thế. Xác nhận rằng một bản triển khai Omnitron vẫn bảo toàn được các đảm bảo vận hành cụ thể mà ứng dụng đang dựa vào.

### Chọn systemd khi… {#pick-systemd-when}

Đối với các bản triển khai do systemd quản lý, hãy tính đến thứ tự khởi chạy service, credential, quyền hạn và chính sách ở cấp độ host. Giám sát ứng dụng và quản lý OS service là hai trách nhiệm tách biệt hoàn toàn có thể cùng tồn tại.

### Chọn Docker Compose / k8s khi… {#pick-docker-compose--k8s-when}

Đối với các bản triển khai dựa trên container, hãy giữ các yêu cầu về mạng container, volume và điều phối một cách tường minh. Kiểm chứng cách process owner của Omnitron và trình điều phối container tương tác với nhau trong quá trình khởi động, khởi động lại và tắt.

### Chọn Omnitron khi… {#pick-omnitron-when-3}

Hãy đánh giá Omnitron khi ứng dụng cần các API đăng ký, kiểm soát tiến trình, kiểm tra trạng thái và vận hành của nó. Hãy chạy thử luồng triển khai và phục hồi thông thường; chỉ riêng một lời gọi RPC trực tiếp thành công không đủ để xác nhận khả năng giám sát tiến trình.

## So sánh với "modern TypeScript stack" điển hình {#vs-the-typical-modern-typescript-stack}

Ánh xạ từng trách nhiệm của ứng dụng một cách độc lập:

| Trách nhiệm | Package hoặc phần tích hợp do ứng dụng sở hữu |
| --- | --- |
| DI và lifecycle | Nexus và Titan |
| Service RPC | Netron |
| State phía React client | `netron-react` |
| UI component | Prism |
| Tích hợp cơ sở dữ liệu | `titan-database`, Kysely và Kysera |
| Xác thực JWT/resource token | `titan-auth`; các luồng đăng nhập/session/OAuth cần mã nguồn riêng của ứng dụng |
| Hạ tầng | Các Titan module được chọn cùng các adapter đã cấu hình của chúng |
| Vận hành tiến trình | Omnitron daemon và các client |

Việc kết hợp các package không tự động đấu nối xác thực, làm mới cache, health endpoint hay các telemetry backend bên ngoài. Hãy rà soát từng ranh giới tích hợp trong [bản đồ module](./titan/modules/module-map.mdx).

## Những đánh đổi thực tế {#honest-tradeoffs}

Việc sử dụng các package này đặt ra những contract mà ứng dụng phải tự làm chủ: các service interface, phạm vi hiển thị DI, hành vi transport và dọn dẹp lifecycle. Các adapter có thể sẽ cần thiết cho những cơ sở dữ liệu, nhà cung cấp thông báo hoặc telemetry sink hiện có.

Hãy kiểm tra trang tài liệu của từng module để nắm rõ hành vi đã được triển khai và các khoảng trống đã biết. Không có bất kỳ cam kết bao trùm nào rằng mọi tùy chọn được khai báo đều đang hoạt động, mọi backend đều có tính bền vững hay mọi decorator đều được tự động kết nối. Hiệu năng, footprint và mức độ phù hợp khi triển khai đều đòi hỏi bằng chứng thực nghiệm từ chính ứng dụng mục tiêu.

## Xem thêm {#see-also}

- [Chuyển đổi / từ NestJS](./titan/migrations/from-nestjs.md)
- [Chuyển đổi / từ Express](./titan/migrations/from-express.md)
- [Chuyển đổi / từ prom-client](./titan/migrations/from-prom-client.md)
- [Nguyên lý](./foundations/principles.md) — lý do stack này được thiết kế như vậy
- [Kiến trúc](./foundations/architecture.md) — cấu trúc phân lớp
