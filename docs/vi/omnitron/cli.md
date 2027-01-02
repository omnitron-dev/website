---
sidebar_position: 3
id: "vi/omnitron/cli"
slug: "/vi/docs/omnitron/cli"
title: "Tham chiếu CLI"
description: "Tra cứu lệnh theo tác vụ, kiểm tra nội dung mà một bản rà soát cho phép và tìm hướng dẫn vận hành tương ứng."
locale: "vi"
canonicalId: "omnitron/cli"
canonicalSha256: "c270553b3796797a"
---

# Tham chiếu CLI {#cli-reference}

`omnitron <command>` là tệp thực thi duy nhất. Các lệnh quản lý sử dụng Netron RPC
thông qua `~/.omnitron/daemon.sock`. Các lệnh build cục bộ, cấu hình và migration
thực thi ngay trong tiến trình CLI; các migration của ứng dụng có thể chạy mà không cần
daemon đang hoạt động.

Sử dụng `omnitron <group> <command> --help` để kiểm tra các tùy chọn trong bản cài đặt của bạn. Trang này bám sát [phiên bản mã nguồn trong chỉ mục API](../reference/api-index.mdx). Một số lệnh yêu cầu controller mới hơn phiên bản có trong gói đã phát hành.

## Kiểm tra một node đang chạy {#check-a-running-node}

Bắt đầu với các bước kiểm tra chỉ đọc. Thay `edge` bằng một tên trong danh sách.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Điều bạn muốn biết | Nơi cần xem |
| --- | --- |
| Mã nguồn nào đã gửi yêu cầu? | Phiên bản CLI thuộc về máy đang chạy lệnh, ngay cả đối với yêu cầu từ xa. |
| Toàn bộ node đã được cập nhật chưa? | So sánh phiên bản gói và Git commit ở từng hàng backend, owner và guardian. Quá trình chuyển giao backend có thể để các vai trò khác lại ở bản build cũ hơn. |
| Dữ liệu quan sát có còn mới không? | Kiểm tra **Owner RPC**, độ trễ tuổi của quan sát và owner epoch trước khi diễn giải trạng thái tiến trình. |
| Tại sao một ứng dụng đang chạy lại không có PID? | Một nhóm có thể có nhiều tiến trình. Mở rộng cửa sổ terminal và đọc các hàng tiến trình thụt lề để xem tên, trạng thái và PID của chúng. Dấu gạch ngang nghĩa là không có PID nào được cung cấp cho hàng đó. |
| Ứng dụng đã sẵn sàng phục vụ yêu cầu chưa? | Dùng `omnitron stack status <project> <stack>` để xác nhận sức khỏe và bản phát hành. Một tiến trình đang trực tuyến vẫn có thể đang chờ một thành phần phụ thuộc. |

Các peer cũ hơn có thể bỏ qua thông tin phiên bản hoặc tiến trình con. Hãy coi `not reported` là thiếu bằng chứng xác thực. Đối với tự động hóa, hãy gọi `omnitron --json remote status edge` và kiểm tra các vai trò cùng thế hệ ứng dụng được trả về.

## Kiểm tra một stack {#inspect-one-stack}

Chọn một câu hỏi và nhập các tên từ `omnitron stack list`. Công cụ dựng lệnh này
chỉ định dạng các lệnh chỉ đọc. Các tên sẽ chỉ nằm trong trình duyệt của bạn.
Hãy tự chạy lệnh kết quả trên controller mục tiêu.

<StackInspection hydrate="visible" locale="vi" />

Ví dụ, hãy bắt đầu bằng một bản chụp nhanh, sau đó chờ hai lần quan sát khỏe mạnh
liên tiếp của cùng các tiến trình đó. Đổi `reports` và `dev` thành project và stack của bạn.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Tại sao phải chờ hai lần?** Một tiến trình thay thế có thể chuyển sang trực tuyến giữa hai lần quan sát.
CLI kiểm tra thế hệ, PID và số lần khởi động lại của từng tiến trình, cùng với
bằng chứng về bản phát hành, quá trình khởi chạy và hạ tầng. Mọi thay đổi về danh tính
sẽ bắt đầu lại một cặp quan sát mới. Nếu quá thời gian chờ, stack vẫn được giữ nguyên.

