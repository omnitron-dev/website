---
sidebar_position: 1
id: "vi/omnitron/overview"
slug: "/vi/docs/omnitron/overview"
title: "Tổng quan vận hành"
description: "Sử dụng trình giám sát để chạy các dự án, quản lý node, tự động hóa công việc và khôi phục ứng dụng trên hạ tầng do bạn kiểm soát."
locale: "vi"
canonicalId: "omnitron/overview"
canonicalSha256: "d2b15ba8ecd0988a"
---

# Vận hành với Omnitron {#operating-with-omnitron}

Trình giám sát (supervisor) của Omnitron quản lý các dự án, tiến trình, bản phát hành và hạ tầng trên những máy mà bạn kiểm soát. CLI, Console và các tích hợp agent của nó đều sử dụng cùng một control plane. Một ứng dụng Titan cũng có thể chạy trực tiếp dưới Node.js. [Trách nhiệm của runtime và supervisor](../foundations/titan-vs-omnitron.md)

Ở chế độ resident, backend, owner và guardian đảm nhận các nhiệm vụ riêng biệt. Tài liệu
[kiến trúc minh họa](./architecture.md) theo dõi một lệnh đi qua các thành phần này,
giải thích các trường thực thi của Console và chỉ ra cách các node tạo thành một cụm máy (fleet) riêng tư.
[Hướng dẫn về quyền sở hữu](../foundations/privacy.md) mô tả các ranh giới dữ liệu.

