---
sidebar_position: 8
id: "vi/omnitron/infrastructure"
slug: "/vi/docs/omnitron/infrastructure"
title: "Hạ tầng"
description: "Cấp phát khai báo Postgres / Redis / S3 / container tùy chỉnh."
locale: "vi"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "c25c763c21affd96"
---

# Hạ tầng {#infrastructure}

Omnitron xem hạ tầng là **các phụ thuộc khai báo của ứng dụng**. Mỗi ứng dụng khai báo những gì nó cần (một cơ sở dữ liệu Postgres, một phiên bản Redis, một daemon blockchain tùy chỉnh, hay bất cứ thứ gì). Stack sở hữu sẽ cấp phát các dịch vụ còn thiếu, phân giải tham số kết nối và tiêm chúng khi ứng dụng khởi động. Một phân bổ node hoặc stack được quản lý từ bên ngoài sẽ sử dụng cấu hình kết nối tường minh mà không cấp phát thêm bản sao nào khác của các dịch vụ đó.

Sử dụng [không gian làm việc topology](./topology.md) để kiểm tra các vị trí đặt và liên kết. Việc sửa chữa liên node, đặt dịch vụ theo tài nguyên và khôi phục dữ liệu tuân theo [thiết kế control-plane](./resilient-control-plane.md); chỉ riêng việc cấp phát container không tự triển khai các bảo đảm đó.

