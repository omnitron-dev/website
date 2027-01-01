---
sidebar_position: 8
id: "vi/omnitron/infrastructure"
slug: "/vi/docs/omnitron/infrastructure"
title: "Hạ tầng"
description: "Cấp phát khai báo cho Postgres / Redis / S3 / các container tùy chỉnh."
locale: "vi"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "34ff68b3955845f2"
---

# Hạ tầng {#infrastructure}

Omnitron xem hạ tầng là **các phụ thuộc khai báo của ứng dụng**. Một ứng dụng khai báo những gì nó cần (cơ sở dữ liệu Postgres, một instance Redis, một daemon blockchain tùy chỉnh, hay bất kỳ thứ gì). Stack sở hữu sẽ cấp phát các dịch vụ còn thiếu, phân giải tham số kết nối và tiêm chúng khi ứng dụng khởi động. Một phân bổ node hoặc stack được quản lý từ bên ngoài sẽ sử dụng cấu hình kết nối tường minh mà không cấp phát thêm bản sao nào của các dịch vụ đó.

Sử dụng [không gian làm việc cấu trúc liên kết](./topology.md) để kiểm tra vị trí đặt và các liên kết. Việc sửa chữa liên node, phân bổ dựa trên tài nguyên và khôi phục dữ liệu tuân theo [thiết kế mặt phẳng điều khiển](./resilient-control-plane.md); chỉ riêng việc cấp phát container không tự triển khai các bảo đảm đó.

Đã đối chiếu với `apps/omnitron/src/infrastructure/`:

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — dịch vụ điều phối
- `service-resolver.ts` — chọn provider phù hợp cho từng stack
- `container-runtime.ts` — provider Docker
- `stack-infra-manager.ts` — vòng đời theo từng stack
- `server-registry.ts` — registry kết nối bare-metal
- `config-normalizer.ts` — kiểm tra hợp lệ schema
- `host-ingress.service.ts` — vòng đời host ingress dùng chung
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
| **Hệ sinh thái** | Các dịch vụ tồn tại cho toàn bộ dự án | `omnitron.config.ts` → `infrastructure: { ... }` |
| **Ứng dụng** | Những gì riêng ứng dụng này cần | `config/default.json` → `omnitron: { ... }` |

Lớp hệ sinh thái nói rằng "chúng ta chạy Postgres tại cổng 5432 với các cơ sở dữ liệu này"; lớp ứng dụng nói rằng "tôi cần truy cập vào cơ sở dữ liệu `main` với các biến môi trường này". Bộ phân giải (resolver) sẽ nối hai lớp đó lại với nhau.

## Quyền sở hữu hạ tầng {#infrastructure-ownership}

Việc phát hiện phụ thuộc chỉ trả lời câu hỏi ứng dụng cần gì. Nó không cấp quyền cho mọi node được tự ý cấp phát phụ thuộc đó hay chạy các migration của nó. Trường `infrastructureOwnership` của một stack khai báo trách nhiệm đó:

| Chế độ | Trách nhiệm |
| --- | --- |
| `stack` (mặc định) | Stack gộp các yêu cầu được phát hiện với khai báo hạ tầng, cấp phát dịch vụ và chịu trách nhiệm chạy migration cho chúng |
| `controller` | Một phân bổ node cục bộ được sinh ra sẽ khởi chạy ứng dụng bằng cấu hình kết nối do controller cung cấp; trường `managedOrigin` của nó xác định dự án/stack nguồn |
| `external` | Stack khởi chạy ứng dụng kết nối tới các dịch vụ hiện có được cấu hình tường minh; một đơn vị vận hành bên ngoài chịu trách nhiệm cấp phát và migration |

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

Controller vẫn chịu trách nhiệm đối với hạ tầng của stack nguồn. Việc khởi động lại phân bổ node của nó không được diễn giải lại các yêu cầu ứng dụng thành các container `sample/deployed` mới, thay thế các endpoint cơ sở dữ liệu/Redis mặc định hoặc chạy lại migration. Phân bổ được sinh ra giữ nguyên cấu hình ứng dụng đã phân giải và liên kết nguồn tường minh của nó. Quy tắc này chi phối các giai đoạn cấp phát và migration của Omnitron; các hook khởi động do ứng dụng sở hữu vẫn tuân theo cấu hình riêng của ứng dụng và phải tôn trọng cùng chính sách sở hữu này.

Các chế độ không sở hữu chỉ áp dụng cho phân bổ ứng dụng cục bộ, không áp dụng cho stack từ xa/cụm (cluster) của controller. Chúng từ chối khai báo hạ tầng ở cấp stack và `serviceOverrides`, đồng thời bỏ qua các giá trị mặc định của hệ sinh thái thuộc về các stack khác; hãy cung cấp cấu hình kết nối của ứng dụng một cách tường minh. Một stack sở hữu vẫn có thể dùng ghi đè ngoài (external override) theo từng dịch vụ khi chỉ một số phụ thuộc nằm bên ngoài. Thông tin chẩn đoán quyền sở hữu phân biệt rõ các trường hợp này với tình huống Docker daemon không khả dụng. Trạng thái sẵn sàng của dịch vụ bên ngoài vẫn ở mức **không xác định** cho đến khi khả năng kết nối tới endpoint, thông tin xác thực và schema được xác minh bằng các bước kiểm tra phù hợp; việc bỏ qua bước cấp phát không phải là bằng chứng cho thấy cơ sở dữ liệu đã sẵn sàng.

Việc làm mới quyền sở hữu có thể giải phóng các bộ giám sát nội tiến trình đã lỗi thời khi một stack trở thành không sở hữu. Nó không dừng hay xóa container, không thay đổi volume và không chạy migration. Một phân bổ cũ có `managedOrigin` nhưng không có chế độ sở hữu tường minh sẽ thất bại an toàn (fail closed) cho đến khi được di trú. Một cấu hình được sinh ra trước đây chưa liên kết không thể được nhận diện chỉ qua tên; nó cần một liên kết nguồn đã được kiểm toán và runtime tương thích. Bộ sinh mới không tự động sửa ngược cho các node đang chạy.

