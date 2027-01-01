---
sidebar_position: 8
id: "vi/omnitron/infrastructure"
slug: "/vi/docs/omnitron/infrastructure"
title: "Hạ tầng"
description: "Cấp phát theo khai báo cho Postgres / Redis / S3 / các container tùy chỉnh."
locale: "vi"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "e0cf3009a85e6383"
---

# Hạ tầng {#infrastructure}

Omnitron xem hạ tầng là **các phụ thuộc khai báo của ứng dụng**. Một ứng dụng khai báo những gì nó cần (cơ sở dữ liệu Postgres, một instance Redis, một blockchain daemon tùy chỉnh, bất cứ thứ gì). Stack sở hữu sẽ cấp phát các dịch vụ còn thiếu, phân giải tham số kết nối và inject chúng khi ứng dụng khởi động. Một node allocation hoặc stack được quản lý bên ngoài sử dụng cấu hình kết nối tường minh mà không cấp phát thêm bản sao nào của các dịch vụ đó.

Sử dụng [không gian làm việc topology](./topology.md) để kiểm tra các vị trí đặt (placement) và liên kết (binding). Việc sửa chữa liên nút (cross-node repair), đặt dịch vụ theo tài nguyên và khôi phục dữ liệu tuân theo [thiết kế control-plane](./resilient-control-plane.md); chỉ riêng việc cấp phát container không tự triển khai những đảm bảo đó.

