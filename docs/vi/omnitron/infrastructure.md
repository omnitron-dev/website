---
sidebar_position: 8
id: "vi/omnitron/infrastructure"
slug: "/vi/docs/omnitron/infrastructure"
title: "Hạ tầng"
description: "Cấp phát khai báo cho Postgres / Redis / S3 / container tùy chỉnh."
locale: "vi"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "91d608ed3c01e882"
---

# Hạ tầng {#infrastructure}

Omnitron xem hạ tầng là **các phụ thuộc khai báo của ứng dụng**. Một ứng dụng khai báo những gì nó cần (cơ sở dữ liệu Postgres, một instance Redis, một blockchain daemon tùy chỉnh, bất cứ thứ gì). Stack sở hữu sẽ cấp phát các dịch vụ còn thiếu, phân giải các tham số kết nối và chèn chúng khi ứng dụng khởi động. Một bản phân bổ node hoặc stack do bên ngoài quản lý sẽ sử dụng các thiết lập kết nối tường minh mà không cấp phát thêm bản sao nào khác của các dịch vụ đó.

Sử dụng [không gian làm việc topology](./topology.md) để kiểm tra vị trí triển khai và các ràng buộc kết nối. Việc sửa chữa liên node, phân bổ theo tài nguyên và phục hồi dữ liệu tuân theo [thiết kế control-plane](./resilient-control-plane.md); bản thân việc cấp phát container đơn lẻ không thực thi các đảm bảo đó.