Một thao tác dừng bảo trì với `--keep-infrastructure` cũng giữ lại chính sách bảo toàn bền vững. Thao tác khởi động bảo toàn đã được rà soát sẽ kiểm tra lại các tài nguyên gốc hiện có mà không cấp phát lại hay chạy lại thiết lập và migration. Lệnh khởi động thông thường và autostart không thể bỏ qua chính sách đó. Hãy làm theo [hướng dẫn rà soát khởi động bảo toàn](./cli.md#restart-with-preserved-infrastructure) khi tiếp tục bản phát hành được giữ lại; chỉ chọn đối soát được rà soát riêng khi những thay đổi đó là có chủ đích.

## Trạng thái sẵn sàng bao gồm thiết lập dịch vụ bắt buộc {#readiness-includes-required-service-setup}

Một container đang chạy, một kiểm tra sức khỏe (health probe) gốc thành công và việc thiết lập dịch vụ hoàn tất là ba sự kiện tách biệt. Omnitron lưu giữ cả ba. Một preset có `postProvision` phải hoàn tất thành công trước khi hạ tầng chuyển sang trạng thái sẵn sàng. Việc tạo cơ sở dữ liệu PostgreSQL cùng các extension bắt buộc, và việc tạo bucket MinIO với quyền truy cập ẩn danh bị vô hiệu hóa, đều là các bước thiết lập bắt buộc. Thành công một phần không cho phép stack báo sẵn sàng; thông tin chẩn đoán sẽ chỉ rõ khai báo nào bị lỗi.

Dùng `omnitron infra status --stack <project>/<stack>` hoặc `omnitron stack status <project> <stack>` để xem trạng thái thiết lập và lý do. Console hiển thị cùng bằng chứng đó trong mục Containers và hạ tầng stack. Cột Docker health vẫn là kết quả probe gốc; nó có thể báo `healthy` ngay cạnh một bước thiết lập bị lỗi. `pending` nghĩa là thiết lập chưa hoàn tất, `ready` xác nhận đã hoàn tất cho thế hệ container được quan sát, và `failed` kèm theo lý do lỗi. Một quan sát thiết lập bị thiếu đồng nghĩa với **chưa được xác minh**; daemon phiên bản cũ hoặc danh sách chỉ lấy dữ liệu gốc không thể chứng minh thiết lập đã thành công. Khi daemon cục bộ không khả dụng, lệnh `infra status` không giới hạn phạm vi sẽ gắn nhãn cho dữ liệu chỉ có từ nguồn gốc.

Khi không truyền `--stack`, danh sách kiểm kê sẽ bao phủ máy hiện tại. Với `--stack example/dev`, controller phân giải dự án và stack công khai, sau đó chọn các container cục bộ dựa theo nhãn sở hữu đã đăng ký của chúng. Đối với stack từ xa hoặc cụm, câu trả lời đến từ các node của nó. Một node báo cáo không có dịch vụ nào được phân biệt riêng với một node chưa gửi báo cáo kiểm kê. Độ phủ theo node không đầy đủ sẽ trả về mã thoát khác 0 và giữ nguyên các dòng dữ liệu từ những node có phản hồi. Nếu controller không thể phân giải stack được yêu cầu, lệnh sẽ báo lỗi.

Bước thiết lập thất bại được thử lại với khoảng chờ tăng dần có giới hạn (bounded backoff) chừng nào kiểm tra sức khỏe gốc còn cho phép. Điều này không khởi động lại một container vốn đang khỏe mạnh. Định danh container mới, thời điểm khởi động lại hoặc khai báo thiết lập thay đổi sẽ làm mất hiệu lực xác nhận trước đó. Quá trình chuyển giao backend bảo toàn các quan sát này; việc thăm dò gốc không thể xóa bỏ trạng thái thiết lập thất bại. Một backend cũ hơn sẽ không thực thi các chẩn đoán thiết lập mới này sau khi rollback.

Các hook preset tùy chỉnh phải có tính lũy đẳng (idempotent) và ném lỗi khi bất kỳ bước bắt buộc nào thất bại. Các extension của PostgreSQL phải tồn tại sẵn trong image được chọn. Các lần thử lại thiết lập MinIO khôi phục `anonymous=none` ngay cả với bucket được tạo bởi cấu hình cũ hơn. Lỗi thiết lập sử dụng hệ thống chẩn đoán của Titan và che giấu các thông tin xác thực dịch vụ đã biết trước khi cắt gọn văn bản. Kết quả sẵn sàng của hạ tầng không chứng thực cho quá trình migration schema của ứng dụng, dịch vụ bên ngoài hay sức khỏe đầu-cuối của ứng dụng; các phần đó có các kiểm tra riêng.

Kiểm tra hồi quy gốc `node test/runtime/preset-readiness.mjs dist` (chạy từ `apps/omnitron` sau khi build) yêu cầu các image preset PostgreSQL và MinIO đã được cache sẵn. Nó chỉ tạo các container riêng tư không có mạng hay cổng công khai, giới hạn CPU/bộ nhớ và dữ liệu lưu trên bộ nhớ, rồi xóa chính xác các container đó sau khi chạy xong.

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

Mỗi mục hỗ trợ hai dạng:

- **Viết gọn theo preset** — `{ preset: 'postgres', config?: {...} }`. Registry preset sẽ mở rộng thành một `IServiceRequirement` đầy đủ.
- **Yêu cầu đầy đủ** — đối tượng `IServiceRequirement` trực tiếp cho các dịch vụ tùy chỉnh.

### Các preset tích hợp sẵn {#built-in-presets}

| Preset | Loại | Cổng mặc định | Ghi chú |
| ------ | ---- | ------------- | ------- |
| `postgres` | database | `5432` | Cấu hình được extension, cơ sở dữ liệu, phiên bản |
| `redis` | cache | `6379` | Cấu hình được chính sách maxmemory |
| `minio` | storage | `9000` (API), `9001` (console) | Bucket, hạn mức (quota), công khai/riêng tư |
| `openresty` | gateway | `8080` | Gắn `configDir`, hỗ trợ tải nóng Lua |
| `tor` | daemon | có thể cấu hình | Hỗ trợ hidden service |

Các preset được đánh phiên bản: nâng cấp phiên bản omnitron có thể thay đổi giá trị mặc định của preset, nhưng mỗi dự án tự ghim cấu hình hệ sinh thái của riêng mình.

### Dạng cũ (Legacy) {#legacy-shape}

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

Vẫn hoạt động để tương thích ngược, nhưng map hợp nhất `services: { ... }` là dạng chuẩn mực về sau.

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

Bộ phân giải gộp cấu hình này với khai báo ở cấp hệ sinh thái và tạo ra phần tiêm biến môi trường cho từng ứng dụng.

### Giá trị boolean viết gọn {#shorthand-booleans}

| Khai báo | Tác dụng |
| -------- | -------- |
| `"database": true` | Tự động tạo một cơ sở dữ liệu cho ứng dụng này trong Postgres dùng chung; tiêm `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | Gợi ý dialect (kiến trúc preset hỗ trợ các lựa chọn thay thế; hiện tại chỉ có `postgres` được tích hợp sẵn) |
| `"redis": true` | Tự động gán một chỉ mục DB Redis trong container Redis dùng chung; tiêm `REDIS_URL` |
| `"s3": true` | Bucket mặc định trên MinIO dùng chung (được build từ MinIO Dockerfile đi kèm trừ khi được ghim qua `image` / `docker.image`) |
| `"s3": { "bucket": "X", "quota": "10gb" }` | Bucket có tên cụ thể kèm hạn mức dung lượng |

`database.dedicated` và `redis.dedicated` tồn tại trên interface TypeScript để tương thích trong tương lai nhưng **không được đọc** bởi bộ phân giải — mọi ứng dụng trong một stack dùng chung một container PostgreSQL (tách biệt theo cơ sở dữ liệu) và một container Redis (tách biệt theo chỉ mục DB). Hãy sử dụng một stack riêng hoặc một host `serviceOverrides.external` tường minh khi ứng dụng đòi hỏi một máy chủ cô lập.

### Hạ tầng tùy chỉnh {#custom-infrastructure}

Với các ứng dụng cần hạ tầng ngoài các preset, hãy khai báo một `IServiceRequirement` đầy đủ dưới `infrastructure: { <name>: {...} }`.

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
| `${host}` | Tên máy chủ / IP do bộ cấp phát phân giải |
| `${port:<name>}` | Cổng đã phân giải cho tên cổng được chỉ định |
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

Ứng dụng nhận trực tiếp giá trị `SEARCH_URL=http://localhost:9200` và `SEARCH_API_KEY=<decrypted value>` khi khởi động.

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

**Rào chắn hạ tầng** (`infrastructure-gate.ts`) chặn việc khởi động ứng dụng cho đến khi mọi dịch vụ có `critical: true` đều khỏe mạnh. Các dịch vụ không thiết yếu được xử lý theo hướng nỗ lực tối đa (best-effort).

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

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — tắt việc cấp phát, trỏ tới một máy chủ hiện có.
- `docker: { ... }` — ghi đè cấu hình Docker.
- `bareMetal: { ... }` — ghi đè cấu hình bare-metal.
- `startupTimeout?: number` — ghi đè thời hạn sẵn sàng khi khởi động (ms).
- `disabled: true` — bỏ qua hoàn toàn dịch vụ này cho stack hiện tại.

Các ghi đè cũng có thể giới hạn phạm vi theo từng ứng dụng bằng khóa dạng `<appName>/<serviceName>`:

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Nhà cung cấp Docker {#docker-provider}

Docker là lựa chọn mặc định cho các stack `dev` / `test`. Nhà cung cấp này sẽ:

1. Kéo image về (nếu chưa có trên máy).
2. Tạo mạng container nếu chưa tồn tại.
3. Khởi động container với các cổng / volume / biến môi trường đã khai báo.
4. Thăm dò healthcheck của Docker cho đến khi đạt trạng thái healthy (hoặc hết `startupTimeout`).
5. Báo cáo `ContainerState` cho bộ phân giải.

Vòng đời container được đối chiếu liên tục — nhà cung cấp định kỳ kiểm tra để bảo đảm các service đã khai báo khớp với các container đang chạy. Các container bị sai lệch cấu hình sẽ được khởi động lại; các container mồ côi sẽ bị xóa bỏ.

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

Lưu ý rằng `volumes` là một **map** (`name → path | spec`), không phải mảng, và biến môi trường của container là `environment` (không phải `env`). Không có trường `privileged` / `capabilities`.

### Giới hạn tài nguyên container {#container-resource-limits}

`docker.resources` áp dụng cho cả container service và các ứng dụng Docker thông qua cùng một bộ cấp phát:

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

Dung lượng bộ nhớ sử dụng đơn vị nhị phân của Docker. Giới hạn RAM dương hoặc mức dự trữ (reservation) phải tối thiểu là 6 MiB; mức dự trữ không thể vượt quá giới hạn cứng khác 0. Mức dự trữ là mục tiêu mềm, không phải ngưỡng chặn cứng. Giá trị bộ nhớ hoặc CPU bằng 0 sẽ gỡ bỏ giới hạn đó; điều này không cấu hình swap. Giá trị CPU phải là số hữu hạn, không âm và biểu diễn chính xác được theo đơn vị nano CPU. Kích thước bộ nhớ dùng chung (shared-memory) bằng 0 sẽ chọn giá trị mặc định của Docker. `docker.shmSize` ở cấp cao nhất, khi được khai báo, sẽ ghi đè lên `docker.resources.shmSize`.

Quá trình kiểm tra hợp lệ chạy trước khi tạo mạng, volume hoặc container. Sau khi tạo, Omnitron kiểm tra `HostConfig` thực tế của Docker, bao gồm cả các giá trị ghi đè CPU-quota; riêng nhãn đặc tả mong muốn không phải là bằng chứng cho thấy các giới hạn đang được thực thi. Chính kết quả quan sát này cũng tham gia vào quá trình đối chiếu hạ tầng và tiếp nhận chuyển giao (handoff adoption).

**Các triển khai hiện có:** các phiên bản trước đây có thể giữ lại khai báo tài nguyên mà không truyền chúng xuống Docker. Hiện tại, quá trình đối chiếu sẽ báo cáo những container đó là cần tạo lại, bao gồm cả các service có trạng thái (stateful). Hãy kiểm tra kỹ kế hoạch, các named volume, phiên bản image được ghim và các giới hạn thực tế trước khi bước vào khung thời gian bảo trì. Quá trình chuyển giao backend phải từ chối hạ tầng không khớp thay vì âm thầm chấp nhận; việc thay thế ID container là điều bình thường khi cần tạo lại. Các named volume hiện có được tái sử dụng, nhưng việc thay thế container sẽ làm gián đoạn service.

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

Các named volume được tạo theo nhu cầu và tồn tại xuyên suốt các lần khởi động lại container. Bind mount đọc trực tiếp từ các đường dẫn trên máy chủ (host) theo đúng nguyên văn.

## Nhà cung cấp bare-metal {#bare-metal-provider}

Đối với các stack `prod` (hoặc bất cứ nơi nào bạn không muốn dùng Docker), hãy khai báo các chỉ dẫn cấp phát bare-metal. Những chỉ dẫn này cho Omnitron biết cách cài đặt / định vị / kiểm tra hợp lệ service trên máy chủ đích:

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

Đối với một máy chủ bên ngoài mà bạn không trực tiếp quản lý, hãy ưu tiên sử dụng `serviceOverride` của stack với `external: { host, ports }` (xem bên dưới) — cách đó sẽ tắt việc cấp phát và chỉ đấu nối kết nối.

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

Ở đây không có lớp khám phá dịch vụ (không có nhà cung cấp `consul` / `k8s`) — cấu hình bare-metal mô tả quá trình cài đặt và bố cục trên đĩa. Các endpoint bên ngoài đang hoạt động được đấu nối thông qua `serviceOverrides.external`.

### Theo dõi gói trên máy chủ {#tracking-host-packages}

Khai báo các phụ thuộc của máy chủ bên dưới biến thể bare-metal sử dụng chúng. Ví dụ, một service dùng proxy Tor hệ thống có thể theo dõi bản phát hành ổn định cho bản phân phối của máy chủ.

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

Kho lưu trữ HTTPS tùy chọn sẽ chọn kênh nhị phân `<VERSION_CODENAME>/main` của nó. Hãy cấu hình kho này trên node với một khóa `Signed-By` có phạm vi giới hạn. Nếu không có kho lưu trữ, chính sách APT của máy chủ sẽ chọn gói ứng viên. Một phụ thuộc systemd chẳng hạn như `Requires=tor@default.service` chỉ sắp xếp thứ tự khởi chạy các service và không mang ràng buộc về phiên bản gói.

`omnitron infra inspect <project>/<stack>` đọc các chỉ mục cục bộ và báo cáo phiên bản đã cài đặt, phiên bản ứng viên, các gói bị giữ (hold) và sự sai lệch nguồn. Quản trị viên có thể xem cùng bằng chứng này trong Console tại **Stacks → Diagnose → Inspect hosts**. Quá trình cấp phát stack làm mới danh sách gói trong một thư mục trạng thái APT riêng tư không đặc quyền có quyền `0700` trước khi phân giải phiên bản. Bản xem trước liệt kê mọi phụ thuộc bắc cầu mới. Quá trình cấp phát kiểm tra lại lựa chọn đó và từ chối việc gỡ bỏ, hạ cấp, thay đổi đối với các gói đã cài đặt khác hoặc tập phụ thuộc bị thay đổi. Các script bảo trì gói có thể khởi động lại service, vì vậy hãy rà soát bản nâng cấp trực tiếp trong một khung thời gian bảo trì. Việc kiểm tra gói chạy khi kiểm tra (inspection) và khi cấp phát (provisioning). Hãy cấu hình lịch bảo trì vá lỗi định kỳ trên máy chủ khi bạn cần cập nhật giữa các lần triển khai.

Đối với các service bare-metal được phát hành dưới dạng gói nén đã xác minh thay vì gói phân phối của hệ điều hành, hãy khai báo `binaryRelease` (`name`, `version`, `executables` và `archives[arch]` theo từng kiến trúc với `url`, `sha256` cùng `directory` tùy chọn). Quá trình cấp phát xác minh mã băm của gói nén và giải nén các tệp thực thi vào `/opt/omnitron/binaries/<name>/<version>` bằng trình xác minh Python 3.9+ của máy chủ.

Preset Docker `tor` có vòng đời gói tách biệt. Entrypoint Alpine 3.24 của nó phân giải Tor từ nhánh stable khi khởi động, kể cả khi container đã được cài sẵn gói từ trước. Các tiến trình đang chạy giữ nguyên tệp nhị phân hiện tại cho đến khi được khởi động lại. Hãy kiểm tra proxy hệ thống và onion gateway một cách độc lập.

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

Trạng thái health chỉ là một lượt thăm dò Docker hiện thời trong khi container đang ở trạng thái `running`. Một container đã dừng, tạm dừng hoặc đang khởi động lại sẽ báo cáo trạng thái vòng đời của nó và `health: none`; kết quả thăm dò đã lưu của Docker từ lần chạy trước không được tái sử dụng làm đánh giá hiện tại. `startedAt` và `healthCheck` (`{ completedAt, exitCode }`) chỉ được điền trên `IStackInfraStatus['services'][name]` khi container đang `running`, `exitCode` là một số nguyên an toàn, và phép so sánh ở độ chính xác nano giây xác nhận `completedAt >= startedAt` — các lượt thăm dò từ vòng đời container trước đó sẽ bị loại bỏ ngay cả khi xảy ra trong cùng một mili giây. `healthCheck` là siêu dữ liệu chẩn đoán cho lượt thăm dò gốc hoàn tất gần nhất (tách biệt với `health` tổng hợp, và nó có thể lặp lại giữa các lần thăm dò khi chưa có lượt thăm dò mới hơn nào hoàn tất). Cơ chế chấp thuận bảo toàn (preservation admission) và `doctor` (`infra.health-probe`) bắt buộc phải có các lượt thăm dò gốc mới: chuỗi `healthy` tổng hợp của Docker không còn đủ điều kiện nếu lượt thăm dò hoàn tất mới nhất cho cặp `(containerId, startedAt)` hiện tại bị thiếu, đã cũ (quá 60 giây theo mặc định hoặc vượt quá `interval + timeout`) hoặc thất bại (`exitCode !== 0` hoặc `failingStreak > 0`); bước kiểm tra trước bảo toàn (preservation preflight) sẽ chặn với mã `probe-unverified`. Lỗi thoát, sự kiện OOM kill và nguyên nhân của chúng vẫn được cung cấp trong `error`. Cùng dữ liệu đọc này được truyền cho CLI, Console (**Not ready**) và sơ đồ cấu trúc liên kết (topology).

Sau khi daemon Docker cục bộ khởi động lại, các container được giữ lại với chính sách `always`/`unless-stopped` đã thoát với mã `255` sẽ tự động được khôi phục khi một container anh em khởi động lại trong vòng hai phút, và một checkout gateway được tải lại sẽ xác minh các cây thư mục đã mount và các byte Lua của nó đối chiếu với các worker thay thế (sử dụng `omnitron stack revalidate --checkout-restart` hoặc `xec update revalidate` để làm cầu nối cho các backend cũ hơn).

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

Bộ đối soát chạy mỗi 30 giây, cộng thêm khi được kích hoạt theo yêu cầu (`omnitron infra up` /
`infra down`).

### Áp dụng các khai báo đã thay đổi {#applying-changed-declarations}

Sau khi đọc lại cấu hình của một dự án, việc khởi động stack đang dừng hoặc đang lỗi sẽ phân giải lại khai báo hạ tầng hiện tại. Trình quản lý cục bộ và node tiếp nhận đều áp dụng kế hoạch này thông qua cùng một luồng cấp phát. Một observer hiện có được tái sử dụng; khai báo đầu tiên của nó không phải là bộ nhớ đệm vĩnh viễn. Việc khởi động một stack đang chạy vẫn giữ tính lũy đẳng và không triển khai các thay đổi cấu hình.

Một image, biến môi trường, mount, command hoặc kiểm tra sức khỏe gốc (native health check) bị thay đổi sẽ đi qua quá trình đối soát đặc tả thông thường. Chỉ các container bị ảnh hưởng mới được tạo lại; các dịch vụ không thay đổi vẫn giữ nguyên danh tính gốc của chúng. Các named volume vẫn được giữ nguyên tại chỗ. Việc thay đổi thiết lập cơ sở dữ liệu hoặc bucket sẽ làm mất hiệu lực kết quả sẵn sàng trước đó ngay cả khi đặc tả container không đổi, và phần thiết lập bắt buộc phải thành công trở lại. Việc thay thế container có thể làm gián đoạn dịch vụ bị ảnh hưởng: hãy lên kế hoạch cho sự gián đoạn đó và xác minh khả năng tương thích dữ liệu/schema trước khi áp dụng một khai báo đã thay đổi.

Ứng viên hoàn chỉnh được phân giải trước khi thay thế định nghĩa trước đó. Các lượt quét sức khỏe, quá trình đối soát gốc và dọn dẹp endpoint trước đó sẽ hoàn tất trước. Các thao tác cấp phát, dừng, làm mới quyền sở hữu hoặc bàn giao backend diễn ra đồng thời không thể âm thầm xác nhận một thao tác xung đột cho cùng một stack. Một lần thử lại thất bại vẫn giữ lại observer và trạng thái mong muốn đã được chấp nhận để phục vụ chẩn đoán và thử lại. Quá trình phân giải không hợp lệ sẽ giữ nguyên vẹn định nghĩa trước đó.

Việc xóa một khai báo sẽ giải phóng observer của nó; nó **không** xóa container đó hoặc dữ liệu của container đó. Việc xóa tường minh vẫn yêu cầu đi qua luồng dừng thông thường đã được rà soát đối với các tài nguyên thuộc quyền sở hữu của stack. Việc làm mới quyền sở hữu chỉ dành cho mục đích giám sát cũng vẫn tách biệt: nó không thể thay đổi đặc tả của một container được giữ lại.

Chạy `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json` từ `apps/omnitron` sau khi build để kiểm thử việc cấu hình lại gốc, thử lại lũy đẳng và dừng/khởi động đã rà soát với một volume sentinel được giữ lại. Fixture này sử dụng hai container cô lập từ `alpine:3.24` đã được cache, không publish cổng nào và chỉ xóa các container cũng như volume tạm của riêng nó sau khi xác minh.

### Container bạn đã dừng lại tự khởi động trở lại {#a-container-you-stopped-comes-back}

Đây là nhánh xử lý mà người vận hành thường gặp đầu tiên và rất dễ nhầm với hiện tượng khác. **Một dịch vụ đã được khai báo nhưng không đang chạy sẽ được khởi động lại trong vòng một nhịp đối soát** — tối đa 30 giây sau khi bạn dừng nó, lệnh `docker stop` trông như đã bị hoàn tác. Daemon ghi log `Service not running — auto-restarting`.

Bạn nên biết điều này trước khi thử tái hiện sự cố mất kết nối đối với hạ tầng: `docker stop sample-dev-redis` chỉ kéo dài cho đến nhịp đối soát tiếp theo, chứ không giữ dịch vụ ở trạng thái tắt hẳn. Bản thân `RestartCount` của container vẫn là `0` — không phải Docker làm điều đó — trong khi `StartedAt` dịch chuyển, đó là cách bạn phân biệt hành vi này với chính sách khởi động lại của Docker. Để giữ một dịch vụ ở trạng thái tắt, hãy dừng nó thông qua `omnitron infra down` (đây là một ý định đã được khai báo, không phải sai lệch để bộ đối soát sửa lại), hoặc chạy một container dùng một lần mà daemon không quản lý.

### Khi nào bộ đối soát ngừng thử lại {#when-it-stops-trying}

Một lần khởi động lại thất bại sẽ bước vào cơ chế backoff theo hàm mũ: 30 giây, nhân đôi dần lên đến mức trần 15 phút. Việc khôi phục một container đang chạy nhưng **unhealthy** cũng sử dụng cùng khoảng trễ đó và đếm mọi nỗ lực tạo lại, bao gồm cả một lần tạo thành công nhưng container mới vẫn chưa trở nên khỏe mạnh. Trạng thái `starting`, sức khỏe chưa xác định và một lệnh gọi tạo thành công không được tính là đã khôi phục. Một container đang chạy được quan sát ở trạng thái `healthy` (hoặc không khai báo probe gốc), không có thiết lập bắt buộc nào bị lỗi, sẽ xóa bỏ khoảng trễ này. Backoff vẫn hiển thị rõ trong log chẩn đoán của daemon.

Việc khôi phục trạng thái unhealthy đòi hỏi tất cả các điều kiện sau:

- Các Docker probe đã hoàn tất và thất bại khác nhau cho cùng một ID container đầy đủ và `StartedAt`; việc đọc lại một kết quả đã cache không được tính là một lần thất bại khác.
- Ít nhất 60 giây kể từ lần quan sát hợp lệ đầu tiên về phiên bản unhealthy đó, kèm theo một lần thất bại mới tại hoặc sau mốc thời hạn này.
- Lần probe cuối cùng không cũ hơn 60 giây, không có dấu thời gian ở tương lai hoặc trước thời điểm khởi động hiện tại của container. Bằng chứng gốc bị thiếu hoặc không hợp lệ sẽ giữ nguyên container tại chỗ và ghi log lý do vì sao quá trình khôi phục đang chờ.
- Khoảng trễ thử lại đã hết hạn và một lần kiểm tra gốc mới nhất ngay trước khi xóa. Một container đã khôi phục, được khởi động lại hoặc bị thay thế sẽ hủy quyết định đó.

Trạng thái `restarting` của chính Docker được giao lại cho chính sách khởi động lại gốc của Docker. Cơ chế tự động khôi phục sức khỏe và quá trình cấp phát thông thường sử dụng cùng một khóa đột biến trên từng container, và cả hai đều hoàn tất trước khi quyền sở hữu giám sát được bàn giao. Chỉ đúng ID gốc có các nhãn phân bổ khớp của Omnitron mới có thể bị xóa. Kết quả đầu ra của lệnh probe được loại trừ khỏi `healthCheck`; metadata chỉ chứa thời điểm hoàn tất và mã thoát, do đó đầu ra của lệnh không thể bị rò rỉ qua trường chẩn đoán này.

Quá trình bàn giao backend giữ lại các bằng chứng thất bại gốc và các khoảng trễ thử lại. Việc nhập một snapshot cũ hơn sẽ bắt đầu một cửa sổ xác nhận mới: số lượt poll lịch sử không thể chứng minh các lần thất bại riêng biệt. Việc rollback về một backend cũ hơn sẽ khôi phục chính sách khôi phục của phiên bản đó; nó không giữ lại các đảm bảo an toàn mới hơn.

Để xác minh dấu thời gian probe thực tế của Docker và thời gian ân hạn đã trôi qua, hãy chạy `node test/runtime/native-health-recovery.mjs dist` từ `apps/omnitron` sau khi build. Bài kiểm thử này sử dụng một image `alpine:3.24` đã được cache trong một container dùng một lần với 0.25 CPU, 32 MiB bộ nhớ, không có mạng, cổng hay volume. Nó quan sát quá trình lỗi và khôi phục thực tế trong ít nhất 60 giây, sau đó chỉ xóa container của riêng nó.

## Bộ dọn dẹp endpoint ảo {#phantom-endpoint-janitor}

Các ứng dụng bị crash hoặc bị xóa để lại các cấu hình tiêm biến môi trường cũ trong kho lưu trữ trạng thái. Bộ dọn dẹp endpoint ảo (phantom janitor) sẽ quét dọn các mục này:

- Các endpoint chỉ còn được tham chiếu bởi các ứng dụng đã bị xóa → được đánh dấu là ảo (phantom).
- Các endpoint ảo cũ hơn khoảng thời gian lưu giữ sẽ bị xóa khỏi kho lưu trữ trạng thái.
- Các container Docker bên dưới không bị xóa trừ khi được yêu cầu tường minh (người vận hành có thể muốn giữ lại dữ liệu).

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

Chuỗi trước dấu `:` là tên logic được sử dụng trong các template; `{ secret: 'X' }` trỏ đến một khóa trong kho lưu trữ secret đã mã hóa của daemon (`omnitron secret set X ...`). Các secret được phân giải **tại thời điểm tiêm** — không bao giờ được ghi xuống đĩa.

## Kiểm tra sức khỏe cho từng dịch vụ {#health-checks-per-service}

Một health check là một cặp `{ type, target }` phân biệt duy nhất, không phải một tập hợp các khối probe lồng nhau:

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

Bốn loại probe — `http`, `tcp`, `command` và `jsonrpc` (dành cho các daemon JSON-RPC 2.0 và các node RPC). Cổng kiểm soát hạ tầng sử dụng các probe này để quyết định khi nào mở cổng khởi động cho các ứng dụng phụ thuộc.

### Probe JSON-RPC có giới hạn và tài khoản probe riêng tư {#bounded-jsonrpc-probes}

Các health check JSON-RPC giữ nguyên lệnh `CMD-SHELL` và `containerSpecHash` hiện có của chúng trừ khi bạn chọn bật `boundedProbe: true` (một `docker.healthCheck` tường minh luôn được ưu tiên). Việc bật/tắt `boundedProbe` làm thay đổi health check bất biến của Docker và yêu cầu thay thế container đã được rà soát theo cả hai chiều (`--infrastructure preserve` từ chối các trường hợp lệch đặc tả):

- **Ngân sách timeout & các cờ `curl` an toàn:** Yêu cầu `timeout` Docker bên ngoài `>= 2ms` (mặc định `'10s'`). Omnitron phân bổ tổng thời gian truyền tải ở mức 80% của timeout Docker và timeout kết nối ở mức một nửa con số đó tối đa `2s` (tối thiểu `1ms`; ví dụ, `10s` → `2s` kết nối, `8s` `--max-time`) và chạy `curl -q -sf --globoff --noproxy '*'` (vô hiệu hóa `.curlrc`, proxy và URL globbing). Khi không có `requireResult`, nó thay thế shell bên ngoài bằng `exec curl ... --output /dev/null`.
- **Xác thực JSON-RPC 2.0 nghiêm ngặt (`requireResult: true`):** Yêu cầu `boundedProbe: true`, `curl` 8.4+ và `jq` bên trong container. Giới hạn kích thước phản hồi ở `--max-filesize 65536` (64 KiB) và xác minh mã thoát curl `0`, HTTP `200`, cùng một đối tượng JSON-RPC 2.0 duy nhất (`jsonrpc == "2.0"`, `id == "health"`, không có trường `error`, `has("result")`, `.result != null` — `false` và `0` đều hợp lệ — và các số hữu hạn). Thiếu `jq` sẽ làm probe thất bại; phần thân phản hồi và lỗi phân tích cú pháp bị loại bỏ để đầu ra của probe không thể rò rỉ.
- **Thông tin xác thực probe được cấp phát từ vault (`probeNetrcFile` / `probeNetrcAuth`):**
  Cấp phát hoặc xoay vòng thông tin xác thực bằng
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest),
  lệnh này ghi `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` trong thư mục `0700`). Hãy mount **thư mục cha** ở chế độ chỉ đọc (`readonly: true`, không bao giờ bind trực tiếp tệp vì sẽ ghim inode cũ qua các lần xoay vòng nguyên tử) trong `docker.volumes`, sau đó đặt `probeNetrcFile: "<mountTarget>/health.netrc"`, `probeNetrcAuth: "basic" | "digest"`, `boundedProbe: true`, và bỏ qua `auth` nội tuyến. Các daemon xác thực bằng cookie yêu cầu một `command` hoặc `docker.healthCheck` tùy chỉnh.

