---
sidebar_position: 4
id: "vi/deployment/paas"
slug: "/vi/docs/deployment/paas"
title: "Nền tảng PaaS (Fly.io / Railway / Render)"
description: "Các cấu hình triển khai PaaS định hướng sẵn để đưa ứng dụng lên production nhanh chóng."
locale: "vi"
canonicalId: "deployment/paas"
canonicalSha256: "2fcde1f43b020586"
---

# Nền tảng PaaS {#paas}

Dành cho trường hợp bạn ưu tiên tốc độ phát hành hơn là quyền kiểm soát vận hành.
Ba lựa chọn phổ biến được trình bày bên dưới. Tất cả đều có cùng quy trình chung:

1. Đẩy Dockerfile của bạn lên.
2. Cấu hình biến môi trường / secrets.
3. Khởi tạo dịch vụ Postgres + Redis được quản lý từ cùng nhà cung cấp.
4. Hoàn tất.

## Fly.io {#flyio}

`fly.toml`:

```toml
app = "platform"
primary_region = "fra"

[build]
  dockerfile = "Dockerfile"

[env]
  NODE_ENV = "production"
  OMNITRON_HOME = "/var/lib/omnitron"   # persistent controller state

[mounts]
  source      = "omnitron_data"
  destination = "/var/lib/omnitron"

[http_service]
  internal_port = 3001                 # public app (Titan HTTP transport)
  force_https   = true
  auto_stop_machines  = false
  auto_start_machines = true
  min_machines_running = 1
  # The app transport serves /health (JSON {status:"online"}); use that for the
  # HTTP check below. There is no /healthz on this port — the daemon's /healthz
  # lives on port 9803, bound to loopback by default.
  [[http_service.checks]]
    method   = "GET"
    path     = "/health"
    interval = "15s"
    timeout  = "5s"

[[vm]]
  cpu_kind = "shared"
  cpus     = 2
  memory_mb = 2048
```

```bash
# Provision DB:
fly postgres create --name platform-pg --region fra
fly postgres attach platform-pg

# Provision Redis:
fly redis create --name platform-redis --region fra
fly redis attach platform-redis

# Secrets:
fly secrets set JWT_SECRET=$(openssl rand -hex 48)

# Deploy:
fly deploy
```

Fly tự động chèn các biến môi trường `DATABASE_URL` và `REDIS_URL` từ
các tài nguyên được gắn kèm. Persistent volume giúp lưu giữ
`~/.omnitron/` qua các lần triển khai.

Đối với mô hình đa vùng (multi-region):

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

Máy ảo ở mỗi vùng sẽ thấy Postgres/Redis cục bộ (do Fly
tự động sao chép). Đối với chế độ cluster của Omnitron, hãy cấu hình cơ chế điều phối
lấy PostgreSQL làm nguồn chân lý (`cluster.discovery: 'postgres'`, `clusterId`, `recipientId` và
`OMNITRON_CLUSTER_DATABASE_URL` trỏ tới primary có quyền ghi — cơ chế bỏ phiếu
`cluster.peers` cũ không được hỗ trợ; xem [Cluster](../omnitron/cluster.md)).

## Railway {#railway}

`railway.json`:

```json
{
  "$schema": "https://railway.app/railway.schema.json",
  "build":   { "builder": "DOCKERFILE" },
  "deploy": {
    "startCommand":         "pnpm omnitron up --foreground",
    "healthcheckPath":      "/health",
    "healthcheckTimeout":   30,
    "restartPolicyType":    "ON_FAILURE",
    "restartPolicyMaxRetries": 10
  }
}
```

Railway kiểm tra (probe) cổng được public, vì vậy `healthcheckPath` phải trỏ tới
một route trên HTTP transport của ứng dụng — đó là **`/health`** (JSON
`{"status":"online"}`), không phải `/healthz`. Route `/healthz` chỉ
tồn tại trên cổng metrics riêng của daemon (`9803`).

Quy trình thực hiện:

1. Đẩy repository lên GitHub.
2. Chạy `railway up` hoặc kết nối qua dashboard.
3. Thêm Postgres + Redis từ các template của Railway (chỉ một cú nhấp chuột cho mỗi dịch vụ).
4. Thiết lập `JWT_SECRET` qua dashboard.
5. Railway tự động phát hiện Dockerfile và tiến hành triển khai.

Biến môi trường (được tự động chèn):