Nếu thiếu điều kiện tiên quyết, hãy [kiểm tra các thay đổi dự kiến](#stack-management)
trước khi quyết định khởi động. Đối với quá trình chuyển giao từ xa, hãy đối chiếu thao tác
với [bản ghi triển khai](#trace-a-deployment). Bạn cũng có thể
[kiểm tra cùng phạm vi đó trong Console](./console.md#workspace-and-stack-scope).

## Tùy chọn toàn cục {#global-options}

| Tùy chọn / Biến môi trường                | Tác dụng                                               |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | Đầu ra JSON cho máy đọc; tắt spinner và định dạng màu  |
| `--version`                               | In phiên bản CLI                                       |
| `--help`                                  | Trợ giúp cho từng lệnh                                 |

Các lệnh hỗ trợ `--json` trả về một kết quả `{ "ok": true, "data": ... }`
trên stdout; lỗi sử dụng `{ "ok": false, "error": ... }` trên stderr. Đầu ra cho máy đọc
là một hợp đồng hành động tường minh. Các lệnh không hỗ trợ sẽ từ chối cờ này **trước khi
nạp hoặc thực thi hành động**, với mã thoát `2`, mã lỗi
`JSON_OUTPUT_UNSUPPORTED` và `outcome: "not-started"`; chúng không thực hiện
thao tác rồi mới báo lỗi về đầu ra. Điều này cũng áp dụng cho
`OMNITRON_OUTPUT=json`, các lệnh lồng nhau và các bí danh.

Một lệnh JSON đã khai báo nhưng trả về mà không có kết quả sẽ báo lỗi
`JSON_OUTPUT_CONTRACT_VIOLATION` và `outcome: "unknown"`. Thao tác của nó có thể đã
hoàn tất: hãy kiểm tra trạng thái trước khi thử lại. Các lệnh hữu hạn sẽ xác thực đầu ra
và xả sạch stdout cùng stderr trước khi thoát, nhờ vậy các bản xuất log lớn vẫn trọn vẹn
khi pipe sang tiến trình khác. Hãy kiểm tra cả kết quả JSON lẫn mã thoát.

## Danh mục lệnh {#command-index}

| Nhóm | Lệnh |
| ---- | ---- |
| **Vòng đời daemon** | `up`, `down`, `ping`, `kill` |
| **Cài đặt và thay thế backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Cập nhật runtime cục bộ** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Giám sát hệ điều hành** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Build & phát hành trên controller** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Chấp nhận bản phát hành** | `stack check-release <project> <stack> <id>` |
| **SDK phát triển** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Dự án (Project)** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topology** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Vòng đời ứng dụng & theo dõi** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Thông tin & hệ thống** | `list` (bí danh `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Giám sát** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Mở rộng quy mô** | `scale` |
| **Chẩn đoán & lưu trữ** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Schema cơ sở dữ liệu** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Từ xa (Remote)** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Đội máy (Fleet)** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [Phân phối hệ thống Linux](./cluster.md#linux-system-delivery), [chuẩn bị gateway](./releases.md#prepare-gateway) |
| **Cụm (Cluster)** | `cluster status`, `cluster step-down` |
| **Bí mật (Secrets)** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Triển khai** | `deploy [project]`, `deploy build` |
| **Hạ tầng & ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipeline** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Sao lưu** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Các node** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Quyền truy cập & tệp** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH & Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Cơ sở tri thức** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Không gian làm việc topology {#topology-workspace}

`omnitron topology refresh <project> [stack]` chủ động thu thập các khai báo phụ thuộc
khởi động vào SQLite riêng tư mà không cần khởi chạy ứng dụng. Lệnh này yêu cầu quyền admin,
sử dụng các tiến trình đọc tách biệt có giới hạn và trả về lỗi theo từng ứng dụng trong khi
vẫn giữ lại siêu dữ liệu thành công gần nhất. Quyền đọc đồ thị vẫn khả dụng cho người xem (viewer).
Hãy làm mới sau khi build lại ứng dụng hoặc thành phần phụ thuộc; kiểm tra thời gian nguồn/thu thập và
các cảnh báo độ phủ bằng `project topology` hoặc `topology show`.

Sử dụng `omnitron topology refresh <project> <stack> --release <id>` để đọc các
khai báo của một ứng viên đã chuẩn bị cho một stack cục bộ được sở hữu độc lập.
Quản trị viên có thể thu thập chúng trong khi bản phát hành trước vẫn đang chạy. Xem
[chuẩn bị bản phát hành cục bộ](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` so sánh chính sách
`capacity` đã khai báo của stack với số bản sao đã cấu hình, sẵn sàng và dự kiến, đồng thời
tùy chọn đưa các phần bổ sung đủ điều kiện vào bản nháp topology.

`omnitron topology show <project> <stack>` đọc cấu hình đặt chỗ đã cấu hình, mong muốn và quan sát được.
`export` ghi JSON khả chuyển; `draft <project> <stack> <file>` lưu một
bản nháp có bảo vệ phiên bản; `plan` xác thực bản nháp đó; `apply <project> <stack> <plan-id>`
chấp nhận mục tiêu đó. Việc chấp nhận không làm thay đổi cấu hình thực thi hay chạy
migration. Xem [xem xét topology, quyền hạn và giới hạn](./topology.md).

## Migration cơ sở dữ liệu {#database-migrations}

`omnitron migrate [status|verify|up|down]` mặc định sử dụng `omnitron.migrations.ts`.
`--config` chọn một tệp cấu hình; `--daemon` chỉ định tường minh cơ sở dữ liệu của
daemon. `up --dry-run` chạy xem trước, `up --to NAME` chọn một tiền tố, và
`down --steps N` hoàn tác một hậu tố. `verify` thoát với mã 2 khi tính toàn vẹn
không xác định hoặc không khớp. Chạy trực tiếp `up` và `down` yêu cầu bản cài đặt độc lập. Đối với thay đổi schema trên controller dạng cụm, hãy dùng quy trình backend schema đã được xem xét. Xem [cấu hình và khôi phục migration](./migrations.md).

## Thay thế backend {#backend-replacement}

`backend status --json` báo cáo xem daemon đang chạy có hỗ trợ thực thi thường trú (resident execution) hay không. `backend upgrade <sealed-dist> [--from-check <file>] --check` xác thực bản ứng viên và artifact khôi phục (rollback). Khi không có `--check`, lệnh này chỉ thay thế backend đang chạy ở chế độ thường trú.
`backend abort <checkpoint>` hủy quá trình chuẩn bị trước khi ngừng hoạt động bản cũ;
`backend recover <checkpoint>` từ chối chiếm quyền một backend đang hoạt động không liên quan; lệnh này có thể đối soát bản kế nhiệm đã xác minh khi quá trình công bố lựa chọn khởi động bị gián đoạn.
Truyền `--check` (`omnitron --json backend recover <checkpoint> --check`) để kiểm tra ở chế độ chỉ đọc đối với một quá trình kích hoạt bị gián đoạn trong khi API backend công khai không khả dụng; `--check` không bao giờ cấp quyền điều khiển, ghi biên nhận hay khởi động backend.
Việc thực thi khôi phục đã được rà soát (`--review <sha256>`) yêu cầu một chế độ rõ ràng:
`--certified-source` (không cần checkpoint; dành cho bản cài đặt người dùng được quản lý trên macOS có nguồn chuẩn bị đã khôi phục đã công bố chứng chỉ sẵn sàng rồi thoát dưới trạng thái giữ `unconfirmed`), `--current-state` (không cần checkpoint), hoặc
`--certified-candidate` (yêu cầu cả tham số vị trí `<checkpoint>` và `--check` hoặc `--review <sha256>`). Việc truyền `--review` cùng với tham số vị trí `<checkpoint>` đơn thuần mà không có `--certified-candidate` sẽ bị từ chối để thao tác kiểm tra không vô tình thực thi khôi phục.

`omnitron backend install <sealed-runtime>` sao chép một bản phát hành đã xác minh vào bộ nhớ vĩnh viễn mà không kích hoạt. `omnitron backend installation [--recovery] --json` báo cáo lựa chọn khởi động, quá trình kích hoạt chưa hoàn tất và (khi có `--recovery`) các bản ghi khôi phục. `omnitron backend select <sha256>` chỉ chọn một bản phát hành đã cài đặt khi cả backend và execution owner đều đã dừng. Các bản cài đặt đang chạy sử dụng `backend upgrade`; lệnh này chốt lựa chọn sau khi sẵn sàng và giữ lại bản khôi phục. Trình khởi chạy ổn định nằm tại `$OMNITRON_HOME/runtime/bin/omnitron`.

Trình khởi chạy đi theo CLI đã chọn trong khi vẫn giữ lại bootstrap quản lý riêng biệt cho mục đích khôi phục. Nếu một bản cập nhật trước đó khiến trình khởi chạy vẫn ở bản phát hành cũ hơn, hãy chạy `omnitron backend launcher --json` bằng CLI hiện tại. Thao tác này sẽ xác minh runtime đã cài đặt được chọn và làm mới trình khởi chạy một cách nguyên tử dưới khóa cài đặt. Lệnh này không chọn một backend khác hay khởi động lại dịch vụ hoặc ứng dụng, và sẽ từ chối nếu có quá trình kích hoạt chưa hoàn tất. Các lệnh xem trợ giúp và phiên bản thông thường đọc lựa chọn riêng tư mà không lặp lại toàn bộ quy trình tiếp nhận artifact backend; các thao tác khởi động và chuyển đổi backend vẫn xác minh toàn bộ sealed runtime.

Trước khi lên lịch khởi động lại owner, hãy cài đặt bản ứng viên, sau đó chạy CLI của bản đó đối chiếu với instance.

```sh
omnitron --json backend select <installed-sha256> --check
```

Kết quả sẽ xác định bản phát hành hiện tại, bản phát hành được đề xuất và phạm vi migration;
đầu ra JSON của lệnh cũng báo cáo `directPairRestartProtocol: 1` khi hỗ trợ thay thế nguội trực tiếp A→C và `infrastructure.ownerActions`
(`redeliver` / `inspect-receipt`) đối với các ứng dụng do controller quản lý dưới dạng user-service cần gửi lại bản mới hoặc kiểm tra biên nhận trước khi chuyển đổi owner. Bạn có thể chạy bước kiểm tra này khi các ứng dụng đang trực tuyến. Bước chọn bản sẽ lặp lại các kiểm tra dưới khóa cài đặt sau khi backend và owner đã dừng. Một worker được giám sát độc lập với điều phối cụm bị tắt sẽ so sánh toàn bộ registry migration SQLite của nó ở cả hai bản phát hành. Các controller, worker đã đăng ký và các bản cài đặt không có vai trò quản lý được chứng minh sẽ so sánh cả hai registry. Các migration worker bị thay đổi yêu cầu một bước chuyển đổi dữ liệu riêng. Kiểm tra chọn nguội thành công không đồng nghĩa với khả năng tương thích owner trực tiếp (live owner). Hãy dùng `backend upgrade --check` cho quyết định đó.

Việc rà soát backend nóng (warm backend review) yêu cầu `backendHandoffReviewProtocol: 1` trên controller và guardian. `backend upgrade <sealed-dist> --check --json` báo cáo controller đã rà soát, bản tóm tắt cấu hình (configuration digest) và các lần thử sao lưu chính xác. Việc áp dụng chỉ có thể hủy các lần thử thuộc quyền sở hữu đó thông qua các bản sửa đổi nhật ký (journal revisions) của chúng. Bản ứng viên vẫn xác thực checkpoint đã đóng băng trước khi ngừng hoạt động bản cũ; việc rà soát không công bố chứng chỉ khôi phục. Các kết quả không xác định và các lần thử sao lưu mới sẽ chặn quá trình chuyển đổi. Một lệnh nâng cấp độc lập sẽ thực hiện tiếp nhận mới ngay trong lệnh đó; lệnh `--check` riêng lẻ chỉ là kiểm tra, không phải phê duyệt dài hạn. Các kế hoạch fleet và local-sync vẫn giữ nguyên thẩm quyền đã rà soát xuyên suốt các lần gọi.

Đối với các dịch vụ độc lập được hỗ trợ, `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` ghi lại một kế hoạch chuyển đổi riêng tư. `omnitron backend guardian apply <plan> [--check]` xác thực hoặc áp dụng/tiếp tục kế hoạch đó trong khi vẫn giữ nguyên execution owner và các tiến trình ứng dụng. Bản phát hành backend hiện có sẽ được khôi phục dưới guardian đã cập nhật.

`omnitron backend schema prepare <sealed-runtime>` đọc cơ sở dữ liệu master và lưu một kế hoạch cho các phần bổ sung tương thích đã được rà soát rõ ràng. `omnitron backend schema apply <plan>` áp dụng hoặc tiếp tục kế hoạch đó dưới khóa migration dùng chung. Sau khi rollback, `prepare <sealed-runtime> --from-plan <applied-plan>` gắn chính phần mở rộng đã áp dụng đó vào một bản ứng viên đã sửa lỗi, đồng thời kiểm tra các runtime gốc và lịch sử cơ sở dữ liệu chính xác. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` yêu cầu chính xác kế hoạch đã áp dụng đó cho việc nâng cấp hoặc rollback giữa hai bản phát hành đóng gói (sealed releases) của nó. Các cầu nối cũ (legacy bridges), định nghĩa bị thay đổi, cơ sở dữ liệu ngoài và các chuyển đổi schema cục bộ của node sẽ bị từ chối.

**Từ Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` chấp nhận việc chọn nguội sau khi một phần mở rộng master đã được áp dụng. Lệnh này kiểm tra biên nhận riêng tư đã công bố, các bản phát hành đóng gói gốc, cơ sở dữ liệu thực tế và toàn bộ lịch sử migration. Một bản ứng viên sau đó phải có cây migration của master và node giống hệt với đích của kế hoạch. Lệnh chỉ kiểm tra cơ sở dữ liệu; nó không áp dụng migration cũng không phê duyệt phần mở rộng mới. Việc chọn thực tế vẫn yêu cầu backend và owner đã dừng. `--check` cũng thực hiện rà soát hạ tầng thông thường và có thể từ chối khi còn thao tác khác chưa được giải quyết.

Hãy sử dụng CLI của bản ứng viên cho `backend upgrade --check`. Lệnh này kiểm tra các hợp đồng vòng đời đã khai báo của owner trước khi rút tải (drain) hoặc ủy quyền; một owner không tương thích sẽ yêu cầu chuyển đổi owner theo kế hoạch. `backend status --json` bao gồm `execution.ownerCapabilities` khi backend báo cáo thông tin này.

### Khôi phục sau khi execution-owner gặp sự cố {#recover-after-an-execution-owner-crash}

Việc owner thoát không sạch (unclean exit) có thể khiến các tiến trình ứng dụng vẫn tiếp tục chạy. Một owner mới không thể tiếp quản các handle tiến trình gốc (native process handles) của chúng, và quy trình khởi động thông thường sẽ từ chối biên nhận không sạch trong cùng lần khởi động máy (same-boot). Hãy bảo toàn bằng chứng sự cố và chuẩn bị quy trình rút tải và rollback dành riêng cho node trước khi dừng các ứng dụng còn sống.

Trên macOS dùng launchd, hoặc Linux dùng các dịch vụ hệ thống systemd,
`omnitron backend owner-reconcile prepare <worker-pids>` niêm phong một kế hoạch khôi phục riêng tư. Hãy cung cấp mọi PID của ứng dụng, worker và tiến trình con đã được ghi nhận trước khi xảy ra sự cố dưới dạng danh sách phân tách bằng dấu phẩy, bao gồm cả các tiến trình không phải Node. Kế hoạch này ràng buộc vòng đời tiến trình, phiên khởi động máy chủ, các dịch vụ đã cấu hình, nhật ký controller và biên nhận owner không sạch. Linux cũng ghi lại các cgroup đã cấu hình; macOS ghi lại launchd domain, phiên khởi động gốc (native boot session), các tiến trình con quan sát được và các nhóm tiến trình được giữ lại của chúng. Lệnh này chỉ ghi các bản ghi kế hoạch/niêm phong riêng tư; nó không mở SQLite, không dừng dịch vụ hay gửi tín hiệu tới ứng dụng. Các kế hoạch bị thay đổi hoặc kế hoạch cũ chưa niêm phong đều yêu cầu chuẩn bị lại từ đầu.

Sau khi quá trình rút tải được phê duyệt riêng hoàn tất, `omnitron backend owner-reconcile acknowledge <absolute-plan>` yêu cầu các định danh owner cũ phải đã chết, cả hai dịch vụ đã cấu hình đều đã dừng, các nhóm sở hữu quan sát được phải trống, mọi vòng đời đã ghi nhận đều đã kết thúc và các socket thực thi không còn tồn tại trong kernel. Các quan sát không xác định hoặc không đầy đủ, cấu hình bị thay đổi, nhật ký, phiên khởi động máy hoặc kế hoạch bị thay đổi đều sẽ làm từ chối khôi phục. Chỉ những socket owner cũ đã được chứng minh mới có thể bị xóa. Biên nhận không sạch ban đầu được lưu trữ lại; nó không bao giờ bị sửa đổi để khẳng định là đã tắt máy sạch.

Trên macOS, bằng chứng này bao gồm các định danh được cung cấp, các tiến trình con quan sát được và các nhóm tiến trình được giữ lại. Người dùng launchd thông thường không có cơ chế cô lập tương đương cgroup: một tiến trình đã tách rời và đổi tiến trình cha (reparented) mà chưa từng được ghi nhận trong nhóm đó sẽ không thể được phát hiện một cách đáng tin cậy. Hãy bao gồm cả các tiến trình con được ghi nhận độc lập và kiểm tra quá trình rút tải; đừng coi kết quả tìm kiếm theo tên tiến trình trống là bằng chứng. Các quan sát gốc từ `ps`, `launchctl`, `sysctl` và `lsof` đều phải thành công.

Hàng rào khởi động (boot fence) trên macOS sử dụng `kern.bootsessionuuid`, được chia sẻ với bước kiểm tra vòng đời tiến trình. Chuỗi văn bản `kern.boottime` trước đây có thể bị trôi trong khi cùng một kernel vẫn đang chạy; dấu thời gian thay đổi không bao giờ chứng minh được máy đã khởi động lại. Một biên nhận cũ không sạch cần được đối soát tường minh ngay cả khi nội dung văn bản của nó khác. Một kế hoạch mới sẽ ràng buộc UUID hiện tại đồng thời bảo toàn toàn bộ biên nhận gốc và mã băm của nó. Các kế hoạch cũ dựa trên văn bản thời gian khởi động phải được chuẩn bị lại. Các biên nhận cũ thực sự sạch vẫn đủ điều kiện cho việc khởi động bình thường. Các định danh log-writer cũ hoặc sai định dạng vẫn ở trạng thái chưa xác nhận khi PID của chúng còn sống; thông tin chẩn đoán sẽ giải thích sự không chắc chắn này và quá trình khôi phục chỉ tiếp tục sau khi xác lập được tiến trình gốc đã chết.

Một owner thay thế tương thích sẽ tiêu thụ xác nhận một lần duy nhất dưới khóa kernel trước khi khởi động các ứng dụng. Linux sử dụng `flock`; macOS sử dụng `lockf` gốc của hệ điều hành. Node giữ lại bộ mô tả tệp (file descriptor) đã khóa sau khi tiến trình trợ giúp thoát; khi tiến trình chết, khóa sẽ được giải phóng mà không cần xóa tệp khóa hay tin cậy vào một PID cũ. Một bản ghi tiêu thụ bền vững cũng ngăn chặn việc phát lại (replay) khi bước công bố xác nhận cuối cùng bị lỗi. Các bản ghi riêng tư này bảo vệ khỏi các xung đột tranh chấp (race) vô tình và quá trình khôi phục bị gián đoạn; chúng không phải là chứng thực chống lại một tiến trình khác có cùng UID hệ thống tệp.

Một lần khởi động thất bại yêu cầu một kế hoạch mới và bằng chứng gốc mới. Một runtime cũ hơn không có hợp đồng khôi phục này chỉ có thể được khôi phục sau khi một bản thay thế đã hoàn tất quá trình tắt máy thực sự sạch. Không được cam kết khả năng rollback vô điều kiện về tệp nhị phân cũ sau một sự cố owner khác. Tính năng tự động tiếp quản các tiến trình mồ côi (orphan processes) hiện chưa được triển khai.

Xem [các yêu cầu, chuyển đổi lần đầu và khôi phục](./backend-handoff.md).

## Cập nhật runtime cục bộ {#local-runtime-updates}

`omnitron runtime` phụ trách xác minh artifact native. `omnitron runtime update`
phụ trách quá trình chuyển đổi đã được rà soát đối với cơ chế giám sát cục bộ, Console và các stack đã ghi nhận.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron runtime verify <directory>` | Xác minh các tệp đã niêm phong, liên kết, bit thực thi và khả năng tương thích với máy chủ mà không chạy bản ứng viên |
| `omnitron runtime update prepare <runtime>` | Cài đặt bản ứng viên đã xác minh và ghi nhận bản cài đặt hiện tại, các lựa chọn stack, hạ tầng và kế hoạch khôi phục |
| `omnitron runtime update apply <digest>` | Kiểm tra lại và áp dụng chính xác kế hoạch SHA-256 đó một lần |
| `omnitron runtime update status [digest]` | Đọc biên nhận bền vững ở chế độ ngoại tuyến. Việc cung cấp một digest cũng sẽ kiểm tra bản ứng viên đã cài đặt. |
| `omnitron runtime update reconcile <digest>` | Chấp nhận một bản ứng viên đang phục vụ đã được quan sát đầy đủ mà không dừng, khởi động hoặc phát lại thao tác |
| `omnitron runtime update recover <digest>` | Giải phóng phiên tiếp nhận bị gián đoạn trước khi tắt, hoặc khôi phục và kiểm tra bản cài đặt trước đó sau khi chuyển đổi tiến trình |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Xem trước hoặc tiếp tục các ứng dụng bị hoãn sau khi cập nhật runtime dựa trên digest kế hoạch đã ghi nhận |
| `omnitron runtime update reserve` | Cấp phát trước container Console ứng viên mà không dừng các dịch vụ đang chạy |
| `omnitron runtime update discard` | Giải phóng phần đặt trước container Console chưa sử dụng được ghi nhận bởi thực thể này |

Đặt `OMNITRON_UPDATE_PROGRESS=1` để phát các sự kiện tiến trình phân tách bằng dòng mới trên
stderr trong quá trình chạy `omnitron --json runtime update`. Đối với phạm vi phát triển không thay đổi
trong một bản checkout Omnitron sạch, `pnpm exec xec update local-auto --status`
kiểm tra biên nhận hiện tại và `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
xem trước hoặc áp dụng commit đủ điều kiện tiếp theo thông qua `local-sync` (tái sử dụng
runtime đã cài đặt được xác minh và kế hoạch đã chuẩn bị tương ứng từ một lần chạy
`--dry-run` trước đó khi không có gì thay đổi). Đặt `OMNITRON_DEV_BUILD_ENV` để đưa thêm
các biến môi trường của trình biên dịch vào danh sách cho phép trong các bản build cục bộ có thể tái sử dụng.

Để theo dõi tiến trình trong quá trình cập nhật cục bộ, hãy chạy `omnitron runtime update status`.
Các agent có thể dùng `omnitron --json runtime update status --journal`
để đọc biên nhận ngay cả khi daemon ngừng hoạt động hoặc bản ứng viên không khả dụng.
`receipt.phaseEnteredAt` ghi nhận thời điểm đầu tiên trình cập nhật bước vào mỗi pha.
Để lấy đường dẫn tệp thực thi đã được xác minh, hãy yêu cầu `omnitron --json runtime update status <digest>`.

Chạy Xec từ một bản checkout Omnitron sạch để chuẩn bị bản cập nhật.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Hãy rà soát phạm vi được trả về, các điều kiện sẵn sàng và các giới hạn khôi phục trước khi
áp dụng. `pnpm exec xec update local-sync --review <digest>` thực hiện quá trình
chuyển đổi và có thể khởi động lại các ứng dụng được liệt kê. Kiểm tra
`pnpm exec xec update local-sync --status` sau khi nhận được phản hồi bị gián đoạn; không
lặp lại một thao tác chưa chắc chắn. Nếu bản ứng viên đã đang phục vụ đúng trạng thái
đã rà soát, hãy dùng `pnpm exec xec update local-sync --review <digest> --reconcile`.
Việc khôi phục sử dụng `pnpm exec xec update local-sync --review <digest> --rollback`.
Thư mục bộ nhớ đệm phải là riêng tư đối với người dùng hiện tại. Xec tái sử dụng một runtime
đã được xác minh cho cùng commit và bộ tạo Node native; một bản checkout đã thay đổi yêu cầu
chuẩn bị lại. Trong bản checkout phát triển, công cụ này cũng tự động phát hiện bản release build
cục bộ đã hoàn tất cho đúng commit, nền tảng, kiến trúc và phiên bản Node đó.
Các byte được xác minh cục bộ trước khi sử dụng, không cần build lại, sao chép tệp lưu trữ hay
gửi yêu cầu CI. Một artifact được chọn không hợp lệ sẽ thất bại ở bước xác minh thay vì âm thầm
chuyển sang một bản build khác. Bước chuẩn bị không kích hoạt runtime.

**Từ Omnitron 0.4.13:** bước chuẩn bị trên máy chủ giữ lại bằng chứng hệ thống tệp
cục bộ theo tiến trình cho mục tiêu đã xác minh. Việc tái sử dụng kiểm tra danh tính, quyền hạn,
quyền sở hữu và thời gian thay đổi của từng mục mà không cần đọc lại cùng nội dung đó. Một tệp,
liên kết hoặc manifest bị thay đổi sẽ làm mất hiệu lực bằng chứng này; việc khôi phục các byte cũ không thể phục hồi nó.
Một tiến trình mới hoặc một bản sao tách biệt sẽ thực hiện xác minh độc lập. Một đường dẫn đã tuần tự hóa và
mã SHA-256 không bao giờ cho phép bỏ qua bước xác minh.

Quá trình đóng gói sao chép đồng thời tối đa bốn gói độc lập. Quá trình cài đặt đồng bộ (flush)
đồng thời tối đa 16 tệp thông thường, sau đó đến các thư mục sau các phần tử con của chúng. Mỗi
pha sẽ đợi các thao tác I/O đã tiếp nhận hoàn tất trước khi trả về lỗi, và quá trình cài đặt
chỉ công bố sau khi bước xác minh và đảm bảo tính bền vững thành công. Các giới hạn này giúp giảm
tác vụ tuần tự mà không làm thay đổi quy trình tiếp nhận bản sao lưu, trạng thái đang chạy hoặc rollback.

Trong các bản build kho lưu trữ Omnitron có chứa `1ffcb13c`, `local-stage` trả về
biên nhận cài đặt ngay sau khi runtime đã niêm phong được cài đặt. `local-sync`
trả về kế hoạch đã chuẩn bị để rà soát. Một tiến trình riêng biệt sẽ thu hồi thư mục
build tạm thời. Hãy giữ nguyên `OMNITRON_DEV_CACHE` khi kiểm tra quá trình dọn dẹp.

Chạy `pnpm exec xec update local-cleanup --status` để xem từng workspace đã đăng ký,
lần thử xóa gần nhất và bất kỳ lỗi nào, hoặc chạy
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
để kiểm tra và loại bỏ các runtime đã cài đặt không còn được tham chiếu bên dưới
`$OMNITRON_HOME/runtime/releases/` (bảo vệ 5 phiên bản mới nhất, các cây thư mục
mới được chạm tới gần đây, và các tham chiếu đang hoạt động/rollback/Docker). Sau khi bị gián đoạn, hãy chạy
`pnpm exec xec update local-cleanup` để tiếp tục. Các commit cục bộ sạch tái sử dụng một
cây `node_modules` đóng băng đã được xác minh dưới `.runtime-build.lock`, và các bước kiểm tra dung lượng
build tự động phát hiện các phân vùng nền ảnh đĩa macOS (tăng ngưỡng dung lượng tối thiểu
1/64, giới hạn trong khoảng 1–8 GiB, bằng biến `OMNITRON_DEV_CACHE_RESERVE_MIB`).
Các lệnh con cập nhật Xec hỗ trợ khác cũng bao gồm `xec update revalidate`,
`xec update reattest`, `xec update deploy` (hỗ trợ cả chính sách systemd trên Linux và
user-manager `kind: 'user'`), `xec update host-auto`,
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--dry-run] [--review <digest>]`
(loại bỏ một mục nhật ký `pending: 'prepare'` đã cũ sau một lần cài đặt trực tiếp
được chấp nhận; tuyệt đối không dùng cho một lần áp dụng chưa chắc chắn), `xec update fetch <commit> ... --baseline-catalog <file>`
(tách biệt việc tải xuống tệp lưu trữ khỏi các khóa đọc), và `xec host-operator <commit> ... --user-pair`
(đăng ký một tệp lưu trữ user-manager đã xác minh bên dưới `$OMNITRON_HOME/user-pair-operators/<review>`).
Worker sẽ kiểm tra danh tính của thư mục và khóa build trước khi xóa. Runtime đã cài đặt và biên nhận
cập nhật vẫn khả dụng trong suốt quá trình dọn dẹp.

Quá trình chuẩn bị là chỉ đọc đối với các tác vụ đang chạy. Kế hoạch của nó nêu đích danh các lượt
sao lưu thuộc quyền sở hữu cục bộ mà việc áp dụng bản cập nhật có thể hủy bỏ. Các thao tác khôi phục,
các kết quả không xác định và các thao tác chưa được xác nhận quyền sở hữu cục bộ vẫn chặn
quá trình tiếp nhận; chúng không bao giờ được coi là đã hủy bỏ thành công.

Tình trạng sức khỏe của ứng dụng đã chuẩn bị vẫn là ngưỡng chấp nhận tối thiểu cho đến bước
xác minh cuối cùng. Khi chạy `apply`, tình trạng sức khỏe kém hơn sẽ bị từ chối trước khi tiếp nhận hoặc thay đổi
tiến trình; kế hoạch đã rà soát không bị thay thế bằng một đường cơ sở yếu hơn. Riêng sự cải thiện
về sức khỏe sẽ giữ nguyên digest. Các thay đổi khác, bao gồm thế hệ ứng dụng,
cấu hình, vai trò và hạ tầng, vẫn yêu cầu các bước kiểm tra hiện có.
Các bản xem trước hạ tầng khởi động nguội (cold-start) sẽ xác thực các thế hệ gateway thuộc bản checkout
dự án được giữ lại và gắn nhãn cho các trường hợp từ chối bằng các mã `issue` có kiểu định sẵn
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`peer-unverified`, `peer-unhealthy`), nhờ đó một dịch vụ ngang hàng không khỏe mạnh hoặc chưa được xác minh
được báo cáo tách biệt với chính gateway.
Điều này không làm cho việc luân chuyển worker trở nên tương thích với một kế hoạch trước đó. Xem
[ranh giới triển khai và kích hoạt](./backend-handoff.md#choose-the-update-mechanism).

Ảnh chụp khởi động lại riêng tư vẫn giữ nguyên toàn bộ digest toàn vẹn của nó. Việc so sánh ý định
khởi động lại chỉ loại trừ các dấu thời gian `loadedAt` của dự án, do đó việc tải lại các định nghĩa
giống hệt nhau không làm mất hiệu lực của kế hoạch. Cấu hình, thứ tự khởi chạy, môi trường,
các lựa chọn bản phát hành và danh tính chủ sở hữu/danh mục tài nguyên vẫn được ràng buộc chặt chẽ.

Bước chấp nhận cuối cùng quan sát các vai trò, ứng dụng, tình trạng sức khỏe, các trình theo dõi mã nguồn,
các định nghĩa khởi chạy được giữ lại, Console và các container native trong một giới hạn thời gian 15 phút duy nhất.
Một quan sát về khởi động hoặc mức độ sẵn sàng đang ở trạng thái chờ một cách tường minh có thể ổn định trong
khoảng ngân sách thời gian đó. Ý định bị thay đổi hoặc quyền sở hữu từ bên ngoài sẽ bị từ chối ngay lập tức. Một lượt đọc bị mất hoặc
quan sát hết hạn sẽ ghi nhận `recovery-required` mà không tự động loại bỏ một bản ứng viên
có thể đang khỏe mạnh. Hãy kiểm tra biên nhận và đối chiếu toàn bộ trạng thái đang phục vụ,
hoặc yêu cầu khôi phục; cả hai thao tác đều không lặp lại một lần khởi động chưa chắc chắn.

Một CLI được build với `af43c7e3` báo cáo ngân sách thời gian đã hết hạn trong `details.timeoutMs`.
Khi một phân hệ cung cấp một quan sát đang chờ, `details.lastObservation`
xác định giai đoạn, lý do và bất kỳ PID nào được báo cáo của nó. Lý do tương tự cũng xuất hiện trong
`receipt.error` khi bạn kiểm tra bản cập nhật ở chế độ ngoại tuyến. Một quan sát `console`
có thể xác định một quá trình công bố Console đang chờ. Một quan sát `applications` có thể
nêu tên ứng dụng đang chờ một thế hệ tiến trình mới.

Việc áp dụng digest đã rà soát trước tiên sẽ ghi nhận trạng thái `draining`. Trong các bản build có chứa
`d52ccdde`, một kế hoạch có `consolePublication` sẽ cấp phát container nginx mới
trong khi Console hiện tại và các ứng dụng vẫn đang phục vụ. ID native, cổng,
cấu hình và bản build được gắn (mount) của nó phải khớp với kế hoạch. Biên nhận ghi lại thời điểm
bắt đầu và kết thúc cấp phát trong `consoleAllocation.target`. Ngay khi Console cũ
giải phóng địa chỉ của nó, trình điều khiển sẽ khởi động chính container đó và đọc
dấu bản build (build stamp) của nó qua HTTP. Một phản hồi Docker bị mất sẽ được đối chiếu với ID đã ghi nhận.

Trên một thực thể macOS đang chạy `d52ccdde`, launchd có thể hoàn tất việc dừng dịch vụ
trong khi container nginx gốc của nó vẫn đang giữ tên và cổng của Console. Trong
trường hợp đó, bản cập nhật báo lỗi `The canonical Console belongs to another
allocation` và giữ lại quá trình khởi động ứng dụng. Lỗi tương tự cũng có thể chặn quá trình khôi phục
trên bản build này. Hãy kiểm tra ID gốc trong `plan.consolePublication.containerId`,
biên nhận cấp phát và bản build đang được phục vụ qua HTTP trước khi lên lịch
khôi phục có sự hỗ trợ của người vận hành. Giữ nguyên container hiện có và cấu hình của nó
cho đến khi danh tính phục vụ đã được xác lập.

Trình điều phối được build với `d1068168` xác minh container nào đang giữ tên công khai sau khi tắt máy có giám sát. Nó giải phóng phiên bản tiền nhiệm đã được rà soát theo đầy đủ Docker ID của container đó trước khi khởi động controller được chọn. Nếu Docker làm mất phản hồi, quá trình khôi phục sẽ quan sát ID đó bằng chính biên nhận thu hồi tương tự. Một container khác đang chiếm tên công khai sẽ chặn thao tác này. Việc kiểm tra lại một cấp phát đã sẵn sàng vẫn giữ nguyên mốc thời gian lần đầu nó trở nên sẵn sàng.

Khi chấp thuận, controller tạm dừng các bản sao lưu mới và có thể hủy các lần thử chưa hoàn tất được liệt kê trong kế hoạch. Một lần thử đã hoàn tất sẽ chỉ được ghi nhận mà không chạy lại. Sau đó, controller yêu cầu một chứng chỉ khôi phục mới và ý định khởi động lại không thay đổi trước khi dừng bất kỳ tiến trình nào. Một lần thử sao lưu mới hoặc bản sửa đổi đang hoạt động bị thay đổi sẽ đòi hỏi phải rà soát lại. Controller đang phục vụ công bố `runtimeRestartAdmissionProtocol: 1` cho giao ước chấp thuận này.

Trạng thái tạm dừng được duy trì xuyên suốt quá trình thay thế backend: controller mới đọc cùng biên nhận cập nhật gốc trước khi khôi phục các lịch trình và cho phép các tác vụ sao lưu. Các lịch trình đã lưu sẽ tiếp tục sau khi trạng thái `accepted`, `rolled-back` hoặc `aborted` được ghi bền vững, ngay cả khi phản hồi CLI bị mất. Trong khi bị giữ lại, một trình quan sát trong phạm vi đơn lẻ sẽ kiểm tra lại biên nhận sau một giây. Nó không bao giờ xóa các yêu cầu sao lưu không xác định hoặc ghi đè lịch trình của người vận hành. `omnitron backup schedules` báo cáo trạng thái tạm dừng này; trường `admission` dạng JSON của nó bao gồm digest/pha cập nhật hoặc lý do `unconfirmed` nếu bằng chứng bị thiếu hoặc không hợp lệ.

Nếu quá trình chấp thuận thất bại trước khi tắt, bản cập nhật sẽ tự giải phóng trạng thái tạm dừng của mình và ghi nhận `aborted`; các ứng dụng tiếp tục chạy mà không cần khởi động lại để rollback. Việc mất xác nhận giải phóng sẽ để lại trạng thái `draining` trong biên nhận. Việc khôi phục pha đó chỉ giải phóng phần chấp thuận của chính kế hoạch đó, mà không dừng hay khôi phục các ứng dụng. `omnitron backend status` tiếp tục báo cáo toàn bộ hoạt động và các yếu tố chặn khôi phục.

Backend dùng để rollback cũng phải hỗ trợ khởi động stack đã được rà soát, trừ khi mọi stack đều đã có bản rà soát bảo toàn hạ tầng được lưu khớp chính xác. Việc cài đặt một bản ứng viên mới không bổ sung khả năng này cho runtime trước đó. Đối với bản cài đặt cũ hơn, trước tiên hãy kiểm tra chuyển đổi chỉ dành cho backend bằng `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`. Sau khi chuyển đổi đó được rà soát và kích hoạt, hãy chuẩn bị lại `local-sync`. Bước chỉ dành cho backend sẽ giữ nguyên owner và các ứng dụng; kế hoạch cục bộ tiếp theo sẽ bao gồm việc khởi động lại chúng và giữ lại backend đã nâng cấp để phục vụ rollback cho owner. Xem [bàn giao backend](./backend-handoff.md) để biết phạm vi và giao ước khôi phục của quá trình này.

Các trình xác minh theo chương trình import `verifyRuntimeArtifact`, `inspectRuntimeArtifact`, `sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` hoặc `runtimeDigestRecord` từ `@omnitron-dev/omnitron/runtime-artifact`. `inspectRuntimeArtifact` trả về một hàm kiểm tra `assertUnchanged()` cho snapshot hệ thống tệp đã được xác minh (`RuntimeArtifact`). Snapshot bị thay đổi sẽ làm mất hiệu lực bằng chứng; nó không phải là quyền ủy thác lâu dài để thực thi hay kích hoạt.

## Theo dõi một lần triển khai {#trace-a-deployment}

Mở **Projects → Deployments** và chọn stack đích. Khớp ID bản phát hành và bên nhận với thao tác bạn đang theo dõi. Một lần truyền tải hoàn tất chỉ xác nhận việc đã gửi tới nơi. Hãy kiểm tra quá trình khởi chạy và tình trạng hoạt động của từng thế hệ trước khi đóng cửa sổ.

| Giai đoạn | Lệnh và bằng chứng |
| --- | --- |
| Build | `omnitron release plan-build <project> <stack>` ghi một định nghĩa Pipeline cho bên phát hành được chọn cùng các commit dự án và framework đã ghim. Hãy rà soát tệp đầu ra trước khi lưu. |
| Kiểm tra | `omnitron pipeline show <id>` đọc một định nghĩa đã lưu, bao gồm cả các giá trị môi trường. Giữ bí mật đầu ra này. Dùng `omnitron pipeline status <runId>` cho một lần thực thi. |
| Xác minh bản sao khôi phục | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` xác minh bản sao PostgreSQL và MinIO đã dừng trên các node đã đăng ký. |
| Diễn tập migration | `omnitron stack prepare-rehearsal <project> <stack> <release>` sử dụng lần chạy xác minh vật lý đó. Sau đó `omnitron stack rehearse-migrations <project> <stack> <release>` chạy app registry đã được rà soát trên bản sao riêng tư đó. |
| Kiểm thử quay lui sau khi ghi | `omnitron stack plan-recovery <project> <stack> <release>` tạo một định nghĩa gắn với bản phát hành quay lui, commit thăm dò và node QA. Bước QA của nó chạy `omnitron pipeline qualify-recovery` với trình xác minh và đầu vào đã ghim. |
| Kiểm tra chấp thuận | `omnitron stack check-release <project> <stack> <release>` báo cáo liệu đích có chấp nhận bản phát hành này hay không. Rà soát các yếu tố chặn trước khi dừng bất kỳ thứ gì. |

### Khôi phục phản hồi bị mất {#recover-a-lost-reply}

Trước tiên, hãy kiểm tra lần chạy ban đầu bằng `omnitron pipeline reconcile <runId>`. Quá trình đối soát sẽ đọc các biên nhận. Chỉ riêng việc thiếu phản hồi không thể cho bạn biết bên nhận đã hành động hay chưa.

- Đối với một bản phát hành được chọn, **xác nhận các thế hệ đang chạy** bằng `omnitron stack confirm-start <project> <stack>`. Cung cấp `--release`, digest `--manifest` và `--node-id` ban đầu. Lệnh này kiểm tra các ứng dụng đang chạy mà không khởi chạy thêm bản sao nào khác.
- Đối với một lần dừng hoàn toàn, **xác nhận thao tác ban đầu** bằng `omnitron stack confirm-stop <project> <stack>`. Khớp `--operation`, `--source-node` và `--source-host` với lần dừng đã được rà soát.
- Đối với một bản cập nhật cục bộ bị gián đoạn, `omnitron runtime update resume-apps <digest> <project> <stack>` xem trước các ứng dụng bị bỏ qua sau khi một điều kiện tiên quyết thất bại. Xác minh danh sách được đề xuất trước khi cung cấp `--review`.

### Kiểm tra một bản cài đặt bị gián đoạn {#inspect-an-interrupted-installation}

Đối với một bước bị động bị gián đoạn, hãy dùng `omnitron fleet rollout inspect-stage-fence <node>` với trình kiểm tra đạt chuẩn. Lệnh quản trị viên Linux tương ứng là `omnitron service inspect-stage-fence`. Giữ lại kết quả quan sát và xác minh bằng chứng về host cũng như việc khởi động lại trước khi sử dụng `omnitron fleet rollout recover-stage-fence` hoặc lệnh cục bộ tương ứng `omnitron service recover-stage-fence`.

`omnitron service recover-installation` rà soát một trình cài đặt đã ngừng hoạt động và lease của nó. Chỉ thu hồi đúng lease đã được rà soát trên instance đã đăng ký. Bước nội bộ `omnitron fleet retain-bundles` thuộc về quy trình làm việc được quản lý. Hãy lưu giữ biên nhận của bước này cùng với lần chạy.

## Vòng đời daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Khởi động daemon ở chế độ nền. Tự động phát hiện
`omnitron.config.ts` tại thư mục làm việc hiện tại hoặc bất kỳ
thư mục cha nào.

| Tùy chọn                     | Tác dụng                                              |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | Đường dẫn tường minh tới `omnitron.config.ts`         |
| `-p, --project <name>`       | Tên project ban đầu (mặc định: tự động phát hiện từ CWD) |
| `-f, --foreground`           | Chạy daemon gắn với terminal hoặc supervisor          |
| `--no-infra`                 | Bỏ qua bước cấp phát hạ tầng Docker                   |
| `--no-watch`                 | Tắt tính năng theo dõi tệp trên toàn daemon           |
| `--master`                   | Lần chạy đầu: cấu hình làm master trong một cluster   |
| `--slave [host:port]`        | Lần chạy đầu: cấu hình làm slave; tùy chọn chỉ định địa chỉ master |
| `--webapp` / `--no-webapp`   | Bật/tắt tự động khởi chạy giao diện console           |

Khởi động ở chế độ foreground sẽ trao quyền điều khiển lại cho vòng đời daemon chứ không trả về bộ xử lý thoát của CLI. Tiến trình tiếp tục phục vụ RPC sau khi khởi tạo; Titan đảm nhiệm việc tắt tiến trình. Nếu daemon đang chạy, một lệnh `up --foreground` khác sẽ báo cáo trạng thái đó và kết thúc mà không khởi động controller thứ hai.

### `omnitron down` {#omnitron-down}

Dừng daemon — dừng tuần tự mọi project, stack và container hạ tầng được quản lý thuộc bản cài đặt độc lập này. Hỗ trợ cờ toàn cục `--json` và thoát với mã khác 0 nếu quá trình tắt thất bại hoặc không thể kết nối tới daemon.

### `omnitron release preflight` {#omnitron-release-preflight}

Kiểm tra tính khả dụng của công cụ build, năng lực builder đã cấu hình, các tác vụ đang chạy và đang chờ, cũng như khả năng hỗ trợ xuất bản lên shared-store. Hỗ trợ `--json` cho các cổng kiểm soát CI hoặc pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Liệt kê các tác vụ build của controller, có thể giới hạn theo một `[project]` đã đăng ký. Hỗ trợ `--json` cho các agent hoặc client CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Đọc thông tin một tác vụ build theo ID, bao gồm các cổng kiểm tra, tiến độ và lỗi gần nhất. Truyền `--follow` để theo dõi các bước chuyển pha cho đến khi tác vụ hoàn tất; hỗ trợ `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Hủy một tác vụ build đang chờ hoặc đang thực thi theo ID mà không làm ảnh hưởng đến các slot mà những project khác đang giữ. Hỗ trợ `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Đọc quyết định chấp thuận triển khai cho một stack cục bộ hoặc từ xa bằng cùng phương thức chỉ đọc như hộp thoại triển khai trên Console. Hỗ trợ `--json` và thoát với mã khác 0 nếu bị từ chối.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: thẩm định việc khởi động lại ứng dụng trên cùng owner và các container được giữ lại |
| `--add-application <name>` | Khi dùng cùng `--infrastructure preserve`, thẩm định việc thêm một ứng dụng độc lập (không có phụ thuộc khởi động hay migration) trên bên nhận có hỗ trợ `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Khi dùng cùng `--infrastructure preserve`, thẩm định việc quay lại từ một lần mở rộng đơn ứng dụng (truyền kết quả thẩm định thu được vào `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Kiểm tra lại chính xác một nguồn thay thế đã được chuẩn bị sẵn |
| `--recovery-release <id>` | Thẩm định một bản release quay lui đã đủ điều kiện ghi trên schema đã migrate |
| `--recovery-run <uuid>` | ID lượt chạy kiểm định gốc cho bản release khôi phục |
| `--recovery-probe <commit>` | Commit Git đầy đủ của probe khôi phục ứng dụng đã được kiểm định |
| `--first-write` | Kiểm tra các ứng dụng được giám sát và quyền chấp thuận lần ghi đầu tiên cho một additive migration |
| `--verify-run <uuid>` | Đọc lại một bản sao vật lý đã đóng gốc trong quá trình kiểm tra lần ghi đầu tiên |

### `omnitron ping` {#omnitron-ping}

Kiểm tra xem daemon có phản hồi trên socket của nó hay không. Mã thoát `0` nghĩa là kết nối được; khác 0 nghĩa là daemon đã dừng hoặc không thể truy cập. Hỗ trợ `--json`.

### `omnitron kill` {#omnitron-kill}

Buộc dừng tiến trình daemon cục bộ khi `omnitron down` không phản hồi. Lệnh này không thực hiện rút tải ứng dụng một cách tuần tự; hãy kiểm tra lại các tiến trình đang chạy và biên nhận của owner sau đó.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Đăng ký các tiến trình của nền tảng với hệ điều hành. Ở chế độ resident, owner giữ cho các ứng dụng tiếp tục chạy trong khi guardian độc lập giám sát backend. Ở chế độ coupled, daemon đồng thời sở hữu các tiến trình ứng dụng, nên sự cố ở daemon có thể làm gián đoạn chúng. Việc giám sát của hệ điều hành và việc giám sát ứng dụng có trách nhiệm tách biệt nhau.

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron service install` | Đăng ký giám sát với hệ điều hành; chế độ resident yêu cầu backend và owner đã được dừng |
| `omnitron service install --prepare` | Chuẩn bị các định nghĩa dịch vụ owner/backend độc lập mà không cần dừng tiến trình |
| `omnitron service install --prepare --owner-runtime <sha256>` | Chuẩn bị một phiên bản owner đã cài đặt tách biệt với guardian/backend được chọn |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Tài khoản dịch vụ Linux chuyên biệt xuất bản bản ghi giám sát đã kiểm tra và giữ lại bản tiền nhiệm. |
| `omnitron service system-pair <action>` | Quản trị viên máy chủ thẩm định, cài đặt hoặc khởi động cặp systemd chuyên biệt. Thao tác cài đặt và khởi động yêu cầu đúng bản thẩm định tương ứng. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Đọc cả hai bản xem trước runtime được giữ lại dưới danh tính dịch vụ Linux chuyên biệt. |
| `omnitron service system-transition <operation>` | Giám sát quá trình chuyển đổi cặp systemd đã được thẩm định (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`); `--recovery-review` cũng chấp nhận mã SHA-256 của tệp `prepared.json` trước đó khi thay thế một operator trực tiếp không tương thích đã bị từ chối. |
| `omnitron service user-operator <operation> --review <digest>` | Tiếp nhận hoặc kiểm tra một operator thuộc user-manager Linux đã đạt chuẩn và đang ở trạng thái không hoạt động (`inbox`, `place`, `inspect`) theo Fleet lease đang hiệu lực. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Chuẩn bị một đề xuất user-manager Linux theo Fleet lease đang hiệu lực mà không phát hành bất kỳ thay đổi trạng thái nào. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Gắn kết một operator đã xác minh với kế hoạch người dùng Fleet trên máy chủ đã đăng ký (hoặc kiểm tra phê duyệt đang được giữ lại). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Thực thi một lần (`execute`) hoặc quan sát (`observe`) đúng lệnh user-manager đã được phê duyệt theo Fleet lease đang hiệu lực (worker ẩn `omnitron service user-pair-maintenance --selector <hex>` xử lý các trạng thái giữ cổng đã được thẩm định). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Kiểm tra hoặc khôi phục một staging fence thụ động kiểu cũ trong quá trình chuyển đổi phân phối hệ thống Linux |
| `omnitron service recover-installation` | Kiểm tra hoặc khôi phục một quá trình cài đặt dịch vụ hệ điều hành bị gián đoạn |
| `omnitron service uninstall` | Dừng daemon đang được giám sát và gỡ bỏ dịch vụ |
| `omnitron service status` | Cho biết hệ điều hành có đang giám sát hay không và trạng thái được báo cáo là gì |

Bước chuẩn bị mặc định gán cả hai vai trò cho runtime đã niêm phong được chọn. `--owner-runtime` chọn một owner khác đã được cài đặt và xác minh thông qua mã SHA-256 đầy đủ của nó. Tệp thực thi gốc và các năng lực được khai báo của owner đó phải đáp ứng được backend đã chọn. Hãy cài đặt với cùng mã băm owner, mã băm backend đã chọn và phạm vi dịch vụ sau khi đã tắt có thẩm định. Lặp lại `service install --prepare` trong lúc đã dừng để thẩm định các vai trò đã cài đặt khác nhau. Kế hoạch được lưu vẫn phải thuộc cùng một thực thể, thư mục thực thi, phạm vi và các dịch vụ gốc; môi trường riêng đã xác thực của nó được giữ nguyên chính xác, bao gồm cả các secret không có trong shell hiện tại. Các bản ghi đã lưu không hợp lệ sẽ khiến quá trình chuẩn bị bị từ chối. Quá trình cài đặt duy trì cơ chế khớp vai trò nghiêm ngặt dưới khóa thao tác runtime, đồng thời yêu cầu các tiến trình đã dừng và các dịch vụ gốc ở trạng thái tĩnh; chỉ riêng việc thiếu PID là chưa đủ. Nó không tự động dừng dịch vụ, chọn phương án dự phòng hay nâng cấp năng lực của một owner cũ. Các bản cập nhật chỉ dành cho backend sử dụng `backend upgrade` và giữ nguyên owner hiện tại.

| Nền tảng | Phạm vi (`--scope user\|system`) | Tệp được ghi |
| -------- | -------------------------------- | ------------ |
| macOS | `user` (mặc định cho master) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` ở chế độ resident) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` ở chế độ resident) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` ở chế độ resident) |
| Linux | `system` (mặc định cho slave) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` ở chế độ resident) |