## Tích hợp API gateway {#api-gateway-integration}

Khi `gateway` được cấu hình (preset hoặc tùy chỉnh), Omnitron tạo ra một cấu hình OpenResty từ `configDir` của bạn cộng với các upstream map được sinh tự động (được render bởi `gateway-render.ts` và `presets/gateway-openresty.ts`).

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

Điều này có nghĩa là tiến trình ứng dụng của bạn có thể đổi cổng và cấu hình nginx do người vận hành viết vẫn không thay đổi — upstream map được sinh ra luôn trỏ tới vị trí hiện tại. Đặt `GATEWAY_UPSTREAM_TRANSPORT=unix` khi định tuyến tới các Unix domain socket cục bộ; Omnitron chỉ mở các quy tắc tường lửa TCP có điều kiện trên host khi các upstream TCP yêu cầu chúng.

## Ingress công khai do host sở hữu {#host-owned-public-ingress}

Đối với các host Linux production đa tenant, `OmnitronInfra` sở hữu một
container OpenResty công khai độc lập với các stack ứng dụng và các lần khởi động
lại daemon. Container này mang các nhãn `omnitron.host-ingress.*` chuyên biệt
và cố ý bỏ qua các nhãn `omnitron.managed`, project và stack để việc tháo dỡ
stack và lệnh `infra down` thông thường không bao giờ chọn nhầm nó. Trạng thái
và các bản chụp chứng chỉ bất biến riêng tư nằm trong `~/.omnitron/host-ingress`
(hãy sao lưu với quyền hạn chế); việc xuất bản sử dụng `--pull never` đối với
một image được ghim bằng digest `@sha256:...`, khóa `flock` của Linux và các
giới hạn container có ràng buộc (`1` worker, `1` CPU, `256 MiB` RAM, `64` PIDs,
`64 MiB` tmpfs).