- `DATABASE_URL` — từ dịch vụ Postgres được liên kết
- `REDIS_URL` — từ dịch vụ Redis được liên kết
- `PORT` — do Railway cấp phát. Omnitron không đọc `PORT`; mỗi
  tiến trình khai báo một cổng tường minh trong `transports.http.port` của nó
  (ví dụ: `3001`). Hãy ghim cổng được public vào cổng đó, hoặc truyền giá trị
  cổng vào cấu hình tiến trình từ một biến môi trường do bạn tự thiết lập.

Đối với persistent volume (lưu trạng thái Omnitron), hãy thêm một Volume trên
dashboard, gắn nó tại `/var/lib/omnitron` và đặt `OMNITRON_HOME` trỏ tới
cùng đường dẫn đó để daemon ghi trạng thái trực tiếp vào volume này.

## Render {#render}

`render.yaml`:

```yaml
services:
  - type: web
    name: platform
    runtime: docker
    dockerfilePath: ./Dockerfile
    plan: standard
    region: oregon
    autoDeploy: true
    healthCheckPath: /health          # app transport route; /healthz is daemon-only (port 9803)
    envVars:
      - { key: NODE_ENV, value: production }
      - { key: OMNITRON_HOME, value: /var/lib/omnitron }   # persistent controller state directory
      - { key: JWT_SECRET, generateValue: true }
      - { fromDatabase: { name: platform-pg, property: connectionString }, key: DATABASE_URL }
      - { fromService:  { name: platform-redis, type: redis, property: connectionString }, key: REDIS_URL }
    disk:
      name: omnitron-state
      mountPath: /var/lib/omnitron
      sizeGB: 5

databases:
  - name: platform-pg
    plan: standard
    region: oregon

  - type: redis
    name: platform-redis
    plan: standard
    region: oregon
```

```bash
# Or just connect the repo via the dashboard — render.yaml is auto-detected.
```

Render sẽ xử lý phần còn lại. `generateValue: true` tự động tạo một JWT
secret ở lần triển khai đầu tiên.

## Các mô hình chung trên PaaS {#common-patterns-across-paas}

### Lệnh khởi chạy {#boot-command}

Luôn sử dụng:

```bash
pnpm omnitron up --foreground
```

`--foreground` giữ cho tiến trình Node gắn liền để supervisor của PaaS nhận biết được
tiến trình đang chạy; daemon sẽ đảm nhận việc xử lý tín hiệu (signal handling).

### Đường dẫn kiểm tra sức khỏe (Health check) {#health-check-path}

