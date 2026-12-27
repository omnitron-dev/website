---
sidebar_position: 4
id: "vi/deployment/paas"
slug: "/vi/docs/deployment/paas"
title: "Triển khai trên PaaS (Fly.io / Railway / Render)"
description: "Triển khai theo cấu hình định sẵn trên PaaS để đưa ứng dụng lên môi trường production nhanh chóng."
locale: "vi"
canonicalId: "deployment/paas"
canonicalSha256: "0af23db4f55f026d"
---

# Triển khai trên PaaS {#paas}

Phù hợp khi bạn ưu tiên tốc độ đưa sản phẩm lên môi trường thực tế hơn là khả năng kiểm soát chi tiết vận hành.
Dưới đây là ba lựa chọn phổ biến, đều có quy trình triển khai tương đồng:

1. Đẩy Dockerfile của bạn lên.
2. Cấu hình các biến môi trường / secrets.
3. Khởi tạo Postgres + Redis được quản lý sẵn từ cùng nhà cung cấp.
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

Fly tự động truyền (inject) các biến môi trường `DATABASE_URL` và `REDIS_URL` từ
các tài nguyên đã liên kết. Persistent volume giúp giữ lại
`~/.omnitron/` xuyên suốt các lần triển khai.

Đối với cấu hình đa vùng (multi-region):

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

Mỗi máy ở từng vùng sẽ kết nối tới Postgres/Redis cục bộ (Fly
tự động sao chép dữ liệu giữa các vùng). Đối với chế độ cluster của Omnitron, hãy thiết lập `cluster.peers`
thành các tên DNS nội bộ của Fly.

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

Railway kiểm tra cổng được công bố (published port), vì vậy `healthcheckPath` phải trỏ tới
một route trên HTTP transport của ứng dụng — đó là **`/health`** (JSON
`{"status":"online"}`), không phải `/healthz`. Route `/healthz` chỉ
tồn tại trên cổng metrics riêng của daemon (`9803`).

Quy trình làm việc:

1. Đẩy repository lên GitHub.
2. Chạy `railway up` hoặc kết nối qua dashboard.
3. Thêm Postgres + Redis từ các mẫu (template) của Railway (chỉ một cú nhấp chuột cho mỗi dịch vụ).
4. Thiết lập `JWT_SECRET` thông qua dashboard.
5. Railway tự động phát hiện Dockerfile và tiến hành triển khai.

Các biến môi trường (tự động được truyền vào):

- `DATABASE_URL` — từ Postgres đã liên kết
- `REDIS_URL` — từ Redis đã liên kết
- `PORT` — do Railway cấp phát. Omnitron không đọc `PORT`; mỗi
  tiến trình khai báo một cổng tường minh trong `transports.http.port`
  (ví dụ: `3001`). Hãy ghim cổng công bố vào giá trị đó, hoặc truyền cổng
  vào cấu hình tiến trình từ một biến môi trường do bạn tự thiết lập.

Đối với persistent volume (trạng thái của Omnitron), hãy thêm một Volume trong
dashboard, gắn (mount) tại `/var/lib/omnitron` và thiết lập `HOME` trỏ tới
cùng đường dẫn đó để daemon ghi trạng thái `~/.omnitron` vào đây.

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
      - { key: HOME, value: /var/lib/omnitron }   # daemon state → $HOME/.omnitron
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

Render sẽ tự động xử lý phần còn lại. `generateValue: true` tự tạo một JWT
secret ngay trong lần triển khai đầu tiên.

## Các mẫu triển khai phổ biến trên PaaS {#common-patterns-across-paas}

### Lệnh khởi động {#boot-command}

Luôn sử dụng:

```bash
pnpm omnitron up --foreground
```

`--foreground` giữ tiến trình Node chạy ở chế độ foreground để trình giám sát (supervisor) của PaaS nhận biết tiến trình đang hoạt động; daemon sẽ đảm nhận việc xử lý tín hiệu (signal handling).

### Đường dẫn kiểm tra tình trạng {#health-check-path}

