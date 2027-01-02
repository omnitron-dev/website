---
sidebar_position: 4
id: "vi/foundations/titan-vs-omnitron"
slug: "/vi/docs/foundations/titan-vs-omnitron"
title: "So sánh Titan và Omnitron"
description: "Titan chạy độc lập. Omnitron là một nền tảng cấp cao hơn được kích hoạt tùy chọn và xây dựng ở tầng trên."
locale: "vi"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "d88e485425a78122"
---

# So sánh Titan và Omnitron {#titan-vs-omnitron}

Đây là **hai tầng tách biệt**. Hầu hết các dự án chỉ cần dùng **riêng Titan** — bản thân nó đã là một backend framework hoàn chỉnh. **Omnitron mang tính tùy chọn (opt-in)** — một nền tảng cấp cao hơn dùng để giám sát, triển khai và vận hành nhiều ứng dụng Titan cùng lúc.

Trang này phân định rõ ranh giới giữa hai tầng để bạn biết nên cài đặt gì và bỏ qua gì.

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

**Titan = lớp runtime.** Xây dựng backend, cung cấp RPC, và chạy ứng dụng.

**Omnitron = lớp vận hành (operator).** Giám sát nhiều backend, cung cấp giao diện UI / CLI / agent cho người vận hành.

## Dùng riêng Titan (không cần Omnitron) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` là **một backend framework độc lập, khép kín**. Bạn có thể xây dựng một dịch vụ production hoàn chỉnh chỉ với Titan cùng các module cần thiết. Không cần daemon, không cần runtime phụ, không tốn chi phí vận hành bổ sung — chỉ là một tiến trình Node thuần túy.

```typescript
// my-app/src/main.ts — that's the whole entrypoint
import { Application, Module, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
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

const app = await Application.create(AppModule);
app.netron!.registerTransport('http', () => new HttpTransport());
app.netron!.registerTransportServer('http', {
  name: 'api',
  options: { host: '0.0.0.0', port: 3000 },
});

await app.start();
// Application.create() installs graceful SIGTERM/SIGINT shutdown handlers automatically
// (pass `processHandlers: false` only when a host manages signals itself).
```

Chạy với lệnh:

```bash
node dist/main.js
```

Bạn có **đầy đủ mọi thứ**:

