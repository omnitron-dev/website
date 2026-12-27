---
sidebar_position: 1
id: "vi/community/contributing"
slug: "/vi/docs/community/contributing"
title: "Đóng góp"
description: "Thiết lập kho mã nguồn hoặc kho tài liệu và kiểm chứng một thay đổi tập trung."
locale: "vi"
canonicalId: "community/contributing"
canonicalSha256: "8726291470933d8a"
---

# Đóng góp {#contributing}

Omnitron duy trì hai kho mã nguồn công khai:

| Kho mã nguồn | Nội dung |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Runtime, các gói, supervisor, CLI và web console |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Trang tài liệu này |

Mỗi kho mã nguồn có manifest gói và lockfile riêng. Hãy chọn vị trí lưu trữ
độc lập cho từng kho. Các bước kiểm tra nguồn tài liệu nhận đường dẫn đến một
bản checkout Omni được lấy riêng dưới dạng đối số tường minh; trang web không
tự phát hiện từ thư mục cha. Hãy thay thế các đường dẫn tuyệt đối mẫu bên dưới
bằng đường dẫn của bạn.

## Làm việc với runtime {#work-on-the-runtime}

Hãy sử dụng các [yêu cầu đối với runtime](../getting-started/installation.md#prerequisites) cho các gói bạn build và phiên bản pnpm được khai báo trong `package.json` của workspace.
Docker là bắt buộc đối với các bài kiểm thử sử dụng dịch vụ bên ngoài. Hãy [kiểm tra quyền truy cập gói](../getting-started/package-registry.md#access) trước khi cài đặt. Dự án định tuyến các gói nền tảng và các dependency bên thứ ba thông qua registry của Omnitron. Việc cài đặt thông thường không cần tài khoản.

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
Các fixture máy chủ vẫn giữ cấu hình nghiêm ngặt của backend, với cơ chế phân giải
module do Vitest sử dụng. `pnpm -F @omnitron/console typecheck` kiểm tra phần triển khai
trên trình duyệt và tất cả các bài kiểm thử Console dựa trên cùng các hợp đồng Prism và
trình duyệt. Các lệnh này chạy trong job typecheck của CI trên workspace.
Một bài kiểm thử thực thi thành công cũng phải thỏa mãn các kiểu công khai hiện tại của nó;
không che giấu các trường fixture lỗi thời hoặc bằng chứng bị thiếu bằng ép kiểu.

Truyền trực tiếp đường dẫn bài kiểm thử vào các script pnpm, ví dụ:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

Lệnh `pnpm test` ở thư mục gốc chạy bộ kiểm thử của workspace. `pnpm test:ci` khởi động một
dự án Compose chuyên biệt, chạy bộ kiểm thử đó và xóa các tài nguyên kiểm thử bất kể
thành công hay thất bại. CI chạy toàn bộ bộ kiểm thử bên cạnh các cổng kiểm soát phát hành
và bảo mật chuyên sâu; việc vượt qua một cổng kiểm soát tập trung không thay thế cho lần chạy đầy đủ.
Đối với các bài kiểm thử cục bộ lặp lại, hãy sử dụng `pnpm test:up` và `pnpm test:down`. Các bộ kiểm thử
dựa trên Redis cũng sử dụng hạ tầng kiểm thử thật trong CI. `USE_MOCK_REDIS=true` là chế độ
chỉ dành cho unit test được bật tường minh; khi Redis không khả dụng, hệ thống sẽ không âm thầm chọn chế độ này.
Đọc [Kiểm thử](../testing/index.md) để nắm rõ sự khác biệt giữa kiểm thử đơn vị,
kiểm thử tích hợp và kiểm thử đa runtime.

## Cập nhật đồng bộ các dependency {#update-dependencies-together}

Cập nhật các manifest và lockfile trong một bản checkout tách biệt, sau đó build và kiểm thử
trước khi thay đổi một bản triển khai đang chạy. Sử dụng phiên bản trình quản lý gói được ghim trong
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

Xem xét kỹ các đợt nâng cấp phiên bản chính và các dải phiên bản peer. Một override bảo mật
bắc cầu qua phiên bản chính cần được kiểm tra tính tương thích đối với API tiêu thụ thực tế;
chỉ thay đổi cách phân giải không chứng minh được tính tương thích. Giữ nguyên các bước kiểm tra
chuỗi cung ứng của trình quản lý gói và rà soát các ngoại lệ theo từng phiên bản. Chạy kiểm tra
cho các luồng runtime, trình duyệt và CLI bị ảnh hưởng.

Workspace sử dụng bố cục pnpm dạng hoisted được khai báo trong `pnpm-workspace.yaml`.
Cấu hình này kích hoạt các tệp lưu trữ `bundledDependencies` chuẩn cho chuỗi công cụ trích xuất KB:
`ts-morph` và cây dependency của nó được đóng gói từ lockfile đã kiểm thử. Điều này giữ lại
bản triển khai glob đã sửa lỗi trong gói được xuất bản. Phía tiêu thụ tự chọn bố cục cài đặt
của riêng họ và không cần các override của workspace Omnitron. Cài đặt lại bằng
`pnpm install --frozen-lockfile` khi thay đổi bố cục workspace; cấu hình trình quản lý gói
cục bộ không được ghi đè bố cục đã được theo dõi.

Workspace cài đặt trình biên dịch TypeScript 7 gốc dưới tên `@typescript/native`
và Compiler API tương thích hiện tại dưới tên `typescript` thông qua npm alias
`@typescript/typescript6`. `tsc` sử dụng trình biên dịch gốc; ESLint và các công cụ
dựa trên API sử dụng gói tương thích. Cả hai đều là công cụ phát triển, không phải
yêu cầu runtime cho ứng dụng.

`pnpm check:packages` đóng gói mọi workspace công khai và xác minh rằng tất cả
export, kiểu và điểm vào lệnh được khai báo đều tồn tại trong tệp lưu trữ. CI chạy lệnh này sau
khi build. Thêm `--install-consumer /absolute/new/directory` để kiểm thử các tệp lưu trữ
trong ba môi trường cài đặt độc lập. Runtime CLI và Lumen mỗi thành phần sử dụng lệnh
`npm install` thông thường. Bộ SDK đầy đủ cài đặt từ một lockfile mới bằng `npm ci`.
Mỗi môi trường cài đặt đều xác minh các tệp lưu trữ và kiểm tra bảo mật các production dependency của nó.
Quá trình chuẩn bị phát hành yêu cầu bước kiểm tra bảo mật đó cùng các kiểm tra runtime công khai,
bao gồm trích xuất TypeScript và thao tác ghi/đọc journal SQLite. Bước kiểm tra bảo mật không khả dụng
hoặc có lỗ hổng được báo cáo sẽ làm thất bại quá trình chuẩn bị; kết quả kiểm tra sạch ở workspace không thể thay thế
cho bước kiểm tra phía người dùng tiêu thụ này.

Khi một thư viện nhúng một development dependency, hãy liệt kê tên chính xác của nó trong
`package.json#tsup.noExternal` và sử dụng danh sách đó trong bản build tsup. Bước kiểm tra
mã nguồn chấp nhận đầu vào build đó; bước kiểm tra tệp lưu trữ sẽ từ chối một lệnh import JavaScript hoặc
khai báo kiểu vẫn yêu cầu gói đó trên máy của người tiêu dùng.

Netron React cung cấp cả khai báo ESM và CommonJS. Gói kiểm thử
sử dụng hỗ trợ `require(esm)` gốc của Node.js 22.12+ cho các điều kiện điểm vào CommonJS
của nó. Xác thực các ứng dụng tiêu thụ trên cùng các artifact gói và đảm bảo Titan
phân giải về một thực thể duy nhất cho mỗi ứng dụng. Giữ lại lockfile, artifact
và ảnh chụp trạng thái trước đó để khôi phục khi cần. Một thử nghiệm bất biến ghim
runtime cũ hơn cần có một bản đăng ký riêng cho môi trường đã nâng cấp;
việc thay thế các mã băm đã ghi nhận của nó sẽ làm thay đổi thử nghiệm thay vì tái tạo lại nó.

Workspace Omnitron ghim Xec trong manifest gốc của mình. Các manifest gói và lockfile đã commit
xác định từng dependency cùng tính toàn vẹn của nó. Cấu hình workspace khai báo các override và bản vá.
Kiểm tra bản phát hành đã gắn thẻ khi tái tạo các bản build cũ hơn, bao gồm mọi tệp lưu trữ được ghi nhận dưới `vendor/`.
Chạy các bước kiểm tra dependency và kiểm tra gói tiêu thụ khi cập nhật các đầu vào này;
không thêm cơ chế truyền tải SSH thứ hai vào Omnitron.

Từ Omnitron 0.4.13, việc khôi phục bản sao lưu yêu cầu hợp đồng quyền sở hữu thực thi
của Xec Core 0.13.2. Quá trình chuẩn bị phát hành kiểm tra cả dependency ứng dụng được khai báo
và gói đã cài đặt trước khi thay đổi phiên bản hoặc bắt đầu build. Các bản build cô lập cục bộ
lặp lại bước kiểm tra đó sau khi chạy frozen install.
Khi cập nhật hợp đồng đó, hãy xuất bản gói Xec bắt buộc và cập nhật
lockfile trước khi chuẩn bị; một hợp đồng bị thiếu sẽ báo lỗi tường minh. Các tệp lưu trữ đã niêm phong hiện có vẫn có thể được kiểm tra hoặc xuất bản
mà không cần build lại chúng. Trình điều khiển kho mã nguồn vẫn là CLI đã xuất bản được ghim;
một bản Xec nhị phân được build cục bộ không thể thay thế cho một hợp đồng runtime đã xuất bản bắt buộc.

Bên tiêu thụ phát triển dựa trên mã nguồn Omnitron có thể sử dụng các dependency `link:`
tương đối trỏ vào một bản checkout duy nhất. Giữ cho các manifest và override workspace của bên đó
đồng nhất với nhau. Trình tạo bản phát hành tái tạo bố cục đó bằng các bản clone Git sạch
và kiểm tra xem mọi liên kết framework có phân giải vào bản clone đã chọn hay không. Lockfile của pnpm 12
chứa các tài liệu YAML riêng biệt cho công cụ và gói ứng dụng;
công cụ phát hành đọc đồ thị importer ứng dụng xuyên suốt các tài liệu đó.

## Làm việc với tài liệu {#work-on-the-documentation}

Clone trang web vào một thư mục bạn chọn. Không cần có bản checkout Omni
để cài đặt, xem trước hoặc build trang web bằng trình kết xuất đã phát hành của nó:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

Máy chủ phát triển sẽ in ra URL cục bộ của nó. Chạy các bước kiểm tra sau từ
thư mục gốc của kho tài liệu trước khi gửi thay đổi:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

Bản build production sẽ từ chối các liên kết trang và anchor bị hỏng. Kiểm thử chức năng tìm kiếm
trên bản build production bằng `pnpm serve`; chỉ mục tìm kiếm cục bộ được
tạo ra trong quá trình build.

Các bước kiểm tra danh mục nguồn còn cần phiên bản mã nguồn Omni được ghi trong
`src/data/api-index.json`. Đối với thay đổi chỉ sửa văn bản, các lệnh sau sẽ tạo
một bản checkout mã nguồn riêng tại phiên bản đó. Chạy chúng từ thư mục gốc của trang web
và chọn một thư mục đích chưa dùng cho `OMNI_SOURCE_DIR`; thư mục này không cần chung thư mục cha
với trang web:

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
`pnpm check:source "$OMNI_SOURCE_DIR"` từ thư mục gốc của trang web.

Các bước kiểm tra này đối chiếu danh mục, lệnh CLI, subpath của gói, giá trị mặc định,
tên dịch vụ và độ bao phủ catalog với mã nguồn. Chúng cũng xác minh chỉ mục API đã tạo
dựa trên đúng commit của bản checkout đó. Chúng không đảm bảo mọi ví dụ trong tài liệu
đều chạy được; hãy trực tiếp thực thi các ví dụ bạn thay đổi.

Khi viết tài liệu cho các API công khai mới hơn, đặt `OMNI_SOURCE_DIR` trỏ đến bản checkout nền tảng
sạch, đã commit chứa các thay đổi đó. Từ thư mục gốc trang web, chạy
`pnpm docs:api "$OMNI_SOURCE_DIR"` và rà soát chỉ mục được tạo cùng với các thay đổi hướng dẫn.
Push đúng commit Omni đó trước khi push trang web: CI sẽ checkout commit đó
trước khi xác minh tài liệu, và các liên kết khai báo đều trỏ đến nó. Một phiên bản mã nguồn chưa xuất bản
sẽ thất bại khi checkout với lỗi `upload-pack: not our ref`; hãy push mã nguồn đã rà soát và chạy lại
kiểm tra mà không thay đổi mã ghim. Trình kết xuất trang và các ví dụ chạy trực tiếp vẫn
sử dụng các phiên bản Lumen và Prism đã phát hành trong lockfile của trang web.

## Viết một trang tài liệu hữu ích {#write-a-useful-page}

Nêu kết quả đạt được và các điều kiện tiên quyết trước tiên. Sử dụng tên tệp đầy đủ cho
các ví dụ có thể chạy được và gắn nhãn rõ đoạn trích là đoạn trích. Giải thích các giá trị mặc định
của cấu hình, lỗi, hành vi vòng đời và bước vận hành tiếp theo tại những chỗ
chúng ảnh hưởng đến người đọc.

- Sử dụng kiểu viết hoa chữ cái đầu câu, ngôn ngữ mã nguồn tường minh và các liên kết tương đối.
- Giữ các tham chiếu bên thứ ba gắn liền với các dependency hoặc tích hợp thực tế.
- Sử dụng tên ví dụ trung lập và các tên miền ví dụ dành riêng.
- Liên kết đến các đường dẫn mã nguồn công khai mà một bản checkout mới có thể phân giải được.
- Đánh dấu các đề xuất là **Design RFC** và phân biệt rõ với các API đã phát hành.
- Thêm trang vào `src/data/sidebars.json` để người đọc có thể tìm thấy trang đó.

## Thay đổi mã nguồn {#change-the-code}

Tuân thủ các quy ước hiện có của gói và hướng dẫn của kho mã nguồn. Trong quá trình
tái cấu trúc, hãy xóa các phần triển khai đã bị thay thế, các alias và các bên gọi chúng trong
cùng một thay đổi. Cập nhật đồng thời các export công khai, bài kiểm thử và tài liệu, đồng thời
ghi lại hướng dẫn di chuyển khi hợp đồng công khai thay đổi. Đối với bản sửa lỗi, hãy thêm một
bài kiểm thử hồi quy nhằm tái hiện hành vi bị lỗi.

Giữ các import chỉ dùng kiểu (type-only) ở dạng tường minh và sử dụng phần mở rộng `.js` cho các import ESM
tương đối. Sử dụng cấu hình lint và định dạng của kho mã nguồn.

## Gửi thay đổi {#submit-a-change}

Mở một pull request tập trung trong kho mã nguồn bạn đã thay đổi. Mô tả
vấn đề, hành vi kết quả và các bước kiểm tra bạn đã thực sự chạy. Liên kết
một PR tài liệu liên quan khi mã nguồn và tài liệu hướng dẫn cần thay đổi cùng nhau.

Sử dụng tiêu đề commit chuẩn mô tả rõ ràng, chẳng hạn như
`fix(titan-cache): invalidate tagged entries` hoặc
`docs(netron): explain HTTP startup`.

## Quy trình phát hành {#release-process}

Kho lưu trữ sử dụng Xec làm công cụ chạy kịch bản. Hãy chạy các công thức đã được commit thông qua CLI được ghim phiên bản do `pnpm install --frozen-lockfile` cài đặt; `pnpm release` là cùng một điểm vào với `pnpm exec xec release`. Không cần thiết lập trình xuất bản tạm thời hay cấu hình shell cá nhân.

Các phần triển khai nằm trong `.xec/commands/`: `release`, `release-build`, `check-packages`, `reproduce` và `update`. Chúng đăng ký trực tiếp các tùy chọn, tham số và lệnh con cập nhật với Xec; không có trình phân tích tham số thứ hai hay kịch bản phát hành thay thế nào khác. Hãy dùng `pnpm exec xec release --help`, `pnpm exec xec update --help`, hoặc `--help` của một lệnh con cụ thể. Các tùy chọn không xác định, tham số thừa và thao tác phát hành xung đột sẽ thất bại trước khi hành động được thực thi.

Từ nhánh `main` sạch, hãy chọn một phiên bản ổn định `VERSION` chưa sử dụng và ghi lại các thay đổi dưới mục `## [Unreleased]` trong `CHANGELOG.md`. Kiểm tra danh mục gói và kế hoạch phát hành.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

Lần chạy thử kiểm tra tính khả dụng của thẻ từ xa và gói mà không giữ chỗ phiên bản. Để phát hành hoàn chỉnh, người xuất bản được chỉ định chạy lệnh tiếp theo trên máy chủ vận hành. **Lệnh này sẽ đẩy mã nguồn và một thẻ, xuất bản các gói và tạo bản phát hành GitHub.** Nó không đụng chạm đến các dịch vụ đang chạy.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` yêu cầu quá trình chuẩn bị trên Linux tại GitHub và chờ các tác vụ CI mã nguồn bắt buộc trên đúng commit đó. Xec xác minh lô đã niêm phong và thẻ trước khi trình xuất bản cục bộ có thể tải lên. Biên nhận cuối cùng `complete: true` chỉ được tạo sau các bước kiểm tra tệp lưu trữ, phiên bản, bản sửa đổi Git và ghi chú phát hành. `--published` so sánh siêu dữ liệu của registry công khai với thẻ GitHub và danh mục gói một cách độc lập với các tệp lưu trữ cục bộ.

### Chuẩn bị cục bộ {#prepare-a-release-locally}

Để chuẩn bị riêng ở cục bộ và xuất bản sau, hãy bắt đầu từ đúng commit mã nguồn đó.

```sh
pnpm exec xec release <version> --prepare
```

Lệnh này commit các phiên bản công khai đã đồng bộ, biên dịch và kiểm tra các tệp lưu trữ gói trong một bản xuất mã nguồn cô lập, đồng thời tạo một thẻ có chú thích cục bộ sau khi bước kiểm thử chấp nhận của bên tiêu dùng hoàn tất. Quá trình xuất bản sử dụng các tệp lưu trữ đã được chấp nhận đó. Việc so sánh bản dựng độc lập, CI và quá trình chuyển đổi/khôi phục native thuộc bước đánh giá chất lượng runtime riêng biệt bên dưới; việc xuất bản lên npm không yêu cầu bước đánh giá đó và cũng không kích hoạt bản cài đặt.

Bên tạo bản dựng biên dịch và đóng băng runtime của mình một lần duy nhất. Xec đóng gói mỗi gói công khai một lần, bổ sung thông tin nguồn gốc mã nguồn chính xác, xác thực gói và giữ lại lô bất biến kết quả trước khi kiểm thử chấp nhận của bên tiêu dùng. Các bước kiểm tra của bên tiêu dùng đọc chính các byte lưu trữ đó; chúng không bao giờ đóng gói lại bản thay thế. Giao ước này yêu cầu Xec Ops đã được xuất bản. Đối với Omnitron 0.4.39, workspace và CLI ghim các gói Xec tương thích ở `^0.13.10`. Hãy giữ nguyên tệp lockfile đã commit.

Nếu bước kiểm thử chấp nhận thất bại, hãy chạy lại `--prepare` từ cùng một commit sạch và các đầu vào y hệt. Xec xác minh `producer.json` cùng từng tệp lưu trữ, sau đó chạy kiểm thử chấp nhận trong một ảnh chụp mới chỉ chứa mã nguồn. Nó cài đặt các công cụ xác minh nhưng không biên dịch lại bên tạo bản dựng. Tệp `release.json` cuối cùng chỉ được ghi sau khi bước kiểm thử chấp nhận và dọn dẹp thành công. Đầu vào bị thay đổi hoặc tệp lưu trữ bị hỏng sẽ bị từ chối rõ ràng, chứ không phải là một lần trượt bộ nhớ đệm âm thầm kích hoạt bản dựng mới.

Bước đánh giá chất lượng runtime xác minh bản dựng đầu tiên đã được chấp nhận và thực hiện thêm một bản dựng nữa từ bản checkout mới hoàn toàn với quá trình cài đặt đóng băng. Do đó, quá trình chuẩn bị và đánh giá chất lượng runtime sử dụng tổng cộng hai bản dựng sạch độc lập. Cả hai đều dùng cùng một commit, phiên bản Node, nền tảng, kiến trúc, phiên bản pnpm được ghim và chính sách dựng, với việc đọc bộ nhớ đệm dựng bị vô hiệu hóa. Môi trường được thay thế tường minh thay vì ghi đè chồng lớp: các thiết lập hệ thống/công cụ/bộ nhớ đệm bắt buộc và đầu vào Vite công khai được chọn lọc; quyền hạn daemon và thông tin xác thực Turbo xung quanh bị loại trừ. Các biên nhận gắn kết mã băm của môi trường và cấu hình, tệp lockfile đã đóng băng và bao đóng driver Xec đã cài đặt mà không ghi lại giá trị thông tin xác thực. `NODE_OPTIONS` có thể đặt giới hạn tài nguyên và chẩn đoán, nhưng không được phép tiêm các trình nạp bên ngoài vào bên tạo bản dựng. Cả hai bên tạo bản dựng đều chạy các bước dựng phần phụ thuộc đang chờ theo chính sách pnpm đã commit mà không khôi phục bộ nhớ đệm tác dụng phụ native. Runtime đã niêm phong, Console và các tệp lưu trữ gói đã chuẩn hóa phải khớp nhau. Bằng chứng chuẩn bị bị thiếu, bị thay đổi hoặc không tương thích sẽ làm dừng bước đánh giá chất lượng. Các tác vụ CI và native vẫn thực hiện các bản dựng riêng theo từng đích của chúng. Cổng kiểm tra độc lập `pnpm check:reproducibility` thực hiện hai bản dựng mới khi không có dữ liệu chuẩn bị nào được cung cấp.

Trong mỗi lần dựng workspace, `pnpm build` yêu cầu `build` và `build:titan` trong cùng một đồ thị Turbo, nhờ vậy các điều kiện tiên quyết dùng chung chỉ chạy một lần trong khi thứ tự đã khai báo vẫn được bảo đảm. Tác vụ kiểm thử toàn bộ workspace hoàn tất bản dựng đó trước khi chạy `pnpm test:ci --only` với `TURBO_FORCE=true`: mọi bài kiểm thử gói thông thường đều thực thi mà không khôi phục kết quả từ bộ nhớ đệm, và các điều kiện tiên quyết từ bước dựng đã sẵn có. Lệnh dành cho nhà phát triển thông thường `pnpm test:ci` vẫn biên dịch các điều kiện tiên quyết. Những thay đổi này loại bỏ công việc trùng lặp; tổng thời gian phát hành phụ thuộc vào các lượt chạy cục bộ và từ xa đã hoàn thành.

Tác vụ kiểm tra khả năng tái tạo trên CI cài đặt cùng một workspace đã đóng băng này trước khi chạy `pnpm check:reproducibility`, lệnh này gọi công cụ Xec đã ghim. Một runner mới không phụ thuộc vào Xec được cài đặt toàn cục hay đầu ra bản dựng của tác vụ khác.

Chạy đánh giá chất lượng runtime cho quá trình chuyển đổi của một bản cài đặt được quản lý:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` chỉ đẩy đúng nhánh mã nguồn phục vụ CI; hãy bỏ qua tùy chọn này khi việc xuất bản Git được xử lý riêng. Quá trình so sánh bản dựng độc lập, CI và chuyển đổi/khôi phục native chạy đồng thời. `.xec/release-policy.mjs` chọn trình thực thi CI và các phiên bản Node chính xác. Kho lưu trữ này sử dụng GitHub Actions; việc triển khai ứng dụng không yêu cầu GitHub.

Quá trình đánh giá chất lượng gắn kết mọi kết quả với commit ứng viên, backend trước đó, chính sách và phiên bản Node dùng để dựng. Nó yêu cầu tất cả các tác vụ CI đã cấu hình cùng bước chuyển đổi và khôi phục native trên mọi phiên bản Node được cấu hình. Các kiểm tra này quyết định việc chấp nhận cập nhật runtime; chỉ riêng kiểm thử chấp nhận npm là không đủ. Phản hồi điều phối workflow bị thất lạc sẽ được đối soát thông qua ý định đã lưu; việc chạy lại lệnh sẽ không kích hoạt điều phối trùng lặp. Một lượt chạy native thất bại vẫn giữ trạng thái thất bại. Hãy kiểm tra nó trước khi thử lại tường minh lượt chạy trên GitHub; Xec sẽ theo dõi lần thử mới khi quá trình đánh giá chất lượng được tiếp tục.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Bằng chứng chuẩn bị được lưu giữ tại `.release-artifacts/qualification/<commit>/preparation/`: tệp `BUILD.json` của runtime ghi lại quá trình tạo bản dựng, trong khi `PREPARATION.json`, `sdk/` và `sdk-inventory.json` chỉ được hoàn tất sau khi Xec đã niêm phong lô được chấp nhận. Chỉ riêng `BUILD.json` không phải là bằng chứng chấp nhận của bên tiêu dùng hay thẩm quyền xuất bản. Thư mục đánh giá chất lượng lưu giữ `qualification.json` cùng bằng chứng của từng giai đoạn, cộng với tệp `QUALIFICATION.json`, các tệp lưu trữ runtime và SDK của bản dựng độc lập đã được chấp nhận. Khi tiếp tục lại, các giai đoạn đã hoàn thành sẽ được xác minh lại và tái sử dụng. Một thư mục dựng dang dở không phải là biên nhận hoàn thành. Chạy lại `--qualify` sẽ tiếp tục quá trình đánh giá chất lượng runtime này; lệnh này không xuất bản các gói.

`pnpm exec xec release <version> --status` kiểm tra các tệp lưu trữ npm đã được chấp nhận và các biên nhận xuất bản mà không thực hiện bản dựng, điều phối workflow hay thay đổi biên nhận. Lệnh này báo cáo mức độ sẵn sàng xuất bản, không phải mức độ sẵn sàng kích hoạt runtime.

Native CI giữ lại các runtime Linux thực tế đã được kiểm thử. Xec tải chúng về, xác minh nguồn, lượt chạy, lần thử, mã kiểm tra tệp lưu trữ và mã băm runtime, rồi giải nén bằng trình xác thực tệp lưu trữ của Omnitron. Để sử dụng một ổ đĩa dựng bên ngoài, hãy đặt bản checkout phát hành, thư mục tạm và bộ nhớ đệm của trình quản lý gói trên ổ đĩa đó. Trên Unix, Xec yêu cầu `.release-artifacts` và thư mục phiên bản của nó phải là các thư mục thực thuộc sở hữu của người vận hành phát hành với quyền `0700`. Hoàn tất từ bản checkout đó với `origin` trỏ tới kho lưu trữ dự án.

Bước chuẩn bị gói kiểm thử kết hợp CLI và Netron React với nhau, toàn bộ SDK công khai, và riêng Lumen. Các bài kiểm tra SSR, MCP và trình duyệt của Lumen sử dụng gói đã cài đặt cùng các phần phụ thuộc tùy chọn của nó. Hãy kiểm tra `release.json`, các mã băm SHA-512 và `NOTES.md` trong `.release-artifacts/<version>/<commit>/`.

Xuất bản lô đã niêm phong:

```sh
pnpm exec xec release <version> --finish --managed-registry
```

Quá trình xuất bản xác minh danh mục tệp lưu trữ đã được chấp nhận, các biên nhận chính tắc của bên tạo bản dựng và bên kiểm thử chấp nhận, commit mã nguồn, công thức, chính sách và tệp lockfile phụ thuộc. Thiếu bước chấp nhận, dọn dẹp chưa hoàn tất hoặc bằng chứng bị thay đổi sẽ ngăn cản việc xuất bản. Quá trình này không lặp lại việc biên dịch, kiểm tra bên tiêu dùng hay băm cây runtime; tiến trình xuất bản có thể sử dụng phiên bản Node hoặc môi trường khác với bên tạo bản dựng đã ghi nhận.

Chỉ trình xuất bản được quản lý mới có thể tải lên các tệp lưu trữ đã niêm phong. Workflow trên GitHub tải các phần phụ thuộc ở chế độ ẩn danh và không thể xuất bản. Người vận hành cục bộ cần bản đẩy mã nguồn lên CI thành công cho đúng bản sửa đổi trên nhánh `main`, ngay cả đối với một lô được chuẩn bị riêng.

### Truy cập registry và khôi phục {#browser-approval-for-a-package-batch}

Giữ nguyên commit phiên bản ban đầu, annotated tag và thư mục `.release-artifacts/`.
Sử dụng `pnpm exec xec release "$VERSION" --status` để xác định những gì còn lại.

| Trạng thái quan sát | Bước tiếp theo |
| --- | --- |
| `waiting-for-preparation` | Lặp lại lệnh `--ship --managed-registry` ban đầu trên cùng commit để định vị yêu cầu GitHub đã được ghi nhận. |
| `awaiting-acceptance` | Lặp lại `--prepare` để chuẩn bị cục bộ. Xec sẽ tái sử dụng các bản lưu trữ đã niêm phong. |
| `prepared` | Sử dụng `--finish --managed-registry`. Xec sẽ kiểm tra toàn bộ lô trước khi đẩy tag. |
| `partial-publication` | Kiểm tra các biên nhận tải lên ban đầu. Sau khi giải quyết mọi điểm chưa chắc chắn, sử dụng `--resume --managed-registry` với đúng tag từ xa. |
| `registry-receipts-complete` | Xác minh bằng `--published`. Khôi phục bản phát hành GitHub riêng nếu nó bị thiếu. |

Một lần tải lên chưa chắc chắn có thể đã thành công rồi. Hãy xác nhận phiên bản đã lưu
với đơn vị vận hành registry trước khi tiếp tục. Giữ nguyên nhật ký.
Việc tải lên lần thứ hai để thử nghiệm là không an toàn.

Để khôi phục một bản phát hành GitHub bị thiếu, hãy đặt `CHECKOUT` trỏ tới thư mục gốc
của một bản checkout sạch thuộc tag ban đầu cùng với các bản lưu trữ, ghi chú phát hành
và biên nhận gốc của nó. Trình điều khiển hiện tại sẽ xác minh tag và các bản lưu trữ đã
tải xuống rồi có thể tạo bản phát hành GitHub. Nó không thể tải gói lên hoặc thay đổi một
bản phát hành hiện có.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Chỉnh sửa bản nháp chưa gửi {#correct-an-unsubmitted-draft}

Nếu quá trình kiểm định phát hiện lỗi sau khi chuẩn bị cục bộ, hãy giữ nguyên commit
đã chuẩn bị trong một bản checkout sạch của cùng repository cùng với các bản lưu trữ gốc.
Commit bản sửa lỗi trên `main`, sau đó chạy
`pnpm exec xec release <version> --supersede <old-checkout>` từ `main`.
Xec xác minh các artifact đã niêm phong cũ, từ chối mọi nhật ký xuất bản hoặc tag từ xa,
và lưu giữ đối tượng annotated dưới `refs/release-attempts/` trước khi xóa tag cục bộ cũ
bằng thao tác compare-and-swap. Nó không bao giờ thay đổi phiên bản npm hay tham chiếu từ xa.
Sau đó lặp lại quá trình chuẩn bị trên commit mới. Một bản phát hành đã được gửi đi phải
tiếp tục với đúng từng byte của nó hoặc sử dụng một phiên bản mới.

### Cập nhật controller được quản lý {#managed-controller-updates}

Xec điều phối quá trình cập nhật thông qua API vòng đời hiện có của Omnitron. Daemon
đảm nhiệm việc kiểm tra vai trò, ghim runtime bất biến, khóa thao tác, theo dõi tiến trình và rollback.
Xec không dừng dịch vụ qua SSH hay tự triển khai một trình quản lý tiến trình khác.

Từ bản checkout đã đạt kiểm định, chuẩn bị các node từ xa đã đăng ký được chọn:

```sh
pnpm exec xec update plan <candidate-commit> --node test-controller --node production-controller
```

Recipe sẽ nhập các native runtime được giữ lại, đưa các biến thể phù hợp vào vùng chờ và
trả về kế hoạch Omnitron bền vững. Nó không kích hoạt chúng. Hãy xem xét kế hoạch đó cùng
tác động của nó trước khi áp dụng:

```sh
pnpm exec xec update apply <plan-id>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Một thao tác bị chặn hoặc chưa chắc chắn sẽ giữ lại biên nhận của nó và trả về mã thoát khác 0
kèm theo lý do từ controller. Sự không tương thích khi migration đòi hỏi một bước chuyển đổi cơ sở
dữ liệu riêng biệt; recipe sẽ không bỏ qua sự từ chối đó.

Sử dụng `--request-id <uuid>` để tái sử dụng một yêu cầu lập kế hoạch đã biết. Sau khi phản hồi
kích hoạt bị mất, hãy kiểm tra hoặc đối chiếu ID đó; không bao giờ chạy lại thao tác kích hoạt
một cách mù quáng. Một runtime đã đạt kiểm định từ một trình build khác có thể được cung cấp qua
`--runtime <directory>`. `--cli <executable>` chọn CLI của fleet controller.

Đối với một lô phát triển cục bộ đã hoàn thành, hãy sử dụng lệnh local-sync tích hợp sẵn:

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
```

Quá trình chuẩn bị trả về bản rà soát về giám sát tiến trình (supervision), Console và các lựa chọn
stack cục bộ chính xác. Việc áp dụng digest có thể khởi động lại các ứng dụng đó; hãy xem xét kỹ phạm vi
và các giới hạn khôi phục trước. Sau khi bị gián đoạn, hãy kiểm tra trạng thái. Nếu ứng viên
đã phục vụ đúng trạng thái được rà soát, hãy sử dụng
`local-sync --review <sha256> --reconcile`; lệnh này ghi nhận việc chấp nhận đầy đủ mà không
khởi động lại bất cứ thứ gì. Yêu cầu khôi phục bằng
`local-sync --review <sha256> --rollback` khi cần. Một quan sát chấp nhận đã hết hạn
vẫn ở trạng thái chưa được xác nhận và tự thân nó không cho phép một lần khởi động lại khác. Đặt
`OMNITRON_DEV_CACHE` hoặc dùng `--cache-dir` để giữ lại các bản build đã xác minh giữa các lô.
Kiểm tra trạng thái, đối chiếu và khôi phục sẽ tái sử dụng bằng chứng được giữ lại và không bắt đầu build mới.

Đối với chuyển đổi chỉ riêng backend, các lệnh riêng biệt bên dưới sẽ giữ nguyên execution owner.
Xec chạy chính Node và CLI của ứng viên đã niêm phong để các bước kiểm tra tiếp nhận
hiểu được các yêu cầu của nó; `--cli` không thể thay thế bằng một CLI cũ hơn cho các thao tác
kiểm tra/áp dụng cục bộ này:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Các lệnh này giữ nguyên execution owner. Một chuyển đổi bắt buộc đối với owner, guardian hoặc schema
sẽ được Omnitron báo cáo và phải tuân theo kế hoạch được rà soát riêng; nó không bao giờ được
gộp ngầm vào một bản cập nhật backend. Việc cập nhật container của Console cũng là một
thao tác dịch vụ riêng biệt khi cấu hình triển khai yêu cầu.

Buổi diễn tập CI thực thi quá trình phát hành thông qua chính Xec CLI thực tế đối với một
loopback registry. Nó bao gồm các kịch bản xuất bản một phần, hiển thị trễ, xung đột digest
và các Git ref chính xác. Các bài kiểm tra kiểm định bao quát các job thất bại và bị bỏ qua,
mất phản hồi điều phối, tiếp tục bản build và bằng chứng chưa đầy đủ. Các bài kiểm tra cập nhật
xác minh rằng việc lập kế hoạch không thể kích hoạt backend và thao tác kích hoạt chưa chắc chắn sẽ
không bị lặp lại.

## Báo cáo sự cố {#report-a-problem}

Hãy đính kèm phiên bản các gói, phiên bản Node.js, hệ điều hành, hành vi mong đợi,
hành vi quan sát được và một ví dụ tái hiện tối thiểu trong một
[issue mã nguồn](https://github.com/omnitron-dev/omni/issues/new).
Báo cáo các vấn đề về tài liệu tại
[repository trang web](https://github.com/omnitron-dev/website/issues/new).
Đối với báo cáo bảo mật, hãy tuân theo [chính sách bảo mật](./security.md).

Các đóng góp sử dụng giấy phép MIT của dự án.
