---
sidebar_position: 8
id: "vi/omnitron/infrastructure"
slug: "/vi/docs/omnitron/infrastructure"
title: "Hạ tầng"
description: "Cấp phát khai báo cho Postgres / Redis / S3 / các container tùy chỉnh."
locale: "vi"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "fec84a35bf44ed9e"
---

# Hạ tầng {#infrastructure}

Omnitron coi hạ tầng là **các phụ thuộc khai báo của
ứng dụng**. Một ứng dụng khai báo những gì nó cần (cơ sở dữ liệu Postgres,
phiên bản Redis, daemon blockchain tùy chỉnh, bất kỳ thứ gì). Stack
sở hữu sẽ cấp phát các dịch vụ còn thiếu, phân giải tham số kết nối và
tiêm chúng khi khởi động ứng dụng. Một phân bổ nút hoặc stack được quản lý bên ngoài sẽ sử dụng
cấu hình kết nối tường minh mà không cấp phát thêm bản sao nào khác của các dịch vụ đó.

Sử dụng [không gian làm việc topology](./topology.md) để kiểm tra vị trí đặt và các liên kết.
Việc sửa chữa liên nút, bố trí nhận biết tài nguyên và phục hồi dữ liệu tuân theo
[thiết kế control-plane](./resilient-control-plane.md); riêng việc cấp phát một container
không triển khai các đảm bảo đó.

