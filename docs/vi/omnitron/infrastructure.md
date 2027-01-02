---
sidebar_position: 8
id: "vi/omnitron/infrastructure"
slug: "/vi/docs/omnitron/infrastructure"
title: "Hạ tầng"
description: "Cung cấp khai báo cho Postgres / Redis / S3 / các container tùy chỉnh."
locale: "vi"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "57c167dc2c131654"
---

# Hạ tầng {#infrastructure}

Omnitron coi hạ tầng là **các phụ thuộc khai báo của
ứng dụng**. Một ứng dụng khai báo những gì nó cần (một cơ sở dữ liệu Postgres,
một thực thể Redis, một daemon blockchain tùy chỉnh, bất kỳ thứ gì).
Stack sở hữu sẽ cung cấp các dịch vụ còn thiếu, phân giải tham số kết nối và
tiêm chúng khi khởi động ứng dụng. Một phân bổ node hoặc stack được quản lý từ bên ngoài sử dụng
các thiết lập kết nối tường minh mà không cung cấp thêm bản sao nào khác của các dịch vụ đó.

Sử dụng [không gian làm việc topology](./topology.md) để kiểm tra vị trí đặt và các ràng buộc.
Việc sửa chữa liên node, đặt vị trí nhận biết tài nguyên và khôi phục dữ liệu tuân theo
[thiết kế control-plane](./resilient-control-plane.md); chỉ riêng việc cung cấp một container
không thực thi các đảm bảo đó.

