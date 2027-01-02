---
id: "vi/frontend/prism/cli"
slug: "/vi/docs/frontend/prism/cli"
title: "CLI cho component"
description: "Khởi tạo, kiểm tra, sao chép và bảo trì các component Prism bằng CLI đi kèm."
locale: "vi"
canonicalId: "frontend/prism/cli"
canonicalSha256: "8ff8f914da53fd41"
---

# CLI cho component {#component-cli}

Tệp thực thi `prism` được đóng gói cùng `@omnitron-dev/prism`. Hãy dùng lệnh import từ package cho những component bạn muốn cập nhật theo thư viện. Hãy dùng CLI khi bạn muốn có một bản sao cục bộ mà ứng dụng của bạn trực tiếp sở hữu mã nguồn.

Từ một dự án đã cài đặt Prism:

```bash
pnpm exec prism init
pnpm exec prism list --components
pnpm exec prism add card
pnpm exec prism add block:auth-forms
pnpm exec prism doctor
```

Các lệnh bao gồm `init`, `add`, `remove`, `list`, `diff`, `update` và
`doctor` (`-v, --version` in ra `PRISM_VERSION`). Tên mục là các đối số
theo vị trí truyền cho `add`; `component` không phải là một lệnh con trung gian. Thêm tiền tố
`block:` trước tên các block (ví dụ `block:auth-forms`) trong `add`, `diff`, `update`,
và `remove`. `init` ghi tệp `prism.config.json`, còn `add` / `update` / `remove`
theo dõi các phiên bản đã cài đặt trong `prism.lock.json`.

## Tham chiếu lệnh {#command-reference}

| Lệnh | Mục đích | Tùy chọn hữu ích |
| --- | --- | --- |
| `init` | Khởi tạo `prism.config.json` | `-d, --defaults`, `-y, --yes`, `--cwd` |
| `list` | Kiểm tra các mục khả dụng | `-c, --components`, `-b, --blocks`, `--category`, `--json` |
| `add [items...]` | Tạo các tệp component/block cục bộ | `-a, --all`, `-p, --path`, `-i, --install`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `diff [items...]` | So sánh phiên bản trong lockfile và các tệp bị thiếu/dư thừa | `--cwd` |
| `update [items...]` | Tạo lại các mục đã cài đặt có phiên bản thay đổi | `-a, --all`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `remove <items...>` | Gỡ bỏ các mục đã cài đặt | `-f, --force`, `-y, --yes`, `--cwd` |
| `doctor` | Chẩn đoán cấu hình của dự án | `--cwd` |

Chạy `pnpm exec prism <command> --help` để xem các tùy chọn chính xác trong phiên bản được cài đặt trong lockfile của bạn.

## Làm việc với các thay đổi cục bộ {#work-with-local-changes}

Hãy commit hoặc lưu giữ các chỉnh sửa cục bộ trước khi chạy `update` hoặc
`remove`:

- **`add`** tạo các tệp component/block khởi đầu trong dự án của bạn và từ chối
  ghi đè một thư mục đã tồn tại trừ khi truyền `-o, --overwrite`. Truyền
  `-i, --install` hoặc `-y, --yes` sẽ tự động cài đặt các npm dependency
  của những mục được chọn — hãy kiểm tra diff của package và lockfile cùng
  với mã nguồn vừa được tạo.
- **`diff`** kiểm tra các phiên bản được ghi trong `prism.lock.json` cùng với các tệp bị thiếu hoặc
  dư thừa trong thư mục của từng mục (đây không phải là diff dạng patch từng dòng).
- **`update`** tạo lại các mục có phiên bản trong lockfile khác với registry của CLI.
  Nếu không có `--overwrite`, các tệp hiện có sẽ được sao chép vào
  `.prism-backup/` trước; truyền `--overwrite` sẽ bỏ qua việc tạo bản sao lưu này.
- **`remove`** xóa vô điều kiện thư mục mục tiêu của mục đó — ngay cả khi không có
  `--force` hoặc `--yes`, lệnh này **không** hỏi xác nhận hay kiểm tra chỉnh sửa cục bộ trong
  `v0.4.47`.

## Sử dụng qua mã nguồn {#programmatic-use}

`@omnitron-dev/prism/cli` export `createCli`, `cli`, từng hàm factory cho
các lệnh (`initCommand`, `addCommand`, `removeCommand`, `listCommand`,
`diffCommand`, `updateCommand`, `doctorCommand`), `PRISM_VERSION`,
`DEFAULT_CONFIG`, `PrismConfigSchema`, và các kiểu `PrismConfig`. Đây là một
entry point của Node.js. Không đưa nó vào đồ thị import của ứng dụng trình duyệt.

Đối với bản thân các API của component, hãy tham khảo
[danh mục component](./components.md), [blocks](./blocks.md) và
[layouts](./layouts.md). [Chỉ mục API](../../reference/api-index.mdx)
liệt kê các entry point được khai báo của package.
