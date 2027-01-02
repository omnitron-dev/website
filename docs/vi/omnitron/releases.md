---
id: "vi/omnitron/releases"
slug: "/vi/docs/omnitron/releases"
title: "Phát hành và xác minh"
description: "Build từ các commit dự án và runtime đã ghim, xác minh artifact, chứng thực trên một stack và lưu giữ đường dẫn khôi phục."
locale: "vi"
canonicalId: "omnitron/releases"
canonicalSha256: "99ea618b5987f3ed"
---

# Phát hành và xác minh {#releases-and-verification}

`omnitron release` tách biệt quá trình build artifact khỏi quá trình triển khai. Một bản phát hành
ghi lại **commit dự án** và **commit Omnitron** được dùng để build các ứng dụng của nó.
Quá trình build chạy trong các bản sao sạch và lưu trữ các gate, artifact cũng như manifest của mình.

## Phát triển SDK cục bộ và triển khai qua registry {#local-sdk-development-and-registry-deployments}

[Cấu hình registry](../getting-started/package-registry.md#project) cho workspace của bạn. Cung cấp cho build runner một reader riêng biệt. Xác minh các phiên bản đã ghim đều khả dụng trước khi tạo bản phát hành.

Commit chính xác các phiên bản nền tảng trong pnpm catalog của bạn và registry lockfile
tương ứng. Với một bản checkout framework cục bộ, `omnitron sdk init` chuẩn bị một pnpm hook nhỏ
cho repository tiêu thụ. Hãy commit hook đó cùng lockfile đã cập nhật.
Dừng các ứng dụng trong working tree trước khi chuyển đổi các dependency đã cài đặt của chúng.
Từ workspace tiêu thụ:

```sh
omnitron sdk dev /work/framework --stack dev
```

Lệnh này build các package đã chọn và xác minh việc phân giải vật lý của chúng
trên các importer trong workspace. Một profile riêng tư dưới `.omnitron/dev-sdk` cung cấp
các phần ghi đè cục bộ và pnpm lock cho các lần cài đặt thông thường, lệnh kiểm thử và IDE.
Giữ lệnh này tiếp tục chạy trong khi chỉnh sửa nền tảng. Nó theo dõi các thay đổi mã nguồn,
chờ các bản build thành công, sau đó làm mới các ứng dụng trực tuyến bị ảnh hưởng có
chính sách theo dõi (watch policy) được bật trong stack cục bộ đã đặt tên. Frontend Vite có thể phục vụ
các module đã build của những package được chọn thông qua đường dẫn HMR thông thường. Bỏ qua `--stack`
nếu bạn muốn tự quản lý việc tải lại ứng dụng. Dùng `--no-watch` để cài đặt riêng
profile. Tiếp tục với `omnitron sdk dev --stack dev`. Lựa chọn đã lưu vẫn được giữ nguyên,
nhưng watcher là một tiến trình foreground: nó sẽ dừng khi lệnh đó thoát.

Việc thay đổi lựa chọn trước tiên sẽ lưu giữ bản cài đặt dependency hiện tại và
các kết quả build trong `OMNITRON_DEV_CACHE`. Bản sao khôi phục này tách biệt với
các bản sao lưu cơ sở dữ liệu ứng dụng: nó cho phép `sdk recover` khôi phục chính xác
các byte SDK trước đó mà không cần build lại hay phân giải lại dependency. Hãy đặt
cache trên một phân vùng phát triển có đủ dung lượng cho số byte lưu giữ được báo cáo.
Một lần build lại trực tiếp dùng một lần (one-shot) hoặc lần khởi động đã được rà soát cũng lưu giữ một bản sao khôi phục
khi lựa chọn đã ở trạng thái hoạt động. Một lần trúng Turbo cache vẫn có thể thay thế các tệp
trong thư mục đầu ra.

Đối với các cây `node_modules` từ `8 MiB` trở lên, các snapshot khôi phục dev và registry
sử dụng **định dạng ảnh khôi phục SDK 1 (SDK recovery image format 1)** — gồm hai tệp riêng tư (`data` là một luồng
tuần tự và `index` ghi lại mã băm SHA-256 theo từng trang, mã băm tệp, quyền truy cập (mode),
dấu thời gian, thư mục và symlink). Việc khôi phục các snapshot định dạng 1 đòi hỏi một
CLI hỗ trợ định dạng ảnh 1 (các snapshot thư mục trước đây vẫn đọc được bình thường).
`omnitron sdk dev --prepared` đọc đồng thời bản cài đặt trực tiếp và ảnh khôi phục,
`preflightRuntimeRegistrySdks` kiểm tra trạng thái Git ngay từ đầu,
xác minh đồng thời tối đa ba gốc SDK độc lập
(`REGISTRY_PROJECT_CONCURRENCY = 3`) kèm kiểm tra lại liên kết đăng ký chéo giữa các peer
sau mỗi lần hoàn tất và trước mỗi slot mới, chia sẻ bằng chứng lưu trữ đã phân tích tất định
(`archiveScope`) giữa các reader, và cho phép các lượt duyệt thư mục dài
mượn động các worker thread đang rỗi tại các ranh giới chạy (còn lại `>= 128` mục)
khi các lượt kiểm tra ngắn hơn kết thúc.

Từ Omnitron 0.4.13, mỗi dòng tiến trình SDK đều nêu tên pha tiếp theo và
cho biết thời lượng của pha vừa hoàn tất cùng tổng thời gian đã trôi qua.
Kiểm kê (Inventory) đo lường các tệp đã chọn. Lưu giữ (Retention) sao chép chúng và kiểm tra
các bản sao. Xác minh (Verification) kiểm tra lại các tệp gốc và lưu bằng chứng khôi phục.
Số MiB được báo cáo bao gồm cả các dependency và kết quả đầu ra được tạo.

Các thao tác đọc tệp, kiểm tra đầu vào, băm biên nhận, xác minh tệp lưu trữ và sao chép
độc lập chạy với mức độ đồng thời có giới hạn (sao chép song song các cây anh em trên các làn
dùng chung, băm trên worker-thread có thể hủy đối với các cây kích thước đáng kể, và ngân sách bộ mô tả tệp
dùng chung trong quá trình xác minh tệp lưu trữ framework đã cài đặt). Các dòng tiến trình
báo cáo số tệp thông thường, liên kết tượng trưng (symbolic link) và MiB logic đã hoàn tất tối đa
một lần mỗi 2 giây trong giai đoạn `retain` và một lần tại `verify` (bao gồm các byte logic
kể cả các ứng viên cache bị loại bỏ và tệp đã nhân bản, không phải dung lượng đĩa vật lý).
Bằng chứng ghi lại nội dung, mode và các liên kết tượng trưng theo thứ tự tất định.
Nếu việc sao chép thất bại, toàn bộ các trình ghi đang hoạt động sẽ kết thúc trước khi thư mục
staging riêng tư bị xóa. Quá trình khôi phục từ chối các chỉnh sửa bên ngoài hoặc lượt ghi bị gián đoạn
không thể xác định quyền sở hữu. Hãy dừng các tiến trình tiêu thụ mã nguồn trước khi khôi phục; việc
hết thời gian chờ (timeout) không phải là bằng chứng cho thấy trình ghi cũ đã dừng.

Đối với một stack working tree được dừng có chủ đích, trước tiên hãy xác nhận rằng lần dừng cuối cùng của nó đã giữ lại hạ tầng. Lấy một bản rà soát khởi động mới trên trạng thái đã dừng đó, sau đó truyền mã digest của nó cho SDK watcher:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Watcher sẽ build SDK và yêu cầu một lượt khởi động cho lần dừng đó. Các thế hệ
ứng dụng được xác nhận đầu tiên sẽ thiết lập các biên nhận SDK. Nếu phản hồi bị
thất lạc, hãy kiểm tra trạng thái được báo cáo trước khi thử lại. Các ứng dụng tự quản lý
HMR của riêng chúng (`watch: false`) được báo cáo riêng. Thêm `--no-watch` để thực hiện
một lần khởi động đã rà soát duy nhất.

`omnitron --json sdk status` báo cáo nguồn gốc đang hoạt động và số lượng import đã được xác minh.
Thêm `--explain` để chẩn đoán ngoại tuyến nhằm so sánh metadata registry cục bộ,
revision/tree của bản checkout, lockfile/đầu vào, các phiên bản SDK đã phân giải và
`previous.identity` (nhận diện các biên nhận macOS cũ hơn là
`device-changed-without-uuid` — các biên nhận macOS mới ràng buộc UUID phân vùng APFS + inode
để các lần mount lại vẫn có thể xác minh được, và `verifyPreparedRegistryInputs` hỗ trợ
di trú khỏi các biên nhận theo số thiết bị cũ hơn) mà không cần liên hệ với execution owner
(`admission: "not-checked"`).
Thêm `--stack dev` để kiểm tra các biên nhận hiện có so với các thế hệ hiện tại của owner,
bao gồm các chuỗi cập nhật runtime `local-sync` đã được chấp nhận được xác minh
thông qua đường cơ sở `registrySdk` chỉ đọc được ghi lại trong quá trình chuẩn bị runtime
cục bộ đã rà soát (giúp phân giải ranh giới `registeredPath` được liên kết tới `root`
vật lý của nó và không bao giờ làm biến đổi biên nhận cài đặt hoặc cấp quyền lựa chọn/khôi phục SDK).
Để xác nhận một lượt khởi chạy `preserve` mới (hoặc một thay đổi chỉ giới hạn trong các
`staticCheckoutFiles` đã khai báo) trên một registry SDK đã được chấp nhận không đổi mà không chạm tới
các stack khác, hãy chạy
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(hoặc `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Các revision của repository tiêu thụ trong `sdk reattest` và các bước chuyển đổi SDK chấp nhận ID đối tượng Git
đầy đủ viết thường ở dạng **SHA-1 (40 ký tự hex)** hoặc **SHA-256 (64 ký tự hex)**
khớp với `--show-object-format=storage` — mã băm viết tắt và tag sẽ bị
từ chối, cả hai bản checkout trong một bước chuyển đổi hoặc rà soát tĩnh phải dùng cùng
định dạng đối tượng tiêu thụ, và các revision framework/runtime (`--omni-commit`,
`--reader-commit`, `framework`) vẫn là SHA-1 40 ký tự.
Khi kiểm tra các dự án cục bộ ngang hàng có ghim một phiên bản pnpm khác trong khi chạy
`sdk registry --prepare/--check/--review`, hãy đặt `OMNITRON_SDK_INSPECTION_PNPM` thành
đường dẫn tuyệt đối tới tệp thực thi pnpm. Trong một bước chuyển đổi registry có phạm vi **đầu tiên**
(`omnitron sdk registry --previous-registry-artifacts --stack <name>` với
`--prepare` hoặc `--prepared --start-stopped` và chưa có biên nhận khởi chạy SDK trước đó),
trình lập kế hoạch (planner) có thể giữ lại một bản vá `@omnitron-dev/prism@<semver>` chính xác đã commit
tại `patches/<name>.patch` (Git blob thông thường `<= 1 MiB`, được tham chiếu bởi
`pnpm-workspace.yaml` và ghim bằng SHA-256 trong lockfile) để rollback sau khi
xác minh nghiêm ngặt trong bộ nhớ các thay thế văn bản LF chính xác trên tối đa 16
tệp `dist/**/*.js` / `dist/**/*.d.ts` (tổng `<= 8 MiB`); bản vá đã xác minh
sẽ xuất hiện dưới `plan.before.rollbackPatch` (được bao phủ bởi review digest), trong khi
bản phát hành ứng viên phải chuyển sang một phiên bản `@omnitron-dev/prism` và commit framework khác
và **không có** bất kỳ bản vá `@omnitron-dev/*` nào. Xem
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/SDK-REATTEST.md).
Sau khi dừng các ứng dụng đang sử dụng dev SDK, hãy chọn lệnh tương ứng với hình thức phân phối trong lockfile của dự án.

| Hình thức phân phối dự án | Quay lại từ môi trường phát triển | Xác minh |
| --- | --- | --- |
| Các package npm | `omnitron sdk registry` | Các phiên bản đã cài đặt và mã SHA-512 khớp với registry lockfile đã đóng băng. |
| Các tệp lưu trữ SDK đã commit | `omnitron sdk vendored` | Các Git blob của tệp lưu trữ, mã băm lockfile, các tệp package đã cài đặt và các dependency framework bắc cầu đều khớp. |

Đặt `omnitron.release.frameworkInput` trong package manifest gốc thành `"registry"` hoặc `"vendored"` để yêu cầu đầu vào đó cho các bản build phát hành. Đối với bản phát hành vendored, hãy cung cấp revision framework đầy đủ bằng `--omni-commit` và repository nguồn để tái lập. Trình build sẽ kiểm tra các tệp lưu trữ trước khi cài đặt dự án. Dùng `omnitron sdk recover` nếu quá trình chuyển đổi hình thức phân phối bị gián đoạn.

## Build lại một artifact {#rebuilding-an-artifact}

Một bản build có chỉ định mục tiêu sẽ phân giải cùng các tên stack như daemon. Nó đọc
`omnitron.stacks.json` từ thư mục đã đăng ký trong bản checkout sạch,
sau đó áp dụng các khai báo từ tệp ecosystem với quyền ưu tiên khi xảy ra
trùng tên. Việc chọn artifact, các chương trình di trú cơ sở dữ liệu (database migration) và tệp tĩnh
của gateway đều sử dụng bảng ánh xạ đã phân giải đó. Một tệp stack không hợp lệ sẽ làm dừng quá trình build.

Đăng ký thư mục chứa cấu hình ecosystem. Trình build
sao chép toàn bộ repository tại commit đã chọn và đọc cấu hình này
từ đường dẫn đã đăng ký của nó. Bắt đầu từ đó, nó tìm kiếm tệp `pnpm-lock.yaml` đã commit
gần nhất hướng lên tới thư mục gốc của repository. Thư mục chứa lockfile đó quản lý
việc cài đặt dependency, build workspace và các gate. Một cấu hình lồng nhau có thể
dùng chung lockfile của monorepo. Manifest ghi lại đường dẫn tương đối của nó trong
`project.directory`.

Khai báo `@omnitron-dev/titan` như một runtime dependency của mọi ứng dụng
bootstrap. Trong quá trình đóng gói, trình build sẽ phân giải điểm vào (entry point) công khai của nó
bên trong đồ thị ứng dụng đã cài đặt. Một dependency Titan chỉ được cung cấp bởi một
workspace cha sẽ không vượt qua được bước kiểm tra này trước khi tệp lưu trữ được ghi.

Build từ các commit dự án và framework sạch với các lockfile đã được commit và
trình quản lý gói đã ghim của chúng. Dấu thời gian build trong một package framework sạch là
thời điểm commit; bản ghi phát hành ghi lại thời điểm quá trình build thực sự chạy. Một bản xuất mã nguồn
không có metadata Git có thể cung cấp `SOURCE_DATE_EPOCH` theo số giây Unix nguyên
cho dấu thời gian build. CI so sánh mã SHA-256 của hai tệp lưu trữ được biên dịch và
đóng gói độc lập, đồng thời xác minh rằng việc thay đổi nội dung tệp hoặc quyền thực thi
sẽ làm thay đổi mã băm.

Các mã băm tệp lưu trữ bằng nhau chỉ xác nhận các byte được bàn giao giống nhau. Tự bản thân chúng không xác định được
một tiến trình đang chạy, cũng không chứng minh được rằng các native dependency được build cho macOS sẽ chạy được trên
Linux. Hãy sử dụng biên nhận khởi chạy và runtime tại máy đích khi kiểm tra một stack.

### Chọn nơi lưu trữ build {#choose-build-storage}

Trình build gốc (native builder), danh mục phát hành, kiểm tra artifact và dọn dẹp đều dùng
chung `OMNITRON_RELEASES_DIR`. Nếu không có biến này, các bản phát hành nằm trong
`$OMNITRON_HOME/releases` (mặc định: `~/.omnitron/releases`). Đặt biến này trong
môi trường của cả controller và CLI để đặt các bản checkout mã nguồn,
các build dependency đã cài đặt, log và artifact lên một ổ đĩa chuyên dụng.

Trước tiên, hãy tạo các thư mục trên một ổ đĩa build đã được mount. Ví dụ:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Thư mục phát hành phải là đường dẫn tuyệt đối và đã tồn tại sẵn. Nếu ổ đĩa không khả dụng,
thao tác sẽ thất bại; Omnitron không tạo đường dẫn mount thay thế hay quay về
ổ đĩa hệ thống. Các kết quả build tạm thời sử dụng một thư mục riêng tư duy nhất
dưới thư mục tạm gốc của hệ điều hành (`TMPDIR` trên macOS/Linux, `TEMP`/`TMP` trên Windows).
Mỗi tiến trình con nhận thư mục riêng tư đó; việc hoàn tất bình thường, thất bại hoặc
hủy bỏ đều sẽ xóa nó. Việc chấm dứt đột ngột tiến trình build có thể để lại
dữ liệu nháp. Giữ đường dẫn thư mục tạm gốc ngắn gọn khi các bài kiểm thử tạo Unix
socket. `--keep-source` giữ lại các bản checkout mã nguồn, nhưng không giữ lại các tệp tạm thời.

Việc lựa chọn nơi lưu trữ thuộc về máy chủ (host). Các biến môi trường ghi đè theo từng bản build không thể
thay đổi các đường dẫn này. Việc thay đổi thư mục không di trú danh mục hiện có:
hãy bảo toàn các artifact và bản đăng ký của nó, đồng thời phối hợp mọi quá trình di dời với
các bản build và đợt triển khai đang hoạt động. Một controller đang chạy phải nhận được cùng
thiết lập đó thông qua quá trình kích hoạt thông thường đã được rà soát.

### Kiểm định một bản sao làm việc riêng {#qualify-a-separate-working-copy}

Cài đặt các dependency trong từng bản checkout bằng phiên bản Node mục tiêu và phiên bản pnpm đã được dự án ghim cố định. Giữ nguyên cấu hình `verifyDepsBeforeRun: error`. Một symlink trỏ tới toàn bộ thư mục `node_modules` của một bản checkout khác cũng sẽ tái sử dụng trạng thái workspace và các liên kết của bản checkout đó; chỉ riêng việc khớp lockfile không biến nó thành bản cài đặt của bản checkout hiện tại. Thay vào đó, hãy dùng chung [kho lưu trữ định địa chỉ theo nội dung](https://pnpm.io/symlinked-node-modules-structure) của trình quản lý gói. Trên một bản checkout mới, hãy chạy các bước kiểm tra đã khai báo của dự án như bình thường:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Sử dụng `--offline` khi cài đặt nếu kho lưu trữ đã chứa đầy đủ mọi gói bắt buộc. Thiếu bất kỳ gói nào đồng nghĩa với việc không đáp ứng điều kiện tiên quyết. Giữ nguyên lockfile, các bước kiểm tra tính toàn vẹn của tệp lưu trữ (archive) và các script dựng được cho phép. Việc chạy trực tiếp một tệp thực thi kiểm thử bên dưới có thể giúp chẩn đoán lỗi, nhưng không chứng minh rằng điểm đầu vào thông thường của trình quản lý gói đã vượt qua kiểm tra. Các native dependency phải khớp với phiên bản Node, hệ điều hành và kiến trúc đã chọn.

Các bước kiểm tra trên bản sao làm việc chỉ bao phủ những tệp hiện diện trong lần chạy đó. Đối với một bản phát hành, hãy commit mã nguồn dự kiến và sử dụng builder hiện có. Builder sẽ tạo các bản clone mới, cài đặt từ frozen lockfile và ghi nhận các gate cũng như artifact đã khai báo. Đối với các tệp lưu trữ framework được nhúng sẵn (vendored), hãy cung cấp đầy đủ mã revision nguồn và một kho lưu trữ Git cục bộ chứa revision đó; builder sẽ tái dựng và xác minh từng byte của chúng. Quá trình tái dựng thực thi lệnh `pnpm run build` đã khai báo của framework, bao gồm mọi bước sinh mã/khai báo bổ trợ, với chế độ đọc bộ nhớ đệm Turbo bị vô hiệu hóa. Quá trình này không thay thế bằng một danh sách tác vụ từng phần. Kết quả phải khớp với mã SHA-512 của mọi tệp lưu trữ đã commit trước khi cài đặt ứng dụng hoặc chạy các gate. Kho lưu trữ Git cục bộ là một nguồn được hỗ trợ và không yêu cầu phải push lên remote.

Quá trình dựng gói SDK hiện tại phân giải trình biên dịch từ lockfile của workspace. Đối với SDK thuộc phiên bản cũ, hãy giữ các công cụ dựng mà revision đó yêu cầu trong biến `PATH` của builder cô lập. Nếu các script dựng của nó gọi `npx`, hãy bao gồm npm CLI đi kèm với bản phân phối Node.js đã ghim. Hãy chạy lệnh dựng đã khai báo của gói trong cùng một image, với cùng `PATH` và chính sách mạng, trước khi kiểm định toàn bộ bản phát hành. Biên nhận (receipt) cho bản dựng đầy đủ sẽ xác định các artifact thu được.

Một thư mục controller cô lập giúp tách các bản đăng ký kiểm định và đầu ra khỏi registry của controller đang chạy. Hãy tạo một thư mục mới cho lần thử này, giữ daemon của nó ở trạng thái dừng và sử dụng cùng một thư mục cho cả hai lệnh:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Hãy đăng ký thư mục chứa `omnitron.config.ts`, thư mục này có thể nằm lồng bên trong một monorepo. Khai báo các gate thông qua `omnitron.release.gates` trong `package.json` của workspace hoặc tệp `scripts/gates.mjs` hiện có (tệp này phải là một Git blob thông thường trong commit đã ghim), tuyệt đối không dùng cả hai. Trường tùy chọn `omnitron.release.gateTimeoutMinutes` ánh xạ tên các `omnitron.release.gates` đã khai báo tới giới hạn thời gian tính theo số phút nguyên (`1..1440`, mặc định `120` phút, được ghi nhận trong mỗi `GateOutcome.timeoutMs`). Builder xác minh tên các gate trong `package.json`, thời gian chờ, các đầu vào Git của `omnitronEsbuildRecovery` và nội dung script — cũng như sự hiện diện/kiểu của `scripts/gates.mjs` — đối chiếu với commit Git đã ghim sau khi cài đặt và trước **mỗi** gate script để các lifecycle hook không thể thay đổi chính sách gate sau khi checkout. Nếu không có cả hai, manifest sẽ ghi nhận `not-run`; bản thân một artifact không phải là bằng chứng cho thấy các bài kiểm thử đã đạt. `OMNITRON_HOME` chỉ cô lập trạng thái của controller, không cô lập cơ sở dữ liệu kiểm thử, cổng ứng dụng hoặc các dịch vụ bên ngoài. Hãy cấu hình riêng các thành phần đó cho các bước kiểm tra của dự án.

### Giữ nguyên ngữ nghĩa phân giải của trình quản lý gói {#keep-package-manager-resolution-semantics}

Một bản phát hành đã kiểm tra bảo toàn đồ thị dependency production được cài đặt từ frozen lockfile của nó. Cơ chế tái sử dụng bản dựng băm (hash) các quy tắc ghi đè pnpm đang có hiệu lực, thứ tự của chúng và nội dung các tệp lưu trữ ghi đè cục bộ. Do đó, các tệp được định danh theo phiên bản, alias, selector theo gói cha và các mục loại bỏ dependency đều tham gia vào cùng một định danh bản dựng mà không bị chuyển đổi sang quy tắc của trình quản lý gói khác. Thay đổi các byte của tệp lưu trữ tại cùng một đường dẫn sẽ làm mất hiệu lực tái sử dụng; ngược lại, một bản checkout giống hệt tại một đường dẫn tạm thời khác thì không. Các tệp lưu trữ ghi đè cục bộ phải nằm bên trong workspace đã chọn và giữ nguyên các byte đã xác minh.

Một gói mã nguồn có thể cài đặt bằng npm là một đầu ra khác. Các dạng ghi đè mà nó hỗ trợ hẹp hơn. Cụ thể, `parent>child` của pnpm chỉ nhắm tới một gói con trực tiếp, trong khi ghi đè lồng nhau của npm lại ảnh hưởng cả các gói hậu duệ sâu hơn. Omnitron từ chối thực hiện chuyển đổi không được hỗ trợ thay vì nới rộng phạm vi ảnh hưởng của nó. Các tệp lưu trữ cục bộ được định danh theo phiên bản cũng yêu cầu đường dẫn bản phát hành đã kiểm tra:

```bash
omnitron release build <project>
```

Lệnh này đóng gói đồ thị đã cài đặt và xác minh cho mục tiêu đã chọn. Nó không nới lỏng các bước kiểm tra tiếp nhận đối với mã nguồn, lockfile, tệp lưu trữ hay runtime. Xem chi tiết tại [ngữ nghĩa ghi đè của pnpm](https://pnpm.io/settings/dependency-resolution#overrides) và [ngữ nghĩa ghi đè gói của npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Tách biệt danh tính kho lưu trữ khỏi thông tin xác thực {#keep-repository-identity-separate-from-credentials}

Địa chỉ kho lưu trữ sẽ trở thành thông tin nguồn gốc bản dựng công khai trong CLI, Console và các manifest được xuất ra. Hãy sử dụng Git credential helper hoặc SSH agent để xác thực. Các bản dựng phát hành sẽ từ chối các URL remote chứa thông tin người dùng HTTP, mật khẩu, tham số truy vấn hoặc phân đoạn trước khi clone hoặc ghi lại các địa chỉ đó. Tên người dùng SSH thông thường và đường dẫn kho lưu trữ cục bộ vẫn được hỗ trợ.

Một manifest hiện có nhưng không an toàn hoặc sai định dạng sẽ được báo cáo là **manifest không hợp lệ**, kèm theo lý do từ chối an toàn; nó không được hiển thị như một bản dựng chưa hoàn tất. Danh mục sẽ giữ lại siêu dữ liệu thô của nó, bao gồm cả các manifest của bên tạo được nhúng bên trong. Quá trình kiểm tra tiếp nhận xác minh cùng các danh tính đó mà không làm thay đổi các byte đã ghim của chúng. Hãy khôi phục một manifest gốc đã xác minh hoặc tạo một bản phát hành mới với remote không chứa thông tin xác thực; việc chỉnh sửa một manifest đã chọn sẽ làm mất hiệu lực mã digest của nó.

### Vận hành dự án độc lập {#independent-project-operations}

Một nhóm dự án có thể gửi yêu cầu dựng lên controller từ CLI hoặc từ **Releases → Build** trong Console. Cả hai đều gửi tới cùng một dịch vụ Netron. ID tác vụ trả về dùng để định danh công việc trên các client. Việc đóng client vẫn giữ tác vụ dưới sự giám sát của controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Chạy `omnitron --json release preflight` để kiểm tra các công cụ đã cài đặt, các slot dựng và khả năng hỗ trợ xuất bản. Hộp thoại dựng trên Console đọc cùng các năng lực này và tôn trọng các controller cũ hơn chỉ có một builder độc quyền. Các dự án khác nhau có thể dựng đồng thời. Yêu cầu gửi trùng lặp sẽ bị từ chối kèm theo ID tác vụ đang tồn tại. Sử dụng ID đó để theo dõi hoặc hủy tác vụ. Theo mặc định, controller khởi chạy tối đa hai bản dựng cùng lúc, hoặc một bản dựng trên builder đơn CPU. Thiết lập `releaseBuildConcurrency` trong cấu hình instance để phù hợp với năng lực CPU, bộ nhớ, ổ đĩa và dịch vụ kiểm thử. Các dự án tiếp theo sẽ chờ theo thứ tự gửi. Việc hủy một tác vụ đang xếp hàng sẽ xóa bỏ nó trước khi cài đặt hoặc thực thi. Mỗi tác vụ đang chạy đều có thư mục mã nguồn, nhật ký, nhóm tiến trình và tín hiệu hủy riêng.

Các tác vụ đang xếp hàng và đang chạy xuất hiện trong giao diện **Releases** của dự án. Workspace toàn cục hiển thị các tác vụ đang hoạt động trên toàn bộ các dự án. Người vận hành có thể hủy từng tác vụ. Người xem có thể kiểm tra tiến độ của tác vụ. Việc ghi đè biến môi trường yêu cầu quyền quản trị viên. Lịch sử tác vụ giữ lại tên biến môi trường và lược bỏ giá trị của chúng. Sau khi khởi động lại controller, manifest cuối cùng sẽ giúp khôi phục kết quả. Một tác vụ chưa hoàn tất được đánh dấu là bị gián đoạn và luôn sẵn sàng để kiểm tra. Hãy gửi một yêu cầu mới để thử lại tác vụ đó.

#### Triển khai bản phát hành đã kiểm định {#deploy-a-qualified-release}

Hãy dựng trên một máy khớp với môi trường thực thi mục tiêu, bao gồm tệp thực thi Node, ABI và libc. Điểm đầu vào chạy tiền cảnh `release build` hỗ trợ các CI builder cô lập không có controller đang hoạt động. Một kho lưu trữ phát hành dùng chung tương thích S3 đã được cấu hình sẽ luân chuyển các bản phát hành đã kiểm định giữa builder và controller. Chỉ mục được xuất bản sau khi toàn bộ các byte đã được tải lên đầy đủ. Các trình ghi hiện tại định địa chỉ từng payload theo mã SHA-256 và commit chỉ mục định dạng 2 bằng thao tác S3 PUT có điều kiện. Các trình xuất bản đồng thời với các bản dựng khác nhau nhưng cùng ID không thể ghi đè lên payload đã thắng. Các phép đo đồng thời của cùng một bản dựng sẽ hợp nhất vào chỉ mục hiện tại. Các trình đọc sẽ xác minh từng payload và manifest trước khi cài đặt bản phát hành.

Hãy nâng cấp các controller thực hiện xuất bản hoặc kéo dữ liệu từ kho lưu trữ dùng chung trước khi bật chế độ ghi định dạng 2. Các trình đọc hiện tại cũng chấp nhận định dạng 1. Một chỉ mục cũ không thay đổi sẽ giữ nguyên ở định dạng 1. Việc cập nhật nội dung của nó hoặc chạy lệnh sửa chữa sẽ xuất bản một bản chụp định dạng 2 đã xác minh. Các ứng dụng đã cài đặt từ trước vẫn sử dụng lựa chọn cục bộ của chúng. Điểm cuối S3 phải hỗ trợ các thao tác PUT có điều kiện và strong ETag.

```bash
# On a controller running on the build target
omnitron --json release build example --for test --publish --detach
omnitron release job <job-id> --follow

# On the deployment controller
omnitron --json stack check-release example test <release-id>
omnitron --json stack prepare-release example test <release-id>
omnitron stack start example test --release <release-id>
omnitron stack progress example test
omnitron --json release status example
```

**Releases → Build a release** cung cấp tùy chọn **Xuất bản bản dựng đã xác minh lên kho lưu trữ dùng chung** khi controller thông báo có đích lưu trữ đã cấu hình. Cả hai client đều gửi cùng một tác vụ. Quá trình xuất bản bắt đầu sau khi toàn bộ các gate vượt qua kiểm tra và các artifact được yêu cầu đã dựng xong. Biên nhận cuối cùng bao gồm mã SHA-256 của chỉ mục. Nếu controller bị mất phản hồi, hãy kiểm tra tác vụ và dùng `release push <id>` để đối soát bản dựng đã hoàn tất. Một builder cô lập vẫn có thể chạy bản dựng tiền cảnh và xuất bản thư mục đã kiểm tra của nó bằng `release push` từ một máy đã được cấu hình.

**Releases → Deploy** và hộp thoại phát hành của stack chấp nhận lựa chọn từ danh mục hoặc một ID phát hành chính xác. Bước kiểm tra ban đầu chỉ có quyền đọc. **Tải về và xác minh** sẽ chuyển bản phát hành còn thiếu vào danh mục của controller và lặp lại quá trình kiểm tra tiếp nhận mục tiêu. Bước chuẩn bị cũng dàn dựng sẵn các tệp lưu trữ đã cài đặt cho một stack cục bộ. Người vận hành trên các stack khác nhau cùng yêu cầu một bản phát hành còn thiếu sẽ dùng chung lượt tải xuống. Một thư mục cục bộ chưa hoàn tất sẽ được giữ nguyên vẹn để phục vụ điều tra. Lệnh `stack start --release` tường minh có thể tự tải trực tiếp từ kho lưu trữ đã cấu hình. Cơ chế tự động khôi phục chạy lại sẽ sử dụng lựa chọn đã cài đặt.

Trong quá trình khởi chạy, CLI tương tác và Console hiển thị các quan sát thay đổi về node và ứng dụng cho dự án, stack và bản phát hành đã chọn. Hộp thoại có thể mở stack trong khi quá trình thực thi vẫn tiếp tục. Một quá trình truyền tải hoàn tất hoặc luồng tiến độ không khả dụng không đồng nghĩa với việc quá trình khởi chạy đã kết thúc ổn định. Sau khi triển khai, hãy kiểm tra các biên nhận khởi chạy và trạng thái sẵn sàng của ứng dụng. Thao tác khôi phục (rollback) sử dụng bản phát hành đã xác minh trước đó thông qua cùng các thao tác kiểm tra tiếp nhận và khởi chạy. Hãy kiểm tra tính tương thích của cơ sở dữ liệu và lưu giữ một điểm khôi phục riêng cho stack khi một lượt di trú dữ liệu làm thay đổi dữ liệu lưu trữ bền vững.

Các slot dựng và hợp đồng thuê triển khai (deployment lease) bảo vệ những tài nguyên khác nhau. Trên các node tách biệt, các dự án triển khai độc lập. Các lượt triển khai bất biến sẽ chờ tối đa năm phút đối với một tiến trình ghi đã xác định trên một node dùng chung. Thiết lập `settings.deploymentLeaseWaitSeconds` từ 0 đến 1800 trong khai báo của stack. Giá trị 0 sẽ báo cáo tranh chấp ngay lập tức. Lệnh `stack progress` và giao diện triển khai trên Console hiển thị node đang bị chiếm dụng cùng stack đang giữ nó. Các node khác đã chiếm quyền sẽ được giải phóng trong lúc chờ đợi. Một bước kiểm tra tiếp nhận mới sẽ diễn ra trước thao tác thay đổi đầu tiên sau khi hết tranh chấp. Một lệnh từ xa chưa được giải quyết đòi hỏi phải kiểm tra trực tiếp. Tất cả các node mục tiêu phải kết nối được để cấp phát hợp đồng thuê của chúng cho một lượt triển khai bất biến.

Thiết kế mặt phẳng điều khiển mô tả các ranh giới quyền sở hữu và kịch bản lỗi đối với các máy chủ dùng chung. [Kiểm tra và thiết kế triển khai đa dự án](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Kiểm tra nguồn gốc migration {#inspect-migration-provenance}

Một artifact ứng dụng ghi lại gói Git sở hữu nó trong
`artifacts[].packageSource`. Bản đồ `migrations` xác định các tệp migration
được theo dõi; `migrationPrograms` xác định các module đầu vào được khai báo
tường minh, bao gồm cả các registry có tên tệp không chứa `migrations`.

Mỗi mục được khai báo ghi lại đường dẫn nguồn, Git blob và SHA-256, cùng với
đường dẫn đã biên dịch và SHA-256 từ closure được đóng gói thực tế. Trình dựng
sử dụng cùng quyền sở hữu cơ sở dữ liệu và các phần ghi đè stack như khi triển
khai. Với `--for <stack>`, nó ghi lại các khai báo của stack đó. Khi không có
stack được chọn, nó kết hợp các stack đã cấu hình và từ chối các liên kết xung
đột. Nó xác minh các tệp vật lý và các byte nguồn đã commit mà không thực thi
mã ứng dụng hay mã migration.

Nguồn gốc chương trình không chứng minh được các migration nào đã chạy trong cơ
sở dữ liệu, cũng không kiểm kê mọi tệp nguồn được import. Một registry có thể
thay đổi khi thêm migration; dấu vân tay (fingerprint) của nó tách biệt với bản
đồ tệp migration bất biến. Trình chạy Kysera dùng chung vẫn chịu trách nhiệm so
sánh nội dung các migration đã áp dụng với lịch sử cơ sở dữ liệu. Các ứng dụng
được nhập vẫn giữ lại bản ghi của bên tạo. Việc thiếu bản ghi trong một artifact
cũ hơn có nghĩa là **không xác định**, và một bản đồ tệp migration trống không
chứng minh rằng không có chương trình migration.

### Kiểm tra gói lưu trữ mà không cần chạy {#inspect-an-archive-without-running-it}

Sử dụng điểm vào công khai `@omnitron-dev/omnitron/release-archive` khi công cụ
cần kiểm tra ngoại tuyến các module đã biên dịch, tệp nhị phân gốc hoặc tài
nguyên tĩnh:

```ts
import { inspectReleaseArtifact } from '@omnitron-dev/omnitron/release-archive';

const inspected = await inspectReleaseArtifact(releaseId, 'api', {
  files: [
    { path: 'dist/native/service' },
    { path: 'dist/native/asset.json', includeContents: true },
  ],
});
if (inspected.manifestSha256 !== trustedManifestSha256) {
  throw new Error('Release differs from the trusted selection');
}
```

Lấy `trustedManifestSha256` từ lựa chọn release đã được rà soát, độc lập với
kho lưu trữ đang kiểm tra. Kết quả bao gồm artifact tiêu thụ, bên tạo và đích
gốc của nó, closure đã xác minh, cùng kích thước và SHA-256 của từng tệp được
yêu cầu. Kho lưu trữ mặc định có thể được ghi đè bằng `releasesRoot`.

Quá trình kiểm tra tái sử dụng việc tải release, giải nén có giới hạn và xác
minh toàn bộ closure. Nó chấp nhận đích khác với máy thực hiện kiểm tra và
không bao giờ import mã ứng dụng, khởi động owner hay ghi nhận một bản cài đặt.
Các tệp được yêu cầu phải là các thành phần tệp thông thường vật lý. Quá trình
băm được thực hiện theo luồng; `includeContents` cho phép lấy tối đa 4 MiB cho
mỗi tệp và 16 MiB cho mỗi yêu cầu. Có thể yêu cầu tối đa 64 tệp, ngoài điểm vào
khởi chạy. Các bản sao nháp riêng tư sẽ bị xóa dù thành công hay thất bại. Các
giới hạn tài nguyên hiện có của trình xác minh toàn cây vẫn được áp dụng.

Điều này chứng minh tính toàn vẹn đối chiếu với manifest tin cậy, chứ không
phải quyền triển khai, các cổng kiểm duyệt release đã vượt qua, hành vi ứng
dụng hay độ an toàn của migration. Gói lưu trữ cũ không có bản ghi điểm khởi
chạy đã biên dịch, closure hoặc đích sẽ bị từ chối. Trình tải dùng chung xác
minh tất cả các gói lưu trữ trong release được chọn, vì vậy một artifact anh em
bị thiếu hoặc hỏng cũng khiến việc kiểm tra bị từ chối.

### Khớp đích thực thi {#match-the-execution-target}

Một gói lưu trữ ứng dụng được kiểm tra chứa mã đã biên dịch, các phần phụ thuộc
production, các gói tùy chọn đã cài đặt và các peer đã phân giải. Hãy dựng nó
với hệ điều hành, kiến trúc, tệp nhị phân Node và libc đích.
`omnitron release show <release>` và **Releases → Built with** hiển thị đích
này. Các manifest cũ hơn hiển thị *Target not recorded*. Đầu ra JSON cũng bao gồm
mã băm (digest) của tệp thực thi Node.

Ứng dụng sở hữu toàn bộ SDK và bộ điều hợp bootstrap của riêng mình. Việc cài
đặt cục bộ và từ xa đều bảo toàn cùng một đồ thị phụ thuộc đã lưu trữ: byte của
gói, peer, phần phụ thuộc tùy chọn và danh tính module vẫn giữ nguyên như những
gì đã được bản dựng chấp nhận. Một owner được cập nhật độc lập sẽ cung cấp khả
năng giám sát tiến trình và chính xác tệp thực thi Node; nó không thay thế các
gói Titan hoặc Omnitron của ứng dụng. Commit SDK của ứng dụng và commit của
owner là các danh tính tách biệt và có thể khác nhau.

Cả hai luồng đều sử dụng cùng cơ chế giải nén gói lưu trữ có giới hạn và xác
minh closure. Trước khi thực thi, chúng xác minh mã băm và kích thước của gói
lưu trữ, điểm vào khởi chạy đã biên dịch, đồ thị gói riêng tư, toàn bộ payload,
đích và các tùy chọn Node được phép. Quá trình phân phối có kiểm tra chạy ngoại
tuyến, không cài đặt thêm phần phụ thuộc hay liên kết lại đồ thị. Sự không khớp
sẽ từ chối thao tác kèm theo nguyên nhân; hãy dựng lại cho đích yêu cầu hoặc sửa
đầu vào đã khai báo thay vì chỉnh sửa một gói lưu trữ đã cài đặt.

Quá trình tiếp nhận từ xa và phân phối có kiểm tra sử dụng cùng một đầu dò owner
gốc đã được xác thực. Nó xác minh supervisor đã đăng ký, tiến trình đang chạy,
runtime được niêm phong và giao thức thực thi thường trú riêng tư Netron phiên
bản 1. Đầu dò đo đạc đích bằng tệp thực thi Node thực tế của owner, độc lập với
controller và shell đăng nhập SSH. Quá trình tiếp nhận so sánh nền tảng, kiến
trúc, phiên bản Node, ABI gốc, SHA-256 của tệp thực thi và libc với bên tạo của
từng artifact. Một commit framework trùng khớp không thể thay thế cho bằng chứng
này; các commit framework khác nhau vẫn hợp lệ.

Backend tiếp nhận cung cấp trình giải nén từ runtime đã được chứng thực của nó;
owner cung cấp liên kết thực thi. ID của owner, PID và epoch của controller được
kiểm tra trước khi phân phối, đăng ký và khởi động. Một giao thức không xác
định, daemon gắn cặp hoặc quyền cấp đã thay đổi sẽ từ chối thao tác. Các bước
kiểm tra này duy trì các yêu cầu hiện có về vai trò và cô lập bên nhận
(recipient-fencing); chúng không phải là một giao dịch xuyên suốt các node. Một
owner cũ hơn có thể chạy SDK tương thích riêng của ứng dụng mà không cần đòi hỏi
các khả năng biên nhận khởi chạy mới hơn.

Thiết lập tùy chọn `NODE_OPTIONS=--max-old-space-size=<MiB>` phải khớp với giá
trị được ghi trong gói lưu trữ. Các đường dẫn module bổ sung, trình nạp
(loader) và tải trước (preload) không thể được chứng thực. Việc xác minh
bootstrap release kiểm tra các cây Git theo từng lô có giới hạn, xác minh ứng
dụng đóng băng tính `treeSha256` trong một lượt duy nhất (và các lượt khởi chạy
cổ điển bỏ qua bước xác minh tiền nội kiểm dư thừa), và sau khi khởi động, owner
xác minh điểm vào ứng dụng, runtime và cây tệp đã cài đặt. Biên nhận khởi chạy
cho phép CLI và Console phân biệt lịch sử phân phối với release mà một tiến
trình đang thực sự chạy.

### Diễn giải một lần khởi động từ xa sau khi mất phản hồi {#remote-start-evidence}

Một kết nối bị gián đoạn để lại hai câu hỏi tách biệt. Node tiếp nhận đã khởi động ứng dụng chưa? Controller có thể xác nhận release nào đang chạy không? Hãy kiểm tra biên nhận khởi chạy của bên nhận, số lượng ứng dụng đang trực tuyến và trạng thái sức khỏe ứng dụng trước khi lặp lại lệnh khởi động.

Controller có thể đọc chẩn đoán theo phạm vi của bên nhận sau khi phản hồi SSH bị mất. Nó phân biệt giữa kết quả đang chờ, hết thời gian chờ, mất kết nối daemon và cấu hình đã thay đổi. Một lần khởi động một phần có thể bao gồm số lượng ứng dụng đang trực tuyến. Đầu ra CLI thô vẫn nằm lại trên node tiếp nhận.

Quá trình cấp phát (provisioning) có thể chờ tối đa hai phút khi các kiểm tra duy nhất chưa hoàn tất là những đầu dò sức khỏe Docker đầu tiên. Nó kiểm tra cùng các danh tính container và kết quả cấp phát hoàn chỉnh trước khi cài đặt ứng dụng.

### Ghim một stack cục bộ {#pin-a-local-stack}

Một stack cục bộ có thể giữ mã ứng dụng tách biệt khỏi bản checkout của nhà phát
triển. Release được chọn của nó xác định gói lưu trữ và manifest dùng cho các
lần khởi động sau. Cấu hình của dự án đã đăng ký vẫn cung cấp các thư mục làm
việc, môi trường, vị trí dữ liệu và hạ tầng. Một stack chưa từng chọn release
nào vẫn tiếp tục khởi động từ cây làm việc của nó.

Quá trình tiếp nhận so sánh các đầu vào nguồn của cấu hình với commit của
release. Các lệnh import tương đối có thể trỏ tới cấu hình anh em hoặc các tệp
dùng chung ở bất kỳ đâu trong cùng kho lưu trữ; các tệp đó và các thư mục cấu
hình được đóng gói kèm đều tham gia vào quá trình kiểm tra. Một liên kết tượng
trưng (symbolic link) được sử dụng và đích đã phân giải của nó đều tham gia: chỉ
thay đổi liên kết không thể âm thầm chọn một cấu hình khác có các byte hiện tại
giống hệt. Mọi liên kết được sử dụng phải được theo dõi, bao gồm các liên kết
trong đường dẫn thư mục; đích đã phân giải của nó phải nằm trong cùng kho lưu
trữ và không thể là một đầu vào nguồn bị bỏ qua. Các quy tắc tương tự áp dụng cho
các liên kết được sử dụng bởi các tệp cấu hình đóng gói kèm. Các liên kết không
được theo dõi hoặc thoát ra ngoài kho lưu trữ, đích bị bỏ qua, mã được import từ
bên ngoài kho lưu trữ và mã nguồn bên trong một Git submodule không có liên kết
đã xác minh riêng sẽ bị từ chối tiếp nhận.

Một lỗi kiểm kê đầu vào sẽ dừng quá trình chuẩn bị; nó không âm thầm thu hẹp
tập các tệp được kiểm tra. Các tệp runtime thông thường bị bỏ qua, chẳng hạn như
secret cục bộ trên máy được cấu hình đọc tường minh, vẫn là các đầu vào runtime
mà byte của chúng không được xác minh đối chiếu với commit của release. Ngoại lệ
này không làm cho mã được import bị bỏ qua hay đích bị bỏ qua của một symlink
đang dùng trở nên hợp lệ để tiếp nhận. Biên nhận nguồn không chứng thực mọi tệp
hoặc dịch vụ bên ngoài mà mã cấu hình tin cậy có thể đọc.

1. Dựng release của dự án cho đích thực thi cục bộ. Mỗi ứng dụng cần một điểm
   vào được đóng gói và một đồ thị phụ thuộc production hoàn chỉnh. Các ứng dụng
   bootstrap phải tự phân giải bộ điều hợp Titan và Omnitron tương thích của
   riêng chúng. Theo mặc định, bootstrap được đóng gói là `dist/bootstrap.js`.
   Đặt `releaseEntry` của ứng dụng để chọn một tệp JavaScript đã biên dịch khác
   bên trong gói của nó.
2. Chạy `omnitron --json stack prepare-release <project> <stack> <release>`.
   Quá trình chuẩn bị xác minh các gói lưu trữ và dàn dựng chúng trong một thư
   mục riêng tư. Nó có thể chạy trong khi stack đang phục vụ lưu lượng. Một quá
   trình chuẩn bị thành công có thể báo cáo `prepared: true`, `ok: false`,
   `state: "requires-stop"`. Các tệp đã sẵn sàng, nhưng các ứng dụng đang hoạt
   động vẫn sử dụng mã trước đó. Đối với một stack cục bộ được sở hữu độc lập,
   `declarations: "refresh-required"` có nghĩa là controller cần các khai báo từ
   ứng viên cụ thể này trước khi có thể rà soát việc bảo toàn. Quản trị viên chạy
   `omnitron topology refresh <project> <stack> --release <release>` trong khi
   bản triển khai hiện tại đang phục vụ. Kiểm tra mọi lỗi thu thập trên từng ứng
   dụng. Kiểm tra lại việc tiếp nhận và chạy `stack start <project> <stack>
   --release <release> --infrastructure preserve --dry-run` để rà soát các tài
   nguyên thực tế trước khi lên lịch dừng. Một vị trí đặt (placement) yêu cầu
   dừng vẫn sẽ báo cáo trạng thái đó.
3. Ghi lại lựa chọn hiện tại từ `omnitron --json stack status <project> <stack>`
   và thống nhất một khung thời gian bảo trì ứng dụng. Để giữ cho các cơ sở dữ
   liệu và các container khác của stack tiếp tục chạy, hãy rà soát
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, sau
   đó thực thi cùng chế độ đó với `--review <digest>`. Thao tác này dừng các
   ứng dụng, tắt tự động khôi phục chạy lại và bảo toàn quyền sở hữu hạ tầng cũng
   như release đã chọn. Xác nhận mọi biên nhận dừng trước khi tiếp tục. Chỉ bỏ
   `--keep-infrastructure` khi kế hoạch đã rà soát bao gồm việc gỡ bỏ container.
   Giữ sẵn release trước đó hoặc cây làm việc để khôi phục khi cần.
4. Chạy `omnitron stack start <project> <stack> --release <release>`. Xác minh
   tính sẵn sàng của ứng dụng và các kiểm tra sức khỏe đặc thù theo nguồn. Một
   lần khởi động thông thường tiếp theo, bao gồm cả quá trình khôi phục
   controller, sẽ chọn cùng manifest đó. Các lần tải lại dự án bảo toàn điểm vào
   release vật lý.

Controller lưu ID đã chọn và SHA-256 của manifest vào SQLite. Owner giữ các ứng
dụng ở trạng thái cô lập (fenced) trong khi định nghĩa của chúng thay đổi. Nếu
owner bị mất xác nhận trong quá trình chuyển đổi, hãy kiểm tra stack trước khi
phát lệnh khởi động tường minh để hoàn tất thao tác. Nội dung release bị thay đổi
hoặc bị thiếu sẽ chặn quá trình khởi chạy.

Trước khi kiểm thử khả năng khôi phục sau sự cố controller, hãy kiểm tra để
chắc chắn rằng `execution.recovery.status` là `ready` cho thế hệ mới. Việc dừng
hoặc khởi động một ứng dụng sẽ làm mất hiệu lực chứng chỉ trước đó. Một sự cố
xảy ra trước khi có chứng chỉ tiếp theo sẽ để owner thường trú tiếp tục phục vụ
các ứng dụng của nó còn supervisor chờ đối soát. Xem [Khôi phục sau sự cố
backend](./backend-handoff.md#recovery-after-a-backend-crash).

Để hoàn tác (roll back), hãy xác nhận các ứng dụng bị ảnh hưởng đã dừng và chạy
lại cùng lệnh khởi động với ID của release trước đó. Nếu nguồn ban đầu là cây
làm việc, hãy sử dụng `omnitron stack start <project> <stack> --working-tree`.
Lựa chọn này ảnh hưởng đến các lần khởi động lại sau đó. Các migration cơ sở dữ
liệu, lượt ghi bên ngoài và sự kiện đến trong thời gian ngừng hoạt động cần có
kế hoạch tương thích và khôi phục riêng. Việc hoàn tác mã nguồn không khôi phục
các dữ liệu đó.

Việc ghim cục bộ yêu cầu một execution owner độc lập đã kết nối trên macOS hoặc
Linux và mã băm của tệp thực thi Node được ghi lại tại thời điểm dựng. Một phân
bổ thuộc sở hữu của controller khác sẽ lấy release từ controller đó. Một
gateway cục bộ đang phục vụ thư mục tĩnh có thể thay đổi từ cây làm việc không
thể sử dụng lựa chọn release này. Một ứng dụng phụ thuộc vào script hoặc
symlink nằm ngoài gói lưu trữ phải đóng gói phần phụ thuộc đó trước khi có thể
được ghim.

### Thay đổi các ứng dụng của một stack cục bộ {#changing-a-local-stacks-applications}

Sử dụng cùng quy trình chuẩn bị bản phát hành, dừng có xem xét và khởi động tường minh khi một stack cục bộ thêm hoặc xóa ứng dụng. Một stack phát triển không ghim phiên bản cũng sử dụng cùng hợp đồng owner với cấu hình đã đăng ký của nó. Owner phải công bố `stoppedStackReconciliation@1`. CLI `stack prepare-release` và bước tiếp nhận bản phát hành của Console hiển thị những mục đăng ký được giữ lại nào sẽ bị loại bỏ. Một owner cũ hơn sẽ báo cáo yêu cầu nâng cấp owner trước khi bản phát hành được chọn thay đổi.

1. Giữ lại cấu hình trước đó, bản phát hành và kế hoạch khôi phục dữ liệu. Chuẩn bị cấu hình và bản phát hành mới, bao gồm đầy đủ các gói lưu trữ của producer cho bất kỳ ứng dụng nào được import. Chỉ riêng mã băm script của một worker dùng chung không ghim SDK mà nó import.
2. Xem xét và hoàn tất việc dừng **toàn bộ stack cũ**. Danh mục được giữ lại của nó bao gồm cả những ứng dụng đã bị xóa khỏi cấu hình đích. Sử dụng `--keep-infrastructure` khi cơ sở dữ liệu và các container khác của nó phải được giữ nguyên.
3. Khởi động tường minh bản phát hành mới. Owner xác minh chính xác các thế hệ đã dừng, hủy bỏ các trình theo dõi mã nguồn lỗi thời, cập nhật các định nghĩa được giữ lại và loại bỏ các mục đăng ký nằm ngoài đồ thị đích. Sau đó, nó tiếp nhận quy trình khởi động theo thứ tự phụ thuộc thông thường. Nhật ký, artifact và hạ tầng đều được bảo toàn.
4. Xác minh bản phát hành quan sát được và tình trạng hoạt động của từng ứng dụng. Sau một sự cố gián đoạn của controller, hãy kiểm tra trạng thái thực tế của owner và thử lại tường minh lệnh khởi động đã chọn. Quá trình khôi phục nguội đọc cùng lựa chọn SQLite đó. Quá trình khởi động hệ thống và tự động tiếp tục không bao giờ tự ý xóa các ứng dụng được giữ lại.

Để khôi phục về phiên bản trước, hãy dừng stack hiện tại, khôi phục cấu hình trước đó và chọn tường minh bản phát hành trước đó của nó. Các mục đăng ký đã bị loại bỏ trước đây sẽ được tạo lại từ các artifact đã niêm phong ban đầu đó. Một kế hoạch cũ lỗi thời, tiến trình thoát chưa được xác nhận, thao tác chưa hoàn tất hoặc thao tác ghi bền vững thất bại sẽ chặn quá trình chuyển đổi; điều này không được xem là một lần gỡ bỏ thành công.

Đối với các mở rộng một ứng dụng có thể hoàn tác trên bên nhận có công bố `stoppedStackReconciliation`, `omnitron stack check-release` và `omnitron stack start` chấp nhận `--infrastructure preserve --add-application <name>` (cho một ứng dụng độc lập không có phụ thuộc khởi động hoặc migration) và `--return-expansion <digest>` (kèm theo `--deployment-review`) để quay về trạng thái ban đầu một cách gọn gàng.

Khi đó, một stack phát triển riêng biệt có thể cung cấp HMR trong khi một stack dịch vụ dùng chung vẫn giữ đồ thị producer đã niêm phong của nó. Việc tách một stack hỗn hợp hiện có vẫn đòi hỏi một lần dừng có xem xét đối với tất cả các ứng dụng thuộc stack cũ đó. Cơ chế này không cung cấp tính năng dừng hoặc chọn mã nguồn công khai bền vững cho từng ứng dụng riêng lẻ, và không làm cho việc chuyển đổi toàn bộ stack trở nên an toàn nếu không xem xét các dịch vụ dùng chung mà nó tác động.

### Chế độ phát triển và bản phát hành đã chọn {#development-mode-and-a-selected-release}

Một stack cục bộ có thể chạy từ cây làm việc đã đăng ký của nó hoặc từ một bản phát hành đã chọn. Một máy chủ cục bộ, một bản checkout dự án được dùng làm `cwd`, và `watch: true` không hàm ý rằng mã đang chạy xuất phát từ bản checkout đó. Hãy kiểm tra danh tính bản phát hành quan sát được và điểm vào của từng ứng dụng. Một máy chủ web tĩnh đã đóng gói không chạy Vite hay cung cấp HMR; việc chỉnh sửa bản checkout không thể cập nhật máy chủ đó.

Lựa chọn bền vững hiện tại áp dụng cho **toàn bộ stack**. `stack start --working-tree` thay đổi các lần khởi chạy sau này cho tất cả các ứng dụng của stack và yêu cầu dừng có xem xét đối với stack đó. `project reread` bảo toàn bản phát hành đã chọn. Hiện tại chưa có cơ chế chuyển đổi bền vững theo từng ứng dụng giữa mã trên cây làm việc và mã bản phát hành. Không được tự ý thay thế payload đã cài đặt hoặc định nghĩa lại mục nhập owner một cách riêng tư để mô phỏng cơ chế đó: làm vậy sẽ bỏ qua cơ chế chọn lựa và có thể bị mất khi khôi phục.

Một quá trình chuyển đổi đáng tin cậy theo từng ứng dụng đòi hỏi cùng một lựa chọn mã nguồn được lưu bền vững trong khởi động, đọc lại và chẩn đoán, cùng với một chuyển đổi owner có phạm vi giới hạn ở các ứng dụng được chọn. Nó phải bảo toàn danh tính của các tiến trình khác, chịu được gián đoạn của controller và giữ lại mã nguồn trước đó để khôi phục. Cho đến khi hợp đồng đó được triển khai và kiểm chuẩn, một stack chứa các dịch vụ khoa học hoặc sản xuất dùng chung không được phép chuyển sang chế độ phát triển như một cách sửa lỗi frontend.

### Sử dụng ứng dụng từ một dự án khác {#use-an-application-from-another-project}

Một consumer có thể ghim một ứng dụng từ một bản phát hành producer được build độc lập. Bản phát hành producer phải đã tồn tại trong kho bản phát hành của controller. Lấy ID và giá trị `manifestSha256` chính xác của nó bằng lệnh `omnitron --json release show <release-id>`; Console hiển thị cùng giá trị băm đó tại **Releases → Built with → Manifest SHA-256**. Ghi lại cả hai giá trị vào cấu hình consumer:

```ts
{
  name: 'collector',
  releaseFrom: {
    release: producerReleaseId,
    manifestSha256: producerManifestSha256,
    app: 'feed',
  },
  env: { CAPTURE_MODE: 'continuous' },
}
```

Build consumer thông qua lệnh `omnitron release build` thông thường. Lệnh này kiểm tra các cổng kiểm soát của producer, kích thước và giá trị băm của gói lưu trữ, điểm vào đóng băng, nguồn gói và đích thực thi. Một gói lưu trữ cũ không có các bản ghi đó không thể được import. Bí danh của consumer chỉ thay đổi tên ứng dụng trong stack của nó; nó không build lại gói lưu trữ hay thay thế SDK của producer. Consumer mang chính xác các byte manifest của producer và gói lưu trữ của nó, vì vậy nó vẫn tự chứa đầy đủ ngay cả khi bản phát hành producer độc lập bị xóa khỏi kho sau này. Các lần import lồng nhau bảo toàn mọi tham chiếu producer và kết quả cổng kiểm soát độc lập của từng producer.

Trong **Releases → Artifacts**, mở rộng phần nguồn của một ứng dụng để xem kho lưu trữ và commit của producer, commit SDK, đích thực thi và chuỗi manifest. Đầu ra văn bản và JSON của CLI hiển thị cùng nguồn gốc theo từng ứng dụng như vậy. Các trường nguồn cấp cao nhất của consumer vẫn mô tả bản build của chính nó. Đây là các thông tin đầu vào build đã được ghi nhận; các quan sát khởi chạy hiện tại vẫn nằm trong **Deployment state**.

Các ứng dụng được import hiện sử dụng quy trình cài đặt bản phát hành **cục bộ** đã xác minh. Chuẩn bị và chọn bản phát hành consumer như đã mô tả ở trên. Tệp thực thi Node, ABI và nền tảng của producer phải khớp với execution owner cục bộ, đồng thời adapter và các phần phụ thuộc của riêng nó phải nằm bên trong gói lưu trữ. Thư mục làm việc mặc định của nó là gói đã cài đặt. Một `cwd` tường minh có thể chỉ định dữ liệu có thể thay đổi bên ngoài, nhưng không được đưa mã runtime hoặc các phần phụ thuộc từ bản checkout phát triển trở lại. Một mục nhập `releaseFrom` cũng không thể ghi đè `bootstrap`, `script`, `releaseEntry`, `releaseRoot` hoặc bật trình theo dõi.

Bước chuẩn bị xác minh mã mà không thực thi bootstrap của producer. Các chi tiết về điều kiện tiên quyết và cấu trúc liên kết vẫn chưa xác định cho đến khi khai báo của nó khả dụng thông qua vòng đời ứng dụng thông thường; một import chưa được giải quyết sẽ được báo cáo tường minh. Khi thay thế một bản phát hành đã chọn, các bước kiểm tra migration sẽ so sánh gói producer thực tế và các tệp migration hiện có của nó. Việc thiếu thông tin nguồn gốc trước đó hoặc các migration đã áp dụng bị thay đổi sẽ chặn bản cập nhật.

Việc triển khai từ xa một ứng dụng được import bị từ chối trước khi thay đổi cấp phát hoặc đăng ký. Nó cần các khai báo triển khai do producer thu thập và một owner từ xa tương thích; một bản import cục bộ không cấp các khả năng đó. Các owner cục bộ cũ hơn có thể chạy gói đã xác minh trong khi không báo cáo biên nhận khởi chạy nào. Bản phát hành đã chọn và các tệp đã kiểm tra vẫn là bằng chứng hữu ích, nhưng không cái nào được trình bày như một danh tính tiến trình hiện tại đã được xác nhận.

### Gắn kết một artifact bản phát hành vào dịch vụ Docker cục bộ {#mount-a-release-artifact-in-a-local-docker-service}

Sử dụng `infrastructure.artifactVolumes` khi một dịch vụ như gateway cần các tệp được đóng gói trong một artifact ứng dụng. Ví dụ, một gateway có thể phục vụ thư mục `dist/public` của một ứng dụng được ghim có tên `web`:

```ts
infrastructure: {
  services: {
    gateway: { ports: {}, env: {}, docker: { image: gatewayImage } },
  },
  artifactVolumes: {
    website: { service: 'gateway', app: 'web', directory: 'dist/public', target: '/srv/site' },
  },
}
```

Khai báo `web` trong `apps`. Đặt `enabled: false` khi gateway phục vụ các tệp của nó và stack không nên khởi động tiến trình web nào. Trình build bản phát hành sẽ bao gồm artifact được tham chiếu, kiểm tra khai báo gắn kết và ghi nhận mọi chương trình migration được khai báo. Việc build bản phát hành consumer đầu tiên không yêu cầu stack đang chạy hoặc bản cài đặt consumer hiện có nào.

Trước khi khởi động stack, hãy chuẩn bị và chọn bản phát hành consumer. Omnitron xác minh payload đã cài đặt và gắn kết thư mục của nó ở chế độ chỉ đọc tại `target`. Chẩn đoán stack trong CLI và Console nêu tên ứng dụng, dịch vụ và đích vẫn đang chờ được chọn. Cấu trúc liên kết có thể hiển thị dịch vụ đã khai báo trước khi artifact của nó được cài đặt.

### Đọc nguồn gốc của ứng dụng đang thực thi {#read-the-executing-applications-origin}

Một ứng dụng đã đóng gói có thể sử dụng điểm vào công khai `@omnitron-dev/omnitron/runtime` để gắn kết đầu ra bền vững của nó với các byte đã được tiếp nhận cho lần khởi chạy đó. Quy trình bootstrap thông thường của Omnitron cung cấp `RUNTIME_CONTEXT` thông qua cơ chế tiêm phụ thuộc của Titan trước khi các provider khởi tạo sớm được khởi chạy. Điều này không thêm phụ thuộc vào Omnitron cho bản thân Titan.

`InstalledRuntimeContext` có hai trạng thái tường minh:

| Trạng thái | Ý nghĩa | Hành vi ứng dụng |
| --- | --- | --- |
| `verified` | Điểm vào đã biên dịch, payload đã cài đặt, liên kết SDK, tệp thực thi Node và các tùy chọn được phép khớp với biên nhận cài đặt riêng tư. | Ghi lại danh tính producer và consumer cùng với đầu ra mới. |
| `unavailable` | Môi trường phát triển hoặc bản cài đặt cũ không có hợp đồng nguồn gốc tương thích. | Báo cáo nguồn gốc không xác định hoặc từ chối thao tác yêu cầu nó. |

Siêu dữ liệu sai định dạng, payload bị thay đổi hoặc runtime không khớp sẽ ném ra `RuntimeOriginVerificationError`. Các lỗi này không bao giờ trở thành ngữ cảnh không khả dụng. Các tiến trình con của bootstrap đã xác minh phải nạp các module đã biên dịch từ cùng bản cài đặt đã được kiểm tra. Quá trình phát triển trên cây làm việc vẫn giữ đường dẫn nạp thông thường của nó.

Ngữ cảnh đã xác minh chứa `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` và `observedAt`. Các artifact được import giữ lại bản phát hành, manifest, gói lưu trữ, commit dự án và commit SDK của producer ban đầu. Consumer ghi nhận riêng bản phát hành đã chọn và bí danh ứng dụng. Quá trình chuẩn bị cục bộ và tạo biên nhận từ xa sử dụng cùng một ánh xạ nguồn gốc. Khi một owner tương thích xác minh liên kết consumer, CLI và Console nhóm các ứng dụng của nó dưới bản phát hành đã chọn đó và giữ lại từng producer ban đầu trong phần bằng chứng mở rộng. Do đó, các producer khác nhau trong cùng một bản phát hành consumer không bị nhầm lẫn là các lần triển khai xung đột. Bằng chứng consumer bị thiếu hoặc sai định dạng không bao giờ trở thành lựa chọn đã xác nhận; các biên nhận khởi chạy cũ vẫn giữ nguyên ý nghĩa ban đầu của chúng.
Các bản import từ xa vẫn tuân theo các giới hạn triển khai được mô tả ở trên.

`ownerAttestation` có giá trị tường minh là `null`: việc xác minh payload lúc khởi động không phải là biên nhận khởi chạy của owner tiến trình hay xác minh liên tục bộ nhớ đang chạy. Một owner cũ hơn có thể thực thi ứng dụng trong khi danh tính khởi chạy của nó vẫn không được báo cáo. SDK ứng dụng không thể tự thêm các khả năng owner không được hỗ trợ.

Đối với một script đã biên dịch độc lập, hãy gọi `verifyInstalledRuntime(new URL(import.meta.url))` trước khi bắt đầu công việc. Thao tác này xác minh điểm vào script thực tế; biến môi trường, Git HEAD của bản checkout mã nguồn và phiên bản gói không thể thay thế cho việc này. Các DTO trên trình duyệt có thể sử dụng `ArtifactIdentity`, `assertArtifactIdentity` và `parseArtifactIdentity` từ `@omnitron-dev/omnitron/runtime/identity` mà không cần import các API hệ thống tệp hoặc tiến trình. Việc phân tích cú pháp chỉ xác thực sáu trường danh tính; nó không tiếp nhận artifact hay chứng minh rằng bên gọi đã cung cấp siêu dữ liệu trung thực.

Đối với trình thu thập dữ liệu, hãy ghi nhận một phiên nạp dữ liệu cùng với ngữ cảnh này trước khi mở luồng bên ngoài, và bảo toàn danh tính phiên đó xuyên suốt quá trình xử lý ở các bước sau. Không dán nhãn lại các bản ghi lịch sử hoặc thông điệp của producer khác bằng runtime của trình tổng hợp hiện tại. Hãy giữ nguyên trạng thái thiếu bằng chứng lịch sử một cách tường minh.

### Đóng gói bản phát hành dành riêng cho dự án {#package-a-project-specific-release}

Sử dụng điểm vào không giao diện `@omnitron-dev/omnitron/release-archive` khi một dự án bổ sung manifest có chữ ký riêng hoặc các artifact native. Đưa các tệp đã phê duyệt vào một thư mục chuẩn bị mới, sau đó tạo các mã băm trước khi thêm manifest của bạn.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` từ chối các symlink. Trình ghi gói lưu trữ cũng hỗ trợ các liên kết tương đối nội bộ cho đồ thị phụ thuộc, sắp xếp các mục, bảo toàn bit thực thi và loại bỏ dấu thời gian của hệ thống tệp. Cơ chế tạo độc quyền giúp bảo vệ một bản phát hành hiện có khi hai trình build hoàn tất cùng lúc.

## Build và kiểm tra {#build-and-inspect}

Đăng ký dự án và commit tệp `pnpm-lock.yaml` của dự án đó. Commit dự án được chọn sẽ quyết định cách controller lấy framework.

- **Package registry.** Khai báo `@omnitron-dev/omnitron` trong một workspace importer. Controller sẽ phân giải cấu hình registry của dự án, đối chiếu các tệp nén gốc với mã băm SHA-512 trong lockfile, xác minh commit nguồn chung của chúng và kiểm tra các tệp gói đã cài đặt. Không cần một bản checkout Omnitron đặt song song bên cạnh. Các tệp nén phải chứa giá trị `gitHead` đầy đủ; những gói cũ hơn không có bằng chứng này sẽ không thể xác lập commit framework của chúng. Thông tin xác thực registry thuộc về cấu hình trình quản lý gói, không nằm trong release manifest.
- **Tệp nén framework được commit.** Một workspace có thể ghim các tarball framework cục bộ trong Git. Hãy cung cấp chính xác commit nguồn qua `--omni-commit <sha>`. Trình build bản phát hành sẽ build độc lập commit đó từ nguồn đã chọn, so sánh nội dung gói với các tệp nén, kiểm tra mã băm SHA-512 trong lockfile của chúng và xác minh các tệp gói đã cài đặt. Không bắt buộc phải có nhà cung cấp lưu trữ mã nguồn hay tên nhánh nào. Một manifest do dự án sử dụng tự ghi không thể tự mình xác lập nguồn gốc của gói.
- **Checkout được liên kết.** Đối với việc phát triển framework, hãy trỏ các liên kết workspace tới một bản checkout Omnitron duy nhất. Controller sẽ build các gói được liên kết từ bản sao sạch của nó. Việc trộn lẫn các gói framework được liên kết và gói từ registry sẽ khiến quá trình build thất bại.

### Đọc kết quả build {#read-the-build-result}

Một manifest được lưu giữ đồng nghĩa quá trình đóng gói đã hoàn tất; điều đó không có nghĩa là bản phát hành đã vượt qua các bước kiểm tra. CLI và Console diễn giải cùng một tập kết quả gate và artifact đã ghi nhận. `release build` chỉ thoát với mã **0** khi mọi bước kiểm tra được ghi nhận đều đạt và không có artifact nào thất bại, mã **1** nếu có bước kiểm tra hoặc artifact thất bại, và mã **2** khi thiếu bước kiểm tra hoặc có bước kiểm tra chưa hoàn thành (bao gồm `--skip-gates`, hết thời gian chờ và các bước kiểm tra bị buộc dừng). Lỗi thất bại có độ ưu tiên cao hơn các bước kiểm tra chưa hoàn thành. Các tín hiệu và ngoại lệ xảy ra sớm hơn trong quá trình build vẫn giữ nguyên mã thoát khác 0 thông thường của chúng.

Console đánh dấu bản build không thành công là thất bại, hiển thị lý do cụ thể theo từng gate hoặc artifact, đồng thời lưu giữ mã phát hành, manifest, nhật ký và từng kết quả riêng lẻ để phục vụ chẩn đoán. Các bước kiểm tra build thành công không đồng nghĩa với việc cấp phép triển khai: quá trình xét duyệt đích đến, nguồn, runtime, vai trò và vòng đời vẫn chạy khi chọn bản phát hành.

### Chọn nguồn SDK {#choose-an-sdk-source}

Vị trí lưu trữ kho mã nguồn và mức độ tin cậy là hai vấn đề tách biệt. Omnitron sử dụng Git thay vì API của nhà cung cấp dịch vụ lưu trữ để kiểm tra lịch sử mã nguồn. GitHub, GitLab, máy chủ riêng, bản sao (mirror) và kho mã nguồn cục bộ đều dùng chung một hợp đồng. Kho mã nguồn của gói chính thức chỉ là giá trị mặc định được cung cấp bởi siêu dữ liệu của gói đó, không phải yêu cầu bắt buộc của nền tảng.

Giữ các cấu hình mặc định của dự án ngay cạnh các release gate hiện có trong tệp `package.json` của workspace:

```json
{
  "omnitron": {
    "framework": {
      "repository": "ssh://git@forge.example/platform/omni.git",
      "ref": "refs/heads/stable"
    },
    "release": {
      "gates": ["typecheck", "test"]
    }
  }
}
```

`repository` chọn nguồn SDK thực tế. `ref` là tùy chọn: một giá trị đầy đủ dạng `refs/heads/...` yêu cầu chính xác commit đó phải thuộc nhánh tương ứng; một giá trị đầy đủ dạng `refs/tags/...` yêu cầu commit phải khớp với thẻ (tag) đó. Việc bỏ qua trường này không ngầm hiểu là `main`. Cấu hình được đọc từ commit dự án đã chọn. Việc lựa chọn tuân theo một thứ tự duy nhất: cấu hình ghi đè cho lần build, cấu hình `omnitron.framework` đã commit, rồi đến siêu dữ liệu kho mã nguồn của gói framework đã khóa trong lockfile. Các gói cũ không có siêu dữ liệu kho mã nguồn sẽ dùng kho mã nguồn được khai báo của gói trình build. Quá trình phát triển dạng liên kết sử dụng bản checkout được liên kết của nó, trừ khi một nguồn tường minh được chọn. Cấu hình tường minh không hợp lệ sẽ báo lỗi thất bại thay vì âm thầm chuyển sang nguồn khác.

Việc ghi đè có chủ đích cho từng lần build sẽ thay thế lựa chọn đó:

Thông qua Console hoặc RPC, việc chọn một kho mã nguồn SDK khác hoặc cung cấp bất kỳ giá trị ghi đè biến môi trường khác rỗng nào đều yêu cầu một phiên quản trị viên hiện hành và một bản ghi ý định kiểm toán bền vững trước khi quá trình build bắt đầu. Các tập lệnh nguồn và thiết lập môi trường cho Git, trình quản lý gói hoặc trình thông dịch có thể thực thi mã dưới quyền người dùng hệ điều hành của controller. Bản ghi kiểm toán chỉ lưu tên biến môi trường, tuyệt đối không lưu giá trị của chúng. Một đối tượng môi trường rỗng không được coi là ghi đè. Người vận hành vẫn có thể build các dự án đã đăng ký bằng thiết lập nguồn đã commit và môi trường controller hiện có. CLI cục bộ hoạt động với quyền truy cập sẵn có của người dùng hệ điều hành đã gọi lệnh; việc kiểm tra tính hợp lệ của môi trường vẫn được áp dụng.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Các tích hợp và biểu mẫu trình duyệt có thể kiểm tra tính hợp lệ của cùng yêu cầu đó bằng hàm thuần `parseFrameworkSource` từ `@omnitron-dev/omnitron/release-source`. Hàm này trả về hợp đồng `FrameworkSource` và từ chối các trường không xác định, các ref mơ hồ cũng như thông tin xác thực; hàm này không tải mã nguồn hay cấp quyền build.

Hộp thoại build trên Console hiển thị các tùy chọn tương tự trong mục **SDK source**. Các bản build thông thường không cần thêm trường nào. CLI và Console báo cáo kho mã nguồn, ref và commit chính xác đã chọn trong tiến trình build. Các giá trị ghi đè được ghi nhận cùng yêu cầu build, và manifest kết quả sẽ lưu giữ kho mã nguồn đã phân giải, commit chính xác cùng bất kỳ ref bắt buộc nào. Console vô hiệu hóa tính năng ghi đè nếu không có quyền quản trị viên hiện hành hoặc khi controller cũ hơn không báo cáo hỗ trợ; các controller đó giữ nguyên hành vi chọn nguồn trước đây.
Thông tin xác thực phải nằm trong SSH agent hoặc credential helper của Git; các URL chứa mật khẩu hoặc token HTTP sẽ bị từ chối trước khi ghi nhật ký yêu cầu.

Quá trình tải xuống từ registry sử dụng cấu hình, cơ chế xác thực và HTTP client riêng của pnpm. Workspace sạch được chọn cung cấp `pnpm-workspace.yaml` và `.npmrc`; cấu hình người dùng cung cấp thông tin xác thực, bao gồm các lệnh `tokenHelper` chỉ dành cho người dùng. Registry theo scope, tùy chọn TLS và proxy tuân theo cùng thứ tự ưu tiên như lệnh cài đặt cố định. Quá trình xác minh tải xuống không bao giờ thực thi vòng đời gói hay hook `.pnpmfile`. Dữ liệu nén gốc phải khớp với mã SHA-512 đã commit trước khi nội dung của nó có thể xác lập danh tính gói.

Hãy chạy controller trong một môi trường thông thường không có các biến chuyển hướng kho mã nguồn/đối tượng Git như `GIT_DIR` hoặc `GIT_OBJECT_DIRECTORY`. Quá trình xác minh nguồn từ chối các ghi đè này vì chúng có thể làm thay đổi kho mã nguồn được kiểm tra. Bộ thực thi bản phát hành kế thừa các khóa môi trường xung quanh. Một yêu cầu registry nội bộ đòi hỏi phải xóa một khóa sẽ bị từ chối trước khi khởi chạy worker; một môi trường bị cắt xén một phần không được coi là môi trường tiến trình cô lập. Các credential helper của Git và cấu hình SSH vẫn khả dụng.

### Build từ nguồn cục bộ {#build-from-local-sources}

Bản checkout Git cục bộ của dự án đã đăng ký sẽ cung cấp commit đã chọn; không cần dịch vụ lưu trữ mã nguồn dự án có thể truy cập qua mạng để sao chép các đầu vào cục bộ đó. Hãy chỉ định tường minh kho mã nguồn SDK cục bộ khi commit của nó chỉ có trên máy build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Trình build vẫn tạo các bản sao sạch, thực hiện cài đặt cố định và chạy các gate đã khai báo, đồng thời xác minh nội dung tệp nén. Cần có sẵn các gói phụ thuộc đã chuẩn bị hoặc một registry truy cập được; việc chọn Git cục bộ không tự làm cho các gói còn thiếu trở nên khả dụng. Để thực hiện bản build hoàn toàn ngoại tuyến, hãy chuẩn bị sẵn các gói phụ thuộc đó và mọi dữ liệu mẫu cho gate trước.

Trạng thái công bố mã nguồn là một quan sát riêng biệt tại thời điểm build. Một kho mã nguồn cục bộ có thể là đầu vào build hợp lệ mà không cần được công bố lên máy chủ từ xa. Lỗi mạng hoặc không thể kiểm tra phả hệ commit có trạng thái **chưa xác minh**, chứ không phải bằng chứng cho thấy commit chưa được công bố. Chỉ riêng các nhánh theo dõi từ xa được lưu đệm không đủ để xác lập trạng thái công bố. Chính sách `release.requireOnRemote` của stack quyết định liệu việc xác nhận công bố lên kho từ xa có bắt buộc cho triển khai hay không. Khi bị bỏ qua hoặc đặt là `false`, việc công bố không phải điều kiện tiên quyết; bản phát hành vẫn phải đáp ứng mọi yêu cầu khác. Giá trị `true` tường minh vẫn được thực thi nghiêm ngặt, kể cả với các producer được nhập vào. Các ghi đè nguồn không bỏ qua gate, kiểm tra checksum hay chính sách đó. Những trạng thái này không bao giờ biểu thị nơi ứng dụng đang chạy. Việc sử dụng ngoại tuyến cũng đòi hỏi các nguồn đã chọn, gói phụ thuộc và các gate đã khai báo đều phải có sẵn trong môi trường đó.

Trong Console, mục **Releases → Built with** và lệnh CLI `omnitron release show` giúp nhận diện nguồn framework và số lượng gói. Dùng cờ `--json` trên CLI để kiểm tra các phiên bản npm và mã băm toàn vẹn đã ghi nhận. Trên một stack từ xa, một bản phát hành từ registry yêu cầu có execution owner đã được xác minh và đích Node tương thích. SDK ứng dụng của nó vẫn giữ nguyên đồ thị gói đã đóng gói chính xác do producer xác định; nó không nhất thiết phải dùng chung commit SDK với owner. Chỉ nâng cấp riêng backend có thể để lại một owner cũ hơn tiếp tục quản lý các ứng dụng.

Quá trình xét duyệt phát hành thu thập bằng chứng native thông qua cùng thông tin xác thực SSH đã đăng ký, xác minh máy chủ và điểm cuối Netron riêng tư như lúc cài đặt. Nó không suy diễn khả năng tương thích từ phiên bản daemon công khai hay đòi hỏi ứng dụng phải dùng SDK của controller. Đầu dò managed-owner từ xa hiện tại hỗ trợ các bản cài đặt Linux systemd; bản cài đặt cục bộ xác minh owner thường trú và tệp thực thi native trên máy cục bộ. Việc thay đổi owner hoặc quyền cấp của controller sẽ làm bằng chứng mất hiệu lực. Một owner không khả dụng, đích chưa hoàn chỉnh hoặc daemon bị ghép cặp sẽ dẫn đến từ chối trước khi diễn ra bất kỳ di trú hay khởi động lại ứng dụng nào. Hãy khắc phục điều kiện được nêu và chạy lại kiểm tra bản phát hành; việc thay đổi nhãn dấu build không xác lập khả năng tương thích.

Ghim `--project-commit` để tái lập một bản build. Đối với các nguồn được liên kết, `--omni-commit` chọn một bản sửa đổi. Đối với các gói từ registry, cờ này kiểm tra chính xác commit đã được ghim sẵn bởi tệp nén của chúng.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` bao gồm gói tài nguyên tĩnh cho môi trường gateway của stack đó. Quá trình triển khai giữ lại các thư mục build đang được gắn kết bởi các gateway đang chạy và đã dừng, bao gồm cả những gateway cũ hơn gắn kết trực tiếp tới một bản build. Một liên kết `current-<project>-<stack>` bị thiếu không trỏ sang một bản build khác: điểm gắn kết ban đầu vẫn được bảo vệ khỏi cơ chế dọn dẹp theo chính sách lưu giữ. Các tab trình duyệt đang mở vẫn giữ được quyền truy cập vào các tài nguyên gắn mã băm theo nội dung của chúng khi một bản build mới hơn được công bố.

`--keep-source` giữ lại các bản sao nguồn dùng để build sau khi thành công. `--skip-gates` ghi nhận các gate ở trạng thái chưa chạy; tùy chọn này không tạo ra một bản phát hành đã được xác minh phù hợp cho stack yêu cầu các gate đó.

Để chạy các bước kiểm tra hiện có của workspace như các release gate, hãy khai báo tên script của chúng trong `package.json` của workspace. Ví dụ, đặt `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}` khi cả hai script đều tồn tại. Mỗi script chạy qua `pnpm run` theo thứ tự với giới hạn thời gian cho từng gate (`1..1440` phút nguyên; các gate không được liệt kê mặc định là `120` phút và mỗi `GateOutcome` ghi nhận `timeoutMs`). Tên gate không xác định hoặc thời gian chờ nằm ngoài phạm vi sẽ làm cả bước xem trước lẫn build thất bại, và trình build sẽ xác minh lại chính sách gate được ghim trong Git cùng nội dung script trước mỗi gate. Một script thất bại hoặc bị ngắt sẽ khiến mọi gate phía sau bị đánh dấu là `not-run`. Chỉ dùng một định nghĩa gate cho mỗi workspace. Dự án cung cấp đồng thời danh sách này (hoặc `gateTimeoutMinutes`) và `scripts/gates.mjs` sẽ không vượt qua bước kiểm tra hợp lệ.

Hãy đọc kết quả các gate và danh sách artifact trước khi triển khai. Manifest mô tả những gì đã được build; nhật ký kiểm toán của daemon mô tả bản phát hành nào mà một stack đã tiếp nhận.

## Hiểu rõ những gì được build và những gì đang chạy {#understand-what-is-built-and-what-is-running}

Một dự án sở hữu nhiều stack. Một release là một bản build được lưu trữ có thể triển khai lên nhiều stack; việc build hoặc tải xuống nó không khởi chạy bất kỳ ứng dụng nào. Hãy tách biệt các quan sát sau:

| Bằng chứng | Điều nó xác lập |
| --- | --- |
| Release manifest | Commit mã nguồn, các build gate và các artifact được đóng gói |
| Inventory hiện tại của stack | Trạng thái tiến trình quan sát được, số lượng ứng dụng và khả năng kết nối tới node |
| Lần triển khai được ghi nhận gần nhất | Bản ghi audit `stack.start` mới nhất cho stack đó |
| Attestation | Những gì các probe đã đo lường, trên stack nào và vào thời điểm nào |
| Snapshot công bố Git | Kết quả công bố mã nguồn được ghi nhận tại thời điểm build; các bản build mới sẽ truy vấn origin đã khai báo |

Trong Console, hãy chọn dự án và mở **Releases**. **Deployment state** liệt kê các stack của dự án, vị trí đặt (placement), số lượng ứng dụng đang chạy/đã cấu hình và lần triển khai được ghi nhận gần nhất. Chế độ xem tương tự cũng xuất hiện trong trang chi tiết của release và stack. Các liên kết stack và release kết nối các chế độ xem này với nhau. Danh sách artifact tính dung lượng lưu trữ trên controller, trong phạm vi bộ lọc dự án đã chọn. Đây không phải là số lượng các bản triển khai đang hoạt động. **High host load** ghi nhận khi mức tải trung bình 5 phút của host build vượt quá số nhân CPU tại thời điểm các bước kiểm tra hoàn tất; kết quả của các gate vẫn được tách biệt.

Ví dụ, `dev: stopped, Apps 0/6` và `test: running, Apps 6/6` mô tả hai stack đã được cấu hình trong đó chỉ có stack từ xa đang chạy. Một release lịch sử nằm cạnh `test` không chứng minh rằng các tiến trình đó vẫn đang sử dụng bản build ấy sau những lần cập nhật về sau. Các owner đã cập nhật sẽ báo cáo các biên nhận khởi chạy đã xác minh: ID release, SHA-256 của manifest gốc, SHA-256 của artifact, ID khởi chạy và thời điểm xác minh đi kèm với từng quan sát tiến trình. Console chỉ hiển thị **Launch release verified** khi mọi ứng dụng đang chạy được quan sát đều có bằng chứng khởi chạy đầy đủ và nhất quán. Các peer bị thiếu, owner cũ, manifest xung đột và các release lẫn lộn vẫn được giữ ở trạng thái hiển thị rõ ràng. Biên nhận xác định artifact được chấp thuận khi khởi chạy; nó không liên tục kiểm tra mã đã được nạp vào bộ nhớ. Không bao giờ suy luận danh tính khởi chạy từ bản ghi audit gần nhất, tên thư mục hoặc dấu vết build-cache. Một node không thể kết nối hoặc yêu cầu inventory thất bại vẫn mang trạng thái không xác định, chứ không phải đã dừng hay trống. Biên nhận khởi chạy tin tưởng vào node, process owner và hệ thống tệp cục bộ; chúng không phải là các attestation từ xa có chữ ký nhằm chống lại một host bị xâm nhập hoặc một tiến trình khác có cùng quyền người dùng hệ điều hành.

Owner cũng báo cáo `generation` hiện tại của ứng dụng, độc lập với `launchId` trong biên nhận của nó. Trình đọc dùng chung yêu cầu hai giá trị này phải khớp khi owner cung cấp một generation. Điều này bao gồm thread worker, process pool và các ứng dụng chỉ có worker không có một PID chính duy nhất; `pid: null` không có nghĩa là ứng dụng đó đã dừng. Việc thay thế một tiến trình con sẽ làm mất hiệu lực của biên nhận hiện tại. Đối với các ứng dụng đã cài đặt, cơ chế thay thế tự động sẽ lặp lại bước xác minh tệp thực thi và môi trường loader ban đầu trước khi spawn. Khi tập thành viên đã ổn định, owner kiểm tra lại release đã cài đặt và chỉ xác nhận chính xác các tiến trình con của supervisor và pool worker đang hoạt động được quan sát xuyên suốt lần kiểm tra đó. Một tệp bị thay đổi, bước chấp thuận thất bại, worker bị thiếu hoặc thao tác dừng đồng thời sẽ giữ lý do ở trạng thái **unreported** một cách tường minh. Do đó, quá trình tái chế worker bình thường có thể lấy lại biên nhận đã xác minh mà không cần khởi động lại toàn bộ ứng dụng. Một thao tác thay đổi kích thước hoàn tất một phần vẫn có thể xác nhận các thành viên thực tế; trạng thái sẵn sàng và số lượng worker được yêu cầu vẫn là các quan sát tách biệt.

Một generation cũ hoặc sai định dạng không thể được cứu vãn bằng một PID dương. Các owner cũ hơn không có generation vẫn giữ cách đọc dựa trên PID; các ứng dụng không có PID chính vẫn ở trạng thái **unreported** cho đến khi một owner được cập nhật có thể quan sát quá trình khởi chạy của chúng. Chỉ cập nhật riêng backend không thể tự tạo ra bằng chứng còn thiếu này. Đối với các stack phân tán, mỗi replica vật lý mang generation và biên nhận riêng của nó; một hàng tổng hợp không bao giờ thay thế cho một replica không khả dụng.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Lệnh chỉ đọc này sử dụng cùng mô hình với Console. Mã thoát `0` nghĩa là các quan sát hiện có đủ để kết luận báo cáo; `2` nghĩa là bằng chứng chưa đầy đủ, bao gồm release hiện tại ở trạng thái unreported hoặc lịch sử/inventory không khả dụng; `1` nghĩa là lệnh thất bại. Đầu ra JSON tách biệt `inventory`, `history` và `runningRelease` theo từng stack. JSON của `list` và `show` cũ hơn vẫn giữ `deployedOn` để tương thích và xác định ý nghĩa của nó bằng `deploymentEvidence: "audit-history"`.

Khi thiếu bằng chứng khởi chạy hoặc một bản cài đặt có thể đã thay đổi, hãy dùng **Inspect installed files** trên hàng Deployment state của stack, hoặc `--inspect-installed` trong CLI. Đây là một thao tác chỉ đọc tường minh dành cho người xem; nó không bao giờ chạy trong lúc thăm dò trạng thái và không bao giờ khởi động lại ứng dụng. Node ràng buộc lượt đọc của mình với các quan sát mới từ owner về tiến trình, thời gian bắt đầu và điểm vào, sau đó tính hash các archive được giữ lại và bootstrap hiện tại. Controller đối chiếu SHA-256 của archive **và số byte** với mọi manifest dự án phù hợp.

Kết quả tách biệt release nền được giữ lại với các sửa đổi đã cài đặt. Bootstrap bị thay đổi hoặc bản build framework được báo cáo khác đi sẽ có trạng thái **modified**. Các archive được tái sử dụng có thể khớp với nhiều release: tất cả các ứng viên đều vẫn hiển thị dưới dạng không rõ ràng. Trên các bản cài đặt đóng băng, `InstalledArtifactObservation` cũng có thể mang tối đa hai `retentionPins` (`{ releaseId, manifestSha256 }` từ biên nhận v2 riêng tư, bị xóa khi gặp `changed-during-inspection`) chỉ đóng vai trò gợi ý giữ lại tích cực — không bao giờ là bằng chứng về mã đang được nạp và không bao giờ là quyền để xóa các release không được ghim. Bootstrap khớp chỉ là một phần của kiểm tra cài đặt; các tệp khác và bộ nhớ đang nạp chưa được chứng minh. Các quan sát trên đĩa không bao giờ tạo ra biên nhận khởi chạy. Các archive bị thiếu, backend của node không được hỗ trợ, build stamp không khả dụng, lỗi catalog và các thay đổi xảy ra trong khi kiểm tra vẫn được báo cáo rõ ràng, thay vì trở thành kết quả khớp giả. JSON bổ sung một tập hợp `installed` riêng biệt mà không làm thay đổi `runningRelease`; các sửa đổi, sự mơ hồ hoặc kiểm tra chưa hoàn tất cũng trả về mã thoát `2`.

Quá trình kiểm tra có giới hạn: một lượt quét trên mỗi node, tối đa 32 handle ứng dụng, tám archive cho mỗi bản cài đặt, 512 MiB mỗi archive và 2 GiB dữ liệu archive đầu vào trên mỗi node. Các tiến trình con xử lý archive có thời hạn 10 giây và đầu ra giới hạn; tác vụ đĩa của node có thời hạn 45 giây. Một stack kiểm tra tối đa 16 node với bốn yêu cầu đồng thời và báo cáo mọi node bị loại do giới hạn thời gian. Các bản cài đặt lớn hơn hoặc thiếu mã nguồn cần một cuộc điều tra toàn vẹn riêng biệt. Không có đường dẫn tệp, biến môi trường hoặc nội dung archive nào được chấp nhận từ người xem.

Nhãn trung tính **History: test** biểu thị một lần triển khai đã được ghi nhận. **Git: publication recorded** nghĩa là manifest đã ghi nhận một kết quả công bố mã nguồn dương tính. **Git: unpublished source** nghĩa là nó ghi nhận một kết quả âm tính, bao gồm cả nguồn cục bộ tường minh. **Git: unverified** nghĩa là builder không thể xác lập việc công bố. Các nhãn này mô tả bằng chứng mã nguồn, không phải việc thực thi trên localhost, trạng thái tải lên artifact-store hay khả năng sẵn sàng hiện tại của máy chủ Git.

Các bản build mới truy vấn các nhánh và thẻ hiện tại của origin đã khai báo. Chỉ riêng các remote ref được cache không thể xác lập việc công bố. Các manifest cũ hơn vẫn giữ quan sát remote-tracking yếu hơn do builder của chúng tạo ra; việc nâng cấp Console không làm tăng độ mạnh hay viết lại các biên nhận đó. Hãy build lại để có được quan sát mới. Chính sách stack `requireOnRemote` hiện có tiếp tục đánh giá kết quả đã ghi nhận để việc nâng cấp không âm thầm làm mất hiệu lực các release đã ghim hay quá trình rollback.

Các cấu hình được nhập giữ nguyên namespace runtime của chúng. Trạng thái triển khai nối namespace đó với project/stack chuẩn tắc và chọn bản ghi mới nhất. Các bản ghi xung đột hoặc dấu thời gian không hợp lệ vẫn giữ ở trạng thái không chắc chắn một cách tường minh; không cần đăng ký thêm dự án.

Điểm vào tương thích trình duyệt `@omnitron-dev/omnitron/release-reading` xuất ra `readReleaseDeploymentState`, `stackDeploymentHistory` và `readSourcePublication` cho các client khác. Nó kết hợp các API stack và audit hiện có mà không cấp phát, khởi động, dừng hay triển khai bất cứ thứ gì.

## Định danh dependency {#dependency-identity}

Để phát triển SDK cục bộ, hãy chạy `omnitron sdk init` để cài đặt hoặc nâng cấp hook pnpm được quản lý. Các override `file:` và `link:` tương đối được phân giải từ workspace tiêu thụ trong profile phát triển, bao gồm cả các dependency bắc cầu. Sử dụng `omnitron sdk registry` cho các gói đã xuất bản hoặc `omnitron sdk vendored` cho các archive đã commit.

Bundle cục bộ mang theo các gói workspace và các override archive `file:` cục bộ. Nó hỏi pnpm về các override có hiệu lực, xác thực tên gói của từng archive, và ghi lại phiên bản cùng SHA-256 của gói đó vào `BUNDLE.json`. Máy đích sẽ cài đặt đúng những byte đó. Một archive bị thiếu hoặc nằm ngoài workspace nguồn sẽ làm bản build thất bại thay vì âm thầm chọn gói đã xuất bản. Bản sao được xác minh lại một lần nữa trước khi hoàn tất bundle; việc thay đổi một archive trong lúc đóng gói sẽ làm bản build thất bại. Nội dung archive, cấu hình phân giải và các lockfile cũng tham gia vào build cache của ứng dụng, bao gồm cả các lần thay thế cùng phiên bản.

Các dependency trực tiếp và optional dependency sử dụng cùng cơ chế override như các consumer bắc cầu. Các override phiên bản trên registry cũng được giữ lại. Các tệp nhị phân đặc thù theo nền tảng được cài đặt trên máy đích; cây `node_modules` của macOS không bao giờ được sao chép sang Linux. Sau khi xuất bản một dependency lên npm, hãy cập nhật phiên bản và lockfile của nó, xóa override archive cục bộ, và xác minh một bản cài đặt sạch trước khi triển khai.

### Xác minh một dependency từ registry {#promoting-a-dependency-from-npm}

Đối với một đợt phát hành Xec hoặc Kysera được điều phối, hãy so sánh từng phiên bản chính xác với SHA-512 đã lưu của nhà xuất bản. Một lượt tải lên đã được chấp nhận, một distribution tag và một tarball có thể tải xuống có thể trở nên khả dụng vào những thời điểm khác nhau. Hãy tải xuống theo tên gói và phiên bản chính xác từ một cache mới để thực thi cùng một index như khi cài đặt. Nếu thao tác đọc này trả về `ETARGET` sau khi npm đã chấp nhận lượt tải lên, hãy giữ lại biên nhận ban đầu và thử đọc lại khi chỉ mục của registry được cập nhật.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

So sánh SHA-512 của các byte đã tải xuống với cả tính toàn vẹn trên registry và biên nhận chuẩn bị (Omnitron 0.4.48 ghim Xec `0.13.11` và Kysera `0.10.8`). Khi toàn bộ lô khớp nhau, hãy cập nhật đồng thời các manifest và lockfile. Giữ mọi ngoại lệ về độ tuổi phát hành tối thiểu giới hạn ở một phiên bản gói chính xác, đã được xác minh. Chạy hai bản build từ các checkout sạch riêng biệt với cùng tệp thực thi Node, phiên bản pnpm và target. So sánh runtime, các archive ứng dụng và tài nguyên tĩnh, sau đó kiểm thử khả năng chấp thuận của các archive kết quả trên runtime đích. Các bản đăng ký release đang chạy vẫn tiếp tục tham chiếu đến các digest ban đầu của chúng.

### Theo dõi quá trình truyền từ xa {#following-a-remote-transfer}

Mở **Deployments** trong workspace dự án hoặc chạy `omnitron --json stack progress <project> [stack]`. Mỗi lần khởi chạy stack từ xa gán một ID thao tác cho việc cấp phát và phân phối trên các node của nó. Mở rộng **Transfer details** để sao chép ID đó, dấu thời gian hoặc release đã chọn. Hai stack dùng chung một host và một tên ứng dụng có các quan sát tách biệt nhau. Báo cáo mới nhất cho từng stack, node và ứng dụng được lưu trong bộ nhớ của controller. Một controller cũ hơn có thể cung cấp các báo cáo không có danh tính workspace. Console giữ những báo cáo đó sau một tùy chọn điều khiển tường minh. Sử dụng **Audit** cho các lần khởi chạy đã được ghi nhận và **Releases** để xem bằng chứng về artifact mà một tiến trình đã nạp.

## Xác thực các bản checkout mã nguồn được liên kết {#validate-linked-source-checkouts}

Các ứng dụng đang phát triển có thể dùng chung một bản checkout Omnitron anh em (sibling checkout). Trình build bản phát hành tái tạo cấu trúc bố cục tương đối đó bằng các bản clone sạch của những commit đã ghim. Bộ công cụ của ứng dụng có thể sử dụng cùng cơ chế xác thực đó thông qua điểm vào chỉ dành cho Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Trình lập kế hoạch (planner) từ chối nhiều thư mục gốc mã nguồn bên ngoài, các mục tiêu không thuộc workspace và các bố cục thoát ra ngoài thư mục build biệt lập. Bộ công cụ cũng phải kiểm tra xem các liên kết đã cài đặt và các manifest của package có tồn tại hay không. Các dependency đã xuất bản không cần bố cục checkout anh em. Không thay thế bước xác thực này bằng một số lượng liên kết cho phép: việc thêm một module framework không làm thay đổi tính khả tái tạo của một bố cục.

Khi xác minh một lockfile tiền nhiệm đã được vá (patched) trong lần chuyển đổi đầu tiên sang scoped registry, `@omnitron-dev/omnitron/source-layout` cũng export `previousPrismLayout(lockfile, selector, digest)` (yêu cầu selector `'@omnitron-dev/prism@<semver>'` chính xác và chuỗi băm SHA-256 64 ký tự hex khớp với `patchedDependencies` của lockfile và `patch_hash` của mọi snapshot Prism). `readReleaseGraph` và `readFrameworkLayout` tiếp tục từ chối mọi bản vá `@omnitron-dev/*` cục bộ trên các bản phát hành ứng viên.

```typescript
import { previousPrismLayout } from '@omnitron-dev/omnitron/source-layout';

export function verifyPatchedPredecessor(
  lockfileText: string,
  selector: string,
  patchSha256: string,
) {
  return previousPrismLayout(lockfileText, selector, patchSha256);
}
```

## Xác minh hệ thống đã triển khai {#verify-the-deployed-system}

Một chứng thực (attestation) ghi lại những gì các probe đã đo đạc về một bản phát hành trên một stack có tên cụ thể. Riêng việc build thành công không chứng minh được rằng ứng dụng đã triển khai hoạt động đúng.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` dàn dựng (stage) các probe của chính bản phát hành đó trên node của stack và chạy chúng theo hợp đồng thuê triển khai (deployment lease) của stack. Dự án cung cấp phần cài đặt probe của mình. Daemon ghi lại kết quả và nguồn gốc (provenance) của mã nguồn probe.

Thay vào đó, để gửi một kết quả đã được thu thập sẵn:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Chỉ sử dụng một chế độ đầu vào: `--on-node` hoặc `--from`. Daemon kiểm tra độ mới của chứng thực dựa trên lịch sử triển khai. Kết quả probe thất bại đã được ghi nhận vẫn là thất bại; việc lưu trữ kết quả không biến nó thành một cổng kiểm soát (gate) đạt yêu cầu.

## Di chuyển bản phát hành giữa các máy {#move-a-release-between-machines}

Cấu hình `releaseStore` trong cấu hình daemon và lưu thông tin xác thực (credential) của nó trong vault. Các lệnh truyền tải sử dụng kho lưu trữ artifact:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Thao tác pull kiểm tra bản phát hành nhận được trước khi đưa vào sử dụng ở máy cục bộ. `--root <dir>` thay đổi thư mục gốc bản phát hành cục bộ. `push --repair` ghi lại các đối tượng khi kho lưu trữ bị phát hiện hư hỏng; đây là một thao tác sửa chữa tường minh.

### S3 riêng tư trên một node build {#private-s3-on-a-build-node}

Một S3 bucket có thể phục vụ các trình build trên nhiều máy khác nhau. Sử dụng endpoint HTTPS của nó khi các trình build có thể kết nối trực tiếp. Đối với dịch vụ MinIO gắn với loopback, hãy cấu hình trình build trên máy chủ lưu trữ với endpoint cục bộ của nó. Trên các trình build khác, thêm một tuyến SSH (SSH route) tới cùng bucket đó trong cấu hình daemon. Omnitron sử dụng Xec để mở một socket chuyển tiếp (forwarding socket) riêng cho mỗi lần truyền. CLI, các tác vụ build và Console đều sử dụng cùng cấu hình này.

```json
{
  "releaseStore": {
    "endpoint": "http://127.0.0.1:9000",
    "bucket": "platform-releases",
    "accessKey": { "secret": "release.reader.id" },
    "secretKey": { "secret": "release.reader.secret" },
    "ssh": {
      "host": "storage.example.net",
      "port": 22,
      "username": "release-forward",
      "hostFingerprint": "<verified SHA256 host fingerprint>",
      "privateKey": { "secret": "release.forward.private-key" }
    }
  }
}
```

Tài khoản dịch vụ SSH chỉ cần chuyển tiếp cục bộ (local forwarding) tới địa chỉ loopback dạng số và cổng đã khai báo. Hãy giới hạn khóa của tài khoản đó chỉ được phép tới đích đó. Tắt các phiên shell, chuyển tiếp agent (agent forwarding), PTY và chuyển tiếp từ xa (remote forwarding). Một khóa riêng tư được mã hóa có thể chỉ định một mục trong vault tại `ssh.passphrase`. Trước khi bật tuyến này, hãy xác minh dấu vân tay (fingerprint) của máy chủ SSH thông qua bước đăng ký node hoặc một kênh tin cậy khác. Khóa S3 kiểm soát quyền truy cập một cách độc lập. Giới hạn phạm vi của một trình ghi (writer) vào các đối tượng của dự án đó và chỉ cấp cho trình đọc (reader) quyền truy cập tối thiểu cần thiết để tải các bản phát hành đã xác minh.

Chạy `omnitron release preflight` hoặc mở **Releases → Build a release** để xem đích đã cấu hình. Việc kiểm tra này chỉ đọc cấu hình. Hãy xác nhận khả năng truyền thực tế bằng cách xuất bản một bản phát hành đã kiểm tra, kéo (pull) nó trên một máy chủ khác và so sánh mã băm SHA-256 của chỉ mục (index). Một tuyến SSH bị đóng sẽ hủy bỏ quá trình truyền. Lặp lại thao tác sẽ kiểm tra chỉ mục S3. Các endpoint loopback trên các máy khác nhau trỏ tới các dịch vụ tách biệt trừ khi tuyến đã được cấu hình. Hãy nâng cấp toàn bộ các client tham gia trước khi đưa vào sử dụng cấu hình SSH tùy chọn hoặc ghi các chỉ mục định dạng 2 (format 2) vào một bucket dùng chung.

Đối với kho lưu trữ dùng chung, hãy cấp thông tin xác thực ghi độc lập cho tiền tố (prefix) của từng dự án và thông tin xác thực chỉ đọc cho các consumer của nó. Cấp cho trình ghi quyền PUT có điều kiện và GET trên các đối tượng của dự án mình. Giữ danh tính quản trị trên máy chủ lưu trữ. Xác thực quyền truy cập bằng một bản phát hành giả lập trước khi gán profile làm việc. Một trình đọc phải ghi thất bại, một trình build phải ghi thất bại vào tiền tố của dự án khác, và một yêu cầu GET ẩn danh tới một chỉ mục đã biết phải thất bại. So sánh mã băm chỉ mục thực tế và các byte của file lưu trữ (archive) sau khi pull trên từng máy chủ tham gia và sau một lần truyền bị gián đoạn.

Một tài khoản OpenSSH chỉ dùng để chuyển tiếp có thể sử dụng `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` và `MaxSessions 0`. Tắt chuyển tiếp Unix-socket và chuyển tiếp ngược, chuyển tiếp agent, X11 và cấp phát PTY cho tài khoản này. Cấp một khóa riêng cho từng node và đảm bảo các khóa công khai được ủy quyền có thể được tài khoản đó đọc. Xác nhận chính sách `sshd -T -C` có hiệu lực và kiểm thử với một đích được phép cùng một đích bị từ chối. Giữ thông tin xác thực SSH và thông tin xác thực S3 trong vault của từng node tương ứng.

Kiểm tra tình trạng hỗ trợ bảo mật của máy chủ S3 cũng như khả năng tương thích của nó với các thao tác ghi có điều kiện (conditional writes). Image MinIO Community đã lưu trữ từ tháng 9 năm 2025 chấp nhận các lượt ghi có trailer không ký (unsigned-trailer) giả mạo trong các điều kiện được nêu trong thông báo của nhà cung cấp. Một bucket cô lập và mạng riêng tư không xác minh chữ ký của yêu cầu. [Thông báo bảo mật của MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Giữ lại các artifact có thể khôi phục {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Nếu không có `--yes`, lệnh prune sẽ báo cáo những gì nó dự định xóa. Qua RPC (`OmnitronRelease.prune`) và trong Console **Releases → Prune**, thao tác xóa yêu cầu mã băm `review` dạng hex 64 ký tự do bản xem trước trả về (tùy chọn cũ `apply: true` bị từ chối) và hỗ trợ giới hạn phạm vi theo từng dự án. Thao tác dọn dẹp được áp dụng sẽ bảo vệ các bản phát hành được nêu trong các bản ghi triển khai mới nhất và các lựa chọn stack đang hoạt động (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, cũng như bằng chứng từ worker hoặc consumer). Nếu lịch sử đó không khả dụng hoặc một bản phát hành đã ghi nhận không có danh tính, thao tác dọn dẹp thông thường khi áp dụng sẽ từ chối thực thi. Sự bảo vệ này không chứng thực danh tính tiến trình hiện tại; hãy chủ động giữ lại các artifact phục hồi và điều tra các lần triển khai ngoài luồng (out-of-band) trước khi xóa.

Việc giữ lại một artifact chỉ là một phần của quá trình khôi phục. Một ứng dụng trước đó vẫn phải tương thích với schema hiện tại. Xem [Mức độ sẵn sàng cho production](../deployment/production-readiness.md).

### Thu hồi archive sau khi xác nhận {#post-confirmation-archive-retirement}

Trong kho lưu trữ bản phát hành mặc định riêng của daemon trên controller (bị bỏ qua bất cứ khi nào `OMNITRON_RELEASES_DIR` được thiết lập, có bản build đang chạy hoặc đang xếp hàng, hệ thống audit không khả dụng, hoặc bất kỳ stack nào có thao tác chưa hoàn tất, bằng chứng vị trí (placement evidence) chưa đầy đủ hoặc có bản phát hành ứng dụng chưa được xác nhận), một lần triển khai hoặc chuyển giao (handoff) mới đã được xác nhận sẽ tự động thu hồi các archive ứng dụng lỗi thời không còn được tham chiếu:

- **Các tập được bảo vệ:** giữ lại 5 bản build hoàn chỉnh mới nhất cho mỗi dự án vật lý (danh tính `project` + `omni`), các lựa chọn stack đang hoạt động, các xác nhận khởi chạy (`launchConfirmations`), các mục tiêu triển khai đang hoạt động và bản phát hành rollback, các bản phát hành worker/consumer, các chuỗi producer đã nhập, các bản checkout có `src/`, và các tác vụ truyền `files:job:*` đang hoạt động.
- **Giải phóng quyền cấp phép đã tiêu thụ:** chỉ giải phóng quyền cấp phép xuất bản Files đã tiêu thụ sau khi duyệt ngược lại một chuỗi triển khai đã xác nhận liên tục ít nhất hai lần thay thế đã xác nhận (`depth >= 2`, bảo toàn rollback) và xác minh tác vụ truyền hoàn tất duy nhất đối chiếu với inode thư mục bản phát hành vật lý.
- **Tách rời nguyên tử (atomic detachment):** dưới khóa ghi SQLite, kiểm tra lại quyền sở hữu, đổi tên một cách nguyên tử `<release>/artifacts` thành `<release>/.retired-artifacts`, và chỉ unlink các archive `.tar.gz` đã được xác minh. Thư mục bản phát hành, các đường dẫn gateway `statics/`, `manifest.json` và nhật ký chuẩn bị vẫn được giữ nguyên, các cây worker đã cài đặt không bị đụng tới, các bản phát hành đã thu hồi bị loại khỏi danh sách có thể triển khai (`loadRelease` từ chối với thông báo `'The release archives have been retired'`), và kết quả được ghi nhận kiểm toán (audit) là `release.retention.archived` hoặc `release.retention.deferred`.

## Tích hợp công cụ của dự án {#project-tool-integration}

Các probe và công cụ tài khoản đặc thù của ứng dụng thuộc về kho lưu trữ của ứng dụng. Omnitron cung cấp lớp truyền tải node, điều phối triển khai và địa chỉ container.

Môi trường container sử dụng `<PROJECT>_PG_CONTAINER`, `<PROJECT>_REDIS_CONTAINER` và `<PROJECT>_GATEWAY_CONTAINER`. Không gian tên (namespace) lấy từ tên dự án đã đăng ký, viết hoa toàn bộ và thay các dấu câu bằng dấu gạch dưới. Giá trị sử dụng tiền tố container thực tế của stack. Do đó, một dự án có tên `sample` sẽ nhận được `SAMPLE_PG_CONTAINER`, ngay cả khi các container của nó sử dụng một tiền tố tùy chỉnh.

Giao ước (contract) này cho phép một ứng dụng riêng tư đóng vai trò môi trường kiểm thử tích hợp mà không đưa danh tính của nó vào framework.

Các công cụ TypeScript phía người vận hành có thể import `createDaemonClient`, `ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` và `StackInfrastructureManager` từ `@omnitron-dev/omnitron/operations`. Đây là một điểm vào dành cho server/CLI: không đưa nó vào các bundle trình duyệt và để daemon giữ thông tin xác thực truyền tải trong vault của nó. CLI thông thường và các Pipeline trên Console vẫn là giao diện để chạy và theo dõi các lần triển khai.

### Xác minh biên nhận triển khai {#deployment-target}

Một Pipeline có thể kết thúc thành công sau khi dàn dựng (stage) một bản build. Để biết liệu nó có đồng thời kích hoạt ứng dụng dự định hay không, hãy kiểm tra riêng mục tiêu đã lưu và biên nhận thực thi. Các hàm trợ giúp trong `@omnitron-dev/omnitron/deployment-target` trả lời ba câu hỏi.

| Câu hỏi | Kiểm tra |
| --- | --- |
| Đây có phải tuyến đường dự định không? | `registeredDeploymentTarget` đọc `OMNITRON_DEPLOYMENT_TARGET` từ một bước Xec vô điều kiện không có lần thử lại (retries) hay phụ thuộc. Mục tiêu ràng buộc dự án, stack, ID node, commit của operator, bản sửa đổi (revision) và mã băm artifact. Node phải khớp với bước đó. |
| Đây có phải yêu cầu đã được rà soát không? | `matchesDeploymentRequest` so sánh các ID lần chạy và Pipeline, bản sửa đổi định nghĩa kỳ vọng, mục tiêu và mã băm rà soát (review digest) tùy chọn. Một lần chạy có tham số hóa (parameterized run) không đủ điều kiện. |
| Nó có báo cáo đã kích hoạt không? | `deploymentConfirmed` yêu cầu trạng thái thành công cho cả lần chạy và bước Xec duy nhất, mã thoát bằng 0 và một dòng JSON cuối cùng chỉ chứa `status: "confirmed"` cùng `deployment` khớp. |

Sử dụng `checkedDeploymentCatalog` trên hai kết quả đầu tiên của quá trình khám phá theo phạm vi (scoped discovery). Hàm này loại bỏ các hàng không liên quan từ các controller cũ bỏ qua phạm vi. Một tuyến đã lưu không cấp quyền hạn nào. Đối với trạng thái tiến trình hiện tại, hãy xem [bản phát hành đang chạy](#understand-what-is-built-and-what-is-running).

## Tham chiếu lệnh {#command-reference}

| Lệnh | Mục đích |
| --- | --- |
| `omnitron release build <project>` | Build các commit dự án và runtime đã ghim |
| `omnitron release list` | Liệt kê các artifact trên controller và lịch sử triển khai đã ghi nhận |
| `omnitron release status <project>` | Quan sát vị trí đặt trên stack, trạng thái tiến trình và lịch sử triển khai riêng biệt |
| `omnitron release show <id>` | Kiểm tra các commit, cổng kiểm soát (gate) và artifact |
| `omnitron release attest <id>` | Ghi nhận kết quả probe cho một stack |
| `omnitron release push <id>` | Tải lên kho lưu trữ artifact đã cấu hình |
| `omnitron release pull <id>` | Tải về và xác minh một bản phát hành đã lưu trữ |
| `omnitron release prune` | Xem trước hoặc áp dụng chính sách lưu giữ (retention) |

Sử dụng `--help` trên một lệnh để xem đầy đủ bộ tùy chọn của lệnh đó.

## Chuẩn bị mà không làm hỏng bản phát hành đang chạy {#prepare-without-damaging-the-running-release}

Việc cài đặt ứng dụng từ xa sử dụng một thư mục riêng được xác định bởi phiên bản gói và mã băm (digest) của artifact. Việc cài đặt lại một phiên bản gói không xóa thư mục hiện đang chạy. Khi mở lại một bản phát hành từ xa đã được chuẩn bị sẵn, hệ thống tái sử dụng các đường dẫn ứng dụng đã ghi nhận (cả `directory`/`treeSha256` chính lẫn `requestDirectory`/`requestTreeSha256` của quá trình bàn giao được quản lý cộng với `installationDigest`), đồng thời xác thực toàn bộ ánh xạ thư mục, tài khoản và cặp ứng dụng **trước khi** giải nén hoặc chạm vào bất kỳ ứng dụng nào — từ chối mọi cặp bị thay đổi hoặc sự không khớp thư mục thay vì cấp phát thêm các thư mục tránh xung đột UUID. Quá trình truyền tải, xác thực tệp lưu trữ hoặc kiểm tra đích thất bại sẽ giữ nguyên các tệp ứng dụng hiện có. Các bản phát hành đã kiểm tra không bao giờ cài đặt gói khi mới đến. Đường dẫn gói phát triển cũ rõ ràng có các bước kiểm tra cài đặt và engine riêng; nó không phải là phương án dự phòng cho một bản phát hành đã kiểm tra bị từ chối.

Biên nhận cài đặt ghi nhận SDK và payload ứng dụng không thay đổi, danh tính bên tạo và bên tiêu thụ, đích thực thi chính xác và ràng buộc chủ sở hữu vật lý. Việc tái sử dụng biên nhận của chủ sở hữu khác sẽ bị từ chối ngay cả khi các byte SDK của nó khớp nhau. Quá trình chuẩn bị không đánh giá mô-đun ứng dụng. Một mục đã cài đặt phải vượt qua kiểm tra biên nhận trước khi tiến hành kiểm tra nội bộ quá trình khởi động hoặc thực thi script; biên nhận bị thiếu hoặc bị sửa đổi không thể âm thầm biến nó thành một ứng dụng phát triển.

Đối với mỗi node, tất cả các artifact được chọn phải được cài đặt và di trú thành công trước khi xuất bản các định nghĩa khởi động mới. Nếu một quá trình chuẩn bị thất bại, không có ứng viên nào trên node đó được kích hoạt. Các lần di trú thành công trước đó có thể đã được commit: đây không phải là một giao dịch xuyên suốt các cơ sở dữ liệu ứng dụng. Hãy sử dụng các thay đổi schema tương thích ngược và các bản sao lưu cơ sở dữ liệu đã được xác minh.

Quá trình xuất bản bảo toàn định nghĩa của các ứng dụng nằm ngoài deployment được chọn, cập nhật các đường dẫn phát hành của hợp đồng nâng cấp host rõ ràng trong khi giữ lại các hook của nó, và ghi các tệp khởi động riêng tư thông qua cơ chế thay thế tệp nguyên tử. Một bản chụp đăng ký riêng tư trên node hỗ trợ khôi phục cấu hình trước đó sau khi xuất bản/đăng ký thất bại. Quá trình xuất bản nhiều tệp có thể bị gián đoạn; bước kiểm tra trước nâng cấp host sẽ từ chối cấu hình không nhất quán. Bản thân việc khôi phục cấu hình không chứng minh rằng các tiến trình đang chạy đã được rollback; hãy kiểm tra tình trạng ứng dụng và kết quả deployment.

### Build trước bản checkout đang chạy {#published-source}

Giả sử một bản checkout sạch đã đăng ký cần giữ nguyên ở bản sửa đổi A trong khi nhánh đã xuất bản của nó đã sẵn sàng cho bản sửa đổi B. Đối với một thao tác `xec update stack-auto`, hãy đặt một đối tượng `publishedSource` bên dưới `builder` trong một chính sách riêng tư tách biệt. Đối tượng này nhận chính xác ba trường.

| Trường | Bằng chứng bắt buộc |
| --- | --- |
| `localCommit` | SHA đầy đủ của A. Nhánh đã checkout, tham chiếu nhánh cục bộ và HEAD phải khớp nhau. |
| `commit` | SHA đầy đủ của B, một commit khác kế thừa từ A. Tham chiếu theo dõi từ xa cục bộ và nhánh được remote công bố đều phải trỏ tới B. |
| `remoteSha256` | SHA-256 viết thường của URL fetch đã được phê duyệt, không có ký tự xuống dòng ở cuối. Remote phải có một URL fetch và một URL push giống hệt nhau. |

Bên phát hành build một bản chụp sạch từ tham chiếu theo dõi đã xác minh, giữ nguyên bản checkout đã đăng ký và các phụ thuộc của nó tại chỗ. Bất kỳ thay đổi nào đối với một trong hai bản sửa đổi hoặc remote trước khi điều phối sẽ chặn bản cập nhật. Hãy giữ nguyên cùng một chính sách cho quá trình xem xét, chuẩn bị, kích hoạt và đối soát sau khi mất phản hồi. Một thay đổi nhánh sau đó không thể cho bạn biết thao tác đã điều phối có chạy hay chưa. Hãy kiểm tra biên nhận của nó trước khi đưa ra quyết định tiếp theo.

Chế độ này loại trừ `--watch`. Bỏ qua `publishedSource` để theo dõi nhánh cục bộ. Đối với việc bàn giao backend, hãy xác minh riêng mọi [biên nhận mount lịch sử](./backend-handoff.md#historical-mounts).

### Kiểm thử có chọn lọc, build của bên phát hành và gói ngoại tuyến {#selective-tests-and-issuer-builds}

- **Xem trước và thực thi kiểm thử có chọn lọc:** xem trước những cổng kiểm thử nào mà một bản build sẽ chạy tại một bản sửa đổi được ghim trước khi bắt đầu:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (việc truyền `--test-scope <digest>` được trả về sẽ ràng buộc bản build với đúng tập lựa chọn đó; lưu ý rằng các shallow clone không có lịch sử `--test-base` không thể chứng minh tập bị ảnh hưởng). Các dự án triển khai cổng có chọn lọc sẽ cung cấp `scripts/gates.mjs --only=...`. Các stack nhập artifact từ bên tạo cũng có thể thực thi `release.requiredProducerGates` trong `StackReleaseRequirements`.
- **Build của bên phát hành và các gói registry ngoại tuyến:** ủy quyền việc build bản phát hành cho một node phát hành đã đăng ký bằng `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (hoặc kiểm tra kế hoạch build bằng `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Đối với các bản build trên node phát hành Linux x64 không có quyền truy cập registry trực tiếp, hãy cung cấp bản sao ngoại tuyến đã xác minh qua `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Xác minh cây con web ngoại tuyến và `sourceStamp` native:**
  `inspectReleaseArtifact` xác minh cả `subtree: { directory, manifestSha256, artifactSha256 }`
  cho các bản build web tĩnh và `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) cho các artifact native.
- **Áp dụng SDK được vendor và chuẩn bị rollback:** vendor một bản sửa đổi Omnitron sạch bằng `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  và áp dụng nó qua `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Trước khi chuyển một stack tiêu thụ sang bản phát hành SDK registry mới, hãy chuẩn bị bản chụp rollback của nó bằng
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`,
  sau đó kiểm tra token đã chuẩn bị kết quả bằng
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  (`--prepare` và `--check` loại trừ lẫn nhau, và `--previous` yêu cầu `--registry-artifacts`).

### Nhóm tài nguyên tĩnh bất biến {#immutable-static-asset-pools}

Để ngăn ngừa `ChunkLoadError` khi người dùng giữ các tab đang mở xuyên qua các đợt triển khai frontend, hãy giữ lại các tài nguyên đã băm trước đó trong nhóm tài nguyên bất biến của host tại `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Mỗi yêu cầu khai báo chủ sở hữu `(project, stack, app)` và một manifest SHA-256 cho toàn bộ thư mục. Quá trình xuất bản từ chối các xung đột URL có byte khác nhau, ghi nhận một manifest chờ xử lý bền vững để phục hồi sau sự cố, và trả về phản hồi `404` thực sự kèm `Cache-Control: no-store` đối với các tài nguyên không tồn tại (không bao giờ trả về fallback HTML của SPA). Các script triển khai phía máy chủ có thể sử dụng `RemoteDeployer.carryPreviousBuildForward`
(theo phạm vi chủ sở hữu), `immutableAssetsRoot(owner)`, `publishLocalAssets` và
`verifyLocalAssets` (`LocalAssetProof`) từ
`@omnitron-dev/omnitron/operations`.

### Dàn dựng gateway trong khi trang cũ vẫn phục vụ lưu lượng {#prepare-gateway}

Đối với một gateway trực tiếp, hãy yêu cầu dàn dựng trong lần chuyển giao Files **đầu tiên**. Từ một bản checkout controller đã build kèm chính sách ứng dụng đã được xem xét, hãy dừng ở bước chuẩn bị để kiểm tra kết quả trước khi chuyển đổi.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Quá trình chuẩn bị xác minh cây ứng viên trong khi trang gốc vẫn đang hoạt động trực tiếp. Một bản chuẩn bị hiện có sẽ giữ nguyên các đầu vào ban đầu của nó. Khi kích hoạt, bước chuyển tiếp `preserve` kiểm tra hạ tầng đang chạy cùng các cây nguồn và cây đích đã xem xét. Việc quay lại cũng kiểm tra thế hệ đã chọn.

Nếu bản phát hành thay đổi một mô-đun OpenResty hiện có, cả hai đầu phải hỗ trợ `--stage-gateway-lua`. Hãy đưa tùy chọn này vào cùng với `--stage-direct-gateway` trong lần chuẩn bị đầu tiên. Chỉ một tệp `lua/<name>.lua` thông thường với chế độ quyền `0644` được phép thay đổi trong cây đã mount. Thư mục đó phải duy trì trạng thái mount chỉ đọc trong cùng container gateway.

Trong thời gian dừng có giữ lại, bên nhận xác minh các byte đã mount, kiểm thử cấu hình và cho phép tải lại một lần sau khi xác thực. Nó phải quan sát được các worker thay thế ổn định dưới cùng một tiến trình master. Cơ chế rào chắn bảo trì gateway sử dụng Redis Lua compare-and-set trên các khóa triển khai và thông báo, đồng thời cả quá trình nâng cấp host lẫn triển khai ứng dụng đều xác minh `/` và `/api/main/health` (yêu cầu JSON `status: "online"` và từ chối fallback HTML của SPA) dưới cùng một thế hệ gateway và token thăm dò. Quá trình điều phối triển khai ứng dụng sử dụng `OmnitronProject.dispatchReviewedRelease` (ràng buộc bộ đếm lượt thử của controller dùng một lần để một lần điều phối bị gián đoạn có thể tiếp tục an toàn một lần, yêu cầu 3 quan sát khỏe mạnh mới cách nhau ít nhất 5 giây và xác minh `builder.sdk` cùng các handle nhóm worker); các đợt triển khai Linux không cần giám sát cũng có thể được thực hiện thông qua `pnpm exec xec update deploy <policy>`. Nếu thiếu phản hồi hoặc các worker bị trôi lệch, hãy giữ lại cả hai bản build, bản ghi dừng và nhật ký của bên nhận. Hãy đối soát thao tác trước khi thực hiện hành động khác. Không lặp lại việc tải lại.

Nếu một lượt tải lên gateway trực tiếp bị từ chối trước khi xuất bản, CLI bên nhận sẽ thoát với mã `GATEWAY_UPLOAD_REFUSED` và bảo toàn nhật ký bên nhận mà không sửa đổi bộ chọn trực tiếp hay các ứng dụng đang chạy. Cả controller và CLI bên nhận đều có thể xem xét một lần thử lại chỉ dành cho tài nguyên tĩnh:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Hãy bỏ qua `--stage-direct-gateway` và `--stage-gateway-lua` khi xem xét và thử lại; Xec sẽ khôi phục các đầu vào dàn dựng ban đầu từ nhật ký chuẩn bị. Bước xem xét xác minh yêu cầu ban đầu, cả hai cây ứng dụng đã cài đặt trên bên nhận, bộ chọn trực tiếp và bằng chứng từ chối (giao thức 1 kiểm tra một lượt tải lên bị từ chối còn nguyên vẹn khớp kích thước tệp lưu trữ và SHA-256; giao thức 2 xác minh niêm phong từ chối có kiểu). Việc thử lại chỉ dàn dựng cây tĩnh mà không cài đặt lại ứng dụng, không chuyển đổi bộ chọn hay tải lại gateway.

Đối với một stack cục bộ trên cây làm việc với các container được giữ lại, hãy xem [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) để xem xét và chứng thực một thay đổi `lua/*.lua` cục bộ đối chiếu với các commit Git và các tệp đang được mount trực tiếp. Sau khi khởi động nguội trên một stack cục bộ đã tắt mà không có trình giám sát hạ tầng đang hoạt động, trước tiên hãy xem xét các container được giữ lại bằng `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (lệnh này đánh dấu `coldGateway: true` và yêu cầu `--review <digest>` rõ ràng để ghi nhận `retainedGatewaySha256`), sau đó chạy `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`. Việc xác nhận gateway nguội vẫn giữ các ứng dụng ở trạng thái dừng (`savedStart: null`, `launch: "separate-review-required"`) và không cấp phép cho việc khởi chạy, cập nhật SDK, sao lưu hoặc di trú cơ sở dữ liệu.

`omnitron fleet publish-assets` giữ lại riêng các tài nguyên công khai bất biến. Chọn một ID node hoặc `--local` và cung cấp `--request` kèm chủ sở hữu và danh mục nguồn đã ghim. Biên nhận báo cáo các tệp đã thêm và đã tái sử dụng. Điều này giúp giữ các chunk đã băm cũ khả dụng cho trình duyệt xuyên suốt quá trình chuyển đổi.

Giao thức triển khai sử dụng các lệnh bên nhận ẩn chạy dưới tài khoản dịch vụ đã đăng ký với các bộ mô tả tệp lưu trữ riêng tư `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, giới hạn 512 MiB) và các bước kiểm tra danh tính bộ mô tả trước khi xuất bản: `omnitron fleet verify-published` xác minh cả hai cây ứng dụng đã cài đặt và bằng chứng chủ sở hữu, `omnitron fleet probe-static` kiểm tra tài khoản dịch vụ và thư mục khóa riêng tư, `omnitron fleet receive-static` truyền tải và xác thực tệp lưu trữ qua stdin, `omnitron fleet review-static` kiểm tra bằng chứng từ chối ở chế độ chỉ đọc, `omnitron fleet select-static` kiểm tra hoặc chuyển đổi bộ chọn trực tiếp, và `omnitron fleet gateway-operation` xử lý một bản xuất bản đã được phê duyệt. Hãy chạy quy trình triển khai đã được xem xét thay vì gọi thủ công các worker này. Xem [hướng dẫn nâng cấp host](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-UPGRADES.md).

Đối với các đợt di trú PostgreSQL dạng bổ sung yêu cầu dàn dựng bản phát hành quay lại cùng SDK tương thích (`xec recovery-handlers`), xác minh các chương trình di trú CLI registry lịch sử (`reviewRegistryCliRelease`) và điều phối một chủ sở hữu dữ liệu PostgreSQL đã đăng ký (`xec migrate-release`), hãy xem [Các đợt di trú PostgreSQL dạng bổ sung đã được xem xét](./migrations.md#reviewed-additive-postgres-migrations).

### Xác minh lần khởi động daemon tiếp theo {#verify-daemon-startup}

Trước khi thực hiện nâng cấp daemon có kiểm soát, Omnitron so sánh danh mục phục vụ hiện tại với cấu hình mà một daemon mới sẽ nạp từ ổ đĩa. Các ứng dụng bị thiếu hoặc đường dẫn bản phát hành cũ sẽ khiến bước kiểm tra trước (preflight) thất bại trước khi dừng daemon. Tệp thực thi Node thực tế của một daemon được fork sẽ được ghi nhận và tái sử dụng cho quá trình khởi động lại có kiểm soát mà không làm thay đổi liên kết Node toàn cục của máy chủ. Các bản nâng cấp systemd sẽ giữ nguyên ràng buộc runtime của unit đã được ghi nhận. Các bước kiểm tra tình trạng riêng của từng ứng dụng phải đạt sau khi khôi phục.

Các node mới chưa có runtime sẽ mặc định sử dụng Node 22.23.4. Các runtime hiện có không bị thay thế trên phạm vi toàn cục bởi một lần triển khai. Hãy kiểm tra tính tương thích engine của ứng dụng và sử dụng cấu hình runtime hoặc supervisor được giới hạn phạm vi rõ ràng khi nâng cấp một máy chủ đang chạy các phần mềm khác.
