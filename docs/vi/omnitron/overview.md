---
sidebar_position: 1
id: "vi/omnitron/overview"
slug: "/vi/docs/omnitron/overview"
title: "Tổng quan vận hành"
description: "Sử dụng supervisor để chạy dự án, quản lý node, tự động hóa công việc và khôi phục ứng dụng trên hạ tầng do bạn kiểm soát."
locale: "vi"
canonicalId: "omnitron/overview"
canonicalSha256: "23fc54915ed00f6c"
---

# Vận hành với Omnitron {#operating-with-omnitron}

Supervisor của Omnitron quản lý các dự án, tiến trình, bản phát hành và hạ tầng trên các máy do bạn kiểm soát. CLI, Console và các tích hợp agent của nó đều sử dụng cùng một control plane. Một ứng dụng Titan cũng có thể chạy trực tiếp trên Node.js. [Trách nhiệm của runtime và supervisor](../foundations/titan-vs-omnitron.md)

Ở chế độ resident, backend, owner và guardian đảm nhận các công việc tách biệt nhau. Tài liệu
[kiến trúc minh họa](./architecture.md) theo dõi một lệnh đi qua các thành phần này,
giải thích các trường thực thi của Console và trình bày cách các node tạo thành một fleet riêng tư.
Tài liệu [hướng dẫn về quyền sở hữu](../foundations/privacy.md) mô tả các ranh giới dữ liệu.

