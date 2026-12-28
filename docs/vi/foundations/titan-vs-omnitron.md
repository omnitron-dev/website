---
sidebar_position: 4
id: "vi/foundations/titan-vs-omnitron"
slug: "/vi/docs/foundations/titan-vs-omnitron"
title: "Titan so với Omnitron"
description: "Titan chạy độc lập. Omnitron là một nền tảng cấp cao hơn tùy chọn (opt-in) được xây dựng ở tầng trên."
locale: "vi"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "a3a58e575a3462c3"
---

# Titan so với Omnitron {#titan-vs-omnitron}

Đây là **hai tầng tách biệt**. Phần lớn các dự án chỉ dùng **một mình Titan** — đây đã là một backend framework hoàn chỉnh. **Omnitron là tùy chọn mở rộng (opt-in)** — một nền tảng cấp cao hơn giúp giám sát, triển khai và vận hành nhiều ứng dụng Titan cùng lúc.

Trang này vạch rõ ranh giới để bạn biết chính xác cần cài đặt những gì và có thể bỏ qua những gì.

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

**Titan = runtime.** Xây dựng backend, cung cấp RPC, và chạy nó.

**Omnitron = trình vận hành (operator).** Giám sát nhiều backend, cung cấp giao diện người vận hành (UI / CLI / giao diện cho agent).

