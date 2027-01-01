---
sidebar_position: 3
id: "vi/omnitron/cli"
slug: "/vi/docs/omnitron/cli"
title: "Tham chiếu CLI"
description: "Tra cứu lệnh theo tác vụ, kiểm tra phạm vi được phê duyệt của bản rà soát và tìm hướng dẫn vận hành tương ứng."
locale: "vi"
canonicalId: "omnitron/cli"
canonicalSha256: "5b274b0a0ab6cc68"
---

# Tham chiếu CLI {#cli-reference}

`omnitron <command>` là tệp thực thi nhị phân duy nhất. Các lệnh quản lý sử dụng Netron RPC thông qua `~/.omnitron/daemon.sock`. Các lệnh build cục bộ, cấu hình và migration thực thi ngay trong tiến trình CLI; quá trình migration của ứng dụng có thể chạy mà không cần daemon đang hoạt động.

Dùng `omnitron <group> <command> --help` để kiểm tra các tùy chọn trong bản cài đặt của bạn. Trang này bám theo [bản sửa đổi nguồn trong chỉ mục API](../reference/api-index.mdx). Một số lệnh yêu cầu phiên bản controller mới hơn phiên bản nằm trong gói đã phát hành.

## Kiểm tra một node đang chạy {#check-a-running-node}

Hãy bắt đầu bằng các bước kiểm tra chỉ đọc. Thay `edge` bằng một tên trong danh sách.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Điều bạn muốn biết | Nơi cần xem |
| --- | --- |
| Mã nguồn nào đã gửi yêu cầu? | Phiên bản CLI thuộc về máy đang chạy lệnh, ngay cả đối với yêu cầu từ xa. |
| Toàn bộ node đã cập nhật chưa? | So sánh gói và Git commit ở từng hàng backend, owner và guardian. Việc chuyển giao backend có thể khiến các vai trò khác vẫn ở bản build cũ hơn. |
| Dữ liệu quan sát có còn mới không? | Kiểm tra **Owner RPC**, thời gian tồn tại của dữ liệu quan sát và owner epoch trước khi diễn giải trạng thái tiến trình. |
| Tại sao một ứng dụng đang chạy lại không có PID? | Một nhóm có thể gồm nhiều tiến trình. Mở rộng cửa sổ terminal và đọc các hàng tiến trình thụt lề để xem tên, trạng thái và PID của chúng. Dấu gạch ngang nghĩa là không có PID nào được cung cấp cho hàng đó. |
| Ứng dụng đã sẵn sàng phục vụ yêu cầu chưa? | Dùng `omnitron stack status <project> <stack>` để xác nhận tình trạng health và bản phát hành. Một tiến trình đang trực tuyến vẫn có thể đang chờ một thành phần phụ thuộc. |

Các peer cũ hơn có thể bỏ qua thông tin phiên bản hoặc tiến trình con. Hãy coi `not reported` là thiếu bằng chứng. Để tự động hóa, hãy gọi `omnitron --json remote status edge` và kiểm tra các vai trò cùng thế hệ ứng dụng được trả về.

## Kiểm tra một stack {#inspect-one-stack}

Chọn một câu hỏi và nhập các tên lấy từ `omnitron stack list`. Trình tạo này chỉ định dạng các lệnh chỉ đọc. Các tên chỉ lưu trong trình duyệt của bạn. Hãy tự chạy lệnh kết quả đối với controller đích.

<StackInspection hydrate="visible" locale="vi" />

Ví dụ: bắt đầu với một ảnh chụp nhanh, sau đó chờ hai lần quan sát khỏe mạnh liên tiếp của cùng các tiến trình đó. Đổi `reports` và `dev` thành project và stack của bạn.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Tại sao phải chờ hai lần?** Một tiến trình thay thế có thể lên trực tuyến giữa hai lần quan sát. CLI kiểm tra thế hệ, PID và số lần khởi động lại của từng tiến trình, cùng với bằng chứng về bản phát hành, khởi chạy và hạ tầng. Mọi thay đổi về danh tính sẽ bắt đầu một cặp quan sát mới. Khi hết thời gian chờ, stack vẫn giữ nguyên không bị tác động.