[Registry cho phép đọc công khai](../getting-started/package-registry.md#access). Đối với cài đặt toàn cục, hãy truyền registry một cách tường minh.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

Nếu bạn đã có một controller đang chạy, hãy bắt đầu với [kiểm tra trạng thái
chỉ đọc](./cli.md#check-a-running-node). Trên một bản cài đặt mới, hãy rà soát
cấu hình của nó trước khi chạy `omnitron up`. Việc khởi động daemon cũng có thể
khởi chạy các stack đã cấu hình.

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

Khi [web console](./console.md) đang chạy, hãy dùng `omnitron webapp open`
để mở nó. Để theo dõi các mục log mới, hãy thêm `--follow` vào lệnh logs.

## Những gì bạn nhận được {#what-you-get}

| Lớp | Trách nhiệm |
| ----- | -------------- |
| **CLI** | Một điểm vào `omnitron` duy nhất cho ứng dụng, stack, triển khai, hạ tầng, chẩn đoán và cập nhật backend. |
| **Daemon** | Control plane Netron định kiểu chặt chẽ với trạng thái cục bộ bền vững. Chế độ coupled sở hữu trực tiếp các ứng dụng; chế độ resident giữ chúng trong một owner độc lập. |
| **Orchestrator** | Pipeline khởi chạy theo từng ứng dụng: biên dịch TS / nạp module / fork tiến trình / kết nối DI / khởi chạy vòng đời / theo dõi tệp ở môi trường dev |
| **Cây tiến trình** | Một tiến trình OS cho mỗi `IProcessEntry` bạn khai báo; ≥ 1 instance cho mỗi tiến trình; tự động khởi động lại với exponential backoff |
| **Services** | Daemon RPC được bảo vệ theo vai trò cho xác thực, triển khai, danh mục fleet, secrets, hạ tầng và chẩn đoán. Tính khả dụng phụ thuộc vào vai trò của daemon. |
| **Agent Studio** | Kết nối các adapter vào phòng dự án, giao việc và lưu giữ ghi chú dùng chung. [Làm việc theo nhóm](./studio.md#team-room) |
| **Flows** | Xem trước sự kiện, duyệt bản sửa đổi đồ thị và kiểm tra các lượt phân phối của nó. [Xây dựng trình giám sát dung lượng đĩa](./flows.md#disk-space) |
| **Webapp** | Console ứng dụng trang đơn React + Vite — cùng bề mặt RPC; nằm tại `apps/omnitron/webapp/` |
| **Infrastructure** | Cấp phát Postgres / Redis / tương thích S3 / container tùy chỉnh qua Docker (dev) hoặc hook bare-metal (prod) |
| **MCP** | Bề mặt Model Context Protocol tích hợp sẵn — cho phép các agent (trợ lý IDE, bot CI) đọc trạng thái và kích hoạt thao tác |

## Khi nào nên dùng Omnitron {#when-you-reach-for-omnitron}

- **Chạy một dự án.** Đăng ký một repository, chọn các ứng dụng của nó và khai báo một stack cho từng môi trường. [Dự án và stack](./projects.md)
- **Quản lý một node hoặc một fleet.** Theo dõi một lệnh vòng đời đi qua backend và owner, sau đó kiểm tra máy chủ đã thực sự chạy lệnh đó. [Kiến trúc node](./architecture.md)
- **Ủy quyền hoặc tự động hóa công việc.** Giao cho nhóm dự án một tác vụ có phạm vi giới hạn trong [Studio](./studio.md#team-room), hoặc kết nối một sự kiện máy chủ với một [flow](./flows.md) đã được duyệt rõ ràng.
- **Điều tra sự cố.** [Truy vết cảnh báo sức khỏe trong Console](./console.md#read-a-warning) và so sánh ứng dụng với các quan sát gần nhất của nó. [Chẩn đoán vận hành](./diagnostics.md)

## Mô hình tư duy {#the-mental-model}

```mermaid
flowchart TB
  CLI["CLI"] -->|Unix socket| RPC
  Console["Console"] -->|Netron over HTTP / WebSocket| RPC
  Agent["Agent via MCP"] -->|MCP adapter and local RPC| RPC

  subgraph Instance["Omnitron instance (one per node)"]
    RPC["Backend: Netron RPC services"]
    State[("SQLite state and registries")]
    Guardian["Resident backend guardian"]
    Owner["Application owner"]
    RPC --> State
    Guardian -->|Supervise backend| RPC
    RPC -->|Lifecycle commands| Owner
  end

  Owner -->|Supervise| AppA["Application: API"]
  Owner -->|Supervise| AppB["Application: ingestion"]
  RPC -->|Provision declared resources| Infra
  subgraph Infra["Infrastructure (Docker / bare-metal)"]
    PG[("PostgreSQL")]
    Redis[("Redis")]
    S3[("S3-compatible storage")]
  end
  AppA -. Uses .-> PG
  AppA -. Uses .-> Redis
  AppB -. Uses .-> PG
  AppB -. Uses .-> S3
```

Sơ đồ minh họa **chế độ resident**: owner giữ lại các ứng dụng trong khi
guardian thay thế backend. Ở chế độ coupled mặc định, backend cũng trực tiếp sở hữu
vòng đời ứng dụng. Việc chuyển từ chế độ coupled sang chế độ resident yêu cầu
khởi động lại ứng dụng ban đầu; các lần chuyển giao backend tương thích sau đó có thể bảo toàn
những tiến trình đó. Xem [thay thế backend](./backend-handoff.md).

Các lần gọi CLI thông thường là các RPC client ngắn hạn. Các lệnh follow và watch
giữ kết nối hoặc vòng lặp polling miễn là người vận hành còn cần đến chúng.

## Cấu trúc hệ thống tệp {#filesystem-layout}

Mặc định, Omnitron lưu các tệp control-plane của mình trong `~/.omnitron/`.
`OMNITRON_HOME` chọn một thư mục instance khác. Đây là cấu trúc tiêu biểu:

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — Socket quản lý riêng
- `daemon.pid` — Định danh tiến trình backend
- `data/`
  - `daemon-state.db` — Registry, ý định thực thi và trạng thái được lưu trữ bền vững
  - `application-logs.sqlite` — Nhật ký phân phối log ứng dụng
  - `backend-logs.sqlite` — Nhật ký phân phối log backend
- `runtime/`
  - `releases/` — Các backend runtime đã xác minh và cài đặt
- `execution/` — Các tệp điều khiển resident owner và guardian
- `secrets.enc` — Các secret từ file-provider đã mã hóa
- `logs/`
  - `omnitron.log` — Log backend
  - `omnitron.error.log` — Lỗi backend
- `projects/` — Trạng thái dự án và stack, bao gồm các bản lưu trữ log ứng dụng
- `backups/` — Bản sao lưu cơ sở dữ liệu và các bản lưu trữ tài nguyên đã thu thập
:::

Kho lưu trữ trạng thái hiện tại là SQLite; `state.json` chỉ là nguồn nhập dữ liệu cho
các bản cài đặt cũ hơn. Bản sao lưu sử dụng `backups/` bên dưới `OMNITRON_HOME` đã chọn;
không có thiết lập thư mục sao lưu riêng biệt. Bản build dự án, volume container
và các định nghĩa service gốc có vị trí riêng của chúng. Tài liệu
[hướng dẫn khả năng quan sát](./observability.md#putting-it-together--what-the-daemon-stores)
phân biệt bộ nhớ truy vấn với nhật ký phân phối và kho lưu trữ log.

## Các endpoint mặc định {#default-endpoints}

| Plane | Endpoint | Mục đích |
| ----- | -------- | ------- |
| Management | `unix://~/.omnitron/daemon.sock` (mode `0o600`, chỉ chủ sở hữu) | CLI ↔ daemon — dịch vụ `OmnitronDaemon` + phần còn lại của các dịch vụ tích hợp sẵn |
| TCP | `tcp://127.0.0.1:9700` theo mặc định | Daemon RPC có xác thực; cấu hình địa chỉ bind để truy cập từ xa |
| Console | `http://localhost:9800` theo mặc định | Giao diện trình duyệt; các endpoint công bố và backend tuân theo gateway đã cấu hình |

Unix socket là **ranh giới tin cậy** — quyền tệp chỉ dành cho chủ sở hữu
giúp các lệnh gọi CLI cục bộ xác thực ngầm định. TCP và HTTP
yêu cầu JWT.

## Một tệp `omnitron.config.ts` tối giản {#a-minimal-omnitronconfigts}

Tệp cấu hình duy nhất tại thư mục gốc của repo:

```typescript
import { defineEcosystem } from '@omnitron-dev/omnitron';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineEcosystem({
  apps: [
    {
      name:        'api',
      bootstrap:   path.join(__dirname, 'apps/api/dist/bootstrap.js'),
      cwd:         path.join(__dirname, 'apps/api'),
      env:         { NODE_ENV: 'production' },
    },
    {
      name:        'worker',
      bootstrap:   path.join(__dirname, 'apps/worker/dist/bootstrap.js'),
      cwd:         path.join(__dirname, 'apps/worker'),
    },
  ],
  supervision: {
    strategy: 'one_for_one',
    maxRestarts: 5,
    window: 60_000,
    backoff: { type: 'exponential', initial: 1_000, max: 30_000, factor: 2 },
  },
});
```

Tệp `bootstrap.ts` của mỗi ứng dụng xuất ra một `defineSystem(...)` dùng để
khai báo các **tiến trình** (một tiến trình OS cho mỗi `IProcessEntry`).

## Cách một ứng dụng khởi chạy {#how-an-app-launches}

```mermaid
sequenceDiagram
  participant Op as Operator (CLI)
  participant D  as Daemon
  participant Orch as Orchestrator
  participant Boot as bootstrap.js
  participant Child as Child process

  Op->>D: start api
  D->>Orch: launch(app: 'api')
  Orch->>Orch: locate bootstrap.js
  Orch->>Boot: import('bootstrap.js')
  Boot-->>Orch: defineSystem({processes: [...]})
  loop per process
    Orch->>Child: fork(module-worker-process.js)
    Child->>Child: Application.create(module)
    Child->>Child: onInit → onStart
    Child-->>Orch: ready handshake
  end
  Orch-->>D: ProcessInfoDto
  D-->>Op: { status: 'running', pid: 1234, ... }
```

Mỗi `IProcessEntry` được khai báo trong `defineSystem(...)` trở thành
chính xác một fork (hoặc một pool khi `instances > 1`). Tiến trình con
chỉ import **duy nhất** tệp của module đó — không nạp lại toàn bộ bootstrap —
nên các phụ thuộc luôn được cô lập theo tiến trình.

## Đa dự án / đa stack {#multi-project--multi-stack}

Một **dự án** sở hữu một hoặc nhiều **stack**. Mỗi stack chọn cấu hình ứng dụng,
hạ tầng và vị trí triển khai cho một môi trường:

| Dự án | Stack | Ứng dụng |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

Các lệnh nhận biết stack (`omnitron stack status <project> <stack>`)
thao tác trên stack đó. Các môi trường có thể dùng chung một node hoặc nhắm đến các
node khác nhau; chúng vẫn là các cấu hình của cùng một dự án. Xem
[dự án và stack](./projects.md) để biết các lệnh bố trí và vòng đời.

## Khả năng quan sát tích hợp sẵn {#built-in-observability}

Supervisor thu thập trạng thái và đầu ra của tiến trình. Các tín hiệu bổ sung phụ thuộc vào
instrumentation của ứng dụng và các collector đã cấu hình:

| Tín hiệu | Nơi lưu / cung cấp |
| ------ | ----- |
| Đầu ra ứng dụng và log có cấu trúc | Thu thập bền vững và xoay vòng tệp theo từng ứng dụng; xem [logs](./observability.md#logs) |
| Metric theo từng tiến trình | Được daemon tổng hợp, cung cấp qua RPC + văn bản Prometheus |
| Kiểm tra sức khỏe (health probes) | Các kiểm tra do ứng dụng cung cấp và readiness probe đã khai báo |
| Theo dõi sự cố (crash tracking) | Số lần khởi động lại, lỗi gần nhất, trạng thái backoff |
| Trace phân tán | Tracing của ứng dụng và các collector đã cấu hình |

Cả CLI và webapp đều đọc các thông tin này thông qua daemon — không cần triển khai
agent thu thập metric riêng biệt.

## Ứng dụng web (Omnitron Console) {#webapp-omnitron-console}

Console là một SPA React + Vite + MUI nằm tại
`apps/omnitron/webapp/` và giao tiếp với daemon thông qua
tích hợp `@omnitron-dev/netron-react` và browser client. Nó cung cấp cho bạn:

- Chế độ xem dự án + stack với thẻ trạng thái cho từng ứng dụng
- Luồng log trực tiếp có bộ lọc
- Biểu đồ metric (CPU / RSS / độ trễ event-loop / độ trễ RPC)
- Health probe và lịch sử khởi động lại
- Danh mục hạ tầng (container Docker)
- Trình chỉnh sửa secret (làm việc với kho lưu trữ mã hóa của daemon)
- Chế độ xem fleet trên các daemon từ xa

Gói đã xuất bản bao gồm sẵn tài nguyên của Console. `omnitron webapp start`
đối chiếu trạng thái gateway phục vụ; `omnitron webapp open` mở địa chỉ
đã cấu hình. `omnitron webapp build` dành cho bản checkout từ mã nguồn. Để phát triển, hãy chạy `pnpm dev` trong `apps/omnitron/webapp/`
để khởi chạy Vite dev server có HMR.

→ Tài liệu tham khảo đầy đủ về webapp: [console](./console.md).

## Khả năng tương thích {#compatibility}

| Thành phần | Yêu cầu |
| --------- | ----------- |
| Node.js | Sử dụng runtime được hỗ trợ từ [tài liệu tham khảo tương thích](../reference/compatibility.md); các phụ thuộc native được kiểm chuẩn cho Node và OS mục tiêu |
| Hệ điều hành | macOS, Linux. Windows hoạt động cho CLI + các lệnh không thuộc supervisor; daemon giả định có Unix socket |
| Docker | Bắt buộc cho các lệnh `infra` (cấp phát Postgres / Redis / v.v.) |
| Bun / Deno | Các ứng dụng có thể chạy riêng lẻ trên Bun/Deno, nhưng daemon yêu cầu Node |

## Các bước tiếp theo {#where-to-go-next}

- **Tìm hiểu sâu về kiến trúc:** [Kiến trúc](./architecture.md) —
  mọi thành phần, mọi plane, mọi luồng dữ liệu.
- **Tài liệu tham khảo CLI:** [CLI](./cli.md) — mọi lệnh, mọi cờ.
- **Cấu trúc nội bộ của daemon:** [Daemon](./daemon.md) — PID, state-store,
  scheduler, vòng đời.
- **Orchestrator:** [Orchestrator](./orchestrator.md) —
  bootstrap, trình theo dõi tệp, bộ giải quyết phụ thuộc.
- **Các dịch vụ RPC:** [Tài liệu tham khảo dịch vụ](./services-reference.md) —
  toàn bộ các dịch vụ tích hợp sẵn và phương thức của chúng.
- **Giao diện Console:** [Console](./console.md).
