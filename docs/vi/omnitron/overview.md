---
sidebar_position: 1
id: "vi/omnitron/overview"
slug: "/vi/docs/omnitron/overview"
title: "Tổng quan vận hành"
description: "Sử dụng supervisor để chạy dự án, quản lý node, tự động hóa công việc và khôi phục ứng dụng trên hạ tầng do bạn kiểm soát."
locale: "vi"
canonicalId: "omnitron/overview"
canonicalSha256: "d710821fb1806973"
---

# Vận hành với Omnitron {#operating-with-omnitron}

Supervisor của Omnitron quản lý các dự án, tiến trình, bản phát hành và hạ tầng trên các máy do bạn kiểm soát. CLI, Console và các tích hợp agent của Omnitron đều sử dụng chung một control plane. Một ứng dụng Titan cũng có thể chạy trực tiếp trên Node.js. [Trách nhiệm của runtime và supervisor](../foundations/titan-vs-omnitron.md)

Ở chế độ resident, backend, owner và guardian đảm nhận các nhiệm vụ tách biệt. [Kiến trúc minh họa](./architecture.md) lần theo đường đi của một lệnh qua các thành phần này, giải thích các trường thực thi của Console và cho thấy cách các node liên kết thành một fleet riêng tư. [Hướng dẫn quyền sở hữu](../foundations/privacy.md) mô tả các ranh giới dữ liệu.