Đã đối chiếu với `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — dịch vụ điều phối
- `service-resolver.ts` — chọn provider phù hợp cho từng stack
- `container-runtime.ts` — Docker provider
- `stack-infra-manager.ts` — vòng đời theo từng stack
- `server-registry.ts` — registry kết nối bare-metal
- `config-normalizer.ts` — xác thực schema
- `host-ingress.service.ts` — vòng đời host ingress dùng chung
- `host-ingress-config.ts` — cấu hình host gateway
- `infrastructure-gate.ts` — rào cản sẵn sàng (chặn ứng dụng khởi động cho đến khi các phụ thuộc khỏe mạnh)
- `phantom-endpoint-janitor.ts` — dọn dẹp các phân giải đã chết
- `presets/` — các preset tích hợp sẵn (postgres, redis, minio, openresty, tor)
- `runtime/` — các hợp đồng runtime của provider
- `types.ts` — các kiểu công khai
:::

## Hai tầng khai báo {#two-layers-of-declaration}

| Tầng | Nội dung khai báo | Vị trí |
| ---- | ----------------- | ------ |
| **Hệ sinh thái** | Những dịch vụ nào tồn tại cho toàn bộ dự án | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Ứng dụng** | Ứng dụng cụ thể này cần những gì | `config/default.json` → `omnitron: { ... }` |

Tầng hệ sinh thái nói "chúng tôi chạy Postgres ở cổng 5432 với các cơ sở dữ liệu này"; tầng ứng dụng nói "tôi cần truy cập vào cơ sở dữ liệu `main` với các biến môi trường này". Bộ phân giải sẽ nối hai tầng lại với nhau.

## Quyền sở hữu hạ tầng {#infrastructure-ownership}

Việc phát hiện phụ thuộc trả lời câu hỏi ứng dụng cần gì. Nó không cấp quyền cho mọi node được phép cấp phát phụ thuộc đó hoặc chạy migration của nó. Trường `infrastructureOwnership` của stack khai báo trách nhiệm đó:

| Chế độ | Trách nhiệm |
| --- | --- |
| `stack` (mặc định) | Stack gộp các yêu cầu đã phát hiện với các khai báo hạ tầng, cấp phát dịch vụ và sở hữu các migration của chúng |
| `controller` | Một phân bổ node cục bộ được tạo sinh khởi chạy các ứng dụng bằng cấu hình kết nối do controller cung cấp; `managedOrigin` của nó xác định dự án/stack nguồn |
| `external` | Stack khởi chạy các ứng dụng dựa trên các dịch vụ hiện có được cấu hình tường minh; một operator bên ngoài sở hữu việc cấp phát và migration |

Các phân bổ được tạo sinh bao gồm cả hai trường cùng lúc:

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

Controller vẫn chịu trách nhiệm đối với hạ tầng của stack nguồn. Việc khởi động lại phân bổ node của nó không được diễn giải lại các yêu cầu của ứng dụng thành các container `sample/deployed` mới, không thay thế các endpoint cơ sở dữ liệu/Redis mặc định hay chạy lại migration. Phân bổ được tạo sinh vẫn giữ lại cấu hình ứng dụng đã phân giải và liên kết nguồn tường minh của nó. Cơ chế này chi phối các giai đoạn cấp phát và migration của Omnitron; các hook khởi động do ứng dụng sở hữu vẫn tuân theo cấu hình riêng của ứng dụng và phải tôn trọng cùng chính sách sở hữu đó.

Các chế độ không sở hữu chỉ áp dụng cho các phân bổ ứng dụng cục bộ, không áp dụng cho stack từ xa/cluster của controller. Chúng từ chối các khai báo hạ tầng cấp stack và `serviceOverrides`, đồng thời bỏ qua các giá trị mặc định của hệ sinh thái thuộc về các stack khác; hãy cung cấp kết nối ứng dụng một cách tường minh. Một stack sở hữu vẫn có thể sử dụng ghi đè bên ngoài theo từng dịch vụ khi chỉ một số phụ thuộc là bên ngoài. Chẩn đoán quyền sở hữu phân biệt các trường hợp này với tình trạng Docker daemon không khả dụng. Trạng thái sẵn sàng bên ngoài vẫn là **unknown** cho đến khi khả năng truy cập endpoint, thông tin xác thực và schema được xác minh bằng các bước kiểm tra phù hợp; việc bỏ qua bước cấp phát không phải là bằng chứng cho thấy cơ sở dữ liệu đã sẵn sàng.

Việc làm mới quyền sở hữu có thể giải phóng các trình giám sát trong tiến trình đã lỗi thời khi một stack chuyển sang không sở hữu. Nó không dừng hoặc xóa container, không thay đổi volume hay chạy migration. Một phân bổ cũ có `managedOrigin` nhưng không có chế độ sở hữu tường minh sẽ thất bại an toàn (fail closed) cho đến khi được di trú. Một cấu hình được tạo sinh cũ chưa liên kết không thể được nhận diện chỉ từ tên của nó; nó cần một liên kết nguồn đã được kiểm định và runtime tương thích. Trình tạo mới không sửa hồi tố cho các node đang chạy.

Việc dừng bảo trì bằng `--keep-infrastructure` cũng giữ lại một chính sách bảo toàn bền vững. Lệnh khởi động bảo toàn đã được rà soát sẽ kiểm tra lại các tài nguyên native hiện có mà không cấp phát lại hay chạy lại phần thiết lập và migration. Khởi động thông thường và tự động khởi động không thể bỏ qua chính sách đó. Hãy làm theo [hướng dẫn rà soát khởi động bảo toàn](./cli.md#restart-with-preserved-infrastructure) khi khôi phục bản phát hành được giữ lại; chỉ chọn đối soát được rà soát riêng khi các thay đổi đó là có chủ đích.

## Trạng thái sẵn sàng bao gồm cả thiết lập dịch vụ bắt buộc {#readiness-includes-required-service-setup}

Một container đang chạy, một đầu dò sức khỏe native thành công và quá trình thiết lập dịch vụ đã hoàn tất là ba sự kiện tách biệt. Omnitron lưu giữ cả ba. Một preset có `postProvision` phải hoàn tất thành công trước khi hạ tầng chuyển sang trạng thái sẵn sàng. Việc tạo cơ sở dữ liệu PostgreSQL cùng các extension bắt buộc, và việc tạo bucket MinIO với quyền truy cập ẩn danh bị tắt, là các bước thiết lập bắt buộc. Thành công một phần không cho phép stack báo cáo trạng thái sẵn sàng; thông tin chẩn đoán sẽ chỉ ra khai báo bị lỗi.

Sử dụng `omnitron infra status --stack <project>/<stack>` hoặc `omnitron stack status <project> <stack>` để xem trạng thái thiết lập và lý do. Console hiển thị cùng bằng chứng đó trong mục Containers và hạ tầng stack. Cột sức khỏe Docker vẫn là kết quả của đầu dò native; nó có thể hiển thị `healthy` ngay bên cạnh một thiết lập bị lỗi. `pending` nghĩa là quá trình thiết lập chưa hoàn tất, `ready` xác nhận đã hoàn tất cho thế hệ container được quan sát, và `failed` kèm theo lý do. Khi thiếu quan sát thiết lập thì trạng thái là **chưa được xác minh**; một daemon cũ hơn hoặc danh sách chỉ có thông tin native không thể chứng minh thiết lập đã thành công. Khi daemon cục bộ không khả dụng, lệnh `infra status` không giới hạn phạm vi sẽ gắn nhãn dữ liệu chỉ có thông tin native.

Khi không có `--stack`, bảng kiểm kê bao phủ máy hiện tại. Với `--stack example/dev`, controller sẽ phân giải dự án và stack công khai, sau đó chọn các container cục bộ theo nhãn quyền sở hữu đã đăng ký của chúng. Đối với stack từ xa hoặc cluster, câu trả lời đến từ các node của nó. Một node báo cáo không có dịch vụ nào được phân biệt riêng với một node không báo cáo bảng kiểm kê của nó. Độ phủ theo từng node không đầy đủ sẽ trả về mã thoát khác 0 và giữ nguyên các hàng từ các node có phản hồi. Nếu controller không thể phân giải stack được yêu cầu, lệnh sẽ báo lỗi.

Thiết lập bị lỗi sẽ được thử lại với khoảng lùi có giới hạn trong khi sức khỏe native còn cho phép. Việc này không khởi động lại một container vốn đang khỏe mạnh. Danh tính container mới, thời gian khởi động lại hoặc các khai báo thiết lập thay đổi sẽ làm mất hiệu lực xác nhận trước đó. Quá trình chuyển giao backend vẫn bảo toàn các quan sát; việc thăm dò native không thể xóa trạng thái thiết lập bị lỗi. Một backend cũ hơn sẽ không thực thi các chẩn đoán thiết lập mới này sau khi rollback.

Các hook preset tùy chỉnh phải có tính lũy đẳng (idempotent) và ném lỗi khi bất kỳ bước bắt buộc nào thất bại. Các extension PostgreSQL phải tồn tại trong image đã chọn. Các lần thử lại thiết lập MinIO sẽ khôi phục `anonymous=none` ngay cả đối với bucket được tạo bởi cấu hình cũ hơn. Lỗi thiết lập sử dụng chẩn đoán của Titan và ẩn các thông tin xác thực dịch vụ đã biết trước khi giới hạn độ dài văn bản. Kết quả sẵn sàng của hạ tầng không chứng thực cho các migration schema của ứng dụng, các dịch vụ bên ngoài hay sức khỏe đầu-cuối của ứng dụng; những phần đó có các bước kiểm tra riêng.

Bài kiểm tra hồi quy native `node test/runtime/preset-readiness.mjs dist` (chạy từ `apps/omnitron` sau khi build) yêu cầu các image preset PostgreSQL và MinIO đã được cache sẵn. Nó chỉ tạo các container riêng tư không có mạng hoặc cổng công khai, với CPU/bộ nhớ giới hạn và dữ liệu lưu trên bộ nhớ, đồng thời xóa chính xác các container đó sau khi hoàn tất.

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

- **Dạng viết tắt preset** — `{ preset: 'postgres', config?: {...} }`. Preset registry sẽ mở rộng thành một `IServiceRequirement` đầy đủ.
- **Yêu cầu đầy đủ** — đối tượng `IServiceRequirement` trực tiếp cho các dịch vụ tùy chỉnh.

### Các preset tích hợp sẵn {#built-in-presets}

| Preset | Loại | Cổng mặc định | Ghi chú |
| ------ | ---- | ------------- | ------- |
| `postgres` | cơ sở dữ liệu | `5432` | Có thể cấu hình extension, cơ sở dữ liệu, phiên bản |
| `redis` | bộ nhớ đệm | `6379` | Có thể cấu hình chính sách maxmemory |
| `minio` | lưu trữ | `9000` (API), `9001` (console) | Bucket, hạn mức (quota), công khai/riêng tư |
| `openresty` | gateway | `8080` | Mount `configDir`, Lua hỗ trợ tải lại nóng |
| `tor` | daemon | có thể cấu hình | Hỗ trợ dịch vụ ẩn (hidden service) |

Các preset được đánh phiên bản: việc nâng phiên bản omnitron có thể thay đổi giá trị mặc định của preset, nhưng mỗi dự án sẽ ghim cấu hình hệ sinh thái riêng của mình.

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

Bộ phân giải sẽ gộp phần này với khai báo cấp hệ sinh thái và tạo ra phần tiêm biến môi trường cho từng ứng dụng.

### Giá trị boolean viết tắt {#shorthand-booleans}

| Khai báo | Tác dụng |
| -------- | -------- |
| `"database": true` | Tự động tạo một cơ sở dữ liệu cho ứng dụng này trong Postgres dùng chung; tiêm `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Gợi ý dialect (kiến trúc preset hỗ trợ các lựa chọn thay thế; hiện tại chỉ có `postgres` được tích hợp sẵn) |
| `"redis": true` | Tự động gán một chỉ mục Redis DB trong container Redis dùng chung; tiêm `REDIS_URL` |
| `"s3": true` | Bucket mặc định trên MinIO dùng chung (được build từ MinIO Dockerfile đi kèm trừ khi được ghim qua `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket được đặt tên kèm hạn mức (quota) |

`database.dedicated` và `redis.dedicated` tồn tại trên interface TypeScript để tương thích trong tương lai nhưng **không được đọc** bởi bộ phân giải — mọi ứng dụng trong một stack đều dùng chung một container PostgreSQL (các cơ sở dữ liệu riêng biệt) và một container Redis (các chỉ mục DB riêng biệt). Hãy sử dụng một stack riêng hoặc một host `serviceOverrides.external` tường minh khi ứng dụng yêu cầu máy chủ tách biệt.

### Hạ tầng tùy chỉnh {#custom-infrastructure}

Đối với các ứng dụng cần hạ tầng ngoài các preset có sẵn, hãy khai báo đầy đủ một `IServiceRequirement` dưới `infrastructure: { <name>: {...} }`.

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

Ứng dụng sẽ nhận nguyên văn `SEARCH_URL=http://localhost:9200` và `SEARCH_API_KEY=<decrypted value>` khi khởi động.

### Chế độ mạng {#network-modes}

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

Thiết lập `networkMode` ở cấp stack hoặc thông qua biến môi trường; bộ phân giải sẽ chọn biến thể tương ứng. Khi một ghi đè cấp stack chuyển đổi `networkMode` trên một dịch vụ vốn đã khai báo `networkMode` mặc định, cần phải có một biến thể được khai báo cho bộ cấp phát đang hoạt động (`docker` hoặc `bareMetal`), và mọi trường lệnh hoặc mẫu có mặt trong khối cơ sở (`command`/`entrypoint` cho Docker; `unitTemplate`/`configTemplate`/`installCommand` cho bare-metal) phải được cung cấp tường minh bởi biến thể hoặc phần ghi đè thay vì âm thầm kế thừa lệnh của mạng ban đầu.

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

**Cổng hạ tầng** (`infrastructure-gate.ts`) chặn việc khởi động ứng dụng cho đến khi mọi dịch vụ có `critical: true` đều khỏe mạnh. Các dịch vụ không quan trọng (non-critical) được xử lý theo khả năng tối đa (best-effort).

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

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — tắt bước cấp phát (provisioning), trỏ tới một máy chủ hiện có.
- `docker: { ... }` — ghi đè cấu hình Docker.
- `bareMetal: { ... }` — ghi đè cấu hình bare-metal.
- `startupTimeout?: number` — ghi đè thời hạn sẵn sàng khi khởi động (ms).
- `critical?: true` — nâng cấp một service tùy chọn thành bắt buộc cho stack này; cấu hình ghi đè phạm vi ứng dụng (`app/service`) không thể nới lỏng `critical: true` dùng chung.
- `internalProbeAuth?: 'basic' | 'digest'` — ép buộc dùng [các probe kiểm tra sức khỏe JSON-RPC có giới hạn](#bounded-jsonrpc-probes) với một volume `probe-netrc` chỉ đọc chuyên dụng được gắn tại `/run/probe/health.netrc` (`boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'`, không có `jsonrpc.auth` nội tuyến). Cấu hình ghi đè phạm vi ứng dụng không thể thay đổi `internalProbeAuth` dùng chung.
- `disabled: true` — bỏ qua hoàn toàn service này đối với stack này.

Các cấu hình ghi đè cũng có thể giới hạn theo phạm vi ứng dụng bằng cách sử dụng khóa `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Provider Docker {#docker-provider}

Docker là mặc định cho các stack `dev` / `test`. Provider này thực hiện:

1. Kéo image về (nếu chưa có trên máy cục bộ).
2. Tạo mạng container nếu chưa tồn tại.
3. Khởi chạy container với các cổng / volume / biến môi trường đã khai báo.
4. Thăm dò healthcheck của Docker cho đến khi đạt trạng thái khỏe mạnh (hoặc hết `startupTimeout`).
5. Báo cáo `ContainerState` cho resolver.

Vòng đời container được đối soát (reconcile) liên tục — provider định kỳ xác minh các service đã khai báo khớp với các container đang chạy. Các container bị sai lệch cấu hình sẽ được khởi động lại; các container mồ côi sẽ bị xóa bỏ.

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

Lưu ý `volumes` là một **map** (`name → path | spec`), không phải mảng, và biến môi trường của container là `environment` (không phải `env`). Không có trường `privileged` / `capabilities`.

#### Nhóm service nội bộ cô lập {#isolated-internal-service-groups}

Thiết lập `docker.network: { name: '<group>', internal: true }` đưa một service vào một cầu nối Docker cô lập cục bộ theo stack có tên `omni-internal-<sha256([project, stack, group])>` với các nhãn sở hữu (`omnitron.network-group`, `omnitron.network-id`). Các mạng thông thường và ID mạng Docker rút gọn bị từ chối tham gia vào nhóm nội bộ. Các service nội bộ áp dụng cơ chế tăng cường bảo mật nghiêm ngặt:

- **Không tự khởi động lại không giám sát hoặc leo thang đặc quyền:** `restart` mặc định là và yêu cầu `'no'` (đồng thời cơ chế tự khởi động lại không giám sát khi thoát với mã 255 được bảo toàn bị tắt), `critical` không thể là `false`, nghiêm cấm `extraHosts`, gắn kết `docker.sock`, namespace của máy chủ và các hành vi leo thang đặc quyền, và các listener được công bố chỉ giới hạn trên loopback (`127.0.0.1`).
- **Công bố cổng tường minh (`publishPorts`):** giới hạn các listener loopback trong một danh sách khác rỗng gồm các cổng được đặt tên riêng biệt. Các mẫu biến môi trường ứng dụng `${port:<name>}` chỉ được tham chiếu đến các cổng đã công bố, các kiểm tra sức khỏe container tiếp tục sử dụng cổng nội bộ của container, và cấu hình ghi đè phạm vi ứng dụng không thể loại bỏ hay mở rộng danh sách `publishPorts` dùng chung.
- **Ghim volume riêng tư rootless:** các volume đặt tên mới chỉ được cấp phát trên một Docker engine rootless cục bộ (`name=rootless`) từ các thư mục `_data` trống, ghi lại `omnitron.volume-owner`, một UUIDv4 mới `omnitron.volume-creation`, và một biên nhận SHA-256 `omnitron.internal-volumes` chỉ được chuyển tiếp qua các lần tái tạo có bản tiền nhiệm đã được xác minh.
- **Quan sát worker:** controller lan truyền `managedServiceGroups` tới các phân bổ node, ghim danh tính container, tiến trình và endpoint trước khi khởi chạy, ép các tiến trình được giám sát trong ứng dụng đó thành `critical: true`, và cung cấp `RUNTIME_CONTEXT.observeInternalGroup(group)` (chỉ trả về `workersReady: true` khi toàn bộ worker và bản phát hành khởi chạy của chúng được xác nhận đang trực tuyến). Xem [Orchestrator — quan sát service nội bộ](./orchestrator.md#internal-service-group-observation).

### Giới hạn tài nguyên container {#container-resource-limits}

`docker.resources` áp dụng cho các container service và ứng dụng Docker thông qua cùng một bộ cấp phát:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Kích thước bộ nhớ sử dụng đơn vị nhị phân của Docker. Giới hạn hoặc mức dự trữ RAM dương phải tối thiểu là 6 MiB; mức dự trữ không được vượt quá giới hạn cứng khác 0. Mức dự trữ là mục tiêu mềm, không phải trần cứng. Giá trị bộ nhớ hoặc CPU bằng 0 sẽ gỡ bỏ giới hạn đó; nó không cấu hình swap. Giá trị CPU phải là số hữu hạn, không âm và có thể biểu diễn chính xác theo đơn vị nano CPU. Kích thước bộ nhớ dùng chung bằng 0 sẽ chọn mặc định của Docker. `docker.shmSize` ở cấp cao nhất, khi có mặt, sẽ ghi đè `docker.resources.shmSize`.

Quá trình xác thực chạy trước khi tạo mạng, volume hoặc container. Sau khi tạo, Omnitron kiểm tra `HostConfig` thực tế của Docker, bao gồm các ghi đè CPU-quota; chỉ riêng nhãn đặc tả mong muốn không phải là bằng chứng cho thấy các giới hạn đang được thực thi. Quan sát tương tự này cũng tham gia vào quá trình đối soát hạ tầng và tiếp nhận bàn giao.

**Các bản triển khai hiện có:** các phiên bản trước có thể giữ lại khai báo tài nguyên mà không truyền chúng sang Docker. Quá trình đối soát hiện báo cáo các container đó là cần tái tạo, bao gồm cả các service có trạng thái (stateful). Hãy kiểm tra kế hoạch, các volume đặt tên, các image đã ghim và giới hạn thực tế trước cửa sổ bảo trì. Quá trình bàn giao backend phải từ chối hạ tầng không khớp thay vì âm thầm chấp nhận; các ID container thay thế là điều bình thường khi cần tái tạo. Các volume đặt tên hiện có được tái sử dụng, nhưng việc thay thế container sẽ làm gián đoạn service.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Các volume đặt tên được tạo theo yêu cầu và tồn tại qua các lần khởi động lại container. Bind mount đọc trực tiếp nguyên văn từ đường dẫn trên máy chủ.

## Provider bare-metal {#bare-metal-provider}

Đối với các stack `prod` (hoặc bất cứ nơi nào bạn không muốn dùng Docker), hãy khai báo các gợi ý cấp phát bare-metal. Chúng cho Omnitron biết cách cài đặt / định vị / xác thực service trên máy chủ đích:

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

Đối với máy chủ bên ngoài mà bạn không quản lý, hãy ưu tiên dùng `serviceOverride` ở cấp stack với `external: { host, ports }` (xem bên dưới) — điều đó sẽ tắt việc cấp phát và chỉ đấu nối kết nối.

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

Không có lớp khám phá service (service-discovery) ở đây (không có provider `consul` / `k8s`) — cấu hình bare-metal mô tả việc cài đặt + bố cục trên đĩa. Các endpoint bên ngoài đang hoạt động được đấu nối thông qua `serviceOverrides.external`.

### Theo dõi gói trên máy chủ {#tracking-host-packages}

Khai báo các phụ thuộc máy chủ bên dưới biến thể bare-metal sử dụng chúng. Ví dụ, một service sử dụng proxy Tor hệ thống có thể theo dõi bản phát hành ổn định cho bản phân phối của máy chủ.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Kho lưu trữ HTTPS tùy chọn chọn kênh nhị phân `<VERSION_CODENAME>/main` của nó. Hãy cấu hình kho này trên node với một khóa `Signed-By` có phạm vi giới hạn. Nếu không có kho lưu trữ, chính sách APT của máy chủ sẽ chọn gói ứng viên. Một phụ thuộc systemd như `Requires=tor@default.service` sắp xếp thứ tự các service và không mang ràng buộc phiên bản gói.

`omnitron infra inspect <project>/<stack>` đọc các chỉ mục cục bộ và báo cáo các phiên bản đã cài đặt và ứng viên, các gói đang bị giữ (hold) và sự không khớp nguồn. Quản trị viên có thể xem cùng bằng chứng đó tại **Stacks → Diagnose → Inspect hosts** trong Console. Quá trình cấp phát stack làm mới danh sách gói trong một thư mục trạng thái APT `0700` riêng tư không có đặc quyền trước khi phân giải phiên bản. Bản xem trước liệt kê bất kỳ phụ thuộc bắc cầu mới nào. Quá trình cấp phát kiểm tra lại lựa chọn và từ chối việc gỡ bỏ, hạ cấp, thay đổi các gói đã cài đặt khác hoặc tập phụ thuộc bị thay đổi. Các script bảo trì gói có thể khởi động lại service, vì vậy hãy xem xét việc nâng cấp trực tiếp trong một cửa sổ bảo trì. Kiểm tra gói chạy khi kiểm tra hạ tầng (inspect) và khi cấp phát. Hãy cấu hình bảo trì vá lỗi định kỳ trên máy chủ khi bạn cần cập nhật giữa các lần triển khai.

Đối với các service bare-metal được phân phối dưới dạng tệp lưu trữ đã xác minh thay vì gói của bản phân phối, hãy khai báo `binaryRelease` (`name`, `version`, `executables`, và `archives[arch]` theo từng kiến trúc với `url`, `sha256` cùng `directory` tùy chọn). Quá trình cấp phát xác minh mã băm (digest) của tệp lưu trữ và giải nén các tệp thực thi vào `/opt/omnitron/binaries/<name>/<version>` bằng trình xác minh Python 3.9+ trên máy chủ.

Preset `tor` của Docker có vòng đời gói riêng biệt. Entrypoint Alpine 3.24 của nó phân giải Tor từ nhánh ổn định khi khởi động, kể cả khi container đã cài sẵn gói. Các tiến trình đang chạy vẫn giữ các tệp nhị phân hiện tại cho đến khi được khởi động lại. Hãy kiểm tra độc lập proxy hệ thống và cổng onion.

## Trạng thái container {#container-state}

Service RPC `OmnitronInfra` cung cấp:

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

`omnitron infra status` / `omnitron infra ps` in ra thông tin này.

Trạng thái sức khỏe (health) là kết quả probe Docker hiện tại chỉ khi container đang ở trạng thái `running`. Một container đã dừng, tạm dừng hoặc đang khởi động lại sẽ báo cáo trạng thái vòng đời của nó và `health: none`; kết quả probe được Docker lưu từ lần chạy trước không được tái sử dụng làm phán quyết hiện tại. `startedAt` và `healthCheck` (`{ completedAt, exitCode }`) chỉ được điền vào `IStackInfraStatus['services'][name]` khi container đang `running`, `exitCode` là một số nguyên an toàn, và phép so sánh độ chính xác nano giây xác nhận `completedAt >= startedAt` — các probe từ vòng đời trước của container sẽ bị loại bỏ ngay cả trong cùng một mili giây. `healthCheck` là siêu dữ liệu chẩn đoán cho probe gốc đã hoàn thành gần nhất (tách biệt với `health` tổng hợp, và có thể lặp lại qua các lần thăm dò khi chưa có probe mới hơn hoàn thành). Cơ chế tiếp nhận bảo toàn (preservation admission) và `doctor` (`infra.health-probe`) bắt buộc phải có các probe gốc mới: chuỗi `healthy` tổng hợp của Docker không còn đủ nếu probe hoàn thành mới nhất cho `(containerId, startedAt)` hiện tại bị thiếu, cũ (mặc định quá 60 giây hoặc `interval + timeout`) hoặc thất bại (`exitCode !== 0` hoặc `failingStreak > 0`); kiểm tra tiền điều kiện bảo toàn báo cáo `probe-pending` khi một probe cũ hoặc thất bại nằm trên một thế hệ container không đổi vốn khỏe mạnh (cho phép bước chấp nhận sau khởi động chờ trong thời hạn quan sát của nó) và chặn với `probe-unverified` khi không thể thiết lập bằng chứng probe. Các lỗi thoát, bị hủy do hết bộ nhớ (OOM kill) và nguyên nhân của chúng vẫn có sẵn trong `error`. Dữ liệu đọc tương tự được cung cấp cho CLI, Console (**Not ready**) và sơ đồ topology.

Sau khi Docker daemon cục bộ khởi động lại, các container `always`/`unless-stopped` được giữ lại đã thoát với mã `255` sẽ tự động được khôi phục khi có một container anh em khởi động lại trong vòng hai phút, và một cổng checkout được tải lại sẽ xác minh các cây thư mục đã gắn và các byte Lua của nó đối chiếu với các worker thay thế (dùng `omnitron stack revalidate --checkout-restart` hoặc `xec update revalidate` để bắc cầu cho các backend cũ hơn).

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

Trình đối soát chạy mỗi 30 giây, cộng thêm khi có yêu cầu (`omnitron infra up` /
`infra down`).

### Áp dụng các khai báo đã thay đổi {#applying-changed-declarations}

Sau khi đọc lại cấu hình của một dự án, việc khởi động stack đang dừng hoặc gặp lỗi sẽ
phân giải lại khai báo hạ tầng hiện tại. Trình quản lý cục bộ và
node tiếp nhận áp dụng kế hoạch này thông qua cùng một luồng cấp phát. Một observer
hiện có được tái sử dụng; khai báo đầu tiên của nó không phải là bộ nhớ đệm vĩnh viễn. Việc khởi động một
stack đang chạy vẫn giữ tính lũy đẳng và không triển khai các thay đổi cấu hình.

Image, biến môi trường, mount, command hoặc kiểm tra sức khỏe gốc bị thay đổi sẽ đi qua
quá trình đối soát đặc tả thông thường. Chỉ các container bị ảnh hưởng mới được tạo lại;
các dịch vụ không thay đổi vẫn giữ nguyên định danh gốc của chúng. Các named volume vẫn giữ nguyên tại chỗ.
Việc thay đổi thiết lập cơ sở dữ liệu hoặc bucket sẽ vô hiệu hóa kết quả sẵn sàng trước đó ngay cả
khi đặc tả container không thay đổi, và bước thiết lập bắt buộc phải thành công trở lại.
Việc thay thế container có thể làm gián đoạn dịch vụ bị ảnh hưởng: hãy lập kế hoạch cho sự gián đoạn đó
và xác minh tính tương thích dữ liệu/schema trước khi áp dụng khai báo đã thay đổi.

Ứng viên hoàn chỉnh được phân giải trước khi thay thế định nghĩa trước đó.
Các lượt quét sức khỏe trước đó, quá trình đối soát gốc và việc dọn dẹp endpoint sẽ xả hết (drain) trước.
Các thao tác cấp phát, dừng, làm mới quyền sở hữu hoặc chuyển giao backend diễn ra đồng thời không thể âm thầm
xác nhận một thao tác xung đột cho cùng một stack. Một lần thử lại thất bại vẫn giữ lại
observer và trạng thái mong muốn đã được chấp nhận để chẩn đoán và thử lại. Quá trình phân giải không hợp lệ
sẽ giữ nguyên định nghĩa trước đó.

Việc xóa một khai báo sẽ giải phóng observer của nó; nó **không** xóa
container đó hay dữ liệu của nó. Việc gỡ bỏ tường minh vẫn yêu cầu đi qua luồng dừng đã được rà soát thông thường
đối với các tài nguyên thuộc sở hữu của stack. Việc làm mới quyền sở hữu chỉ phục vụ giám sát cũng
vẫn tách biệt: nó không thể thay đổi đặc tả của một container được giữ lại.

Chạy `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
từ `apps/omnitron` sau khi build để kiểm thử việc cấu hình lại gốc, thử lại lũy đẳng
và dừng/khởi động đã rà soát với một volume sentinel được giữ lại. Fixture này sử dụng
hai container cô lập từ `alpine:3.24` đã được cache, không publish cổng nào, và chỉ xóa
các container của riêng nó cùng volume tạm thời sau khi xác minh.

### Container bạn đã dừng tự khởi động lại {#a-container-you-stopped-comes-back}

Đây là nhánh mà người vận hành gặp đầu tiên và rất dễ nhầm lẫn với
thứ khác. **Một dịch vụ đã khai báo nhưng không chạy sẽ được khởi động lại
trong vòng một tick** — tối đa 30 giây sau khi bạn dừng nó, lệnh `docker stop`
trông như bị hoàn tác. Daemon ghi log `Service not running — auto-restarting`.

Điều này rất đáng lưu ý trước khi bạn cố gắng tái hiện sự cố gián đoạn trên
hạ tầng: `docker stop sample-dev-redis` chỉ kéo dài đến tick đối soát tiếp theo,
chứ không giữ dịch vụ ở trạng thái dừng. Giá trị `RestartCount` của chính container
vẫn là `0` — Docker không thực hiện việc đó — trong khi `StartedAt` thay đổi, đây là cách bạn
phân biệt điều này với chính sách khởi động lại của Docker. Để giữ một dịch vụ ở trạng thái dừng, hãy dừng nó
qua `omnitron infra down` (đây là ý định đã khai báo, không phải sai lệch để
trình đối soát khắc phục), hoặc chạy một container dùng tạm mà daemon không quản lý.

### Khi nào daemon ngừng thử lại {#when-it-stops-trying}

Một lần khởi động lại thất bại sẽ bước vào cơ chế lùi lũy thừa (exponential backoff): 30 giây, tăng gấp đôi tới mức trần
15 phút. Việc khôi phục một container đang chạy nhưng **không khỏe mạnh (unhealthy)** sử dụng cùng độ trễ đó
và đếm mọi lần thử tạo lại, bao gồm cả lần tạo thành công nhưng container mới
chưa trở nên khỏe mạnh. Trạng thái `starting`, sức khỏe không xác định và lời gọi create thành công
không xác lập sự khôi phục. Một container đang chạy được ghi nhận là `healthy`
(hoặc không khai báo probe gốc), không có thiết lập bắt buộc nào bị lỗi, sẽ xóa bỏ độ trễ.
Backoff vẫn hiển thị trong log chẩn đoán của daemon.

Quá trình khôi phục unhealthy đòi hỏi tất cả các điều kiện sau:

- Các Docker probe khác nhau đã hoàn tất và thất bại cho cùng một ID container đầy đủ và
  `StartedAt`; việc đọc lại một kết quả đã cache không được tính là một lần thất bại khác.
- Ít nhất 60 giây kể từ lần quan sát hợp lệ đầu tiên về phiên bản unhealthy đó,
  với một lỗi mới xảy ra tại hoặc sau mốc thời hạn.
- Probe gần nhất không cũ hơn 60 giây, không có dấu thời gian ở tương lai hoặc trước thời điểm
  container hiện tại khởi động. Bằng chứng gốc bị thiếu hoặc không hợp lệ sẽ giữ nguyên
  container tại chỗ và ghi log lý do khôi phục đang chờ.
- Độ trễ thử lại đã hết hạn và có một lần kiểm tra gốc mới ngay trước khi
  xóa. Một container đã khôi phục, đã khởi động lại hoặc đã được thay thế sẽ hủy bỏ quyết định đó.

Trạng thái `restarting` của chính Docker được giao lại cho chính sách khởi động lại gốc của nó. Cơ chế tự động
khôi phục sức khỏe và cấp phát thông thường sử dụng cùng một khóa biến đổi theo từng container,
và cả hai đều xả hết trước khi quyền sở hữu giám sát được bàn giao. Chỉ ID gốc chính xác
có các nhãn cấp phát Omnitron khớp mới có thể bị xóa. Đầu ra của lệnh probe
bị loại khỏi `healthCheck`; metadata chỉ chứa thời gian hoàn tất và mã thoát,
do đó đầu ra lệnh không thể rò rỉ qua trường chẩn đoán này.

Việc bàn giao backend vẫn giữ lại bằng chứng lỗi gốc và các độ trễ thử lại. Việc nhập một
snapshot cũ hơn sẽ bắt đầu một cửa sổ xác nhận mới: số lần thăm dò lịch sử không thể chứng minh
các lỗi riêng biệt. Việc rollback về backend cũ hơn sẽ khôi phục chính sách khôi phục của phiên bản đó;
nó không giữ lại các bảo đảm an toàn mới hơn.

Để xác minh dấu thời gian probe thực tế của Docker và thời gian ân hạn đã trôi qua, hãy chạy
`node test/runtime/native-health-recovery.mjs dist` từ `apps/omnitron` sau khi
build. Bài kiểm thử này sử dụng image `alpine:3.24` đã được cache trong một container dùng một lần với
0.25 CPU, 32 MiB bộ nhớ, không mạng, không cổng và không volume. Nó quan sát quá trình lỗi
và khôi phục thực tế trong ít nhất 60 giây, sau đó chỉ xóa container của chính nó.

## Trình dọn dẹp endpoint ma {#phantom-endpoint-janitor}

Các ứng dụng bị sập hoặc bị xóa để lại các bản tiêm biến môi trường cũ
trong kho trạng thái. Trình dọn dẹp endpoint ma sẽ quét các mục này:

- Các endpoint chỉ được tham chiếu bởi các ứng dụng đã bị xóa → được đánh dấu là phantom.
- Các phantom endpoint cũ hơn cửa sổ lưu giữ sẽ bị loại bỏ
  khỏi kho trạng thái.
- Các Docker container bên dưới không bị xóa trừ khi được yêu cầu tường minh
  (người vận hành có thể muốn giữ lại dữ liệu).

## Secret trong hạ tầng {#secrets-in-infrastructure}

Được khai báo thông qua `secrets` theo từng dịch vụ:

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

Chuỗi đứng trước `:` là tên logic được dùng trong template; phần
`{ secret: 'X' }` trỏ tới một khóa trong kho secret được mã hóa
của daemon (`omnitron secret set X ...`). Các secret được phân giải
**tại thời điểm tiêm** — không bao giờ được ghi xuống đĩa.

## Kiểm tra sức khỏe theo từng dịch vụ {#health-checks-per-service}

Một health check là một cặp `{ type, target }` có phân biệt kiểu đơn lẻ,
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

Bốn loại probe — `http`, `tcp`, `command` và `jsonrpc` (dành cho các daemon JSON-RPC 2.0
và RPC node). Cổng kiểm soát hạ tầng sử dụng các probe này để quyết định khi nào
mở cổng khởi động cho các ứng dụng phụ thuộc.

### Probe JSON-RPC có giới hạn và tài khoản probe riêng {#bounded-jsonrpc-probes}

Các kiểm tra sức khỏe JSON-RPC vẫn giữ nguyên lệnh `CMD-SHELL` và
`containerSpecHash` hiện có trừ khi bạn chọn bật `boundedProbe: true` (một
`docker.healthCheck` tường minh luôn được ưu tiên). Việc bật/tắt `boundedProbe` làm thay đổi
health check bất biến của Docker và yêu cầu thay thế container đã rà soát theo
cả hai chiều (`--infrastructure preserve` từ chối các sai lệch đặc tả):

- **Giới hạn thời gian chờ theo ngân sách & cờ `curl` an toàn:** Yêu cầu `timeout >= 2ms` ở lớp Docker bên ngoài
  (mặc định `'10s'`). Omnitron phân bổ tổng thời gian truyền tải ở mức 80% timeout của Docker
  và thời gian chờ kết nối bằng một nửa mức đó tối đa `2s` (tối thiểu `1ms`; ví dụ `10s`
  → `2s` kết nối, `8s` `--max-time`) và chạy `curl -q -sf --globoff --noproxy '*'`
  (tắt `.curlrc`, proxy và URL globbing). Khi không có `requireResult`, nó
  thay thế shell bên ngoài bằng `exec curl ... --output /dev/null`.
- **Xác thực JSON-RPC 2.0 nghiêm ngặt (`requireResult: true`):** Yêu cầu
  `boundedProbe: true`, `curl` 8.4+ và `jq` bên trong container. Giới hạn kích thước phản hồi
  ở `--max-filesize 65536` (64 KiB) và xác minh curl thoát với mã `0`, HTTP `200`,
  và một đối tượng JSON-RPC 2.0 duy nhất (`jsonrpc == "2.0"`, `id == "health"`, không có
  trường `error`, `has("result")`, `.result != null` — `false` và `0` đều hợp lệ —
  và các số hữu hạn). Thiếu `jq` sẽ làm probe thất bại; phần thân phản hồi và lỗi phân tích cú pháp bị
  hủy bỏ để đầu ra probe không thể rò rỉ.
- **Hồ sơ truyền phát nghiêm ngặt (`resultProfile: 'strict-v1'`):** Chế độ tăng cường bảo mật tùy chọn
  yêu cầu `boundedProbe: true`, `requireResult: true`, Docker `timeout >= 1s`
  bên ngoài, POSIX `/bin/sh`, `curl` 8.4+, `jq` 1.7+ (`--stream`), GNU
  coreutils `timeout` (gửi tín hiệu theo nhóm tiến trình không có `--foreground`), và một
  trình init của container thu dọn các tiến trình con đã thoát. `curl` nhận 70% của
  Docker timeout (`--max-filesize 65536`), một bộ giám sát độc lập `LC_ALL=C timeout --signal=KILL`
  ở mức 80% sẽ kết thúc toàn bộ nhóm tiến trình (bao gồm
  cả trình phân tích `jq` bị treo), và `jq -ne --stream` từ chối các trường envelope cấp cao nhất bị trùng lặp
  (bao gồm các cách viết escape và các giá trị đối tượng rời rạc),
  độ sâu lồng nhau `> 64`, và các số không hữu hạn/NaN trước khi `jq` kịp gộp
  chúng lại. Việc bỏ qua `resultProfile` giữ nguyên từng byte của các lệnh được tạo
  hiện tại.
- **Thông tin xác thực probe cấp phát từ Vault (`probeNetrcFile` / `probeNetrcAuth` / `internalProbeAuth`):**
  Cấp phát hoặc xoay vòng thông tin xác thực bằng
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  lệnh này ghi tệp `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` trong một
  thư mục `0700`). Hãy mount **thư mục cha** ở chế độ chỉ đọc (`readonly: true`,
  không bao giờ bind trực tiếp tệp vì sẽ ghim inode cũ qua các lần xoay vòng nguyên tử) trong
  `docker.volumes`, sau đó đặt `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true`, và bỏ qua
  `auth` nội tuyến. Trên các nhóm dịch vụ cô lập, việc đặt cấu hình ghi đè stack
  `internalProbeAuth: 'basic' | 'digest'` sẽ tự động áp dụng
  `boundedProbe: true`, `requireResult: true`, `resultProfile: 'strict-v1'`, và
  một volume `probe-netrc` chỉ đọc chuyên dụng được mount tại `/run/probe/health.netrc`
  (được điền từ inode `health.netrc` cục bộ đã ghim sau khi tạo container
  mà không ghi thông tin xác thực vào digest hay biên nhận; `jsonrpc.auth` nội tuyến bị
  cấm). Các daemon xác thực bằng cookie yêu cầu `command` hoặc `docker.healthCheck` tùy chỉnh.

## Tích hợp API gateway {#api-gateway-integration}

Khi `gateway` được cấu hình (dạng preset hoặc tùy chỉnh), Omnitron
hiện thực hóa cấu hình OpenResty từ `configDir` của bạn cộng với
các upstream map được tạo tự động (do `gateway-render.ts` và
`presets/gateway-openresty.ts` kết xuất).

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

Điều này có nghĩa là tiến trình ứng dụng của bạn có thể thay đổi cổng mà cấu hình nginx
do người vận hành viết vẫn không thay đổi — upstream map được tạo tự động
luôn trỏ tới vị trí hiện tại. Đặt `GATEWAY_UPSTREAM_TRANSPORT=unix`
khi định tuyến tới các Unix domain socket cục bộ; Omnitron chỉ mở các quy tắc
tường lửa TCP có điều kiện trên host khi các TCP upstream yêu cầu.

## Ingress công khai do host sở hữu {#host-owned-public-ingress}

Đối với các host Linux production đa tenant, `OmnitronInfra` sở hữu một
container OpenResty công khai độc lập với các stack ứng dụng và việc khởi động
lại daemon. Nó mang các nhãn `omnitron.host-ingress.*` chuyên dụng và chủ ý bỏ
qua nhãn `omnitron.managed`, nhãn project và nhãn stack để các thao tác gỡ bỏ
stack và lệnh `infra down` thông thường không bao giờ chọn nhầm nó. Trạng thái
và các snapshot chứng chỉ bất biến riêng tư nằm trong `~/.omnitron/host-ingress`
(hãy sao lưu với quyền hạn chế); việc phát hành sử dụng `--pull never` với một
image được ghim theo digest `@sha256:...`, khóa `flock` của Linux và các giới
hạn container có biên (`1` worker, `1` CPU, `256 MiB` RAM, `64` PIDs, `64 MiB`
tmpfs).

Cấu hình host một lần (các thiết lập là bất biến sau khi cấu hình; listener điều
khiển chỉ bind vào `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` chỉ định `image` (`openresty/openresty@sha256:...`), `httpPort`,
`httpsPort`, `controlPort`, `certificateRoot` và `proxyPolicy`
(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }`
hoặc `{ "mode": "direct", "trustedCidrs": [] }`). Các HTTP host không xác định và
TLS SNI không xác định sẽ bị từ chối.

Các ứng dụng phát hành route thông qua các generation compare-and-swap được định
khóa bởi bộ tuple chủ sở hữu đầy đủ `(project, stack, app)`
(`expectedGeneration: null` chỉ dùng ở lần phát hành đầu tiên; các upstream bị
giới hạn ở địa chỉ literal `127.0.0.1` hoặc `::1`; `maxBodyBytes` mặc định là
`16 MiB` trong khoảng `1–128 MiB`):

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron --json infra ingress status` | Trạng thái chỉ đọc: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Kiểm tra chấp nhận chỉ đọc (quyền sở hữu, các cổng dành riêng, schema, khớp cert SAN/key; báo cáo `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Staging bất biến + chạy `nginx -t` thực tế mà không làm thay đổi `current` (`nativeConfigValidated: true`, trả về `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Phát hành symlink nguyên tử + xác nhận generation qua loopback (hỗ trợ `preparedOwnerRevision` và `takeover` kế thừa ban đầu) |
| `omnitron --json infra ingress remove <manifest>` | Xóa một chủ sở hữu `(project, stack, app)` trong khi vẫn giữ nguyên các tenant khác |
| `omnitron --json infra ingress restore <manifest>` | Khôi phục một chủ sở hữu về `fromGeneration` được bảo vệ bởi `expectedGeneration` + `expectedOwnerRevision` mà không ảnh hưởng đến các tenant khác |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Khôi phục bàn giao origin kế thừa ban đầu ở sequence-1 trước khi bất kỳ tenant thứ hai nào tham gia |
| `omnitron --json infra ingress recover` | Hoàn tất hoặc khôi phục một journal phát hành hoặc takeover bị gián đoạn sau sự cố sập |

Để đưa một tenant vào trạng thái bảo trì trong quá trình triển khai mà không
làm ảnh hưởng đến các tenant khác, hãy giữ nguyên các domain, TLS và
`reservedPorts` của nó rồi thay thế các location bằng
`[{ "path": "/", "deny": 503 }]` (trả về `503`, `Retry-After: 60`,
`Cache-Control: no-store`). Để chuyển đổi ban đầu từ một origin mạng host do
ứng dụng sở hữu, hãy cung cấp bộ mô tả `takeover` (`containerId`,
`containerName`, `expectedLabels` và probe `certificateSha256` DER lá được ghim)
ở lần `validate`/`apply` đầu tiên; `stack start --infrastructure preserve --dry-run`
theo dõi tiền nhiệm đã xác minh dưới mục `retainedIngress`. Một lệnh `stack stop`
đầy đủ giờ đây có thể hoàn tất việc xóa project gốc sau khi các route của nó đã
được thu hồi, xác minh generation phục vụ sau đó, proxy host đang hoạt động và
danh tính tiền nhiệm đã ngừng hoạt động trong khi chặn việc tự động tạo lại khi
quá trình dừng chưa hoàn tất. Xem [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-INGRESS.md).

## Gốc lưu trữ và đặt trước theo batch {#storage-roots-and-batch-reservations}

Các tác vụ chạy dài làm tăng kích thước volume cục bộ hoặc lưu trữ đối tượng
MinIO có thể điều phối dung lượng thông qua cơ chế đặt trước SQLite do
controller sở hữu thay vì tranh giành dung lượng đĩa trống. Lưu lại danh tính hệ
thống tệp cục bộ của instance (`device` + `inode`) cho VM image, bộ nhớ nền
(backing storage) và các thư mục scratch bằng lệnh
`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)`
(các giá trị ban đầu có thể được nạp sẵn qua `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` và `OMNITRON_STORAGE_SCRATCH_ROOT`, được lưu
bền vững dưới `SavedDaemonConfig.storageRoots` và không bao giờ lộ ra trong các
thiết lập RPC daemon). Trên một master daemon được quản lý có cấu hình các gốc
lưu trữ ảo, chính các gốc này cũng kích hoạt [bảo vệ dự trữ metric của controller](./observability.md#metric-persistence-and-confirmation).

Ba subpath công khai cung cấp các hàm trợ giúp dùng chung cho việc kiểm tra
chấp nhận (admission), ngân sách và gắn worker tin cậy:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `readStorageHeadroom`,
  `storageTopology`, `storageSuccessor`, `StorageJournalFullError`, cùng các kiểu
  `StorageHeadroom`, `StoragePeak`, `StoragePeakHeadroom`,
  `StorageDeclineGuard`, `StorageDeclineGuardRequest`, `StorageDeclineRelease`,
  `StorageUnapprovedDecline`, `StorageDeclineOptions`, `StorageRecoveryOptions`,
  `StorageJobKey`, `StorageRecovery`, `StorageObligation`) — đặt trước mức tăng
  trưởng đỉnh trên các thiết bị dùng chung, các giới hạn theo từng điểm mount
  và các gốc VM/backing/scratch (tính đến mức tăng `2x` trên `minio-data`), gửi
  từng batch dựa trên một bản quan sát mới (`OmnitronInfra.observeStorage`,
  `storageStatus`, `guardStorageDecline`, `reserveStorage`, `submitStorage`,
  `settleStorage`), và giữ các ticket đang tồn đọng qua các lần khởi động lại
  controller. Truyền `observedSettlement: true` trên `StorageBatch` để yêu cầu
  so khớp sâu chính xác đối với ticket (`isDeepStrictEqual`) ở
  `submitStorage`/`settleStorage`, kiểm tra lại toàn bộ **mọi** lệnh giữ đang
  hoạt động trước khi điều phối (thất bại nếu bất kỳ lệnh giữ nào bị thay đổi
  trong khi quá trình quan sát mới đang chạy), và một bản quan sát mới sau khi
  ghi (`settleStorage({ ticket, outcome, snapshot })`) khớp với chủ sở hữu và
  topology hiện tại trước khi giải phóng dung lượng (nếu một controller kế thừa
  bỏ sót `observedSettlement: true` trên lease trả về, `runStorageBatch` sẽ hủy
  đặt trước chưa gửi và trả về `{ state: 'reconcile', batch }` thay vì quay về
  thao tác ghi không được bảo vệ). Gọi
  `readStorageHeadroom(authority, policy, observation)` (tùy chọn truyền tham
  số thứ 4 `peak: StoragePeak`) để tính toán khoảng trống cơ sở thụ động đã được
  chủ sở hữu kiểm tra (`StorageHeadroom`) hoặc khoảng trống đỉnh dự kiến kết
  hợp (`StoragePeakHeadroom`, bao gồm `requiredBytes`, `deficitBytes` và
  `fitsPeak`) bằng chính mô hình ngân sách pool giống hệt như lúc xét chấp nhận
  mà không cần làm mới kiểm kê hoặc đặt trước dung lượng
  (`storageStatus({ ...scope, headroom: snapshotId })` gắn
  `StorageStatus.headroom` với snapshot do chủ sở hữu giữ lại và đường cơ sở
  lệnh giữ trực tiếp). Sử dụng `storageTopology(snapshot)` và
  `storageSuccessor(previous, successor)` để kiểm tra các khóa topology và xác
  thực các epoch thực thi mới hơn qua các lần chuyển đổi instance. Các batch có
  phiên bản gửi `jobVersion` 64-hex và `withdrawalDigest` trong `reserveStorage`
  (yêu cầu `snapshot.readyDecline === true` khi `withdrawalDigest` được đặt) và
  xác minh `outstandingVersionDigest`, `withdrawalDigest` và
  `outstandingTopology` thông qua `storageStatus` sau cả `reserveStorage` lẫn
  `submitStorage` trước khi nhận/thực thi hoặc quyết toán; khi `withdrawalDigest`
  được đặt, các trường hợp từ chối dung lượng (`paused_capacity` bao gồm
  `insufficient` / `expired`), thiếu `observedSettlement: true` trên lease trả
  về, hoặc hết hạn ticket trước khi điều phối sẽ giữ nguyên đặt trước và trả về
  `{ state: 'reconcile', batch }` cho đến khi `declineReady` xác minh việc rút
  lui và tăng revision. Trước khi chuẩn bị khởi động lại runtime, giữ khôi phục
  (rollback hold), hoặc bàn giao backend, `OmnitronDaemon` gọi
  `StorageAdmission.assertDrained()` và từ chối bàn giao trong khi vẫn còn bất
  kỳ lệnh giữ lưu trữ hoặc decline guard đang hoạt động nào chưa được quyết
  toán. Sau khi bị mất phản hồi, hãy đối soát qua `OmnitronInfra.storageStatus`
  trước khi quyết toán hoặc gửi lại.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`, `RuntimeCopyRefused`) — tính toán mức dự trữ
  theo từng hệ thống tệp (1/64 dung lượng được giới hạn trong khoảng 1–8 GiB) và
  khoảng trống ghi MinIO (mức sàn 1% cộng thêm 1 GiB cho các part chưa rõ kích
  thước hoặc `2x` cho các part đã biết kích thước), đồng thời cung cấp
  `RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`) được phát ra bởi lệnh
  `omnitron --json backend install` khi các bước kiểm tra dự trữ từ chối trước
  khi tạo bản sao. Mục **Containers → Check space** trên Console và lệnh
  `omnitron doctor --volumes-only` đều đọc cùng các biên dự phòng này.
- **`@omnitron-dev/omnitron/storage-bootstrap`** (`startStorageBootstrap`,
  `StorageBootstrapOptions<Approval>`, `StorageExecutor<Approval>`) — khởi chạy
  một `BootstrapProcess` đã cài đặt đơn-instance chuyên biệt **mới** bên trong
  tiến trình chủ sở hữu tin cậy và gắn một `StorageExecutor` chỉ-nhận-một-lần vào
  instance Titan đã cài đặt mà không tham gia một worker hiện có hoặc dò tìm các
  executor từ export của worker hay cấu hình. Xác thực nghiêm ngặt đối tượng tùy
  chọn 9 khóa (`bootstrapPath` là entry hoạt động ban đầu, `processName`, tùy
  chọn `definitionName` khi alias phát hành khác với `defineSystem().name`,
  constructor `root` chính xác, `InstalledRuntimeContext` đã xác minh trực tiếp
  với `entry.mode === 'bootstrap'`, `executor` chỉ-nhận-một-lần, `approval`
  không nullish, tùy chọn `recoveryId`, và một kiểm tra liveness/lease
  `current()` được gọi ở mọi ranh giới khởi động). Từ chối chế độ standby,
  `requestOnly`, `activation: 'after-ready'`, `portOffset`, `bundledModulePath`,
  các pool đa instance hoặc thiếu hook `afterCreate`. Chạy
  `executor.prepareAttachment(app, root, approval, recoveryId)` trước
  `afterCreate(app, ModuleClass)`, luôn gọi `cancel()` trong khối `finally` và
  chờ `attached` khi `{ staged: true }`, chỉ giữ executor mở khi xác nhận
  `attached === true`, và đảm bảo dọn dẹp đóng một lần mang tính lũy đẳng
  (idempotent) khi bị từ chối, gặp lỗi hoặc khi gọi `shutdown()`.

### Tác vụ lưu trữ tin cậy và nhật ký cục bộ có giới hạn {#trusted-storage-jobs}

Đối với các bộ lập lịch tin cậy cần vượt qua sự cố sập worker mà không thực thi trùng lặp hoặc giải phóng dung lượng đã đặt trước quá sớm, hãy ghép nối `openStorageJournal` với `bindStorageJob` (xem
[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/docs/storage-jobs.md)):

- **Ghim chính sách (`StorageJobPolicy`) & kiểm tra trước mức độ bao phủ (`doctor --storage-job`)**:
  ghim `project`, `stack`, `job`, `expectedOwner`, tối đa `32` đích `(service, role)` duy nhất (`role` thuộc `'postgres-data' | 'postgres-wal' | 'minio-data'`, `containerId` dạng hex 64 ký tự, `startedAt`, đường dẫn tuyệt đối `mount`, `maxBytes` dương) và tùy chọn `maxScratchBytes`. Mọi ghim `'postgres-data'` đều yêu cầu một ghim `'postgres-wal'` tương ứng cho cùng `service` (và ngược lại). Chạy `omnitron --json doctor --storage-job <policy.json>` (`<= 128 KiB`, thuộc quyền sở hữu của caller, không có liên kết hay quyền ghi cho group/world; loại trừ lẫn nhau với `--compare-volumes`) để xác minh mức độ bao phủ của chính sách dựa trên một lần gọi `OmnitronInfra.observeStorage()` mà không đặt trước dung lượng hay gửi thao tác ghi (`data.jobCoverage` với số thứ tự đích bắt đầu từ 1, `'scratch'`, `writeVerified: false`, và phát hiện `infra.storage-job` khi mức độ bao phủ chưa đầy đủ).
- **Bất biến của runtime và hệ thống tệp (`openStorageJournal`)**: tải `node:sqlite` một cách lười biếng và yêu cầu **POSIX + `node:sqlite` có `enableDefensive` và `StatementSync.prototype.iterate`** (mức cơ sở đã kiểm thử: **Node.js 24.13.0**). Đường dẫn nhật ký phải là đường dẫn chuẩn không chứa symlink bên trong thư mục `0700` thuộc quyền sở hữu của `process.getuid()`, với tệp một liên kết `0600` (khuyến nghị `umask 077`) và một `integrityKey` 32 byte ổn định được lưu bên ngoài SQLite (được xóa về 0 khi gọi `close()`). Truyền `create: true` **một lần** trong quá trình cấp phát và bỏ qua ở các lần khởi động thông thường. Toàn bộ siêu dữ liệu và bản ghi theo từng slot đều được đệm độ dài cố định và niêm phong bằng HMAC-SHA256 sao cho các cập nhật kết thúc không bao giờ làm phình cơ sở dữ liệu khi đạt ngưỡng dung lượng và không có ID nghiệp vụ, chủ sở hữu, mount hay giá trị băm dạng văn bản thuần nào xuất hiện trên đĩa.
- **Dung lượng có giới hạn (`StorageJournalFullError`)**: `maxEntries` mặc định là `1024` ID trọn đời (bao gồm cả các mục đã tất toán và đã rollback). `store.capacity()` báo cáo `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }` — tại `maxEntries = 1024`, `maxDatabaseBytes` là `8.25 MiB` (`(maxEntries + 32) * 8192`), `settlementReserveBytes` là `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`), và `quotaBytes` là `25.75 MiB`. Việc dùng hết ngân sách ID hoặc hạn mức hệ thống tệp sẽ ném ra `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`, `reason: 'limit' | 'storage'`).
- **Thực thi, rút lui và khôi phục có rào chắn (fenced recovery)**: chỉ gọi `store.approve(approval)` cho một thao tác được ủy quyền chưa từng thấy trước đó, lưu trữ bền vững `StorageJobKey` trả về và chạy `jobs.run(key.id)`. `run(id)` sử dụng `observedSettlement: true`, xác minh chủ sở hữu hiện tại, phiên bản tác vụ đã lưu, bằng chứng rút lui và cấu trúc liên kết lưu trữ trước khi thực thi, đồng thời trả về `{ state: 'reconcile', batch }` đối với mọi kết quả không chắc chắn. Sau khi khởi động lại, mở lại nhật ký mà không truyền `create: true`, xác minh `store.matchesApproval(reconstructed, savedKey)`, và gọi `jobs.reconcile(savedKey.id)` — `reconcile` không bao giờ đặt trước, gửi hay thực thi công việc mới và không bao giờ gọi `approve()`.
  - **`StorageApproval.evidence` & tra cứu nghĩa vụ/yêu cầu chỉ đọc**: đính kèm tùy chọn `evidence: { proofSha256, review }` (cả hai đều là chuỗi SHA-256 hex 64 ký tự viết thường) để gắn các phê duyệt vào schema `'storage-job/2'` (`+192` byte slot dự phòng, bắt buộc khớp nguyên văn trong `matchesApproval`; các phê duyệt cũ vẫn giữ `'storage-job/1'`). Sử dụng `store.readObligation(id, authority)` (`authority`: `storageStatus` + `observeStorage`) để kiểm tra một `StorageObligation` có bằng chứng nhưng chưa được giải quyết (bao gồm các lượt đặt trước đã hết hạn nhưng vẫn tồn đọng) mà không cấp phát, nhận quyền, gửi hay tất toán, và sử dụng `store.readClaim(key, approval)` để lấy ảnh chụp cục bộ `{ deadlineMs, dispatched }` ngay cả sau khi chủ sở hữu đóng ticket (việc hết hạn không bao giờ xóa một claim, và cả hai giá trị đều không chứng minh rằng ứng dụng đã commit).
  - **Bộ bảo vệ từ chối trước phê duyệt (`OmnitronInfra.guardStorageDecline` & `TrustedJournal.declineUnapproved`):** khi từ chối một ứng viên trước khi `approve()` được commit, hãy lấy một khóa loại trừ không gian tên bền vững thông qua `guardStorageDecline` (`StorageDeclineGuard`, gắn với `attemptId`, `guardId`, `owner`, `revision`, `versionDigest`, `topology` và `guardBinding` SHA-256), chặn `reserve`, `submit`, `declineReady` và bàn giao chủ sở hữu cho đến khi được giải phóng với `result: 'declined-unapproved' | 'approval-won'` và `receiptDigest` (hoặc được thu hồi lại theo `recovery: { successor, fenceDigest }`). Trong nhật ký cục bộ, `store.unapprovedKey(input)`, `store.declineUnapproved(input)` (ghi trạng thái kết thúc `'storage-job/declined-unapproved/1'` vào cùng một slot nhật ký để cạnh tranh nguyên tử với `approve()`) và `store.readUnapprovedDecline(input)` dùng để ghi nhận và xác nhận các lượt từ chối trước phê duyệt qua những phản hồi bị thất lạc.
  - **`store.declineReady(options: StorageDeclineOptions)`**: chuyển đổi nguyên tử một mục `'ready'` chưa có bên nhận sang `'withdrawn'` (`StorageJobEntry['state']`), kiểm tra `storageStatus({ ...scope, declineId })` (`declineCheck: { id, released, sampledAfterMs }`), yêu cầu `measuredAt` của quan sát rút lui phải lớn hơn chặt chẽ so với `sampledAfterMs` (đồng hồ của chủ sở hữu), gắn kết mọi bộ bảo vệ `approval-won` trước đó thông qua `release?: Readonly<StorageDeclineRelease>`, gửi `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })`, và chỉ trả về `true` sau khi xác nhận bộ điều khiển đã ghi nhận `declined` tại `revision + 1` mà không có biên nhận ứng dụng (`StorageJobJournal.withdrawalDigest?` cung cấp digest của bằng chứng). Việc thiếu xác nhận sẽ giữ nguyên trạng thái mở cho nghĩa vụ đó.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**: cơ chế tất toán khẩn cấp một lần duy nhất cho một tác vụ có phiên bản đã được chứng minh là đã commit, hết hạn và đã gửi sau sự cố mất chủ sở hữu ngoài dự kiến dưới quyền thực thi `successor` mới hơn hoàn toàn (epoch cao hơn và digest chính sách gốc giống hệt). Yêu cầu `readFence(key)` trả về một `StorageRecovery` (`outcome: 'committed'`, `successor`, `fenceDigest` hex 64 ký tự), hai quan sát mới sau khi ticket hết hạn dưới quyền `successor`, cấu trúc liên kết lưu trữ không thay đổi, và ghi nhận một ngưỡng sàn `minimumEpoch` bền vững vào sổ cái.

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

## Các liên kết hạ tầng được giữ lại {#retained-infrastructure-bindings}

Khi di chuyển một stack ra khỏi hạ tầng cũ thuộc quyền sở hữu của máy chủ (`postgres`, `minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`) chạy qua Unix socket cục bộ như một giao thức giám hộ tường minh sử dụng niêm phong song phương Ed25519 + X25519 ECDH-ES/A256GCM:

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron retained-bindings identity` | In danh tính khóa công khai của bên giám hộ cho niêm phong song phương |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Phê duyệt một ticket liên kết cũ đã rà soát dựa trên chính xác digest khai báo của nó |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Niêm phong hoặc áp dụng một capsule liên kết đã phê duyệt vào tệp đầu ra mới |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Thu hồi một ticket liên kết đã phê duyệt trước đó |

