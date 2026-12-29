---
sidebar_position: 4
id: "vi/foundations/titan-vs-omnitron"
slug: "/vi/docs/foundations/titan-vs-omnitron"
title: "So sánh Titan và Omnitron"
description: "Titan chạy độc lập. Omnitron là nền tảng cấp cao tùy chọn được xây dựng phía trên."
locale: "vi"
canonicalId: "foundations/titan-vs-omnitron"
canonicalSha256: "0fb580061f46e289"
---

# So sánh Titan và Omnitron {#titan-vs-omnitron}

Đây là **hai tầng tách biệt**. Phần lớn dự án chỉ dùng **riêng Titan** — đây đã là một backend framework hoàn chỉnh. **Omnitron là tùy chọn** — một nền tảng cấp cao hơn dùng để giám sát, triển khai và vận hành nhiều ứng dụng Titan cùng lúc.

Trang này phân định ranh giới một cách rõ ràng để bạn biết nên cài đặt gì và có thể bỏ qua gì.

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

**Titan = runtime.** Xây dựng backend, cung cấp RPC, và chạy dịch vụ.

**Omnitron = lớp vận hành.** Giám sát nhiều backend, cung cấp giao diện UI / CLI / bề mặt tương tác cho agent.

## Dùng riêng Titan (không cần Omnitron) {#titan-alone-no-omnitron}

`@omnitron-dev/titan` là **một backend framework độc lập hoàn chỉnh**. Bạn có thể xây dựng trọn vẹn một dịch vụ production chỉ với Titan + các module bạn cần. Không có daemon, không thêm runtime phụ, không phát sinh chi phí vận hành — chỉ đơn thuần là một tiến trình Node.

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

Chạy bằng lệnh:

```bash
node dist/main.js
```

Bạn nhận được **mọi thứ cần thiết**:

| Tính năng | Nguồn cung cấp |
| --------- | -------------- |
| Decorator DI | lõi Titan |
| **Netron RPC phía server** với đầy đủ 4 transport (HTTP/WS/TCP/Unix) | lõi Titan (subpath export: `titan/netron`, `titan/netron/transport/{http,websocket,tcp,unix}`) |
| Middleware xác thực phía server (JWT, ngữ cảnh RLS, rate-limit) | lõi Titan (`titan/netron/auth`, `titan/netron/transport/http/middleware`) |
| Định tuyến đa backend phía server | lõi Titan (`titan/netron/multi-backend`) |
| Hệ thống module | lõi Titan |
| Các hook vòng đời (`onInit` / `onStart` / `onStop` / `onDestroy`) | lõi Titan |
| Tắt ứng dụng an toàn (graceful shutdown) | lõi Titan |
| Kiểm tra dữ liệu (validation) | lõi Titan + zod |
| Lỗi có kiểu dữ liệu truyền qua mạng | lõi Titan |
| Ghi log có cấu trúc | `LoggerModule` (tích hợp sẵn) |
| Cấu hình được kiểm tra theo schema | `ConfigModule` (tích hợp sẵn) |
| Xác thực JWT + JWKS | `titan-auth` |
| Cơ sở dữ liệu + RLS + migration | `titan-database` |
| Bộ nhớ đệm đa tầng | `titan-cache` |
| Cron / interval / timeout | `titan-scheduler` |
| Health probe cho k8s | `titan-health` |
| Khóa phân tán | `titan-lock` |
| Giới hạn tần suất truy cập (rate limiting) | `titan-ratelimit` |
| Worker pool / quản lý tiến trình | `titan-pm` |
| Bộ đăng ký metric, lịch sử và tùy chọn xuất dạng văn bản | `titan-metrics` |
| Các kênh thông báo và contract mở rộng | `titan-notifications` |
| Khám phá dịch vụ (service discovery) | `titan-discovery` |
| Event bus nội bộ trong tiến trình | `titan-events` |
| Redis client được quản lý | `titan-redis` |
| Lưu trữ đối tượng cục bộ & S3 | `titan-storage` |
| Trình gửi mail SMTP & SQL outbox | `titan-mailer` |
| Dịch vụ tài liệu & bộ chuyển đổi MCP | `titan-lumen` |
| Bộ chuyển tiếp telemetry dùng WAL | `titan-telemetry-relay` |
| Xác thực trình duyệt xuyên tab | `netron-browser` + `AuthenticationClient` |
| React hook cho RPC | `netron-react` |
| Hệ thống thiết kế giao diện | `prism` |