| Tính năng | Nguồn cung cấp |
| --------- | -------------- |
| Decorator DI | Titan lõi |
| **Netron RPC phía server** với cả 4 transport (HTTP/WS/TCP/Unix) | Titan lõi (subpath export: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Middleware xác thực phía server (JWT, ngữ cảnh RLS, rate-limit) | Titan lõi (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Định tuyến đa backend phía server | Titan lõi (`titan/netron/multi-backend`) |
| Hệ thống module | Titan lõi |
| Các lifecycle hook (`onInit` / `onStart` / `onStop` / `onDestroy`) | Titan lõi |
| Graceful shutdown | Titan lõi |
| Kiểm tra hợp lệ dữ liệu (Validation) | Titan lõi + zod |
| Lỗi có kiểu dữ liệu rõ ràng qua mạng | Titan lõi |
| Ghi log có cấu trúc | `LoggerModule` (tích hợp sẵn) |
| Cấu hình được kiểm tra bằng schema | `ConfigModule` (tích hợp sẵn) |
| Xác thực JWT + JWKS | `titan-auth` |
| Cơ sở dữ liệu + RLS + migration | `titan-database` |
| Cache đa tầng | `titan-cache` |
| Cron / interval / timeout | `titan-scheduler` |
| Health probe cho k8s | `titan-health` |
| Khóa phân tán (Distributed locks) | `titan-lock` |
| Giới hạn tần suất (Rate limiting) | `titan-ratelimit` |
| Worker pool / quản lý tiến trình | `titan-pm` |
| Registry metric, lịch sử và tùy chọn xuất dạng văn bản | `titan-metrics` |
| Kênh thông báo và hợp đồng mở rộng | `titan-notifications` |
| Service discovery | `titan-discovery` |
| Event bus trong tiến trình | `titan-events` |
| Redis client được quản lý | `titan-redis` |
| Lưu trữ đối tượng cục bộ & S3 | `titan-storage` |
| Bộ gửi email SMTP & SQL outbox | `titan-mailer` |
| Dịch vụ tài liệu & bộ chuyển đổi MCP | `titan-lumen` |
| Telemetry relay dựa trên WAL | `titan-telemetry-relay` |
| Xác thực trình duyệt đồng bộ giữa các tab | `netron-browser` + `AuthenticationClient` |
| React hook cho RPC | `netron-react` |
| Hệ thống thiết kế UI | `prism` |

**Đây là một stack hoàn chỉnh.** Bạn có thể chạy nó dưới bất kỳ trình quản lý tiến trình nào: PM2, systemd, Docker, Kubernetes, Fly, Railway, Render — Titan đơn giản là một tiến trình Node.

## Những gì Omnitron bổ sung thêm {#what-omnitron-adds}

`@omnitron-dev/omnitron` là **một nền tảng cấp cao hơn mang tính tùy chọn**, **sử dụng Titan ở bên trong** (bản thân nó là một ứng dụng Titan) và **giám sát các ứng dụng Titan khác**.

Nền tảng này bổ sung thêm, **trên nền** những gì Titan vốn đã cung cấp:

| Khả năng | Chức năng cụ thể |
| -------- | ---------------- |
| **Giám sát (Supervision)** | Ở chế độ thường trú, owner quản lý các ứng dụng còn guardian giám sát backend. [Ranh giới vai trò](../omnitron/architecture.md#component-map) |
| **Vòng đời đa ứng dụng** | `omnitron up` khởi chạy một cụm các ứng dụng Titan theo thứ tự khai báo (`dependsOn`) |
| **75+ lệnh con CLI** | `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` cho bất kỳ ứng dụng nào |
| **Web console (Omnitron Console)** | Giao diện React + Vite + Prism: dashboard, log, metric, trace, chế độ xem fleet, Agent Studio, flow, triển khai, sao lưu — tại `http://localhost:9800` |
| **20+ dịch vụ RPC quản trị** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Hạ tầng khai báo (Declarative infrastructure)** | `omnitronConfig` trên từng ứng dụng khai báo Postgres/Redis/S3/custom-daemon; bộ đối chiếu (reconciler) cấp phát qua Docker (dev) hoặc hook bare-metal (prod) |
| **Mô hình Project + Stack** | Nhiều dự án × nhiều môi trường (dev/staging/prod) được giám sát song song |
| **Chế độ Cluster** | Đa node với cơ chế bầu chọn leader dựa trên lease của PostgreSQL (`leaseTtlMs` 15 s, `heartbeatInterval` 2 s) + đồng bộ trạng thái |
| **Fleet** | Danh mục các daemon từ xa + thao tác xuyên suốt nhiều node |
| **Hot reload khi phát triển** | File watcher tự động build lại + khởi động lại ứng dụng khi lưu file |
| **Tổng hợp log theo từng ứng dụng** | Xoay vòng log (rotation), lưu giữ, truy vấn có cấu trúc — `omnitron logs api -f -g error -l warn` |
| **Trạng thái bền vững** | Bản phát hành đã chọn và các lệnh dừng quản trị vẫn được giữ nguyên sau khi daemon khởi động lại. [Quản lý stack](../omnitron/cli.md#stack-management) |
| **Kho lưu trữ secret mã hóa** | `omnitron secret set/get/list/delete` với mã hóa dữ liệu lưu trữ (at-rest) |
| **Dịch vụ sao lưu** | `omnitron backup create/restore` cho các cơ sở dữ liệu được quản lý |
| **Quy trình triển khai** | [Xem trước và xác minh bản phát hành](../deployment/index.md#preview-the-change) cho một stack đã đăng ký |
| **CI/CD pipeline** | Định nghĩa + thực thi pipeline như thành phần bậc nhất |
| **Tích hợp Kubernetes** | `omnitron k8s pods/deploy scale` ngay trên cùng một CLI |
| **Danh mục node + giám sát sức khỏe** | Kiểm tra sức khỏe qua SSH, biểu đồ uptime 90 ngày |
| **MCP server cho AI agent** | `omnitron kb mcp` cung cấp 62 công cụ có kiểu dữ liệu rõ ràng (51 công cụ daemon + 11 công cụ KB) cho các agent |
| **Kho tri thức (Knowledge base)** | Tìm kiếm kết hợp toàn văn (full-text) + ngữ nghĩa (semantic) trên toàn bộ codebase |
| **API gateway** | Tùy chọn gateway OpenResty với chế độ bảo trì bằng Lua |
| **Dịch vụ ẩn Tor** | Tùy chọn mở qua địa chỉ `.onion` cho các giao diện vận hành |

Đây không phải là "Titan gắn thêm tính năng" — mà là một nền tảng riêng biệt tình cờ *sử dụng* Titan làm lớp runtime nền tảng của nó.

## Khi nào bạn cần Omnitron {#when-you-need-omnitron}

Hãy chọn Omnitron khi bạn gặp **bất kỳ** trường hợp nào sau đây:

- **≥ 2 ứng dụng Titan** cần khởi động, dừng và kiểm tra cùng nhau.
- **Đa môi trường** — các stack dev / staging / prod trên cùng một máy chủ mà không cần trình điều phối container.
- **Cụm đa node (Multi-node fleet)** — điều phối ứng dụng trên nhiều máy từ một giao diện vận hành duy nhất.
- **Web console** — bạn muốn có giao diện UI cho tác vụ vận hành, thay vì chỉ dùng CLI.
- **Hạ tầng khai báo** — chỉ cần `omnitronConfig: { database: true, redis: true, s3: true }` và không phải bận tâm đến việc cấp phát thủ công.
- **Tích hợp AI agent** — dùng `omnitron kb mcp` để các agent điều khiển nền tảng.
- **RBAC cấp vận hành** — ba vai trò (viewer / operator / admin) nằm trên lớp xác thực người dùng của ứng dụng.

## Khi nào bạn không cần {#when-you-dont}

Omnitron sẽ là **dư thừa** đối với:

- **Một ứng dụng Titan đơn lẻ** chạy trên một máy chủ — `node dist/main.js` là đủ.
- **Đã container hóa sẵn** — nếu Docker Compose / Kubernetes / Fly là trình giám sát của bạn, cơ chế giám sát của Omnitron sẽ bị chồng chéo. Hãy chạy trực tiếp các ứng dụng Titan trong container.
- **Edge / serverless** — Cloudflare Workers, Deno Deploy, AWS Lambda. Omnitron daemon giả định môi trường có Node + Unix socket nên không phù hợp với các runtime này.
- **Microservice đơn mục đích** — một nhóm, một dịch vụ, một lần triển khai. Chi phí vận hành bổ sung của nền tảng không mang lại hiệu quả tương xứng.
- **Dự án nhỏ hơn (≤ 2 ứng dụng, một nhóm duy nhất)** — Titan + trình quản lý tiến trình quen thuộc của bạn sẽ đơn giản hơn nhiều.

## Lộ trình chuyển đổi {#migration-paths}

### Bắt đầu với riêng Titan {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### Bổ sung Omnitron sau này {#add-omnitron-later}

Chính ứng dụng Titan đó **chạy mà không cần sửa đổi** dưới Omnitron. Chỉ cần thêm cấu hình hệ sinh thái:

```typescript
// omnitron.config.ts (new file at repo root)
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  apps: [
    { name: 'api', bootstrap: './apps/api/dist/bootstrap.js' },
  ],
});
```

Chuyển `main.ts` sang `bootstrap.ts`:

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

Chạy lệnh:

```bash
omnitron up                      # starts daemon + api
```

Mã nguồn của ứng dụng Titan — `@Service`, `@Module`, `@Public`, logic nghiệp vụ, các module — **không thay đổi gì**. Các endpoint Netron cũ vẫn hoạt động; client vẫn tiếp tục hoạt động mà không cần chỉnh sửa.

### Gỡ bỏ Omnitron sau này {#drop-omnitron-later}

Chiều ngược lại cũng dễ dàng tương tự: thay `omnitron up` bằng `node dist/main.js` (dùng kiểu khởi động `main.ts` ban đầu) hoặc bằng trình điều phối container của bạn. Titan vẫn tiếp tục chạy bình thường.

## So sánh chi phí {#cost-comparison}

| Khía cạnh | Dùng riêng Titan | Titan + Omnitron |
| --------- | ---------------- | ---------------- |
| Kích thước gói khi chạy | ~5–15 MB thường trú mỗi ứng dụng | + daemon ~50 MB |
| Thời gian khởi động | Vài giây (tùy vào các module) | + daemon ~1–2 s |
| Đường cong học tập cho người vận hành | Đọc tài liệu Titan | Đọc tài liệu Titan + Omnitron CLI |
| Bề mặt vận hành | Trình quản lý tiến trình + dịch vụ DB/Redis | Daemon + giao diện vận hành (ops UI) |
| Hot-reload khi dev | `tsx watch` / `nodemon` | Tích hợp sẵn trong `omnitron up` |
| Tổng hợp log | stdout → công cụ đẩy log | Ring buffer + rotation tích hợp sẵn |
| Giám sát đa ứng dụng | Trình điều phối container của bạn | Tích hợp sẵn |
| Quản lý cấu hình | Không cần `omnitron.config.ts` | `omnitron.config.ts` khai báo toàn bộ hệ sinh thái |

## Phạm vi tài liệu cho từng lớp {#what-the-docs-cover-for-each}

| Phần | Tầng |
| ---- | ---- |
| [Tổng quan về Titan](../titan/overview.md) | Titan lõi |
| [Các module của Titan](../titan/modules) | Các gói module chính thức — tất cả đều dùng được mà không cần Omnitron |
| [Frontend / Netron](../frontend/netron) | Phía trình duyệt; hoạt động dù backend là Titan độc lập hay được giám sát bởi Omnitron |
| [Tổng quan về Omnitron](../omnitron/overview.md) | Dành riêng cho Omnitron |
| [Omnitron CLI](../omnitron/cli.md) | 75+ câu lệnh — chỉ liên quan nếu bạn sử dụng Omnitron |
| [Hướng dẫn triển khai](../deployment) | Cả hai tầng — lộ trình cài đặt cho Titan độc lập và Titan được Omnitron giám sát |
| [Hướng dẫn thực hành](../tutorial) | Xây dựng với Titan; bước cuối triển khai bằng Docker Compose và dùng `@omnitron-dev/omnitron/migration` để chạy migration độc lập (không cần Omnitron daemon) |

## Số liệu thực tế {#real-numbers}

Mức nền minh họa cho một dự án nhỏ (một ứng dụng Titan, một Postgres đơn lẻ, hai HTTP route — hãy đo đạc trên workload và phần cứng thực tế của bạn trước khi định cỡ):

| Cấu hình | RAM ước tính | Thời gian khởi động ước tính | Số dòng cấu hình |
| -------- | ------------ | ---------------------------- | ---------------- |
| Riêng Titan, `node dist/main.js` | ~80 MB | ~1.5 s | ~15 dòng (`main.ts`) |
| Titan + Omnitron daemon | ~130 MB (ứng dụng + daemon) | ~2.5 s | + 20 dòng (`omnitron.config.ts` + `bootstrap.ts`) |

Với một ứng dụng đơn lẻ, chi phí phụ trội của daemon là đáng kể; nhưng khi chạy nhiều ứng dụng trên cùng một máy chủ, chỉ một daemon duy nhất sẽ giám sát tất cả ứng dụng cùng lúc thay vì phải nhân bản lớp giám sát cho từng dịch vụ.

## Tóm tắt nhanh {#tldr}

**Titan là framework. Có thể bạn sẽ cần nó.**

**Omnitron là nền tảng. Có thể bạn chưa cần — cho đến khi thực sự cần.**

| Bạn đang có… | Nên dùng |
| ------------ | -------- |
| Một ứng dụng Titan | Riêng Titan + trình quản lý tiến trình của bạn |
| 2–5 ứng dụng Titan trong một repo | Titan + (PM2 hoặc Docker Compose hoặc Omnitron) |
| Đa môi trường / đa node | Omnitron |
| Cần ops UI + CLI + MCP cho agent | Omnitron |
| Edge / serverless | Riêng Titan (Omnitron không phù hợp) |
| Quy mô lớn nhất có thể | Titan + Kubernetes (Omnitron là tùy chọn bên trong k8s) |

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md) — cách Titan lắp ghép các thành phần
- [Nguyên tắc](./principles.md) — các quy tắc đứng sau cả hai tầng
- [So sánh](../comparison.md) — cách toàn bộ stack so sánh với các giải pháp thay thế
- [Tổng quan về Omnitron](../omnitron/overview.md) — nếu bạn đã quyết định muốn dùng Omnitron
- [Triển khai](../deployment) — cách đóng gói và phát hành theo cả hai hướng