[Registry cho phép đọc công khai](../getting-started/package-registry.md#access). Để cài đặt global, hãy truyền registry một cách tường minh.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

Nếu bạn đã có một controller đang chạy, hãy bắt đầu với [các lệnh kiểm tra trạng thái chỉ đọc](./cli.md#check-a-running-node). Với bản cài đặt mới, hãy xem lại cấu hình trước khi chạy `omnitron up`. Việc khởi động daemon cũng có thể khởi chạy các stack đã cấu hình.

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

Khi [web console](./console.md) đang chạy, hãy dùng `omnitron webapp open` để mở. Để theo dõi các bản ghi log mới, hãy thêm `--follow` vào lệnh logs.

## Những gì bạn nhận được {#what-you-get}

| Lớp | Trách nhiệm |
| --- | ----------- |
| **CLI** | Một điểm vào `omnitron` duy nhất cho các ứng dụng, stack, triển khai, hạ tầng, chẩn đoán và cập nhật backend. |
| **Daemon** | Control plane Netron có kiểu dữ liệu tĩnh cùng trạng thái cục bộ bền vững. Chế độ coupled sở hữu trực tiếp các ứng dụng; chế độ resident giữ chúng trong một owner độc lập. |
| **Orchestrator** | Pipeline khởi chạy theo từng ứng dụng: biên dịch TS / nạp module / fork tiến trình / kết nối DI / khởi chạy vòng đời / theo dõi tệp trong môi trường dev |
| **Cây tiến trình** | Một tiến trình OS cho mỗi `IProcessEntry` bạn khai báo; ≥ 1 instance cho mỗi tiến trình; tự động khởi động lại với exponential backoff |
| **Services** | Daemon RPC được bảo vệ theo vai trò cho xác thực, triển khai, danh mục fleet, secret, hạ tầng và chẩn đoán. Tính khả dụng phụ thuộc vào vai trò của daemon. |
| **Agent Studio** | Kết nối các adapter vào phòng dự án, giao việc và lưu giữ ghi chú dùng chung. [Làm việc theo nhóm](./studio.md#team-room) |
| **Flows** | Xem trước sự kiện, rà soát phiên bản đồ thị và kiểm tra các lượt phân phối. [Xây dựng bộ giám sát dung lượng đĩa](./flows.md#disk-space) |
| **Webapp** | Console single-page dùng React + Vite — cùng bề mặt RPC; nằm tại `apps/omnitron/webapp/` |
| **Hạ tầng** | Cấp phát Postgres / Redis / dịch vụ tương thích S3 / container tùy chỉnh qua Docker (dev) hoặc hook bare-metal (prod) |
| **MCP** | Bề mặt Model Context Protocol tích hợp sẵn — cho phép các agent (trợ lý IDE, bot CI) đọc trạng thái và kích hoạt thao tác |

## Khi nào nên dùng Omnitron {#when-you-reach-for-omnitron}

- **Chạy một dự án.** Đăng ký một repository, chọn các ứng dụng của nó và khai báo một stack cho từng môi trường. [Dự án và stack](./projects.md)
- **Quản lý một node hoặc một fleet.** Theo dõi một lệnh vòng đời đi qua backend và owner, sau đó kiểm tra máy chủ thực sự đã chạy lệnh đó. [Kiến trúc node](./architecture.md)
- **Ủy quyền hoặc tự động hóa công việc.** Giao cho nhóm dự án một tác vụ có phạm vi giới hạn trong [Studio](./studio.md#team-room), hoặc kết nối một sự kiện máy chủ với một [flow](./flows.md) đã được rà soát tường minh.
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

Sơ đồ minh họa **chế độ resident**: owner giữ lại các ứng dụng trong khi guardian thay thế backend. Ở chế độ coupled mặc định, backend cũng trực tiếp sở hữu vòng đời ứng dụng. Việc chuyển từ chế độ coupled sang chế độ resident yêu cầu khởi động lại ứng dụng lần đầu; các lần chuyển giao backend tương thích về sau có thể giữ nguyên các tiến trình đó. Xem [thay thế backend](./backend-handoff.md).

Các lời gọi CLI thông thường là các RPC client ngắn hạn. Các lệnh follow và watch duy trì kết nối hoặc vòng lặp polling trong suốt thời gian người vận hành cần.

## Bố cục hệ thống tệp {#filesystem-layout}

Mặc định, Omnitron lưu các tệp của control plane trong `~/.omnitron/`. `OMNITRON_HOME` chọn một thư mục instance khác. Đây là bố cục các mục chính:

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — Socket quản lý riêng tư
- `daemon.pid` — Định danh tiến trình backend
- `data/`
  - `daemon-state.db` — Các registry, kho secret được mã hóa (`state_kv`), ý định thực thi và trạng thái được lưu bền vững
  - `application-logs.sqlite` — Nhật ký phân phối log ứng dụng
  - `backend-logs.sqlite` — Nhật ký phân phối log backend
- `runtime/`
  - `releases/` — Các runtime backend đã được xác minh và cài đặt
- `execution/` — Các tệp điều khiển của resident owner và guardian
- `secrets.enc` — Tệp nhập secret một lần kiểu cũ (được di chuyển vào `daemon-state.db` và hủy liên kết ngay ở lần nạp đầu tiên)
- `logs/`
  - `omnitron.log` — Log của backend
  - `omnitron.error.log` — Log lỗi của backend
- `projects/` — Trạng thái dự án và stack, bao gồm các kho lưu trữ log ứng dụng
- `backups/` — Các bản dump cơ sở dữ liệu và kho lưu trữ tài nguyên đã thu thập
:::

Kho lưu trữ trạng thái hiện tại là SQLite; `state.json` chỉ là nguồn nhập dữ liệu cho các bản cài đặt cũ hơn. Các bản sao lưu sử dụng thư mục `backups/` bên dưới `OMNITRON_HOME` đã chọn; không có thiết lập thư mục sao lưu riêng. Bản build dự án, volume container và định nghĩa dịch vụ native có vị trí riêng. [Hướng dẫn khả năng quan sát](./observability.md#putting-it-together--what-the-daemon-stores) phân biệt rõ phần lưu trữ phục vụ truy vấn với nhật ký phân phối và kho lưu trữ log.

## Các endpoint mặc định {#default-endpoints}

| Tầng | Endpoint | Mục đích |
| ---- | -------- | -------- |
| Quản lý | `unix://~/.omnitron/daemon.sock` (chế độ `0o600`, chỉ dành cho chủ sở hữu) | CLI ↔ daemon — dịch vụ `OmnitronDaemon` + các dịch vụ tích hợp sẵn còn lại |
| TCP | Mặc định `tcp://127.0.0.1:9700` | Daemon RPC có xác thực; cấu hình địa chỉ bind để truy cập từ xa |
| Console | Mặc định `http://localhost:9800` | Giao diện trình duyệt; endpoint xuất bản và backend tuân theo gateway đã cấu hình |

Unix socket là **ranh giới tin cậy** — quyền truy cập tệp chỉ dành cho chủ sở hữu giúp các lời gọi CLI cục bộ được xác thực ngầm định. TCP và HTTP yêu cầu JWT.

## Tệp `omnitron.config.ts` tối giản {#a-minimal-omnitronconfigts}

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

Tệp `bootstrap.ts` của mỗi ứng dụng xuất một `defineSystem(...)` dùng để khai báo các **tiến trình** (một tiến trình OS cho mỗi `IProcessEntry`).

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

Mỗi `IProcessEntry` được khai báo trong `defineSystem(...)` trở thành đúng một tiến trình fork (hoặc một pool khi `instances > 1`). Tiến trình con **chỉ** import tệp của module đó — không nạp lại toàn bộ bootstrap — nên các phụ thuộc luôn được cô lập theo từng tiến trình.

## Đa dự án / đa stack {#multi-project--multi-stack}

Một **dự án** sở hữu một hoặc nhiều **stack**. Mỗi stack chọn cấu hình ứng dụng, hạ tầng và vị trí triển khai cho một môi trường:

| Dự án | Stack | Ứng dụng |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

Các lệnh nhận biết stack (`omnitron stack status <project> <stack>`) thao tác trực tiếp trên stack đó. Các môi trường có thể dùng chung một node hoặc nhắm đến các node khác nhau; chúng vẫn là các cấu hình của cùng một dự án. Xem [dự án và stack](./projects.md) để biết các lệnh bố trí và vòng đời.

## Khả năng quan sát tích hợp sẵn {#built-in-observability}

Supervisor ghi nhận trạng thái và đầu ra của tiến trình. Các tín hiệu bổ sung phụ thuộc vào việc gắn đo lường trong ứng dụng và các collector đã cấu hình:

| Tín hiệu | Nơi lưu / Cung cấp |
| -------- | ------------------ |
| Đầu ra ứng dụng và log có cấu trúc | Ghi nhận bền vững và các tệp xoay vòng theo từng ứng dụng; xem [logs](./observability.md#logs) |
| Chỉ số theo từng tiến trình | Được daemon tổng hợp, cung cấp qua RPC + văn bản Prometheus |
| Kiểm tra sức khỏe (health probes) | Các kiểm tra do ứng dụng cung cấp và readiness probe đã khai báo |
| Theo dõi sự cố sập (crash tracking) | Số lần khởi động lại, lỗi gần nhất, trạng thái backoff |
| Trace phân tán | Tracing của ứng dụng và các collector đã cấu hình |

Cả CLI và webapp đều đọc các dữ liệu này thông qua daemon — không cần triển khai thêm metrics agent riêng biệt.

## Webapp (Omnitron Console) {#webapp-omnitron-console}

Console là một SPA xây dựng bằng React + Vite + MUI nằm tại `apps/omnitron/webapp/` và giao tiếp với daemon thông qua tích hợp `@omnitron-dev/netron-react` cùng client trên trình duyệt. Giao diện này cung cấp cho bạn:

- Chế độ xem dự án + stack với các thẻ trạng thái cho từng ứng dụng
- Luồng log trực tiếp kèm bộ lọc
- Biểu đồ chỉ số (CPU / RSS / độ trễ event-loop / độ trễ RPC)
- Các health probe và lịch sử khởi động lại
- Danh mục hạ tầng (container Docker)
- Trình chỉnh sửa secret (thao tác trực tiếp trên kho mã hóa của daemon)
- Chế độ xem fleet trên các daemon từ xa

Gói đã phát hành bao gồm sẵn các tài nguyên của Console. `omnitron webapp start` đối soát gateway đang phục vụ; `omnitron webapp open` mở địa chỉ đã cấu hình. `omnitron webapp build` dành cho bản checkout mã nguồn. Để phát triển, hãy chạy `pnpm dev` trong `apps/omnitron/webapp/` để khởi động máy chủ dev Vite có HMR.

→ Tài liệu tham khảo đầy đủ về webapp: [console](./console.md).

## Khả năng tương thích {#compatibility}

| Thành phần | Yêu cầu |
| ---------- | ------- |
| Node.js | Sử dụng runtime được hỗ trợ từ [tài liệu tham khảo tương thích](../reference/compatibility.md); các phụ thuộc native được kiểm định cho Node và OS mục tiêu |
| OS | macOS, Linux. Windows hoạt động với CLI + các lệnh không dùng supervisor; daemon mặc định giả định có Unix socket |
| Docker | Bắt buộc đối với các lệnh `infra` (cấp phát Postgres / Redis / v.v.) |
| Bun / Deno | Ứng dụng có thể chạy riêng lẻ trên Bun/Deno, nhưng daemon yêu cầu Node |

## Bước tiếp theo {#where-to-go-next}

- **Tìm hiểu sâu về kiến trúc:** [Kiến trúc](./architecture.md) — mọi thành phần, mọi tầng và mọi luồng dữ liệu.
- **Tài liệu tham khảo CLI:** [CLI](./cli.md) — mọi lệnh và mọi cờ.
- **Cấu trúc bên trong Daemon:** [Daemon](./daemon.md) — PID, state-store, bộ lập lịch, vòng đời.
- **Orchestrator:** [Orchestrator](./orchestrator.md) — bootstrap, trình theo dõi tệp, bộ giải quyết phụ thuộc.
- **Dịch vụ RPC:** [Tài liệu tham khảo dịch vụ](./services-reference.md) — toàn bộ dịch vụ tích hợp sẵn và các phương thức của chúng.
- **Giao diện Console:** [Console](./console.md).
