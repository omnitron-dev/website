---
sidebar_position: 4
id: "vi/deployment/paas"
slug: "/vi/docs/deployment/paas"
title: "Triển khai trên PaaS (Fly.io / Railway / Render)"
description: "Triển khai PaaS theo cấu hình chuẩn sẵn giúp đưa ứng dụng lên môi trường production nhanh chóng."
locale: "vi"
canonicalId: "deployment/paas"
canonicalSha256: "4b05caee3b53e204"
---

# Nền tảng PaaS {#paas}

Dành cho trường hợp bạn ưu tiên tốc độ phát hành hơn quyền kiểm soát vận hành.
Ba lựa chọn phổ biến được trình bày bên dưới đều có cùng quy trình chung:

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

Fly tự động truyền biến môi trường `DATABASE_URL` và `REDIS_URL` từ
các tài nguyên đã gắn kết. Persistent volume giúp bảo toàn
`~/.omnitron/` qua các lần triển khai.

Đối với cấu hình đa vùng (multi-region):

```bash
fly scale count 3 --region fra,ams,lhr     # 3 machines, one per region
```

Mỗi máy ở từng vùng sẽ kết nối tới Postgres/Redis cục bộ (Fly
tự động nhân bản chúng). Đối với chế độ cluster của Omnitron, hãy đặt `cluster.peers`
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

Railway thăm dò cổng được công bố (published port), nên `healthcheckPath` phải gọi
tới một route trên HTTP transport của ứng dụng — đó là **`/health`** (JSON
`{"status":"online"}`), không phải `/healthz`. Route `/healthz` chỉ
tồn tại trên cổng metrics riêng biệt của daemon (`9803`).

Quy trình làm việc:

1. Đẩy repo lên GitHub.
2. Chạy `railway up` hoặc kết nối thông qua dashboard.
3. Thêm Postgres + Redis từ các template của Railway (chỉ cần một cú nhấp chuột cho mỗi dịch vụ).
4. Thiết lập `JWT_SECRET` thông qua dashboard.
5. Railway tự động phát hiện Dockerfile và triển khai.

Các biến môi trường (được tự động truyền vào):

- `DATABASE_URL` — từ Postgres đã liên kết
- `REDIS_URL` — từ Redis đã liên kết
- `PORT` — do Railway cấp phát. Omnitron không đọc `PORT`; mỗi
  tiến trình khai báo một cổng tường minh trong `transports.http.port`
  (ví dụ: `3001`). Hãy ghim cổng được công bố vào giá trị đó, hoặc truyền cổng
  vào cấu hình tiến trình bằng template từ một biến môi trường do bạn tự thiết lập.

Đối với persistent volume (trạng thái của Omnitron), hãy thêm một Volume trong
dashboard, gắn nó vào `/var/lib/omnitron` và đặt `OMNITRON_HOME` thành cùng
đường dẫn đó để daemon ghi trạng thái trực tiếp vào volume này.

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

### Lệnh khởi động {#boot-command}

Luôn sử dụng:

```bash
pnpm omnitron up --foreground
```

`--foreground` giữ Node chạy ở tiến trình chính để bộ giám sát (supervisor) của PaaS nhận diện được
tiến trình đang hoạt động; daemon sẽ đảm nhận việc xử lý tín hiệu (signal handling).

### Đường dẫn kiểm tra tình trạng {#health-check-path}