## Bề mặt CLI {#cli-surface}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron infra up` | Cấp phát toàn bộ hạ tầng |
| `omnitron infra down` | Dừng và xóa các container độc lập thuộc quyền sở hữu theo ID Docker đã quan sát. Các volume của chúng được giữ lại. Cờ `--volumes` cũ sẽ trả về lỗi. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Bảng kiểm kê máy chủ cục bộ hoặc các container đã quan sát và cấu hình thiết lập của stack được chọn |
| `omnitron infra logs [service] [-f] [-n N]` | Theo dõi nhật ký container |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Mở shell PostgreSQL của stack cục bộ hoặc chạy SQL một lần. Lệnh trả về mã thoát của client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Mở shell Redis của stack cục bộ hoặc thực thi một lệnh Redis trong cơ sở dữ liệu đã chọn. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Rà soát, thực thi hoặc kiểm tra các migration cho một stack đã đăng ký (bao gồm các migration của bản phát hành cục bộ đã chuẩn bị với `--release --ledger`) hoặc chạy các script migration độc lập của workspace theo thứ tự phụ thuộc. Xem [Di chuyển cơ sở dữ liệu](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Tạo lại các container độc lập thuộc quyền sở hữu và tái sử dụng các volume hiện có của chúng. |

Khi nhiều stack có cùng dịch vụ trên một máy chủ, hãy chọn tường minh stack sở hữu. CLI đối chiếu các nhãn project và stack rồi mở container đã kiểm tra theo ID. Một cơ sở dữ liệu ứng dụng theo phạm vi bị thiếu sẽ kết thúc lệnh với lỗi. Đối với stack từ xa, hãy mở terminal trên node của nó và chạy lệnh tại đó.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Tham khảo đầy đủ: [CLI / Hạ tầng](./cli.md#infrastructure).

## Các chế độ lỗi {#failure-modes}

| Triệu chứng | Nguyên nhân | Cách khắc phục |
| ------- | ----- | --- |
| Ứng dụng bị kẹt ở trạng thái "waiting for infrastructure" | Dịch vụ thiết yếu không khỏe mạnh hoặc hết thời gian chờ | Chạy `omnitron infra status` để kiểm tra; tăng `startupTimeout` |
| `omnitron infra up` báo xung đột cổng | Hai stack cạnh tranh cùng một cổng | Dùng `portOffsets` trong cài đặt stack |
| Bộ đối chiếu liên tục tạo lại container | Image đã thay đổi nhưng cache bị cũ | Chạy `docker pull` hoặc `omnitron infra reset` |
| Biến môi trường ma xuất hiện trong ứng dụng | Khai báo dịch vụ cũ chưa được dọn dẹp | Bộ dọn dẹp biến ma tự động xử lý; chạy lại sau cửa sổ lưu giữ |
| Kiểm tra sức khỏe đạt nhưng ứng dụng không kết nối được | Tường lửa mạng / lệch mạng Docker | Xác minh container nằm đúng mạng; kiểm tra `omnitron infra logs <service>` |

## Các phản mẫu {#anti-patterns}

- **Ghi cứng `DATABASE_URL` trong mã ứng dụng.** Mục đích cốt lõi của phân hệ này là tiêm biến đó tự động. Hãy đọc `process.env.DATABASE_URL`.
- **Bỏ qua `critical: true` trên các dịch vụ thiết yếu.** Nếu thiếu, ứng dụng sẽ khởi động trước khi cơ sở dữ liệu sẵn sàng và bị sập nghiêm trọng. Giá trị mặc định là `true`; hãy giữ nguyên nó.
- **Dùng chung một thực thể `redis` giữa dev và staging mà không có DB offset.** Không gian khóa sẽ bị xung đột. Hãy sử dụng `portOffsets` và `redisDbOffset`.
- **Dùng lệnh đặt lại container để xóa sạch cơ sở dữ liệu.** Lệnh đặt lại vẫn giữ nguyên các named volume. Hãy dùng quy trình bảo trì đã được rà soát của chính cơ sở dữ liệu để thay đổi nội dung bên trong.
- **Nhúng bí mật vào mẫu biến môi trường dưới dạng giá trị nguyên văn.** Hãy sử dụng mẫu `${secret:X}`; daemon sẽ giải mã tại thời điểm tiêm.
- **Đi vòng qua bộ phân giải để viết tay Docker compose.** Sự sai lệch so với `omnitron.config.ts` sẽ gây ra tình trạng bộ đối chiếu chạy lặp liên tục (thrashing).

## Mức độ sẵn sàng trước khi cấp phát {#readiness-before-provisioning}

Hãy sử dụng `omnitron stack diagnose <project> <stack>` hoặc **Stacks → Diagnose** trước khi khởi động một môi trường. Đây là thao tác quan sát, không phải chạy thử các hook của ứng dụng. Nó phân giải kế hoạch hạ tầng cục bộ bằng chính bộ phân giải của quá trình cấp phát, nhưng không đặt trước cổng hay đăng ký chủ sở hữu mới.

Các yêu cầu cơ sở dữ liệu và bucket được suy luận tự động vẫn được bảo toàn ngay cả khi có ghi đè cổng hoặc thông tin xác thực tường minh. Các khai báo xung đột cho cùng một container sẽ làm từ chối kế hoạch thay vì âm thầm chọn đặc tả của ứng dụng đầu tiên. Một preset dịch vụ không hợp lệ sẽ thất bại trong quá trình phân giải thay vì quay về một kế hoạch cũ khác. Xem [Báo cáo mức độ sẵn sàng trên Console](./console.md#stacks) để biết phạm vi bao phủ và [Mã thoát CLI](./cli.md#stack-management) cho tự động hóa.

## Xem thêm {#see-also}

- [Cấu hình](./configuration.md) — nơi chứa `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Tham chiếu dịch vụ](./services-reference.md) — các phương thức `OmnitronInfra`
- [Kiến trúc](./architecture.md#infrastructure-subsystem) — vị trí của phân hệ này trong tổng thể