Đã xác minh với `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — dịch vụ điều phối
- `service-resolver.ts` — chọn provider phù hợp cho từng stack
- `container-runtime.ts` — provider Docker
- `stack-infra-manager.ts` — vòng đời theo từng stack
- `server-registry.ts` — sổ đăng ký kết nối bare-metal
- `config-normalizer.ts` — xác thực lược đồ
- `host-ingress.service.ts` — Vòng đời host ingress dùng chung
- `host-ingress-config.ts` — Cấu hình host gateway
- `infrastructure-gate.ts` — rào cản sẵn sàng (chặn khởi động ứng dụng cho đến khi các phụ thuộc khỏe mạnh)
- `phantom-endpoint-janitor.ts` — Dọn dẹp các phân giải đã chết
- `presets/` — các preset tích hợp sẵn (postgres, redis, minio, openresty, tor)
- `runtime/` — Hợp đồng runtime của provider
- `types.ts` — các kiểu công khai
:::

## Hai lớp khai báo {#two-layers-of-declaration}

| Lớp | Những gì bạn khai báo | Nơi khai báo |
| ----- | ---------------- | ----- |
| **Hệ sinh thái** | Những dịch vụ nào tồn tại cho toàn bộ dự án | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Ứng dụng** | Những gì ứng dụng cụ thể này cần | `config/default.json` → `omnitron: { ... }` |

Lớp hệ sinh thái nói "chúng tôi chạy Postgres ở cổng 5432 với các cơ sở dữ liệu
này"; lớp ứng dụng nói "tôi cần truy cập cơ sở dữ liệu `main`
với các biến môi trường này". Bộ phân giải kết nối hai lớp này
lại với nhau.

## Quyền sở hữu hạ tầng {#infrastructure-ownership}

Việc phát hiện phụ thuộc trả lời câu hỏi một ứng dụng cần gì. Nó không cấp cho mọi
node quyền cung cấp phụ thuộc đó hoặc chạy các migration của nó. Thuộc tính `infrastructureOwnership`
của một stack khai báo trách nhiệm đó:

| Chế độ | Trách nhiệm |
| --- | --- |
| `stack` (mặc định) | Stack hợp nhất các yêu cầu đã phát hiện với khai báo hạ tầng, cung cấp dịch vụ và sở hữu các migration của chúng |
| `controller` | Một phân bổ node cục bộ được tạo tự động khởi chạy ứng dụng bằng các thiết lập kết nối do controller cung cấp; `managedOrigin` của nó xác định dự án/stack nguồn |
| `external` | Stack khởi chạy ứng dụng dựa trên các dịch vụ hiện có được cấu hình tường minh; một nhà vận hành bên ngoài sở hữu việc cung cấp và migration |

Các phân bổ được tạo tự động bao gồm cả hai trường cùng nhau:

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

Controller vẫn chịu trách nhiệm cho hạ tầng của stack nguồn. Việc khởi động lại
phân bổ node của nó không được diễn giải lại các yêu cầu ứng dụng thành các container
`sample/deployed` mới, thay thế các endpoint cơ sở dữ liệu/Redis mặc định hoặc chạy lại
migration. Phân bổ được tạo giữ nguyên cấu hình ứng dụng đã phân giải
và ràng buộc nguồn tường minh của nó. Điều này chi phối các giai đoạn cung cấp và migration
của Omnitron; các hook khởi động do ứng dụng sở hữu vẫn tuân theo cấu hình riêng của
ứng dụng và phải tôn trọng cùng một chính sách quyền sở hữu.

Các chế độ không sở hữu chỉ áp dụng cho các phân bổ ứng dụng cục bộ, không áp dụng cho stack
từ xa/cụm của controller. Chúng từ chối khai báo hạ tầng cấp stack và
`serviceOverrides`, đồng thời bỏ qua các giá trị mặc định của hệ sinh thái thuộc về các stack khác;
hãy cung cấp các kết nối ứng dụng một cách tường minh. Một stack sở hữu
vẫn có thể sử dụng ghi đè bên ngoài theo từng dịch vụ khi chỉ một số phụ thuộc
là bên ngoài. Chẩn đoán quyền sở hữu phân biệt các trường hợp này với trường hợp
Docker daemon không khả dụng. Trạng thái sẵn sàng bên ngoài vẫn ở mức **không xác định** cho đến khi khả năng truy cập endpoint,
thông tin xác thực và lược đồ được xác minh bằng các kiểm tra phù hợp; việc bỏ qua bước cung cấp
không phải là bằng chứng cho thấy cơ sở dữ liệu đã sẵn sàng.

Việc làm mới quyền sở hữu có thể giải phóng các bộ giám sát trong tiến trình đã lỗi thời khi một stack trở thành
không sở hữu. Nó không dừng hoặc xóa container, thay đổi volume hay chạy migration.
Một phân bổ cũ có `managedOrigin` nhưng không có chế độ quyền sở hữu tường minh sẽ thất bại
theo hướng đóng (fail closed) cho đến khi được di chuyển. Một cấu hình được tạo cũ chưa gắn kết không thể được nhận diện
từ tên của nó; nó cần một ràng buộc nguồn đã được kiểm toán và runtime tương thích. Trình tạo
mới không sửa ngược các node đang chạy.

Việc dừng bảo trì với `--keep-infrastructure` cũng giữ lại một chính sách
bảo toàn bền vững. Quá trình khởi động bảo toàn đã được xem xét sẽ kiểm tra lại các tài nguyên
gốc hiện có mà không cung cấp hay chạy lại thiết lập và migration. Khởi động thông thường
và tự động khởi động không thể vượt qua chính sách đó. Hãy làm theo [đánh giá khởi động bảo toàn](./cli.md#restart-with-preserved-infrastructure)
khi tiếp tục bản phát hành được giữ lại; chỉ chọn đối soát được xem xét riêng
khi những thay đổi đó là có chủ đích.

## Trạng thái sẵn sàng bao gồm thiết lập dịch vụ bắt buộc {#readiness-includes-required-service-setup}

Một container đang chạy, một đầu dò sức khỏe gốc thành công, và thiết lập dịch vụ đã hoàn tất
là các sự kiện tách biệt nhau. Omnitron lưu giữ cả ba. Một preset có `postProvision` phải
hoàn thành thành công trước khi hạ tầng trở nên sẵn sàng. Việc tạo cơ sở dữ liệu PostgreSQL
cùng các extension bắt buộc, và việc tạo bucket MinIO với quyền truy cập ẩn danh
bị vô hiệu hóa, là các thiết lập bắt buộc. Thành công một phần không cho phép stack báo cáo
sẵn sàng; chẩn đoán sẽ xác định khai báo nào bị lỗi.

Sử dụng `omnitron infra status --stack <project>/<stack>` hoặc `omnitron stack status
<project> <stack>` để xem trạng thái thiết lập và lý do. Console hiển thị cùng bằng chứng đó
trong Containers và hạ tầng stack. Cột trạng thái sức khỏe Docker vẫn là kết quả
đầu dò gốc; nó có thể hiển thị `healthy` bên cạnh một thiết lập thất bại. `pending` nghĩa là thiết lập
chưa hoàn tất, `ready` xác nhận đã hoàn tất cho thế hệ container được quan sát,
và `failed` bao gồm lý do lỗi. Một quan sát thiết lập vắng mặt là **chưa được xác minh**;
một daemon cũ hơn hoặc danh sách chỉ có thông tin gốc không thể chứng minh thiết lập đã thành công. Khi
daemon cục bộ không khả dụng, lệnh `infra status` không có phạm vi sẽ gắn nhãn dữ liệu chỉ có thông tin gốc.

Khi không có `--stack`, danh mục kiểm kê bao phủ máy này. Với `--stack example/dev`,
controller phân giải dự án và stack công khai, sau đó chọn các container cục bộ
theo nhãn quyền sở hữu đã đăng ký của chúng. Đối với stack từ xa hoặc cụm, câu trả lời
đến từ các node của nó. Một node báo cáo không có dịch vụ nào được xác định tách biệt
với một node không báo cáo danh mục kiểm kê của nó. Phạm vi bao phủ theo node không đầy đủ sẽ trả về
mã thoát khác 0 và giữ lại các hàng từ các node có phản hồi. Nếu controller
không thể phân giải stack được yêu cầu, lệnh sẽ báo lỗi.

Thiết lập thất bại được thử lại với độ trễ tăng dần có giới hạn trong khi trạng thái sức khỏe gốc cho phép. Điều này
không khởi động lại một container vốn đang khỏe mạnh. Định danh container mới, thời gian
khởi động lại hoặc các khai báo thiết lập đã thay đổi sẽ làm mất hiệu lực xác nhận trước đó. Việc chuyển giao backend
bảo toàn các quan sát; việc thăm dò gốc không thể xóa một thiết lập đã thất bại. Một
backend cũ hơn không thực thi các chẩn đoán thiết lập mới này sau khi rollback.

Các hook preset tùy chỉnh phải có tính lũy đẳng (idempotent) và ném lỗi khi bất kỳ bước bắt buộc nào thất bại.
Các extension PostgreSQL phải tồn tại trong image đã chọn. Các lần thử lại thiết lập MinIO khôi phục
`anonymous=none` ngay cả đối với một bucket được tạo bởi cấu hình cũ hơn. Các lỗi thiết lập
sử dụng chẩn đoán của Titan và che giấu các thông tin xác thực dịch vụ đã biết trước khi giới hạn độ dài văn bản.
Một kết quả sẵn sàng hạ tầng không chứng thực cho các migration lược đồ ứng dụng,
dịch vụ bên ngoài hay sức khỏe ứng dụng đầu cuối; những thứ đó có các kiểm tra riêng.

Kiểm tra hồi quy gốc `node test/runtime/preset-readiness.mjs dist` (từ
`apps/omnitron` sau khi build) yêu cầu các image preset PostgreSQL và MinIO đã lưu trong bộ nhớ đệm.
Nó chỉ tạo các container riêng tư không có mạng hay cổng công khai, với CPU/bộ nhớ
có giới hạn và dữ liệu lưu trên bộ nhớ, và xóa chính xác các container đó sau khi chạy xong.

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

Hai dạng thức được hỗ trợ cho mỗi mục:

- **Viết tắt preset** — `{ preset: 'postgres', config?: {...} }`. Sổ đăng ký
  preset sẽ mở rộng thành một `IServiceRequirement` đầy đủ.
- **Yêu cầu đầy đủ** — đối tượng `IServiceRequirement` trực tiếp cho
  các dịch vụ tùy chỉnh.

### Các preset tích hợp sẵn {#built-in-presets}

| Preset | Loại | Cổng mặc định | Ghi chú |
| ------ | ---- | ------------- | ----- |
| `postgres` | database | `5432` | Có thể cấu hình extension, cơ sở dữ liệu, phiên bản |
| `redis` | cache | `6379` | Có thể cấu hình chính sách maxmemory |
| `minio` | storage | `9000` (API), `9001` (console) | Bucket, hạn mức, công khai/riêng tư |
| `openresty` | gateway | `8080` | Gắn kết `configDir`, Lua có thể tải lại nóng |
| `tor` | daemon | có thể cấu hình | Hỗ trợ dịch vụ ẩn |

Các preset được đánh phiên bản: việc nâng phiên bản omnitron có thể thay đổi
các giá trị mặc định của preset, nhưng mỗi dự án tự ghim cấu hình hệ sinh thái của riêng mình.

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

Vẫn hoạt động để tương thích ngược, nhưng ánh xạ thống nhất
`services: { ... }` là dạng chuẩn từ nay về sau.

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

Bộ phân giải hợp nhất cấu hình này với khai báo ở cấp hệ sinh thái
và tạo ra phần tiêm biến môi trường theo từng ứng dụng.

### Giá trị boolean viết tắt {#shorthand-booleans}

| Khai báo | Tác dụng |
| ----------- | ------ |
| `"database": true` | Tự động tạo một cơ sở dữ liệu cho ứng dụng này trong Postgres dùng chung; tiêm `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Gợi ý dialect (kiến trúc preset hỗ trợ các lựa chọn thay thế; hiện tại chỉ có `postgres` được tích hợp sẵn) |
| `"redis": true` | Tự động gán một chỉ mục DB Redis trong container Redis dùng chung; tiêm `REDIS_URL` |
| `"s3": true` | Bucket mặc định trên MinIO dùng chung (được dựng từ Dockerfile MinIO đi kèm trừ khi được ghim qua `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket được đặt tên kèm hạn mức |

`database.dedicated` và `redis.dedicated` tồn tại trên giao diện TypeScript để tương thích trong tương lai nhưng **không được đọc** bởi bộ phân giải — mọi ứng dụng trong một stack dùng chung một container PostgreSQL (các cơ sở dữ liệu riêng biệt) và một container Redis (các chỉ mục DB riêng biệt). Hãy sử dụng một stack riêng hoặc một máy chủ `serviceOverrides.external` tường minh khi một ứng dụng yêu cầu một máy chủ tách biệt.

### Hạ tầng tùy chỉnh {#custom-infrastructure}

Đối với các ứng dụng cần hạ tầng ngoài các preset, hãy khai báo một
`IServiceRequirement` đầy đủ dưới `infrastructure: { <name>: {...} }`.

## `IServiceRequirement` — dạng thức tổng quát {#iservicerequirement--the-universal-shape}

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

Các giá trị `env` hỗ trợ ba phần giữ chỗ mẫu:

| Mẫu | Phân giải thành |
| -------- | ----------- |
| `${host}` | Tên máy chủ / IP do trình cung cấp phân giải |
| `${port:<name>}` | Cổng đã phân giải cho cổng được đặt tên |
| `${secret:<name>}` | Giá trị bí mật đã giải mã tại thời điểm chạy |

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

Ứng dụng nhận được giá trị nguyên văn `SEARCH_URL=http://localhost:9200` và
`SEARCH_API_KEY=<decrypted value>` khi khởi động.

### Chế độ mạng {#network-modes}

`networkMode` cho phép một khai báo cung cấp theo cách khác nhau tùy từng
môi trường:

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

Đặt `networkMode` ở cấp stack hoặc qua biến môi trường; bộ
phân giải sẽ chọn biến thể khớp.

## Luồng cung cấp {#provisioning-flow}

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

**Rào cản hạ tầng** (`infrastructure-gate.ts`) chặn việc khởi động ứng dụng
cho đến khi mọi dịch vụ `critical: true` đều khỏe mạnh. Các dịch vụ không quan trọng
được xử lý theo nỗ lực tốt nhất.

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

Dạng `IServiceOverride`:

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — tắt việc cung cấp, trỏ tới một
  máy chủ hiện có.
- `docker: { ... }` — ghi đè cấu hình Docker.
- `bareMetal: { ... }` — ghi đè cấu hình bare-metal.
- `startupTimeout?: number` — ghi đè thời hạn sẵn sàng khởi động (ms).
- `disabled: true` — bỏ qua hoàn toàn dịch vụ này cho stack này.

Các ghi đè cũng có thể được giới hạn phạm vi theo ứng dụng bằng các khóa
`<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Nhà cung cấp Docker {#docker-provider}

Docker là mặc định cho các stack `dev` / `test`. Nhà cung cấp này thực hiện:

1. Pull image (nếu chưa có sẵn cục bộ).
2. Tạo mạng container nếu chưa tồn tại.
3. Khởi động container với các port / volume / env đã khai báo.
4. Poll healthcheck của Docker cho đến khi đạt trạng thái healthy (hoặc hết `startupTimeout`).
5. Báo cáo `ContainerState` cho bộ phân giải (resolver).

Vòng đời container được đối soát liên tục — nhà cung cấp định kỳ kiểm tra xem các service đã khai báo có khớp với các container đang chạy hay không. Các container bị lệch cấu hình sẽ được khởi động lại; các container mồ côi sẽ bị xóa.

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

Lưu ý rằng `volumes` là một **map** (`name → path | spec`), không phải mảng, và biến môi trường của container là `environment` (không phải `env`). Không có trường `privileged` hay `capabilities`.

### Giới hạn tài nguyên container {#container-resource-limits}

`docker.resources` áp dụng cho các service container và ứng dụng Docker thông qua cùng một bộ cấp phát:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Dung lượng bộ nhớ sử dụng đơn vị nhị phân của Docker. Giới hạn hoặc mức đặt trước (reservation) RAM dương phải đạt tối thiểu 6 MiB; mức đặt trước không được vượt quá giới hạn cứng khác 0. Mức đặt trước là mục tiêu mềm, không phải ngưỡng chặn cứng. Giá trị bộ nhớ hoặc CPU bằng 0 sẽ gỡ bỏ giới hạn đó; nó không cấu hình swap. Giá trị CPU phải hữu hạn, không âm và có thể biểu diễn chính xác bằng đơn vị nano CPU. Kích thước shared-memory bằng 0 sẽ chọn giá trị mặc định của Docker. `docker.shmSize` ở cấp cao nhất, khi được chỉ định, sẽ ghi đè `docker.resources.shmSize`.

Quá trình xác thực chạy trước khi tạo mạng, volume hoặc container. Sau khi tạo, Omnitron kiểm tra `HostConfig` thực tế của Docker, bao gồm các cấu hình ghi đè CPU-quota; chỉ riêng nhãn desired-spec không phải là bằng chứng cho thấy các giới hạn đang được thực thi. Quan sát tương tự cũng tham gia vào quá trình đối soát hạ tầng và tiếp quản bàn giao (handoff adoption).

**Các triển khai hiện có:** các phiên bản trước đây có thể lưu giữ các khai báo tài nguyên mà không truyền chúng cho Docker. Quá trình đối soát hiện tại báo cáo những container đó là cần tạo lại, bao gồm cả các service có trạng thái (stateful). Hãy kiểm tra kế hoạch, các named volume, image được ghim và các giới hạn thực tế trước khung thời gian bảo trì. Quá trình bàn giao backend phải từ chối hạ tầng không khớp thay vì âm thầm chấp nhận; việc thay thế container ID là điều bình thường khi cần tạo lại. Các named volume hiện có được tái sử dụng, nhưng việc thay thế container sẽ làm gián đoạn service.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Các named volume được tạo theo nhu cầu và tồn tại qua các lần khởi động lại container. Bind mount đọc trực tiếp nguyên văn từ đường dẫn trên máy chủ (host).

## Nhà cung cấp Bare-metal {#bare-metal-provider}

Đối với các stack `prod` (hoặc bất kỳ nơi nào bạn không muốn dùng Docker), hãy khai báo các gợi ý cấp phát (provisioning hints) bare-metal. Chúng cho Omnitron biết cách cài đặt / định vị / xác thực service trên máy chủ đích:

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

Đối với một máy chủ bên ngoài mà bạn không quản lý, nên ưu tiên dùng `serviceOverride` của stack với `external: { host, ports }` (xem bên dưới) — tùy chọn đó sẽ tắt việc cấp phát và chỉ thiết lập kết nối.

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

Không có tầng service-discovery nào ở đây (không có provider `consul` / `k8s`) — cấu hình bare-metal mô tả quá trình cài đặt + bố cục trên đĩa. Các endpoint bên ngoài đang hoạt động được kết nối thông qua `serviceOverrides.external`.

### Theo dõi các gói trên máy chủ {#tracking-host-packages}

Khai báo các phụ thuộc trên máy chủ bên dưới biến thể bare-metal sử dụng chúng. Ví dụ, một service sử dụng proxy Tor hệ thống có thể theo dõi bản phát hành ổn định cho bản phân phối của máy chủ.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Repository HTTPS tùy chọn sẽ chọn kênh nhị phân `<VERSION_CODENAME>/main` của nó. Hãy cấu hình nó trên node với khóa `Signed-By` có phạm vi giới hạn. Nếu không có repository, chính sách APT của máy chủ sẽ chọn gói ứng viên. Một phụ thuộc systemd như `Requires=tor@default.service` giúp sắp xếp thứ tự các service và không mang ràng buộc phiên bản gói.

`omnitron infra inspect <project>/<stack>` đọc các chỉ mục cục bộ và báo cáo phiên bản đã cài đặt, phiên bản ứng viên, các gói bị giữ (holds) và sự không khớp nguồn. Quản trị viên có thể xem cùng bằng chứng đó tại **Stacks → Diagnose → Inspect hosts** trong Console. Quá trình cấp phát stack làm mới danh sách gói trong một thư mục trạng thái APT riêng tư không đặc quyền `0700` trước khi phân giải phiên bản. Bản xem trước liệt kê mọi phụ thuộc bắc cầu mới. Quá trình cấp phát kiểm tra lại lựa chọn và từ chối việc gỡ bỏ, hạ cấp, thay đổi các gói đã cài đặt khác hoặc thay đổi tập phụ thuộc. Các script bảo trì gói có thể khởi động lại service, vì vậy hãy rà soát bản nâng cấp trực tiếp trong khung thời gian bảo trì. Kiểm tra gói chạy khi inspect và cấp phát. Hãy cấu hình bảo trì bản vá theo lịch trình trên máy chủ khi bạn cần cập nhật giữa các lần triển khai.

Đối với các service bare-metal được phân phối dưới dạng archive đã xác minh thay vì gói của bản phân phối, hãy khai báo `binaryRelease` (`name`, `version`, `executables`, và `archives[arch]` theo từng kiến trúc với `url`, `sha256` cùng `directory` tùy chọn). Quá trình cấp phát xác minh digest của archive và giải nén các tệp thực thi vào `/opt/omnitron/binaries/<name>/<version>` bằng trình xác minh Python 3.9+ của máy chủ.

Preset Docker `tor` có vòng đời gói riêng biệt. Entrypoint Alpine 3.24 của nó phân giải Tor từ nhánh stable khi khởi động, kể cả khi container đã có sẵn gói được cài đặt. Các tiến trình đang chạy vẫn giữ nguyên tệp nhị phân hiện tại cho đến khi được khởi động lại. Hãy kiểm tra proxy hệ thống và onion gateway một cách độc lập.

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

Trạng thái sức khỏe (`health`) chỉ là kết quả probe hiện tại của Docker trong khi container đang `running`. Một container đã dừng, tạm dừng hoặc đang khởi động lại sẽ báo cáo trạng thái vòng đời của nó và `health: none`; probe đã lưu của Docker từ lần chạy trước không được tái sử dụng làm phán quyết hiện tại. `startedAt` và `healthCheck` (`{ completedAt, exitCode }`) chỉ được điền trên `IStackInfraStatus['services'][name]` khi container đang `running`, `exitCode` là một số nguyên an toàn, và phép so sánh ở độ chính xác nano giây xác nhận `completedAt >= startedAt` — các probe từ vòng đời container trước đó sẽ bị loại bỏ ngay cả khi xảy ra trong cùng một mili giây. `healthCheck` là siêu dữ liệu chẩn đoán cho native probe hoàn tất gần nhất (khác với trạng thái tổng hợp `health`, và có thể lặp lại qua các lần poll khi chưa có probe mới hơn hoàn tất). Quy trình tiếp nhận bảo toàn (preservation admission) và `doctor` (`infra.health-probe`) bắt buộc phải có các native probe mới: chuỗi `healthy` tổng hợp của Docker không còn đủ nếu probe hoàn tất mới nhất cho `(containerId, startedAt)` hiện tại bị thiếu, quá hạn (cũ hơn 60 giây theo mặc định hoặc `interval + timeout`) hoặc thất bại (`exitCode !== 0` hoặc `failingStreak > 0`); kiểm tra trước khi bảo toàn (preservation preflight) sẽ chặn với mã `probe-unverified`. Lỗi thoát, OOM kill và nguyên nhân của chúng vẫn khả dụng trong `error`. Cùng một dữ liệu đọc này cung cấp thông tin cho CLI, Console (**Not ready**) và topology.

Sau khi Docker daemon cục bộ khởi động lại, các container `always`/`unless-stopped` được giữ lại mà đã thoát với mã `255` sẽ được tự động khôi phục khi một container anh em (sibling) khởi động lại trong vòng hai phút, và một checkout gateway được tải lại sẽ xác minh các cây được mount và các byte Lua của nó đối với các worker thay thế (hãy dùng `omnitron stack revalidate --checkout-restart` hoặc `xec update revalidate` để làm cầu nối cho các backend cũ hơn).

## Vòng lặp đối soát {#reconcile-loop}

Một tiến trình đối soát định kỳ chạy bên trong daemon:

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

Tiến trình đối soát chạy mỗi 30 giây, cộng thêm khi được gọi theo yêu cầu (`omnitron infra up` /
`infra down`).

### Áp dụng các khai báo đã thay đổi {#applying-changed-declarations}

Sau khi đọc lại cấu hình của một dự án, việc khởi động stack đang dừng hoặc gặp lỗi sẽ
phân giải lại khai báo hạ tầng hiện tại. Trình quản lý cục bộ và node tiếp nhận sẽ áp dụng
kế hoạch này thông qua cùng một luồng cấp phát. Một observer hiện có sẽ được tái sử dụng;
khai báo đầu tiên của nó không phải là bộ nhớ đệm vĩnh viễn. Việc khởi động một stack đang
chạy vẫn giữ tính bất biến (idempotent) và không triển khai các thay đổi cấu hình.

Một image, biến môi trường, mount, lệnh hoặc health check gốc bị thay đổi sẽ đi qua
quy trình đối soát đặc tả thông thường. Chỉ những container bị ảnh hưởng mới được tạo lại;
các service không thay đổi vẫn giữ nguyên danh tính gốc của chúng. Các named volume được giữ
nguyên tại chỗ. Việc thay đổi thiết lập cơ sở dữ liệu hoặc bucket sẽ làm mất hiệu lực kết
quả sẵn sàng trước đó ngay cả khi đặc tả container không đổi, và bước thiết lập bắt buộc
phải thành công trở lại. Việc thay thế container có thể làm gián đoạn service bị ảnh hưởng:
hãy lập kế hoạch cho sự gián đoạn đó và xác minh tính tương thích dữ liệu/schema trước khi
áp dụng khai báo đã thay đổi.

Ứng viên hoàn chỉnh được phân giải xong trước khi thay thế định nghĩa trước đó.
Các lượt quét health trước đó, quá trình đối soát gốc và dọn dẹp endpoint sẽ xả hết trước.
Các thao tác cấp phát, dừng, làm mới quyền sở hữu hoặc bàn giao backend đồng thời không thể
âm thầm xác nhận một thao tác xung đột trên cùng một stack. Một lần thử lại thất bại vẫn giữ
lại observer và trạng thái mong muốn đã chấp nhận để phục vụ chẩn đoán và thử lại. Kết quả
phân giải không hợp lệ sẽ giữ nguyên định nghĩa trước đó.

Việc xóa một khai báo sẽ giải phóng observer của nó; thao tác này **không** xóa container
đó hay dữ liệu của nó. Việc gỡ bỏ tường minh vẫn yêu cầu đi qua luồng dừng đã rà soát thông
thường đối với các tài nguyên thuộc sở hữu của stack. Việc làm mới quyền sở hữu chỉ phục vụ
giám sát cũng được tách riêng: nó không thể thay đổi đặc tả của một container được giữ lại.

Chạy `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
từ `apps/omnitron` sau khi build để kiểm thử việc tái cấu hình gốc, thử lại bất biến
và dừng/khởi động đã rà soát với một volume sentinel được giữ lại. Fixture này sử dụng
hai container cô lập từ `alpine:3.24` đã cache, không mở port nào, và chỉ xóa các
container cũng như volume tạm của riêng nó sau khi xác minh.

### Container bạn đã dừng tự khởi động lại {#a-container-you-stopped-comes-back}

Đây là nhánh mà người vận hành thường gặp đầu tiên và rất dễ nhầm lẫn với hiện tượng khác.
**Một service đã khai báo nhưng không chạy sẽ được khởi động lại trong vòng một nhịp (tick)** —
tối đa 30 giây sau khi bạn dừng nó, lệnh `docker stop` trông như bị hoàn tác. Daemon sẽ ghi
log `Service not running — auto-restarting`.

Điều này rất đáng lưu ý trước khi bạn thử tái hiện sự cố gián đoạn trên hạ tầng:
`docker stop sample-dev-redis` chỉ có tác dụng cho đến nhịp đối soát tiếp theo, chứ không giữ
service ở trạng thái dừng. Giá trị `RestartCount` của chính container vẫn là `0` — không phải
Docker làm — trong khi `StartedAt` thay đổi, đó là cách bạn phân biệt hành vi này với chính
sách restart của Docker. Để giữ một service ở trạng thái dừng, hãy dừng nó thông qua
`omnitron infra down` (đây là ý định được khai báo, không phải sự sai lệch để trình đối
soát tự sửa), hoặc chạy một container dùng một lần không do daemon quản lý.

### Khi nào trình đối soát ngừng thử lại {#when-it-stops-trying}

Một lần khởi động lại thất bại sẽ bước vào chế độ lùi thời gian theo cấp số nhân: 30 giây,
tăng gấp đôi cho đến mức trần 15 phút. Việc khôi phục một container đang chạy nhưng **unhealthy**
sử dụng cùng khoảng trễ này và đếm mọi lần thử tạo lại, bao gồm cả lần tạo thành công nhưng
container mới chưa đạt trạng thái khỏe mạnh. Trạng thái `starting`, tình trạng sức khỏe không
xác định và lệnh tạo thành công đều chưa được tính là đã khôi phục. Một container đang chạy được
ghi nhận là `healthy` (hoặc không khai báo probe gốc), và không có thiết lập bắt buộc nào bị lỗi,
sẽ xóa bỏ khoảng trễ này. Trạng thái backoff vẫn hiển thị trong log chẩn đoán của daemon.

Quá trình khôi phục trạng thái unhealthy yêu cầu tất cả các điều kiện sau:

- Các lượt probe Docker khác nhau đã hoàn tất và thất bại cho cùng một container ID đầy đủ và
  cùng giá trị `StartedAt`; việc đọc lại một kết quả đã cache không được tính là một lần thất
  bại khác.
- Ít nhất 60 giây kể từ lần ghi nhận hợp lệ đầu tiên của phiên bản unhealthy đó, kèm theo một
  lần thất bại mới tại hoặc sau mốc thời gian này.
- Lượt probe gần nhất không cũ hơn 60 giây, không có mốc thời gian ở tương lai hoặc trước thời
  điểm container hiện tại khởi động. Bằng chứng gốc bị thiếu hoặc không hợp lệ sẽ giữ nguyên
  container tại chỗ và ghi log lý do quá trình khôi phục đang chờ.
- Khoảng trễ thử lại đã hết hạn và có một lần kiểm tra gốc mới ngay trước khi gỡ bỏ. Một
  container đã phục hồi, đã khởi động lại hoặc đã được thay thế sẽ hủy quyết định đó.

Trạng thái `restarting` của chính Docker được giao cho chính sách restart gốc của Docker xử lý.
Cơ chế tự động khôi phục sức khỏe và quy trình cấp phát thông thường sử dụng cùng một khóa thay
đổi theo từng container, và cả hai đều xả hết trước khi quyền sở hữu giám sát được bàn giao.
Chỉ đúng ID gốc khớp với các nhãn cấp phát của Omnitron mới có thể bị gỡ bỏ. Đầu ra của lệnh
probe bị loại khỏi `healthCheck`; metadata chỉ chứa thời gian hoàn tất và mã thoát, nên đầu ra
lệnh không thể bị rò rỉ qua trường chẩn đoán này.

Việc bàn giao backend vẫn giữ lại bằng chứng lỗi gốc và các khoảng trễ thử lại. Việc nhập
một snapshot cũ hơn sẽ bắt đầu một cửa sổ xác nhận mới: số lần thăm dò lịch sử không thể chứng
minh các lỗi tách biệt. Việc rollback về một backend cũ hơn sẽ khôi phục chính sách khôi phục
của phiên bản đó; nó không giữ lại các đảm bảo an toàn mới hơn.

Để xác minh dấu thời gian probe thực tế của Docker và thời gian gia hạn đã trôi qua, hãy chạy
`node test/runtime/native-health-recovery.mjs dist` từ `apps/omnitron` sau khi build. Bài kiểm
thử này dùng image `alpine:3.24` đã cache trong một container dùng một lần với 0.25 CPU, 32 MiB
bộ nhớ, không có mạng, port hay volume. Nó quan sát lỗi thực tế và quá trình khôi phục trong ít
nhất 60 giây, sau đó chỉ xóa container của chính nó.

## Trình dọn dẹp endpoint ma {#phantom-endpoint-janitor}

Các ứng dụng bị sập hoặc bị gỡ bỏ sẽ để lại các biến môi trường tiêm nhiễm cũ
trong state store. Trình dọn dẹp endpoint ma sẽ quét dọn chúng:

- Các endpoint chỉ được tham chiếu bởi các ứng dụng đã bị gỡ bỏ → được đánh dấu là phantom.
- Các phantom endpoint cũ hơn khoảng thời gian lưu giữ sẽ bị xóa
  khỏi state store.
- Các Docker container bên dưới không bị xóa trừ khi được yêu cầu tường minh
  (người vận hành có thể muốn giữ lại dữ liệu).

## Secrets trong hạ tầng {#secrets-in-infrastructure}

Được khai báo qua `secrets` cho từng service:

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

Chuỗi đứng trước dấu `:` là tên logic được dùng trong template;
`{ secret: 'X' }` tham chiếu đến một khóa trong kho lưu trữ secret đã mã hóa
của daemon (`omnitron secret set X ...`). Các secret được phân giải
**tại thời điểm tiêm (injection time)** — không bao giờ được ghi xuống đĩa.

## Health check cho từng service {#health-checks-per-service}

Một health check là một cặp `{ type, target }` phân biệt đơn lẻ,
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
    auth?: { type?: 'digest' | 'basic'; user: string; password: string } | { type: 'cookie'; file: string };
    report?: string[];               // fields surfaced by `omnitron infra inspect`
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
và node RPC). Cổng hạ tầng (infrastructure gate) sử dụng các probe này để quyết định khi nào
mở cổng khởi động cho các ứng dụng phụ thuộc.

