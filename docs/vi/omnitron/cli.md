---
sidebar_position: 3
id: "vi/omnitron/cli"
slug: "/vi/docs/omnitron/cli"
title: "Tài liệu tham chiếu CLI"
description: "Tra cứu lệnh theo tác vụ, kiểm tra những gì bản rà soát cho phép và tìm hướng dẫn vận hành tương ứng."
locale: "vi"
canonicalId: "omnitron/cli"
canonicalSha256: "3c996c27c565c637"
---

# Tài liệu tham chiếu CLI {#cli-reference}

`omnitron <command>` là tệp nhị phân duy nhất. Các lệnh quản lý sử dụng Netron RPC thông qua `~/.omnitron/daemon.sock`. Các lệnh build cục bộ, cấu hình và migration thực thi trong tiến trình CLI; các migration của ứng dụng có thể chạy mà không cần daemon đang hoạt động.

Sử dụng `omnitron <group> <command> --help` để kiểm tra các tùy chọn trong bản cài đặt của bạn. Trang này bám theo [bản sửa đổi mã nguồn trong chỉ mục API](../reference/api-index.mdx). Một số lệnh yêu cầu bộ điều khiển (controller) mới hơn phiên bản có trong gói đã xuất bản.

## Kiểm tra một node đang chạy {#check-a-running-node}

Bắt đầu với các kiểm tra chỉ đọc. Thay `edge` bằng một tên từ danh sách.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Bạn muốn biết điều gì | Xem ở đâu |
| --- | --- |
| Mã nguồn nào đã gửi yêu cầu? | Phiên bản CLI thuộc về máy đang chạy lệnh, ngay cả đối với yêu cầu từ xa. |
| Toàn bộ node đã được cập nhật chưa? | So sánh gói và commit Git ở từng dòng backend, owner và guardian. Một lần chuyển giao backend có thể để lại các vai trò khác trên bản build cũ hơn. |
| Dữ liệu quan sát có mới không? | Kiểm tra **Owner RPC**, tuổi của dữ liệu quan sát và owner epoch trước khi diễn giải trạng thái tiến trình. |
| Tại sao một ứng dụng đang chạy không có PID? | Một nhóm có thể có nhiều tiến trình. Mở rộng cửa sổ terminal và đọc các dòng tiến trình thụt lề để xem tên, trạng thái và PID của chúng. Dấu gạch ngang có nghĩa là không có PID nào được cung cấp cho dòng đó. |
| Ứng dụng đã sẵn sàng phục vụ yêu cầu chưa? | Dùng `omnitron stack status <project> <stack>` để xác nhận tình trạng sức khỏe và bản phát hành. Một tiến trình đang trực tuyến vẫn có thể đang chờ một thành phần phụ thuộc. |

Các peer cũ hơn có thể bỏ qua phiên bản hoặc các tiến trình con. Hãy xem `not reported` là thiếu bằng chứng. Đối với tự động hóa, hãy gọi `omnitron --json remote status edge` và kiểm tra các vai trò cùng thế hệ ứng dụng được trả về.

## Kiểm tra một stack {#inspect-one-stack}

Chọn một câu hỏi và nhập các tên từ `omnitron stack list`. Trình tạo này chỉ định dạng các lệnh chỉ đọc. Các tên vẫn ở lại trong trình duyệt của bạn. Tự chạy lệnh kết quả trên controller mục tiêu.

<StackInspection hydrate="visible" locale="vi" />

Ví dụ: bắt đầu bằng một ảnh chụp nhanh (snapshot), sau đó chờ hai lần quan sát khỏe mạnh liên tiếp của cùng các tiến trình đó. Đổi `reports` và `dev` thành project và stack của bạn.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Tại sao phải chờ hai lần?** Một bản thay thế có thể trực tuyến giữa hai lần quan sát. CLI kiểm tra thế hệ (generation), PID và số lần khởi động lại của từng tiến trình, cùng với bằng chứng về bản phát hành, khởi chạy và hạ tầng. Một sự thay đổi về danh tính sẽ bắt đầu một cặp quan sát mới. Nếu hết thời gian chờ, stack vẫn giữ nguyên không đổi.

