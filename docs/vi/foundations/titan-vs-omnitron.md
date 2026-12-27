---
sidebar_position: 4
id: "vi/foundations/titan-vs-omnitron"
slug: "/vi/docs/foundations/titan-vs-omnitron"
title: "So sánh Titan và Omnitron"
description: "Titan chạy độc lập. Omnitron là nền tảng cấp cao tùy chọn được xây dựng phía trên."
locale: "vi"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "1447a22a3378a317"
---

# So sánh Titan và Omnitron {#titan-vs-omnitron}

Đây là **hai tầng tách biệt**. Hầu hết các dự án chỉ cần dùng **Titan
độc lập** — nó là một backend framework hoàn chỉnh. **Omnitron là
tùy chọn (opt-in)** — một nền tảng cấp cao hơn giúp giám sát, triển khai
và vận hành nhiều ứng dụng Titan cùng lúc.

Trang này phân định rạch ròi ranh giới giữa hai tầng để bạn biết nên
cài đặt gì và có thể bỏ qua gì.

## Tổng quan nhanh {#at-a-glance}

```mermaid
flowchart TB
  subgraph Titan["Titan — backend framework (always)"]
    direction LR
    App["Application.create(module)"]
    DI[Nexus DI container]
    Net[Netron RPC<br/>HTTP / WS / TCP / Unix]
    Lif[Lifecycle hooks]
    Mods[Modules: auth, cache, db, ...]
  end

  subgraph Omnitron["Omnitron — supervisor + control plane (opt-in)"]
    direction LR
    Daemon[Long-running daemon]
    CLI[75+ CLI commands]
    Console[Web console]
    Infra[Declarative infra provisioning]
    Cluster[Cluster + fleet]
    MCP[MCP server for AI agents]
  end

  Titan -. you can use this alone .-> Run1[node dist/index.js]
  Titan --> Omnitron
  Omnitron --> Run2[omnitron up — supervises N Titan apps]

  classDef titan fill:#e8f5e9,stroke:#43a047,color:#1b5e20
  classDef omni fill:#f3e5f5,stroke:#8e24aa,color:#4a148c
  class Titan titan
  class Omnitron omni
```

**Titan = tầng runtime.** Xây dựng backend, cung cấp RPC và chạy ứng dụng.

**Omnitron = tầng vận hành.** Giám sát nhiều backend, cung cấp
giao diện người vận hành (UI) / CLI / bề mặt tương tác cho agent.

## Titan độc lập (không cần Omnitron) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` là **một backend framework tự khép kín**.
Bạn có thể xây dựng một service hoàn chỉnh sẵn sàng cho production chỉ
với Titan cùng các module cần thiết. Không cần daemon, không cần runtime
phụ, không tốn chi phí vận hành bổ sung — chỉ là một tiến trình Node thuần túy.

```typescript
// my-app/src/main.ts — that's the whole entrypoint
import { Application, Module, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { TitanDatabaseModule } from '@omnitron-dev/titan-database';
import { TitanAuthModule }     from '@omnitron-dev/titan-auth';

@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { /* ... */ }
}

@Module({
  imports: [
    TitanDatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),
    TitanAuthModule.forRoot({ jwtSecret: env.JWT_SECRET }),
  ],
  providers: [UsersService],
})
class AppModule {}

const app = await Application.create(AppModule, {
  netron: { http: { port: 3000 } },
});

await app.start();
process.on('SIGTERM', () => app.stop());
```

Chạy bằng lệnh:

```bash
node dist/main.js
```

Bạn nhận được **đầy đủ mọi thứ**:

| Tính năng | Nguồn cung cấp |
| --------- | -------------- |
| Decorator DI | core Titan |
| **Netron RPC phía server** với đầy đủ cả 4 transport (HTTP/WS/TCP/Unix) | core Titan (subpath exports: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Middleware xác thực phía server (JWT, ngữ cảnh RLS, rate-limit) | core Titan (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Định tuyến đa backend phía server | core Titan (`titan/netron/multi-backend`) |
| Hệ thống module | core Titan |
| Các lifecycle hook (`onInit` / `onStart` / `onStop` / `onDestroy`) | core Titan |
| Tắt ứng dụng an toàn (graceful shutdown) | core Titan |
| Kiểm tra dữ liệu đầu vào (validation) | core Titan + zod |
| Lỗi có kiểu dữ liệu (typed errors) qua mạng | core Titan |
| Ghi log có cấu trúc | `LoggerModule` (tích hợp sẵn) |
| Cấu hình được kiểm chứng theo schema | `ConfigModule` (tích hợp sẵn) |
| Xác thực JWT + JWKS | `titan-auth` |
| Cơ sở dữ liệu + RLS + migration | `titan-database` |
| Cache đa tầng | `titan-cache` |
| Cron / interval / timeout | `titan-scheduler` |
| Probe kiểm tra sức khỏe cho k8s | `titan-health` |
| Khóa phân tán (distributed locks) | `titan-lock` |
| Giới hạn tốc độ truy cập (rate limiting) | `titan-ratelimit` |
| Worker pool / quản lý tiến trình | `titan-pm` |
| Bộ đăng ký metric, lịch sử và tùy chọn xuất dạng văn bản | `titan-metrics` |
| Các kênh thông báo và contract mở rộng | `titan-notifications` |
| Khám phá dịch vụ (service discovery) | `titan-discovery` |
| Event bus nội bộ tiến trình | `titan-events` |
| Xác thực trình duyệt liên tab | `netron-browser` + `AuthenticationClient` |
| React hook cho RPC | `netron-react` |
| Hệ thống thiết kế giao diện (UI design system) | `prism` |

**Đây là một stack hoàn chỉnh.** Hãy chạy nó dưới bất kỳ trình quản lý
tiến trình nào: PM2, systemd, Docker, Kubernetes, Fly, Railway,
Render — Titan đơn thuần chỉ là một tiến trình Node.

## Những gì Omnitron bổ sung {#what-omnitron-adds}

`@omnitron-dev/omnitron` là **một nền tảng cấp cao tùy chọn**,
**sử dụng Titan ở bên trong** (bản thân nó cũng là một ứng dụng Titan)
và **giám sát các ứng dụng Titan khác**.

Bổ sung **lên trên** những gì Titan đã cung cấp sẵn cho bạn:

| Khả năng | Chức năng |
| -------- | --------- |
| **Giám sát** | Ở chế độ resident, owner quản lý các ứng dụng còn guardian giám sát backend. [Ranh giới vai trò](../omnitron/architecture.md#component-map) |
| **Vòng đời đa ứng dụng** | `omnitron up` khởi chạy một đội ngũ các ứng dụng Titan theo thứ tự khai báo (`dependsOn`) |
| **Hơn 75 lệnh con CLI** | `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` cho bất kỳ ứng dụng nào |
| **Web console (Omnitron Console)** | Giao diện React + Vite + Prism: bảng điều khiển, log, metric, trace, chế độ xem fleet, MCP — tại `http://localhost:9800` |
| **Hơn 20 dịch vụ RPC quản lý** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Hạ tầng khai báo (declarative)** | `omnitronConfig` cho mỗi ứng dụng khai báo Postgres/Redis/S3/custom-daemons; bộ đối soát (reconciler) tự cấp phát qua Docker (dev) hoặc hook bare-metal (prod) |
| **Mô hình Project + Stack** | Nhiều dự án × nhiều môi trường (dev/staging/prod) được giám sát song song cạnh nhau |
| **Chế độ Cluster** | Đa node với cơ chế bầu chọn leader Raft đơn giản hóa + đồng bộ trạng thái |
| **Fleet** | Danh mục các daemon từ xa + các thao tác xuyên suốt nhiều node |
| **Hot reload trong môi trường dev** | Bộ theo dõi tệp tự động build lại + khởi động lại ứng dụng khi lưu |
| **Tổng hợp log theo từng ứng dụng** | Xoay vòng (rotation), lưu giữ (retention), truy vấn có cấu trúc — `omnitron logs api -f -g error -l warn` |
| **Trạng thái bền vững (persistent state)** | Bản phát hành đã chọn và trạng thái dừng quản trị được giữ nguyên sau khi daemon khởi động lại. [Quản lý stack](../omnitron/cli.md#stack-management) |
| **Kho lưu trữ secret mã hóa** | `omnitron secret set/get/list/delete` với mã hóa dữ liệu tĩnh (at-rest encryption) |
| **Dịch vụ sao lưu** | `omnitron backup create/restore` cho các cơ sở dữ liệu được quản lý |
| **Quy trình triển khai** | [Xem trước và xác minh bản phát hành](../deployment/index.md#preview-the-change) cho một stack đã đăng ký |
| **Pipeline CI/CD** | Định nghĩa + thực thi pipeline như thành phần cốt lõi (first-class) |
| **Tích hợp Kubernetes** | `omnitron k8s pods/deploy scale` ngay trên cùng một CLI |
| **Danh mục node + giám sát sức khỏe** | Kiểm tra sức khỏe qua SSH, biểu đồ uptime 90 ngày |
| **MCP server cho AI agent** | `omnitron kb mcp` cung cấp khoảng ~40 công cụ có kiểu dữ liệu cho các agent |
| **Cơ sở tri thức (Knowledge base)** | Tìm kiếm kết hợp toàn văn (full-text) + ngữ nghĩa (semantic) trên toàn bộ codebase |
| **API gateway** | Tùy chọn cổng OpenResty với chế độ bảo trì bằng Lua |
| **Dịch vụ ẩn Tor** | Tùy chọn mở qua `.onion` cho các bề mặt vận hành |

Nó không phải là "Titan kèm thêm tiện ích" — mà là một nền tảng riêng biệt
sử dụng Titan làm tầng runtime nền tảng.

## Khi nào bạn cần Omnitron {#when-you-need-omnitron}

Hãy chọn Omnitron khi rơi vào **bất kỳ** trường hợp nào sau đây:

- **≥ 2 ứng dụng Titan** cần khởi động, dừng và kiểm tra cùng nhau.
- **Đa môi trường** — các stack dev / staging / prod chạy trên cùng
  một máy chủ mà không cần công cụ điều phối container.
- **Đội ngũ đa node (multi-node fleet)** — điều phối ứng dụng trên nhiều
  máy từ một bề mặt vận hành duy nhất.
- **Web console** — bạn muốn có giao diện UI để vận hành thay vì chỉ dùng CLI.
- **Hạ tầng khai báo** — cấu hình `omnitronConfig: { database: true,
  redis: true, s3: true }` và không phải bận tâm đến việc cấp phát thủ công.
- **Tích hợp AI agent** — dùng `omnitron kb mcp` để các agent điều khiển
  nền tảng.
- **RBAC ở cấp độ người vận hành** — ba vai trò (viewer / operator /
  admin) nằm phía trên hệ thống xác thực người dùng của ứng dụng.

## Khi nào bạn không cần {#when-you-dont}

Omnitron sẽ là **dư thừa** đối với:

- **Một ứng dụng Titan đơn lẻ** chạy trên một máy — `node dist/main.js`
  là quá đủ.
- **Đã đóng gói container sẵn** — nếu Docker Compose / Kubernetes /
  Fly đã là trình giám sát của bạn, cơ chế giám sát của Omnitron sẽ bị chồng chéo.
  Hãy chạy trực tiếp các ứng dụng Titan trong container.
- **Edge / serverless** — Cloudflare Workers, Deno Deploy,
  AWS Lambda. Daemon của Omnitron giả định môi trường Node + Unix socket
  nên không phù hợp với các runtime này.
- **Microservice đơn mục đích** — một đội, một dịch vụ, một bản triển khai.
  Chi phí phụ trợ của nền tảng sẽ không mang lại giá trị tương xứng.
- **Dự án quy mô nhỏ (≤ 2 ứng dụng, một đội ngũ duy nhất)** — dùng Titan
  cùng trình quản lý tiến trình quen thuộc của bạn sẽ đơn giản hơn.

## Các lộ trình chuyển đổi {#migration-paths}

### Bắt đầu với Titan độc lập {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### Thêm Omnitron sau này {#add-omnitron-later}

Cùng một ứng dụng Titan đó **chạy mà không cần sửa đổi** dưới sự quản lý
của Omnitron. Chỉ cần thêm tệp cấu hình hệ sinh thái:

```typescript
// omnitron.config.ts (new file at repo root)
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  apps: [
    { name: 'api', bootstrap: './apps/api/dist/bootstrap.js' },
  ],
});
```

Chuyển `main.ts` thành `bootstrap.ts`:

```typescript
// apps/api/src/bootstrap.ts — was main.ts
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './app.module.js',
      transports: { http: { port: 3000 } },
    },
  ],
});
```

Chạy:

```bash
omnitron up                      # starts daemon + api
```

Mã nguồn của ứng dụng Titan — `@Service`, `@Module`, `@Public`,
logic nghiệp vụ, các module — **không thay đổi gì**. Các endpoint Netron
vẫn hoạt động y nguyên; các client tiếp tục hoạt động mà không cần chỉnh sửa.

### Gỡ bỏ Omnitron sau này {#drop-omnitron-later}

Chiều ngược lại cũng dễ dàng tương tự: thay thế `omnitron up` bằng `node
dist/main.js` (dùng lại kiểu khởi động `main.ts` ban đầu) hoặc dùng
trình điều phối container của bạn. Titan vẫn tiếp tục chạy bình thường.

## So sánh chi phí {#cost-comparison}

| Khía cạnh | Titan độc lập | Titan + Omnitron |
| --------- | ------------- | ---------------- |
| Kích thước bộ nhớ khi chạy (runtime) | ~5–15 MB thường trú mỗi ứng dụng | + daemon ~50 MB |
| Thời gian khởi động | Vài giây (tùy thuộc vào các module) | + daemon ~1–2 giây |
| Đường cong học tập cho người vận hành | Đọc tài liệu Titan | Đọc tài liệu Titan + Omnitron CLI |
| Bề mặt vận hành | Trình quản lý tiến trình + dịch vụ DB/Redis | Daemon + giao diện vận hành (ops UI) |
| Hot-reload khi phát triển | `tsx watch` / `nodemon` | Tích hợp sẵn trong `omnitron up` |
| Tổng hợp log | stdout → công cụ đẩy log (log shipper) | Bộ đệm vòng (ring buffer) + xoay vòng tích hợp sẵn |
| Giám sát đa ứng dụng | Trình điều phối container của bạn | Tích hợp sẵn |
| Quản lý cấu hình | Không cần `omnitron.config.ts` | `omnitron.config.ts` khai báo toàn bộ hệ sinh thái |

## Tài liệu bao phủ những gì cho mỗi tầng {#what-the-docs-cover-for-each}

| Mục | Tầng |
| --- | ---- |
| [Tổng quan về Titan](../titan/overview.md) | Titan cốt lõi |
| [Các module Titan](../titan/modules) | Các gói module chính thức — đều dùng được mà không cần Omnitron |
| [Frontend / Netron](../frontend/netron) | Phía trình duyệt; hoạt động bất kể backend là Titan độc lập hay được giám sát bởi Omnitron |
| [Tổng quan về Omnitron](../omnitron/overview.md) | Riêng cho Omnitron |
| [Omnitron CLI](../omnitron/cli.md) | Hơn 75 lệnh — chỉ liên quan nếu bạn sử dụng Omnitron |
| [Hướng dẫn triển khai](../deployment) | Cả hai tầng — lộ trình cài đặt cho Titan độc lập và ứng dụng được Omnitron giám sát |
| [Bài hướng dẫn thực hành](../tutorial) | Xây dựng bằng Titan; bước cuối thêm Docker (không dùng Omnitron) |

## Số liệu thực tế {#real-numbers}

Một dự án nhỏ (một ứng dụng Titan, một Postgres đơn, hai
HTTP route):

| Cấu hình thiết lập | RAM | Thời gian khởi động | Số dòng cấu hình |
| ------------------ | --- | ------------------- | ---------------- |
| Titan độc lập, `node dist/main.js` | ~80 MB | 1.5 giây | ~15 dòng (`main.ts`) |
| Titan + Omnitron daemon | ~130 MB (80 + 50 daemon) | 2.5 giây | + 20 dòng (`omnitron.config.ts` + `bootstrap.ts`) |

Với 1 ứng dụng: tỷ lệ này chưa tối ưu. Với 5 ứng dụng: vẫn cùng một daemon đó,
tổng cộng ~150 MB so với 5 × 80 = 400 MB nếu phần giám sát cho từng ứng dụng
bị nhân bản riêng lẻ.

## Tóm tắt {#tldr}

**Titan là framework. Nhiều khả năng bạn cần đến nó.**

**Omnitron là nền tảng. Nhiều khả năng bạn chưa cần đến nó — cho đến khi thực sự phát sinh nhu cầu.**

| Nhu cầu của bạn… | Nên dùng |
| ---------------- | -------- |
| Một ứng dụng Titan | Titan độc lập + trình quản lý tiến trình của bạn |
| 2–5 ứng dụng Titan trong cùng một repo | Titan + (PM2 hoặc Docker Compose hoặc Omnitron) |
| Đa môi trường / đa node | Omnitron |
| Cần giao diện vận hành (ops UI) + CLI + MCP cho agent | Omnitron |
| Edge / serverless | Titan độc lập (Omnitron không phù hợp) |
| Quy mô lớn nhất có thể | Titan + Kubernetes (Omnitron tùy chọn bên trong k8s) |

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md) — cách Titan lắp ghép các thành phần
- [Các nguyên tắc](./principles.md) — các quy tắc đằng sau cả hai tầng
- [So sánh](../comparison.md) — cách toàn bộ stack so sánh với các giải pháp thay thế
- [Tổng quan về Omnitron](../omnitron/overview.md) — nếu bạn đã quyết định muốn sử dụng Omnitron
- [Triển khai](../deployment) — cách đưa ứng dụng lên vận hành theo cả hai hướng
