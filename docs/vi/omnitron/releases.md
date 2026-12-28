---
id: "vi/omnitron/releases"
slug: "/vi/docs/omnitron/releases"
title: "Phát hành và xác minh"
description: "Build từ các commit dự án và runtime đã ghim, xác minh artifact, chứng thực trên một stack và giữ lại phương án khôi phục."
locale: "vi"
canonicalId: "omnitron/releases"
canonicalSha256: "27bfe82204c9fa07"
---

# Phát hành và xác minh {#releases-and-verification}

`omnitron release` tách biệt việc build artifact khỏi việc triển khai nó. Một bản phát hành ghi lại **commit dự án** và **commit Omnitron** được dùng để build các ứng dụng của mình. Quá trình build chạy trong các bản clone sạch và lưu trữ các gate, artifact cùng manifest của nó.

## Phát triển SDK cục bộ và triển khai qua registry {#local-sdk-development-and-registry-deployments}

[Cấu hình registry](../getting-started/package-registry.md#project) cho workspace của bạn. Cung cấp cho build runner một reader riêng biệt. Xác minh các phiên bản đã ghim đều khả dụng trước khi tạo bản phát hành.

Commit các phiên bản nền tảng chính xác trong danh mục pnpm của bạn cùng file lockfile registry tương ứng. Với bản checkout framework cục bộ, `omnitron sdk init` chuẩn bị một hook pnpm nhỏ cho repository sử dụng SDK. Hãy commit hook đó cùng lockfile đã cập nhật. Dừng các ứng dụng trong working tree trước khi chuyển đổi các dependency đã cài đặt của chúng. Từ workspace sử dụng SDK:

```sh
omnitron sdk dev /work/framework --stack dev
```

Lệnh này build các package đã chọn và xác minh việc phân giải vật lý của chúng trên toàn bộ các importer trong workspace. Một cấu hình riêng tư dưới `.omnitron/dev-sdk` cung cấp các bản ghi đè cục bộ và khóa pnpm cho các lệnh cài đặt thông thường, lệnh kiểm thử và IDE. Giữ lệnh này tiếp tục chạy trong khi chỉnh sửa nền tảng. Nó theo dõi các thay đổi mã nguồn, chờ các bản build thành công, sau đó làm mới các ứng dụng đang trực tuyến bị ảnh hưởng có bật chính sách watch trong stack cục bộ được chỉ định. Frontend dùng Vite có thể phục vụ các module đã build của những package được chọn thông qua cơ chế HMR thông thường. Bỏ qua `--stack` để tự quản lý việc tải lại ứng dụng. Dùng `--no-watch` để cài đặt riêng cấu hình này. Tiếp tục chạy lại bằng `omnitron sdk dev --stack dev`. Lựa chọn đã lưu vẫn được giữ nguyên, nhưng watcher là một tiến trình foreground: nó sẽ dừng lại khi lệnh đó thoát.

Khi thay đổi lựa chọn, bước đầu tiên là giữ lại bản cài đặt dependency hiện tại và các kết quả build trong `OMNITRON_DEV_CACHE`. Bản sao khôi phục này tách biệt với các bản sao lưu cơ sở dữ liệu ứng dụng: nó cho phép `sdk recover` khôi phục chính xác từng byte của SDK trước đó mà không cần build lại hay phân giải lại dependency. Đặt cache trên một phân vùng phát triển có đủ dung lượng cho số byte được báo cáo sẽ giữ lại. Một lần build lại một lần tường minh hoặc lần khởi chạy đã được xem xét cũng giữ lại bản sao khôi phục khi lựa chọn đó đang được kích hoạt. Trúng cache Turbo vẫn có thể thay thế các tệp trong thư mục đầu ra.

Từ Omnitron 0.4.13, mỗi dòng tiến trình của SDK nêu tên giai đoạn tiếp theo và hiển thị thời lượng của giai đoạn vừa hoàn thành cùng tổng thời gian đã trôi qua. Giai đoạn kiểm kê (Inventory) đo lường các tệp đã chọn. Giai đoạn lưu giữ (Retention) sao chép chúng và kiểm tra các bản sao. Giai đoạn xác minh (Verification) kiểm tra lại các tệp gốc và lưu bằng chứng khôi phục. Số MiB được báo cáo bao gồm cả các dependency và đầu ra được tạo sinh.

Các thao tác đọc tệp, kiểm tra đầu vào và sao chép độc lập chạy với mức độ đồng thời có giới hạn. Bằng chứng ghi lại nội dung, quyền truy cập (mode) và các liên kết tượng trưng (symbolic link) theo thứ tự tất định. Nếu việc sao chép thất bại, mọi tiến trình ghi đang hoạt động sẽ hoàn tất trước khi thư mục staging riêng tư bị xóa. Quá trình khôi phục từ chối các chỉnh sửa từ bên ngoài hoặc thao tác ghi bị gián đoạn không thể xác định được quyền sở hữu. Hãy dừng các tiến trình sử dụng mã nguồn trước khi khôi phục; hết thời gian chờ không phải là bằng chứng cho thấy tiến trình ghi cũ đã dừng.

Đối với một stack working-tree đã được dừng có chủ đích, trước tiên hãy xác nhận rằng lần dừng cuối cùng của nó đã giữ lại hạ tầng. Lấy một bản đánh giá khởi chạy mới trên trạng thái đã dừng đó, sau đó cung cấp digest của nó cho SDK watcher:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Watcher sẽ build SDK và yêu cầu một lần khởi chạy cho lần dừng đó. Các thế hệ ứng dụng được xác nhận đầu tiên sẽ thiết lập biên nhận SDK. Nếu phản hồi bị mất, hãy kiểm tra trạng thái được báo cáo trước khi thử lại. Các ứng dụng tự quản lý HMR (`watch: false`) được báo cáo riêng. Thêm `--no-watch` để thực hiện một lần khởi chạy đã được xem xét duy nhất.

`omnitron --json sdk status` báo cáo nguồn đang hoạt động và số lượng import đã xác minh. Thêm `--stack dev` để kiểm tra các biên nhận hiện có so với các thế hệ hiện tại của owner.
Sau khi dừng các ứng dụng đang dùng dev SDK, hãy chọn lệnh khớp với hình thức phân phối trong lockfile của dự án.

| Phân phối dự án | Quay lại từ môi trường phát triển | Xác minh |
| --- | --- | --- |
| Các package npm | `omnitron sdk registry` | Các phiên bản đã cài đặt và mã SHA-512 khớp với lockfile registry cố định. |
| Các tệp lưu trữ SDK đã commit | `omnitron sdk vendored` | Các Git blob của tệp lưu trữ, mã băm lockfile, các tệp package đã cài đặt và các dependency bắc cầu của framework đều khớp. |

Đặt `omnitron.release.frameworkInput` trong manifest package gốc thành `"registry"` hoặc `"vendored"` để yêu cầu đầu vào đó cho các bản build phát hành. Đối với bản phát hành vendored, cung cấp đầy đủ revision của framework bằng `--omni-commit` và repository nguồn để tái tạo. Bộ build kiểm tra các tệp lưu trữ trước khi cài đặt dự án. Dùng `omnitron sdk recover` nếu quá trình chuyển đổi phân phối bị gián đoạn.

## Build lại một artifact {#rebuilding-an-artifact}

Một bản build có mục tiêu phân giải cùng các tên stack giống như daemon. Nó đọc `omnitron.stacks.json` từ thư mục đã đăng ký trong bản checkout sạch, sau đó áp dụng các khai báo từ tệp ecosystem với quyền ưu tiên khi xảy ra trùng tên. Việc chọn artifact, các chương trình migration cơ sở dữ liệu và tài nguyên tĩnh của gateway đều dùng bản đồ đã phân giải đó. Một tệp stack không hợp lệ sẽ làm dừng quá trình build.

Đăng ký thư mục chứa cấu hình ecosystem. Bộ build clone toàn bộ repository tại commit đã chọn và đọc cấu hình này từ đường dẫn đã đăng ký. Bắt đầu từ đó, nó tìm tệp `pnpm-lock.yaml` gần nhất đã được commit ngược lên tới thư mục gốc của repository. Thư mục chứa lockfile đó quản lý việc cài đặt dependency, build workspace và các gate. Một cấu hình lồng nhau có thể dùng chung lockfile của monorepo. Manifest ghi lại đường dẫn tương đối của nó trong `project.directory`.

Khai báo `@omnitron-dev/titan` là một runtime dependency của mọi ứng dụng khởi động (bootstrap application). Trong quá trình đóng gói, bộ build phân giải điểm đầu vào công khai của nó bên trong đồ thị ứng dụng đã cài đặt. Một dependency Titan chỉ được cung cấp bởi workspace cha sẽ không vượt qua được bước kiểm tra này trước khi tệp lưu trữ được ghi.

Build từ các commit sạch của dự án và framework cùng với các lockfile đã commit và trình quản lý package đã ghim. Dấu thời gian build trong một package framework sạch là thời điểm commit; bản ghi phát hành ghi lại thời điểm quá trình build thực sự chạy. Một bản xuất mã nguồn không có metadata Git có thể cung cấp `SOURCE_DATE_EPOCH` theo số giây Unix nguyên cho dấu thời gian build. CI so sánh mã SHA-256 của hai tệp lưu trữ được biên dịch và đóng gói độc lập, đồng thời xác minh rằng việc thay đổi nội dung tệp hoặc quyền thực thi sẽ làm thay đổi mã băm.

Các mã băm tệp lưu trữ giống nhau xác định các byte được bàn giao. Tự bản thân chúng không xác định một tiến trình đang chạy, hoặc chứng minh rằng các dependency native được build cho macOS sẽ chạy trên Linux. Hãy sử dụng biên nhận khởi chạy và runtime tại đích khi kiểm tra một stack.

### Chọn nơi lưu trữ bản build {#choose-build-storage}

Bộ build native, danh mục phát hành, công cụ kiểm tra artifact và dọn dẹp đều dùng chung `OMNITRON_RELEASES_DIR`. Nếu không có biến này, các bản phát hành sẽ nằm tại `$OMNITRON_HOME/releases` (mặc định: `~/.omnitron/releases`). Hãy đặt biến này trong môi trường của cả controller và CLI để đặt các bản checkout mã nguồn, dependency build đã cài đặt, nhật ký và artifact lên một ổ đĩa chuyên dụng.

Tạo các thư mục trên ổ đĩa build đã được gắn (mount) trước. Ví dụ:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Thư mục phát hành phải là đường dẫn tuyệt đối và đã tồn tại sẵn. Một ổ đĩa không khả dụng sẽ làm thao tác thất bại; Omnitron không tạo đường dẫn gắn thay thế hoặc lùi về dùng ổ đĩa hệ thống. Các kết quả build tạm thời sử dụng một thư mục riêng tư duy nhất dưới thư mục gốc tạm của hệ điều hành (`TMPDIR` trên macOS/Linux, `TEMP`/`TMP` trên Windows). Mỗi tiến trình con nhận thư mục riêng tư đó; khi hoàn tất bình thường, thất bại hoặc bị hủy, thư mục này sẽ bị xóa. Việc chấm dứt đột ngột tiến trình build có thể để lại dữ liệu tạm. Giữ đường dẫn thư mục gốc tạm ngắn gọn khi các bài kiểm thử tạo Unix socket. `--keep-source` giữ lại các bản checkout mã nguồn, nhưng không giữ lại các tệp tạm thời.

Việc lựa chọn nơi lưu trữ thuộc về máy chủ (host). Các ghi đè môi trường theo từng bản build không thể thay đổi các đường dẫn này. Việc đổi thư mục không di chuyển danh mục hiện có: hãy bảo toàn các artifact và bản đăng ký của nó, đồng thời điều phối mọi thao tác di chuyển với các bản build và triển khai đang hoạt động. Một controller đang chạy phải nhận cùng thiết lập đó thông qua quá trình kích hoạt bình thường đã được xem xét.

### Đánh giá đạt chuẩn trên bản sao làm việc riêng biệt {#qualify-a-separate-working-copy}

Cài đặt các dependency trong từng bản checkout bằng phiên bản Node mục tiêu và phiên bản pnpm được dự án ghim. Giữ nguyên `verifyDepsBeforeRun: error`. Một symlink trỏ tới toàn bộ `node_modules` của bản checkout khác cũng tái sử dụng trạng thái workspace và các liên kết của bản checkout đó; chỉ khớp lockfile thôi không biến nó thành bản cài đặt của bản checkout này. Thay vào đó, hãy chia sẻ [content-addressable store](https://pnpm.io/symlinked-node-modules-structure) của trình quản lý package. Trên một bản checkout mới, chạy các kiểm tra đã khai báo của dự án như bình thường:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Dùng `--offline` khi cài đặt nếu store đã chứa mọi package cần thiết. Một package bị thiếu sẽ là điều kiện tiên quyết không đạt. Giữ nguyên lockfile, các kiểm tra tính toàn vẹn của tệp lưu trữ và các script build được phép. Chạy trực tiếp một tệp nhị phân kiểm thử bên dưới có thể giúp chẩn đoán lỗi, nhưng không chứng minh rằng điểm đầu vào thông thường của trình quản lý package đã đạt. Các dependency native phải khớp với phiên bản Node, hệ điều hành và kiến trúc đã chọn.

Các kiểm tra trên bản sao làm việc bao phủ các tệp hiện diện trong lần chạy đó. Đối với một bản phát hành, hãy commit mã nguồn dự định và sử dụng bộ build hiện có. Nó tạo các bản clone mới, cài đặt từ lockfile cố định và ghi lại các gate cùng artifact đã khai báo. Đối với các tệp lưu trữ framework dạng vendored, hãy cung cấp đầy đủ source revision của chúng và một repository cục bộ chứa revision đó; bộ build sẽ tái tạo và xác minh từng byte của chúng. Quá trình tái tạo thực thi `pnpm run build` đã khai báo của framework, bao gồm mọi bước tạo sinh/khai báo phụ trợ, với việc đọc cache Turbo bị tắt. Nó không thay thế bằng một danh sách tác vụ từng phần. Kết quả phải khớp với mã SHA-512 của mọi tệp lưu trữ đã commit trước khi cài đặt ứng dụng hoặc chạy các gate.
Một repository Git cục bộ là nguồn được hỗ trợ và không yêu cầu phải push.

Các bản build package SDK hiện tại phân giải trình biên dịch từ lockfile của workspace. Đối với SDK cũ trước đây, hãy giữ các công cụ build mà revision đó yêu cầu trong biến `PATH` của bộ build cô lập. Nếu các script build của nó gọi `npx`, hãy bao gồm npm CLI đi kèm với bản phân phối Node.js đã ghim. Chạy bản build đã khai báo của package trong cùng image, với cùng `PATH` và chính sách mạng, trước khi đánh giá đạt chuẩn toàn bộ bản phát hành. Biên nhận cho toàn bộ bản build sẽ xác định các artifact kết quả.

Một thư mục controller cô lập giúp tách các bản đăng ký và đầu ra đánh giá đạt chuẩn khỏi registry của controller đang chạy. Tạo một thư mục mới cho lần thử đó, giữ daemon của nó ở trạng thái dừng, và dùng cùng một thư mục cho cả hai lệnh:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Đăng ký thư mục chứa `omnitron.config.ts`, có thể nằm lồng bên trong một monorepo. Khai báo các gate thông qua `omnitron.release.gates` trong `package.json` của workspace hoặc tệp `scripts/gates.mjs` hiện có, tuyệt đối không dùng cả hai. Nếu không có cái nào, manifest sẽ ghi là `not-run`; một artifact không phải là bằng chứng cho thấy các bài kiểm thử đã đạt. `OMNITRON_HOME` cô lập trạng thái của controller, chứ không cô lập cơ sở dữ liệu kiểm thử, cổng ứng dụng hay các dịch vụ bên ngoài. Hãy cấu hình riêng những thứ đó cho các kiểm tra của dự án.

### Giữ nguyên ngữ nghĩa phân giải của trình quản lý gói {#keep-package-manager-resolution-semantics}

Một bản phát hành đã kiểm định sẽ bảo toàn đồ thị phụ thuộc production được cài đặt từ lockfile đóng băng của nó. Việc tái sử dụng bản build băm các quy tắc override hiệu lực của pnpm, thứ tự của chúng và nội dung các kho lưu trữ override cục bộ. Nhờ đó, các tệp gắn phiên bản, alias, selector đặc thù cho gói cha và các thao tác loại bỏ phụ thuộc đều tham gia vào cùng một danh tính bản build mà không bị chuyển đổi sang quy tắc của trình quản lý gói khác. Thay đổi byte của kho lưu trữ tại cùng một đường dẫn sẽ làm mất hiệu lực tái sử dụng; một bản checkout giống hệt tại một đường dẫn tạm thời khác thì không. Các kho lưu trữ override cục bộ phải nằm bên trong workspace đã chọn và giữ nguyên các byte đã xác minh.

Một gói nguồn cài đặt được bằng npm là một đầu ra khác. Các dạng override được hỗ trợ của nó hẹp hơn. Cụ thể, `parent>child` của pnpm chỉ nhắm đến phụ thuộc con trực tiếp, trong khi override lồng nhau của npm còn ảnh hưởng đến các nhánh con sâu hơn. Omnitron từ chối thực hiện chuyển đổi không được hỗ trợ thay vì mở rộng phạm vi ảnh hưởng của nó. Các kho lưu trữ cục bộ gắn phiên bản cũng yêu cầu đường dẫn phát hành đã kiểm định:

```bash
omnitron release build <project>
```

Thao tác này đóng gói đồ thị đã cài đặt được xác minh cho đích đã chọn. Nó không nới lỏng các bước kiểm tra tiếp nhận đối với mã nguồn, lockfile, kho lưu trữ hoặc runtime. Xem thêm [ngữ nghĩa override gốc của pnpm](https://pnpm.io/settings/dependency-resolution#overrides) và [ngữ nghĩa override trong gói của npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Tách biệt danh tính kho lưu trữ khỏi thông tin xác thực {#keep-repository-identity-separate-from-credentials}

Địa chỉ kho lưu trữ sẽ trở thành thông tin nguồn gốc bản build công khai trong CLI, Console và các manifest được xuất ra. Hãy sử dụng Git credential helper hoặc SSH agent để xác thực. Các bản build phát hành sẽ từ chối các URL remote chứa thông tin người dùng HTTP, mật khẩu, tham số truy vấn hoặc fragment trước khi clone hoặc ghi nhận các địa chỉ đó. Tên người dùng SSH thông thường và đường dẫn kho lưu trữ cục bộ vẫn được hỗ trợ.

Một manifest hiện có không an toàn hoặc sai định dạng sẽ được báo là **invalid manifest**, kèm theo lý do từ chối an toàn; nó không được hiển thị như một bản build chưa hoàn thành. Danh mục sẽ giữ lại không công bố siêu dữ liệu thô của nó, bao gồm cả các manifest của producer được nhúng bên trong. Quá trình kiểm tra tiếp nhận sẽ đối chiếu đúng các danh tính đó mà không làm thay đổi các byte đã ghim. Hãy khôi phục một manifest gốc đã xác minh hoặc tạo bản phát hành mới với remote không chứa thông tin xác thực; việc chỉnh sửa một manifest đã chọn sẽ làm mất hiệu lực digest của nó.

### Vận hành dự án độc lập {#independent-project-operations}

Nhóm dự án có thể gửi một yêu cầu build trên controller từ CLI hoặc qua **Releases → Build** trong Console. Cả hai đều gửi đến cùng một dịch vụ Netron. ID tác vụ trả về dùng để định danh tác vụ trên mọi client. Việc đóng client vẫn giữ tác vụ dưới sự giám sát của controller.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Chạy `omnitron --json release preflight` để kiểm tra các công cụ đã cài đặt, slot build và khả năng hỗ trợ xuất bản. Hộp thoại build trên Console đọc cùng các khả năng đó và tuân thủ các controller cũ chỉ có một builder độc quyền. Các dự án khác nhau có thể build đồng thời. Yêu cầu gửi trùng lặp sẽ bị từ chối kèm theo ID tác vụ hiện có. Dùng ID đó để theo dõi hoặc hủy tác vụ. Mặc định controller khởi chạy tối đa hai tác vụ build, hoặc một tác vụ trên builder chỉ có một CPU. Thiết lập `releaseBuildConcurrency` trong cấu hình instance cho phù hợp với năng lực CPU, bộ nhớ, ổ đĩa và dịch vụ kiểm thử. Các dự án tiếp theo sẽ chờ theo thứ tự gửi. Hủy một tác vụ đang xếp hàng sẽ xóa tác vụ đó trước khi cài đặt hoặc thực thi. Mỗi tác vụ đang chạy có thư mục mã nguồn, log, nhóm tiến trình và tín hiệu hủy riêng.

Các tác vụ đang xếp hàng và đang chạy sẽ xuất hiện trong chế độ xem **Releases** của dự án. Workspace toàn cục hiển thị các tác vụ đang hoạt động trên tất cả các dự án. Người vận hành có thể hủy một tác vụ. Người xem có thể kiểm tra tiến trình của tác vụ. Việc ghi đè biến môi trường yêu cầu quyền quản trị viên. Lịch sử tác vụ lưu giữ tên các biến môi trường và lược bỏ giá trị của chúng. Sau khi controller khởi động lại, manifest cuối cùng sẽ khôi phục kết quả. Một tác vụ chưa hoàn tất được xác định là bị gián đoạn và sẵn sàng để kiểm tra. Hãy gửi một yêu cầu mới để thử lại.

#### Triển khai một bản phát hành đạt chuẩn {#deploy-a-qualified-release}

Thực hiện build trên máy khớp với môi trường thực thi đích, bao gồm tệp thực thi Node, ABI và libc. Điểm vào foreground `release build` hỗ trợ các CI builder cô lập không có controller đang chạy. Một kho lưu trữ phát hành dùng chung tương thích S3 đã cấu hình sẽ chuyển các bản phát hành đạt chuẩn giữa builder và controller. Chỉ mục được xuất bản sau khi toàn bộ các byte đã được tải lên đầy đủ. Các trình ghi hiện tại định địa chỉ từng payload theo SHA-256 và commit chỉ mục định dạng 2 bằng thao tác S3 PUT có điều kiện. Các trình xuất bản đồng thời có bản build khác nhau dưới cùng một ID không thể ghi đè lên payload đã thắng. Các phép đo đồng thời của cùng một bản build sẽ được hợp nhất với chỉ mục hiện tại. Trình đọc sẽ xác minh từng payload và manifest trước khi cài đặt bản phát hành.

Hãy nâng cấp các controller thực hiện xuất bản hoặc kéo dữ liệu từ kho dùng chung trước khi bật ghi định dạng 2. Các trình đọc hiện tại cũng chấp nhận định dạng 1. Một chỉ mục cũ không thay đổi vẫn giữ nguyên ở định dạng 1. Việc cập nhật nội dung của nó hoặc chạy lệnh sửa chữa sẽ xuất bản một snapshot định dạng 2 đã xác minh. Các ứng dụng đã cài đặt sẵn sẽ sử dụng lựa chọn cục bộ của chúng. Endpoint S3 phải hỗ trợ conditional PUT và strong ETag.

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

**Releases → Build a release** cung cấp tùy chọn **Publish verified build to shared store** khi controller thông báo đã có đích đến được cấu hình. Cả hai client đều gửi cùng một tác vụ. Quá trình xuất bản bắt đầu sau khi tất cả các cổng kiểm định vượt qua và các artifact được yêu cầu đã build xong. Biên nhận cuối cùng bao gồm mã SHA-256 của chỉ mục. Nếu controller làm mất phản hồi, hãy kiểm tra tác vụ và sử dụng `release push <id>` để đối soát bản build đã hoàn thành. Một builder cô lập vẫn có thể chạy build ở chế độ foreground và xuất bản thư mục đã kiểm định bằng `release push` từ một máy đã được cấu hình.

**Releases → Deploy** và hộp thoại phát hành của stack chấp nhận lựa chọn từ danh mục hoặc một ID phát hành chính xác. Bước kiểm tra ban đầu là chỉ đọc. **Fetch and verify** chuyển bản phát hành còn thiếu vào danh mục của controller và lặp lại quá trình kiểm tra tiếp nhận đích. Giai đoạn chuẩn bị cũng sắp sẵn các kho lưu trữ đã cài đặt cho một stack cục bộ. Các người vận hành trên các stack khác nhau cùng yêu cầu một bản phát hành còn thiếu sẽ dùng chung lượt tải xuống. Một thư mục cục bộ chưa hoàn chỉnh được giữ nguyên để phục vụ điều tra. Lệnh tường minh `stack start --release` có thể tự tải trực tiếp từ kho đã cấu hình. Cơ chế tự động tiếp tục sẽ sử dụng lựa chọn đã cài đặt.

Trong quá trình khởi chạy, CLI tương tác và Console hiển thị các quan sát thay đổi về node và ứng dụng cho dự án, stack và bản phát hành đã chọn. Hộp thoại có thể mở stack trong khi quá trình thực thi vẫn tiếp tục. Việc hoàn tất truyền tải hoặc nguồn cấp tiến trình không khả dụng không đồng nghĩa với việc quá trình khởi chạy đã xong. Sau khi triển khai, hãy kiểm tra biên nhận khởi chạy và trạng thái sẵn sàng của ứng dụng. Việc rollback sử dụng bản phát hành đã xác minh trước đó thông qua cùng các thao tác kiểm tra tiếp nhận và khởi chạy. Hãy kiểm tra tính tương thích của cơ sở dữ liệu và lưu giữ một điểm khôi phục riêng cho stack khi một migration làm thay đổi dữ liệu lưu trữ bền vững.

Các slot build và lease triển khai bảo vệ những tài nguyên khác nhau. Trên các node tách biệt, các dự án triển khai độc lập với nhau. Các lượt triển khai bất biến chờ tối đa năm phút đối với một trình ghi đã xác định trên cùng một node dùng chung. Thiết lập `settings.deploymentLeaseWaitSeconds` từ 0 đến 1800 trong khai báo stack. Giá trị 0 sẽ báo cáo xung đột ngay lập tức. `stack progress` và chế độ xem triển khai trên Console hiển thị node đang bị chiếm dụng và stack đang nắm giữ nó. Các node đã chiếm giữ khác sẽ được giải phóng trong khi chờ. Một bước kiểm tra tiếp nhận mới sẽ diễn ra trước thao tác thay đổi đầu tiên sau khi hết xung đột. Một lệnh từ xa chưa được giải quyết sẽ cần phải kiểm tra lại. Tất cả các node đích phải kết nối được để có thể chiếm giữ lease cho một lượt triển khai bất biến.

Tài liệu thiết kế control-plane mô tả ranh giới quyền sở hữu và các kịch bản lỗi cho các máy chủ dùng chung. [Kiểm toán và thiết kế triển khai đa dự án](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Kiểm tra nguồn gốc migration {#inspect-migration-provenance}

Một artifact ứng dụng ghi nhận gói Git sở hữu nó trong `artifacts[].packageSource`. Bản đồ `migrations` xác định các tệp migration được theo dõi; `migrationPrograms` xác định các module đầu vào được khai báo tường minh, bao gồm cả các registry có tên tệp không chứa `migrations`.

Mỗi mục được khai báo ghi lại đường dẫn nguồn, Git blob và SHA-256, cùng với đường dẫn đã biên dịch và SHA-256 từ closure thực tế đã đóng gói. Builder sử dụng cùng quyền sở hữu cơ sở dữ liệu và các cấu hình ghi đè stack như khi triển khai. Với `--for <stack>`, nó ghi nhận các khai báo của stack đó. Khi không có stack nào được chọn, nó kết hợp các stack đã cấu hình và từ chối các binding xung đột nhau. Nó xác minh các tệp vật lý và các byte mã nguồn đã commit mà không thực thi mã ứng dụng hoặc mã migration.

Nguồn gốc chương trình không chứng minh được các migration nào đã chạy trong cơ sở dữ liệu, cũng như không kiểm kê mọi tệp nguồn được import. Một registry có thể thay đổi khi thêm một migration; dấu vân tay của nó tách biệt với bản đồ tệp migration bất biến. Trình chạy dùng chung Kysera vẫn chịu trách nhiệm so sánh nội dung các migration đã áp dụng với lịch sử cơ sở dữ liệu. Các ứng dụng được import vẫn giữ nguyên bản ghi của producer. Thiếu bản ghi trong một artifact cũ đồng nghĩa với trạng thái **không xác định**, và một bản đồ tệp migration rỗng không chứng minh rằng không có chương trình migration nào.

### Kiểm tra kho lưu trữ mà không chạy nó {#inspect-an-archive-without-running-it}

Sử dụng điểm vào công khai `@omnitron-dev/omnitron/release-archive` khi công cụ cần kiểm tra ngoại tuyến các module đã biên dịch, tệp nhị phân gốc hoặc tài nguyên tĩnh:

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

Lấy `trustedManifestSha256` từ lựa chọn phát hành đã được rà soát, độc lập với kho lưu trữ đang kiểm tra. Kết quả bao gồm artifact tiêu thụ, producer và đích gốc của nó, closure đã xác minh, cùng kích thước và SHA-256 của từng tệp được yêu cầu. Kho lưu trữ mặc định có thể được ghi đè bằng `releasesRoot`.

Quá trình kiểm tra tái sử dụng cơ chế nạp bản phát hành, giải nén có giới hạn và xác minh toàn bộ closure. Nó chấp nhận một đích khác với máy thực hiện kiểm tra và không bao giờ import mã ứng dụng, khởi chạy owner hoặc ghi nhận cài đặt. Các tệp được yêu cầu phải là thành viên tệp thông thường vật lý. Việc băm được thực hiện theo luồng; `includeContents` cho phép lấy tối đa 4 MiB mỗi tệp và 16 MiB mỗi yêu cầu. Có thể yêu cầu tối đa 64 tệp, ngoài điểm vào khởi chạy. Các bản sao tạm thời riêng tư sẽ bị xóa dù thành công hay thất bại. Các giới hạn tài nguyên hiện có của trình xác minh toàn cây vẫn được áp dụng.

Điều này chứng minh tính toàn vẹn so với manifest tin cậy, chứ không chứng minh quyền triển khai, việc vượt qua các cổng phát hành, hành vi ứng dụng hay độ an toàn của migration. Một kho lưu trữ cũ không có bản ghi khởi chạy đã biên dịch, closure hoặc đích sẽ bị từ chối. Trình nạp dùng chung xác minh tất cả các kho lưu trữ trong bản phát hành đã chọn, vì vậy một artifact anh em bị thiếu hoặc hỏng cũng sẽ làm từ chối quá trình kiểm tra.

### Khớp mục tiêu thực thi {#match-the-execution-target}

Một tệp lưu trữ ứng dụng đã kiểm tra chứa mã đã biên dịch, các phụ thuộc production,
các gói tùy chọn đã cài đặt và các gói peer đã được phân giải. Hãy build nó với hệ điều hành,
kiến trúc, tệp nhị phân Node và libc mục tiêu. Lệnh `omnitron release show <release>` và
**Releases → Built with** hiển thị mục tiêu này. Các manifest cũ hơn hiển thị *Target not
recorded*. Kết quả JSON cũng bao gồm mã băm (digest) của tệp thực thi Node.

Ứng dụng sở hữu toàn bộ SDK và bộ điều hợp bootstrap của riêng mình. Việc cài đặt cục bộ và từ xa
đều bảo toàn cùng một đồ thị phụ thuộc đã lưu trữ: byte của gói, các gói peer,
các phụ thuộc tùy chọn và danh tính mô-đun vẫn giữ nguyên những gì đã được bản build chấp nhận.
Một owner được cập nhật độc lập sẽ cung cấp khả năng giám sát tiến trình và chính xác tệp thực thi
Node; nó không thay thế các gói Titan hoặc Omnitron của ứng dụng.
Commit SDK của ứng dụng và commit của owner là các danh tính riêng biệt và có thể khác nhau.

Cả hai đường dẫn đều sử dụng cùng cơ chế giải nén tệp lưu trữ có giới hạn và xác minh tính đóng (closure verification).
Trước khi thực thi, chúng xác minh mã băm và kích thước tệp lưu trữ, điểm khởi chạy đã biên dịch,
đồ thị gói riêng tư, toàn bộ payload, mục tiêu và các tùy chọn Node được phép. Quá trình phân phối đã kiểm tra
chạy ngoại tuyến, không cài đặt thêm phụ thuộc hay liên kết lại đồ thị.
Bất kỳ sự không khớp nào đều từ chối thao tác kèm theo nguyên nhân; hãy build lại cho mục tiêu yêu cầu
hoặc sửa đầu vào đã khai báo thay vì chỉnh sửa tệp lưu trữ đã cài đặt.

Quá trình chấp nhận từ xa và phân phối đã kiểm tra sử dụng cùng một đầu dò owner gốc (native owner probe)
đã xác thực. Nó xác minh bộ giám sát đã đăng ký, tiến trình đang chạy, runtime đã niêm phong và
giao thức thực thi thường trú riêng tư Netron phiên bản 1. Đầu dò đo lường mục tiêu bằng
tệp thực thi Node thực tế của owner, độc lập với controller và SSH
login shell. Quá trình chấp nhận so sánh nền tảng, kiến trúc, phiên bản Node, native ABI,
SHA-256 của tệp thực thi và libc với thông số từ nơi tạo ra từng artifact. Một commit framework
trùng khớp không thể thay thế cho bằng chứng này; các commit framework khác nhau vẫn hợp lệ.

Backend tiếp nhận cung cấp bộ giải nén từ runtime đã được chứng thực của nó;
owner cung cấp liên kết thực thi. ID của owner, PID và epoch của controller được kiểm tra
trước khi phân phối, đăng ký và khởi động.
Một giao thức không xác định, daemon bị ghép cặp hoặc quyền cấp (grant) bị thay đổi sẽ từ chối thao tác.
Các bước kiểm tra này bảo toàn các yêu cầu hiện có về vai trò và cô lập bên nhận (recipient-fencing);
chúng không phải là một giao dịch xuyên suốt các node. Một owner cũ hơn có thể chạy SDK tương thích
riêng của ứng dụng mà không cần công bố các khả năng biên nhận khởi chạy mới hơn.

Thiết lập tùy chọn `NODE_OPTIONS=--max-old-space-size=<MiB>` phải khớp với
giá trị được ghi nhận trong tệp lưu trữ. Các đường dẫn mô-đun, trình nạp (loader) và tệp tải trước (preload) bổ sung không thể
được chứng thực. Sau khi khởi động, owner xác minh điểm vào của ứng dụng, runtime và
cây tệp đã cài đặt. Biên nhận khởi chạy cho phép CLI và Console phân biệt lịch sử phân phối
với bản phát hành mà một tiến trình thực sự đang chạy.

### Diễn giải quá trình khởi động từ xa sau khi mất phản hồi {#remote-start-evidence}

Một kết nối bị gián đoạn để lại hai câu hỏi riêng biệt. Node tiếp nhận đã khởi động ứng dụng chưa? Controller có thể xác nhận bản phát hành nào đang chạy không? Hãy kiểm tra biên nhận khởi chạy của bên nhận, số lượng ứng dụng đang trực tuyến và tình trạng sức khỏe của ứng dụng trước khi thực hiện lại lệnh khởi động.

Controller có thể đọc thông tin chẩn đoán theo phạm vi của bên nhận sau khi phản hồi SSH bị mất. Nó phân biệt giữa kết quả đang chờ xử lý, hết thời gian chờ, mất kết nối daemon và cấu hình đã thay đổi. Một lần khởi động một phần có thể bao gồm số lượng ứng dụng đang trực tuyến. Kết quả CLI thô vẫn được giữ lại trên node tiếp nhận.

Quá trình cấp phát (provisioning) có thể chờ tối đa hai phút khi các kiểm tra chưa hoàn tất duy nhất là các đầu dò sức khỏe Docker đầu tiên. Nó kiểm tra cùng các danh tính container và toàn bộ kết quả cấp phát trước khi cài đặt ứng dụng.

### Ghim một stack cục bộ {#pin-a-local-stack}

Một stack cục bộ có thể giữ mã ứng dụng tách biệt khỏi bản checkout của lập trình viên.
Bản phát hành được chọn sẽ xác định tệp lưu trữ và manifest dùng cho các lần khởi động sau này.
Cấu hình của dự án đã đăng ký vẫn cung cấp các thư mục làm việc,
môi trường, vị trí dữ liệu và hạ tầng của nó. Một stack chưa từng chọn
bản phát hành nào sẽ tiếp tục khởi động từ working tree của nó.

Quá trình chấp nhận so sánh các đầu vào mã nguồn của cấu hình với commit của bản phát hành.
Các câu lệnh import tương đối có thể trỏ tới các cấu hình đồng cấp hoặc tệp dùng chung ở bất kỳ đâu trong
cùng kho lưu trữ; những tệp đó và các thư mục cấu hình được phân phối kèm theo đều tham gia
vào bước kiểm tra. Cả liên kết tượng trưng (symbolic link) được sử dụng và đích đã phân giải của nó đều tham gia:
việc chỉ thay đổi liên kết không thể âm thầm chọn một cấu hình khác có nội dung byte hiện tại
giống hệt nhau. Mọi liên kết được sử dụng đều phải được theo dõi (tracked), bao gồm cả các liên kết trong đường dẫn thư mục;
đích đã phân giải của nó phải nằm trong cùng kho lưu trữ và không được là một đầu vào mã nguồn
bị bỏ qua (ignored). Các quy tắc tương tự cũng áp dụng cho các liên kết được dùng bởi các tệp cấu hình được phân phối kèm.
Liên kết chưa được theo dõi hoặc trỏ ra ngoài kho lưu trữ, đích bị bỏ qua, mã được import bên ngoài kho lưu trữ,
và mã nguồn bên trong một Git submodule không có liên kết xác minh riêng đều bị từ chối chấp nhận.

Một lỗi kiểm kê đầu vào sẽ dừng quá trình chuẩn bị; nó không âm thầm thu hẹp tập hợp các
tệp được kiểm tra. Các tệp runtime bị bỏ qua thông thường, chẳng hạn như các secret cục bộ trên máy được cấu hình
đọc một cách tường minh, vẫn là đầu vào runtime có các byte không bị xác minh
đối chiếu với commit của bản phát hành. Ngoại lệ này không khiến mã được import bị bỏ qua hay
đích bị bỏ qua của một symlink đang dùng trở nên hợp lệ. Một biên nhận mã nguồn không chứng thực mọi
tệp bên ngoài hoặc dịch vụ mà mã cấu hình tin cậy có thể đọc.

1. Build bản phát hành của dự án cho mục tiêu thực thi cục bộ. Mỗi ứng dụng
   cần một điểm vào đã đóng gói và một đồ thị phụ thuộc production hoàn chỉnh. Các ứng dụng bootstrap
   phải tự phân giải bộ điều hợp Titan và Omnitron tương thích của riêng mình. Mặc định
   tệp bootstrap đã đóng gói là `dist/bootstrap.js`. Đặt `releaseEntry` của ứng dụng
   để chọn một tệp JavaScript đã biên dịch khác bên trong gói của nó.
2. Chạy `omnitron --json stack prepare-release <project> <stack> <release>`.
   Quá trình chuẩn bị sẽ xác minh các tệp lưu trữ và dàn dựng (stage) chúng trong một thư mục riêng tư.
   Nó có thể chạy trong khi stack đang phục vụ lưu lượng truy cập. Một lần chuẩn bị thành công có thể
   báo cáo `prepared: true`, `ok: false`, `state: "requires-stop"`. Các tệp
   đã sẵn sàng, nhưng các ứng dụng đang hoạt động vẫn sử dụng mã trước đó.
   Đối với một stack cục bộ được sở hữu độc lập, `declarations: "refresh-required"`
   có nghĩa là controller cần các khai báo từ ứng viên cụ thể này trước khi
   có thể rà soát việc bảo toàn. Quản trị viên chạy
   `omnitron topology refresh <project> <stack> --release <release>` trong khi
   bản triển khai hiện tại đang phục vụ. Kiểm tra mọi lỗi thu thập trên từng ứng dụng.
   Kiểm tra lại việc chấp nhận và chạy `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` để xem xét các tài nguyên thực tế trước khi
   lên lịch dừng. Một vị trí triển khai (placement) yêu cầu dừng vẫn sẽ báo cáo trạng thái đó.
3. Ghi lại lựa chọn hiện tại từ `omnitron --json stack status <project> <stack>`
   và thống nhất một khung thời gian bảo trì ứng dụng. Để giữ cho cơ sở dữ liệu và các
   container khác của stack tiếp tục chạy, hãy xem xét
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, sau đó
   thực thi cùng chế độ đó với `--review <digest>`. Thao tác này sẽ dừng các ứng dụng,
   tắt tính năng tự động tiếp tục và bảo toàn quyền sở hữu hạ tầng cũng như
   bản phát hành đã chọn. Xác nhận mọi biên nhận dừng trước khi tiếp tục. Chỉ bỏ qua
   `--keep-infrastructure` khi kế hoạch đã xem xét có bao gồm việc gỡ bỏ container.
   Giữ sẵn bản phát hành trước đó hoặc working tree để phục hồi khi cần.
4. Chạy `omnitron stack start <project> <stack> --release <release>`. Xác minh
   tính sẵn sàng của ứng dụng và các kiểm tra sức khỏe đặc thù theo nguồn. Một lần khởi động thông thường
   sau đó, bao gồm cả quá trình phục hồi controller, sẽ chọn cùng một manifest đó. Việc tải lại
   dự án bảo toàn mục nhập bản phát hành vật lý.

Controller lưu ID đã chọn và mã SHA-256 của manifest trong SQLite. Owner
giữ các ứng dụng ở trạng thái cô lập (fenced) trong khi định nghĩa của chúng thay đổi. Nếu owner bị mất
một xác nhận (acknowledgement) trong quá trình chuyển đổi, hãy kiểm tra stack trước khi đưa ra lệnh khởi động
tường minh để hoàn tất thao tác. Nội dung bản phát hành bị thay đổi hoặc bị thiếu sẽ chặn quá trình khởi chạy.

Trước khi kiểm thử khả năng phục hồi sau sự cố (crash recovery) của controller, hãy kiểm tra xem
`execution.recovery.status` có là `ready` cho thế hệ mới hay không. Việc dừng hoặc
khởi động một ứng dụng sẽ làm mất hiệu lực của chứng chỉ trước đó. Một sự cố xảy ra trước khi
có chứng chỉ tiếp theo sẽ khiến owner thường trú tiếp tục phục vụ các ứng dụng của nó và
bộ giám sát phải chờ đối soát. Xem [Phục hồi sau sự cố backend](./backend-handoff.md#recovery-after-a-backend-crash).

Để khôi phục phiên bản cũ (roll back), hãy xác nhận các ứng dụng bị ảnh hưởng đã dừng và chạy cùng
lệnh khởi động đó với ID bản phát hành trước. Nếu nguồn ban đầu là
working tree, hãy dùng `omnitron stack start <project> <stack> --working-tree`.
Lựa chọn này ảnh hưởng đến các lần khởi động lại sau này. Các bản di trú cơ sở dữ liệu (database migration), các lượt ghi bên ngoài và
các sự kiện phát sinh trong thời gian ngừng hoạt động cần có kế hoạch tương thích và phục hồi riêng.
Việc khôi phục mã nguồn không khôi phục dữ liệu đó.

Việc ghim cục bộ yêu cầu một owner thực thi độc lập đã kết nối trên macOS hoặc Linux
và mã băm của tệp thực thi Node được ghi nhận tại thời điểm build. Một phân bổ thuộc sở hữu của controller khác
sẽ lấy bản phát hành của nó từ controller đó. Một gateway cục bộ đang phục vụ
thư mục tĩnh có thể thay đổi trên working tree không thể sử dụng lựa chọn bản phát hành này. Một ứng dụng
phụ thuộc vào một script hoặc symlink bên ngoài tệp lưu trữ phải đóng gói phần phụ thuộc đó
trước khi có thể được ghim.

### Thay đổi các ứng dụng của một stack cục bộ {#changing-a-local-stacks-applications}

Hãy sử dụng cùng quy trình chuẩn bị bản phát hành, dừng đã được rà soát và khởi động tường minh khi một stack cục bộ thêm hoặc xóa ứng dụng. Một stack phát triển không ghim phiên bản sử dụng cùng hợp đồng owner với cấu hình đã đăng ký của nó. Owner phải công bố `stoppedStackReconciliation@1`. Lệnh CLI `stack prepare-release` và bước tiếp nhận bản phát hành trên Console sẽ hiển thị các bản đăng ký được giữ lại nào sẽ bị thu hồi. Một owner cũ hơn sẽ báo cáo yêu cầu nâng cấp owner trước khi bản phát hành được chọn thay đổi.

1. Giữ nguyên cấu hình trước đó, bản phát hành và kế hoạch khôi phục dữ liệu. Chuẩn bị cấu hình và bản phát hành mới, bao gồm đầy đủ các gói lưu trữ producer cho mọi ứng dụng được nhập. Chỉ riêng mã băm script của một worker dùng chung không ghim được SDK mà nó nhập.
2. Rà soát và hoàn tất việc dừng **toàn bộ stack cũ**. Danh mục được giữ lại của nó bao gồm cả những ứng dụng đã bị xóa khỏi cấu hình đích. Sử dụng `--keep-infrastructure` khi các cơ sở dữ liệu và các container khác của stack đó phải được giữ nguyên.
3. Khởi động tường minh bản phát hành mới. Owner xác minh chính xác các thế hệ đã dừng, hủy bỏ các trình theo dõi mã nguồn lỗi thời, cập nhật các định nghĩa được giữ lại và thu hồi các bản đăng ký nằm ngoài đồ thị đích. Sau đó, nó cho phép khởi động bình thường theo thứ tự phụ thuộc. Nhật ký, tạo phẩm và hạ tầng đều được bảo toàn.
4. Xác minh bản phát hành quan sát được và tình trạng hoạt động của từng ứng dụng. Sau khi bộ điều khiển bị gián đoạn, hãy kiểm tra trạng thái thực tế của owner và thử lại một cách tường minh thao tác khởi động đã chọn. Khôi phục nguội đọc cùng lựa chọn SQLite đó. Quá trình khởi động hệ thống và tự động tiếp tục không bao giờ tự ý xóa các ứng dụng được giữ lại.

Để khôi phục phiên bản trước, hãy dừng stack hiện tại, khôi phục cấu hình trước đó và chọn một cách tường minh bản phát hành trước đó của nó. Các bản đăng ký đã thu hồi trước đây được tạo lại từ các tạo phẩm đã niêm phong ban đầu đó. Một kế hoạch cũ, tiến trình thoát chưa được xác nhận, thao tác chưa hoàn tất hoặc thao tác ghi bền vững thất bại sẽ chặn quá trình chuyển đổi; nó không được coi là một lần gỡ bỏ thành công.

Một stack phát triển riêng biệt khi đó có thể cung cấp HMR trong khi một stack dịch vụ dùng chung vẫn giữ nguyên đồ thị producer đã niêm phong của nó. Việc tách một stack hỗn hợp hiện có vẫn đòi hỏi một lần dừng đã được rà soát đối với tất cả các ứng dụng thuộc stack cũ đó. Điều này không cung cấp thao tác dừng hoặc chọn nguồn bền vững công khai theo từng ứng dụng, và không khiến việc chuyển đổi toàn bộ stack trở nên an toàn nếu không rà soát các dịch vụ dùng chung bị ảnh hưởng.

### Chế độ phát triển và bản phát hành được chọn {#development-mode-and-a-selected-release}

Một stack cục bộ có thể chạy từ cây làm việc đã đăng ký hoặc từ một bản phát hành được chọn. Một máy chủ cục bộ, một bản checkout dự án được dùng làm `cwd`, và `watch: true` không đồng nghĩa rằng mã đang chạy đến từ bản checkout đó. Hãy kiểm tra danh tính bản phát hành quan sát được và điểm vào của từng ứng dụng. Một máy chủ web tĩnh đã đóng gói không chạy Vite hay cung cấp HMR; việc chỉnh sửa bản checkout không thể cập nhật máy chủ đó.

Lựa chọn bền vững hiện tại áp dụng cho **toàn bộ stack**. `stack start --working-tree` thay đổi các lần khởi chạy sau cho tất cả các ứng dụng của stack và yêu cầu một lần dừng đã được rà soát đối với stack đó. `project reread` bảo toàn bản phát hành được chọn. Hiện tại chưa có công tắc bền vững theo từng ứng dụng giữa mã từ cây làm việc và mã từ bản phát hành. Không được tự ý thay thế payload đã cài đặt hoặc định nghĩa lại một mục nhập owner để mô phỏng cơ chế đó: làm vậy sẽ bỏ qua bước lựa chọn và có thể bị mất khi khôi phục.

Một quá trình chuyển đổi đáng tin cậy theo từng ứng dụng đòi hỏi cùng một lựa chọn nguồn được lưu trữ bền vững trong quá trình khởi động, đọc lại và chẩn đoán, cùng với một quá trình chuyển đổi owner được giới hạn phạm vi cho các ứng dụng được chọn. Nó phải bảo toàn danh tính các tiến trình khác, tồn tại qua sự cố gián đoạn bộ điều khiển và giữ lại nguồn trước đó để khôi phục khi cần. Cho đến khi hợp đồng đó được triển khai và kiểm định, không được chuyển một stack chứa các dịch vụ khoa học hoặc sản xuất dùng chung sang chế độ phát triển chỉ để sửa lỗi frontend.

### Sử dụng một ứng dụng từ dự án khác {#use-an-application-from-another-project}

Một consumer có thể ghim một ứng dụng từ một bản phát hành producer được dựng độc lập. Bản phát hành producer phải đã tồn tại trong kho lưu trữ bản phát hành của bộ điều khiển. Lấy ID và `manifestSha256` chính xác của nó bằng lệnh `omnitron --json release show <release-id>`; Console hiển thị cùng giá trị băm này trong mục **Releases → Built with → Manifest SHA-256**. Ghi lại cả hai giá trị vào cấu hình của consumer:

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

Dựng consumer thông qua lệnh `omnitron release build` thông thường. Lệnh này kiểm tra các cổng kiểm soát của producer, kích thước và mã băm của gói lưu trữ, điểm vào đã đóng băng, nguồn gói và đích thực thi. Một gói lưu trữ cũ không có các bản ghi đó không thể được nhập. Bí danh ở phía consumer thay đổi tên ứng dụng trong stack của nó; nó không dựng lại gói lưu trữ hay thay thế SDK của producer. Consumer mang theo chính xác các byte manifest của producer và gói lưu trữ của nó, nên nó vẫn hoàn toàn tự chứa ngay cả khi bản phát hành producer độc lập bị xóa khỏi kho lưu trữ sau này. Các lần nhập lồng nhau bảo toàn mọi tham chiếu producer và kết quả cổng kiểm soát độc lập của chúng.

Trong **Releases → Artifacts**, mở rộng phần nguồn của một ứng dụng để xem kho lưu trữ và commit của producer, commit của SDK, đích thực thi và chuỗi manifest. Đầu ra văn bản và JSON của CLI hiển thị cùng nguồn gốc theo từng ứng dụng như vậy. Các trường nguồn cấp cao nhất của consumer vẫn mô tả bản dựng của chính nó. Đây là các đầu vào bản dựng đã được ghi nhận; các quan sát khởi chạy hiện tại vẫn nằm trong **Deployment state**.

Các ứng dụng được nhập hiện sử dụng cơ chế cài đặt bản phát hành **cục bộ** đã xác minh. Hãy chuẩn bị và chọn bản phát hành consumer như đã mô tả ở trên. Tệp thực thi Node, ABI và nền tảng của producer phải khớp với execution owner cục bộ, đồng thời adapter và các phụ thuộc riêng của nó phải nằm bên trong gói lưu trữ. Thư mục làm việc mặc định của nó là gói đã cài đặt. Một giá trị `cwd` tường minh có thể trỏ tới dữ liệu có thể thay đổi ở bên ngoài, nhưng không được đưa trở lại mã thời gian chạy hoặc các phụ thuộc từ một bản checkout phát triển. Một mục `releaseFrom` cũng không thể ghi đè `bootstrap`, `script`, `releaseEntry`, `releaseRoot` hoặc bật trình theo dõi.

Bước chuẩn bị xác minh mã nguồn mà không thực thi bootstrap của producer. Các chi tiết về điều kiện tiên quyết và cấu trúc liên kết vẫn chưa được biết cho đến khi khai báo của nó có sẵn thông qua vòng đời ứng dụng bình thường; một lượt nhập chưa được phân giải sẽ được báo cáo tường minh. Khi thay thế một bản phát hành được chọn, các bước kiểm tra di trú dữ liệu sẽ so sánh gói producer thực tế và các tệp di trú hiện có của nó. Việc thiếu nguồn gốc trước đó hoặc các tệp di trú đã áp dụng bị thay đổi sẽ chặn bản cập nhật.

Việc triển khai từ xa một ứng dụng được nhập bị từ chối trước khi thực hiện cấp phát hoặc thay đổi đăng ký. Nó cần các khai báo triển khai do producer thu thập và một owner từ xa tương thích; một lượt nhập cục bộ không cấp các khả năng đó. Các owner cục bộ cũ hơn có thể chạy gói đã xác minh trong khi không báo cáo biên nhận khởi chạy. Bản phát hành được chọn và các tệp đã kiểm tra vẫn là bằng chứng hữu ích, nhưng không cái nào được trình bày như một danh tính tiến trình hiện tại đã được xác nhận.

### Gắn kết một tạo phẩm phát hành vào dịch vụ Docker cục bộ {#mount-a-release-artifact-in-a-local-docker-service}

Sử dụng `infrastructure.artifactVolumes` khi một dịch vụ chẳng hạn như gateway cần các tệp được đóng gói trong tạo phẩm của một ứng dụng. Ví dụ, một gateway có thể phục vụ thư mục `dist/public` của một ứng dụng được ghim có tên là `web`:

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

Khai báo `web` trong `apps`. Đặt `enabled: false` khi gateway phục vụ các tệp của nó và stack không nên khởi động tiến trình web nào. Trình dựng bản phát hành sẽ bao gồm tạo phẩm được tham chiếu, kiểm tra khai báo gắn kết và ghi nhận mọi chương trình di trú dữ liệu đã khai báo. Việc dựng bản phát hành consumer đầu tiên không yêu cầu phải có stack đang chạy hoặc bản cài đặt consumer sẵn có.

Trước khi khởi động stack, hãy chuẩn bị và chọn bản phát hành consumer. Omnitron xác minh payload đã cài đặt và gắn kết thư mục của nó ở chế độ chỉ đọc tại `target`. Phần chẩn đoán stack trong CLI và Console nêu rõ tên ứng dụng, dịch vụ và đích gắn kết vẫn đang chờ được chọn. Cấu trúc liên kết có thể hiển thị dịch vụ đã khai báo trước khi tạo phẩm của nó được cài đặt.

### Đọc nguồn gốc của ứng dụng đang thực thi {#read-the-executing-applications-origin}

Một ứng dụng đã đóng gói có thể sử dụng điểm vào công khai `@omnitron-dev/omnitron/runtime` để gắn kết đầu ra bền vững của nó với các byte đã được chấp nhận cho lần khởi chạy đó. Quá trình bootstrap thông thường của Omnitron cung cấp `RUNTIME_CONTEXT` thông qua cơ chế tiêm phụ thuộc của Titan trước khi các provider khởi tạo sớm chạy. Điều này không làm Titan bị phụ thuộc vào Omnitron.

`InstalledRuntimeContext` có hai trạng thái tường minh:

| Trạng thái | Ý nghĩa | Hành vi ứng dụng |
| --- | --- | --- |
| `verified` | Điểm vào đã biên dịch, payload đã cài đặt, liên kết SDK, tệp thực thi Node và các tùy chọn được phép khớp với biên nhận cài đặt riêng tư. | Ghi lại danh tính producer và consumer cùng với đầu ra mới. |
| `unavailable` | Môi trường phát triển hoặc một bản cài đặt cũ không có hợp đồng nguồn gốc tương thích. | Báo cáo nguồn gốc không xác định hoặc từ chối thao tác yêu cầu nguồn gốc đó. |

Siêu dữ liệu sai định dạng, payload bị thay đổi hoặc runtime không khớp sẽ ném ra `RuntimeOriginVerificationError`. Những lỗi này không bao giờ trở thành ngữ cảnh `unavailable`. Các tiến trình con bootstrap đã xác minh phải nạp các module đã biên dịch từ cùng bản cài đặt đã kiểm tra. Môi trường phát triển trên cây làm việc vẫn giữ nguyên đường dẫn nạp thông thường của nó.

Ngữ cảnh đã xác minh chứa `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` và `observedAt`. Các tạo phẩm được nhập giữ lại bản phát hành, manifest, gói lưu trữ, commit dự án và commit SDK của producer gốc. Consumer ghi nhận riêng bản phát hành được chọn và bí danh ứng dụng. Quá trình chuẩn bị cục bộ và tạo biên nhận từ xa sử dụng cùng một ánh xạ nguồn gốc. Khi một owner tương thích xác minh liên kết consumer, CLI và Console sẽ nhóm các ứng dụng của nó dưới bản phát hành được chọn đó và giữ lại từng producer gốc trong phần bằng chứng mở rộng. Do đó, các producer khác nhau trong cùng một bản phát hành consumer không bị nhầm lẫn là các bản triển khai xung đột. Bằng chứng consumer bị thiếu hoặc sai định dạng không bao giờ trở thành một lựa chọn đã xác nhận; các biên nhận khởi chạy cũ vẫn giữ nguyên ý nghĩa ban đầu.
Các lượt nhập từ xa vẫn chịu các giới hạn triển khai đã mô tả ở trên.

`ownerAttestation` được đặt tường minh là `null`: việc xác minh payload lúc khởi động không phải là biên nhận khởi chạy từ owner tiến trình hay cơ chế xác minh liên tục bộ nhớ đang chạy. Một owner cũ hơn có thể thực thi ứng dụng trong khi danh tính khởi chạy của nó vẫn không được báo cáo. SDK ứng dụng không thể tự thêm các khả năng owner không được hỗ trợ.

Đối với một script đã biên dịch độc lập, hãy gọi `verifyInstalledRuntime(new URL(import.meta.url))` trước khi bắt đầu xử lý. Thao tác này xác minh chính xác điểm vào script thực tế; các biến môi trường, Git HEAD của bản checkout mã nguồn và phiên bản gói không thể thay thế cho việc này. Các DTO trên trình duyệt có thể sử dụng `ArtifactIdentity`, `assertArtifactIdentity` và `parseArtifactIdentity` từ `@omnitron-dev/omnitron/runtime/identity` mà không cần nhập các API hệ thống tệp hay tiến trình. Việc phân tích cú pháp xác thực sáu trường danh tính; nó không phê duyệt một tạo phẩm hay chứng minh rằng bên gọi đã cung cấp siêu dữ liệu trung thực.

Đối với một bộ thu thập dữ liệu, hãy cam kết một phiên thu nạp với ngữ cảnh này trước khi mở luồng dữ liệu bên ngoài, và bảo toàn danh tính phiên đó xuyên suốt quá trình xử lý ở các bước tiếp theo. Không gắn lại nhãn cho các dòng dữ liệu lịch sử hoặc thông điệp của producer khác bằng runtime của bộ tổng hợp hiện tại. Hãy thể hiện tường minh khi bằng chứng lịch sử bị thiếu.

### Đóng gói một bản phát hành đặc thù cho dự án {#package-a-project-specific-release}

Sử dụng điểm vào không giao diện `@omnitron-dev/omnitron/release-archive` khi một dự án bổ sung manifest có chữ ký riêng hoặc các tạo phẩm mã gốc. Đưa các tệp đã được phê duyệt vào một thư mục chuẩn bị mới, sau đó tạo các mã băm trước khi thêm manifest của bạn.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` từ chối các liên kết tượng trưng. Trình ghi gói lưu trữ cũng hỗ trợ các liên kết tương đối nội bộ cho đồ thị phụ thuộc, sắp xếp các mục, bảo toàn bit thực thi và loại bỏ dấu thời gian của hệ thống tệp. Cơ chế tạo độc quyền bảo vệ bản phát hành hiện có khi hai trình dựng hoàn thành cùng lúc.

## Xây dựng và kiểm tra {#build-and-inspect}

Đăng ký dự án và commit tệp `pnpm-lock.yaml` của nó. Commit dự án được chọn sẽ quyết định cách bộ điều khiển lấy framework.

- **Package registry.** Khai báo `@omnitron-dev/omnitron` trong một workspace importer.
  Bộ điều khiển sẽ phân giải cấu hình registry của dự án, kiểm tra các tệp lưu trữ gốc
  đối chiếu với mã băm SHA-512 trong tệp khóa, xác minh commit nguồn chung của chúng
  và kiểm tra các tệp gói đã cài đặt. Không cần có một bản checkout Omnitron nằm cạnh.
  Các tệp lưu trữ phải chứa đầy đủ `gitHead`; những gói cũ hơn không có bằng chứng đó
  sẽ không thể xác lập commit framework của chúng. Thông tin xác thực registry
  thuộc về cấu hình trình quản lý gói, không phải manifest bản phát hành.
- **Tệp lưu trữ framework đã commit.** Một workspace có thể ghim các tarball framework
  cục bộ trong Git. Hãy cung cấp chính xác commit nguồn bằng `--omni-commit <sha>`.
  Trình tạo bản phát hành sẽ xây dựng độc lập commit đó từ nguồn đã chọn,
  so sánh nội dung gói với các tệp lưu trữ, kiểm tra mã băm SHA-512 trong tệp khóa
  và xác minh các tệp gói đã cài đặt. Không bắt buộc phải có nhà cung cấp lưu trữ hay
  tên nhánh nào. Một manifest do dự án sử dụng viết ra không thể tự mình xác lập
  nguồn gốc gói.
- **Checkout liên kết.** Để phát triển framework, hãy trỏ các liên kết workspace tới
  một bản checkout Omnitron duy nhất. Bộ điều khiển sẽ xây dựng các gói được liên kết
  từ bản sao sạch của nó. Việc trộn lẫn các gói framework liên kết và gói từ registry sẽ làm bản dựng thất bại.

### Đọc kết quả bản dựng {#read-the-build-result}

Việc giữ lại được manifest có nghĩa là quá trình đóng gói đã hoàn tất; điều đó không có nghĩa là bản phát hành đã vượt qua các bước kiểm tra.
CLI và Console diễn giải cùng một kết quả cổng kiểm tra và tạo tác đã được ghi nhận.
`release build` chỉ thoát với mã **0** khi mọi kiểm tra được ghi nhận đều đạt và không có tạo tác nào
lỗi, **1** khi có kiểm tra hoặc tạo tác thất bại, và **2** khi các kiểm tra bị thiếu hoặc
chưa hoàn thành (bao gồm `--skip-gates`, hết thời gian chờ và các kiểm tra bị dừng cưỡng bức). Lỗi thất bại
được ưu tiên hơn các kiểm tra chưa hoàn thành. Các tín hiệu và ngoại lệ xây dựng xảy ra trước đó vẫn giữ nguyên
mã thoát khác 0 thông thường.

Console đánh dấu một bản dựng không thành công là thất bại, hiển thị lý do cụ thể theo cổng kiểm tra hoặc
tạo tác, đồng thời lưu giữ ID bản phát hành, manifest, nhật ký và từng kết quả riêng lẻ
để chẩn đoán. Việc các kiểm tra bản dựng thành công không đồng nghĩa với việc được phép triển khai: quá trình xét duyệt đích đến,
nguồn, runtime, vai trò và vòng đời vẫn sẽ chạy khi chọn bản phát hành.

### Chọn nguồn SDK {#choose-an-sdk-source}

Vị trí kho lưu trữ và mức độ tin cậy là hai vấn đề tách biệt. Omnitron sử dụng Git thay
vì API của nhà cung cấp lưu trữ để kiểm tra lịch sử mã nguồn. GitHub, GitLab, máy chủ riêng,
bản sao (mirror) và kho lưu trữ cục bộ đều tuân theo cùng một giao ước. Kho lưu trữ của gói
chính thức chỉ là giá trị mặc định do siêu dữ liệu của nó cung cấp, không phải yêu cầu bắt buộc
của nền tảng.

Đặt các giá trị mặc định của dự án bên cạnh các cổng kiểm tra phát hành hiện có trong tệp
`package.json` của workspace:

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

`repository` chọn nguồn SDK thực tế. `ref` là tùy chọn: một giá trị đầy đủ
`refs/heads/...` yêu cầu commit chính xác phải thuộc nhánh đó; một giá trị đầy đủ
`refs/tags/...` yêu cầu nó phải khớp với thẻ đó. Việc bỏ qua trường này không ngầm định là `main`.
Cấu hình được đọc từ commit dự án đã chọn. Thứ tự lựa chọn tuân theo một trình tự duy nhất:
ghi đè lúc dựng (build override), `omnitron.framework` đã commit, sau đó là siêu dữ liệu
kho lưu trữ của gói framework đã khóa. Các gói cũ không có siêu dữ liệu kho lưu trữ
sẽ dùng kho lưu trữ được khai báo của gói trình dựng. Quá trình phát triển dạng liên kết sử dụng
bản checkout liên kết của nó trừ khi một nguồn tường minh được chọn. Cấu hình tường minh
không hợp lệ sẽ báo lỗi thay vì âm thầm chọn một nguồn khác.

Một ghi đè có chủ đích cho từng bản dựng sẽ thay thế lựa chọn đó:

Thông qua Console hoặc RPC, việc chọn một kho lưu trữ SDK khác hoặc cung cấp bất kỳ
ghi đè môi trường không rỗng nào đều yêu cầu phiên quản trị viên hiện hành và một
ý định kiểm toán bền vững trước khi bản dựng bắt đầu. Các tập lệnh nguồn và thiết lập môi trường
cho Git, trình quản lý gói hoặc trình thông dịch có thể thực thi mã dưới quyền
người dùng hệ điều hành của bộ điều khiển. Nhật ký kiểm toán chỉ ghi lại tên các biến môi trường, tuyệt đối không ghi
giá trị của chúng. Một đối tượng môi trường rỗng không được coi là ghi đè.
Người vận hành vẫn có thể dựng các dự án đã đăng ký bằng các thiết lập nguồn đã commit
và môi trường bộ điều khiển hiện có. CLI cục bộ hoạt động với quyền truy cập hiện có của
người dùng hệ điều hành gọi lệnh; việc xác thực môi trường vẫn được áp dụng.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Các tích hợp và biểu mẫu trình duyệt có thể xác thực cùng một yêu cầu bằng hàm thuần
`parseFrameworkSource` từ `@omnitron-dev/omnitron/release-source`.
Hàm này trả về giao ước `FrameworkSource` và từ chối các trường không xác định, ref mơ hồ
cũng như thông tin xác thực; nó không tải mã nguồn hay cấp quyền dựng.

Hộp thoại dựng của Console hiển thị các tùy chọn tương tự trong mục **SDK source**. Các bản dựng
thông thường không cần thêm trường nào. CLI và Console báo cáo kho lưu trữ, ref
và commit chính xác đã chọn trong tiến trình dựng. Các ghi đè được ghi lại cùng với yêu cầu dựng, và
manifest kết quả giữ lại kho lưu trữ đã phân giải, commit chính xác cùng bất kỳ
ref bắt buộc nào. Console vô hiệu hóa tính năng ghi đè khi không có quyền quản trị viên hiện hành hoặc
khi một bộ điều khiển cũ hơn không báo cáo hỗ trợ; những bộ điều khiển đó giữ nguyên
hành vi chọn nguồn trước đây của chúng.
Thông tin xác thực phải nằm trong SSH agent hoặc credential helper của Git; các URL chứa
mật khẩu hoặc token HTTP sẽ bị từ chối trước khi ghi nhật ký yêu cầu.

Việc tải xuống từ registry sử dụng chính cấu hình, cơ chế xác thực và HTTP client của pnpm.
Workspace sạch được chọn sẽ cung cấp `pnpm-workspace.yaml` và `.npmrc`; cấu hình
người dùng cung cấp thông tin xác thực, bao gồm các lệnh `tokenHelper` chỉ dành cho người dùng.
Registry theo scope, TLS và các tùy chọn proxy tuân theo cùng thứ tự ưu tiên như quá trình
cài đặt đóng băng (frozen install). Quá trình xác minh tải xuống không bao giờ thực thi các hook vòng đời gói hoặc `.pnpmfile`.
Các byte nén gốc phải khớp với mã SHA-512 đã commit trước khi
nội dung của chúng có thể xác lập danh tính gói.

Hãy chạy bộ điều khiển trong một môi trường thông thường không có các chuyển hướng kho lưu trữ/đối tượng Git
như `GIT_DIR` hoặc `GIT_OBJECT_DIRECTORY`. Quá trình xác minh nguồn từ chối
các ghi đè này vì chúng có thể làm thay đổi kho lưu trữ đang được kiểm tra.
Trình thực thi phát hành kế thừa các khóa môi trường xung quanh. Một yêu cầu registry nội bộ
đòi hỏi phải xóa một khóa sẽ bị từ chối trước khi khởi chạy worker; một môi trường
bị cắt xén không được coi là môi trường tiến trình cô lập. Các credential helper của Git
và cấu hình SSH vẫn khả dụng.

### Xây dựng từ nguồn cục bộ {#build-from-local-sources}

Bản checkout Git cục bộ của dự án đã đăng ký sẽ cung cấp commit đã chọn của nó;
không cần dịch vụ lưu trữ dự án có thể truy cập được để nhân bản các đầu vào cục bộ đó.
Hãy chỉ định tường minh kho lưu trữ SDK cục bộ khi commit của nó chỉ có trên
máy dựng:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Trình dựng vẫn tạo các bản sao sạch, thực hiện cài đặt đóng băng và các cổng kiểm tra đã khai báo,
đồng thời xác minh nội dung tệp lưu trữ. Cần có các phụ thuộc đã chuẩn bị sẵn hoặc một registry
có thể truy cập được; việc chọn Git cục bộ không làm cho các gói bị thiếu tự xuất hiện.
Đối với bản dựng ngoại tuyến hoàn toàn, hãy chuẩn bị trước các phụ thuộc đó và mọi dữ liệu mẫu (fixture) cho cổng kiểm tra.

Việc công bố mã nguồn là một quan sát tách biệt tại thời điểm dựng. Một kho lưu trữ cục bộ
có thể là đầu vào bản dựng hợp lệ mà không cần được công bố lên máy chủ từ xa. Lỗi mạng
hoặc không truy xuất được lịch sử tổ tiên sẽ có trạng thái **unverified** (chưa được xác minh), chứ không phải bằng chứng cho thấy commit
chưa được công bố. Chỉ riêng các nhánh theo dõi từ xa được lưu đệm (cached remote-tracking branches) không đủ để xác lập việc đã công bố.
Chính sách `release.requireOnRemote` của stack quyết định xem việc xác nhận công bố
từ xa có bắt buộc để triển khai hay không. Khi bị bỏ qua hoặc đặt là `false`, việc công bố
không phải là điều kiện tiên quyết; bản phát hành vẫn phải đáp ứng mọi yêu cầu khác.
Giá trị `true` tường minh vẫn được thực thi nghiêm ngặt, bao gồm cả đối với các producer được nhập vào. Các ghi đè nguồn
không bỏ qua cổng kiểm tra, kiểm tra checksum hay chính sách đó. Những trạng thái này không bao giờ biểu thị nơi một ứng dụng
đang chạy. Việc sử dụng ngoại tuyến cũng đòi hỏi các nguồn đã chọn, các phụ thuộc
và các cổng kiểm tra đã khai báo phải sẵn có trong môi trường đó.

Trong Console, mục **Releases → Built with** và lệnh CLI `omnitron release show`
xác định nguồn framework và số lượng gói. Dùng `--json` trên CLI để
kiểm tra các phiên bản npm và mã băm toàn vẹn đã ghi nhận. Trên một stack từ xa, một
bản phát hành từ registry yêu cầu có execution owner đã được xác minh và đích Node tương thích.
SDK ứng dụng của nó vẫn là đồ thị đóng gói chính xác được producer xác định;
nó không nhất thiết phải dùng chung commit SDK với owner. Chỉ riêng việc nâng cấp backend có thể
vẫn để lại một owner cũ hơn phụ trách các ứng dụng.

Quá trình xét duyệt bản phát hành thu thập bằng chứng native thông qua cùng thông tin xác thực SSH
đã đăng ký, xác minh máy chủ và điểm cuối Netron riêng tư như khi cài đặt. Nó
không suy đoán tính tương thích từ phiên bản daemon công khai hay đòi hỏi
ứng dụng phải dùng SDK của bộ điều khiển. Bộ thăm dò managed-owner từ xa hiện tại
hỗ trợ các bản cài đặt Linux systemd; bản cài đặt cục bộ xác minh owner thường trú
và tệp thực thi native ngay trên máy cục bộ. Việc thay đổi owner hoặc quyền cấp
của bộ điều khiển sẽ làm mất hiệu lực bằng chứng. Một owner không khả dụng, đích chưa hoàn chỉnh hoặc
daemon bị gắn chặt (coupled) sẽ dẫn đến từ chối trước bất kỳ quá trình di trú hay khởi động lại ứng dụng nào. Hãy khắc phục
điều kiện được nêu và lặp lại kiểm tra bản phát hành; việc thay đổi dấu bản dựng không tạo ra
tính tương thích.

Ghim `--project-commit` để tái lập một bản dựng. Đối với nguồn liên kết,
`--omni-commit` chọn một bản sửa đổi. Đối với các gói registry, cờ này kiểm tra chính xác
commit đã được ghim sẵn bởi các tệp lưu trữ của chúng.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` bao gồm gói tĩnh (static bundle) cho môi trường gateway của stack đó.
Quá trình triển khai giữ lại các thư mục bản dựng đang được gắn bởi các gateway đang chạy và đã dừng,
bao gồm cả các gateway cũ hơn gắn trực tiếp một bản dựng. Việc thiếu liên kết
`current-<project>-<stack>` không làm nó nhận diện sang bản dựng khác: điểm gắn ban đầu
vẫn được bảo vệ khỏi quá trình dọn dẹp lưu giữ. Các tab trình duyệt đang mở vẫn giữ quyền
truy cập vào các tài nguyên có mã băm nội dung của chúng khi một bản dựng mới hơn được công bố.

`--keep-source` giữ lại các bản sao dựng sau khi thành công. `--skip-gates` ghi nhận
các cổng kiểm tra là chưa chạy; nó không tạo ra một bản phát hành đã xác minh phù hợp cho một
stack yêu cầu các cổng kiểm tra đó.

Để chạy các kiểm tra hiện có của workspace như các cổng kiểm tra phát hành, hãy khai báo tên script
của chúng trong tệp `package.json` của workspace. Ví dụ, đặt
`"omnitron": {"release": {"gates": ["typecheck", "test"]}}` khi cả hai script đều
tồn tại. Từng script sẽ chạy tuần tự qua `pnpm run`. Một script bị lỗi hoặc bị ngắt
sẽ khiến mọi cổng kiểm tra phía sau bị đánh dấu là `not-run`. Chỉ sử dụng một định nghĩa cổng kiểm tra cho mỗi workspace.
Một dự án cung cấp cả danh sách này lẫn `scripts/gates.mjs` sẽ không vượt qua bước xác thực.

Hãy đọc kỹ kết quả cổng kiểm tra và danh sách tạo tác trước khi triển khai. Manifest
mô tả những gì đã được dựng; nhật ký kiểm toán của daemon mô tả bản phát hành nào
mà một stack đã tiếp nhận.

## Hiểu những gì đã được build và những gì đang chạy {#understand-what-is-built-and-what-is-running}

Một dự án sở hữu nhiều stack. Một bản phát hành (release) là một bản build được lưu trữ và có thể triển khai lên nhiều stack; việc build hoặc tải nó xuống không khởi động bất kỳ ứng dụng nào. Hãy tách biệt các quan sát sau:

| Bằng chứng | Điều mà nó xác lập |
| --- | --- |
| Release manifest | Các commit mã nguồn, các build gate và các artifact được đóng gói |
| Current stack inventory | Trạng thái tiến trình quan sát được, số lượng ứng dụng và khả năng kết nối tới node |
| Last recorded deployment | Bản ghi kiểm toán `stack.start` mới nhất cho stack đó |
| Attestation | Những gì các probe đã đo lường, trên stack nào và vào thời điểm nào |
| Git publication snapshot | Kết quả xuất bản mã nguồn được ghi nhận tại thời điểm build; các bản build mới sẽ truy vấn origin đã khai báo |

Trong Console, hãy chọn dự án và mở **Releases**. **Deployment state** liệt kê các stack của dự án, vị trí triển khai (placement), số lượng ứng dụng đang chạy/đã cấu hình và lần triển khai được ghi nhận gần nhất. Chế độ xem tương tự cũng xuất hiện trên trang chi tiết release và stack. Các liên kết stack và release kết nối các chế độ xem này với nhau. Danh sách artifact tính toán dung lượng lưu trữ trên controller, trong phạm vi bộ lọc dự án đã chọn. Đây không phải là số lượng các bản triển khai đang hoạt động. **High host load** ghi nhận khi mức tải trung bình năm phút của một build host vượt quá số lượng nhân CPU của nó tại thời điểm các bước kiểm tra hoàn tất; kết quả gate vẫn được giữ riêng biệt.

Ví dụ, `dev: stopped, Apps 0/6` và `test: running, Apps 6/6` mô tả hai stack đã cấu hình nhưng chỉ có stack từ xa đang chạy. Một release lịch sử nằm cạnh `test` không chứng minh rằng các tiến trình đó vẫn đang sử dụng bản build đó sau các lần cập nhật về sau. Các owner đã cập nhật báo cáo các biên nhận khởi chạy đã được xác minh (verified launch receipts): ID release, SHA-256 của manifest gốc, SHA-256 của artifact, ID khởi chạy và thời gian xác minh sẽ đi kèm với mỗi quan sát tiến trình. Console chỉ hiển thị **Launch release verified** khi mọi ứng dụng đang chạy quan sát được đều có bằng chứng khởi chạy đầy đủ và nhất quán. Các peer bị thiếu, owner cũ, manifest xung đột và các release lẫn lộn vẫn được hiển thị rõ ràng. Một biên nhận chỉ xác định artifact được chấp nhận lúc khởi chạy; nó không kiểm tra liên tục mã nguồn đã được nạp vào bộ nhớ. Không bao giờ suy luận danh tính khởi chạy từ bản ghi kiểm toán gần nhất, tên thư mục hoặc dấu hiệu build-cache. Một node không thể kết nối hoặc một yêu cầu inventory thất bại vẫn mang trạng thái không xác định, chứ không phải đã dừng hay trống. Biên nhận khởi chạy tin cậy vào node, process owner của nó và hệ thống tệp cục bộ; chúng không phải là các chứng thực từ xa có chữ ký nhằm chống lại một host đã bị xâm nhập hoặc một tiến trình khác có cùng quyền người dùng hệ điều hành.

Owner cũng báo cáo `generation` hiện tại của ứng dụng, độc lập với `launchId` của biên nhận. Bộ đọc dùng chung yêu cầu các giá trị này phải khớp nhau khi owner cung cấp `generation`. Điều này bao gồm các thread worker, process pool và các ứng dụng chỉ có worker mà không có một PID chính duy nhất; `pid: null` không có nghĩa là một ứng dụng như vậy đã dừng. Việc thay thế một tiến trình con sẽ làm mất hiệu lực của biên nhận hiện tại. Đối với các ứng dụng đã cài đặt, việc thay thế tự động sẽ lặp lại quá trình xác minh tệp thực thi gốc và môi trường loader trước khi spawn. Khi thành viên đã ổn định, owner kiểm tra lại release đã cài đặt và chỉ xác nhận đúng các tiến trình con của supervisor và các pool worker còn sống được quan sát thấy trong suốt quá trình kiểm tra đó. Một tệp bị thay đổi, quá trình chấp nhận thất bại, worker bị thiếu hoặc việc dừng đồng thời sẽ giữ nguyên lý do là **unreported** một cách rõ ràng. Do đó, việc tái chế (recycling) worker thông thường có thể lấy lại được biên nhận đã xác minh mà không cần khởi động lại toàn bộ ứng dụng. Một lần thay đổi kích thước (resize) mới hoàn tất một phần vẫn có thể xác nhận các thành viên thực tế; trạng thái sẵn sàng và số lượng worker được yêu cầu vẫn là các quan sát riêng biệt.

Một `generation` đã cũ hoặc sai định dạng không thể được cứu vãn bởi một PID dương. Các owner cũ hơn không có `generation` vẫn giữ nguyên cách đọc dựa trên PID; các ứng dụng không có PID chính vẫn ở trạng thái **unreported** cho đến khi một owner đã cập nhật có thể quan sát quá trình khởi chạy của chúng. Chỉ riêng việc cập nhật backend không thể tự tạo ra bằng chứng còn thiếu này. Đối với các stack phân tán, mỗi replica vật lý mang theo `generation` và biên nhận riêng của nó; một hàng tổng hợp không bao giờ thay thế cho một replica không khả dụng.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Lệnh chỉ đọc này sử dụng cùng một mô hình như Console. Mã thoát `0` có nghĩa là các quan sát hiện có đủ để giải quyết báo cáo; `2` có nghĩa là bằng chứng chưa đầy đủ, bao gồm trường hợp release hiện tại chưa được báo cáo hoặc lịch sử/inventory không khả dụng; `1` có nghĩa là lệnh thất bại. JSON tách riêng `inventory`, `history` và `runningRelease` theo từng stack. Các đầu ra JSON cũ hơn của `list` và `show` giữ lại `deployedOn` để tương thích và xác định ý nghĩa của nó bằng `deploymentEvidence: "audit-history"`.

Khi thiếu bằng chứng khởi chạy hoặc một bản cài đặt có thể đã thay đổi, hãy sử dụng **Inspect installed files** trên hàng Deployment state của stack, hoặc `--inspect-installed` trong CLI. Đây là một thao tác chỉ đọc tường minh dành cho người xem (viewer); nó không bao giờ chạy trong quá trình thăm dò trạng thái (status polling) và không bao giờ khởi động lại ứng dụng. Node gắn kết việc đọc của nó với các quan sát mới từ owner về tiến trình, thời gian bắt đầu và entry point, sau đó băm các tệp lưu trữ (archive) còn giữ lại và tệp bootstrap hiện tại. Controller đối chiếu SHA-256 **và số byte** của archive với mọi manifest dự án khớp.

Kết quả tách biệt một release nền được giữ lại khỏi các sửa đổi đã cài đặt. Một bootstrap bị thay đổi hoặc một bản build framework được báo cáo khác đi sẽ có trạng thái là **modified**. Các artifact được tái sử dụng có thể khớp với nhiều release: tất cả các ứng viên vẫn hiển thị ở trạng thái mơ hồ (ambiguous). Một bootstrap khớp chỉ là bước kiểm tra cài đặt một phần; các tệp khác và bộ nhớ đã nạp chưa được chứng minh. Các quan sát trên đĩa không bao giờ tạo ra biên nhận khởi chạy. Các archive bị thiếu, backend của node không được hỗ trợ, build stamp không khả dụng, lỗi catalog và các thay đổi xảy ra trong lúc kiểm tra vẫn được hiển thị rõ ràng, thay vì trở thành một kết quả khớp giả. JSON bổ sung một tập hợp `installed` riêng biệt mà không làm thay đổi `runningRelease`; các sửa đổi, sự mơ hồ hoặc việc kiểm tra không hoàn chỉnh cũng trả về mã thoát `2`.

Quá trình kiểm tra được giới hạn: một lần quét cho mỗi node, tối đa 32 handle ứng dụng, tám archive cho mỗi bản cài đặt, 512 MiB cho mỗi archive và 2 GiB dữ liệu archive đầu vào cho mỗi node. Các tiến trình con xử lý archive có thời hạn 10 giây và đầu ra giới hạn; tác vụ đọc đĩa của node có thời hạn 45 giây. Một stack kiểm tra tối đa 16 node với bốn yêu cầu đồng thời và báo cáo mọi node bị loại trừ do giới hạn thời gian. Các bản cài đặt lớn hơn hoặc thiếu mã nguồn đòi hỏi một cuộc điều tra tính toàn vẹn riêng biệt. Không có đường dẫn tệp, biến môi trường hoặc nội dung archive nào được chấp nhận từ phía người xem.

Nhãn trung tính **History: test** biểu thị một lần triển khai đã được ghi nhận. **Git: publication recorded** có nghĩa là manifest đã ghi nhận kết quả xuất bản mã nguồn thành công. **Git: unpublished source** có nghĩa là nó đã ghi nhận kết quả âm tính, bao gồm cả nguồn cục bộ tường minh. **Git: unverified** có nghĩa là trình build không thể xác lập việc xuất bản. Các nhãn này mô tả bằng chứng về mã nguồn, không phải việc thực thi trên localhost, trạng thái tải lên artifact-store hay tính khả dụng hiện tại của máy chủ Git.

Các bản build mới truy vấn các nhánh và thẻ hiện tại của origin đã khai báo. Chỉ riêng các remote ref được lưu trong cache không thể xác lập việc xuất bản. Các manifest cũ hơn vẫn giữ nguyên quan sát remote-tracking yếu hơn do trình build của chúng thực hiện; việc nâng cấp Console không làm tăng tính xác thực hay viết lại các biên nhận đó. Hãy build lại để có được quan sát mới. Chính sách stack `requireOnRemote` hiện có tiếp tục đánh giá kết quả đã ghi nhận để việc nâng cấp không âm thầm làm mất hiệu lực các release đã ghim hoặc thao tác rollback.

Các cấu hình được nhập (imported) giữ nguyên namespace runtime của chúng. Trạng thái triển khai liên kết namespace đó với dự án/stack chuẩn tắc và chọn bản ghi mới nhất. Các bản ghi xung đột hoặc dấu thời gian không hợp lệ vẫn giữ nguyên sự không chắc chắn một cách rõ ràng; không cần đăng ký thêm dự án nào.

Điểm đầu vào an toàn cho trình duyệt `@omnitron-dev/omnitron/release-reading` xuất ra `readReleaseDeploymentState`, `stackDeploymentHistory` và `readSourcePublication` cho các client khác. Nó kết hợp các API stack và kiểm toán hiện có mà không cấp phát (provisioning), khởi động, dừng hoặc triển khai bất cứ thứ gì.

## Định danh dependency {#dependency-identity}

Để phát triển SDK cục bộ, hãy chạy `omnitron sdk init` để cài đặt hoặc nâng cấp pnpm hook được quản lý. Các phần ghi đè (override) tương đối `file:` và `link:` được phân giải từ workspace tiêu thụ trong hồ sơ phát triển, bao gồm cả các transitive dependency. Sử dụng `omnitron sdk registry` cho các package đã xuất bản hoặc `omnitron sdk vendored` cho các tệp lưu trữ đã được commit.

Gói cục bộ (local bundle) mang theo các package của workspace và các ghi đè archive `file:` cục bộ. Nó yêu cầu pnpm cung cấp các ghi đè hiệu lực, xác thực tên package của từng archive, đồng thời ghi lại phiên bản và SHA-256 của nó vào `BUNDLE.json`. Đích đến sẽ cài đặt chính xác các byte đó. Một archive bị thiếu hoặc một archive nằm ngoài workspace nguồn của nó sẽ làm bản build thất bại thay vì âm thầm chọn package đã xuất bản. Bản sao được xác minh lại một lần nữa trước khi hoàn tất gói; việc thay đổi một archive trong quá trình đóng gói sẽ làm bản build thất bại. Nội dung archive, cấu hình phân giải và các lockfile cũng tham gia vào build cache của ứng dụng, bao gồm cả các lần thay thế cùng phiên bản.

Các dependency trực tiếp và optional dependency sử dụng cùng phần ghi đè như các consumer bắc cầu (transitive consumer). Các ghi đè phiên bản từ registry cũng được giữ lại. Các tệp nhị phân đặc thù theo nền tảng được cài đặt trên máy đích; một cây `node_modules` của macOS không bao giờ được sao chép sang Linux. Sau khi xuất bản một dependency lên npm, hãy cập nhật phiên bản và lockfile của nó, xóa ghi đè archive cục bộ và xác minh một lần cài đặt sạch (clean install) trước khi triển khai.

### Xác minh một dependency từ registry {#promoting-a-dependency-from-npm}

Đối với một đợt phát hành phối hợp của Xec hoặc Kysera, hãy so sánh từng phiên bản chính xác với SHA-512 đã lưu của bên xuất bản. Một lần tải lên được chấp nhận, một distribution tag và một tarball có thể tải xuống có thể trở nên khả dụng ở các thời điểm khác nhau. Hãy tải xuống theo tên package và phiên bản chính xác từ một cache mới để sử dụng đúng chỉ mục (index) giống như khi cài đặt. Nếu lần đọc này trả về `ETARGET` sau khi npm đã chấp nhận tải lên, hãy giữ lại biên nhận gốc và thử đọc lại khi chỉ mục registry cập nhật.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.10'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

So sánh SHA-512 của các byte đã tải xuống với cả giá trị toàn vẹn trên registry và biên nhận chuẩn bị. Khi toàn bộ lô khớp nhau, hãy cập nhật đồng thời các manifest và lockfile. Giữ mọi ngoại lệ về độ tuổi phát hành tối thiểu (minimum-release-age) giới hạn trong một phiên bản package chính xác đã được xác minh. Chạy hai bản build từ các bản checkout sạch riêng biệt với cùng tệp thực thi Node, phiên bản pnpm và đích (target). So sánh runtime, các archive ứng dụng và các tài nguyên tĩnh, sau đó kiểm thử quá trình chấp nhận (admission) các archive kết quả đối với runtime đích. Các bản đăng ký release đang hoạt động (live) vẫn tiếp tục tham chiếu đến các digest gốc của chúng.

### Theo dõi quá trình truyền tải từ xa {#following-a-remote-transfer}

Mở **Deployments** trong workspace dự án hoặc chạy `omnitron --json stack progress <project> [stack]`. Mỗi lần khởi động stack từ xa sẽ gán một operation ID cho quá trình cấp phát và phân phối trên các node của nó. Mở rộng **Transfer details** để sao chép ID đó, dấu thời gian hoặc release đã chọn. Hai stack dùng chung một host và một tên ứng dụng sẽ có các quan sát riêng biệt. Báo cáo mới nhất cho từng stack, node và ứng dụng được lưu trong bộ nhớ của controller. Một controller phiên bản cũ hơn có thể cung cấp các báo cáo không có danh tính workspace. Console giữ các báo cáo đó phía sau một điều khiển tường minh. Sử dụng **Audit** để xem các lần khởi động đã được ghi nhận và **Releases** để xem bằng chứng về artifact mà tiến trình đã nạp.

## Kiểm tra hợp lệ các bản checkout mã nguồn được liên kết {#validate-linked-source-checkouts}

Các ứng dụng đang phát triển có thể dùng chung một bản checkout Omnitron anh em (sibling checkout). Trình build release tái tạo bố cục tương đối đó bằng các bản clone sạch từ các commit đã ghim. Công cụ ứng dụng có thể sử dụng cùng quy trình kiểm tra hợp lệ này thông qua điểm đầu vào chỉ dành cho Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Trình lập kế hoạch (planner) từ chối nhiều gốc mã nguồn bên ngoài, các đích không thuộc workspace và các bố cục thoát ra ngoài thư mục build cô lập. Công cụ cũng phải kiểm tra rằng các liên kết đã cài đặt và các package manifest đều tồn tại. Các dependency đã xuất bản không cần bố cục sibling-checkout. Không được thay thế bước kiểm tra hợp lệ này bằng số lượng liên kết được phép: việc thêm một module framework không làm thay đổi việc một bố cục có thể tái tạo được hay không.

## Xác minh hệ thống đã triển khai {#verify-the-deployed-system}

Bản chứng thực ghi lại những gì các probe đã đo lường về một bản phát hành trên một stack được đặt tên.
Việc build thành công đơn thuần không chứng minh rằng ứng dụng đã triển khai hoạt động.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` chuẩn bị các probe riêng của bản phát hành trên node của stack và chạy chúng
dưới deployment lease của stack đó. Dự án cung cấp phần triển khai probe của mình.
Daemon ghi lại kết quả và nguồn gốc xuất xứ của mã nguồn probe.

Thay vào đó, để gửi một kết quả đã được thu thập sẵn:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Sử dụng một chế độ đầu vào: `--on-node` hoặc `--from`. Daemon kiểm tra độ mới
của bản chứng thực so với lịch sử triển khai. Một lỗi probe đã ghi nhận vẫn là
một lỗi; việc lưu trữ kết quả không biến nó thành một gate đạt yêu cầu.

## Di chuyển bản phát hành giữa các máy {#move-a-release-between-machines}

Cấu hình `releaseStore` trong cấu hình daemon và giữ thông tin xác thực của nó
trong vault. Các lệnh truyền tải sử dụng kho lưu trữ artifact:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Lệnh pull kiểm tra bản phát hành nhận được trước khi cung cấp nó ở cục bộ.
`--root <dir>` thay đổi thư mục gốc bản phát hành cục bộ. `push --repair` ghi đè lại các đối tượng
khi phát hiện kho lưu trữ bị hỏng; đây là một thao tác sửa chữa tường minh.

### S3 riêng tư trên một build node {#private-s3-on-a-build-node}

Một S3 bucket có thể phục vụ các builder trên nhiều máy khác nhau. Hãy sử dụng endpoint HTTPS của nó khi các builder có thể kết nối trực tiếp. Đối với dịch vụ MinIO gắn với giao diện loopback, hãy cấu hình builder trên máy chủ lưu trữ bằng endpoint cục bộ của nó. Trên các builder khác, hãy thêm một route SSH tới cùng bucket đó trong cấu hình daemon. Omnitron sử dụng Xec để mở một socket chuyển tiếp riêng tư cho mỗi lần truyền tải. CLI, các build job và Console đều sử dụng cùng một cấu hình.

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

Tài khoản dịch vụ SSH chỉ cần chuyển tiếp cục bộ tới địa chỉ loopback dạng số và cổng đã khai báo. Hãy giới hạn khóa của tài khoản đó vào đúng đích đến này. Giữ cho phiên shell, agent forwarding, PTY và remote forwarding bị vô hiệu hóa. Một khóa riêng tư được mã hóa có thể chỉ định một mục vault trong `ssh.passphrase`. Trước khi bật route, hãy xác minh dấu vân tay của máy chủ SSH thông qua đăng ký node hoặc một kênh đáng tin cậy khác. Khóa S3 kiểm soát quyền truy cập một cách độc lập. Giới hạn quyền ghi vào các đối tượng của dự án tương ứng và chỉ cấp cho quyền đọc quyền truy cập cần thiết để tải các bản phát hành đã xác minh.

Chạy `omnitron release preflight` hoặc mở **Releases → Build a release** để xem đích đến đã cấu hình. Việc kiểm tra này chỉ đọc cấu hình. Hãy xác nhận việc phân phối thực tế bằng cách xuất bản một bản phát hành đã kiểm tra, kéo (pull) nó về một máy chủ khác và so sánh mã băm SHA-256 của chỉ mục. Một route SSH bị đóng sẽ hủy bỏ quá trình truyền tải. Lặp lại thao tác sẽ kiểm tra chỉ mục S3. Các endpoint loopback trên các máy khác nhau trỏ tới các dịch vụ tách biệt trừ khi route được cấu hình. Nâng cấp tất cả các client tham gia trước khi đưa vào cấu hình SSH tùy chọn hoặc ghi các chỉ mục định dạng 2 vào một bucket dùng chung.

Đối với một kho lưu trữ dùng chung, hãy cấp thông tin xác thực ghi độc lập cho tiền tố (prefix) của từng dự án và thông tin xác thực chỉ đọc cho các bên tiêu thụ của dự án đó. Cấp quyền PUT có điều kiện và GET cho các writer trên các đối tượng của dự án họ. Giữ danh tính quản trị trên máy chủ lưu trữ. Xác thực quyền truy cập bằng một bản phát hành giả lập trước khi gán profile làm việc. Một reader phải không thể ghi, một builder phải không thể ghi vào tiền tố của dự án khác, và một yêu cầu GET ẩn danh tới một chỉ mục đã biết phải thất bại. So sánh digest thực tế của chỉ mục và các byte của tệp lưu trữ sau khi pull trên từng máy chủ tham gia và sau một lần truyền tải bị gián đoạn.

Một tài khoản OpenSSH chỉ dùng để chuyển tiếp có thể sử dụng `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` và `MaxSessions 0`. Vô hiệu hóa chuyển tiếp Unix-socket và chuyển tiếp ngược, agent forwarding, X11 và cấp phát PTY cho tài khoản này. Cấp một khóa riêng cho mỗi node và đảm bảo tài khoản có thể đọc được các khóa công khai được ủy quyền. Xác nhận chính sách `sshd -T -C` đang có hiệu lực và kiểm thử cả đích được phép lẫn đích bị từ chối. Lưu giữ thông tin xác thực SSH và thông tin xác thực S3 trong vault của từng node tương ứng.

Kiểm tra hỗ trợ bảo mật của máy chủ S3 cũng như khả năng tương thích của nó với các thao tác ghi có điều kiện. Image MinIO Community đã lưu trữ từ tháng 9 năm 2025 chấp nhận các lượt ghi có unsigned-trailer giả mạo trong các điều kiện được nêu trong thông báo bảo mật của nhà cung cấp. Một bucket bị cô lập và mạng riêng tư không xác minh chữ ký của yêu cầu. [Thông báo bảo mật MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Giữ lại các artifact có thể khôi phục {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Nếu không có `--yes`, lệnh prune sẽ báo cáo những gì nó sẽ xóa. Việc dọn dẹp được áp dụng sẽ bảo vệ
các bản phát hành được nêu tên trong các bản ghi triển khai mới nhất. Nếu lịch sử đó không khả dụng
hoặc một bản phát hành được ghi lại không có danh tính, thao tác dọn dẹp áp dụng thông thường sẽ từ chối thực thi. Sự
bảo vệ này không chứng thực danh tính tiến trình hiện tại; hãy giữ lại một cách tường minh các artifact khôi phục
và điều tra các lần triển khai ngoài luồng trước khi xóa.

Việc giữ lại một artifact chỉ là một phần của quá trình khôi phục. Một ứng dụng trước đó
vẫn phải tương thích với schema hiện tại. Xem
[Mức độ sẵn sàng cho production](../deployment/production-readiness.md).

## Tích hợp công cụ dự án {#project-tool-integration}

Các probe đặc thù của ứng dụng và các công cụ tài khoản thuộc về kho mã nguồn của
ứng dụng. Omnitron cung cấp lớp truyền tải node, điều phối triển khai và
địa chỉ container.

Môi trường container sử dụng `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` và `<PROJECT>_GATEWAY_CONTAINER`. Không gian tên
bắt nguồn từ tên dự án đã đăng ký, viết hoa và thay thế các dấu câu
bằng dấu gạch dưới. Các giá trị sử dụng tiền tố container thực tế của stack. Do đó, một dự án
có tên `sample` sẽ nhận `SAMPLE_PG_CONTAINER`, ngay cả khi các container của nó
sử dụng một tiền tố tùy chỉnh.

Giao ước này cho phép một ứng dụng riêng tư duy trì vai trò là môi trường kiểm thử tích hợp
mà không biến danh tính của nó thành một phần của framework.

Các công cụ TypeScript phía operator có thể import `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` và
`StackInfrastructureManager` từ `@omnitron-dev/omnitron/operations`.
Đây là một điểm vào dành cho server/CLI: hãy giữ nó tách khỏi các bundle trình duyệt và để
daemon lưu giữ thông tin xác thực truyền tải trong vault của nó. CLI thông thường và các pipeline của Console
vẫn là giao diện để chạy và theo dõi các lần triển khai.

### Xác minh biên nhận triển khai {#deployment-target}

Một Pipeline có thể hoàn tất thành công sau khi chuẩn bị một bản build. Để biết liệu nó
có đồng thời kích hoạt ứng dụng dự kiến hay không, hãy kiểm tra riêng biệt đích đã lưu và
biên nhận thực thi. Các hàm trợ giúp trong
`@omnitron-dev/omnitron/deployment-target` trả lời ba câu hỏi.

| Câu hỏi | Kiểm tra |
| --- | --- |
| Đây có phải route dự kiến không? | `registeredDeploymentTarget` đọc `OMNITRON_DEPLOYMENT_TARGET` từ một bước Xec vô điều kiện duy nhất không có thử lại hoặc phụ thuộc. Đích này ràng buộc dự án, stack, node ID, commit của operator, bản sửa đổi và digest của artifact. Node phải khớp với bước đó. |
| Đây có phải yêu cầu đã được xem xét không? | `matchesDeploymentRequest` so sánh ID của lần chạy và Pipeline, bản sửa đổi định nghĩa kỳ vọng, đích và digest xem xét tùy chọn. Một lần chạy có tham số hóa không thể đủ điều kiện. |
| Nó có báo cáo đã kích hoạt không? | `deploymentConfirmed` yêu cầu thành công cho cả lần chạy lẫn bước Xec đơn lẻ đó, mã thoát bằng 0 và dòng JSON cuối cùng chỉ chứa `status: "confirmed"` cùng `deployment` khớp. |

Sử dụng `checkedDeploymentCatalog` trên hai kết quả đầu tiên của quá trình khám phá theo phạm vi.
Nó loại bỏ các hàng không liên quan từ các controller cũ hơn vốn bỏ qua phạm vi.
Một route đã lưu không cấp bất kỳ quyền hạn nào. Đối với trạng thái tiến trình hiện tại, hãy theo dõi
[bản phát hành đang chạy](#understand-what-is-built-and-what-is-running).

## Tham chiếu lệnh {#command-reference}

| Lệnh | Mục đích |
| --- | --- |
| `omnitron release build <project>` | Build các commit dự án và runtime đã được ghim |
| `omnitron release list` | Liệt kê các artifact của controller và lịch sử triển khai đã ghi nhận |
| `omnitron release status <project>` | Quan sát vị trí đặt stack, trạng thái tiến trình và lịch sử triển khai tách biệt |
| `omnitron release show <id>` | Kiểm tra chi tiết các commit, gate và artifact |
| `omnitron release attest <id>` | Ghi lại kết quả probe cho một stack |
| `omnitron release push <id>` | Tải lên kho lưu trữ artifact đã cấu hình |
| `omnitron release pull <id>` | Tải về và xác minh một bản phát hành đã lưu trữ |
| `omnitron release prune` | Xem trước hoặc áp dụng chính sách lưu giữ |

Sử dụng `--help` trên một lệnh để xem bộ tùy chọn đầy đủ của lệnh đó.

## Chuẩn bị mà không làm hỏng bản phát hành đang chạy {#prepare-without-damaging-the-running-release}

Quá trình cài đặt ứng dụng từ xa sử dụng một thư mục riêng biệt được định danh bằng phiên bản gói và mã băm artifact. Việc cài đặt lại một phiên bản gói không xóa thư mục đang chạy hiện tại. Nếu quá trình truyền tải, xác thực tệp lưu trữ hoặc kiểm tra đích thất bại, các tệp ứng dụng hiện có vẫn được giữ nguyên tại chỗ. Các bản phát hành đã kiểm tra không bao giờ cài đặt gói ngay khi nhận. Đường dẫn gói phát triển kế thừa tường minh có các bước kiểm tra cài đặt và engine riêng biệt; đó không phải là phương án dự phòng cho một bản phát hành đã kiểm tra bị từ chối.

Biên nhận cài đặt ghi lại SDK ứng dụng và payload không thay đổi, danh tính producer và consumer, đích thực thi chính xác và liên kết chủ sở hữu vật lý. Việc tái sử dụng biên nhận của chủ sở hữu khác bị từ chối ngay cả khi các byte SDK của nó khớp nhau. Quá trình chuẩn bị không đánh giá module ứng dụng. Một mục đã cài đặt phải vượt qua bước kiểm tra biên nhận trước khi thực hiện kiểm tra nội bộ khởi động hoặc chạy script; một biên nhận bị thiếu hoặc bị sửa đổi không thể âm thầm biến nó thành ứng dụng phát triển.

Đối với mỗi node, tất cả các artifact được chọn phải được cài đặt và migrate thành công trước khi công bố các định nghĩa khởi động mới. Nếu một quá trình chuẩn bị thất bại, không có ứng viên nào trên node đó được kích hoạt. Các lượt migration thành công trước đó có thể đã được commit: đây không phải là một transaction trải dài qua nhiều cơ sở dữ liệu ứng dụng. Hãy sử dụng các thay đổi schema tương thích ngược và các bản sao lưu cơ sở dữ liệu đã được xác minh.

Quá trình công bố giữ nguyên định nghĩa của các ứng dụng nằm ngoài đợt triển khai được chọn, cập nhật các đường dẫn phát hành của hợp đồng nâng cấp máy chủ tường minh trong khi vẫn giữ lại các hook của nó, và ghi các tệp khởi động riêng tư thông qua cơ chế thay thế tệp nguyên tử. Một bản chụp đăng ký riêng tư trên node hỗ trợ khôi phục cấu hình trước đó sau khi công bố hoặc đăng ký thất bại. Quá trình công bố nhiều tệp có thể bị gián đoạn; bước kiểm tra trước khi nâng cấp máy chủ từ chối cấu hình không nhất quán. Bản thân việc khôi phục cấu hình không chứng minh rằng các tiến trình đang chạy đã được khôi phục; hãy kiểm tra tình trạng ứng dụng và kết quả triển khai.

### Xây dựng trước bản checkout đang chạy {#published-source}

Giả sử một bản checkout sạch đã đăng ký cần giữ nguyên ở bản sửa đổi A trong khi nhánh đã công bố của nó đã sẵn sàng cho bản sửa đổi B. Đối với một thao tác `xec update stack-auto`, hãy đặt một đối tượng `publishedSource` bên dưới `builder` trong một chính sách riêng tư tách biệt. Đối tượng này nhận chính xác ba trường.

| Trường | Bằng chứng bắt buộc |
| --- | --- |
| `localCommit` | Mã SHA đầy đủ của A. Nhánh đang checkout, tham chiếu nhánh cục bộ của nó và HEAD phải khớp nhau. |
| `commit` | Mã SHA đầy đủ của B, một commit khác là hậu duệ của A. Tham chiếu theo dõi từ xa cục bộ và nhánh được công bố bởi remote đều phải trỏ đến B. |
| `remoteSha256` | Mã SHA-256 chữ thường của URL fetch đã được phê duyệt, không có ký tự xuống dòng ở cuối. Remote phải có một URL fetch và một URL push giống hệt nhau. |

Bên phát hành tạo một bản chụp sạch từ tham chiếu theo dõi đã được xác minh, giữ nguyên bản checkout đã đăng ký và các phần phụ thuộc của nó tại chỗ. Bất kỳ thay đổi nào đối với một trong hai bản sửa đổi hoặc remote trước khi điều phối đều sẽ chặn bản cập nhật. Hãy giữ nguyên cùng một chính sách cho quá trình xem xét, chuẩn bị, kích hoạt và đối soát sau khi mất phản hồi. Một thay đổi nhánh sau đó không thể cho bạn biết thao tác đã điều phối có chạy hay không. Hãy kiểm tra biên nhận của nó trước khi đưa ra quyết định khác.

Chế độ này loại trừ `--watch`. Bỏ qua `publishedSource` để theo dõi nhánh cục bộ. Đối với việc bàn giao backend, hãy xác minh riêng mọi [biên nhận mount lịch sử](./backend-handoff.md#historical-mounts).

### Kiểm thử chọn lọc, bản dựng bên phát hành và gói ngoại tuyến {#selective-tests-and-issuer-builds}

- **Xem trước và thực thi kiểm thử chọn lọc:** xem trước các cổng kiểm thử mà một bản dựng sẽ chạy tại một bản sửa đổi được ghim trước khi bắt đầu:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (việc truyền `--test-scope <digest>` được trả về sẽ ràng buộc bản dựng với lựa chọn chính xác đó; lưu ý rằng các bản clone nông không có lịch sử `--test-base` không thể chứng minh tập bị ảnh hưởng). Các dự án triển khai cổng chọn lọc sẽ cung cấp `scripts/gates.mjs --only=...`. Các stack nhập artifact từ producer cũng có thể thực thi `release.requiredProducerGates` trong `StackReleaseRequirements`.
- **Bản dựng bên phát hành và gói registry ngoại tuyến:** ủy quyền việc dựng bản phát hành cho một node phát hành đã đăng ký bằng lệnh `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (hoặc kiểm tra kế hoạch dựng bằng `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Đối với các bản dựng trên node phát hành Linux x64 không có quyền truy cập registry trực tiếp, hãy cung cấp một mirror ngoại tuyến đã được xác minh qua `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Xác minh cây con web ngoại tuyến và `sourceStamp` native:**
  `inspectReleaseArtifact` xác minh cả `subtree: { directory, manifestSha256, artifactSha256 }`
  đối với các bản dựng web tĩnh và `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) đối với các artifact native.
- **Áp dụng SDK nội bộ hóa và chuẩn bị khôi phục:** nội bộ hóa một bản sửa đổi Omnitron sạch
  bằng `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  và áp dụng qua `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Trước khi chuyển một consumer stack sang bản phát hành registry SDK mới, hãy chuẩn bị
  bản chụp khôi phục của nó bằng `omnitron sdk registry --prepare <candidate> --previous <checkout> --check`.

### Nhóm tài nguyên tĩnh bất biến {#immutable-static-asset-pools}

Để ngăn ngừa lỗi `ChunkLoadError` khi người dùng giữ các tab đang mở qua các lần triển khai frontend, hãy giữ lại các tài nguyên đã băm trước đó trong nhóm tài nguyên bất biến của máy chủ tại `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json
```

Mỗi yêu cầu khai báo chủ sở hữu `(project, stack, app)` và một manifest SHA-256 cho toàn bộ thư mục. Quá trình công bố sẽ từ chối các xung đột URL có byte khác nhau, ghi lại một manifest đang chờ bền vững để phục hồi sau sự cố, và trả về phản hồi `404` thực sự với `Cache-Control: no-store` cho các tài nguyên không tồn tại (không bao giờ trả về HTML dự phòng của SPA). Các script triển khai phía máy chủ có thể sử dụng `RemoteDeployer.carryPreviousBuildForward` (theo phạm vi chủ sở hữu), `immutableAssetsRoot(owner)` và `publishLocalAssets` từ `@omnitron-dev/omnitron/operations`.

### Chuẩn bị sẵn gateway trong khi trang cũ vẫn phục vụ lưu lượng {#prepare-gateway}

Đối với một gateway trực tiếp, hãy yêu cầu chuẩn bị sẵn trong lần phân phối tệp **đầu tiên**. Từ một bản checkout của controller đã được dựng kèm chính sách ứng dụng đã xem xét, hãy dừng lại ở bước chuẩn bị để kiểm tra kết quả trước khi chuyển đổi.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Quá trình chuẩn bị xác minh cây thư mục ứng viên trong khi trang gốc vẫn đang hoạt động trực tiếp. Một bước chuẩn bị đã tồn tại sẽ giữ nguyên các đầu vào ban đầu của nó. Khi kích hoạt, quá trình chuyển đổi `preserve` sẽ kiểm tra hạ tầng đang chạy cùng cây thư mục nguồn và đích đã xem xét. Việc quay lui cũng kiểm tra thế hệ được chọn.

Nếu bản phát hành thay đổi một module OpenResty hiện có, cả hai bên đều phải hỗ trợ `--stage-gateway-lua`. Hãy đưa tùy chọn này vào cùng với `--stage-direct-gateway` trong lần chuẩn bị đầu tiên. Chỉ một tệp thông thường `lua/<name>.lua` với chế độ `0644` được phép thay đổi trong cây thư mục đã mount. Thư mục phải tiếp tục được mount ở chế độ chỉ đọc trong cùng container gateway đó.

Trong khoảng dừng được giữ lại, bên nhận xác minh các byte đã mount, kiểm tra cấu hình và cho phép tải lại một lần sau khi xác thực. Hệ thống phải quan sát thấy các worker thay thế ổn định dưới cùng một tiến trình chủ. Nếu thiếu phản hồi hoặc các worker bị lệch trạng thái, hãy giữ nguyên cả hai bản dựng, bản ghi dừng và nhật ký của bên nhận. Đối soát thao tác trước khi thực hiện hành động khác. Không lặp lại việc tải lại.

Nếu một lần tải lên gateway trực tiếp bị từ chối trước khi công bố, CLI bên nhận sẽ thoát với mã `GATEWAY_UPLOAD_REFUSED` và bảo toàn nhật ký bên nhận mà không sửa đổi bộ chọn đang chạy hay các ứng dụng đang hoạt động. Cả controller và CLI bên nhận đều có thể xem xét một lần thử lại chỉ dành cho nội dung tĩnh:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Bỏ qua `--stage-direct-gateway` và `--stage-gateway-lua` khi xem xét và thử lại; Xec khôi phục các đầu vào chuẩn bị ban đầu từ nhật ký chuẩn bị. Quá trình xem xét xác minh yêu cầu ban đầu, cả hai cây ứng dụng đã cài đặt trên bên nhận, bộ chọn đang chạy và bằng chứng từ chối (giao thức 1 kiểm tra một bản tải lên bị từ chối còn nguyên vẹn khớp kích thước tệp lưu trữ và SHA-256; giao thức 2 xác minh niêm phong từ chối có kiểu dữ liệu). Việc thử lại chỉ chuẩn bị sẵn cây tĩnh mà không cài đặt lại ứng dụng, không chuyển đổi bộ chọn hay tải lại gateway.

Đối với stack làm việc cục bộ có các container được giữ lại, hãy xem [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) để xem xét và chứng thực một thay đổi `lua/*.lua` cục bộ đối chiếu với các commit Git và các tệp đang được mount trực tiếp. Sau khi khởi động nguội trên một stack cục bộ đã tắt mà không có trình giám sát hạ tầng đang hoạt động, trước tiên hãy xem xét các container được giữ lại bằng lệnh `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (lệnh này đánh dấu `coldGateway: true` và yêu cầu `--review <digest>` tường minh để ghi lại `retainedGatewaySha256`), sau đó chạy `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`. Việc xác nhận gateway nguội vẫn giữ các ứng dụng ở trạng thái dừng (`savedStart: null`, `launch: "separate-review-required"`) và không cấp phép khởi chạy, cập nhật SDK, sao lưu hay migration cơ sở dữ liệu.

`omnitron fleet publish-assets` giữ lại riêng các tài nguyên công khai bất biến. Hãy chọn một node ID hoặc `--local` và cung cấp `--request` kèm chủ sở hữu và danh sách nguồn đã ghim. Biên nhận báo cáo các tệp đã thêm và tái sử dụng. Điều này giúp các chunk đã băm cũ vẫn khả dụng cho trình duyệt qua các lần chuyển đổi.

Giao thức triển khai sử dụng các lệnh bên nhận ẩn chạy dưới tài khoản dịch vụ đã đăng ký với bộ mô tả tệp lưu trữ riêng tư quyền `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, giới hạn 512 MiB) và kiểm tra danh tính bộ mô tả trước khi công bố: `omnitron fleet verify-published` xác minh cả hai cây ứng dụng đã cài đặt và bằng chứng chủ sở hữu, `omnitron fleet probe-static` kiểm tra tài khoản dịch vụ và thư mục khóa riêng tư, `omnitron fleet receive-static` truyền luồng và xác thực tệp lưu trữ qua stdin, `omnitron fleet review-static` kiểm tra bằng chứng từ chối ở chế độ chỉ đọc, `omnitron fleet select-static` kiểm tra hoặc chuyển đổi bộ chọn trực tiếp, và `omnitron fleet gateway-operation` xử lý một bản công bố đã được phê duyệt. Hãy chạy quy trình triển khai đã được xem xét thay vì gọi thủ công các worker này. Xem [hướng dẫn nâng cấp máy chủ](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/HOST-UPGRADES.md).

Đối với các lượt migration PostgreSQL bổ sung đòi hỏi phải chuẩn bị sẵn một bản phát hành quay lui tương thích cùng SDK (`xec recovery-handlers`), xác minh các chương trình migration registry lịch sử (`reviewRegistryCliRelease`) và điều phối một chủ sở hữu dữ liệu PostgreSQL đã đăng ký (`xec migrate-release`), hãy xem [Các lượt migration PostgreSQL bổ sung đã được xem xét](./migrations.md#reviewed-additive-postgres-migrations).

### Xác minh lần khởi động daemon tiếp theo {#verify-daemon-startup}

Trước một lần nâng cấp daemon có kiểm soát, Omnitron so sánh danh sách đang phục vụ với cấu hình mà một daemon mới sẽ nạp từ đĩa. Các ứng dụng bị thiếu hoặc đường dẫn phát hành cũ sẽ làm bước kiểm tra trước thất bại trước khi dừng daemon. Tệp thực thi Node thực tế của một daemon được fork sẽ được ghi nhận và tái sử dụng cho lần khởi động lại có kiểm soát mà không làm thay đổi liên kết Node toàn cục của máy chủ. Các lần nâng cấp systemd vẫn giữ nguyên liên kết runtime của unit đã ghi nhận. Các bước kiểm tra tình trạng riêng của từng ứng dụng phải đạt sau khi khôi phục.

Các node mới chưa có runtime sẽ mặc định sử dụng Node 22.23.4. Các runtime hiện có không bị thay thế trên toàn cục bởi một đợt triển khai. Hãy kiểm tra tính tương thích engine của ứng dụng và sử dụng cấu hình runtime hoặc supervisor được giới hạn phạm vi tường minh khi nâng cấp một máy chủ đang chạy phần mềm khác.
