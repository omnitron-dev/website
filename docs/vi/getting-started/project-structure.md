---
sidebar_position: 3
id: "vi/getting-started/project-structure"
slug: "/vi/docs/getting-started/project-structure"
title: "Cấu trúc dự án"
description: "Tổ chức ứng dụng Titan, các contract dịch vụ, client và bộ kiểm thử trong workspace của dự án."
locale: "vi"
canonicalId: "getting-started/project-structure"
canonicalSha256: "67b8b9d66bdf7c27"
---

# Cấu trúc dự án {#project-structure}

Bố cục tham chiếu cho một dự án xây dựng trên Titan. Bản thân monorepo Omnitron cũng tuân theo cấu trúc này; các dự án sử dụng không bắt buộc phải là monorepo để áp dụng cùng quy ước.

## Bố cục ứng dụng đơn {#single-app-layout}

:::filetree{title="my-app/"}
- `src/`
  - `modules/`
    - `users/`
      - `users.service.ts`
      - `users.module.ts`
      - `users.types.ts`
    - `orders/`
  - `app.module.ts` — Module gốc import các module còn lại
  - `main.ts` — Khởi tạo `Application.create` + khởi chạy
- `tsconfig.json`
- `package.json`
:::

## Bố cục monorepo {#monorepo-layout}

Đối với các dự án đa dịch vụ, hãy mô phỏng theo cấu trúc monorepo của Omnitron:

:::filetree{title="my-monorepo/"}
- `apps/`
  - `api/` — Dịch vụ Titan cung cấp qua HTTP/WS
  - `worker/` — Dịch vụ Titan chỉ cung cấp qua TCP
  - `web/` — Giao diện React (Prism + netron-react)
- `packages/`
  - `shared-types/` — Các interface dịch vụ dùng chung giữa mọi ứng dụng
  - `shared-modules/` — Các module Titan có thể tái sử dụng
- `pnpm-workspace.yaml`
- `turbo.json`
:::

### `pnpm-workspace.yaml` {#pnpm-workspaceyaml}

```yaml
packages:
  - apps/*
  - packages/*
```

### Chia sẻ kiểu dữ liệu dịch vụ {#sharing-service-types}

Các interface dịch vụ nên được đặt trong một package dùng chung để cả phần triển khai phía server lẫn lời gọi `queryInterface<T>()` phía client đều thấy cùng một kiểu dữ liệu:

:::filetree{title="packages/shared-types/"}
- `src/`
  - `users.contract.ts` — `interface UsersContract { … }`
  - `orders.contract.ts`
- `package.json`
:::

Class phía server triển khai contract đó; phía client truyền nó làm tham số kiểu cho `queryInterface<UsersContract>()`.

## Cấu hình {#configuration}

`ConfigModule` của Titan đọc cấu hình từ sự kết hợp bất kỳ giữa tệp cấu hình, biến môi trường và các giá trị ghi đè đã được kiểm tra theo schema. Một dự án điển hình có cấu trúc như sau:

:::filetree{title="my-app/"}
- `config/`
  - `default.yaml` — Các giá trị mặc định áp dụng ở mọi môi trường
  - `development.yaml` — Các giá trị ghi đè cho môi trường phát triển cục bộ
  - `production.yaml` — Các giá trị ghi đè cho môi trường production
- `src/`
  - `app.module.ts` — Module gốc và phần đăng ký cấu hình
:::

Xem [ConfigModule](../titan/modules/config.mdx) để biết thêm về nguồn cấu hình, kiểm tra hợp lệ và thứ tự ưu tiên.

## Quy ước {#conventions}

- **Mỗi module tương ứng một bounded context.** Nhóm các service, repository và schema theo miền nghiệp vụ (domain), không nhóm theo tầng (layer).
- **Đặt contract trong package dùng chung.** Giữ cho các tệp `*.contract.ts` không chứa câu lệnh import runtime để bundle phía trình duyệt không kéo theo mã nguồn phía server.
- **Mỗi ứng dụng một tệp `main.ts`.** Tệp gốc này khởi động `Application.create`; đây nên là điểm vào duy nhất thực hiện các tác vụ có side effect tại thời điểm import.
