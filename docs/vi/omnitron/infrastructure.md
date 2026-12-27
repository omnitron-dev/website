---
sidebar_position: 8
id: "vi/omnitron/infrastructure"
slug: "/vi/docs/omnitron/infrastructure"
title: "Hạ tầng"
description: "Cấp phát khai báo cho Postgres / Redis / S3 / các container tùy chỉnh."
locale: "vi"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "17cb9103432824e6"
---

# Hạ tầng {#infrastructure}

Omnitron xem hạ tầng như **các phụ thuộc khai báo của ứng dụng**. Một ứng dụng khai báo những gì nó cần (một cơ sở dữ liệu Postgres, một instance Redis, một daemon blockchain tùy chỉnh, bất cứ thứ gì). Stack sở hữu sẽ cấp phát các dịch vụ còn thiếu, phân giải tham số kết nối và truyền (inject) chúng khi khởi động ứng dụng. Một node allocation hoặc stack được quản lý từ bên ngoài sẽ sử dụng cấu hình kết nối tường minh mà không cấp phát thêm một bản sao nào khác của các dịch vụ đó.

Sử dụng [không gian làm việc topology](./topology.md) để kiểm tra vị trí đặt (placement) và các liên kết (binding). Việc sửa chữa liên node (cross-node repair), phân bổ theo tài nguyên và khôi phục dữ liệu tuân theo [thiết kế control-plane](./resilient-control-plane.md); chỉ riêng việc cấp phát container không tự động đảm bảo các cơ chế đó.