**Việc khởi động lại chỉ áp dụng khi gặp sự cố**, vì vậy `up` và `down` vẫn giữ nguyên ý nghĩa ban đầu. Một lệnh `omnitron down` tắt bình thường sẽ thoát với mã 0 và giữ trạng thái dừng; sự cố sập tiến trình hoặc tín hiệu `SIGKILL` sẽ thoát bất thường và được khởi động lại (`KeepAlive={SuccessfulExit:false}` trên launchd, `Restart=on-failure` trên systemd). Việc cài đặt dịch vụ không làm mất đi tác dụng của lệnh `down`.

Ở chế độ coupled, supervisor chạy cùng tệp `daemon-entry.js` mà `omnitron up` fork ra — một luồng mã daemon duy nhất với hai trình khởi chạy — và điểm vào đó giữ một cơ chế bảo vệ PID đơn thực thể, nên cả hai không bao giờ có thể cùng bind.

## SDK phát triển {#development-sdk}

Từ Omnitron 0.4.9, việc khởi động hoặc khởi động lại một ứng dụng mã nguồn sẽ làm mới các ngữ cảnh esbuild hiện có của nó trước khi chạy. Một bản cài đặt gói vừa được sửa chữa sẽ được phân giải lại ngay cả khi các tệp mã nguồn của ứng dụng không thay đổi. CLI và RPC chỉ báo cáo thành công cho các ứng dụng đã được xác nhận trực tuyến; hãy kiểm tra lần khởi chạy bị lỗi hoặc đang tiến hành trước khi thử lại.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron sdk init` | Chuẩn bị pnpm hook và lockfile phân phối cho workspace tiêu thụ |
| `omnitron sdk dev [checkout]` | Chọn một SDK cục bộ và theo dõi nó; `--stack <name>` bật tính năng làm mới các ứng dụng cục bộ đang được theo dõi; `--reuse-only <digest>` tái sử dụng bản dựng đã xác minh mà không dựng lại |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Dựng SDK, khởi động một working tree cục bộ đã dừng trên hạ tầng đã được rà soát và tiếp tục theo dõi. Thêm `--no-watch` để chạy một lần. |
| `omnitron sdk status [--stack <name>] [--explain]` | Xác minh các lệnh import và hiển thị nguồn đang hoạt động. Đối với một stack, so sánh các đầu ra SDK và các thế hệ owner hiện tại với các biên nhận làm mới đã ghi lại. `--explain` chạy chẩn đoán ngoại tuyến đối với metadata registry cục bộ, revision/tree của checkout, lockfile/inputs, các phiên bản SDK đã phân giải và `previous.identity` (`device-changed-without-uuid`; các biên nhận macOS mới ràng buộc UUID của APFS volume + inode) mà không liên hệ với owner (`admission: "not-checked"`). Hỗ trợ cờ toàn cục `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Xác nhận một lần khởi chạy `preserve` mới (hoặc thay đổi giới hạn trong các `staticCheckoutFiles` đã khai báo) trên một registry SDK đã được chấp nhận và không thay đổi mà không chạm vào các stack khác. Chấp nhận đầy đủ commit ID dạng chữ thường SHA-1 (40 ký tự hex) hoặc SHA-256 (64 ký tự hex) của repo tiêu thụ khớp với định dạng đối tượng của repository. |
| `omnitron sdk prepare [checkout] --check` | Kiểm tra xem lựa chọn phát triển tiếp theo có cần snapshot khôi phục hay không. Bỏ `--check` để giữ lại snapshot đó trong khi các consumer đang phục vụ. |
| `omnitron sdk reconcile --stack <name> --check` | Kiểm tra một lần khởi chạy SDK đã ghi lại đối chiếu với owner. Bỏ `--check` để xác nhận một lần khởi chạy đã được ghi nhận. |
| `omnitron sdk adopt --stack <name> --check` | Khi các consumer đã dừng, rà soát các tệp hiện tại. `--review <digest>` chấp nhận trạng thái đã rà soát và giữ lại lần thử chưa chắc chắn trước đó trong lịch sử. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Khôi phục hoặc chuẩn bị một quá trình chuyển đổi registry SDK đóng băng đã được rà soát với các artifact rollback tường minh (xác minh đầy đủ các object ID SHA-1/SHA-256 của consumer; ở lần chuyển đổi đầu tiên khi chưa có biên nhận SDK trước đó, có thể giữ lại một bản vá `@omnitron-dev/prism` đã commit chính xác để rollback dưới `plan.before.rollbackPatch`; đặt `OMNITRON_SDK_INSPECTION_PNPM` trỏ tới đường dẫn tuyệt đối của tệp nhị phân pnpm khi kiểm tra một dự án cục bộ ngang hàng có ghim phiên bản pnpm khác) |
| `omnitron sdk vendored` | Khôi phục các tệp lưu trữ SDK đã commit và xác minh tính toàn vẹn lockfile, các tệp đã cài đặt và các gói bắc cầu |
| `omnitron sdk recover [--stack <name>]` | Khôi phục các byte SDK và các liên kết phụ thuộc đã giữ lại mà không cần dựng lại hoặc cài đặt lại |

