---
sidebar_position: 3
id: "vi/foundations/monorepo"
slug: "/vi/docs/foundations/monorepo"
title: "Cấu trúc Monorepo"
description: "Xác định vị trí của supervisor, các gói công khai, tác vụ build và kiểm thử trong kho mã nguồn Omnitron."
locale: "vi"
canonicalId: "foundations/monorepo"
canonicalSha256: "465ea11dada4d0c3"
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
  - `titan-cache/` — Bộ nhớ đệm
  - `titan-database/` — Tích hợp Kysely và migration
  - `titan-discovery/` — Khám phá dịch vụ
  - `titan-events/` — Bus sự kiện
  - `titan-health/` — Chỉ báo sức khỏe
  - `titan-lock/` — Khóa phân tán
  - `titan-lumen/` — Dịch vụ tài liệu được phân quyền và soạn thảo bền vững
  - `titan-mailer/` — Gửi email
  - `titan-metrics/` — Thu thập và lưu trữ metric
  - `titan-notifications/` — Kênh thông báo
  - `titan-pm/` — Quản lý tiến trình
  - `titan-ratelimit/` — Giới hạn tần suất
  - `titan-redis/` — Tích hợp Redis
  - `titan-scheduler/` — Tác vụ định kỳ
  - `titan-storage/` — Giao ước lưu trữ và các adapter
  - `titan-telemetry-relay/` — Truyền tải dữ liệu telemetry bền vững
  - `prism/` — Các component React dùng chung và hệ thống thiết kế
  - `lumen/` — Build tài liệu, CLI và tạo trang tĩnh
  - `lumen-ast/` — Trình biên dịch tài liệu và đầu ra HTML, Markdown và Typst
  - `lumen-ui/` — Điều hướng tài liệu và các component tương tác
  - `lumen-migrate/` — Công cụ di chuyển tài liệu
  - `netron-browser/` — Trình khách RPC trên trình duyệt
  - `netron-http-core/` — Giao ước truyền tải HTTP dùng chung
  - `netron-protocol/` — Giao thức truyền tải dùng chung
  - `netron-react/` — Tích hợp RPC cho React
  - `access/` — Các thành phần kiểm soát truy cập cơ bản dùng chung
  - `common/` — Tiện ích dùng chung
  - `cuid/` — Định danh duy nhất
  - `eventemitter/` — Sự kiện đồng bộ và bất đồng bộ
  - `msgpack/` — Tuần tự hóa MessagePack
  - `testing/` — Trình hỗ trợ kiểm thử và runtime adapter
  - `kb/` — Công cụ cơ sở tri thức
- `.xec/` — Các lệnh kho mã nguồn và phát hành
- `pnpm-workspace.yaml` — Chính sách workspace và phụ thuộc
- `turbo.json` — Đồ thị tác vụ và cấu hình cache
- `package.json` — Điểm vào của kho mã nguồn
:::

## Ranh giới workspace {#workspace-boundaries}

`pnpm-workspace.yaml` khai báo ba glob cho workspace:

```yaml
packages:
  - apps/*
  - apps/omnitron/webapp
  - packages/*
```

Web console được đăng ký tường minh vì nó nằm trong cây thư mục của
ứng dụng `omnitron` nhưng lại là một workspace riêng.

## Điều phối build {#build-orchestration}

Xec điều phối quá trình kiểm định và phát hành của kho mã nguồn. Turbo cung cấp
đồ thị tác vụ gói và build cache được khai báo trong `turbo.json`. Các script
của gói vẫn khả dụng cho việc phát triển tập trung:

```bash
pnpm build       # turbo build + turbo build:titan
pnpm test        # turbo test
pnpm lint        # eslint across apps/ + packages/
```

## Tính độc lập của gói {#package-independence}

Mỗi gói trong `packages/` được phân phối độc lập. Người dùng chỉ kéo về
những gì họ cần; không có gì trong `@omnitron-dev/titan` import
`@omnitron-dev/prism` hay ngược lại.

Các mô-đun Titan tự khai báo các phần phụ thuộc và yêu cầu peer của riêng chúng. Hãy chọn
các tích hợp mà một ứng dụng cần; ví dụ, `titan-cache` không
yêu cầu `titan-database`. Xem tệp manifest của từng gói để biết giao ước chính xác.