Đã kiểm chứng dựa trên `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — dịch vụ điều phối
- `service-resolver.ts` — chọn provider phù hợp cho từng stack
- `container-runtime.ts` — provider Docker
- `stack-infra-manager.ts` — vòng đời theo từng stack
- `server-registry.ts` — registry kết nối bare-metal
- `config-normalizer.ts` — xác thực schema
- `host-ingress.service.ts` — Vòng đời host ingress dùng chung
- `host-ingress-config.ts` — Cấu hình host gateway
- `infrastructure-gate.ts` — rào cản sẵn sàng (chặn khởi động ứng dụng cho đến khi các phụ thuộc khỏe mạnh)
- `phantom-endpoint-janitor.ts` — Dọn dẹp các phân giải chết
- `presets/` — các preset tích hợp sẵn (postgres, redis, minio, openresty, tor)
- `runtime/` — Các hợp đồng runtime của provider
- `types.ts` — các kiểu công khai
:::

## Hai tầng khai báo {#two-layers-of-declaration}

| Tầng | Bạn khai báo gì | Ở đâu |
| ---- | --------------- | ----- |
| **Hệ sinh thái** | Những dịch vụ nào tồn tại cho toàn bộ dự án | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Ứng dụng** | Ứng dụng cụ thể này cần gì | `config/default.json` → `omnitron: { ... }` |

Tầng hệ sinh thái nói rằng "chúng ta chạy Postgres ở cổng 5432 với các cơ sở dữ liệu này"; tầng ứng dụng nói rằng "tôi cần truy cập vào cơ sở dữ liệu `main` với các biến môi trường này". Bộ phân giải (resolver) sẽ nối hai tầng lại với nhau.

## Quyền sở hữu hạ tầng {#infrastructure-ownership}

Quá trình phát hiện phụ thuộc chỉ trả lời câu hỏi một ứng dụng cần gì. Nó không cấp quyền cho mọi node được phép cấp phát phụ thuộc đó hay chạy các migration của nó. Thuộc tính `infrastructureOwnership` của một stack khai báo trách nhiệm đó:

| Chế độ | Trách nhiệm |
| ------ | ----------- |
| `stack` (mặc định) | Stack hợp nhất các yêu cầu phát hiện được với các khai báo hạ tầng, cấp phát dịch vụ và sở hữu các migration của chúng |
| `controller` | Một bản phân bổ node cục bộ được tạo tự động sẽ khởi chạy ứng dụng bằng các thiết lập kết nối do controller cung cấp; `managedOrigin` của nó xác định dự án/stack nguồn |
| `external` | Stack khởi chạy ứng dụng dựa trên các dịch vụ hiện có được cấu hình tường minh; một đơn vị vận hành bên ngoài sở hữu việc cấp phát và migration |

Các bản phân bổ được tạo tự động bao gồm đồng thời cả hai trường:

```typescript
stacks: {
  deployed: {
    type: 'local',
    apps: ['api'],
    infrastructureOwnership: 'controller',
    managedOrigin: { project: 'sample', stack: 'test' },
  },
}
```

Controller vẫn chịu trách nhiệm cho hạ tầng của stack nguồn. Việc khởi động lại bản phân bổ node của nó không được diễn giải lại các yêu cầu ứng dụng thành các container `sample/deployed` mới, không được thay thế các endpoint cơ sở dữ liệu/Redis mặc định hoặc chạy lại migration. Bản phân bổ được tạo giữ nguyên cấu hình ứng dụng đã phân giải và ràng buộc nguồn tường minh của nó. Cơ chế này chi phối các giai đoạn cấp phát và migration của Omnitron; các hook khởi động do ứng dụng sở hữu vẫn tuân theo cấu hình riêng của ứng dụng và phải tôn trọng cùng chính sách sở hữu đó.

Các chế độ không sở hữu chỉ áp dụng cho các bản phân bổ ứng dụng cục bộ, không áp dụng cho stack remote/cluster của controller. Chúng từ chối các khai báo hạ tầng ở cấp stack và `serviceOverrides`, đồng thời bỏ qua các giá trị mặc định của hệ sinh thái thuộc về các stack khác; hãy cung cấp kết nối ứng dụng một cách tường minh. Một stack sở hữu vẫn có thể sử dụng các ghi đè external theo từng dịch vụ khi chỉ một số phụ thuộc là bên ngoài. Thông tin chẩn đoán quyền sở hữu phân biệt rõ các trường hợp này với tình trạng Docker daemon không khả dụng. Trạng thái sẵn sàng của dịch vụ bên ngoài vẫn là **unknown** cho đến khi khả năng truy cập endpoint, thông tin xác thực và schema được xác minh bằng các kiểm tra phù hợp; việc bỏ qua cấp phát không phải là bằng chứng cho thấy cơ sở dữ liệu đã sẵn sàng.

Thao tác làm mới quyền sở hữu có thể giải phóng các monitor nội tiến trình đã lỗi thời khi một stack chuyển sang trạng thái không sở hữu. Nó không dừng hoặc xóa container, không thay đổi volume hay chạy migration. Một bản phân bổ kế thừa có `managedOrigin` nhưng không có chế độ sở hữu tường minh sẽ fail-closed cho đến khi được migrate. Một cấu hình được tạo cũ hơn không có ràng buộc không thể được nhận diện chỉ từ tên của nó; nó cần một ràng buộc nguồn đã kiểm toán và runtime tương thích. Bộ sinh mới không tự động sửa ngược các node đang chạy.

Lệnh dừng bảo trì với `--keep-infrastructure` cũng giữ lại một chính sách bảo tồn bền vững. Thao tác khởi động bảo tồn đã được rà soát sẽ kiểm tra lại các tài nguyên gốc hiện có mà không cấp phát hay chạy lại thiết lập và migration. Khởi động thông thường và tự động khởi động không thể vượt qua chính sách đó. Hãy làm theo [hướng dẫn rà soát khởi động bảo tồn](./cli.md#restart-with-preserved-infrastructure) khi tiếp tục bản phát hành được giữ lại; chỉ chọn đối chiếu được rà soát riêng khi các thay đổi đó là có chủ đích.

## Trạng thái sẵn sàng bao gồm thiết lập dịch vụ bắt buộc {#readiness-includes-required-service-setup}

Một container đang chạy, một kiểm tra sức khỏe gốc thành công, và việc thiết lập dịch vụ đã hoàn tất là ba sự kiện tách biệt. Omnitron lưu giữ cả ba. Một preset có `postProvision` phải hoàn tất thành công trước khi hạ tầng chuyển sang trạng thái sẵn sàng. Việc tạo cơ sở dữ liệu PostgreSQL cùng các extension bắt buộc, và việc tạo bucket MinIO với quyền truy cập ẩn danh bị vô hiệu hóa, đều là thiết lập bắt buộc. Thành công một phần không cho phép stack báo cáo trạng thái sẵn sàng; chẩn đoán sẽ chỉ rõ khai báo bị lỗi.

Sử dụng `omnitron infra status --stack <project>/<stack>` hoặc `omnitron stack status <project> <stack>` để xem trạng thái thiết lập và lý do. Console hiển thị cùng bằng chứng này trong mục Containers và hạ tầng của stack. Cột sức khỏe Docker vẫn là kết quả kiểm tra gốc; nó có thể hiển thị `healthy` ngay bên cạnh một thiết lập bị lỗi. `pending` nghĩa là thiết lập chưa hoàn tất, `ready` xác nhận đã hoàn tất cho thế hệ container được quan sát, và `failed` kèm theo lý do. Khi không có quan sát thiết lập, trạng thái là **chưa được xác minh**; một daemon cũ hơn hoặc danh sách chỉ lấy từ lớp gốc không thể chứng minh thiết lập đã thành công. Khi daemon cục bộ không khả dụng, lệnh `infra status` không giới hạn phạm vi sẽ gắn nhãn dữ liệu chỉ từ lớp gốc.

Khi không có `--stack`, bảng kiểm kê bao phủ máy hiện tại. Với `--stack example/dev`, controller phân giải dự án và stack công khai, sau đó chọn các container cục bộ theo các nhãn sở hữu đã đăng ký của chúng. Đối với một stack từ xa hoặc cluster, kết quả đến từ các node của nó. Một node báo cáo không có dịch vụ nào được phân biệt riêng với một node chưa báo cáo bảng kiểm kê của nó. Độ phủ theo node không đầy đủ sẽ trả về mã thoát khác 0 và giữ lại các dòng từ những node có phản hồi. Nếu controller không thể phân giải stack được yêu cầu, lệnh sẽ báo lỗi.

Thiết lập bị lỗi được thử lại với khoảng lùi có giới hạn trong khi kiểm tra sức khỏe gốc vẫn cho phép. Quá trình này không khởi động lại một container đang khỏe mạnh. Định danh container mới, thời điểm khởi động lại hoặc các khai báo thiết lập thay đổi sẽ làm mất hiệu lực xác nhận trước đó. Quá trình bàn giao backend bảo toàn các quan sát này; việc thăm dò lớp gốc không thể xóa bỏ trạng thái thiết lập bị lỗi. Một backend cũ hơn sẽ không thực thi các chẩn đoán thiết lập mới này sau khi rollback.

Các hook preset tùy chỉnh phải có tính lũy đẳng (idempotent) và ném lỗi khi bất kỳ bước bắt buộc nào thất bại. Các extension PostgreSQL phải tồn tại trong image được chọn. Các lần thử lại thiết lập MinIO sẽ khôi phục `anonymous=none` ngay cả đối với bucket được tạo bởi cấu hình cũ hơn. Lỗi thiết lập sử dụng chẩn đoán Titan và ẩn các thông tin xác thực dịch vụ đã biết trước khi giới hạn độ dài văn bản. Kết quả sẵn sàng hạ tầng không chứng thực cho migration schema của ứng dụng, các dịch vụ bên ngoài hay sức khỏe đầu cuối của ứng dụng; những thành phần đó có các kiểm tra riêng biệt.

Kiểm tra hồi quy gốc `node test/runtime/preset-readiness.mjs dist` (chạy từ `apps/omnitron` sau khi build) yêu cầu các image preset PostgreSQL và MinIO đã được cache sẵn. Nó chỉ tạo các container riêng tư không có mạng hoặc cổng công khai, giới hạn CPU/bộ nhớ và dữ liệu lưu trên bộ nhớ, đồng thời xóa chính xác các container đó sau khi chạy xong.

## Tầng hệ sinh thái — `InfrastructureConfig` {#ecosystem-layer--infrastructureconfig}

```typescript
// omnitron.config.ts
export default defineEcosystem({
  // ...
  infrastructure: {
    services: {
      db:      { preset: 'postgres', config: { databases: { main: {}, ledger: {} } } },
      cache:   { preset: 'redis' },
      storage: { preset: 'minio', config: { buckets: ['uploads'] } },
      gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    },
  },
});
```

Hỗ trợ hai dạng cho mỗi mục:

- **Viết tắt preset** — `{ preset: 'postgres', config?: {...} }`. Registry preset sẽ mở rộng thành một `IServiceRequirement` đầy đủ.
- **Yêu cầu đầy đủ** — đối tượng `IServiceRequirement` trực tiếp dành cho các dịch vụ tùy chỉnh.

### Các preset tích hợp sẵn {#built-in-presets}

| Preset | Loại | Cổng mặc định | Ghi chú |
| ------ | ---- | ------------- | ------- |
| `postgres` | database | `5432` | Có thể cấu hình extension, cơ sở dữ liệu, phiên bản |
| `redis` | cache | `6379` | Có thể cấu hình chính sách maxmemory |
| `minio` | storage | `9000` (API), `9001` (console) | Các bucket, hạn mức, public/private |
| `openresty` | gateway | `8080` | Mount `configDir`, Lua hỗ trợ hot-reload |
| `tor` | daemon | tùy cấu hình | Hỗ trợ hidden service |

Các preset được đánh phiên bản: việc nâng phiên bản omnitron có thể thay đổi các giá trị mặc định của preset, nhưng mỗi dự án tự ghim cấu hình hệ sinh thái riêng của mình.

### Cấu trúc cũ {#legacy-shape}

```typescript
infrastructure: {
  postgres:   { ... },
  redis:      { ... },
  minio:      { ... },
  gateway:    { ... },
  tor:        { ... },
  containers: { my-service: { ... } },
}
```

Vẫn hoạt động để tương thích ngược, nhưng map `services: { ... }` hợp nhất là dạng chuẩn mực cho về sau.

## Tầng ứng dụng — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

Trong tệp `config/default.json` của mỗi ứng dụng:

```json
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "s3":       { "bucket": "uploads", "quota": "10gb" },
    "services": {
      "discovery":     true,
      "notifications": true
    },
    "infrastructure": {
      "search": {
        "type": "daemon",
        "ports": { "http": 9200 },
        "env":   { "SEARCH_URL": "http://${host}:${port:http}" },
        "docker": { "image": "elasticsearch:8.11.0" }
      }
    }
  }
}
```

Bộ phân giải hợp nhất cấu hình này với khai báo ở cấp hệ sinh thái và tạo ra phần chèn biến môi trường cho từng ứng dụng.

### Giá trị boolean viết tắt {#shorthand-booleans}

| Khai báo | Tác dụng |
| -------- | -------- |
| `"database": true` | Tự động tạo một cơ sở dữ liệu cho ứng dụng này trong Postgres dùng chung; chèn `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Gợi ý dialect (kiến trúc preset hỗ trợ các lựa chọn thay thế; hiện tại chỉ có `postgres` được tích hợp sẵn) |
| `"redis": true` | Tự động gán một chỉ mục Redis DB trong container Redis dùng chung; chèn `REDIS_URL` |
| `"s3": true` | Bucket mặc định trên MinIO dùng chung (được build từ MinIO Dockerfile đi kèm trừ khi được ghim qua `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket có tên kèm hạn mức dung lượng |

`database.dedicated` và `redis.dedicated` có tồn tại trên interface TypeScript để tương thích trong tương lai nhưng **không được đọc** bởi bộ phân giải — mọi ứng dụng trong một stack đều dùng chung một container PostgreSQL (tách riêng cơ sở dữ liệu) và một container Redis (tách riêng chỉ mục DB). Hãy sử dụng một stack riêng hoặc một host `serviceOverrides.external` tường minh khi ứng dụng yêu cầu một máy chủ tách biệt.

### Hạ tầng tùy chỉnh {#custom-infrastructure}

Đối với các ứng dụng cần hạ tầng ngoài các preset, hãy khai báo một `IServiceRequirement` đầy đủ dưới `infrastructure: { <name>: {...} }`.

## `IServiceRequirement` — cấu trúc tổng quát {#iservicerequirement--the-universal-shape}

```typescript
interface IServiceRequirement {
  description?: string;
  type?: 'database' | 'cache' | 'daemon' | 'gateway' | 'storage' | 'sidecar' | 'tool';

  // Named ports this service exposes
  ports: Record<string, number>;

  // Env vars to inject INTO THE APP (not the service container)
  env: Record<string, string>;

  // Optional health check definition
  healthCheck?: IServiceHealthCheck;

  // Other services this service depends on
  dependsOn?: string[];

  // Secrets injected via ${secret:name} templates
  secrets?: Record<string, string | SecretRef>;

  // Docker provisioning (dev/test)
  docker?: IDockerServiceConfig;

  // Bare-metal provisioning (prod)
  bareMetal?: IBareMetalServiceConfig;

  version?:        string;
  networkMode?:    string;       // 'regtest' | 'testnet' | 'mainnet' | custom
  critical?:       boolean;      // default true; app blocks on this
  startupTimeout?: number;       // default 120 000
}
```

### Tạo mẫu biến môi trường {#env-variable-templating}

Các giá trị `env` hỗ trợ ba placeholder mẫu:

| Mẫu | Phân giải thành |
| --- | --------------- |
| `${host}` | Tên host / IP do bộ cấp phát phân giải |
| `${port:<name>}` | Cổng đã phân giải cho cổng được đặt tên tương ứng |
| `${secret:<name>}` | Giá trị secret đã giải mã tại thời điểm chạy |

Ví dụ:

```json
{
  "infrastructure": {
    "search": {
      "type": "daemon",
      "ports": { "http": 9200 },
      "env": {
        "SEARCH_URL":      "http://${host}:${port:http}",
        "SEARCH_API_KEY":  "${secret:searchApiKey}"
      },
      "docker": { "image": "elasticsearch:8.11.0" }
    }
  }
}
```

Ứng dụng nhận được giá trị nguyên văn `SEARCH_URL=http://localhost:9200` và `SEARCH_API_KEY=<decrypted value>` khi khởi động.

### Chế độ mạng {#network-modes}

`networkMode` cho phép một khai báo cấp phát khác nhau tùy theo môi trường:

```json
{
  "ledger-daemon": {
    "type": "daemon",
    "ports": { "rpc": 18443 },
    "env":   { "LEDGER_URL": "http://${host}:${port:rpc}" },
    "docker": {
      "variants": {
        "regtest": { "image": "ledger:latest", "command": ["--regtest"] },
        "testnet": { "image": "ledger:latest", "command": ["--testnet"] },
        "mainnet": { "image": "ledger:latest", "command": ["--mainnet"] }
      }
    }
  }
}
```

Thiết lập `networkMode` ở cấp stack hoặc qua biến môi trường; bộ phân giải sẽ chọn biến thể tương ứng.

## Luồng cấp phát {#provisioning-flow}

```mermaid
sequenceDiagram
  participant A as App declaration
  participant E as Ecosystem config
  participant R as Resolver
  participant CR as Container runtime
  participant SR as Server registry
  participant G as Infrastructure gate
  participant App as App process

  A->>R: merge app + ecosystem declarations
  E->>R: stack-level overrides
  R->>R: pick provider per service (docker vs bare-metal)
  alt provider = docker
    R->>CR: provision container
    CR->>CR: pull image, create network, start container
    CR-->>R: ContainerState
  else provider = bare-metal
    R->>SR: connect to declared server
    SR-->>R: connection info
  end
  R->>R: build env map (resolve ${host} / ${port:name} / ${secret:name})
  R->>G: signal service ready
  G->>App: release start gate
  App->>App: receives env, connects to infrastructure
```

**Infrastructure gate** (`infrastructure-gate.ts`) chặn quá trình khởi động ứng dụng cho đến khi mọi dịch vụ có `critical: true` đều khỏe mạnh. Các dịch vụ không thiết yếu được xử lý theo cơ chế nỗ lực tối đa (best-effort).

## Ghi đè ở cấp stack {#stack-level-overrides}

```typescript
stacks: {
  dev: {
    type: 'local',
    serviceOverrides: {
      // All apps using 'search' connect to a dev cluster:
      search: { external: { host: '10.0.1.5', ports: { http: 9200 } } },
    },
  },
  prod: {
    type: 'cluster',
    serviceOverrides: {
      // Use specific image in prod:
      search: { docker: { image: 'elasticsearch:8.11.0-secured' } },
    },
  },
}
```

Cấu trúc `IServiceOverride`:

- `external: { host, ports }` — tắt cấp phát, trỏ tới một máy chủ hiện có.
- `docker: { ... }` — ghi đè cấu hình Docker.
- `bareMetal: { ... }` — ghi đè cấu hình bare-metal.
- `disabled: true` — bỏ qua hoàn toàn dịch vụ này cho stack hiện tại.

Các bản ghi đè cũng có thể giới hạn phạm vi theo từng ứng dụng bằng cách dùng khóa `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Provider Docker {#docker-provider}

Docker là mặc định cho các stack `dev` / `test`. Provider sẽ:

1. Pull image (nếu chưa có cục bộ).
2. Tạo container network nếu còn thiếu.
3. Khởi động container với các ports / volumes / env đã khai báo.
4. Poll healthcheck của Docker cho đến khi healthy (hoặc hết `startupTimeout`).
5. Báo cáo `ContainerState` cho resolver.

Vòng đời container được đối soát liên tục — provider định kỳ
xác minh các service đã khai báo khớp với các container đang chạy. Các container
bị lệch cấu hình (drifted) sẽ được khởi động lại; các container mồ côi (orphaned) sẽ bị xóa bỏ.

### `IDockerServiceConfig` {#idockerserviceconfig}

```typescript
interface IDockerServiceConfig {
  image?:        string;                              // required unless `build` given
  build?:        { context: string; dockerfile?: string; args?: Record<string,string>; tag?: string };
  portMappings?: Record<string, number>;              // host-port overrides, keyed by port name
  bindHost?:     string;                              // default '127.0.0.1'
  environment?:  Record<string, string>;              // env for the SERVICE container
  volumes?:      Record<string, string | IVolumeMount>; // name → mount path | full spec
  command?:      string[];
  entrypoint?:   string[];
  user?:         string;
  healthCheck?:  ContainerHealthCheck;
  resources?:    ResourceLimits;
  restart?:      string;                              // default 'unless-stopped'
  shmSize?:      string;
  network?:      string | IDockerNetworkConfig;
  extraHosts?:   string[];                            // e.g. 'host.docker.internal:host-gateway'
  labels?:       Record<string, string>;
  variants?:     Record<string, Partial<IDockerServiceConfig>>;   // for networkMode
}
```

Lưu ý `volumes` là một **map** (`name → path | spec`), không phải mảng,
và biến môi trường của container là `environment` (không phải `env`). Không có
trường `privileged` / `capabilities`.

### Giới hạn tài nguyên container {#container-resource-limits}

`docker.resources` áp dụng cho các container service và các ứng dụng Docker thông qua
cùng một bộ cấp phát:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Kích thước bộ nhớ sử dụng đơn vị nhị phân của Docker. Giới hạn RAM dương hoặc mức đặt trước (reservation)
phải tối thiểu 6 MiB; mức đặt trước không thể vượt quá giới hạn cứng khác không. Mức
đặt trước là mục tiêu mềm, không phải ngưỡng chặn cứng. Giá trị bộ nhớ hoặc CPU bằng 0 sẽ gỡ bỏ
giới hạn đó; giá trị này không cấu hình swap. Giá trị CPU phải hữu hạn, không âm và
biểu diễn được chính xác theo nano CPU. Kích thước shared-memory bằng 0 sẽ chọn giá trị mặc định
của Docker. `docker.shmSize` ở cấp cao nhất, khi có mặt, sẽ ghi đè
`docker.resources.shmSize`.

Việc kiểm tra hợp lệ chạy trước khi tạo network, volume hoặc container. Sau khi tạo,
Omnitron kiểm tra `HostConfig` thực tế của Docker, bao gồm các phần ghi đè CPU-quota;
chỉ riêng nhãn desired-spec không phải là bằng chứng cho thấy các giới hạn đang được thực thi. Chính
quan sát này cũng tham gia vào quá trình đối soát hạ tầng và tiếp nhận bàn giao (handoff adoption).

**Các triển khai hiện có:** các phiên bản trước có thể giữ lại các khai báo tài nguyên
mà không truyền chúng cho Docker. Quá trình đối soát hiện tại báo cáo các container đó là
cần tạo lại, bao gồm cả các service có trạng thái. Hãy kiểm tra kế hoạch, named
volume, image pin và các giới hạn thực tế trước khung thời gian bảo trì. Quá trình bàn giao backend
phải từ chối hạ tầng không khớp thay vì âm thầm chấp nhận nó;
ID container thay thế là điều bình thường khi cần tạo lại. Các named volume hiện có
được tái sử dụng, nhưng việc thay thế container sẽ làm gián đoạn service.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Named volume được tạo theo nhu cầu và tồn tại qua các lần khởi động lại
container. Bind mount đọc trực tiếp từ đường dẫn trên host theo đúng nguyên văn.

## Provider bare-metal {#bare-metal-provider}

Đối với các stack `prod` (hoặc bất cứ nơi nào bạn không muốn dùng Docker), hãy khai báo
các gợi ý cấp phát bare-metal. Những gợi ý này cho Omnitron biết cách
cài đặt / định vị / xác thực service trên host đích:

```typescript
{
  type: 'database',
  ports: { tcp: 5432 },
  env: { DATABASE_URL: 'postgres://${secret:db_user}:${secret:db_pass}@${host}:${port:tcp}/main' },
  bareMetal: {
    systemdUnit:     'postgresql',
    dataDir:         '/var/lib/postgresql/data',
    validateCommand: 'pg_isready',
  },
  secrets: {
    db_user: { secret: 'db_user' },
    db_pass: { secret: 'db_pass' },
  },
}
```

Đối với một host bên ngoài mà bạn không quản lý, hãy ưu tiên dùng `serviceOverride`
của stack với `external: { host, ports }` (xem bên dưới) —
điều đó sẽ tắt việc cấp phát và chỉ kết nối các endpoint.

### `IBareMetalServiceConfig` {#ibaremetalserviceconfig}

```typescript
interface IBareMetalServiceConfig {
  apt?:             { latest: string[]; repository?: string };
  binaryRelease?: {
    name:        string;
    version:     string;
    executables: string[];
    archives:    Record<string, { url: string; sha256: string; directory?: string }>;
  };
  installCommand?:  string;   // install the service executable
  systemdUnit?:     string;   // systemd service name
  configFile?:      string;   // config path on the target machine
  configTemplate?:  string;   // template (uses ${...} syntax)
  dataDir?:         string;   // data dir; omnitron ensures it exists
  user?:            string;   // user to run the service as
  bindAddress?:     string;   // bind address for remote/cluster stacks
  validateCommand?: string;   // check whether the service is installed
  variants?:        Record<string, Partial<IBareMetalServiceConfig>>; // per networkMode
}
```

Không có tầng service-discovery nào ở đây (không có provider `consul` / `k8s`)
— cấu hình bare-metal mô tả quá trình cài đặt + bố cục trên đĩa.
Các endpoint bên ngoài đang hoạt động được kết nối qua `serviceOverrides.external`.

### Theo dõi các gói trên host {#tracking-host-packages}

Khai báo các phụ thuộc của host bên dưới biến thể bare-metal sử dụng chúng. Ví dụ, một service sử dụng proxy Tor hệ thống có thể theo dõi bản phát hành ổn định cho bản phân phối của host.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Kho lưu trữ HTTPS tùy chọn sẽ chọn kênh nhị phân `<VERSION_CODENAME>/main` của nó. Cấu hình kho lưu trữ này trên node với khóa `Signed-By` được giới hạn phạm vi. Nếu không có kho lưu trữ, chính sách APT của host sẽ chọn gói ứng viên. Một phụ thuộc systemd như `Requires=tor@default.service` sắp xếp thứ tự các service và không mang ràng buộc phiên bản gói nào.

`omnitron infra inspect <project>/<stack>` đọc các chỉ mục cục bộ và báo cáo phiên bản đã cài đặt, phiên bản ứng viên, các gói bị giữ lại (package hold) và sự không khớp nguồn. Quản trị viên có thể đọc cùng bằng chứng này trong **Stacks → Diagnose → Inspect hosts** trên Console. Quá trình cấp phát stack làm mới danh sách gói trong thư mục trạng thái APT `0700` riêng tư không có đặc quyền trước khi phân giải phiên bản. Bản xem trước liệt kê mọi phụ thuộc bắc cầu mới. Quá trình cấp phát kiểm tra lại lựa chọn đó và từ chối việc gỡ bỏ, hạ cấp, thay đổi đối với các gói đã cài đặt khác hoặc tập phụ thuộc bị thay đổi. Các script bảo trì gói có thể khởi động lại service, vì vậy hãy xem xét nâng cấp trực tiếp trong khung thời gian bảo trì. Kiểm tra gói chạy khi inspect và cấp phát. Hãy cấu hình lịch bảo trì bản vá trên host khi bạn cần cập nhật giữa các lần triển khai.

Đối với các service bare-metal được phân phối dưới dạng tệp lưu trữ đã xác minh thay vì gói phân phối, hãy khai báo `binaryRelease` (`name`, `version`, `executables`, và `archives[arch]` theo từng kiến trúc với `url`, `sha256` cùng `directory` tùy chọn). Quá trình cấp phát xác minh digest của tệp lưu trữ và giải nén các tệp thực thi vào `/opt/omnitron/binaries/<name>/<version>` bằng trình xác minh Python 3.9+ của host.

Preset `tor` của Docker có vòng đời gói riêng biệt. Entrypoint Alpine 3.24 của nó phân giải Tor từ nhánh ổn định khi khởi động, kể cả khi container đã cài đặt sẵn một gói. Các tiến trình đang chạy giữ nguyên tệp nhị phân hiện tại cho đến khi được khởi động lại. Hãy kiểm tra proxy hệ thống và onion gateway một cách độc lập.

## Trạng thái container {#container-state}

Dịch vụ RPC `OmnitronInfra` cung cấp:

```typescript
interface ContainerState {
  name:        string;
  image:       string;
  status:      'not_found' | 'created' | 'running' | 'paused' | 'restarting' | 'exited' | 'dead';
  containerId?: string;
  ports?:      Record<string, number>;
  health?:     'healthy' | 'unhealthy' | 'starting' | 'none';
  healthCheckDeclared?: boolean;
  healthCheck?: {
    completedAt:    string;
    exitCode:       number;
    startedAt?:     string;
    failingStreak?: number;
    retries?:       number;
    maxAgeMs?:      number;
  };
  startedAt?:  string;
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` in ra thông tin này.

Trạng thái sức khỏe (`health`) chỉ là kết quả probe Docker hiện tại trong khi container đang `running`. Một container đã dừng,
tạm dừng hoặc đang khởi động lại sẽ báo cáo trạng thái vòng đời của nó và `health: none`;
kết quả probe được Docker lưu từ lần chạy trước không được tái sử dụng làm kết luận hiện tại.
`startedAt` và `healthCheck` (`{ completedAt, exitCode }`) chỉ được điền vào
`IStackInfraStatus['services'][name]` khi container đang `running`,
`exitCode` là một số nguyên an toàn, và phép so sánh ở độ chính xác nanosecond xác nhận
`completedAt >= startedAt` — các probe từ một lần khởi chạy container trước đó
sẽ bị loại bỏ ngay cả khi trong cùng một mili-giây. `healthCheck` là siêu dữ liệu chẩn đoán
cho probe gốc hoàn tất gần nhất (tách biệt với `health` tổng hợp, và nó
có thể lặp lại qua các lần poll khi chưa có probe mới hơn nào hoàn tất). Cơ chế chấp nhận bảo toàn (preservation admission)
và `doctor` (`infra.health-probe`) bắt buộc phải có probe gốc mới:
chuỗi `healthy` tổng hợp của Docker không còn đủ nữa nếu probe hoàn tất gần nhất
cho `(containerId, startedAt)` hiện tại bị thiếu, quá cũ (mặc định cũ hơn 60 giây
hoặc `interval + timeout`) hoặc thất bại (`exitCode !== 0` hoặc
`failingStreak > 0`); bước tiền kiểm bảo toàn (preservation preflight) sẽ chặn với lỗi `probe-unverified`.
Lỗi thoát, sự cố OOM kill và nguyên nhân của chúng vẫn khả dụng trong `error`. Cùng một
dữ liệu đọc này cung cấp cho CLI, Console (**Not ready**) và topology.

Sau khi Docker daemon cục bộ khởi động lại, các container `always`/`unless-stopped` được giữ lại
đã thoát với mã `255` sẽ tự động được khôi phục khi một container anh em khởi động lại
trong vòng hai phút, và một checkout gateway được tải lại sẽ xác minh các cây thư mục đã mount
và các byte Lua của nó đối chiếu với các worker thay thế (dùng `omnitron stack revalidate --checkout-restart`
hoặc `xec update revalidate` để làm cầu nối cho các backend cũ hơn).

## Vòng lặp đối soát {#reconcile-loop}

Một bộ đối soát định kỳ chạy bên trong daemon:

```mermaid
flowchart LR
  T((tick)) --> Read[Read declared services]
  Read --> List[List actual containers]
  List --> Diff[Diff declared vs actual]
  Diff --> Decide{action}
  Decide -- missing --> Create[Create + start]
  Decide -- stopped --> Start[Start it again]
  Decide -- changed-spec --> Recreate[Stop + remove + create]
  Decide -- unhealthy --> Confirm{Fresh failures + elapsed grace?}
  Confirm -- no --> Wait[Keep container and report reason]
  Confirm -- yes --> Delay{Recovery backoff elapsed?}
  Delay -- no --> Wait
  Delay -- yes --> Verify{Same incarnation still failing?}
  Verify -- no --> Wait
  Verify -- yes --> Rebuild[Remove + create under service lock]
  Decide -- restarting --> Yield[Yield to Docker]
  Decide -- ok --> NoOp[Skip]
  Create --> Update[Update state]
  Start --> Update
  Recreate --> Update
  Rebuild --> Update
```

Bộ đối soát chạy mỗi 30 giây, đồng thời chạy theo yêu cầu (`omnitron infra up` /
`infra down`).

### Áp dụng các khai báo đã thay đổi {#applying-changed-declarations}

Sau khi đọc lại cấu hình của dự án, việc khởi động stack đang dừng hoặc gặp lỗi
sẽ phân giải lại khai báo hạ tầng hiện tại. Trình quản lý cục bộ và node tiếp
nhận sẽ áp dụng kế hoạch này thông qua cùng một luồng cấp phát (provisioning path).
Observer hiện có được tái sử dụng; khai báo đầu tiên của nó không phải là bộ
nhớ đệm vĩnh viễn. Việc khởi động một stack đang chạy vẫn giữ tính lũy đẳng
(idempotent) và không triển khai các thay đổi cấu hình.

Khi image, biến môi trường, điểm gắn kết (mount), câu lệnh hoặc health check gốc
thay đổi, hệ thống sẽ đi qua quy trình đối soát đặc tả thông thường. Chỉ các
container bị ảnh hưởng mới được tạo lại; các dịch vụ không thay đổi vẫn giữ
nguyên danh tính gốc của chúng. Các named volume được giữ nguyên tại chỗ. Việc
thay đổi thiết lập cơ sở dữ liệu hoặc bucket sẽ làm mất hiệu lực kết quả sẵn
sàng (readiness) trước đó ngay cả khi đặc tả container không đổi, và thiết lập
bắt buộc phải thực hiện thành công trở lại. Việc thay thế container có thể làm
gián đoạn dịch vụ bị ảnh hưởng: hãy lập kế hoạch cho sự gián đoạn đó và xác minh
tính tương thích dữ liệu/schema trước khi áp dụng khai báo đã thay đổi.

Ứng viên hoàn chỉnh được phân giải xong trước khi thay thế định nghĩa trước đó.
Các đợt quét sức khỏe (health sweep), đối soát gốc và dọn dẹp endpoint trước đó
sẽ hoàn tất (drain) trước. Các thao tác cấp phát đồng thời, dừng, làm mới quyền
sở hữu hoặc bàn giao backend không thể âm thầm xác nhận một thao tác xung đột
cho cùng một stack. Một lần thử lại thất bại vẫn giữ lại observer và trạng thái
mong muốn đã được chấp nhận để phục vụ chẩn đoán và thử lại. Nếu phân giải không
hợp lệ, định nghĩa trước đó được giữ nguyên.

Việc xóa một khai báo sẽ giải phóng observer của nó; thao tác này **không** xóa
container đó hay dữ liệu của nó. Việc xóa tường minh vẫn yêu cầu đi qua quy
trình dừng có rà soát thông thường đối với các tài nguyên thuộc sở hữu của stack.
Thao tác làm mới quyền sở hữu chỉ phục vụ giám sát cũng tách biệt: nó không thể
thay đổi đặc tả của một container được giữ lại.

Chạy `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
từ `apps/omnitron` sau khi build để kiểm thử việc cấu hình lại gốc, thử lại lũy
đẳng và dừng/khởi động có rà soát với một sentinel volume được giữ lại. Fixture
sử dụng hai container cô lập từ `alpine:3.24` đã được cache, không publish cổng
nào, và chỉ xóa các container cũng như volume tạm của chính nó sau khi xác minh.

### Container bạn đã dừng lại tự khởi động lại {#a-container-you-stopped-comes-back}

Đây là nhánh mà người vận hành thường gặp đầu tiên và rất dễ nhầm lẫn với vấn
đề khác. **Một dịch vụ đã được khai báo nhưng không chạy sẽ được khởi động lại
trong vòng một chu kỳ đối soát** — tối đa 30 giây sau khi bạn dừng nó, lệnh
`docker stop` trông như bị hoàn tác. Daemon sẽ ghi log `Service not running — auto-restarting`.

Điều này rất đáng lưu ý trước khi bạn thử tái hiện sự cố gián đoạn trên hạ tầng:
lệnh `docker stop sample-dev-redis` chỉ có tác dụng cho đến chu kỳ đối soát tiếp
theo, thay vì giữ dịch vụ ở trạng thái tắt. Giá trị `RestartCount` của chính
container vẫn là `0` — không phải Docker làm điều đó — trong khi `StartedAt` thay
đổi; đây là cách bạn phân biệt với chính sách khởi động lại của Docker. Để giữ
một dịch vụ ở trạng thái tắt, hãy dừng nó thông qua `omnitron infra down` (đây là
ý định được khai báo, không phải sai lệch trạng thái để bộ đối soát sửa), hoặc
chạy một container dùng tạm mà daemon không quản lý.

### Khi nào bộ đối soát ngừng thử lại {#when-it-stops-trying}

Một lần khởi động lại thất bại sẽ bước vào chế độ backoff theo hàm mũ: 30 giây,
tăng gấp đôi lên mức trần 15 phút. Quá trình phục hồi một container đang chạy ở
trạng thái **unhealthy** cũng dùng cùng độ trễ đó và tính mọi lần thử tạo lại,
bao gồm cả trường hợp tạo thành công nhưng container mới chưa trở nên healthy.
Trạng thái `starting`, trạng thái sức khỏe không xác định và lời gọi tạo container
thành công không được tính là đã phục hồi. Một container đang chạy được ghi nhận
là `healthy` (hoặc không khai báo probe gốc) và không có thiết lập bắt buộc nào
thất bại sẽ xóa bỏ độ trễ này. Thời gian backoff vẫn hiển thị trong log chẩn
đoán của daemon.

Quá trình phục hồi trạng thái unhealthy yêu cầu tất cả các điều kiện sau:

- Các probe Docker đã hoàn tất và thất bại khác nhau cho cùng một container ID
  đầy đủ và cùng `StartedAt`; việc đọc lại một kết quả đã cache không được tính
  là một lần thất bại khác.
- Ít nhất 60 giây kể từ lần ghi nhận hợp lệ đầu tiên của phiên bản container
  (incarnation) bị unhealthy đó, kèm theo một lần thất bại mới tại hoặc sau thời
  điểm mốc này.
- Probe gần nhất không cũ hơn 60 giây, không có dấu thời gian ở tương lai hoặc
  trước thời điểm container hiện tại khởi động. Nếu thiếu bằng chứng gốc hoặc
  bằng chứng không hợp lệ, container sẽ được giữ nguyên và hệ thống ghi log lý
  do quá trình phục hồi đang chờ.
- Độ trễ thử lại đã hết hạn và có một lần kiểm tra gốc mới ngay trước khi xóa.
  Một container đã phục hồi, đã khởi động lại hoặc đã được thay thế sẽ hủy quyết
  định xóa đó.

Trạng thái `restarting` của chính Docker được giao lại cho chính sách khởi động
lại gốc của Docker xử lý. Quá trình tự động phục hồi sức khỏe và cấp phát thông
thường sử dụng chung một khóa biến đổi theo từng container, và cả hai đều hoàn
tất trước khi quyền sở hữu giám sát được bàn giao. Chỉ ID gốc chính xác có các
nhãn cấp phát Omnitron khớp mới có thể bị xóa. Đầu ra của lệnh probe được loại
trừ khỏi `healthCheck`; phần metadata chỉ chứa thời điểm hoàn tất và mã thoát, do
đó đầu ra của lệnh không thể bị rò rỉ qua trường chẩn đoán này.

Quá trình bàn giao backend giữ lại bằng chứng thất bại gốc và các độ trễ thử
lại. Việc nhập một snapshot cũ hơn sẽ bắt đầu một cửa sổ xác nhận mới: số lần
thăm dò (poll) trong lịch sử không thể chứng minh các lần thất bại tách biệt.
Việc rollback về một backend cũ hơn sẽ khôi phục chính sách phục hồi của phiên
bản đó; nó không giữ lại các đảm bảo an toàn mới hơn.

Để xác minh dấu thời gian probe thực tế của Docker và thời gian gia hạn đã trôi
qua, hãy chạy `node test/runtime/native-health-recovery.mjs dist` từ
`apps/omnitron` sau khi build. Bài kiểm thử sử dụng image `alpine:3.24` đã được
cache trong một container dùng một lần với 0.25 CPU, 32 MiB bộ nhớ, không có
mạng, cổng hay volume. Nó quan sát quá trình thất bại và phục hồi thực tế trong
ít nhất 60 giây, sau đó chỉ xóa container của chính nó.

## Trình dọn dẹp endpoint ảo (phantom endpoint janitor) {#phantom-endpoint-janitor}

Các ứng dụng bị sập hoặc đã bị gỡ bỏ sẽ để lại các biến môi trường đã inject
nhưng lỗi thời trong kho lưu trữ trạng thái. Trình dọn dẹp endpoint ảo (phantom
janitor) sẽ quét dọn chúng:

- Các endpoint chỉ được tham chiếu bởi các ứng dụng đã bị gỡ bỏ → được đánh dấu
  là phantom.
- Các phantom endpoint cũ hơn khoảng thời gian lưu giữ (retention window) sẽ bị
  xóa khỏi kho lưu trữ trạng thái.
- Các container Docker bên dưới không bị xóa trừ khi được yêu cầu tường minh
  (người vận hành có thể muốn giữ lại dữ liệu).

## Secret trong hạ tầng {#secrets-in-infrastructure}

Được khai báo thông qua `secrets` trên từng dịch vụ:

```json
{
  "secrets": {
    "db_password": { "secret": "production_db_password" },
    "api_key":     { "secret": "search_api_key" }
  },
  "env": {
    "DB_PASS": "${secret:db_password}",
    "API_KEY": "${secret:api_key}"
  }
}
```

Chuỗi đứng trước dấu `:` là tên logic được dùng trong các template; `{ secret: 'X' }`
tham chiếu đến một khóa trong kho lưu trữ secret đã mã hóa của daemon
(`omnitron secret set X ...`). Các secret được phân giải **tại thời điểm inject**
— không bao giờ bị ghi xuống đĩa.

## Kiểm tra sức khỏe (health check) trên từng dịch vụ {#health-checks-per-service}

Một health check là một cặp `{ type, target }` phân biệt duy nhất, không phải
một tập hợp các khối probe lồng nhau:

```typescript
interface IServiceHealthCheck {
  type:    'http' | 'tcp' | 'command' | 'jsonrpc';
  target:  string;        // http: URL path · tcp: port name · command: shell cmd · jsonrpc: method
  interval?:    string;   // default '30s'
  timeout?:     string;   // default '10s'
  retries?:     number;   // default 5
  startPeriod?: string;   // grace before first check; default '30s'
  jsonrpc?: {
    port: string;
    method: string;
    path?: string;
    auth?: { user: string; password: string };
    boundedProbe?: boolean;          // opt-in: exec curl budgeted inside Docker timeout
    requireResult?: boolean;         // requires boundedProbe + curl 8.4+ + jq
    probeNetrcFile?: string;         // absolute container path to read-only localhost netrc
    probeNetrcAuth?: 'basic' | 'digest';
  };
}
```

```json
{ "healthCheck": { "type": "command", "target": "pg_isready -U postgres", "interval": "5s", "retries": 10 } }
{ "healthCheck": { "type": "tcp",  "target": "tcp" } }
{ "healthCheck": { "type": "http", "target": "/healthz", "timeout": "10s" } }
```

Có bốn loại probe — `http`, `tcp`, `command`, và `jsonrpc` (dành cho các daemon
JSON-RPC 2.0 và RPC node). Cổng kiểm soát hạ tầng sử dụng các probe này để quyết
định thời điểm mở cổng khởi động cho các ứng dụng phụ thuộc.

### Probe JSON-RPC có giới hạn và tài khoản probe riêng tư {#bounded-jsonrpc-probes}

Các health check JSON-RPC giữ nguyên lệnh `CMD-SHELL` và `containerSpecHash`
hiện có trừ khi bạn chủ động bật `boundedProbe: true` (một `docker.healthCheck`
được khai báo tường minh luôn được ưu tiên hơn). Việc bật/tắt `boundedProbe` làm
thay đổi health check bất biến của Docker và yêu cầu thay thế container có rà
soát theo cả hai chiều (`--infrastructure preserve` sẽ từ chối các sai lệch đặc tả):

- **Ngân sách timeout & các cờ `curl` an toàn:** Yêu cầu `timeout` bên ngoài của
  Docker `>= 2ms` (mặc định `'10s'`). Omnitron phân bổ tổng thời gian truyền tải ở
  mức 80% timeout của Docker và connect timeout bằng một nửa mức đó tối đa `2s`
  (tối thiểu `1ms`; ví dụ: `10s` → `2s` kết nối, `8s` `--max-time`), đồng thời chạy
  `curl -q -sf --globoff --noproxy '*'` (vô hiệu hóa `.curlrc`, proxy và URL
  globbing). Nếu không có `requireResult`, nó thay thế shell bên ngoài bằng
  `exec curl ... --output /dev/null`.
- **Xác thực JSON-RPC 2.0 nghiêm ngặt (`requireResult: true`):** Yêu cầu
  `boundedProbe: true`, `curl` 8.4+ và `jq` bên trong container. Giới hạn kích
  thước phản hồi ở `--max-filesize 65536` (64 KiB) và xác minh mã thoát curl `0`,
  HTTP `200`, cùng một đối tượng JSON-RPC 2.0 duy nhất (`jsonrpc == "2.0"`,
  `id == "health"`, không có trường `error`, `has("result")`, `.result != null` —
  `false` và `0` đều hợp lệ — và là các số hữu hạn). Thiếu `jq` sẽ làm probe
  thất bại; nội dung phản hồi và lỗi phân tích cú pháp bị loại bỏ để đầu ra của
  probe không thể rò rỉ.
- **Thông tin xác thực probe được cấp phát từ vault (`probeNetrcFile` / `probeNetrcAuth`):**
  Cấp phát hoặc xoay vòng thông tin xác thực bằng
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  lệnh này ghi ra `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (quyền `0600`
  trong thư mục `0700`). Gắn kết **thư mục cha** ở chế độ chỉ đọc (`readonly: true`,
  không bao giờ bind trực tiếp tệp vì sẽ ghim inode cũ qua các lần xoay vòng
  nguyên tử) trong `docker.volumes`, sau đó đặt `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true`, và bỏ qua `auth` nội
  tuyến. Các daemon xác thực bằng cookie yêu cầu `command` tùy chỉnh hoặc
  `docker.healthCheck`.

## Tích hợp API gateway {#api-gateway-integration}

Khi `gateway` được cấu hình (dạng preset hoặc tùy chỉnh), Omnitron tạo ra cấu
hình OpenResty từ `configDir` của bạn kết hợp với các bảng ánh xạ upstream được
sinh tự động. Tệp `gateway-generator.ts` đảm nhiệm việc này.

```mermaid
flowchart LR
  Apps[Per-app HTTP ports]
  Apps --> Upstream[Generated upstream map]
  ConfigDir[Operator-written nginx config<br/>references upstreams by name]
  Upstream --> Mount[Mount into OpenResty container]
  ConfigDir --> Mount
  Mount --> Gateway[OpenResty / Lua]
  Gateway --> Browser
```

Điều này có nghĩa là tiến trình ứng dụng của bạn có thể đổi cổng mà cấu hình
nginx do người vận hành viết vẫn không thay đổi — bảng ánh xạ upstream được sinh
ra luôn trỏ tới vị trí hiện tại. Hãy đặt `GATEWAY_UPSTREAM_TRANSPORT=unix` khi
định tuyến tới các Unix domain socket cục bộ; Omnitron chỉ mở các quy tắc tường
lửa TCP có điều kiện trên host khi các upstream TCP yêu cầu.

## Ingress công khai do host quản lý {#host-owned-public-ingress}

Đối với các host Linux production đa tenant (multi-tenant), `OmnitronInfra` quản lý một container OpenResty công khai độc lập với các stack ứng dụng và các lần khởi động lại daemon. Container này mang các nhãn `omnitron.host-ingress.*` chuyên dụng và chủ động loại bỏ `omnitron.managed`, nhãn project và nhãn stack để các thao tác gỡ bỏ stack hay lệnh `infra down` thông thường không bao giờ chọn nhầm nó. Trạng thái và các bản snapshot chứng chỉ riêng tư bất biến được lưu trong `~/.omnitron/host-ingress` (hãy sao lưu với quyền truy cập hạn chế); quá trình xuất bản sử dụng `--pull never` đối với image được ghim bằng digest `@sha256:...`, khóa `flock` của Linux và các giới hạn container chặt chẽ (`1` worker, `1` CPU, `256 MiB` RAM, `64` PID, `64 MiB` tmpfs).

Cấu hình host một lần duy nhất (các thiết lập là bất biến sau khi cấu hình; trình lắng nghe điều khiển chỉ bind vào `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` chỉ định `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` và `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` hoặc `{ "mode": "direct", "trustedCidrs": [] }`). Các HTTP host không xác định và TLS SNI không xác định sẽ bị từ chối.

Các ứng dụng xuất bản route thông qua các generation compare-and-swap được định khóa theo bộ chủ sở hữu đầy đủ `(project, stack, app)` (`expectedGeneration: null` chỉ dùng ở lần xuất bản đầu tiên; upstream bị giới hạn chỉ dùng địa chỉ nguyên văn `127.0.0.1` hoặc `::1`; `maxBodyBytes` mặc định là `16 MiB` trong giới hạn `1–128 MiB`):

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron --json infra ingress status` | Trạng thái chỉ đọc: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Kiểm tra tiếp nhận chỉ đọc (quyền sở hữu, các cổng dành riêng, schema, khớp SAN/khóa chứng chỉ; báo cáo `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Dựng bất biến + chạy `nginx -t` thực tế mà không làm thay đổi `current` (`nativeConfigValidated: true`, trả về `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Xuất bản symlink nguyên tử + xác nhận generation qua loopback (hỗ trợ `preparedOwnerRevision` và `takeover` cũ ban đầu) |
| `omnitron --json infra ingress remove <manifest>` | Gỡ bỏ một chủ sở hữu `(project, stack, app)` trong khi vẫn giữ nguyên các tenant khác |
| `omnitron --json infra ingress restore <manifest>` | Khôi phục một chủ sở hữu về `fromGeneration` được bảo vệ bởi `expectedGeneration` + `expectedOwnerRevision` mà không ảnh hưởng đến các tenant khác |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Hoàn tác quá trình bàn giao origin cũ có sequence-1 ban đầu trước khi có bất kỳ tenant thứ hai nào tham gia |
| `omnitron --json infra ingress recover` | Hoàn tất hoặc hoàn tác nhật ký xuất bản hoặc takeover bị gián đoạn sau sự cố |

Để đưa một tenant vào chế độ bảo trì trong quá trình triển khai mà không làm gián đoạn các tenant khác, hãy giữ nguyên các domain, TLS và `reservedPorts` của nó rồi thay thế phần locations bằng `[{ "path": "/", "deny": 503 }]` (trả về mã `503`, `Retry-After: 60`, `Cache-Control: no-store`). Đối với lần di chuyển ban đầu từ một origin dùng host-network do ứng dụng sở hữu, hãy cung cấp bộ mô tả `takeover` (`containerId`, `containerName`, `expectedLabels` và probe `certificateSha256` DER lá đã ghim) ở lần chạy `validate`/`apply` đầu tiên; `stack start --infrastructure preserve --dry-run` theo dõi thành phần tiền nhiệm đã xác minh dưới mục `retainedIngress`. Một lệnh `stack stop` đầy đủ giờ đây có thể hoàn tất việc gỡ bỏ project gốc sau khi các route của nó đã được rút, xác minh generation đang phục vụ sau đó, host proxy đang hoạt động và danh tính tiền nhiệm đã nghỉ, đồng thời chặn việc tự động tạo lại trong khi quá trình dừng chưa hoàn tất. Xem [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-INGRESS.md).

## Thư mục gốc lưu trữ và đặt chỗ theo lô {#storage-roots-and-batch-reservations}

Các tác vụ chạy dài làm phình to volume cục bộ hoặc bộ nhớ đối tượng MinIO có thể điều phối dung lượng thông qua cơ chế đặt chỗ SQLite do controller sở hữu thay vì tranh giành dung lượng đĩa trống. Lưu lại danh tính hệ thống tệp cục bộ của instance (`device` + `inode`) cho các VM image, vùng lưu trữ nền (backing storage) và thư mục tạm (scratch) bằng lệnh `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` (các giá trị ban đầu có thể được khởi tạo sẵn qua `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` và `OMNITRON_STORAGE_SCRATCH_ROOT`, được lưu bền vững dưới `SavedDaemonConfig.storageRoots` và không bao giờ lộ ra trong các thiết lập daemon RPC). Trên một master daemon được quản lý có cấu hình các thư mục gốc lưu trữ ảo, chính những thư mục gốc này cũng kích hoạt cơ chế [bảo vệ dự trữ chỉ số của controller](./observability.md#metric-persistence-and-confirmation).

Hai subpath công khai cung cấp các hàm trợ giúp chia sẻ cho việc tiếp nhận và quản lý ngân sách dung lượng:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`, `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError`) — đặt chỗ mức tăng trưởng đỉnh trên các thiết bị dùng chung, giới hạn theo từng điểm gắn (mount) và các thư mục gốc VM/backing/scratch (tính đến mức tăng trưởng `2x` trên `minio-data`), gửi từng lô dựa trên một quan sát mới (`OmnitronInfra.observeStorage`, `reserveStorage`, `submitStorage`, `settleStorage`) và giữ lại các ticket đang chờ xử lý xuyên suốt các lần khởi động lại controller. Truyền `observedSettlement: true` trên `StorageBatch` để yêu cầu khớp chính xác ticket trên `submitStorage`/`settleStorage` và một quan sát mới sau khi ghi (`settleStorage({ ticket, outcome, snapshot })`) khớp với chủ sở hữu và cấu trúc liên kết (topology) hiện tại trước khi giải phóng dung lượng (nếu một controller cũ bỏ qua `observedSettlement: true` trên lease trả về, `runStorageBatch` sẽ hủy đặt chỗ chưa gửi và trả về `{ state: 'reconcile', batch }` thay vì quay về thao tác ghi không được bảo vệ). Sau khi bị mất phản hồi, hãy đối soát qua `OmnitronInfra.storageStatus` trước khi quyết toán hoặc gửi lại.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`, `minioHeadroom`, `storageMargin`) — tính toán mức dự trữ cho từng hệ thống tệp (1/64 dung lượng, giới hạn trong khoảng 1–8 GiB) và khoảng trống ghi cho MinIO (mức sàn 1% cộng 1 GiB đối với các phần chưa rõ kích thước hoặc `2x` đối với các phần đã biết kích thước). Tính năng **Containers → Check space** trên Console và lệnh `omnitron doctor --volumes-only` đều đọc cùng các biên độ này.

### Các tác vụ lưu trữ tin cậy và nhật ký cục bộ giới hạn dung lượng {#trusted-storage-jobs}

Đối với các bộ lập lịch tin cậy phải sống sót sau sự cố của worker mà không thực thi trùng lặp hoặc giải phóng dung lượng đã đặt chỗ quá sớm, hãy kết hợp `openStorageJournal` với `bindStorageJob` (xem [storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/docs/storage-jobs.md)):

- **Ghim chính sách (`StorageJobPolicy`)**: ghim `project`, `stack`, `job`, `expectedOwner`, tối đa `32` đích `(service, role)` duy nhất (`role` thuộc `'postgres-data' | 'postgres-wal' | 'minio-data'`, `containerId` 64 ký tự hex, `startedAt`, đường dẫn `mount` tuyệt đối, `maxBytes` dương) và tùy chọn `maxScratchBytes`. Bất kỳ ghim `'postgres-data'` nào cũng đòi hỏi một ghim `'postgres-wal'` tương ứng cho cùng `service` (và ngược lại).
- **Các bất biến về runtime và hệ thống tệp (`openStorageJournal`)**: nạp `node:sqlite` theo cơ chế lười (lazily) và yêu cầu **POSIX + `node:sqlite` có `enableDefensive` và `StatementSync.prototype.iterate`** (phiên bản nền đã kiểm thử: **Node.js 24.13.0**). Đường dẫn nhật ký phải là đường dẫn chính tắc không chứa symlink bên trong thư mục `0700` thuộc sở hữu của `process.getuid()`, với tệp liên kết đơn `0600` (khuyến nghị `umask 077`) và `integrityKey` 32 byte ổn định được lưu bên ngoài SQLite (được xóa về 0 khi gọi `close()`). Truyền `create: true` **một lần duy nhất** trong quá trình cấp phát ban đầu và bỏ qua tùy chọn này ở các lần khởi động thông thường. Toàn bộ metadata và các bản ghi theo từng khe đều được đệm độ rộng cố định và niêm phong bằng HMAC-SHA256 để các cập nhật kết thúc không bao giờ làm phình cơ sở dữ liệu khi chạm ngưỡng dung lượng và không có ID nghiệp vụ, chủ sở hữu, điểm mount hay mã băm dạng văn bản thuần nào xuất hiện trên đĩa.
- **Dung lượng giới hạn (`StorageJournalFullError`)**: `maxEntries` mặc định là `1024` ID trọn vòng đời (bao gồm cả các mục đã quyết toán và đã hoàn tác). `store.capacity()` báo cáo `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }` — tại `maxEntries = 1024`, `maxDatabaseBytes` là `8.25 MiB` (`(maxEntries + 32) * 8192`), `settlementReserveBytes` là `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`) và `quotaBytes` là `25.75 MiB`. Việc dùng cạn ngân sách ID hoặc hạn ngạch hệ thống tệp sẽ ném ra `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`, `reason: 'limit' | 'storage'`).
- **Thực thi so với khôi phục**: chỉ gọi `store.approve(approval)` cho một thao tác được ủy quyền chưa từng thấy trước đây, lưu bền vững `StorageJobKey` trả về và chạy `jobs.run(key.id)`. `run(id)` sử dụng `observedSettlement: true`, xác minh chủ sở hữu và biên nhận hiện tại trước khi tiêu thụ quyền xác nhận quyết toán bền vững duy nhất (bảo toàn điều kiện quyết toán nếu quyền truy cập hết hạn trong lần đọc biên nhận cuối cùng) và trả về `{ state: 'reconcile', batch }` khi có bất kỳ kết quả không chắc chắn nào. Sau khi khởi động lại, hãy mở lại nhật ký mà không truyền `create: true`, xác minh `store.matchesApproval(reconstructed, savedKey)` và gọi `jobs.reconcile(savedKey.id)` — `reconcile` không bao giờ đặt chỗ, gửi hay thực thi tác vụ mới và không bao giờ gọi `approve()`.

```ts
import { createHash } from 'node:crypto';
import {
  bindStorageJob,
  openStorageJournal,
  StorageJournalFullError,
  type StorageApproval,
  type StorageJobKey,
  type StorageJobPolicy,
  type StorageJobReceipt,
} from '@omnitron-dev/omnitron/storage-batch';
import type { IOmnitronInfraService } from '@omnitron-dev/omnitron/dto/services';

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

export async function runApprovedStorageJob(
  infra: IOmnitronInfraService,
  policy: StorageJobPolicy,
  integrityKey: Uint8Array,
  executeOnce: (key: Readonly<StorageJobKey>, expiresAt: string) => Promise<void>,
  readReceipt: (key: Readonly<StorageJobKey>) => Promise<StorageJobReceipt | undefined>,
) {
  const store = openStorageJournal({
    file: '/var/lib/scheduler/storage-journal.sqlite',
    integrityKey,
    policy,
    maxEntries: 1024,
    execute: executeOnce,
    readReceipt,
  });

  try {
    const jobs = bindStorageJob(infra, policy, store.journal);
    const approval: StorageApproval = {
      id: 'page-0042',
      revision: 0,
      subjectHash: sha256('svc:catalog-sync'),
      sourceHash: sha256('snapshot-2027-01-01'),
      cursorHash: sha256('cursor-0041'),
      intentHash: sha256('sync-pages:42'),
      scratchBytes: 16 * 1024 * 1024,
      volumes: policy.destinations.map(({ maxBytes, ...pin }) => ({
        ...pin,
        bytes: Math.min(maxBytes, 64 * 1024 * 1024),
      })),
    };

    const key = store.approve(approval);
    const result = await jobs.run(key.id);
    return result.state === 'reconcile'
      ? await jobs.reconcile(key.id)
      : result;
  } catch (error) {
    if (error instanceof StorageJournalFullError) {
      throw new Error(`Storage journal full (${error.reason})`, { cause: error });
    }
    throw error;
  } finally {
    store.close();
  }
}
```

## Các ràng buộc hạ tầng được giữ lại {#retained-infrastructure-bindings}

Khi di chuyển một stack ra khỏi hạ tầng cũ do host sở hữu (`postgres`, `minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`) chạy qua Unix socket cục bộ như một giao thức giám hộ (custodian) tường minh sử dụng niêm phong song phương Ed25519 + X25519 ECDH-ES/A256GCM:

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron retained-bindings identity` | In ra danh tính khóa công khai của giám hộ để niêm phong song phương |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Phê duyệt một ticket ràng buộc cũ đã xem xét khớp với đúng digest khai báo của nó |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Niêm phong hoặc áp dụng một capsule ràng buộc đã phê duyệt vào một tệp đầu ra mới |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Thu hồi một ticket ràng buộc đã được phê duyệt trước đó |

## Giao diện CLI {#cli-surface}

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron infra up` | Cấp phát toàn bộ hạ tầng |
| `omnitron infra down` | Dừng và gỡ bỏ các container độc lập thuộc quyền sở hữu theo ID Docker quan sát được của chúng. Các volume của chúng được giữ lại. Cờ `--volumes` cũ sẽ trả về lỗi. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Bảng kiểm kê host cục bộ hoặc các container quan sát được và thiết lập của stack đã chọn |
| `omnitron infra logs [service] [-f] [-n N]` | Theo dõi phần cuối log của container |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Mở shell PostgreSQL của stack cục bộ hoặc chạy SQL một lần. Lệnh trả về mã thoát của client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Mở shell Redis của stack cục bộ hoặc thực thi một lệnh Redis trong cơ sở dữ liệu đã chọn. |
| `omnitron infra migrate [app] [--dry-run]` | Phân giải và chạy các script di chuyển dữ liệu (migration) của các package trong workspace theo thứ tự phụ thuộc. Dùng `--dry-run` để kiểm tra trước các package. |
| `omnitron infra reset --yes` | Tạo lại các container độc lập thuộc quyền sở hữu và tái sử dụng các volume hiện có của chúng. |

Khi nhiều stack có cùng dịch vụ trên một host, hãy chọn stack sở hữu một cách tường minh. CLI đối khớp nhãn project và stack rồi mở container được kiểm tra theo ID. Nếu thiếu cơ sở dữ liệu ứng dụng theo phạm vi tương ứng, lệnh sẽ kết thúc với lỗi. Đối với stack từ xa, hãy mở terminal trên node của nó và chạy lệnh tại đó.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Tài liệu tham khảo đầy đủ: [CLI / Hạ tầng](./cli.md#infrastructure).

## Các chế độ lỗi {#failure-modes}

| Triệu chứng | Nguyên nhân | Cách khắc phục |
| ------- | ----- | --- |
| Ứng dụng bị kẹt ở trạng thái "waiting for infrastructure" | Dịch vụ quan trọng không đạt trạng thái khỏe mạnh hoặc quá thời gian chờ | Chạy `omnitron infra status` để kiểm tra; tăng giá trị `startupTimeout` |
| `omnitron infra up` báo xung đột cổng | Hai stack cùng tranh chấp một cổng | Sử dụng `portOffsets` trong phần cài đặt của stack |
| Trình đối chiếu (reconciler) liên tục tạo lại container | Image đã thay đổi nhưng bộ nhớ đệm (cache) đã cũ | Chạy `docker pull` hoặc `omnitron infra reset` |
| Có biến môi trường "ma" (phantom) trong ứng dụng | Khai báo dịch vụ cũ chưa được dọn dẹp | Bộ dọn dẹp phantom tự động xử lý; chạy lại sau khoảng thời gian lưu giữ (retention window) |
| Kiểm tra trạng thái (health check) thành công nhưng ứng dụng không thể kết nối | Tường lửa mạng / không khớp mạng Docker | Xác minh container đang nằm trên đúng mạng; kiểm tra `omnitron infra logs <service>` |

## Các phản mẫu cần tránh {#anti-patterns}

- **Hardcode `DATABASE_URL` trong mã nguồn ứng dụng.** Toàn bộ mục đích của hệ thống con này là tự động tiêm (inject) biến đó vào. Hãy đọc từ `process.env.DATABASE_URL`.
- **Bỏ qua `critical: true` trên các dịch vụ thiết yếu.** Nếu thiếu thiết lập này, ứng dụng sẽ khởi động trước khi cơ sở dữ liệu sẵn sàng và bị sập hoàn toàn. Giá trị mặc định là `true`; hãy giữ nguyên nó.
- **Dùng chung một thực thể `redis` giữa môi trường dev và staging mà không có DB offset.** Các không gian khóa (keyspace) sẽ xung đột với nhau. Hãy dùng `portOffsets` và `redisDbOffset`.
- **Dùng thao tác đặt lại (reset) container để xóa dữ liệu trong cơ sở dữ liệu.** Thao tác đặt lại vẫn giữ lại các named volume. Hãy sử dụng quy trình bảo trì riêng đã được rà soát của cơ sở dữ liệu để thay đổi nội dung bên trong.
- **Nhúng trực tiếp các secret dưới dạng chuỗi tĩnh trong template biến môi trường.** Hãy sử dụng template `${secret:X}`; daemon sẽ giải mã vào thời điểm tiêm biến.
- **Bỏ qua trình phân giải (resolver) để tự viết file Docker compose bằng tay.** Việc sai lệch so với `omnitron.config.ts` sẽ khiến trình đối chiếu (reconciler) chạy lặp liên tục một cách lãng phí (thrashing).

## Kiểm tra mức độ sẵn sàng trước khi cấp phát {#readiness-before-provisioning}

Sử dụng `omnitron stack diagnose <project> <stack>` hoặc **Stacks → Diagnose** trước khi khởi chạy một môi trường. Đây là thao tác quan sát, không phải chạy thử (dry-run) các hook của ứng dụng. Lệnh này phân giải kế hoạch hạ tầng cục bộ bằng chính trình phân giải dùng cho quá trình cấp phát, nhưng không giữ chỗ cổng (port) hay đăng ký chủ sở hữu mới.

Các yêu cầu về cơ sở dữ liệu và bucket được suy luận tự động vẫn được bảo toàn ngay cả khi có cấu hình ghi đè tường minh cho cổng hoặc thông tin xác thực. Các khai báo xung đột cho cùng một container sẽ làm kế hoạch bị từ chối thay vì âm thầm chọn đặc tả của ứng dụng đầu tiên. Một preset dịch vụ không hợp lệ sẽ khiến quá trình phân giải thất bại thay vì quay về dùng một kế hoạch cũ khác. Xem [báo cáo mức độ sẵn sàng trên Console](./console.md#stacks) để biết phạm vi bao phủ và [mã thoát CLI](./cli.md#stack-management) để phục vụ tự động hóa.

## Xem thêm {#see-also}

- [Cấu hình](./configuration.md) — nơi đặt mục `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — các lệnh `omnitron infra ...`
- [Tham chiếu dịch vụ](./services-reference.md) — các phương thức của `OmnitronInfra`
- [Kiến trúc](./architecture.md#infrastructure-subsystem) — vị trí của thành phần này trong tổng thể hệ thống