Mỗi lệnh đều chấp nhận `--project-dir <path>`. Lựa chọn của lập trình viên chỉ có hiệu lực cục bộ trên máy. Trình theo dõi chạy ở tiền cảnh (foreground) của `sdk dev`; việc lưu lựa chọn không tạo ra trình theo dõi chạy ngầm. Hãy giữ lệnh đó tiếp tục chạy hoặc chạy lại sau khi thoát.

`recover` yêu cầu một quá trình chuyển đổi đã giữ lại có quyền sở hữu tệp đã được xác minh và các ứng dụng mã nguồn đã dừng. Với `--stack`, lệnh cũng kiểm tra stack cục bộ có tên tương ứng. Lệnh này từ chối ghi đè các chỉnh sửa không liên quan hoặc các đầu ra có quyền sở hữu chưa được ghi lại trước khi quá trình dựng hoặc cài đặt bị gián đoạn. Việc khôi phục chỉ phục hồi các byte và liên kết; nó không khởi động lại ứng dụng hay chứng nhận mức độ sẵn sàng của chúng. Hãy kiểm tra `sdk status` và trạng thái stack đã rà soát trước khi tiếp tục công việc.

Từ Omnitron 0.4.9, `sdk status` cũng xác minh các đầu vào dựng Turbo hiện tại, native Node producer và các mã băm đầu ra. Lệnh chỉ báo cáo bản dựng hiện tại hợp lệ khi chúng khớp với checkpoint dựng đã lưu. Mã nguồn hoặc phần phụ thuộc thay đổi, bản dựng chưa hoàn chỉnh hoặc checkpoint cũ hơn đều yêu cầu chạy `sdk dev` để dựng lại; việc kiểm tra không bao giờ tự cài đặt, dựng hay khởi động lại ứng dụng.

Đối với một stack đang chạy bản cài đặt registry SDK đã được xác nhận, `sdk status --stack` cũng xác minh các thế hệ ứng dụng mới được tạo ra bởi một chuỗi các bản cập nhật runtime `local-sync` đã được chấp nhận (sử dụng đường cơ sở chỉ đọc `registrySdk` do `runtime update prepare` đính kèm khi một `registeredPath` được liên kết phân giải tới `root` vật lý của nó và các thế hệ đang phục vụ, ID của owner, retained stop ID cùng bảng kê khớp nhau xuyên suốt các bước prepare, admit, restore và accept). `registrySdk` chỉ là bằng chứng cơ sở cho `sdk status --stack` — nó không bao giờ làm thay đổi các biên nhận cài đặt hoặc cấp quyền lựa chọn, khôi phục, đối chiếu hay di chuyển SDK, và không thể được cấp từ một kế hoạch bị hủy bỏ, rollback, thao tác dừng/khởi động thông thường, `preservationRenewal` hoặc checkout đã thay đổi. Trong quá trình giữ lại SDK, các dòng tiến trình báo cáo số tệp thông thường, liên kết tượng trưng (symbolic link) và MiB logic đã hoàn thành tối đa mỗi 2 giây một lần (và một lần tại bước `verify`).

