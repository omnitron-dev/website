---
sidebar_position: 1
id: "vi/community/contributing"
slug: "/vi/docs/community/contributing"
title: "Đóng góp"
description: "Thiết lập kho lưu trữ mã nguồn hoặc tài liệu và xác minh một thay đổi có trọng tâm."
locale: "vi"
canonicalId: "community/contributing"
canonicalSha256: "6b0a5abdf94c539b"
---

# Đóng góp {#contributing}

Omnitron duy trì hai kho lưu trữ công khai:

| Kho lưu trữ | Nội dung |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Runtime, các package, supervisor, CLI và web console |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Trang tài liệu này |

Mỗi kho lưu trữ có package manifest và lockfile riêng. Hãy chọn vị trí lưu trữ
cho chúng một cách độc lập. Các lệnh kiểm tra nguồn tài liệu nhận đường dẫn tới
một bản checkout Omni được lấy riêng làm đối số tường minh; trang web không tự
động tìm thấy nó từ thư mục cha. Hãy thay thế các đường dẫn tuyệt đối mẫu bên
dưới bằng đường dẫn của bạn.

## Làm việc với runtime {#work-on-the-runtime}

Sử dụng [yêu cầu runtime](../getting-started/installation.md#prerequisites) cho các package bạn build và phiên bản pnpm được khai báo trong `package.json` của workspace.
Docker là bắt buộc đối với các bài kiểm thử sử dụng dịch vụ bên ngoài. Hãy [kiểm tra quyền truy cập package](../getting-started/package-registry.md#access) trước khi cài đặt. Dự án định tuyến các package nền tảng và phụ thuộc bên thứ ba thông qua registry của Omnitron. Các lần cài đặt thông thường không cần tài khoản.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Chạy các kiểm tra liên quan đến từng package trước khi chạy kiểm tra trên toàn workspace:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Lệnh `pnpm -F @omnitron-dev/omnitron typecheck` của Omnitron kiểm tra phần triển khai
Node.js và mọi bài kiểm thử máy chủ. `typecheck:tests` chạy riêng phần kiểm tra sau đó.
Các fixture phía máy chủ vẫn giữ cấu hình nghiêm ngặt của backend, cùng với cơ chế
phân giải module được Vitest sử dụng. `pnpm -F @omnitron/console typecheck` kiểm tra
phần triển khai trên trình duyệt và tất cả các bài kiểm thử Console dựa trên cùng các
contract của Prism và trình duyệt. Các lệnh này chạy trong job typecheck của CI trên
workspace. Một bài kiểm thử thực thi thành công cũng phải thỏa mãn các kiểu công khai
hiện tại của nó; không che giấu các trường fixture lỗi thời hoặc bằng chứng bị thiếu đằng
sau các phép ép kiểu.

Truyền trực tiếp đường dẫn kiểm thử vào các script pnpm, ví dụ:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

Lệnh `pnpm test` ở thư mục gốc chạy toàn bộ bộ kiểm thử của workspace. `pnpm test:ci`
khởi động một dự án Compose riêng biệt, chạy bộ kiểm thử đó và xóa bỏ các tài nguyên
kiểm thử dù thành công hay thất bại. CI chạy toàn bộ bộ kiểm thử bên cạnh các cổng kiểm
soát phát hành và bảo mật chuyên biệt; việc vượt qua một cổng kiểm soát chuyên biệt không
thể thay thế cho lần chạy đầy đủ. Để chạy kiểm thử cục bộ lặp đi lặp lại, hãy sử dụng
`pnpm test:up` và `pnpm test:down`. Các bộ kiểm thử dùng Redis cũng sử dụng hạ tầng
kiểm thử thực tế trên CI. `USE_MOCK_REDIS=true` là một chế độ chỉ chạy unit test một
cách tường minh; việc Redis không khả dụng sẽ không tự động chọn chế độ này một cách âm
thầm. Đọc [Kiểm thử](../testing/index.md) để nắm rõ sự khác biệt giữa unit test,
integration test và cross-runtime test.

## Cập nhật phụ thuộc cùng nhau {#update-dependencies-together}

Cập nhật các manifest và lockfile trong một bản checkout cô lập, sau đó build và kiểm thử
trước khi thay đổi một bản triển khai đang chạy. Sử dụng đúng phiên bản trình quản lý
package được ghim trong `package.json`; phiên bản pnpm cũ hơn không thể đọc được mọi
lockfile được tạo bởi pnpm 12. Workspace lưu giữ các quy tắc phân giải, bản vá và quyền
thực thi lifecycle-script tường minh trong `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Xem xét kỹ các lần nâng cấp phiên bản chính (major-version) và các dải peer dependency.
Một override bảo mật bắc cầu qua phiên bản chính cần được kiểm tra tính tương thích đối
với API thực tế đang sử dụng; chỉ thay đổi cách phân giải của nó không chứng minh được
tính tương thích. Giữ nguyên các kiểm tra chuỗi cung ứng của trình quản lý package và rà
soát các ngoại lệ theo từng phiên bản. Chạy kiểm tra cho các luồng runtime, trình duyệt
và CLI bị ảnh hưởng.

Workspace sử dụng bố cục pnpm hoisted được khai báo trong `pnpm-workspace.yaml`
(ghim pnpm `12.31.0` trong `package.json`, cùng với `workspaces` và `overrides` ở thư
mục gốc cho khả năng tương thích tùy chọn với Bun).
Nó bật các gói lưu trữ `bundledDependencies` tiêu chuẩn cho chuỗi công cụ trích xuất KB:
`ts-morph` và cây phụ thuộc của nó được đóng gói từ lockfile đã được kiểm thử. Điều này
giữ lại phần triển khai glob đã hiệu chỉnh trong package được phát hành. Người dùng tự
chọn bố cục cài đặt của riêng họ và không cần các override của workspace Omnitron. Cài
đặt lại bằng `pnpm install --frozen-lockfile` khi thay đổi bố cục workspace; cấu hình
trình quản lý package cục bộ không được ghi đè bố cục đang được theo dõi.

Workspace cài đặt trình biên dịch TypeScript 7 bản gốc dưới tên `@typescript/native` và
Compiler API tương thích hiện tại dưới tên `typescript` thông qua npm alias
`@typescript/typescript6`. `tsc` sử dụng trình biên dịch bản gốc; ESLint và các công cụ
dựa trên API sử dụng package tương thích. Cả hai đều là công cụ phát triển, không phải yêu
cầu runtime cho các ứng dụng.

`pnpm check:packages` đóng gói mọi workspace công khai và xác minh rằng tất cả các
export đã khai báo, type, source map tự chứa và điểm đầu vào lệnh đều tồn tại trong gói
lưu trữ (`pnpm exec xec check-packages --archives <inventory.json>` xác thực một bản kiểm
kê phát hành đã được đóng gói mà không cần đóng gói lại). CI chạy lệnh này sau khi build.
Thêm `--install-consumer /absolute/new/directory` để kiểm thử các gói lưu trữ trong ba
môi trường cài đặt độc lập. Runtime CLI và Lumen mỗi thành phần đều sử dụng lệnh
`npm install` thông thường. Bộ SDK đầy đủ cài đặt từ một lockfile mới bằng `npm ci`.
Mỗi môi trường cài đặt xác minh các gói lưu trữ và kiểm toán các phụ thuộc production của
nó. Quá trình chuẩn bị phát hành yêu cầu bước kiểm toán đó cùng với các kiểm tra runtime
công khai, bao gồm trích xuất TypeScript và thao tác ghi/đọc SQLite journal. Một bước
kiểm toán không khả dụng hoặc có lỗ hổng bảo mật được báo cáo sẽ làm quá trình chuẩn bị
thất bại; một lần kiểm toán sạch trên workspace không thể thay thế cho kiểm tra phía người
dùng (consumer check) này.

Khi một thư viện nhúng một development dependency, hãy liệt kê tên chính xác của nó trong
`package.json#tsup.noExternal` và sử dụng danh sách đó trong quá trình build tsup. Bước
kiểm tra mã nguồn chấp nhận đầu vào build đó; bước kiểm tra gói lưu trữ sẽ từ chối một
câu lệnh import JavaScript hoặc khai báo type vẫn còn yêu cầu package đó trên máy của
người dùng.

Netron React cung cấp cả khai báo ESM và CommonJS. Package kiểm thử sử dụng hỗ trợ
`require(esm)` gốc của Node.js 22.12+ cho các điều kiện đầu vào CommonJS của nó. Xác thực
các ứng dụng tiêu thụ dựa trên cùng các artifact của package và đảm bảo Titan chỉ phân
giải thành một thực thể duy nhất trên mỗi ứng dụng. Giữ lại lockfile, các artifact và ảnh
chụp trạng thái trước đó để phục vụ rollback. Một thử nghiệm bất biến ghim một runtime
cũ hơn cần có một đăng ký riêng cho môi trường đã nâng cấp; việc thay thế các mã băm đã
ghi nhận sẽ làm thay đổi thử nghiệm thay vì tái lập lại nó.

Workspace Omnitron ghim Xec trong manifest gốc của nó. Các package manifest và lockfile
đã commit xác định từng phụ thuộc và tính toàn vẹn của nó. Cấu hình workspace khai báo
các override và bản vá. Kiểm tra bản phát hành đã được gắn thẻ (tag) khi tái lập các bản
build cũ hơn, bao gồm mọi gói lưu trữ được ghi nhận trong `vendor/`. Chạy các kiểm tra
phụ thuộc và package-consumer khi cập nhật các đầu vào này; không thêm một giao thức
truyền tải SSH thứ hai vào Omnitron.

Từ Omnitron 0.4.13, khôi phục bản sao lưu yêu cầu contract sở hữu thực thi
(execution-ownership contract) của Xec Core 0.13.2. Quá trình chuẩn bị phát hành kiểm tra
cả phụ thuộc ứng dụng đã khai báo lẫn package đã cài đặt trước khi thay đổi phiên bản
hoặc bắt đầu build. Các bản build cô lập cục bộ lặp lại bước kiểm tra đó sau khi cài đặt
đóng băng (frozen install). Khi cập nhật contract đó, hãy phát hành package Xec bắt buộc
và cập nhật lockfile trước khi chuẩn bị; việc thiếu contract sẽ báo lỗi tường minh. Các
gói lưu trữ đã niêm phong hiện có vẫn có thể được kiểm tra hoặc phát hành mà không cần
build lại. Trình điều khiển kho lưu trữ vẫn là CLI đã phát hành được ghim; một tệp nhị
phân Xec được build cục bộ không thể thay thế cho một contract runtime đã phát hành bắt
buộc.

Một ứng dụng tiêu thụ phát triển trực tiếp trên mã nguồn Omnitron có thể sử dụng các phụ
thuộc `link:` tương đối trỏ vào một bản checkout. Giữ cho các manifest và workspace
override của nó đồng nhất với nhau. Trình tạo bản phát hành tái lập bố cục đó bằng các
bản sao Git sạch và kiểm tra xem mọi liên kết framework đều phân giải vào đúng bản sao
được chọn. Lockfile của pnpm 12 chứa các tài liệu YAML riêng biệt cho các package công cụ
và ứng dụng; công cụ phát hành đọc đồ thị importer của ứng dụng xuyên suốt các tài liệu
đó.

## Làm việc với tài liệu {#work-on-the-documentation}

Clone kho lưu trữ website vào một thư mục bạn chọn. Không cần có một bản checkout Omni để
cài đặt, xem trước hoặc build trang web bằng trình kết xuất đã phát hành của nó:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

Máy chủ phát triển sẽ in ra URL cục bộ của nó. Chạy các lệnh kiểm tra sau từ thư mục gốc
của kho lưu trữ website trước khi gửi thay đổi:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

Bản build production sẽ từ chối các liên kết trang và anchor bị hỏng. Kiểm thử chức năng
tìm kiếm trên bản build production bằng `pnpm serve`; chỉ mục tìm kiếm cục bộ được tạo
trong quá trình build.

Các kiểm tra kiểm kê mã nguồn (source-inventory checks) bổ sung cần có phiên bản mã nguồn
Omni được ghi nhận trong `src/data/api-index.json`. Đối với thay đổi chỉ liên quan đến
văn bản, các lệnh sau sẽ tạo một bản checkout mã nguồn riêng ở đúng phiên bản đó. Chạy
chúng từ thư mục gốc của website và chọn một đường dẫn đích chưa sử dụng cho
`OMNI_SOURCE_DIR`; thư mục này không cần dùng chung thư mục cha với website:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Các kiểm tra kiểm kê này không yêu cầu cài đặt hay build runtime Omni. Đối với một bản
checkout mã nguồn hiện có, hãy đặt `OMNI_SOURCE_DIR` thành đường dẫn tuyệt đối của nó và
xác minh commit của nó bằng `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` trước khi chạy
`pnpm check:source "$OMNI_SOURCE_DIR"` từ thư mục gốc của website.

Các kiểm tra này đối chiếu danh mục kiểm kê, lệnh CLI, package subpath, giá trị mặc
định, tên dịch vụ và mức độ bao phủ catalog với mã nguồn. Chúng cũng xác minh chỉ mục API
được tạo so với đúng commit của bản checkout đó. Chúng không đảm bảo mọi ví dụ trong tài
liệu đều chạy được; hãy trực tiếp thực thi các ví dụ bạn thay đổi.

Khi viết tài liệu cho các API công khai mới hơn, hãy đặt `OMNI_SOURCE_DIR` tới bản
checkout nền tảng sạch đã commit chứa các thay đổi đó. Từ thư mục gốc của website, chạy
`pnpm docs:api "$OMNI_SOURCE_DIR"` và xem xét chỉ mục được tạo cùng với các thay đổi
hướng dẫn. Hãy push đúng commit Omni đó trước khi push website: CI sẽ checkout nó trước
khi xác minh tài liệu, và các liên kết khai báo đều trỏ tới nó. Một phiên bản mã nguồn
chưa được publish sẽ thất bại khi checkout với lỗi `upload-pack: not our ref`; hãy push
mã nguồn đã được rà soát và chạy lại kiểm tra mà không thay đổi mã ghim. Trình kết xuất
trang web và các ví dụ trực tiếp vẫn sử dụng các phiên bản Lumen và Prism đã phát hành
trong lockfile của website.

## Viết một trang tài liệu hữu ích {#write-a-useful-page}

Nêu kết quả đầu ra và các điều kiện tiên quyết trước tiên. Sử dụng tên tệp đầy đủ cho các
ví dụ có thể chạy được và gắn nhãn rõ các đoạn trích (excerpt). Giải thích các giá trị
mặc định cấu hình, lỗi, hành vi vòng đời và bước vận hành tiếp theo ở những nơi chúng ảnh
hưởng đến người đọc.

- Sử dụng kiểu viết hoa đầu câu (sentence case), khai báo rõ ngôn ngữ cho khối mã và dùng liên kết tương đối.
- Giữ các tham chiếu bên thứ ba liên quan đến các phụ thuộc hoặc tích hợp thực tế.
- Sử dụng tên ví dụ trung lập và các tên miền ví dụ được dành riêng.
- Liên kết tới các đường dẫn mã nguồn công khai mà một bản checkout mới có thể phân giải được.
- Đánh dấu các đề xuất là **Design RFC** và phân biệt chúng với các API đã phát hành.
- Thêm trang vào `src/data/sidebars.json` để người đọc có thể tìm thấy nó.

## Thay đổi mã nguồn {#change-the-code}

Tuân thủ các quy ước hiện có của package và hướng dẫn của kho lưu trữ. Trong quá trình
tái cấu trúc (refactoring), hãy xóa bỏ các phần triển khai đã bị thay thế, các alias và
nơi gọi chúng trong cùng một thay đổi. Cập nhật public export, bài kiểm thử và tài liệu
cùng lúc, đồng thời ghi chép hướng dẫn di chuyển (migration) khi public contract thay
đổi. Đối với việc sửa lỗi, hãy thêm một bài kiểm thử hồi quy (regression test) tái hiện
hành vi bị lỗi.

Giữ các type-only import tường minh và sử dụng phần mở rộng `.js` cho các câu lệnh ESM
import tương đối. Sử dụng cấu hình lint và định dạng của kho lưu trữ.

## Gửi thay đổi {#submit-a-change}

Mở một pull request có trọng tâm trong kho lưu trữ bạn đã thay đổi. Mô tả vấn đề, hành vi
kết quả và các kiểm tra bạn đã thực sự chạy. Liên kết tới PR tài liệu liên quan khi mã
nguồn và tài liệu hướng dẫn cần thay đổi cùng nhau.

Sử dụng tiêu đề conventional commit có tính mô tả rõ ràng, chẳng hạn như
`fix(titan-cache): invalidate tagged entries` hoặc
`docs(netron): explain HTTP startup`.

## Quy trình phát hành {#release-process}

Repository này sử dụng Xec làm scripting engine. Chạy các recipe đã được commit trong repository thông qua CLI được ghim phiên bản do `pnpm install --frozen-lockfile` cài đặt; `pnpm release` là cùng một điểm vào với `pnpm exec xec release`. Không cần thiết lập trình xuất bản tạm thời hay shell cá nhân.

Các phần triển khai nằm trong `.xec/commands/`: `release`, `release-build`, `check-packages`, `reproduce` và `update`. Chúng đăng ký các tùy chọn, tham số và lệnh con cập nhật trực tiếp với Xec; không có bộ phân tích tham số thứ hai hay script phát hành thay thế nào. Hãy dùng `pnpm exec xec release --help`, `pnpm exec xec update --help`, hoặc `--help` của một lệnh con cụ thể. Các tùy chọn không xác định, tham số thừa và các thao tác phát hành xung đột sẽ thất bại trước khi hành động được thực thi.

Từ nhánh `main` sạch, hãy chọn một `VERSION` ổn định chưa được sử dụng và ghi nhận các thay đổi bên dưới mục `## [Unreleased]` trong `CHANGELOG.md`. Kiểm tra danh mục gói và kế hoạch phát hành.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

Lần chạy thử (dry run) sẽ kiểm tra thẻ từ xa (remote tag) và tính khả dụng của các gói mà không giữ chỗ phiên bản. Để phát hành hoàn chỉnh, người xuất bản được chỉ định sẽ chạy lệnh tiếp theo trên máy chủ vận hành. **Thao tác này sẽ đẩy mã nguồn và một thẻ (tag), xuất bản các gói và tạo bản phát hành GitHub.** Nó không động đến các dịch vụ đang chạy.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` yêu cầu chuẩn bị bản dựng Linux trên GitHub và chờ các tác vụ CI mã nguồn bắt buộc trên đúng commit đó. Xec xác minh lô đã niêm phong và thẻ (tag) trước khi trình xuất bản cục bộ có thể tải lên. Biên nhận `complete: true` cuối cùng được tạo sau các bước kiểm tra tệp lưu trữ, phiên bản, bản sửa đổi Git và ghi chú phát hành. `--published` so sánh metadata trên registry công khai với thẻ GitHub và danh mục gói một cách độc lập với các tệp lưu trữ cục bộ.

### Chuẩn bị cục bộ {#prepare-a-release-locally}

Để chuẩn bị cục bộ riêng biệt và xuất bản sau đó, hãy bắt đầu từ đúng commit mã nguồn.

```sh
pnpm exec xec release <version> --prepare
```

Lệnh này commit các phiên bản công khai đã đồng bộ, dựng và kiểm tra các tệp lưu trữ gói trong một bản xuất mã nguồn cô lập, đồng thời tạo một annotated tag cục bộ sau khi bước kiểm định phía người dùng (consumer acceptance) đạt yêu cầu. Quá trình xuất bản sử dụng các tệp lưu trữ đã được chấp thuận đó. Việc so sánh bản dựng độc lập, CI và kiểm tra chuyển đổi/khôi phục native thuộc về quy trình đánh giá chất lượng runtime riêng biệt bên dưới; việc xuất bản lên npm không yêu cầu đánh giá đó và cũng không kích hoạt một bản cài đặt.

Bên tạo bản dựng (producer) dựng và đóng băng runtime của mình một lần. Xec đóng gói từng gói công khai một lần, bổ sung thông tin nguồn gốc chính xác (source provenance), xác thực gói (bao gồm cả source map tự chứa bên trong các tệp lưu trữ đã đóng gói) và giữ lại lô bất biến kết quả trước bước kiểm định phía người dùng. Các bước kiểm tra phía người dùng đọc chính những byte tệp lưu trữ đó; chúng không bao giờ đóng gói lại bản thay thế. Giao ước này yêu cầu Xec Ops đã xuất bản. Đối với Omnitron 0.4.45, workspace và CLI ghim các gói Xec tương thích trong dải `^0.13.11`. Hãy giữ nguyên tệp lockfile đã commit.

Nếu bước kiểm định thất bại, hãy lặp lại `--prepare` từ cùng một commit sạch và các đầu vào y hệt. Xec sẽ xác minh `producer.json` và mọi tệp lưu trữ, sau đó chạy bước kiểm định trong một snapshot mới chỉ chứa mã nguồn. Nó cài đặt các công cụ xác minh nhưng không dựng lại producer. Tệp `release.json` cuối cùng chỉ được ghi sau khi bước kiểm định và dọn dẹp thành công. Đầu vào bị thay đổi hoặc tệp lưu trữ bị hỏng sẽ bị từ chối rõ ràng, chứ không phải là một cache miss âm thầm bắt đầu một bản dựng khác.

Quá trình đánh giá chất lượng runtime xác minh bản dựng đầu tiên đã được chấp thuận và thực hiện thêm một bản dựng nữa từ một bản checkout mới và cài đặt đóng băng. Do đó, bước chuẩn bị và đánh giá chất lượng runtime sử dụng tổng cộng hai bản dựng sạch độc lập. Cả hai đều sử dụng cùng một commit, phiên bản Node, nền tảng, kiến trúc, phiên bản pnpm được ghim và chính sách dựng, với thao tác đọc build-cache bị tắt. Môi trường được thay thế hoàn toàn một cách tường minh thay vì ghi đè chồng lên: các thiết lập hệ thống/công cụ/cache cần thiết và đầu vào Vite công khai được chọn lọc; quyền hạn daemon và thông tin xác thực Turbo xung quanh bị loại trừ. Các biên nhận gắn kết giá trị băm (digest) của môi trường và cấu hình, tệp lockfile đóng băng và bao đóng driver Xec đã cài đặt mà không ghi lại giá trị thông tin xác thực. `NODE_OPTIONS` có thể thiết lập giới hạn tài nguyên và chẩn đoán, nhưng không được chèn các loader bên ngoài vào producer. Cả hai producer đều chạy các bản dựng phụ thuộc đang chờ xử lý theo chính sách pnpm đã commit mà không khôi phục cache tác dụng phụ native. Runtime đã niêm phong, Console và các tệp lưu trữ gói đã chuẩn hóa phải khớp nhau. Bằng chứng chuẩn bị bị thiếu, bị thay đổi hoặc không tương thích sẽ làm dừng quá trình đánh giá chất lượng.
Các tác vụ CI và native vẫn tự thực hiện các bản dựng theo đích cụ thể của riêng chúng. Cổng kiểm tra độc lập `pnpm check:reproducibility` sẽ thực hiện hai bản dựng mới khi không có bản chuẩn bị nào được cung cấp.

Trong mỗi bản dựng workspace, `pnpm build` chạy `scripts/ci/workspace-build.mjs`, yêu cầu `build` và `build:titan` trong cùng một đồ thị Turbo và xác minh các tác vụ được lập kế hoạch cùng mã băm đầu vào đối chiếu với `.turbo/runs/*.json`, nhờ đó các điều kiện tiên quyết dùng chung chỉ chạy một lần trong khi thứ tự đã khai báo vẫn được thực thi. `pnpm exec xec verify --ci --serial` chạy bộ kiểm thử xác minh với `--concurrency=1` và `--workspace-concurrency=1` khi cần cô lập các trình dựng có tài nguyên hạn chế. Tác vụ kiểm thử toàn bộ workspace sẽ hoàn tất bản dựng đó trước khi chạy `pnpm test:ci --only` với `TURBO_FORCE=true`: mọi bài kiểm thử gói thông thường đều thực thi mà không khôi phục kết quả từ cache, và các điều kiện tiên quyết cho bản dựng của chúng đã có sẵn. Lệnh thông thường dành cho lập trình viên `pnpm test:ci` vẫn tự dựng các điều kiện tiên quyết. Những thay đổi này loại bỏ công việc trùng lặp; thời gian phát hành thực tế phụ thuộc vào các lần chạy cục bộ và từ xa đã hoàn tất.

Tác vụ kiểm tra khả năng tái tạo (reproducibility) trên CI cài đặt chính workspace đóng băng này trước khi chạy `pnpm check:reproducibility`, vốn gọi đến engine Xec được ghim. Một runner mới không phụ thuộc vào Xec cài đặt toàn cục hay đầu ra bản dựng của một tác vụ khác.

Chạy đánh giá chất lượng runtime cho quá trình chuyển đổi của một bản cài đặt được quản lý:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` chỉ đẩy đúng nhánh mã nguồn cho CI; hãy bỏ qua cờ này khi việc xuất bản Git được xử lý riêng. Việc so sánh bản dựng độc lập, CI và chuyển đổi/khôi phục native chạy đồng thời. `.xec/release-policy.mjs` chọn trình thực thi CI và các phiên bản Node chính xác. Repository này sử dụng GitHub Actions; việc triển khai ứng dụng không yêu cầu GitHub.

Quá trình đánh giá chất lượng gắn kết mọi kết quả với commit ứng viên, backend trước đó, chính sách và phiên bản Node dùng để dựng. Nó yêu cầu tất cả các tác vụ CI đã cấu hình cùng quá trình chuyển đổi và khôi phục native trên mọi phiên bản Node đã cấu hình. Các bước kiểm tra này xác nhận đủ điều kiện cho các bản cập nhật runtime; chỉ riêng bước kiểm định npm không đáp ứng được yêu cầu này. Phản hồi kích hoạt workflow (workflow dispatch) bị thất lạc sẽ được đối soát thông qua ý định đã lưu; việc chạy lại lệnh sẽ không gửi trùng lặp một lần kích hoạt khác. Một lần chạy native thất bại vẫn giữ trạng thái thất bại. Hãy kiểm tra nó trước khi thử chạy lại tác vụ GitHub một cách tường minh; Xec sẽ theo dõi lần thử mới của nó khi quá trình đánh giá chất lượng được tiếp tục.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Bằng chứng chuẩn bị được lưu giữ tại `.release-artifacts/qualification/<commit>/preparation/`: tệp `BUILD.json` của runtime ghi lại quá trình sản xuất, trong khi `PREPARATION.json`, `sdk/` và `sdk-inventory.json` chỉ được hoàn tất sau khi Xec đã niêm phong lô được chấp thuận. Chỉ riêng `BUILD.json` không phải là bằng chứng kiểm định phía người dùng hay thẩm quyền xuất bản. Thư mục đánh giá chất lượng lưu giữ `qualification.json` cùng bằng chứng của từng giai đoạn, cộng với `QUALIFICATION.json`, runtime và các tệp lưu trữ SDK của bản dựng độc lập đã được chấp thuận. Khi tiếp tục lại (resume), các giai đoạn đã hoàn thành sẽ được xác minh lại và tái sử dụng. Một thư mục dựng dang dở không phải là biên nhận hoàn thành. Việc chạy lại `--qualify` sẽ tiếp tục quá trình đánh giá chất lượng runtime này; nó không xuất bản các gói.

`pnpm exec xec release <version> --status` kiểm tra các tệp lưu trữ npm đã được chấp thuận và các biên nhận xuất bản mà không thực hiện bản dựng, kích hoạt workflow hay thay đổi biên nhận. Lệnh này báo cáo mức độ sẵn sàng xuất bản, không phải mức độ sẵn sàng kích hoạt runtime.

CI native lưu giữ các runtime Linux thực tế đã được kiểm thử. Xec tải chúng về, xác minh nguồn, lần chạy, lần thử, checksum của tệp lưu trữ và giá trị băm runtime, rồi giải nén chúng bằng trình xác thực tệp lưu trữ của Omnitron. Để sử dụng ổ đĩa dựng ngoài (external build volume), hãy đặt bản checkout phát hành, thư mục tạm và cache trình quản lý gói trên ổ đĩa đó. Trên Unix, Xec yêu cầu `.release-artifacts` và thư mục phiên bản của nó phải là các thư mục thực thuộc sở hữu của người vận hành phát hành với quyền `0700`. Hoàn tất từ bản checkout đó với `origin` trỏ tới repository của dự án.

Quá trình chuẩn bị gói kiểm thử đồng thời CLI và Netron React, toàn bộ SDK công khai và riêng Lumen. Các bước kiểm tra SSR, MCP và trình duyệt của Lumen sử dụng gói đã cài đặt cùng các phụ thuộc tùy chọn của nó. Hãy kiểm tra `release.json`, các giá trị băm SHA-512 và `NOTES.md` trong `.release-artifacts/<version>/<commit>/`.

Xuất bản lô đã niêm phong:

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

Quá trình xuất bản xác minh danh mục tệp lưu trữ đã được chấp thuận, các biên nhận producer và kiểm định chuẩn tắc, commit mã nguồn, recipe, chính sách và tệp lockfile phụ thuộc. Việc thiếu bước kiểm định, dọn dẹp chưa hoàn tất hoặc bằng chứng bị thay đổi sẽ ngăn cản việc xuất bản. Quá trình này không lặp lại các bản dựng, kiểm tra phía người dùng hay băm cây runtime; tiến trình xuất bản có thể sử dụng phiên bản Node hoặc môi trường khác với producer đã được ghi nhận.

Chỉ trình xuất bản được quản lý mới có thể tải lên các tệp lưu trữ đã niêm phong. Workflow GitHub tải xuống các phụ thuộc một cách ẩn danh và không thể xuất bản. Người vận hành cục bộ cần lần đẩy mã nguồn qua CI thành công cho đúng bản sửa đổi đó trên `main`, ngay cả đối với lô đã được chuẩn bị riêng.

### Truy cập registry và khôi phục {#browser-approval-for-a-package-batch}

Giữ nguyên commit phiên bản gốc, annotated tag và thư mục `.release-artifacts/`. Dùng `pnpm exec xec release "$VERSION" --status` để xác định phần công việc còn lại.

| Quan sát | Bước tiếp theo |
| --- | --- |
| `waiting-for-preparation` | Lặp lại lệnh `--ship --managed-registry` ban đầu trên cùng commit để định vị yêu cầu GitHub đã ghi nhận. |
| `awaiting-acceptance` | Lặp lại `--prepare` để chuẩn bị cục bộ. Xec tái sử dụng các gói lưu trữ đã niêm phong. |
| `prepared` | Dùng `--finish --managed-registry`. Xec kiểm tra toàn bộ lô trước khi đẩy tag. |
| `partial-publication` | Kiểm tra các biên nhận tải lên gốc. Sau khi giải quyết mọi điểm chưa rõ ràng, dùng `--resume --managed-registry` với đúng tag trên remote. |
| `registry-receipts-complete` | Xác minh `--published`. Khôi phục riêng GitHub release nếu bị thiếu. |

Một lần tải lên chưa rõ kết quả có thể đã thành công rồi. Hãy xác nhận phiên bản đã lưu trữ với người vận hành registry trước khi tiếp tục. Giữ nguyên nhật ký (journal). Thực hiện tải lên lần thứ hai để thử nghiệm là không an toàn.

Để khôi phục một GitHub release bị thiếu, hãy đặt `CHECKOUT` trỏ tới thư mục gốc của một bản checkout sạch từ tag gốc cùng với các gói lưu trữ, ghi chú phát hành và biên nhận ban đầu. Trình điều khiển hiện tại sẽ xác minh tag cùng các gói lưu trữ đã tải về và có thể tạo GitHub release. Nó không thể tải gói lên hoặc thay đổi một release đã tồn tại.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Chỉnh sửa bản nháp chưa gửi {#correct-an-unsubmitted-draft}

Nếu quá trình kiểm định (qualification) phát hiện lỗi sau khi chuẩn bị cục bộ, hãy giữ nguyên commit đã chuẩn bị trong một bản checkout sạch của cùng repository cùng với các gói lưu trữ ban đầu. Commit bản sửa lỗi trên `main`, sau đó chạy `pnpm exec xec release <version> --supersede <old-checkout>` từ `main`. Xec xác minh các tạo phẩm đã niêm phong cũ, từ chối mọi nhật ký xuất bản hoặc remote tag, và bảo toàn đối tượng được chú thích (annotated object) dưới `refs/release-attempts/` trước khi xóa tag cục bộ cũ bằng compare-and-swap. Lệnh này không bao giờ thay đổi phiên bản npm hay tham chiếu remote. Sau đó lặp lại quá trình chuẩn bị trên commit mới. Một bản phát hành đã được gửi đi phải tiếp tục với đúng chuỗi byte gốc của nó hoặc sử dụng một phiên bản mới.

### Cập nhật bộ điều khiển được quản lý {#managed-controller-updates}

Xec điều phối quá trình cập nhật thông qua API vòng đời hiện có của Omnitron. Daemon nắm quyền kiểm tra vai trò, ghim runtime bất biến, khóa thao tác, theo dõi tiến trình và rollback. Xec không dừng dịch vụ qua SSH hay tự triển khai một trình quản lý tiến trình khác.

Từ bản checkout đã kiểm định, chuẩn bị các node từ xa đã đăng ký được chọn cho một phiên bản phát hành đã xuất bản:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

Quy trình này nhập các native runtime được giữ lại, chuẩn bị sẵn (stage) các biến thể phù hợp và trả về kế hoạch Omnitron bền vững. Nó không kích hoạt chúng. Hãy xem xét kế hoạch đó và tác động của nó trước khi áp dụng (truyền `--release <version>` khớp với kế hoạch đã duyệt, kèm `--managed-registry` khi kéo từ registry được quản lý):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Để kiểm định một phiên bản đã xuất bản hoặc lấy runtime của một commit trước khi lập kế hoạch, dùng `pnpm exec xec update qualify <version>` hoặc `pnpm exec xec update fetch <commit>`.

Một thao tác bị chặn hoặc chưa rõ kết quả sẽ giữ lại biên nhận của nó và trả về mã thoát khác 0 kèm lý do của bộ điều khiển. Sự không tương thích khi di trú (migration) đòi hỏi một bước chuyển đổi cơ sở dữ liệu riêng; quy trình này không bỏ qua lời từ chối đó.

Dùng `--request-id <uuid>` để tái sử dụng một yêu cầu lập kế hoạch đã biết. Sau khi mất phản hồi kích hoạt, hãy kiểm tra hoặc đối chiếu (reconcile) ID đó; tuyệt đối không chạy lại kích hoạt một cách mù quáng. Một runtime đã kiểm định từ máy build khác có thể được cung cấp qua `--runtime <directory>`. `--cli <executable>` chọn CLI của bộ điều khiển cụm (fleet controller).

Đối với một lô phát triển cục bộ đã hoàn tất, dùng lệnh `local-sync` gốc (hoặc `local-auto` khi phạm vi stack cục bộ không thay đổi):

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

Bước chuẩn bị trả về bản đánh giá về giám sát (supervision), Console và các lựa chọn stack cục bộ chính xác. Việc áp dụng digest có thể khởi động lại các ứng dụng đó; hãy xem xét phạm vi và giới hạn khôi phục trước. Sau khi bị gián đoạn, hãy kiểm tra trạng thái. Nếu ứng viên đã phục vụ đúng trạng thái đã duyệt, dùng `local-sync --review <sha256> --reconcile`; lệnh này ghi nhận sự chấp nhận hoàn toàn mà không khởi động lại bất kỳ thành phần nào. Yêu cầu khôi phục bằng `local-sync --review <sha256> --rollback` khi cần. Một ghi nhận chấp nhận đã hết hạn vẫn ở trạng thái chưa xác nhận và tự thân nó không cấp phép cho một lần khởi động lại khác. Đặt `OMNITRON_DEV_CACHE` hoặc dùng `--cache-dir` để giữ lại các bản build đã xác minh giữa các lô. Kiểm tra trạng thái, đối chiếu và khôi phục sẽ tái sử dụng bằng chứng được giữ lại chứ không bắt đầu build mới. Các lệnh cục bộ hỗ trợ bao gồm `local-stage` (chuẩn bị sẵn tạo phẩm ứng viên mà chưa áp dụng), `local-cleanup` (`--status` để kiểm tra bộ nhớ đệm build, hoặc `--installed --status` và `--installed --review <sha256>` để loại bỏ các runtime đã cài đặt không còn tham chiếu dưới `$OMNITRON_HOME/runtime/releases/` trong khi vẫn bảo vệ 5 phiên bản mới nhất, các cây thư mục mới chạm tới gần đây và các tham chiếu đang hoạt động/rollback/Docker), `revalidate` (chạy `stack revalidate --checkout-restart` qua CLI `--reader-commit` đã niêm phong), `reattest` (xác nhận khởi chạy bảo toàn của một dự án cục bộ), và `local-sync --reserve-console` / `--discard-console` để quản lý việc giữ chỗ container Console. Các commit cục bộ sạch sẽ tái sử dụng cây `node_modules` đóng băng đã xác minh dưới `.runtime-build.lock`, trong khi các kiểm tra dung lượng build lấy mẫu dung lượng trống mỗi 2 giây (bao gồm tự động phát hiện phân vùng nền của disk image trên macOS; có thể nâng ngưỡng sàn dung lượng 1/64, giới hạn trong khoảng 1–8 GiB, bằng `OMNITRON_DEV_CACHE_RESERVE_MIB`).

Đối với triển khai Linux không cần giám sát và thay thế trực tiếp hệ thống host theo kiểu nguội A→C, hãy dùng các lệnh triển khai hợp nhất và trình tạo launcher:

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
```

`xec update deploy` xử lý `kind: 'platform'` (chuyển đổi trực tiếp Linux A→C), `kind: 'owner'` (`ownerAdapter` do dự án cung cấp kèm bảo trì ingress trên host), và các chính sách stack đã đăng ký (`stackAuto`). `xec host-client` ghi ra một launcher quyền `0700` dùng `runuser` để hạ quyền root nhằm chạy CLI của tài khoản dịch vụ đã đăng ký.

Đối với chuyển đổi chỉ dành cho backend, các lệnh riêng biệt bên dưới sẽ giữ nguyên execution owner. Xec chạy Node và CLI riêng của ứng viên đã niêm phong để các bước kiểm tra tiếp nhận hiểu được yêu cầu của nó; `--cli` không thể thay thế bằng một CLI cũ hơn cho các thao tác kiểm tra/áp dụng cục bộ này:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Các lệnh này giữ nguyên execution owner. Một chuyển đổi bắt buộc đối với owner, guardian hoặc schema sẽ được Omnitron báo cáo và phải tuân theo kế hoạch đã duyệt riêng; nó không bao giờ bị gộp âm thầm vào bản cập nhật backend. Việc cập nhật container Console cũng là một thao tác dịch vụ riêng biệt khi cấu hình triển khai yêu cầu.

Bài diễn tập CI thực thi quy trình phát hành thông qua Xec CLI thực tế với một loopback registry. Bài kiểm tra này bao phủ xuất bản một phần, hiển thị chậm trễ, xung đột digest và Git ref chính xác. Các bài kiểm tra kiểm định bao phủ các job thất bại và bị bỏ qua, mất phản hồi điều phối, build tiếp tục lại và bằng chứng chưa đầy đủ. Các bài kiểm tra cập nhật xác minh rằng việc lập kế hoạch không thể kích hoạt backend và thao tác kích hoạt chưa rõ kết quả sẽ không bị lặp lại.

## Báo cáo sự cố {#report-a-problem}

Hãy đính kèm phiên bản các gói, phiên bản Node.js, hệ điều hành, hành vi kỳ vọng, hành vi thực tế và một ví dụ tái hiện tối thiểu vào [issue mã nguồn](https://github.com/omnitron-dev/omni/issues/new).
Báo cáo các vấn đề về tài liệu tại [repository trang web](https://github.com/omnitron-dev/website/issues/new).
Đối với báo cáo bảo mật, hãy tuân theo [chính sách bảo mật](./security.md).

Các đóng góp tuân theo giấy phép MIT của dự án.
