---
sidebar_position: 4
id: "vi/deployment/paas"
slug: "/vi/docs/deployment/paas"
title: "Triển khai trên PaaS (Fly.io / Railway / Render)"
description: "Triển khai trên PaaS theo cấu hình chuẩn giúp đưa ứng dụng lên production nhanh chóng."
locale: "vi"
canonicalId: "deployment/paas"
canonicalSha256: "b33c6d03c1609d54"
---

# Nền tảng PaaS {#paas}

Dành cho trường hợp bạn ưu tiên tốc độ phát hành hơn là quyền kiểm soát vận hành.
Ba lựa chọn phổ biến được đề cập dưới đây. Tất cả đều có cùng quy trình chung:

1. Đẩy Dockerfile của bạn lên.
2. Cấu hình biến môi trường / secrets.
3. Khởi tạo Postgres + Redis được quản lý từ cùng nhà cung cấp.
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
  # lives on port 9803, which is loopback-only (127.0.0.1) in v0.4.48.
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

# Secrets (also set OMNITRON_DATABASE_URL to the attached Postgres URL for master boot):
fly secrets set JWT_SECRET=$(openssl rand -hex 48) OMNITRON_DATABASE_URL="<postgres-url>"

# Deploy:
fly deploy
```

Fly tự động nạp các biến môi trường `DATABASE_URL` và `REDIS_URL` từ
các tài nguyên được gắn kèm. Persistent volume giúp bảo toàn
`~/.omnitron/` qua các lần triển khai.

Đối với multi-region:

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

Máy ở mỗi region sẽ truy cập vào Postgres/Redis cục bộ (Fly
tự động sao chép dữ liệu giữa chúng). Đối với chế độ cluster của Omnitron, hãy cấu hình cơ chế điều phối lấy PostgreSQL làm nguồn chân lý (`cluster.discovery: 'postgres'`, `clusterId`, `recipientId` và
`OMNITRON_CLUSTER_DATABASE_URL` trỏ tới primary có quyền ghi — cơ chế
bầu chọn `cluster.peers` cũ không được hỗ trợ; xem [Cluster](../omnitron/cluster.md)).

## Railway {#railway}

`railway.json`:

```json
{
  "$schema": "https://railway.app/railway.schema.json",
  "build":   { "builder": "DOCKERFILE" },
  "deploy": {
    "startCommand":         "pnpm omnitron up --foreground --master --no-infra",
    "healthcheckPath":      "/health",
    "healthcheckTimeout":   30,
    "restartPolicyType":    "ON_FAILURE",
    "restartPolicyMaxRetries": 10
  }
}
```

Railway kiểm tra cổng được công bố (published port), vì vậy `healthcheckPath` phải trỏ tới
một route trên HTTP transport của ứng dụng — đó là **`/health`** (JSON
`{"status":"online"}`), chứ không phải `/healthz`. Route `/healthz` chỉ
tồn tại trên cổng metrics riêng của daemon (`9803`).

Quy trình làm việc:

1. Đẩy repo lên GitHub.
2. Chạy `railway up` hoặc kết nối qua dashboard.
3. Thêm Postgres + Redis từ các template của Railway (mỗi dịch vụ chỉ một cú nhấp chuột).
4. Thiết lập `JWT_SECRET` và `OMNITRON_DATABASE_URL` (sử dụng chuỗi kết nối của Postgres đã liên kết) thông qua dashboard.
5. Railway tự động phát hiện Dockerfile và triển khai.

Các biến môi trường (được tự động nạp):

- `DATABASE_URL` — từ Postgres đã liên kết
- `REDIS_URL` — từ Redis đã liên kết
- `PORT` — do Railway cấp. Omnitron không đọc `PORT`; mỗi
  tiến trình khai báo một cổng tường minh trong `transports.http.port`
  (ví dụ `3001`). Hãy cố định cổng được công bố theo giá trị đó, hoặc truyền cổng
  vào cấu hình tiến trình bằng template từ một biến môi trường do bạn tự thiết lập.

Đối với persistent volumes (trạng thái của Omnitron), hãy thêm một Volume trong
dashboard, gắn nó vào `/var/lib/omnitron`, và đặt `OMNITRON_HOME` theo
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
      - { fromDatabase: { name: platform-pg, property: connectionString }, key: OMNITRON_DATABASE_URL }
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

Render sẽ xử lý phần còn lại. `generateValue: true` sẽ tạo một JWT
secret ngay trong lần triển khai đầu tiên.

## Các mô hình phổ biến trên PaaS {#common-patterns-across-paas}

### Lệnh khởi động {#boot-command}

Luôn sử dụng:

```bash
pnpm omnitron up --foreground --master --no-infra
```

`--foreground` giữ Node gắn ở tiền cảnh để supervisor của PaaS thấy được
tiến trình đang chạy và daemon nắm quyền xử lý tín hiệu (signal); `--master`
ngăn việc thoát khi chạy lần đầu trong môi trường non-TTY trên một volume `OMNITRON_HOME` mới;
`--no-infra` bỏ qua việc khởi tạo Docker cục bộ khi đã gắn Postgres được quản lý
(cung cấp qua `OMNITRON_DATABASE_URL`) và Redis.

### Đường dẫn kiểm tra sức khỏe (health check) {#health-check-path}

Đối với kiểm tra nhắm vào **cổng ứng dụng được công bố (published app port)**, hãy sử dụng `/health` —
Titan HTTP transport trả về `200` `{"status":"online"}`
tại đó. Route `/healthz` kiểu Prometheus (văn bản thuần `200 ok`) chỉ
tồn tại trên **cổng metrics của daemon** (`9803`), vốn được gán cứng
vào địa chỉ loopback (`127.0.0.1`) trong `v0.4.48` và do đó các bước kiểm tra cổng từ bên ngoài của PaaS
không thể truy cập tới — luôn nhắm tới route `/health` của ứng dụng.
Mặc định không có sẵn `/readyz` hay route kiểm tra sẵn sàng HTTP nào —
hãy xem [ghi chú về k8s](./kubernetes.md#per-app-deployment) để
thêm một route như vậy thông qua `customRoutes`.

### Volume lưu trữ bền vững {#persistent-volume}

Gắn một volume tại đường dẫn, chẳng hạn `/var/lib/omnitron`, và đặt `OMNITRON_HOME` theo
cùng đường dẫn đó để trạng thái của daemon (PID, trạng thái SQLite,
kho lưu trữ secrets) được bảo toàn mà không làm thay đổi mục đích của biến `HOME` đăng nhập. Nếu không có nó, mỗi
lần triển khai sẽ tạo ra một daemon hoàn toàn mới — phù hợp cho các tác vụ phi trạng thái (stateless), nhưng sẽ mất lịch sử uptime và
secrets khi khởi động lại.

### Quản lý secrets {#secrets}

Luôn quản lý qua trình quản lý secret của PaaS. Tuyệt đối không đặt trong `omnitron.config.ts`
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

Sử dụng lệnh độc lập `omnitron migrate up --config <file>` cho các lệnh release trong container
mà không cần daemon. Lệnh chạy một lần cho mỗi lần triển khai, trước khi image mới tiếp nhận
lưu lượng truy cập.

### Mở rộng quy mô (Scaling) {#scaling}

| PaaS | Cách thực hiện |
| ---- | --- |
| Fly | `fly scale count N --region X` |
| Railway | Thanh trượt trên Dashboard (replicas) |
| Render | Theo gói dịch vụ; tự động mở rộng trên các gói trả phí |

Việc mở rộng trên PaaS là **theo chiều ngang (horizontal)** (nhiều pod hơn). Việc mở rộng ở cấp độ Omnitron
(worker pool bên trong một pod) được cấu hình **cho từng tiến trình**
trong `defineSystem` — thiết lập `instances` trên một tiến trình và cung cấp cho nó một
khối `scaling` (`{ strategy, maxInstances, targetCPU, ... }`).
Không có khối `scaling` ở cấp độ ứng dụng.

### Nhật ký (Logs) {#logs}

Mỗi PaaS đều thu thập stdout của container. Đối với môi trường production:

- **Fly** — `fly logs` để xem log trực tiếp; đẩy log sang Datadog/Logtail.
- **Railway** — Xem log trực tiếp trên Dashboard; dùng webhook gửi tới trình tổng hợp log
  bên ngoài.
- **Render** — Xem log trực tiếp trên Dashboard; truyền luồng log sang S3/SIEM.

Đặt `logging.level` thành `'info'` ở môi trường production; chỉ dùng `'debug'`
cho các cuộc điều tra có giới hạn thời gian.

## Chạy nhiều ứng dụng trên một dịch vụ PaaS {#multi-app-on-one-paas-service}

Một daemon Omnitron duy nhất có thể giám sát nhiều ứng dụng Titan trong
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

Sau đó mở cổng cho từng ứng dụng thông qua cấu hình đa cổng của PaaS (Fly) hoặc
nhiều dịch vụ (Railway).

Triển khai trên một container duy nhất sẽ tiết kiệm chi phí hơn nhưng mất đi tính cô lập —
tất cả ứng dụng đều dùng chung tài nguyên của container.

## Giới hạn của PaaS {#paas-limitations}

- **Tính tạm thời của hệ thống tệp** — nếu không gắn volume tường minh,
  `~/.omnitron/` sẽ bị đặt lại sau mỗi lần triển khai. Volume là bắt buộc
  đối với môi trường production.
- **Lưu trữ PostgreSQL** — Postgres được quản lý trên mỗi PaaS đáp ứng
  tốt cho hàng trăm req/s. Với dữ liệu ở quy mô TB, hãy chuyển sang AWS RDS
  / GCP Cloud SQL.
- **Giới hạn tài nguyên tính toán** — các gói cước PaaS giới hạn CPU / RAM. Các tác vụ
  nặng sẽ nhanh chóng vượt quá các mức giới hạn này.
- **Chế độ cluster** — các mô hình cluster + fleet của Omnitron giả định rằng
  các daemon hoạt động lâu dài với địa chỉ xác định. PaaS thường
  lên lịch lại container trên các máy chủ khác nhau. Thay vào đó, hãy sử dụng daemon
  đơn nút cho mỗi region cùng với Postgres / Redis được quản lý.

Để có quyền kiểm soát cao hơn, hãy xem [Kubernetes](./kubernetes.md) hoặc
[Docker Compose trên VM](./docker.md).

## Ước tính chi phí tham khảo {#cost-rough-order}

Ước tính khoảng mỗi tháng cho một hệ thống production quy mô nhỏ:

| PaaS | Tài nguyên tính toán + DB + Redis | Tổng cộng |
| ---- | ---------------------- | ----- |
| Fly | shared CPU, 2 GB + DB nhỏ + Redis nhỏ | $30–60 |
| Railway | gói starter + DB + Redis | $20–50 |
| Render | gói standard + DB + Redis | $50–100 |

Con số thực tế biến động lớn tùy theo lưu lượng truy cập. PaaS phát huy ưu thế ở khoảng $0–$300/tháng;
vượt qua mức đó, Kubernetes bắt đầu tối ưu hơn về mặt chi phí.

## Xem thêm {#see-also}

- [Docker Compose](./docker.md) — giải pháp thay thế trên một máy chủ đơn lẻ
- [Kubernetes](./kubernetes.md) — khi quy mô của bạn vượt quá khả năng của PaaS
- [Bare-metal](./bare-metal.md) — lựa chọn tự vận hành máy chủ riêng
- [Cấu hình](./../omnitron/configuration.md)