Cấu hình host một lần (các thiết lập là bất biến sau khi cấu hình; listener điều
khiển chỉ bind vào `127.0.0.1`):

```bash
omnitron --json infra ingress configure host.json
```

`host.json` chỉ định `image` (`openresty/openresty@sha256:...`), `httpPort`,
`httpsPort`, `controlPort`, `certificateRoot` và `proxyPolicy`
(`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }`
hoặc `{ "mode": "direct", "trustedCidrs": [] }`). Các HTTP host không xác định
và TLS SNI không xác định sẽ bị từ chối.

Các ứng dụng xuất bản route thông qua các generation compare-and-swap được khóa
theo bộ chủ sở hữu đầy đủ `(project, stack, app)` (`expectedGeneration: null`
chỉ dùng ở lần xuất bản đầu tiên; các upstream bị giới hạn ở địa chỉ nguyên văn
`127.0.0.1` hoặc `::1`; `maxBodyBytes` mặc định là `16 MiB` trong khoảng
`1–128 MiB`):

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron --json infra ingress status` | Trạng thái chỉ đọc: `generation`, `observedGeneration`, `applications`, `ownerRevisions`, `recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | Kiểm tra tiếp nhận chỉ đọc (quyền sở hữu, các cổng đã đặt trước, schema, khớp SAN/khóa chứng chỉ; báo cáo `nativeConfigValidated: false`) |
| `omnitron --json infra ingress validate <manifest>` | Dựng bản staging bất biến + chạy `nginx -t` thực tế mà không làm thay đổi `current` (`nativeConfigValidated: true`, trả về `ownerRevision`) |
| `omnitron --json infra ingress apply <manifest>` | Xuất bản symlink nguyên tử + xác nhận generation qua loopback (hỗ trợ `preparedOwnerRevision` và `takeover` cũ ban đầu) |
| `omnitron --json infra ingress remove <manifest>` | Gỡ bỏ một chủ sở hữu `(project, stack, app)` trong khi vẫn giữ nguyên các tenant khác |
| `omnitron --json infra ingress restore <manifest>` | Khôi phục một chủ sở hữu về `fromGeneration` được bảo vệ bởi `expectedGeneration` + `expectedOwnerRevision` mà không ảnh hưởng đến các tenant khác |
| `omnitron --json infra ingress rollback-takeover <manifest>` | Khôi phục quá trình chuyển giao origin cũ ở sequence-1 ban đầu trước khi có bất kỳ tenant thứ hai nào tham gia |
| `omnitron --json infra ingress recover` | Hoàn tất hoặc khôi phục một journal xuất bản hoặc takeover bị gián đoạn sau sự cố |