### Probe JSON-RPC có giới hạn và tài khoản probe riêng tư {#bounded-jsonrpc-probes}

Các health check JSON-RPC giữ nguyên lệnh `CMD-SHELL` và
`containerSpecHash` hiện có trừ khi bạn chọn bật `boundedProbe: true` (một
`docker.healthCheck` tường minh luôn được ưu tiên cao nhất). Việc bật/tắt `boundedProbe`
sẽ làm thay đổi health check bất biến của Docker và yêu cầu thay thế container đã rà soát
theo cả hai chiều (`--infrastructure preserve` sẽ từ chối nếu đặc tả không khớp):

- **Phân bổ timeout & các cờ `curl` an toàn:** Yêu cầu `timeout` của Docker bên ngoài `>= 2ms`
  (mặc định `'10s'`). Omnitron phân bổ tổng thời gian truyền tải ở mức 80% timeout của Docker
  và timeout kết nối ở mức một nửa con số đó, tối đa `2s` (tối thiểu `1ms`; ví dụ: `10s`
  → `2s` kết nối, `8s` `--max-time`) và chạy `curl -q -sf --globoff --noproxy '*'`
  (vô hiệu hóa `.curlrc`, proxy và URL globbing). Nếu không có `requireResult`, nó
  thay thế shell bên ngoài bằng `exec curl ... --output /dev/null`.
