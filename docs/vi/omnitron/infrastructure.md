---
sidebar_position: 8
id: "vi/omnitron/infrastructure"
slug: "/vi/docs/omnitron/infrastructure"
title: "Hạ tầng"
description: "Cấp phát khai báo cho Postgres / Redis / S3 / container tùy chỉnh."
locale: "vi"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "fa36922b8881d3ad"
---

# Hạ tầng {#infrastructure}

Omnitron coi hạ tầng là **các phụ thuộc khai báo của ứng dụng**. Một ứng dụng khai báo những gì nó cần (cơ sở dữ liệu Postgres, một instance Redis, một daemon blockchain tùy chỉnh, bất kỳ thứ gì). Stack sở hữu sẽ cấp phát các dịch vụ còn thiếu, phân giải tham số kết nối và truyền chúng vào khi ứng dụng khởi động. Một phân bổ node (node allocation) hoặc stack được quản lý bên ngoài sẽ sử dụng thiết lập kết nối tường minh mà không cấp phát thêm bản sao nào khác của các dịch vụ đó.

Sử dụng [không gian làm việc topology](./topology.md) để kiểm tra vị trí đặt và các ràng buộc kết nối. Việc sửa lỗi liên node, phân bổ theo tài nguyên và phục hồi dữ liệu tuân theo [thiết kế control-plane](./resilient-control-plane.md); riêng việc cấp phát container đơn lẻ không triển khai các đảm bảo đó.

