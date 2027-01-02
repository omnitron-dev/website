---
sidebar_position: 8
id: "vi/omnitron/infrastructure"
slug: "/vi/docs/omnitron/infrastructure"
title: "Hạ tầng"
description: "Cấp phát khai báo cho Postgres / Redis / S3 / các container tùy chỉnh."
locale: "vi"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "541cad14af49de83"
---

# Hạ tầng {#infrastructure}

Omnitron xem hạ tầng là **các phụ thuộc khai báo của ứng dụng**. Một ứng dụng khai báo những gì nó cần (một cơ sở dữ liệu Postgres, một thực thể Redis, một daemon blockchain tùy chỉnh, bất cứ thứ gì). Stack sở hữu sẽ cấp phát các dịch vụ còn thiếu, phân giải các tham số kết nối và truyền chúng vào khi ứng dụng khởi động. Một phân bổ nút hoặc stack được quản lý từ bên ngoài sẽ sử dụng các thiết lập kết nối tường minh mà không cần cấp phát thêm bản sao khác của các dịch vụ đó.

Sử dụng [không gian làm việc topology](./topology.md) để kiểm tra các vị trí triển khai và ràng buộc. Việc sửa chữa liên nút, sắp xếp vị trí nhận biết tài nguyên và khôi phục dữ liệu tuân theo [thiết kế control-plane](./resilient-control-plane.md); chỉ riêng việc cấp phát container không tự động hiện thực hóa các bảo đảm đó.