Để đưa một tenant vào chế độ bảo trì trong quá trình triển khai mà không làm
gián đoạn các tenant khác, hãy giữ nguyên các tên miền, TLS và `reservedPorts`
của nó, đồng thời thay thế các location của nó bằng
`[{ "path": "/", "deny": 503 }]` (phục vụ mã `503`, `Retry-After: 60`,
`Cache-Control: no-store`). Đối với lần di chuyển đầu tiên từ một origin dùng
host-network do ứng dụng sở hữu, hãy cung cấp bộ mô tả `takeover`
(`containerId`, `containerName`, `expectedLabels` và thăm dò leaf DER
`certificateSha256` đã ghim) ở lần `validate`/`apply` đầu tiên;
`stack start --infrastructure preserve --dry-run` theo dõi thành phần tiền nhiệm
đã xác minh dưới `retainedIngress`. Lúc này, lệnh `stack stop` đầy đủ có thể
hoàn tất việc gỡ bỏ project gốc sau khi các route của nó đã được rút lại, xác
minh generation đang phục vụ sau đó, host proxy đang hoạt động và danh tính tiền
nhiệm đã ngừng sử dụng, đồng thời chặn việc tự động tạo lại trong quá trình
dừng chưa hoàn tất. Xem
[HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-INGRESS.md).