Đã đối chiếu với `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — dịch vụ điều phối (orchestrator)
- `service-resolver.ts` — chọn provider phù hợp cho mỗi stack
- `container-runtime.ts` — Docker provider
- `stack-infra-manager.ts` — vòng đời theo từng stack
- `server-registry.ts` — registry kết nối bare-metal
- `config-normalizer.ts` — kiểm tra hợp lệ schema
- `host-ingress.service.ts` — vòng đời host ingress dùng chung
- `host-ingress-config.ts` — cấu hình host gateway
- `infrastructure-gate.ts` — rào chắn sẵn sàng (chặn ứng dụng khởi động cho đến khi các phụ thuộc khỏe mạnh)
- `phantom-endpoint-janitor.ts` — dọn dẹp các phân giải đã chết
- `presets/` — các preset tích hợp sẵn (postgres, redis, minio, openresty, tor)
- `runtime/` — các contract runtime của provider
- `types.ts` — các kiểu dữ liệu công khai
:::

## Hai tầng khai báo {#two-layers-of-declaration}

| Tầng | Những gì bạn khai báo | Nơi khai báo |
| ---- | --------------------- | ------------ |
| **Hệ sinh thái (Ecosystem)** | Các dịch vụ tồn tại cho toàn bộ dự án | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Ứng dụng (App)** | Những gì ứng dụng cụ thể này cần | `config/default.json` → `omnitron: { ... }` |

Tầng hệ sinh thái quy định "chúng ta chạy Postgres ở cổng 5432 với các cơ sở dữ liệu này"; tầng ứng dụng quy định "tôi cần quyền truy cập vào cơ sở dữ liệu `main` với các biến môi trường này". Bộ phân giải (resolver) kết nối hai tầng lại với nhau.

## Quyền sở hữu hạ tầng {#infrastructure-ownership}

Cơ chế phát hiện phụ thuộc cho biết ứng dụng cần gì. Nó không cấp quyền cho mọi node được cấp phát phụ thuộc đó hoặc chạy các migration của nó. Trường `infrastructureOwnership` của stack khai báo trách nhiệm này:

| Chế độ | Trách nhiệm |
| ------ | ----------- |
| `stack` (mặc định) | Stack hợp nhất các yêu cầu phát hiện được với khai báo hạ tầng, cấp phát dịch vụ và sở hữu các migration của chúng |
| `controller` | Một node allocation cục bộ được sinh ra sẽ khởi chạy ứng dụng bằng cấu hình kết nối do controller cung cấp; `managedOrigin` của nó xác định dự án/stack nguồn |
| `external` | Stack khởi chạy ứng dụng kết nối tới các dịch vụ hiện có được cấu hình tường minh; đơn vị vận hành bên ngoài sở hữu việc cấp phát và các migration |

Các allocation được sinh ra bao gồm đồng thời cả hai trường:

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

Controller vẫn chịu trách nhiệm đối với hạ tầng của stack nguồn. Việc khởi động lại node allocation của nó không được diễn giải lại các yêu cầu ứng dụng thành các container `sample/deployed` mới, không thay thế bằng các endpoint cơ sở dữ liệu/Redis mặc định hoặc chạy lại migration. Allocation được sinh ra giữ nguyên cấu hình ứng dụng đã phân giải và liên kết nguồn tường minh của nó. Quy tắc này chi phối các giai đoạn cấp phát và migration của Omnitron; các startup hook thuộc quyền ứng dụng vẫn tuân theo cấu hình riêng của ứng dụng và phải tôn trọng cùng chính sách quyền sở hữu đó.

Các chế độ không sở hữu chỉ áp dụng cho các application allocation cục bộ, không áp dụng cho stack từ xa/cluster của controller. Chúng từ chối các khai báo hạ tầng cấp stack và `serviceOverrides`, đồng thời bỏ qua các giá trị mặc định cấp hệ sinh thái thuộc về các stack khác; hãy cung cấp kết nối ứng dụng một cách tường minh. Một stack sở hữu vẫn có thể dùng ghi đè `external` theo từng dịch vụ khi chỉ một số phụ thuộc là bên ngoài. Chẩn đoán quyền sở hữu phân biệt các trường hợp này với tình huống Docker daemon không khả dụng. Trạng thái sẵn sàng của dịch vụ bên ngoài vẫn là **unknown** (chưa xác định) cho đến khi khả năng kết nối tới endpoint, thông tin xác thực và schema được kiểm tra bởi các phép kiểm phù hợp; việc bỏ qua cấp phát không phải là bằng chứng cho thấy cơ sở dữ liệu đã sẵn sàng.

Một lần làm mới quyền sở hữu có thể giải phóng các bộ giám sát trong tiến trình (in-process monitor) đã lỗi thời khi một stack chuyển sang không sở hữu. Thao tác này không dừng hay xóa container, không thay đổi volume hoặc chạy migration. Một allocation cũ có `managedOrigin` nhưng không có chế độ quyền sở hữu tường minh sẽ chặn an toàn (fail closed) cho đến khi được di chuyển (migrate). Một cấu hình được sinh ra cũ hơn chưa được gắn kết (unbound) không thể được nhận diện từ tên của nó; nó cần một liên kết nguồn đã được kiểm định và runtime tương thích. Bộ sinh mới không tự động sửa ngược cho các node đang chạy.

Việc dừng bảo trì với `--keep-infrastructure` cũng giữ lại một chính sách bảo lưu bền vững. Lần khởi động bảo lưu đã được rà soát sẽ kiểm tra lại các tài nguyên native hiện có mà không cấp phát hay chạy lại bước thiết lập và migration. Khởi động thông thường và tự động khởi động (autostart) không thể bỏ qua chính sách đó. Hãy làm theo [hướng dẫn rà soát khởi động bảo lưu](./cli.md#restart-with-preserved-infrastructure) khi tiếp tục bản phát hành được giữ lại; chỉ chọn đối soát (reconciliation) được rà soát riêng khi những thay đổi đó là có chủ đích.

## Trạng thái sẵn sàng bao gồm thiết lập dịch vụ bắt buộc {#readiness-includes-required-service-setup}

Một container đang chạy, một phép thăm dò sức khỏe native thành công, và việc hoàn tất thiết lập dịch vụ là ba sự kiện tách biệt. Omnitron lưu giữ cả ba thông tin này. Một preset có `postProvision` phải hoàn tất thành công trước khi hạ tầng chuyển sang trạng thái sẵn sàng. Việc tạo cơ sở dữ liệu PostgreSQL cùng các extension bắt buộc, và việc tạo bucket MinIO với quyền truy cập ẩn danh bị tắt, là các thiết lập bắt buộc. Thành công một phần không cho phép stack báo cáo sẵn sàng; thông tin chẩn đoán sẽ chỉ rõ khai báo nào bị lỗi.

Sử dụng `omnitron infra status --stack <project>/<stack>` hoặc `omnitron stack status <project> <stack>` để xem trạng thái thiết lập và lý do. Console hiển thị cùng bằng chứng đó trong mục Containers và hạ tầng stack. Cột sức khỏe Docker vẫn là kết quả thăm dò native; nó có thể hiển thị `healthy` ngay bên cạnh một thiết lập bị lỗi. `pending` nghĩa là quá trình thiết lập chưa hoàn tất, `ready` xác nhận đã hoàn tất cho thế hệ container được quan sát, và `failed` kèm theo lý do. Khi thiếu quan sát thiết lập, trạng thái là **chưa được xác minh (not verified)**; một daemon cũ hơn hoặc danh sách chỉ có thông tin native không thể chứng minh thiết lập đã thành công. Khi daemon cục bộ không khả dụng, lệnh `infra status` không chỉ định phạm vi sẽ gắn nhãn dữ liệu chỉ có từ native.

Khi không có `--stack`, bảng kiểm kê bao phủ máy hiện tại. Với `--stack example/dev`, controller phân giải dự án và stack công khai, sau đó chọn các container cục bộ theo nhãn quyền sở hữu đã đăng ký của chúng. Đối với stack từ xa hoặc cluster, kết quả đến từ các node của nó. Một node báo cáo không có dịch vụ nào được phân biệt riêng với một node không báo cáo bảng kiểm kê của mình. Độ phủ theo node không đầy đủ sẽ trả về mã thoát khác 0 và vẫn giữ lại các dòng từ những node có phản hồi. Nếu controller không thể phân giải stack được yêu cầu, lệnh sẽ báo lỗi.

Thiết lập bị lỗi được thử lại với cơ chế backoff có giới hạn trong khi sức khỏe native còn cho phép. Việc này không khởi động lại một container vốn đang khỏe mạnh. Danh tính container mới, thời điểm khởi động lại hoặc khai báo thiết lập thay đổi sẽ làm mất hiệu lực xác nhận trước đó. Quá trình chuyển giao backend (backend handoff) bảo toàn các quan sát; việc thăm dò native không thể xóa trạng thái thiết lập lỗi. Một backend cũ hơn sẽ không áp đặt các chẩn đoán thiết lập mới này sau khi rollback.

Các hook của preset tùy chỉnh phải có tính lũy đẳng (idempotent) và ném lỗi khi bất kỳ bước bắt buộc nào thất bại. Các extension PostgreSQL phải tồn tại sẵn trong image đã chọn. Các lần thử lại thiết lập MinIO sẽ khôi phục `anonymous=none` ngay cả đối với bucket được tạo bởi cấu hình cũ hơn. Lỗi thiết lập sử dụng hệ thống chẩn đoán của Titan và che giấu thông tin xác thực dịch vụ đã biết trước khi cắt gọn văn bản. Kết quả sẵn sàng hạ tầng không chứng thực cho các migration schema ứng dụng, các dịch vụ bên ngoài hay sức khỏe đầu-cuối của ứng dụng; những phần đó có các phép kiểm riêng.

Kiểm tra hồi quy native `node test/runtime/preset-readiness.mjs dist` (chạy từ `apps/omnitron` sau khi build) yêu cầu các image preset PostgreSQL và MinIO đã được cache sẵn. Nó chỉ tạo các container riêng tư không có mạng hay cổng publish, giới hạn CPU/bộ nhớ và dữ liệu lưu trên RAM, rồi xóa chính xác các container đó ngay sau khi xong.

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

Mỗi mục hỗ trợ hai dạng:

- **Dạng rút gọn preset** — `{ preset: 'postgres', config?: {...} }`. Registry preset sẽ mở rộng thành một `IServiceRequirement` đầy đủ.
- **Yêu cầu đầy đủ** — đối tượng `IServiceRequirement` trực tiếp cho các dịch vụ tùy chỉnh.

### Các preset tích hợp sẵn {#built-in-presets}

| Preset | Loại | Cổng mặc định | Ghi chú |
| ------ | ---- | ------------- | ------- |
| `postgres` | database | `5432` | Cấu hình được extension, cơ sở dữ liệu, phiên bản |
| `redis` | cache | `6379` | Cấu hình được chính sách maxmemory |
| `minio` | storage | `9000` (API), `9001` (console) | Bucket, hạn mức (quota), public/private |
| `openresty` | gateway | `8080` | Mount `configDir`, Lua hỗ trợ hot-reload |
| `tor` | daemon | cấu hình được | Hỗ trợ hidden service |

Các preset được quản lý theo phiên bản: việc nâng phiên bản omnitron có thể thay đổi các giá trị mặc định của preset, nhưng mỗi dự án sẽ ghim cấu hình hệ sinh thái riêng của mình.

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

Vẫn hoạt động để tương thích ngược, nhưng map `services: { ... }` thống nhất là dạng chuẩn mực cho về sau.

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

Bộ phân giải hợp nhất phần này với khai báo cấp hệ sinh thái và tạo ra các biến môi trường cần inject cho từng ứng dụng.

### Giá trị boolean rút gọn {#shorthand-booleans}

| Khai báo | Tác dụng |
| -------- | -------- |
| `"database": true` | Tự động tạo một cơ sở dữ liệu cho ứng dụng này trong Postgres dùng chung; inject `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Gợi ý dialect (kiến trúc preset hỗ trợ các lựa chọn thay thế; hiện tại chỉ tích hợp sẵn `postgres`) |
| `"redis": true` | Tự động gán một chỉ mục DB Redis trong container Redis dùng chung; inject `REDIS_URL` |
| `"s3": true` | Bucket mặc định trên MinIO dùng chung (được build từ Dockerfile MinIO đi kèm trừ khi ghim qua `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket đặt tên riêng kèm hạn mức (quota) |

`database.dedicated` và `redis.dedicated` tồn tại trên TypeScript interface để tương thích trong tương lai nhưng **không được đọc** bởi bộ phân giải — mọi ứng dụng trong một stack đều dùng chung một container PostgreSQL (các cơ sở dữ liệu tách biệt) và một container Redis (các chỉ mục DB tách biệt). Hãy sử dụng một stack riêng hoặc một host `serviceOverrides.external` tường minh khi một ứng dụng yêu cầu máy chủ cô lập.

### Hạ tầng tùy chỉnh {#custom-infrastructure}

Đối với các ứng dụng cần hạ tầng vượt ngoài các preset, hãy khai báo một `IServiceRequirement` đầy đủ dưới `infrastructure: { <name>: {...} }`.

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

### Template biến môi trường {#env-variable-templating}

Các giá trị `env` hỗ trợ ba placeholder template:

| Template | Phân giải thành |
| -------- | --------------- |
| `${host}` | Hostname / IP do trình cấp phát phân giải |
| `${port:<name>}` | Cổng đã phân giải cho cổng được đặt tên |
| `${secret:<name>}` | Giá trị bí mật (secret) đã giải mã tại runtime |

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

Ứng dụng sẽ nhận được giá trị nguyên văn `SEARCH_URL=http://localhost:9200` và `SEARCH_API_KEY=<decrypted value>` khi khởi động.

### Chế độ mạng (Network modes) {#network-modes}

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

**Rào chắn hạ tầng** (`infrastructure-gate.ts`) chặn quá trình khởi động ứng dụng cho đến khi mọi dịch vụ có `critical: true` đều khỏe mạnh. Các dịch vụ không trọng yếu được xử lý theo hướng nỗ lực tối đa (best-effort).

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

Các ghi đè cũng có thể giới hạn theo phạm vi ứng dụng bằng các khóa dạng `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Provider Docker {#docker-provider}

Docker là mặc định cho các stack `dev` / `test`. Provider này sẽ:

1. Kéo image về (nếu chưa có sẵn ở cục bộ).
2. Tạo mạng container nếu chưa tồn tại.
3. Khởi chạy container với các port / volume / env đã khai báo.
4. Kiểm tra định kỳ healthcheck của Docker cho đến khi đạt trạng thái healthy (hoặc hết `startupTimeout`).
5. Báo cáo `ContainerState` về cho resolver.

Vòng đời container được đối soát liên tục — provider kiểm tra định kỳ để
đảm bảo các dịch vụ đã khai báo khớp với những container đang chạy. Các
container bị sai lệch (drifted) sẽ được khởi động lại; các container mồ côi
(orphaned) sẽ bị xóa bỏ.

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

`docker.resources` áp dụng cho các container dịch vụ và ứng dụng Docker thông qua
cùng một bộ cấp phát:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Dung lượng bộ nhớ sử dụng đơn vị nhị phân của Docker. Giới hạn RAM hoặc mức
đặt trước (reservation) dương phải tối thiểu là 6 MiB; mức đặt trước không được
vượt quá giới hạn cứng khác 0. Mức đặt trước là mục tiêu mềm, không phải ngưỡng
chặn cứng. Giá trị bộ nhớ hoặc CPU bằng 0 sẽ gỡ bỏ giới hạn đó; nó không cấu
hình swap. Giá trị CPU phải hữu hạn, không âm và có thể biểu diễn chính xác
bằng đơn vị nano CPU. Kích thước bộ nhớ chia sẻ (shared-memory) bằng 0 sẽ chọn
mặc định của Docker. Khi có mặt, `docker.shmSize` ở cấp cao nhất sẽ ghi đè
`docker.resources.shmSize`.

Quá trình kiểm tra hợp lệ chạy trước khi tạo mạng, volume hoặc container. Sau
khi tạo, Omnitron kiểm tra `HostConfig` thực tế của Docker, bao gồm cả các ghi
đè hạn mức CPU (CPU-quota); chỉ riêng nhãn đặc tả mong muốn không đủ chứng minh
rằng các giới hạn đang được thực thi. Kết quả quan sát này cũng tham gia vào
quá trình đối soát hạ tầng và tiếp nhận bàn giao (handoff adoption).

**Các bản triển khai hiện có:** các phiên bản trước đây có thể giữ lại khai báo
tài nguyên mà không truyền xuống Docker. Hiện tại, quá trình đối soát sẽ báo
cáo các container đó là cần tạo lại, bao gồm cả các dịch vụ có trạng thái
(stateful). Hãy kiểm tra kỹ kế hoạch, các named volume, phiên bản image đã ghim
và các giới hạn thực tế trước khung thời gian bảo trì. Quá trình bàn giao backend
phải từ chối hạ tầng không khớp thay vì âm thầm chấp nhận; việc xuất hiện ID
container thay thế là điều bình thường khi cần tạo lại. Các named volume hiện
có sẽ được tái sử dụng, nhưng việc thay thế container sẽ làm gián đoạn dịch vụ.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Các named volume được tạo theo nhu cầu và được giữ lại sau khi
khởi động lại container. Bind mount đọc trực tiếp nguyên trạng từ đường dẫn trên máy chủ.

## Provider Bare-metal {#bare-metal-provider}

Đối với các stack `prod` (hoặc bất kỳ nơi nào bạn không muốn dùng Docker), hãy
khai báo các gợi ý cấp phát (provisioning hints) cho bare-metal. Chúng cho
Omnitron biết cách cài đặt / định vị / xác thực dịch vụ trên máy chủ đích:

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

Đối với máy chủ bên ngoài mà bạn không quản lý, hãy ưu tiên sử dụng
`serviceOverride` của stack với `external: { host, ports }` (xem bên dưới) —
cách này sẽ tắt việc cấp phát và chỉ đấu nối kết nối.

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

Không có tầng khám phá dịch vụ (service-discovery) nào ở đây (không có provider
`consul` / `k8s`) — cấu hình bare-metal mô tả quá trình cài đặt và bố cục trên
đĩa. Các endpoint bên ngoài đang hoạt động được đấu nối qua `serviceOverrides.external`.

### Theo dõi các gói trên máy chủ {#tracking-host-packages}

Khai báo các phần phụ thuộc trên máy chủ bên dưới biến thể bare-metal sử dụng chúng. Ví dụ, một dịch vụ dùng proxy Tor của hệ thống có thể theo dõi bản phát hành ổn định (stable) cho bản phân phối của máy chủ.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Kho lưu trữ HTTPS tùy chọn sẽ chọn kênh nhị phân `<VERSION_CODENAME>/main` của nó. Hãy cấu hình kho này trên node với khóa `Signed-By` được giới hạn phạm vi. Nếu không có kho lưu trữ, chính sách APT của máy chủ sẽ chọn gói ứng viên. Một phụ thuộc systemd như `Requires=tor@default.service` chỉ sắp xếp thứ tự dịch vụ và không mang ràng buộc phiên bản gói.

`omnitron infra inspect <project>/<stack>` đọc các chỉ mục cục bộ và báo cáo phiên bản đã cài đặt, phiên bản ứng viên, các gói đang bị giữ phiên bản (hold) và sự không khớp nguồn. Quản trị viên có thể xem cùng bằng chứng đó tại **Stacks → Diagnose → Inspect hosts** trong Console. Quá trình cấp phát stack sẽ làm mới danh sách gói trong một thư mục trạng thái APT riêng tư `0700` không có đặc quyền trước khi phân giải phiên bản. Bản xem trước sẽ liệt kê mọi phần phụ thuộc bắc cầu mới. Quá trình cấp phát kiểm tra lại lựa chọn đó và từ chối việc gỡ bỏ, hạ cấp, thay đổi các gói đã cài đặt khác hoặc thay đổi tập phần phụ thuộc. Các script của người bảo trì gói có thể khởi động lại dịch vụ, vì vậy hãy xem xét việc nâng cấp trực tiếp trong một khung thời gian bảo trì. Việc kiểm tra gói chạy khi thanh tra (inspection) và cấp phát (provisioning). Hãy cấu hình lịch bảo trì bản vá định kỳ trên máy chủ khi bạn cần cập nhật giữa các lần triển khai.

Đối với các dịch vụ bare-metal được phát hành dưới dạng tệp lưu trữ đã xác minh thay vì gói của bản phân phối, hãy khai báo `binaryRelease` (`name`, `version`, `executables`, và `archives[arch]` theo từng kiến trúc với `url`, `sha256` cùng `directory` tùy chọn). Quá trình cấp phát sẽ xác minh mã băm của tệp lưu trữ và giải nén các tệp thực thi vào `/opt/omnitron/binaries/<name>/<version>` bằng trình xác minh Python 3.9+ trên máy chủ.

Preset Docker `tor` có một vòng đời gói riêng biệt. Entrypoint Alpine 3.24 của nó phân giải Tor từ nhánh ổn định khi khởi động, kể cả khi container đã cài đặt sẵn gói từ trước. Các tiến trình đang chạy vẫn giữ nguyên tệp nhị phân hiện tại cho đến khi được khởi động lại. Hãy thanh tra độc lập giữa proxy hệ thống và cổng onion (onion gateway).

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

`omnitron infra status` / `omnitron infra ps` sẽ in ra thông tin này.

Trạng thái sức khỏe (health) là kết quả thăm dò (probe) Docker hiện tại chỉ khi
container đang ở trạng thái `running`. Một container đã dừng, tạm dừng hoặc đang
khởi động lại sẽ báo cáo trạng thái vòng đời của nó và `health: none`; kết quả
thăm dò được Docker lưu từ lần chạy trước không được tái sử dụng làm phán quyết
hiện tại. `startedAt` và `healthCheck` (`{ completedAt, exitCode }`) chỉ được
điền vào `IStackInfraStatus['services'][name]` khi container đang `running`,
`exitCode` là một số nguyên an toàn, và phép so sánh ở độ chính xác nano giây xác
nhận `completedAt >= startedAt` — các lần thăm dò từ vòng đời trước của container
sẽ bị loại bỏ ngay cả khi xảy ra trong cùng một mili giây. `healthCheck` là siêu
dữ liệu chẩn đoán cho lần thăm dò gốc (native probe) hoàn tất gần nhất (khác với
`health` tổng hợp, và giá trị này có thể lặp lại qua các lần kiểm tra định kỳ khi
chưa có lần thăm dò mới nào hoàn tất). Bước xét duyệt bảo toàn (preservation
admission) và `doctor` (`infra.health-probe`) bắt buộc phải có các lần thăm dò
gốc mới: chuỗi `healthy` tổng hợp của Docker không còn đủ nếu lần thăm dò hoàn
tất mới nhất cho `(containerId, startedAt)` hiện tại bị thiếu, đã cũ (quá 60 giây
theo mặc định hoặc quá `interval + timeout`) hoặc thất bại (`exitCode !== 0` hoặc
`failingStreak > 0`); bước kiểm tra trước bảo toàn (preservation preflight) sẽ
chặn với mã `probe-unverified`. Các lỗi thoát, bị hệ thống tắt do hết bộ nhớ
(OOM kill) và nguyên nhân của chúng vẫn có sẵn trong `error`. Cùng một dữ liệu đọc
này được cung cấp cho CLI, Console (**Not ready**) và sơ đồ cấu trúc liên kết (topology).

Sau khi Docker daemon cục bộ khởi động lại, các container giữ lại với chính sách
`always`/`unless-stopped` đã thoát với mã `255` sẽ được tự động khôi phục khi
một container anh em (sibling) khởi động lại trong vòng hai phút, và checkout
gateway được nạp lại sẽ xác minh các cây thư mục đã mount cùng mã byte Lua của
nó với các worker thay thế (sử dụng `omnitron stack revalidate --checkout-restart`
hoặc `xec update revalidate` để làm cầu nối cho các backend cũ hơn).

## Vòng lặp đối soát {#reconcile-loop}

Một trình đối soát định kỳ chạy bên trong daemon:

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

Trình đối soát chạy mỗi 30 giây, cộng thêm khi được kích hoạt theo yêu cầu (`omnitron infra up` /
`infra down`).

### Áp dụng các khai báo đã thay đổi {#applying-changed-declarations}

Sau khi đọc lại cấu hình của một dự án, việc khởi động stack đang dừng hoặc
gặp lỗi sẽ phân giải lại khai báo hạ tầng hiện tại. Trình quản lý cục bộ và
node tiếp nhận áp dụng kế hoạch này thông qua cùng một luồng cấp phát (provisioning path). Observer hiện có
được tái sử dụng; khai báo ban đầu của nó không phải là một bộ nhớ đệm vĩnh viễn. Việc khởi động một
stack đang chạy vẫn giữ tính lũy đẳng (idempotent) và không triển khai các thay đổi cấu hình.

Việc thay đổi image, biến môi trường, mount, lệnh hoặc health check gốc (native health check) sẽ đi qua
quá trình đối soát đặc tả thông thường. Chỉ các container bị ảnh hưởng mới được tạo lại;
các dịch vụ không thay đổi giữ nguyên danh tính gốc của chúng. Các named volume được giữ nguyên tại chỗ.
Việc thay đổi thiết lập cơ sở dữ liệu hoặc bucket sẽ làm mất hiệu lực kết quả sẵn sàng (readiness) trước đó ngay cả khi
đặc tả container không đổi, và phần thiết lập bắt buộc phải thực hiện thành công trở lại.
Việc thay thế container có thể làm gián đoạn dịch vụ bị ảnh hưởng: hãy lên kế hoạch cho sự gián đoạn đó
và xác minh tính tương thích của dữ liệu/schema trước khi áp dụng khai báo đã thay đổi.

Ứng viên hoàn chỉnh được phân giải trước khi thay thế định nghĩa trước đó.
Các lượt kiểm tra trạng thái (health sweep), đối soát gốc và dọn dẹp endpoint trước đó sẽ được xử lý cạn trước.
Các thao tác cấp phát, dừng, làm mới quyền sở hữu hoặc bàn giao backend diễn ra đồng thời không thể âm thầm
xác nhận một thao tác xung đột cho cùng một stack. Một lần thử lại thất bại vẫn giữ lại
observer và trạng thái mong muốn đã được chấp nhận để chẩn đoán và thử lại. Quá trình phân giải không hợp lệ
sẽ giữ nguyên vẹn định nghĩa trước đó.

Việc xóa một khai báo sẽ giải phóng observer của nó; thao tác này **không** xóa
container đó hay dữ liệu của nó. Việc gỡ bỏ tường minh vẫn yêu cầu đi qua luồng dừng đã được rà soát thông thường
đối với các tài nguyên thuộc sở hữu của stack. Việc làm mới quyền sở hữu chỉ phục vụ giám sát cũng
được tách biệt: nó không thể thay đổi đặc tả của một container được giữ lại.

Chạy `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
từ `apps/omnitron` sau khi build để kiểm thử việc cấu hình lại gốc, thử lại có tính lũy đẳng
và dừng/khởi động có rà soát với một volume sentinel được giữ lại. Fixture sử dụng
hai container cô lập từ `alpine:3.24` đã được cache, không publish cổng nào, và chỉ xóa
các container cũng như volume tạm thời của chính nó sau khi xác minh.

### Container bạn đã dừng tự khởi động lại {#a-container-you-stopped-comes-back}

Đây là nhánh xử lý mà người vận hành thường gặp đầu tiên và rất dễ nhầm lẫn với
vấn đề khác. **Một dịch vụ đã được khai báo nhưng không chạy sẽ được khởi động lại
trong vòng một chu kỳ (tick)** — tối đa 30 giây sau khi bạn dừng nó, lệnh `docker stop`
trông như bị hoàn tác. Daemon sẽ ghi log `Service not running — auto-restarting`.

Điều này rất đáng lưu ý trước khi bạn thử tái hiện sự cố gián đoạn đối với
hạ tầng: `docker stop sample-dev-redis` chỉ có tác dụng cho đến chu kỳ đối soát tiếp theo,
thay vì giữ cho dịch vụ ngừng hoạt động. Giá trị `RestartCount` của chính container
vẫn là `0` — không phải Docker làm việc đó — trong khi `StartedAt` thay đổi, đó là cách bạn
phân biệt hành vi này với chính sách khởi động lại của Docker. Để giữ cho một dịch vụ ngừng chạy, hãy dừng nó
thông qua `omnitron infra down` (đây là ý định được khai báo, không phải sai lệch để
trình đối soát tự sửa), hoặc chạy một container dùng một lần không do daemon quản lý.

### Khi nào trình đối soát ngừng thử lại {#when-it-stops-trying}

Một lần khởi động lại thất bại sẽ bước vào cơ chế lùi thời gian theo cấp số nhân (exponential backoff): 30 giây, tăng gấp đôi đến mức trần
15 phút. Việc khôi phục một container đang chạy nhưng ở trạng thái **unhealthy** sử dụng cùng khoảng trễ này
và tính mọi lần thử tạo lại, bao gồm cả trường hợp tạo thành công nhưng container
mới vẫn chưa chuyển sang trạng thái khỏe mạnh. Trạng thái `starting`, trạng thái sức khỏe không xác định và một lệnh tạo
thành công chưa được tính là đã khôi phục. Một container đang chạy được ghi nhận là `healthy`
(hoặc không khai báo probe gốc), và không có thiết lập bắt buộc nào bị lỗi, sẽ xóa bỏ khoảng trễ này.
Trạng thái backoff vẫn hiển thị trong log chẩn đoán của daemon.

Quá trình khôi phục trạng thái unhealthy yêu cầu đầy đủ các điều kiện sau:

- Các probe Docker đã hoàn tất và thất bại khác nhau cho cùng một container ID đầy đủ và
  `StartedAt`; việc đọc lại một kết quả đã cache không được tính là một lần thất bại khác.
- Ít nhất 60 giây kể từ lần ghi nhận hợp lệ đầu tiên của phiên bản (incarnation) container đang unhealthy đó,
  kèm theo một lỗi mới xảy ra tại hoặc sau mốc thời hạn này.
- Lần probe cuối cùng không cũ hơn 60 giây, không có dấu thời gian ở tương lai hoặc trước thời điểm
  container hiện tại bắt đầu chạy. Nếu thiếu hoặc bằng chứng gốc không hợp lệ, container sẽ được giữ nguyên
  tại chỗ và hệ thống ghi log lý do quá trình khôi phục đang chờ.
- Khoảng trễ thử lại đã hết hạn và một lượt kiểm tra gốc mới ngay trước khi
  gỡ bỏ. Một container đã phục hồi, khởi động lại hoặc đã được thay thế sẽ hủy bỏ quyết định đó.

Trạng thái `restarting` của chính Docker được giao cho chính sách khởi động lại gốc của nó xử lý. Quá trình tự động
khôi phục sức khỏe và quá trình cấp phát thông thường sử dụng cùng một khóa biến đổi theo từng container (per-container mutation lock),
và cả hai đều phải xử lý cạn trước khi quyền sở hữu giám sát được bàn giao. Chỉ đúng ID gốc
có nhãn phân bổ của Omnitron khớp mới có thể bị gỡ bỏ. Đầu ra của lệnh probe
được loại trừ khỏi `healthCheck`; siêu dữ liệu chỉ chứa thời điểm hoàn tất
và mã thoát (exit code), do đó đầu ra của lệnh không thể bị rò rỉ qua trường chẩn đoán này.

Quá trình bàn giao backend vẫn giữ lại bằng chứng lỗi gốc và các khoảng trễ thử lại. Việc nhập một
snapshot cũ hơn sẽ bắt đầu một cửa sổ xác nhận mới: số lần thăm dò (poll) trong lịch sử không thể
chứng minh các lần thất bại riêng biệt. Việc rollback về một backend cũ hơn sẽ khôi phục chính sách khôi phục
của phiên bản đó; nó không giữ lại các đảm bảo an toàn của phiên bản mới hơn.

Để xác minh dấu thời gian probe thực tế của Docker và khoảng thời gian ân hạn đã trôi qua, hãy chạy
`node test/runtime/native-health-recovery.mjs dist` từ `apps/omnitron` sau khi
build. Bài kiểm thử sử dụng image `alpine:3.24` đã được cache trong một container dùng một lần với
0.25 CPU, 32 MiB bộ nhớ, không mạng, không cổng hay volume. Nó quan sát quá trình lỗi
và phục hồi thực tế trong ít nhất 60 giây, sau đó chỉ xóa container của chính nó.

## Trình dọn dẹp phantom endpoint {#phantom-endpoint-janitor}

Các ứng dụng bị sập hoặc bị gỡ bỏ sẽ để lại các biến môi trường tiêm (env injection) cũ
trong kho trạng thái. Trình dọn dẹp phantom sẽ quét những mục này:

- Các endpoint chỉ được tham chiếu bởi các ứng dụng đã bị gỡ bỏ → được đánh dấu là phantom.
- Các phantom endpoint cũ hơn cửa sổ lưu giữ (retention window) sẽ bị loại bỏ
  khỏi kho trạng thái.
- Các container Docker bên dưới không bị gỡ bỏ trừ khi được yêu cầu
  tường minh (người vận hành có thể muốn giữ lại dữ liệu).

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

Chuỗi đứng trước dấu `:` là tên logic được dùng trong các template; phần
`{ secret: 'X' }` tham chiếu đến một khóa trong kho secret được mã hóa
của daemon (`omnitron secret set X ...`). Các secret được phân giải
**tại thời điểm tiêm (injection time)** — không bao giờ được ghi xuống đĩa.

## Health check cho từng dịch vụ {#health-checks-per-service}

Một health check là một cặp phân biệt duy nhất `{ type, target }`,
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

Có bốn loại probe — `http`, `tcp`, `command`, và `jsonrpc` (dành cho các daemon JSON-RPC 2.0
và RPC node). Cổng kiểm soát hạ tầng (infrastructure gate) sử dụng các probe này để quyết định khi nào
mở cổng khởi động (start gate) cho các ứng dụng phụ thuộc.

### Probe JSON-RPC có giới hạn và tài khoản probe riêng tư {#bounded-jsonrpc-probes}

Các health check JSON-RPC giữ nguyên lệnh `CMD-SHELL` và
`containerSpecHash` hiện có trừ khi bạn bật tùy chọn `boundedProbe: true` (một
`docker.healthCheck` tường minh luôn được ưu tiên cao hơn). Việc bật/tắt `boundedProbe` làm thay đổi
Docker health check bất biến và yêu cầu thay thế container có rà soát theo
cả hai chiều (`--infrastructure preserve` từ chối khi đặc tả không khớp):

- **Giới hạn thời gian chờ theo ngân sách & các cờ `curl` an toàn:** Yêu cầu `timeout` của Docker bên ngoài `>= 2ms`
  (mặc định `'10s'`). Omnitron phân bổ tổng thời gian truyền tải ở mức 80% của `timeout` Docker
  và thời gian chờ kết nối bằng một nửa giá trị đó, tối đa `2s` (tối thiểu `1ms`; ví dụ: `10s`
  → kết nối `2s`, `--max-time` `8s`), đồng thời chạy `curl -q -sf --globoff --noproxy '*'`
  (vô hiệu hóa `.curlrc`, proxy và URL globbing). Nếu không có `requireResult`, nó
  thay thế shell bên ngoài bằng `exec curl ... --output /dev/null`.
- **Xác thực JSON-RPC 2.0 nghiêm ngặt (`requireResult: true`):** Yêu cầu
  `boundedProbe: true`, `curl` 8.4+ và `jq` bên trong container. Giới hạn kích thước
  phản hồi ở `--max-filesize 65536` (64 KiB) và xác minh curl thoát với mã `0`, HTTP `200`,
  cùng một đối tượng JSON-RPC 2.0 duy nhất (`jsonrpc == "2.0"`, `id == "health"`, không có trường
  `error`, `has("result")`, `.result != null` — `false` và `0` là hợp lệ —
  và các số hữu hạn). Thiếu `jq` sẽ làm probe thất bại; phần thân phản hồi và lỗi phân tích cú pháp bị
  loại bỏ để đầu ra của probe không thể rò rỉ.
- **Thông tin xác thực probe cấp phát từ Vault (`probeNetrcFile` / `probeNetrcAuth`):**
  Cấp phát hoặc xoay vòng thông tin xác thực bằng
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  lệnh này ghi ra `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (quyền `0600` trong thư mục
  `0700`). Mount **thư mục cha** ở chế độ chỉ đọc (`readonly: true`,
  tuyệt đối không bind trực tiếp tệp vì sẽ ghim inode cũ qua các lần xoay vòng nguyên tử) trong
  `docker.volumes`, sau đó đặt `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true`, và bỏ qua
  `auth` nội tuyến. Các daemon xác thực bằng cookie yêu cầu một `command` hoặc `docker.healthCheck` tùy chỉnh.

## Tích hợp API gateway {#api-gateway-integration}

Khi `gateway` được cấu hình (dạng preset hoặc tùy chỉnh), Omnitron
tạo ra một cấu hình OpenResty từ `configDir` của bạn kết hợp với
các bản đồ upstream được sinh tự động. Tệp `gateway-generator.ts` đảm nhiệm việc này.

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
nginx do người vận hành viết vẫn không thay đổi — bản đồ upstream được sinh ra
luôn trỏ tới vị trí hiện tại. Đặt `GATEWAY_UPSTREAM_TRANSPORT=unix`
khi định tuyến tới các Unix domain socket cục bộ; Omnitron chỉ mở các quy tắc
tường lửa TCP có điều kiện trên host khi các upstream TCP yêu cầu.

## Ingress công khai do host sở hữu {#host-owned-public-ingress}

Đối với các host Linux production đa tenant, `OmnitronInfra` sở hữu một container OpenResty công khai độc lập với các stack ứng dụng và việc khởi động lại daemon. Container này mang các nhãn `omnitron.host-ingress.*` chuyên biệt và chủ đích bỏ qua `omnitron.managed`, nhãn project và stack để các thao tác teardown stack và lệnh `infra down` thông thường không bao giờ chọn nhầm nó. Trạng thái và các bản snapshot chứng chỉ bất biến riêng tư nằm trong `~/.omnitron/host-ingress` (hãy sao lưu với quyền truy cập hạn chế); quá trình xuất bản sử dụng `--pull never` đối với image được ghim bằng digest `@sha256:...`, khóa `flock` của Linux và các giới hạn container có ràng buộc (`1` worker, `1` CPU, `256 MiB` RAM, `64` PID, `64 MiB` tmpfs).

Cấu hình host một lần (các thiết lập là bất biến sau khi cấu hình; listener điều khiển chỉ bind tới `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` chỉ định `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` và `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` hoặc `{ "mode": "direct", "trustedCidrs": [] }`). Các HTTP host không xác định và TLS SNI không xác định sẽ bị từ chối.

Các ứng dụng xuất bản route thông qua các generation compare-and-swap được định khóa theo bộ tuple chủ sở hữu đầy đủ `(project, stack, app)` (`expectedGeneration: null` chỉ dùng ở lần xuất bản đầu tiên; upstream bị giới hạn ở địa chỉ literal `127.0.0.1` hoặc `::1`; `maxBodyBytes` mặc định là `16 MiB` với giới hạn `1–128 MiB`):

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron --json infra ingress status` | Trạng thái chỉ đọc: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Kiểm tra cấp phép chỉ đọc (quyền sở hữu, cổng dành riêng, schema, khớp chứng chỉ SAN/khóa; báo cáo `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Staging bất biến + chạy `nginx -t` thực tế mà không làm thay đổi `current` (`nativeConfigValidated: true`, trả về `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Xuất bản symlink nguyên tử + xác nhận generation qua loopback (hỗ trợ `preparedOwnerRevision` và `takeover` kế thừa ban đầu) |
| `omnitron --json infra ingress remove <manifest>` | Xóa một chủ sở hữu `(project, stack, app)` trong khi vẫn giữ nguyên các tenant khác |
| `omnitron --json infra ingress restore <manifest>` | Khôi phục một chủ sở hữu về `fromGeneration` được bảo vệ bởi `expectedGeneration` + `expectedOwnerRevision` mà không ảnh hưởng đến các tenant khác |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Hoàn tác bàn giao origin kế thừa ở sequence-1 ban đầu trước khi có bất kỳ tenant thứ hai nào tham gia |
| `omnitron --json infra ingress recover` | Hoàn tất hoặc hoàn tác nhật ký xuất bản hoặc takeover bị gián đoạn sau sự cố |

Để đưa một tenant vào trạng thái bảo trì trong quá trình triển khai mà không làm ảnh hưởng đến các tenant khác, hãy giữ nguyên các domain, TLS và `reservedPorts` của nó, đồng thời thay thế các location của nó bằng `[{ "path": "/", "deny": 503 }]` (trả về `503`, `Retry-After: 60`, `Cache-Control: no-store`). Đối với lần di chuyển ban đầu từ origin dùng host-network do ứng dụng sở hữu, hãy cung cấp bộ mô tả `takeover` (`containerId`, `containerName`, `expectedLabels` và kiểm tra leaf DER `certificateSha256` đã ghim) trong lần `validate`/`apply` đầu tiên; `stack start --infrastructure preserve --dry-run` theo dõi bản tiền nhiệm đã xác minh dưới `retainedIngress`. Một lệnh `stack stop` đầy đủ giờ đây có thể hoàn tất việc xóa project gốc sau khi các route của nó đã được thu hồi, xác minh generation phục vụ sau đó, host proxy đang hoạt động và danh tính bản tiền nhiệm đã ngừng hoạt động, đồng thời chặn việc tự động tạo lại trong quá trình dừng chưa hoàn tất. Xem [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/HOST-INGRESS.md).

## Gốc lưu trữ và đặt trước theo lô {#storage-roots-and-batch-reservations}

Các tác vụ chạy dài làm tăng kích thước volume cục bộ hoặc object storage MinIO có thể điều phối dung lượng thông qua cơ chế đặt trước SQLite do controller sở hữu thay vì tranh chấp dung lượng đĩa trống. Hãy lưu danh tính hệ thống tệp cục bộ theo instance (`device` + `inode`) cho VM image, backing storage và thư mục scratch bằng `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` (các giá trị ban đầu có thể được khởi tạo qua `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` và `OMNITRON_STORAGE_SCRATCH_ROOT`, được lưu bền vững dưới `SavedDaemonConfig.storageRoots` và không bao giờ được công khai trong thiết lập RPC daemon).

Hai subpath công khai cung cấp các helper cấp phép và dự toán dung lượng dùng chung:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`) — đặt trước mức tăng trưởng đỉnh trên các thiết bị dùng chung, giới hạn theo từng mount và các gốc VM/backing/scratch (tính đến mức tăng `2x` trên `minio-data`), gửi từng lô dựa trên một quan sát mới (`OmnitronInfra.observeStorage`, `reserveStorage`, `submitStorage`, `settleStorage`), và duy trì các ticket đang chờ xử lý qua các lần khởi động lại controller. Sau khi bị mất phản hồi, hãy đối soát qua `OmnitronInfra.storageStatus` trước khi tất toán hoặc gửi lại.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`, `minioHeadroom`, `storageMargin`) — tính toán mức dự trữ cho mỗi hệ thống tệp (1/64 dung lượng được giới hạn trong khoảng 1–8 GiB) và khoảng trống ghi MinIO (tối thiểu 1% cộng thêm 1 GiB cho các part chưa biết kích thước hoặc `2x` cho các part đã biết kích thước). Mục **Containers → Check space** trên Console và lệnh `omnitron doctor --volumes-only` cùng đọc các ngưỡng biên này.

## Liên kết hạ tầng được giữ lại {#retained-infrastructure-bindings}

Khi di chuyển một stack ra khỏi hạ tầng kế thừa do host sở hữu (`postgres`, `minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`) chạy qua Unix socket cục bộ như một giao thức giám hộ tường minh sử dụng niêm phong hai chiều Ed25519 + X25519 ECDH-ES/A256GCM:

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron retained-bindings identity` | In ra danh tính khóa công khai của bên giám hộ dùng cho niêm phong hai chiều |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Phê duyệt một ticket liên kết kế thừa đã xem xét đối chiếu với đúng digest khai báo của nó |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Niêm phong hoặc áp dụng một capsule liên kết đã được phê duyệt vào tệp đầu ra mới |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Thu hồi một ticket liên kết đã được phê duyệt trước đó |

## Giao diện CLI {#cli-surface}

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron infra up` | Khởi tạo toàn bộ hạ tầng |
| `omnitron infra down` | Dừng và xóa các container độc lập thuộc quyền sở hữu theo Docker ID quan sát được của chúng. Các volume của chúng được giữ lại. Cờ `--volumes` kế thừa sẽ trả về lỗi. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Danh mục trên host cục bộ hoặc các container và thiết lập quan sát được của stack đã chọn |
| `omnitron infra logs [service] [-f] [-n N]` | Theo dõi log của container |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Mở shell PostgreSQL của stack cục bộ hoặc chạy một câu SQL. Lệnh trả về mã thoát của client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Mở shell Redis của stack cục bộ hoặc thực thi một lệnh Redis trong cơ sở dữ liệu đã chọn. |
| `omnitron infra migrate [app] [--dry-run]` | Phân giải và chạy các script migration của các package trong workspace theo thứ tự phụ thuộc. Dùng `--dry-run` để kiểm tra các package. |
| `omnitron infra reset --yes` | Tạo lại các container độc lập thuộc quyền sở hữu và tái sử dụng các volume hiện có của chúng. |

Khi nhiều stack có cùng một dịch vụ trên một host, hãy chọn tường minh stack sở hữu. CLI sẽ đối khớp các nhãn project và stack rồi mở container được kiểm tra theo ID. Nếu thiếu cơ sở dữ liệu ứng dụng theo phạm vi, lệnh sẽ kết thúc với lỗi. Đối với stack từ xa, hãy mở terminal trên node của nó và chạy lệnh tại đó.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Tài liệu tham khảo đầy đủ: [CLI / Hạ tầng](./cli.md#infrastructure).

## Các chế độ lỗi {#failure-modes}

| Triệu chứng | Nguyên nhân | Cách khắc phục |
| ----------- | ----------- | -------------- |
| Ứng dụng bị kẹt ở trạng thái "waiting for infrastructure" | Dịch vụ quan trọng không khỏe mạnh hoặc hết thời gian chờ | Chạy `omnitron infra status` để kiểm tra; tăng `startupTimeout` |
| `omnitron infra up` báo xung đột cổng | Hai stack tranh chấp cùng một cổng | Sử dụng `portOffsets` trong thiết lập stack |
| Reconciler liên tục tạo lại container | Image đã thay đổi nhưng cache bị cũ | Chạy `docker pull` hoặc `omnitron infra reset` |
| Biến môi trường ảo trong ứng dụng | Khai báo dịch vụ cũ chưa được dọn dẹp | Phantom janitor xử lý tự động; chạy lại sau khoảng thời gian lưu giữ |
| Kiểm tra sức khỏe đạt nhưng ứng dụng không kết nối được | Tường lửa mạng / sai lệch mạng Docker | Xác minh container nằm trên đúng mạng; kiểm tra `omnitron infra logs <service>` |

## Các anti-pattern {#anti-patterns}

- **Ghi cứng `DATABASE_URL` trong mã nguồn ứng dụng.** Mục đích chính của hệ thống con là tự động tiêm biến này. Hãy đọc `process.env.DATABASE_URL`.
- **Bỏ qua `critical: true` trên các dịch vụ thiết yếu.** Nếu thiếu nó, ứng dụng sẽ khởi động trước khi cơ sở dữ liệu sẵn sàng và bị crash nặng. Giá trị mặc định là `true`; hãy giữ nguyên.
- **Dùng chung một instance `redis` giữa dev và staging mà không có DB offset.** Không gian khóa sẽ xung đột. Hãy sử dụng `portOffsets` và `redisDbOffset`.
- **Dùng lệnh reset container để xóa dữ liệu trong cơ sở dữ liệu.** Thao tác reset giữ lại các volume có tên. Hãy sử dụng quy trình bảo trì riêng đã được rà soát của cơ sở dữ liệu để thay đổi nội dung của nó.
- **Nhúng trực tiếp secret dạng chuỗi thuần trong các mẫu biến môi trường.** Hãy sử dụng mẫu `${secret:X}`; daemon sẽ giải mã tại thời điểm tiêm biến.
- **Bỏ qua resolver để tự viết tay Docker compose.** Việc lệch khỏi `omnitron.config.ts` sẽ khiến reconciler liên tục tái tạo lại vòng lặp.

## Kiểm tra độ sẵn sàng trước khi khởi tạo {#readiness-before-provisioning}

Hãy sử dụng `omnitron stack diagnose <project> <stack>` hoặc **Stacks → Diagnose** trước khi khởi động một môi trường. Đây là thao tác quan sát, không phải là chạy thử (dry-run) các hook của ứng dụng. Lệnh này phân giải kế hoạch hạ tầng cục bộ bằng chính resolver dùng khi khởi tạo, mà không giữ chỗ cổng hoặc đăng ký chủ sở hữu mới.

Các yêu cầu về cơ sở dữ liệu và bucket được suy luận tự động vẫn được bảo toàn ngay cả khi có ghi đè tường minh về cổng hoặc thông tin xác thực. Các khai báo xung đột cho cùng một container sẽ khiến kế hoạch bị từ chối thay vì âm thầm chọn đặc tả của ứng dụng đầu tiên. Một preset dịch vụ không hợp lệ sẽ làm quá trình phân giải thất bại thay vì quay về dùng một kế hoạch kế thừa khác. Xem [Báo cáo độ sẵn sàng trên Console](./console.md#stacks) để biết phạm vi bao phủ và [Mã thoát CLI](./cli.md#stack-management) cho tự động hóa.

## Xem thêm {#see-also}

- [Cấu hình](./configuration.md) — nơi đặt `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Tham chiếu dịch vụ](./services-reference.md) — các phương thức `OmnitronInfra`
- [Kiến trúc](./architecture.md#infrastructure-subsystem) — vị trí của thành phần này trong hệ thống