Để kiểm tra trên **cổng ứng dụng được công bố**, hãy dùng `/health` —
Titan HTTP transport sẽ trả về `200` `{"status":"online"}`
tại đây. Đường dẫn kiểu Prometheus `/healthz` (chuỗi thuần `200 ok`) chỉ hoạt động
trên **cổng metrics của daemon** (`9803`); bạn có thể trỏ tới cổng này bằng cấu hình kiểm tra
hỗ trợ chỉ định cổng (ví dụ `[checks]` của Fly) nếu PaaS của bạn cho phép.
Cả `/readyz` lẫn route HTTP readiness đều không có sẵn mặc định — xem thêm [ghi chú về k8s](./kubernetes.md#per-app-deployment) để
biết cách bổ sung thông qua `customRoutes`.

### Volume lưu trữ bền vững {#persistent-volume}

Gắn một volume tại đường dẫn, chẳng hạn `/var/lib/omnitron`, và đặt `HOME` trỏ tới
cùng đường dẫn đó để dữ liệu `~/.omnitron` của daemon (PID, trạng thái SQLite,
kho lưu trữ secrets) được bảo toàn. Nếu không có volume này, mỗi lần triển khai sẽ tạo ra một daemon mới tinh —
điều này ổn với các workload phi trạng thái (stateless), nhưng sẽ làm mất lịch sử uptime và
secrets khi khởi động lại.

### Biến bí mật (Secrets) {#secrets}

Luôn quản lý thông qua trình quản lý secret của PaaS. Không bao giờ lưu trong `omnitron.config.ts`
hoặc `config/default.json`.

### Migration cơ sở dữ liệu {#database-migrations}

Hầu hết các PaaS đều hỗ trợ lệnh "pre-deploy" hoặc "release":

```toml
# Fly.io fly.toml
[deploy]
  release_command = "pnpm omnitron infra migrate"

# Railway — separate one-off command
# Render — pre-deploy script in render.yaml
```

Lệnh này chạy một lần cho mỗi lần triển khai, trước khi image mới bắt đầu nhận lưu lượng truy cập.

### Mở rộng quy mô (Scaling) {#scaling}

| PaaS | Cách thực hiện |
| ---- | --- |
| Fly | `fly scale count N --region X` |
| Railway | Thanh trượt trên Dashboard (replicas) |
| Render | Dựa theo gói dịch vụ; tự động mở rộng (auto-scaling) ở các gói trả phí |

Mở rộng trên PaaS là mở rộng **theo chiều ngang** (thêm nhiều pod). Mở rộng ở cấp độ Omnitron
(các worker pool bên trong một pod) được cấu hình **cho từng tiến trình**
trong `defineSystem` — thiết lập `instances` trên tiến trình và thêm khối
`scaling` (`{ strategy, maxInstances, targetCPU, ... }`).
Không có khối `scaling` ở cấp độ ứng dụng (app-level).

### Nhật ký (Logs) {#logs}

Mỗi PaaS đều thu thập stdout của container. Đối với môi trường production:

- **Fly** — dùng `fly logs` để theo dõi trực tiếp; đẩy dữ liệu sang Datadog/Logtail.
- **Railway** — theo dõi trực tiếp trên Dashboard; dùng webhook gửi tới trình tổng hợp log bên ngoài.
- **Render** — theo dõi trực tiếp trên Dashboard; truyền luồng log (log streams) tới S3/SIEM.

Đặt `logging.level` thành `'info'` ở môi trường production; chỉ dùng `'debug'`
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

Sau đó mở cổng cho từng ứng dụng thông qua cấu hình đa cổng của PaaS (Fly) hoặc
tách thành nhiều dịch vụ (Railway).

Triển khai trên một container duy nhất giúp tiết kiệm chi phí hơn nhưng làm mất tính cô lập —
tất cả ứng dụng sẽ dùng chung tài nguyên của container.

## Hạn chế của PaaS {#paas-limitations}

- **Hệ thống tệp không bền vững** — nếu không gắn volume tường minh,
  `~/.omnitron/` sẽ bị đặt lại sau mỗi lần triển khai. Volume là bắt buộc
  đối với môi trường production.
- **Lưu trữ PostgreSQL** — Postgres được quản lý sẵn trên mỗi PaaS đáp ứng tốt
  mức vài trăm req/s. Với quy mô dữ liệu hàng TB, hãy chuyển sang AWS RDS
  / GCP Cloud SQL.
- **Giới hạn tài nguyên tính toán** — các gói cước PaaS giới hạn CPU / RAM. Các workload nặng
  sẽ nhanh chóng vượt quá ngưỡng này.
- **Chế độ cluster** — các mô hình cluster + fleet của Omnitron giả định
  các daemon tồn tại lâu dài với địa chỉ xác định. PaaS thường xuyên
  lên lịch lại container trên các máy chủ khác nhau. Thay vào đó, hãy dùng
  daemon đơn nút (single-node) cho mỗi vùng kết hợp với Postgres / Redis được quản lý sẵn.

Để có quyền kiểm soát sâu hơn, xem [Kubernetes](./kubernetes.md) hoặc
[Docker Compose trên VM](./docker.md).

## Ước tính chi phí sơ bộ {#cost-rough-order}

Chi phí ước tính mỗi tháng cho một hệ thống production quy mô nhỏ:

| PaaS | Compute + DB + Redis | Tổng cộng |
| ---- | ---------------------- | ----- |
| Fly | shared CPU, 2 GB + DB nhỏ + Redis nhỏ | $30–60 |
| Railway | gói starter + DB + Redis | $20–50 |
| Render | gói standard + DB + Redis | $50–100 |

Con số thực tế thay đổi đáng kể tùy theo lưu lượng. PaaS phát huy hiệu quả tốt nhất trong tầm giá $0–$300/tháng;
vượt quá mức đó, Kubernetes sẽ tối ưu chi phí hơn.

## Xem thêm {#see-also}

- [Docker Compose](./docker.md) — giải pháp thay thế trên một máy chủ đơn lẻ
- [Kubernetes](./kubernetes.md) — khi quy mô của bạn vượt quá khả năng của PaaS
- [Bare-metal](./bare-metal.md) — lựa chọn tự vận hành trên máy chủ riêng
- [Cấu hình](./../omnitron/configuration.md)