## Gốc lưu trữ và đặt chỗ theo lô {#storage-roots-and-batch-reservations}

Các tác vụ chạy dài làm phình to volume cục bộ hoặc lưu trữ đối tượng MinIO có
thể điều phối dung lượng thông qua cơ chế đặt chỗ SQLite do controller sở hữu
thay vì tranh giành dung lượng đĩa trống. Lưu các danh tính hệ thống tệp cục bộ
theo instance (`device` + `inode`) cho các VM image, lưu trữ nền và thư mục
tạm với
`omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)`
(các giá trị ban đầu có thể được nạp sẵn qua `OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` và `OMNITRON_STORAGE_SCRATCH_ROOT`, được lưu bền
vững dưới `SavedDaemonConfig.storageRoots` và không bao giờ lộ ra trong thiết
lập RPC của daemon). Trên một master daemon được quản lý có cấu hình các gốc
lưu trữ ảo, chính các gốc này cũng kích hoạt
[bảo vệ dự trữ chỉ số của controller](./observability.md#metric-persistence-and-confirmation).

Hai subpath công khai cung cấp các helper dùng chung cho việc tiếp nhận và phân
bổ ngân sách dung lượng:

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`,
  `bindStorageJob`, `openStorageJournal`, `StorageJournalFullError`) — dự trữ
  mức tăng trưởng đỉnh trên các thiết bị dùng chung, giới hạn theo từng mount và
  các gốc VM/backing/scratch (tính đến mức tăng trưởng `2x` trên `minio-data`),
  gửi từng lô dựa trên một quan sát mới (`OmnitronInfra.observeStorage`,
  `reserveStorage`, `submitStorage`, `settleStorage`), và giữ các ticket chưa
  tất toán qua các lần khởi động lại controller. Truyền `observedSettlement: true`
  trên `StorageBatch` để yêu cầu khớp chính xác ticket trên
  `submitStorage`/`settleStorage` và một quan sát mới sau khi ghi
  (`settleStorage({ ticket, outcome, snapshot })`) khớp với chủ sở hữu và cấu
  trúc liên kết hiện tại trước khi giải phóng dung lượng (nếu một controller cũ
  bỏ qua `observedSettlement: true` trên lease trả về, `runStorageBatch` sẽ hủy
  phần đặt chỗ chưa gửi và trả về `{ state: 'reconcile', batch }` thay vì lùi về
  thao tác ghi không được bảo vệ). Sau khi bị mất phản hồi, hãy đối soát qua
  `OmnitronInfra.storageStatus` trước khi tất toán hoặc gửi lại.
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`,
  `minioHeadroom`, `storageMargin`) — tính toán phần dự trữ cho từng hệ thống
  tệp (1/64 dung lượng, giới hạn trong khoảng 1–8 GiB) và khoảng trống dự phòng
  khi ghi MinIO (mức sàn 1% cộng thêm 1 GiB cho các part chưa rõ kích thước hoặc
  `2x` cho các part đã biết kích thước). Tính năng **Containers → Check space**
  trên Console và `omnitron doctor --volumes-only` đọc cùng các biên độ này.