- **Xác thực JSON-RPC 2.0 nghiêm ngặt (`requireResult: true`):** Yêu cầu
  `boundedProbe: true`, `curl` 8.4+ và `jq` bên trong container. Giới hạn kích thước
  phản hồi ở `--max-filesize 65536` (64 KiB) và xác minh curl thoát với mã `0`, HTTP `200`,
  cùng một đối tượng JSON-RPC 2.0 duy nhất (`jsonrpc == "2.0"`, `id == "health"`, không có
  trường `error`, `has("result")`, `.result != null` — `false` và `0` là hợp lệ —
  và các số hữu hạn). Thiếu `jq` sẽ làm probe thất bại; phần thân phản hồi và lỗi phân tích
  cú pháp bị loại bỏ để đầu ra probe không thể rò rỉ.
- **Thông tin xác thực probe cấp phát từ Vault (`probeNetrcFile` / `probeNetrcAuth`):**
  Cấp phát hoặc xoay vòng thông tin xác thực bằng
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  lệnh này ghi tệp `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (quyền `0600` trong
  thư mục `0700`). Hãy mount **thư mục cha** ở chế độ chỉ đọc (`readonly: true`,
  không bao giờ bind trực tiếp tệp vì sẽ ghim inode cũ qua các lần xoay vòng nguyên tử) trong
  `docker.volumes`, sau đó đặt `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true`, và bỏ trống `auth`
  nội tuyến. Các daemon xác thực bằng cookie yêu cầu một `command` hoặc `docker.healthCheck` tùy chỉnh.

## Tích hợp API gateway {#api-gateway-integration}

Khi `gateway` được cấu hình (preset hoặc tùy chỉnh), Omnitron
tạo ra một cấu hình OpenResty từ `configDir` của bạn cùng
các bản đồ upstream được tự động sinh (kết xuất bởi `gateway-render.ts` và
`presets/gateway-openresty.ts`).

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

Điều này có nghĩa là tiến trình ứng dụng của bạn có thể đổi port mà cấu hình nginx
do người vận hành viết vẫn không thay đổi — bản đồ upstream được sinh tự động
luôn trỏ tới vị trí hiện tại. Đặt `GATEWAY_UPSTREAM_TRANSPORT=unix`
khi định tuyến tới các Unix domain socket cục bộ; Omnitron chỉ mở các quy tắc
tường lửa TCP có điều kiện trên host khi các upstream TCP yêu cầu.

## Ingress công khai do host sở hữu {#host-owned-public-ingress}

Đối với các máy chủ Linux production đa người thuê (multi-tenant), `OmnitronInfra` sở hữu một container OpenResty công khai độc lập với các stack ứng dụng và các lần khởi động lại daemon. Container này mang các nhãn `omnitron.host-ingress.*` chuyên dụng và chủ đích bỏ qua `omnitron.managed` cũng như các nhãn project và stack để việc tháo dỡ stack hay lệnh `infra down` thông thường không bao giờ chọn nhầm nó. Trạng thái và các bản snapshot chứng chỉ bất biến riêng tư nằm trong `~/.omnitron/host-ingress` (hãy sao lưu với quyền truy cập hạn chế); quá trình xuất bản sử dụng `--pull never` đối với một image được ghim bằng digest `@sha256:...`, khóa `flock` của Linux và các giới hạn container có ràng buộc (`1` worker, `1` CPU, `256 MiB` RAM, `64` PID, `64 MiB` tmpfs).

Cấu hình host một lần duy nhất (các thiết lập là bất biến sau khi cấu hình; listener điều khiển chỉ bind vào `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` chỉ định `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot`, và `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` hoặc `{ "mode": "direct", "trustedCidrs": [] }`). Các HTTP host không xác định và TLS SNI không xác định sẽ bị từ chối.

Các ứng dụng xuất bản route thông qua các generation kiểu compare-and-swap được định khóa theo bộ sở hữu đầy đủ `(project, stack, app)` (`expectedGeneration: null` chỉ dùng ở lần xuất bản đầu tiên; các upstream bị giới hạn ở địa chỉ literal `127.0.0.1` hoặc `::1`; `maxBodyBytes` mặc định là `16 MiB` với giới hạn `1–128 MiB`):

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron --json infra ingress status` | Trạng thái chỉ đọc: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Kiểm tra tiếp nhận chỉ đọc (quyền sở hữu, các cổng đã đặt trước, schema, khớp SAN/khóa chứng chỉ; báo cáo `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Staging bất biến + chạy `nginx -t` thực tế mà không làm thay đổi `current` (`nativeConfigValidated: true`, trả về `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Xuất bản symlink nguyên tử + xác nhận generation qua loopback (hỗ trợ `preparedOwnerRevision` và `takeover` kế thừa ban đầu) |
| `omnitron --json infra ingress remove <manifest>` | Gỡ bỏ một chủ sở hữu `(project, stack, app)` trong khi giữ nguyên các tenant khác |
| `omnitron --json infra ingress restore <manifest>` | Khôi phục một chủ sở hữu về `fromGeneration` được bảo vệ bởi `expectedGeneration` + `expectedOwnerRevision` mà không ảnh hưởng đến các tenant khác |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Hoàn tác quá trình bàn giao origin kế thừa sequence-1 ban đầu trước khi có bất kỳ tenant thứ hai nào tham gia |
| `omnitron --json infra ingress recover` | Hoàn tất hoặc hoàn tác một journal xuất bản hoặc takeover bị gián đoạn sau sự cố |

Để đưa một tenant vào chế độ bảo trì trong khi triển khai mà không làm gián đoạn các tenant khác, hãy giữ nguyên tên miền, TLS và `reservedPorts` của tenant đó và thay thế các location của nó bằng `[{ "path": "/", "deny": 503 }]` (trả về `503`, `Retry-After: 60`, `Cache-Control: no-store`). Đối với lần chuyển đổi ban đầu từ một origin chạy host-network do ứng dụng sở hữu, hãy cung cấp descriptor `takeover` (`containerId`, `containerName`, `expectedLabels`, và bản probe `certificateSha256` leaf DER đã ghim) trong lần `validate`/`apply` đầu tiên; `stack start --infrastructure preserve --dry-run` theo dõi tiền nhiệm đã xác minh dưới mục `retainedIngress`. Lệnh `stack stop` đầy đủ giờ đây có thể hoàn tất việc gỡ bỏ project gốc sau khi các route của nó đã được rút lại, xác minh generation đang phục vụ sau đó, host proxy đang hoạt động và danh tính tiền nhiệm đã nghỉ hưu đồng thời chặn việc tự động tạo lại trong quá trình dừng chưa hoàn tất. Xem [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-INGRESS.md).

## Các thư mục gốc lưu trữ và đặt trước theo lô {#storage-roots-and-batch-reservations}

Các tác vụ chạy dài làm tăng kích thước volume cục bộ hoặc kho lưu trữ đối tượng MinIO có thể điều phối dung lượng thông qua cơ chế đặt trước SQLite do controller sở hữu thay vì tranh giành dung lượng đĩa trống. Lưu danh tính hệ thống tệp cục bộ theo instance (`device` + `inode`) cho VM image, bộ nhớ nền (backing storage) và các thư mục tạm (scratch) bằng lệnh `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` (các giá trị ban đầu có thể được khởi tạo thông qua `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` và `OMNITRON_STORAGE_SCRATCH_ROOT`, được lưu bền vững trong `SavedDaemonConfig.storageRoots` và không bao giờ lộ ra trong các thiết lập daemon qua RPC). Trên một master daemon được quản lý có cấu hình các thư mục gốc lưu trữ ảo, chính các thư mục gốc này cũng kích hoạt cơ chế [bảo vệ dự trữ metric của controller](./observability.md#metric-persistence-and-confirmation).

Hai subpath công khai cung cấp các helper dùng chung cho việc kiểm soát tiếp nhận và ngân sách dung lượng:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`, `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError`, cùng các kiểu `StorageDeclineOptions`, `StorageRecoveryOptions`, `StorageJobKey`, `StorageRecovery`) — đặt trước mức tăng trưởng đỉnh trên các thiết bị dùng chung, giới hạn theo từng điểm gắn kết (mount) và các thư mục gốc VM/backing/scratch (tính cả mức tăng `2x` trên `minio-data`), gửi từng lô (batch) dựa trên một quan sát mới (`OmnitronInfra.observeStorage`, `reserveStorage`, `submitStorage`, `settleStorage`), và duy trì các ticket đang chờ xử lý xuyên suốt các lần khởi động lại controller. Truyền `observedSettlement: true` trên `StorageBatch` để yêu cầu sự bằng nhau chính xác của ticket trên `submitStorage`/`settleStorage` và một quan sát mới sau khi ghi (`settleStorage({ ticket, outcome, snapshot })`) khớp với chủ sở hữu và topology hiện tại trước khi giải phóng dung lượng (nếu một controller cũ bỏ qua `observedSettlement: true` trên lease được trả về, `runStorageBatch` sẽ hủy phần đặt trước chưa gửi và trả về `{ state: 'reconcile', batch }` thay vì rơi về thao tác ghi không được bảo vệ). Các lô có phiên bản (versioned batch) gửi `jobVersion` 64 ký tự hex và `withdrawalDigest` trên `reserveStorage` (yêu cầu `snapshot.readyDecline === true` khi `withdrawalDigest` được thiết lập) và xác minh `outstandingVersionDigest`, `withdrawalDigest`, cùng `outstandingTopology` thông qua `storageStatus` sau cả `reserveStorage` và `submitStorage` trước khi nhận/thực thi hoặc tất toán. Trước khi chuẩn bị khởi động lại runtime, giữ trạng thái khôi phục (rollback hold), hoặc bàn giao backend, `OmnitronDaemon` gọi `StorageAdmission.assertDrained()` và từ chối bàn giao trong khi vẫn còn bất kỳ phần giữ dung lượng nào chưa được tất toán. Sau khi bị mất phản hồi, hãy đối soát thông qua `OmnitronInfra.storageStatus` trước khi tất toán hoặc gửi lại.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`, `minioHeadroom`, `storageMargin`) — tính toán mức dự trữ cho từng hệ thống tệp (1/64 dung lượng được giới hạn trong khoảng 1–8 GiB) và khoảng trống ghi cho MinIO (mức sàn 1% cộng thêm 1 GiB cho các part chưa rõ kích thước hoặc `2x` cho các part đã biết kích thước). Tính năng **Containers → Check space** trên Console và lệnh `omnitron doctor --volumes-only` đều đọc các ngưỡng dự phòng này.

### Tác vụ lưu trữ tin cậy và journal cục bộ có giới hạn {#trusted-storage-jobs}

Đối với các bộ lập lịch tin cậy cần sống sót qua sự cố worker mà không thực thi trùng lặp hoặc giải phóng dung lượng đã đặt trước quá sớm, hãy kết hợp `openStorageJournal` với `bindStorageJob` (xem [storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/docs/storage-jobs.md)):

- **Ghim chính sách (`StorageJobPolicy`)**: ghim `project`, `stack`, `job`, `expectedOwner`, tối đa `32` đích `(service, role)` duy nhất (`role` thuộc `'postgres-data' | 'postgres-wal' | 'minio-data'`, `containerId` 64 ký tự hex, `startedAt`, `mount` tuyệt đối, `maxBytes` dương), và tùy chọn `maxScratchBytes`. Bất kỳ ghim `'postgres-data'` nào cũng yêu cầu một ghim `'postgres-wal'` tương ứng cho cùng `service` (và ngược lại).
- **Bất biến runtime và hệ thống tệp (`openStorageJournal`)**: nạp `node:sqlite` theo kiểu lazy và yêu cầu **POSIX + `node:sqlite` có `enableDefensive` và `StatementSync.prototype.iterate`** (phiên bản nền đã kiểm thử: **Node.js 24.13.0**). Đường dẫn journal phải là đường dẫn chính tắc không chứa symlink nằm bên trong thư mục `0700` thuộc sở hữu của `process.getuid()`, với tệp liên kết đơn có quyền `0600` (khuyến nghị `umask 077`) và một `integrityKey` 32 byte ổn định được lưu bên ngoài SQLite (được xóa về 0 khi gọi `close()`). Truyền `create: true` **một lần** trong quá trình cấp phát và bỏ qua nó ở các lần khởi động thông thường. Tất cả siêu dữ liệu và bản ghi theo slot đều được đệm độ dài cố định và niêm phong bằng HMAC-SHA256 để các cập nhật kết thúc không bao giờ làm phình cơ sở dữ liệu khi đạt giới hạn và không có ID nghiệp vụ, chủ sở hữu, điểm gắn kết hay mã băm dạng văn bản thuần nào xuất hiện trên đĩa.
- **Dung lượng có giới hạn (`StorageJournalFullError`)**: `maxEntries` mặc định là `1024` ID trong suốt vòng đời (bao gồm cả các mục đã tất toán và đã khôi phục). `store.capacity()` báo cáo `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }` — tại `maxEntries = 1024`, `maxDatabaseBytes` là `8.25 MiB` (`(maxEntries + 32) * 8192`), `settlementReserveBytes` là `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`), và `quotaBytes` là `25.75 MiB`. Việc dùng hết ngân sách ID hoặc hạn mức hệ thống tệp sẽ ném ra `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`, `reason: 'limit' | 'storage'`).
- **Thực thi, rút lui và khôi phục có rào chắn (fenced recovery)**: chỉ gọi `store.approve(approval)` cho một thao tác được ủy quyền chưa từng thấy trước đó, lưu bền vững `StorageJobKey` trả về, và chạy `jobs.run(key.id)`. `run(id)` sử dụng `observedSettlement: true`, xác minh chủ sở hữu hiện tại, phiên bản tác vụ đã lưu bền vững, bằng chứng rút lui và topology lưu trữ trước khi thực thi, đồng thời trả về `{ state: 'reconcile', batch }` khi có bất kỳ kết quả không chắc chắn nào. Sau khi khởi động lại, hãy mở lại journal mà không truyền `create: true`, xác minh `store.matchesApproval(reconstructed, savedKey)`, và gọi `jobs.reconcile(savedKey.id)` — `reconcile` không bao giờ đặt trước, gửi hay thực thi công việc mới và không bao giờ gọi `approve()`.
  - **`store.declineReady(options: StorageDeclineOptions)`**: chuyển đổi nguyên tử một mục `'ready'` chưa được nhận sang trạng thái `'withdrawn'` (`StorageJobEntry['state']`), gửi `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })`, và chỉ trả về `true` sau khi xác nhận controller đã ghi nhận `declined` tại `revision + 1` mà không có biên nhận ứng dụng nào (`StorageJobJournal.withdrawalDigest?` cung cấp digest bằng chứng). Nếu thiếu xác nhận, nghĩa vụ vẫn tiếp tục được giữ mở.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**: tất toán khẩn cấp một lần duy nhất cho một tác vụ có phiên bản đã được chứng minh là đã cam kết, đã hết hạn và đã gửi sau khi mất chủ sở hữu ngoài ý muốn dưới một quyền thực thi `successor` mới hơn hoàn toàn (epoch cao hơn và root policy digest giống hệt nhau). Yêu cầu `readFence(key)` trả về một `StorageRecovery` (`outcome: 'committed'`, `successor`, `fenceDigest` 64 ký tự hex), hai quan sát mới sau khi ticket hết hạn dưới `successor`, topology lưu trữ không thay đổi, và ghi lại một ngưỡng sàn `minimumEpoch` bền vững trong sổ cái.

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