**Đây là một stack hoàn chỉnh.** Hãy chạy nó dưới bất kỳ trình quản lý tiến trình nào: PM2, systemd, Docker, Kubernetes, Fly, Railway, Render — Titan đơn giản chỉ là một tiến trình Node.

## Những gì Omnitron bổ sung {#what-omnitron-adds}

`@omnitron-dev/omnitron` là **một nền tảng cấp cao tùy chọn**, **sử dụng Titan ở tầng nội bộ** (bản thân nó cũng là một ứng dụng Titan) và **giám sát các ứng dụng Titan khác**.

Bổ sung **lên trên** những gì Titan đã cung cấp sẵn:

| Khả năng | Chức năng |
| -------- | --------- |
| **Giám sát** | Ở chế độ thường trú, tiến trình owner quản lý các ứng dụng và guardian giám sát backend. [Ranh giới vai trò](../omnitron/architecture.md#component-map) |
| **Vòng đời đa ứng dụng** | `omnitron up` khởi chạy một cụm các ứng dụng Titan theo thứ tự khai báo (`dependsOn`) |
| **Hơn 75 lệnh con CLI** | `omnitron start/stop/restart/reload/logs/metrics/inspect/exec/scale/...` cho bất kỳ ứng dụng nào |
| **Giao diện web (Omnitron Console)** | Giao diện React + Vite + Prism: dashboard, log, metric, trace, góc nhìn cụm (fleet), MCP — tại `http://localhost:9800` |
| **Hơn 20 dịch vụ RPC quản trị** | `OmnitronDaemon`, `OmnitronAuth`, `OmnitronDeploy`, `OmnitronFleet`, `OmnitronSecrets`, `OmnitronBackups`, `OmnitronPipelines`, `OmnitronKubernetes`, `OmnitronLogs`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronAlerts`, `OmnitronNodes`, ... |
| **Hạ tầng khai báo** | `omnitronConfig` trên từng ứng dụng khai báo Postgres/Redis/S3/custom-daemon; bộ đối chiếu (reconciler) cấp phát qua Docker (dev) hoặc hook bare-metal (prod) |
| **Mô hình Project + Stack** | Nhiều project × nhiều môi trường (dev/staging/prod) được giám sát song song |
| **Chế độ Cluster** | Đa node với cơ chế bầu chọn leader dựa trên lease của PostgreSQL (`leaseTtlMs` 15 s, `heartbeatInterval` 2 s) + sao chép trạng thái |
| **Fleet** | Danh mục các daemon từ xa + thao tác xuyên node |
| **Hot reload khi dev** | Trình theo dõi tệp tự động build lại + khởi động lại ứng dụng khi lưu |
| **Tổng hợp log theo từng ứng dụng** | Xoay vòng, lưu trữ có thời hạn, truy vấn có cấu trúc — `omnitron logs api -f -g error -l warn` |
| **Trạng thái bền vững** | Phiên bản release đã chọn và các lệnh dừng quản trị vẫn được giữ nguyên sau khi khởi động lại daemon. [Quản lý stack](../omnitron/cli.md#stack-management) |
| **Kho lưu trữ secret mã hóa** | `omnitron secret set/get/list/delete` với mã hóa dữ liệu tĩnh (at-rest) |
| **Dịch vụ sao lưu** | `omnitron backup create/restore` cho các cơ sở dữ liệu được quản lý |
| **Quy trình triển khai** | [Xem trước và xác minh bản release](../deployment/index.md#preview-the-change) cho một stack đã đăng ký |
| **Pipeline CI/CD** | Định nghĩa + thực thi pipeline như thành phần cốt lõi |
| **Tích hợp Kubernetes** | `omnitron k8s pods/deploy scale` ngay trên cùng một CLI |
| **Danh mục node + giám sát sức khỏe** | Kiểm tra sức khỏe qua SSH, biểu đồ uptime 90 ngày |
| **MCP server cho AI agent** | `omnitron kb mcp` cung cấp 60 công cụ định kiểu chặt chẽ (49 công cụ daemon + 11 công cụ KB) cho các agent |
| **Kho tri thức (Knowledge base)** | Tìm kiếm kết hợp toàn văn + ngữ nghĩa trên toàn bộ codebase |
| **API gateway** | Tùy chọn gateway OpenResty với chế độ bảo trì bằng Lua |
| **Dịch vụ ẩn Tor** | Tùy chọn mở qua `.onion` cho các bề mặt vận hành |

Nó không phải là "Titan gắn thêm đồ chơi" — mà là một nền tảng riêng biệt, tình cờ *dùng* Titan làm nền tảng runtime.

## Khi nào bạn cần Omnitron {#when-you-need-omnitron}

Hãy chọn Omnitron khi rơi vào **bất kỳ** trường hợp nào sau đây:

- **≥ 2 ứng dụng Titan** cần khởi động, dừng và kiểm tra cùng nhau.
- **Đa môi trường** — chạy các stack dev / staging / prod trên cùng một máy chủ mà không cần trình điều phối container.
- **Cụm đa node (multi-node fleet)** — điều phối ứng dụng trên nhiều máy từ một giao diện vận hành duy nhất.
- **Giao diện web console** — bạn muốn có UI để vận hành chứ không chỉ dùng CLI.
- **Hạ tầng khai báo** — chỉ cần khai báo `omnitronConfig: { database: true, redis: true, s3: true }` và không phải bận tâm đến việc cấp phát.
- **Tích hợp AI agent** — dùng `omnitron kb mcp` để các agent điều khiển nền tảng.
- **RBAC cấp độ vận hành** — ba vai trò (viewer / operator / admin) nằm phía trên lớp xác thực người dùng của ứng dụng.

## Khi nào bạn không cần {#when-you-dont}

Omnitron sẽ là **dư thừa** đối với:

- **Một ứng dụng Titan duy nhất** chạy trên một máy — `node dist/main.js` là đủ.
- **Đã đóng gói container sẵn** — nếu Docker Compose / Kubernetes / Fly đã làm nhiệm vụ giám sát, cơ chế giám sát của Omnitron sẽ bị chồng chéo. Hãy chạy trực tiếp các ứng dụng Titan trong container.
- **Edge / serverless** — Cloudflare Workers, Deno Deploy, AWS Lambda. Daemon của Omnitron giả định môi trường Node + Unix socket nên không phù hợp với các runtime này.
- **Microservice đơn mục đích** — một nhóm, một dịch vụ, một bản triển khai. Chi phí của lớp nền tảng không mang lại giá trị tương xứng.
- **Dự án nhỏ (≤ 2 ứng dụng, một nhóm)** — dùng Titan + trình quản lý tiến trình quen thuộc của bạn sẽ đơn giản hơn.

## Lộ trình chuyển đổi {#migration-paths}

### Bắt đầu với riêng Titan {#start-with-titan-alone}

```bash
pnpm add @omnitron-dev/titan
# ... add modules as needed
node dist/main.js
```

### Bổ sung Omnitron sau {#add-omnitron-later}

Cùng ứng dụng Titan đó **chạy nguyên vẹn không cần sửa đổi** dưới sự quản lý của Omnitron. Chỉ cần thêm cấu hình hệ sinh thái:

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

Mã nguồn của ứng dụng Titan — `@Service`, `@Module`, `@Public`, logic nghiệp vụ, các module — **không hề thay đổi**. Các endpoint Netron vẫn hoạt động y nguyên; các client tiếp tục chạy bình thường mà không cần chỉnh sửa.

### Gỡ bỏ Omnitron sau {#drop-omnitron-later}

Theo chiều ngược lại cũng dễ dàng tương tự: thay `omnitron up` bằng `node dist/main.js` (dùng kiểu khởi động `main.ts` ban đầu) hoặc bằng trình điều phối container của bạn. Titan vẫn tiếp tục chạy bình thường.

## So sánh chi phí {#cost-comparison}

| Yếu tố | Riêng Titan | Titan + Omnitron |
| ------ | ----------- | ---------------- |
| Kích thước bộ nhớ khi chạy | ~5–15 MB thường trú mỗi ứng dụng | + daemon ~50 MB |
| Thời gian khởi động | Vài giây (tùy thuộc vào các module) | + daemon ~1–2 s |
| Độ phức tạp cho người vận hành | Đọc tài liệu Titan | Đọc tài liệu Titan + Omnitron CLI |
| Bề mặt vận hành | Trình quản lý tiến trình + dịch vụ DB/Redis tự quản | Daemon + giao diện UI vận hành |
| Hot-reload khi dev | `tsx watch` / `nodemon` | Tích hợp sẵn trong `omnitron up` |
| Tổng hợp log | stdout → bộ chuyển tiếp log | Ring buffer + xoay vòng tích hợp sẵn |
| Giám sát đa ứng dụng | Trình điều phối container của bạn | Tích hợp sẵn |
| Quản lý cấu hình | Không cần `omnitron.config.ts` | `omnitron.config.ts` khai báo toàn bộ hệ sinh thái |

## Tài liệu tương ứng cho từng lớp {#what-the-docs-cover-for-each}

| Mục tài liệu | Lớp |
| ------------ | --- |
| [Tổng quan Titan](../titan/overview.md) | Lõi Titan |
| [Các module Titan](../titan/modules) | Các gói module chính thức — tất cả đều dùng được mà không cần Omnitron |
| [Frontend / Netron](../frontend/netron) | Phía trình duyệt; hoạt động bình thường dù backend chạy Titan độc lập hay được giám sát bởi Omnitron |
| [Tổng quan Omnitron](../omnitron/overview.md) | Dành riêng cho Omnitron |
| [Omnitron CLI](../omnitron/cli.md) | Hơn 75 lệnh — chỉ liên quan nếu bạn sử dụng Omnitron |
| [Hướng dẫn triển khai](../deployment) | Cả hai lớp — hướng dẫn cài đặt cho mô hình Titan độc lập và mô hình được Omnitron giám sát |
| [Hướng dẫn thực hành](../tutorial) | Xây dựng với Titan; bước cuối triển khai bằng Docker Compose và dùng `@omnitron-dev/omnitron/migration` để chạy migration độc lập (không cần daemon Omnitron) |

## Số liệu thực tế {#real-numbers}

Mốc tham khảo minh họa cho một dự án nhỏ (một ứng dụng Titan, một Postgres, hai route HTTP — hãy tự đo đạc trên workload và phần cứng thực tế của bạn trước khi ước lượng tài nguyên):

| Cấu hình | RAM ước tính | Thời gian khởi động ước tính | Số dòng cấu hình |
| -------- | ------------ | ---------------------------- | ---------------- |
| Riêng Titan, `node dist/main.js` | ~80 MB | ~1.5 s | ~15 dòng (`main.ts`) |
| Titan + Omnitron daemon | ~130 MB (ứng dụng + daemon) | ~2.5 s | + 20 dòng (`omnitron.config.ts` + `bootstrap.ts`) |

Với một ứng dụng đơn lẻ, phần chi phí phụ trội của daemon là khá rõ rệt; nhưng với nhiều ứng dụng trên cùng một máy chủ, chỉ một daemon duy nhất sẽ giám sát tất cả ứng dụng cùng lúc thay vì phải nhân bản cơ chế giám sát cho từng dịch vụ.

## Tóm tắt ngắn gọn {#tldr}

**Titan là framework. Nhiều khả năng bạn cần nó.**

**Omnitron là nền tảng. Nhiều khả năng bạn chưa cần — cho tới khi thực sự phát sinh nhu cầu.**

| Tình huống của bạn… | Nên dùng |
| ------------------- | -------- |
| Một ứng dụng Titan | Riêng Titan + trình quản lý tiến trình của bạn |
| 2–5 ứng dụng Titan trong cùng một repo | Titan + (PM2 hoặc Docker Compose hoặc Omnitron) |
| Đa môi trường / đa node | Omnitron |
| Cần giao diện UI vận hành + CLI + MCP cho agent | Omnitron |
| Edge / serverless | Riêng Titan (Omnitron không phù hợp) |
| Quy mô lớn nhất có thể | Titan + Kubernetes (Omnitron là tùy chọn bên trong k8s) |

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md) — cách Titan lắp ghép các thành phần
- [Nguyên tắc thiết kế](./principles.md) — những quy tắc đằng sau cả hai lớp
- [So sánh](../comparison.md) — so sánh toàn bộ stack với các giải pháp thay thế
- [Tổng quan Omnitron](../omnitron/overview.md) — nếu bạn đã quyết định chọn Omnitron
- [Triển khai](../deployment) — cách đóng gói và phát hành theo cả hai hướng