Nếu thiếu điều kiện tiên quyết, hãy [kiểm tra các thay đổi dự kiến](#stack-management) trước khi quyết định khởi chạy. Đối với truyền tải từ xa, hãy so sánh thao tác với [bản ghi triển khai](#trace-a-deployment). Bạn cũng có thể [kiểm tra cùng phạm vi đó trong Console](./console.md#workspace-and-stack-scope).

## Tùy chọn toàn cục {#global-options}

| Tùy chọn / Biến môi trường                | Tác dụng                                               |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON có thể đọc bằng máy; tắt spinner và định dạng màu sắc |
| `--version`                               | In phiên bản CLI                                       |
| `--help`                                  | Trợ giúp theo từng lệnh                                |

Các lệnh hỗ trợ `--json` trả về một kết quả `{ "ok": true, "data": ... }` trên stdout; lỗi sử dụng `{ "ok": false, "error": ... }` trên stderr. Đầu ra cho máy là một hợp đồng hành động tường minh. Các lệnh không hỗ trợ sẽ từ chối cờ này **trước khi tải hoặc thực thi hành động của chúng**, với mã thoát `2`, mã lỗi `JSON_OUTPUT_UNSUPPORTED` và `outcome: "not-started"`; chúng không thực hiện thao tác rồi mới báo lỗi về đầu ra. Điều này cũng áp dụng cho `OMNITRON_OUTPUT=json`, các lệnh lồng nhau và bí danh (alias).

Một lệnh JSON đã khai báo nhưng kết thúc mà không có kết quả sẽ báo `JSON_OUTPUT_CONTRACT_VIOLATION` và `outcome: "unknown"`. Thao tác của lệnh đó có thể đã hoàn tất: hãy kiểm tra trạng thái trước khi thử lại. Các lệnh hữu hạn sẽ xác thực đầu ra và xả hết stdout cùng stderr trước khi thoát, nhờ đó các bản xuất log lớn vẫn toàn vẹn khi được pipe sang tiến trình khác. Hãy kiểm tra cả kết quả JSON lẫn mã trạng thái thoát.

## Chỉ mục lệnh {#command-index}

| Nhóm | Lệnh |
| ----- | -------- |
| **Vòng đời daemon** | `up`, `down`, `ping`, `kill` |
| **Cài đặt và thay thế backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Build trên controller** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **Phê duyệt phát hành** | `stack check-release <project> <stack> <id>` |
| **SDK phát triển** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Project** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **Topology** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **Vòng đời ứng dụng** | `start`, `stop`, `restart`, `reload` |
| **Thông tin** | `list` (bí danh `ls`), `status`, `config`, `init` |
| **Giám sát** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **Mở rộng quy mô** | `scale` |
| **Chẩn đoán** | `doctor`, `inspect`, `exec`, `env` |
| **Lược đồ cơ sở dữ liệu** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Điều khiển từ xa** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **Fleet** | `fleet status`, `fleet health`, `fleet metrics`, [Phân phối hệ thống Linux](./cluster.md#linux-system-delivery), [chuẩn bị gateway](./releases.md#prepare-gateway) |
| **Cụm (Cluster)** | `cluster status`, `cluster step-down` |
| **Secrets** | `secret set`, `secret get`, `secret list`, `secret delete` |
| **Triển khai** | `deploy app`, `deploy build`, `rollback` |
| **Hạ tầng** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset` |
| **Pipelines** | `pipeline list`, `pipeline save`, `pipeline run`, `pipeline status`, `pipeline cancel` |
| **Sao lưu** | `backup create`, `backup list`, `backup restore` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Nodes** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Truy cập** | `access show`, `access users`, `access create`, `access role`, `access revoke` |
| **SSH** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Cơ sở tri thức** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Không gian làm việc topology {#topology-workspace}

`omnitron topology refresh <project> [stack]` ghi nhận một cách tường minh các khai báo phụ thuộc khi khởi tạo (bootstrap) vào SQLite riêng mà không khởi động ứng dụng. Lệnh này yêu cầu quyền admin, sử dụng các tiến trình đọc tách biệt có giới hạn tài nguyên và trả về lỗi theo từng ứng dụng trong khi vẫn giữ lại metadata thành công gần nhất. Các thao tác đọc đồ thị vẫn khả dụng cho người xem (viewer). Hãy làm mới sau khi build lại ứng dụng hoặc các gói phụ thuộc; kiểm tra thời gian nguồn/ghi nhận và các cảnh báo độ bao phủ bằng `project topology` hoặc `topology show`.

Dùng `omnitron topology refresh <project> <stack> --release <id>` để đọc các khai báo của một ứng viên đã được chuẩn bị cho một stack cục bộ được sở hữu độc lập. Quản trị viên có thể ghi nhận chúng trong khi bản phát hành trước đó vẫn đang chạy. Xem [chuẩn bị bản phát hành cục bộ](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` đọc vị trí bố trí (placement) đã cấu hình, mong muốn và đang quan sát được. `export` ghi ra JSON khả chuyển; `draft <project> <stack> <file>` lưu một bản nháp được bảo vệ theo phiên bản sửa đổi; `plan` xác thực bản nháp đó; `apply <project> <stack> <plan-id>` chấp nhận đích đến đó. Việc chấp nhận không làm thay đổi cấu hình thực thi hoặc chạy migration. Xem [rà soát topology, phân quyền và giới hạn](./topology.md).

## Migration cơ sở dữ liệu {#database-migrations}

`omnitron migrate [status|verify|up|down]` sử dụng `omnitron.migrations.ts` theo mặc định. `--config` chọn tệp cấu hình; `--daemon` chọn tường minh cơ sở dữ liệu của daemon. `up --dry-run` xem trước, `up --to NAME` chọn một tiền tố, và `down --steps N` khôi phục (rollback) một hậu tố. `verify` thoát với mã 2 khi tính toàn vẹn không xác định hoặc không khớp. Chạy trực tiếp `up` và `down` yêu cầu một bản cài đặt độc lập (standalone). Đối với thay đổi lược đồ trên controller dạng cụm, hãy sử dụng quy trình làm việc lược đồ backend đã được rà soát. Xem [cấu hình và khôi phục migration](./migrations.md).

## Thay thế backend {#backend-replacement}

`backend status --json` báo cáo liệu daemon đang chạy có hỗ trợ thực thi ở chế độ resident hay không. `backend upgrade <sealed-dist> --check` xác thực một bản ứng viên và artifact rollback. Khi không có `--check`, lệnh này chỉ thay thế backend đang chạy ở chế độ resident. `backend abort <checkpoint>` hủy quá trình chuẩn bị trước khi cho ngừng hoạt động (retirement); `backend recover <checkpoint>` từ chối chiếm quyền một backend đang hoạt động không liên quan; lệnh này có thể đối soát một bản kế nhiệm đã được xác minh khi việc công bố lựa chọn khởi động bị gián đoạn.

`omnitron backend install <sealed-runtime>` sao chép một bản phát hành đã được xác minh vào bộ nhớ cố định mà không kích hoạt. `omnitron backend installation --json` báo cáo lựa chọn khởi động và quá trình kích hoạt chưa hoàn tất của nó. `omnitron backend select <sha256>` chỉ chọn một bản phát hành đã cài đặt khi cả backend và execution owner đều đã dừng. Các bản cài đặt đang chạy sử dụng `backend upgrade`; lệnh này chốt lựa chọn sau khi đã sẵn sàng và giữ lại bản rollback. Trình khởi chạy ổn định là `$OMNITRON_HOME/runtime/bin/omnitron`.

Trình khởi chạy đi theo CLI đã chọn trong khi vẫn giữ lại phần bootstrap quản lý riêng biệt để phục vụ khôi phục. Nếu một lần cập nhật trước đó khiến trình khởi chạy vẫn ở bản phát hành cũ hơn, hãy chạy `omnitron backend launcher --json` bằng CLI hiện tại. Lệnh này xác minh runtime đã cài đặt được chọn và làm mới trình khởi chạy một cách nguyên tử dưới khóa cài đặt. Nó không chọn một backend khác hay khởi động lại các dịch vụ hoặc ứng dụng, đồng thời từ chối thực hiện nếu có một quá trình kích hoạt chưa hoàn tất. Các lệnh gọi trợ giúp và xem phiên bản thông thường chỉ đọc lựa chọn riêng tư mà không lặp lại toàn bộ quy trình tiếp nhận artifact backend; các lần khởi động và chuyển đổi backend vẫn xác minh toàn bộ sealed runtime.

Trước khi lên lịch khởi động lại owner, hãy cài đặt bản ứng viên, sau đó chạy CLI của nó đối với instance đó.

```sh
omnitron --json backend select <installed-sha256> --check
```

Kết quả sẽ xác định bản phát hành hiện tại, bản phát hành được đề xuất và phạm vi migration. Bạn có thể chạy bước kiểm tra này trong khi các ứng dụng đang trực tuyến. Bước chọn sẽ lặp lại các kiểm tra này dưới khóa cài đặt sau khi backend và owner đã dừng. Một worker được giám sát độc lập và tắt điều phối cụm sẽ so sánh toàn bộ registry migration SQLite của nó ở cả hai bản phát hành. Các controller, worker đã đăng ký và các bản cài đặt chưa có vai trò được quản lý đã xác thực sẽ so sánh cả hai registry. Các migration worker bị thay đổi đòi hỏi một quá trình chuyển đổi dữ liệu riêng biệt. Một lần kiểm tra chọn nguội thành công không chứng minh khả năng tương thích với owner đang chạy. Hãy dùng `backend upgrade --check` để đưa ra quyết định đó.

Quá trình rà soát backend nóng yêu cầu `backendHandoffReviewProtocol: 1` trên controller và guardian. `backend upgrade <sealed-dist> --check --json` báo cáo controller đã được rà soát, mã băm cấu hình và chính xác các lượt sao lưu. Khi áp dụng, hệ thống chỉ có thể hủy các lượt thuộc quyền sở hữu đó thông qua các bản sửa đổi journal của chúng. Bản ứng viên vẫn xác thực checkpoint đã đóng băng trước khi cho ngừng hoạt động; bước rà soát không công bố chứng chỉ khôi phục. Các kết quả không xác định và các lượt sao lưu mới sẽ chặn quá trình chuyển đổi. Một lần nâng cấp độc lập sẽ thực hiện tiếp nhận mới ngay trong lệnh đó; một lệnh `--check` tách biệt chỉ mang tính kiểm tra, không phải là một sự phê duyệt dài hạn. Các kế hoạch fleet và local-sync vẫn giữ nguyên thẩm quyền đã được rà soát qua các lần gọi.

Đối với các dịch vụ độc lập được hỗ trợ, `omnitron backend guardian prepare <sealed-runtime>` ghi lại một kế hoạch chuyển đổi riêng tư. `omnitron backend guardian apply <plan>` áp dụng hoặc tiếp tục thực hiện kế hoạch đó trong khi vẫn giữ nguyên execution owner và các tiến trình ứng dụng. Bản phát hành backend hiện có sẽ được khôi phục dưới guardian đã cập nhật.

`omnitron backend schema prepare <sealed-runtime>` đọc cơ sở dữ liệu master và lưu một kế hoạch cho các bổ sung tương thích đã được rà soát rõ ràng. `omnitron backend schema apply <plan>` áp dụng hoặc tiếp tục thực hiện kế hoạch đó dưới khóa migration dùng chung. Sau khi rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` gắn cùng phần mở rộng đã được áp dụng đó vào một bản ứng viên đã sửa lỗi, đồng thời kiểm tra các runtime gốc và lịch sử cơ sở dữ liệu chính xác. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` yêu cầu chính xác kế hoạch đã áp dụng đó cho việc nâng cấp hoặc rollback giữa hai bản phát hành được niêm phong của nó. Các cầu nối cũ, định nghĩa bị thay đổi, cơ sở dữ liệu lạ và các chuyển đổi schema node cục bộ đều bị từ chối.

**Từ Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` cho phép chọn nguội sau một lần mở rộng master đã được áp dụng. Lệnh này kiểm tra biên nhận riêng tư đã công bố, các bản phát hành niêm phong gốc, cơ sở dữ liệu thực tế và toàn bộ lịch sử migration. Một bản ứng viên sau đó phải có cây migration master và node giống hệt với đích của kế hoạch. Lệnh này chỉ kiểm tra cơ sở dữ liệu; nó không áp dụng migration cũng như không phê duyệt một phần mở rộng mới. Việc chọn thực tế vẫn yêu cầu backend và owner đã dừng. `--check` cũng thực hiện bước rà soát hạ tầng thông thường và có thể từ chối khi một thao tác khác vẫn chưa được giải quyết.

Hãy sử dụng CLI của bản ứng viên cho `backend upgrade --check`. Lệnh này kiểm tra các hợp đồng vòng đời đã khai báo của owner trước khi rút tải hoặc ủy quyền; một owner không tương thích đòi hỏi một quá trình chuyển đổi owner có kế hoạch. `backend status --json` bao gồm `execution.ownerCapabilities` khi backend báo cáo thông tin này.

### Khôi phục sau khi execution owner gặp sự cố {#recover-after-an-execution-owner-crash}

Việc owner thoát bất thường có thể để lại các tiến trình ứng dụng vẫn đang sống. Một owner mới không thể tiếp nhận các handle tiến trình gốc của chúng, và quy trình khởi động thông thường sẽ từ chối một biên nhận thoát bất thường thuộc cùng phiên khởi động. Hãy bảo toàn bằng chứng sự cố và chuẩn bị một kế hoạch rút tải cùng rollback dành riêng cho node trước khi dừng các ứng dụng còn sống.

Trên macOS với launchd, hoặc Linux với các dịch vụ hệ thống systemd, `omnitron backend owner-reconcile prepare <worker-pids>` sẽ niêm phong một kế hoạch khôi phục riêng tư. Hãy cung cấp mọi PID của ứng dụng, worker và tiến trình con cháu đã được ghi nhận trước khi gặp sự cố dưới dạng danh sách phân tách bằng dấu phẩy, bao gồm cả các tiến trình không phải Node. Kế hoạch này gắn kết vòng đời tiến trình, phiên khởi động máy chủ, các dịch vụ đã cấu hình, journal của controller và biên nhận owner thoát bất thường. Linux cũng ghi lại các cgroup đã cấu hình; macOS ghi lại launchd domain, phiên khởi động gốc, các tiến trình con cháu quan sát được và các nhóm tiến trình được giữ lại của chúng. Lệnh này chỉ ghi các bản ghi kế hoạch/niêm phong riêng tư; nó không mở SQLite, không dừng dịch vụ hay gửi tín hiệu cho ứng dụng. Các kế hoạch bị thay đổi hoặc kế hoạch cũ chưa được niêm phong đều yêu cầu chuẩn bị lại từ đầu.

Sau bước rút tải đã được phê duyệt riêng, `omnitron backend owner-reconcile acknowledge <absolute-plan>` yêu cầu các danh tính owner cũ phải đã chết, cả hai dịch vụ đã cấu hình phải đã dừng, các nhóm sở hữu quan sát được phải trống, mọi vòng đời đã ghi nhận phải không còn tồn tại và các socket thực thi phải không còn trong kernel. Các quan sát không xác định hoặc không đầy đủ, cấu hình bị thay đổi, journal, phiên khởi động hoặc kế hoạch bị thay đổi sẽ khiến việc khôi phục bị từ chối. Chỉ có socket owner cũ đã được chứng minh là hết hạn mới được phép xóa. Biên nhận thoát bất thường ban đầu được lưu trữ lại; nó không bao giờ bị sửa đổi để giả nhận là một lần tắt máy sạch.

Trên macOS, bằng chứng này bao phủ các danh tính được cung cấp, các tiến trình con cháu quan sát được và các nhóm tiến trình được giữ lại. Người dùng launchd thông thường không có cơ chế cô lập tương đương cgroup: một tiến trình đã tách ra và đổi tiến trình cha mà chưa từng được ghi nhận trong nhóm đó sẽ không thể được phát hiện một cách đáng tin cậy. Hãy bao gồm các tiến trình con cháu được ghi nhận độc lập và kiểm tra kỹ quá trình rút tải; đừng coi một kết quả tìm kiếm tên tiến trình trống là bằng chứng. Tất cả các bước quan sát gốc bằng `ps`, `launchctl`, `sysctl` và `lsof` đều phải thành công.

Rào chắn khởi động trên macOS sử dụng `kern.bootsessionuuid`, dùng chung với cơ chế kiểm tra vòng đời tiến trình. Chuỗi `kern.boottime` trước đây có thể bị trôi lệch trong khi cùng một kernel vẫn đang chạy; một dấu thời gian thay đổi không bao giờ chứng minh được rằng máy đã khởi động lại. Một biên nhận cũ bị lỗi cần được đối soát rõ ràng ngay cả khi nội dung văn bản của nó khác đi. Một kế hoạch mới sẽ gắn với UUID hiện tại trong khi vẫn bảo toàn toàn bộ biên nhận gốc và mã băm của nó. Các kế hoạch cũ dựa trên chuỗi thời gian khởi động phải được chuẩn bị lại. Các biên nhận cũ thực sự sạch vẫn đủ điều kiện để khởi động bình thường. Các danh tính trình ghi log cũ hoặc sai định dạng vẫn ở trạng thái chưa được xác nhận khi PID của chúng còn sống; thông tin chẩn đoán sẽ giải thích sự không chắc chắn này và quá trình khôi phục chỉ tiếp tục sau khi đã xác lập được tiến trình đó đã chết ở mức hệ thống gốc.

Một owner thay thế tương thích sẽ tiêu thụ xác nhận này một lần dưới khóa kernel trước khi khởi động các ứng dụng. Linux sử dụng `flock`; macOS sử dụng `lockf` gốc của hệ thống. Node giữ lại bộ mô tả tệp đang bị khóa sau khi trình trợ giúp thoát; khi tiến trình chết, khóa sẽ được giải phóng mà không cần xóa tệp khóa hay tin cậy vào một PID cũ. Một bản ghi tiêu thụ bền vững cũng ngăn chặn việc phát lại khi quá trình công bố xác nhận cuối cùng thất bại. Các bản ghi riêng tư này giúp bảo vệ khỏi các xung đột vô tình và quá trình khôi phục bị gián đoạn; chúng không phải là chứng thực chống lại một tiến trình khác có cùng UID hệ thống tệp.

Một lần khởi động thất bại đòi hỏi một kế hoạch mới và các bằng chứng gốc mới. Một runtime cũ hơn không có hợp đồng khôi phục này chỉ có thể được khôi phục sau khi một bản thay thế đã hoàn tất một lần tắt máy thực sự sạch. Không được hứa hẹn khả năng rollback vô điều kiện về tệp nhị phân cũ sau một sự cố owner khác. Tính năng tự động tiếp nhận các tiến trình mồ côi chưa được triển khai.

Xem [các yêu cầu, chuyển đổi lần đầu và khôi phục](./backend-handoff.md).

## Cập nhật runtime cục bộ {#local-runtime-updates}

`omnitron runtime` phụ trách việc xác minh artifact gốc. `omnitron runtime update`
phụ trách quá trình chuyển đổi đã được rà soát đối với cơ chế giám sát cục bộ, Console và các stack đã được ghi nhận.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron runtime verify <directory>` | Xác minh các tệp đã niêm phong, liên kết, bit thực thi và tính tương thích với máy chủ mà không thực thi ứng viên |
| `omnitron runtime update prepare <runtime>` | Cài đặt ứng viên đã xác minh và ghi nhận bản cài đặt hiện tại, các lựa chọn stack, hạ tầng và kế hoạch khôi phục |
| `omnitron runtime update apply <digest>` | Kiểm tra lại và áp dụng chính xác kế hoạch SHA-256 đó một lần |
| `omnitron runtime update status [digest]` | Đọc biên nhận bền vững khi ngoại tuyến. Việc cung cấp một digest cũng sẽ kiểm tra ứng viên đã cài đặt. |
| `omnitron runtime update reconcile <digest>` | Chấp nhận một ứng viên đang phục vụ đã được quan sát đầy đủ mà không dừng, khởi động hoặc phát lại thao tác |
| `omnitron runtime update recover <digest>` | Giải phóng quyền tiếp nhận bị gián đoạn trước khi tắt, hoặc khôi phục và kiểm tra bản cài đặt trước đó sau một quá trình chuyển đổi tiến trình |

Để xem tiến độ trong quá trình cập nhật cục bộ, hãy chạy `omnitron runtime update status`.
Các agent có thể dùng `omnitron --json runtime update status --journal`
để đọc biên nhận ngay cả khi daemon đang tắt hoặc ứng viên không khả dụng.
`receipt.phaseEnteredAt` ghi lại thời điểm đầu tiên trình cập nhật bước vào từng giai đoạn.
Để lấy đường dẫn thực thi đã được xác minh, hãy gọi `omnitron --json runtime update status <digest>`.

Hãy chạy Xec từ một bản checkout Omnitron sạch để chuẩn bị bản cập nhật.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Hãy rà soát phạm vi trả về, các điều kiện sẵn sàng và các giới hạn khôi phục trước khi
áp dụng bản cập nhật. `pnpm exec xec update local-sync --review <digest>` thực hiện quá trình
chuyển đổi và có thể khởi động lại các ứng dụng được liệt kê. Hãy kiểm tra
`pnpm exec xec update local-sync --status` sau khi nhận được phản hồi bị gián đoạn; không
lặp lại một thao tác chưa chắc chắn. Nếu ứng viên đã phục vụ đúng trạng thái
được rà soát, hãy dùng `pnpm exec xec update local-sync --review <digest> --reconcile`.
Việc khôi phục sử dụng `pnpm exec xec update local-sync --review <digest> --rollback`.
Thư mục bộ nhớ đệm phải ở chế độ riêng tư cho người dùng hiện tại. Xec tái sử dụng một
runtime đã được xác minh cho cùng một commit và trình tạo Node gốc; một bản checkout đã thay đổi yêu cầu
một lần chuẩn bị mới. Trong bản checkout phát triển, nó cũng tự phát hiện bản build phát hành
cục bộ đã hoàn tất cho đúng commit, nền tảng, kiến trúc và phiên bản Node đó.
Các byte được xác minh cục bộ trước khi sử dụng, mà không cần build lại, sao chép tệp lưu trữ hay
gửi yêu cầu CI. Một artifact được chọn không hợp lệ sẽ thất bại ở bước xác minh thay vì âm thầm
lùi về một bản build khác. Bước chuẩn bị không kích hoạt runtime.

**Từ Omnitron 0.4.13:** bước chuẩn bị trên máy chủ giữ lại bằng chứng hệ thống tệp
cục bộ theo tiến trình của mục tiêu đã được xác minh. Việc tái sử dụng kiểm tra danh tính, quyền hạn,
quyền sở hữu và thời gian thay đổi của từng mục mà không đọc lại cùng nội dung đó. Một tệp,
liên kết hoặc manifest bị thay đổi sẽ làm mất hiệu lực bằng chứng đó; việc khôi phục các byte cũ không thể làm nó có hiệu lực trở lại.
Một tiến trình mới hoặc một bản sao riêng biệt sẽ tự xác minh độc lập. Một đường dẫn được tuần tự hóa và
SHA-256 không bao giờ cho phép bỏ qua bước xác minh.

Quá trình đóng gói sao chép đồng thời tối đa bốn gói độc lập. Quá trình cài đặt xả dữ liệu xuống đĩa (flush)
tối đa 16 tệp thông thường cùng lúc, sau đó là các thư mục sau các phần tử con của chúng. Mỗi
giai đoạn chờ các thao tác I/O đã tiếp nhận hoàn tất trước khi trả về lỗi, và quá trình cài đặt
chỉ phát hành sau khi việc xác minh và tính bền vững thành công. Các giới hạn này giúp giảm
tác vụ tuần tự mà không làm thay đổi cơ chế sao lưu, trạng thái đang chạy hoặc quyền tiếp nhận khôi phục (rollback).

Trong các bản build kho lưu trữ Omnitron có chứa `1ffcb13c`, `local-stage` trả về
biên nhận cài đặt ngay khi runtime đã niêm phong được cài đặt. `local-sync`
trả về kế hoạch đã chuẩn bị để rà soát. Một tiến trình riêng biệt sẽ thu hồi thư mục
build tạm thời. Hãy giữ nguyên cùng giá trị `OMNITRON_DEV_CACHE` khi kiểm tra quá trình dọn dẹp.

Chạy `pnpm exec xec update local-cleanup --status` để xem từng workspace đã đăng ký,
lần thử xóa gần nhất và bất kỳ lỗi nào. Sau khi bị gián đoạn, hãy chạy
`pnpm exec xec update local-cleanup` để tiếp tục. Worker sẽ kiểm tra danh tính
của thư mục và khóa build trước khi xóa. Runtime đã cài đặt và biên nhận cập nhật
vẫn luôn khả dụng trong suốt quá trình dọn dẹp.

Quá trình chuẩn bị chỉ có quyền đọc đối với các tác vụ đang chạy. Kế hoạch của nó nêu đích danh
các lần thử sao lưu thuộc sở hữu cục bộ mà việc áp dụng bản cập nhật có thể hủy bỏ. Các thao tác khôi phục,
kết quả không xác định và các thao tác không có quyền sở hữu cục bộ được xác nhận vẫn sẽ chặn
quyền tiếp nhận; chúng không bao giờ bị coi là đã hủy thành công.

Tình trạng sức khỏe của ứng dụng đã chuẩn bị vẫn là mức chấp nhận tối thiểu xuyên suốt quá trình
xác minh cuối cùng. Khi chạy `apply`, tình trạng sức khỏe kém hơn sẽ bị từ chối trước khi tiếp nhận hoặc thay đổi
tiến trình; kế hoạch đã rà soát không bị thay thế bằng một đường cơ sở yếu hơn. Riêng sự cải thiện
sẽ giữ nguyên giá trị digest. Các thay đổi khác, bao gồm thế hệ ứng dụng,
cấu hình, vai trò và hạ tầng, vẫn yêu cầu các bước kiểm tra hiện có.
Điều này không khiến một đợt luân chuyển worker trở nên tương thích với một kế hoạch trước đó. Xem
[ranh giới triển khai và kích hoạt](./backend-handoff.md#choose-the-update-mechanism).

Ảnh chụp nhanh khởi động lại riêng tư (private restart snapshot) vẫn giữ nguyên digest toàn vẹn đầy đủ. Việc so sánh
ý định khởi động lại của nó chỉ loại trừ các dấu thời gian `loadedAt` của dự án, do đó việc tải lại các định nghĩa giống hệt nhau
sẽ không làm mất hiệu lực kế hoạch. Cấu hình, thứ tự khởi chạy, môi trường,
các lựa chọn phát hành và danh tính chủ sở hữu/kiểm kê vẫn giữ nguyên ràng buộc.

Quá trình chấp nhận cuối cùng quan sát các vai trò, ứng dụng, tình trạng sức khỏe, trình theo dõi mã nguồn,
các định nghĩa khởi chạy được lưu giữ, Console và các container gốc trong cùng một giới hạn thời gian 15 phút.
Một quan sát khởi động hoặc sẵn sàng đang chờ xử lý một cách rõ ràng có thể ổn định trong khoảng ngân sách thời gian
đó. Ý định bị thay đổi hoặc quyền sở hữu ngoại lai sẽ bị từ chối ngay lập tức. Một lần đọc bị mất hoặc
quan sát hết hạn sẽ ghi nhận `recovery-required` mà không tự động loại bỏ một
ứng viên có thể đang khỏe mạnh. Hãy kiểm tra biên nhận và đối soát toàn bộ
trạng thái đang phục vụ, hoặc yêu cầu khôi phục; cả hai thao tác đều không lặp lại một lần khởi động chưa chắc chắn.

Một CLI được build với `af43c7e3` sẽ báo cáo ngân sách thời gian đã hết hạn trong `details.timeoutMs`.
Khi một hệ thống con cung cấp một quan sát đang chờ xử lý, `details.lastObservation`
sẽ xác định giai đoạn, lý do và bất kỳ PID nào được báo cáo của nó. Lý do tương tự xuất hiện trong
`receipt.error` khi bạn kiểm tra bản cập nhật ngoại tuyến. Một quan sát `console`
có thể xác định một lần phát hành Console đang chờ xử lý. Một quan sát `applications` có thể
nêu tên ứng dụng đang chờ một thế hệ tiến trình mới.

Việc áp dụng digest đã rà soát trước tiên sẽ ghi nhận trạng thái `draining`. Trong các bản build chứa
`d52ccdde`, một kế hoạch có `consolePublication` sẽ cấp phát container nginx mới
trong khi Console và các ứng dụng hiện tại vẫn đang phục vụ. ID gốc, cổng,
cấu hình và bản build được gắn kết của nó phải khớp với kế hoạch. Biên nhận ghi lại thời điểm
việc cấp phát bắt đầu và kết thúc trong `consoleAllocation.target`. Sau khi Console cũ
giải phóng địa chỉ của mình, bộ điều khiển sẽ khởi động chính container đó và đọc
dấu build của nó qua HTTP. Một phản hồi Docker bị mất sẽ được đối soát dựa trên ID đã ghi nhận.

Trên một máy macOS đang chạy `d52ccdde`, launchd có thể hoàn tất việc dừng dịch vụ
trong khi container nginx ban đầu của nó vẫn giữ tên và cổng của Console. Trong
trường hợp đó, bản cập nhật báo lỗi `The canonical Console belongs to another allocation`
và tạm giữ việc khởi động ứng dụng. Lỗi tương tự cũng có thể chặn quá trình khôi phục
trên bản build này. Hãy kiểm tra ID ban đầu trong `plan.consolePublication.containerId`,
biên nhận cấp phát và bản build được phục vụ qua HTTP trước khi lên lịch
khôi phục có sự hỗ trợ của người vận hành. Hãy bảo toàn container hiện có và cấu hình của nó
cho đến khi danh tính đang phục vụ được xác lập.

Bộ điều phối được build với `d1068168` sẽ xác minh container nào đang giữ
tên công khai sau khi tắt có giám sát. Nó giải phóng tiền nhiệm đã được rà soát
bằng ID Docker đầy đủ của nó trước khi khởi động bộ điều khiển đã chọn. Nếu Docker làm mất
phản hồi, quá trình khôi phục sẽ quan sát ID đó bằng chính biên nhận thu hồi tương ứng. Một
container khác tại tên công khai sẽ chặn thao tác này. Việc kiểm tra lại một cấp phát đã sẵn sàng
vẫn giữ nguyên thời điểm nó lần đầu tiên trở nên sẵn sàng.

Khi tiếp nhận, bộ điều khiển tạm dừng các bản sao lưu mới và có thể hủy các lần thử
chưa hoàn thành được liệt kê trong kế hoạch. Một lần thử đã hoàn tất sẽ được quan sát mà không
phát lại nó. Sau đó bộ điều khiển
yêu cầu một chứng chỉ khôi phục mới và ý định khởi động lại không đổi
trước khi dừng bất kỳ tiến trình nào. Một lần thử sao lưu mới hoặc bản sửa đổi đang hoạt động bị thay đổi
sẽ yêu cầu một đợt rà soát mới. Bộ điều khiển đang phục vụ quảng bá
`runtimeRestartAdmissionProtocol: 1` cho hợp đồng tiếp nhận này.

Trạng thái tạm dừng tồn tại xuyên qua quá trình thay thế backend: bộ điều khiển mới đọc cùng một biên nhận
cập nhật gốc trước khi khôi phục các lịch trình và tiếp nhận các tác vụ sao lưu. Các lịch trình đã lưu
sẽ tiếp tục sau khi `accepted`, `rolled-back` hoặc `aborted` được lưu bền vững, ngay cả
khi phản hồi CLI bị mất. Trong khi bị giữ, một trình quan sát có phạm vi duy nhất sẽ kiểm tra lại
biên nhận sau mỗi một giây. Nó không bao giờ xóa các yêu cầu sao lưu không xác định hoặc ghi đè
lịch trình của người vận hành. `omnitron backup schedules` báo cáo trạng thái tạm dừng này; trường JSON
`admission` của nó bao gồm digest/giai đoạn cập nhật hoặc lý do `unconfirmed` nếu
bằng chứng bị thiếu hoặc không hợp lệ.

Nếu quyền tiếp nhận thất bại trước khi tắt, bản cập nhật sẽ giải phóng trạng thái tạm dừng của riêng nó và ghi nhận
`aborted`; các ứng dụng tiếp tục chạy mà không cần khởi động lại để khôi phục (rollback). Một xác nhận giải phóng bị mất
sẽ để lại `draining` trong biên nhận. Việc khôi phục giai đoạn đó chỉ
giải phóng quyền tiếp nhận của cùng kế hoạch đó, mà không dừng hoặc khôi phục các ứng dụng.
`omnitron backend status` tiếp tục báo cáo mọi hoạt động và các yếu tố chặn khôi phục.

Backend khôi phục (rollback) cũng phải hỗ trợ khởi động stack đã rà soát, trừ khi mọi stack
đã có chính xác bản rà soát bảo toàn hạ tầng đã được lưu. Việc cài đặt một ứng viên mới
không bổ sung năng lực này cho runtime trước đó. Đối với một bản cài đặt cũ hơn,
trước tiên hãy kiểm tra một chuyển đổi chỉ dành cho backend bằng
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Sau khi chuyển đổi đó được rà soát và kích hoạt, hãy chuẩn bị lại `local-sync`.
Bước chỉ dành cho backend giữ nguyên trình sở hữu (owner) và các ứng dụng; kế hoạch cục bộ tiếp theo
bao gồm việc khởi động lại chúng và giữ lại backend đã nâng cấp cho quá trình khôi phục của trình sở hữu.
Xem [chuyển giao backend](./backend-handoff.md) để biết phạm vi và hợp đồng khôi phục của nó.

Các trình xác minh lập trình nhập `verifyRuntimeArtifact` hoặc `inspectRuntimeArtifact`
từ `@omnitron-dev/omnitron/runtime-artifact`. Hàm sau trả về một phép kiểm tra
`assertUnchanged()` cho một ảnh chụp nhanh hệ thống tệp đã xác minh. Một ảnh chụp nhanh bị thay đổi
sẽ làm mất hiệu lực bằng chứng; đó không phải là một ủy quyền bền vững để thực thi hoặc kích hoạt.

## Truy vết một lượt triển khai {#trace-a-deployment}

Mở **Projects → Deployments** và chọn stack đích. Đối chiếu release ID và bên nhận với thao tác bạn đang theo dõi. Một lượt truyền tải hoàn tất chỉ xác nhận việc đã gửi tới nơi. Hãy kiểm tra trạng thái khởi chạy và sức khỏe của từng generation trước khi đóng cửa sổ.

| Giai đoạn | Lệnh và bằng chứng |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` ghi một định nghĩa Pipeline cho issuer đã chọn cùng các commit dự án và framework đã ghim. Hãy rà soát tệp đầu ra trước khi lưu. |
| Kiểm tra | `omnitron pipeline show <id>` đọc một định nghĩa đã lưu, bao gồm cả các giá trị môi trường. Hãy giữ kín đầu ra này. Sử dụng `omnitron pipeline status <runId>` cho một lần thực thi. |
| Xác minh bản sao khôi phục | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` xác minh bản sao PostgreSQL và MinIO đã dừng trên các node đã đăng ký. |
| Diễn tập migration | `omnitron stack prepare-rehearsal <project> <stack> <release>` sử dụng lượt xác minh vật lý. Sau đó `omnitron stack rehearse-migrations <project> <stack> <release>` chạy app registry đã được rà soát trên bản sao riêng tư đó. |
| Kiểm thử hoàn nguyên sau khi ghi | `omnitron stack plan-recovery <project> <stack> <release>` tạo ra một định nghĩa gắn với release hoàn nguyên, probe commit và node QA. Bước QA của nó chạy `omnitron pipeline qualify-recovery` cùng trình xác minh và đầu vào đã ghim. |
| Kiểm tra chấp nhận | `omnitron stack check-release <project> <stack> <release>` báo cáo liệu đích có chấp nhận release này hay không. Hãy rà soát các tác nhân chặn trước khi dừng bất kỳ thứ gì. |

### Khôi phục phản hồi bị mất {#recover-a-lost-reply}

Trước tiên hãy kiểm tra lượt chạy gốc bằng `omnitron pipeline reconcile <runId>`. Quá trình đối soát sẽ đọc các biên nhận (receipt). Chỉ riêng việc thiếu phản hồi không thể cho bạn biết liệu bên nhận đã hành động hay chưa.

- Đối với một release đã chọn, **xác nhận các generation đang chạy** bằng `omnitron stack confirm-start <project> <stack>`. Cung cấp `--release`, digest `--manifest` và `--node-id` ban đầu. Thao tác này kiểm tra các ứng dụng đang chạy mà không khởi chạy thêm một bản sao khác.
- Đối với lệnh dừng toàn bộ, **xác nhận thao tác gốc** bằng `omnitron stack confirm-stop <project> <stack>`. Đối chiếu `--operation`, `--source-node` và `--source-host` với lượt dừng đã được rà soát.
- Đối với một bản cập nhật cục bộ bị gián đoạn, `omnitron runtime update resume-apps <digest> <project> <stack>` xem trước các ứng dụng đã bị bỏ qua sau khi một điều kiện tiên quyết thất bại. Hãy xác minh danh sách được đề xuất trước khi cung cấp `--review`.

### Kiểm tra một quá trình cài đặt bị gián đoạn {#inspect-an-interrupted-installation}

Đối với một giai đoạn thụ động (passive stage) bị gián đoạn, hãy sử dụng `omnitron fleet rollout inspect-stage-fence <node>` cùng một trình kiểm tra đủ điều kiện. Lệnh quản trị viên Linux tương ứng là `omnitron service inspect-stage-fence`. Lưu giữ kết quả quan sát và xác minh bằng chứng về host cũng như lượt khởi động lại trước khi dùng `omnitron fleet rollout recover-stage-fence` hoặc lệnh cục bộ tương ứng `omnitron service recover-stage-fence`.

`omnitron service recover-installation` rà soát một trình cài đặt đã chết và lease của nó. Chỉ thu hồi lease đã được rà soát trên instance đã ghi danh. Bước nội bộ `omnitron fleet retain-bundles` thuộc về quy trình làm việc được quản lý. Hãy giữ biên nhận của bước này cùng với lượt chạy.

## Vòng đời daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Khởi động daemon ở chế độ nền. Tự động phát hiện `omnitron.config.ts` tại thư mục làm việc hiện tại hoặc bất kỳ thư mục cha nào.

| Tùy chọn                     | Tác dụng                                                                  |
| ---------------------------- | ------------------------------------------------------------------------- |
| `-c, --config <path>`        | Đường dẫn tường minh tới `omnitron.config.ts`                             |
| `-p, --project <name>`       | Tên dự án ban đầu (mặc định: tự động phát hiện từ CWD)                    |
| `-f, --foreground`           | Chạy daemon gắn với terminal hoặc trình giám sát (supervisor)             |
| `--no-infra`                 | Bỏ qua việc cấp phát hạ tầng Docker                                       |
| `--no-watch`                 | Tắt theo dõi tệp trên toàn daemon                                         |
| `--master`                   | Chạy lần đầu: cấu hình làm master trong một cluster                       |
| `--slave [host:port]`        | Chạy lần đầu: cấu hình làm slave; tùy chọn địa chỉ master                 |
| `--webapp` / `--no-webapp`   | Bật/tắt tự động khởi động giao diện console UI                            |

Việc khởi động ở chế độ foreground trả quyền điều khiển về cho vòng đời daemon chứ không trả về trình xử lý thoát CLI. Tiến trình tiếp tục phục vụ RPC sau khi khởi tạo; Titan đảm nhiệm việc tắt tiến trình này. Nếu daemon đã đang chạy, một lệnh `up --foreground` khác sẽ báo cáo trạng thái đó và trả về mà không khởi động controller thứ hai.

### `omnitron down` {#omnitron-down}

Dừng daemon — dừng một cách tuần tự (graceful) mọi dự án, stack và container hạ tầng.

### `omnitron release preflight` {#omnitron-release-preflight}

Kiểm tra tính sẵn sàng của công cụ, năng lực builder đã cấu hình, các job đang chạy và đang chờ trong hàng đợi, cùng khả năng hỗ trợ xuất bản lên kho lưu trữ dùng chung (shared-store). Sử dụng `--json` trong một pipeline.

### `omnitron release builds` {#omnitron-release-builds}

Liệt kê các job của controller, có thể tùy chọn giới hạn trong một dự án. Sử dụng `--json` trong một agent hoặc CI client.

### `omnitron release job` {#omnitron-release-job}

Đọc thông tin một job đơn lẻ theo ID. Sử dụng `--follow` để theo dõi các pha cho đến khi job kết thúc.

### `omnitron release stop-build` {#omnitron-release-stop-build}

Hủy job đang chờ hoặc đang thực thi được chỉ định. Các dự án khác vẫn giữ nguyên slot của chúng.

### `omnitron stack check-release` {#omnitron-stack-check-release}

Kiểm tra quyền chấp nhận cho một dự án, stack và release ID được chỉ định. Lệnh này sử dụng cùng phương thức chỉ đọc như hộp thoại triển khai trên Console. Mã thoát sẽ khác 0 nếu bị từ chối.

### `omnitron ping` {#omnitron-ping}

Thăm dò xem daemon có còn hoạt động hay không. Mã thoát `0` = đang chạy, khác 0 = đã dừng.

### `omnitron kill` {#omnitron-kill}

Buộc dừng (force-kill) tiến trình daemon. Chỉ sử dụng khi lệnh `down` không phản hồi.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Đăng ký các tiến trình của nền tảng với hệ điều hành. Ở chế độ thường trú (resident mode), owner giữ cho các ứng dụng tiếp tục chạy trong khi guardian độc lập giám sát backend. Ở chế độ gắn kết (coupled mode), daemon cũng sở hữu các tiến trình ứng dụng, vì vậy lỗi ở daemon có thể làm gián đoạn chúng. Việc giám sát của hệ điều hành và giám sát ứng dụng có các trách nhiệm tách biệt.

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron service install` | Đăng ký giám sát của hệ điều hành; chế độ thường trú yêu cầu backend và owner phải đang dừng |
| `omnitron service install --prepare` | Chuẩn bị các định nghĩa dịch vụ owner/backend độc lập mà không dừng tiến trình |
| `omnitron service install --prepare --owner-runtime <sha256>` | Chuẩn bị một phiên bản owner đã cài đặt tách biệt với guardian/backend được chọn |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Tài khoản dịch vụ Linux chuyên dụng xuất bản bản ghi giám sát đã kiểm tra của nó và giữ lại bản ghi trước đó. |
| `omnitron service system-pair <action>` | Quản trị viên host rà soát, cài đặt hoặc khởi động cặp systemd chuyên dụng. Thao tác cài đặt và khởi động yêu cầu bản rà soát chính xác. |
| `omnitron service uninstall` | Dừng daemon đang được giám sát và gỡ bỏ dịch vụ |
| `omnitron service status` | Cho biết hệ điều hành có đang giám sát hay không và báo cáo trạng thái từ hệ điều hành |

Quá trình chuẩn bị mặc định gán cả hai vai trò về sealed runtime đã chọn. `--owner-runtime` chọn một owner khác đã được cài đặt và xác minh thông qua mã SHA-256 đầy đủ của nó. Tệp thực thi native và các năng lực (capability) được khai báo của owner đó phải đáp ứng backend đã chọn. Cài đặt với cùng mã băm owner, mã băm backend đã chọn và phạm vi dịch vụ sau lượt tắt đã được rà soát. Lặp lại `service install --prepare` trong khi đã dừng để rà soát các vai trò khác nhau đã cài đặt. Kế hoạch đã lưu vẫn phải thuộc về cùng một instance, thư mục thực thi, phạm vi và các dịch vụ native; môi trường riêng tư đã xác thực của nó được bảo toàn nguyên vẹn, bao gồm cả các secret không có mặt trong shell hiện tại. Các bản ghi đã lưu không hợp lệ sẽ khiến quá trình chuẩn bị bị từ chối. Việc cài đặt duy trì đối khớp vai trò nghiêm ngặt dưới khóa thao tác runtime và yêu cầu các tiến trình đã dừng cùng các dịch vụ native ở trạng thái tĩnh; chỉ riêng việc thiếu PID là chưa đủ. Nó không tự động dừng dịch vụ, chọn phương án dự phòng hay nâng cấp năng lực của một owner cũ. Các bản cập nhật chỉ dành cho backend sử dụng `backend upgrade` và giữ nguyên owner hiện tại.

| Nền tảng | Nội dung được ghi |
| -------- | ----------------- |
| macOS | LaunchAgent tại `~/Library/LaunchAgents/dev.omnitron.daemon.plist` |
| Linux | systemd user unit tại `~/.config/systemd/user/omnitron-daemon.service` |

**Khởi động lại chỉ diễn ra khi gặp sự cố (crash-only)**, vì vậy `up` và `down` vẫn giữ nguyên ý nghĩa vốn có. Một lệnh `omnitron down` tuần tự thoát với mã 0 và giữ nguyên trạng thái dừng; sự cố sập tiến trình hoặc `SIGKILL` thoát bất thường và sẽ được khởi chạy lại (`KeepAlive={SuccessfulExit:false}` trên launchd, `Restart=on-failure` trên systemd). Việc cài đặt dịch vụ không làm mất đi tác dụng của `down`.

Ở chế độ gắn kết, trình giám sát chạy cùng tệp `daemon-entry.js` mà `omnitron up` fork — một luồng mã daemon với hai trình khởi chạy — và điểm vào đó giữ một cơ chế bảo vệ PID đơn thể hiện (single-instance pid guard), do đó cả hai không bao giờ có thể cùng bind.

## SDK phát triển {#development-sdk}

Từ phiên bản Omnitron 0.4.9, việc khởi động hoặc khởi động lại một ứng dụng nguồn sẽ làm mới các ngữ cảnh esbuild hiện có của nó trước khi chạy. Một bản cài đặt gói đã được sửa chữa sẽ được phân giải lại ngay cả khi các tệp mã nguồn của ứng dụng không thay đổi. CLI và RPC chỉ báo cáo thành công đối với các ứng dụng đã được xác nhận trực tuyến; hãy kiểm tra quá trình khởi chạy bị lỗi hoặc đang diễn ra trước khi thử lại.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron sdk init` | Chuẩn bị pnpm hook cho workspace tiêu thụ và lockfile phân phối |
| `omnitron sdk dev [checkout]` | Chọn một SDK cục bộ và theo dõi nó; `--stack <name>` bật tính năng làm mới các ứng dụng cục bộ đang được theo dõi |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Build SDK, khởi động một working tree cục bộ đang dừng trên hạ tầng đã được rà soát và tiếp tục theo dõi. Thêm `--no-watch` để chỉ chạy một lần. |
| `omnitron sdk status [--stack <name>]` | Xác minh các import và hiển thị nguồn đang hoạt động. Đối với một stack, so sánh các đầu ra SDK của nó và thế hệ owner hiện tại với các biên nhận làm mới đã ghi lại. Hỗ trợ cờ toàn cục `--json`. |
| `omnitron sdk prepare [checkout] --check` | Kiểm tra xem lựa chọn phát triển tiếp theo có cần snapshot khôi phục hay không. Bỏ qua `--check` để giữ lại snapshot trong khi các ứng dụng tiêu thụ đang phục vụ. |
| `omnitron sdk reconcile --stack <name> --check` | Kiểm tra một lần khởi chạy SDK đã ghi lại với owner. Bỏ qua `--check` để xác nhận một lần khởi chạy đã được ghi nhận. |
| `omnitron sdk adopt --stack <name> --check` | Khi các ứng dụng tiêu thụ đã dừng, rà soát các tệp hiện tại. `--review <digest>` chấp nhận trạng thái đã rà soát và giữ lại lần thử chưa chắc chắn trước đó trong lịch sử. |
| `omnitron sdk registry` | Khôi phục bản cài đặt registry đã đóng băng |
| `omnitron sdk vendored` | Khôi phục các bản lưu trữ SDK đã commit và xác minh tính toàn vẹn của lockfile, các tệp đã cài đặt và các gói phụ thuộc bắc cầu |
| `omnitron sdk recover [--stack <name>]` | Khôi phục các byte SDK đã giữ lại và các liên kết phụ thuộc mà không cần build lại hay cài đặt lại |

Mỗi lệnh đều chấp nhận `--project-dir <path>`. Lựa chọn của nhà phát triển chỉ áp dụng cục bộ trên máy. Trình theo dõi chạy ở foreground của `sdk dev`; việc lưu lựa chọn không tạo ra trình theo dõi chạy nền. Hãy giữ lệnh đó tiếp tục chạy hoặc chạy lại sau khi thoát.

`recover` yêu cầu một quá trình chuyển đổi đã được giữ lại với quyền sở hữu tệp đã xác minh và các ứng dụng nguồn đã dừng. Với `--stack`, lệnh cũng kiểm tra stack cục bộ được chỉ định. Lệnh từ chối ghi đè các chỉnh sửa không liên quan hoặc các đầu ra mà quyền sở hữu không được ghi nhận trước khi quá trình build hoặc cài đặt bị gián đoạn. Quá trình khôi phục chỉ phục hồi các byte và liên kết; nó không khởi động lại ứng dụng hay chứng nhận trạng thái sẵn sàng của chúng. Hãy kiểm tra `sdk status` và trạng thái stack đã rà soát trước khi tiếp tục công việc.

Từ phiên bản Omnitron 0.4.9, `sdk status` cũng xác minh các đầu vào build Turbo hiện tại, producer Node gốc và các digest đầu ra. Lệnh chỉ báo cáo bản build là mới nhất khi chúng khớp với checkpoint build đã lưu. Mã nguồn hoặc các dependency thay đổi, bản build chưa hoàn chỉnh hoặc checkpoint cũ hơn đều yêu cầu chạy `sdk dev` để build lại; việc kiểm tra không bao giờ cài đặt, build hoặc khởi động lại ứng dụng.

Việc theo dõi SDK sử dụng Xec Loader để quan sát hệ thống tệp. Từ Omnitron 0.4.9, các thư mục được theo dõi và các tệp dùng chung tuân theo đồ thị tác vụ Turbo; các đầu vào Turbo quyết định liệu một thay đổi có yêu cầu build lại hay không. Hãy khai báo các đầu vào build trong Turbo, bao gồm các trình tạo mã và cấu hình dùng chung. Các thư mục gốc theo dõi không được hỗ trợ hoặc không giới hạn sẽ tạo ra lỗi rõ ràng. Các thao tác lưu nguyên tử (atomic save) được phát hiện, các thay đổi được gộp lại, và các chỉnh sửa thực hiện trong lúc build sẽ được xử lý sau đó. Đầu ra được tạo và các dependency đã cài đặt không kích hoạt vòng lặp build lại. Thao tác hủy sẽ đóng các trình theo dõi và đợi bản build đang chạy hoàn tất.
Xem [phát triển SDK cục bộ và triển khai registry](./releases.md#local-sdk-development-and-registry-deployments).

## Quản lý dự án {#project-management}

Một *dự án* (project) là một repository có nhiều stack được đặt tên. Đăng ký repository một lần; các cấu hình trong thư mục con đóng góp các stack cho owner đó. Xem [dự án và stack](./projects.md) để biết cách kết hợp và hợp nhất an toàn.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron project add <name> <path>` | Đăng ký một repository một lần |
| `omnitron project configuration list <project>` | Liệt kê các nguồn cấu hình thuộc quyền sở hữu |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Nhập mọi stack nguồn; tùy chọn `--registration` giữ nguyên namespace cũ hơn |
| `omnitron project configuration detach <project> <name>` | Khôi phục một nguồn đã nhập thành đăng ký độc lập mà không khởi động lại ứng dụng |
| `omnitron project topology` (tùy chọn project, `--stack <name>`) | Các dependency đã cấu hình và cảnh báo phạm vi phủ; hỗ trợ cờ toàn cục `--json` |
| `omnitron project list` (bí danh `proj list`) | Liệt kê các dự án đã đăng ký |
| `omnitron project remove <name>` | Hủy đăng ký (không xóa tệp) |
| `omnitron project scan` | Quét phần khởi tạo (bootstrap) của các ứng dụng và báo cáo yêu cầu hạ tầng của chúng |

Bí danh: `omnitron proj` hoạt động giống hệt `omnitron project`.

## Quản lý stack {#stack-management}

Một *stack* là một môi trường được đặt tên trong một dự án (các giá trị phổ biến: `dev`, `staging`, `prod`). Stack giới hạn phạm vi triển khai và hạ tầng cho một tập hợp con các ứng dụng trong dự án.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron stack list [-p project]` (bí danh `stacks list`) | Tất cả stack trên tất cả dự án (lọc với `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Tạo một stack mới (`-t, --type local\|remote\|cluster`, mặc định `local`; `-a, --apps` là danh sách tên phân tách bằng dấu phẩy hoặc `all`, mặc định `all`) |
| `omnitron stack delete <project> <stack>` | Xóa một stack |
| `omnitron stack status <project> <stack>` | Trạng thái theo từng ứng dụng trong stack |
| `omnitron stack progress <project> [stack]` | Quan sát truyền tải từ xa mới nhất theo stack, node và ứng dụng, bao gồm ID thao tác và mọi ID bản phát hành |
| `omnitron stack diagnose <project> <stack>` | Kiểm tra điều kiện tiên quyết ở chế độ chỉ đọc và các thay đổi dự kiến trước khi khởi động |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Xem trước hoặc xác nhận của quản trị viên đối với [các quan sát container được bảo toàn](#revalidate-local). Giữ nguyên trạng thái dừng hoặc chạy của ứng dụng như hiện có. |
| `omnitron stack prepare-release <project> <stack> <release>` | Tải bản phát hành còn thiếu từ kho lưu trữ đã cấu hình, kiểm tra điều kiện tiếp nhận của đích và chuẩn bị sẵn các bản lưu trữ trên stack cục bộ |
| `omnitron stack start <project> <stack> [--release <id>]` | Khởi động stack. Một bản phát hành được chỉ định tường minh sẽ trở thành lựa chọn cục bộ bền vững. Các lần khởi động sau sẽ tái sử dụng nó. |
| `omnitron stack start <project> <stack> --working-tree` | Khởi động một stack cục bộ đang dừng từ mã nguồn đã đăng ký của nó và xóa lựa chọn bản phát hành. Các stack chỉ chạy bằng bản phát hành sẽ từ chối tùy chọn này. |
| `omnitron stack resume <project> <stack>` | Khởi chạy tiếp bản phát hành đã giữ lại trên các node trong một lần dừng cluster đã xác nhận. Kết quả một phần hoặc chưa được xác nhận sẽ thoát với mã khác 0. Kiểm tra từng node trong đầu ra `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | Kiểm tra mọi đích với `--dry-run`. Mặc định sẽ dừng các ứng dụng và container nhưng giữ lại các volume. Thêm `--keep-infrastructure` để dừng ứng dụng trong khi vẫn bảo toàn container và quyền sở hữu. Sử dụng cùng chế độ và digest khi thực thi. |
| `omnitron stack runtime <project> <stack>` | Hiển thị chi tiết runtime (các container, cổng) |

Thao tác dừng bảo trì chỉ dành cho ứng dụng cũng vô hiệu hóa việc tự động khởi chạy lại ứng dụng và giữ nguyên bản phát hành đã chọn. Việc khởi động lại backend hoặc owner sẽ không khởi động lại ứng dụng; hãy sử dụng `stack start` một cách tường minh. Cả hai chế độ dừng đều dùng chung quyền hạn, quy trình rà soát, hàng rào thực thi và biên nhận theo từng node. Một node từ xa cũ không thể xác nhận việc giữ lại sẽ chặn quá trình chuẩn bị thay vì áp dụng phương án dự phòng mang tính phá hủy.
Xem [các thao tác dừng stack đã xác nhận](./projects.md#confirmed-stack-stops).

### Sau khi khởi động lại Docker cục bộ {#revalidate-local}

Nếu chính các container đó khỏe mạnh trở lại nhưng thế hệ được quan sát của chúng đã thay đổi, quản trị viên có thể rà soát bằng chứng trên backend đang chạy. Điều này yêu cầu một stack cục bộ đã đăng ký sở hữu hạ tầng của riêng nó, một phần cấp phát được giữ lại và một phê duyệt khởi động bảo toàn hiện có.

```bash
omnitron --json stack revalidate sample dev
```

So sánh dự án, stack, các ID container và những thay đổi trong bản xem trước.
Kiểm tra `data.launch` trước khi quyết định có xác nhận hay không.

| Điều gì đã thay đổi? | `data.launch` | Tác động của việc xác nhận |
| --- | --- | --- |
| Phê duyệt vẫn khớp | `unchanged` | Phê duyệt khởi chạy đã lưu vẫn còn hiệu lực. |
| Chỉ khác quan sát gốc (native) | `renew` | Omnitron gia hạn phê duyệt bằng quan sát đó. |
| Không thể tái tạo lần khởi chạy trước từ bằng chứng mới | `separate-review-required` | Hệ thống giám sát nhận được quan sát mới. Lần khởi chạy đã lưu giữ nguyên không đổi. |

Nếu quá trình khởi động cần một lượt rà soát riêng, hãy kiểm tra bằng lệnh
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Để xác nhận, hãy truyền chính xác `data.digest` vào lệnh
`omnitron stack revalidate sample dev --review <digest>`. Lệnh này sẽ kiểm tra lại các container. Container bị thay thế hoặc thay đổi về owner, cấu hình hay liên kết ingress sẽ chặn việc xác nhận. Không có bước nào trong số này khởi động ứng dụng, cấp phát container, chọn bản phát hành hay chạy migration.

### Khởi động lại với hạ tầng được bảo toàn {#restart-with-preserved-infrastructure}

Đối với một bản phát hành được giữ lại, hãy kiểm tra quá trình khởi động bảo toàn trước khi thực thi:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Sau khi dừng đã rà soát, hãy sử dụng digest trả về cho đúng lần khởi động đó:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Khởi động bảo toàn sẽ kiểm tra lại điều kiện tiếp nhận bản phát hành và bằng chứng hạ tầng gốc.
Nó bỏ qua việc cấp phát, thiết lập, migration, tải lên tệp tĩnh và cấp phát môi trường; bất kỳ sự không khớp nào cũng sẽ từ chối khởi động. Thay đổi ở runtime hoặc đường dẫn cài đặt có thể làm mất hiệu lực của digest trước đó, đòi hỏi một lượt rà soát mới.

`stack stop --keep-infrastructure` chọn chính sách bảo toàn một cách bền vững. Một lệnh khởi động thông thường hoặc tự động khởi động không thể âm thầm thay thế chính sách đó bằng đối soát (reconciliation). Tùy chọn tường minh `--infrastructure reconcile` là một thao tác cấp phát, thiết lập và migration được rà soát riêng biệt. Xem [quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership) để biết ranh giới trách nhiệm.

Trước lần khởi động đầu tiên hoặc sau khi thay đổi môi trường:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Báo cáo tương tự cũng xuất hiện dưới mục **Stacks → Diagnose** trong Console. Đầu ra JSON bao gồm `checkedAt`, `durationMs`, `status`, cấu trúc `checks` và phạm vi `deferred` được nêu rõ. Mã thoát `0` nghĩa là các kiểm tra điều kiện tiên quyết đã đạt, có thể kèm theo các thao tác tạo/tải xuống dự kiến; `1` nghĩa là phát hiện các yếu tố chặn; `2` nghĩa là bằng chứng chưa đầy đủ hoặc yêu cầu thất bại. Kiểm tra điều kiện tiên quyết thành công không chứng nhận cho quá trình migration cơ sở dữ liệu hay khởi động ứng dụng. Không có thao tác cấp phát hoặc migration nào được thực hiện.

Các kiểm tra Docker cục bộ bao gồm quyền sở hữu container đã khai báo, thay đổi đặc tả, trạng thái sức khỏe, tính khả dụng của image và named volume, bind mount và xung đột cổng trên máy chủ. Các kiểm tra máy chủ đích từ xa vẫn được đánh dấu là chưa đầy đủ một cách rõ ràng; `infra inspect` và `node check` cung cấp bằng chứng bổ sung. Cấu hình dự án là cấu hình đã được nạp của daemon; hãy nạp lại nó sau khi chỉnh sửa các tệp cấu hình dự án.

### Di chuyển một stack đang dừng sang một node đã rà soát {#move-a-stopped-stack}

| Lệnh | Điều mà lệnh xác lập |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Thu thập các khai báo triển khai khả chuyển trên máy build đủ chuẩn. |
| `omnitron stack review-host-bindings <project> <stack>` | Đọc cấu hình máy chủ công khai và các digest của unit cho bản phát hành và máy nhận. |
| `omnitron host-config attest <profile>` và `omnitron host-config receive <ticket>` | Chứng thực một cấu hình riêng tư đã cài đặt và cấp quyền cài đặt thụ động ngắn hạn trên máy nhận Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Cài đặt các cấu hình máy chủ đã rà soát bằng ticket của máy nhận. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Kiểm tra các subaddress mainnet Monero đã phát hành dựa trên ví bằng các dấu vân tay có muối (salted fingerprint) đọc từ đầu vào chuẩn. |
| `omnitron stack select-placement <project> <stack>` | Rà soát bản phát hành và máy nhận của một stack đang dừng. Truyền digest trả về vào `--review` sẽ ghi nhận vị trí đặt (placement) đó. |

Quyết định đặt vị trí xác định đích triển khai. Hãy xác minh trạng thái sức khỏe runtime và dữ liệu ứng dụng sau khi khởi chạy. [Vòng đời bản phát hành](./releases.md)

## Vòng đời ứng dụng {#app-lifecycle}

`omnitron watch` điều khiển việc theo dõi mã nguồn cho một ứng dụng. Dùng `omnitron watch status <app>` để kiểm tra thông tin đăng ký của nó, `omnitron watch suspend <app>` để tạm giữ trạng thái theo dõi trong khi tiến trình vẫn chạy, và `omnitron watch resume <app> <receipt>` để khôi phục đăng ký đó cho các thay đổi về sau.

Các lệnh này nhận tham số `[app]`. Nếu không chỉ định ứng dụng, chúng sẽ tác động lên **toàn bộ** ứng dụng đang được quản lý.

`start`, `stop` và `restart` sử dụng đầu ra dạng văn bản ở phiên bản 0.4.9. Chúng từ chối `--json` và `OMNITRON_OUTPUT=json` trước khi bắt đầu hành động. Hãy dùng `omnitron list --json` để quan sát có cấu trúc trạng thái ứng dụng sau khi thực thi.

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron start [app]` | Khởi chạy một ứng dụng theo tên thông qua daemon đang chạy. Lệnh khởi chạy trên toàn hệ thống cũng có thể khởi động một daemon đang dừng. |
| `omnitron stop [app] [-f]` | Dừng các ứng dụng đã chọn. Truyền `--force` để yêu cầu dừng cưỡng bức. |
| `omnitron restart [app]` | Dừng + khởi chạy lại |
| `omnitron reload [app]` | Tải lại từng tiến trình con của một ứng dụng được giám sát theo tên. Các ứng dụng kiểu classic sẽ khởi động lại. Lệnh hàng loạt hiện tại thực hiện khởi động lại toàn bộ. |

Dùng tên ứng dụng đầy đủ như `omnitron start project/test/api` hoặc `omnitron stop project/test/api` để giới hạn yêu cầu trong một nhóm tiến trình. Một ứng dụng đã tồn tại sẽ dùng định nghĩa khởi chạy đã đăng ký của nó, kể cả sau khi tải lại dự án. Nếu hai stack dùng chung một tên ngắn, người vận hành bắt buộc phải chọn tên đầy đủ. Khi thiếu handle đã đăng ký, lệnh start và restart chấp nhận khai báo từ dự án và stack tương ứng của nó. Nếu lệnh start theo tên không thể kết nối tới daemon, nó sẽ thoát kèm lỗi. Việc khởi động daemon bằng `omnitron up` cũng có thể khởi chạy các stack đã cấu hình của nó. Dùng `omnitron stop all` để tác động lên mọi ứng dụng đang được quản lý. Các thao tác này đòi hỏi daemon phải phản hồi. Lệnh start và stop báo lỗi kết nối bằng mã thoát khác 0. Ở phiên bản 0.4.9, restart có thể trả về mã thoát 0 sau khi báo daemon không khả dụng; hãy kiểm tra lại trạng thái ứng dụng thực tế thay vì chỉ dựa vào mã thoát đó. Nếu kết nối bị ngắt sau khi đã gửi yêu cầu, hãy kiểm tra bằng `omnitron list` trước khi thử lại. Dùng `omnitron down` để tắt daemon một cách tường minh.

Lệnh `stop` theo tên điều khiển nhóm tiến trình hiện tại; nó **không** lưu bền vững việc loại trừ ứng dụng trong một stack đang được bật. Một lần khởi chạy stack hoặc khôi phục khi khởi động sau đó có thể bật lại ứng dụng đó. Đừng coi biên nhận dừng thành công là cam kết rằng một cổng (port) hay danh tính workload vẫn sẵn sàng cho tiến trình thay thế. `stack stop` ghi nhận chủ đích bền vững cho **toàn bộ stack**; nó không thay thế cho việc loại trừ một ứng dụng trong khi các ứng dụng anh em vẫn hoạt động. [Hợp đồng owner theo phạm vi](./backend-handoff.md#owner-compatibility) cung cấp hàng rào bảo vệ ở tầng thấp hơn, nhưng giao diện vòng đời công khai theo từng ứng dụng hiện chưa cung cấp đảm bảo đó.

## Thông tin {#information}

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron list` (bí danh `ls`) | Một dòng cho mỗi ứng dụng, sau đó một dòng cho mỗi tiến trình trong topology |
| `omnitron status` | Tổng quan toàn daemon (ứng dụng, thời gian hoạt động, leader, hạ tầng) |
| `omnitron config [--json]` | In cấu hình hệ sinh thái đã được phân giải |
| `omnitron init [--force]` | Tạo bộ khởi tạo trong thư mục hiện tại. Việc ghi đè cấu hình đã có yêu cầu xác nhận hoặc truyền tường minh `--force`. |
| `omnitron init --existing --check` | Xem trước các khai báo framework và cấu hình cho một package hoặc workspace đã tồn tại. |
| `omnitron init --existing` | Ghi một cấu hình ứng dụng và stack trống để phục vụ đăng ký. |

Hủy lời nhắc ghi đè bằng Ctrl+C sẽ giữ nguyên cấu hình hiện có và thoát với mã trạng thái `130`. Việc thay thế không tương tác yêu cầu `--force`. Từ Omnitron 0.4.15, `--automation`, `--database` và `--service` chọn các năng lực độc lập cho một [bộ khởi tạo dự án](./projects.md#choose-a-project) mới. Đối với các workspace đã có sẵn, hãy làm theo [hướng dẫn đăng ký](./projects.md#bring-an-existing-project).

**Cách đọc các dòng con của `omnitron list`.** Mỗi dòng thụt lề là một mục trong topology tiến trình của ứng dụng, và hai trong số các cột của nó biểu thị thông tin mà một con số đơn lẻ không thể nói hết.

Một mục pool — tức mục khai báo `instances > 1` — chạy nhiều tiến trình và dòng hiển thị một trong các pid của chúng, vì vậy nó cũng in ra số lượng worker đang hoạt động: `transform (worker) ×2`. Khi số lượng này bị lệch so với khai báo trong topology, nó sẽ hiển thị dạng `×1/2` màu vàng; `doctor` cũng báo cáo sự sai lệch tương tự như một phát hiện.

`RST` hiển thị `-`, chứ không phải `0`, khi không có gì đếm số lần khởi động lại của dòng đó. Supervisor lưu số lần khởi động lại cho từng tiến trình con, và một pool không phải là một tiến trình con của supervisor, vì vậy với dòng pool câu trả lời chính xác là nó không được theo dõi. Hiển thị `0` sẽ khiến "chưa từng khởi động lại" và "không được đếm" trông giống hệt nhau.

`UPTIME` là thời gian hoạt động của tiến trình có pid được in trên dòng đó — không phải của toàn ứng dụng. Một tiến trình con mới khởi động lại một giờ trước bên dưới một ứng dụng đã chạy một tuần sẽ hiển thị một giờ.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Lệnh này sử dụng cùng các bộ thu thập giới hạn thời gian như mục **System** trong Console. Một node được chỉ định theo tên sẽ được truy vấn qua mạng lưới (mesh) đã xác thực. Đầu ra JSON bao gồm mục tiêu, thời gian thu thập, mức độ đầy đủ và toàn bộ ảnh chụp nhanh (snapshot). Kiểm tra `snapshot.unanswered` để xem lỗi của từng bộ thu thập. Mã thoát 1 cho biết kết quả đọc không khả dụng, đã cũ hoặc chưa đầy đủ, hoặc đồng hồ máy chủ chạy nhanh quá mức. JSON vẫn chứa mọi phép đo đã thu thập thành công.

Lệnh khởi chạy stack cũng trả về kết quả ở dạng JSON. `outcome: "confirmed"` đòi hỏi stack đang chạy, mọi ứng dụng được báo cáo đều trực tuyến và không thiếu hạ tầng hay node nào. Phản hồi một phần sẽ liệt kê các tài nguyên bị ảnh hưởng và đặt mã thoát 1. Hết thời gian chờ truyền tải sẽ để kết quả ở trạng thái chưa xác nhận. Hãy kiểm tra stack và lịch sử triển khai trước khi lặp lại yêu cầu.

## Giám sát {#monitoring}

Chế độ thường trú sử dụng các dịch vụ owner và backend guardian độc lập. Xem [thay thế backend](./backend-handoff.md#independent-os-supervision) để biết về bước chuẩn bị, khôi phục sau sự cố, phạm vi hệ thống và ranh giới lỗi của owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Theo dõi log theo thời gian thực. Bỏ trống `[app]` để đọc log của chính daemon.

| Tùy chọn | Tác dụng |
| -------- | -------- |
| `-f, --follow` | Truyền phát liên tục các bản ghi mới |
| `-n, --lines <N>` | Hiển thị N bản ghi cuối cùng (mặc định `50`) |
| `-l, --level <lvl>` | Mức độ nghiêm trọng tối thiểu cho `trace`, `debug`, `info`, `warn`, `error` hoặc `fatal`. Dùng `unknown` hoặc mức do ứng dụng tự định nghĩa để khớp chính xác. |
| `-g, --grep <pattern>` | Lọc theo biểu thức chính quy trên nội dung thông điệp |
| `--file` | Đọc từ các tệp log (tự động dự phòng khi daemon ngoại tuyến) |
| `--node <name-or-id>` | Đọc các bản ghi đã sao chép từ một node từ xa đã đăng ký; không bao giờ quay về đọc tệp cục bộ |

Dùng handle đầy đủ của ứng dụng để chẩn đoán môi trường production:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` phân giải tên node hoặc tiền tố ID duy nhất thông qua registry và sử dụng cùng hợp đồng `OmnitronLogs.streamLogs` như Console. `--node` và `--file` loại trừ lẫn nhau. Bỏ qua `--node` để truy vấn máy cục bộ. Đầu ra JSON ghi nhận nguồn và node; kết quả rỗng không chứng minh rằng không có yêu cầu nào đã xảy ra.

### `omnitron monit` {#omnitron-monit}

Bảng điều khiển TUI trực tiếp — ứng dụng terminal hiển thị CPU / RSS / số lần khởi động lại của từng tiến trình theo thời gian thực. Thoát bằng phím `q`.

### `omnitron health [app]` {#omnitron-health-app}

Báo cáo tình trạng tổng hợp từ các chỉ báo `titan-health`.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Ảnh chụp nhanh các bộ đếm CPU / bộ nhớ / độ trễ / RPC hiện tại.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Kiểm tra tình trạng sức khỏe do ứng dụng báo cáo, trạng thái sẵn sàng đã khai báo và tính khả dụng HTTP/TCP. Một tiến trình đang sống hoặc mã HTTP 200 không thể ghi đè lên một kiểm tra ứng dụng bị thất bại. Khi không truyền tên ứng dụng, lệnh sẽ kiểm tra mọi ứng dụng cục bộ và hạ tầng stack đã khai báo.

Dùng `omnitron --json health-check [app]` để nhận cùng báo cáo dưới dạng có cấu trúc. Cả hai chế độ cho người đọc và JSON đều thoát với mã trạng thái 1 khi có bất kỳ kiểm tra nào bị suy giảm hoặc không khỏe mạnh; đầu ra JSON giữ nguyên từng kiểm tra riêng lẻ và lý do của chúng.

### `omnitron discover` {#omnitron-discover}

Quét Docker + SSH trên các máy chủ đã biết để tìm các tiến trình do Omnitron quản lý nhưng chưa có trong registry. Hữu ích khi di chuyển một hệ thống máy chủ hiện có vào quản lý.

## Mở rộng quy mô {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Thay đổi kích thước của một process pool đã khai báo trong một ứng dụng bootstrap đang chạy. Tên tiến trình là bắt buộc; các ứng dụng kiểu classic và tiến trình singleton không thể thay đổi kích thước. Số lượng phải là một số nguyên an toàn dương. Một pool cố định chấp nhận giá trị từ 1 đến `maxInstances` đã cấu hình (hoặc kích thước đã khai báo nếu không cấu hình mức tối đa). Một pool tự động giữ nguyên kích thước khởi tạo đã khai báo làm mức tối thiểu và dùng mức tối đa đã cấu hình, hoặc gấp bốn lần kích thước khởi tạo nếu không chỉ định.

Thao tác này chỉ thay đổi số lượng thành viên trong thời gian chạy cho đến khi khởi động lại. Nó không ghi lại cấu hình ứng dụng; khi khởi động lại, kích thước đã khai báo sẽ được khôi phục và cơ chế tự động mở rộng vẫn tiếp tục hoạt động. Kết quả trả về số lượng quan sát được của pool đã chọn. Đối với các agent, `omnitron --json scale <app> <count> --process <name>` trả về yêu cầu, kết quả quan sát và `lifetime: "until-restart"`. Nếu yêu cầu đã gửi bị hết thời gian chờ hoặc không rõ kết quả, hãy kiểm tra pool đó trước khi thử lại.

Owner phải công bố năng lực `processPoolResize@1`. Owner phiên bản cũ hơn sẽ từ chối yêu cầu mà không làm thay đổi ứng dụng. Chỉ cập nhật backend sẽ không bổ sung năng lực này cho một owner đang chạy.

## Chẩn đoán {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Quét một lượt toàn bộ bản cài đặt, báo cáo các sự cố kèm bằng chứng nhận diện chúng và lệnh khắc phục tương ứng.

Lệnh này đọc trực tiếp cơ sở dữ liệu thay vì thông qua daemon, vì một daemon bị mất schema vẫn trả lời các RPC bình thường.

**Những gì lệnh kiểm tra.** Mỗi `id` của phát hiện đều bắt đầu bằng khu vực xuất phát của nó, vì vậy bảng này chính là danh sách mà đầu ra sử dụng:

| Khu vực | Nội dung kiểm tra |
| ---- | ---------------- |
| `daemon` | Có phản hồi hay không, tốc độ phản hồi ra sao, gần đây có khởi động lại hay không, và có đang tổng hợp metrics hay không |
| `app` | Các ứng dụng được quản lý cùng tiến trình con của chúng, và đối chiếu các cổng mà chúng khai báo với các cổng mà chúng thực sự phản hồi |
| `disk` | Dung lượng trống trên hệ thống tệp của instance và tình trạng Linux RAID hoặc NVMe. [Kiểm tra cảnh báo lưu trữ](./diagnostics.md#host-storage-health). |
| `infra` | Các container hạ tầng, tình trạng hoạt động, các cổng đã publish, và các container bị tách khỏi stack |
| `db` | Khả năng kết nối, các bảng mà daemon cần, các migration đang chờ xử lý, và bảng bị phình to bất thường chứ không chỉ đơn thuần là lớn |
| `build` | Mã nguồn mới hơn bản build đầu ra, mã nguồn chưa từng được build, và daemon cũ hơn bản build mà nó đang chạy |
| `webapp` | Console có đang được phục vụ hay không và proxy của nó có kết nối tới được daemon hay không |
| `logs` | Một thông điệp chiếm phần lớn lỗi trong ngày; sự lặp lại chiếm ưu thế khi không có một thông điệp đơn lẻ nào nổi bật; các dòng log bị lưu hai lần; một tác vụ bị thử lại không giới hạn |
| `alerts` | Các quy tắc cảnh báo đang bật nhưng biểu thức của chúng không bao giờ có thể kích hoạt |
| `metrics` | Có bất kỳ chỉ số CPU hoặc bộ nhớ nào đang được gửi về hay không |
| `project` | Cấu hình của từng dự án đã đăng ký, đọc trực tiếp từ tệp thay vì từ daemon |
| `auth` | Những phương thức RPC nào trả lời mà không cần thông tin xác thực, và daemon có thể truy cập được từ bên ngoài host này hay không |
| `doctor` | Một kiểm tra tự gặp lỗi trong quá trình chạy, để không có khoảng trống nào bị bỏ qua một cách âm thầm |

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `--json` | Đầu ra dạng máy đọc được (xem bên dưới) |

Mã thoát là `1` khi có bất kỳ phát hiện nào mang mức độ nghiêm trọng `error`, nhờ đó lệnh hoạt động tốt như một cổng kiểm soát CI.

**Ý nghĩa của "không tìm thấy sự cố nào".** Một kiểm tra không thể chạy sẽ được báo cáo tách biệt với một kiểm tra đã chạy nhưng không phát hiện gì:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Một cơ sở dữ liệu không thể kết nối kéo theo năm kiểm tra không thể chạy, và một daemon không phản hồi kéo theo bảy kiểm tra. Nếu không có phần đó, một khoảng trống âm thầm và một kết quả sạch sẽ được in ra giống hệt nhau, dẫn người vận hành đi theo hai hướng hoàn toàn trái ngược.

Với `--json`, sự phân biệt tương tự được thể hiện bằng hai trường:

```json
{
  "ok": false,
  "complete": false,
  "worst": "error",
  "findings": [ { "id": "db.unreachable", "severity": "error", "title": "…",
                  "evidence": ["…"], "remedy": "…" } ],
  "skipped":  [ { "id": "logs.*", "reason": "not checked: … — the database stopped answering" } ]
}
```

`ok` có nghĩa là "không phát hiện vấn đề nào"; `complete` có nghĩa là "mọi thứ đều đã được kiểm tra". Một cổng kiểm soát chỉ đọc `ok` không thể phân biệt được một bản cài đặt khỏe mạnh với một bản cài đặt chưa được kiểm tra.

Các phát hiện mang `id` ổn định — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable`, v.v. Một mục `skipped` ghi rõ id mà kiểm tra đó đáng lẽ sẽ báo cáo, hoặc `prefix.*` nếu một kiểm tra báo cáo nhiều id.

`project.config-unloadable` là mục rất đáng biết trước khi bạn gặp phải: daemon sẽ từ chối khởi động với một cấu hình không thể nạp được thay vì khởi động mà không có ứng dụng nào, vì vậy phát hiện này chính là điều mà một lệnh `omnitron up` thất bại trong thư mục dự án đó sẽ báo cho bạn biết. Kiểm tra này đọc trực tiếp các tệp thay vì hỏi daemon, vì một daemon đang giữ cấu hình đã nạp từ nhiều giờ trước không thể cho bạn biết tệp đó đã bị chỉnh sửa kể từ lúc đó hay chưa.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Chẩn đoán chuyên sâu cho một ứng dụng — các service đang mở, phân tích chi tiết bộ nhớ, các yêu cầu đang chờ xử lý.

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `--graph` | Hiển thị đồ thị phụ thuộc DI trực tiếp thay vì bộ nhớ/services |
| `--format <mermaid|dot|json>` | Định dạng đồ thị (mặc định `mermaid`) |
| `--focus <token>` | Giới hạn đồ thị vào một token + bao đóng của nó |
| `--direction <ancestors|descendants|both>` | Hướng bao đóng (mặc định `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Gọi một phương thức RPC trên ứng dụng được quản lý:

```bash
omnitron exec api users findById u_42
```

Các đối số được phân tích dưới dạng JSON nếu trông giống JSON, nếu không sẽ được xem là chuỗi.

### `omnitron env <app>` {#omnitron-env-app}

Hiển thị các biến môi trường đã phân giải cho một ứng dụng (sau khi gộp các ghi đè ở cấp dự án / stack / từng ứng dụng).

## Các daemon từ xa {#remote-daemons}

Sử dụng cùng [các kiểm tra vai trò và tiến trình](#check-a-running-node) cho cả node cục bộ và node từ xa.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Đăng ký một remote (cổng mặc định `9700`) |
| `omnitron remote remove <alias>` | Hủy đăng ký |
| `omnitron remote list` | Liệt kê các remote đã đăng ký |
| `omnitron remote status <alias>` | Kiểm tra các vai trò đang chạy, quan sát của owner và các tiến trình ứng dụng |

## Vận hành fleet {#fleet-operations}

Tổng hợp trên toàn bộ các remote (và daemon cục bộ).

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron fleet status` | Trạng thái trên toàn bộ fleet |
| `omnitron fleet health` | Tình trạng hoạt động trên toàn bộ fleet |
| `omnitron fleet metrics` | Các metrics tổng hợp trên toàn bộ fleet |

Đối với một hệ thống Linux đã đăng ký, hãy làm theo [phân phối và chuyển tiếp](./cluster.md#linux-system-delivery).
Đối với tài nguyên ứng dụng, xem [chuẩn bị và phát hành qua gateway](./releases.md#prepare-gateway).

## Cluster (bầu chọn leader) {#cluster-leader-election}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron cluster status` | Quyền hạn đã xác nhận, lý do, độ mới của lease, epoch và các thao tác được bảo vệ theo bên nhận. Hỗ trợ `--json` |
| `omnitron cluster step-down` | Giải phóng lease hiện tại với tư cách quản trị viên |

Các thao tác cluster yêu cầu `cluster.enabled: true` trong cấu hình daemon.

## Secrets (mã hóa khi lưu trữ) {#secrets-encrypted-at-rest}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron secret set <key>` | Lưu một secret bằng nhập liệu ẩn trên terminal hoặc qua stdin |
| `omnitron secret set <key> --stdin` | Chỉ định rõ đầu vào qua stdin cho tự động hóa |
| `omnitron secret get <key>` | Đọc một secret đã giải mã |
| `omnitron secret list` | Liệt kê tất cả các khóa (ẩn giá trị) |
| `omnitron secret delete <key>` | Xóa một secret |

Daemon lưu một phong bì mã hóa trong kho lưu trữ trạng thái SQLite của nó; tệp `~/.omnitron/secrets.enc` trước đây là nguồn di chuyển dữ liệu cũ. Một daemon đang chạy nắm quyền ghi vào vault. Một thao tác ghi RPC bị từ chối không bao giờ quay về sửa trực tiếp các tệp của nó.

Bỏ trống giá trị để nhập không hiển thị ký tự trên terminal, hoặc truyền từ một nguồn an toàn qua stdin. Đầu vào giới hạn tối đa 64 KiB; một ký tự LF hoặc CRLF ở cuối sẽ bị loại bỏ. Đầu vào rỗng và xung đột giữa nguồn đối số vị trí với `--stdin` đều bị từ chối. Các giá trị truyền theo vị trí vẫn được hỗ trợ tương thích, nhưng sẽ phát cảnh báo vì lịch sử shell và đối số tiến trình có thể làm lộ chúng. `secret get` chủ đích in ra giá trị; chỉ dùng lệnh này khi bạn thực sự muốn hiển thị đầu ra đó.

Hãy lưu các tham chiếu trong cấu hình dự án, ví dụ `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Các tham chiếu giúp giới hạn ứng dụng nào được phép nhận giá trị. Không đặt thông tin xác thực trong tệp mã nguồn, frontend bundle hoặc đối số dòng lệnh. Mã hóa khi lưu trữ không thay thế được nhu cầu bảo vệ cụm mật khẩu của vault, các bản sao lưu trạng thái và tài khoản trên host.

Triển khai từ xa gửi cấu hình đã phân giải và môi trường migration thông qua kênh stdin SSH của Xec, thay vì nhúng thông tin xác thực vào đối số dòng lệnh. Lease triển khai hiện có vẫn bảo vệ và ngăn xung đột cho các thao tác đó. Cấu hình node được ghi ra các tệp riêng tư (0600) để các ứng dụng có thể khởi động lại độc lập với controller; quản trị viên của host đó có thể đọc các tệp này. Đầu ra của migration sử dụng bộ che thông tin nhạy cảm chẩn đoán dùng chung, nhưng các ứng dụng vẫn phải tránh tự in ra giá trị secret. Các migration bị lỗi hoặc bị gián đoạn không được tự động thử lại: hãy kiểm tra sổ nhật ký (ledger) của chúng trước khi quyết định có chạy lại hay không.

## Triển khai {#deployment}

### Triển khai và hoàn tác stack {#stack-deployment-and-rollback}

Triển khai một release đã build bằng lệnh `omnitron stack start <project> <stack> --release <id>`. Việc quay lại một release trước đó cũng sử dụng quy trình tương tự với ID cũ đã được rà soát. Các bước xét duyệt tiếp nhận, kiểm tra chuyển giao áp dụng và kiểm tra mức độ sẵn sàng vẫn được thực thi. Đối với stack cục bộ, xem [Ghim một stack cục bộ](./releases.md#pin-a-local-stack) để biết cách chuẩn bị, chuyển đổi có kiểm soát và hoàn tác.

`omnitron deploy app` và `omnitron rollback` là các lệnh từ chối được giữ lại: chúng thoát với mã khác 0 mà không thay đổi ứng dụng nào. Luồng theo từng ứng dụng trước đây của chúng chỉ có thể khởi động lại mã nguồn hiện tại chứ không thể cài đặt một phiên bản được yêu cầu hay khôi phục một artifact cũ hơn. Các mutation RPC tương ứng cũng từ chối trước khi có bất kỳ thay đổi nào về cơ sở dữ liệu hay tiến trình. Việc chấp nhận một nhãn chiến lược trong bản ghi lịch sử không ngụ ý triển khai theo kiểu rolling, blue-green hay canary.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Build một artifact ứng dụng mà không phân phối hay khởi chạy nó. Để build một release kèm theo các commit mã nguồn, manifest và các cổng kiểm soát, hãy dùng `omnitron release build`.

## Tor {#tor}

### `omnitron tor` {#omnitron-tor}

Hiển thị các địa chỉ onion của dịch vụ ẩn Tor cho stack đang chạy. Đây là lệnh cấp cao nhất; không có cờ tùy chọn.

## Hạ tầng {#infrastructure}

Quản lý các container hạ tầng (Postgres / Redis / MinIO / tùy chỉnh) được cấp phát theo `omnitronConfig.infrastructure` của từng ứng dụng.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron infra up` | Cấp phát và khởi chạy toàn bộ các dịch vụ hạ tầng |
| `omnitron infra down` | Gỡ bỏ các container thuộc cấu hình standalone hiện tại và giữ nguyên các volume của chúng. Tùy chọn `--volumes` cũ bị từ chối. |
| `omnitron infra status [--stack <project>/<stack>]` (bí danh `infra ps`) | Kiểm tra host này, hoặc phân giải một stack đã đăng ký và hiển thị các container cục bộ hoặc các quan sát từ xa theo từng node của nó. [Đọc bảng kiểm kê](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Xem log cho một hoặc tất cả các dịch vụ hạ tầng |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Mở shell PostgreSQL của stack cục bộ hoặc chạy một câu SQL duy nhất. Lệnh trả về mã thoát của client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Mở shell Redis của stack cục bộ hoặc thực thi một lệnh Redis trong cơ sở dữ liệu đã chọn. |
| `omnitron infra migrate [app] [--dry-run]` | Trong một hệ sinh thái standalone, phân giải các ứng dụng đã chọn tới các script migration của gói và chạy từng gói một lần theo thứ tự phụ thuộc. Xem trước các gói bằng `--dry-run`. Một script thất bại sẽ dừng chuỗi thực thi và chỉ rõ ứng dụng gây lỗi. |
| `omnitron infra reset --yes` | Tạo lại các container đang sở hữu bằng cách sử dụng lại các volume hiện có của chúng. |

Các thay đổi hạ tầng trực tiếp yêu cầu một bản cài đặt standalone. Đối với các dự án khai báo các stack có tên, hãy sử dụng vòng đời dự án và stack để cấp phát hoặc gỡ bỏ container. Một node đã ghi danh yêu cầu được xét duyệt tiếp nhận thông qua giao thức vòng đời cluster. Các thao tác container trực tiếp sẽ xác minh quyền sở hữu và sử dụng Docker ID quan sát được trước khi gỡ bỏ.

## Pipelines (tự động hóa Xec) {#pipelines-xec-automation}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron pipeline check <file>` | Kiểm tra hợp lệ một định nghĩa JSON và đồ thị phụ thuộc của nó ở chế độ ngoại tuyến. |
| `omnitron pipeline list` | Liệt kê tất cả các pipeline |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Tạo mới một định nghĩa JSON, hoặc thay thế phiên bản đã rà soát của nó mà không ghi đè lên các chỉnh sửa đồng thời |
| `omnitron pipeline run <id> [--params-file <file>]` | Đọc phiên bản hiện tại và gửi nó đi thực thi |
| `omnitron pipeline status <runId> [--json] [--output]` | Kiểm tra các bước, các lần thử, trạng thái và tùy chọn xem đầu ra được lưu giữ |
| `omnitron pipeline cancel <runId>` | Yêu cầu hủy bỏ và chờ lượt thực thi thuộc sở hữu kết thúc |

Tất cả các phương thức RPC của pipeline đều yêu cầu quyền `admin`. Các tham số là dữ liệu, không phải phép thay thế mã nguồn. Các lượt chạy thất bại, bị hủy và bị gián đoạn sẽ tạo ra mã thoát khác 0 cho lệnh status. Xem [Tự động hóa Xec](./automation.md) để biết định nghĩa, giới hạn và hành vi khôi phục.

## Sao lưu {#backups}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron backup create [database]` | Sao lưu một cơ sở dữ liệu, hoặc mọi cơ sở dữ liệu stack được cấp phát cục bộ nếu không truyền tham số |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Thu thập nội dung object hiện tại của một bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Thu thập danh tính onion của một stack |
| `omnitron backup full` | Duyệt qua các cơ sở dữ liệu stack, các MinIO bucket được khai báo, khóa Tor và trạng thái daemon trên host này |
| `omnitron backup list` | Liệt kê các bản sao lưu kèm ID, stack, đích và bucket của chúng |
| `omnitron backup restore <id>` | Khôi phục về nguồn gốc đã được ghi nhận |
| `omnitron backup schedule <target> <cron>` | Lập lịch cho một cơ sở dữ liệu, `all` cơ sở dữ liệu, hoặc một lượt chạy `full` |
| `omnitron backup schedules` | Hiển thị các lịch đã cấu hình, kết quả gần nhất và lần chạy tiếp theo |
| `omnitron backup unschedule <target>` | Xóa một lịch |

Để bỏ qua một cơ sở dữ liệu cục bộ khỏi lượt chạy định kỳ `all` hoặc `full`, hãy cấu hình
[loại trừ cơ sở dữ liệu theo lịch](./configuration.md#scheduled-database-exclusions)
trên daemon sở hữu lịch đó. `omnitron backup schedules` xác định các cơ sở dữ liệu
chỉ khả dụng cho sao lưu thủ công. Đầu ra JSON của lệnh này bao gồm `scheduledDatabaseExclusions`
đã nạp và `excludedDatabases` của từng lượt chạy. Lệnh thủ công
`omnitron backup create catalog/dev/cache` vẫn thu thập cơ sở dữ liệu đã chọn.

Hãy chỉ định rõ project và stack khi sao lưu tài nguyên. Hạ tầng được giữ lại
trong lúc các tiến trình ghi của ứng dụng bị dừng vẫn có thể định địa chỉ được. Daemon xác minh
quyền sở hữu container và sử dụng ID bất biến của nó. Chỉ mục lưu trữ ghi lại
project, stack và bucket; thao tác khôi phục sẽ từ chối nguồn gốc không khả dụng thay vì
chọn một stack khác. Các bản lưu trữ cũ không có metadata nguồn gốc yêu cầu đúng
một đích cục bộ hợp lệ. Các bản lưu trữ object cũ tham chiếu tới bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Việc tạo bản sao lưu và khôi phục yêu cầu quyền quản trị viên. CLI và Console client dùng chung
hợp đồng Netron `OmnitronBackups`; `createArtifactBackup` chấp nhận
`{ project, stack, kind: 'storage-objects', bucket }` hoặc
`{ project, stack, kind: 'tor-keys' }`.

Một lượt chạy `full` báo cáo độc lập từng đích, bao gồm danh sách bucket chưa được khai báo
và các lỗi. Nó bao phủ các tài nguyên đã được cấp phát trên daemon tiếp nhận;
nó không tự động liên hệ với các daemon từ xa. Danh sách MinIO bucket được lấy
từ mục `buckets` đã khai báo của stack. Thao tác thu thập artifact tường minh có thể chỉ định một
bucket khác trên cùng dịch vụ đã cấp phát đó.

Nội dung object được truyền luồng qua pipeline sao lưu dùng chung với mức độ đồng thời có giới hạn.
Mỗi thao tác sở hữu một thư mục thông tin xác thực riêng; thông tin xác thực không xuất hiện trong
tham số lệnh trên host. Một snapshot chỉ được công bố sau khi quá trình truyền tải và xác thực
bản lưu trữ hoàn tất. Các thay đổi về danh sách object trong lúc sao chép, tên object không được hỗ trợ và tên
bị xung đột trên hệ thống tệp khả chuyển sẽ gây ra lỗi tường minh.

Các bản lưu trữ object này bảo toàn dữ liệu byte hiện tại, không lưu lịch sử phiên bản S3, chính sách,
metadata của object hay thẻ (tag). Một lượt chạy full không phải là snapshot nguyên tử xuyên suốt các dịch vụ.
Hãy tạm dừng các tiến trình ghi khi cần tính nhất quán ở mức ứng dụng. Thao tác khôi phục sẽ ghi đè các
key đã lưu trữ, giữ nguyên các key khác và yêu cầu một bucket đã tồn tại. Nếu quá trình khôi phục
bị gián đoạn, hãy đối soát đích đến trước khi cho các tiến trình ghi hoạt động trở lại.

Các bản dump cơ sở dữ liệu sử dụng một tệp staging riêng và một thời hạn duy nhất cho tiến trình cục bộ,
quá trình nén, ghi tệp và công bố. Hạn mức truyền tải cơ sở dữ liệu mặc định là
30 phút cho mỗi lần dump hoặc khôi phục. Cấu hình hạn mức này trên từng daemon, như được mô tả trong
[chính sách sao lưu cơ sở dữ liệu](./configuration.md#database-backup-policy). Tệp đích
được tạo ở chế độ độc quyền; tệp đã tồn tại sẽ không bao giờ bị ghi đè. Nội dung tệp và
thư mục chứa nó được đồng bộ xuống đĩa trước khi xác nhận công bố thành công. Nếu không thể xác nhận
việc công bố hoặc đánh chỉ mục, tệp đích hoàn chỉnh vẫn được giữ lại và thông báo lỗi sẽ
nêu rõ tên tệp cùng tình trạng chưa xác nhận. Hãy kiểm tra đường dẫn đó và chỉ mục sao lưu trước khi
lặp lại thao tác.

Các bản ghi `.meta.json` cũ chỉ bị xóa sau khi chỉ mục SQLite xác nhận bền vững
cùng một danh tính và metadata. Lỗi cơ sở dữ liệu, bản ghi xung đột hoặc
việc xóa tệp thất bại sẽ giữ lại tệp nguồn để thử lại sau. Điều này bảo vệ chỉ mục;
nó không xác minh rằng một bản lưu trữ có thể khôi phục được dữ liệu của ứng dụng hay không.

Các yêu cầu thất bại, thu thập không đầy đủ và lượt thu thập trống sẽ trả về mã thoát CLI
khác 0. Các thao tác khôi phục và thay đổi lịch yêu cầu phản hồi xác nhận thành công rõ ràng.
Các lệnh đọc phân biệt giữa việc thiếu dữ liệu chẩn đoán với một chỉ mục trống, đồng thời vẫn
hiển thị các stack chưa được bảo phủ khi không có bản sao lưu hay lịch nào tồn tại. Một lượt chạy theo lịch
thất bại trước đó vẫn hiển thị dưới dạng cảnh báo trong một truy vấn trạng thái thành công.

`omnitron backup schedules` báo cáo hạn mức truyền tải cơ sở dữ liệu đang áp dụng bên cạnh
các lịch và kết quả gần nhất của chúng; `--json` trả về cùng dữ liệu chẩn đoán đó.
Hạn mức hết hạn được coi là một thao tác thất bại, không bao giờ là một bản sao lưu một phần thành công.
Thao tác khôi phục PostgreSQL bỏ qua các tệp khởi động `psql` cá nhân và dừng lại ngay ở lỗi SQL
đầu tiên. Cả lỗi SQL lẫn quá thời hạn đều không hoàn tác (rollback) các câu lệnh đã áp dụng vào
đích: quá trình khôi phục không phải là một giao dịch duy nhất. Hãy giữ các tiến trình ghi ở trạng thái dừng và
kiểm tra đích đến trước khi quyết định khôi phục lại hay phục hồi bằng cách khác.

Việc một Docker client cục bộ thoát không chứng minh rằng lệnh bên trong container của nó đã
dừng lại. Pipeline sẽ báo cáo trạng thái dọn dẹp chưa được giải quyết thay vì khẳng định đã kết thúc.
Hạn mức cơ sở dữ liệu áp dụng cho từng lần dump hoặc khôi phục PostgreSQL trên daemon này;
việc truyền tải S3 và lưu trữ Tor có các giới hạn riêng. Cơ chế ghi đè theo từng cơ sở dữ liệu và
xác minh kết thúc lệnh exec bên trong container hiện chưa được triển khai.

### Kiểm tra và đối soát một thao tác {#backup-operation-recovery}

**Có sẵn từ Omnitron 0.4.13.** Các lệnh này mở ra hợp đồng thao tác
`OmnitronBackups` hiện có. Chúng sử dụng cùng biên nhận với controller;
không có sổ đăng ký tác vụ CLI riêng biệt.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` liệt kê các lượt sao lưu và khôi phục chưa hoàn tất. Với một UUID đầy đủ, lệnh
đọc lượt thử đó, bao gồm cả lịch sử kết thúc của nó. Việc kiểm tra chỉ có quyền đọc.
Thao tác hủy và đối soát yêu cầu quyền quản trị viên và đúng phiên bản (revision)
đã được kiểm tra. Một revision cũ sẽ thất bại mà không tự lấy phiên bản mới hơn để
lặp lại hành động.

`reconcile` quan sát cùng một tiến trình thực thi đó; nó không bao giờ lặp lại thao tác dump hay khôi phục.
`cancel` yêu cầu thành phần sở hữu dừng lượt thử đó và chờ xác nhận trong thời gian giới hạn.
Một lần đối soát thành công có thể trả về một bản sao lưu **failed**: điều đó có nghĩa là quá trình thực thi
đã được xác nhận dừng hẳn, chứ không phải một bản lưu trữ đã được tạo. Kết quả chưa hoàn tất hoặc không rõ
trả về mã thoát khác 0 và `BACKUP_OUTCOME_UNCONFIRMED`, kèm theo toàn bộ
biên nhận trong lỗi JSON. Một lượt thử chưa được xem xét vẫn giữ nguyên quyền khóa tài nguyên của nó. Không lệnh nào nâng cấp
một bản lưu trữ chưa hoàn chỉnh hoặc tự tạo ra một container ID khi việc tạo container chưa được xác nhận.

Trong một backend được build với `982499fb`, một lượt truyền tải cơ sở dữ liệu quá hạn sẽ mang
mã `BACKUP_DEADLINE_EXCEEDED`. Hãy đọc trường `state` của nó trước khi hành động. Biên nhận `failed`
xác nhận rằng quá trình thực thi đã kết thúc. Biên nhận `unknown` có nghĩa là thời hạn
đã trôi qua và tiến trình thực thi vẫn cần được đối soát. UUID của thao tác liên kết
biên nhận với chẩn đoán của daemon kèm pha truyền tải và số byte của bản lưu trữ.
Trên các bản build cũ hơn, hãy tra cứu lượt chạy theo lịch tương ứng hoặc lỗi daemon
khi biên nhận chỉ báo cáo `BACKUP_FAILED`.

### Xem xét một bản sao lưu không rõ trạng thái {#backup-unknown-review}

**Có sẵn từ Omnitron 0.4.13.** Khi việc đối soát trên executor không thể xác định được
kết quả của một bản sao lưu cơ sở dữ liệu, quản trị viên có thể dùng `omnitron backup acknowledge`
để cho phép tạo bản sao lưu mới mà không khẳng định bản cũ đã thành công, thất bại hay đã dừng:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Lệnh này ghi lại tác nhân đã xác thực, lý do, dấu thời gian và revision đã xem xét
vào biên nhận gốc. Trạng thái của nó vẫn là `unknown`; không có
bằng chứng hoàn tất hay bản lưu trữ được chứng nhận nào. Các bản lưu trữ hiện có và các tệp staging chưa xử lý
vẫn được giữ nguyên vẹn. ID thao tác cũ không thể chạy lại. Một ID sao lưu **mới** có thể
chiếm quyền thao tác trên cơ sở dữ liệu, trong khi việc khôi phục và các tác động khác lên tài nguyên đó vẫn bị chặn
cho đến khi quá trình đối soát gốc xác nhận tiến trình thực thi cũ đã dừng hoặc không còn tồn tại.
Controller sẽ từ chối xem xét khi nó vẫn đang sở hữu lượt thử đó hoặc đang chuẩn bị
chuyển giao runtime. `backup operations` vẫn tiếp tục hiển thị các lượt thử không rõ trạng thái đã được xem xét.

Mã thoát bằng 0 chỉ xác nhận rằng quyết định xem xét đã được ghi nhận. Sau một phản hồi bị gián đoạn,
hãy kiểm tra biên nhận gốc thay vì lặp lại quyết định với một
revision mới hơn. Thao tác hủy và đối soát vẫn giữ các bước kiểm tra kết quả riêng của chúng.

Đối với một controller có từ trước RPC này, `--offline` sử dụng cùng nhật ký thao tác đó.
Nó yêu cầu mọi dịch vụ được quản lý phải được dừng thông qua vòng đời bình thường,
thành phần sở hữu được ghi nhận phải tắt sạch sẽ cùng bằng chứng tiến trình gốc, và runtime được chọn
phải hỗ trợ tính năng xem xét sao lưu. Bản thân lệnh này **không** tự dừng các dịch vụ. Hãy chuẩn bị
khung thời gian bảo trì và phương án hoàn tác trước khi đi theo nhánh này; lệnh trực tuyến thông thường
không yêu cầu tắt hệ thống trên một controller có hỗ trợ.

Một khi quyết định xem xét đã được ghi nhận, việc chọn runtime, thay thế backend và phục hồi
sẽ từ chối mọi controller không thể bảo toàn lịch sử và giới hạn khôi phục của nó.
Việc hoàn tác (rollback) phải giữ lại một backend tương thích, ngay cả khi các bản phát hành ứng dụng hoặc
thành phần sở hữu thực thi quay về phiên bản trước đó. Đây là một quyết định cấp phép đầu vào,
không phải là sửa chữa biên nhận thực thi bị thiếu.

Các lịch trình được lưu bền vững qua các lần khởi động lại daemon; chúng không chạy trong lúc daemon đang tắt.
Các tác vụ thu thập, khôi phục đang hoạt động và việc dọn giữ bản sao lưu theo lịch sẽ chặn việc chuyển giao backend. Quá trình chuẩn bị
tạm dừng tiếp nhận lịch chạy mới, và một lần chuyển giao bị hủy bỏ sẽ kích hoạt lại các lịch đã lưu.

Omnitron 0.4.9 cũng rào chắn (fence) các thao tác `OmnitronBackups.deleteBackup`
tường minh. Việc xóa bản lưu trữ diễn ra bất đồng bộ, nên việc xóa tệp dung lượng lớn không làm dừng
RPC hay heartbeat. Thao tác khôi phục và xóa trên cùng một bản lưu trữ được tuần tự hóa; các bản lưu trữ độc lập
vẫn giữ độc lập với nhau. Một lệnh xóa chỉ được xác nhận hoàn tất sau khi các tệp và
mục chỉ mục của nó đã bị xóa bỏ. Khi gặp lỗi, hãy kiểm tra ID được báo cáo trước khi thử lại:
các tệp có thể đã không còn trong khi chỉ mục vẫn lưu trạng thái dọn dẹp chưa hoàn tất.
Thao tác liệt kê không bao giờ tự động hoàn tất việc xóa đó một cách ngầm định.

## Kubernetes {#kubernetes}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Liệt kê các pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Thay đổi số lượng replica của một deployment |

## Node (máy hạ tầng) {#nodes-infrastructure-machines}

Đăng ký các máy vật lý / máy ảo cho các thao tác đội máy (fleet) và
triển khai từ xa. Khác với `remote daemons` — node là các đích SSH
có thể đang chạy hoặc không chạy daemon.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron node list` (bí danh `ls`) | Danh sách các node đã đăng ký và trạng thái kết nối được ghi nhận gần nhất. `--json` trả về đầy đủ ID trong `data.nodes`. |
| `omnitron node add ...` | Đăng ký một node (xem các cờ bên dưới) |
| `omnitron node update <id> ...` | Cập nhật một node |
| `omnitron node remove <id>` (bí danh `rm`) | Xóa một node |
| `omnitron node check [id]` | Kiểm tra kết nối (tất cả node nếu bỏ trống) |
| `omnitron node ssh-keys` | Liệt kê các khóa SSH hiện có từ `~/.ssh/` |
| `omnitron node reconcile <node>` | Kiểm tra các chỉ số lịch sử chưa được xác minh; chỉ dành cho quản trị viên |
| `omnitron node alert-drill <node> [--reconnect]` | Đưa vào hàng đợi và xác minh một [sự cố kiểm thử được đánh dấu](./observability.md#alert-drill) từ một worker đã đăng ký. Yêu cầu quyền quản trị viên. |

Sử dụng `omnitron --json node list` cho tự động hóa đội máy. Mỗi node bao gồm đầy đủ ID, các endpoint, runtime, các thẻ (tag) và trạng thái gần nhất. Trạng thái null có nghĩa là controller chưa có quan sát nào. Lệnh tương tự cũng hoạt động với các controller phiên bản cũ hơn.

Đối với xác thực bằng khóa SSH, registry của node lưu một tham chiếu tệp hoặc một khóa riêng tư đã mã hóa. Khi đọc hoặc chỉnh sửa một node, tùy chọn **Keep stored key** sẽ hiển thị cho khóa nội tuyến (inline key). Việc thay đổi host, cổng hoặc tài khoản SSH của node yêu cầu lựa chọn thông tin xác thực một cách tường minh. Các khóa nội tuyến hiện có sẽ được chuyển vào vault khi khởi động. Nếu vault không khả dụng, thông tin xác thực gốc được giữ lại để phục hồi và controller sẽ báo cáo quá trình di chuyển đang chờ xử lý.

`node reconcile` chỉ đọc trừ khi cung cấp `--restore`. Lệnh này so sánh các mẫu nguồn
được lưu giữ với PostgreSQL bằng dấu thời gian gốc, giá trị và các nhãn đã chuẩn hóa.
Các mẫu khớp sẽ được tái sử dụng; các mẫu bị thiếu sẽ được khôi phục thông qua giao dịch
lưu trữ bền vững của Titan. Nguồn chỉ chấp nhận bằng chứng sau khi giao dịch đó được commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` mặc định là `1` và chấp nhận giá trị `1..2000`; mỗi trang chứa tối đa 256 mục
và 2 MiB. Đầu ra JSON bao gồm số lượng đếm, các hàng nguồn chưa được giải quyết và một
đối tượng `continuation`. Tiếp tục từ `after`, `through` và `epoch` của nó bằng cách
dùng `--after`, `--through` và `--epoch`. Sau khi xác nhận thất bại, hãy thử lại với
cùng con trỏ đó. Việc lặp lại một sửa chữa đã hoàn tất sẽ không tạo ra mẫu mới nào.

Nguồn phải hỗ trợ giao thức đối soát. Một node cũ hơn không có mục nào chưa xác minh
sẽ phản hồi dưới dạng no-op. Đối với node cũ hơn có khoảng trống dữ liệu, hãy chuẩn bị
một bản cập nhật tương thích hoặc một worker bảo trì đã được duyệt; lệnh này không tự động
thực thi mã SSH một cách âm thầm. Xem [đối soát lịch sử](./cluster.md#reconcile-historical-metric-receipts).

### Các cờ của `omnitron node add` {#omnitron-node-add-flags}

| Cờ | Bắt buộc | Mặc định |
| ---- | -------- | ------- |
| `--name <name>` | có | — |
| `--host <host>` | có | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (hoặc `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Dấu nhắc ẩn trên terminal, hoặc đọc từ pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Với `--ssh-secret-stdin`, một terminal tương tác sẽ hiển thị dấu nhắc được che ký tự: **Enter**
gửi mật khẩu hoặc passphrase của khóa, và **Ctrl+C** hủy bỏ mà không làm thay đổi node.
Dữ liệu từ pipe được đọc cho đến EOF; một ký tự LF/CRLF cuối cùng sẽ bị loại bỏ, trong khi các khoảng trắng vẫn được giữ nguyên.
Đầu vào được giới hạn ở 64 KiB. Bí mật không bao giờ là đối số dòng lệnh.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Trên `node update`, bí mật thuộc về phương thức xác thực đã đăng ký của node trừ khi
`--ssh-auth` thay đổi nó một cách tường minh. Do đó, một node hiện có đang xác thực bằng khóa
có thể nhận passphrase của khóa mà không cần lặp lại `--ssh-auth key`.

## Webapp (giao diện Console) {#webapp-console-ui}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron webapp build` | Build gói React + Vite |
| `omnitron webapp start [-f]` | Khởi động Console và bật tự động khởi động; `-f, --force` thay thế tường minh container thuộc về instance này |
| `omnitron webapp stop` | Dừng Console của instance này và tắt tự động khởi động |
| `omnitron webapp status` | Đọc trạng thái và địa chỉ công bố của container |
| `omnitron webapp open` | Mở Console, khởi động tạm thời nếu cần mà không thay đổi cấu hình tự động khởi động |

Omnitron 0.4.13 cung cấp một vòng đời Console thống nhất cho cả CLI và daemon. Start
sử dụng socket quản trị viên cục bộ của daemon đang phục vụ cùng các cổng và chính sách
công bố đã cấu hình của nó. Status và stop kiểm tra Docker một cách độc lập, vì vậy một
backend bị lỗi không ngăn cản việc dừng Console của nó. Một bản cập nhật runtime đang hoạt động
đã được duyệt sẽ giữ quyền đối với các thay đổi Console cho đến khi biên nhận của nó đạt đến trạng thái kết thúc.
Các thao tác vòng đời cục bộ này sử dụng cơ chế khóa gốc của macOS/Linux.

Cả năm lệnh đều hỗ trợ tùy chọn toàn cục `--json`. Đầu ra của build bao gồm `distPath` và
`durationMs`; đầu ra của tiến trình con trình build được thu lại. Start báo cáo các giá trị quan sát được
`running`, `healthy`, `port`, `url` và `autoStart`; stop báo cáo `stopped` và
`autoStart`. Giá trị `autoStart` là null có nghĩa là không có cấu hình daemon đã lưu nào để
cập nhật. Open chờ trình khởi chạy trình duyệt của hệ thống và báo cáo `browserOpened`
cùng thông tin liệu nó có phải khởi động Console trước hay không.

Lỗi vòng đời phân biệt `outcome: "not-started"` (ví dụ: không có daemon),
`"unknown"` (thao tác container thất bại và có thể đã thực hiện các thay đổi
dở dang), và `"applied"` (hành động Console đã hoàn tất, nhưng một bước tiếp theo,
chẳng hạn như mở trình duyệt hệ thống, bị thất bại). Kết quả applied không phải
là rollback. Hãy kiểm tra `omnitron --json webapp status` trước khi thử lại.


## Cơ sở tri thức (MCP) {#knowledge-base-mcp}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron kb mcp` | Khởi động máy chủ MCP stdio cho các trợ lý AI |
| `omnitron kb index [--full] [--watch]` | Lập chỉ mục lại cơ sở tri thức |
| `omnitron kb status` | Tình trạng hoạt động và thống kê chỉ mục KB |
| `omnitron kb query <question>` | Thử nghiệm một truy vấn đối với KB |

## Mã thoát {#exit-codes}

| Mã | Ý nghĩa |
| ---- | ------- |
| `0`  | Thành công |
| `1`  | Lỗi chung (lỗi RPC, lỗi cấu hình, v.v.) |
| `2`  | Không thể kết nối đến daemon |
| `3`  | Xác thực quyền thất bại |

Kết hợp với đầu ra `--json`, thông tin này đủ để điều khiển bất kỳ pipeline CI hoặc
agent nào.

## Mẹo {#tips}

- **`omnitron --json status | jq ...`** — pipe sang jq cho bất kỳ kiểm tra
  bằng script nào.
- **`omnitron logs my-app -f --grep error`** — thu hẹp theo dõi vào một
  mẫu đang nóng.
- **`omnitron exec my-app users findById '"u_42"'`** — lưu ý chuỗi JSON
  được đặt trong dấu ngoặc kép cho đối số.
- **`omnitron status` trước `up`** — kiểm tra những gì đang chạy
  giúp tránh vô tình khởi động trùng.
- **`omnitron --json`** trong các quy trình agent — không bao giờ phân tích cú pháp
  đầu ra có định dạng giao diện; nó không ổn định.

## Bản phát hành {#releases}

`omnitron release` build và xác minh các artifact từ các commit của dự án và runtime.
Xem [Phát hành và xác minh](./releases.md) để biết các lệnh build, chứng thực (attestation),
truyền tải kho artifact và lưu giữ.

Sử dụng `omnitron release status <project>` để xem trạng thái stack hiện tại, khả năng kết nối
đến node và số lượng ứng dụng bên cạnh các lần triển khai được ghi nhận gần nhất của chúng.
`--json` mang cùng các bằng chứng đó. Mã thoát `2` báo hiệu một câu trả lời chưa đầy đủ,
bao gồm danh tính bản phát hành hiện tại chưa được báo cáo; không được coi đó là
"chưa có gì được triển khai". `release list` và `show` mô tả các artifact của controller
và lịch sử kiểm toán, không phải là khẳng định rằng các artifact đó hiện đang chạy.

`omnitron release status <project> --inspect-installed` bổ sung bước kiểm tra chỉ đọc tường minh
đối với các gói lưu trữ được giữ lại, bootstrap và bản build framework được báo cáo
của từng stack. Thao tác này không khởi động lại ứng dụng hoặc thay đổi bằng chứng khởi chạy của chúng. Mã SHA-256
và số byte của gói lưu trữ giúp nhận dạng mọi bản phát hành danh mục khớp; các chỉnh sửa,
kết quả khớp mơ hồ và backend của node không khả dụng vẫn hiển thị rõ. Đầu ra JSON giữ các kết quả
này trong `installed`, tách biệt khỏi các biên nhận khởi chạy đã xác minh và lịch sử kiểm toán.
Một bootstrap khớp chỉ là kiểm tra một phần, không phải bằng chứng về toàn bộ mã đã cài đặt hoặc đã nạp.
Thao tác này khả dụng cho người xem (viewer) và bị giới hạn bởi các ngưỡng về node, gói lưu trữ và thời gian.

## Các lệnh vận hành bổ sung {#additional-operational-commands}

| Lệnh | Hành vi và các tùy chọn quan trọng |
| --- | --- |
| `omnitron stack account <project> <stack>` | Chạy công cụ tài khoản của dự án trên một stack từ xa. `--username` tạo một tài khoản và lưu mật khẩu được tạo vào vault; `--show` và `--census` dùng để kiểm tra. `--remove` yêu cầu ID tài khoản. Dự án tự cung cấp mô hình vai trò và phần triển khai công cụ của nó. |
| `omnitron stack maintenance <project> <stack> [action]` | Đọc khóa bảo trì gateway theo mặc định. `on --minutes 15` thiết lập một khóa có thời hạn; `off` gỡ bỏ khóa. |
| `omnitron remote restart <alias> <app>` | Khởi động lại ứng dụng được chỉ định trên một remote daemon đã đăng ký. |
| `omnitron fleet rollout import <runtimes...>` | Tiếp nhận các bản build Linux đã niêm phong dưới tài khoản controller. Các lần nhập giống hệt nhau sẽ tái sử dụng mục danh mục bất biến. |
| `omnitron fleet rollout builds` | Liệt kê các commit trong danh mục, kiến trúc, phiên bản Node và digest. Hỗ trợ `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Lưu một lô và bắt đầu quá trình thẩm định (qualification). `--stage` phân phối các bản build danh mục khớp. `--apply` gửi kế hoạch sau khi mọi node đạt chuẩn. `--wait` theo dõi quá trình thẩm định hoặc kích hoạt. Dùng `--request-id <uuid>` để gửi lệnh có tính lũy đẳng (idempotent). |
| `omnitron fleet rollout apply <id>` | Khởi động bản cập nhật backend được quản lý đã duyệt theo đúng thứ tự đã lập kế hoạch. |
| `omnitron fleet rollout status [id]` | Đọc kế hoạch đã lưu và kết quả của từng máy chủ. Dùng `--wait` để theo dõi quá trình. |
| `omnitron fleet rollout reconcile <id>` | Kiểm tra một kết quả chưa chắc chắn dựa trên bằng chứng hiện tại của node. |
| `omnitron fleet upgrade [nodes...]` | Build và cài đặt Omnitron trên các node đã đăng ký. Bắt đầu với `--dry-run`; `--keep` kiểm soát số phiên bản được giữ lại. Cây làm việc chưa sạch (dirty) yêu cầu `--allow-dirty`. |
| `omnitron secret generate <key>` | Tạo một bí mật trong vault mà không in ra giá trị của nó. `--bytes` chấp nhận 16–1024, mặc định 32; `--encoding` chấp nhận base64, base64url hoặc hex. |
| `omnitron secret copy <from> <to>` | Sao chép một giá trị giữa các khóa vault mà không in ra giá trị đó. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Tạo một cặp mật khẩu RPC và giá trị xác thực bitcoind. Yêu cầu `--user-key` và `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Kiểm tra các dịch vụ trên máy chủ từ xa mà không làm thay đổi chúng. Các bộ chọn có thể lặp lại tùy chọn: `--unit`, `--path`, `--snap`, `--config`. Các khóa cấu hình chứa thông tin xác thực sẽ bị từ chối. |
| `omnitron audit` | Liệt kê các thay đổi của control-plane, mới nhất trước. Lọc bằng `--action`, `--resource`, `--actor` và `--before`. Tiếp tục trang với `--before-id <entry-id>`; không kết hợp cả hai tùy chọn con trỏ. `--limit` chấp nhận 1–500, mặc định 50. |

Các chế độ dọn dẹp tài khoản thuộc về công cụ của dự án: `--leftovers` thực hiện
thống kê (census), `--leftovers rehearse` xem trước việc xóa trong các giao dịch được rollback,
và `--leftovers apply` yêu cầu xóa đã commit. Hãy kiểm tra bản thống kê và
chính sách của dự án trước khi áp dụng dọn dẹp.

Biên nhận kế hoạch đội máy (fleet plan) hiển thị `backupOperations` của từng đích. CLI và Console
hiển thị ID, bản sửa đổi (revision) và tài nguyên của chúng trước khi áp dụng kế hoạch. Các gói lưu trữ
đã hoàn tất vẫn khả dụng. Một lần thử đã kết thúc không cần hủy; các lần thử đang hoạt động
mới hoặc đã thay đổi yêu cầu một lượt rà soát mới. Cơ chế rollback tự động không có quyền
hủy các bản sao lưu được bắt đầu sau khi lập kế hoạch.

## Khôi phục fleet và host ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` yêu cầu node được chọn khôi phục quá trình kích hoạt bundle từ biên nhận (receipt) của nó. Hãy dùng biên nhận do thao tác tương ứng tạo ra; khôi phục không phải là một bản phát hành mới hay lệnh để triển khai các tệp tùy ý.

`omnitron infra ingress` quản lý ingress do host sở hữu một cách độc lập với các stack ứng dụng. `status` đọc generation đã cấu hình và generation quan sát được; `recover` khôi phục quá trình xuất bản bị gián đoạn. Các thao tác điều khiển bằng manifest sử dụng generation kỳ vọng cho các bước kiểm tra compare-and-swap, nhờ đó một kế hoạch cũ không thể ghi đè lên trạng thái mới hơn của owner. Tham khảo `omnitron infra ingress --help` để xem các thao tác hiện có và cung cấp manifest JSON thuộc về đúng host và owner dự kiến.

Đối với cửa sổ bảo trì có kiểm soát, hãy giữ nguyên các domain, TLS và các cổng dành riêng của owner, đồng thời dùng `[{ "path": "/", "deny": 503 }]` cho các location của từng route. Hãy xác thực và áp dụng trước khi thay đổi các dịch vụ hoặc static mount của owner đó. HTTPS sẽ trả về `503`, `Retry-After: 60` và `Cache-Control: no-store`; các owner khác vẫn giữ nguyên route của họ. Lưu lại generation trước đó và bản sửa đổi (revision) của owner khi bảo trì để dùng cho `infra ingress restore`. Chỉ mở lại lưu lượng sau khi các bước kiểm tra sẵn sàng nội bộ (private readiness checks) đạt yêu cầu. Việc khôi phục ingress chỉ thay đổi định tuyến, không thay đổi tiến trình ứng dụng hay dữ liệu. Trạng thái bảo trì được duy trì xuyên suốt các lần khởi động lại daemon cho đến khi có một lần xuất bản hoặc khôi phục tường minh.

## Truy cập Console và SSH tương tác {#console-access-and-interactive-ssh}

`omnitron access` và `omnitron terminal` sử dụng cùng các dịch vụ và chính sách như Console.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access role <id> operator --expect viewer
omnitron access revoke <id>
omnitron node ssh-key edge-1
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <id>
```

Xem [Truy cập Console](./access.md) để biết cách nhập mật khẩu, phân trang tài khoản và thay đổi vai trò nguyên tử (atomic). Xem [Không gian làm việc SSH](./terminal.md) để biết về ghim khóa host được xác minh độc lập, quyền sở hữu phiên và ngắt kết nối bằng `Ctrl+]`.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Ký hồ sơ đăng ký đã xem xét trên host cấp phép ngoại tuyến. Cung cấp `--key-file` và `--output` để ghi hồ sơ đăng ký đã ký công khai. [Khôi phục owner](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Các quyền RPC hiệu lực từ daemon đang chạy |
| `omnitron access users` | Danh bạ tài khoản an toàn, có con trỏ tiếp nối (continuation cursor) |
| `omnitron access create` | Tạo tài khoản với mật khẩu được đọc từ lời nhắc ẩn hoặc stdin |
| `omnitron access role` | Thay đổi vai trò kiểu compare-and-swap và thu hồi phiên |
| `omnitron access revoke` | Thu hồi các phiên của một tài khoản |
| `omnitron node ssh-key` | Kiểm tra hoặc tin cậy tường minh dấu vân tay (fingerprint) của một host |
| `omnitron node ssh` | Shell tương tác thông qua Xec |
| `omnitron terminal list` | Liệt kê các phiên thuộc sở hữu của caller này |
| `omnitron terminal close` | Đóng một terminal thuộc quyền sở hữu |

## Không gian làm việc tệp {#file-workspace}

`omnitron files` dùng chung dịch vụ tệp có kiểm toán của Console. Các lệnh bao gồm `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` và `upload-abort`. Tất cả đều hỗ trợ `--json`; các thao tác thay đổi có kiểm tra sử dụng `--version` quan sát được. Đối với một thư mục, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` chọn tường minh một tệp nén hoặc thư mục được khôi phục; `archive-formats --node <source> --to-node <destination>` thăm dò cặp node. Xem [Không gian làm việc tệp](./files.md) để biết các cờ, ví dụ, quyền sở hữu, giới hạn và cách khôi phục.

JSON trạng thái/dừng stack bao gồm một `stopOperation` bền vững với xác nhận theo từng node.
Phản hồi bị mất sẽ bị coi là chưa được xác nhận, và CLI sẽ thoát với trạng thái lỗi cho đến khi mọi node bắt buộc
xác nhận việc dừng. Xem [dừng stack có xác nhận](./projects.md#confirmed-stack-stops)
để biết về thử lại, các ràng buộc cấp phát (allocation bindings) hiện có và điều kiện tiên quyết khi nâng cấp.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md) — chức năng của từng thành phần
- [Daemon](./daemon.md) — điều gì thực sự diễn ra với `up` / `down`
- [Tham chiếu dịch vụ](./services-reference.md) — bề mặt RPC mà mọi
  lệnh CLI nhắm tới
- [Console](./console.md) — giao diện GUI tương ứng