Đã xác minh đối chiếu với `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — dịch vụ điều phối
- `service-resolver.ts` — chọn provider phù hợp cho từng stack
- `container-runtime.ts` — provider Docker
- `stack-infra-manager.ts` — vòng đời theo từng stack
- `server-registry.ts` — sổ đăng ký kết nối bare-metal
- `config-normalizer.ts` — xác thực schema
- `host-ingress.service.ts` — vòng đời ingress dùng chung trên host
- `host-ingress-config.ts` — cấu hình gateway trên host
- `infrastructure-gate.ts` — rào chắn sẵn sàng (chặn khởi động ứng dụng cho đến khi các phụ thuộc khỏe mạnh)
- `phantom-endpoint-janitor.ts` — dọn dẹp các phân giải đã chết
- `presets/` — các preset tích hợp sẵn (postgres, redis, minio, openresty, tor)
- `runtime/` — các hợp đồng runtime của provider
- `types.ts` — các kiểu công khai
:::

## Hai lớp khai báo {#two-layers-of-declaration}

| Lớp | Những gì bạn khai báo | Nơi khai báo |
| --- | --------------------- | ------------ |
| **Hệ sinh thái (Ecosystem)** | Những dịch vụ nào tồn tại cho toàn bộ dự án | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Ứng dụng (App)** | Những gì ứng dụng cụ thể này cần | `config/default.json` → `omnitron: { ... }` |

Lớp hệ sinh thái cho biết "chúng ta chạy Postgres ở cổng 5432 với các cơ sở dữ liệu này"; lớp ứng dụng cho biết "tôi cần truy cập vào cơ sở dữ liệu `main` với các biến môi trường này". Bộ phân giải (resolver) sẽ nối kết cả hai lại với nhau.

## Quyền sở hữu hạ tầng {#infrastructure-ownership}

Quá trình khám phá phụ thuộc trả lời câu hỏi một ứng dụng cần gì. Nó không cấp quyền cho mọi nút được tự ý cấp phát phụ thuộc đó hay chạy các migration của nó. Trường `infrastructureOwnership` của stack khai báo trách nhiệm đó:

| Chế độ | Trách nhiệm |
| --- | --- |
| `stack` (mặc định) | Stack hợp nhất các yêu cầu được khám phá với các khai báo hạ tầng, cấp phát dịch vụ và sở hữu việc chạy migration của chúng |
| `controller` | Một phân bổ nút cục bộ được sinh ra sẽ khởi chạy các ứng dụng bằng các thiết lập kết nối do controller cung cấp; trường `managedOrigin` của nó xác định dự án/stack nguồn |
| `external` | Stack khởi chạy các ứng dụng kết nối tới các dịch vụ hiện có được cấu hình tường minh; một đơn vị vận hành bên ngoài sở hữu việc cấp phát và các migration |

Các phân bổ được sinh ra bao gồm cả hai trường cùng lúc:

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

Controller vẫn chịu trách nhiệm đối với hạ tầng của stack nguồn. Việc khởi động lại phân bổ nút của nó không được diễn giải lại các yêu cầu của ứng dụng thành các container `sample/deployed` mới, thay thế các endpoint cơ sở dữ liệu/Redis mặc định hay chạy lại các migration. Phân bổ được sinh ra giữ nguyên cấu hình ứng dụng đã phân giải và ràng buộc nguồn tường minh của nó. Cơ chế này chi phối các giai đoạn cấp phát và migration của Omnitron; các hook khởi động do ứng dụng sở hữu vẫn tuân theo cấu hình riêng của ứng dụng và phải tôn trọng cùng một chính sách sở hữu.

Các chế độ không sở hữu (non-owning) chỉ áp dụng cho các phân bổ ứng dụng cục bộ, không áp dụng cho stack từ xa/cluster của controller. Chúng từ chối các khai báo hạ tầng cấp stack và `serviceOverrides`, đồng thời bỏ qua các giá trị mặc định của hệ sinh thái thuộc về các stack khác; hãy cung cấp các kết nối ứng dụng một cách tường minh. Một stack sở hữu vẫn có thể sử dụng ghi đè external theo từng dịch vụ khi chỉ một số phụ thuộc nằm bên ngoài. Chẩn đoán quyền sở hữu phân biệt các trường hợp này với tình trạng Docker daemon không khả dụng. Trạng thái sẵn sàng bên ngoài vẫn là **chưa xác định (unknown)** cho đến khi khả năng truy cập endpoint, thông tin xác thực và schema được xác minh bằng các bước kiểm tra phù hợp; việc bỏ qua cấp phát không phải là bằng chứng cho thấy cơ sở dữ liệu đã sẵn sàng.

Việc làm mới quyền sở hữu có thể giải phóng các bộ giám sát trong tiến trình (in-process monitor) đã lỗi thời khi một stack chuyển sang trạng thái không sở hữu. Nó không dừng hoặc xóa các container, không thay đổi volume hay chạy migration. Một phân bổ cũ có `managedOrigin` nhưng không có chế độ sở hữu tường minh sẽ thất bại theo cơ chế đóng an toàn (fail closed) cho đến khi được di chuyển (migrate). Một cấu hình được sinh ra trước đây chưa có ràng buộc không thể được nhận diện chỉ từ tên của nó; nó cần một ràng buộc nguồn đã kiểm duyệt và runtime tương thích. Trình sinh mới không tự động sửa hồi tố các nút đang chạy.

Lệnh dừng bảo trì với `--keep-infrastructure` cũng lưu giữ một chính sách bảo tồn bền vững. Quy trình khởi động bảo tồn đã được rà soát sẽ kiểm tra lại các tài nguyên native hiện có mà không cấp phát lại hay chạy lại thiết lập và migration. Các lệnh khởi động thông thường và tự động khởi động không thể bỏ qua chính sách đó. Hãy làm theo [hướng dẫn rà soát khởi động bảo tồn](./cli.md#restart-with-preserved-infrastructure) khi tiếp tục bản phát hành được giữ lại; chỉ chọn đối soát được rà soát riêng khi các thay đổi đó là có chủ đích.

## Trạng thái sẵn sàng bao gồm thiết lập dịch vụ bắt buộc {#readiness-includes-required-service-setup}

Một container đang chạy, một bài kiểm tra sức khỏe native thành công và quá trình thiết lập dịch vụ hoàn tất là ba sự kiện tách biệt nhau. Omnitron lưu giữ cả ba. Một preset có `postProvision` phải hoàn thành thành công trước khi hạ tầng chuyển sang trạng thái sẵn sàng. Việc tạo cơ sở dữ liệu PostgreSQL cùng các extension bắt buộc, và tạo bucket MinIO với quyền truy cập ẩn danh bị vô hiệu hóa, đều là các thiết lập bắt buộc. Thành công một phần không cho phép stack báo cáo trạng thái sẵn sàng; thông tin chẩn đoán sẽ xác định rõ khai báo bị lỗi.

Sử dụng `omnitron infra status --stack <project>/<stack>` hoặc `omnitron stack status <project> <stack>` để xem trạng thái thiết lập và nguyên nhân. Console hiển thị cùng bằng chứng đó trong mục Containers và hạ tầng của stack. Cột trạng thái sức khỏe Docker vẫn giữ kết quả kiểm tra native; nó có thể hiển thị `healthy` ngay bên cạnh một thiết lập bị lỗi. `pending` nghĩa là thiết lập chưa hoàn tất, `ready` xác nhận đã hoàn tất cho thế hệ container được quan sát, và `failed` bao gồm nguyên nhân lỗi. Việc thiếu quan sát thiết lập đồng nghĩa với **chưa được xác minh**; một daemon cũ hơn hoặc danh sách chỉ có thông tin native không thể chứng minh thiết lập đã thành công. Khi daemon cục bộ không khả dụng, lệnh `infra status` không chỉ định phạm vi sẽ gắn nhãn dữ liệu chỉ ở mức native.

Khi không có `--stack`, bảng kiểm kê sẽ bao phủ máy hiện tại. Với `--stack example/dev`, controller phân giải dự án và stack công khai, sau đó chọn các container cục bộ dựa theo nhãn sở hữu đã đăng ký của chúng. Đối với stack từ xa hoặc cluster, câu trả lời đến từ các nút của nó. Một nút báo cáo không có dịch vụ nào được nhận diện riêng biệt với một nút không gửi báo cáo kiểm kê. Độ phủ theo từng nút không đầy đủ sẽ trả về mã thoát khác 0 và vẫn giữ lại các dòng từ những nút có phản hồi. Nếu controller không thể phân giải stack được yêu cầu, lệnh sẽ báo lỗi.

Thiết lập bị lỗi sẽ được thử lại với khoảng lùi có giới hạn (bounded backoff) trong khi sức khỏe native còn cho phép. Điều này không khởi động lại một container vốn đang khỏe mạnh. Định danh container mới, thời điểm khởi động lại hoặc các khai báo thiết lập bị thay đổi sẽ làm mất hiệu lực của xác nhận trước đó. Quá trình chuyển giao backend vẫn bảo toàn các quan sát này; việc thăm dò native không thể xóa bỏ trạng thái thiết lập bị lỗi. Một backend cũ hơn sẽ không áp đặt các chẩn đoán thiết lập mới này sau khi khôi phục phiên bản trước (rollback).

Các hook của preset tùy chỉnh phải có tính lũy đẳng (idempotent) và ném lỗi khi bất kỳ bước bắt buộc nào thất bại. Các extension PostgreSQL phải tồn tại trong image đã chọn. Các lần thử lại thiết lập MinIO sẽ khôi phục `anonymous=none` ngay cả đối với bucket được tạo bởi cấu hình cũ hơn. Lỗi thiết lập sử dụng chẩn đoán Titan và ẩn thông tin xác thực dịch vụ đã biết trước khi cắt gọn văn bản. Kết quả sẵn sàng của hạ tầng không chứng thực cho các migration schema của ứng dụng, các dịch vụ bên ngoài hay sức khỏe đầu cuối (end-to-end) của ứng dụng; những thành phần đó có các bước kiểm tra riêng biệt.

Bài kiểm tra hồi quy native `node test/runtime/preset-readiness.mjs dist` (chạy từ `apps/omnitron` sau khi build) yêu cầu các image preset PostgreSQL và MinIO đã được cache sẵn. Nó chỉ tạo các container riêng tư không có mạng hay cổng công khai (published port), giới hạn CPU/bộ nhớ cùng dữ liệu lưu trên bộ nhớ, và xóa bỏ chính xác các container đó ngay sau khi hoàn tất.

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

- **Viết tắt preset** — `{ preset: 'postgres', config?: {...} }`. Sổ đăng ký preset sẽ mở rộng thành một `IServiceRequirement` đầy đủ.
- **Yêu cầu đầy đủ** — đối tượng `IServiceRequirement` trực tiếp dành cho các dịch vụ tùy chỉnh.

### Các preset tích hợp sẵn {#built-in-presets}

| Preset | Loại | Cổng mặc định | Ghi chú |
| ------ | ---- | ------------- | ------- |
| `postgres` | database | `5432` | Có thể cấu hình extension, cơ sở dữ liệu, phiên bản |
| `redis` | cache | `6379` | Có thể cấu hình chính sách maxmemory |
| `minio` | storage | `9000` (API), `9001` (console) | Các bucket, hạn mức (quota), công khai/riêng tư |
| `openresty` | gateway | `8080` | Mount `configDir`, Lua hỗ trợ tải nóng (hot-reload) |
| `tor` | daemon | có thể cấu hình | Hỗ trợ dịch vụ ẩn (hidden service) |

Các preset được đánh phiên bản: việc nâng phiên bản omnitron có thể thay đổi các giá trị mặc định của preset, nhưng mỗi dự án sẽ cố định cấu hình hệ sinh thái riêng của mình.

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

## Lớp ứng dụng — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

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

Bộ phân giải hợp nhất khai báo này với khai báo ở cấp hệ sinh thái và tạo ra phần truyền biến môi trường cho từng ứng dụng.

### Các giá trị boolean viết tắt {#shorthand-booleans}

| Khai báo | Tác dụng |
| -------- | -------- |
| `"database": true` | Tự động tạo một cơ sở dữ liệu cho ứng dụng này trong Postgres dùng chung; truyền `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Gợi ý dialect (kiến trúc preset hỗ trợ các lựa chọn thay thế; hiện tại chỉ có `postgres` được tích hợp sẵn) |
| `"redis": true` | Tự động gán một chỉ mục DB Redis trong container Redis dùng chung; truyền `REDIS_URL` |
| `"s3": true` | Bucket mặc định trên MinIO dùng chung (được build từ MinIO Dockerfile tích hợp sẵn trừ khi cố định qua `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket có đặt tên kèm hạn mức (quota) |

`database.dedicated` và `redis.dedicated` tồn tại trên interface TypeScript để phục vụ tương thích trong tương lai nhưng **không được đọc** bởi bộ phân giải — mọi ứng dụng trong một stack đều dùng chung một container PostgreSQL (tách biệt theo cơ sở dữ liệu) và một container Redis (tách biệt theo chỉ mục DB). Hãy sử dụng một stack riêng biệt hoặc một host `serviceOverrides.external` tường minh khi ứng dụng yêu cầu một máy chủ tách biệt.

### Hạ tầng tùy chỉnh {#custom-infrastructure}

Đối với các ứng dụng cần hạ tầng nằm ngoài các preset, hãy khai báo một `IServiceRequirement` đầy đủ dưới mục `infrastructure: { <name>: {...} }`.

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

Các giá trị trong `env` hỗ trợ ba placeholder mẫu:

| Mẫu | Phân giải thành |
| --- | --------------- |
| `${host}` | Tên host / địa chỉ IP do trình cấp phát phân giải |
| `${port:<name>}` | Cổng đã phân giải cho tên cổng tương ứng |
| `${secret:<name>}` | Giá trị bí mật đã giải mã tại thời điểm runtime |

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

Thiết lập `networkMode` ở cấp stack hoặc thông qua biến môi trường; bộ phân giải sẽ chọn biến thể tương ứng.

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

**Cổng hạ tầng (infrastructure gate)** (`infrastructure-gate.ts`) chặn việc khởi động ứng dụng cho đến khi mọi dịch vụ có `critical: true` đều khỏe mạnh. Các dịch vụ không thiết yếu (non-critical) được xử lý theo cơ chế nỗ lực tối đa (best-effort).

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

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — tắt tính năng cấp phát, trỏ tới một máy chủ hiện có.
- `docker: { ... }` — ghi đè cấu hình Docker.
- `bareMetal: { ... }` — ghi đè cấu hình bare-metal.
- `startupTimeout?: number` — ghi đè thời hạn chờ sẵn sàng khi khởi động (ms).
- `disabled: true` — bỏ qua hoàn toàn dịch vụ này đối với stack này.

Các ghi đè cũng có thể được giới hạn phạm vi theo từng ứng dụng bằng cách sử dụng các khóa `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Trình cung cấp Docker {#docker-provider}

Docker là lựa chọn mặc định cho các stack `dev` / `test`. Trình cung cấp này sẽ:

1. Tải image về (nếu chưa có sẵn ở máy cục bộ).
2. Tạo mạng container nếu chưa tồn tại.
3. Khởi chạy container với các port / volume / env đã khai báo.
4. Kiểm tra định kỳ (poll) healthcheck của Docker cho đến khi ở trạng thái healthy (hoặc hết `startupTimeout`).
5. Báo cáo `ContainerState` cho resolver.

Vòng đời container được đối soát (reconcile) liên tục — trình cung cấp định kỳ xác minh các dịch vụ đã khai báo khớp với các container đang chạy. Các container bị lệch cấu hình (drift) sẽ được khởi động lại; các container mồ côi sẽ bị xóa.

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
trường `privileged` hay `capabilities`.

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

Kích thước bộ nhớ sử dụng đơn vị nhị phân của Docker. Giới hạn RAM hoặc mức đặt trước
(reservation) dương phải tối thiểu là 6 MiB; mức đặt trước không thể vượt quá giới hạn
cứng khác 0. Mức đặt trước là mục tiêu mềm, không phải mức trần cứng. Giá trị bộ nhớ
hoặc CPU bằng 0 sẽ gỡ bỏ giới hạn đó; nó không cấu hình swap. Giá trị CPU phải hữu hạn,
không âm và có thể biểu diễn chính xác bằng đơn vị nano CPU. Kích thước bộ nhớ dùng chung
bằng 0 sẽ chọn giá trị mặc định của Docker. Trường `docker.shmSize` ở cấp cao nhất, khi
có mặt, sẽ ghi đè `docker.resources.shmSize`.

Quá trình kiểm tra hợp lệ chạy trước khi tạo mạng, volume hoặc container. Sau khi tạo,
Omnitron kiểm tra `HostConfig` thực tế của Docker, bao gồm cả các ghi đè CPU-quota;
chỉ riêng nhãn đặc tả mong muốn (desired-spec label) không đủ làm bằng chứng rằng các
giới hạn đã được thực thi. Quan sát tương tự cũng tham gia vào quá trình đối soát hạ tầng
và tiếp nhận bàn giao (handoff adoption).

**Các bản triển khai hiện có:** các phiên bản trước đây có thể giữ lại khai báo tài nguyên
mà không truyền chúng cho Docker. Quá trình đối soát hiện báo cáo các container đó là
cần tạo lại, bao gồm cả các dịch vụ có trạng thái (stateful). Hãy kiểm tra kế hoạch, named
volume, image được ghim và các giới hạn thực tế trước cửa sổ bảo trì. Quá trình bàn giao
backend (backend handoff) phải từ chối hạ tầng không khớp thay vì âm thầm chấp nhận;
ID container thay thế là điều bình thường khi cần tạo lại. Các named volume hiện có được
tái sử dụng, nhưng việc thay thế container sẽ làm gián đoạn dịch vụ.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Các named volume được tạo theo yêu cầu và tồn tại qua các lần khởi động lại
container. Bind mount đọc nguyên văn từ các đường dẫn trên host.

## Trình cung cấp bare-metal {#bare-metal-provider}

Đối với các stack `prod` (hoặc bất cứ nơi nào bạn không muốn dùng Docker), hãy khai báo
các gợi ý cấp phát (provisioning hints) bare-metal. Chúng cho Omnitron biết cách
cài đặt / định vị / xác thực dịch vụ trên host đích:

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

Đối với một host bên ngoài mà bạn không quản lý, nên ưu tiên dùng
`serviceOverride` của stack với `external: { host, ports }` (xem bên dưới) —
cách này tắt việc cấp phát và chỉ đấu nối kết nối.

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

Không có lớp khám phá dịch vụ (service-discovery) ở đây (không có trình cung cấp
`consul` / `k8s`) — cấu hình bare-metal mô tả quá trình cài đặt + bố cục trên đĩa.
Các endpoint bên ngoài đang hoạt động được đấu nối thông qua `serviceOverrides.external`.

### Theo dõi các gói trên host {#tracking-host-packages}

Khai báo các phần phụ thuộc của host bên dưới biến thể bare-metal sử dụng chúng. Ví dụ: một dịch vụ sử dụng proxy Tor của hệ thống có thể theo dõi bản phát hành ổn định cho bản phân phối của host.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Kho lưu trữ HTTPS tùy chọn sẽ chọn kênh nhị phân `<VERSION_CODENAME>/main` của nó. Hãy cấu hình nó trên node bằng khóa `Signed-By` có phạm vi giới hạn. Nếu không có kho lưu trữ, chính sách APT của host sẽ chọn gói ứng viên. Một phần phụ thuộc systemd như `Requires=tor@default.service` chỉ sắp xếp thứ tự các dịch vụ và không mang ràng buộc phiên bản gói.

`omnitron infra inspect <project>/<stack>` đọc các chỉ mục cục bộ và báo cáo phiên bản đã cài đặt, phiên bản ứng viên, các gói đang bị giữ phiên bản (package hold) và các trường hợp lệch nguồn. Quản trị viên có thể xem cùng bằng chứng đó tại **Stacks → Diagnose → Inspect hosts** trong Console. Quá trình cấp phát stack làm mới danh sách gói trong một thư mục trạng thái APT riêng tư `0700` không đặc quyền trước khi phân giải phiên bản. Bản xem trước liệt kê mọi phần phụ thuộc bắc cầu mới. Quá trình cấp phát kiểm tra lại lựa chọn và từ chối việc gỡ bỏ, hạ cấp, thay đổi đối với các gói đã cài đặt khác hoặc tập hợp phần phụ thuộc bị thay đổi. Các script của người bảo trì gói có thể khởi động lại dịch vụ, vì vậy hãy xem xét việc nâng cấp trực tiếp trong một cửa sổ bảo trì. Việc kiểm tra gói chạy khi kiểm tra (inspection) và khi cấp phát (provisioning). Hãy cấu hình bảo trì vá lỗi định kỳ trên host khi bạn cần cập nhật giữa các lần triển khai.

Đối với các dịch vụ bare-metal được phát hành dưới dạng tệp lưu trữ đã xác minh thay vì các gói của bản phân phối, hãy khai báo `binaryRelease` (`name`, `version`, `executables`, và `archives[arch]` theo từng kiến trúc với `url`, `sha256` cùng `directory` tùy chọn). Quá trình cấp phát sẽ xác minh mã băm (digest) của tệp lưu trữ và giải nén các tệp thực thi vào `/opt/omnitron/binaries/<name>/<version>` bằng trình xác minh Python 3.9+ trên host.

Preset `tor` của Docker có vòng đời gói riêng biệt. Entrypoint Alpine 3.24 của nó phân giải Tor từ nhánh ổn định khi khởi động, kể cả khi container đã cài đặt sẵn một gói. Các tiến trình đang chạy giữ nguyên tệp nhị phân hiện tại của chúng cho đến khi được khởi động lại. Hãy kiểm tra proxy hệ thống và onion gateway một cách độc lập.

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

Trạng thái sức khỏe (health) chỉ là kết quả kiểm tra Docker hiện tại khi container đang ở
trạng thái `running`. Một container đã dừng, tạm dừng hoặc đang khởi động lại sẽ báo cáo
trạng thái vòng đời của nó và `health: none`; kết quả kiểm tra đã lưu của Docker từ lần
chạy trước không được tái sử dụng làm phán quyết hiện tại. `startedAt` và `healthCheck`
(`{ completedAt, exitCode }`) chỉ được điền vào `IStackInfraStatus['services'][name]` khi
container đang `running`, `exitCode` là một số nguyên an toàn, và phép so sánh ở độ chính xác
nano giây xác nhận `completedAt >= startedAt` — các probe từ vòng đời trước đó của
container sẽ bị loại bỏ ngay cả trong cùng một mili giây. `healthCheck` là siêu dữ liệu chẩn
đoán cho native probe hoàn thành gần nhất (tách biệt với trạng thái `health` tổng hợp, và
nó có thể lặp lại qua các lần poll khi chưa có probe mới hơn hoàn thành). Cơ chế xét duyệt
bảo toàn (preservation admission) và `doctor` (`infra.health-probe`) bắt buộc phải có các
native probe mới: chuỗi `healthy` tổng hợp của Docker không còn đủ nữa nếu probe hoàn thành
gần nhất cho `(containerId, startedAt)` hiện tại bị thiếu, cũ (mặc định cũ hơn 60 giây hoặc
`interval + timeout`) hoặc thất bại (`exitCode !== 0` hoặc `failingStreak > 0`); kiểm tra
trước bảo toàn (preservation preflight) báo cáo `probe-pending` khi một probe cũ hoặc thất
bại nằm trên một thế hệ container không đổi vốn đang ở trạng thái khỏe mạnh (cho phép bước
chấp nhận sau khởi động chờ trong thời hạn quan sát của nó) và chặn với `probe-unverified`
khi không thể xác lập bằng chứng probe. Các lỗi thoát, OOM kill và lý do của chúng vẫn có
sẵn trong `error`. Giá trị đọc được này cũng cung cấp dữ liệu cho CLI, Console (**Not ready**)
và sơ đồ topology.

Sau khi Docker daemon cục bộ khởi động lại, các container `always`/`unless-stopped` được
giữ lại đã thoát với mã `255` sẽ được tự động khôi phục khi một container cùng nhóm
(sibling) khởi động lại trong vòng hai phút, và một checkout gateway được nạp lại sẽ xác
minh các cây thư mục đã mount và các byte Lua của nó đối chiếu với các worker thay thế
(sử dụng `omnitron stack revalidate --checkout-restart` hoặc `xec update revalidate` để
bắc cầu cho các backend cũ hơn).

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

Trình đối soát chạy mỗi 30 giây, cộng thêm theo yêu cầu (`omnitron infra up` /
`infra down`).

### Áp dụng các khai báo đã thay đổi {#applying-changed-declarations}

Sau khi đọc lại cấu hình của một dự án, việc khởi động stack đang dừng hoặc
gặp lỗi sẽ phân giải lại khai báo hạ tầng hiện tại. Trình quản lý cục bộ và
node tiếp nhận áp dụng kế hoạch này thông qua cùng một luồng cấp phát. Một
observer hiện có được tái sử dụng; khai báo đầu tiên của nó không phải là bộ
nhớ đệm vĩnh viễn. Việc khởi động một stack đang chạy vẫn giữ tính lũy đẳng
(idempotent) và không triển khai các thay đổi cấu hình.

Image, biến môi trường, điểm gắn (mount), lệnh hoặc kiểm tra sức khỏe gốc
(native health check) bị thay đổi sẽ đi qua quá trình đối soát đặc tả thông
thường. Chỉ những container bị ảnh hưởng mới được tạo lại; các dịch vụ không
thay đổi vẫn giữ nguyên danh tính gốc của chúng. Các named volume được giữ
nguyên tại chỗ. Việc thay đổi thiết lập cơ sở dữ liệu hoặc bucket sẽ làm mất
hiệu lực kết quả sẵn sàng (readiness) trước đó ngay cả khi đặc tả container
không đổi, và các thiết lập bắt buộc phải thành công trở lại. Việc thay thế
container có thể làm gián đoạn dịch vụ bị ảnh hưởng: hãy lên kế hoạch cho sự
gián đoạn đó và xác minh tính tương thích dữ liệu/schema trước khi áp dụng một
khai báo đã thay đổi.

Ứng viên hoàn chỉnh được phân giải trước khi thay thế định nghĩa trước đó. Các
lượt quét sức khỏe trước đó, quá trình đối soát gốc và dọn dẹp endpoint sẽ
hoàn tất xả (drain) trước. Các thao tác cấp phát, dừng, làm mới quyền sở hữu
hoặc bàn giao backend đồng thời không thể âm thầm xác nhận một thao tác xung
đột cho cùng một stack. Một lần thử lại thất bại vẫn giữ lại observer và
trạng thái mong muốn đã được chấp nhận để chẩn đoán và thử lại. Việc phân giải
không hợp lệ sẽ giữ nguyên định nghĩa trước đó.

Việc xóa một khai báo sẽ giải phóng observer của nó; thao tác này **không** xóa
container đó hay dữ liệu của nó. Việc xóa tường minh vẫn yêu cầu đi qua luồng
dừng đã được rà soát thông thường cho các tài nguyên thuộc sở hữu của stack.
Việc làm mới quyền sở hữu chỉ dành cho giám sát cũng vẫn tách biệt: nó không
thể thay đổi đặc tả của một container được giữ lại.

Chạy `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`
từ `apps/omnitron` sau khi build để kiểm thử việc cấu hình lại gốc, thử lại
lũy đẳng và dừng/khởi động đã rà soát với một volume sentinel được giữ lại.
Fixture sử dụng hai container cô lập từ `alpine:3.24` đã cache, không mở port
nào, và chỉ xóa các container cũng như volume tạm của chính nó sau khi xác
minh.

### Container bạn đã dừng tự khởi động lại {#a-container-you-stopped-comes-back}

Đây là nhánh mà người vận hành thường gặp đầu tiên và rất dễ nhầm lẫn với
hiện tượng khác. **Một dịch vụ đã được khai báo nhưng không chạy sẽ được khởi
động lại trong vòng một nhịp (tick)** — tối đa 30 giây sau khi bạn dừng nó,
lệnh `docker stop` trông như bị hoàn tác. Daemon sẽ ghi log
`Service not running — auto-restarting`.

Điều này rất đáng lưu ý trước khi bạn cố gắng tái hiện sự cố gián đoạn đối
với hạ tầng: `docker stop sample-dev-redis` chỉ có tác dụng cho đến nhịp đối
soát tiếp theo, chứ không giữ dịch vụ ở trạng thái tắt. Giá trị
`RestartCount` của chính container vẫn là `0` — không phải Docker làm việc đó
— trong khi `StartedAt` thay đổi, đó là cách bạn phân biệt hành vi này với
chính sách khởi động lại (restart policy) của Docker. Để giữ một dịch vụ ở
trạng thái tắt, hãy dừng nó thông qua `omnitron infra down` (đây là ý định đã
khai báo, không phải sai lệch để trình đối soát khắc phục), hoặc chạy một
container dùng một lần mà daemon không quản lý.

### Khi nào trình đối soát ngừng thử lại {#when-it-stops-trying}

Một lần khởi động lại thất bại sẽ bước vào cơ chế lùi lũy thừa (exponential
backoff): 30 giây, nhân đôi dần lên đến mức trần 15 phút. Việc khôi phục một
container đang chạy nhưng ở trạng thái **unhealthy** cũng sử dụng cùng độ trễ
đó và tính mọi lần thử tạo lại, bao gồm cả lần tạo thành công nhưng container
mới chưa đạt trạng thái khỏe mạnh. Trạng thái `starting`, trạng thái sức khỏe
không xác định và một lệnh gọi tạo thành công không được tính là đã khôi phục.
Một container đang chạy được quan sát ở trạng thái `healthy` (hoặc không khai
báo probe gốc), không có thiết lập bắt buộc nào bị lỗi, sẽ xóa độ trễ này.
Thời gian backoff vẫn hiển thị trong log chẩn đoán của daemon.

Việc khôi phục trạng thái unhealthy đòi hỏi tất cả các điều kiện sau:

- Các lần probe Docker hoàn tất và thất bại khác nhau đối với cùng một
  container ID đầy đủ và `StartedAt`; việc đọc lại một kết quả đã cache không
  được tính là một lần thất bại khác.
- Ít nhất 60 giây kể từ lần quan sát hợp lệ đầu tiên về phiên bản
  (incarnation) unhealthy đó, kèm theo một lỗi mới tại hoặc sau mốc thời gian
  này.
- Lần probe cuối cùng không cũ hơn 60 giây, không có dấu thời gian ở tương lai
  hoặc trước thời điểm khởi động hiện tại của container. Bằng chứng gốc bị
  thiếu hoặc không hợp lệ sẽ giữ nguyên container tại chỗ và ghi log lý do
  quá trình khôi phục đang chờ.
- Độ trễ thử lại đã hết hạn và một lần kiểm tra gốc mới nhất được thực hiện
  ngay trước khi xóa. Một container đã phục hồi, đã khởi động lại hoặc đã được
  thay thế sẽ hủy bỏ quyết định đó.

Trạng thái `restarting` của chính Docker được giao lại cho chính sách khởi
động lại gốc của nó. Khôi phục sức khỏe tự động và cấp phát thông thường sử
dụng chung một khóa biến đổi (mutation lock) cho từng container, và cả hai đều
xả hết trước khi quyền sở hữu giám sát được bàn giao. Chỉ đúng ID gốc khớp với
các nhãn cấp phát của Omnitron mới có thể bị xóa. Đầu ra của lệnh probe được
loại trừ khỏi `healthCheck`; siêu dữ liệu chỉ chứa thời gian hoàn thành và mã
thoát (exit code), nhờ vậy đầu ra của lệnh không thể rò rỉ qua trường chẩn
đoán này.

Bàn giao backend vẫn giữ lại bằng chứng lỗi gốc và các độ trễ thử lại. Việc
nhập (import) một bản chụp (snapshot) cũ hơn sẽ bắt đầu một cửa sổ xác nhận
mới: số lượt thăm dò (poll) lịch sử không thể chứng minh các lần thất bại
riêng biệt. Việc khôi phục (rollback) về một backend cũ hơn sẽ khôi phục chính
sách phục hồi của phiên bản đó; nó không giữ lại các đảm bảo an toàn mới hơn.

Để xác minh dấu thời gian probe thực tế của Docker và thời gian gia hạn đã
trôi qua, hãy chạy `node test/runtime/native-health-recovery.mjs dist` từ
`apps/omnitron` sau khi build. Bài kiểm thử sử dụng image `alpine:3.24` đã
cache trong một container dùng một lần với 0.25 CPU, 32 MiB bộ nhớ, không có
mạng, port hay volume. Nó quan sát lỗi và quá trình khôi phục thực tế trong ít
nhất 60 giây, sau đó chỉ xóa container của chính mình.

## Trình dọn dẹp endpoint ảo {#phantom-endpoint-janitor}

Các ứng dụng bị crash hoặc bị xóa để lại các cấu hình tiêm biến môi trường
(env injection) lỗi thời trong state store. Trình dọn dẹp phantom sẽ quét dọn
các mục này:

- Các endpoint chỉ còn được tham chiếu bởi các ứng dụng đã xóa → được đánh dấu
  là phantom.
- Các endpoint phantom cũ hơn cửa sổ lưu giữ sẽ bị loại bỏ khỏi state store.
- Các container Docker bên dưới không bị xóa trừ khi được yêu cầu tường minh
  (người vận hành có thể muốn giữ lại dữ liệu).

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

Chuỗi đứng trước dấu `:` là tên logic được dùng trong template;
`{ secret: 'X' }` tham chiếu tới một khóa trong kho lưu trữ secret đã mã hóa
của daemon (`omnitron secret set X ...`). Secret được phân giải **tại thời
điểm tiêm (injection time)** — không bao giờ được ghi xuống đĩa.

## Kiểm tra sức khỏe cho từng dịch vụ {#health-checks-per-service}

Một kiểm tra sức khỏe (health check) là một cặp phân biệt duy nhất
`{ type, target }`, không phải một tập hợp các khối probe lồng nhau:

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

Bốn loại probe — `http`, `tcp`, `command`, và `jsonrpc` (dành cho các daemon
JSON-RPC 2.0 và RPC node). Cổng hạ tầng (infrastructure gate) sử dụng các
probe này để quyết định khi nào mở cổng khởi động cho các ứng dụng phụ thuộc.

### Probe JSON-RPC có giới hạn và tài khoản probe riêng tư {#bounded-jsonrpc-probes}

Các kiểm tra sức khỏe JSON-RPC giữ nguyên lệnh `CMD-SHELL` và
`containerSpecHash` hiện có trừ khi bạn chủ động bật `boundedProbe: true` (một
`docker.healthCheck` tường minh luôn được ưu tiên hơn). Việc bật/tắt
`boundedProbe` làm thay đổi kiểm tra sức khỏe Docker bất biến và đòi hỏi thay
thế container đã được rà soát theo cả hai chiều (`--infrastructure preserve`
từ chối các sai lệch đặc tả):

- **Giới hạn thời gian chờ có định mức & các cờ `curl` an toàn:** Yêu cầu
  `timeout >= 2ms` ở lớp Docker bên ngoài (mặc định `'10s'`). Omnitron phân bổ
  tổng thời gian truyền tải bằng 80% timeout của Docker và timeout kết nối
  bằng một nửa con số đó, tối đa `2s` (tối thiểu `1ms`; ví dụ: `10s` → `2s` kết
  nối, `8s` `--max-time`), đồng thời chạy `curl -q -sf --globoff --noproxy '*'`
  (tắt `.curlrc`, proxy và URL globbing). Khi không có `requireResult`, nó thay
  thế shell bên ngoài bằng `exec curl ... --output /dev/null`.
- **Xác thực JSON-RPC 2.0 nghiêm ngặt (`requireResult: true`):** Yêu cầu
  `boundedProbe: true`, `curl` 8.4+ và `jq` bên trong container. Giới hạn kích
  thước phản hồi ở `--max-filesize 65536` (64 KiB) và xác minh mã thoát curl
  `0`, HTTP `200`, cùng một đối tượng JSON-RPC 2.0 duy nhất
  (`jsonrpc == "2.0"`, `id == "health"`, không có trường `error`,
  `has("result")`, `.result != null` — `false` và `0` đều hợp lệ — và các số
  hữu hạn). Thiếu `jq` sẽ làm probe thất bại; nội dung phản hồi và lỗi phân
  tích cú pháp bị loại bỏ để đầu ra của probe không thể rò rỉ.
- **Hồ sơ truyền phát nghiêm ngặt (`resultProfile: 'strict-v1'`):** Cơ chế tăng
  cường bảo mật tùy chọn yêu cầu `boundedProbe: true`, `requireResult: true`,
  `timeout >= 1s` ở lớp Docker bên ngoài, POSIX `/bin/sh`, `curl` 8.4+, `jq`
  1.7+ (`--stream`), GNU coreutils `timeout` (gửi tín hiệu theo nhóm tiến
  trình mà không dùng `--foreground`), và một tiến trình init của container có
  khả năng thu dọn (reap) các tiến trình con đã thoát. `curl` nhận 70% timeout
  của Docker (`--max-filesize 65536`), một bộ giám sát độc lập
  `LC_ALL=C timeout --signal=KILL` ở mức 80% sẽ kết thúc toàn bộ nhóm tiến
  trình (bao gồm cả bộ phân tích `jq` bị treo), và `jq -ne --stream` từ chối
  các trường bao (envelope) cấp cao nhất bị trùng lặp (bao gồm cả cách viết
  thoát ký tự và các giá trị đối tượng rời rạc), độ sâu lồng nhau `> 64`, cùng
  các số không hữu hạn/NaN trước khi `jq` kịp gộp chúng lại. Việc bỏ qua
  `resultProfile` sẽ giữ nguyên từng byte của các lệnh được sinh ra hiện có.
- **Thông tin xác thực probe cấp từ Vault (`probeNetrcFile` / `probeNetrcAuth`):**
  Cấp phát hoặc xoay vòng thông tin xác thực bằng
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  lệnh này ghi tệp `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (quyền
  `0600` trong thư mục `0700`). Gắn **thư mục cha** ở chế độ chỉ đọc
  (`readonly: true`, tuyệt đối không gắn trực tiếp tệp vì sẽ ghim inode cũ qua
  các lần xoay vòng nguyên tử) trong `docker.volumes`, sau đó đặt
  `probeNetrcFile: "<mountTarget>/health.netrc"`,
  `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true`, và bỏ `auth` nội
  tuyến. Các daemon xác thực bằng cookie yêu cầu một `command` hoặc
  `docker.healthCheck` tùy chỉnh.

## Tích hợp API gateway {#api-gateway-integration}

Khi `gateway` được cấu hình (preset hoặc tùy chỉnh), Omnitron kết xuất một
cấu hình OpenResty từ `configDir` của bạn cộng với các bản đồ upstream được
tạo tự động (được kết xuất bởi `gateway-render.ts` và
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

Điều này có nghĩa là tiến trình ứng dụng của bạn có thể đổi port mà cấu hình
nginx do người vận hành viết vẫn không thay đổi — bản đồ upstream được tạo ra
luôn trỏ tới vị trí hiện tại. Đặt `GATEWAY_UPSTREAM_TRANSPORT=unix` khi định
tuyến tới các Unix domain socket cục bộ; Omnitron chỉ mở các quy tắc tường lửa
TCP có điều kiện trên máy chủ khi các upstream TCP yêu cầu.

## Ingress công khai do host sở hữu {#host-owned-public-ingress}

Đối với các host Linux production đa tenant, `OmnitronInfra` sở hữu một container OpenResty công khai độc lập với các stack ứng dụng và việc khởi động lại daemon. Container này mang các nhãn `omnitron.host-ingress.*` chuyên biệt và chủ đích bỏ qua `omnitron.managed`, nhãn project cũng như nhãn stack để thao tác tháo dỡ stack và `infra down` thông thường không bao giờ chọn nhầm nó. Trạng thái và các bản snapshot chứng chỉ bất biến riêng tư nằm trong `~/.omnitron/host-ingress` (hãy sao lưu với quyền hạn chế); quá trình xuất bản sử dụng `--pull never` đối với một image được ghim bằng digest `@sha256:...`, một khóa `flock` của Linux và các giới hạn container có ràng buộc (`1` worker, `1` CPU, `256 MiB` RAM, `64` PID, `64 MiB` tmpfs).

Cấu hình host một lần (các thiết lập là bất biến sau khi cấu hình; listener điều khiển chỉ bind vào `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` chỉ định `image` (`openresty/openresty@sha256:...`), `httpPort`, `httpsPort`, `controlPort`, `certificateRoot` và `proxyPolicy` (`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` hoặc `{ "mode": "direct", "trustedCidrs": [] }`). Các HTTP host không xác định và TLS SNI không xác định sẽ bị từ chối.

Các ứng dụng xuất bản route thông qua các generation dạng compare-and-swap được định danh theo bộ tuple chủ sở hữu đầy đủ `(project, stack, app)` (`expectedGeneration: null` chỉ dùng ở lần xuất bản đầu tiên; upstream bị giới hạn ở địa chỉ literal `127.0.0.1` hoặc `::1`; `maxBodyBytes` mặc định là `16 MiB` trong khoảng giới hạn `1–128 MiB`):

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron --json infra ingress status` | Trạng thái chỉ đọc: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Kiểm tra tiếp nhận chỉ đọc (quyền sở hữu, cổng dành riêng, schema, khớp SAN/khóa của chứng chỉ; báo cáo `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Staging bất biến + chạy `nginx -t` thực tế mà không làm thay đổi `current` (`nativeConfigValidated: true`, trả về `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Xuất bản symlink nguyên tử + xác nhận generation qua loopback (hỗ trợ `preparedOwnerRevision` và `takeover` legacy ban đầu) |
| `omnitron --json infra ingress remove <manifest>` | Xóa một chủ sở hữu `(project, stack, app)` trong khi giữ nguyên các tenant khác |
| `omnitron --json infra ingress restore <manifest>` | Rollback một chủ sở hữu về `fromGeneration` được bảo vệ bởi `expectedGeneration` + `expectedOwnerRevision` mà không ảnh hưởng đến các tenant khác |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Rollback bàn giao origin legacy sequence-1 ban đầu trước khi có bất kỳ tenant thứ hai nào tham gia |
| `omnitron --json infra ingress recover` | Hoàn tất hoặc rollback nhật ký xuất bản hay takeover bị gián đoạn sau sự cố |

Để đưa một tenant vào chế độ bảo trì trong quá trình triển khai mà không làm ảnh hưởng đến các tenant khác, hãy giữ nguyên tên miền, TLS và `reservedPorts` của nó, đồng thời thay thế các location của nó bằng `[{ "path": "/", "deny": 503 }]` (trả về `503`, `Retry-After: 60`, `Cache-Control: no-store`). Đối với lần di chuyển ban đầu từ một origin chạy trên host-network do ứng dụng sở hữu, hãy cung cấp một bộ mô tả `takeover` (`containerId`, `containerName`, `expectedLabels` và probe `certificateSha256` dạng leaf DER đã ghim) trong lần `validate`/`apply` đầu tiên; `stack start --infrastructure preserve --dry-run` theo dõi tiền nhiệm đã xác minh dưới mục `retainedIngress`. Thao tác `stack stop` đầy đủ giờ đây có thể hoàn tất việc gỡ bỏ project ban đầu sau khi các route của nó đã được rút lại, xác minh generation đang phục vụ sau đó, proxy host đang hoạt động và danh tính tiền nhiệm đã ngừng hoạt động trong khi chặn việc tự động tạo lại trong lúc dừng chưa hoàn tất. Xem [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-INGRESS.md).

## Gốc lưu trữ và đặt trước theo lô {#storage-roots-and-batch-reservations}

Các tác vụ chạy dài làm tăng kích thước volume cục bộ hoặc bộ nhớ đối tượng MinIO có thể điều phối dung lượng thông qua các lượt đặt trước trên SQLite do bộ điều khiển sở hữu thay vì tranh giành dung lượng ổ đĩa trống. Lưu danh tính hệ thống tệp cục bộ của thực thể (`device` + `inode`) cho ảnh VM, bộ nhớ nền tảng và thư mục tạm bằng `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` (các giá trị ban đầu có thể được nạp sẵn qua `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` và `OMNITRON_STORAGE_SCRATCH_ROOT`, được lưu bền vững trong `SavedDaemonConfig.storageRoots` và không bao giờ hiển thị trong cài đặt daemon RPC). Trên một daemon chủ được quản lý có cấu hình các gốc lưu trữ ảo, chính những gốc này cũng kích hoạt [bảo vệ dự trữ chỉ số của bộ điều khiển](./observability.md#metric-persistence-and-confirmation).

Ba đường dẫn con công khai cung cấp các trình trợ giúp dùng chung về cấp phép, ngân sách và gắn kết worker tin cậy:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError`, cùng các kiểu
  `StorageDeclineOptions`, `StorageRecoveryOptions`, `StorageJobKey`,
  `StorageRecovery`, `StorageObligation`) — đặt trước mức tăng trưởng đỉnh trên
  các thiết bị dùng chung, giới hạn theo từng điểm gắn kết và các gốc
  VM/nền tảng/tạm thời (tính đến mức tăng `2x` trên `minio-data`), gửi từng lô
  dựa trên một lần quan sát mới (`OmnitronInfra.observeStorage`, `reserveStorage`,
  `submitStorage`, `settleStorage`), và giữ nguyên các phiếu chưa tất toán qua
  các lần khởi động lại bộ điều khiển. Truyền `observedSettlement: true` trên
  `StorageBatch` để yêu cầu khớp chính xác phiếu trên `submitStorage`/`settleStorage`
  và một lần quan sát mới sau khi ghi (`settleStorage({ ticket, outcome, snapshot })`)
  khớp với chủ sở hữu và cấu trúc liên kết hiện tại trước khi giải phóng dung lượng
  (nếu bộ điều khiển cũ bỏ qua `observedSettlement: true` trên hợp đồng thuê trả về,
  `runStorageBatch` sẽ hủy lượt đặt trước chưa gửi và trả về
  `{ state: 'reconcile', batch }` thay vì chuyển sang ghi không được bảo vệ).
  Các lô có phiên bản gửi chuỗi hex 64 ký tự `jobVersion` và `withdrawalDigest` trên
  `reserveStorage` (yêu cầu `snapshot.readyDecline === true` khi
  `withdrawalDigest` được đặt) và xác minh `outstandingVersionDigest`,
  `withdrawalDigest`, cùng `outstandingTopology` qua `storageStatus` sau cả
  `reserveStorage` và `submitStorage` trước khi nhận/thực thi hoặc tất toán;
  khi `withdrawalDigest` được đặt, các từ chối về dung lượng (`paused_capacity` bao gồm
  `insufficient` / `expired`), việc thiếu `observedSettlement: true` trên hợp đồng
  thuê trả về, hoặc việc phiếu hết hạn trước khi điều phối sẽ giữ lại lượt đặt trước
  và trả về `{ state: 'reconcile', batch }` cho đến khi `declineReady` xác minh
  việc rút lui và tăng số hiệu chỉnh.
  Trước khi chuẩn bị khởi động lại thời gian chạy, giữ hoàn tác hoặc bàn giao backend,
  `OmnitronDaemon` gọi `StorageAdmission.assertDrained()` và từ chối bàn giao
  trong khi vẫn còn bất kỳ lệnh giữ lưu trữ nào chưa được tất toán. Sau khi bị mất
  phản hồi, hãy đối soát qua `OmnitronInfra.storageStatus` trước khi tất toán hoặc
  gửi lại.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`, `RuntimeCopyRefused`) — tính toán mức dự trữ
  trên từng hệ thống tệp (1/64 dung lượng giới hạn trong khoảng 1–8 GiB) và khoảng
  trống ghi cho MinIO (mức sàn 1% cộng thêm 1 GiB cho các phần chưa rõ kích thước
  hoặc `2x` cho các phần đã biết kích thước), đồng thời cung cấp
  `RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`) được phát ra bởi
  `omnitron --json backend install` khi kiểm tra dự trữ từ chối trước khi tạo
  bản sao. Mục **Containers → Check space** trên Console và
  `omnitron doctor --volumes-only` cũng đọc chính các biên độ này.
- **`@omnitron-dev/omnitron/storage-bootstrap`** (`startStorageBootstrap`,
  `StorageBootstrapOptions<Approval>`, `StorageExecutor<Approval>`) — khởi tạo
  một tiến trình `BootstrapProcess` đã cài đặt đơn thực thể chuyên dụng **mới** bên
  trong tiến trình chủ sở hữu tin cậy và gắn một `StorageExecutor` nhận đơn lẻ vào
  thực thể Titan đã cài đặt mà không tham gia worker hiện có hay tự tìm executor
  từ các export hoặc cấu hình của worker. Xác thực chặt chẽ đối tượng tùy chọn gồm
  9 khóa (`bootstrapPath` là điểm vào đang hoạt động ban đầu, `processName`,
  `definitionName` tùy chọn khi bí danh bản phát hành khác với `defineSystem().name`,
  hàm khởi tạo `root` chính xác, `InstalledRuntimeContext` được xác minh trực tiếp
  với `entry.mode === 'bootstrap'`, `executor` nhận đơn lẻ, `approval` không nullish,
  `recoveryId` tùy chọn, và hàm kiểm tra tính sống/hợp đồng thuê `current()` được
  gọi ở mọi ranh giới khởi động). Từ chối chế độ dự phòng, `requestOnly`,
  `activation: 'after-ready'`, `portOffset`, `bundledModulePath`, cụm đa thực thể
  hoặc khi thiếu hook `afterCreate`. Chạy `executor.prepareAttachment(app, root,
  approval, recoveryId)` trước `afterCreate(app, ModuleClass)`, luôn gọi `cancel()`
  trong `finally` và chờ `attached` khi `{ staged: true }`, chỉ giữ executor mở khi
  đã xác nhận `attached === true`, và đảm bảo dọn dẹp đóng một lần bất biến khi bị
  từ chối, gặp lỗi hoặc khi gọi `shutdown()`.

### Tác vụ lưu trữ tin cậy và nhật ký cục bộ giới hạn {#trusted-storage-jobs}

Đối với các bộ lập lịch tin cậy phải sống sót qua sự cố sập worker mà không thực
thi trùng lặp hay giải phóng dung lượng đã đặt trước quá sớm, hãy kết hợp
`openStorageJournal` với `bindStorageJob` (xem
[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/docs/storage-jobs.md)):

- **Ghim chính sách (`StorageJobPolicy`) & kiểm tra trước phạm vi bao phủ (`doctor --storage-job`)**:
  ghim `project`, `stack`, `job`, `expectedOwner`, tối đa `32` đích `(service, role)`
  duy nhất (`role` thuộc `'postgres-data' | 'postgres-wal' | 'minio-data'`,
  `containerId` dạng hex 64 ký tự, `startedAt`, đường dẫn tuyệt đối `mount`,
  `maxBytes` dương), và tùy chọn `maxScratchBytes`. Bất kỳ mục ghim `'postgres-data'`
  nào đều yêu cầu một mục ghim `'postgres-wal'` tương ứng cho cùng `service` (và
  ngược lại). Chạy `omnitron --json doctor --storage-job <policy.json>` (`<= 128 KiB`,
  thuộc sở hữu của người gọi, không có liên kết tượng trưng hoặc quyền ghi cho
  group/world; loại trừ lẫn nhau với `--compare-volumes`) để xác minh phạm vi bao
  phủ chính sách qua một lần gọi `OmnitronInfra.observeStorage()` mà không đặt trước
  dung lượng hay gửi thao tác ghi (`data.jobCoverage` với số thứ tự đích bắt đầu từ 1,
  `'scratch'`, `writeVerified: false`, và phát hiện `infra.storage-job` nếu bao phủ
  chưa đầy đủ).
- **Bất biến thời gian chạy và hệ thống tệp (`openStorageJournal`)**: nạp `node:sqlite`
  theo kiểu lười và yêu cầu **POSIX + `node:sqlite` có `enableDefensive` và
  `StatementSync.prototype.iterate`** (mức cơ sở đã kiểm thử: **Node.js 24.13.0**).
  Đường dẫn nhật ký phải là đường dẫn chính tắc không chứa symlink bên trong thư mục
  `0700` thuộc sở hữu của `process.getuid()`, với tệp liên kết đơn `0600` (khuyến nghị
  `umask 077`) và khóa `integrityKey` 32 byte ổn định được lưu bên ngoài SQLite (được
  xóa về 0 khi gọi `close()`). Truyền `create: true` **một lần** trong quá trình cấp
  phát và bỏ qua nó ở các lần khởi động thông thường. Toàn bộ siêu dữ liệu và bản ghi
  theo từng khe đều được đệm độ rộng cố định và niêm phong bằng HMAC-SHA256 để các
  cập nhật kết thúc không bao giờ làm phình cơ sở dữ liệu khi đầy dung lượng và không
  có ID nghiệp vụ, chủ sở hữu, điểm gắn kết hay mã băm dạng văn bản thuần nào xuất
  hiện trên đĩa.
- **Dung lượng giới hạn (`StorageJournalFullError`)**: `maxEntries` mặc định là
  `1024` ID trọn đời (bao gồm cả các mục đã tất toán và đã hoàn tác).
  `store.capacity()` báo cáo `{ limit, used, remaining, maxDatabaseBytes,
  settlementReserveBytes, quotaBytes }` — tại `maxEntries = 1024`,
  `maxDatabaseBytes` là `8.25 MiB` (`(maxEntries + 32) * 8192`),
  `settlementReserveBytes` là `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`), và
  `quotaBytes` là `25.75 MiB`. Việc dùng hết ngân sách ID hoặc hạn mức hệ thống tệp
  sẽ ném ra `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`,
  `reason: 'limit' | 'storage'`).
