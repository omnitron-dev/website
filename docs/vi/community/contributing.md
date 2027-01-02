---
sidebar_position: 1
id: "vi/community/contributing"
slug: "/vi/docs/community/contributing"
title: "Đóng góp"
description: "Thiết lập kho mã nguồn hoặc kho tài liệu và xác minh một thay đổi cụ thể."
locale: "vi"
canonicalId: "community/contributing"
canonicalSha256: "6a72f5993480029a"
---

# Đóng góp {#contributing}

Omnitron duy trì hai kho mã nguồn công khai:

| Kho mã nguồn | Nội dung |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Runtime, các package, supervisor, CLI và web console |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Trang tài liệu này |

Mỗi kho mã nguồn có manifest package và lockfile riêng. Hãy chọn vị trí lưu trữ
cho chúng một cách độc lập. Các bước kiểm tra nguồn tài liệu nhận đường dẫn đến
một bản checkout Omni được lấy riêng dưới dạng đối số tường minh; trang web không
tự động tìm kiếm từ thư mục cha. Hãy thay thế các đường dẫn tuyệt đối mẫu bên dưới
bằng đường dẫn của riêng bạn.

## Làm việc trên runtime {#work-on-the-runtime}

Sử dụng [các yêu cầu runtime](../getting-started/installation.md#prerequisites) cho những package bạn build và phiên bản pnpm được khai báo trong `package.json` của workspace.
Docker là bắt buộc đối với các bài kiểm thử sử dụng dịch vụ bên ngoài. [Kiểm tra quyền truy cập package](../getting-started/package-registry.md#access) trước khi cài đặt. Dự án định tuyến các package nền tảng và dependency bên thứ ba thông qua registry của Omnitron. Các lượt cài đặt thông thường không cần tài khoản.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Chạy các bước kiểm tra package liên quan trước khi kiểm tra toàn bộ workspace:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Lệnh `pnpm -F @omnitron-dev/omnitron typecheck` của Omnitron kiểm tra phần triển khai
Node.js và mọi bài kiểm thử phía server. `typecheck:tests` chạy riêng bước kiểm tra
thứ hai đó. Các fixture phía server vẫn giữ nguyên các thiết lập nghiêm ngặt của backend,
với cơ chế phân giải module do Vitest sử dụng. `pnpm -F @omnitron/console typecheck` kiểm tra
phần triển khai trên trình duyệt và tất cả các bài kiểm thử Console theo cùng hợp đồng
Prism và trình duyệt. Các lệnh này chạy trong job typecheck trên CI của workspace.
Một bài kiểm thử thực thi thành công cũng phải thỏa mãn các kiểu công khai hiện tại của nó;
không che giấu các trường fixture lỗi thời hoặc bằng chứng còn thiếu đằng sau các ép kiểu (cast).

Truyền trực tiếp đường dẫn kiểm thử vào các script pnpm, ví dụ:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

Lệnh `pnpm test` ở thư mục gốc chạy bộ kiểm thử của workspace. `pnpm test:ci` khởi động
một dự án Compose chuyên biệt, chạy bộ kiểm thử đó và xóa các tài nguyên kiểm thử
khi thành công hoặc thất bại. CI chạy toàn bộ bộ kiểm thử bên cạnh các cổng kiểm soát
phát hành và bảo mật chuyên biệt; việc vượt qua một cổng chuyên biệt không thay thế cho
lần chạy đầy đủ. Để chạy kiểm thử cục bộ lặp đi lặp lại, hãy sử dụng `pnpm test:up` và
`pnpm test:down`. Các bộ kiểm thử dùng Redis cũng sử dụng hạ tầng kiểm thử thực tế trên CI.
`USE_MOCK_REDIS=true` là chế độ chỉ dành cho unit test được bật tường minh; việc không có
Redis sẽ không âm thầm chọn chế độ này. Đọc [Kiểm thử](../testing/index.md) để nắm rõ sự khác biệt
giữa unit test, integration test và cross-runtime test.

## Cập nhật các dependency cùng nhau {#update-dependencies-together}

Cập nhật các manifest và lockfile trong một bản checkout cô lập, sau đó build và kiểm thử
trước khi thay đổi một bản triển khai đang chạy. Sử dụng phiên bản trình quản lý package
được ghim trong `package.json`; phiên bản pnpm cũ hơn không thể đọc được mọi lockfile
do pnpm 12 tạo ra. Workspace lưu các quy tắc phân giải, bản vá và quyền lifecycle-script
tường minh trong `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Xem xét kỹ các lượt nâng cấp major-version và dải phiên bản peer. Một override bảo mật
bắc cầu qua một phiên bản major cần được kiểm tra tương thích đối với API tiêu thụ thực tế;
chỉ thay đổi cách phân giải không đủ để chứng minh tính tương thích. Giữ lại các bước kiểm tra
chuỗi cung ứng của trình quản lý package và rà soát các ngoại lệ theo từng phiên bản. Chạy kiểm tra
cho các luồng runtime, trình duyệt và CLI bị ảnh hưởng.

Workspace sử dụng bố cục pnpm dạng hoisted được khai báo trong `pnpm-workspace.yaml`
(ghim pnpm `12.31.0` trong `package.json`, cùng với `workspaces` và `overrides` ở gốc
cho khả năng tương thích tùy chọn với Bun).
Nó bật các gói lưu trữ `bundledDependencies` tiêu chuẩn cho chuỗi công cụ trích xuất KB:
`ts-morph` và cây dependency của nó được đóng gói từ lockfile đã kiểm thử. Điều này giữ nguyên
bản triển khai glob đã sửa lỗi trong package được phát hành. Các dự án tiêu thụ tự chọn bố cục
cài đặt riêng và không cần các override workspace của Omnitron. Cài đặt lại bằng
`pnpm install --frozen-lockfile` khi thay đổi bố cục workspace; cấu hình trình quản lý package
cục bộ không được ghi đè bố cục đang được theo dõi.

Workspace cài đặt trình biên dịch TypeScript 7 gốc dưới tên `@typescript/native`
và Compiler API tương thích hiện tại dưới tên `typescript` thông qua alias npm
`@typescript/typescript6`. `tsc` sử dụng trình biên dịch gốc; ESLint và các công cụ
dựa trên API sử dụng package tương thích. Cả hai đều là công cụ phát triển,
không phải yêu cầu runtime cho ứng dụng.

`pnpm check:packages` đóng gói mọi workspace công khai và xác minh rằng tất cả các export,
kiểu, source map tự chứa và điểm vào lệnh được khai báo đều tồn tại trong gói lưu trữ
(`pnpm exec xec check-packages --archives <inventory.json>` xác thực một bản kiểm kê phát hành
đã đóng gói sẵn mà không cần đóng gói lại). CI chạy lệnh này sau khi build. Thêm
`--install-consumer /absolute/new/directory` để kiểm thử các gói lưu trữ trong ba môi trường
cài đặt độc lập. Runtime CLI và Lumen đều sử dụng `npm install` thông thường. Toàn bộ SDK
cài đặt từ một lockfile mới bằng `npm ci`. Mỗi lượt cài đặt xác minh các gói lưu trữ và kiểm toán
các dependency production của nó. Việc chuẩn bị phát hành yêu cầu bước kiểm toán đó và các bước
kiểm tra runtime công khai, bao gồm trích xuất TypeScript và ghi/đọc SQLite journal. Một bước
kiểm toán không khả dụng hoặc có lỗ hổng được báo cáo sẽ làm quá trình chuẩn bị thất bại; một kết quả
kiểm toán sạch trên workspace không thể thay thế cho bước kiểm tra ở phía tiêu thụ này.

Khi một thư viện nhúng một dependency phát triển, hãy liệt kê chính xác tên của nó trong
`package.json#tsup.noExternal` và sử dụng danh sách đó trong quá trình build tsup. Bước kiểm tra
mã nguồn chấp nhận đầu vào build đó; bước kiểm tra gói lưu trữ sẽ từ chối một lệnh import JavaScript
hoặc khai báo kiểu vẫn đòi hỏi package đó trên máy của người tiêu thụ.

Netron React cung cấp cả khai báo ESM và CommonJS. Package kiểm thử sử dụng hỗ trợ `require(esm)`
gốc của Node.js 22.12+ cho các điều kiện đầu vào CommonJS của nó. Xác thực các ứng dụng tiêu thụ
trên cùng các artifact package và đảm bảo Titan chỉ phân giải thành một thể hiện duy nhất cho mỗi
ứng dụng. Lưu giữ lockfile, artifact và ảnh chụp trạng thái trước đó để phục vụ rollback. Một thử nghiệm
bất biến ghim một runtime cũ hơn cần một đăng ký riêng cho môi trường đã nâng cấp; việc thay thế
các mã băm đã ghi nhận của nó sẽ làm thay đổi thử nghiệm thay vì tái lập lại nó.

Workspace Omnitron ghim Xec trong manifest gốc của nó. Các manifest package và lockfile được commit
xác định từng dependency cùng tính toàn vẹn của nó. Cấu hình workspace khai báo các override và bản vá.
Kiểm tra bản phát hành được gắn thẻ khi tái lập các bản build cũ hơn, bao gồm mọi gói lưu trữ được ghi nhận
dưới `vendor/`. Chạy các bước kiểm tra dependency và package-consumer khi cập nhật các đầu vào này;
không thêm một SSH transport thứ hai vào Omnitron.

Kể từ Omnitron 0.4.13, khôi phục bản sao lưu yêu cầu hợp đồng quyền sở hữu thực thi
Xec Core 0.13.2. Quá trình chuẩn bị phát hành kiểm tra cả dependency ứng dụng được khai báo
lẫn package đã cài đặt trước khi thay đổi phiên bản hoặc bắt đầu build. Các bản build cục bộ cô lập
lặp lại bước kiểm tra đó sau khi chạy frozen install. Khi cập nhật hợp đồng đó, hãy phát hành
package Xec bắt buộc và cập nhật lockfile trước khi chuẩn bị; một hợp đồng bị thiếu sẽ báo lỗi
một cách tường minh. Các gói lưu trữ đã niêm phong hiện có vẫn có thể được kiểm tra hoặc phát hành
mà không cần build lại. Trình điều khiển kho mã nguồn vẫn là CLI đã phát hành được ghim;
một bản nhị phân Xec được build cục bộ không thể thay thế cho một hợp đồng runtime đã phát hành bắt buộc.

Một bên tiêu thụ phát triển dựa trên mã nguồn Omnitron có thể sử dụng các dependency `link:`
tương đối trỏ vào một bản checkout. Giữ cho các manifest và override workspace của nó nhất quán với nhau.
Trình tạo bản phát hành tái lập bố cục đó bằng các bản clone Git sạch và kiểm tra rằng mọi liên kết
framework đều phân giải vào bản clone đã chọn. Các lockfile pnpm 12 chứa các tài liệu YAML riêng biệt
cho các package công cụ và ứng dụng; công cụ phát hành đọc đồ thị importer ứng dụng xuyên suốt các tài liệu đó.

## Làm việc trên tài liệu {#work-on-the-documentation}

Clone trang web vào thư mục bạn chọn. Không cần bản checkout Omni để cài đặt,
xem trước hoặc build trang web bằng trình kết xuất đã phát hành của nó:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

Máy chủ phát triển sẽ in ra URL cục bộ của nó. Chạy các bước kiểm tra sau từ
thư mục gốc của kho mã nguồn trang web trước khi gửi thay đổi:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

Bản build production sẽ từ chối các liên kết trang và anchor bị hỏng. Kiểm thử tính năng
tìm kiếm trên bản build production bằng `pnpm serve`; chỉ mục tìm kiếm cục bộ được tạo ra
trong quá trình build.

Các bước kiểm tra danh mục mã nguồn (source-inventory) còn cần thêm bản sửa đổi mã nguồn Omni
được ghi nhận trong `src/data/api-index.json`. Đối với thay đổi chỉ liên quan đến văn bản, các lệnh
sau đây tạo một bản checkout mã nguồn riêng ở bản sửa đổi đó. Chạy chúng từ thư mục gốc của trang web
và chọn một đích chưa được sử dụng cho `OMNI_SOURCE_DIR`; thư mục này không cần nằm chung thư mục cha
với trang web:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Các bước kiểm tra danh mục này không yêu cầu cài đặt hoặc build runtime Omni.
Đối với một bản checkout mã nguồn sẵn có, đặt `OMNI_SOURCE_DIR` thành đường dẫn tuyệt đối của nó
và xác minh commit của nó bằng `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` trước khi chạy
`pnpm check:source "$OMNI_SOURCE_DIR"` từ thư mục gốc trang web.

Các bước kiểm tra này đối chiếu danh mục, lệnh CLI, đường dẫn con của package, giá trị mặc định,
tên dịch vụ và độ phủ catalog với mã nguồn. Chúng cũng xác minh chỉ mục API được tạo dựa trên
đúng commit của bản checkout đó. Chúng không đảm bảo mọi ví dụ trong tài liệu đều chạy được;
hãy tự thực thi các ví dụ mà bạn thay đổi.

Khi viết tài liệu cho các API công khai mới hơn, hãy đặt `OMNI_SOURCE_DIR` thành bản checkout nền tảng
sạch đã commit chứa các thay đổi đó. Từ thư mục gốc trang web, chạy `pnpm docs:api "$OMNI_SOURCE_DIR"`
và rà soát chỉ mục được tạo cùng với các thay đổi hướng dẫn. Push đúng commit Omni đó trước khi push
trang web: CI sẽ checkout commit đó trước khi xác minh tài liệu, và các liên kết khai báo đều trỏ tới nó.
Một bản sửa đổi mã nguồn chưa được publish sẽ thất bại ở bước checkout với lỗi `upload-pack: not our ref`;
hãy push mã nguồn đã rà soát và chạy lại bước kiểm tra mà không thay đổi bản ghim. Trình kết xuất trang web
và các ví dụ trực tiếp vẫn sử dụng các phiên bản Lumen và Prism đã phát hành trong lockfile của trang web.

## Viết một trang hữu ích {#write-a-useful-page}

Nêu rõ kết quả và các điều kiện tiên quyết trước tiên. Sử dụng tên tệp đầy đủ cho các ví dụ
có thể chạy được và gắn nhãn rõ các đoạn trích là đoạn trích. Giải thích các giá trị cấu hình
mặc định, lỗi, hành vi vòng đời và bước vận hành tiếp theo ở những nơi chúng ảnh hưởng đến người đọc.

- Sử dụng kiểu viết hoa chữ cái đầu câu (sentence case), ghi rõ ngôn ngữ cho khối mã và dùng liên kết tương đối.
- Giữ các tham chiếu đến bên thứ ba liên quan đến các dependency hoặc tích hợp thực tế.
- Sử dụng tên ví dụ trung tính và các tên miền ví dụ dành riêng.
- Liên kết đến các đường dẫn mã nguồn công khai mà một bản checkout mới có thể phân giải được.
- Đánh dấu các đề xuất là **Design RFC** và phân biệt rõ chúng với các API đã phát hành.
- Thêm trang vào `src/data/sidebars.json` để người đọc có thể tìm thấy nó.

## Thay đổi mã nguồn {#change-the-code}

Tuân thủ các quy ước hiện có của package và hướng dẫn của kho mã nguồn. Trong quá trình
tái cấu trúc, hãy xóa các bản triển khai đã bị thay thế, các alias và các điểm gọi chúng trong
cùng một thay đổi. Cập nhật đồng bộ các export công khai, bài kiểm thử và tài liệu, đồng thời
ghi lại hướng dẫn chuyển đổi khi hợp đồng công khai thay đổi. Đối với bản sửa lỗi, hãy thêm một
regression test tái hiện hành vi đã lỗi.

Giữ các import chỉ dùng kiểu (type-only import) ở dạng tường minh và sử dụng phần mở rộng `.js` cho
các ESM import tương đối. Sử dụng cấu hình lint và định dạng của kho mã nguồn.

## Gửi thay đổi {#submit-a-change}

Mở một pull request tập trung vào một mục tiêu trong kho mã nguồn bạn đã thay đổi. Mô tả
vấn đề, hành vi kết quả và các bước kiểm tra bạn thực tế đã chạy. Liên kết tới PR tài liệu
liên quan khi mã nguồn và sổ tay hướng dẫn cần thay đổi cùng nhau.

Sử dụng tiêu đề commit theo chuẩn conventional commit mô tả rõ ràng, chẳng hạn như
`fix(titan-cache): invalidate tagged entries` hoặc
`docs(netron): explain HTTP startup`.

## Quy trình phát hành {#release-process}

Repository sử dụng Xec làm engine thực thi script. Chạy các recipe được lưu trong repository thông qua CLI đã ghim phiên bản được cài đặt bởi `pnpm install --frozen-lockfile`; `pnpm release` có cùng điểm vào với `pnpm exec xec release`. Không cần trình xuất bản tạm thời hay cấu hình shell cá nhân nào.

Các phần triển khai nằm trong `.xec/commands/`: `release`, `release-build`, `check-packages`, `reproduce` và `update`. Chúng đăng ký trực tiếp các tùy chọn, đối số và lệnh con cập nhật với Xec; không có trình phân tích đối số thứ hai hay script phát hành thay thế nào khác. Dùng `pnpm exec xec release --help`, `pnpm exec xec update --help` hoặc `--help` của một lệnh con cụ thể. Các tùy chọn không xác định, đối số thừa và thao tác phát hành xung đột sẽ thất bại trước khi hành động được thực thi.

Từ nhánh `main` sạch, chọn một `VERSION` ổn định chưa được sử dụng và ghi nhận các thay đổi dưới mục `## [Unreleased]` trong `CHANGELOG.md`. Kiểm tra danh mục gói và kế hoạch phát hành.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

Lần chạy thử nghiệm (dry run) kiểm tra thẻ (tag) từ xa và tính khả dụng của gói mà không giữ chỗ phiên bản. Để thực hiện một bản phát hành hoàn chỉnh, người xuất bản được chỉ định chạy lệnh tiếp theo trên máy chủ vận hành. **Lệnh này sẽ đẩy mã nguồn và thẻ lên remote, xuất bản các gói và tạo GitHub release.** Các dịch vụ đang chạy vẫn được giữ nguyên.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` yêu cầu chuẩn bị bản dựng Linux trên GitHub và chờ các tác vụ CI nguồn bắt buộc trên đúng commit đó. Xec xác minh lô gói đã niêm phong và thẻ trước khi trình xuất bản cục bộ có thể tải lên. Biên nhận cuối cùng `complete: true` được tạo sau khi hoàn tất kiểm tra archive, phiên bản, bản sửa đổi Git và ghi chú phát hành. `--published` so sánh siêu dữ liệu trên registry công khai với thẻ GitHub và danh mục gói một cách độc lập với các archive cục bộ.

### Chuẩn bị cục bộ {#prepare-a-release-locally}

Để tách riêng bước chuẩn bị cục bộ và xuất bản sau đó, hãy bắt đầu từ đúng commit mã nguồn.

```sh
pnpm exec xec release <version> --prepare
```

Lệnh này commit các phiên bản công khai đã đồng bộ, dựng và kiểm tra các archive gói trong một bản xuất mã nguồn cô lập, và tạo một thẻ có chú thích (annotated tag) cục bộ sau khi bước kiểm thử chấp nhận phía người dùng (consumer acceptance) đạt yêu cầu. Việc xuất bản sử dụng chính các archive đã được chấp nhận này. So sánh bản dựng độc lập, CI và quá trình chuyển đổi/khôi phục native thuộc bước đánh giá chất lượng runtime (runtime qualification) riêng biệt bên dưới; việc xuất bản lên npm không yêu cầu bước đánh giá đó hay kích hoạt một bản cài đặt.

Phía tạo bản dựng (producer) dựng và đóng băng runtime của nó một lần duy nhất. Xec đóng gói từng gói công khai một lần, thêm thông tin nguồn gốc chính xác của mã nguồn, xác thực nó (bao gồm source map tự chứa bên trong các archive đã đóng gói) và giữ lại lô bất biến thu được trước bước kiểm thử chấp nhận phía người dùng. Các bước kiểm tra phía người dùng đọc trực tiếp các byte archive đó; chúng không bao giờ đóng gói lại bản thay thế. Hợp đồng này yêu cầu Xec Ops đã xuất bản. Đối với Omnitron 0.4.51, workspace và CLI ghim các gói Xec tương thích trong dải `^0.13.11`. Hãy giữ nguyên lockfile đã lưu trong repository.

Nếu bước kiểm thử chấp nhận thất bại, hãy lặp lại `--prepare` từ cùng một commit sạch và các đầu vào giống nhau. Xec xác minh `producer.json` và mọi archive, sau đó chạy bước kiểm thử chấp nhận trong một ảnh chụp chỉ chứa mã nguồn (source-only snapshot) mới. Quá trình này cài đặt các công cụ xác minh nhưng không dựng lại producer. Tệp `release.json` cuối cùng chỉ được ghi sau khi kiểm thử chấp nhận và dọn dẹp thành công. Đầu vào bị thay đổi hoặc archive bị hỏng sẽ bị từ chối rõ ràng, chứ không bị coi là trượt cache để âm thầm bắt đầu một bản dựng khác.

Quá trình đánh giá chất lượng runtime xác minh bản dựng đầu tiên đã được chấp nhận và thực hiện thêm một bản dựng nữa từ một bản checkout mới và bản cài đặt đóng băng. Do đó, bước chuẩn bị và đánh giá chất lượng runtime sử dụng tổng cộng hai bản dựng sạch độc lập. Cả hai đều sử dụng cùng commit, phiên bản Node, nền tảng, kiến trúc, pnpm đã ghim và chính sách dựng, đồng thời tắt việc đọc cache bản dựng. Môi trường được thay thế tường minh thay vì ghi đè chồng lớp: các thiết lập hệ thống/công cụ/cache cần thiết và các đầu vào Vite công khai được chọn lọc; quyền hạn daemon và thông tin xác thực Turbo xung quanh bị loại trừ. Các biên nhận gắn kết digest của môi trường và cấu hình, lockfile đóng băng và tập đóng các driver Xec đã cài đặt mà không ghi lại giá trị thông tin xác thực. `NODE_OPTIONS` có thể thiết lập các giới hạn tài nguyên và chẩn đoán, nhưng không được chèn các loader bên ngoài vào producer. Cả hai producer đều chạy các bước dựng dependency đang chờ theo chính sách pnpm đã lưu trong repository mà không khôi phục cache tác dụng phụ native. Runtime đã niêm phong, Console và các archive gói đã chuẩn hóa phải khớp nhau. Bằng chứng chuẩn bị bị thiếu, thay đổi hoặc không tương thích sẽ làm dừng quá trình đánh giá chất lượng. Các tác vụ CI và native vẫn tự thực hiện các bản dựng theo đích riêng của chúng. Cổng kiểm tra độc lập `pnpm check:reproducibility` thực hiện hai bản dựng mới khi không có bước chuẩn bị nào được cung cấp.

Trong mỗi lần dựng workspace, `pnpm build` chạy `scripts/ci/workspace-build.mjs`, yêu cầu `build` và `build:titan` trong cùng một đồ thị Turbo và xác minh các tác vụ đã lên kế hoạch cùng mã băm đầu vào đối chiếu với `.turbo/runs/*.json`, nhờ vậy các điều kiện tiên quyết dùng chung chỉ chạy một lần trong khi thứ tự khai báo của chúng vẫn được đảm bảo. `pnpm exec xec verify --ci --serial` chạy bộ xác minh với `--concurrency=1` và `--workspace-concurrency=1` khi cô lập các trình dựng bị giới hạn tài nguyên. Tác vụ kiểm thử toàn bộ workspace hoàn tất bản dựng đó trước khi chạy `pnpm test:ci --only` với `TURBO_FORCE=true`: mọi bài kiểm thử gói thông thường đều thực thi mà không khôi phục kết quả từ cache, và các điều kiện tiên quyết về bản dựng của chúng đã có sẵn. Lệnh thông thường dành cho lập trình viên `pnpm test:ci` vẫn tự dựng các điều kiện tiên quyết. Các thay đổi này loại bỏ công việc trùng lặp; tổng thời gian phát hành phụ thuộc vào các lần chạy cục bộ và từ xa đã hoàn tất.

Tác vụ kiểm tra khả năng tái tạo (reproducibility) trên CI cài đặt cùng một workspace đóng băng này trước khi chạy `pnpm check:reproducibility`, vốn gọi đến engine Xec đã ghim. Một runner mới không phụ thuộc vào Xec cài đặt toàn cục hay đầu ra bản dựng của một tác vụ khác.

Chạy đánh giá chất lượng runtime cho quá trình chuyển đổi của một bản cài đặt được quản lý:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` chỉ đẩy đúng nhánh mã nguồn phục vụ cho CI; hãy bỏ qua cờ này khi việc xuất bản Git được xử lý riêng. So sánh bản dựng độc lập, CI và quá trình chuyển đổi/khôi phục native chạy đồng thời. `.xec/release-policy.mjs` chọn bộ thực thi CI và các phiên bản Node chính xác. Repository này sử dụng GitHub Actions; việc triển khai ứng dụng không bắt buộc dùng GitHub.

Quá trình đánh giá chất lượng gắn mọi kết quả với commit ứng viên, backend trước đó, chính sách và phiên bản Node dùng để dựng. Nó yêu cầu tất cả các tác vụ CI đã cấu hình cùng quá trình chuyển đổi và khôi phục native trên mọi phiên bản Node đã cấu hình. Các bước kiểm tra này chấp thuận việc cập nhật runtime; chỉ riêng bước kiểm thử chấp nhận npm không đáp ứng được yêu cầu này. Phản hồi điều phối workflow bị thất lạc sẽ được đối soát thông qua ý định (intent) đã lưu; việc lặp lại lệnh không gửi trùng yêu cầu điều phối. Một lần chạy native thất bại vẫn giữ trạng thái thất bại. Hãy kiểm tra lỗi trước khi thử chạy lại một cách tường minh trên GitHub; Xec sẽ quan sát lần thử mới đó khi quá trình đánh giá chất lượng được tiếp tục.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Bằng chứng chuẩn bị được lưu giữ tại `.release-artifacts/qualification/<commit>/preparation/`: tệp `BUILD.json` của runtime ghi nhận quá trình tạo bản dựng, trong khi `PREPARATION.json`, `sdk/` và `sdk-inventory.json` chỉ được hoàn tất sau khi Xec đã niêm phong lô gói được chấp nhận. Chỉ riêng `BUILD.json` không phải là bằng chứng chấp nhận phía người dùng hay thẩm quyền xuất bản. Thư mục đánh giá chất lượng lưu giữ `qualification.json` với bằng chứng của từng giai đoạn, cùng với `QUALIFICATION.json`, runtime và các archive SDK của bản dựng độc lập đã được chấp nhận. Khi tiếp tục lại (resume), các giai đoạn đã hoàn tất sẽ được xác minh lại và tái sử dụng. Một thư mục dựng chưa hoàn chỉnh không phải là một biên nhận đã hoàn tất. Việc lặp lại `--qualify` sẽ tiếp tục quá trình đánh giá chất lượng runtime này; lệnh này không xuất bản các gói.

`pnpm exec xec release <version> --status` kiểm tra các archive npm đã được chấp nhận và các biên nhận xuất bản mà không dựng lại, không điều phối workflow và không làm thay đổi biên nhận. Lệnh này báo cáo mức độ sẵn sàng xuất bản, không phải mức độ sẵn sàng kích hoạt runtime.

CI native lưu giữ các runtime Linux thực tế đã được kiểm thử. Xec tải chúng về, xác minh nguồn gốc, lượt chạy, lần thử, checksum của archive và digest của runtime, rồi giải nén chúng bằng trình xác thực archive của Omnitron. Để sử dụng một ổ đĩa dựng bên ngoài, hãy đặt bản checkout phát hành, thư mục tạm và cache trình quản lý gói trên ổ đĩa đó. Trên Unix, Xec yêu cầu `.release-artifacts` và thư mục phiên bản của nó phải là các thư mục thực thuộc sở hữu của người vận hành phát hành với quyền `0700`. Hoàn tất từ bản checkout đó với `origin` trỏ tới repository của dự án.

Quá trình chuẩn bị gói kiểm thử đồng thời CLI và Netron React, toàn bộ SDK công khai và riêng Lumen. Các bước kiểm tra SSR, MCP và trình duyệt của Lumen sử dụng gói đã cài đặt cùng các dependency tùy chọn của nó. Hãy kiểm tra `release.json`, các mã băm SHA-512 và `NOTES.md` trong `.release-artifacts/<version>/<commit>/`.

Xuất bản lô gói đã niêm phong:

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

Quá trình xuất bản xác minh danh mục archive đã được chấp nhận, các biên nhận producer và kiểm thử chấp nhận chuẩn tắc, commit mã nguồn, recipe, chính sách và lockfile dependency. Nếu thiếu bước kiểm thử chấp nhận, dọn dẹp chưa hoàn tất hoặc bằng chứng bị thay đổi thì quá trình xuất bản sẽ bị ngăn chặn. Bước này không lặp lại việc dựng, kiểm tra phía người dùng hay tính mã băm cây runtime; tiến trình xuất bản có thể sử dụng phiên bản Node hoặc môi trường khác với producer đã ghi nhận.

Chỉ trình xuất bản được quản lý mới có thể tải lên các archive đã niêm phong. Workflow GitHub tải xuống các dependency một cách ẩn danh và không thể xuất bản. Người vận hành cục bộ cần có lần đẩy CI nguồn thành công cho đúng bản sửa đổi trên `main`, ngay cả đối với lô gói được chuẩn bị riêng.

### Truy cập registry và khôi phục {#browser-approval-for-a-package-batch}

Giữ lại commit phiên bản gốc, annotated tag và thư mục `.release-artifacts/`. Sử dụng `pnpm exec xec release "$VERSION" --status` để xác định những gì còn lại.

| Trạng thái quan sát | Bước tiếp theo |
| --- | --- |
| `waiting-for-preparation` | Chạy lại lệnh `--ship --managed-registry` ban đầu trên cùng một commit để định vị yêu cầu GitHub đã được ghi nhận. |
| `awaiting-acceptance` | Chạy lại `--prepare` để chuẩn bị cục bộ. Xec sẽ tái sử dụng các tệp lưu trữ đã niêm phong. |
| `prepared` | Sử dụng `--finish --managed-registry`. Xec sẽ kiểm tra toàn bộ lô trước khi đẩy tag. |
| `partial-publication` | Kiểm tra các biên nhận tải lên ban đầu. Sau khi giải quyết mọi điểm chưa rõ ràng, hãy sử dụng `--resume --managed-registry` với chính xác tag từ xa. |
| `registry-receipts-complete` | Xác minh bằng `--published`. Khôi phục riêng bản phát hành GitHub nếu bị thiếu. |

Một lần tải lên chưa rõ kết quả có thể đã thành công rồi. Hãy xác nhận phiên bản đã lưu trữ với người vận hành registry trước khi tiếp tục. Giữ nguyên tệp nhật ký. Tải lên lần thứ hai để kiểm tra là không an toàn.

Để khôi phục bản phát hành GitHub bị thiếu, hãy đặt `CHECKOUT` trỏ tới thư mục gốc của một bản checkout sạch thuộc tag gốc kèm theo các tệp lưu trữ, ghi chú và biên nhận ban đầu. Trình điều khiển hiện tại sẽ xác minh tag cùng các tệp lưu trữ đã tải xuống và có thể tạo bản phát hành GitHub. Nó không thể tải gói lên hay thay đổi một bản phát hành đã tồn tại.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Chỉnh sửa bản nháp chưa gửi {#correct-an-unsubmitted-draft}

Nếu quá trình thẩm định phát hiện lỗi sau khi chuẩn bị cục bộ, hãy giữ nguyên commit đã chuẩn bị trong một bản checkout sạch của cùng kho lưu trữ đó cùng các tệp lưu trữ ban đầu. Commit bản sửa lỗi trên `main`, sau đó chạy `pnpm exec xec release <version> --supersede <old-checkout>` từ `main`. Xec sẽ xác minh các artifact đã niêm phong cũ, từ chối mọi nhật ký phát hành hoặc tag từ xa, đồng thời lưu giữ đối tượng annotated dưới `refs/release-attempts/` trước khi xóa tag cục bộ cũ bằng thao tác compare-and-swap. Lệnh này không bao giờ thay đổi phiên bản npm hay tham chiếu từ xa. Sau đó, hãy lặp lại quá trình chuẩn bị trên commit mới. Một bản phát hành đã được gửi đi phải tiếp tục với chính xác các byte ban đầu hoặc sử dụng một phiên bản mới.

### Cập nhật controller được quản lý {#managed-controller-updates}

Xec điều phối quá trình cập nhật thông qua API vòng đời hiện có của Omnitron. Daemon phụ trách kiểm tra vai trò, ghim runtime bất biến, khóa thao tác, theo dõi tiến trình và khôi phục (rollback). Xec không dừng dịch vụ qua SSH hay triển khai một trình quản lý tiến trình khác.

Từ bản checkout đã được thẩm định, hãy chuẩn bị các nút từ xa đã đăng ký được chọn cho một phiên bản phát hành đã công bố:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

Recipe sẽ nhập các native runtime được giữ lại, chuẩn bị sẵn (stage) các biến thể tương ứng và trả về kế hoạch Omnitron bền vững. Thao tác này không kích hoạt chúng. Hãy xem xét kế hoạch đó và tác động của nó trước khi áp dụng (truyền `--release <version>` khớp với kế hoạch đã duyệt, kèm theo `--managed-registry` khi kéo từ một registry được quản lý):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Để thẩm định một phiên bản đã phát hành hoặc tải runtime của một commit trước khi lập kế hoạch, hãy dùng `pnpm exec xec update qualify <version>` hoặc `pnpm exec xec update fetch <commit>`.

Một thao tác bị chặn hoặc chưa rõ kết quả sẽ giữ lại biên nhận và trả về mã thoát khác 0 kèm theo lý do từ controller. Sự không tương thích về migration đòi hỏi một bước chuyển đổi cơ sở dữ liệu riêng biệt; recipe không bỏ qua sự từ chối đó.

Sử dụng `--request-id <uuid>` để tái sử dụng một yêu cầu lập kế hoạch đã biết. Sau khi bị mất phản hồi kích hoạt, hãy kiểm tra hoặc đối soát ID đó; tuyệt đối không chạy lại việc kích hoạt một cách mù quáng. Có thể cung cấp một runtime đã được thẩm định từ một builder khác bằng `--runtime <directory>`. `--cli <executable>` dùng để chọn CLI của fleet controller.

Đối với một lô phát triển cục bộ đã hoàn tất, hãy sử dụng lệnh local-sync gốc (hoặc `local-auto` khi phạm vi stack cục bộ không thay đổi):

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

Quá trình chuẩn bị trả về bản rà soát về supervision, Console và các lựa chọn stack cục bộ chính xác. Việc áp dụng mã digest có thể khởi động lại các ứng dụng đó; hãy xem xét phạm vi và các giới hạn khôi phục trước. Sau khi bị gián đoạn, hãy kiểm tra trạng thái. Nếu bản ứng viên đã phục vụ đúng trạng thái được rà soát, hãy dùng `local-sync --review <sha256> --reconcile`; lệnh này ghi nhận việc chấp nhận hoàn toàn mà không khởi động lại bất cứ thứ gì. Yêu cầu khôi phục bằng `local-sync --review <sha256> --rollback` khi cần thiết. Một quan sát chấp nhận đã hết hạn vẫn ở trạng thái chưa được xác nhận và tự nó không cấp quyền cho một lần khởi động lại khác. Đặt `OMNITRON_DEV_CACHE` hoặc dùng `--cache-dir` để giữ lại các bản build đã xác minh giữa các lô. Các thao tác kiểm tra trạng thái, đối soát và khôi phục sẽ tái sử dụng bằng chứng được giữ lại và không khởi chạy bản build mới. Các lệnh cục bộ hỗ trợ bao gồm `local-stage` (chuẩn bị trước các artifact ứng viên mà không áp dụng), `local-cleanup` (`--status` để kiểm tra bộ nhớ đệm build, hoặc `--installed --status` và `--installed --review <sha256>` để loại bỏ các runtime đã cài đặt không còn được tham chiếu dưới `$OMNITRON_HOME/runtime/releases/` trong khi vẫn bảo vệ 5 phiên bản mới nhất, các cây thư mục mới được truy cập gần đây và các tham chiếu đang hoạt động/rollback/Docker), `revalidate` (chạy `stack revalidate --checkout-restart` thông qua một CLI `--reader-commit` đã niêm phong), `reattest` (xác nhận việc khởi chạy bảo toàn của một dự án cục bộ; cả `reattest` và `local-auto` đều chấp nhận commit tiêu thụ SHA-1 hoặc SHA-256 đầy đủ khớp với định dạng đối tượng của repo trong khi `--reader-commit` và các commit của framework vẫn là SHA-1 40 ký tự, đồng thời `local-auto` xác minh mọi bàn giao `scopedReview` của `stack-reattest` đã được chấp nhận riêng qua `omnitron --json sdk status --project-dir <root> --stack <stack>` trước khi chuẩn bị và trước khi kích hoạt), và `local-sync --reserve-console` / `--discard-console` để quản lý việc giữ chỗ container Console. Các commit cục bộ sạch sẽ tái sử dụng cây `node_modules` đóng băng đã được xác minh dưới `.runtime-build.lock`, trong khi cơ chế kiểm tra dung lượng build lấy mẫu dung lượng trống mỗi 2 giây (bao gồm tự động phát hiện phân vùng nền của disk-image trên macOS; có thể nâng ngưỡng dung lượng tối thiểu 1/64, được giới hạn trong khoảng 1–8 GiB, bằng `OMNITRON_DEV_CACHE_RESERVE_MIB`).

Đối với các triển khai Linux không cần giám sát (unattended) và thay thế trực tiếp hệ thống máy chủ lạnh (cold) A→C, hãy sử dụng các lệnh triển khai hợp nhất và trình tạo launcher:

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
pnpm exec xec publish-initial-runtime <commit> --previous <prev> --work <0700-dir> --reader-artifact <sha256> --linux-fs <tgz>
pnpm exec xec publish-initial-runtime <commit> --source <sealed-dir> --artifact <sha256> --reader-artifact <sha256> --linux-fs <tgz>
```

`xec update deploy` xử lý `kind: 'platform'` (chuyển đổi Linux A→C trực tiếp), `kind: 'owner'` (`ownerAdapter` do dự án cung cấp kèm bảo trì ingress của máy chủ) và các chính sách stack đã đăng ký (`stackAuto`). `xec host-client` ghi một trình khởi chạy có quyền `0700` giúp hạ quyền root qua `runuser` để chạy CLI của tài khoản dịch vụ đã đăng ký. `xec publish-initial-runtime` thẩm định/tiếp tục hoặc nhập một bản phân phối cài đặt ban đầu Linux x64 `v24.10.0` đã được xác minh với `@xec-sh/linux-fs` được ghim ở phiên bản `0.13.10` vào `$OMNITRON_HOME/initial-node-catalog/<artifact>` cho mục **Install Omnitron** trên Console.

Đối với quá trình chuyển đổi chỉ riêng backend, các lệnh riêng biệt dưới đây sẽ giữ nguyên execution owner. Xec chạy Node và CLI riêng của bản ứng viên đã niêm phong để các bước kiểm tra tiếp nhận (admission checks) hiểu rõ các yêu cầu của nó; `--cli` không thể thay thế bằng một CLI cũ hơn cho các thao tác kiểm tra/áp dụng cục bộ này:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Các lệnh này giữ nguyên execution owner. Mọi chuyển đổi bắt buộc đối với owner, guardian hoặc schema đều được Omnitron báo cáo và phải tuân theo kế hoạch đã được rà soát riêng; chúng không bao giờ được gộp ngầm vào một bản cập nhật backend. Việc cập nhật container Console cũng là một thao tác dịch vụ riêng biệt khi cấu hình triển khai của nó yêu cầu.

Buổi diễn tập CI thực thi quy trình phát hành thông qua chính Xec CLI thực tế đối với một loopback registry. Nó bao gồm các kịch bản phát hành một phần, hiển thị trễ, xung đột mã digest và các Git ref chính xác. Các bài kiểm tra thẩm định bao phủ các job thất bại và bị bỏ qua, mất phản hồi điều phối, build được tiếp tục lại và bằng chứng chưa đầy đủ. Các bài kiểm tra cập nhật xác minh rằng việc lập kế hoạch không thể kích hoạt backend và thao tác kích hoạt chưa rõ kết quả sẽ không bị lặp lại.

## Báo cáo sự cố {#report-a-problem}

Hãy đính kèm phiên bản các gói, phiên bản Node.js, hệ điều hành, hành vi mong đợi, hành vi quan sát được và một ví dụ tái hiện tối thiểu trong một [issue mã nguồn](https://github.com/omnitron-dev/omni/issues/new). Báo cáo các vấn đề về tài liệu tại [kho lưu trữ website](https://github.com/omnitron-dev/website/issues/new). Đối với các báo cáo bảo mật, hãy tuân thủ [chính sách bảo mật](./security.md).

Các đóng góp tuân theo giấy phép MIT của dự án.
