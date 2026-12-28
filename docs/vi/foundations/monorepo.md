---
sidebar_position: 3
id: "vi/foundations/monorepo"
slug: "/vi/docs/foundations/monorepo"
title: "Cấu trúc Monorepo"
description: "Xác định vị trí của supervisor, các package công khai, tác vụ build và bộ kiểm thử trong kho mã nguồn Omnitron."
locale: "vi"
canonicalId: "foundations/monorepo"
canonicalSha256: "cc18448e529d02ce"
---

# Cấu trúc Monorepo {#monorepo-layout}

Cây mã nguồn Omnitron tại <https://github.com/omnitron-dev/omni>.

:::filetree{title="omni/"}
- `apps/`
  - `omnitron/` — Supervisor, CLI và control plane
    - `webapp/` — Console, được đăng ký như một workspace riêng
- `packages/`
  - `titan/` — Vòng đời ứng dụng, dependency injection và lõi Netron
  - `titan-auth/` — Xác thực
  - `titan-cache/` — Bộ nhớ đệm (caching)
  - `titan-database/` — Tích hợp Kysely và migration
  - `titan-discovery/` — Khám phá dịch vụ (service discovery)
  - `titan-events/` — Event bus
  - `titan-health/` — Chỉ báo trạng thái sức khỏe (health indicators)
  - `titan-lock/` — Khóa phân tán (distributed locks)
  - `titan-lumen/` — Dịch vụ tài liệu có phân quyền và biên soạn bền vững
  - `titan-mailer/` — Gửi email
  - `titan-metrics/` — Thu thập và lưu trữ chỉ số (metrics)
  - `titan-notifications/` — Các kênh thông báo
  - `titan-pm/` — Quản lý tiến trình
  - `titan-ratelimit/` — Giới hạn tốc độ (rate limiting)
  - `titan-redis/` — Tích hợp Redis
  - `titan-scheduler/` — Tác vụ theo lịch trình
  - `titan-storage/` — Hợp đồng lưu trữ (storage contracts) và các adapter
  - `titan-telemetry-relay/` — Truyền tải telemetry bền vững
  - `prism/` — Các thành phần React dùng chung và hệ thống thiết kế (design system)
  - `lumen/` — Build tài liệu, CLI và tạo trang tĩnh (static site generation)
  - `lumen-ast/` — Trình biên dịch tài liệu và đầu ra HTML, Markdown và Typst
  - `lumen-ui/` — Điều hướng tài liệu và các thành phần tương tác
  - `lumen-migrate/` — Công cụ di chuyển (migration) tài liệu
  - `netron-browser/` — Trình khách RPC cho trình duyệt
  - `netron-http-core/` — Hợp đồng truyền tải HTTP dùng chung
  - `netron-protocol/` — Giao thức truyền tải (wire protocol) dùng chung
  - `netron-react/` — Tích hợp RPC cho React
  - `access/` — Các thành phần kiểm soát truy cập cơ bản dùng chung
  - `common/` — Các tiện ích dùng chung
  - `cuid/` — Mã định danh duy nhất
  - `eventemitter/` — Sự kiện đồng bộ và bất đồng bộ
  - `msgpack/` — Tuần tự hóa (serialization) MessagePack
  - `testing/` — Trình trợ giúp kiểm thử và các runtime adapter
  - `kb/` — Công cụ cơ sở tri thức (knowledge base)
- `tools/` — Công cụ nội bộ của kho mã nguồn (chẳng hạn như `tools/lint`)
- `.xec/` — Các lệnh quản lý kho mã nguồn và phát hành
- `pnpm-workspace.yaml` — Chính sách workspace và phụ thuộc
- `turbo.json` — Cấu hình đồ thị tác vụ và cache
- `package.json` — Điểm vào (entry point) của kho mã nguồn
:::

## Ranh giới workspace {#workspace-boundaries}

`pnpm-workspace.yaml` khai báo bốn glob workspace:

```yaml
packages:
  - apps/*
  - apps/omnitron/webapp
  - packages/*
  - tools/*
```

Web console được đăng ký tường minh vì nó nằm bên trong cây thư mục của ứng dụng
`omnitron` nhưng lại là một workspace độc lập.

## Điều phối build {#build-orchestration}

Xec điều phối quá trình kiểm định chất lượng và phát hành của kho mã nguồn. Turbo cung cấp
đồ thị tác vụ của các package và bộ nhớ đệm build được khai báo trong `turbo.json`. Các script ở cấp package
vẫn khả dụng cho việc phát triển tập trung:

```bash
pnpm build       # turbo build + turbo build:titan
pnpm test        # turbo test
pnpm lint        # eslint across apps/ + packages/
```

## Tính độc lập của các package {#package-independence}

Mỗi package trong `packages/` được phát hành độc lập. Bên sử dụng chỉ cần kéo vào
đúng những gì họ cần; không có gì trong `@omnitron-dev/titan` import
`@omnitron-dev/prism` và ngược lại.

Các module Titan tự khai báo các phụ thuộc và yêu cầu peer của riêng chúng. Hãy chọn
các tích hợp mà ứng dụng cần; ví dụ, `titan-cache` không
yêu cầu `titan-database`. Xem tệp manifest của từng package để biết hợp đồng chính xác của nó.
