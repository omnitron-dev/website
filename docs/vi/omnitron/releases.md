---
id: "vi/omnitron/releases"
slug: "/vi/docs/omnitron/releases"
title: "Bản phát hành và xác minh"
description: "Build từ các commit dự án và runtime đã ghim, xác minh artifact, chứng thực trên một stack và giữ lại phương án khôi phục."
locale: "vi"
canonicalId: "omnitron/releases"
canonicalSha256: "c3fba497bf794aaa"
---

# Bản phát hành và xác minh {#releases-and-verification}

`omnitron release` tách biệt việc build artifact khỏi việc triển khai nó. Một bản phát hành
ghi lại **commit dự án** và **commit Omnitron** được dùng để build các ứng dụng của nó.
Quá trình build chạy trong các bản sao sạch và lưu trữ các gate, artifact
cùng manifest của nó.

## Phát triển SDK cục bộ và triển khai qua registry {#local-sdk-development-and-registry-deployments}

[Cấu hình registry](../getting-started/package-registry.md#project) cho workspace của bạn. Cấp cho build runner một tài khoản chỉ đọc riêng. Xác minh các phiên bản đã ghim đều khả dụng trước khi tạo bản phát hành.

Hãy commit chính xác các phiên bản nền tảng trong pnpm catalog và registry lockfile
tạo ra. Với một bản checkout framework cục bộ, `omnitron sdk init` chuẩn bị một
pnpm hook nhỏ cho repository sử dụng SDK. Commit hook đó cùng lockfile đã cập nhật.
Dừng các ứng dụng trong working-tree trước khi chuyển đổi các dependency đã cài đặt của chúng.
Từ workspace sử dụng SDK:

```sh
omnitron sdk dev /work/framework --stack dev
```

Lệnh này build các package đã chọn và xác minh đường dẫn phân giải vật lý của chúng
trên toàn bộ các importer trong workspace. Một hồ sơ riêng tư trong `.omnitron/dev-sdk` cung cấp
các ghi đè cục bộ và pnpm lock cho các lệnh cài đặt thông thường, lệnh kiểm thử và IDE.
Giữ lệnh này tiếp tục chạy trong khi chỉnh sửa nền tảng. Nó theo dõi các thay đổi mã nguồn,
chờ build thành công, rồi làm mới các ứng dụng đang chạy bị ảnh hưởng có bật
chính sách theo dõi trong stack cục bộ được chỉ định. Một frontend Vite có thể phục vụ các
module đã build của những package được chọn thông qua luồng HMR thông thường của nó. Bỏ qua `--stack`
nếu bạn muốn tự chủ động tải lại ứng dụng. Dùng `--no-watch` để cài đặt riêng hồ sơ này.
Tiếp tục bằng `omnitron sdk dev --stack dev`. Lựa chọn đã lưu vẫn được giữ nguyên,
nhưng tiến trình theo dõi là tiến trình chạy nền trước: nó sẽ dừng khi lệnh đó thoát.

Khi thay đổi lựa chọn, bước đầu tiên là lưu giữ bản cài đặt dependency hiện tại và
các kết quả build trong `OMNITRON_DEV_CACHE`. Bản sao khôi phục này tách biệt với
các bản sao lưu cơ sở dữ liệu ứng dụng: nó cho phép `sdk recover` khôi phục chính xác
các byte SDK trước đó mà không cần build lại hay phân giải lại dependency. Hãy đặt
cache trên một ổ đĩa phát triển có đủ dung lượng cho số byte được báo cáo sẽ lưu giữ.
Một lần build lại chạy một lượt tường minh hoặc một lần khởi động đã qua xét duyệt cũng lưu giữ một bản sao khôi phục
khi lựa chọn đó đang hoạt động. Việc trúng cache của Turbo vẫn có thể thay thế các tệp
trong thư mục đầu ra.

Từ Omnitron 0.4.13, mỗi dòng tiến trình SDK nêu tên pha tiếp theo và
hiển thị thời lượng của pha vừa hoàn tất cùng tổng thời gian đã trôi qua.
Bước kiểm kê đo lường các tệp đã chọn. Bước lưu giữ sao chép chúng và kiểm tra các
bản sao. Bước xác minh kiểm tra lại các tệp gốc và lưu bằng chứng khôi phục.
Số MiB được báo cáo bao gồm cả dependency và các kết quả được tạo ra.

Các thao tác đọc tệp, kiểm tra đầu vào và sao chép độc lập chạy với mức độ đồng thời có giới hạn.
Bằng chứng ghi lại nội dung, quyền truy cập và các liên kết tượng trưng theo thứ tự xác định.
Nếu việc sao chép thất bại, tất cả các luồng ghi đang chạy sẽ hoàn tất trước khi thư mục dàn dựng riêng tư
bị xóa. Quá trình khôi phục từ chối các chỉnh sửa bên ngoài
hoặc một lượt ghi bị gián đoạn không thể xác định được quyền sở hữu. Hãy dừng các bên sử dụng mã nguồn
trước khi khôi phục; hết thời gian chờ không phải là bằng chứng cho thấy tiến trình ghi cũ đã dừng.

Đối với một stack trong working-tree đã dừng có chủ đích, trước tiên hãy xác nhận rằng lần dừng
cuối cùng của nó vẫn giữ lại hạ tầng. Lấy một bản xét duyệt khởi động mới trên trạng thái đã dừng
đó, rồi truyền digest của nó cho tiến trình theo dõi SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Tiến trình theo dõi build SDK và yêu cầu một lần khởi động cho trạng thái dừng đó. Các thế hệ
ứng dụng được xác nhận đầu tiên sẽ thiết lập các biên nhận SDK. Nếu phản hồi bị
mất, hãy kiểm tra trạng thái được báo cáo trước khi thử lại. Các ứng dụng tự quản lý
HMR của riêng chúng (`watch: false`) được báo cáo riêng. Thêm `--no-watch` cho
một lần khởi động đơn lẻ đã qua xét duyệt.

`omnitron --json sdk status` báo cáo nguồn gốc đang hoạt động và số lượng import đã xác minh.
Thêm `--stack dev` để kiểm tra các biên nhận hiện có so với các thế hệ
hiện tại của tiến trình sở hữu.
Sau khi dừng các ứng dụng đang dùng dev SDK, hãy chọn lệnh khớp với hình thức phân phối trong lockfile của dự án.

| Hình thức phân phối dự án | Quay về từ môi trường phát triển | Xác minh |
| --- | --- | --- |
| Các gói npm | `omnitron sdk registry` | Các phiên bản đã cài đặt và mã SHA-512 khớp với registry lockfile cố định. |
| Các gói lưu trữ SDK đã commit | `omnitron sdk vendored` | Các Git blob của gói lưu trữ, mã băm lockfile, tệp package đã cài đặt và các dependency bắc cầu của framework đều khớp. |

Đặt `omnitron.release.frameworkInput` trong manifest gói gốc thành `"registry"` hoặc `"vendored"` để yêu cầu đầu vào đó cho các bản build phát hành. Với bản phát hành vendored, cung cấp đầy đủ mã sửa đổi framework qua `--omni-commit` và repository mã nguồn để tái dựng. Trình build kiểm tra các gói lưu trữ trước khi cài đặt dự án. Dùng `omnitron sdk recover` nếu quá trình chuyển đổi hình thức phân phối bị gián đoạn.

## Build lại một artifact {#rebuilding-an-artifact}

Một bản build có chỉ định đích sẽ phân giải cùng các tên stack như daemon. Nó đọc
`omnitron.stacks.json` từ thư mục đã đăng ký trong bản checkout sạch,
sau đó áp dụng các khai báo từ tệp ecosystem với quyền ưu tiên khi xảy ra
trùng tên. Việc chọn artifact, các chương trình di trú cơ sở dữ liệu và tệp tĩnh gateway
đều sử dụng bản đồ đã phân giải đó. Một tệp stack không hợp lệ sẽ làm dừng quá trình build.

Đăng ký thư mục chứa cấu hình ecosystem. Trình build
sao chép toàn bộ repository tại commit đã chọn và đọc cấu hình này
từ đường dẫn đã đăng ký của nó. Bắt đầu từ đó, nó tìm tệp `pnpm-lock.yaml` đã commit
gần nhất đi ngược lên tới gốc repository. Thư mục chứa lockfile đó quản lý
việc cài đặt dependency, build workspace và các gate. Một cấu hình lồng nhau có thể
dùng chung lockfile của monorepo. Manifest ghi lại đường dẫn tương đối của nó trong
`project.directory`.

Khai báo `@omnitron-dev/titan` là runtime dependency của mọi ứng dụng
khởi tạo. Trong quá trình đóng gói, trình build phân giải điểm vào công khai của nó
bên trong đồ thị ứng dụng đã cài đặt. Một dependency Titan chỉ được cung cấp bởi
workspace cha sẽ không vượt qua được bước kiểm tra này trước khi gói lưu trữ được ghi ra.

Build từ các commit sạch của dự án và framework cùng với các lockfile đã được commit và
trình quản lý gói đã ghim của chúng. Dấu thời gian build trong một gói framework sạch là
thời điểm commit; bản ghi phát hành ghi lại thời điểm quá trình build thực sự diễn ra. Một bản xuất mã nguồn
không có siêu dữ liệu Git có thể cung cấp `SOURCE_DATE_EPOCH` theo đơn vị giây Unix nguyên
cho dấu thời gian build. CI so sánh mã SHA-256 của hai gói lưu trữ được biên dịch và
đóng gói độc lập, đồng thời xác minh rằng việc thay đổi nội dung tệp hoặc quyền thực thi
sẽ làm thay đổi mã băm.

Các mã băm gói lưu trữ giống nhau xác định các byte được bàn giao. Tự bản thân chúng không xác định
một tiến trình đang chạy, hay chứng minh rằng các native dependency được build cho macOS sẽ chạy được trên
Linux. Hãy sử dụng biên nhận khởi chạy và runtime tại đích đến khi kiểm tra một stack.

### Chọn nơi lưu trữ bản build {#choose-build-storage}

Trình build gốc, danh mục phát hành, công cụ kiểm tra artifact và dọn dẹp đều dùng chung
`OMNITRON_RELEASES_DIR`. Nếu không thiết lập, các bản phát hành nằm trong
`$OMNITRON_HOME/releases` (mặc định: `~/.omnitron/releases`). Hãy đặt biến này trong
môi trường của cả controller và CLI để đưa các bản checkout mã nguồn,
dependency phục vụ build đã cài đặt, nhật ký và artifact lên một ổ đĩa riêng.

Tạo sẵn các thư mục trên một ổ đĩa build đã gắn trước. Ví dụ:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Thư mục phát hành phải là đường dẫn tuyệt đối và đã tồn tại sẵn. Một ổ đĩa không khả dụng
sẽ làm thao tác thất bại; Omnitron không tạo đường dẫn gắn thay thế hay dự phòng
về ổ đĩa hệ thống. Các kết quả build tạm thời sử dụng một thư mục riêng tư duy nhất
bên dưới thư mục gốc tạm của hệ điều hành (`TMPDIR` trên macOS/Linux, `TEMP`/`TMP` trên Windows).
Mỗi tiến trình con nhận thư mục riêng tư đó; khi hoàn tất bình thường, thất bại hay
hủy bỏ thì thư mục đều được xóa. Việc tiến trình build bị ngắt đột ngột có thể để lại
dữ liệu tạm. Hãy giữ đường dẫn gốc tạm ngắn gọn khi các bài kiểm thử tạo Unix
socket. `--keep-source` giữ lại các bản checkout mã nguồn, nhưng không giữ các tệp tạm.

Việc chọn nơi lưu trữ thuộc về máy chủ. Các thiết lập môi trường ghi đè theo từng bản build không thể
thay đổi các đường dẫn này. Thay đổi thư mục sẽ không tự di chuyển danh mục hiện có:
hãy bảo toàn các artifact và đăng ký của nó, đồng thời phối hợp mọi việc di dời với
các bản build và triển khai đang hoạt động. Một controller đang chạy phải nhận cùng
thiết lập đó thông qua quá trình kích hoạt thông thường đã qua xét duyệt.

### Đánh giá chất lượng trên một bản sao làm việc riêng biệt {#qualify-a-separate-working-copy}

Cài đặt dependency trong mỗi bản checkout bằng phiên bản Node mục tiêu và phiên bản pnpm
đã được dự án ghim. Giữ nguyên `verifyDepsBeforeRun: error`. Một symlink trỏ tới toàn bộ `node_modules`
của bản checkout khác cũng tái sử dụng trạng thái workspace và các liên kết của bản checkout đó;
chỉ riêng việc khớp lockfile không làm nó trở thành bản cài đặt của checkout này.
Thay vào đó, hãy chia sẻ [kho lưu trữ định địa chỉ theo nội dung](https://pnpm.io/symlinked-node-modules-structure)
của trình quản lý gói. Trên một bản checkout mới, hãy chạy các kiểm tra đã khai báo của dự án như bình thường:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Dùng `--offline` khi cài đặt nếu kho lưu trữ đã chứa đầy đủ mọi package cần thiết.
Thiếu một package là điều kiện tiên quyết bị vi phạm. Giữ nguyên vẹn lockfile, các kiểm tra
tính toàn vẹn gói lưu trữ và các script build được phép chạy. Việc chạy trực tiếp một tệp thực thi kiểm thử
bên dưới có thể giúp chẩn đoán lỗi, nhưng không chứng minh được rằng điểm vào thông thường
của trình quản lý gói đã đạt. Các native dependency phải khớp với phiên bản Node,
hệ điều hành và kiến trúc đã chọn.

Các kiểm tra trên bản sao làm việc chỉ bao phủ những tệp hiện diện trong lượt chạy đó. Đối với một bản phát hành,
hãy commit mã nguồn dự kiến và sử dụng trình build hiện có. Nó tạo các bản sao mới,
cài đặt từ lockfile cố định và ghi lại các gate cùng artifact đã khai báo.
Đối với các gói lưu trữ framework dạng vendored, cung cấp đầy đủ mã sửa đổi nguồn và một
repository cục bộ chứa nó; trình build sẽ tái dựng và xác minh từng byte của chúng.
Quá trình tái dựng thực thi lệnh `pnpm run build` đã khai báo của framework, bao gồm mọi
bước tạo mã/khai báo phụ trợ, với việc đọc cache Turbo bị tắt. Nó không
thay thế bằng một danh sách tác vụ bộ phận. Kết quả phải khớp với mã SHA-512 của mọi gói lưu trữ
đã commit trước khi quá trình cài đặt ứng dụng hoặc các gate chạy.
Một Git repository cục bộ là nguồn được hỗ trợ và không yêu cầu phải push.

Các bản build package SDK hiện tại phân giải trình biên dịch từ lockfile của workspace. Đối với
một SDK cũ, hãy giữ các công cụ build mà bản sửa đổi đó yêu cầu trên `PATH` của trình build
cô lập. Nếu các script build của nó gọi `npx`, hãy bao gồm npm CLI đi kèm
với bản phân phối Node.js đã ghim. Chạy bản build đã khai báo của package trong
cùng image đó, với cùng `PATH` và chính sách mạng, trước khi đánh giá chất lượng toàn bộ
bản phát hành. Biên nhận cho bản build đầy đủ sẽ định danh các artifact kết quả.

Một thư mục controller cô lập giúp tách các đăng ký đánh giá chất lượng và đầu ra khỏi
registry của một controller đang chạy. Tạo một thư mục mới cho lần thử đó,
giữ cho daemon của nó ở trạng thái dừng, và dùng cùng thư mục đó cho cả hai lệnh:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Đăng ký thư mục chứa `omnitron.config.ts`, thư mục này có thể nằm lồng bên trong một
monorepo. Khai báo các gate thông qua `omnitron.release.gates` trong
`package.json` của workspace hoặc tệp `scripts/gates.mjs` hiện có của nó, không bao giờ dùng cả hai. Nếu không có cái nào,
manifest sẽ ghi nhận `not-run`; một artifact không phải là bằng chứng cho thấy các bài kiểm thử đã đạt.
`OMNITRON_HOME` cô lập trạng thái của controller, không cô lập cơ sở dữ liệu kiểm thử, cổng ứng dụng
hay các dịch vụ bên ngoài. Hãy cấu hình riêng những thành phần đó cho các kiểm tra của dự án.

### Giữ nguyên ngữ nghĩa phân giải của trình quản lý gói {#keep-package-manager-resolution-semantics}

Một bản phát hành đã kiểm tra sẽ bảo toàn đồ thị phụ thuộc production được cài đặt từ lockfile đóng băng của nó. Cơ chế tái sử dụng bản dựng sẽ băm các quy tắc ghi đè (override) pnpm đang có hiệu lực, thứ tự của chúng và nội dung các gói lưu trữ ghi đè cục bộ. Do đó, các tệp có chỉ định phiên bản, bí danh (alias), bộ chọn theo gói cha và các mục loại bỏ phụ thuộc đều tham gia vào cùng một định danh bản dựng mà không bị chuyển đổi sang quy tắc của trình quản lý gói khác. Việc thay đổi byte của gói lưu trữ tại cùng một đường dẫn sẽ làm mất hiệu lực tái sử dụng; một bản checkout giống hệt tại một đường dẫn tạm thời khác thì không. Các gói lưu trữ ghi đè cục bộ phải nằm bên trong workspace đã chọn và giữ nguyên các byte đã được xác minh.

Gói mã nguồn có thể cài đặt bằng npm là một đầu ra khác. Các dạng ghi đè mà nó hỗ trợ hẹp hơn. Cụ thể, `parent>child` của pnpm nhắm vào gói con trực tiếp, trong khi quy tắc ghi đè lồng nhau của npm còn ảnh hưởng đến các gói cháu sâu hơn. Omnitron từ chối chuyển đổi không được hỗ trợ thay vì tự ý mở rộng phạm vi tác động của nó. Các gói lưu trữ cục bộ có chỉ định phiên bản cũng yêu cầu đường dẫn bản phát hành đã kiểm tra:

```bash
omnitron release build <project>
```

Thao tác này đóng gói đồ thị đã cài đặt và được xác minh cho mục tiêu đã chọn. Nó không nới lỏng các bước kiểm tra tiếp nhận mã nguồn, lockfile, gói lưu trữ hay runtime. Xem thêm [ngữ nghĩa override gốc của pnpm](https://pnpm.io/settings/dependency-resolution#overrides) và [ngữ nghĩa override của gói npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Tách biệt định danh kho lưu trữ khỏi thông tin xác thực {#keep-repository-identity-separate-from-credentials}

Địa chỉ kho lưu trữ trở thành thông tin nguồn gốc bản dựng công khai trong CLI, Console và các manifest được xuất ra. Hãy sử dụng Git credential helper hoặc SSH agent để xác thực. Các bản dựng phát hành sẽ từ chối các URL remote có chứa thông tin người dùng HTTP, mật khẩu, tham số truy vấn hoặc fragment trước khi sao chép (clone) hoặc ghi nhận các địa chỉ đó. Tên người dùng SSH thông thường và đường dẫn kho lưu trữ cục bộ vẫn được hỗ trợ.

Một manifest hiện có nhưng không an toàn hoặc sai định dạng sẽ được báo là **invalid manifest**, kèm theo lý do từ chối an toàn; nó không bị hiển thị như một bản dựng chưa hoàn thành. Danh mục (catalog) sẽ giữ lại không công khai siêu dữ liệu thô của nó, bao gồm cả các manifest của bên tạo (producer) được nhúng bên trong. Quy trình kiểm tra tiếp nhận sẽ đối chiếu cùng các định danh đó mà không làm thay đổi các byte đã ghim của chúng. Hãy khôi phục manifest gốc đã được xác minh hoặc tạo một bản phát hành mới với remote không chứa thông tin xác thực; việc chỉnh sửa một manifest đã chọn sẽ làm mất hiệu lực mã băm (digest) của nó.

### Vận hành dự án độc lập {#independent-project-operations}

Một nhóm dự án có thể gửi yêu cầu dựng trên controller từ CLI hoặc mục **Releases → Build** trong Console. Cả hai đều gửi đến cùng một dịch vụ Netron. ID tác vụ (job ID) được trả về giúp định danh công việc trên mọi client. Việc đóng client vẫn giữ tác vụ dưới sự giám sát của controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Chạy `omnitron --json release preflight` để kiểm tra các công cụ đã cài đặt, khe dựng (build slot) và khả năng hỗ trợ xuất bản. Hộp thoại dựng trên Console đọc cùng các năng lực đó và tôn trọng các controller cũ hơn chỉ có một trình dựng độc quyền. Các dự án khác nhau có thể dựng đồng thời. Yêu cầu gửi trùng lặp sẽ bị từ chối kèm theo ID tác vụ hiện có. Dùng ID đó để theo dõi hoặc hủy tác vụ. Theo mặc định, controller khởi chạy tối đa hai bản dựng cùng lúc, hoặc một bản trên máy dựng chỉ có một CPU. Thiết lập `releaseBuildConcurrency` trong cấu hình instance sao cho phù hợp với năng lực CPU, bộ nhớ, ổ đĩa và dịch vụ kiểm thử. Các dự án tiếp theo sẽ chờ theo thứ tự gửi yêu cầu. Hủy một tác vụ đang xếp hàng sẽ loại bỏ nó trước khi cài đặt hoặc thực thi. Mỗi tác vụ đang chạy có thư mục mã nguồn, nhật ký (log), nhóm tiến trình và tín hiệu hủy riêng.

Các tác vụ đang xếp hàng và đang chạy xuất hiện trong giao diện **Releases** của dự án. Workspace toàn cục hiển thị các tác vụ đang hoạt động trên khắp các dự án. Người vận hành (Operator) có thể hủy một tác vụ. Người xem (Viewer) có thể kiểm tra tiến độ của nó. Việc ghi đè biến môi trường yêu cầu quyền quản trị viên. Lịch sử tác vụ chỉ lưu lại tên biến môi trường và lược bỏ giá trị của chúng. Sau khi controller khởi động lại, manifest cuối cùng sẽ giúp khôi phục kết quả. Một tác vụ chưa hoàn tất được xác định là đã bị gián đoạn và sẵn sàng để kiểm tra. Hãy gửi một yêu cầu mới để thử lại tác vụ đó.

#### Triển khai bản phát hành đạt chuẩn {#deploy-a-qualified-release}

Hãy dựng trên máy khớp với môi trường thực thi đích, bao gồm tệp thực thi Node, ABI và libc. Điểm vào `release build` chạy ở tiền cảnh hỗ trợ các trình dựng CI tách biệt không có controller đang hoạt động. Kho lưu trữ bản phát hành dùng chung tương thích S3 đã cấu hình sẽ chuyển giao các bản phát hành đạt chuẩn giữa trình dựng và controller. Chỉ mục (index) chỉ được xuất bản sau khi toàn bộ các byte đã đến nơi. Các tiến trình ghi hiện tại định địa chỉ từng payload bằng SHA-256 và cam kết (commit) chỉ mục định dạng 2 bằng thao tác S3 PUT có điều kiện. Nhiều bên xuất bản đồng thời với các bản dựng khác nhau dưới cùng một ID không thể ghi đè lên payload đã thắng cuộc. Các phép đo đồng thời của cùng một bản dựng sẽ được hợp nhất với chỉ mục hiện tại. Các tiến trình đọc sẽ xác minh từng payload và manifest trước khi cài đặt bản phát hành.

Hãy nâng cấp các controller thực hiện xuất bản lên hoặc kéo về từ kho lưu trữ dùng chung trước khi bật chế độ ghi định dạng 2. Các tiến trình đọc hiện tại cũng chấp nhận định dạng 1. Một chỉ mục cũ không thay đổi vẫn giữ nguyên ở định dạng 1. Việc cập nhật nội dung của nó hoặc chạy lệnh sửa chữa sẽ xuất bản một bản chụp (snapshot) định dạng 2 đã được xác minh. Các ứng dụng đã cài đặt sẵn sẽ sử dụng lựa chọn cục bộ của chúng. Điểm cuối S3 phải hỗ trợ thao tác PUT có điều kiện và ETag mạnh (strong ETag).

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

**Releases → Build a release** cung cấp tùy chọn **Publish verified build to shared store** khi controller thông báo có đích lưu trữ đã được cấu hình. Cả hai client đều gửi cùng một tác vụ. Quá trình xuất bản bắt đầu sau khi tất cả các cổng kiểm tra đều vượt qua và các artifact được yêu cầu đã dựng xong. Biên nhận cuối cùng bao gồm mã SHA-256 của chỉ mục. Nếu controller bị mất phản hồi, hãy kiểm tra tác vụ và sử dụng `release push <id>` để đối soát bản dựng đã hoàn thành. Một trình dựng tách biệt vẫn có thể chạy bản dựng tiền cảnh và xuất bản thư mục đã kiểm tra của nó bằng `release push` từ một máy đã được cấu hình.

**Releases → Deploy** và hộp thoại phát hành của stack chấp nhận lựa chọn từ danh mục hoặc một ID bản phát hành chính xác. Bước kiểm tra ban đầu là chỉ đọc. **Fetch and verify** truyền bản phát hành còn thiếu vào danh mục của controller và lặp lại quy trình kiểm tra tiếp nhận mục tiêu. Bước chuẩn bị cũng dàn dựng sẵn các gói lưu trữ đã cài đặt cho một stack cục bộ. Người vận hành trên các stack khác nhau khi yêu cầu cùng một bản phát hành còn thiếu sẽ dùng chung lượt tải xuống. Một thư mục cục bộ chưa hoàn chỉnh sẽ được giữ nguyên để phục vụ điều tra. Lệnh `stack start --release` tường minh có thể tự tải về từ kho lưu trữ đã cấu hình. Cơ chế tự động khôi phục lại sử dụng lựa chọn đã cài đặt.

Trong quá trình khởi chạy, CLI tương tác và Console hiển thị các quan sát thay đổi về node và ứng dụng cho dự án, stack và bản phát hành đã chọn. Hộp thoại có thể mở stack trong khi quá trình thực thi vẫn tiếp tục. Việc truyền tệp hoàn tất hoặc nguồn cấp tiến độ không khả dụng không đồng nghĩa với việc quá trình khởi chạy đã kết thúc. Sau khi triển khai, hãy kiểm tra các biên nhận khởi chạy và trạng thái sẵn sàng của ứng dụng. Thao tác khôi phục (rollback) sử dụng bản phát hành đã xác minh trước đó thông qua cùng các thao tác kiểm tra tiếp nhận và khởi chạy. Hãy kiểm tra tính tương thích của cơ sở dữ liệu và giữ lại điểm khôi phục riêng cho từng stack khi một migration làm thay đổi dữ liệu bền vững.

Các khe dựng (build slot) và hợp đồng thuê triển khai (deployment lease) bảo vệ những tài nguyên khác nhau. Trên các node tách biệt, các dự án triển khai độc lập với nhau. Các lượt triển khai bất biến sẽ chờ tối đa năm phút cho một tiến trình ghi đã xác định trên một node dùng chung. Thiết lập `settings.deploymentLeaseWaitSeconds` từ 0 đến 1800 trong khai báo stack. Giá trị 0 sẽ báo cáo xung đột ngay lập tức. `stack progress` và giao diện triển khai trên Console hiển thị node đang bị chiếm dụng và stack đang nắm giữ nó. Các node khác đã giành được quyền sẽ được giải phóng trong lúc chờ đợi. Một bước kiểm tra tiếp nhận mới sẽ diễn ra trước thay đổi đầu tiên sau khi hết xung đột. Một lệnh từ xa chưa được giải quyết cần phải được kiểm tra. Tất cả các node đích phải có thể kết nối được để giành được quyền thuê cho một lượt triển khai bất biến.

Thiết kế control-plane mô tả ranh giới quyền sở hữu và các kịch bản lỗi đối với máy chủ dùng chung. [Kiểm toán và thiết kế triển khai đa dự án](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Kiểm tra nguồn gốc migration {#inspect-migration-provenance}

Một artifact ứng dụng ghi lại gói Git sở hữu nó trong `artifacts[].packageSource`. Bản đồ `migrations` xác định các tệp migration được theo dõi; `migrationPrograms` xác định các mô-đun đầu vào được khai báo tường minh, bao gồm cả các registry có tên tệp không chứa `migrations`.

Mỗi mục nhập được khai báo sẽ ghi lại đường dẫn mã nguồn, Git blob và SHA-256, cùng với đường dẫn đã biên dịch và SHA-256 từ closure được đóng gói thực tế. Trình dựng sử dụng cùng quyền sở hữu cơ sở dữ liệu và các quy tắc ghi đè stack như khi triển khai. Với `--for <stack>`, nó ghi lại các khai báo của stack đó. Nếu không chọn stack, nó kết hợp các stack đã cấu hình và từ chối các ràng buộc xung đột. Nó xác minh các tệp vật lý và các byte mã nguồn đã commit mà không thực thi mã ứng dụng hay mã migration.

Nguồn gốc chương trình không chứng minh những migration nào đã chạy trong cơ sở dữ liệu, cũng không kiểm kê mọi tệp mã nguồn được import. Một registry có thể thay đổi khi thêm migration; dấu vân tay (fingerprint) của nó tách biệt với bản đồ tệp migration bất biến. Trình chạy Kysera dùng chung vẫn chịu trách nhiệm so sánh nội dung migration đã áp dụng với lịch sử cơ sở dữ liệu. Các ứng dụng được nhập vào giữ nguyên bản ghi của bên tạo. Các bản ghi bị thiếu trong một artifact cũ hơn mang nghĩa **không xác định**, và một bản đồ tệp migration rỗng không chứng minh sự vắng mặt của các chương trình migration.

### Kiểm tra gói lưu trữ mà không cần chạy nó {#inspect-an-archive-without-running-it}

Sử dụng điểm vào công khai `@omnitron-dev/omnitron/release-archive` khi công cụ cần kiểm tra ngoại tuyến các mô-đun đã biên dịch, tệp nhị phân gốc (native binary) hoặc tài nguyên tĩnh:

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

Lấy `trustedManifestSha256` từ lựa chọn bản phát hành đã được rà soát, độc lập với kho lưu trữ đang được kiểm tra. Kết quả bao gồm artifact tiêu thụ (consumer), bên tạo (producer) và mục tiêu gốc của nó, closure đã xác minh, cùng kích thước và mã SHA-256 của từng tệp được yêu cầu. Kho lưu trữ mặc định có thể được ghi đè bằng `releasesRoot`.

Quá trình kiểm tra tái sử dụng cơ chế tải bản phát hành, giải nén có giới hạn và xác minh toàn bộ closure. Nó chấp nhận một mục tiêu khác với máy đang thực hiện kiểm tra và không bao giờ import mã ứng dụng, khởi chạy tiến trình sở hữu hay ghi nhận cài đặt. Các tệp được yêu cầu phải là các thành phần tệp thông thường vật lý. Việc băm được thực hiện theo luồng (stream); `includeContents` cho phép lấy tối đa 4 MiB mỗi tệp và 16 MiB mỗi yêu cầu. Có thể yêu cầu tối đa 64 tệp, ngoài điểm vào khởi chạy. Các bản sao nháp riêng tư sẽ bị xóa bất kể thành công hay thất bại. Các giới hạn tài nguyên hiện có của trình xác minh toàn cây vẫn được áp dụng.

Thao tác này chứng minh tính toàn vẹn đối chiếu với manifest tin cậy, chứ không chứng minh quyền triển khai, việc vượt qua các cổng phát hành, hành vi ứng dụng hay tính an toàn của migration. Một gói lưu trữ cũ không có bản ghi về điểm khởi chạy đã biên dịch, closure hoặc mục tiêu sẽ bị từ chối. Trình tải dùng chung xác minh tất cả các gói lưu trữ trong bản phát hành đã chọn, do đó một artifact anh em bị thiếu hoặc bị hỏng cũng sẽ khiến việc kiểm tra bị từ chối.

### Khớp với mục tiêu thực thi {#match-the-execution-target}

Một kho lưu trữ ứng dụng đã kiểm tra chứa mã đã biên dịch, các phần phụ thuộc sản xuất (production dependencies), các gói tùy chọn đã cài đặt và các peer đã phân giải. Hãy build nó với hệ điều hành, kiến trúc, tệp nhị phân Node và libc mục tiêu. `omnitron release show <release>` và **Releases → Built with** hiển thị mục tiêu này. Các manifest cũ hơn hiển thị *Target not recorded*. Đầu ra JSON cũng bao gồm mã băm (digest) của tệp thực thi Node.

Ứng dụng tự sở hữu toàn bộ SDK và bộ điều hợp khởi động (bootstrap adapter) của mình. Quá trình cài đặt cục bộ và từ xa đều bảo toàn nguyên vẹn đồ thị phụ thuộc đã lưu trữ: byte của gói, các peer, các phần phụ thuộc tùy chọn và định danh module vẫn giữ nguyên như những gì đã được bản build chấp nhận. Một owner được cập nhật độc lập cung cấp việc giám sát tiến trình và đúng tệp thực thi Node; nó không thay thế các gói Titan hoặc Omnitron của ứng dụng. Commit SDK của ứng dụng và commit của owner là các định danh tách biệt và có thể khác nhau.

Cả hai luồng đều sử dụng cùng một cơ chế giải nén kho lưu trữ có giới hạn và xác minh tính khép kín (closure verification). Trước khi thực thi, chúng xác minh mã băm và kích thước của kho lưu trữ, điểm khởi chạy đã biên dịch, đồ thị gói riêng tư, toàn bộ payload, mục tiêu và các tùy chọn Node được phép. Quá trình phân phối đã kiểm tra chạy ngoại tuyến, không cài đặt thêm phần phụ thuộc hay liên kết lại đồ thị. Bất kỳ sự sai lệch nào cũng sẽ từ chối thao tác kèm theo nguyên nhân; hãy build lại cho mục tiêu yêu cầu hoặc sửa đầu vào đã khai báo thay vì chỉnh sửa một kho lưu trữ đã cài đặt.

Quá trình tiếp nhận (admission) từ xa và phân phối đã kiểm tra sử dụng cùng một đầu dò owner gốc (native owner probe) đã xác thực. Nó xác minh supervisor đã đăng ký, tiến trình đang chạy, runtime được niêm phong (sealed runtime) và giao thức thực thi thường trú Netron riêng tư phiên bản 1. Đầu dò đo đạc mục tiêu bằng tệp thực thi Node thực tế của owner, độc lập với controller và shell đăng nhập SSH. Bước tiếp nhận đối chiếu nền tảng, kiến trúc, phiên bản Node, ABI gốc, SHA-256 của tệp thực thi và libc với thông tin bên tạo của từng artifact. Việc trùng khớp commit framework không thể thay thế cho bằng chứng này; các commit framework khác nhau vẫn hợp lệ.

Backend tiếp nhận cung cấp trình giải nén từ runtime đã được chứng thực của nó; owner cung cấp liên kết thực thi (execution binding). Owner ID, PID và controller epoch được kiểm tra trước khi phân phối, đăng ký và khởi chạy. Giao thức không xác định, daemon bị ghép cặp (coupled daemon) hoặc quyền cấp (grant) bị thay đổi sẽ khiến thao tác bị từ chối. Các kiểm tra này bảo toàn các yêu cầu hiện có về vai trò và cô lập bên nhận (recipient-fencing); chúng không phải là một giao dịch xuyên suốt nhiều node. Một owner cũ hơn có thể chạy SDK tương thích riêng của ứng dụng mà không cần yêu cầu các khả năng biên nhận khởi chạy mới hơn.

Thiết lập tùy chọn `NODE_OPTIONS=--max-old-space-size=<MiB>` phải khớp với giá trị được ghi trong kho lưu trữ. Các đường dẫn module bổ sung, loader và preload không thể được chứng thực. Sau khi khởi chạy, owner xác minh điểm đầu vào (entry point) của ứng dụng, runtime và cây tệp đã cài đặt. Biên nhận khởi chạy (launch receipt) giúp CLI và Console phân biệt được lịch sử phân phối với bản phát hành mà tiến trình thực sự đang chạy.

### Diễn giải một lần khởi chạy từ xa sau khi bị mất phản hồi {#remote-start-evidence}

Kết nối bị gián đoạn để lại hai câu hỏi riêng biệt. Node tiếp nhận đã khởi chạy ứng dụng chưa? Controller có thể xác nhận bản phát hành nào đang chạy không? Hãy kiểm tra biên nhận khởi chạy của bên nhận, số lượng ứng dụng đang trực tuyến và tình trạng sức khỏe của ứng dụng trước khi thực hiện lại lệnh khởi chạy.

**Có từ phiên bản 0.4.16.** Controller có thể đọc thông tin chẩn đoán theo phạm vi của bên nhận sau khi phản hồi SSH bị mất. Nó phân biệt được kết quả đang chờ xử lý, hết thời gian chờ (timeout), mất kết nối daemon và cấu hình bị thay đổi. Một lần khởi chạy một phần có thể bao gồm số lượng ứng dụng đang trực tuyến. Đầu ra CLI thô được giữ lại trên node tiếp nhận. [Bản triển khai](https://github.com/omnitron-dev/omni/commit/bc75156d7ab224a21a0b126370b38d207a3a7e07)

Trong cùng bản sửa đổi mã nguồn đó, quá trình cấp phát (provisioning) có thể chờ tối đa hai phút khi các kiểm tra chưa hoàn tất duy nhất là những lần thăm dò sức khỏe Docker đầu tiên. Nó kiểm tra cùng các định danh container và toàn bộ kết quả cấp phát trước khi cài đặt ứng dụng. [Thay đổi về cấp phát](https://github.com/omnitron-dev/omni/commit/f7966e3b)

### Ghim một stack cục bộ {#pin-a-local-stack}

Một stack cục bộ có thể giữ mã ứng dụng tách biệt khỏi bản checkout của lập trình viên. Bản phát hành được chọn của nó xác định kho lưu trữ và manifest sẽ dùng cho các lần khởi chạy sau. Cấu hình của dự án đã đăng ký vẫn cung cấp các thư mục làm việc, môi trường, vị trí dữ liệu và hạ tầng của stack. Một stack chưa từng chọn bản phát hành nào vẫn tiếp tục khởi chạy từ working tree của nó.

Bước tiếp nhận đối chiếu các đầu vào nguồn của cấu hình với commit phát hành. Các lệnh import tương đối có thể trỏ tới các cấu hình đồng cấp hoặc tệp dùng chung ở bất kỳ đâu trong cùng một kho lưu trữ (repository); các tệp đó cùng những thư mục cấu hình đi kèm đều tham gia vào quá trình kiểm tra. Một liên kết tượng trưng (symbolic link) được sử dụng và đích đã phân giải của nó đều tham gia: việc chỉ thay đổi liên kết không thể âm thầm chọn một cấu hình khác có các byte hiện tại giống hệt nhau. Mọi liên kết được sử dụng đều phải được theo dõi (tracked), bao gồm cả các liên kết trong đường dẫn thư mục; đích đã phân giải của nó phải nằm trong cùng kho lưu trữ và không được là đầu vào nguồn bị bỏ qua (ignored). Các quy tắc tương tự cũng áp dụng cho các liên kết được dùng bởi các tệp cấu hình đi kèm. Các liên kết chưa được theo dõi hoặc trỏ ra ngoài phạm vi, đích bị bỏ qua, mã được import từ bên ngoài kho lưu trữ và mã nguồn bên trong Git submodule không có liên kết đã xác minh riêng sẽ bị từ chối tiếp nhận.

Lỗi kiểm kê đầu vào sẽ dừng quá trình chuẩn bị; nó không âm thầm thu hẹp tập hợp các tệp được kiểm tra. Các tệp runtime bị bỏ qua thông thường, chẳng hạn như các secret cục bộ trên máy được cấu hình đọc tường minh, vẫn là đầu vào runtime có các byte không bị xác minh với commit phát hành. Ngoại lệ này không làm cho mã import bị bỏ qua hoặc đích bị bỏ qua của một symlink đang dùng trở nên hợp lệ để tiếp nhận. Một biên nhận nguồn (source receipt) không chứng thực mọi tệp hoặc dịch vụ bên ngoài mà mã cấu hình tin cậy có thể đọc.

1. Build bản phát hành của dự án cho mục tiêu thực thi cục bộ. Mỗi ứng dụng cần một điểm đầu vào đã đóng gói và một đồ thị phụ thuộc sản xuất hoàn chỉnh. Các ứng dụng bootstrap phải tự phân giải bộ điều hợp Titan và Omnitron tương thích của riêng mình. Theo mặc định, bootstrap được đóng gói là `dist/bootstrap.js`. Thiết lập `releaseEntry` của ứng dụng để chọn một tệp JavaScript đã biên dịch khác bên trong gói của nó.
2. Chạy `omnitron --json stack prepare-release <project> <stack> <release>`. Quá trình chuẩn bị sẽ xác minh các kho lưu trữ và đưa chúng vào vùng chờ (stage) trong một thư mục riêng tư. Thao tác này có thể chạy trong khi stack đang phục vụ lưu lượng. Một lần chuẩn bị thành công có thể báo cáo `prepared: true`, `ok: false`, `state: "requires-stop"`. Các tệp đã sẵn sàng, nhưng các ứng dụng đang hoạt động vẫn dùng mã trước đó. Đối với một stack cục bộ được sở hữu độc lập, `declarations: "refresh-required"` có nghĩa là controller cần các khai báo (declarations) từ ứng viên cụ thể này trước khi có thể rà soát việc bảo toàn. Quản trị viên chạy `omnitron topology refresh <project> <stack> --release <release>` trong khi bản triển khai hiện tại vẫn đang phục vụ. Hãy kiểm tra mọi lỗi thu thập trên từng ứng dụng. Kiểm tra lại bước tiếp nhận và chạy `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run` để rà soát các tài nguyên thực tế trước khi lên lịch dừng. Một vị trí triển khai (placement) yêu cầu dừng vẫn sẽ báo cáo trạng thái đó.
3. Ghi lại lựa chọn hiện tại từ `omnitron --json stack status <project> <stack>` và thống nhất một khung thời gian bảo trì ứng dụng. Để giữ cho cơ sở dữ liệu và các container khác của stack tiếp tục chạy, hãy rà soát `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, sau đó thực thi cùng chế độ đó với `--review <digest>`. Thao tác này sẽ dừng các ứng dụng, tắt tính năng tự động khôi phục và bảo toàn quyền sở hữu hạ tầng cũng như bản phát hành đã chọn. Xác nhận mọi biên nhận dừng trước khi tiếp tục. Chỉ bỏ qua `--keep-infrastructure` khi kế hoạch đã rà soát có bao gồm việc gỡ bỏ container. Giữ sẵn bản phát hành trước đó hoặc working tree để phục hồi khi cần.
4. Chạy `omnitron stack start <project> <stack> --release <release>`. Xác minh tính sẵn sàng của ứng dụng và các kiểm tra sức khỏe đặc thù theo nguồn. Một lần khởi chạy thông thường tiếp theo, bao gồm cả quá trình khôi phục controller, sẽ chọn cùng manifest đó. Việc tải lại dự án (project reloads) vẫn bảo toàn mục nhập phát hành vật lý.

Controller lưu ID đã chọn và mã SHA-256 của manifest trong SQLite. Owner giữ cho các ứng dụng ở trạng thái bị cô lập (fenced) trong khi định nghĩa của chúng thay đổi. Nếu owner bị mất tín hiệu xác nhận (acknowledgement) trong quá trình chuyển đổi, hãy kiểm tra stack trước khi đưa ra lệnh khởi chạy tường minh để hoàn tất thao tác. Nội dung bản phát hành bị thay đổi hoặc bị thiếu sẽ chặn việc khởi chạy.

Trước khi kiểm thử khả năng khôi phục sau sự cố của controller, hãy kiểm tra xem `execution.recovery.status` có là `ready` cho thế hệ (generation) mới hay không. Việc dừng hoặc khởi chạy một ứng dụng sẽ làm mất hiệu lực chứng chỉ trước đó. Sự cố xảy ra trước khi có chứng chỉ tiếp theo sẽ khiến owner thường trú tiếp tục phục vụ các ứng dụng của nó và supervisor chờ được đối soát. Xem [Khôi phục sau sự cố backend](./backend-handoff.md#recovery-after-a-backend-crash).

Để khôi phục phiên bản (roll back), hãy xác nhận các ứng dụng bị ảnh hưởng đã dừng và chạy cùng lệnh khởi chạy đó với ID bản phát hành trước đó. Nếu nguồn ban đầu là working tree, hãy dùng `omnitron stack start <project> <stack> --working-tree`. Lựa chọn này ảnh hưởng đến các lần khởi động lại sau đó. Các lượt di trú cơ sở dữ liệu (database migrations), thao tác ghi từ bên ngoài và các sự kiện phát sinh trong thời gian ngừng hoạt động cần có kế hoạch tương thích và phục hồi riêng. Việc roll back mã nguồn không khôi phục các dữ liệu đó.

Việc ghim cục bộ yêu cầu một execution owner độc lập đã kết nối trên macOS hoặc Linux và mã băm của tệp thực thi Node được ghi nhận tại thời điểm build. Một phân bổ (allocation) thuộc sở hữu của một controller khác sẽ lấy bản phát hành từ controller đó. Một gateway cục bộ đang phục vụ thư mục tĩnh có thể thay đổi từ working tree không thể sử dụng lựa chọn phát hành này. Một ứng dụng phụ thuộc vào script hoặc symlink bên ngoài kho lưu trữ phải đóng gói phần phụ thuộc đó trước khi có thể được ghim.

### Thay đổi các ứng dụng của một stack cục bộ {#changing-a-local-stacks-applications}

Hãy sử dụng cùng quy trình chuẩn bị bản phát hành, dừng có xem xét và khởi động tường minh khi một stack cục bộ thêm hoặc gỡ bỏ ứng dụng. Một stack phát triển không ghim phiên bản (unpinned) cũng sử dụng cùng hợp đồng owner với cấu hình đã đăng ký của nó. Owner phải công bố `stoppedStackReconciliation@1`. Lệnh CLI `stack prepare-release` và bước chấp thuận bản phát hành (release admission) của Console sẽ hiển thị những bản đăng ký được giữ lại nào sẽ bị loại bỏ. Một owner cũ hơn sẽ báo cáo yêu cầu nâng cấp owner trước khi bản phát hành được chọn thay đổi.

1. Giữ lại cấu hình trước đó, bản phát hành và kế hoạch khôi phục dữ liệu. Chuẩn bị cấu hình và bản phát hành mới, bao gồm các gói lưu trữ producer hoàn chỉnh cho mọi ứng dụng được nhập. Chỉ riêng mã băm script của một shared worker không ghim được SDK mà nó nhập.
2. Xem xét và hoàn tất việc dừng **toàn bộ stack cũ**. Danh mục được giữ lại của nó bao gồm cả những ứng dụng đã bị gỡ khỏi cấu hình đích. Sử dụng `--keep-infrastructure` khi cơ sở dữ liệu và các container khác của nó cần được giữ lại.
3. Khởi động bản phát hành mới một cách tường minh. Owner sẽ xác minh chính xác các thế hệ đã dừng, hủy các trình theo dõi mã nguồn lỗi thời, cập nhật các định nghĩa được giữ lại và loại bỏ các bản đăng ký nằm ngoài đồ thị đích. Sau đó nó mới cho phép quá trình khởi động bình thường theo thứ tự phụ thuộc. Nhật ký, artifact và hạ tầng đều được bảo toàn.
4. Xác minh bản phát hành quan sát được và tình trạng hoạt động của từng ứng dụng. Sau khi controller bị gián đoạn, hãy kiểm tra trạng thái thực tế của owner và thử lại một cách tường minh lệnh khởi động đã chọn. Quá trình khôi phục nguội (cold recovery) đọc cùng lựa chọn trong SQLite. Quá trình khởi động hệ thống và tự động tiếp tục không bao giờ tự ý gỡ bỏ các ứng dụng được giữ lại.

Để khôi phục phiên bản cũ (rollback), hãy dừng stack hiện tại, khôi phục cấu hình trước đó và chọn tường minh bản phát hành trước đó của nó. Các bản đăng ký đã bị loại bỏ trước đây sẽ được tạo lại từ các artifact gốc đã niêm phong đó. Một kế hoạch đã cũ, tiến trình thoát chưa được xác nhận, thao tác chưa hoàn tất hoặc thao tác ghi bền vững thất bại sẽ chặn quá trình chuyển đổi; chúng không được coi là một lần gỡ bỏ thành công.

Khi đó, một stack phát triển riêng biệt có thể cung cấp HMR trong khi một stack dịch vụ dùng chung vẫn giữ nguyên đồ thị producer đã niêm phong của nó. Việc tách một stack hỗn hợp hiện có vẫn đòi hỏi một lần dừng có xem xét đối với tất cả các ứng dụng thuộc stack cũ đó. Cơ chế này không cung cấp tính năng dừng hoặc chọn nguồn bền vững công khai theo từng ứng dụng, và cũng không làm cho việc chuyển đổi toàn bộ stack trở nên an toàn nếu không xem xét các dịch vụ dùng chung mà nó ảnh hưởng.

### Chế độ phát triển và bản phát hành được chọn {#development-mode-and-a-selected-release}

Một stack cục bộ có thể chạy từ cây làm việc (working tree) đã đăng ký hoặc từ một bản phát hành được chọn. Một máy chủ cục bộ, một bản checkout dự án được dùng làm `cwd`, và `watch: true` không đồng nghĩa với việc mã đang chạy đến từ bản checkout đó. Hãy kiểm tra danh tính bản phát hành quan sát được và điểm vào (entry point) của từng ứng dụng. Một máy chủ web tĩnh đã đóng gói không chạy Vite hay cung cấp HMR; việc chỉnh sửa bản checkout không thể cập nhật máy chủ đó.

Lựa chọn bền vững hiện tại áp dụng cho **toàn bộ stack**. Lệnh `stack start --working-tree` thay đổi các lần khởi chạy sau cho tất cả ứng dụng của nó và yêu cầu một lần dừng có xem xét đối với stack đó. Lệnh `project reread` giữ nguyên bản phát hành đã chọn. Hiện tại không có công tắc bền vững theo từng ứng dụng giữa mã từ working-tree và mã bản phát hành. Đừng tự ý thay thế payload đã cài đặt hoặc định nghĩa lại một mục nhập owner để giả lập điều đó: làm vậy sẽ bỏ qua cơ chế lựa chọn và có thể bị mất khi khôi phục.

Một quá trình chuyển đổi đáng tin cậy theo từng ứng dụng đòi hỏi cùng một lựa chọn nguồn được lưu bền vững trong quá trình khởi động, đọc lại và chẩn đoán, cùng với một chuyển đổi owner giới hạn phạm vi cho các ứng dụng được chọn. Nó phải bảo toàn danh tính của các tiến trình khác, chịu được gián đoạn controller và giữ lại nguồn trước đó để rollback. Cho đến khi hợp đồng đó được triển khai và kiểm định, một stack chứa các dịch vụ khoa học hoặc sản xuất dùng chung không được phép chuyển sang chế độ phát triển chỉ để sửa lỗi giao diện frontend.

### Sử dụng một ứng dụng từ dự án khác {#use-an-application-from-another-project}

Một consumer có thể ghim một ứng dụng từ một bản phát hành producer được xây dựng độc lập. Bản phát hành producer phải tồn tại sẵn trong kho lưu trữ bản phát hành của controller. Lấy ID và giá trị `manifestSha256` chính xác của nó bằng lệnh `omnitron --json release show <release-id>`; Console hiển thị cùng mã băm (digest) đó trong mục **Releases → Built with → Manifest SHA-256**. Ghi lại cả hai giá trị vào cấu hình của consumer:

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

Xây dựng consumer thông qua lệnh `omnitron release build` thông thường. Lệnh này kiểm tra các cổng kiểm soát (gate) của producer, kích thước và mã băm của gói lưu trữ, điểm vào đã đóng băng, nguồn gói và mục tiêu thực thi. Một gói lưu trữ cũ không có các bản ghi đó sẽ không thể được nhập. Bí danh (alias) phía consumer chỉ thay đổi tên ứng dụng trong stack của nó; nó không xây dựng lại gói lưu trữ hay thay thế SDK của producer. Consumer mang theo chính xác các byte manifest của producer cùng gói lưu trữ của nó, vì vậy nó vẫn tự khép kín ngay cả khi bản phát hành producer độc lập bị xóa khỏi kho lưu trữ sau này. Các lần nhập lồng nhau bảo toàn mọi tham chiếu producer và kết quả gate độc lập của từng producer.

Trong mục **Releases → Artifacts**, mở rộng phần nguồn của một ứng dụng để xem kho mã nguồn và commit của producer, commit SDK, mục tiêu và chuỗi manifest. Đầu ra văn bản và JSON của CLI hiển thị cùng nguồn gốc theo từng ứng dụng đó. Các trường nguồn cấp cao nhất của consumer vẫn mô tả bản dựng của chính nó. Đây là các đầu vào bản dựng đã được ghi nhận; các quan sát khởi chạy hiện tại vẫn nằm trong **Deployment state**.

Các ứng dụng được nhập hiện sử dụng cài đặt bản phát hành **cục bộ** đã xác minh. Hãy chuẩn bị và chọn bản phát hành consumer như đã mô tả ở trên. Tệp thực thi Node, ABI và nền tảng của producer phải khớp với execution owner cục bộ, đồng thời adapter và các phụ thuộc của chính nó phải nằm bên trong gói lưu trữ. Thư mục làm việc mặc định của nó là gói đã cài đặt. Tham số `cwd` tường minh có thể trỏ tới dữ liệu khả biến bên ngoài, nhưng không được đưa mã runtime hay phụ thuộc từ một bản checkout phát triển quay trở lại. Một mục `releaseFrom` cũng không thể ghi đè `bootstrap`, `script`, `releaseEntry`, `releaseRoot` hoặc bật trình theo dõi (watcher).

Quá trình chuẩn bị sẽ xác minh mã nguồn mà không thực thi hàm bootstrap của producer. Các chi tiết về điều kiện tiên quyết và cấu trúc liên kết (topology) vẫn chưa xác định cho đến khi khai báo của nó sẵn sàng thông qua vòng đời ứng dụng bình thường; một bản nhập chưa được phân giải sẽ được báo cáo tường minh. Khi thay thế một bản phát hành đã chọn, các bước kiểm tra migration sẽ so sánh gói producer thực tế với các tệp migration hiện có của nó. Việc thiếu thông tin nguồn gốc trước đó hoặc các migration đã áp dụng bị thay đổi sẽ chặn bản cập nhật.

Việc triển khai từ xa đối với một ứng dụng được nhập sẽ bị từ chối trước khi thực hiện cấp phát tài nguyên hoặc thay đổi đăng ký. Thao tác này đòi hỏi các khai báo triển khai do producer thu thập và một remote owner tương thích; việc nhập cục bộ không cấp các năng lực đó. Các owner cục bộ cũ hơn có thể chạy gói đã xác minh trong khi không báo cáo biên nhận khởi chạy (launch receipt). Bản phát hành được chọn và các tệp đã kiểm tra vẫn là bằng chứng hữu ích, nhưng không cái nào trong số đó được coi là danh tính tiến trình hiện tại đã được xác nhận.

### Gắn kết artifact của bản phát hành trong một dịch vụ Docker cục bộ {#mount-a-release-artifact-in-a-local-docker-service}

Sử dụng `infrastructure.artifactVolumes` khi một dịch vụ như gateway cần các tệp được đóng gói trong artifact của ứng dụng. Ví dụ, một gateway có thể phục vụ thư mục `dist/public` của một ứng dụng được ghim có tên là `web`:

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

Khai báo `web` trong `apps`. Đặt `enabled: false` khi gateway phục vụ các tệp của nó và stack không cần khởi động tiến trình web nào. Trình xây dựng bản phát hành sẽ bao gồm artifact được tham chiếu, kiểm tra khai báo gắn kết (mount) và ghi nhận mọi chương trình migration đã khai báo. Việc xây dựng bản phát hành consumer đầu tiên không yêu cầu stack đang chạy hay cài đặt consumer có sẵn.

Trước khi khởi động stack, hãy chuẩn bị và chọn bản phát hành consumer. Omnitron xác minh payload đã cài đặt và gắn kết thư mục của nó ở chế độ chỉ đọc tại `target`. Chẩn đoán stack trong CLI và Console sẽ nêu tên ứng dụng, dịch vụ và đích vẫn đang chờ được chọn. Cấu trúc liên kết (topology) có thể hiển thị dịch vụ đã khai báo trước khi artifact của nó được cài đặt.

### Đọc nguồn gốc của ứng dụng đang thực thi {#read-the-executing-applications-origin}

Một ứng dụng đã đóng gói có thể sử dụng điểm vào công khai `@omnitron-dev/omnitron/runtime` để gắn đầu ra bền vững của nó với các byte đã được chấp thuận cho lần khởi chạy đó. Quá trình bootstrap thông thường của Omnitron cung cấp `RUNTIME_CONTEXT` thông qua cơ chế tiêm phụ thuộc (dependency injection) của Titan trước khi các eager provider khởi tạo. Điều này không thêm phụ thuộc vào Omnitron cho bản thân Titan.

`InstalledRuntimeContext` có hai trạng thái tường minh:

| Trạng thái | Ý nghĩa | Hành vi của ứng dụng |
| --- | --- | --- |
| `verified` | Điểm vào đã biên dịch, payload đã cài đặt, liên kết SDK, tệp thực thi Node và các tùy chọn được phép khớp với biên nhận cài đặt nội bộ. | Ghi nhận danh tính producer và consumer cùng với đầu ra mới. |
| `unavailable` | Môi trường phát triển hoặc cài đặt cũ không có hợp đồng nguồn gốc tương thích. | Báo cáo nguồn gốc không xác định hoặc từ chối thao tác yêu cầu nguồn gốc đó. |

Metadata sai định dạng, payload bị thay đổi hoặc runtime không khớp sẽ ném ra `RuntimeOriginVerificationError`. Các lỗi này không bao giờ biến thành ngữ cảnh unavailable. Các tiến trình con bootstrap đã xác minh phải nạp các mô-đun đã biên dịch từ cùng bản cài đặt đã được kiểm tra đó. Quá trình phát triển trên working-tree vẫn giữ nguyên đường dẫn nạp thông thường.

Ngữ cảnh đã xác minh chứa `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` và `observedAt`. Các artifact được nhập vẫn giữ nguyên bản phát hành, manifest, gói lưu trữ, commit dự án và commit SDK của producer gốc. Consumer ghi nhận riêng biệt bản phát hành được chọn và bí danh ứng dụng. Quá trình chuẩn bị cục bộ và tạo biên nhận từ xa sử dụng cùng một ánh xạ nguồn gốc. Khi một owner tương thích xác minh liên kết consumer, CLI và Console sẽ nhóm các ứng dụng của nó dưới bản phát hành được chọn đó và giữ lại từng producer gốc trong phần bằng chứng mở rộng. Do đó, các producer khác nhau trong cùng một bản phát hành consumer không bị nhầm là các bản triển khai xung đột. Bằng chứng consumer bị thiếu hoặc sai định dạng không bao giờ trở thành một lựa chọn đã xác nhận; các biên nhận khởi chạy cũ vẫn giữ nguyên ý nghĩa ban đầu của chúng.
Các bản nhập từ xa vẫn chịu các hạn chế triển khai đã mô tả ở trên.

`ownerAttestation` có giá trị tường minh là `null`: việc xác minh payload lúc khởi động không phải là biên nhận khởi chạy từ process-owner hay xác minh liên tục đối với bộ nhớ đang chạy. Một owner cũ hơn có thể thực thi ứng dụng trong khi danh tính khởi chạy của nó vẫn không được báo cáo. SDK ứng dụng không thể bổ sung các năng lực owner không được hỗ trợ.

Đối với một script đã biên dịch chạy độc lập, hãy gọi `verifyInstalledRuntime(new URL(import.meta.url))` trước khi bắt đầu công việc. Thao tác này xác minh chính xác điểm vào của script; biến môi trường, Git HEAD của một bản checkout mã nguồn và phiên bản gói không thể thay thế được. Các DTO trên trình duyệt có thể sử dụng `ArtifactIdentity`, `assertArtifactIdentity` và `parseArtifactIdentity` từ `@omnitron-dev/omnitron/runtime/identity` mà không cần nhập các API hệ thống tệp hay tiến trình. Việc phân tích cú pháp xác thực sáu trường danh tính; nó không chấp thuận artifact hay chứng minh rằng bên gọi đã cung cấp metadata trung thực.

Đối với một bộ thu thập dữ liệu, hãy commit một phiên thu nạp (ingestion session) cùng với ngữ cảnh này trước khi mở luồng dữ liệu bên ngoài, và bảo toàn danh tính phiên đó xuyên suốt quá trình xử lý ở các bước tiếp theo. Không gán nhãn lại các dòng dữ liệu lịch sử hoặc thông điệp của một producer khác bằng runtime của bộ tổng hợp hiện tại. Hãy thể hiện tường minh khi bằng chứng lịch sử bị khuyết.

### Đóng gói một bản phát hành dành riêng cho dự án {#package-a-project-specific-release}

Sử dụng điểm vào không giao diện (headless) `@omnitron-dev/omnitron/release-archive` khi một dự án bổ sung manifest đã ký hoặc các artifact native của riêng mình. Đưa các tệp đã được phê duyệt vào một thư mục chuẩn bị (staging) mới, sau đó tạo các mã băm trước khi thêm manifest của bạn.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` từ chối các liên kết tượng trưng (symlink). Trình ghi gói lưu trữ cũng hỗ trợ các liên kết tương đối nội bộ cho đồ thị phụ thuộc, sắp xếp các mục nhập, giữ nguyên bit thực thi và loại bỏ dấu thời gian của hệ thống tệp. Cơ chế tạo độc quyền (exclusive creation) bảo vệ bản phát hành hiện có khi hai trình xây dựng hoàn tất cùng một lúc.

## Build và kiểm tra {#build-and-inspect}

Đăng ký dự án và commit tệp `pnpm-lock.yaml` của dự án. Commit dự án được chọn sẽ quyết định cách controller lấy framework.

- **Package registry.** Khai báo `@omnitron-dev/omnitron` trong một workspace importer. Controller sẽ phân giải cấu hình registry của dự án, đối chiếu các tệp lưu trữ (archive) gốc với mã băm SHA-512 trong lockfile, xác minh commit nguồn chung của chúng và kiểm tra các tệp package đã cài đặt. Không cần phải có một bản checkout Omnitron nằm cạnh. Các tệp lưu trữ phải chứa đầy đủ `gitHead`; những package cũ hơn không có bằng chứng đó sẽ không thể xác lập commit framework của mình. Thông tin xác thực registry thuộc về cấu hình trình quản lý gói, không nằm trong release manifest.
- **Các tệp lưu trữ framework đã commit.** Một workspace có thể ghim các tarball framework cục bộ trong Git. Hãy cung cấp chính xác commit nguồn bằng `--omni-commit <sha>`. Trình build bản phát hành sẽ tự build độc lập commit đó từ nguồn đã chọn, so sánh nội dung package với các tệp lưu trữ, kiểm tra mã băm SHA-512 trong lockfile và xác minh các tệp package đã cài đặt. Không bắt buộc phải có nhà cung cấp lưu trữ Git hay tên nhánh cụ thể nào. Một manifest do dự án sử dụng tự viết không thể tự nó xác lập nguồn gốc của package.
- **Checkout được liên kết.** Để phát triển framework, hãy trỏ các liên kết workspace tới một bản checkout Omnitron duy nhất. Controller sẽ build các package được liên kết từ bản clone sạch của nó. Việc trộn lẫn các package framework dạng liên kết và từ registry sẽ làm quá trình build thất bại.

### Đọc kết quả build {#read-the-build-result}

Một manifest được giữ lại đồng nghĩa với việc đóng gói đã hoàn tất; điều đó không có nghĩa là bản phát hành đã vượt qua các bước kiểm tra. CLI và Console diễn giải cùng một tập kết quả gate và artifact đã được ghi nhận. `release build` chỉ thoát với mã **0** khi mọi bước kiểm tra được ghi nhận đều đạt và không có artifact nào thất bại, mã **1** khi có bước kiểm tra hoặc artifact thất bại, và mã **2** khi các bước kiểm tra bị thiếu hoặc chưa hoàn tất (bao gồm `--skip-gates`, hết thời gian chờ và các bước kiểm tra bị ngắt). Trạng thái thất bại được ưu tiên hơn các bước kiểm tra chưa hoàn tất. Các tín hiệu (signal) và ngoại lệ xảy ra sớm hơn trong quá trình build vẫn giữ nguyên mã thoát khác 0 thông thường.

Console đánh dấu một bản build không thành công là thất bại, hiển thị lý do cụ thể từ gate hoặc artifact, đồng thời giữ lại ID bản phát hành, manifest, nhật ký (log) và từng kết quả riêng lẻ để phục vụ chẩn đoán. Việc các bước kiểm tra build thành công không đồng nghĩa với việc cấp quyền triển khai: bước xét duyệt (admission) về đích đến, nguồn, runtime, vai trò và vòng đời vẫn sẽ chạy khi chọn bản phát hành.

### Chọn nguồn SDK {#choose-an-sdk-source}

Vị trí kho lưu trữ (repository) và mức độ tin cậy là hai vấn đề tách biệt. Omnitron sử dụng Git thay vì API của nhà cung cấp dịch vụ lưu trữ để kiểm tra lịch sử mã nguồn. GitHub, GitLab, máy chủ riêng, bản sao (mirror) và kho lưu trữ cục bộ đều tuân theo cùng một giao ước. Kho lưu trữ của package chính thức là giá trị mặc định do siêu dữ liệu (metadata) của nó cung cấp, không phải là yêu cầu bắt buộc của nền tảng.

Đặt các cấu hình mặc định của dự án bên cạnh các release gate hiện có trong tệp `package.json` của workspace:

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

`repository` chọn nguồn SDK thực tế. `ref` là tùy chọn: một giá trị đầy đủ dạng `refs/heads/...` yêu cầu commit chính xác phải thuộc về nhánh đó; một giá trị đầy đủ dạng `refs/tags/...` yêu cầu commit phải khớp với thẻ đó. Việc bỏ qua trường này không ngầm hiểu là `main`. Cấu hình được đọc từ commit dự án đã chọn. Thứ tự lựa chọn tuân theo một trình tự duy nhất: giá trị ghi đè khi build, `omnitron.framework` đã commit, rồi mới đến siêu dữ liệu kho lưu trữ của package framework đã khóa. Các package cũ không có siêu dữ liệu kho lưu trữ sẽ sử dụng kho lưu trữ được khai báo của package trình build. Quá trình phát triển dạng liên kết sẽ dùng bản checkout được liên kết trừ khi có nguồn được chỉ định tường minh. Cấu hình tường minh không hợp lệ sẽ báo lỗi thay vì âm thầm chọn một nguồn khác.

Một thiết lập ghi đè có chủ đích cho từng lần build sẽ thay thế lựa chọn đó:

Thông qua Console hoặc RPC, việc chọn một kho lưu trữ SDK khác hoặc cung cấp bất kỳ giá trị ghi đè biến môi trường không rỗng nào đều yêu cầu một phiên quản trị viên hiện hành và một bản ghi ý định kiểm toán bền vững (durable audit intent) trước khi quá trình build bắt đầu. Các script mã nguồn và thiết lập môi trường cho Git, trình quản lý gói hoặc trình thông dịch có thể thực thi mã dưới quyền người dùng hệ điều hành của controller. Bản ghi kiểm toán chỉ lưu tên các biến môi trường, tuyệt đối không lưu giá trị của chúng. Một đối tượng môi trường rỗng không được coi là ghi đè. Người vận hành vẫn có thể build các dự án đã đăng ký bằng các thiết lập nguồn đã commit và môi trường controller hiện có. CLI cục bộ hoạt động với quyền truy cập hiện tại của người dùng hệ điều hành thực thi lệnh; việc kiểm tra hợp lệ môi trường vẫn được áp dụng.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Các tích hợp và biểu mẫu trên trình duyệt có thể kiểm tra hợp lệ cùng một yêu cầu đó bằng hàm thuần `parseFrameworkSource` từ `@omnitron-dev/omnitron/release-source`. Hàm này trả về giao ước `FrameworkSource` và từ chối các trường không xác định, các ref mơ hồ và thông tin xác thực; nó không tải mã nguồn hay cấp quyền build.

Hộp thoại build trên Console hiển thị các tùy chọn tương tự trong mục **SDK source**. Các bản build thông thường không cần thêm trường nào. CLI và Console báo cáo kho lưu trữ, ref và commit chính xác đã chọn trong tiến trình build. Các thiết lập ghi đè được ghi nhận cùng với yêu cầu build, và manifest kết quả sẽ giữ lại kho lưu trữ đã phân giải, commit chính xác cùng mọi ref bắt buộc. Console vô hiệu hóa tính năng ghi đè khi không có quyền quản trị viên hiện hành hoặc khi một controller cũ hơn không báo cáo hỗ trợ tính năng này; các controller đó vẫn giữ hành vi chọn nguồn trước đây.
Thông tin xác thực phải được giữ trong SSH agent hoặc credential helper của Git; các URL chứa mật khẩu hoặc HTTP token sẽ bị từ chối trước khi ghi nhật ký yêu cầu.

Quá trình tải xuống từ registry sử dụng cấu hình, cơ chế xác thực và HTTP client của chính pnpm. Workspace sạch được chọn cung cấp `pnpm-workspace.yaml` và `.npmrc`; cấu hình người dùng cung cấp thông tin xác thực, bao gồm cả các lệnh `tokenHelper` chỉ dành cho người dùng. Các registry theo scope, tùy chọn TLS và proxy tuân theo cùng thứ tự ưu tiên như bước cài đặt đóng băng (frozen install). Việc xác minh tải xuống không bao giờ thực thi các hook vòng đời package hoặc `.pnpmfile`. Các byte nén gốc phải khớp với mã SHA-512 đã commit trước khi nội dung của chúng có thể xác lập danh tính package.

Chạy controller trong một môi trường thông thường, không có các biến chuyển hướng kho lưu trữ/đối tượng Git như `GIT_DIR` hoặc `GIT_OBJECT_DIRECTORY`. Quá trình xác minh nguồn sẽ từ chối các ghi đè này vì chúng có thể làm thay đổi kho lưu trữ được kiểm tra. Trình thực thi bản phát hành kế thừa các khóa môi trường xung quanh. Một yêu cầu registry nội bộ đòi hỏi phải xóa một khóa sẽ bị từ chối trước khi khởi chạy worker; một môi trường bị cắt xén một phần không được coi là môi trường tiến trình cô lập. Các credential helper của Git và cấu hình SSH vẫn khả dụng.

### Build từ nguồn cục bộ {#build-from-local-sources}

Bản checkout Git cục bộ của dự án đã đăng ký sẽ cung cấp commit đã chọn của nó; không cần dịch vụ lưu trữ dự án phải truy cập được để clone các đầu vào cục bộ đó. Hãy chỉ định tường minh một kho lưu trữ SDK cục bộ khi commit của nó chỉ có trên máy build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Trình build vẫn tạo các bản clone sạch, thực hiện cài đặt đóng băng và các gate đã khai báo, đồng thời xác minh nội dung các tệp lưu trữ. Cần có các dependency đã chuẩn bị sẵn hoặc một registry có thể truy cập được; việc chọn Git cục bộ không tự làm cho các package bị thiếu trở nên sẵn có. Đối với một bản build ngoại tuyến hoàn toàn, hãy chuẩn bị trước các dependency đó cùng mọi fixture cho gate.

Việc xuất bản mã nguồn (source publication) là một quan sát riêng biệt tại thời điểm build. Một kho lưu trữ cục bộ có thể là đầu vào build hợp lệ mà không cần phải được đẩy lên kho từ xa. Lỗi mạng hoặc không thể kiểm tra lịch sử tổ tiên (ancestry) được ghi nhận là **chưa được xác minh (unverified)**, chứ không phải bằng chứng cho thấy một commit chưa được xuất bản. Chỉ riêng các nhánh theo dõi từ xa được lưu đệm (cached remote-tracking branches) không đủ để xác lập việc đã xuất bản. Chính sách `release.requireOnRemote` của stack sẽ quyết định xem việc xác nhận đã xuất bản lên kho từ xa có bắt buộc để triển khai hay không. Khi bỏ qua hoặc đặt là `false`, việc xuất bản không phải là điều kiện tiên quyết; tuy nhiên, bản phát hành vẫn phải đáp ứng mọi yêu cầu khác. Giá trị `true` được đặt tường minh vẫn luôn được thực thi, kể cả đối với các producer được nhập vào. Việc ghi đè nguồn không bỏ qua các gate, bước kiểm tra checksum hay chính sách đó. Những trạng thái này không bao giờ biểu thị nơi một ứng dụng đang chạy. Việc sử dụng ngoại tuyến cũng đòi hỏi các nguồn đã chọn, các dependency và các gate đã khai báo phải sẵn có trong môi trường đó.

Trong Console, mục **Releases → Built with** và lệnh CLI `omnitron release show` xác định nguồn framework và số lượng package. Sử dụng `--json` trên CLI để kiểm tra các phiên bản npm và mã băm toàn vẹn (integrity digest) đã được ghi nhận. Trên một stack từ xa, một bản phát hành từ registry yêu cầu một execution owner đã được xác minh và mục tiêu Node tương thích. SDK ứng dụng của nó vẫn là đồ thị đóng gói chính xác do producer xác định; nó không bắt buộc phải dùng chung commit SDK với owner. Chỉ riêng việc nâng cấp backend có thể vẫn để lại một owner cũ hơn phụ trách các ứng dụng.

Bước xét duyệt bản phát hành thu thập bằng chứng native thông qua cùng thông tin xác thực SSH đã đăng ký, cơ chế xác minh máy chủ và điểm cuối Netron riêng tư như quá trình cài đặt. Nó không suy đoán tính tương thích từ phiên bản daemon công khai hay đòi hỏi một ứng dụng phải sử dụng SDK của controller. Đầu dò managed-owner từ xa hiện tại hỗ trợ các bản cài đặt Linux systemd; bản cài đặt cục bộ xác minh owner thường trú và tệp thực thi native trên chính máy chủ cục bộ. Việc thay đổi owner hoặc quyền cấp phép của controller sẽ làm mất hiệu lực của bằng chứng. Một owner không khả dụng, mục tiêu chưa hoàn chỉnh hoặc daemon bị gắn kết chặt (coupled daemon) sẽ dẫn đến từ chối trước bất kỳ quá trình di trú hay khởi động lại ứng dụng nào. Hãy khắc phục điều kiện đã nêu và lặp lại bước kiểm tra bản phát hành; việc thay đổi dấu build (build stamp) không tạo ra tính tương thích.

Ghim `--project-commit` để tái tạo lại một bản build. Đối với các nguồn được liên kết, `--omni-commit` chọn một bản sửa đổi (revision). Đối với các package từ registry, tùy chọn này kiểm tra chính xác commit đã được ghim sẵn bởi các tệp lưu trữ của chúng.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` bao gồm gói tài nguyên tĩnh cho môi trường gateway của stack đó. Quá trình triển khai vẫn giữ lại các thư mục build đang được gắn bởi các gateway đang chạy và đã dừng, bao gồm cả các gateway cũ hơn gắn trực tiếp một bản build. Một liên kết `current-<project>-<stack>` bị thiếu không chỉ sang một bản build khác: điểm gắn gốc vẫn được bảo vệ khỏi quá trình dọn dẹp theo chính sách lưu giữ. Các tab trình duyệt đang mở vẫn duy trì quyền truy cập vào các tài nguyên được băm theo nội dung (content-hashed asset) của chúng khi một bản build mới hơn được xuất bản.

`--keep-source` giữ lại các bản clone build sau khi thành công. `--skip-gates` ghi nhận các gate là chưa chạy; tùy chọn này không tạo ra một bản phát hành đã xác minh phù hợp cho một stack yêu cầu các gate đó.

Để chạy các bước kiểm tra hiện có của workspace dưới dạng release gate, hãy khai báo tên script của chúng trong tệp `package.json` của workspace. Ví dụ, đặt `"omnitron": {"release": {"gates": ["typecheck", "test"]}}` khi cả hai script đều tồn tại. Mỗi script sẽ chạy tuần tự thông qua `pnpm run`. Một script thất bại hoặc bị ngắt sẽ khiến mọi gate đứng sau được đánh dấu là `not-run`. Chỉ sử dụng một định nghĩa gate cho mỗi workspace. Một dự án cung cấp cả danh sách này lẫn `scripts/gates.mjs` sẽ không vượt qua bước kiểm tra hợp lệ.

Hãy đọc kết quả gate và danh sách artifact trước khi triển khai. Manifest mô tả những gì đã được build; nhật ký kiểm toán (audit trail) của daemon mô tả bản phát hành nào mà một stack đã tiếp nhận.

## Phân biệt giữa bản dựng hiện có và tiến trình đang chạy {#understand-what-is-built-and-what-is-running}

Một dự án sở hữu nhiều stack. Một bản phát hành (release) là bản dựng được lưu trữ có thể triển khai lên nhiều stack; việc dựng hoặc tải về bản phát hành đó không khởi chạy bất kỳ ứng dụng nào. Hãy tách biệt các thông tin quan sát sau:

| Bằng chứng | Thông tin xác lập |
| --- | --- |
| Manifest bản phát hành | Các commit mã nguồn, cổng kiểm tra dựng và artifact đã đóng gói |
| Kiểm kê stack hiện tại | Trạng thái tiến trình quan sát được, số lượng ứng dụng và khả năng kết nối tới node |
| Lần triển khai được ghi nhận gần nhất | Bản ghi kiểm toán `stack.start` mới nhất cho stack đó |
| Chứng thực (Attestation) | Kết quả đo của các probe, trên stack nào và vào thời điểm nào |
| Ảnh chụp phát hành Git | Kết quả phát hành mã nguồn được ghi nhận tại thời điểm dựng; các bản dựng mới sẽ truy vấn origin đã khai báo |

Trong Console, chọn dự án và mở **Releases**. Mục **Trạng thái triển khai (Deployment state)** liệt kê các stack của dự án, vị trí triển khai, số lượng ứng dụng đang chạy/đã cấu hình và lần triển khai được ghi nhận gần nhất. Chế độ xem tương tự cũng xuất hiện trong trang chi tiết bản phát hành và chi tiết stack. Các liên kết stack và bản phát hành kết nối những chế độ xem này với nhau. Danh sách artifact thống kê dung lượng lưu trữ trên controller trong phạm vi bộ lọc dự án đã chọn, không phải số lượng bản triển khai đang hoạt động. Nhãn **Tải máy chủ cao (High host load)** ghi nhận mức tải trung bình trong 5 phút của máy chủ dựng vượt quá số lõi CPU khi các bước kiểm tra kết thúc; kết quả cổng kiểm tra vẫn được tách riêng.

Ví dụ, `dev: stopped, Apps 0/6` và `test: running, Apps 6/6` mô tả hai stack đã cấu hình nhưng chỉ có stack từ xa đang chạy. Một bản phát hành lịch sử hiển thị cạnh `test` không chứng minh rằng các tiến trình đó vẫn đang dùng bản dựng ấy sau các lần cập nhật về sau. Các owner đã cập nhật sẽ báo cáo biên nhận khởi chạy đã xác minh: ID bản phát hành, mã SHA-256 của manifest gốc, mã SHA-256 của artifact, ID khởi chạy và thời điểm xác minh được đính kèm theo mỗi quan sát tiến trình. Console chỉ hiển thị **Đã xác minh bản phát hành khởi chạy (Launch release verified)** khi mọi ứng dụng đang chạy quan sát được đều có bằng chứng khởi chạy đầy đủ và nhất quán. Các peer bị thiếu, owner cũ, manifest xung đột và các bản phát hành bị trộn lẫn vẫn được hiển thị rõ ràng. Biên nhận chỉ xác định artifact được chấp nhận tại thời điểm khởi chạy; nó không kiểm tra liên tục mã nguồn đã được nạp vào bộ nhớ. Tuyệt đối không suy đoán danh tính khởi chạy từ bản ghi kiểm toán gần nhất, tên thư mục hay dấu vết bộ nhớ đệm dựng. Một node không thể kết nối hoặc một yêu cầu kiểm kê thất bại vẫn giữ trạng thái chưa rõ, không phải đã dừng hay trống. Biên nhận khởi chạy tin cậy vào node, process owner của nó và hệ thống tệp cục bộ; chúng không phải là chứng thực từ xa có chữ ký để chống lại máy chủ bị xâm nhập hoặc một tiến trình khác có cùng quyền người dùng hệ điều hành.

Owner cũng báo cáo `generation` hiện tại của ứng dụng, độc lập với `launchId` trong biên nhận. Trình đọc dùng chung yêu cầu hai giá trị này phải khớp khi owner cung cấp generation. Cơ chế này bao phủ các thread worker, process pool và các ứng dụng chỉ có worker không có một PID chính duy nhất; `pid: null` không có nghĩa là ứng dụng dạng đó đã dừng. Việc thay thế tiến trình con sẽ làm mất hiệu lực biên nhận hiện tại. Đối với các ứng dụng đã cài đặt, cơ chế thay thế tự động sẽ lặp lại quá trình xác minh tệp thực thi gốc và môi trường trình nạp trước khi khởi tạo tiến trình mới. Khi thành phần tiến trình đã ổn định, owner kiểm tra lại bản phát hành đã cài đặt và chỉ xác nhận đúng các tiến trình con của supervisor và pool worker đang hoạt động được quan sát xuyên suốt lần kiểm tra đó. Tệp bị thay đổi, không qua được bước chấp nhận, thiếu worker hoặc dừng đồng thời sẽ giữ nguyên lý do ở trạng thái **chưa được báo cáo (unreported)** một cách tường minh. Nhờ vậy, việc tái chế worker thông thường có thể khôi phục lại biên nhận đã xác minh mà không cần khởi động lại toàn bộ ứng dụng. Thao tác thay đổi kích thước mới hoàn tất một phần vẫn có thể xác nhận các thành viên thực tế; trạng thái sẵn sàng và số lượng worker được yêu cầu vẫn là các quan sát tách biệt.

Một generation cũ hoặc sai định dạng không thể được cứu vãn bằng một PID dương. Các owner cũ hơn không có generation vẫn giữ cách đọc dựa trên PID; các ứng dụng không có PID chính vẫn ở trạng thái **chưa được báo cáo (unreported)** cho đến khi một owner được cập nhật có thể quan sát quá trình khởi chạy của chúng. Chỉ riêng việc cập nhật backend không thể tự tạo ra bằng chứng còn thiếu này. Đối với các stack phân tán, mỗi bản sao vật lý mang generation và biên nhận riêng; một hàng tổng hợp không bao giờ thay thế cho một bản sao không khả dụng.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Lệnh chỉ đọc này sử dụng cùng mô hình với Console. Mã thoát `0` nghĩa là các quan sát hiện có đủ để kết luận báo cáo; `2` nghĩa là bằng chứng chưa đầy đủ, bao gồm bản phát hành hiện tại chưa được báo cáo hoặc lịch sử/kiểm kê không khả dụng; `1` nghĩa là lệnh thất bại. Đầu ra JSON tách biệt `inventory`, `history` và `runningRelease` theo từng stack. Định dạng JSON cũ hơn của `list` và `show` vẫn giữ `deployedOn` để tương thích và định danh ý nghĩa của nó bằng `deploymentEvidence: "audit-history"`.

Khi thiếu bằng chứng khởi chạy hoặc một bản cài đặt có thể đã thay đổi, hãy dùng **Kiểm tra tệp đã cài đặt (Inspect installed files)** trên hàng Trạng thái triển khai của stack, hoặc cờ `--inspect-installed` trong CLI. Đây là thao tác chỉ đọc tường minh dành cho người có quyền xem; nó không bao giờ chạy trong lúc thăm dò trạng thái và không bao giờ khởi động lại ứng dụng. Node gắn kết lần đọc của mình với các quan sát mới từ owner về tiến trình, thời gian bắt đầu và điểm vào, sau đó tính mã băm các tệp lưu trữ còn giữ lại và tệp bootstrap hiện tại. Controller đối chiếu mã SHA-256 **và số byte** của tệp lưu trữ với mọi manifest phù hợp của dự án.

Kết quả sẽ tách riêng bản phát hành nền được giữ lại khỏi các sửa đổi đã cài đặt. Tệp bootstrap bị thay đổi hoặc bản dựng framework báo cáo khác đi sẽ có trạng thái **đã sửa đổi (modified)**. Các artifact được tái sử dụng có thể khớp với nhiều bản phát hành: tất cả ứng viên đều hiển thị dưới dạng không rõ ràng. Việc bootstrap khớp chỉ là bước kiểm tra cài đặt một phần; các tệp khác và bộ nhớ đã nạp chưa được chứng minh. Các quan sát trên đĩa không bao giờ tạo ra biên nhận khởi chạy. Các tệp lưu trữ bị thiếu, backend node không được hỗ trợ, dấu bản dựng không khả dụng, lỗi catalog và các thay đổi xảy ra trong lúc kiểm tra đều được báo cáo rõ ràng, thay vì tạo ra kết quả khớp giả. JSON bổ sung một tập hợp `installed` riêng biệt mà không làm thay đổi `runningRelease`; các sửa đổi, sự không rõ ràng hoặc quá trình kiểm tra chưa hoàn tất cũng trả về mã thoát `2`.

Quá trình kiểm tra bị giới hạn: một lần quét cho mỗi node, tối đa 32 handle ứng dụng, 8 tệp lưu trữ cho mỗi bản cài đặt, 512 MiB cho mỗi tệp lưu trữ và 2 GiB dữ liệu lưu trữ đầu vào cho mỗi node. Các tiến trình con xử lý tệp lưu trữ có thời hạn 10 giây và đầu ra giới hạn; tác vụ đĩa của node có thời hạn 45 giây. Một stack kiểm tra tối đa 16 node với 4 yêu cầu đồng thời và báo cáo mọi node bị loại trừ do hết ngân sách thời gian. Các bản cài đặt lớn hơn hoặc thiếu nguồn đòi hỏi một cuộc điều tra tính toàn vẹn riêng biệt. Không chấp nhận bất kỳ đường dẫn tệp, biến môi trường hay nội dung lưu trữ nào từ phía người xem.

Nhãn trung tính **Lịch sử: test (History: test)** biểu thị một lần triển khai đã được ghi nhận. **Git: đã ghi nhận phát hành (Git: publication recorded)** nghĩa là manifest đã ghi nhận kết quả phát hành mã nguồn hợp lệ. **Git: nguồn chưa phát hành (Git: unpublished source)** nghĩa là nó đã ghi nhận kết quả âm tính, bao gồm cả nguồn chỉ định rõ là cục bộ. **Git: chưa xác minh (Git: unverified)** nghĩa là trình dựng không thể xác lập trạng thái phát hành. Các nhãn này mô tả bằng chứng về mã nguồn, không phải việc thực thi trên localhost, trạng thái tải lên kho lưu trữ artifact hay khả năng khả dụng hiện tại của máy chủ Git.

Các bản dựng mới truy vấn trực tiếp các nhánh và thẻ hiện tại của origin đã khai báo. Chỉ riêng các ref từ xa được lưu đệm không thể xác lập trạng thái phát hành. Các manifest cũ hơn vẫn giữ quan sát theo dõi từ xa yếu hơn do trình dựng trước đây tạo ra; việc nâng cấp Console không làm tăng độ tin cậy hay ghi đè các biên nhận đó. Hãy dựng lại để thu được quan sát mới. Chính sách stack `requireOnRemote` hiện có vẫn tiếp tục đánh giá kết quả đã ghi nhận để việc nâng cấp không âm thầm làm mất hiệu lực các bản phát hành đã ghim hoặc thao tác khôi phục.

Các cấu hình được nhập vào vẫn giữ nguyên không gian tên thời gian chạy (runtime namespace) của chúng. Trạng thái triển khai liên kết không gian tên đó với cặp dự án/stack chuẩn tắc và chọn bản ghi mới nhất. Các bản ghi xung đột hoặc dấu thời gian không hợp lệ vẫn giữ trạng thái chưa chắc chắn một cách tường minh; không cần đăng ký thêm dự án nào.

Điểm vào tương thích trình duyệt `@omnitron-dev/omnitron/release-reading` xuất ra `readReleaseDeploymentState`, `stackDeploymentHistory` và `readSourcePublication` cho các client khác. Nó kết hợp các API stack và kiểm toán hiện có mà không cấp phát, khởi động, dừng hay triển khai bất kỳ thứ gì.

## Định danh phụ thuộc {#dependency-identity}

Để phát triển SDK cục bộ, chạy `omnitron sdk init` nhằm cài đặt hoặc nâng cấp hook pnpm được quản lý. Các ghi đè tương đối dạng `file:` và `link:` phân giải từ workspace tiêu thụ trong hồ sơ phát triển, bao gồm cả các phụ thuộc bắc cầu. Sử dụng `omnitron sdk registry` cho các gói đã phát hành hoặc `omnitron sdk vendored` cho các tệp lưu trữ đã commit.

Gói cục bộ (local bundle) mang theo các gói workspace và các ghi đè tệp lưu trữ `file:` cục bộ. Nó truy vấn pnpm để lấy các ghi đè có hiệu lực, xác thực tên gói của từng tệp lưu trữ, và ghi nhận phiên bản cùng mã SHA-256 của nó vào `BUNDLE.json`. Đích triển khai sẽ cài đặt đúng những byte đó. Một tệp lưu trữ bị thiếu hoặc nằm ngoài workspace nguồn sẽ làm bản dựng thất bại thay vì âm thầm chọn gói đã phát hành. Bản sao được xác minh lại một lần nữa trước khi hoàn tất gói; việc thay đổi tệp lưu trữ trong lúc đóng gói sẽ làm bản dựng thất bại. Nội dung tệp lưu trữ, cấu hình phân giải và các lockfile cũng tham gia vào bộ nhớ đệm dựng ứng dụng, bao gồm cả các lần thay thế cùng phiên bản.

Các phụ thuộc trực tiếp và phụ thuộc tùy chọn sử dụng cùng ghi đè như các thành phần tiêu thụ bắc cầu. Các ghi đè phiên bản từ registry cũng được giữ lại. Các tệp nhị phân đặc thù theo nền tảng được cài đặt trực tiếp trên đích; cây thư mục `node_modules` của macOS không bao giờ bị sao chép sang Linux. Sau khi phát hành một phụ thuộc lên npm, hãy cập nhật phiên bản và lockfile của nó, gỡ bỏ ghi đè tệp lưu trữ cục bộ, và xác minh quá trình cài đặt sạch trước khi triển khai.

### Xác minh một phụ thuộc từ registry {#promoting-a-dependency-from-npm}

Đối với một đợt phát hành phối hợp của Xec hoặc Kysera, hãy đối chiếu từng phiên bản chính xác với mã SHA-512 mà bên phát hành đã lưu. Một lần tải lên đã được chấp nhận, một thẻ phân phối và một tarball có thể tải xuống có thể hiển thị ở những thời điểm khác nhau. Hãy tải về theo tên gói và phiên bản chính xác từ một bộ nhớ đệm sạch để kiểm tra cùng chỉ mục như khi cài đặt thực tế. Nếu lần đọc này trả về `ETARGET` sau khi npm đã chấp nhận bản tải lên, hãy giữ lại biên nhận gốc và thử đọc lại khi chỉ mục của registry cập nhật.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Đối chiếu mã SHA-512 của các byte đã tải về với cả giá trị toàn vẹn trên registry lẫn biên nhận chuẩn bị. Khi toàn bộ lô đều khớp, hãy cập nhật đồng thời các manifest và lockfile. Giữ mọi ngoại lệ về tuổi phát hành tối thiểu (minimum-release-age) giới hạn trong phạm vi một phiên bản gói chính xác đã được xác minh. Chạy hai bản dựng từ hai bản checkout sạch tách biệt với cùng tệp thực thi Node, phiên bản pnpm và đích. Đối chiếu runtime, các tệp lưu trữ ứng dụng và tài nguyên tĩnh, sau đó kiểm thử khả năng chấp nhận của các tệp lưu trữ thu được trên runtime đích. Các bản phát hành đang hoạt động đã đăng ký vẫn tiếp tục tham chiếu tới digest ban đầu của chúng.

### Theo dõi quá trình truyền tải từ xa {#following-a-remote-transfer}

Mở **Deployments** trong workspace dự án hoặc chạy `omnitron --json stack progress <project> [stack]`. Mỗi lần khởi động stack từ xa sẽ gán một ID thao tác cho quá trình cấp phát và phân phối trên các node của nó. Mở rộng **Chi tiết truyền tải (Transfer details)** để sao chép ID đó, dấu thời gian hoặc bản phát hành đã chọn. Hai stack dùng chung một máy chủ và tên ứng dụng vẫn có các quan sát tách biệt. Báo cáo mới nhất cho từng stack, node và ứng dụng được lưu trong bộ nhớ của controller. Một controller phiên bản cũ hơn có thể cung cấp các báo cáo không có danh tính workspace. Console giữ các báo cáo đó đằng sau một tùy chọn điều khiển tường minh. Sử dụng **Audit** để xem các lần khởi động đã ghi nhận và **Releases** để xem bằng chứng về artifact nào mà tiến trình đã nạp.

## Xác thực các bản checkout mã nguồn liên kết {#validate-linked-source-checkouts}

Các ứng dụng phát triển có thể dùng chung một bản checkout Omnitron nằm kế cận. Trình dựng bản phát hành tái tạo lại bố cục tương đối đó bằng các bản clone sạch từ những commit đã ghim. Công cụ ứng dụng có thể sử dụng cùng quy trình xác thực này thông qua điểm vào chỉ dành cho Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Bộ lập kế hoạch từ chối việc có nhiều gốc mã nguồn bên ngoài, các đích không thuộc workspace và các bố cục thoát ra ngoài thư mục dựng cô lập. Công cụ cũng phải kiểm tra để đảm bảo các liên kết đã cài đặt và manifest của gói có tồn tại. Các phụ thuộc đã phát hành không cần bố cục checkout kế cận. Không thay thế bước xác thực này bằng một số lượng liên kết cho phép cố định: việc thêm một mô-đun framework không làm thay đổi tính tái tạo được của bố cục.

## Xác minh hệ thống đã triển khai {#verify-the-deployed-system}

Bản chứng thực (attestation) ghi lại những gì các probe đã đo được về một bản phát hành trên một stack được đặt tên. Chỉ riêng việc build thành công không chứng minh được rằng ứng dụng đã triển khai hoạt động.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` chuẩn bị các probe của chính bản phát hành đó trên node của stack và chạy chúng dưới hợp đồng thuê triển khai (deployment lease) của stack. Dự án tự cung cấp phần triển khai probe của mình. Daemon sẽ ghi lại kết quả và nguồn gốc của mã nguồn probe.

Thay vào đó, để gửi một kết quả đã thu thập sẵn:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Chỉ sử dụng một chế độ đầu vào: `--on-node` hoặc `--from`. Daemon kiểm tra tính mới của bản chứng thực dựa trên lịch sử triển khai. Một lỗi probe đã được ghi nhận vẫn giữ nguyên là lỗi; việc lưu trữ kết quả không biến nó thành một cổng đạt chuẩn (passing gate).

## Di chuyển bản phát hành giữa các máy {#move-a-release-between-machines}

Cấu hình `releaseStore` trong cấu hình daemon và lưu thông tin xác thực của nó trong vault. Các lệnh truyền tải sử dụng kho lưu trữ artifact:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Thao tác pull kiểm tra bản phát hành nhận được trước khi đưa nó vào trạng thái khả dụng cục bộ. `--root <dir>` thay đổi thư mục gốc phát hành cục bộ. `push --repair` ghi đè lại các đối tượng khi kho lưu trữ được phát hiện bị hỏng; đây là một thao tác sửa chữa tường minh.

### S3 riêng tư trên node build {#private-s3-on-a-build-node}

Một S3 bucket có thể phục vụ các builder trên các máy khác nhau. Hãy sử dụng endpoint HTTPS của nó khi các builder có thể kết nối trực tiếp. Đối với dịch vụ MinIO được gắn vào địa chỉ loopback, hãy cấu hình builder trên máy chủ lưu trữ bằng endpoint cục bộ của nó. Trên các builder khác, hãy thêm một tuyến SSH tới cùng bucket đó trong cấu hình daemon. Omnitron sử dụng Xec để mở một socket chuyển tiếp riêng tư cho mỗi lần truyền tải. CLI, các tác vụ build và Console đều sử dụng cùng cấu hình này.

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

Tài khoản dịch vụ SSH chỉ cần quyền chuyển tiếp cục bộ tới địa chỉ loopback dạng số và cổng đã khai báo. Hãy giới hạn khóa của tài khoản đó chỉ tới đích này. Giữ phiên shell, chuyển tiếp agent, PTY và chuyển tiếp từ xa ở trạng thái tắt. Khóa riêng tư được mã hóa có thể chỉ định một mục trong vault tại `ssh.passphrase`. Trước khi bật tuyến này, hãy xác minh dấu vân tay máy chủ SSH thông qua quá trình đăng ký node hoặc một kênh tin cậy khác. Khóa S3 kiểm soát quyền truy cập một cách độc lập. Giới hạn quyền ghi (writer) vào các đối tượng của riêng dự án và chỉ cấp cho bên đọc (reader) quyền truy cập tối thiểu cần thiết để tải về các bản phát hành đã được xác minh.

Chạy `omnitron release preflight` hoặc mở **Releases → Build a release** để xem đích đến đã cấu hình. Thao tác kiểm tra này chỉ đọc cấu hình. Hãy xác nhận việc phân phối thực tế bằng cách xuất bản một bản phát hành đã kiểm tra, pull nó trên một máy chủ khác và so sánh mã băm SHA-256 của chỉ mục. Tuyến SSH bị đóng sẽ hủy bỏ quá trình truyền tải. Việc lặp lại thao tác sẽ kiểm tra chỉ mục S3. Các endpoint loopback trên các máy khác nhau sẽ trỏ đến các dịch vụ riêng biệt trừ khi tuyến này được cấu hình. Hãy nâng cấp tất cả client tham gia trước khi đưa vào cấu hình SSH tùy chọn hoặc ghi chỉ mục định dạng 2 vào một bucket dùng chung.

Đối với kho lưu trữ dùng chung, hãy cấp thông tin xác thực ghi độc lập cho tiền tố (prefix) của từng dự án và cấp thông tin xác thực chỉ đọc cho các bên tiêu thụ. Cấp cho bên ghi quyền PUT và GET có điều kiện trên các đối tượng thuộc dự án của họ. Giữ danh tính quản trị trên máy chủ lưu trữ. Xác thực quyền truy cập bằng một bản phát hành giả lập trước khi gán hồ sơ làm việc. Một bên đọc phải bị từ chối khi ghi, một builder phải bị từ chối khi ghi vào tiền tố của dự án khác, và một yêu cầu GET ẩn danh tới một chỉ mục đã biết phải thất bại. So sánh digest của chỉ mục thực tế và các byte lưu trữ sau khi pull trên từng máy chủ tham gia và sau một lần truyền tải bị gián đoạn.

Một tài khoản OpenSSH chỉ dùng để chuyển tiếp có thể sử dụng `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` và `MaxSessions 0`. Tắt chuyển tiếp Unix-socket và chuyển tiếp ngược, chuyển tiếp agent, X11 và cấp phát PTY cho tài khoản này. Cấp một khóa riêng cho từng node và đảm bảo tài khoản có quyền đọc các khóa công khai được ủy quyền. Xác nhận chính sách `sshd -T -C` đang có hiệu lực và thử nghiệm cả một đích được phép lẫn một đích bị từ chối. Lưu trữ thông tin xác thực SSH và thông tin xác thực S3 trong vault của từng node tương ứng.

Kiểm tra hỗ trợ bảo mật của máy chủ S3 cũng như khả năng tương thích với các thao tác ghi có điều kiện. Image MinIO Community đã lưu trữ từ tháng 9 năm 2025 chấp nhận các thao tác ghi unsigned-trailer giả mạo trong các điều kiện được ghi nhận trong khuyến cáo của nhà cung cấp. Một bucket cô lập và mạng riêng tư không thay thế cho việc xác minh chữ ký yêu cầu. [Khuyến cáo bảo mật MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Lưu giữ các artifact có thể khôi phục {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Khi không có `--yes`, lệnh prune sẽ báo cáo những gì nó dự định xóa. Việc dọn dẹp thực tế (applied pruning) bảo vệ các bản phát hành được nêu tên trong các bản ghi triển khai mới nhất. Nếu lịch sử đó không khả dụng hoặc một bản phát hành được ghi nhận không có danh tính, thao tác dọn dẹp thực tế thông thường sẽ từ chối thực hiện. Cơ chế bảo vệ này không chứng thực danh tính tiến trình hiện tại; hãy chủ động lưu giữ các artifact phục vụ khôi phục và điều tra các lần triển khai ngoài luồng (out-of-band) trước khi xóa.

Việc lưu giữ một artifact chỉ là một phần của quá trình khôi phục. Một ứng dụng trước đó vẫn phải tương thích với schema hiện tại. Xem [Mức độ sẵn sàng cho production](../deployment/production-readiness.md).

## Tích hợp công cụ dự án {#project-tool-integration}

Các probe đặc thù của ứng dụng và công cụ tài khoản thuộc về kho lưu trữ của ứng dụng. Omnitron cung cấp lớp truyền tải node, điều phối triển khai và địa chỉ container.

Môi trường container sử dụng `<PROJECT>_PG_CONTAINER`, `<PROJECT>_REDIS_CONTAINER` và `<PROJECT>_GATEWAY_CONTAINER`. Namespace được lấy từ tên dự án đã đăng ký, viết hoa toàn bộ và thay thế các dấu câu bằng dấu gạch dưới. Các giá trị sử dụng tiền tố container thực tế của stack. Do đó, một dự án có tên `sample` sẽ nhận được `SAMPLE_PG_CONTAINER`, ngay cả khi các container của nó sử dụng tiền tố tùy chỉnh.

Giao ước này cho phép một ứng dụng riêng tư tiếp tục đóng vai trò là môi trường kiểm thử tích hợp mà không làm danh tính của nó trở thành một phần của framework.

Các công cụ TypeScript phía vận hành có thể import `createDaemonClient`, `ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` và `StackInfrastructureManager` từ `@omnitron-dev/omnitron/operations`. Đây là một entry point dành cho server/CLI: không đưa nó vào các bundle trình duyệt và hãy để daemon lưu giữ thông tin xác thực truyền tải trong vault của nó. Các pipeline CLI và Console thông thường vẫn là giao diện để chạy và theo dõi các lần triển khai.

### Xác minh biên nhận triển khai {#deployment-target}

Một Pipeline có thể kết thúc thành công sau khi chuẩn bị xong một bản build. Để biết liệu nó có kích hoạt đúng ứng dụng dự kiến hay không, hãy kiểm tra riêng mục tiêu đã lưu và biên nhận thực thi. Các hàm trợ giúp trong `@omnitron-dev/omnitron/deployment-target` trả lời ba câu hỏi.

| Câu hỏi | Kiểm tra |
| --- | --- |
| Đây có phải là tuyến dự kiến không? | `registeredDeploymentTarget` đọc `OMNITRON_DEPLOYMENT_TARGET` từ một bước Xec vô điều kiện không có lần thử lại (retry) hoặc phần phụ thuộc nào. Mục tiêu ràng buộc dự án, stack, ID node, commit vận hành, bản sửa đổi (revision) và digest của artifact. Node phải khớp với bước đó. |
| Đây có phải là yêu cầu đã được rà soát không? | `matchesDeploymentRequest` so sánh ID lần chạy và Pipeline, bản sửa đổi định nghĩa dự kiến, mục tiêu và digest rà soát tùy chọn. Một lần chạy có tham số hóa không thể đạt điều kiện. |
| Nó có báo cáo đã kích hoạt không? | `deploymentConfirmed` yêu cầu kết quả thành công cho lần chạy và bước Xec đơn lẻ đó, mã thoát bằng 0 và một dòng JSON cuối cùng chỉ chứa `status: "confirmed"` cùng `deployment` tương ứng. |

Sử dụng `checkedDeploymentCatalog` cho hai kết quả đầu tiên của quá trình khám phá theo phạm vi (scoped discovery). Hàm này loại bỏ các hàng không liên quan từ các controller cũ hơn vốn bỏ qua phạm vi. Một tuyến đã lưu không cấp bất kỳ thẩm quyền nào. Để biết trạng thái tiến trình hiện tại, hãy xem [bản phát hành đang chạy](#understand-what-is-built-and-what-is-running).

## Tham chiếu lệnh {#command-reference}

| Lệnh | Mục đích |
| --- | --- |
| `omnitron release build <project>` | Build các commit dự án và runtime đã được ghim |
| `omnitron release list` | Liệt kê các artifact của controller và lịch sử triển khai đã ghi nhận |
| `omnitron release status <project>` | Quan sát vị trí đặt stack, trạng thái tiến trình và lịch sử triển khai riêng biệt |
| `omnitron release show <id>` | Kiểm tra các commit, cổng kiểm soát (gate) và artifact |
| `omnitron release attest <id>` | Ghi lại kết quả probe cho một stack |
| `omnitron release push <id>` | Tải lên kho lưu trữ artifact đã cấu hình |
| `omnitron release pull <id>` | Tải về và xác minh một bản phát hành đã lưu trữ |
| `omnitron release prune` | Xem trước hoặc áp dụng chính sách lưu giữ |

Sử dụng `--help` trên một lệnh để xem bộ tùy chọn đầy đủ của lệnh đó.

## Chuẩn bị mà không làm ảnh hưởng bản phát hành đang chạy {#prepare-without-damaging-the-running-release}

Quá trình cài đặt ứng dụng từ xa sử dụng một thư mục riêng biệt được định danh theo phiên bản gói và mã băm (digest) của artifact. Việc cài đặt lại một phiên bản gói sẽ không xóa thư mục đang chạy hiện tại. Lỗi truyền tải, xác thực kho lưu trữ hoặc kiểm tra đích đều giữ nguyên các tệp ứng dụng hiện có. Các bản phát hành đã kiểm định không bao giờ tự cài đặt gói khi vừa tới đích. Đường dẫn gói phát triển cũ tường minh có các bước kiểm tra cài đặt và engine riêng biệt; nó không phải là phương án dự phòng cho một bản phát hành đã kiểm định bị từ chối.

Biên nhận cài đặt ghi lại SDK ứng dụng và payload không thay đổi, danh tính bên tạo và bên tiêu thụ, đích thực thi chính xác và liên kết với chủ sở hữu vật lý. Việc tái sử dụng biên nhận của chủ sở hữu khác sẽ bị từ chối ngay cả khi các byte SDK của nó khớp nhau. Bước chuẩn bị không đánh giá module ứng dụng. Một mục đã cài đặt phải vượt qua kiểm tra biên nhận trước khi thực hiện nội soi khởi động hoặc chạy script; một biên nhận bị thiếu hoặc bị sửa đổi không thể âm thầm biến nó thành một ứng dụng phát triển.

Đối với mỗi nút, tất cả các artifact được chọn phải cài đặt và di trú thành công trước khi công bố các định nghĩa khởi động mới. Nếu một bước chuẩn bị thất bại, sẽ không có ứng viên nào trên nút đó được kích hoạt. Các bước di trú thành công trước đó có thể đã được ghi nhận: đây không phải là một giao dịch xuyên suốt các cơ sở dữ liệu ứng dụng. Hãy sử dụng các thay đổi lược đồ tương thích ngược và các bản sao lưu cơ sở dữ liệu đã được xác minh.

Việc công bố sẽ bảo toàn định nghĩa của các ứng dụng nằm ngoài đợt triển khai được chọn, cập nhật các đường dẫn phát hành của hợp đồng nâng cấp máy chủ tường minh trong khi vẫn giữ lại các hook của nó, và ghi các tệp khởi động riêng tư thông qua cơ chế thay thế tệp nguyên tử. Một bản chụp đăng ký riêng tư trên nút hỗ trợ khôi phục cấu hình trước đó sau khi công bố hoặc đăng ký thất bại. Quá trình công bố nhiều tệp có thể bị gián đoạn; bước kiểm tra tiền điều kiện khi nâng cấp máy chủ sẽ từ chối cấu hình không nhất quán. Bản thân việc khôi phục cấu hình không chứng minh được các tiến trình đang chạy đã được hoàn tác; hãy kiểm tra tình trạng ứng dụng và kết quả triển khai.

### Xây dựng trước bản checkout đang chạy {#published-source}

Giả sử một bản checkout sạch đã đăng ký cần giữ nguyên ở phiên bản A trong khi nhánh đã công bố của nó đã sẵn sàng cho phiên bản B. Đối với một thao tác `xec update stack-auto`, hãy đặt đối tượng `publishedSource` bên dưới `builder` trong một chính sách riêng tư tách biệt. Đối tượng này nhận chính xác ba trường.

| Trường | Bằng chứng bắt buộc |
| --- | --- |
| `localCommit` | Mã SHA đầy đủ của A. Nhánh đang checkout, ref nhánh cục bộ và HEAD phải khớp nhau. |
| `commit` | Mã SHA đầy đủ của B, một commit khác bắt nguồn từ A. Ref theo dõi từ xa cục bộ và nhánh được remote công bố đều phải trỏ tới B. |
| `remoteSha256` | Chuỗi SHA-256 viết thường của URL fetch đã được phê duyệt, không có ký tự xuống dòng ở cuối. Remote phải có một URL fetch và một URL push giống hệt nhau. |

Bên phát hành sẽ xây dựng một bản chụp sạch từ ref theo dõi đã được xác minh, giữ nguyên bản checkout đã đăng ký cùng các phần phụ thuộc của nó tại chỗ. Bất kỳ thay đổi nào đối với một trong hai phiên bản hoặc remote trước khi điều phối sẽ chặn bản cập nhật. Hãy giữ nguyên cùng một chính sách cho quá trình xem xét, chuẩn bị, kích hoạt và đối soát sau khi bị mất phản hồi. Một thay đổi nhánh sau đó không thể cho bạn biết liệu một thao tác đã điều phối có chạy hay không. Hãy kiểm tra biên nhận của nó trước khi đưa ra quyết định tiếp theo.

Chế độ này loại trừ `--watch`. Bỏ qua `publishedSource` để theo dõi nhánh cục bộ. Đối với bàn giao backend, hãy xác minh riêng mọi [biên nhận gắn kết lịch sử](./backend-handoff.md#historical-mounts).

### Chuẩn bị sẵn gateway trong khi trang cũ vẫn phục vụ lưu lượng {#prepare-gateway}

Đối với gateway trực tiếp, hãy yêu cầu chuẩn bị sẵn (staging) trong lần chuyển giao Files **đầu tiên**. Từ một bản checkout controller đã dựng kèm chính sách ứng dụng đã được xem xét, hãy dừng lại ở bước chuẩn bị để kiểm tra kết quả trước khi chuyển đổi.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Bước chuẩn bị sẽ xác minh cây thư mục ứng viên trong khi trang gốc vẫn hoạt động trực tiếp. Một bản chuẩn bị đã tồn tại sẽ giữ nguyên các đầu vào ban đầu của nó. Khi kích hoạt, quá trình chuyển tiếp `preserve` kiểm tra hạ tầng đang chạy cùng các cây nguồn và đích đã được xem xét. Việc quay lui cũng kiểm tra thế hệ đã chọn.

Nếu bản phát hành thay đổi một module OpenResty hiện có, cả hai bên phải hỗ trợ `--stage-gateway-lua`. Hãy đưa tùy chọn này vào cùng với `--stage-direct-gateway` trong lần chuẩn bị đầu tiên. Chỉ một tệp thông thường `lua/<name>.lua` với quyền `0644` được phép thay đổi trong cây thư mục đã gắn kết. Thư mục này phải tiếp tục được gắn kết ở chế độ chỉ đọc trong cùng container gateway.

Trong thời gian tạm dừng được giữ lại, bên nhận sẽ xác minh các byte đã gắn kết, kiểm tra cấu hình và cho phép tải lại một lần sau khi xác thực. Nó phải quan sát thấy các worker thay thế ổn định dưới cùng một tiến trình chủ. Nếu thiếu phản hồi hoặc các worker bị trôi lệch, hãy giữ lại cả hai bản dựng, bản ghi tạm dừng và nhật ký của bên nhận. Hãy đối soát thao tác trước khi thực hiện hành động khác. Không lặp lại việc tải lại.

`omnitron fleet publish-assets` giữ lại riêng các tài nguyên công khai bất biến. Chọn một ID nút hoặc `--local` và cung cấp `--request` cùng với chủ sở hữu và danh mục nguồn đã ghim. Biên nhận sẽ báo cáo các tệp được thêm mới và tái sử dụng. Điều này có thể giúp các chunk đã băm cũ tiếp tục khả dụng cho trình duyệt xuyên suốt quá trình chuyển đổi.

Giao thức triển khai sử dụng ba lệnh ẩn ở bên nhận. `omnitron fleet stage-static` xác minh cây thư mục đã tải lên, `omnitron fleet select-static` kiểm tra hoặc chuyển đổi bộ chọn trực tiếp, và `omnitron fleet gateway-operation` xử lý một bản công bố đã được phê duyệt. Hãy chạy quy trình triển khai đã được xem xét thay vì gọi thủ công các worker này. Xem [hướng dẫn nâng cấp máy chủ](https://github.com/omnitron-dev/omni/blob/v0.4.39/apps/omnitron/HOST-UPGRADES.md).

### Xác minh lần khởi động daemon tiếp theo {#verify-daemon-startup}

Trước khi nâng cấp daemon có kiểm soát, Omnitron so sánh danh mục đang phục vụ với cấu hình mà một daemon mới sẽ nạp từ đĩa. Các ứng dụng bị thiếu hoặc đường dẫn phát hành cũ kỹ sẽ khiến bước kiểm tra tiền điều kiện thất bại trước khi dừng daemon. Tệp thực thi Node thực tế của một daemon được phân nhánh sẽ được ghi nhận và tái sử dụng cho lần khởi động lại có kiểm soát mà không làm thay đổi liên kết Node toàn cục của máy chủ. Các bản nâng cấp Systemd bảo toàn liên kết runtime đã ghi nhận của unit. Các bước kiểm tra tình trạng riêng cho từng ứng dụng phải vượt qua sau khi khôi phục.

Các nút mới chưa có runtime sẽ mặc định dùng Node 22.23.4. Các runtime hiện có sẽ không bị thay thế trên phạm vi toàn cục bởi một đợt triển khai. Hãy kiểm tra tính tương thích engine của ứng dụng và sử dụng cấu hình runtime hoặc supervisor có phạm vi tường minh khi nâng cấp một máy chủ đang chạy các phần mềm khác.
