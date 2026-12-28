---
id: "vi/omnitron/releases"
slug: "/vi/docs/omnitron/releases"
title: "Phát hành và xác minh"
description: "Build từ các commit dự án và runtime đã ghim, xác minh tạo phẩm, chứng thực trên stack và duy trì đường dẫn khôi phục."
locale: "vi"
canonicalId: "omnitron/releases"
canonicalSha256: "5f0f087436352d88"
---

# Phát hành và xác minh {#releases-and-verification}

`omnitron release` tách biệt việc build tạo phẩm khỏi việc triển khai nó. Một bản phát hành ghi lại **commit dự án** và **commit Omnitron** được dùng để build các ứng dụng của mình. Quá trình build chạy trong các bản sao sạch và lưu trữ các gate, tạo phẩm cùng manifest của nó.

## Phát triển SDK cục bộ và triển khai qua registry {#local-sdk-development-and-registry-deployments}

[Cấu hình registry](../getting-started/package-registry.md#project) cho workspace của bạn. Cung cấp cho build runner một quyền đọc riêng biệt. Xác minh các phiên bản đã ghim có sẵn trước khi tạo bản phát hành.

Commit các phiên bản nền tảng chính xác trong pnpm catalog của bạn và lockfile registry kết quả. Với một bản checkout framework cục bộ, `omnitron sdk init` chuẩn bị một pnpm hook nhỏ cho repository tiêu thụ. Hãy commit hook đó cùng lockfile đã cập nhật của nó. Dừng các ứng dụng trong working-tree trước khi chuyển đổi các dependency đã cài đặt của chúng. Từ workspace tiêu thụ:

```sh
omnitron sdk dev /work/framework --stack dev
```

Lệnh này build các package đã chọn và xác minh độ phân giải vật lý của chúng trên các importer trong workspace. Một profile riêng tư nằm dưới `.omnitron/dev-sdk` cung cấp các ghi đè cục bộ và khóa pnpm cho các lần cài đặt thông thường, lệnh kiểm thử và IDE. Giữ lệnh này tiếp tục chạy trong khi chỉnh sửa nền tảng. Nó theo dõi các thay đổi mã nguồn, chờ quá trình build thành công, sau đó làm mới các ứng dụng đang trực tuyến bị ảnh hưởng mà có chính sách watch được bật trong stack cục bộ được chỉ định. Một frontend Vite có thể phục vụ các module đã build của các package được chọn thông qua đường dẫn HMR thông thường của nó. Bỏ qua `--stack` để tự quản lý việc tải lại ứng dụng. Dùng `--no-watch` để cài đặt riêng profile. Tiếp tục bằng `omnitron sdk dev --stack dev`. Lựa chọn đã lưu vẫn được giữ nguyên, nhưng watcher là một tiến trình foreground: nó sẽ dừng khi lệnh đó thoát.

Việc thay đổi lựa chọn trước tiên sẽ giữ lại bản cài đặt dependency hiện tại và các đầu ra build trong `OMNITRON_DEV_CACHE`. Bản sao khôi phục này tách biệt với các bản sao lưu cơ sở dữ liệu ứng dụng: nó cho phép `sdk recover` khôi phục chính xác từng byte SDK trước đó mà không cần build lại hay phân giải dependency một lần nữa. Đặt cache trên một phân vùng phát triển có đủ dung lượng cho số byte giữ lại được báo cáo. Một lần build lại one-shot tường minh hoặc lần khởi động đã được xem xét cũng giữ lại một bản sao khôi phục khi lựa chọn đó đã đang hoạt động. Một lần trúng cache Turbo vẫn có thể thay thế các tệp trong thư mục đầu ra.

Từ Omnitron 0.4.13, mỗi dòng tiến trình SDK nêu tên giai đoạn tiếp theo và cung cấp thời lượng của giai đoạn đã hoàn thành cùng với tổng thời gian đã trôi qua. Giai đoạn kiểm kê đo lường các tệp đã chọn. Giai đoạn lưu giữ sao chép chúng và kiểm tra các bản sao. Giai đoạn xác minh kiểm tra lại các tệp gốc và lưu bằng chứng khôi phục. Số MiB được báo cáo bao gồm các dependency và các đầu ra được tạo ra.

Các thao tác đọc tệp, kiểm tra đầu vào và sao chép độc lập chạy với mức độ đồng thời có giới hạn. Bằng chứng ghi lại nội dung, mode và các symbolic link theo thứ tự tất định. Nếu việc sao chép thất bại, tất cả các tiến trình ghi đang hoạt động sẽ hoàn tất trước khi thư mục staging riêng tư bị xóa. Quá trình khôi phục từ chối các chỉnh sửa từ bên ngoài hoặc một lượt ghi bị gián đoạn không thể xác định quyền sở hữu. Hãy dừng các bên tiêu thụ mã nguồn trước khi khôi phục; hết thời gian chờ không phải là bằng chứng cho thấy một tiến trình ghi cũ đã dừng.

Đối với một stack working-tree đã được dừng có chủ đích, trước tiên hãy xác nhận rằng lần dừng cuối cùng của nó đã giữ lại hạ tầng. Lấy một bản xem xét khởi động mới trên trạng thái đã dừng đó, sau đó cung cấp digest của nó cho SDK watcher:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Watcher sẽ build SDK và yêu cầu một lần khởi động cho lần dừng đó. Các thế hệ ứng dụng được xác nhận đầu tiên sẽ thiết lập các biên nhận SDK. Nếu phản hồi bị mất, hãy kiểm tra trạng thái được báo cáo trước khi thử lại. Các ứng dụng tự quản lý HMR (`watch: false`) được báo cáo riêng. Thêm `--no-watch` cho một lần khởi động đã được xem xét duy nhất.

`omnitron --json sdk status` báo cáo nguồn gốc đang hoạt động và số lượng import đã xác minh. Thêm `--stack dev` để kiểm tra các biên nhận hiện có so với các thế hệ hiện tại của chủ sở hữu.
Sau khi dừng các ứng dụng sử dụng dev SDK, hãy chọn lệnh khớp với bản phân phối trong lockfile của dự án.

| Bản phân phối của dự án | Quay lại từ môi trường phát triển | Xác minh |
| --- | --- | --- |
| Các package npm | `omnitron sdk registry` | Các phiên bản đã cài đặt và mã SHA-512 khớp với lockfile registry đóng băng. |
| Các kho lưu trữ SDK đã commit | `omnitron sdk vendored` | Các Git blob của kho lưu trữ, mã băm lockfile, các tệp package đã cài đặt và các dependency bắc cầu của framework khớp nhau. |

Đặt `omnitron.release.frameworkInput` trong manifest package gốc thành `"registry"` hoặc `"vendored"` để yêu cầu đầu vào đó cho các bản build phát hành. Đối với bản phát hành vendored, hãy cung cấp đầy đủ revision của framework bằng `--omni-commit` và repository mã nguồn để tái tạo. Trình build kiểm tra các kho lưu trữ trước khi cài đặt dự án. Sử dụng `omnitron sdk recover` nếu quá trình chuyển đổi bản phân phối bị gián đoạn.

## Build lại một tạo phẩm {#rebuilding-an-artifact}

Một bản build có mục tiêu phân giải cùng các tên stack như daemon. Nó đọc `omnitron.stacks.json` từ thư mục đã đăng ký trong bản checkout sạch, sau đó áp dụng các khai báo từ tệp ecosystem với quyền ưu tiên khi xảy ra trùng tên. Việc lựa chọn tạo phẩm, các chương trình di trú cơ sở dữ liệu và tệp tĩnh gateway đều sử dụng bản đồ đã phân giải đó. Một tệp stack không hợp lệ sẽ làm dừng quá trình build.

Đăng ký thư mục chứa cấu hình ecosystem. Trình build sao chép toàn bộ repository tại commit đã chọn và đọc cấu hình này từ đường dẫn đã đăng ký của nó. Bắt đầu từ đó, nó tìm tệp `pnpm-lock.yaml` đã commit gần nhất hướng lên thư mục gốc của repository. Thư mục của lockfile đó sở hữu việc cài đặt dependency, build workspace và các gate. Một cấu hình lồng nhau có thể dùng chung lockfile của monorepo. Manifest ghi lại đường dẫn tương đối của nó trong `project.directory`.

Khai báo `@omnitron-dev/titan` là một runtime dependency của mọi ứng dụng bootstrap. Trong quá trình đóng gói, trình build phân giải điểm đầu vào công khai của nó bên trong đồ thị ứng dụng đã cài đặt. Một dependency Titan chỉ được cung cấp bởi workspace cha sẽ không vượt qua kiểm tra này trước khi kho lưu trữ được ghi.

Build từ các commit sạch của dự án và framework cùng với các lockfile đã check-in và trình quản lý package đã ghim của chúng. Dấu thời gian build trong một package framework sạch là thời gian commit; bản ghi phát hành ghi lại thời điểm quá trình build thực sự chạy. Một bản xuất mã nguồn không có siêu dữ liệu Git có thể cung cấp `SOURCE_DATE_EPOCH` tính bằng số giây Unix nguyên cho dấu thời gian build. CI so sánh mã SHA-256 của hai kho lưu trữ được biên dịch và đóng gói độc lập và xác minh rằng việc thay đổi nội dung tệp hoặc quyền thực thi sẽ làm thay đổi mã băm.

Các mã băm kho lưu trữ bằng nhau xác định các byte được phân phối. Tự thân chúng không xác định một tiến trình đang chạy, hay chứng minh rằng các native dependency được build cho macOS sẽ chạy được trên Linux. Hãy sử dụng biên nhận khởi chạy và runtime của máy đích khi kiểm tra một stack.

### Chọn nơi lưu trữ build {#choose-build-storage}

Trình build native, danh mục phát hành, kiểm tra tạo phẩm và dọn dẹp đều dùng chung `OMNITRON_RELEASES_DIR`. Nếu không có biến này, các bản phát hành nằm trong `$OMNITRON_HOME/releases` (mặc định: `~/.omnitron/releases`). Đặt biến này trong môi trường của cả controller và CLI để đặt các bản checkout mã nguồn, dependency build đã cài đặt, nhật ký và tạo phẩm trên một ổ đĩa chuyên dụng.

Tạo các thư mục trên một ổ đĩa build đã gắn kết trước. Ví dụ:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Thư mục phát hành phải là đường dẫn tuyệt đối và đã tồn tại. Một ổ đĩa không khả dụng sẽ làm thao tác thất bại; Omnitron không tạo đường dẫn gắn kết thay thế hoặc dự phòng về đĩa hệ thống. Các đầu ra build tạm thời sử dụng một thư mục riêng tư duy nhất dưới thư mục gốc tạm thời của hệ điều hành (`TMPDIR` trên macOS/Linux, `TEMP`/`TMP` trên Windows). Mỗi tiến trình con nhận thư mục riêng tư đó; việc hoàn tất bình thường, thất bại và hủy bỏ đều xóa nó đi. Việc kết thúc đột ngột tiến trình build có thể để lại dữ liệu nháp. Giữ đường dẫn thư mục gốc tạm thời ngắn khi các bài kiểm thử tạo Unix socket. `--keep-source` giữ lại các bản checkout mã nguồn, nhưng không giữ các tệp tạm thời.

Việc lựa chọn bộ lưu trữ thuộc về máy chủ. Các ghi đè môi trường theo từng lần build không thể thay đổi các đường dẫn này. Thay đổi thư mục không tự di chuyển danh mục hiện có: hãy bảo toàn các tạo phẩm và đăng ký của nó, đồng thời phối hợp mọi việc di dời với các bản build và triển khai đang hoạt động. Một controller đang chạy phải nhận cùng thiết lập đó thông qua quá trình kích hoạt thông thường đã được xem xét.

### Thẩm định một bản sao làm việc riêng biệt {#qualify-a-separate-working-copy}

Cài đặt các dependency trong mỗi bản checkout bằng phiên bản Node mục tiêu và phiên bản pnpm đã được dự án ghim. Giữ `verifyDepsBeforeRun: error`. Một symlink trỏ tới toàn bộ `node_modules` của bản checkout khác cũng tái sử dụng trạng thái workspace và các liên kết của bản checkout đó; chỉ riêng việc khớp lockfile không làm cho nó trở thành bản cài đặt của bản checkout này. Thay vào đó, hãy dùng chung [kho lưu trữ định địa chỉ theo nội dung](https://pnpm.io/symlinked-node-modules-structure) của trình quản lý package. Trên một bản checkout mới, chạy các bước kiểm tra đã khai báo của dự án như bình thường:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Sử dụng `--offline` cho việc cài đặt khi kho lưu trữ đã chứa mọi package bắt buộc. Một package bị thiếu là một điều kiện tiên quyết thất bại. Giữ nguyên lockfile, kiểm tra tính toàn vẹn kho lưu trữ và các script build được phép. Việc chạy trực tiếp tệp nhị phân kiểm thử bên dưới có thể giúp chẩn đoán lỗi, nhưng không chứng minh rằng điểm đầu vào thông thường của trình quản lý package đã vượt qua. Các native dependency phải khớp với Node, hệ điều hành và kiến trúc đã chọn.

Các kiểm tra trên bản sao làm việc bao phủ các tệp hiện diện trong lần chạy đó. Đối với một bản phát hành, hãy commit mã nguồn dự định và sử dụng trình build hiện có. Nó tạo các bản sao mới, cài đặt từ lockfile đóng băng và ghi lại các gate cùng tạo phẩm đã khai báo. Đối với các kho lưu trữ framework vendored, hãy cung cấp đầy đủ revision mã nguồn của chúng và một repository cục bộ chứa nó; trình build sẽ tái tạo và xác minh các byte của chúng. Quá trình tái tạo thực thi `pnpm run build` đã khai báo của framework, bao gồm mọi bước sinh mã/khai báo phụ trợ, với việc đọc cache Turbo bị vô hiệu hóa. Nó không thay thế bằng một danh sách tác vụ từng phần. Kết quả phải khớp với mã SHA-512 của mọi kho lưu trữ đã commit trước khi chạy cài đặt ứng dụng hoặc các gate. Một repository Git cục bộ là nguồn được hỗ trợ và không yêu cầu push.

Các bản build package SDK hiện tại phân giải trình biên dịch từ lockfile của workspace. Đối với SDK cũ trước đây, hãy giữ các công cụ build mà revision đó yêu cầu trên `PATH` của trình build cô lập. Nếu các script build của nó gọi `npx`, hãy bao gồm npm CLI đi kèm với bản phân phối Node.js đã ghim. Chạy bản build đã khai báo của package trong cùng image, với cùng `PATH` và chính sách mạng, trước khi thẩm định bản phát hành đầy đủ. Biên nhận của bản build đầy đủ xác định các tạo phẩm kết quả.

Một thư mục controller cô lập giúp tách các đăng ký và đầu ra thẩm định khỏi registry của controller đang chạy. Tạo một thư mục mới cho lần thử nghiệm, để daemon của nó ở trạng thái dừng, và dùng cùng thư mục đó cho cả hai lệnh:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Đăng ký thư mục chứa `omnitron.config.ts`, thư mục này có thể nằm lồng nhau trong một monorepo. Khai báo các gate thông qua `omnitron.release.gates` trong `package.json` của workspace hoặc tệp `scripts/gates.mjs` hiện có của nó, tuyệt đối không dùng cả hai. Nếu không có cả hai, manifest sẽ ghi lại `not-run`; một tạo phẩm không phải là bằng chứng cho thấy các bài kiểm thử đã vượt qua. `OMNITRON_HOME` cô lập trạng thái của controller, không cô lập cơ sở dữ liệu kiểm thử, cổng ứng dụng hay các dịch vụ bên ngoài. Hãy cấu hình riêng những thành phần đó cho các bước kiểm tra của dự án.

### Giữ nguyên ngữ nghĩa phân giải của trình quản lý gói {#keep-package-manager-resolution-semantics}

Một bản phát hành đã kiểm tra bảo toàn đồ thị phụ thuộc production được cài đặt từ lockfile đóng băng của nó. Cơ chế tái sử dụng bản dựng băm các quy tắc ghi đè (override) pnpm đang có hiệu lực, thứ tự của chúng và nội dung các tệp lưu trữ ghi đè cục bộ. Do đó, các tệp kèm phiên bản xác định, bí danh (alias), bộ chọn theo gói cha và việc loại bỏ phụ thuộc đều tham gia vào cùng một danh tính bản dựng mà không bị chuyển đổi sang quy tắc của trình quản lý gói khác. Việc thay đổi byte của tệp lưu trữ tại cùng một đường dẫn sẽ làm mất hiệu lực tái sử dụng; một bản checkout giống hệt tại đường dẫn tạm thời khác thì không. Các tệp lưu trữ ghi đè cục bộ phải nằm trong workspace đã chọn và giữ nguyên các byte đã được xác minh.

Gói mã nguồn có thể cài đặt bằng npm là một đầu ra khác. Các dạng ghi đè được hỗ trợ của nó hẹp hơn. Cụ thể, `parent>child` của pnpm chỉ nhắm vào phần tử con trực tiếp, trong khi ghi đè lồng nhau của npm còn ảnh hưởng đến các phần tử hậu duệ sâu hơn. Omnitron từ chối thực hiện chuyển đổi không được hỗ trợ thay vì nới rộng phạm vi tác động của nó. Các tệp lưu trữ cục bộ kèm phiên bản xác định cũng yêu cầu đường dẫn bản phát hành đã kiểm tra:

```bash
omnitron release build <project>
```

Thao tác này đóng gói đồ thị đã cài đặt và xác minh cho đích đã chọn. Nó không nới lỏng các kiểm tra tiếp nhận đối với mã nguồn, lockfile, tệp lưu trữ hay runtime. Xem [ngữ nghĩa ghi đè gốc của pnpm](https://pnpm.io/settings/dependency-resolution#overrides) và [ngữ nghĩa ghi đè bundle của npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Tách biệt danh tính kho lưu trữ khỏi thông tin xác thực {#keep-repository-identity-separate-from-credentials}

Địa chỉ kho lưu trữ trở thành thông tin nguồn gốc bản dựng công khai trong CLI, Console và các manifest được xuất ra. Hãy dùng Git credential helper hoặc SSH agent để xác thực. Các bản dựng phát hành sẽ từ chối URL remote có chứa thông tin người dùng HTTP, mật khẩu, tham số truy vấn hoặc fragment trước khi sao chép (clone) hoặc ghi nhận các địa chỉ đó. Tên người dùng SSH thông thường và đường dẫn kho lưu trữ cục bộ vẫn được hỗ trợ.

Một manifest không an toàn hoặc sai định dạng hiện có sẽ được báo cáo là **invalid manifest**, kèm theo lý do từ chối an toàn; nó không được hiển thị như một bản dựng chưa hoàn tất. Danh mục sẽ giữ lại không công bố metadata thô của nó, bao gồm cả các manifest của bên tạo bản dựng được nhúng bên trong. Quy trình kiểm tra tiếp nhận xác minh cùng các danh tính đó mà không làm thay đổi các byte đã ghim của chúng. Hãy khôi phục một manifest gốc đã xác minh hoặc tạo bản phát hành mới với remote không chứa thông tin xác thực; việc chỉnh sửa manifest đã chọn sẽ làm mất hiệu lực mã băm (digest) của nó.

### Vận hành dự án độc lập {#independent-project-operations}

Nhóm dự án có thể gửi yêu cầu dựng trên bộ điều khiển từ CLI hoặc **Releases → Build** trong Console. Cả hai đều gửi tới cùng một dịch vụ Netron. ID tác vụ (job ID) được trả về dùng để định danh công việc trên các client. Khi đóng client, tác vụ vẫn tiếp tục nằm dưới sự giám sát của bộ điều khiển.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Chạy `omnitron --json release preflight` để kiểm tra các công cụ đã cài đặt, slot dựng và khả năng hỗ trợ xuất bản. Hộp thoại dựng của Console đọc cùng các khả năng này và tôn trọng các bộ điều khiển cũ hơn chỉ có một trình dựng độc quyền. Các dự án khác nhau có thể dựng đồng thời. Yêu cầu gửi trùng lặp sẽ bị từ chối kèm theo job ID hiện có. Hãy dùng ID đó để theo dõi hoặc hủy tác vụ. Mặc định, bộ điều khiển khởi chạy tối đa hai bản dựng cùng lúc, hoặc một bản dựng trên máy dựng đơn CPU. Thiết lập `releaseBuildConcurrency` trong cấu hình thực thể sao cho phù hợp với năng lực CPU, bộ nhớ, đĩa và dịch vụ kiểm thử. Các dự án tiếp theo sẽ chờ theo thứ tự gửi. Việc hủy một tác vụ đang trong hàng đợi sẽ loại bỏ nó trước khi cài đặt hoặc thực thi. Mỗi tác vụ đang chạy có thư mục mã nguồn, nhật ký, nhóm tiến trình và tín hiệu hủy riêng.

Các tác vụ đang trong hàng đợi và đang chạy xuất hiện trong chế độ xem **Releases** của dự án. Workspace toàn cục hiển thị các tác vụ đang hoạt động trên toàn bộ dự án. Người vận hành có thể hủy một tác vụ. Người xem có thể kiểm tra tiến độ của tác vụ. Việc ghi đè biến môi trường yêu cầu quyền quản trị viên. Lịch sử tác vụ giữ lại tên biến môi trường và lược bỏ giá trị của chúng. Sau khi bộ điều khiển khởi động lại, manifest cuối cùng sẽ khôi phục kết quả. Một tác vụ chưa hoàn tất được xác định là bị gián đoạn và sẵn sàng để kiểm tra. Hãy gửi một yêu cầu mới để thử lại tác vụ đó.

#### Triển khai bản phát hành đạt chuẩn {#deploy-a-qualified-release}

Thực hiện dựng trên máy khớp với đích thực thi, bao gồm tệp thực thi Node, ABI và libc. Điểm vào chạy trực tiếp `release build` hỗ trợ các máy dựng CI độc lập không có bộ điều khiển đang hoạt động. Một kho phát hành tương thích S3 dùng chung đã cấu hình sẽ trung chuyển các bản phát hành đạt chuẩn giữa máy dựng và bộ điều khiển. Chỉ mục được xuất bản sau khi toàn bộ byte đã tới nơi. Các trình ghi hiện tại định địa chỉ từng payload bằng SHA-256 và cam kết chỉ mục định dạng 2 bằng thao tác S3 PUT có điều kiện. Các trình xuất bản đồng thời có bản dựng khác nhau dưới cùng một ID không thể ghi đè lên payload thắng cuộc. Các kết quả đo lường đồng thời của cùng một bản dựng sẽ hợp nhất vào chỉ mục hiện tại. Trình đọc xác minh từng payload và manifest trước khi cài đặt bản phát hành.

Hãy nâng cấp các bộ điều khiển có xuất bản lên hoặc kéo từ kho dùng chung trước khi bật ghi định dạng 2. Các trình đọc hiện tại cũng chấp nhận định dạng 1. Một chỉ mục cũ không thay đổi vẫn giữ ở định dạng 1. Việc cập nhật nội dung của nó hoặc thực hiện sửa chữa sẽ xuất bản một bản chụp nhanh (snapshot) định dạng 2 đã xác minh. Các ứng dụng đã cài đặt sẵn sử dụng lựa chọn cục bộ của chúng. Endpoint S3 phải hỗ trợ PUT có điều kiện và ETag mạnh.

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

**Releases → Build a release** cung cấp tùy chọn **Publish verified build to shared store** khi bộ điều khiển thông báo có đích lưu trữ đã cấu hình. Cả hai client đều gửi cùng một tác vụ. Quá trình xuất bản bắt đầu sau khi mọi cổng kiểm tra đạt yêu cầu và các artifact được yêu cầu đã dựng xong. Biên nhận cuối cùng bao gồm mã SHA-256 của chỉ mục. Nếu bộ điều khiển làm mất phản hồi, hãy kiểm tra tác vụ và dùng `release push <id>` để đối soát bản dựng đã hoàn tất. Một máy dựng độc lập vẫn có thể chạy bản dựng trực tiếp và xuất bản thư mục đã kiểm tra của nó bằng `release push` từ một máy đã cấu hình.

**Releases → Deploy** và hộp thoại phát hành của stack chấp nhận lựa chọn từ danh mục hoặc một ID phát hành chính xác. Kiểm tra ban đầu ở chế độ chỉ đọc. **Fetch and verify** truyền tải bản phát hành còn thiếu vào danh mục của bộ điều khiển và lặp lại kiểm tra tiếp nhận đích. Quá trình chuẩn bị cũng dàn dựng sẵn các tệp lưu trữ đã cài đặt cho một stack cục bộ. Người vận hành trên các stack khác nhau cùng yêu cầu một bản phát hành còn thiếu sẽ dùng chung lượt tải xuống. Một thư mục cục bộ chưa hoàn chỉnh được giữ nguyên trạng để phục vụ điều tra. Lệnh `stack start --release` tường minh có thể tự tải về từ kho đã cấu hình. Cơ chế tự động tiếp tục sử dụng lựa chọn đã cài đặt.

Trong quá trình khởi chạy, CLI tương tác và Console hiển thị các quan sát thay đổi của node và ứng dụng cho dự án, stack và bản phát hành đã chọn. Hộp thoại có thể mở stack trong khi quá trình thực thi vẫn tiếp tục. Việc truyền tải hoàn tất hoặc luồng tiến độ không khả dụng không đồng nghĩa với việc khởi chạy đã ổn định. Sau khi triển khai, hãy kiểm tra biên nhận khởi chạy và trạng thái sẵn sàng của ứng dụng. Thao tác khôi phục (rollback) sử dụng bản phát hành đã xác minh trước đó thông qua cùng các thao tác tiếp nhận và khởi chạy. Hãy kiểm tra tính tương thích của cơ sở dữ liệu và giữ lại điểm khôi phục riêng cho stack khi một migration làm thay đổi dữ liệu lưu trữ bền vững.

Slot dựng và lease triển khai bảo vệ các tài nguyên khác nhau. Trên các node rời nhau, các dự án triển khai độc lập. Các lượt triển khai bất biến chờ tối đa năm phút cho một tiến trình ghi đã xác định trên node dùng chung. Thiết lập `settings.deploymentLeaseWaitSeconds` từ 0 đến 1800 trong khai báo stack. Giá trị 0 sẽ báo cáo xung đột ngay lập tức. `stack progress` và chế độ xem triển khai trên Console hiển thị node đang bị chiếm giữ và stack đang giữ nó. Các node đã giành được khác sẽ được giải phóng trong khi chờ. Một kiểm tra tiếp nhận mới sẽ diễn ra trước thay đổi đầu tiên sau khi hết xung đột. Một lệnh từ xa chưa được giải quyết cần phải được kiểm tra. Tất cả các node đích phải có thể kết nối được để giành lease cho một lượt triển khai bất biến.

Thiết kế mặt phẳng điều khiển mô tả ranh giới quyền sở hữu và các kịch bản lỗi đối với các máy chủ dùng chung. [Kiểm toán và thiết kế triển khai đa dự án](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Kiểm tra nguồn gốc migration {#inspect-migration-provenance}

Một artifact ứng dụng ghi lại gói Git sở hữu nó trong `artifacts[].packageSource`. Ánh xạ `migrations` xác định các tệp migration được theo dõi; `migrationPrograms` xác định các mô-đun đầu vào được khai báo tường minh, bao gồm cả các registry có tên tệp không chứa `migrations`.

Mỗi mục được khai báo ghi lại đường dẫn mã nguồn, Git blob và SHA-256, cộng với đường dẫn đã biên dịch và SHA-256 từ bao đóng (closure) đóng gói thực tế. Trình dựng sử dụng cùng quyền sở hữu cơ sở dữ liệu và các ghi đè stack như khi triển khai. Với `--for <stack>`, nó ghi lại các khai báo của stack đó. Khi không có stack nào được chọn, nó kết hợp các stack đã cấu hình và từ chối các liên kết xung đột. Nó xác minh các tệp vật lý và các byte mã nguồn đã commit mà không thực thi mã ứng dụng hay mã migration.

Nguồn gốc chương trình không chứng minh những migration nào đã chạy trong một cơ sở dữ liệu, cũng không kiểm kê mọi tệp mã nguồn được import. Một registry có thể thay đổi khi thêm migration; dấu vân tay của nó tách biệt với ánh xạ tệp migration bất biến. Trình chạy Kysera dùng chung vẫn chịu trách nhiệm so sánh phần thân các migration đã áp dụng với lịch sử cơ sở dữ liệu. Các ứng dụng được nhập vào giữ nguyên hồ sơ của bên tạo. Việc thiếu hồ sơ trong một artifact cũ có nghĩa là **unknown**, và một ánh xạ tệp migration rỗng không chứng minh sự vắng mặt của các chương trình migration.

### Kiểm tra tệp lưu trữ mà không cần chạy nó {#inspect-an-archive-without-running-it}

Sử dụng điểm vào công khai `@omnitron-dev/omnitron/release-archive` khi công cụ cần kiểm tra ngoại tuyến các mô-đun đã biên dịch, tệp nhị phân gốc hoặc tài nguyên tĩnh:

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

Lấy `trustedManifestSha256` từ lựa chọn bản phát hành đã được rà soát, độc lập với kho lưu trữ đang kiểm tra. Kết quả bao gồm artifact tiêu thụ, bên tạo gốc và đích của nó, bao đóng đã xác minh, cùng kích thước và mã SHA-256 của từng tệp được yêu cầu. Kho lưu trữ mặc định có thể được ghi đè bằng `releasesRoot`.

Quá trình kiểm tra tái sử dụng việc tải bản phát hành, giải nén có giới hạn và xác minh toàn bộ bao đóng. Nó chấp nhận đích khác với máy kiểm tra và không bao giờ import mã ứng dụng, khởi chạy tiến trình chủ quản hay ghi nhận lượt cài đặt. Các tệp được yêu cầu phải là thành phần tệp thông thường vật lý. Việc băm được thực hiện theo luồng (stream); `includeContents` cho phép lấy tối đa 4 MiB mỗi tệp và 16 MiB mỗi yêu cầu. Có thể yêu cầu tối đa 64 tệp, ngoài điểm vào khởi chạy. Các bản sao nháp riêng tư sẽ bị xóa dù thành công hay thất bại. Các giới hạn tài nguyên của trình xác minh toàn cây hiện có vẫn được áp dụng.

Thao tác này chứng minh tính toàn vẹn đối chiếu với manifest tin cậy, chứ không chứng minh quyền triển khai, việc vượt qua các cổng phát hành, hành vi ứng dụng hay tính an toàn của migration. Một tệp lưu trữ cũ không có bản ghi khởi chạy đã biên dịch, bao đóng hoặc đích sẽ bị từ chối. Trình tải dùng chung xác minh toàn bộ tệp lưu trữ trong bản phát hành đã chọn, vì vậy một artifact anh em bị thiếu hoặc hỏng cũng sẽ làm việc kiểm tra bị từ chối.

### Khớp mục tiêu thực thi {#match-the-execution-target}

Một tệp lưu trữ ứng dụng đã được kiểm tra chứa mã đã biên dịch, các gói phụ thuộc production, các gói tùy chọn đã cài đặt và các gói peer đã phân giải. Hãy build nó với đúng hệ điều hành, kiến trúc, tệp nhị phân Node và libc mục tiêu. Lệnh `omnitron release show <release>` và mục **Releases → Built with** hiển thị thông tin mục tiêu. Các manifest cũ hơn hiển thị *Target not recorded*. Đầu ra JSON cũng bao gồm mã băm của tệp thực thi Node.

Ứng dụng sở hữu toàn bộ SDK và bộ điều hợp khởi động của riêng mình. Quá trình cài đặt cục bộ và từ xa đều giữ nguyên cùng một đồ thị phụ thuộc đã lưu trữ: byte của gói, các gói peer, các gói phụ thuộc tùy chọn và danh tính module vẫn giữ nguyên như những gì bản build đã tiếp nhận. Một owner được cập nhật độc lập sẽ cung cấp khả năng giám sát tiến trình và đúng tệp thực thi Node; nó không thay thế các gói Titan hoặc Omnitron của ứng dụng. Commit SDK của ứng dụng và commit của owner là hai danh tính tách biệt và có thể khác nhau.

Cả hai luồng đều sử dụng cùng cơ chế giải nén lưu trữ có giới hạn và xác minh tính khép kín. Trước khi thực thi, chúng xác minh mã băm và kích thước tệp lưu trữ, điểm vào khởi chạy đã biên dịch, đồ thị gói riêng tư, toàn bộ payload, mục tiêu và các tùy chọn Node được phép. Quá trình phân phối đã kiểm tra chạy ngoại tuyến, không cài đặt thêm phụ thuộc hay liên kết lại đồ thị. Mọi sự không khớp sẽ từ chối thao tác kèm theo nguyên nhân; hãy build lại cho mục tiêu yêu cầu hoặc sửa đầu vào đã khai báo thay vì chỉnh sửa một tệp lưu trữ đã cài đặt.

Quá trình tiếp nhận từ xa và phân phối đã kiểm tra sử dụng cùng một đầu dò native owner đã xác thực. Đầu dò này xác minh trình giám sát đã đăng ký, tiến trình đang chạy, runtime được niêm phong và giao thức thực thi thường trú Netron riêng tư phiên bản 1. Đầu dò đo đạc mục tiêu bằng chính tệp thực thi Node thực tế của owner, độc lập với controller và shell đăng nhập SSH. Quá trình tiếp nhận đối chiếu nền tảng, kiến trúc, phiên bản Node, ABI gốc, SHA-256 của tệp thực thi và libc với bên tạo ra từng artifact. Một commit framework trùng khớp không thể thay thế cho bằng chứng này; các commit framework khác nhau vẫn hợp lệ.

Backend tiếp nhận cung cấp trình giải nén từ runtime đã được chứng thực của mình; owner cung cấp liên kết thực thi. ID của owner, PID và epoch của controller được kiểm tra trước khi phân phối, đăng ký và khởi động. Giao thức không xác định, daemon bị gắn ghép hoặc quyền cấp bị thay đổi sẽ khiến thao tác bị từ chối. Các kiểm tra này duy trì các yêu cầu hiện có về vai trò và cô lập bên nhận; chúng không phải là một giao dịch xuyên suốt các node. Một owner cũ hơn có thể chạy SDK tương thích riêng của ứng dụng mà không cần nhận các năng lực biên nhận khởi chạy mới hơn.

Thiết lập tùy chọn `NODE_OPTIONS=--max-old-space-size=<MiB>` phải khớp với giá trị được ghi trong tệp lưu trữ. Các đường dẫn module bổ sung, loader và preload không thể được chứng thực. Sau khi khởi động, owner xác minh điểm vào của ứng dụng, runtime và cây tệp đã cài đặt. Biên nhận khởi chạy cho phép CLI và Console phân biệt lịch sử phân phối với bản phát hành mà tiến trình thực sự đang chạy.

### Diễn giải khởi động từ xa sau khi mất phản hồi {#remote-start-evidence}

Một kết nối bị gián đoạn để lại hai câu hỏi riêng biệt. Node tiếp nhận đã khởi động ứng dụng chưa? Controller có thể xác nhận bản phát hành nào đang chạy không? Hãy kiểm tra biên nhận khởi chạy của bên nhận, số lượng ứng dụng đang trực tuyến và tình trạng sức khỏe ứng dụng trước khi lặp lại thao tác khởi động.

Controller có thể đọc chẩn đoán theo phạm vi của bên nhận sau khi phản hồi SSH bị mất. Nó phân biệt giữa kết quả đang chờ, hết thời gian chờ, mất kết nối daemon và cấu hình đã thay đổi. Một lần khởi động một phần có thể bao gồm số lượng ứng dụng đang trực tuyến. Đầu ra CLI thô được giữ lại trên node tiếp nhận.

Quá trình cấp phát có thể chờ tối đa hai phút khi các kiểm tra duy nhất chưa hoàn tất là những lần thăm dò sức khỏe Docker đầu tiên. Hệ thống kiểm tra lại chính các danh tính container đó và kết quả cấp phát hoàn chỉnh trước khi cài đặt ứng dụng.

### Ghim một stack cục bộ {#pin-a-local-stack}

Một stack cục bộ có thể tách mã ứng dụng khỏi bản checkout của lập trình viên. Bản phát hành được chọn của nó xác định tệp lưu trữ và manifest sẽ dùng cho các lần khởi động sau này. Cấu hình của dự án đã đăng ký vẫn cung cấp các thư mục làm việc, môi trường, vị trí dữ liệu và hạ tầng. Một stack chưa từng chọn bản phát hành sẽ tiếp tục khởi động từ working tree của nó.

Quá trình tiếp nhận đối chiếu các đầu vào nguồn của cấu hình với commit của bản phát hành. Các lệnh import tương đối có thể trỏ tới các cấu hình ngang hàng hoặc tệp dùng chung ở bất kỳ đâu trong cùng kho lưu trữ; các tệp đó và các thư mục cấu hình được đóng gói kèm đều tham gia vào quá trình kiểm tra. Cả liên kết tượng trưng (symbolic link) được sử dụng lẫn đích phân giải của nó đều tham gia: chỉ thay đổi liên kết không thể âm thầm chọn một cấu hình khác có cùng các byte hiện tại. Mọi liên kết được sử dụng đều phải được theo dõi (tracked), bao gồm cả liên kết trong đường dẫn thư mục; đích phân giải của nó phải nằm trong cùng kho lưu trữ và không thể là một đầu vào nguồn bị bỏ qua (ignored). Các quy tắc tương tự áp dụng cho các liên kết được sử dụng bởi tệp cấu hình đóng gói kèm. Các liên kết chưa được theo dõi hoặc trỏ ra ngoài phạm vi, đích bị bỏ qua, mã được import từ bên ngoài kho lưu trữ và mã nguồn bên trong Git submodule không có liên kết xác minh riêng sẽ bị từ chối tiếp nhận.

Lỗi kiểm kê đầu vào sẽ dừng quá trình chuẩn bị; nó không âm thầm thu hẹp tập hợp các tệp được kiểm tra. Các tệp runtime thông thường nằm trong danh sách bỏ qua, chẳng hạn như các secret cục bộ trên máy được cấu hình đọc tường minh, vẫn là đầu vào runtime và các byte của chúng không bị xác minh đối chiếu với commit của bản phát hành. Ngoại lệ này không làm cho mã được import nằm trong danh sách bỏ qua hoặc đích bị bỏ qua của một symlink được sử dụng trở nên hợp lệ. Biên nhận nguồn không chứng thực mọi tệp hoặc dịch vụ bên ngoài mà mã cấu hình tin cậy có thể đọc.

1. Build bản phát hành của dự án cho mục tiêu thực thi cục bộ. Mỗi ứng dụng
   cần một điểm vào đã đóng gói và một đồ thị phụ thuộc production hoàn chỉnh. Các ứng dụng
   bootstrap phải tự phân giải bộ điều hợp Titan và Omnitron tương thích của riêng mình. Theo mặc định,
   tệp bootstrap được đóng gói là `dist/bootstrap.js`. Thiết lập `releaseEntry` của ứng dụng
   để chọn một tệp JavaScript đã biên dịch khác bên trong gói của nó.
2. Chạy `omnitron --json stack prepare-release <project> <stack> <release>`.
   Quá trình chuẩn bị xác minh các tệp lưu trữ và đưa chúng vào vùng đệm trong một thư mục riêng tư.
   Nó có thể chạy trong khi stack đang phục vụ lưu lượng. Một lần chuẩn bị thành công có thể
   báo cáo `prepared: true`, `ok: false`, `state: "requires-stop"`. Các tệp
   đã sẵn sàng, nhưng các ứng dụng đang hoạt động vẫn dùng mã cũ.
   Đối với một stack cục bộ được sở hữu độc lập, `declarations: "refresh-required"`
   có nghĩa là controller cần các khai báo từ ứng viên cụ thể này trước khi
   có thể rà soát việc bảo toàn. Quản trị viên chạy
   `omnitron topology refresh <project> <stack> --release <release>` trong khi
   bản triển khai hiện tại vẫn đang phục vụ. Kiểm tra mọi lỗi thu thập trên từng ứng dụng.
   Kiểm tra lại quá trình tiếp nhận và chạy `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run` để rà soát các tài nguyên thực tế trước khi
   lên lịch dừng. Một vị trí triển khai yêu cầu dừng vẫn sẽ báo cáo trạng thái đó.
3. Ghi lại lựa chọn hiện tại từ `omnitron --json stack status <project> <stack>`
   và thống nhất khung thời gian bảo trì ứng dụng. Để giữ cho cơ sở dữ liệu và các
   container khác của stack tiếp tục chạy, hãy rà soát
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, sau đó
   thực thi cùng chế độ đó với `--review <digest>`. Thao tác này dừng các ứng dụng,
   tắt chế độ tự động tiếp tục, đồng thời bảo toàn quyền sở hữu hạ tầng và
   bản phát hành đã chọn. Xác nhận mọi biên nhận dừng trước khi tiếp tục. Chỉ bỏ
   `--keep-infrastructure` khi kế hoạch đã rà soát bao gồm việc gỡ bỏ container.
   Giữ sẵn bản phát hành trước đó hoặc working tree để phục vụ khôi phục.
4. Chạy `omnitron stack start <project> <stack> --release <release>`. Xác minh
   trạng thái sẵn sàng của ứng dụng và các kiểm tra sức khỏe đặc thù theo nguồn. Một lần
   khởi động thông thường sau đó, bao gồm cả khôi phục controller, sẽ chọn cùng manifest đó. Các lần
   tải lại dự án vẫn giữ nguyên mục nhập phát hành vật lý.

Controller lưu ID đã chọn và mã SHA-256 của manifest vào SQLite. Owner
giữ cho các ứng dụng được cô lập trong khi định nghĩa của chúng thay đổi. Nếu owner làm mất
xác nhận trong quá trình chuyển đổi, hãy kiểm tra stack trước khi ban hành lệnh
khởi động tường minh để hoàn tất thao tác. Nội dung bản phát hành bị thay đổi hoặc bị thiếu sẽ chặn việc khởi chạy.

Trước khi kiểm thử khả năng khôi phục sau sự cố controller, hãy kiểm tra xem
`execution.recovery.status` có đang là `ready` cho thế hệ mới hay không. Việc dừng hoặc
khởi động một ứng dụng sẽ làm mất hiệu lực chứng chỉ trước đó. Một sự cố xảy ra trước khi
có chứng chỉ tiếp theo sẽ khiến owner thường trú tiếp tục phục vụ các ứng dụng của mình còn
trình giám sát thì chờ đối soát. Xem [Khôi phục sau sự cố backend](./backend-handoff.md#recovery-after-a-backend-crash).

Để hoàn tác, hãy xác nhận các ứng dụng bị ảnh hưởng đã dừng và chạy cùng
lệnh khởi động đó với ID bản phát hành trước đó. Nếu nguồn ban đầu là
working tree, hãy dùng `omnitron stack start <project> <stack> --working-tree`.
Lựa chọn này ảnh hưởng đến các lần khởi động lại sau đó. Các lượt di trú cơ sở dữ liệu, thao tác ghi bên ngoài và
sự kiện đến trong thời gian ngừng hoạt động cần có kế hoạch tương thích và khôi phục
riêng. Việc hoàn tác mã nguồn không khôi phục các dữ liệu đó.

Việc ghim cục bộ yêu cầu một execution owner độc lập đã kết nối trên macOS hoặc Linux
và mã băm của tệp thực thi Node được ghi lại tại thời điểm build. Một phân bổ thuộc quyền sở hữu của controller khác
sẽ lấy bản phát hành từ controller đó. Một gateway cục bộ đang phục vụ thư mục tĩnh
có thể thay đổi trên working tree không thể sử dụng lựa chọn bản phát hành này. Một ứng dụng
dựa vào script hoặc symlink bên ngoài tệp lưu trữ phải đóng gói phụ thuộc đó
trước khi có thể được ghim.

### Thay đổi các ứng dụng của một stack cục bộ {#changing-a-local-stacks-applications}

Hãy áp dụng cùng quy trình chuẩn bị bản phát hành, dừng có rà soát và khởi động tường minh khi một stack cục bộ thêm hoặc xóa ứng dụng. Một stack phát triển không ghim bản phát hành cũng sử dụng cùng giao ước owner với cấu hình đã đăng ký của nó. Owner phải công bố `stoppedStackReconciliation@1`. Lệnh CLI `stack prepare-release` và bước tiếp nhận bản phát hành trên Console sẽ hiển thị những đăng ký được giữ lại nào sẽ bị loại bỏ. Một owner cũ hơn sẽ báo cáo yêu cầu nâng cấp owner trước khi bản phát hành được chọn thay đổi.

1. Giữ lại cấu hình trước đó, bản phát hành và kế hoạch khôi phục dữ liệu. Chuẩn bị cấu hình và bản phát hành mới, bao gồm đầy đủ các gói lưu trữ của producer cho mọi ứng dụng được nhập. Chỉ riêng mã băm script của một worker dùng chung không đủ để ghim SDK mà nó import.
2. Rà soát và hoàn tất việc dừng **toàn bộ stack cũ**. Danh mục được giữ lại của nó bao gồm cả những ứng dụng đã bị xóa khỏi cấu hình đích. Sử dụng `--keep-infrastructure` khi cần giữ lại cơ sở dữ liệu và các container khác.
3. Khởi động bản phát hành mới một cách tường minh. Owner sẽ xác minh chính xác các thế hệ đã dừng, hủy các trình theo dõi mã nguồn (source watch) lỗi thời, cập nhật các định nghĩa được giữ lại và loại bỏ các đăng ký nằm ngoài đồ thị đích. Sau đó, nó cho phép khởi động theo thứ tự phụ thuộc như bình thường. Nhật ký, artifact và hạ tầng đều được bảo toàn.
4. Xác minh bản phát hành quan sát được và tình trạng hoạt động (health) của từng ứng dụng. Sau một sự cố gián đoạn controller, hãy kiểm tra trạng thái thực tế của owner và thử lại tường minh lệnh khởi động đã chọn. Quá trình khôi phục nguội (cold recovery) đọc cùng lựa chọn SQLite đó. Quá trình khởi động máy và tự động tiếp tục không bao giờ tự ý xóa các ứng dụng được giữ lại.

Để hoàn tác (rollback), hãy dừng stack hiện tại, khôi phục cấu hình trước đó và chọn tường minh bản phát hành trước đó của nó. Các đăng ký đã bị loại bỏ trước đây sẽ được tạo lại từ các artifact đã niêm phong ban đầu đó. Một kế hoạch lỗi thời, tiến trình chưa xác nhận đã thoát, thao tác chưa hoàn tất hoặc thao tác ghi bền vững thất bại sẽ chặn quá trình chuyển đổi; chúng không được coi là một lần gỡ bỏ thành công.

Khi đó, một stack phát triển riêng biệt có thể cung cấp HMR trong khi stack dịch vụ dùng chung vẫn giữ nguyên đồ thị producer đã niêm phong của nó. Việc tách một stack hỗn hợp hiện có vẫn đòi hỏi một lần dừng có rà soát đối với tất cả ứng dụng thuộc stack cũ đó. Cơ chế này không cung cấp tính năng dừng hoặc chọn mã nguồn bền vững công khai theo từng ứng dụng, và cũng không làm cho việc chuyển đổi toàn bộ stack trở nên an toàn nếu không rà soát các dịch vụ dùng chung bị ảnh hưởng.

### Chế độ phát triển và bản phát hành được chọn {#development-mode-and-a-selected-release}

Một stack cục bộ có thể chạy từ working tree đã đăng ký hoặc từ một bản phát hành được chọn. Việc chạy trên máy cục bộ, sử dụng bản checkout dự án làm `cwd` và bật `watch: true` không có nghĩa là mã đang chạy xuất phát từ bản checkout đó. Hãy kiểm tra danh tính bản phát hành quan sát được và điểm đầu vào của từng ứng dụng. Một máy chủ web tĩnh đã đóng gói không chạy Vite và không cung cấp HMR; việc chỉnh sửa bản checkout không thể cập nhật máy chủ đó.

Lựa chọn bền vững hiện tại áp dụng cho **toàn bộ stack**. Lệnh `stack start --working-tree` sẽ thay đổi các lần khởi chạy sau cho tất cả ứng dụng của stack và yêu cầu một lần dừng có rà soát đối với stack đó. Lệnh `project reread` vẫn giữ nguyên bản phát hành đã chọn. Hiện tại không có công tắc bền vững theo từng ứng dụng để chuyển đổi giữa mã working-tree và mã bản phát hành. Không tự ý thay thế payload đã cài đặt hoặc định nghĩa lại mục nhập của owner để giả lập việc này: làm vậy sẽ bỏ qua cơ chế lựa chọn và có thể bị mất khi khôi phục.

Một quá trình chuyển đổi đáng tin cậy theo từng ứng dụng đòi hỏi phải có cùng lựa chọn nguồn được lưu trữ bền vững trong các bước khởi động, đọc lại và chẩn đoán, đi kèm với quá trình chuyển đổi của owner được giới hạn phạm vi cho các ứng dụng đã chọn. Nó phải bảo toàn danh tính của các tiến trình khác, chịu được sự cố gián đoạn controller và giữ lại nguồn trước đó để hoàn tác. Cho đến khi giao ước đó được triển khai và kiểm định đạt chuẩn, một stack chứa các dịch vụ khoa học hoặc production dùng chung tuyệt đối không được chuyển sang chế độ phát triển chỉ để sửa lỗi frontend.

### Sử dụng ứng dụng từ một dự án khác {#use-an-application-from-another-project}

Một consumer có thể ghim một ứng dụng từ một bản phát hành producer được build độc lập. Bản phát hành producer đó phải đã tồn tại trong kho lưu trữ bản phát hành của controller. Lấy ID của nó và giá trị `manifestSha256` chính xác bằng lệnh `omnitron --json release show <release-id>`; Console cũng hiển thị mã băm tương tự trong mục **Releases → Built with → Manifest SHA-256**. Ghi lại cả hai giá trị này vào cấu hình của consumer:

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

Build consumer thông qua lệnh `omnitron release build` thông thường. Lệnh này sẽ kiểm tra các cổng kiểm duyệt (gate) của producer, kích thước và mã băm của gói lưu trữ, điểm đầu vào đóng băng, nguồn gói và đích thực thi. Một gói lưu trữ cũ không có các bản ghi đó sẽ không thể được nhập. Bí danh (alias) của consumer chỉ thay đổi tên ứng dụng trong stack của nó; nó không build lại gói lưu trữ hay thay thế SDK của producer. Consumer mang theo chính xác các byte manifest của producer cùng gói lưu trữ của nó, vì vậy nó vẫn hoạt động độc lập ngay cả khi bản phát hành producer riêng lẻ bị xóa khỏi kho lưu trữ sau này. Các lần nhập lồng nhau vẫn bảo toàn mọi tham chiếu producer và kết quả gate độc lập của từng producer.

Trong mục **Releases → Artifacts**, hãy mở rộng phần nguồn của một ứng dụng để xem kho lưu trữ và commit của producer, commit của SDK, đích thực thi và chuỗi manifest. Đầu ra dạng văn bản và JSON của CLI cũng hiển thị cùng thông tin nguồn gốc theo từng ứng dụng này. Các trường nguồn ở cấp cao nhất của consumer vẫn mô tả bản build của chính nó. Đây là các đầu vào build đã được ghi nhận; các quan sát về lần khởi chạy hiện tại vẫn nằm trong **Deployment state**.

Các ứng dụng được nhập hiện sử dụng quy trình cài đặt bản phát hành **cục bộ** đã được xác minh. Hãy chuẩn bị và chọn bản phát hành consumer như mô tả ở trên. Tệp thực thi Node, ABI và nền tảng của producer phải khớp với execution owner cục bộ, đồng thời adapter và các phụ thuộc riêng của nó phải nằm bên trong gói lưu trữ. Thư mục làm việc mặc định của nó là gói đã cài đặt. Một `cwd` tường minh có thể trỏ tới dữ liệu có thể thay đổi ở bên ngoài, nhưng không được đưa mã runtime hoặc các phụ thuộc từ một bản checkout phát triển quay trở lại. Một mục `releaseFrom` cũng không thể ghi đè `bootstrap`, `script`, `releaseEntry`, `releaseRoot` hoặc bật watcher.

Quá trình chuẩn bị sẽ xác minh mã nguồn mà không thực thi hàm bootstrap của producer. Các chi tiết về điều kiện tiên quyết và cấu trúc liên kết vẫn chưa được xác định cho đến khi khai báo của ứng dụng có sẵn thông qua vòng đời ứng dụng bình thường; mọi lượt nhập chưa được phân giải đều được báo cáo tường minh. Khi thay thế một bản phát hành đã chọn, các bước kiểm tra migration sẽ so sánh gói producer thực tế và các tệp migration hiện có của nó. Việc thiếu thông tin nguồn gốc trước đó hoặc có thay đổi ở các migration đã áp dụng sẽ chặn bản cập nhật.

Việc triển khai từ xa một ứng dụng được nhập sẽ bị từ chối trước khi thực hiện bất kỳ thay đổi nào về cấp phát hạ tầng hoặc đăng ký. Quá trình này đòi hỏi các khai báo triển khai do producer thu thập và một owner từ xa tương thích; một lượt nhập cục bộ không cấp các khả năng đó. Các owner cục bộ cũ hơn có thể chạy gói đã xác minh nhưng không báo cáo biên nhận khởi chạy. Bản phát hành được chọn và các tệp đã kiểm tra vẫn là bằng chứng hữu ích, nhưng không cái nào trong số đó được coi là danh tính tiến trình hiện tại đã được xác nhận.

### Gắn kết artifact của bản phát hành vào một dịch vụ Docker cục bộ {#mount-a-release-artifact-in-a-local-docker-service}

Sử dụng `infrastructure.artifactVolumes` khi một dịch vụ chẳng hạn như gateway cần các tệp được đóng gói trong artifact của một ứng dụng. Ví dụ, một gateway có thể phục vụ thư mục `dist/public` của một ứng dụng được ghim có tên là `web`:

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

Khai báo `web` trong `apps`. Đặt `enabled: false` khi gateway phục vụ các tệp của nó và stack không nên khởi chạy tiến trình web nào. Trình build bản phát hành sẽ đưa vào artifact được tham chiếu, kiểm tra khai báo gắn kết và ghi nhận mọi chương trình migration đã khai báo. Việc build bản phát hành consumer đầu tiên không yêu cầu phải có stack đang chạy hoặc bản cài đặt consumer nào có sẵn.

Trước khi khởi động stack, hãy chuẩn bị và chọn bản phát hành consumer. Omnitron sẽ xác minh payload đã cài đặt và gắn kết thư mục của nó ở chế độ chỉ đọc tại `target`. Phần chẩn đoán stack trong CLI và Console sẽ nêu tên ứng dụng, dịch vụ và đích vẫn đang chờ được chọn. Cấu trúc liên kết (topology) có thể hiển thị dịch vụ đã khai báo trước khi artifact của nó được cài đặt.

### Đọc nguồn gốc của ứng dụng đang thực thi {#read-the-executing-applications-origin}

Một ứng dụng đã đóng gói có thể sử dụng điểm đầu vào công khai `@omnitron-dev/omnitron/runtime` để gắn kết đầu ra bền vững của nó với các byte đã được chấp thuận cho lần khởi chạy. Quy trình bootstrap bình thường của Omnitron cung cấp `RUNTIME_CONTEXT` thông qua cơ chế dependency injection của Titan trước khi các provider khởi tạo sớm (eager providers) chạy. Điều này không thêm phụ thuộc vào Omnitron cho bản thân Titan.

`InstalledRuntimeContext` có hai trạng thái tường minh:

| Trạng thái | Ý nghĩa | Hành vi của ứng dụng |
| --- | --- | --- |
| `verified` | Điểm đầu vào đã biên dịch, payload đã cài đặt, liên kết SDK, tệp thực thi Node và các tùy chọn được phép đều khớp với biên nhận cài đặt riêng tư. | Ghi lại danh tính producer và consumer cùng với đầu ra mới. |
| `unavailable` | Môi trường phát triển hoặc bản cài đặt cũ không có giao ước nguồn gốc tương thích. | Báo cáo không rõ nguồn gốc hoặc từ chối thao tác yêu cầu thông tin này. |

Siêu dữ liệu sai định dạng, payload bị thay đổi hoặc runtime không khớp sẽ ném ra `RuntimeOriginVerificationError`. Các lỗi này không bao giờ chuyển thành ngữ cảnh không khả dụng (`unavailable`). Các tiến trình con bootstrap đã xác minh phải nạp các module đã biên dịch từ cùng bản cài đặt đã kiểm tra đó. Quá trình phát triển trên working-tree vẫn giữ nguyên đường dẫn nạp thông thường.

Ngữ cảnh đã xác minh chứa `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` và `observedAt`. Các artifact được nhập vẫn giữ nguyên bản phát hành, manifest, gói lưu trữ, commit dự án và commit SDK của producer gốc. Consumer ghi nhận riêng bản phát hành được chọn và bí danh ứng dụng. Quá trình chuẩn bị cục bộ và tạo biên nhận từ xa sử dụng cùng một ánh xạ nguồn gốc. Khi một owner tương thích xác minh liên kết consumer, CLI và Console sẽ nhóm các ứng dụng của nó dưới bản phát hành đã chọn đó và giữ lại từng producer gốc trong phần bằng chứng mở rộng. Do đó, các producer khác nhau trong cùng một bản phát hành consumer không bị nhầm là các lượt triển khai xung đột. Bằng chứng consumer bị thiếu hoặc sai định dạng không bao giờ trở thành một lựa chọn đã xác nhận; các biên nhận khởi chạy cũ vẫn giữ nguyên ý nghĩa ban đầu của chúng.
Các lượt nhập từ xa vẫn chịu các hạn chế triển khai đã mô tả ở trên.

`ownerAttestation` được đặt tường minh là `null`: việc xác minh payload khi khởi động không phải là biên nhận khởi chạy từ process-owner hay quá trình xác minh liên tục bộ nhớ đang chạy. Một owner cũ hơn có thể thực thi ứng dụng trong khi danh tính khởi chạy của nó vẫn chưa được báo cáo. SDK ứng dụng không thể bổ sung các khả năng mà owner không hỗ trợ.

Đối với một script đã biên dịch chạy độc lập, hãy gọi `verifyInstalledRuntime(new URL(import.meta.url))` trước khi bắt đầu công việc. Thao tác này xác minh chính điểm đầu vào script thực tế; các biến môi trường, Git HEAD của một bản checkout mã nguồn và phiên bản gói không thể thay thế được. Các DTO trên trình duyệt có thể sử dụng `ArtifactIdentity`, `assertArtifactIdentity` và `parseArtifactIdentity` từ `@omnitron-dev/omnitron/runtime/identity` mà không cần import các API hệ thống tệp hoặc tiến trình. Việc phân tích cú pháp (parsing) xác thực sáu trường danh tính; nó không chấp thuận một artifact hay chứng minh rằng bên gọi đã cung cấp siêu dữ liệu trung thực.

Đối với một bộ thu thập dữ liệu, hãy cam kết một phiên thu thập dữ liệu (ingestion session) kèm theo ngữ cảnh này trước khi mở luồng bên ngoài, và bảo toàn danh tính phiên đó xuyên suốt quá trình xử lý ở tầng sau. Không gắn nhãn lại các dòng dữ liệu lịch sử hoặc thông điệp của một producer khác bằng runtime của bộ tổng hợp hiện tại. Hãy giữ nguyên trạng thái thiếu bằng chứng lịch sử một cách tường minh.

### Đóng gói bản phát hành đặc thù cho dự án {#package-a-project-specific-release}

Sử dụng điểm đầu vào không giao diện (headless) `@omnitron-dev/omnitron/release-archive` khi một dự án bổ sung manifest có chữ ký riêng hoặc các artifact native. Đưa các tệp đã được phê duyệt vào một thư mục staging mới, sau đó tạo các mã băm trước khi thêm manifest của bạn.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` từ chối các symlink. Trình ghi gói lưu trữ cũng hỗ trợ các liên kết tương đối nội bộ cho đồ thị phụ thuộc, sắp xếp các mục, bảo toàn các bit quyền thực thi và loại bỏ dấu thời gian của hệ thống tệp. Cơ chế tạo độc quyền (exclusive creation) bảo vệ bản phát hành hiện có khi hai trình build hoàn tất cùng một lúc.

## Build và kiểm tra {#build-and-inspect}

Đăng ký dự án và commit tệp `pnpm-lock.yaml` của dự án. Commit dự án được chọn
sẽ quyết định cách controller lấy framework.

- **Package registry.** Khai báo `@omnitron-dev/omnitron` trong một importer của workspace.
  Controller sẽ phân giải cấu hình registry của dự án, đối chiếu các tệp lưu trữ (archive) gốc
  với mã băm SHA-512 trong lockfile, xác minh commit nguồn chung của chúng
  và kiểm tra các tệp gói đã cài đặt. Không cần có một bản checkout Omnitron
  song song. Các tệp lưu trữ phải chứa `gitHead` đầy đủ; các gói cũ hơn không có
  bằng chứng đó sẽ không thể xác lập được commit framework của chúng. Thông tin xác thực registry
  thuộc về cấu hình trình quản lý gói, không nằm trong release manifest.
- **Tệp lưu trữ framework đã commit.** Một workspace có thể ghim các tarball framework cục bộ
  trong Git. Cung cấp chính xác commit nguồn bằng `--omni-commit <sha>`.
  Trình build release sẽ tự build độc lập commit đó từ nguồn đã chọn,
  so sánh nội dung gói với các tệp lưu trữ, kiểm tra mã băm SHA-512 trong lockfile
  của chúng và xác minh các tệp gói đã cài đặt. Không bắt buộc phải có nhà cung cấp dịch vụ lưu trữ hay tên nhánh nào. Một manifest do dự án sử dụng tự viết ra không thể tự mình xác lập nguồn gốc của gói.
- **Bản checkout được liên kết.** Để phát triển framework, hãy trỏ các liên kết workspace tới một
  bản checkout Omnitron duy nhất. Controller sẽ build các gói được liên kết từ bản sao
  sạch của nó. Việc trộn lẫn các gói framework được liên kết và gói từ registry sẽ làm bản build thất bại.

### Đọc kết quả build {#read-the-build-result}

Một manifest được giữ lại có nghĩa là quá trình đóng gói đã hoàn tất; điều đó không có nghĩa là bản phát hành đã vượt qua
các bước kiểm tra của nó. CLI và Console diễn giải cùng một kết quả gate và artifact đã được ghi lại.
`release build` chỉ thoát với mã **0** khi mọi bước kiểm tra được ghi nhận đều đạt và không có artifact nào
thất bại, mã **1** cho một bước kiểm tra hoặc artifact thất bại, và mã **2** khi các bước kiểm tra bị thiếu hoặc
chưa hoàn thành (bao gồm `--skip-gates`, hết thời gian chờ và các bước kiểm tra bị buộc dừng). Một lỗi thất bại được
ưu tiên hơn so với các bước kiểm tra chưa hoàn thành. Các tín hiệu hệ thống và ngoại lệ build xảy ra trước đó vẫn giữ nguyên
các mã thoát khác không thông thường của chúng.

Console đánh dấu một bản build không thành công là thất bại, hiển thị lý do cụ thể từ gate hoặc
artifact, đồng thời giữ lại release ID, manifest, log và từng kết quả riêng lẻ
để chẩn đoán. Việc vượt qua các bước kiểm tra build không đồng nghĩa với việc được cấp phép triển khai: các bước kiểm tra điều kiện tiếp nhận về đích đến,
nguồn, runtime, vai trò và vòng đời vẫn sẽ chạy khi chọn bản phát hành.

### Chọn nguồn SDK {#choose-an-sdk-source}

Vị trí kho lưu trữ và độ tin cậy là hai vấn đề tách biệt. Omnitron sử dụng Git thay
vì API của nhà cung cấp dịch vụ lưu trữ để kiểm tra lịch sử mã nguồn. GitHub, GitLab, máy chủ
riêng, mirror và các kho lưu trữ cục bộ đều sử dụng chung một hợp đồng (contract). Kho lưu trữ của gói
chính thức là giá trị mặc định do metadata của nó cung cấp, không phải là yêu cầu bắt buộc của nền tảng.

Đặt các giá trị mặc định của dự án bên cạnh các release gate hiện có trong tệp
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

`repository` chọn nguồn SDK thực tế. `ref` là tùy chọn: dạng đầy đủ
`refs/heads/...` yêu cầu commit chính xác phải thuộc về nhánh đó; dạng đầy đủ
`refs/tags/...` yêu cầu commit phải khớp với thẻ (tag) đó. Việc bỏ qua trường này không ngầm hiểu là `main`.
Cấu hình được đọc từ commit dự án đã chọn. Việc lựa chọn tuân theo một
thứ tự duy nhất: giá trị ghi đè khi build, `omnitron.framework` đã commit, sau đó đến metadata kho lưu trữ của gói
framework đã khóa trong lockfile. Các gói cũ không có metadata kho lưu trữ
sẽ dùng kho lưu trữ được khai báo của gói trình build. Quá trình phát triển liên kết sử dụng
bản checkout được liên kết của nó trừ khi một nguồn tường minh được chọn. Cấu hình tường minh không hợp lệ
sẽ báo lỗi thay vì âm thầm chọn một nguồn khác.

Một cấu hình ghi đè có chủ đích cho từng lần build sẽ thay thế lựa chọn đó:

Thông qua Console hoặc RPC, việc chọn một kho lưu trữ SDK khác hoặc cung cấp bất kỳ
giá trị ghi đè biến môi trường không rỗng nào đều yêu cầu một phiên quản trị viên hiện hành và một
ý định kiểm toán bền vững trước khi bản build bắt đầu. Các script mã nguồn và thiết lập môi trường
cho Git, trình quản lý gói hoặc trình thông dịch có thể thực thi mã dưới quyền người dùng OS của
controller. Nhật ký kiểm toán ghi lại tên các biến môi trường, không bao giờ ghi lại giá trị của
chúng. Một đối tượng môi trường rỗng không cấu thành một sự ghi đè.
Người vận hành vẫn có thể build các dự án đã đăng ký bằng các thiết lập nguồn đã commit
và môi trường controller hiện có. CLI cục bộ hoạt động với quyền truy cập hiện có của người dùng
OS đang gọi lệnh; việc xác thực môi trường vẫn được áp dụng.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Các hệ thống tích hợp và biểu mẫu trình duyệt có thể xác thực cùng một yêu cầu đó bằng hàm thuần
`parseFrameworkSource` từ `@omnitron-dev/omnitron/release-source`.
Hàm này trả về hợp đồng `FrameworkSource` và từ chối các trường không xác định, các ref
mơ hồ cũng như thông tin xác thực; nó không tải mã nguồn hay cấp quyền build.

Hộp thoại build trên Console hiển thị các tùy chọn tương tự trong mục **SDK source**. Các bản build
thông thường không cần thêm trường nào. CLI và Console báo cáo kho lưu trữ, ref
và commit chính xác đã chọn trong tiến trình build. Các giá trị ghi đè được ghi lại cùng với yêu cầu build, và
manifest kết quả sẽ lưu giữ kho lưu trữ đã phân giải, commit chính xác cùng bất kỳ
ref bắt buộc nào. Console vô hiệu hóa tính năng ghi đè khi không có quyền quản trị viên hiện hành hoặc
khi một controller cũ hơn không báo cáo hỗ trợ; những controller đó vẫn giữ nguyên
hành vi chọn nguồn trước đây của chúng.
Thông tin xác thực phải nằm trong SSH agent hoặc credential helper của Git; các URL chứa
mật khẩu hoặc HTTP token sẽ bị từ chối trước khi ghi nhật ký yêu cầu.

Quá trình tải xuống từ registry sử dụng cấu hình, cơ chế xác thực và HTTP client riêng của pnpm.
Workspace sạch đã chọn cung cấp `pnpm-workspace.yaml` và `.npmrc`; cấu hình
người dùng cung cấp thông tin xác thực, bao gồm các lệnh `tokenHelper` dành riêng cho người dùng.
Các registry theo scope, tùy chọn TLS và proxy tuân theo cùng thứ tự ưu tiên như quá trình cài đặt
đóng băng. Việc xác minh tải xuống không bao giờ thực thi các hook vòng đời gói hoặc `.pnpmfile`.
Các byte nén gốc phải khớp với mã SHA-512 đã commit trước khi
nội dung của chúng có thể xác lập danh tính gói.

Chạy controller trong một môi trường thông thường không có các biến chuyển hướng kho lưu trữ/đối tượng Git
như `GIT_DIR` hoặc `GIT_OBJECT_DIRECTORY`. Quá trình xác minh nguồn sẽ từ chối
các giá trị ghi đè này vì chúng có thể làm thay đổi kho lưu trữ đang được kiểm tra.
Trình thực thi release kế thừa các khóa môi trường xung quanh. Một yêu cầu registry nội bộ
đòi hỏi phải xóa bỏ một khóa sẽ bị từ chối trước khi khởi chạy worker; một môi trường
từng phần không được coi là một môi trường tiến trình cô lập. Các credential helper của Git
và cấu hình SSH vẫn khả dụng.

### Build từ nguồn cục bộ {#build-from-local-sources}

Bản checkout Git cục bộ của dự án đã đăng ký cung cấp commit đã chọn của nó; không nhất thiết phải kết nối được tới
dịch vụ lưu trữ dự án để sao chép các đầu vào cục bộ đó.
Hãy sử dụng tường minh một kho lưu trữ SDK cục bộ khi commit của nó chỉ có trên
máy build:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Trình build vẫn tạo các bản sao sạch, thực hiện cài đặt đóng băng và các gate
đã khai báo, đồng thời xác minh nội dung tệp lưu trữ. Cần phải có các gói phụ thuộc đã được chuẩn bị sẵn hoặc một registry
có thể truy cập được; việc chọn Git cục bộ không tự làm cho các gói bị thiếu trở nên khả dụng.
Đối với một bản build hoàn toàn ngoại tuyến, hãy chuẩn bị trước các gói phụ thuộc đó và mọi fixture của gate.

Việc công bố mã nguồn là một quan sát tách biệt tại thời điểm build. Một kho lưu trữ cục bộ
có thể là đầu vào build hợp lệ mà không cần phải được công bố lên máy chủ từ xa. Lỗi mạng
hoặc không truy cập được lịch sử tổ tiên có trạng thái là **chưa xác minh**, chứ không phải là bằng chứng cho thấy một commit
chưa được công bố. Chỉ riêng các nhánh theo dõi từ xa được lưu đệm không đủ để xác lập việc công bố.
Chính sách `release.requireOnRemote` của stack quyết định xem việc xác nhận công bố từ xa
có bắt buộc để triển khai hay không. Khi bị bỏ qua hoặc đặt là `false`, việc công bố
không phải là điều kiện tiên quyết; một bản phát hành vẫn phải đáp ứng mọi yêu cầu khác.
Giá trị `true` tường minh vẫn được thực thi nghiêm ngặt, kể cả đối với các producer được nhập vào. Các ghi đè nguồn
không bỏ qua các gate, kiểm tra checksum hay chính sách đó. Những trạng thái này không bao giờ biểu thị nơi một ứng dụng
đang chạy. Việc sử dụng ngoại tuyến cũng đòi hỏi các mã nguồn, gói phụ thuộc đã chọn
và các gate đã khai báo phải có sẵn trong môi trường đó.

Trong Console, mục **Releases → Built with** và lệnh CLI `omnitron release show`
xác định nguồn framework và số lượng gói. Dùng `--json` trên CLI để
kiểm tra các phiên bản npm và mã băm toàn vẹn đã được ghi lại. Trên một stack từ xa, một
bản phát hành từ registry yêu cầu một execution owner đã được xác minh và mục tiêu Node tương thích.
SDK ứng dụng của nó vẫn giữ nguyên đồ thị gói đã đóng gói chính xác được xác định bởi producer;
nó không nhất thiết phải dùng chung commit SDK của owner. Chỉ riêng việc nâng cấp backend có thể
vẫn để một owner cũ hơn phụ trách các ứng dụng.

Quá trình kiểm tra tiếp nhận bản phát hành thu thập bằng chứng native thông qua cùng thông tin xác thực SSH
đã đăng ký, xác minh máy chủ và điểm cuối Netron riêng tư như khi cài đặt. Nó
không suy diễn tính tương thích từ phiên bản daemon công khai hoặc yêu cầu một
ứng dụng phải sử dụng SDK của controller. Đầu dò managed-owner từ xa hiện tại
hỗ trợ các bản cài đặt Linux systemd; bản cài đặt cục bộ xác minh owner thường trú
và tệp thực thi native của nó trên máy cục bộ. Việc thay đổi owner hoặc quyền cấp phép của controller
sẽ làm mất hiệu lực bằng chứng. Một owner không khả dụng, mục tiêu chưa hoàn chỉnh hoặc daemon bị ghép cặp
sẽ dẫn đến từ chối trước bất kỳ quá trình di trú hay khởi động lại ứng dụng nào. Hãy khắc phục
điều kiện đã nêu và lặp lại bước kiểm tra bản phát hành; việc thay đổi dấu thời gian build không
tạo ra tính tương thích.

Ghim `--project-commit` để tái tạo một bản build. Đối với các nguồn được liên kết,
`--omni-commit` chọn một bản sửa đổi. Đối với các gói registry, nó kiểm tra chính xác
commit đã được ghim sẵn bởi các tệp lưu trữ của chúng.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` bao gồm gói tĩnh cho môi trường gateway của stack đó.
Quá trình triển khai giữ lại các thư mục build được gắn bởi các gateway đang chạy và đã dừng,
bao gồm cả các gateway cũ hơn gắn trực tiếp một bản build. Một liên kết
`current-<project>-<stack>` bị thiếu không xác định một bản build khác: điểm gắn gốc
vẫn được bảo vệ khỏi việc dọn dẹp theo chính sách lưu giữ. Các tab trình duyệt hiện có vẫn duy trì
quyền truy cập vào các tài nguyên được băm theo nội dung của chúng khi một bản build mới hơn được công bố.

`--keep-source` giữ lại các bản sao build sau khi thành công. `--skip-gates` ghi nhận
các gate ở trạng thái chưa chạy; nó không tạo ra một bản phát hành đã xác minh phù hợp cho một
stack yêu cầu các gate đó.

Để chạy các bước kiểm tra hiện có của workspace làm release gate, hãy khai báo tên script
của chúng trong tệp `package.json` của workspace. Ví dụ, đặt
`"omnitron": {"release": {"gates": ["typecheck", "test"]}}` khi cả hai script
đều tồn tại. Mỗi script chạy tuần tự qua `pnpm run`. Một script bị lỗi hoặc bị gián đoạn
sẽ để lại tất cả các gate phía sau ở trạng thái `not-run`. Chỉ sử dụng một định nghĩa gate cho mỗi workspace.
Một dự án cung cấp đồng thời cả danh sách này lẫn `scripts/gates.mjs` sẽ không vượt qua bước xác thực.

Hãy đọc kết quả gate và danh sách artifact trước khi triển khai. Manifest
mô tả những gì đã được build; nhật ký kiểm toán của daemon mô tả bản phát hành nào
mà một stack đã tiếp nhận.

## Hiểu những gì được build và những gì đang chạy {#understand-what-is-built-and-what-is-running}

Một dự án sở hữu nhiều stack. Một release là bản build đã lưu trữ có thể được triển khai lên nhiều stack; việc build hoặc tải xuống bản build đó không khởi chạy bất kỳ ứng dụng nào. Hãy tách biệt các quan sát sau:

| Bằng chứng | Nội dung xác lập |
| --- | --- |
| Release manifest | Các commit mã nguồn, build gate và artifact đã đóng gói |
| Stack inventory hiện tại | Trạng thái tiến trình quan sát được, số lượng ứng dụng và khả năng kết nối đến node |
| Lần triển khai được ghi nhận gần nhất | Bản ghi audit `stack.start` mới nhất cho stack đó |
| Chứng thực (Attestation) | Những gì probe đã đo đạc, trên stack nào và vào thời điểm nào |
| Snapshot công bố Git | Kết quả công bố mã nguồn được ghi nhận tại thời điểm build; các bản build mới sẽ truy vấn origin đã khai báo |

Trong Console, hãy chọn dự án và mở **Releases**. Mục **Deployment state** liệt kê các stack của dự án, vị trí triển khai (placement), số lượng ứng dụng đang chạy/đã cấu hình và lần triển khai được ghi nhận gần nhất. Chế độ xem tương tự cũng xuất hiện trong trang chi tiết của release và stack. Các liên kết stack và release kết nối các chế độ xem này với nhau. Danh sách artifact tính dung lượng lưu trữ trên controller, trong phạm vi bộ lọc dự án đã chọn, chứ không phải số lượng bản triển khai đang hoạt động. Nhãn **High host load** ghi nhận việc mức tải trung bình trong 5 phút của máy chủ build vượt quá số nhân CPU khi các bước kiểm tra hoàn tất; kết quả của các gate vẫn được tách riêng.

Ví dụ: `dev: stopped, Apps 0/6` và `test: running, Apps 6/6` mô tả hai stack đã cấu hình trong đó chỉ có stack từ xa đang chạy. Một release lịch sử hiển thị cạnh `test` không chứng minh rằng các tiến trình đó vẫn đang dùng bản build ấy sau những lần cập nhật tiếp theo. Các owner phiên bản mới báo cáo biên nhận khởi chạy đã xác minh (verified launch receipts): release ID, SHA-256 của manifest gốc, SHA-256 của artifact, launch ID và thời điểm xác minh sẽ đi kèm với mỗi quan sát tiến trình. Console chỉ hiển thị **Launch release verified** khi mọi ứng dụng đang chạy được quan sát đều có bằng chứng khởi chạy đầy đủ và nhất quán. Các peer bị thiếu, owner cũ, manifest xung đột và tình trạng trộn lẫn nhiều release vẫn được thể hiện rõ ràng. Biên nhận xác định artifact đã được tiếp nhận lúc khởi chạy; nó không liên tục kiểm tra mã đã nạp vào bộ nhớ. Không bao giờ suy diễn danh tính khởi chạy từ bản ghi audit gần nhất, tên thư mục hay dấu vết build-cache. Một node không thể truy cập hoặc yêu cầu lấy inventory thất bại vẫn được xem là không xác định, chứ không phải đã dừng hoặc trống. Biên nhận khởi chạy tin tưởng node, process owner của nó và hệ thống tệp cục bộ; chúng không phải là chứng thực từ xa có chữ ký số để chống lại máy chủ bị xâm nhập hoặc một tiến trình khác có cùng quyền người dùng hệ điều hành.

Owner cũng báo cáo `generation` hiện tại của ứng dụng, độc lập với `launchId` của biên nhận. Bộ đọc dùng chung yêu cầu hai giá trị này phải khớp khi owner cung cấp generation. Cơ chế này bao gồm các thread worker, process pool và các ứng dụng chỉ có worker mà không có một PID chính duy nhất; `pid: null` không có nghĩa là ứng dụng đó đã dừng. Việc thay thế tiến trình con sẽ làm mất hiệu lực biên nhận hiện tại. Đối với các ứng dụng đã cài đặt, cơ chế thay thế tự động sẽ lặp lại quá trình xác minh tệp thực thi gốc và môi trường loader trước khi spawn. Khi thành phần tiến trình đã ổn định, owner kiểm tra lại release đã cài đặt và chỉ xác nhận chính xác các tiến trình con của supervisor và pool worker đang sống được quan sát xuyên suốt quá trình kiểm tra đó. Tệp bị thay đổi, quá trình tiếp nhận thất bại, worker bị thiếu hoặc thao tác dừng diễn ra đồng thời sẽ giữ trạng thái lý do là **unreported** một cách tường minh. Nhờ vậy, việc tái tạo worker thông thường có thể lấy lại biên nhận đã xác minh mà không cần khởi động lại toàn bộ ứng dụng. Một thao tác thay đổi kích thước (resize) hoàn tất một phần vẫn có thể xác nhận các thành viên thực tế; trạng thái sẵn sàng (readiness) và số lượng worker được yêu cầu vẫn là các quan sát tách biệt.

Một generation cũ hoặc sai định dạng không thể được cứu vãn chỉ nhờ có PID dương. Các owner cũ hơn không có generation vẫn giữ cách đọc dựa trên PID; các ứng dụng không có PID chính vẫn giữ trạng thái **unreported** cho đến khi một owner được cập nhật có thể quan sát quá trình khởi chạy của chúng. Chỉ riêng việc cập nhật backend không thể tự tạo ra bằng chứng còn thiếu này. Đối với các stack phân tán, mỗi replica vật lý mang generation và biên nhận riêng; một hàng tổng hợp không bao giờ thay thế cho một replica không khả dụng.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Lệnh chỉ đọc này sử dụng cùng mô hình với Console. Mã thoát `0` nghĩa là các quan sát hiện có đủ để kết luận báo cáo; `2` nghĩa là bằng chứng chưa đầy đủ, bao gồm trường hợp release hiện tại là unreported hoặc lịch sử/inventory không khả dụng; `1` nghĩa là lệnh thất bại. Kết quả JSON tách biệt `inventory`, `history` và `runningRelease` theo từng stack. Định dạng JSON cũ hơn của `list` và `show` vẫn giữ `deployedOn` để tương thích và định danh ý nghĩa của nó bằng `deploymentEvidence: "audit-history"`.

Khi thiếu bằng chứng khởi chạy hoặc bản cài đặt có thể đã thay đổi, hãy dùng **Inspect installed files** trên hàng Deployment state của stack, hoặc cờ `--inspect-installed` trong CLI. Đây là một thao tác chỉ đọc tường minh dành cho người xem (viewer); thao tác này không bao giờ tự chạy trong lúc polling trạng thái và không bao giờ khởi động lại ứng dụng. Node gắn kết lượt đọc của mình với các quan sát owner mới nhất về tiến trình, thời điểm khởi động và điểm vào (entry point), sau đó băm các tệp lưu trữ (archive) còn giữ lại và tệp bootstrap hiện tại. Controller đối chiếu mã SHA-256 của archive **và số byte** với mọi manifest dự án phù hợp.

Kết quả tách biệt release nền được lưu giữ với các chỉnh sửa đã cài đặt. Tệp bootstrap bị thay đổi hoặc bản build framework được báo cáo khác đi sẽ bị đánh dấu là **modified**. Các artifact được tái sử dụng có thể khớp với nhiều release: tất cả các ứng viên đều được hiển thị rõ ở trạng thái nhập nhằng (ambiguous). Một bootstrap khớp chỉ là bước kiểm tra cài đặt một phần; các tệp khác và bộ nhớ đã nạp chưa được chứng minh. Các quan sát trên đĩa không bao giờ tạo ra biên nhận khởi chạy. Việc thiếu archive, backend node không được hỗ trợ, không có dấu build (build stamp), lỗi catalog và thay đổi xảy ra trong lúc kiểm tra đều được báo cáo tường minh thay vì tạo ra kết quả khớp sai. JSON bổ sung một tập hợp `installed` riêng biệt mà không làm thay đổi `runningRelease`; các trường hợp có chỉnh sửa, nhập nhằng hoặc kiểm tra chưa hoàn tất cũng trả về mã thoát `2`.

Quá trình kiểm tra được giới hạn: một lượt quét trên mỗi node, tối đa 32 handle ứng dụng, 8 archive cho mỗi bản cài đặt, 512 MiB mỗi archive và 2 GiB dữ liệu archive đầu vào trên mỗi node. Các tiến trình con xử lý archive có thời hạn 10 giây và đầu ra giới hạn; tác vụ đọc đĩa của node có thời hạn 45 giây. Một stack kiểm tra tối đa 16 node với 4 yêu cầu đồng thời và báo cáo bất kỳ node nào bị loại trừ do hết ngân sách thời gian. Các bản cài đặt lớn hơn hoặc thiếu nguồn lưu trữ đòi hỏi một cuộc điều tra tính toàn vẹn riêng biệt. Không có đường dẫn tệp, biến môi trường hay nội dung archive nào được tiếp nhận từ người xem.

Nhãn trung lập **History: test** biểu thị một lần triển khai đã được ghi nhận. **Git: publication recorded** nghĩa là manifest đã ghi nhận kết quả công bố mã nguồn hợp lệ. **Git: unpublished source** nghĩa là nó ghi nhận kết quả âm tính, bao gồm cả trường hợp nguồn được chỉ định rõ là cục bộ. **Git: unverified** nghĩa là trình build không thể xác minh việc công bố. Các nhãn này mô tả bằng chứng về mã nguồn, không phải việc thực thi trên localhost, trạng thái tải lên artifact-store hay khả năng truy cập hiện tại của máy chủ Git.

Các bản build mới truy vấn các nhánh và tag hiện tại của origin đã khai báo. Chỉ riêng các remote ref được lưu đệm không thể xác lập việc công bố. Các manifest cũ hơn giữ lại quan sát theo dõi remote yếu hơn do trình build trước đây thực hiện; việc nâng cấp Console không củng cố hay viết lại các biên nhận đó. Hãy build lại để có được quan sát mới. Chính sách stack `requireOnRemote` hiện có tiếp tục đánh giá kết quả đã ghi nhận để quá trình nâng cấp không âm thầm làm mất hiệu lực các release đã ghim hoặc bản rollback.

Các cấu hình được nhập vào vẫn giữ lại namespace runtime của chúng. Trạng thái triển khai nối namespace đó với project/stack chuẩn tắc và chọn bản ghi mới nhất. Các bản ghi xung đột hoặc dấu thời gian không hợp lệ vẫn được giữ ở trạng thái bất định tường minh; không cần đăng ký thêm dự án nào.

Điểm vào an toàn cho trình duyệt `@omnitron-dev/omnitron/release-reading` xuất ra `readReleaseDeploymentState`, `stackDeploymentHistory` và `readSourcePublication` cho các client khác. Nó kết hợp các API stack và audit hiện có mà không cấp phát, khởi động, dừng hay triển khai bất kỳ thứ gì.

## Định danh phụ thuộc {#dependency-identity}

Để phát triển SDK cục bộ, hãy chạy `omnitron sdk init` để cài đặt hoặc nâng cấp pnpm hook được quản lý. Các ghi đè (override) dạng `file:` và `link:` tương đối được phân giải từ workspace tiêu thụ trong hồ sơ phát triển, bao gồm cả các phụ thuộc bắc cầu (transitive dependency). Sử dụng `omnitron sdk registry` cho các gói đã xuất bản hoặc `omnitron sdk vendored` cho các tệp archive đã được commit.

Gói bundle cục bộ mang theo các gói trong workspace và các ghi đè archive `file:` cục bộ. Nó yêu cầu pnpm cung cấp các ghi đè hiệu lực, kiểm tra hợp lệ tên gói của từng archive, và ghi nhận phiên bản cùng mã SHA-256 vào `BUNDLE.json`. Đích triển khai sẽ cài đặt đúng những byte đó. Một archive bị thiếu hoặc nằm ngoài workspace nguồn sẽ làm bản build thất bại thay vì âm thầm chọn gói đã xuất bản. Bản sao được xác minh lại một lần nữa trước khi hoàn tất bundle; việc thay đổi archive trong lúc đóng gói sẽ làm bản build thất bại. Nội dung archive, cấu hình phân giải và lockfile cũng tham gia vào bộ nhớ đệm build ứng dụng, bao gồm cả các thay thế cùng phiên bản.

Các phụ thuộc trực tiếp và phụ thuộc tùy chọn sử dụng cùng một ghi đè như các thành phần tiêu thụ bắc cầu. Các ghi đè phiên bản từ registry cũng được giữ lại. Các tệp nhị phân đặc thù theo nền tảng được cài đặt trực tiếp tại đích; cây `node_modules` của macOS không bao giờ bị sao chép sang Linux. Sau khi xuất bản một phụ thuộc lên npm, hãy cập nhật phiên bản và lockfile của nó, gỡ bỏ ghi đè archive cục bộ, và xác minh quá trình cài đặt sạch trước khi triển khai.

### Xác minh phụ thuộc từ registry {#promoting-a-dependency-from-npm}

Đối với một bản phát hành phối hợp của Xec hoặc Kysera, hãy so sánh từng phiên bản chính xác với mã SHA-512 mà bên xuất bản đã lưu. Một lượt tải lên đã được chấp nhận, một thẻ phân phối (distribution tag) và một tệp tarball có thể tải xuống có thể xuất hiện tại các thời điểm khác nhau. Hãy tải xuống theo tên gói và phiên bản chính xác từ một bộ nhớ đệm mới tinh để kiểm tra cùng chỉ mục với quá trình cài đặt. Nếu thao tác đọc này trả về `ETARGET` sau khi npm đã chấp nhận lượt tải lên, hãy giữ lại biên nhận gốc và thử đọc lại khi chỉ mục registry cập nhật.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.10'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

So sánh mã SHA-512 của các byte đã tải xuống với cả giá trị toàn vẹn (integrity) của registry và biên nhận chuẩn bị. Khi toàn bộ lô đều khớp, hãy cập nhật đồng thời các manifest và lockfile. Giữ mọi ngoại lệ về tuổi phát hành tối thiểu (minimum-release-age) giới hạn ở đúng một phiên bản gói chính xác đã được xác minh. Chạy hai bản build từ hai bản checkout sạch tách biệt với cùng tệp thực thi Node, phiên bản pnpm và mục tiêu (target). So sánh runtime, các archive ứng dụng và tài nguyên tĩnh, sau đó kiểm thử việc tiếp nhận các archive kết quả trên runtime mục tiêu. Các đăng ký release đang hoạt động vẫn tiếp tục trỏ đến các digest gốc của chúng.

### Theo dõi quá trình truyền tải từ xa {#following-a-remote-transfer}

Mở **Deployments** trong workspace của dự án hoặc chạy `omnitron --json stack progress <project> [stack]`. Mỗi lần khởi chạy stack từ xa sẽ gán một operation ID cho quá trình cấp phát và phân phối trên các node của nó. Mở rộng **Transfer details** để sao chép ID đó, dấu thời gian hoặc release đã chọn. Hai stack dùng chung máy chủ và tên ứng dụng vẫn có các quan sát tách biệt. Báo cáo mới nhất cho từng stack, node và ứng dụng được lưu trong bộ nhớ của controller. Một controller phiên bản cũ hơn có thể cung cấp báo cáo không có danh tính workspace. Console giữ các báo cáo đó sau một tùy chọn điều khiển tường minh. Sử dụng **Audit** để xem các lượt khởi chạy đã ghi nhận và **Releases** để xem bằng chứng về việc tiến trình đã nạp artifact nào.

## Xác thực các bản checkout mã nguồn được liên kết {#validate-linked-source-checkouts}

Các ứng dụng đang phát triển có thể dùng chung một bản checkout Omnitron nằm cùng cấp (sibling). Trình build release tái tạo bố cục tương đối đó bằng các bản sao (clone) sạch từ những commit đã ghim. Công cụ ứng dụng có thể sử dụng cùng cơ chế xác thực đó thông qua điểm vào chỉ dành cho Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Bộ lập kế hoạch (planner) từ chối trường hợp có nhiều thư mục gốc mã nguồn bên ngoài, các đích không thuộc workspace và các bố cục thoát ra ngoài thư mục build cô lập. Công cụ cũng phải kiểm tra rằng các liên kết đã cài đặt và package manifest có tồn tại. Các phụ thuộc đã xuất bản không cần bố cục checkout cùng cấp. Không thay thế cơ chế xác thực này bằng giới hạn số lượng liên kết cho phép: việc thêm một mô-đun framework không làm thay đổi khả năng tái tạo của bố cục.

## Xác minh hệ thống đã triển khai {#verify-the-deployed-system}

Một chứng thực (attestation) ghi lại những gì các probe đã đo được về một bản phát hành trên một stack được đặt tên.
Chỉ riêng việc build thành công không chứng minh rằng ứng dụng đã triển khai hoạt động đúng.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` chuẩn bị các probe riêng của bản phát hành trên node của stack và chạy chúng
theo lease triển khai của nó. Dự án cung cấp phần triển khai probe của mình.
Daemon ghi lại kết quả và nguồn gốc (provenance) của mã nguồn probe.

Thay vào đó, để gửi một kết quả đã thu thập sẵn:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Sử dụng một chế độ đầu vào: `--on-node` hoặc `--from`. Daemon kiểm tra độ mới
của chứng thực dựa trên lịch sử triển khai. Một lỗi probe đã ghi nhận vẫn giữ nguyên
là lỗi; việc lưu trữ kết quả không biến nó thành một gate đạt yêu cầu.

## Di chuyển bản phát hành giữa các máy {#move-a-release-between-machines}

Cấu hình `releaseStore` trong cấu hình daemon và lưu thông tin xác thực của nó
trong vault. Các lệnh truyền tải sử dụng kho artifact:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Lệnh pull kiểm tra bản phát hành nhận được trước khi cung cấp nó ở cục bộ.
`--root <dir>` thay đổi thư mục gốc của bản phát hành cục bộ. `push --repair` ghi đè lại
các đối tượng khi kho lưu trữ bị phát hiện hư hỏng; đây là một thao tác sửa chữa tường minh.

### S3 riêng trên node build {#private-s3-on-a-build-node}

Một S3 bucket có thể phục vụ các builder trên nhiều máy khác nhau. Hãy dùng endpoint HTTPS của nó khi các builder có thể kết nối trực tiếp. Đối với dịch vụ MinIO gắn với địa chỉ loopback, hãy cấu hình builder trên máy chủ lưu trữ bằng endpoint cục bộ của nó. Trên các builder khác, hãy thêm một route SSH tới cùng bucket đó trong cấu hình daemon. Omnitron sử dụng Xec để mở một socket chuyển tiếp riêng cho mỗi lần truyền tải. CLI, các tác vụ build và Console đều sử dụng cùng cấu hình này.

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

Tài khoản dịch vụ SSH chỉ cần chuyển tiếp cục bộ tới địa chỉ loopback dạng số và cổng đã khai báo. Hãy giới hạn khóa của tài khoản đó chỉ tới đích này. Tắt các phiên shell, agent forwarding, PTY và remote forwarding. Khóa riêng tư được mã hóa có thể chỉ định một mục trong vault tại `ssh.passphrase`. Trước khi bật route, hãy xác minh dấu vân tay máy chủ SSH thông qua đăng ký node hoặc một kênh tin cậy khác. Khóa S3 kiểm soát quyền truy cập một cách độc lập. Giới hạn phạm vi của quyền ghi (writer) vào các đối tượng thuộc dự án của nó và chỉ cấp cho quyền đọc (reader) quyền truy cập cần thiết để tải các bản phát hành đã xác minh.

Chạy `omnitron release preflight` hoặc mở **Releases → Build a release** để xem đích đã cấu hình. Việc kiểm tra này đọc từ cấu hình. Xác nhận khả năng phân phối thực tế bằng cách phát hành một bản release đã kiểm tra, pull nó trên một máy chủ khác và so sánh mã SHA-256 của chỉ mục (index). Một route SSH bị đóng sẽ hủy bỏ quá trình truyền tải. Lặp lại thao tác sẽ kiểm tra chỉ mục S3. Các endpoint loopback trên những máy khác nhau trỏ tới các dịch vụ riêng biệt trừ khi route được cấu hình. Hãy nâng cấp tất cả client tham gia trước khi đưa vào cấu hình SSH tùy chọn hoặc ghi các chỉ mục định dạng 2 vào một bucket dùng chung.

Đối với kho lưu trữ dùng chung, hãy cấp thông tin xác thực ghi độc lập cho tiền tố (prefix) của từng dự án và thông tin xác thực chỉ đọc cho các bên tiêu thụ của dự án đó. Cấp cho bên ghi quyền PUT có điều kiện và GET trên các đối tượng của dự án họ. Giữ danh tính quản trị trên máy chủ lưu trữ. Kiểm định quyền truy cập bằng một bản phát hành giả lập trước khi gán hồ sơ làm việc. Một bên đọc phải không thể ghi, một builder phải không thể ghi vào tiền tố của dự án khác, và một yêu cầu GET ẩn danh tới một chỉ mục đã biết phải thất bại. So sánh giá trị băm chỉ mục thực tế và các byte của tệp lưu trữ sau khi pull trên từng máy chủ tham gia và sau một lần truyền tải bị gián đoạn.

Một tài khoản OpenSSH chỉ dùng để chuyển tiếp có thể sử dụng `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` và `MaxSessions 0`. Tắt chuyển tiếp Unix-socket và reverse forwarding, agent forwarding, X11 và cấp phát PTY cho tài khoản này. Cấp một khóa riêng cho mỗi node và đảm bảo các khóa công khai được ủy quyền có thể đọc được bởi tài khoản đó. Xác nhận chính sách `sshd -T -C` đang có hiệu lực, đồng thời kiểm thử với một đích được phép và một đích bị từ chối. Lưu trữ thông tin xác thực SSH và thông tin xác thực S3 trong vault của từng node tương ứng.

Kiểm tra hỗ trợ bảo mật của máy chủ S3 cũng như khả năng tương thích với các thao tác ghi có điều kiện. Image MinIO Community được lưu trữ từ tháng 9 năm 2025 chấp nhận các thao tác ghi giả mạo unsigned-trailer trong các điều kiện được mô tả trong thông báo của nhà cung cấp. Một bucket cô lập và mạng riêng tư không thay thế việc xác minh chữ ký yêu cầu. [Thông báo bảo mật MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Lưu giữ các artifact có thể khôi phục {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Nếu không có `--yes`, lệnh prune sẽ báo cáo những gì nó dự định xóa. Việc dọn dẹp
thực tế sẽ bảo vệ các bản phát hành được nêu tên trong các bản ghi triển khai mới nhất.
Nếu lịch sử đó không khả dụng hoặc một bản phát hành được ghi nhận không có danh tính,
thao tác dọn dẹp thực tế thông thường sẽ từ chối chạy. Cơ chế bảo vệ này không chứng thực
danh tính tiến trình hiện tại; hãy giữ lại một cách tường minh các artifact khôi phục
và điều tra các lần triển khai ngoài luồng (out-of-band) trước khi xóa.

Việc lưu giữ artifact chỉ là một phần của quá trình khôi phục. Một ứng dụng trước đó
vẫn phải tương thích với schema hiện tại. Xem
[Sẵn sàng cho môi trường production](../deployment/production-readiness.md).

## Tích hợp công cụ dự án {#project-tool-integration}

Các probe và công cụ tài khoản đặc thù của ứng dụng thuộc về kho mã nguồn của ứng dụng.
Omnitron cung cấp lớp truyền tải đến node, điều phối triển khai và địa chỉ các container.

Môi trường container sử dụng `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` và `<PROJECT>_GATEWAY_CONTAINER`. Namespace
xuất phát từ tên dự án đã đăng ký, viết hoa toàn bộ và thay thế dấu câu bằng
dấu gạch dưới. Giá trị sử dụng tiền tố container thực tế của stack. Do đó, một dự án
tên `sample` sẽ nhận được `SAMPLE_PG_CONTAINER`, ngay cả khi các container của nó
dùng một tiền tố tùy chỉnh.

Giao ước này cho phép một ứng dụng riêng tư đóng vai trò là môi trường kiểm thử
tích hợp mà không đưa danh tính của nó vào framework.

Các công cụ TypeScript phía người vận hành có thể import `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` và
`StackInfrastructureManager` từ `@omnitron-dev/omnitron/operations`.
Đây là một điểm đầu vào phía server/CLI: không đưa nó vào các bundle trình duyệt
và để daemon lưu giữ thông tin xác thực truyền tải trong vault của nó. Các pipeline CLI
và Console thông thường vẫn là giao diện để chạy và theo dõi các lần triển khai.

### Xác minh biên nhận triển khai {#deployment-target}

Một Pipeline có thể hoàn tất thành công sau khi chuẩn bị xong một bản build. Để biết liệu nó
có kích hoạt đúng ứng dụng dự kiến hay không, hãy kiểm tra riêng mục tiêu đã lưu và
biên nhận thực thi. Các hàm trợ giúp trong
`@omnitron-dev/omnitron/deployment-target` trả lời ba câu hỏi.

| Câu hỏi | Kiểm tra |
| --- | --- |
| Đây có phải tuyến đích dự kiến không? | `registeredDeploymentTarget` đọc `OMNITRON_DEPLOYMENT_TARGET` từ một bước Xec vô điều kiện duy nhất không có thử lại hoặc phụ thuộc. Mục tiêu ràng buộc dự án, stack, ID node, commit người vận hành, phiên bản (revision) và giá trị băm artifact. Node phải khớp với bước đó. |
| Đây có phải yêu cầu đã được phê duyệt không? | `matchesDeploymentRequest` so sánh ID lần chạy và ID Pipeline, phiên bản định nghĩa dự kiến, mục tiêu và giá trị băm rà soát (review digest) tùy chọn. Một lần chạy có tham số hóa không thể đạt điều kiện. |
| Nó có báo cáo kích hoạt không? | `deploymentConfirmed` yêu cầu thành công cho cả lần chạy và bước Xec đơn lẻ đó, mã thoát bằng 0 và một dòng JSON cuối cùng chỉ chứa `status: "confirmed"` và `deployment` khớp tương ứng. |

Sử dụng `checkedDeploymentCatalog` trên hai kết quả đầu tiên của quá trình khám phá có phạm vi.
Nó loại bỏ các hàng không liên quan từ các controller cũ hơn bỏ qua phạm vi đó.
Một tuyến đường đã lưu không cấp bất kỳ quyền hạn nào. Đối với trạng thái tiến trình hiện tại,
hãy xem [bản phát hành đang chạy](#understand-what-is-built-and-what-is-running).

## Tham chiếu lệnh {#command-reference}

| Lệnh | Mục đích |
| --- | --- |
| `omnitron release build <project>` | Build các commit dự án và runtime đã được ghim |
| `omnitron release list` | Liệt kê các artifact trên controller và lịch sử triển khai đã ghi nhận |
| `omnitron release status <project>` | Quan sát vị trí đặt stack, trạng thái tiến trình và lịch sử triển khai tách biệt |
| `omnitron release show <id>` | Kiểm tra các commit, gate và artifact |
| `omnitron release attest <id>` | Ghi nhận kết quả probe cho một stack |
| `omnitron release push <id>` | Tải lên kho artifact đã cấu hình |
| `omnitron release pull <id>` | Tải về và xác minh một bản phát hành đã lưu trữ |
| `omnitron release prune` | Xem trước hoặc áp dụng chính sách lưu giữ |

Sử dụng `--help` trên một lệnh để xem bộ tùy chọn đầy đủ của nó.

## Chuẩn bị mà không làm ảnh hưởng bản phát hành đang chạy {#prepare-without-damaging-the-running-release}

Quá trình cài đặt ứng dụng từ xa sử dụng một thư mục riêng được định danh theo phiên bản gói và mã băm (digest) của artifact. Việc cài đặt lại một phiên bản gói không xóa thư mục đang chạy hiện tại. Nếu việc truyền tải, xác thực tệp lưu trữ hoặc kiểm tra đích thất bại, các tệp ứng dụng hiện có vẫn được giữ nguyên. Các bản phát hành đã kiểm định không bao giờ cài đặt gói khi vừa nhận được. Đường dẫn gói phát triển cũ tường minh có các bước kiểm tra cài đặt và engine riêng biệt; nó không phải là phương án dự phòng cho một bản phát hành đã kiểm định bị từ chối.

Biên nhận cài đặt ghi lại SDK và payload không thay đổi của ứng dụng, danh tính producer và consumer, đích thực thi chính xác và ràng buộc chủ sở hữu vật lý. Việc tái sử dụng biên nhận của chủ sở hữu khác sẽ bị từ chối ngay cả khi các byte SDK của nó khớp nhau. Bước chuẩn bị không đánh giá mô-đun ứng dụng. Một mục đã cài đặt phải vượt qua bước kiểm tra biên nhận trước khi nội quan khởi động (bootstrap introspection) hoặc thực thi tập lệnh; biên nhận bị thiếu hoặc bị chỉnh sửa không thể âm thầm biến nó thành một ứng dụng phát triển.

Đối với mỗi node, tất cả các artifact được chọn phải được cài đặt và di chuyển (migrate) thành công trước khi công bố các định nghĩa khởi động mới. Nếu một bước chuẩn bị thất bại, không có ứng viên nào trên node đó được kích hoạt. Các bước di chuyển thành công trước đó có thể đã được commit: đây không phải là một giao dịch trải rộng qua các cơ sở dữ liệu ứng dụng. Hãy sử dụng các thay đổi lược đồ (schema) tương thích ngược và các bản sao lưu cơ sở dữ liệu đã được xác minh.

Việc công bố bảo toàn định nghĩa của các ứng dụng nằm ngoài đợt triển khai được chọn, cập nhật các đường dẫn phát hành của hợp đồng nâng cấp máy chủ (host-upgrade) tường minh trong khi vẫn giữ lại các hook của nó, và ghi các tệp khởi động riêng tư thông qua thao tác thay thế tệp nguyên tử. Một ảnh chụp (snapshot) đăng ký riêng tư trên node hỗ trợ khôi phục cấu hình trước đó sau khi công bố hoặc đăng ký thất bại. Quá trình công bố nhiều tệp có thể bị gián đoạn; bước kiểm tra tiền điều kiện (preflight) của quá trình nâng cấp máy chủ sẽ từ chối cấu hình không nhất quán. Bản thân việc khôi phục cấu hình không chứng minh rằng các tiến trình đang chạy đã được khôi phục (rollback); hãy kiểm tra tình trạng sức khỏe của ứng dụng và kết quả triển khai.

### Dựng bản phát hành đi trước bản checkout đang chạy {#published-source}

Giả sử một bản checkout sạch đã đăng ký cần giữ nguyên ở bản sửa đổi A trong khi nhánh đã công bố của nó đã sẵn sàng cho bản sửa đổi B. Đối với một thao tác `xec update stack-auto`, hãy đặt một đối tượng `publishedSource` bên dưới `builder` trong một chính sách riêng tư tách biệt. Đối tượng này nhận chính xác ba trường.

| Trường | Bằng chứng bắt buộc |
| --- | --- |
| `localCommit` | SHA đầy đủ của A. Nhánh đang checkout, ref nhánh cục bộ và HEAD phải khớp nhau. |
| `commit` | SHA đầy đủ của B, một commit khác là hậu duệ của A. Ref theo dõi remote cục bộ và nhánh được remote công bố đều phải trỏ đến B. |
| `remoteSha256` | Chuỗi SHA-256 viết thường của URL fetch đã được phê duyệt, không có ký tự xuống dòng ở cuối. Remote phải có một URL fetch và một URL push giống hệt nhau. |

Bên phát hành (issuer) dựng một ảnh chụp sạch từ ref theo dõi đã xác minh, giữ nguyên bản checkout đã đăng ký và các phần phụ thuộc của nó tại chỗ. Bất kỳ thay đổi nào đối với một trong hai bản sửa đổi hoặc remote trước khi điều phối sẽ chặn bản cập nhật. Hãy giữ nguyên cùng một chính sách cho quá trình rà soát, chuẩn bị, kích hoạt và đối soát sau khi bị mất phản hồi. Một thay đổi nhánh sau đó không thể cho bạn biết liệu một thao tác đã điều phối có chạy hay không. Hãy kiểm tra biên nhận của nó trước khi đưa ra quyết định tiếp theo.

Chế độ này loại trừ `--watch`. Bỏ qua `publishedSource` để theo dõi nhánh cục bộ. Đối với việc bàn giao backend, hãy xác minh riêng mọi [biên nhận gắn kết lịch sử](./backend-handoff.md#historical-mounts).

### Kiểm thử chọn lọc, dựng trên issuer và gói ngoại tuyến {#selective-tests-and-issuer-builds}

- **Xem trước và thực thi kiểm thử chọn lọc:** xem trước những cổng kiểm thử (test gate) nào mà một bản dựng sẽ chạy tại một bản sửa đổi đã ghim trước khi bắt đầu dựng:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (truyền `--test-scope <digest>` được trả về sẽ gắn kết bản dựng với đúng lựa chọn đó; lưu ý rằng các bản sao nông (shallow clone) không có lịch sử `--test-base` không thể chứng minh tập hợp bị ảnh hưởng). Các dự án triển khai cổng chọn lọc cung cấp `scripts/gates.mjs --only=...`. Các stack nhập artifact của producer cũng có thể thực thi `release.requiredProducerGates` trong `StackReleaseRequirements`.
- **Dựng trên issuer và gói registry ngoại tuyến:** ủy quyền việc dựng bản phát hành cho một node issuer đã đăng ký bằng `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (hoặc kiểm tra kế hoạch dựng bằng `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Đối với các bản dựng trên issuer Linux x64 không có quyền truy cập registry trực tiếp, hãy cung cấp một bản sao (mirror) ngoại tuyến đã được xác minh thông qua `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Xác minh cây con web ngoại tuyến và `sourceStamp` bản địa (native):**
  `inspectReleaseArtifact` xác minh cả `subtree: { directory, manifestSha256, artifactSha256 }`
  cho các bản dựng web tĩnh và `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) cho các artifact bản địa.
- **Áp dụng SDK đóng gói nội bộ (vendored) và chuẩn bị khôi phục:** đóng gói nội bộ một bản sửa đổi Omnitron sạch bằng `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  và áp dụng nó thông qua `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Trước khi chuyển một stack consumer sang bản phát hành SDK registry mới, hãy chuẩn bị ảnh chụp khôi phục của nó bằng `omnitron sdk registry --prepare <candidate> --previous <checkout> --check`.

### Nhóm tài nguyên tĩnh bất biến {#immutable-static-asset-pools}

Để ngăn chặn lỗi `ChunkLoadError` khi người dùng giữ các tab mở xuyên suốt các đợt triển khai frontend, hãy giữ lại các tài nguyên đã băm trước đó trong nhóm tài nguyên bất biến của máy chủ tại `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json
```

Mỗi yêu cầu khai báo chủ sở hữu `(project, stack, app)` và một bản kê khai (manifest) SHA-256 toàn bộ thư mục. Quá trình công bố từ chối các xung đột URL có byte khác nhau, ghi lại một bản kê khai chờ xử lý bền vững để phục hồi sau sự cố, và trả về các phản hồi `404` thực sự với `Cache-Control: no-store` cho các tài nguyên không tồn tại (không bao giờ trả về trang HTML dự phòng của SPA). Các tập lệnh triển khai phía máy chủ có thể sử dụng `RemoteDeployer.carryPreviousBuildForward` (theo phạm vi chủ sở hữu), `immutableAssetsRoot(owner)` và `publishLocalAssets` từ `@omnitron-dev/omnitron/operations`.

### Dàn dựng gateway trong khi trang web cũ đang phục vụ lưu lượng {#prepare-gateway}

Đối với một gateway trực tiếp, hãy yêu cầu dàn dựng (staging) trong lần chuyển giao Files **đầu tiên**. Từ một bản checkout controller đã dựng với một chính sách ứng dụng đã được rà soát, hãy dừng lại ở bước chuẩn bị để kiểm tra kết quả trước khi chuyển đổi.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Bước chuẩn bị xác minh cây ứng viên trong khi trang web gốc vẫn đang hoạt động trực tuyến. Một bước chuẩn bị hiện có giữ nguyên các đầu vào ban đầu của nó. Khi kích hoạt, quá trình chuyển đổi `preserve` kiểm tra hạ tầng đang chạy cùng các cây nguồn và cây đích đã được rà soát. Quá trình hoàn trả cũng kiểm tra thế hệ (generation) được chọn.

Nếu bản phát hành thay đổi một mô-đun OpenResty hiện có, cả hai phía ngang hàng (peer) phải hỗ trợ `--stage-gateway-lua`. Hãy thêm cờ này cùng với `--stage-direct-gateway` trong lần chuẩn bị đầu tiên. Chỉ một tệp thông thường `lua/<name>.lua` với chế độ quyền `0644` được phép thay đổi trong cây đã gắn kết. Thư mục này phải tiếp tục được gắn kết ở chế độ chỉ đọc trong cùng container gateway đó.

Trong điểm dừng được giữ lại, bên nhận xác minh các byte đã gắn kết, kiểm thử cấu hình và cho phép tải lại (reload) một lần sau khi xác thực. Nó phải quan sát thấy các tiến trình worker thay thế ổn định dưới cùng một tiến trình master. Nếu thiếu phản hồi hoặc các worker bị trôi lệch (drift), hãy giữ lại cả hai bản dựng, bản ghi dừng và nhật ký (journal) của bên nhận. Hãy đối soát thao tác trước khi thực hiện hành động khác. Không lặp lại việc tải lại.

Nếu một lượt tải lên gateway trực tiếp bị từ chối trước khi công bố, CLI bên nhận sẽ thoát với mã `GATEWAY_UPLOAD_REFUSED` và bảo toàn nhật ký của bên nhận mà không sửa đổi bộ chọn trực tuyến (live selector) hay các ứng dụng đang chạy. Cả controller và CLI bên nhận đều có thể rà soát một lần thử lại chỉ dành cho nội dung tĩnh:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Bỏ qua `--stage-direct-gateway` và `--stage-gateway-lua` khi rà soát và thử lại; Xec sẽ khôi phục các đầu vào dàn dựng ban đầu từ nhật ký chuẩn bị. Bước rà soát xác minh yêu cầu ban đầu, cả hai cây ứng dụng đã cài đặt trên bên nhận, bộ chọn trực tuyến và bằng chứng từ chối (giao thức 1 kiểm tra một lượt tải lên bị từ chối còn nguyên vẹn khớp kích thước tệp lưu trữ và SHA-256; giao thức 2 xác minh niêm phong từ chối định kiểu). Việc thử lại chỉ dàn dựng cây tĩnh mà không cài đặt lại ứng dụng, không chuyển đổi bộ chọn hay tải lại gateway.

Đối với một stack cây làm việc cục bộ có các container được bảo toàn, hãy xem [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) để rà soát và chứng thực một thay đổi `lua/*.lua` cục bộ đối chiếu với các commit Git và các tệp đang gắn kết trực tiếp.

`omnitron fleet publish-assets` giữ lại riêng biệt các tài nguyên công khai bất biến. Chọn một ID node hoặc `--local` và cung cấp `--request` kèm thông tin chủ sở hữu và danh mục nguồn đã ghim. Biên nhận báo cáo các tệp đã thêm và đã tái sử dụng. Điều này có thể giữ cho các đoạn mã (chunk) đã băm cũ luôn khả dụng cho trình duyệt xuyên suốt quá trình chuyển đổi.

Giao thức triển khai sử dụng các lệnh ẩn trên bên nhận chạy dưới tài khoản dịch vụ đã đăng ký với các bộ mô tả tệp lưu trữ riêng tư `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, giới hạn 512 MiB) và kiểm tra danh tính bộ mô tả trước khi công bố:
`omnitron fleet verify-published` xác minh cả hai cây ứng dụng đã cài đặt và bằng chứng chủ sở hữu, `omnitron fleet probe-static` kiểm tra tài khoản dịch vụ và thư mục khóa riêng tư, `omnitron fleet receive-static` truyền luồng (stream) và xác thực tệp lưu trữ qua stdin, `omnitron fleet review-static` kiểm tra bằng chứng từ chối ở chế độ chỉ đọc, `omnitron fleet select-static` kiểm tra hoặc chuyển đổi bộ chọn trực tiếp, và `omnitron fleet gateway-operation` xử lý một lượt công bố đã được phê duyệt. Hãy chạy quy trình triển khai đã được rà soát thay vì gọi thủ công các lệnh thực thi này. Xem [hướng dẫn nâng cấp máy chủ](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/HOST-UPGRADES.md).

Đối với các bước di chuyển PostgreSQL bổ sung đòi hỏi dàn dựng một bản phát hành hoàn trả cùng SDK tương thích (`xec recovery-handlers`), xác minh các chương trình di chuyển registry lịch sử (`reviewRegistryCliRelease`) và điều phối một chủ sở hữu dữ liệu PostgreSQL đã đăng ký (`xec migrate-release`), hãy xem [Các bước di chuyển PostgreSQL bổ sung đã được rà soát](./migrations.md#reviewed-additive-postgres-migrations).

### Xác minh lần khởi động daemon tiếp theo {#verify-daemon-startup}

Trước khi nâng cấp daemon có kiểm soát, Omnitron so sánh danh mục đang phục vụ với cấu hình mà một daemon mới sẽ tải từ đĩa. Các ứng dụng bị thiếu hoặc đường dẫn phát hành cũ kỹ sẽ khiến bước kiểm tra tiền điều kiện thất bại trước khi dừng daemon. Tệp thực thi Node thực tế của một daemon được tách nhánh (fork) sẽ được ghi nhận và tái sử dụng cho lần khởi động lại có kiểm soát, mà không làm thay đổi liên kết Node toàn cục của máy chủ. Các bản nâng cấp systemd bảo toàn ràng buộc runtime của unit đã ghi nhận. Các bước kiểm tra sức khỏe riêng của ứng dụng phải vượt qua sau khi khôi phục.

Các node mới chưa có runtime sẽ mặc định sử dụng Node 22.23.4. Các runtime hiện có không bị thay thế trên phạm vi toàn cục bởi một đợt triển khai. Hãy kiểm tra khả năng tương thích engine của ứng dụng và sử dụng cấu hình runtime hoặc trình giám sát (supervisor) có phạm vi tường minh khi nâng cấp một máy chủ đang chạy các phần mềm khác.
