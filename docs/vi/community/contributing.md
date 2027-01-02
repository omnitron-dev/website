---
sidebar_position: 1
id: "vi/community/contributing"
slug: "/vi/docs/community/contributing"
title: "Đóng góp"
description: "Thiết lập kho lưu trữ mã nguồn hoặc tài liệu và xác minh các thay đổi trọng tâm."
locale: "vi"
canonicalId: "community/contributing"
canonicalSha256: "382c21a6b36fbe49"
---

# Đóng góp {#contributing}

Omnitron duy trì hai kho lưu trữ công khai:

| Kho lưu trữ | Nội dung |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Runtime, các gói, supervisor, CLI và web console |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Trang tài liệu này |

Mỗi kho lưu trữ có package manifest và lockfile riêng. Bạn có thể tự chọn vị trí lưu trữ độc lập cho từng kho. Các bước kiểm tra nguồn tài liệu nhận đường dẫn tới bản checkout Omni được tải riêng dưới dạng tham số tường minh; trang tài liệu sẽ không tự tìm kiếm từ thư mục cha. Hãy thay thế các đường dẫn tuyệt đối mẫu bên dưới bằng đường dẫn thực tế của bạn.

## Làm việc với runtime {#work-on-the-runtime}

Sử dụng [các yêu cầu về runtime](../getting-started/installation.md#prerequisites) cho các gói bạn biên dịch và đúng phiên bản pnpm được khai báo trong `package.json` của workspace.
Cần có Docker để chạy các bài kiểm thử sử dụng dịch vụ bên ngoài. Hãy [kiểm tra quyền truy cập gói](../getting-started/package-registry.md#access) trước khi cài đặt. Dự án định tuyến các gói nền tảng và phần phụ thuộc bên thứ ba qua registry của Omnitron. Các lượt cài đặt thông thường không cần tài khoản.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Chạy các bước kiểm tra cho gói liên quan trước khi kiểm tra toàn bộ workspace:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Lệnh `pnpm -F @omnitron-dev/omnitron typecheck` của Omnitron kiểm tra phần triển khai
Node.js và mọi bài kiểm thử phía máy chủ. `typecheck:tests` chạy riêng phần kiểm
tra kiểm thử máy chủ. Các fixture máy chủ giữ nguyên thiết lập nghiêm ngặt của backend,
với cơ chế phân giải module được Vitest sử dụng. `pnpm -F @omnitron/console typecheck`
kiểm tra phần triển khai trình duyệt và toàn bộ bài kiểm thử Console dựa trên cùng
các hợp đồng Prism và trình duyệt. Các lệnh này chạy trong tác vụ typecheck của workspace CI.
Một bài kiểm thử chạy thành công cũng phải thỏa mãn các kiểu công khai hiện tại của nó;
không che giấu các trường fixture lỗi thời hoặc thiếu bằng chứng phía sau ép kiểu.

Truyền trực tiếp đường dẫn kiểm thử vào các script pnpm, ví dụ:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

Lệnh `pnpm test` ở thư mục gốc chạy toàn bộ bộ kiểm thử workspace. `pnpm test:ci`
khởi động một dự án Compose riêng biệt, chạy bộ kiểm thử đó và xóa các tài nguyên
kiểm thử bất kể thành công hay thất bại. CI chạy toàn bộ bộ kiểm thử bên cạnh các
cổng kiểm tra phát hành và bảo mật chuyên biệt; một cổng chuyên biệt vượt qua không
thể thay thế cho lần chạy đầy đủ. Để chạy kiểm thử lặp lại trên máy cục bộ, hãy dùng
`pnpm test:up` và `pnpm test:down` để thay thế. Các bộ kiểm thử dùng Redis cũng sử dụng
hạ tầng kiểm thử thực tế trong CI. `USE_MOCK_REDIS=true` là chế độ tường minh chỉ dành
cho unit test; khi không có Redis, hệ thống sẽ không tự động chọn chế độ này. Đọc thêm
[Kiểm thử](../testing/index.md) để hiểu rõ sự khác biệt giữa unit test, integration test
và cross-runtime test.

## Cập nhật các phần phụ thuộc cùng nhau {#update-dependencies-together}

Cập nhật các tệp manifest và lockfile trong một bản checkout tách biệt, sau đó biên dịch
và kiểm thử trước khi thay đổi bản triển khai đang chạy. Sử dụng đúng phiên bản trình quản lý
gói được ghim trong `package.json`; các phiên bản pnpm cũ hơn không thể đọc được mọi
lockfile do pnpm 12 tạo ra. Workspace lưu giữ các quy tắc phân giải, bản vá và quyền
thực thi lifecycle-script tường minh trong `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Rà soát quá trình nâng cấp phiên bản chính (major version) và các dải peer dependency.
Một bản ghi đè bảo mật bắc cầu (transitive security override) vượt qua phiên bản chính cần
được kiểm tra tính tương thích đối với API thực tế đang sử dụng; chỉ thay đổi phân giải
phiên bản không đảm bảo tính tương thích. Duy trì các bước kiểm tra chuỗi cung ứng của trình
quản lý gói và xem xét các ngoại lệ theo từng phiên bản. Chạy kiểm tra cho các nhánh runtime,
trình duyệt và CLI bị ảnh hưởng.

Workspace sử dụng bố cục pnpm hoisted được khai báo trong `pnpm-workspace.yaml`
(ghim pnpm `12.31.0` trong `package.json`, cùng với `workspaces` gốc và `overrides`
để hỗ trợ tương thích tùy chọn với Bun).
Cấu hình này bật các gói nén `bundledDependencies` tiêu chuẩn cho bộ công cụ trích xuất KB:
`ts-morph` và cây phụ thuộc của nó được đóng gói từ lockfile đã kiểm thử. Điều này giúp
giữ nguyên bản triển khai glob đã được sửa lỗi trong gói phát hành. Phía người dùng (consumer)
tự chọn bố cục cài đặt riêng và không cần các quy tắc `overrides` trong workspace của Omnitron.
Hãy cài đặt lại bằng `pnpm install --frozen-lockfile` khi thay đổi bố cục workspace; cấu hình
trình quản lý gói cục bộ không được phép ghi đè lên bố cục đang được theo dõi.

Workspace cài đặt trình biên dịch TypeScript 7 native dưới tên `@typescript/native`
và Compiler API tương thích hiện tại dưới tên `typescript` thông qua npm alias
`@typescript/typescript6`. `tsc` sử dụng trình biên dịch native; ESLint và các công cụ
dựa trên API sử dụng gói tương thích. Cả hai đều là công cụ phát triển, không phải yêu cầu
runtime đối với ứng dụng.

`pnpm check:packages` đóng gói mọi workspace công khai và xác minh rằng toàn bộ export
đã khai báo, kiểu dữ liệu, source map độc lập và điểm vào lệnh đều tồn tại trong gói nén
(`pnpm exec xec check-packages --archives <inventory.json>` xác thực danh mục phát hành
đã đóng gói sẵn mà không đóng gói lại). CI chạy lệnh này sau khi biên dịch. Thêm
`--install-consumer /absolute/new/directory` để kiểm thử các gói nén trong ba môi trường
cài đặt độc lập. CLI runtime và Lumen mỗi thành phần sử dụng `npm install` thông thường.
Toàn bộ SDK được cài đặt từ một lockfile mới bằng `npm ci`. Mỗi lượt cài đặt sẽ xác minh
các gói nén và kiểm toán (audit) các phần phụ thuộc production của nó. Quá trình chuẩn bị
phát hành yêu cầu lượt kiểm toán đó cùng các kiểm tra runtime công khai, bao gồm trích xuất
TypeScript và đọc/ghi SQLite journal. Nếu không thể thực hiện kiểm toán hoặc phát hiện lỗ hổng,
quá trình chuẩn bị sẽ thất bại; một lượt kiểm toán sạch ở cấp workspace không thể thay thế cho
kiểm tra phía consumer này.

Khi một thư viện nhúng một development dependency, hãy liệt kê chính xác tên của nó trong
`package.json#tsup.noExternal` và sử dụng danh sách đó trong quá trình build tsup. Bước kiểm
tra mã nguồn chấp nhận đầu vào build đó; bước kiểm tra gói nén sẽ từ chối bất kỳ câu lệnh
import JavaScript hoặc khai báo kiểu nào vẫn yêu cầu gói đó tồn tại trên máy của người dùng.

Netron React cung cấp cả khai báo ESM và CommonJS. Gói kiểm thử sử dụng hỗ trợ
`require(esm)` gốc của Node.js 22.12+ cho các điều kiện đầu vào CommonJS của nó. Hãy xác thực
các ứng dụng consumer đối chiếu với cùng một bộ artifact gói và đảm bảo Titan chỉ phân giải thành
một thực thể duy nhất trên mỗi ứng dụng. Lưu giữ lockfile, các artifact và ảnh chụp trạng thái
trước đó để phục vụ khôi phục (rollback). Một thử nghiệm bất biến (immutable experiment) ghim
một phiên bản runtime cũ hơn cần được đăng ký riêng cho môi trường đã nâng cấp; việc thay thế
các mã băm đã ghi nhận sẽ làm thay đổi thử nghiệm thay vì tái lập nó.

Workspace Omnitron ghim Xec trong manifest gốc của nó. Các manifest gói và lockfile đã commit
xác định từng phần phụ thuộc và tính toàn vẹn của chúng. Cấu hình workspace khai báo các quy tắc
`overrides` và `patches`. Hãy kiểm tra bản phát hành đã gắn thẻ (tagged release) khi tái lập các
bản build cũ hơn, bao gồm mọi gói nén được ghi nhận trong `vendor/`. Chạy các kiểm tra phần phụ
thuộc và package-consumer khi cập nhật các đầu vào này; không thêm SSH transport thứ hai vào Omnitron.

Từ Omnitron 0.4.13, quá trình khôi phục bản sao lưu yêu cầu hợp đồng execution-ownership
của Xec Core 0.13.2. Quá trình chuẩn bị phát hành kiểm tra cả phần phụ thuộc ứng dụng đã
khai báo và gói đã cài đặt trước khi thay đổi phiên bản hoặc bắt đầu build. Các bản build
cô lập cục bộ lặp lại kiểm tra đó sau bước frozen install. Khi cập nhật hợp đồng đó, hãy xuất
bản gói Xec bắt buộc và cập nhật lockfile trước khi chuẩn bị; nếu thiếu hợp đồng, quá trình
sẽ báo lỗi tường minh. Các gói nén đã niêm phong hiện có vẫn có thể được kiểm tra hoặc xuất
bản mà không cần build lại. Trình điều khiển kho lưu trữ vẫn là CLI đã xuất bản được ghim;
một tệp thực thi Xec biên dịch cục bộ không thể thay thế cho hợp đồng runtime đã xuất bản bắt buộc.

Một consumer phát triển trực tiếp dựa trên mã nguồn Omnitron có thể sử dụng các phần phụ thuộc
`link:` tương đối trỏ vào một bản checkout. Hãy giữ các manifest và workspace overrides của nó
đồng bộ với nhau. Trình build phát hành sẽ tái lập bố cục đó bằng các bản clone Git sạch và
kiểm tra xem mọi liên kết framework có phân giải vào đúng bản clone đã chọn hay không. Lockfile
của pnpm 12 chứa các tài liệu YAML riêng biệt cho các gói công cụ và gói ứng dụng; công cụ phát
hành đọc đồ thị importer của ứng dụng xuyên suốt các tài liệu đó.

## Làm việc với tài liệu {#work-on-the-documentation}

Clone kho lưu trữ trang web vào thư mục bạn chọn. Không cần có bản checkout Omni
để cài đặt, xem trước hoặc build trang web bằng trình kết xuất đã phát hành:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

Máy chủ phát triển sẽ in ra URL cục bộ của nó. Chạy các bước kiểm tra sau từ
thư mục gốc của kho lưu trữ trang web trước khi gửi thay đổi:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

Bản build production sẽ từ chối các liên kết trang và anchor bị hỏng. Kiểm thử chức năng
tìm kiếm trên bản build production bằng `pnpm serve`; chỉ mục tìm kiếm cục bộ được tạo ra
trong quá trình build.

Các bước kiểm tra danh mục mã nguồn còn cần thêm phiên bản mã nguồn Omni được ghi nhận trong
`src/data/api-index.json`. Đối với thay đổi chỉ sửa văn bản, các lệnh sau sẽ tạo một bản
checkout mã nguồn riêng tại phiên bản đó. Hãy chạy chúng từ thư mục gốc của trang web và
chọn một thư mục đích chưa được sử dụng cho `OMNI_SOURCE_DIR`; thư mục này không cần dùng
chung thư mục cha với trang web:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Các bước kiểm tra danh mục này không yêu cầu cài đặt hay biên dịch runtime của Omni.
Đối với bản checkout mã nguồn đã có sẵn, hãy đặt `OMNI_SOURCE_DIR` thành đường dẫn
tuyệt đối của nó và xác minh commit bằng `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD`
trước khi chạy `pnpm check:source "$OMNI_SOURCE_DIR"` từ thư mục gốc của trang web.

Các bước kiểm tra này đối chiếu danh mục, lệnh CLI, subpath của gói, giá trị mặc định,
tên dịch vụ và độ phủ catalog với mã nguồn. Chúng cũng xác minh chỉ mục API đã tạo dựa
trên đúng commit của bản checkout đó. Chúng không chứng minh rằng mọi ví dụ trong tài liệu
đều chạy được; hãy trực tiếp thực thi các ví dụ bạn chỉnh sửa.

Khi viết tài liệu cho các API công khai mới hơn, hãy đặt `OMNI_SOURCE_DIR` thành bản
checkout nền tảng sạch, đã commit chứa các thay đổi đó. Từ thư mục gốc của trang web, chạy
`pnpm docs:api "$OMNI_SOURCE_DIR"` và rà soát chỉ mục được tạo ra cùng với các thay đổi
trong tài liệu hướng dẫn. Hãy đẩy đúng commit Omni đó lên remote trước khi đẩy trang web:
CI sẽ checkout commit đó trước khi xác minh tài liệu, và các liên kết khai báo cũng trỏ
tới nó. Một phiên bản mã nguồn chưa được đẩy sẽ thất bại ở bước checkout với lỗi
`upload-pack: not our ref`; hãy đẩy mã nguồn đã được rà soát và chạy lại kiểm tra mà không
thay đổi mã ghim. Trình kết xuất trang web và các ví dụ trực quan vẫn sử dụng phiên bản
Lumen và Prism đã phát hành trong lockfile của trang web.

## Viết một trang tài liệu hữu ích {#write-a-useful-page}

Nêu rõ kết quả đạt được và các điều kiện tiên quyết trước tiên. Sử dụng tên tệp đầy đủ
cho các ví dụ có thể chạy được và gắn nhãn trích đoạn cho các đoạn mã trích dẫn. Giải thích
các giá trị cấu hình mặc định, lỗi, hành vi vòng đời và bước vận hành tiếp theo tại những
nơi chúng ảnh hưởng đến người đọc.

- Sử dụng kiểu viết hoa chữ cái đầu câu (sentence case), ghi rõ ngôn ngữ cho khối mã và dùng liên kết tương đối.
- Chỉ giữ lại các tham chiếu bên thứ ba có liên quan đến phần phụ thuộc hoặc tích hợp thực tế.
- Sử dụng tên ví dụ trung lập và các tên miền ví dụ dành riêng.
- Liên kết đến các đường dẫn mã nguồn công khai mà một bản checkout mới có thể phân giải được.
- Đánh dấu các đề xuất là **Design RFC** và phân biệt rõ chúng với các API đã phát hành.
- Thêm trang vào `src/data/sidebars.json` để người đọc có thể tìm thấy.

## Thay đổi mã nguồn {#change-the-code}

Tuân thủ các quy ước hiện có của gói và hướng dẫn của kho lưu trữ. Trong quá trình tái cấu trúc,
hãy xóa bỏ các phần triển khai đã bị thay thế, các alias và những nơi gọi chúng trong cùng một
thay đổi. Cập nhật đồng bộ các export công khai, bài kiểm thử và tài liệu, đồng thời ghi chép
hướng dẫn chuyển đổi khi hợp đồng công khai thay đổi. Đối với bản sửa lỗi, hãy bổ sung một bài
kiểm thử hồi quy (regression test) kiểm tra đúng hành vi từng gặp lỗi.

Giữ tường minh các câu lệnh import chỉ dành cho kiểu dữ liệu (type-only import) và sử dụng
phần mở rộng `.js` cho các câu lệnh ESM import tương đối. Sử dụng cấu hình lint và định dạng
mã của kho lưu trữ.

## Gửi một thay đổi {#submit-a-change}

Mở một pull request tập trung vào một vấn đề trong kho lưu trữ bạn đã chỉnh sửa. Mô tả
vấn đề, hành vi kết quả và các bước kiểm tra bạn đã thực sự chạy. Liên kết PR tài liệu
liên quan khi mã nguồn và tài liệu hướng dẫn cần thay đổi cùng nhau.

Sử dụng tiêu đề theo chuẩn conventional commit mang tính mô tả rõ ràng, chẳng hạn như
`fix(titan-cache): invalidate tagged entries` hoặc
`docs(netron): explain HTTP startup`.

## Quy trình phát hành {#release-process}

Repository sử dụng Xec làm engine kịch bản (scripting engine). Chạy các công thức đã được commit thông qua CLI được ghim phiên bản khi cài đặt bằng `pnpm install --frozen-lockfile`; `pnpm release` là cùng một điểm vào với `pnpm exec xec release`. Không cần thiết lập trình xuất bản tạm thời hay môi trường shell cá nhân nào.

Phần triển khai nằm trong `.xec/commands/`: `release`, `release-build`, `check-packages`, `reproduce` và `update`. Chúng đăng ký các tùy chọn, đối số và lệnh con cập nhật trực tiếp với Xec; không có bộ phân tích đối số thứ hai hay kịch bản phát hành thay thế nào. Hãy dùng `pnpm exec xec release --help`, `pnpm exec xec update --help`, hoặc `--help` của một lệnh con cụ thể. Các tùy chọn không hợp lệ, đối số thừa và các thao tác phát hành xung đột nhau sẽ thất bại trước khi hành động được thực thi.

Từ nhánh `main` sạch, chọn một `VERSION` ổn định chưa được sử dụng và ghi lại các thay đổi dưới mục `## [Unreleased]` trong `CHANGELOG.md`. Kiểm tra danh mục gói và kế hoạch.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

Lần chạy thử (dry run) kiểm tra thẻ từ xa (remote tag) và tính khả dụng của gói mà không giữ chỗ phiên bản. Để phát hành hoàn chỉnh, người xuất bản được chỉ định sẽ chạy lệnh tiếp theo trên máy chủ vận hành. **Thao tác này sẽ đẩy mã nguồn và một thẻ (tag), xuất bản các gói và tạo bản phát hành GitHub.** Các dịch vụ đang chạy sẽ không bị ảnh hưởng.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` yêu cầu chuẩn bị bản dựng Linux trên GitHub và chờ các tác vụ CI mã nguồn bắt buộc trên đúng commit đó. Xec xác minh lô đã niêm phong và thẻ trước khi trình xuất bản cục bộ có thể tải lên. Biên nhận `complete: true` cuối cùng được tạo sau các bước kiểm tra gói lưu trữ, phiên bản, bản sửa đổi Git và ghi chú phát hành. `--published` so sánh siêu dữ liệu registry công khai với thẻ GitHub và danh mục gói một cách độc lập với các gói lưu trữ cục bộ.

### Chuẩn bị cục bộ {#prepare-a-release-locally}

Để chuẩn bị cục bộ riêng và xuất bản sau đó, hãy bắt đầu từ chính xác commit mã nguồn gốc.

```sh
pnpm exec xec release <version> --prepare
```

Lệnh này commit các phiên bản công khai đã đồng bộ, dựng và kiểm tra các gói lưu trữ trong một bản xuất mã nguồn cô lập, và tạo một thẻ chú thích (annotated tag) cục bộ sau khi bước kiểm định phía người dùng đạt yêu cầu. Quá trình xuất bản sử dụng các gói lưu trữ đã được chấp nhận đó. Việc so sánh bản dựng độc lập, CI và chuyển đổi/hoàn tác native thuộc về bước đánh giá năng lực runtime riêng biệt bên dưới; việc xuất bản lên npm không yêu cầu đánh giá đó hay kích hoạt một bản cài đặt.

Bên tạo bản dựng (producer) dựng và đóng băng runtime của mình một lần. Xec đóng gói mỗi gói công khai một lần, bổ sung thông tin xuất xứ mã nguồn chính xác, xác thực nó (bao gồm các source map tự chứa bên trong gói lưu trữ đã đóng gói) và giữ lại lô bất biến kết quả trước khi thực hiện kiểm định phía người dùng. Các bước kiểm tra phía người dùng đọc trực tiếp cùng các byte lưu trữ đó; chúng không bao giờ đóng gói lại bản thay thế. Hợp đồng này yêu cầu Xec Ops đã xuất bản. Đối với Omnitron 0.4.49, workspace và CLI ghim các gói Xec tương thích trong `^0.13.11`. Hãy giữ nguyên lockfile đã commit.

Nếu bước kiểm định không đạt, hãy lặp lại `--prepare` từ cùng một commit sạch và cùng các đầu vào. Xec xác minh `producer.json` và mọi gói lưu trữ, sau đó chạy bước kiểm định trong một bản chụp chỉ chứa mã nguồn mới. Nó cài đặt các công cụ xác minh nhưng không dựng lại bên tạo bản dựng. Tệp `release.json` cuối cùng chỉ được ghi sau khi bước kiểm định và dọn dẹp thành công. Đầu vào bị thay đổi hoặc gói lưu trữ bị hỏng sẽ bị từ chối rõ ràng, chứ không phải là một lần trượt cache âm thầm kích hoạt một bản dựng khác.

Bước đánh giá năng lực runtime xác minh bản dựng đầu tiên đã được chấp nhận và thực hiện thêm một bản dựng nữa từ một bản checkout mới và cài đặt đóng băng. Do đó, quá trình chuẩn bị và đánh giá năng lực runtime sử dụng tổng cộng hai bản dựng sạch độc lập. Cả hai sử dụng cùng một commit, phiên bản Node, nền tảng, kiến trúc, pnpm được ghim và chính sách dựng, với việc đọc build-cache bị tắt. Môi trường được thay thế tường minh thay vì phủ chồng lên: các thiết lập hệ thống/công cụ/cache bắt buộc và các đầu vào Vite công khai được chọn lọc; quyền hạn daemon và thông tin xác thực Turbo xung quanh bị loại trừ. Biên nhận gắn kết giá trị băm (digest) của môi trường và cấu hình, lockfile đóng băng và bao đóng driver Xec đã cài đặt mà không ghi lại giá trị thông tin xác thực. `NODE_OPTIONS` có thể đặt các giới hạn tài nguyên và chẩn đoán, nhưng không được chèn các trình tải (loader) bên ngoài vào bên tạo bản dựng. Cả hai bên tạo bản dựng đều chạy các bản dựng phụ thuộc đang chờ theo chính sách pnpm đã commit mà không khôi phục cache tác dụng phụ native. Runtime đã niêm phong, Console và các gói lưu trữ đã chuẩn hóa phải khớp nhau. Bằng chứng chuẩn bị bị thiếu, bị thay đổi hoặc không tương thích sẽ dừng quá trình đánh giá. Các tác vụ CI và native vẫn thực hiện các bản dựng theo mục tiêu riêng của chúng. Cổng kiểm tra độc lập `pnpm check:reproducibility` thực hiện hai bản dựng mới khi không có bản chuẩn bị nào được cung cấp.

Trong mỗi bản dựng workspace, `pnpm build` chạy `scripts/ci/workspace-build.mjs`, yêu cầu `build` và `build:titan` trong cùng một đồ thị Turbo và xác minh các tác vụ đã lên kế hoạch cùng các mã băm đầu vào đối chiếu với `.turbo/runs/*.json`, nhờ đó các điều kiện tiên quyết dùng chung chỉ chạy một lần trong khi thứ tự đã khai báo của chúng vẫn được đảm bảo. `pnpm exec xec verify --ci --serial` chạy bộ kiểm tra xác minh với `--concurrency=1` và `--workspace-concurrency=1` khi cần cô lập trên các máy dựng bị giới hạn tài nguyên. Tác vụ kiểm thử toàn bộ workspace hoàn tất bản dựng đó trước khi chạy `pnpm test:ci --only` với `TURBO_FORCE=true`: mọi bài kiểm thử gói thông thường đều thực thi mà không khôi phục kết quả đã cache, và các điều kiện tiên quyết cho bản dựng của nó đã có sẵn. Lệnh dành cho lập trình viên thông thường `pnpm test:ci` vẫn tự dựng các điều kiện tiên quyết. Những thay đổi này loại bỏ công việc trùng lặp; thời gian phát hành thực tế phụ thuộc vào các lượt chạy cục bộ và từ xa đã hoàn tất.

Tác vụ kiểm tra tính tái lập trên CI cài đặt chính workspace đóng băng này trước khi chạy `pnpm check:reproducibility`, lệnh này gọi engine Xec đã ghim. Một runner mới không phụ thuộc vào Xec cài đặt toàn cục hay đầu ra bản dựng của tác vụ khác.

Chạy đánh giá năng lực runtime cho quá trình chuyển đổi của một bản cài đặt được quản lý:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` chỉ đẩy chính xác nhánh mã nguồn cho CI; bỏ qua cờ này khi việc xuất bản Git được xử lý riêng. Quá trình so sánh bản dựng độc lập, CI và chuyển đổi/hoàn tác native chạy đồng thời. `.xec/release-policy.mjs` chọn bộ thực thi CI và các phiên bản Node chính xác. Repository này sử dụng GitHub Actions; việc triển khai ứng dụng không bắt buộc dùng GitHub.

Quá trình đánh giá gắn kết mọi kết quả với commit ứng viên, backend trước đó, chính sách và phiên bản Node dùng để dựng. Nó yêu cầu tất cả các tác vụ CI đã cấu hình cùng quá trình chuyển đổi và hoàn tác native trên mọi phiên bản Node đã cấu hình. Các bước kiểm tra này là điều kiện thông qua cho các bản cập nhật runtime; chỉ riêng kiểm định npm là chưa đủ để đáp ứng. Phản hồi điều phối workflow bị thất lạc sẽ được đối soát thông qua ý định đã lưu; việc lặp lại lệnh sẽ không gửi một yêu cầu trùng lặp. Một lượt chạy native thất bại vẫn giữ trạng thái thất bại. Hãy kiểm tra nó trước khi thử lại lượt chạy GitHub một cách tường minh; Xec sẽ theo dõi lần thử mới của nó khi quá trình đánh giá được tiếp tục.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Bằng chứng chuẩn bị được lưu giữ tại `.release-artifacts/qualification/<commit>/preparation/`: tệp `BUILD.json` của runtime ghi nhận quá trình tạo dựng, trong khi `PREPARATION.json`, `sdk/` và `sdk-inventory.json` chỉ được hoàn tất sau khi Xec đã niêm phong lô được chấp nhận. Chỉ riêng `BUILD.json` không phải là bằng chứng kiểm định phía người dùng hay thẩm quyền xuất bản. Thư mục đánh giá năng lực lưu giữ `qualification.json` kèm bằng chứng của từng giai đoạn, cộng với `QUALIFICATION.json`, runtime và các gói lưu trữ SDK của bản dựng độc lập đã được chấp nhận. Khi tiếp tục lại (resume), các giai đoạn đã hoàn thành sẽ được xác minh lại và tái sử dụng. Một thư mục bản dựng dở dang không phải là biên nhận hoàn thành. Chạy lại `--qualify` sẽ tiếp tục quá trình đánh giá năng lực runtime này; nó không xuất bản các gói.

`pnpm exec xec release <version> --status` kiểm tra các gói lưu trữ npm đã được chấp nhận và biên nhận xuất bản mà không dựng lại, không điều phối workflow hay thay đổi biên nhận. Lệnh này báo cáo mức độ sẵn sàng xuất bản, không phải mức độ sẵn sàng kích hoạt runtime.

CI native giữ lại các runtime Linux thực tế đã được kiểm thử. Xec tải chúng về, xác minh mã nguồn, lượt chạy, lần thử, checksum gói lưu trữ và giá trị băm runtime, rồi giải nén chúng bằng trình xác thực gói lưu trữ của Omnitron. Để sử dụng ổ đĩa dựng bên ngoài, hãy đặt bản checkout phát hành, thư mục tạm và cache trình quản lý gói trên ổ đĩa đó. Trên Unix, Xec yêu cầu `.release-artifacts` và thư mục phiên bản của nó phải là các thư mục thực thuộc sở hữu của người vận hành phát hành với quyền `0700`. Hoàn tất từ bản checkout đó với `origin` trỏ tới repository của dự án.

Quá trình chuẩn bị gói kiểm thử đồng thời CLI và Netron React, toàn bộ SDK công khai và riêng Lumen. Các bước kiểm tra SSR, MCP và trình duyệt của Lumen sử dụng gói đã cài đặt cùng các gói phụ thuộc tùy chọn của nó. Kiểm tra `release.json`, các giá trị băm SHA-512 và `NOTES.md` dưới `.release-artifacts/<version>/<commit>/`.

Xuất bản lô đã niêm phong:

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

Quá trình xuất bản xác minh danh mục gói lưu trữ đã được chấp nhận, các biên nhận chính thức của bên tạo bản dựng và bước kiểm định, commit mã nguồn, công thức, chính sách và lockfile phụ thuộc. Thiếu bước kiểm định, dọn dẹp chưa hoàn tất hoặc bằng chứng bị thay đổi sẽ ngăn việc xuất bản. Quá trình này không lặp lại việc dựng, kiểm tra phía người dùng hay băm cây runtime; tiến trình xuất bản có thể sử dụng một phiên bản Node hoặc môi trường khác với bên tạo bản dựng đã ghi nhận.

Chỉ trình xuất bản được quản lý mới có thể tải lên các gói lưu trữ đã niêm phong. Workflow GitHub tải xuống các gói phụ thuộc ẩn danh và không thể xuất bản. Người vận hành cục bộ cần bản đẩy CI mã nguồn thành công cho chính xác bản sửa đổi trên `main`, ngay cả đối với một lô được chuẩn bị riêng.

### Truy cập registry và khôi phục {#browser-approval-for-a-package-batch}

Hãy giữ lại commit phiên bản gốc, annotated tag và thư mục `.release-artifacts/`.
Sử dụng `pnpm exec xec release "$VERSION" --status` để xác định những phần
còn lại.

| Quan sát | Bước tiếp theo |
| --- | --- |
| `waiting-for-preparation` | Lặp lại lệnh `--ship --managed-registry` ban đầu trên cùng commit để định vị yêu cầu GitHub đã ghi nhận. |
| `awaiting-acceptance` | Lặp lại `--prepare` cho bước chuẩn bị cục bộ. Xec tái sử dụng các gói lưu trữ đã niêm phong. |
| `prepared` | Dùng `--finish --managed-registry`. Xec kiểm tra toàn bộ lô trước khi đẩy tag. |
| `partial-publication` | Kiểm tra các biên nhận tải lên gốc. Sau khi giải quyết mọi điểm chưa chắc chắn, dùng `--resume --managed-registry` với đúng remote tag. |
| `registry-receipts-complete` | Xác minh `--published`. Khôi phục bản phát hành GitHub riêng nếu bị thiếu. |

Một lần tải lên chưa chắc chắn kết quả có thể đã thành công rồi. Hãy xác nhận
phiên bản đã lưu trữ với người vận hành registry trước khi tiếp tục. Giữ nguyên
nhật ký (journal). Việc tải lên lần thứ hai để thử nghiệm là không an toàn.

Để khôi phục một bản phát hành GitHub bị thiếu, hãy đặt `CHECKOUT` trỏ tới thư mục
gốc của một bản checkout sạch từ tag gốc cùng với các gói lưu trữ, ghi chú và
biên nhận ban đầu của nó. Trình điều khiển hiện tại sẽ xác minh tag cùng các gói
lưu trữ đã tải xuống và có thể tạo bản phát hành GitHub. Nó không thể tải gói lên
hoặc thay đổi một bản phát hành đã tồn tại.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Sửa bản nháp chưa gửi {#correct-an-unsubmitted-draft}

Nếu quá trình thẩm định phát hiện lỗi sau bước chuẩn bị cục bộ, hãy giữ nguyên
commit đã chuẩn bị trong một bản checkout sạch của cùng repository cùng với các
gói lưu trữ gốc của nó. Commit bản sửa lỗi trên `main`, sau đó chạy
`pnpm exec xec release <version> --supersede <old-checkout>` từ `main`.
Xec sẽ xác minh các tạo phẩm đã niêm phong cũ, từ chối nếu có bất kỳ nhật ký
xuất bản hoặc remote tag nào, và lưu giữ đối tượng annotated dưới
`refs/release-attempts/` trước khi xóa local tag cũ bằng cơ chế compare-and-swap.
Nó không bao giờ thay đổi phiên bản npm hay tham chiếu từ xa. Sau đó lặp lại
bước chuẩn bị trên commit mới. Một bản phát hành đã được gửi phải tiếp tục với
đúng các byte ban đầu của nó hoặc sử dụng một phiên bản mới.

### Cập nhật controller được quản lý {#managed-controller-updates}

Xec điều phối quá trình cập nhật thông qua API vòng đời hiện có của Omnitron.
Daemon nắm quyền kiểm tra vai trò, ghim runtime bất biến, khóa thao tác, tiến độ
và rollback. Xec không dừng dịch vụ qua SSH hay tự triển khai một trình quản lý
tiến trình khác.

Từ bản checkout đã đạt chuẩn, hãy chuẩn bị các node từ xa đã đăng ký được chọn
cho một phiên bản phát hành đã xuất bản:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

Công thức này nhập các native runtime được giữ lại, chuẩn bị sẵn (stage) các
biến thể khớp và trả về kế hoạch Omnitron bền vững. Nó không kích hoạt chúng.
Hãy xem xét kế hoạch đó cùng tác động của nó trước khi áp dụng (truyền
`--release <version>` cho khớp với kế hoạch đã xem xét, kèm `--managed-registry`
khi kéo từ managed registry):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Để thẩm định một phiên bản đã xuất bản hoặc lấy runtime của một commit trước khi
lập kế hoạch, hãy dùng `pnpm exec xec update qualify <version>` hoặc
`pnpm exec xec update fetch <commit>`.

Một thao tác bị chặn hoặc chưa chắc chắn kết quả vẫn giữ lại biên nhận và trả
về mã thoát khác 0 kèm lý do từ controller. Việc không tương thích migration đòi
hỏi một bước chuyển đổi cơ sở dữ liệu riêng biệt; công thức không bỏ qua sự từ
chối đó.

Dùng `--request-id <uuid>` để tái sử dụng một yêu cầu lập kế hoạch đã biết. Sau
khi bị mất phản hồi kích hoạt, hãy kiểm tra hoặc đối soát ID đó; tuyệt đối không
chạy lại kích hoạt một cách mù quáng. Một runtime đã được thẩm định từ trình dựng
khác có thể được cung cấp qua `--runtime <directory>`. `--cli <executable>` chọn
CLI của fleet controller.

Đối với một lô phát triển cục bộ đã hoàn thành, hãy dùng lệnh local-sync gốc
(hoặc `local-auto` khi phạm vi stack cục bộ không thay đổi):

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

Bước chuẩn bị trả về bản xem xét về trình giám sát (supervision), Console và các
lựa chọn stack cục bộ chính xác. Việc áp dụng digest có thể khởi động lại các ứng
dụng đó; hãy xem xét phạm vi và các giới hạn khôi phục trước. Sau khi bị gián
đoạn, hãy kiểm tra trạng thái. Nếu ứng viên đã phục vụ trạng thái được xem xét,
hãy dùng `local-sync --review <sha256> --reconcile`; lệnh này ghi nhận việc chấp
nhận đầy đủ mà không khởi động lại bất kỳ thành phần nào. Yêu cầu khôi phục bằng
`local-sync --review <sha256> --rollback` khi cần. Một quan sát chấp nhận đã hết
hạn vẫn ở trạng thái chưa xác nhận và tự nó không cấp phép cho một lần khởi động
lại khác. Đặt `OMNITRON_DEV_CACHE` hoặc dùng `--cache-dir` để giữ lại các bản dựng
đã xác minh giữa các lô. Việc kiểm tra trạng thái, đối soát và khôi phục đều tái
sử dụng bằng chứng được lưu giữ và không bắt đầu quá trình dựng mới. Các lệnh cục
bộ hỗ trợ bao gồm `local-stage` (chuẩn bị sẵn các tạo phẩm ứng viên mà không áp
dụng), `local-cleanup` (`--status` để kiểm tra bộ nhớ đệm dựng, hoặc
`--installed --status` và `--installed --review <sha256>` để loại bỏ các runtime
đã cài đặt không còn được tham chiếu dưới `$OMNITRON_HOME/runtime/releases/` trong
khi vẫn bảo vệ 5 phiên bản mới nhất, các cây thư mục được chạm tới gần đây, và
các tham chiếu đang hoạt động/rollback/Docker), `revalidate` (chạy
`stack revalidate --checkout-restart` thông qua một CLI `--reader-commit` đã niêm
phong), `reattest` (xác nhận việc khởi chạy bảo toàn của một dự án cục bộ; cả
`reattest` và `local-auto` đều chấp nhận commit tiêu thụ SHA-1 hoặc SHA-256 đầy
đủ khớp với định dạng đối tượng của repo trong khi `--reader-commit` và các commit
framework vẫn là SHA-1 40 ký tự), và `local-sync --reserve-console` /
`--discard-console` để quản lý việc giữ chỗ container Console. Các commit cục bộ
sạch sẽ tái sử dụng cây `node_modules` đóng băng đã xác minh dưới
`.runtime-build.lock`, trong khi quá trình kiểm tra dung lượng dựng lấy mẫu dung
lượng trống mỗi 2 giây (bao gồm tự động phát hiện ổ đĩa nền cho disk-image trên
macOS; nâng ngưỡng sàn dung lượng 1/64, được giới hạn trong khoảng 1–8 GiB, bằng
`OMNITRON_DEV_CACHE_RESERVE_MIB`).

Đối với triển khai Linux không cần giám sát và thay thế hệ thống máy chủ lạnh
A→C trực tiếp, hãy dùng các lệnh triển khai hợp nhất và trình tạo launcher:

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
```

`xec update deploy` xử lý `kind: 'platform'` (chuyển đổi Linux A→C trực tiếp),
`kind: 'owner'` (`ownerAdapter` do dự án cung cấp kèm bảo trì ingress máy chủ),
và các chính sách stack đã đăng ký (`stackAuto`). `xec host-client` ghi một
launcher có quyền `0700` để hạ quyền root thông qua `runuser` nhằm chạy CLI của
tài khoản dịch vụ đã đăng ký.

Đối với chuyển đổi chỉ dành cho backend, các lệnh riêng biệt dưới đây sẽ bảo
toàn execution owner. Xec chạy Node và CLI riêng của ứng viên đã niêm phong để
các bước kiểm tra tiếp nhận hiểu được yêu cầu của nó; `--cli` không thể thay thế
bằng một CLI cũ hơn cho các thao tác kiểm tra/áp dụng cục bộ này:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Các lệnh này giữ nguyên execution owner. Một chuyển đổi bắt buộc đối với owner,
guardian hoặc schema sẽ được Omnitron báo cáo và phải tuân theo kế hoạch đã xem
xét riêng của nó; nó không bao giờ bị gộp ngầm vào một bản cập nhật backend. Việc
cập nhật container Console cũng là một thao tác dịch vụ riêng biệt khi cấu hình
triển khai của nó yêu cầu.

Quá trình diễn tập CI thực thi việc phát hành thông qua chính Xec CLI thực tế
đối với một loopback registry. Nó bao gồm xuất bản một phần, hiển thị chậm trễ,
xung đột digest và các Git ref chính xác. Các bài kiểm tra thẩm định bao phủ các
job thất bại và bị bỏ qua, mất phản hồi điều phối, tiếp tục bản dựng và bằng
chứng chưa hoàn chỉnh. Các bài kiểm tra cập nhật xác minh rằng việc lập kế hoạch
không thể kích hoạt backend và việc kích hoạt chưa chắc chắn không bị lặp lại.

## Báo cáo sự cố {#report-a-problem}

Hãy đính kèm phiên bản các gói, phiên bản Node.js, hệ điều hành, hành vi kỳ vọng,
hành vi quan sát được và ví dụ tái hiện tối giản trong một
[issue mã nguồn](https://github.com/omnitron-dev/omni/issues/new).
Báo cáo các vấn đề về tài liệu tại
[repository trang web](https://github.com/omnitron-dev/website/issues/new).
Đối với báo cáo bảo mật, hãy tuân theo [chính sách bảo mật](./security.md).

Mọi đóng góp đều tuân theo giấy phép MIT của dự án.