## Chỉ dùng Titan (không có Omnitron) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` là **một backend framework độc lập hoàn chỉnh**. Bạn có thể xây dựng một dịch vụ production đầy đủ chỉ với Titan + các module bạn cần. Không có daemon, không cần runtime phụ, không tốn chi phí vận hành dư thừa — chỉ đơn thuần là một tiến trình Node.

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
process.on('SIGTERM', () => app.stop());
```

Chạy bằng lệnh:

```bash
node dist/main.js
```

Bạn có **tất cả mọi thứ**:

| Tính năng | Nguồn cung cấp |
| --------- | -------------- |
| Decorator DI | lõi Titan |
| **Netron RPC phía server** với cả 4 transport (HTTP/WS/TCP/Unix) | lõi Titan (subpath exports: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Auth middleware phía server (JWT, ngữ cảnh RLS, rate-limit) | lõi Titan (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Định tuyến đa backend phía server | lõi Titan (`titan/netron/multi-backend`) |
| Hệ thống module | lõi Titan |
| Các hook vòng đời (`onInit` / `onStart` / `onStop` / `onDestroy`) | lõi Titan |
| Graceful shutdown | lõi Titan |
| Xác thực dữ liệu (Validation) | lõi Titan + zod |
| Lỗi có kiểu dữ liệu (Typed errors) qua mạng | lõi Titan |
| Ghi log có cấu trúc | `LoggerModule` (tích hợp sẵn) |
| Cấu hình được kiểm tra schema | `ConfigModule` (tích hợp sẵn) |
| Xác thực JWT + JWKS | `titan-auth` |
| Cơ sở dữ liệu + RLS + migrations | `titan-database` |
| Bộ nhớ đệm đa tầng (Multi-tier cache) | `titan-cache` |
| Cron / interval / timeouts | `titan-scheduler` |
| Health probes cho k8s | `titan-health` |
| Khóa phân tán (Distributed locks) | `titan-lock` |
| Giới hạn tốc độ (Rate limiting) | `titan-ratelimit` |
| Worker pools / quản lý tiến trình | `titan-pm` |
| Đăng ký metric, lịch sử và tùy chọn xuất dạng văn bản | `titan-metrics` |
| Kênh thông báo và các contract mở rộng | `titan-notifications` |
| Khám phá dịch vụ (Service discovery) | `titan-discovery` |
| Event bus trong tiến trình | `titan-events` |
| Xác thực trình duyệt xuyên tab | `netron-browser` + `AuthenticationClient` |
| React hooks cho RPC | `netron-react` |
| Hệ thống thiết kế UI | `prism` |

**Đây là một stack hoàn chỉnh.** Hãy chạy nó dưới bất kỳ trình quản lý tiến trình nào: PM2, systemd, Docker, Kubernetes, Fly, Railway, Render — Titan chỉ là một tiến trình Node.

## Những gì Omnitron bổ sung {#what-omnitron-adds}

`@omnitron-dev/omnitron` là **một nền tảng cấp cao hơn tùy chọn**, **sử dụng Titan ở bên trong** (bản thân nó cũng là một ứng dụng Titan) và **giám sát các ứng dụng Titan khác**.

Nền tảng này bổ sung **trên nền** những gì Titan đã cung cấp cho bạn:

| Khả năng | Chức năng thực tế |
| -------- | ----------------- |
| **Giám sát (Supervision)** | Ở chế độ resident, owner quản lý các ứng dụng và guardian giám sát backend. [Phân định vai trò](../omnitron/architecture.md#component-map) |
| **Vòng đời đa ứng dụng** | `omnitron up` khởi chạy một loạt ứng dụng Titan với thứ tự khai báo rõ ràng (`dependsOn`) |
| **Hơn 75 lệnh con CLI** | `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` cho mọi ứng dụng |
| **Web console (Omnitron Console)** | Giao diện React + Vite + Prism: dashboard, log, metric, trace, chế độ xem fleet, MCP — tại `http://localhost:9800` |
| **Hơn 20 dịch vụ RPC quản trị** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Hạ tầng khai báo (Declarative infrastructure)** | `omnitronConfig` cho từng ứng dụng khai báo Postgres/Redis/S3/custom-daemons; reconciler cấp phát qua Docker (dev) hoặc hook bare-metal (prod) |
| **Mô hình Project + Stack** | Nhiều project × nhiều môi trường (dev/staging/prod) được giám sát song song cạnh nhau |
| **Chế độ Cluster** | Đa node với bầu chọn leader Raft đơn giản hóa + sao chép trạng thái |
| **Fleet** | Danh mục các daemon từ xa + thao tác xuyên node |
| **Hot reload trong dev** | Trình theo dõi tệp tự động build lại + khởi động lại ứng dụng khi lưu |
| **Tổng hợp log theo từng ứng dụng** | Xoay vòng (rotation), lưu giữ (retention), truy vấn có cấu trúc — `omnitron logs api -f -g error -l warn` |
| **Trạng thái bền vững (Persistent state)** | Bản phát hành đã chọn và các lệnh dừng quản trị vẫn được giữ nguyên sau khi daemon khởi động lại. [Quản lý stack](../omnitron/cli.md#stack-management) |
| **Kho lưu trữ bí mật được mã hóa** | `omnitron secret set/get/list/delete` với mã hóa khi lưu trữ (at-rest encryption) |
| **Dịch vụ sao lưu** | `omnitron backup create/restore` cho các cơ sở dữ liệu được quản lý |
| **Quy trình triển khai** | [Xem trước và xác minh bản phát hành](../deployment/index.md#preview-the-change) cho một stack đã đăng ký |
| **Pipeline CI/CD** | Định nghĩa + thực thi pipeline tích hợp sẵn |
| **Tích hợp Kubernetes** | `omnitron k8s pods/deploy scale` từ cùng một CLI |
| **Danh mục node + giám sát sức khỏe** | Kiểm tra sức khỏe qua SSH, biểu đồ uptime 90 ngày |
| **Máy chủ MCP cho AI agent** | `omnitron kb mcp` cung cấp 62 công cụ có kiểu dữ liệu rõ ràng (51 công cụ daemon + 11 công cụ KB) cho agent |
| **Cơ sở tri thức (Knowledge base)** | Tìm kiếm kết hợp toàn văn (full-text) + ngữ nghĩa trên codebase |
| **API gateway** | Tùy chọn OpenResty gateway với chế độ bảo trì Lua |
| **Dịch vụ ẩn Tor** | Tùy chọn phơi bày `.onion` cho các giao diện vận hành |

Nó không phải là "Titan kèm thêm phụ kiện" — nó là một nền tảng riêng biệt *sử dụng* Titan làm lớp nền runtime của mình.

## Khi nào bạn cần Omnitron {#when-you-need-omnitron}

Hãy chọn Omnitron khi gặp **bất kỳ** trường hợp nào sau đây:

- **≥ 2 ứng dụng Titan** cần khởi động, dừng và kiểm tra cùng nhau.
- **Đa môi trường** — các stack dev / staging / prod trên cùng một máy chủ mà không cần trình điều phối container.
- **Fleet đa node** — điều phối các ứng dụng trên nhiều máy từ một giao diện vận hành duy nhất.
- **Web console** — bạn muốn có UI để vận hành, không chỉ dùng CLI.
- **Hạ tầng khai báo** — `omnitronConfig: { database: true, redis: true, s3: true }` và không cần bận tâm về việc cấp phát hạ tầng.
- **Tích hợp AI agent** — `omnitron kb mcp` để các agent điều khiển nền tảng.
- **RBAC cấp độ người vận hành** — ba vai trò (viewer / operator / admin) nằm phía trên lớp xác thực người dùng của ứng dụng.

## Khi nào bạn không cần {#when-you-dont}

Omnitron là **quá mức cần thiết** đối với:

- **Một ứng dụng Titan duy nhất** chạy trên một máy — `node dist/main.js` là đủ.
- **Đã container hóa sẵn** — nếu Docker Compose / Kubernetes / Fly đang là trình giám sát của bạn, cơ chế giám sát của Omnitron sẽ bị chồng chéo. Hãy chạy trực tiếp các ứng dụng Titan trong container.
- **Edge / serverless** — Cloudflare Workers, Deno Deploy, AWS Lambda. Omnitron daemon giả định môi trường Node + Unix sockets; không phù hợp với các runtime này.
- **Microservice đơn mục đích** — một nhóm, một dịch vụ, một lần triển khai. Chi phí phụ trợ của nền tảng không mang lại lợi ích tương xứng.
- **Dự án nhỏ hơn (≤ 2 ứng dụng, một nhóm duy nhất)** — Titan + trình quản lý tiến trình ưa thích của bạn sẽ đơn giản hơn.

## Lộ trình chuyển đổi {#migration-paths}

### Bắt đầu chỉ với Titan {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### Thêm Omnitron sau {#add-omnitron-later}

Cùng một ứng dụng Titan đó **chạy nguyên vẹn không cần sửa đổi** dưới Omnitron. Chỉ cần thêm cấu hình hệ sinh thái:

```typescript
// omnitron.config.ts (new file at repo root)
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  apps: [
    { name: 'api', bootstrap: './apps/api/dist/bootstrap.js' },
  ],
});
```

Chuyển đổi `main.ts` thành `bootstrap.ts`:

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

Mã nguồn của ứng dụng Titan — `@Service`, `@Module`, `@Public`, logic nghiệp vụ, các module — **không thay đổi**. Các endpoint Netron vẫn hoạt động y như cũ; client tiếp tục hoạt động mà không cần chỉnh sửa.

### Gỡ bỏ Omnitron sau {#drop-omnitron-later}

Dễ dàng tương tự theo chiều ngược lại: thay thế `omnitron up` bằng `node dist/main.js` (sử dụng kiểu khởi động `main.ts` ban đầu) hoặc bằng trình điều phối container của bạn. Titan vẫn tiếp tục chạy bình thường.

## So sánh chi phí {#cost-comparison}

| Khía cạnh | Chỉ dùng Titan | Titan + Omnitron |
| --------- | -------------- | ---------------- |
| Kích thước gói khi chạy | ~5–15 MB bộ nhớ thường trú mỗi ứng dụng | + daemon ~50 MB |
| Thời gian khởi động | Vài giây (tùy thuộc vào các module) | + daemon ~1–2 giây |
| Độ dốc học tập vận hành | Đọc tài liệu Titan | Đọc tài liệu Titan + Omnitron CLI |
| Bề mặt vận hành | Trình quản lý tiến trình + hosting DB/Redis | Daemon + giao diện vận hành (ops UI) |
| Hot-reload khi dev | `tsx watch` / `nodemon` | Tích hợp sẵn trong `omnitron up` |
| Tổng hợp log | stdout → trình chuyển tiếp log | Ring buffer + xoay vòng tích hợp sẵn |
| Giám sát đa ứng dụng | Trình điều phối container của bạn | Tích hợp sẵn |
| Quản lý cấu hình | Không cần `omnitron.config.ts` | `omnitron.config.ts` khai báo hệ sinh thái |

## Tài liệu đề cập gì cho từng tầng {#what-the-docs-cover-for-each}

| Mục | Tầng |
| --- | ---- |
| [Tổng quan về Titan](../titan/overview.md) | Lõi Titan |
| [Các module Titan](../titan/modules) | Các gói module chính thức — đều dùng được mà không cần Omnitron |
| [Frontend / Netron](../frontend/netron) | Phía trình duyệt; hoạt động dù backend là Titan độc lập hay được giám sát bởi Omnitron |
| [Tổng quan về Omnitron](../omnitron/overview.md) | Dành riêng cho Omnitron |
| [Omnitron CLI](../omnitron/cli.md) | Hơn 75 lệnh — chỉ liên quan nếu bạn dùng Omnitron |
| [Hướng dẫn triển khai](../deployment) | Cả hai tầng — lộ trình cài đặt cho Titan độc lập và Titan được Omnitron giám sát |
| [Hướng dẫn từng bước](../tutorial) | Xây dựng với Titan; bước cuối thêm Docker (không dùng Omnitron) |

## Số liệu thực tế {#real-numbers}

Một dự án nhỏ (một ứng dụng Titan, một Postgres đơn lẻ, hai route HTTP):

| Thiết lập | RAM | Thời gian khởi động | Số dòng cấu hình |
| --------- | --- | ------------------- | ---------------- |
| Chỉ dùng Titan, `node dist/main.js` | ~80 MB | 1.5 giây | ~15 dòng (`main.ts`) |
| Titan + Omnitron daemon | ~130 MB (80 + 50 daemon) | 2.5 giây | + 20 dòng (`omnitron.config.ts` + `bootstrap.ts`) |

Với 1 ứng dụng: tỷ lệ này không tối ưu. Với 5 ứng dụng: vẫn dùng chung một daemon đó, tổng cộng ~150 MB so với 5 × 80 = 400 MB nếu phần giám sát của từng ứng dụng bị nhân bản riêng lẻ.

## Tóm tắt {#tldr}

**Titan là framework. Có thể bạn sẽ cần nó.**

**Omnitron là nền tảng. Có thể bạn chưa cần đến nó — cho tới khi thực sự cần.**

| Bạn đang có… | Hãy dùng |
| ------------ | -------- |
| Một ứng dụng Titan | Chỉ dùng Titan + trình quản lý tiến trình của bạn |
| 2–5 ứng dụng Titan trong một repo | Titan + (PM2 hoặc Docker Compose hoặc Omnitron) |
| Đa môi trường / đa node | Omnitron |
| Cần ops UI + CLI + MCP cho agent | Omnitron |
| Edge / serverless | Chỉ dùng Titan (Omnitron không phù hợp) |
| Quy mô lớn nhất có thể | Titan + Kubernetes (Omnitron là tùy chọn bên trong k8s) |

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md) — cách Titan kết hợp các thành phần
- [Nguyên tắc](./principles.md) — các quy tắc đằng sau cả hai tầng
- [So sánh](../comparison.md) — toàn bộ stack so với các giải pháp thay thế như thế nào
- [Tổng quan về Omnitron](../omnitron/overview.md) — nếu bạn đã quyết định muốn dùng Omnitron
- [Triển khai](../deployment) — cách phát hành theo cả hai cách
