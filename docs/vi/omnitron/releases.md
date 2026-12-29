---
id: "vi/omnitron/releases"
slug: "/vi/docs/omnitron/releases"
title: "Bản phát hành và xác minh"
description: "Dựng bản phát hành từ commit dự án và runtime đã ghim, xác minh các artifact, chứng thực trên một stack và lưu giữ lộ trình khôi phục."
locale: "vi"
canonicalId: "omnitron/releases"
canonicalSha256: "d2c0f743769c5519"
---

# Bản phát hành và xác minh {#releases-and-verification}

`omnitron release` tách biệt việc dựng một artifact khỏi việc triển khai nó. Một bản phát hành ghi lại **commit dự án** và **commit Omnitron** được dùng để dựng các ứng dụng của nó. Quá trình dựng chạy trong các bản clone sạch và lưu trữ các gate, artifact cùng manifest của mình.

## Phát triển SDK cục bộ và triển khai từ registry {#local-sdk-development-and-registry-deployments}

[Cấu hình registry](../getting-started/package-registry.md#project) cho workspace của bạn. Cấp cho build runner một tài khoản chỉ đọc (reader) riêng biệt. Xác minh rằng các phiên bản đã ghim đều khả dụng trước khi tạo bản phát hành.

Commit chính xác các phiên bản nền tảng trong pnpm catalog của bạn và registry lockfile tương ứng được tạo ra. Với một bản checkout framework cục bộ, `omnitron sdk init` chuẩn bị một pnpm hook nhỏ cho repository sử dụng. Hãy commit hook đó cùng lockfile đã được cập nhật của nó. Dừng các ứng dụng trong working-tree trước khi chuyển đổi các dependency đã cài đặt của chúng. Từ workspace sử dụng:

```sh
omnitron sdk dev /work/framework --stack dev
```

Lệnh này dựng các gói đã chọn và xác minh độ phân giải vật lý của chúng trên các workspace importer. Một hồ sơ riêng dưới `.omnitron/dev-sdk` cung cấp các ghi đè cục bộ và pnpm lock cho các lệnh cài đặt thông thường, lệnh kiểm thử và IDE. Giữ lệnh tiếp tục chạy trong khi chỉnh sửa nền tảng. Nó theo dõi các thay đổi mã nguồn, chờ các bản dựng thành công, sau đó làm mới các ứng dụng trực tuyến bị ảnh hưởng có chính sách theo dõi được bật trong stack cục bộ được đặt tên. Một frontend Vite có thể phục vụ các module đã dựng của những gói được chọn thông qua đường dẫn HMR thông thường của nó. Bỏ qua `--stack` để tự quản lý việc tải lại ứng dụng. Dùng `--no-watch` để cài đặt riêng hồ sơ. Tiếp tục với `omnitron sdk dev --stack dev`. Lựa chọn đã lưu vẫn được giữ nguyên, nhưng trình theo dõi là một tiến trình nền trước (foreground): nó sẽ dừng khi lệnh đó thoát.

Việc thay đổi lựa chọn trước hết sẽ lưu giữ bản cài đặt dependency hiện tại và các đầu ra bản dựng trong `OMNITRON_DEV_CACHE`. Bản sao khôi phục này tách biệt với các bản sao lưu cơ sở dữ liệu ứng dụng: nó cho phép `sdk recover` khôi phục chính xác từng byte SDK trước đó mà không cần dựng lại hay phân giải dependency lần nữa. Hãy đặt bộ nhớ đệm trên một ổ đĩa phát triển có đủ dung lượng cho số byte lưu giữ được báo cáo. Một lần dựng lại đơn lẻ tường minh hoặc một lần khởi động đã qua rà soát cũng lưu giữ bản sao khôi phục khi lựa chọn đã được kích hoạt sẵn. Một lượt khớp bộ nhớ đệm Turbo (cache hit) vẫn có thể thay thế các tệp trong thư mục đầu ra.

Từ Omnitron 0.4.13, mỗi dòng tiến trình SDK nêu tên giai đoạn tiếp theo và cung cấp thời lượng của giai đoạn vừa hoàn thành cùng tổng thời gian đã trôi qua. Giai đoạn kiểm kê (inventory) đo lường các tệp đã chọn. Giai đoạn lưu giữ (retention) sao chép chúng và kiểm tra các bản sao. Giai đoạn xác minh (verification) kiểm tra lại các tệp gốc và lưu bằng chứng khôi phục. Số MiB được báo cáo bao gồm cả các dependency và đầu ra được tạo ra.

Các tác vụ đọc tệp, kiểm tra đầu vào, băm biên nhận, xác minh tệp nén và sao chép độc lập chạy với mức độ đồng thời có giới hạn (sao chép song song các cây thư mục đồng cấp qua các làn dùng chung, băm bằng worker-thread có thể hủy đối với các cây thư mục không tầm thường, và ngân sách file descriptor dùng chung trong quá trình xác minh tệp nén framework đã cài đặt). Các dòng tiến trình báo cáo số tệp thông thường đã hoàn thành, liên kết tượng trưng (symbolic link) và MiB logic tối đa một lần mỗi 2 giây trong giai đoạn `retain` và một lần tại `verify` (bao phủ số byte logic tính cả các ứng viên cache bị loại bỏ và tệp được clone, không phải dung lượng đĩa vật lý). Bằng chứng ghi lại nội dung, quyền (mode) và các liên kết tượng trưng theo thứ tự xác định. Nếu sao chép thất bại, tất cả các tiến trình ghi đang hoạt động sẽ hoàn tất trước khi thư mục staging riêng bị xóa. Quá trình khôi phục từ chối các chỉnh sửa từ bên ngoài hoặc một lượt ghi bị gián đoạn không thể xác định quyền sở hữu. Hãy dừng các bên tiêu thụ mã nguồn trước khi khôi phục; việc hết thời gian chờ (timeout) không phải là bằng chứng cho thấy một tiến trình ghi cũ đã dừng.

Đối với một stack trong working-tree đã được dừng có chủ đích, trước tiên hãy xác nhận rằng lần dừng cuối cùng của nó vẫn giữ lại hạ tầng. Lấy một bản rà soát khởi động mới trên trạng thái đã dừng đó, sau đó cung cấp digest của nó cho trình theo dõi SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Trình theo dõi sẽ dựng SDK và yêu cầu một lần khởi động cho trạng thái dừng đó. Các thế hệ ứng dụng đầu tiên được xác nhận sẽ thiết lập các biên nhận SDK. Nếu phản hồi bị thất lạc, hãy kiểm tra trạng thái được báo cáo trước khi thử lại. Các ứng dụng tự quản lý HMR của riêng mình (`watch: false`) được báo cáo riêng. Thêm `--no-watch` cho một lần khởi động đơn lẻ đã qua rà soát.

`omnitron --json sdk status` báo cáo nguồn gốc đang hoạt động và số lượng import đã xác minh. Thêm `--stack dev` để đối chiếu các biên nhận hiện có với các thế hệ hiện tại của tiến trình sở hữu (owner), bao gồm các chuỗi cập nhật runtime `local-sync` đã được chấp nhận được xác minh thông qua đường cơ sở `registrySdk` chỉ đọc được ghi lại trong quá trình chuẩn bị runtime cục bộ đã qua rà soát (giúp phân giải ranh giới `registeredPath` được liên kết tới `root` vật lý của nó và không bao giờ làm biến đổi các biên nhận cài đặt hoặc cấp quyền chọn/khôi phục SDK).
Sau khi dừng các ứng dụng sử dụng SDK phát triển, hãy chọn lệnh tương ứng với hình thức phân phối trong lockfile của dự án.

| Hình thức phân phối của dự án | Quay lại từ môi trường phát triển | Xác minh |
| --- | --- | --- |
| Gói npm | `omnitron sdk registry` | Các phiên bản đã cài đặt và mã SHA-512 khớp với registry lockfile đã đóng băng. |
| Tệp nén SDK đã commit | `omnitron sdk vendored` | Các Git blob của tệp nén, giá trị băm lockfile, các tệp gói đã cài đặt và các dependency framework bắc cầu đều khớp. |

Đặt `omnitron.release.frameworkInput` trong package manifest gốc thành `"registry"` hoặc `"vendored"` để yêu cầu đầu vào đó cho các bản dựng phát hành. Đối với bản phát hành dùng gói vendored, hãy cung cấp đầy đủ mã sửa đổi framework bằng `--omni-commit` và repository mã nguồn để tái dựng. Trình dựng sẽ kiểm tra các tệp nén trước khi cài đặt dự án. Dùng `omnitron sdk recover` nếu quá trình chuyển đổi hình thức phân phối bị gián đoạn.

## Dựng lại một artifact {#rebuilding-an-artifact}

Một bản dựng có mục tiêu phân giải cùng các tên stack như daemon. Nó đọc `omnitron.stacks.json` từ thư mục đã đăng ký trong bản checkout sạch, sau đó áp dụng các khai báo từ tệp ecosystem với độ ưu tiên cao hơn khi trùng tên. Việc lựa chọn artifact, các chương trình di trú cơ sở dữ liệu và tệp tĩnh gateway sử dụng ánh xạ đã phân giải đó. Một tệp stack không hợp lệ sẽ làm dừng quá trình dựng.

Đăng ký thư mục chứa cấu hình ecosystem. Trình dựng sẽ clone toàn bộ repository tại commit đã chọn và đọc cấu hình này từ đường dẫn đã đăng ký của nó. Bắt đầu từ đó, nó tìm tệp `pnpm-lock.yaml` đã được commit gần nhất đi ngược lên tới gốc repository. Thư mục chứa lockfile đó quản lý việc cài đặt dependency, các bản dựng workspace và các gate. Một cấu hình lồng nhau có thể dùng chung lockfile của monorepo. Manifest ghi lại đường dẫn tương đối của nó trong `project.directory`.

Khai báo `@omnitron-dev/titan` như một runtime dependency của mọi ứng dụng khởi động (bootstrap). Trong quá trình đóng gói, trình dựng phân giải điểm vào công khai (public entry point) của nó bên trong đồ thị ứng dụng đã cài đặt. Một dependency Titan chỉ được cung cấp bởi workspace cha sẽ không vượt qua bước kiểm tra này trước khi tệp nén được ghi.

Dựng từ các commit dự án và framework sạch cùng với các lockfile đã check-in và trình quản lý gói đã ghim của chúng. Dấu thời gian dựng trong một gói framework sạch là thời gian của commit; bản ghi phát hành ghi lại thời điểm bản dựng thực sự chạy. Một bản xuất mã nguồn không có siêu dữ liệu Git có thể cung cấp `SOURCE_DATE_EPOCH` tính bằng giây Unix nguyên cho dấu thời gian dựng. CI so sánh mã SHA-256 của hai tệp nén được biên dịch và đóng gói độc lập, đồng thời xác minh rằng việc thay đổi nội dung tệp hoặc quyền thực thi sẽ làm thay đổi mã băm.

Các mã băm tệp nén bằng nhau xác định các byte được bàn giao giống nhau. Bản thân chúng không nhận diện một tiến trình đang chạy, hay chứng minh rằng các native dependency được dựng cho macOS sẽ chạy trên Linux. Hãy sử dụng biên nhận khởi chạy và runtime tại đích khi kiểm tra một stack.

### Chọn vùng lưu trữ bản dựng {#choose-build-storage}

Trình dựng gốc, danh mục phát hành, việc kiểm tra và dọn dẹp artifact đều sử dụng cùng một `OMNITRON_RELEASES_DIR`. Nếu không có biến này, các bản phát hành nằm trong `$OMNITRON_HOME/releases` (mặc định: `~/.omnitron/releases`). Đặt biến này trong môi trường của cả controller và CLI để đưa các bản checkout mã nguồn, các dependency dựng đã cài đặt, nhật ký và artifact lên một ổ đĩa chuyên dụng.

Trước tiên hãy tạo các thư mục trên một ổ đĩa dựng đã được gắn (mounted). Ví dụ:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Thư mục phát hành phải là đường dẫn tuyệt đối và đã tồn tại. Một ổ đĩa không khả dụng sẽ làm thao tác thất bại; Omnitron không tạo đường dẫn gắn kết thay thế hoặc dự phòng về đĩa hệ thống. Các đầu ra dựng tạm thời sử dụng một thư mục riêng duy nhất bên dưới thư mục tạm gốc của hệ điều hành (`TMPDIR` trên macOS/Linux, `TEMP`/`TMP` trên Windows). Mỗi tiến trình con nhận thư mục riêng đó; việc hoàn tất bình thường, thất bại và hủy bỏ đều sẽ xóa nó. Việc tiến trình dựng bị chấm dứt đột ngột có thể để lại dữ liệu nháp. Giữ đường dẫn gốc tạm thời ngắn gọn khi các bài kiểm thử tạo Unix socket. `--keep-source` giữ lại các bản checkout mã nguồn, nhưng không giữ các tệp tạm.

Việc chọn vùng lưu trữ thuộc về máy chủ. Các ghi đè biến môi trường theo từng bản dựng không thể thay đổi những đường dẫn này. Việc thay đổi thư mục không di chuyển danh mục hiện có: hãy bảo toàn các artifact và đăng ký của nó, đồng thời điều phối mọi việc di dời với các bản dựng và triển khai đang hoạt động. Một controller đang chạy phải nhận cùng thiết lập đó thông qua quá trình kích hoạt thông thường đã được rà soát.

### Thẩm định trên một bản sao làm việc riêng biệt {#qualify-a-separate-working-copy}

Cài đặt các dependency trong mỗi bản checkout bằng phiên bản Node mục tiêu và phiên bản pnpm đã được dự án ghim. Giữ nguyên `verifyDepsBeforeRun: error`. Một symlink trỏ tới toàn bộ `node_modules` của bản checkout khác cũng tái sử dụng trạng thái workspace và các liên kết của bản checkout đó; chỉ riêng việc khớp lockfile không biến nó thành bản cài đặt của bản checkout này. Thay vào đó, hãy dùng chung [kho lưu trữ định địa chỉ theo nội dung](https://pnpm.io/symlinked-node-modules-structure) của trình quản lý gói. Trên một bản checkout mới, chạy các kiểm tra đã khai báo của dự án như bình thường:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Dùng `--offline` khi cài đặt nếu kho lưu trữ đã chứa mọi gói bắt buộc. Thiếu một gói sẽ là lỗi điều kiện tiên quyết. Giữ nguyên lockfile, các kiểm tra tính toàn vẹn tệp nén và các build script được phép. Chạy trực tiếp tệp thực thi kiểm thử bên dưới có thể giúp chẩn đoán lỗi, nhưng không chứng minh được rằng điểm vào thông thường của trình quản lý gói đã vượt qua. Các native dependency phải khớp với phiên bản Node, hệ điều hành và kiến trúc đã chọn.

Các kiểm tra trên bản sao làm việc bao phủ những tệp hiện diện trong lượt chạy đó. Đối với một bản phát hành, hãy commit mã nguồn dự kiến và sử dụng trình dựng hiện có. Nó tạo các bản clone mới, cài đặt từ lockfile đã đóng băng và ghi lại các gate cùng artifact đã khai báo. Đối với các tệp nén framework dạng vendored, hãy cung cấp đầy đủ mã sửa đổi nguồn của chúng và một repository cục bộ chứa mã đó; trình dựng sẽ tái dựng và xác minh từng byte của chúng. Quá trình tái dựng thực thi lệnh `pnpm run build` đã khai báo của framework, bao gồm mọi bước sinh mã/tạo tệp khai báo phụ trợ, với tính năng đọc bộ nhớ đệm Turbo bị vô hiệu hóa. Nó không thay thế bằng một danh sách tác vụ từng phần. Kết quả phải khớp với mã SHA-512 của mọi tệp nén đã commit trước khi việc cài đặt ứng dụng hoặc các gate chạy. Một Git repository cục bộ là nguồn được hỗ trợ và không yêu cầu phải push.

Các bản dựng gói SDK hiện tại phân giải trình biên dịch từ lockfile của workspace. Đối với SDK cũ hơn trong lịch sử, hãy giữ các công cụ dựng mà mã sửa đổi đó yêu cầu trong `PATH` của trình dựng cô lập. Nếu các build script của nó gọi `npx`, hãy đưa vào npm CLI đi kèm với bản phân phối Node.js đã ghim. Chạy bản dựng đã khai báo của gói trong cùng image, với cùng `PATH` và chính sách mạng, trước khi thẩm định toàn bộ bản phát hành. Biên nhận cho bản dựng đầy đủ sẽ định danh các artifact thu được.

Một thư mục controller cô lập giúp tách các đăng ký thẩm định và đầu ra khỏi registry của một controller đang chạy. Tạo một thư mục mới cho lần thử, để daemon của nó ở trạng thái dừng, và dùng cùng thư mục đó cho cả hai lệnh:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Đăng ký thư mục chứa `omnitron.config.ts`, thư mục này có thể nằm lồng bên trong một monorepo. Khai báo các gate thông qua `omnitron.release.gates` trong `package.json` của workspace hoặc tệp `scripts/gates.mjs` hiện có của nó (tệp này phải là một Git blob thông thường trong commit đã ghim), tuyệt đối không dùng đồng thời cả hai. Trường tùy chọn `omnitron.release.gateTimeoutMinutes` ánh xạ các tên `omnitron.release.gates` đã khai báo với thời hạn tính bằng phút nguyên (`1..1440`, mặc định `120` phút, được ghi nhận trong mỗi `GateOutcome.timeoutMs`). Trình dựng xác minh tên các gate, thời hạn chờ và phần thân script trong `package.json` — cũng như sự hiện diện và kiểu của `scripts/gates.mjs` — đối chiếu với Git commit đã ghim sau khi cài đặt và trước **mọi** gate script để các lifecycle hook không thể làm thay đổi chính sách gate sau khi checkout. Nếu không có cả hai, manifest ghi nhận `not-run`; bản thân một artifact không phải là bằng chứng cho thấy các bài kiểm thử đã đạt. `OMNITRON_HOME` cô lập trạng thái của controller, không cô lập cơ sở dữ liệu kiểm thử, cổng ứng dụng hay các dịch vụ bên ngoài. Hãy cấu hình riêng những thành phần đó cho các kiểm tra của dự án.

### Giữ nguyên ngữ nghĩa phân giải của trình quản lý gói {#keep-package-manager-resolution-semantics}

Một bản phát hành đã kiểm tra bảo toàn đồ thị phụ thuộc production được cài đặt từ lockfile đóng băng của nó. Cơ chế tái sử dụng bản dựng băm các quy tắc ghi đè pnpm đang có hiệu lực, thứ tự của chúng và nội dung các gói lưu trữ ghi đè cục bộ. Do đó, các tệp gắn phiên bản, bí danh (alias), bộ chọn theo gói cha và việc loại bỏ phụ thuộc đều tham gia vào cùng một định danh bản dựng mà không bị chuyển đổi sang quy tắc của trình quản lý gói khác. Thay đổi byte của gói lưu trữ tại cùng một đường dẫn sẽ làm mất hiệu lực tái sử dụng; một bản checkout giống hệt ở một đường dẫn tạm khác thì không. Các gói lưu trữ ghi đè cục bộ phải nằm trong workspace đã chọn và giữ nguyên các byte đã xác minh.

Gói mã nguồn cài đặt được bằng npm là một đầu ra khác. Các dạng ghi đè được hỗ trợ của nó hẹp hơn. Cụ thể, `parent>child` của pnpm chỉ nhắm vào phụ thuộc con trực tiếp, trong khi ghi đè lồng nhau của npm còn ảnh hưởng đến các phụ thuộc con cháu sâu hơn. Omnitron từ chối chuyển đổi không được hỗ trợ thay vì mở rộng phạm vi tác động của nó. Các gói lưu trữ cục bộ gắn phiên bản cũng yêu cầu đường dẫn phát hành đã kiểm tra:

```bash
omnitron release build <project>
```

Lệnh này đóng gói đồ thị đã cài đặt được xác minh cho mục tiêu đã chọn. Nó không nới lỏng các kiểm tra nguồn, lockfile, gói lưu trữ hay tiếp nhận lúc chạy. Xem [ngữ nghĩa ghi đè gốc của pnpm](https://pnpm.io/settings/dependency-resolution#overrides) và [ngữ nghĩa ghi đè gói của npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Tách biệt định danh kho lưu trữ khỏi thông tin xác thực {#keep-repository-identity-separate-from-credentials}

Địa chỉ kho lưu trữ trở thành thông tin xuất xứ bản dựng công khai trong CLI, Console và các manifest được xuất ra. Hãy dùng Git credential helper hoặc SSH agent để xác thực. Quá trình dựng bản phát hành từ chối các URL từ xa có chứa thông tin người dùng HTTP, mật khẩu, tham số truy vấn hoặc fragment trước khi clone hoặc ghi nhận các địa chỉ đó. Tên người dùng SSH thông thường và đường dẫn kho lưu trữ cục bộ vẫn được hỗ trợ.

Một manifest hiện có không an toàn hoặc sai định dạng sẽ được báo cáo là **invalid manifest** kèm lý do từ chối an toàn; nó không bị hiển thị như một bản dựng chưa hoàn tất. Danh mục giữ lại không cung cấp siêu dữ liệu thô của nó, bao gồm cả các manifest của bên tạo được nhúng bên trong. Kiểm tra tiếp nhận xác minh cùng các định danh đó mà không làm thay đổi các byte đã ghim của chúng. Hãy khôi phục manifest gốc đã xác minh hoặc tạo một bản phát hành mới với remote không chứa thông tin xác thực; việc chỉnh sửa manifest đã chọn sẽ làm mất hiệu lực mã băm digest của nó.

### Vận hành dự án độc lập {#independent-project-operations}

Nhóm dự án có thể gửi một tác vụ dựng trên bộ điều khiển từ CLI hoặc **Releases → Build** trong Console. Cả hai đều gửi đến cùng một dịch vụ Netron. ID tác vụ trả về dùng để định danh công việc trên mọi client. Việc đóng client vẫn giữ tác vụ dưới sự giám sát của bộ điều khiển.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Chạy `omnitron --json release preflight` để kiểm tra các công cụ đã cài đặt, khe dựng và khả năng hỗ trợ phát hành lên kho lưu trữ. Hộp thoại dựng trên Console đọc cùng các năng lực này và tôn trọng các bộ điều khiển cũ hơn chỉ có một trình dựng độc quyền. Các dự án khác nhau có thể dựng đồng thời. Một yêu cầu gửi trùng lặp sẽ bị từ chối kèm theo ID tác vụ hiện có. Dùng ID đó để theo dõi hoặc hủy tác vụ. Mặc định bộ điều khiển khởi chạy tối đa hai bản dựng, hoặc một bản trên máy dựng đơn CPU. Thiết lập `releaseBuildConcurrency` trong cấu hình thực thể để phù hợp với năng lực CPU, bộ nhớ, đĩa và dịch vụ kiểm thử. Các dự án tiếp theo sẽ chờ theo thứ tự gửi. Hủy một tác vụ đang xếp hàng sẽ loại bỏ nó trước khi cài đặt hoặc thực thi. Mỗi tác vụ đang chạy có thư mục mã nguồn, nhật ký, nhóm tiến trình và tín hiệu hủy riêng.

Các tác vụ đang xếp hàng và đang chạy xuất hiện trong chế độ xem **Releases** của dự án. Workspace toàn cục hiển thị các tác vụ đang hoạt động trên toàn bộ dự án. Người vận hành có thể hủy một tác vụ. Người xem có thể kiểm tra tiến độ của nó. Ghi đè biến môi trường yêu cầu quyền quản trị viên. Lịch sử tác vụ lưu giữ tên biến môi trường và lược bỏ giá trị của chúng. Sau khi bộ điều khiển khởi động lại, một manifest cuối cùng sẽ khôi phục kết quả. Một tác vụ chưa hoàn tất được xác định là bị gián đoạn và sẵn sàng để kiểm tra. Hãy gửi yêu cầu mới để thử lại tác vụ đó.

#### Triển khai bản phát hành đạt chuẩn {#deploy-a-qualified-release}

Hãy dựng trên máy khớp với mục tiêu thực thi, bao gồm tệp thực thi Node, ABI và libc. Điểm vào `release build` chạy trực tiếp ở tiền cảnh hỗ trợ các máy dựng CI cô lập không có bộ điều khiển đang hoạt động. Một kho phát hành dùng chung tương thích S3 đã cấu hình sẽ chuyển tải các bản phát hành đạt chuẩn giữa máy dựng và bộ điều khiển. Chỉ mục được xuất bản sau khi tất cả các byte đã đến nơi. Các trình ghi hiện tại định địa chỉ từng payload bằng SHA-256 và commit chỉ mục định dạng 2 bằng thao tác S3 PUT có điều kiện. Các trình xuất bản đồng thời với các bản dựng khác nhau dưới cùng một ID không thể ghi đè payload thắng cuộc. Các phép đo đồng thời của cùng một bản dựng sẽ hợp nhất vào chỉ mục hiện tại. Trình đọc xác minh từng payload và manifest trước khi cài đặt bản phát hành.

Hãy nâng cấp các bộ điều khiển xuất bản lên hoặc kéo về từ kho dùng chung trước khi bật ghi định dạng 2. Các trình đọc hiện tại cũng chấp nhận định dạng 1. Một chỉ mục cũ không thay đổi vẫn giữ nguyên ở định dạng 1. Việc cập nhật nội dung của nó hoặc chạy lệnh sửa chữa sẽ xuất bản một bản chụp định dạng 2 đã xác minh. Các ứng dụng đã cài đặt sẵn vẫn sử dụng lựa chọn cục bộ của chúng. Điểm cuối S3 phải hỗ trợ các thao tác PUT có điều kiện và ETag mạnh.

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

**Releases → Build a release** cung cấp tùy chọn **Publish verified build to shared store** khi bộ điều khiển quảng bá một đích đến đã được cấu hình. Cả hai client gửi cùng một tác vụ. Quá trình xuất bản bắt đầu sau khi tất cả các cổng kiểm tra đều đạt và các artifact được yêu cầu đã dựng xong. Biên nhận cuối cùng bao gồm SHA-256 của chỉ mục. Nếu bộ điều khiển bị mất phản hồi, hãy kiểm tra tác vụ và dùng `release push <id>` để đối soát bản dựng đã hoàn tất. Một máy dựng cô lập vẫn có thể chạy bản dựng tiền cảnh và xuất bản thư mục đã kiểm tra của nó bằng `release push` từ một máy đã được cấu hình.

**Releases → Deploy** và hộp thoại phát hành của stack chấp nhận một lựa chọn từ danh mục hoặc một ID phát hành chính xác. Kiểm tra ban đầu chỉ có quyền đọc. **Fetch and verify** chuyển một bản phát hành còn thiếu vào danh mục của bộ điều khiển và lặp lại bước kiểm tra tiếp nhận mục tiêu. Quá trình chuẩn bị cũng dàn dựng sẵn các gói lưu trữ đã cài đặt cho một stack cục bộ. Người vận hành trên các stack khác nhau cùng yêu cầu một bản phát hành còn thiếu sẽ dùng chung lượt tải xuống. Một thư mục cục bộ chưa hoàn tất được giữ nguyên để phục vụ điều tra. Lệnh `stack start --release` tường minh có thể tự tải về từ kho đã cấu hình. Cơ chế tự động khôi phục sử dụng lựa chọn đã được cài đặt.

Trong quá trình khởi chạy, CLI tương tác và Console hiển thị các quan sát thay đổi của node và ứng dụng cho dự án, stack và bản phát hành đã chọn. Hộp thoại có thể mở stack trong khi quá trình thực thi vẫn tiếp tục. Một lượt truyền tải hoàn tất hoặc luồng tiến độ không khả dụng không đồng nghĩa với việc khởi chạy đã hoàn tất. Sau khi triển khai, hãy kiểm tra biên nhận khởi chạy và mức độ sẵn sàng của ứng dụng. Khôi phục về bản cũ sử dụng bản phát hành đã xác minh trước đó thông qua cùng các thao tác tiếp nhận và khởi chạy. Hãy kiểm tra tính tương thích của cơ sở dữ liệu và giữ lại điểm khôi phục riêng cho stack khi một migration làm thay đổi dữ liệu bền vững.

Khe dựng và quyền thuê triển khai (deployment lease) bảo vệ các tài nguyên khác nhau. Trên các node tách biệt, các dự án triển khai độc lập. Các bản triển khai bất biến chờ tối đa năm phút cho một tiến trình ghi đã xác định trên node dùng chung. Thiết lập `settings.deploymentLeaseWaitSeconds` từ 0 đến 1800 trong phần khai báo stack. Giá trị 0 sẽ báo cáo xung đột ngay lập tức. `stack progress` và chế độ xem triển khai trên Console hiển thị node đang bị chiếm dụng và stack đang giữ nó. Các node khác đã giành được quyền sẽ được giải phóng trong lúc chờ. Một lần kiểm tra tiếp nhận mới sẽ diễn ra trước thao tác thay đổi đầu tiên sau khi hết xung đột. Một lệnh từ xa chưa được giải quyết cần được kiểm tra. Tất cả các node mục tiêu phải truy cập được để giành quyền thuê cho một bản triển khai bất biến.

Thiết kế control-plane mô tả ranh giới quyền sở hữu và các kịch bản sự cố cho các máy chủ dùng chung. [Kiểm toán và thiết kế triển khai đa dự án](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Kiểm tra xuất xứ migration {#inspect-migration-provenance}

Một artifact ứng dụng ghi lại gói Git sở hữu nó trong `artifacts[].packageSource`. Bản đồ `migrations` xác định các tệp migration được theo dõi; `migrationPrograms` xác định các module đầu vào được khai báo tường minh, bao gồm cả các registry có tên tệp không chứa `migrations`.

Mỗi mục được khai báo ghi lại đường dẫn nguồn, Git blob và SHA-256, cộng với đường dẫn đã biên dịch và SHA-256 từ bao đóng (closure) được đóng gói thực tế. Trình dựng sử dụng cùng quyền sở hữu cơ sở dữ liệu và các ghi đè stack như khi triển khai. Với `--for <stack>`, nó ghi lại các khai báo của stack đó. Khi không có stack nào được chọn, nó kết hợp các stack đã cấu hình và từ chối các liên kết xung đột. Nó xác minh các tệp vật lý và các byte nguồn đã commit mà không thực thi mã ứng dụng hay mã migration.

Xuất xứ chương trình không chứng minh được các migration nào đã chạy trong cơ sở dữ liệu, cũng như không kiểm kê mọi tệp mã nguồn đã import. Một registry có thể thay đổi khi thêm migration; dấu vân tay của nó tách biệt với bản đồ tệp migration bất biến. Trình chạy Kysera dùng chung vẫn chịu trách nhiệm so sánh phần thân các migration đã áp dụng với lịch sử cơ sở dữ liệu. Các ứng dụng được nhập vào giữ nguyên hồ sơ của bên tạo. Hồ sơ bị thiếu trong một artifact cũ hơn có nghĩa là **unknown**, và một bản đồ tệp migration rỗng không chứng minh được sự vắng mặt của các chương trình migration.

### Kiểm tra gói lưu trữ mà không cần chạy {#inspect-an-archive-without-running-it}

Sử dụng điểm vào công khai `@omnitron-dev/omnitron/release-archive` khi công cụ cần kiểm tra các module đã biên dịch, tệp nhị phân native hoặc tài nguyên tĩnh ở chế độ ngoại tuyến:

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

Lấy `trustedManifestSha256` từ lựa chọn bản phát hành đã được rà soát, độc lập với kho lưu trữ đang kiểm tra. Kết quả bao gồm artifact tiêu thụ, bên tạo và mục tiêu gốc của nó, bao đóng đã xác minh, cùng kích thước và SHA-256 của từng tệp được yêu cầu. Kho lưu trữ mặc định có thể được ghi đè bằng `releasesRoot`.

Quá trình kiểm tra tái sử dụng cơ chế tải bản phát hành, giải nén có giới hạn và xác minh bao đóng hoàn chỉnh. Nó chấp nhận mục tiêu khác với máy đang kiểm tra và không bao giờ import mã ứng dụng, khởi chạy tiến trình sở hữu hay ghi nhận lượt cài đặt. Các tệp được yêu cầu phải là thành phần vật lý thông thường. Việc băm được thực hiện theo luồng; `includeContents` cho phép lấy tối đa 4 MiB mỗi tệp và 16 MiB mỗi yêu cầu. Có thể yêu cầu tối đa 64 tệp, ngoài điểm vào khởi chạy. Các bản sao nháp riêng tư sẽ bị xóa dù thành công hay thất bại. Các giới hạn tài nguyên hiện có của trình xác minh toàn cây vẫn được áp dụng.

Điều này chứng minh tính toàn vẹn đối chiếu với manifest tin cậy, chứ không chứng minh quyền triển khai, việc vượt qua các cổng phát hành, hành vi ứng dụng hay tính an toàn của migration. Một gói lưu trữ cũ không có bản ghi về điểm khởi chạy đã biên dịch, bao đóng hoặc mục tiêu sẽ bị từ chối. Trình tải dùng chung xác minh tất cả các gói lưu trữ trong bản phát hành đã chọn, vì vậy một artifact anh em bị thiếu hoặc bị hỏng cũng sẽ khiến việc kiểm tra bị từ chối.

### Khớp đích thực thi {#match-the-execution-target}

Một kho lưu trữ ứng dụng đã kiểm chứng chứa mã đã biên dịch, các phụ thuộc production,
các gói tùy chọn đã cài đặt và các peer đã được phân giải. Hãy build nó với hệ điều hành,
kiến trúc, tệp thực thi Node và libc đích. `omnitron release show <release>` và
**Releases → Built with** hiển thị đích này. Các manifest cũ hơn hiển thị *Target not
recorded*. Đầu ra JSON cũng bao gồm digest của tệp thực thi Node.

Ứng dụng sở hữu toàn bộ SDK và bộ điều hợp bootstrap của riêng mình. Quá trình cài đặt
cục bộ và từ xa đều bảo toàn cùng một đồ thị phụ thuộc đã lưu trữ: các byte của gói, peer,
phụ thuộc tùy chọn và danh tính module vẫn giữ nguyên như những gì đã được bản build chấp nhận.
Một owner được cập nhật độc lập sẽ cung cấp khả năng giám sát tiến trình và chính xác tệp
thực thi Node; nó không thay thế các gói Titan hoặc Omnitron của ứng dụng.
Commit SDK của ứng dụng và commit của owner là các danh tính tách biệt và có thể khác nhau.

Cả hai luồng đều sử dụng cùng một cơ chế giải nén kho lưu trữ có giới hạn và xác minh
bao đóng (closure verification). Trước khi thực thi, chúng xác minh digest và kích thước
kho lưu trữ, điểm khởi chạy đã biên dịch, đồ thị gói riêng tư, toàn bộ payload, đích thực thi
và các tùy chọn Node được phép. Quá trình phân phối đã kiểm chứng (checked delivery) chạy ngoại tuyến,
không cài đặt thêm phụ thuộc hay liên kết lại đồ thị. Bất kỳ sự không khớp nào đều từ chối
thao tác kèm theo nguyên nhân; hãy build lại cho đích yêu cầu hoặc sửa đầu vào đã khai báo
thay vì chỉnh sửa một kho lưu trữ đã cài đặt.

Việc tiếp nhận từ xa và phân phối đã kiểm chứng sử dụng cùng một probe owner gốc đã được
xác thực. Probe này xác minh supervisor đã đăng ký, tiến trình đang chạy, runtime được niêm phong
và giao thức thực thi thường trú Netron riêng tư 1. Probe đo lường đích bằng tệp thực thi Node
thực tế của owner, độc lập với controller và shell đăng nhập SSH. Quá trình tiếp nhận đối chiếu
nền tảng, kiến trúc, phiên bản Node, native ABI, SHA-256 của tệp thực thi và libc với bên tạo ra
từng artifact. Một commit framework trùng khớp không thể thay thế cho bằng chứng này; các commit
framework khác nhau vẫn hợp lệ.

Backend tiếp nhận cung cấp trình giải nén từ runtime đã được chứng thực của nó; owner cung cấp
liên kết thực thi. ID owner, PID và epoch của controller được kiểm tra trước khi phân phối,
đăng ký và khởi chạy. Một giao thức không xác định, daemon gắn ghép (coupled daemon) hoặc
quyền cấp (grant) đã thay đổi sẽ khiến thao tác bị từ chối. Các kiểm tra này bảo toàn các
yêu cầu về vai trò và cô lập bên nhận (recipient-fencing) hiện có; chúng không phải là một giao dịch
xuyên suốt nhiều node. Một owner cũ hơn có thể chạy SDK tương thích riêng của ứng dụng mà không
cần tuyên bố các khả năng biên nhận khởi chạy (launch-receipt) mới hơn.

Thiết lập tùy chọn `NODE_OPTIONS=--max-old-space-size=<MiB>` phải khớp với giá trị được ghi
trong kho lưu trữ. Các đường dẫn module bổ sung, loader và preload không thể được chứng thực.
Sau khi khởi chạy, owner xác minh điểm vào (entry point) của ứng dụng, runtime và cây tệp đã
cài đặt. Biên nhận khởi chạy cho phép CLI và Console phân biệt lịch sử phân phối với bản phát
hành mà tiến trình thực sự đang chạy.

### Diễn giải một lần khởi chạy từ xa sau khi mất phản hồi {#remote-start-evidence}

Một kết nối bị gián đoạn để lại hai câu hỏi tách biệt. Node tiếp nhận đã khởi chạy ứng dụng chưa? Controller có thể xác nhận bản phát hành nào đang chạy không? Hãy kiểm tra biên nhận khởi chạy của bên nhận, số lượng ứng dụng đang trực tuyến và tình trạng sức khỏe ứng dụng trước khi lặp lại lệnh khởi chạy.

Controller có thể đọc chẩn đoán theo phạm vi của bên nhận sau khi phản hồi SSH bị mất. Nó phân biệt giữa kết quả đang chờ xử lý, hết thời gian chờ, mất kết nối daemon và cấu hình đã thay đổi. Một lần khởi chạy một phần có thể bao gồm số lượng ứng dụng đang trực tuyến. Đầu ra CLI thô vẫn nằm lại trên node tiếp nhận.

Quá trình cấp phát (provisioning) có thể chờ tối đa hai phút khi các kiểm tra duy nhất chưa hoàn tất là các probe kiểm tra sức khỏe Docker đầu tiên. Nó kiểm tra cùng các danh tính container và kết quả cấp phát hoàn chỉnh trước khi cài đặt ứng dụng.

### Ghim một stack cục bộ {#pin-a-local-stack}

Một stack cục bộ có thể tách biệt mã ứng dụng của nó khỏi bản checkout của lập trình viên.
Bản phát hành được chọn xác định kho lưu trữ và manifest được sử dụng cho các lần khởi chạy sau này.
Cấu hình của dự án đã đăng ký vẫn cung cấp các thư mục làm việc, môi trường, vị trí dữ liệu và
hạ tầng của nó. Một stack chưa từng chọn bản phát hành nào vẫn tiếp tục khởi chạy từ cây làm việc
(working tree) của mình.

Quá trình tiếp nhận so sánh các đầu vào mã nguồn của cấu hình với commit của bản phát hành.
Các lệnh import tương đối có thể trỏ tới các cấu hình ngang hàng hoặc các tệp dùng chung ở bất kỳ
đâu trong cùng repository; các tệp đó và các thư mục cấu hình được phân phối cùng bản phát hành
đều tham gia vào quá trình kiểm tra. Cả liên kết tượng trưng (symbolic link) được sử dụng lẫn đích
đã phân giải của nó đều tham gia: chỉ thay đổi liên kết không thể âm thầm chọn một cấu hình khác
có các byte hiện tại giống hệt nhau. Mọi liên kết được sử dụng đều phải được theo dõi (tracked),
bao gồm các liên kết trong đường dẫn thư mục; đích đã phân giải của nó phải nằm trong cùng repository
và không thể là một đầu vào mã nguồn bị bỏ qua (ignored). Các quy tắc tương tự áp dụng cho các
liên kết được sử dụng bởi các tệp cấu hình đi kèm. Liên kết chưa được theo dõi hoặc thoát ra ngoài
phạm vi, đích bị bỏ qua, mã được import từ bên ngoài repository, và mã nguồn nằm trong một Git
submodule không có liên kết xác minh riêng đều bị từ chối tiếp nhận.

Lỗi kiểm kê đầu vào (input-inventory error) sẽ dừng quá trình chuẩn bị; nó không âm thầm thu hẹp
tập hợp các tệp được kiểm tra. Các tệp runtime bị bỏ qua thông thường, chẳng hạn như các secret cục bộ
trên máy được cấu hình đọc tường minh, vẫn là các đầu vào runtime có nội dung byte không được xác minh
đối chiếu với commit bản phát hành. Ngoại lệ này không khiến mã được import bị bỏ qua hoặc đích
bị bỏ qua của một symlink được sử dụng trở thành hợp lệ để tiếp nhận. Một biên nhận nguồn (source receipt)
không chứng thực mọi tệp hoặc dịch vụ bên ngoài mà mã cấu hình tin cậy có thể đọc.

1. Build bản phát hành dự án cho đích thực thi cục bộ. Mỗi ứng dụng cần một điểm vào đã được
   đóng gói và một đồ thị phụ thuộc production hoàn chỉnh. Các ứng dụng bootstrap phải tự
   phân giải bộ điều hợp Titan và Omnitron tương thích của riêng chúng. Mặc định, tệp bootstrap
   được đóng gói là `dist/bootstrap.js`. Đặt `releaseEntry` của ứng dụng để chọn một tệp
   JavaScript đã biên dịch khác bên trong gói của nó.
2. Chạy `omnitron --json stack prepare-release <project> <stack> <release>`.
   Quá trình chuẩn bị sẽ xác minh các kho lưu trữ và dàn dựng (stage) chúng vào một thư mục riêng tư.
   Thao tác này có thể chạy trong khi stack đang phục vụ lưu lượng truy cập. Một quá trình chuẩn bị
   thành công có thể báo cáo `prepared: true`, `ok: false`, `state: "requires-stop"`. Các tệp đã
   sẵn sàng, nhưng các ứng dụng đang hoạt động vẫn dùng mã trước đó.
   Đối với một stack cục bộ được sở hữu độc lập, `declarations: "refresh-required"` có nghĩa là
   controller cần các khai báo từ ứng viên cụ thể này trước khi có thể rà soát việc bảo toàn hạ tầng.
   Quản trị viên chạy `omnitron topology refresh <project> <stack> --release <release>` trong khi
   bản triển khai hiện tại đang phục vụ. Kiểm tra mọi lỗi thu thập trên từng ứng dụng.
   Kiểm tra lại việc tiếp nhận và chạy `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`
   để xem xét các tài nguyên thực tế trước khi lên lịch dừng. Một vị trí triển khai (placement) yêu cầu dừng vẫn sẽ báo cáo trạng thái đó.
3. Ghi lại lựa chọn hiện tại từ `omnitron --json stack status <project> <stack>` và thống nhất một
   khung thời gian bảo trì ứng dụng. Để giữ cho cơ sở dữ liệu và các container khác của stack tiếp tục
   chạy, hãy xem xét `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, sau đó
   thực thi cùng chế độ đó với `--review <digest>`. Thao tác này dừng các ứng dụng, tắt tự động tiếp tục
   (automatic resume), đồng thời bảo toàn quyền sở hữu hạ tầng và bản phát hành đã chọn. Xác nhận mọi
   biên nhận dừng trước khi tiếp tục. Chỉ bỏ `--keep-infrastructure` khi kế hoạch đã xem xét có bao gồm
   việc gỡ bỏ container. Giữ sẵn bản phát hành trước đó hoặc cây làm việc để phục hồi.
4. Chạy `omnitron stack start <project> <stack> --release <release>`. Xác minh trạng thái sẵn sàng của
   ứng dụng và các kiểm tra sức khỏe đặc thù theo nguồn. Một lần khởi chạy thông thường tiếp theo, bao gồm
   cả quá trình khôi phục controller, sẽ chọn cùng manifest đó. Các lần tải lại dự án (project reload)
   bảo toàn mục bản phát hành vật lý.

Controller lưu ID đã chọn và mã SHA-256 của manifest vào SQLite. Owner giữ các ứng dụng ở trạng thái
bị cô lập (fenced) trong khi định nghĩa của chúng thay đổi. Nếu owner bị mất xác nhận (acknowledgement)
trong quá trình chuyển đổi, hãy kiểm tra stack trước khi ban hành lệnh khởi chạy tường minh để hoàn tất
thao tác. Nội dung bản phát hành bị thay đổi hoặc bị thiếu sẽ chặn việc khởi chạy.

Trước khi kiểm thử khả năng khôi phục sự cố controller, hãy kiểm tra để chắc chắn rằng
`execution.recovery.status` có giá trị `ready` cho thế hệ mới. Việc dừng hoặc khởi chạy một ứng dụng
sẽ làm mất hiệu lực chứng chỉ trước đó. Một sự cố xảy ra trước khi có chứng chỉ tiếp theo sẽ khiến
owner thường trú tiếp tục phục vụ các ứng dụng của nó và supervisor chờ đợi đối soát. Xem
[Khôi phục sau sự cố backend](./backend-handoff.md#recovery-after-a-backend-crash).

Để hoàn tác (roll back), hãy xác nhận các ứng dụng bị ảnh hưởng đã dừng và chạy lại cùng lệnh
khởi chạy đó với ID bản phát hành trước đó. Nếu nguồn ban đầu là cây làm việc, hãy sử dụng
`omnitron stack start <project> <stack> --working-tree`. Lựa chọn này ảnh hưởng đến các lần
khởi động lại sau đó. Các migration cơ sở dữ liệu, thao tác ghi bên ngoài và các sự kiện đến
trong thời gian ngừng hoạt động cần có kế hoạch tương thích và khôi phục riêng. Việc hoàn tác mã
nguồn không khôi phục các dữ liệu đó.

Việc ghim cục bộ yêu cầu một owner thực thi độc lập đang kết nối trên macOS hoặc Linux và digest
của tệp thực thi Node được ghi nhận tại thời điểm build. Một phân bổ (allocation) thuộc sở hữu của
controller khác sẽ lấy bản phát hành từ controller đó. Một gateway cục bộ đang phục vụ thư mục tĩnh
từ cây làm việc có thể thay đổi không thể sử dụng lựa chọn bản phát hành này. Một ứng dụng phụ thuộc
vào script hoặc symlink nằm ngoài kho lưu trữ phải đóng gói phụ thuộc đó trước khi có thể được ghim.

### Thay đổi các ứng dụng của một stack cục bộ {#changing-a-local-stacks-applications}

Hãy áp dụng cùng quy trình chuẩn bị release, dừng đã qua rà soát và khởi động tường minh khi một stack cục bộ thêm hoặc xóa ứng dụng. Một stack phát triển không ghim (unpinned) cũng sử dụng cùng hợp đồng owner với cấu hình đã đăng ký của nó. Owner phải công bố `stoppedStackReconciliation@1`. Lệnh CLI `stack prepare-release` và bước tiếp nhận release trên Console sẽ hiển thị các bản đăng ký được giữ lại nào sẽ bị thu hồi. Một owner phiên bản cũ hơn sẽ báo cáo yêu cầu nâng cấp owner trước khi release được chọn thay đổi.

1. Giữ lại cấu hình trước đó, release và kế hoạch khôi phục dữ liệu. Chuẩn bị cấu hình và release mới, bao gồm đầy đủ các bản lưu trữ (archive) từ producer cho bất kỳ ứng dụng nào được import. Chỉ riêng mã băm script của một shared worker không đủ để ghim SDK mà nó import.
2. Rà soát và hoàn tất việc dừng **toàn bộ stack cũ**. Danh mục được giữ lại của nó bao gồm cả những ứng dụng đã bị xóa khỏi cấu hình đích. Sử dụng `--keep-infrastructure` khi các cơ sở dữ liệu và các container khác của nó cần được giữ nguyên.
3. Khởi động release mới một cách tường minh. Owner sẽ xác minh chính xác các generation đã dừng, hủy các theo dõi mã nguồn (source watch) lỗi thời, cập nhật các định nghĩa được giữ lại và thu hồi các bản đăng ký nằm ngoài đồ thị đích. Sau đó, nó tiếp nhận quy trình khởi động bình thường theo thứ tự phụ thuộc. Log, artifact và hạ tầng đều được bảo toàn.
4. Xác minh release quan sát được và trạng thái hoạt động của từng ứng dụng. Sau khi controller bị gián đoạn, hãy kiểm tra trạng thái thực tế của owner và thử lại một cách tường minh thao tác khởi động đã chọn. Quá trình khôi phục nguội (cold recovery) đọc cùng lựa chọn trong SQLite đó. Quá trình khởi động hệ thống và tự động tiếp tục không bao giờ tự ý xóa các ứng dụng được giữ lại.

Để rollback, hãy dừng stack hiện tại, khôi phục cấu hình trước đó và chọn tường minh release trước đó của nó. Các bản đăng ký đã bị thu hồi trước đây sẽ được tạo lại từ các artifact nguyên bản đã niêm phong đó. Một kế hoạch lỗi thời, tiến trình thoát chưa được xác nhận, thao tác chưa hoàn tất hoặc thao tác ghi bền vững thất bại sẽ chặn quá trình chuyển đổi; chúng không được coi là một thao tác gỡ bỏ thành công.

Khi đó, một stack phát triển riêng biệt có thể cung cấp HMR trong khi một stack dịch vụ dùng chung giữ nguyên đồ thị producer đã niêm phong của nó. Việc tách một stack hỗn hợp hiện có vẫn đòi hỏi một lần dừng đã qua rà soát đối với tất cả ứng dụng thuộc stack cũ đó. Cơ chế này không cung cấp tính năng dừng hoặc chọn nguồn bền vững công khai theo từng ứng dụng, và không khiến việc chuyển đổi toàn bộ stack trở nên an toàn nếu không rà soát các dịch vụ dùng chung mà nó ảnh hưởng.

### Chế độ phát triển và release đã chọn {#development-mode-and-a-selected-release}

Một stack cục bộ có thể chạy từ cây làm việc (working tree) đã đăng ký hoặc từ một release đã chọn. Một host cục bộ, một bản checkout dự án được dùng làm `cwd` và `watch: true` không đồng nghĩa với việc mã nguồn đang chạy đến từ bản checkout đó. Hãy kiểm tra định danh release quan sát được và entry point của từng ứng dụng. Một máy chủ web tĩnh đã đóng gói không chạy Vite hay cung cấp HMR; việc chỉnh sửa bản checkout không thể cập nhật máy chủ đó.

Lựa chọn bền vững hiện tại áp dụng cho **toàn bộ stack**. `stack start --working-tree` thay đổi các lần khởi chạy sau cho tất cả các ứng dụng của stack đó và yêu cầu một lần dừng đã qua rà soát đối với stack đó. `project reread` bảo toàn release đã chọn. Hiện tại chưa có cơ chế chuyển đổi bền vững theo từng ứng dụng giữa mã nguồn working-tree và mã nguồn release. Không tự ý thay thế payload đã cài đặt hoặc định nghĩa lại một mục nhập owner để giả lập cơ chế đó: làm vậy sẽ bỏ qua quy trình lựa chọn và có thể bị mất khi khôi phục.

Một quá trình chuyển đổi đáng tin cậy theo từng ứng dụng đòi hỏi cùng một lựa chọn nguồn được lưu bền vững trong quá trình khởi động, đọc lại và chẩn đoán, cùng với một quá trình chuyển đổi owner được giới hạn phạm vi cho các ứng dụng đã chọn. Nó phải bảo toàn định danh của các tiến trình khác, tồn tại qua sự cố gián đoạn controller và giữ lại nguồn trước đó để rollback. Cho đến khi hợp đồng đó được triển khai và thẩm định, một stack chứa các dịch vụ khoa học hoặc production dùng chung không được phép chuyển sang chế độ phát triển chỉ để sửa lỗi frontend.

### Sử dụng một ứng dụng từ dự án khác {#use-an-application-from-another-project}

Một consumer có thể ghim một ứng dụng từ một release của producer được build độc lập. Release của producer phải đã tồn tại trong kho lưu trữ release của controller. Lấy ID và giá trị `manifestSha256` chính xác của nó bằng lệnh `omnitron --json release show <release-id>`; Console hiển thị cùng giá trị digest này trong mục **Releases → Built with → Manifest SHA-256**. Ghi lại cả hai giá trị vào cấu hình của consumer:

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

Build consumer thông qua lệnh `omnitron release build` thông thường. Lệnh này sẽ kiểm tra các cổng kiểm duyệt (gate) của producer, kích thước và digest của bản lưu trữ, entry đã đóng băng, nguồn gói và đích thực thi. Một bản lưu trữ cũ không có các bản ghi đó không thể được import. Một bí danh (alias) ở phía consumer chỉ đổi tên ứng dụng trong stack của nó; nó không build lại bản lưu trữ hay thay thế SDK của producer. Consumer mang chính xác các byte manifest của producer và bản lưu trữ của nó, nên nó vẫn hoàn toàn tự chứa nếu release độc lập của producer sau này bị xóa khỏi kho lưu trữ. Các lệnh import lồng nhau vẫn bảo toàn mọi tham chiếu producer và kết quả gate độc lập của từng producer.

Trong **Releases → Artifacts**, hãy mở rộng phần nguồn của một ứng dụng để xem repository và commit của producer, commit của SDK, đích thực thi và chuỗi manifest. Đầu ra dạng văn bản và JSON của CLI cũng hiển thị cùng nguồn gốc theo từng ứng dụng này. Các trường nguồn cấp cao nhất của consumer vẫn mô tả bản build của chính nó. Đây là các đầu vào build đã được ghi nhận; các quan sát khởi chạy hiện tại vẫn nằm trong **Deployment state**.

Các ứng dụng được import hiện sử dụng cơ chế cài đặt release **cục bộ** đã xác minh. Hãy chuẩn bị và chọn release của consumer như đã mô tả ở trên. Tệp thực thi Node, ABI và nền tảng của producer phải khớp với execution owner cục bộ, đồng thời adapter và các phụ thuộc của riêng nó phải nằm bên trong bản lưu trữ. Thư mục làm việc mặc định của nó là gói đã cài đặt. Một `cwd` tường minh có thể trỏ tới dữ liệu có thể thay đổi bên ngoài, nhưng không được đưa lại mã nguồn runtime hay các phụ thuộc từ một bản checkout phát triển. Một mục nhập `releaseFrom` cũng không thể ghi đè `bootstrap`, `script`, `releaseEntry`, `releaseRoot` hay bật watcher.

Quá trình chuẩn bị xác minh mã nguồn mà không thực thi bootstrap của producer. Các chi tiết về điều kiện tiên quyết và cấu trúc liên kết vẫn chưa xác định cho đến khi khai báo của nó khả dụng thông qua vòng đời ứng dụng thông thường; một import chưa được phân giải sẽ được báo cáo tường minh. Khi thay thế một release đã chọn, các bước kiểm tra migration sẽ so sánh gói producer thực tế và các tệp migration hiện có của nó. Việc thiếu thông tin nguồn gốc trước đó hoặc các migration đã áp dụng bị thay đổi sẽ chặn bản cập nhật.

Việc triển khai từ xa một ứng dụng được import sẽ bị từ chối trước khi thực hiện cấp phát hạ tầng hoặc thay đổi bản đăng ký. Thao tác này cần các khai báo triển khai do producer thu thập và một owner từ xa tương thích; một import cục bộ không cấp các khả năng đó. Các owner cục bộ cũ hơn có thể chạy gói đã xác minh trong khi không báo cáo biên nhận khởi chạy. Release đã chọn và các tệp đã kiểm tra vẫn là bằng chứng hữu ích, nhưng cả hai đều không được trình bày như một định danh tiến trình hiện tại đã được xác nhận.

### Gắn một artifact của release vào dịch vụ Docker cục bộ {#mount-a-release-artifact-in-a-local-docker-service}

Hãy sử dụng `infrastructure.artifactVolumes` khi một dịch vụ chẳng hạn như gateway cần các tệp được đóng gói trong một artifact của ứng dụng. Ví dụ, một gateway có thể phục vụ thư mục `dist/public` của một ứng dụng đã ghim có tên là `web`:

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

Khai báo `web` trong `apps`. Đặt `enabled: false` khi gateway phục vụ các tệp của nó và stack không nên khởi động tiến trình web nào. Trình build release sẽ bao gồm artifact được tham chiếu, kiểm tra khai báo gắn kết và ghi nhận bất kỳ chương trình migration nào đã khai báo. Việc build release consumer đầu tiên không yêu cầu stack đang chạy hoặc bản cài đặt consumer có sẵn.

Trước khi khởi động stack, hãy chuẩn bị và chọn release của consumer. Omnitron xác minh payload đã cài đặt và gắn thư mục của nó ở chế độ chỉ đọc tại `target`. Phần chẩn đoán stack trên CLI và Console sẽ nêu tên ứng dụng, dịch vụ và đích vẫn đang chờ được chọn. Chế độ xem cấu trúc liên kết có thể hiển thị dịch vụ đã khai báo trước khi artifact của nó được cài đặt.

### Đọc nguồn gốc của ứng dụng đang thực thi {#read-the-executing-applications-origin}

Một ứng dụng đã đóng gói có thể sử dụng entry point công khai `@omnitron-dev/omnitron/runtime` để gắn kết đầu ra bền vững của nó với các byte đã được tiếp nhận cho lần khởi chạy đó. Quá trình bootstrap thông thường của Omnitron cung cấp `RUNTIME_CONTEXT` thông qua cơ chế dependency injection của Titan trước khi các eager provider khởi tạo. Điều này không thêm phụ thuộc vào Omnitron cho bản thân Titan.

`InstalledRuntimeContext` có hai trạng thái tường minh:

| Trạng thái | Ý nghĩa | Hành vi của ứng dụng |
| --- | --- | --- |
| `verified` | Entry đã biên dịch, payload đã cài đặt, liên kết SDK, tệp thực thi Node và các tùy chọn được phép khớp với biên nhận cài đặt nội bộ. | Ghi lại định danh của producer và consumer cùng với đầu ra mới. |
| `unavailable` | Môi trường phát triển hoặc bản cài đặt cũ không có hợp đồng nguồn gốc tương thích. | Báo cáo nguồn gốc không xác định hoặc từ chối thao tác yêu cầu thông tin đó. |

Metadata sai định dạng, payload bị thay đổi hoặc runtime không khớp sẽ ném ra `RuntimeOriginVerificationError`. Các lỗi này không bao giờ chuyển thành trạng thái ngữ cảnh `unavailable`. Các tiến trình con bootstrap đã xác minh phải nạp các module đã biên dịch từ cùng bản cài đặt đã được kiểm tra đó. Môi trường phát triển trên working-tree vẫn giữ nguyên đường dẫn nạp thông thường của nó.

Ngữ cảnh đã xác minh chứa `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` và `observedAt`. Các artifact được import giữ lại release, manifest, bản lưu trữ, commit dự án và commit SDK của producer ban đầu. Consumer ghi nhận riêng release đã chọn và bí danh ứng dụng. Quá trình chuẩn bị cục bộ và tạo biên nhận từ xa sử dụng cùng một ánh xạ nguồn gốc. Khi một owner tương thích xác minh liên kết consumer, CLI và Console sẽ nhóm các ứng dụng của nó dưới release đã chọn đó và giữ lại từng producer ban đầu trong phần bằng chứng mở rộng. Do đó, các producer khác nhau trong cùng một release consumer không bị hiểu nhầm là các bản triển khai xung đột. Bằng chứng consumer bị thiếu hoặc sai định dạng không bao giờ trở thành một lựa chọn đã xác nhận; các biên nhận khởi chạy cũ vẫn giữ nguyên ý nghĩa ban đầu.
Các bản import từ xa vẫn chịu các giới hạn triển khai đã mô tả ở trên.

`ownerAttestation` có giá trị tường minh là `null`: việc xác minh payload lúc khởi động không phải là biên nhận khởi chạy của process-owner hay quá trình xác minh liên tục bộ nhớ đang chạy. Một owner cũ hơn có thể thực thi ứng dụng trong khi định danh khởi chạy của nó vẫn chưa được báo cáo. SDK ứng dụng không thể bổ sung các khả năng của owner không được hỗ trợ.

Đối với một script đã biên dịch độc lập, hãy gọi `verifyInstalledRuntime(new URL(import.meta.url))` trước khi bắt đầu xử lý công việc. Lệnh này xác minh chính entry của script thực tế; các biến môi trường, Git HEAD của bản checkout mã nguồn và phiên bản gói không thể thay thế được. Các DTO trên trình duyệt có thể sử dụng `ArtifactIdentity`, `assertArtifactIdentity` và `parseArtifactIdentity` từ `@omnitron-dev/omnitron/runtime/identity` mà không cần import các API hệ thống tệp hoặc tiến trình. Thao tác phân tích cú pháp chỉ xác thực sáu trường định danh; nó không tiếp nhận artifact hay chứng minh rằng bên gọi đã cung cấp metadata trung thực.

Đối với một bộ thu thập dữ liệu, hãy commit một phiên thu nhận (ingestion session) cùng ngữ cảnh này trước khi mở luồng bên ngoài và bảo toàn định danh phiên đó xuyên suốt quá trình xử lý ở các bước sau. Không gắn nhãn lại các dòng dữ liệu lịch sử hoặc thông điệp của producer khác bằng runtime của bộ tổng hợp hiện tại. Hãy giữ trạng thái thiếu bằng chứng lịch sử một cách tường minh.

### Đóng gói một release đặc thù theo dự án {#package-a-project-specific-release}

Hãy sử dụng entry point không giao diện `@omnitron-dev/omnitron/release-archive` khi một dự án tự bổ sung manifest đã ký hoặc các artifact native của riêng mình. Đưa các tệp đã phê duyệt vào một thư mục staging mới, sau đó tạo các mã băm trước khi thêm manifest của bạn.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` từ chối các symlink. Trình ghi bản lưu trữ cũng hỗ trợ các liên kết tương đối nội bộ cho đồ thị phụ thuộc, sắp xếp các mục, bảo toàn bit thực thi và loại bỏ dấu thời gian của hệ thống tệp. Cơ chế tạo độc quyền bảo vệ một release hiện có khi hai trình build hoàn thành cùng một lúc.

## Xây dựng và kiểm tra {#build-and-inspect}

Đăng ký dự án và commit tệp `pnpm-lock.yaml` của dự án đó. Commit dự án được chọn quyết định cách controller lấy framework.

- **Package registry.** Khai báo `@omnitron-dev/omnitron` trong một importer của workspace. Controller phân giải cấu hình registry của dự án, đối chiếu các tệp lưu trữ gốc với giá trị băm SHA-512 trong tệp khóa, xác minh commit nguồn chung của chúng và kiểm tra các tệp gói đã cài đặt. Không cần có một bản checkout Omnitron nằm cạnh. Các tệp lưu trữ phải chứa một `gitHead` đầy đủ; các gói cũ hơn không có bằng chứng đó không thể xác định được commit framework của chúng. Thông tin xác thực registry thuộc về cấu hình trình quản lý gói, không thuộc về manifest phát hành.
- **Tệp lưu trữ framework đã commit.** Một workspace có thể ghim các tệp tarball framework cục bộ trong Git. Cung cấp commit nguồn chính xác bằng `--omni-commit <sha>`. Trình dựng bản phát hành sẽ dựng lại commit đó một cách độc lập từ nguồn đã chọn, so sánh nội dung gói với các tệp lưu trữ, kiểm tra giá trị băm SHA-512 trong tệp khóa và xác minh các tệp gói đã cài đặt. Không bắt buộc phải có nhà cung cấp dịch vụ lưu trữ hay tên nhánh cụ thể nào. Một manifest do dự án sử dụng tự viết ra không thể tự mình chứng minh nguồn gốc gói.
- **Checkout được liên kết.** Đối với việc phát triển framework, hãy trỏ các liên kết workspace tới một bản checkout Omnitron duy nhất. Controller sẽ dựng các gói được liên kết từ bản sao sạch của nó. Việc trộn lẫn các gói framework từ liên kết và từ registry sẽ làm quá trình dựng thất bại.

### Đọc kết quả bản dựng {#read-the-build-result}

Một manifest được lưu giữ đồng nghĩa với việc đóng gói đã hoàn tất; nó không có nghĩa là bản phát hành đã vượt qua các bước kiểm tra. CLI và Console diễn giải cùng một kết quả cổng kiểm tra và tạo tác đã ghi nhận. `release build` chỉ thoát với mã **0** khi mọi kiểm tra được ghi nhận đều đạt và không có tạo tác nào thất bại, **1** khi có một kiểm tra hoặc tạo tác thất bại, và **2** khi các kiểm tra bị thiếu hoặc chưa hoàn thành (bao gồm `--skip-gates`, hết thời gian chờ và các kiểm tra bị buộc dừng). Một lỗi thất bại được ưu tiên hơn các kiểm tra chưa hoàn thành. Các tín hiệu và ngoại lệ dựng trước đó vẫn giữ mã thoát khác 0 thông thường của chúng.

Console đánh dấu một bản dựng không thành công là thất bại, hiển thị lý do cụ thể của cổng kiểm tra hoặc tạo tác, đồng thời lưu giữ ID bản phát hành, manifest, nhật ký và từng kết quả riêng lẻ để chẩn đoán. Việc vượt qua kiểm tra bản dựng không tự động cấp phép triển khai: các bước xét duyệt về đích đến, nguồn, runtime, vai trò và vòng đời vẫn chạy khi chọn bản phát hành.

### Chọn nguồn SDK {#choose-an-sdk-source}

Vị trí kho lưu trữ và độ tin cậy là hai khía cạnh tách biệt. Omnitron sử dụng Git thay vì API của nhà cung cấp dịch vụ lưu trữ để kiểm tra lịch sử mã nguồn. GitHub, GitLab, máy chủ riêng, bản sao (mirror) và kho lưu trữ cục bộ đều dùng chung một hợp đồng. Kho lưu trữ của gói chính thức chỉ là giá trị mặc định do siêu dữ liệu của nó cung cấp, không phải là yêu cầu bắt buộc của nền tảng.

Lưu giữ các thiết lập mặc định của dự án bên cạnh các cổng kiểm tra phát hành hiện có trong tệp `package.json` của workspace:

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

`repository` chọn nguồn SDK thực tế. `ref` là tùy chọn: một giá trị đầy đủ dạng `refs/heads/...` yêu cầu commit chính xác phải thuộc về nhánh đó; một giá trị đầy đủ dạng `refs/tags/...` yêu cầu commit đó phải khớp với thẻ (tag) đó. Bỏ qua trường này không ngụ ý dùng nhánh `main`. Cấu hình được đọc từ commit dự án đã chọn. Việc lựa chọn tuân theo một thứ tự duy nhất: ghi đè theo bản dựng, `omnitron.framework` đã commit, sau đó là siêu dữ liệu kho lưu trữ của gói framework đã khóa. Các gói cũ không có siêu dữ liệu kho lưu trữ sẽ sử dụng kho lưu trữ được khai báo của gói trình dựng. Quá trình phát triển qua liên kết sử dụng bản checkout được liên kết của nó trừ khi một nguồn tường minh được chọn. Cấu hình tường minh không hợp lệ sẽ báo lỗi thay vì âm thầm chọn một nguồn khác.

Một cấu hình ghi đè có chủ đích cho từng bản dựng sẽ thay thế lựa chọn đó:

Thông qua Console hoặc RPC, việc chọn một kho lưu trữ SDK khác hoặc cung cấp bất kỳ biến môi trường ghi đè khác rỗng nào đều yêu cầu phiên quản trị viên hiện hành và một ý định kiểm toán bền vững trước khi bản dựng bắt đầu. Các script nguồn và thiết lập môi trường cho Git, trình quản lý gói hoặc trình thông dịch có thể thực thi mã dưới quyền người dùng hệ điều hành của controller. Bản ghi kiểm toán lưu tên các biến môi trường, không bao giờ lưu giá trị của chúng. Một đối tượng môi trường rỗng không cấu thành một bản ghi đè. Người vận hành vẫn có thể dựng các dự án đã đăng ký bằng các thiết lập nguồn đã commit và môi trường controller hiện có. CLI cục bộ hoạt động với quyền truy cập hiện có của người dùng hệ điều hành đang gọi lệnh; việc xác thực môi trường vẫn được áp dụng.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Các tích hợp và biểu mẫu trình duyệt có thể xác thực cùng một yêu cầu bằng hàm thuần túy `parseFrameworkSource` từ `@omnitron-dev/omnitron/release-source`. Hàm này trả về hợp đồng `FrameworkSource` và từ chối các trường không xác định, các ref mơ hồ và thông tin xác thực; nó không tải mã nguồn hay cấp quyền dựng.

Hộp thoại dựng trên Console hiển thị các tùy chọn tương tự trong mục **SDK source**. Các bản dựng thông thường không cần thêm trường nào. CLI và Console báo cáo kho lưu trữ đã chọn, ref và commit chính xác trong tiến trình dựng. Các bản ghi đè được ghi lại cùng với yêu cầu dựng, và manifest kết quả lưu giữ kho lưu trữ đã phân giải, commit chính xác cùng mọi ref bắt buộc. Console vô hiệu hóa tính năng ghi đè khi không có quyền quản trị viên hiện hành hoặc khi một controller cũ hơn không báo cáo hỗ trợ; những controller đó vẫn giữ nguyên hành vi chọn nguồn trước đây của chúng.
Thông tin xác thực phải nằm trong SSH agent hoặc credential helper của Git; các URL chứa mật khẩu hoặc HTTP token sẽ bị từ chối trước khi ghi nhật ký yêu cầu.

Các lượt tải từ registry sử dụng chính cấu hình, cơ chế xác thực và HTTP client của pnpm. Workspace sạch được chọn cung cấp `pnpm-workspace.yaml` và `.npmrc`; cấu hình người dùng cung cấp thông tin xác thực, bao gồm các lệnh `tokenHelper` chỉ dành cho người dùng. Các registry theo scope, tùy chọn TLS và proxy tuân theo thứ tự ưu tiên giống như cài đặt đóng băng. Quá trình xác minh tải xuống không bao giờ thực thi các hook vòng đời của gói hay `.pnpmfile`. Các byte nén gốc phải khớp với SHA-512 đã commit trước khi nội dung của chúng có thể xác lập danh tính gói.

Chạy controller trong một môi trường thông thường không có các chuyển hướng kho lưu trữ/đối tượng Git như `GIT_DIR` hoặc `GIT_OBJECT_DIRECTORY`. Quá trình xác minh nguồn từ chối các biến ghi đè này vì chúng có thể làm thay đổi kho lưu trữ được kiểm tra. Trình thực thi bản phát hành kế thừa các khóa môi trường xung quanh. Một yêu cầu registry nội bộ đòi hỏi phải xóa bỏ một khóa sẽ bị từ chối trước khi khởi chạy worker; một môi trường không đầy đủ không được coi là một môi trường tiến trình cô lập. Các credential helper của Git và cấu hình SSH vẫn khả dụng.

### Xây dựng từ nguồn cục bộ {#build-from-local-sources}

Bản checkout Git cục bộ của dự án đã đăng ký cung cấp commit đã chọn; không cần dịch vụ lưu trữ dự án có thể truy cập được để sao chép các đầu vào cục bộ đó. Hãy sử dụng kho lưu trữ SDK cục bộ một cách tường minh khi commit của nó chỉ khả dụng trên máy dựng:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Trình dựng vẫn tạo các bản sao sạch, thực hiện cài đặt đóng băng và các cổng kiểm tra đã khai báo, đồng thời xác minh nội dung tệp lưu trữ. Cần có các phụ thuộc đã chuẩn bị sẵn hoặc một registry có thể truy cập được; việc chọn Git cục bộ không tự động làm cho các gói bị thiếu trở nên khả dụng. Đối với bản dựng ngoại tuyến hoàn toàn, hãy chuẩn bị trước các phụ thuộc đó và mọi dữ liệu mẫu (fixture) cho cổng kiểm tra.

Việc công bố mã nguồn là một quan sát riêng biệt tại thời điểm dựng. Một kho lưu trữ cục bộ có thể là đầu vào dựng hợp lệ mà không cần phải được công bố từ xa. Lỗi mạng hoặc không thể truy xuất cây phả hệ là trạng thái **chưa được xác minh**, không phải bằng chứng cho thấy một commit chưa được công bố. Chỉ riêng các nhánh theo dõi từ xa được lưu đệm không đủ để chứng minh việc công bố. Chính sách `release.requireOnRemote` của stack quyết định xem việc công bố từ xa đã được xác nhận có bắt buộc cho quá trình triển khai hay không. Khi bị bỏ qua hoặc đặt là `false`, việc công bố không phải là điều kiện tiên quyết; bản phát hành vẫn phải đáp ứng mọi yêu cầu khác. Giá trị `true` tường minh vẫn được thực thi nghiêm ngặt, bao gồm cả đối với các trình tạo bản phát hành được nhập. Các cấu hình ghi đè nguồn không bỏ qua cổng kiểm tra, kiểm tra tổng kiểm (checksum) hay chính sách đó. Những trạng thái này không bao giờ cho biết ứng dụng đang chạy ở đâu. Việc sử dụng ngoại tuyến cũng đòi hỏi các nguồn đã chọn, các phụ thuộc và các cổng kiểm tra đã khai báo phải khả dụng trong môi trường đó.

Trong Console, mục **Releases → Built with** và lệnh CLI `omnitron release show` xác định nguồn framework và số lượng gói. Dùng cờ `--json` trên CLI để kiểm tra các phiên bản npm và giá trị băm toàn vẹn đã ghi nhận. Trên một stack từ xa, một bản phát hành dùng registry yêu cầu một chủ sở hữu thực thi đã được xác minh và mục tiêu Node tương thích. SDK của ứng dụng vẫn là đúng đồ thị gói đã đóng gói do trình tạo bản phát hành xác định; nó không nhất thiết phải dùng chung commit SDK với chủ sở hữu. Việc chỉ nâng cấp backend có thể vẫn để một chủ sở hữu cũ hơn tiếp tục phụ trách các ứng dụng.

Quá trình xét duyệt phát hành thu thập bằng chứng gốc thông qua cùng thông tin xác thực SSH đã đăng ký, xác minh máy chủ và điểm cuối Netron riêng tư như khi cài đặt. Nó không suy luận tính tương thích từ phiên bản daemon công khai hoặc đòi hỏi ứng dụng phải sử dụng SDK của controller. Đầu dò chủ sở hữu được quản lý từ xa hiện tại hỗ trợ các bản cài đặt systemd trên Linux; bản cài đặt cục bộ xác minh chủ sở hữu thường trú và tệp thực thi gốc ngay trên máy chủ cục bộ. Việc thay đổi chủ sở hữu hoặc quyền cấp của controller sẽ làm mất hiệu lực bằng chứng. Chủ sở hữu không khả dụng, mục tiêu chưa hoàn thiện hoặc daemon bị ghép cặp sẽ dẫn đến từ chối trước khi có bất kỳ quá trình di trú hay khởi động lại ứng dụng nào. Hãy khắc phục tình trạng đã nêu và lặp lại bước kiểm tra phát hành; việc thay đổi tem dựng không xác lập tính tương thích.

Ghim `--project-commit` để tái tạo lại một bản dựng. Đối với các nguồn được liên kết, `--omni-commit` chọn một bản sửa đổi. Đối với các gói từ registry, cờ này kiểm tra đúng commit đã được ghim sẵn bởi các tệp lưu trữ của chúng.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

`--for <stack>` bao gồm gói tĩnh cho môi trường gateway của stack đó. Quá trình triển khai giữ lại các thư mục dựng đang được gắn bởi các gateway đang chạy và đã dừng, bao gồm cả các gateway cũ hơn gắn trực tiếp vào một bản dựng. Liên kết `current-<project>-<stack>` bị thiếu không định danh một bản dựng khác: điểm gắn ban đầu vẫn được bảo vệ khỏi quá trình dọn dẹp lưu giữ. Các tab trình duyệt đang mở vẫn giữ được quyền truy cập vào các tài sản băm theo nội dung của chúng khi một bản dựng mới hơn được công bố.

`--keep-source` giữ lại các bản sao dựng sau khi thành công. `--skip-gates` ghi nhận các cổng kiểm tra là chưa chạy; nó không tạo ra một bản phát hành đã xác minh phù hợp cho một stack yêu cầu các cổng kiểm tra đó.

Để chạy các bước kiểm tra hiện có của workspace dưới dạng cổng kiểm tra phát hành, hãy khai báo tên script của chúng trong tệp `package.json` của workspace. Ví dụ, đặt `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}` khi cả hai script đều tồn tại. Mỗi script chạy theo thứ tự thông qua `pnpm run` với giới hạn thời gian cho từng cổng (`1..1440` phút nguyên; các cổng không liệt kê mặc định là `120` phút và mỗi `GateOutcome` ghi lại `timeoutMs`). Tên cổng không xác định hoặc thời gian chờ nằm ngoài phạm vi sẽ làm cả bản xem trước lẫn bản dựng thất bại, và trình dựng sẽ xác minh lại chính sách cổng được ghim theo Git cùng nội dung script trước mỗi cổng. Một script bị lỗi hoặc bị gián đoạn sẽ khiến mọi cổng sau đó bị đánh dấu là `not-run`. Chỉ sử dụng một định nghĩa cổng cho mỗi workspace. Một dự án cung cấp đồng thời danh sách này (hoặc `gateTimeoutMinutes`) và `scripts/gates.mjs` sẽ không vượt qua bước xác thực.

Đọc kết quả cổng kiểm tra và danh sách tạo tác trước khi triển khai. Manifest mô tả những gì đã được dựng; nhật ký kiểm toán của daemon mô tả bản phát hành nào mà một stack đã tiếp nhận.

## Hiểu những gì được build và những gì đang chạy {#understand-what-is-built-and-what-is-running}

Một dự án sở hữu nhiều stack. Một release là một bản build được lưu trữ có thể triển khai lên nhiều stack; việc build hoặc tải xuống nó không khởi chạy bất kỳ ứng dụng nào. Hãy tách biệt các quan sát sau:

| Bằng chứng | Điều nó xác nhận |
| --- | --- |
| Release manifest | Các commit mã nguồn, build gate và các artifact được đóng gói |
| Inventory stack hiện tại | Trạng thái tiến trình quan sát được, số lượng ứng dụng và khả năng kết nối tới node |
| Lần triển khai được ghi nhận gần nhất | Bản ghi audit `stack.start` mới nhất cho stack đó |
| Attestation | Những gì các probe đã đo lường, trên stack nào và vào thời điểm nào |
| Ảnh chụp xuất bản Git | Kết quả xuất bản mã nguồn được ghi nhận tại thời điểm build; các bản build mới sẽ truy vấn origin đã khai báo |

Trong Console, chọn dự án và mở **Releases**. **Deployment state** liệt kê các stack của dự án, vị trí phân bổ (placement), số lượng ứng dụng đang chạy/đã cấu hình và lần triển khai được ghi nhận gần nhất. Chế độ xem tương tự cũng xuất hiện trong phần chi tiết release và stack. Các liên kết stack và release kết nối những chế độ xem này với nhau. Danh sách artifact thống kê dung lượng lưu trữ trên controller, trong phạm vi bộ lọc dự án đã chọn. Đây không phải là số lượng các bản triển khai đang hoạt động. **High host load** ghi nhận mức tải trung bình trong 5 phút của build host vượt quá số lõi CPU khi các bước kiểm tra kết thúc; kết quả gate vẫn được tách riêng.

Ví dụ: `dev: stopped, Apps 0/6` và `test: running, Apps 6/6` mô tả hai stack đã cấu hình trong đó chỉ có stack từ xa đang chạy. Một release lịch sử nằm cạnh `test` không chứng minh rằng các tiến trình đó vẫn đang sử dụng bản build ấy sau các lần cập nhật về sau. Các owner đã cập nhật sẽ báo cáo launch receipt đã xác minh: release ID, SHA-256 của manifest gốc, SHA-256 của artifact, launch ID và thời gian xác minh sẽ đi kèm với mỗi quan sát tiến trình. Console chỉ hiển thị **Launch release verified** khi mọi ứng dụng đang chạy được quan sát đều có bằng chứng khởi chạy đầy đủ và nhất quán. Các peer bị thiếu, owner cũ, manifest xung đột và release lẫn lộn vẫn được thể hiện rõ ràng. Một receipt xác định artifact được chấp nhận lúc khởi chạy; nó không liên tục kiểm tra mã nguồn đã được nạp vào bộ nhớ. Không bao giờ suy đoán danh tính khởi chạy từ bản ghi audit gần nhất, tên thư mục hay dấu hiệu build-cache. Một node không thể kết nối hoặc yêu cầu inventory thất bại vẫn được coi là không xác định (unknown), chứ không phải đã dừng hay trống. Launch receipt tin cậy vào node, process owner của nó và hệ thống tệp cục bộ; chúng không phải là các remote attestation có chữ ký để chống lại một host bị xâm nhập hoặc một tiến trình khác có cùng quyền người dùng hệ điều hành.

Owner cũng báo cáo `generation` hiện tại của ứng dụng, độc lập với `launchId` của receipt. Trình đọc dùng chung yêu cầu các giá trị này phải khớp khi owner cung cấp một generation. Điều này bao gồm thread worker, process pool và các ứng dụng chỉ có worker mà không có một main PID duy nhất; `pid: null` không có nghĩa là ứng dụng đó đã dừng. Việc thay thế tiến trình con sẽ làm mất hiệu lực receipt hiện tại. Đối với các ứng dụng đã cài đặt, việc thay thế tự động sẽ lặp lại quá trình xác minh tệp thực thi gốc và môi trường loader trước khi sinh tiến trình mới. Khi danh sách thành viên đã ổn định, owner kiểm tra lại release đã cài đặt và chỉ xác nhận chính xác các tiến trình con của supervisor và pool worker đang sống được quan sát trong suốt quá trình kiểm tra đó. Tệp bị thay đổi, admission thất bại, thiếu worker hoặc dừng đồng thời sẽ giữ nguyên lý do là **unreported** một cách rõ ràng. Do đó, việc tái chế worker thông thường có thể lấy lại được verified receipt mà không cần khởi động lại toàn bộ ứng dụng. Một thao tác thay đổi kích thước (resize) hoàn thành một phần vẫn có thể xác nhận các thành viên thực tế; trạng thái sẵn sàng (readiness) và số lượng worker được yêu cầu vẫn là các quan sát riêng biệt.

Một generation bị cũ hoặc sai định dạng không thể được cứu vãn bởi một PID dương. Các owner cũ hơn không có generation vẫn giữ cách đọc dựa trên PID; các ứng dụng không có main PID vẫn ở trạng thái **unreported** cho đến khi một owner đã cập nhật có thể quan sát quá trình khởi chạy của chúng. Chỉ riêng việc cập nhật backend không thể tự tạo ra bằng chứng còn thiếu này. Đối với các stack phân tán, mỗi replica vật lý mang generation và receipt riêng; một hàng tổng hợp không bao giờ thay thế cho một replica không khả dụng.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

Lệnh chỉ đọc này sử dụng cùng mô hình với Console. Mã thoát `0` nghĩa là các quan sát hiện có đủ để giải quyết báo cáo; `2` nghĩa là bằng chứng chưa đầy đủ, bao gồm release hiện tại chưa được báo cáo hoặc lịch sử/inventory không khả dụng; `1` nghĩa là lệnh thất bại. JSON tách riêng `inventory`, `history` và `runningRelease` theo từng stack. Định dạng JSON cũ hơn của `list` và `show` vẫn giữ `deployedOn` để tương thích và xác định ý nghĩa của nó bằng `deploymentEvidence: "audit-history"`.

Khi thiếu bằng chứng khởi chạy hoặc bản cài đặt có thể đã thay đổi, hãy dùng **Inspect installed files** trên hàng Deployment state của stack, hoặc `--inspect-installed` trong CLI. Đây là một thao tác chỉ đọc tường minh dành cho viewer; nó không bao giờ chạy trong quá trình polling trạng thái và không bao giờ khởi động lại ứng dụng. Node gắn kết lượt đọc của nó với các quan sát owner mới nhất về tiến trình, thời điểm khởi chạy và entry point, sau đó băm (hash) các archive được lưu giữ và bootstrap hiện tại. Controller đối chiếu SHA-256 của archive **và số byte** với mọi manifest dự án khớp.

Kết quả tách biệt một release cơ sở được lưu giữ khỏi các chỉnh sửa đã cài đặt. Bootstrap bị thay đổi hoặc bản build framework được báo cáo khác đi sẽ có trạng thái **modified**. Các artifact được tái sử dụng có thể khớp với nhiều release: tất cả các ứng viên vẫn được hiển thị dưới dạng mơ hồ (ambiguous). Một bootstrap khớp chỉ là bước kiểm tra cài đặt một phần; các tệp khác và bộ nhớ đã nạp chưa được chứng minh. Các quan sát trên đĩa không bao giờ tạo ra launch receipt. Các archive bị thiếu, node backend không được hỗ trợ, build stamp không khả dụng, lỗi catalog và các thay đổi xảy ra trong khi kiểm tra vẫn được hiển thị rõ ràng, thay vì trở thành kết quả khớp giả. JSON bổ sung một tập hợp `installed` riêng biệt mà không làm thay đổi `runningRelease`; các chỉnh sửa, sự mơ hồ hoặc kiểm tra chưa hoàn tất cũng trả về mã thoát `2`.

Quá trình kiểm tra có giới hạn: một lượt quét cho mỗi node, tối đa 32 application handle, tám archive cho mỗi bản cài đặt, 512 MiB cho mỗi archive và 2 GiB dữ liệu đầu vào archive cho mỗi node. Các tiến trình con xử lý archive có thời hạn 10 giây và đầu ra giới hạn; tác vụ đĩa của node có thời hạn 45 giây. Một stack kiểm tra tối đa 16 node với bốn yêu cầu đồng thời và báo cáo mọi node bị loại trừ do giới hạn thời gian. Các bản cài đặt lớn hơn hoặc thiếu mã nguồn đòi hỏi một cuộc điều tra tính toàn vẹn riêng. Không có đường dẫn tệp, biến môi trường hoặc nội dung archive nào được chấp nhận từ viewer.

Nhãn trung tính **History: test** có nghĩa là một lần triển khai đã được ghi nhận. **Git: publication recorded** nghĩa là manifest đã ghi nhận kết quả xuất bản mã nguồn dương tính. **Git: unpublished source** nghĩa là nó ghi nhận kết quả âm tính, bao gồm cả nguồn cục bộ tường minh. **Git: unverified** nghĩa là builder không thể xác lập việc xuất bản. Các nhãn này mô tả bằng chứng mã nguồn, không phải việc thực thi trên localhost, trạng thái tải lên artifact-store hay tính khả dụng hiện tại của máy chủ Git.

Các bản build mới sẽ truy vấn các branch và tag hiện tại của origin đã khai báo. Chỉ riêng các remote ref được lưu trong cache không thể xác lập việc xuất bản. Các manifest cũ hơn vẫn giữ quan sát theo dõi remote yếu hơn do builder của chúng thực hiện; việc nâng cấp Console không củng cố hay viết lại những receipt đó. Hãy build lại để có được quan sát mới. Chính sách stack `requireOnRemote` hiện có tiếp tục đánh giá kết quả đã ghi nhận để việc nâng cấp không âm thầm làm mất hiệu lực các release đã ghim hoặc rollback.

Các cấu hình được nhập giữ nguyên namespace runtime của chúng. Trạng thái triển khai nối namespace đó với project/stack chuẩn và chọn bản ghi mới nhất. Các bản ghi xung đột hoặc dấu thời gian không hợp lệ vẫn là sự không chắc chắn tường minh; không cần đăng ký thêm dự án.

Entry point an toàn cho trình duyệt `@omnitron-dev/omnitron/release-reading` xuất ra `readReleaseDeploymentState`, `stackDeploymentHistory` và `readSourcePublication` cho các client khác. Nó kết hợp các API stack và audit hiện có mà không cấp phát, khởi chạy, dừng hay triển khai bất cứ thứ gì.

## Danh tính dependency {#dependency-identity}

Để phát triển SDK cục bộ, hãy chạy `omnitron sdk init` để cài đặt hoặc nâng cấp pnpm hook được quản lý. Các override `file:` và `link:` tương đối được phân giải từ workspace tiêu thụ trong hồ sơ phát triển, bao gồm cả các dependency bắc cầu. Sử dụng `omnitron sdk registry` cho các package đã xuất bản hoặc `omnitron sdk vendored` cho các archive đã commit.

Bundle cục bộ mang theo các workspace package và các override archive `file:` cục bộ. Nó yêu cầu pnpm cung cấp các override có hiệu lực, xác thực tên package của từng archive, và ghi lại phiên bản cùng SHA-256 của nó vào `BUNDLE.json`. Đích đến sẽ cài đặt đúng những byte đó. Một archive bị thiếu hoặc nằm ngoài workspace nguồn sẽ làm bản build thất bại thay vì âm thầm chọn package đã xuất bản. Bản sao được xác minh lại trước khi hoàn tất bundle; việc thay đổi archive trong khi đóng gói sẽ làm bản build thất bại. Nội dung archive, cấu hình phân giải và lockfile cũng tham gia vào build cache của ứng dụng, bao gồm cả các lần thay thế cùng phiên bản.

Các dependency trực tiếp và dependency tùy chọn sử dụng cùng override như các consumer bắc cầu. Các override phiên bản registry cũng được giữ lại. Các tệp nhị phân đặc thù nền tảng được cài đặt ở đích đến; một cây `node_modules` của macOS không bao giờ được sao chép sang Linux. Sau khi xuất bản một dependency lên npm, hãy cập nhật phiên bản và lockfile của nó, gỡ bỏ override archive cục bộ, và xác minh một lượt cài đặt sạch trước khi triển khai.

### Xác minh dependency từ registry {#promoting-a-dependency-from-npm}

Đối với một bản phát hành phối hợp của Xec hoặc Kysera, hãy đối chiếu từng phiên bản chính xác với giá trị SHA-512 đã lưu của nhà xuất bản. Một lần tải lên được chấp nhận, một distribution tag và một tarball có thể tải xuống có thể trở nên khả dụng vào các thời điểm khác nhau. Hãy tải xuống theo tên package và phiên bản chính xác từ một cache mới để đi qua cùng chỉ mục như một lượt cài đặt. Nếu lượt đọc này trả về `ETARGET` sau khi npm đã chấp nhận bản tải lên, hãy giữ lại receipt gốc và thử đọc lại khi chỉ mục registry cập nhật.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.10'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

So sánh SHA-512 của các byte đã tải xuống với cả giá trị integrity của registry và receipt chuẩn bị. Khi toàn bộ lô khớp nhau, hãy cập nhật đồng thời các manifest và lockfile. Giữ mọi ngoại lệ minimum-release-age trong phạm vi một phiên bản package chính xác đã được xác minh. Chạy hai bản build từ các checkout sạch riêng biệt với cùng tệp thực thi Node, phiên bản pnpm và mục tiêu. Đối chiếu runtime, các archive ứng dụng và tài nguyên tĩnh, sau đó kiểm thử admission của các archive kết quả trên runtime đích. Các bản đăng ký release đang hoạt động vẫn tiếp tục tham chiếu tới digest gốc của chúng.

### Theo dõi quá trình truyền từ xa {#following-a-remote-transfer}

Mở **Deployments** trong workspace dự án hoặc chạy
`omnitron --json stack progress <project> [stack]`. Mỗi lần khởi chạy stack từ xa sẽ gán một operation ID cho việc cấp phát và phân phối trên các node của nó. Mở rộng **Transfer details** để sao chép ID đó, dấu thời gian hoặc release đã chọn. Hai stack dùng chung một host và tên ứng dụng có các quan sát riêng biệt. Báo cáo mới nhất cho mỗi stack, node và ứng dụng được lưu trong bộ nhớ của controller. Một controller phiên bản cũ hơn có thể cung cấp các báo cáo không có danh tính workspace. Console giữ các báo cáo đó sau một điều khiển tường minh. Sử dụng **Audit** cho các lần khởi chạy đã ghi nhận và **Releases** cho bằng chứng về artifact mà một tiến trình đã nạp.

## Xác thực các checkout mã nguồn được liên kết {#validate-linked-source-checkouts}

Các ứng dụng đang phát triển có thể dùng chung một checkout Omnitron ngang hàng. Release builder tái tạo bố cục tương đối đó bằng các bản clone sạch của những commit đã ghim. Công cụ ứng dụng có thể sử dụng cùng quy trình xác thực này thông qua entry point chỉ dành cho Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Bộ lập kế hoạch từ chối nhiều thư mục gốc mã nguồn bên ngoài, các đích không thuộc workspace và các bố cục thoát ra ngoài thư mục build cô lập. Công cụ cũng phải kiểm tra xem các liên kết đã cài đặt và các package manifest có tồn tại hay không. Các dependency đã xuất bản không cần bố cục sibling-checkout. Không thay thế bước xác thực này bằng số lượng liên kết được phép: việc thêm một module framework không làm thay đổi tính có thể tái tạo của bố cục.

## Xác minh hệ thống đã triển khai {#verify-the-deployed-system}

Một bản chứng thực (attestation) ghi lại những gì các probe đo được về một bản phát hành trên một stack được chỉ định. Chỉ riêng việc build thành công không chứng minh được rằng ứng dụng đã triển khai hoạt động đúng.

```bash
omnitron release attest <release-id> --stack test --on-node
```

`--on-node` chuẩn bị các probe riêng của bản phát hành trên node của stack và chạy chúng theo lease triển khai của stack đó. Dự án tự cung cấp phần triển khai probe của mình. Daemon sẽ ghi lại kết quả cùng nguồn gốc của mã nguồn probe.

Thay vào đó, để gửi một kết quả đã thu thập sẵn:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Chỉ sử dụng một chế độ đầu vào: `--on-node` hoặc `--from`. Daemon kiểm tra tính mới của bản chứng thực so với lịch sử triển khai. Một probe thất bại đã được ghi nhận vẫn giữ nguyên là thất bại; việc lưu trữ kết quả không biến nó thành cổng kiểm tra đạt yêu cầu.

## Di chuyển bản phát hành giữa các máy {#move-a-release-between-machines}

Cấu hình `releaseStore` trong cấu hình daemon và lưu thông tin xác thực của nó trong vault. Các lệnh truyền tải sử dụng kho artifact:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Lệnh pull sẽ kiểm tra bản phát hành nhận được trước khi cung cấp ở cục bộ. `--root <dir>` thay đổi thư mục gốc bản phát hành cục bộ. `push --repair` ghi lại các đối tượng khi phát hiện kho lưu trữ bị hỏng; đây là một thao tác sửa chữa tường minh.

### S3 riêng tư trên build node {#private-s3-on-a-build-node}

Một S3 bucket có thể phục vụ các builder trên nhiều máy khác nhau. Hãy dùng endpoint HTTPS của nó khi các builder có thể kết nối trực tiếp. Đối với dịch vụ MinIO gắn với địa chỉ loopback, hãy cấu hình builder trên máy chủ lưu trữ bằng endpoint cục bộ của nó. Trên các builder khác, hãy thêm tuyến đường SSH tới cùng bucket đó trong cấu hình daemon. Omnitron sử dụng Xec để mở một socket chuyển tiếp riêng cho mỗi lượt truyền tải. CLI, các build job và Console đều dùng chung cấu hình này.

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

Tài khoản dịch vụ SSH chỉ cần quyền chuyển tiếp cục bộ tới địa chỉ loopback dạng số và cổng đã khai báo. Hãy giới hạn khóa của tài khoản đó chỉ tới đích này. Tắt các phiên shell, agent forwarding, PTY và remote forwarding. Khóa riêng tư được mã hóa có thể chỉ định một mục trong vault tại `ssh.passphrase`. Trước khi bật tuyến đường này, hãy xác minh dấu vân tay (fingerprint) của máy chủ SSH thông qua bước đăng ký node hoặc một kênh tin cậy khác. Khóa S3 kiểm soát quyền truy cập một cách độc lập. Giới hạn quyền ghi (writer) vào các đối tượng thuộc dự án của nó và chỉ cấp cho bên đọc (reader) quyền tối thiểu cần thiết để tải các bản phát hành đã xác minh.

Chạy `omnitron release preflight` hoặc mở **Releases → Build a release** để xem đích đã cấu hình. Thao tác kiểm tra này chỉ đọc cấu hình. Hãy xác nhận việc phân phối thực tế bằng cách xuất bản một bản phát hành đã kiểm tra, kéo nó về trên một máy chủ khác và so sánh mã SHA-256 của chỉ mục (index). Một tuyến SSH bị đóng sẽ hủy bỏ quá trình truyền tải. Lặp lại thao tác sẽ kiểm tra lại chỉ mục S3. Các endpoint loopback trên những máy khác nhau sẽ trỏ đến các dịch vụ riêng biệt trừ khi tuyến đường được cấu hình. Hãy nâng cấp tất cả client tham gia trước khi đưa vào cấu hình SSH tùy chọn hoặc ghi các chỉ mục định dạng 2 vào một bucket dùng chung.

Đối với kho lưu trữ dùng chung, hãy cấp thông tin xác thực ghi độc lập cho tiền tố (prefix) của từng dự án và thông tin xác thực chỉ đọc cho các bên sử dụng. Cấp cho bên ghi quyền PUT có điều kiện và GET trên các đối tượng của dự án họ. Giữ danh tính quản trị trên máy chủ lưu trữ. Xác thực quyền truy cập bằng một bản phát hành giả lập trước khi gán hồ sơ làm việc. Bên đọc phải không thể ghi, một builder phải không thể ghi vào tiền tố của dự án khác, và một yêu cầu GET ẩn danh tới một chỉ mục đã biết phải thất bại. So sánh mã băm (digest) thực tế của chỉ mục và các byte của tệp lưu trữ sau khi pull trên từng máy chủ tham gia cũng như sau một lần truyền tải bị gián đoạn.

Một tài khoản OpenSSH chỉ dùng để chuyển tiếp có thể cấu hình `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` và `MaxSessions 0`. Tắt chuyển tiếp Unix-socket và reverse forwarding, agent forwarding, X11 và cấp phát PTY cho tài khoản này. Cấp một khóa riêng cho mỗi node và đảm bảo tài khoản có thể đọc các khóa công khai được ủy quyền. Xác nhận chính sách `sshd -T -C` đang có hiệu lực và kiểm thử cả một đích được phép lẫn một đích bị từ chối. Giữ thông tin xác thực SSH và thông tin xác thực S3 trong vault của từng node tương ứng.

Kiểm tra tình trạng hỗ trợ bảo mật của máy chủ S3 cũng như khả năng tương thích với các thao tác ghi có điều kiện. Image MinIO Community đã lưu trữ từ tháng 9 năm 2025 chấp nhận các thao tác ghi có trailer không chữ ký bị giả mạo trong các điều kiện được nêu trong khuyến cáo của nhà cung cấp. Một bucket cô lập và mạng riêng tư không tự xác minh chữ ký của yêu cầu. [Khuyến cáo bảo mật của MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Giữ lại các artifact có thể khôi phục {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Khi không có `--yes`, lệnh prune sẽ báo cáo những gì nó dự định xóa. Khi thực thi dọn dẹp, hệ thống bảo vệ các bản phát hành được nêu trong các bản ghi triển khai mới nhất. Nếu lịch sử đó không khả dụng hoặc một bản phát hành được ghi nhận không có danh tính, thao tác dọn dẹp thông thường sẽ từ chối thực hiện. Cơ chế bảo vệ này không chứng thực danh tính tiến trình hiện tại; hãy chủ động giữ lại các artifact phục vụ khôi phục và điều tra các lần triển khai ngoài luồng trước khi xóa.

Giữ lại một artifact chỉ là một phần của quá trình khôi phục. Ứng dụng phiên bản trước vẫn phải tương thích với schema hiện tại. Xem [Mức độ sẵn sàng cho production](../deployment/production-readiness.md).

## Tích hợp công cụ dự án {#project-tool-integration}

Các probe và công cụ tài khoản đặc thù của ứng dụng thuộc về kho mã nguồn của ứng dụng. Omnitron cung cấp lớp truyền tải đến node, điều phối triển khai và địa chỉ container.

Môi trường container sử dụng `<PROJECT>_PG_CONTAINER`, `<PROJECT>_REDIS_CONTAINER` và `<PROJECT>_GATEWAY_CONTAINER`. Không gian tên (namespace) được lấy từ tên dự án đã đăng ký, chuyển thành chữ in hoa và thay thế các dấu câu bằng dấu gạch dưới. Giá trị sử dụng tiền tố container thực tế của stack. Do đó, một dự án tên `sample` sẽ nhận được `SAMPLE_PG_CONTAINER`, ngay cả khi các container của nó sử dụng tiền tố tùy chỉnh.

Giao ước này cho phép một ứng dụng riêng tư tiếp tục đóng vai trò môi trường kiểm thử tích hợp mà không biến danh tính của nó thành một phần của framework.

Các công cụ TypeScript phía người vận hành có thể import `createDaemonClient`, `ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` và `StackInfrastructureManager` từ `@omnitron-dev/omnitron/operations`. Đây là điểm đầu vào cho máy chủ/CLI: không đưa nó vào các bundle trình duyệt và để daemon giữ thông tin xác thực truyền tải trong vault của nó. CLI thông thường và các Pipeline trên Console vẫn là giao diện để chạy và theo dõi việc triển khai.

### Xác minh biên nhận triển khai {#deployment-target}

Một Pipeline có thể kết thúc thành công sau khi chuẩn bị xong bản build. Để biết liệu nó có kích hoạt đúng ứng dụng dự kiến hay không, hãy kiểm tra riêng đích đã lưu và biên nhận thực thi. Các hàm trợ giúp trong `@omnitron-dev/omnitron/deployment-target` trả lời ba câu hỏi sau.

| Câu hỏi | Kiểm tra |
| --- | --- |
| Đây có phải tuyến đường dự kiến không? | `registeredDeploymentTarget` đọc `OMNITRON_DEPLOYMENT_TARGET` từ một bước Xec vô điều kiện không có cơ chế thử lại hay phụ thuộc. Đích này ràng buộc dự án, stack, ID node, commit của người vận hành, phiên bản sửa đổi (revision) và mã băm artifact. Node phải khớp với bước thực thi. |
| Đây có phải yêu cầu đã được rà soát không? | `matchesDeploymentRequest` so sánh ID lần chạy và ID Pipeline, phiên bản định nghĩa kỳ vọng, đích triển khai và mã băm rà soát tùy chọn. Một lần chạy có tham số hóa (parameterized run) không thể đạt điều kiện. |
| Nó có báo cáo đã kích hoạt không? | `deploymentConfirmed` yêu cầu cả lần chạy và bước Xec đơn lẻ đều thành công, mã thoát bằng 0 và dòng JSON cuối cùng chỉ chứa `status: "confirmed"` cùng `deployment` tương ứng. |

Sử dụng `checkedDeploymentCatalog` trên hai kết quả đầu tiên của quá trình khám phá có phạm vi (scoped discovery). Nó loại bỏ các dòng không liên quan từ các controller cũ hơn vốn bỏ qua phạm vi này. Một tuyến đường đã lưu không cấp bất kỳ quyền hạn nào. Đối với trạng thái tiến trình hiện tại, hãy xem [bản phát hành đang chạy](#understand-what-is-built-and-what-is-running).

## Tham chiếu lệnh {#command-reference}

| Lệnh | Mục đích |
| --- | --- |
| `omnitron release build <project>` | Build các commit đã ghim của dự án và runtime |
| `omnitron release list` | Liệt kê các artifact trên controller và lịch sử triển khai đã ghi nhận |
| `omnitron release status <project>` | Quan sát vị trí stack, trạng thái tiến trình và lịch sử triển khai riêng biệt |
| `omnitron release show <id>` | Kiểm tra các commit, cổng kiểm tra và artifact |
| `omnitron release attest <id>` | Ghi lại kết quả probe cho một stack |
| `omnitron release push <id>` | Tải lên kho artifact đã cấu hình |
| `omnitron release pull <id>` | Tải xuống và xác minh một bản phát hành đã lưu trữ |
| `omnitron release prune` | Xem trước hoặc áp dụng chính sách giữ lại/dọn dẹp |

Sử dụng `--help` trên một lệnh để xem bộ tùy chọn đầy đủ của lệnh đó.

## Chuẩn bị mà không làm hỏng bản phát hành đang chạy {#prepare-without-damaging-the-running-release}

Quá trình cài đặt ứng dụng từ xa sử dụng một thư mục riêng được xác định theo phiên bản gói và mã băm của artifact. Việc cài đặt lại một phiên bản gói không xóa thư mục đang chạy hiện tại. Quá trình truyền tải, xác thực tệp nén hoặc kiểm tra đích thất bại sẽ giữ nguyên các tệp ứng dụng hiện có. Các bản phát hành đã kiểm tra (checked releases) không bao giờ tự động cài đặt gói khi đến đích. Đường dẫn gói phát triển cũ được chỉ định tường minh có các bước kiểm tra cài đặt và engine riêng biệt; nó không phải là phương án dự phòng cho một bản phát hành đã kiểm tra bị từ chối.

Biên nhận cài đặt (installation receipt) ghi lại SDK ứng dụng và payload không thay đổi, danh tính bên sản xuất (producer) và bên tiêu thụ (consumer), đích thực thi chính xác và ràng buộc chủ sở hữu vật lý. Việc tái sử dụng biên nhận của chủ sở hữu khác sẽ bị từ chối ngay cả khi các byte SDK của nó trùng khớp. Bước chuẩn bị không đánh giá module ứng dụng. Một mục đã cài đặt phải vượt qua bước kiểm tra biên nhận trước khi thực hiện nội suy khởi động (bootstrap introspection) hoặc chạy script; biên nhận bị thiếu hoặc bị chỉnh sửa không thể âm thầm biến nó thành một ứng dụng phát triển.

Đối với mỗi node, tất cả các artifact được chọn phải cài đặt và migrate thành công trước khi xuất bản các định nghĩa khởi động mới. Nếu một bước chuẩn bị thất bại, sẽ không có ứng viên nào trên node đó được kích hoạt. Các bước migration thành công trước đó có thể đã được commit: đây không phải là một giao dịch xuyên suốt các cơ sở dữ liệu ứng dụng. Hãy sử dụng các thay đổi lược đồ tương thích ngược và các bản sao lưu cơ sở dữ liệu đã được xác minh.

Quá trình xuất bản bảo toàn định nghĩa của các ứng dụng nằm ngoài đợt triển khai được chọn, cập nhật các đường dẫn phát hành của hợp đồng nâng cấp host tường minh (explicit host-upgrade contract) trong khi vẫn giữ lại các hook của nó, và ghi các tệp khởi động riêng tư thông qua thao tác thay thế tệp nguyên tử (atomic file replacement). Một ảnh chụp đăng ký riêng tư trên node hỗ trợ khôi phục cấu hình trước đó sau khi xuất bản hoặc đăng ký thất bại. Quá trình xuất bản nhiều tệp có thể bị gián đoạn; bước kiểm tra tiền điều kiện (preflight) khi nâng cấp host sẽ từ chối cấu hình không nhất quán. Bản thân việc khôi phục cấu hình không chứng minh rằng các tiến trình đang chạy đã được rollback; hãy kiểm tra tình trạng ứng dụng và kết quả triển khai.

### Xây dựng trước bản checkout đang chạy {#published-source}

Giả sử một bản checkout sạch đã đăng ký cần giữ nguyên ở phiên bản A trong khi nhánh đã xuất bản của nó đã sẵn sàng cho phiên bản B. Đối với một thao tác `xec update stack-auto`, hãy đặt đối tượng `publishedSource` dưới `builder` trong một chính sách riêng tư tách biệt. Đối tượng này nhận chính xác ba trường.

| Trường | Bằng chứng bắt buộc |
| --- | --- |
| `localCommit` | Mã SHA đầy đủ của A. Nhánh đang checkout, ref nhánh cục bộ và HEAD phải khớp với nhau. |
| `commit` | Mã SHA đầy đủ của B, một commit khác bắt nguồn từ A. Ref theo dõi từ xa cục bộ (remote-tracking ref) và nhánh được remote công bố đều phải trỏ tới B. |
| `remoteSha256` | Chuỗi SHA-256 chữ thường của URL fetch đã được phê duyệt, không có ký tự xuống dòng ở cuối. Remote phải có một URL fetch và một URL push giống hệt nhau. |

Bên phát hành (issuer) xây dựng một ảnh chụp sạch từ tracking ref đã được xác minh, giữ nguyên bản checkout đã đăng ký và các gói phụ thuộc của nó tại chỗ. Mọi thay đổi đối với một trong hai phiên bản hoặc đối với remote trước khi điều phối sẽ chặn bản cập nhật. Hãy giữ nguyên cùng một chính sách cho việc rà soát, chuẩn bị, kích hoạt và đối soát sau khi bị mất phản hồi. Một thay đổi nhánh sau đó không thể cho bạn biết liệu một thao tác đã điều phối có chạy hay không. Hãy kiểm tra biên nhận của nó trước khi đưa ra quyết định tiếp theo.

Chế độ này loại trừ `--watch`. Bỏ qua `publishedSource` để theo dõi nhánh cục bộ. Đối với việc bàn giao backend, hãy xác minh riêng mọi [biên nhận mount lịch sử](./backend-handoff.md#historical-mounts).

### Kiểm thử có chọn lọc, build trên issuer và gói ngoại tuyến {#selective-tests-and-issuer-builds}

- **Xem trước và thực thi kiểm thử có chọn lọc:** xem trước các cổng kiểm thử (test gates) mà một bản build sẽ chạy tại một phiên bản được ghim trước khi bắt đầu:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (truyền `--test-scope <digest>` được trả về sẽ ràng buộc bản build với đúng tập lựa chọn đó; lưu ý rằng các bản shallow clone không có lịch sử `--test-base` sẽ không thể chứng minh tập hợp bị ảnh hưởng). Các dự án triển khai cổng chọn lọc cung cấp `scripts/gates.mjs --only=...`. Các stack nhập artifact từ producer cũng có thể thực thi `release.requiredProducerGates` trong `StackReleaseRequirements`.
- **Build trên issuer và các gói registry ngoại tuyến:** ủy quyền việc xây dựng bản phát hành cho một node issuer đã đăng ký bằng `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (hoặc kiểm tra kế hoạch build với `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Đối với các bản build trên issuer Linux x64 không có quyền truy cập registry trực tiếp, hãy cung cấp một bản sao lưu (mirror) ngoại tuyến đã xác minh qua `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Xác minh cây con web ngoại tuyến và `sourceStamp` gốc:**
  `inspectReleaseArtifact` xác minh cả `subtree: { directory, manifestSha256, artifactSha256 }`
  cho các bản build web tĩnh và `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) cho các artifact gốc (native).
- **Áp dụng SDK nội bộ (vendored SDK) và chuẩn bị rollback:** đóng gói nội bộ (vendor) một phiên bản Omnitron sạch bằng `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  và áp dụng nó qua `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Trước khi chuyển một stack tiêu thụ sang một bản phát hành registry SDK mới, hãy chuẩn bị ảnh chụp rollback của nó bằng `omnitron sdk registry --prepare <candidate> --previous <checkout> --check`.

### Kho tài nguyên tĩnh bất biến {#immutable-static-asset-pools}

Để ngăn ngừa lỗi `ChunkLoadError` khi người dùng vẫn mở các tab trình duyệt xuyên suốt các lần triển khai frontend, hãy giữ lại các tài nguyên đã băm trước đó trong kho tài nguyên bất biến của host tại `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json
```

Mỗi yêu cầu khai báo chủ sở hữu `(project, stack, app)` và một manifest SHA-256 đầy đủ của thư mục. Quá trình xuất bản sẽ từ chối các xung đột URL có nội dung byte khác nhau, ghi lại một manifest chờ xử lý bền vững để phục hồi sau sự cố, và trả về phản hồi `404` thực sự với `Cache-Control: no-store` cho các tài nguyên không tồn tại (không bao giờ trả về trang HTML dự phòng của SPA). Các script triển khai phía máy chủ có thể sử dụng `RemoteDeployer.carryPreviousBuildForward` (giới hạn theo chủ sở hữu), `immutableAssetsRoot(owner)` và `publishLocalAssets` từ `@omnitron-dev/omnitron/operations`.

### Chuẩn bị sẵn gateway trong khi trang cũ vẫn phục vụ lưu lượng {#prepare-gateway}

Đối với gateway trực tiếp, hãy yêu cầu bước chuẩn bị (staging) ngay trong lần phân phối Files **đầu tiên**. Từ một bản checkout controller đã được build cùng chính sách ứng dụng đã rà soát, hãy dừng lại ở bước chuẩn bị để kiểm tra kết quả trước khi chuyển đổi.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Bước chuẩn bị xác minh cây thư mục ứng viên trong khi trang web gốc vẫn đang hoạt động trực tiếp. Một bước chuẩn bị đã tồn tại sẽ giữ nguyên các đầu vào ban đầu của nó. Khi kích hoạt, quá trình chuyển tiếp `preserve` sẽ kiểm tra hạ tầng đang chạy cùng các cây nguồn và cây đích đã rà soát. Thao tác quay lại (return) cũng kiểm tra thế hệ (generation) được chọn.

Nếu bản phát hành thay đổi một module OpenResty hiện có, cả hai bên phải hỗ trợ `--stage-gateway-lua`. Hãy truyền cờ này cùng với `--stage-direct-gateway` ở lần chuẩn bị đầu tiên. Chỉ duy nhất một tệp thông thường `lua/<name>.lua` với quyền `0644` được phép thay đổi trong cây thư mục được mount. Thư mục này phải tiếp tục được mount ở chế độ chỉ đọc trong cùng container gateway.

Trong trạng thái dừng giữ lại hạ tầng (retained stop), bên nhận xác minh các byte được mount, kiểm thử cấu hình và cho phép một lần tải lại (reload) sau khi xác thực. Nó phải quan sát thấy các worker thay thế ổn định dưới cùng một tiến trình master. Nếu thiếu phản hồi hoặc các worker bị sai lệch, hãy giữ nguyên cả hai bản build, bản ghi dừng và nhật ký của bên nhận. Hãy đối soát thao tác trước khi thực hiện hành động khác. Không lặp lại lệnh tải lại.

Nếu một lần tải lên gateway trực tiếp bị từ chối trước khi xuất bản, CLI bên nhận sẽ thoát với mã `GATEWAY_UPLOAD_REFUSED` và giữ nguyên nhật ký bên nhận mà không sửa đổi bộ chọn đang chạy (live selector) hay các ứng dụng đang chạy. Cả controller và CLI bên nhận đều có thể rà soát một lần thử lại chỉ dành cho nội dung tĩnh:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Bỏ qua `--stage-direct-gateway` và `--stage-gateway-lua` khi rà soát và thử lại; Xec sẽ khôi phục các đầu vào chuẩn bị ban đầu từ nhật ký chuẩn bị. Bước rà soát xác minh yêu cầu ban đầu, cả hai cây ứng dụng đã cài đặt trên bên nhận, bộ chọn đang chạy và bằng chứng từ chối (giao thức 1 kiểm tra tệp tải lên bị từ chối duy nhất còn nguyên vẹn khớp kích thước tệp nén và SHA-256; giao thức 2 xác minh niêm phong từ chối có kiểu). Việc thử lại chỉ chuẩn bị cây thư mục tĩnh mà không cài đặt lại ứng dụng, không chuyển đổi bộ chọn hoặc tải lại gateway.

Đối với một stack trên cây làm việc cục bộ có các container được bảo toàn, hãy xem [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway) để rà soát và chứng thực một thay đổi `lua/*.lua` cục bộ đối chiếu với các Git commit và các tệp đang được mount trực tiếp. Sau khi khởi động nguội (cold boot) trên một stack cục bộ đã tắt mà không có trình giám sát hạ tầng đang hoạt động, trước tiên hãy rà soát các container được giữ lại bằng `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (lệnh này đánh dấu `coldGateway: true` và yêu cầu `--review <digest>` tường minh để ghi lại `retainedGatewaySha256`), sau đó chạy `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`. Việc xác nhận cold gateway vẫn giữ các ứng dụng ở trạng thái dừng (`savedStart: null`, `launch: "separate-review-required"`) và không cấp quyền khởi chạy, cập nhật SDK, sao lưu hoặc migration cơ sở dữ liệu.

`omnitron fleet publish-assets` giữ lại riêng các tài nguyên công khai bất biến. Hãy chọn một ID node hoặc `--local` và cung cấp `--request` kèm thông tin chủ sở hữu và danh sách tài nguyên nguồn đã ghim. Biên nhận sẽ báo cáo các tệp đã thêm và đã tái sử dụng. Điều này giúp các chunk đã băm cũ vẫn khả dụng cho trình duyệt xuyên suốt quá trình chuyển đổi.

Giao thức triển khai sử dụng các lệnh ẩn phía bên nhận chạy dưới tài khoản dịch vụ đã đăng ký với các bộ mô tả tệp nén riêng tư quyền `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, giới hạn 512 MiB) và kiểm tra danh tính bộ mô tả trước khi xuất bản: `omnitron fleet verify-published` xác minh cả hai cây ứng dụng đã cài đặt và bằng chứng chủ sở hữu, `omnitron fleet probe-static` kiểm tra tài khoản dịch vụ và thư mục khóa riêng tư, `omnitron fleet receive-static` truyền trực tiếp (stream) và xác thực tệp nén qua stdin, `omnitron fleet review-static` kiểm tra bằng chứng từ chối ở chế độ chỉ đọc, `omnitron fleet select-static` kiểm tra hoặc chuyển đổi bộ chọn trực tiếp, và `omnitron fleet gateway-operation` xử lý một bản xuất bản đã được phê duyệt. Hãy chạy quy trình triển khai đã rà soát thay vì gọi thủ công các lệnh worker này. Xem [hướng dẫn nâng cấp host](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-UPGRADES.md).

Đối với các bước migration PostgreSQL chỉ bổ sung (additive) yêu cầu chuẩn bị sẵn một bản phát hành quay lại tương thích cùng SDK (`xec recovery-handlers`), xác minh các chương trình migration trong registry lịch sử (`reviewRegistryCliRelease`) và điều phối một chủ sở hữu dữ liệu PostgreSQL đã đăng ký (`xec migrate-release`), hãy xem [Các bước migration PostgreSQL bổ sung đã rà soát](./migrations.md#reviewed-additive-postgres-migrations).

### Xác minh lần khởi động daemon tiếp theo {#verify-daemon-startup}

Trước một đợt nâng cấp daemon có kiểm soát, Omnitron so sánh danh sách đang phục vụ với cấu hình mà một daemon mới sẽ nạp từ đĩa. Các ứng dụng bị thiếu hoặc đường dẫn phát hành cũ kỹ sẽ khiến bước kiểm tra tiền điều kiện thất bại trước khi dừng daemon. Tệp thực thi Node thực tế của một daemon được fork sẽ được ghi nhận và tái sử dụng cho lần khởi động lại có kiểm soát mà không làm thay đổi liên kết Node toàn cục của host. Các đợt nâng cấp Systemd bảo toàn ràng buộc runtime đã ghi nhận của unit. Các bước kiểm tra tình trạng đặc thù của ứng dụng phải đạt sau khi khôi phục.

Các node mới chưa có runtime sẽ mặc định sử dụng Node 22.23.4. Các runtime hiện có không bị thay thế trên toàn cục bởi một đợt triển khai. Hãy kiểm tra tính tương thích engine của ứng dụng và sử dụng cấu hình runtime hoặc supervisor có phạm vi tường minh khi nâng cấp một host đang chạy các phần mềm khác.