Đã đối chiếu với `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — dịch vụ điều phối
- `service-resolver.ts` — chọn provider phù hợp cho từng stack
- `container-runtime.ts` — Docker provider
- `stack-infra-manager.ts` — vòng đời theo từng stack
- `server-registry.ts` — registry kết nối bare-metal
- `config-normalizer.ts` — xác thực schema
- `host-ingress.service.ts` — Vòng đời host ingress dùng chung
- `host-ingress-config.ts` — Cấu hình host gateway
- `infrastructure-gate.ts` — rào chắn sẵn sàng (chặn khởi động ứng dụng cho đến khi các phụ thuộc khỏe mạnh)
- `phantom-endpoint-janitor.ts` — Dọn dẹp các phân giải không còn tồn tại
- `presets/` — các preset tích hợp sẵn (postgres, redis, minio, openresty, tor)
- `runtime/` — Các hợp đồng runtime của provider
- `types.ts` — các kiểu công khai
:::

## Hai lớp khai báo {#two-layers-of-declaration}

| Lớp | Bạn khai báo gì | Ở đâu |
| ----- | ---------------- | ----- |
| **Hệ sinh thái** | Những dịch vụ nào tồn tại cho toàn bộ dự án | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Ứng dụng** | Những gì ứng dụng cụ thể này cần | `config/default.json` → `omnitron: { ... }` |

Lớp hệ sinh thái nói "chúng tôi chạy Postgres ở cổng 5432 với các cơ sở dữ liệu này"; lớp ứng dụng nói "tôi cần quyền truy cập vào cơ sở dữ liệu `main` với các biến môi trường này". Bộ phân giải (resolver) sẽ nối hai phần này lại với nhau.

## Quyền sở hữu hạ tầng {#infrastructure-ownership}

Việc phát hiện phụ thuộc trả lời câu hỏi ứng dụng cần gì. Nó không cấp quyền cho mọi node được tự cấp phát phụ thuộc đó hoặc chạy migration của nó. Trường `infrastructureOwnership` của một stack khai báo trách nhiệm đó:

| Chế độ | Trách nhiệm |
| --- | --- |
| `stack` (mặc định) | Stack hợp nhất các yêu cầu phát hiện được với các khai báo hạ tầng, cấp phát dịch vụ và chịu trách nhiệm chạy migration cho chúng |
| `controller` | Một phân bổ node cục bộ được sinh ra sẽ khởi chạy ứng dụng bằng thiết lập kết nối do controller cung cấp; `managedOrigin` của nó xác định dự án/stack nguồn |
| `external` | Stack khởi chạy ứng dụng dựa trên các dịch vụ hiện có được cấu hình tường minh; một người vận hành bên ngoài chịu trách nhiệm cấp phát và chạy migration |

Các phân bổ được sinh ra bao gồm đồng thời cả hai trường:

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

Controller vẫn chịu trách nhiệm cho hạ tầng của stack nguồn. Việc khởi động lại phân bổ node của nó không được diễn giải lại các yêu cầu ứng dụng thành các container `sample/deployed` mới, thay thế endpoint cơ sở dữ liệu/Redis mặc định hoặc chạy lại migration. Phân bổ được sinh ra giữ nguyên cấu hình ứng dụng đã phân giải và ràng buộc nguồn tường minh của nó. Cơ chế này chi phối các giai đoạn cấp phát và migration của Omnitron; các hook khởi động thuộc quyền sở hữu của ứng dụng vẫn tuân theo cấu hình riêng của ứng dụng và phải tôn trọng cùng chính sách quyền sở hữu đó.

Các chế độ không sở hữu chỉ áp dụng cho các phân bổ ứng dụng cục bộ, không áp dụng cho stack từ xa/cluster của controller. Chúng từ chối các khai báo hạ tầng ở cấp stack và `serviceOverrides`, đồng thời bỏ qua các giá trị mặc định của hệ sinh thái thuộc về các stack khác; hãy cung cấp kết nối ứng dụng một cách tường minh. Một stack sở hữu vẫn có thể sử dụng ghi đè `external` theo từng dịch vụ khi chỉ một số phụ thuộc là dịch vụ bên ngoài. Chẩn đoán quyền sở hữu phân biệt rõ các trường hợp này với tình trạng Docker daemon không khả dụng. Trạng thái sẵn sàng của dịch vụ bên ngoài vẫn là **không xác định** cho đến khi khả năng truy cập endpoint, thông tin xác thực và schema được kiểm chứng bằng các kiểm tra phù hợp; việc bỏ qua bước cấp phát không phải là bằng chứng cho thấy cơ sở dữ liệu đã sẵn sàng.

Thao tác làm mới quyền sở hữu có thể giải phóng các bộ giám sát trong tiến trình đã lỗi thời khi một stack trở thành không sở hữu. Nó không dừng hoặc xóa container, không thay đổi volume và không chạy migration. Một phân bổ cũ có `managedOrigin` nhưng không có chế độ quyền sở hữu tường minh sẽ thất bại an toàn (fail closed) cho đến khi được di chuyển. Một cấu hình được sinh ra kiểu cũ chưa gắn kết nguồn không thể được nhận diện từ tên của nó; nó cần một ràng buộc nguồn đã được kiểm toán và runtime tương thích. Trình sinh mới không tự động sửa ngược các node đang chạy.

Thao tác dừng bảo trì với `--keep-infrastructure` cũng giữ lại một chính sách bảo toàn bền vững. Lệnh khởi động bảo toàn đã qua rà soát sẽ kiểm tra lại các tài nguyên native hiện có mà không cấp phát mới hoặc chạy lại bước thiết lập và migration. Các lệnh khởi động thông thường và tự động khởi động (autostart) không thể vượt qua chính sách đó. Hãy làm theo [hướng dẫn rà soát khởi động bảo toàn](./cli.md#restart-with-preserved-infrastructure) khi tiếp tục bản phát hành được giữ lại; chỉ chọn đối chiếu (reconciliation) được rà soát riêng khi các thay đổi đó là có chủ đích.

## Trạng thái sẵn sàng bao gồm thiết lập dịch vụ bắt buộc {#readiness-includes-required-service-setup}

Một container đang chạy, một phép kiểm tra sức khỏe (health probe) native thành công, và việc hoàn tất thiết lập dịch vụ là ba sự kiện tách biệt. Omnitron lưu giữ cả ba. Một preset có `postProvision` phải hoàn thành thành công trước khi hạ tầng trở nên sẵn sàng. Việc tạo cơ sở dữ liệu PostgreSQL cùng các extension bắt buộc, và việc tạo bucket MinIO với quyền truy cập ẩn danh bị tắt, là các bước thiết lập bắt buộc. Thành công một phần không cho phép stack báo cáo trạng thái sẵn sàng; thông tin chẩn đoán sẽ chỉ rõ khai báo bị lỗi.

Sử dụng `omnitron infra status --stack <project>/<stack>` hoặc `omnitron stack status <project> <stack>` để xem trạng thái thiết lập và lý do. Console hiển thị cùng bằng chứng đó trong mục Containers và hạ tầng stack. Cột trạng thái sức khỏe Docker vẫn là kết quả của phép kiểm tra native; nó có thể hiển thị `healthy` ngay bên cạnh một thiết lập bị lỗi. `pending` nghĩa là thiết lập chưa hoàn tất, `ready` xác nhận hoàn tất cho thế hệ container được quan sát, và `failed` bao gồm lý do lỗi. Khi thiếu quan sát thiết lập, trạng thái là **chưa được xác minh**; một daemon cũ hơn hoặc danh sách chỉ lấy từ native không thể chứng minh thiết lập đã thành công. Khi daemon cục bộ không khả dụng, lệnh `infra status` không có phạm vi sẽ gắn nhãn dữ liệu chỉ từ native.

Khi không có `--stack`, danh mục (inventory) bao phủ máy hiện tại. Với `--stack example/dev`, controller phân giải dự án và stack công khai, sau đó chọn các container cục bộ theo nhãn quyền sở hữu đã đăng ký của chúng. Đối với stack từ xa hoặc cluster, kết quả đến từ các node của nó. Một node báo cáo không có dịch vụ nào được phân biệt riêng với một node chưa báo cáo danh mục của nó. Độ bao phủ theo node không đầy đủ sẽ trả về mã thoát khác 0 và giữ nguyên các dòng dữ liệu từ những node có phản hồi. Nếu controller không thể phân giải stack được yêu cầu, lệnh sẽ báo lỗi.

Thiết lập bị lỗi sẽ được thử lại với độ trễ tăng dần có giới hạn (bounded backoff) trong khi trạng thái sức khỏe native còn cho phép. Điều này không khởi động lại một container đang khỏe mạnh. Định danh container mới, thời điểm khởi động lại hoặc khai báo thiết lập thay đổi sẽ làm mất hiệu lực của xác nhận trước đó. Việc chuyển giao backend bảo toàn các quan sát này; việc thăm dò (polling) native không thể xóa trạng thái thiết lập thất bại. Một backend cũ hơn sẽ không áp đặt các chẩn đoán thiết lập mới này sau khi rollback.

Các hook preset tùy chỉnh phải có tính lũy đẳng (idempotent) và ném lỗi khi bất kỳ bước bắt buộc nào thất bại. Các extension PostgreSQL phải tồn tại trong image đã chọn. Các lần thử lại thiết lập MinIO khôi phục `anonymous=none` ngay cả đối với bucket được tạo bởi cấu hình cũ hơn. Lỗi thiết lập sử dụng chẩn đoán Titan và che giấu các thông tin xác thực dịch vụ đã biết trước khi cắt ngắn văn bản. Kết quả sẵn sàng của hạ tầng không chứng thực cho migration schema của ứng dụng, các dịch vụ bên ngoài hay tình trạng hoạt động đầu-cuối của ứng dụng; các phần đó có các kiểm tra riêng.

Bài kiểm tra hồi quy native `node test/runtime/preset-readiness.mjs dist` (chạy từ `apps/omnitron` sau khi build) yêu cầu có sẵn các image preset PostgreSQL và MinIO trong cache. Nó chỉ tạo các container riêng tư không có mạng hay cổng publish, giới hạn CPU/bộ nhớ và dữ liệu lưu trên bộ nhớ, rồi gỡ bỏ chính xác các container đó sau khi chạy xong.

## Lớp hệ sinh thái — `InfrastructureConfig` {#ecosystem-layer--infrastructureconfig}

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

Mỗi mục hỗ trợ hai dạng khai báo:

- **Viết tắt theo preset** — `{ preset: 'postgres', config?: {...} }`. Registry preset sẽ mở rộng thành một `IServiceRequirement` đầy đủ.
- **Yêu cầu đầy đủ** — đối tượng `IServiceRequirement` trực tiếp dành cho các dịch vụ tùy chỉnh.

### Các preset tích hợp sẵn {#built-in-presets}

| Preset | Loại | Cổng mặc định | Ghi chú |
| ------ | ---- | ------------- | ----- |
| `postgres` | database | `5432` | Có thể cấu hình extension, database, phiên bản |
| `redis` | cache | `6379` | Có thể cấu hình chính sách maxmemory |
| `minio` | storage | `9000` (API), `9001` (console) | Bucket, hạn mức (quota), công khai/riêng tư |
| `openresty` | gateway | `8080` | Mount `configDir`, hỗ trợ nạp nóng Lua |
| `tor` | daemon | cấu hình được | Hỗ trợ hidden service |

Các preset được đánh phiên bản: nâng phiên bản omnitron có thể làm thay đổi các giá trị mặc định của preset, nhưng mỗi dự án tự ghim cấu hình hệ sinh thái riêng của mình.

### Định dạng cũ {#legacy-shape}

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

Vẫn hoạt động để tương thích ngược, nhưng map `services: { ... }` thống nhất là dạng chuẩn mực về lâu dài.

## Lớp ứng dụng — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

Trong `config/default.json` của mỗi ứng dụng:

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

Bộ phân giải hợp nhất phần này với khai báo ở cấp hệ sinh thái và tạo ra phần truyền biến môi trường cho từng ứng dụng.

### Khai báo boolean rút gọn {#shorthand-booleans}

| Khai báo | Tác dụng |
| ----------- | ------ |
| `"database": true` | Tự động tạo một cơ sở dữ liệu cho ứng dụng này trong Postgres dùng chung; truyền biến `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Gợi ý dialect (kiến trúc preset hỗ trợ các lựa chọn thay thế; hiện tại chỉ tích hợp sẵn `postgres`) |
| `"redis": true` | Tự động gán một chỉ mục DB Redis trong container Redis dùng chung; truyền biến `REDIS_URL` |
| `"s3": true` | Bucket mặc định trên MinIO dùng chung (được build từ Dockerfile MinIO đi kèm trừ khi được ghim qua `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket đặt tên riêng kèm hạn mức dung lượng |

`database.dedicated` và `redis.dedicated` tồn tại trên interface TypeScript để tương thích trong tương lai nhưng **không được đọc** bởi bộ phân giải — mọi ứng dụng trong một stack dùng chung một container PostgreSQL (tách biệt theo database) và một container Redis (tách biệt theo chỉ mục DB). Hãy sử dụng một stack riêng hoặc một host `serviceOverrides.external` tường minh khi ứng dụng yêu cầu máy chủ tách biệt.

### Hạ tầng tùy chỉnh {#custom-infrastructure}

Đối với các ứng dụng cần hạ tầng ngoài các preset, hãy khai báo một `IServiceRequirement` đầy đủ dưới `infrastructure: { <name>: {...} }`.

## `IServiceRequirement` — định dạng tổng quát {#iservicerequirement--the-universal-shape}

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
| -------- | ----------- |
| `${host}` | Hostname / IP do trình cấp phát phân giải |
| `${port:<name>}` | Cổng đã phân giải cho cổng có tên tương ứng |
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

Ứng dụng nhận được giá trị tường minh `SEARCH_URL=http://localhost:9200` và `SEARCH_API_KEY=<decrypted value>` khi khởi động.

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

Đặt `networkMode` ở cấp stack hoặc qua biến môi trường; bộ phân giải sẽ chọn biến thể khớp tương ứng.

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

**Cổng hạ tầng** (`infrastructure-gate.ts`) chặn việc khởi động ứng dụng cho đến khi mọi dịch vụ có `critical: true` đều khỏe mạnh. Các dịch vụ không thiết yếu được xử lý theo cơ chế nỗ lực tối đa (best-effort).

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

- `external: { host, ports }` — tắt việc cấp phát, trỏ tới một máy chủ hiện có.
- `docker: { ... }` — ghi đè cấu hình Docker.
- `bareMetal: { ... }` — ghi đè cấu hình bare-metal.
- `disabled: true` — bỏ qua hoàn toàn dịch vụ này cho stack hiện tại.

Các bản ghi đè cũng có thể giới hạn theo phạm vi ứng dụng bằng khóa `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Provider Docker {#docker-provider}

Docker là mặc định cho các stack `dev` / `test`. Provider này sẽ:

1. Pull image (nếu chưa có ở local).
2. Tạo mạng container nếu chưa tồn tại.
3. Khởi chạy container với các port / volume / env đã khai báo.
4. Kiểm tra định kỳ (poll) healthcheck của Docker cho đến khi đạt trạng thái healthy (hoặc hết `startupTimeout`).
5. Báo cáo `ContainerState` cho bộ giải quyết (resolver).

Vòng đời container được đối soát liên tục — provider kiểm tra định kỳ để bảo đảm
các service đã khai báo khớp với các container đang chạy. Các container bị lệch
trạng thái sẽ được khởi động lại; các container mồ côi (orphaned) sẽ bị xóa bỏ.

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

Lưu ý rằng `volumes` là một **map** (`name → path | spec`), không phải mảng,
và biến môi trường của container là `environment` (không phải `env`). Không có
trường `privileged` / `capabilities`.

### Giới hạn tài nguyên container {#container-resource-limits}

`docker.resources` áp dụng cho các service container và ứng dụng Docker thông qua
cùng một bộ cấp phát (allocator):

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Kích thước bộ nhớ sử dụng đơn vị nhị phân của Docker. Giới hạn RAM (limit) hoặc mức giữ chỗ (reservation)
dương phải tối thiểu là 6 MiB; mức giữ chỗ không được vượt quá giới hạn cứng khác 0. Mức
giữ chỗ là mục tiêu mềm, không phải ngưỡng trần cứng. Giá trị bộ nhớ hoặc CPU bằng 0 sẽ gỡ bỏ giới hạn
đó; nó không cấu hình swap. Giá trị CPU phải hữu hạn, không âm và
có thể biểu diễn chính xác bằng đơn vị nano CPU. Kích thước bộ nhớ dùng chung (shared-memory) bằng 0 sẽ chọn mặc định
của Docker. `docker.shmSize` ở cấp cao nhất, khi được khai báo, sẽ ghi đè
`docker.resources.shmSize`.

Quá trình kiểm tra hợp lệ chạy trước khi tạo mạng, volume hoặc container. Sau khi tạo,
Omnitron kiểm tra `HostConfig` thực tế của Docker, bao gồm các ghi đè hạn mức CPU (CPU-quota);
chỉ riêng nhãn đặc tả mong muốn (desired-spec label) không đủ làm bằng chứng rằng các giới hạn đang được thực thi. Kết quả quan sát này cũng tham gia vào quá trình đối soát hạ tầng và tiếp nhận bàn giao (handoff adoption).

**Các bản triển khai hiện có:** các phiên bản trước đây có thể giữ lại khai báo tài nguyên
mà không truyền xuống Docker. Hiện tại, quá trình đối soát sẽ báo cáo các container đó
cần được tạo lại, bao gồm cả các stateful service. Hãy kiểm tra kỹ kế hoạch, các named
volume, bản ghim image (image pin) và giới hạn thực tế trước khi bước vào khung thời gian bảo trì. Quá trình bàn giao backend (backend handoff)
phải từ chối hạ tầng không khớp thay vì âm thầm chấp nhận;
việc thay đổi container ID là điều bình thường khi cần tạo lại. Các named volume
hiện có vẫn được tái sử dụng, nhưng việc thay thế container sẽ làm gián đoạn service.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Named volume được tạo theo nhu cầu và tồn tại xuyên suốt các lần
khởi động lại container. Bind mount đọc trực tiếp theo đúng đường dẫn trên host.

## Provider bare-metal {#bare-metal-provider}

Đối với các stack `prod` (hoặc bất cứ nơi nào bạn không muốn dùng Docker), hãy khai báo
các gợi ý cấp phát (provisioning hints) bare-metal. Chúng cho Omnitron biết cách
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

Đối với host bên ngoài mà bạn không quản lý, nên ưu tiên dùng `serviceOverride`
của stack với `external: { host, ports }` (xem bên dưới) —
điều này sẽ tắt quá trình cấp phát và chỉ đấu nối kết nối.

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

Không có lớp service-discovery nào ở đây (không có provider `consul` / `k8s`) —
cấu hình bare-metal mô tả cách cài đặt + bố cục trên đĩa.
Các endpoint bên ngoài đang hoạt động được đấu nối qua `serviceOverrides.external`.

### Theo dõi các gói trên host {#tracking-host-packages}

Khai báo các phụ thuộc của host bên dưới biến thể bare-metal sử dụng chúng. Ví dụ, một service dùng Tor proxy của hệ thống có thể theo dõi bản phát hành ổn định cho bản phân phối của host.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Repository HTTPS tùy chọn sẽ chọn kênh nhị phân `<VERSION_CODENAME>/main` của nó. Hãy cấu hình nó trên node với một khóa `Signed-By` có phạm vi giới hạn. Nếu không có repository, chính sách APT của host sẽ chọn gói ứng viên. Một phụ thuộc systemd như `Requires=tor@default.service` chỉ sắp xếp thứ tự các service và không mang ràng buộc về phiên bản gói.

`omnitron infra inspect <project>/<stack>` đọc các chỉ mục cục bộ và báo cáo phiên bản đã cài đặt, phiên bản ứng viên, các gói đang bị giữ (package hold) và tình trạng không khớp nguồn. Quản trị viên có thể xem cùng bằng chứng đó tại **Stacks → Diagnose → Inspect hosts** trong Console. Quá trình cấp phát stack làm mới danh sách gói trong một thư mục trạng thái APT riêng tư không đặc quyền có quyền `0700` trước khi giải quyết phiên bản. Bản xem trước liệt kê mọi phụ thuộc bắc cầu mới. Quá trình cấp phát kiểm tra lại lựa chọn đó và từ chối việc gỡ bỏ, hạ cấp, thay đổi các gói đã cài đặt khác hoặc thay đổi tập phụ thuộc. Các script của người bảo trì gói có thể khởi động lại service, vì vậy hãy xem xét kỹ việc nâng cấp trực tiếp trong khung thời gian bảo trì. Việc kiểm tra gói chạy khi inspect và khi cấp phát. Hãy cấu hình bảo trì vá lỗi định kỳ trên host khi bạn cần cập nhật giữa các lần triển khai.

Đối với các service bare-metal được phát hành dưới dạng file nén đã xác minh thay vì gói của bản phân phối, hãy khai báo `binaryRelease` (`name`, `version`, `executables`, và `archives[arch]` theo từng kiến trúc với `url`, `sha256` cùng `directory` tùy chọn). Quá trình cấp phát xác minh mã băm (digest) của file nén và giải nén các tệp thực thi vào `/opt/omnitron/binaries/<name>/<version>` bằng trình xác minh Python 3.9+ trên host.

Preset Docker `tor` có vòng đời gói riêng biệt. Entrypoint Alpine 3.24 của nó giải quyết Tor từ nhánh ổn định khi khởi động, kể cả khi container đã cài đặt sẵn gói. Các tiến trình đang chạy vẫn giữ nguyên tệp nhị phân hiện tại cho đến khi được khởi động lại. Hãy kiểm tra proxy hệ thống và onion gateway một cách độc lập.

## Trạng thái container {#container-state}

RPC service `OmnitronInfra` cung cấp:

```typescript
interface ContainerState {
  name:        string;
  image:       string;
  status:      'not_found' | 'created' | 'running' | 'paused' | 'restarting' | 'exited' | 'dead';
  containerId?: string;
  ports?:      Record<string, number>;
  health?:     'healthy' | 'unhealthy' | 'starting' | 'none';
  healthCheck?: { completedAt: string; exitCode: number };
  startedAt?:  string;
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` sẽ in ra thông tin này.

Trạng thái sức khỏe (`health`) chỉ phản ánh phép thăm dò (probe) Docker hiện tại khi container đang ở trạng thái `running`. Một container đã dừng,
tạm dừng hoặc đang khởi động lại sẽ báo cáo trạng thái vòng đời của nó cùng `health: none`;
kết quả probe được Docker lưu lại từ lần chạy trước sẽ không được tái sử dụng làm đánh giá hiện tại.
`startedAt` và `healthCheck` (`{ completedAt, exitCode }`) chỉ được điền vào
`IStackInfraStatus['services'][name]` khi container đang `running`,
`exitCode` là một số nguyên an toàn, và phép so sánh ở độ chính xác nano giây xác nhận
`completedAt >= startedAt` — các probe từ vòng đời trước của container sẽ bị loại bỏ
ngay cả khi xảy ra trong cùng một mili giây. `healthCheck` là siêu dữ liệu chẩn đoán
cho probe gốc (native probe) hoàn tất gần nhất (khác với `health` tổng hợp, và giá trị này
có thể lặp lại qua các lần poll khi chưa có probe mới hơn hoàn tất).
Các lỗi thoát (exit failure), tình trạng bị OOM kill và nguyên nhân của chúng vẫn có sẵn trong `error`. Cùng dữ liệu đọc này được dùng cho CLI, Console và sơ đồ topology.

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

Bộ đối soát chạy mỗi 30 giây, cộng thêm khi có yêu cầu (`omnitron infra up` /
`infra down`).

### Áp dụng các khai báo đã thay đổi {#applying-changed-declarations}

Sau khi đọc lại cấu hình của một dự án, việc khởi động stack đang dừng hoặc gặp lỗi
sẽ giải quyết lại khai báo hạ tầng hiện tại. Trình quản lý cục bộ và
node tiếp nhận đều áp dụng kế hoạch này thông qua cùng một luồng cấp phát. Một observer
đang tồn tại sẽ được tái sử dụng; khai báo đầu tiên của nó không phải là bộ nhớ đệm vĩnh viễn. Việc khởi động một stack đang chạy vẫn giữ tính lũy đẳng (idempotent) và không triển khai các thay đổi cấu hình.

Khi image, biến môi trường, mount, command hoặc health check gốc thay đổi, chúng sẽ đi qua
quy trình đối soát đặc tả thông thường. Chỉ những container bị ảnh hưởng mới được tạo lại;
các service không đổi vẫn giữ nguyên định danh gốc của chúng. Các named volume được giữ nguyên tại chỗ.
Việc thay đổi thiết lập cơ sở dữ liệu hoặc bucket sẽ làm mất hiệu lực kết quả sẵn sàng trước đó ngay cả
khi đặc tả container không đổi, và phần thiết lập bắt buộc phải thành công lại từ đầu.
Việc thay thế container có thể làm gián đoạn service bị ảnh hưởng: hãy lên kế hoạch cho sự gián đoạn đó
và xác minh tính tương thích dữ liệu/schema trước khi áp dụng khai báo đã thay đổi.

Bản ứng viên hoàn chỉnh được giải quyết xong trước khi thay thế định nghĩa trước đó.
Các lượt quét sức khỏe trước đó, quá trình đối soát gốc và dọn dẹp endpoint sẽ xả hết (drain) trước.
Các thao tác đồng thời như cấp phát, dừng, làm mới quyền sở hữu hoặc bàn giao backend không thể âm thầm
xác nhận một thao tác xung đột trên cùng một stack. Một lần thử lại thất bại vẫn giữ lại
observer và trạng thái mong muốn đã được chấp nhận để chẩn đoán và thử lại. Kết quả giải quyết không hợp lệ
sẽ giữ nguyên định nghĩa trước đó.

Việc xóa một khai báo sẽ giải phóng observer của nó; nó **không** xóa
container đó hay dữ liệu của container. Việc gỡ bỏ tường minh vẫn yêu cầu đi qua luồng dừng đã được rà soát thông thường
đối với các tài nguyên thuộc sở hữu của stack. Thao tác làm mới quyền sở hữu chỉ dành cho giám sát cũng
được tách biệt: nó không thể thay đổi đặc tả của một container được giữ lại.

Hãy chạy `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
từ `apps/omnitron` sau khi build để kiểm thử việc cấu hình lại gốc, thử lại có tính lũy đẳng
và quy trình dừng/khởi động đã được rà soát với một sentinel giữ lại trên volume. Fixture này sử dụng
hai container cô lập từ `alpine:3.24` đã cache, không công bố port nào, và chỉ xóa
các container của chính nó cùng volume tạm sau khi xác minh.

### Container bạn vừa dừng tự chạy lại {#a-container-you-stopped-comes-back}

Đây là tình huống người vận hành thường gặp đầu tiên và rất dễ nhầm lẫn với
vấn đề khác. **Một service đã khai báo nhưng không đang chạy sẽ được khởi động lại
trong vòng một tick** — tối đa 30 giây sau khi bạn dừng nó, lệnh `docker stop`
trông như bị hoàn tác. Daemon sẽ ghi log `Service not running — auto-restarting`.

Điều này rất đáng lưu ý trước khi bạn cố gắng tái hiện sự cố gián đoạn đối với
hạ tầng: `docker stop sample-dev-redis` chỉ có tác dụng cho đến tick đối soát tiếp theo,
thay vì giữ service dừng hẳn. Giá trị `RestartCount` của bản thân container
vẫn là `0` — Docker không làm việc đó — trong khi `StartedAt` dịch chuyển, đó là cách bạn
phân biệt hiện tượng này với chính sách restart của Docker. Để giữ cho một service ngừng chạy, hãy dừng nó
qua `omnitron infra down` (vì đây là chủ đích được khai báo, không phải sự sai lệch để
bộ đối soát sửa), hoặc chạy một container dùng một lần mà daemon không quản lý.

### Khi bộ đối soát ngừng thử lại {#when-it-stops-trying}

Một lần khởi động lại thất bại sẽ bước vào cơ chế lùi thời gian theo cấp số nhân (exponential backoff): 30 giây, tăng gấp đôi cho đến mức trần
15 phút. Việc khôi phục một container đang chạy nhưng ở trạng thái **unhealthy** sử dụng cùng khoảng trễ đó
và đếm mọi lần thử tạo lại, bao gồm cả lần tạo thành công nhưng container mới
chưa chuyển sang healthy. Trạng thái `starting`, sức khỏe không xác định và một lệnh tạo thành công
không được tính là đã khôi phục. Một container đang chạy được ghi nhận là `healthy`
(hoặc không khai báo probe gốc), không có bước thiết lập bắt buộc nào bị lỗi, sẽ xóa bỏ khoảng trễ này.
Thời gian backoff vẫn hiển thị trong log chẩn đoán của daemon.

Quá trình khôi phục trạng thái unhealthy yêu cầu tất cả các điều kiện sau:

- Các probe Docker hoàn tất và thất bại khác nhau trên cùng một container ID đầy đủ và
  `StartedAt`; việc đọc lại một kết quả đã lưu đệm không được tính là một lần thất bại khác.
- Ít nhất 60 giây kể từ lần quan sát hợp lệ đầu tiên của vòng đời container unhealthy đó,
  với một lỗi mới xảy ra tại hoặc sau mốc thời gian này.
- Lần probe gần nhất không cũ hơn 60 giây, không có dấu thời gian ở tương lai hoặc trước thời điểm
  container hiện tại khởi chạy. Nếu thiếu hoặc không hợp lệ về mặt bằng chứng gốc, container sẽ được giữ nguyên
  tại chỗ và ghi log lý do quá trình khôi phục đang chờ.
- Khoảng trễ thử lại đã hết hạn và có một lần kiểm tra gốc mới ngay trước khi
  gỡ bỏ. Một container đã phục hồi, khởi động lại hoặc bị thay thế sẽ hủy quyết định đó.

Trạng thái `restarting` của chính Docker được giao cho chính sách restart gốc của nó xử lý. Quá trình tự động khôi phục sức khỏe
và cấp phát thông thường sử dụng cùng một khóa thay đổi trên từng container (per-container mutation lock),
và cả hai đều xả hết trước khi quyền sở hữu giám sát được bàn giao. Chỉ đúng native ID
có các nhãn phân bổ Omnitron khớp mới có thể bị gỡ bỏ. Đầu ra của lệnh probe
được loại trừ khỏi `healthCheck`; siêu dữ liệu này chỉ chứa thời điểm hoàn tất
và mã thoát, nên đầu ra của lệnh không thể bị rò rỉ qua trường chẩn đoán này.

Quá trình bàn giao backend giữ lại bằng chứng lỗi gốc và các khoảng trễ thử lại. Việc nhập một
snapshot cũ hơn sẽ bắt đầu một cửa sổ xác nhận mới: số lần poll lịch sử không thể
chứng minh các lần lỗi tách biệt. Việc rollback về một backend cũ hơn sẽ khôi phục chính sách
khôi phục của phiên bản đó; nó không giữ lại các bảo đảm an toàn mới hơn.

Để xác minh dấu thời gian probe thực tế của Docker và thời gian chờ đã trôi qua, hãy chạy
`node test/runtime/native-health-recovery.mjs dist` từ `apps/omnitron` sau khi
build. Lệnh này dùng image `alpine:3.24` đã cache trong một container dùng một lần với
0.25 CPU, 32 MiB bộ nhớ, không mạng, port hay volume. Nó quan sát lỗi thực tế
và quá trình phục hồi trong ít nhất 60 giây, sau đó chỉ xóa container của chính nó.

## Bộ dọn dẹp endpoint ảo {#phantom-endpoint-janitor}

Các ứng dụng bị sập hoặc bị gỡ bỏ sẽ để lại các giá trị env injection cũ
trong kho trạng thái. Bộ dọn dẹp endpoint ảo (phantom janitor) sẽ quét dọn chúng:

- Các endpoint chỉ được tham chiếu bởi các ứng dụng đã bị gỡ bỏ → được đánh dấu là phantom.
- Các phantom endpoint cũ hơn khoảng thời gian lưu giữ sẽ bị xóa khỏi kho trạng thái.
- Các container Docker bên dưới sẽ không bị xóa trừ khi được yêu cầu rõ ràng
  (người vận hành có thể muốn giữ lại dữ liệu).

## Bí mật trong hạ tầng {#secrets-in-infrastructure}

Được khai báo thông qua `secrets` cho mỗi dịch vụ:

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

Chuỗi trước dấu `:` là tên logic được dùng trong template; phần
`{ secret: 'X' }` trỏ tới một khóa trong kho bí mật được mã hóa của daemon
(`omnitron secret set X ...`). Các bí mật được phân giải
**tại thời điểm chèn (injection time)** — không bao giờ ghi ra đĩa.

## Kiểm tra trạng thái theo từng dịch vụ {#health-checks-per-service}

Một health check là một cặp `{ type, target }` phân biệt duy nhất,
không phải một tập hợp các khối probe lồng nhau:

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

Bốn loại probe — `http`, `tcp`, `command`, và `jsonrpc` (dành cho các daemon
JSON-RPC 2.0 và các RPC node). Cổng hạ tầng sử dụng các probe này để quyết định
khi nào mở cổng khởi động cho các ứng dụng phụ thuộc.

### Probe JSON-RPC có giới hạn và tài khoản probe riêng tư {#bounded-jsonrpc-probes}

Các health check JSON-RPC giữ nguyên lệnh `CMD-SHELL` hiện có và
`containerSpecHash` trừ khi bạn bật tùy chọn `boundedProbe: true` (một cấu hình
`docker.healthCheck` tường minh luôn được ưu tiên). Việc bật/tắt `boundedProbe`
sẽ làm thay đổi health check Docker bất biến và yêu cầu thay thế container đã
được rà soát theo cả hai chiều (`--infrastructure preserve` từ chối các sai lệch về spec):

- **Thời gian chờ theo ngân sách & cờ `curl` an toàn:** Yêu cầu `timeout >= 2ms` ở lớp Docker bên ngoài
  (mặc định `'10s'`). Omnitron phân bổ tổng thời gian truyền tải bằng 80% timeout của Docker
  và connect timeout bằng một nửa mức đó tối đa `2s` (tối thiểu `1ms`; ví dụ, `10s`
  → `2s` kết nối, `8s` `--max-time`) và chạy `curl -q -sf --globoff --noproxy '*'`
  (vô hiệu hóa `.curlrc`, proxy và URL globbing). Khi không có `requireResult`, nó
  thay thế shell bên ngoài bằng `exec curl ... --output /dev/null`.
- **Kiểm tra hợp lệ JSON-RPC 2.0 nghiêm ngặt (`requireResult: true`):** Yêu cầu
  `boundedProbe: true`, `curl` 8.4+ và `jq` bên trong container. Giới hạn kích thước
  phản hồi ở `--max-filesize 65536` (64 KiB) và xác minh mã thoát curl `0`, HTTP `200`,
  và một đối tượng JSON-RPC 2.0 duy nhất (`jsonrpc == "2.0"`, `id == "health"`, không có
  trường `error`, `has("result")`, `.result != null` — `false` và `0` là hợp lệ —
  và các số hữu hạn). Thiếu `jq` sẽ khiến probe thất bại; phần thân phản hồi và lỗi phân tích cú pháp bị
  loại bỏ để đầu ra probe không thể rò rỉ.
- **Thông tin xác thực probe cấp từ vault (`probeNetrcFile` / `probeNetrcAuth`):**
  Cấp phát hoặc xoay vòng thông tin xác thực bằng
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  lệnh này ghi `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` trong một
  thư mục `0700`). Gắn **thư mục cha** ở chế độ chỉ đọc (`readonly: true`,
  không bao giờ bind trực tiếp tệp vì sẽ ghim inode cũ qua các lần xoay vòng nguyên tử) trong
  `docker.volumes`, sau đó đặt `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true`, và bỏ qua `auth` nội tuyến.
  Các daemon xác thực bằng cookie yêu cầu một `command` tùy chỉnh hoặc `docker.healthCheck`.

## Tích hợp API gateway {#api-gateway-integration}

Khi `gateway` được cấu hình (cài sẵn hoặc tùy chỉnh), Omnitron
tạo ra cấu hình OpenResty từ `configDir` của bạn cộng với
các bản đồ upstream được tạo tự động. Tệp `gateway-generator.ts` thực hiện việc này.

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

Điều này có nghĩa là tiến trình ứng dụng của bạn có thể đổi cổng và cấu hình
nginx do người vận hành viết không cần thay đổi — bản đồ upstream được tạo
luôn trỏ tới vị trí hiện tại. Đặt `GATEWAY_UPSTREAM_TRANSPORT=unix`
khi định tuyến tới các Unix domain socket cục bộ; Omnitron chỉ mở các quy tắc tường lửa
TCP trên host có điều kiện khi các TCP upstream yêu cầu chúng.

## Ingress công khai thuộc quyền quản lý của host {#host-owned-public-ingress}

Đối với các Linux host production đa người thuê (multi-tenant), `OmnitronInfra` sở hữu một
container OpenResty công khai độc lập với các stack ứng dụng và các lần khởi động lại daemon.
Nó mang các nhãn `omnitron.host-ingress.*` chuyên biệt và cố ý bỏ qua
`omnitron.managed`, nhãn project và stack để việc tháo dỡ stack và lệnh
`infra down` thông thường không bao giờ chọn nhầm nó. Trạng thái và các bản chụp chứng chỉ bất biến riêng tư
nằm trong `~/.omnitron/host-ingress` (hãy sao lưu với quyền hạn chế);
quá trình xuất bản sử dụng `--pull never` đối với image được ghim bằng digest `@sha256:...`,
một khóa `flock` của Linux, và giới hạn tài nguyên container chặt chẽ (`1` worker, `1` CPU,
`256 MiB` RAM, `64` PID, `64 MiB` tmpfs).

Cấu hình host một lần (các thiết lập là bất biến sau khi cấu hình; listener điều khiển
chỉ lắng nghe trên `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` chỉ định `image` (`openresty/openresty@sha256:...`), `httpPort`,
`httpsPort`, `controlPort`, `certificateRoot`, và `proxyPolicy`
(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }`
hoặc `{ "mode": "direct", "trustedCidrs": [] }`). Các HTTP host không xác định và
TLS SNI không xác định sẽ bị từ chối.

Các ứng dụng xuất bản route thông qua các generation compare-and-swap được định khóa theo bộ
chủ sở hữu đầy đủ `(project, stack, app)` (`expectedGeneration: null` chỉ dùng trong
lần xuất bản đầu tiên; các upstream bị giới hạn ở địa chỉ gốc `127.0.0.1` hoặc
`::1`; `maxBodyBytes` mặc định là `16 MiB` với giới hạn `1–128 MiB`):

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron --json infra ingress status` | Trạng thái chỉ đọc: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Kiểm tra tiếp nhận chỉ đọc (quyền sở hữu, cổng dành riêng, schema, khớp SAN/khóa chứng chỉ; báo cáo `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Staging bất biến + chạy `nginx -t` thực tế mà không làm thay đổi `current` (`nativeConfigValidated: true`, trả về `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Xuất bản symlink nguyên tử + xác nhận generation qua loopback (hỗ trợ `preparedOwnerRevision` và `takeover` kế thừa ban đầu) |
| `omnitron --json infra ingress remove <manifest>` | Xóa một chủ sở hữu `(project, stack, app)` trong khi giữ nguyên các tenant khác |
| `omnitron --json infra ingress restore <manifest>` | Khôi phục một chủ sở hữu về `fromGeneration` được bảo vệ bởi `expectedGeneration` + `expectedOwnerRevision` mà không ảnh hưởng tới các tenant khác |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Hoàn tác quá trình bàn giao origin kế thừa sequence-1 ban đầu trước khi bất kỳ tenant thứ hai nào tham gia |
| `omnitron --json infra ingress recover` | Hoàn tất hoặc hoàn tác một nhật ký xuất bản hoặc takeover bị gián đoạn sau sự cố |

Để đưa một tenant vào chế độ bảo trì trong quá trình triển khai mà không làm gián đoạn
các tenant khác, hãy giữ nguyên các tên miền, TLS và `reservedPorts` của nó rồi thay thế các
location của nó bằng `[{ "path": "/", "deny": 503 }]` (trả về `503`, `Retry-After: 60`,
`Cache-Control: no-store`). Đối với lần di chuyển ban đầu từ một origin chạy mạng host thuộc quyền sở hữu của ứng dụng,
hãy cung cấp bộ mô tả `takeover` (`containerId`, `containerName`,
`expectedLabels`, và probe `certificateSha256` DER nhánh lá được ghim) trong lần
`validate`/`apply` đầu tiên; `stack start --infrastructure preserve --dry-run` theo dõi
thực thể tiền nhiệm đã xác minh dưới mục `retainedIngress`. Xem
[HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-INGRESS.md).

## Liên kết hạ tầng được giữ lại {#retained-infrastructure-bindings}

Khi di chuyển một stack rời khỏi hạ tầng thuộc quyền sở hữu của host kế thừa (`postgres`,
`minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`)
chạy qua Unix socket cục bộ như một giao thức giám hộ tường minh sử dụng
niêm phong song phương Ed25519 + X25519 ECDH-ES/A256GCM:

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron retained-bindings identity` | In ra danh tính khóa công khai của bên giám hộ để niêm phong song phương |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Phê duyệt một phiếu liên kết kế thừa đã được rà soát đối chiếu với digest khai báo chính xác của nó |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Niêm phong hoặc áp dụng một capsule liên kết đã được phê duyệt vào tệp đầu ra mới |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Thu hồi một phiếu liên kết đã được phê duyệt trước đó |

## Giao diện CLI {#cli-surface}

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron infra up` | Cấp phát toàn bộ hạ tầng |
| `omnitron infra down` | Dừng và xóa các container độc lập thuộc quyền sở hữu theo ID Docker quan sát được. Các volume của chúng được giữ lại. Cờ `--volumes` kế thừa sẽ trả về lỗi. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Danh mục trên host cục bộ hoặc các container quan sát được và thiết lập của stack đã chọn |
| `omnitron infra logs [service] [-f] [-n N]` | Theo dõi log của container |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Mở shell PostgreSQL của stack cục bộ hoặc chạy SQL một lần. Lệnh trả về mã thoát của client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Mở shell Redis của stack cục bộ hoặc thực thi một lệnh Redis trong cơ sở dữ liệu đã chọn. |
| `omnitron infra migrate [app] [--dry-run]` | Phân giải và chạy các script migration của gói workspace theo thứ tự phụ thuộc. Dùng `--dry-run` để kiểm tra các gói. |
| `omnitron infra reset --yes` | Tạo lại các container độc lập thuộc quyền sở hữu và tái sử dụng các volume hiện có của chúng. |

Khi nhiều stack có cùng một dịch vụ trên một host, hãy chọn stack sở hữu một cách tường minh. CLI đối chiếu nhãn project và stack rồi mở container được kiểm tra theo ID. Một cơ sở dữ liệu ứng dụng theo phạm vi bị thiếu sẽ kết thúc lệnh bằng một lỗi. Đối với stack từ xa, hãy mở terminal trên node của nó và chạy lệnh tại đó.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Tham khảo đầy đủ: [CLI / Hạ tầng](./cli.md#infrastructure).

## Các chế độ lỗi {#failure-modes}

| Triệu chứng | Nguyên nhân | Cách khắc phục |
| ----------- | ----------- | -------------- |
| Ứng dụng bị kẹt ở trạng thái "waiting for infrastructure" | Dịch vụ thiết yếu không khỏe mạnh hoặc quá thời gian chờ | Chạy `omnitron infra status` để kiểm tra; tăng `startupTimeout` |
| `omnitron infra up` báo xung đột cổng | Hai stack tranh chấp cùng một cổng | Sử dụng `portOffsets` trong thiết lập stack |
| Reconciler liên tục tạo lại container | Image đã thay đổi nhưng cache bị cũ | Chạy `docker pull` hoặc `omnitron infra reset` |
| Biến môi trường ảo (phantom) trong ứng dụng | Khai báo dịch vụ cũ chưa được dọn dẹp | Bộ dọn dẹp phantom tự động xử lý; chạy lại sau khoảng thời gian lưu giữ |
| Health check đạt nhưng ứng dụng không kết nối được | Tường lửa mạng / sai lệch mạng Docker | Xác minh container đang nằm đúng mạng; kiểm tra `omnitron infra logs <service>` |

## Các mẫu thiết kế cần tránh {#anti-patterns}

- **Mã hóa cứng `DATABASE_URL` trong mã nguồn ứng dụng.** Toàn bộ mục đích
  của phân hệ này là chèn biến đó tự động. Hãy đọc từ `process.env.DATABASE_URL`.
- **Bỏ qua `critical: true` trên các dịch vụ thiết yếu.** Nếu thiếu nó,
  ứng dụng sẽ khởi động trước khi cơ sở dữ liệu sẵn sàng và bị sập
  nghiêm trọng. Giá trị mặc định là `true`; hãy giữ nguyên nó.
- **Chia sẻ một thực thể `redis` giữa dev và staging mà không có DB
  offset.** Không gian khóa sẽ bị đụng độ. Hãy sử dụng `portOffsets` và
  `redisDbOffset`.
- **Dùng thao tác reset container để xóa sạch cơ sở dữ liệu.** Lệnh reset giữ lại các named volume. Hãy dùng quy trình bảo trì đã được rà soát của chính cơ sở dữ liệu để thay đổi nội dung của nó.
- **Nhúng bí mật trực tiếp trong env template dưới dạng chuỗi hằng.** Hãy sử dụng
  template `${secret:X}`; daemon sẽ giải mã tại thời điểm chèn.
- **Bỏ qua bộ phân giải để tự viết Docker compose bằng tay.**
  Sự sai lệch so với `omnitron.config.ts` sẽ gây ra tình trạng reconciler khởi tạo lại liên tục (thrashing).

## Kiểm tra mức độ sẵn sàng trước khi cấp phát {#readiness-before-provisioning}

Hãy dùng `omnitron stack diagnose <project> <stack>` hoặc **Stacks → Diagnose** trước khi
khởi chạy một môi trường. Đây là thao tác kiểm tra quan sát, không phải chạy thử
các hook của ứng dụng. Nó phân giải kế hoạch hạ tầng cục bộ bằng chính bộ
phân giải dùng cho quá trình cấp phát, nhưng không giữ chỗ cổng mạng hay đăng ký chủ sở hữu mới.

Các yêu cầu về cơ sở dữ liệu và bucket được suy luận tự động vẫn được giữ nguyên khi
có ghi đè tường minh về cổng hoặc thông tin xác thực. Các khai báo xung đột cho cùng một
container sẽ khiến kế hoạch bị từ chối thay vì âm thầm chọn đặc tả của ứng dụng đầu tiên.
Một preset dịch vụ không hợp lệ sẽ làm quá trình phân giải thất bại thay vì quay về dùng một
kế hoạch cũ khác. Xem [báo cáo mức độ sẵn sàng trên Console](./console.md#stacks) để biết phạm vi kiểm tra và
[mã thoát CLI](./cli.md#stack-management) cho tác vụ tự động hóa.

## Xem thêm {#see-also}

- [Cấu hình](./configuration.md) — nơi khai báo `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Tài liệu tham khảo dịch vụ](./services-reference.md) — các phương thức của `OmnitronInfra`
- [Kiến trúc](./architecture.md#infrastructure-subsystem) — vị trí của hệ thống con này trong tổng thể