### Tác vụ lưu trữ tin cậy và journal cục bộ có giới hạn {#trusted-storage-jobs}

Đối với các trình lập lịch tin cậy phải sống sót qua sự cố của worker mà không
thực thi trùng lặp hoặc giải phóng sớm dung lượng đã đặt chỗ, hãy kết hợp
`openStorageJournal` với `bindStorageJob` (xem
[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/docs/storage-jobs.md)):

- **Ghim chính sách (`StorageJobPolicy`)**: ghim `project`, `stack`, `job`,
  `expectedOwner`, tối đa `32` đích `(service, role)` duy nhất (`role` thuộc
  `'postgres-data' | 'postgres-wal' | 'minio-data'`, `containerId` 64 ký tự hex,
  `startedAt`, `mount` tuyệt đối, `maxBytes` dương) và tùy chọn
  `maxScratchBytes`. Mọi ghim `'postgres-data'` đều yêu cầu một ghim
  `'postgres-wal'` tương ứng cho cùng `service` (và ngược lại).
- **Các bất biến về runtime và hệ thống tệp (`openStorageJournal`)**: nạp
  `node:sqlite` theo cơ chế lazy và yêu cầu **POSIX + `node:sqlite` có
  `enableDefensive` và `StatementSync.prototype.iterate`** (mức cơ sở đã kiểm
  thử: **Node.js 24.13.0**). Đường dẫn journal phải là đường dẫn chính tắc
  không chứa symlink bên trong thư mục `0700` thuộc sở hữu của
  `process.getuid()`, với tệp liên kết đơn `0600` (khuyến nghị `umask 077`) và
  một `integrityKey` 32 byte ổn định được lưu bên ngoài SQLite (được xóa về 0
  khi gọi `close()`). Truyền `create: true` **một lần** trong quá trình cấp
  phát và bỏ qua trong các lần khởi động thông thường. Toàn bộ siêu dữ liệu và
  bản ghi theo slot đều được đệm độ dài cố định và niêm phong bằng HMAC-SHA256
  để các cập nhật trạng thái cuối không bao giờ làm phình cơ sở dữ liệu khi chạm
  giới hạn, đồng thời không có ID nghiệp vụ, chủ sở hữu, mount hay hash dạng
  văn bản thuần nào xuất hiện trên đĩa.
- **Dung lượng có giới hạn (`StorageJournalFullError`)**: `maxEntries` mặc định
  là `1024` ID trọn đời (bao gồm cả các mục đã tất toán và đã khôi phục).
  `store.capacity()` báo cáo `{ limit, used, remaining, maxDatabaseBytes,
  settlementReserveBytes, quotaBytes }` — tại `maxEntries = 1024`,
  `maxDatabaseBytes` là `8.25 MiB` (`(maxEntries + 32) * 8192`),
  `settlementReserveBytes` là `17.5 MiB` (`2 * maxDatabaseBytes + 1 MiB`) và
  `quotaBytes` là `25.75 MiB`. Việc dùng hết ngân sách ID hoặc hạn mức hệ thống
  tệp sẽ ném ra `StorageJournalFullError` (`code: 'STORAGE_JOURNAL_FULL'`,
  `reason: 'limit' | 'storage'`).
- **Thực thi so với khôi phục**: chỉ gọi `store.approve(approval)` cho một thao
  tác được ủy quyền chưa từng thấy trước đó, lưu bền vững `StorageJobKey` trả
  về và chạy `jobs.run(key.id)`. `run(id)` sử dụng `observedSettlement: true`,
  xác minh chủ sở hữu và biên nhận hiện tại trước khi tiêu thụ quyền đòi tất
  toán bền vững duy nhất (giữ nguyên điều kiện tất toán nếu quyền truy cập hết
  hạn trong lần đọc biên nhận cuối cùng), và trả về
  `{ state: 'reconcile', batch }` cho bất kỳ kết quả không chắc chắn nào. Sau
  khi khởi động lại, hãy mở lại journal không kèm `create: true`, xác minh
  `store.matchesApproval(reconstructed, savedKey)` và gọi
  `jobs.reconcile(savedKey.id)` — `reconcile` không bao giờ đặt chỗ, gửi hay
  thực thi công việc mới và không bao giờ gọi `approve()`.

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

