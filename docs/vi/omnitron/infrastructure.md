---
sidebar_position: 8
id: "vi/omnitron/infrastructure"
slug: "/vi/docs/omnitron/infrastructure"
title: "Hạ tầng"
description: "Cấp phát khai báo cho Postgres / Redis / S3 / container tùy chỉnh."
locale: "vi"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "e480dc93dd20f4b7"
---

# Hạ tầng {#infrastructure}

Omnitron coi hạ tầng là **các phụ thuộc khai báo của ứng dụng**. Một ứng dụng khai báo những gì nó cần (cơ sở dữ liệu Postgres, thực thể Redis, daemon blockchain tùy chỉnh, bất kỳ thứ gì). Stack sở hữu sẽ cấp phát các dịch vụ còn thiếu, phân giải tham số kết nối và tiêm chúng khi ứng dụng khởi động. Một phân bổ node hoặc stack được quản lý bên ngoài sử dụng cấu hình kết nối tường minh mà không cấp phát thêm bản sao nào khác của các dịch vụ đó.

Sử dụng [không gian làm việc topology](./topology.md) để kiểm tra vị trí đặt và các liên kết. Việc sửa chữa liên node, đặt vị trí nhận biết tài nguyên và khôi phục dữ liệu tuân theo [thiết kế control-plane](./resilient-control-plane.md); riêng việc cấp phát container không tự triển khai các đảm bảo đó.