Để kiểm tra trên **cổng ứng dụng được public**, hãy dùng `/health` —
HTTP transport của Titan sẽ trả về `200` `{"status":"online"}`
tại đây. Endpoint `/healthz` theo chuẩn Prometheus (trả về văn bản thuần `200 ok`) chỉ tồn tại
trên **cổng metrics của daemon** (`9803`); hãy trỏ tới nó bằng
cơ chế kiểm tra nhận biết cổng (như `[checks]` của Fly) nếu PaaS của bạn hỗ trợ.
Cả `/readyz` lẫn route HTTP readiness đều không có sẵn mặc định
— xem [ghi chú về k8s](./kubernetes.md#per-app-deployment) để biết cách
thêm một route như vậy qua `customRoutes`.

### Persistent volume {#persistent-volume}

Gắn một volume tại, chẳng hạn `/var/lib/omnitron` và đặt `OMNITRON_HOME` về
cùng đường dẫn để trạng thái của daemon (PID, trạng thái SQLite,
kho lưu trữ secrets) được giữ lại mà không cần tận dụng lại `HOME` đăng nhập. Nếu không có cấu hình này, mỗi
lần triển khai sẽ khởi tạo một daemon hoàn toàn mới — điều này ổn với các workload phi trạng thái (stateless), nhưng sẽ làm mất lịch sử uptime và
secrets khi khởi động lại.

### Secrets {#secrets}

Luôn quản lý thông qua trình quản lý secret của PaaS. Không bao giờ lưu trong `omnitron.config.ts`
hoặc `config/default.json`.

### Migration cơ sở dữ liệu {#database-migrations}

Hầu hết các PaaS đều hỗ trợ lệnh "pre-deploy" hoặc "release":

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron migrate up --config omnitron.migrations.js"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

Sử dụng lệnh độc lập `omnitron migrate up --config <file>` cho các lệnh release
chạy trong container mà không cần daemon. Lệnh này chạy một lần cho mỗi đợt triển khai, trước khi image mới bắt đầu nhận
lưu lượng truy cập.

### Mở rộng quy mô (Scaling) {#scaling}

| PaaS | Cách thực hiện |
| ---- | --- |
| Fly | `fly scale count N --region X` |
| Railway | Thanh trượt trên Dashboard (replicas) |
| Render | Theo gói dịch vụ; tự động mở rộng (auto-scaling) ở các gói trả phí |

Việc mở rộng ở cấp PaaS là **theo chiều ngang** (tăng số lượng pod). Việc mở rộng ở cấp Omnitron
(các worker pool bên trong một pod) được cấu hình **cho từng tiến trình**
trong `defineSystem` — thiết lập `instances` trên tiến trình và cung cấp
khối `scaling` (`{ strategy, maxInstances, targetCPU, ... }`).
Không có khối `scaling` ở cấp ứng dụng.

### Nhật ký (Logs) {#logs}

Mỗi PaaS đều thu thập stdout của container. Đối với môi trường production:

- **Fly** — dùng `fly logs` để theo dõi trực tiếp; đẩy log sang Datadog/Logtail.
- **Railway** — theo dõi trực tiếp trên Dashboard; gửi webhook tới hệ thống tổng hợp log
  bên ngoài.
- **Render** — theo dõi trực tiếp trên Dashboard; truyền luồng log tới S3/SIEM.

Đặt `logging.level` thành `'info'` trong môi trường production; chỉ dùng `'debug'`
cho các đợt điều tra sự cố có giới hạn thời gian.

## Chạy nhiều ứng dụng trên một dịch vụ PaaS {#multi-app-on-one-paas-service}

Một Omnitron daemon duy nhất có thể giám sát nhiều ứng dụng Titan trong
cùng một container. Cấu hình trong `omnitron.config.ts`:

```typescript
export default defineEcosystem({
  apps: [
    { name: 'api',    bootstrap: './apps/api/dist/bootstrap.js' },
    { name: 'worker', bootstrap: './apps/worker/dist/bootstrap.js' },
    { name: 'ws',     bootstrap: './apps/ws/dist/bootstrap.js' },
  ],
  // ...
});
```

Sau đó mở (expose) cổng cho từng ứng dụng thông qua cấu hình đa cổng của PaaS (Fly) hoặc
nhiều dịch vụ (Railway).

Triển khai trên một container duy nhất có chi phí rẻ hơn nhưng làm mất tính cô lập —
tất cả ứng dụng đều dùng chung tài nguyên của container.

## Các giới hạn của PaaS {#paas-limitations}

- **Tính tạm thời của hệ thống tệp** — nếu không gắn volume tường minh,
  `~/.omnitron/` sẽ bị đặt lại sau mỗi lần triển khai. Volume là bắt buộc
  đối với môi trường production.
- **Lưu trữ PostgreSQL** — Postgres được quản lý trên mỗi PaaS đáp ứng tốt
  cho mức hàng trăm req/s. Với dữ liệu ở quy mô TB, hãy chuyển sang AWS RDS
  / GCP Cloud SQL.
- **Giới hạn tài nguyên tính toán** — các gói cước PaaS đều giới hạn trần CPU / RAM. Các workload
  nặng sẽ nhanh chóng vượt quá ngưỡng này.
- **Chế độ Cluster** — các mô hình cluster và fleet của Omnitron giả định
  các daemon tồn tại lâu dài với địa chỉ xác định trước. PaaS thường xuyên
  điều phối lại container sang các host khác nhau. Thay vào đó, hãy sử dụng daemon
  đơn nút (single-node) cho mỗi vùng kết hợp với Postgres / Redis được quản lý.

Để có nhiều quyền kiểm soát hơn, hãy xem [Kubernetes](./kubernetes.md) hoặc
[Docker Compose trên VM](./docker.md).

## Ước tính chi phí sơ bộ {#cost-rough-order}

Chi phí ước tính hàng tháng cho một cấu hình production quy mô nhỏ:

| PaaS | Tài nguyên tính toán + DB + Redis | Tổng cộng |
| ---- | ---------------------- | ----- |
| Fly | shared CPU, 2 GB + DB nhỏ + Redis nhỏ | $30–60 |
| Railway | gói starter + DB + Redis | $20–50 |
| Render | gói standard + DB + Redis | $50–100 |

Các con số này thay đổi rất lớn tùy theo lưu lượng truy cập. PaaS phát huy ưu thế tốt nhất trong khoảng $0–$300/tháng;
vượt quá mức đó, Kubernetes bắt đầu tối ưu hơn về mặt chi phí.

## Xem thêm {#see-also}

- [Docker Compose](./docker.md) — giải pháp thay thế trên một host duy nhất
- [Kubernetes](./kubernetes.md) — khi quy mô của bạn vượt quá khả năng của PaaS
- [Bare-metal](./bare-metal.md) — tùy chọn vận hành trên máy chủ riêng
- [Cấu hình](./../omnitron/configuration.md)