Nếu thiếu điều kiện tiên quyết, hãy [kiểm tra các thay đổi dự kiến](#stack-management) trước khi quyết định khởi động. Đối với việc truyền tải từ xa, hãy đối chiếu thao tác với [bản ghi triển khai](#trace-a-deployment). Bạn cũng có thể [kiểm tra cùng phạm vi đó trong Console](./console.md#workspace-and-stack-scope).

## Tùy chọn toàn cục {#global-options}

| Tùy chọn / Biến môi trường                | Tác dụng                                                                |
| ----------------------------------------- | ----------------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | Xuất JSON cho máy đọc; tắt spinner và định dạng giao diện               |
| `--version`                               | In phiên bản CLI                                                        |
| `--help`                                  | Trợ giúp cho từng lệnh                                                  |

Các lệnh hỗ trợ `--json` trả về một kết quả `{ "ok": true, "data": ... }` trên stdout; lỗi sử dụng `{ "ok": false, "error": ... }` trên stderr. Đầu ra dành cho máy là một hợp đồng hành động tường minh. Các lệnh không hỗ trợ sẽ từ chối cờ này **trước khi tải hoặc thực thi hành động của chúng**, với mã thoát `2`, mã lỗi `JSON_OUTPUT_UNSUPPORTED` và `outcome: "not-started"`; chúng không thực hiện thao tác rồi mới báo lỗi về đầu ra. Điều này cũng áp dụng cho `OMNITRON_OUTPUT=json`, các lệnh lồng nhau và bí danh.

Một lệnh JSON đã khai báo nhưng kết thúc mà không trả về kết quả sẽ báo lỗi `JSON_OUTPUT_CONTRACT_VIOLATION` và `outcome: "unknown"`. Thao tác của lệnh đó có thể đã hoàn tất: hãy kiểm tra trạng thái trước khi thử lại. Các lệnh hữu hạn sẽ xác thực đầu ra và xả hết stdout cùng stderr trước khi thoát, nhờ vậy các bản xuất log lớn vẫn nguyên vẹn khi được chuyển tiếp qua pipe sang tiến trình khác. Hãy kiểm tra cả kết quả JSON lẫn mã trạng thái thoát.

## Chỉ mục lệnh {#command-index}

| Nhóm | Lệnh |
| ----- | -------- |
| **Vòng đời daemon** | `up`, `down`, `ping`, `kill` |
| **Cài đặt và thay thế backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Cập nhật runtime cục bộ** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **Giám sát cấp hệ điều hành** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition` |
| **Build và phát hành trên controller** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Chấp nhận bản phát hành** | `stack check-release <project> <stack> <id>` |
| **SDK phát triển** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Dự án** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topology** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Vòng đời ứng dụng & theo dõi** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Thông tin & hệ thống** | `list` (bí danh `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Giám sát** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Co giãn quy mô** | `scale` |
| **Chẩn đoán & lưu trữ** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Lược đồ cơ sở dữ liệu** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Điều khiển từ xa** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Đội máy (Fleet)** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [Phân phối hệ thống Linux](./cluster.md#linux-system-delivery), [chuẩn bị gateway](./releases.md#prepare-gateway) |
| **Cụm (Cluster)** | `cluster status`, `cluster step-down` |
| **Bí mật (Secrets)** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Triển khai** | `deploy [project]`, `deploy build` |
| **Hạ tầng & ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipeline** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Sao lưu** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Node** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Truy cập & tệp** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH & Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Ứng dụng web** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Cơ sở tri thức** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Không gian làm việc topology {#topology-workspace}

`omnitron topology refresh <project> [stack]` thu thập tường minh các khai báo phụ thuộc khi khởi tạo vào cơ sở dữ liệu SQLite riêng mà không cần khởi động ứng dụng. Lệnh này yêu cầu quyền admin, sử dụng các tiến trình đọc riêng biệt có giới hạn và trả về lỗi theo từng ứng dụng trong khi vẫn giữ lại metadata thành công gần nhất. Các thao tác đọc đồ thị vẫn khả dụng đối với viewer. Hãy làm mới sau khi build lại ứng dụng hoặc thành phần phụ thuộc; kiểm tra thời điểm nguồn/thu thập và các cảnh báo độ bao phủ bằng `project topology` hoặc `topology show`.

Dùng `omnitron topology refresh <project> <stack> --release <id>` để đọc các khai báo của một ứng viên đã chuẩn bị cho một stack cục bộ được sở hữu độc lập. Quản trị viên có thể thu thập chúng trong khi bản phát hành trước đó vẫn đang chạy. Xem [chuẩn bị bản phát hành cục bộ](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` compares? Không—`omnitron topology capacity <project> <stack> [--draft]` so sánh chính sách `capacity` đã khai báo của stack với các replica đã cấu hình, đã sẵn sàng và đang dự kiến, đồng thời tùy chọn đưa các phần bổ sung hợp lệ vào bản nháp topology.

`omnitron topology show <project> <stack>` đọc vị trí đặt đã cấu hình, mong muốn và quan sát được. `export` ghi ra JSON khả chuyển; `draft <project> <stack> <file>` lưu bản nháp được bảo vệ theo phiên bản sửa đổi; `plan` xác thực bản nháp đó; `apply <project> <stack> <plan-id>` chấp nhận đích đó. Việc chấp nhận không làm thay đổi cấu hình thực thi hay chạy migration. Xem [rà soát topology, quyền hạn và giới hạn](./topology.md).

## Migration cơ sở dữ liệu {#database-migrations}

`omnitron migrate [status|verify|up|down]` mặc định sử dụng `omnitron.migrations.ts`. `--config` chọn một tệp cấu hình; `--daemon` chọn tường minh cơ sở dữ liệu của daemon. `up --dry-run` xem trước, `up --to NAME` chọn một tiền tố, và `down --steps N` khôi phục lại một hậu tố. `verify` thoát với mã 2 khi tính toàn vẹn không xác định hoặc không khớp. Lệnh `up` và `down` trực tiếp yêu cầu một bản cài đặt độc lập. Đối với thay đổi lược đồ trên controller dạng cụm, hãy dùng quy trình backend schema đã được rà soát. Xem [cấu hình và khôi phục migration](./migrations.md).

## Thay thế backend {#backend-replacement}

`backend status --json` cho biết daemon đang chạy có hỗ trợ thực thi thường trú hay không. `backend upgrade <sealed-dist> --check` xác thực bản ứng viên và artifact khôi phục (rollback). Khi không có `--check`, lệnh này chỉ thay thế backend ở chế độ thường trú. `backend abort <checkpoint>` hủy quá trình chuẩn bị trước khi ngừng bản cũ; `backend recover <checkpoint>` từ chối chiếm quyền một backend đang chạy không liên quan; lệnh này có thể đối soát bản kế nhiệm đã được xác minh khi quá trình công bố lựa chọn khởi động bị gián đoạn. Truyền `--check` (`omnitron --json backend recover <checkpoint> --check`) để kiểm tra chỉ đọc đối với một quá trình kích hoạt bị gián đoạn khi API backend công khai không khả dụng; `--check` không bao giờ cấp quyền điều khiển, ghi biên nhận hay khởi động backend. Đối với bản cài đặt người dùng macOS được quản lý có nguồn chuẩn bị được khôi phục đã công bố chứng chỉ sẵn sàng rồi thoát trong trạng thái giữ `unconfirmed`, hãy chạy `omnitron --json backend recover --certified-source --check` để kiểm tra bản ghi đã chứng nhận và `omnitron --json backend recover --certified-source --review <sha256>` để cấp phép tiếp tục cùng bản phát hành mà không kết hợp với đối số checkpoint hay các cờ khôi phục khác. Việc truyền `--review` kèm một checkpoint theo vị trí sẽ bị từ chối để thao tác kiểm tra không vô tình thực thi khôi phục.

`omnitron backend install <sealed-runtime>` sao chép một bản phát hành đã xác minh vào bộ nhớ cố định mà không kích hoạt. `omnitron backend installation --json` báo cáo lựa chọn khởi động và quá trình kích hoạt chưa hoàn tất của bản cài đặt. `omnitron backend select <sha256>` chỉ chọn một bản phát hành đã cài đặt khi cả backend và execution owner đều đã dừng. Các bản cài đặt đang chạy dùng `backend upgrade`; lệnh này ghi nhận lựa chọn sau khi sẵn sàng và giữ lại bản khôi phục. Trình khởi chạy ổn định là `$OMNITRON_HOME/runtime/bin/omnitron`.

Trình khởi chạy đi theo CLI đã chọn trong khi vẫn giữ bootstrap quản lý riêng biệt cho mục đích khôi phục. Nếu một lần cập nhật trước đó để lại trình khởi chạy ở bản phát hành cũ hơn, hãy chạy `omnitron backend launcher --json` bằng CLI hiện tại. Thao tác này xác minh runtime đã cài đặt được chọn và làm mới trình khởi chạy một cách nguyên tử dưới khóa cài đặt. Lệnh này không chọn một backend khác hay khởi động lại dịch vụ hoặc ứng dụng, và từ chối nếu có quá trình kích hoạt chưa hoàn tất. Các lệnh gọi trợ giúp và phiên bản thông thường đọc lựa chọn riêng tư mà không lặp lại quy trình chấp thuận toàn bộ artifact backend; các lần khởi động và chuyển đổi backend vẫn xác minh toàn bộ sealed runtime.

Trước khi lên lịch khởi động lại owner, hãy cài đặt bản ứng viên rồi chạy CLI của bản đó đối với thực thể.

```sh
omnitron --json backend select <installed-sha256> --check
```

Kết quả xác định bản phát hành hiện tại, bản phát hành đề xuất và phạm vi migration; JSON trả về cũng báo cáo `directPairRestartProtocol: 1` khi hỗ trợ thay thế nguội trực tiếp A→C và `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) đối với các ứng dụng user-service do controller quản lý cần phân phối lại hoặc kiểm tra biên nhận trước khi chuyển đổi owner. Bạn có thể chạy kiểm tra này khi các ứng dụng đang trực tuyến. Thao tác chọn bản sẽ lặp lại các kiểm tra dưới khóa cài đặt sau khi backend và owner đã dừng. Một worker được giám sát độc lập với điều phối cụm bị tắt sẽ so sánh toàn bộ sổ đăng ký migration SQLite của nó ở cả hai bản phát hành. Các controller, worker đã gia nhập và bản cài đặt chưa có vai trò được quản lý được chứng minh sẽ so sánh cả hai sổ đăng ký. Migration của worker có thay đổi đòi hỏi một bước chuyển đổi dữ liệu riêng. Kiểm tra chọn nguội thành công không khẳng định khả năng tương thích với owner đang chạy. Hãy dùng `backend upgrade --check` cho quyết định đó.

Việc rà soát backend nóng yêu cầu `backendHandoffReviewProtocol: 1` trên controller và guardian. `backend upgrade <sealed-dist> --check --json` báo cáo controller đã rà soát, bản tóm lược cấu hình và các lượt sao lưu chính xác. Khi áp dụng, chỉ có thể hủy các lượt thuộc quyền sở hữu đó thông qua bản sửa đổi nhật ký (journal revision) của chúng. Bản ứng viên vẫn xác thực checkpoint đã đóng băng trước khi ngừng bản cũ; quá trình rà soát không công bố chứng chỉ khôi phục. Các kết quả không xác định và các lượt sao lưu mới sẽ chặn quá trình chuyển đổi. Một lệnh nâng cấp độc lập sẽ thực hiện chấp thuận mới ngay trong lệnh đó; lệnh `--check` tách biệt chỉ là kiểm tra, không phải phê duyệt lâu dài. Các kế hoạch fleet và local-sync vẫn giữ nguyên thẩm quyền đã được rà soát qua các lần gọi.

Đối với các dịch vụ độc lập được hỗ trợ, `omnitron backend guardian prepare <sealed-runtime>` ghi lại một kế hoạch chuyển đổi riêng tư. `omnitron backend guardian apply <plan>` áp dụng hoặc tiếp tục kế hoạch đó trong khi vẫn giữ nguyên execution owner và các tiến trình ứng dụng. Bản phát hành backend hiện có được khôi phục dưới guardian đã cập nhật.

`omnitron backend schema prepare <sealed-runtime>` đọc cơ sở dữ liệu master và lưu một kế hoạch cho các bổ sung tương thích đã được rà soát tường minh. `omnitron backend schema apply <plan>` áp dụng hoặc tiếp tục kế hoạch đó dưới khóa migration dùng chung. Sau khi khôi phục (rollback), `prepare <sealed-runtime> --from-plan <applied-plan>` gắn cùng phần mở rộng đã được áp dụng đó vào một bản ứng viên đã sửa lỗi, đồng thời kiểm tra các runtime gốc và lịch sử cơ sở dữ liệu chính xác. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` yêu cầu đúng kế hoạch đã áp dụng đó cho việc nâng cấp hoặc khôi phục giữa hai bản phát hành đóng kín của nó. Các cầu nối cũ (legacy bridge), định nghĩa bị thay đổi, cơ sở dữ liệu ngoại lai và chuyển đổi schema của node cục bộ đều bị từ chối.

**Từ Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` chấp thuận việc chọn nguội sau một lần mở rộng master đã được áp dụng trước đó. Lệnh này kiểm tra biên nhận riêng tư đã công bố, các bản phát hành đóng kín gốc, cơ sở dữ liệu thực tế và toàn bộ lịch sử migration. Một bản ứng viên về sau phải có cây migration của master và node giống hệt với đích của kế hoạch. Lệnh chỉ kiểm tra cơ sở dữ liệu; nó không áp dụng migration hay phê duyệt phần mở rộng mới. Thao tác chọn thực tế vẫn yêu cầu backend và owner đã dừng. `--check` cũng thực hiện rà soát hạ tầng thông thường và có thể từ chối khi một thao tác khác vẫn chưa được giải quyết.

Hãy sử dụng CLI của bản ứng viên cho `backend upgrade --check`. Lệnh này kiểm tra các hợp đồng vòng đời được owner khai báo trước khi rút tải (drain) hoặc ủy quyền; một owner không tương thích đòi hỏi một bước chuyển đổi owner có kế hoạch. `backend status --json` bao gồm `execution.ownerCapabilities` khi backend báo cáo thông tin này.

### Khôi phục sau sự cố execution-owner {#recover-after-an-execution-owner-crash}

Việc owner thoát không sạch có thể để lại các tiến trình ứng dụng vẫn đang chạy. Một owner mới không thể tiếp nhận các handle tiến trình gốc của chúng, và quy trình khởi động thông thường sẽ từ chối biên nhận thoát không sạch trong cùng một lần khởi động máy (same-boot). Hãy bảo toàn bằng chứng sự cố và chuẩn bị quy trình rút tải (drain) cùng khôi phục dành riêng cho node trước khi dừng các ứng dụng còn sống sót.

Trên macOS với launchd, hoặc Linux với các dịch vụ hệ thống systemd, `omnitron backend owner-reconcile prepare <worker-pids>` niêm phong một kế hoạch khôi phục riêng tư. Cung cấp mọi PID của ứng dụng, worker và tiến trình con cháu đã được ghi nhận trước khi gặp sự cố dưới dạng danh sách phân tách bằng dấu phẩy, bao gồm cả các tiến trình không phải Node. Kế hoạch gắn kết vòng đời tiến trình, lần khởi động máy chủ, các dịch vụ đã cấu hình, nhật ký controller và biên nhận owner thoát không sạch. Linux cũng ghi lại các cgroup đã cấu hình; macOS ghi lại miền launchd, phiên khởi động gốc, các tiến trình con cháu quan sát được và nhóm tiến trình được giữ lại của chúng. Lệnh chỉ ghi các bản ghi kế hoạch/niêm phong riêng tư; nó không mở SQLite, không dừng dịch vụ và không gửi tín hiệu tới ứng dụng. Các kế hoạch bị thay đổi hoặc kế hoạch cũ chưa được niêm phong đòi hỏi phải chuẩn bị lại từ đầu.

Sau khi thực hiện rút tải (drain) đã được phê duyệt riêng, `omnitron backend owner-reconcile acknowledge <absolute-plan>` yêu cầu các danh tính owner cũ phải đã chết, cả hai dịch vụ đã cấu hình phải dừng, các nhóm quyền sở hữu quan sát được phải trống, mọi vòng đời đã ghi nhận đều đã kết thúc và các socket thực thi không còn tồn tại trong kernel. Các quan sát không xác định hoặc không đầy đủ, cấu hình, nhật ký, phiên khởi động hoặc kế hoạch bị thay đổi sẽ khiến việc khôi phục bị từ chối. Chỉ một socket owner cũ đã được chứng minh là hết hiệu lực mới được phép xóa. Biên nhận thoát không sạch ban đầu được lưu trữ lại; nó không bao giờ bị sửa đổi để khai báo là đã tắt sạch sẽ.

Trên macOS, bằng chứng này bao phủ các danh tính được cung cấp, các tiến trình con cháu quan sát được và các nhóm tiến trình được giữ lại. Người dùng launchd thông thường không có cơ chế cô lập tương đương cgroup: một tiến trình đã tách rời và được gán lại tiến trình cha mà chưa từng được ghi nhận trong nhóm đó không thể được phát hiện một cách đáng tin cậy. Hãy bao gồm các tiến trình con cháu được ghi nhận độc lập và kiểm toán quá trình rút tải; không coi kết quả tìm kiếm tên tiến trình trống là bằng chứng. Các quan sát gốc bằng `ps`, `launchctl`, `sysctl` và `lsof` đều phải thành công.

Hàng rào khởi động (boot fence) trên macOS sử dụng `kern.bootsessionuuid`, dùng chung với bước kiểm tra vòng đời tiến trình. Văn bản `kern.boottime` trước đây có thể bị trôi lệch trong khi cùng một kernel vẫn tiếp tục chạy; dấu thời gian thay đổi không bao giờ chứng minh đã khởi động lại máy. Một biên nhận cũ không sạch cần được đối soát tường minh ngay cả khi văn bản của nó khác nhau. Một kế hoạch mới sẽ gắn với UUID hiện tại trong khi vẫn bảo toàn toàn bộ biên nhận gốc và mã băm của nó. Các kế hoạch cũ dựa trên văn bản boot-time phải được chuẩn bị lại. Các biên nhận cũ thực sự sạch vẫn đủ điều kiện cho quá trình khởi động bình thường. Các danh tính trình ghi nhật ký cũ hoặc sai định dạng vẫn ở trạng thái chưa xác nhận chừng nào PID của chúng còn sống; thông tin chẩn đoán sẽ giải thích sự không chắc chắn này và quá trình khôi phục chỉ tiếp tục sau khi trạng thái chết ở mức gốc được xác lập.

Một owner thay thế tương thích tiêu thụ bản xác nhận một lần duy nhất dưới khóa kernel trước khi khởi động các ứng dụng. Linux sử dụng `flock`; macOS sử dụng `lockf` gốc. Node giữ lại bộ mô tả tệp đã khóa sau khi tiến trình trợ giúp thoát; khi tiến trình chết, khóa được giải phóng mà không cần xóa tệp khóa hay tin vào một PID cũ hết hiệu lực. Một bản ghi tiêu thụ bền vững cũng ngăn chặn việc phát lại (replay) khi quá trình công bố xác nhận cuối cùng thất bại. Các bản ghi riêng tư này bảo vệ khỏi xung đột ngẫu nhiên và quá trình khôi phục bị gián đoạn; chúng không phải là chứng thực chống lại một tiến trình khác có cùng UID hệ thống tệp.

Một lần khởi động thất bại đòi hỏi một kế hoạch mới và bằng chứng gốc mới. Một runtime cũ hơn không có hợp đồng khôi phục này chỉ có thể được khôi phục sau khi một bản thay thế đã hoàn tất một lần tắt thực sự sạch sẽ. Không hứa hẹn khôi phục (rollback) vô điều kiện về tệp nhị phân cũ sau một sự cố owner khác. Cơ chế tự động tiếp nhận các tiến trình mồ côi hiện chưa được triển khai.

Xem [các yêu cầu, chuyển đổi lần đầu và khôi phục](./backend-handoff.md).

## Cập nhật runtime cục bộ {#local-runtime-updates}

`omnitron runtime` phụ trách xác minh artifact native. `omnitron runtime update`
phụ trách quá trình chuyển đổi đã qua rà soát đối với cơ chế giám sát cục bộ, Console và các stack đã ghi nhận.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron runtime verify <directory>` | Xác minh các tệp đã niêm phong, liên kết, bit thực thi và khả năng tương thích với máy chủ mà không thực thi ứng viên |
| `omnitron runtime update prepare <runtime>` | Cài đặt ứng viên đã xác minh và ghi nhận bản cài đặt hiện tại, các stack được chọn, hạ tầng và kế hoạch khôi phục |
| `omnitron runtime update apply <digest>` | Kiểm tra lại và áp dụng chính xác kế hoạch SHA-256 đó một lần |
| `omnitron runtime update status [digest]` | Đọc biên nhận bền vững ở chế độ ngoại tuyến. Nếu cung cấp digest, lệnh sẽ kiểm tra thêm ứng viên đã cài đặt. |
| `omnitron runtime update reconcile <digest>` | Chấp nhận một ứng viên đang phục vụ đã được quan sát đầy đủ mà không dừng, khởi động hoặc phát lại thao tác nào |
| `omnitron runtime update recover <digest>` | Giải phóng quyền tiếp nhận bị gián đoạn trước khi tắt, hoặc khôi phục và kiểm tra bản cài đặt trước đó sau một lần chuyển đổi tiến trình |
| `omnitron runtime update reserve <directory>` | Đăng ký một không gian làm việc build tạm thời dưới khóa dọn dẹp cục bộ trước khi build |
| `omnitron runtime update discard <directory>` | Giải phóng và xóa bỏ không gian làm việc build tạm thời đã đăng ký khi không còn cần thiết |

Đặt `OMNITRON_UPDATE_PROGRESS=1` để xuất các sự kiện tiến trình phân tách bằng ký tự xuống dòng ra
stderr trong quá trình chạy `omnitron --json runtime update`. Với phạm vi phát triển không thay đổi
trong một bản checkout Omnitron sạch, `pnpm exec xec update local-auto --status`
kiểm tra biên nhận hiện tại và `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
xem trước hoặc áp dụng commit đạt chuẩn tiếp theo thông qua `local-sync`.

Để theo dõi tiến trình trong lúc cập nhật cục bộ, hãy chạy `omnitron runtime update status`.
Các agent có thể dùng `omnitron --json runtime update status --journal`
để đọc biên nhận ngay cả khi daemon ngừng hoạt động hoặc ứng viên không khả dụng.
`receipt.phaseEnteredAt` ghi lại thời điểm đầu tiên trình cập nhật bước vào từng giai đoạn.
Để lấy đường dẫn thực thi đã được xác minh, hãy gọi `omnitron --json runtime update status <digest>`.

Chạy Xec từ một bản checkout Omnitron sạch để chuẩn bị bản cập nhật.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Hãy rà soát phạm vi trả về, các điều kiện sẵn sàng và giới hạn khôi phục trước khi
áp dụng. `pnpm exec xec update local-sync --review <digest>` thực hiện quá trình
chuyển đổi và có thể khởi động lại các ứng dụng được liệt kê. Kiểm tra
`pnpm exec xec update local-sync --status` sau khi nhận phản hồi bị gián đoạn; không
lặp lại một thao tác chưa chắc chắn. Nếu ứng viên đã đang phục vụ đúng trạng thái
được rà soát, hãy dùng `pnpm exec xec update local-sync --review <digest> --reconcile`.
Việc khôi phục sử dụng `pnpm exec xec update local-sync --review <digest> --rollback`.
Thư mục bộ nhớ đệm phải là riêng tư đối với người dùng hiện tại. Xec tái sử dụng một
runtime đã xác minh cho cùng commit và bộ tạo Node native; một bản checkout có thay đổi
đòi hỏi phải chuẩn bị lại từ đầu. Trong bản checkout phát triển, công cụ cũng tự phát hiện
bản build phát hành cục bộ đã hoàn tất cho đúng commit, nền tảng, kiến trúc và phiên bản Node đó.
Dữ liệu byte được xác minh cục bộ trước khi sử dụng, không cần build lại, sao chép gói lưu trữ
hay gửi yêu cầu tới CI. Một artifact được chọn không hợp lệ sẽ thất bại ở bước xác minh
thay vì âm thầm lùi về một bản build khác. Bước chuẩn bị không kích hoạt runtime.

**Từ Omnitron 0.4.13:** bước chuẩn bị trên máy chủ giữ lại bằng chứng hệ thống tệp
cục bộ theo tiến trình của đích đã xác minh. Việc tái sử dụng kiểm tra danh tính, quyền hạn,
quyền sở hữu và thời gian thay đổi của mọi mục mà không cần đọc lại cùng nội dung. Một tệp,
liên kết hoặc manifest bị thay đổi sẽ làm mất hiệu lực bằng chứng đó; khôi phục lại các byte cũ
cũng không thể phục hồi lại nó. Một tiến trình mới hoặc bản sao riêng biệt sẽ xác minh độc lập.
Một đường dẫn được tuần tự hóa kèm SHA-256 không bao giờ cho phép bỏ qua bước xác minh.

Bước đóng gói sao chép đồng thời tối đa bốn gói độc lập. Bước cài đặt đẩy dữ liệu xuống đĩa
đồng thời tối đa 16 tệp thông thường, sau đó đến các thư mục sau các phần tử con của chúng. Mỗi
giai đoạn đều chờ I/O đã tiếp nhận hoàn tất trước khi trả về lỗi, và quá trình cài đặt chỉ
công bố sau khi việc xác minh và ghi bền vững thành công. Các giới hạn này giúp giảm
tác vụ tuần tự mà không làm thay đổi cơ chế tiếp nhận sao lưu, trạng thái đang chạy hoặc rollback.

Trong các bản build kho lưu trữ Omnitron có chứa `1ffcb13c`, `local-stage` trả về
biên nhận cài đặt ngay khi runtime đã niêm phong được cài đặt. `local-sync`
trả về kế hoạch đã chuẩn bị để rà soát. Một tiến trình riêng biệt thu hồi thư mục
build tạm thời. Hãy giữ nguyên giá trị `OMNITRON_DEV_CACHE` khi kiểm tra quá trình dọn dẹp.

Chạy `pnpm exec xec update local-cleanup --status` để xem từng không gian làm việc đã
đăng ký, lần thử xóa gần nhất và bất kỳ lỗi nào, hoặc
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
để kiểm tra và loại bỏ các runtime đã cài đặt không còn được tham chiếu bên dưới
`$OMNITRON_HOME/runtime/releases/` (bảo vệ 5 phiên bản mới nhất, các cây thư mục mới được
truy cập gần đây, và các tham chiếu đang hoạt động/rollback/Docker). Sau khi bị gián đoạn, hãy chạy
`pnpm exec xec update local-cleanup` để tiếp tục. Các commit cục bộ sạch sẽ tái sử dụng một
cây `node_modules` đóng băng đã xác minh dưới khóa `.runtime-build.lock`, và các kiểm tra dung lượng build
tự động phát hiện ổ đĩa nền ảnh đĩa trên macOS (nâng mức sàn dung lượng 1/64, được giới hạn
trong khoảng 1–8 GiB, bằng biến `OMNITRON_DEV_CACHE_RESERVE_MIB`).
Các lệnh con cập nhật Xec hỗ trợ khác còn bao gồm `xec update revalidate`,
`xec update reattest`, `xec update deploy` và `xec update host-auto`. Worker kiểm tra danh tính
của thư mục và khóa build trước khi xóa. Runtime đã cài đặt và biên nhận cập nhật
vẫn khả dụng trong suốt quá trình dọn dẹp.

Bước chuẩn bị ở chế độ chỉ đọc đối với các tác vụ đang chạy. Kế hoạch của nó nêu đích danh
các lượt sao lưu thuộc quyền sở hữu cục bộ mà việc áp dụng bản cập nhật có thể hủy bỏ. Các thao tác khôi phục,
kết quả chưa rõ và các thao tác chưa được xác nhận quyền sở hữu cục bộ vẫn sẽ chặn
quyền tiếp nhận; chúng không bao giờ được coi là đã hủy thành công.

Tình trạng sức khỏe của ứng dụng đã chuẩn bị vẫn là ngưỡng chấp nhận tối thiểu xuyên suốt quá trình
xác minh cuối cùng. Khi chạy `apply`, tình trạng sức khỏe kém hơn sẽ bị từ chối trước khi tiếp nhận hoặc thay đổi tiến trình;
kế hoạch đã rà soát không bị thay thế bằng một đường cơ sở yếu hơn. Riêng việc cải thiện sức khỏe
vẫn giữ nguyên giá trị digest. Các thay đổi khác, bao gồm thế hệ ứng dụng,
cấu hình, vai trò và hạ tầng, vẫn yêu cầu các bước kiểm tra hiện có.
Các bản xem trước hạ tầng khởi động nguội xác thực các thế hệ gateway được giữ lại của bản checkout dự án
và gắn nhãn các trường hợp từ chối bằng các mã `issue` định kiểu
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`peer-unverified`, `peer-unhealthy`), nhờ đó một dịch vụ ngang hàng không khỏe mạnh hoặc chưa được xác minh
sẽ được báo cáo tách biệt với chính gateway.
Điều này không làm cho việc luân phiên worker trở nên tương thích với một kế hoạch trước đó. Xem
[ranh giới triển khai và kích hoạt](./backend-handoff.md#choose-the-update-mechanism).

Ảnh chụp nhanh khởi động lại riêng tư vẫn giữ nguyên toàn bộ digest toàn vẹn của nó. Việc so sánh
ý định khởi động lại chỉ loại trừ dấu thời gian `loadedAt` của dự án, do đó việc tải lại các định nghĩa
giống hệt nhau không làm mất hiệu lực của kế hoạch. Cấu hình, thứ tự khởi chạy, môi trường,
các bản phát hành được chọn và danh tính chủ sở hữu/kiểm kê vẫn được ràng buộc chặt chẽ.

Bước nghiệm thu cuối cùng quan sát các vai trò, ứng dụng, tình trạng sức khỏe, trình theo dõi mã nguồn,
các định nghĩa khởi chạy được giữ lại, Console và các container native trong một giới hạn thời gian chung là 15 phút.
Một quan sát về trạng thái khởi động hoặc sẵn sàng đang chờ rõ ràng có thể hoàn tất trong khoảng thời gian cho phép đó.
Ý định bị thay đổi hoặc quyền sở hữu từ bên ngoài sẽ bị từ chối ngay lập tức. Việc đọc bị mất hoặc
quan sát hết hạn sẽ ghi nhận `recovery-required` mà không tự động loại bỏ một
ứng viên có thể đang khỏe mạnh. Hãy kiểm tra biên nhận và đối soát toàn bộ
trạng thái đang phục vụ, hoặc yêu cầu khôi phục; cả hai thao tác đều không lặp lại một lần khởi động chưa chắc chắn.

Một CLI được build với `af43c7e3` báo cáo thời hạn đã hết trong `details.timeoutMs`.
Khi một hệ thống con cung cấp một quan sát đang chờ, `details.lastObservation`
sẽ xác định giai đoạn, lý do và bất kỳ PID nào được báo cáo. Lý do tương tự cũng xuất hiện trong
`receipt.error` khi bạn kiểm tra bản cập nhật ở chế độ ngoại tuyến. Một quan sát `console`
có thể xác định quá trình xuất bản Console đang chờ. Một quan sát `applications` có thể
nêu tên ứng dụng đang chờ một thế hệ tiến trình mới.

Việc áp dụng digest đã rà soát trước tiên sẽ ghi nhận trạng thái `draining`. Trong các bản build chứa
`d52ccdde`, một kế hoạch có `consolePublication` sẽ cấp phát container nginx mới
trong khi Console và các ứng dụng hiện tại vẫn đang phục vụ. ID native, cổng,
cấu hình và bản build được gắn kết của nó phải khớp với kế hoạch. Biên nhận ghi lại thời điểm
cấp phát bắt đầu và kết thúc trong `consoleAllocation.target`. Ngay khi Console cũ
giải phóng địa chỉ của nó, controller sẽ khởi động chính container đó và đọc
dấu build của nó qua HTTP. Phản hồi Docker bị mất sẽ được đối soát với ID đã ghi nhận.

Trên một máy macOS chạy `d52ccdde`, launchd có thể hoàn tất việc dừng dịch vụ
trong khi container nginx ban đầu của nó vẫn đang giữ tên và cổng của Console. Trong
trường hợp đó, bản cập nhật báo lỗi `The canonical Console belongs to another
allocation` và tạm giữ việc khởi động ứng dụng. Lỗi tương tự cũng có thể chặn quá trình khôi phục
trên bản build này. Hãy kiểm tra ID ban đầu trong `plan.consolePublication.containerId`,
biên nhận cấp phát và bản build đang được phục vụ qua HTTP trước khi lên lịch
khôi phục có sự hỗ trợ của người vận hành. Giữ nguyên container hiện có và cấu hình của nó
cho đến khi danh tính đang phục vụ được xác lập.

Coordinator được build với `d1068168` xác minh container nào đang giữ
tên công khai sau khi tắt có giám sát. Nó giải phóng phiên bản tiền nhiệm đã được rà soát
bằng toàn bộ Docker ID của container đó trước khi khởi động controller được chọn. Nếu Docker làm mất
phản hồi, quá trình khôi phục sẽ quan sát ID đó bằng cùng biên nhận thu hồi. Một
container khác nằm tại tên công khai sẽ chặn thao tác này. Việc kiểm tra lại một lượt cấp phát đã sẵn sàng
vẫn bảo toàn thời điểm đầu tiên nó chuyển sang sẵn sàng.

Khi tiếp nhận, controller sẽ tạm dừng các bản sao lưu mới và có thể hủy các lượt
chưa hoàn tất được liệt kê trong kế hoạch. Một lượt đã hoàn tất trước đó sẽ được quan sát mà không
chạy lại. Sau đó, controller yêu cầu một chứng chỉ khôi phục mới và ý định khởi động lại không đổi
trước khi dừng bất kỳ tiến trình nào. Một lượt sao lưu mới hoặc bản sửa đổi đang hoạt động bị thay đổi
đòi hỏi phải rà soát lại. Controller đang phục vụ công bố
`runtimeRestartAdmissionProtocol: 1` cho giao ước tiếp nhận này.

Trạng thái tạm dừng được bảo toàn qua quá trình thay thế backend: controller mới đọc cùng
biên nhận cập nhật native đó trước khi khôi phục các lịch trình và tiếp nhận các tác vụ sao lưu. Các lịch trình đã lưu
sẽ tiếp tục chạy sau khi trạng thái `accepted`, `rolled-back` hoặc `aborted` được lưu bền vững, ngay cả
khi phản hồi CLI bị mất. Trong khi bị giữ lại, một trình quan sát đơn lẻ theo phạm vi sẽ kiểm tra lại
biên nhận sau một giây. Nó không bao giờ xóa các yêu cầu sao lưu chưa rõ hoặc viết lại
lịch trình của người vận hành. `omnitron backup schedules` báo cáo trạng thái tạm dừng này; trường JSON
`admission` của nó bao gồm digest/giai đoạn cập nhật hoặc lý do `unconfirmed` nếu
bằng chứng bị thiếu hoặc không hợp lệ.

Nếu quá trình tiếp nhận thất bại trước khi tắt, bản cập nhật sẽ giải phóng trạng thái tạm dừng của chính nó và ghi nhận
`aborted`; các ứng dụng tiếp tục chạy mà không cần khởi động lại để rollback. Việc mất xác nhận
giải phóng sẽ để lại trạng thái `draining` trong biên nhận. Việc khôi phục giai đoạn đó chỉ
giải phóng quyền tiếp nhận của chính kế hoạch đó mà không dừng hoặc khôi phục các ứng dụng.
`omnitron backend status` tiếp tục báo cáo mọi hoạt động và các yếu tố chặn khôi phục.

Backend dùng cho rollback cũng phải hỗ trợ khởi động stack đã rà soát, trừ khi mọi stack
đều đã có sẵn bản rà soát bảo toàn hạ tầng được lưu chính xác. Việc cài đặt một ứng viên mới
không tự động bổ sung khả năng này cho runtime trước đó. Đối với một bản cài đặt cũ hơn,
trước tiên hãy kiểm tra quá trình chuyển đổi chỉ dành cho backend bằng lệnh
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Sau khi quá trình chuyển đổi đó được rà soát và kích hoạt, hãy chuẩn bị lại `local-sync`.
Bước chỉ nâng cấp backend sẽ bảo toàn chủ sở hữu và các ứng dụng; kế hoạch cục bộ tiếp theo
sẽ bao gồm việc khởi động lại chúng và giữ lại backend đã nâng cấp để phục vụ rollback cho chủ sở hữu.
Xem [chuyển giao backend](./backend-handoff.md) để biết phạm vi và giao ước khôi phục của nó.

Các trình xác minh theo lập trình nhập `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` hoặc
`runtimeDigestRecord` từ `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` trả về một hàm kiểm tra `assertUnchanged()` cho một bản chụp
hệ thống tệp đã xác minh (`RuntimeArtifact`). Một bản chụp bị thay đổi sẽ làm mất hiệu lực
bằng chứng; nó không phải là sự ủy quyền lâu dài để thực thi hoặc kích hoạt.

## Theo dõi một đợt triển khai {#trace-a-deployment}

Mở **Projects → Deployments** và chọn stack đích. Đối chiếu release ID và bên nhận với thao tác bạn đang theo dõi. Một lượt truyền hoàn tất chỉ xác nhận việc đã gửi tới nơi. Hãy kiểm tra quá trình khởi chạy và tình trạng hoạt động (health) của từng thế hệ (generation) trước khi đóng cửa sổ.

| Giai đoạn | Lệnh và bằng chứng |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` ghi một định nghĩa Pipeline cho bên phát hành đã chọn cùng các commit dự án và framework đã ghim. Hãy xem xét tệp đầu ra trước khi lưu. |
| Kiểm tra | `omnitron pipeline show <id>` đọc một định nghĩa đã lưu, bao gồm cả các giá trị biến môi trường. Hãy giữ kín đầu ra này. Dùng `omnitron pipeline status <runId>` để xem một lượt thực thi. |
| Xác minh bản sao khôi phục | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` xác minh bản sao PostgreSQL và MinIO đã dừng trên các node đã đăng ký. |
| Diễn tập migration | `omnitron stack prepare-rehearsal <project> <stack> <release>` sử dụng lượt chạy xác minh vật lý. Sau đó, `omnitron stack rehearse-migrations <project> <stack> <release>` chạy registry ứng dụng đã rà soát trên bản sao riêng tư đó. |
| Kiểm thử quay lui sau khi ghi | `omnitron stack plan-recovery <project> <stack> <release>` tạo ra một định nghĩa gắn với bản release quay lui, probe commit và node QA. Bước QA của nó chạy `omnitron pipeline qualify-recovery` với trình xác minh và đầu vào đã ghim. |
| Kiểm tra điều kiện tiếp nhận | `omnitron stack check-release <project> <stack> <release>` báo cáo liệu đích đến có chấp nhận bản release này hay không. Hãy xem xét các yếu tố cản trở trước khi dừng bất cứ thứ gì. |

### Khôi phục phản hồi bị thất lạc {#recover-a-lost-reply}

Trước tiên, hãy kiểm tra lượt chạy ban đầu bằng `omnitron pipeline reconcile <runId>`. Quá trình đối soát sẽ đọc các biên nhận (receipt). Chỉ riêng việc thiếu phản hồi không thể cho bạn biết liệu bên nhận đã hành động hay chưa.

- Đối với một bản release đã chọn, **xác nhận các thế hệ đang chạy** bằng `omnitron stack confirm-start <project> <stack>`. Cung cấp `--release`, digest `--manifest` và `--node-id` ban đầu. Lệnh này kiểm tra các ứng dụng đang chạy mà không khởi chạy thêm một bản sao khác.
- Đối với thao tác dừng hoàn toàn, **xác nhận thao tác ban đầu** bằng `omnitron stack confirm-stop <project> <stack>`. Khớp `--operation`, `--source-node` và `--source-host` với thao tác dừng đã được rà soát.
- Đối với một bản cập nhật cục bộ bị gián đoạn, `omnitron runtime update resume-apps <digest> <project> <stack>` xem trước các ứng dụng đã bị bỏ qua sau khi một điều kiện tiên quyết thất bại. Hãy xác minh danh sách được đề xuất trước khi truyền `--review`.

### Kiểm tra quá trình cài đặt bị gián đoạn {#inspect-an-interrupted-installation}

Đối với một giai đoạn thụ động bị gián đoạn, hãy dùng `omnitron fleet rollout inspect-stage-fence <node>` với trình kiểm tra đủ điều kiện. Lệnh quản trị viên Linux tương ứng là `omnitron service inspect-stage-fence`. Lưu giữ kết quả quan sát và xác minh bằng chứng về host cũng như lượt khởi động lại trước khi sử dụng `omnitron fleet rollout recover-stage-fence` hoặc lệnh cục bộ tương ứng `omnitron service recover-stage-fence`.

`omnitron service recover-installation` rà soát một trình cài đặt đã ngừng hoạt động và lease của nó. Chỉ thu hồi lease đã được rà soát trên instance đã đăng ký. Bước nội bộ `omnitron fleet retain-bundles` thuộc về quy trình làm việc được quản lý. Hãy lưu giữ biên nhận của bước này cùng với lượt chạy.

## Vòng đời daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Khởi chạy daemon ở chế độ nền. Tự động phát hiện
`omnitron.config.ts` tại thư mục làm việc hiện tại hoặc bất kỳ
thư mục cha nào.

| Tùy chọn                     | Tác dụng                                                       |
| ---------------------------- | -------------------------------------------------------------- |
| `-c, --config <path>`        | Đường dẫn tường minh tới `omnitron.config.ts`                  |
| `-p, --project <name>`       | Tên dự án ban đầu (mặc định: tự động phát hiện từ CWD)         |
| `-f, --foreground`           | Chạy daemon gắn với terminal hoặc supervisor                   |
| `--no-infra`                 | Bỏ qua việc cấp phát hạ tầng Docker                            |
| `--no-watch`                 | Tắt theo dõi tệp trên toàn daemon                              |
| `--master`                   | Lần chạy đầu: cấu hình làm master trong cluster                |
| `--slave [host:port]`        | Lần chạy đầu: cấu hình làm slave; địa chỉ master là tùy chọn   |
| `--webapp` / `--no-webapp`   | Bật/tắt tự động khởi chạy giao diện console UI                 |

Khởi động ở chế độ foreground sẽ trao quyền điều khiển cho vòng đời daemon chứ không trả về trình xử lý thoát của CLI. Tiến trình tiếp tục phục vụ RPC sau khi khởi tạo; Titan sẽ xử lý việc tắt tiến trình này. Nếu daemon đã đang chạy, một lệnh `up --foreground` khác sẽ báo cáo trạng thái đó và thoát ra mà không khởi chạy bộ điều khiển (controller) thứ hai.

### `omnitron down` {#omnitron-down}

Dừng daemon — dừng một cách tuần tự mọi dự án được quản lý, stack và
container hạ tầng thuộc quyền sở hữu của bản cài đặt độc lập (standalone) này. Hỗ trợ
`--json` toàn cục và trả về mã thoát khác 0 nếu quá trình tắt thất bại hoặc không thể kết nối tới daemon.

### `omnitron release preflight` {#omnitron-release-preflight}

Kiểm tra tính khả dụng của công cụ build, năng lực builder đã cấu hình, các tác vụ đang chạy và đang chờ trong hàng đợi,
cũng như hỗ trợ xuất bản lên shared-store. Hỗ trợ `--json` cho các cổng kiểm soát CI hoặc
pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Liệt kê các tác vụ build của controller, có thể tùy chọn giới hạn trong một `[project]` đã đăng ký.
Hỗ trợ `--json` cho các agent hoặc client CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Đọc thông tin một tác vụ build đơn lẻ theo ID, bao gồm các gate, tiến độ và lỗi gần nhất của nó.
Truyền `--follow` để theo dõi quá trình chuyển đổi pha cho đến khi tác vụ hoàn tất; hỗ trợ
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Hủy một tác vụ build đang xếp hàng hoặc đang thực thi theo ID mà không làm ảnh hưởng đến các slot do
các dự án khác nắm giữ. Hỗ trợ `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Đọc quyết định chấp nhận triển khai cho một stack cục bộ hoặc từ xa bằng cùng
phương thức chỉ đọc như hộp thoại triển khai trên Console. Hỗ trợ `--json` và
trả về mã thoát khác 0 nếu bị từ chối.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: rà soát việc khởi động lại ứng dụng trên cùng owner và các container được giữ lại |
| `--add-application <name>` | Khi dùng cùng `--infrastructure preserve`, rà soát việc thêm một ứng dụng độc lập (không có phụ thuộc khởi động hoặc migration) trên bên nhận có hỗ trợ `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Khi dùng cùng `--infrastructure preserve` và `--deployment-review`, rà soát việc quay lui từ một lần mở rộng đơn ứng dụng |
| `--prepared <digest>` | Kiểm tra lại một nguồn thay thế đã chuẩn bị sẵn chính xác |
| `--recovery-release <id>` | Rà soát một bản release quay lui đã đủ điều kiện ghi trên schema đã migrate |
| `--recovery-run <uuid>` | ID lượt chạy thẩm định gốc (native) cho bản release khôi phục |
| `--recovery-probe <commit>` | Commit Git đầy đủ của application recovery probe đã được thẩm định |
| `--first-write` | Kiểm tra các ứng dụng được giám sát và điều kiện tiếp nhận ghi lần đầu cho một additive migration |
| `--verify-run <uuid>` | Đọc lại một bản sao vật lý đã đóng gốc (native) trong quá trình kiểm tra lần ghi đầu tiên |

### `omnitron ping` {#omnitron-ping}

Kiểm tra xem daemon có phản hồi trên socket của nó hay không. Mã thoát `0` nghĩa là có thể kết nối;
khác 0 nghĩa là daemon đang dừng hoặc không thể kết nối. Hỗ trợ `--json`.

### `omnitron kill` {#omnitron-kill}

Buộc dừng (force-kill) tiến trình daemon cục bộ khi `omnitron down` không phản hồi. Không
thực hiện rút tải (draining) ứng dụng tuần tự; hãy kiểm tra các tiến trình đang chạy và biên nhận của owner
sau đó.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Đăng ký các tiến trình của nền tảng với hệ điều hành. Ở chế độ resident,
owner giữ cho các ứng dụng tiếp tục chạy trong khi guardian độc lập giám sát
backend. Ở chế độ coupled, daemon cũng sở hữu các tiến trình ứng dụng, vì vậy sự cố
của daemon có thể làm gián đoạn chúng. Việc giám sát của hệ điều hành và giám sát ứng dụng có
trách nhiệm tách biệt.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron service install` | Đăng ký giám sát bởi hệ điều hành; chế độ resident yêu cầu backend và owner đã dừng |
| `omnitron service install --prepare` | Chuẩn bị các định nghĩa dịch vụ owner/backend độc lập mà không dừng các tiến trình |
| `omnitron service install --prepare --owner-runtime <sha256>` | Chuẩn bị một phiên bản owner đã cài đặt tách biệt với guardian/backend đã chọn |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Tài khoản dịch vụ Linux chuyên dụng xuất bản bản ghi giám sát đã kiểm tra của mình và giữ lại bản tiền nhiệm. |
| `omnitron service system-pair <action>` | Quản trị viên host rà soát, cài đặt hoặc khởi động cặp systemd chuyên dụng. Thao tác cài đặt và khởi động yêu cầu bản rà soát chính xác. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Đọc cả hai bản xem trước runtime được giữ lại dưới danh tính dịch vụ Linux chuyên dụng. |
| `omnitron service system-transition <operation>` | Giám sát một quá trình chuyển đổi cặp systemd đã rà soát (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`); `--recovery-review` cũng chấp nhận mã SHA-256 của tệp `prepared.json` trước đó khi thay thế một trình vận hành trực tiếp không tương thích đã bị từ chối. |
| `omnitron service uninstall` | Dừng daemon đang được giám sát và gỡ bỏ dịch vụ |
| `omnitron service status` | Cho biết hệ điều hành có đang giám sát hay không và trạng thái báo cáo |

Quá trình chuẩn bị mặc định gán cả hai vai trò cho sealed runtime đã chọn. `--owner-runtime`
chọn một owner khác đã được cài đặt và xác minh thông qua mã SHA-256 đầy đủ của nó. Tệp thực thi gốc (native)
và các năng lực được khai báo của nó phải đáp ứng yêu cầu của backend đã chọn. Hãy cài đặt
với cùng mã hash của owner, mã hash của backend đã chọn và phạm vi dịch vụ sau khi thực hiện
tắt có rà soát. Lặp lại `service install --prepare` trong khi đang dừng để rà soát các vai trò đã cài đặt
khác nhau. Kế hoạch đã lưu vẫn phải thuộc về cùng một instance, thư mục thực thi,
phạm vi và các dịch vụ gốc; môi trường riêng tư đã được xác thực của nó được bảo toàn
chính xác, bao gồm cả các secret không có trong shell hiện tại. Các bản ghi đã lưu không hợp lệ
sẽ khiến quá trình chuẩn bị bị từ chối. Việc cài đặt duy trì đối khớp vai trò nghiêm ngặt dưới khóa thao tác
runtime và yêu cầu các tiến trình đã dừng cùng các dịch vụ gốc ở trạng thái tĩnh; chỉ riêng việc
thiếu PID là không đủ. Quá trình này không tự động dừng dịch vụ, chọn phương án dự phòng hay
nâng cấp năng lực của owner cũ. Các bản cập nhật chỉ dành cho backend sẽ dùng `backend upgrade` và giữ nguyên
owner hiện tại.

| Nền tảng | Phạm vi (`--scope user\|system`) | Nội dung được ghi |
| -------- | ------------------------------ | --------------- |
| macOS | `user` (mặc định cho master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` ở chế độ resident) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` ở chế độ resident) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` ở chế độ resident) |
| Linux | `system` (mặc định cho slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` ở chế độ resident) |

**Khởi động lại chỉ xảy ra khi gặp sự cố (crash-only)**, do đó `up` và `down` vẫn giữ nguyên ý nghĩa
ban đầu. Một lệnh `omnitron down` tuần tự sẽ thoát với mã 0 và giữ nguyên trạng thái dừng; sự cố
sập tiến trình hoặc `SIGKILL` sẽ thoát bất thường và được khởi động lại
(`KeepAlive={SuccessfulExit:false}` trên launchd, `Restart=on-failure`
trên systemd). Việc cài đặt dịch vụ không làm mất đi tác dụng của `down`.

Ở chế độ coupled, supervisor chạy cùng một tệp `daemon-entry.js` mà `omnitron up`
fork ra — một luồng mã daemon duy nhất với hai trình khởi chạy — và điểm vào (entry point) đó
giữ một bộ bảo vệ pid đơn thực thể (single-instance pid guard), vì vậy cả hai không bao giờ có thể cùng
bind.

## SDK phát triển {#development-sdk}

Từ Omnitron 0.4.9, việc khởi chạy hoặc khởi động lại một ứng dụng mã nguồn sẽ làm mới các esbuild context hiện có trước khi chạy. Một bản cài đặt gói đã được sửa chữa sẽ được phân giải lại ngay cả khi các tệp mã nguồn của ứng dụng không thay đổi. CLI và RPC chỉ báo thành công đối với các ứng dụng đã được xác nhận đang trực tuyến; hãy kiểm tra một lần khởi chạy thất bại hoặc đang diễn ra trước khi thử lại.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron sdk init` | Chuẩn bị pnpm hook cho workspace tiêu thụ và lockfile phân phối |
| `omnitron sdk dev [checkout]` | Chọn một SDK cục bộ và theo dõi nó; `--stack <name>` bật tính năng làm mới các ứng dụng cục bộ đang được theo dõi; `--reuse-only <digest>` tái sử dụng một bản build đã xác minh mà không cần build lại |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Build SDK, khởi động một working tree cục bộ đang dừng trên hạ tầng đã được rà soát và tiếp tục theo dõi. Thêm `--no-watch` cho một lần chạy đơn lẻ. |
| `omnitron sdk status [--stack <name>] [--explain]` | Xác minh các import và hiển thị nguồn đang hoạt động. Đối với một stack, so sánh các đầu ra SDK và các generation hiện tại của owner với các biên nhận làm mới đã ghi nhận. `--explain` chạy chẩn đoán ngoại tuyến đối với metadata registry cục bộ, revision/tree của checkout, lockfile/inputs, các phiên bản SDK đã phân giải và `previous.identity` (`device-changed-without-uuid`; các biên nhận macOS mới gắn kết APFS volume UUID + inode) mà không liên hệ tới owner (`admission: "not-checked"`). Hỗ trợ cờ toàn cục `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Xác nhận một lần khởi chạy `preserve` mới (hoặc một thay đổi giới hạn trong `staticCheckoutFiles` đã khai báo) trên một registry SDK đã được chấp nhận và không thay đổi mà không đụng tới các stack khác. |
| `omnitron sdk prepare [checkout] --check` | Kiểm tra xem lựa chọn phát triển tiếp theo có cần một snapshot khôi phục hay không. Bỏ qua `--check` để giữ lại nó trong khi các consumer đang phục vụ. |
| `omnitron sdk reconcile --stack <name> --check` | Kiểm tra một lần khởi chạy SDK đã ghi nhận đối chiếu với owner. Bỏ qua `--check` để xác nhận một lần khởi chạy đã được tiếp nhận. |
| `omnitron sdk adopt --stack <name> --check` | Khi các consumer đã dừng, rà soát các tệp hiện tại. `--review <digest>` chấp nhận trạng thái đã rà soát và giữ lại lần thử chưa chắc chắn trước đó trong lịch sử. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Khôi phục hoặc chuẩn bị một quá trình chuyển đổi registry SDK đóng băng đã rà soát cùng các rollback artifact tường minh (đặt `OMNITRON_SDK_INSPECTION_PNPM` thành đường dẫn tuyệt đối tới binary pnpm khi kiểm tra một dự án cục bộ ngang hàng đang ghim phiên bản pnpm khác) |
| `omnitron sdk vendored` | Khôi phục các bản lưu trữ SDK đã commit và xác minh tính toàn vẹn lockfile, các tệp đã cài đặt và các gói bắc cầu của chúng |
| `omnitron sdk recover [--stack <name>]` | Khôi phục các byte SDK và ràng buộc phụ thuộc đã giữ lại mà không cần build lại hay cài đặt lại |

Mỗi lệnh đều chấp nhận `--project-dir <path>`. Lựa chọn của lập trình viên chỉ có phạm vi cục bộ trên máy.
Trình theo dõi chạy ở foreground của `sdk dev`; việc lưu lựa chọn không tạo ra
trình theo dõi chạy nền. Hãy giữ lệnh đó tiếp tục chạy hoặc chạy lại sau khi thoát.

`recover` yêu cầu một quá trình chuyển đổi đã được giữ lại với quyền sở hữu tệp đã xác minh và các ứng dụng mã nguồn đã dừng. Với `--stack`, lệnh cũng kiểm tra stack cục bộ được chỉ định. Lệnh từ chối ghi đè các chỉnh sửa không liên quan hoặc các đầu ra có quyền sở hữu chưa được ghi nhận trước khi quá trình build hoặc cài đặt bị gián đoạn. Quá trình khôi phục chỉ phục hồi các byte và ràng buộc; nó không khởi động lại ứng dụng hay chứng nhận mức độ sẵn sàng của chúng. Hãy kiểm tra `sdk status` và trạng thái stack đã rà soát trước khi tiếp tục công việc.

Từ Omnitron 0.4.9, `sdk status` cũng xác minh các đầu vào build Turbo hiện tại, trình tạo Node native và các digest đầu ra. Lệnh chỉ báo bản build hiện tại hợp lệ khi chúng khớp với checkpoint build đã lưu. Mã nguồn hoặc phụ thuộc thay đổi, bản build chưa hoàn tất hoặc checkpoint cũ hơn đều yêu cầu `sdk dev` để build lại; thao tác kiểm tra không bao giờ cài đặt, build hoặc khởi động lại ứng dụng.

Đối với một stack đang chạy bản cài đặt registry SDK đã được xác nhận, `sdk status --stack`
cũng xác minh các generation ứng dụng mới được tạo ra bởi một chuỗi các bản cập nhật runtime `local-sync` đã được chấp nhận (sử dụng mốc cơ sở chỉ đọc `registrySdk` do `runtime update prepare` đính kèm khi một `registeredPath` được liên kết phân giải tới `root` vật lý của nó và các generation đang phục vụ, ID owner, ID dừng được giữ lại và danh mục khớp nhau xuyên suốt các bước prepare, admit, restore và accept). `registrySdk` chỉ là bằng chứng mốc cơ sở cho riêng `sdk status --stack` — nó không bao giờ làm thay đổi biên nhận cài đặt hoặc ủy quyền cho việc chọn SDK, khôi phục, đối soát hay di chuyển, và không thể được cấp bởi một kế hoạch bị hủy bỏ, rollback, thao tác dừng/khởi động thông thường, `preservationRenewal` hoặc checkout đã thay đổi. Trong quá trình giữ lại SDK, các dòng tiến trình báo cáo số lượng tệp thông thường, liên kết tượng trưng và MiB logic đã hoàn thành tối đa một lần mỗi 2 giây (và một lần tại `verify`).

Việc theo dõi SDK sử dụng Xec Loader để quan sát hệ thống tệp. Từ Omnitron 0.4.9, các thư mục và tệp dùng chung được theo dõi tuân theo đồ thị tác vụ Turbo; các đầu vào của Turbo quyết định xem một thay đổi có yêu cầu build hay không. Hãy khai báo các đầu vào build trong Turbo, bao gồm cả các bộ sinh mã và cấu hình dùng chung. Các thư mục gốc theo dõi không được hỗ trợ hoặc không giới hạn sẽ tạo ra lỗi tường minh. Các thao tác lưu nguyên tử được phát hiện, các thay đổi được gộp lại, và các chỉnh sửa thực hiện trong khi đang build sẽ được xử lý sau đó. Đầu ra được sinh ra và các phụ thuộc đã cài đặt không kích hoạt vòng lặp build lại. Thao tác hủy sẽ đóng các trình theo dõi và chờ bản build đang chạy hoàn tất ổn định.
Xem [phát triển SDK cục bộ và triển khai registry](./releases.md#local-sdk-development-and-registry-deployments).

## Quản lý dự án {#project-management}

Một *dự án* là một repository chứa nhiều stack được đặt tên. Chỉ cần đăng ký repository một lần; các cấu hình ở thư mục con sẽ đóng góp các stack vào owner đó. Xem [dự án và stack](./projects.md) để biết cách kết hợp và hợp nhất an toàn.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron project add <name> <path>` | Đăng ký một repository một lần |
| `omnitron project configuration list <project>` | Liệt kê các nguồn cấu hình thuộc quyền sở hữu |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Nhập mọi stack nguồn; tùy chọn `--registration` giữ lại namespace cũ hơn |
| `omnitron project configuration detach <project> <name>` | Khôi phục một nguồn đã nhập thành đăng ký độc lập mà không khởi động lại ứng dụng |
| `omnitron project topology` (tùy chọn dự án, `--stack <name>`) | Các phụ thuộc đã cấu hình và cảnh báo độ bao phủ; hỗ trợ cờ toàn cục `--json` |
| `omnitron project list` (bí danh `proj list`) | Liệt kê các dự án đã đăng ký |
| `omnitron project remove <name>` | Hủy đăng ký (không xóa tệp) |
| `omnitron project scan` | Quét quá trình khởi tạo ứng dụng và báo cáo các yêu cầu hạ tầng của chúng |

Bí danh: `omnitron proj` hoạt động tương tự như `omnitron project`.

## Quản lý stack {#stack-management}

*Stack* là một môi trường được đặt tên trong một dự án (các giá trị
thường gặp: `dev`, `staging`, `prod`). Stack giới hạn phạm vi triển khai
và hạ tầng cho một tập con các ứng dụng của dự án.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron stack list [-p project]` (bí danh `stacks list`) | Tất cả các stack trên mọi dự án (lọc bằng `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Tạo một stack mới (`-t, --type local\|remote\|cluster`, mặc định `local`; `-a, --apps` danh sách tên phân tách bằng dấu phẩy hoặc `all`, mặc định `all`) |
| `omnitron stack delete <project> <stack>` | Xóa một stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Trạng thái theo từng ứng dụng trong stack (và tùy chọn chờ xác nhận triển khai từ xa) |
| `omnitron stack progress <project> [stack]` | Quan sát truyền tải từ xa mới nhất theo từng stack, node và ứng dụng, bao gồm ID thao tác và ID bản phát hành (nếu có) |
| `omnitron stack diagnose <project> <stack>` | Kiểm tra điều kiện tiên quyết chỉ đọc và các thay đổi dự kiến trước khi khởi chạy |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Xem trước hoặc xác nhận bởi quản trị viên đối với [các quan sát container được giữ nguyên](#revalidate-local) (`--checkout-restart` kết nối với backend cục bộ trước đó có từ trước khi có tính năng khôi phục sau khi khởi động lại gateway của checkout). Giữ nguyên trạng thái dừng hoặc đang chạy của các ứng dụng như hiện tại. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Xem trước hoặc xác nhận bởi quản trị viên đối với thao tác [tải lại Lua của gateway cục bộ](#reload-local-gateway) trên một stack cây làm việc cục bộ đang chạy với các container được giữ nguyên (`--revalidate` kiểm tra sau khi khởi động lại Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Xem xét thay đổi gateway cục bộ sau khi khởi động nguội mà không khởi chạy ứng dụng.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Tải bản phát hành còn thiếu từ kho lưu trữ đã cấu hình, kiểm tra điều kiện tiếp nhận của đích và chuẩn bị sẵn các tệp lưu trữ trên stack cục bộ hoặc từ xa |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Khởi động stack. Một bản phát hành được chỉ định tường minh sẽ trở thành lựa chọn cục bộ bền vững. Các lần khởi động sau sẽ tái sử dụng lựa chọn đó. Với `--infrastructure preserve`, `--add-application` / `--return-expansion` sẽ áp dụng hoặc đảo ngược việc mở rộng một ứng dụng đơn lẻ. |
| `omnitron stack start <project> <stack> --working-tree` | Khởi động một stack cục bộ đã dừng từ mã nguồn đã đăng ký và xóa lựa chọn bản phát hành của nó. Các stack chỉ dùng bản phát hành sẽ từ chối tùy chọn này. |
| `omnitron stack resume <project> <stack>` | Tiếp tục bản phát hành được giữ lại trên các node trong một lần dừng cụm đã được xác nhận. Kết quả một phần và chưa được xác nhận sẽ thoát với mã khác 0. Kiểm tra từng node trong đầu ra `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Kiểm tra mọi đích với `--dry-run`. Mặc định sẽ dừng cả ứng dụng và container, giữ lại các volume. Thêm `--keep-infrastructure` để dừng ứng dụng trong khi vẫn giữ nguyên container và quyền sở hữu. Sử dụng cùng chế độ và digest đó khi thực thi. |
| `omnitron stack runtime <project> <stack>` | Hiển thị chi tiết runtime (container, cổng kết nối) |

Lệnh dừng bảo trì chỉ dừng ứng dụng cũng vô hiệu hóa việc tự động khôi phục ứng dụng
và giữ nguyên bản phát hành đã chọn. Việc khởi động lại backend hoặc owner sẽ không
tự khởi chạy lại ứng dụng; hãy dùng lệnh `stack start` tường minh. Cả hai chế độ dừng
đều dùng chung quyền hạn, quy trình kiểm duyệt, hàng rào thực thi và biên nhận theo từng node.
Một node từ xa đời cũ không thể xác nhận việc giữ lại sẽ chặn bước chuẩn bị thay vì nhận
phương án dự phòng mang tính phá hủy. Xem [các lệnh dừng stack đã xác nhận](./projects.md#confirmed-stack-stops).

### Sau khi khởi động lại Docker cục bộ {#revalidate-local}

Nếu chính các container đó đã khỏe mạnh trở lại nhưng thế hệ quan sát được
của chúng đã thay đổi, quản trị viên có thể xem xét bằng chứng trên backend đang chạy.
Thao tác này yêu cầu một stack cục bộ đã đăng ký sở hữu hạ tầng của riêng nó, một
phần cấp phát được giữ lại và một phê duyệt khởi chạy bảo toàn hiện có.

```bash
omnitron --json stack revalidate sample dev
```

So sánh dự án, stack, ID container và các thay đổi trong bản xem trước.
Kiểm tra `data.launch` trước khi quyết định có xác nhận hay không.

| Điều gì đã thay đổi? | `data.launch` | Tác dụng của việc xác nhận |
| --- | --- | --- |
| Phê duyệt vẫn khớp | `unchanged` | Phê duyệt khởi chạy đã lưu vẫn còn hiệu lực hiện tại. |
| Chỉ có quan sát gốc khác biệt | `renew` | Omnitron gia hạn phê duyệt bằng quan sát đó. |
| Không thể tái lập lần khởi chạy trước từ bằng chứng mới | `separate-review-required` | Hệ thống giám sát nhận quan sát mới. Lần khởi chạy đã lưu vẫn giữ nguyên không đổi. |

Nếu quá trình khởi động cần một lượt kiểm duyệt riêng, hãy kiểm tra bằng lệnh
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Để xác nhận, hãy truyền chính xác giá trị `data.digest` vào
`omnitron stack revalidate sample dev --review <digest>`. Thao tác này sẽ kiểm tra lại
các container. Một container thay thế hoặc việc thay đổi owner, cấu hình
hay ràng buộc ingress sẽ chặn bước xác nhận. Cả hai bước đều không khởi chạy ứng dụng,
không cấp phát container, không chọn bản phát hành hay chạy migration.

### Tải lại mô-đun Lua của gateway cục bộ {#reload-local-gateway}

Trên một stack cây làm việc cục bộ đang chạy, có quyền sở hữu độc lập với một gateway
container được giữ nguyên, quản trị viên có thể xem xét và tải lại một tệp
`lua/*.lua` hiện có duy nhất (chế độ `0644`) đã thay đổi giữa hai Git commit
40 ký tự phân biệt mà không cần dừng ứng dụng hoặc thay thế container.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Lệnh xem trước đọc cả hai commit từ các đối tượng Git cục bộ, xác minh rằng HEAD, chỉ mục
Git và các tệp được mount trực tiếp đều khớp với `--to`, xác thực bốn điểm mount chỉ đọc
của gateway (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`),
và trả về `operation: "reload"` (hoặc `"adopt"` khi một lần tải lại đã xác nhận trước đó
chỉ đang chờ bộ giám sát đối chiếu) cùng với chuỗi `digest` SHA-256
dài 64 ký tự. Xác nhận bằng `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Thao tác tải lại sẽ kiểm thử cấu hình OpenResty, ghi một biên nhận ý định riêng tư tại
`~/.omnitron/gateway-reloads/<container-id>/checkout.json`, gửi một tín hiệu `HUP`,
chờ các worker thay thế dưới cùng tiến trình master, và chỉ gia hạn phê duyệt khởi động
đã lưu khi `launch` là `renew`. Nếu xác nhận RPC bị mất trong quá trình xác nhận,
CLI sẽ thoát với mã khác 0 kèm `outcome: "unknown"` và không tự động thử lại;
hãy kiểm tra stack và xem trước lại trước khi thực hiện hành động khác.

Đối với một stack cục bộ đã vô hiệu hóa, hãy sử dụng `--retained-stop <uuid>` cùng với lệnh dừng `--keep-infrastructure` đã hoàn tất hiện tại (một lần dừng gateway nguội nơi không có bộ giám sát hạ tầng nào đang hoạt động sẽ đặt `coldGateway: true` trong `stack stop --keep-infrastructure --dry-run` và yêu cầu xác nhận kiểm kê độc lập cùng `--review <digest>` tường minh, đồng thời ghi nhận `retainedGatewaySha256`). `--revalidate` và `--retained-stop` loại trừ lẫn nhau, và `--retained-stop` phải là một UUID v4 chữ thường. Hãy kiểm tra mọi ID container được giữ lại, thời gian khởi động và mã băm Lua. Giữ nguyên các commit và UUID dừng đó khi thêm `--review <digest>`. Cả bản xem trước và xác nhận đều báo cáo `savedStart: null` và `launch: "separate-review-required"`. Các ứng dụng vẫn ở trạng thái dừng. Biên nhận gateway không cấp quyền cho SDK, sao lưu hay migration cơ sở dữ liệu.

### Khởi động lại với hạ tầng được giữ nguyên {#restart-with-preserved-infrastructure}

Đối với bản phát hành được giữ lại, hãy kiểm tra lượt khởi động bảo toàn trước khi thực thi:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Sau khi thực hiện lệnh dừng đã được kiểm duyệt, hãy dùng digest trả về cho chính lượt khởi động đó:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Khởi động bảo toàn kiểm tra lại điều kiện tiếp nhận bản phát hành và bằng chứng hạ tầng gốc.
Thao tác này bỏ qua việc cấp phát, thiết lập, migration, tải lên tài nguyên tĩnh và
cấp phát môi trường; bất kỳ sự không khớp nào cũng sẽ từ chối khởi động. Một thay đổi về runtime hoặc đường dẫn cài đặt
có thể làm mất hiệu lực của digest trước đó, đòi hỏi một lượt kiểm duyệt mới.

`stack stop --keep-infrastructure` chọn chính sách bảo toàn một cách bền vững. Một lệnh
khởi động thông thường hoặc tự động khởi động không thể âm thầm thay thế chính sách này bằng đối chiếu.
Tùy chọn tường minh `--infrastructure reconcile` là một thao tác cấp phát, thiết lập và
migration được kiểm duyệt riêng biệt. Xem [quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership)
để biết ranh giới trách nhiệm.

Trước lần khởi động đầu tiên hoặc sau khi thay đổi môi trường:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Báo cáo tương tự cũng xuất hiện trong mục **Stacks → Diagnose** trên Console. Đầu ra JSON bao gồm
`checkedAt`, `durationMs`, `status`, trường `checks` có cấu trúc và phạm vi `deferred`
tường minh. Mã thoát `0` có nghĩa là các bước kiểm tra điều kiện tiên quyết đã đạt, có thể kèm theo các thao tác tạo/tải xuống dự kiến;
`1` có nghĩa là đã phát hiện yếu tố chặn; `2` có nghĩa là bằng chứng chưa đầy đủ
hoặc yêu cầu thất bại. Một lượt kiểm tra điều kiện tiên quyết thành công không chứng nhận cho quá trình migration cơ sở dữ liệu
hay khởi chạy ứng dụng. Không có thao tác cấp phát hay migration nào được thực hiện.

Các kiểm tra Docker cục bộ bao gồm quyền sở hữu container đã khai báo, thay đổi đặc tả,
tình trạng sức khỏe, tính sẵn sàng của image và named volume, bind mount và xung đột cổng trên host.
Các kiểm tra đối với host đích từ xa vẫn được đánh dấu là chưa đầy đủ một cách tường minh; `infra inspect` và
`node check` cung cấp bằng chứng bổ sung. Cấu hình dự án là cấu hình đã được nạp bởi daemon;
hãy tải lại daemon sau khi chỉnh sửa các tệp cấu hình dự án.

### Chuyển một stack đã dừng sang node đã kiểm duyệt {#move-a-stopped-stack}

| Lệnh | Nội dung thiết lập |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Thu thập các khai báo triển khai khả chuyển trên máy build đủ tiêu chuẩn. |
| `omnitron stack review-host-bindings <project> <stack>` | Đọc cấu hình host công khai và digest của unit cho bản phát hành và bên nhận. |
| `omnitron host-config attest <profile>` và `omnitron host-config receive <ticket>` | Chứng thực cấu hình riêng tư đã cài đặt và cấp quyền cài đặt thụ động ngắn hạn trên máy Linux tiếp nhận. |
| `omnitron stack install-host-configs <project> <stack>` | Cài đặt các cấu hình host đã kiểm duyệt bằng ticket của bên nhận. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Kiểm tra các địa chỉ phụ Monero mainnet đã cấp phát dựa trên một ví bằng các dấu vân tay có muối đọc từ đầu vào chuẩn. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Kiểm duyệt bản phát hành và bên nhận của một stack đã dừng. Truyền digest trả về vào `--review` để ghi nhận vị trí đặt đó (xác nhận khởi chạy bằng `stack confirm-start --journal-run <ids...>`). |

Một quyết định đặt vị trí sẽ xác định đích đến. Hãy xác minh tình trạng runtime và dữ liệu ứng dụng sau khi khởi chạy. [Vòng đời bản phát hành](./releases.md)

## Vòng đời ứng dụng {#app-lifecycle}

`omnitron watch` kiểm soát việc theo dõi mã nguồn cho một ứng dụng. Dùng `omnitron watch status <app>` để kiểm tra đăng ký của ứng dụng (in ra `Source build <state> · attempt <N> · accepted <N|none>` khi có), `omnitron watch suspend <app>` để tạm giữ trong khi tiến trình đang chạy, và `omnitron watch resume <app> <receipt>` để khôi phục đăng ký đó cho các thay đổi sau này.

Các lệnh này nhận tham số `[app]`. Khi không chỉ định ứng dụng, chúng
tác động lên **tất cả** ứng dụng được quản lý.

`start`, `stop` và `restart` chỉ xuất kết quả dạng văn bản và từ chối `--json` cùng
`OMNITRON_OUTPUT=json` trước khi bắt đầu hành động. Dùng `omnitron list --json`
để quan sát có cấu trúc trạng thái ứng dụng thu được.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron start [app]` | Khởi động một ứng dụng theo tên thông qua daemon đang chạy. Lệnh khởi động toàn fleet cũng có thể khởi động một daemon đang dừng. |
| `omnitron stop [app] [-f]` | Dừng các ứng dụng đã chọn. Truyền `--force` để yêu cầu dừng cưỡng bức. |
| `omnitron restart [app]` | Dừng + khởi động |
| `omnitron reload [app]` | Tải lại tuần tự các tiến trình con được giám sát cho một ứng dụng bootstrap theo tên, dừng ở lỗi tiến trình con đầu tiên, thay đổi định danh hoặc hết thời gian chờ kiểm tra sức khỏe 30 giây. Các ứng dụng classic sẽ khởi động lại. Lệnh hàng loạt hiện tại thực hiện khởi động lại toàn bộ. |

Dùng tên ứng dụng đầy đủ như `omnitron start project/test/api` hoặc `omnitron stop project/test/api` để giới hạn yêu cầu trong một nhóm tiến trình. Một ứng dụng đang tồn tại sẽ sử dụng định nghĩa khởi chạy đã đăng ký của nó, kể cả sau khi tải lại dự án. Tên ngắn dùng chung giữa hai stack yêu cầu người vận hành chọn tên đầy đủ. Khi thiếu handle đã đăng ký, start và restart chấp nhận khai báo từ dự án và stack tương ứng của nó. Nếu lệnh khởi động theo tên không thể kết nối tới daemon, nó sẽ thoát với lỗi. Khởi động daemon bằng `omnitron up` cũng có thể khởi động các stack đã cấu hình của nó. Dùng `omnitron stop all` để tác động tới mọi ứng dụng được quản lý. Các thao tác này đòi hỏi một daemon đang phản hồi. Luôn xác nhận trạng thái ứng dụng quan sát được bằng `omnitron list --json` sau khi nhận thông báo daemon không khả dụng hoặc bị rớt kết nối thay vì thử lại một cách mù quáng. Dùng `omnitron down` để tắt daemon một cách tường minh.

Lệnh `stop` theo tên điều khiển nhóm tiến trình hiện tại; nó **không** lưu bền vững
việc loại trừ ứng dụng trong một stack đang bật. Một lần khởi động stack hoặc khôi phục khi khởi động máy sau đó
có thể khởi động lại ứng dụng đó. Không sử dụng biên nhận dừng thành công như một
cam kết rằng cổng hoặc định danh workload vẫn sẵn sàng cho tiến trình thay thế.
`stack stop` ghi nhận ý định bền vững cho **toàn bộ stack**; nó không phải là giải pháp thay thế
cho việc loại trừ một ứng dụng trong khi các ứng dụng cùng cấp vẫn hoạt động.
[Hợp đồng owner theo phạm vi](./backend-handoff.md#owner-compatibility) cung cấp hàng rào
ở tầng thấp hơn, nhưng vòng đời từng ứng dụng công khai hiện chưa cung cấp
đảm bảo đó.

## Thông tin {#information}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron list` (bí danh `ls`) | Một hàng cho mỗi ứng dụng, sau đó một hàng cho mỗi tiến trình trong topology |
| `omnitron status` | Tổng quan toàn daemon (ứng dụng, thời gian hoạt động, leader, hạ tầng) |
| `omnitron config [--json]` | In cấu hình ecosystem đã được phân giải |
| `omnitron init [--force]` | Ghi tệp khởi tạo mẫu vào thư mục hiện tại. Ghi đè cấu hình hiện có yêu cầu xác nhận hoặc dùng `--force` tường minh. |
| `omnitron init --existing --check` | Xem trước các khai báo framework và cấu hình cho một package hoặc workspace hiện có. |
| `omnitron init --existing` | Ghi cấu hình ứng dụng và stack trống để đăng ký. |

Hủy dấu nhắc ghi đè bằng Ctrl+C sẽ giữ nguyên cấu hình hiện có và thoát với mã trạng thái `130`. Thay thế không tương tác yêu cầu `--force`. Từ Omnitron 0.4.15, `--automation`, `--database` và `--service` chọn các năng lực độc lập cho một [project starter](./projects.md#choose-a-project) mới. Đối với workspace hiện có, hãy làm theo [hướng dẫn đăng ký](./projects.md#bring-an-existing-project).

**Cách đọc các hàng con của `omnitron list`.** Mỗi hàng thụt lề là
một mục trong topology tiến trình của ứng dụng, và hai cột của nó cho biết
điều mà một con số đơn lẻ không thể thể hiện.

Một mục pool — mục khai báo `instances > 1` — chạy nhiều
tiến trình và hàng đó in ra một trong các pid của chúng, nên nó cũng in ra
số worker đang chạy: `transform (worker) ×2`. Khi số lượng đó bị
lệch so với giá trị mà topology khai báo, nó hiển thị dưới dạng `×1/2` màu
vàng; `doctor` cũng báo cáo sự sai lệch tương tự như một phát hiện.

`RST` hiển thị `-`, không phải `0`, khi không có gì đếm số lần khởi động lại của hàng đó.
Supervisor lưu bộ đếm khởi động lại cho từng tiến trình con, và một pool không phải là
tiến trình con của supervisor, nên với một hàng pool câu trả lời trung thực là nó
không được theo dõi. `0` sẽ khiến "chưa từng khởi động lại" và "không được đếm"
trông giống hệt nhau.

`UPTIME` là thời gian hoạt động của tiến trình có pid được in ở hàng đó —
không phải của toàn ứng dụng. Một tiến trình con mới khởi động lại một giờ trước trong một ứng dụng
đã chạy một tuần sẽ hiển thị là một giờ.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Lệnh này sử dụng cùng các bộ thu thập có giới hạn như mục **System** trên Console. Một node được chỉ định theo tên sẽ được truy vấn qua mesh đã xác thực. JSON bao gồm mục tiêu, thời gian thu thập, mức độ đầy đủ và toàn bộ snapshot. Kiểm tra `snapshot.unanswered` để xem lỗi của từng bộ thu thập. Mã thoát 1 cho biết kết quả đọc không khả dụng, đã cũ hoặc không đầy đủ, hoặc đồng hồ máy chủ chạy nhanh quá mức. JSON vẫn chứa mọi phép đo thành công.

Một lần khởi động stack cũng trả về kết quả dưới dạng JSON. `outcome: "confirmed"` yêu cầu stack đang chạy, mọi ứng dụng được báo cáo đều trực tuyến và không thiếu hạ tầng hoặc node nào. Phản hồi một phần bao gồm các tài nguyên bị ảnh hưởng và đặt mã thoát 1. Hết thời gian chờ truyền tải sẽ để kết quả ở trạng thái chưa xác nhận. Hãy kiểm tra stack và lịch sử triển khai trước khi lặp lại yêu cầu.

## Giám sát {#monitoring}

Chế độ thường trú sử dụng các dịch vụ owner và backend guardian độc lập. Xem [thay thế backend](./backend-handoff.md#independent-os-supervision) để biết cách chuẩn bị, khôi phục sau sự cố, phạm vi hệ thống và ranh giới lỗi của owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Theo dõi log. Bỏ qua `[app]` để đọc log của chính daemon.

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `-f, --follow` | Truyền trực tiếp các mục log mới |
| `-n, --lines <N>` | Hiển thị N mục gần nhất (mặc định `50`) |
| `-l, --level <lvl>` | Mức độ nghiêm trọng tối thiểu cho `trace`, `debug`, `info`, `warn`, `error` hoặc `fatal`. Dùng `unknown` hoặc mức do ứng dụng định nghĩa để khớp chính xác. |
| `-g, --grep <pattern>` | Lọc theo biểu thức chính quy của thông điệp |
| `--file` | Đọc từ tệp log (tự động dự phòng khi daemon ngoại tuyến) |
| `--node <name-or-id>` | Đọc bản ghi được sao chép từ một node từ xa đã đăng ký; không bao giờ dự phòng sang tệp cục bộ |

Dùng handle ứng dụng đầy đủ cho chẩn đoán trên môi trường production:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` phân giải tên node hoặc tiền tố ID duy nhất thông qua registry và sử dụng
cùng hợp đồng `OmnitronLogs.streamLogs` như Console. `--node` và `--file`
loại trừ lẫn nhau. Bỏ qua `--node` cho máy cục bộ. Đầu ra JSON ghi lại
nguồn và node; kết quả rỗng không chứng minh rằng không có yêu cầu nào xảy ra.

### `omnitron monit` {#omnitron-monit}

Bảng điều khiển terminal tương tác hiển thị trạng thái trực tiếp theo từng tiến trình, CPU, bộ nhớ RSS
và số lần khởi động lại. Nhấn `q` để thoát; từ chối `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Báo cáo sức khỏe tổng hợp của daemon và ứng dụng từ các chỉ báo `titan-health`.
Bỏ qua `[app]` để xem tóm tắt toàn bộ daemon; hỗ trợ `--json` và thoát khác 0
khi trạng thái tổng thể bị suy giảm hoặc không khỏe mạnh.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Ảnh chụp nhanh CPU, bộ nhớ, độ trễ, bộ đếm RPC hiện tại và xác nhận lưu trữ metrics
(`storage.status`). Hỗ trợ `--json`.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--local-postgres-waits` | Kiểm tra tổng hợp thời gian chờ (aggregate waits), bộ đếm bảng, `databaseBytes` toàn cơ sở dữ liệu, kích thước relation (`metrics_samples`, `logs`, `sync_ingested`) và kích thước/số lần quét chỉ mục `metrics_samples` bằng hồ sơ PostgreSQL của control-plane cục bộ |

### `omnitron telemetry reset` {#telemetry-reset}

Quản trị viên có thể đặt lại riêng metrics và log vận hành trong CLI hoặc Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Quản trị viên có thể xem trước dung lượng lịch sử đã chọn bằng `--dry-run` (mặc định). `--scope` chấp nhận `metrics`, `logs` hoặc `both`. `--review` và `--receipt` yêu cầu một UUID v4 viết thường và không thể kết hợp với nhau hoặc với `--dry-run`; các cờ `--scope`, `--review` hoặc `--receipt` trùng lặp và các tham số vị trí dư thừa sẽ bị từ chối. Thao tác đặt lại sẽ xóa vĩnh viễn lịch sử đó cho tất cả ứng dụng trong cơ sở dữ liệu PostgreSQL của controller (`public.metrics_samples` và/hoặc `public.logs`), bao gồm các bản sao đã đồng bộ. Bản ghi kiểm toán, biên nhận đồng bộ, tệp log, bản sao lưu và cơ sở dữ liệu từ xa vẫn còn nguyên vẹn. Các mục đang xếp hàng hoặc mục mới có thể xuất hiện sau khi đặt lại.

Xác nhận một lần bằng `--review <uuid>` trong cùng phiên và phạm vi trong vòng hai phút. Lỗi xác thực trước khi bắt đầu sẽ báo cáo `outcome: "not-started"`. Nếu phản hồi xác nhận bị mất, CLI thoát với mã trạng thái `1` và trả về `{ scope, outcome: "unknown", receiptCommand }`; hãy kiểm tra `--receipt <uuid>` với cùng phạm vi thay vì lặp lại lệnh đặt lại.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Kiểm tra sức khỏe do ứng dụng báo cáo, trạng thái sẵn sàng đã khai báo và tính khả dụng HTTP/TCP.
Một tiến trình đang chạy hoặc HTTP 200 không thể ghi đè một kiểm tra ứng dụng thất bại. Khi không có
tên ứng dụng, lệnh sẽ bao gồm mọi ứng dụng cục bộ và hạ tầng stack đã khai báo.

Dùng `omnitron --json health-check [app]` để nhận cùng báo cáo có cấu trúc. Cả hai
chế độ cho người đọc và JSON đều thoát với mã trạng thái 1 khi bất kỳ kiểm tra nào bị suy giảm hoặc không khỏe mạnh;
đầu ra JSON giữ lại từng kiểm tra riêng lẻ và lý do của chúng.

### `omnitron discover` {#omnitron-discover}

Quét các container Docker cục bộ và các máy chủ SSH đã đăng ký thông qua
`OmnitronDiscovery.scanAll` để phát hiện các tiến trình và container do Omnitron quản lý
chưa được theo dõi trong registry. Hữu ích khi tiếp quản một fleet hiện có.

## Mở rộng quy mô {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Thay đổi kích thước một process pool đã khai báo trong ứng dụng bootstrap đang chạy. Tên tiến trình
là bắt buộc; các ứng dụng classic và tiến trình singleton không thể thay đổi kích thước.
Số lượng phải là một số nguyên an toàn dương. Một pool cố định chấp nhận từ 1 đến
`maxInstances` đã cấu hình (kích thước đã khai báo khi không cấu hình giá trị tối đa).
Một pool tự động giữ nguyên kích thước ban đầu đã khai báo làm giá trị tối thiểu và sử dụng
giá trị tối đa đã cấu hình, hoặc gấp bốn lần kích thước ban đầu khi bị bỏ trống.

Thao tác này thay đổi thành phần runtime cho đến khi khởi động lại. Nó không ghi lại cấu hình
ứng dụng; việc khởi động lại sẽ khôi phục kích thước đã khai báo, và cơ chế tự động mở rộng vẫn
hoạt động. Kết quả báo cáo số lượng quan sát được của pool đã chọn. Đối với các agent,
`omnitron --json scale <app> <count> --process <name>` trả về yêu cầu,
quan sát và `lifetime: "until-restart"`. Nếu một yêu cầu đã gửi bị hết thời gian chờ hoặc
kết quả của nó chưa rõ, hãy kiểm tra pool đó trước khi thử lại.

Owner phải công bố `processPoolResize@1`. Một owner cũ hơn sẽ từ chối yêu cầu
mà không làm thay đổi ứng dụng. Chỉ cập nhật backend sẽ không bổ sung năng lực này
cho một owner đang chạy.

## Chẩn đoán {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Kiểm tra một lượt toàn bộ bản cài đặt, báo cáo các sự cố kèm bằng chứng nhận diện và câu lệnh để khắc phục chúng.

Lệnh này đọc trực tiếp từ cơ sở dữ liệu thay vì thông qua daemon, vì một daemon bị mất schema vẫn có thể phản hồi các RPC hoàn toàn bình thường.

**Những gì lệnh kiểm tra.** `id` của mỗi phát hiện đều bắt đầu bằng khu vực phát sinh nó, do đó bảng sau đây khớp với danh sách được dùng trong đầu ra:

| Khu vực | Nội dung kiểm tra |
| ---- | ---------------- |
| `daemon` | Liệu daemon có phản hồi không, tốc độ phản hồi ra sao, có vừa khởi động lại gần đây không, và có đang tổng hợp metrics không |
| `app` | Các ứng dụng được quản lý cùng các tiến trình con của chúng, và các cổng mà chúng đăng ký so với các cổng thực tế đang phản hồi |
| `disk` | Dung lượng trống trên hệ thống tệp của instance và tình trạng Linux RAID hoặc NVMe. [Kiểm tra cảnh báo lưu trữ](./diagnostics.md#host-storage-health). |
| `infra` | Các container hạ tầng, độ mới của probe gốc (`infra.health-probe`), biên dự phòng dung lượng lưu trữ/MinIO (`infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, `infra.volume-comparison`), các cổng được publish của chúng, và các container bị tách khỏi stack |
| `db` | Khả năng kết nối, các bảng mà daemon cần, các migration đang chờ xử lý, và kích thước/độ phình (bloat) của bảng trên `public.logs` và `public.metrics_samples` (bao gồm tuổi của hàng dữ liệu cũ nhất và hướng dẫn xem trước `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Mã nguồn mới hơn đầu ra bản build, mã nguồn chưa từng được build, và daemon cũ hơn bản build mà nó đang chạy |
| `webapp` | Liệu console có đang được phục vụ hay không và proxy của nó có kết nối được tới daemon hay không |
| `logs` | Một thông điệp chiếm phần lớn các lỗi trong ngày; tình trạng lặp lại chiếm đa số dù không có thông điệp đơn lẻ nào nổi trội; các dòng log bị lưu hai lần; một thao tác bị thử lại không giới hạn |
| `alerts` | Các quy tắc cảnh báo đang bật nhưng biểu thức của chúng không bao giờ có thể kích hoạt |
| `metrics` | Liệu có bất kỳ chỉ số CPU hoặc bộ nhớ nào đang được gửi về hay không |
| `project` | Cấu hình của mọi dự án đã đăng ký, được đọc trực tiếp từ tệp thay vì từ daemon |
| `auth` | Những phương thức RPC nào phản hồi mà không cần thông tin xác thực, và liệu daemon có thể truy cập được từ bên ngoài máy chủ này hay không |
| `doctor` | Một bước kiểm tra tự gặp lỗi trong quá trình thực thi, đảm bảo không bao giờ có khoảng trống bị bỏ qua trong im lặng |

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `--json` | Đầu ra ở định dạng máy có thể đọc (xem bên dưới) |
| `--volumes-only` | Kiểm tra các volume đang được mount theo yêu cầu (nhóm theo dấu vân tay socket, ID thiết bị và ID hệ thống tệp, phát hiện `capacityVaries`) |
| `--compare-volumes <file>` | So sánh các quan sát volume đang được mount hiện tại với một bản chụp JSON `--volumes-only` đã lưu trước đó |

Mã thoát là `1` khi có bất kỳ phát hiện nào ở mức độ nghiêm trọng `error`, vì vậy lệnh này có thể hoạt động như một cổng kiểm soát CI.

**"Không tìm thấy vấn đề" có nghĩa là gì.** Một bước kiểm tra không thể chạy sẽ được báo cáo tách biệt với một bước kiểm tra đã chạy và không phát hiện ra lỗi:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Một cơ sở dữ liệu không thể kết nối sẽ kéo theo năm bước kiểm tra không thể chạy, và một daemon không phản hồi sẽ kéo theo bảy bước. Nếu không có mục đó, một khoảng trống kiểm tra im lặng và một kết quả hoàn toàn sạch sẽ in ra giống hệt nhau, dẫn người vận hành đi theo hai hướng trái ngược nhau.

Trong `--json`, sự phân biệt tương tự được thể hiện qua hai trường:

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

`ok` nghĩa là "không phát hiện lỗi nào"; `complete` nghĩa là "mọi thứ đều đã được kiểm tra". Một cổng kiểm soát chỉ đọc `ok` sẽ không thể phân biệt được một bản cài đặt khỏe mạnh với một bản cài đặt chưa được kiểm tra.

Các phát hiện mang một `id` ổn định — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable`, v.v. Một mục `skipped` sẽ nêu tên id mà bước kiểm tra đó đáng lẽ sẽ dùng để báo cáo, hoặc `prefix.*` nếu một bước kiểm tra có thể báo cáo nhiều id.

`project.config-unloadable` là lỗi rất đáng biết trước khi bạn gặp phải: daemon từ chối khởi động với một cấu hình mà nó không thể nạp, thay vì khởi động mà không có ứng dụng nào, nên phát hiện này chính là điều mà một lệnh `omnitron up` thất bại trong thư mục dự án đó sẽ báo cho bạn biết. Bước kiểm tra này đọc trực tiếp các tệp thay vì hỏi daemon, vì một daemon đang giữ cấu hình được nạp từ nhiều giờ trước không thể cho bạn biết tệp đó đã bị chỉnh sửa kể từ lúc đó hay chưa.

### `omnitron storage roots` {#omnitron-storage-roots}

Xem trước hoặc lưu các định danh hệ thống tệp cục bộ của instance (`device` + `inode`) cho việc đặt trước theo lô dung lượng lưu trữ tùy chọn của controller (có thể khởi tạo qua `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` và `OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Thêm `--native` để nhắm trực tiếp tới máy chủ cục bộ gốc. Xem [Gốc lưu trữ và đặt trước theo lô](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Chẩn đoán chuyên sâu cho một ứng dụng — các service đang mở, phân tích chi tiết bộ nhớ, các yêu cầu đang chờ xử lý.

| Tùy chọn | Tác dụng |
| ------ | ------ |
| `--graph` | Kết xuất đồ thị phụ thuộc DI trực tiếp thay vì bộ nhớ/service |
| `--format <mermaid|dot|json>` | Định dạng đồ thị (mặc định `mermaid`) |
| `--focus <token>` | Giới hạn đồ thị trong một token và bao đóng (closure) của nó |
| `--direction <ancestors|descendants|both>` | Hướng bao đóng (mặc định `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Gọi một phương thức RPC trên ứng dụng được quản lý:

```bash
omnitron exec api users findById u_42
```

Các đối số được phân tích cú pháp dưới dạng JSON khi chúng có cấu trúc giống JSON, nếu không sẽ được xem là chuỗi.

### `omnitron env <app>` {#omnitron-env-app}

Hiển thị các biến môi trường đã phân giải cho một ứng dụng (sau khi gộp các ghi đè ở cấp dự án, stack và từng ứng dụng) với các giá trị secret mặc định được che giấu. Hỗ trợ `--json`.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--reveal` | Hiển thị các giá trị secret ở dạng văn bản thuần (chỉ dành cho `admin`; gọi `OmnitronDaemon.revealEnv` và ghi lại một mục vào nhật ký kiểm toán) |

## Daemon từ xa {#remote-daemons}

Sử dụng cùng các [kiểm tra vai trò và tiến trình](#check-a-running-node) cho cả node cục bộ và node từ xa.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Đăng ký một máy chủ từ xa (cổng mặc định `9700`) |
| `omnitron remote remove <alias>` | Hủy đăng ký |
| `omnitron remote list` | Liệt kê các máy chủ từ xa đã đăng ký |
| `omnitron remote status <alias\|uuid> [--health]` | Kiểm tra các vai trò đang chạy, các quan sát của owner và tiến trình ứng dụng theo alias hoặc UUID node đã đăng ký chính xác (truyền `--health` để bao gồm trạng thái sức khỏe hiện tại của daemon/ứng dụng kèm mã lỗi giới hạn) |

## Vận hành fleet {#fleet-operations}

Tổng hợp trên tất cả các máy chủ từ xa (và daemon cục bộ).

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron fleet status` | Trạng thái trên toàn fleet |
| `omnitron fleet health` | Tình trạng sức khỏe trên toàn fleet |
| `omnitron fleet metrics` | Metrics tổng hợp trên toàn fleet |
| `omnitron fleet list` | Liệt kê các thành viên fleet kèm độ mới của heartbeat và các revision giữ vị trí (placement-hold) đang hoạt động |
| `omnitron fleet drain <member-id> [--apply]` | Xem trước (mặc định) hoặc đặt placement hold đúng điểm cuối (exact-endpoint); các tiến trình đang chạy vẫn tiếp tục hoạt động |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Xem trước hoặc xóa placement hold khi thành viên có heartbeat mới (`<= 30s`) và khớp revision |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Xem trước hoặc xóa placement hold trên một thành viên ngoại tuyến và đánh dấu nó là ngoại tuyến (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Xác minh một pool tài nguyên tĩnh cục bộ đã publish trước đó đối chiếu với các byte yêu cầu và biên nhận đã ghim |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Quan sát trực tiếp quá trình chuyển đổi hệ thống Linux mà không dừng các workload |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Điều khiển hoặc kiểm tra một quá trình chuyển đổi hệ thống Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `status`) |

Đối với một hệ thống Linux đã đăng ký, hãy làm theo [phân phối và chuyển đổi](./cluster.md#linux-system-delivery).
Đối với tài nguyên ứng dụng, xem [dàn dựng và phát hành gateway](./releases.md#prepare-gateway).

## Cluster (bầu chọn leader) {#cluster-leader-election}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron cluster status` | Quyền hạn đã xác nhận, lý do, độ mới của lease, epoch và các thao tác được rào chắn theo người nhận (recipient-fenced). Hỗ trợ `--json` |
| `omnitron cluster step-down` | Giải phóng lease hiện tại với tư cách quản trị viên |

Các thao tác cluster yêu cầu `cluster.enabled: true` trong cấu hình daemon.

## Secrets (mã hóa khi lưu trữ) {#secrets-encrypted-at-rest}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron secret set <key>` | Lưu một secret bằng đầu vào terminal ẩn hoặc stdin |
| `omnitron secret set <key> --stdin` | Đầu vào stdin tường minh cho tự động hóa |
| `omnitron secret get <key>` | Đọc một secret đã giải mã |
| `omnitron secret list` | Liệt kê tất cả các khóa (giá trị được ẩn) |
| `omnitron secret delete <key>` | Xóa một secret |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Tạo mới hoặc xoay vòng một cách nguyên tử tệp `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` bên trong `0700`) từ một vault JSON secret `{ "user", "password" }` cho [kiểm tra sức khỏe JSON-RPC có giới hạn](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` kết nối tới controller cục bộ đang hoạt động đã chọn, thực hiện một lần đọc vault, kiểm tra tính hợp lệ của `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) và các token thông tin xác thực ASCII có thể in được (từ chối `"`, `#`, `\`, và `:` trong `user`), tuần tự hóa các tiến trình ghi đồng thời thông qua một thư mục staging `.{name}.pending` có quyền `0700`, gọi `fsync` trên tệp và thư mục cha, rồi đổi tên nguyên tử thành `health.netrc` vào đúng vị trí. Lệnh này từ chối symlink, hardlink, các tệp không được quản lý, sai mode/UID hoặc kích thước > 4096 byte; một tiến trình ghi bị gián đoạn sẽ để lại `.{name}.pending` chặn các lần đồng bộ mới cho đến khi người vận hành xác minh tiến trình đã thoát và dọn dẹp staging. Hãy mount thư mục cha ở chế độ chỉ đọc vào container thay vì bind trực tiếp tệp đó.

Daemon lưu trữ một envelope đã mã hóa trong kho trạng thái SQLite của nó; tệp `~/.omnitron/secrets.enc` trước đây chỉ là nguồn di chuyển dữ liệu cũ. Một daemon đang chạy nắm quyền ghi vào vault. Một thao tác ghi RPC bị từ chối không bao giờ quay về việc tự thay đổi các tệp của nó.

Bỏ trống giá trị để nhập không hiển thị ký tự (no echo) trong terminal, hoặc truyền vào từ một nguồn an toàn qua stdin. Đầu vào bị giới hạn tối đa 64 KiB; một ký tự LF hoặc CRLF cuối cùng sẽ bị loại bỏ. Đầu vào rỗng và xung đột giữa nguồn đối số vị trí với `--stdin` sẽ bị từ chối. Các giá trị truyền theo vị trí vẫn tương thích nhưng sẽ phát ra cảnh báo vì lịch sử shell và đối số tiến trình có thể làm lộ chúng. `secret get` chủ đích in ra giá trị; chỉ sử dụng khi bạn thực sự muốn có đầu ra đó.

Hãy giữ các tham chiếu trong cấu hình dự án, ví dụ `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Các tham chiếu giúp giới hạn ứng dụng nào được nhận giá trị. Không đặt thông tin xác thực trong tệp mã nguồn, bundle frontend hay đối số dòng lệnh. Việc mã hóa khi lưu trữ không loại bỏ nhu cầu phải bảo vệ cụm mật khẩu (passphrase) của vault, các bản sao lưu trạng thái và tài khoản máy chủ.

Triển khai từ xa gửi cấu hình đã phân giải và môi trường migration qua kênh SSH stdin của Xec, thay vì nhúng thông tin xác thực vào đối số dòng lệnh. Lease triển khai hiện có vẫn rào chắn các thao tác đó. Cấu hình node được hiện thực hóa trong các tệp riêng tư (0600) để ứng dụng có thể khởi động lại độc lập với controller; quản trị viên của máy chủ đó có thể đọc các tệp này. Đầu ra của migration sử dụng bộ che giấu thông tin chẩn đoán dùng chung, nhưng bản thân các ứng dụng vẫn phải tránh tự in ra các giá trị secret. Các migration thất bại hoặc bị gián đoạn không được tự động thử lại: hãy kiểm tra sổ cái (ledger) của chúng trước khi quyết định có chạy lại hay không.

## Triển khai {#deployment}

### Triển khai dự án — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` thực thi một pipeline triển khai một bước đã đăng ký
(được kiểm tra đối chiếu với `OMNITRON_DEPLOYMENT_TARGET` — xem
[Xác minh biên nhận triển khai](./releases.md#deployment-target)) hoặc một quy trình
thay thế bản phát hành bất biến gốc có rà soát:

```bash
# Preview or run a registered project deployment workflow
omnitron deploy sample --stack prod --dry-run
omnitron deploy sample --stack prod --prepare --run-id <uuid>
omnitron deploy sample --stack prod --review <digest> --logs

# Prepare an issuer-built release for remote staging
omnitron deploy sample --stack prod --prepare \
  --build-run <id> --source <path> --release-root <path> [--file-transfer <id>]

# Native reviewed immutable release replacement (with optional additive-migration recovery pins)
omnitron deploy sample --stack prod --release <id> --dry-run
omnitron deploy sample --stack prod --release <id> --review <digest> \
  --wait-healthy 120 \
  [--recovery-release <id> --recovery-run <run-id> --recovery-probe <sha>]
```

Bạn cũng có thể triển khai hoặc hoàn tác một bản phát hành đã dựng trực tiếp qua
`omnitron stack start <project> <stack> --release <id>`. Việc quay lại bản phát hành
trước sử dụng cùng quy trình có rà soát với ID trước đó. Đối với stack cục bộ,
xem [Ghim một stack cục bộ](./releases.md#pin-a-local-stack).

`omnitron deploy app` và `omnitron rollback` được giữ lại dưới dạng lệnh từ chối: chúng thoát
với mã khác 0 mà không làm thay đổi ứng dụng vì đường dẫn theo từng ứng dụng trước đây của chúng
không thể cài đặt phiên bản được yêu cầu hay khôi phục artifact trước đó. Các
RPC mutation tương ứng cũng từ chối trước khi có bất kỳ thay đổi nào về cơ sở dữ liệu hoặc tiến trình.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Dựng artifact của một ứng dụng mà không phân phối hay khởi chạy nó. Để dựng một bản phát hành
kèm các commit mã nguồn, manifest và gate, hãy dùng `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Hiển thị các địa chỉ onion của dịch vụ ẩn Tor cho mọi container Tor trên máy này,
hoặc thu hẹp phạm vi vào một `[project]` và `[stack]` cụ thể. Hỗ trợ cờ toàn cục `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Hạ tầng {#infrastructure}

Quản lý các container hạ tầng (Postgres / Redis / MinIO /
tùy chỉnh) được cấp phát theo `omnitronConfig.infrastructure` của từng ứng dụng.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron infra up` | Cấp phát và khởi chạy tất cả các dịch vụ hạ tầng |
| `omnitron infra down` | Xóa các container thuộc sở hữu của cấu hình độc lập hiện tại và giữ lại volume của chúng. Tùy chọn kế thừa `--volumes` bị từ chối. |
| `omnitron infra status [--stack <project>/<stack>]` (bí danh `infra ps`) | Kiểm tra máy chủ này, hoặc phân giải một stack đã đăng ký và hiển thị các container cục bộ hoặc các quan sát theo từng node từ xa của nó. [Đọc bảng kiểm kê](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Xem nhật ký của một hoặc tất cả các dịch vụ hạ tầng |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Mở shell PostgreSQL của stack cục bộ hoặc chạy SQL một lần. Lệnh trả về mã trạng thái thoát của client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Mở shell Redis của stack cục bộ hoặc thực thi một lệnh Redis trong cơ sở dữ liệu đã chọn. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Với `--stack`, rà soát (`--dry-run`), thực thi (`--review` + `--request-id` sau khi dừng các ứng dụng với `--keep-infrastructure`) hoặc kiểm tra (`--status`) các migration thông qua chủ sở hữu stack đã đăng ký (`OmnitronProject`); thêm `--release <id> --ledger <file>` cho các migration của bản phát hành cục bộ đã chuẩn bị kèm sổ cái theo từng chương trình. Khi không có `--stack` trên một hệ sinh thái độc lập, chạy các script `pnpm run migrate` của workspace theo thứ tự phụ thuộc. Xem [Di trú cơ sở dữ liệu](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Tạo lại các container thuộc sở hữu bằng cách sử dụng lại các volume hiện có của chúng. |

Các thay đổi hạ tầng trực tiếp yêu cầu một cài đặt độc lập. Đối với các dự án khai báo các stack có tên, hãy dùng vòng đời dự án và stack để cấp phát hoặc xóa container. Một node đã ghi danh yêu cầu được tiếp nhận thông qua giao thức vòng đời cụm. Các thao tác container trực tiếp xác minh quyền sở hữu và sử dụng ID Docker được quan sát trước khi xóa.

## Pipelines (tự động hóa Xec) {#pipelines-xec-automation}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron pipeline check <file>` | Kiểm tra tính hợp lệ của định nghĩa JSON và đồ thị phụ thuộc của nó ngoại tuyến |
| `omnitron pipeline list` | Liệt kê tất cả các pipeline |
| `omnitron pipeline show <id>` | Kiểm tra một định nghĩa và phiên bản sửa đổi hiện tại của nó |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Tạo mới một định nghĩa JSON, hoặc thay thế phiên bản sửa đổi đã rà soát của nó mà không ghi đè các chỉnh sửa đồng thời |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Lưu bền vững một yêu cầu đã rà soát ổn định mà không thực thi nó |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Tiếp nhận và khởi chạy một yêu cầu đã chuẩn bị đúng một lần |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Tiếp tục một điểm kiểm tra đã rà soát mà không phát lại các phần việc đã hoàn thành |
| `omnitron pipeline reconcile <runId>` | Kiểm tra các biên nhận khởi chạy từ xa mà không điều phối tác vụ mới |
| `omnitron pipeline run <id> [--params-file <file>]` | Đọc phiên bản sửa đổi hiện tại và gửi nó để thực thi |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Kiểm tra các bước, lần thử, trạng thái, đầu ra được giữ lại và tùy chọn xác minh biên nhận shell |
| `omnitron pipeline cancel <runId>` | Yêu cầu hủy bỏ và chờ quá trình thực thi thuộc sở hữu kết thúc |

Mọi phương thức RPC của pipeline đều yêu cầu quyền `admin`. Các tham số là dữ liệu, không phải nội dung thay thế mã nguồn. Các lần chạy thất bại, bị hủy và bị gián đoạn sẽ tạo ra mã thoát lệnh trạng thái khác 0. Xem [Tự động hóa Xec](./automation.md) để biết các định nghĩa, giới hạn và hành vi khôi phục.

## Sao lưu {#backups}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron backup create [database]` | Sao lưu một cơ sở dữ liệu, hoặc mọi cơ sở dữ liệu của stack được cấp phát cục bộ nếu không truyền tham số |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Ghi lại nội dung object hiện tại của một bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Ghi lại danh tính onion của một stack |
| `omnitron backup full` | Duyệt các cơ sở dữ liệu của stack, các MinIO bucket đã khai báo, khóa Tor và trạng thái daemon trên máy chủ này |
| `omnitron backup list` | Liệt kê các bản sao lưu kèm ID, stack, đích và bucket |
| `omnitron backup restore <id>` | Khôi phục về nguồn gốc đã ghi nhận |
| `omnitron backup schedule <target> <cron>` | Lên lịch cho một cơ sở dữ liệu, tất cả cơ sở dữ liệu (`all`), hoặc một lượt `full` |
| `omnitron backup schedules` | Hiển thị các lịch trình đã cấu hình, kết quả gần nhất và lần chạy tiếp theo |
| `omnitron backup unschedule <target>` | Xóa một lịch trình |

Để loại trừ một cơ sở dữ liệu cục bộ khỏi lượt chạy định kỳ `all` hoặc `full`, hãy cấu hình một
[loại trừ cơ sở dữ liệu theo lịch](./configuration.md#scheduled-database-exclusions)
trên daemon sở hữu lịch trình đó. `omnitron backup schedules` xác định
các cơ sở dữ liệu chỉ khả dụng cho sao lưu thủ công. Đầu ra JSON của lệnh này bao gồm
`scheduledDatabaseExclusions` đã tải và `excludedDatabases` của từng lượt chạy. Lệnh thủ công
`omnitron backup create catalog/dev/cache` vẫn sao lưu cơ sở dữ liệu được chọn.

Sử dụng tên dự án và stack tường minh cho các bản sao lưu tài nguyên. Hạ tầng được giữ lại
trong khi các tiến trình ghi của ứng dụng bị dừng vẫn có thể được định địa chỉ. Daemon xác minh
quyền sở hữu container và sử dụng ID bất biến của nó. Chỉ mục lưu trữ ghi lại
dự án, stack và bucket; thao tác khôi phục sẽ từ chối một nguồn gốc không khả dụng thay vì
chọn một stack khác. Các bản lưu trữ cũ không có siêu dữ liệu nguồn gốc yêu cầu phải có đúng
một đích cục bộ đủ điều kiện. Các bản lưu trữ object cũ trỏ tới bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Việc tạo và khôi phục yêu cầu quyền quản trị viên. Các client CLI và Console dùng chung
hợp đồng Netron `OmnitronBackups`; `createArtifactBackup` chấp nhận
`{ project, stack, kind: 'storage-objects', bucket }` hoặc
`{ project, stack, kind: 'tor-keys' }`.

Một lượt `full` báo cáo độc lập từng đích, bao gồm danh sách bucket chưa khai báo
và các lỗi. Lượt này bao phủ các tài nguyên được cấp phát trên daemon tiếp nhận;
nó không tự động liên hệ với các daemon từ xa. Danh sách MinIO bucket được lấy
từ `buckets` đã khai báo của stack. Thao tác ghi nhận artifact tường minh có thể chỉ định
một bucket khác trên cùng dịch vụ đã được cấp phát đó.

Nội dung object được truyền theo luồng qua pipeline sao lưu dùng chung với mức độ đồng thời giới hạn.
Mỗi tác vụ sở hữu một thư mục thông tin xác thực riêng; thông tin xác thực không xuất hiện trong
các tham số lệnh trên máy chủ. Một snapshot chỉ được công bố sau khi truyền tải và xác thực
bản lưu trữ thành công. Sự thay đổi danh sách trong khi sao chép, tên object không được hỗ trợ và các tên
gây xung đột trên hệ thống tệp khả chuyển sẽ gây ra lỗi tường minh.

Các bản lưu trữ object này bảo toàn dữ liệu byte hiện tại, không lưu lịch sử phiên bản S3, chính sách,
siêu dữ liệu object hay thẻ (tag). Một lượt chạy toàn phần không phải là snapshot nguyên tử xuyên suốt các dịch vụ.
Hãy tạm dừng các tiến trình ghi khi cần tính nhất quán ở mức ứng dụng. Thao tác khôi phục ghi đè
các khóa đã lưu trữ, giữ nguyên các khóa khác và yêu cầu bucket phải tồn tại sẵn. Nếu quá trình khôi phục
bị gián đoạn, hãy đối soát đích đến trước khi cho phép các tiến trình ghi hoạt động trở lại.

Các bản kết xuất cơ sở dữ liệu sử dụng một tệp tạm riêng tư và một thời hạn chung cho tiến trình cục bộ,
quá trình nén, ghi tệp và công bố. Ngân sách truyền tải cơ sở dữ liệu mặc định là
30 phút cho mỗi lần kết xuất hoặc khôi phục. Cấu hình giá trị này trên từng daemon, như mô tả trong
[chính sách sao lưu cơ sở dữ liệu](./configuration.md#database-backup-policy). Đích đến
được tạo độc quyền; một tệp đã tồn tại sẽ không bao giờ bị ghi đè. Nội dung tệp và
thư mục chứa nó được đồng bộ xuống đĩa trước khi xác nhận công bố thành công. Nếu không thể xác nhận việc công bố
hoặc lập chỉ mục, tệp đích hoàn chỉnh vẫn được giữ lại và thông báo lỗi
sẽ nêu rõ tên tệp cùng tình trạng chưa chắc chắn đó. Hãy kiểm tra đường dẫn đó và chỉ mục sao lưu trước khi
lặp lại tác vụ.

Các bản ghi `.meta.json` lịch sử chỉ bị xóa sau khi chỉ mục SQLite xác nhận bền vững
cùng danh tính và siêu dữ liệu đó. Lỗi cơ sở dữ liệu, bản ghi xung đột hoặc
lỗi xóa tệp sẽ giữ lại nguồn để thử lại sau. Cơ chế này bảo vệ chỉ mục;
nó không xác minh rằng bản lưu trữ có thể khôi phục được dữ liệu của ứng dụng.

Các yêu cầu thất bại, bản ghi không đầy đủ và lượt ghi trống đều trả về mã thoát CLI
khác 0. Các thao tác khôi phục và thay đổi lịch trình yêu cầu xác nhận tích cực.
Các lệnh đọc phân biệt giữa dữ liệu chẩn đoán bị thiếu với một chỉ mục trống và vẫn
hiển thị các stack chưa được bao phủ khi chưa có bản sao lưu hoặc lịch trình nào tồn tại. Một lượt chạy theo lịch
đã thất bại trước đó vẫn tiếp tục hiển thị dưới dạng cảnh báo trong truy vấn trạng thái thành công.

`omnitron backup schedules` báo cáo ngân sách truyền tải cơ sở dữ liệu hiệu lực và
`databaseFreshness` (`source: 'postgres-index'`, phân nhóm các cơ sở dữ liệu PostgreSQL cục bộ
đã kiểm kê thành `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, cùng với `unreachableStacks` và `inventoryIncomplete`,
vốn cũng có mặt trong `omnitron backup list`) bên cạnh
các lịch trình và kết quả gần nhất của chúng; `--json` trả về cùng dữ liệu chẩn đoán đó.
Ngân sách hết hạn luôn là một tác vụ thất bại, không bao giờ được coi là sao lưu một phần thành công.
Thao tác khôi phục PostgreSQL bỏ qua các tệp khởi động `psql` cá nhân và dừng lại ngay ở lỗi SQL
đầu tiên. Cả lỗi SQL lẫn quá thời gian chờ đều không hoàn tác các câu lệnh đã áp dụng vào
đích: quá trình khôi phục không phải là một giao dịch đơn lẻ. Hãy giữ các tiến trình ghi ở trạng thái dừng và kiểm tra đích đến trước khi quyết định khôi phục lại hay phục hồi
theo cách khác.

Việc một Docker client cục bộ thoát ra không chứng minh được rằng lệnh chạy bên trong container đã
dừng. Pipeline sẽ báo cáo công tác dọn dẹp chưa được giải quyết thay vì khẳng định đã chấm dứt tiến trình.
Ngân sách cơ sở dữ liệu áp dụng cho từng lần kết xuất hoặc khôi phục PostgreSQL trên daemon này;
các lượt truyền tải S3 và bản lưu trữ Tor có giới hạn riêng. Cơ chế ghi đè theo từng cơ sở dữ liệu và xác minh chấm dứt exec bên trong container chưa được triển khai.

### Kiểm tra và đối soát một tác vụ {#backup-operation-recovery}

**Có từ Omnitron 0.4.13.** Các lệnh này phơi bày hợp đồng tác vụ
`OmnitronBackups` hiện có. Chúng sử dụng cùng biên nhận với controller;
không có sổ đăng ký job CLI riêng biệt.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` liệt kê các lượt thử sao lưu và khôi phục chưa hoàn tất. Khi truyền một UUID đầy đủ, lệnh
sẽ đọc lượt thử đó, bao gồm cả lịch sử trạng thái kết thúc của nó. Việc kiểm tra chỉ có quyền đọc.
Thao tác hủy và đối soát yêu cầu quyền quản trị viên và đúng phiên bản
đã được kiểm tra. Một phiên bản cũ sẽ thất bại mà không tự động lấy phiên bản mới hơn để
lặp lại hành động.

`reconcile` quan sát cùng một lượt thực thi; nó không bao giờ lặp lại một lần kết xuất hoặc khôi phục.
`cancel` yêu cầu chủ sở hữu dừng lượt thử đó và chờ xác nhận trong giới hạn thời gian.
Một lần đối soát thành công có thể trả về một bản sao lưu **thất bại**: điều đó có nghĩa là quá trình thực thi đã dừng
của nó đã được xác nhận, chứ không phải là một bản lưu trữ đã được tạo. Kết quả chưa hoàn tất hoặc không xác định
sẽ trả về mã thoát khác 0 và `BACKUP_OUTCOME_UNCONFIRMED`, kèm theo toàn bộ
biên nhận trong lỗi JSON. Một lượt thử chưa được xem xét vẫn giữ quyền chiếm giữ tài nguyên của nó. Cả hai lệnh đều không nâng cấp
một bản lưu trữ chưa hoàn chỉnh hay tự tạo ra một container ID khi việc tạo container chưa được xác nhận.

Trong một backend được dựng từ `982499fb`, lượt truyền tải cơ sở dữ liệu bị quá hạn sẽ mang
mã `BACKUP_DEADLINE_EXCEEDED`. Hãy đọc trường `state` của nó trước khi hành động. Biên nhận `failed`
xác nhận quá trình thực thi đã kết thúc. Biên nhận `unknown` có nghĩa là thời hạn
đã trôi qua và quá trình thực thi vẫn cần được đối soát. UUID tác vụ liên kết
biên nhận với thông tin chẩn đoán của daemon gồm pha truyền tải và số byte của bản lưu trữ.
Trên các bản dựng cũ hơn, hãy tra cứu lượt chạy theo lịch tương ứng hoặc lỗi daemon
khi biên nhận chỉ báo cáo `BACKUP_FAILED`.

### Xem xét bản sao lưu có trạng thái không xác định {#backup-unknown-review}

**Có từ Omnitron 0.4.13.** Khi quá trình đối soát của executor không thể xác định
kết quả của một bản sao lưu cơ sở dữ liệu, quản trị viên có thể dùng `omnitron backup acknowledge`
để cho phép một bản sao lưu mới mà không khẳng định bản cũ đã thành công, thất bại hay đã dừng:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Lệnh này ghi lại tác nhân đã xác thực, lý do, dấu thời gian và phiên bản đã xem xét
vào biên nhận gốc. Trạng thái của nó vẫn là `unknown`; không có
bằng chứng hoàn tất hay bản lưu trữ được chứng nhận nào. Các bản lưu trữ hiện có và tệp tạm chưa được giải quyết
vẫn được giữ nguyên. ID tác vụ cũ không thể chạy lại. Một ID sao lưu **mới** có thể
chiếm quyền thao tác trên cơ sở dữ liệu, trong khi việc khôi phục và các tác động khác lên tài nguyên đó vẫn bị chặn
cho đến khi quá trình đối soát gốc xác nhận lượt thực thi cũ đã dừng hoặc không còn tồn tại.
Controller sẽ từ chối việc xem xét khi nó vẫn đang sở hữu lượt thử hoặc đang chuẩn bị
bàn giao runtime. `backup operations` vẫn tiếp tục hiển thị các lượt thử không xác định đã được xem xét.

Mã thoát 0 chỉ xác nhận rằng việc xem xét đã được ghi nhận. Sau một phản hồi bị gián đoạn,
hãy kiểm tra biên nhận gốc thay vì lặp lại quyết định với một
phiên bản mới hơn. Thao tác hủy và đối soát vẫn giữ nguyên các bước kiểm tra kết quả riêng của chúng.

Đối với controller có từ trước RPC này, `--offline` sử dụng cùng nhật ký tác vụ.
Nó yêu cầu mọi dịch vụ được quản lý phải được dừng thông qua vòng đời bình thường,
chủ sở hữu đã ghi nhận phải tắt sạch sẽ với bằng chứng tiến trình gốc, và một runtime được chọn
có hỗ trợ xem xét sao lưu. Bản thân lệnh này **không** tự dừng các dịch vụ. Hãy chuẩn bị
cửa sổ bảo trì và phương án hoàn tác trước khi đi theo luồng này; lệnh trực tuyến thông thường
không yêu cầu tắt dịch vụ trên một controller đủ khả năng.

Một khi việc xem xét đã được ghi nhận, quá trình chọn runtime, thay thế backend và phục hồi
sẽ từ chối bất kỳ controller nào không thể bảo toàn lịch sử và giới hạn khôi phục của nó.
Việc hoàn tác bắt buộc phải giữ lại một backend tương thích, ngay cả khi các bản phát hành ứng dụng hoặc
chủ sở hữu thực thi quay về phiên bản trước đó. Đây là một quyết định xét duyệt tiếp nhận,
không phải là sự sửa chữa cho biên nhận thực thi bị thiếu.

Các lịch trình được lưu bền vững qua các lần khởi động lại daemon; chúng không chạy khi daemon đang tắt.
Hoạt động ghi nhận sao lưu, khôi phục và lưu giữ theo lịch đang diễn ra sẽ chặn việc bàn giao backend. Quá trình chuẩn bị
sẽ tạm dừng tiếp nhận lịch trình, và một lần bàn giao bị hủy bỏ sẽ kích hoạt lại các lịch trình đã lưu.

Omnitron 0.4.9 cũng cô lập các tác vụ `OmnitronBackups.deleteBackup`
tường minh. Việc xóa bản lưu trữ diễn ra bất đồng bộ, nên việc xóa tệp lớn không làm nghẽn
RPC hay heartbeat. Quá trình khôi phục và xóa cùng một bản lưu trữ được tuần tự hóa; các bản lưu trữ độc lập
vẫn giữ tính độc lập. Thao tác xóa chỉ được xác nhận sau khi cả các tệp và
mục chỉ mục của nó đều đã bị xóa. Khi gặp lỗi, hãy kiểm tra ID được báo cáo trước khi thử lại:
các tệp có thể đã không còn trong khi chỉ mục vẫn lưu giữ trạng thái dọn dẹp chưa hoàn tất.
Lệnh liệt kê không bao giờ tự động hoàn tất việc xóa đó một cách ngầm định.

## Kubernetes {#kubernetes}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Liệt kê các Kubernetes pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Điều chỉnh quy mô một deployment |

## Các node (máy hạ tầng) {#nodes-infrastructure-machines}

Đăng ký máy vật lý / máy ảo để vận hành toàn fleet và triển khai từ xa. Khác với `remote daemons` — node là các máy đích SSH có thể đang chạy hoặc không chạy daemon.

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron node list` (bí danh `ls`) | Liệt kê các node đã đăng ký và trạng thái kết nối quan sát được gần nhất. `--json` trả về ID đầy đủ trong `data.nodes`. |
| `omnitron node add ...` | Đăng ký một node (xem các cờ bên dưới) |
| `omnitron node update <id> ...` | Cập nhật một node |
| `omnitron node remove <id>` (bí danh `rm`) | Xóa một node |
| `omnitron node check [id]` | Kiểm tra kết nối (tất cả node nếu bỏ trống) |
| `omnitron node ssh-keys` | Liệt kê các khóa SSH khả dụng từ `~/.ssh/` |
| `omnitron node reconcile <node>` | Kiểm tra các metric lịch sử chưa được xác minh; chỉ dành cho quản trị viên |
| `omnitron node alert-drill <node> [--reconnect]` | Đưa vào hàng đợi và xác minh một [sự cố kiểm thử được đánh dấu](./observability.md#alert-drill) từ một worker đã ghi danh. Yêu cầu quyền quản trị viên. |

Sử dụng `omnitron --json node list` cho tự động hóa fleet. Mỗi node bao gồm ID đầy đủ, các endpoint, runtime, thẻ (tag) và trạng thái gần nhất. Trạng thái `null` có nghĩa là controller chưa có quan sát nào. Lệnh tương tự cũng hoạt động với các controller cũ hơn.

Các công cụ trình duyệt và CLI diễn giải kết quả `node-check` thô có thể import `omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` và các kiểu `OmnitronCheck` / `OmnitronFinding` từ `@omnitron-dev/omnitron/node-check`. Nó phân loại mọi quan sát thành `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` để các lỗi timeout SSH hoặc đầu ra sai định dạng không bao giờ bị hiểu nhầm là `not-installed` hoặc `not-running`.

Đối với xác thực bằng khóa SSH, registry của node lưu giữ một tham chiếu tệp hoặc một khóa riêng tư được mã hóa. Khi đọc hoặc chỉnh sửa một node, giao diện sẽ hiển thị **Keep stored key** (Giữ khóa đã lưu) đối với khóa nội tuyến (inline key). Việc thay đổi host, cổng hoặc tài khoản SSH của một node yêu cầu lựa chọn thông tin xác thực một cách tường minh. Các khóa nội tuyến hiện có được chuyển vào vault khi khởi động. Nếu vault không khả dụng, thông tin xác thực gốc sẽ được giữ lại để phục hồi và controller sẽ báo cáo quá trình di chuyển đang chờ xử lý.

`node reconcile` là thao tác chỉ đọc trừ khi có truyền `--restore`. Lệnh này so sánh các mẫu dữ liệu nguồn được lưu giữ với PostgreSQL bằng dấu thời gian gốc, giá trị và các nhãn đã chuẩn hóa. Các mẫu khớp sẽ được tái sử dụng; các mẫu bị thiếu sẽ được khôi phục thông qua giao dịch lưu trữ bền vững của Titan. Nguồn chỉ chấp nhận bằng chứng (proof) sau khi commit đó hoàn tất.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` mặc định là `1` và chấp nhận giá trị từ `1..2000`; mỗi trang chứa tối đa 256 mục và 2 MiB. Đầu ra JSON bao gồm số lượng, các hàng nguồn chưa được giải quyết và một đối tượng `continuation`. Tiếp tục từ `after`, `through` và `epoch` của nó bằng cách dùng `--after`, `--through` và `--epoch`. Sau khi xác nhận (acknowledgement) thất bại, hãy thử lại với cùng con trỏ đó. Việc lặp lại một lần sửa chữa đã hoàn tất sẽ không tạo thêm mẫu mới.

Nguồn phải hỗ trợ giao thức đối soát. Một node cũ hơn không có mục chưa xác minh nào sẽ phản hồi như một thao tác không thực hiện gì (no-op). Đối với node cũ hơn có khoảng trống dữ liệu, hãy chuẩn bị một bản cập nhật tương thích hoặc một maintenance worker đã được rà soát; lệnh này không âm thầm thực thi mã qua SSH. Xem [đối soát lịch sử](./cluster.md#reconcile-historical-metric-receipts).

### Các cờ của `omnitron node add` {#omnitron-node-add-flags}

| Cờ | Bắt buộc | Mặc định |
| -- | -------- | -------- |
| `--name <name>` | có | — |
| `--host <host>` | có | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (hoặc `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Nhắc nhập ẩn trên terminal, hoặc đọc từ pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Với `--ssh-secret-stdin`, terminal tương tác sẽ hiển thị lời nhắc nhập bị che: **Enter** để gửi mật khẩu hoặc passphrase của khóa, và **Ctrl+C** để hủy mà không làm thay đổi node. Dữ liệu từ pipe được đọc cho đến EOF; một ký tự LF/CRLF cuối cùng sẽ bị loại bỏ, trong khi các khoảng trắng vẫn được giữ nguyên. Đầu vào được giới hạn ở 64 KiB. Bí mật (secret) không bao giờ được truyền dưới dạng đối số dòng lệnh.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Với `node update`, bí mật thuộc về phương thức xác thực đã đăng ký của node trừ khi `--ssh-auth` thay đổi nó một cách tường minh. Do đó, một node hiện có dùng xác thực bằng khóa sẽ nhận passphrase của khóa mà không cần lặp lại `--ssh-auth key`.

## Webapp (giao diện Console) {#webapp-console-ui}

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron webapp build` | Build bundle React + Vite |
| `omnitron webapp start [-f]` | Khởi động Console và bật tự động khởi chạy; `-f, --force` thay thế tường minh container thuộc quyền sở hữu của instance này |
| `omnitron webapp stop` | Dừng Console của instance này và tắt tự động khởi chạy |
| `omnitron webapp status` | Đọc trạng thái của container và địa chỉ đã công bố |
| `omnitron webapp open` | Mở Console, tạm thời khởi động nó nếu cần mà không làm thay đổi cấu hình tự động khởi chạy |

Omnitron 0.4.13 cung cấp một vòng đời Console thống nhất cho CLI và daemon. Lệnh `start` sử dụng socket quản trị cục bộ của daemon đang phục vụ cùng các cổng và chính sách công bố đã cấu hình của nó. Lệnh `status` và `stop` kiểm tra Docker một cách độc lập, vì vậy một backend bị lỗi không ngăn cản việc dừng Console của nó. Một bản cập nhật runtime đang hoạt động đã được rà soát sẽ giữ quyền đối với các thay đổi Console cho đến khi biên nhận của nó đạt trạng thái kết thúc. Các thao tác vòng đời cục bộ này sử dụng cơ chế khóa gốc của macOS/Linux.

Cả năm lệnh đều hỗ trợ `--json` toàn cục. Đầu ra của `build` bao gồm `distPath` và `durationMs`; đầu ra của tiến trình con thực hiện build được ghi lại. `start` báo cáo các giá trị quan sát được gồm `running`, `healthy`, `port`, `url` và `autoStart`; `stop` báo cáo `stopped` và `autoStart`. Giá trị `autoStart` là `null` có nghĩa là không có cấu hình daemon đã lưu nào tồn tại để cập nhật. `open` chờ trình khởi chạy trình duyệt của hệ thống và báo cáo `browserOpened` cùng thông tin có phải nó đã khởi động Console trước đó hay không.

Các lỗi vòng đời phân biệt giữa `outcome: "not-started"` (ví dụ: daemon không tồn tại), `"unknown"` (thao tác container thất bại và có thể đã gây ra các thay đổi một phần), và `"applied"` (hành động Console đã hoàn tất, nhưng một bước tiếp theo, chẳng hạn như mở trình duyệt hệ thống, đã thất bại). Kết quả `applied` không phải là một lần rollback. Hãy kiểm tra `omnitron --json webapp status` trước khi thử lại.


## Cơ sở tri thức (MCP) {#knowledge-base-mcp}

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron kb mcp` | Khởi động máy chủ stdio MCP cho các trợ lý AI |
| `omnitron kb index [--full] [--watch]` | Lập chỉ mục lại cơ sở tri thức |
| `omnitron kb status` | Tình trạng sức khỏe và thống kê chỉ mục KB |
| `omnitron kb query <question>` | Kiểm thử một truy vấn đối với KB |

## Mã thoát {#exit-codes}

| Mã | Ý nghĩa |
| -- | ------- |
| `0`  | Thành công |
| `1`  | Lỗi chung (lỗi RPC, lỗi cấu hình, gate hoặc blocker không đạt) |
| `2`  | Không kết nối được tới daemon, `JSON_OUTPUT_UNSUPPORTED`, không khớp checksum của `migrate verify`, hoặc bằng chứng `stack diagnose` / `release status` không đầy đủ |
| `3`  | Xác thực quyền thất bại |
| `130` | Bị ngắt bởi `Ctrl+C` (`SIGINT`) |

Kết hợp với đầu ra `--json`, các mã này đủ để điều khiển bất kỳ pipeline CI hoặc agent nào.

## Mẹo {#tips}

- **`omnitron --json status | jq ...`** — pipe sang jq cho bất kỳ kiểm tra bằng script nào.
- **`omnitron logs my-app -f --grep error`** — thu hẹp theo dõi trên một mẫu lỗi nóng.
- **`omnitron exec my-app users findById '"u_42"'`** — lưu ý chuỗi JSON được đặt trong dấu nháy cho đối số.
- **`omnitron status` trước `up`** — kiểm tra những gì đang chạy giúp tránh khởi động trùng ngoài ý muốn.
- **`omnitron --json`** trong quy trình làm việc của agent — không bao giờ phân tích cú pháp đầu ra có định dạng hiển thị; nó không ổn định.

## Bản phát hành {#releases}

`omnitron release` build và xác minh các artifact từ commit của dự án và runtime. Xem [Bản phát hành và xác minh](./releases.md) để biết các lệnh build, chứng thực (attestation), truyền qua artifact-store và lưu giữ.

Sử dụng `omnitron release status <project>` để xem trạng thái stack hiện tại, khả năng kết nối tới node và số lượng ứng dụng bên cạnh các lần triển khai được ghi nhận gần nhất. `--json` mang theo cùng bằng chứng đó. Mã thoát `2` báo hiệu một câu trả lời chưa đầy đủ, bao gồm trường hợp danh tính bản phát hành hiện tại chưa được báo cáo; không được hiểu nhầm là "chưa có gì được triển khai". `release list` và `show` mô tả các artifact trên controller và lịch sử kiểm toán, không phải là khẳng định rằng các artifact đó hiện đang chạy.

`omnitron release status <project> --inspect-installed` bổ sung một bước kiểm tra chỉ đọc tường minh đối với các tệp lưu trữ (archive) được giữ lại, bootstrap và bản dựng framework được báo cáo của từng stack. Thao tác này không khởi động lại ứng dụng hoặc thay đổi bằng chứng khởi chạy của chúng. Mã SHA-256 và số byte của tệp lưu trữ giúp nhận diện mọi bản phát hành khớp trong catalog; các sửa đổi, kết quả khớp mơ hồ và các backend node không khả dụng vẫn được hiển thị rõ. JSON lưu các kết quả này trong `installed`, tách biệt khỏi biên nhận khởi chạy đã xác minh và lịch sử kiểm toán. Một bootstrap khớp chỉ là kiểm tra một phần, không phải bằng chứng cho toàn bộ mã đã cài đặt hoặc đã nạp. Thao tác này khả dụng cho người xem (viewer) và bị giới hạn bởi các ngưỡng về node, tệp lưu trữ và thời gian.

## Các lệnh vận hành bổ sung {#additional-operational-commands}

| Lệnh | Hành vi và các tùy chọn quan trọng |
| --- | --- |
| `omnitron stack account <project> <stack>` | Chạy công cụ tài khoản của dự án trên một stack từ xa. `--username` tạo một tài khoản và lưu mật khẩu được sinh ra vào vault; `--show` và `--census` kiểm tra tài khoản đó. `--remove` yêu cầu ID tài khoản. Dự án cung cấp mô hình vai trò và phần triển khai công cụ của riêng mình. |
| `omnitron stack maintenance <project> <stack> [action]` | Đọc khóa bảo trì gateway theo mặc định. `on --minutes 15` thiết lập khóa có thời hạn; `off` giải phóng khóa đó. |
| `omnitron remote restart <alias> <app>` | Khởi động lại ứng dụng được chỉ định trên một daemon từ xa đã đăng ký. |
| `omnitron fleet rollout import <runtimes...>` | Tiếp nhận các bản build Linux đã niêm phong dưới tài khoản controller. Các lần nhập giống hệt nhau sẽ tái sử dụng mục danh mục bất biến. |
| `omnitron fleet rollout builds` | Liệt kê các commit trong danh mục, kiến trúc, phiên bản Node và digest. Hỗ trợ `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Lưu một batch và bắt đầu quá trình thẩm định (qualification). `--stage` phân phối các bản build danh mục khớp. `--apply` gửi kế hoạch sau khi mọi node đạt thẩm định. `--wait` theo dõi quá trình thẩm định hoặc kích hoạt. Dùng `--request-id <uuid>` để gửi yêu cầu idempotent. |
| `omnitron fleet rollout apply <id>` | Bắt đầu bản cập nhật backend được quản lý đã rà soát theo thứ tự đã lập kế hoạch. |
| `omnitron fleet rollout status [id]` | Đọc kế hoạch đã lưu và kết quả của từng máy chủ. Dùng `--wait` để theo dõi. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Kiểm tra một kết quả chưa chắc chắn đối chiếu với bằng chứng hiện tại trên node (dùng `--superseded-by` khi đối chiếu với một commit đã niêm phong mới hơn). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Giữ lại các pool tài nguyên tĩnh bất biến qua các bản phát hành trên một node từ xa hoặc cục bộ (`--local`). Xem [Các pool tài nguyên tĩnh bất biến](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Quy trình custodian qua Unix-socket cục bộ để phê duyệt song phương Ed25519 + X25519 cho các ràng buộc hạ tầng kế thừa. Xem [Các ràng buộc hạ tầng được giữ lại](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Kiểm tra các CLI của nhà cung cấp Agent Studio đã cài đặt cục bộ và mức độ sẵn sàng của adapter. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Kết nối một adapter đăng ký cục bộ tới workspace dự án hoặc phòng lập kế hoạch. Xem [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Build và cài đặt Omnitron trên các node đã đăng ký. Bắt đầu với `--dry-run`; `--keep` kiểm soát số phiên bản được giữ lại. Một working tree chưa sạch yêu cầu `--allow-dirty`. |
| `omnitron secret generate <key>` | Sinh một bí mật trong vault mà không in giá trị của nó ra. `--bytes` chấp nhận 16–1024, mặc định 32; `--encoding` chấp nhận base64, base64url hoặc hex. |
| `omnitron secret copy <from> <to>` | Sao chép một giá trị giữa các khóa trong vault mà không in giá trị đó ra. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Sinh cặp mật khẩu RPC và giá trị xác thực bitcoind. Yêu cầu `--user-key` và `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Kiểm tra các dịch vụ trên host từ xa mà không thay đổi chúng. Các bộ chọn lặp lại tùy chọn: `--unit`, `--path`, `--snap`, `--config`. Các khóa cấu hình thông tin xác thực sẽ bị từ chối. |
| `omnitron audit` | Liệt kê các thay đổi của control-plane, mới nhất trước tiên. Lọc với `--action`, `--resource`, `--actor` và `--before`. Tiếp tục một trang với `--before-id <entry-id>`; không kết hợp hai tùy chọn con trỏ này. `--limit` chấp nhận 1–500, mặc định 50. |

Các chế độ dọn dẹp tài khoản thuộc về công cụ của dự án: `--leftovers` thực hiện
kiểm kê, `--leftovers rehearse` xem trước việc gỡ bỏ trong các giao dịch được rollback,
và `--leftovers apply` yêu cầu gỡ bỏ được commit. Hãy kiểm tra kết quả kiểm kê và
chính sách dự án trước khi áp dụng dọn dẹp.

Biên lai kế hoạch fleet hiển thị `backupOperations` của từng đích. CLI và Console
hiển thị ID, bản sửa đổi (revision) và tài nguyên của chúng trước khi áp dụng kế hoạch.
Các bản lưu trữ đã hoàn tất vẫn khả dụng. Một lần thử đã kết thúc không cần hủy;
các lần thử đang hoạt động bị thay đổi hoặc mới yêu cầu rà soát lại. Cơ chế rollback tự động
không có quyền hủy các bản sao lưu được bắt đầu sau khi lập kế hoạch.

## Khôi phục fleet và host ingress {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` yêu cầu node được chọn khôi phục một lần
kích hoạt bundle từ biên lai của nó. Hãy dùng biên lai do thao tác tương ứng tạo ra;
khôi phục không phải là một bản phát hành mới hay một lệnh để triển khai các tệp tùy ý.

`omnitron infra ingress` quản lý ingress thuộc sở hữu của host một cách độc lập với
các stack ứng dụng. Các thao tác theo manifest dùng `expectedGeneration` để kiểm tra
compare-and-swap, nhờ đó một kế hoạch cũ không thể ghi đè trạng thái chủ sở hữu mới hơn:

- `omnitron --json infra ingress configure <host.json>` — thiết lập proxy host bất biến một lần
- `omnitron --json infra ingress status` — đọc các thế hệ (generation) đã cấu hình và quan sát được, `ownerRevisions` và `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — kiểm tra tiếp nhận chỉ đọc (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — staging bất biến + chạy `nginx -t` thực tế (`nativeConfigValidated: true`, trả về `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — xuất bản symlink nguyên tử + xác nhận loopback (hỗ trợ `preparedOwnerRevision` và `takeover` kế thừa ban đầu)
- `omnitron --json infra ingress remove <manifest.json>` — gỡ bỏ một chủ sở hữu `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — rollback một chủ sở hữu bằng `fromGeneration`, `expectedGeneration` và `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — rollback một lần bàn giao origin kế thừa có sequence-1 ban đầu trước khi tenant khác tham gia
- `omnitron --json infra ingress recover` — đối chiếu một nhật ký xuất bản hoặc takeover bị gián đoạn

Xem [Public ingress thuộc sở hữu của host](./infrastructure.md#host-owned-public-ingress) để biết schema manifest và các điều kiện tiên quyết của takeover.

Đối với một cửa sổ bảo trì có kiểm soát, hãy giữ nguyên các domain, TLS và
cổng đặt trước của chủ sở hữu, và dùng `[{ "path": "/", "deny": 503 }]` cho các location của từng route.
Hãy kiểm định và áp dụng trước khi thay đổi các dịch vụ hoặc static mount của nó. HTTPS trả về
`503`, `Retry-After: 60` và `Cache-Control: no-store`; các chủ sở hữu khác vẫn giữ nguyên
route của họ. Giữ lại thế hệ trước đó và bản sửa đổi chủ sở hữu bảo trì cho
`infra ingress restore`. Chỉ mở lưu lượng sau khi các kiểm tra mức độ sẵn sàng riêng tư đạt yêu cầu.
Việc khôi phục ingress chỉ thay đổi định tuyến, không thay đổi tiến trình ứng dụng hay dữ liệu. Trạng thái bảo trì
được duy trì qua các lần khởi động lại daemon cho tới khi có một lần xuất bản hoặc khôi phục tường minh.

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

Xem [Truy cập Console](./access.md) để biết cách nhập mật khẩu, phân trang tài khoản và thay đổi vai trò nguyên tử. Xem [Không gian làm việc SSH](./terminal.md) để biết về host pin được xác minh độc lập, quyền sở hữu phiên và ngắt kết nối bằng `Ctrl+]`.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Ký bản đăng ký (enrollment) đã rà soát trên host commissioning ngoại tuyến. Cung cấp `--key-file` và `--output` để ghi bản đăng ký đã ký công khai. [Khôi phục chủ sở hữu](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Các quyền RPC hiệu lực từ daemon đang chạy |
| `omnitron access users` | Danh bạ tài khoản an toàn, kèm con trỏ tiếp tục |
| `omnitron access create` | Tạo một tài khoản với mật khẩu đọc từ dấu nhắc ẩn hoặc stdin |
| `omnitron access role` | Thay đổi vai trò theo cơ chế compare-and-swap và thu hồi phiên |
| `omnitron access revoke` | Thu hồi các phiên của một tài khoản |
| `omnitron node ssh-key` | Kiểm tra hoặc tin cậy tường minh một dấu vân tay host |
| `omnitron node ssh` | Shell tương tác thông qua Xec |
| `omnitron terminal list` | Liệt kê các phiên thuộc sở hữu của caller này |
| `omnitron terminal close` | Đóng một terminal thuộc quyền sở hữu |

## Không gian làm việc tệp {#file-workspace}

`omnitron files` dùng chung dịch vụ tệp Console có ghi nhật ký kiểm toán. Các lệnh bao gồm `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` và `upload-abort`. Tất cả đều hỗ trợ `--json`; các thao tác thay đổi có kiểm tra sử dụng một `--version` đã quan sát. Đối với một thư mục, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` chọn tường minh một tệp lưu trữ hoặc thư mục được khôi phục; `archive-formats --node <source> --to-node <destination>` thăm dò cặp node. Xem [Không gian làm việc tệp](./files.md) để biết các cờ, ví dụ, quyền sở hữu, giới hạn và khôi phục.

JSON của trạng thái/dừng stack bao gồm một `stopOperation` bền vững với xác nhận theo từng node.
Một phản hồi bị mất được coi là chưa xác nhận, và CLI thoát với trạng thái thất bại cho đến khi mọi node bắt buộc
xác nhận việc dừng. Xem [dừng stack có xác nhận](./projects.md#confirmed-stack-stops)
để biết về việc thử lại, các ràng buộc cấp phát hiện có và điều kiện tiên quyết nâng cấp.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md) — từng thành phần làm gì
- [Daemon](./daemon.md) — `up` / `down` thực sự làm gì
- [Tham chiếu dịch vụ](./services-reference.md) — bề mặt RPC mà mọi lệnh CLI nhắm tới
- [Console](./console.md) — giao diện GUI tương đương
