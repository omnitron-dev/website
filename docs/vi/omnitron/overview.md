---
sidebar_position: 1
id: "vi/omnitron/overview"
slug: "/vi/docs/omnitron/overview"
title: "Tổng quan vận hành"
description: "Sử dụng supervisor để chạy các dự án, quản lý node, tự động hóa công việc và khôi phục ứng dụng trên hạ tầng do bạn kiểm soát."
locale: "vi"
canonicalId: "omnitron/overview"
canonicalSha256: "17d6577235d123ec"
---

# Vận hành với Omnitron {#operating-with-omnitron}

Supervisor của Omnitron quản lý các dự án, tiến trình, bản phát hành và hạ tầng trên những máy chủ do bạn kiểm soát. CLI, Console và các tích hợp agent của nó đều sử dụng cùng một control plane. Một ứng dụng Titan cũng có thể chạy trực tiếp dưới Node.js. [Trách nhiệm của runtime và supervisor](../foundations/titan-vs-omnitron.md)

Ở chế độ resident, backend, owner và guardian đảm nhận các vai trò tách biệt. Tài liệu
[kiến trúc minh họa](./architecture.md) sẽ lần theo một lệnh đi qua các thành phần này,
giải thích các trường thực thi trong Console và cho thấy cách các node hợp thành một fleet riêng tư.
[Hướng dẫn về quyền sở hữu](../foundations/privacy.md) mô tả các ranh giới dữ liệu.