Khi chuyển đổi một stack ra khỏi hạ tầng kế thừa do host sở hữu (`postgres`, `minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`) chạy qua Unix socket cục bộ như một giao thức giám hộ (custodian) tường minh sử dụng cơ chế niêm phong song phương Ed25519 + X25519 ECDH-ES/A256GCM:

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron retained-bindings identity` | In ra danh tính khóa công khai của custodian phục vụ niêm phong song phương |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Phê duyệt một ticket ràng buộc kế thừa đã được rà soát khớp với digest khai báo chính xác của nó |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Niêm phong hoặc áp dụng một capsule ràng buộc đã được phê duyệt ra một tệp đầu ra mới |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Thu hồi một ticket ràng buộc đã được phê duyệt trước đó |

## Giao diện CLI {#cli-surface}

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron infra up` | Cấp phát toàn bộ hạ tầng |
| `omnitron infra down` | Dừng và xóa các container độc lập thuộc quyền sở hữu theo Docker ID được quan sát. Các volume của chúng được giữ lại. Cờ `--volumes` cũ sẽ trả về lỗi. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Danh sách tài nguyên trên máy chủ cục bộ hoặc các container và thiết lập được quan sát của stack đã chọn |
| `omnitron infra logs [service] [-f] [-n N]` | Theo dõi log của container |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Mở shell PostgreSQL của stack cục bộ hoặc chạy câu lệnh SQL một lần. Lệnh trả về mã thoát của client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Mở shell Redis của stack cục bộ hoặc thực thi một lệnh Redis trong cơ sở dữ liệu đã chọn. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Xem xét, thực thi hoặc kiểm tra các migration cho một stack đã đăng ký (bao gồm các migration của bản phát hành cục bộ đã chuẩn bị sẵn với `--release --ledger`) hoặc chạy các script migration độc lập của workspace theo thứ tự phụ thuộc. Xem [Migration cơ sở dữ liệu](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Tạo lại các container độc lập thuộc quyền sở hữu và tái sử dụng các volume hiện có của chúng. |

Khi nhiều stack có cùng một dịch vụ trên một máy chủ, hãy chọn tường minh stack sở hữu. CLI sẽ đối chiếu nhãn project và stack rồi mở container được kiểm tra theo ID. Nếu thiếu cơ sở dữ liệu ứng dụng theo phạm vi, lệnh sẽ kết thúc với lỗi. Đối với stack từ xa, hãy mở terminal trên node của nó và chạy lệnh tại đó.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Tài liệu tham chiếu đầy đủ: [CLI / Hạ tầng](./cli.md#infrastructure).

## Các lỗi thường gặp {#failure-modes}

| Triệu chứng | Nguyên nhân | Cách khắc phục |
| ----------- | ----------- | -------------- |
| Ứng dụng bị kẹt ở trạng thái "waiting for infrastructure" | Dịch vụ thiết yếu không đạt kiểm tra sức khỏe hoặc bị quá thời gian chờ | Chạy `omnitron infra status` để kiểm tra; tăng giá trị `startupTimeout` |
| `omnitron infra up` báo xung đột cổng | Hai stack tranh chấp cùng một cổng | Sử dụng `portOffsets` trong cấu hình stack |
| Reconciler liên tục tạo lại container | Image đã thay đổi nhưng cache bị cũ | Chạy `docker pull` hoặc `omnitron infra reset` |
| Biến môi trường "ma" trong ứng dụng | Khai báo dịch vụ cũ chưa được dọn dẹp | Bộ dọn dẹp phantom tự động xử lý; chạy lại sau khoảng thời gian lưu giữ |
| Kiểm tra sức khỏe đạt nhưng ứng dụng không kết nối được | Tường lửa mạng / sai lệch mạng Docker | Xác minh container đang nằm trên đúng mạng; kiểm tra bằng `omnitron infra logs <service>` |

## Các mẫu nên tránh {#anti-patterns}

- **Ghi cứng `DATABASE_URL` trong mã nguồn ứng dụng.** Mục đích chính của phân hệ này là tự động tiêm biến đó vào. Hãy đọc từ `process.env.DATABASE_URL`.
- **Bỏ qua `critical: true` trên các dịch vụ thiết yếu.** Nếu thiếu, ứng dụng sẽ khởi chạy trước khi cơ sở dữ liệu sẵn sàng và bị sập ngay lập tức. Giá trị mặc định là `true`; hãy giữ nguyên.
- **Dùng chung một instance `redis` giữa môi trường dev và staging mà không có DB offset.** Không gian khóa sẽ bị xung đột. Hãy dùng `portOffsets` và `redisDbOffset`.
- **Dùng lệnh reset container để xóa dữ liệu trong cơ sở dữ liệu.** Thao tác reset giữ lại các volume có tên. Hãy sử dụng quy trình bảo trì đã được rà soát của chính cơ sở dữ liệu để thay đổi nội dung của nó.
- **Nhúng trực tiếp secret dạng chuỗi thuần trong template biến môi trường.** Hãy sử dụng template `${secret:X}`; daemon sẽ giải mã tại thời điểm tiêm biến.
- **Bỏ qua bộ phân giải để tự viết file Docker compose thủ công.** Sự sai lệch so với `omnitron.config.ts` sẽ khiến reconciler chạy lại liên tục không cần thiết.

## Kiểm tra độ sẵn sàng trước khi cấp phát {#readiness-before-provisioning}

Hãy sử dụng `omnitron stack diagnose <project> <stack>` hoặc **Stacks → Diagnose** trước khi khởi chạy một môi trường. Đây là thao tác quan sát, không phải chạy thử các hook của ứng dụng. Lệnh này phân giải kế hoạch hạ tầng cục bộ bằng chính bộ phân giải của quá trình cấp phát, nhưng không giữ chỗ cổng hay đăng ký chủ sở hữu mới.

Các yêu cầu về cơ sở dữ liệu và bucket được suy luận tự động vẫn được bảo toàn khi bạn ghi đè tường minh cổng hoặc thông tin xác thực. Các khai báo xung đột cho cùng một container sẽ làm kế hoạch bị từ chối thay vì âm thầm chọn đặc tả của ứng dụng đầu tiên. Một preset dịch vụ không hợp lệ sẽ khiến quá trình phân giải thất bại thay vì quay về một kế hoạch cũ khác. Xem [Báo cáo độ sẵn sàng trên Console](./console.md#stacks) để biết phạm vi kiểm tra và [Mã thoát CLI](./cli.md#stack-management) để phục vụ tự động hóa.

## Xem thêm {#see-also}

- [Cấu hình](./configuration.md) — nơi khai báo `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Tài liệu tham chiếu dịch vụ](./services-reference.md) — các phương thức của `OmnitronInfra`
- [Kiến trúc](./architecture.md#infrastructure-subsystem) — vị trí của phân hệ này trong tổng thể
