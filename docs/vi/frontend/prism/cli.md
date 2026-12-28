---
id: "vi/frontend/prism/cli"
slug: "/vi/docs/frontend/prism/cli"
title: "CLI cho component"
description: "Khởi tạo, kiểm tra, sao chép và bảo trì các component của Prism bằng CLI đi kèm."
locale: "vi"
canonicalId: "frontend/prism/cli"
canonicalSha256: "36e3269fddadb972"
---

# CLI cho component {#component-cli}

Tệp thực thi `prism` được đóng gói sẵn cùng `@omnitron-dev/prism`. Hãy sử dụng
lệnh import từ gói cho những component bạn muốn cập nhật đồng bộ theo thư viện.
Sử dụng CLI khi bạn muốn có một bản sao cục bộ với mã nguồn thuộc quyền sở hữu
của ứng dụng.

Từ một dự án đã cài đặt Prism:

```bash
pnpm exec prism init
pnpm exec prism list --components
pnpm exec prism add card
pnpm exec prism doctor
```

Các lệnh bao gồm `init`, `add`, `remove`, `list`, `diff`, `update` và
`doctor`. Tên component là đối số truyền cho `add`; `component` không phải là
một lệnh con trung gian.

## Tham chiếu lệnh {#command-reference}

| Lệnh | Mục đích | Tùy chọn hữu ích |
| --- | --- | --- |
| `init` | Khởi tạo cấu hình dự án | `--defaults`, `--yes`, `--cwd` |
| `list` | Kiểm tra các mục khả dụng | `--components`, `--blocks`, `--category`, `--json` |
| `add [components...]` | Sao chép các mục đã chọn | `--all`, `--path`, `--install`, `--overwrite`, `-y, --yes`, `--cwd` |
| `diff [components...]` | So sánh các mục cục bộ với registry | `--cwd` |
| `update [components...]` | Cập nhật các mục đã sao chép | `--all`, `--overwrite`, `--yes`, `--cwd` |
| `remove <components...>` | Xóa các mục đã cài đặt | `--force`, `--yes`, `--cwd` |
| `doctor` | Chẩn đoán thiết lập của dự án | `--cwd` |

Chạy `pnpm exec prism <command> --help` để xem chính xác các tùy chọn trong
phiên bản đã được cài đặt theo lockfile của bạn.

## Làm việc với các thay đổi cục bộ {#work-with-local-changes}

Hãy commit hoặc lưu giữ các chỉnh sửa cục bộ trước khi cập nhật các component
đã sao chép. Kiểm tra bằng `diff` trước tiên. `--overwrite` cho phép ghi đè lên
các tệp đã được chỉnh sửa; `remove --force` cho phép gỡ bỏ ngay cả khi một mục
đã cài đặt bị thay đổi. Những cờ này là các quyết định tường minh đối với mã
nguồn của bạn.

`add --install` cũng cài đặt các gói phụ thuộc npm của mục được chọn. Hãy rà
soát phần thay đổi của tệp gói và lockfile cùng với mã nguồn được sao chép.

## Sử dụng qua lập trình {#programmatic-use}

`@omnitron-dev/prism/cli` xuất ra `createCli`, `cli`, các factory lệnh,
`PRISM_VERSION`, `DEFAULT_CONFIG` và các kiểu cấu hình. Đây là điểm vào dành
cho Node.js. Hãy giữ nó nằm ngoài đồ thị import của ứng dụng trình duyệt.

Đối với bản thân các API của component, hãy xem
[danh mục component](./components.md), [các block](./blocks.md) và
[các layout](./layouts.md). [Chỉ mục API](../../reference/api-index.mdx) liệt kê
các điểm vào gói đã được khai báo.