Để kiểm tra qua **cổng ứng dụng được công bố**, hãy dùng `/health` —
Titan HTTP transport trả về `200` `{"status":"online"}`
tại đây. Endpoint `/healthz` theo chuẩn Prometheus (chuỗi thuần `200 ok`) chỉ
tồn tại trên **cổng metrics của daemon** (`9803`); hãy trỏ tới nó bằng cơ chế kiểm tra
nhận diện cổng (như `[checks]` trên Fly) nếu PaaS của bạn hỗ trợ.
Mặc định không có sẵn `/readyz` hay route HTTP readiness nào — hãy xem [lưu ý về k8s](./kubernetes.md#per-app-deployment) để
biết cách bổ sung thông qua `customRoutes`.

### Volume lưu trữ bền vững {#persistent-volume}

Gắn một volume vào đường dẫn, ví dụ `/var/lib/omnitron`, và đặt `OMNITRON_HOME` thành
cùng đường dẫn đó để trạng thái của daemon (PID, trạng thái SQLite,
kho lưu trữ secrets) được lưu bền vững mà không phải tận dụng lại `HOME` đăng nhập. Nếu không có volume, mỗi lần
triển khai sẽ là một daemon mới hoàn toàn — phù hợp cho các tác vụ phi trạng thái (stateless), nhưng sẽ làm mất lịch sử uptime và
secrets khi khởi động lại.

### Quản lý secret {#secrets}

Luôn cấu hình thông qua trình quản lý secret của PaaS. Tuyệt đối không đặt trong `omnitron.config.ts`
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
trong container mà không cần daemon. Lệnh chạy một lần cho mỗi đợt triển khai, trước khi image mới bắt đầu
nhận lưu lượng truy cập.

### Mở rộng quy mô (Scaling) {#scaling}

| PaaS | Cách thực hiện |
| ---- | -------------- |
| Fly | `fly scale count N --region X` |
| Railway | Thanh trượt trên Dashboard (replicas) |
| Render | Theo gói dịch vụ; tự động mở rộng trên các gói trả phí |

Việc mở rộng ở cấp PaaS là mở rộng **theo chiều ngang** (thêm nhiều pod hơn). Việc mở rộng ở cấp Omnitron
(các worker pool bên trong một pod) được cấu hình **cho từng tiến trình**
trong `defineSystem` — đặt `instances` trên một tiến trình và cung cấp cho nó một
khối `scaling` (`{ strategy, maxInstances, targetCPU, ... }`).
Không có khối `scaling` ở cấp ứng dụng.

### Nhật ký (Logs) {#logs}

Mỗi PaaS đều thu thập stdout của container. Đối với môi trường production:

- **Fly** — `fly logs` để theo dõi trực tiếp; chuyển tiếp tới Datadog/Logtail.
- **Railway** — Theo dõi trực tiếp trên Dashboard; dùng webhook gửi tới hệ thống
  tổng hợp log bên ngoài.
- **Render** — Theo dõi trực tiếp trên Dashboard; truyền luồng log tới S3/SIEM.

Đặt `logging.level` thành `'info'` trên production; chỉ dùng `'debug'`
cho các cuộc điều tra sự cố trong thời gian giới hạn.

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
nhiều dịch vụ riêng biệt (Railway).

Triển khai trên một container duy nhất có chi phí rẻ hơn nhưng mất đi tính cô lập —
tất cả các ứng dụng sẽ dùng chung tài nguyên của container.

## Giới hạn của PaaS {#paas-limitations}

- **Hệ thống tệp tạm thời (ephemerality)** — nếu không gắn volume tường minh,
  `~/.omnitron/` sẽ bị đặt lại sau mỗi lần triển khai. Volume là bắt buộc
  đối với môi trường production.
- **Lưu trữ PostgreSQL** — Postgres được quản lý trên mỗi PaaS đáp ứng tốt
  mức hàng trăm req/s. Đối với dữ liệu quy mô hàng TB, hãy chuyển sang AWS RDS
  / GCP Cloud SQL.
- **Giới hạn tài nguyên tính toán** — các gói cước PaaS giới hạn CPU / RAM. Các tác vụ
  tải nặng sẽ sớm vượt quá ngưỡng này.
- **Chế độ cluster** — các mô hình cluster + fleet của Omnitron giả định
  các daemon hoạt động lâu dài với địa chỉ xác định. PaaS thường
  điều phối lại container sang các host khác nhau. Hãy dùng daemon đơn nút (single-node)
  cho mỗi vùng kết hợp với Postgres / Redis được quản lý để thay thế.

Để kiểm soát chi tiết hơn, hãy xem [Kubernetes](./kubernetes.md) hoặc
[Docker Compose trên VM](./docker.md).

## Ước tính chi phí tham khảo {#cost-rough-order}

Chi phí ước tính mỗi tháng cho một hệ thống production cỡ nhỏ:

| PaaS | Tài nguyên tính toán + DB + Redis | Tổng cộng |
| ---- | --------------------------------- | --------- |
| Fly | CPU chia sẻ, 2 GB + DB nhỏ + Redis nhỏ | $30–60 |
| Railway | gói starter + DB + Redis | $20–50 |
| Render | gói standard + DB + Redis | $50–100 |

Con số thực tế biến động lớn theo lưu lượng truy cập. PaaS phát huy hiệu quả tốt nhất trong khoảng chi phí $0–$300/tháng;
vượt quá mức đó, Kubernetes sẽ tối ưu hơn về mặt chi phí.

## Xem thêm {#see-also}

- [Docker Compose](./docker.md) — giải pháp thay thế trên một máy chủ đơn lẻ
- [Kubernetes](./kubernetes.md) — khi bạn vượt quá giới hạn của PaaS
- [Bare-metal](./bare-metal.md) — tùy chọn tự vận hành máy chủ riêng
- [Cấu hình](./../omnitron/configuration.md)