Tính năng theo dõi SDK sử dụng Xec Loader để quan sát hệ thống tệp. Từ Omnitron 0.4.9, các thư mục và tệp dùng chung được theo dõi tuân theo đồ thị tác vụ Turbo; các đầu vào Turbo quyết định liệu một thay đổi có yêu cầu dựng lại hay không. Hãy khai báo các đầu vào dựng trong Turbo, bao gồm cả các trình sinh mã (generator) và cấu hình dùng chung. Các thư mục gốc theo dõi không được hỗ trợ hoặc không giới hạn sẽ tạo ra lỗi tường minh. Các thao tác lưu nguyên tử (atomic save) được phát hiện, các thay đổi được gộp lại, và các chỉnh sửa thực hiện trong khi đang dựng sẽ được xử lý sau đó. Đầu ra được sinh ra và các phần phụ thuộc đã cài đặt không kích hoạt vòng lặp dựng lại. Việc hủy sẽ đóng các trình theo dõi và đợi bản dựng đang chạy ổn định. Xem [phát triển SDK cục bộ và triển khai registry](./releases.md#local-sdk-development-and-registry-deployments).

## Quản lý dự án {#project-management}

Một *project* là một repository với nhiều stack được đặt tên. Chỉ cần đăng ký repository một lần; các cấu hình trong thư mục con sẽ đóng góp thêm các stack vào owner đó. Xem [dự án và stack](./projects.md) để biết cách kết hợp và hợp nhất an toàn.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron project add <name> <path>` | Đăng ký một repository một lần |
| `omnitron project configuration list <project>` | Liệt kê các nguồn cấu hình thuộc quyền sở hữu |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Nhập toàn bộ các stack nguồn; tùy chọn `--registration` giữ lại namespace cũ hơn |
| `omnitron project configuration detach <project> <name>` | Khôi phục một nguồn đã nhập thành một bản đăng ký độc lập mà không cần khởi động lại ứng dụng |
| `omnitron project topology` (project tùy chọn, `--stack <name>`) | Các phần phụ thuộc đã cấu hình và cảnh báo mức độ bao phủ; hỗ trợ cờ toàn cục `--json` |
| `omnitron project list` (bí danh `proj list`) | Liệt kê các dự án đã đăng ký |
| `omnitron project remove <name>` | Hủy đăng ký (không xóa tệp) |
| `omnitron project scan` | Quét các bootstrap của ứng dụng và báo cáo yêu cầu hạ tầng của chúng |

Bí danh: `omnitron proj` hoạt động giống hệt `omnitron project`.

## Quản lý stack {#stack-management}

*Stack* là một môi trường được đặt tên trong một dự án (các giá trị điển hình: `dev`, `staging`, `prod`). Các stack giới hạn phạm vi triển khai và hạ tầng vào một tập con các ứng dụng của dự án.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron stack list [-p project]` (bí danh `stacks list`) | Tất cả các stack trên mọi dự án (lọc bằng `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Tạo một stack mới (`-t, --type local\|remote\|cluster`, mặc định `local`; `-a, --apps` là danh sách tên phân tách bằng dấu phẩy hoặc `all`, mặc định `all`) |
| `omnitron stack delete <project> <stack>` | Xóa một stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Trạng thái theo từng ứng dụng trong stack (và tùy chọn chờ xác nhận triển khai từ xa) |
| `omnitron stack progress <project> [stack]` | Quan sát truyền tải từ xa mới nhất theo từng stack, node và ứng dụng, bao gồm ID thao tác và ID bản phát hành nếu có |
| `omnitron stack diagnose <project> <stack>` | Kiểm tra điều kiện tiên quyết ở chế độ chỉ đọc và các thay đổi dự kiến trước khi khởi chạy |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Bản xem trước hoặc xác nhận của quản trị viên đối với [các quan sát container được bảo toàn](#revalidate-local) (`--checkout-restart` làm cầu nối với một backend cục bộ trước đó vốn có trước tính năng khôi phục khởi động lại gateway checkout). Giữ nguyên trạng thái dừng hoặc đang chạy hiện tại của các ứng dụng. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Bản xem trước hoặc xác nhận của quản trị viên đối với việc [tải lại mô-đun Lua của gateway cục bộ](#reload-local-gateway) trên một stack working-tree cục bộ đang chạy với các container được bảo toàn (`--revalidate` kiểm tra sau khi Docker khởi động lại). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Xem xét thay đổi gateway cục bộ sau khi khởi động nguội mà không khởi chạy ứng dụng.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Lấy bản phát hành còn thiếu từ kho lưu trữ đã cấu hình, kiểm tra chấp nhận đích và dàn dựng các gói lưu trữ trên stack cục bộ hoặc từ xa |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Khởi chạy stack. Một bản phát hành được chỉ định tường minh sẽ trở thành lựa chọn cục bộ bền vững; các lần khởi chạy sau sẽ tái sử dụng nó. Với `--infrastructure preserve`, `--add-application` / `--return-expansion` áp dụng hoặc đảo ngược việc mở rộng một ứng dụng đơn lẻ. |
| `omnitron stack start <project> <stack> --working-tree` | Khởi chạy một stack cục bộ đã dừng từ mã nguồn đã đăng ký và xóa lựa chọn bản phát hành của nó. Các stack chỉ dùng bản phát hành sẽ từ chối tùy chọn này. |
| `omnitron stack resume <project> <stack>` | Tiếp tục chạy bản phát hành được giữ lại trên các node trong một lần dừng cụm đã xác nhận. Các kết quả một phần và chưa được xác nhận sẽ thoát với mã khác 0. Kiểm tra từng node trong đầu ra `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Kiểm tra mọi đích bằng `--dry-run`. Mặc định dừng các ứng dụng và container, giữ lại các volume. Thêm `--keep-infrastructure` để dừng ứng dụng trong khi vẫn bảo toàn container và quyền sở hữu. Dùng cùng chế độ và digest đó khi thực thi. |
| `omnitron stack runtime <project> <stack>` | Hiển thị chi tiết runtime (container, cổng) |

Việc dừng bảo trì chỉ dành cho ứng dụng cũng vô hiệu hóa cơ chế tự động khôi phục ứng dụng và bảo toàn bản phát hành đã chọn. Việc khởi động lại backend hoặc owner sẽ không khởi chạy lại ứng dụng; hãy dùng lệnh `stack start` tường minh. Cả hai chế độ dừng đều dùng chung quyền hạn, bước xem xét, hàng rào thực thi và biên nhận theo từng node. Một node từ xa cũ không thể xác nhận việc giữ lại sẽ chặn quá trình chuẩn bị thay vì nhận một cơ chế dự phòng mang tính phá hủy. Xem [dừng stack đã xác nhận](./projects.md#confirmed-stack-stops).

### Sau khi Docker cục bộ khởi động lại {#revalidate-local}

Nếu cùng các container đó đã khỏe mạnh trở lại nhưng thế hệ quan sát được của chúng đã thay đổi, quản trị viên có thể xem xét bằng chứng trên backend đang chạy. Điều này đòi hỏi một stack cục bộ đã đăng ký sở hữu hạ tầng của riêng nó, một cấp phát được giữ lại và một phê duyệt khởi chạy bảo toàn hiện có.

```bash
omnitron --json stack revalidate sample dev
```

So sánh dự án, stack, ID container và các thay đổi trong bản xem trước. Kiểm tra `data.launch` trước khi quyết định có xác nhận hay không.

| Điều gì đã thay đổi? | `data.launch` | Tác dụng của việc xác nhận |
| --- | --- | --- |
| Phê duyệt vẫn khớp | `unchanged` | Phê duyệt khởi chạy đã lưu vẫn còn hiệu lực hiện hành. |
| Chỉ quan sát gốc khác biệt | `renew` | Omnitron gia hạn phê duyệt bằng quan sát đó. |
| Không thể tái lập lần khởi chạy trước từ bằng chứng mới | `separate-review-required` | Hệ thống giám sát nhận quan sát mới. Lần khởi chạy đã lưu giữ nguyên không đổi. |

Nếu việc khởi chạy cần được xem xét riêng, hãy kiểm tra bằng `omnitron stack start sample dev --infrastructure preserve --dry-run`.

Để xác nhận, hãy truyền chính xác `data.digest` vào `omnitron stack revalidate sample dev --review <digest>`. Lệnh này sẽ kiểm tra lại các container. Container thay thế hoặc thay đổi về owner, cấu hình hay ràng buộc ingress sẽ chặn việc xác nhận. Không bước nào trong số này khởi chạy ứng dụng, cấp phát container, chọn bản phát hành hay chạy migration.

### Tải lại mô-đun Lua của gateway cục bộ {#reload-local-gateway}

Trên một stack working-tree cục bộ đang chạy, thuộc quyền sở hữu độc lập với container gateway được bảo toàn, quản trị viên có thể xem xét và tải lại một tệp `lua/*.lua` hiện có duy nhất (chế độ `0644`) đã thay đổi giữa hai Git commit 40 ký tự phân biệt mà không cần dừng ứng dụng hoặc thay thế container.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Bản xem trước đọc cả hai commit từ các đối tượng Git cục bộ, xác minh rằng HEAD, chỉ mục Git và các tệp được gắn trực tiếp khớp với `--to`, kiểm tra tính hợp lệ của bốn điểm gắn gateway chỉ đọc (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`), và trả về `operation: "reload"` (hoặc `"adopt"` khi một lần tải lại đã xác nhận trước đó chỉ đang chờ đối soát từ bộ giám sát) cùng với một `digest` SHA-256 dài 64 ký tự. Xác nhận bằng `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Thao tác tải lại kiểm thử cấu hình OpenResty, ghi lại biên nhận ý định riêng tư tại `~/.omnitron/gateway-reloads/<container-id>/checkout.json`, gửi một tín hiệu `HUP`, chờ các worker thay thế dưới cùng tiến trình master đó, và chỉ gia hạn phê duyệt khởi chạy đã lưu khi `launch` là `renew`. Nếu xác nhận RPC bị mất trong quá trình xác nhận, CLI sẽ thoát với mã khác 0 kèm `outcome: "unknown"` và không tự động thử lại; hãy kiểm tra stack và xem trước lại trước khi thực hiện hành động khác.

Đối với một stack cục bộ đã tắt, hãy dùng `--retained-stop <uuid>` với lần dừng `--keep-infrastructure` hiện tại đã hoàn tất (một lần dừng gateway nguội khi không có bộ giám sát hạ tầng đang hoạt động sẽ đặt `coldGateway: true` trong `stack stop --keep-infrastructure --dry-run` và yêu cầu xác nhận kiểm kê độc lập cùng một `--review <digest>` tường minh, ghi nhận `retainedGatewaySha256`). `--revalidate` và `--retained-stop` loại trừ lẫn nhau, và `--retained-stop` phải là một UUID v4 viết thường. Hãy kiểm tra mọi ID container được giữ lại, thời gian khởi chạy và hàm băm Lua. Giữ nguyên các commit và UUID dừng đó khi thêm `--review <digest>`. Bản xem trước và xác nhận đều báo cáo `savedStart: null` và `launch: "separate-review-required"`. Các ứng dụng vẫn ở trạng thái dừng. Biên nhận gateway không cấp quyền cho SDK, sao lưu hay migration cơ sở dữ liệu.

### Khởi động lại với hạ tầng được bảo toàn {#restart-with-preserved-infrastructure}

Đối với một bản phát hành được giữ lại, hãy kiểm tra quá trình khởi chạy bảo toàn trước khi thực thi:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Sau lần dừng đã được xem xét, hãy sử dụng digest trả về cho chính lần khởi chạy đó:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Khởi chạy bảo toàn kiểm tra lại quyền chấp nhận bản phát hành và bằng chứng hạ tầng gốc. Quá trình này bỏ qua cấp phát hạ tầng, thiết lập, migration, tải lên tệp tĩnh và cấp phát môi trường; bất kỳ sự không khớp nào đều sẽ từ chối khởi chạy. Một thay đổi về runtime hoặc đường dẫn cài đặt có thể làm mất hiệu lực digest trước đó, đòi hỏi phải xem xét lại từ đầu.

`stack stop --keep-infrastructure` lựa chọn chính sách bảo toàn một cách bền vững. Một lần khởi chạy thông thường hoặc tự động khởi chạy không thể âm thầm thay thế nó bằng đối soát. Tùy chọn tường minh `--infrastructure reconcile` là một thao tác cấp phát, thiết lập và migration được xem xét riêng biệt. Xem [quyền sở hữu hạ tầng](./infrastructure.md#infrastructure-ownership) để biết ranh giới trách nhiệm.

Trước lần khởi chạy đầu tiên hoặc sau khi thay đổi môi trường:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Báo cáo tương tự cũng xuất hiện tại **Stacks → Diagnose** trong Console. Đầu ra JSON bao gồm `checkedAt`, `durationMs`, `status`, danh sách `checks` có cấu trúc và phạm vi `deferred` tường minh. Mã thoát `0` nghĩa là các kiểm tra điều kiện tiên quyết đã đạt, có thể kèm theo các tạo mới/tải xuống dự kiến; `1` nghĩa là phát hiện tác nhân chặn; `2` nghĩa là bằng chứng chưa đầy đủ hoặc yêu cầu thất bại. Kiểm tra điều kiện tiên quyết thành công không chứng thực cho các migration cơ sở dữ liệu hay việc khởi chạy ứng dụng. Không có hoạt động cấp phát hay migration nào được thực hiện.

Các kiểm tra Docker cục bộ bao gồm quyền sở hữu container đã khai báo, thay đổi đặc tả, tình trạng sức khỏe, tính sẵn sàng của image và named volume, bind mount và xung đột cổng trên máy chủ. Các kiểm tra máy chủ đích từ xa vẫn ở trạng thái chưa đầy đủ một cách tường minh; `infra inspect` và `node check` cung cấp bằng chứng bổ sung. Cấu hình dự án là cấu hình đã được daemon nạp; hãy tải lại daemon sau khi chỉnh sửa các tệp cấu hình dự án.

### Di chuyển một stack đã dừng sang node đã xem xét {#move-a-stopped-stack}

| Lệnh | Nội dung thiết lập |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Thu thập các khai báo triển khai di động trên máy dựng đạt chuẩn. |
| `omnitron stack review-host-bindings <project> <stack>` | Đọc cấu hình máy chủ công khai và digest của các unit cho bản phát hành và máy nhận. |
| `omnitron host-config attest <profile>` và `omnitron host-config receive <ticket>` | Chứng thực một cấu hình riêng tư đã cài đặt và cấp quyền cho một cài đặt thụ động ngắn hạn trên máy nhận Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Cài đặt các cấu hình máy chủ đã xem xét bằng vé của máy nhận. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Kiểm tra các địa chỉ phụ Monero mainnet đã phát hành đối chiếu với ví bằng dấu vân tay có salt đọc từ đầu vào chuẩn. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Xem xét bản phát hành và máy nhận của một stack đã dừng. Truyền digest trả về vào `--review` sẽ ghi nhận vị trí đặt đó (xác nhận khởi chạy bằng `stack confirm-start --journal-run <ids...>`). |

Quyết định đặt vị trí xác định đích đến. Hãy xác minh tình trạng sức khỏe runtime và dữ liệu ứng dụng sau khi khởi chạy. [Vòng đời bản phát hành](./releases.md)

## Vòng đời ứng dụng {#app-lifecycle}

`omnitron watch` điều khiển việc theo dõi mã nguồn cho một ứng dụng. Dùng `omnitron watch status <app>` để kiểm tra thông tin đăng ký của ứng dụng (in ra `Source build <state> · attempt <N> · accepted <N|none>` nếu có), `omnitron watch suspend <app>` để tạm giữ trong khi tiến trình đang chạy, và `omnitron watch resume <app> <receipt>` để khôi phục đăng ký đó cho các thay đổi tiếp theo.

Các lệnh này nhận tham số `[app]`. Nếu không chỉ định ứng dụng, chúng sẽ
tác động lên **tất cả** ứng dụng được quản lý.

`start`, `stop` và `restart` chỉ xuất kết quả dạng văn bản và từ chối `--json` cũng như
`OMNITRON_OUTPUT=json` trước khi thực thi hành động. Dùng `omnitron list --json`
để quan sát có cấu trúc trạng thái ứng dụng sau đó.

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron start [app]` | Khởi động một ứng dụng theo tên thông qua daemon đang chạy. Lệnh khởi động toàn hệ thống cũng có thể khởi động một daemon đang dừng. |
| `omnitron stop [app] [-f]` | Dừng các ứng dụng được chọn. Truyền `--force` để yêu cầu dừng cưỡng bức. |
| `omnitron restart [app]` | Dừng + khởi động lại |
| `omnitron reload [app]` | Tải lại tuần tự các tiến trình con được giám sát cho một ứng dụng bootstrap được chỉ định, dừng ngay khi gặp lỗi tiến trình con đầu tiên, thay đổi danh tính hoặc quá thời gian chờ kiểm tra sức khỏe 30 giây. Các ứng dụng classic sẽ khởi động lại. Lệnh hàng loạt hiện tại thực hiện khởi động lại toàn bộ. |

Sử dụng tên ứng dụng đầy đủ như `omnitron start project/test/api` hoặc `omnitron stop project/test/api` để giới hạn yêu cầu vào một nhóm tiến trình. Một ứng dụng hiện có sẽ sử dụng định nghĩa khởi chạy đã đăng ký của nó, kể cả sau khi tải lại dự án. Nếu một tên ngắn dùng chung bởi hai stack, người vận hành phải chọn tên đầy đủ. Khi thiếu handle đã đăng ký, `start` và `restart` chấp nhận khai báo từ project và stack tương ứng. Nếu lệnh khởi động theo tên không thể kết nối tới daemon, lệnh sẽ thoát với lỗi. Khởi động daemon bằng `omnitron up` cũng có thể khởi động các stack đã cấu hình của nó. Dùng `omnitron stop all` để tác động lên mọi ứng dụng được quản lý. Các thao tác này đòi hỏi daemon đang phản hồi. Luôn xác nhận trạng thái ứng dụng quan sát được bằng `omnitron list --json` sau khi nhận thông báo daemon không khả dụng hoặc mất kết nối thay vì thử lại một cách mù quáng. Dùng `omnitron down` để tắt daemon một cách tường minh.

Lệnh `stop` theo tên điều khiển nhóm tiến trình hiện tại; nó **không** lưu bền vững
việc loại trừ một ứng dụng trong stack đang bật. Một lần khởi động stack sau đó hoặc khôi phục khi khởi động
có thể khởi chạy lại ứng dụng đó. Không dùng biên nhận dừng thành công làm lời bảo đảm
rằng cổng hoặc danh tính workload vẫn trống cho một tiến trình thay thế.
`stack stop` ghi nhận ý định bền vững cho **toàn bộ stack**; nó không thay thế
cho việc loại trừ một ứng dụng trong khi các ứng dụng cùng stack vẫn hoạt động.
[Hợp đồng owner theo phạm vi](./backend-handoff.md#owner-compatibility) cung cấp
rào chắn ở mức thấp hơn, nhưng vòng đời công khai theo từng ứng dụng hiện chưa cung cấp
bảo đảm đó.

## Thông tin {#information}

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron list` (bí danh `ls`) | Một dòng cho mỗi ứng dụng, sau đó một dòng cho mỗi tiến trình trong topology |
| `omnitron status` | Tổng quan toàn daemon (ứng dụng, thời gian hoạt động, leader, hạ tầng) |
| `omnitron config [--json]` | In cấu hình ecosystem đã phân giải |
| `omnitron init [--force]` | Tạo tệp khởi đầu trong thư mục hiện tại. Ghi đè cấu hình hiện có yêu cầu xác nhận hoặc `--force` tường minh. |
| `omnitron init --existing --check` | Xem trước các khai báo framework và cấu hình cho một package hoặc workspace hiện có. |
| `omnitron init --existing` | Tạo cấu hình ứng dụng và stack trống để đăng ký. |

Hủy lời nhắc ghi đè bằng Ctrl+C sẽ giữ nguyên cấu hình hiện có và thoát với mã trạng thái `130`. Việc thay thế không tương tác yêu cầu `--force`. Từ Omnitron 0.4.15, `--automation`, `--database` và `--service` chọn các năng lực độc lập cho một [mẫu dự án khởi đầu](./projects.md#choose-a-project) mới. Đối với workspace hiện có, hãy làm theo [hướng dẫn đăng ký](./projects.md#bring-an-existing-project).

**Cách đọc các dòng con của `omnitron list`.** Mỗi dòng thụt lề là
một mục trong topology tiến trình của ứng dụng, và hai cột của nó thể hiện
thông tin mà một con số đơn lẻ không thể biểu đạt.

Một mục pool — tức mục khai báo `instances > 1` — chạy nhiều
tiến trình và dòng hiển thị một trong các pid của chúng, nên nó cũng in ra
số lượng worker đang chạy: `transform (worker) ×2`. Khi số lượng đó bị
lệch so với khai báo trong topology, nó hiển thị là `×1/2` màu
vàng; `doctor` cũng báo cáo độ lệch này như một phát hiện.

`RST` hiển thị `-`, chứ không phải `0`, khi không có bộ đếm số lần khởi động lại cho dòng đó.
Supervisor giữ bộ đếm khởi động lại cho từng tiến trình con, còn một pool không phải là
tiến trình con của supervisor, nên với dòng pool, câu trả lời chính xác là không
theo dõi. Hiển thị `0` sẽ khiến "chưa từng khởi động lại" và "không đếm"
trông giống hệt nhau.

`UPTIME` là thời gian hoạt động của tiến trình có pid được in trên dòng đó —
không phải của cả ứng dụng. Một tiến trình con vừa khởi động lại một giờ trước trong một ứng dụng đã
chạy cả tuần sẽ hiển thị một giờ.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Lệnh này sử dụng cùng các bộ thu thập giới hạn như Console **System**. Một node được chỉ định sẽ được truy vấn qua mạng mesh đã xác thực. Đầu ra JSON bao gồm mục tiêu, thời gian thu thập, mức độ đầy đủ và toàn bộ snapshot. Kiểm tra `snapshot.unanswered` để xem lỗi của từng bộ thu thập. Mã thoát 1 cho biết kết quả đo không khả dụng, đã cũ hoặc không đầy đủ, hoặc đồng hồ máy chủ chạy nhanh quá mức. JSON vẫn chứa mọi phép đo thành công.

Một lệnh khởi động stack cũng trả về kết quả ở dạng JSON. `outcome: "confirmed"` yêu cầu stack đang chạy, mọi ứng dụng được báo cáo đều trực tuyến và không thiếu hạ tầng hay node nào. Phản hồi một phần sẽ kèm theo các tài nguyên bị ảnh hưởng và đặt mã thoát 1. Lỗi quá thời gian chờ truyền tải sẽ để kết quả ở trạng thái chưa xác nhận. Hãy kiểm tra stack và lịch sử triển khai trước khi lặp lại yêu cầu.

## Giám sát {#monitoring}

Chế độ thường trú sử dụng các dịch vụ owner và backend guardian độc lập. Xem [thay thế backend](./backend-handoff.md#independent-os-supervision) để biết các bước chuẩn bị, khôi phục sau sự cố, phạm vi hệ thống và ranh giới lỗi của owner.

### `omnitron logs [app]` {#omnitron-logs-app}

Theo dõi log. Bỏ qua `[app]` để đọc log của chính daemon.

| Tùy chọn | Tác dụng |
| -------- | -------- |
| `-f, --follow` | Truyền trực tiếp các mục log mới |
| `-n, --lines <N>` | Hiển thị N mục gần nhất (mặc định `50`) |
| `-l, --level <lvl>` | Mức độ nghiêm trọng tối thiểu cho `trace`, `debug`, `info`, `warn`, `error` hoặc `fatal`. Dùng `unknown` hoặc mức do ứng dụng tự định nghĩa để khớp chính xác. |
| `-g, --grep <pattern>` | Lọc theo biểu thức chính quy trên nội dung thông điệp |
| `--file` | Đọc từ các tệp log (tự động dự phòng khi daemon ngoại tuyến) |
| `--status` | Hiển thị trạng thái thu thập cục bộ, hàng đợi bền vững và ghi nhận vào cơ sở dữ liệu |
| `--node <name-or-id>` | Đọc các bản ghi đã sao chép từ một node từ xa đã đăng ký; không bao giờ dự phòng về tệp cục bộ |

Sử dụng handle ứng dụng đầy đủ cho chẩn đoán môi trường production:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` phân giải tên node hoặc tiền tố ID duy nhất thông qua registry và sử dụng
cùng hợp đồng `OmnitronLogs.streamLogs` như Console. `--node` và `--file`
loại trừ lẫn nhau. Bỏ qua `--node` để dùng máy cục bộ. Đầu ra JSON ghi nhận
nguồn và node; kết quả rỗng không chứng minh rằng không có yêu cầu nào xảy ra.

### `omnitron monit` {#omnitron-monit}

Bảng điều khiển tương tác trên terminal hiển thị trạng thái trực tiếp theo từng tiến trình, CPU, bộ nhớ RSS
và số lần khởi động lại. Nhấn `q` để thoát; từ chối `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Báo cáo sức khỏe tổng hợp của daemon và ứng dụng từ các chỉ báo `titan-health`.
Bỏ qua `[app]` để xem tóm tắt toàn daemon; hỗ trợ `--json` và thoát khác 0
khi trạng thái tổng thể bị suy giảm hoặc không khỏe mạnh.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Ảnh chụp nhanh CPU, bộ nhớ, độ trễ, bộ đếm RPC hiện tại và xác nhận lưu trữ metrics
(`storage.status`). Hỗ trợ `--json`.

| Tùy chọn | Tác dụng |
| -------- | -------- |
| `--local-postgres-waits` | Kiểm tra tổng hợp thời gian chờ, bộ đếm bảng, `databaseBytes` toàn cơ sở dữ liệu, kích thước quan hệ (`metrics_samples`, `logs`, `sync_ingested`) và kích thước/số lần quét chỉ mục của `metrics_samples` bằng hồ sơ PostgreSQL của control-plane cục bộ |

### `omnitron telemetry reset` {#telemetry-reset}

Quản trị viên có thể đặt lại riêng metrics và log vận hành trong CLI hoặc Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Quản trị viên có thể xem trước dung lượng lịch sử đã chọn bằng `--dry-run` (mặc định). `--scope` chấp nhận `metrics`, `logs` hoặc `both`. `--review` và `--receipt` yêu cầu một UUID v4 chữ thường và không thể kết hợp với nhau hoặc với `--dry-run`; các cờ `--scope`, `--review` hoặc `--receipt` bị trùng lặp và các tham số vị trí dư thừa sẽ bị từ chối. Thao tác đặt lại sẽ xóa vĩnh viễn lịch sử đó cho tất cả ứng dụng trong cơ sở dữ liệu PostgreSQL của controller (`public.metrics_samples` và/hoặc `public.logs`), bao gồm cả các bản sao đã đồng bộ. Bản ghi kiểm toán, biên nhận đồng bộ, tệp log, bản sao lưu và cơ sở dữ liệu từ xa vẫn được giữ nguyên. Các mục đang xếp hàng hoặc mới phát sinh có thể xuất hiện sau khi đặt lại.

Xác nhận một lần bằng `--review <uuid>` trong cùng phiên và phạm vi trong vòng hai phút. Lỗi kiểm tra hợp lệ trước khi bắt đầu sẽ báo `outcome: "not-started"`. Nếu phản hồi xác nhận bị mất, CLI sẽ thoát với mã trạng thái `1` và trả về `{ scope, outcome: "unknown", receiptCommand }`; hãy kiểm tra bằng `--receipt <uuid>` với cùng phạm vi thay vì lặp lại lệnh đặt lại.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Kiểm tra sức khỏe do ứng dụng báo cáo, trạng thái sẵn sàng đã khai báo và khả năng truy cập HTTP/TCP.
Một tiến trình đang sống hoặc mã HTTP 200 không thể ghi đè lên một kiểm tra ứng dụng thất bại. Nếu không có
tên ứng dụng, lệnh sẽ kiểm tra mọi ứng dụng cục bộ và hạ tầng stack đã khai báo.

Dùng `omnitron --json health-check [app]` để nhận cùng báo cáo ở dạng có cấu trúc. Cả
chế độ văn bản cho người đọc và JSON đều thoát với mã trạng thái 1 khi bất kỳ kiểm tra nào bị suy giảm hoặc không khỏe mạnh;
đầu ra JSON giữ lại từng mục kiểm tra riêng lẻ và lý do của chúng.

### `omnitron discover` {#omnitron-discover}

Quét các container Docker cục bộ và các máy chủ SSH đã đăng ký thông qua
`OmnitronDiscovery.scanAll` để phát hiện các tiến trình và container do Omnitron quản lý
chưa được theo dõi trong registry. Hữu ích khi tiếp nhận một hệ thống máy chủ hiện có.

## Mở rộng quy mô {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Thay đổi kích thước một pool tiến trình đã khai báo trong ứng dụng bootstrap đang chạy. Tên
tiến trình là bắt buộc; không thể thay đổi kích thước ứng dụng classic và tiến trình singleton.
Số lượng phải là số nguyên an toàn dương. Một pool cố định chấp nhận từ 1 đến
`maxInstances` đã cấu hình (hoặc kích thước đã khai báo khi không cấu hình mức tối đa).
Một pool tự động giữ nguyên kích thước ban đầu đã khai báo làm mức tối thiểu và dùng mức
tối đa đã cấu hình, hoặc gấp bốn lần kích thước ban đầu nếu bỏ trống.

Thao tác này thay đổi thành phần runtime cho đến khi khởi động lại. Nó không ghi lại cấu hình
ứng dụng; khi khởi động lại, kích thước đã khai báo được khôi phục và cơ chế mở rộng quy mô tự động vẫn
duy trì hoạt động. Kết quả trả về số lượng quan sát được của pool đã chọn. Đối với agent,
`omnitron --json scale <app> <count> --process <name>` trả về yêu cầu,
kết quả quan sát và `lifetime: "until-restart"`. Nếu yêu cầu đã gửi bị quá thời gian chờ hoặc
kết quả chưa xác định, hãy kiểm tra pool đó trước khi thử lại.

Owner phải công bố `processPoolResize@1`. Một owner phiên bản cũ hơn sẽ từ chối yêu cầu
mà không làm thay đổi ứng dụng. Chỉ cập nhật backend sẽ không bổ sung năng lực này
cho một owner đang chạy.

## Chẩn đoán {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Quét một lượt toàn bộ bản cài đặt, báo cáo các sự cố kèm theo
bằng chứng nhận diện chúng và lệnh khắc phục.

Lệnh này đọc trực tiếp cơ sở dữ liệu thay vì đi qua daemon,
bởi vì một daemon bị mất schema vẫn trả lời các lời gọi RPC
hoàn toàn bình thường.

**Phạm vi kiểm tra.** Mọi `id` của kết quả phát hiện đều bắt đầu bằng tên khu vực
phát sinh, vì vậy bảng dưới đây cũng chính là danh sách mà đầu ra sử dụng:

| Khu vực | Nội dung kiểm tra |
| ------- | ----------------- |
| `daemon` | Liệu nó có phản hồi không, tốc độ nhanh hay chậm, gần đây có khởi động lại không, và có đang tổng hợp metrics hay không |
| `app` | Các ứng dụng được quản lý cùng các tiến trình con của chúng, và đối chiếu các cổng mà chúng khai báo với các cổng mà chúng phản hồi |
| `disk` | Dung lượng trống trên hệ thống tệp của instance và tình trạng Linux RAID hoặc NVMe. [Kiểm tra cảnh báo lưu trữ](./diagnostics.md#host-storage-health). |
| `infra` | Các container hạ tầng, độ mới của probe gốc (`infra.health-probe`), biên dung lượng lưu trữ/MinIO (`infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, `infra.volume-comparison`), các cổng đã publish và các container bị tách khỏi stack |
| `db` | Khả năng kết nối, các bảng mà daemon cần, các migration đang chờ xử lý, và kích thước/độ phình bảng trên `public.logs` và `public.metrics_samples` (bao gồm tuổi của hàng dữ liệu cũ nhất và hướng dẫn xem trước bằng `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Mã nguồn mới hơn đầu ra bản build, mã nguồn chưa từng được build, và daemon cũ hơn bản build mà nó đang chạy |
| `webapp` | Console có đang được phục vụ hay không và proxy của nó có kết nối được tới daemon hay không |
| `logs` | Một thông điệp chiếm phần lớn lỗi trong ngày; tình trạng lặp lại chiếm đa số khi không có một thông điệp đơn lẻ nào nổi bật; các dòng bị lưu hai lần; một thao tác bị thử lại không giới hạn |
| `alerts` | Các quy tắc cảnh báo đang bật nhưng biểu thức của chúng không bao giờ có thể kích hoạt |
| `metrics` | Liệu có bất kỳ chỉ số CPU hoặc bộ nhớ nào được gửi về hay không |
| `project` | Cấu hình của mọi dự án đã đăng ký, được đọc từ tệp thay vì từ daemon |
| `auth` | Những phương thức RPC nào phản hồi mà không cần thông tin xác thực, và liệu daemon có thể truy cập được từ bên ngoài máy chủ này hay không |
| `doctor` | Một bước kiểm tra tự nó bị lỗi, nhờ đó không có khoảng trống nào bị bỏ qua trong im lặng |

| Tùy chọn | Tác dụng |
| -------- | -------- |
| `--json` | Đầu ra có thể đọc bằng máy (xem bên dưới) |
| `--volumes-only` | Kiểm tra các volume đã mount theo yêu cầu (nhóm theo dấu vân tay socket, thiết bị và ID hệ thống tệp, đồng thời phát hiện `capacityVaries`) |
| `--compare-volumes <file>` | So sánh các quan sát về volume đã mount hiện tại với một bản chụp JSON từ `--volumes-only` đã lưu |

Mã thoát là `1` khi có bất kỳ phát hiện nào mang mức độ nghiêm trọng `error`,
nhờ đó lệnh này hoạt động như một cổng kiểm tra trong CI.

**"Không tìm thấy vấn đề nào" có nghĩa là gì.** Một bước kiểm tra không thể chạy
sẽ được báo cáo tách biệt với một bước kiểm tra đã chạy và không phát hiện gì:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Một cơ sở dữ liệu không thể truy cập sẽ kéo theo năm bước kiểm tra không chạy được,
còn một daemon không phản hồi sẽ kéo theo bảy bước. Nếu không có phần đó, một
khoảng trống im lặng và một kết quả sạch sẽ in ra giống hệt nhau, và chúng dẫn
người vận hành đi theo hai hướng trái ngược.

Với `--json`, sự phân biệt tương tự được thể hiện qua hai trường:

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

`ok` có nghĩa là "không phát hiện lỗi nào"; `complete` có nghĩa là "mọi thứ đều đã
được kiểm tra". Một cổng kiểm tra chỉ đọc `ok` sẽ không thể phân biệt một bản
cài đặt khỏe mạnh với một bản cài đặt chưa được kiểm tra.

Các phát hiện mang một `id` ổn định — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable`, v.v. Một mục `skipped` ghi rõ
id mà bước kiểm tra đó lẽ ra đã báo cáo, hoặc `prefix.*` nếu một bước kiểm tra
báo cáo nhiều id.

`project.config-unloadable` là mã rất đáng biết trước khi bạn cần đến
nó: daemon sẽ từ chối khởi động với một cấu hình không thể tải được,
thay vì khởi động mà không có ứng dụng nào, nên phát hiện này chính là điều mà một lệnh
`omnitron up` thất bại trong thư mục dự án đó sẽ báo cho bạn. Bước kiểm tra
đọc trực tiếp từ các tệp thay vì hỏi daemon, vì một daemon đang giữ một cấu hình
đã tải từ nhiều giờ trước không thể cho bạn biết rằng tệp đã bị chỉnh sửa sau đó.

### `omnitron storage roots` {#omnitron-storage-roots}

Xem trước hoặc lưu danh tính hệ thống tệp cục bộ của instance (`device` + `inode`) cho
việc đặt trước theo lô dung lượng lưu trữ controller tùy chọn (có thể khởi tạo qua
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` và
`OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Thêm `--native` để nhắm trực tiếp vào máy chủ cục bộ gốc. Trên một master
daemon được quản lý đã cấu hình các root ảo, các root này cũng kích hoạt
[bảo vệ dự trữ metrics của controller](./observability.md#virtual-host-reserve-protection).
Xem [Storage roots và đặt trước theo lô](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Chẩn đoán chuyên sâu cho một ứng dụng — các service đang mở, phân tích
chi tiết bộ nhớ, các yêu cầu đang chờ xử lý.

| Tùy chọn | Tác dụng |
| -------- | -------- |
| `--graph` | Hiển thị đồ thị phụ thuộc DI trực tiếp thay cho thông tin bộ nhớ/service |
| `--format <mermaid|dot|json>` | Định dạng đồ thị (mặc định `mermaid`) |
| `--focus <token>` | Giới hạn đồ thị vào một token duy nhất cùng bao đóng (closure) của nó |
| `--direction <ancestors|descendants|both>` | Hướng bao đóng (mặc định `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Gọi một phương thức RPC trên một ứng dụng được quản lý:

```bash
omnitron exec api users findById u_42
```

Các đối số được phân tích dưới dạng JSON khi chúng trông giống JSON, ngược lại
sẽ được hiểu là chuỗi.

### `omnitron env <app>` {#omnitron-env-app}

Hiển thị các biến môi trường đã được phân giải cho một ứng dụng (sau khi gộp các ghi đè
cấp project, stack và từng ứng dụng) với các giá trị bí mật được che mặc định. Hỗ trợ
`--json`.

| Tùy chọn | Tác dụng |
| --- | --- |
| `--reveal` | Hiển thị các giá trị bí mật ở dạng văn bản thuần (chỉ dành cho `admin`; gọi `OmnitronDaemon.revealEnv` và ghi lại một mục trong nhật ký kiểm toán) |

## Daemon từ xa {#remote-daemons}

Sử dụng cùng các [kiểm tra vai trò và tiến trình](#check-a-running-node) cho cả node cục bộ và node từ xa.

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Đăng ký một remote (cổng mặc định `9700`) |
| `omnitron remote remove <alias>` | Hủy đăng ký |
| `omnitron remote list` | Liệt kê các remote đã đăng ký |
| `omnitron remote status <alias\|uuid> [--health]` | Kiểm tra các vai trò đang chạy, quan sát của owner và tiến trình ứng dụng theo alias hoặc UUID chính xác của node đã đăng ký (truyền `--health` để bao gồm tình trạng sức khỏe hiện tại của daemon/ứng dụng kèm mã lỗi giới hạn) |

## Vận hành fleet {#fleet-operations}

Tổng hợp trên toàn bộ các remote (và daemon cục bộ).

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron fleet status` | Trạng thái trên toàn bộ fleet |
| `omnitron fleet health` | Tình trạng sức khỏe trên toàn bộ fleet |
| `omnitron fleet metrics` | Metrics tổng hợp trên toàn bộ fleet |
| `omnitron fleet list` | Liệt kê các thành viên fleet kèm độ mới của heartbeat và các revision giữ chỗ (placement-hold) đang hoạt động |
| `omnitron fleet drain <member-id> [--apply]` | Xem trước (mặc định) hoặc đặt lệnh giữ chỗ (placement hold) theo endpoint chính xác; các tiến trình đang chạy vẫn tiếp tục hoạt động |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Xem trước hoặc xóa lệnh giữ chỗ khi thành viên có heartbeat mới (`<= 30s`) và khớp revision |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Xem trước hoặc xóa lệnh giữ chỗ trên một thành viên ngoại tuyến và đánh dấu nó là ngoại tuyến (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Xác minh một pool tài nguyên tĩnh cục bộ đã publish trước đó dựa trên các byte request và receipt được ghim |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Quan sát một quá trình chuyển đổi hệ thống Linux trực tiếp mà không làm dừng workload |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Điều khiển hoặc kiểm tra một quá trình chuyển đổi hệ thống Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external` yêu cầu `--review <sha256>` từ digest biên nhận `runtime update status --journal` đã được chấp nhận của máy chủ để đối soát một bản cài đặt trực tiếp đã hoàn tất độc lập trên một kế hoạch schema-5 chưa được thử |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Đặt hoặc kiểm tra một gói lưu trữ operator user-manager trên Linux đã được rà soát mà không kích hoạt |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Quan sát một user manager trên Linux đã đăng ký và trả về một kế hoạch để phê duyệt riêng |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Chuyển giao một kế hoạch user-manager đã được rà soát tới người nhận đã đăng ký của nó mà không áp dụng |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Thực thi một lần (`execute`) hoặc quan sát (`observe`) chính xác lệnh user-manager đã được phê duyệt |

Đối với hệ thống Linux đã đăng ký, hãy làm theo [chuyển giao và chuyển đổi](./cluster.md#linux-system-delivery).
Đối với tài nguyên ứng dụng, xem [dàn dựng và xuất bản gateway](./releases.md#prepare-gateway).

## Cụm (bầu chọn leader) {#cluster-leader-election}

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron cluster status` | Thẩm quyền đã xác nhận, lý do, độ mới của lease, epoch và các thao tác bị rào theo người nhận. Hỗ trợ `--json` |
| `omnitron cluster step-down` | Giải phóng lease hiện tại với tư cách quản trị viên |

Các thao tác cụm yêu cầu `cluster.enabled: true` trong cấu hình
daemon.

## Bí mật (mã hóa khi lưu trữ) {#secrets-encrypted-at-rest}

| Lệnh | Tác dụng |
| ---- | -------- |
| `omnitron secret set <key>` | Lưu trữ một bí mật bằng đầu vào terminal ẩn hoặc stdin |
| `omnitron secret set <key> --stdin` | Đầu vào stdin tường minh cho tự động hóa |
| `omnitron secret get <key>` | Đọc một bí mật đã được giải mã |
| `omnitron secret list` | Liệt kê tất cả các khóa (ẩn giá trị) |
| `omnitron secret delete <key>` | Xóa một bí mật |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Tạo mới hoặc xoay vòng một cách nguyên tử tệp `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` bên trong `0700`) từ một bí mật JSON trong vault `{ "user", "password" }` cho các [kiểm tra sức khỏe JSON-RPC giới hạn](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` kết nối tới controller cục bộ đang hoạt động đã chọn,
thực hiện một lần đọc vault, xác thực `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) và
các token thông tin xác thực ASCII in được (từ chối `"`, `#`, `\`, và `:` trong `user`),
tuần tự hóa các tiến trình ghi đồng thời thông qua thư mục dàn dựng `.{name}.pending` có quyền `0700`,
gọi `fsync` lên tệp và thư mục cha, rồi đổi tên `health.netrc` vào đúng vị trí
một cách nguyên tử. Lệnh này từ chối symlink, hardlink, các tệp không được quản lý, sai quyền/UID hoặc
kích thước > 4096 byte; một tiến trình ghi bị gián đoạn sẽ để lại `.{name}.pending` chặn các lần
đồng bộ mới cho đến khi người vận hành xác minh tiến trình đã thoát và dọn dẹp thư mục dàn dựng. Hãy mount thư mục
cha ở chế độ chỉ đọc vào container thay vì bind trực tiếp tệp.

Daemon lưu một phong bì mã hóa trong kho lưu trữ trạng thái SQLite của nó; tệp
`~/.omnitron/secrets.enc` trước đây là nguồn di chuyển kế thừa. Một daemon đang chạy nắm
quyền ghi vào vault. Một thao tác ghi RPC bị từ chối không bao giờ quay lại thay đổi các tệp của nó.

Bỏ qua giá trị để nhập không hiển thị ký tự trên terminal, hoặc truyền từ một nguồn
an toàn qua stdin. Đầu vào được giới hạn ở 64 KiB; một ký tự LF hoặc CRLF cuối cùng sẽ bị loại bỏ.
Đầu vào rỗng và các nguồn vị trí/`--stdin` xung đột nhau đều bị từ chối. Giá trị truyền theo
vị trí vẫn tương thích nhưng sẽ phát ra cảnh báo vì lịch sử shell và đối số
tiến trình có thể làm lộ chúng. `secret get` chủ đích in ra giá trị; chỉ sử dụng
nó khi bạn thực sự muốn có đầu ra đó.

Giữ các tham chiếu trong cấu hình dự án, ví dụ
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Các tham chiếu giúp giới hạn
ứng dụng nào được nhận giá trị. Không đặt thông tin xác thực vào tệp mã nguồn,
bundle frontend hoặc đối số lệnh. Mã hóa khi lưu trữ không loại bỏ nhu cầu
bảo vệ cụm mật khẩu của vault, bản sao lưu trạng thái và tài khoản máy chủ.

Triển khai từ xa gửi cấu hình đã phân giải và môi trường migration thông qua
kênh SSH stdin của Xec, thay vì nhúng thông tin xác thực vào đối số lệnh.
Lease triển khai hiện có vẫn rào bảo vệ các thao tác đó. Cấu hình node
được hiện thực hóa thành các tệp riêng tư (0600) để các ứng dụng có thể khởi động lại độc lập
với controller; quản trị viên của máy chủ đó có thể đọc được tệp này. Đầu ra của migration
sử dụng bộ che dữ liệu chẩn đoán dùng chung, nhưng bản thân các ứng dụng vẫn phải tránh tự in ra
các giá trị bí mật. Các migration thất bại hoặc bị gián đoạn không được tự động
thử lại: hãy kiểm tra sổ cái (ledger) của chúng trước khi quyết định có chạy lại hay không.

## Triển khai {#deployment}

### Triển khai dự án — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` thực thi một pipeline triển khai một bước đã đăng ký (được kiểm tra đối chiếu với `OMNITRON_DEPLOYMENT_TARGET` — xem
[Xác minh biên nhận triển khai](./releases.md#deployment-target)) hoặc một quy trình thay thế bản phát hành bất biến được rà soát gốc:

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

Bạn cũng có thể triển khai hoặc khôi phục (roll back) trực tiếp một bản phát hành đã dựng thông qua
`omnitron stack start <project> <stack> --release <id>`. Việc quay lại bản phát hành trước đó sử dụng cùng quy trình được rà soát này với ID trước đó. Đối với stack cục bộ, hãy xem [Ghim stack cục bộ](./releases.md#pin-a-local-stack).

`omnitron deploy app` và `omnitron rollback` được giữ lại dưới dạng lệnh từ chối: chúng thoát với mã khác 0 mà không làm thay đổi ứng dụng nào vì đường dẫn theo từng ứng dụng trước đây của chúng không thể cài đặt phiên bản được yêu cầu cũng như không thể khôi phục artifact cũ hơn. Các mutation RPC tương ứng cũng từ chối thực thi trước khi thực hiện bất kỳ thay đổi nào đối với cơ sở dữ liệu hoặc tiến trình.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Dựng artifact của một ứng dụng mà không phân phối hay khởi chạy nó. Để dựng một bản phát hành kèm commit mã nguồn, manifest và các cổng kiểm tra, hãy dùng `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Hiển thị các địa chỉ onion của dịch vụ ẩn Tor cho mọi container Tor trên máy này, hoặc thu hẹp phạm vi theo một `[project]` và `[stack]` cụ thể. Hỗ trợ cờ toàn cục `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Hạ tầng {#infrastructure}

Quản lý các container hạ tầng (Postgres / Redis / MinIO / tùy chỉnh) được cấp phát theo cấu hình `omnitronConfig.infrastructure` của từng ứng dụng.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron infra up` | Cấp phát và khởi chạy tất cả dịch vụ hạ tầng |
| `omnitron infra down` | Xóa các container thuộc sở hữu của cấu hình độc lập hiện tại và giữ nguyên các volume của chúng. Tùy chọn kế thừa `--volumes` sẽ bị từ chối. |
| `omnitron infra status [--stack <project>/<stack>]` (bí danh `infra ps`) | Kiểm tra máy chủ này, hoặc phân giải một stack đã đăng ký và hiển thị các container cục bộ hoặc các quan sát từ xa theo từng node của nó. [Đọc bảng kiểm kê](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Xem nhật ký của một hoặc tất cả dịch vụ hạ tầng |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Mở shell PostgreSQL của stack cục bộ hoặc chạy câu lệnh SQL một lần. Lệnh trả về mã thoát của client. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Mở shell Redis của stack cục bộ hoặc thực thi một lệnh Redis trên cơ sở dữ liệu đã chọn. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Khi dùng `--stack`, thực hiện rà soát (`--dry-run`), chạy (`--review` + `--request-id` sau khi dừng các ứng dụng bằng `--keep-infrastructure`) hoặc kiểm tra (`--status`) các migration thông qua chủ sở hữu stack đã đăng ký (`OmnitronProject`); thêm `--release <id> --ledger <file>` cho các migration bản phát hành cục bộ đã chuẩn bị với sổ cái theo từng chương trình. Khi không dùng `--stack` trên một hệ sinh thái độc lập, chạy các script `pnpm run migrate` trong workspace theo thứ tự phụ thuộc. Xem [Di trú cơ sở dữ liệu](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Tạo lại các container thuộc sở hữu bằng các volume hiện có của chúng. |

Các thao tác thay đổi hạ tầng trực tiếp yêu cầu một bản cài đặt độc lập. Đối với các dự án khai báo stack có tên, hãy sử dụng vòng đời dự án và stack để cấp phát hoặc xóa container. Một node đã đăng ký cần được cấp phép thông qua giao thức vòng đời cụm. Các thao tác container trực tiếp sẽ xác minh quyền sở hữu và sử dụng Docker ID đã quan sát trước khi xóa.

## Pipeline (tự động hóa Xec) {#pipelines-xec-automation}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron pipeline check <file>` | Xác thực ngoại tuyến định nghĩa JSON và đồ thị phụ thuộc của nó |
| `omnitron pipeline list` | Liệt kê tất cả các pipeline |
| `omnitron pipeline show <id>` | Kiểm tra một định nghĩa và bản sửa đổi hiện tại của nó |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Tạo một định nghĩa JSON, hoặc thay thế bản sửa đổi đã rà soát của nó mà không ghi đè các chỉnh sửa đồng thời |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Lưu trữ bền vững một yêu cầu đã rà soát ổn định mà không thực thi nó |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Nhận quyền xử lý và khởi chạy một yêu cầu đã chuẩn bị một lần |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Tiếp tục từ một điểm kiểm tra đã rà soát mà không chạy lại các công việc đã hoàn thành |
| `omnitron pipeline reconcile <runId>` | Kiểm tra các biên nhận khởi chạy từ xa mà không điều phối công việc mới |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Đọc bản sửa đổi hiện tại và gửi nó để thực thi |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Kiểm tra các bước, lượt thử, trạng thái, đầu ra được lưu giữ và tùy chọn xác minh biên nhận shell |
| `omnitron pipeline cancel <runId>` | Yêu cầu hủy và chờ quá trình thực thi thuộc sở hữu kết thúc |

Tất cả các phương thức RPC của pipeline đều yêu cầu quyền `admin`. Các tham số là dữ liệu, không phải nội dung thay thế mã nguồn. Các lượt chạy thất bại, bị hủy hoặc bị gián đoạn sẽ trả về mã thoát khác 0 cho lệnh kiểm tra trạng thái. Xem [Tự động hóa Xec](./automation.md) để biết định nghĩa, giới hạn và hành vi khôi phục.

## Sao lưu {#backups}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron backup create [database]` | Sao lưu một cơ sở dữ liệu, hoặc toàn bộ cơ sở dữ liệu của các stack được cấp phát cục bộ nếu không truyền tham số |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Thu thập nội dung đối tượng hiện tại của một bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Thu thập danh tính onion của một stack |
| `omnitron backup full` | Duyệt qua các cơ sở dữ liệu của stack, các MinIO bucket đã khai báo, khóa Tor và trạng thái daemon trên host này |
| `omnitron backup list` | Liệt kê các bản sao lưu kèm ID, stack, đích và bucket của chúng |
| `omnitron backup restore <id>` | Khôi phục về nguồn gốc đã ghi nhận |
| `omnitron backup schedule <target> <cron>` | Lập lịch cho một cơ sở dữ liệu, `all` cơ sở dữ liệu, hoặc một lượt `full` |
| `omnitron backup schedules` | Hiển thị các lịch trình đã cấu hình, kết quả gần nhất và lần chạy tiếp theo |
| `omnitron backup unschedule <target>` | Xóa một lịch trình |

Để bỏ qua một cơ sở dữ liệu cục bộ khỏi lượt chạy định kỳ `all` hoặc `full`, hãy cấu hình
[danh sách loại trừ cơ sở dữ liệu theo lịch](./configuration.md#scheduled-database-exclusions)
trên daemon sở hữu lịch trình đó. `omnitron backup schedules` xác định các cơ sở dữ liệu chỉ dành cho sao lưu thủ công. Đầu ra JSON của lệnh bao gồm `scheduledDatabaseExclusions` đã tải và `excludedDatabases` của từng lượt chạy. Lệnh thủ công `omnitron backup create catalog/dev/cache` vẫn thu thập cơ sở dữ liệu được chọn.

Hãy sử dụng project và stack tường minh cho các bản sao lưu tài nguyên. Hạ tầng được giữ lại trong khi các tiến trình ghi của ứng dụng bị dừng vẫn có thể truy cập địa chỉ bình thường. Daemon sẽ xác minh quyền sở hữu container và sử dụng ID bất biến của container đó. Chỉ mục lưu trữ ghi lại project, stack và bucket; tác vụ khôi phục sẽ từ chối nguồn gốc không khả dụng thay vì tự chọn một stack khác. Các bản lưu trữ cũ không có siêu dữ liệu nguồn gốc yêu cầu phải có chính xác một đích cục bộ đủ điều kiện. Các bản lưu trữ đối tượng cũ tham chiếu đến bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Việc tạo bản sao lưu và khôi phục yêu cầu quyền quản trị viên. Các client CLI và Console dùng chung hợp đồng Netron `OmnitronBackups`; `createArtifactBackup` nhận
`{ project, stack, kind: 'storage-objects', bucket }` hoặc
`{ project, stack, kind: 'tor-keys' }`.

Một lượt `full` báo cáo độc lập cho từng đích, bao gồm cả danh mục bucket chưa khai báo và các lỗi phát sinh. Lượt chạy này bao phủ các tài nguyên đã cấp phát trên daemon tiếp nhận yêu cầu; nó không tự động liên hệ tới các daemon từ xa. Danh mục MinIO bucket được lấy từ mục `buckets` đã khai báo của stack. Lệnh thu thập artifact tường minh có thể chỉ định một bucket khác trên cùng dịch vụ đã cấp phát đó.

Nội dung đối tượng được truyền tải qua pipeline sao lưu dùng chung với mức độ đồng thời có giới hạn. Mỗi tác vụ sở hữu một thư mục thông tin xác thực riêng; thông tin xác thực không xuất hiện trong các tham số lệnh trên host. Một snapshot chỉ được phát hành sau khi quá trình truyền tải và xác thực bản lưu trữ hoàn tất. Các thay đổi trong danh mục suốt quá trình sao chép, tên đối tượng không được hỗ trợ và các tên xung đột trên hệ thống tệp di động sẽ gây ra lỗi tường minh.

Các bản lưu trữ đối tượng này bảo toàn dữ liệu byte hiện tại, không lưu lịch sử phiên bản S3, chính sách, siêu dữ liệu đối tượng hoặc thẻ (tag). Một lượt chạy đầy đủ không phải là một snapshot nguyên tử trên toàn bộ các dịch vụ. Hãy tạm dừng các tiến trình ghi khi cần tính nhất quán ở mức ứng dụng. Tác vụ khôi phục sẽ ghi đè các khóa đã lưu trữ, giữ nguyên các khóa khác và yêu cầu bucket đích phải tồn tại sẵn. Nếu quá trình khôi phục bị gián đoạn, hãy đối soát đích đến trước khi cho các tiến trình ghi hoạt động trở lại.

Các bản dump cơ sở dữ liệu sử dụng tệp tạm riêng tư và một thời hạn chung cho tiến trình cục bộ, quá trình nén, ghi tệp và phát hành. Ngân sách thời gian truyền tải cơ sở dữ liệu mặc định là 30 phút cho mỗi lần dump hoặc khôi phục. Hãy cấu hình giá trị này trên từng daemon, như được mô tả trong
[chính sách sao lưu cơ sở dữ liệu](./configuration.md#database-backup-policy). Đích đến được tạo theo chế độ độc quyền; tệp đã tồn tại không bao giờ bị ghi đè. Nội dung tệp và thư mục chứa được đồng bộ xuống đĩa trước khi xác nhận phát hành thành công. Nếu không thể xác nhận việc phát hành hoặc lập chỉ mục, tệp đích hoàn chỉnh vẫn được giữ lại và thông báo lỗi sẽ nêu rõ tên tệp cùng tình trạng chưa xác định. Hãy kiểm tra đường dẫn đó và chỉ mục sao lưu trước khi lặp lại tác vụ.

Các bản ghi `.meta.json` lịch sử chỉ bị xóa sau khi chỉ mục SQLite xác nhận bền vững cùng danh tính và siêu dữ liệu đó. Lỗi cơ sở dữ liệu, bản ghi xung đột hoặc việc xóa tệp thất bại sẽ giữ lại tệp nguồn để thử lại sau. Cơ chế này bảo vệ chỉ mục; nó không xác minh rằng một bản lưu trữ có thể khôi phục thành công dữ liệu của ứng dụng hay không.

Các yêu cầu thất bại, thu thập một phần và một lượt thu thập rỗng sẽ trả về mã thoát CLI khác không. Các thao tác thay đổi trạng thái khôi phục và lịch trình yêu cầu xác nhận thành công rõ ràng. Các lệnh đọc phân biệt giữa dữ liệu chẩn đoán bị thiếu và một chỉ mục rỗng, đồng thời vẫn hiển thị các stack chưa được sao lưu ngay cả khi chưa có bản sao lưu hay lịch trình nào. Một lượt chạy theo lịch đã thất bại trước đó vẫn tiếp tục hiển thị dưới dạng cảnh báo trong các truy vấn trạng thái thành công sau này.

`omnitron backup schedules` báo cáo ngân sách truyền tải cơ sở dữ liệu hiệu lực và
`databaseFreshness` (`source: 'postgres-index'`, phân loại các cơ sở dữ liệu PostgreSQL cục bộ đã kiểm kê thành `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, cùng với `unreachableStacks` và `inventoryIncomplete`, cũng có mặt trong `omnitron backup list`) bên cạnh các lịch trình và kết quả gần nhất của chúng; cờ `--json` trả về cùng dữ liệu chẩn đoán đó. Ngân sách hết hạn là một tác vụ thất bại, không bao giờ được coi là một bản sao lưu một phần thành công. Các tác vụ khôi phục PostgreSQL bỏ qua tệp khởi động `psql` cá nhân và dừng ngay tại lỗi SQL đầu tiên. Cả lỗi SQL lẫn quá thời gian đều không hoàn tác (rollback) các câu lệnh đã áp dụng vào đích: quá trình khôi phục không nằm trong một giao dịch (transaction) duy nhất. Hãy giữ các tiến trình ghi ở trạng thái dừng và kiểm tra đích đến trước khi quyết định khôi phục lại hay phục hồi theo cách khác.

Việc một Docker client cục bộ thoát không chứng minh rằng lệnh bên trong container của nó đã dừng. Pipeline sẽ báo cáo trạng thái dọn dẹp chưa được giải quyết thay vì khẳng định tiến trình đã kết thúc. Ngân sách cơ sở dữ liệu áp dụng cho từng lần dump hoặc khôi phục PostgreSQL trên daemon này; các lượt truyền tải S3 và bản lưu trữ Tor có các giới hạn riêng. Tính năng ghi đè theo từng cơ sở dữ liệu và xác minh kết thúc lệnh exec trong container hiện chưa được triển khai.

### Kiểm tra và đối soát một tác vụ {#backup-operation-recovery}

**Khả dụng từ Omnitron 0.4.13.** Các lệnh này phơi bày hợp đồng tác vụ `OmnitronBackups` hiện có. Chúng sử dụng cùng các biên nhận (receipt) như controller; không có sổ đăng ký tác vụ CLI riêng biệt.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` liệt kê các lần thử sao lưu và khôi phục chưa hoàn tất. Khi truyền vào một UUID đầy đủ, lệnh sẽ đọc lần thử đó, bao gồm cả lịch sử kết thúc của nó. Thao tác kiểm tra là chỉ đọc. Việc hủy và đối soát yêu cầu quyền quản trị viên và đúng phiên bản chỉnh sửa (revision) đã được kiểm tra. Một revision cũ sẽ thất bại mà không tự động lấy revision mới hơn để lặp lại hành động.

`reconcile` quan sát cùng một lượt thực thi đó; lệnh này không bao giờ lặp lại một quá trình dump hoặc khôi phục.
`cancel` yêu cầu bên sở hữu dừng lần thử đó và chờ xác nhận trong thời gian giới hạn. Một lần đối soát thành công có thể trả về một bản sao lưu **thất bại**: điều đó có nghĩa là việc thực thi đã dừng của nó đã được xác nhận, chứ không phải một bản lưu trữ đã được tạo. Kết quả chưa hoàn tất hoặc không xác định trả về mã thoát khác không và `BACKUP_OUTCOME_UNCONFIRMED`, kèm theo toàn bộ biên nhận trong lỗi JSON. Một lần thử chưa được xem xét sẽ giữ nguyên quyền chiếm giữ tài nguyên của nó. Cả hai lệnh đều không nâng cấp một bản lưu trữ chưa hoàn chỉnh hoặc tự tạo ra một ID container khi việc tạo container chưa được xác nhận.

Trong một backend được build với `982499fb`, một lượt truyền tải cơ sở dữ liệu quá hạn sẽ mang mã `BACKUP_DEADLINE_EXCEEDED`. Hãy đọc trường `state` của nó trước khi hành động. Biên nhận `failed` xác nhận rằng quá trình thực thi đã kết thúc. Biên nhận `unknown` có nghĩa là thời hạn đã hết và quá trình thực thi vẫn cần được đối soát. UUID tác vụ liên kết biên nhận với thông tin chẩn đoán của daemon kèm theo giai đoạn truyền tải và số byte của bản lưu trữ. Trên các bản build cũ hơn, hãy tra cứu lượt chạy theo lịch tương ứng hoặc lỗi daemon khi một biên nhận chỉ báo cáo `BACKUP_FAILED`.

### Xem xét bản sao lưu không rõ kết quả {#backup-unknown-review}

**Khả dụng từ Omnitron 0.4.13.** Khi quá trình đối soát trên executor không thể xác định kết quả của một bản sao lưu cơ sở dữ liệu, quản trị viên có thể sử dụng `omnitron backup acknowledge` để cho phép thực hiện một bản sao lưu mới mà không khẳng định bản sao lưu cũ đã thành công, thất bại hay đã dừng:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Lệnh này ghi lại tác nhân đã xác thực, lý do, dấu thời gian và revision đã xem xét vào trong biên nhận gốc. Trạng thái của nó vẫn giữ là `unknown`; không có bằng chứng hoàn tất hay bản lưu trữ được chứng nhận nào. Các bản lưu trữ hiện có và các tệp tạm chưa được giải quyết vẫn được giữ nguyên vẹn. ID tác vụ cũ không thể chạy lại. Một ID sao lưu **mới** có thể chiếm quyền đối với cơ sở dữ liệu, trong khi tác vụ khôi phục và các tác động khác lên tài nguyên đó vẫn bị chặn cho đến khi quá trình đối soát gốc (native reconciliation) xác nhận lượt thực thi cũ đã dừng hoặc không còn tồn tại. Controller từ chối việc xem xét khi nó vẫn đang sở hữu lần thử đó hoặc đang chuẩn bị bàn giao runtime. `backup operations` vẫn tiếp tục hiển thị các lần thử `unknown` đã được xem xét.

Mã thoát bằng không chỉ xác nhận rằng kết quả xem xét đã được ghi nhận. Sau khi nhận phản hồi bị gián đoạn, hãy kiểm tra biên nhận gốc thay vì lặp lại quyết định với một revision mới hơn. Các lệnh hủy và đối soát vẫn giữ nguyên các bước kiểm tra kết quả riêng của chúng.

Đối với một controller có trước RPC này, cờ `--offline` sử dụng cùng nhật ký tác vụ đó. Lệnh này yêu cầu tất cả dịch vụ được quản lý phải dừng thông qua vòng đời thông thường, bên sở hữu đã ghi nhận phải tắt sạch sẽ kèm bằng chứng tiến trình gốc, và một runtime được chọn phải hỗ trợ xem xét bản sao lưu. Bản thân lệnh này **không** tự dừng các dịch vụ. Hãy chuẩn bị khung thời gian bảo trì và phương án khôi phục (rollback) trước khi đi theo luồng này; lệnh trực tuyến thông thường không yêu cầu tắt dịch vụ trên một controller có hỗ trợ.

Một khi kết quả xem xét đã được ghi lại, việc chọn runtime, thay thế backend và phục hồi sẽ từ chối bất kỳ controller nào không thể bảo toàn lịch sử và giới hạn khôi phục của nó. Quá trình rollback phải giữ lại một backend tương thích, ngay cả khi các bản phát hành ứng dụng hoặc bên sở hữu thực thi quay về phiên bản trước đó. Đây là một quyết định phê duyệt đầu vào (admission decision), không phải là việc sửa chữa biên nhận thực thi bị thiếu.

Các lịch trình được lưu bền vững qua các lần khởi động lại daemon; chúng không chạy trong lúc daemon đang tắt. Quá trình thu thập đang hoạt động, khôi phục và giữ lại theo lịch trình sẽ chặn việc bàn giao backend. Quá trình chuẩn bị sẽ tạm dừng việc tiếp nhận lịch trình, và một lần bàn giao bị hủy bỏ sẽ kích hoạt lại các lịch trình đã lưu bền vững.

Omnitron 0.4.9 cũng thiết lập rào chắn (fence) cho các tác vụ `OmnitronBackups.deleteBackup` tường minh. Việc xóa bản lưu trữ diễn ra bất đồng bộ, do đó việc xóa tệp lớn không làm dừng RPC hay heartbeat. Quá trình khôi phục và xóa trên cùng một bản lưu trữ được tuần tự hóa; các bản lưu trữ độc lập vẫn hoạt động độc lập. Một thao tác xóa chỉ được xác nhận sau khi các tệp và mục nhập chỉ mục của nó đã bị xóa bỏ. Khi gặp lỗi, hãy kiểm tra ID được báo cáo trước khi thử lại: các tệp có thể đã không còn trong khi chỉ mục vẫn lưu trạng thái dọn dẹp chưa hoàn tất. Việc liệt kê không bao giờ tự động hoàn tất thao tác xóa đó một cách ngầm định.

## Kubernetes {#kubernetes}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Liệt kê các pod Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Thay đổi số lượng bản sao (scale) của một deployment |

## Node (máy hạ tầng) {#nodes-infrastructure-machines}

Đăng ký máy vật lý / máy ảo cho các thao tác toàn fleet và
triển khai từ xa. Khác với `remote daemons` — các node là mục tiêu SSH
có thể đang chạy hoặc không chạy daemon.

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron node list` (bí danh `ls`) | Danh sách các node đã đăng ký và trạng thái kết nối quan sát gần nhất. `--json` trả về đầy đủ ID trong `data.nodes`. |
| `omnitron node add ...` | Đăng ký một node (xem các cờ bên dưới) |
| `omnitron node update <id> ...` | Cập nhật một node |
| `omnitron node remove <id>` (bí danh `rm`) | Xóa một node |
| `omnitron node check [id]` | Kiểm tra kết nối (tất cả các node nếu bỏ trống) |
| `omnitron node ssh-keys` | Liệt kê các SSH key khả dụng từ `~/.ssh/` |
| `omnitron node reconcile <node>` | Kiểm tra các metric lịch sử chưa được xác minh; chỉ dành cho quản trị viên |
| `omnitron node alert-drill <node> [--reconnect]` | Đưa vào hàng đợi và xác minh một [sự cố kiểm thử được đánh dấu](./observability.md#alert-drill) từ một worker đã đăng ký. Yêu cầu quyền quản trị viên. |

Sử dụng `omnitron --json node list` cho tự động hóa toàn fleet. Mỗi node bao gồm ID đầy đủ, các endpoint, runtime, tag và trạng thái gần nhất. Trạng thái null có nghĩa là controller chưa có quan sát nào. Lệnh này cũng hoạt động với các controller phiên bản cũ hơn.

Công cụ trình duyệt và CLI diễn giải kết quả kiểm tra node thô có thể import
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` và các kiểu `OmnitronCheck` /
`OmnitronFinding` từ `@omnitron-dev/omnitron/node-check`. Thư viện này phân loại
mọi quan sát thành `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
để lỗi timeout SSH hoặc đầu ra sai định dạng không bao giờ bị hiểu nhầm là `not-installed` hay
`not-running`.

Đối với xác thực bằng SSH key, sổ đăng ký node lưu giữ tham chiếu tệp hoặc private key đã mã hóa. Khi đọc hoặc chỉnh sửa một node sẽ hiển thị **Giữ khóa đã lưu (Keep stored key)** đối với khóa nhúng trực tiếp. Việc thay đổi host, port hoặc tài khoản SSH của node yêu cầu lựa chọn thông tin xác thực một cách tường minh. Các khóa nhúng hiện có sẽ được chuyển vào vault khi khởi động. Nếu vault không khả dụng, thông tin xác thực gốc sẽ được giữ lại để phục hồi và controller sẽ báo cáo quá trình di trú đang chờ xử lý.

`node reconcile` ở chế độ chỉ đọc trừ khi có cờ `--restore`. Lệnh này đối chiếu các mẫu
nguồn được giữ lại với PostgreSQL dựa trên dấu thời gian gốc, giá trị và các nhãn đã
chuẩn hóa. Các mẫu khớp nhau được tái sử dụng; các mẫu bị thiếu được khôi phục thông qua
giao dịch lưu trữ bền vững của Titan. Nguồn chỉ chấp nhận bằng chứng sau khi giao dịch đó được commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` mặc định là `1` và chấp nhận giá trị `1..2000`; mỗi trang chứa tối đa 256 mục
và 2 MiB. Đầu ra JSON bao gồm các bộ đếm, các hàng nguồn chưa được giải quyết và một đối tượng `continuation`.
Tiếp tục các giá trị `after`, `through` và `epoch` của đối tượng này bằng `--after`, `--through` và
`--epoch`. Sau khi xác nhận thất bại, hãy thử lại với cùng con trỏ đó. Lặp lại một
lần sửa chữa đã hoàn tất sẽ không tạo ra mẫu mới.

Nguồn phải hỗ trợ giao thức đối soát. Một node cũ hơn không có mục nào chưa
xác minh sẽ phản hồi như một thao tác không làm gì (no-op). Đối với node cũ hơn có khoảng trống dữ liệu, hãy chuẩn bị
bản cập nhật tương thích hoặc một worker bảo trì đã được rà soát; lệnh này không âm thầm
thực thi mã SSH. Xem [đối soát lịch sử](./cluster.md#reconcile-historical-metric-receipts).

### Các cờ của `omnitron node add` {#omnitron-node-add-flags}

| Cờ | Bắt buộc | Mặc định |
| ---- | -------- | ------- |
| `--name <name>` | có | — |
| `--host <host>` | có | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (hoặc `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Dấu nhắc terminal ẩn, hoặc đọc từ pipe |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Với `--ssh-secret-stdin`, terminal tương tác hiển thị dấu nhắc được che ký tự: nhấn **Enter**
để gửi mật khẩu hoặc cụm mật khẩu của khóa, và **Ctrl+C** để hủy mà không thay đổi node.
Dữ liệu qua pipe được đọc cho đến EOF; một ký tự LF/CRLF cuối cùng sẽ bị loại bỏ, trong khi khoảng trắng được giữ nguyên.
Đầu vào được giới hạn ở 64 KiB. Secret không bao giờ được truyền dưới dạng đối số dòng lệnh.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

Trong `node update`, secret thuộc về phương thức xác thực đã đăng ký của node trừ khi
`--ssh-auth` thay đổi tường minh phương thức đó. Do đó, một node hiện có xác thực bằng key sẽ nhận cụm
mật khẩu của key mà không cần lặp lại `--ssh-auth key`.

## Webapp (giao diện Console) {#webapp-console-ui}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron webapp build` | Build gói React + Vite |
| `omnitron webapp start [-f]` | Khởi động Console và bật tự động khởi động; `-f, --force` thay thế tường minh container thuộc sở hữu của thực thể này |
| `omnitron webapp stop` | Dừng Console của thực thể này và tắt tự động khởi động |
| `omnitron webapp status` | Đọc trạng thái của container và địa chỉ đã công bố |
| `omnitron webapp open` | Mở Console, khởi động tạm thời nếu cần mà không làm thay đổi cấu hình tự động khởi động |

Omnitron 0.4.13 cung cấp một vòng đời Console thống nhất cho CLI và daemon. Thao tác khởi động (start) sử dụng
socket quản trị viên cục bộ của daemon đang phục vụ cùng các cổng và
chính sách công bố đã cấu hình của nó. Kiểm tra trạng thái (status) và dừng (stop) kiểm tra Docker một cách độc lập, vì vậy một backend
gặp sự cố không ngăn cản việc dừng Console của nó. Một bản cập nhật runtime đã rà soát đang hoạt động
sẽ giữ quyền đối với các thay đổi Console cho đến khi biên nhận của nó đạt trạng thái kết thúc.
Các thao tác vòng đời cục bộ này sử dụng cơ chế khóa gốc của macOS/Linux.

Cả năm lệnh đều hỗ trợ cờ toàn cục `--json`. Đầu ra của lệnh build bao gồm `distPath` và
`durationMs`; đầu ra tiến trình con của trình build được ghi lại. Lệnh start báo cáo các trường quan sát được gồm
`running`, `healthy`, `port`, `url` và `autoStart`; lệnh stop báo cáo `stopped` và
`autoStart`. Giá trị `autoStart` bằng null nghĩa là không có cấu hình daemon nào được lưu trước đó để
cập nhật. Lệnh open chờ trình khởi chạy trình duyệt hệ thống và báo cáo `browserOpened`
cùng việc liệu nó có khởi động Console trước đó hay không.

Các lỗi vòng đời phân biệt giữa `outcome: "not-started"` (ví dụ: daemon
không tồn tại), `"unknown"` (thao tác container thất bại và có thể đã thực hiện các thay đổi
một phần), và `"applied"` (hành động Console đã hoàn tất, nhưng một bước tiếp theo,
chẳng hạn như mở trình duyệt hệ thống, bị lỗi). Kết quả applied
không phải là một rollback. Hãy kiểm tra `omnitron --json webapp status` trước khi thử lại.


## Cơ sở tri thức (MCP) {#knowledge-base-mcp}

| Lệnh | Tác dụng |
| ------- | ------ |
| `omnitron kb mcp` | Khởi động máy chủ MCP stdio cho các trợ lý AI |
| `omnitron kb index [--full] [--watch]` | Đánh chỉ mục lại cơ sở tri thức |
| `omnitron kb status` | Tình trạng và số liệu thống kê chỉ mục KB |
| `omnitron kb query <question>` | Kiểm thử một truy vấn đối với KB |

## Mã thoát {#exit-codes}

| Mã | Ý nghĩa |
| ---- | ------- |
| `0`  | Thành công |
| `1`  | Lỗi chung (không thể kết nối daemon, lỗi ủy quyền/RPC, lỗi cấu hình, cổng kiểm tra thất bại hoặc tác nhân chặn) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, sai lệch checksum khi chạy `migrate verify`, `OmnitronCluster` không khả dụng khi chạy `cluster status`, hoặc bằng chứng `stack diagnose` / `release status` không đầy đủ |
| `130` | Bị ngắt bởi `Ctrl+C` (`SIGINT`) |

Kết hợp với đầu ra `--json`, điều này đủ để điều khiển bất kỳ pipeline CI hoặc
agent nào.

## Mẹo sử dụng {#tips}

- **`omnitron --json status | jq ...`** — chuyển hướng (pipe) sang jq cho mọi
  bước kiểm tra có thể viết script.
- **`omnitron logs my-app -f --grep error`** — thu hẹp theo dõi theo một
  mẫu lỗi phổ biến.
- **`omnitron exec my-app users findById '"u_42"'`** — lưu ý
  chuỗi JSON được đặt trong dấu ngoặc kép cho đối số.
- **`omnitron status` trước khi chạy `up`** — kiểm tra những gì đang
  chạy giúp tránh vô tình khởi động hai lần.
- **`omnitron --json`** trong quy trình làm việc của agent — không bao giờ phân tích cú pháp
  đầu ra được định dạng màu sắc/kiểu cách; định dạng đó không ổn định.

## Bản phát hành {#releases}

`omnitron release` xây dựng và xác minh các artifact từ các commit của dự án và runtime.
Xem [Bản phát hành và xác minh](./releases.md) để biết các lệnh build, chứng thực,
truyền tải kho lưu trữ artifact và lưu giữ.

Sử dụng `omnitron release status <project>` để xem trạng thái stack hiện tại, khả năng
kết nối tới node và số lượng ứng dụng bên cạnh các lần triển khai được ghi nhận gần nhất của chúng.
`--json` mang lại cùng bằng chứng đó. Mã thoát `2` báo hiệu một câu trả lời không đầy đủ,
bao gồm danh tính bản phát hành hiện tại chưa được báo cáo; không được coi đó là
"chưa có gì được triển khai". `release list` và `show` mô tả các artifact của controller
và lịch sử kiểm toán, không phải khẳng định rằng các artifact đó hiện đang chạy.

`omnitron release status <project> --inspect-installed` bổ sung bước kiểm tra chỉ đọc
tường minh đối với các tệp lưu trữ (archive) được giữ lại, bootstrap và bản build framework
được báo cáo của từng stack. Thao tác này không khởi động lại ứng dụng hay thay đổi bằng chứng khởi chạy của chúng.
Mã băm SHA-256 và số byte của tệp lưu trữ giúp nhận diện mọi bản phát hành khớp trong danh mục; các chỉnh sửa,
kết quả khớp mơ hồ và backend node không khả dụng vẫn được hiển thị rõ. Đầu ra JSON lưu các
kết quả này trong `installed`, tách biệt với các biên nhận khởi chạy đã xác minh và lịch sử kiểm toán.
Một bootstrap khớp chỉ là kiểm tra một phần, không phải bằng chứng cho toàn bộ mã nguồn đã cài đặt hoặc đã nạp.
Thao tác này khả dụng cho người xem (viewer) và bị giới hạn bởi số lượng node, tệp lưu trữ và thời gian.

## Các lệnh vận hành bổ sung {#additional-operational-commands}

| Lệnh | Hành vi và các tùy chọn quan trọng |
| --- | --- |
| `omnitron stack account <project> <stack>` | Chạy công cụ tài khoản của dự án trên một stack từ xa. `--username` tạo tài khoản và lưu mật khẩu được sinh ra vào vault; `--show` và `--census` dùng để kiểm tra. `--remove` yêu cầu ID tài khoản. Dự án tự cung cấp mô hình vai trò và phần triển khai công cụ. |
| `omnitron stack maintenance <project> <stack> [action]` | Theo mặc định sẽ đọc khóa bảo trì gateway. `on --minutes 15` đặt khóa có thời hạn; `off` giải phóng khóa. Truyền `--user-hold <hex>` cùng với `--json` (không cho phép dùng `--minutes`) cho các hành động bảo trì cặp người dùng đã được xét duyệt gồm `review`, `hold`, `verify` và `release`. |
| `omnitron remote restart <alias> <app>` | Khởi động lại ứng dụng có tên tương ứng trên một daemon từ xa đã đăng ký. |
| `omnitron fleet rollout import <runtimes...>` | Tiếp nhận các bản dựng Linux đã niêm phong dưới tài khoản controller. Các lần nhập giống hệt nhau sẽ tái sử dụng mục danh mục bất biến. |
| `omnitron fleet rollout builds` | Liệt kê các commit trong danh mục, kiến trúc, phiên bản Node và digest. Hỗ trợ `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Lưu một lô và bắt đầu quá trình thẩm định. `--stage` phân phối các bản dựng danh mục khớp tương ứng. `--apply` gửi kế hoạch sau khi mọi node đạt chuẩn. `--wait` theo dõi quá trình thẩm định hoặc kích hoạt. Dùng `--request-id <uuid>` để gửi yêu cầu đảm bảo tính bất biến (idempotent). |
| `omnitron fleet rollout apply <id>` | Bắt đầu bản cập nhật backend được quản lý đã xét duyệt theo đúng thứ tự trong kế hoạch. |
| `omnitron fleet rollout status [id]` | Đọc kế hoạch đã lưu (bao gồm `Selection revision at preflight <N>` / `preflightSelectionRevision`) và kết quả của từng máy chủ. Dùng `--wait` để theo dõi. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Kiểm tra lại kết quả chưa chắc chắn dựa trên bằng chứng hiện tại của node (dùng `--superseded-by` khi đối chiếu với một commit đã niêm phong mới hơn). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|delivery-import\|delivery\|delivery-recipient\|inspect-stage-fence\|recover-stage-fence` | Các lệnh phân phối hệ thống Linux đã ghi danh, tiếp nhận receiver và khôi phục stage-fence thụ động. Xem [Phân phối hệ thống Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Các lệnh phân phối cặp user-manager trên Linux, gắn kết kế hoạch và bàn giao resident dùng một lần. Xem [Phân phối hệ thống Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Lưu giữ các nhóm tài nguyên tĩnh bất biến qua các bản phát hành trên một node từ xa hoặc cục bộ (`--local`). Xem [Các nhóm tài nguyên tĩnh bất biến](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Quy trình custodian qua Unix-socket cục bộ để phê duyệt song phương Ed25519 + X25519 đối với các liên kết hạ tầng kế thừa. Xem [Liên kết hạ tầng được giữ lại](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Kiểm tra các CLI nhà cung cấp Agent Studio được cài đặt cục bộ và mức độ sẵn sàng của adapter. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Kết nối một adapter gói đăng ký cục bộ với không gian làm việc của dự án hoặc phòng lập kế hoạch. Xem [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Xây dựng và cài đặt Omnitron trên các node đã đăng ký. Bắt đầu với `--dry-run`; `--keep` kiểm soát số phiên bản được giữ lại. Cây làm việc có thay đổi chưa commit yêu cầu `--allow-dirty`. |
| `omnitron secret generate <key>` | Tạo một secret trong vault mà không in giá trị ra màn hình. `--bytes` nhận giá trị từ 16–1024, mặc định 32; `--encoding` chấp nhận base64, base64url hoặc hex. |
| `omnitron secret copy <from> <to>` | Sao chép giá trị giữa các khóa trong vault mà không in ra màn hình. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Tạo cặp mật khẩu RPC và giá trị xác thực bitcoind. Yêu cầu `--user-key` và `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Kiểm tra các dịch vụ trên máy chủ từ xa mà không làm thay đổi chúng. Các bộ chọn tùy chọn có thể lặp lại: `--unit`, `--path`, `--snap`, `--config`. Các khóa cấu hình chứa thông tin xác thực sẽ bị từ chối. |
| `omnitron audit` | Liệt kê các thay đổi của control-plane, mới nhất trước. Lọc bằng `--action`, `--resource`, `--actor` và `--before`. Tiếp tục trang với `--before-id <entry-id>`; không kết hợp hai tùy chọn con trỏ này với nhau. `--limit` nhận giá trị 1–500, mặc định 50. |

Các chế độ dọn dẹp tài khoản thuộc về công cụ của dự án: `--leftovers` thực hiện
thống kê kiểm kê, `--leftovers rehearse` xem trước việc xóa trong các giao dịch
được hoàn tác (rolled-back), và `--leftovers apply` yêu cầu thực hiện xóa và commit.
Hãy kiểm tra bản kiểm kê và chính sách của dự án trước khi áp dụng dọn dẹp.

Biên nhận kế hoạch fleet hiển thị `backupOperations` của từng mục tiêu. CLI và Console
hiển thị ID, bản sửa đổi và tài nguyên của chúng trước khi áp dụng kế hoạch. Các bản
lưu trữ đã hoàn tất vẫn khả dụng. Lần chạy đã kết thúc không cần hủy; các lần chạy đang
hoạt động mới hoặc có thay đổi đòi hỏi phải xét duyệt lại. Cơ chế hoàn tác tự động không
có quyền hủy các bản sao lưu được bắt đầu sau khi lập kế hoạch.

## Khôi phục fleet và ingress của máy chủ {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` yêu cầu node được chọn khôi phục quá trình
kích hoạt gói từ biên nhận của nó. Sử dụng biên nhận do thao tác tương ứng tạo ra;
khôi phục không phải là một bản phát hành mới hay lệnh để triển khai các tệp tùy ý.

`omnitron infra ingress` quản lý ingress do máy chủ sở hữu độc lập với các stack
ứng dụng. Các thao tác điều khiển bằng manifest sử dụng `expectedGeneration` cho bước
kiểm tra compare-and-swap, nhờ đó một kế hoạch lỗi thời không thể ghi đè trạng thái chủ
sở hữu mới hơn:

- `omnitron --json infra ingress configure <host.json>` — thiết lập proxy máy chủ bất biến một lần
- `omnitron --json infra ingress status` — đọc các generation đã cấu hình và quan sát được, `ownerRevisions` và `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — kiểm tra tiếp nhận chỉ đọc (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — dàn dựng bất biến + chạy `nginx -t` thực tế (`nativeConfigValidated: true`, trả về `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — công bố symlink nguyên tử + xác nhận loopback (hỗ trợ `preparedOwnerRevision` và `takeover` kế thừa ban đầu)
- `omnitron --json infra ingress remove <manifest.json>` — gỡ bỏ một chủ sở hữu `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — hoàn tác một chủ sở hữu bằng `fromGeneration`, `expectedGeneration` và `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — hoàn tác bàn giao origin kế thừa ban đầu ở sequence-1 trước khi một tenant khác tham gia
- `omnitron --json infra ingress recover` — đối soát nhật ký công bố hoặc takeover bị gián đoạn

Xem [Ingress công khai do máy chủ sở hữu](./infrastructure.md#host-owned-public-ingress) để biết các schema của manifest và điều kiện tiên quyết cho takeover.

Đối với cửa sổ bảo trì có kiểm soát, hãy giữ nguyên các tên miền, TLS và cổng đặt
trước của chủ sở hữu, đồng thời dùng `[{ "path": "/", "deny": 503 }]` cho các location
của từng route. Hãy xác thực và áp dụng trước khi thay đổi dịch vụ hoặc điểm gắn tĩnh
của nó. HTTPS sẽ trả về `503`, `Retry-After: 60` và `Cache-Control: no-store`; các
chủ sở hữu khác vẫn giữ nguyên route của họ. Giữ lại generation trước đó và bản sửa
đổi chủ sở hữu bảo trì để dùng cho `infra ingress restore`. Chỉ mở lại lưu lượng sau
khi các bước kiểm tra sẵn sàng nội bộ đạt yêu cầu. Việc khôi phục ingress chỉ thay đổi
định tuyến, không thay đổi tiến trình ứng dụng hay dữ liệu. Trạng thái bảo trì được
duy trì qua các lần khởi động lại daemon cho đến khi có thao tác công bố hoặc khôi phục
rõ ràng.

## Quyền truy cập Console và SSH tương tác {#console-access-and-interactive-ssh}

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

Xem [Quyền truy cập Console](./access.md) để biết cách nhập mật khẩu, phân trang tài khoản và thay đổi vai trò nguyên tử. Xem [Không gian làm việc SSH](./terminal.md) để biết cách ghim máy chủ được xác minh độc lập, quyền sở hữu phiên và ngắt kết nối bằng `Ctrl+]`.

| Lệnh | Kết quả |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Ký bản ghi danh đã xét duyệt trên máy chủ vận hành ngoại tuyến. Cung cấp `--key-file` và `--output` để ghi bản ghi danh công khai đã ký. [Khôi phục chủ sở hữu](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Các quyền RPC hiệu lực từ daemon đang chạy |
| `omnitron access users` | Danh mục tài khoản an toàn, kèm con trỏ tiếp nối |
| `omnitron access create` | Tạo tài khoản với mật khẩu đọc từ dấu nhắc ẩn hoặc stdin |
| `omnitron access role` | Thay đổi vai trò theo cơ chế compare-and-swap và thu hồi phiên |
| `omnitron access revoke` | Thu hồi các phiên của một tài khoản |
| `omnitron node ssh-key` | Kiểm tra hoặc tin cậy tường minh dấu vân tay máy chủ |
| `omnitron node ssh` | Shell tương tác thông qua Xec |
| `omnitron terminal list` | Liệt kê các phiên thuộc quyền sở hữu của bên gọi này |
| `omnitron terminal close` | Đóng một terminal thuộc quyền sở hữu |

## Không gian làm việc tệp {#file-workspace}

`omnitron files` dùng chung dịch vụ tệp được kiểm toán của Console. Các lệnh bao gồm `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` và `upload-abort`. Tất cả đều hỗ trợ `--json`; các thao tác thay đổi có kiểm tra đều sử dụng giá trị `--version` đã quan sát. Đối với một thư mục, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` chọn tường minh một tệp lưu trữ hoặc thư mục đã khôi phục; `archive-formats --node <source> --to-node <destination>` thăm dò cặp node. Xem [Không gian làm việc tệp](./files.md) để biết các cờ, ví dụ, quyền sở hữu, giới hạn và khôi phục.

JSON trạng thái/dừng stack bao gồm một `stopOperation` bền vững với xác nhận theo từng node.
Phản hồi bị mất được coi là chưa xác nhận, và CLI sẽ thoát với mã lỗi cho đến khi mọi node
bắt buộc xác nhận việc dừng. Xem [dừng stack có xác nhận](./projects.md#confirmed-stack-stops)
để biết về việc thử lại, các liên kết cấp phát hiện có và điều kiện tiên quyết khi nâng cấp.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md) — chức năng của từng thành phần
- [Daemon](./daemon.md) — `up` / `down` thực chất làm gì
- [Tham chiếu dịch vụ](./services-reference.md) — bề mặt RPC mà mọi lệnh CLI nhắm tới
- [Console](./console.md) — giao diện đồ họa tương đương