Đã xác minh với `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — dịch vụ điều phối (orchestrator)
- `service-resolver.ts` — chọn provider phù hợp cho từng stack
- `container-runtime.ts` — provider Docker
- `stack-infra-manager.ts` — vòng đời theo từng stack
- `server-registry.ts` — registry kết nối bare-metal
- `config-normalizer.ts` — kiểm tra hợp lệ schema
- `host-ingress.service.ts` — vòng đời host ingress dùng chung
- `host-ingress-config.ts` — cấu hình host gateway
- `infrastructure-gate.ts` — rào chắn sẵn sàng (chặn ứng dụng khởi động cho đến khi các phụ thuộc khỏe mạnh)
- `phantom-endpoint-janitor.ts` — dọn dẹp các phân giải đã chết
- `presets/` — các preset tích hợp sẵn (postgres, redis, minio, openresty, tor)
- `runtime/` — các hợp đồng runtime của provider
- `types.ts` — các kiểu công khai
:::

## Hai lớp khai báo {#two-layers-of-declaration}

| Lớp | Bạn khai báo gì | Ở đâu |
| --- | ---------------- | ----- |
| **Hệ sinh thái** | Các dịch vụ nào tồn tại cho toàn bộ dự án | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Ứng dụng** | Ứng dụng cụ thể này cần gì | `config/default.json` → `omnitron: { ... }` |

Lớp hệ sinh thái nói "chúng ta chạy Postgres tại cổng 5432 với các cơ sở dữ liệu này"; lớp ứng dụng nói "tôi cần quyền truy cập vào cơ sở dữ liệu `main` với các biến môi trường này". Bộ phân giải (resolver) kết nối hai lớp lại với nhau.

## Quyền sở hữu hạ tầng {#infrastructure-ownership}

Việc phát hiện phụ thuộc trả lời câu hỏi ứng dụng cần gì. Nó không cấp quyền cho mọi node được phép cấp phát phụ thuộc đó hoặc chạy các migration của nó. Trường `infrastructureOwnership` của một stack khai báo trách nhiệm đó:

| Chế độ | Trách nhiệm |
| ------ | ----------- |
| `stack` (mặc định) | Stack hợp nhất các yêu cầu được phát hiện với các khai báo hạ tầng, cấp phát dịch vụ và sở hữu các migration của chúng |
| `controller` | Một phân bổ node cục bộ được tạo sinh khởi động ứng dụng bằng các thiết lập kết nối do controller cung cấp; `managedOrigin` của nó xác định dự án/stack nguồn |
| `external` | Stack khởi động ứng dụng kết nối tới các dịch vụ hiện có được cấu hình tường minh; một trình vận hành bên ngoài sở hữu việc cấp phát và các migration |

Các phân bổ được tạo sinh bao gồm cả hai trường cùng nhau:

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

Controller vẫn chịu trách nhiệm đối với hạ tầng của stack nguồn. Việc khởi động lại phân bổ node của nó không được diễn giải lại các yêu cầu ứng dụng thành các container `sample/deployed` mới, thay thế các endpoint cơ sở dữ liệu/Redis mặc định hoặc chạy lại migration. Phân bổ được tạo sinh giữ nguyên cấu hình ứng dụng đã phân giải và liên kết nguồn tường minh của nó. Điều này chi phối các giai đoạn cấp phát và migration của Omnitron; các hook khởi động thuộc sở hữu ứng dụng vẫn tuân theo cấu hình riêng của ứng dụng và phải tôn trọng cùng chính sách sở hữu đó.

Các chế độ không sở hữu chỉ áp dụng cho phân bổ ứng dụng cục bộ, không áp dụng cho stack từ xa/cluster của controller. Chúng từ chối các khai báo hạ tầng cấp stack và `serviceOverrides`, đồng thời bỏ qua các giá trị mặc định của hệ sinh thái thuộc về các stack khác; hãy cung cấp kết nối ứng dụng một cách tường minh. Một stack sở hữu vẫn có thể sử dụng ghi đè external theo từng dịch vụ khi chỉ một số phụ thuộc là bên ngoài. Chẩn đoán quyền sở hữu phân biệt các trường hợp này với tình huống Docker daemon không khả dụng. Trạng thái sẵn sàng bên ngoài vẫn là **unknown** (không xác định) cho đến khi khả năng kết nối tới endpoint, thông tin xác thực và schema được xác minh bằng các bước kiểm tra phù hợp; việc bỏ qua cấp phát không phải là bằng chứng cho thấy cơ sở dữ liệu đã sẵn sàng.

Việc làm mới quyền sở hữu có thể giải phóng các monitor trong tiến trình đã lỗi thời khi một stack trở thành không sở hữu. Nó không dừng hay xóa container, thay đổi volume hoặc chạy migration. Một phân bổ cũ có `managedOrigin` nhưng không có chế độ sở hữu tường minh sẽ fail-closed cho đến khi được migrate. Một cấu hình được tạo sinh cũ chưa liên kết không thể được nhận dạng từ tên của nó; nó cần một liên kết nguồn đã kiểm toán và runtime tương thích. Trình tạo mới không tự động sửa ngược các node đang chạy.

Việc dừng bảo trì với `--keep-infrastructure` cũng giữ lại một chính sách bảo toàn bền vững. Quá trình khởi động bảo toàn được xem xét lại sẽ kiểm tra lại các tài nguyên native hiện có mà không cấp phát hoặc chạy lại thiết lập và migration. Lệnh khởi động thông thường và autostart không thể bỏ qua chính sách đó. Hãy làm theo [hướng dẫn xem xét khởi động bảo toàn](./cli.md#restart-with-preserved-infrastructure) khi tiếp tục bản phát hành được giữ lại; chỉ chọn đối soát được xem xét riêng khi có chủ đích thực hiện các thay đổi đó.

## Trạng thái sẵn sàng bao gồm thiết lập dịch vụ bắt buộc {#readiness-includes-required-service-setup}

Một container đang chạy, một kiểm tra sức khỏe native thành công và quá trình thiết lập dịch vụ hoàn tất là ba sự kiện tách biệt nhau. Omnitron lưu giữ cả ba. Một preset có `postProvision` phải hoàn tất thành công trước khi hạ tầng trở nên sẵn sàng. Việc tạo cơ sở dữ liệu PostgreSQL và các extension bắt buộc, cũng như tạo bucket MinIO với quyền truy cập ẩn danh bị tắt, là các bước thiết lập bắt buộc. Thành công một phần không cho phép stack báo cáo trạng thái sẵn sàng; chẩn đoán sẽ chỉ rõ khai báo bị lỗi.

Sử dụng `omnitron infra status --stack <project>/<stack>` hoặc `omnitron stack status <project> <stack>` để xem trạng thái thiết lập và lý do. Console hiển thị cùng bằng chứng đó trong Containers và hạ tầng stack. Cột sức khỏe Docker vẫn là kết quả kiểm tra native; nó có thể hiển thị `healthy` bên cạnh một thiết lập bị lỗi. `pending` nghĩa là thiết lập chưa hoàn tất, `ready` xác nhận đã hoàn tất cho thế hệ container được quan sát, và `failed` bao gồm lý do lỗi. Việc thiếu quan sát thiết lập nghĩa là **chưa được xác minh**; một daemon cũ hơn hoặc danh sách chỉ có thông tin native không thể chứng minh thiết lập đã thành công. Khi daemon cục bộ không khả dụng, `infra status` không có phạm vi sẽ gắn nhãn dữ liệu chỉ có thông tin native.

Khi không có `--stack`, danh mục kiểm kê bao phủ máy hiện tại. Với `--stack example/dev`, controller phân giải dự án và stack công khai, sau đó chọn các container cục bộ theo nhãn sở hữu đã đăng ký của chúng. Đối với stack từ xa hoặc cluster, câu trả lời đến từ các node của nó. Một node báo cáo không có dịch vụ nào được nhận diện tách biệt với một node không báo cáo danh mục kiểm kê của nó. Phạm vi bao phủ theo từng node không đầy đủ sẽ trả về mã thoát khác 0 và giữ lại các hàng từ các node phản hồi. Nếu controller không thể phân giải stack được yêu cầu, lệnh sẽ báo cáo lỗi.

Thiết lập bị lỗi được thử lại với backoff có giới hạn miễn là sức khỏe native còn cho phép. Việc này không khởi động lại một container vốn đang khỏe mạnh. Định danh container mới, thời điểm khởi động lại hoặc khai báo thiết lập thay đổi sẽ làm mất hiệu lực xác nhận trước đó. Việc chuyển giao backend bảo toàn các quan sát; polling native không thể xóa trạng thái thiết lập thất bại. Một backend cũ hơn không thực thi các chẩn đoán thiết lập mới này sau khi rollback.

Các hook preset tùy chỉnh phải có tính lũy đẳng (idempotent) và ném lỗi khi bất kỳ bước bắt buộc nào thất bại. Các extension PostgreSQL phải tồn tại trong image được chọn. Các lần thử lại thiết lập MinIO khôi phục `anonymous=none` ngay cả đối với bucket được tạo bởi cấu hình cũ hơn. Lỗi thiết lập sử dụng chẩn đoán Titan và ẩn (redact) các thông tin xác thực dịch vụ đã biết trước khi giới hạn độ dài văn bản. Kết quả sẵn sàng hạ tầng không chứng thực cho các migration schema ứng dụng, các dịch vụ bên ngoài hay sức khỏe đầu cuối của ứng dụng; những thành phần đó có các kiểm tra riêng.

Kiểm tra hồi quy native `node test/runtime/preset-readiness.mjs dist` (từ `apps/omnitron` sau khi build) yêu cầu các image preset PostgreSQL và MinIO đã được cache. Nó chỉ tạo các container riêng tư không có mạng hoặc cổng công khai, bị giới hạn CPU/bộ nhớ và dữ liệu lưu trên bộ nhớ, rồi xóa chính các container đó sau khi xong.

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

Hỗ trợ hai dạng cho mỗi mục:

- **Viết tắt preset** — `{ preset: 'postgres', config?: {...} }`. Registry preset mở rộng thành một `IServiceRequirement` đầy đủ.
- **Yêu cầu đầy đủ** — đối tượng `IServiceRequirement` trực tiếp cho các dịch vụ tùy chỉnh.

### Preset tích hợp sẵn {#built-in-presets}

| Preset | Loại | Cổng mặc định | Ghi chú |
| ------ | ---- | ------------- | ------- |
| `postgres` | database | `5432` | Cấu hình được extension, cơ sở dữ liệu, phiên bản |
| `redis` | cache | `6379` | Cấu hình được chính sách maxmemory |
| `minio` | storage | `9000` (API), `9001` (console) | Bucket, hạn ngạch (quota), public/private |
| `openresty` | gateway | `8080` | Mount `configDir`, Lua hỗ trợ hot-reload |
| `tor` | daemon | cấu hình được | Hỗ trợ hidden service |

Các preset được đánh phiên bản: việc nâng cấp phiên bản omnitron có thể thay đổi các giá trị mặc định của preset, nhưng mỗi dự án tự ghim cấu hình hệ sinh thái của riêng mình.

### Dạng cũ {#legacy-shape}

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

Vẫn hoạt động để tương thích ngược, nhưng map `services: { ... }` thống nhất là dạng chuẩn mực về sau.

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

Bộ phân giải hợp nhất phần này với khai báo cấp hệ sinh thái và tạo ra phần tiêm biến môi trường theo từng ứng dụng.

### Giá trị boolean viết tắt {#shorthand-booleans}

| Khai báo | Tác dụng |
| -------- | -------- |
| `"database": true` | Tự động tạo một cơ sở dữ liệu cho ứng dụng này trong Postgres dùng chung; tiêm `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Gợi ý dialect (kiến trúc preset hỗ trợ các lựa chọn thay thế; hiện tại chỉ có `postgres` được tích hợp sẵn) |
| `"redis": true` | Tự động gán một chỉ mục Redis DB trong container Redis dùng chung; tiêm `REDIS_URL` |
| `"s3": true` | Bucket mặc định trên MinIO dùng chung (được build từ Dockerfile MinIO đi kèm trừ khi được ghim qua `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket được đặt tên kèm hạn ngạch |

`database.dedicated` và `redis.dedicated` tồn tại trên interface TypeScript để tương thích trong tương lai nhưng **không được đọc** bởi bộ phân giải — mọi ứng dụng trong một stack dùng chung một container PostgreSQL (tách cơ sở dữ liệu) và một container Redis (tách chỉ mục DB). Hãy sử dụng một stack riêng biệt hoặc một host `serviceOverrides.external` tường minh khi một ứng dụng yêu cầu máy chủ cô lập.

### Hạ tầng tùy chỉnh {#custom-infrastructure}

Đối với các ứng dụng cần hạ tầng vượt ra ngoài các preset, hãy khai báo một `IServiceRequirement` đầy đủ dưới `infrastructure: { <name>: {...} }`.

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
| --- | --------------- |
| `${host}` | Hostname / IP do trình cấp phát phân giải |
| `${port:<name>}` | Cổng đã phân giải cho cổng có tên tương ứng |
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

### Chế độ mạng {#network-modes}

`networkMode` cho phép một khai báo cấp phát khác nhau theo từng môi trường:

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

Thiết lập `networkMode` ở cấp stack hoặc qua biến môi trường; bộ phân giải sẽ chọn biến thể khớp.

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

**Rào chắn hạ tầng** (`infrastructure-gate.ts`) chặn việc khởi động ứng dụng cho đến khi mọi dịch vụ có `critical: true` đều khỏe mạnh. Các dịch vụ không thiết yếu được xử lý theo nỗ lực tối đa (best-effort).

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
- `disabled: true` — bỏ qua hoàn toàn dịch vụ này cho stack này.

Các ghi đè cũng có thể giới hạn phạm vi theo ứng dụng bằng các khóa `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Nhà cung cấp Docker {#docker-provider}

Docker là lựa chọn mặc định cho các stack `dev` / `test`. Nhà cung cấp này:

1. Kéo image về (nếu chưa có trên máy cục bộ).
2. Tạo mạng container nếu chưa tồn tại.
3. Khởi chạy container với các port / volume / biến môi trường đã khai báo.
4. Kiểm tra định kỳ healthcheck của Docker cho đến khi ở trạng thái healthy (hoặc đạt `startupTimeout`).
5. Báo cáo `ContainerState` cho resolver.

Vòng đời của container được đối soát liên tục — nhà cung cấp này định kỳ xác minh các dịch vụ đã khai báo khớp với các container đang chạy. Những container bị lệch cấu hình sẽ được khởi động lại; những container mồ côi sẽ bị xóa bỏ.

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

`docker.resources` áp dụng cho cả container dịch vụ và ứng dụng Docker thông qua cùng một bộ cấp phát:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Kích thước bộ nhớ sử dụng đơn vị nhị phân của Docker. Giới hạn RAM hoặc mức dự phòng (reservation) dương phải từ 6 MiB trở lên; mức dự phòng không được vượt quá giới hạn cứng khác 0. Mức dự phòng chỉ là mục tiêu mềm, không phải mức trần cứng. Giá trị bộ nhớ hoặc CPU bằng 0 sẽ gỡ bỏ giới hạn đó; điều này không cấu hình swap. Giá trị CPU phải hữu hạn, không âm và biểu diễn chính xác được theo đơn vị nano CPU. Kích thước bộ nhớ dùng chung (shared-memory) bằng 0 sẽ chọn giá trị mặc định của Docker. Trường `docker.shmSize` ở cấp cao nhất, khi được khai báo, sẽ ghi đè `docker.resources.shmSize`.

Quá trình kiểm tra hợp lệ chạy trước khi tạo network, volume hoặc container. Sau khi tạo, Omnitron kiểm tra `HostConfig` thực tế của Docker, bao gồm các cấu hình ghi đè CPU-quota; chỉ riêng nhãn đặc tả mong muốn (desired-spec label) không đủ làm bằng chứng rằng các giới hạn đang được thực thi. Cơ chế quan sát tương tự này cũng tham gia vào quá trình đối soát hạ tầng và tiếp nhận bàn giao.

**Các triển khai hiện có:** các phiên bản trước có thể giữ lại khai báo tài nguyên mà không truyền chúng xuống Docker. Hiện tại, quá trình đối soát sẽ báo cáo các container đó là cần tạo lại, bao gồm cả các dịch vụ có trạng thái (stateful). Hãy kiểm tra kỹ kế hoạch, các named volume, image đã ghim và giới hạn thực tế trước khung thời gian bảo trì. Quá trình bàn giao backend phải từ chối hạ tầng không khớp thay vì âm thầm chấp nhận; việc xuất hiện các ID container thay thế là điều bình thường khi cần tạo lại. Các named volume hiện có sẽ được tái sử dụng, nhưng việc thay thế container sẽ làm gián đoạn dịch vụ.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Named volume được tạo theo nhu cầu và tồn tại xuyên suốt các lần khởi động lại container. Bind mount đọc trực tiếp nguyên trạng từ đường dẫn trên máy chủ.

## Nhà cung cấp Bare-metal {#bare-metal-provider}

Đối với các stack `prod` (hoặc bất cứ nơi nào bạn không muốn dùng Docker), hãy khai báo các gợi ý cấp phát bare-metal. Chúng cho Omnitron biết cách cài đặt / định vị / xác thực dịch vụ trên máy chủ đích:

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

Đối với máy chủ bên ngoài mà bạn không trực tiếp quản lý, hãy ưu tiên dùng `serviceOverride` của stack với `external: { host, ports }` (xem bên dưới) — tùy chọn đó sẽ tắt việc cấp phát và chỉ thiết lập kết nối.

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

Không có tầng service-discovery nào ở đây (không có provider `consul` / `k8s`) — cấu hình bare-metal chỉ mô tả cách cài đặt + bố cục trên đĩa. Các endpoint bên ngoài đang hoạt động được kết nối thông qua `serviceOverrides.external`.

### Theo dõi các gói trên máy chủ {#tracking-host-packages}

Khai báo các gói phụ thuộc trên máy chủ bên dưới biến thể bare-metal sử dụng chúng. Ví dụ, một dịch vụ dùng Tor proxy của hệ thống có thể theo dõi bản phát hành ổn định (stable) dành cho bản phân phối của máy chủ.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Kho lưu trữ HTTPS tùy chọn sẽ chọn kênh nhị phân `<VERSION_CODENAME>/main` của nó. Hãy cấu hình kho này trên node với một khóa `Signed-By` được giới hạn phạm vi. Nếu không có kho lưu trữ, chính sách APT của máy chủ sẽ chọn gói ứng viên. Một phụ thuộc systemd như `Requires=tor@default.service` chỉ quy định thứ tự các dịch vụ và không mang ràng buộc về phiên bản gói.

`omnitron infra inspect <project>/<stack>` đọc các chỉ mục cục bộ và báo cáo phiên bản đã cài đặt, phiên bản ứng viên, các gói bị giữ (package hold) và tình trạng không khớp nguồn. Quản trị viên có thể xem cùng bằng chứng này tại **Stacks → Diagnose → Inspect hosts** trong Console. Quá trình cấp phát stack làm mới danh sách gói trong một thư mục trạng thái APT riêng tư không đặc quyền có quyền `0700` trước khi phân giải phiên bản. Bản xem trước liệt kê bất kỳ gói phụ thuộc bắc cầu mới nào. Quá trình cấp phát kiểm tra lại lựa chọn đó và từ chối việc gỡ bỏ, hạ cấp, thay đổi các gói đã cài đặt khác hoặc thay đổi tập phụ thuộc. Các script của người bảo trì gói có thể khởi động lại dịch vụ, vì vậy hãy rà soát việc nâng cấp trực tiếp trong một khung thời gian bảo trì. Việc kiểm tra gói chạy khi kiểm tra (inspect) và khi cấp phát. Hãy cấu hình bảo trì vá lỗi định kỳ trên máy chủ khi bạn cần cập nhật giữa các lần triển khai.

Đối với các dịch vụ bare-metal được phân phối dưới dạng tệp lưu trữ đã xác minh thay vì gói của bản phân phối, hãy khai báo `binaryRelease` (`name`, `version`, `executables`, và `archives[arch]` theo từng kiến trúc với `url`, `sha256` và `directory` tùy chọn). Quá trình cấp phát sẽ xác minh mã băm digest của tệp lưu trữ và giải nén các tệp thực thi vào `/opt/omnitron/binaries/<name>/<version>` bằng trình xác minh Python 3.9+ của máy chủ.

Preset `tor` của Docker có vòng đời gói riêng biệt. Entrypoint Alpine 3.24 của nó phân giải Tor từ nhánh stable khi khởi động, kể cả khi container đã có sẵn gói được cài đặt. Các tiến trình đang chạy giữ nguyên tệp nhị phân hiện tại cho đến khi được khởi động lại. Hãy kiểm tra proxy hệ thống và cổng onion một cách độc lập.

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

`omnitron infra status` / `omnitron infra ps` sẽ in thông tin này.

Trạng thái sức khỏe (health) là kết quả thăm dò Docker hiện tại chỉ khi container đang `running`. Một container đã dừng, tạm dừng hoặc đang khởi động lại sẽ báo cáo trạng thái vòng đời của nó cùng với `health: none`; kết quả thăm dò đã lưu của Docker từ lần chạy trước không được tái sử dụng làm phán quyết hiện tại. Lỗi thoát, sự cố bị OOM kill và lý do của chúng vẫn có sẵn trong `error`. Cùng một dữ liệu đọc này được cấp cho CLI, Console và sơ đồ topology.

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

Sau khi đọc lại cấu hình của dự án, việc khởi chạy stack đang dừng hoặc bị lỗi sẽ phân giải lại khai báo hạ tầng hiện tại. Trình quản lý cục bộ và node tiếp nhận sẽ áp dụng kế hoạch này thông qua cùng một luồng cấp phát. Một observer hiện có sẽ được tái sử dụng; khai báo đầu tiên của nó không phải là bộ nhớ đệm vĩnh viễn. Việc khởi chạy một stack đã chạy sẵn vẫn giữ tính lũy đẳng (idempotent) và không triển khai các thay đổi cấu hình.

Các thay đổi về image, biến môi trường, mount, lệnh chạy hoặc kiểm tra sức khỏe gốc sẽ đi qua quy trình đối soát đặc tả thông thường. Chỉ những container bị ảnh hưởng mới được tạo lại; các dịch vụ không đổi vẫn giữ nguyên danh tính gốc của chúng. Các named volume được giữ nguyên tại chỗ. Việc thay đổi thiết lập cơ sở dữ liệu hoặc bucket sẽ làm mất hiệu lực kết quả sẵn sàng (readiness) trước đó ngay cả khi đặc tả container không đổi, và bước thiết lập bắt buộc phải thành công lại từ đầu. Việc thay thế container có thể làm gián đoạn dịch vụ bị ảnh hưởng: hãy lên kế hoạch cho sự gián đoạn đó và xác minh tính tương thích của dữ liệu/schema trước khi áp dụng khai báo mới.

Toàn bộ cấu hình ứng viên được phân giải xong trước khi thay thế định nghĩa trước đó. Các lượt rà soát sức khỏe trước đó, đối soát gốc và dọn dẹp endpoint sẽ hoàn tất trước. Các thao tác cấp phát, dừng, làm mới quyền sở hữu hoặc bàn giao backend đồng thời không thể âm thầm xác nhận một thao tác xung đột trên cùng một stack. Một lần thử lại thất bại vẫn giữ lại observer và trạng thái mong muốn đã được chấp nhận để phục vụ chẩn đoán và thử lại. Việc phân giải không hợp lệ sẽ giữ nguyên định nghĩa trước đó.

Việc xóa một khai báo sẽ giải phóng observer của nó; nó **không** xóa container đó hay dữ liệu của container. Để gỡ bỏ tường minh, bạn vẫn cần đi qua quy trình dừng thông thường đã được rà soát đối với các tài nguyên thuộc sở hữu của stack. Thao tác làm mới quyền sở hữu chỉ phục vụ giám sát cũng được tách biệt: nó không thể thay đổi đặc tả của một container được giữ lại.

Chạy `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json` từ thư mục `apps/omnitron` sau khi build để kiểm thử tái cấu hình gốc, thử lại lũy đẳng và dừng/khởi chạy có rà soát với một volume sentinel được giữ lại. Bộ kiểm thử mẫu sử dụng hai container cô lập từ `alpine:3.24` đã lưu cache, không mở port nào, và chỉ xóa các container cũng như volume tạm của chính nó sau khi xác minh.

### Container bạn đã dừng tự chạy lại {#a-container-you-stopped-comes-back}

Đây là tình huống mà người vận hành thường gặp đầu tiên và rất dễ nhầm lẫn với nguyên nhân khác. **Một dịch vụ đã khai báo nhưng không chạy sẽ được khởi động lại trong vòng một chu kỳ** — tối đa 30 giây sau khi bạn dừng nó, lệnh `docker stop` trông như bị đảo ngược. Daemon sẽ ghi log `Service not running — auto-restarting`.

Điều này rất đáng lưu ý trước khi bạn thử tái hiện sự cố gián đoạn trên hạ tầng: `docker stop sample-dev-redis` chỉ có tác dụng cho đến chu kỳ đối soát tiếp theo, thay vì giữ dịch vụ ngừng hoạt động. Chỉ số `RestartCount` của chính container vẫn là `0` — không phải Docker làm việc đó — trong khi `StartedAt` thay đổi, đó là cách bạn phân biệt điều này với chính sách tự khởi động lại của Docker. Để giữ một dịch vụ ngừng hẳn, hãy dừng nó thông qua `omnitron infra down` (đây là ý định được khai báo, không phải sai lệch để bộ đối soát sửa lại), hoặc chạy một container dùng một lần mà daemon không quản lý.

### Khi nào bộ đối soát ngừng thử lại {#when-it-stops-trying}

Một lần khởi động lại thất bại sẽ bước vào cơ chế lùi lũy thừa (exponential backoff): 30 giây, tăng gấp đôi cho đến mức trần 15 phút. Việc khôi phục một container đang chạy nhưng **unhealthy** sử dụng cùng khoảng trễ này và đếm mọi lần thử tạo lại, bao gồm cả lần tạo thành công nhưng container mới chưa đạt trạng thái healthy. Trạng thái `starting`, sức khỏe không xác định và lệnh tạo thành công đều không được tính là đã khôi phục. Một container đang chạy được ghi nhận là `healthy` (hoặc không khai báo probe gốc), và không có bước thiết lập bắt buộc nào bị lỗi, sẽ xóa bỏ khoảng trễ này. Trạng thái backoff vẫn hiển thị trong log chẩn đoán của daemon.

Quá trình khôi phục trạng thái unhealthy yêu cầu tất cả các điều kiện sau:

- Các lần kiểm tra Docker đã hoàn tất và thất bại khác nhau trên cùng một ID container đầy đủ và cùng `StartedAt`; việc đọc lại một kết quả đã cache không được tính là một lần thất bại mới.
- Ít nhất 60 giây kể từ lần ghi nhận hợp lệ đầu tiên của phiên bản container đang ở trạng thái unhealthy đó, kèm theo một lần thất bại mới tại hoặc sau mốc thời gian này.
- Lần kiểm tra cuối cùng không cũ hơn 60 giây, không mang dấu thời gian ở tương lai hoặc trước thời điểm container hiện tại khởi chạy. Nếu thiếu bằng chứng gốc hoặc bằng chứng không hợp lệ, container sẽ được giữ nguyên và hệ thống ghi log lý do quá trình khôi phục đang chờ.
- Thời gian chờ thử lại đã hết hạn và có một lần kiểm tra gốc mới ngay trước khi gỡ bỏ. Một container đã hồi phục, đã khởi động lại hoặc đã được thay thế sẽ hủy bỏ quyết định gỡ bỏ đó.

Trạng thái `restarting` của riêng Docker được để cho chính sách khởi động lại gốc của nó xử lý. Cơ chế tự động khôi phục sức khỏe và quy trình cấp phát thông thường sử dụng cùng một khóa thay đổi theo từng container (per-container mutation lock), và cả hai đều phải hoàn tất trước khi quyền sở hữu giám sát được bàn giao. Chỉ đúng ID gốc có nhãn cấp phát Omnitron khớp mới có thể bị gỡ bỏ. Đầu ra của lệnh probe được loại khỏi `healthCheck`; metadata chỉ chứa thời điểm hoàn tất và mã thoát, nhờ đó đầu ra lệnh không thể rò rỉ qua trường chẩn đoán này.

Quá trình bàn giao backend vẫn giữ lại bằng chứng lỗi gốc và các khoảng trễ thử lại. Việc nhập một snapshot cũ hơn sẽ bắt đầu một cửa sổ xác nhận mới: số lượt thăm dò lịch sử không thể chứng minh các lần thất bại riêng biệt. Việc rollback về một backend cũ hơn sẽ khôi phục chính sách khôi phục của phiên bản đó; nó không giữ lại các cơ chế bảo đảm an toàn mới hơn.

Để xác minh dấu thời gian probe thực tế của Docker và thời gian ân hạn đã trôi qua, hãy chạy `node test/runtime/native-health-recovery.mjs dist` từ thư mục `apps/omnitron` sau khi build. Bài kiểm thử sử dụng image `alpine:3.24` đã lưu cache trong một container dùng một lần với 0.25 CPU, 32 MiB bộ nhớ, không có network, port hay volume. Nó quan sát lỗi thực tế và quá trình khôi phục trong ít nhất 60 giây, sau đó chỉ xóa container của chính nó.

## Bộ dọn dẹp phantom endpoint {#phantom-endpoint-janitor}

Các ứng dụng bị sập hoặc đã bị gỡ bỏ sẽ để lại các cấu hình tiêm biến môi trường cũ trong kho trạng thái. Bộ dọn dẹp phantom (phantom janitor) sẽ quét dọn chúng:

- Các endpoint chỉ được tham chiếu bởi các ứng dụng đã bị gỡ bỏ → được đánh dấu là phantom.
- Các phantom endpoint cũ hơn khoảng thời gian lưu giữ sẽ bị xóa khỏi kho trạng thái.
- Các container Docker bên dưới không bị xóa trừ khi có yêu cầu rõ ràng (người vận hành có thể muốn giữ lại dữ liệu).

## Secret trong hạ tầng {#secrets-in-infrastructure}

Được khai báo thông qua `secrets` cho từng dịch vụ:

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

Chuỗi đứng trước dấu `:` là tên logic được dùng trong các template; còn `{ secret: 'X' }` tham chiếu tới một khóa trong kho secret đã mã hóa của daemon (`omnitron secret set X ...`). Các secret được phân giải **tại thời điểm tiêm (injection time)** — không bao giờ được ghi xuống đĩa.

## Kiểm tra sức khỏe cho từng dịch vụ {#health-checks-per-service}

Một kiểm tra sức khỏe là một cặp `{ type, target }` đơn lẻ có phân biệt kiểu, không phải tập hợp các khối probe lồng nhau:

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

Có bốn loại probe — `http`, `tcp`, `command` và `jsonrpc` (loại cuối dành cho các blockchain daemon). Cổng hạ tầng sử dụng chúng để quyết định thời điểm mở cổng khởi động cho các ứng dụng phụ thuộc.

## Tích hợp API gateway {#api-gateway-integration}

Khi `gateway` được cấu hình (theo preset hoặc tùy chỉnh), Omnitron tạo ra cấu hình OpenResty từ `configDir` của bạn cùng với các bản đồ upstream được sinh tự động. Tệp `gateway-generator.ts` đảm nhận việc này.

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

Điều này có nghĩa là tiến trình ứng dụng của bạn có thể đổi cổng mà cấu hình nginx do người vận hành viết vẫn không thay đổi — bản đồ upstream được sinh ra luôn trỏ tới vị trí hiện tại. Hãy đặt `GATEWAY_UPSTREAM_TRANSPORT=unix` khi định tuyến tới các Unix domain socket cục bộ; Omnitron chỉ mở các quy tắc tường lửa TCP có điều kiện trên máy chủ khi các upstream TCP yêu cầu.

## Public ingress do máy chủ sở hữu {#host-owned-public-ingress}

Đối với các máy chủ Linux production đa thuê bao (multi-tenant), `OmnitronInfra` sở hữu một container OpenResty công khai độc lập với các stack ứng dụng và các lần khởi động lại daemon. Container này mang các nhãn `omnitron.host-ingress.*` chuyên biệt và cố ý bỏ qua các nhãn `omnitron.managed`, project và stack để quá trình dọn dẹp stack hay lệnh `infra down` thông thường không bao giờ chọn nhầm nó. Trạng thái và các bản chụp chứng chỉ bất biến riêng tư nằm trong `~/.omnitron/host-ingress` (hãy sao lưu với quyền truy cập hạn chế); việc phát hành sử dụng `--pull never` đối với image được ghim bằng digest `@sha256:...`, khóa `flock` của Linux và các giới hạn container chặt chẽ (`1` worker, `1` CPU, `256 MiB` RAM, `64` PID, `64 MiB` tmpfs).

Cấu hình máy chủ một lần duy nhất (các thiết lập là bất biến sau khi cấu hình; trình lắng nghe điều khiển chỉ bind vào `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` chỉ định `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` và `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` hoặc `{ "mode": "direct", "trustedCidrs": [] }`). Các HTTP host không xác định và TLS SNI không xác định đều bị từ chối.

Các ứng dụng phát hành route thông qua cơ chế compare-and-swap theo thế hệ được định danh bằng bộ chủ sở hữu đầy đủ `(project, stack, app)` (`expectedGeneration: null` chỉ dùng trong lần phát hành đầu tiên; upstream bị giới hạn ở địa chỉ gốc `127.0.0.1` hoặc `::1`; `maxBodyBytes` mặc định là `16 MiB` trong khoảng giới hạn `1–128 MiB`):

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron --json infra ingress status` | Trạng thái chỉ đọc: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Kiểm tra tiếp nhận chỉ đọc (quyền sở hữu, cổng đặt trước, schema, khớp SAN/khóa chứng chỉ; báo cáo `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Dàn dựng bất biến + chạy `nginx -t` thực tế mà không làm thay đổi `current` (`nativeConfigValidated: true`, trả về `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Phát hành symlink nguyên tử + xác nhận thế hệ qua loopback (hỗ trợ `preparedOwnerRevision` và `takeover` kế thừa ban đầu) |
| `omnitron --json infra ingress remove <manifest>` | Gỡ bỏ một chủ sở hữu `(project, stack, app)` trong khi vẫn giữ nguyên các tenant khác |
| `omnitron --json infra ingress restore <manifest>` | Khôi phục một chủ sở hữu về `fromGeneration` được bảo vệ bởi `expectedGeneration` + `expectedOwnerRevision` mà không ảnh hưởng tới các tenant khác |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Hoàn tác quá trình bàn giao origin kế thừa sequence-1 ban đầu trước khi có bất kỳ tenant thứ hai nào tham gia |
| `omnitron --json infra ingress recover` | Hoàn tất hoặc hoàn tác nhật ký phát hành hoặc tiếp quản bị gián đoạn sau sự cố |

Để đưa một tenant vào chế độ bảo trì trong quá trình triển khai mà không làm gián đoạn các tenant khác, hãy giữ nguyên tên miền, TLS và `reservedPorts` của tenant đó rồi thay thế các location bằng `[{ "path": "/", "deny": 503 }]` (trả về `503`, `Retry-After: 60`, `Cache-Control: no-store`). Đối với lần chuyển đổi ban đầu từ origin dùng host-network do ứng dụng sở hữu, hãy cung cấp bộ mô tả `takeover` (`containerId`, `containerName`, `expectedLabels` và probe `certificateSha256` dạng leaf DER đã ghim) trong lần chạy `validate`/`apply` đầu tiên; lệnh `stack start --infrastructure preserve --dry-run` theo dõi bản tiền nhiệm đã xác minh dưới mục `retainedIngress`. Xem [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/HOST-INGRESS.md).

## Liên kết hạ tầng được giữ lại {#retained-infrastructure-bindings}

Khi chuyển một stack ra khỏi hạ tầng cũ do máy chủ sở hữu (`postgres`, `minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`) chạy qua Unix socket cục bộ như một giao thức giám hộ tường minh sử dụng cơ chế niêm phong song phương Ed25519 + X25519 ECDH-ES/A256GCM:

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron retained-bindings identity` | In ra danh tính khóa công khai của người giám hộ dùng cho niêm phong song phương |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Phê duyệt một ticket liên kết kế thừa đã được rà soát khớp với đúng digest khai báo của nó |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Niêm phong hoặc áp dụng một capsule liên kết đã được phê duyệt ra tệp đầu ra mới |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Thu hồi một ticket liên kết đã được phê duyệt trước đó |

## Giao diện CLI {#cli-surface}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron infra up` | Cấp phát toàn bộ hạ tầng |
| `omnitron infra down` | Dừng và gỡ bỏ các container độc lập thuộc quyền sở hữu theo Docker ID quan sát được của chúng. Các volume của chúng được giữ lại. Cờ `--volumes` cũ sẽ trả về lỗi. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Danh mục máy chủ cục bộ hoặc các container quan sát được cùng cấu hình của stack đã chọn |
| `omnitron infra logs [service] [-f] [-n N]` | Theo dõi nhật ký của container |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Mở shell PostgreSQL của stack cục bộ hoặc chạy một câu lệnh SQL một lần. Lệnh trả về mã thoát của client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Mở shell Redis của stack cục bộ hoặc thực thi một lệnh Redis trong database đã chọn. |
| `omnitron infra migrate [app] [--dry-run]` | Phân giải và chạy các script migration của các package trong workspace theo thứ tự phụ thuộc. Dùng `--dry-run` để kiểm tra danh sách package. |
| `omnitron infra reset --yes` | Tạo lại các container độc lập thuộc quyền sở hữu và tái sử dụng các volume hiện có của chúng. |

Khi nhiều stack có cùng một dịch vụ trên một máy chủ, hãy chọn tường minh stack sở hữu. CLI sẽ đối chiếu nhãn project và stack rồi mở container đã kiểm tra theo ID. Nếu thiếu database ứng dụng theo phạm vi, lệnh sẽ kết thúc với lỗi. Đối với stack từ xa, hãy mở terminal trên node của stack đó và chạy lệnh tại đó.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Tài liệu tham chiếu đầy đủ: [CLI / Hạ tầng](./cli.md#infrastructure).

## Các dạng lỗi thường gặp {#failure-modes}

| Triệu chứng | Nguyên nhân | Cách khắc phục |
| ------- | ----- | --- |
| Ứng dụng bị kẹt ở trạng thái "waiting for infrastructure" | Dịch vụ quan trọng (critical) không khỏe mạnh hoặc hết thời gian chờ | Chạy `omnitron infra status` để kiểm tra; tăng `startupTimeout` |
| `omnitron infra up` báo xung đột cổng | Hai stack cạnh tranh cùng một cổng | Dùng `portOffsets` trong phần cài đặt stack |
| Reconciler liên tục tạo lại container | Image đã thay đổi nhưng cache bị cũ | Chạy `docker pull` hoặc `omnitron infra reset` |
| Xuất hiện biến môi trường ảo (phantom) trong ứng dụng | Khai báo dịch vụ cũ chưa được dọn dẹp | Bộ dọn dẹp phantom tự động xử lý; chạy lại sau khoảng thời gian lưu giữ |
| Kiểm tra sức khỏe đạt nhưng ứng dụng không kết nối được | Tường lửa mạng / sai lệch mạng Docker | Xác minh container đang ở đúng mạng; kiểm tra `omnitron infra logs <service>` |

## Các phản mẫu cần tránh {#anti-patterns}

- **Ghi cứng `DATABASE_URL` trong mã nguồn ứng dụng.** Mục đích cốt lõi của phân hệ là tự động nạp biến này. Hãy đọc `process.env.DATABASE_URL`.
- **Bỏ qua `critical: true` đối với các dịch vụ thiết yếu.** Nếu không có nó, ứng dụng sẽ khởi động trước khi cơ sở dữ liệu sẵn sàng và bị sập hoàn toàn. Giá trị mặc định là `true`; hãy giữ nguyên.
- **Dùng chung một thực thể `redis` giữa dev và staging mà không có DB offset.** Không gian khóa sẽ bị xung đột. Hãy dùng `portOffsets` và `redisDbOffset`.
- **Dùng lệnh reset container để xóa sạch cơ sở dữ liệu.** Việc reset vẫn giữ lại các named volume. Hãy dùng quy trình bảo trì đã được rà soát riêng của cơ sở dữ liệu để thay đổi nội dung bên trong.
- **Nhúng trực tiếp secret dạng chuỗi thô trong mẫu biến môi trường.** Hãy dùng mẫu `${secret:X}`; daemon sẽ giải mã tại thời điểm nạp.
- **Bỏ qua bộ phân giải để tự viết Docker compose bằng tay.** Sự sai lệch so với `omnitron.config.ts` sẽ khiến reconciler chạy lặp liên tục.

## Kiểm tra mức độ sẵn sàng trước khi cấp phát {#readiness-before-provisioning}

Hãy sử dụng `omnitron stack diagnose <project> <stack>` hoặc **Stacks → Diagnose** trước khi khởi động một môi trường. Đây là bước quan sát, không phải là lần chạy thử các hook của ứng dụng. Lệnh này phân giải kế hoạch hạ tầng cục bộ bằng chính bộ phân giải của quá trình cấp phát, nhưng không giữ chỗ cổng hay đăng ký chủ sở hữu mới.

Các yêu cầu cơ sở dữ liệu và bucket được suy luận tự động vẫn được bảo toàn ngay cả khi ghi đè cổng hoặc thông tin xác thực tường minh. Các khai báo xung đột cho cùng một container sẽ làm kế hoạch bị từ chối thay vì âm thầm chọn đặc tả của ứng dụng đầu tiên. Một preset dịch vụ không hợp lệ sẽ khiến quá trình phân giải thất bại thay vì quay lui về một kế hoạch kế thừa khác. Xem [báo cáo mức độ sẵn sàng trên Console](./console.md#stacks) để biết phạm vi kiểm tra và [mã thoát CLI](./cli.md#stack-management) phục vụ tự động hóa.

## Xem thêm {#see-also}

- [Cấu hình](./configuration.md) — nơi đặt `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Tham chiếu dịch vụ](./services-reference.md) — các phương thức của `OmnitronInfra`
- [Kiến trúc](./architecture.md#infrastructure-subsystem) — vị trí của phần này trong tổng thể