- **Thực thi, rút lui và khôi phục có rào chắn**: chỉ gọi `store.approve(approval)`
  cho một thao tác đã được ủy quyền chưa từng thấy trước đó, lưu bền vững
  `StorageJobKey` trả về, rồi chạy `jobs.run(key.id)`. `run(id)` sử dụng
  `observedSettlement: true`, xác minh chủ sở hữu hiện tại, phiên bản tác vụ đã lưu,
  bằng chứng rút lui và cấu trúc liên kết lưu trữ trước khi thực thi, đồng thời trả
  về `{ state: 'reconcile', batch }` khi có bất kỳ kết quả không chắc chắn nào. Sau
  khi khởi động lại, mở lại nhật ký mà không truyền `create: true`, xác minh
  `store.matchesApproval(reconstructed, savedKey)`, và gọi `jobs.reconcile(savedKey.id)` —
  `reconcile` không bao giờ đặt trước, gửi hay thực thi công việc mới và không bao
  giờ gọi `approve()`.
  - **`StorageApproval.evidence` & tra cứu nghĩa vụ/yêu cầu chỉ đọc**: đính kèm
    tùy chọn `evidence: { proofSha256, review }` (cả hai đều là SHA-256 hex 64 ký tự
    chữ thường) để gắn các phê duyệt vào lược đồ `'storage-job/2'` (`+192` byte khe
    dự trữ, bắt buộc khớp nguyên văn trong `matchesApproval`; các phê duyệt cũ vẫn
    giữ nguyên `'storage-job/1'`). Sử dụng `store.readObligation(id, authority)`
    (`authority`: `storageStatus` + `observeStorage`) để kiểm tra một
    `StorageObligation` có bằng chứng chưa được giải quyết (bao gồm cả các lượt đặt
    trước đã hết hạn nhưng chưa tất toán) mà không phát hành, nhận, gửi hay tất toán,
    và dùng `store.readClaim(key, approval)` để lấy ảnh chụp cục bộ `{ deadlineMs,
    dispatched }` ngay cả sau khi chủ sở hữu đóng phiếu (việc hết hạn không bao giờ
    xóa mất lượt nhận, và không giá trị nào chứng minh việc commit của ứng dụng).
  - **`store.declineReady(options: StorageDeclineOptions)`**: chuyển đổi nguyên tử
    một mục `'ready'` chưa có người nhận sang `'withdrawn'` (`StorageJobEntry['state']`),
    gửi `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })`,
    và chỉ trả về `true` sau khi xác nhận bộ điều khiển đã ghi nhận `declined` ở
    `revision + 1` mà không có biên nhận ứng dụng (`StorageJobJournal.withdrawalDigest?`
    cung cấp mã băm bằng chứng). Nếu thiếu xác nhận, nghĩa vụ vẫn được giữ mở.
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**: tất toán khẩn cấp
    thử một lần cho một tác vụ có phiên bản đã được chứng minh là đã commit, hết hạn
    và đã gửi sau khi mất chủ sở hữu ngoài ý muốn, dưới một quyền thực thi
    `successor` mới hơn hẳn (epoch cao hơn và mã băm chính sách gốc giống hệt). Yêu
    cầu `readFence(key)` trả về một `StorageRecovery` (`outcome: 'committed'`,
    `successor`, `fenceDigest` dạng hex 64 ký tự), hai lần quan sát mới sau khi phiếu
    hết hạn dưới quyền `successor`, cấu trúc liên kết lưu trữ không đổi, và ghi lại
    một ngưỡng sàn `minimumEpoch` bền vững trong sổ cái.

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