[Registry cho phép đọc công khai](../getting-started/package-registry.md#access). Đối với cài đặt toàn cục (global install), hãy truyền registry một cách tường minh.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --help
```

Nếu bạn đã có một controller đang chạy, hãy bắt đầu với [các lệnh kiểm tra trạng thái chỉ đọc](./cli.md#check-a-running-node). Trên một bản cài đặt mới, hãy rà soát cấu hình của nó trước khi chạy `omnitron up`. Việc khởi động daemon cũng có thể khởi chạy các stack đã được cấu hình.

```bash
omnitron status
omnitron logs --grep error
omnitron webapp status
```

Khi [web console](./console.md) đang chạy, hãy dùng `omnitron webapp open`
để mở nó. Để theo dõi các bản ghi log mới, hãy thêm `--follow` vào lệnh logs.

## Những gì bạn nhận được {#what-you-get}

| Lớp | Trách nhiệm |
| ----- | -------------- |
| **CLI** | Một điểm vào `omnitron` duy nhất cho các ứng dụng, stack, triển khai, hạ tầng, chẩn đoán và cập nhật backend. |
| **Daemon** | Control plane Netron định kiểu chặt chẽ với trạng thái cục bộ bền vững. Chế độ coupled sở hữu trực tiếp các ứng dụng; chế độ resident giữ chúng trong một owner độc lập. |
| **Orchestrator** | Pipeline khởi chạy theo từng ứng dụng: biên dịch TS / nạp module / fork tiến trình / kết nối DI / khởi chạy vòng đời / theo dõi tệp trong môi trường dev |
| **Cây tiến trình** | Một tiến trình OS cho mỗi `IProcessEntry` bạn khai báo; ≥ 1 instance cho mỗi tiến trình; tự động khởi động lại với exponential backoff |
| **Services** | RPC của daemon được bảo vệ theo vai trò cho xác thực, triển khai, danh mục cụm máy (fleet inventory), secrets, hạ tầng và chẩn đoán. Khả năng khả dụng phụ thuộc vào vai trò của daemon. |
| **Agent Studio** | Kết nối các adapter vào một phòng dự án, giao việc và lưu giữ ghi chú dùng chung. [Làm việc với một nhóm](./studio.md#team-room) |
| **Flows** | Xem trước sự kiện, duyệt phiên bản đồ thị (graph revision) và kiểm tra các lượt phân phối của nó. [Xây dựng trình giám sát dung lượng đĩa](./flows.md#disk-space) |
| **Webapp** | Console dạng ứng dụng trang đơn (SPA) bằng React + Vite — cùng bề mặt RPC; nằm tại `apps/omnitron/webapp/` |
| **Infrastructure** | Cấp phát Postgres / Redis / tương thích S3 / container tùy chỉnh qua Docker (dev) hoặc hook bare-metal (prod) |
| **MCP** | Bề mặt Model Context Protocol tích hợp sẵn — cho phép các agent (trợ lý IDE, bot CI) đọc trạng thái và kích hoạt thao tác |

## Khi nào nên dùng Omnitron {#when-you-reach-for-omnitron}

- **Chạy một dự án.** Đăng ký một repository, chọn các ứng dụng của nó và khai báo một stack cho từng môi trường. [Dự án và stack](./projects.md)
- **Quản lý một node hoặc một fleet.** Theo dõi một lệnh vòng đời đi qua backend và owner, sau đó kiểm tra máy chủ thực sự đã chạy lệnh đó. [Kiến trúc node](./architecture.md)
- **Ủy quyền hoặc tự động hóa công việc.** Giao cho một nhóm dự án một tác vụ có giới hạn phạm vi trong [Studio](./studio.md#team-room), hoặc kết nối một sự kiện trên máy chủ tới một [flow](./flows.md) đã được duyệt tường minh.
- **Điều tra sự cố.** [Truy vết cảnh báo sức khỏe trong Console](./console.md#read-a-warning) và đối chiếu ứng dụng với các quan sát gần nhất của nó. [Chẩn đoán vận hành](./diagnostics.md)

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
vòng đời ứng dụng. Việc chuyển từ chế độ coupled sang resident đòi hỏi phải
khởi động lại ứng dụng ban đầu; các lần chuyển giao backend tương thích sau đó có thể bảo toàn
những tiến trình đó. Xem [thay thế backend](./backend-handoff.md).

Các lần gọi CLI thông thường là các RPC client ngắn hạn. Các lệnh follow và watch
duy trì kết nối hoặc vòng lặp thăm dò của chúng miễn là người vận hành còn cần.

## Cấu trúc hệ thống tệp {#filesystem-layout}

Theo mặc định, Omnitron lưu các tệp control-plane trong `~/.omnitron/`.
`OMNITRON_HOME` chọn một thư mục instance khác. Dưới đây là bố cục tiêu biểu:

:::filetree{title="~/.omnitron/"}
- `daemon.sock` — Socket quản lý riêng tư
- `daemon.pid` — Danh tính tiến trình backend
- `data/`
  - `daemon-state.db` — Các registry, kho lưu trữ secrets được mã hóa (`state_kv`), ý định thực thi và trạng thái bền vững
  - `application-logs.sqlite` — Nhật ký phân phối log ứng dụng
  - `backend-logs.sqlite` — Nhật ký phân phối log backend
- `runtime/`
  - `releases/` — Các runtime backend đã được xác minh và cài đặt
- `execution/` — Các tệp điều khiển resident owner và guardian
- `secrets.enc` — Tệp nhập secrets một lần cũ (được di trú vào `daemon-state.db` và hủy liên kết ở lần tải đầu tiên)
- `logs/`
  - `omnitron.log` — Log backend
  - `omnitron.error.log` — Lỗi backend
- `projects/` — Trạng thái dự án và stack, bao gồm kho lưu trữ log ứng dụng
- `backups/` — Các bản sao lưu cơ sở dữ liệu và kho lưu trữ tài nguyên đã thu thập
:::

Kho lưu trữ trạng thái hiện tại là SQLite; `state.json` chỉ là nguồn nhập cho
các bản cài đặt cũ hơn. Các bản sao lưu sử dụng `backups/` bên dưới `OMNITRON_HOME` đã chọn;
không có thiết lập thư mục sao lưu riêng biệt. Các bản dựng dự án, volume container
và định nghĩa dịch vụ gốc có vị trí riêng của chúng.
[Hướng dẫn khả năng quan sát](./observability.md#putting-it-together--what-the-daemon-stores)
phân biệt giữa lưu trữ truy vấn với nhật ký phân phối và kho lưu trữ log.

## Các endpoint mặc định {#default-endpoints}

| Mặt phẳng | Endpoint | Mục đích |
| ----- | -------- | ------- |
| Quản lý | `unix://~/.omnitron/daemon.sock` (mode `0o600`, chỉ chủ sở hữu) | CLI ↔ daemon — dịch vụ `OmnitronDaemon` + các dịch vụ tích hợp còn lại |
| TCP | Mặc định `tcp://127.0.0.1:9700` | RPC daemon có xác thực; cấu hình địa chỉ bind để truy cập từ xa |
| Console | Mặc định `http://localhost:9800` | Giao diện trình duyệt; việc công bố và các endpoint backend tuân theo gateway đã cấu hình |

Unix socket là **ranh giới tin cậy** — quyền tệp chỉ dành cho chủ sở hữu
làm cho các lời gọi CLI cục bộ tự động được xác thực ngầm. TCP và HTTP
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

Tệp `bootstrap.ts` của mỗi ứng dụng xuất ra một `defineSystem(...)` để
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
  D-->>Op: { status: 'online', pid: 1234, ... }
```

Mỗi `IProcessEntry` được khai báo trong `defineSystem(...)` trở thành
chính xác một fork (hoặc một pool khi `instances > 1`). Tiến trình con
chỉ import **duy nhất** tệp của module đó — không nạp lại toàn bộ bootstrap —
nhờ vậy các phần phụ thuộc được cô lập theo từng tiến trình.

## Đa dự án / đa stack {#multi-project--multi-stack}

Một **dự án** sở hữu một hoặc nhiều **stack**. Mỗi stack chọn cấu hình ứng dụng,
hạ tầng và vị trí triển khai (placement) cho một môi trường:

| Dự án | Stack | Ứng dụng |
| --- | --- | --- |
| `monorepo-A` | `dev` | `api`, `worker` |
| `monorepo-A` | `staging` | `api`, `worker`, `batch` |
| `monorepo-A` | `prod` | `api`, `worker`, `batch`, `scheduler` |
| `monorepo-B` | `prod` | `gateway`, `events` |

Các lệnh nhận biết stack (`omnitron stack status <project> <stack>`)
thao tác trên stack đó. Các môi trường có thể dùng chung một node hoặc nhắm tới các
node khác nhau; chúng vẫn là các cấu hình của cùng một dự án. Xem
[dự án và stack](./projects.md) để biết các lệnh đặt vị trí và vòng đời.

## Khả năng quan sát tích hợp {#built-in-observability}

Trình giám sát thu thập trạng thái và đầu ra của tiến trình. Các tín hiệu bổ sung phụ thuộc vào
instrumentation của ứng dụng và các collector đã cấu hình:

| Tín hiệu | Nơi lưu / cung cấp |
| ------ | ----- |
| Đầu ra ứng dụng và log có cấu trúc | Thu thập bền vững và xoay vòng tệp theo từng ứng dụng; xem [logs](./observability.md#logs) |
| Chỉ số theo từng tiến trình | Được daemon tổng hợp, cung cấp qua RPC + văn bản Prometheus |
| Kiểm tra sức khỏe (health probes) | Các kiểm tra do ứng dụng cung cấp và readiness probe đã khai báo |
| Theo dõi sự cố (crash tracking) | Số lần khởi động lại, lỗi gần nhất, trạng thái backoff |
| Truy vết phân tán (distributed traces) | Cấu hình tracing của ứng dụng và các collector |

Cả CLI và webapp đều đọc những dữ liệu này thông qua daemon — không cần
triển khai một metrics agent riêng biệt.

## Ứng dụng web (Omnitron Console) {#webapp-omnitron-console}

Console là một SPA bằng React + Vite + MUI nằm tại
`apps/omnitron/webapp/` và giao tiếp với daemon thông qua
`@omnitron-dev/prism/netron` (`createMultiBackendClient`). Nó cung cấp cho bạn:

- Giao diện dự án + stack với các thẻ trạng thái cho từng ứng dụng
- Luồng log trực tiếp có bộ lọc
- Biểu đồ chỉ số (CPU / RSS / độ trễ event-loop / độ trễ RPC)
- Health probe và lịch sử khởi động lại
- Danh mục hạ tầng (container Docker)
- Giao diện fleet trên các daemon từ xa

(Các secrets trong vault được mã hóa được quản lý thông qua `omnitron secret` trong CLI hoặc MCP cục bộ thay vì trình chỉnh sửa trên trình duyệt.)

Gói đã phát hành bao gồm sẵn các tài nguyên Console. `omnitron webapp start`
đồng bộ gateway phục vụ; `omnitron webapp open` mở địa chỉ đã
cấu hình. `omnitron webapp build` dành cho bản checkout từ mã nguồn. Để phát triển, hãy chạy `pnpm dev` trong `apps/omnitron/webapp/`
để khởi chạy Vite dev server có HMR.

→ Tài liệu tham khảo đầy đủ về webapp: [console](./console.md).

## Tính tương thích {#compatibility}

| Thành phần | Yêu cầu |
| --------- | ----------- |
| Node.js | Sử dụng runtime được hỗ trợ trong [tài liệu tham khảo tương thích](../reference/compatibility.md); các phần phụ thuộc gốc (native dependencies) được kiểm định cho Node và OS mục tiêu |
| OS | macOS, Linux. Windows hoạt động cho CLI + các lệnh không thuộc supervisor; daemon giả định sử dụng Unix socket |
| Docker | Bắt buộc đối với các lệnh `infra` (cấp phát Postgres / Redis / v.v.) |
| Bun / Deno | Các ứng dụng có thể chạy riêng lẻ trên Bun/Deno, nhưng daemon kỳ vọng Node |

## Bước tiếp theo {#where-to-go-next}

- **Tìm hiểu sâu về kiến trúc:** [Kiến trúc](./architecture.md) —
  mọi thành phần, mọi mặt phẳng, mọi luồng dữ liệu.
- **Tham khảo CLI:** [CLI](./cli.md) — mọi lệnh, mọi cờ.
- **Bên trong Daemon:** [Daemon](./daemon.md) — PID, kho lưu trữ trạng thái,
  bộ lập lịch, vòng đời.
- **Orchestrator:** [Orchestrator](./orchestrator.md) —
  bootstrap, trình theo dõi tệp, bộ giải quyết phần phụ thuộc.
- **Dịch vụ RPC:** [Tham khảo dịch vụ](./services-reference.md) —
  tất cả các dịch vụ tích hợp và các phương thức của chúng.
- **Giao diện Console:** [Console](./console.md).