Đã kiểm chứng đối chiếu với `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — dịch vụ điều phối (orchestrator service)
- `service-resolver.ts` — chọn provider phù hợp cho từng stack
- `container-runtime.ts` — Docker provider
- `stack-infra-manager.ts` — vòng đời theo từng stack
- `server-registry.ts` — sổ đăng ký kết nối bare-metal
- `config-normalizer.ts` — xác thực schema
- `host-ingress.service.ts` — Vòng đời host ingress dùng chung
- `host-ingress-config.ts` — Cấu hình host gateway
- `infrastructure-gate.ts` — rào cản sẵn sàng (chặn khởi động ứng dụng cho đến khi các dịch vụ phụ thuộc khỏe mạnh)
- `phantom-endpoint-janitor.ts` — Dọn dẹp các phân giải không còn hiệu lực
- `presets/` — các preset tích hợp sẵn (postgres, redis, minio, openresty, tor)
- `runtime/` — Các hợp đồng runtime của provider
- `types.ts` — các kiểu công khai (public types)
:::

## Hai tầng khai báo {#two-layers-of-declaration}

| Tầng | Những gì bạn khai báo | Ở đâu |
| ----- | --------------------- | ----- |
| **Hệ sinh thái** | Những dịch vụ nào tồn tại cho toàn bộ dự án | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Ứng dụng** | Những gì ứng dụng cụ thể này cần | `config/default.json` → `omnitron: { ... }` |

Tầng hệ sinh thái quy định "chúng tôi chạy Postgres ở cổng 5432 với các cơ sở dữ liệu này"; tầng ứng dụng quy định "tôi cần truy cập vào cơ sở dữ liệu `main` với các biến môi trường này". Bộ phân giải (resolver) sẽ nối kết hai tầng này lại với nhau.

## Quyền sở hữu hạ tầng {#infrastructure-ownership}

Việc phát hiện phụ thuộc chỉ trả lời câu hỏi ứng dụng cần gì. Nó không cấp quyền cho mọi node được phép cấp phát phần phụ thuộc đó hoặc chạy các migration của nó. Trường `infrastructureOwnership` của stack khai báo trách nhiệm đó:

| Chế độ | Trách nhiệm |
| --- | --- |
| `stack` (mặc định) | Stack hợp nhất các yêu cầu được phát hiện với các khai báo hạ tầng, cấp phát dịch vụ và chịu trách nhiệm về các migration của chúng |
| `controller` | Một local node allocation được tạo tự động sẽ khởi chạy ứng dụng bằng các cấu hình kết nối do controller cung cấp; trường `managedOrigin` của nó xác định dự án/stack nguồn |
| `external` | Stack khởi chạy ứng dụng kết nối tới các dịch vụ hiện có được cấu hình tường minh; một nhà vận hành bên ngoài chịu trách nhiệm cấp phát và migration |

Các allocation được tạo tự động sẽ bao gồm cả hai trường cùng nhau:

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

Controller vẫn chịu trách nhiệm cho hạ tầng của stack nguồn. Việc khởi động lại node allocation của nó không được diễn giải lại các yêu cầu ứng dụng thành các container `sample/deployed` mới, không được thay thế các endpoint cơ sở dữ liệu/Redis mặc định hoặc chạy lại migration. Allocation được tạo giữ lại cấu hình ứng dụng đã phân giải và liên kết nguồn tường minh của nó. Điều này chi phối các giai đoạn cấp phát và migration của Omnitron; các hook khởi động do ứng dụng sở hữu vẫn tuân theo cấu hình riêng của ứng dụng và phải tôn trọng cùng chính sách sở hữu đó.

Các chế độ không sở hữu (non-owning) chỉ áp dụng cho các local application allocation, không áp dụng cho remote/cluster stack của controller. Chúng từ chối các khai báo hạ tầng cấp stack và `serviceOverrides`, đồng thời bỏ qua các giá trị mặc định của hệ sinh thái thuộc về các stack khác; hãy cung cấp kết nối ứng dụng một cách tường minh. Một stack sở hữu vẫn có thể sử dụng các ghi đè bên ngoài theo từng dịch vụ khi chỉ một số phần phụ thuộc là từ bên ngoài. Các chẩn đoán quyền sở hữu phân biệt các trường hợp này với tình trạng Docker daemon không khả dụng. Trạng thái sẵn sàng bên ngoài vẫn là **unknown** (không xác định) cho đến khi khả năng truy cập endpoint, thông tin xác thực và schema được kiểm chứng bằng các kiểm tra phù hợp; việc bỏ qua cấp phát không phải là bằng chứng cho thấy cơ sở dữ liệu đã sẵn sàng.

Một lần làm mới quyền sở hữu (ownership refresh) có thể giải phóng các bộ giám sát trong tiến trình (in-process monitor) đã lỗi thời khi một stack chuyển sang trạng thái không sở hữu. Nó không dừng hoặc xóa container, không thay đổi volume hay chạy migration. Một allocation cũ có `managedOrigin` nhưng không có chế độ sở hữu tường minh sẽ thất bại theo hướng đóng (fail closed) cho đến khi được migrate. Một cấu hình được tạo cũ chưa liên kết (unbound) không thể được nhận diện từ tên của nó; nó cần một liên kết nguồn đã được kiểm toán và runtime tương thích. Bộ sinh (generator) mới không tự động sửa ngược cho các node đang chạy.

Việc dừng bảo trì bằng `--keep-infrastructure` cũng giữ lại một chính sách bảo tồn bền vững. Quá trình khởi động bảo tồn đã được rà soát sẽ kiểm tra lại các tài nguyên native hiện có mà không cấp phát hay chạy lại bước thiết lập và migration. Lệnh khởi động thông thường và tự động khởi động (autostart) không thể bỏ qua chính sách đó. Hãy làm theo [hướng dẫn rà soát khởi động bảo tồn](./cli.md#restart-with-preserved-infrastructure) khi khôi phục bản phát hành đang giữ lại; chỉ chọn đối soát (reconciliation) được rà soát riêng khi các thay đổi đó là có chủ đích.

## Trạng thái sẵn sàng bao gồm thiết lập dịch vụ bắt buộc {#readiness-includes-required-service-setup}

Một container đang chạy, một kiểm tra sức khỏe (health probe) native thành công và quá trình thiết lập dịch vụ hoàn tất là các sự kiện tách biệt nhau. Omnitron lưu giữ cả ba. Một preset có `postProvision` phải hoàn thành thành công trước khi hạ tầng đạt trạng thái sẵn sàng. Việc tạo cơ sở dữ liệu PostgreSQL cùng các extension bắt buộc, và việc tạo bucket MinIO với chế độ tắt truy cập ẩn danh, đều là các thiết lập bắt buộc. Thành công một phần không cho phép stack báo cáo trạng thái sẵn sàng; thông tin chẩn đoán sẽ chỉ rõ khai báo nào bị lỗi.

Sử dụng `omnitron infra status --stack <project>/<stack>` hoặc `omnitron stack status <project> <stack>` để xem trạng thái thiết lập và lý do. Console hiển thị cùng bằng chứng đó trong mục Containers và hạ tầng stack. Cột trạng thái sức khỏe Docker vẫn là kết quả kiểm tra native; nó có thể hiển thị `healthy` ngay bên cạnh một thiết lập bị lỗi. `pending` nghĩa là quá trình thiết lập chưa hoàn tất, `ready` xác nhận đã hoàn thành cho thế hệ container được quan sát, và `failed` bao gồm lý do lỗi. Một quan sát thiết lập bị thiếu là **not verified** (chưa được xác thực); một daemon cũ hơn hoặc danh sách chỉ có native không thể chứng minh quá trình thiết lập đã thành công. Khi local daemon không khả dụng, lệnh `infra status` không có phạm vi sẽ gắn nhãn dữ liệu chỉ có native.

Khi không có `--stack`, danh sách kiểm kê bao phủ máy hiện tại. Với `--stack example/dev`, controller phân giải dự án và stack công khai, sau đó chọn các container cục bộ dựa trên các nhãn sở hữu đã đăng ký của chúng. Đối với một remote stack hoặc cluster stack, câu trả lời đến từ các node của nó. Một node báo cáo không có dịch vụ nào được nhận diện tách biệt với một node không báo cáo danh sách kiểm kê của nó. Độ phủ theo từng node không đầy đủ sẽ trả về mã thoát khác 0 và giữ lại các hàng từ những node có phản hồi. Nếu controller không thể phân giải stack được yêu cầu, lệnh sẽ báo lỗi.

Thiết lập bị lỗi được thử lại với độ trễ tăng dần có giới hạn (bounded backoff) trong khi sức khỏe native còn cho phép. Quá trình này không khởi động lại một container đang khỏe mạnh. Định danh container mới, thời điểm khởi động lại hoặc các khai báo thiết lập bị thay đổi sẽ làm mất hiệu lực của xác nhận trước đó. Việc bàn giao backend giữ nguyên các quan sát; việc thăm dò native không thể xóa trạng thái thiết lập bị lỗi. Một backend cũ hơn không thực thi các chẩn đoán thiết lập mới này sau khi rollback.

Các hook preset tùy chỉnh phải có tính lũy đẳng (idempotent) và ném lỗi khi bất kỳ bước bắt buộc nào thất bại. Các extension PostgreSQL phải tồn tại trong image đã chọn. Các lần thử lại thiết lập MinIO khôi phục `anonymous=none` ngay cả đối với một bucket được tạo bởi cấu hình cũ hơn. Lỗi thiết lập sử dụng chẩn đoán của Titan và ẩn bớt thông tin xác thực dịch vụ đã biết trước khi giới hạn độ dài văn bản. Kết quả sẵn sàng của hạ tầng không chứng thực cho các migration schema ứng dụng, các dịch vụ bên ngoài hay sức khỏe đầu-cuối (end-to-end) của ứng dụng; những thành phần đó có các kiểm tra riêng biệt.

Bài kiểm tra hồi quy native `node test/runtime/preset-readiness.mjs dist` (chạy từ `apps/omnitron` sau khi build) yêu cầu các image preset PostgreSQL và MinIO đã được cache sẵn. Nó chỉ tạo các container riêng tư không có mạng hoặc cổng được publish, giới hạn CPU/bộ nhớ và dữ liệu lưu trên bộ nhớ, rồi xóa chính xác các container đó ngay sau khi chạy xong.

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

- **Dạng rút gọn preset (Preset shorthand)** — `{ preset: 'postgres', config?: {...} }`. Sổ đăng ký preset sẽ mở rộng thành một `IServiceRequirement` đầy đủ.
- **Yêu cầu đầy đủ (Full requirement)** — đối tượng `IServiceRequirement` trực tiếp dành cho các dịch vụ tùy chỉnh.

### Các preset tích hợp sẵn {#built-in-presets}

| Preset | Loại | Cổng mặc định | Ghi chú |
| ------ | ---- | ------------- | ------- |
| `postgres` | database | `5432` | Có thể cấu hình extension, database, phiên bản |
| `redis` | cache | `6379` | Có thể cấu hình chính sách maxmemory |
| `minio` | storage | `9000` (API), `9001` (console) | Bucket, hạn mức (quota), công khai/riêng tư |
| `openresty` | gateway | `8080` | Mount `configDir`, Lua có thể hot-reload |
| `tor` | daemon | có thể cấu hình | Hỗ trợ dịch vụ ẩn (hidden service) |

Các preset được đánh phiên bản: việc nâng phiên bản omnitron có thể thay đổi các giá trị mặc định của preset, nhưng mỗi dự án sẽ ghim cấu hình hệ sinh thái riêng của mình.

### Dạng cũ (Legacy shape) {#legacy-shape}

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

Vẫn hoạt động để đảm bảo tương thích ngược, nhưng ánh xạ `services: { ... }` hợp nhất là dạng chuẩn mực cho các bước phát triển về sau.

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

Bộ phân giải hợp nhất phần này với khai báo cấp hệ sinh thái và tạo ra các biến môi trường truyền vào cho từng ứng dụng.

### Các giá trị boolean rút gọn {#shorthand-booleans}

| Khai báo | Tác dụng |
| ----------- | -------- |
| `"database": true` | Tự động tạo một cơ sở dữ liệu cho ứng dụng này trong Postgres dùng chung; truyền `DATABASE_URL` |
| `"database": { "dedicated": true }` | Cấp phát một container Postgres riêng |
| `"database": { "dialect": "mysql" }` | Gợi ý dialect (kiến trúc preset hỗ trợ các lựa chọn thay thế; hiện tại chỉ có `postgres` được tích hợp sẵn) |
| `"redis": true` | Tự động gán một chỉ mục DB Redis; truyền `REDIS_URL` |
| `"redis": { "dedicated": true }` | Container Redis riêng |
| `"s3": true` | Bucket mặc định trên MinIO dùng chung |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket được đặt tên kèm hạn mức |

### Hạ tầng tùy chỉnh {#custom-infrastructure}

Đối với các ứng dụng cần hạ tầng vượt ngoài các preset, hãy khai báo một `IServiceRequirement` đầy đủ dưới `infrastructure: { <name>: {...} }`.

## `IServiceRequirement` — cấu trúc phổ quát {#iservicerequirement--the-universal-shape}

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
| -------- | --------------- |
| `${host}` | Hostname / IP được bộ cấp phát phân giải |
| `${port:<name>}` | Cổng đã phân giải cho cổng được đặt tên |
| `${secret:<name>}` | Giá trị secret đã giải mã tại runtime |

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

### Các chế độ mạng {#network-modes}

`networkMode` cho phép một khai báo cấp phát khác nhau tùy theo từng môi trường:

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

Đặt `networkMode` ở cấp stack hoặc qua biến môi trường; bộ phân giải sẽ chọn biến thể phù hợp.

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

**Infrastructure gate** (`infrastructure-gate.ts`) chặn việc khởi động ứng dụng cho đến khi mọi dịch vụ có `critical: true` đều khỏe mạnh. Các dịch vụ không thiết yếu được xử lý theo cơ chế nỗ lực tối đa (best-effort).

## Ghi đè cấp stack {#stack-level-overrides}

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

Các ghi đè cũng có thể được giới hạn theo phạm vi ứng dụng bằng cách sử dụng các khóa `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Nhà cung cấp Docker {#docker-provider}

Docker là mặc định cho các stack `dev` / `test`. Nhà cung cấp này thực hiện:

1. Kéo image về (nếu chưa có trên máy cục bộ).
2. Tạo mạng container nếu chưa tồn tại.
3. Khởi chạy container với các port / volume / env đã khai báo.
4. Thăm dò healthcheck của Docker cho đến khi đạt trạng thái healthy (hoặc hết `startupTimeout`).
5. Báo cáo `ContainerState` cho resolver.

Vòng đời của container được đối soát liên tục — nhà cung cấp sẽ định kỳ xác minh các dịch vụ đã khai báo khớp với các container đang chạy. Các container bị trôi cấu hình sẽ được khởi động lại; các container mồ côi sẽ bị xóa bỏ.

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

Lưu ý rằng `volumes` là một **map** (`name → path | spec`), không phải mảng, và biến môi trường của container dùng trường `environment` (không phải `env`). Không có trường `privileged` / `capabilities`.

### Giới hạn tài nguyên container {#container-resource-limits}

`docker.resources` áp dụng cho các container dịch vụ và ứng dụng Docker thông qua cùng một bộ cấp phát:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Kích thước bộ nhớ sử dụng đơn vị nhị phân của Docker. Giới hạn RAM hoặc mức đặt trước (reservation) dương phải tối thiểu là 6 MiB; mức đặt trước không thể vượt quá giới hạn cứng khác 0. Mức đặt trước là mục tiêu mềm, không phải trần cứng. Giá trị bộ nhớ hoặc CPU bằng 0 sẽ gỡ bỏ giới hạn đó; nó không cấu hình swap. Giá trị CPU phải hữu hạn, không âm và biểu diễn được chính xác theo đơn vị nano CPU. Kích thước bộ nhớ dùng chung (shared-memory) bằng 0 sẽ chọn giá trị mặc định của Docker. Khi có mặt, `docker.shmSize` ở cấp cao nhất sẽ ghi đè lên `docker.resources.shmSize`.

Quá trình kiểm tra hợp lệ chạy trước khi tạo mạng, volume hoặc container. Sau khi tạo, Omnitron kiểm tra `HostConfig` thực tế của Docker, bao gồm cả các ghi đè CPU-quota; chỉ riêng nhãn đặc tả mong muốn (desired-spec label) không phải là bằng chứng cho thấy các giới hạn đang được thực thi. Quan sát tương tự này cũng tham gia vào quá trình đối soát hạ tầng và tiếp nhận bàn giao (handoff adoption).

**Các bản triển khai hiện có:** các phiên bản trước đây có thể giữ lại khai báo tài nguyên mà không truyền chúng sang Docker. Quá trình đối soát hiện báo cáo các container đó ở trạng thái cần tạo lại, bao gồm cả các dịch vụ có trạng thái (stateful). Hãy kiểm tra kỹ kế hoạch, các named volume, phiên bản image đã ghim và giới hạn thực tế trước khi bước vào khung thời gian bảo trì. Quá trình bàn giao backend phải từ chối hạ tầng không khớp thay vì âm thầm chấp nhận; việc thay đổi ID container thay thế là điều bình thường khi cần tạo lại. Các named volume hiện có được tái sử dụng, nhưng việc thay thế container sẽ làm gián đoạn dịch vụ.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Các named volume được tạo theo nhu cầu và tồn tại qua các lần khởi động lại container. Bind mount đọc nguyên văn từ các đường dẫn trên máy chủ (host).

## Nhà cung cấp bare-metal {#bare-metal-provider}

Đối với các stack `prod` (hoặc bất cứ nơi nào bạn không muốn dùng Docker), hãy khai báo các gợi ý cấp phát bare-metal. Những gợi ý này cho Omnitron biết cách cài đặt / định vị / xác thực dịch vụ trên máy chủ đích:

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

Đối với máy chủ bên ngoài mà bạn không quản lý, hãy ưu tiên dùng `serviceOverride` của stack với `external: { host, ports }` (xem bên dưới) — cách này tắt việc cấp phát và chỉ đấu nối kết nối.

### `IBareMetalServiceConfig` {#ibaremetalserviceconfig}

```typescript
interface IBareMetalServiceConfig {
  apt?:             { latest: string[]; repository?: string };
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

Không có lớp khám phá dịch vụ (service-discovery) ở đây (không có provider `consul` / `k8s`) — cấu hình bare-metal mô tả cách cài đặt và bố cục trên đĩa. Các endpoint bên ngoài đang hoạt động được đấu nối qua `serviceOverrides.external`.

### Theo dõi các gói trên máy chủ {#tracking-host-packages}

Khai báo các gói phụ thuộc trên máy chủ (host) bên dưới biến thể bare-metal sử dụng chúng. Ví dụ: một dịch vụ dùng Tor proxy cấp hệ thống có thể theo dõi bản phát hành ổn định (stable) cho bản phân phối của máy chủ.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Kho lưu trữ HTTPS tùy chọn sẽ chọn kênh nhị phân `<VERSION_CODENAME>/main` của nó. Hãy cấu hình kho này trên node cùng với khóa `Signed-By` giới hạn phạm vi. Nếu không chỉ định kho lưu trữ, chính sách APT của máy chủ sẽ chọn gói ứng viên. Một phụ thuộc systemd chẳng hạn như `Requires=tor@default.service` chỉ sắp xếp thứ tự dịch vụ và không mang ràng buộc phiên bản gói.

`omnitron infra inspect <project>/<stack>` đọc các chỉ mục cục bộ và báo cáo phiên bản đã cài đặt, phiên bản ứng viên, các gói đang bị giữ (hold) và sự sai lệch nguồn. Quản trị viên có thể xem cùng bằng chứng này tại **Stacks → Diagnose → Inspect hosts** trong Console. Quá trình cấp phát stack sẽ làm mới các chỉ mục trước khi phân giải phiên bản. Bản xem trước liệt kê mọi gói phụ thuộc bắc cầu mới. Quá trình cấp phát kiểm tra lại lựa chọn đó và từ chối việc gỡ bỏ, hạ cấp, thay đổi các gói đã cài đặt khác hoặc tập hợp phụ thuộc bị thay đổi. Các script bảo trì gói có thể khởi động lại dịch vụ, vì vậy hãy rà soát bản nâng cấp trực tiếp trong khung thời gian bảo trì. Kiểm tra gói chạy trong quá trình kiểm tra (inspection) và cấp phát (provisioning). Hãy cấu hình bảo trì vá lỗi theo lịch trên máy chủ khi bạn cần cập nhật giữa các lần triển khai.

Preset Docker `tor` có vòng đời gói riêng biệt. Entrypoint Alpine 3.24 của nó phân giải Tor từ nhánh ổn định (stable) khi khởi động, kể cả khi container đã cài đặt sẵn gói. Các tiến trình đang chạy vẫn giữ nguyên tệp nhị phân hiện tại cho đến khi được khởi động lại. Hãy kiểm tra proxy hệ thống và cổng onion (onion gateway) một cách độc lập.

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

`omnitron infra status` / `omnitron infra ps` sẽ in thông tin này ra.

Trạng thái sức khỏe (health) là kết quả thăm dò Docker hiện thời chỉ khi container đang ở trạng thái `running`. Một container đã dừng, tạm dừng hoặc đang khởi động lại sẽ báo cáo trạng thái vòng đời của nó và `health: none`; kết quả thăm dò do Docker lưu từ lần chạy trước không được tái sử dụng làm phán quyết hiện tại. Lỗi thoát (exit failure), tình trạng bị OOM kill và lý do của chúng vẫn khả dụng trong `error`. Cùng một dữ liệu đọc này được cung cấp cho CLI, Console và sơ đồ topology.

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

Bộ đối soát chạy mỗi 30 giây, cộng thêm khi có yêu cầu (`omnitron infra up` / `infra down`).

### Áp dụng các khai báo đã thay đổi {#applying-changed-declarations}

Sau khi đọc lại cấu hình của một dự án, việc khởi động stack đang dừng hoặc gặp lỗi sẽ phân giải lại khai báo hạ tầng hiện tại. Trình quản lý cục bộ và node tiếp nhận áp dụng kế hoạch này thông qua cùng một luồng cấp phát. Một observer hiện có được tái sử dụng; khai báo đầu tiên của nó không phải là bộ nhớ đệm vĩnh viễn. Việc khởi động một stack vốn đang chạy vẫn giữ tính lũy đẳng (idempotent) và không triển khai các thay đổi cấu hình.

Bất kỳ thay đổi nào về image, môi trường, mount, lệnh hoặc health check gốc (native health check) đều đi qua quá trình đối soát đặc tả thông thường. Chỉ những container bị ảnh hưởng mới được tạo lại; các dịch vụ không thay đổi giữ nguyên danh tính gốc của chúng. Các named volume được giữ nguyên tại chỗ. Việc thay đổi thiết lập cơ sở dữ liệu hoặc bucket sẽ làm mất hiệu lực kết quả sẵn sàng (readiness) trước đó ngay cả khi đặc tả container không đổi, và bước thiết lập bắt buộc phải thành công trở lại. Việc thay thế container có thể làm gián đoạn dịch vụ bị ảnh hưởng: hãy lập kế hoạch cho sự gián đoạn đó và xác minh tính tương thích của dữ liệu/schema trước khi áp dụng khai báo đã thay đổi.

Ứng viên hoàn chỉnh được phân giải trước khi thay thế định nghĩa trước đó. Các lượt quét sức khỏe trước đó, quá trình đối soát gốc và dọn dẹp endpoint sẽ hoàn tất xả hết (drain) trước. Các thao tác cấp phát, dừng, làm mới quyền sở hữu hoặc bàn giao backend diễn ra đồng thời không thể âm thầm xác nhận một thao tác xung đột cho cùng một stack. Một lần thử lại thất bại vẫn giữ lại observer và trạng thái mong muốn đã được chấp nhận để chẩn đoán và thử lại. Quá trình phân giải không hợp lệ sẽ giữ nguyên vẹn định nghĩa trước đó.

Việc xóa một khai báo sẽ giải phóng observer của nó; nó **không** xóa container đó hoặc dữ liệu của container. Việc gỡ bỏ tường minh vẫn yêu cầu luồng dừng thông thường đã được rà soát đối với các tài nguyên thuộc sở hữu của stack. Việc làm mới quyền sở hữu chỉ để giám sát (monitoring-only) cũng vẫn tách biệt: nó không thể thay đổi đặc tả của một container được giữ lại.

Chạy `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json` từ `apps/omnitron` sau khi build để kiểm thử việc cấu hình lại gốc, thử lại lũy đẳng và dừng/khởi động đã rà soát với một sentinel giữ lại volume. Fixture này sử dụng hai container cô lập từ image `alpine:3.24` đã lưu đệm, không publish port nào và chỉ xóa các container cũng như volume tạm thời của chính nó sau khi xác minh.

### Container bạn đã dừng tự khởi động lại {#a-container-you-stopped-comes-back}

Đây là nhánh tình huống mà người vận hành thường gặp đầu tiên và rất dễ nhầm lẫn với vấn đề khác. **Một dịch vụ đã khai báo nhưng không chạy sẽ được khởi động lại trong vòng một chu kỳ (tick)** — tối đa 30 giây sau khi bạn dừng nó, lệnh `docker stop` trông như bị hoàn tác. Daemon sẽ ghi log `Service not running — auto-restarting`.

Điều này rất đáng biết trước khi bạn cố tái hiện sự cố gián đoạn trên hạ tầng: lệnh `docker stop sample-dev-redis` chỉ có tác dụng cho đến chu kỳ đối soát tiếp theo, thay vì giữ dịch vụ ngừng hoạt động. Giá trị `RestartCount` của chính container vẫn là `0` — không phải Docker làm việc đó — trong khi `StartedAt` thay đổi, đó là cách bạn phân biệt hành vi này với chính sách restart của Docker. Để giữ một dịch vụ ngừng chạy, hãy dừng nó qua `omnitron infra down` (đây là chủ đích được khai báo, không phải sai lệch để bộ đối soát sửa), hoặc chạy một container dùng tạm mà daemon không quản lý.

### Khi bộ đối soát ngừng thử lại {#when-it-stops-trying}

Một lần khởi động lại thất bại sẽ bước vào cơ chế lùi lũy thừa (exponential backoff): 30 giây, tăng gấp đôi cho đến mức trần 15 phút. Quá trình khôi phục một container đang chạy ở trạng thái **unhealthy** sử dụng cùng khoảng trễ này và đếm mọi nỗ lực tạo lại, bao gồm cả lần tạo thành công nhưng container mới chưa trở nên healthy. Trạng thái `starting`, sức khỏe không xác định và một lệnh tạo thành công đều không cấu thành sự khôi phục. Một container đang chạy được quan sát ở trạng thái `healthy` (hoặc không khai báo thăm dò gốc), và không có thiết lập bắt buộc nào thất bại, sẽ xóa khoảng trễ này. Thông tin backoff vẫn hiển thị trong log chẩn đoán của daemon.

Quá trình khôi phục trạng thái unhealthy yêu cầu tất cả các điều kiện sau:

- Các lượt thăm dò Docker đã hoàn tất và thất bại phải là các lượt khác nhau ứng với cùng một ID container đầy đủ và `StartedAt`; việc đọc lại một kết quả đã lưu đệm không được tính là một lần thất bại khác.
- Ít nhất 60 giây kể từ lần quan sát hợp lệ đầu tiên của phiên bản (incarnation) unhealthy đó, kèm theo một lần thất bại mới tại hoặc sau mốc thời gian này.
- Lượt thăm dò gần nhất không cũ hơn 60 giây, không có mốc thời gian trong tương lai hoặc trước thời điểm khởi động hiện tại của container. Bằng chứng gốc bị thiếu hoặc không hợp lệ sẽ giữ nguyên container tại chỗ và ghi log lý do quá trình khôi phục đang chờ.
- Thời gian chờ thử lại đã hết hạn và có một lượt kiểm tra gốc mới ngay trước khi gỡ bỏ. Một container đã phục hồi, khởi động lại hoặc bị thay thế sẽ hủy quyết định đó.

Trạng thái `restarting` của riêng Docker được giao cho chính sách khởi động lại gốc của nó. Khôi phục sức khỏe tự động và cấp phát thông thường sử dụng cùng một khóa biến đổi trên từng container (per-container mutation lock), và cả hai đều hoàn tất xả hết trước khi quyền sở hữu giám sát được bàn giao. Chỉ đúng ID gốc có các nhãn phân bổ Omnitron khớp mới có thể bị gỡ bỏ. Đầu ra của lệnh thăm dò bị loại khỏi `healthCheck`; siêu dữ liệu chỉ chứa thời gian hoàn tất và mã thoát (exit code), nên đầu ra lệnh không thể rò rỉ qua trường chẩn đoán này.

Quá trình bàn giao backend giữ lại bằng chứng thất bại gốc và các khoảng trễ thử lại. Việc nhập một snapshot cũ hơn sẽ bắt đầu một cửa sổ xác nhận mới: số lượt thăm dò trong quá khứ không thể chứng minh các lần thất bại riêng biệt. Việc khôi phục (rollback) về một backend cũ hơn sẽ khôi phục chính sách khôi phục của phiên bản đó; nó không giữ lại các đảm bảo an toàn mới hơn.

Để xác minh dấu thời gian thăm dò thực tế của Docker và khoảng thời gian ân hạn đã trôi qua, hãy chạy `node test/runtime/native-health-recovery.mjs dist` từ `apps/omnitron` sau khi build. Bài kiểm thử này dùng image `alpine:3.24` đã lưu đệm trong một container dùng một lần với 0.25 CPU, 32 MiB bộ nhớ, không mạng, không port hay volume. Nó quan sát lỗi thực tế và quá trình khôi phục trong ít nhất 60 giây, sau đó chỉ xóa container của chính nó.

## Bộ dọn dẹp endpoint ma {#phantom-endpoint-janitor}

Các ứng dụng bị sập hoặc bị gỡ bỏ sẽ để lại các biến môi trường được tiêm vào bị lỗi thời trong kho lưu trữ trạng thái (state store). Bộ dọn dẹp endpoint ma (phantom janitor) sẽ quét dọn những mục này:

- Các endpoint chỉ được tham chiếu bởi các ứng dụng đã bị gỡ bỏ → được đánh dấu là ma (phantom).
- Các endpoint ma cũ hơn cửa sổ lưu giữ sẽ bị xóa khỏi kho lưu trữ trạng thái.
- Các container Docker bên dưới không bị gỡ bỏ trừ khi được yêu cầu tường minh (người vận hành có thể muốn giữ lại dữ liệu).

## Secret trong hạ tầng {#secrets-in-infrastructure}

Được khai báo qua `secrets` cho từng dịch vụ:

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

Chuỗi trước dấu `:` là tên logic được dùng trong các template; `{ secret: 'X' }` tham chiếu đến một khóa trong kho lưu trữ secret đã mã hóa của daemon (`omnitron secret set X ...`). Các secret được phân giải **tại thời điểm tiêm vào** — không bao giờ được ghi xuống đĩa.

## Kiểm tra sức khỏe cho từng dịch vụ {#health-checks-per-service}

Một health check là một cặp `{ type, target }` phân biệt duy nhất, không phải một tập hợp các khối thăm dò lồng nhau:

```typescript
interface IServiceHealthCheck {
  type:    'http' | 'tcp' | 'command' | 'jsonrpc';
  target:  string;        // http: URL path · tcp: port name · command: shell cmd · jsonrpc: method
  interval?:    string;   // default '30s'
  timeout?:     string;   // default '10s'
  retries?:     number;   // default 5
  startPeriod?: string;   // grace before first check; default '30s'
  jsonrpc?: { port: string; method: string; path?: string; auth?: {...} };
}
```

```json
{ "healthCheck": { "type": "command", "target": "pg_isready -U postgres", "interval": "5s", "retries": 10 } }
{ "healthCheck": { "type": "tcp",  "target": "tcp" } }
{ "healthCheck": { "type": "http", "target": "/healthz", "timeout": "10s" } }
```

Bốn loại thăm dò — `http`, `tcp`, `command`, và `jsonrpc` (loại cuối dành cho các blockchain daemon). Cổng hạ tầng (infrastructure gate) sử dụng các loại này để quyết định khi nào mở cổng khởi động cho các ứng dụng phụ thuộc.

## Tích hợp API gateway {#api-gateway-integration}

Khi `gateway` được cấu hình (preset hoặc tùy chỉnh), Omnitron
tạo cấu hình OpenResty từ `configDir` của bạn cộng với
các upstream map được sinh tự động. `gateway-generator.ts` đảm nhiệm việc này.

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

Điều này có nghĩa là tiến trình ứng dụng của bạn có thể đổi cổng mà cấu hình nginx
do người vận hành viết không cần thay đổi — upstream map được sinh ra
luôn trỏ đến vị trí hiện tại.

## Giao diện CLI {#cli-surface}

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron infra up` | Cấp phát toàn bộ hạ tầng |
| `omnitron infra down` | Dừng và xóa các container độc lập thuộc quyền sở hữu dựa trên Docker ID quan sát được. Các volume của chúng được giữ lại. Cờ `--volumes` cũ sẽ trả về lỗi. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Danh sách tài nguyên trên host cục bộ hoặc các container và thiết lập quan sát được của stack đã chọn |
| `omnitron infra logs [service] [-f] [-n N]` | Theo dõi log của container |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Mở shell PostgreSQL của stack cục bộ hoặc chạy SQL một lần. Lệnh trả về mã thoát của client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Mở shell Redis của stack cục bộ hoặc thực thi lệnh Redis trong database đã chọn. |
| `omnitron infra migrate [app] [--dry-run]` | Phân giải và chạy các script migration của các package trong workspace theo thứ tự phụ thuộc. Dùng `--dry-run` để kiểm tra các package. |
| `omnitron infra reset --yes` | Tạo lại các container độc lập thuộc quyền sở hữu và tái sử dụng các volume hiện có của chúng. |

Khi nhiều stack có cùng một service trên một host, hãy chọn tường minh stack sở hữu. CLI khớp các nhãn project và stack rồi mở container được kiểm tra theo ID. Nếu thiếu database ứng dụng trong phạm vi đó, lệnh sẽ kết thúc với lỗi. Đối với stack từ xa, hãy mở terminal trên node của stack đó và chạy lệnh tại đó.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Tài liệu tham khảo đầy đủ: [CLI / Hạ tầng](./cli.md#infrastructure).

## Các lỗi thường gặp {#failure-modes}

| Triệu chứng | Nguyên nhân | Cách khắc phục |
| ----------- | ----------- | -------------- |
| Ứng dụng bị kẹt ở trạng thái "waiting for infrastructure" | Service quan trọng không đạt trạng thái khỏe mạnh hoặc bị quá thời gian chờ | Chạy `omnitron infra status` để kiểm tra; tăng `startupTimeout` |
| `omnitron infra up` báo xung đột cổng | Hai stack tranh chấp cùng một cổng | Dùng `portOffsets` trong cấu hình stack |
| Reconciler liên tục tạo lại container | Image đã thay đổi nhưng cache đã cũ | Chạy `docker pull` hoặc `omnitron infra reset` |
| Biến môi trường phantom trong ứng dụng | Khai báo service cũ chưa được dọn dẹp | Phantom janitor tự động xử lý; chạy lại sau khoảng thời gian lưu giữ |
| Health check đạt nhưng ứng dụng không kết nối được | Tường lửa mạng / sai lệch mạng Docker | Xác minh container đang ở đúng mạng; kiểm tra `omnitron infra logs <service>` |

## Các anti-pattern {#anti-patterns}

- **Hardcode `DATABASE_URL` trong mã nguồn ứng dụng.** Toàn bộ mục đích của
  phân hệ này là để tự động inject giá trị đó. Hãy đọc `process.env.DATABASE_URL`.
- **Bỏ qua `critical: true` trên các service thiết yếu.** Nếu không có nó,
  ứng dụng sẽ khởi động trước khi database sẵn sàng và bị crash
  nặng. Giá trị mặc định là `true`; hãy giữ nguyên.
- **Dùng chung một instance `redis` giữa dev và staging mà không có DB
  offset.** Các keyspace sẽ xung đột với nhau. Hãy dùng `portOffsets` và
  `redisDbOffset`.
- **Dùng lệnh reset container để xóa dữ liệu trong database.** Lệnh reset vẫn giữ lại các named volume. Hãy sử dụng quy trình bảo trì đã được rà soát của chính database đó để thay đổi nội dung bên trong.
- **Nhúng trực tiếp các secret dưới dạng chuỗi thuần trong env template.** Hãy dùng
  template `${secret:X}`; daemon sẽ giải mã tại thời điểm inject.
- **Bỏ qua resolver để tự viết Docker compose thủ công.**
  Sự sai lệch so với `omnitron.config.ts` sẽ khiến reconciler chạy vòng lặp điều chỉnh liên tục.

## Kiểm tra mức độ sẵn sàng trước khi cấp phát {#readiness-before-provisioning}

Hãy dùng `omnitron stack diagnose <project> <stack>` hoặc **Stacks → Diagnose** trước khi
khởi chạy một môi trường. Đây là thao tác quan sát, không phải là chạy thử (dry-run) các
hook của ứng dụng. Nó phân giải kế hoạch hạ tầng cục bộ bằng chính bộ resolver
dùng khi cấp phát, nhưng không giữ chỗ cổng hay đăng ký chủ sở hữu mới.

Các yêu cầu về database và bucket được suy luận tự động vẫn được bảo toàn khi ghi đè cổng
hoặc thông tin xác thực một cách tường minh. Các khai báo xung đột cho cùng một container sẽ làm
từ chối kế hoạch thay vì âm thầm chọn đặc tả của ứng dụng đầu tiên.
Một service preset không hợp lệ sẽ làm quá trình phân giải thất bại thay vì quay về một
kế hoạch cũ khác. Xem [Báo cáo mức độ sẵn sàng trên Console](./console.md#stacks) để biết phạm vi kiểm tra và
[Mã thoát CLI](./cli.md#stack-management) cho việc tự động hóa.

## Xem thêm {#see-also}

- [Cấu hình](./configuration.md) — nơi đặt `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Tham chiếu Services](./services-reference.md) — các phương thức của `OmnitronInfra`
- [Kiến trúc](./architecture.md#infrastructure-subsystem) — vị trí của phân hệ này trong tổng thể