Khi di chuyển một stack ra khỏi hạ tầng cũ do host sở hữu (`postgres`, `minio`,
`nominatim`), `OmnitronRetainedBindings` (`omnitron retained-bindings`) chạy qua
Unix socket cục bộ như một giao thức giám hộ tường minh sử dụng cơ chế niêm
phong song phương Ed25519 + X25519 ECDH-ES/A256GCM:

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron retained-bindings identity` | In ra danh tính khóa công khai của bên giám hộ để phục vụ niêm phong song phương |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | Phê duyệt một ticket liên kết cũ đã được rà soát dựa trên digest khai báo chính xác của nó |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | Niêm phong hoặc áp dụng một capsule liên kết đã phê duyệt vào một tệp đầu ra mới |
| `omnitron retained-bindings revoke <id> --expect <sha>` | Thu hồi một ticket liên kết đã được phê duyệt trước đó |

## Bề mặt CLI {#cli-surface}

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron infra up` | Cấp phát toàn bộ hạ tầng |
| `omnitron infra down` | Dừng và xóa các container độc lập thuộc quyền sở hữu dựa theo Docker ID quan sát được. Các volume của chúng được giữ lại. Cờ `--volumes` cũ sẽ trả về lỗi. |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | Danh mục host cục bộ hoặc các container quan sát được và cấu hình của stack đã chọn |
| `omnitron infra logs [service] [-f] [-n N]` | Theo dõi nhật ký container |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Mở shell PostgreSQL của stack cục bộ hoặc chạy SQL một lần. Lệnh trả về mã thoát của client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Mở shell Redis của stack cục bộ hoặc thực thi một lệnh Redis trong cơ sở dữ liệu đã chọn. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Rà soát, thực thi hoặc kiểm tra các migration cho một stack đã đăng ký (bao gồm các migration bản phát hành cục bộ đã chuẩn bị với `--release --ledger`) hoặc chạy các script migration workspace độc lập theo thứ tự phụ thuộc. Xem [Di chuyển cơ sở dữ liệu](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Tạo lại các container độc lập thuộc quyền sở hữu và tái sử dụng các volume hiện có của chúng. |

Khi nhiều stack có cùng một dịch vụ trên một host, hãy chọn rõ stack sở hữu.
CLI đối khớp các nhãn project và stack rồi mở container được kiểm tra theo ID.
Thiếu cơ sở dữ liệu ứng dụng theo phạm vi sẽ kết thúc lệnh với lỗi. Đối với
stack từ xa, hãy mở terminal trên node của nó và chạy lệnh tại đó.

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ Tham chiếu đầy đủ: [CLI / Hạ tầng](./cli.md#infrastructure).

## Các tình huống lỗi {#failure-modes}

| Triệu chứng | Nguyên nhân | Cách khắc phục |
| ----------- | ----------- | -------------- |
| Ứng dụng bị kẹt ở "waiting for infrastructure" | Dịch vụ quan trọng (critical) không khỏe mạnh hoặc quá thời gian chờ | Chạy `omnitron infra status` để kiểm tra; tăng giá trị `startupTimeout` |
| `omnitron infra up` báo xung đột cổng | Hai stack cạnh tranh cùng một cổng | Sử dụng `portOffsets` trong cấu hình stack |
| Reconciler liên tục tạo lại container | Image đã thay đổi nhưng cache bị cũ | Chạy `docker pull` hoặc `omnitron infra reset` |
| Xuất hiện biến môi trường ảo (phantom) trong ứng dụng | Khai báo dịch vụ cũ chưa được dọn sạch | Phantom janitor tự động xử lý; chạy lại sau khoảng thời gian lưu giữ |
| Kiểm tra sức khỏe đạt nhưng ứng dụng không thể kết nối | Tường lửa mạng / không khớp mạng Docker | Xác minh container đang ở đúng mạng; kiểm tra `omnitron infra logs <service>` |

## Các anti-pattern {#anti-patterns}

- **Ghi cứng `DATABASE_URL` trong mã ứng dụng.** Toàn bộ mục đích của
  hệ thống con này là tự động chèn biến này vào. Hãy đọc `process.env.DATABASE_URL`.
- **Bỏ qua `critical: true` trên các dịch vụ thiết yếu.** Nếu không có tùy chọn này,
  ứng dụng sẽ khởi động trước khi cơ sở dữ liệu sẵn sàng và bị sập
  ngay lập tức. Giá trị mặc định là `true`; hãy giữ nguyên.
- **Dùng chung một instance `redis` giữa môi trường dev và staging mà không tách
  offset DB.** Các keyspace sẽ xung đột với nhau. Hãy dùng `portOffsets` và
  `redisDbOffset`.
- **Dùng thao tác đặt lại (reset) container để xóa dữ liệu cơ sở dữ liệu.** Lệnh đặt lại vẫn giữ lại các named volume. Hãy dùng quy trình bảo trì đã được rà soát của chính cơ sở dữ liệu đó để thay đổi nội dung.
- **Nhúng trực tiếp secret dưới dạng giá trị thuần trong template biến môi trường.** Hãy sử dụng
  template `${secret:X}`; daemon sẽ giải mã tại thời điểm chèn biến.
- **Bỏ qua resolver để tự viết Docker compose thủ công.**
  Sự sai lệch so với `omnitron.config.ts` sẽ khiến reconciler liên tục tạo/hủy lại (thrashing).

## Kiểm tra mức độ sẵn sàng trước khi cấp phát {#readiness-before-provisioning}

Sử dụng `omnitron stack diagnose <project> <stack>` hoặc **Stacks → Diagnose** trước khi
khởi chạy một môi trường. Đây là thao tác quan sát, không phải chạy thử (dry-run) các
hook của ứng dụng. Lệnh này phân giải kế hoạch hạ tầng cục bộ bằng chính
resolver dùng cho việc cấp phát, nhưng không đặt trước cổng hay đăng ký chủ sở hữu mới.

Các yêu cầu về cơ sở dữ liệu và bucket được suy luận tự động vẫn được bảo toàn ngay cả khi có
ghi đè cổng hoặc thông tin xác thực tường minh. Các khai báo xung đột cho cùng một container sẽ làm
kế hoạch bị từ chối thay vì âm thầm chọn đặc tả của ứng dụng đầu tiên.
Một preset dịch vụ không hợp lệ sẽ gây lỗi phân giải thay vì quay về một kế hoạch
cũ khác. Xem [báo cáo mức độ sẵn sàng trên Console](./console.md#stacks) để biết phạm vi kiểm tra và
[mã thoát CLI](./cli.md#stack-management) để tích hợp tự động hóa.

## Xem thêm {#see-also}

- [Cấu hình](./configuration.md) — nơi chứa `infrastructure: { ... }`
- [CLI](./cli.md#infrastructure) — các lệnh `omnitron infra ...`
- [Tham chiếu dịch vụ](./services-reference.md) — các phương thức `OmnitronInfra`
- [Kiến trúc](./architecture.md#infrastructure-subsystem) — vị trí của thành phần này trong hệ thống
