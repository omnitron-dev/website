---
sidebar_position: 1
id: "vi/community/contributing"
slug: "/vi/docs/community/contributing"
title: "Đóng góp"
description: "Thiết lập kho mã nguồn hoặc kho tài liệu và xác minh một thay đổi tập trung."
locale: "vi"
canonicalId: "community/contributing"
canonicalSha256: "4caf7885fb7e61fe"
---

# Đóng góp {#contributing}

Omnitron duy trì hai kho lưu trữ công khai:

| Kho lưu trữ | Nội dung |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Runtime, các gói, supervisor, CLI và web console |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Trang tài liệu này |

Mỗi kho lưu trữ có manifest gói và lockfile riêng. Hãy chọn vị trí lưu trữ cho chúng
một cách độc lập. Các bước kiểm tra nguồn tài liệu nhận đường dẫn đến một bản checkout
Omni được lấy riêng làm tham số tường minh; trang web không tự động tìm kiếm từ
thư mục cha. Hãy thay thế các đường dẫn tuyệt đối mẫu bên dưới bằng đường dẫn của bạn.

## Làm việc trên runtime {#work-on-the-runtime}

Sử dụng các [yêu cầu về runtime](../getting-started/installation.md#prerequisites) cho các gói bạn build và phiên bản pnpm được khai báo trong `package.json` của workspace.
Docker là cần thiết cho các bài kiểm thử sử dụng dịch vụ bên ngoài. [Kiểm tra quyền truy cập gói](../getting-started/package-registry.md#access) trước khi cài đặt. Dự án định tuyến các gói nền tảng và các gói phụ thuộc bên thứ ba thông qua registry của Omnitron. Các thao tác cài đặt thông thường không cần tài khoản.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Chạy các bước kiểm tra gói liên quan trước khi chạy kiểm tra trên toàn workspace:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Lệnh `pnpm -F @omnitron-dev/omnitron typecheck` của Omnitron kiểm tra phần triển khai Node.js
và mọi bài kiểm thử máy chủ. `typecheck:tests` chỉ chạy riêng bước kiểm tra sau.
Các fixture máy chủ giữ nguyên thiết lập nghiêm ngặt của backend, cùng với cơ chế
phân giải module mà Vitest sử dụng. `pnpm -F @omnitron/console typecheck` kiểm tra
phần triển khai trình duyệt và toàn bộ bài kiểm thử Console theo cùng các hợp đồng Prism và
trình duyệt. Các lệnh này chạy trong job typecheck trên CI của workspace.
Một bài kiểm thử thực thi thành công cũng phải đáp ứng các kiểu công khai hiện tại của nó;
không được che giấu các trường fixture lỗi thời hoặc bằng chứng bị thiếu đằng sau các ép kiểu.

Truyền trực tiếp các đường dẫn kiểm thử vào script của pnpm, ví dụ:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

Lệnh `pnpm test` ở thư mục gốc chạy bộ kiểm thử của workspace. `pnpm test:ci` khởi động một
dự án Compose chuyên dụng, chạy bộ kiểm thử đó và dọn dẹp tài nguyên kiểm thử khi thành công hoặc
thất bại. CI chạy toàn bộ bộ kiểm thử cùng với các cổng kiểm soát phát hành và bảo mật
tập trung; việc vượt qua một cổng tập trung không thay thế cho lượt chạy đầy đủ. Để chạy
kiểm thử cục bộ lặp lại nhiều lần, hãy dùng `pnpm test:up` và `pnpm test:down`. Các bộ kiểm thử dùng Redis
cũng sử dụng hạ tầng kiểm thử thực tế trên CI. `USE_MOCK_REDIS=true` là một chế độ
chỉ dành cho unit test được bật tường minh; khi Redis không khả dụng, hệ thống sẽ không âm thầm chọn chế độ này. Đọc
[Kiểm thử](../testing/index.md) để nắm rõ sự khác biệt giữa unit test,
integration test và cross-runtime test.

## Cập nhật đồng bộ các gói phụ thuộc {#update-dependencies-together}

Cập nhật các manifest và lockfile trong một bản checkout tách biệt, sau đó build và kiểm thử
trước khi thay đổi một bản triển khai đang chạy. Sử dụng đúng phiên bản trình quản lý gói được ghim trong
`package.json`; phiên bản pnpm cũ hơn không thể đọc được mọi lockfile do pnpm 12 tạo ra.
Workspace lưu giữ các quy tắc phân giải, bản vá và quyền chạy lifecycle-script tường minh
trong `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Xem xét kỹ các lần nâng cấp phiên bản chính và dải phiên bản peer. Một quy tắc ghi đè bảo mật bắc cầu
vượt qua phiên bản chính cần được kiểm tra tính tương thích đối với API thực tế đang sử dụng;
chỉ thay đổi cách phân giải của nó thôi không chứng minh được tính tương thích. Giữ nguyên các bước
kiểm tra chuỗi cung ứng của trình quản lý gói và rà soát các ngoại lệ theo từng phiên bản. Chạy kiểm tra cho
các luồng runtime, trình duyệt và CLI bị ảnh hưởng.

Workspace sử dụng bố cục pnpm hoisted được khai báo trong `pnpm-workspace.yaml`.
Bố cục này bật các gói nén `bundledDependencies` tiêu chuẩn cho chuỗi công cụ trích xuất KB:
`ts-morph` và cây phụ thuộc của nó được đóng gói từ lockfile đã được kiểm thử. Điều này giúp giữ
phần triển khai glob đã sửa lỗi trong gói được phát hành. Các bên tiêu thụ tự chọn
bố cục cài đặt của riêng họ và không cần các quy tắc ghi đè của workspace Omnitron. Cài đặt lại
bằng `pnpm install --frozen-lockfile` khi thay đổi bố cục workspace; cấu hình trình quản lý gói
cục bộ không được phép ghi đè bố cục đã theo dõi trong Git.

Workspace cài đặt trình biên dịch gốc TypeScript 7 dưới tên `@typescript/native`
và Compiler API tương thích hiện tại dưới tên `typescript` thông qua
bí danh npm `@typescript/typescript6`. `tsc` sử dụng trình biên dịch gốc; ESLint và
các công cụ dựa trên API sử dụng gói tương thích. Cả hai đều là công cụ phát triển,
không phải yêu cầu runtime cho các ứng dụng.

`pnpm check:packages` đóng gói mọi workspace công khai và xác minh rằng tất cả
các export, kiểu và entry point lệnh đã khai báo đều tồn tại trong gói nén. CI chạy lệnh này sau khi
build. Thêm `--install-consumer /absolute/new/directory` để kiểm thử các gói nén
trong ba môi trường cài đặt độc lập. CLI runtime và Lumen đều sử dụng lệnh
`npm install` thông thường. Bộ SDK đầy đủ cài đặt từ một lockfile mới với `npm ci`.
Mỗi môi trường cài đặt xác minh các gói nén và kiểm toán (audit) các gói phụ thuộc production của nó.
Quá trình chuẩn bị phát hành yêu cầu bước kiểm toán đó và các bước kiểm tra runtime công khai, bao gồm
trích xuất TypeScript và thao tác ghi/đọc nhật ký SQLite. Việc kiểm toán không khả dụng hoặc
phát hiện lỗ hổng sẽ làm quá trình chuẩn bị thất bại; kết quả kiểm toán sạch của workspace không thể thay thế
cho bước kiểm tra ở phía người dùng cuối này.

Khi một thư viện nhúng một gói phụ thuộc phát triển, hãy liệt kê tên chính xác của nó trong
`package.json#tsup.noExternal` và sử dụng danh sách đó trong bản build tsup. Bước kiểm tra mã nguồn
chấp nhận đầu vào build đó; bước kiểm tra gói nén sẽ từ chối một lệnh import JavaScript hoặc
khai báo kiểu vẫn đòi hỏi gói đó phải có trên máy của bên tiêu thụ.

Netron React cung cấp cả khai báo ESM và CommonJS. Gói kiểm thử
sử dụng hỗ trợ `require(esm)` gốc của Node.js 22.12+ cho các điều kiện entry CommonJS
của nó. Xác thực các ứng dụng tiêu thụ dựa trên cùng các artifact gói và đảm bảo Titan
được phân giải về một thực thể duy nhất trên mỗi ứng dụng. Giữ lại lockfile, artifact
và ảnh chụp trạng thái trước đó để phục vụ rollback. Một thử nghiệm bất biến có ghim
một runtime cũ hơn cần một bản đăng ký riêng cho môi trường đã nâng cấp;
việc thay thế các mã băm đã ghi nhận sẽ làm thay đổi thử nghiệm thay vì tái lập nó.

Workspace Omnitron ghim Xec trong manifest gốc của nó. Các manifest gói và lockfile đã commit
xác định từng gói phụ thuộc và tính toàn vẹn của nó. Cấu hình workspace khai báo các bản ghi đè và bản vá. Kiểm tra bản phát hành đã gắn thẻ khi tái lập các bản build cũ hơn, bao gồm mọi gói nén được ghi nhận dưới `vendor/`. Chạy các bước kiểm tra gói phụ thuộc và phía người tiêu dùng
khi cập nhật các đầu vào này; không thêm một kênh vận chuyển SSH thứ hai vào Omnitron.

Từ Omnitron 0.4.13, quá trình khôi phục bản sao lưu yêu cầu hợp đồng quyền sở hữu thực thi
(execution-ownership) của Xec Core 0.13.2. Quá trình chuẩn bị phát hành kiểm tra cả
gói phụ thuộc ứng dụng đã khai báo lẫn gói đã cài đặt trước khi thay đổi phiên bản hoặc
bắt đầu build. Các bản build tách biệt cục bộ lặp lại kiểm tra đó sau khi cài đặt đóng băng (frozen install).
Khi cập nhật hợp đồng đó, hãy phát hành gói Xec bắt buộc và cập nhật
lockfile trước khi chuẩn bị; một hợp đồng bị thiếu sẽ báo lỗi tường minh. Các gói nén đã niêm phong hiện có vẫn có thể được kiểm tra hoặc phát hành
mà không cần build lại. Trình điều khiển kho lưu trữ vẫn là CLI đã phát hành được ghim;
một tệp nhị phân Xec được build cục bộ không thể thay thế cho một hợp đồng runtime đã phát hành bắt buộc.

Một bên tiêu thụ phát triển dựa trên mã nguồn Omnitron có thể sử dụng các gói phụ thuộc `link:` tương đối
trỏ vào một bản checkout duy nhất. Giữ cho manifest và các bản ghi đè workspace của nó đồng nhất
với nhau. Trình tạo bản phát hành tái lập bố cục đó bằng các bản clone Git sạch và
kiểm tra rằng mọi liên kết framework đều phân giải vào bản clone đã chọn. Các lockfile của pnpm 12
chứa các tài liệu YAML tách biệt cho các gói công cụ và gói ứng dụng;
công cụ phát hành đọc đồ thị importer của ứng dụng xuyên suốt các tài liệu đó.

## Làm việc với tài liệu {#work-on-the-documentation}

Clone kho website vào một thư mục bạn chọn. Không cần có bản checkout Omni
để cài đặt, xem trước hoặc build trang web bằng trình kết xuất đã phát hành của nó:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

Máy chủ phát triển sẽ in ra URL cục bộ của nó. Chạy các bước kiểm tra sau từ
thư mục gốc của kho website trước khi gửi thay đổi:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

Bản build production sẽ từ chối các liên kết trang và anchor bị hỏng. Kiểm thử tính năng tìm kiếm
trên bản build production bằng `pnpm serve`; chỉ mục tìm kiếm cục bộ được
tạo trong quá trình build.

Các bước kiểm tra danh mục mã nguồn còn cần bản sửa đổi (revision) nguồn Omni được ghi trong
`src/data/api-index.json`. Đối với một thay đổi chỉ sửa văn bản thuần túy, các lệnh sau đây tạo
một bản checkout mã nguồn tách biệt tại bản sửa đổi đó. Chạy chúng từ thư mục gốc của website và
chọn một đích chưa được sử dụng cho `OMNI_SOURCE_DIR`; thư mục này không cần chung thư mục cha
với website:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Các bước kiểm tra danh mục này không yêu cầu cài đặt hoặc build runtime Omni.
Đối với một bản checkout mã nguồn có sẵn, đặt `OMNI_SOURCE_DIR` thành đường dẫn tuyệt đối của nó và
xác minh commit của nó bằng `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` trước khi chạy
`pnpm check:source "$OMNI_SOURCE_DIR"` từ thư mục gốc của website.

Các bước kiểm tra này đối chiếu các danh mục, lệnh CLI, subpath của gói, giá trị mặc định,
tên dịch vụ và độ phủ danh mục với mã nguồn. Chúng cũng xác minh chỉ mục
API đã tạo khớp với đúng commit của bản checkout đó. Chúng không đảm bảo mọi
ví dụ trong tài liệu đều chạy được; hãy tự thực thi các ví dụ mà bạn thay đổi.

Khi viết tài liệu cho các API công khai mới hơn, đặt `OMNI_SOURCE_DIR` thành bản checkout nền tảng
sạch, đã commit chứa các thay đổi đó. Từ thư mục gốc của website, chạy
`pnpm docs:api "$OMNI_SOURCE_DIR"` và rà soát chỉ mục đã tạo cùng với các thay đổi
hướng dẫn. Push đúng commit Omni đó trước khi push website: CI sẽ checkout
commit đó trước khi xác minh tài liệu,
và các liên kết khai báo đều trỏ đến nó. Một bản sửa đổi mã nguồn chưa được publish sẽ thất bại khi
checkout với lỗi `upload-pack: not our ref`; hãy push mã nguồn đã rà soát và chạy lại
kiểm tra mà không thay đổi mã ghim. Trình kết xuất trang web và các ví dụ trực tiếp vẫn
sử dụng các phiên bản Lumen và Prism đã phát hành trong lockfile của website.

## Viết một trang tài liệu hữu ích {#write-a-useful-page}

Nêu rõ kết quả đạt được và các điều kiện tiên quyết trước tiên. Sử dụng tên tệp đầy đủ cho
các ví dụ có thể chạy được và gắn nhãn rõ đoạn trích là đoạn trích (excerpt). Giải thích các giá trị mặc định
của cấu hình, lỗi, hành vi vòng đời và bước vận hành tiếp theo tại những nơi
chúng ảnh hưởng đến người đọc.

- Sử dụng kiểu viết hoa chữ cái đầu câu (sentence case), ghi rõ ngôn ngữ cho khối mã và dùng liên kết tương đối.
- Giữ các tham chiếu bên thứ ba gắn liền với các gói phụ thuộc hoặc tích hợp thực tế.
- Dùng tên ví dụ trung tính và các tên miền ví dụ dành riêng.
- Liên kết đến các đường dẫn mã nguồn công khai mà một bản checkout mới có thể phân giải được.
- Đánh dấu các đề xuất là **Design RFC** và phân biệt rõ chúng với các API đã phát hành.
- Thêm trang vào `src/data/sidebars.json` để người đọc có thể tìm thấy.

## Thay đổi mã nguồn {#change-the-code}

Tuân theo các quy ước hiện có của gói và hướng dẫn của kho lưu trữ. Trong quá trình
tái cấu trúc, hãy xóa các phần triển khai đã bị thay thế, bí danh và các bên gọi chúng trong
cùng một thay đổi. Cập nhật đồng thời các export công khai, bài kiểm thử và tài liệu, đồng thời
ghi lại hướng dẫn di chuyển (migration) khi hợp đồng công khai thay đổi. Đối với bản sửa lỗi, hãy thêm một
bài kiểm thử hồi quy (regression test) thực thi hành vi đã từng thất bại.

Giữ các lệnh import chỉ dành cho kiểu (type-only) tường minh và sử dụng phần mở rộng `.js` cho các lệnh import
ESM tương đối. Sử dụng cấu hình lint và định dạng của kho lưu trữ.

## Gửi thay đổi {#submit-a-change}

Mở một pull request tập trung vào một vấn đề trong kho lưu trữ bạn đã thay đổi. Mô tả
vấn đề, hành vi kết quả và các bước kiểm tra bạn đã thực sự chạy. Liên kết một
PR tài liệu liên quan khi mã nguồn và tài liệu hướng dẫn cần thay đổi cùng nhau.

Sử dụng tiêu đề commit theo quy ước (conventional commit) có tính mô tả, chẳng hạn như
`fix(titan-cache): invalidate tagged entries` hoặc
`docs(netron): explain HTTP startup`.

## Quy trình phát hành {#release-process}

Kho lưu trữ sử dụng Xec làm công cụ chạy script. Hãy chạy các recipe đã commit thông qua CLI được ghim phiên bản cài đặt bởi `pnpm install --frozen-lockfile`; `pnpm release` là cùng một điểm vào với `pnpm exec xec release`. Không cần thiết lập trình xuất bản tạm thời hay cấu hình shell cá nhân.

Phần triển khai nằm trong `.xec/commands/`: `release`, `release-build`, `check-packages`, `reproduce` và `update`. Các lệnh này đăng ký tùy chọn, đối số và các lệnh con cập nhật trực tiếp với Xec; không có trình phân tích đối số thứ hai hay script phát hành thay thế nào khác. Hãy dùng `pnpm exec xec release --help`, `pnpm exec xec update --help` hoặc `--help` của một lệnh con cụ thể. Các tùy chọn không xác định, đối số thừa và thao tác phát hành xung đột sẽ thất bại trước khi hành động được thực thi.

Từ nhánh `main` sạch, hãy chọn một `VERSION` ổn định chưa sử dụng và ghi lại các thay đổi dưới mục `## [Unreleased]` trong `CHANGELOG.md`. Kiểm tra danh mục gói và kế hoạch phát hành.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

Lượt chạy thử kiểm tra tính khả dụng của tag từ xa và gói mà không giữ chỗ phiên bản. Để thực hiện phát hành hoàn chỉnh, người xuất bản được chỉ định chạy lệnh tiếp theo trên máy chủ vận hành. **Lệnh này sẽ đẩy mã nguồn cùng một tag, xuất bản các gói và tạo bản phát hành trên GitHub.** Lệnh này không đụng đến các dịch vụ đang chạy.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` yêu cầu chuẩn bị bản dựng Linux trên GitHub và chờ các tác vụ CI nguồn bắt buộc trên đúng commit đó. Xec xác minh lô đã niêm phong và tag trước khi trình xuất bản cục bộ có thể tải lên. Biên nhận `complete: true` cuối cùng được tạo sau các bước kiểm tra tệp lưu trữ, phiên bản, bản sửa đổi Git và ghi chú phát hành. `--published` đối chiếu siêu dữ liệu trên registry công khai với tag GitHub và danh mục gói một cách độc lập với các tệp lưu trữ cục bộ.

### Chuẩn bị cục bộ {#prepare-a-release-locally}

Để chuẩn bị riêng tại cục bộ và xuất bản sau đó, hãy bắt đầu từ chính xác commit nguồn.

```sh
pnpm exec xec release <version> --prepare
```

Lệnh này commit các phiên bản công khai đã đồng bộ, dựng và kiểm tra các tệp lưu trữ gói trong một bản xuất mã nguồn cô lập, đồng thời tạo một annotated tag cục bộ sau khi bước kiểm thử phía người tiêu dùng đạt yêu cầu. Quá trình xuất bản sẽ sử dụng chính các tệp lưu trữ đã được chấp nhận đó. Việc đối chiếu bản dựng độc lập, CI và chuyển đổi/hoàn tác native thuộc về quy trình thẩm định runtime riêng bên dưới; việc xuất bản lên npm không yêu cầu bước thẩm định đó hoặc kích hoạt một bản cài đặt nào.

Phía producer dựng và đóng băng runtime của mình một lần. Xec đóng gói từng gói công khai một lần, bổ sung thông tin xuất xứ nguồn chính xác, xác thực và giữ lại lô bất biến thu được trước bước kiểm thử phía người tiêu dùng. Các bước kiểm tra phía người tiêu dùng đọc chính xác những byte của tệp lưu trữ đó; chúng không bao giờ đóng gói lại bản thay thế. Giao kèo này yêu cầu Xec Ops đã được xuất bản. Đối với Omnitron 0.4.43, workspace và CLI ghim các gói Xec tương thích trong dải `^0.13.10`. Hãy giữ nguyên lockfile đã commit.

Nếu bước chấp nhận thất bại, hãy chạy lại `--prepare` từ cùng một commit sạch và các đầu vào y hệt. Xec xác minh `producer.json` và mọi tệp lưu trữ, sau đó chạy bước chấp nhận trong một ảnh chụp mới chỉ chứa mã nguồn. Nó cài đặt các công cụ xác minh nhưng không dựng lại producer. Tệp `release.json` cuối cùng chỉ được ghi sau khi bước chấp nhận và dọn dẹp thành công. Đầu vào bị thay đổi hoặc tệp lưu trữ bị hỏng sẽ bị từ chối rõ ràng, chứ không phải là một lần trượt cache âm thầm kích hoạt bản dựng khác.

Thẩm định runtime xác minh bản dựng đầu tiên đã được chấp nhận và thực hiện thêm một bản dựng nữa từ một bản checkout mới và cài đặt đóng băng. Do đó, quá trình chuẩn bị và thẩm định runtime sử dụng tổng cộng hai bản dựng sạch độc lập. Cả hai đều dùng cùng commit, phiên bản Node, nền tảng, kiến trúc, phiên bản pnpm được ghim và chính sách dựng, với việc đọc build-cache bị tắt. Môi trường được thay thế tường minh thay vì ghi đè chồng lớp: các thiết lập hệ thống/công cụ/cache bắt buộc và đầu vào Vite công khai được chọn lọc; quyền hạn daemon và thông tin xác thực Turbo xung quanh bị loại trừ. Các biên nhận gắn kết digest của môi trường và cấu hình, lockfile đã đóng băng và tập bao đóng driver Xec đã cài đặt mà không ghi lại giá trị thông tin xác thực. `NODE_OPTIONS` có thể đặt giới hạn tài nguyên và chẩn đoán, nhưng không được chèn bộ nạp ngoài vào producer. Cả hai producer đều chạy các bản dựng phụ thuộc đang chờ theo chính sách pnpm đã commit mà không khôi phục các cache tác dụng phụ native. Runtime đã niêm phong, Console và các tệp lưu trữ gói đã chuẩn hóa phải khớp nhau. Bằng chứng chuẩn bị bị thiếu, thay đổi hoặc không tương thích sẽ làm dừng quá trình thẩm định. Các tác vụ CI và native vẫn tự thực hiện các bản dựng riêng theo từng đích. Cổng kiểm tra độc lập `pnpm check:reproducibility` sẽ thực hiện hai bản dựng mới nếu không có phần chuẩn bị nào được cung cấp.

Trong mỗi bản dựng workspace, `pnpm build` yêu cầu `build` và `build:titan` trong cùng một đồ thị Turbo, nhờ đó các điều kiện tiên quyết dùng chung chỉ chạy một lần trong khi thứ tự đã khai báo vẫn được thực thi nghiêm ngặt. Tác vụ kiểm thử toàn bộ workspace hoàn tất bản dựng đó trước khi chạy `pnpm test:ci --only` với `TURBO_FORCE=true`: mọi bài kiểm thử gói thông thường đều chạy mà không khôi phục kết quả từ cache, và các điều kiện tiên quyết cho bản dựng của chúng đã có sẵn. Lệnh dành cho lập trình viên thông thường `pnpm test:ci` vẫn tự dựng các điều kiện tiên quyết. Những thay đổi này giúp loại bỏ công việc trùng lặp; tổng thời gian phát hành phụ thuộc vào các lượt chạy cục bộ và từ xa đã hoàn tất.

Tác vụ kiểm tra khả năng tái tạo trên CI cài đặt chính workspace đóng băng này trước khi chạy `pnpm check:reproducibility`, lệnh này sẽ gọi công cụ Xec đã ghim. Một runner mới không phụ thuộc vào Xec cài đặt toàn cục hay đầu ra bản dựng của tác vụ khác.

Chạy thẩm định runtime cho quá trình chuyển đổi của một bản cài đặt được quản lý:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` chỉ đẩy chính xác nhánh nguồn cho CI; hãy bỏ qua cờ này khi việc xuất bản Git được xử lý riêng. Đối chiếu bản dựng độc lập, CI và chuyển đổi/hoàn tác native chạy đồng thời. `.xec/release-policy.mjs` chọn trình thực thi CI và các phiên bản Node chính xác. Kho lưu trữ này dùng GitHub Actions; việc triển khai ứng dụng không bắt buộc dùng GitHub.

Quá trình thẩm định gắn kết mọi kết quả với commit ứng viên, backend trước đó, chính sách và phiên bản Node dùng để dựng. Nó yêu cầu tất cả các tác vụ CI đã cấu hình cùng quá trình chuyển đổi và hoàn tác native trên mọi phiên bản Node đã cấu hình. Các bước kiểm tra này là điều kiện phê duyệt cho các bản cập nhật runtime; chỉ riêng bước chấp nhận npm là không đủ để đáp ứng chúng. Phản hồi kích hoạt workflow bị thất lạc sẽ được đối soát thông qua ý định đã lưu; việc chạy lại lệnh sẽ không gửi trùng lặp yêu cầu kích hoạt. Một lượt chạy native thất bại vẫn giữ nguyên trạng thái thất bại. Hãy kiểm tra nó trước khi thử lại tường minh lượt chạy GitHub; Xec sẽ ghi nhận lần thử mới khi quá trình thẩm định được tiếp tục.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Bằng chứng chuẩn bị được lưu giữ tại `.release-artifacts/qualification/<commit>/preparation/`: tệp `BUILD.json` của runtime ghi nhận quá trình tạo sản phẩm, trong khi `PREPARATION.json`, `sdk/` và `sdk-inventory.json` chỉ được hoàn tất sau khi Xec đã niêm phong lô được chấp nhận. Chỉ riêng `BUILD.json` không phải là bằng chứng chấp nhận phía người tiêu dùng hay thẩm quyền xuất bản. Thư mục thẩm định lưu giữ `qualification.json` kèm bằng chứng của từng giai đoạn, cộng với `QUALIFICATION.json`, runtime và các tệp lưu trữ SDK của bản dựng độc lập đã được chấp nhận. Khi tiếp tục lại, các giai đoạn đã hoàn thành sẽ được xác minh lại và tái sử dụng. Một thư mục dựng dở dang không phải là biên nhận hoàn chỉnh. Việc chạy lại `--qualify` sẽ tiếp tục quá trình thẩm định runtime này; nó không xuất bản các gói.

`pnpm exec xec release <version> --status` kiểm tra các tệp lưu trữ npm đã được chấp nhận và các biên nhận xuất bản mà không chạy bản dựng, không kích hoạt workflow và không thay đổi biên nhận. Lệnh này báo cáo mức độ sẵn sàng xuất bản, chứ không phải mức độ sẵn sàng kích hoạt runtime.

Native CI lưu giữ các runtime Linux thực tế đã được kiểm thử. Xec tải chúng về, xác minh nguồn, lượt chạy, lần thử, mã kiểm tra tệp lưu trữ và digest của runtime, rồi giải nén chúng bằng trình xác thực tệp lưu trữ của Omnitron. Để sử dụng ổ đĩa dựng bên ngoài, hãy đặt bản checkout phát hành, thư mục tạm và bộ nhớ đệm của trình quản lý gói trên ổ đĩa đó. Trên Unix, Xec yêu cầu `.release-artifacts` và thư mục phiên bản của nó phải là các thư mục thực sự thuộc sở hữu của người vận hành phát hành với quyền `0700`. Hoàn tất từ bản checkout đó với `origin` trỏ tới kho lưu trữ của dự án.

Quá trình chuẩn bị gói kiểm thử đồng thời CLI và Netron React, toàn bộ SDK công khai và riêng lẻ Lumen. Các bước kiểm tra SSR, MCP và trình duyệt của Lumen sử dụng gói đã cài đặt cùng các gói phụ thuộc tùy chọn của nó. Hãy kiểm tra `release.json`, các mã băm SHA-512 và `NOTES.md` tại `.release-artifacts/<version>/<commit>/`.

Xuất bản lô đã niêm phong:

```sh
pnpm exec xec release <version> --finish --managed-registry
```

Quá trình xuất bản xác minh danh mục tệp lưu trữ đã được chấp nhận, các biên nhận chính tắc của producer và bước chấp nhận, commit nguồn, recipe, chính sách và lockfile phụ thuộc. Việc thiếu bước chấp nhận, dọn dẹp chưa hoàn tất hoặc bằng chứng bị thay đổi sẽ ngăn cản việc xuất bản. Quá trình này không lặp lại các bản dựng, kiểm tra phía người tiêu dùng hay băm cây runtime; tiến trình xuất bản có thể sử dụng phiên bản Node hoặc môi trường khác với producer đã ghi nhận.

Chỉ trình xuất bản được quản lý mới có thể tải lên các tệp lưu trữ đã niêm phong. Workflow trên GitHub tải các gói phụ thuộc một cách ẩn danh và không thể xuất bản. Người vận hành cục bộ cần có lượt đẩy mã nguồn lên CI thành công cho chính xác bản sửa đổi đó trên `main`, ngay cả đối với một lô được chuẩn bị riêng.

### Quyền truy cập registry và khôi phục {#browser-approval-for-a-package-batch}

Hãy giữ lại commit phiên bản gốc, annotated tag và thư mục `.release-artifacts/`.
Sử dụng `pnpm exec xec release "$VERSION" --status` để xác định những gì còn lại.

| Trạng thái quan sát | Bước tiếp theo |
| --- | --- |
| `waiting-for-preparation` | Chạy lại lệnh `--ship --managed-registry` ban đầu trên cùng commit đó để định vị yêu cầu GitHub đã được ghi nhận. |
| `awaiting-acceptance` | Chạy lại `--prepare` cho quá trình chuẩn bị cục bộ. Xec sẽ tái sử dụng các bản lưu trữ đã niêm phong. |
| `prepared` | Sử dụng `--finish --managed-registry`. Xec sẽ kiểm tra toàn bộ lô trước khi đẩy tag lên. |
| `partial-publication` | Kiểm tra các biên nhận tải lên ban đầu. Sau khi giải quyết xong mọi điểm chưa chắc chắn, hãy sử dụng `--resume --managed-registry` cùng với remote tag chính xác. |
| `registry-receipts-complete` | Xác minh với `--published`. Khôi phục riêng bản phát hành GitHub nếu nó bị thiếu. |

Một lượt tải lên chưa chắc chắn có thể đã thành công từ trước. Hãy xác nhận phiên bản
đang lưu trữ với người vận hành registry trước khi tiếp tục. Giữ nguyên vẹn nhật ký (journal).
Việc tải lên lần thứ hai để kiểm tra là không an toàn.

Để khôi phục một bản phát hành GitHub bị thiếu, hãy đặt `CHECKOUT` trỏ tới thư mục gốc
của một bản checkout sạch từ tag gốc cùng với các bản lưu trữ, ghi chú và biên nhận ban đầu của nó.
Trình điều khiển hiện tại sẽ xác minh tag và các bản lưu trữ đã tải xuống, đồng thời có thể tạo
bản phát hành GitHub. Nó không thể tải gói lên hoặc thay đổi một bản phát hành đã tồn tại.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Chỉnh sửa bản nháp chưa gửi {#correct-an-unsubmitted-draft}

Nếu quá trình kiểm định phát hiện lỗi sau khi chuẩn bị cục bộ, hãy bảo toàn commit đã
chuẩn bị trong một bản checkout sạch của cùng repository đó cùng với các bản lưu trữ ban đầu.
Commit bản sửa lỗi trên `main`, sau đó chạy
`pnpm exec xec release <version> --supersede <old-checkout>` từ `main`.
Xec sẽ xác minh các artifact đã niêm phong cũ, từ chối mọi nhật ký phát hành hoặc remote
tag, và bảo toàn đối tượng được chú thích (annotated object) dưới `refs/release-attempts/` trước khi
xóa local tag cũ bằng cơ chế compare-and-swap. Thao tác này không bao giờ thay đổi phiên bản npm
hay tham chiếu từ xa. Sau đó, hãy lặp lại quá trình chuẩn bị trên commit mới. Một bản phát hành đã
được gửi đi bắt buộc phải tiếp tục với đúng chuỗi byte ban đầu của nó hoặc phải sử dụng một phiên bản mới.

### Cập nhật controller được quản lý {#managed-controller-updates}

Xec điều phối quá trình cập nhật thông qua API vòng đời hiện có của Omnitron. Daemon
chịu trách nhiệm kiểm tra vai trò, ghim runtime bất biến, khóa thao tác, theo dõi tiến trình và khôi phục (rollback).
Xec không dừng các dịch vụ qua SSH hay triển khai một trình quản lý tiến trình khác.

Từ bản checkout đã được kiểm định, hãy chuẩn bị các node từ xa đã đăng ký được chọn cho một
phiên bản phát hành đã công bố:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

Quy trình này nhập các native runtime được giữ lại, chuẩn bị sẵn (stage) các biến thể tương ứng và
trả về kế hoạch Omnitron bền vững. Nó không kích hoạt chúng. Hãy xem xét kế hoạch đó và
tác động của nó trước khi áp dụng (cung cấp `--release <version>` để khớp với
kế hoạch đã xem xét, kèm theo `--managed-registry` khi kéo từ một registry được quản lý):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Để kiểm định một phiên bản đã phát hành hoặc lấy runtime của một commit trước khi lập kế hoạch, hãy sử dụng
`pnpm exec xec update qualify <version>` hoặc `pnpm exec xec update fetch <commit>`.

Một thao tác bị chặn hoặc chưa chắc chắn sẽ giữ lại biên nhận của nó và trả về mã thoát
khác 0 kèm theo lý do của controller. Sự không tương thích về migration đòi hỏi một bước chuyển đổi
cơ sở dữ liệu riêng biệt; quy trình này không bỏ qua sự từ chối đó.

Sử dụng `--request-id <uuid>` để tái sử dụng một yêu cầu lập kế hoạch đã biết. Sau khi bị mất
phản hồi kích hoạt, hãy kiểm tra hoặc đối soát ID đó; tuyệt đối không chạy lại bước kích hoạt
một cách mù quáng. Có thể cung cấp một runtime đã được kiểm định từ một builder khác bằng
`--runtime <directory>`. `--cli <executable>` dùng để chọn CLI của fleet controller.

Đối với một lô phát triển cục bộ đã hoàn tất, hãy sử dụng lệnh local-sync gốc (hoặc
`local-auto` khi phạm vi local stack không thay đổi):

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

Quá trình chuẩn bị sẽ trả về bản xem xét về cơ chế giám sát, Console và danh sách lựa chọn chính xác
các local stack. Việc áp dụng digest có thể khởi động lại các ứng dụng đó; hãy xem xét phạm vi
và các giới hạn khôi phục trước tiên. Sau khi bị gián đoạn, hãy kiểm tra trạng thái. Nếu
ứng viên đã phục vụ đúng trạng thái được xem xét, hãy dùng
`local-sync --review <sha256> --reconcile`; lệnh này ghi nhận sự chấp nhận đầy đủ mà không
khởi động lại bất cứ thứ gì. Yêu cầu khôi phục bằng
`local-sync --review <sha256> --rollback` khi cần thiết. Một quan sát chấp nhận đã hết hạn
vẫn được coi là chưa xác nhận và tự nó không cấp quyền cho một lần khởi động lại khác. Đặt
`OMNITRON_DEV_CACHE` hoặc sử dụng `--cache-dir` để giữ lại các bản dựng đã xác minh giữa các lô.
Các thao tác kiểm tra trạng thái, đối soát và khôi phục sẽ tái sử dụng bằng chứng được giữ lại và không khởi chạy bản dựng mới.
Các lệnh cục bộ hỗ trợ bao gồm `local-stage` (chuẩn bị sẵn các artifact ứng viên mà không
áp dụng), `local-cleanup` (`--status` để kiểm tra các artifact cục bộ đang được giữ lại), và
`local-sync --reserve-console` / `--discard-console` để quản lý việc giữ chỗ container Console.

Đối với quá trình chuyển đổi chỉ dành cho backend, các lệnh riêng biệt dưới đây sẽ bảo toàn
execution owner. Xec chạy Node và CLI riêng của ứng viên đã niêm phong để các bước kiểm tra tiếp nhận
hiểu được các yêu cầu của nó; `--cli` không thể thay thế bằng một CLI cũ hơn cho các thao tác
kiểm tra/áp dụng cục bộ này:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Các lệnh này giữ nguyên execution owner. Một yêu cầu chuyển đổi owner, guardian hoặc schema
sẽ được Omnitron báo cáo và phải tuân theo kế hoạch đã xem xét riêng của nó; nó
không bao giờ được gộp âm thầm vào một bản cập nhật backend. Việc cập nhật container Console
cũng là một thao tác dịch vụ riêng biệt khi cấu hình triển khai của nó yêu cầu.

Quy trình diễn tập CI thực thi bản phát hành thông qua Xec CLI thực tế đối chiếu với một
loopback registry. Nó bao quát các tình huống phát hành một phần, hiển thị trễ, xung đột
digest và các Git ref chính xác. Các bài kiểm thử kiểm định bao quát các job thất bại và bị bỏ qua,
mất phản hồi điều phối, bản dựng được tiếp tục lại và bằng chứng không đầy đủ. Các bài kiểm thử cập nhật
xác minh rằng bước lập kế hoạch không thể kích hoạt một backend và thao tác kích hoạt chưa chắc chắn sẽ không bị lặp lại.

## Báo cáo sự cố {#report-a-problem}

Hãy cung cấp các phiên bản gói, phiên bản Node.js, hệ điều hành, hành vi
mong đợi, hành vi quan sát được và một ví dụ tái hiện tối thiểu trong một
[issue mã nguồn](https://github.com/omnitron-dev/omni/issues/new).
Báo cáo các vấn đề về tài liệu tại
[repository trang web](https://github.com/omnitron-dev/website/issues/new).
Đối với các báo cáo bảo mật, hãy tuân theo [chính sách bảo mật](./security.md).

Các đóng góp sử dụng giấy phép MIT của dự án.