## Liên kết hạ tầng được giữ lại {#retained-infrastructure-bindings}

Khi di chuyển một stack rời khỏi hạ tầng cũ do máy chủ sở hữu (`postgres`,
`minio`, `nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`)
chạy qua Unix socket cục bộ như một giao thức giám hộ tường minh sử dụng cơ chế
niêm phong song phương Ed25519 + X25519 ECDH-ES/A256GCM:

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron retained-bindings identity` | In danh tính khóa công khai của bên giám hộ cho niêm phong song phương |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Phê duyệt một phiếu liên kết cũ đã rà soát theo đúng mã băm khai báo của nó |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Niêm phong hoặc áp dụng một gói liên kết đã được phê duyệt vào tệp đầu ra mới |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Thu hồi một phiếu liên kết đã được phê duyệt trước đó |

## Giao diện CLI {#cli-surface}

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron infra up` | Cấp phát toàn bộ hạ tầng |
| `omnitron infra down` | Dừng và xóa các container độc lập thuộc quyền sở hữu theo Docker ID đã ghi nhận. Các volume của chúng được giữ lại. Cờ `--volumes` cũ sẽ trả về lỗi. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Danh mục tài nguyên trên host cục bộ hoặc các container đã ghi nhận và thiết lập của stack được chọn |
| `omnitron infra logs [service] [-f] [-n N]` | Theo dõi log của container |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Mở shell PostgreSQL của stack cục bộ hoặc chạy một câu lệnh SQL. Lệnh trả về mã thoát của client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Mở shell Redis của stack cục bộ hoặc thực thi một lệnh Redis trong cơ sở dữ liệu đã chọn. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Xem xét, thực thi hoặc kiểm tra các migration cho một stack đã đăng ký (bao gồm các migration bản phát hành cục bộ đã chuẩn bị sẵn với `--release --ledger`) hoặc chạy các script migration workspace độc lập theo thứ tự phụ thuộc. Xem [Migration cơ sở dữ liệu](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Tạo lại các container độc lập thuộc quyền sở hữu và tái sử dụng các volume hiện có của chúng. |

Khi nhiều stack có cùng một dịch vụ trên một host, hãy chọn tường minh stack sở hữu. CLI sẽ khớp các nhãn project và stack rồi mở container được kiểm tra theo ID. Nếu thiếu cơ sở dữ liệu ứng dụng theo phạm vi, lệnh sẽ kết thúc với lỗi. Đối với stack từ xa, hãy mở terminal trên node của nó và chạy lệnh tại đó.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Tài liệu tham khảo đầy đủ: [CLI / Hạ tầng](./cli.md#infrastructure).

## Các chế độ lỗi {#failure-modes}

| Triệu chứng | Nguyên nhân | Cách khắc phục |
| ----------- | ----------- | -------------- |
| Ứng dụng bị kẹt ở trạng thái "waiting for infrastructure" | Dịch vụ trọng yếu không khỏe (unhealthy) hoặc bị quá thời gian chờ | Chạy `omnitron infra status` để kiểm tra; tăng giá trị `startupTimeout` |
| `omnitron infra up` báo xung đột cổng | Hai stack tranh chấp cùng một cổng | Dùng `portOffsets` trong cài đặt stack |
| Reconciler liên tục tạo lại container | Image đã thay đổi nhưng cache bị cũ | Chạy `docker pull` hoặc `omnitron infra reset` |
| Biến môi trường "ma" (phantom) trong ứng dụng | Khai báo dịch vụ cũ chưa được dọn dẹp | Phantom janitor sẽ tự động xử lý; chạy lại sau khoảng thời gian lưu giữ (retention window) |
| Kiểm tra sức khỏe đạt nhưng ứng dụng không kết nối được | Tường lửa mạng / sai lệch mạng Docker | Xác minh container đang ở đúng mạng; kiểm tra `omnitron infra logs <service>` |

## Các anti-pattern {#anti-patterns}

- **Hardcode `DATABASE_URL` trong mã ứng dụng.** Mục đích cốt lõi của phân hệ này là tự động inject biến này. Hãy đọc `process.env.DATABASE_URL`.
- **Bỏ qua `critical: true` trên các dịch vụ thiết yếu.** Nếu thiếu, ứng dụng sẽ khởi chạy trước khi cơ sở dữ liệu sẵn sàng và bị sập hoàn toàn. Giá trị mặc định là `true`; hãy giữ nguyên.
- **Dùng chung một instance `redis` giữa dev và staging mà không có DB offset.** Các keyspace sẽ xung đột với nhau. Hãy dùng `portOffsets` và `redisDbOffset`.
- **Dùng thao tác reset container để xóa dữ liệu cơ sở dữ liệu.** Reset vẫn giữ lại các named volume. Hãy dùng quy trình bảo trì đã được rà soát của chính cơ sở dữ liệu đó để thay đổi nội dung bên trong.
- **Nhúng trực tiếp secret dưới dạng chuỗi hằng trong env template.** Hãy dùng template `${secret:X}`; daemon sẽ giải mã tại thời điểm inject.
- **Bỏ qua resolver để tự viết Docker compose bằng tay.** Sự sai lệch so với `omnitron.config.ts` sẽ khiến reconciler chạy vòng lặp liên tục.

## Kiểm tra mức độ sẵn sàng trước khi cấp phát {#readiness-before-provisioning}

Hãy sử dụng `omnitron stack diagnose <project> <stack>` hoặc **Stacks → Diagnose** trước khi khởi chạy một môi trường. Đây là thao tác quan sát, không phải là chạy thử (dry-run) các hook của ứng dụng. Lệnh này phân giải kế hoạch hạ tầng cục bộ bằng chính bộ phân giải (resolver) dùng cho quá trình cấp phát, nhưng không giữ chỗ cổng hay đăng ký chủ sở hữu mới.

Các yêu cầu về cơ sở dữ liệu và bucket được suy luận tự động vẫn được giữ nguyên khi có ghi đè tường minh về cổng hoặc thông tin xác thực. Các khai báo xung đột cho cùng một container sẽ làm kế hoạch bị từ chối thay vì âm thầm chọn đặc tả của ứng dụng đầu tiên. Một preset dịch vụ không hợp lệ sẽ khiến quá trình phân giải thất bại thay vì quay về dùng một kế hoạch cũ khác. Xem [Báo cáo mức độ sẵn sàng trên Console](./console.md#stacks) để biết phạm vi bao phủ và [Mã thoát CLI](./cli.md#stack-management) cho tự động hóa.

## Xem thêm {#see-also}

- [Cấu hình](./configuration.md) — nơi đặt `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [Tham chiếu dịch vụ](./services-reference.md) — các phương thức của `OmnitronInfra`
- [Kiến trúc](./architecture.md#infrastructure-subsystem) — vị trí của thành phần này trong tổng thể