Đã xác minh dựa trên `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — dịch vụ điều phối
- `service-resolver.ts` — chọn provider phù hợp cho từng stack
- `container-runtime.ts` — Docker provider
- `stack-infra-manager.ts` — vòng đời theo từng stack
- `server-registry.ts` — registry kết nối bare-metal
- `config-normalizer.ts` — xác thực schema
- `host-ingress.service.ts` — vòng đời host ingress dùng chung
- `host-ingress-config.ts` — cấu hình host gateway
- `infrastructure-gate.ts` — rào chắn sẵn sàng (chặn khởi động ứng dụng cho đến khi các phụ thuộc khỏe mạnh)
- `phantom-endpoint-janitor.ts` — dọn dẹp các phân giải đã chết
- `presets/` — các preset tích hợp sẵn (postgres, redis, minio, openresty, tor)
- `runtime/` — các contract runtime của provider
- `types.ts` — các kiểu công khai
:::

## Hai lớp khai báo {#two-layers-of-declaration}

| Lớp | Những gì bạn khai báo | Ở đâu |
| --- | --------------------- | ----- |
| **Hệ sinh thái** | Những dịch vụ nào tồn tại cho toàn bộ dự án | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Ứng dụng** | Những gì ứng dụng cụ thể này cần | `config/default.json` → `omnitron: { ... }` |

Lớp hệ sinh thái nói "chúng tôi chạy Postgres ở cổng 5432 với các
cơ sở dữ liệu này"; lớp ứng dụng nói "tôi cần truy cập vào cơ sở dữ liệu `main`
với các biến môi trường này". Bộ phân giải sẽ nối hai phần này
với nhau.

## Quyền sở hữu hạ tầng {#infrastructure-ownership}

Việc phát hiện phụ thuộc trả lời câu hỏi một ứng dụng cần gì. Nó không cấp cho mọi
nút quyền cấp phát phụ thuộc đó hoặc chạy các migration của nó. Trường
`infrastructureOwnership` của stack khai báo trách nhiệm đó:

| Chế độ | Trách nhiệm |
| --- | --- |
| `stack` (mặc định) | Stack hợp nhất các yêu cầu được phát hiện với các khai báo hạ tầng, cấp phát dịch vụ và sở hữu các migration của chúng |
| `controller` | Một phân bổ nút cục bộ được tạo sinh khởi chạy ứng dụng bằng các cấu hình kết nối do controller cung cấp; `managedOrigin` của nó xác định dự án/stack nguồn |
| `external` | Stack khởi chạy ứng dụng với các dịch vụ hiện có được cấu hình tường minh; một bộ vận hành bên ngoài sở hữu việc cấp phát và migration |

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

Controller vẫn chịu trách nhiệm cho hạ tầng của stack nguồn. Việc khởi động lại
phân bổ nút của nó không được diễn giải lại các yêu cầu ứng dụng thành các
container `sample/deployed` mới, thay thế các endpoint cơ sở dữ liệu/Redis mặc định hoặc chạy lại
migration. Phân bổ được tạo sinh giữ lại cấu hình ứng dụng đã phân giải
và liên kết nguồn tường minh của nó. Điều này chi phối các giai đoạn cấp phát và migration
của Omnitron; các hook khởi động do ứng dụng sở hữu vẫn tuân theo cấu hình riêng
của ứng dụng và phải tuân thủ cùng chính sách sở hữu.

Các chế độ không sở hữu chỉ áp dụng cho các phân bổ ứng dụng cục bộ, không áp dụng cho stack
từ xa/cluster của controller. Chúng từ chối các khai báo hạ tầng cấp stack và
`serviceOverrides`, đồng thời bỏ qua các giá trị mặc định của hệ sinh thái thuộc về các stack khác;
hãy cung cấp các kết nối ứng dụng một cách tường minh. Một stack sở hữu
vẫn có thể sử dụng ghi đè bên ngoài theo từng dịch vụ khi chỉ một số phụ thuộc
là bên ngoài. Chẩn đoán quyền sở hữu phân biệt các trường hợp này với tình trạng Docker
daemon không khả dụng. Trạng thái sẵn sàng bên ngoài vẫn là **không xác định** cho đến khi khả năng kết nối endpoint,
thông tin xác thực và schema được xác minh bằng các kiểm tra phù hợp; việc bỏ qua cấp phát
không phải là bằng chứng cho thấy cơ sở dữ liệu đã sẵn sàng.

Việc làm mới quyền sở hữu có thể giải phóng các monitor trong tiến trình đã lỗi thời khi một stack trở thành
không sở hữu. Nó không dừng hoặc xóa container, không thay đổi volume hoặc chạy migration.
Một phân bổ cũ có `managedOrigin` nhưng không có chế độ sở hữu tường minh sẽ thất bại
an toàn (fail closed) cho đến khi được di chuyển. Một cấu hình tạo sinh cũ chưa được liên kết không thể được nhận dạng
từ tên của nó; nó cần một liên kết nguồn đã được kiểm toán và runtime tương thích. Trình tạo
mới không tự động sửa ngược cho các nút đang chạy.

Một lệnh dừng bảo trì với `--keep-infrastructure` cũng giữ lại một chính sách
bảo toàn bền vững. Lần khởi động bảo toàn được rà soát sẽ kiểm tra lại các tài nguyên native hiện có
mà không cấp phát hoặc chạy lại thiết lập và migration. Khởi động thông thường
và tự động khởi động không thể bỏ qua chính sách đó. Hãy làm theo [rà soát khởi động bảo toàn](./cli.md#restart-with-preserved-infrastructure)
khi tiếp tục bản phát hành được giữ lại; chỉ chọn đối soát được rà soát riêng
khi có chủ đích thực hiện các thay đổi đó.

## Trạng thái sẵn sàng bao gồm thiết lập dịch vụ bắt buộc {#readiness-includes-required-service-setup}

Một container đang chạy, một kiểm tra sức khỏe native thành công và quá trình thiết lập dịch vụ hoàn tất
là các sự kiện tách biệt. Omnitron lưu giữ cả ba. Một preset có `postProvision` phải
hoàn tất thành công trước khi hạ tầng chuyển sang sẵn sàng. Việc tạo cơ sở dữ liệu PostgreSQL
và các extension bắt buộc, cùng việc tạo bucket MinIO với quyền truy cập ẩn danh bị tắt,
là các thiết lập bắt buộc. Thành công một phần không cho phép stack báo cáo
sẵn sàng; thông tin chẩn đoán sẽ chỉ ra khai báo bị lỗi.

Sử dụng `omnitron infra status --stack <project>/<stack>` hoặc `omnitron stack status
<project> <stack>` để xem trạng thái thiết lập và lý do. Console hiển thị cùng bằng chứng đó
trong Containers và hạ tầng stack. Cột sức khỏe Docker vẫn là kết quả kiểm tra
native; nó có thể báo `healthy` ngay bên cạnh một thiết lập bị lỗi. `pending` có nghĩa là thiết lập
chưa hoàn tất, `ready` xác nhận đã hoàn tất cho thế hệ container được quan sát,
và `failed` đi kèm với lý do của nó. Việc thiếu quan sát thiết lập đồng nghĩa với **chưa được xác minh**;
một daemon cũ hơn hoặc danh sách chỉ có native không thể chứng minh thiết lập đã thành công. Khi
daemon cục bộ không khả dụng, lệnh `infra status` không có phạm vi sẽ gắn nhãn dữ liệu chỉ có native.

Khi không có `--stack`, danh sách kiểm kê bao phủ máy hiện tại. Với `--stack example/dev`,
controller sẽ phân giải dự án và stack công khai, sau đó chọn các container cục bộ
theo các nhãn sở hữu đã đăng ký của chúng. Đối với stack từ xa hoặc cluster, câu trả lời
đến từ các nút của nó. Một nút báo cáo không có dịch vụ nào được xác định tách biệt
với một nút không báo cáo danh sách kiểm kê của nó. Độ phủ theo từng nút không đầy đủ sẽ trả về
mã thoát khác 0 và giữ lại các hàng từ những nút có phản hồi. Nếu controller
không thể phân giải stack được yêu cầu, lệnh sẽ báo lỗi.

Thiết lập bị lỗi được thử lại với độ trễ tăng dần có giới hạn trong khi sức khỏe native còn cho phép. Điều này
không khởi động lại một container vốn đang khỏe mạnh. Danh tính container mới, thời điểm khởi động lại
hoặc các khai báo thiết lập bị thay đổi sẽ làm mất hiệu lực xác nhận trước đó. Quá trình chuyển giao
backend bảo toàn các quan sát; việc thăm dò native không thể xóa trạng thái thiết lập thất bại. Một
backend cũ hơn không thực thi các chẩn đoán thiết lập mới này sau khi khôi phục phiên bản trước.

Các hook preset tùy chỉnh phải đảm bảo tính lũy đẳng (idempotent) và ném lỗi khi bất kỳ bước bắt buộc nào thất bại.
Các extension PostgreSQL phải tồn tại trong image được chọn. Các lần thử lại thiết lập MinIO sẽ khôi phục
`anonymous=none` ngay cả đối với bucket được tạo bởi cấu hình cũ hơn. Lỗi thiết lập
sử dụng chẩn đoán của Titan và ẩn bớt các thông tin xác thực dịch vụ đã biết trước khi giới hạn văn bản.
Kết quả sẵn sàng hạ tầng không chứng thực cho các migration schema ứng dụng,
dịch vụ bên ngoài hoặc sức khỏe đầu-cuối của ứng dụng; những thứ đó có các kiểm tra riêng.

Kiểm tra hồi quy native `node test/runtime/preset-readiness.mjs dist` (từ
`apps/omnitron` sau khi build) yêu cầu các image preset PostgreSQL và MinIO đã được cache.
Nó chỉ tạo các container riêng tư không có mạng hoặc cổng công khai, giới hạn
CPU/bộ nhớ và dữ liệu lưu trên bộ nhớ, rồi xóa chính xác các container đó sau khi xong.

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

Hai dạng được hỗ trợ cho mỗi mục:

- **Viết tắt preset** — `{ preset: 'postgres', config?: {...} }`.
  Registry preset sẽ mở rộng thành một `IServiceRequirement` đầy đủ.
- **Yêu cầu đầy đủ** — đối tượng `IServiceRequirement` trực tiếp cho
  các dịch vụ tùy chỉnh.

### Các preset tích hợp sẵn {#built-in-presets}

| Preset | Loại | Cổng mặc định | Ghi chú |
| ------ | ---- | ------------- | ------- |
| `postgres` | database | `5432` | Cấu hình được extension, cơ sở dữ liệu, phiên bản |
| `redis` | cache | `6379` | Cấu hình được chính sách maxmemory |
| `minio` | storage | `9000` (API), `9001` (console) | Bucket, hạn mức, công khai/riêng tư |
| `openresty` | gateway | `8080` | Mount `configDir`, Lua tải lại nóng được |
| `tor` | daemon | cấu hình được | Hỗ trợ hidden service |

Các preset được đánh phiên bản: nâng phiên bản omnitron có thể thay đổi
các giá trị mặc định của preset, nhưng mỗi dự án ghim cấu hình hệ sinh thái riêng của mình.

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

Vẫn hoạt động để tương thích ngược, nhưng map hợp nhất
`services: { ... }` là dạng chuẩn mực về sau.

## Lớp ứng dụng — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

Trong `config/default.json` của từng ứng dụng:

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

Bộ phân giải hợp nhất phần này với khai báo cấp hệ sinh thái
và tạo ra phần tiêm biến môi trường cho từng ứng dụng.

### Các giá trị boolean viết tắt {#shorthand-booleans}

| Khai báo | Tác dụng |
| -------- | -------- |
| `"database": true` | Tự động tạo một cơ sở dữ liệu cho ứng dụng này trong Postgres dùng chung; tiêm `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Gợi ý dialect (kiến trúc preset hỗ trợ các lựa chọn thay thế; hiện tại chỉ tích hợp sẵn `postgres`) |
| `"redis": true` | Tự động gán một chỉ mục DB Redis trong container Redis dùng chung; tiêm `REDIS_URL` |
| `"s3": true` | Bucket mặc định trên MinIO dùng chung (được build từ MinIO Dockerfile đi kèm trừ khi được ghim qua `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket có tên kèm hạn mức |

`database.dedicated` và `redis.dedicated` tồn tại trên giao diện TypeScript để tương thích trong tương lai nhưng **không được đọc** bởi bộ phân giải — mọi ứng dụng trong một stack dùng chung một container PostgreSQL (tách biệt cơ sở dữ liệu) và một container Redis (tách biệt chỉ mục DB). Hãy sử dụng một stack riêng biệt hoặc một host `serviceOverrides.external` tường minh khi ứng dụng yêu cầu một máy chủ cô lập.

### Hạ tầng tùy chỉnh {#custom-infrastructure}

Đối với các ứng dụng cần hạ tầng vượt ngoài các preset, hãy khai báo một
`IServiceRequirement` đầy đủ dưới `infrastructure: { <name>: {...} }`.

## `IServiceRequirement` — cấu trúc dùng chung {#iservicerequirement--the-universal-shape}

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
| `${host}` | Hostname / IP do bộ cấp phát phân giải |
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

Ứng dụng nhận được chuỗi thực `SEARCH_URL=http://localhost:9200` và
`SEARCH_API_KEY=<decrypted value>` khi khởi động.

### Chế độ mạng {#network-modes}

`networkMode` cho phép một khai báo cấp phát khác nhau theo từng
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
phân giải sẽ chọn biến thể khớp. Khi một ghi đè của stack chuyển
`networkMode` trên một dịch vụ vốn đã khai báo `networkMode` mặc định, cần phải có
một biến thể được khai báo cho bộ cấp phát đang hoạt động (`docker` hoặc `bareMetal`),
và mọi trường lệnh hoặc mẫu có trên khối cơ sở
(`command`/`entrypoint` cho Docker; `unitTemplate`/`configTemplate`/`installCommand`
cho bare-metal) phải được cung cấp tường minh bởi biến thể hoặc phần ghi đè thay vì
âm thầm kế thừa lệnh của mạng ban đầu.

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

**Rào chắn hạ tầng** (`infrastructure-gate.ts`) chặn việc khởi động ứng dụng
cho đến khi mọi dịch vụ có `critical: true` đều khỏe mạnh. Các dịch vụ không thiết yếu
hoạt động theo cơ chế nỗ lực tối đa (best-effort).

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

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — tắt bước cấp phát, trỏ tới một máy chủ hiện có.
- `docker: { ... }` — ghi đè cấu hình Docker.
- `bareMetal: { ... }` — ghi đè cấu hình bare-metal.
- `startupTimeout?: number` — ghi đè thời hạn sẵn sàng khi khởi động (ms).
- `critical?: true` — nâng cấp một dịch vụ tùy chọn thành bắt buộc cho stack này; cấu hình ghi đè ở phạm vi ứng dụng (`app/service`) không thể nới lỏng thuộc tính `critical: true` dùng chung.
- `internalProbeAuth?: 'basic' | 'digest'` — bắt buộc sử dụng [các đầu dò kiểm tra trạng thái JSON-RPC giới hạn](#bounded-jsonrpc-probes) với volume `probe-netrc` chỉ đọc chuyên dụng được gắn tại `/run/probe/health.netrc` (`boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'`, không dùng `jsonrpc.auth` nội tuyến). Các cấu hình ghi đè ở phạm vi ứng dụng không thể thay đổi `internalProbeAuth` dùng chung.
- `disabled: true` — bỏ qua hoàn toàn dịch vụ này cho stack này.

Các cấu hình ghi đè cũng có thể giới hạn ở phạm vi ứng dụng bằng cách sử dụng các khóa `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Trình cung cấp Docker {#docker-provider}

Docker là lựa chọn mặc định cho các stack `dev` / `test`. Trình cung cấp này:

1. Kéo image (nếu chưa có cục bộ).
2. Tạo mạng container nếu chưa tồn tại.
3. Khởi chạy container với các cổng / volume / biến môi trường đã khai báo.
4. Thăm dò healthcheck của Docker cho đến khi đạt trạng thái khỏe mạnh (hoặc hết `startupTimeout`).
5. Báo cáo `ContainerState` cho bộ phân giải.

Vòng đời container được đối soát liên tục — trình cung cấp định kỳ xác minh các dịch vụ đã khai báo khớp với các container đang chạy. Các container bị sai lệch cấu hình sẽ được khởi động lại; các container mồ côi sẽ bị xóa.

### `IDockerServiceConfig` {#idockerserviceconfig}

```typescript
interface IDockerNetworkConfig {
  name:      string;
  driver?:   string;
  subnet?:   string;
  gateway?:  string;
  internal?: true;     // stack-local isolated rootless bridge `omni-internal-<sha256>`
}

interface IDockerServiceConfig {
  image?:        string;                              // required unless `build` given
  build?:        { context: string; dockerfile?: string; args?: Record<string,string>; tag?: string };
  portMappings?: Record<string, number>;              // host-port overrides, keyed by port name
  publishPorts?: readonly string[];                   // explicit distinct named ports published on loopback (for internal networks)
  bindHost?:     string;                              // default '127.0.0.1'
  environment?:  Record<string, string>;              // env for the SERVICE container
  volumes?:      Record<string, string | IVolumeMount>; // name → mount path | full spec
  command?:      string[];
  entrypoint?:   string[];
  user?:         string;
  healthCheck?:  ContainerHealthCheck;
  resources?:    ResourceLimits;
  restart?:      string;                              // default 'unless-stopped' ('no' required/default for internal groups)
  shmSize?:      string;
  network?:      string | IDockerNetworkConfig;
  extraHosts?:   string[];                            // e.g. 'host.docker.internal:host-gateway' (forbidden on internal groups)
  labels?:       Record<string, string>;
  variants?:     Record<string, Partial<IDockerServiceConfig>>;   // for networkMode
}
```

Lưu ý rằng `volumes` là một **map** (`name → path | spec`), không phải mảng, và biến môi trường của container là `environment` (không phải `env`). Không có trường `privileged` / `capabilities`.

#### Các nhóm dịch vụ nội bộ cô lập {#isolated-internal-service-groups}

Thiết lập `docker.network: { name: '<group>', internal: true }` sẽ đưa dịch vụ vào một Docker bridge cô lập cục bộ theo stack có tên `omni-internal-<sha256([project, stack, group])>` kèm các nhãn quyền sở hữu (`omnitron.network-group`, `omnitron.network-id`). Các mạng thông thường và ID mạng Docker viết tắt sẽ bị từ chối tham gia vào nhóm nội bộ. Các dịch vụ nội bộ áp dụng cơ chế tăng cường bảo mật nghiêm ngặt:

- **Không tự động khởi động lại hoặc leo thang đặc quyền:** `restart` mặc định và bắt buộc là `'no'` (và cơ chế tự khởi động lại không giám sát khi thoát mã 255 được bảo toàn bị vô hiệu hóa), `critical` không thể là `false`, bị cấm sử dụng `extraHosts`, gắn `docker.sock`, namespace của máy chủ và leo thang đặc quyền, đồng thời các trình lắng nghe được công bố chỉ giới hạn ở loopback (`127.0.0.1`).
- **Công bố cổng tường minh (`publishPorts`):** giới hạn các trình lắng nghe loopback trong một danh sách không rỗng gồm các cổng có tên riêng biệt. Các mẫu biến môi trường của ứng dụng `${port:<name>}` chỉ được tham chiếu đến các cổng đã công bố, kiểm tra trạng thái container tiếp tục sử dụng các cổng nội bộ của container, và các cấu hình ghi đè ở phạm vi ứng dụng không thể loại bỏ hoặc mở rộng danh sách `publishPorts` dùng chung.
- **Ghim volume riêng tư dạng rootless:** các named volume mới chỉ được cấp phát trên một Docker engine rootless cục bộ (`name=rootless`) từ các thư mục `_data` trống, ghi lại `omnitron.volume-owner`, một UUIDv4 mới cho `omnitron.volume-creation` và biên nhận SHA-256 `omnitron.internal-volumes` chỉ được chuyển tiếp qua các lần tái tạo từ thực thể tiền nhiệm đã xác minh.
- **Quan sát worker:** bộ điều khiển lan truyền `managedServiceGroups` tới các phân bổ nút (node allocation), ghim danh tính container, tiến trình và endpoint trước khi khởi chạy, buộc các tiến trình được giám sát trong ứng dụng đó phải có `critical: true`, và cung cấp `RUNTIME_CONTEXT.observeInternalGroup(group)` (chỉ trả về `workersReady: true` khi tất cả các worker và bản phát hành khởi chạy của chúng được xác nhận đang trực tuyến). Xem [Orchestrator — quan sát nhóm dịch vụ nội bộ](./orchestrator.md#internal-service-group-observation).

### Giới hạn tài nguyên container {#container-resource-limits}

`docker.resources` áp dụng cho các container dịch vụ và các ứng dụng Docker thông qua cùng một bộ cấp phát:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Kích thước bộ nhớ sử dụng đơn vị nhị phân của Docker. Giới hạn hoặc mức dự trữ RAM dương phải tối thiểu là 6 MiB; mức dự trữ không được vượt quá giới hạn cứng khác 0. Mức dự trữ là mục tiêu mềm, không phải mức trần cứng. Giá trị bộ nhớ hoặc CPU bằng 0 sẽ gỡ bỏ giới hạn đó; nó không cấu hình swap. Giá trị CPU phải hữu hạn, không âm và có thể biểu diễn chính xác bằng đơn vị nano CPU. Kích thước bộ nhớ chia sẻ bằng 0 sẽ chọn giá trị mặc định của Docker. `docker.shmSize` ở cấp cao nhất, khi được khai báo, sẽ ghi đè `docker.resources.shmSize`.

Quá trình kiểm tra hợp lệ chạy trước khi tạo mạng, volume hoặc container. Sau khi tạo, Omnitron kiểm tra `HostConfig` thực tế của Docker, bao gồm các cấu hình ghi đè CPU-quota; chỉ riêng nhãn thông số mong muốn không phải là bằng chứng cho thấy các giới hạn đang được thực thi. Cơ chế quan sát tương tự cũng tham gia vào quá trình đối soát hạ tầng và tiếp nhận bàn giao.

**Các triển khai hiện có:** các phiên bản trước đây có thể giữ lại các khai báo tài nguyên mà không truyền chúng tới Docker. Quá trình đối soát hiện báo cáo các container đó là cần được tái tạo, bao gồm cả các dịch vụ có trạng thái. Hãy kiểm tra kỹ kế hoạch, các named volume, ghim image và các giới hạn thực tế trước khi thực hiện bảo trì. Một cuộc bàn giao backend phải từ chối hạ tầng không khớp thay vì âm thầm chấp nhận; việc thay đổi ID container thay thế là điều bình thường khi cần tái tạo. Các named volume hiện có được tái sử dụng, nhưng việc thay thế container sẽ làm gián đoạn dịch vụ.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Các named volume được tạo theo yêu cầu và tồn tại qua các lần khởi động lại container. Các bind mount đọc nguyên văn từ đường dẫn của máy chủ.

## Trình cung cấp bare-metal {#bare-metal-provider}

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

Đối với một máy chủ bên ngoài mà bạn không quản lý, hãy ưu tiên dùng `serviceOverride` ở cấp stack với `external: { host, ports }` (xem bên dưới) — điều đó sẽ tắt bước cấp phát và chỉ đấu nối kết nối.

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

Không có lớp khám phá dịch vụ ở đây (không có trình cung cấp `consul` / `k8s`) — cấu hình bare-metal mô tả quá trình cài đặt và bố cục trên đĩa. Các endpoint bên ngoài đang hoạt động được đấu nối thông qua `serviceOverrides.external`.

### Theo dõi các gói trên máy chủ {#tracking-host-packages}

Khai báo các phụ thuộc trên máy chủ bên dưới biến thể bare-metal sử dụng chúng. Ví dụ, một dịch vụ sử dụng Tor proxy hệ thống có thể theo dõi bản phát hành ổn định cho bản phân phối của máy chủ.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Kho lưu trữ HTTPS tùy chọn sẽ chọn kênh nhị phân `<VERSION_CODENAME>/main` của nó. Hãy cấu hình nó trên nút bằng một khóa `Signed-By` có phạm vi giới hạn. Nếu không có kho lưu trữ, chính sách APT của máy chủ sẽ chọn gói ứng viên. Một phụ thuộc systemd như `Requires=tor@default.service` chỉ sắp xếp thứ tự dịch vụ và không mang ràng buộc phiên bản gói.

`omnitron infra inspect <project>/<stack>` đọc các chỉ mục cục bộ và báo cáo phiên bản đã cài đặt, phiên bản ứng viên, các gói bị giữ (hold) và sự không khớp nguồn. Quản trị viên có thể xem cùng bằng chứng đó tại mục **Stacks → Diagnose → Inspect hosts** trong Console. Quá trình cấp phát stack làm mới danh sách gói trong một thư mục trạng thái APT riêng tư không đặc quyền có quyền `0700` trước khi phân giải phiên bản. Bản xem trước liệt kê mọi phụ thuộc bắc cầu mới. Quá trình cấp phát kiểm tra lại lựa chọn đó và từ chối việc gỡ bỏ, hạ cấp, thay đổi đối với các gói đã cài đặt khác hoặc thay đổi tập phụ thuộc. Các script của người bảo trì gói có thể khởi động lại dịch vụ, vì vậy hãy xem xét kỹ việc nâng cấp trực tiếp trong khoảng thời gian bảo trì. Kiểm tra gói chạy khi kiểm tra hạ tầng (inspect) và khi cấp phát (provision). Hãy cấu hình lịch bảo trì bản vá trên máy chủ khi bạn cần cập nhật giữa các lần triển khai.

Đối với các dịch vụ bare-metal được phát hành dưới dạng tệp lưu trữ đã xác minh thay vì các gói của bản phân phối, hãy khai báo `binaryRelease` (`name`, `version`, `executables`, và `archives[arch]` theo từng kiến trúc với `url`, `sha256` và tùy chọn `directory`). Quá trình cấp phát sẽ xác minh mã băm của tệp lưu trữ và giải nén các tệp thực thi vào `/opt/omnitron/binaries/<name>/<version>` bằng trình xác minh Python 3.9+ của máy chủ.

Cấu hình mẫu (preset) Docker `tor` có vòng đời gói riêng biệt. Entrypoint Alpine 3.24 của nó phân giải Tor từ nhánh ổn định khi khởi động, kể cả khi container đã có gói được cài đặt sẵn. Các tiến trình đang chạy giữ nguyên tệp nhị phân hiện tại cho đến khi được khởi động lại. Hãy kiểm tra proxy hệ thống và cổng onion một cách độc lập.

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
  internalNetwork?: { group: string; id: string };
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` in thông tin này.

Trạng thái sức khỏe (health) chỉ là kết quả thăm dò Docker hiện tại khi container đang ở trạng thái `running`. Một container đã dừng, tạm dừng hoặc đang khởi động lại sẽ báo cáo trạng thái vòng đời của nó cùng `health: none`; kết quả thăm dò được Docker lưu từ lần chạy trước không được tái sử dụng làm đánh giá hiện tại. `startedAt` và `healthCheck` (`{ completedAt, exitCode }`) chỉ được điền vào `IStackInfraStatus['services'][name]` khi container đang ở trạng thái `running`, `exitCode` là một số nguyên an toàn, và phép so sánh ở độ chính xác nano giây xác nhận `completedAt >= startedAt` — các kết quả thăm dò từ vòng đời container trước đó sẽ bị loại bỏ ngay cả khi xảy ra trong cùng một mili giây. `healthCheck` là siêu dữ liệu chẩn đoán cho đầu dò gốc đã hoàn tất gần nhất (tách biệt với `health` tổng hợp, và có thể lặp lại qua các lần thăm dò khi chưa có đầu dò mới hơn hoàn tất). Quy trình tiếp nhận bảo toàn và `doctor` (`infra.health-probe`) bắt buộc phải có các đầu dò gốc mới nhất: chuỗi tổng hợp `healthy` của Docker không còn đủ nữa nếu đầu dò hoàn tất gần nhất cho `(containerId, startedAt)` hiện tại bị thiếu, cũ (mặc định quá 60 giây hoặc `interval + timeout`) hoặc thất bại (`exitCode !== 0` hoặc `failingStreak > 0`); bước kiểm tra trước bảo toàn báo cáo `probe-pending` khi một đầu dò cũ hoặc thất bại nằm trên một thế hệ container không thay đổi vốn đang khỏe mạnh (cho phép bước chấp nhận sau khi khởi động chờ trong thời hạn quan sát của nó) và chặn lại với `probe-unverified` khi không thể xác lập bằng chứng đầu dò. Các lỗi thoát, tình trạng bị diệt do OOM và lý do của chúng vẫn có sẵn trong `error`. Cùng một kết quả đọc này được cung cấp cho CLI, Console (**Not ready**) và sơ đồ cấu trúc (topology).

Sau khi Docker daemon cục bộ khởi động lại, các container `always`/`unless-stopped` được giữ lại mà đã thoát với mã `255` sẽ được tự động khôi phục khi một container anh em (sibling) khởi động lại trong vòng hai phút, và một checkout gateway được tải lại sẽ xác minh các cây thư mục đã gắn và mã byte Lua của nó đối chiếu với các worker thay thế (sử dụng `omnitron stack revalidate --checkout-restart` hoặc `xec update revalidate` để bắc cầu cho các backend cũ hơn).

## Vòng lặp đối chiếu {#reconcile-loop}

Một bộ đối chiếu định kỳ (reconciler) chạy bên trong daemon:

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

Bộ đối chiếu chạy mỗi 30 giây, cộng thêm khi được kích hoạt theo yêu cầu (`omnitron infra up` /
`infra down`).

### Áp dụng các khai báo đã thay đổi {#applying-changed-declarations}

Sau khi đọc lại cấu hình của một dự án, việc khởi động stack đang dừng hoặc gặp lỗi sẽ
phân giải lại khai báo hạ tầng hiện tại. Trình quản lý cục bộ và node tiếp nhận
áp dụng kế hoạch này thông qua cùng một luồng cấp phát (provisioning). Một observer
đang tồn tại sẽ được tái sử dụng; khai báo đầu tiên của nó không phải là cache vĩnh viễn. Việc khởi động một
stack đang chạy vẫn giữ tính lũy đẳng (idempotent) và không triển khai các thay đổi cấu hình.

Image, biến môi trường, mount, command hoặc health check gốc (native) bị thay đổi sẽ đi qua
quá trình đối chiếu đặc tả thông thường. Chỉ những container bị ảnh hưởng mới được tạo lại;
các service không thay đổi giữ nguyên danh tính gốc của chúng. Các named volume vẫn giữ nguyên vị trí.
Việc thay đổi thiết lập cơ sở dữ liệu hoặc bucket làm mất hiệu lực kết quả sẵn sàng (readiness) trước đó ngay cả
khi đặc tả container không đổi, và phần thiết lập bắt buộc phải thành công lại.
Việc thay thế container có thể làm gián đoạn service bị ảnh hưởng: hãy lên kế hoạch cho sự gián đoạn đó
và xác minh tính tương thích dữ liệu/schema trước khi áp dụng khai báo đã thay đổi.

Ứng viên hoàn chỉnh được phân giải trước khi thay thế định nghĩa trước đó.
Các lượt quét sức khỏe trước đó, quá trình đối chiếu gốc và dọn dẹp endpoint sẽ rút hết (drain) trước.
Các thao tác cấp phát, dừng, làm mới quyền sở hữu hoặc bàn giao backend đồng thời không thể âm thầm
xác nhận một thao tác xung đột cho cùng một stack. Một lần thử lại thất bại vẫn giữ lại
observer và trạng thái mong muốn đã được chấp nhận để chẩn đoán và thử lại. Phân giải không hợp lệ
sẽ giữ nguyên định nghĩa trước đó.

Việc xóa một khai báo sẽ giải phóng observer của nó; nó **không** xóa
container đó hay dữ liệu của nó. Việc xóa tường minh vẫn yêu cầu luồng dừng có xem xét
thông thường đối với các tài nguyên thuộc sở hữu của stack. Việc làm mới quyền sở hữu chỉ để giám sát cũng
vẫn tách biệt: nó không thể thay đổi đặc tả của một container được giữ lại.

Chạy `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
từ `apps/omnitron` sau khi build để kiểm thử việc cấu hình lại gốc, thử lại lũy đẳng
và dừng/khởi động có xem xét với một sentinel volume được giữ lại. Fixture sử dụng
hai container cô lập từ `alpine:3.24` đã cache, không công bố cổng nào và chỉ xóa
các container của chính nó cùng volume tạm sau khi xác minh.

### Container bạn đã dừng tự khởi động lại {#a-container-you-stopped-comes-back}

Đây là nhánh mà người vận hành thường gặp đầu tiên và rất dễ nhầm lẫn với
thứ khác. **Một service được khai báo mà không chạy sẽ được khởi động lại
trong vòng một tick** — tối đa 30 giây sau khi bạn dừng nó, lệnh `docker stop`
trông như bị hoàn tác. Daemon ghi log `Service not running — auto-restarting`.

Điều này rất đáng biết trước khi bạn thử tái hiện sự cố gián đoạn đối với
hạ tầng: `docker stop sample-dev-redis` chỉ kéo dài cho đến tick đối chiếu tiếp theo,
thay vì giữ service ở trạng thái tắt. `RestartCount` riêng của container
vẫn là `0` — Docker không làm việc đó — trong khi `StartedAt` dịch chuyển, đó là cách bạn
phân biệt điều này với chính sách khởi động lại (restart policy) của Docker. Để giữ một service ở trạng thái tắt, hãy dừng nó
qua `omnitron infra down` (đây là ý định được khai báo, không phải sai lệch để bộ đối chiếu
sửa), hoặc chạy một container dùng một lần mà daemon không quản lý.

### Khi nào hệ thống ngừng thử lại {#when-it-stops-trying}

Một lần khởi động lại thất bại sẽ bước vào cơ chế backoff lũy thừa: 30 giây, tăng gấp đôi lên đến mức trần
15 phút. Việc khôi phục một container đang chạy nhưng **unhealthy** sử dụng cùng độ trễ đó
và đếm mọi lần thử tạo lại, bao gồm cả một lần tạo thành công nhưng container mới
chưa trở nên khỏe mạnh (healthy). Trạng thái `starting`, sức khỏe không xác định (unknown) và lệnh create thành công
không thiết lập việc khôi phục. Một container đang chạy được quan sát ở trạng thái `healthy`
(hoặc không khai báo probe gốc), không có thiết lập bắt buộc nào thất bại, sẽ xóa độ trễ.
Backoff vẫn hiển thị trong log chẩn đoán của daemon.

Việc khôi phục trạng thái unhealthy đòi hỏi tất cả các điều kiện sau:

- Các probe Docker hoàn tất và thất bại khác nhau cho cùng một ID container đầy đủ và
  `StartedAt`; việc đọc lại một kết quả đã cache không được tính là một lần thất bại khác.
- Ít nhất 60 giây kể từ lần quan sát hợp lệ đầu tiên về phiên bản (incarnation) unhealthy đó,
  với một lần thất bại mới tại hoặc sau thời hạn.
- Probe cuối cùng không cũ hơn 60 giây, không ghi thời gian ở tương lai hoặc trước
  lần khởi động container hiện tại. Bằng chứng gốc bị thiếu hoặc không hợp lệ sẽ giữ nguyên
  container tại chỗ và ghi log lý do quá trình khôi phục đang chờ.
- Độ trễ thử lại đã hết hạn và có một lần kiểm tra gốc mới ngay trước khi
  gỡ bỏ. Một container đã khôi phục, khởi động lại hoặc được thay thế sẽ hủy bỏ quyết định đó.

Trạng thái `restarting` của chính Docker được giao cho chính sách khởi động lại gốc của nó. Tự động
khôi phục sức khỏe và cấp phát thông thường sử dụng cùng một khóa đột biến (mutation lock) theo từng container,
và cả hai đều rút hết trước khi quyền sở hữu giám sát được bàn giao. Chỉ đúng ID gốc
có các nhãn cấp phát (allocation labels) Omnitron khớp mới có thể bị gỡ bỏ. Đầu ra lệnh của probe
bị loại trừ khỏi `healthCheck`; metadata chỉ chứa thời gian hoàn tất
và mã thoát (exit code), nên đầu ra lệnh không thể rò rỉ qua trường chẩn đoán này.

Quá trình bàn giao backend giữ lại bằng chứng thất bại gốc và các độ trễ thử lại. Việc nhập một
snapshot cũ hơn sẽ bắt đầu một cửa sổ xác nhận mới: số lần thăm dò lịch sử không thể
chứng minh các lần thất bại riêng biệt. Việc rollback về một backend cũ hơn sẽ khôi phục chính sách
khôi phục của phiên bản đó; nó không giữ lại các bảo đảm an toàn mới hơn.

Để xác minh dấu thời gian probe thực tế của Docker và thời gian ân hạn đã trôi qua, hãy chạy
`node test/runtime/native-health-recovery.mjs dist` từ `apps/omnitron` sau khi
build. Lệnh này sử dụng image `alpine:3.24` đã cache trong một container dùng một lần với
0.25 CPU, 32 MiB bộ nhớ, không mạng, không cổng hay volume. Nó quan sát lỗi thực tế
và quá trình khôi phục trong ít nhất 60 giây, sau đó chỉ xóa container của chính nó.

## Trình dọn dẹp endpoint ma {#phantom-endpoint-janitor}

Các ứng dụng bị crash hoặc bị xóa để lại các cấu hình tiêm biến môi trường cũ
trong state store. Trình dọn dẹp ma (phantom janitor) sẽ quét dọn chúng:

- Các endpoint chỉ được tham chiếu bởi các ứng dụng đã bị xóa → đánh dấu là phantom.
- Các endpoint phantom cũ hơn cửa sổ lưu giữ sẽ bị loại bỏ
  khỏi state store.
- Các container Docker bên dưới không bị xóa trừ khi được yêu cầu tường minh
  (người vận hành có thể muốn giữ lại dữ liệu).

## Secret trong hạ tầng {#secrets-in-infrastructure}

Được khai báo thông qua `secrets` cho từng service:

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

Chuỗi trước dấu `:` là tên logic được dùng trong các template;
`{ secret: 'X' }` tham chiếu đến một khóa trong kho lưu trữ secret đã mã hóa
của daemon (`omnitron secret set X ...`). Các secret được phân giải
**tại thời điểm tiêm** — không bao giờ được ghi xuống đĩa.

## Kiểm tra sức khỏe theo từng service {#health-checks-per-service}

Một health check là một cặp phân biệt `{ type, target }` duy nhất,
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
    resultProfile?: 'strict-v1';     // opt-in: process-group watchdog + streaming jq duplicate-field rejection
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

Bốn loại probe — `http`, `tcp`, `command`, và `jsonrpc` (dành cho các daemon JSON-RPC 2.0
và RPC node). Cổng kiểm soát hạ tầng sử dụng các probe này để quyết định khi nào
mở cổng khởi động (start gate) cho các ứng dụng phụ thuộc.

### Probe JSON-RPC có giới hạn và tài khoản probe riêng tư {#bounded-jsonrpc-probes}

Các health check JSON-RPC giữ nguyên lệnh `CMD-SHELL` và
`containerSpecHash` hiện có của chúng trừ khi bạn chọn bật `boundedProbe: true` (một
`docker.healthCheck` tường minh luôn được ưu tiên). Việc bật/tắt `boundedProbe` làm thay đổi
health check Docker bất biến và đòi hỏi phải thay thế container có xem xét ở
cả hai chiều (`--infrastructure preserve` từ chối các đặc tả không khớp):

- **Thời gian chờ có ngân sách & các cờ `curl` an toàn:** Yêu cầu `timeout >= 2ms` của Docker ở lớp ngoài
  (mặc định `'10s'`). Omnitron phân bổ tổng thời gian truyền ở mức 80% thời gian chờ của Docker
  và thời gian chờ kết nối bằng một nửa mức đó tối đa `2s` (tối thiểu `1ms`; ví dụ, `10s`
  → `2s` kết nối, `8s` `--max-time`) và chạy `curl -q -sf --globoff --noproxy '*'`
  (vô hiệu hóa `.curlrc`, proxy và URL globbing). Khi không có `requireResult`, nó
  thay thế shell bên ngoài bằng `exec curl ... --output /dev/null`.
- **Xác thực JSON-RPC 2.0 nghiêm ngặt (`requireResult: true`):** Yêu cầu
  `boundedProbe: true`, `curl` 8.4+ và `jq` bên trong container. Giới hạn kích thước phản hồi
  ở `--max-filesize 65536` (64 KiB) và xác minh mã thoát curl `0`, HTTP `200`,
  cùng một đối tượng JSON-RPC 2.0 duy nhất (`jsonrpc == "2.0"`, `id == "health"`, không có
  trường `error`, `has("result")`, `.result != null` — `false` và `0` là hợp lệ —
  và các số hữu hạn). Thiếu `jq` sẽ làm probe thất bại; phần thân phản hồi và lỗi phân tích cú pháp
  bị loại bỏ để đầu ra probe không thể rò rỉ.
- **Hồ sơ truyền phát nghiêm ngặt (`resultProfile: 'strict-v1'`):** Tăng cường bảo mật tùy chọn
  yêu cầu `boundedProbe: true`, `requireResult: true`, `timeout >= 1s` của Docker ở lớp ngoài,
  POSIX `/bin/sh`, `curl` 8.4+, `jq` 1.7+ (`--stream`), GNU
  coreutils `timeout` (gửi tín hiệu theo nhóm tiến trình không có `--foreground`), và một
  tiến trình init của container thu dọn các tiến trình con đã thoát. `curl` nhận 70%
  thời gian chờ Docker (`--max-filesize 65536`), một bộ giám sát độc lập `LC_ALL=C timeout
  --signal=KILL` ở mức 80% sẽ kết thúc toàn bộ nhóm tiến trình (bao gồm
  cả trình phân tích `jq` bị treo), và `jq -ne --stream` từ chối các trường bao bọc cấp cao nhất
  bị trùng lặp (bao gồm cả cách viết thoát chuỗi và các giá trị đối tượng rời rạc),
  độ sâu lồng nhau `> 64`, và các số không hữu hạn/NaN trước khi `jq` có thể gộp
  chúng lại. Việc bỏ qua `resultProfile` giữ nguyên từng byte của các lệnh được tạo hiện có.
- **Thông tin xác thực probe do Vault cấp phát (`probeNetrcFile` / `probeNetrcAuth` / `internalProbeAuth`):**
  Cấp phát hoặc xoay vòng thông tin xác thực bằng
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  lệnh này ghi `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` trong một
  thư mục `0700`). Mount **thư mục cha** ở chế độ chỉ đọc (`readonly: true`,
  không bao giờ bind trực tiếp tệp vì sẽ ghim inode cũ qua các lần xoay vòng nguyên tử) trong
  `docker.volumes`, sau đó đặt `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true`, và bỏ qua `auth` nội tuyến.
  Trên các nhóm service cô lập, việc đặt ghi đè stack
  `internalProbeAuth: 'basic' | 'digest'` tự động bắt buộc
  `boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'`, và
  một volume `probe-netrc` chỉ đọc chuyên dụng được mount tại `/run/probe/health.netrc`
  (được điền từ inode `health.netrc` cục bộ đã ghim sau khi tạo container
  mà không ghi thông tin xác thực vào digest hoặc receipt; `jsonrpc.auth` nội tuyến bị
  cấm). Các daemon xác thực bằng cookie yêu cầu một `command` tùy chỉnh hoặc `docker.healthCheck`.

## Tích hợp API gateway {#api-gateway-integration}

Khi `gateway` được cấu hình (preset hoặc tùy chỉnh), Omnitron
tạo ra cấu hình OpenResty từ `configDir` của bạn cộng với
các bản đồ upstream tự động tạo (được kết xuất bởi `gateway-render.ts` và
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

Điều này có nghĩa là tiến trình ứng dụng của bạn có thể thay đổi cổng mà
cấu hình nginx do người vận hành viết vẫn không đổi — bản đồ upstream được tạo luôn
trỏ đến vị trí hiện tại. Đặt `GATEWAY_UPSTREAM_TRANSPORT=unix`
khi định tuyến đến các Unix domain socket cục bộ; Omnitron chỉ mở các quy tắc
tường lửa TCP host có điều kiện khi các TCP upstream yêu cầu chúng.

## Ingress công khai do host sở hữu {#host-owned-public-ingress}

Đối với các host Linux production đa tenant, `OmnitronInfra` sở hữu một container
OpenResty công khai độc lập với các stack ứng dụng và các lần khởi động lại daemon.
Container này mang các nhãn `omnitron.host-ingress.*` chuyên dụng và chủ ý bỏ qua
`omnitron.managed`, các nhãn project và stack để quá trình gỡ bỏ stack và lệnh
`infra down` thông thường không bao giờ chọn nhầm nó. Trạng thái và các bản snapshot
chứng chỉ bất biến riêng tư nằm trong `~/.omnitron/host-ingress` (hãy sao lưu với
quyền truy cập hạn chế); quá trình phát hành sử dụng `--pull never` đối với image được
ghim theo digest `@sha256:...`, khóa `flock` của Linux và các giới hạn container có
biên (`1` worker, `1` CPU, `256 MiB` RAM, `64` PID, `64 MiB` tmpfs).

Cấu hình host một lần duy nhất (các thiết lập là bất biến sau khi cấu hình;
control listener chỉ bind vào `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` chỉ định `image` (`openresty/openresty@sha256:...`), `httpPort`,
`httpsPort`, `controlPort`, `certificateRoot` và `proxyPolicy`
(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }`
hoặc `{ "mode": "direct", "trustedCidrs": [] }`). Các HTTP host không xác định và
TLS SNI không xác định sẽ bị từ chối.

Các ứng dụng phát hành route thông qua các generation compare-and-swap được định khóa
bằng bộ tuple chủ sở hữu đầy đủ `(project, stack, app)` (`expectedGeneration: null`
chỉ dùng ở lần phát hành đầu tiên; các upstream bị giới hạn ở địa chỉ literal
`127.0.0.1` hoặc `::1`; `maxBodyBytes` mặc định là `16 MiB` trong khoảng `1–128 MiB`):

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron --json infra ingress status` | Trạng thái chỉ đọc: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Kiểm tra tiếp nhận chỉ đọc (quyền sở hữu, cổng dành riêng, schema, khớp SAN/khóa chứng chỉ; báo cáo `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Staging bất biến + chạy `nginx -t` thực tế mà không làm thay đổi `current` (`nativeConfigValidated: true`, trả về `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Phát hành symlink nguyên tử + xác nhận generation qua loopback (hỗ trợ `preparedOwnerRevision` và `takeover` cũ ban đầu) |
| `omnitron --json infra ingress remove <manifest>` | Gỡ bỏ một chủ sở hữu `(project, stack, app)` trong khi vẫn giữ nguyên các tenant khác |
| `omnitron --json infra ingress restore <manifest>` | Khôi phục một chủ sở hữu về `fromGeneration` được bảo vệ bởi `expectedGeneration` + `expectedOwnerRevision` mà không ảnh hưởng đến các tenant khác |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Hoàn tác bàn giao origin cũ ở sequence-1 ban đầu trước khi bất kỳ tenant thứ hai nào tham gia |
| `omnitron --json infra ingress recover` | Hoàn tất hoặc hoàn tác một journal phát hành hoặc tiếp quản bị gián đoạn sau sự cố sập |

Để đưa một tenant vào trạng thái bảo trì trong quá trình triển khai mà không làm
gián đoạn các tenant khác, hãy giữ nguyên tên miền, TLS và `reservedPorts` của nó,
đồng thời thay thế các location bằng `[{ "path": "/", "deny": 503 }]` (phản hồi `503`,
`Retry-After: 60`, `Cache-Control: no-store`). Đối với lần di chuyển ban đầu từ một
origin dùng host-network do ứng dụng sở hữu, hãy cung cấp descriptor `takeover`
(`containerId`, `containerName`, `expectedLabels` và probe `certificateSha256` của
chứng chỉ lá dạng DER đã ghim) trong lần `validate`/`apply` đầu tiên; lệnh
`stack start --infrastructure preserve --dry-run` sẽ theo dõi tiền nhiệm đã xác minh
dưới trường `retainedIngress`. Lệnh `stack stop` đầy đủ giờ đây có thể hoàn tất việc
gỡ bỏ project gốc sau khi các route của nó đã được rút lại, xác minh generation đang
phục vụ sau đó, host proxy đang hoạt động và danh tính tiền nhiệm đã ngừng hoạt động,
đồng thời chặn việc tự động tạo lại trong quá trình dừng chưa hoàn tất. Xem
[HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-INGRESS.md).

## Gốc lưu trữ và đặt chỗ theo batch {#storage-roots-and-batch-reservations}

Các tác vụ chạy dài làm tăng kích thước volume cục bộ hoặc lưu trữ đối tượng MinIO
có thể điều phối dung lượng thông qua cơ chế đặt chỗ SQLite do controller sở hữu
thay vì tranh giành dung lượng đĩa trống. Hãy lưu danh tính hệ thống tệp cục bộ của
instance (`device` + `inode`) cho VM image, bộ nhớ nền (backing storage) và các thư
mục tạm (scratch) bằng lệnh
`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)`
(các giá trị ban đầu có thể được khởi tạo qua `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` và `OMNITRON_STORAGE_SCRATCH_ROOT`, được lưu bền
vững trong `SavedDaemonConfig.storageRoots` và không bao giờ được phơi bày trong
cấu hình RPC của daemon). Trên một master daemon được quản lý đã cấu hình các gốc
lưu trữ ảo, chính các gốc này cũng kích hoạt
[bảo vệ dự trữ metric của controller](./observability.md#metric-persistence-and-confirmation).

Ba subpath công khai cung cấp các helper dùng chung cho tiếp nhận (admission),
ngân sách dung lượng và gắn trusted-worker:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `readStorageHeadroom`,
  `storageTopology`, `storageSuccessor`, `storageRecoveryDigest`,
  `StorageJournalFullError`, cùng các kiểu
  `StorageHeadroom`, `StoragePeak`, `StoragePeakHeadroom`,
  `StorageDeclineGuard`, `StorageDeclineGuardRequest`, `StorageDeclineRelease`,
  `StorageUnapprovedDecline`, `StorageDeclineOptions`, `StorageRecoveryOptions`,
  `StorageRecoveryPermit`, `StorageRecoveryReceipt`, `StorageRecoveryGuardRequest`,
  `StorageCommitReceipt`, `StorageCommitReadOptions`,
  `StorageJobKey`, `StorageRecovery`, `StorageObligation`) — đặt trước mức tăng
  trưởng đỉnh trên các thiết bị dùng chung, các giới hạn theo điểm gắn (mount) và
  các gốc VM/backing/scratch (tính đến mức tăng `2x` trên `minio-data`), gửi từng
  batch dựa trên một bản quan sát mới (`OmnitronInfra.observeStorage`,
  `storageStatus`, `guardStorageDecline`, `guardStorageRecovery`,
  `readStorageRecovery`, `reserveStorage`, `submitStorage`, `settleStorage`,
  `acknowledgeStorageCommit`), và duy trì các ticket đang chờ xử lý xuyên suốt các
  lần khởi động lại controller. Truyền `observedSettlement: true` trên `StorageBatch`
  để yêu cầu kiểm tra bằng sâu chính xác trên ticket (`isDeepStrictEqual`) tại
  `submitStorage`/`settleStorage`, kiểm tra lại toàn bộ **mọi** hold đang hoạt động
  trước khi điều phối (thất bại nếu bất kỳ hold nào bị thay đổi trong khi bản quan sát
  mới đang chạy), và thực hiện một bản quan sát mới sau khi ghi
  (`settleStorage({ ticket, outcome, snapshot })`) khớp với chủ sở hữu và cấu trúc
  liên kết (topology) hiện tại trước khi giải phóng dung lượng (nếu một controller cũ
  bỏ qua `observedSettlement: true` trên lease trả về, `runStorageBatch` sẽ hủy bỏ
  đặt chỗ chưa gửi và trả về `{ state: 'reconcile', batch }` thay vì fallback sang
  thao tác ghi không được bảo vệ). Gọi `readStorageHeadroom(authority, policy, observation)`
  (tùy chọn truyền thêm tham số thứ 4 `peak: StoragePeak`) để tính toán khoảng dung
  lượng dự trữ cơ sở thụ động đã kiểm tra chủ sở hữu (`StorageHeadroom`) hoặc khoảng
  dung lượng dự trữ kết hợp mức đỉnh dự kiến (`StoragePeakHeadroom`, bao gồm
  `requiredBytes`, `deficitBytes` và `fitsPeak`) bằng chính mô hình ngân sách pool như
  lúc tiếp nhận mà không làm mới inventory hay đặt chỗ trước
  (`storageStatus({ ...scope, headroom: snapshotId })` gắn `StorageStatus.headroom`
  với snapshot do chủ sở hữu giữ và đường cơ sở hold trực tiếp). Dùng
  `storageTopology(snapshot)` và `storageSuccessor(previous, successor)` để kiểm tra
  các khóa topology và xác thực các epoch thực thi mới hơn qua các lần chuyển đổi
  instance. Các batch có phiên bản gửi `jobVersion` 64 ký tự hex và `withdrawalDigest`
  trên `reserveStorage` (yêu cầu `snapshot.readyDecline === true` khi `withdrawalDigest`
  được thiết lập) và xác minh `outstandingVersionDigest`, `withdrawalDigest` cùng
  `outstandingTopology` qua `storageStatus` sau cả `reserveStorage` lẫn `submitStorage`
  trước khi nhận/thực thi hoặc tất toán; khi `withdrawalDigest` được thiết lập, việc
  từ chối do dung lượng (`paused_capacity` bao gồm `insufficient` / `expired`), thiếu
  `observedSettlement: true` trên lease trả về, hoặc ticket hết hạn trước khi điều phối
  sẽ giữ lại đặt chỗ và trả về `{ state: 'reconcile', batch }` cho đến khi `declineReady`
  xác minh việc rút lại và tăng revision. Trước khi chuẩn bị khởi động lại runtime, giữ
  trạng thái rollback hoặc bàn giao backend, `OmnitronDaemon` gọi
  `StorageAdmission.assertDrained()` và từ chối bàn giao trong khi vẫn còn bất kỳ
  storage hold, decline guard hoặc recovery guard đang hoạt động, hoặc bất kỳ tất toán
  `retainCommit` chưa được xác nhận (`commits.pending`) nào chưa xử lý xong. Sau khi bị
  mất phản hồi, hãy đối soát qua `OmnitronInfra.storageStatus` trước khi tất toán hoặc
  gửi lại.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`, `RuntimeCopyRefused`) — tính toán mức dự trữ
  cho từng hệ thống tệp (1/64 dung lượng, giới hạn trong khoảng 1–8 GiB) và khoảng
  trống ghi của MinIO (mức sàn 1% cộng thêm 1 GiB cho các part chưa rõ kích thước hoặc
  `2x` cho các part đã biết kích thước), đồng thời cung cấp `RuntimeCopyRefused`
  (`kind: 'runtime-copy-refused'`) được phát ra bởi `omnitron --json backend install`
  khi các bước kiểm tra dự trữ từ chối trước khi tạo bản sao. Mục
  **Containers → Check space** trên Console và lệnh `omnitron doctor --volumes-only`
  cũng đọc cùng các mức biên này.
- **`@omnitron-dev/omnitron/storage-bootstrap`** (`startStorageBootstrap`,
  `StorageBootstrapOptions<Approval>`, `StorageExecutor<Approval>`) — khởi chạy một
  `BootstrapProcess` đơn instance chuyên dụng **mới** bên trong tiến trình chủ sở
  hữu đáng tin cậy và gắn một `StorageExecutor` single-claim vào instance Titan đã
  cài đặt mà không tham gia vào worker hiện có hoặc tự dò tìm executor từ các export
  của worker hay cấu hình. Xác thực chặt chẽ đối tượng tùy chọn gồm 9 khóa
  (`bootstrapPath` là entry đang hoạt động ban đầu, `processName`, `definitionName`
  tùy chọn khi alias bản phát hành khác với `defineSystem().name`, hàm tạo `root`
  chính xác, `InstalledRuntimeContext` đã được xác minh trực tiếp với
  `entry.mode === 'bootstrap'`, `executor` single-claim, `approval` không nullish,
  `recoveryId` tùy chọn, và hàm kiểm tra trạng thái sống/lease `current()` được gọi ở
  mọi ranh giới khởi động). Từ chối chế độ standby, `requestOnly`,
  `activation: 'after-ready'`, `portOffset`, `bundledModulePath`, các pool đa
  instance hoặc trường hợp thiếu hook `afterCreate`. Chạy
  `executor.prepareAttachment(app, root, approval, recoveryId)` trước
  `afterCreate(app, ModuleClass)`, luôn gọi `cancel()` trong khối `finally` và chờ
  `attached` khi `{ staged: true }`, chỉ giữ executor mở khi đã xác nhận
  `attached === true`, đồng thời đảm bảo dọn dẹp đóng một lần mang tính lũy đẳng
  (idempotent) khi bị từ chối, thất bại hoặc gọi `shutdown()`.

### Các tác vụ lưu trữ tin cậy và nhật ký cục bộ giới hạn dung lượng {#trusted-storage-jobs}

Đối với các bộ lập lịch tin cậy cần duy trì trạng thái qua các sự cố sập worker mà không thực thi trùng lặp hoặc giải phóng dung lượng đã đặt trước quá sớm, hãy ghép nối `openStorageJournal` với `bindStorageJob` (xem [storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/docs/storage-jobs.md)):

- **Ghim chính sách (`StorageJobPolicy`) & kiểm tra độ phủ trước (`doctor --storage-job`)**:
  ghim `project`, `stack`, `job`, `expectedOwner`, tối đa `32` cặp đích `(service, role)` duy nhất (`role` thuộc `'postgres-data' | 'postgres-wal' | 'minio-data'`, `containerId` 64 ký tự hex, `startedAt`, đường dẫn `mount` tuyệt đối, `maxBytes` dương) và tùy chọn `maxScratchBytes`. Bất kỳ mục ghim `'postgres-data'` nào cũng yêu cầu một mục ghim `'postgres-wal'` tương ứng cho cùng `service` (và ngược lại). Chạy `omnitron --json doctor --storage-job <policy.json>` (`<= 128 KiB`, thuộc sở hữu của tiến trình gọi, không có liên kết hay quyền ghi cho nhóm/mọi người; loại trừ lẫn nhau với `--compare-volumes`) để xác minh độ phủ của chính sách thông qua một lần gọi `OmnitronInfra.observeStorage()` mà không đặt trước dung lượng hay gửi thao tác ghi (`data.jobCoverage` với số thứ tự đích bắt đầu từ 1, `'scratch'`, `writeVerified: false`, và phát hiện `infra.storage-job` nếu độ phủ chưa đầy đủ).
- **Các bất biến của runtime và hệ thống tệp (`openStorageJournal`)**: nạp `node:sqlite` theo cơ chế trì hoãn và yêu cầu **POSIX + `node:sqlite` có `enableDefensive` và `StatementSync.prototype.iterate`** (mức cơ sở đã kiểm thử: **Node.js 24.13.0**). Đường dẫn nhật ký phải là đường dẫn chính tắc không có symlink nằm bên trong thư mục quyền `0700` thuộc sở hữu của `process.getuid()`, với tệp liên kết đơn quyền `0600` (khuyến nghị `umask 077`) và một khóa `integrityKey` 32 byte ổn định được lưu bên ngoài SQLite (được xóa về 0 khi gọi `close()`). Truyền `create: true` **một lần duy nhất** khi cấp phát ban đầu và bỏ qua ở các lần khởi động thông thường. Toàn bộ siêu dữ liệu và bản ghi theo từng khe được đệm cố định độ dài và niêm phong bằng HMAC-SHA256 để các cập nhật kết thúc không bao giờ làm phình cơ sở dữ liệu khi đạt ngưỡng dung lượng và không có ID nghiệp vụ, chủ sở hữu, điểm gắn kết hay mã băm dạng văn bản thuần nào xuất hiện trên đĩa.
- **Dung lượng giới hạn (`StorageJournalFullError`)**: `maxEntries` mặc định là `1024` ID trong suốt vòng đời (bao gồm cả các mục đã tất toán và đã hoàn tác). `store.capacity()` báo cáo `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }` — tại `maxEntries = 1024`, `maxDatabaseBytes` là `8.25 MiB` (`(maxEntries + 32) * 8192`), `settlementReserveBytes` là `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`), và `quotaBytes` là `25.75 MiB`. Việc dùng hết hạn mức ID hoặc hạn mức hệ thống tệp sẽ ném ra `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`, `reason: 'limit' | 'storage'`).
- **Thực thi, rút lui và khôi phục có rào chắn**: chỉ gọi `store.approve(approval)` cho một thao tác được ủy quyền chưa từng xuất hiện trước đó, lưu bền vững `StorageJobKey` được trả về và chạy `jobs.run(key.id)`. `run(id)` sử dụng `observedSettlement: true`, xác minh chủ sở hữu hiện tại, phiên bản tác vụ đã lưu, bằng chứng rút lui và cấu trúc liên kết lưu trữ trước khi thực thi, đồng thời trả về `{ state: 'reconcile', batch }` khi có bất kỳ kết quả nào chưa chắc chắn. Sau khi khởi động lại, hãy mở lại nhật ký mà không truyền `create: true`, xác minh `store.matchesApproval(reconstructed, savedKey)` và gọi `jobs.reconcile(savedKey.id)` — `reconcile` không bao giờ đặt trước, gửi hoặc thực thi công việc mới và không bao giờ gọi `approve()`.
  - **`StorageApproval.evidence` & tra cứu nghĩa vụ/quyền đòi hỏi ở chế độ chỉ đọc**: đính kèm tùy chọn `evidence: { proofSha256, review }` (cả hai đều là chuỗi SHA-256 64 ký tự hex viết thường) để gắn các phê duyệt với lược đồ `'storage-job/2'` (`+192` byte khe dự trữ, bắt buộc khớp nguyên văn trong `matchesApproval`; các phê duyệt cũ vẫn giữ `'storage-job/1'`). Sử dụng `store.readObligation(id, authority)` (`authority`: `storageStatus` + `observeStorage`) để kiểm tra một `StorageObligation` có bằng chứng nhưng chưa được giải quyết (bao gồm các lượt đặt trước đã hết hạn nhưng còn tồn đọng) mà không phát hành, nhận quyền, gửi hay tất toán, và dùng `store.readClaim(key, approval)` để lấy ảnh chụp nhanh cục bộ `{ deadlineMs, dispatched }` ngay cả sau khi chủ sở hữu đã đóng phiếu (việc hết hạn không bao giờ xóa bỏ quyền đòi hỏi và không giá trị nào trong hai giá trị đó chứng minh được việc commit ở tầng ứng dụng).
  - **Các lớp bảo vệ từ chối trước phê duyệt (`OmnitronInfra.guardStorageDecline` & `TrustedJournal.declineUnapproved`):** khi từ chối một ứng viên trước khi `approve()` được ghi nhận, hãy xin một khóa loại trừ không gian tên bền vững thông qua `guardStorageDecline` (`StorageDeclineGuard`, gắn với `attemptId`, `guardId`, `owner`, `revision`, `versionDigest`, `topology` và `guardBinding` SHA-256), chặn `reserve`, `submit`, `declineReady` và bàn giao chủ sở hữu cho đến khi được giải phóng với `result: 'declined-unapproved' | 'approval-won'` và `receiptDigest` (hoặc được thu hồi theo `recovery: { successor, fenceDigest }`). Trong nhật ký cục bộ, `store.unapprovedKey(input)`, `store.declineUnapproved(input)` (ghi trạng thái kết thúc `'storage-job/declined-unapproved/1'` vào cùng khe nhật ký để cạnh tranh nguyên tử với `approve()`) và `store.readUnapprovedDecline(input)` dùng để ghi nhận và xác nhận các lượt từ chối trước phê duyệt ngay cả khi bị mất phản hồi.
  - **`store.declineReady(options: StorageDeclineOptions)`**: chuyển trạng thái một mục `'ready'` chưa được nhận quyền sang `'withdrawn'` (`StorageJobEntry['state']`) một cách nguyên tử, kiểm tra `storageStatus({ ...scope, declineId })` (`declineCheck: { id, released, sampledAfterMs }`), yêu cầu giá trị `measuredAt` của quan sát rút lui phải lớn hơn hẳn `sampledAfterMs` (đồng hồ của chủ sở hữu), ràng buộc bất kỳ lớp bảo vệ `approval-won` nào trước đó thông qua `release?: Readonly<StorageDeclineRelease>`, gửi `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` và chỉ trả về `true` sau khi xác nhận bộ điều khiển đã ghi nhận `declined` tại `revision + 1` mà không có biên nhận ứng dụng (`StorageJobJournal.withdrawalDigest?` cung cấp mã băm bằng chứng). Nếu thiếu xác nhận hồi đáp, nghĩa vụ vẫn ở trạng thái mở.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)` & cấp phát phiên khôi phục độc quyền (`guardStorageRecovery` / `readStorageRecovery`)**: tất toán khẩn cấp một lần thử duy nhất cho một tác vụ đã có phiên bản, đã gửi, đã hết hạn và được chứng minh đã commit sau sự cố mất chủ sở hữu ngoài dự kiến, dưới quyền thực thi `successor` mới hơn hẳn (epoch cao hơn và mã băm chính sách gốc giống hệt). Yêu cầu `readFence(key)` trả về một `StorageRecovery` (`outcome: 'committed'`, `successor`, `fenceDigest` 64 ký tự hex, cộng với `permitDigest` khi một phiên khôi phục đã được cấp phát), hai quan sát mới sau khi phiếu hết hạn dưới quyền `successor`, cấu trúc liên kết lưu trữ không thay đổi, và ghi nhận một ngưỡng sàn `minimumEpoch` bền vững vào sổ cái. Khi phiên tiếp nhận được tạo trong quá trình khôi phục, hãy lưu bền vững một UUIDv4 mới và đầy đủ `StorageRecoveryPermit` (bao gồm `effectDigest` SHA-256 viết thường và `sessionDigest` đầy đủ độ chính xác) trước khi gọi `OmnitronInfra.guardStorageRecovery({ action: 'acquire', permit })`, xác nhận `state: 'assigned'` và `storageRecoveryDigest(permit)` thông qua `readStorageRecovery(permit)`, gắn `permitDigest` trong `readFence(key)` và truyền `permit` cho `store.recoverCommitted` (yêu cầu một quan sát muộn hơn hẳn `recoveryAcquiredMs`), xác nhận `state: 'settled'`, lưu bền vững tại bên tiếp nhận, rồi giải phóng bằng `{ action: 'release', permit, recovery, snapshot }` sử dụng một quan sát mới sau khi tất toán cho đến khi `readStorageRecovery(permit)` báo cáo `state: 'released'`. Trong khi một lớp bảo vệ khôi phục đang hoạt động, các thao tác tiếp nhận, lớp bảo vệ từ chối, `declineReady` (`declineCheck` bị giữ lại) và bàn giao chủ sở hữu đều bị chặn, còn các tiến trình đọc khôi phục đồng thời giữ trạng thái thụ động.
  - **Biên nhận commit lưu giữ lại (`retainCommit: true`, `store.readCommitted`, `acknowledgeStorageCommit`)**:
    kích hoạt trên một nhật ký **mới** bằng cách đặt `retainCommit: true` trên cả `StorageJobPolicy` và `openStorageJournal` (làm thay đổi dấu niêm phong chính sách và phiên bản tác vụ; yêu cầu `snapshot.commitReceipts === true` và `StorageApproval.evidence` có `proofSha256` + `review`). Bộ điều khiển dự trữ 1 trong **256** khe commit dùng chung cho các lượt giữ đang xử lý và các lượt tất toán chưa được xác nhận (`paused_capacity` với `reason: 'busy'`, `resource: 'commit limit'` khi đầy, không đẩy bỏ mục cũ; việc hoàn tác hoặc hủy sẽ giải phóng khe, trong khi một lượt commit thông thường sẽ thay thế nguyên tử khe đó bằng mã băm tất toán và chặn `assertDrained()` cho đến khi được xác nhận). Ngay cả sau khi một lô mới bắt đầu hoặc sau khi chủ sở hữu sập (với một quyền cấp `successor` tường minh), `store.readCommitted({ key, approval, authority, successor? })` thực hiện hai lượt kiểm tra `storageStatus` thụ động khớp chính xác khóa (không làm biến đổi mẫu dung lượng mới nhất) cộng với hai lượt kiểm tra `readReceipt` độc lập và trả về `{ key, outcome: 'committed', settledRevision, successor?, proofSha256, review }`. Hãy commit giao dịch ứng dụng cục bộ trước, rồi gọi tuần tự `authority.acknowledgeStorageCommit(receipt)` (chỉ lặp lại đúng ACK cuối cùng cho mỗi phạm vi sau khi mất phản hồi).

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

## Các ràng buộc hạ tầng lưu giữ lại {#retained-infrastructure-bindings}

Khi di trú một stack khỏi hạ tầng do máy chủ sở hữu kiểu cũ (`postgres`, `minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`) chạy qua Unix socket cục bộ như một giao thức lưu ký tường minh sử dụng niêm phong hai chiều Ed25519 + X25519 ECDH-ES/A256GCM:

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron retained-bindings identity` | In danh tính khóa công khai của bên lưu ký để niêm phong hai chiều |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Phê duyệt một phiếu ràng buộc cũ đã xem xét khớp với chính xác mã băm khai báo của nó |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Niêm phong hoặc áp dụng một gói ràng buộc đã phê duyệt vào một tệp đầu ra mới |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Thu hồi một phiếu ràng buộc đã phê duyệt trước đó |

## Bề mặt CLI {#cli-surface}

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron infra up` | Cấp phát toàn bộ hạ tầng |
| `omnitron infra down` | Dừng và gỡ bỏ các container độc lập thuộc sở hữu theo ID Docker đã quan sát được của chúng. Các volume của chúng được giữ lại. Cờ `--volumes` cũ sẽ trả về lỗi. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Bảng kiểm kê máy chủ cục bộ hoặc các container đã quan sát và cấu hình của stack được chọn |
| `omnitron infra logs [service] [-f] [-n N]` | Theo dõi phần cuối nhật ký container |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Mở shell PostgreSQL của stack cục bộ hoặc chạy SQL một lần. Lệnh trả về mã thoát của trình khách. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Mở shell Redis của stack cục bộ hoặc thực thi một lệnh Redis trong cơ sở dữ liệu được chọn. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Xem trước, thực thi hoặc kiểm tra các lượt di trú cho một stack đã đăng ký (bao gồm các lượt di trú bản phát hành cục bộ đã chuẩn bị sẵn với `--release --ledger`) hoặc chạy các kịch bản di trú workspace độc lập theo thứ tự phụ thuộc. Xem [Di trú cơ sở dữ liệu](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Tạo lại các container độc lập thuộc sở hữu và tái sử dụng các volume hiện có của chúng. |

Khi nhiều stack có cùng một dịch vụ trên một máy chủ, hãy chọn tường minh stack sở hữu. CLI đối chiếu các nhãn project và stack rồi mở container đã kiểm tra theo ID. Nếu thiếu cơ sở dữ liệu ứng dụng theo phạm vi, lệnh sẽ kết thúc với lỗi. Đối với stack từ xa, hãy mở terminal trên node của stack đó và chạy lệnh tại đó.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Tài liệu tham khảo đầy đủ: [CLI / Hạ tầng](./cli.md#infrastructure).

## Các chế độ lỗi {#failure-modes}

| Triệu chứng | Nguyên nhân | Cách khắc phục |
| ------- | ----- | --- |
| Ứng dụng bị kẹt ở trạng thái "waiting for infrastructure" | Dịch vụ quan trọng không khỏe (unhealthy) hoặc bị hết thời gian chờ | Chạy `omnitron infra status` để kiểm tra; tăng giá trị `startupTimeout` |
| `omnitron infra up` báo xung đột cổng | Hai stack cùng cạnh tranh một cổng | Sử dụng `portOffsets` trong cấu hình của stack |
| Reconciler liên tục tạo lại container | Image đã thay đổi nhưng cache bị cũ | Chạy `docker pull` hoặc `omnitron infra reset` |
| Xuất hiện biến môi trường ảo (phantom) trong ứng dụng | Khai báo dịch vụ cũ chưa được dọn dẹp | Tiến trình dọn dẹp phantom tự động xử lý; chạy lại sau khoảng thời gian lưu giữ |
| Kiểm tra trạng thái thành công nhưng ứng dụng không thể kết nối | Tường lửa mạng / không khớp mạng Docker | Xác minh container đang nằm trên đúng mạng; kiểm tra `omnitron infra logs <service>` |

## Những cách làm cần tránh {#anti-patterns}

- **Ghi cứng `DATABASE_URL` trong mã nguồn ứng dụng.** Toàn bộ mục đích của
  hệ thống con này là để chèn (inject) biến đó vào. Hãy đọc từ `process.env.DATABASE_URL`.
- **Bỏ qua `critical: true` trên các dịch vụ thiết yếu.** Nếu không có nó,
  ứng dụng sẽ khởi động trước khi cơ sở dữ liệu sẵn sàng và bị sập
  ngay lập tức. Giá trị mặc định là `true`; hãy giữ nguyên.
- **Dùng chung một thực thể `redis` giữa môi trường dev và staging mà không thiết lập
  độ lệch DB.** Không gian khóa (keyspace) sẽ bị xung đột. Hãy sử dụng `portOffsets` và
  `redisDbOffset`.
- **Dùng lệnh reset container để xóa dữ liệu cơ sở dữ liệu.** Lệnh reset vẫn giữ lại các named volume. Hãy sử dụng quy trình bảo trì đã được rà soát của chính cơ sở dữ liệu đó để thay đổi nội dung bên trong.
- **Nhúng bí mật dưới dạng chuỗi nguyên văn trong các mẫu biến môi trường.** Hãy sử dụng
  mẫu `${secret:X}`; daemon sẽ giải mã tại thời điểm chèn biến.
- **Bỏ qua bộ phân giải để tự viết Docker compose thủ công.**
  Việc sai lệch so với `omnitron.config.ts` sẽ khiến reconciler chạy lặp lại liên tục.

## Kiểm tra mức độ sẵn sàng trước khi cấp phát {#readiness-before-provisioning}

Hãy sử dụng `omnitron stack diagnose <project> <stack>` hoặc **Stacks → Diagnose** trước khi
khởi động một môi trường. Đây là thao tác quan sát, không phải là chạy thử (dry-run) các
hook của ứng dụng. Lệnh này phân giải kế hoạch hạ tầng cục bộ bằng chính bộ phân giải
như khi cấp phát, mà không giữ chỗ cổng hay đăng ký chủ sở hữu mới.

Các yêu cầu về cơ sở dữ liệu và bucket được suy luận tự động vẫn được bảo toàn ngay cả khi có
cấu hình ghi đè cổng hoặc thông tin xác thực tường minh. Các khai báo xung đột cho cùng một container sẽ khiến
kế hoạch bị từ chối thay vì âm thầm chọn đặc tả của ứng dụng đầu tiên.
Một preset dịch vụ không hợp lệ sẽ làm quá trình phân giải thất bại thay vì quay về dùng một
kế hoạch cũ khác. Xem [báo cáo mức độ sẵn sàng trên Console](./console.md#stacks) để biết phạm vi kiểm tra và
[mã thoát CLI](./cli.md#stack-management) cho các tác vụ tự động hóa.

## Xem thêm {#see-also}

- [Cấu hình](./configuration.md) — nơi khai báo `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Tài liệu tham khảo dịch vụ](./services-reference.md) — các phương thức của `OmnitronInfra`
- [Kiến trúc](./architecture.md#infrastructure-subsystem) — vị trí của thành phần này trong hệ thống