[Registry cho phép đọc công khai](../getting-started/package-registry.md#access). Để cài đặt toàn cục (global), hãy truyền tham số registry một cách tường minh.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

Nếu bạn đã có một controller đang chạy, hãy bắt đầu bằng các bước [kiểm tra trạng thái
chỉ đọc](./cli.md#check-a-running-node). Trên bản cài đặt mới, hãy xem lại
cấu hình trước khi chạy `omnitron up`. Việc khởi động daemon cũng có thể
khởi chạy các stack đã cấu hình.

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

Khi [web console](./console.md) đang chạy, hãy dùng `omnitron webapp open`
để mở nó. Để theo dõi các mục log mới, hãy thêm `--follow` vào lệnh logs.

## Những gì bạn nhận được {#what-you-get}

| Tầng | Trách nhiệm |
| ---- | ----------- |
| **CLI** | Một điểm vào `omnitron` duy nhất cho các ứng dụng, stack, triển khai (deployment), hạ tầng, chẩn đoán và cập nhật backend. |
| **Daemon** | Control plane Netron định kiểu chặt chẽ với trạng thái cục bộ bền vững. Chế độ coupled sở hữu trực tiếp các ứng dụng; chế độ resident giữ chúng trong một owner độc lập. |
| **Orchestrator** | Pipeline khởi chạy theo từng ứng dụng: biên dịch TS / nạp module / fork tiến trình / kết nối DI / khởi chạy vòng đời / theo dõi tệp trong chế độ dev |
| **Cây tiến trình** | Một tiến trình hệ điều hành cho mỗi `IProcessEntry` bạn khai báo; ≥ 1 instance cho mỗi tiến trình; tự động khởi động lại với exponential backoff |
| **Dịch vụ** | Daemon RPC được bảo vệ theo vai trò cho xác thực, triển khai, danh mục fleet, secrets, hạ tầng và chẩn đoán. Khả năng khả dụng phụ thuộc vào vai trò của daemon. |
| **Agent Studio** | Kết nối các adapter vào một phòng dự án (project room), giao việc và lưu giữ ghi chú chung. [Làm việc theo nhóm](./studio.md#team-room) |
| **Flows** | Xem trước sự kiện, rà soát bản sửa đổi đồ thị (graph revision) và kiểm tra các lượt gửi (delivery). [Xây dựng trình giám sát dung lượng đĩa](./flows.md#disk-space) |
| **Webapp** | Console single-page bằng React + Vite — cùng bề mặt RPC; nằm tại `apps/omnitron/webapp/` |
| **Hạ tầng** | Cấp phát Postgres / Redis / S3-compatible / container tùy chỉnh qua Docker (dev) hoặc bare-metal hooks (prod) |
| **MCP** | Bề mặt Model Context Protocol tích hợp sẵn — cho phép các agent (trợ lý IDE, CI bot) đọc trạng thái và kích hoạt thao tác |

## Khi nào nên sử dụng Omnitron {#when-you-reach-for-omnitron}

- **Chạy một dự án.** Đăng ký một repository, chọn các ứng dụng của nó và khai báo một stack cho từng môi trường. [Dự án và stack](./projects.md)
- **Quản lý một node hoặc một fleet.** Lần theo một lệnh vòng đời đi qua backend và owner, sau đó kiểm tra máy chủ thực sự đã chạy lệnh đó. [Kiến trúc node](./architecture.md)
- **Ủy thác hoặc tự động hóa công việc.** Giao cho một nhóm dự án một tác vụ có giới hạn phạm vi trong [Studio](./studio.md#team-room), hoặc kết nối một sự kiện máy chủ với một [flow](./flows.md) đã được rà soát tường minh.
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
guardian thay thế backend. Ở chế độ coupled mặc định, backend cũng sở hữu
vòng đời ứng dụng. Việc chuyển từ chế độ coupled sang resident yêu cầu
khởi động lại ứng dụng ban đầu; các lần chuyển giao (handoff) backend tương thích sau đó có thể bảo toàn
các tiến trình này. Xem [thay thế backend](./backend-handoff.md).

Các lệnh gọi CLI thông thường là những RPC client tồn tại ngắn hạn. Các lệnh follow và watch
duy trì kết nối hoặc vòng lặp polling trong suốt thời gian người vận hành cần.

## Bố cục hệ thống tệp {#filesystem-layout}

Mặc định, Omnitron lưu trữ các tệp control-plane trong `~/.omnitron/`.
`OMNITRON_HOME` chọn một thư mục instance khác. Đây là bố cục tiêu biểu:

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — Socket quản lý riêng tư
- `daemon.pid` — Định danh tiến trình backend
- `data/`
  - `daemon-state.db` — Các registry, kho lưu trữ secrets được mã hóa (`state_kv`), ý định thực thi và trạng thái bền vững
  - `application-logs.sqlite` — Nhật ký phân phối (delivery journal) log ứng dụng
  - `backend-logs.sqlite` — Nhật ký phân phối log backend
- `runtime/`
  - `releases/` — Các backend runtime đã xác minh và cài đặt
- `execution/` — Các tệp điều khiển resident owner và guardian
- `secrets.enc` — Tệp nhập secrets một lần cũ (được di chuyển vào `daemon-state.db` và hủy liên kết ở lần nạp đầu tiên)
- `logs/`
  - `omnitron.log` — Log của backend
  - `omnitron.error.log` — Lỗi của backend
- `projects/` — Trạng thái dự án và stack, bao gồm các tệp lưu trữ log ứng dụng
- `backups/` — Bản kết xuất cơ sở dữ liệu và các tệp lưu trữ tài nguyên đã thu thập
:::

Kho lưu trữ trạng thái hiện tại là SQLite; `state.json` chỉ là nguồn nhập cho
các bản cài đặt cũ hơn. Các bản sao lưu sử dụng thư mục `backups/` bên dưới `OMNITRON_HOME` đã chọn;
không có thiết lập thư mục sao lưu riêng biệt. Các bản build dự án, container volume
và định nghĩa dịch vụ native có vị trí riêng của chúng.
[Hướng dẫn khả năng quan sát](./observability.md#putting-it-together--what-the-daemon-stores)
phân biệt rõ giữa bộ lưu trữ truy vấn, nhật ký phân phối và kho lưu trữ log.

## Các endpoint mặc định {#default-endpoints}

| Mặt phẳng | Endpoint | Mục đích |
| --------- | -------- | -------- |
| Quản lý | `unix://~/.omnitron/daemon.sock` (chế độ `0o600`, chỉ chủ sở hữu) | CLI ↔ daemon — dịch vụ `OmnitronDaemon` + phần còn lại của các dịch vụ tích hợp sẵn |
| TCP | `tcp://127.0.0.1:9700` theo mặc định | Daemon RPC có xác thực; cấu hình địa chỉ bind để truy cập từ xa |
| Console | `http://localhost:9800` theo mặc định | Giao diện trình duyệt; endpoint xuất bản và backend tuân theo gateway đã cấu hình |

Unix socket là **ranh giới tin cậy** — quyền truy cập tệp chỉ dành cho chủ sở hữu
giúp các lệnh gọi CLI cục bộ được xác thực ngầm định. TCP và HTTP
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

Tệp `bootstrap.ts` của mỗi ứng dụng xuất (export) một `defineSystem(...)` để
khai báo các **tiến trình** (một tiến trình hệ điều hành cho mỗi `IProcessEntry`).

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
  D-->>Op: { status: 'online', pid: 1234, ... }
```

Mỗi `IProcessEntry` được khai báo trong `defineSystem(...)` trở thành
đúng một fork (hoặc một pool khi `instances > 1`). Tiến trình con
**chỉ** import tệp của module đó — không nạp lại toàn bộ bootstrap —
nên các phụ thuộc luôn được cô lập theo tiến trình.

## Đa dự án / đa stack {#multi-project--multi-stack}

Một **project** sở hữu một hoặc nhiều **stack**. Mỗi stack chọn cấu hình ứng dụng,
hạ tầng và vị trí triển khai cho một môi trường:

| Project | Stack | Ứng dụng |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

Các lệnh nhận biết stack (`omnitron stack status <project> <stack>`)
thao tác trực tiếp trên stack đó. Các môi trường có thể dùng chung một node hoặc nhắm tới
các node khác nhau; chúng vẫn là các cấu hình của cùng một project. Xem
[dự án và stack](./projects.md) để biết các lệnh về vị trí triển khai và vòng đời.

## Khả năng quan sát tích hợp sẵn {#built-in-observability}

Supervisor thu thập trạng thái và đầu ra của tiến trình. Các tín hiệu bổ sung phụ thuộc vào
việc gắn đo lường (instrumentation) của ứng dụng và các bộ thu thập (collector) đã cấu hình:

| Tín hiệu | Vị trí |
| -------- | ------ |
| Đầu ra ứng dụng và log có cấu trúc | Thu thập bền vững và các tệp xoay vòng theo từng ứng dụng; xem [logs](./observability.md#logs) |
| Chỉ số theo từng tiến trình | Được tổng hợp bởi daemon, cung cấp qua RPC + văn bản Prometheus |
| Probe kiểm tra sức khỏe | Các kiểm tra do ứng dụng cung cấp và các readiness probe được khai báo |
| Theo dõi sự cố (Crash tracking) | Số lần khởi động lại, lỗi gần nhất, trạng thái backoff |
| Trace phân tán | Tracing của ứng dụng và các collector đã cấu hình |

Cả CLI và webapp đều đọc các dữ liệu này thông qua daemon — không cần
triển khai thêm metrics agent riêng biệt nào.

## Webapp (Omnitron Console) {#webapp-omnitron-console}

Console là một ứng dụng SPA dùng React + Vite + MUI nằm tại
`apps/omnitron/webapp/` và giao tiếp với daemon thông qua tích hợp
`@omnitron-dev/netron-react` cùng trình khách trình duyệt. Nó cung cấp cho bạn:

- Chế độ xem dự án + stack với các thẻ trạng thái theo từng ứng dụng
- Luồng log trực tiếp có bộ lọc
- Biểu đồ chỉ số (CPU / RSS / độ trễ event-loop / độ trễ RPC)
- Probe kiểm tra sức khỏe và lịch sử khởi động lại
- Danh mục hạ tầng (các container Docker)
- Trình chỉnh sửa secret (trực tiếp trên kho lưu trữ mã hóa của daemon)
- Chế độ xem fleet trên các daemon từ xa

Gói được phát hành bao gồm sẵn các tài nguyên của Console. `omnitron webapp start`
đồng bộ hóa gateway phục vụ; `omnitron webapp open` mở địa chỉ đã cấu hình.
`omnitron webapp build` dành cho bản checkout từ mã nguồn. Để phát triển, hãy chạy `pnpm dev` trong `apps/omnitron/webapp/`
để khởi động máy chủ dev Vite hỗ trợ HMR.

→ Tài liệu tham chiếu webapp đầy đủ: [console](./console.md).

## Khả năng tương thích {#compatibility}

| Thành phần | Yêu cầu |
| ---------- | ------- |
| Node.js | Sử dụng runtime được hỗ trợ trong [tài liệu tham chiếu tương thích](../reference/compatibility.md); các phụ thuộc native được kiểm định cho Node và hệ điều hành mục tiêu |
| Hệ điều hành | macOS, Linux. Windows hoạt động cho CLI + các lệnh không thuộc supervisor; daemon giả định có Unix socket |
| Docker | Bắt buộc cho các lệnh `infra` (cấp phát Postgres / Redis / v.v.) |
| Bun / Deno | Các ứng dụng có thể chạy riêng lẻ trên Bun/Deno, nhưng daemon kỳ vọng Node |

## Tiếp theo nên đọc gì {#where-to-go-next}

- **Tìm hiểu sâu về kiến trúc:** [Kiến trúc](./architecture.md) —
  mọi thành phần, mọi mặt phẳng, mọi luồng dữ liệu.
- **Tài liệu tham chiếu CLI:** [CLI](./cli.md) — mọi lệnh, mọi cờ (flag).
- **Bên trong Daemon:** [Daemon](./daemon.md) — PID, kho lưu trữ trạng thái,
  bộ lập lịch, vòng đời.
- **Orchestrator:** [Orchestrator](./orchestrator.md) —
  bootstrap, bộ theo dõi tệp, bộ phân giải phụ thuộc.
- **Dịch vụ RPC:** [Tham chiếu dịch vụ](./services-reference.md) —
  tất cả các dịch vụ tích hợp sẵn và phương thức của chúng.
- **Giao diện Console:** [Console](./console.md).
